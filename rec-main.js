/* ==========================================================================
   rec-main.js — الجزء اللي في العملية الرئيسية لمحور التسجيل
   --------------------------------------------------------------------------
   المسجّل نفسه في الصفحة (app/recstudio.js). اللي محتاجينه هنا بس:

   ١. اختيار مصدر الشاشة/النافذة: قائمة المصادر بمصغّراتها (desktopCapturer)
      عشان المستخدم يختار شاشة معيّنة أو نافذة معيّنة زي كمتازيا — مش picker
      بتاع النظام اللي بيختار لوحده.
   ٢. setDisplayMediaRequestHandler: من غيره getDisplayMedia في Electron
      بيرفض الطلب في النسخة المثبّتة (الاختبار بمفتاح fake-ui هو اللي بيخبّي
      المشكلة دي). الهاندلر بيرجّع المصدر اللي المستخدم اختاره من اللوحة.
   ٣. حفظ ملف التسجيل على القرص في مجلد «GM Recordings» تحت Videos،
      عشان التسجيل يبقى موجود لو المشروع اتقفل أو الملف كبر عن حد التضمين.
   ٤. إذن «display-capture» — main.js بيسمح بـmedia بس، فبنزوّده من غير ما
      نلمس الهاندلر الأصلي (بنلفّه).
   ========================================================================== */
"use strict";
const { app, session, desktopCapturer, ipcMain, webContents, shell, dialog } = require("electron");
const path = require("path");
const fs = require("fs");

/* مصدر الشاشة اللي المستخدم اختاره من اللوحة، لكل صفحة على حدة */
const picks = new Map();
let lastPick = "";
/* سبب رفض آخر طلب التقاط، لكل صفحة — عشان اللوحة تقول للمستخدم السبب
   الحقيقي بدل ما تسجّل مصدر تاني بالنيابة عنه في صمت. */
const denyReasons = new Map();
let lastDeny = "";   /* لو مقدرناش نحدد الصفحة، السبب بيتسجّل هنا كمان */

function appOrigin(e) {
  try {
    const u = (e && e.senderFrame && e.senderFrame.url) || "";
    if (!u) return true;                 /* بعض إصدارات Electron ما بتبعتش الإطار */
    return u.startsWith("file://") || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u);
  } catch (_) { return false; }
}
function guarded(fn) {
  return (e, ...a) => (appOrigin(e) ? fn(e, ...a) : { ok: false, err: "blocked" });
}

/* ---------------- ١) قائمة المصادر ---------------- */
ipcMain.handle("rec-sources", guarded(async (e, opt) => {
  const o = opt || {};
  const types = Array.isArray(o.types) && o.types.length ? o.types : ["screen", "window"];
  const w = Math.max(120, Math.min(480, +o.w || 288));
  const h = Math.round(w * 9 / 16);
  try {
    const list = await desktopCapturer.getSources({
      types, thumbnailSize: { width: w, height: h }, fetchWindowIcons: true
    });
    const out = list.map(s => ({
      id: String(s.id),
      name: String(s.name || ""),
      kind: String(s.id).startsWith("screen") ? "screen" : "window",
      display: String(s.display_id || ""),
      thumb: (s.thumbnail && !s.thumbnail.isEmpty()) ? s.thumbnail.toDataURL() : "",
      icon: (s.appIcon && !s.appIcon.isEmpty()) ? s.appIcon.toDataURL() : ""
    }));
    /* الشاشات الأول، وبعدها النوافذ — زي ترتيب كمتازيا */
    out.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "screen" ? -1 : 1));
    return { ok: true, sources: out };
  } catch (err) {
    return { ok: false, err: String((err && err.message) || err) };
  }
}));

/* ---------------- ٢) اختيار المصدر ---------------- */
ipcMain.handle("rec-pick", guarded((e, id) => {
  const sid = String(id || "");
  try { picks.set(e.sender.id, sid); } catch (_) {}
  lastPick = sid;
  return { ok: true };
}));

ipcMain.handle("rec-picked", guarded(e => ({ ok: true, id: picks.get(e.sender.id) || "" })));
/* آخر سبب رفض للالتقاط: "source-gone" لو المصدر اللي اختاره مش موجود */
ipcMain.handle("rec-deny", guarded(e => ({ ok: true, reason: denyReasons.get(e.sender.id) || lastDeny || "" })));

/* ---------------- ٣أ) بثّ التسجيل على القرص أول بأول ----------------
   تسجيل ساعة في الرام = خطر ضياع كامل لو البرنامج اتقفل أو الرام خلصت.
   بنفتح ملف مع بداية التسجيل، وبنكتب كل قطعة (كل ٤ ثواني) وهي جاية. */
