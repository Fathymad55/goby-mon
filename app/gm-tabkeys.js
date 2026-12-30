/* gm-tabkeys.js — فتح كل تاب باختصار + بحث إنجليزي في لوحة الأوامر (GM)
   =====================================================================
   الملف ده بيكمّل الاختصارات ولوحة الأوامر اللي موجودين (gm-keys.js / cmdpal.js)
   من غير ما يلمسهم:

   ١) كل تاب في البرنامج بقى له اختصار:
        Alt+1…9            تابات ١–٩   (ميديا، خلفيات، انتقالات، حركة، خامات، نصوص…)
        Alt+Shift+1…9      تابات ١٠–١٨
        Ctrl+Shift+1…9     تابات ١٩–٢٧
        Alt+0              كل التابات والأدوات (الدرج الجانبي)
      الترقيم ثابت بالـid مش بترتيب الشاشة، عشان لو تاب اتقفل أو مجموعته اتطوت
      الاختصار يفضل على نفس التاب.

   ٢) لوحة الأوامر (Ctrl+K) بقت تلاقي كل تاب — مش تابات المكتبة بس — وكل أداة
      بالعربي وبالإنجليزي (media / transitions / color grading / background removal…)،
      وبتعرض جنب التاب اختصاره.

   ٣) الأوامر بتتسجّل في GMKEYS.commands، فبتظهر لوحدها في شاشة الاختصارات
      (F1) وبتتحفظ وتتغيّر من هناك زي الباقي.

   كود أصلي. مفيش أي مكتبة خارجية. */
