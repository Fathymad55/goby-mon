package com.eftekasat.gobymon;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileNotFoundException;

/** Hands the downloaded update APK to the system installer. */
public class ApkProvider extends ContentProvider {
    public static final String AUTH = "com.eftekasat.gobymon.apk";

    static File dir(android.content.Context a) {
        File d = a.getExternalFilesDir("updates");
        if (d == null) d = new File(a.getFilesDir(), "updates");
        return d;
    }

    public boolean onCreate() { return true; }

    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        String n = uri.getLastPathSegment();
        if (n == null || n.contains("..") || n.contains("/") || n.contains("\\")) throw new FileNotFoundException(String.valueOf(uri));
        File base = dir(getContext());
        File f = new File(base, n);
        if (!f.isFile()) throw new FileNotFoundException(f.getAbsolutePath());
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }

    public String getType(Uri uri) { return "application/vnd.android.package-archive"; }

    public Cursor query(Uri uri, String[] p, String s, String[] a, String o) { return null; }
    public Uri insert(Uri uri, ContentValues v) { return null; }
    public int delete(Uri uri, String s, String[] a) { return 0; }
    public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
