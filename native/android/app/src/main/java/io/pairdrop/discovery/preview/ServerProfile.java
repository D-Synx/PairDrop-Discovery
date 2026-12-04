package io.pairdrop.discovery.preview;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/** The selected HTTPS server is a signaling endpoint, never a source of executable UI. */
final class ServerProfile {
    static final String OFFICIAL = "https://pairdrop.net";
    private static final String LOCAL_SUFFIX = ".appassets.androidplatform.net";
    final String serverOrigin;
    final String clientOrigin;
    final String authority;
    final boolean dedicated;

    private ServerProfile(String origin, boolean dedicated) {
        this.serverOrigin=origin;
        this.authority=URI.create(origin).getRawAuthority();
        this.dedicated=dedicated;
        try {
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(origin.getBytes(StandardCharsets.UTF_8));
            StringBuilder id=new StringBuilder("pd-");
            for(int i=0;i<20;i++)id.append(String.format(Locale.ROOT,"%02x",digest[i]&255));
            clientOrigin="https://"+id+LOCAL_SUFFIX;
        }catch(Exception e){throw new IllegalStateException("Origin isolation unavailable",e);}
    }

    static ServerProfile parse(String input, boolean dedicated) {
        try {
            URI u=URI.create(input.trim());
            if(!"https".equals(u.getScheme())||u.getHost()==null||
                !u.getHost().matches("[A-Za-z0-9.-]+")||u.getRawUserInfo()!=null||
                u.getRawQuery()!=null||u.getRawFragment()!=null||
                (u.getRawPath()!=null&&!u.getRawPath().isEmpty()&&!"/".equals(u.getRawPath()))||
                u.getPort() < -1 || u.getPort()==0 || u.getPort()>65535)return null;
            String host=u.getHost().toLowerCase(Locale.ROOT);
            if(host.equals("appassets.androidplatform.net")||host.endsWith(LOCAL_SUFFIX)||host.endsWith("."))return null;
            String normalized="https://"+host+(u.getPort()==-1||u.getPort()==443?"":":"+u.getPort());
            if(OFFICIAL.equals(normalized)&&dedicated)return null;
            return new ServerProfile(normalized,dedicated);
        }catch(RuntimeException e){return null;}
    }

    boolean owns(URI uri) {
        return uri!=null&&"https".equals(uri.getScheme())&&uri.getRawUserInfo()==null&&
            clientOrigin.equals("https://"+uri.getRawAuthority());
    }

    static String assetPath(String encodedPath) {
        if(encodedPath==null)return null;
        if("/".equals(encodedPath))return "index.html";
        if(!encodedPath.startsWith("/")||!encodedPath.matches("/[A-Za-z0-9._/-]+")||encodedPath.endsWith("/"))return null;
        String path=encodedPath.substring(1);
        for(String segment:path.split("/",-1))if(segment.isEmpty()||segment.equals(".")||segment.equals(".."))return null;
        return path;
    }
}
