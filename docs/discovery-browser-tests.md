# Foundation browser regression

This suite exercises the original Classic client using real headless Chromium, Firefox and WebKit engines. The test-only Node fixture binds to loopback, uses local signaling, disables WebSocket data fallback and has no external ICE servers. The production server, protocol, UI and dependency lock are unchanged.

The browser test runner is isolated from production dependencies and pinned to @playwright/test 1.65.1. Install the root dependencies first (`npm ci`, Node 24), then from `tests/browser` run `npm install --ignore-scripts --no-package-lock`, `npx --no-install playwright install --with-deps`, and `npm test`. On non-Linux platforms omit `--with-deps` where appropriate.

Readiness: generated identities are stored in the display-name placeholder; customized identities are text. The main header, center and footer are scoped to direct body children (the About panel has a nested header). Wait for all three regions to appear and complete initialization, including after theme reload. The checks do not bypass the production UI or skip failed tests.

Checks (text and file transfers run independently so a compose failure cannot prevent file validation):
- Independent browser contexts and real WebRTC data channel discovery (no WebSocket fallback).
- Unicode text sent using existing UI.
- Decline an incoming file request, then accept a fresh request.
- Compare received file size and SHA-256 of downloaded bytes with the original synthetic fixture.
- Geometry of Classic header, center, footer and local identity at eight phone/tablet/desktop viewport sizes and both system appearance modes.

Latest verified run: [46616318369](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46616318369). The Classic geometry check passed in all three engines (eight viewports, two system themes); the two WebRTC transfer tests still failed. Chromium/Firefox sometimes reached the peer UI but did not complete the compose/file request flow, while WebKit did not establish a visible peer. The exact causes are not yet established. A subsequent code review identified a possible ICE/remote SDP ordering race: the Foundation branch now serializes incoming signaling per connection, buffers up to 256 early ICE candidates, and discards queued work from replaced connections. Three focused Node tests cover this race, stale connections, and the queue bound. The PWA cache revision was updated for the changed client. New CI results are pending; no browser transfer success is claimed.

CI stores HTML reports and failure traces for each engine. Tests do not validate native mobile safe-area cutouts, touch/keyboard ergonomics, all dialogs, actual Safari on iOS, Android WebView, all accessibility criteria, large or multiple files, or every network topology. They are a baseline, not a responsive redesign or security certification. Real devices and the remaining privacy review remain release gates.
