// Local, bounded admission controller shared by social sessions in one JS realm.
// Not a global account, reputation database or server-side rate limiter.
const TOKEN = /^[0-9a-f]{64}$/;
const SCOPE = /^[a-zA-Z0-9._:-]{1,128}$/;
const validToken = value => typeof value === 'string' && TOKEN.test(value);

export const SOCIAL_LIMITS = Object.freeze({
    activeTotal: 8, activePerTransport: 2, activePerIdentity: 1,
    attemptsTotal: 24, attemptsPerTransport: 4, attemptsPerIdentity: 3,
    attemptWindowMs: 60000,
    textsTotal: 120, textsPerIdentity: 20, textWindowMs: 10000
});

export class SocialAdmission {
    #now; #last = 0; #active = new Set(); #attempts = []; #identities = [];
    #incoming = []; #outgoing = [];

    constructor({ now = () => performance.now() } = {}) {
        if (typeof now !== 'function') throw new TypeError('Invalid clock');
        this.#now = now;
    }

    #time() {
        const value = this.#now();
        if (!Number.isFinite(value) || value < 0) throw new Error('Invalid admission clock');
        this.#last = Math.max(this.#last, value);
        return this.#last;
    }

    #prune(events, now, duration) {
        while (events.length && events[0].at <= now - duration) events.shift();
    }

    #permit(events, key, total, perKey, duration) {
        const now = this.#time();
        this.#prune(events, now, duration);
        if (events.length >= total || events.filter(event => event.key === key).length >= perKey) return false;
        events.push({ key, at: now });
        return true;
    }

    reserve(transportKey) {
        if (!validToken(transportKey)) return null;
        const limits = SOCIAL_LIMITS;
        if (this.#active.size >= limits.activeTotal ||
            [...this.#active].filter(record => record.transportKey === transportKey).length >= limits.activePerTransport) return null;
        if (!this.#permit(this.#attempts, transportKey, limits.attemptsTotal,
            limits.attemptsPerTransport, limits.attemptWindowMs)) return null;
        const record = { transportKey, identityKey: null };
        this.#active.add(record);
        return Object.freeze({
            bindIdentity: identity => {
                if (!this.#active.has(record) || record.identityKey !== null ||
                    typeof identity?.scope !== 'string' || !SCOPE.test(identity.scope) ||
                    !validToken(identity.fingerprint)) return false;
                const key = identity.scope + ':' + identity.fingerprint;
                if ([...this.#active].some(other => other !== record && other.identityKey === key)) return false;
                if (!this.#permit(this.#identities, key, limits.attemptsTotal,
                    limits.attemptsPerIdentity, limits.attemptWindowMs)) return false;
                record.identityKey = key;
                return true;
            },
            allowText: direction => {
                if (!this.#active.has(record) || record.identityKey === null ||
                    (direction !== 'in' && direction !== 'out')) return false;
                return this.#permit(direction === 'in' ? this.#incoming : this.#outgoing,
                    record.identityKey, limits.textsTotal, limits.textsPerIdentity, limits.textWindowMs);
            },
            release: () => { this.#active.delete(record); }
        });
    }
}
export const socialAdmission = new SocialAdmission();
