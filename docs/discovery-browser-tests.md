# Foundation browser regression

This suite exercises the original Classic client using real headless Chromium, Firefox and WebKit engines. The test-only Node fixture binds to loopback, uses local signaling, disables WebSocket data fallback and has no external ICE servers. The production server, protocol, UI and dependency lock are unchanged.

The browser test runner is isolated from production dependencies and pinned to @playwright/test 1.65.1. Install the root dependencies first (`npm ci`, Node 24), then from `tests/browser` run `npm install --ignore-scripts --no-package-lock`, `npx --no-install playwright install --with-deps`, and `npm test`. On non-Linux platforms omit `--with-deps` where appropriate.

Readiness: generated identities are stored in the display-name placeholder; customized identities are text. The main header, center and footer are scoped to direct body children (the About panel has a nested header). Wait for all three regions to appear and complete initialization, including after theme reload. The checks do not bypass the production UI or skip failed tests.

Checks:
- Independent browser contexts and real WebRTC data channel discovery (no WebSocket fallback).
- Unicode text sent using existing UI.
- Decline an incoming file request, then accept a fresh request.
- Compare received file size and SHA-256 of downloaded bytes with the original synthetic fixture.
- Geometry of Classic header, center, footer and local identity at eight phone/tablet/desktop viewport sizes and both system appearance modes.

CI stores HTML reports and failure traces for each engine. Tests do not validate native mobile safe-area cutouts, touch/keyboard ergonomics, all dialogs, actual Safari on iOS, Android WebView, all accessibility criteria, large or multiple files, or every network topology. They are a baseline, not a responsive redesign or security certification. Real devices and the remaining privacy review remain release gates.
