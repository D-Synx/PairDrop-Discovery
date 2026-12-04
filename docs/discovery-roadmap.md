# PairDrop Discovery — Roadmap

> Discover. Connect. Chat. Share. Broadcast.

Independent GPL-3.0 fork of [PairDrop](https://github.com/schlagmichdoch/PairDrop), retaining upstream history, attribution, and classic file-transfer behavior. This document describes planned features, not implemented functionality.

## Product principles

- Optional, modular, cross-platform discovery and communication; no mandatory account for local use.
- Client-first [PairDrop Origin transport](discovery-transport.md): stock signaling by default, bundled Android UI, later optional dedicated optimizations; preserve standard interoperability and isolate per-server storage.
- [Shared communication core](discovery-communication-core.md): text messaging first; progressively reuse identity, consent, session control, capability negotiation and transport for files, images, audio, video and live streams. Specialized payload handlers, not separate networking stacks.
- Classic mode remains available, and new social and public broadcasting features are off by default.
- Accessible switches, explicit permissions, clear connection status and minimal data collection.
- Protect users before exposing them to strangers; never require a precise location, real name or profile photo.
- Local listening and browsing do not require a chat relationship.
- Develop one milestone at a time; pass regression, privacy and security checks before the next milestone.

## Roadmap

| Version | Priority | Scope |
| --- | --- | --- |
| 0.1.0 Alpha | P0 | Foundation, upstream audit, documentation, build and test baseline |
| 0.2 | P1 | Discovery switches, pseudonym, free animal avatars, visual particles and optional metadata |
| 0.3 | P1 | Ghost mode, persistent blocking, anti-spam, consent and privacy |
| 0.4 | P1 | Native Wi-Fi/BLE discovery adapters and coarse proximity |
| 0.5 | P2 | Private conversations, DropBond persistent contacts and moderated DropRooms |
| 0.6 | P2 | Data broadcast: opt-in file catalogs and downloads |
| 0.7 | P3 | Radio stations and audio playlists |
| 0.8 | P3 | Opt-in internet broadcasting, links/QR and scalable relays |
| 0.9 | P4 | Video, image galleries and slideshows |
| 1.0 | Release | Security, accessibility, performance, documentation, packaging and cross-platform validation |

## 0.1 — Foundation

- [x] Fork upstream into D-Synx/PairDrop-Discovery.
- [x] Separate foundation development branch.
- [x] Record roadmap.
- [x] Pin and document the upstream baseline; retain upstream history and attribution.
- [ ] Audit server, browser client, PWA service worker, packaging and translations.
- [x] Align the root package and lockfile license metadata with GPL-3.0; retain existing notices.
- [ ] Establish reproducible installation and run baseline tests: file/text transfer, pairing, public rooms, mobile layout, offline/local-server behavior, and reconnects.
- [ ] Review dependencies, security advisories, build workflows, and Docker image publishing destinations before running release jobs.
- [ ] Prepare feature flag and transport interfaces without changing classic behavior (disabled flags and passive capability inspection added; transport interface pending).
- [ ] Document self-hosting and supported platforms; produce 0.1.0 Alpha only after tests pass.

Initial engineering work: [foundation audit and regression gates](discovery-foundation.md) · [responsive interface specification](discovery-ui-spec.md). [CI run 46640490308](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46640490308) passed Node 22/24, dependency auditing, all Chromium/Firefox tests (including file SHA-256 integrity and consent), and Classic geometry on WebKit Linux/macOS. The independent WebKit local data-channel probe still fails on both platforms. WebKit transfers and physical-device tests remain release gates. An experimental 0.2 presentation branch may progress in parallel without enabling social protocols or merging to master.

## 0.2–0.4 — Discovery, identity and protection

Experimental 0.2–0.4 work: the [native hardening run 47066424490](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066424490) passed 47 Node tests on each runtime, 15/15 Chromium/Firefox, Android build/Java tests and the audit. Physical radio tests and WebKit remain open. On the separate 0.5 branch, [run 47066680247](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47066680247) passed 51/51 Node tests and 16/16 Chromium/Firefox, including the signed local DropBond ledger. The new paired-session UI and signed command capability are under test.

Provide a local profile with a nickname, optional cartoon animal avatar, and pseudonymous cryptographic identity. Include a free, locally bundled SVG avatar catalog with documented licensing. The information switch toggles displayed metadata; consent to advertise information is a separate setting. Connection indicators use icons/text in addition to colors.

One Discovery switch controls the optional social discovery adapters (Wi-Fi and Bluetooth where supported). Turning it off stops optional advertising/scanning and leaves classic transfer behavior available. Establish ghost protection and request throttling before enabling public social discovery. Ghost mode hides social presence; blocking closes or refuses direct social sessions, persists locally, and suppresses mutual visibility within cooperating Discovery clients where the protocol supports it. No explicit ban notification to the blocked peer. Allow unblock, report abuse, and safe defaults for younger users. Persistent identifiers are not advertised globally; use rotating discovery identifiers where practical. Do not promise invisibility to external radio scanners or prevention of all identity resets.

BLE can provide approximate signal strength or broad proximity bands, not reliable meter-level tracking. Unknown distance is shown as unknown. Do not expose IP, MAC, GPS or detailed hardware information in the profile. Browser support is limited; native Android/desktop/iOS adapters must be separately evaluated. A local signaling server or a native peer-discovery path is needed for use without internet; the existing hosted web client is not automatically an offline mesh.

## 0.5 — Social

Reuse existing text transfer and room/pairing mechanisms where appropriate. The first shared content envelope and receipt window extend authenticated text with optional content-v1 negotiation, session-scoped IDs and bounded confirmation; maintain text-v1 compatibility. See [shared communication core](discovery-communication-core.md). Add opt-in private conversations, explicit invitations, optional local history, and public/private rooms with moderation, leaving and blocking. No unsolicited messages, files or silent auto-joining. Public social features require abuse controls before release.

### DropBond — durable contacts (experimental implementation)

[DropBond specification](discovery-dropbond.md), originally proposed as Chaining-Drop: preserve a consensual contact relationship after a nearby encounter and reconnect through a compatible Internet signaling service when both contacts are reachable. Manual acceptance by default, configurable auto-acceptance initially restricted to explicitly trusted verified devices. Ghost, blocking, revocation and remote opt-out override all acceptance rules. Keep relationship state separate from availability and live connection state. No public follower graph, forced remote connectivity, automatic file receipt or guaranteed offline delivery. Background/push and encrypted offline messages are separate later work. This feature builds on but does not silently convert Classic pairings; the current 0.4 native discovery work continues first.

### DropRooms — moderated discussion channels (proposed)

[Feature specification](discovery-droprooms.md): create private invitation-only channels, nominate verified DropBond contacts as moderators with their consent, and allow authorized message removal, temporary mute, kick and room-scoped ban. Only the owner assigns/revokes roles; moderators cannot act against the owner or other moderators or elevate privileges. Persistent authenticated room authorization must enforce roles, membership and bans on every action, including reconnects and revocation while the owner is offline. Personal blocks and Ghost remain independent. Remote moderation requires a reachable authorized room service; public channels require separate abuse-control validation. Planned for 0.5; no change to 0.4 development order.

### Secret Admirer — optional room pseudonymity (proposed)

[Feature specification](discovery-secret-admirer.md): a participant requests a temporary room-specific alias and neutral avatar, without disclosing their normal profile to other participants. The owner can allow/forbid anonymous membership before or during the room; off by default. Disabling the setting atomically revokes anonymous room admission and kicks existing anonymous participants without revealing their usual nicknames. Moderation remains effective through opaque authenticated room references; aliases do not bypass bans. Named re-entry requires explicit consent and fresh authorized admission. Pseudonymity, not absolute anonymity from infrastructure. Planned for 0.5 after authenticated room authority; current 0.4 order unchanged.

## 0.6–0.9 — Broadcast

Extend the [shared communication core](discovery-communication-core.md) rather than creating independent protocols for each feature. Reuse bounded control commands and authorization; use a binary payload adapter for finite files/images and authorized real-time media tracks for live streams. Independent switches for document reception, social chat, data broadcast, radio broadcast, media broadcast, and internet reachability. Offer a broadcast-only preset that disables chat and incoming file requests but exposes explicitly selected content. A receiver can browse catalogs or listen without accepting chat or creating a persistent pairing.

- Data: share selected files only, show metadata and size, require explicit downloads, never expose arbitrary directories.
- Radio: local playlists, station name, current track, playback controls and explicit start/stop; evaluate WebRTC audio and relay architecture.
- Internet: separate opt-in remote audience scope, unlisted/invite-only by default, authenticated control of streams, short-lived access links where appropriate, abuse reporting and bandwidth limits.
- Media: video and slideshows after audio stability; no autoplay without consent.
- Users may only broadcast content they have the rights to share. Do not add a streaming-service bypass.

## UX and architecture

Keep the existing interface familiar: a main Discovery switch, compact profile and info controls, particles with accessible labels, a safety panel, a room view, and a broadcast panel. Group advanced switches rather than crowding the default interface. Show real capability and permission states (unsupported, permission denied, disconnected, active).

Keep feature modules separate from the classic core. Use the existing WebSocket/WebRTC infrastructure where appropriate; validate protocol messages and maintain compatibility/version negotiation. Use secure contexts, encrypted transport, and explicit audience scope. Keep profile preferences, private keys, optional history and blocklist local where possible. Server-side signaling, remote discovery and media relays are optional infrastructure, with documented metadata visibility and retention.

## Release gate

For every milestone: code review, regression tests, threat model, platform capability checks, permission and privacy tests, accessibility checks, and documentation. No release or merge to the default branch until the milestone is verified. Public discovery and broadcasting are not enabled before protective controls are validated.
