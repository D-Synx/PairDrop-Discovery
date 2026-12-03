<div align="center">
  <img src="docs/discovery-logo.svg" alt="PairDrop Discovery — radar, drop and nearby nodes" width="160" height="160">

  <h1>PairDrop Discovery</h1>
  <p><strong>Discover. Connect. Chat. Share. Broadcast.</strong></p>
  <p>Beyond file sharing — a vision for an open, privacy-first proximity network.</p>

  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPL--3.0-blue" alt="GPL-3.0 license"></a>
  <a href="docs/discovery-roadmap.md"><img src="https://img.shields.io/badge/Status-Foundation%20%2F%20pre--alpha-8b949e" alt="Foundation, pre-alpha"></a>
  <a href="https://github.com/schlagmichdoch/PairDrop"><img src="https://img.shields.io/badge/Upstream-PairDrop%201.11.3-4389ef" alt="Upstream PairDrop 1.11.3"></a>
  <a href="https://ko-fi.com/overstaz"><img src="https://img.shields.io/badge/Ko--fi-Support%20Discovery-FF5E5B?logo=ko-fi&amp;logoColor=white" alt="Support Discovery on Ko-fi"></a>

  <p><strong>English</strong> · <a href="docs/README.fr.md">Français</a></p>
  <p><a href="#available-today">Available today</a> · <a href="#interface-concepts">Concept gallery</a> · <a href="#the-discovery-experience">Discovery vision</a> · <a href="#roadmap">Roadmap</a> · <a href="#getting-started">Getting started</a> · <a href="#support-the-projects">Support</a></p>
</div>

> [!IMPORTANT]
> **Development status: foundation / pre-alpha.** PairDrop Discovery is an independent fork of PairDrop. The inherited file-sharing features are present in the source; the new Discovery features below are planned, not released or verified. No Discovery-specific public service, native Bluetooth build or broadcast service is announced here.

## Foundation progress

[CI run 47031662683](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47031662683) passed 36/36 Node tests (22/24), production dependency audit and 13/13 Chromium/Firefox browser tests. Linux and macOS WebKit each passed 7/13; six RTC establishment scenarios remain unresolved.

The 0.4 branch now includes the first Android 13+ native host library and a real Wi-Fi DNS-SD service-browser implementation, restricted to the Discovery service type and ephemeral tokens. Origin-bound WebView messaging, native foreground consent, network/permission checks and scan lease limit the bridge. Five JS bridge tests and an Android library compile gate have been added. Results pending. No APK, BLE adapter, advertisement, real device validation or live radar integration yet. See [native discovery](docs/discovery-native.md).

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

**Design mockups — planned, not implemented.** The visual direction for Discovery includes a nearby-device radar, free animal avatars and privacy-first controls.

![PairDrop Discovery dashboard — planned interface](docs/concepts/01-discovery.svg)

| Identity & Ghost | Chat & rooms |
| --- | --- |
| [![Identity and Ghost concept](docs/concepts/02-identity-ghost.svg)](docs/concepts/02-identity-ghost.svg) | [![Chat concept](docs/concepts/03-chat-rooms.svg)](docs/concepts/03-chat-rooms.svg) |

| Data Station | Radio Station |
| --- | --- |
| [![Data Station concept](docs/concepts/04-data-station.svg)](docs/concepts/04-data-station.svg) | [![Radio Station concept](docs/concepts/05-radio-station.svg)](docs/concepts/05-radio-station.svg) |

[View the full concept gallery, including the future Media Station](docs/concepts/README.md).

## DropBond — keep the connection beyond proximity (planned)

**Meet nearby. Stay connected anywhere.** Originally proposed as Chaining-Drop, DropBond is a private, lasting contact relationship: meet through Discovery, request or accept a bond, then reconnect over the Internet through a compatible signaling service when both are reachable. Manual approval is the default; optional auto-acceptance starts with explicitly trusted verified paired devices. Ghost, blocking and unlinking override acceptance and remote reconnection. Offline contacts remain in the contact list without claiming an always-on connection. No public follower count, subscription fee or automatic file receipt.

Planned for **0.5 Social**. No DropBond feature is enabled yet. See the [feature specification](docs/discovery-dropbond.md).

## DropRooms — moderated discussion channels (planned)

Create private discussion channels and invite people to join. The owner can select trusted, verified DropBond contacts as moderators; each moderator must accept the role. Moderators can remove messages, temporarily mute disruptive members, kick them out or ban them from the room, even while the owner is offline when an authorized room service is available. The owner retains control of role assignments and can revoke them at any time. Moderators cannot elevate their own privileges or act against the owner or other moderators.

Room permissions and personal DropBond relationships are separate. Room authorization must be verified by the trusted room service on every action; Ghost and personal blocking remain independent safeguards. Private by default, with public channels subject to later security and abuse-control validation.

**Planned for 0.5 Social; not yet implemented.** See the [DropRooms specification](docs/discovery-droprooms.md).

### Secret Admirer — anonymous participation (planned)

A participant may request to join a DropRoom under a temporary, room-specific pseudonym and neutral avatar instead of their usual profile. The room owner can allow or forbid Secret Admirers before opening the room or during a discussion. Anonymous admission is disabled by default; turning it off automatically kicks existing anonymous participants and denies new anonymous requests, without revealing their usual nicknames. Returning in named mode requires explicit consent and a fresh authorized admission. Moderators can still mute, kick or ban anonymous members via opaque room-scoped references. This is pseudonymity toward other participants, not a guarantee of anonymity from the hosting service.

See the [Secret Admirer specification](docs/discovery-secret-admirer.md). Planned for 0.5, not implemented.

## The Discovery experience

All capabilities in this section are **planned**.

| Module | What it is designed to do |
| :--- | :--- |
| **Discovery** | One ON/OFF switch for optional Wi-Fi and Bluetooth discovery, depending on platform capabilities. Animated particles identify nearby peers and connection types. |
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
| 0.1.0 Alpha | P0 | Foundation, audit, reproducible build and regression baseline | In preparation |
| 0.2 | P1 | Discovery switches, identity, free animal avatars and particle indicators | Planned |
| 0.3 | P1 | Ghost Protection, blocking, consent and anti-spam | Planned |
| 0.4 | P1 | Native Bluetooth/Wi-Fi discovery and broad proximity | Planned |
| 0.5 | P2 | Private messaging, DropBond durable contacts and DropRooms | Planned; paired-session preview exists |
| 0.6 | P2 | Data Broadcast and opt-in document catalogs | Planned |
| 0.7 | P3 | Radio Broadcast and audio playlists | Planned |
| 0.8 | P3 | Opt-in Internet broadcasting and scalable relays | Planned |
| 0.9 | P4 | Video, images and slideshows | Planned |
| 1.0 | Release | Cross-platform validation, accessibility and stable packaging | Planned |

Read the [detailed engineering roadmap](docs/discovery-roadmap.md) for milestones, design constraints and release gates.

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

Development branch: [discovery/0.1-foundation](https://github.com/D-Synx/PairDrop-Discovery/tree/discovery/0.1-foundation).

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
