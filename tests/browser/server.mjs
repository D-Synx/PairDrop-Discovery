// Isolated browser-test instance with local-only ICE and no WebSocket data fallback.
import PairDropServer from '../../server/server.js';
import PairDropWsServer from '../../server/ws-server.js';
import { rtcConfig } from './rtc-config.mjs';

const conf = {
    port: 4173,
    localhostOnly: true,
    debugMode: false,
    rateLimit: false,
    buttons: Object.fromEntries(['donation', 'twitter', 'mastodon', 'bluesky', 'custom', 'privacypolicy'].map(name => [name + '_button', {}])),
    signalingServer: false,
    rtcConfig,
    wsFallback: false,
    ipv6Localize: false
};
const { server } = new PairDropServer(conf);
new PairDropWsServer(server, conf);


// Optional upstream compatibility fixture: original PairDrop 1.11.3 server
// and web client, checked out from the preserved baseline without edits.
if (process.env.PAIRDROP_ORIGIN_FIXTURE) {
    const { pathToFileURL } = await import('node:url');
    const { resolve } = await import('node:path');
    const upstream = process.env.PAIRDROP_ORIGIN_FIXTURE;
    const { default: OriginalServer } = await import(pathToFileURL(resolve(upstream,'server/server.js')).href);
    const { default: OriginalWs } = await import(pathToFileURL(resolve(upstream,'server/ws-server.js')).href);
    const originalConf = { ...conf, port:4174 };
    const original = new OriginalServer(originalConf);
    new OriginalWs(original.server,originalConf);
    // Serve the Discovery client from a different origin, with no signaling
    // implementation of its own. Only the original server sees signaling.
    new PairDropServer({ ...conf, port:4175, signalingServer:'127.0.0.1:4174/' });
}
