import { test, expect } from '@playwright/test';

test('Scoped Web Crypto identity persists across concurrent tabs and reloads without exporting private keys', async ({ browser, page }) => {
    // Use a same-origin JSON document: no Classic WebSocket peers or protocol traffic.
    await page.goto('/config');
    const sibling = await page.context().newPage();
    await sibling.goto('/config');
    const read = p => p.evaluate(async () => {
        const { IndexedDbIdentityStore, DiscoveryIdentityVault, randomIdentityToken, IdentityChallenges } =
            await import('/scripts/discovery/identity.js');
        const store = new IndexedDbIdentityStore({ databaseName: 'discovery-identity-browser-test' });
        const vault = new DiscoveryIdentityVault({ store });
        try {
            const identity = await vault.getOrCreate('local:browser-fixture');
            const context = { scope: identity.scope, audience: randomIdentityToken() };
            const book = new IdentityChallenges();
            const proof = await identity.prove(book.issue(context));
            const verified = await book.consume(proof, context);
            const replay = await book.consume(proof, context);
            const record = await store.get(identity.scope);
            let privateExportRejected = false;
            try { await crypto.subtle.exportKey('pkcs8', record.privateKey); } catch { privateExportRejected = true; }
            const other = await vault.getOrCreate('local:other-fixture');
            return { fingerprint: identity.fingerprint, verified: verified?.fingerprint, replay,
                privateExportRejected, privateExtractable: record.privateKey.extractable, other: other.fingerprint };
        } finally { await vault.close(); }
    });
    try {
        const [first, concurrent] = await Promise.all([read(page), read(sibling)]);
        expect(first.verified).toBe(first.fingerprint);
        expect(first.replay).toBeNull();
        expect(first.privateExportRejected).toBe(true);
        expect(first.privateExtractable).toBe(false);
        expect(first.other).not.toBe(first.fingerprint);
        expect(concurrent.fingerprint).toBe(first.fingerprint);
        await page.reload();
        expect((await read(page)).fingerprint).toBe(first.fingerprint);
        const isolated = await browser.newContext();
        try {
            const separate = await isolated.newPage();
            await separate.goto(page.url());
            expect((await read(separate)).fingerprint).not.toBe(first.fingerprint);
        } finally { await isolated.close(); }
    } finally { await sibling.close(); }
});
