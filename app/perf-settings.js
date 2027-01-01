/* ==========================================================
   perf-settings.js — إعدادات الأداء اللي بتتحفظ فعلًا (محور الأداء)
   ----------------------------------------------------------
   المشكلة اللي بيحلها: تاب «الأداء» في الإعدادات كان بينادي على
   PERF.ramLimit / setRam / setReserve / probeMem / probeScratch … وكلها
   مش موجودة أصلًا، فكل نداء كان بيفشل جوه try/catch من غير ما حد يشوف.
   النتيجة: الرقم اللي المستخدم بيكتبه مايتحفظش، والشاشة بترجع تعرض ١٠٢٤
   الافتراضي كل مرة، فبيحس إن الحد «بيرجع لوحده».

   اللي بيعمله الملف ده:
   1) يقرأ ويكتب الإعدادات على القرص (ملف perf-settings.json في userData
      عن طريق الـpreload/main)، وللمتصفح fallback على localStorage.
   2) مفيش فرض للحد الأدنى ولا clamp صامت: أي قيمة مرفوضة بترجع سبب،
      والقيمة القديمة بتفضل زي ما هي.
   3) الحد بيتطبق فعلًا: مراقب بيقيس الذاكرة كل ثانيتين؛ عند ٨٥٪ بينزّل
      جودة المعاينة، وعند ١٠٠٪ بيوقف المعاينة (مش بيقفل البرنامج).
   4) قرص العمل: اختيار مجلد، نسخة احتياطية، مسح، ومساحة محجوزة —
      كلها بنفس منطق الحفظ والرفض.
   ========================================================== */
