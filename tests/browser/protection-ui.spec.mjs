import { test, expect } from '@playwright/test';

test('Ghost settings are opt-in, persistent across tabs and do not alter Classic', async ({ page }) => {
    const other = await page.context().newPage();
    try {
        await Promise.all([page, other].map(p => p.goto('/')));
        for (const p of [page, other]) {
            await expect(p.locator('#discovery-view-toggle')).toBeVisible();
            if (await p.locator('#discovery-view-toggle').getAttribute('aria-pressed') !== 'true') await p.locator('#discovery-view-toggle').click();
            await p.locator('#discovery-protection > summary').click();
            await expect(p.locator('#discovery-ghost')).toBeEnabled();
            await expect(p.locator('#discovery-social-enabled')).not.toBeChecked();
            await expect(p.locator('#discovery-ghost')).not.toBeChecked();
        }
        await page.locator('#discovery-social-enabled').check();
        await expect(other.locator('#discovery-social-enabled')).toBeChecked();
        await expect(other.locator('#discovery-ghost')).toBeEnabled();
        await other.locator('#discovery-ghost').check();
        await expect(page.locator('#discovery-ghost')).toBeChecked();
        await expect(page.locator('#discovery-social-invite')).toBeDisabled();
        await expect(page.locator('#discovery-ghost')).toBeEnabled();
        await page.locator('#discovery-view-toggle').click();
        await expect(page.locator('#discovery-protection')).toBeHidden();
        await expect(page.locator('body')).not.toHaveClass(/discovery-view/);
    } finally { await other.close(); }
});

test('Pending and failed protection writes never grant provisional social admission', async ({ page }) => {
    await page.goto('/');
    const mode = page.locator('#discovery-view-toggle');
    await expect(mode).toBeVisible();
    if (await mode.getAttribute('aria-pressed') !== 'true') await mode.click();
    await page.locator('#discovery-protection > summary').click();
    const social = page.locator('#discovery-social-enabled');
    const ghost = page.locator('#discovery-ghost');
    const status = page.locator('#discovery-protection-status');
    await expect(social).toBeEnabled();

    // Intercept only the timing of the real IndexedDB operation; keep the normal UI.
    await page.evaluate(async () => {
        const { IndexedDbProtectionStore } = await import('/scripts/discovery/protection.js');
        const original = IndexedDbProtectionStore.prototype.updateSettings;
        IndexedDbProtectionStore.prototype.updateSettings = async function (patch) {
            await new Promise((resolve, reject) => {
                window.finishPrivacyWrite = success => {
                    delete window.finishPrivacyWrite;
                    if (success) resolve();
                    else reject(new Error('Synthetic storage failure'));
                };
            });
            return original.call(this, patch);
        };
        window.readPersistedPrivacy = async () => {
            const store = new IndexedDbProtectionStore();
            try { return await store.getSettings(); } finally { await store.close(); }
        };
        window.refreshPrivacyForTest = () => {
            const channel = new BroadcastChannel('pairdrop-discovery-protection-changes-v1');
            channel.postMessage('changed');
            channel.close();
        };
    });
    const read = () => page.evaluate(() => window.readPersistedPrivacy());
    const release = async success => {
        await expect.poll(() => page.evaluate(() => typeof window.finishPrivacyWrite)).toBe('function');
        await page.evaluate(value => window.finishPrivacyWrite(value), success);
    };

    await social.check();
    await expect(social).toBeChecked();
    await expect(social).toBeDisabled();
    await expect(ghost).toBeDisabled();
    await expect(status).toContainText('Saving');
    expect(await read()).toEqual({ socialEnabled: false, ghost: false });
    await page.evaluate(() => window.refreshPrivacyForTest());
    // Ensure the periodic refresh also has a chance to run during the pending write.
    await page.waitForTimeout(1200);
    await expect(social).toBeChecked();
    await expect(social).toBeDisabled();
    await expect(page.locator('#discovery-social-invite')).toBeDisabled();
    await release(true);
    await expect(social).toBeEnabled();
    await expect(status).toContainText('Ready for paired invitations');
    expect(await read()).toEqual({ socialEnabled: true, ghost: false });

    await ghost.check();
    await expect(ghost).toBeChecked();
    await expect(ghost).toBeDisabled();
    await release(false);
    await expect(ghost).toBeEnabled();
    await expect(ghost).not.toBeChecked();
    await expect(status).toContainText('storage unavailable');
    await expect(page.locator('#discovery-social-peer')).toBeDisabled();
    expect(await read()).toEqual({ socialEnabled: true, ghost: false });

    await ghost.check();
    await release(true);
    await expect(ghost).toBeEnabled();
    await expect(ghost).toBeChecked();
    await expect(status).toContainText('Ghost active');
    expect(await read()).toEqual({ socialEnabled: true, ghost: true });
});
