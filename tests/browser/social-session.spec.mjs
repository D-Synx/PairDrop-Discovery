import { test, expect } from '@playwright/test';
import { rtcConfig } from './rtc-config.mjs';

test('Dedicated WebRTC social channel enforces identity, mutual consent and local blocking', async ({ browser }) => {
    const contexts = await Promise.all([browser.newContext(), browser.newContext()]);
    const [a, b] = await Promise.all(contexts.map(context => context.newPage()));
    try {
        await Promise.all([a, b].map(page => page.goto('/config')));
        await Promise.all([a, b].map((page, index) => page.evaluate(async ({ index, rtcConfig }) => {
            const { SOCIAL_CHANNEL } = await import('/scripts/discovery/social-session.js');
            const { DiscoveryIdentityVault } = await import('/scripts/discovery/identity.js');
            const { IndexedDbProtectionStore, DiscoveryProtectionPolicy } = await import('/scripts/discovery/protection.js');
            const pc = new RTCPeerConnection(rtcConfig);
            const store = new IndexedDbProtectionStore();
            const vault = new DiscoveryIdentityVault();
            const identity = await vault.getOrCreate('local:social-test');
            await store.updateSettings({ socialEnabled: true });
            window.socialTest = { pc, store, vault, identity, policy: new DiscoveryProtectionPolicy({ store }), texts: [] };
            pc.ondatachannel = event => { window.socialTest.channel = event.channel; };
            if (index === 0) window.socialTest.channel = pc.createDataChannel(SOCIAL_CHANNEL, { ordered: true });
        }, { index, rtcConfig })));
        await a.evaluate(async () => {
            const pc = window.socialTest.pc;
            await pc.setLocalDescription(await pc.createOffer());
        });
        await expect.poll(() => a.evaluate(() => window.socialTest.pc.iceGatheringState), { timeout: 15000 }).toBe('complete');
        const offer = await a.evaluate(() => window.socialTest.pc.localDescription.toJSON());
        await b.evaluate(async offer => {
            const pc = window.socialTest.pc;
            await pc.setRemoteDescription(offer);
            await pc.setLocalDescription(await pc.createAnswer());
        }, offer);
        await expect.poll(() => b.evaluate(() => window.socialTest.pc.iceGatheringState), { timeout: 15000 }).toBe('complete');
        const answer = await b.evaluate(() => window.socialTest.pc.localDescription.toJSON());
        await a.evaluate(answer => window.socialTest.pc.setRemoteDescription(answer), answer);
        for (const page of [a, b]) {
            await expect.poll(() => page.evaluate(() => window.socialTest.channel?.readyState || 'absent'), { timeout: 15000 }).toBe('open');
            await expect.poll(() => page.evaluate(() => window.socialTest.pc.connectionState)).toBe('connected');
        }
        const fingerprints = await Promise.all([a, b].map(page => page.evaluate(() => window.socialTest.identity.fingerprint)));
        await Promise.all([a, b].map((page, index) => page.evaluate(async expectedFingerprint => {
            const { ProtectedSocialSession, deriveRtcContext } = await import('/scripts/discovery/social-session.js');
            const data = window.socialTest;
            const context = await deriveRtcContext(data.pc, data.channel);
            data.session = new ProtectedSocialSession({ ...context, channel: data.channel, identity: data.identity, policy: data.policy, expectedFingerprint });
            data.session.addEventListener('text', event => data.texts.push(event.detail));
        }, fingerprints[1 - index])));
        const state = page => page.evaluate(() => window.socialTest.session.state);
        expect(await a.evaluate(() => window.socialTest.session.sendText('not started'))).toBe(false);
        await Promise.all([a, b].map(page => page.evaluate(() => window.socialTest.session.start({ allowIdentityDisclosure: true }))));
        for (const page of [a, b]) {
            await expect.poll(() => state(page)).toBe('awaiting-consent');
            expect(await page.evaluate(() => window.socialTest.session.negotiatedCapabilities)).toEqual(['text-v1']);
        }
        expect(await a.evaluate(() => window.socialTest.session.accept())).toBe(true);
        expect(await a.evaluate(() => window.socialTest.session.sendText('before consent'))).toBe(false);
        expect(await b.evaluate(() => window.socialTest.session.accept())).toBe(true);
        for (const page of [a, b]) await expect.poll(() => state(page)).toBe('active');
        expect(await a.evaluate(() => window.socialTest.session.sendText('Discovery secure session 🐱'))).toBe(true);
        await expect.poll(() => b.evaluate(() => window.socialTest.texts)).toEqual(['Discovery secure session 🐱']);
        await b.evaluate(async () => {
            const { store, session } = window.socialTest;
            await store.block(session.remoteIdentity);
            await session.recheckPolicy();
        });
        for (const page of [a, b]) await expect.poll(() => state(page)).toBe('closed');
        expect(await a.evaluate(() => window.socialTest.session.sendText('after block'))).toBe(false);
    } finally { await Promise.all(contexts.map(context => context.close())); }
});
