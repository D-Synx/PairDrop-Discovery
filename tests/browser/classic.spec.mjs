import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const digest = data => createHash('sha256').update(data).digest('hex');
const dimensions = [
    [320, 640], [360, 800], [390, 844], [844, 390],
    [600, 960], [768, 1024], [1024, 768], [1440, 900]
];

async function waitForIdentity(page) {
    await expect.poll(async () => {
        return page.locator('#display-name').evaluate(el => {
            const name = el.textContent.trim();
            const placeholder = el.getAttribute('placeholder');
            return Boolean(name || (placeholder && placeholder !== el.dataset.placeholder));
        });
    }).toBe(true);
}

async function waitForClassicUI(page) {
    await waitForIdentity(page);
    // The About panel has its own nested header; only inspect the main UI.
    for (const selector of ['body > header', 'body > #center', 'body > footer']) {
        const region = page.locator(selector);
        await expect(region).toHaveCount(1);
        await expect(region).toBeVisible();
        await expect(region).not.toHaveClass(/opacity-0/);
    }
}

async function ready(page) {
    await page.goto('/');
    await waitForClassicUI(page);
}

async function pair(browser, info, baseURL = 'http://127.0.0.1:4173/') {
    const contexts = await Promise.all([
        browser.newContext({ baseURL, locale: 'en-US', acceptDownloads: true, viewport: { width: 1280, height: 900 } }),
        browser.newContext({ baseURL, locale: 'en-US', acceptDownloads: true, viewport: { width: 1280, height: 900 } })
    ]);
    const pages = await Promise.all(contexts.map(c => c.newPage()));
    const messages = [];
    pages.forEach((p, i) => {
        p.on('pageerror', e => messages.push('page ' + i + ': ' + e.message));
        p.on('console', m => {
            // Keep diagnostics bounded and avoid logging SDP, ICE addresses or payloads.
            const value = m.text();
            if (/^(RTC: state changed:|ICE Gathering|RTC: channel opened)/.test(value)) {
                messages.push('page ' + i + ': ' + value.replace(/^(RTC: channel opened).*$/, '$1'));
            } else if (m.type() === 'error' || m.type() === 'warning') {
                messages.push('page ' + i + ': ' + m.type() + ': ' + value.slice(0, 300));
            }
        });
        p.on('websocket', socket => {
            const record = (direction, frame) => {
                if (typeof frame.payload !== 'string') return;
                try {
                    const data = JSON.parse(frame.payload);
                    if (['signal', 'peers', 'peer-joined', 'peer-left', 'ws-config', 'display-name'].includes(data.type)) {
                        const detail = data.type === 'signal'
                            ? (data.sdp?.type || (data.ice ? 'ICE candidate' : 'other'))
                            : data.type === 'peers' ? String(data.peers?.length ?? 0) : '';
                        messages.push('page ' + i + ' WS ' + direction + ': ' + data.type + ' ' + detail);
                    }
                } catch { /* not a JSON signaling frame */ }
            };
            socket.on('framesent', frame => record('sent', frame));
            socket.on('framereceived', frame => record('received', frame));
            socket.on('socketerror', () => messages.push('page ' + i + ': signaling socket error'));
        });
    });
    try {
        await ready(pages[0]);
        // Require an empty local room before the second client joins.
        await expect.poll(() => messages.includes('page 0 WS received: peers 0')).toBe(true);
        await ready(pages[1]);
        for (const p of pages) {
            const capabilities = await p.evaluate(() => ({
                secureContext: window.isSecureContext,
                rtc: typeof window.RTCPeerConnection === 'function',
                advertisedRtc: window.isRtcSupported === true
            }));
            messages.push('browser capabilities: ' + JSON.stringify(capabilities));
            expect(capabilities.rtc).toBe(true);
            expect(capabilities.advertisedRtc).toBe(true);
            await expect(p.locator('x-peer')).toHaveCount(1, { timeout: 30000 });
            await expect(p.locator('x-peer')).toBeVisible();
            await expect(p.locator('x-peer')).not.toHaveClass(/ws-peer/);
        }
        return {
            a: pages[0], b: pages[1],
            async close() {
                if (messages.length) await info.attach('browser-console', { body: messages.join('\n'), contentType: 'text/plain' });
                // Print bounded signaling diagnostics in CI without transfer payloads.
                if (info.status !== info.expectedStatus) console.log(messages.slice(-80).join('\n'));
                await Promise.all(contexts.map(c => c.close()));
            }
        };
    } catch (e) {
        await info.attach('browser-console', { body: messages.join('\n') || 'No browser errors recorded', contentType: 'text/plain' });
        console.log(messages.slice(-80).join('\n'));
        await Promise.all(contexts.map(c => c.close()));
        throw e;
    }
}

