package io.pairdrop.discovery.preview;

import org.junit.Test;
import java.net.URI;
import static org.junit.Assert.*;

public class ServerProfileTest {
    @Test public void officialServerUsesIndependentBundledOrigin(){
        ServerProfile official=ServerProfile.parse("https://pairdrop.net/",false);
        assertNotNull(official);
        assertEquals(ServerProfile.OFFICIAL,official.serverOrigin);
        assertEquals("pairdrop.net",official.authority);
        assertTrue(official.clientOrigin.matches("https://pd-[0-9a-f]{40}\\.appassets\\.androidplatform\\.net"));
        assertTrue(official.owns(URI.create(official.clientOrigin+"/index.html")));
        assertFalse(official.owns(URI.create(official.serverOrigin+"/index.html")));
        assertEquals(official.clientOrigin,ServerProfile.parse("https://PAIRdrop.net:443",false).clientOrigin);
        assertNotEquals(official.clientOrigin,ServerProfile.parse("https://pairdrop.example.org",false).clientOrigin);
        assertNotEquals(official.clientOrigin,ServerProfile.parse("https://pairdrop.net:8443",false).clientOrigin);
        assertNull(ServerProfile.parse(ServerProfile.OFFICIAL,true));
    }
    @Test public void rejectsUnsafeServerOrigins(){
        for(String value:new String[]{"http://pairdrop.net","https://user@pairdrop.net","https://pairdrop.net/other",
            "https://pairdrop.net/?token=x","https://pairdrop.net/#x","https://appassets.androidplatform.net",
            "https://pd-abc.appassets.androidplatform.net","https://pairdrop.net:0","https://pairdrop.net:65536","https://pairdrop.net."}){
            assertNull(value,ServerProfile.parse(value,false));
        }
    }
    @Test public void localAssetPathsCannotTraverseOrLoadRemoteDocuments(){
        assertEquals("index.html",ServerProfile.assetPath("/"));
        assertEquals("scripts/discovery/dropbond.js",ServerProfile.assetPath("/scripts/discovery/dropbond.js"));
        for(String path:new String[]{"//example.org/a","/../server/index.js","/scripts/./a.js","/%2e%2e/a","/a%2fb","/a\\b","/a//b","/a/"}){
            assertNull(path,ServerProfile.assetPath(path));
        }
    }
    @Test public void javascriptModulesHaveCorrectMimeType(){
        assertEquals("application/javascript",BundledClient.mime("scripts/discovery/dropbond.js"));
        assertEquals("application/json",BundledClient.mime("lang/fr.json"));
        assertEquals("font/ttf",BundledClient.mime("fonts/OpenSans.ttf"));
    }
}
