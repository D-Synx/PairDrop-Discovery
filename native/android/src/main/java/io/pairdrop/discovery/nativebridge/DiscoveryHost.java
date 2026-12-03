package io.pairdrop.discovery.nativebridge;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.URI;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/** Foreground-only experimental host. All methods and callbacks run on the main thread.
 * Install before loading a trusted Discovery page. The containing Activity must revoke
 * consent on pause, navigation, permission change and destruction. No native UI is supplied.
 */
public final class DiscoveryHost implements AutoCloseable {
    private static final String OBJECT = "PairDropDiscoveryNative";
    public static final String SERVICE_TYPE = PresenceName.TYPE;
    private static final Pattern ID = Pattern.compile("[0-9a-f]{32}");
    private static final long LEASE = 12000, MAX_SCAN = 120000, OBSERVATION_TTL = 30000;
    private static final int CAPACITY = 128;
    private final Context context;
    private final WebView view;
    private final String origin;
    private final NsdManager nsd;
    private final ConnectivityManager connectivity;
    private final WifiPresencePublisher publisher;
    private final BleDiscovery ble;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final LinkedHashMap<String, Long> observations = new LinkedHashMap<>();
    private boolean consent, closed, stopSent, faulted, foreground;
    private long pagePolicyDeadline;
    private final Runnable pagePolicyExpiry = () -> { if (!pagePolicyActive()) revokeConsent(); };
    private String run;
    private String state = "idle";
    private long deadline, hardDeadline;
    private Network network;
    private NsdManager.DiscoveryListener listener;
    private WifiManager.MulticastLock multicast;
    private final Runnable watchdog = new Runnable() {
        @Override public void run() {
            if (listener == null) return;
            if (closed || !consent || !pagePolicyActive() || !permission() || !sameNetwork() ||
                SystemClock.elapsedRealtime() >= deadline || SystemClock.elapsedRealtime() >= hardDeadline) {
                consent = false;
                requestStop();
            }
            if (listener != null && !faulted) handler.postDelayed(this, 1000);
        }
    };

