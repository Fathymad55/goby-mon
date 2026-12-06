package com.eftekasat.gobymon;

import android.content.res.AssetManager;
import android.util.Log;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Serves the bundled web app from a loopback HTTP server so the page runs on a real http origin. */
final class AssetServer {
    private static final String TAG = "GobyMon";
    private final AssetManager am;
    private final String root;
    private final File cacheRoot;
    private final ExecutorService pool = Executors.newFixedThreadPool(6);
    private ServerSocket ss;
    private int port = -1;
    private volatile boolean running = true;

    AssetServer(AssetManager am, String root, File cacheRoot) {
        this.am = am;
        this.root = root;
        this.cacheRoot = cacheRoot;
    }

    int start(int preferred) throws IOException {
        ss = bind(preferred);
        if (ss == null) ss = bind(0);
        port = ss.getLocalPort();
        Thread t = new Thread(new Runnable() {
            public void run() { loop(); }
        }, "goby-assets");
        t.setDaemon(true);
        t.start();
        return port;
    }

    private ServerSocket bind(int p) {
        try {
            return new ServerSocket(p, 64, InetAddress.getByName("127.0.0.1"));
        } catch (IOException e) {
            Log.w(TAG, "bind " + p + " failed: " + e);
            return null;
        }
    }

    void stop() {
        running = false;
        try { if (ss != null) ss.close(); } catch (Exception ignored) {}
        pool.shutdownNow();
    }

    private void loop() {
        while (running) {
            try {
                final Socket s = ss.accept();
                pool.execute(new Runnable() { public void run() { serve(s); } });
            } catch (IOException e) {
                if (!running) return;
            }
        }
    }

