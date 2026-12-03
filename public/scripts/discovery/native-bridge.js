// Explicit Android host bridge; never installed or initialized in ordinary browsers.
const ID = /^[0-9a-f]{32}$/;
const MAX_PENDING = 4;
const MAX_REPLY = 16384;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');

export class NativeDiscoveryBridge {
    #port; #pending = new Map(); #closed = false; #timeoutMs; #receive; #denial = null;

    constructor(port, { timeoutMs = 3000 } = {}) {
        if (!port || typeof port.postMessage !== 'function' ||
            typeof port.addEventListener !== 'function' || typeof port.removeEventListener !== 'function' ||
            !Number.isSafeInteger(timeoutMs) || timeoutMs < 50 || timeoutMs > 5000) throw new TypeError('Invalid native bridge');
        this.#port = port;
        this.#timeoutMs = timeoutMs;
        this.#receive = event => {
            if (typeof event.data !== 'string' || event.data.length > MAX_REPLY) return;
            let response;
            try { response = JSON.parse(event.data); } catch { return; }
            if (!response || response.v !== 1 || typeof response.id !== 'string' || !ID.test(response.id)) return;
            const pending = this.#pending.get(response.id);
            if (!pending) return;
            this.#pending.delete(response.id);
            clearTimeout(pending.timer);
            if (response.ok === true && response.result && typeof response.result === 'object' && !Array.isArray(response.result)) {
                pending.resolve(response.result);
            } else pending.reject(new Error('Native operation refused'));
        };
        port.addEventListener('message', this.#receive);
    }

    static fromEnvironment(environment = globalThis) {
        if (environment.isSecureContext !== true || environment.top !== environment ||
            !environment.PairDropDiscoveryNative) return null;
        try { return new NativeDiscoveryBridge(environment.PairDropDiscoveryNative); } catch { return null; }
    }

