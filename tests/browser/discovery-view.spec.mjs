import { test, expect } from '@playwright/test';

test('Discovery is an opt-in view with a local avatar and a reversible Classic layout', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('#discovery-view-toggle');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#discovery-workspace')).toBeHidden();
    await expect(page.locator('#discovery-nav')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#discovery-workspace')).toBeVisible();
    await expect(page.locator('#discovery-peer-count')).toHaveText('0');
    await expect(page.locator('#discovery-radar-dots circle')).toHaveCount(0);
    await expect(page.locator('#discovery-radar-markers button')).toHaveCount(0);
    await expect(page.locator('#discovery-radar-more')).toBeHidden();
    const tools = page.locator('#discovery-tools');
    const toolsToggle = tools.locator('summary');
    await expect(toolsToggle).toHaveAccessibleName('Discovery options');
    await expect(page.locator('#join-public-room')).toBeHidden();
    await toolsToggle.press('Enter');
    await expect(page.locator('#join-public-room')).toBeVisible();
    await page.locator('#join-public-room').focus();
    await page.keyboard.press('Escape');
    await expect(toolsToggle).toBeFocused();
    await expect(page.locator('#join-public-room')).toBeHidden();
    const protection = page.locator('#discovery-protection');
    await expect(protection).toBeVisible();
    await expect(page.locator('.discovery-shortcuts [data-discovery-target="discovery-peers-heading"]')).toBeHidden();
    await page.locator('.discovery-shortcuts [data-discovery-pair]').click();
    await expect(page.locator('#pair-device-dialog[show] x-paper')).toBeVisible();
    await page.locator('#pair-device-dialog button[close]').click();
    await page.locator('#discovery-nav [data-discovery-target="discovery-peers-heading"]').click();
    await expect(page.locator('#discovery-peers-heading')).toBeFocused();
    await page.locator('#discovery-nav [data-discovery-target="discovery-chat-heading"]').click();
    await expect(page.locator('#discovery-chat-heading')).toBeFocused();
    await expect(page.locator('#discovery-social-enabled')).not.toBeChecked();
    await page.locator('.discovery-contact-link').click();
    await expect(page.locator('#discovery-bonds-heading')).toBeFocused();
    await expect(page.locator('#discovery-bond-empty')).toBeVisible();
    await page.locator('#discovery-chat-heading').click();
    const details = page.locator('#discovery-show-details');
    await expect(details).not.toBeChecked();
    await details.check();
    await expect(page.locator('body')).not.toHaveClass(/discovery-hide-details/);
    await page.locator('#discovery-edit-name').click();
    await expect(page.locator('#display-name')).toBeFocused();
    await page.locator('#discovery-avatar-gallery summary').click();
    await expect(page.locator('#discovery-avatar-gallery')).toHaveAttribute('open', '');
    await page.locator('#discovery-avatar').selectOption('fox');
    await expect(page.locator('#discovery-avatar-preview')).toHaveAttribute('src', 'images/discovery/avatars/fox.svg');
    const nav = page.locator('#discovery-nav');
    await expect(nav).toBeVisible();
    await expect(nav).toHaveAttribute('aria-label', 'Discovery navigation');
    await nav.locator('[data-discovery-target="discovery-profile-heading"]').click();
    await expect(page.locator('#discovery-profile-heading')).toBeFocused();
    await expect(page.locator('#discovery-avatar-grid button')).toHaveCount(12);
    await expect(page.locator('#discovery-avatar-grid')).toHaveAttribute('aria-label', 'Choose an avatar');
    const rabbit = page.locator('#discovery-avatar-grid button[data-avatar="rabbit"]');
    await rabbit.click();
    await expect(rabbit).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#discovery-avatar')).toHaveValue('rabbit');
    await page.reload();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#discovery-avatar')).toHaveValue('rabbit');
    await expect(details).toBeChecked();
    await details.uncheck();
    await expect(page.locator('body')).toHaveClass(/discovery-hide-details/);
    for (const scheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        for (const [width, height] of [[320, 640], [390, 844], [844, 390], [768, 1024], [1440, 900]]) {
            await page.setViewportSize({ width, height });
            await expect.poll(() => page.evaluate(() => {
                const center = document.querySelector('#center');
                const workspace = document.getElementById('discovery-workspace');
                return center.scrollWidth <= center.clientWidth + 1 &&
                    workspace.scrollWidth <= workspace.clientWidth + 1 &&
                    document.documentElement.scrollWidth <= innerWidth + 1 &&
                    center.clientHeight > 0;
            })).toBe(true);
            await expect.poll(() => nav.evaluate(el => {
                const r = el.getBoundingClientRect();
                const c = document.querySelector('#center').getBoundingClientRect();
                return { layout: getComputedStyle(el).position, inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1,
                    nonoverlap: r.right <= c.left + 1 || r.left >= c.right - 1 || r.top >= c.bottom - 1 };
            })).toEqual({ layout: width >= 900 ? 'absolute' : 'static', inside: true, nonoverlap: true });
            await nav.locator('[data-discovery-target="discovery-peers-heading"]').click();
            await expect(page.locator('#discovery-peers-heading')).toBeFocused();
            await expect(nav.locator('[data-discovery-target="discovery-peers-heading"]')).toHaveAttribute('aria-current', 'location');
            await expect.poll(() => page.locator('#discovery-peers-heading').evaluate(el => {
                const r = el.getBoundingClientRect(), c = document.querySelector('#center').getBoundingClientRect();
                return r.top >= c.top - 2 && r.bottom <= c.bottom + 2;
            })).toBe(true);
        }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#discovery-workspace')).toBeHidden();
    await expect(page.locator('#discovery-nav')).toBeHidden();
    await expect(tools).toBeHidden();
    await expect(page.locator('body > header #pair-device')).toBeVisible();
    await expect(page.locator('body')).not.toHaveClass(/discovery-view/);
    await expect(page.locator('body')).not.toHaveClass(/discovery-hide-details/);
});
