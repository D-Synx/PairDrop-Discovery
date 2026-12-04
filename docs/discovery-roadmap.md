# PairDrop Discovery — Roadmap

> Discover. Connect. Chat. Share. Broadcast.

Independent GPL-3.0 fork of [PairDrop](https://github.com/schlagmichdoch/PairDrop), retaining upstream history, attribution, and classic file-transfer behavior. This document describes planned features, not implemented functionality.

## Product principles

- Optional, modular, cross-platform discovery and communication; no mandatory account for local use.
- **PairDrop Origin first:** stock PairDrop signaling, official server first in the bundled Android selector; client-side features over WebRTC; later optional capability-gated dedicated-server optimization. [Architecture and compatibility checks](https://github.com/D-Synx/PairDrop-Discovery/blob/890e568bd4809484b76185edfc2da287079e6eed/docs/discovery-transport.md).
- [Shared communication core](https://github.com/D-Synx/PairDrop-Discovery/blob/7e3a10c2e092c3278002dd0aea81b44c412d5cad/docs/discovery-communication-core.md): implement messaging first, then reuse identity, consent, session control and transport for files, images, audio, video and live streams through specialized handlers.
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

**Validated PairDrop Origin compatibility — 4 December 2026:** [CI run 47266450799](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47266450799) passed 54/54 Node tests on both Node 22 and 24, 18/18 browser tests on Chromium and Firefox, Android build/Java tests and production dependency audit. Original 1.11.3 signaling and original-client bidirectional text/file integrity, plus protected DropBond over original signaling, passed in the isolated fixture. WebKit Linux/macOS passed 10/18 each; eight WebRTC establishment scenarios remain unresolved. The live public server and physical Android devices still require validation.

## 0.1 — Foundation

- [x] Fork upstream into D-Synx/PairDrop-Discovery.
- [x] Separate foundation development branch.
- [x] Record roadmap.
- [ ] Pin and document the upstream baseline; retain upstream history and attribution.
- [ ] Audit server, browser client, PWA service worker, packaging and translations.
- [ ] Resolve the discrepancy between the repository GPL-3.0 license and the inherited package.json ISC metadata without removing existing notices.
- [ ] Establish reproducible installation and run baseline tests: file/text transfer, pairing, public rooms, mobile layout, offline/local-server behavior, and reconnects.
- [ ] Review dependencies, security advisories, build workflows, and Docker image publishing destinations before running release jobs.
- [ ] Prepare feature flag and transport interfaces without changing classic behavior.
- [ ] Document self-hosting and supported platforms; produce 0.1.0 Alpha only after tests pass.

## 0.2–0.4 — Discovery, identity and protection

Provide a local profile with a nickname, optional cartoon animal avatar, and pseudonymous cryptographic identity. Include a free, locally bundled SVG avatar catalog with documented licensing. The information switch toggles displayed metadata; consent to advertise information is a separate setting. Connection indicators use icons/text in addition to colors.

One Discovery switch controls the optional social discovery adapters (Wi-Fi and Bluetooth where supported). Turning it off stops optional advertising/scanning and leaves classic transfer behavior available. Establish ghost protection and request throttling before enabling public social discovery. Ghost mode hides social presence; blocking closes or refuses direct social sessions, persists locally, and suppresses mutual visibility within cooperating Discovery clients where the protocol supports it. No explicit ban notification to the blocked peer. Allow unblock, report abuse, and safe defaults for younger users. Persistent identifiers are not advertised globally; use rotating discovery identifiers where practical. Do not promise invisibility to external radio scanners or prevention of all identity resets.

BLE can provide approximate signal strength or broad proximity bands, not reliable meter-level tracking. Unknown distance is shown as unknown. Do not expose IP, MAC, GPS or detailed hardware information in the profile. Browser support is limited; native Android/desktop/iOS adapters must be separately evaluated. A local signaling server or a native peer-discovery path is needed for use without internet; the existing hosted web client is not automatically an offline mesh.

## 0.5 — Social

**Shared content core (first implementation):** [commit 0549163](https://github.com/D-Synx/PairDrop-Discovery/commit/05491637fbdca071beed85cf6cec6b8ac8ef8f36) adds negotiated content-v1, session-scoped message sequences, bounded receipt tracking, duplicate rejection and text-v1 fallback. Six new session tests pass (60 Node tests on each runtime). Real-browser receipt assertions run against both Discovery and original PairDrop signaling. [CI 47278659286](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47278659286). Browser integration results pending. Other content kinds, rooms and streaming remain planned.

Reuse existing text transfer and room/pairing mechanisms where appropriate. Add opt-in private conversations, explicit invitations, optional local history, and public/private rooms with moderation, leaving and blocking. No unsolicited messages, files or silent auto-joining. Public social features require abuse controls before release.

### DropBond — durable contacts (proposed)

[Feature specification](https://github.com/D-Synx/PairDrop-Discovery/blob/85e3a5fc7a48e86e12c0930276bbf58c3274e39a/docs/discovery-dropbond.md): create a private consensual relationship after meeting nearby and reconnect through a compatible Internet signaling service when both contacts are reachable. Manual acceptance by default, configurable auto-acceptance initially limited to explicitly trusted verified devices. Ghost, blocking, unlinking and remote opt-out override acceptance and reconnection. No public follower count, automatic file receipt or guaranteed offline delivery. DropBond is planned for 0.5, distinct from 0.8 Internet broadcasting, and does not change the ongoing 0.4 native discovery implementation order.

### DropRooms — moderated discussion channels (proposed)

[Feature specification](https://github.com/D-Synx/PairDrop-Discovery/blob/a742d21a711a0711f7181ea82a4087ae94e4866f/docs/discovery-droprooms.md): private channels, owner-appointed verified DropBond moderators with explicit consent, message removal, temporary mute, kick and room-scoped bans. Only owners assign and revoke roles. Moderator permissions and bans must be enforced by an authenticated room authority on every action and reconnect, including while the owner is offline if the service remains reachable. No automatic promotion from a contact relationship, no client-only authorization, and no global ban. Public channels require additional safety validation. Planned for 0.5, without changing 0.4 development order.

### Secret Admirer — optional room pseudonymity (proposed)

[Feature specification](https://github.com/D-Synx/PairDrop-Discovery/blob/18631b23c35e48815ae946d971e3fec7d777e3ab/docs/discovery-secret-admirer.md): participants explicitly request a temporary room-specific alias and neutral avatar. The owner can permit or forbid anonymous participation before or during a room; off by default. Turning it off atomically revokes anonymous room admission and kicks existing anonymous members, without revealing their regular profiles. Moderators act on opaque authenticated room references, and aliases cannot bypass bans. Named re-entry requires explicit consent and fresh authorization. Planned for 0.5 following authenticated room authority; 0.4 native discovery remains the current priority.

## 0.6–0.9 — Broadcast

Independent switches for document reception, social chat, data broadcast, radio broadcast, media broadcast, and internet reachability. Offer a broadcast-only preset that disables chat and incoming file requests but exposes explicitly selected content. A receiver can browse catalogs or listen without accepting chat or creating a persistent pairing.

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