    public DiscoveryHost(WebView webView, String trustedHttpsOrigin) {
        mainThread();
        this.origin = normalizeOrigin(trustedHttpsOrigin);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            throw new UnsupportedOperationException("Origin-scoped WebView messaging unavailable");
        }
        this.view = webView;
        context = webView.getContext().getApplicationContext();
        nsd = (NsdManager) context.getSystemService(Context.NSD_SERVICE);
        connectivity = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        publisher = new WifiPresencePublisher(context, nsd, () -> closed || faulted || !pagePolicyActive() ? null : wifiNetwork());
        ble = new BleDiscovery(context, this::pagePolicyActive);
        WebViewCompat.addWebMessageListener(view, OBJECT, Collections.singleton(origin),
            (v, message, sourceOrigin, isMainFrame, reply) -> {
                if (closed || !isMainFrame || !origin.equals(safeOrigin(sourceOrigin))) return;
                try { handle(message.getData(), reply); } catch (RuntimeException ignored) { /* refuse malformed input */ }
            });
    }

    private static void mainThread() {
        if (Looper.myLooper() != Looper.getMainLooper()) throw new IllegalStateException("Main thread required");
    }

    static String normalizeOrigin(String value) {
        URI uri = URI.create(value);
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null ||
            !uri.getHost().matches("[A-Za-z0-9.-]+") || uri.getRawUserInfo() != null ||
            uri.getRawQuery() != null || uri.getRawFragment() != null ||
            (uri.getRawPath() != null && !uri.getRawPath().isEmpty() && !"/".equals(uri.getRawPath())) ||
            uri.getPort() < -1 || uri.getPort() == 0 || uri.getPort() > 65535) throw new IllegalArgumentException("Exact HTTPS origin required");
        return "https://" + uri.getHost().toLowerCase(java.util.Locale.ROOT) +
            (uri.getPort() == -1 || uri.getPort() == 443 ? "" : ":" + uri.getPort());
    }

    private static String safeOrigin(Uri uri) {
        try { return normalizeOrigin(uri.toString()); } catch (RuntimeException e) { return ""; }
    }

    /** Call only from a real native user action; the web bridge cannot grant consent. */
    public void setForegroundConsent(boolean enabled) {
        mainThread();
        consent = enabled && !closed && !faulted && pagePolicyActive();
        if (!consent) requestStop();
    }

    /** The Activity calls this before any top-level navigation and from onPause(). */
    public void revokeConsent() {
        mainThread();
        pagePolicyDeadline = 0;
        handler.removeCallbacks(pagePolicyExpiry);
        setForegroundConsent(false);
        publisher.stop();
        ble.consent(false);
        ble.stopPresence();
    }

    public void setHostForeground(boolean active) {
        mainThread(); foreground = active && !closed;
        if (!foreground) revokeConsent();
    }

    public boolean pagePolicyActive() {
        return foreground && !closed && SystemClock.elapsedRealtime() < pagePolicyDeadline;
    }

    private boolean refreshPagePolicy(boolean allow) {
        if (!allow || !foreground || closed) { revokeConsent(); return false; }
        pagePolicyDeadline = SystemClock.elapsedRealtime() + 4000;
        handler.removeCallbacks(pagePolicyExpiry);
        handler.postDelayed(pagePolicyExpiry, 4000);
        return true;
    }

    public void setBleScanConsent(boolean enabled) { mainThread(); ble.consent(enabled && !closed && pagePolicyActive()); }
    public boolean startBlePresence(boolean explicitConsent) { mainThread(); return !closed && pagePolicyActive() && ble.startPresence(explicitConsent); }
    public void stopBlePresence() { mainThread(); ble.stopPresence(); }
    public String blePresenceState() { mainThread(); return ble.presenceState(); }

    /** Native host only: explicit, independent presence consent and a real endpoint port.
     * The Activity must check its social/Ghost policy before calling this method,
     * revoke on policy change, pause and navigation. No web message starts advertising.
     */
    public boolean startWifiPresence(int servicePort, boolean explicitConsent) {
        return startWifiPresence(servicePort, explicitConsent, wifiNetwork());
    }

    public boolean startWifiPresence(int servicePort, boolean explicitConsent, Network expectedNetwork) {
        mainThread();
        if (closed || faulted || !pagePolicyActive() || expectedNetwork == null ||
            !expectedNetwork.equals(wifiNetwork())) return false;
        return publisher.start(servicePort, explicitConsent);
    }

    public void stopWifiPresence() { mainThread(); publisher.stop(); }
    public String wifiPresenceState() { mainThread(); return publisher.state(); }

    private boolean permission() {
        // Android 17+ enforces the local-network runtime permission for target 37+.
        // On earlier platforms, NSD may still fail due to OS/network restrictions.
        return context.checkSelfPermission(Manifest.permission.INTERNET) == PackageManager.PERMISSION_GRANTED &&
            context.checkSelfPermission(Manifest.permission.ACCESS_NETWORK_STATE) == PackageManager.PERMISSION_GRANTED &&
            (Build.VERSION.SDK_INT < 37 || context.getApplicationInfo().targetSdkVersion < 37 ||
             context.checkSelfPermission("android.permission.ACCESS_LOCAL_NETWORK") == PackageManager.PERMISSION_GRANTED);
    }

    private Network wifiNetwork() {
        if (connectivity == null || !permission()) return null;
        try {
            Network active = connectivity.getActiveNetwork();
            NetworkCapabilities caps = connectivity.getNetworkCapabilities(active);
            return caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ? active : null;
        } catch (RuntimeException e) { return null; }
    }

    private boolean sameNetwork() { return network != null && network.equals(wifiNetwork()); }
    private boolean allowed() {
        long now = SystemClock.elapsedRealtime();
        return consent && !closed && !faulted && pagePolicyActive() && permission() && sameNetwork() &&
            now < deadline && now < hardDeadline;
    }
    private String visibleState() { return faulted ? "faulted" : state; }

    private JSONObject status() throws Exception {
        return new JSONObject().put("platform","android").put("wifi",nsd != null && wifiNetwork() != null)
            .put("ble",false).put("permission",permission()).put("consent",consent && !faulted && pagePolicyActive())
            .put("state",visibleState());
    }

    private void handle(String data, JavaScriptReplyProxy reply) {
        if (data == null || data.length() > 1024) return;
        String id = "";
        try {
            JSONObject request = new JSONObject(data);
            id = request.optString("id","");
            if (!ID.matcher(id).matches() || request.optInt("v",-1) != 1) return;
            String transport = request.optString("transport","");
            String op = request.optString("op","");
            String requested = request.optString("run","");
            JSONObject result;
            if ("wifi".equals(transport) && ("policy-allow".equals(op) || "policy-deny".equals(op))) {
                result = new JSONObject().put("allowed",refreshPagePolicy("policy-allow".equals(op)));
                respond(reply,id,true,result);
                return;
            }
            if ("ble".equals(transport)) {
                if (!"status".equals(op) && !ID.matcher(requested).matches()) return;
                result = ble.handle(op, requested);
                respond(reply,id,result != null,result);
                return;
            }
            if (!"wifi".equals(transport)) return;
            if ("status".equals(op)) result = status();
            else {
                if (!ID.matcher(requested).matches()) return;
                switch (op) {
                    case "start":
                        if (!start(requested)) { respond(reply,id,false,null); return; }
                        result = stateResult(false);
                        break;
                    case "poll":
                        if (!requested.equals(run)) { respond(reply,id,false,null); return; }
                        if (!allowed()) { consent = false; requestStop(); }
                        else if ("running".equals(state) || "starting".equals(state)) {
                            deadline = Math.min(SystemClock.elapsedRealtime()+LEASE, hardDeadline);
                        }
                        result = stateResult("running".equals(state) && allowed());
                        break;
                    case "stop":
                        if (run != null && !requested.equals(run)) { respond(reply,id,false,null); return; }
                        consent = false;
                        requestStop();
                        result = stateResult(false);
                        break;
                    default: respond(reply,id,false,null); return;
                }
            }
            respond(reply,id,true,result);
        } catch (Exception e) { if (ID.matcher(id).matches()) respond(reply,id,false,null); }
    }

    private void respond(JavaScriptReplyProxy reply, String id, boolean ok, JSONObject result) {
        try { reply.postMessage(new JSONObject().put("v",1).put("id",id).put("ok",ok)
            .put("result",result == null ? JSONObject.NULL : result).toString()); }
        catch (Exception ignored) { /* expired page; native lease still expires */ }
    }

    private JSONObject stateResult(boolean include) throws Exception {
        JSONArray values = new JSONArray();
        if (include) {
            prune();
            for (String token : observations.keySet()) values.put(new JSONObject().put("token",token));
        }
        return new JSONObject().put("state",visibleState()).put("observations",values);
    }

    private void prune() {
        long now = SystemClock.elapsedRealtime();
        Iterator<Map.Entry<String, Long>> it = observations.entrySet().iterator();
        while (it.hasNext()) if (it.next().getValue() <= now) it.remove();
    }

    private boolean start(String requested) {
        if (listener != null || faulted || closed || !consent || !pagePolicyActive() || nsd == null || !permission()) return false;
        network = wifiNetwork();
        if (network == null) return false;
        run = requested;
        state = "starting";
        stopSent = false;
        long now = SystemClock.elapsedRealtime();
        deadline = now + LEASE; hardDeadline = now + MAX_SCAN;
        observations.clear();
        NsdManager.DiscoveryListener next = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) {
                if (listener != this) return;
                if (faulted) {
                    // A late start callback must not leave a failed generation scanning.
                    try { nsd.stopServiceDiscovery(this); } catch (RuntimeException ignored) {}
                    return;
                }
                boolean stopping = "stopping".equals(state);
                state = "running";
                if (stopping || !allowed()) requestStop();
            }
            @Override public void onServiceFound(NsdServiceInfo info) {
                if (listener != this || !"running".equals(state) || !allowed()) return;
                String name = info.getServiceName();
                String token = PresenceName.token(name);
                if (token == null || !PresenceName.validType(info.getServiceType()) ||
                    (info.getNetwork() != null && !network.equals(info.getNetwork())) ||
                    publisher.isOwnName(name)) return;
                prune();
                if (observations.size() < CAPACITY || observations.containsKey(token)) {
                    observations.put(token,SystemClock.elapsedRealtime()+OBSERVATION_TTL);
                }
                // Do not resolve the service or retain addresses / hardware data.
            }
            @Override public void onServiceLost(NsdServiceInfo info) {
                if (listener != this) return;
                String name = info.getServiceName();
                String token = PresenceName.token(name);
                if (token != null && PresenceName.validType(info.getServiceType())) observations.remove(token);
            }
            @Override public void onStartDiscoveryFailed(String type, int error) {
                if (listener == this) finishStopped();
            }
            @Override public void onDiscoveryStopped(String type) {
                if (listener == this) finishStopped();
            }
            @Override public void onStopDiscoveryFailed(String type, int error) {
                if (listener == this) failStop();
            }
        };
        listener = next;
        try {
            // Android 13 devices may need a multicast lock for mDNS reception.
            if (Build.VERSION.SDK_INT == 33) {
                WifiManager wifi = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
                if (wifi != null) {
                    multicast = wifi.createMulticastLock("PairDropDiscovery");
                    multicast.setReferenceCounted(false);
                    multicast.acquire();
                }
            }
            nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, network,
                context.getMainExecutor(), next);
            handler.postDelayed(watchdog, 1000);
            return true;
        } catch (RuntimeException e) {
            finishStopped();
            return false;
        }
    }

    private void requestStop() {
        observations.clear();
        if (listener == null || stopSent || faulted) return;
        if ("starting".equals(state)) {
            state = "stopping";
            // Wait for start callback before invoking stop; never allow new observations.
            NsdManager.DiscoveryListener expected = listener;
            handler.postDelayed(() -> {
                if (listener == expected && !stopSent) {
                    try { nsd.stopServiceDiscovery(expected); stopSent = true; }
                    catch (RuntimeException ignored) { }
                    failStop();
                }
            }, 5000);
            return;
        }
        if ("stopping".equals(state)) return;
        state = "stopping";
        stopSent = true;
        NsdManager.DiscoveryListener expected = listener;
        try {
            nsd.stopServiceDiscovery(expected);
            handler.postDelayed(() -> { if (listener == expected) failStop(); }, 5000);
        } catch (RuntimeException e) { failStop(); }
    }

    private void releaseMulticast() {
        if (multicast != null) {
            try { if (multicast.isHeld()) multicast.release(); } catch (RuntimeException ignored) {}
            multicast = null;
        }
    }

    private void finishStopped() {
        handler.removeCallbacks(watchdog);
        releaseMulticast();
        observations.clear();
        consent = false;
        listener = null; run = null; network = null; stopSent = false; state = "idle";
    }

    private void failStop() {
        faulted = true;
        consent = false;
        observations.clear();
        releaseMulticast();
        handler.removeCallbacks(watchdog);
        // Keep the unresolved listener reserved; do not pretend hardware stopped.
    }

    @Override public void close() {
        mainThread();
        if (closed) return;
        closed = true;
        revokeConsent();
        publisher.close();
        ble.close();
        if (faulted && listener != null) {
            try { nsd.stopServiceDiscovery(listener); } catch (RuntimeException ignored) {}
        }
        WebViewCompat.removeWebMessageListener(view, OBJECT);
    }
}
