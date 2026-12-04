<div align="center">
  <img src="docs/discovery-logo.svg" alt="PairDrop Discovery — radar, drop and nearby nodes" width="160" height="160">

  <h1>PairDrop Discovery</h1>
  <p><strong>Discover. Connect. Chat. Share. Broadcast.</strong></p>
  <p>Beyond file sharing — a vision for an open, privacy-first proximity network.</p>

  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue" alt="GPL-3.0 license"></a>
  <a href="docs/discovery-roadmap.md"><img src="https://img.shields.io/badge/Development-0.4%20Native%20foundations%20%2F%20pre--alpha-8b949e" alt="Development 0.4 Native foundations, pre-alpha"></a>
  <a href="https://github.com/schlagmichdoch/PairDrop"><img src="https://img.shields.io/badge/Upstream-PairDrop%201.11.3-4389ef" alt="Upstream PairDrop 1.11.3"></a>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Support%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Support Discovery on Ko-fi"></a>

  <p><strong>English</strong> · <a href="docs/README.fr.md">Français</a></p>
  <p><a href="#development-progress">Development progress</a> · <a href="#available-today">Available today</a> · <a href="#interface-concepts">Concept gallery</a> · <a href="#the-discovery-experience">Discovery vision</a> · <a href="#roadmap">Roadmap</a> · <a href="#getting-started">Getting started</a> · <a href="#support-the-projects">Support</a></p>
</div>

> [!IMPORTANT]
> **Current development milestone: 0.4 — Native discovery foundations (pre-alpha).** The default branch (`master`) retains the inherited PairDrop baseline. New Discovery code is published on separate development branches, not merged into the default branch and not released as a stable build. Public social discovery and broadcasting remain disabled. The first Android Wi-Fi discovery prototype is development-only, not installed or enabled in the standard web application.

## Development progress

**Development update — 4 December 2026.** The 0.5 DropBond UI passes the paired-session integration checks, and PairDrop Origin now separates the bundled Android client from stock signaling servers. These are development-branch milestones, not stable releases.

| Milestone | Implemented on development branches | Validation / next gate |
| :--- | :--- | :--- |
| **0.1 — Foundation** | Classic file/text transfers, signaling regression tests, room authorization and runtime checks | Node.js 22/24 and Chromium/Firefox regression checks pass; WebKit and release checks remain open |
| **0.2 — Discovery interface** | Classic/Discovery switch, responsive navigation, light/dark themes, interactive live-peer radar, 28 decorative particles, sweep and waves, local profile and 12 bundled avatars | Core UI and animation tests pass on Chromium, Firefox and both WebKit environments in the latest completed baseline |
| **0.3 — Ghost Protection** | Scoped ECDSA P-256 identity, IndexedDB blocklist, authenticated capability negotiation, mutual consent, bounded anti-spam, Ghost settings and paired private-session preview | Full paired-session UI flow and privacy-write regression pass on Chromium and Firefox; WebKit transport and physical-device validation remain open |
| **0.4 — Native discovery** | [Wi-Fi/BLE scan, presence, radar, native consent and debug APK; lifecycle hardening](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-native.md) | 47 Node and 15 browser tests per Chromium/Firefox pass; APK built; physical validation remains |
| **0.5 — Social** | [DropBond signed contact ledger and paired-session UI](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md); protected private text | Paired DropBond UI and original-server interoperability validated on Chromium/Firefox; remote features and physical validation remain |

### Latest automated validation

[PairDrop Origin compatibility run 47266450799](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799) — 4 December 2026.

| Environment | Result |
| :--- | :--- |
| Android library and bundled debug APK (SDK 36) | **Build and Java unit tests passed** |
| Node.js 22 and 24 | **54 / 54 tests passed** on each |
| Chromium / Linux | **18 / 18 browser tests passed** |
| Firefox / Linux | **18 / 18 browser tests passed** |
| WebKit / Linux and macOS | 10 / 18 each; eight WebRTC establishment failures |
| Production dependency audit | Passed |

Both Chromium and Firefox passed the original-client bidirectional text/file integrity test and the protected DropBond flow using the preserved unmodified PairDrop 1.11.3 signaling server. The isolated fixture does not establish compatibility with the live public pairdrop.net deployment or physical Android WebView devices.

### Shared communication core