(function () {
  if (window.__PERFSET) return; window.__PERFSET = 1;
  var P = window.PERF = window.PERF || {};

  var KEY = "goby.perf.settings";
  var FILE_KEY = "perf-settings.json";
  var DEF = { ram: 0, reserve: 512, gpu: "auto", scratch: "" };
  var MIN_RAM = 128, MAX_RAM = 32768;
  var MIN_RES = 64, MAX_RES = 8192;

  function native() { try { return (window.montageNative && montageNative.perf) || null } catch (e) { return null } }
  function num(v, d) { var n = +v; return isFinite(n) ? n : d }

  /* ---------- الحالة ---------- */
  var st = null;
  function load() {
    if (st) return st;
    st = { ram: DEF.ram, reserve: DEF.reserve, gpu: DEF.gpu, scratch: DEF.scratch, src: "default" };
    var raw = null, src = null;
    try { var n = native(); if (n && n.settings) { raw = n.settings(); src = "disk" } } catch (e) { }
    if (!raw) { try { var t = localStorage.getItem(KEY); if (t) { raw = JSON.parse(t); src = "localStorage" } } catch (e) { } }
    if (raw && typeof raw === "object") {
      st.ram = Math.max(0, num(raw.ram, 0));
      st.reserve = Math.max(0, num(raw.reserve, DEF.reserve));
      st.gpu = raw.gpu === "max" || raw.gpu === "off" ? raw.gpu : "auto";
      st.scratch = typeof raw.scratch === "string" ? raw.scratch : "";
      st.src = src || "default";
    }
    return st;
  }
  function persist() {
    var o = { ram: st.ram, reserve: st.reserve, gpu: st.gpu, scratch: st.scratch, savedAt: new Date().toISOString() };
    var out = { ok: false, where: null };
    try { localStorage.setItem(KEY, JSON.stringify(o)) } catch (e) { }
    try {
      var n = native();
      if (n && n.settingsSave) { n.settingsSave(o); out.ok = true; out.where = "disk" }
      else { out.ok = true; out.where = "localStorage" }
    } catch (e) { out.ok = false; out.err = String(e && e.message || e); }
    return out;
  }

  /* ---------- الذاكرة ---------- */
  var sys = { total: 0, free: 0, at: 0 };
  function deviceTotalMB() {
    if (sys.total) return sys.total;
    try { if (navigator.deviceMemory) return Math.round(navigator.deviceMemory * 1024) } catch (e) { }
    return 0;
  }
  function recommend() {
    var t = deviceTotalMB() || 4096;
    return Math.max(512, Math.min(2048, Math.round(t * 0.35)));
  }
  function isAuto() { return !load().ram }
  function ramLimit() { var s = load(); return s.ram > 0 ? s.ram : recommend() }

  function setRam(v) {
    var s = load(), n = +v;
    if (!isFinite(n) || n < 0) return { ok: false, value: ramLimit(), reason: "الرقم مش صالح" };
    if (n === 0) { s.ram = 0; var w0 = persist(); return { ok: true, value: ramLimit(), auto: true, saved: w0.where }; }
    n = Math.round(n);
    if (n < MIN_RAM) return { ok: false, value: ramLimit(), reason: "الحد الأدنى " + MIN_RAM + " م.ب — سايب الحد القديم زي ما هو" };
    var total = deviceTotalMB();
    if (total && n > total * 0.9) return { ok: false, value: ramLimit(), reason: "الجهاز فيه " + total + " م.ب بس، فمينفعش حد " + n + " م.ب — سايب الحد القديم زي ما هو" };
    if (!total && n > MAX_RAM) return { ok: false, value: ramLimit(), reason: "أقصى حد مسموح " + MAX_RAM + " م.ب" };
    s.ram = n;
    var w = persist();
    return { ok: true, value: ramLimit(), auto: false, saved: w.where };
  }

  /* ---------- قرص العمل ---------- */
  function reserve() { return load().reserve || DEF.reserve }
  function setReserve(v) {
    var s = load(), n = +v;
    if (!isFinite(n)) return { ok: false, value: reserve(), reason: "الرقم مش صالح" };
    n = Math.round(n);
    if (n < MIN_RES) return { ok: false, value: reserve(), reason: "الحد الأدنى " + MIN_RES + " م.ب — سايب القيمة القديمة" };
    if (n > MAX_RES) return { ok: false, value: reserve(), reason: "أقصى قيمة " + MAX_RES + " م.ب — سايب القيمة القديمة" };
    if (scratchInfo && scratchInfo.free && n > scratchInfo.free) return { ok: false, value: reserve(), reason: "المتاح على القرص " + scratchInfo.free + " م.ب بس — سايب القيمة القديمة" };
    s.reserve = n;
    var w = persist();
    return { ok: true, value: s.reserve, saved: w.where };
  }
  var scratchInfo = null;
  function probeScratch() {
    var n = native(), s = load();
    if (!n || !n.scratchInfo) return Promise.resolve({ native: false });
    if (!s.scratch) return Promise.resolve({ native: true, dir: "" });
    return n.scratchInfo(s.scratch).then(function (o) {
      scratchInfo = { free: o && o.free ? Math.round(o.free / 1048576) : 0 };
      return { native: true, dir: s.scratch, files: o && o.files, bytes: o && o.bytes, free: scratchInfo.free, total: o && o.total ? Math.round(o.total / 1048576) : 0, err: o && o.err };
    }).catch(function (e) { return { native: true, dir: s.scratch, err: String(e && e.message || e) } });
  }
  function pickScratch() {
    var n = native();
    if (!n || !n.scratchPick) return Promise.resolve({ ok: false, err: "مش متاح في المتصفح" });
    return n.scratchPick().then(function (r) {
      if (r && r.ok && r.dir) { load().scratch = r.dir; persist(); }
      return r || { ok: false };
    }).catch(function (e) { return { ok: false, err: String(e && e.message || e) } });
  }
  function backupNow() {
    var n = native(), s = load();
    if (!n || !n.scratchWrite || !s.scratch) return Promise.resolve({ ok: false, err: "مفيش قرص عمل" });
    var text = "";
    try { text = (window.__gmSnapshot && window.__gmSnapshot()) || "" } catch (e) { }
    if (!text) return Promise.resolve({ ok: false, err: "مفيش مشروع مفتوح" });
    return n.scratchWrite({ dir: s.scratch, name: "backup.goby", text: text, keepMB: reserve() })
      .then(function (r) { return r || { ok: true } }).catch(function (e) { return { ok: false, err: String(e && e.message || e) } });
  }
  function purgeScratch() {
    var n = native(), s = load();
    if (!n || !n.scratchPurge || !s.scratch) return Promise.resolve({ ok: false });
    return n.scratchPurge(s.scratch).catch(function () { return { ok: false } });
  }

  /* ---------- GPU ---------- */
  function gpuMode() { return load().gpu }
  function setGpu(v) { var s = load(); s.gpu = v === "max" || v === "off" ? v : "auto"; persist(); return s.gpu }
  function probeGPU() {
    var out = { renderer: "", devices: [], feature: null, dec: null, encTest: null, last: window.__lastExport || null };
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl2") || c.getContext("webgl");
      if (gl) {
        var dbg = gl.getExtension("WEBGL_debug_renderer_info");
        out.renderer = (dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || "";
      }
    } catch (e) { }
    var n = native();
    if (n && n.gpu) { try { n.gpu().then(function (o) { if (o) { out.devices = o.devices || []; out.feature = o.feature || null; out.dec = o.dec || null } }) } catch (e) { } }
    return Promise.resolve(out);
  }

  /* ---------- الحالة الحية + التطبيق الفعلي للحد ---------- */
  var level = 0, prevQ = null, lastToast = 0;
  function heapMB() { try { return +(P.stats().heapMB) } catch (e) { return 0 } }
  function state() {
    var used = heapMB(), lim = ramLimit();
    return { level: level, limit: lim, auto: isAuto(), mem: { used: used, total: sys.total, free: sys.free }, at: Date.now() };
  }
  function probeMem() {
    var n = native();
    if (n && n.mem) {
      return n.mem().then(function (m) {
        if (m && m.total) { sys.total = Math.round(m.total / 1024); sys.free = Math.round(m.free / 1024); }
        return sys;
      }).catch(function () { return sys });
    }
    return Promise.resolve(sys);
  }
  function lowerQuality(on) {
    try {
      if (on) {
        if (prevQ === null) prevQ = (window.S && +S.q) || +(localStorage.getItem("goby_pq") || 0) || 0.5;
        if (window.pqSet) window.pqSet(0.35, true);
        else { localStorage.setItem("goby_pq", "0.35"); localStorage.setItem("goby_pq_manual", "1"); }
      } else if (prevQ !== null) {
        if (window.pqSet) window.pqSet(prevQ, true);
        else localStorage.setItem("goby_pq", String(prevQ));
        prevQ = null;
      }
    } catch (e) { }
  }
  function tick() {
    var used = heapMB(), lim = Math.max(1, ramLimit());
    var lv = used >= lim ? 2 : used >= lim * 0.85 ? 1 : 0;
    if (lv === level) return;
    var was = level; level = lv;
    try {
      if (lv === 1) { lowerQuality(true); }
      if (lv === 2) {
        lowerQuality(true);
        try { if (window.S && S.playing && typeof pause === "function") pause() } catch (e) { }
        if (Date.now() - lastToast > 20000) { lastToast = Date.now(); try { toast("وقفت المعاينة: الذاكرة وصلت للحد (" + lim + " م.ب). ارفع الحد من الإعدادات أو اقفل مشاريع تانية.") } catch (e) { } }
      }
      if (lv === 0 && was !== 0) { lowerQuality(false); }
    } catch (e) { }
  }
  try { setInterval(tick, 2000) } catch (e) { }

  /* ---------- الواجهة البرمجية ---------- */
  Object.assign(P, {
    ramLimit: ramLimit, setRam: setRam, recommend: recommend, isAuto: isAuto,
    state: state, probeMem: probeMem,
    reserve: reserve, setReserve: setReserve,
    probeScratch: probeScratch, pickScratch: pickScratch, backupNow: backupNow, purgeScratch: purgeScratch,
    gpuMode: gpuMode, setGpu: setGpu, probeGPU: probeGPU,
    settings: function () { return JSON.parse(JSON.stringify(load())) },
    settingsWhere: function () { return load().src },
    settingsFile: FILE_KEY,
    resetSettings: function () { st = null; try { localStorage.removeItem(KEY) } catch (e) { } }
  });

  /* أول قراءة بتصحّح «الموصى به» من ذاكرة الجهاز الحقيقية بدل تقدير المتصفح */
  probeMem().then(function (m) {
    if (m && m.total) { try { window.dispatchEvent(new CustomEvent("gm:perf-mem", { detail: m })) } catch (e) { } }
  });
})();
