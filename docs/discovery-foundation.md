# Discovery 0.1 — Foundation audit and release gates

Status: initial engineering audit, not a security certification or a release. Upstream baseline: PairDrop 1.11.3 at [372814cf19d13dcc77300b23f4ff9f638458bb42](https://github.com/D-Synx/PairDrop-Discovery/commit/372814cf19d13dcc77300b23f4ff9f638458bb42). Preserve upstream history, GPL-3.0 and third-party notices. The separate Discovery version number will be applied when an alpha is actually released.

| Area | Finding | Action before release |
| --- | --- | --- |
| npm | Root metadata says ISC while repository contains GPL v3. | Align package and lock root metadata to GPL-3.0-only; leave dependency notices intact. |
| Runtime | Inherited engine floor is Node 15. | Test Node 22 and 24. |
| Server | Classic HTTP, WebSocket signaling and optional fallback exist. | Review input schemas, room authorization, proxy trust, rate limits and resource limits. |
| PWA | Fixed cache version, broad cache cleanup and share-target handling are inherited. | Test install, cache isolation, large shares, update and offline states. |
| Deployment | Inherited compose examples may pull the original LinuxServer PairDrop image. | Document source builds separately. |
| CI | Legacy tag workflows publish packages and CLI archives. | Disable publishing on the foundation branch; use read-only automated checks. The default branch's legacy workflows remain unchanged until reviewed and merged. Avoid release tags meanwhile. |
| Dependencies | Lockfile retained for reproducibility. | Run npm audit in CI; resolve high/critical findings before release. |
| Responsive UX | Desktop, phone and tablet concepts are design targets. | Test real layouts across sizes, orientations and themes. |

Run `npm ci` and `npm test` with Node 22 or 24. Tests use an isolated loopback server and synthetic messages: HTTP assets/config, PWA references, English/French JSON parsing, identity/discovery, pairing, rooms, fallback relay and reconnect. They do not prove browser file transfers, WebRTC media, native Bluetooth or security isolation. `npm audit --omit=dev --audit-level=high` is a separate blocking CI job.

## Remaining regression matrix

- Real browser file and text transfers, explicit consent, cancellation, multi-file/large-file and reconnect.
- Chromium, Firefox, Safari/WebKit; physical Android and iOS, tablet orientations and desktop.
- Widths 320, 360, 390, 600, 768, 1024, 1440 CSS pixels; text scaling, keyboard focus, 44 px tap targets, reduced motion and system safe areas.
- Local signaling with WAN unavailable (requires local infrastructure), server restart and network change.
- Malformed messages, cross-room authorization, proxy trust, rate limits, privacy defaults and abuse prevention.

For development: clone this branch, `npm ci`, `npm start -- --localhost-only`, visit http://localhost:3000. Use a configured local HTTPS endpoint to test phones and secure browser features. The branch is not a public production deployment.

The standalone feature flags are not loaded by classic UI. All optional Discovery capabilities are false. Detecting the Web Bluetooth API does not prove native peer discovery or permission. No background scanning, advertising, profile publication, chat, auto-receive, autoplay or Internet broadcasting is enabled. No public release or merge until all required gates pass.

## Browser automation

See [the browser regression guide](discovery-browser-tests.md). Added an isolated Playwright test matrix. [Run 46605394884](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46605394884) passed both Node jobs and the dependency gate, but failed browser readiness because the header selector matched two elements. A scoped readiness correction is pending CI validation. No real browser transfer or geometry test has yet passed; no alpha release.

## Verified browser baseline and parallel preview

[Run 46640490308](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46640490308) passed all Chromium/Firefox browser checks, Node 22/24 and production dependency audit. Linux and macOS WebKit geometry passed but the independent data-channel probe and transfer checks failed. The experimental Discovery 0.2 presentation layer is developed separately; this does not relax the Foundation release gates.

## Room authorization hardening (development preview)

Before adding Ghost or social protocols, the Discovery 0.2 branch applies typed room identifier checks, rejects non-object/malformed message shapes, requires both relay endpoints to be current members of the claimed scope, and restricts secret-room deletion/regeneration to existing members. Internal room dictionaries have null prototypes. Public rooms preserve the five-letter format and pairing keys preserve six decimal digits. Existing secret formats and valid Classic flows are retained. The Node suite adds direct policy checks and a three-client loopback regression covering malformed input, unauthorized relays and room mutations, followed by authorized relay, regeneration and deletion. CI results are pending. This is not a complete security audit: proxy trust, bearer-secret lifecycle, rate limits, resource limits, durable identity and Ghost enforcement remain open. No new social capability is enabled.

The Node 22/24 jobs and dependency gate in [run 46815205593](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46815205593) passed, along with seven browser scenarios on Chromium and Firefox. macOS WebKit UI-only checks passed; its WebRTC checks remain open. Linux WebKit had not completed at verification. The protection branch now develops [scoped identity primitives](discovery-identity.md) without changing the Classic wire protocol.
