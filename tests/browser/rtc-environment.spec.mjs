import { test, expect } from '@playwright/test';
import { rtcConfig, useTurnRelay } from './rtc-config.mjs';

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
        const [a, b] = pages;
        const offer = await a.evaluate(async () => {
            const pc = window.probe.pc;
            await pc.setLocalDescription(await pc.createOffer());
            return pc.localDescription.toJSON();
        });
        await expect.poll(() => a.evaluate(() => window.probe.pc.iceGatheringState), { timeout: 15000 }).toBe('complete');
        const completeOffer = await a.evaluate(() => window.probe.pc.localDescription.toJSON());
        const answer = await b.evaluate(async description => {
            const pc = window.probe.pc;
            await pc.setRemoteDescription(description);
            await pc.setLocalDescription(await pc.createAnswer());
            return pc.localDescription.toJSON();
        }, completeOffer);
        expect(offer.type).toBe('offer');
        expect(answer.type).toBe('answer');
        await expect.poll(() => b.evaluate(() => window.probe.pc.iceGatheringState), { timeout: 15000 }).toBe('complete');
        const completeAnswer = await b.evaluate(() => window.probe.pc.localDescription.toJSON());
        if (useTurnRelay) {
            expect(completeOffer.sdp).toMatch(/^a=candidate:.* typ relay\b/m);
            expect(completeAnswer.sdp).toMatch(/^a=candidate:.* typ relay\b/m);
        }
        await a.evaluate(description => window.probe.pc.setRemoteDescription(description), completeAnswer);
        for (const page of pages) {
            await expect.poll(() => page.evaluate(() => window.probe.channel?.readyState || 'absent'), { timeout: 15000 }).toBe('open');
        }
        await a.evaluate(() => window.probe.channel.send('foundation-probe'));
        await expect.poll(() => b.evaluate(() => window.probe.received)).toBe('foundation-probe');
    } finally {
        await Promise.all(contexts.map(c => c.close()));
    }
});
