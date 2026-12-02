<div align="center">
  <img src="docs/discovery-logo.svg" alt="PairDrop Discovery — radar, drop and nearby nodes" width="160" height="160">

  <h1>PairDrop Discovery</h1>
  <p><strong>Discover. Connect. Chat. Share. Broadcast.</strong></p>
  <p>Beyond file sharing — a vision for an open, privacy-first proximity network.</p>

  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue" alt="GPL-3.0 license"></a>
  <a href="docs/discovery-roadmap.md"><img src="https://img.shields.io/badge/Development-0.3%20Ghost%20%2F%20pre--alpha-8b949e" alt="Development 0.3 Ghost, pre-alpha"></a>
  <a href="https://github.com/schlagmichdoch/PairDrop"><img src="https://img.shields.io/badge/Upstream-PairDrop%201.11.3-4389ef" alt="Upstream PairDrop 1.11.3"></a>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Support%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Support Discovery on Ko-fi"></a>

  <p><strong>English</strong> · <a href="docs/README.fr.md">Français</a></p>
  <p><a href="#development-progress">Development progress</a> · <a href="#available-today">Available today</a> · <a href="#interface-concepts">Concept gallery</a> · <a href="#the-discovery-experience">Discovery vision</a> · <a href="#roadmap">Roadmap</a> · <a href="#getting-started">Getting started</a> · <a href="#support-the-projects">Support</a></p>
</div>

> [!IMPORTANT]
> **Current development milestone: 0.3 — Ghost Protection (pre-alpha).** The default branch (`master`) retains the inherited PairDrop baseline. New Discovery code is published on separate development branches, not merged into the default branch and not released as a stable build. Public social discovery, native Bluetooth/Wi-Fi scanning and broadcasting remain disabled or unimplemented.

## Development progress

**Last verified: 2 December 2026.** Development has progressed from interface concepts to working-code previews of the radar, cryptographic identity, persistent blocking and protected paired-device conversations.

| Milestone | Implemented on development branches | Validation / next gate |
| :--- | :--- | :--- |
| **0.1 — Foundation** | Classic file/text transfers, signaling regression tests, room authorization and runtime checks | Node.js 22/24 and Chromium/Firefox regression checks pass; WebKit and release checks remain open |
| **0.2 — Discovery interface** | Classic/Discovery switch, responsive navigation, light/dark themes, interactive live-peer radar, 28 decorative particles, sweep and waves, local profile and 12 bundled avatars | Core UI and animation tests pass on all four browser environments in the latest run |
| **0.3 — Ghost Protection** | Scoped ECDSA P-256 identity, IndexedDB blocklist, authenticated capability negotiation, mutual consent, bounded anti-spam, Ghost settings and paired private-session preview | Identity, storage and isolated protected WebRTC tests pass on Chromium/Firefox; two new application integration tests fail |
| **0.4 — Native discovery** | Next milestone: permission-aware Wi-Fi and BLE adapters | Not started |
| **0.5 — Social** | Experimental private text sessions between already paired devices (part of 0.3) | Complete messaging experience, rooms and moderation remain to be developed |

### Latest automated validation

[GitHub Actions — run 46829424930](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46829424930), completed on 2 December 2026, testing [commit 14450e3](https://github.com/D-Synx/PairDrop-Discovery/commit/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48).

| Environment | Result |
| :--- | :--- |
| Chromium / Linux | 10 / 12 browser tests |
| Firefox / Linux | 10 / 12 browser tests |
| WebKit / macOS | 5 / 12 browser tests |
| WebKit / Linux | 5 / 12 browser tests |
| Node.js 22 and 24 | Passed |
| Production dependency audit | Passed |

**Known blockers:** both Chromium and Firefox fail the new Ghost-settings and paired-conversation integration tests at a checkbox state change. WebKit additionally fails six WebRTC-dependent scenarios, including an independent transport probe. Existing Classic transfers remain validated on Chromium and Firefox, but the complete paired-conversation UI flow is not yet validated. The dependency audit is not a comprehensive security review.

**Correction in review:** [commit 53ce442](https://github.com/D-Synx/PairDrop-Discovery/commit/53ce442f3e099f89b98e2bf39c9f28d5f29a3029) separates pending display values from committed permissions, ignores stale refreshes and refuses social admission during or after failed privacy writes. A delayed-write/failure regression has been added; [new CI run 46857382326](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46857382326) is queued. The preceding test results above remain the latest completed integration validation.

### What Ghost currently protects

The experimental social channel is separate from Classic transfers. A session is intended to require an existing pairing, an explicitly open protection panel, an invitation accepted by the recipient and mutual confirmation of verified pseudonymous keys. Ghost and local blocking are designed to stop these social sessions. **Ghost does not hide Classic presence or radio signals**, and re-pairing or resetting identity storage can change the scoped identity. There is no public advertising, automatic identity disclosure or persistent conversation history. The integration remains under test.

### Development branches and next steps

- [0.1 Foundation](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.1-foundation) — network and regression baseline.
- [0.2 Interface](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.2-interface) — responsive Discovery view and animated radar.
- [0.3 Protection — active development](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.3-protection) — identity, blocklist, protected sessions and Ghost controls.

Immediate priorities: correct the privacy-control state updates; validate the full invitation, consent, messaging, blocking and revocation flow; then begin native Wi-Fi/BLE adapter development. No stable release or merge to `master` is claimed.

Technical references: [UI specification](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-ui-spec.md) · [Identity](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-identity.md) · [Protection](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-protection.md) · [Protected sessions](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-social-session.md) · [Development roadmap](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-roadmap.md).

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
| 0.3 | P1 | Ghost Protection, blocking, consent and anti-spam | Active development; integration fixes needed |
| 0.4 | P1 | Native Bluetooth/Wi-Fi discovery and broad proximity | Next; not started |
| 0.5 | P2 | Private messaging and moderated social rooms | Early paired-session prototype; rooms planned |
| 0.6 | P2 | Data Broadcast and opt-in document catalogs | Planned |
| 0.7 | P3 | Radio Broadcast and audio playlists | Planned |
| 0.8 | P3 | Opt-in Internet broadcasting and scalable relays | Planned |
| 0.9 | P4 | Video, images and slideshows | Planned |
| 1.0 | Release | Cross-platform validation, accessibility and stable packaging | Planned |

Read the [detailed engineering roadmap](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-roadmap.md) for milestones, design constraints and release gates.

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

For developers and testers only, use Node.js 22 or 24 and a separate checkout. The latest preview has unresolved integration and WebKit failures; do not expose it as a production service.

```bash
git clone --branch discovery/0.3-protection https://github.com/D-Synx/PairDrop-Discovery.git PairDrop-Discovery-dev
cd PairDrop-Discovery-dev
npm ci
npm test
npm start -- --localhost-only
```

Open `http://localhost:3000` on the host. The Discovery interface is optional. For multi-device testing, follow the development [foundation notes](https://github.com/D-Synx/PairDrop-Discovery/blob/14450e34c8d3e4c3f61bb3c41f4fe50e1e7d8a48/docs/discovery-foundation.md) and configure a suitable secure local endpoint. The published branch is a pre-alpha development preview, not a packaged release.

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
