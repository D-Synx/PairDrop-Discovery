import { test, expect } from '@playwright/test';
import { rtcConfig } from './rtc-config.mjs';
import { connectRtcPeers } from './rtc-peers.mjs';

test('Browser environment can open a local WebRTC data channel without PairDrop signaling', async ({ browser }) => {
    const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
    const pages = await Promise.all(contexts.map(c => c.newPage()));
    try {
        // Separate browser contexts with local-only ICE and no application peers.
        await Promise.all(pages.map(page => page.goto('http://127.0.0.1:4173/config')));
        await Promise.all(pages.map((page, index) => page.evaluate(({ index, rtcConfig }) => {
            const pc = new RTCPeerConnection(rtcConfig);
            window.probe = { pc, received: null };
            pc.ondatachannel = event => {
                window.probe.channel = event.channel;
                event.channel.onmessage = message => { window.probe.received = message.data; };
            };
            if (index === 0) window.probe.channel = pc.createDataChannel('foundation-probe');
        }, { index, rtcConfig })));
        await connectRtcPeers(pages, 'probe');
        const [a, b] = pages;
        await a.evaluate(() => window.probe.channel.send('foundation-probe'));
        await expect.poll(() => b.evaluate(() => window.probe.received)).toBe('foundation-probe');
    } finally {
        await Promise.all(contexts.map(c => c.close()));
    }
});
