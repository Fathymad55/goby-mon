/* =====================================================================
   gm-ui-fix.js — تصليحات تخطيط صغيرة بعد دمج المحاور (append-only).
   1) #exProf (صف بروفايلات التصدير الجاهزة) كان بيتحط جوّه #expDlg نفسه
      (الطبقة اللي بتغطي الشاشة) مش جوّه الكارت، فكان بيظهر بره النافذة
      على الشمال فوق الخلفية. هنا بننقله جوّه .ds-card فوق أول عنوان.
   2) نسخة مكرّرة من عنوان «نسبة الفريمات (fps)» جوه الصف ده بتتشال،
      لأن الكارت فيه عنوانه الأصلي.
   الملف مبيعدّلش أي ملف تاني.
   ===================================================================== */
(function () {
  "use strict";
  if (window.GMUIX) return;
  window.GMUIX = 1;

  function stripDupFps(box) {
    var kids = box.querySelectorAll("label,span,div");
    for (var i = 0; i < kids.length; i++) {
      var e = kids[i];
      if (e.children.length) continue;
      if (/نسبة الفريمات/.test(e.textContent || "")) { try { e.remove(); } catch (_) { e.parentNode && e.parentNode.removeChild(e); } }
    }
  }

  function place() {
    var dlg = document.getElementById("expDlg");
    if (!dlg) return 0;
    var box = dlg.querySelector("#exProf");
    if (!box) return 0;
    var card = dlg.querySelector(".ds-card");
    if (!card) return 0;
    if (box.parentElement !== card) {
      stripDupFps(box);
      /* نلاقي أول عنوان داخل الكارت ونحط الصف قبله، حتى لو العنوان متلفّف جوه div */
      var lab = card.querySelector(".ds-lab");
      var anchor = null;
      if (lab) { anchor = lab; while (anchor && anchor.parentElement && anchor.parentElement !== card) anchor = anchor.parentElement; }
      if (anchor && anchor.parentElement === card) card.insertBefore(box, anchor);
      else card.insertBefore(box, card.firstChild);
    }
    try {
      box.style.margin = "2px 0 10px";
      box.style.width = "100%";
      box.style.maxWidth = "100%";
      box.style.boxSizing = "border-box";
      var row = box.querySelector("div");
      if (row) { row.style.display = "flex"; row.style.flexWrap = "wrap"; row.style.gap = "6px"; row.style.maxWidth = "100%"; }
      box.querySelectorAll("button").forEach(function (b) {
        b.style.maxWidth = "100%"; b.style.whiteSpace = "nowrap"; b.style.overflow = "hidden"; b.style.textOverflow = "ellipsis";
      });
    } catch (e) { }
    return 1;
  }

  var n = 0;
  var iv = setInterval(function () { try { if (place()) n++; } catch (e) { } if (n > 400) clearInterval(iv); }, 400);
  ["click", "keydown"].forEach(function (t) {
    try { addEventListener(t, function () { setTimeout(place, 60); setTimeout(place, 500); }, true); } catch (e) { }
  });
  try { addEventListener("load", function () { place(); setTimeout(place, 900); }); } catch (e) { }
})();

/* =====================================================================
   3) كابشن اسم عنصر المكتبة: كان بيتقص عند سطرين.
      بقى ٣ سطور لكل الأسماء، وخط أصغر درجة للأسماء الطويلة، و٤ سطور لأي اسم
      لسه مقصوص بعد القياس (مش بعدّ الحروف). الأسماء نفسها مابتتغيرش.
   ===================================================================== */
(function () {
  "use strict";
  var LONG = 16;          /* عدد حروف يعتبر الاسم بعده طويل */
  function caps() {
    return document.querySelectorAll("#grid>.it>div, #grid>.it>span");
  }
  function mark() {
    var list = caps();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.children.length) continue;
      var t = (e.textContent || "").replace(/\s+/g, " ").trim();
      if (!t) continue;
      if (t.length > LONG) { if (e.getAttribute("data-long") !== "1") e.setAttribute("data-long", "1"); }
      else if (e.getAttribute("data-long")) e.removeAttribute("data-long");
    }
  }
  /* قياس: أي كابشن لسه محتاج مساحة أكتر → ٤ سطور */
  function measure() {
    var list = caps(), changed = 0;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.children.length || !e.getAttribute("data-long")) continue;
      var over = e.scrollHeight > e.clientHeight + 1;
      if (over && e.getAttribute("data-xlong") !== "1") { e.setAttribute("data-xlong", "1"); changed++; }
    }
    return changed;
  }
  var t = 0;
  function run() {
    try {
      mark();
      var guard = 0;
      while (measure() && guard++ < 3) { }
    } catch (e) { }
  }
  try {
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(run, 90); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) { }
  try { addEventListener("load", function () { run(); setTimeout(run, 700); }); } catch (e) { }
  ["click", "input", "keydown"].forEach(function (ev) {
    try { addEventListener(ev, function () { setTimeout(run, 120); setTimeout(run, 600); }, true); } catch (e) { }
  });
  var iv = setInterval(run, 700), n = 0;
  var stop = setInterval(function () { if (++n > 60) { clearInterval(iv); clearInterval(stop); } }, 1000);
})();
