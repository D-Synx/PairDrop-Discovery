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

Latest verified run: [46638688191](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46638688191). Node 22/24, socket lifecycle/ICE regressions, audit and all Classic geometry checks passed. Browser transfer checks still failed; the stale-peer cleanup now leaves an empty room before each scenario. WebKit exchanged offer/answer and candidates but no peer became visible. Chromium and Firefox showed peers but did not complete the dialog flows. The next revision adds explicit keyboard/touch file and text actions, snapshots selected files before clearing the picker, and tests the actual buttons. An independent native WebRTC probe measures whether each headless engine can open a local data channel without PairDrop. Results pending; no browser transfer success is claimed.

CI stores HTML reports and failure traces for each engine. Tests do not validate native mobile safe-area cutouts, touch/keyboard ergonomics, all dialogs, actual Safari on iOS, Android WebView, all accessibility criteria, large or multiple files, or every network topology. They are a baseline, not a responsive redesign or security certification. Real devices and the remaining privacy review remain release gates.
