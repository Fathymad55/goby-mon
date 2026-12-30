/* ==========================================================
   ram-guard.js — حارس رام مصغّرات التايم لاين (محور الأداء)
   ----------------------------------------------------------
   المشكلة المقاسة على مشروع ٣٠٠ كليب:
   • كل كليب بيعمل كانفس مصغّر (c._pc) بعرض الكليب على الشاشة (لحد ٣٠٠٠ بكسل).
     عند أقصى تكبير = ٧٠ ميجا كانفسات لـ٣٠٠ كليب.
   • لما الزوم يرجع أصغر (الكليب أضيق من ٣٠ بكسل) paintClip بيخرج بدري،
     والكانفس القديم بيفضل ماسك ريفرنس من c._pc بعد ما اتشال من الصفحة → الذاكرة
     عمرها ما بترجع.
   • كل إعادة رسم بتضيف كانفس جديد جنب القديم في نفس العنصر بدل ما تستبدله.

   الحل (بدون أي تعديل في ملف محور تاني — كله monkey-patch من برّه):
   1) تحرير أي كانفس مصغّر مش مستخدم (الكليب أضيق من ٣٠ بكسل، أو اتستبدل).
   2) سقف لبكسلات المصغّرات (٤٠ ميجا افتراضيًا). لو زاد، بنحرّر الأبعد عن
      الشاشة الأول — اللي مش ظاهر أصلًا — وبنرسمه تاني أول ما يرجع للشاشة.
   3) عند التمرير/الزوم بنرسم المصغّرات اللي رجعت للشاشة (مش بنسيب كليب فاضي).
   4) شيل كانفسات مكرّرة في نفس العنصر.
   أي حاجة غلط هنا بتقع في try/catch وبتسيبلها البرنامج شغال عادي.
   للتعطيل وقت القياس: window.RAMGUARD_OFF=1 قبل التحميل.
   ========================================================== */
