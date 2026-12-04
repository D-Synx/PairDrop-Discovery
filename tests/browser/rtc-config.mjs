export const useTurnRelay = process.env.PAIRDROP_TEST_TURN === '1';
export const turnPort = 3479;

export const rtcConfig = useTurnRelay ? {
    iceTransportPolicy: 'relay',
    iceServers: [{
        urls: `turn:127.0.0.1:${turnPort}?transport=tcp`,
        username: 'pairdrop-test',
        credential: 'local-fixture'
    }]
} : { iceServers: [] };
