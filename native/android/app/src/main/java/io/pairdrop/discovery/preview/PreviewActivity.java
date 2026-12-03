package io.pairdrop.discovery.preview;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.net.Inet4Address;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import io.pairdrop.discovery.nativebridge.DiscoveryHost;
import java.net.URI;
import java.util.ArrayList;
import java.util.Locale;

/** Experimental host for a user-selected trusted HTTPS deployment of the 0.4 branch.
 * No baked-in public server, no account, no permission grant from JavaScript.
 */
public final class PreviewActivity extends Activity {
    private LinearLayout root;
    private WebView web;
    private DiscoveryHost host;
    private String origin;
    private boolean resumed, pageReady, pageFailed;
    private final Handler main = new Handler(Looper.getMainLooper());
    private WifiProbeEndpoint wifiProbe;
    private Network probeNetwork;
    private long probeDeadline;
    private final Runnable probeWatchdog = new Runnable() {
        @Override public void run() {
            if(wifiProbe==null)return;
            if(host==null || !resumed || !pageReady || !host.pagePolicyActive() || !hasWindowFocus() ||
               !probeNetwork.equals(activeWifi()) || SystemClock.elapsedRealtime()>=probeDeadline ||
               "faulted".equals(host.wifiPresenceState())) { stopWifiProbe(); return; }
            main.postDelayed(this,500);
        }
    };
    private boolean french;

