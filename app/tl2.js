/* ⚠️ غير مستخدم: الملف ده مش متحمّل في index.html ولا داخل في أي bundle، فكل
   معالجات الكيبورد اللي جواه (Delete/S/مسافة/±) عمرها ما بتشتغل. التايم لاين
   الحقيقي في app.js والاختصارات في gm-keys.js. */
/*!
 * TL2 — timeline component for Goby mon (web + desktop).
 * Self-contained: no dependencies, injects its own styles, draws lanes on canvas
 * (only the visible time range is painted), keeps track headers in DOM.
 *
 *   const tl = TL2.mount(hostEl, {tracks, clips, duration, zoom, playhead, markers, callbacks});
 *   tl.set({clips}); tl.set({playhead:12}); tl.zoomTo(80); tl.fit(); tl.render();
 */
(function (global) {
  'use strict';

  const KIND = {
    media: { c: '#3f8fd6', tag: 'V' },
    audio: { c: '#7d63d8', tag: 'A' },
    text: { c: '#d8607f', tag: 'T' },
    shape: { c: '#2fa98c', tag: 'S' },
    fx: { c: '#7b83a8', tag: 'FX' },
    bg: { c: '#4a63c8', tag: 'BG' }
  };
  const FONT = '"CairoSB","Cairo","Tajawal",system-ui,-apple-system,"Segoe UI",sans-serif';
  const RULER_H = 34;
  const HEAD_W = 224;
  const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
  const noop = function () {};

  const CSS = `
.tl2{--bg:#15171d;--p1:#1a1d24;--p2:#20242c;--ln:#2f3542;--tx:#e7ebf3;--mu:#8d96a8;--ac:#4c9aff;
 position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--p1);color:var(--tx);
 font:12px/1.35 ${FONT};direction:ltr;outline:none;user-select:none;-webkit-user-select:none;overflow:hidden}
.tl2 *{box-sizing:border-box}
.tl2-mid{display:flex;height:${RULER_H}px;flex:none;border-bottom:1px solid var(--ln);background:#181b22}
.tl2-corner{width:${HEAD_W}px;flex:none;display:flex;align-items:center;justify-content:space-between;gap:6px;
 padding:0 10px;border-right:1px solid var(--ln);background:#1b1e26;direction:rtl}
.tl2-corner b{font-size:11px;font-weight:700;color:#c7cede}
.tl2-corner span{font-size:10px;color:var(--mu);font-family:ui-monospace,monospace;direction:ltr}
.tl2-ruler{flex:1;min-width:0;display:block;cursor:ew-resize;touch-action:none}
.tl2-body{flex:1;display:flex;min-height:0;position:relative}
.tl2-heads{width:${HEAD_W}px;flex:none;overflow:hidden;border-right:1px solid var(--ln);background:#1b1e26;position:relative}
.tl2-heads-in{position:absolute;left:0;right:0;top:0;will-change:transform}
.tl2-head{position:relative;display:flex;align-items:center;gap:5px;padding:0 7px 0 9px;border-bottom:1px solid #232833;
 cursor:pointer;overflow:hidden;background:#1d212a;direction:rtl}
.tl2-head.alt{background:#1a1e26}
.tl2-head:hover{background:#222735}
.tl2-head .cbar{position:absolute;right:0;top:0;bottom:0;width:3px;background:var(--c);opacity:.95}
.tl2-head .knd{flex:none;font:700 9.5px/1 ui-monospace,monospace;color:#0b0e14;background:var(--c);
 border-radius:4px;padding:4px 4px;min-width:20px;text-align:center;direction:ltr}
.tl2-head .nm{flex:1;min-width:0;font-size:12px;font-weight:700;color:#e4e9f4;white-space:nowrap;overflow:hidden;
 text-overflow:ellipsis;direction:rtl;text-align:right}
.tl2-head .cnt{flex:none;font:700 9px/1 ui-monospace,monospace;color:#b9c2d4;background:#ffffff12;border-radius:5px;padding:3px 4px}
.tl2-head .tls{flex:none;display:flex;align-items:center;gap:2px;direction:ltr}
.tl2-head .tls button{flex:none;width:19px;height:19px;display:grid;place-items:center;padding:0;background:#ffffff0d;
 border:1px solid #ffffff14;border-radius:5px;color:#9aa4b8;cursor:pointer;box-shadow:none}
.tl2-head .tls button:hover{background:#ffffff20;color:#fff}
.tl2-head .tls button.on{background:var(--ac);border-color:var(--ac);color:#0b0e14}
.tl2-head .tls button.solo.on{background:#f0b429;border-color:#f0b429}
.tl2-head.hid .nm,.tl2-head.hid .knd{opacity:.45}
.tl2-head.dimmed{opacity:.55}
.tl2-head .rs{position:absolute;left:0;right:0;bottom:-3px;height:7px;cursor:ns-resize;z-index:2}
.tl2-scroll{flex:1;min-width:0;overflow:auto;position:relative;overscroll-behavior:contain}
.tl2-scroll::-webkit-scrollbar{width:11px;height:11px}
.tl2-scroll::-webkit-scrollbar-track{background:#14171d}
.tl2-scroll::-webkit-scrollbar-thumb{background:#39404f;border-radius:6px;border:2px solid #14171d}
.tl2-scroll::-webkit-scrollbar-thumb:hover{background:#4a5364}
.tl2-spacer{position:absolute;left:0;top:0;pointer-events:none}
.tl2-lanes{position:absolute;left:0;top:0;display:block;touch-action:none;will-change:transform}
.tl2-foot{flex:none;display:flex;align-items:center;gap:6px;height:34px;padding:0 9px;border-top:1px solid var(--ln);
 background:#181b22;direction:rtl}
.tl2-foot button{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;font:700 11px/1 ${FONT};
 color:#cfd6e4;background:#242a35;border:1px solid #313846;border-radius:6px;cursor:pointer}
.tl2-foot button:hover{background:#2c3341;color:#fff;border-color:#3d4658}
.tl2-foot button.on{background:#243a5c;border-color:var(--ac);color:#dbe8ff}
.tl2-foot .sp{flex:1}
.tl2-foot .tc{font:700 11.5px/1 ui-monospace,monospace;color:#cfd6e4;background:#11141a;border:1px solid #2a303c;
 border-radius:5px;padding:4px 7px;direction:ltr}
.tl2-foot .zl{display:flex;align-items:center;gap:4px;direction:ltr}
.tl2-foot .zl .zb{width:22px;height:22px;display:grid;place-items:center;padding:0}
.tl2-foot input[type=range]{-webkit-appearance:none;appearance:none;width:118px;height:4px;border-radius:3px;
 background:#333b49;outline:none;direction:ltr;cursor:pointer}
.tl2-foot input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;
 background:#cfd6e4;border:2px solid #1a1d24;box-shadow:0 1px 3px #0008;cursor:pointer}
.tl2-foot .zp{font:700 10px/1 ui-monospace,monospace;color:var(--mu);min-width:38px;text-align:left;direction:ltr}
.tl2-menu{position:absolute;z-index:40;background:#212733;border:1px solid #39424f;border-radius:8px;padding:4px;
 box-shadow:0 14px 34px #000a;min-width:132px;direction:rtl}
.tl2-menu button{display:block;width:100%;text-align:right;padding:6px 9px;background:none;border:0;border-radius:5px;
 color:#dfe5f0;font:700 11.5px/1 ${FONT};cursor:pointer}
.tl2-menu button:hover{background:#2e3644}
.tl2-tip{position:absolute;z-index:41;background:#0d1015ee;border:1px solid #333b49;border-radius:5px;padding:3px 6px;
 font:700 10.5px/1.3 ui-monospace,monospace;color:#dbe3f0;pointer-events:none;white-space:nowrap;direction:ltr}
`;

  /* ---------- small helpers ---------- */
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function mix(hex, toWhite, amt) {
    const h = hex.replace('#', '');
    const a = parseInt(h.slice(0, 2), 16), b = parseInt(h.slice(2, 4), 16), c = parseInt(h.slice(4, 6), 16);
    const t = toWhite ? 255 : 0;
    const f = v => Math.round(v + (t - v) * amt);
    return 'rgb(' + f(a) + ',' + f(b) + ',' + f(c) + ')';
  }
  function stepFor(z) {
    for (let i = 0; i < STEPS.length; i++) if (STEPS[i] * z >= 74) return STEPS[i];
    return 3600;
  }
  function fmtLabel(t, step) {
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60;
    const dec = step < 1 ? '.' + Math.round((t - Math.floor(t)) * 10) : '';
    if (h > 0) return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + dec;
    return m + ':' + String(s).padStart(2, '0') + dec;
  }
  function fmtTC(t) {
    t = Math.max(0, t);
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60;
    const cs = Math.floor((t - Math.floor(t)) * 100);
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  }
  const SVG = (d, sz) => '<svg viewBox="0 0 24 24" width="' + (sz || 13) + '" height="' + (sz || 13) +
    '" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const IC = {
    eye: SVG('<path d="M2.2 12S5.8 5.6 12 5.6 21.8 12 21.8 12 18.2 18.4 12 18.4 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="2.7"/>'),
    eyeoff: SVG('<path d="M3.6 4.4l16.8 15.2"/><path d="M9.6 6.1A9.8 9.8 0 0 1 12 5.6c6.2 0 9.8 6.4 9.8 6.4a17.6 17.6 0 0 1-3.3 4"/><path d="M6.3 8A17 17 0 0 0 2.2 12s3.6 6.4 9.8 6.4c1.2 0 2.3-.2 3.3-.6"/>'),
    lock: SVG('<rect x="4.6" y="10.4" width="14.8" height="9.4" rx="2"/><path d="M8.1 10.4V8a3.9 3.9 0 0 1 7.8 0v2.4"/>'),
    unlock: SVG('<rect x="4.6" y="10.4" width="14.8" height="9.4" rx="2"/><path d="M8.1 10.4V8a3.9 3.9 0 0 1 7.1-2.4"/>'),
    mute: SVG('<path d="M4 9.6h3.4L11.9 6v12L7.4 14.4H4z"/><path d="M16 9.6l4 4.8M20 9.6l-4 4.8"/>'),
    sound: SVG('<path d="M4 9.6h3.4L11.9 6v12L7.4 14.4H4z"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6"/><path d="M17.8 6.8a7.4 7.4 0 0 1 0 10.4"/>'),
    solo: SVG('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.8"/>'),
    plus: SVG('<path d="M12 5.5v13M5.5 12h13"/>'),
    cut: SVG('<circle cx="6.6" cy="17.6" r="2.5"/><circle cx="17.4" cy="17.6" r="2.5"/><path d="M8.4 15.9L17.6 4.4M15.6 15.9L6.4 4.4"/>'),
    magnet: SVG('<path d="M6 4.4v7.8a6 6 0 0 0 12 0V4.4"/><path d="M6 9.4h4.2M13.8 9.4H18"/>'),
    zin: SVG('<path d="M12 6.5v11M6.5 12h11"/>'),
    zout: SVG('<path d="M6.5 12h11"/>'),
    fit: SVG('<path d="M4.4 9.4V5.2h4.2M19.6 9.4V5.2h-4.2M4.4 14.6v4.2h4.2M19.6 14.6v4.2h-4.2"/>'),
    film: SVG('<rect x="3" y="5" width="18" height="14" rx="2.4"/><path d="M7.4 5v14M16.6 5v14M3 12h18"/>')
  };

  let styled = false;
  function ensureStyle() {
    if (styled) return;
    const s = document.createElement('style');
    s.id = 'tl2-style';
    s.textContent = CSS;
    document.head.appendChild(s);
    styled = true;
  }

  function mount(host, opts) {
    opts = opts || {};
    ensureStyle();

    const st = {
      tracks: (opts.tracks || []).slice(),
      clips: (opts.clips || []).slice(),
      dur: +opts.duration || 60,
      zoom: +opts.zoom || 60,
      playhead: +opts.playhead || 0,
      markers: (opts.markers || []).slice(),
      snap: opts.snap !== false,
      sel: new Set(opts.selected || []),
      hover: null,
      scrollX: 0, scrollY: 0,
      dpr: Math.max(1, Math.min(3, global.devicePixelRatio || 1)),
      w: 0, h: 0,
      guide: null,
      playing: false,
      byTrack: new Map(),
      stats: { draws: [], last: 0, handler: [] }
    };
    const STR = Object.assign({
      tracks: 'المسارات', addTrack: 'مسار', addVideo: 'مسار فيديو', addAudio: 'مسار صوت', addText: 'مسار نصوص',
      split: 'قص', splitTip: '', snap: 'مغناطيس', snapTip: '', fit: 'ملء العرض', zoomIn: 'تكبير', zoomOut: 'تصغير',
      clips: '{n} عنصر', empty: 'اسحب وسائط أو اضغط + مسار لتبدأ', trackName: 'مسار {n}',
      eyeShow: 'إظهار المسار', eyeHide: 'إخفاء المسار', lockOn: 'قفل المسار', lockOff: 'فتح القفل',
      mute: 'كتم', solo: 'عزل', resize: 'اسحب لتغيير ارتفاع المسار'
    }, opts.strings || {});
    st.dir = opts.dir || (document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr');
    const cb = {
      onSeek: opts.onSeek || noop,
      onSelect: opts.onSelect || noop,
      onMove: opts.onMove || noop,
      onTrim: opts.onTrim || noop,
      onDelete: opts.onDelete || noop,
      onSplit: opts.onSplit || noop,
      onAddTrack: opts.onAddTrack || noop,
      onToggleTrack: opts.onToggleTrack || noop,
      onPlayToggle: opts.onPlayToggle || noop,
      onOpen: opts.onOpen || noop
    };

    /* ---------- DOM ---------- */
    const root = el('div', 'tl2');
    root.tabIndex = 0;
    const mid = el('div', 'tl2-mid');
    const corner = el('div', 'tl2-corner');
    corner.innerHTML = '<b>' + STR.tracks + '</b><span id="tl2cnt">0</span>';
    const ruler = el('canvas', 'tl2-ruler');
    mid.appendChild(corner); mid.appendChild(ruler);
    const body = el('div', 'tl2-body');
    const heads = el('div', 'tl2-heads');
    const headsIn = el('div', 'tl2-heads-in');
    heads.appendChild(headsIn);
    const scroll = el('div', 'tl2-scroll');
    const spacer = el('div', 'tl2-spacer');
    const lanes = el('canvas', 'tl2-lanes');
    scroll.appendChild(spacer); scroll.appendChild(lanes);
    body.appendChild(heads); body.appendChild(scroll);
    const foot = el('div', 'tl2-foot');
    function footHTML() {
      return '<button id="tl2add" title="' + STR.addTrack + '">' + IC.plus + '<span>' + STR.addTrack + '</span></button>' +
        '<button id="tl2split" title="' + STR.splitTip + '">' + IC.cut + '<span>' + STR.split + '</span></button>' +
        '<button id="tl2snap" class="on" title="' + STR.snapTip + '">' + IC.magnet + '<span>' + STR.snap + '</span></button>' +
        '<span class="sp"></span>' +
        '<span class="tc" id="tl2tc">00:00.00</span>' +
        '<span class="zl"><button class="zb" id="tl2zo" title="' + STR.zoomOut + '">' + IC.zout + '</button>' +
        '<input type="range" id="tl2zr" min="2" max="400" step="1"><button class="zb" id="tl2zi" title="' + STR.zoomIn + '">' + IC.zin + '</button>' +
        '<button class="zb" id="tl2fit" title="' + STR.fit + '">' + IC.fit + '</button></span>' +
        '<span class="zp" id="tl2zp">60%</span>';
    }
    foot.innerHTML = footHTML();
    root.appendChild(mid); root.appendChild(body); root.appendChild(foot);
    applyDir();
    host.innerHTML = '';
    host.appendChild(root);

    const g = lanes.getContext('2d');
    const rg = ruler.getContext('2d');
    const $ = id => root.querySelector('#' + id);

    function applyDir() {
      root.style.direction = st.dir;
      mid.style.direction = st.dir;
      body.style.direction = st.dir;
      foot.style.direction = st.dir;
      scroll.style.direction = 'ltr';   /* keep time flowing left -> right in both languages */
    }

    /* ---------- model helpers ---------- */
    function trackOf(id) {
      for (let i = 0; i < st.tracks.length; i++) if (st.tracks[i].id === id) return st.tracks[i];
      return null;
    }
    function trackH(tr) { return Math.max(34, Math.min(160, (tr && tr.h) || (tr && tr.k === 'audio' ? 46 : 58))); }
    function totalH() { let s = 0; for (let i = 0; i < st.tracks.length; i++) s += trackH(st.tracks[i]); return s; }
    function reindex() {
      st.byTrack = new Map();
      for (let i = 0; i < st.tracks.length; i++) st.byTrack.set(st.tracks[i].id, []);
      for (let i = 0; i < st.clips.length; i++) {
        const arr = st.byTrack.get(st.clips[i].track);
        if (arr) arr.push(st.clips[i]);
      }
      st.byTrack.forEach(a => a.sort((p, q) => p.start - q.start));
      const c = $('tl2cnt'); if (c) c.textContent = STR.clips.replace('{n}', st.clips.length);
    }
    function clipById(id) {
      for (let i = 0; i < st.clips.length; i++) if (st.clips[i].id === id) return st.clips[i];
      return null;
    }
    function contentW() { return isRTL() ? (st.w + st.dur * st.zoom + 140) : Math.max(st.w, st.dur * st.zoom + 140); }
    /* In Arabic the whole timeline mirrors: 0:00 sits at the right edge and time
       advances leftwards. Every pixel<->time conversion goes through these. */
    function isRTL() { return st.dir === 'rtl'; }
    function cxOf(t) { return isRTL() ? st.w - t * st.zoom : t * st.zoom; }
    function xOf(t) { return cxOf(t) + (isRTL() ? st.scrollX : -st.scrollX); }
    function tOf(x) { return isRTL() ? (st.w + st.scrollX - x) / st.zoom : (x + st.scrollX) / st.zoom; }
    function dirSign() { return isRTL() ? -1 : 1; }

    /* ---------- layout ---------- */
    function layout() {
      const r = root.getBoundingClientRect();
      const rw = Math.max(60, r.width - HEAD_W);
      st.w = rw;
      st.h = Math.max(40, scroll.clientHeight || (r.height - RULER_H - 34));
      st.dpr = Math.max(1, Math.min(3, global.devicePixelRatio || 1));
      [lanes, ruler].forEach(cv => {
        const w = cv === lanes ? st.w : rw;
        const h = cv === lanes ? st.h : RULER_H;
        cv.width = Math.round(w * st.dpr);
        cv.height = Math.round(h * st.dpr);
        cv.style.width = w + 'px';
        cv.style.height = h + 'px';
      });
      spacer.style.width = contentW() + 'px';
      spacer.style.height = totalH() + 'px';
      buildHeads();
    }

    function buildHeads() {
      const frag = document.createDocumentFragment();
      st.tracks.forEach((tr, i) => {
        if (tr.auto) tr.name = STR.trackName.replace('{n}', i + 1);
        const k = KIND[tr.k] || KIND.media;
        const col = tr.c || k.c;
        const row = el('div', 'tl2-head' + (i % 2 ? ' alt' : '') + (tr.hid ? ' hid' : '') +
          (st.tracks.some(x => x.solo) && !tr.solo ? ' dimmed' : ''));
        row.dataset.id = tr.id;
        row.style.height = trackH(tr) + 'px';
        row.style.setProperty('--c', col);
        const n = st.clips.filter(c => c.track === tr.id).length;
        let html = '<i class="cbar"></i><b class="knd">' + (tr.tag || k.tag) + '</b>' +
          '<span class="nm">' + (tr.auto ? STR.trackName.replace('{n}', i + 1) : (tr.name || '')) + '</span><span class="cnt">' + n + '</span>' +
          '<span class="tls">' +
          '<button class="eye' + (tr.hid ? '' : ' on') + '" data-act="hid" title="' + (tr.hid ? STR.eyeShow : STR.eyeHide) + '">' +
          (tr.hid ? IC.eyeoff : IC.eye) + '</button>' +
          '<button class="lock' + (tr.lock ? ' on' : '') + '" data-act="lock" title="' + (tr.lock ? STR.lockOff : STR.lockOn) + '">' +
          (tr.lock ? IC.lock : IC.unlock) + '</button>';
        if (tr.k === 'audio') {
          html += '<button class="mute' + (tr.mute ? ' on' : '') + '" data-act="mute" title="' + STR.mute + '">' + IC.mute + '</button>' +
            '<button class="solo' + (tr.solo ? ' on' : '') + '" data-act="solo" title="' + STR.solo + '">' + IC.solo + '</button>';
        }
        html += '</span><i class="rs" title="' + STR.resize + '"></i>';
        row.innerHTML = html;
        frag.appendChild(row);
      });
      headsIn.innerHTML = '';
      headsIn.appendChild(frag);
      headsIn.style.transform = 'translateY(' + (-st.scrollY) + 'px)';
    }

    /* ---------- drawing ---------- */
    const drawHooks = [];
    function render() {
      const t0 = performance.now();
      const dpr = st.dpr, W = st.w, H = st.h, z = st.zoom, sx = st.scrollX, sy = st.scrollY;
      const tv0 = sx / z, tv1 = (sx + W) / z;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#14171d';
      g.fillRect(0, 0, W, H);

      let y = -sy;
      const rows = st.tracks;
      for (let i = 0; i < rows.length; i++) {
        const tr = rows[i], th = trackH(tr);
        if (y + th >= 0 && y <= H) {
          g.fillStyle = i % 2 ? '#1d212a' : '#1a1e26';
          g.fillRect(0, y, W, th);
          g.fillStyle = 'rgba(255,255,255,.045)';
          g.fillRect(0, y, W, 1);
          if (tr.hid) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y + 1, W, th - 1); }
          const list = st.byTrack.get(tr.id) || [];
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            if (c.start > tv1) break;
            if (c.start + c.dur < tv0) continue;
            const x = Math.min(xOf(c.start), xOf(c.start + c.dur));
            const w = Math.max(6, c.dur * z);
            drawClip(g, c, tr, x, y + 3, w, th - 7);
          }
        }
        y += th;
      }

      if (!st.clips.length && rows.length) {
        g.save();
        g.fillStyle = 'rgba(190,203,224,.20)';
        g.font = '700 13px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.direction = 'rtl';
        g.fillText(STR.empty, W / 2, Math.min(H - 30, Math.max(40, (y) / 2)));
        g.restore();
      }

      // beyond the last track
      if (y < H) { g.fillStyle = '#14171d'; g.fillRect(0, Math.max(0, y), W, H - Math.max(0, y)); }

      // snap guide
      if (st.guide != null) {
        const gx = Math.round(xOf(st.guide)) + .5;
        g.save();
        g.strokeStyle = '#4c9aff';
        g.lineWidth = 1;
        g.setLineDash([4, 3]);
        g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, H); g.stroke();
        g.restore();
      }

      // playhead
      drawPlayheadLine(g, xOf(st.playhead), H);
      st.stats.last = performance.now() - t0;
      st.stats.draws.push(st.stats.last);
      if (st.stats.draws.length > 400) st.stats.draws.shift();
      drawRuler(W);
      for (let hi = 0; hi < drawHooks.length; hi++) { try { drawHooks[hi](g, st); } catch (err) {} }
      const tc = $('tl2tc');
      if (tc) tc.textContent = fmtTC(st.playhead);
    }

    function drawPlayheadLine(ctx, px, H) {
      if (px < -4 || px > st.w + 4) return;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(Math.round(px), 0, 2, H);
      ctx.fillStyle = '#f4f7ff';
      ctx.fillRect(Math.round(px), 0, 1.4, H);
      ctx.restore();
    }

    function drawRuler(W) {
      const z = st.zoom, sx = st.scrollX, H = RULER_H;
      rg.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      rg.clearRect(0, 0, W, H);
      const grd = rg.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, '#1e222b');
      grd.addColorStop(1, '#191d25');
      rg.fillStyle = grd;
      rg.fillRect(0, 0, W, H);

      const step = stepFor(z);
      const div = step >= 1 ? 5 : 2;
      const minor = step / div;
      const k0 = Math.floor((sx / z) / minor) - 1;
      const k1 = Math.ceil((sx + W) / z / minor) + 1;
      rg.font = '600 10px ui-monospace,monospace';
      rg.textBaseline = 'alphabetic';
      for (let k = k0; k <= k1; k++) {
        const t = k * minor;
        if (t < 0) continue;
        const px = Math.round(xOf(t)) + .5;
        if (px < -1 || px > W + 1) continue;
        const major = k % div === 0;
        rg.strokeStyle = major ? '#4a5468' : '#333a48';
        rg.beginPath();
        rg.moveTo(px, major ? 18 : 20);
        rg.lineTo(px, 23);
        rg.stroke();
        if (major) {
          rg.fillStyle = '#9aa4b8';
          rg.textAlign = isRTL() ? 'right' : 'left';
          rg.fillText(fmtLabel(t, step), px + (isRTL() ? -5 : 5), 32);
        }
      }
      rg.strokeStyle = '#2f3542';
      rg.beginPath(); rg.moveTo(0, H - .5); rg.lineTo(W, H - .5); rg.stroke();

      // playhead grab handle above the ruler
      const px = xOf(st.playhead);
      if (px > -14 && px < W + 14) {
        const cx = Math.round(px);
        rg.save();
        rg.shadowColor = 'rgba(0,0,0,.55)';
        rg.shadowBlur = 5;
        rg.shadowOffsetY = 1;
        rg.fillStyle = '#f4f7ff';
        rr(rg, cx - 6.5, 3, 13, 15, 3);
        rg.fill();
        rg.restore();
        rg.fillStyle = '#20242c';
        rg.fillRect(cx - 3.5, 7, 7, 1.6);
        rg.fillRect(cx - 3.5, 10.4, 7, 1.6);
        rg.fillStyle = '#f4f7ff';
        rg.fillRect(cx, 17, 1.4, H - 17);
      }
    }

    function drawClip(ctx, c, tr, x, y, w, h) {
      const k = KIND[tr.k] || KIND.media;
      const col = tr.c || k.c;
      const sel = st.sel.has(c.id);
      const hov = st.hover && st.hover.id === c.id;
      const r = 6;

      ctx.save();
      rr(ctx, x, y + 1, w, h - 2, r);
      ctx.shadowColor = 'rgba(0,0,0,' + (sel ? '.55' : '.38') + ')';
      ctx.shadowBlur = sel ? 10 : 6;
      ctx.shadowOffsetY = 2;
      const grd = ctx.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, mix(col, true, .30));
      grd.addColorStop(.5, mix(col, false, .18));
      grd.addColorStop(1, mix(col, false, .34));
      ctx.fillStyle = grd;
      ctx.fill();
      ctx.restore();

      ctx.save();
      rr(ctx, x, y + 1, w, h - 2, r);
      ctx.clip();

      // thumbnails / waveform
      const nameH = 16;
      const ty = y + 3 + nameH;
      const th = h - nameH - 6;
      if (c.thumbs && c.thumbs.length && th > 8) {
        const asp = c.aspect || 16 / 9;
        const tw = Math.max(18, Math.round(th * asp));
        const n = Math.ceil(w / tw) + 1;
        for (let i = 0; i < n; i++) {
          const src = c.thumbs[i % c.thumbs.length];
          const dx = x + i * tw;
          if (dx > x + w) break;
          if (!src) continue;
          try { ctx.drawImage(src, dx, ty, tw, th); } catch (e) {}
        }
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        ctx.fillRect(x, ty, w, th);
      } else if (c.peaks && c.peaks.length && th > 8) {
        const mid = ty + th / 2, n = Math.max(8, Math.floor(w / 2));
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        for (let i = 0; i < n; i++) {
          const p = c.peaks[Math.min(c.peaks.length - 1, Math.floor(i / n * c.peaks.length))] || 0;
          const bh = Math.max(1, p * th * .86);
          ctx.fillRect(x + i * 2, mid - bh / 2, 1.4, bh);
        }
        ctx.strokeStyle = 'rgba(255,255,255,.18)';
        ctx.beginPath(); ctx.moveTo(x, mid); ctx.lineTo(x + w, mid); ctx.stroke();
      } else if (th > 8) {
        ctx.fillStyle = 'rgba(0,0,0,.10)';
        ctx.fillRect(x, ty, w, th);
      }

      // coloured bar along the top
      ctx.fillStyle = col;
      ctx.fillRect(x, y + 1, w, 3);

      // name band
      ctx.fillStyle = 'rgba(10,13,18,.42)';
      ctx.fillRect(x, y + 4, w, nameH - 1);
      ctx.font = '700 11px ' + FONT;
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      const label = c.name || '';
      const avail = w - 16;
      let txt = label;
      if (ctx.measureText(txt).width > avail) {
        while (txt.length > 1 && ctx.measureText(txt + '…').width > avail) txt = txt.slice(0, -1);
        txt = txt + '…';
      }
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillText(txt, x + w - 7, y + 4 + nameH / 2 + 1);
      ctx.fillStyle = '#fff';
      ctx.fillText(txt, x + w - 8, y + 4 + nameH / 2);
      ctx.restore();

      // border
      ctx.save();
      rr(ctx, x + .5, y + 1.5, w - 1, h - 3, r);
      ctx.lineWidth = sel ? 2 : 1;
      ctx.strokeStyle = sel ? '#ffffff' : (hov ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.16)');
      ctx.stroke();
      ctx.restore();

      // selection handles + trim grips
      if (sel) {
        const hh = Math.min(h - 10, 34);
        const hy = y + (h - hh) / 2;
        [x + 1.5, x + w - 6].forEach(hx => {
          ctx.save();
          ctx.fillStyle = '#ffffff';
          rr(ctx, hx, hy, 4.5, hh, 2.2);
          ctx.fill();
          ctx.restore();
        });
      } else if (hov) {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillRect(x + 1, y + 6, 2, h - 12);
        ctx.fillRect(x + w - 3, y + 6, 2, h - 12);
        ctx.restore();
      }
    }

    /* ---------- coordinate helpers ---------- */
    function ptOf(e) {
      const r = lanes.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function trackAtY(cy) {
      let y = 0;
      for (let i = 0; i < st.tracks.length; i++) {
        const th = trackH(st.tracks[i]);
        if (cy >= y && cy < y + th) return { tr: st.tracks[i], top: y, h: th };
        y += th;
      }
      return null;
    }
    function hitClip(px, py) {
      const cy = py + st.scrollY;
      const at = trackAtY(cy);
      if (!at) return null;
      const list = st.byTrack.get(at.tr.id) || [];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const xa = Math.min(xOf(c.start), xOf(c.start + c.dur));
        const xb = Math.max(xOf(c.start), xOf(c.start + c.dur));
        if (px >= xa - 3 && px <= xb + 3) {
          const nearLeft = px - xa < 7, nearRight = xb - px < 7;
          let mode = 'm';
          if (isRTL()) { if (nearRight) mode = 'l'; else if (nearLeft) mode = 'r'; }
          else { if (nearLeft) mode = 'l'; else if (nearRight) mode = 'r'; }
          return { c: c, tr: at.tr, mode: mode, x0: xa, x1: xb };
        }
      }
      return null;
    }

    /* ---------- snapping ---------- */
    function snapTargets(excludeIds) {
      const out = [0, st.playhead];
      for (let i = 0; i < st.markers.length; i++) out.push(st.markers[i].t);
      for (let i = 0; i < st.clips.length; i++) {
        const c = st.clips[i];
        if (excludeIds && excludeIds.has(c.id)) continue;
        out.push(c.start, c.start + c.dur);
      }
      return out;
    }
    function snapMove(primary, dStart, excludeIds) {
      if (!st.snap) return { d: dStart, at: null };
      const tol = 8 / st.zoom;
      const tg = snapTargets(excludeIds);
      let best = null;
      for (let i = 0; i < tg.length; i++) {
        const cand = tg[i];
        const d1 = cand - (primary.start + dStart);
        const d2 = cand - (primary.start + primary.dur + dStart);
        const use = Math.abs(d1) <= Math.abs(d2) ? d1 : d2;
        if (Math.abs(use) < tol && (!best || Math.abs(use) < Math.abs(best.d))) best = { d: use, at: cand };
      }
      return best ? { d: dStart + best.d, at: best.at } : { d: dStart, at: null };
    }
    function snapEdge(t, excludeIds) {
      if (!st.snap) return { t: t, at: null };
      const tol = 8 / st.zoom;
      const tg = snapTargets(excludeIds);
      let best = null;
      for (let i = 0; i < tg.length; i++) {
        const dd = tg[i] - t;
        if (Math.abs(dd) < tol && (!best || Math.abs(dd) < Math.abs(best.d))) best = { d: dd, at: tg[i] };
      }
      return best ? { t: t + best.d, at: best.at } : { t: t, at: null };
    }

    /* ---------- interaction ---------- */
    let drag = null;
    let raf = 0;
    function schedule() {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; render(); });
    }

    function onLanesDown(e) {
      if (e.button === 1) return;
      root.focus();
      const p = ptOf(e);
      const hit = hitClip(p.x, p.y);
      const multi = e.shiftKey || e.ctrlKey || e.metaKey;
      const t = tOf(p.x);

      if (!hit) {
        if (!multi) { st.sel.clear(); cb.onSelect([]); }
        seek(t);
        buildHeads();
        drag = { mode: 'scrub' };
        return;
      }
      const c = hit.c;
      const tr = hit.tr;
      if (tr.lock) return;
      /* double-click a clip = open that clip's own properties */
      if (e.detail >= 2 && hit.mode === 'm') {
        st.sel.clear(); st.sel.add(c.id);
        try { cb.onSelect([...st.sel]); cb.onOpen(c.id); } catch (err) {}
        buildHeads();
        return;
      }
      if (hit.mode === 'm') {
        if (multi) {
          if (st.sel.has(c.id)) st.sel.delete(c.id); else st.sel.add(c.id);
        } else if (!st.sel.has(c.id)) {
          st.sel.clear(); st.sel.add(c.id);
        }
        cb.onSelect([...st.sel]);
        buildHeads();
      } else {
        if (!st.sel.has(c.id)) { st.sel.clear(); st.sel.add(c.id); cb.onSelect([...st.sel]); buildHeads(); }
      }
      const ids = [...st.sel];
      const orig = ids.map(id => { const o = clipById(id); return { id: id, start: o.start, dur: o.dur }; });
      drag = {
        mode: hit.mode, ids: ids, set: new Set(ids), orig: orig, primary: c,
        t0: t, x0: p.x, y0: p.y, moved: false, targetTrack: tr.id, snapAt: null
      };
      try { lanes.setPointerCapture(e.pointerId); } catch (err) {}
    }

    function onLanesMove(e) {
      const p = ptOf(e);
      if (!drag) {
        const hit = hitClip(p.x, p.y);
        const cur = hit ? { id: hit.c.id, mode: hit.mode } : null;
        const same = (cur && st.hover && st.hover.id === cur.id && st.hover.mode === cur.mode) || (!cur && !st.hover);
        if (!same) {
          st.hover = cur;
          lanes.style.cursor = cur ? (cur.mode === 'm' ? 'grab' : 'ew-resize') : 'default';
          schedule();
        }
        return;
      }
      const h0 = performance.now();
      if (drag.mode === 'scrub') {
        seek(tOf(p.x));
        return;
      }
      const dt = dirSign() * (p.x - drag.x0) / st.zoom;
      if (Math.abs(p.x - drag.x0) > 2) drag.moved = true;

      if (drag.mode === 'm') {
        const prim = drag.orig.find(o => o.id === drag.primary.id) || drag.orig[0];
        const snap = snapMove(prim, dt, drag.set);
        drag.snapAt = snap.at;
        drag.orig.forEach(o => {
          const c = clipById(o.id);
          if (!c) return;
          c.start = Math.max(0, o.start + snap.d);
        });
        // move across tracks vertically
        const at = trackAtY(p.y + st.scrollY);
        if (at && at.tr.id !== drag.targetTrack && !at.tr.lock) {
          drag.targetTrack = at.tr.id;
          drag.ids.forEach(id => { const c = clipById(id); if (c) c.track = at.tr.id; });
          reindex(); buildHeads();
        }
        st.guide = drag.snapAt;
      } else {
        const prim = drag.orig.find(o => o.id === drag.primary.id);
        const c = clipById(drag.primary.id);
        if (!c) return;
        if (drag.mode === 'l') {
          const s = snapEdge(prim.start + dt, drag.set);
          drag.snapAt = s.at;
          const end = prim.start + prim.dur;
          c.start = clamp(s.t, 0, end - 0.1);
          c.dur = end - c.start;
        } else {
          const s = snapEdge(prim.start + prim.dur + dt, drag.set);
          drag.snapAt = s.at;
          c.dur = Math.max(0.1, s.t - c.start);
        }
        st.guide = drag.snapAt;
      }
      schedule();
      st.stats.handler.push(performance.now() - h0);
      if (st.stats.handler.length > 400) st.stats.handler.shift();
    }

    function onLanesUp(e) {
      if (!drag) return;
      const d = drag;
      drag = null;
      st.guide = null;
      try { lanes.releasePointerCapture(e.pointerId); } catch (err) {}
      if (d.mode === 'scrub') { schedule(); return; }
      if (d.moved) {
        const changes = d.ids.map(id => { const c = clipById(id); return { id: id, start: c.start, dur: c.dur, track: c.track }; });
        if (d.mode === 'm') cb.onMove(changes); else cb.onTrim(changes);
        reindex();
      }
      buildHeads();
      schedule();
    }

    function seek(t) {
      st.playhead = clamp(t, 0, Math.max(st.dur, 0.01));
      cb.onSeek(st.playhead);
      schedule();
    }

    function onWheel(e) {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const p = ptOf(e);
        const tAt = tOf(p.x);
        const z = clamp(st.zoom * (e.deltaY < 0 ? 1.14 : 1 / 1.14), 2, 400);
        st.zoom = z;
        st.scrollX = scrollFor(tAt, p.x);
        syncZoomUI();
        schedule();
      }
    }

    function syncZoomUI() {
      const r = $('tl2zr'); if (r) r.value = String(Math.round(st.zoom));
      const p = $('tl2zp'); if (p) p.textContent = Math.round(st.zoom) + '%';
      spacer.style.width = contentW() + 'px';
    }

    function onScroll() {
      st.scrollX = scroll.scrollLeft;
      st.scrollY = scroll.scrollTop;
      lanes.style.transform = 'translate(' + st.scrollX + 'px,' + st.scrollY + 'px)';
      headsIn.style.transform = 'translateY(' + (-st.scrollY) + 'px)';
      render();
    }

    /* ---------- ruler drag ---------- */
    function rulerT(e) {
      const r = ruler.getBoundingClientRect();
      return clamp(tOf(e.clientX - r.left), 0, st.dur);
    }
    function onRulerDown(e) {
      root.focus();
      seek(rulerT(e));
      const mv = ev => seek(rulerT(ev));
      const up = () => { global.removeEventListener('pointermove', mv); global.removeEventListener('pointerup', up); };
      global.addEventListener('pointermove', mv);
      global.addEventListener('pointerup', up);
    }

    /* ---------- headers: buttons, rename, resize ---------- */
    function onHeadsDown(e) {
      const row = e.target.closest('.tl2-head');
      if (!row) return;
      const tr = trackOf(+row.dataset.id);
      if (!tr) return;
      const btn = e.target.closest('button');
      if (btn) {
        const act = btn.dataset.act;
        if (act === 'hid') tr.hid = !tr.hid;
        if (act === 'lock') tr.lock = !tr.lock;
        if (act === 'mute') tr.mute = !tr.mute;
        if (act === 'solo') { tr.solo = !tr.solo; if (tr.solo) tr.hid = false; }
        cb.onToggleTrack(tr, act);
        buildHeads();
        render();
        return;
      }
      if (e.target.closest('.rs')) {
        const y0 = e.clientY, h0 = trackH(tr);
        const mv = ev => {
          tr.h = clamp(h0 + (ev.clientY - y0), 34, 160);
          row.style.height = tr.h + 'px';
          spacer.style.height = totalH() + 'px';
          render();
        };
        const up = () => {
          global.removeEventListener('pointermove', mv); global.removeEventListener('pointerup', up);
          buildHeads(); render();
        };
        global.addEventListener('pointermove', mv);
        global.addEventListener('pointerup', up);
        return;
      }
      // select all clips on the track
      const ids = st.clips.filter(c => c.track === tr.id).map(c => c.id);
      st.sel = new Set(ids);
      cb.onSelect(ids);
      buildHeads();
      render();
    }

    /* ---------- footer ---------- */
    function addMenu() {
      const old = root.querySelector('.tl2-menu');
      if (old) { old.remove(); return; }
      const m = el('div', 'tl2-menu');
      m.innerHTML = '<button data-k="media">' + STR.addVideo + '</button><button data-k="audio">' + STR.addAudio + '</button>' +
        '<button data-k="text">' + STR.addText + '</button>';
      const fr = foot.getBoundingClientRect(), rr2 = root.getBoundingClientRect();
      m.style.left = (fr.left - rr2.left + 6) + 'px';
      m.style.bottom = (rr2.bottom - fr.top + 4) + 'px';
      m.onclick = ev => {
        const b = ev.target.closest('button');
        if (!b) return;
        cb.onAddTrack(b.dataset.k);
        m.remove();
      };
      root.appendChild(m);
      setTimeout(() => global.addEventListener('pointerdown', function h(ev) {
        if (!m.contains(ev.target)) { m.remove(); global.removeEventListener('pointerdown', h); }
      }), 0);
    }

    function wire() {
      lanes.addEventListener('pointerdown', onLanesDown);
      lanes.addEventListener('pointermove', onLanesMove);
      lanes.addEventListener('pointerup', onLanesUp);
      lanes.addEventListener('pointercancel', onLanesUp);
      lanes.addEventListener('wheel', onWheel, { passive: false });
      lanes.addEventListener('pointerleave', () => { if (!drag && st.hover) { st.hover = null; schedule(); } });
      ruler.addEventListener('pointerdown', onRulerDown);
      heads.addEventListener('pointerdown', onHeadsDown);
      scroll.addEventListener('scroll', onScroll, { passive: true });
      wireFoot();
      root.addEventListener('keydown', e => {
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); cb.onDelete([...st.sel]); }
        else if (e.key === 's' || e.key === 'S') { e.preventDefault(); cb.onSplit(st.playhead, [...st.sel]); }
        else if (e.key === ' ') { e.preventDefault(); cb.onPlayToggle(); }
        else if (e.key === '+' || e.key === '=') zoomTo(st.zoom * 1.3, true);
        else if (e.key === '-') zoomTo(st.zoom / 1.3, true);
      });
      if (global.ResizeObserver) new ResizeObserver(() => { layout(); render(); }).observe(root);
      else global.addEventListener('resize', () => { layout(); render(); });
    }

    function wireFoot() {
      $('tl2add').onclick = addMenu;
      $('tl2split').onclick = () => cb.onSplit(st.playhead, [...st.sel]);
      $('tl2snap').onclick = ev => {
        st.snap = !st.snap;
        ev.currentTarget.classList.toggle('on', st.snap);
      };
      const zr = $('tl2zr');
      zr.value = String(Math.round(st.zoom));
      zr.oninput = () => zoomTo(+zr.value, true);
      $('tl2zi').onclick = () => zoomTo(st.zoom * 1.3, true);
      $('tl2zo').onclick = () => zoomTo(st.zoom / 1.3, true);
      $('tl2fit').onclick = () => { st.zoom = clamp((st.w - 24) / Math.max(1, st.dur), 2, 400); st.scrollX = 0; scroll.scrollLeft = 0; syncZoomUI(); render(); };
    }

    function scrollFor(t, screenPx) {
      const raw = isRTL() ? (screenPx - st.w + t * st.zoom) : (t * st.zoom - screenPx);
      return Math.max(0, Math.min(Math.max(0, contentW() - st.w), raw));
    }

    function zoomTo(z, anchorPlayhead) {
      const tAt = anchorPlayhead ? st.playhead : tOf(st.w / 2);
      st.zoom = clamp(z, 2, 400);
      st.scrollX = scrollFor(tAt, anchorPlayhead ? xOf(tAt) : st.w / 2);
      scroll.scrollLeft = st.scrollX;
      syncZoomUI();
      render();
    }

    /* ---------- public api ---------- */
    const api = {
      root: root,
      state: st,
      set(patch) {
        if (!patch) return api;
        if (patch.tracks) st.tracks = patch.tracks.slice();
        if (patch.clips) st.clips = patch.clips.slice();
        if (patch.duration != null) st.dur = +patch.duration;
        if (patch.zoom != null) st.zoom = +patch.zoom;
        if (patch.playhead != null) st.playhead = +patch.playhead;
        if (patch.markers) st.markers = patch.markers.slice();
        if (patch.selected) st.sel = new Set(patch.selected);
        if (patch.snap != null) st.snap = !!patch.snap;
        reindex();
        spacer.style.width = contentW() + 'px';
        spacer.style.height = totalH() + 'px';
        buildHeads();
        syncZoomUI();
        render();
        return api;
      },
      render: render,
      screenX: function (t) { return xOf(t); },
      onRedraw: function (fn) { drawHooks.push(fn); return api; },
      geom: function () {
        return {
          lanes: lanes, xOf: xOf, tOf: tOf, trackH: trackH, trackAtY: trackAtY,
          zoom: st.zoom, scrollY: st.scrollY, dir: st.dir, w: st.w, h: st.h,
          playhead: st.playhead, selIds: [...st.sel], clips: st.clips, tracks: st.tracks
        };
      },
      /* Language switch = labels only. Tracks, clips, selection, playhead, zoom,
         scroll position and the undo history are never touched. */
      setLang(dir, strings) {
        if (dir) st.dir = dir;
        if (strings) Object.assign(STR, strings);
        applyDir();
        corner.innerHTML = '<b>' + STR.tracks + '</b><span id="tl2cnt">' +
          STR.clips.replace('{n}', st.clips.length) + '</span>';
        foot.innerHTML = footHTML();
        wireFoot();
        buildHeads();
        syncZoomUI();
        render();
        return api;
      },
      seek: seek,
      zoomTo: zoomTo,
      fit() { $('tl2fit').onclick(); },
      scrollToTime(t) { st.scrollX = scrollFor(t, st.w / 3); scroll.scrollLeft = st.scrollX; render(); },
      select(ids) { st.sel = new Set(ids || []); buildHeads(); render(); return api; },
      layout() { layout(); render(); },
      stats() {
        const arr = st.stats.draws.slice().sort((a, b) => a - b);
        const med = arr.length ? arr[Math.floor(arr.length / 2)] : 0;
        const p95 = arr.length ? arr[Math.floor(arr.length * 0.95)] : 0;
        return { draws: arr.length, median: +med.toFixed(2), p95: +p95.toFixed(2), max: arr.length ? +arr[arr.length - 1].toFixed(2) : 0, last: +st.stats.last.toFixed(2) };
      },
      handlerStats() {
        const arr = st.stats.handler.slice().sort((a, b) => a - b);
        const med = arr.length ? arr[Math.floor(arr.length / 2)] : 0;
        const p95 = arr.length ? arr[Math.floor(arr.length * 0.95)] : 0;
        return { n: arr.length, median: +med.toFixed(2), p95: +p95.toFixed(2), max: arr.length ? +arr[arr.length - 1].toFixed(2) : 0 };
      },
      destroy() { root.remove(); }
    };

    wire();
    reindex();
    layout();
    syncZoomUI();
    render();
    return api;
  }

  global.TL2 = { mount: mount, KIND: KIND, fmtTC: fmtTC };
})(window);
