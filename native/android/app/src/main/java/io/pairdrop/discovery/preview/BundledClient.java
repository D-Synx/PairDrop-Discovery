package io.pairdrop.discovery.preview;

import android.content.res.AssetManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Synthetic HTTPS origin: only APK-owned assets and a local config response.
 * Never fetch remote HTML/JS into this privileged origin. WebRTC signaling
 * connects directly to the chosen WSS server using the upstream client.
 */
final class BundledClient {
    private final AssetManager assets;
    private final ServerProfile profile;
    private final byte[] config;

    BundledClient(AssetManager assets,ServerProfile profile) {
        this.assets=assets;this.profile=profile;
        try {
            JSONObject buttons=new JSONObject();
            for(String name:new String[]{"donation","twitter","mastodon","bluesky","custom","privacypolicy"}) {
                buttons.put(name+"_button",new JSONObject());
            }
            config=new JSONObject().put("signalingServer",profile.authority+"/")
                .put("buttons",buttons).put("publicShareOrigin",profile.serverOrigin)
                .toString().getBytes(StandardCharsets.UTF_8);
        }catch(Exception e){throw new IllegalStateException("Local config unavailable",e);}
    }

    WebResourceResponse intercept(WebResourceRequest request) {
        try {
            URI url=URI.create(request.getUrl().toString());
            if(!profile.owns(url)||!"GET".equals(request.getMethod()))return error(403,"Forbidden");
            String path=ServerProfile.assetPath(url.getRawPath());
            if(path==null)return error(404,"Not Found");
            if("config".equals(path))return response("application/json","UTF-8",new ByteArrayInputStream(config),false);
            InputStream data=assets.open("pairdrop/"+path,AssetManager.ACCESS_STREAMING);
            String mime=mime(path);
            String encoding=mime.startsWith("text/")||mime.equals("application/javascript")||
                mime.equals("application/json")||mime.equals("application/manifest+json")||mime.equals("image/svg+xml")?"UTF-8":null;
            return response(mime,encoding,data,path.equals("index.html"));
        }catch(Exception e){return error(404,"Not Found");}
    }

    private WebResourceResponse response(String mime,String encoding,InputStream data,boolean document){
        Map<String,String> headers=new LinkedHashMap<>();
        headers.put("Cache-Control","no-store");
        headers.put("X-Content-Type-Options","nosniff");
        if(document)headers.put("Content-Security-Policy",
            "default-src 'self' blob: data:; script-src 'self' blob: 'wasm-unsafe-eval'; "+
            "style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "+
            "font-src 'self'; worker-src 'self' blob:; media-src 'self' blob: data:; "+
            "connect-src 'self' wss://"+profile.authority+" blob: data:; "+
            "object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'");
        return new WebResourceResponse(mime,encoding,200,"OK",headers,data);
    }

    private static WebResourceResponse error(int code,String reason){
        return new WebResourceResponse("text/plain","UTF-8",code,reason,
            Map.of("Cache-Control","no-store"),new ByteArrayInputStream(reason.getBytes(StandardCharsets.UTF_8)));
    }

    static String mime(String path){
        String p=path.toLowerCase(Locale.ROOT);
        if(p.endsWith(".html"))return "text/html";
        if(p.endsWith(".js")||p.endsWith(".mjs"))return "application/javascript";
        if(p.endsWith(".css"))return "text/css";
        if(p.endsWith(".json"))return "application/json";
        if(p.endsWith(".webmanifest"))return "application/manifest+json";
        if(p.endsWith(".svg"))return "image/svg+xml";
        if(p.endsWith(".png"))return "image/png";
        if(p.endsWith(".jpg")||p.endsWith(".jpeg"))return "image/jpeg";
        if(p.endsWith(".webp"))return "image/webp";
        if(p.endsWith(".ico"))return "image/x-icon";
        if(p.endsWith(".ttf"))return "font/ttf";
        if(p.endsWith(".woff2"))return "font/woff2";
        if(p.endsWith(".woff"))return "font/woff";
        if(p.endsWith(".mp3"))return "audio/mpeg";
        if(p.endsWith(".ogg"))return "audio/ogg";
        if(p.endsWith(".wasm"))return "application/wasm";
        return "application/octet-stream";
    }
}
