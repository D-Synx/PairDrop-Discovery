// Discovery-only privacy policy. Not wired to Classic or the network.
// Persist only scoped pseudonymous fingerprints, not names, addresses or device metadata.
const SCOPE = /^[a-zA-Z0-9._:-]{1,128}$/;
const FINGERPRINT = /^[0-9a-f]{64}$/;
const DEFAULT_SETTINGS = Object.freeze({ socialEnabled: false, ghost: false });
const validScope = value => typeof value === 'string' && SCOPE.test(value);
const validFingerprint = value => typeof value === 'string' && FINGERPRINT.test(value);
const validIdentity = value => value !== null && typeof value === 'object' &&
    validScope(value.scope) && validFingerprint(value.fingerprint);
function blockKey(identity) {
    if (!validIdentity(identity)) throw new TypeError('Invalid scoped fingerprint');
    return [identity.scope, identity.fingerprint];
}
function settingsFrom(record) {
    if (record === undefined) return { ...DEFAULT_SETTINGS };
    if (record?.id !== 'privacy' || typeof record.socialEnabled !== 'boolean' || typeof record.ghost !== 'boolean') {
        throw new Error('Invalid stored privacy settings');
    }
    return { socialEnabled: record.socialEnabled, ghost: record.ghost };
}
function validatePatch(patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new TypeError('Invalid privacy settings');
    const entries = Object.entries(patch);
    if (!entries.length || entries.some(([key, value]) => !Object.hasOwn(DEFAULT_SETTINGS, key) || typeof value !== 'boolean')) {
        throw new TypeError('Invalid privacy settings');
    }
    return Object.fromEntries(entries);
}