test('Classic WebRTC Unicode text transfer through the compose dialog', async ({ browser }, info) => {
    const peers = await pair(browser, info);
    const { a, b } = peers;
    try {
        // Use the existing visible UI, not direct calls to the transfer internals.
        const message = 'PairDrop Discovery - café, 日本語, 🐱';
        await a.bringToFront();
        const action = a.locator('x-peer .peer-action-text');
        await expect(action).toBeEnabled();
        await action.focus();
        await expect(action).toBeFocused();
        await action.press('Enter');
        const send = a.locator('#send-text-dialog[show]');
        await expect(send).toHaveCount(1);
        await expect(send.locator('x-paper')).toBeVisible();
        await send.locator('[contenteditable]').fill(message);
        await send.locator('button[type="submit"]').click();
        const received = b.locator('#receive-text-dialog[show]');
        await expect(received.locator('x-paper')).toBeVisible();
        await expect(received.locator('#text')).toHaveText(message);
        await b.bringToFront();
        await received.locator('#close').click();
        await expect(received).toHaveCount(0);
    } finally {
        await peers.close();
    }
});

test('Classic WebRTC file transfer with explicit consent and SHA-256 integrity', async ({ browser }, info) => {
    const peers = await pair(browser, info);
    const { a, b } = peers;
    try {
        const payload = Buffer.alloc(256 * 1024);
        for (let i = 0; i < payload.length; i++) payload[i] = (i * 31 + (i >> 8)) & 255;
        const request = b.locator('#receive-request-dialog[show]');
        const fileAction = a.locator('x-peer .peer-action-files');
        await expect(fileAction).toBeEnabled();
        const selectFile = async name => {
            await a.bringToFront();
            const chooserPromise = a.waitForEvent('filechooser');
            await fileAction.click();
            const chooser = await chooserPromise;
            await chooser.setFiles({ name, mimeType: 'application/octet-stream', buffer: payload });
        };

        // Reject first, then confirm that a second request still works.
        let downloads = 0;
        b.on('download', () => downloads++);
        await selectFile('rejected.bin');
        await expect(request).toHaveCount(1);
        await expect(request.locator('x-paper')).toBeVisible();
        await expect(b.locator('#receive-file-dialog[show]')).toHaveCount(0);
        await b.bringToFront();
        await request.locator('#decline-request').click();
        await expect(request).toHaveCount(0);
        // Classic resets the accept control after its closing transition.
        await expect(b.locator('#receive-request-dialog #accept-request')).toBeDisabled();
        await expect(a.locator('x-peer')).not.toHaveAttribute('status', /.+/);
        expect(downloads).toBe(0);
        await expect(b.locator('#receive-file-dialog[show]')).toHaveCount(0);

        await selectFile('discovery-integrity.bin');
        await expect(request).toHaveCount(1);
        await expect(request.locator('x-paper')).toBeVisible();
        await expect(b.locator('#receive-file-dialog[show]')).toHaveCount(0);
        expect(downloads).toBe(0);
        const downloadPromise = b.waitForEvent('download', { timeout: 45000 });
        await request.locator('#accept-request').click();
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toBe('discovery-integrity.bin');
        expect(await download.failure()).toBeNull();
        const content = await readFile(await download.path());
        expect(content.length).toBe(payload.length);
        expect(digest(content)).toBe(digest(payload));
        await expect(b.locator('#receive-file-dialog[show] x-paper')).toBeVisible();
        await b.locator('#receive-file-dialog[show] button[close]').click();
        await expect(a.locator('x-peer')).not.toHaveAttribute('status', /.+/);
    } finally {
        await peers.close();
    }
});

