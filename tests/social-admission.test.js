import test from 'node:test';
import assert from 'node:assert/strict';
import { SocialAdmission, SOCIAL_LIMITS } from '../public/scripts/discovery/social-admission.js';

const key = n => n.toString(16).padStart(64, '0');
const identity = { scope: 'local:test', fingerprint: key(100) };

test('Admission limits concurrent channels and preserves attempt budgets after release', () => {
    let now = 100;
    const gate = new SocialAdmission({ now: () => now });
    const a = gate.reserve(key(1)), b = gate.reserve(key(1));
    assert.ok(a && b);
    assert.equal(gate.reserve(key(1)), null);
    a.release(); b.release();
    for (let i = 2; i < SOCIAL_LIMITS.attemptsPerTransport; i++) gate.reserve(key(1)).release();
    assert.equal(gate.reserve(key(1)), null);
    now += SOCIAL_LIMITS.attemptWindowMs;
    const active = Array.from({ length: SOCIAL_LIMITS.activeTotal }, (_, i) => gate.reserve(key(i + 10)));
    assert.ok(active.every(Boolean));
    assert.equal(gate.reserve(key(99)), null);
    active.forEach(lease => lease.release());
    assert.ok(gate.reserve(key(99)));
});

test('Global budget is bounded even when callers change transports', () => {
    let now = 0;
    const gate = new SocialAdmission({ now: () => now });
    for (let i = 0; i < SOCIAL_LIMITS.attemptsTotal; i++) gate.reserve(key(i)).release();
    assert.equal(gate.reserve(key(999)), null);
    now += SOCIAL_LIMITS.attemptWindowMs;
    assert.ok(gate.reserve(key(999)));
});

test('Verified identity budgets survive reconnection; distinct scopes remain independent', () => {
    const gate = new SocialAdmission({ now: () => 0 });
    const a = gate.reserve(key(1)), b = gate.reserve(key(2));
    assert.equal(a.allowText('in'), false);
    assert.equal(a.bindIdentity(identity), true);
    assert.equal(b.bindIdentity(identity), false);
    assert.equal(b.bindIdentity({ ...identity, scope: 'local:other' }), true);
    a.release(); b.release();
    for (let i = 1; i < SOCIAL_LIMITS.attemptsPerIdentity; i++) {
        const lease = gate.reserve(key(i + 10));
        assert.equal(lease.bindIdentity(identity), true);
        lease.release();
    }
    assert.equal(gate.reserve(key(50)).bindIdentity(identity), false);
});

test('Independent inbound/outbound text budgets, expiration and invalid input', () => {
    let now = 0;
    const gate = new SocialAdmission({ now: () => now });
    assert.equal(gate.reserve('invalid'), null);
    const lease = gate.reserve(key(1));
    assert.equal(lease.bindIdentity(identity), true);
    for (let i = 0; i < SOCIAL_LIMITS.textsPerIdentity; i++) assert.equal(lease.allowText('in'), true);
    assert.equal(lease.allowText('in'), false);
    assert.equal(lease.allowText('out'), true);
    assert.equal(lease.allowText('invalid'), false);
    now += SOCIAL_LIMITS.textWindowMs;
    assert.equal(lease.allowText('in'), true);
    lease.release();
    assert.equal(lease.allowText('out'), false);
    assert.equal(lease.bindIdentity(identity), false);
});
