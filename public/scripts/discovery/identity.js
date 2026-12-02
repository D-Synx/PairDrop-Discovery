// PairDrop Discovery identity v1: explicit, scoped, local-first key storage.
// This module is deliberately not loaded or advertised by the Classic client.
const DOMAIN = 'PairDrop Discovery identity v1';
const KEY_ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' };
const SCOPE = /^[a-zA-Z0-9._:-]{1,128}$/;
const TOKEN = /^[0-9a-f]{64}$/;
const PUBLIC_KEY = /^04[0-9a-f]{128}$/;
const SIGNATURE = /^[0-9a-f]{128}$/;
const isScope = value => typeof value === 'string' && SCOPE.test(value);
const isToken = value => typeof value === 'string' && TOKEN.test(value);
const hex = bytes => Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
const unhex = value => Uint8Array.from(value.match(/../g), byte => parseInt(byte, 16));
const transcript = ({ scope, audience, challenge, publicKey }) => new TextEncoder().encode(JSON.stringify([DOMAIN, scope, audience, challenge, publicKey]));

function requireCrypto(crypto) {
    if (!crypto?.subtle || typeof crypto.getRandomValues !== 'function') throw new Error('Web Crypto unavailable');
    return crypto;
}

function validateContext({ scope, audience, challenge }) {
    if (!isScope(scope) || !isToken(audience) || !isToken(challenge)) throw new TypeError('Invalid identity proof context');
}

export function randomIdentityToken(crypto = globalThis.crypto) {
    return hex(requireCrypto(crypto).getRandomValues(new Uint8Array(32)));
}

async function fingerprintOf(publicKey, crypto) {
    return hex(await crypto.subtle.digest('SHA-256', unhex(publicKey)));
}

function validKey(key, type, usage) {
    return key?.type === type && key.algorithm?.name === 'ECDSA' &&
        key.algorithm.namedCurve === 'P-256' && key.usages.length === 1 &&
        key.usages[0] === usage;
}

export class IndexedDbIdentityStore {
    constructor({ indexedDB = globalThis.indexedDB, databaseName = 'pairdrop-discovery-identity-v1' } = {}) {
        if (!indexedDB) throw new Error('IndexedDB unavailable');
        this.indexedDB = indexedDB;
        this.databaseName = databaseName;
        this.databasePromise = null;
    }

    async open() {
        if (!this.databasePromise) {
            const opening = new Promise((resolve, reject) => {
                const request = this.indexedDB.open(this.databaseName, 1);
                let blocked = false;
                request.onupgradeneeded = () => {
                    request.result.createObjectStore('identities', { keyPath: 'scope' });
                };
                request.onblocked = () => { blocked = true; reject(new Error('Identity database is blocked')); };
                request.onerror = () => reject(request.error || new Error('Identity database failed'));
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

    async access(scope, candidate = null) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('identities', candidate ? 'readwrite' : 'readonly');
            const store = tx.objectStore('identities');
            const request = store.get(scope);
            let result;
            tx.oncomplete = () => resolve(result);
            tx.onabort = () => reject(tx.error || new Error('Identity storage transaction aborted'));
            tx.onerror = () => reject(tx.error || new Error('Identity storage transaction failed'));
            request.onsuccess = () => {
                result = request.result;
                if (!result && candidate) {
                    // A readwrite transaction serializes concurrent tabs. Never replace a winner.
                    result = candidate;
                    store.add(candidate);
                }
            };
        });
    }

    get(scope) { return this.access(scope); }

    getOrInsert(scope, candidate) { return this.access(scope, candidate); }

    async close() {
        const opening = this.databasePromise;
        this.databasePromise = null;
        if (opening) (await opening).close();
    }
}

export class DiscoveryIdentityVault {
    constructor({ store, crypto = globalThis.crypto } = {}) {
        this.crypto = requireCrypto(crypto);
        this.store = store || new IndexedDbIdentityStore();
    }

