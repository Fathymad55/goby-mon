/* ==========================================================
   st-quran.js — أداة القرآن في استوديو جوبي مون
   نص عثماني من Tanzil (quran.js الموجود في المشروع، بدون أي تعديل)
   تلاوة لكل آية من everyayah.com (ملفات mp3 لكل آية) بتتخزن في الكاش،
   فالتوقيت بيبقى على طول التلاوة الحقيقية مش تقدير، والصوت بيدخل
   المعاينة والتصدير من نفس دالة audioTrack اللي المحرك بينده عليها.
   خلفيات مرسومة بالكود (من غير صور أو حقوق) + خطوط عربية من المشروع.
   ========================================================== */
(function () {
 const ID = "quran";
 const EVERY = "https://everyayah.com/data/";
 /* الأسماء دي اتأكدت واحدة واحدة بطلب حقيقي لملف 001001.mp3 (١١ اسم، واحد رجع 404 فاتشال) */
 const REC = [
  { f: "Alafasy_128kbps", n: "مشاري راشد العفاسي" },
  { f: "Abdul_Basit_Murattal_192kbps", n: "عبد الباسط عبد الصمد (مرتل)" },
  { f: "Husary_128kbps", n: "محمود خليل الحصري" },
  { f: "Minshawy_Murattal_128kbps", n: "محمد صديق المنشاوي" },
  { f: "Abdurrahmaan_As-Sudais_192kbps", n: "عبدالرحمن السديس" },
  { f: "Saood_ash-Shuraym_128kbps", n: "سعود الشريم" },
  { f: "Yasser_Ad-Dussary_128kbps", n: "ياسر الدوسري" },
  { f: "MaherAlMuaiqly128kbps", n: "ماهر المعيقلي" },
  { f: "Muhammad_Ayyoub_128kbps", n: "محمد أيوب" },
  { f: "Hudhaify_128kbps", n: "علي الحذيفي" }
 ];
 /* خطوط عربية محزومة فعلًا في vendor/fonts (مش أسماء على الفاضي): أميري قرآن للنص العثماني،
    أميري النسخي، وكايرو/تجوال للنصوص العادية. لو الخط مش موجود المتصفح بيستبدله بخط عشوائي
    والعلامات بتتبهدل — عشان كده بنحمّل الخط قبل الرسم. */
 const FONTS = [["Noto Naskh Arabic SB", "نسخ نوتو (الأفضل للنص العثماني)"], ["Cairo", "كايرو"], ["Tajawal", "تجوال"]];
 const BGS = [["night", "ليل ونجوم"], ["mosque", "مسجد"], ["orn", "زخرفة إسلامية"], ["paper", "ورق"], ["grad", "تدرّج هادي"]];
 const PAL = [["ذهبي", "#ffe9a8", "#c99b2e"], ["أبيض", "#ffffff", null], ["زمردي", "#dcffe9", "#2e8b57"], ["سماوي", "#dff3ff", "#2f6fa8"], ["وردي هادي", "#ffe4ef", "#a83a63"]];
 const ANI = [["بدون", ""], ["ظهور متدرج", "fadeUp"], ["بوب", "pop"], ["ضباب", "blurIn"]];
 const FRAMES = { reels: { w: 1080, h: 1920 }, wide: { w: 1920, h: 1080 }, square: { w: 1080, h: 1080 } };
 const DEF = {
  frame: "reels", sur: 0, from: 1, to: 3, rec: REC[0].f, font: "Noto Naskh Arabic SB", size: 92,
  pal: 0, bg: "night", ani: "fadeUp", credit: 1, dur: 5
 };
 const BASMALA = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
 const AUD = new Map(); let ACX = null;
 const status = { loading: 0, total: 0, msg: "", error: "", durs: [] };

 function clone(o) { return JSON.parse(JSON.stringify(o)); }
 function pad3(n) { return ("00" + n).slice(-3); }
 function recOf(f) { return REC.find(r => r.f === f) || REC[0]; }
 function book() { return window.QURAN || null; }
 function surahName(i) { const q = book(); if (!q || !q.s[i]) return ""; return String(q.s[i].n || "").replace(/^سُورَةُ\s*/, "").trim(); }
 function surahEn(i) { const q = book(); return q && q.s[i] ? String(q.s[i].e || "") : ""; }
 function ayahText(s, a) { const q = book(); if (!q || !q.s[s] || !q.s[s].a[a - 1]) return ""; return q.s[s].a[a - 1]; }

 function loadBook() {
  return new Promise((res, rej) => {
   if (window.QURAN) return res(window.QURAN);
   const sc = document.createElement("script"); sc.src = "quran.js";
   sc.onload = () => window.QURAN ? res(window.QURAN) : rej(new Error("ملف النص محمّل بس مش مقروء"));
   sc.onerror = () => rej(new Error("تعذر تحميل نص القرآن (quran.js)"));
   document.head.appendChild(sc);
  });
 }
 function actx() {
  if (!ACX) { const C = window.AudioContext || window.webkitAudioContext; ACX = new C(); }
  return ACX;
 }
 function key(rec, s, a) { return rec + "|" + s + "|" + a; }
 function cached(rec, s, a) { return AUD.get(key(rec, s, a)) || null; }

 /* التلاوة: طلب واحد لكل آية، الكاش بيخلي التشغيل التاني أوفلاين */
 async function ayahAudio(rec, s, a) {
  const k = key(rec, s, a);
  if (AUD.has(k)) return AUD.get(k);
  /* p.sur هو فهرس السورة جوّه نص Tanzil (من صفر) — الترقيم في ملفات التلاوة يبدأ من ١ */
  const url = EVERY + rec + "/" + pad3(s + 1) + pad3(a) + ".mp3";
  let ab = null;
  try {
   if (window.caches) {
    const c = await caches.open("goby-quran-v1");
    let r = await c.match(url);
    if (!r) { const net = await fetch(url); if (net && net.ok) { try { await c.put(url, net.clone()) } catch (e) { } r = net } else r = null; }
    if (r && r.ok) ab = await r.arrayBuffer();
   }
  } catch (e) { }
  if (!ab) { const r = await fetch(url); if (!r.ok) throw new Error("ملف التلاوة مش موجود على المصدر (" + r.status + ")"); ab = await r.arrayBuffer(); }
  const buf = await actx().decodeAudioData(ab);
  const v = { buf, dur: buf.duration };
  AUD.set(k, v);
  return v;
 }

 function listOf(p) {
  const q = book(); if (!q || !q.s[p.sur]) return [];
  const n = q.s[p.sur].a.length;
  const a = Math.max(1, Math.min(n, +p.from || 1));
  const b = Math.max(a, Math.min(n, +p.to || a));
  const out = [];
  for (let k = a; k <= b; k++) out.push({ s: p.sur, a: k });
  return out;
 }
 /* التوقيت: من التلاوة الحقيقية لو محمّلة، وإلا تقدير من طول النص (٧٥ مللي للحرف) */
 function durations(p) {
  const list = listOf(p);
  return list.map(it => { const c = cached(p.rec, it.s, it.a); return c ? c.dur : Math.max(1.6, String(ayahText(it.s, it.a)).length * 0.075); });
 }
 function totalDur(p) { return durations(p).reduce((s, v) => s + v, 0); }
 function size(p) { const f = FRAMES[p.frame] || FRAMES.reels; return { w: f.w, h: f.h }; }

 async function ensureAudio(p, onStep) {
  const list = listOf(p);
  status.total = list.length; status.loading = 0; status.error = ""; status.msg = "";
  for (const it of list) {
   if (!cached(p.rec, it.s, it.a)) { try { await ayahAudio(p.rec, it.s, it.a); } catch (e) { status.error = "فشل تحميل الآية " + it.a + ": " + String(e.message || e); break; } }
   status.loading++;
   if (onStep) onStep(status.loading, status.total);
  }
  status.durs = durations(p);
  return { list, durs: status.durs, total: status.durs.reduce((s, v) => s + v, 0) };
 }
 async function audioTrack(p) {
  const list = listOf(p); if (!list.length) return null;
  const items = [];
  for (const it of list) { try { items.push(await ayahAudio(p.rec, it.s, it.a)); } catch (e) { } }
  if (!items.length) return null;
  const sr = 48000, total = items.reduce((s, v) => s + v.dur, 0);
  const oc = new OfflineAudioContext(2, Math.ceil(total * sr) + 1, sr);
  let at = 0;
  for (const v of items) { const src = oc.createBufferSource(); src.buffer = v.buf; src.connect(oc.destination); src.start(at); at += v.dur; }
  return await oc.startRendering();
 }

 /* ---------- الخلفيات (رسم بالكود) ---------- */
 function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
 function bg(x, p, W, H) {
  const t = 0;
  if (p.bg === "paper") {
   const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#f7efe0"); g.addColorStop(1, "#efe2cc");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   x.globalAlpha = .05; x.fillStyle = "#8a6a3a";
   for (let i = 0; i < 220; i++) { const r = 1 + hash(i) * 3; x.beginPath(); x.arc(hash(i + 9) * W, hash(i + 21) * H, r, 0, 7); x.fill(); }
   x.globalAlpha = 1; return;
  }
  if (p.bg === "grad") {
   const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0d2136"); g.addColorStop(.55, "#123a4d"); g.addColorStop(1, "#0a1622");
   x.fillStyle = g; x.fillRect(0, 0, W, H); return;
  }
  if (p.bg === "mosque") {
   const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#101c2c"); g.addColorStop(.62, "#1b2f42"); g.addColorStop(1, "#0a1119");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   /* أفق ومسجد: قباب ومآذن، كله أشكال بسيطة مش صور */
   const base = H * .82, s = Math.min(W, H) / 900;
   x.fillStyle = "#0a1119";
   x.fillRect(0, base, W, H - base);
   const dome = (cx, r) => { x.beginPath(); x.arc(cx, base - r * .15, r, Math.PI, 0); x.fill(); x.fillRect(cx - r, base - r * .15, r * 2, r * .15 + 2); };
   const minaret = (cx, h, w) => { x.fillRect(cx - w / 2, base - h, w, h); x.beginPath(); x.arc(cx, base - h, w * .62, Math.PI, 0); x.fill(); x.beginPath(); x.moveTo(cx, base - h - w * 2.6); x.lineTo(cx - w * .3, base - h - w * .6); x.lineTo(cx + w * .3, base - h - w * .6); x.fill(); };
   dome(W * .5, 150 * s); dome(W * .27, 92 * s); dome(W * .73, 92 * s);
   minaret(W * .14, 210 * s, 16 * s); minaret(W * .86, 210 * s, 16 * s); minaret(W * .38, 160 * s, 12 * s); minaret(W * .62, 160 * s, 12 * s);
   x.globalAlpha = .5; x.fillStyle = "#254a5e";
   for (let i = 0; i < 26; i++) { const w = W / 26; x.fillRect(i * w, base, w * .6, 4 * s); }
   x.globalAlpha = 1; return;
  }
  if (p.bg === "orn") {
   const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * .75);
   g.addColorStop(0, "#12283a"); g.addColorStop(1, "#07111a");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   x.save(); x.translate(W / 2, H / 2);
   x.strokeStyle = "rgba(120,190,190,.13)"; x.lineWidth = Math.max(1.2, Math.min(W, H) / 700);
   const R = Math.min(W, H);
   for (let ring = 1; ring <= 4; ring++) {
    const r = R * .12 * ring, sides = 8 + ring * 2;
    x.beginPath();
    for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 + ring * .12; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
    x.beginPath();
    for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 + ring * .12 + Math.PI / sides; const px = Math.cos(a) * r * .82, py = Math.sin(a) * r * .82; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
   }
   x.restore(); return;
  }
  /* night: تدرّج ليلي + نجوم بتلمع */
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#081221"); g.addColorStop(.55, "#0d2438"); g.addColorStop(1, "#050a11");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
   const sx = hash(i) * W, sy = hash(i + 57) * H * .9, r = .6 + hash(i + 91) * 2.2;
   const tw = .35 + .65 * Math.abs(Math.sin((t + hash(i + 13) * 9) * .7));
   x.globalAlpha = .25 + .6 * tw; x.fillStyle = "#eaf4ff";
   x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  const mg = x.createRadialGradient(W * .78, H * .16, 4, W * .78, H * .16, Math.min(W, H) * .22);
  mg.addColorStop(0, "rgba(220,235,255,.55)"); mg.addColorStop(1, "rgba(220,235,255,0)");
  x.fillStyle = mg; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(232,244,255,.9)"; x.beginPath(); x.arc(W * .78, H * .16, Math.min(W, H) * .055, 0, 7); x.fill();
 }

 /* ---------- الرسم ---------- */
 function wrap(x, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = "";
  for (const w of words) {
   const test = cur ? cur + " " + w : w;
   if (x.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
 }
 /* الخط لازم يكون محمّل قبل ما نرسم على الكانفس، وإلا أول فريم بيطلع بخط بديل */
 const loaded = new Set();
 function q(f){ return '"' + f + '"' }
 function preloadFont(fam, px) {
  const k = fam + "|" + px;
  if (loaded.has(k) || !document.fonts) return;
  loaded.add(k);
  try { document.fonts.load("700 " + (px || 64) + "px " + fam).catch(function () { }); } catch (e) { }
 }
 function render(cv, p, t) {
  const T = size(p);
  if (cv.width !== T.w || cv.height !== T.h) { cv.width = T.w; cv.height = T.h; }
  const x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowColor = "transparent";
  const W = T.w, H = T.h, portrait = H >= W;
  bg(x, p, W, H);
  if (!book()) {
   x.fillStyle = "#fff"; x.font = "700 " + Math.round(H * .035) + "px CairoSB, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
   x.fillText("بنحمّل نص القرآن…", W / 2, H / 2); return;
  }
  const durs = durations(p), list = listOf(p);
  const total = durs.reduce((s, v) => s + v, 0) || 1;
  const tt = Math.max(0, Math.min(total - 0.001, t));
  let acc = 0, idx = 0, local = 0;
  for (let i = 0; i < durs.length; i++) { if (tt < acc + durs[i] || i === durs.length - 1) { idx = i; local = Math.max(0, tt - acc); break; } acc += durs[i]; }
  const it = list[idx]; if (!it) return;
  const pal = PAL[Math.min(PAL.length - 1, +p.pal || 0)];
  const sizePx = Math.round(Math.max(18, Math.min(240, +p.size || 92)) * (portrait ? W / 1080 : H / 1080) * (portrait ? 1 : .92));
  const fam = (FONTS.find(f => f[0] === p.font) || FONTS[0])[0];
  preloadFont(fam, sizePx);

  /* حركة دخول الآية */
  const dur = durs[idx] || 3, prog = Math.max(0, Math.min(1, local / Math.min(1.1, dur * .6)));
  const ease = 1 - Math.pow(1 - prog, 3);
  let alpha = 1, dy = 0, scale = 1, blur = 0;
  if (p.ani === "fadeUp") { alpha = ease; dy = (1 - ease) * sizePx * .35; }
  else if (p.ani === "pop") { alpha = Math.min(1, prog * 2.2); scale = .86 + .14 * (1 + Math.sin(prog * Math.PI) * .06); }
  else if (p.ani === "blurIn") { alpha = ease; blur = (1 - ease) * 10; }

  /* اسم السورة فوق */
  x.save(); x.globalAlpha = .92; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + Math.round(sizePx * .34) + "px CairoSB, sans-serif";
  x.fillStyle = pal[1]; x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = sizePx * .18;
  const topY = portrait ? H * .12 : H * .13;
  x.fillText("سورة " + surahName(p.sur), W / 2, topY);
  x.restore();

  /* نص الآية — بيتصغّر تلقائيًا لحد ما يدخل في المساحة (آية طويلة زي آية الكرسي ما تطلعش بره الكادر) */
  const maxW = portrait ? W * .82 : W * .62;
  const availH = H * (portrait ? .58 : .54);
  let px = sizePx, lines = [];
  for (let guard = 0; guard < 14; guard++) {
   x.save(); x.direction = "rtl"; x.font = "700 " + px + "px " + q(fam) + ", serif";
   lines = wrap(x, ayahText(it.s, it.a), maxW); x.restore();
   if (lines.length * px * 1.62 <= availH || px <= 22) break;
   px = Math.max(22, Math.round(px * .9));
  }
  x.save();
  x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + px + "px " + q(fam) + ", serif";
  const lh = px * 1.62, blockH = lines.length * lh;
  const cy = portrait ? H * .5 : H * .52;
  x.globalAlpha = alpha;
  x.translate(W / 2, cy + dy); x.scale(scale, scale);
  if (blur) { try { x.filter = "blur(" + blur.toFixed(1) + "px)"; } catch (e) { } }
  x.fillStyle = pal[1];
  x.shadowColor = pal[2] || "rgba(0,0,0,.6)"; x.shadowBlur = px * (pal[2] ? .22 : .3);
  const startY = -blockH / 2 + lh / 2;
  for (let i = 0; i < lines.length; i++) x.fillText(lines[i], 0, startY + i * lh);
  x.restore();

  /* رقم الآية */
  x.save(); x.globalAlpha = .95; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + Math.round(px * .3) + "px CairoSB, sans-serif";
  x.fillStyle = pal[1];
  const numY = Math.min(H * .88, cy + blockH / 2 + px * (portrait ? .75 : .62));
  x.strokeStyle = pal[2] || "rgba(255,255,255,.6)"; x.lineWidth = Math.max(1.5, px * .035);
  const r = px * .46;
  x.beginPath(); x.arc(W / 2, numY, r, 0, 7); x.stroke();
  x.fillText(String(it.a), W / 2, numY + px * .01);
  x.restore();

  /* البسملة لو أول آية في سورة مش الفاتحة ومش التوبة */
  if (it.a === 1 && p.sur !== 0 && p.sur !== 8) {
   x.save(); x.globalAlpha = .8; x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
   x.font = "700 " + Math.round(sizePx * .3) + "px " + q(fam) + ", serif"; x.fillStyle = pal[1];
   x.fillText(BASMALA, W / 2, topY + sizePx * .85);
   x.restore();
  }

  /* كارت المصدر في آخر ثانية ونص */
  if (+p.credit) {
   const creditIn = 1.6;
   if (t > total - creditIn) {
    const a = Math.max(0, Math.min(1, (t - (total - creditIn)) / .5));
    x.save(); x.globalAlpha = a * .92; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "700 " + Math.round(sizePx * .19) + "px CairoSB, sans-serif"; x.fillStyle = pal[1];
    x.fillText("نص القرآن: Tanzil Project — CC BY 3.0 · التلاوة: " + recOf(p.rec).n + " — everyayah.com", W / 2, H * .93);
    x.restore();
   }
  }
 }

 /* ---------- الواجهة ---------- */
 function ui(h, ctx) {
  const p = ctx.get();
  const q = book();
  const surOpts = q ? q.s.map((s, i) => `<option value="${i}" ${i === +p.sur ? "selected" : ""}>${i + 1}. ${String(s.n || "").replace(/^سُورَةُ\s*/, "")}</option>`).join("") : "";
  const seg = (id, arr, cur) => `<div class="ds-seg" id="${id}">${arr.map(([v, l]) => `<button data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sel = (id, arr, cur) => `<select class="ds-in" id="${id}">${arr.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const nA = q && q.s[p.sur] ? q.s[p.sur].a.length : 7;
  h.innerHTML = `
   <label class="ds-lab">المقاس</label>${seg("qFr", [["reels", "ريلز 9:16"], ["wide", "عريض 16:9"], ["square", "مربع"]], p.frame)}
   <label class="ds-lab">السورة</label><select class="ds-in" id="qSur">${surOpts || '<option>بنحمّل النص…</option>'}</select>
   <div class="ds-row"><div><label class="ds-lab">من آية</label><input class="ds-in" type="number" id="qFrom" min="1" max="${nA}" value="${p.from}"></div>
   <div><label class="ds-lab">لآية</label><input class="ds-in" type="number" id="qTo" min="1" max="${nA}" value="${p.to}"></div></div>
   <p class="ds-note" style="margin:2px 0 6px">السورة فيها ${nA} آية.</p>
   <label class="ds-lab">القارئ (تلاوة حقيقية لكل آية)</label>${sel("qRec", REC.map(r => [r.f, r.n]), p.rec)}
   <label class="ds-lab">الخط</label>${sel("qFont", FONTS, p.font)}
   <div class="ds-row"><div><label class="ds-lab">حجم الخط</label><input class="ds-in" type="number" id="qSize" min="20" max="240" value="${p.size}"></div>
   <div><label class="ds-lab">لون النص</label>${sel("qPal", PAL.map((v, i) => [i, v[0]]), p.pal)}</div></div>
   <label class="ds-lab">الخلفية</label>${sel("qBg", BGS, p.bg)}
   <label class="ds-lab">حركة النص</label>${sel("qAni", ANI.map((v, i) => [v[1], v[0]]), p.ani)}
   <label class="ds-chk"><input type="checkbox" id="qCred" ${+p.credit ? "checked" : ""}> كارت المصدر (Tanzil + القارئ) في آخر الفيديو</label>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="qLoad">حمّل التلاوة واضبط التوقيت</button></div>
   <div class="ds-note" id="qSt">${status.msg || "التلاوة بتتحمّل مرة واحدة وبتتخزن، وبعدها بتشتغل من غير إنترنت."}</div>
   <p class="ds-note" style="margin-bottom:0">النص من Tanzil (CC BY 3.0) بدون أي تعديل. الصوت من everyayah.com. المعاينة والتصدير بيستخدموا نفس التوقيت ونفس البافر.</p>`;
  const st = h.querySelector("#qSt");
  const setDur = (d) => { ctx.set({ dur: d }, true); const el = document.querySelector("#stDur"); if (el) el.value = String(d); if (window.STU) STU.dur = d; };
  const changed = () => { ui(h, ctx) };
  h.querySelectorAll("#qFr button").forEach(b => b.onclick = () => { ctx.set({ frame: b.dataset.v }, true); changed(); });
  const bind = (id, key, cast) => { const e = h.querySelector(id); if (e) e.onchange = () => { ctx.set({ [key]: cast ? cast(e.value) : e.value }, true); changed(); } };
  bind("#qSur", "sur", Number); bind("#qRec", "rec"); bind("#qFont", "font"); bind("#qPal", "pal", Number); bind("#qBg", "bg"); bind("#qAni", "ani");
  const from = h.querySelector("#qFrom"), to = h.querySelector("#qTo"), sz = h.querySelector("#qSize"), cr = h.querySelector("#qCred");
  if (from) from.onchange = () => ctx.set({ from: Math.max(1, Math.min(nA, +from.value || 1)) }, true);
  if (to) to.onchange = () => ctx.set({ to: Math.max(1, Math.min(nA, +to.value || 1)) }, true);
  if (sz) sz.onchange = () => ctx.set({ size: Math.max(20, Math.min(240, +sz.value || 92)) }, true);
  if (cr) cr.onchange = () => ctx.set({ credit: cr.checked ? 1 : 0 }, true);
  const ld = h.querySelector("#qLoad");
  if (ld) ld.onclick = async () => {
   ld.disabled = true;
   const say = (a, b) => { if (st) st.textContent = "بحمّل التلاوة… " + a + " من " + b; };
   say(0, listOf(p).length);
   try {
    const r = await ensureAudio(p, say);
    const tot = Math.ceil(r.total);
    setDur(Math.max(2, tot));
    if (st) st.textContent = status.error ? status.error : ("جاهز: " + r.list.length + " آية، التلاوة " + r.total.toFixed(1) + " ثانية. المدة اتظبطت على " + Math.max(2, tot) + " ث.");
   } catch (e) { if (st) st.textContent = "فشل التحميل: " + String(e.message || e); }
   ld.disabled = false;
  };
  /* النص نفسه (1.35MB) بيتحمّل هنا؛ من غيره القائمة تفضل «بنحمّل النص…» والكليب بيتضاف بلا آيات */
  if (!book()) {
   loadBook().then(() => { ui(h, ctx); })
    .catch(() => { if (st) st.textContent = "تعذر تحميل نص القرآن — محتاج اتصال بالإنترنت مرة واحدة"; });
  }
  /* أول ما تفتح الأداة: نحمّل التلاوة لو الكاش فاضي، عشان التوقيت يبقى حقيقي */
  if (book() && listOf(p).some(it => !cached(p.rec, it.s, it.a))) {
   ensureAudio(p, (a, b) => { if (st && document.body.contains(st)) st.textContent = "بحمّل التلاوة… " + a + " من " + b; })
    .then(r => { if (r && r.total) { setDur(Math.max(2, Math.ceil(r.total)));
     const s2 = document.querySelector("#qSt");
     if (s2) s2.textContent = status.error ? status.error : ("جاهز: " + r.list.length + " آية، التلاوة " + r.total.toFixed(1) + " ثانية. المدة " + Math.max(2, Math.ceil(r.total)) + " ث."); } })
    .catch(e => { if (st) st.textContent = "محتاج إنترنت لتحميل التلاوة مرة واحدة: " + String(e.message || e); });
  }
 }

 if (window.STC) STC.reg({
  id: ID, name: "القرآن الكريم", cat: "قرآن", icon: (window.IG ? IG("note", 16) : "◆"),
  desc: "آيات بالنص العثماني مع تلاوة حقيقية لكل آية، خلفيات وخطوط عربية، ريلز وعريض، والتصدير زي المعاينة",
  help: "اختار السورة والآيات والقارئ. التلاوة بتتحمّل مرة واحدة وبتتخزن، والمدة والتوقيت بيظبطوا على طول التلاوة.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui,
  audioTrack: audioTrack, primeOne: function () { }, destroy: function () { }
 });
 window.QURANTOOL = { render, audioTrack, ensureAudio, durations, totalDur, listOf, DEF, REC, FONTS, BGS, PAL, ANI, status, cache: AUD, size, loadBook };
})();
