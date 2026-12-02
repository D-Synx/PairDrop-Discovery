import test from 'node:test';
import assert from 'node:assert/strict';
import { isRoomSecret, isPairKey, isPublicRoomId, isRoomMember } from '../server/room-policy.js';

test('Classic room identifiers retain valid formats without coercing untrusted objects', () => {
    const secret = 's'.repeat(64);
    assert.equal(isRoomSecret(secret), true);
    assert.equal(isRoomSecret('s'.repeat(256)), true);
    assert.equal(isRoomSecret([secret]), false);
    assert.equal(isRoomSecret('s'.repeat(63)), false);
    assert.equal(isPairKey('000001'), true);
    assert.equal(isPairKey(123456), false);
    assert.equal(isPairKey('constructor'), false);
    assert.equal(isPublicRoomId('abcde'), true);
    assert.equal(isPublicRoomId('__proto__'), false);
    assert.equal(isPublicRoomId(['abcde']), false);
});

test('Room membership requires the correct live socket and scope', () => {
    const peer = { id: 'fixture', ip: '127.0.0.1', roomSecrets: ['s'.repeat(64)], publicRoomId: 'abcde' };
    const rooms = Object.create(null);
    for (const id of [peer.ip, peer.publicRoomId, ...peer.roomSecrets]) rooms[id] = Object.assign(Object.create(null), { fixture: peer });
    assert.equal(isRoomMember(rooms, peer, 'ip', peer.ip), true);
    assert.equal(isRoomMember(rooms, peer, 'secret', peer.roomSecrets[0]), true);
    assert.equal(isRoomMember(rooms, peer, 'public-id', peer.publicRoomId), true);
    assert.equal(isRoomMember(rooms, { ...peer }, 'ip', peer.ip), false);
    assert.equal(isRoomMember(rooms, peer, 'secret', peer.publicRoomId), false);
    assert.equal(isRoomMember(rooms, peer, 'unknown', peer.ip), false);
    assert.equal(isRoomMember({}, peer, 'public-id', 'constructor'), false);
});
