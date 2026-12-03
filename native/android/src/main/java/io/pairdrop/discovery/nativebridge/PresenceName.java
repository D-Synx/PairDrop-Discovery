package io.pairdrop.discovery.nativebridge;

import java.security.SecureRandom;
import java.util.regex.Pattern;

/** Only the dedicated Discovery service namespace is accepted. */
final class PresenceName {
    static final String TYPE = "_pdropdisc._tcp.";
    private static final Pattern NAME = Pattern.compile("pdrop-[0-9a-f]{32}");
    private static final char[] HEX = "0123456789abcdef".toCharArray();
    private PresenceName() {}

    static String create(SecureRandom random) {
        byte[] bytes = new byte[16];
        random.nextBytes(bytes);
        char[] chars = new char[32];
        for (int i = 0; i < bytes.length; i++) {
            int b = bytes[i] & 255;
            chars[2*i] = HEX[b >>> 4];
            chars[2*i+1] = HEX[b & 15];
        }
        return "pdrop-" + new String(chars);
    }

    static boolean validType(String value) {
        return TYPE.equalsIgnoreCase(value) || "_pdropdisc._tcp".equalsIgnoreCase(value);
    }

    static String token(String name) {
        return name != null && NAME.matcher(name).matches() ? name.substring(6) : null;
    }

    static boolean validPort(int port) { return port > 0 && port <= 65535; }
}
