import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../public/scripts/network.js', import.meta.url), 'utf8');

function fixture() {
    const calls = [], errors = [], sent = [];
    let releaseRemote;
    class Candidate {
        constructor(data) { this.candidate = data.candidate; }
    }
    class Connection {
        constructor() { this.signalingState = 'stable'; this.remoteDescription = null; }
        async setRemoteDescription(description) {
            calls.push('remote:start');
            await new Promise(resolve => { releaseRemote = resolve; });
            this.remoteDescription = description;
            calls.push('remote:done');
        }
        async addIceCandidate(candidate) {
            if (!this.remoteDescription) throw new Error('Remote description not set');
            calls.push('ice:' + candidate.candidate);
        }
        async createAnswer() { calls.push('answer'); return { type: 'answer', sdp: 'fixture' }; }
        async setLocalDescription() { calls.push('local'); }
    }
    const RTCPeer = runInNewContext(source + '\nRTCPeer;', {
        RTCPeerConnection: Connection, RTCIceCandidate: Candidate, console
    });
    const peer = Object.create(RTCPeer.prototype);
    peer.rtcConfig = {};
    peer._onError = error => errors.push(error.message);
    peer._sendSignal = message => sent.push(message.sdp.type);
    peer._openConnection();
    return { peer, calls, errors, sent, release: () => releaseRemote() };
}

test('ICE before and during remote SDP is queued and processed in order', async () => {
    const { peer, calls, errors, sent, release } = fixture();
    await peer.onServerMessage({ ice: { candidate: 'early' } });
    assert.deepEqual(calls, []);
    const remote = peer.onServerMessage({ sdp: { type: 'offer', sdp: 'fixture' } });
    const late = peer.onServerMessage({ ice: { candidate: 'late' } });
    await Promise.resolve();
    assert.deepEqual(calls, ['remote:start']);
    release();
    await Promise.all([remote, late]);
    assert.deepEqual(calls, ['remote:start', 'remote:done', 'ice:early', 'answer', 'local', 'ice:late']);
    assert.deepEqual(sent, ['answer']);
    assert.deepEqual(errors, []);
});

test('Queued candidates from a replaced connection do not leak into a new connection', async () => {
    const { peer, calls, sent, errors, release } = fixture();
    await peer.onServerMessage({ ice: { candidate: 'old' } });
    const remote = peer.onServerMessage({ sdp: { type: 'offer', sdp: 'old' } });
    await Promise.resolve();
    peer._openConnection();
    release();
    await remote;
    assert.deepEqual(calls, ['remote:start', 'remote:done']);
    assert.deepEqual(sent, []);
    assert.deepEqual(errors, []);
    assert.equal(peer._signaling.pendingIce.length, 0);
});

test('Early ICE queue is bounded', async () => {
    const { peer, errors } = fixture();
    for (let i = 0; i < 260; i++) await peer.onServerMessage({ ice: { candidate: String(i) } });
    assert.equal(peer._signaling.pendingIce.length, 256);
    assert.equal(errors.length, 4);
});

test('Receiver announces a data channel only after it becomes open', () => {
    const { peer } = fixture();
    let opened = 0, onOpen;
    peer._isCaller = false;
    peer._onChannelOpened = () => opened++;
    peer._connect();
    const channel = {
        label: 'data-channel',
        readyState: 'connecting',
        addEventListener(type, handler, options) {
            assert.equal(type, 'open');
            assert.equal(options.once, true);
            onOpen = handler;
        }
    };
    peer._conn.ondatachannel({ channel });
    assert.equal(opened, 0);
    channel.readyState = 'open';
    onOpen();
    assert.equal(opened, 1);
});

test('Unknown incoming channel cannot replace Classic', () => {
    const { peer } = fixture();
    peer._isCaller = false;
    let closed = false;
    peer._onChannelOpened = () => assert.fail('Unexpected Classic channel replacement');
    peer._conn.ondatachannel({ channel: { label: 'unexpected', close() { closed = true; } } });
    assert.equal(closed, true);
});
