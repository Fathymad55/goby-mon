/* ==========================================================
   perf.js — عدّاد فريمات للتشخيص (مش جزء من الواجهة الأساسية)
   بيقيس: فريمات الواجهة (median / p90 / أسوأ) في آخر ٦٠ فريم،
   وأول فريم بعد أي إضافة عنصر للتايم لاين.
   بيتفتح من زر «تشخيص» الصغير في الشريط، أو ?perf=1 في اللينك.
   ========================================================== */
(function () {
  "use strict";
  if (window.PERF) return;

  var N = 60, fr = [], addMs = [], on = false, raf = 0, last = 0;
  var panel = null, btn = null, tFps = null, tAdd = null, tNote = null;

  function push(a, v) { a.push(v); if (a.length > N) a.shift(); }
  function med(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.floor(b.length / 2)]; }
  function p90(a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.min(b.length - 1, Math.floor(b.length * 0.9))]; }
  function mx(a) { var m = 0; for (var i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }
  function r1(v) { return Math.round(v * 10) / 10; }

  function tick(t) {
    if (!last) last = t;
    var d = t - last; last = t;
    if (d > 0 && d < 500) push(fr, d);
    if (on) paint();
    raf = requestAnimationFrame(tick);
  }

  function paint() {
    if (!panel) return;
    if (tFps) tFps.textContent = "فريمات الواجهة: وسيط " + r1(med(fr)) + " مللي · p90 " + r1(p90(fr)) + " · أسوأ " + r1(mx(fr)) + " (من " + fr.length + ")";
    if (tAdd) tAdd.textContent = "أول فريم بعد إضافة: " + (addMs.length ? r1(addMs[addMs.length - 1]) + " مللي · وسيط آخر " + addMs.length + ": " + r1(med(addMs)) : "لسه مفيش إضافة");
  }

  function mkPanel() {
    if (panel) return panel;
    panel = document.createElement("div");
    panel.id = "perfPanel";
    panel.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:60;background:#14161c;border:1px solid #3a4256;" +
      "border-radius:12px;padding:8px 10px;font:12px/1.7 system-ui,sans-serif;color:#dfe3ea;max-width:min(420px,92vw);" +
      "box-shadow:0 10px 30px #000b;direction:rtl";
    panel.innerHTML = '<div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">' +
      '<b style="font-size:12px">تشخيص الأداء</b><span style="flex:1"></span>' +
      '<button id="perfReset" style="padding:2px 8px;border-radius:8px;background:#ffffff12;border:1px solid #ffffff22;color:#dfe3ea;font-size:11px">تصفير</button>' +
      '<button id="perfClose" style="padding:2px 8px;border-radius:8px;background:#ffffff12;border:1px solid #ffffff22;color:#dfe3ea;font-size:11px">×</button></div>' +
      '<div id="perfFps">—</div><div id="perfAdd">—</div>' +
      '<div id="perfNote" style="color:#8b93a7;font-size:11px;margin-top:2px">افتح اللوحة قبل ما تضيف عنصر، والرقم بيتحدّث لوحده.</div>';
    document.body.appendChild(panel);
    tFps = panel.querySelector("#perfFps"); tAdd = panel.querySelector("#perfAdd"); tNote = panel.querySelector("#perfNote");
    panel.querySelector("#perfClose").onclick = function () { show(false); };
    panel.querySelector("#perfReset").onclick = function () { fr.length = 0; addMs.length = 0; paint(); };
    return panel;
  }

  function show(v) {
    on = !!v;
    if (on) { mkPanel(); panel.style.display = "block"; paint(); }
    else if (panel) panel.style.display = "none";
    if (btn) btn.classList.toggle("on", on);
  }

  function addBtn() {
    var top = document.body;
    if (!top || btn) return;
    btn = document.createElement("button");
    btn.id = "perfBtn";
    btn.type = "button";
    btn.title = "تشخيص الأداء: قياس فريمات الواجهة وأول فريم بعد الإضافة";
    btn.textContent = "تشخيص";
    btn.style.cssText = "position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:58;white-space:nowrap;padding:4px 10px;border-radius:9px;background:#1a1d26ee;border:1px solid #ffffff26;color:#b9bcc4;font-size:11px";
    btn.onclick = function (e) { e.stopPropagation(); show(!on); };
    top.insertBefore(btn, top.firstChild);
    try{btn.style.setProperty("flex","0 0 auto","important");btn.style.setProperty("min-width","56px","important");btn.style.setProperty("min-height","22px","important");btn.style.setProperty("display","inline-flex","important");btn.style.setProperty("align-items","center","important");btn.style.setProperty("justify-content","center","important");}catch(e){}
  }

  /* قياس أول فريم بعد إضافة عنصر: بنلف addClip بعد ما كل الموديولات تلفها */
  function hookAdd() {
    if (typeof window.addClip !== "function" || window.addClip.__perfHooked) return;
    var orig = window.addClip;
    var wrapped = function () {
      var t0 = performance.now();
      var r = orig.apply(this, arguments);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          push(addMs, performance.now() - t0);
          if (on) paint();
        });
      });
      return r;
    };
    wrapped.__perfHooked = 1;
    window.addClip = wrapped;
  }

  function boot() {
    addBtn(); hookAdd();
    raf = requestAnimationFrame(tick);
    try { if (/[?&]perf=1/.test(location.search)) show(true); } catch (e) {}
  }

  window.PERF = { show: show, stats: function () { return { frames: fr.length, median: r1(med(fr)), p90: r1(p90(fr)), max: r1(mx(fr)), adds: addMs.length, lastAdd: addMs.length ? r1(addMs[addMs.length - 1]) : null, medianAdd: addMs.length ? r1(med(addMs)) : null }; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