test('Classic layout: narrow phones, landscape, tablets, desktop and both system themes', async ({ page }) => {
    await ready(page);
    for (const colorScheme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        // The inherited theme mode reads the OS preference at initialization.
        await page.reload();
        await waitForClassicUI(page);
        for (const [width, height] of dimensions) {
            await test.step(colorScheme + ' ' + width + 'x' + height, async () => {
                await page.setViewportSize({ width, height });
                await expect.poll(async () => page.evaluate(() => {
                    const root = document.documentElement;
                    const header = document.querySelector('body > header').getBoundingClientRect();
                    const center = document.querySelector('#center').getBoundingClientRect();
                    const footer = document.querySelector('body > footer').getBoundingClientRect();
                    const identity = document.querySelector('#display-name').getBoundingClientRect();
                    const inViewport = r => r.width > 0 && r.height > 0 &&
                        r.left >= -1 && r.right <= innerWidth + 1 &&
                        r.top >= -1 && r.bottom <= innerHeight + 1;
                    return root.scrollWidth <= innerWidth + 1 &&
                        inViewport(header) && inViewport(footer) && inViewport(identity) &&
                        center.top >= header.bottom - 1 &&
                        center.bottom <= footer.top + 1 && center.height > 0;
                }), { timeout: 5000 }).toBe(true);
            });
        }
    }
});

test('Discovery radar follows real peer connections and keeps the original text flow', async ({ browser }, info) => {
    const peers = await pair(browser, info);
    const { a, b } = peers;
    try {
        await a.bringToFront();
        await a.locator('#discovery-view-toggle').click();
        await expect(a.locator('#discovery-peer-count')).toHaveText('1');
        await expect(a.locator('#discovery-radar-dots circle')).toHaveCount(1);
        const marker = a.locator('#discovery-radar-markers button');
        await expect(marker).toHaveCount(1);
        await expect(marker).toHaveAccessibleName(/^Show device: .+/);
        const box = await marker.boundingBox();
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        await marker.focus();
        await marker.press('Enter');
        await expect(a.locator('x-peer')).toBeFocused();
        await expect(a.locator('x-peer')).toHaveClass(/discovery-peer-selected/);
        await expect(marker).toHaveAttribute('aria-pressed', 'true');
        await expect(a.locator('x-dialog[show]')).toHaveCount(0);
        const details = a.locator('#discovery-show-details');
        await expect(a.locator('x-peer .device-name')).toBeHidden();
        await details.check();
        await expect(a.locator('x-peer .device-name')).toBeVisible();
        await details.uncheck();
        await expect(a.locator('x-peer .device-name')).toBeHidden();
        await expect(b.locator('x-peer .device-name')).toBeVisible();
        const action = a.locator('x-peer .peer-action-text');
        await expect(action).toBeEnabled();
        await action.click();
        const send = a.locator('#send-text-dialog[show] x-paper');
        await expect(send).toBeVisible();
        const message = 'Discovery view keeps Classic transfers';
        await send.locator('[contenteditable]').fill(message);
        await send.locator('button[type="submit"]').click();
        await expect(b.locator('#receive-text-dialog[show] #text')).toHaveText(message);
        await b.close();
        await expect(a.locator('#discovery-peer-count')).toHaveText('0');
        await expect(a.locator('#discovery-radar-dots circle')).toHaveCount(0);
        await expect(a.locator('#discovery-radar-markers button')).toHaveCount(0);
    } finally {
        await peers.close();
    }
});

