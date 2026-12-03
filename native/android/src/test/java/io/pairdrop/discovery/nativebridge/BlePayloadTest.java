package io.pairdrop.discovery.nativebridge;
import org.junit.Test;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Collections;
import java.util.UUID;
import static org.junit.Assert.*;

public class BlePayloadTest {
    private final UUID token=UUID.fromString("00112233-4455-6677-8899-aabbccddeeff");
    @Test public void decodesOnlyCompleteNamespaceAndToken() {
        assertEquals("00112233445566778899aabbccddeeff",BlePayload.decode(Arrays.asList(BlePayload.SERVICE,token)));
        assertEquals("00112233445566778899aabbccddeeff",BlePayload.decode(Arrays.asList(token,BlePayload.SERVICE)));
    }
    @Test public void rejectsIncompleteOrForeignPackets() {
        assertNull(BlePayload.decode(null));
        assertNull(BlePayload.decode(Collections.singletonList(BlePayload.SERVICE)));
        assertNull(BlePayload.decode(Arrays.asList(token,token)));
        assertNull(BlePayload.decode(Arrays.asList(BlePayload.SERVICE,BlePayload.SERVICE)));
        assertNull(BlePayload.decode(Arrays.asList(BlePayload.SERVICE,token,UUID.randomUUID())));
        assertNull(BlePayload.decode(Arrays.asList(BlePayload.SERVICE,null)));
    }
    @Test public void generatesIndependent128BitTokens() {
        SecureRandom random=new SecureRandom();
        java.util.Set<UUID> seen=new java.util.HashSet<>();
        for(int i=0;i<128;i++) {
            UUID next=BlePayload.fresh(random);
            assertNotEquals(BlePayload.SERVICE,next);
            assertTrue(seen.add(next));
            assertEquals(32,BlePayload.token(next).length());
        }
    }
}
