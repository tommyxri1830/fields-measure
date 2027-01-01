package gr.stremma.app;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

/** Κέλυφος: δείχνει τα αρχεία των assets μέσα από https διεύθυνση (απαιτείται για το GPS) και δίνει αρχεία και κοινοποίηση. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int LOC = 1, PICK = 2, SAVE = 3;
    private WebView web;
    private GeolocationPermissions.Callback geoCb;
    private String geoOrigin, pending;
    private ValueCallback<Uri[]> fileCb;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b != null) pending = b.getString("pending");
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return HOST.equals(r.getUrl().getHost()) ? asset(r.getUrl().getPath()) : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (HOST.equals(Uri.parse(url).getHost())) return false;
                open(url);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (granted()) { cb.invoke(origin, true, false); return; }
                geoOrigin = origin; geoCb = cb;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOC);
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, PICK); } catch (ActivityNotFoundException e) { fileCb = null; return false; }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private boolean granted() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private WebResourceResponse asset(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1);
        String mime = "html".equals(ext) ? "text/html" : "js".equals(ext) ? "text/javascript" : "css".equals(ext) ? "text/css"
            : "png".equals(ext) ? "image/png" : "webmanifest".equals(ext) ? "application/manifest+json" : "text/plain";
        try { return new WebResourceResponse(mime, "image/png".equals(mime) ? null : "utf-8", getAssets().open("www" + path)); }
        catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0])); }
    }

    private void open(String url) {
        Uri u = Uri.parse(url);
        if (!"https".equals(u.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { say("Δεν βρέθηκε εφαρμογή για το άνοιγμα."); }
    }

    private void say(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code == LOC && geoCb != null) {
            boolean any = granted() || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (any && !granted()) say("Για σωστή μέτρηση διάλεξε «Ακριβής» τοποθεσία στις άδειες της εφαρμογής.");
            geoCb.invoke(geoOrigin, any, false);
            geoCb = null;
        }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == PICK && fileCb != null) {
            fileCb.onReceiveValue(u == null ? null : new Uri[]{u});
            fileCb = null;
        } else if (code == SAVE) {
            if (u != null && pending != null) {
                try (OutputStream o = getContentResolver().openOutputStream(u)) {
                    o.write(pending.getBytes(StandardCharsets.UTF_8));
                    say("Το αρχείο αποθηκεύτηκε.");
                } catch (Exception e) { say("Το αρχείο δεν αποθηκεύτηκε."); }
            }
            pending = null;
        }
    }

    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        if (pending != null && pending.length() < 200000) b.putString("pending", pending);
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.onBack?onBack():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    /** Καλείται από το app.js (window.Android). */
    private class Bridge {
        @JavascriptInterface public void keepOn(final boolean on) {
            runOnUiThread(new Runnable() { public void run() {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } });
        }
        @JavascriptInterface public void openUrl(final String url) { runOnUiThread(new Runnable() { public void run() { open(url); } }); }
        @JavascriptInterface public void shareText(String t) { send(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t)); }
        @JavascriptInterface public void shareFile(String name, String mime, String text) {
            File f = new File(ShareProvider.dir(MainActivity.this), new File(name).getName());
            try (OutputStream o = new FileOutputStream(f)) { o.write(text.getBytes(StandardCharsets.UTF_8)); }
            catch (IOException e) { runOnUiThread(new Runnable() { public void run() { say("Το αρχείο δεν δημιουργήθηκε."); } }); return; }
            Uri u = new Uri.Builder().scheme("content").authority("gr.stremma.app.share").appendPath(f.getName()).build();
            Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri(f.getName(), u));
            send(i);
        }
        @JavascriptInterface public void saveFile(final String name, final String mime, final String text) {
            runOnUiThread(new Runnable() { public void run() {
                pending = text;
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE, name), SAVE); }
                catch (ActivityNotFoundException e) { pending = null; say("Δεν βρέθηκε εφαρμογή αρχείων."); }
            } });
        }
        private void send(final Intent i) { runOnUiThread(new Runnable() { public void run() { startActivity(Intent.createChooser(i, "Κοινοποίηση")); } }); }
    }
}