    private String tr(String en,String fr) { return french ? fr : en; }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private void note(String en,String fr) { Toast.makeText(this,tr(en,fr),Toast.LENGTH_LONG).show(); }
    private Button button(String text,Runnable action) {
        Button b=new Button(this); b.setText(text); b.setMinHeight(dp(48)); b.setAllCaps(false);
        b.setOnClickListener(v -> action.run()); return b;
    }
    private void createRoot() {
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(245,245,250));
        root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(bars.left,bars.top,bars.right,Math.max(bars.bottom,insets.getInsets(WindowInsets.Type.ime()).bottom));
            return insets;
        });
        setContentView(root); root.requestApplyInsets();
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state); french="fr".equals(Locale.getDefault().getLanguage());
        showSetup();
    }
    private static String exactOrigin(String text) {
        try {
            URI u=URI.create(text.trim());
            if (!"https".equals(u.getScheme()) || u.getHost()==null || !u.getHost().matches("[A-Za-z0-9.-]+") ||
                u.getRawUserInfo()!=null || u.getRawQuery()!=null || u.getRawFragment()!=null ||
                (u.getRawPath()!=null && !u.getRawPath().isEmpty() && !"/".equals(u.getRawPath())) ||
                u.getPort()==0 || u.getPort()>65535) return null;
            return "https://"+u.getHost().toLowerCase(Locale.ROOT)+(u.getPort()==-1||u.getPort()==443?"":":"+u.getPort());
        } catch (RuntimeException e) { return null; }
    }
    private boolean sameOrigin(Uri uri) {
        if (uri==null || uri.getHost()==null || !"https".equals(uri.getScheme()) || uri.getUserInfo()!=null) return false;
        String candidate="https://"+uri.getHost().toLowerCase(Locale.ROOT)+(uri.getPort()==-1||uri.getPort()==443?"":":"+uri.getPort());
        return candidate.equals(origin);
    }
    private void showSetup() {
        disposeHost(); createRoot();
        TextView heading=new TextView(this); heading.setText("PairDrop Discovery · 0.4 Preview");
        heading.setTextSize(22); heading.setTextColor(Color.BLACK); heading.setPadding(dp(16),dp(16),dp(16),dp(8)); root.addView(heading);
        TextView help=new TextView(this); help.setTextColor(Color.BLACK); help.setPadding(dp(16),0,dp(16),dp(8));
        help.setText(tr("Enter the exact HTTPS origin of a trusted self-hosted Discovery 0.4 build. No public server is included. Only grant radio access to a deployment you control.",
            "Saisissez l’origine HTTPS exacte d’une version Discovery 0.4 auto-hébergée et de confiance. Aucun serveur public n’est fourni. N’autorisez les radios que pour un déploiement que vous contrôlez."));
        root.addView(help);
        EditText url=new EditText(this); url.setSingleLine(true); url.setHint("https://discovery.example.org");
        url.setContentDescription(tr("Trusted HTTPS origin","Origine HTTPS de confiance")); url.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);
        root.addView(url,new LinearLayout.LayoutParams(-1,-2));
        root.addView(button(tr("Open trusted server","Ouvrir le serveur de confiance"),()->{
            String selected=exactOrigin(url.getText().toString());
            if(selected==null){ note("Enter an HTTPS origin without a path.","Indiquez une origine HTTPS sans chemin.");return; }
            origin=selected; openPage();
        }));
    }
    private void openPage() {
        createRoot(); pageReady=false;
        HorizontalScrollView scroll=new HorizontalScrollView(this);
        LinearLayout bar=new LinearLayout(this);bar.setOrientation(LinearLayout.HORIZONTAL);scroll.addView(bar);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,-2));
        bar.addView(button(tr("Allow Wi-Fi scan","Autoriser scan Wi-Fi"),()->{
            if(!gate())return;
            host.setForegroundConsent(true);
            note("Wi-Fi scan consent granted. Start in the web radar.","Recherche Wi-Fi autorisée. Lancez-la dans le radar web.");
        }));
        bar.addView(button(tr("Allow BLE scan","Autoriser scan BLE"),()->{
            if(!gate()||!permissions(Manifest.permission.BLUETOOTH_SCAN,Manifest.permission.BLUETOOTH_CONNECT))return;
            host.setBleScanConsent(true);
            note("BLE scan consent granted. Start in the web radar.","Recherche BLE autorisée. Lancez-la dans le radar web.");
        }));
        bar.addView(button(tr("Announce Wi-Fi (30s)","Annonce Wi-Fi (30s)"),this::startWifiProbe));
        bar.addView(button(tr("Announce BLE (30s)","Annonce BLE (30s)"),()->{
            if(!gate()||!permissions(Manifest.permission.BLUETOOTH_ADVERTISE,Manifest.permission.BLUETOOTH_CONNECT))return;
            boolean requested=host.startBlePresence(true);
            if(requested)note("BLE announcement requested; hardware response pending.","Annonce BLE demandée ; réponse matérielle en attente.");
            else note("Announcement refused or unavailable.","Annonce refusée ou indisponible.");
        }));
        bar.addView(button(tr("Stop all radios","Arrêter les radios"),()->{
            stopWifiProbe();
            if(host!=null)host.revokeConsent();
            note("Native consent revoked.","Consentement natif révoqué.");
        }));
        bar.addView(button(tr("Change server","Changer de serveur"),this::showSetup));
        web=new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.getSettings().setSafeBrowsingEnabled(true);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                return !sameOrigin(request.getUrl());
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                if(v!=web)return;
                pageReady=false;pageFailed=false;
                stopWifiProbe();
                if(host!=null)host.setHostForeground(false);
                if(!sameOrigin(Uri.parse(url))){pageFailed=true;v.stopLoading();}
            }
            @Override public void onPageFinished(WebView v,String url){
                if(v!=web)return;
                pageReady=!pageFailed && sameOrigin(Uri.parse(url)) && sameOrigin(Uri.parse(v.getUrl()==null?"":v.getUrl()));
                if(host!=null)host.setHostForeground(resumed&&pageReady&&hasWindowFocus());
            }
            @Override public void onReceivedSslError(WebView v,android.webkit.SslErrorHandler handler,android.net.http.SslError error){
                handler.cancel();if(v!=web)return;pageFailed=true;pageReady=false;stopWifiProbe();if(host!=null)host.setHostForeground(false);
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest request,android.webkit.WebResourceError error){
                if(v==web&&request.isForMainFrame()){pageFailed=true;pageReady=false;stopWifiProbe();if(host!=null)host.setHostForeground(false);}
            }
        });
        try { host=new DiscoveryHost(web,origin); }
        catch(RuntimeException e){ note("Native bridge unavailable on this WebView.","Pont natif indisponible sur ce WebView."); showSetup(); return; }
        root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
        web.loadUrl(origin+"/");
    }
    private Network activeWifi() {
        try {
            ConnectivityManager cm=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
            if(cm==null)return null;
            Network network=cm.getActiveNetwork();
            NetworkCapabilities caps=cm.getNetworkCapabilities(network);
            return caps!=null&&caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)?network:null;
        }catch(RuntimeException e){return null;}
    }
    private void startWifiProbe() {
        if(!gate()||wifiProbe!=null)return;
        Network network=activeWifi();
        if(network==null){note("Private Wi-Fi required.","Un réseau Wi-Fi privé est nécessaire.");return;}
        try {
            ConnectivityManager cm=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
            LinkProperties properties=cm.getLinkProperties(network);
            if(properties==null)throw new IllegalStateException();
            LinkAddress local=null;
            for(LinkAddress entry:properties.getLinkAddresses()) {
                if(entry.getAddress() instanceof Inet4Address && entry.getAddress().isSiteLocalAddress() &&
                    entry.getPrefixLength()>=8 && entry.getPrefixLength()<=30){local=entry;break;}
            }
            if(local==null)throw new IllegalStateException();
            final WifiProbeEndpoint probe=new WifiProbeEndpoint((Inet4Address)local.getAddress(),local.getPrefixLength());
            wifiProbe=probe;probeNetwork=network;probeDeadline=SystemClock.elapsedRealtime()+30000;
            probe.start(port->{
                if(wifiProbe!=probe)return;
                if(!gate()||!network.equals(activeWifi())||!host.startWifiPresence(port,true,network)){
                    stopWifiProbe();note("Wi-Fi presence refused.","Annonce Wi-Fi refusée.");return;
                }
                note("Wi-Fi presence requested; registration pending.","Annonce Wi-Fi demandée ; inscription en attente.");
            },()->{if(wifiProbe==probe)stopWifiProbe();});
            main.postDelayed(probeWatchdog,500);
        }catch(RuntimeException e){stopWifiProbe();note("Private IPv4 Wi-Fi endpoint unavailable.","Service Wi-Fi IPv4 privé indisponible.");}
    }
    private void stopWifiProbe() {
        main.removeCallbacks(probeWatchdog);
        if(wifiProbe==null)return;
        WifiProbeEndpoint current=wifiProbe;wifiProbe=null;probeNetwork=null;
        if(host!=null)host.stopWifiPresence();
        current.close();
    }

    private boolean gate() {
        if(host!=null&&resumed&&pageReady&&hasWindowFocus()&&host.pagePolicyActive())return true;
        note("Open Discovery and Ghost Protection; enable paired conversations first.","Ouvrez Discovery et Ghost Protection ; activez d’abord les conversations appairées.");
        return false;
    }
    private boolean permissions(String... names) {
        ArrayList<String> missing=new ArrayList<>();
        for(String name:names)if(checkSelfPermission(name)!=PackageManager.PERMISSION_GRANTED)missing.add(name);
        if(missing.isEmpty())return true;
        requestPermissions(missing.toArray(new String[0]),42);
        // No automatic consent after a permission dialog.
        return false;
    }
    @Override public void onResume(){super.onResume();resumed=true;if(host!=null)host.setHostForeground(pageReady&&hasWindowFocus());}
    @Override public void onPause(){resumed=false;stopWifiProbe();if(host!=null)host.setHostForeground(false);super.onPause();}
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(!focused)stopWifiProbe();
        if(host!=null)host.setHostForeground(focused&&resumed&&pageReady);
    }
    private void disposeHost(){
        pageReady=false;
        stopWifiProbe();
        if(host!=null){host.close();host=null;}
        if(web!=null){web.stopLoading();web.destroy();web=null;}
    }
    @Override public void onDestroy(){disposeHost();super.onDestroy();}
}
