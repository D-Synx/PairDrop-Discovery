# Discovery — Shared communication core

Architecture decision, 4 December 2026. **Accepted design direction; not a claim that the future modules are implemented.**

## Principle

Build one reusable, capability-negotiated communication core, with private text messaging as its first application. Each new feature extends the same session, identity, authorization, transport and lifecycle contracts; do not build a parallel networking stack for images, files, audio, video, radio or rooms. Keep PairDrop Origin and the original Classic protocol compatible. A future dedicated Discovery server and the research-only DropMesh rendezvous layer are optional transport/infrastructure adapters, not prerequisites for the social core.

## Separation of responsibilities

- **Session and control plane:** one authorized peer/room context, verified scoped identity, negotiated versions/capabilities, consent, Ghost/block/revocation, limits, lifecycle, errors and reconnect. Structured bounded commands describe invitations, messages, content offers, acceptance, cancellation and stream state. Reuse the existing protected reliable ordered RTCDataChannel and its signed capability negotiation (`text-v1`, `bond-v1`); retain Classic transfer framing unchanged.
- **Payload plane:** a common content descriptor (type, media format, content/stream ID, intended audience, optional size and integrity metadata). A feature chooses the delivery mechanism appropriate to its semantics, not an independent identity or signaling stack. Finite binary content uses bounded chunks, backpressure, integrity verification and explicit download consent; real-time media uses an authorized WebRTC media track where appropriate, with congestion control and latency/loss handling. Do not send large files or audio/video frames as base64 chat messages or through the bounded control channel.
- **Feature handlers:** text, documents, image galleries, recorded audio/video, playlists, live radio/video and rooms supply their own validation, presentation and playback controls through shared interfaces. Features can be independently disabled. A shared room authority enforces membership, moderation and anonymous-presentation rules before forwarding content. No automatic recipient admission, media playback, file acceptance or public broadcast.
- **Transport adapters:** PairDrop Origin uses stock signaling and peer connections; later compatible rendezvous providers or dedicated relays can extend reachability after negotiation. Direct P2P is preferred where possible, but TURN, relay or reachable room host may be needed. No automatic switch to a different trust domain or upload of payloads to a signaling server.

## Incremental development order

| Milestone | Shared capability | New handler |
| --- | --- | --- |
| 0.5 | Complete and validate protected sessions, durable contact consent, command dispatch and room authorization | Text and DropBond; DropRooms and Secret Admirer |
| 0.6 | Reusable content offer/accept/cancel, bounded binary transfer, integrity and flow control | Selected files and image content |
| 0.7 | Shared media-session controls, source selection, playback state and subscription admission | Audio recordings, playlists and radio |
| 0.8 | Explicit remote audience and negotiated relay/rendezvous adapters | Internet broadcast where supported |
| 0.9 | Extend the same content/media interfaces and controls | Video files, live video, slideshows |

This is a sequence of extensions, not a requirement to redesign the existing Classic engine or to introduce a premature generic framework. Refactor repeated, tested behavior incrementally. A finite file download and a live stream share admission and control, but have different timing and retransmission requirements. Real-time tracks must be bound to the same verified authorized session and revoked when it closes; adding a track must not bypass policy. Media encryption and metadata visibility must be verified for the actual direct or relayed path; do not claim end-to-end confidentiality across a terminating relay without additional protection.

## Acceptance gates

1. Existing original PairDrop clients retain their original file and text functionality, with unsupported Discovery capabilities never sent to them.
2. Every new feature uses the shared authorization and lifecycle checks; Ghost, block, room removal, cancellation and permission loss close the affected operation and clear queued data.
3. New features negotiate capability and version, fail closed for unknown or malformed commands, and have bounded queues, per-peer limits and explicit user consent.
4. Control messages and revocation remain responsive during bulk transfers and media playback; media cannot starve the control path. Binary transfer integrity and recovery are tested independently of playback/latency tests.
5. The same application-level tests run against standard PairDrop signaling first; optional Discovery infrastructure is an additive adapter. Browser and Android behavior, physical devices, and remote network paths remain separate validation gates.

**Current implementation:** the protected social session already carries text and signed DropBond commands through one authenticated channel. The common content descriptor, bulk-content adapter, media-session adapter, rooms and streaming handlers are planned, not implemented by this architecture decision.


## First shared content envelope implementation

The `communication-core.js` module defines a bounded control envelope, strict per-kind schema validation and a session-scoped delivery window. The optional signed `content-v1` capability enables structured `content` frames (currently only `kind: text`) and `receipt` frames on the existing authenticated reliable channel. Older Discovery peers still exchange original `text-v1` frames without receipts. Classic transport and standard PairDrop signaling are unchanged.

Each direction uses monotonically increasing IDs scoped to the live session. Duplicate, skipped or unsupported content and invalid receipts close only the protected channel. Each sender keeps at most 16 unconfirmed receipts, with a default 15-second deadline. Receipt promises settle as unconfirmed on timeout or close; no content or receipt history is persisted and no automatic resend occurs. An acknowledgement confirms that the peer protocol dispatched the message, not that a human read it or that a durable write occurred. A dishonest peer can still misrepresent its own behavior. Late acknowledgements cannot change an already settled receipt. Ghost, blocks, consent and pairing are checked before dispatch and receipt handling. The common admission helper also governs legacy text and signed DropBond commands.

The UI displays waiting, received-by-peer-client or unconfirmed status, in French and English. Six new session tests check negotiation, independent sequences, legacy interoperability, duplicates/invalid frames, Ghost, timeout and bounded pending state. Both real-browser protected-chat flows (Discovery server and the preserved original PairDrop server) additionally assert the receipt status. CI results pending. Other content kinds, file offers, binary transfer adapters, persistent history, rooms and streaming remain unimplemented.