(function () {
  if (window.__RAMGUARD) return; window.__RAMGUARD = 1;
  if (window.RAMGUARD_OFF) { window.RAMGUARD = { off: true, stats: function () { return { off: true } } }; return; }

  var BUDGET_MB = 40;               /* سقف بكسلات مصغّرات التايم لاين */
  var BUDGET = BUDGET_MB * 1048576;
  var EDGE = 400;                   /* هامش حوالين الشاشة بنعتبره «ظاهر» */
  var MINW = 30;                    /* نفس حد paintClip: أضيق من كده مفيش مصغّر */

  var released = 0, repainted = 0, dupes = 0, lastTotal = 0, over = 0;

  function bytes(cv) { return (cv && cv.width ? cv.width : 0) * (cv && cv.height ? cv.height : 0) * 4 }
  function scroller() { try { return document.getElementById('scroll') } catch (e) { return null } }

  /* تحرير كانفس كليب: حجمه صفر + شيله من الصفحة + امسح الريفرنس */
  function release(c) {
    var cv = c && c._pc; if (!cv) return 0;
    var b = bytes(cv);
    try { cv.width = 0; cv.height = 0 } catch (e) { }
    try { if (cv.parentNode) cv.parentNode.removeChild(cv) } catch (e) { }
    try { c._pc = null; c._pcSig = "" } catch (e) { }
    released++;
    return b;
  }

  function totalBytes() {
    var t = 0;
    try { for (var i = 0; i < S.clips.length; i++) { var c = S.clips[i]; if (c && c._pc) t += bytes(c._pc) } } catch (e) { }
    lastTotal = t;
    return t;
  }

  /* الشاشة الحالية للتايم لاين */
  function viewRect() {
    var sc = scroller(); if (!sc) return null;
    try { return sc.getBoundingClientRect() } catch (e) { return null }
  }
  /* مسافة العنصر عن الشاشة: ٠ = ظاهر */
  function gapOf(r, v) {
    if (!r || !v) return 0;
    return Math.max(0, v.left - r.right, r.left - v.right);
  }

  /* تنفيذ السقف: نحرّر الأبعد عن الشاشة الأول، وعمرنا ما نلمس ظاهر */
  function enforce() {
    if (totalBytes() <= BUDGET) return 0;
    var v = viewRect(); if (!v) return 0;
    var nodes = {}, list = [];
    try { document.querySelectorAll('#lanes .clip').forEach(function (el) { nodes[el.dataset.id] = el }) } catch (e) { }
    for (var i = 0; i < S.clips.length; i++) {
      var c = S.clips[i]; if (!c || !c._pc) continue;
      var el = nodes[String(c.id)]; var r = null;
      try { if (el) r = el.getBoundingClientRect() } catch (e) { }
      /* كليب مش في الصفحة دلوقتي (وقت إعادة البناء) = مش ظاهر = أول مرشح للتحرير */
      list.push([c, bytes(c._pc), el ? gapOf(r, v) : Infinity]);
    }
    list.sort(function (a, b) { return b[2] - a[2] });   /* الأبعد الأول */
    var freed = 0;
    for (var k = 0; k < list.length; k++) {
      if (lastTotal <= BUDGET) break;
      var it = list[k];
      if (it[2] <= 0) continue;         /* ظاهر — ممنوع نلمسه */
      lastTotal -= it[1]; freed += it[1]; release(it[0]);
    }
    if (freed) over++;
    return freed;
  }

  var pend = 0;
  function later(fn, ms) { setTimeout(fn, ms || 200) }
  function scheduleEnforce() {
    if (pend) return; pend = 1;
    later(function () { pend = 0; try { enforce() } catch (e) { } }, 250);
  }

  /* رسم المصغّرات اللي رجعت للشاشة بعد تحرير أو تمرير */
  var vpend = 0;
  function paintVisible() {
    vpend = 0;
    var v = viewRect(); if (!v) return;
    var nodes = document.querySelectorAll('#lanes .clip');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i]; var r = null;
      try { r = el.getBoundingClientRect() } catch (e) { continue }
      if (!r || r.right < v.left - EDGE || r.left > v.right + EDGE) continue;
      var c = null; try { c = clipById(el.dataset.id) } catch (e) { }
      if (!c || c._pc || c._pcQ) continue;
      var w = 0; try { w = Math.max(14, c.dur * S.zoom | 0) } catch (e) { }
      if (w < MINW) continue;
      try { paintClip(el, c); repainted++ } catch (e) { }
    }
  }
  function scheduleVisible() {
    if (vpend) return; vpend = 1;
    if (window.requestAnimationFrame) requestAnimationFrame(paintVisible); else later(paintVisible, 60);
  }

  /* شيل أي كانفس مكرر جوه نفس الكليب (كل إعادة رسم كانت بتضيف واحد) */
  function dedupe(d, keep) {
    try {
      var cs = d.querySelectorAll(':scope > canvas.cv');
      for (var i = 0; i < cs.length; i++) {
        var cv = cs[i]; if (cv === keep) continue;
        cv.width = 0; cv.height = 0; if (cv.parentNode) cv.parentNode.removeChild(cv); dupes++;
      }
    } catch (e) { }
  }

  /* ---- اللفّ حوالين دوال الرسم الأصلية ---- */
  function wrap(name, after) {
    var cur = window[name];
    if (typeof cur !== 'function') return false;
    window[name] = function () {
      var r;
      try { r = cur.apply(this, arguments) } catch (e) { throw e }
      try { after(arguments[0], arguments[1], r) } catch (e) { }
      return r;
    };
    return true;
  }

  /* paintClip: الكليب الضيق مالوش مصغّر — لو فيه كانفس قديم محجوز نحرّره */
  wrap('paintClip', function (d, c) {
    if (!c) return;
    var w = 0; try { w = Math.max(14, c.dur * S.zoom | 0) } catch (e) { }
    if (w < MINW) { if (c._pc) release(c); return; }
  });

  /* paintClipNow: نضبط الحجم ونشيل المكرر */
  wrap('paintClipNow', function (d, c) {
    if (!c || !d) return;
    if (c._pc) { dedupe(d, c._pc); }
    scheduleEnforce();
  });

  /* تمرير التايم لاين: نرسم اللي رجع للشاشة */
  function hookScroll() {
    var sc = scroller(); if (!sc || sc.__ramGuard) return;
    sc.__ramGuard = 1;
    sc.addEventListener('scroll', scheduleVisible, { passive: true });
    window.addEventListener('resize', scheduleVisible, { passive: true });
  }
  hookScroll();
  document.addEventListener('DOMContentLoaded', hookScroll);

  /* بعد أي إعادة بناء للتايم لاين: نحرس السقف ونكمّل الظاهر */
  wrap('buildTL', function () {
    scheduleEnforce(); scheduleVisible();
    /* جولة تانية بعد ما الدفعة تستقر: الرسم بيحصل على دفعات فالعداد ممكن يكون لسه فوق السقف */
    later(function () { try { enforce() } catch (e) { } }, 900);
  });

  window.RAMGUARD = {
    stats: function () {
      var n = 0, t = 0;
      try { for (var i = 0; i < S.clips.length; i++) { var c = S.clips[i]; if (c && c._pc) { n++; t += bytes(c._pc) } } } catch (e) { }
      return { budgetMB: BUDGET_MB, clipCanvases: n, clipCanvasMB: Math.round(t / 1048576 * 10) / 10, lastTotalMB: Math.round(lastTotal / 1048576 * 10) / 10, released: released, repainted: repainted, dupes: dupes, enforceRuns: over };
    },
    enforce: function () { return enforce() },
    setBudget: function (mb) { BUDGET_MB = +mb || BUDGET_MB; BUDGET = BUDGET_MB * 1048576; scheduleEnforce() }
  };
})();
