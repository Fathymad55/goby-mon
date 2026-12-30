/* ==========================================================
   st-handwrite.js — قسم الكتابة اليدوية
   نص بيتكتب قدامك بالحرف أو بالكلمة، بخطوط حرّة (Aref Ruqaa / Katibeh / Lateef
   للعربي، Caveat / Dancing Script / Indie Flower للإنجليزي)، مع سنّ قلم بيتحرك
   على السطر وورق/سبورة، وحبيبات حبر — مش نص بيظهر بتلاشي.
   التوقيت محسوب من عرض الحروف الحقيقي (measureText لكل بادئة)، فالكتابة بتخلص
   مع آخر مدة الكليب بالظبط، ونفس الكود بيرسم في المعاينة والتصدير.
   ========================================================== */
(function () {
 const ID = "handwrite";
 const FONTS = [
  ["Aref Ruqaa HW", "رقعة (قلم حر)", 700],
  ["Katibeh HW", "كاتبة (خط يد عربي)", 400],
  ["Lateef HW", "لطيف (نسخ سريع)", 400],
  ["Caveat HW", "Caveat (إنجليزي يد)", 700],
  ["Dancing Script HW", "Dancing Script", 700],
  ["Indie Flower HW", "Indie Flower", 400]
 ];
 const BGS = [["paper", "ورق أبيض"], ["cream", "ورق كريمي"], ["board", "سبورة سودا"], ["dark", "غامق"], ["none", "شفاف"]];
 const INKS = [["#1b2a4a", "حبر أزرق"], ["#111111", "حبر أسود"], ["#7a1f1f", "حبر أحمر"], ["#0f5132", "حبر أخضر"], ["#ffffff", "طباشير أبيض"]];
 const MODES = [["letter", "حرف حرف"], ["word", "كلمة كلمة"], ["line", "سطر سطر"]];
 const FRAMES = { reels: { w: 1080, h: 1920 }, wide: { w: 1920, h: 1080 }, square: { w: 1080, h: 1080 } };
 const DEF = {
  frame: "reels", text: "اكتب هنا… والكلام بيظهر حرف حرف كأنه بيتكتب بقلم", font: "Aref Ruqaa HW", size: 96,
  ink: 0, bg: "paper", mode: "letter", dur: 6, align: "right", lineH: 1.5, jitter: 1, pen: 1, penSize: 1,
  margin: 0.09, showLine: 0, speed: 1, camMode: "none", camDist: 1, camX: 0, camY: 0
 };
 const loaded = new Set();
 function q(f) { return '"' + f + '"'; }
 function preload(fam, px) { const k = fam + "|" + px; if (loaded.has(k) || !document.fonts) return; loaded.add(k); try { document.fonts.load("700 " + px + "px " + q(fam)).catch(function () { }); } catch (e) { } }
 function clone(o) { return JSON.parse(JSON.stringify(o)); }
 function size(p) { const f = FRAMES[p.frame] || FRAMES.reels; return { w: f.w, h: f.h }; }
 function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

 function bgPaint(x, p, W, H) {
  if (p.bg === "none") return;
  if (p.bg === "board") { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1d2a26"); g.addColorStop(1, "#16211d"); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else if (p.bg === "dark") { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0d1220"); g.addColorStop(1, "#141c2c"); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  else {
   const base = p.bg === "cream" ? ["#fbf6e9", "#f3e9d2"] : ["#ffffff", "#f4f4f4"];
   const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
   x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  /* حبيبات ورق خفيفة */
  const n = Math.round(W * H / 9000);
  for (let i = 0; i < n; i++) {
   x.globalAlpha = .03 + hash(i + 3) * .05;
   x.fillStyle = hash(i + 11) > .5 ? "#000" : "#fff";
   const r = .6 + hash(i + 7) * 1.8;
   x.fillRect(hash(i) * W, hash(i + 31) * H, r, r);
  }
  x.globalAlpha = 1;
 }

 /* تقسيم النص لسطور بحسب العرض المتاح بالخط المختار */
 function layout(x, p, W, maxW) {
  const fam = (FONTS.find(f => f[0] === p.font) || FONTS[0])[0];
  const wt = (FONTS.find(f => f[0] === p.font) || FONTS[0])[2] || 400;
  const px = Math.round(p.size * (W / 1080));
  x.font = wt + " " + px + "px " + q(fam) + ", serif";
  const paras = String(p.text || "").split("\n");
  const lines = [];
  for (const para of paras) {
   const words = para.split(/\s+/).filter(Boolean);
   if (!words.length) { lines.push(""); continue; }
   let cur = "";
   for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (x.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
   }
   if (cur) lines.push(cur);
  }
  return { lines, px, fam, wt };
 }

 /* طول كل بادئة من السطر — ده اللي بيحدد مكان سن القلم بدقة */
 function prefixWidths(x, lines) {
  const out = [];
  for (const ln of lines) {
   const arr = [];
   for (let i = 0; i <= ln.length; i++) arr.push(x.measureText(ln.slice(0, i)).width);
   out.push(arr);
  }
  return out;
 }

 const OFF = { c: null, w: 0, h: 0 };
 function offCanvas(W, H) {
  if (!OFF.c) OFF.c = document.createElement("canvas");
  if (OFF.w !== W || OFF.h !== H) { OFF.c.width = W; OFF.c.height = H; OFF.w = W; OFF.h = H; }
  return OFF.c;
 }

 /* المشهد كامل (ورق + نص + قلم) في إحداثيات الشاشة قبل الكاميرا */
 function drawScene(x, p, t, W, H) {
  bgPaint(x, p, W, H);
  const mg = W * Math.max(.02, Math.min(.3, +p.margin || .09));
  const maxW = W - mg * 2;
  const L = layout(x, p, W, maxW);
  preload(L.fam, L.px);
  const pre = prefixWidths(x, L.lines);
  const lh = L.px * (p.lineH || 1.5);
  const totalH = L.lines.length * lh;
  const startY = H / 2 - totalH / 2 + L.px * .82;
  const dur = Math.max(1, +p.dur || 6);
  const spd = Math.max(.1, +p.speed || 1);
  const prog = Math.max(0, Math.min(1, (t || 0) * spd / dur));
  const widths = pre.map(a => a[a.length - 1] || 0);
  const total = widths.reduce((s, v) => s + v, 0) || 1;
  let budget = prog * total;
  const ink = INKS[Math.min(INKS.length - 1, +p.ink || 0)][0];
  const wt = L.wt;
  let pen = null;

  x.save();
  x.direction = "rtl"; x.textBaseline = "alphabetic";
  x.font = wt + " " + L.px + "px " + q(L.fam) + ", serif";
  x.fillStyle = ink;
  for (let li = 0; li < L.lines.length; li++) {
   const line = L.lines[li];
   if (!line) continue;
   const y = startY + li * lh;
   const wFull = widths[li];
   const shownW = Math.min(wFull, Math.max(0, budget));
   budget -= shownW;
   if (shownW <= 0) break;
   const rtl = /[\u0600-\u06FF]/.test(line);
   const x0 = rtl ? W - mg : mg;
   const dir = rtl ? -1 : 1;
   let cut = shownW;
   if (p.mode === "word" && shownW < wFull) {
    const words = line.split(/(\s+)/);
    let acc = "";
    for (const w of words) { const nx = acc + w; const ww = x.measureText(nx).width; if (ww > shownW) break; acc = nx; }
    cut = x.measureText(acc).width;
   }
   x.save();
   x.beginPath();
   if (rtl) x.rect(x0 - cut, y - L.px * 1.25, cut + 2, L.px * 1.7);
   else x.rect(x0 - 2, y - L.px * 1.25, cut + 2, L.px * 1.7);
   x.clip();
   const jx = (p.jitter ? (hash(li * 13 + Math.floor(t * 9)) - .5) * 1.6 : 0);
   const jy = (p.jitter ? (hash(li * 29 + Math.floor(t * 9)) - .5) * 1.6 : 0);
   x.textAlign = rtl ? "right" : "left";
   x.fillText(line, x0 + jx, y + jy);
   x.restore();
   if (shownW < wFull) pen = { x: x0 + dir * cut, y: y };
   if (shownW >= wFull && li === L.lines.length - 1) pen = null;
  }
  x.restore();

  if (+p.showLine) {
   x.save(); x.globalAlpha = .25; x.strokeStyle = ink; x.lineWidth = Math.max(1, L.px * .02);
   for (let li = 0; li < L.lines.length; li++) { const y = startY + li * lh + L.px * .18; x.beginPath(); x.moveTo(mg * .6, y); x.lineTo(W - mg * .6, y); x.stroke(); }
   x.restore();
  }
  return { pen, px: L.px, prog };
 }

 /* الكاميرا: none / follow / letter / free — كلها اشتغالة تحويل على المشهد نفسه */
 function camera(p, W, H, pen, prog) {
  const mode = p.camMode || "none";
  const z = Math.max(.4, Math.min(4, +p.camDist || 1));
  if (mode === "none" || !pen) return { s: 1, tx: 0, ty: 0 };
  if (mode === "free") {
   return { s: z, tx: W / 2 - (W / 2 + (+p.camX || 0)) * z, ty: H / 2 - (H / 2 + (+p.camY || 0)) * z };
  }
  const s = mode === "letter" ? z * 1.7 : z;
  /* نقطة الاهتمام: سن القلم نفسه، وبنثبته في نص الكادر */
  let fx = pen.x, fy = pen.y;
  let tx = W / 2 - fx * s, ty = H / 2 - fy * s;
  /* منسيبش الكادر يطلع بره الورقة لو المشهد أكبر من الشاشة */
  const maxTx = 0, minTx = W - W * s;
  const maxTy = 0, minTy = H - H * s;
  if (s > 1) { tx = Math.max(minTx, Math.min(maxTx, tx)); ty = Math.max(minTy, Math.min(maxTy, ty)); }
  return { s, tx, ty };
 }

 function render(cv, p, t) {
  const T = size(p);
  if (cv.width !== T.w || cv.height !== T.h) { cv.width = T.w; cv.height = T.h; }
  const W = T.w, H = T.h;
  const off = offCanvas(W, H);
  const ox = off.getContext("2d");
  ox.setTransform(1, 0, 0, 1, 0, 0); ox.globalAlpha = 1; ox.shadowColor = "transparent"; ox.filter = "none";
  const scene = drawScene(ox, p, t, W, H);
  const cam = camera(p, W, H, scene.pen, scene.prog);
  const x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = "none";
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
  x.save();
  x.setTransform(cam.s, 0, 0, cam.s, cam.tx, cam.ty);
  x.drawImage(off, 0, 0);
  x.restore();
  /* سن القلم في مساحة الشاشة بعد الكاميرا */
  if (scene.pen && +p.pen) {
   const px = scene.pen.x * cam.s + cam.tx, py = scene.pen.y * cam.s + cam.ty;
   /* الوزن في أداة الكتابة اليدوية = سماكة القلم: مفيش fillText هنا، الحروف
     بتترسم خطوط، فوزن الخط مابيتأثرش. wgt من ٦٠ لـ٢٠٠ بيضخّم/يرقّق القلم. */
  const wgtK = Math.pow(Math.max(0.4, Math.min(2.5, (+p.wgt || 100) / 100)), 1.2);
  const ps = Math.max(3, scene.px * .07 * (+p.penSize || 1) * cam.s * wgtK);
   x.save();
   x.globalAlpha = .9; x.fillStyle = INKS[Math.min(INKS.length - 1, +p.ink || 0)][0];
   x.beginPath(); x.arc(px, py - scene.px * .3 * cam.s, ps, 0, 7); x.fill();
   x.globalAlpha = .35;
   x.beginPath(); x.arc(px, py - scene.px * .3 * cam.s, ps * 2.1, 0, 7); x.fill();
   x.restore();
  }
 }

 function ui(h, ctx) {
  const p = ctx.get();
  const seg = (id, arr, cur) => `<div class="ds-seg" id="${id}">${arr.map(([v, l]) => `<button data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sel = (id, arr, cur, cast) => `<select class="ds-in" id="${id}">${arr.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  h.innerHTML = `
   <label class="ds-lab">المقاس</label>${seg("hwFr", [["reels", "ريلز 9:16"], ["wide", "عريض 16:9"], ["square", "مربع"]], p.frame)}
   <label class="ds-lab">النص (كل سطر لوحده)</label>
   <textarea class="ds-in" id="hwTx" rows="3" style="width:100%;resize:vertical">${String(p.text || "").replace(/</g, "&lt;")}</textarea>
   <label class="ds-lab">الخط</label>${sel("hwFont", FONTS.map(f => [f[0], f[1]]), p.font)}
   <label class="ds-lab">طريقة الظهور</label>${seg("hwMode", [["letter", "حرف حرف"], ["word", "كلمة كلمة"], ["line", "سطر سطر"]], p.mode)}
   <div class="ds-row"><div><label class="ds-lab">حجم الخط</label><input class="ds-in" type="number" id="hwSz" min="20" max="260" value="${p.size}"></div>
   <div><label class="ds-lab">المدة (ث)</label><input class="ds-in" type="number" id="hwDur" min="1" max="60" step="0.5" value="${p.dur}"></div></div>
   <label class="ds-lab">الخلفية</label>${sel("hwBg", BGS, p.bg)}
   <label class="ds-lab">لون الحبر</label>${sel("hwInk", INKS.map((v, i) => [i, v[1]]), p.ink)}
   <label class="ds-chk"><input type="checkbox" id="hwPen" ${+p.pen ? "checked" : ""}> سن القلم ظاهر وهو بيكتب (شيل العلامة تخفيه خالص)</label>
   <label class="ds-lab">سُمك القلم <span class="ds-slv" data-v="penSize">${(+p.penSize || 1).toFixed(2)}</span></label>
   <input type="range" data-k="penSize" min="0.3" max="3" step="0.05" value="${+p.penSize || 1}">
   <label class="ds-lab">سرعة الكتابة <span class="ds-slv" data-v="speed">${(+p.speed || 1).toFixed(2)}×</span></label>
   <input type="range" data-k="speed" min="0.25" max="3" step="0.05" value="${+p.speed || 1}">
   <label class="ds-lab">حركة الكاميرا أثناء الكتابة</label>${seg("hwCam", [["none", "ثابتة"], ["follow", "تتبع الكتابة"], ["letter", "تتبع الحرف"], ["free", "تحكم حر"]], p.camMode)}
   <label class="ds-lab">قرب/بعد الكاميرا <span class="ds-slv" data-v="camDist">${(+p.camDist || 1).toFixed(2)}×</span></label>
   <input type="range" data-k="camDist" min="0.6" max="3" step="0.05" value="${+p.camDist || 1}">
   <div class="ds-row"><div><label class="ds-lab">إزاحة أفقية (تحكم حر)</label><input class="ds-in" type="number" id="hwCx" step="10" value="${+p.camX || 0}"></div>
   <div><label class="ds-lab">إزاحة رأسية</label><input class="ds-in" type="number" id="hwCy" step="10" value="${+p.camY || 0}"></div></div>
   <label class="ds-chk"><input type="checkbox" id="hwJit" ${+p.jitter ? "checked" : ""}> رجّة يد خفيفة (تحس إنها مكتوبة مش مطبوعة)</label>
   <label class="ds-chk"><input type="checkbox" id="hwLine" ${+p.showLine ? "checked" : ""}> سطر مسطرة تحت الكتابة</label>
   <p class="ds-note" style="margin:6px 0 0">الكتابة بتتم على طول مدة الكليب: لو المدة ٦ ث، القلم بيكتب الست ثواني كلها. جرّب «كلمة كلمة» لو النص طويل.</p>`;
  const set = (k, v) => { ctx.set({ [k]: v }, true); };
  h.querySelectorAll("#hwFr button").forEach(b => b.onclick = () => { set("frame", b.dataset.v); ui(h, ctx); });
  h.querySelectorAll("#hwMode button").forEach(b => b.onclick = () => { set("mode", b.dataset.v); ui(h, ctx); });
  h.querySelectorAll("#hwCam button").forEach(b => b.onclick = () => { set("camMode", b.dataset.v); ui(h, ctx); });
  h.querySelectorAll('input[type=range][data-k]').forEach(r => {
   const lab = h.querySelector('.ds-slv[data-v="' + r.dataset.k + '"]');
   r.oninput = () => { const v = +r.value; if (lab) lab.textContent = (r.dataset.k === "speed" || r.dataset.k === "camDist") ? v.toFixed(2) + "×" : v.toFixed(2); set(r.dataset.k, v); };
  });
  const cx = h.querySelector("#hwCx"), cy = h.querySelector("#hwCy");
  if (cx) cx.onchange = () => set("camX", +cx.value || 0);
  if (cy) cy.onchange = () => set("camY", +cy.value || 0);
  const tx = h.querySelector("#hwTx"); if (tx) tx.oninput = () => set("text", tx.value);
  const bind = (id, k, cast) => { const e = h.querySelector(id); if (e) e.onchange = () => set(k, cast ? cast(e.value) : e.value); };
  bind("#hwFont", "font"); bind("#hwBg", "bg"); bind("#hwInk", "ink", Number);
  bind("#hwSz", "size", v => Math.max(20, Math.min(260, +v || 96)));
  bind("#hwDur", "dur", v => Math.max(1, Math.min(60, +v || 6)));
  const pen = h.querySelector("#hwPen"); if (pen) pen.onchange = () => set("pen", pen.checked ? 1 : 0);
  const jit = h.querySelector("#hwJit"); if (jit) jit.onchange = () => set("jitter", jit.checked ? 1 : 0);
  const ln = h.querySelector("#hwLine"); if (ln) ln.onchange = () => set("showLine", ln.checked ? 1 : 0);
 }

 if (window.STC) STC.reg({
  id: ID, name: "كتابة يدوية", cat: "نصوص", icon: (window.IG ? IG("text", 16) : "✍"),
  desc: "قسم الخطوط: نص بيتكتب قدامك بقلم، حرف حرف أو كلمة كلمة، بخطوط حرّة عربية وإنجليزية",
  help: "اكتب النص، اختار الخط وطريقة الظهور والمدة — والكتابة بتتم على طول مدة الكليب.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui,
  primeOne: function () { }, destroy: function () { }
 });
 window.HWTOOL = { render, DEF, FONTS, BGS, INKS, MODES, size };
})();
