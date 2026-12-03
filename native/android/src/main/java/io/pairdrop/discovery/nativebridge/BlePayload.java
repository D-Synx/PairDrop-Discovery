package io.pairdrop.discovery.nativebridge;

import java.security.SecureRandom;
import java.util.List;
import java.util.UUID;

/** A private experimental service namespace, not a GATT service or an identity. */
final class BlePayload {
    static final UUID SERVICE = UUID.fromString("6b2f3c91-0a77-4cc1-9e45-24f78c84d201");
    private BlePayload() {}

    static UUID fresh(SecureRandom random) {
        UUID value;
        do { value = new UUID(random.nextLong(), random.nextLong()); }
        while (SERVICE.equals(value));
        return value;
    }

    static String token(UUID value) {
        return value == null ? null : value.toString().replace("-", "");
    }

    // Fixed service UUID in the advertisement, random UUID in the scan response.
    // Incomplete or ambiguous packets are ignored; never infer a device identity.
    static String decode(List<UUID> uuids) {
        if (uuids == null || uuids.size() != 2 || !uuids.contains(SERVICE)) return null;
        UUID other = SERVICE.equals(uuids.get(0)) ? uuids.get(1) : uuids.get(0);
        return other == null || SERVICE.equals(other) ? null : token(other);
    }
}
