# Discovery 0.3 — Scoped identity foundation

Status: experimental code on the protection development branch. No automatic network publication, no Ghost enforcement, no social traffic. Classic identity and transfer protocol remain unchanged.

## Implementation

- `public/scripts/discovery/identity.js` uses standard Web Crypto ECDSA P-256 / SHA-256, with non-extractable private keys stored in IndexedDB as CryptoKey objects.
- Each explicitly chosen audience scope has a distinct keypair and SHA-256 public-key fingerprint. A concurrent readwrite insert preserves the first stored identity across tabs. Storage failure is reported rather than silently inventing a transient identity.
- Proofs bind the versioned domain, scope, opaque 256-bit audience token, fresh challenge, and public key. Verification returns the fingerprint only after signature validation.
- A bounded, expiring, single-use challenge book prevents simultaneous replay within the verifier's process. The application must bind the opaque audience token to the intended authenticated session/channel and consume the challenge on that channel. Invalid attempts in the correct context consume the challenge; a new one is required.
- The module is not initialized by the application yet. Tests invoke it directly; the PWA precaches its static source, not keys.

## Privacy and limitations

A fingerprint identifies control of a pseudonymous key, not a human, an authentic display name or a physical device. Keys are stable within one origin/browser storage and scope. They are intentionally linkable within that scope if the public key is disclosed. Different scopes have independently generated keys. No IP, MAC, GPS, hardware identifier, account or external identity service is required. Scope values must be non-sensitive application-defined labels. A future discovery handshake must explicitly limit disclosure; do not broadcast stable public keys globally.

Non-extractable keys protect against straightforward private-key export, but do not protect against a malicious same-origin script using the key for signing. HTTPS/secure context, origin security and a separate threat-model review remain required. Clearing site storage, switching browser profiles, using private browsing, or reinstalling can create a new pseudonym; persistent blocking cannot prevent all identity resets. No cloud synchronization or recovery is implemented.

## Acceptance and next work

Node tests cover scoped persistence, non-exportability, tampering, binding, replay, capacity, expiration and storage failure. Browser tests exercise real Web Crypto and IndexedDB with concurrent tabs, reloads and isolated contexts. CI results for this revision are pending.

The [local blocklist and policy module](discovery-protection.md) is now implemented in isolation. Next: define a consent-gated handshake and session binding, enforcement on both sending and receiving paths, Ghost presence controls, and throttling. Do not enable public discovery until these gates pass.
