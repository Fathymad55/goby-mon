package com.eftekasat.gobymon;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends Activity {
    private static final String TAG = "GobyMon";
    private static final int REQ_FILE = 1001;
    private static final int REQ_TREE = 1002;
    private static final int REQ_FONT = 1003;
    private static final int FIXED_PORT = 8731;
    // WebChromeClient.FileChooserParams does not expose the directory mode constant; Chromium uses 3
    private static final int MODE_DIRECTORY = 3;
    private static final String UPDATE_META = "https://fathymad55.github.io/goby-mon/android.json";

    private WebView web;
    private AssetServer server;
    private SaveStore saver;
    private ValueCallback<Uri[]> fileCb;
    private int chooserMode = 0;
    private String versionName = "0";
    private volatile boolean downloading = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            versionName = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            Log.w(TAG, "version unknown: " + e);
        }
        saver = new SaveStore(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#14161f"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#14161f"));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 19) WebView.setWebContentsDebuggingEnabled(true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setJavaScriptCanOpenWindowsAutomatically(true);

        web.addJavascriptInterface(new Bridge(), "AndroidApp");

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                return openChooser(cb, p);
            }
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, "js " + m.message() + " @" + m.lineNumber());
                return true;
            }
            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                // the shell does not hold camera or microphone grants; deny instead of faking them
                Log.i(TAG, "permission request denied: " + java.util.Arrays.toString(r.getResources()));
                runOnUiThread(new Runnable() { public void run() { r.deny(); } });
            }
        });

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return handleUrl(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, String u) {
                return handleUrl(Uri.parse(u));
            }
            @Override
            public void onPageFinished(WebView v, String url) {
                inject();
            }
        });

        try {
            File cache = new File(getCacheDir(), "web-" + versionName);
            server = new AssetServer(getAssets(), "web", cache);
            int port = server.start(FIXED_PORT);
            Log.i(TAG, "serving on 127.0.0.1:" + port);
            web.loadUrl("http://127.0.0.1:" + port + "/index.html");
        } catch (Exception e) {
            Log.e(TAG, "asset server failed", e);
            web.loadData("<body style='background:#14161f;color:#e8eaf6;font:16px sans-serif;padding:24px;direction:rtl'>"
                    + "مش قادر يفتح ملفات التطبيق.<br><br>" + e + "</body>", "text/html; charset=utf-8", "utf-8");
        }

        if (Build.VERSION.SDK_INT < 29) {
            try {
                if (checkSelfPermission("android.permission.WRITE_EXTERNAL_STORAGE") != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{"android.permission.WRITE_EXTERNAL_STORAGE"}, 200);
                }
            } catch (Exception e) {
                Log.w(TAG, "storage permission: " + e);
            }
        }
    }

    @Override
    protected void onDestroy() {
        if (server != null) server.stop();
        if (web != null) {
            try { web.destroy(); } catch (Exception ignored) {}
        }
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private boolean handleUrl(Uri u) {
        String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
        String host = u.getHost() == null ? "" : u.getHost();
        if (sc.equals("http") || sc.equals("https")) {
            if (host.equals("127.0.0.1") || host.equals("localhost")) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception e) {
                Log.w(TAG, "open url: " + e);
            }
            return true;
        }
        if (sc.equals("mailto") || sc.equals("tel") || sc.equals("whatsapp") || sc.equals("intent") || sc.equals("sms")) {
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception e) {
                Log.w(TAG, "open " + sc + ": " + e);
            }
            return true;
        }
        return false;
    }

    private void inject() {
        try {
            String js = readAsset("inject/update.js").replace("__VER__", versionName);
            web.evaluateJavascript(js, null);
            checkUpdate();
        } catch (Exception e) {
            Log.w(TAG, "inject failed: " + e);
        }
    }

    private String readAsset(String p) throws IOException {
        InputStream in = getAssets().open(p);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        } finally {
            in.close();
        }
        return b.toString("UTF-8");
    }

    private boolean openChooser(ValueCallback<Uri[]> cb, WebChromeClient.FileChooserParams p) {
        if (fileCb != null) {
            fileCb.onReceiveValue(null);
            fileCb = null;
        }
        fileCb = cb;
        chooserMode = p.getMode();
        Intent i;
        if (chooserMode == MODE_DIRECTORY) {
            i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            try {
                startActivityForResult(i, REQ_TREE);
                return true;
            } catch (Exception e) {
                Log.w(TAG, "dir chooser: " + e);
                fileCb = null;
                return false;
            }
        }
        i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        String[] acc = p.getAcceptTypes();
        String type = "*/*";
        ArrayList<String> mimes = new ArrayList<String>();
        if (acc != null) {
            for (String a : acc) {
                if (a == null) continue;
                String t = a.trim();
                if (t.length() == 0) continue;
                if (t.startsWith(".")) {
                    type = "*/*";
                    continue;
                }
                if (t.contains("/")) mimes.add(t);
            }
        }
        if (mimes.size() == 1) type = mimes.get(0);
        i.setType(type);
        if (mimes.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
        if (chooserMode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try {
            startActivityForResult(i, REQ_FILE);
            return true;
        } catch (Exception e) {
            Log.w(TAG, "file chooser: " + e);
            fileCb = null;
            return false;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FONT) {
            if (res == RESULT_OK && data != null) loadFonts(pickUris(data));
            return;
        }
        if (req == REQ_FILE || req == REQ_TREE) {
            Uri[] out = null;
            if (res == RESULT_OK && data != null) {
                if (req == REQ_TREE && data.getData() != null) {
                    out = treeFiles(data.getData());
                } else {
                    out = pickUris(data);
                }
            }
            if (fileCb != null) {
                fileCb.onReceiveValue(out);
                fileCb = null;
            }
            return;
        }
        super.onActivityResult(req, res, data);
    }

    private Uri[] pickUris(Intent data) {
        if (data.getClipData() != null) {
            int n = data.getClipData().getItemCount();
            Uri[] out = new Uri[n];
            for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
            return out;
        }
        Uri one = data.getData();
        return one == null ? null : new Uri[]{one};
    }

    private Uri[] treeFiles(Uri tree) {
        ArrayList<Uri> out = new ArrayList<Uri>();
        try {
            getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) {}
        try {
            String docId = DocumentsContract.getTreeDocumentId(tree);
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId);
            String[] cols = new String[]{
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_MIME_TYPE};
            android.database.Cursor c = getContentResolver().query(children, cols, null, null, null);
            if (c != null) {
                try {
                    while (c.moveToNext() && out.size() < 400) {
                        String mime = c.getString(1);
                        if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) continue;
                        out.add(DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0)));
                    }
                } finally {
                    c.close();
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "tree list: " + e);
        }
        return out.isEmpty() ? null : out.toArray(new Uri[0]);
    }

    private void openFontPicker() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"font/ttf", "font/otf", "application/x-font-ttf", "application/octet-stream"});
        try {
            startActivityForResult(i, REQ_FONT);
        } catch (Exception e) {
            Toast.makeText(this, "مش لاقي ملفات خطوط على الجهاز", Toast.LENGTH_SHORT).show();
        }
    }

    private void loadFonts(final Uri[] uris) {
        if (uris == null || uris.length == 0) return;
        new Thread(new Runnable() {
            public void run() {
                StringBuilder js = new StringBuilder("window.__androidFonts&&window.__androidFonts([");
                int n = 0;
                for (Uri u : uris) {
                    try {
                        String nm = displayName(u);
                        String low = nm.toLowerCase();
                        if (!(low.endsWith(".ttf") || low.endsWith(".otf") || low.endsWith(".ttc"))) continue;
                        InputStream in = getContentResolver().openInputStream(u);
                        if (in == null) continue;
                        ByteArrayOutputStream b = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        int r;
                        while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
                        in.close();
                        if (b.size() == 0 || b.size() > 12 * 1024 * 1024) continue;
                        String fam = nm.replaceAll("\\.[A-Za-z0-9]+$", "");
                        if (n > 0) js.append(",");
                        js.append("{\"name\":\"").append(fam.replace("\\", " ").replace("\"", " ")).append("\",");
                        js.append("\"data\":\"data:font/ttf;base64,").append(Base64.encodeToString(b.toByteArray(), Base64.NO_WRAP)).append("\"}");
                        n++;
                    } catch (Exception e) {
                        Log.w(TAG, "font: " + e);
                    }
                }
                js.append("]);");
                final String code = js.toString();
                if (n == 0) {
                    runOnUiThread(new Runnable() { public void run() {
                        Toast.makeText(MainActivity.this, "مفيش خطوط في اللي اخترته", Toast.LENGTH_SHORT).show();
                    }});
                    return;
                }
                runOnUiThread(new Runnable() { public void run() { web.evaluateJavascript(code, null); } });
            }
        }).start();
    }

    private String displayName(Uri u) {
        try {
            android.database.Cursor c = getContentResolver().query(u, new String[]{
                    android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null) {
                try {
                    if (c.moveToFirst()) return c.getString(0);
                } finally {
                    c.close();
                }
            }
        } catch (Exception ignored) {}
        String p = u.getLastPathSegment();
        return p == null ? "font.ttf" : p;
    }

    private void checkUpdate() {
        new Thread(new Runnable() {
            public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(UPDATE_META + "?nc=" + System.currentTimeMillis()).openConnection();
                    c.setConnectTimeout(12000);
                    c.setReadTimeout(12000);
                    c.setRequestProperty("User-Agent", "GobyMon-Android/" + versionName);
                    if (c.getResponseCode() != 200) return;
                    String body = readAll(c.getInputStream());
                    org.json.JSONObject j = new org.json.JSONObject(body);
                    String v = j.optString("apkVersion", "");
                    String url = j.optString("url", "");
                    if (url.length() == 0) url = j.optString("stable", "");
                    if (v.length() == 0 || url.length() == 0) return;
                    if (cmpVersion(v, versionName) <= 0) return;
                    Log.i(TAG, "update available: " + v);
                    jsCall("window.__gobyUpdate&&window.__gobyUpdate(" + org.json.JSONObject.quote(v) + ","
                            + org.json.JSONObject.quote(url) + ")");
                } catch (Exception e) {
                    Log.i(TAG, "update check: " + e);
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }, "update-check").start();
    }

    private static int cmpVersion(String a, String b) {
        String[] x = a.split("\\.");
        String[] y = b.split("\\.");
        for (int i = 0; i < 3; i++) {
            int p = i < x.length ? parseIntSafe(x[i]) : 0;
            int q = i < y.length ? parseIntSafe(y[i]) : 0;
            if (p > q) return 1;
            if (p < q) return -1;
        }
        return 0;
    }

    private static int parseIntSafe(String s) {
        try { return Integer.parseInt(s.trim()); } catch (Exception e) { return 0; }
    }

    private static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        try {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        } finally {
            in.close();
        }
        return b.toString("UTF-8");
    }

    private void jsCall(final String code) {
        runOnUiThread(new Runnable() {
            public void run() {
                try { web.evaluateJavascript(code, null); } catch (Exception ignored) {}
            }
        });
    }

    private void downloadApk(final String url, final String ver) {
        if (downloading) {
            Toast.makeText(this, "التحميل شغال بالفعل", Toast.LENGTH_SHORT).show();
            return;
        }
        final File dir = ApkProvider.dir(this);
        if (!dir.isDirectory() && !dir.mkdirs()) {
            jsCall("window.__apkError&&window.__apkError('مش قادر يكتب في مجلد التطبيق')");
            return;
        }
        final File target = new File(dir, "goby-mon-" + ver + ".apk");
        if (target.isFile() && target.length() > 1024 * 1024) {
            installApk(target);
            return;
        }
        downloading = true;
        new Thread(new Runnable() {
            public void run() {
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setInstanceFollowRedirects(true);
                    c.setConnectTimeout(25000);
                    c.setReadTimeout(40000);
                    c.setRequestProperty("User-Agent", "GobyMon-Android/" + versionName);
                    int code = c.getResponseCode();
                    if (code != 200) {
                        jsCall("window.__apkError&&window.__apkError('HTTP " + code + "')");
                        return;
                    }
                    long total = c.getContentLength();
                    InputStream in = c.getInputStream();
                    File tmp = new File(dir, "download.part");
                    FileOutputStream o = new FileOutputStream(tmp);
                    byte[] buf = new byte[65536];
                    long got = 0;
                    int lastPct = -1;
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        o.write(buf, 0, n);
                        got += n;
                        if (total > 0) {
                            int pct = (int) (got * 100 / total);
                            if (pct != lastPct && pct % 2 == 0) {
                                lastPct = pct;
                                jsCall("window.__apkProgress&&window.__apkProgress(" + pct + ")");
                            }
                        }
                    }
                    o.flush();
                    o.close();
                    in.close();
                    if (tmp.length() < 1024 * 1024) {
                        tmp.delete();
                        jsCall("window.__apkError&&window.__apkError('الملف اللي نزل صغير')");
                        return;
                    }
                    if (target.exists()) target.delete();
                    if (!tmp.renameTo(target)) {
                        tmp.delete();
                        jsCall("window.__apkError&&window.__apkError('مش قادر يحفظ الملف')");
                        return;
                    }
                    jsCall("window.__apkProgress&&window.__apkProgress(100)");
                    runOnUiThread(new Runnable() {
                        public void run() { installApk(target); }
                    });
                } catch (Exception e) {
                    final String m = String.valueOf(e.getMessage()).replace("'", " ");
                    Log.e(TAG, "download failed", e);
                    jsCall("window.__apkError&&window.__apkError('" + m + "')");
                } finally {
                    downloading = false;
                    if (c != null) c.disconnect();
                }
            }
        }, "apk-download").start();
    }

    private void installApk(File f) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            Toast.makeText(this, "اسمح للتطبيق إنه يثبت تحديثات، وبعدها اضغط تحديث تاني", Toast.LENGTH_LONG).show();
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                Log.w(TAG, "install settings: " + e);
            }
            return;
        }
        Uri u = Uri.parse("content://" + ApkProvider.AUTH + "/" + f.getName());
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(u, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(i);
            jsCall("window.__apkDone&&window.__apkDone()");
        } catch (Exception e) {
            Log.w(TAG, "install intent: " + e);
            jsCall("window.__apkError&&window.__apkError('مفيش مثبّت على الجهاز')");
        }
    }

    public class Bridge {
        @JavascriptInterface
        public String platform() { return "android"; }

        @JavascriptInterface
        public String version() { return versionName; }

        @JavascriptInterface
        public boolean beginSave(String name, String mime) { return saver.begin(name, mime); }

        @JavascriptInterface
        public void appendChunk(String b64) { saver.append(b64); }

        @JavascriptInterface
        public String finishSave() { return saver.finish(); }

        @JavascriptInterface
        public void cancelSave() { saver.cancel(); }

        @JavascriptInterface
        public void loadSavedFonts() { /* fonts are not persisted between launches in this shell */ }

        @JavascriptInterface
        public void pickFontFolder() {
            runOnUiThread(new Runnable() { public void run() { openFontPicker(); } });
        }

        @JavascriptInterface
        public void toast(String m) {
            final String s = String.valueOf(m);
            runOnUiThread(new Runnable() {
                public void run() { Toast.makeText(MainActivity.this, s, Toast.LENGTH_SHORT).show(); }
            });
        }

        @JavascriptInterface
        public void openExternal(String u) {
            try {
                String s = String.valueOf(u);
                if (!s.startsWith("http://") && !s.startsWith("https://")) return;
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(s)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception e) {
                Log.w(TAG, "openExternal: " + e);
            }
        }

        @JavascriptInterface
        public void downloadUpdate(String url, String ver) {
            if (url == null || !url.startsWith("https://")) return;
            final String u = url;
            final String v = ver == null ? "new" : ver.replaceAll("[^0-9.]", "");
            runOnUiThread(new Runnable() { public void run() { downloadApk(u, v); } });
        }
    }
}
