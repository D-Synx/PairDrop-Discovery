package io.pairdrop.discovery.preview;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.function.IntConsumer;

/** Local, explicitly authorized 30-second presence-test endpoint.
 * Only returns a constant protocol banner to local-subnet callers.
 * No incoming commands, personal data, forwarding or application session.
 */
final class WifiProbeEndpoint implements AutoCloseable {
    private static final byte[] BANNER = "PDISC-PRESENCE/1\n".getBytes(StandardCharsets.US_ASCII);
    private final Inet4Address address;
    private final int prefix;
    private final long deadline = SystemClock.elapsedRealtime() + 30000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile ServerSocket listener;
    private volatile boolean closed;

    WifiProbeEndpoint(Inet4Address address, int prefix) {
        if (address == null || !address.isSiteLocalAddress() || prefix < 8 || prefix > 30) {
            throw new IllegalArgumentException("Private Wi-Fi IPv4 subnet required");
        }
        this.address=address;
        this.prefix=prefix;
    }

    static boolean sameSubnet(InetAddress first, InetAddress second, int prefix) {
        if (!(first instanceof Inet4Address) || !(second instanceof Inet4Address) || prefix < 8 || prefix > 30) return false;
        byte[] a=first.getAddress(), b=second.getAddress();
        for(int i=0;i<4;i++) {
            int bits=Math.max(0,Math.min(8,prefix-8*i));
            int mask=bits==0?0:(255<<(8-bits))&255;
            if (((a[i]^b[i])&mask)!=0) return false;
        }
        return true;
    }

    void start(IntConsumer ready, Runnable finished) {
        Thread worker=new Thread(()->{
            try(ServerSocket server=new ServerSocket()) {
                listener=server;
                if(closed)return;
                server.setReuseAddress(false);
                server.bind(new InetSocketAddress(address,0),4);
                server.setSoTimeout(500);
                int port=server.getLocalPort();
                main.post(()->{if(!closed && SystemClock.elapsedRealtime()<deadline)ready.accept(port);});
                int remaining=32;
                while(!closed && SystemClock.elapsedRealtime()<deadline && remaining>0) {
                    try(Socket client=server.accept()) {
                        remaining--;
                        if(!closed && SystemClock.elapsedRealtime()<deadline && sameSubnet(address,client.getInetAddress(),prefix)) {
                            client.getOutputStream().write(BANNER);
                        }
                    } catch(SocketTimeoutException ignored) {}
                }
            } catch(IOException|RuntimeException ignored) {
                // Refuse the presence session rather than logging network details.
            } finally {
                closed=true;
                listener=null;
                main.post(finished);
            }
        },"Discovery-presence-probe");
        worker.setDaemon(true);
        worker.start();
    }

    @Override public void close() {
        closed=true;
        ServerSocket server=listener;
        if(server!=null)try{server.close();}catch(IOException ignored){}
    }
}
