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
  var css = document.getElementById('tlcamCss') || document.createElement('style');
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
/* (٦) شريط أدوات التايم لاين: سطر واحد وارتفاع ثابت في العربي والإنجليزي */
/* html body قبلها عشان تكسب أي قاعدة تانية بـ!important (زي layoutfit) */
html body #tl #tlbar{flex-wrap:nowrap!important;height:34px!important;min-height:34px!important;max-height:34px!important;
  overflow:hidden!important;align-items:center!important;row-gap:0!important;padding-top:0!important;padding-bottom:0!important}
html body #tl #tlbar>button{flex:0 0 auto!important;height:26px!important;min-height:26px!important;max-height:26px!important;
  padding:0 8px!important;font-size:11.5px!important;line-height:1!important;white-space:nowrap!important;margin:0 1px!important}
html body #tl #tlbar>button .tlb{font-size:11.5px!important;line-height:1!important;white-space:nowrap!important;
  overflow:visible!important;text-overflow:clip!important}
/* كل زر في سطر واحد: أيقونة + اسم جنب بعض — مفيش لف ولا قطع للنص */
/* display من غير !important عشان أي زر طاويه التطبيق بـdisplay:none!important يفضل مطوي */
html body #tl #tlbar>button{display:inline-flex;align-items:center!important;justify-content:center!important;gap:3px!important}
html body #tl #tlbar #zoom{flex:0 1 118px!important;min-width:64px!important;height:18px!important;margin:0 2px!important}
html body #tl #tlbar #cnt{flex:0 0 auto!important;font-size:10.5px!important;white-space:nowrap!important}
html body #tl #tlbar.tcamTight{gap:1px!important}
html body #tl #tlbar.tcamTight>button{padding:0 4px!important;font-size:11px!important;margin:0!important}
html body #tl #tlbar.tcamTight>button .tlb{font-size:11px!important}
html body #tl #tlbar.tcamTight #zoom{flex:0 0 46px!important;min-width:46px!important}
/* وضع مضغوط أكتر (بس الأسماء لسه ظاهرة): أيقونات أصغر وحشو أقل */
html body #tl #tlbar.tcamNano{gap:0!important}
html body #tl #tlbar.tcamNano>button{padding:0 3px!important;font-size:10.5px!important;margin:0!important}
html body #tl #tlbar.tcamNano>button .tlb{font-size:10.5px!important}
html body #tl #tlbar.tcamNano>button svg,html body #tl #tlbar.tcamNano>button .ic{width:15px!important;height:15px!important}
html body #tl #tlbar.tcamNano #zoom{flex:0 0 40px!important;min-width:40px!important}
html body #tl #tlbar>button.tcamIcon{padding:0 5px!important;min-width:26px!important}
html body #tl #tlbar>button.tcamIcon .tlb{display:none!important}
/* زر − و + الأيقونة نفسها هي الرمز، فمش محتاجين اسم مكرر جنبها */
html body #tl #tlbar #bZo .tlb,html body #tl #tlbar #bZi .tlb{display:none!important}
html body #tl #tlbar>button.tcamOff,html body #tl #tlbar>span.tcamOff,html body #tl #tlbar>input.tcamOff{display:none!important}
html body #tl #tlbar #tlMore{min-width:26px!important;padding:0 6px!important;font-size:14px!important;font-weight:800!important}
/* كليب ضيق: مقابض القص (12px لكل ناحية) كانت بتاكل العرض كله فيمنع السحب.
   بنصغّرها لما الكليب يبقى ضيق، وبنشيلها خالص لما يبقى أصغر من 30px
   (القص وقتها من زرارَي قص قبل/بعد المؤشر) — كده أي كليب ينفع يتمسك ويتسحب
   من غير ما تزوّم. */
#lanes .clip.tcNarrow .h{width:4px!important}
#lanes .clip.tcTiny .h{display:none!important}
/* شارة المؤثرات (fxb) بتاخد 17px من أول الكليب وبتاكل الضغطة — في الكليب الضيق
   بتتشال من الطريق (المؤثرات لسه من الإنسبكتور وقائمة الزر الأيمن) */
