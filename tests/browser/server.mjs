// Isolated browser-test instance: no external STUN/TURN or WebSocket data fallback.
import PairDropServer from '../../server/server.js';
import PairDropWsServer from '../../server/ws-server.js';

const conf = {
    port: 4173,
    localhostOnly: true,
    debugMode: false,
    rateLimit: false,
    buttons: Object.fromEntries(['donation', 'twitter', 'mastodon', 'bluesky', 'custom', 'privacypolicy'].map(name => [name + '_button', {}])),
    signalingServer: false,
    rtcConfig: { iceServers: [] },
    wsFallback: false,
    ipv6Localize: false
};
const { server } = new PairDropServer(conf);
new PairDropWsServer(server, conf);
