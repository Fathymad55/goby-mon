/* app/recpersist.js — التسجيلات (تعليق صوتي / شاشة) بتفضل موجودة بعد أي قفل مفاجئ.
   المشكلة: narr17 بيدخل التعليق كـAudioBuffer في الرام بس، وser() بتشيل buf وقت
   الحفظ التلقائي. فلو البرنامج اتقفل أو الصفحة اتعملت reload، الكليب بيرجع على
   التايم لاين فاضي (صامت) والملف ضاع. نفس الحاجة لتسجيل الشاشة في المتصفح.
   الحل: كل ملف تسجيل بيتحفظ في IndexedDB لحظة دخوله التايم لاين، وأول ما الصفحة
   تفتح بنرجّعه ونربطه بالكليب اللي مالوش بيانات.
   المفتاح هو اسم الكليب نفسه (ser بتكتب mediaName=c.name، فالربط بيفضل صح).
   ملف مستقل مش جوه أي باندل — زي gm-autosave.js. */
(function () {
  "use strict";
  if (window.RECPERSIST) return;
  window.RECPERSIST = 1;

  var DBN = "gobymon-rec", ST = "files";
  var dbp = null;
  function db() {
    return dbp || (dbp = new Promise(function (ok, no) {
      var r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains(ST)) d.createObjectStore(ST, { keyPath: "name" });
      };
      r.onsuccess = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
    }));
  }
  function put(v) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(ST, "readwrite");
        t.objectStore(ST).put(v);
        t.oncomplete = function () { ok(true); };
        t.onerror = function () { no(t.error); };
      });
    });
  }
  function get(k) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(ST, "readonly");
        var q = t.objectStore(ST).get(k);
        t.oncomplete = function () { ok(q.result || null); };
        t.onerror = function () { no(t.error); };
      });
    });
  }
  function keys() {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(ST, "readonly");
        var q = t.objectStore(ST).getAllKeys();
        t.oncomplete = function () { ok(q.result || []); };
        t.onerror = function () { no(t.error); };
      });
    });
  }

  /* AudioBuffer → WAV (16 بت). التعليق في الرام بافر بس، فلازم يتحوّل لملف
     قبل ما نقدر نحفظه. */
  function wavBlob(buf) {
    var ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate;
    var ab = new ArrayBuffer(44 + n * ch * 2), v = new DataView(ab);
    var wr = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    wr(0, "RIFF"); v.setUint32(4, 36 + n * ch * 2, true); wr(8, "WAVE"); wr(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true);
    wr(36, "data"); v.setUint32(40, n * ch * 2, true);
    var d = [], c;
    for (c = 0; c < ch; c++) d.push(buf.getChannelData(c));
    var o = 44, i, k, x;
    for (i = 0; i < n; i++) for (k = 0; k < ch; k++) {
      x = d[k][i]; x = x < -1 ? -1 : x > 1 ? 1 : x;
      v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2;
    }
    return new Blob([ab], { type: "audio/wav" });
  }

  function acx() {
    try { if (typeof ac === "function") return ac(); } catch (e) { }
    try { return new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  }

  /* نحفظ الكليب اللي لسه داخل التايم لاين. بنغطي الحالتين:
     - تعليق صوتي: بافر بس (narr17) → بنكتبه WAV
     - تسجيل شاشة/مايك من recstudio: ملف File جاهز → بنحفظه زي ما هو */
  function saveClip(c) {
    if (!c || !c.name) return;
    var name = c.name;
    var blob = null, kind = null;
    if (c.type === "audio" && c.buf && c.buf.getChannelData) {
      /* لو الملف الأصلي موجود (تسجيل recstudio) بنحفظه هو، وإلا WAV من البافر */
      blob = (c.file instanceof Blob && c.file) || null;
      if (!blob) { try { blob = wavBlob(c.buf); } catch (e) { blob = null; } }
      kind = "audio";
      if (!c.srcFile && blob) c.srcFile = blob;
    } else if (c.type === "media" && (c.file instanceof Blob || c.srcFile instanceof Blob)) {
      blob = c.file instanceof Blob ? c.file : c.srcFile; kind = "video";
    }
    if (!blob || !blob.size) return;
    /* المكتبة كمان: pstore بيحفظ ميديا المشروع من S.media (srcFile/file)، من غير
       كده التعليق بيتحفظ في المشروع باسم من غير ملف */
    try {
      var m = (S.media || []).filter(function (x) { return x && x.name === name; }).pop();
      if (m && !m.srcFile && !m.file) m.srcFile = blob;
    } catch (e) { }
    put({ name: name, kind: kind, blob: blob, size: blob.size, ts: Date.now(), dur: c.dur || 0 }).catch(function () { });
  }

  /* أسماء اتجربناها ومالهاش ملف محفوظ: مش بنعيد السؤال عنها كل ٦ ثواني */
  var tried = {};

  /* كل كليب على التايم لاين مالوش بيانات (بعد reload أو استرجاع من الحفظ التلقائي) */
  function missing() {
    var out = [];
    try {
      (S.clips || []).forEach(function (c) {
        if (!c || !c.name) return;
        if (c.synth) return;                                  /* المولّد مش ملف */
        if (tried[c.mediaName || c.name]) return;
        if (c.type === "audio" && !c.buf && !c.file && !c.srcFile) out.push(c);
        else if (c.type === "media" && !c.el && !c.file) out.push(c);
      });
    } catch (e) { }
    return out;
  }

  var restoring = false;
  function restore() {
    if (restoring) return;
    var list = missing();
    if (!list.length) return;
    restoring = true;
    var changed = 0;
    (async function () {
      for (var i = 0; i < list.length; i++) {
        var c = list[i], rec = null;
        try { rec = await get(c.mediaName || c.name); } catch (e) { rec = null; }
        if (!rec || !rec.blob) { tried[c.mediaName || c.name] = 1; continue; }
        try {
          if (c.type === "audio") {
            var a = acx(); if (!a) continue;
            var buf = await a.decodeAudioData(await rec.blob.arrayBuffer());
            c.buf = buf; c.srcFile = rec.blob;
            if (!c.dur || c.dur < 0.05) c.dur = buf.duration;
            (S.media || (S.media = [])).push({ name: c.mediaName || c.name, kind: "audio", buf: buf, dur: buf.duration, srcFile: rec.blob, recorded: true });
            changed++;
          } else {
            var v = document.createElement("video");
            v.src = URL.createObjectURL(rec.blob); v.playsInline = true; v.preload = "auto";
            var ok = await new Promise(function (z) {
              v.onloadeddata = function () { z(true); }; v.onerror = function () { z(false); };
              setTimeout(function () { z(!!v.videoWidth); }, 8000);
            });
            if (!ok) { tried[c.mediaName || c.name] = 1; continue; }
            /* MediaRecorder بيكتب webm من غير Duration، فبنخلي المتصفح يحسبها بالـseek
               زي ما recstudio بيعمل وقت التسجيل — من غيرها التصدير/السكرول بيلخبط */
            try {
              if (!isFinite(v.duration) || v.duration <= 0) {
                await new Promise(function (z) {
                  var fin = function () { v.ontimeupdate = null; try { v.currentTime = 0; } catch (e) { } z(); };
                  v.ontimeupdate = function () { if (isFinite(v.duration) && v.duration > 0) fin(); };
                  try { v.currentTime = 1e6; } catch (e) { z(); }
                  setTimeout(fin, 1500);
                });
              }
            } catch (e) { }
            c.el = v;
            if (!c.dur || c.dur < 0.05) c.dur = v.duration || c.dur;
            (S.media || (S.media = [])).push({ name: c.mediaName || c.name, kind: "video", el: v, dur: v.duration || c.dur, recorded: true });
            changed++;
          }
        } catch (e) { }
      }
      restoring = false;
      if (!changed) return;
      try {
        if (typeof buildTL === "function") buildTL();
        if (typeof insp === "function") insp();
        if (typeof req === "function") req();
      } catch (e) { }
      try { if (typeof toast === "function") toast("رجّعنا " + changed + " ملف تسجيل من آخر جلسة ✓"); } catch (e) { }
      try { if (typeof say === "function") say("اترجّع " + changed + " ملف تسجيل"); } catch (e) { }
    })();
  }

  /* نلفّ addClip مرة واحدة: أي كليب تسجيل بيدخل التايم لاين بيتحفظ فورًا */
  function hook() {
    if (!window.addClip || window.addClip.__recp) return false;
    var orig = window.addClip;
    var wrap = function () {
      var clip = orig.apply(this, arguments);
      try {
        var c = (clip && clip.name) ? clip : arguments[0];
        if (c && (c.recorded || /^تعليق\s|^rec-(screen|window|region|camera|mic|system)-/.test(String(c.name || "")))) saveClip(c);
      } catch (e) { }
      return clip;
    };
    wrap.__recp = 1;
    window.addClip = wrap;
    return true;
  }

  function boot() {
    if (!hook()) { setTimeout(hook, 800); setTimeout(hook, 2500); }
    /* الاسترجاع بعد ما التطبيق يفتح الحفظ التلقائي/المشروع. بنعيد المحاولة كام مرة
       بدل ما نستنى حدث مش مضمون، وبعد كده كل ٦ ثواني (رخيصة: بتعدّ الكليبات بس). */
    [1200, 2600, 5000, 9000].forEach(function (t) { setTimeout(restore, t); });
    setInterval(restore, 6000);
    /* رجوع للتاب بعد ما يكون اتقفل: بنحاول تاني */
    document.addEventListener("visibilitychange", function () { if (!document.hidden) restore(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.RECPERSIST = {
    save: saveClip, restore: restore, missing: missing, list: keys,
    /* للاختبار: نشيل كل الملفات المحفوظة */
    clear: function () { return keys().then(function (ks) { return Promise.all(ks.map(function (k) { return db().then(function (d) { return new Promise(function (ok) { var t = d.transaction(ST, "readwrite"); t.objectStore(ST).delete(k); t.oncomplete = function () { ok(true); }; }); }); })); }); }
  };
})();