(function () {
  'use strict';
  if (window.GMTABKEYS) return;
  window.GMTABKEYS = 1;

  /* ---------- أسماء إنجليزية للتابات (للوصف والبحث) ---------- */
  var EN = {
    media: ['Media', 'media library import clips videos audio'],
    bg: ['Backgrounds', 'background papers colors plates'],
    trans: ['Transitions', 'transition between clips'],
    an: ['Motion', 'animation motion presets'],
    stock: ['Stock assets', 'stock footage images photos'],
    text: ['Text', 'titles text typography fonts'],
    cap: ['Captions', 'subtitles captions srt vtt'],
    tts: ['Voice-over', 'text to speech voice narration'],
    shape: ['3D elements', 'shapes 3d objects'],
    filt: ['Filters', 'filters lut look'],
    lk: ['Color grading', 'color grading correction lut'],
    fx: ['Effects', 'effects'],
    afx: ['Audio effects', 'audio effects sound'],
    vfx: ['VFX effects', 'vfx visual effects particles'],
    flags: ['Flags', 'flags countries'],
    icons: ['Icons', 'icons symbols glyphs'],
    tmpl: ['Templates', 'templates ready projects'],
    sfx: ['Sounds', 'sound effects sfx music'],
    af: ['Audio plus', 'audio tracks'],
    mg: ['Motion graphics', 'motion graphics infographic'],
    quran: ['Quran', 'quran verses'],
    wb: ['Whiteboard', 'whiteboard drawing hand'],
    gshape: ['Ready shapes', 'shapes ready'],
    gmpre: ['Presets', 'presets motion'],
    studio: ['Tool studio', 'studio tools panel'],
    audit: ['Audit', 'audit check'],
    nar: ['Narrator', 'narrator recording voice over panel']
  };
  /* ---------- أسماء إنجليزية للأدوات ---------- */
  var ENTOOL = {
    particles: 'particles', carousel3d: 'carousel 3d', charts: 'charts infographic graphs',
    datanews: 'numbers pack full screen infographic data', datacmp: 'compare two numbers data',
    datachips: 'number chips overlay data', motion: 'motion graphics weather lighting',
    objects3d: '3d models objects library', map: 'map route', geo: 'map analysis geo',
    social: 'social media designs', socialsim: 'social simulator', stickman: 'stickman',
    card: 'card', world: 'scene world', rig2d: 'rig 2d character bones',
    templates: 'templates', styles: 'montage styles', styles40: '40 montage styles',
    svgscene: 'editable svg scene', char3d: '3d characters', toon2d: 'cartoon character',
    bgcut: 'background removal cutout chroma', facepuppet: 'talking face puppet',
    handwrite: 'handwriting write', cpp3d: 'cpp-3d library 3d', letters3d: '3d letters',
    phys2d: 'physics 2d', quran: 'quran', papermorph: 'papermorph paper'
  };

  /* ---------- ترتيب التابات الثابت (الترقيم بيتبعه) ---------- */
  var ORDER = ['media', 'bg', 'trans', 'an', 'stock', 'text', 'cap', 'tts', 'shape', 'filt',
    'lk', 'fx', 'afx', 'vfx', 'flags', 'icons', 'tmpl', 'sfx', 'af', 'mg', 'quran', 'wb',
    'gshape', 'gmpre', 'studio', 'audit', 'nar'];

  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
    return s.replace(/\s+/g, ' ').trim();
  }
  function prettyCombo(cb) {
    try { if (window.GMKEYS && GMKEYS.keys && GMKEYS.keys.pretty) return GMKEYS.keys.pretty(cb); } catch (e) {}
    return String(cb || '').replace('Digit', '').replace(/\+/g, ' + ');
  }
  function isEn() { try { return !!(window.I18N && I18N.lang === 'en'); } catch (e) { return false; } }
  function say(m) { try { if (typeof toast === 'function') toast(m); } catch (e) {} }

  /* ---------- قائمة التابات الحقيقية وقت التشغيل ---------- */
  function tabList() {
    var out = [], seen = {};
    function push(o) {
      if (!o || !o.key || seen[o.key]) return;
      seen[o.key] = 1; out.push(o);
    }
    var lib = window.LIBTABS || [];
    var btns = [].slice.call(document.querySelectorAll('#tabs button'));
    var domTab = {};
    btns.forEach(function (b) { var dt = b.getAttribute('data-t'); if (dt) domTab[dt] = b; });
    /* ١) بترتيبنا الثابت — تاب مكتبة، أو زرار تاب ليه data-t ومش في LIBTABS (زي بريسيتات) */
    ORDER.forEach(function (id) {
      for (var i = 0; i < lib.length; i++) {
        if (lib[i][0] !== id) continue;
        push({ key: id, id: id, ar: lib[i][1], kind: 'lib' });
        return;
      }
      if (domTab[id]) push({ key: id, id: id, ar: (domTab[id].textContent || '').trim(), kind: 'lib', el: domTab[id] });
    });
    /* ٢) أي تاب مكتبة جديد مش في ترتيبنا (بيتضاف في الآخر) */
    lib.forEach(function (t) { push({ key: t[0], id: t[0], ar: t[1], kind: 'lib' }); });

    /* ٣) أزرار التابات الخاصة (استوديو الأدوات / تدقيق / تعليق صوتي) */
    btns.forEach(function (b) {
      var dt = b.getAttribute('data-t');
      if (dt) { push({ key: dt, id: dt, ar: (b.textContent || '').trim(), kind: 'lib', el: b }); return; }
      if (b.classList.contains('tgrp')) return;                 /* عنوان مجموعة مش تاب */
      var txt = (b.textContent || '').trim();
      if (!txt) return;
      var KEYBYID = { tStudio: 'studio', auditBtn: 'audit', tNarr: 'nar' };
      var key = KEYBYID[b.id] || ('b:' + norm(txt));
      var ARNAME = { nar: 'الراوي (لوحة التعليق الصوتي)' };
      push({ key: key, id: null, ar: ARNAME[key] || txt, kind: 'btn', el: b });
    });

    out.forEach(function (t, i) { t.slot = i + 1; t.combo = comboFor(i + 1); t.en = (EN[t.key] || [t.ar])[0]; t.kw = (EN[t.key] || ['', ''])[1] || ''; });
    return out;
  }
  /* Alt+1..9 · Alt+Shift+1..9 · Ctrl+Shift+1..9 */
  function comboFor(n) {
    if (n < 1) return null;
    var d = ((n - 1) % 9) + 1;
    if (n <= 9) return 'Alt+Digit' + d;
    if (n <= 18) return 'Alt+Shift+Digit' + d;
    if (n <= 27) return 'Ctrl+Shift+Digit' + d;
    return null;
  }
  function openTab(t) {
    try {
      if (t.kind === 'lib') {
        if (typeof window.openLibTab === 'function') { window.openLibTab(t.id); return true; }
        var b = document.querySelector('#tabs button[data-t="' + t.id + '"]');
        if (b) { b.click(); return true; }
      } else if (t.el) { t.el.click(); return true; }
      else {
        var b2 = document.querySelector('#tabs button[data-t="' + t.id + '"]');
        if (b2) { b2.click(); return true; }
      }
    } catch (e) {}
    return false;
  }

  /* ---------- تسجيل أوامر التابات في محرّك الاختصارات ---------- */
  var lastCombo = {};
  function ensure() {
    try { publish(); } catch (e) {}
    var K = window.GMKEYS;
    if (!K || !K.commands) return 0;
    var CMD = K.commands, en = isEn(), n = 0;
    var GRP = en ? 'Tabs' : 'التابات';
    var tabs = tabList();
    tabs.forEach(function (t) {
      if (!t.combo) return;
      var id = 'tab:' + t.key;
      var label = (en ? 'Open tab: ' + t.en : 'فتح تاب: ' + t.ar);
      var hit = null;
      for (var i = 0; i < CMD.length; i++) if (CMD[i].id === id) { hit = CMD[i]; break; }
      if (hit) {                                  /* موجود: بنحدّث النص بس (لو اللغة اتغيّرت) */
        if (hit.label !== label) hit.label = label;
        if (hit.group !== GRP) hit.group = GRP;
        if (!hit.def || hit.def[0] !== t.combo) { hit.def = [t.combo]; }
        return;
      }
      CMD.push({ id: id, group: GRP, label: label, def: [t.combo], run: (function (tt) {
        return function () { if (!openTab(tt)) say(isEn() ? 'Tab not available now' : 'التاب مش متاح دلوقتي'); };
      })(t) });
      n++;
    });
    /* كل التابات والأدوات */
    var allId = 'tab:all';
    var hasAll = CMD.some(function (c) { return c.id === allId; });
    if (!hasAll) {
      CMD.push({ id: allId, group: GRP, label: en ? 'All tabs & tools' : 'كل التابات والأدوات',
        def: ['Alt+Digit0'], run: function () {
          try { if (window.ALLNAV && ALLNAV.open) { ALLNAV.open(); return; } } catch (e) {}
          try { document.getElementById('anvBtn').click(); } catch (e) {}
        } });
      n++;
    } else {
      CMD.forEach(function (c) {
        if (c.id !== allId) return;
        c.label = en ? 'All tabs & tools' : 'كل التابات والأدوات';
        c.group = GRP;
      });
    }
    /* «حذف وسد الفراغ» لازم يعمل نفس اللي مفتاح R بيعمله بالظبط
       (tl-cam بيمسك R ويعمل النسخة اللي بتحافظ على مسارات الكاميرا).
       من غير كده الأمر من لوحة الأوامر كان بيعمل حاجة تانية غير الاختصار. */
    CMD.forEach(function (c) {
      if (c.id !== 'ripple' || c.__gmTabRipple) return;
      c.__gmTabRipple = 1;
      var f = c.run;
      c.run = function () {
        try { if (window.TLCAM && TLCAM.ripple) return TLCAM.ripple(); } catch (e) {}
        return f.apply(this, arguments);
      };
    });
    lastCombo = {};
    tabs.forEach(function (t) { lastCombo['tab:' + t.key] = t.combo; });
    return n;
  }

  /* ---------- لوحة الأوامر: بحث إنجليزي + كل التابات ---------- */
  function enrichPalette() {
    var P = window.CMDPAL;
    if (!P || !P.entries) return;
    var E = P.entries();
    if (!E || !E.length) return;
    publish();
    var byAr = {}, seen = {};
    tabList().forEach(function (t) { if (t.kind === 'lib') byAr[norm(t.ar)] = t; });
    /* ضمان وجود كل تاب في الجرد حتى لو cmdpal اتحمّل قبلنا (fallback) */
    E.forEach(function (e) {
      if (!e || e.src !== 'تاب') return;
      var t = byAr[norm(e.label)];
      if (t) seen[t.key] = 1;
    });
    tabList().forEach(function (t) {
      if (seen[t.key]) return;
      if (E.some(function (e) { return e.src === 'تاب' && norm(e.label) === norm(t.ar); })) return;
      E.push({
        src: 'تاب', grp: prettyCombo(t.combo) || (isEn() ? 'Screens' : 'شاشات'),
        label: isEn() ? t.en : t.ar, nl: norm(isEn() ? t.en : t.ar),
        nk: norm(t.ar + ' ' + t.en + ' ' + t.kw + ' ' + t.key),
        run: function () { openTab(t); }, pri: 2, need: null, why: '', dis: ''
      });
    });
    hintCombos(); hookInput();
    var q = document.getElementById('cpQ');
    if (q) { try { q.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
  }
  /* تلميح الاختصار جنب التاب — بيتعاد مع كل كتابة، عشان لو اللوحة أعادت بناء جردها
     (تحميل ستايلات ٤٠) التلميح يرجع بدل ما يختفي */
  function hintCombos() {
    var P = window.CMDPAL;
    if (!P || !P.entries) return;
    var E = P.entries();
    if (!E || !E.length) return;
    var byAr = {};
    tabList().forEach(function (t) { if (t.kind === 'lib') byAr[norm(t.ar)] = t; });
    E.forEach(function (e) {
      if (!e || e.src !== 'تاب') return;
      var t = byAr[norm(e.label)];
      if (!t || !t.combo) return;
      var pr = prettyCombo(t.combo);
      var g = String(e.grp || '');
      if (pr && g.indexOf(pr) < 0) e.grp = pr;
    });
  }
  function hookInput() {
    var q = document.getElementById('cpQ');
    if (!q || q.__gmTabHook) return;
    q.__gmTabHook = 1;
    var f = q.oninput;
    q.oninput = function () { try { hintCombos(); } catch (e) {} return f ? f.apply(this, arguments) : undefined; };
  }

  /* ---------- كلمات إنجليزية + شاشات زيادة للوحة الأوامر ---------- */
  /* cmdpal.js بيقرا الحاجتين دول وقت بناء الجرد، فالبحث بالإنجليزي بيفضل شغال
     حتى لو اللوحة أعادت بناء نفسها (تحميل ستايلات ٤٠ مثلًا). */
  function publish() {
    var kw = { tabs: {}, tools: {} };
    tabList().forEach(function (t) {
      var e = EN[t.key] || ['', ''];
      kw.tabs[t.key] = (e[0] + ' ' + (e[1] || '') + ' ' + t.key).replace(/\s+/g, ' ').trim();
    });
    for (var k in ENTOOL) kw.tools[k] = (ENTOOL[k] + ' ' + k).replace(/\s+/g, ' ').trim();
    window.GM_ENKW = kw;
    var cmb = {};
    tabList().forEach(function (t) { if (t.combo) cmb[t.key] = prettyCombo(t.combo); });
    window.GM_TAB_COMBO = cmb;
    window.GM_EXTRA_TABS = tabList().filter(function (t) { return t.kind !== 'lib'; }).map(function (t) {
      return { ar: t.ar, en: t.en, grp: prettyCombo(t.combo) || (isEn() ? 'Screens' : 'شاشات'),
        run: function () { openTab(t); } };
    });
  }

  /* ---------- التحميل ---------- */
  function boot() {
    publish();
    ensure();
    var P = window.CMDPAL;
    if (P && P.open && !P.__gmTabWrap) {
      P.__gmTabWrap = 1;
      var _open = P.open;
      P.open = function () {
        var r = _open.apply(this, arguments);
        try { ensure(); enrichPalette(); } catch (e) {}
        return r;
      };
    }
    try {
      if (window.I18N && I18N.on && !window.__gmTabI18n) {
        window.__gmTabI18n = 1;
        I18N.on(function () { try { ensure(); } catch (e) {} });
      }
    } catch (e) {}
  }

  function tick() { try { ensure(); } catch (e) {} }
  [0, 400, 1200, 2500, 5000, 9000].forEach(function (ms) { setTimeout(tick, ms); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  addEventListener('load', boot);

  /* ---------- واجهة للاختبار ---------- */
  window.GMTABKEYS = {
    tabs: tabList, ensure: ensure, open: openTab, comboFor: comboFor,
    openAll: function () { try { ALLNAV.open(); return true; } catch (e) { return false; } },
    enrich: enrichPalette
  };
})();
