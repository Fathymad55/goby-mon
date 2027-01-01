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
      لسه مقصوص بعد القياس. الأسماء نفسها مابتتغيرش.

   الأداء: المراقب على #grid نفسه (مش document.body)، والقياس بيحصل مرة واحدة
   بعد ما الشبكة تخلص — بقراءة واحدة مجمّعة وبعدها كتابة، مش قراءة/كتابة متبادلة
   (كل scrollHeight بعد setAttribute كان بيعمل layout جديد لـ١٥١٢ بلاطة).
   ولو الشبكة زي ما هي (نفس عدد العناصر ونفس أول/آخر اسم) مفيش أي إعادة قياس.
   ===================================================================== */
(function () {
  "use strict";
  var LONG = 16;          /* أطول من كده: خط أصغر درجة */
  var XLONG = 22;         /* أطول من كده: ٤ سطور بدل ٣ */
  var STATS = window.GMUIX_CAPS = { runs: 0, ms: 0, caps: 0, tRead: 0, tWrite: 0, tMeasure: 0, tWriteX: 0 };
  var lastSig = "", timer = 0, gridEl = null;

  function run() {
    var g = document.getElementById("grid");
    if (!g) return;
    var caps = g.querySelectorAll(":scope>.it>div, :scope>.it>span");
    if (!caps.length) return;
    /* بصمة سريعة: نفس الشبكة = مفيش شغل */
    var sig = caps.length + "|" + (caps[0].textContent || "") + "|" + (caps[caps.length - 1].textContent || "");
    if (sig === lastSig) return;
    lastSig = sig;
    var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };
    var t0 = now();

    /* ١) قراءة مجمّعة (من غير أي كتابة) */
    var list = [];
    for (var i = 0; i < caps.length; i++) {
      var e = caps[i];
      if (e.children.length) continue;
      var txt = (e.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) list.push({ el: e, len: txt.length });
    }
    var tA = now();
    /* ٢) كتابة علامة الطول */
    for (var j = 0; j < list.length; j++) {
      var it = list[j];
      if (it.len > LONG) { if (it.el.getAttribute("data-long") !== "1") it.el.setAttribute("data-long", "1"); }
      else if (it.el.getAttribute("data-long")) it.el.removeAttribute("data-long");
    }
    var tB = now();
    /* ٣) ٤ سطور للأسماء الطويلة: بالطول مش بالقياس — قياس scrollHeight لكل بلاطة
       كان بيعمل layout كامل لكل عنصر (٢.٥ ثانية في تاب ١٥١٢ بلاطة). */
    for (var k = 0; k < list.length; k++) {
      var it2 = list[k];
      if (it2.len > XLONG) { if (it2.el.getAttribute("data-xlong") !== "1") it2.el.setAttribute("data-xlong", "1"); }
      else if (it2.el.getAttribute("data-xlong")) it2.el.removeAttribute("data-xlong");
    }
    var tC = now();
    var tD = tC;
    STATS.runs++;
    STATS.caps = list.length;
    STATS.ms += tD - t0;
    STATS.tRead += tA - t0; STATS.tWrite += tB - tA; STATS.tMeasure += tC - tB; STATS.tWriteX += tD - tC;
  }

  function soon(ms) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = 0;
      if (window.requestAnimationFrame) requestAnimationFrame(run); else run();
    }, ms || 120);
  }

  function attach() {
    var g = document.getElementById("grid");
    if (!g || g === gridEl) return;
    gridEl = g;
    try {
      new MutationObserver(function () { soon(120); }).observe(g, { childList: true });
    } catch (e) { }
    soon(80);
  }

  var tries = 0;
  var iv = setInterval(function () {
    attach();
    if (gridEl || ++tries > 40) clearInterval(iv);
  }, 250);
  ["click", "input", "keydown"].forEach(function (ev) {
    try { addEventListener(ev, function () { setTimeout(attach, 40); soon(120); }, true); } catch (e) { }
  });
  try { addEventListener("load", function () { attach(); soon(200); }); } catch (e) { }
})();
