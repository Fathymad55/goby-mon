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
  var CATS = {
    anno: ['card', 'st-card', 'stickman', 'templates', 'charts', 'datanews', 'datacmp', 'datachips', 'social', 'socialsim', 'map', 'geo'],
    anim: ['motion', 'carousel3d', 'objects3d'],
    more: ['char3d', 'rig2d', 'world', 'scenes', 'fig3d']
  };

  function load() {
    if (LOADED) return Promise.resolve(true);
    if (LOADING) return LOADING;
    LOADING = DEPS.reduce(function (p, f) {
      return p.then(function () {
        return new Promise(function (res) {
          var s = document.createElement('script');
          s.src = f;
          s.onload = function () { res(true); };
          s.onerror = function () {
            if (!FALLBACK[f]) { res(false); return; }
            var s2 = document.createElement('script');
            s2.src = FALLBACK[f];
            s2.onload = function () { res(true); };
            s2.onerror = function () { res(false); };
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
      var wrap = document.getElementById('canvaswrap');
      if (wrap) {
        var wr = wrap.getBoundingClientRect();
        var top = wr.bottom + 4;
        r = { left: r.left, top: top, width: r.width, height: Math.max(180, r.bottom - top) };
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
        r = { left: left, top: r.top, width: Math.max(240, right - left), height: r.height };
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

  function open(id) {
    return load().then(function (ok) {
      if (!ok) { say('مش قادر أحمّل محرك الأدوات'); return false; }
      if (!window.STU.el) { try { STU.open(); } catch (e) { say(String(e.message || e)); return false; } }
      mount();
      window.SHTOOLS.last = id;
      try { var pn = document.getElementById('panel'); if (pn && window.matchMedia('(max-width:820px)').matches) pn.classList.remove('open'); } catch (e) {}
      return preload(id).then(function () { return after(id); });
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

  function close() {
    var stg = document.getElementById('stage');
    if (stg) stg.classList.remove('toolopen');
    var el = document.getElementById('studio');
    if (el && el.classList.contains('inshell')) { try { STU.close(); } catch (e) {} }
  }

  function say(m) {
    var n = document.getElementById('shnote');
    if (!n) return;
    n.textContent = m; n.style.display = 'block';
    clearTimeout(say._t); say._t = setTimeout(function () { n.style.display = 'none'; }, 2600);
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
    ['world', ['مشاهد', 'Scenes']]
  ];

  window.SHTOOLS = { open: open, close: close, load: load, mount: mount, cats: CATS, list: STATIC, preload: preload };
})();
