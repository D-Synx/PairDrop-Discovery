// Discovery 0.4: permission-gated adapter lifecycle and in-memory observations.
// No installed native adapter, hardware access, advertising or peer authentication.
const TRANSPORTS = new Set(['wifi', 'ble']);
const TOKEN = /^[0-9a-f]{32}$/;
const validToken = value => typeof value === 'string' && TOKEN.test(value);

// Broad signal bands, not physical distance. Wi-Fi service discovery alone gives
// no peer signal measurement. Neither a band nor a token proves identity.
export function proximityBand(transport, rssiDbm) {
    if (transport !== 'ble' || typeof rssiDbm !== 'number' ||
        !Number.isFinite(rssiDbm) || rssiDbm < -127 || rssiDbm > 0) return 'unknown';
    if (rssiDbm >= -60) return 'strong';
    if (rssiDbm >= -80) return 'medium';
    return 'weak';
}

export class DiscoveryObservations {
    #entries = new Map(); #now; #last = 0; #capacity; #ttlMs;

    constructor({ now = () => performance.now(), capacity = 128, ttlMs = 15000 } = {}) {
        if (typeof now !== 'function' || !Number.isSafeInteger(capacity) || capacity < 1 || capacity > 512 ||
            !Number.isSafeInteger(ttlMs) || ttlMs < 1000 || ttlMs > 60000) {
            throw new RangeError('Invalid discovery observation configuration');
        }
        this.#now = now;
        this.#capacity = capacity;
        this.#ttlMs = ttlMs;
    }

