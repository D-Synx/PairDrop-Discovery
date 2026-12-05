import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, access } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import WebSocket from 'ws';
import { discoveryFeatures, getDiscoveryCapabilities } from '../public/scripts/discovery/foundation.js';

const timeout = 5000;
async function until(predicate, description) {
  const end = Date.now() + timeout;
  do {
    const value = predicate();
    if (value !== undefined && value !== false) return value;
    await delay(20);
  } while (Date.now() < end);
  throw new Error('Timed out: ' + description);
}
async function startServer(t) {
  const script = `
import PairDropServer from './server/server.js';
import PairDropWsServer from './server/ws-server.js';
const conf = {
  port: 0, localhostOnly: true, debugMode: false, rateLimit: false,
  buttons: {}, signalingServer: false, rtcConfig: { iceServers: [] },
  wsFallback: true, ipv6Localize: false
};
const {server} = new PairDropServer(conf);
new PairDropWsServer(server, conf);
server.on('listening', () => console.log('DISCOVERY_TEST_PORT=' + server.address().port));
`;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
    cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe']
  });
  let logs = '', failure;
  child.stdout.on('data', chunk => { logs += chunk; });
  child.stderr.on('data', chunk => { logs += chunk; });
  child.on('error', error => { failure = error; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  });
  const port = await until(() => {
    if (failure) throw failure;
    if (child.exitCode !== null) throw new Error(logs);
    const match = logs.match(/DISCOVERY_TEST_PORT=(\d+)/);
    return match ? Number(match[1]) : undefined;
  }, 'HTTP server startup');
  return { http: 'http://127.0.0.1:' + port, ws: 'ws://127.0.0.1:' + port };
}
async function connect(t, base, query = '') {
  const socket = new WebSocket(base + '/server/webrtc?' + query, {
    headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0.0.0 Safari/537.36' }
  });
  const inbox = [];
  let failure;
  socket.on('error', error => { failure = error; });
  socket.on('message', data => {
    const message = JSON.parse(data.toString());
    if (message.type === 'ping') {
      socket.send(JSON.stringify({ type: 'pong' }));
      return;
    }
    inbox.push(message);
  });
  t.after(() => socket.terminate());
  await until(() => {
    if (failure) throw failure;
    return socket.readyState === WebSocket.OPEN;
  }, 'WebSocket connection');
  const take = async (type, filter = () => true) => until(() => {
    if (failure) throw failure;
    const index = inbox.findIndex(message => message.type === type && filter(message));
    return index < 0 ? undefined : inbox.splice(index, 1)[0];
  }, 'WebSocket message ' + type);
  const config = await take('ws-config');
  const identity = await take('display-name');
  assert.equal(config.wsConfig.wsFallback, true);
  assert.ok(identity.peerId);
  assert.ok(identity.peerIdHash);
  return { socket, identity, take, send: message => socket.send(JSON.stringify(message)) };
}
test('Classic HTTP, discovery, pairing, rooms, relay and reconnect', { timeout: 35000 }, async t => {
  const endpoint = await startServer(t);
  for (const path of ['/', '/config', '/manifest.json', '/service-worker.js', '/lang/en.json', '/lang/fr.json', '/styles/styles-main.css', '/scripts/main.js']) {
    const response = await fetch(endpoint.http + path, { redirect: 'manual', signal: AbortSignal.timeout(timeout) });
    assert.equal(response.status, 200, path);
    if (path === '/config') assert.equal((await response.json()).signalingServer, false);
    else assert.ok((await response.text()).length > 0, path + ' content');
  }
  const a = await connect(t, endpoint.ws, 'webrtc_supported=true');
  const b = await connect(t, endpoint.ws, 'webrtc_supported=true');
  assert.notEqual(a.identity.peerId, b.identity.peerId);
  a.send({ type: 'join-ip-room' });
  assert.equal((await a.take('peers', m => m.roomType === 'ip')).peers.length, 0);
  b.send({ type: 'join-ip-room' });
  assert.equal((await a.take('peer-joined', m => m.roomType === 'ip')).peer.id, b.identity.peerId);
  assert.ok((await b.take('peers', m => m.roomType === 'ip')).peers.some(p => p.id === a.identity.peerId));

  // Synthetic messages through the optional WebSocket fallback, not actual browser transfers.
  const text = Buffer.from('Discovery test').toString('base64');
  a.send({ type: 'text', text, roomType: 'ip', to: b.identity.peerId });
  const relayed = await b.take('text');
  assert.equal(relayed.text, text);
  assert.equal(relayed.sender.id, a.identity.peerId);
  const chunk = Buffer.from('fixture file bytes').toString('base64');
  a.send({ type: 'ws-chunk', chunk, roomType: 'ip', to: b.identity.peerId });
  assert.equal((await b.take('ws-chunk')).chunk, chunk);

  a.send({ type: 'pair-device-initiate' });
  const pair = await a.take('pair-device-initiated');
  assert.match(pair.pairKey, /^\d{6}$/);
  b.send({ type: 'pair-device-join', pairKey: pair.pairKey });
  assert.equal((await b.take('pair-device-joined')).peerId, a.identity.peerId);
  assert.equal((await a.take('pair-device-joined')).peerId, b.identity.peerId);
  a.send({ type: 'create-public-room' });
  const room = await a.take('public-room-created');
  assert.equal(room.roomId.length, 5);
  b.send({ type: 'join-public-room', publicRoomId: room.roomId });
  assert.ok((await b.take('peers', m => m.roomType === 'public-id')).peers.some(p => p.id === a.identity.peerId));
  b.send({ type: 'leave-public-room' });
  await b.take('public-room-left');

  a.send({ type: 'disconnect' });
  await b.take('peer-left', m => m.roomType === 'ip' && m.peerId === a.identity.peerId);
  const query = new URLSearchParams({ peer_id: a.identity.peerId, peer_id_hash: a.identity.peerIdHash, webrtc_supported: 'true' });
  const reconnected = await connect(t, endpoint.ws, query.toString());
  assert.equal(reconnected.identity.peerId, a.identity.peerId);
  reconnected.send({ type: 'join-ip-room' });
  assert.equal((await b.take('peer-joined', m => m.roomType === 'ip' && m.peer.id === a.identity.peerId)).peer.id, a.identity.peerId);
});
test('PWA manifest and precache references resolve', async () => {
  const manifest = JSON.parse(await readFile('public/manifest.json', 'utf8'));
  assert.equal(manifest.display, 'standalone');
  for (const item of [...manifest.icons, ...(manifest.screenshots || [])]) await access(resolve('public', item.src));
  const serviceWorker = await readFile('public/service-worker.js', 'utf8');
  const match = serviceWorker.match(/const relativePathsToCache = \[([\s\S]*?)\];/);
  assert.ok(match, 'Expected upstream precache list');
  for (const item of match[1].matchAll(/'([^']+)'/g)) await access(resolve('public', item[1]));
  for (const lang of ['en', 'fr']) JSON.parse(await readFile('public/lang/' + lang + '.json', 'utf8'));
});
test('Discovery is disabled and capability inspection is passive', () => {
  assert.ok(Object.isFrozen(discoveryFeatures));
  assert.ok(Object.values(discoveryFeatures).every(value => value === false));
  assert.deepEqual(getDiscoveryCapabilities({}), {
    secureContext: false, webRtc: false, webBluetoothApi: false, nativeBluetoothDiscovery: false
  });
  assert.deepEqual(getDiscoveryCapabilities({ isSecureContext: true, RTCPeerConnection: class {}, navigator: { bluetooth: { requestDevice() { throw new Error('Unexpected permission request'); } } } }), {
    secureContext: true, webRtc: true, webBluetoothApi: true, nativeBluetoothDiscovery: false
  });
});

