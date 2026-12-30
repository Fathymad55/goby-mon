/* kf2.js — keyframes for the new shell: implicit recording, diamond lane under the
   selected clip, numeric editing, per-keyframe easing, copy/paste, motion path,
   and the camera track. One data model: clip.kf[prop] = [{t, v, e}] with t local to the clip. */
(function () {
  var P = ['x', 'y', 'scale', 'rotate', 'opacity'];
  var EASE = ['linear', 'in', 'out', 'inout', 'smooth', 'spring'];
  var EASE_LABEL = { linear: 'ثابت (linear)', 'in': 'بداية بطيئة', out: 'نهاية بطيئة', inout: 'بطيء في الطرفين', smooth: 'ناعم', snap: 'خطف', hold: 'ثبات', back: 'رجوع', soft: 'هادي', spring: 'سبرينج (ارتداد)' };

  function pick(a, b) { return (window.I18N && I18N.lang === 'en') ? b : a; }

  function kfs(c, prop) {
    if (!c.kf) c.kf = {};
    if (!c.kf[prop]) c.kf[prop] = [];
    return c.kf[prop];
  }
  function has(c, prop) { return !!(c && c.kf && c.kf[prop] && c.kf[prop].length); }

  function bez(b, t) {
    /* cubic bezier with control points b=[x1,y1,x2,y2], solved for y at x=t */
    if (!b || b.length !== 4) return t;
    var x1 = b[0], y1 = b[1], x2 = b[2], y2 = b[3];
    var lo = 0, hi = 1, u = t;
    for (var i = 0; i < 18; i++) {
      var xx = 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
      if (Math.abs(xx - t) < 1e-4) break;
      if (xx < t) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  }

  /* سبرينج مخمّد: حل مغلق لمذبذب (ζ نسبة التخميد، ω التردد الطبيعي) — نفس معادلة
     PHYS.spring في physx.js، بس متطبَّعة على مقطع الكي فريم [0..1].
     ζ أصغر من 1 = بيعدّي القيمة وبيرجع (overshoot)، ζ أكبر = بيقرب من غير ما يعدّي. */
  function springFn(t, z, w) {
    if (!(t > 0)) return 0;
    if (t > 1) t = 1;
    if (!isFinite(z) || z <= 0) z = 0.35;
    if (!isFinite(w) || w <= 0) w = 9;
    if (z < 1) {
      var wd = w * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t));
    }
    return 1 - Math.exp(-w * t) * (1 + w * t);
  }
  function springOf(b) {
    return { z: (b && b.length >= 2 && isFinite(b[0])) ? +b[0] : 0.35, w: (b && b.length >= 2 && isFinite(b[1])) ? +b[1] : 9 };
  }

  function easeFn(e, t, b) {
    if (b && b.length === 4) return bez(b, t);
    if (e === 'spring') { var sp = springOf(b); return springFn(t, sp.z, sp.w); }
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
        var u = easeFn(k0.e || 'linear', (lt - k0.t) / span, k0.b);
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
      var props = P.concat(Object.keys(c.kf || {}).filter(function (k) { return k.indexOf('st.') === 0; }));
      for (var pi = 0; pi < props.length; pi++) {
        var prop = props[pi], a = (c.kf && c.kf[prop]) || [];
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
    /* one-click animations, built on our own keyframe model (no Camtasia assets or UI):
       each preset writes real keyframes on the selected clip at the playhead. */
    var PRESETS = [
      ['fadein', 'ظهور', 'Fade in'],
      ['fadeout', 'اختفاء', 'Fade out'],
      ['scaleup', 'تكبير', 'Scale up'],
      ['scaledown', 'تصغير', 'Scale down'],
      ['slidel', 'دخول من اليمين', 'From right'],
      ['slider', 'دخول من الشمال', 'From left'],
      ['slideu', 'دخول من تحت', 'From bottom'],
      ['pop', 'نبضة', 'Pop'],
      ['restore', 'استرجاع الأصل', 'Restore']
    ];
    function writeProp(c, prop, pts) {
      var a = kfs(c, prop);
      a.length = 0;
      pts.forEach(function (pt) { a.push({ t: +pt[0].toFixed(3), v: pt[1], e: pt[2] || 'smooth' }); });
      a.sort(function (x, y) { return x.t - y.t; });
    }
    function applyPreset(id) {
      var c = selClip();
      if (!c) return;
      if (id === 'restore') {
        c.kf = {};
      } else {
        var t0 = localT(c, playhead());
        var L = Math.min(0.8, Math.max(0.15, (c.dur || 1) - t0));
        var t1 = t0 + L;
        var cur = c.p || {};
        var x = +cur.x || 0, y = +cur.y || 0;
        var sc = +cur.scale || +cur.sc || 1;
        var op = cur.opacity != null ? +cur.opacity : (cur.op != null ? +cur.op : 1);
        if (id === 'fadein') writeProp(c, 'opacity', [[t0, 0], [t1, op]]);
        else if (id === 'fadeout') writeProp(c, 'opacity', [[t0, op], [t1, 0]]);
        else if (id === 'scaleup') writeProp(c, 'scale', [[t0, sc * 0.6], [t1, sc]]);
        else if (id === 'scaledown') writeProp(c, 'scale', [[t0, sc * 1.25], [t1, sc]]);
        else if (id === 'slidel') writeProp(c, 'x', [[t0, x - 0.35], [t1, x]]);
        else if (id === 'slider') writeProp(c, 'x', [[t0, x + 0.35], [t1, x]]);
        else if (id === 'slideu') writeProp(c, 'y', [[t0, y + 0.35], [t1, y]]);
        else if (id === 'pop') writeProp(c, 'scale', [[t0, sc * 0.7], [t0 + L * 0.6, sc * 1.06], [t1, sc]]);
      }
      tl.render(); panelPaint(); applyPreview();
      if (opts.onChange) opts.onChange();
    }

    function buildPanel() {
      if (panel) return panel;
      panel = document.createElement('div');
      panel.id = 'kfpanel';
      panel.innerHTML =
        '<div class="kfh"><b>' + pick('الكي فريمز', 'Keyframes') + '</b><span class="sp"></span>' +
        '<button data-a="copy" title="' + pick('نسخ', 'Copy') + '">⧉</button>' +
        '<button data-a="paste" title="' + pick('لصق عند المؤشر', 'Paste at playhead') + '">📋</button>' +
        '<button data-a="delall" title="' + pick('مسح كل الكي فريمز', 'Delete all keyframes') + '">🗑</button>' +
        '<button data-a="curve" title="' + pick('منحنى التسارع', 'Easing curve') + '">∿</button></div>' +
        '<div class="kfp">' + PRESETS.map(function (p) { return '<button data-p="' + p[0] + '">' + pick(p[1], p[2]) + '</button>'; }).join('') + '</div>' +
        '<div class="kfb"></div>';
      (opts.panelHost || document.getElementById('stage')).appendChild(panel);
      panel.addEventListener('click', function (e) {
        var pb = e.target.closest('button[data-p]');
        if (pb) { applyPreset(pb.dataset.p); return; }
        var b = e.target.closest('button[data-a]');
        if (!b) return;
        var a = b.dataset.a;
        if (a === 'copy') copySel();
        if (a === 'paste') pasteAt();
        if (a === 'delall') delAll();
        if (a === 'curve') openCurve();
      });
      panel.addEventListener('change', function (e) {
        var inp = e.target;
        if (inp.dataset.param) {
          var c = selClip();
          if (c) { recordParam(c, inp.dataset.param, +inp.value, localT(c, playhead())); tl.render(); panelPaint(); if (opts.onChange) opts.onChange(); }
          return;
        }
        if (inp.dataset.sp != null) {
          var kk = curKey();
          if (kk && kk.k) {
            var sp2 = springOf(kk.k.b);
            if (+inp.dataset.sp === 0) sp2.z = Math.max(0.05, Math.min(2, +inp.value));
            else sp2.w = Math.max(1, Math.min(60, +inp.value));
            kk.k.b = [sp2.z, sp2.w]; kk.k.e = 'spring';
            tl.render(); applyPreview();
          }
          return;
        }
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
      var props = P.concat(Object.keys(c.kf || {}).filter(function (k) { return k.indexOf('st.') === 0; }));
      for (var pi = 0; pi < props.length; pi++) {
        var prop = props[pi], a = (c.kf && c.kf[prop]) || [];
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
      var spr = '';
      if (k && k.k.e === 'spring') {
        var sp = springOf(k.k.b);
        spr = '<label data-p="zeta"><span>' + pick('تخميد ζ', 'Damping ζ') + '</span>' +
          '<input type="number" step="0.05" min="0.05" max="2" data-sp="0" value="' + sp.z + '"></label>' +
          '<label data-p="omega"><span>' + pick('تردد ω', 'Frequency ω') + '</span>' +
          '<input type="number" step="0.5" min="1" max="60" data-sp="1" value="' + sp.w + '"></label>';
      }
      var prm = '';
      if (isStudio(c)) {
        var ks = paramKeys(c);
        if (ks.length) {
          prm = '<div class="kt" style="margin-top:4px">' + pick('بارامترات الأداة', 'Tool parameters') + '</div>' +
            ks.map(function (key) {
              var v = paramsAt(c, lt)[key];
              var n = (c.kf && c.kf['st.' + key] || []).length;
              return '<label data-p="st.' + key + '"><span>' + key + '</span>' +
                '<input type="number" step="0.01" data-param="' + key + '" value="' + (+v).toFixed(3) + '"><b class="kc">' + n + '</b></label>';
            }).join('');
        }
      }
      body.innerHTML = '<div class="kt">' + pick('الوقت', 'Time') + ': ' + lt.toFixed(2) + 's</div>' +
        rows + '<div class="ke">' + pick('تسارع', 'Easing') + ' ' + easeSel + '</div>' + spr + prm;
    }

    function label(p) {
      return { x: pick('الموضع X', 'Position X'), y: pick('الموضع Y', 'Position Y'), scale: pick('الحجم', 'Scale'),
        rotate: pick('الدوران', 'Rotation'), opacity: pick('الشفافية', 'Opacity') }[p];
    }
    function easeName(e) {
      return { linear: pick('خطي', 'Linear'), in: pick('تباطؤ في البداية', 'Ease in'), out: pick('تسارع في النهاية', 'Ease out'),
        inout: pick('داخل وخارج', 'Ease in-out'), smooth: pick('ناعم', 'Smooth'),
        spring: pick('سبرينج (ارتداد)', 'Spring') }[e];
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
    /* double-click a keyframe: jump the playhead to it */
    host.addEventListener('dblclick', function (e) {
      var r = geom().lanes.getBoundingClientRect();
      var d = hitDiamond(e.clientX - r.left, e.clientY - r.top);
      if (!d) return;
      var c = selClip();
      if (!c) return;
      tl.seek((c.start || 0) + d.t);
      if (opts.onChange) opts.onChange();
    });
    /* right-click a keyframe: easing and delete, right where it is */
    host.addEventListener('contextmenu', function (e) {
      var r = geom().lanes.getBoundingClientRect();
      var d = hitDiamond(e.clientX - r.left, e.clientY - r.top);
      if (!d) return;
      var c = selClip();
      if (!c) return;
      var a = kfs(c, d.prop);
      var k = null;
      for (var i = 0; i < a.length; i++) if (Math.abs(a[i].t - d.t) < 0.001) k = a[i];
      if (!k) return;
      e.preventDefault();
      var old = document.getElementById('kfmenu');
      if (old) old.remove();
      var m = document.createElement('div');
      m.id = 'kfmenu';
      m.style.cssText = 'position:fixed;z-index:999;background:#161d28;border:1px solid #33405a;border-radius:8px;padding:5px;display:flex;flex-direction:column;gap:2px;font:700 11px/1.4 CairoSB;color:#c2cad8;box-shadow:0 10px 24px #000a';
      m.style.left = Math.min(e.clientX, window.innerWidth - 150) + 'px';
      m.style.top = Math.min(e.clientY, window.innerHeight - 220) + 'px';
      m.innerHTML = '<div style="padding:3px 8px;color:#8b94a6;font-size:10px">' + d.prop + ' · ' + (+d.t).toFixed(2) + 's</div>' +
        EASE.map(function (x) {
          return '<button data-e="' + x + '" style="background:' + (k.e === x ? '#22304a' : 'transparent') +
            ';border:0;border-radius:5px;color:inherit;text-align:start;padding:5px 8px;cursor:pointer">' + (EASE_LABEL[x] || x) + '</button>';
        }).join('') +
        '<button data-del="1" style="background:transparent;border:0;border-radius:5px;color:#e0524a;text-align:start;padding:5px 8px;cursor:pointer">حذف الكي فريم</button>';
      document.body.appendChild(m);
      var close = function () { m.remove(); document.removeEventListener('pointerdown', close, true); };
      setTimeout(function () { document.addEventListener('pointerdown', close, true); }, 0);
      m.addEventListener('click', function (ev2) {
        var b = ev2.target.closest('button');
        if (!b) return;
        if (b.dataset.del) { var ix = a.indexOf(k); if (ix >= 0) a.splice(ix, 1); }
        else if (b.dataset.e) { k.e = b.dataset.e; }
        tl.render(); panelPaint(); applyPreview();
        if (opts.onChange) opts.onChange();
        close();
      });
    });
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

    /* ---------- tool parameters as keyframable properties ---------- */
    function isStudio(c) { return !!(c && c.st && c.st.params); }
    function paramKeys(c) {
      if (!isStudio(c)) return [];
      return Object.keys(c.st.params).filter(function (k) { return typeof c.st.params[k] === 'number'; });
    }
    function paramsAt(c, lt) {
      var out = {};
      if (!isStudio(c)) return out;
      Object.keys(c.st.params).forEach(function (k) {
        out[k] = valueAt(c, 'st.' + k, lt, c.st.params[k]);
      });
      return out;
    }
    function recordParam(c, key, v, lt) { return record(c, 'st.' + key, v, lt); }

    /* ---------- curve editor for the selected keyframe (bezier + presets) ---------- */
    var CURVES = [
      { id: 'linear', ar: 'خطي', en: 'Linear', b: [0, 0, 1, 1] },
      { id: 'smooth', ar: 'ناعم', en: 'Smooth', b: [0.42, 0, 0.58, 1] },
      { id: 'snap', ar: 'خطف', en: 'Snap', b: [0.9, 0.02, 1, 0.2] },
      { id: 'hold', ar: 'توقف', en: 'Hold', b: [0.99, 0, 1, 0] },
      { id: 'back', ar: 'ارتداد', en: 'Back', b: [0.34, 1.56, 0.64, 1] },
      { id: 'soft', ar: 'هادي', en: 'Soft', b: [0.25, 0.1, 0.25, 1] },
      { id: 'spring', ar: 'سبرينج', en: 'Spring', b: [0.35, 9], e: 'spring' }
    ];
    var curveBox = null;
    function openCurve() {
      var k = curKey();
      if (!k) { toast(pick('اختار كي فريم الأول', 'Select a keyframe first')); return; }
      if (curveBox) { curveBox.remove(); curveBox = null; return; }
      curveBox = document.createElement('div');
      curveBox.id = 'kfcurve';
      curveBox.innerHTML = '<b>' + pick('منحنى التسارع', 'Easing curve') + '</b>' +
        '<canvas width="180" height="120"></canvas>' +
        '<div class="cp">' + CURVES.map(function (c) {
          return '<button data-c="' + c.id + '">' + pick(c.ar, c.en) + '</button>';
        }).join('') + '</div>';
      document.body.appendChild(curveBox);
      var cv = curveBox.querySelector('canvas'), g2 = cv.getContext('2d');
      function paint() {
        var b = k.k.b || [0.42, 0, 0.58, 1];
        g2.clearRect(0, 0, 180, 120);
        g2.strokeStyle = '#26303f'; g2.strokeRect(10.5, 10.5, 160, 100);
        g2.beginPath();
        for (var i = 0; i <= 60; i++) {
          var t = i / 60, y = (k.k.e === 'spring') ? springFn(t, springOf(b).z, springOf(b).w) : bez(b, t);
          var x = 10 + t * 160, yy = 110 - y * 100;
          i ? g2.lineTo(x, yy) : g2.moveTo(x, yy);
        }
        g2.strokeStyle = '#7cc4ff'; g2.lineWidth = 1.6; g2.stroke();
        if (k.k.e !== 'spring') [[10 + b[0] * 160, 110 - b[1] * 100], [10 + b[2] * 160, 110 - b[3] * 100]].forEach(function (p) {
          g2.beginPath(); g2.arc(p[0], p[1], 4, 0, Math.PI * 2);
          g2.fillStyle = '#ffd166'; g2.fill();
        });
      }
      paint();
      curveBox.querySelectorAll('button[data-c]').forEach(function (btn) {
        btn.onclick = function () {
          var c = CURVES.filter(function (x) { return x.id === btn.dataset.c; })[0];
          k.k.b = c.b.slice(); k.k.e = c.e || 'bezier';
          paint(); tl.render(); applyPreview(); panelPaint();
        };
      });
    }

    var api = {
      record: record, valueAt: valueAt, transformOf: transformOf, panelPaint: panelPaint,
      applyPreview: applyPreview, delAll: delAll, copySel: copySel, pasteAt: pasteAt,
      selected: function () { return clip.slice(); }, props: P,
      paramsAt: paramsAt, paramKeys: paramKeys, recordParam: recordParam, isStudio: isStudio, openCurve: openCurve,
      presets: PRESETS, applyPreset: applyPreset
    };
    window.KF = api;
    setTimeout(function () { panelPaint(); applyPreview(); }, 0);
    return api;
  }

  var css = document.createElement('style');
  css.textContent = '#kfpanel .kfp{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px 2px}' +
    '#kfpanel .kfp button{background:#1b2330;border:1px solid #2f3a4b;border-radius:6px;color:#c2cad8;font:700 10.5px/1 CairoSB;padding:3px 7px;cursor:pointer}' +
    '#kfpanel .kfp button:hover{background:#22304a;border-color:#3b5480;color:#dbe8ff}' +
    '#kfcurve{position:fixed;inset-inline-start:300px;bottom:70px;z-index:900;background:#161d28;border:1px solid #33405a;' +
    'border-radius:10px;padding:9px;display:flex;flex-direction:column;gap:7px;color:#c2cad8;font-size:11.5px;box-shadow:0 14px 30px #000a}' +
    '#kfcurve canvas{background:#0d1219;border-radius:7px}' +
    '#kfcurve .cp{display:flex;flex-wrap:wrap;gap:4px;max-width:180px}' +
    '#kfcurve .cp button{background:#1b2330;border:1px solid #2f3a4b;border-radius:6px;color:#c2cad8;font-size:10.5px;padding:2px 6px;cursor:pointer}';
  document.head.appendChild(css);

  window.KF2 = { attach: attach, record: record, valueAt: valueAt, transformOf: transformOf, P: P, EASE: EASE };
})();
