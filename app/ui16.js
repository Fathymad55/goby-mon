/* =====================================================================
   ui16.js — محور الواجهة: طبقة الترتيب والتصنيف
   - شريط علوي واحد: كل أداة ظاهرة في مجموعات، مفيش قائمة «⋯».
   - المكتبة: تصنيفات ظاهرة فوق + تابات المجموعة كلها ظاهرة + الشبكة.
   - الإنسبكتور: يبان ويختفي من غير ما يغيّر عرض المكتبة أو مكان التابات.
   - شريط مستند: اسم المشروع ومقاسه في نفس صف مساحات العمل.
   - فحص تلقائي للقطع/الخروج بره الشاشة: window.__ui16audit()
   ===================================================================== */
(function () {
  "use strict";
  if (window.__UI16) return;
  window.__UI16 = 1;

  /* ---------- الأيقونات: مجموعة خطية واحدة 24×24 ---------- */
  var IC = {
    undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-4",
    redo: "M15 14l5-5-5-5M20 9H9a5 5 0 0 0 0 10h4",
    newdoc: "M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4M12 11v6M9 14h6",
    open: "M3 7a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z",
    save: "M5 4h11l3 3v13H5zM8 4v5h6V4M8 20v-6h8v6",
    files: "M8 3h6l4 4v10H8zM5 7v14h9",
    folder: "M3 7a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z",
    camtasia: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM10 9l5 3-5 3z",
    caption: "M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM7 10h6M7 13h4",
    srt: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4",
    tts: "M4 9v6h4l5 4V5L8 9zM17 8a5 5 0 0 1 0 8",
    rec: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    mic: "M12 4a2 2 0 0 1 2 2v6a2 2 0 0 1-4 0V6a2 2 0 0 1 2-2zM8 11a4 4 0 0 0 8 0M12 15v4M9 21h6",
    wand: "M6 18 18 6M15 6h3v3M9 3v3M3 9h3M16 16v3M20 13h-3",
    motion: "M3 12h3l3-7 4 14 3-7h5",
    people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 20a6 6 0 0 0-3-5",
    board: "M3 5h18v11H3zM12 16v4M8 20h8M8 9h8M8 12h5",
    aspect: "M4 6h16v12H4zM8 6v12M16 6v12",
    globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    quality: "M12 4l2.2 5.3 5.8.5-4.4 3.8 1.3 5.7L12 16.4 7.1 19.3l1.3-5.7L4 9.8l5.8-.5z",
    pip: "M4 5h16v14H4zM12 12h7v6h-7z",
    props: "M4 7h9M17 7h3M4 12h4M12 12h8M4 17h11M19 17h1M13 5v4M8 10v4M15 15v4",
    brain: "M9 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5 3 3 0 0 0 2 4 3 3 0 0 0 5 1V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5 3 3 0 0 1-2 4 3 3 0 0 1-5 1",
    sections: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    design: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h3v3h-3zM17 17h3v3h-3z",
    mixer: "M6 4v6M6 14v6M12 4v10M12 18v2M18 4v2M18 10v10M4 12h4M10 16h4M16 8h4",
    camera: "M4 8h3l2-2h6l2 2h3v11H4zM12 11a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
    studio: "M5 16l4-8 4 8M6 13h6M14 8h5v8h-5M14 12h3",
    fonts: "M4 19 8.5 5h1L14 19M6 15h7M16 19l3-9 3 9M17 16h4",
    palette: "M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h1a5 5 0 0 0 5-5c0-4-4-7-9-7zM8 9h.01M11 6.5h.01M6 13h.01M15 6h.01",
    gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-4l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L6 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h4l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5a7 7 0 0 0 .1-1z",
    book: "M4 5a2 2 0 0 1 2-2h6v18H6a2 2 0 0 1-2-2zM12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6",
    library: "M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5 1-3 14-3.5-1z",
    shell: "M3 5h18v14H3zM3 9h18M6 7h.01M8 7h.01",
    live: "M13 3 5 14h6l-1 7 8-11h-6z",
    export: "M12 4v10M8 11l4 4 4-4M5 19h14",
    text: "M5 5h14v3h-5v11h-4V8H5z",
    fx: "M12 3l2.2 5.3 5.8.5-4.4 3.8 1.3 5.7L12 15.9 7.1 18.3l1.3-5.7L4 8.8l5.8-.5z",
    music: "M9 18V5l11-2v13a3 3 0 1 1-2-2.8V7L11 8.2V18a3 3 0 1 1-2-2.8z",
    video: "M3 6h12v12H3zM17 10l4-3v10l-4-3z",
    tools: "M14.7 6.3a3.5 3.5 0 0 0 4.6 4.6l-8 8a2.5 2.5 0 1 1-3.6-3.6zM6 3l3 3-2 2-3-3z",
    close: "M6 6l12 12M18 6L6 18",
    plus: "M12 5v14M5 12h14"
  };
  function ic(n, s) {
    var d = IC[n] || IC.plus;
    return '<svg class="u-ic" width="' + (s || 19) + '" height="' + (s || 19) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  window.ui16Icon = ic;

  /* ---------- خريطة الأزرار: مجموعة ← [id, أيقونة, اسم] ---------- */
  var GROUPS = [
    { g: "ملف", ic: "folder", items: [
      ["bNew", "newdoc", "مشروع جديد"],
      ["bOpenProj", "open", "فتح مشروع"],
      ["bSaveProj", "save", "حفظ المشروع"],
      ["bPF", "files", "ملفات المشروع"],
      ["bProj", "folder", "المشاريع"],
      ["bTsc", "camtasia", "تصدير كمتازيا (.tscproj)"]
    ]},
    { g: "تحرير", ic: "undo", items: [
      ["bUndo", "undo", "تراجع"],
      ["bRedo", "redo", "إعادة"]
    ]},
    { g: "إضافة", ic: "plus", items: [
      ["bTTS", "tts", "صوت من نص"],
      ["bCap", "caption", "كابشن"],
      ["bSrt", "srt", "ترجمة SRT"],
      ["bRec", "rec", "تسجيل"],
      ["bASR", "mic", "تفريغ الصوت"],
      ["bImgGen", "wand", "توليد صورة"],
      ["bImgMot", "motion", "حركة الصور"],
      ["chgBtn", "people", "الشخصيات"],
      ["bWB", "board", "سبورة"]
    ]},
    { g: "عرض", ic: "eye", items: [
      ["bAspect", "aspect", "مقاس المشروع"],
      ["bLang", "globe", "اللغة"],
      ["bQ", "quality", "جودة المعاينة"],
      ["bFloat", "pip", "معاينة عائمة"],
      ["bInsp", "props", "خصائص العنصر"],
      ["bAsst", "brain", "المساعد"],
      ["enpNavBtn", "sections", "الأقسام"],
      ["bDS", "design", "نظام التصميم"],
      ["bMix", "mixer", "ميكسر الصوت"]
    ]},
    { g: "أدوات", ic: "gear", items: [
      ["bCam3", "camera", "كاميرا 3D"],
      ["bStudio", "studio", "استوديو الموشن"],
      ["bFonts", "fonts", "مجلدات الخطوط"],
      ["bPal", "palette", "ألوان افتكاسات"],
      ["bSet", "gear", "الإعدادات"],
      ["bCred", "book", "المصادر والتراخيص"],
      ["bPLIB", "library", "مكتبة البريستات"],
      ["bNewShell", "shell", "الواجهة الجديدة"],
      ["bExp2", "live", "بث مباشر"]
    ]}
  ];

  var LIB_IC = { "مونتاج": "video", "خامات": "palette", "نصوص": "text", "عناصر ومؤثرات": "fx", "قوالب": "library", "صوت": "music", "أدوات": "tools" };

  /* ---------- أدوات مساعدة ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function byId(id) { return document.getElementById(id); }
  function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }

  /* الستايل بتاعنا لازم يفضل آخر حاجة في المستند:
     التطبيق بيحقن <style> في <head> و<sمtyle> في <body> وقت التشغيل،
     فبنحط <style> بيستورد ملفنا ونزقه آخر حاجة في <body>. */
  function keepCssLast() {
    var st = byId("ui16live");
    if (!st) {
      st = el("style"); st.id = "ui16live";
      st.textContent = '@import url("ui16.css");';
    }
    if (document.body && document.body.lastElementChild !== st) document.body.appendChild(st);
  }

  /* ================= الشريط العلوي ================= */
  function buildTop() {
    var top = byId("top");
    if (!top || top.__ui16) return;
    var exp = byId("bExp");
    var brand = byId("brand");
    if (!exp || !brand) return;
    top.__ui16 = 1;

    /* اشيل القائمة «⋯» وكل اللي جواها هيتنقل لمجموعات ظاهرة */
    var menu = byId("topMenu");
    var more = byId("bMore");
    if (more) more.remove();
    if (menu) menu.remove();

    /* صف المجموعات */
    var bar = el("div", "tb-bar"); bar.id = "uTopBar";
    GROUPS.forEach(function (grp) {
      var box = el("div", "tb-g"); box.dataset.g = grp.g; box.title = grp.g;
      var made = 0;
      grp.items.forEach(function (it) {
        var b = byId(it[0]);
        if (!b) return;
        made++;
        b.classList.add("tb-b");
        /* الشريط بقى أيقونات بس: نفضّي الزر من النص/الأيقونة الملوّنة القديمة */
        b.textContent = "";
        b.insertAdjacentHTML("afterbegin", '<span class="tb-ic">' + ic(it[1], 19) + "</span>");
        b.appendChild(el("span", "tb-lbl", it[2]));
        if (!b.dataset.tip) b.dataset.tip = it[2];
        if (!b.title) b.title = it[2];
        b.setAttribute("aria-label", it[2]);
        box.appendChild(b);
      });
      if (made) bar.appendChild(box);
    });

    /* الترتيب: البراند (يمين) ← المشروع ← المجموعات ← التصدير (شمال) */
    var proj = byId("projbar");
    var spacer = el("span", "sp");
    top.innerHTML = "";
    top.appendChild(brand);
    top.appendChild(bar);
    top.appendChild(spacer);
    if (proj) top.appendChild(proj);
    top.appendChild(exp);
    exp.innerHTML = '<span class="tb-ic">' + ic("export", 17) + '</span><span class="tb-lbl">تصدير فيديو</span>';

    /* الأزرار اللي مش في مجموعات (موبايل/تجارب) تتشال من الصف */
    ["mobInsp", "mobLib", "bDemoFast", "bDemoDoc", "bDemoTalk", "gmVerBtn", "bNew3DOn", "bCam"].forEach(function (id) {
      var e = byId(id); if (e) e.style.display = "none";
    });

  }

  /* ================= شريط المستند (اسم المشروع في صف مساحات العمل) ================= */
  function buildDocBar() {
    var wst = byId("wstabs"), proj = byId("projbar");
    if (!wst || !proj) return;
    if (proj.parentElement !== wst) wst.insertBefore(proj, wst.firstChild);
    if (!byId("uDocSep")) {
      var sep = el("span", "u-sep"); sep.id = "uDocSep"; wst.insertBefore(sep, proj.nextSibling);
    }
    if (!wst.__ui16obs) {
      wst.__ui16obs = 1;
      try {
        new MutationObserver(function () {
          var p = byId("projbar");
          if (p && p.parentElement !== wst) wst.insertBefore(p, wst.firstChild);
          var s = byId("uDocSep");
          if (!s) { var n = el("span", "u-sep"); n.id = "uDocSep"; wst.insertBefore(n, (byId("projbar") || {}).nextSibling || wst.firstChild); }
        }).observe(wst, { childList: true });
      } catch (e) {}
    }
  }

  /* ================= المكتبة: تصنيفات + تابات ظاهرة ================= */
  function libState() {
    var T = window.LIBTABS || [], G = window.LIBGROUPS || [];
    var cur = null;
    try { cur = tab; } catch (e) { cur = null; }
    if (!cur && T.length) cur = T[0][0];
    var grp = null;
    for (var i = 0; i < G.length; i++) { if (G[i][1].indexOf(cur) >= 0) { grp = G[i]; break; } }
    if (!grp && G.length) grp = G[0];
    return { tabs: T, groups: G, cur: cur, grp: grp };
  }
  function clickTab(key) {
    var b = document.querySelector('#tabs button[data-t="' + key + '"]');
    if (b) { b.click(); return true; }
    return false;
  }
  function clickGroup(name) {
    var g = document.querySelector('#tabs button.tgrp[data-g="' + name + '"]');
    if (g) { if (!g.classList.contains("on")) g.click(); return true; }
    return false;
  }
  function renderLib() {
    var lib = byId("lib");
    if (!lib || !window.LIBGROUPS) return;
    var st = libState();

    var cats = byId("uiCats");
    if (!cats) {
      cats = el("div"); cats.id = "uiCats";
      lib.insertBefore(cats, lib.firstChild);
    }
    cats.innerHTML = "";
    st.groups.forEach(function (g) {
      var name = g[0], keys = g[1];
      var b = el("button", "u-cat"); b.type = "button"; b.dataset.g = name;
      b.innerHTML = ic(LIB_IC[name] || "plus", 15) + "<span>" + name + "</span>";
      b.title = name + " — " + keys.length + " تاب";
      if (st.grp && st.grp[0] === name) b.classList.add("on");
      b.onclick = function () {
        if (keys.length === 1) { clickTab(keys[0]); }
        else {
          if (!st.grp || st.grp[0] !== name) clickGroup(name);
          if (keys.indexOf(st.cur) < 0) clickTab(keys[0]);
        }
        setTimeout(renderLib, 0);
      };
      cats.appendChild(b);
    });

    var row = byId("uiTabs");
    if (!row) {
      row = el("div"); row.id = "uiTabs";
      var grid = byId("grid");
      lib.insertBefore(row, grid || null);
    }
    row.innerHTML = "";
    if (st.grp) st.grp[1].forEach(function (k) {
      var lbl = (st.tabs.filter(function (t) { return t[0] === k; })[0] || [k, k])[1];
      var b = el("button", "u-tab"); b.type = "button"; b.dataset.t = k; b.textContent = lbl;
      if (k === st.cur) b.classList.add("on");
      b.onclick = function () { clickTab(k); setTimeout(renderLib, 0); };
      row.appendChild(b);
    });
  }

  /* ================= الإنسبكتور: عرض ثابت للأعمدة ================= */
  function colsWant() {
    var cs = getComputedStyle(document.documentElement);
    var libw = parseFloat(cs.getPropertyValue("--u-libw")) || 340;
    var inspw = parseFloat(cs.getPropertyValue("--u-inspw")) || 300;
    var hidden = document.body.classList.contains("noinsp");
    return libw + "px minmax(0,1fr) " + (hidden ? 0 : inspw) + "px";
  }
  function applyCols() {
    var app = byId("app");
    if (!app || innerWidth <= 820) return;
    var want = colsWant();
    if (app.style.getPropertyValue("grid-template-columns") !== want || !app.style.getPropertyPriority("grid-template-columns")) {
      app.style.setProperty("grid-template-columns", want, "important");
    }
  }
  function toggleInsp() {
    var hidden = document.body.classList.toggle("noinsp");
    var b = byId("bInsp");
    if (b) b.classList.toggle("on", !hidden);
    applyCols();
    var st = null;
    try { st = JSON.parse(localStorage.getItem("gmPanels") || "{}") || {}; st.insp = hidden ? 0 : 1; localStorage.setItem("gmPanels", JSON.stringify(st)); } catch (e) {}
  }
  function hookInsp() {
    var b = byId("bInsp");
    if (b && !b.__ui16) {
      b.__ui16 = 1;
      b.onclick = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } toggleInsp(); };
    }
    document.addEventListener("click", function (e) {
      var x = e.target && e.target.closest && e.target.closest("#insp .gmX");
      if (x) setTimeout(applyCols, 0);
    }, true);
    if (b) b.classList.toggle("on", !document.body.classList.contains("noinsp"));
  }

  /* ================= تثبيت الشكل بعد أي حقن من طبقات التطبيق ================= */
  var TOOLIDS = {};
  GROUPS.forEach(function (g) { g.items.forEach(function (it) { TOOLIDS[it[0]] = it; }); });

  /* الأزرار كلها أيقونة واحدة خطية + تلميح: بنشيل أي أيقونة ملوّنة أو نص بيحقنهم التطبيق */
  function dressAll() {
    var bar = byId("uTopBar");
    if (!bar) return;
    Array.prototype.forEach.call(bar.querySelectorAll(".tb-b"), function (b) {
      Array.prototype.forEach.call(b.querySelectorAll("svg.ic"), function (s) { s.remove(); });
      Array.prototype.slice.call(b.childNodes).forEach(function (n) {
        if (n.nodeType === 3) { if (n.textContent.trim()) n.remove(); return; }
        if (n.nodeType !== 1) return;
        if (n.classList.contains("tb-ic") || n.classList.contains("tb-lbl") || n.classList.contains("bdg")) return;
        n.remove();
      });
      if (!b.querySelector(".tb-ic")) {
        var it = TOOLIDS[b.id];
        b.insertAdjacentHTML("afterbegin", '<span class="tb-ic">' + ic(it ? it[1] : "plus", 19) + "</span>");
      }
    });
  }

  function fixTop() {
    var top = byId("top"), bar = byId("uTopBar"), brand = byId("brand"), exp = byId("bExp");
    if (!top || !bar || !brand || !exp) return;
    if (top.firstElementChild !== brand) top.insertBefore(brand, top.firstElementChild);
    if (brand.nextElementSibling !== bar) top.insertBefore(bar, brand.nextSibling);
    Array.prototype.slice.call(top.children).forEach(function (c) {
      if (c === brand || c === bar || c === exp) return;
      if (c.classList && c.classList.contains("sp")) return;
      if (c.id === "projbar") { buildDocBar(); return; }
      if (c.id && TOOLIDS[c.id]) { c.remove(); return; }   /* نسخة مكرّرة — الأصل جوه المجموعة */
      if (c.dataset.ui16stray) return;
      c.dataset.ui16stray = "1"; c.style.display = "none";
    });
    if (top.lastElementChild !== exp) top.appendChild(exp);
    dressAll();
  }

  function fixInsp() {
    var insp = byId("insp"), tabs = byId("rightTabs");
    if (!insp || !tabs) return;
    var bar = byId("inspBar");
    if (bar) {
      var x = bar.querySelector(".gmX");
      if (x && x.parentElement !== tabs) tabs.appendChild(x);
      bar.remove();
    }
    if (insp.firstElementChild !== tabs) insp.insertBefore(tabs, insp.firstElementChild);
  }

  var busy = false;
  function settle() {
    if (busy) return;
    busy = true;
    requestAnimationFrame(function () {
      busy = false;
      try { keepCssLast(); } catch (e) {}
      try { fixTop(); } catch (e) {}
      try { fixInsp(); } catch (e) {}
      try { var pb = byId("perfBtn"); if (pb) pb.remove(); } catch (e) {}
      try {                              /* #grid كان بيتحطّ عليه عرض/موضع inline فيطلع بره اللوحة */
        var g = byId("grid");
        if (g) { g.style.removeProperty("width"); g.style.removeProperty("left"); g.style.removeProperty("right"); }
      } catch (e) {}
      try { applyCols(); } catch (e) {}
    });
  }
  function watchAll() {
    [byId("top"), byId("insp"), byId("lib"), document.body, document.head].forEach(function (n) {
      if (!n || n.__ui16w) return;
      n.__ui16w = 1;
      try { new MutationObserver(settle).observe(n, { childList: true, subtree: n === document.body || n === byId("insp") }); } catch (e) {}
    });
    var app = byId("app");
    if (app && !app.__ui16s) {
      app.__ui16s = 1;
      try { new MutationObserver(function () { applyCols(); }).observe(app, { attributes: true, attributeFilter: ["style"] }); } catch (e) {}
    }
  }

  /* ================= تشغيل ================= */
  function boot() {
    if (!byId("top") || !byId("bExp")) return false;
    keepCssLast();
    buildTop();
    buildDocBar();
    hookInsp();
    renderLib();
    applyCols();
    watchAll();
    try {
      if (typeof window.buildTabs === "function" && !window.buildTabs.__ui16) {
        var ob = window.buildTabs;
        var w = function () { var r = ob.apply(this, arguments); try { renderLib(); } catch (e) {} return r; };
        w.__ui16 = 1; w.__orig = ob;
        window.buildTabs = w;
      }
    } catch (e) {}
    return true;
  }

  var tries = 0;
  (function wait() {
    if (boot()) return;
    if (++tries > 200) return;
    setTimeout(wait, 50);
  })();

  addEventListener("resize", function () { setTimeout(function () { applyCols(); renderLib(); }, 60); });
  /* كل فترة قصيرة: نتأكد إن الستايل آخر حاجة، والأعمدة زي ما هي، والتابات متزامنة */
  setInterval(function () {
    keepCssLast(); applyCols();
    var lib = byId("lib");
    if (lib && !byId("uiCats")) renderLib();
    if (!byId("uTopBar")) { var t = byId("top"); if (t) { t.__ui16 = 0; buildTop(); } }
    settle();
  }, 900);
  document.addEventListener("DOMContentLoaded", function () { keepCssLast(); });

  /* ---------- فحص القطع/الخروج بره الشاشة ---------- */
  window.__ui16audit = function () {
    var out = { view: [innerWidth, innerHeight], overflow: [], hiddenTools: [], cols: null, topFit: null };
    try { out.cols = getComputedStyle(byId("app")).gridTemplateColumns; } catch (e) {}
    try { var t = byId("top"); out.topFit = [t.scrollWidth, t.clientWidth]; } catch (e) {}
    var roots = ["#top", "#wstabs", "#lib", "#insp", "#tl", "#ctl"];
    roots.forEach(function (r) {
      var root = $(r); if (!root) return;
      root.querySelectorAll("*").forEach(function (e) {
        var b = e.getBoundingClientRect();
        if (b.width < 1 || b.height < 1) return;
        if (getComputedStyle(e).position === "fixed") return;
        if (e.closest("#grid,#insp>*, #tl #scroll, #uiTabs, #uiCats, #wstabs")) return;
        if (b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1) {
          out.overflow.push({ sel: r, id: e.id || e.className || e.tagName, r: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] });
        }
      });
    });
    out.overflow = out.overflow.slice(0, 25);
    /* كل أداة في الشريط ظاهرة؟ */
    var tb = document.querySelectorAll("#top .tb-b");
    out.tools = tb.length;
    tb.forEach(function (b) {
      var r = b.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) out.hiddenTools.push(b.id);
    });
    out.tabs = {
      cats: document.querySelectorAll("#uiCats .u-cat").length,
      chips: document.querySelectorAll("#uiTabs .u-tab").length,
      all: (window.LIBTABS || []).length
    };
    return out;
  };
})();
