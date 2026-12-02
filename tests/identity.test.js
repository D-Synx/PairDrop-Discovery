import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { DiscoveryIdentityVault, IdentityChallenges, randomIdentityToken, verifyIdentityProof } from '../public/scripts/discovery/identity.js';

class MemoryStore {
    records = new Map();
    async get(scope) { return this.records.get(scope); }
    async getOrInsert(scope, candidate) {
        if (!this.records.has(scope)) this.records.set(scope, candidate);
        return this.records.get(scope);
    }
}
const token = () => randomIdentityToken(webcrypto);
const vault = store => new DiscoveryIdentityVault({ store, crypto: webcrypto });

test('Scoped pseudonyms persist, do not export private keys, and separate audiences by scope', async () => {
    const store = new MemoryStore();
    const [a, b] = await Promise.all([vault(store).getOrCreate('local:fixture'), vault(store).getOrCreate('local:fixture')]);
    assert.match(a.fingerprint, /^[0-9a-f]{64}$/);
    assert.equal(a.fingerprint, b.fingerprint);
    assert.equal(a.publicKey, b.publicKey);
    assert.equal(a.privateKey, undefined);
    const record = await store.get('local:fixture');
    assert.equal(record.privateKey.extractable, false);
    await assert.rejects(webcrypto.subtle.exportKey('pkcs8', record.privateKey));
    const otherScope = await vault(store).getOrCreate('local:other');
    assert.notEqual(otherScope.fingerprint, a.fingerprint);
    const otherDevice = await vault(new MemoryStore()).getOrCreate('local:fixture');
    assert.notEqual(otherDevice.fingerprint, a.fingerprint);
    await assert.rejects(vault(store).getOrCreate('invalid scope'));
});

test('Proof verifies possession only in the intended scope, audience and challenge', async () => {
    const identity = await vault(new MemoryStore()).getOrCreate('local:fixture');
    const expected = { scope: identity.scope, audience: token(), challenge: token() };
    const proof = await identity.prove(expected);
    assert.equal((await verifyIdentityProof(proof, expected, webcrypto)).fingerprint, identity.fingerprint);
    assert.equal(await verifyIdentityProof(proof, { ...expected, scope: 'different' }, webcrypto), null);
    assert.equal(await verifyIdentityProof(proof, { ...expected, audience: token() }, webcrypto), null);
    assert.equal(await verifyIdentityProof(proof, { ...expected, challenge: token() }, webcrypto), null);
    assert.equal(await verifyIdentityProof(proof, { ...expected, fingerprint: token() }, webcrypto), null);
    const forged = { ...proof, signature: (proof.signature[0] === '0' ? '1' : '0') + proof.signature.slice(1) };
    assert.equal(await verifyIdentityProof(forged, expected, webcrypto), null);
    const impostor = await vault(new MemoryStore()).getOrCreate(identity.scope);
    assert.equal(await verifyIdentityProof({ ...proof, publicKey: impostor.publicKey }, expected, webcrypto), null);
    assert.equal(await verifyIdentityProof(null, expected, webcrypto), null);
    assert.equal(await verifyIdentityProof({ ...proof, publicKey: [] }, expected, webcrypto), null);
});

test('Challenges are bounded, expire and reject simultaneous replay', async () => {
    let now = 100;
    const book = new IdentityChallenges({ crypto: webcrypto, now: () => now, capacity: 1, ttlMs: 1000 });
    const identity = await vault(new MemoryStore()).getOrCreate('local:fixture');
    const audience = token();
    const context = { scope: identity.scope, audience };
    const challenge = book.issue(context);
    assert.throws(() => book.issue(context), /capacity/);
    const proof = await identity.prove(challenge);
    assert.equal(await book.consume(proof, { ...context, audience: token() }), null);
    const results = await Promise.all([book.consume(proof, context), book.consume(proof, context)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(await book.consume(proof, context), null);
    const expired = await identity.prove(book.issue(context));
    now += 1000;
    assert.equal(await book.consume(expired, context), null);
    const fresh = await identity.prove(book.issue(context));
    assert.ok(await book.consume(fresh, context));
});

test('Storage failure or corrupt key material never triggers silent ephemeral identity fallback', async () => {
    const failed = { async get() { throw new Error('storage unavailable'); } };
    await assert.rejects(vault(failed).getOrCreate('local:fixture'), /storage unavailable/);
    const corrupt = { async get() { return { scope: 'local:fixture' }; } };
    await assert.rejects(vault(corrupt).getOrCreate('local:fixture'), /Invalid stored identity/);
});
