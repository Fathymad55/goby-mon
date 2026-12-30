/* ==========================================================
   uitheme.js — شريط مساحات العمل فوق (نفس روح المرجع اللي فتحي بعته)
   ٨ مساحات بأسماء عربية بنفس ترتيب المرجع، وكل واحدة بتعمل حاجة فعلية:
   • افتراضي: كل البانلات ظاهرة زي الأصل
   • مراجعة: معاينة كبيرة + التايم لاين أعلى، والمكتبة والخصائص مقفولين
   • تعلّم: بيفتح لوحة الاختصارات
   • شاشة صغيرة: واجهة مضغوطة (حشو أقل، تايم لاين أوسع)
   • قياسي: خصائص + معاينة + تايم لاين بدون مكتبة
   • مكتبات: بيفتح المكتبة
   • مساحتي ١ / ٢: بيحفظوا تخطيطك ويرجّعوه (ضغطة تطبّق، ضغطة مطوّلة تحفظ)
   ========================================================== */
(function () {
  "use strict";
  if (window.WSTABS) return;
  var KEY = "goby.ws.";

  var TABS = [
    { id: "def", n: "افتراضي" },
    { id: "rev", n: "مراجعة" },
    { id: "learn", n: "تعلّم" },
    { id: "small", n: "شاشة صغيرة" },
    { id: "std", n: "قياسي" },
    { id: "libs", n: "مكتبات" },
    { id: "mine1", n: "مساحتي ١" },
    { id: "mine2", n: "مساحتي ٢" }
  ];

  var bar = null, cur = "def", INIT_COLS = "";

  function app() { return document.getElementById("app"); }
  function lib() { return document.getElementById("lib"); }
  function insp() { return document.getElementById("insp"); }

  function clearModes() {
    var a = app(); if (!a) return;
    a.classList.remove("ws-rev", "ws-small", "ws-std");
  }

  function paint() {
    if (!bar) return;
    bar.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.ws === cur); });
  }

  function fit() { try { if (typeof buildTL === "function") buildTL(); } catch (e) {} }

  function layoutState() {
    var l = lib(), i = insp();
    return {
      lib: !!(l && (getComputedStyle(l).display !== "none") && !l.classList.contains("closed")),
      insp: !!(i && getComputedStyle(i).display !== "none"),
      tlh: (document.documentElement.style.getPropertyValue("--tlh") || "").trim(),
      cols: (document.getElementById("app") || { style: {} }).style.getPropertyValue("grid-template-columns") || ""
    };
  }

  function applyState(s) {
    var l = lib(), i = insp();
    if (l) l.classList.toggle("closed", !s.lib);
    if (i) i.style.display = s.insp ? "" : "none";
    if (s.tlh) document.documentElement.style.setProperty("--tlh", s.tlh);
    cols(app(), s.cols || null);
    fit();
  }

  /* أعمدة الشبكة inline بـ!important لأن طبقة التخطيط في app.js بتحقن !important */
  function cols(a, spec) {
    if (!a) return;
    if (spec) a.style.setProperty("grid-template-columns", spec, "important");
    else a.style.removeProperty("grid-template-columns");
  }

  function apply(id) {
    var a = app();
    cur = id; clearModes();
    cols(a, null);
    if (id === "def") {
      var l = lib(), i = insp();
      if (l) l.classList.remove("closed", "open");
      if (i) i.style.display = "";
      cols(a, INIT_COLS || null);
      fit();
    } else if (id === "rev") {
      if (innerWidth > 820) cols(a, "230px minmax(0,1fr) 150px");
      fit();
    } else if (id === "learn") {
      try { if (window.KEYHELP && KEYHELP.openKeys) KEYHELP.openKeys(); else toast("لوحة الاختصارات مش محمّلة"); }
      catch (e) { toast("لوحة الاختصارات مش محمّلة"); }
    } else if (id === "small") {
      a.classList.add("ws-small");
      fit();
    } else if (id === "std") {
      if (innerWidth > 820) cols(a, "300px minmax(0,1fr) 260px");
      fit();
    } else if (id === "libs") {
      var L = lib();
      if (L) { L.classList.remove("closed"); L.classList.add("open"); }
      fit();
    } else if (id === "mine1" || id === "mine2") {
      var raw = null;
      try { raw = localStorage.getItem(KEY + id); } catch (e) {}
      if (raw) { try { applyState(JSON.parse(raw)); toast("اترجّع تخطيط " + (id === "mine1" ? "١" : "٢")); } catch (e) {} }
      else { save(id); return; }
    }
    paint();
  }

  function save(id) {
    try { localStorage.setItem(KEY + id, JSON.stringify(layoutState())); toast("التخطيط اتحفظ في " + (id === "mine1" ? "مساحتي ١" : "مساحتي ٢")); }
    catch (e) { toast("مقدرتش أحفظ التخطيط"); }
  }

  function build() {
    var host = document.getElementById("app");
    if (!host) return;
    bar = document.getElementById("wstabs");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "wstabs";
      var top = document.getElementById("top");
      if (top && top.parentNode === host) host.insertBefore(bar, top.nextSibling);
      else host.insertBefore(bar, host.firstChild);
    }
    bar.innerHTML = TABS.map(function (t) {
      return '<button type="button" data-ws="' + t.id + '">' + t.n + "</button>";
    }).join("");
    bar.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () { apply(b.dataset.ws); };
      b.oncontextmenu = function (e) {
        if (b.dataset.ws !== "mine1" && b.dataset.ws !== "mine2") return;
        e.preventDefault(); save(b.dataset.ws);
      };
      b.title = (b.dataset.ws === "mine1" || b.dataset.ws === "mine2")
        ? "ضغطة: ترجّع التخطيط المحفوظ · كليك يمين: تحفظ التخطيط الحالي"
        : "مساحة عمل";
    });
    paint();
  }

  function boot() {
    build();
    try { INIT_COLS = getComputedStyle(app()).gridTemplateColumns || ""; } catch (e) {}
  }
  window.WSTABS = { apply: apply, save: save, current: function () { return cur; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