test('Abrupt socket closure removes the peer from every room and permits a clean reconnect', { timeout: 35000 }, async t => {
  const endpoint = await startServer(t);
  const a = await connect(t, endpoint.ws);
  const b = await connect(t, endpoint.ws);
  a.send({ type: 'join-ip-room' });
  await a.take('peers', m => m.roomType === 'ip');
  b.send({ type: 'join-ip-room' });
  await b.take('peers', m => m.roomType === 'ip');
  await a.take('peer-joined', m => m.roomType === 'ip');

  const secrets = ['a'.repeat(64), 'b'.repeat(64)];
  a.send({ type: 'room-secrets', roomSecrets: secrets });
  for (const secret of secrets) await a.take('peers', m => m.roomId === secret);
  b.send({ type: 'room-secrets', roomSecrets: secrets });
  for (const secret of secrets) {
    await b.take('peers', m => m.roomId === secret);
    await a.take('peer-joined', m => m.roomId === secret);
  }

  // No application-level disconnect frame: simulate transport loss.
  b.socket.terminate();
  await a.take('peer-left', m => m.roomType === 'ip' && m.peerId === b.identity.peerId);
  for (const secret of secrets) {
    await a.take('peer-left', m => m.roomId === secret && m.peerId === b.identity.peerId);
  }
  const query = new URLSearchParams({ peer_id: b.identity.peerId, peer_id_hash: b.identity.peerIdHash });
  const replacement = await connect(t, endpoint.ws, query.toString());
  replacement.send({ type: 'join-ip-room' });
  const peers = await replacement.take('peers', m => m.roomType === 'ip');
  assert.deepEqual(peers.peers.map(p => p.id), [a.identity.peerId]);
  await a.take('peer-joined', m => m.peer.id === replacement.identity.peerId);
  const closed = once(replacement.socket, 'close');
  const next = await connect(t, endpoint.ws, query.toString());
  await closed;
  next.send({ type: 'join-ip-room' });
  await next.take('peers', m => m.roomType === 'ip');
  await a.take('peer-joined', m => m.peer.id === next.identity.peerId);
  next.send({ type: 'text', roomType: 'ip', to: a.identity.peerId, text: 'still-connected' });
  assert.equal((await a.take('text')).text, 'still-connected');
});

