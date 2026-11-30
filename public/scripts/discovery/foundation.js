// Standalone foundation; not loaded by the classic UI.
// Passive capability inspection does not imply permission or native support.
export const discoveryFeatures = Object.freeze({
  socialDiscovery: false, profileAvatars: false, ghostProtection: false,
  nativeDiscovery: false, privateChat: false, dataBroadcast: false,
  radioBroadcast: false, internetBroadcast: false, mediaBroadcast: false
});
export function getDiscoveryCapabilities(environment = globalThis) {
  return Object.freeze({
    secureContext: environment.isSecureContext === true,
    webRtc: typeof environment.RTCPeerConnection === 'function',
    webBluetoothApi: environment.isSecureContext === true &&
      typeof environment.navigator?.bluetooth?.requestDevice === 'function',
    nativeBluetoothDiscovery: false
  });
}
