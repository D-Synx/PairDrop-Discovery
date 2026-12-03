# Discovery 0.4 — Native adapter foundation

Development branch `discovery/0.4-native`; no released native scanner. The preceding 0.3 [CI run 46857382326](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/46857382326) passed Node 22/24 and production dependency audit, and all 13 Chromium and Firefox browser checks (including real paired private text, persistent blocking and the privacy-write fix). Linux WebKit passed 7/13, failing six WebRTC establishment scenarios. macOS WebKit was cancelled. Physical-device testing remains a release gate.

## Implemented in this revision

The standalone `public/scripts/discovery/discovery-engine.js` module defines the adapter lifecycle and an in-memory observation registry. It is not initialized by the application, has no default adapter, and requests no hardware permissions or advertising. A trusted adapter implements `{ transport: 'wifi' | 'ble', start({ signal, observe }) }` and returns a cleanup function, synchronously or asynchronously. Startup requires explicit local scan consent plus an affirmative trusted policy check. Revocation/stop clears observations synchronously, aborts the generation, rejects stale callbacks, rolls back partial startup, and waits for cleanup before allowing restart. Failed cleanup locks the coordinator closed. Adapters must obey AbortSignal and self-clean on rejection; an adapter that never settles prevents restart, and physical stop still depends on the native implementation. The future runtime must call recheckPolicy on permission, Ghost, visibility and lifecycle changes.

The registry defaults to 128 observations and 15-second expiry. A detected item is an unverified, transport-scoped 128-bit ephemeral token, not a connected peer or authentic user. Identical tokens on Wi-Fi and BLE are deliberately not joined. Raw addresses, names, GPS, RSSI and hardware metadata are not retained. BLE signal strength is reduced to broad strong/medium/weak/unknown bands; no meter-level distance is claimed. Wi-Fi observations remain unknown for proximity. Thresholds are initial engineering defaults, not calibrated range estimates. No persistent identity is advertised.

## Next implementation gates

1. Define a native host bridge with explicit platform capability and permission reporting. First target Android; keep unsupported browsers passive.
2. Implement opt-in Wi-Fi service discovery and BLE discovery in native adapters; use only the Discovery service namespace, rotating random tokens and bounded advertisements. Do not equate Wi-Fi access-point scans with nearby application peers.
3. Validate start/stop, permission denial/revocation, background lifecycle, radio disabled and expiry on physical devices.
4. Integrate detected, connected and verified states into the radar without inventing distance or implicitly authorizing communication. Keep the paired social channel independent.
5. Review cross-tab/native revocation, public discovery privacy and abuse protection before enabling unpaired discovery. Do not publish a stable release while WebKit and physical-device gates remain open.

Six new Node unit tests cover observation limits and expiry, signal bands, explicit consent, denial, stale callbacks, startup cancellation, rollback and cleanup failures using synthetic adapters. They do not prove any real Wi-Fi/BLE hardware operation. New CI results pending.