    #time() {
        const value = this.#now();
        if (!Number.isFinite(value) || value < 0) throw new Error('Invalid monotonic clock');
        this.#last = Math.max(this.#last, value);
        return this.#last;
    }

    #prune(now) {
        for (const [key, record] of this.#entries) {
            if (record.expiresAt <= now) this.#entries.delete(key);
        }
    }

    observe(transport, observation) {
        if (!TRANSPORTS.has(transport) || !observation || typeof observation !== 'object' ||
            Array.isArray(observation) || !validToken(observation.token)) return false;
        const now = this.#time();
        this.#prune(now);
        const key = transport + ':' + observation.token;
        if (!this.#entries.has(key) && this.#entries.size >= this.#capacity) return false;
        // Never retain IP, MAC, GPS, device name, raw RSSI or permanent identity.
        this.#entries.set(key, Object.freeze({
            transport, token: observation.token,
            proximity: proximityBand(transport, observation.rssiDbm),
            status: 'detected', expiresAt: now + this.#ttlMs
        }));
        return true;
    }

    // Polling adapters report their complete current set, not incremental sightings.
    // Replace only this transport atomically. An empty set removes stale sightings.
    replaceTransport(transport, observations) {
        if (!TRANSPORTS.has(transport) || !Array.isArray(observations) || observations.length > 512 ||
            observations.some(value => !value || typeof value !== 'object' ||
                Array.isArray(value) || !validToken(value.token))) return false;
        const now = this.#time();
        this.#prune(now);
        const next = new Map([...this.#entries].filter(([, value]) => value.transport !== transport));
        for (const observation of observations) {
            const key = transport + ':' + observation.token;
            if (!next.has(key) && next.size >= this.#capacity) continue;
            next.set(key, Object.freeze({
                transport, token: observation.token,
                proximity: proximityBand(transport, observation.rssiDbm),
                status: 'detected', expiresAt: now + this.#ttlMs
            }));
        }
        this.#entries = next;
        return true;
    }

    snapshot() {
        const now = this.#time();
        this.#prune(now);
        return Object.freeze([...this.#entries.values()].map(({ transport, token, proximity, status }) =>
            Object.freeze({ transport, token, proximity, status })));
    }

    clear() { this.#entries.clear(); }
}

// Trusted local adapters expose { transport, start({ signal, observe }) }.
// start must honor AbortSignal, return a cleanup function, and self-clean if
// it rejects. Never pass an adapter supplied by an untrusted remote peer.
// A cleanup failure locks this coordinator closed; reload/recover the native
// adapter before trying again. Native OS permission enforcement is additional.
export class DiscoveryCoordinator {
    #adapters; #canScan; #registry; #run = null; #fault = false;

    constructor({ adapters = [], canScan = async () => false, observations = {} } = {}) {
        if (!Array.isArray(adapters) || adapters.length > TRANSPORTS.size ||
            typeof canScan !== 'function') throw new TypeError('Invalid discovery adapters');
        const types = new Set();
        this.#adapters = adapters.map(adapter => {
            if (!adapter || !TRANSPORTS.has(adapter.transport) || types.has(adapter.transport) ||
                typeof adapter.start !== 'function') throw new TypeError('Invalid or duplicate discovery adapter');
            types.add(adapter.transport);
            return Object.freeze({ transport: adapter.transport, start: adapter.start.bind(adapter) });
        });
        this.#canScan = canScan;
        this.#registry = new DiscoveryObservations(observations);
    }

    get state() { return this.#fault ? 'faulted' : this.#run?.phase || 'idle'; }

    get availableTransports() { return Object.freeze(this.#adapters.map(adapter => adapter.transport)); }

    snapshot() {
        return this.state === 'running' ? this.#registry.snapshot() : Object.freeze([]);
    }

    async #allowed() {
        try { return await this.#canScan() === true; } catch { return false; }
    }

    async start({ allowScan = false } = {}) {
        if (allowScan !== true || this.#run || this.#fault || this.#adapters.length === 0) return false;
        const run = { phase: 'starting', abort: new AbortController(), cleanups: [], startup: null, stopping: null };
        this.#run = run;
        run.startup = Promise.resolve().then(async () => {
            if (!await this.#allowed() || run.abort.signal.aborted) return false;
            for (const adapter of this.#adapters) {
                if (run.abort.signal.aborted) return false;
                const cleanup = await adapter.start({
                    signal: run.abort.signal,
                    fail: () => {
                        if (this.#run === run && !run.abort.signal.aborted) void this.#stopRun(run);
                    },
                    observe: value => {
                        if (this.#run !== run || run.phase !== 'running' || run.abort.signal.aborted) return false;
                        try { return this.#registry.observe(adapter.transport, value); } catch { return false; }
                    },
                    replaceObservations: values => {
                        if (this.#run !== run || run.phase !== 'running' || run.abort.signal.aborted) return false;
                        try { return this.#registry.replaceTransport(adapter.transport, values); } catch { return false; }
                    }
                });
                if (typeof cleanup !== 'function') {
                    this.#fault = true;
                    throw new Error('Adapter failed to supply cleanup');
                }
                run.cleanups.push(cleanup);
            }
            if (!await this.#allowed() || run.abort.signal.aborted) return false;
            run.phase = 'running';
            return true;
        }).catch(error => {
            if (error?.cleanupUncertain === true) this.#fault = true;
            return false;
        });
        const started = await run.startup;
        if (!started || run.abort.signal.aborted) {
            await this.#stopRun(run);
            return false;
        }
        return true;
    }

    async recheckPolicy() {
        const run = this.#run;
        if (!run || run.phase !== 'running') return false;
        const allowed = await this.#allowed();
        if (this.#run !== run || run.phase !== 'running') return false;
        if (!allowed) {
            await this.#stopRun(run);
            return false;
        }
        return true;
    }

    stop() {
        return this.#run ? this.#stopRun(this.#run) : Promise.resolve(!this.#fault);
    }

    #stopRun(run) {
        if (run.stopping) return run.stopping;
        run.phase = 'stopping';
        this.#registry.clear();
        // Keep the run reserved until late startup results and cleanup settle.
        // Old callbacks become invalid immediately, before asynchronous cleanup.
        run.stopping = Promise.resolve().then(async () => {
            await run.startup;
            for (const cleanup of run.cleanups.reverse()) {
                try { await cleanup(); } catch { this.#fault = true; }
            }
            if (this.#run === run) this.#run = null;
            return !this.#fault;
        });
        run.abort.abort();
        return run.stopping;
    }
}