    request(op, run = null, transport = 'wifi') {
        if (this.#closed || !['wifi','ble'].includes(transport) || !['status','start','poll','stop','policy-allow','policy-deny'].includes(op) ||
            (['status','policy-allow','policy-deny'].includes(op) ? run !== null : typeof run !== 'string' || !ID.test(run)) ||
            (op.startsWith('policy-') && transport !== 'wifi') ||
            this.#pending.size >= MAX_PENDING + (op === 'policy-deny' ? 1 : 0)) return Promise.reject(new Error('Native request refused'));
        const id = randomId();
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.#pending.delete(id);
                reject(new Error('Native response timeout'));
            }, this.#timeoutMs);
            this.#pending.set(id, { resolve, reject, timer });
            try { this.#port.postMessage(JSON.stringify({ v: 1, id, op, run, transport })); }
            catch (error) {
                this.#pending.delete(id);
                clearTimeout(timer);
                reject(error);
            }
        });
    }

    async setPagePolicy(allow) {
        if (typeof allow !== 'boolean' || this.#closed) return false;
        // Reserve one request slot for emergency revocation, even while ordinary
        // poll/start/stop operations occupy all regular slots. Coalesce denials.
        if (!allow) {
            if (!this.#denial) {
                this.#denial = this.request('policy-deny').catch(() => null).finally(() => { this.#denial = null; });
            }
            await this.#denial;
            return false;
        }
        // Never renew while a denial is awaiting its acknowledgement.
        if (this.#denial) return false;
        try {
            const result = await this.request('policy-allow');
            return !this.#denial && result.allowed === true;
        } catch { return false; }
    }

    async capabilities(transport = 'wifi') {
        try {
            const result = await this.request('status', null, transport);
            return Object.freeze({ platform: result.platform === 'android' ? 'android' : 'unknown',
                wifi: result.wifi === true, ble: result.ble === true,
                permission: result.permission === true, consent: result.consent === true,
                state: ['idle','starting','running','stopping','faulted'].includes(result.state) ? result.state : 'unknown' });
        } catch { return Object.freeze({ platform: 'unknown', wifi: false, ble: false, permission: false, consent: false, state: 'unknown' }); }
    }

    close() {
        if (this.#closed) return;
        this.#closed = true;
        this.#port.removeEventListener('message', this.#receive);
        for (const pending of this.#pending.values()) {
            clearTimeout(pending.timer);
            pending.reject(new Error('Native bridge closed'));
        }
        this.#pending.clear();
    }
}

function createAndroidAdapter(transport, bridge, { pollMs = 1500, startupMs = 8000, stopMs = 8000 } = {}) {
    if (!bridge || typeof bridge.request !== 'function' ||
        !Number.isSafeInteger(pollMs) || pollMs < 50 || pollMs > 3000 ||
        !Number.isSafeInteger(startupMs) || startupMs < 100 || startupMs > 12000 ||
        !Number.isSafeInteger(stopMs) || stopMs < 100 || stopMs > 12000) throw new TypeError('Invalid native adapter');
    return Object.freeze({
        transport,
        async start({ signal, observe, replaceObservations, fail }) {
            const run = randomId();
            const status = await bridge.capabilities(transport);
            if (signal.aborted || status.platform !== 'android' || !status[transport] ||
                !status.permission || !status.consent || status.state !== 'idle') throw new Error('Native consent or permission required');
            let stopping = null, timer = null, cancelled = false;
            const cleanup = () => {
                if (stopping) return stopping;
                cancelled = true;
                clearTimeout(timer);
                signal.removeEventListener('abort', onAbort);
                stopping = (async () => {
                    const deadline = performance.now() + stopMs;
                    do {
                        const reply = await bridge.request('stop', run, transport);
                        if (reply.state === 'idle') return;
                        if (reply.state !== 'stopping' && reply.state !== 'starting') break;
                        await delay(pollMs);
                    } while (performance.now() < deadline);
                    throw new Error('Native stop not confirmed');
                })();
                return stopping;
            };
            const onAbort = () => { void cleanup().catch(() => {}); };
            const poll = async () => {
                if (cancelled || signal.aborted) return;
                try {
                    const reply = await bridge.request('poll', run, transport);
                    if (cancelled || signal.aborted) return;
                    if (reply.state !== 'running' || !Array.isArray(reply.observations) || reply.observations.length > 128) throw new Error('Native scan ended');
                    const values = [];
                    for (const item of reply.observations) {
                        if (item && typeof item.token === 'string' && ID.test(item.token)) {
                            const value = { token: item.token };
                            if (transport === 'ble' && Number.isInteger(item.rssiDbm) && item.rssiDbm >= -127 && item.rssiDbm <= 0) value.rssiDbm = item.rssiDbm;
                            values.push(value);
                        }
                    }
                    // Snapshot semantics preserve native loss/expiry instead of
                    // refreshing a vanished observation for another full JS TTL.
                    if (typeof replaceObservations === 'function') replaceObservations(values);
                    else for (const value of values) observe(value);
                    timer = setTimeout(poll, pollMs);
                } catch {
                    if (!cancelled) {
                        void cleanup().catch(() => {});
                        fail?.();
                    }
                }
            };
            signal.addEventListener('abort', onAbort, { once: true });
            try {
                let reply = await bridge.request('start', run, transport);
                const deadline = performance.now() + startupMs;
                while (reply.state === 'starting' && !signal.aborted && performance.now() < deadline) {
                    await delay(pollMs);
                    if (signal.aborted) break;
                    reply = await bridge.request('poll', run, transport);
                }
                if (signal.aborted || reply.state !== 'running') throw new Error('Native scan not started');
                timer = setTimeout(poll, pollMs);
                return cleanup;
            } catch (error) {
                try { await cleanup(); } catch {
                    const fault = new Error('Native cleanup uncertain');
                    fault.cleanupUncertain = true;
                    throw fault;
                }
                throw error;
            }
        }
    });
}

export const createAndroidWifiAdapter = (bridge, options) => createAndroidAdapter('wifi', bridge, options);
export const createAndroidBleAdapter = (bridge, options) => createAndroidAdapter('ble', bridge, options);