test('Malformed requests and non-members cannot relay or modify another room', { timeout: 35000 }, async t => {
  const endpoint = await startServer(t);
  const a = await connect(t, endpoint.ws);
  const b = await connect(t, endpoint.ws);
  const outsider = await connect(t, endpoint.ws);
  a.send({ type: 'join-ip-room' });
  await a.take('peers', m => m.roomType === 'ip');
  b.send({ type: 'join-ip-room' });
  await b.take('peers', m => m.roomType === 'ip');
  await a.take('peer-joined', m => m.roomType === 'ip');
  const secret = 's'.repeat(64);
  a.send({ type: 'room-secrets', roomSecrets: [secret] });
  await a.take('peers', m => m.roomId === secret);
  b.send({ type: 'room-secrets', roomSecrets: [secret] });
  await b.take('peers', m => m.roomId === secret);
  await a.take('peer-joined', m => m.roomId === secret);
  a.send({ type: 'create-public-room' });
  const { roomId } = await a.take('public-room-created');
  await a.take('peers', m => m.roomType === 'public-id');
  b.send({ type: 'join-public-room', publicRoomId: roomId });
  await b.take('peers', m => m.roomId === roomId);
  await a.take('peer-joined', m => m.roomId === roomId);

  // The fixture uses only synthetic local peers and synthetic messages.
  outsider.send(null);
  outsider.send([]);
  outsider.send('not an object');
  outsider.send({ type: 'room-secrets', roomSecrets: {} });
  outsider.send({ type: 'room-secrets-deleted', roomSecrets: null });
  outsider.send({ type: 'room-secrets', roomSecrets: [[secret]] });
  outsider.send({ type: 'pair-device-join', pairKey: 'constructor' });
  await outsider.take('pair-device-join-key-invalid');
  outsider.send({ type: 'join-public-room', publicRoomId: '__proto__', createIfInvalid: true });
  await outsider.take('public-room-id-invalid');

  // Knowledge of a room or recipient is not itself membership.
  for (const scope of [{ roomType: 'ip' }, { roomType: 'secret', roomId: secret }, { roomType: 'public-id', roomId }]) {
    outsider.send({ type: 'text', ...scope, to: b.identity.peerId, text: 'unauthorized' });
  }
  outsider.send({ type: 'signal', roomType: 'secret', roomId: secret, to: b.identity.peerId, sdp: { type: 'offer', sdp: 'unauthorized' } });
  outsider.send({ type: 'room-secrets-deleted', roomSecrets: [secret] });
  outsider.send({ type: 'regenerate-room-secret', roomSecret: secret });
  outsider.send({ type: 'leave-public-room' });
  await outsider.take('public-room-left'); // ordered processing barrier

  a.send({ type: 'text', roomType: 'invalid-scope', roomId: secret, to: b.identity.peerId, text: 'invalid-scope' });
  for (const scope of [{ roomType: 'ip' }, { roomType: 'secret', roomId: secret }, { roomType: 'public-id', roomId }]) {
    a.send({ type: 'text', ...scope, to: b.identity.peerId, text: 'authorized-' + scope.roomType });
    const relayed = await b.take('text');
    assert.equal(relayed.text, 'authorized-' + scope.roomType);
    assert.equal(relayed.sender.id, a.identity.peerId);
  }
  a.send({ type: 'signal', roomType: 'secret', roomId: secret, to: b.identity.peerId, sdp: { type: 'offer', sdp: 'authorized' } });
  const signal = await b.take('signal');
  assert.equal(signal.sdp.sdp, 'authorized');
  assert.equal(signal.sender.id, a.identity.peerId);

  // A real member retains the existing secret regeneration and deletion behavior.
  a.send({ type: 'regenerate-room-secret', roomSecret: secret });
  const regenerated = await b.take('room-secret-regenerated');
  assert.equal(regenerated.oldRoomSecret, secret);
  assert.equal(regenerated.newRoomSecret.length, 256);
  const newSecret = regenerated.newRoomSecret;
  a.send({ type: 'room-secrets', roomSecrets: [newSecret] });
  await a.take('peers', m => m.roomId === newSecret);
  b.send({ type: 'room-secrets', roomSecrets: [newSecret] });
  await b.take('peers', m => m.roomId === newSecret);
  await a.take('peer-joined', m => m.roomId === newSecret);
  a.send({ type: 'room-secrets-deleted', roomSecrets: [newSecret] });
  assert.equal((await b.take('secret-room-deleted')).roomSecret, newSecret);
});

