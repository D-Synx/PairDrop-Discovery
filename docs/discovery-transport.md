# PairDrop Origin and PairDrop Discovery — transport architecture

Decision recorded 4 December 2026 after the first Android preview trial.

## Two modes, one client

- **PairDrop Origin (default):** the official `https://pairdrop.net` signaling server is the first choice on Android. Any compatible self-hosted standard PairDrop root HTTPS origin may be entered. There is no requirement to host Discovery's web files or install a custom server. The app ships the complete local Discovery client, not the remote server's HTML.
- **PairDrop Discovery (future optimized server):** users may explicitly select a dedicated origin. It uses the same standard signaling protocol until authenticated/validated capability negotiation and dedicated extensions are implemented. The selector does not claim that a public dedicated instance exists. No silent fallback to a different host, because pairing secrets, network metadata, contact scopes and server trust must not leak across hosts.

The official PairDrop [self-hosting guide](https://github.com/PairDrop-nearby/PairDrop/blob/master/docs/host-your-own.md#specify-signaling-server) already supports a separately hosted client via `SIGNALING_SERVER`. Protocol versions must remain compatible. The official live endpoint is not verified by this CI: tests use the exact preserved upstream 1.11.3 snapshot `372814cf19d13dcc77300b23f4ff9f638458bb42`, on a separate local origin, with unchanged server code and current locked dependencies. Original-client interoperability and the entire protected DropBond flow are tested separately. Public server load testing and unofficial changes to public infrastructure are not performed.

## Client-first extensions

Use existing pairing, discovery, SDP/ICE signaling and the WebRTC data channel. Keep Classic text/file framing unchanged. Discovery-to-Discovery features are negotiated in the authenticated protected channel (e.g. bond-v1), without making the signaling server parse those application messages. Unsupported peers keep Classic functionality; the protocol does not send arbitrary Discovery features to incompatible clients. A standard server may use STUN/TURN or lack an adequate remote path; connectivity cannot be guaranteed behind NAT/firewalls. Do not use the official service as a bulk media relay or create unbounded signaling traffic.

DropBond remote availability can build on standard PairDrop's existing pairing-secret rendezvous, with explicit remote opt-in and verified scoped keys. A room can start as a host-authoritative peer mesh over authorized connections, with role/ban checks and anonymous presentation controlled by the room authority. A host or relay must remain reachable; anonymous transport metadata, reliable offline revocation/delivery, durable owner-offline moderation, always-on services and high-fanout media are not supplied automatically by the stock signaling server. Add dedicated server capabilities later only where needed, and keep compatible peer-to-peer paths when absent. Never replace the public privacy/security gates with compatibility shortcuts.

## Shared communication core

The [shared-core architecture decision](discovery-communication-core.md) establishes private messaging as the first application of one common session/control layer. Add files, images, recorded and live audio/video as specialized payload handlers, preserving consent, capability negotiation, identity, revocation and transport independence. Do not funnel bulk or real-time content through the small control-message channel. A future dedicated server or research-only distributed rendezvous adapter must preserve this same contract.

## Android implementation

The app packages the repository's `public/` tree at build time. An intercepted synthetic HTTPS origin derived from a SHA-256 digest of the selected normalized server isolates IndexedDB, localStorage and peer session keys. The WebView serves only bundled files and a local config, including signalingServer set to the selected authority and the public link origin; external navigations/resources are refused, the document restricts WebSocket connections to the selected server, and the native radio bridge is bound to the synthetic origin. The public website never executes with the native bridge. TLS validation is retained; root HTTPS origins only for this preview. No HTTP, wildcard, or userinfo URL; no automatic server switching. Pairing/room QR and copy links resolve to the real selected server, not the private APK asset origin. The APK skips service-worker registration to avoid stale cached client files. First use defaults to Discovery in the packaged app, normal web clients preserve their existing default.

The native file picker allows explicitly chosen content URIs; file receiving/saving, Android clipboard behavior, WebView CSP/library compatibility, actual public server signaling, TURN reachability and physical device operations still require real-device validation. Debug APK only; no stable release. The prior remote-HTML preview has been superseded; no old remote-origin storage is silently imported.

## Acceptance

1. Official first entry, standard custom root HTTPS and dedicated-compatible option; only explicit selection contacts a server. Server labels and link URLs are accurate.
2. App startup and all interface assets work without a hosted Discovery web client. Native capabilities remain consent/policy gated. No remote page or server script loaded into the bundled origin. Separate server profiles cannot access each other's local state.
3. Original client and Discovery client exchange Classic text and files via unchanged original signaling. Two Discovery clients exchange signed DropBond controls via that same original signaling. Capability and privacy checks are still enforced.
4. Dedicated enhancements must be additive, capability-gated and compatible with the standard transport; do not silently switch servers or claim unsupported features. Verify original-server compatibility in every release.

First implementation and test results pending.
