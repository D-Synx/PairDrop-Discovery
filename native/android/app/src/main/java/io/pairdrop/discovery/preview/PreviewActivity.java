package io.pairdrop.discovery.preview;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.webkit.ValueCallback;
import android.webkit.WebResourceResponse;
import android.widget.CheckBox;
import android.widget.ScrollView;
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

/** APK-owned Discovery UI using the standard PairDrop signaling protocol.
 * No native bridge is exposed to a selected server's remote web documents.
 */
public final class PreviewActivity extends Activity {
    private LinearLayout root;
    private WebView web;
    private DiscoveryHost host;
    private String origin;
    private ServerProfile profile;
    private ValueCallback<Uri[]> fileSelection;
    private static final int FILE_PICKER=43;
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
    private boolean sameOrigin(Uri uri) {
        try{return uri!=null&&profile!=null&&profile.owns(URI.create(uri.toString()));}
        catch(RuntimeException e){return false;}
    }
    private void choose(ServerProfile selected) {
        if(selected==null){note("Enter an HTTPS origin without a path.","Indiquez une origine HTTPS sans chemin.");return;}
        profile=selected;origin=selected.clientOrigin;openPage();
    }
    private void showSetup() {
        disposeHost();createRoot();
        ScrollView scroll=new ScrollView(this);
        LinearLayout form=new LinearLayout(this);form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(16),dp(12),dp(16),dp(16));scroll.addView(form);
        root.addView(scroll,new LinearLayout.LayoutParams(-1,-1));
        TextView heading=new TextView(this);heading.setText("PairDrop Discovery · 0.5 Preview");
        heading.setTextSize(24);heading.setTextColor(Color.BLACK);form.addView(heading);
        TextView help=new TextView(this);help.setTextColor(Color.BLACK);help.setPadding(0,dp(8),0,dp(8));
        help.setText(tr("Choose your signaling server. Discovery's interface is bundled in this APK. Your contacts and identity are stored separately for each server.",
            "Choisissez votre serveur de signalisation. L’interface Discovery est embarquée dans cet APK. Vos contacts et votre identité sont isolés pour chaque serveur."));
        form.addView(help);
        form.addView(button(tr("PairDrop Origin · Official server\nhttps://pairdrop.net","PairDrop Origin · Serveur officiel\nhttps://pairdrop.net"),
            ()->choose(ServerProfile.parse(ServerProfile.OFFICIAL,false))));
        TextView standard=new TextView(this);standard.setTextColor(Color.BLACK);
        standard.setText(tr("Recommended: standard PairDrop protocol. Works with compatible original PairDrop clients.","Recommandé : protocole PairDrop standard, compatible avec les clients PairDrop d’origine compatibles."));
        form.addView(standard);
        TextView customHeading=new TextView(this);customHeading.setTextColor(Color.BLACK);
        customHeading.setText(tr("Other server (self-hosted or dedicated)","Autre serveur (auto-hébergé ou dédié)"));customHeading.setPadding(0,dp(18),0,0);form.addView(customHeading);
        EditText url=new EditText(this);url.setSingleLine(true);url.setHint("https://pairdrop.example.org");
        url.setContentDescription(tr("HTTPS signaling server origin","Origine HTTPS du serveur de signalisation"));url.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_URI);
        form.addView(url,new LinearLayout.LayoutParams(-1,-2));
        CheckBox dedicated=new CheckBox(this);
        dedicated.setText(tr("PairDrop Discovery dedicated server (standard protocol for now)","Serveur dédié PairDrop Discovery (protocole standard pour le moment)"));
        form.addView(dedicated);
        form.addView(button(tr("Connect to this server","Se connecter à ce serveur"),
            ()->choose(ServerProfile.parse(url.getText().toString(),dedicated.isChecked()))));
        TextView future=new TextView(this);future.setTextColor(Color.BLACK);future.setPadding(0,dp(8),0,0);
        future.setText(tr("Dedicated server optimizations are planned. Until negotiated support exists, both modes use the standard protocol. No hidden server switching.",
            "Les optimisations du serveur dédié sont prévues. En attendant une prise en charge négociée, les deux modes utilisent le protocole standard. Aucun changement de serveur silencieux."));
        form.addView(future);
    }
    private void openPage() {
        createRoot(); pageReady=false;
        TextView serverName=new TextView(this);serverName.setTextColor(Color.BLACK);serverName.setTextSize(12);
        serverName.setPadding(dp(8),dp(4),dp(8),dp(4));
        serverName.setText((profile.dedicated?"PairDrop Discovery · ":"PairDrop Origin · ")+profile.serverOrigin);
        root.addView(serverName);
        final BundledClient bundled=new BundledClient(getAssets(),profile);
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
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
                if(view!=web||!pageReady||!resumed){callback.onReceiveValue(null);return true;}
                cancelFileSelection();
                fileSelection=callback;
                Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
                try{startActivityForResult(intent,FILE_PICKER);}
                catch(RuntimeException e){cancelFileSelection();note("File picker unavailable.","Sélecteur de fichiers indisponible.");}
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
                return bundled.intercept(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                return !sameOrigin(request.getUrl());
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                if(v!=web)return;
                pageReady=false;pageFailed=false;
                cancelFileSelection();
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
    private void cancelFileSelection(){
        ValueCallback<Uri[]> old=fileSelection;fileSelection=null;
        if(old!=null)old.onReceiveValue(null);
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data){
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=FILE_PICKER||fileSelection==null)return;
        ValueCallback<Uri[]> callback=fileSelection;fileSelection=null;
        Uri[] result=WebChromeClient.FileChooserParams.parseResult(resultCode,data);
        if(result!=null){
            ArrayList<Uri> content=new ArrayList<>();
            for(Uri uri:result)if(uri!=null&&"content".equals(uri.getScheme())&&content.size()<128)content.add(uri);
            result=content.isEmpty()?null:content.toArray(new Uri[0]);
        }
        callback.onReceiveValue(result);
    }
    private void disposeHost(){
        cancelFileSelection();
        pageReady=false;
        stopWifiProbe();
        if(host!=null){host.close();host=null;}
        if(web!=null){web.stopLoading();web.destroy();web=null;}
    }
    @Override public void onDestroy(){disposeHost();super.onDestroy();}
}
