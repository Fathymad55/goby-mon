/* ==========================================================
   st-papermorph.js — لوحة Papermorph جوّه استوديو جوبي مون
   Papermorph بيطلّع ملفين لكل مشهد: chNN.mp4 (فيديو) و chNN.srt (ترجمة).
   اللوحة دي بتاخدهم، بتنضّف الترجمة من علامة U+200F اللي الـpipeline بيحطها
   (المحرك مش بينضّفها، واتأكدت إنها بتفضل في النص لو دخلت زي ما هي)،
   وبعدين بتستورد الاتنين على التايم لاين من مسار الاستيراد الرسمي في البرنامج.
   مفيش سيك على الفيديو فريم فريم: القياس على MP4 حقيقي طلع ١٧٠ مللي
   للسيك الواحد (وسطي)، يعني تصدير ٣٠ فريم/ث بيبقى أبطأ ٥ مرات من الكليب.
   ========================================================== */
(function () {
 const ID = "papermorph";
 const DEF = { a: "", b: "", dur: 1.6, dir: "l", shadow: 1, tint: "#f4efe3", note: "" };
 const LAST = { video: "", dur: 0, cues: 0, clips: 0, media: 0, msg: "" };

 function clone(o) { return JSON.parse(JSON.stringify(o)); }
 function stripRTL(t) { return String(t || "").replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, ""); }
 function cueTimes(srt) {
  const re = /(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/g;
  const out = []; let m;
  while ((m = re.exec(String(srt || "")))) {
   const a = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
   const b = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000;
   out.push({ a, b });
  }
  return out;
}
function size() { return { w: 1080, h: 1080 }; }

/* ---- محرك المورف: صفحة ورق بتتطبق وتكشف المشهد اللي بعدها ---- */
const IMGC = {};
function imgFor(src) {
  if (!src) return null;
  let e = IMGC[src];
  if (!e) { e = new Image(); e.src = src; IMGC[src] = e; }
  return (e.complete && e.naturalWidth) ? e : null;
}
function drawCover(x, im, W, H) {
  if (!im) return;
  const k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  const w = im.naturalWidth * k, h = im.naturalHeight * k;
  x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}
function easeInOut(q) { return q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2; }

function render(cv, p, t) {
  p = Object.assign({}, DEF, p || {});
  const W = cv.width, H = cv.height, x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  const A = imgFor(p.a), B = imgFor(p.b);
  if (!A && !B) {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#101c2a"); g.addColorStop(1, "#1b2b3a");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#dbeafe";
    x.font = "700 " + Math.round(H * .045) + "px CairoSB, sans-serif";
    x.fillText("Papermorph", W / 2, H * .42);
    x.font = "700 " + Math.round(H * .024) + "px CairoSB, sans-serif"; x.fillStyle = "#8fb0cc";
    x.fillText("حط صورتين فوق وشوف الورقة بتطبق بينهم", W / 2, H * .5);
    return;
  }
  const dur = Math.max(.2, +p.dur || 1.6);
  const q = easeInOut(Math.max(0, Math.min(1, (t || 0) / dur)));
  const dir = p.dir || "l";
  const sh = p.shadow == null ? 1 : Math.max(0, Math.min(2, +p.shadow));

  if (A) drawCover(x, A, W, H);
  else { x.fillStyle = "#0d1420"; x.fillRect(0, 0, W, H); }
  if (!B) return;

  const fw = (dir === "l" || dir === "r" ? W : H) * .16 * Math.sin(Math.PI * Math.max(.001, Math.min(.999, q)));
  x.save();
  if (dir === "l" || dir === "r") {
    const edge = dir === "l" ? W * q : W * (1 - q);
    x.beginPath();
    if (dir === "l") x.rect(0, 0, edge, H); else x.rect(edge, 0, W - edge, H);
    x.clip();
    drawCover(x, B, W, H);
    x.restore();
    const gx = x.createLinearGradient(dir === "l" ? edge - fw : edge + fw, 0, edge, 0);
    gx.addColorStop(0, "rgba(0,0,0,0)");
    gx.addColorStop(1, "rgba(0,0,0," + (0.5 * sh).toFixed(3) + ")");
    x.fillStyle = gx;
    x.fillRect(dir === "l" ? edge - fw : edge, 0, fw, H);
    x.fillStyle = p.tint || "#f4efe3";
    x.globalAlpha = .55;
    x.fillRect(dir === "l" ? edge - 2 : edge, 0, 2, H);
    x.globalAlpha = 1;
  } else {
    const edge = dir === "u" ? H * q : H * (1 - q);
    x.beginPath();
    if (dir === "u") x.rect(0, 0, W, edge); else x.rect(0, edge, W, H - edge);
    x.clip();
    drawCover(x, B, W, H);
    x.restore();
    const gy = x.createLinearGradient(0, dir === "u" ? edge - fw : edge + fw, 0, edge);
    gy.addColorStop(0, "rgba(0,0,0,0)");
    gy.addColorStop(1, "rgba(0,0,0," + (0.5 * sh).toFixed(3) + ")");
    x.fillStyle = gy;
    x.fillRect(0, dir === "u" ? edge - fw : edge, W, fw);
    x.fillStyle = p.tint || "#f4efe3";
    x.globalAlpha = .55;
    x.fillRect(0, dir === "u" ? edge - 2 : edge, W, 2);
    x.globalAlpha = 1;
  }
}
/* الاستيراد: نفس مسار البرنامج (فيديو -> مكتبة الميديا، srt -> كليبات ترجمة) */
async function importPair(videoFile, srtFile, onMsg) {
  const say = m => { LAST.msg = m; if (onMsg) onMsg(m); };
  if (!videoFile || !srtFile) throw new Error("اختار ملف MP4 وملف SRT");
  const raw = await srtFile.text();
  const clean = stripRTL(raw);
  const removed = (raw.match(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g) || []).length;
  const cues = cueTimes(clean);
  const cleanFile = new File([clean], srtFile.name, { type: srtFile.type || "application/x-subrip" });
  say("بستورد الفيديو والترجمة…");
  if (typeof window.importFiles !== "function") throw new Error("مسار الاستيراد في البرنامج مش متاح");
  /* S معرّفة في app.js بـlet فمش على window — بنوصلها بالاسم مع حماية */
  const ST = (function () { try { return (typeof S !== "undefined" && S) ? S : null } catch (e) { return null } })();
  const before = { media: (ST && ST.media ? ST.media.length : 0), clips: (ST && ST.clips ? ST.clips.length : 0) };
  await window.importFiles([videoFile, cleanFile]);
  const after = { media: (ST && ST.media ? ST.media.length : 0), clips: (ST && ST.clips ? ST.clips.length : 0) };
  const v = ((ST && ST.media) || []).find(m => m && m.name === videoFile.name);
  LAST.video = videoFile.name; LAST.dur = v && v.dur ? +(+v.dur).toFixed(2) : 0; LAST.cues = cues.length;
  LAST.media = after.media - before.media; LAST.clips = after.clips - before.clips;
  const lastCue = cues.length ? cues[cues.length - 1].b : 0;
  const warn = [];
  if (!LAST.media) warn.push("الفيديو ماتضافش لمكتبة الميديا");
  if (cues.length && LAST.dur && lastCue > LAST.dur + .25) warn.push("آخر ترجمة عند " + lastCue.toFixed(1) + "ث أطول من الفيديو (" + LAST.dur + "ث)");
  if (!cues.length) warn.push("الـSRT مفيهوش ولا سطر ترجمة");
  say((LAST.media ? "الفيديو دخل المكتبة (" + LAST.dur + "ث). " : "") + (LAST.clips ? "اتضاف " + LAST.clips + " سطر ترجمة. " : "") + (removed ? "اتشالت " + removed + " علامة اتجاه مخفية من الترجمة." : "") + (warn.length ? " ⚠ " + warn.join(" · ") : ""));
  return { dur: LAST.dur, cues: cues.length, clips: LAST.clips, media: LAST.media, removed, warn };
}
function ui(h, ctx) {
  const p = ctx.get();
  const dirLbl = { l: "من اليمين للشمال", r: "من الشمال لليمين", u: "من تحت لفوق", d: "من فوق لتحت" };
  h.innerHTML = `
   <label class="ds-lab">المشهد الأول (صورة)</label><input class="ds-in" type="file" id="pmA" accept="image/*">
   <label class="ds-lab">المشهد التاني (صورة)</label><input class="ds-in" type="file" id="pmB" accept="image/*">
   <div class="ds-row" style="margin-top:6px">
     <div><label class="ds-lab">مدة الطية <b id="pmDurV">${(+p.dur || 1.6).toFixed(1)}ث</b></label><input type="range" id="pmDur" min="0.3" max="6" step="0.1" value="${+p.dur || 1.6}"></div>
     <div><label class="ds-lab">اتجاه الطية</label><select class="ds-in" id="pmDir">${Object.keys(dirLbl).map(k => `<option value="${k}" ${(p.dir || "l") === k ? "selected" : ""}>${dirLbl[k]}</option>`).join("")}</select></div>
   </div>
   <label class="ds-lab">قوة الظل <b id="pmShV">${(+p.shadow == null ? 1 : +p.shadow).toFixed(1)}</b></label><input type="range" id="pmSh" min="0" max="2" step="0.1" value="${+p.shadow == null ? 1 : +p.shadow}">
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="pmAdd">أضف للتايم لاين</button></div>
   <p class="ds-note" id="pmMorphSt">${p.a && p.b ? "الصورتين جاهزين — دوس «أضف للتايم لاين» وشوف الطية في البريفيو." : "حط صورتين، وظبّط المدة والاتجاه، وبعدها ضيفه على التايم لاين."}</p>
   <hr style="border:0;border-top:1px solid #ffffff1a;margin:10px 0">
   <label class="ds-lab">فيديو المشهد (chNN.mp4)</label><input class="ds-in" type="file" id="pmV" accept="video/mp4,video/*">
   <label class="ds-lab">الترجمة (chNN.srt)</label><input class="ds-in" type="file" id="pmS" accept=".srt,text/plain">
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="pmGo">استورد على التايم لاين</button></div>
   <div class="ds-note" id="pmSt">${LAST.msg || "اختار ملفي المشهد من Papermorph، واللوحة بتنضّف الترجمة وتستوردهم على التايم لاين."}</div>
   <p class="ds-note" style="margin-bottom:0">الفيديو بيدخل مكتبة الميديا والترجمة بتتحوّل كليبات نص على التايم لاين. علامة U+200F اللي بتيجي من الـpipeline بتتشال قبل الاستيراد.</p>`;
  const st = h.querySelector("#pmSt"), v = h.querySelector("#pmV"), s = h.querySelector("#pmS"), go = h.querySelector("#pmGo");
  const morphSt = h.querySelector("#pmMorphSt");
  const durEl = h.querySelector("#pmDur"), durV = h.querySelector("#pmDurV");
  const shEl = h.querySelector("#pmSh"), shV = h.querySelector("#pmShV");
  const dirEl = h.querySelector("#pmDir");
  const readImg = (file, key) => {
   if (!file) return;
   const r = new FileReader();
   r.onload = () => { ctx.set({ [key]: r.result }); if (morphSt) morphSt.textContent = (key === "a" ? "المشهد الأول" : "المشهد التاني") + " اتظبط: " + file.name; };
   r.readAsDataURL(file);
  };
  const aEl = h.querySelector("#pmA"), bEl = h.querySelector("#pmB");
  if (aEl) aEl.onchange = () => readImg(aEl.files && aEl.files[0], "a");
  if (bEl) bEl.onchange = () => readImg(bEl.files && bEl.files[0], "b");
  if (durEl) durEl.oninput = () => { const d = +durEl.value; durV.textContent = d.toFixed(1) + "ث"; ctx.set({ dur: d }); };
  if (shEl) shEl.oninput = () => { const d = +shEl.value; shV.textContent = d.toFixed(1); ctx.set({ shadow: d }); };
  if (dirEl) dirEl.onchange = () => ctx.set({ dir: dirEl.value });
  const add = h.querySelector("#pmAdd");
  if (add) add.onclick = () => {
   const q = ctx.get();
   if (!q.a || !q.b) { if (morphSt) morphSt.textContent = "محتاج صورتين الأول (المشهد الأول والمشهد التاني)."; return; }
   try {
    const c = window.STCLIP && STCLIP.addToTimeline({ tool: ID, params: JSON.parse(JSON.stringify(q)), dur: Math.max(1, +q.dur || 1.6) });
    if (morphSt) morphSt.textContent = c ? "اتضاف على التايم لاين (" + (+q.dur || 1.6).toFixed(1) + "ث) — حرّك المؤشر على الكليب عشان تشوف الطية." : "مفيش مسار استوديو فاضي.";
   } catch (e) { if (morphSt) morphSt.textContent = "فشل: " + String(e.message || e); }
  };
  if (go) go.onclick = async () => {
   go.disabled = true;
   try {
    const r = await importPair(v.files && v.files[0], s.files && s.files[0], m => { if (st) st.textContent = m; });
    if (st) st.textContent = LAST.msg;
    if (r.clips) { try { if (window.buildTL) buildTL(); if (window.insp) insp(); if (window.req) req(); } catch (e) { } }
   } catch (e) { if (st) st.textContent = "فشل الاستيراد: " + String(e.message || e); }
   go.disabled = false;
  };
  void p;
}

 if (window.STC) STC.reg({
  id: ID, name: "Papermorph", cat: "أدوات", icon: (window.IG ? IG("film", 16) : "◆"),
  desc: "طية ورق بين صورتين (مورف) + استيراد مشهد Papermorph (MP4 + SRT) على التايم لاين",
  help: "فوق: حط صورتين وبينهم طية ورق — ظبّط المدة والاتجاه وقوة الظل ودوس «أضف للتايم لاين». تحت: استيراد مشهد Papermorph (MP4 + SRT) مع تنضيف علامات الاتجاه المخفية.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui, destroy: function () { }
 });
 window.PAPERMORPH = { importPair, stripRTL, cueTimes, LAST };
})();
