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
  function cssTailOk(body, st) {
    var last = body.lastElementChild;
    if (last === st) return true;
    try { if (last && last.tagName === 'STYLE' && /Live$/.test(last.id || '')) return true; } catch (e) {}
    return false;
  }
  function keepCssLast() {
    var st = byId("ui16live");
    if (!st) {
      st = el("style"); st.id = "ui16live";
      st.textContent = '@import url("ui16.css");';
    }
    /* مساحة آمنة للطرف: لو آخر عنصر في body هو ستايل حيّ تاني (gmI18nLive)، يبقى إحنا
       الاتنين في الآخر خلاص. قبل كده الموديولين كانوا بيتخانقوا على «مين الأخير»:
       كل واحد بيشوف التاني آخر عنصر فيرجّع نفسه بعده → appendChild كل فريم للأبد. */
    if (document.body && !cssTailOk(document.body, st)) document.body.appendChild(st);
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
  /* مالك عرض المكتبة هو مقبض المكتبة (localStorage.goby.libw). هنا بنقرا قيمته بس،
     ولو مفيش قيمة (أول تشغيل) بنكتب الافتراضي ٣٤٤ مرة واحدة ونسجّله، فالمقبض يقراه
     من بعد كده. قبل كده الموديولين كانوا بيكتبوا نفس الخاصية برقمين مختلفين
     (٣٤٤ هنا و٣٦٠ عند المقبض) فعرض المكتبة كان بيترجّح ١٦ بكسل ~٢ مرة/ث. */
  var LIBW_KEY = "goby.libw";
  function libWidth() {
    var v = 0;
    try { v = parseFloat(localStorage.getItem(LIBW_KEY) || "") || 0; } catch (e) {}
    if (!v) {
      try { v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--u-libw")) || 344; } catch (e) { v = 344; }
      try { localStorage.setItem(LIBW_KEY, String(Math.round(v))); } catch (e) {}
    }
    return Math.round(v);
  }
  function colsWant() {
    var cs = getComputedStyle(document.documentElement);
    var libw = libWidth();
    var inspw = parseFloat(cs.getPropertyValue("--u-inspw")) || 300;
    var hidden = document.body.classList.contains("noinsp");
    return libw + "px minmax(0,1fr) " + (hidden ? 0 : inspw) + "px";
  }
  var _colsKey = "", _colsVal = "";
  function applyCols() {
    var app = byId("app");
    if (!app || innerWidth <= 820) return;
    /* applyCols بتتنادى من settle() مع كل دفعة mutation في الصفحة. قراءة
       getComputedStyle (متغيرات CSS) في كل مرة بتجبر style+layout. اللي بيغيّر
       القيمة فعلاً هو عرض النافذة وحالة لوحة الخصائص — لو ما اتغيروش مفيش داعي نقيس. */
    var key = innerWidth + "|" + (document.body.classList.contains("noinsp") ? 1 : 0) + "|" + libWidth();
    if (key === _colsKey && _colsVal && app.style.getPropertyValue("grid-template-columns") === _colsVal) return;
    var want = colsWant();
    _colsKey = key;
    /* المقارنة بالقيمة اللي المتصفح بيرجّعها مش بالنص اللي بنكتبه: المتصفح بيطبّع
       القيمة (minmax(0,1fr) بترجع minmax(0px, 1fr))، فالمقارنة كانت بتفشل كل مرة
       → كتابة جديدة → الـMutationObserver اللي تحت بيرصد الـstyle → applyCols تاني.
       بنخزّن القيمة بعد القراءة، والشرط اللي فوق بيقارن بيها. */
    var cur = app.style.getPropertyValue("grid-template-columns");
    if (cur !== want || app.style.getPropertyPriority("grid-template-columns") !== "important") {
      app.style.setProperty("grid-template-columns", want, "important");
      cur = app.style.getPropertyValue("grid-template-columns");
    }
    _colsVal = cur;
  }
  /* المقبض بينده الدالة دي بعد ما يغيّر عرض المكتبة — مالك واحد للكتابة */
  window.gmApplyCols = applyCols;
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

  /* الشريط الجانبي القديم #tabs مش جزء من الواجهة الحالية: التصنيفات #uiCats
     والتابات #uiTabs هما المالك. قاعدة اللغة في gm-i18n.css كانت بترجّعه يظهر
     في وضع الإنجليزي (display:flex!important) فيقع فوق عمود التصنيفات ويغطيه.
     هنا بنقفله بالإنلاين !important — مفيش ورقة ستايل تقدر تغلب الإنلاين. */
  function hideLegacyRail() {
    var t = byId("tabs");
    if (!t) return;
    if (t.style.getPropertyValue("display") !== "none" || t.style.getPropertyPriority("display") !== "important") {
      t.style.setProperty("display", "none", "important");
    }
    if (t.getAttribute("aria-hidden") !== "true") t.setAttribute("aria-hidden", "true");
  }

  /* عمود أسماء المسارات لازم يقف على حدّ صف كامل. لو ارتفاع العمود مش مضاعف
     ارتفاع الصف، آخر صف بيبان نصّه تحت الحدّ — وده بيبان «مقطوع» حتى لو السكرول
     شغال. بنقصّر العمودين (الأسماء واللينز) لأقرب عدد صفوف صحيح، والسكرول زي ما هو. */
  function snapTLRows() {
    var wrap = byId("tlwrap"), names = byId("names"), scroll = byId("scroll");
    if (!wrap || !names || !scroll) return;
    var first = names.firstElementChild;
    var row = first ? first.getBoundingClientRect().height : 0;
    if (!row || row < 8) return;
    var h = wrap.clientHeight;
    if (h < row) return;
    /* الحدّ لازم يقع على آخر صف بيدخل كامل. الصفوف مش كلها بنفس الارتفاع (فيه صف
       بريسيتات أقصر)، فبناخد آخر صف آخره جوه الحدّ بدل ما نضرب عدد × ارتفاع. */
    var top = names.getBoundingClientRect().top, limit = top + h, want = 0;
    Array.prototype.forEach.call(names.children, function (r) {
      var b = r.getBoundingClientRect().bottom;
      if (b <= limit + 0.5) want = Math.round(b - top);
    });
    if (!want) { var off = Math.max(0, Math.round(first.getBoundingClientRect().top - top)); want = Math.round(off + Math.floor((h - off) / row) * row); }
    if (want <= 0 || want > h) return;
    var px = want + "px";
    if (names.style.height !== px) {
      names.style.height = px; names.style.maxHeight = px; names.style.flex = "0 0 auto";
    }
    if (scroll.style.height !== px) {
      scroll.style.height = px; scroll.style.maxHeight = px;
    }
    /* التثبيت ده للارتفاع بس. flex:0 0 auto هنا كان بيخلّي #scroll يتوسّع بعرض
       المحتوى بدل ما يقصّه، فـ scrollWidth كان بيساوي clientWidth في كل زوم و
       scrollLeft واقف على صفر: التايم لاين ما كانش بيتنقّل أفقيًا أصلاً وكل حاجة
       بعد حدود الشاشة كانت بتتقص. لازم يفضل عنصر flex عادي بعرض الشاشة. */
    if (scroll.style.flex !== "1 1 0") scroll.style.flex = "1 1 0";
  }
  function hookSnapTL() {
    if (window.__ui16snap) return; window.__ui16snap = 1;
    var run = function () { try { snapTLRows(); } catch (e) {} };
    addEventListener("resize", function () { clearTimeout(window.__snapT); window.__snapT = setTimeout(run, 120); });
    /* buildTL بيعيد بناء الصفوف — بنلفّها عشان نسنب بعد كل بناء */
    try {
      if (typeof window.buildTL === "function" && !window.buildTL.__snap) {
        var ob = window.buildTL;
        var w = function () { var r = ob.apply(this, arguments); requestAnimationFrame(run); return r; };
        w.__snap = 1; window.buildTL = w;
      }
    } catch (e) {}
    /* صفوف بتتضاف متأخر (مسار بريسيتات) — بنسنب تاني أول ما العمود يتغيّر */
    try {
      var nm = byId("names");
      if (nm && !nm.__snapObs) {
        nm.__snapObs = 1;
        new MutationObserver(function () { requestAnimationFrame(run); }).observe(nm, { childList: true });
      }
    } catch (e) {}
    setTimeout(run, 800); setTimeout(run, 2000); setTimeout(run, 4000);
  }

  var busy = false;
  function settle() {
    if (busy) return;
    /* أثناء التشغيل مفيش تغيير حقيقي في الواجهة، وأي قياس layout هنا بيقطع الفريم
       (كل دفعة mutation كانت بتعمل settle كامل). بنأجلها لحد ما التشغيل يقف. */
    if (window.S && window.S.playing) return;
    if (window.__GM_URG && window.__GM_URG()) return;
    busy = true;
    requestAnimationFrame(function () {
      busy = false;
      try { keepCssLast(); } catch (e) {}
      try { hideLegacyRail(); } catch (e) {}
      try { snapTLRows(); } catch (e) {}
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
    [keepCssLast, hideLegacyRail, hookSnapTL, buildTop, buildDocBar, hookInsp, hookSettings, applySet, renderLib, applyCols, watchAll].forEach(function (fn) {
      try { fn(); } catch (e) { try { console.warn("ui16 boot " + fn.name, e); } catch (_) {} }
    });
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
  /* كان بيشتغل كل 900 مللي ويعمل keepCssLast+applyCols+settle — كلهم بيقروا layout
     (65 مللي للدورة) حتى لو مفيش أي تغيير في الصفحة. بقى بيشتغل بس لما فيه تغيير
     حقيقي (mutation) أو ناقص جزء من الواجهة، ومش أثناء التشغيل. */
  var _u16dirty = 1, _u16t = 0;
  try {
    new MutationObserver(function () {
      if (_u16dirty) return;
      _u16dirty = 1;
      clearTimeout(_u16t);
      _u16t = setTimeout(function () { /* نستنى أول فرصة هادية */ }, 0);
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
  setInterval(function () {
    var missing = !byId("uiCats") || !byId("uTopBar");
    if (!_u16dirty && !missing) return;
    if (window.S && window.S.playing) return;
    _u16dirty = 0;
    keepCssLast(); applyCols(); hideLegacyRail();
    try { applySet(); } catch (e) {}
    try { watchExport(); } catch (e) {}
    var lib = byId("lib");
    if (lib && !byId("uiCats")) renderLib();
    if (!byId("uTopBar")) { var t = byId("top"); if (t) { t.__ui16 = 0; buildTop(); } }
    settle();
  }, 900);
  document.addEventListener("DOMContentLoaded", function () { keepCssLast(); });


  /* ================= نافذة الإعدادات (نمط كمتازيا) ================= */
  var SETKEY = "goby.ui16.settings";
  var SET = Object.assign({
    theme: "dark", lang: "ar", tips: 1,
    w: 1920, h: 1080, fps: 30, defDur: 5,
    expName: "", expQuality: "high", expKind: "mp4", openFolder: 1,
    vol: 0.8, mute: 0, uiSfx: 1,
    quality: 0.5, anim: 1, autosave: 0
  }, (function () { try { return JSON.parse(localStorage.getItem(SETKEY) || "{}") || {}; } catch (e) { return {}; } })());

  function saveSet() { try { localStorage.setItem(SETKEY, JSON.stringify(SET)); } catch (e) {} }
  function applySet() {
    try {
      document.documentElement.setAttribute("data-theme", SET.theme);
      document.documentElement.setAttribute("data-uiscale", SET.uiScale || "m");
      document.body.classList.toggle("u-notips", !+SET.tips);
      document.body.classList.toggle("u-noanim", !+SET.anim);
      if (window.S) { try { S.vol = +SET.vol; S.mute = !!+SET.mute; } catch (e) {} }
      try { if (typeof pqSet === "function" && Math.abs((window.S ? S.q : 0) - SET.quality) > 0.01) pqSet(+SET.quality, true); } catch (e) {}
      try {
        if (typeof lang !== "undefined" && lang && SET.lang !== lang) {
          var bl = byId("bLang"); if (bl) bl.click();
        }
      } catch (e) {}
    } catch (e) {}
  }
  /* مشروع فيه أي كليب مرئي؟ (نص/شكل/خلفية/صورة/فيديو/استوديو... أي حاجة غير صوت ومؤثرات) */
  function hasVisualClips() {
    try { return !!(window.S && (S.clips || []).some(function (c) { return c && c.type && c.type !== "audio" && c.type !== "fx" })); } catch (e) { return false }
  }
  function applyExport() {
    var d = byId("expDlg");
    if (!d) return;
    /* لو المستخدم اختار بروفايل تصدير بعد ما النافذة فتحت، البروفايل هو اللي يكسب:
       الإعدادات المحفوظة كانت بتتطبق تاني بعد 160 و700 مللي وبتكتب فوق نسبة
       الفريمات بتاعة البروفايل (بروفايل 4K مثلًا كان بيطلع 100% بدل 50%). */
    /* أي لمسة من المستخدم في نافذة التصدير (صيغة، نسبة، دقة، بروفايل) بتمنع
       الإعدادات المحفوظة من إنها تكتب فوق اختياره بعد 160/700 مللي.
       ده اللي كان بيخلي M4A يطلع فيديو MP4: الصيغة كانت بترجع mp4 بعد الدوسة. */
    if (window.__exUserTouched || window.__exProfPicked) return;
    var mul = byId("exMul"), k = byId("exKind"), nm = byId("pjName");
    var m = SET.expQuality === "high" ? "100" : SET.expQuality === "mid" ? "75" : "50";
    try {
      if (mul && String(mul.value) !== m) { mul.value = m; mul.dispatchEvent(new Event("input", { bubbles: true })); mul.dispatchEvent(new Event("change", { bubbles: true })); }
      /* نوع التصدير المحفوظ: لو كان صوت بس (M4A/WAV/MP3) والمشروع فيه كليب مرئي،
         منسترجعوش — كان التصدير اللي بعده بيطلع ملف صوت بس من غير ما المستخدم يختار. */
      var wantKind = SET.expKind;
      if (wantKind && /^(m4a|wav|mp3)$/i.test(String(wantKind)) && hasVisualClips()) wantKind = "mp4";
      if (k && wantKind && k.value !== wantKind) { k.value = wantKind; k.dispatchEvent(new Event("change", { bubbles: true })); }
      /* الزرار الظاهر لازم يطابق النوع اللي التصدير هيستخدمه فعلاً: كان ممكن يبان MP4
         والتصدير يطلع M4A صوت بس (شوف الشكل: بادج M4A وزرار MP4 منوّر). */
      try {
        var seg = byId("segKind");
        if (seg && k) Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) { b.classList.toggle("on", b.dataset.v === k.value) });
      } catch (e) {}
      if (nm && SET.expName && !nm.value) { nm.value = SET.expName; nm.dispatchEvent(new Event("change", { bubbles: true })); }
      var rw = byId("exResW"), rh = byId("exResH");
      if (rw && rh && SET.expRes) {
        var q = String(SET.expRes).split("x");
        if (String(rw.value) !== q[0]) { rw.value = q[0]; rw.dispatchEvent(new Event("input", { bubbles: true })); rw.dispatchEvent(new Event("change", { bubbles: true })); }
        if (String(rh.value) !== q[1]) { rh.value = q[1]; rh.dispatchEvent(new Event("input", { bubbles: true })); rh.dispatchEvent(new Event("change", { bubbles: true })); }
      }

    } catch (e) {}
  }
  /* الإعدادات بتتطبق مرة واحدة لحظة ما نافذة التصدير تتفتح — مش كل شوية،
     ومش بنلمس «نطاق التصدير» خالص لأنه قرار المستخدم لكل تصدير. */
  var expWasOpen = false;
  function watchExport() {
    var d = byId("expDlg");
    if (!d) return;
    /* #expDlg عنصر div بيتفتح بـdisplay:flex — مش <dialog> */
    var cs = getComputedStyle(d);
    var open = !!(d.open || d.hasAttribute("open") || (cs.display !== "none" && cs.visibility !== "hidden" && d.getBoundingClientRect().height > 20));
    if (open && !expWasOpen) {
      expWasOpen = true;
      window.__exDlgOpenedAt = Date.now();
      document.body.classList.add("u-expopen");
      /* مرتين بس بعد الفتح: النافذة بتحط بريسيتها الافتراضي بعد أول لحظة */
      [160, 700].forEach(function (t) {
        setTimeout(function () { try { applyExport(); } catch (e) {} }, t);
      });
    }
    if (!open) { expWasOpen = false; window.__exProfPicked = 0; window.__exUserTouched = false; document.body.classList.remove("u-expopen"); }
  }
  function hookExport() { watchExport(); }
  /* «المستخدم لمس نافذة التصدير»: مستمع على مستوى الصفحة (capture) لأن النافذة
     بتتعمل بعد الإقلاع، واللمسة ممكن تحصل قبل ما watchExport يلاحظ إنها اتفتحت. */
  try {
    if (!window.__exTouchHook) {
      window.__exTouchHook = 1;
      var markTouch = function (e) {
        try { if (e && e.target && e.target.closest && e.target.closest('#expDlg')) window.__exUserTouched = true; } catch (_) { }
      };
      ['pointerdown', 'mousedown', 'touchstart', 'click', 'change', 'input', 'keydown'].forEach(function (ev) {
        document.addEventListener(ev, markTouch, true);
      });
    }
  } catch (e) {}

  function applyCanvas() {
    try {
      var pw = byId("pjW"), ph = byId("pjH"), pf = byId("pjFps");
      if (pw) { pw.value = SET.w; pw.dispatchEvent(new Event("change", { bubbles: true })); }
      if (ph) { ph.value = SET.h; ph.dispatchEvent(new Event("change", { bubbles: true })); }
      if (pf) { pf.value = String(SET.fps); pf.dispatchEvent(new Event("change", { bubbles: true })); }
      if (window.S) { S.w = +SET.w; S.h = +SET.h; S.fps = +SET.fps; }
      if (typeof sizeCanvas === "function") sizeCanvas();
      if (typeof render === "function") render(true);
      if (typeof toast === "function") toast("الكانفس: " + SET.w + "×" + SET.h + " · " + SET.fps + "fps");
    } catch (e) {}
  }

  var CATS = [
    ["عام", "gear"], ["الكانفس", "aspect"], ["التصدير", "export"], ["الصوت", "music"],
    ["الاختصارات", "keys"], ["الأداء", "live"], ["التحديثات", "download"], ["عن البرنامج", "info"]
  ];
  var ICONX = { info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8h.01M11 11h1v6h1", keys: "M4 7h16v10H4zM7 10h2v2H7zM11 10h2v2h-2zM15 10h2v2h-2zM7 14h10", download: "M12 4v10M8 11l4 4 4-4M5 19h14" };
  function icx(n, sz) { return ic(ICONX[n] ? n : n, sz); }

  function row(label, ctrl, note) {
    var d = el("div", "u-row");
    var l = el("div", "u-rl"); l.innerHTML = "<span>" + label + "</span>" + (note ? '<i>' + note + "</i>" : "");
    d.appendChild(l);
    var c = el("div", "u-rc"); c.appendChild(ctrl); d.appendChild(c);
    return d;
  }
  function sel(opts, val, on) {
    var s = el("select", "u-in");
    opts.forEach(function (o) { var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; if (String(o[0]) === String(val)) op.selected = true; s.appendChild(op); });
    s.onchange = function () { on(s.value); saveSet(); applySet(); };
    return s;
  }
  function num(val, min, max, on) {
    var i = el("input", "u-in"); i.type = "number"; i.min = min; i.max = max; i.value = val;
    i.onchange = function () { on(+i.value); saveSet(); };
    return i;
  }
  function txt(val, ph, on) {
    var i = el("input", "u-in"); i.type = "text"; i.value = val || ""; i.placeholder = ph || "";
    i.oninput = function () { on(i.value); saveSet(); };
    return i;
  }
  function sw(val, on) {
    var b = el("button", "u-sw" + (+val ? " on" : ""));
    b.type = "button"; b.innerHTML = "<i></i>";
    b.onclick = function () { var v = b.classList.toggle("on") ? 1 : 0; on(v); saveSet(); applySet(); };
    return b;
  }
  function rng(val, on) {
    var i = el("input", "u-in u-rng"); i.type = "range"; i.min = 0; i.max = 1; i.step = 0.05; i.value = val;
    i.oninput = function () { on(+i.value); saveSet(); applySet(); };
    return i;
  }
  function btn(t, on, pri) { var b = el("button", "u-btn" + (pri ? " pri" : "")); b.type = "button"; b.textContent = t; b.onclick = on; return b; }

  function pane(name) {
    var p = el("div", "u-pane");
    var V = function (t) { var b = el("b", "u-val"); b.textContent = t; return b; };

    if (name === "عام") {
      p.appendChild(row("الثيم", sel([["dark", "داكن"], ["light", "فاتح"]], SET.theme, function (v) { SET.theme = v; })));
      p.appendChild(row("اللغة", sel([["ar", "العربية"], ["en", "English"]], SET.lang, function (v) { SET.lang = v; })));
      p.appendChild(row("حجم خط الواجهة", sel([["s", "صغير"], ["m", "عادي"], ["l", "كبير"]], SET.uiScale || "m", function (v) { SET.uiScale = v; document.documentElement.setAttribute("data-uiscale", v); })));
      p.appendChild(row("تلميحات الأدوات", sw(SET.tips, function (v) { SET.tips = v; })));
      p.appendChild(row("حركات الواجهة", sw(SET.anim, function (v) { SET.anim = v; })));
      p.appendChild(row("فتح آخر مشروع عند البدء", sw(SET.reopen || 0, function (v) { SET.reopen = v; })));
      p.appendChild(row("اتجاه الواجهة", V("من اليمين للشمال (زي كمتازيا)"), "ثابت"));

    } else if (name === "الكانفس") {
      p.appendChild(row("العرض", num(SET.w, 16, 4096, function (v) { SET.w = v; }), "بكسل"));
      p.appendChild(row("الارتفاع", num(SET.h, 16, 4096, function (v) { SET.h = v; }), "بكسل"));
      p.appendChild(row("معدل الفريمات", sel([[24, "24"], [25, "25"], [30, "30"], [50, "50"], [60, "60"]], SET.fps, function (v) { SET.fps = +v; })));
      p.appendChild(row("المدة الافتراضية للعنصر", num(SET.defDur, 1, 60, function (v) { SET.defDur = v; }), "ثانية"));
      p.appendChild(row("المقاس الجاهز", (function () {
        var s = el("select", "u-in");
        [["1920,1080", "أفقي 16:9"], ["1080,1920", "رأسي 9:16"], ["1080,1080", "مربع 1:1"], ["1080,1350", "4:5"]].forEach(function (o) {
          var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; s.appendChild(op);
        });
        s.onchange = function () { var v = s.value.split(","); SET.w = +v[0]; SET.h = +v[1]; saveSet(); openSettings("الكانفس"); };
        return s;
      })()));
      p.appendChild(row("خلفية الكانفس", sel([["black", "أسود"], ["white", "أبيض"], ["checker", "شطرنج"]] , SET.canvasBg || "black", function (v) { SET.canvasBg = v; try { byId("cv").style.background = v === "white" ? "#fff" : v === "checker" ? "repeating-conic-gradient(#2a2d33 0 25%,#202329 0 50%) 50%/16px 16px" : "#000"; } catch (e) {} })));
      p.appendChild(row("", btn("طبّق على المشروع الحالي", applyCanvas, true)));

    } else if (name === "التصدير") {
      p.appendChild(row("اسم الملف الافتراضي", txt(SET.expName, "اسم المشروع", function (v) { SET.expName = v; }), "بيتحط في اسم المشروع"));
      p.appendChild(row("الصيغة", sel([["mp4", "MP4"], ["webm", "WebM"], ["mov", "MOV"], ["mkv", "MKV"], ["wav", "WAV"], ["mp3", "MP3"]], SET.expKind || "mp4", function (v) { SET.expKind = v; }), "بتتطبق على نافذة التصدير"));
      p.appendChild(row("جودة التصدير", sel([["high", "عالية (100%)"], ["mid", "متوسطة (75%)"], ["low", "سريعة (50%)"]], SET.expQuality, function (v) { SET.expQuality = v; }), "بتتطبق على نافذة التصدير"));
      p.appendChild(row("دقة التصدير", sel([["1920x1080", "1080p"], ["2560x1440", "1440p"], ["3840x2160", "4K"], ["1080x1920", "رأسي 1080×1920"]], SET.expRes || "1920x1080", function (v) { SET.expRes = v; }), "بتتطبق على نافذة التصدير"));
      p.appendChild(row("فتح المجلد بعد التصدير", sw(SET.openFolder, function (v) { SET.openFolder = v; }), "في نسخة الديسكتوب"));
      p.appendChild(row("مكان الحفظ", V("مجلد التنزيلات"), "بيتحدد من المتصفح"));
      p.appendChild(row("", btn("افتح نافذة التصدير", function () { var b = byId("bExp"); if (b) b.click(); }, true)));

    } else if (name === "الصوت") {
      p.appendChild(row("مستوى صوت المعاينة", rng(SET.vol, function (v) { SET.vol = v; })));
      p.appendChild(row("كتم المعاينة", sw(SET.mute, function (v) { SET.mute = v; })));
      p.appendChild(row("أصوات الواجهة", sw(SET.uiSfx, function (v) { SET.uiSfx = v; })));
      p.appendChild(row("مستوى الموسيقى", rng(SET.musVol == null ? 0.7 : SET.musVol, function (v) { SET.musVol = v; })));
      p.appendChild(row("مستوى المؤثرات", rng(SET.fxVol == null ? 0.9 : SET.fxVol, function (v) { SET.fxVol = v; })));
      p.appendChild(row("مخرج الصوت", V("مخرج النظام"), "بيتحدد من الويندوز"));

    } else if (name === "الاختصارات") {
      /* القايمة بتتقرا من سجل الاختصارات الحقيقي (GMKEYS.commands) — كانت مكتوبة
         بإيدها فكانت بتوعد بـCtrl+M وCtrl+G وF شاشة كاملة وكلهم مش موصولين. */
      var KROWS = [];
      try {
        var CMD = (window.GMKEYS && GMKEYS.commands) || [];
        var seenK = {};
        CMD.forEach(function (k) {
          var combos = [];
          try { combos = GMKEYS.keys.eff(k) || []; } catch (e) { combos = k.def || []; }
          if (!combos.length) return;
          var txt = combos.map(function (cb) { try { return GMKEYS.keys.pretty(cb); } catch (e) { return String(cb); } }).join(" / ");
          if (!txt || seenK[k.id]) return;
          seenK[k.id] = 1;
          KROWS.push([txt, k.label]);
        });
      } catch (e) { KROWS = []; }
      /* احتياطي لو السجل مش متحمّل لأي سبب */
      if (!KROWS.length) KROWS = [["مسافة", "تشغيل / إيقاف"], ["S", "قص عند المؤشر"], ["Ctrl+Z", "تراجع"], ["Delete", "حذف المحدد"]];
      KROWS.forEach(function (k) {
        var d = el("div", "u-row");
        d.innerHTML = '<div class="u-rl"><span>' + k[1] + '</span></div><div class="u-rc"><kbd class="u-kbd">' + k[0] + "</kbd></div>";
        p.appendChild(d);
      });

    } else if (name === "الأداء") {
      p.appendChild(row("جودة المعاينة", sel([[1, "كاملة"], [0.5, "نصف"], [0.25, "ربع"]], SET.quality, function (v) { SET.quality = +v; }), "بتتطبق فورًا"));
      p.appendChild(row("حركات الواجهة", sw(SET.anim, function (v) { SET.anim = v; })));
      p.appendChild(row("الحفظ التلقائي", sel([[0, "مقفول"], [1, "كل دقيقة"], [2, "كل ٥ دقايق"]], SET.autosave, function (v) { SET.autosave = +v; })));
      p.appendChild(row("عدد خطوات التراجع", sel([[50, "50"], [100, "100"], [200, "200"]], SET.undoSteps || 100, function (v) { SET.undoSteps = +v; }), "بيتطبق على المشروع الجديد"));
      p.appendChild(row("معاينة أثناء السحب", sw(SET.liveDrag == null ? 1 : SET.liveDrag, function (v) { SET.liveDrag = v; })));
      p.appendChild(row("امسح بيانات الواجهة", btn("امسح", function () {
        try { localStorage.removeItem("goby.libw"); localStorage.removeItem("gmPanels"); toast("اتمسحت — أعد تحميل الصفحة"); } catch (e) {}
      })));

    } else if (name === "التحديثات") {
      p.appendChild(row("النسخة الحالية", V(window.BUILD_VERSION || "—")));
      p.appendChild(row("قناة التحديث", sel([["stable", "المستقرة"], ["beta", "التجريبية"]], SET.channel || "stable", function (v) { SET.channel = v; })));
      p.appendChild(row("تحديث تلقائي", sw(SET.autoUpd == null ? 1 : SET.autoUpd, function (v) { SET.autoUpd = v; })));
      p.appendChild(row("آخر فحص", V(SET.lastCheck || "لسه مفيش")));
      p.appendChild(row("", btn("تحقق الآن", function () {
        SET.lastCheck = new Date().toLocaleString("ar-EG");
        saveSet(); openSettings("التحديثات");
        try {
          if (typeof checkVer === "function") { checkVer(); toast("بيتحقق من التحديث…"); }
          else fetch("version.json?h=" + Date.now()).then(function (r) { return r.json(); }).then(function (j) { toast("آخر نسخة: " + (j.v || j.version || "—")); }).catch(function () { toast("مقدرتش أتحقق"); });
        } catch (e) { toast("مقدرتش أتحقق"); }
      }, true)));

    } else if (name === "عن البرنامج") {
      var d = el("div", "u-about");
      d.innerHTML = '<div class="u-logo">G</div><div><b>Goby mon</b><br><span>نسخة ' + (window.BUILD_VERSION || "—") + '</span></div>';
      p.appendChild(d);
      p.appendChild(row("الترخيص", V("مجاني")));
      p.appendChild(row("النظام", V("Windows · ويب")));
      p.appendChild(row("المتصفح", V((navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.map(function (b) { return b.brand; }).slice(0, 1).join("")) || "Chrome")));
      p.appendChild(row("", btn("صفحة المصادر والتراخيص", function () { var b = byId("bCred"); if (b) b.click(); })));
      p.appendChild(row("", btn("اتعلم الاختصارات", function () { openSettings("الاختصارات"); })));
    }
    return p;
  }

  var curCat = "عام";
  function openSettings(cat) {
    curCat = cat || curCat;
    var ov = byId("uSetOv");
    if (!ov) {
      ov = el("div", "u-ov"); ov.id = "uSetOv";
      ov.innerHTML = '<div class="u-dlg" id="uSet"><header><b>الإعدادات</b><button class="u-x" type="button" title="اقفل">✕</button></header>' +
        '<div class="u-setBody"><nav id="uSetNav"></nav><div id="uSetPane"></div></div>' +
        '<footer><span class="u-hint">الإعدادات بتتحفظ على الجهاز وتتطبق أول ما تفتح البرنامج</span><button class="u-btn pri" id="uSetOk" type="button">تم</button></footer></div>';
      document.body.appendChild(ov);
      ov.addEventListener("click", function (e) { if (e.target === ov) closeSettings(); });
      ov.querySelector(".u-x").onclick = closeSettings;
      ov.querySelector("#uSetOk").onclick = closeSettings;
    }
    var nav = byId("uSetNav"); nav.innerHTML = "";
    CATS.forEach(function (c) {
      var b = el("button", "u-nav" + (c[0] === curCat ? " on" : "")); b.type = "button";
      b.innerHTML = ic(c[1], 15) + "<span>" + c[0] + "</span>";
      b.onclick = function () { curCat = c[0]; openSettings(c[0]); };
      nav.appendChild(b);
    });
    var paneEl = byId("uSetPane"); paneEl.innerHTML = ""; paneEl.appendChild(pane(curCat));
    /* في حاجة بتكتب display:none إنلاين على اللوح (مش من هنا)، فبعد أول قفل
       كان زرار الإعدادات بيفضل ميت للأبد: الكلاس on بيتضاف والإنلاين بيكسب.
       بنشيل الإنلاين قبل الفتح — اللوح مالك ظهوره. */
    try { ov.style.removeProperty("display"); } catch (e) {}
    ov.classList.add("on");
    document.body.classList.add("u-setopen");
  }
  function closeSettings() {
    var ov = byId("uSetOv"); if (ov) ov.classList.remove("on");
    document.body.classList.remove("u-setopen");
  }
  window.openSettings = openSettings;
  window.__ui16apply = applySet;

  function hookSettings() {
    if (window.__ui16setHook) return;
    window.__ui16setHook = 1;
    /* كابشر: بيمسك الضغطة قبل أي هاندلر بيركّبه التطبيق على الزر */
    document.addEventListener("click", function (e) {
      var b = e.target && e.target.closest && e.target.closest("#bSet");
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      try { openSettings(); } catch (err) { console.warn("ui16 settings", err); }
    }, true);
    document.addEventListener("keydown", function (e) {
      var ov = byId("uSetOv");
      if (e.key === "Escape" && ov && ov.classList.contains("on")) { closeSettings(); e.stopPropagation(); e.preventDefault(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === "," || e.code === "Comma")) { e.preventDefault(); openSettings(); }
    }, true);
  }

  /* ---------- فحص القطع/الخروج بره الشاشة ---------- */
  window.__ui16audit = function () {
    var out = { view: [innerWidth, innerHeight], overflow: [], hiddenTools: [], cols: null, topFit: null, overlaps: [], spill: [] };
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
    /* تداخل حقيقي: عنصرين ظاهرين مش أب/ابن بيتقاطعوا. الفحص القديم كان بيستثني
       #uiCats و#uiTabs و#grid من الفحص، فالتداخل اللي المستخدم شافه كان بيعدّي. */
    function vis(e) {
      var cs = getComputedStyle(e), r = e.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05 && r.width > 3 && r.height > 3;
    }
    /* المستطيل بعد القص: العنصر اللي جوه حاوية overflow:hidden/auto بيتقص عليها،
       فمش تداخل حقيقي لو اللي باين منه بس هو اللي بيتقاطع. */
    function clipRect(e) {
      var r = e.getBoundingClientRect(), x0 = r.left, y0 = r.top, x1 = r.right, y1 = r.bottom, p = e.parentElement;
      while (p) {
        var cs = getComputedStyle(p);
        if (cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.overflowY !== "visible") {
          var pr = p.getBoundingClientRect();
          x0 = Math.max(x0, pr.left); y0 = Math.max(y0, pr.top); x1 = Math.min(x1, pr.right); y1 = Math.min(y1, pr.bottom);
        }
        p = p.parentElement;
      }
      return { left: x0, top: y0, right: x1, bottom: y1 };
    }
    ["#lib", "#top", "#insp", "#wstabs"].forEach(function (sel) {
      var root = $(sel); if (!root) return;
      var all = Array.prototype.filter.call(root.querySelectorAll("*"), vis);
      for (var i = 0; i < all.length && out.overlaps.length < 40; i++) {
        for (var j = i + 1; j < all.length; j++) {
          var a = all[i], b = all[j];
          if (a.contains(b) || b.contains(a)) continue;
          /* شارة/نجمة فوق مصغّر جوه نفس البلاطة = تصميم، مش تداخل */
          var ta = a.closest(".it"), tb = b.closest(".it");
          if (ta && ta === tb) continue;
          var ra = clipRect(a), rb = clipRect(b);
          var ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          var oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (ox > 2 && oy > 2) {
            out.overlaps.push({ in: sel, a: (a.id || a.className || a.tagName) + "", b: (b.id || b.className || b.tagName) + "", ox: Math.round(ox), oy: Math.round(oy) });
            break;
          }
        }
      }
    });
    /* عنصر طالع بره حدود اللوحة اللي جواه */
    ["#lib", "#uiCats", "#uiTabs", "#grid", "#insp"].forEach(function (sel) {
      var p = $(sel); if (!p) return;
      var pr = p.getBoundingClientRect();
      Array.prototype.forEach.call(p.querySelectorAll("*"), function (e) {
        if (!vis(e)) return;
        if (getComputedStyle(e).position === "fixed") return;
        var r = e.getBoundingClientRect();
        if (r.right > pr.right + 2 || r.left < pr.left - 2 || r.bottom > pr.bottom + 2 || r.top < pr.top - 2) {
          if (out.spill.length < 20) out.spill.push({ in: sel, el: (e.id || e.className || e.tagName) + "", r: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] });
        }
      });
    });
    return out;
  };
})();
