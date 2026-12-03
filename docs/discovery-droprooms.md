# DropRooms — moderated discussion channels

**Status: proposed feature, planned for Discovery 0.5 (Social).** DropRooms is the proposed feature name, not a released protocol. No name or trademark availability check has been performed.

## User story

As a channel creator, I want to invite people to a discussion channel and appoint trusted friends from my verified DropBond contacts as moderators, so they can intervene if a conversation becomes abusive or disruptive, including when I am not personally available.

## Channel creation and membership

- Create a named, private, invitation-only room by default. Choose local access or explicitly enabled Internet access through a compatible authenticated service.
- Invite verified contacts or use revocable, expiring invitations. Invitations and room membership are distinct from a DropBond. Joining a room never creates a personal relationship or allows unsolicited private messages or file transfers.
- A public or discoverable channel is a later opt-in capability, gated by abuse prevention, authorization, privacy and moderation tests.
- Membership and roles are independent of whether the participant is currently online or connected.

## Optional Secret Admirer mode

The owner can allow or forbid anonymous participation before or during a room (off by default). Eligible users explicitly request a room-scoped temporary alias and generic avatar. Turning the setting off automatically kicks all anonymous memberships and refuses new anonymous admission without exposing participants' usual profiles. The trusted room authority retains internal authenticated room references so moderation remains effective. Anonymous memberships have no elevated role; ordinary room membership, invitation, ban and consent checks remain required. Returning in named mode requires explicit consent and a fresh authorized admission. See the [Secret Admirer specification](discovery-secret-admirer.md) for privacy boundaries, atomic policy changes and acceptance tests.

## Roles and authority

| Role | Permissions |
| --- | --- |
| Owner | Manage room settings, invitations and roles; nominate/revoke moderators; moderate members; close room |
| Moderator | Remove messages from the room view, temporarily mute, kick, ban and lift member bans according to room policy |
| Member | Read and post allowed content, report abuse, leave room |
| Observer | Read-only access, report abuse, leave room |

The owner selects an eligible verified DropBond contact, invites them to the room if necessary and explicitly offers the moderator role. The recipient must accept the role. Only an authenticated owner can grant or revoke moderator status. A moderator cannot demote, mute, kick or ban the owner or another moderator, assign roles, change room ownership, or acquire permissions by modifying a client. The owner can revoke a moderator at any time. Removing a DropBond invalidates the corresponding delegated moderator eligibility; the owner may separately retain that person as an ordinary room member, subject to access policy. Losing a contact must never create a new permission. Ownership transfer/recovery is deferred; owner-only operations are unavailable when the owner is absent.

## Moderation

- Mute: prevent new posts until expiry or explicit release; reading remains available if membership permits it.
- Kick: terminate current room membership and connection; a fresh authorized invitation or admission is needed to rejoin.
- Ban: persist a room-scoped denial against the authenticated member identity until expiry or authorized removal. Reconnect, old invitations and changed display names must not bypass it. Identity resets cannot be guaranteed to be detectable.
- Remove message: stop serving/rendering the message in the room and distribute an authenticated removal event. This cannot erase previously saved copies from a recipient device.
- Maintain a bounded, privacy-conscious moderation audit log visible to authorized staff, with configurable retention; avoid collecting message content or unnecessary global identity metadata in the log.
- Users can leave, locally block, mute or report other users. Ghost and local blocking override private invitations and social reachability; a shared room is not permission to initiate private chat. A room ban is not a global ban or a personal DropBond block.

## Architecture and safety

Reuse the protected session and identity primitives where applicable, but keep the group membership protocol distinct from Classic temporary transfer rooms. A trusted room authority validates authenticated member identity, room membership and role on **every** moderation action, post and join. Persist membership, role versions, bans and revocation atomically; reject stale/replayed commands, expire invitations, re-check on reconnect and terminate unauthorized active sessions. A client-side button or a shared bearer room secret alone is insufficient. The room must fail closed if its authorization state cannot be verified.

Remote rooms require a reachable, authenticated room authority with durable authorization state; this permits authorized moderators to act while the owner is offline. Local hosting may require the host to remain available. No guarantee of always-on rooms, cross-instance federation, offline delivery or end-to-end group encryption is made. Select and review a group message transport and encryption/key-management model before release; disclose metadata and content visibility to service operators. Local-only Classic use remains independent of remote rooms.

## Acceptance criteria

1. A verified contact accepts an owner's moderator invitation, and can mute, kick or ban an ordinary member even while the owner is offline and the authorized room service is reachable.
2. Members, observers and unauthorized clients cannot perform moderation or elevate privileges; moderators cannot affect the owner or other moderators. Forged, stale, cross-room and replayed actions are rejected.
3. Kicking closes the affected room session. Banning also prevents subsequent admission with the same authenticated identity, including on reconnect and with previously issued invitations.
4. Revocation of the moderator role or eligibility takes effect in the authoritative access state and on active sessions; old authorization tokens do not retain privileges.
5. The UI distinguishes pending role offers, active roles, mute/ban expiry, removed membership and connectivity. Declining a role is harmless. Blocked/private contacts are never silently admitted; existing Classic transfers are unaffected.
6. Authorized message removals and bounded audit entries are consistent across clients; rate limits and permission failures prevent abuse. Run multi-client tests including concurrent moderation, offline owner, restart, revocation and unavailable authority.

Dependencies: Discovery 0.3 protection, 0.4 transport foundation, and 0.5 authenticated DropBond contact and room authorization model. Proposed scope only; no new channel or moderation feature is enabled by this documentation.