#lanes .clip.tcTiny .fxb{display:none!important}
#lanes .clip.tcNarrow .fxb{pointer-events:none!important}
#tlCamMore{position:fixed;z-index:80;background:#1b1f29;border:1px solid #39405a;border-radius:11px;
  box-shadow:0 16px 38px #000b,0 0 0 1px #ffffff0f inset;padding:7px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
  gap:5px;max-width:min(560px,calc(100vw - 24px));font:12px/1.2 Cairo,system-ui,sans-serif;direction:inherit}
#tlCamMore .h{grid-column:1/-1;font-size:11px;color:#93a0bd;font-weight:700;padding:1px 3px 4px;border-bottom:1px solid #2c3247;margin-bottom:2px}
#tlCamMore button{height:29px;border-radius:8px;background:#262c3b;border:1px solid #3a4157;color:#e7ebf3;
  font:700 11.5px/1 Cairo,system-ui,sans-serif;padding:0 8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}
#tlCamMore button:hover{background:#33405c;border-color:#5a6cff}
#tlCamMore button:disabled{opacity:.4;cursor:default}
/* (٧) الإفلات من المكتبة: تلوين المسار اللي هينزل عليه + خط وقت الإفلات */
#lanes .lane.tcDrop{background:linear-gradient(#26364f,#1d2839)!important;box-shadow:inset 0 0 0 1px #6c8cffcc}
#lanes .lane.tcDrop.lock{background:linear-gradient(#3a2020,#2a1818)!important;box-shadow:inset 0 0 0 1px #ff6b6bcc}
#tcDropLine{position:absolute;top:0;bottom:0;width:0;border-left:2px solid #ffd166;z-index:19;pointer-events:none;display:none;box-shadow:0 0 6px #ffd16688}
/* شريط موجة صوت كليب الفيديو (تحت المصغرات) */
#lanes .clip.haswv{--wv:1}
`;
  if (!css.parentNode) (document.body || document.head).appendChild(css);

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


  /* ================================================================
   * ٦) شريط أدوات التايم لاين: سطر واحد + قائمة منسدلة للي مبياخدش مكان
   * ----------------------------------------------------------------
   * العربي أطول من الإنجليزي، فالشريط كان بيلف سطرين (فرق ٢٧px في ارتفاع
   * التايم لاين). هنا: الارتفاع ثابت ٣٤px، والأزرار اللي مش بتدخل مكان
   * بتتحول لقائمة فوق الشريط، بتقفل أول ما تختار منها حاجة.
   * ================================================================ */
  var bar = document.getElementById('tlbar');
  var HID = [];               /* ids اللي إحنا خفيناها عشان تروح للقائمة */
  /* الأساسيات اللي ما تتشالش أبداً */
  var KEEP = ['bAddV', 'bAddA', 'bSplit', 'bText', 'bSnapT', 'bZo', 'bZi', 'bFit', 'zoom', 'cnt', 'tlMore'];
  /* أقل الأزرار أهمية الأول: تتشال للقائمة بس لما المساحة ما تكفيش */
  var DROP = ['bUng', 'bGrp', 'bAfx', 'bAst', 'bMark', 'bTL', 'bTR', 'bRip', 'bDup', 'bDel',
              'bKeys', 'nw-dial', 'bSnapT', 'bText', 'nw-box', 'bFit', 'cnt',
              'bAddA', 'bAddV', 'bZi', 'bZo', 'zoom', 'bSplit'];

  function barKids() {
    return [].slice.call(bar.children).filter(function (e) {
      return e.tagName === 'BUTTON' || (e.id && e.id !== '');
    });
  }
  function isVisible(el) {
    if (!el || el.classList.contains('tcamOff')) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 || r.height > 0;
  }
  /* المساحة الحقيقية اللي الأزرار واخداها = من أقصى شمال لأقصى يمين،
     مش مجموع العروض (المسافات بينهم بتضيع في الجمع) */
  function contentWidth() {
    var min = Infinity, max = -Infinity;
    barKids().forEach(function (el) {
      if (!isVisible(el)) return;
      var r = el.getBoundingClientRect();
      if (!r.width) return;
      if (r.left < min) min = r.left;
      if (r.right > max) max = r.right;
    });
    if (min === Infinity) return 0;
    return max - min;
  }
  function overflowing() { return contentWidth() > bar.clientWidth - 8; }

  /* بصمة مدخلات الشريط: نفس المدخلات = نفس النتيجة بالحرف، فمفيش داعي نعيد الحساب
     ولا نكتب class تاني. ده بيفصل الحلقة اللي كانت شغالة: layoutBar بيكتب class
     على الشريط وأزراره → الـMutationObserver اللي تحت بيحس → بينده layoutBar تاني
     كل ١٢٠ مللي → كتابة تانية… ≈٤٥٠ mutation في الثانية في السكون. */
  var _tcamSig = '';
  function barSig() {
    try {
      var a = [bar.clientWidth, window.innerWidth, document.documentElement.clientWidth,
               document.documentElement.getAttribute('dir') || '',
               (window.S && S.clips) ? S.clips.length : -1,
               (bar.textContent || '').length];
      barKids().forEach(function (el) {
        a.push((el.id || '') + ':' + (el.className || '') + ':' + (el.style && el.style.cssText || '') + ':' + (el.disabled ? 1 : 0));
      });
      return a.join('|');
    } catch (e) { return ''; }
  }
  function layoutBar() {
    if (!bar || !bar.children.length) return;
    if (_tcamSig && barSig() === _tcamSig) return;
    HID = [];
    bar.classList.remove('tcamTight', 'tcamNano');
    /* النص اللي لسه node خام جوه الزرار بيتحوّل span.tlb عشان ينفع يتخبّى في وضع الأيقونة */
    barKids().forEach(function (el) {
      if (el.tagName !== 'BUTTON') return;
      [].slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 3 && n.textContent.trim()) {
          var sp = document.createElement('span');
          sp.className = 'tlb';
          sp.textContent = n.textContent;
          el.replaceChild(sp, n);
        }
      });
    });
    /* ١) كل حاجة ظاهرة (ما عدا اللي التطبيق نفسه طاويه) */
    barKids().forEach(function (el) {
      if (el.id === 'tlMore') return;
      el.classList.remove('tcamOff', 'tcamIcon'); delete el.dataset.tlcamHide;
    });
    var moreBtn = document.getElementById('tlMore');
    if (moreBtn) moreBtn.classList.add('tcamOff');

    /* المعيار الحقيقي: مفيش زر خارج حدود الشريط (شمال أو يمين) */
    var fits = function () {
      var br = bar.getBoundingClientRect();
      var ok = true;
      barKids().forEach(function (el) {
        if (!isVisible(el)) return;
        var r = el.getBoundingClientRect();
        if (!r.width) return;
        if (r.left < br.left + 2 || r.right > Math.min(br.right, document.documentElement.clientWidth) - 6) ok = false;
      });
      return ok;
    };
    var hide = function (el) {
      if (!el || el.id === 'tlMore' || el.classList.contains('tcamOff')) return false;
      if (!isVisible(el)) return false;
      el.classList.add('tcamOff');
      el.dataset.tlcamHide = '1';
      HID.push(el.id || el.className || el.tagName);
      return true;
    };

    /* ٢) مش داخل؟ نضيّق المسافات الأول (نفس الأزرار، مساحة أقل) */
    if (!fits()) bar.classList.add('tcamTight');
    /* ٣) لسه؟ الأزرار اللي ليها أيقونة تبقى أيقونة بس (الأداة ظاهرة، الاسم في التلميح) */
    /* ٢ب) لسه مش داخل؟ نضيّق أكتر: أيقونات أصغر وحشو أقل — الأسماء تفضل ظاهرة */
    if (!fits()) bar.classList.add('tcamNano');
    var hasIcon = function (el) { return !!(el.querySelector && el.querySelector('svg, .ic')); };
    /* الأقل استخداماً الأول في وضع الأيقونة، عشان الأساسيات تفضل باسمها */
    var ICON_ORDER = ['bMark', 'bAst', 'bDraw', 'bGrp', 'bUng', 'bAfx', 'bDup', 'bDel',
                      'bRip', 'bTR', 'bTL', 'bKeys', 'bSnapT', 'bSplit', 'bAddA', 'bAddV',
                      'bFit', 'bZi', 'bZo'];
    if (!fits()) {
      ICON_ORDER.forEach(function (id) {
        if (fits()) return;
        var el = document.getElementById(id);
        if (!el || el.parentNode !== bar || !hasIcon(el)) return;
        el.classList.add('tcamIcon');
      });
      barKids().forEach(function (el) {
        if (fits()) return;
        if (el.id === 'tlMore' || !hasIcon(el)) return;
        el.classList.add('tcamIcon');
      });
    }
    /* ٣ب) عدّاد العناصر: نخبّي الكلمة ونسيب الرقم */
    var cn = document.getElementById('cnt');
    if (!fits()) {
      if (cn && !cn.dataset.tcamNum) {
        cn.dataset.tcamFull = cn.textContent;
        cn.textContent = String((S.clips || []).length);
        cn.dataset.tcamNum = '1';
      }
    } else if (cn && cn.dataset.tcamNum) {
      cn.textContent = cn.dataset.tcamFull || cn.textContent;
      delete cn.dataset.tcamNum; delete cn.dataset.tcamFull;
    }
    /* ٤) القائمة «⋯» للحالات الأصغر من 1366 بس (المستخدم طالب كل أداة ظاهرة فوق كده) */
    if (!fits() && window.innerWidth < 1366) {
      for (var i = 0; i < DROP.length && !fits(); i++) hide(document.getElementById(DROP[i]));
      if (!fits()) {
        barKids().forEach(function (el) { if (!fits() && KEEP.indexOf(el.id) < 0) hide(el); });
      }
      if (!fits()) ['bFit', 'bKeys', 'zoom'].forEach(function (id) { if (!fits()) hide(document.getElementById(id)); });
    }
    /* ٥) زر «⋯» بيظهر بس لو فيه حاجة جوه القائمة */
    if (moreBtn) moreBtn.classList.toggle('tcamOff', !HID.length);
    _tcamSig = barSig();
  }

  window.tcamLayout = layoutBar;   /* نقطة نداء للاختبار اليدوي من الـ console */

  var panel = null;
  function closeMore() {
    if (panel) { panel.remove(); panel = null; }
  }
  function openMore() {
    closeMore();
    var more = document.getElementById('tlMore');
    if (!more || !HID.length) return;
    panel = document.createElement('div');
    panel.id = 'tlCamMore';
    panel.setAttribute('dir', (document.documentElement.getAttribute('dir') === 'rtl') ? 'rtl' : 'ltr');
    var head = document.createElement('div');
    head.className = 'h';
    head.textContent = 'أدوات التايم لاين';
    panel.appendChild(head);
    HID.forEach(function (id) {
      var src = document.getElementById(id);
      if (!src) return;
      var b = document.createElement('button');
      var txt = (src.textContent || '').trim() || (src.title || id);
      b.textContent = txt;
      b.title = src.title || txt;
      b.disabled = !!src.disabled;
      b.onclick = function () {
        try { src.click(); } catch (e) {}
        closeMore();
        setTimeout(layoutBar, 0);
      };
      panel.appendChild(b);
    });
    document.body.appendChild(panel);
    /* فوق الشريط، وملزوق في حافته */
    var br = bar.getBoundingClientRect();
    var ph = panel.offsetHeight || 120;
    panel.style.left = Math.max(6, Math.min(br.left + 4, window.innerWidth - panel.offsetWidth - 8)) + 'px';
    /* فوق الشريط لو فيه مكان، وإلا تحت الشريط (زي كمتازيا) */
    var top = br.top - ph - 6;
    if (top < 6) top = Math.min(window.innerHeight - ph - 6, br.bottom + 6);
    panel.style.top = Math.max(6, top) + 'px';
    setTimeout(function () {
      document.addEventListener('pointerdown', outside, true);
      document.addEventListener('keydown', onEsc, true);
    }, 0);
  }
  function outside(e) {
    if (panel && !panel.contains(e.target) && e.target.id !== 'tlMore') closeMore();
  }
  function onEsc(e) { if (e.key === 'Escape') closeMore(); }

  if (bar) {
    var moreBtn = document.getElementById('tlMore');
    if (!moreBtn) {
      moreBtn = document.createElement('button');
      moreBtn.id = 'tlMore';
      bar.appendChild(moreBtn);
    }
    moreBtn.textContent = '⋯';
    moreBtn.title = 'بقية أدوات التايم لاين';
    moreBtn.style.order = '6';
    moreBtn.onclick = function (e) { e.preventDefault(); e.stopPropagation(); if (panel) closeMore(); else openMore(); };
    bar.addEventListener('click', function () { setTimeout(layoutBar, 30); });
    window.addEventListener('resize', function () {
      [0, 80, 250, 600].forEach(function (d) { setTimeout(layoutBar, d); });
    });
    if (window.I18N && I18N.on) { try { I18N.on(function () { setTimeout(layoutBar, 80); }); } catch (e) {} }
    var _bLangBtn = document.getElementById('bLang');
    if (_bLangBtn) _bLangBtn.addEventListener('click', function () { setTimeout(layoutBar, 250); });
    layoutBar();
    setTimeout(layoutBar, 300);
    setTimeout(layoutBar, 1200);
    setTimeout(layoutBar, 2500);
    /* أي محور تاني بيضيف/يغيّر أزرار → نعيد الحساب (بدون حلقة لا نهائية) */
    try {
      var pend = 0;
      new MutationObserver(function () {
        if (pend) return;
        if (window.S && S.playing) return;
        pend = 1;
        setTimeout(function () { pend = 0;
          if (window.__GM_URG && window.__GM_URG()) return;   /* مش بنزاحم دوسة المستخدم */
          try { layoutBar(); } catch (e) {} }, 120);
      }).observe(bar, { childList: true, subtree: false, attributes: true, attributeFilter: ['class', 'style'] });
    } catch (e) {}
  }


  /* ================================================================
   * ٧) السحب من مكتبة الوسائط وإفلاته على التايم لاين
   * ----------------------------------------------------------------
   * كان: بينزل على المسار اللي إنت سايبه، لكن لو المسار مقفول بيفضل ينزل
   * عليه، ولو مشغول بيروح لمسار تاني من نوع تاني بدون ما تقول.
   * بقى: مقفول/مخفي = رفض + سبب، مشغول = أقرب مسار فاضي فوق (زي سحب
   * الكليب)، وفيه تلوين للمسار وخط للوقت وانت بتسحب.
   * ================================================================ */
  var dropLine = null;
  function timeAtX(clientX) {
    var r = inner.getBoundingClientRect();
    return Math.max(0, (clientX - r.left) / (S.zoom || 1));
  }
  function snapDropTime(t) {
    if (S.nosnap) return Math.max(0, t);
    var z = S.zoom || 1, tol = 8 / z, best = t, bd = tol;
    var pts = [S.t, 0].concat(S.clips.reduce(function (a, c) { return a.concat([c.start, c.start + c.dur]); }, []));
    for (var i = 0; i < pts.length; i++) {
      var d = Math.abs(pts[i] - t);
      if (d < bd) { bd = d; best = pts[i]; }
    }
    return Math.max(0, best);
  }
  function laneUnder(x, y) {
    var el = document.elementFromPoint(x, y);
    return el && el.closest ? el.closest('.lane') : null;
  }
  function mediaIdxFromDT(dt) {
    try {
      var raw = dt.getData('text/plain');
      if (/^\d+$/.test(raw) && S.media && S.media[+raw]) return +raw;
    } catch (e) {}
    return -1;
  }
  function showDrop(ln, clientX) {
    if (ln) {
      var tr = S.tracks.find(function (t) { return t.id === +ln.dataset.id; });
      ln.classList.add('tcDrop');
      if (tr && (tr.lock || tr.hid)) ln.classList.add('lock');
      else ln.classList.remove('lock');
    }
    if (!dropLine) {
      dropLine = document.createElement('div');
      dropLine.id = 'tcDropLine';
      inner.appendChild(dropLine);
    }
    var r = inner.getBoundingClientRect();
    dropLine.style.left = Math.round(clientX - r.left) + 'px';
    dropLine.style.display = 'block';
  }
  function clearDrop() {
    lanes.querySelectorAll('.lane.tcDrop').forEach(function (l) { l.classList.remove('tcDrop', 'lock'); });
    if (dropLine) dropLine.style.display = 'none';
  }

  document.addEventListener('dragover', function (e) {
    if (window.__TILEDRAG || !e.dataTransfer) return;
    if (mediaIdxFromDT(e.dataTransfer) < 0) return;
    e.preventDefault();
    try { e.dataTransfer.dropEffect = 'copy'; } catch (_) {}
    showDrop(laneUnder(e.clientX, e.clientY), e.clientX);
  }, true);
  document.addEventListener('dragleave', function (e) {
    if (e.relatedTarget || e.clientX <= 0 || e.clientY <= 0) clearDrop();
  }, true);
  document.addEventListener('dragend', clearDrop, true);

  document.addEventListener('drop', function (e) {
    if (window.__TILEDRAG) return;                 /* بلاطات الأدوات ليها مسارها */
    var idx = mediaIdxFromDT(e.dataTransfer);
    if (idx < 0) return;                            /* مش إفلات من مكتبة الوسائط */
    if (typeof addClip !== 'function') return;
    e.preventDefault(); e.stopPropagation();        /* بنمسك الحالة بدل المسار القديم */
    clearDrop();
    var m = S.media[idx];
    var ln = laneUnder(e.clientX, e.clientY);
    var tr = ln ? S.tracks.find(function (t) { return t.id === +ln.dataset.id; }) : null;
    if (tr && (tr.lock || tr.hid)) {
      toast('الطبقة «' + tr.n + '» ' + (tr.lock ? 'مقفولة' : 'مخفية') + ' — افتحها الأول عشان تنزل عليها');
      return;
    }
    var isA = m.kind === 'audio';
    var dur = isA ? m.dur : (m.kind === 'video' ? m.dur : (S.defDur || 5));
    var base = isA
      ? { type: 'audio', buf: m.buf, name: m.name, dur: m.dur, p: { vol: .5 } }
      : { type: 'media', el: m.el, file: m.file, name: m.name, dur: dur, p: { fit: 'cover', kb: m.kind === 'image', vol: 1 } };
    base.start = snapDropTime(timeAtX(e.clientX));
    if (tr) {
      base.track = tr.id;
      if (typeof noOverlap === 'function' && !noOverlap(tr.id, base)) {
        var r2 = jumpUp([base], tr.id);
        var nm = (S.tracks.find(function (t) { return t.id === r2.id; }) || {}).n || '';
        toast(r2.made ? 'المسار مشغول — اتعمل مسار جديد «' + nm + '»' : 'المسار مشغول — العنصر اتحط على «' + nm + '»');
      }
    } else {
      /* إفلات في الفراغ تحت المسارات: أول مسار فاضي من نفس النوع */
      var t3 = (typeof freeTrack === 'function') ? freeTrack(isA ? 'audio' : 'media', base.start, dur) : null;
      base.track = t3 ? t3.id : (isA ? 'audio' : 'media');
    }
    var c = addClip(base);
    try { revealClip(c); } catch (_) {}
    var tname = (S.tracks.find(function (t) { return t.id === c.track; }) || {}).n || '';
    toast((isA ? 'صوت' : 'عنصر') + ' نزل على «' + tname + '» عند ' + c.start.toFixed(2) + 'ث');
  }, true);

  /* ================================================================
   * ٨) الفجوات: إدراج فجوة عند المؤشر + حذف وسد الفراغ
   * ================================================================ */
  function insertGap(sec, tracksOnly) {
    sec = Math.max(0.04, +sec || 1);
    var t = Math.max(0, +S.t || 0);
    var moved = 0;
    snap();
    S.clips.forEach(function (c) {
      if (tracksOnly != null && c.track !== tracksOnly) return;
      if (c.start >= t - 1e-6) { c.start += sec; moved++; }
    });
    S.dur = Math.max(S.dur || 0, Math.ceil(Math.max.apply(null, [0].concat(S.clips.map(function (c) { return c.start + c.dur; })))));
    buildTL(); insp(); req();
    toast('اتعملت فجوة ' + sec.toFixed(2) + 'ث عند ' + t.toFixed(2) + 'ث — ' + moved + ' عنصر اتحرك');
  }
  /* «حذف + سد الفراغ»:
     - بيتشال المحدد بس. مفيش أي عنصر تاني بيتحذف مهما كان واقع جوه النطاق،
       ومفيش قصّ لعنصر مش محدد — الشغل اللي مش قدام المستخدم مايتلمسش.
     - في كل مسار غير مقفول: العناصر اللي بتبدأ بعد نهاية النطاق بتتزحلق شمال
       بمدة النطاق، وبتقف عند آخر عنصر قبلها لو هتتعارض معاه (مفيش تراكب).
     - المسار المقفول مايتلمسش خالص.
     - فراغ أقل من فريم بيتقفل بالكامل، فمفيش شريحة صغيرة.
     - آخر المشروع بيتقصّر لو مفيش حاجة بعده (مفيش فراغ فاضي في الآخر). */
  function tcRipple() {
    var L = (typeof mselList === 'function' ? mselList() : []);
    if (!L.length) { toast('اختار عنصر الأول'); return; }
    var s0 = Math.min.apply(null, L.map(function (c) { return c.start; }));
    var e0 = Math.max.apply(null, L.map(function (c) { return c.start + c.dur; }));
    var d = e0 - s0, eps = 1e-6;
    if (d <= eps) { toast('العنصر المحدد بعرض صفر'); return; }
    var ids = L.map(function (c) { return c.id; });
    snap();
    /* الحذف على المحدد بس — مفيش أي عنصر تاني بيتشال مهما كان واقع فين */
    S.clips = S.clips.filter(function (c) { return ids.indexOf(c.id) < 0; });
    var moved = 0, report = [];
    var fps = (+S.fps || 30), frame = 1 / fps;
    /* كل مسار غير مقفول: اللي بيبدأ بعد نهاية النطاق بيتزحلق شمال بمدة النطاق،
       وبيتوقف عند آخر عنصر قبله لو هيتعارض معاه — مفيش قص ومفيش تراكب.
       اللي بيبدأ جوه النطاق أو قبله مايتلمسش خالص. */
    (S.tracks || []).forEach(function (t) {
      if (t.lock) return;
      var cs = S.clips.filter(function (c) { return c.track === t.id; })
                      .sort(function (a, b) { return (+a.start || 0) - (+b.start || 0); });
      var prevEnd = 0, touched = false;
      cs.forEach(function (c) {
        var st = +c.start || 0, en = st + (+c.dur || 0);
        if (st >= e0 - eps) {
          var ns = Math.max(0, st - d);
          if (ns < prevEnd) ns = prevEnd;                       /* مفيش تراكب مع اللي قبله */
          if (prevEnd > 0 && ns - prevEnd < frame) ns = prevEnd; /* فراغ أقل من فريم يتقفل */
          else if (prevEnd <= 0 && ns < frame) ns = 0;           /* أول عنصر في المسار: فراغ أقل من فريم = صفر */
          ns = +ns.toFixed(4);
          if (Math.abs(ns - st) > eps) { c.start = ns; moved++; touched = true; }
          en = ns + (+c.dur || 0);
        }
        if (en > prevEnd) prevEnd = en;
      });
      if (touched) report.push(t.n);
    });
    S.sel = null; S.msel = [];
    var maxEnd = Math.max.apply(null, [0].concat(S.clips.map(function (c) { return c.start + c.dur; })));
    S.dur = Math.max(1, Math.ceil(maxEnd));     /* مفيش فراغ فاضي في الآخر */
    buildTL(); insp(); req();
    toast('اتحذف ' + L.length + ' عنصر (المحدد بس) — اتزحلق ' + moved + ' عنصر في ' + report.length + ' مسار'
      + (report.length ? ' — ' + report.join(' · ') : ''));
  }

  function rippleAll() { tcRipple(); }

  /* قائمة الزر الأيمن: نضيف بندين فوق القائمة الموجودة */
  if (typeof window.showCM === 'function') {
    var _showCM = window.showCM;
    window.showCM = function (x, y, c) {
      var r = _showCM.apply(this, arguments);
      try {
        var cm = document.getElementById('cm');
        if (!cm || !cm.style.display || cm.style.display === 'none') return r;
        var mk = function (icon, label, fn) {
          var b = document.createElement('button');
          b.innerHTML = (typeof ICON === 'function' ? ICON(icon, 24) : '') + '<span>' + label + '</span>';
          b.dataset.tlcam = '1';
          b.onclick = function () { try { hideCM(); } catch (e) {} fn(); };
          return b;
        };
        var b1 = mk('plus', 'إدراج فجوة عند المؤشر…', function () {
          var v = window.prompt('مدة الفجوة بالثواني (بتتحرك كل العناصر بعد المؤشر):', '1');
          if (v === null) return;
          insertGap(parseFloat(v) || 1);
        });
        var b2 = mk('rip', 'حذف وسد الفراغ في كل المسارات', rippleAll);
        cm.appendChild(b1);
        cm.appendChild(b2);
      } catch (e) {}
      return r;
    };
  }

  /* الزرار والاختصار R بيروحوا للنسخة الجديدة */
  try {
    var ripBtn = document.getElementById('bRip');
    if (ripBtn) ripBtn.onclick = function (e) { if (e && e.preventDefault) e.preventDefault(); tcRipple(); };
    window.addEventListener('keydown', function (e) {
      if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'r' || e.key === 'R') {
        if (window.GMKEYS) return;   /* المحرّك هو اللي ماسك المفاتيح: أمر «حذف وسد الفراغ» بينده على TLCAM.ripple */
        e.preventDefault(); e.stopImmediatePropagation();
        tcRipple();
      }
    }, true);
  } catch (_) {}

  /* ================================================================
   * ٩) جسم سحب مضمون للكليب الضيق
   * ================================================================ */
  function markNarrowClips() {
    var nodes = document.querySelectorAll('#lanes .clip');
    var z = (typeof S !== 'undefined' && S) ? S.zoom : 0;
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      /* العرض معروف من الحالة نفسها: fillLane بيحط width = max(14, dur*zoom).
         قراءة getBoundingClientRect لكل كليب كانت layout إجباري ×عدد الكليبات
         في كل بناء تايم لاين (٣٧ مللي عند ٣٠٠ كليب، وبتتكرر مع كل mutation). */
      var c = (z && typeof clipById === 'function') ? clipById(el.dataset.id) : null;
      var w = c ? Math.max(14, c.dur * z) : el.getBoundingClientRect().width;
      el.classList.toggle('tcTiny', w > 0 && w < 30);
      el.classList.toggle('tcNarrow', w >= 30 && w < 64);
    }
  }
  window.tcamMarkClips = markNarrowClips;
  try {
    if (!window.__tcBT && typeof window.buildTL === 'function') {
      window.__tcBT = 1;
      var _bt = window.buildTL;
      window.buildTL = function () {
        var r = _bt.apply(this, arguments);
        try { markNarrowClips(); } catch (_) {}
        return r;
      };
    }
    var lanesEl = document.getElementById('lanes');
    if (lanesEl && window.MutationObserver && !window.__tcMO) {
      window.__tcMO = 1;
      new MutationObserver(function () { markNarrowClips(); })
        .observe(lanesEl, { childList: true, subtree: false });
    }
    markNarrowClips();
  } catch (_) {}

  window.TLCAM = {
    insertGap: insertGap,
    ripple: tcRipple,
    rippleAll: rippleAll,
    zoomAtCursor: zoomAtCursor,
    hdr: hdrBuild,
    bar: layoutBar,
    barOpen: openMore,
    get version() { return '1.2'; }
  };
})();