export class IndexedDbProtectionStore {
    constructor({ indexedDB = globalThis.indexedDB, databaseName = 'pairdrop-discovery-protection-v1', capacity = 2048, now = Date.now } = {}) {
        if (!indexedDB) throw new Error('IndexedDB unavailable');
        if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000) throw new RangeError('Invalid blocklist capacity');
        this.indexedDB = indexedDB;
        this.databaseName = databaseName;
        this.capacity = capacity;
        this.now = now;
        this.databasePromise = null;
    }

    async open() {
        if (!this.databasePromise) {
            const opening = new Promise((resolve, reject) => {
                const request = this.indexedDB.open(this.databaseName, 1);
                let blocked = false;
                request.onupgradeneeded = () => {
                    const db = request.result;
                    db.createObjectStore('blocks', { keyPath: ['scope', 'fingerprint'] });
                    db.createObjectStore('settings', { keyPath: 'id' });
                };
                request.onblocked = () => { blocked = true; reject(new Error('Protection database blocked')); };
                request.onerror = () => reject(request.error || new Error('Protection database unavailable'));
                request.onsuccess = () => {
                    const db = request.result;
                    if (blocked) { db.close(); return; }
                    db.onversionchange = () => {
                        db.close();
                        if (this.databasePromise === opening) this.databasePromise = null;
                    };
                    resolve(db);
                };
            });
            this.databasePromise = opening;
            opening.catch(() => {
                if (this.databasePromise === opening) this.databasePromise = null;
            });
        }
        return this.databasePromise;
    }

    // Work and request callbacks run inside the same transaction. Resolve only on commit.
    async transaction(names, mode, work) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(names, mode);
            let result;
            let failure;
            const finish = value => { result = value; };
            const guard = callback => event => {
                try { callback(event); }
                catch (error) { failure = error; tx.abort(); }
            };
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(failure || tx.error || new Error('Protection transaction aborted'));
            tx.onerror = () => reject(failure || tx.error || new Error('Protection transaction failed'));
            try { work(tx, finish, guard); }
            catch (error) { failure = error; tx.abort(); }
        });
    }

    async getSettings() {
        return this.transaction(['settings'], 'readonly', (tx, finish, guard) => {
            const request = tx.objectStore('settings').get('privacy');
            request.onsuccess = guard(() => finish(settingsFrom(request.result)));
        });
    }

    async updateSettings(patch) {
        const changes = validatePatch(patch);
        return this.transaction(['settings'], 'readwrite', (tx, finish, guard) => {
            const store = tx.objectStore('settings');
            const request = store.get('privacy');
            request.onsuccess = guard(() => {
                const next = { ...settingsFrom(request.result), ...changes };
                store.put({ id: 'privacy', ...next });
                finish(next);
            });
        });
    }

    async block(identity) {
        const [scope, fingerprint] = blockKey(identity);
        return this.transaction(['blocks'], 'readwrite', (tx, finish, guard) => {
            const store = tx.objectStore('blocks');
            const request = store.get([scope, fingerprint]);
            request.onsuccess = guard(() => {
                if (request.result !== undefined) { finish(false); return; }
                const count = store.count();
                count.onsuccess = guard(() => {
                    // Never silently evict an existing block, even at capacity.
                    if (count.result >= this.capacity) throw new Error('Blocklist capacity reached');
                    const blockedAt = this.now();
                    if (!Number.isSafeInteger(blockedAt) || blockedAt < 0) throw new Error('Invalid block timestamp');
                    store.add({ scope, fingerprint, blockedAt });
                    finish(true);
                });
            });
        });
    }

    async unblock(identity) {
        const key = blockKey(identity);
        return this.transaction(['blocks'], 'readwrite', (tx, finish, guard) => {
            const store = tx.objectStore('blocks');
            const request = store.get(key);
            request.onsuccess = guard(() => {
                if (request.result === undefined) { finish(false); return; }
                store.delete(key);
                finish(true);
            });
        });
    }

    async list() {
        return this.transaction(['blocks'], 'readonly', (tx, finish, guard) => {
            const request = tx.objectStore('blocks').getAll(undefined, this.capacity + 1);
            request.onsuccess = guard(() => {
                if (request.result.length > this.capacity) throw new Error('Blocklist exceeds configured capacity');
                finish(request.result.map(record => {
                    if (!validIdentity(record) || !Number.isSafeInteger(record.blockedAt) || record.blockedAt < 0) {
                        throw new Error('Invalid stored block');
                    }
                    return { scope: record.scope, fingerprint: record.fingerprint, blockedAt: record.blockedAt };
                }));
            });
        });
    }

    async readPolicy(identity) {
        const key = blockKey(identity);
        // Read settings and block membership in one snapshot, including edits from other tabs.
        return this.transaction(['settings', 'blocks'], 'readonly', (tx, finish, guard) => {
            let settings, blocked;
            const settingsRequest = tx.objectStore('settings').get('privacy');
            const blockRequest = tx.objectStore('blocks').get(key);
            const complete = () => {
                if (settings !== undefined && blocked !== undefined) finish({ settings, blocked });
            };
            settingsRequest.onsuccess = guard(() => { settings = settingsFrom(settingsRequest.result); complete(); });
            blockRequest.onsuccess = guard(() => { blocked = blockRequest.result !== undefined; complete(); });
        });
    }

    async close() {
        const opening = this.databasePromise;
        this.databasePromise = null;
        if (opening) (await opening).close();
    }
}

export class DiscoveryProtectionPolicy {
    constructor({ store } = {}) {
        this.store = store || new IndexedDbProtectionStore();
    }

    async canAdvertiseSocial() {
        try {
            const settings = await this.store.getSettings();
            return settings?.socialEnabled === true && settings.ghost === false;
        } catch { return false; }
    }

    // Only call this with a verified identity obtained from the intended session's
    // cryptographic verifier, never from an untrusted message's claimed fingerprint.
    // "consent-required" is not authorization to send or receive application data.
    async assessVerifiedPeer(identity) {
        if (!validIdentity(identity)) return 'deny';
        try {
            const state = await this.store.readPolicy(identity);
            if (state?.settings?.socialEnabled !== true || state.settings.ghost !== false || state.blocked !== false) {
                return 'deny';
            }
            return 'consent-required';
        } catch { return 'deny'; }
    }
}
