// @ts-check
/* shell2_tools.js — bridge: our registered studio tools inside the new shell.
   Loads the tool runtime lazily and mounts the tool editor inside #stage,
   so the shell's rail, panel, preview and timeline stay around it.
   Nothing about a tool's own behaviour is changed. */
(function () {
  var LOADED = false, LOADING = null, BASE = document.styleSheets.length;
  var DEPS = ['ds.js', 'icons.js', 'toolman.js', 'st-core.js', 'studio.js'];
  /* toolman.js lives in dist/ in some builds: try the root first, then dist/ */
  var FALLBACK = { 'toolman.js': 'dist/toolman.js' };

  /* tool id -> the rail category it belongs to in the new shell */
  /* محرّكات الأدوات اللي بتتحمّل مع ملف الأداة: st-world.js بيرسم بـ window.WORLD
     اللي جاي من world.js، ولو مش موجود بيرجع من غير ما يرسم حاجة (شاشة فاضية) */
  var EXTRA = { world: ['world.js'] };

  var CATS = {
    anno: ['card', 'st-card', 'stickman', 'templates', 'charts', 'datanews', 'datacmp', 'datachips', 'social', 'socialsim', 'map', 'geo'],
    anim: ['motion', 'carousel3d', 'objects3d'],
    more: ['char3d', 'rig2d', 'world', 'scenes', 'fig3d', 'cpp3d']
  };

  function load() {
    if (LOADED) return Promise.resolve(true);
    if (LOADING) return LOADING;
    LOADING = DEPS.reduce(function (p, f) {
      return p.then(function () {
        return new Promise(function (res) {
          var s = document.createElement('script');
          s.src = f;
          s.onload = function () { res(/** @type {any} */ (true)); };
          s.onerror = function () {
            if (!FALLBACK[f]) { res(/** @type {any} */ (false)); return; }
            var s2 = document.createElement('script');
            s2.src = FALLBACK[f];
            s2.onload = function () { res(/** @type {any} */ (true)); };
            s2.onerror = function () { res(/** @type {any} */ (false)); };
            document.head.appendChild(s2);
          };
          document.head.appendChild(s);
        });
      });
    }, Promise.resolve()).then(function () {
      LOADED = !!(window.STU && window.STC);
      return LOADED;
    });
    return LOADING;
  }

  function st_rtl() {
    return (document.documentElement.getAttribute('dir') || 'rtl') === 'rtl';
  }

  function mount() {
    var stage = document.getElementById('stage');
    var el = document.getElementById('studio');
    if (!stage || !el) return null;
    /* fixed to the stage's rect: the studio never takes part in the shell's grid,
       so the shell layout cannot move and the tool fills the preview area */
    /* keep the shell's arrangement exactly as designed while a tool is open */
    var app = document.getElementById('app');
    var mob = window.matchMedia('(max-width:820px)').matches;
    if (app) app.style.gridTemplateColumns = mob ? '52px minmax(0,1fr)' : '96px 252px minmax(0,1fr) 286px';
    var r = stage.getBoundingClientRect();
    /* on a phone the preview keeps its strip at the top of the stage and the tool
       editor takes the space under it, so the result stays visible while editing */
    if (mob) {
      /* على الموبايل الشاشة مش كفاية لمعاينة + محرر + تايم لاين مع بعض:
         الأداة بتاخد المسرح كله والتايم لاين بيتخبى لحد ما تتقفل */
      document.body.classList.add('toolfocus');
      var tlv = document.getElementById('tl');
      /* mount() بتتنادى أكتر من مرة، فبنحفظ الحالة الأصلية مرة واحدة بس
         وإلا التايم لاين يفضل مخفي بعد القفل */
      if (tlv) { if (tlv.dataset.shdisp === undefined) tlv.dataset.shdisp = tlv.style.display || ''; tlv.style.setProperty('display', 'none', 'important'); }
      var appv = document.getElementById('app');
      if (appv) { if (appv.dataset.shrows === undefined) appv.dataset.shrows = appv.style.gridTemplateRows || ''; appv.style.setProperty('grid-template-rows', 'auto auto minmax(0,1fr) 0px', 'important'); }
      /* المعاينة بتفضل فوق (هي اللي بترسم المشهد صح) والتايم لاين بيتخبى،
         فالمحرر بياخد الطول اللي فضل من المسرح */
      var wrap = document.getElementById('canvaswrap');
      if (wrap) {
        var wr = wrap.getBoundingClientRect();
        var top = wr.bottom + 4;
        r = /** @type {any} */ ({ left: r.left, top: top, width: r.width, height: Math.max(240, r.bottom - top) });
      }
      /* زرار رجوع للتايم لاين: على الموبايل التايم لاين بيتخبى والأداة بتاخد مكانه،
         فلازم يبقى فيه طريقة واضحة ترجّعه */
      if (!document.getElementById('shTlBack')) {
        var bk = document.createElement('button');
        bk.id = 'shTlBack';
        bk.textContent = '\u25be التايم لاين';
        bk.style.cssText = 'position:fixed;z-index:40;left:8px;bottom:10px;height:32px;padding:0 12px;border-radius:16px;border:1px solid #3a3e46;background:#1d1f24;color:#e8eaf0;font:700 12px Cairo,sans-serif;box-shadow:0 6px 18px #000a';
        bk.onclick = function () { close(); };
        document.body.appendChild(bk);
      }
      /* الأداة بتتقفل من أكتر من مكان (زرار رجوع جوه المحرر، Esc، أو الأداة نفسها)
         فبنراقب حالة المحرر ونرجّع التايم لاين أول ما يتقفل بأي طريقة */
      if (!window.__shWatch) {
        window.__shWatch = setInterval(function () {
          var el = document.getElementById('studio');
          var rr = el ? el.getBoundingClientRect() : null;
          var vis = el && getComputedStyle(el).display !== 'none' && rr.width > 10 && rr.height > 10;
          var stillOpen = el && el.classList.contains('inshell') && vis;
          if (stillOpen) return;
          clearInterval(window.__shWatch); window.__shWatch = null; unfocus();
        }, 400);
      }
    } else {
      /* desktop: the preview keeps a 320px column on the leading edge and the tool
         editor takes the rest, so the result stays visible while editing */
      stage.classList.add('toolopen');
      var wrap2 = document.getElementById('canvaswrap');
      if (wrap2) {
        var w2 = wrap2.getBoundingClientRect();
        var left = st_rtl() ? r.left : w2.right + 6;
        var right = st_rtl() ? w2.left - 6 : r.right;
        r = /** @type {any} */ ({ left: left, top: r.top, width: Math.max(240, right - left), height: r.height });
      }
    }
    el.style.position = 'fixed';
    el.style.inset = 'auto';
    el.style.left = r.left + 'px';
    el.style.top = r.top + 'px';
    el.style.width = r.width + 'px';
    el.style.height = r.height + 'px';
    el.style.zIndex = '6';
    el.style.borderRadius = '10px';
    el.style.overflow = 'hidden';
    el.classList.add('inshell');
    if (!document.getElementById('shstudio-css')) {
      var st = document.createElement('style');
      st.id = 'shstudio-css';
      st.textContent = '#studio.inshell .sth{display:none!important}';
      document.head.appendChild(st);
    }
    return el;
  }

  /* the tool's own stylesheet must never restyle the shell: prefix every rule with #studio */
  function scopeToolCss() {
    var sheets = [].slice.call(document.styleSheets).slice(BASE);
    sheets.forEach(function (sh) {
      var owner = sh.ownerNode;
      if (!owner || owner.id === 'shstudio-css' || owner.dataset.scoped) return;
      var txt = owner.textContent || '';
      if (!txt.trim()) return;
      var out = '';
      var walk = function (rules) {
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i];
          if (r.cssRules && !r.selectorText) {
            var head = r.cssText.slice(0, r.cssText.indexOf('{'));
            out += head + '{'; walk(r.cssRules); out += '}';
            continue;
          }
          if (!r.selectorText) continue;
          var sel = r.selectorText.split(',').map(function (x) {
            x = x.trim();
            return x.indexOf('#studio') >= 0 ? x : '#studio ' + x;
          }).join(',');
          out += sel + '{' + (r.style ? r.style.cssText : '') + '}';
        }
      };
      try { walk(sh.cssRules); } catch (e) { return; }
      owner.textContent = out;
      owner.dataset.scoped = '1';
    });
  }

  /* load one tool's own script here, with an absolute URL and no async flag:
     the studio's own loader keeps a failed attempt cached and then never retries,
     which left a tile opening an empty editor. */
  function preload(id) {
    var e = (window.TOOLMAN || []).filter(function (x) { return x.id === id; })[0];
    if (!e) return Promise.resolve(false);
    if (window.STC && window.STC.get(id)) return Promise.resolve(true);
    if (window.STU) { window.STU._load = window.STU._load || {}; window.STU._load[id] = null; }
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = new URL(e.file, location.href).href;
      s.onload = function () { res(!!(window.STC && window.STC.get(id))); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }

  /* محرّكات إضافية للأداة، بترتيب: لازم تكون موجودة قبل ما الأداة ترسم */
  function preloadExtras(id) {
    var list = EXTRA[id] || [];
    if (!list.length) return Promise.resolve(true);
    return list.reduce(function (p, f) {
      return p.then(function () {
        return new Promise(function (res) {
          var s = document.createElement('script');
          s.src = new URL(f, location.href).href;
          s.onload = function () { res(/** @type {any} */ (true)); };
          s.onerror = function () { say('مش قادر أحمّل محرّك الأداة: ' + f); res(false); };
          document.head.appendChild(s);
        });
      });
    }, Promise.resolve(true));
  }

  function open(id) {
    return load().then(function (ok) {
      if (!ok) { say('مش قادر أحمّل محرك الأدوات'); return false; }
      /* لو الاستوديو اتقفل قبل كده (بعد «إضافة إلى Timeline» مثلاً) لازم يتفتح تاني،
         مش بس أول مرة، وإلا الضغط على الأداة في الشريط ما بيعملش حاجة */
      var stEl = document.getElementById('studio');
      var stVis = stEl && getComputedStyle(stEl).display !== 'none' && stEl.getBoundingClientRect().width > 10;
      if (!window.STU.el || !stVis) { try { STU.open(); } catch (e) { say(String(e.message || e)); return false; } }
      mount();
      window.SHTOOLS.last = id;
      try { var pn = document.getElementById('panel'); if (pn && window.matchMedia('(max-width:820px)').matches) pn.classList.remove('open'); } catch (e) {}
      return preloadExtras(id).then(function () { return preload(id); }).then(function () { return after(id); });
    });
  }

  function after(id) {
      try { STU.openTool(id); } catch (e) { say(String(e.message || e)); return false; }
      scopeToolCss(); mount();
      setTimeout(function () { scopeToolCss(); mount(); }, 600);
      setTimeout(function () { scopeToolCss(); mount(); }, 1500);
      /* inside the shell we show only the tool editor, never the studio's own card grid */
      setTimeout(function () {
        var ed = document.getElementById('stEd');
        if (ed) ed.classList.add('on');
        var g = document.querySelector('#studio .stgrid');
        if (g) g.style.display = 'none';
      }, 500);
      return true;
  }

  function unfocus() {
    try { var bk = document.getElementById('shTlBack'); if (bk) bk.remove(); } catch (e) {}
    try { document.body.classList.remove('toolfocus'); } catch (e) {}
    try {
      var tlv = document.getElementById('tl');
      if (tlv && tlv.dataset.shdisp !== undefined) { tlv.style.removeProperty('display'); if (tlv.dataset.shdisp) tlv.style.display = tlv.dataset.shdisp; delete tlv.dataset.shdisp; }
      var appv = document.getElementById('app');
      if (appv && appv.dataset.shrows !== undefined) { appv.style.removeProperty('grid-template-rows'); if (appv.dataset.shrows) appv.style.gridTemplateRows = appv.dataset.shrows; delete appv.dataset.shrows; }
    } catch (e) {}
    try { if (window.__shWatch) { clearInterval(window.__shWatch); window.__shWatch = null; } } catch (e) {}
  }

  function close() {
    unfocus();
    var stg = document.getElementById('stage');
    if (stg) stg.classList.remove('toolopen');
    var el = document.getElementById('studio');
    if (el && el.classList.contains('inshell')) { try { STU.close(); } catch (e) {} }
  }

  function say(m) {
    var n = document.getElementById('shnote');
    if (!n) return;
    n.textContent = m; n.style.display = 'block';
    clearTimeout((/** @type {any} */ (say))._t); (/** @type {any} */ (say))._t = setTimeout(function () { n.style.display = 'none'; }, 2600);
  }

  /* real tool tiles, taken from the registry once it is loaded */
  var STATIC = [
    ['card', ['كروت', 'Cards']],
    ['charts', ['إنفوجرافيك', 'Infographic']],
    ['datanews', ['حزمة أرقام', 'Numbers pack']],
    ['datacmp', ['مقارنة رقمين', 'Two-number compare']],
    ['datachips', ['شرائح أرقام', 'Number chips']],
    ['social', ['سوشيال', 'Social']],
    ['map', ['خرائط', 'Maps']],
    ['carousel3d', ['كاروسيل 3D', '3D carousel']],
    ['char3d', ['شخصيات 3D', '3D characters']],
    ['world', ['مشاهد', 'Scenes']],
    ['cpp3d', ['مكتبة cpp-3d', 'cpp-3d library']]
  ];

  window.SHTOOLS = { open: open, close: close, load: load, mount: mount, cats: CATS, list: STATIC, preload: preload };
})();
