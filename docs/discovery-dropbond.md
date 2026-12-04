# DropBond — keep the connection beyond proximity

**Status: experimental paired-session UI implemented on `discovery/0.5-social`.** Original concept: Chaining-Drop. DropBond is the proposed public name, subject to naming review; no trademark or name-availability search has been performed. This specification does not enable a new protocol.

> Meet nearby. Stay connected anywhere.

## Purpose

As a Discovery user, I want to create a lasting, consensual connection with someone I meet nearby so that I can contact them again over the Internet when we are no longer on the same local network or within Bluetooth range. A DropBond is neither a public follower count nor a subscription fee. It is a private, persistent, bilateral contact relationship, distinct from a live transport session.

## Existing foundation and difference

PairDrop already stores a shared pairing secret in IndexedDB and submits it to the signaling server on reconnect. Devices with the same secret can discover each other through that server even on different networks, provided both are connected and the required network path is available. See [Device Pairing](technical-documentation.md#device-pairing). The 0.3 preview adds explicitly invited and mutually authorized paired conversations with scoped cryptographic keys, local blocking and Ghost controls.

DropBond adds a social contact model, a consent lifecycle, private contact list, remote availability and reconnection behavior. It must not silently convert existing PairDrop pairings into social contacts or broadcast permanent identities. Discovery 0.4 radio observations are unverified, expiring tokens, not eligible durable identities by themselves.

## Proposed user experience

- From a connected peer's card, choose **Create DropBond** (French: **Créer un lien DropBond**). Authenticate the intended peer before sending the bounded invitation; no raw Bluetooth observation can establish a bond.
- The recipient sees a request, may accept or decline, and can configure automatic acceptance in settings. Manual approval is the default. The initial automatic policy is limited to previously verified, explicitly trusted paired devices. A broader auto-accept mode may be evaluated only after abuse controls and identity review; no automatic acceptance of unknown radio tokens.
- Both consenting endpoints store the relationship locally, scoped to the verified contact. Pending, active, declined/revoked and blocked are relationship states; online, offline/unknown, connecting and connected are separate availability/transport states.
- **My Bonds / Mes liens** lists accepted contacts, their local display labels and permission-controlled availability even when no session is open. An accepted contact is not proof of a real-world name or physical device.
- When the users are apart, an explicitly enabled remote reachability setting allows authenticated rendezvous through a shared reachable signaling service. Reconnect on app launch/network recovery with bounded backoff; use WebRTC over the Internet when possible, and an appropriately configured TURN relay when required. Never claim Bluetooth range is extended. A contact can remain listed while offline; actual communication requires reachable endpoints.
- Users can pause remote availability, disable notifications, remove a relationship from either side or block the contact. Ghost, blocking, revocation and storage failures override automatic acceptance and reconnection. There must be no special remote block reason or public follower graph.

## Implementation scope

| Stage | Planned deliverables |
| --- | --- |
| 0.5 first iteration | Local durable relationship records, authenticated invitation/acceptance/revocation, list and availability UI, explicit remote reachability and live remote conversations using a suitable common signaling service |
| 0.5 hardening | Contact-scoped credentials, verified identity binding and key-change confirmation, reconnect backoff, request rate limits, privacy settings, tests for revocation while offline and on reconnect |
| Later, optional | Background/push notifications where supported, encrypted store-and-forward messages, optional recovery or multi-device synchronization, cross-instance federation after a threat model |

The contact record should contain only the relationship identifier, scoped verified remote-key reference, local label, consent state and local preferences. A private rendezvous credential should be independently generated and rotated/revoked rather than derived from a public display name or stable radio identifier. Do not expose a global identifier, address, location, last-seen history or contact graph. Store secrets safely; document what signaling/TURN operators can observe. Keep Classic pairing independent. No mandatory account for local use; remote service authentication and cross-device recovery need explicit design decisions. Existing bearer room secrets alone are not sufficient for durable mutual revocation, offline delivery or authentic remote identity. A revoked relationship must not reactivate just because an old client reconnects; authenticated revocation, expiry and server-side authorization/lifecycle must be designed and tested. If the required service or authorization state is unavailable, do not open a remote social session.

## Acceptance criteria (before enabling)

1. Two separately authenticated clients on different networks can form a DropBond with explicit consent and reconnect after a restart when both enable remote reachability and a supported signaling/relay path exists.
2. Declined, expired, replayed, forged and rate-limited requests create no accepted relationship. Manual approval is default; configured auto-accept applies only to eligible previously verified peers and never grants file auto-receive, location sharing or unrestricted chat permissions.
3. Existing Classic pairings remain unchanged; a local-only user can use transfers without joining a remote social service. No global scan/advertisement is started by DropBond.
4. Offline/unknown contacts remain distinguishable from connected contacts. No claim of always-on sockets, background execution or instant delivery if the app is closed; offline delivery and push are separate future features.
5. Ghost, block, unlink and remote opt-out immediately stop local admission and close affected social sessions; stale invitations/credentials are rejected on reconnect and no explicit blocked notification is sent. Test persistence, revocation while disconnected, identity reset/key change and storage failure.
6. Reconnect attempts and requests are bounded. Both endpoints retain communication consent and permission controls; a relationship cannot bypass file-transfer consent or public-broadcast settings.

Dependencies: 0.3 protection, 0.4 verified transport integration, authenticated remote signaling and revocation design. The 0.8 Internet Broadcast milestone remains distinct: DropBond is person-to-person contact, not broadcasting. This proposal does not change the current 0.4 implementation order.

## Relationship to DropRooms

Verified accepted DropBond contacts may be invited to become moderators of a [DropRooms discussion channel](discovery-droprooms.md). Accepting a contact relationship never grants room membership or moderation automatically; the room owner must explicitly appoint the contact, who must accept. Ending the contact revokes moderator eligibility without granting any new permissions. Room bans and personal blocks remain distinct.


## First implementation — signed local contact ledger

The standalone `public/scripts/discovery/dropbond.js` module adds ECDSA-signed contact commands (invite, accept, decline, revoke) using the existing scoped identity proof primitive. The command transcript binds the bond ID, action, sender and recipient key fingerprints, scope and invitation expiry. The future integration must pin both keys from an authenticated paired session; an unverified radio observation cannot serve as a contact identity. Local commands require explicit caller-confirmed consent; remote commands require the exact expected signing key. No auto-accept path is enabled yet.

A bounded IndexedDB ledger persists pending, active, declined, revoked and expired consent states atomically across tabs. A relationship can become locally active only after the invite recipient's signed acceptance. Expired and revoked IDs cannot reactivate; an authenticated fresh revocation arriving before an invite creates a tombstone. A local policy check denies new invitations and acceptance if protection is unavailable or closed, but never prevents revocation. Tombstones are never silently evicted; capacity exhaustion refuses new records. This is a local consent ledger, not proof both endpoints persisted the state and not Internet-session authorization. The future transport needs authenticated rendezvous, reliable revocation delivery, admission limits, fresh policy and server-side authorization. The separate protection database can change during consent storage; admission must re-check it rather than treat local records as live permission.

Four Node cryptographic/state tests and one real-browser IndexedDB regression have been added. Validation pending. No social UI, auto-accept, remote presence, reconnect or public invitations are enabled. The native 0.4 branch remains independent; physical-device and WebKit release gates are not waived.


## Paired-session UI integration

DropBond commands are now an optional `bond-v1` capability of the existing protected social channel. The handshake signs the negotiated capabilities; older text-only sessions stay compatible. Both sides must establish the paired transport, verify the pseudonymous keys and explicitly accept the protected session before exchanging signed contact commands. The session verifies the signed sender/recipient context, applies fresh protection and pairing checks, and counts contact commands against its existing rate limit. The ledger independently verifies commands before persisting a transition. A bounded policy check closes the social session if storage fails or stalls.

The **My links / Mes liens** panel lists persistent local contact states and scoped fingerprints, permits manual invitation, acceptance and refusal, local-only labels, local revocation while offline and manual resend in a fresh protected session. No label is sent to the other endpoint. A local change may be saved even if the corresponding command was not delivered; the UI explicitly does not claim remote commit confirmation. Expired invitations cannot be accepted, and revoked local records cannot be resurrected by replay. Manual resend of a signed revocation remains available; this is not yet a reliable offline revocation service. No auto-acceptance, independent Internet rendezvous, background notification or automatic reconnect is enabled.

The real two-client browser flow now exercises invitation, bilateral acceptance, local-only label, session closure, offline local revocation and signed resend after a fresh session. The standalone cross-tab test also checks local label persistence and revocation. New CI pending. Physical native radio tests and WebKit remain release gates.


The first integration CI run 47068235600 revealed ambiguous protection-summary selectors after nesting the new contact panel, and a test fixture returning IndexedDB writes without awaiting them before closing the database. The correction targets the direct protection summary and awaits both writes. Three additional session-level tests verify compatibility with older text-only clients, signed frame admission and rejection of forged contact commands. No end-to-end assertion was removed.


The [PairDrop Origin architecture](discovery-transport.md) is now the transport default. The existing signed DropBond flow is being tested against the unmodified original signaling server; remote reachability will reuse compatible existing pairing rendezvous where possible. No mandatory dedicated Discovery backend.
