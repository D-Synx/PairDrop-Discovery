package io.pairdrop.discovery.nativebridge;

import android.content.Context;
import android.net.Network;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.security.SecureRandom;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Supplier;

/** Native-only, foreground one-shot presence registration.
 * The trusted host supplies the port of an actual local Discovery endpoint
 * and independent, explicit user consent. This class opens no sockets.
 * A fresh 128-bit random token is used per registration.
 */
final class WifiPresencePublisher implements AutoCloseable {
    private static final long MAX_PRESENCE_MS = 30000;
    private static final long CALLBACK_TIMEOUT_MS = 5000;
    private static final long SELF_TOKEN_TTL_MS = 60000;
    private static final int MAX_SELF_TOKENS = 16;
    private final Context context;
    private final NsdManager nsd;
    private final Supplier<Network> allowedNetwork;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final SecureRandom random = new SecureRandom();
    private final Map<String,Long> self = new LinkedHashMap<>();
    private NsdManager.RegistrationListener listener;
    private Network network;
    private String name;
    private String state = "idle";
    private boolean closed, stopRequested, unregisterSent, faulted;
    private long deadline;
    private final Runnable watchdog = new Runnable() {
        @Override public void run() {
            if (listener == null || faulted) return;
            if (!allowed()) stop();
            if (listener != null && !faulted) handler.postDelayed(this, 1000);
        }
    };

    WifiPresencePublisher(Context context, NsdManager nsd, Supplier<Network> allowedNetwork) {
        this.context = context;
        this.nsd = nsd;
        this.allowedNetwork = allowedNetwork;
    }

    private static void mainThread() {
        if (Looper.myLooper() != Looper.getMainLooper()) throw new IllegalStateException("Main thread required");
    }
    private Network currentNetwork() {
        try { return allowedNetwork.get(); } catch (RuntimeException e) { return null; }
    }
    private boolean allowed() {
        return !closed && !faulted && !stopRequested && network != null &&
            network.equals(currentNetwork()) && SystemClock.elapsedRealtime() < deadline;
    }
    String state() { return faulted ? "faulted" : state; }

    private void prune() {
        long now = SystemClock.elapsedRealtime();
        Iterator<Map.Entry<String,Long>> entries = self.entrySet().iterator();
        while (entries.hasNext()) if (entries.next().getValue() <= now) entries.remove();
    }
    boolean isOwnName(String candidate) {
        prune();
        return candidate != null && (candidate.equals(name) || self.containsKey(candidate));
    }

    boolean start(int servicePort, boolean explicitConsent) {
        mainThread();
        prune();
        if (!explicitConsent || closed || faulted || listener != null || nsd == null ||
            !PresenceName.validPort(servicePort) || self.size() >= MAX_SELF_TOKENS) return false;
        Network selected = currentNetwork();
        if (selected == null) return false;
        network = selected;
        name = PresenceName.create(random);
        self.put(name, SystemClock.elapsedRealtime() + SELF_TOKEN_TTL_MS);
        deadline = SystemClock.elapsedRealtime() + MAX_PRESENCE_MS;
        stopRequested = false;
        unregisterSent = false;
        state = "starting";
        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceType(PresenceName.TYPE);
        info.setServiceName(name);
        info.setPort(servicePort);
        info.setNetwork(selected);
        // No nickname, persistent key, hardware identifiers or custom TXT metadata.
        final NsdManager.RegistrationListener next = new NsdManager.RegistrationListener() {
            @Override public void onServiceRegistered(NsdServiceInfo registered) {
                if (listener != this) return;
                // Android may rename a conflicting service. Reject rather than publish an
                // invalid or unexpected identifier. Late success must also be withdrawn.
                state = "running";
                if (faulted || !allowed() || !name.equals(registered.getServiceName())) {
                    stopRequested = true;
                    unregister(this);
                }
            }
            @Override public void onRegistrationFailed(NsdServiceInfo service, int code) {
                if (listener == this) finish();
            }
            @Override public void onServiceUnregistered(NsdServiceInfo service) {
                if (listener == this) finish();
            }
            @Override public void onUnregistrationFailed(NsdServiceInfo service, int code) {
                if (listener == this) fault();
            }
        };
        listener = next;
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, context.getMainExecutor(), next);
            handler.postDelayed(watchdog, 1000);
            handler.postDelayed(() -> {
                if (listener == next && ("starting".equals(state) || ("stopping".equals(state) && !unregisterSent))) {
                    stopRequested = true;
                    fault();
                    // A later registration-success callback will try to withdraw.
                }
            }, CALLBACK_TIMEOUT_MS);
            return true;
        } catch (RuntimeException e) {
            // Synchronous registration rejection means no accepted request.
            finish();
            return false;
        }
    }

    void stop() {
        mainThread();
        stopRequested = true;
        if (listener == null) return;
        if ("starting".equals(state)) { state = "stopping"; return; }
        if ("running".equals(state)) unregister(listener);
    }
    private void unregister(NsdManager.RegistrationListener expected) {
        if (listener != expected || unregisterSent) return;
        unregisterSent = true;
        state = "stopping";
        try {
            nsd.unregisterService(expected);
            handler.postDelayed(() -> { if (listener == expected) fault(); }, CALLBACK_TIMEOUT_MS);
        } catch (RuntimeException e) { fault(); }
    }
    private void finish() {
        handler.removeCallbacks(watchdog);
        if (name != null) self.put(name, SystemClock.elapsedRealtime() + SELF_TOKEN_TTL_MS);
        listener = null; network = null; name = null;
        state = "idle"; stopRequested = true; unregisterSent = false;
    }
    private void fault() {
        faulted = true;
        stopRequested = true;
        handler.removeCallbacks(watchdog);
        // Preserve the listener; no new publication until the host is recovered.
    }
    @Override public void close() {
        mainThread();
        closed = true;
        stop();
        if (faulted && listener != null) {
            try { nsd.unregisterService(listener); } catch (RuntimeException ignored) { }
        }
    }
}
