package com.eftekasat.gobymon;

import android.app.Activity;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Streams an exported file from the page into the phone's Downloads folder. */
final class SaveStore {
    private static final String TAG = "GobyMon";
    private final Activity act;
    private FileOutputStream out;
    private File tmp;
    private String name = "goby.bin";
    private String mime = "application/octet-stream";
    private long written = 0;

    SaveStore(Activity a) { this.act = a; }

    synchronized boolean begin(String n, String m) {
        cancel();
        name = safeName(n);
        mime = (m == null || m.length() == 0) ? "application/octet-stream" : m;
        try {
            File dir = new File(act.getCacheDir(), "out");
            if (!dir.isDirectory() && !dir.mkdirs()) return false;
            tmp = new File(dir, name);
            out = new FileOutputStream(tmp);
            written = 0;
            return true;
        } catch (Exception e) {
            Log.e(TAG, "begin save failed", e);
            return false;
        }
    }

    synchronized void append(String b64) {
        if (out == null || b64 == null) return;
        try {
            byte[] b = Base64.decode(b64, Base64.DEFAULT);
            out.write(b);
            written += b.length;
        } catch (Exception e) {
            Log.e(TAG, "append failed: " + e);
        }
    }

    synchronized String finish() {
        try {
            if (out != null) {
                out.flush();
                out.close();
            }
        } catch (Exception e) {
            Log.e(TAG, "flush failed: " + e);
        }
        out = null;
        if (tmp == null || !tmp.isFile() || tmp.length() == 0) {
            tmp = null;
            return null;
        }
        String where = null;
        try {
            where = publish(tmp, name, mime);
        } catch (Exception e) {
            Log.e(TAG, "publish failed: " + e);
        }
        try { tmp.delete(); } catch (Exception ignored) {}
        tmp = null;
        return where;
    }

    synchronized void cancel() {
        try { if (out != null) out.close(); } catch (Exception ignored) {}
        out = null;
        if (tmp != null) { try { tmp.delete(); } catch (Exception ignored) {} }
        tmp = null;
    }

    private String publish(File src, String displayName, String type) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
            v.put(MediaStore.MediaColumns.MIME_TYPE, type);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Goby mon");
            Uri uri = act.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new Exception("media store refused the file");
            OutputStream os = act.getContentResolver().openOutputStream(uri);
            if (os == null) throw new Exception("no output stream");
            copy(src, os);
            ContentValues done = new ContentValues();
            done.put(MediaStore.MediaColumns.IS_PENDING, 0);
            act.getContentResolver().update(uri, done, null, null);
            return "Download/Goby mon/" + displayName;
        }
        File dl = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        File target = new File(dl, displayName);
        int n = 1;
        while (target.exists()) {
            String base = displayName;
            String ext = "";
            int dot = displayName.lastIndexOf('.');
            if (dot > 0) { base = displayName.substring(0, dot); ext = displayName.substring(dot); }
            target = new File(dl, base + "-" + (n++) + ext);
        }
        OutputStream os = new FileOutputStream(target);
        copy(src, os);
        MediaScannerConnection.scanFile(act, new String[]{target.getAbsolutePath()}, new String[]{type}, null);
        return target.getAbsolutePath();
    }

    private static void copy(File src, OutputStream os) throws Exception {
        FileInputStream in = new FileInputStream(src);
        try {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) os.write(b, 0, n);
            os.flush();
        } finally {
            try { os.close(); } catch (Exception ignored) {}
            try { in.close(); } catch (Exception ignored) {}
        }
    }

    static String safeName(String n) {
        String s = n == null ? "" : n.trim();
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length() && b.length() < 96; i++) {
            char c = s.charAt(i);
            if (c < 32 || c == '/' || c == '\\' || c == ':' || c == '*' || c == '?' || c == '"' || c == '<' || c == '>' || c == '|') b.append('-');
            else b.append(c);
        }
        String out = b.toString().trim();
        if (out.length() == 0) out = "goby-" + System.currentTimeMillis();
        return out;
    }
}
