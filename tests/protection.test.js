import test from 'node:test';
import assert from 'node:assert/strict';
import { DiscoveryProtectionPolicy } from '../public/scripts/discovery/protection.js';

const identity = { scope: 'local:test', fingerprint: 'a'.repeat(64) };
const store = state => ({
    async getSettings() { return state.settings; },
    async readPolicy() { return state; }
});

test('Social presence and peer requests default to denied, including invalid state', async () => {
    for (const settings of [
        { socialEnabled: false, ghost: false },
        { socialEnabled: true, ghost: true },
        { socialEnabled: 'true', ghost: false },
        { socialEnabled: true },
        null
    ]) {
        const policy = new DiscoveryProtectionPolicy({ store: store({ settings, blocked: false }) });
        assert.equal(await policy.canAdvertiseSocial(), false);
        assert.equal(await policy.assessVerifiedPeer(identity), 'deny');
    }
});

test('Unblocked verified peers still require explicit consent; blocked peers are denied', async () => {
    const state = { settings: { socialEnabled: true, ghost: false }, blocked: false };
    const policy = new DiscoveryProtectionPolicy({ store: store(state) });
    assert.equal(await policy.canAdvertiseSocial(), true);
    assert.equal(await policy.assessVerifiedPeer(identity), 'consent-required');
    state.blocked = true;
    assert.equal(await policy.assessVerifiedPeer(identity), 'deny');
    state.blocked = undefined;
    assert.equal(await policy.assessVerifiedPeer(identity), 'deny');
    for (const bad of [null, {}, { scope: [], fingerprint: identity.fingerprint }, { ...identity, fingerprint: 'not-a-fingerprint' }]) {
        assert.equal(await policy.assessVerifiedPeer(bad), 'deny');
    }
});

test('Storage errors fail closed, never enable presence or grant consent', async () => {
    const error = async () => { throw new Error('storage offline'); };
    const policy = new DiscoveryProtectionPolicy({ store: { getSettings: error, readPolicy: error } });
    assert.equal(await policy.canAdvertiseSocial(), false);
    assert.equal(await policy.assessVerifiedPeer(identity), 'deny');
});
