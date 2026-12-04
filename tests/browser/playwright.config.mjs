import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { turnPort, useTurnRelay } from './rtc-config.mjs';

const webServer = [{
    command: 'node tests/browser/server.mjs',
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    url: 'http://127.0.0.1:4173/config',
    reuseExistingServer: false,
    timeout: 30000
}];

if (useTurnRelay) {
    webServer.unshift({
        command: 'mkdir -p results && exec turnserver -c turn-fixture.conf',
        cwd: fileURLToPath(new URL('.', import.meta.url)),
        port: turnPort,
        reuseExistingServer: false,
        timeout: 15000,
        gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 }
    });
}

export default defineConfig({
    testDir: '.',
    testMatch: '**/*.spec.mjs',
    timeout: 90000,
    expect: { timeout: 20000 },
    fullyParallel: false,
    workers: 1,
    retries: 0,
    forbidOnly: true,
    reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
    outputDir: 'results',
    use: {
        baseURL: 'http://127.0.0.1:4173/',
        locale: 'en-US',
        viewport: { width: 1280, height: 900 },
        acceptDownloads: true,
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    projects: [
        { name: 'chromium', use: { browserName: 'chromium' } },
        { name: 'firefox', use: { browserName: 'firefox' } },
        { name: 'webkit', use: { browserName: 'webkit' } }
    ],
    webServer
});
