/*!
 * gm-i18n.js — محرك تبديل اللغة الحيّ (عربي ⇄ إنجليزي) لواجهة Goby mon.
 * Live language engine for the Goby mon UI: Arabic (default) <-> English.
 *
 * - كل النصوص في ملف واحد: gm-i18n-pack.js (مفاتيح: [عربي, إنجليزي]).
 * - مفيش نص محروق في الكود هنا: المحرك بيبدّل نصوص الـDOM الحيّة من الملف.
 * - التبديل فوري من غير إعادة تحميل، والتخطيط بيفضل زي ما هو (اتجاه بس هو اللي بيتقلب).
 * - الاختيار بيتحفظ في localStorage عن طريق I18N (مفتاح goby.lang).
 *
 * الواجهة العامة:  GM_I18N.t(x) / .apply(root) / .setLang('ar'|'en') / .lang
 */
(function (g, d) {
  'use strict';
  if (g.GM_I18N) return;

  var PACK = g.GM_I18N_PACK || {};
  var RULES = g.GM_I18N_RULES || [];

  /* ---------- 1) الخرائط ---------- */
  var A2E = Object.create(null), E2A = Object.create(null);
  function addPair(a, e) {
    if (!a || !e || a === e) return;
    if (!(a in A2E)) A2E[a] = e;
    if (!(e in E2A)) E2A[e] = a;
  }
  for (var k in PACK) { if (PACK[k]) addPair(PACK[k][0], PACK[k][1]); }
  function addPairs(list) { for (var i = 0; i < list.length; i++) addPair(list[i][0], list[i][1]); }

  /* حروف الوحدات المفردة (ع/ط/ث في شريط المشروع، ش/ي في الميكسر):
     بتترجم في سياق الكلاس بتاعها بس، عشان أي حرف تاني في التطبيق ما يتلمسش. */
  var UNITS = (g.GM_I18N_UNITS || []).map(function (u) { return { sel: u[0], ar: u[1], en: u[2] }; });
  function unitText(el, raw) {
    if (!UNITS.length || !el || !el.closest) return null;
    var body = String(raw).trim(); if (!body) return null;
    var en = curLang() === 'en';
    for (var i = 0; i < UNITS.length; i++) {
      var u = UNITS[i];
      var from = en ? u.ar : u.en, to = en ? u.en : u.ar;
      if (body !== from) continue;
      if (el.closest(u.sel)) {
        var lead = (String(raw).match(/^\s*/) || [''])[0];
        var trail = (String(raw).match(/\s*$/) || [''])[0];
        return lead + to + trail;
      }
    }
    return null;
  }

  var FR = [], RV = [];
  (function buildRules() {
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      try { FR.push({ re: new RegExp(r[0]), tpl: r[2] }); } catch (e) {}
      /* القوالب فيها أقواس/نقاط حرفية (زي «$1 — $2 ($3)») — لازم تتهرّب قبل ما تتحوّل
         لمجموعة regex، وإلا أي شرطة في نص عربي بتتلفّ بأقواس كل مرة بيتطبق الترجمة. */
      var src = String(r[2]).replace(/[$@](\d)/g, '\u0001')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\u0001/g, '(.+?)');
      try { RV.push({ re: new RegExp('^' + src + '$'), tpl: r[1] }); } catch (e) {}
    }
  })();

  function curLang() {
    try { if (g.I18N && g.I18N.lang) return g.I18N.lang; } catch (e) {}
    return 'ar';
  }

  /* ---------- 2) الترجمة ---------- */
  function expand(tpl, m, depth) {
    return String(tpl).replace(/([$@])(\d)/g, function (all, kind, n) {
      var v = m[+n];
      if (v == null) return '';
      if (kind === '$') return v;
      return depth < 2 ? core(v, depth + 1) : v;
    });
  }
  function core(s, depth) {
    depth = depth || 0;
    if (s == null) return s;
    var en = curLang() === 'en';
    var hit = en ? A2E[s] : E2A[s];
    if (hit != null) return hit;
    /* سطور مركبة بـ« • »: بنترجم كل جزء لوحده */
    if (s.indexOf(' • ') > 0) {
      var parts = s.split(' • '), changed = false, mapped = parts.map(function (x) {
        var y = core(x, depth + 1); if (y !== x) changed = true; return y;
      });
      if (changed) return mapped.join(' • ');
    }
    var list = en ? FR : RV;
    for (var i = 0; i < list.length; i++) {
      var m = list[i].re.exec(s);
      if (m) {
        var out = expand(list[i].tpl, m, depth);
        if (out && out !== s) return out;
      }
    }
    return s;
  }
  function t(s) {
    if (s == null) return s;
    var str = String(s);
    var lead = (str.match(/^\s*/) || [''])[0];
    var trail = (str.match(/\s*$/) || [''])[0];
    var body = str.slice(lead.length, str.length - trail.length);
    if (!body) return str;
    var out;
    if (body.indexOf('\n') >= 0) {
      out = body.split('\n').map(function (line) { return core(line, 0); }).join('\n');
    } else {
      out = core(body, 0);
    }
    return out === body ? str : lead + out + trail;
  }

  /* ---------- 3) المرور على الـDOM ---------- */
  var SKIP_TAG = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CANVAS: 1, SVG: 1, CODE: 1, PRE: 1 };
  var ATTRS = ['title', 'placeholder', 'aria-label', 'data-tip', 'alt'];
  var APPLYING = false;

  function skipped(el) {
    return !!(el.closest && el.closest('[data-i18n-skip],[contenteditable="true"]'));
  }
  function apply(root) {
    if (APPLYING) return;
    root = root || d.body;
    if (!root) return;
    APPLYING = true;
    try {
      var en = curLang() === 'en';
      /* النصوص */
      if (root.nodeType === 3) {
        var p0 = root.parentNode;
        if (p0 && !SKIP_TAG[p0.nodeName] && !skipped(p0)) root.nodeValue = t(root.nodeValue);
      } else if (root.nodeType === 1 || root.nodeType === 9 || root.nodeType === 11) {
        var walker = d.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var n, todo = [];
        while ((n = walker.nextNode())) {
          var p = n.parentNode;
          if (!p || SKIP_TAG[p.nodeName] || skipped(p)) continue;
          var uv = unitText(p.nodeType === 1 ? p : p.parentElement, n.nodeValue);
          if (uv != null) { if (uv !== n.nodeValue) todo.push([n, uv]); continue; }
          if (!/[\u0600-\u06FF]/.test(n.nodeValue) && !(en === false && /[A-Za-z]{3}/.test(n.nodeValue))) continue;
          var v = t(n.nodeValue);
          if (v !== n.nodeValue) todo.push([n, v]);
        }
        for (var i = 0; i < todo.length; i++) todo[i][0].nodeValue = todo[i][1];
      }
      /* الخصائص — العنصر نفسه كمان، مش بس اللي جواه */
      var els = [];
      if (root.nodeType === 1) els.push(root);
      if (root.querySelectorAll) {
        var found = root.querySelectorAll('[title],[placeholder],[aria-label],[data-tip],[alt]');
        for (var q = 0; q < found.length; q++) els.push(found[q]);
      }
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        if (skipped(el)) continue;
        for (var a = 0; a < ATTRS.length; a++) {
          var cur = el.getAttribute(ATTRS[a]);
          if (!cur) continue;
          var nv = t(cur);
          if (nv !== cur) el.setAttribute(ATTRS[a], nv);
        }
      }
    } finally { APPLYING = false; }
  }

  /* ---------- 4) مراقبة اللوحات اللي بتتبني وقت التشغيل ---------- */
  var obs = null, pending = [], flushT = 0;
  function queue(node) {
    if (!node) return;
    pending.push(node);
    if (flushT) return;
    flushT = setTimeout(function () {
      flushT = 0;
      var list = pending; pending = [];
      for (var i = 0; i < list.length; i++) {
        try { if (list[i].isConnected !== false) apply(list[i].nodeType === 1 ? list[i] : list[i].parentNode); } catch (e) {}
      }
    }, 60);
  }
  function watch(on) {
    if (on && !obs && g.MutationObserver) {
      obs = new MutationObserver(function (recs) {
        if (APPLYING) return;
        for (var i = 0; i < recs.length; i++) {
          var r = recs[i];
          if (r.type === 'childList') {
            for (var j = 0; j < r.addedNodes.length; j++) {
              var nd = r.addedNodes[j];
              if (nd.nodeType === 1 || nd.nodeType === 3) queue(nd);
            }
          } else if (r.type === 'characterData') {
            queue(r.target);
          } else if (r.type === 'attributes') {
            if (!APPLYING && r.target) apply(r.target);
          }
        }
      });
      obs.observe(d.body, {
        childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ATTRS
      });
    } else if (!on && obs) { obs.disconnect(); obs = null; }
  }

  /* ---------- 5) زرار اللغة + عنوان الصفحة ---------- */
  var titleAr = d.title || '';
  function paintButton() {
    var b = d.getElementById('bLang');
    if (!b) return;
    /* المعالج القديم (b5) بيعمل toggle تاني بعد بتاعنا فيرجّع اللغة — بنشيله */
    if (b.onclick) b.onclick = null;
    var en = curLang() === 'en';
    var label = en ? 'AR' : 'EN';
    var tip = en ? 'Switch to Arabic' : 'التبديل للإنجليزية';
    var span = b.querySelector('.tb-lbl');
    if (span) { if (span.textContent !== label) span.textContent = label; }
    else if (!b.querySelector('.tb-ic') && b.textContent !== label) b.textContent = label;
    if (b.title !== tip) b.title = tip;
    b.setAttribute('aria-label', tip);
    if (b.dataset) b.dataset.tip = tip;
    b.setAttribute('data-on', en ? '1' : '0');
    b.setAttribute('data-i18n-skip', '1');
  }
  function paintTitle() {
    var want = curLang() === 'en' ? t(titleAr) : titleAr;
    if (d.title !== want) d.title = want;
  }

  /* ---------- 6) التبديل ---------- */
  function afterLang() {
    var en = curLang() === 'en';
    d.documentElement.classList.toggle('lang-en', en);
    d.documentElement.classList.toggle('lang-ar', !en);
    paintButton();
    paintTitle();
    apply(d.body);
    watch(en); /* في العربي مفيش حاجة تترجم — بنوقف المراقب */
    /* اللوحات اللي بتتحفظ كـHTML وقت التبديل: نطلب إعادة رسم */
    try { if (typeof g.req === 'function') g.req(); } catch (e) {}
    try { d.dispatchEvent(new CustomEvent('gm:lang', { detail: { lang: curLang() } })); } catch (e) {}
    setTimeout(function () { apply(d.body); paintButton(); }, 250);
    setTimeout(function () { apply(d.body); paintButton(); }, 1200);
  }

  function setLang(l) {
    if (l !== 'ar' && l !== 'en') return;
    try { g.I18N.setLang(l); } catch (e) {}
    afterLang();
  }

  /* ---------- 6b) الستايل بتاعنا لازم يفضل آخر حاجة في المستند ---------- */
  function keepCssLast() {
    var st = d.getElementById('gmI18nLive');
    if (!st) {
      st = d.createElement('style');
      st.id = 'gmI18nLive';
      st.textContent = '@import url("gm-i18n.css");';
    }
    /* نفس القاعدة بتاعة ui16: ستايل حيّ تاني في الطرف = إحنا الاتنين في الآخر، مفيش داعي
       نرجع نفسنا آخر عنصر كل مرة (كان بينتج appendChild متبادل كل فريم). */
    var _last = d.body && d.body.lastElementChild;
    var _tailOk = _last === st || (_last && _last.tagName === 'STYLE' && /Live$/.test(_last.id || ''));
    if (d.body && !_tailOk) d.body.appendChild(st);
  }

  /* ---------- 7) التركيب ---------- */
  function boot() {
    /* نغذي قاموس I18N كمان، عشان أي كود بيستخدم I18N.localize/addWords يشتغل بنفس الكلمات */
    try {
      var pairs = [];
      for (var k in PACK) if (PACK[k]) pairs.push(PACK[k]);
      if (g.I18N && g.I18N.addWords && pairs.length) g.I18N.addWords(pairs);
    } catch (e) {}
    /* زرار اللغة: بنستبدل المعالج بمعالجنا (نفس السلوك + إعادة رسم كاملة) */
    d.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('#bLang') : null;
      if (!b) return;
      ev.preventDefault();
      setLang(curLang() === 'ar' ? 'en' : 'ar');
    }, true);
    keepCssLast();
    setInterval(keepCssLast, 800);
    g.langPaint = paintButton;
    g.langLabel = function () { return curLang() === 'en' ? 'ع' : 'EN'; };

    var wrap = function () {
      try {
        var orig = g.I18N.setLang;
        if (orig && !orig.__gm) {
          g.I18N.setLang = function (l) {
            orig.call(g.I18N, l);
            if (!APPLYING) afterLang();
          };
          g.I18N.setLang.__gm = 1;
        }
      } catch (e) {}
    };
    wrap();
    afterLang();
    /* اللوحات بتتبني متأخر — بنعيد التطبيق كام مرة في أول ثانيتين */
    [0, 120, 400, 900, 1800, 3000].forEach(function (ms) { setTimeout(function () { apply(d.body); paintButton(); }, ms); });
    /* لو الملفين اتحمّلوا بترتيب مختلف */
    setTimeout(wrap, 0);
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();

  g.GM_I18N = {
    t: t, apply: apply, setLang: setLang, addPairs: addPairs,
    get lang() { return curLang(); },
    get dir() { return curLang() === 'ar' ? 'rtl' : 'ltr'; },
    pack: PACK
  };
})(window, document);