**One communication core, progressive feature extensions.** The first implementation adds an authenticated optional content-v1 envelope for protected text, session-scoped sequence IDs, duplicate rejection, a maximum of 16 pending receipts and a 15-second confirmation timeout. Existing text-v1 peers retain the old format. The interface distinguishes waiting, received by the remote client and unconfirmed; receipts do not certify human reading or persistence. Signed DropBond commands reuse the same inbound admission helper. Classic transport and standard PairDrop signaling remain unchanged.

[Implementation 0549163](https://github.com/D-Synx/PairDrop-Discovery/commit/05491637fbdca071beed85cf6cec6b8ac8ef8f36) · [Architecture and acceptance gates](https://github.com/D-Synx/PairDrop-Discovery/blob/05491637fbdca071beed85cf6cec6b8ac8ef8f36/docs/discovery-communication-core.md) · [CI 47278659286](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47278659286). **60/60 Node tests passed on Node 22 and 24; dependency audit passed.** Browser receipt assertions are being validated against Discovery and original PairDrop signaling. Android compilation is pending. WebKit and physical-device validation remain open. Files, image/audio/video content, room authority and live streams will extend the same session and control contracts through suitable payload adapters; these handlers are not implemented yet.

### New architecture — PairDrop Origin (4 December 2026)

**PairDrop Origin** is now the default Android server choice: `https://pairdrop.net` first, with a custom compatible HTTPS server option. Discovery's complete interface is bundled in the APK, separated from signaling. A dedicated Discovery server selection is provided for future optimizations, but both modes use the standard protocol until new capabilities are implemented. No mandatory dedicated backend and no silent server switching. Each server has an isolated local storage origin; the native bridge is exposed only to bundled assets, not remote website documents.

[Implementation e87577e](https://github.com/D-Synx/PairDrop-Discovery/commit/e87577e0e8db65b75f5cc593e3f352bd3fcf5e4e) · [Transport architecture](https://github.com/D-Synx/PairDrop-Discovery/blob/890e568bd4809484b76185edfc2da287079e6eed/docs/discovery-transport.md) · [Original-server interoperability CI](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47264253365).

New tests exercise text/file transfer between original and Discovery clients and the protected DropBond flow against the preserved, unmodified PairDrop 1.11.3 signaling server. [**Download PairDrop Discovery 0.5.0-preview.2 APK (ZIP)**](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799/artifacts/15808248284) — the [Android build](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47264134433) and Java tests passed, and the APK contains the bundled client assets. Both Node jobs and the dependency audit passed. Stock-server interoperability passed on Chromium and Firefox in [run 47266450799](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799). WebKit and physical-device validation remain open. The live official server, actual Android WebView behavior and physical radio tests still need testing. Future server capabilities such as durable offline delivery, persistent moderation and scalable relay/media services are additive rather than required for basic transfers.

### Native discovery — hardening and test APK

[Commit dbcf729](https://github.com/D-Synx/PairDrop-Discovery/commit/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec) fixes stale observations: each native poll replaces only its own transport's current set. A stopped scan cannot resurrect observations. Emergency policy denial has a reserved bridge slot; delayed policy responses cannot reopen a stopped web generation. Foreground consent checks and lease expiry have been tightened. Four new Node tests and expanded browser checks pass on the validated configurations.

[**Previous Android preview (ZIP; requires a hosted Discovery frontend)**](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066424490/artifacts/15698713883) — Android 13+, debug build, temporary GitHub Actions artifact. Enter the exact HTTPS origin of a trusted deployment of the development branch. No public backend is embedded. The APK includes bounded Wi-Fi and BLE presence trials; radio observations remain unverified and separate from connected peers. Physical radio tests, authenticated peer-connection design, native production integration and WebKit remain release gates. See [native discovery notes and test instructions](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-native.md).

### New development — 0.5 Social / DropBond

[Branch discovery/0.5-social](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.5-social) · [Commit d66845a](https://github.com/D-Synx/PairDrop-Discovery/commit/d66845a18e7e78a7d8764308d9f31aad51dda130).

DropBond is now integrated into the experimental paired-conversation UI. The My links panel supports signed invitations, manual acceptance/decline, persistent contact records, local-only labels, local revocation without an active session and explicit signed-command resend after reconnecting to a protected session. The optional bond-v1 capability is negotiated and signed during identity verification; both peers must consent to the protected channel. Fresh pairing and protection checks remain required. Local consent records are not remote admission credentials and sending a command does not confirm the remote commit.

[Validated baseline 47066680247](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066680247): 51/51 Node.js tests on both Node 22 and 24, 16/16 browser tests on Chromium and Firefox, including durable signed consent across tabs, plus Android compilation/Java tests. [Integration CI 47068235600](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47068235600): both Node jobs and dependency audit passed; Chromium's first expanded browser run exposed four ambiguous nested-summary selectors and a premature IndexedDB fixture close. [Corrective commit 962f2fe](https://github.com/D-Synx/PairDrop-Discovery/commit/962f2feef91858305a1bdf5a096a0f1ffd213485) fixes these test issues without removing assertions and adds three session-level regression tests. [Corrected CI](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47068535196) passed both Node jobs (54 tests each), Chromium/Firefox (16/16 each), Android and the audit. Linux WebKit passed 10/16; macOS was cancelled. Automatic acceptance, independently authenticated Internet rendezvous, reliable offline revocation delivery and DropRooms remain to be implemented.

See the [DropBond specification and implementation notes](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md). This experimental branch does not waive the 0.4 physical-device or WebKit release gates.

### What Ghost currently protects

The experimental social channel is separate from Classic transfers. A session is intended to require an existing pairing, an explicitly open protection panel, an invitation accepted by the recipient and mutual confirmation of verified pseudonymous keys. Ghost and local blocking are designed to stop these social sessions. **Ghost does not hide Classic presence or radio signals**, and re-pairing or resetting identity storage can change the scoped identity. There is no public advertising, automatic identity disclosure or persistent conversation history. The complete paired-session flow is verified on Chromium and Firefox; cross-platform and physical-device validation remains open.

### Development branches and next steps

- [0.1 Foundation](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.1-foundation) — network and regression baseline.
- [0.2 Interface](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.2-interface) — responsive Discovery view and animated radar.
- [0.3 Protection — Chromium/Firefox integration validated](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.3-protection) — identity, blocklist, protected sessions and Ghost controls.

- [0.4 Native discovery — active development](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.4-native) — adapter lifecycle, Wi-Fi/BLE scanning and presence, native radar and debug APK.

- [0.5 Social — experimental foundations](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.5-social) — signed DropBond contact ledger and paired-session UI.

Immediate priorities: complete two-device radio and lifecycle tests, review authenticated peer-connection design and validate the paired DropBond UI, then implement contact trust and authenticated remote rendezvous. Resolve WebKit and physical-device release gates in parallel. No stable release or merge to `master` is claimed.

Technical references: [UI specification](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-ui-spec.md) · [Identity](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-identity.md) · [Protection](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-protection.md) · [Protected sessions](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-social-session.md) · [Development roadmap](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-roadmap.md).

## What is PairDrop Discovery?

PairDrop Discovery aims to turn any compatible phone or computer into a flexible node for sharing, nearby social discovery, conversation and broadcasting — without requiring a social-media account for local use.

Keep the familiar PairDrop experience, or choose to become a nearby contact, a document station, a radio station or a multimedia broadcaster. Each capability will be optional, controlled by simple switches. Listening to a station or browsing its published files will not require a private conversation or persistent pairing.

## Available today

The inherited PairDrop foundation already provides:

- Cross-platform sharing of files, photos and text on a common network.
- Device discovery through the existing signaling infrastructure, including supported hotspot and local-network scenarios.
- Persistent device pairing via code or QR code, and temporary rooms for Internet transfers.
- File acceptance, multiple-file ZIP downloads, audio/video previews and sharing integration on supported platforms.
- Custom display names, light/dark/system themes, translations and a browser-installable progressive web app (PWA).
- Self-hosting with Node.js or Docker, a CLI and configurable STUN/TURN infrastructure.

For detailed inherited functionality, read the [original PairDrop README at the fork baseline](https://github.com/D-Synx/PairDrop-Discovery/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md), [usage guide](docs/how-to.md) and [technical documentation](docs/technical-documentation.md).

<details>
<summary>See the inherited PairDrop interface</summary>
<br>
<img src="docs/pairdrop_screenshot_desktop.png" alt="Original PairDrop desktop interface">
<br>
<img src="docs/pairdrop_screenshot_mobile.gif" alt="Original PairDrop mobile interface" width="260">
<br>
<em>These images show the upstream interface, not a released Discovery interface.</em>
</details>

## Interface concepts

**Design mockups — target appearance, not screenshots of the current application.** The radar, local avatars and privacy controls have experimental implementations on development branches; the full visual concepts and future modules are not released.

![PairDrop Discovery dashboard — planned interface](docs/concepts/01-discovery.svg)

| Identity & Ghost | Chat & rooms |
| --- | --- |
| [![Identity and Ghost concept](docs/concepts/02-identity-ghost.svg)](docs/concepts/02-identity-ghost.svg) | [![Chat concept](docs/concepts/03-chat-rooms.svg)](docs/concepts/03-chat-rooms.svg) |

| Data Station | Radio Station |
| --- | --- |
| [![Data Station concept](docs/concepts/04-data-station.svg)](docs/concepts/04-data-station.svg) | [![Radio Station concept](docs/concepts/05-radio-station.svg)](docs/concepts/05-radio-station.svg) |

[View the full concept gallery, including the future Media Station](docs/concepts/README.md).

## DropBond — keep the connection beyond proximity (experimental)

**Meet nearby. Stay connected anywhere.** Originally proposed as Chaining-Drop, DropBond is a private, persistent contact relationship rather than a follower count or paid subscription. Meet nearby, request or accept a bond, then reconnect over the Internet through a compatible signaling service when both contacts are reachable. Manual acceptance is the default; optional auto-acceptance initially applies to explicitly trusted, verified paired devices. Ghost, blocking, unlinking and remote opt-out override automatic acceptance and reconnection. Offline contacts remain listed without promising an always-on connection. No automatic file receipt or guaranteed offline message delivery.

**Development status:** signed contact storage and paired-session interface implemented and validated on Chromium/Firefox. Remote rendezvous and automatic acceptance are planned. See the [DropBond specification](https://github.com/D-Synx/PairDrop-Discovery/blob/962f2feef91858305a1bdf5a096a0f1ffd213485/docs/discovery-dropbond.md).

## DropRooms — moderated discussion channels (planned)

Create a private discussion channel and invite people to join. The owner selects trusted, verified DropBond contacts as moderators, with explicit acceptance of the role. Moderators can remove messages, temporarily mute disruptive members, kick or ban them, including when the owner is offline if an authorized room service remains reachable. The owner can revoke roles at any time. Moderators cannot elevate privileges or act against the owner or other moderators.

Room permissions are separate from personal DropBond relationships; server-side authorization must enforce membership, roles and bans. Ghost and personal blocking remain independent. Rooms are private by default; public channels require separate abuse-control validation.

**Added to the 0.5 Social roadmap. Planned, not implemented.** See the [DropRooms specification](https://github.com/D-Synx/PairDrop-Discovery/blob/a742d21a711a0711f7181ea82a4087ae94e4866f/docs/discovery-droprooms.md).

### Secret Admirer — anonymous participation (planned)

Join a DropRoom under a temporary, room-specific pseudonym and neutral avatar instead of your usual profile, when the owner permits it. The owner can allow or forbid Secret Admirers before opening the room or during a discussion. Anonymous admission is off by default. Turning it off automatically kicks existing anonymous participants and denies new anonymous requests, without revealing their usual nicknames. Returning in named mode requires explicit consent and fresh authorized admission. Moderators can still mute, kick or ban anonymous members using opaque room-scoped references. This is pseudonymity toward other participants, not guaranteed anonymity from the hosting service.

**Planned for 0.5 Social; not implemented.** See the [Secret Admirer specification](https://github.com/D-Synx/PairDrop-Discovery/blob/18631b23c35e48815ae946d971e3fec7d777e3ab/docs/discovery-secret-admirer.md).

## The Discovery experience

This section describes the **target capabilities**, not the current release. See [development progress](#development-progress) for implemented previews and test status.

| Module | What it is designed to do |
| :--- | :--- |
| **Discovery** | One ON/OFF switch for optional Wi-Fi and Bluetooth discovery, depending on platform capabilities. Interactive radar markers represent connected peers; animated particles are decorative. Native connection-type and proximity indicators are planned. |
| **Identity & avatars** | A nickname, free locally bundled cartoon animal avatars (cats, wolves, foxes, pandas and more), and an optional pseudonymous profile. |
| **Information** | A switch to display available device information, transport type, signal strength and broad proximity estimates. A separate setting controls what you share. |
| **Passive Ghost Protection** | Hide social presence, refuse unwanted contact, silently block/unblock peers and suppress mutual visibility within cooperating Discovery clients where supported. |
| **Social & rooms** | Consent-based private messaging, group rooms, optional local history and file sharing, with moderation and anti-spam controls. |
| **Data Broadcast** | Publish an explicitly selected catalog of files and documents. People can browse and request downloads without initiating a conversation. |
| **Radio Broadcast** | Become a personal radio station: broadcast a playlist, show the current track and allow passive listening without chat or manual pairing. |
| **Internet Broadcast** | Explicitly extend a station, catalog or room beyond the local network, using links/QR codes and suitable relay infrastructure. |
| **Media Broadcast** | Later, share video streams, image galleries and automated slideshows. |

### A single interface, multiple roles

| Mode | Purpose |
| :--- | :--- |
| Classic | The original PairDrop experience: send and receive documents. |
| Discovery / Social | Discover nearby people and optionally accept chat invitations. |
| Ghost | Reduce social visibility and restrict unwanted interaction. |
| Data Station | Publish selected documents without accepting chat. |
| Radio Station | Broadcast music or audio independently of messaging. |
| Media Station | Broadcast images, slideshows or video in a later milestone. |
| Hybrid | Combine the capabilities you choose. |

A **broadcast-only** preset will disable incoming private chat and file requests while leaving selected public or private content available to the intended audience. Internet exposure will be a separate, explicit opt-in.

### Privacy and accessibility by design

- New social discovery and public broadcasting are intended to be disabled by default.
- Displaying information and consenting to advertise your own information are separate choices.
- No precise GPS location, IP address or MAC address is displayed as a social profile field.
- Bluetooth proximity is approximate; unsupported or unavailable measurements remain unknown.
- Silent blocking, request throttling, explicit chat consent, reporting and moderation are prerequisites for public social interactions.
- Ghost visibility is an application-level protection, not physical invisibility to external radio scanners.
- New controls will use accessible labels and indicators, not color alone. Downloads and media playback require user action by default.
- Broadcast only content you have permission to share.

## Roadmap

Development proceeds in order. Each milestone must pass regression, privacy, security and platform checks before release.

| Version | Priority | Milestone | Status |
| :--- | :--- | :--- | :--- |
| 0.1.0 Alpha | P0 | Foundation, audit, reproducible build and regression baseline | Implemented baseline; release gates open |
| 0.2 | P1 | Discovery switches, identity, free animal avatars and particle indicators | Experimental UI implemented; core UI tests pass |
| 0.3 | P1 | Ghost Protection, blocking, consent and anti-spam | Chromium/Firefox integration validated; WebKit/device gates open |
| 0.4 | P1 | Native Bluetooth/Wi-Fi discovery and broad proximity | Native Wi-Fi/BLE, radar and lifecycle hardening validated in CI; physical validation pending |
| 0.5 | P2 | Private messaging, DropBond durable contacts and DropRooms | DropBond paired UI and standard signaling validated; shared content envelope and receipts implemented; remote transport and rooms planned |
| 0.6 | P2 | Data Broadcast and opt-in document catalogs | Planned |
| 0.7 | P3 | Radio Broadcast and audio playlists | Planned |
| 0.8 | P3 | Opt-in Internet broadcasting and scalable relays | Planned |
| 0.9 | P4 | Video, images and slideshows | Planned |
| 1.0 | Release | Cross-platform validation, accessibility and stable packaging | Planned |

Read the [detailed engineering roadmap](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-roadmap.md) for milestones, design constraints and release gates.

## Architecture and platform targets

PairDrop's existing HTML/CSS/JavaScript client, Node.js/Express backend, WebSockets, WebRTC and PWA architecture are the starting point. New features will be modular and reuse the classic transport where appropriate.

| Layer | Planned responsibilities |
| :--- | :--- |
| Classic core | Preserve file/text transfer, pairing and room interoperability where possible. |
| Discovery | Capability-aware transport adapters, presence and optional metadata. |
| Identity & safety | Pseudonymous identity, permissions, blocking and consent. |
| Social | Conversations, rooms and moderation. |
| Broadcast | Data catalogs, audio, video and optional remote relays. |

Target platforms are modern browsers, Windows, Linux, macOS, Android and iOS, subject to API and hardware limitations. The PWA cannot universally scan or advertise Bluetooth peers, so native adapters will be evaluated separately. Internet-free use needs a reachable local signaling service or native peer-discovery path. Internet broadcasting may require additional media-relay infrastructure and bandwidth.

## Getting started

The following commands run the inherited PairDrop baseline from this repository; they do not enable unreleased Discovery features. Use a supported Node.js LTS version and consult the existing deployment notes before exposing a server publicly.

```bash
git clone https://github.com/D-Synx/PairDrop-Discovery.git
cd PairDrop-Discovery
npm ci
npm start
```

Open `http://localhost:3000` on the host. For other devices and features that require a secure context, configure a reachable HTTPS endpoint, following the [self-hosting guide](docs/host-your-own.md). That guide is inherited; its published container-image examples point to the original PairDrop project, not a Discovery release.

### Test the experimental development branch locally

For developers and testers only, use Node.js 22 or 24 and a separate checkout. The validated 0.3 preview still has unresolved WebKit and physical-device release gates; do not expose it as a production service. For ongoing 0.4 development, use the separate `discovery/0.4-native` branch; its new tests are pending.

```bash
git clone --branch discovery/0.3-protection https://github.com/D-Synx/PairDrop-Discovery.git PairDrop-Discovery-dev
cd PairDrop-Discovery-dev
npm ci
npm test
npm start -- --localhost-only
```

Open `http://localhost:3000` on the host. The Discovery interface is optional. For multi-device testing, follow the development [foundation notes](https://github.com/D-Synx/PairDrop-Discovery/blob/dbcf729fc601ea5d4acbe4b0bd97eb17039d85ec/docs/discovery-foundation.md) and configure a suitable secure local endpoint. The published branch is a pre-alpha development preview, not a packaged release.

## Contributing

Suggestions, translations, accessibility feedback and test reports are welcome. Use the [Discovery issue tracker](https://github.com/D-Synx/PairDrop-Discovery/issues) or [pull requests](https://github.com/D-Synx/PairDrop-Discovery/pulls). Read the [contribution guidelines](CONTRIBUTING.md) and the [roadmap](docs/discovery-roadmap.md) before proposing major changes.

The original project maintains a [Weblate translation project](https://hosted.weblate.org/engage/pairdrop/); Discovery-specific translations will be organized separately.

## Support the projects

PairDrop Discovery is intended to remain free and open source. Voluntary contributions support independent development, testing and maintenance; they are not required to use the software.

<div align="center">
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-Support%20OverStaz%20%2F%20Discovery-FF5E5B?style=for-the-badge&amp;logo=ko-fi&amp;logoColor=white" alt="Support OverStaz and PairDrop Discovery on Ko-fi"></a>
  <br>
  <a href="https://www.buymeacoffee.com/pairdrop"><img src="https://img.shields.io/badge/Buy%20a%20coffee-Support%20the%20original%20PairDrop-4389ef?style=for-the-badge&amp;logo=buymeacoffee&amp;logoColor=white" alt="Support the original PairDrop developer"></a>
</div>

The two links support different maintainers: **[OverStaz / D-Synx — Discovery](https://ko-fi.com/overstaz)** and **[schlagmichdoch — original PairDrop](https://www.buymeacoffee.com/pairdrop)**. Thank you to everyone who contributes.

## Credits and license

PairDrop Discovery is an independent community fork maintained by [D-Synx](https://github.com/D-Synx). It is based on [PairDrop by schlagmichdoch and contributors](https://github.com/schlagmichdoch/PairDrop), which in turn builds on [Snapdrop by RobinLinus and contributors](https://github.com/RobinLinus/snapdrop). The projects are distinct; Discovery is not an official upstream release.

The repository retains its upstream [GPL-3.0 license](LICENSE), Git history, existing third-party [license notices](licenses/) and original attribution. See the [original README](https://github.com/D-Synx/PairDrop-Discovery/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md) for upstream acknowledgments and technologies.

<div align="center">
  <strong>Discover. Connect. Chat. Share. Broadcast.</strong><br>
  Open source · Local first · Privacy first
</div>
