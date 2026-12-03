package io.pairdrop.discovery.nativebridge;

import org.junit.Test;
import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import static org.junit.Assert.*;

public class PresenceNameTest {
    @Test public void encodesAllSixteenBytesWithoutMetadata() {
        SecureRandom fixed = new SecureRandom() {
            @Override public void nextBytes(byte[] bytes) {
                assertEquals(16, bytes.length);
                for (int i=0;i<bytes.length;i++) bytes[i]=(byte)(i*17);
            }
        };
        String name=PresenceName.create(fixed);
        assertEquals("pdrop-00112233445566778899aabbccddeeff",name);
        assertEquals("00112233445566778899aabbccddeeff",PresenceName.token(name));
    }
    @Test public void freshRandomNamesMatchStrictNamespace() {
        Set<String> seen=new HashSet<>();
        SecureRandom random=new SecureRandom();
        for(int i=0;i<128;i++) {
            String name=PresenceName.create(random);
            assertNotNull(PresenceName.token(name));
            assertTrue(seen.add(name));
        }
    }
    @Test public void refusesMalformedOrRenamedServices() {
        for(String name:new String[]{null,"pdrop-","Alice","pdrop-00112233445566778899AABBCCDDEEFF",
            "pdrop-00112233445566778899aabbccddeeff (2)","pdrop-00112233445566778899aabbccddeeff\n"}) {
            assertNull(PresenceName.token(name));
        }
    }
    @Test public void recognizesOnlyDiscoveryType() {
        assertTrue(PresenceName.validType("_pdropdisc._tcp."));
        assertTrue(PresenceName.validType("_PDROPDISC._TCP"));
        assertFalse(PresenceName.validType("_http._tcp."));
        assertFalse(PresenceName.validType("_pdropdisc._udp."));
        assertFalse(PresenceName.validType(null));
    }
    @Test public void endpointPortMustBeValid() {
        assertFalse(PresenceName.validPort(0));
        assertFalse(PresenceName.validPort(-1));
        assertFalse(PresenceName.validPort(65536));
        assertTrue(PresenceName.validPort(1));
        assertTrue(PresenceName.validPort(65535));
    }
}
