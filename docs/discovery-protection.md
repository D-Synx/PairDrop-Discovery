# Discovery 0.3 — Local blocklist and protection policy

Experimental protection integrated with explicitly paired-device social sessions on the development branch. Ghost affects this social channel only; Classic transfers and network presence remain unchanged.

## Durable protection state

The standalone `protection.js` module stores privacy settings and blocks in a dedicated IndexedDB database. Each block contains only a scope, SHA-256 pseudonymous public-key fingerprint and local creation timestamp. The same fingerprint in another scope is a distinct block. No nickname, IP, MAC, hardware metadata or remote service is required. Add/remove operations are idempotent and serialized by IndexedDB across tabs. The default 2,048-entry limit rejects additional blocks without silently evicting old ones. Unblocking is explicit. Preferences and block membership are read together in one fresh transaction; storage errors cause denial, not an implicit grant.

Social discovery is disabled by default; Ghost preference is initially off. If Ghost is enabled, the standalone policy denies social advertising and requests regardless of the social-enabled setting. Otherwise, a cryptographically verified, non-blocked identity can only reach the "consent-required" state. This state is not permission to send content. The policy must receive a verified identity from the intended connection, never trust fields claimed by the remote peer.

## Scope of current implementation

The settings, blocklist and decision function passed their isolation tests on Chromium, Firefox and WebKit in run 46816789514. A new [dedicated social session module](discovery-social-session.md) uses the policy for mutual identity verification, consent and channel revocation; it is not initialized by the application. No UI or remote advertisement is enabled. Ghost cannot make a device invisible at the network or radio level. Scope and storage resets can create new pseudonyms; this system cannot permanently identify a person or physical device. Stored blocks are local to the browser origin and are not synchronized to a server.

## Tests and next steps

The preceding [CI run 46815810295](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46815810295) passed Node 22/24, dependency audit, all eight Chromium and Firefox scenarios and the macOS WebKit identity scenario. Its WebRTC-dependent WebKit checks still fail. The new tests cover default denial, consent gating, storage errors, real IndexedDB persistence, cross-tab writes, signed identities, capacity and scoped isolation. New results pending.

Next, validate the dedicated transport implementation, add bounded anti-spam controls and capability negotiation, and provide explicit user controls. Keep the public social protocol disabled until these steps have been integrated and reviewed.

The paired-session panel now exposes real settings and unblock operations. Blocking a verified identity closes the local conversation first and persists the scoped fingerprint; a storage failure is reported. Same-origin BroadcastChannel hints and periodic fresh reads propagate settings to other tabs. Public discovery is still disabled. See [paired-session integration](discovery-social-session.md). New end-to-end results pending.
