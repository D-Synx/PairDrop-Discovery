import { test, expect } from '@playwright/test';

test('Protection settings and scoped blocklist are durable across tabs and fail closed', async ({ page }) => {
    await page.goto('/config');
    const other = await page.context().newPage();
    await other.goto('/config');
    const run = (p, action) => p.evaluate(async action => {
        const { IndexedDbProtectionStore, DiscoveryProtectionPolicy } = await import('/scripts/discovery/protection.js');
        const { DiscoveryIdentityVault, IndexedDbIdentityStore, IdentityChallenges, randomIdentityToken } = await import('/scripts/discovery/identity.js');
        const store = new IndexedDbProtectionStore({ databaseName: 'protection-browser-test', capacity: 2, now: () => 123 });
        const policy = new DiscoveryProtectionPolicy({ store });
        const vault = new DiscoveryIdentityVault({ store: new IndexedDbIdentityStore({ databaseName: 'protection-test-identity' }) });
        // Use an actual signed identity proof, not a nickname or a claimed fingerprint.
        const id = await vault.getOrCreate('local:fixture');
        const context = { scope: id.scope, audience: randomIdentityToken() };
        const challenges = new IdentityChallenges();
        const verified = await challenges.consume(await id.prove(challenges.issue(context)), context);
        const distinctScope = { scope: 'local:other', fingerprint: verified.fingerprint };
        try {
            if (action === 'enable') return await store.updateSettings({ socialEnabled: true });
            if (action === 'ghost') return await store.updateSettings({ ghost: true });
            if (action === 'unghost') return await store.updateSettings({ ghost: false });
            if (action === 'block') return await store.block({ ...verified, name: 'ignored', ip: 'ignored' });
            if (action === 'unblock') return await store.unblock(verified);
            if (action === 'fill') return await store.block(distinctScope);
            if (action === 'overflow') {
                try { await store.block({ scope: 'local:third', fingerprint: verified.fingerprint }); }
                catch (error) { return error.message; }
                return 'unexpected insertion';
            }
            if (action === 'invalid') {
                let rejected = 0;
                for (const work of [() => store.block({ scope: [], fingerprint: 'bad' }), () => store.updateSettings({ socialEnabled: 'true' })]) {
                    try { await work(); } catch { rejected++; }
                }
                return rejected;
            }
            return {
                settings: await store.getSettings(),
                allowedPresence: await policy.canAdvertiseSocial(),
                peer: await policy.assessVerifiedPeer(verified),
                otherScope: await policy.assessVerifiedPeer(distinctScope),
                blocks: await store.list()
            };
        } finally { await Promise.all([store.close(), vault.close()]); }
    }, action);
    try {
        expect(await run(page, 'read')).toEqual({
            settings: { socialEnabled: false, ghost: false }, allowedPresence: false,
            peer: 'deny', otherScope: 'deny', blocks: []
        });
        expect(await run(page, 'enable')).toEqual({ socialEnabled: true, ghost: false });
        expect((await run(other, 'read')).peer).toBe('consent-required');
        const results = await Promise.all([run(page, 'block'), run(other, 'block')]);
        expect(results.filter(Boolean)).toHaveLength(1);
        await page.reload();
        const blocked = await run(page, 'read');
        expect(blocked.peer).toBe('deny');
        expect(blocked.otherScope).toBe('consent-required');
        expect(blocked.blocks).toHaveLength(1);
        expect(Object.keys(blocked.blocks[0]).sort()).toEqual(['blockedAt', 'fingerprint', 'scope']);
        expect(blocked.blocks[0].blockedAt).toBe(123);
        expect(await run(other, 'fill')).toBe(true);
        expect(await run(page, 'overflow')).toContain('capacity');
        expect((await run(other, 'read')).blocks).toHaveLength(2);
        expect(await run(other, 'unblock')).toBe(true);
        expect((await run(page, 'read')).peer).toBe('consent-required');
        expect(await run(other, 'ghost')).toEqual({ socialEnabled: true, ghost: true });
        const ghost = await run(page, 'read');
        expect(ghost.allowedPresence).toBe(false);
        expect(ghost.peer).toBe('deny');
        await run(other, 'unghost');
        expect((await run(page, 'read')).peer).toBe('consent-required');
        expect((await run(page, 'read')).otherScope).toBe('deny');
        expect(await run(page, 'invalid')).toBe(2);
        expect((await run(page, 'read')).blocks).toHaveLength(1);
    } finally { await other.close(); }
});