    async getOrCreate(scope) {
        if (!isScope(scope)) throw new TypeError('Invalid identity scope');
        let record = await this.store.get(scope);
        if (!record) {
            // Key generation is outside the IDB transaction; the atomic insert picks one winner.
            const keys = await this.crypto.subtle.generateKey(KEY_ALGORITHM, false, ['sign', 'verify']);
            record = await this.store.getOrInsert(scope, { scope, publicKey: keys.publicKey, privateKey: keys.privateKey });
        }
        if (record.scope !== scope || !validKey(record.privateKey, 'private', 'sign') ||
            record.privateKey.extractable !== false || !validKey(record.publicKey, 'public', 'verify')) {
            throw new Error('Invalid stored identity; refusing silent key replacement');
        }
        const crypto = this.crypto;
        const publicKey = hex(await crypto.subtle.exportKey('raw', record.publicKey));
        if (!PUBLIC_KEY.test(publicKey)) throw new Error('Invalid identity public key');
        const fingerprint = await fingerprintOf(publicKey, crypto);
        return Object.freeze({
            scope, publicKey, fingerprint,
            async prove({ audience, challenge }) {
                const context = { scope, audience, challenge, publicKey };
                validateContext(context);
                const signature = hex(await crypto.subtle.sign(SIGN_ALGORITHM, record.privateKey, transcript(context)));
                return Object.freeze({ version: 1, ...context, signature });
            }
        });
    }

    async close() { await this.store.close?.(); }
}

// A proof establishes control of a scoped pseudonymous key, NOT a person's identity.
// Callers must use fresh, channel-bound challenges and enforce one-time consumption.
export async function verifyIdentityProof(proof, expected, crypto = globalThis.crypto) {
    try {
        requireCrypto(crypto);
        validateContext(expected);
        if (!proof || proof.version !== 1 || proof.scope !== expected.scope ||
            proof.audience !== expected.audience || proof.challenge !== expected.challenge ||
            typeof proof.publicKey !== 'string' || !PUBLIC_KEY.test(proof.publicKey) ||
            typeof proof.signature !== 'string' || !SIGNATURE.test(proof.signature)) return null;
        const publicKey = await crypto.subtle.importKey('raw', unhex(proof.publicKey), KEY_ALGORITHM, false, ['verify']);
        if (!await crypto.subtle.verify(SIGN_ALGORITHM, publicKey, unhex(proof.signature), transcript(proof))) return null;
        const fingerprint = await fingerprintOf(proof.publicKey, crypto);
        if (expected.fingerprint !== undefined && expected.fingerprint !== fingerprint) return null;
        return Object.freeze({ scope: proof.scope, publicKey: proof.publicKey, fingerprint });
    } catch { return null; }
}

// An in-memory, bounded, single-use challenge book. Audience is an opaque token
// bound by the caller to the intended connection; no IP/device metadata is used.
export class IdentityChallenges {
    constructor({ crypto = globalThis.crypto, now = Date.now, ttlMs = 60000, capacity = 256 } = {}) {
        this.crypto = requireCrypto(crypto);
        if (!Number.isSafeInteger(ttlMs) || ttlMs < 1 || ttlMs > 300000 ||
            !Number.isSafeInteger(capacity) || capacity < 1 || capacity > 4096) throw new RangeError('Invalid challenge limits');
        this.now = now;
        this.ttlMs = ttlMs;
        this.capacity = capacity;
        this.pending = new Map();
    }

    issue({ scope, audience }) {
        if (!isScope(scope) || !isToken(audience)) throw new TypeError('Invalid challenge scope or audience');
        const now = this.now();
        for (const [challenge, record] of this.pending) {
            if (record.expiresAt <= now) this.pending.delete(challenge);
        }
        if (this.pending.size >= this.capacity) throw new Error('Identity challenge capacity reached');
        let challenge;
        do { challenge = randomIdentityToken(this.crypto); } while (this.pending.has(challenge));
        this.pending.set(challenge, { scope, audience, expiresAt: now + this.ttlMs });
        return Object.freeze({ scope, audience, challenge });
    }

    async consume(proof, { scope, audience, fingerprint } = {}) {
        if (!proof || !isToken(proof.challenge)) return null;
        const record = this.pending.get(proof.challenge);
        if (!record) return null;
        if (record.expiresAt <= this.now()) {
            this.pending.delete(proof.challenge);
            return null;
        }
        if (record.scope !== scope || record.audience !== audience) return null;
        // Consume before the asynchronous verification to exclude concurrent replays.
        this.pending.delete(proof.challenge);
        return verifyIdentityProof(proof, { scope, audience, challenge: proof.challenge, fingerprint }, this.crypto);
    }
}
