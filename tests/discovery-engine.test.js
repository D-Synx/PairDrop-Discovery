import test from 'node:test';
import assert from 'node:assert/strict';
import { DiscoveryCoordinator, DiscoveryObservations, proximityBand } from '../public/scripts/discovery/discovery-engine.js';

const token = n => n.toString(16).padStart(32, '0');
const observation = (n, rssiDbm = -65) => ({ token: token(n), rssiDbm });

test('Observations are ephemeral, bounded, transport-scoped and retain no raw device data', () => {
    let now = 0;
    const registry = new DiscoveryObservations({ now: () => now, capacity: 2, ttlMs: 1000 });
    assert.equal(registry.observe('ble', { ...observation(1), ip: 'fixture', mac: 'fixture', name: 'fixture' }), true);
    assert.equal(registry.observe('wifi', observation(1)), true);
    assert.equal(registry.observe('ble', observation(2)), false);
    assert.equal(registry.observe('ble', { token: ['invalid'] }), false);
    assert.equal(registry.observe('unknown', observation(1)), false);
    assert.deepEqual(registry.snapshot(), [
        { transport: 'ble', token: token(1), proximity: 'medium', status: 'detected' },
        { transport: 'wifi', token: token(1), proximity: 'unknown', status: 'detected' }
    ]);
    assert.ok(Object.isFrozen(registry.snapshot()[0]));
    now = 500;
    assert.equal(registry.observe('ble', observation(1, -52)), true);
    now = 1000;
    assert.equal(registry.snapshot().length, 1);
    assert.equal(registry.snapshot()[0].proximity, 'strong');
    assert.equal(registry.observe('ble', observation(2, -95)), true);
    now = 2000;
    assert.deepEqual(registry.snapshot(), []);
    registry.observe('wifi', observation(3));
    registry.clear();
    assert.deepEqual(registry.snapshot(), []);
});

test('RSSI is only an approximate BLE signal band, never a distance or an authenticated peer', () => {
    assert.equal(proximityBand('ble', -60), 'strong');
    assert.equal(proximityBand('ble', -80), 'medium');
    assert.equal(proximityBand('ble', -81), 'weak');
    for (const invalid of [null, undefined, NaN, Infinity, -128, 1, '-65']) {
        assert.equal(proximityBand('ble', invalid), 'unknown');
    }
    assert.equal(proximityBand('wifi', -50), 'unknown');
});

test('No scanning without explicit consent, installed adapter and a true local policy decision', async () => {
    let starts = 0;
    const adapter = { transport: 'wifi', start() { starts++; return () => {}; } };
    assert.equal(await new DiscoveryCoordinator().start({ allowScan: true }), false);
    assert.equal(await new DiscoveryCoordinator({ adapters: [adapter] }).start({ allowScan: true }), false);
    assert.equal(await new DiscoveryCoordinator({ adapters: [adapter], canScan: async () => true }).start(), false);
    assert.equal(await new DiscoveryCoordinator({ adapters: [adapter], canScan: async () => 'true' }).start({ allowScan: true }), false);
    assert.equal(await new DiscoveryCoordinator({ adapters: [adapter], canScan: async () => { throw Error('unavailable'); } }).start({ allowScan: true }), false);
    assert.equal(starts, 0);
    assert.throws(() => new DiscoveryCoordinator({ adapters: [adapter, adapter] }));
});

test('Revocation aborts scanning, clears observations and rejects stale adapter callbacks', async () => {
    let allowed = true, oldSink, signal, cleanups = 0;
    const adapter = { transport: 'ble', start(options) {
        oldSink = options.observe; signal = options.signal;
        return () => { cleanups++; };
    } };
    const coordinator = new DiscoveryCoordinator({ adapters: [adapter], canScan: () => allowed });
    assert.deepEqual(coordinator.availableTransports, ['ble']);
    assert.equal(await coordinator.start({ allowScan: true }), true);
    assert.equal(coordinator.state, 'running');
    assert.equal(oldSink(observation(1)), true);
    assert.equal(coordinator.snapshot().length, 1);
    const stale = oldSink;
    allowed = false;
    assert.equal(await coordinator.recheckPolicy(), false);
    assert.equal(signal.aborted, true);
    assert.equal(cleanups, 1);
    assert.equal(coordinator.state, 'idle');
    assert.deepEqual(coordinator.snapshot(), []);
    assert.equal(stale(observation(2)), false);
    allowed = true;
    assert.equal(await coordinator.start({ allowScan: true }), true);
    assert.equal(stale(observation(3)), false);
    assert.equal(oldSink(observation(4)), true);
    await coordinator.stop();
    assert.equal(cleanups, 2);
});