const streams = new Map();
let streamSeq = 0;

ipcMain.handle("rec-open", guarded((e, o) => {
  try {
    const dir = recDir();
    fs.mkdirSync(dir, { recursive: true });
    const name = safeName(o && o.name);
    const ext = (name.match(/\.[a-z0-9]+$/i) || [".webm"])[0];
    let p = path.join(dir, name), i = 1;
    while (fs.existsSync(p)) p = path.join(dir, name.slice(0, name.length - ext.length) + "-" + (++i) + ext);
    const fd = fs.openSync(p, "w");
    const key = "s" + (++streamSeq);
    streams.set(key, { fd, path: p, size: 0 });
    return { ok: true, key, path: p };
  } catch (err) { return { ok: false, err: String((err && err.message) || err) }; }
}));

ipcMain.handle("rec-append", guarded((e, o) => {
  try {
    const st = streams.get(o && o.key);
    if (!st) return { ok: false, err: "no-stream" };
    const buf = Buffer.from((o && o.data) || new ArrayBuffer(0));
    if (buf.length) { fs.writeSync(st.fd, buf); st.size += buf.length; }
    return { ok: true, size: st.size };
  } catch (err) { return { ok: false, err: String((err && err.message) || err) }; }
}));

ipcMain.handle("rec-close", guarded((e, o) => {
  try {
    const key = o && o.key;
    const st = streams.get(key);
    if (!st) return { ok: false, err: "no-stream" };
    try { fs.closeSync(st.fd); } catch (_) { }
    streams.delete(key);
    return { ok: true, path: st.path, size: st.size };
  } catch (err) { return { ok: false, err: String((err && err.message) || err) }; }
}));

/* ---------------- ٣) حفظ التسجيل على القرص ---------------- */
/* مجلد الحفظ: الافتراضي Videos/GM Recordings، ولو المستخدم اختار مكان تاني
   بنحفظ اختياره في إعدادات البرنامج ونستخدمه من بعد كده. */
let recDirOverride = "";
function recCfgPath() {
  try { return path.join(app.getPath("userData"), "rec.json"); } catch (_) { return ""; }
}
function loadRecCfg() {
  try {
    const p = recCfgPath(); if (!p || !fs.existsSync(p)) return;
    const o = JSON.parse(fs.readFileSync(p, "utf8")) || {};
    if (o.dir) recDirOverride = String(o.dir);
  } catch (_) { }
}
function recDir() {
  if (recDirOverride) return recDirOverride;
  const base = (() => { try { return app.getPath("videos"); } catch (_) { return app.getPath("home"); } })();
  return path.join(base, "GM Recordings");
}
ipcMain.handle("rec-setdir", guarded(async () => {
  try {
    const r = await dialog.showOpenDialog({
      title: "مجلد حفظ التسجيلات", properties: ["openDirectory", "createDirectory"]
    });
    if (!r || r.canceled || !r.filePaths || !r.filePaths[0]) return { ok: false, canceled: true, dir: recDir() };
    const dir = r.filePaths[0];
    fs.mkdirSync(dir, { recursive: true });
    recDirOverride = dir;
    try { const p = recCfgPath(); if (p) fs.writeFileSync(p, JSON.stringify({ dir })); } catch (_) { }
    return { ok: true, dir };
  } catch (err) { return { ok: false, err: String((err && err.message) || err), dir: recDir() }; }
}));
function safeName(n) {
  const s = String(n || "recording.webm").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim();
  return s.slice(0, 120) || "recording.webm";
}
ipcMain.handle("rec-save", guarded(async (e, o) => {
  try {
    const dir = recDir();
    fs.mkdirSync(dir, { recursive: true });
    const name = safeName(o && o.name);
    const ext = (name.match(/\.[a-z0-9]+$/i) || [".webm"])[0];
    let p = path.join(dir, name), i = 1;
    while (fs.existsSync(p)) p = path.join(dir, name.slice(0, name.length - ext.length) + "-" + (++i) + ext);
    const buf = Buffer.from((o && o.data) || new ArrayBuffer(0));
    fs.writeFileSync(p, buf);
    return { ok: true, path: p, dir, size: buf.length };
  } catch (err) {
    return { ok: false, err: String((err && err.message) || err) };
  }
}));

ipcMain.handle("rec-reveal", guarded((e, p) => {
  try { shell.showItemInFolder(String(p || recDir())); return { ok: true }; }
  catch (err) { return { ok: false, err: String((err && err.message) || err) }; }
}));

