/* kf2.js — keyframes for the new shell: implicit recording, diamond lane under the
   selected clip, numeric editing, per-keyframe easing, copy/paste, motion path,
   and the camera track. One data model: clip.kf[prop] = [{t, v, e}] with t local to the clip. */
(function () {
  var P = ['x', 'y', 'scale', 'rotate', 'opacity'];
  var EASE = ['linear', 'in', 'out', 'inout', 'smooth'];

  function pick(a, b) { return (window.I18N && I18N.lang === 'en') ? b : a; }

  function kfs(c, prop) {
    if (!c.kf) c.kf = {};
    if (!c.kf[prop]) c.kf[prop] = [];
    return c.kf[prop];
  }
  function has(c, prop) { return !!(c && c.kf && c.kf[prop] && c.kf[prop].length); }

  function easeFn(e, t) {
    switch (e) {
      case 'in': return t * t * t;
      case 'out': return 1 - Math.pow(1 - t, 3);
      case 'inout': return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      case 'smooth': return t * t * (3 - 2 * t);
      default: return t;
    }
  }

  /* value of one property at local time lt */
  function valueAt(c, prop, lt, dflt) {
    var a = (c && c.kf && c.kf[prop]) || null;
    if (!a || !a.length) return dflt;
    if (a.length === 1) return a[0].v;
    if (lt <= a[0].t) return a[0].v;
    if (lt >= a[a.length - 1].t) return a[a.length - 1].v;
    for (var i = 0; i < a.length - 1; i++) {
      var k0 = a[i], k1 = a[i + 1];
      if (lt >= k0.t && lt <= k1.t) {
        var span = Math.max(1e-6, k1.t - k0.t);
        var u = easeFn(k1.e || 'linear', (lt - k0.t) / span);
        return k0.v + (k1.v - k0.v) * u;
      }
    }
    return a[a.length - 1].v;
  }

  /* record (or update) a keyframe at local time lt */
  function record(c, prop, v, lt) {
    var a = kfs(c, prop);
    var eps = 1 / 240;
    for (var i = 0; i < a.length; i++) {
      if (Math.abs(a[i].t - lt) < eps) { a[i].v = v; return a[i]; }
    }
    var k = { t: +lt.toFixed(3), v: v, e: 'linear' };
    a.push(k);
    a.sort(function (x, y) { return x.t - y.t; });
    return k;
  }

  function transformOf(c, lt) {
    var p = c.p || {};
    return {
      x: valueAt(c, 'x', lt, p.x != null ? p.x : .5),
      y: valueAt(c, 'y', lt, p.y != null ? p.y : .5),
      scale: valueAt(c, 'scale', lt, p.sc != null ? p.sc : 1),
      rotate: valueAt(c, 'rotate', lt, p.rot != null ? p.rot : 0),
      opacity: valueAt(c, 'opacity', lt, p.op != null ? p.op : 1)
    };
  }

  function attach(tl, opts) {
    opts = opts || {};
    var host = opts.lanesHost || tl.geom().lanes;
    var sel = new Set();          /* selected keyframes: {clipId, prop, t} */
    var clip = [];
    var drag = null;

    function geom() { return tl.geom(); }
    function clips() { return (opts.clips ? opts.clips() : tl.state.clips) || []; }
    function playhead() { return tl.state.playhead || 0; }
    function selClip() {
      var ids = geom().selIds;
      var all = clips();
      for (var i = 0; i < all.length; i++) if (all[i].id === ids[0]) return all[i];
      return null;
    }
    function localT(c, t) { return Math.max(0, Math.min(c.dur || 0, t - (c.start || 0))); }

    /* ---------- lane geometry ---------- */
    var LANE_H = 16;
    function laneRect(c) {
      var gm = geom();
      var y = 0, i, tr;
      for (i = 0; i < tl.state.tracks.length; i++) {
        tr = tl.state.tracks[i];
        var th = gm.trackH(tr);
        if (tr.id === c.track) {
          var top = y - gm.scrollY;
          return { top: top + th - LANE_H - 1, h: LANE_H, left: 0, right: gm.w };
        }
        y += th;
      }
      return null;
    }
    function xOfT(t) { return geom().xOf(t); }

    function diamonds(c) {
      var out = [], gm = geom();
      for (var pi = 0; pi < P.length; pi++) {
        var prop = P[pi], a = (c.kf && c.kf[prop]) || [];
        for (var i = 0; i < a.length; i++) {
          out.push({ c: c, prop: prop, k: a[i], x: xOfT(c.start + a[i].t), y: 0 });
        }
      }
      return out;
    }

    function drawLane(g, st) {
      var c = selClip();
      if (!c) return;
      var r = laneRect(c);
      if (!r || r.top > st.h || r.top + r.h < 0) return;
      g.save();
      g.fillStyle = 'rgba(12,16,24,.72)';
      g.fillRect(0, r.top, st.w, r.h);
      g.strokeStyle = 'rgba(255,255,255,.08)';
      g.beginPath(); g.moveTo(0, r.top + .5); g.lineTo(st.w, r.top + .5); g.stroke();
      var ds = diamonds(c);
      for (var i = 0; i < ds.length; i++) {
        var d = ds[i], x = d.x, y = r.top + r.h / 2;
        var on = isSel(d);
        g.beginPath();
        g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.closePath();
        g.fillStyle = on ? '#7cc4ff' : (d.prop === 'opacity' ? '#ffd166' : '#e6edf7');
        g.fill();
        g.strokeStyle = on ? '#ffffff' : 'rgba(0,0,0,.55)';
        g.lineWidth = 1;
        g.stroke();
      }
      g.restore();
    }

    function isSel(d) {
      for (var i = 0; i < clip.length; i++) {
        var s = clip[i];
        if (s.id === d.c.id && s.prop === d.prop && s.t === d.k.t) return true;
      }
      return false;
    }

    /* ---------- interactions on the lanes element ---------- */
    function hitDiamond(px, py) {
      var c = selClip();
      if (!c) return null;
      var r = laneRect(c);
      if (!r) return null;
      var cy = py;
      if (cy < r.top - 2 || cy > r.top + r.h + 2) return null;
      var ds = diamonds(c), best = null, bd = 8;
      for (var i = 0; i < ds.length; i++) {
        var dd = Math.abs(ds[i].x - px);
        if (dd < bd) { bd = dd; best = ds[i]; }
      }
      return best;
    }

    function onDown(e) {
      var gm = geom(), r = gm.lanes.getBoundingClientRect();
      var px = e.clientX - r.left, py = e.clientY - r.top;
      var d = hitDiamond(px, py);
      if (!d) {
        if (!e.shiftKey) { clip = []; sel.clear(); tl.render(); }
        return;
      }
      e.stopPropagation(); e.preventDefault();
      if (e.button === 2) { openEaseMenu(d, e); return; }
      var entry = { id: d.c.id, prop: d.prop, t: d.k.t };
      if (e.shiftKey) {
        if (isSel(d)) clip = clip.filter(function (s) { return !(s.id === entry.id && s.prop === entry.prop && s.t === entry.t); });
        else clip.push(entry);
      } else if (!isSel(d)) clip = [entry];
      drag = { d: d, startT: d.k.t, px: px };
      sel.clear(); clip.forEach(function (s) { sel.add(s.id + '|' + s.prop + '|' + s.t); });
      tl.render(); panelPaint();
    }

    function onMove(e) {
      if (!drag) return;
      var gm = geom(), r = gm.lanes.getBoundingClientRect();
      var px = e.clientX - r.left;
      var dt = (px - drag.px) / gm.zoom * (gm.dir === 'rtl' ? -1 : 1);
      var c = drag.d.c;
      var nt = Math.max(0, Math.min(c.dur || 0, drag.startT + dt));
      drag.d.k.t = +nt.toFixed(3);
      kfs(c, drag.d.prop).sort(function (a, b) { return a.t - b.t; });
      clip.forEach(function (s) { if (s.prop === drag.d.prop) s.t = drag.d.k.t; });
      tl.render(); panelPaint();
      if (opts.onChange) opts.onChange();
    }

    function onUp() { if (drag) { drag = null; if (opts.onChange) opts.onChange(); } }

    /* ---------- numeric panel ---------- */
    var panel = null;
    function buildPanel() {
      if (panel) return panel;
      panel = document.createElement('div');
      panel.id = 'kfpanel';
      panel.innerHTML =
        '<div class="kfh"><b>' + pick('الكي فريمز', 'Keyframes') + '</b><span class="sp"></span>' +
        '<button data-a="copy" title="' + pick('نسخ', 'Copy') + '">⧉</button>' +
        '<button data-a="paste" title="' + pick('لصق عند المؤشر', 'Paste at playhead') + '">📋</button>' +
        '<button data-a="delall" title="' + pick('مسح كل الكي فريمز', 'Delete all keyframes') + '">🗑</button></div>' +
        '<div class="kfb"></div>';
      (opts.panelHost || document.getElementById('stage')).appendChild(panel);
      panel.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-a]');
        if (!b) return;
        var a = b.dataset.a;
        if (a === 'copy') copySel();
        if (a === 'paste') pasteAt();
        if (a === 'delall') delAll();
      });
      panel.addEventListener('change', function (e) {
        var inp = e.target;
        if (!inp.dataset.prop) return;
        applyNumber(inp.dataset.prop, +inp.value);
      });
      panel.addEventListener('click', function (e) {
        var s = e.target.closest('select[data-ease]');
        if (!s) return;
        setEase(s.dataset.ease, s.value);
      });
      return panel;
    }

    function curKey() {
      var c = selClip();
      if (!c) return null;
      var lt = localT(c, playhead());
      for (var pi = 0; pi < P.length; pi++) {
        var prop = P[pi], a = (c.kf && c.kf[prop]) || [];
        for (var i = 0; i < a.length; i++) if (Math.abs(a[i].t - lt) < 0.02) return { c: c, prop: prop, k: a[i] };
      }
      return null;
    }

    function panelPaint() {
      var p = buildPanel(), body = p.querySelector('.kfb');
      var c = selClip();
      if (!c) { body.innerHTML = '<i>' + pick('اختر عنصر من التايم لاين', 'Select a clip in the timeline') + '</i>'; return; }
      var lt = localT(c, playhead());
      var tr = transformOf(c, lt);
      var rows = P.map(function (prop) {
        var n = (c.kf && c.kf[prop] || []).length;
        var v = tr[prop];
        return '<label data-p="' + prop + '"><span>' + label(prop) + '</span>' +
          '<input type="number" step="' + (prop === 'opacity' ? '0.05' : prop === 'rotate' ? '1' : '0.01') +
          '" data-prop="' + prop + '" value="' + (+v).toFixed(prop === 'opacity' || prop === 'scale' ? 2 : 3) + '">' +
          '<b class="kc">' + n + '</b></label>';
      }).join('');
      var k = curKey();
      var easeSel = '<select data-ease="' + (k ? k.prop : '') + '">' + EASE.map(function (x) {
        return '<option value="' + x + '"' + (k && k.k.e === x ? ' selected' : '') + '>' + easeName(x) + '</option>';
      }).join('') + '</select>';
      body.innerHTML = '<div class="kt">' + pick('الوقت', 'Time') + ': ' + lt.toFixed(2) + 's</div>' +
        rows + '<div class="ke">' + pick('تسارع', 'Easing') + ' ' + easeSel + '</div>';
    }

    function label(p) {
      return { x: pick('الموضع X', 'Position X'), y: pick('الموضع Y', 'Position Y'), scale: pick('الحجم', 'Scale'),
        rotate: pick('الدوران', 'Rotation'), opacity: pick('الشفافية', 'Opacity') }[p];
    }
    function easeName(e) {
      return { linear: pick('خطي', 'Linear'), in: pick('تباطؤ في البداية', 'Ease in'), out: pick('تسارع في النهاية', 'Ease out'),
        inout: pick('داخل وخارج', 'Ease in-out'), smooth: pick('ناعم', 'Smooth') }[e];
    }

    function applyNumber(prop, v) {
      var c = selClip();
      if (!c || isNaN(v)) return;
      var lt = localT(c, playhead());
      record(c, prop, v, lt);
      tl.render(); panelPaint(); applyPreview();
      if (opts.onChange) opts.onChange();
    }
    function setEase(prop, e) {
      var k = curKey();
      if (k && k.k) k.k.e = e;
      tl.render(); panelPaint(); applyPreview();
    }

    var cb = null;
    function copySel() {
      var c = selClip();
      if (!c) return;
      var out = [];
      P.forEach(function (prop) {
        (c.kf && c.kf[prop] || []).forEach(function (k) { out.push({ prop: prop, t: k.t, v: k.v, e: k.e }); });
      });
      cb = out; toast(pick('اتنسخ ' + out.length + ' كي فريم', out.length + ' keyframes copied'));
    }
    function pasteAt() {
      var c = selClip();
      if (!c || !cb || !cb.length) return;
      var lt = localT(c, playhead());
      var t0 = Math.min.apply(null, cb.map(function (k) { return k.t; }));
      cb.forEach(function (k) { record(c, k.prop, k.v, Math.max(0, Math.min(c.dur || 0, lt + (k.t - t0)))).e = k.e; });
      tl.render(); panelPaint(); applyPreview();
      toast(pick('اتلصق', 'Pasted'));
      if (opts.onChange) opts.onChange();
    }
    function delAll() {
      var c = selClip();
      if (!c) return;
      c.kf = {}; clip = []; tl.render(); panelPaint(); applyPreview();
      toast(pick('اتمسحت كل الكي فريمز', 'All keyframes deleted'));
      if (opts.onChange) opts.onChange();
    }
    function delSel() {
      var c = selClip();
      if (!c || !clip.length) return false;
      clip.forEach(function (s) {
        var a = (c.kf && c.kf[s.prop]) || [];
        c.kf[s.prop] = a.filter(function (k) { return Math.abs(k.t - s.t) > 0.004; });
      });
      clip = []; tl.render(); panelPaint(); applyPreview();
      if (opts.onChange) opts.onChange();
      return true;
    }

    function openEaseMenu(d, e) {
      var items = EASE.map(function (x) { return '<option value="' + x + '"' + (d.k.e === x ? ' selected' : '') + '>' + easeName(x) + '</option>'; }).join('');
      var box = document.createElement('div');
      box.id = 'kfease';
      box.innerHTML = '<b>' + pick('تسارع الكي فريم', 'Keyframe easing') + '</b><select>' + items + '</select>' +
        '<button data-x="del">' + pick('امسح الكي فريم', 'Delete keyframe') + '</button>';
      document.body.appendChild(box);
      box.style.left = Math.min(window.innerWidth - 190, e.clientX) + 'px';
      box.style.top = Math.min(window.innerHeight - 110, e.clientY) + 'px';
      box.querySelector('select').onchange = function (ev) { d.k.e = ev.target.value; tl.render(); applyPreview(); };
      box.querySelector('[data-x="del"]').onclick = function () {
        var a = kfs(d.c, d.prop);
        d.c.kf[d.prop] = a.filter(function (k) { return k !== d.k; });
        box.remove(); tl.render(); panelPaint(); applyPreview();
      };
      setTimeout(function () {
        document.addEventListener('pointerdown', function once(ev) {
          if (!box.contains(ev.target)) { box.remove(); document.removeEventListener('pointerdown', once); }
        });
      }, 0);
    }

    /* ---------- preview: apply + record ---------- */
    var img = opts.previewImg || document.querySelector('#frame img');
    var ovl = opts.overlay || document.getElementById('ovl');

    function applyPreview() {
      var c = selClip();
      if (!img) return;
      var wrap = document.getElementById('canvaswrap');
      if (!c) {
        img.style.transform = ''; img.style.opacity = '';
        if (wrap) wrap.style.transform = '';
        drawPath(null); return;
      }
      /* the camera moves the whole frame the other way round */
      if (c.track === 'cam') {
        var ct = transformOf(c, localT(c, playhead()));
        if (wrap) {
          wrap.style.transformOrigin = '50% 50%';
          wrap.style.transform = 'translate(' + (-(ct.x - .5) * 100) + '%,' + (-(ct.y - .5) * 100) + '%) scale(' + (1 / (ct.scale || 1)) + ') rotate(' + (-(ct.rotate || 0)) + 'deg)';
        }
        img.style.transform = '';
        drawPath(c);
        return;
      }
      if (wrap) wrap.style.transform = '';
      var lt = localT(c, playhead());
      var tr = transformOf(c, lt);
      img.style.transformOrigin = '50% 50%';
      img.style.transform = 'translate(' + ((tr.x - .5) * 100) + '%,' + ((tr.y - .5) * 100) + '%) scale(' + tr.scale + ') rotate(' + (tr.rotate || 0) + 'deg)';
      img.style.opacity = String(tr.opacity == null ? 1 : tr.opacity);
      drawPath(c);
    }

    function drawPath(c) {
      if (!ovl) return;
      var g2 = ovl.getContext('2d');
      var W = ovl.width = ovl.clientWidth, H = ovl.height = ovl.clientHeight;
      g2.clearRect(0, 0, W, H);
      if (!c) return;
      var xs = (c.kf && c.kf.x) || [], ys = (c.kf && c.kf.y) || [];
      if (xs.length < 2 && ys.length < 2) return;
      var n = Math.max(xs.length, ys.length, 2);
      var pts = [];
      for (var i = 0; i < n; i++) {
        var t = (xs.length && ys.length)
          ? Math.min(xs[Math.min(i, xs.length - 1)].t, ys[Math.min(i, ys.length - 1)].t)
          : ((xs[i] || ys[i] || {}).t || 0);
        var px = valueAt(c, 'x', t, .5) * W, py = valueAt(c, 'y', t, .5) * H;
        pts.push([px, py]);
      }
      g2.save();
      g2.strokeStyle = 'rgba(124,196,255,.85)';
      g2.lineWidth = 1.5;
      g2.setLineDash([5, 4]);
      g2.beginPath();
      pts.forEach(function (p, i) { i ? g2.lineTo(p[0], p[1]) : g2.moveTo(p[0], p[1]); });
      g2.stroke();
      g2.setLineDash([]);
      pts.forEach(function (p) {
        g2.beginPath(); g2.arc(p[0], p[1], 3.5, 0, Math.PI * 2);
        g2.fillStyle = '#7cc4ff'; g2.fill();
        g2.strokeStyle = '#0b0f16'; g2.stroke();
      });
      g2.restore();
    }

    /* preview drag / wheel / shift-drag record keyframes implicitly */
    var pvDrag = null;
    function previewHandlers() {
      var frame = document.getElementById('frame');
      if (!frame) return;
      frame.addEventListener('pointerdown', function (e) {
        var c = selClip();
        if (!c || e.button !== 0) return;
        var r = frame.getBoundingClientRect();
        var tr = transformOf(c, localT(c, playhead()));
        pvDrag = { c: c, r: r, x0: e.clientX, y0: e.clientY, tx: tr.x, ty: tr.y, sc: tr.scale, rot: tr.rotate, mode: e.shiftKey ? 'rot' : 'move' };
        try { frame.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      frame.addEventListener('pointermove', function (e) {
        if (!pvDrag) return;
        var d = pvDrag, c = d.c, lt = localT(c, playhead());
        var dx = (e.clientX - d.x0) / d.r.width, dy = (e.clientY - d.y0) / d.r.height;
        if (d.mode === 'move') {
          record(c, 'x', Math.max(-1, Math.min(2, d.tx + dx)), lt);
          record(c, 'y', Math.max(-1, Math.min(2, d.ty + dy)), lt);
        } else {
          record(c, 'rotate', Math.round(d.rot + dx * 180), lt);
        }
        applyPreview(); tl.render(); panelPaint();
      });
      frame.addEventListener('pointerup', function (e) {
        if (!pvDrag) return;
        pvDrag = null;
        if (opts.onChange) opts.onChange();
      });
      frame.addEventListener('wheel', function (e) {
        var c = selClip();
        if (!c) return;
        e.preventDefault();
        var lt = localT(c, playhead());
        var tr = transformOf(c, lt);
        var sc = Math.max(.1, Math.min(6, tr.scale * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
        record(c, 'scale', +sc.toFixed(3), lt);
        applyPreview(); tl.render(); panelPaint();
        if (opts.onChange) opts.onChange();
      }, { passive: false });
    }

    function toast(m) {
      var n = document.getElementById('shnote');
      if (!n) return;
      n.textContent = m; n.style.display = 'block';
      clearTimeout(toast._t); toast._t = setTimeout(function () { n.style.display = 'none'; }, 2000);
    }

    /* ---------- wire ---------- */
    tl.onRedraw(drawLane);
    host.addEventListener('pointerdown', onDown, true);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
        if (delSel()) e.preventDefault();
      }
    });
    previewHandlers();

    var api = {
      record: record, valueAt: valueAt, transformOf: transformOf, panelPaint: panelPaint,
      applyPreview: applyPreview, delAll: delAll, copySel: copySel, pasteAt: pasteAt,
      selected: function () { return clip.slice(); }, props: P
    };
    window.KF = api;
    setTimeout(function () { panelPaint(); applyPreview(); }, 0);
    return api;
  }

  window.KF2 = { attach: attach, record: record, valueAt: valueAt, transformOf: transformOf, P: P, EASE: EASE };
})();