    private void serve(Socket s) {
        try {
            s.setSoTimeout(30000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = new BufferedOutputStream(s.getOutputStream(), 65536);
            String head = readHead(in);
            if (head == null) return;
            String[] lines = head.split("\r\n");
            if (lines.length == 0) return;
            String[] parts = lines[0].split(" ");
            if (parts.length < 2) return;
            String method = parts[0];
            String target = parts[1];
            String rangeH = null;
            for (int i = 1; i < lines.length; i++) {
                int c = lines[i].indexOf(':');
                if (c > 0 && lines[i].substring(0, c).trim().equalsIgnoreCase("Range")) {
                    rangeH = lines[i].substring(c + 1).trim();
                }
            }
            int q = target.indexOf('?');
            if (q >= 0) target = target.substring(0, q);
            try { target = URLDecoder.decode(target, "UTF-8"); } catch (Exception ignored) {}
            if (target.length() == 0 || target.equals("/")) target = "/index.html";
            if (target.endsWith("/")) target = target + "index.html";
            if (target.contains("..") || target.contains("\u0000")) {
                plain(out, 400, "bad path");
                return;
            }
            // the packaged app never uses the service worker: it would serve stale copies after an update
            if (target.equals("/sw.js")) {
                plain(out, 404, "no service worker in the app");
                return;
            }
            File f;
            try {
                f = materialize(root + target);
            } catch (IOException e) {
                plain(out, 404, "not found");
                return;
            }
            long len = f.length();
            long start = 0, end = len - 1;
            boolean partial = false;
            if (rangeH != null && rangeH.startsWith("bytes=")) {
                String r = rangeH.substring(6).split(",")[0].trim();
                int dash = r.indexOf('-');
                try {
                    if (dash >= 0) {
                        String a = r.substring(0, dash).trim();
                        String b = r.substring(dash + 1).trim();
                        if (a.length() == 0) {
                            long n = Long.parseLong(b);
                            start = Math.max(0, len - n);
                        } else {
                            start = Long.parseLong(a);
                        }
                        if (b.length() > 0) end = Long.parseLong(b);
                        if (end >= len) end = len - 1;
                        if (start < 0) start = 0;
                        if (start > end) start = 0;
                        partial = true;
                    }
                } catch (Exception e) {
                    partial = false;
                    start = 0;
                    end = len - 1;
                }
            }
            StringBuilder h = new StringBuilder();
            h.append(partial ? "HTTP/1.1 206 Partial Content\r\n" : "HTTP/1.1 200 OK\r\n");
            h.append("Content-Type: ").append(mime(target)).append("\r\n");
            h.append("Accept-Ranges: bytes\r\n");
            h.append("Content-Length: ").append(end - start + 1).append("\r\n");
            if (partial) {
                h.append("Content-Range: bytes ").append(start).append("-").append(end).append("/").append(len).append("\r\n");
            }
            h.append("Cache-Control: no-cache\r\n");
            h.append("Connection: close\r\n\r\n");
            out.write(h.toString().getBytes("UTF-8"));
            if (!"HEAD".equals(method)) {
                RandomAccessFile raf = new RandomAccessFile(f, "r");
                try {
                    raf.seek(start);
                    byte[] buf = new byte[65536];
                    long left = end - start + 1;
                    while (left > 0) {
                        int n = raf.read(buf, 0, (int) Math.min(buf.length, left));
                        if (n <= 0) break;
                        out.write(buf, 0, n);
                        left -= n;
                    }
                } finally {
                    raf.close();
                }
            }
            out.flush();
        } catch (Exception e) {
            Log.w(TAG, "serve: " + e);
        } finally {
            try { s.close(); } catch (Exception ignored) {}
        }
    }

    private static void plain(OutputStream out, int code, String msg) throws IOException {
        byte[] b = msg.getBytes("UTF-8");
        String h = "HTTP/1.1 " + code + " x\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: " + b.length
                + "\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes("UTF-8"));
        out.write(b);
        out.flush();
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int last4 = 0;
        int c;
        while ((c = in.read()) >= 0) {
            b.write(c);
            last4 = ((last4 << 8) | (c & 0xff));
            if (last4 == 0x0d0a0d0a) break;
            if (b.size() > 65536) break;
        }
        if (b.size() == 0) return null;
        return b.toString("UTF-8");
    }

    /** Copies one bundled asset to the app cache once, so it can be served with real sizes and ranges. */
    private synchronized File materialize(String ap) throws IOException {
        File f = new File(cacheRoot, ap);
        if (f.isFile() && f.length() > 0) return f;
        InputStream in = am.open(ap);
        File parent = f.getParentFile();
        if (parent != null && !parent.isDirectory() && !parent.mkdirs()) throw new IOException("mkdir " + parent);
        File tmp = new File(f.getAbsolutePath() + ".part");
        FileOutputStream o = new FileOutputStream(tmp);
        try {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            o.flush();
        } finally {
            try { o.close(); } catch (Exception ignored) {}
            try { in.close(); } catch (Exception ignored) {}
        }
        if (!tmp.renameTo(f)) {
            tmp.delete();
            throw new IOException("rename failed for " + ap);
        }
        return f;
    }

    private static String mime(String p) {
        int dot = p.lastIndexOf('.');
        String e = dot < 0 ? "" : p.substring(dot + 1).toLowerCase();
        if (e.equals("html") || e.equals("htm")) return "text/html; charset=utf-8";
        if (e.equals("js") || e.equals("mjs")) return "text/javascript; charset=utf-8";
        if (e.equals("css")) return "text/css; charset=utf-8";
        if (e.equals("json") || e.equals("webmanifest")) return "application/json; charset=utf-8";
        if (e.equals("wasm")) return "application/wasm";
        if (e.equals("png")) return "image/png";
        if (e.equals("jpg") || e.equals("jpeg")) return "image/jpeg";
        if (e.equals("webp")) return "image/webp";
        if (e.equals("gif")) return "image/gif";
        if (e.equals("svg")) return "image/svg+xml";
        if (e.equals("ico")) return "image/x-icon";
        if (e.equals("glb")) return "model/gltf-binary";
        if (e.equals("gltf")) return "model/gltf+json";
        if (e.equals("mp4") || e.equals("m4v")) return "video/mp4";
        if (e.equals("webm")) return "video/webm";
        if (e.equals("mp3")) return "audio/mpeg";
        if (e.equals("wav")) return "audio/wav";
        if (e.equals("ogg") || e.equals("oga")) return "audio/ogg";
        if (e.equals("m4a") || e.equals("aac")) return "audio/mp4";
        if (e.equals("woff2")) return "font/woff2";
        if (e.equals("woff")) return "font/woff";
        if (e.equals("ttf")) return "font/ttf";
        if (e.equals("otf")) return "font/otf";
        if (e.equals("tflite")) return "application/octet-stream";
        if (e.equals("txt")) return "text/plain; charset=utf-8";
        return "application/octet-stream";
    }
}