ipcMain.handle("rec-dir", guarded(() => ({ ok: true, dir: recDir() })));

/* ---------------- إصلاح الـmetadata (مدة الملف) ----------------
   MediaRecorder بيكتب webm من غير عنصر Duration، فأي برنامج تاني (أو إعادة
   استيراد الملف للبرنامج) بيشوف مدة غلط. لو ffmpeg موجود (نسخة ويندوز
   المثبّتة بتحمّله) بنعمل remux سريع -c copy بيحافظ على الجودة ١٠٠٪ وبيكتب
   المدة صح. من غير ffmpeg بنرجّع skip والبرنامج بيكمّل بالملف زي ما هو. */
function ffmpegBin() {
  const env = process.env.GM_FFMPEG;
  if (env && fs.existsSync(env)) return env;
  const tries = [
    path.join(process.resourcesPath || "", "ffmpeg", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"),
    path.join(__dirname, "app", "vendor", "ffmpeg", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg"),
    path.join(__dirname, "ffmpeg", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg")
  ];
  for (const t of tries) { try { if (t && fs.existsSync(t)) return t; } catch (_) { } }
  return null;
}
ipcMain.handle("rec-fix", guarded((e, p) => {
  const bin = ffmpegBin();
  if (!bin) return { ok: false, skip: "no-ffmpeg" };
  const src = String(p || "");
  if (!src || !fs.existsSync(src)) return { ok: false, err: "missing" };
  const out = src.replace(/\.webm$/i, "") + ".fixed.webm";
  return new Promise(res => {
    try {
      const { execFile } = require("child_process");
      execFile(bin, ["-v", "error", "-y", "-i", src, "-c", "copy", out], { timeout: 60000, windowsHide: true }, (err) => {
        if (err) { try { fs.unlinkSync(out); } catch (_) { } return res({ ok: false, err: String((err && err.message) || err) }); }
        try { fs.renameSync(out, src); return res({ ok: true, path: src }); }
        catch (e2) { return res({ ok: false, err: String((e2 && e2.message) || e2) }); }
      });
    } catch (err) { res({ ok: false, err: String((err && err.message) || err) }); }
  });
}));

/* ---------------- ٤) الهاندلر بتاع getDisplayMedia ---------------- */
app.whenReady().then(() => {
  loadRecCfg();
  try {
    const ses = session.defaultSession;
    ses.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const wc = (() => { try { return webContents.fromFrame(request.frame); } catch (_) { return null; } })();
        const want = (wc && picks.get(wc.id)) || lastPick || "";
        const all = await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 1, height: 1 } });
        let src = all.find(s => String(s.id) === want);
        if (!src && want) {
          /* المستخدم اختار مصدر مش موجود دلوقتي (نافذة اتقفلت مثلًا). مينفعش
             نرجّعله الشاشة كلها وهو فاكرها نافذة — بنرفض ونقول السبب. */
          denyReasons.set(wc && wc.id, "source-gone"); lastDeny = "source-gone";
          callback({});
          return;
        }
        if (!src) src = all.find(s => String(s.id).startsWith("screen")) || all[0];
        if (!src) { denyReasons.set(wc && wc.id, "no-source"); lastDeny = "no-source"; callback({}); return; }
        denyReasons.delete(wc && wc.id); lastDeny = "";
        /* صوت النظام (loopback) على ويندوز، وعلى ماك ١٣+ — غير كده الفيديو بس */
        const loop = request.audioRequested && (process.platform === "win32" || process.platform === "darwin");
        callback(loop ? { video: src, audio: "loopback" } : { video: src });
      } catch (_) { callback({}); }
    }, { useSystemPicker: false });
  } catch (err) {
    try { console.log("[rec] display handler: " + ((err && err.message) || err)); } catch (_) {}
  }

  /* إذن التسجيل: main.js بيسجّل هاندلر الأذونات بتاعه بعدنا (هو كمان
     جوه whenReady)، فبنستنى دورة واحدة ونحط نسخة بتسمح بـdisplay-capture
     والباقي زي ما كان بالظبط — من غير ما نغيّر قراره في أي إذن تاني */
  setTimeout(() => {
    try {
      const ses = session.defaultSession;
      ses.setPermissionRequestHandler((wc, permission, cb) => {
        if (["display-capture", "media", "audioCapture", "videoCapture"].includes(permission)) return cb(true);
        if (["local-fonts", "font-access", "clipboard-read"].includes(permission)) return cb(true);
        cb(false);
      });
    } catch (_) {}
  }, 0);
});
