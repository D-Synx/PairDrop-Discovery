# Secret Admirer — optional anonymous room participation

**Status: proposed feature, planned for Discovery 0.5 (Social), within [DropRooms](discovery-droprooms.md).** French label: Admirateur secret. This is a room-scoped pseudonymity mode, not a released feature or a promise of anonymity from the hosting service.

## User story

As a participant, I want to request entry into a discussion room without exposing my regular display name or profile, so I can participate under a temporary pseudonym. As the room owner, I want to permit or forbid this mode before opening a room or while a room is active, and have existing anonymous participants automatically removed when I forbid it.

## Admission and presentation

- A per-room **Allow Secret Admirers** setting is off by default. Only the authenticated room owner may change it. Other room roles retain their existing moderation permissions but cannot change this owner setting.
- Admission remains subject to ordinary membership, invitation and authenticated identity requirements. The participant explicitly requests anonymous participation before joining; the service checks the setting and admission policy. No anonymous admission when the setting is off, unavailable or stale. Anonymous participation is not a way to enter an invitation-only room without an invitation.
- Generate a random room-specific, collision-checked alias such as "Secret Admirer #4821" / "Admirateur secret #4821" and a neutral generic avatar. The number is illustrative; the internal moderation reference must be independently generated with adequate entropy. Keep the public alias stable during the current admitted anonymous membership, never derive it from a normal nickname, and never reuse it as a cross-room identity.
- Do not expose the normal nickname, profile image, device name, DropBond relationships, long-lived public key, IP/MAC addresses or linkable account identifier to room participants, including through roster events, messages, reconnects, reports, audit views, notifications or client-side hidden fields. Apply an explicit allowlist to all room-visible payloads. An anonymous participant remains authenticated to the trusted room service.
- Entry, denial and exit must not announce the underlying identity. No anonymous private direct messages, automatic DropBond requests, file metadata sharing or anonymous elevated roles in the initial version. Owner and moderator permissions require the regular authenticated role context; an anonymous membership is an ordinary member/observer only.
- To switch between normal and anonymous participation, explicitly leave the existing presentation and request a new admission. Warn that prior messages, content, timing and invitation context may reveal identity; this does not retroactively erase prior activity or guarantee unlinkability. Never silently convert anonymous participation to a named profile.

## Disable before or during a room

The authoritative room service changes the setting atomically and invalidates affected anonymous memberships, pending anonymous admissions, session credentials and room-access capabilities. When the setting is turned off, all current anonymous participants are automatically kicked from that room. Stop accepting or delivering room messages for these memberships, close their room sessions and notify them using a generic room-policy reason. Reject in-flight or delayed messages and reconnects based on obsolete authorization revisions. Do not remove personal DropBonds or affect Classic transfers. Normal room members and other rooms remain unaffected.

The expelled participant may explicitly request ordinary admission, subject to normal invitation, ban and consent checks. The room must never automatically disclose their normal nickname, convert them into a named member or undo a ban. Turning the mode back on does not restore previously expelled memberships or old credentials; require fresh authorized admission.

## Moderation and privacy boundaries

Moderators and the owner operate on opaque, room-scoped moderation references. Mute, kick, ban and message-removal rules apply equally to anonymous members. The trusted authority binds the moderation reference to the authenticated room-scoped identity internally, so changing aliases or requesting normal admission does not bypass a ban against that same identity. Moderator-visible audit events use anonymous labels/references, not the normal profile. Access to the private binding must be minimized and documented; retention, authentication and revocation must be reviewed before release. Identity reset, social inference and malicious infrastructure cannot be ruled out.

This feature is pseudonymity toward other participants, not total anonymity from the hosting service. In particular, direct peer-to-peer transports can expose network metadata. The transport must be reviewed and, where needed, use an appropriate privacy-preserving relay or server-mediated message delivery before claiming that network addresses are hidden from other participants. Do not promise anonymity against the hosting service, traffic analysis, screenshots or deliberate self-disclosure. Ghost, local block and the room authorization policy continue to apply. No public anonymous channels until the broader abuse and moderation gates pass.

## Acceptance criteria

1. With the room setting off, anonymous requests are denied even with an otherwise valid invitation. Enabling the setting allows an authenticated eligible user to request anonymous entry, with a generic avatar and collision-free temporary alias. Other admission checks remain intact.
2. Room-visible data (including moderator views, reconnect events and moderation logs) never includes the anonymous member's normal profile or persistent identity. Test with two rooms, multiple participants, malformed requests and all message types. The room-scoped alias is stable while admitted and is not a cross-room identifier.
3. Disabling the setting during an active conversation expels all anonymous memberships, rejects pending and stale requests, and prevents old session messages or reconnects after the authoritative policy change. Named members and Classic transfers continue unaffected.
4. Neither disabling the setting nor expulsion nor subsequent normal admission automatically discloses the anonymous member's original nickname, profile or identity mapping. A named rejoin requires explicit consent and fresh authorized admission. Re-enabling does not silently rejoin expelled users.
5. Moderators can mute, kick, ban and remove anonymous members' messages using opaque references; changing alias or presentation mode cannot bypass a room ban or mute tied to the same authenticated identity. Forged moderator or owner commands, stale role tokens and unauthorized setting changes are rejected.
6. Storage/authorization failure denies anonymous admission; test concurrent disable/join/post, policy revision changes, restart, permission revocation and reconnection. No anonymous mode is released before transport metadata, abuse prevention and privacy tests pass.

Implementation order: authenticated room membership and role model first, then room-scoped presentation aliases, atomic policy changes and automatic expulsion, then integration tests. This proposal does not interrupt the current 0.4 native discovery implementation.
