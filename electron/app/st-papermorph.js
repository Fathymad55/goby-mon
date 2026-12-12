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
 const DEF = { note: "" };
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
function render(cv) {
  const W = cv.width, H = cv.height, x = cv.getContext("2d");
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#101c2a"); g.addColorStop(1, "#1b2b3a");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#dbeafe";
  x.font = "700 " + Math.round(H * .045) + "px CairoSB, sans-serif";
  x.fillText("Papermorph", W / 2, H * .44);
  x.font = "700 " + Math.round(H * .026) + "px CairoSB, sans-serif"; x.fillStyle = "#8fb0cc";
  x.fillText("مخرجات المشهد بتتستورد من اللوحة الجانبية", W / 2, H * .52);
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
  h.innerHTML = `
   <label class="ds-lab">فيديو المشهد (chNN.mp4)</label><input class="ds-in" type="file" id="pmV" accept="video/mp4,video/*">
   <label class="ds-lab">الترجمة (chNN.srt)</label><input class="ds-in" type="file" id="pmS" accept=".srt,text/plain">
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="pmGo">استورد على التايم لاين</button></div>
   <div class="ds-note" id="pmSt">${LAST.msg || "اختار ملفي المشهد من Papermorph، واللوحة بتنضّف الترجمة وتستوردهم على التايم لاين."}</div>
   <p class="ds-note" style="margin-bottom:0">الفيديو بيدخل مكتبة الميديا والترجمة بتتحوّل كليبات نص على التايم لاين بنفس مسار الاستيراد بتاع البرنامج. علامة U+200F اللي بتيجي من الـpipeline بتتشال قبل الاستيراد.</p>`;
  const st = h.querySelector("#pmSt"), v = h.querySelector("#pmV"), s = h.querySelector("#pmS"), go = h.querySelector("#pmGo");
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
  desc: "استيراد مشهد Papermorph (MP4 + SRT) على التايم لاين: فيديو في المكتبة وترجمة كليبات نص",
  help: "اختار ملف MP4 وملف SRT اللي طلعوا من Papermorph. اللوحة بتشيل علامات الاتجاه المخفية من الترجمة وبتستورد الاتنين.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui, destroy: function () { }
 });
 window.PAPERMORPH = { importPair, stripRTL, cueTimes, LAST };
})();
