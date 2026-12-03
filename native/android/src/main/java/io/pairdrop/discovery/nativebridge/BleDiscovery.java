package io.pairdrop.discovery.nativebridge;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.os.SystemClock;
import org.json.JSONArray;
import org.json.JSONObject;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BooleanSupplier;

/** Foreground-only BLE discovery, independent of Wi-Fi and Classic. Main-thread API.
 * No GATT connection, device address, device name, location or identity lookup.
 * The native Activity must grant consent and revoke on pause/navigation/Ghost.
 */
final class BleDiscovery implements AutoCloseable {
    private static final long LEASE = 12000, MAX_SCAN = 120000, TTL = 10000;
    private static final int CAP = 128, MAX_SELF = 16, MAX_ADVERTISE_MS = 30000;
    private static final long SELF_TTL = 60000;
    private final Context context;
    private final BooleanSupplier pagePolicy;
    private final BluetoothManager manager;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Observation> seen = new LinkedHashMap<>();
    private final Map<String, Long> self = new LinkedHashMap<>();
    private boolean closed, consent, scanFault, advertiseFault;
    private String run;
    private long deadline, hardDeadline;
    private BluetoothLeScanner scanner;
    private ScanCallback scanCallback;
    private BluetoothLeAdvertiser advertiser;
    private AdvertiseCallback adCallback;
    private boolean adStopping, adStarted;
    private String ownToken;
    private long adDeadline;

    private static final class Observation {
        final int rssi; final long expires;
        Observation(int rssi, long expires) { this.rssi = rssi; this.expires = expires; }
    }

    BleDiscovery(Context context, BooleanSupplier pagePolicy) {
        this.context = context;
        this.pagePolicy = pagePolicy;
        manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
    }

