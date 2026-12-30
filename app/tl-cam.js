/*!
 * tl-cam.js — طبقة تحسين التايم لاين على طريقة Camtasia (goby mon)
 * ==================================================================
 * بتحمّل بعد كل الـ bundles (_b/b1..b8) وبتكمل على نفس الدوال العامة
 * اللي التطبيق بيستخدمها (buildTL / paintClipNow / waveDraw / jumpUp / tlH).
 * مش بتعيد كتابة التايم لاين، بتظبطه:
 *
 *   ١) أي عنصر على أي مسار — الشروط اللي كانت بتمنع النقل بين أنواع المسارات
 *      اتشالت من مسار السحب في _b/b5.js و _b/b7.js (تعديل سطر واحد في كل مكان).
 *      وهنا: القفز لأقرب مسار فاضي فوق بقى بيشوف كل المسارات مش نفس النوع بس.
 *   ٢) موجات صوت حقيقية: الصوت زي ما هو، والفيديو بقى ليه شريط موجة تحت
 *      المصغرات بدل ما الموجة تتغطى على الصور (زي كمتازيا).
 *   ٣) الزوم بيلف حول الماوس (Ctrl+عجلة)، والعجلة لوحدها بتمرّر أفقي،
 *      وسط الماوس بيسحب الصفحة، ومصغرات الكليبات بتتحدث مع الزوم.
 *   ٤) التايم لاين بيمشي من الشمال لليمين: السكرول نفسه LTR (كان RTL،
 *      فالتايم لاين كان بيفتح على آخر المشروع والسحب بيروح بالعكس).
 *   ٥) هيدر المسار: اسم + عين (إخفاء) + قفل + سماعة (كتم) + عزل + مؤثرات،
 *      ومقبض في آخر الصف لتغيير ارتفاع المسار (28..180).
 *
 * كود أصلي بتاعنا. مفيش أي مكتبة خارجية.
 */
