# Foundation browser regression

This suite exercises Classic and Discovery using real headless Chromium, Firefox and WebKit engines. The test fixture uses loopback signaling and disables WebSocket data fallback. Chromium and Firefox run with direct WebRTC. The full WebKit jobs use a local coturn fixture with relay-only ICE, restricted to loopback. The independent WebKit direct probe runs as a diagnostic and its report is archived separately.

The browser test runner is isolated from production dependencies and pinned to @playwright/test 1.65.1. Install the root dependencies first (`npm ci`, Node 24), then from `tests/browser` run `npm install --ignore-scripts --no-package-lock`, `npx --no-install playwright install --with-deps`, and `npm test`. On non-Linux platforms omit `--with-deps` where appropriate.

On Linux or macOS, install coturn and run `PAIRDROP_TEST_TURN=1 npm test -- --project=webkit` from `tests/browser`. Playwright starts and stops the relay. To include original PairDrop interoperability, prepare the preserved upstream fixture using the commands in the CI workflow. Running the suite without `PAIRDROP_TEST_TURN` exercises direct ICE.

Readiness: generated identities are stored in the display-name placeholder; customized identities are text. The main header, center and footer are scoped to direct body children (the About panel has a nested header). Wait for all three regions to appear and complete initialization, including after theme reload. The checks do not bypass the production UI or skip failed tests.

Checks (text and file transfers run independently so a compose failure cannot prevent file validation):
- Independent browser contexts and real WebRTC data channel discovery (no WebSocket fallback).
- Unicode text sent using existing UI.
- Decline an incoming file request, then accept a fresh request.
- Compare received file size and SHA-256 of downloaded bytes with the original synthetic fixture.
- Geometry of Classic header, center, footer and local identity at eight phone/tablet/desktop viewport sizes and both system appearance modes.

Before the relay fixture, the [shared messaging CI run](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47278659286) passed on Chromium and Firefox. The standalone direct ICE probe failed before channel establishment on both headless WebKit runners. The isolated peer tests exchange candidates as they arrive. The relay profile checks for a relay candidate on each peer and verifies data exchange over the WebRTC channel. All 18 WebKit tests passed locally on Linux with the relay, including Classic transfers, protected chat acknowledgements and tests with the original PairDrop signaling server. Direct Safari connectivity on physical devices remains a separate validation step.

CI stores HTML reports and failure traces for each engine. Tests do not validate native mobile safe-area cutouts, touch/keyboard ergonomics, all dialogs, actual Safari on iOS, Android WebView, all accessibility criteria, large or multiple files, or every network topology. They are a baseline, not a responsive redesign or security certification. Real devices and the remaining privacy review remain release gates.
