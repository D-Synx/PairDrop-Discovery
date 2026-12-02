// Classic room authorization prerequisites for future Discovery protection.
// The existing secret format is retained for compatibility with stored pairings.
export const isRoomSecret = value => typeof value === 'string' && /^[\x00-\x7F]{64,256}$/.test(value);
export const isPairKey = value => typeof value === 'string' && /^\d{6}$/.test(value);
export const isPublicRoomId = value => typeof value === 'string' && /^[a-z]{5}$/.test(value);

export function isRoomMember(rooms, peer, roomType, roomId) {
    if (!peer || typeof roomId !== 'string') return false;
    if (!Object.hasOwn(rooms, roomId)) return false;
    const room = rooms[roomId];
    if (!room || !Object.hasOwn(room, peer.id) || room[peer.id] !== peer) return false;
    switch (roomType) {
        case 'ip':
            return peer.ip === roomId;
        case 'secret':
            return isRoomSecret(roomId) && Array.isArray(peer.roomSecrets) && peer.roomSecrets.includes(roomId);
        case 'public-id':
            return isPublicRoomId(roomId) && peer.publicRoomId === roomId;
        default:
            return false;
    }
}
