// @ts-check
/* toolclip.js — one editing model for every tool in the new shell:
   a tool's output is a real clip on its own track, with move/trim/split/delete from the
   timeline, double-click properties attached to the clip, and a live preview render. */
(function () {
  var pending = null;

  function pick(a, b) { return (window.I18N && I18N.lang === 'en') ? b : a; }
  function tl() { return window.__tl; }
  function clips() { return window.CLIPS || (tl() ? tl().state.clips : []); }
  function playhead() { return tl() ? tl().state.playhead : 0; }

  function toast(m) {
    var n = document.getElementById('shnote');
    if (!n) return;
    n.textContent = m; n.style.display = 'block';
    clearTimeout((/** @type {any} */ (toast))._t); (/** @type {any} */ (toast))._t = setTimeout(function () { n.style.display = 'none'; }, 2200);
  }

  function ensureTrack() {
    var t = tl();
    var tr = t.state.tracks.filter(function (x) { return x.k === 'studio'; })[0];
    if (tr) return tr;
    tr = { id: 'st', k: 'studio', n: pick('أدوات', 'Tools') };
    t.set({ tracks: [tr].concat(t.state.tracks) });
    return tr;
  }

  function add(toolId, params, existingId) {
    var t = tl();
    if (!t) return null;
    if (existingId) {
      var ex = clips().filter(function (c) { return c.id === existingId; })[0];
      if (ex) { ex.st = ex.st || {}; ex.st.params = params || ex.st.params; paint(); toast(pick('اتحدّث الكليب', 'Clip updated')); return ex; }
    }
    var tr = ensureTrack();
    var st = window.STC && window.STC.get(toolId);
    var def = {};
    try {
      if (st && st.defaults) def = JSON.parse(JSON.stringify(st.defaults() || {}));
      else if (st && st.params) def = JSON.parse(JSON.stringify(st.params));
    } catch (e) { def = {}; }
    var p = (params && Object.keys(params).length) ? params : def;
    var dur = Math.max(.5, +(p.dur || 5));
    var c = {
      id: 'tc' + Date.now().toString(36),
      track: tr.id, start: playhead(), dur: dur,
      n: [(st && st.name) || toolId], type: 'studio',
      p: { x: .5, y: .5, sc: 1, op: 1, w: .6, rot: 0 },
      st: { tool: toolId, params: p }
    };
    clips().push(c);
    t.set({ clips: clips().slice(), selected: [c.id] });
    paint();
    toast(pick('اتضاف كليب على التايم لاين — دبل كليك يفتح خصائصه', 'Clip added — double-click it for its properties'));
    return c;
  }

  /* a tool renders through its own runtime files (cards.js, physx.js ...), which the
     shell does not load; without them the tool's render() returns silently and the
     preview stays empty. */
  var DEPS = {
    card: ['physx.js', 'cards.js', 'cardpresets.js', 'card3d.js', 'animimg.js', 'toolmedia.js'],
    charts: ['toolmedia.js'],
    stickman: ['physx.js'],
    templates: ['physx.js', 'cards.js', 'cardpresets.js']
  };
  var depDone = {};
  function loadOne(f) {
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = new URL(f, location.href).href;
      s.onload = function () { res(true); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }
  function ensureDeps(id) {
    if (depDone[id] || !DEPS[id]) return Promise.resolve(true);
    depDone[id] = 1;
    return DEPS[id].reduce(function (p, f) {
      return p.then(function () { return loadOne(f); });
    }, Promise.resolve()).then(function () { return true; });
  }

  /* ---------- live preview of the selected tool clip ---------- */
  var gl = null, g2 = null;
  function paint() {
    var cv = document.getElementById('toolcv');
    var t = tl();
    if (!cv || !t) return;
    var sel = t.state.sel ? Array.from(t.state.sel) : (t.state.selIds || []);
    var c = clips().filter(function (x) { return sel.indexOf(x.id) >= 0 && x.type === 'studio' && x.st; })[0];
    if (!c) {
      var g0 = cv.getContext('2d');
      cv.width = cv.width; g0.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    var tool = window.STC && window.STC.get(c.st.tool);
    if (!tool || tool.stub || !tool.render) {
      if (window.STU && STU.loadTool && !(/** @type {any} */ (paint))._retry) {
        (/** @type {any} */ (paint))._retry = 1;
        STU.loadTool(c.st.tool).then(function () { (/** @type {any} */ (paint))._retry = 0; setTimeout(paint, 120); });
      }
      return;
    }
    if (!depDone[c.st.tool] && DEPS[c.st.tool]) {
      ensureDeps(c.st.tool).then(function () { setTimeout(paint, 60); });
      return;
    }
    var rect = cv.getBoundingClientRect();
    var W = Math.max(320, Math.round(rect.width) || 540);
    var H = Math.max(240, Math.round(rect.height) || Math.round(W * 4 / 3));
    if (!gl) { gl = document.createElement('canvas'); }
    gl.width = W; gl.height = H;
    if (!g2) g2 = cv.getContext('2d');
    var lt = Math.max(0, Math.min(c.dur, playhead() - c.start));
    var params = {};
    try {
      params = window.__kf ? window.__kf.paramsAt(c, lt) : JSON.parse(JSON.stringify(c.st.params || {}));
    } catch (e) { params = c.st.params || {}; }
    if (!params || !Object.keys(params).length) params = JSON.parse(JSON.stringify(c.st.params || {}));
    try { tool.render(gl, params, lt, { dur: c.dur }); } catch (e) { return; }
    cv.width = W; cv.height = H;
    g2.clearRect(0, 0, W, H);
    g2.drawImage(gl, 0, 0, W, H);
  }

  /* ---------- properties attached to the clip ---------- */
  var box = null;
  function open(clipId) {
    var c = clips().filter(function (x) { return x.id === clipId; })[0];
    if (!c) return;
    if (!c.st) { toast(pick('الكليب ده مالوش خصائص أداة', 'This clip has no tool properties')); return; }
    if (box) { box.remove(); box = null; }
    var tool = window.STC && window.STC.get(c.st.tool);
    box = document.createElement('div');
    box.id = 'clipprops';
    var rows = Object.keys(c.st.params || {}).map(function (k) {
      var v = c.st.params[k];
      if (typeof v === 'number') return '<label><span>' + k + '</span><input type="number" step="0.01" data-k="' + k + '" data-t="n" value="' + v + '"></label>';
      if (typeof v === 'boolean') return '<label><span>' + k + '</span><input type="checkbox" data-k="' + k + '" data-t="b"' + (v ? ' checked' : '') + '></label>';
      if (typeof v === 'string') {
        var isCol = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
        return '<label><span>' + k + '</span><input type="' + (isCol ? 'color' : 'text') + '" data-k="' + k + '" data-t="s" value="' + String(v).replace(/"/g, '&quot;') + '"></label>';
      }
      return '';
    }).join('');
    box.innerHTML = '<div class="ch"><b>' + ((tool && tool.name) || c.st.tool) + '</b><span class="sp"></span>' +
      '<button data-a="close">✕</button></div>' +
      '<div class="cb">' + (rows || '<i>' + pick('مفيش قيم رقمية', 'No numeric values') + '</i>') + '</div>' +
      '<div class="cf"><button data-a="tl">' + pick('إلى التايم لاين', 'To timeline') + '</button></div>';
    document.getElementById('stage').appendChild(box);
    box.querySelector('[data-a="close"]').onclick = function () { box.remove(); box = null; };
    box.querySelector('[data-a="tl"]').onclick = function () {
      var t = tl(); t.set({ selected: [c.id] }); paint();
    };
    box.addEventListener('change', function (e) {
      var inp = e.target;
      if (!inp.dataset.k) return;
      var ty = inp.dataset.t;
      c.st.params[inp.dataset.k] = ty === 'n' ? +inp.value : (ty === 'b' ? !!inp.checked : inp.value);
      paint();
      if (tl()) tl().render();
    });
    paint();
  }

  /* a visible, always-there way to turn the open tool into a timeline clip */
  function addButton() {
    /* the action lives inside the tool panel, so it is there for every tool */
    var st = document.getElementById('studio') || document.getElementById('stage');
    if (!st || document.getElementById('tcadd')) return;
    var b = document.createElement('button');
    b.id = 'tcadd';
    b.textContent = pick('أضف كليب للتايم لاين', 'Add clip to timeline');
    b.onclick = function () {
      var id = (window.SHTOOLS && window.SHTOOLS.last) || (window.STU && STU.tool && STU.tool.id);
      if (!id) { toast(pick('افتح أداة الأول', 'Open a tool first')); return; }
      var prm = {};
      try { prm = JSON.parse(JSON.stringify((window.STU && STU.params) || {})); } catch (e) {}
      add(id, prm);
    };
    st.appendChild(b);
  }
  var mo = new MutationObserver(function () {
    var b = document.getElementById('tcadd');
    var host = document.getElementById('studio');
    if (host && (!b || b.parentNode !== host)) { if (b) b.remove(); addButton(); }
  });
  mo.observe(document.body, { childList: true, subtree: true });

  function hide() {
    var cv = document.getElementById('toolcv');
    if (!cv) return;
    var g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
  }
  window.TOOLCLIP = { add: add, open: open, paint: paint, button: addButton, hide: hide };
})();
