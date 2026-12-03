package io.pairdrop.discovery.preview;
import org.junit.Test;
import java.net.InetAddress;
import static org.junit.Assert.*;

public class WifiProbeEndpointTest {
    @Test public void restrictsToSamePrivateIpv4Subnet() throws Exception {
        assertTrue(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("192.168.3.2"),InetAddress.getByName("192.168.3.244"),24));
        assertFalse(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("192.168.3.2"),InetAddress.getByName("192.168.4.3"),24));
        assertTrue(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("10.0.2.1"),InetAddress.getByName("10.0.2.126"),25));
        assertFalse(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("10.0.2.1"),InetAddress.getByName("10.0.2.128"),25));
        assertFalse(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("10.0.2.1"),InetAddress.getByName("::1"),24));
        assertFalse(WifiProbeEndpoint.sameSubnet(InetAddress.getByName("10.0.2.1"),InetAddress.getByName("10.0.2.2"),0));
    }
}