test('Stopping during native startup rejects overlap and disposes a late cleanup exactly once', async () => {
    let release, entered, cleaned = 0;
    const ready = new Promise(resolve => { entered = resolve; });
    const adapter = { transport: 'wifi', start() {
        entered();
        return new Promise(resolve => { release = () => resolve(() => { cleaned++; }); });
    } };
    const coordinator = new DiscoveryCoordinator({ adapters: [adapter], canScan: () => true });
    const pending = coordinator.start({ allowScan: true });
    await ready;
    const stopping = coordinator.stop();
    assert.equal(coordinator.state, 'stopping');
    assert.equal(await coordinator.start({ allowScan: true }), false);
    assert.deepEqual(coordinator.snapshot(), []);
    release();
    assert.equal(await pending, false);
    assert.equal(await stopping, true);
    assert.equal(cleaned, 1);
    assert.equal(coordinator.state, 'idle');
});

test('Partial startup rollback and cleanup failure are handled without reopening the gate', async () => {
    let cleaned = 0;
    const first = { transport: 'wifi', start: () => () => { cleaned++; } };
    const second = { transport: 'ble', start: () => { throw Error('permission denied'); } };
    const coordinator = new DiscoveryCoordinator({ adapters: [first, second], canScan: () => true });
    assert.equal(await coordinator.start({ allowScan: true }), false);
    assert.equal(cleaned, 1);
    assert.equal(coordinator.state, 'idle');
    const failing = new DiscoveryCoordinator({ adapters: [{ transport: 'wifi', start: () => () => { throw Error('cleanup failed'); } }], canScan: () => true });
    assert.equal(await failing.start({ allowScan: true }), true);
    assert.equal(await failing.stop(), false);
    assert.equal(failing.state, 'faulted');
    assert.equal(await failing.start({ allowScan: true }), false);
    assert.deepEqual(failing.snapshot(), []);
});


test('Authoritative native snapshots remove disappeared observations without touching the other transport', () => {
    let now = 0;
    const registry = new DiscoveryObservations({ now: () => now, capacity: 4, ttlMs: 1000 });
    assert.equal(registry.replaceTransport('wifi', [observation(1), observation(2)]), true);
    assert.equal(registry.replaceTransport('ble', [observation(1, -55)]), true);
    now = 50;
    assert.equal(registry.replaceTransport('wifi', [observation(2)]), true);
    assert.deepEqual(registry.snapshot().map(x => [x.transport,x.token]), [['ble',token(1)],['wifi',token(2)]]);
    assert.equal(registry.replaceTransport('wifi', [{token:'invalid'}]), false);
    assert.equal(registry.snapshot().length, 2);
    assert.equal(registry.replaceTransport('wifi', []), true);
    assert.deepEqual(registry.snapshot().map(x=>x.transport), ['ble']);
    now = 1050;
    assert.deepEqual(registry.snapshot(), []);
});

test('Old snapshot callbacks cannot resurrect a stopped generation', async () => {
    let sink;
    const coordinator = new DiscoveryCoordinator({
        adapters: [{transport:'wifi',start(options){sink=options.replaceObservations;return()=>{};}}],
        canScan:()=>true
    });
    assert.equal(await coordinator.start({allowScan:true}),true);
    const old=sink;
    assert.equal(old([observation(1)]),true);
    await coordinator.stop();
    assert.equal(old([observation(2)]),false);
    assert.equal(await coordinator.start({allowScan:true}),true);
    assert.equal(old([observation(3)]),false);
    assert.deepEqual(coordinator.snapshot(),[]);
    assert.equal(sink([observation(4)]),true);
    assert.equal(coordinator.snapshot()[0].token,token(4));
    await coordinator.stop();
});
