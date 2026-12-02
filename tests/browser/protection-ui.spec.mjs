import { test, expect } from '@playwright/test';

test('Ghost settings are opt-in, persistent across tabs and do not alter Classic', async ({ page }) => {
    const other = await page.context().newPage();
    try {
        await Promise.all([page, other].map(p => p.goto('/')));
        for (const p of [page, other]) {
            await expect(p.locator('#discovery-view-toggle')).toBeVisible();
            await p.locator('#discovery-view-toggle').click();
            await p.locator('#discovery-protection summary').click();
            await expect(p.locator('#discovery-ghost')).toBeEnabled();
            await expect(p.locator('#discovery-social-enabled')).not.toBeChecked();
            await expect(p.locator('#discovery-ghost')).not.toBeChecked();
        }
        await page.locator('#discovery-social-enabled').check();
        await expect(other.locator('#discovery-social-enabled')).toBeChecked();
        await other.locator('#discovery-ghost').check();
        await expect(page.locator('#discovery-ghost')).toBeChecked();
        await expect(page.locator('#discovery-social-invite')).toBeDisabled();
        await page.locator('#discovery-view-toggle').click();
        await expect(page.locator('#discovery-protection')).toBeHidden();
        await expect(page.locator('body')).not.toHaveClass(/discovery-view/);
    } finally { await other.close(); }
});