test('An existing pair regains signaling without joining the local discovery room', { timeout: 35000 }, async t => {
  const endpoint = await startServer(t);
  const a = await connect(t, endpoint.ws);
  const b = await connect(t, endpoint.ws);
  a.send({ type: 'join-ip-room' });
  await a.take('peers', m => m.roomType === 'ip');
  b.send({ type: 'join-ip-room' });
  await b.take('peers', m => m.roomType === 'ip');

  a.send({ type: 'pair-device-initiate' });
  const { pairKey } = await a.take('pair-device-initiated');
  b.send({ type: 'pair-device-join', pairKey });
  const { roomSecret } = await a.take('pair-device-joined');
  assert.equal((await b.take('pair-device-joined')).roomSecret, roomSecret);
  await a.take('peer-joined', m => m.roomType === 'secret' && m.peer.id === b.identity.peerId);
  b.socket.terminate();
  await a.take('peer-left', m => m.roomType === 'secret' && m.peerId === b.identity.peerId);

  const query = new URLSearchParams({ peer_id: b.identity.peerId, peer_id_hash: b.identity.peerIdHash });
  const resumed = await connect(t, endpoint.ws, query.toString());
  assert.equal(resumed.identity.peerId, b.identity.peerId);
  // No join-ip-room or fresh pairing code is sent by the replacement.
  resumed.send({ type: 'room-secrets', roomSecrets: [roomSecret] });
  const peers = await resumed.take('peers', m => m.roomType === 'secret');
  assert.deepEqual(peers.peers.map(p => p.id), [a.identity.peerId]);
  await a.take('peer-joined', m => m.roomType === 'secret' && m.peer.id === b.identity.peerId);

  resumed.send({ type: 'signal', roomType: 'secret', roomId: roomSecret, to: a.identity.peerId });
  const signal = await a.take('signal');
  assert.equal(signal.sender.id, b.identity.peerId);
  assert.equal(signal.roomType, 'secret');
});
