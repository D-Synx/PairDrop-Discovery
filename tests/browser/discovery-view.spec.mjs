import { test, expect } from '@playwright/test';

test('Discovery is an opt-in view with a local avatar and a reversible Classic layout', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('#discovery-view-toggle');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#discovery-workspace')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#discovery-workspace')).toBeVisible();
    await expect(page.locator('#discovery-peer-count')).toHaveText('0');
    await expect(page.locator('#discovery-radar-dots circle')).toHaveCount(0);
    await page.locator('#discovery-avatar').selectOption('fox');
    await expect(page.locator('#discovery-avatar-preview')).toHaveAttribute('src', 'images/discovery/avatars/fox.svg');
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#discovery-avatar')).toHaveValue('fox');
    for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        for (const [width, height] of [[320, 640], [390, 844], [844, 390], [768, 1024], [1440, 900]]) {
            await page.setViewportSize({ width, height });
            await expect.poll(() => page.evaluate(() => {
                const center = document.querySelector('#center');
                const workspace = document.getElementById('discovery-workspace');
                return center.scrollWidth <= center.clientWidth + 1 &&
                    workspace.scrollWidth <= workspace.clientWidth + 1 &&
                    document.documentElement.scrollWidth <= innerWidth + 1;
            })).toBe(true);
        }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#discovery-workspace')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/discovery-view/);
});