test('Paired social preview uses real invitation, bilateral consent, text and blocking without closing Classic', async ({ browser }, info) => {
    const peers = await pair(browser, info);
    const { a, b } = peers;
    try {
        await a.bringToFront();
        await a.locator('#pair-device').click();
        // Wait for the real server-issued pairing key; the hidden dialog contains
        // a six-digit placeholder before the asynchronous response arrives.
        await expect(a.locator('#pair-device-dialog[show]')).toHaveCount(1);
        await expect(a.locator('#pair-device-dialog[show] .key')).toHaveText(/^\d{3} \d{3}$/);
        const key = (await a.locator('#pair-device-dialog[show] .key').innerText()).replace(/\D/g, '');
        expect(key).toMatch(/^\d{6}$/);
        // Use the application's genuine pairing event, server exchange and storage.
        await b.evaluate(key => Events.fire('pair-device-join', key), key);
        for (const page of [a, b]) {
            await expect.poll(() => page.evaluate(async () => (await PersistentStorage.getAllRoomSecrets()).length)).toBe(1);
            await expect(page.locator('#pair-device-dialog[show]')).toHaveCount(0);
            await page.locator('#discovery-view-toggle').click();
            await page.locator('#discovery-protection > summary').click();
            await expect(page.locator('#discovery-social-enabled')).toBeEnabled();
            await page.locator('#discovery-social-enabled').check();
            await expect(page.locator('#discovery-social-enabled')).toBeEnabled();
            await expect(page.locator('#discovery-social-peer')).toBeEnabled();
            await expect(page.locator('#discovery-social-peer option')).toHaveCount(2);
        }
        await a.locator('#discovery-social-peer').selectOption({ index: 1 });
        await a.locator('#discovery-social-invite').click();
        await expect(b.locator('#discovery-social-accept-invite')).toBeVisible();
        await b.locator('#discovery-social-accept-invite').click();
        for (const page of [a, b]) {
            await expect(page.locator('#discovery-social-consent')).toBeVisible();
            await expect(page.locator('#discovery-social-fingerprint')).toContainText(/[0-9a-f]{64}/);
        }
        await a.locator('#discovery-social-consent').click();
        await expect(a.locator('#discovery-social-chat')).toBeHidden();
        await b.locator('#discovery-social-consent').click();
        for (const page of [a, b]) await expect(page.locator('#discovery-social-chat')).toBeVisible();
        await a.locator('#discovery-social-text').fill('Protected paired text 🐱');
        await a.locator('#discovery-social-send').click();
        await expect(b.locator('#discovery-social-log')).toContainText('Protected paired text 🐱');
        await expect(a.locator('#discovery-social-log [data-delivery-state="received"]')).toHaveText('Received by peer client');
        // Real DropBond commands travel through the already authenticated and
        // mutually consented RTC channel; they never replace Classic pairing.
        for(const page of [a,b])await page.locator('#discovery-bonds summary').click();
        await expect(a.locator('#discovery-bond-invite')).toBeEnabled();
        await a.locator('#discovery-bond-invite').click();
        await expect(a.locator('#discovery-bond-list li[data-state="pending"][data-direction="outgoing"]')).toHaveCount(1);
        const incoming=b.locator('#discovery-bond-list li[data-state="pending"][data-direction="incoming"]');
        await expect(incoming).toHaveCount(1);
        await incoming.getByRole('button',{name:'Accept DropBond',exact:true}).click();
        for(const page of [a,b])await expect(page.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        const contact=a.locator('#discovery-bond-list li[data-state="active"]');
        await contact.locator('input').fill('My trusted contact');
        await contact.getByRole('button',{name:'Save label',exact:true}).click();
        await expect(contact.locator('strong')).toHaveText('My trusted contact');
        await expect(b.locator('#discovery-bond-list')).not.toContainText('My trusted contact');

        const verifiedKeys = await Promise.all([a, b].map(page =>
            page.locator('#discovery-social-fingerprint').innerText()));
        // Start a new connection without local IP discovery. The two clients
        // can only rediscover each other using their persisted pairing.
        let skippedIpJoins = 0;
        await a.routeWebSocket(/\/server\?/, socket => {
            const server = socket.connectToServer();
            socket.onMessage(message => {
                if (typeof message === 'string' && JSON.parse(message).type === 'join-ip-room') {
                    skippedIpJoins++;
                    return;
                }
                server.send(message);
            });
        });
        await a.reload();
        await expect.poll(() => skippedIpJoins).toBeGreaterThan(0);
        await expect(a.locator('#discovery-view-toggle')).toHaveAttribute('aria-pressed', 'true');
        await a.locator('#discovery-protection > summary').click();
        await a.locator('#discovery-bonds summary').click();
        await expect(contact.locator('strong')).toHaveText('My trusted contact');
        for (const page of [a, b]) {
            await expect(page.locator('#discovery-social-session')).toBeHidden();
            await expect(page.locator('#discovery-social-peer option')).toHaveCount(2);
            await expect(page.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        }
        await a.locator('#discovery-social-peer').selectOption({ index: 1 });
        await a.locator('#discovery-social-invite').click();
        await expect(b.locator('#discovery-social-accept-invite')).toBeVisible();
        await b.locator('#discovery-social-accept-invite').click();
        for (const [index, page] of [a, b].entries()) {
            await expect(page.locator('#discovery-social-consent')).toBeVisible();
            await expect(page.locator('#discovery-social-fingerprint')).toHaveText(verifiedKeys[index]);
        }
        await a.locator('#discovery-social-consent').click();
        await expect(a.locator('#discovery-social-chat')).toBeHidden();
        await b.locator('#discovery-social-consent').click();
        for (const page of [a, b]) await expect(page.locator('#discovery-social-chat')).toBeVisible();
        const resumedMessage = 'Protected text after reconnect';
        await a.locator('#discovery-social-text').fill(resumedMessage);
        await a.locator('#discovery-social-send').click();
        await expect(b.locator('#discovery-social-log')).toContainText(resumedMessage);
        await expect(a.locator('#discovery-social-log [data-delivery-state="received"]')).toHaveText('Received by peer client');

        await a.locator('#discovery-social-close').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-session')).toBeHidden();
        await expect(a.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        // Revoke while no social session exists: it remains a local tombstone.
        await a.locator('#discovery-bond-list li[data-state="active"]').getByRole('button',{name:'Remove link locally',exact:true}).click();
        await expect(a.locator('#discovery-bond-list li[data-state="revoked"]')).toHaveCount(1);
        await expect(b.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        await a.locator('#discovery-social-peer').selectOption({index:1});
        await a.locator('#discovery-social-invite').click();
        await expect(b.locator('#discovery-social-accept-invite')).toBeVisible();
        await b.locator('#discovery-social-accept-invite').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-consent')).toBeVisible();
        await a.locator('#discovery-social-consent').click();
        await b.locator('#discovery-social-consent').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-chat')).toBeVisible();
        await a.locator('#discovery-bond-list li[data-state="revoked"]').getByRole('button',{name:'Resend signed command',exact:true}).click();
        await expect(b.locator('#discovery-bond-list li[data-state="revoked"]')).toHaveCount(1);
        await b.locator('#discovery-social-block').click();
        for (const page of [a, b]) {
            await expect(page.locator('#discovery-social-session')).toBeHidden();
            await expect(page.locator('x-peer')).toHaveCount(1);
        }
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(1);
        await b.locator('#discovery-ghost').check();
        await expect(b.locator('#discovery-ghost')).toBeEnabled();
        await expect(b.locator('#discovery-ghost')).toBeChecked();
        await expect(b.locator('#discovery-social-invite')).toBeDisabled();
        await b.reload();
        await expect(b.locator('#discovery-view-toggle')).toHaveAttribute('aria-pressed', 'true');
        await b.locator('#discovery-protection > summary').click();
        await expect(b.locator('#discovery-ghost')).toBeChecked();
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(1);
        await b.locator('#discovery-blocklist li button').click();
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(0);
    } finally { await peers.close(); }
});

test('PairDrop Origin: complete protected DropBond flow on unmodified signaling server', async ({ browser }, info) => {
    test.skip(!process.env.PAIRDROP_ORIGIN_FIXTURE,'Original PairDrop fixture not configured');
    const peers = await pair(browser, info, 'http://127.0.0.1:4175/');
    const { a, b } = peers;
    try {
        await a.bringToFront();
        await a.locator('#pair-device').click();
        // Wait for the real server-issued pairing key; the hidden dialog contains
        // a six-digit placeholder before the asynchronous response arrives.
        await expect(a.locator('#pair-device-dialog[show]')).toHaveCount(1);
        await expect(a.locator('#pair-device-dialog[show] .key')).toHaveText(/^\d{3} \d{3}$/);
        const key = (await a.locator('#pair-device-dialog[show] .key').innerText()).replace(/\D/g, '');
        expect(key).toMatch(/^\d{6}$/);
        // Use the application's genuine pairing event, server exchange and storage.
        await b.evaluate(key => Events.fire('pair-device-join', key), key);
        for (const page of [a, b]) {
            await expect.poll(() => page.evaluate(async () => (await PersistentStorage.getAllRoomSecrets()).length)).toBe(1);
            await expect(page.locator('#pair-device-dialog[show]')).toHaveCount(0);
            await page.locator('#discovery-view-toggle').click();
            await page.locator('#discovery-protection > summary').click();
            await expect(page.locator('#discovery-social-enabled')).toBeEnabled();
            await page.locator('#discovery-social-enabled').check();
            await expect(page.locator('#discovery-social-enabled')).toBeEnabled();
            await expect(page.locator('#discovery-social-peer')).toBeEnabled();
            await expect(page.locator('#discovery-social-peer option')).toHaveCount(2);
        }
        await a.locator('#discovery-social-peer').selectOption({ index: 1 });
        await a.locator('#discovery-social-invite').click();
        await expect(b.locator('#discovery-social-accept-invite')).toBeVisible();
        await b.locator('#discovery-social-accept-invite').click();
        for (const page of [a, b]) {
            await expect(page.locator('#discovery-social-consent')).toBeVisible();
            await expect(page.locator('#discovery-social-fingerprint')).toContainText(/[0-9a-f]{64}/);
        }
        await a.locator('#discovery-social-consent').click();
        await expect(a.locator('#discovery-social-chat')).toBeHidden();
        await b.locator('#discovery-social-consent').click();
        for (const page of [a, b]) await expect(page.locator('#discovery-social-chat')).toBeVisible();
        await a.locator('#discovery-social-text').fill('Protected paired text 🐱');
        await a.locator('#discovery-social-send').click();
        await expect(b.locator('#discovery-social-log')).toContainText('Protected paired text 🐱');
        await expect(a.locator('#discovery-social-log [data-delivery-state="received"]')).toHaveText('Received by peer client');
        // Real DropBond commands travel through the already authenticated and
        // mutually consented RTC channel; they never replace Classic pairing.
        for(const page of [a,b])await page.locator('#discovery-bonds summary').click();
        await expect(a.locator('#discovery-bond-invite')).toBeEnabled();
        await a.locator('#discovery-bond-invite').click();
        await expect(a.locator('#discovery-bond-list li[data-state="pending"][data-direction="outgoing"]')).toHaveCount(1);
        const incoming=b.locator('#discovery-bond-list li[data-state="pending"][data-direction="incoming"]');
        await expect(incoming).toHaveCount(1);
        await incoming.getByRole('button',{name:'Accept DropBond',exact:true}).click();
        for(const page of [a,b])await expect(page.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        const contact=a.locator('#discovery-bond-list li[data-state="active"]');
        await contact.locator('input').fill('My trusted contact');
        await contact.getByRole('button',{name:'Save label',exact:true}).click();
        await expect(contact.locator('strong')).toHaveText('My trusted contact');
        await expect(b.locator('#discovery-bond-list')).not.toContainText('My trusted contact');
        await a.locator('#discovery-social-close').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-session')).toBeHidden();
        await expect(a.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        // Revoke while no social session exists: it remains a local tombstone.
        await a.locator('#discovery-bond-list li[data-state="active"]').getByRole('button',{name:'Remove link locally',exact:true}).click();
        await expect(a.locator('#discovery-bond-list li[data-state="revoked"]')).toHaveCount(1);
        await expect(b.locator('#discovery-bond-list li[data-state="active"]')).toHaveCount(1);
        await a.locator('#discovery-social-peer').selectOption({index:1});
        await a.locator('#discovery-social-invite').click();
        await expect(b.locator('#discovery-social-accept-invite')).toBeVisible();
        await b.locator('#discovery-social-accept-invite').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-consent')).toBeVisible();
        await a.locator('#discovery-social-consent').click();
        await b.locator('#discovery-social-consent').click();
        for(const page of [a,b])await expect(page.locator('#discovery-social-chat')).toBeVisible();
        await a.locator('#discovery-bond-list li[data-state="revoked"]').getByRole('button',{name:'Resend signed command',exact:true}).click();
        await expect(b.locator('#discovery-bond-list li[data-state="revoked"]')).toHaveCount(1);
        await b.locator('#discovery-social-block').click();
        for (const page of [a, b]) {
            await expect(page.locator('#discovery-social-session')).toBeHidden();
            await expect(page.locator('x-peer')).toHaveCount(1);
        }
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(1);
        await b.locator('#discovery-ghost').check();
        await expect(b.locator('#discovery-ghost')).toBeEnabled();
        await expect(b.locator('#discovery-ghost')).toBeChecked();
        await expect(b.locator('#discovery-social-invite')).toBeDisabled();
        await b.reload();
        await expect(b.locator('#discovery-view-toggle')).toHaveAttribute('aria-pressed', 'true');
        await b.locator('#discovery-protection > summary').click();
        await expect(b.locator('#discovery-ghost')).toBeChecked();
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(1);
        await b.locator('#discovery-blocklist li button').click();
        await expect(b.locator('#discovery-blocklist li')).toHaveCount(0);
    } finally { await peers.close(); }
});
