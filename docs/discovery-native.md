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

Six new Node unit tests cover observation limits and expiry, signal bands, explicit consent, denial, stale callbacks, startup cancellation, rollback and cleanup failures using synthetic adapters. They do not prove any real Wi-Fi/BLE hardware operation. [Run 47031662683](https://github.com/D-Synx/PairDrop-Discovery/actions/runs/47031662683) passed all 36 Node tests on Node 22/24, dependency audit and 13/13 Chromium/Firefox browser tests. Both WebKit jobs passed 7/13; six RTC-establishment scenarios remain failing.


## Android bridge and Wi-Fi DNS-SD prototype

The `native/android` Gradle library contains a Java WebView host for Android 13+ (API 33; compile SDK 36) and the first native Wi-Fi service-browser implementation. This is a separate library, not an APK, not installed into PairDrop Universal and not loaded by the regular web application. Android 13 is an initial implementation constraint of the network-specific NSD API, not a change to Classic browser support. The host scopes AndroidX WebKit messaging to one exact HTTPS origin and rejects non-main-frame requests. The containing native Activity must implement an explicit native consent control and revoke it before navigation, on pause, on permission changes and on destruction. The web bridge cannot grant native consent. A host should restrict navigation, avoid untrusted scripts, disable insecure WebView access and reject TLS errors. Same-origin script compromise is outside this boundary.

The scanner uses Android's network-specific NsdManager API on the active Wi-Fi network. It only accepts service instances with type `_pdropdisc._tcp.` and name `pdrop-<32 lowercase hexadecimal characters>`. It does not resolve or connect to discovered services, inspect IP/MAC addresses, scan access points or advertise itself. A future cooperating publisher must emit rotating random service tokens; test with an independent fixture publisher first. NSD observations are bounded (128) and expire in the native cache after 30 seconds; the JS registry retains observations for its existing 15-second TTL after the last poll. These observations are unverified and carry no Wi-Fi distance estimate. No new OS permission prompt is implemented; the host checks current permissions and refuses access. Android 17+ target-37 hosts need local-network permission handling in their own UI; this library compiles against API 36 and checks the permission string at runtime. A 12-second renewable lease and a two-minute maximum scan bound foreground activity; stop/permission revocation/network change prevent further observations. An unconfirmed native stop faults the coordinator rather than claiming hardware has stopped. No background service.

The JS bridge sends bounded, versioned JSON requests with random request and generation identifiers and deadlines. Only a trusted host adapter may be injected. It polls for observations, tears down on native scan loss, and rejects new local admission if cleanup is uncertain. Ordinary browsers remain passive. Five new Node tests use a synthetic host; an Android Gradle compile job is added. Neither proves physical device operation. No BLE implementation, advertising, native Activity UI or radar integration is included yet.

Build the library locally using JDK 17, Gradle 8.13 and Android platform 36:

```sh
cd native/android
gradle --no-daemon assembleDebug
```

References: [Android network service discovery](https://developer.android.com/develop/connectivity/wifi/use-nsd), [NsdManager](https://developer.android.com/reference/android/net/nsd/NsdManager), [origin-scoped WebView messaging](https://developer.android.com/reference/androidx/webkit/WebViewCompat), [Android local network permission](https://developer.android.com/privacy-and-security/local-network-permission), [AGP 8.13 compatibility](https://developer.android.com/build/releases/agp-8-13-0-release-notes). New JS and Android compilation results pending.