    private boolean granted(String permission) {
        return context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }
    private boolean supported() {
        return manager != null && context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE);
    }
    private boolean scanPermission() {
        return granted(Manifest.permission.BLUETOOTH_SCAN) && granted(Manifest.permission.BLUETOOTH_CONNECT);
    }
    private boolean advertisePermission() {
        return granted(Manifest.permission.BLUETOOTH_ADVERTISE) && granted(Manifest.permission.BLUETOOTH_CONNECT);
    }
    private BluetoothAdapter activeAdapter() {
        try {
            BluetoothAdapter adapter = supported() && granted(Manifest.permission.BLUETOOTH_CONNECT) ? manager.getAdapter() : null;
            return adapter != null && adapter.isEnabled() ? adapter : null;
        } catch (RuntimeException e) { return null; }
    }
    void consent(boolean value) {
        consent = value && !closed && !scanFault && pagePolicy.getAsBoolean();
        if (!consent) stopScan();
    }
    private String scanState() { return scanFault ? "faulted" : scanCallback != null ? "running" : "idle"; }
    String presenceState() { return advertiseFault ? "faulted" : adCallback == null ? "idle" : adStopping ? "stopping" : adStarted ? "running" : "starting"; }
    private boolean scanAllowed() {
        long now = SystemClock.elapsedRealtime();
        return !closed && !scanFault && consent && pagePolicy.getAsBoolean() && scanPermission() && activeAdapter() != null &&
            now < deadline && now < hardDeadline;
    }
    private void prune() {
        long now = SystemClock.elapsedRealtime();
        Iterator<Map.Entry<String,Observation>> it = seen.entrySet().iterator();
        while (it.hasNext()) if (it.next().getValue().expires <= now) it.remove();
        Iterator<Map.Entry<String,Long>> own = self.entrySet().iterator();
        while (own.hasNext()) if (own.next().getValue() <= now) own.remove();
    }
    private final Runnable scanWatchdog = new Runnable() {
        @Override public void run() {
            if (scanCallback == null) return;
            if (!scanAllowed()) stopScan();
            if (scanCallback != null && !scanFault) handler.postDelayed(this, 1000);
        }
    };
    private final Runnable adWatchdog = new Runnable() {
        @Override public void run() {
            if (adCallback == null) return;
            if (!adAllowed()) stopPresence();
            if (adCallback != null && !advertiseFault && !adStopping) handler.postDelayed(this, 1000);
        }
    };

    JSONObject handle(String op, String requested) throws Exception {
        if ("status".equals(op)) {
            return new JSONObject().put("platform","android").put("wifi",false)
                .put("ble",supported()).put("permission",scanPermission()).put("consent",consent && !scanFault && pagePolicy.getAsBoolean())
                .put("radioEnabled",activeAdapter()!=null).put("state",scanState());
        }
        switch (op) {
            case "start":
                return startScan(requested) ? result(false) : null;
            case "poll":
                if (!requested.equals(run)) return null;
                if (!scanAllowed()) stopScan();
                else deadline = Math.min(SystemClock.elapsedRealtime()+LEASE, hardDeadline);
                return result(scanCallback != null && scanAllowed());
            case "stop":
                if (run != null && !requested.equals(run)) return null;
                stopScan();
                return result(false);
            default: return null;
        }
    }

    private JSONObject result(boolean include) throws Exception {
        JSONArray values = new JSONArray();
        if (include) {
            prune();
            for (Map.Entry<String,Observation> entry : seen.entrySet()) {
                values.put(new JSONObject().put("token",entry.getKey()).put("rssiDbm",entry.getValue().rssi));
            }
        }
        return new JSONObject().put("state",scanState()).put("observations",values);
    }

    private boolean startScan(String requested) {
        if (closed || scanFault || scanCallback != null || !consent || !pagePolicy.getAsBoolean() || !scanPermission()) return false;
        BluetoothAdapter adapter = activeAdapter();
        if (adapter == null) return false;
        try { scanner = adapter.getBluetoothLeScanner(); } catch (RuntimeException e) { return false; }
        if (scanner == null) return false;
        run = requested;
        long now = SystemClock.elapsedRealtime();
        deadline = now + LEASE; hardDeadline = now + MAX_SCAN;
        seen.clear();
        final ScanCallback next = new ScanCallback() {
            @Override public void onScanResult(int callbackType, ScanResult result) {
                if (scanCallback != this || !scanAllowed() || result == null) return;
                ScanRecord record = result.getScanRecord();
                if (record == null) return;
                List<ParcelUuid> ids = record.getServiceUuids();
                if (ids == null || ids.size() != 2) return;
                List<UUID> values = new ArrayList<>(2);
                for (ParcelUuid id : ids) values.add(id == null ? null : id.getUuid());
                String token = BlePayload.decode(values);
                if (token == null) return;
                prune();
                if (token.equals(ownToken) || self.containsKey(token)) return;
                int rssi = result.getRssi();
                if (rssi < -127 || rssi > 0) return;
                if (seen.size() < CAP || seen.containsKey(token)) {
                    seen.put(token, new Observation(rssi, SystemClock.elapsedRealtime()+TTL));
                }
            }
            @Override public void onScanFailed(int code) {
                if (scanCallback == this) {
                    consent = false;
                    stopScan();
                }
            }
        };
        scanCallback = next;
        try {
            ScanFilter filter = new ScanFilter.Builder().setServiceUuid(new ParcelUuid(BlePayload.SERVICE)).build();
            ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_POWER)
                .setReportDelay(0).build();
            scanner.startScan(Collections.singletonList(filter), settings, next);
            handler.postDelayed(scanWatchdog, 1000);
            return true;
        } catch (RuntimeException e) {
            stopScan();
            return false;
        }
    }

    private void stopScan() {
        consent = false;
        seen.clear();
        handler.removeCallbacks(scanWatchdog);
        if (scanCallback == null) return;
        try {
            scanner.stopScan(scanCallback);
            scanCallback = null; scanner = null; run = null;
        } catch (RuntimeException e) {
            // Permission may have been revoked. Do not expose data or restart until recovery.
            scanFault = true;
        }
    }

    private boolean adAllowed() {
        return !closed && !advertiseFault && !adStopping && pagePolicy.getAsBoolean() && advertisePermission() &&
            activeAdapter()!=null && SystemClock.elapsedRealtime() < adDeadline;
    }

    boolean startPresence(boolean explicitConsent) {
        prune();
        if (!explicitConsent || closed || advertiseFault || adCallback != null ||
            self.size() >= MAX_SELF || !pagePolicy.getAsBoolean() || !advertisePermission()) return false;
        BluetoothAdapter adapter = activeAdapter();
        if (adapter == null) return false;
        try { advertiser = adapter.getBluetoothLeAdvertiser(); } catch (RuntimeException e) { return false; }
        if (advertiser == null) return false;
        UUID token = BlePayload.fresh(random);
        ownToken = BlePayload.token(token);
        self.put(ownToken, SystemClock.elapsedRealtime()+SELF_TTL);
        adDeadline = SystemClock.elapsedRealtime()+MAX_ADVERTISE_MS;
        adStopping = false; adStarted = false;
        // Two separate legacy packets, each containing one 128-bit UUID.
        // No device name, TX power, manufacturer data or connectable service.
        AdvertiseData data = new AdvertiseData.Builder().addServiceUuid(new ParcelUuid(BlePayload.SERVICE)).build();
        AdvertiseData response = new AdvertiseData.Builder().addServiceUuid(new ParcelUuid(token)).build();
        AdvertiseSettings settings = new AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_POWER)
            .setConnectable(false).setTimeout(MAX_ADVERTISE_MS).build();
        final BluetoothLeAdvertiser active = advertiser;
        final AdvertiseCallback next = new AdvertiseCallback() {
            @Override public void onStartSuccess(AdvertiseSettings settingsInEffect) {
                if (adCallback != this) {
                    try { active.stopAdvertising(this); } catch (RuntimeException ignored) {}
                    return;
                }
                adStarted = true;
                if (!adAllowed()) stopPresence();
            }
            @Override public void onStartFailure(int code) {
                if (adCallback == this) finishPresence();
            }
        };
        adCallback = next;
        try {
            advertiser.startAdvertising(settings, data, response, next);
            handler.postDelayed(adWatchdog, 1000);
            handler.postDelayed(() -> {
                if (adCallback == next && !adStarted) {
                    advertiseFault = true;
                    stopPresence();
                }
            }, 5000);
            return true;
        } catch (RuntimeException e) {
            stopPresence();
            return false;
        }
    }

    void stopPresence() {
        handler.removeCallbacks(adWatchdog);
        if (adCallback == null) return;
        adStopping = true;
        try {
            advertiser.stopAdvertising(adCallback);
            // Keep the generation reserved until its start callback is resolved.
            if (adStarted) finishPresence();
        } catch (RuntimeException e) { advertiseFault = true; }
    }
    private void finishPresence() {
        handler.removeCallbacks(adWatchdog);
        if (ownToken != null) self.put(ownToken,SystemClock.elapsedRealtime()+SELF_TTL);
        ownToken = null; adCallback = null; advertiser = null;
        adStarted = false; adStopping = false;
    }
    @Override public void close() {
        closed = true;
        stopScan();
        stopPresence();
    }
}