(function () {
  'use strict';
  if (window.TLCAM) return;

  var sc = document.getElementById('scroll');
  var inner = document.getElementById('inner');
  var lanes = document.getElementById('lanes');
  var names = document.getElementById('names');
  var wrap = document.getElementById('tlwrap');
  var tl = document.getElementById('tl');
  if (!sc || !inner || !lanes || !names || !tl || !wrap) return;

  var $ = function (s) { return document.querySelector(s); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var KN = { media: 'فيديو', audio: 'صوت', text: 'نص', shape: 'عناصر', bg: 'خلفية', fx: 'مؤثرات' };
  var H_MIN = 28, H_MAX = 180, H_MINI = 40;

  /* ================================================================
   * ٠) الستايل
   * ================================================================ */
  var css = document.createElement('style');
  css.id = 'tlcamCss';
  css.textContent = `
/* (٤) السكرول نفسه شمال-يمين زي باقي البرنامج: 0 = بداية المشروع على الشمال */
#scroll{direction:ltr!important}
/* شرايط التمرير المرسومة (tlbars) بتفضل زي ما هي — بعد ما السكرول بقى LTR
   حساب مكان الشريط بقى صح (كان بيطلع بالسالب في RTL) */

/* (٥) هيدر المسار: سطرين — الاسم فوق، أزرار التحكم تحت */
#tl{--namew:212px}
#tl #names .lrow{flex-direction:column!important;align-items:stretch!important;justify-content:center!important;
  gap:1px!important;padding:2px 6px!important;overflow:hidden}
#tl #names .lrow .tc1,#tl #names .lrow .tc2{display:flex!important;align-items:center!important;gap:4px;
  min-width:0;width:100%!important;height:auto!important;min-height:0!important;border:0!important;
  position:static!important;justify-content:flex-start!important;flex-direction:row!important;flex-wrap:nowrap!important}
#tl #names .lrow .tc1{justify-content:flex-start}
#tl #names .lrow .tc2{justify-content:flex-start;gap:3px}
#tl #names .lrow .lnm{flex:0 1 auto;min-width:0;font-size:12.5px;font-weight:700;text-align:right;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tl #names .lrow .lcnt{margin-inline-start:2px}
#tl #names .lrow .lb{width:19px!important;height:19px!important;border-radius:6px!important}
#tl #names .lrow .lb svg{width:12px;height:12px}
#tl #names .lrow .lmut.on{background:#c0533f!important;border-color:#c0533f!important}
#tl #names .lrow .lsol.on{background:#2f9e6a!important;border-color:#2f9e6a!important}
#tl #names .lrow.tcm{justify-content:center!important}
#tl #names .lrow.tcm .tc2{display:none}
#tl #names .lrow.tcm .lnm{font-size:11.5px}
#tl #names .lrow.tcm .ltag{width:18px;height:18px;font-size:10px}
/* مقبض الارتفاع: شريط رفيع على آخر الصف، بيبان لما تقرب منه */
#tl #names .lrow .rz{height:6px;left:0;right:0;bottom:0;cursor:ns-resize;z-index:9;background:transparent}
#tl #names .lrow .rz::after{content:"";position:absolute;left:8px;right:8px;top:2px;height:2px;border-radius:2px;background:transparent;transition:background .12s}
#tl #names .lrow:hover .rz::after{background:#6c8cff66}
#tl #names .lrow .rz:hover::after{background:#6c8cff}
/* خط المسار اللي بتسحب عليه — عشان يبان إن أي عنصر ينفع على أي مسار */
#lanes .lane.tcDrop{background:linear-gradient(#2b3a5c,#233049)!important;box-shadow:inset 0 0 0 1px #6c8cff88}
/* شريط موجة صوت كليب الفيديو (تحت المصغرات) */
#lanes .clip.haswv{--wv:1}
`;
  document.head.appendChild(css);

  /* ================================================================
   * ١) السكرول: LTR + ضمان إننا بنبدأ من 0:00
   * ================================================================ */
  function normScroll() {
    var max = Math.max(0, sc.scrollWidth - sc.clientWidth);
    if (sc.scrollLeft < 0 || sc.scrollLeft > max) sc.scrollLeft = clamp(sc.scrollLeft, 0, max);
  }
  try { sc.scrollLeft = 0; sc.scrollTop = 0; } catch (e) {}
  normScroll();
  sc.addEventListener('scroll', normScroll, { passive: true });

  /* ================================================================
   * ٢) الزوم والتمرير زي كمتازيا
   * ================================================================ */
  function zNow() { return +S.zoom || 1; }
  function setZoomSlider(z) {
    var zi = document.getElementById('zoom');
    if (zi) zi.value = clamp(z, +zi.min || 1, +zi.max || 300);
    var box = document.querySelector('#tlbar input:not([type=range])');
    if (box) box.value = Math.round(z);
  }

  /* زوم مثبّت على النقطة اللي تحت الماوس (زي كمتازيا) */
  function zoomAtCursor(nz, clientX) {
    var z0 = zNow(), r = inner.getBoundingClientRect(), sl0 = sc.scrollLeft;
    /* px = مكان الماوس جوه المحتوى (بعد التمرير)، فاللحظة اللي تحته = px/z0 */
    var px = clamp(clientX - r.left, 0, Math.max(1, r.width));
    nz = clamp(nz, 1, 300);
    if (Math.abs(nz - z0) < 0.01) return;
    S.fitTL = false;
    S.zoom = nz;
    setZoomSlider(nz);
    try { buildTL(); } catch (e) {}
    /* نخلّي نفس اللحظة تحت الماوس بعد الزوم */
    sc.scrollLeft = sl0 + px * (nz / z0 - 1);
    normScroll();
    try { movePH(); zwinRender(); } catch (e) {}
  }

  tl.addEventListener('wheel', function (e) {
    /* عجلة + Ctrl (أو Cmd) = زوم حول الماوس */
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault(); e.stopPropagation();
      zoomAtCursor(zNow() * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX);
      return;
    }
    /* فوق عمود أسماء المسارات: تمرير رأسي */
    if (names.contains(e.target)) {
      e.preventDefault(); e.stopPropagation();
      sc.scrollTop += (e.deltaY || 0);
      return;
    }
    /* Shift + عجلة = تمرير رأسي، والعجلة لوحدها = تمرير أفقي زي كمتازيا */
    e.preventDefault(); e.stopPropagation();
    if (e.shiftKey) { sc.scrollTop += (e.deltaY || 0); return; }
    var d = Math.abs(e.deltaX || 0) > Math.abs(e.deltaY || 0) ? e.deltaX : e.deltaY;
    sc.scrollLeft += d;
    normScroll();
  }, { passive: false, capture: true });

  /* وسط الماوس = سحب الصفحة (pan) زي كمتازيا */
  tl.addEventListener('pointerdown', function (e) {
    if (e.button !== 1) return;
    e.preventDefault(); e.stopPropagation();
    var x0 = e.clientX, y0 = e.clientY, sx = sc.scrollLeft, sy = sc.scrollTop;
    var mv = function (ev) {
      sc.scrollLeft = sx - (ev.clientX - x0);
      sc.scrollTop = sy - (ev.clientY - y0);
      normScroll();
    };
    var up = function () {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  }, true);

  /* ================================================================
   * ٣) موجات صوت حقيقية — الفيديو: شريط موجة تحت المصغرات
   * ================================================================ */
  function bandWave(g, w, H, pk) {
    if (!pk || !pk.length || !w || !H) return;
    var bh = Math.max(10, Math.round(H * 0.46));
    var y0 = H - bh;
    g.save();
    g.fillStyle = 'rgba(4,8,16,.62)';
    g.fillRect(0, y0, w, bh);
    var gr = g.createLinearGradient(0, y0, 0, H);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(1, '#bcd8ff');
    g.fillStyle = gr;
    var bw = Math.max(1.5, w / 600);
    for (var x = 0; x < w; x += bw + 1) {
      var i = Math.min(pk.length - 1, Math.floor(x / w * pk.length));
      var v = Math.max(0.05, Math.min(1, (pk[i] || 0) * 1.3));
      var h2 = v * (bh - 3);
      g.fillRect(x, y0 + (bh - h2) / 2, bw, h2);
    }
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, y0 + 0.5); g.lineTo(w, y0 + 0.5); g.stroke();
    g.restore();
  }

  /* تطبيع الموجة: المادة الهادية كانت بتطلع خط مستقيم. بنقسم على أعلى قيمة
     (٩٧٪) عشان الموجة تتملا الشريط مهما كان مستوى التسجيل. */
  var _PEAKN = new WeakMap();
  if (typeof window.peaks === 'function') {
    var _peaks = window.peaks;
    window.peaks = function (buf) {
      if (!buf) return null;
      var hit = _PEAKN.get(buf);
      if (hit) return hit;
      var p = _peaks.apply(this, arguments);
      if (!p || !p.length) return p;
      var srt = Array.prototype.slice.call(p).sort(function (a, b) { return a - b; });
      var ref = srt[Math.floor(srt.length * 0.97)] || srt[srt.length - 1] || 0;
      var k = ref > 0.0001 ? 1 / ref : 1;
      var out = new Float32Array(p.length);
      for (var i = 0; i < p.length; i++) out[i] = Math.min(1, p[i] * k);
      _PEAKN.set(buf, out);
      return out;
    };
  }

  var _painting = null;
  if (typeof window.paintClipNow === 'function') {
    var _pcn = window.paintClipNow;
    window.paintClipNow = function (d, c) {
      _painting = c;
      try { return _pcn.apply(this, arguments); }
      finally { _painting = null; }
    };
  }
  if (typeof window.waveDraw === 'function') {
    var _wd = window.waveDraw;
    window.waveDraw = function (g, w, H, pk) {
      /* الفيديو: الشريط تحت المصغرات. الصوت: الموجة الكاملة زي ما هي */
      if (_painting && (_painting.type === 'media' || _painting.type === 'studio')) {
        bandWave(g, w, H, pk);
        return;
      }
      return _wd.apply(this, arguments);
    };
  }

  /* ================================================================
   * ٤) أي عنصر على أي مسار: القفز على أقرب مسار فاضي فوق (أي نوع)
   * ================================================================ */
  if (typeof window.jumpUp === 'function') {
    window.jumpUp = function (list, fromId) {
      list = list || [];
      var idx = S.tracks.findIndex(function (t) { return t.id === fromId; });
      if (idx < 0) idx = S.tracks.findIndex(function (t) { return t.id === (list[0] || {}).track; });
      var fits = function (id) {
        return list.every(function (c) {
          return S.clips.every(function (o) {
            return o === c || list.indexOf(o) >= 0 || o.track !== id ||
              !(o.start < c.start + c.dur - 1e-6 && c.start < o.start + o.dur - 1e-6);
          });
        });
      };
      for (var i = idx - 1; i >= 0; i--) {
        var t = S.tracks[i];
        if (t.lock || t.hid) continue;
        if (fits(t.id)) { list.forEach(function (c) { c.track = t.id; }); return { id: t.id, made: false }; }
      }
      var k = (list[0] && list[0].track != null) ? (typeof kindOfTrack === 'function' ? kindOfTrack(fromId) : null) : null;
      k = k || 'media';
      var n = S.tracks.filter(function (x) { return x.k === k; }).length + 1;
      var tr = { id: S.tid++, k: k, n: (KN[k] || 'مسار') + ' ' + n };
      S.tracks.splice(Math.max(0, idx), 0, tr);
      list.forEach(function (c) { c.track = tr.id; });
      return { id: tr.id, made: true };
    };
  }

  /* لمّة بصرية: المسار اللي العنصر بيتسحب عليه بيتلوّن */
  var _dropLane = null;
  function clearDropLane() {
    if (_dropLane) { _dropLane.classList.remove('tcDrop'); _dropLane = null; }
  }
  lanes.addEventListener('pointermove', function (e) {
    if (!window.TLDRAG) { clearDropLane(); return; }
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var ln = el && el.closest ? el.closest('.lane') : null;
    if (ln !== _dropLane) { clearDropLane(); if (ln) { ln.classList.add('tcDrop'); _dropLane = ln; } }
  }, true);
  window.addEventListener('pointerup', function () { setTimeout(clearDropLane, 0); }, true);

  /* ================================================================
   * ٥) ارتفاع المسار: 28..180، بيتسحب بمقبض في آخر صف الهيدر
   * ================================================================ */
  if (typeof window.tlH === 'function') {
    window.tlH = function (tr) {
      var h = (tr && tr.h) || 44;
      return clamp(h, H_MIN, H_MAX);
    };
  }

  names.addEventListener('pointerdown', function (e) {
    var rz = e.target.closest ? e.target.closest('.rz') : null;
    if (!rz) return;
    e.preventDefault(); e.stopPropagation();
    var id = +rz.dataset.id;
    var tr = S.tracks.find(function (t) { return t.id === id; });
    if (!tr) return;
    var y0 = e.clientY, h0 = (typeof tlH === 'function' ? tlH(tr) : (tr.h || 44));
    var moved = false;
    try { rz.setPointerCapture(e.pointerId); } catch (_) {}
    var mv = function (ev) {
      moved = true;
      var h = clamp(h0 + (ev.clientY - y0), H_MIN, H_MAX);
      tr.h = h;
      var row = rz.closest('.lrow');
      if (row) { row.style.height = h + 'px'; row.classList.toggle('tcm', h < H_MINI); }
      var ln = lanes.querySelector('.lane[data-id="' + id + '"]');
      if (ln) ln.style.height = h + 'px';
      lanes.querySelectorAll('.lane[data-id="' + id + '"] .clip').forEach(function (d) {
        d.style.height = Math.max(10, h - 6) + 'px';
        var c = (typeof clipById === 'function') ? clipById(d.dataset.id) : null;
        if (c) { c._pcSig = null; try { paintClip(d, c); } catch (_) {} }
      });
      try { movePH(); } catch (_) {}
    };
    var up = function () {
      rz.removeEventListener('pointermove', mv);
      rz.removeEventListener('pointerup', up);
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      if (moved) {
        try { snap(); } catch (_) {}
        try { buildTL(); req(); } catch (_) {}
      }
    };
    rz.addEventListener('pointermove', mv);
    rz.addEventListener('pointerup', up);
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  }, true);

  /* ================================================================
   * ٦) هيدر المسار على طريقة كمتازيا
   * ================================================================ */
  var IC = {
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12S5 5.5 12 5.5 22.5 12 22.5 12 19 18.5 12 18.5 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.2"/></svg>',
    eyeoff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c7 0 10.5 6 10.5 6a17 17 0 0 1-3.2 3.9M6.4 8.1A17.6 17.6 0 0 0 1.5 12S5 18 12 18a9.7 9.7 0 0 0 3.6-.7"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/></svg>',
    unlock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.6"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L11.5 6v12L7.2 14.5H4z"/><path d="M15.4 9.3a3.9 3.9 0 0 1 0 5.4"/><path d="M18 6.7a7.6 7.6 0 0 1 0 10.6"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L11.5 6v12L7.2 14.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    solo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21"/></svg>'
  };

  function hdrBuild() {
    if (!S || !S.tracks) return;
    var rows = names.querySelectorAll('.lrow');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var tr = S.tracks.find(function (t) { return t.id == row.dataset.id; });
      if (!tr) continue;
      if (!row.querySelector('.tc1')) {
        var c1 = document.createElement('div'); c1.className = 'tc1';
        var c2 = document.createElement('div'); c2.className = 'tc2';
        var tag = row.querySelector('.ltag'), nm = row.querySelector('.lnm'), cnt = row.querySelector('.lcnt');
        if (tag) c1.appendChild(tag);
        if (nm) c1.appendChild(nm);
        if (cnt) c1.appendChild(cnt);
        ['leye', 'llk', 'lmut', 'lsol', 'lfx', 'lmore'].forEach(function (cl) {
          var b = row.querySelector('.' + cl);
          if (b) c2.appendChild(b);
        });
        row.appendChild(c1);
        row.appendChild(c2);
        var rz = row.querySelector('.rz');
        if (rz) row.appendChild(rz);
      }
      /* أيقونات زي كمتازيا بدل حروف M / S */
      var mut = row.querySelector('.lmut');
      if (mut) { mut.innerHTML = tr.mute ? IC.mute : IC.vol; mut.title = tr.mute ? 'إلغاء كتم الطبقة' : 'كتم صوت الطبقة'; }
      var sol = row.querySelector('.lsol');
      if (sol) { sol.innerHTML = IC.solo; sol.title = tr.solo ? 'إلغاء العزل' : 'عزل الطبقة (تشوف وتسمع دي بس)'; }
      var h = (typeof tlH === 'function') ? tlH(tr) : (tr.h || 44);
      row.style.height = h + 'px';
      row.classList.toggle('tcm', h < H_MINI);
    }
  }

  if (typeof window.buildTL === 'function') {
    var _bTL = window.buildTL;
    window.buildTL = function () {
      var r = _bTL.apply(this, arguments);
      try { hdrBuild(); } catch (e) {}
      return r;
    };
  }
  /* أول مرة: الهيدر الحالي مبني قبل تحميلنا */
  try { hdrBuild(); } catch (e) {}
  setTimeout(function () { try { hdrBuild(); } catch (e) {} }, 60);

  window.TLCAM = {
    zoomAtCursor: zoomAtCursor,
    hdr: hdrBuild,
    get version() { return '1.0'; }
  };
})();
