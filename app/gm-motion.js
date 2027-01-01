/*!
 * gm-motion.js — محور الحركة والكاميرا والإضاءة (goby mon / GM)
 * =====================================================================
 * ملف ملحق بيتحمّل بعد الباندلات (_b/b1..b9) وبعد ui16.js و tl-cam.js.
 * مش بيعدّل أي ملف تاني: كل حاجة بتتوصّل عن طريق الدوال العامة اللي
 * التطبيق بيستخدمها أصلًا، فالحركة بتظهر في المعاينة وفي التصدير زي بعض.
 *
 *   ١) سلوكيات الحركة (behaviors) على طريقة كمتازيا:
 *      دخول + خروج + تكرار، لكل واحد مدة وقوة واتجاه، وبيتجمعوا مع بعض
 *      (الكليب يدخل وهو بيطفو ويكرر، ويطلع وهو بيتلاشى).
 *      بتتحقن في trState — نفس مكان الانتقالات والأنيميشن القديم — فالنتيجة
 *      واحدة في الكانفس والتصدير، ومش بتلمس الصوت.
 *   ٢) كاميرا 2D كاملة في لوحة الخصائص: بان / زوم / دوران بكيفريمات
 *      على مؤشر الوقت، مع حركات جاهزة لكل واحدة معاينة حقيقية.
 *   ٣) كاميرا 3D كخيار للكليب أو للمشروع (المحرك الموجود CAM3).
 *   ٤) موشن بلور: للعنصر نفسه (سرعة العنصر) ولحركة الكاميرا (جديد).
 *   ٥) إضاءة متعددة المصادر على الكانفس: نقطة / بقعة / اتجاهي / حاشية،
 *      بلون وقوة ونعومة ودمج، بتتحرك مع الوقت، وبتتسحب بالماوس على الكانفس.
 *
 * بيانات بتتحفظ مع المشروع (كله جوه الكليب، فالحفظ والتصدير بيشيلوها لوحدهم):
 *   c.bh    = { in:{id,dur,amt,ease}, out:{...}, loop:{id,speed,amt} }
 *   c.p.cmb = قوة موشن بلور الكاميرا 0..1
 *   كليب {type:"fx", kind:"lights", p:{lights:[...]}} = مصادر الإضاءة
 * =====================================================================
 */
(function () {
  'use strict';
  if (window.GMM) return;

  /* ================================================================
   * ٠) أدوات صغيرة
   * ================================================================ */
  var PI2 = Math.PI * 2;
  function cl(v, a, b) { v = +v; return v < a ? a : v > b ? b : v; }
  function cl01(v) { v = +v; return v < 0 ? 0 : v > 1 ? 1 : v; }
  function num(v, d) { v = +v; return isFinite(v) ? v : d; }
  function T(m) { try { toast(m); } catch (e) {} }
  /* renderNow بتتخطى الرسم لو بصمة الحالة ما اتغيرتش، والبصمة مش شايفة
     c.bh ولا الإضاءة — فبنصفّرها قبل كل طلب رسم، وإلا المعاينة تفضل على
     الفريم القديم لحد ما المستخدم يحرّك المؤشر. */
  function REQ() {
    try { if (typeof _rSig !== 'undefined') _rSig = ''; } catch (e) {}
    try { req(); } catch (e) {}
  }
  function SNAP() { try { snap(); } catch (e) {} }
  function INSP() { try { insp(); } catch (e) {} }
  function BTL() { try { buildTL(); } catch (e) {} }
  function state() { return (typeof S !== 'undefined') ? S : window.S; }
  function selected() { try { return (typeof sel === 'function') ? sel() : null; } catch (e) { return null; } }
  function card(o) { try { return DS.card(o); } catch (e) { return '<div class="ds-card">' + (o.title || '') + (o.body || '') + '</div>'; } }

  /* ================================================================
   * ١) مكتبة السلوكيات
   *    io  : f(u, amt, w, h) — u من 0 (مش موجود) لـ 1 (موجود بالكامل)
   *    loop: f(t, amt, w, h) — t بالثواني من بداية الكليب
   *    كل واحدة بترجّع تحويل نسبي: a شفافية، tx/ty إزاحة، s تكبير،
   *    sx/sy تكبير محوري، rot دوران، blur بلور، clip قص مستطيل، circ قزحية.
   * ================================================================ */
  var BH = {};
  function io(id, n, f) { BH[id] = { n: n, io: 'io', f: f }; }
  function lp(id, n, f) { BH[id] = { n: n, io: 'loop', f: f }; }

  /* --- دخول/خروج: تلاشي --- */
  io('fade', 'تلاشي', function (u) { return { a: u }; });
  io('fadeBlur', 'تلاشي ببلور', function (u, amt) { return { a: u, blur: (1 - u) * 26 * amt }; });

  /* --- انزلاق من الاتجاهات --- */
  function slide(id, n, dx, dy) {
    io(id, n, function (u, amt, w, h) { return { a: u, tx: (1 - u) * w * .42 * amt * dx, ty: (1 - u) * h * .42 * amt * dy }; });
  }
  slide('slideR', 'انزلاق من اليمين', 1, 0);
  slide('slideL', 'انزلاق من الشمال', -1, 0);
  slide('slideU', 'انزلاق من فوق', 0, -1);
  slide('slideD', 'انزلاق من تحت', 0, 1);
  slide('slideDR', 'انزلاق من تحت اليمين', 1, 1);
  slide('slideUL', 'انزلاق من فوق الشمال', -1, -1);

  /* --- دخول من مسافة قريبة (أرقى من الانزلاق الكامل) --- */
  io('nudgeR', 'دفعة من اليمين', function (u, amt, w) { return { a: u, tx: (1 - u) * w * .10 * amt }; });
  io('nudgeU', 'دفعة من فوق', function (u, amt, w, h) { return { a: u, ty: (1 - u) * h * .10 * amt }; });

  /* --- تكبير/تصغير --- */
  io('zoomIn', 'تكبير للداخل', function (u, amt) { var k = 1 - .55 * amt; return { a: u, s: k + (1 - k) * u }; });
  io('zoomOut', 'تكبير للخارج', function (u, amt) { var k = 1 + .55 * amt; return { a: u, s: k + (1 - k) * u }; });
  io('pop', 'نبضة ظهور', function (u, amt) { var k = 1 - .7 * amt; return { a: u, s: k + (1 - k) * u }; });
  io('zoomBlurIn', 'تكبير ببلور', function (u, amt) { var k = 1 + .8 * amt; return { a: u, s: k + (1 - k) * u, blur: (1 - u) * 18 * amt }; });

  /* --- دوران --- */
  io('spinIn', 'لفة دخول', function (u, amt, w, h) { return { a: u, rot: (1 - u) * 1.9 * amt, s: .6 + .4 * u }; });
  io('tiltIn', 'ميل دخول', function (u, amt, w, h) { return { a: u, rot: (1 - u) * .45 * amt, ty: (1 - u) * h * .18 * amt }; });
  io('swingIn', 'تأرجح دخول', function (u, amt, w, h) { return { a: u, rot: (1 - u) * .9 * amt, tx: -(1 - u) * w * .12 * amt }; });

  /* --- قلب --- */
  io('flipX', 'قلب أفقي', function (u) { return { a: u, sx: Math.max(.02, u) }; });
  io('flipY', 'قلب رأسي', function (u) { return { a: u, sy: Math.max(.02, u) }; });

  /* --- سقوط/طلوع --- */
  io('drop', 'سقوط من فوق', function (u, amt, w, h) { return { a: cl01(u * 1.6), ty: -(1 - u) * h * .75 * amt, rot: (1 - u) * .12 * amt }; });
  io('rise', 'طلوع من تحت', function (u, amt, w, h) { return { a: cl01(u * 1.6), ty: (1 - u) * h * .75 * amt }; });
  io('floatUp', 'طفو لأعلى', function (u, amt, w, h) { return { a: u, ty: (1 - u) * h * .22 * amt }; });

  /* --- قص (مسح) --- */
  io('wipeR', 'مسح من اليمين', function (u, amt, w, h) { return { clip: [w * (1 - u), 0, w * u, h] }; });
  io('wipeL', 'مسح من الشمال', function (u, amt, w, h) { return { clip: [0, 0, w * u, h] }; });
  io('wipeD', 'مسح من فوق', function (u, amt, w, h) { return { clip: [0, 0, w, h * u] }; });
  io('wipeU', 'مسح من تحت', function (u, amt, w, h) { return { clip: [0, h * (1 - u), w, h * u] }; });
  io('iris', 'قزحية', function (u) { return { circ: cl01(u) * 1.05 }; });

  /* --- مط وفتح --- */
  io('unfoldX', 'فتح أفقي', function (u) { return { a: cl01(u * 1.4), sx: Math.max(.02, u) }; });
  io('unfoldY', 'فتح رأسي', function (u) { return { a: cl01(u * 1.4), sy: Math.max(.02, u) }; });
  io('squashIn', 'ضغط ظهور', function (u, amt) { return { a: u, sy: Math.max(.02, u), sx: 1 + (1 - u) * .25 * amt }; });

  /* --- ورقة/كارت --- */
  io('paper', 'سقوط ورقة', function (u, amt, w, h) { return { a: u, ty: -(1 - u) * h * .55 * amt, rot: (1 - u) * .28 * amt, s: .88 + .12 * u }; });

  /* --- تكرار (loop) --- */
  lp('float', 'طفو', function (t, amt, w, h) { return { ty: Math.sin(t * PI2 * .32) * h * .022 * amt, tx: Math.cos(t * PI2 * .21) * w * .006 * amt }; });
  lp('drift', 'انسياح أفقي', function (t, amt, w) { return { tx: Math.sin(t * PI2 * .18) * w * .03 * amt }; });
  lp('pulse', 'نبض', function (t, amt) { return { s: 1 + Math.sin(t * PI2 * .9) * .06 * amt }; });
  lp('breathe', 'تنفّس', function (t, amt) { return { s: 1 + Math.sin(t * PI2 * .25) * .035 * amt }; });
  lp('spin', 'لفة مستمرة', function (t, amt) { return { rot: t * PI2 * .12 * amt }; });
  lp('sway', 'تمايل', function (t, amt) { return { rot: Math.sin(t * PI2 * .35) * .08 * amt }; });
  lp('shake', 'رجفة', function (t, amt, w, h) {
    return { tx: (Math.sin(t * 37) + .6 * Math.sin(t * 61 + 1.3)) * w * .004 * amt,
             ty: (Math.cos(t * 43) + .6 * Math.sin(t * 71 + .7)) * h * .004 * amt };
  });
  lp('jitter', 'ارتجاف سريع', function (t, amt, w, h) {
    return { tx: Math.sin(t * 90) * w * .0025 * amt, ty: Math.cos(t * 110) * h * .0025 * amt };
  });
  lp('bob', 'نطنطة', function (t, amt, h) { return { ty: -Math.abs(Math.sin(t * PI2 * .5)) * h * .03 * amt }; });
  lp('heart', 'نبضة قلب', function (t, amt) {
    var p = t % 1, a = Math.max(0, Math.sin(Math.PI * Math.min(1, p / .22)));
    var b = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, p - .3) / .22)));
    return { s: 1 + (a + .55 * b) * .07 * amt };
  });
  lp('orbit', 'مدار', function (t, amt, w, h) { return { tx: Math.cos(t * PI2 * .25) * w * .04 * amt, ty: Math.sin(t * PI2 * .25) * h * .04 * amt }; });
  lp('pendulum', 'بندول', function (t, amt, w) { var r = Math.sin(t * PI2 * .4) * .13 * amt; return { rot: r, tx: -Math.sin(r) * w * .14 }; });
  lp('wobble', 'ترنّح', function (t, amt) { return { sx: 1 + Math.sin(t * PI2 * .6) * .04 * amt, sy: 1 - Math.sin(t * PI2 * .6) * .04 * amt }; });
  lp('flicker', 'وميض', function (t, amt) {
    var n = Math.sin(t * 23.1) * Math.sin(t * 7.7) * Math.sin(t * 3.3);
    return { a: 1 - Math.abs(n) * .28 * amt };
  });
  lp('breatheScale', 'كبر وصغر', function (t, amt) { return { s: 1 + Math.sin(t * PI2 * .16) * .09 * amt }; });

  /* ---------- تخفيف ---------- */
  var EZ = {
    lin: ['خطي', function (u) { return u; }],
    out: ['ناعم للآخر', function (u) { return 1 - Math.pow(1 - u, 3); }],
    in: ['ناعم من الأول', function (u) { return u * u * u; }],
    io: ['ناعم للاتنين', function (u) { return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }],
    back: ['ارتداد', function (u) { var c = 1.9; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }],
    bounce: ['تنطيط', function (u) {
      var n = 7.5625, d = 2.75;
      if (u < 1 / d) return n * u * u;
      if (u < 2 / d) { u -= 1.5 / d; return n * u * u + .75; }
      if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + .9375; }
      u -= 2.625 / d; return n * u * u + .984375;
    }],
    elastic: ['مطاطي', function (u) {
      if (u <= 0) return 0; if (u >= 1) return 1;
      var c = PI2 / 3;
      return Math.pow(2, -10 * u) * Math.sin((u * 10 - .75) * c) + 1;
    }]
  };
  function ez(k) { return (EZ[k] || EZ.out)[1]; }

  /* ---------- تجميع تحويل السلوكيات لكليب في لحظة ---------- */
  function bhXf(c, t, w, h) {
    var b = c && c.bh; if (!b) return null;
    var lt = t - c.start, dur = c.dur || 1, o = null;
    function add(r) {
      if (!r) return;
      if (!o) o = { a: 1, tx: 0, ty: 0, s: 1, sx: 1, sy: 1, rot: 0, blur: 0, clip: null, circ: null };
      if (r.a !== undefined) o.a *= r.a;
      if (r.tx) o.tx += r.tx;
      if (r.ty) o.ty += r.ty;
      if (r.s) o.s *= r.s;
      if (r.sx) o.sx *= r.sx;
      if (r.sy) o.sy *= r.sy;
      if (r.rot) o.rot += r.rot;
      if (r.blur) o.blur += r.blur;
      if (r.clip) o.clip = r.clip;
      if (r.circ !== undefined && r.circ !== null) o.circ = r.circ;
    }
    var i = b['in'], ou = b.out, l = b.loop, e;
    if (i && i.id && BH[i.id] && BH[i.id].io === 'io') {
      var d = Math.max(.05, num(i.dur, .6));
      if (lt < d) { e = ez(i.ease)(cl01(lt / d)); add(BH[i.id].f(e, num(i.amt, 1), w, h)); }
    }
    if (ou && ou.id && BH[ou.id] && BH[ou.id].io === 'io') {
      var d2 = Math.max(.05, num(ou.dur, .6)), rem = dur - lt;
      if (rem < d2) { e = ez(ou.ease)(cl01(rem / d2)); add(BH[ou.id].f(e, num(ou.amt, 1), w, h)); }
    }
    if (l && l.id && BH[l.id] && BH[l.id].io === 'loop') {
      add(BH[l.id].f(Math.max(0, lt) * num(l.speed, 1), num(l.amt, 1), w, h));
    }
    return o;
  }
  function bhMerge(o, r) {
    if (!r) return o;
    if (r.a !== undefined) o.a *= r.a;
    if (r.tx) o.tx += r.tx;
    if (r.ty) o.ty += r.ty;
    if (r.s) o.s *= r.s;
    if (r.sx) o.sx *= r.sx;
    if (r.sy) o.sy *= r.sy;
    if (r.rot) o.rot += r.rot;
    if (r.blur) o.blur += r.blur;
    if (r.clip) o.clip = r.clip;
    if (r.circ !== undefined && r.circ !== null) o.circ = r.circ;
    return o;
  }
  function hasBH(c) { var b = c && c.bh; return !!(b && ((b['in'] && b['in'].id) || (b.out && b.out.id) || (b.loop && b.loop.id))); }

  /* ================================================================
   * ٢) الحقن في محرك الرسم
   * ================================================================ */

  /* الموديولات التانية بتحط علامات على الدوال اللي بتلفّها (__a7، __am، __vm …)
     وبتلفّ تاني لو العلامة مش موجودة. بننقل العلامات للفائفنا عشان ما نفتحش
     حلقة لفّ لا نهائية، وبنعتبر الخطّاف خلص بعد أول تركيب (لأن اللفة بتفضل
     جوّه السلسلة حتى لو حد لفّ فوقها). */
  var DONE = { tr: false, mb: false };
  var DBG = { tr: 0, mb: 0, mbShift: 0 };
  function copyFlags(from, to) {
    try { for (var k in from) { if (typeof from[k] === 'function') continue; try { to[k] = from[k]; } catch (e) {} } } catch (e) {}
  }

  /* --- (أ) السلوكيات: تتجمع مع الانتقالات والأنيميشن القديم في trState --- */
  function hookTr() {
    if (DONE.tr) return true;
    if (typeof trState !== 'function') return false;
    var prev = trState;
    trState = function (c, t, w, h) {
      DBG.tr++;
      var o = prev.apply(this, arguments);
      if (!c || !c.bh) return o;
      var r = null;
      try { r = bhXf(c, t, w, h); } catch (e) { r = null; }
      return r ? bhMerge(o, r) : o;
    };
    copyFlags(prev, trState);
    trState.__gmm = 1;
    DONE.tr = true;
    return true;
  }

  /* --- (ب) كاميرا الكليب/المشروع: نفس قرار camclip بالظبط --- */
  function camKeysFor(c) {
    var s = state() || {};
    if (c && c.camK && c.camK.length) return c.camK;
    var mode = s.camMode || (((s.camK && s.camK.length) || (s.camK3 && s.camK3.length)) ? 'project' : 'clip');
    if (mode === 'project') return s.camK || [];
    return null;
  }

  /* --- (ج) موشن بلور الكاميرا: بنرسم الكليب كذا مرة بكاميرا مزحوزة شوية،
   *         بنفس وقت الفريم بالظبط (مفيش seek للفيديو) وشفافية مقسومة. --- */
  var camAt0 = null, camShift = null;
  /* طبقة بلور الكاميرا: الرسم المباشر على الكادر كان بيعتّم الصورة لأن كل لقطة
     بتترسم بشفافية صغيرة فوق الأسود (دقة اللون بتضيع مع كل تراكم). بنجمع
     اللقطات في طبقة لوحدها بالجمع (lighter) وبعدين نلزقها مرة واحدة. */
  var CBL = null;
  function hookCamShift() {
    if (!window.CAM || typeof CAM.at !== 'function' || CAM.at.__gmm) return false;
    var orig = CAM.at;
    camAt0 = orig;
    CAM.at = function (t, k) {
      var r = orig.apply(this, arguments);
      if (!r || !camShift) return r;
      return { t: r.t, x: r.x + camShift.x, y: r.y + camShift.y, z: r.z * (1 + camShift.z), rot: (r.rot || 0) + camShift.r };
    };
    CAM.at.__gmm = 1;
    return true;
  }
  function camBlurAmt(c) { return cl(num(c && c.p && c.p.cmb, 0), 0, 1); }
  function hookCamBlur() {
    if (DONE.mb) return true;
    if (typeof drawClipMB !== 'function') return false;
    var prev = drawClipMB;
    drawClipMB = function (ctx, c, t, w, h) {
      DBG.mb++;
      var amt = camBlurAmt(c);
      if (!amt) return prev.apply(this, arguments);
      var keys = camKeysFor(c);
      if (!keys || !keys.length || !camAt0) return prev.apply(this, arguments);
      var sh = .004 + amt * .05;
      var A, B, base;
      try { A = camAt0(t - sh, keys); B = camAt0(t + sh, keys); base = camAt0(t, keys); } catch (e) { return prev.apply(this, arguments); }
      if (!A || !B || !base) return prev.apply(this, arguments);
      var d = Math.hypot(B.x - A.x, B.y - A.y) + Math.abs(B.z - A.z) * w * .5 + Math.abs((B.rot || 0) - (A.rot || 0)) * w * .5;
      if (d < 1.2) return prev.apply(this, arguments);
      if (c.kf && c.kf.op) return prev.apply(this, arguments); /* شفافية بكيفريم: منقدرش نقسمها */
      var N = Math.round(cl(3 + amt * 9 + d / 18, 3, 14));
      var keep = c.p ? c.p.op : undefined, oldShift = camShift;
      var cv = ctx.canvas, W = cv ? (cv.width | 0) : 0, H = cv ? (cv.height | 0) : 0;
      if (!W || !H) return prev.apply(this, arguments);
      var M = null; try { M = ctx.getTransform(); } catch (e) { M = null; }
      if (!M) return prev.apply(this, arguments);
      if (!CBL) CBL = document.createElement('canvas');
      if (CBL.width !== W || CBL.height !== H) { CBL.width = W; CBL.height = H; }
      var g = CBL.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1; g.filter = 'none'; g.clearRect(0, 0, W, H);
      g.setTransform(M);
      try {
        /* ذيل الحركة الأول بلقطات خفيفة، والفريم الحالي كامل في الآخر —
           سطوع الصورة مضمون ومفيش تعتيم من التراكم. */
        for (var i = 0; i < N; i++) {
          if (c.p) c.p.op = (keep == null ? 1 : keep) / (i + 1);
          var u = i / (N - 1);
          var z = A.z + (B.z - A.z) * u;
          camShift = {
            x: (A.x + (B.x - A.x) * u) - base.x,
            y: (A.y + (B.y - A.y) * u) - base.y,
            z: base.z ? (z / base.z - 1) : 0,
            r: ((A.rot || 0) + ((B.rot || 0) - (A.rot || 0)) * u) - (base.rot || 0)
          };
          try { prev.call(this, g, c, t, w, h); } catch (e) {}
        }
      } finally {
        camShift = oldShift;
        if (c.p) { if (keep === undefined) delete c.p.op; else c.p.op = keep; }
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
      try { ctx.drawImage(CBL, 0, 0); } finally { ctx.restore(); }
    };
    copyFlags(prev, drawClipMB);
    drawClipMB.__gmmCB = 1;
    DONE.mb = true;
    return true;
  }

  /* --- (د) الإضاءة: بترسم بعد ما كل الطبقات تترسم (بعد كل المؤثرات) --- */
  var LTMAP = { screen: 'screen', lighter: 'lighter', overlay: 'overlay', 'soft-light': 'soft-light', multiply: 'multiply', add: 'lighter' };
  var LIGHT_TYPES = [['point', 'نقطة'], ['spot', 'بقعة'], ['dir', 'اتجاهي'], ['rim', 'حاشية'], ['area', 'مساحة']];
  var LIGHT_BLENDS = [['screen', 'شاشة'], ['lighter', 'جمع ضوء'], ['overlay', 'تراكب'], ['soft-light', 'ضوء ناعم'], ['multiply', 'تعتيم']];
  var LIGHT_PRESETS = {
    studio: { n: 'استوديو 3 مصادر', lights: [
      { type: 'point', x: .28, y: .24, r: .46, color: '#ffe6bd', int: .32, soft: .55, blend: 'screen' },
      { type: 'point', x: .76, y: .32, r: .4, color: '#bcd8ff', int: .22, soft: .6, blend: 'screen' },
      { type: 'rim', x: .5, y: .5, r: .8, color: '#ffffff', int: .14, soft: .4, blend: 'screen', angle: 20 }] },
    sun: { n: 'شمس', lights: [{ type: 'dir', x: .5, y: .5, r: 1, color: '#ffd39a', int: .5, soft: .7, blend: 'screen', angle: -35 }] },
    neon: { n: 'نيون', lights: [
      { type: 'point', x: .18, y: .7, r: .42, color: '#ff4fd8', int: .55, soft: .6, blend: 'screen' },
      { type: 'point', x: .82, y: .3, r: .42, color: '#3ff0ff', int: .55, soft: .6, blend: 'screen' }] },
    candle: { n: 'شمعة', lights: [{ type: 'point', x: .5, y: .62, r: .42, color: '#ff9a3c', int: .62, soft: .65, blend: 'screen', flick: .7 }] },
    stage: { n: 'بقعة مسرحية', lights: [{ type: 'spot', x: .5, y: .06, r: .95, color: '#ffffff', int: .62, soft: .35, blend: 'screen', angle: 90, cone: 22, fall: .45 }] },
    gloom: { n: 'تعتيم جانبي', lights: [{ type: 'dir', x: .5, y: .5, r: 1, color: '#000000', int: .55, soft: .9, blend: 'multiply', angle: 90 }] }
  };
  function lightDef(o) {
    return Object.assign({ on: true, type: 'point', x: .3, y: .3, r: .5, color: '#ffd9a0', int: .5, soft: .55, blend: 'screen', angle: 0, ratio: .55, flick: 0, kf: null,
     aw: .42, ah: .2, kfxy: null, cone: 24, fall: 0 }, o || {});
  }
  function lerpKeys(k, lt) {
    if (!k || !k.length) return null;
    var s = k.slice().sort(function (a, b) { return a[0] - b[0]; });
    if (lt <= s[0][0]) return s[0][1];
    var L = s[s.length - 1]; if (lt >= L[0]) return L[1];
    for (var i = 0; i < s.length - 1; i++) {
      if (lt >= s[i][0] && lt <= s[i + 1][0]) {
        var u = (lt - s[i][0]) / ((s[i + 1][0] - s[i][0]) || 1);
        return s[i][1] + (s[i + 1][1] - s[i][1]) * u;
      }
    }
    return L[1];
  }
  /* موضع عنصر على الكانفس في لحظة مطلقة: بياخد كيفريمات العنصر نفسه
     وتحويل الأب لو موجود، وبيرجّع x/y نسبة (0..1). */
  function clipCenterAt(c, t) {
    if (!c) return null;
    var P = c.p || {}, lt = num(t, 0) - num(c.start, 0);
    try { if (c.kf && typeof kfP === 'function') P = Object.assign({}, P, kfP(c, lt)); } catch (e) {}
    var x = num(P.x, .5), y = num(P.y, .5);
    try {
      if (c.parent && window.PARENT && PARENT.xf) { var pr = PARENT.xf(c, t); x += num(pr.tx, 0); y += num(pr.ty, 0); }
    } catch (e) {}
    return { x: cl(x, 0, 1), y: cl(y, 0, 1) };
  }
  /* العنصر المربوط بالمصدر، بس لو موجود فعلًا في اللحظة دي */
  function linkedClipAt(l, tAbs) {
    if (!l || !l.link) return null;
    var s = state() || {}, t = num(tAbs, 0);
    var c = (s.clips || []).find(function (x) { return String(x.id) === String(l.link); });
    if (!c) return null;
    if (t < num(c.start, 0) || t >= num(c.start, 0) + num(c.dur, 0)) return null;
    return c;
  }
  /* موضع المصدر مع الوقت: كيفريمات [وقت، x، y] بنفس إحساس كيفريم الشدة.
     من غير كيفريمات بيرجع x/y الثابتين. */
  function lightPos(l, lt, tAbs) {
    /* مربوط بعنصر؟ الضوء بيقعد على العنصر ويمشي معاه (كيفريماته وتحويلات أبوه) */
    var lc = linkedClipAt(l, num(tAbs, num(lt, 0)));
    if (lc) { var cp = clipCenterAt(lc, num(tAbs, num(lt, 0))); if (cp) return cp; }
    var k = l && l.kfxy;
    if (!k || !k.length) return { x: num(l && l.x, .5), y: num(l && l.y, .5) };
    var s = k.slice().sort(function (a, b) { return a[0] - b[0]; });
    if (lt <= s[0][0]) return { x: num(s[0][1], .5), y: num(s[0][2], .5) };
    var L = s[s.length - 1];
    if (lt >= L[0]) return { x: num(L[1], .5), y: num(L[2], .5) };
    for (var i = 0; i < s.length - 1; i++) {
      if (lt >= s[i][0] && lt <= s[i + 1][0]) {
        var u = (lt - s[i][0]) / ((s[i + 1][0] - s[i][0]) || 1);
        u = u * u * (3 - 2 * u);           /* ناعم زي smooth ease */
        return { x: num(s[i][1], .5) + (num(s[i + 1][1], .5) - num(s[i][1], .5)) * u,
                 y: num(s[i][2], .5) + (num(s[i + 1][2], .5) - num(s[i][2], .5)) * u };
      }
    }
    return { x: num(L[1], .5), y: num(L[2], .5) };
  }
  function lightInt(l, lt) {
    var v = lerpKeys(l.kf, lt);
    if (v == null) v = num(l.int, .7);
    if (l.flick) v *= 1 - Math.abs(Math.sin(lt * 13.3) * Math.sin(lt * 7.1)) * .55 * cl(l.flick, 0, 1);
    return cl(v, 0, 4);
  }
  function rgba(hex, a) {
    var h = String(hex || '#ffffff').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16) || 0, g = parseInt(h.slice(2, 4), 16) || 0, b = parseInt(h.slice(4, 6), 16) || 0;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + cl(a, 0, 1).toFixed(3) + ')';
  }
  /* منحنى الشدة حسب المسافة: u نسبة من المدى (٠ عند المصدر، ١ عند الحرف).
     fall = ٠ بيرجّع نفس شكل التدرّج القديم بالظبط (المشاريع المحفوظة ماتتغيّرش)،
     وfall = ١ بيقرّب من تلاشي تربيع المسافة: قلب قوي وبيروح بسرعة. */
  function lightCurve(fall, soft) {
    var k = cl(num(fall, 0), 0, 1), sf = cl(num(soft, .55), .02, 1);
    var mid = cl(.45 - sf * .35, .02, .95);
    return function (u) {
      u = cl(u, 0, 1);
      var base = u <= mid ? .75 + (.42 - .75) * (u / mid) : .42 * (1 - (u - mid) / (1 - mid));
      if (k <= .001) return cl(base, 0, 1);
      /* نفس قمة الشدة بالظبط لأي قيمة تلاشي — التلاشي بيغيّر شكل السقوط مش السطوع */
      var norm = cl(base / .75, 0, 1), inv = 1 / (1 + 9 * k * k * u * u);
      return cl(.75 * norm * ((1 - k) + k * inv), 0, 1);
    };
  }
  /* كانفاس مساعد للمخروط الناعم: البلور على نص المقاس وبعدين نكبّره —
     نفس الشكل بتكلفة أقل بـ٤ مرات تقريبًا. */
  var LMASK = null;
  function lightMask(w, h) {
    var mw = Math.max(2, Math.round(w / 2)), mh = Math.max(2, Math.round(h / 2));
    if (!LMASK || LMASK.width !== mw || LMASK.height !== mh) {
      LMASK = document.createElement('canvas'); LMASK.width = mw; LMASK.height = mh;
    }
    return LMASK;
  }
  /* تدرّج شعاعي مبني على منحنى الشدة بدل نقطتين ثابتتين */
  function curveGradient(ctx, color, inten, R, curve) {
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    for (var s = 0; s <= 10; s++) {
      var u = s / 10;
      g.addColorStop(u, rgba(color, inten * curve(u)));
    }
    return g;
  }
  function trackVisible(id) {
    var s = state() || {}; var tr = (s.tracks || []).find(function (t) { return String(t.id) === String(id); });
    if (!tr || tr.hid) return false;
    if ((s.tracks || []).some(function (x) { return x.solo; }) && !tr.solo) return false;
    return true;
  }
  function drawOneLight(ctx, l, lt, w, h, tAbs) {
    var inten = lightInt(l, lt);
    if (inten <= .002) return;
    var soft = cl(num(l.soft, .55), .02, 1);
    var R = Math.max(6, num(l.r, .5) * Math.max(w, h) * .95);
    var LP = lightPos(l, lt, tAbs), cx = LP.x * w, cy = LP.y * h;
    ctx.globalCompositeOperation = LTMAP[l.blend] || 'screen';
    var g;
    /* اتجاهي: مفيش موضع خالص. التدرّج بيتحسب من الزاوية بس وبيغطّي الكادر كله،
       فسحب المصدر أو تغيير x/y مابيغيّرش ولا بكسل — الزاوية هي كل التحكم. */
    if (l.type === 'dir') {
      var ad = num(l.angle, 0) * Math.PI / 180, dx = Math.cos(ad), dy = Math.sin(ad);
      var span = Math.abs(dx) * w + Math.abs(dy) * h;
      g = ctx.createLinearGradient(w / 2 - dx * span / 2, h / 2 - dy * span / 2, w / 2 + dx * span / 2, h / 2 + dy * span / 2);
      g.addColorStop(0, rgba(l.color, inten));
      g.addColorStop(cl(1 - soft, .02, .98), rgba(l.color, inten * .35));
      g.addColorStop(1, rgba(l.color, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      return;
    }
    if (l.type === 'rim') {
      var ar = num(l.angle, 0) * Math.PI / 180, rdx = Math.cos(ar), rdy = Math.sin(ar);
      g = ctx.createLinearGradient(cx - rdx * w * .9, cy - rdy * h * .9, cx + rdx * w * .9, cy + rdy * h * .9);
      g.addColorStop(0, rgba(l.color, 0));
      g.addColorStop(cl(.5 - soft * .35, 0, .95), rgba(l.color, inten));
      g.addColorStop(.5, rgba(l.color, inten));
      g.addColorStop(cl(.5 + soft * .35, .05, 1), rgba(l.color, 0));
      g.addColorStop(1, rgba(l.color, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      return;
    }
    /* بقعة: مخروط حقيقي من المصدر — زاوية انتشار + حواف ناعمة متدرّجة.
       بنرسم طبقات مخروط من الأوسع للأضيق وكل طبقة بتضيف جزء من الشدة،
       فالنتيجة قلب قوي وحرف بيدوب — مش دايرة ممدودة. */
    if (l.type === 'spot') {
      var cone = cl(num(l.cone, 24), 3, 85) * Math.PI / 180;
      var curve = lightCurve(l.fall, soft);
      /* الحرف الناعم = بلور على المخروط كله (نفس فكرة المساحة)، مش طبقات —
         الطبقات كانت بتسيّب درجات مسنّنة على الجناب. */
      var blurPx = soft * soft * R * Math.sin(cone) * .45;
      var rot = num(l.angle, 0) * Math.PI / 180;
      if (blurPx > 6) {
        /* حرف ناعم: ارسم على نص المقاس والبلور هناك، وبعدين كبّر */
        var mk = lightMask(w, h), mg = mk.getContext('2d');
        mg.setTransform(1, 0, 0, 1, 0, 0);
        mg.clearRect(0, 0, mk.width, mk.height);
        mg.save();
        mg.translate(cx / 2, cy / 2); mg.rotate(rot);
        try { mg.filter = 'blur(' + (blurPx / 2).toFixed(1) + 'px)'; } catch (e) {}
        mg.beginPath(); mg.moveTo(0, 0); mg.arc(0, 0, R / 2, -cone, cone); mg.closePath();
        mg.fillStyle = curveGradient(mg, l.color, inten, R / 2, curve);
        mg.fill();
        try { mg.filter = 'none'; } catch (e) {}
        mg.restore();
        ctx.drawImage(mk, 0, 0, w, h);
        return;
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -cone, cone); ctx.closePath();
      ctx.fillStyle = curveGradient(ctx, l.color, inten, R, curve);
      ctx.fill();
      ctx.restore();
      return;
    }
    /* مصدر مساحة: مستطيل حقيقي بحواف ناعمة متدرّجة (مش دايرة ممدودة) —
       جوه اللوحة الضوء شبه ثابت، والحواف بتذوب على مسافة النعومة. */
    if (l.type === 'area') {
      var aw = Math.max(6, num(l.aw, .42) * w), ah = Math.max(6, num(l.ah, .2) * h);
      var blur = Math.max(0, soft) * Math.max(aw, ah) * .35;
      var fallA = cl(num(l.fall, 0), 0, 1);
      /* بلور تقيل؟ المستطيل بيترسم على نص المقاس والبلور هناك — أرخص ~٤× */
      var half = blur > 12, ar = num(l.angle, 0) * Math.PI / 180, tg = ctx, sc2 = 1;
      if (half) {
        var am = lightMask(w, h); tg = am.getContext('2d'); sc2 = .5;
        tg.setTransform(1, 0, 0, 1, 0, 0); tg.clearRect(0, 0, am.width, am.height);
      }
      tg.save();
      tg.translate(cx * sc2, cy * sc2);
      tg.rotate(ar);
      try { tg.filter = 'blur(' + (blur * sc2).toFixed(1) + 'px)'; } catch (e) {}
      if (fallA > .001) {
        /* تلاشي في المساحة: مركز المستطيل أسخن والحواف أبرد —
           بس الحرف بيفضل شايل ٣٥٪ عشان شكل المستطيل مايذوبش. */
        var ac = lightCurve(fallA, .5), aR = Math.max(aw, ah) * .62;
        var ag2 = tg.createRadialGradient(0, 0, 0, 0, 0, aR * sc2);
        for (var s2 = 0; s2 <= 10; s2++) { var u2 = s2 / 10; ag2.addColorStop(u2, rgba(l.color, inten * .9 * (.35 + .65 * ac(u2)))); }
        tg.fillStyle = ag2;
      } else {
        var ag = tg.createLinearGradient(0, -ah * sc2 / 2, 0, ah * sc2 / 2);
        ag.addColorStop(0, rgba(l.color, inten * .55));
        ag.addColorStop(.5, rgba(l.color, inten * .85));
        ag.addColorStop(1, rgba(l.color, inten * .55));
        tg.fillStyle = ag;
      }
      var hw2 = aw * sc2, hh2 = ah * sc2;
      tg.beginPath();
      if (tg.roundRect) tg.roundRect(-hw2 / 2, -hh2 / 2, hw2, hh2, Math.min(hw2, hh2) * .18);
      else tg.rect(-hw2 / 2, -hh2 / 2, hw2, hh2);
      tg.fill();
      try { tg.filter = 'none'; } catch (e) {}
      tg.restore();
      if (half) ctx.drawImage(tg.canvas, 0, 0, w, h);
      return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    if (l.type === 'spot') { ctx.rotate(num(l.angle, 0) * Math.PI / 180); ctx.scale(1, cl(num(l.ratio, .55), .1, 1)); }
    g = curveGradient(ctx, l.color, inten, R, lightCurve(l.fall, soft));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, PI2); ctx.fill();
    if (l.type === 'point' && inten > .25) {
      /* قلب الضوء: لمعة صغيرة عشان المصدر يبان مصدر */
      var r2 = Math.max(4, R * .16);
      var g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, r2);
      g2.addColorStop(0, rgba('#ffffff', inten * .55));
      g2.addColorStop(1, rgba(l.color, 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, r2, 0, PI2); ctx.fill();
    }
    ctx.restore();
  }
  function drawLightsClip(ctx, clip, t, w, h, scale) {
    var L = clip && clip.p && clip.p.lights;
    if (!L || !L.length) return;
    var lt = t - clip.start;
    ctx.save();
    try {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      var dim = cl(num(clip.p.dim, 0), 0, 1);
      if (dim > 0) {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = dim * .65;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      for (var i = 0; i < L.length; i++) {
        var l = L[i];
        if (!l || l.on === false) continue;
        try { drawOneLight(ctx, l, lt, w, h, t); } catch (e) {}
      }
      ctx.globalCompositeOperation = 'source-over';
    } finally { ctx.restore(); }
  }
  var drawDepth = 0;
  function hookDraw() {
    if (typeof draw !== 'function' || draw.__gmm) return false;
    var prev = draw;
    draw = function (ctx, t, w, h, scale, opt) {
      drawDepth++;
      try { return prev.apply(this, arguments); }
      finally {
        drawDepth--;
        if (drawDepth === 0 && ctx && ctx.canvas) {
          try { lightsPass(ctx, t, w, h, scale || 1); } catch (e) {}
        }
      }
    };
    draw.__gmm = 1;
    return true;
  }
  function lightsPass(ctx, t, w, h, scale) {
    var s = state(); if (!s || !s.clips) return;
    for (var i = 0; i < s.clips.length; i++) {
      var c = s.clips[i];
      if (c.type !== 'fx' || c.kind !== 'lights') continue;
      if (!(t >= c.start && t < c.start + c.dur)) continue;
      if (!trackVisible(c.track)) continue;
      drawLightsClip(ctx, c, t, w, h, scale);
    }
  }
  /* لازم يتسجل في OVER عشان اسم الكليب يبان «إضاءة» في التايم لاين؛
     الرسم الحقيقي بيحصل في lightsPass (لأنه محتاج الكليب نفسه). */
  try { if (typeof OVER === 'object' && !OVER.lights) OVER.lights = ['إضاءة', function () {}]; } catch (e) {}

  /* ================================================================
   * ٣) معاينات حقيقية (كانفاس صغير بيرسم الكليب نفسه أو السلوك نفسه)
   * ================================================================ */
  var CSS = '\n' +
    '#insp .gmm-wrap{display:flex;flex-direction:column;gap:6px}\n' +
    '#insp .gmm-prevwrap{position:relative;border:1px solid var(--ln);border-radius:8px;overflow:hidden;background:#0a0c10}\n' +
    '#insp .gmm-prevwrap canvas{display:block;width:100%;height:auto}\n' +
    '#insp .gmm-tag{position:absolute;inset-inline-start:6px;bottom:4px;font-size:9.5px;color:#cfd6e6;background:#000000aa;border-radius:5px;padding:1px 5px;pointer-events:none}\n' +
    '#insp .gmm-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;max-height:214px;overflow:auto;padding:2px}\n' +
    '#insp .gmm-tile{border:1px solid var(--ln);border-radius:7px;overflow:hidden;background:#0e1016;cursor:pointer;padding:0;line-height:0}\n' +
    '#insp .gmm-tile canvas{display:block;width:100%;height:auto}\n' +
    '#insp .gmm-tile span{display:block;font-size:9.5px;line-height:1.5;padding:2px 3px;color:#c7cddb;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}\n' +
    '#insp .gmm-tile.on{border-color:var(--ac);box-shadow:inset 0 0 0 1px var(--ac)}\n' +
    '#insp .gmm-lrow{display:flex;gap:5px;align-items:center}\n' +
    '#insp .gmm-lrow>*{min-width:0}\n' +
    '#insp .gmm-note{font-size:10.5px;color:var(--mu);line-height:1.7;margin:4px 0 0}\n' +
    '#insp .gmm-chip{font-size:10.5px;padding:4px 7px;border-radius:7px;border:1px solid var(--ln);background:var(--p2);color:var(--tx);cursor:pointer;font-weight:700}\n' +
    '#insp .gmm-chip.on{border-color:var(--ac);color:var(--ac)}\n' +
    '#insp .gmm-light{border:1px solid var(--ln);border-radius:8px;padding:6px;margin-top:6px;background:#00000026}\n' +
    '#insp .gmm-light .gmm-hd{display:flex;align-items:center;gap:4px;margin-bottom:4px}\n' +
    '#insp .gmm-lbl{font-size:10px;color:var(--mu);display:block;margin:4px 0 1px}\n' +
    '#insp .gmm-sl{display:flex;align-items:center;gap:4px}\n' +
    '#insp .gmm-sl input[type=range]{flex:1;min-width:0}\n' +
    '#insp .gmm-sl b{font-size:9.5px;color:var(--ds-ok);min-width:26px;text-align:center}\n' +
    '#gmmHandles{pointer-events:none}\n' +
    '#gmmHandles.on{pointer-events:auto;cursor:grab}\n';
  function injectCss() {
    if (document.getElementById('gmmCss')) return;
    var s = document.createElement('style'); s.id = 'gmmCss'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function previewProxy(c) {
    if (!c) return c;
    try {
      if (c.type === 'media' && c.el && c.el.tagName === 'VIDEO') {
        var v = c.el, vw = v.videoWidth || 640, vh = v.videoHeight || 360;
        var W = Math.min(720, vw), H = Math.max(2, Math.round(W * vh / vw));
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        try { cv.getContext('2d').drawImage(v, 0, 0, W, H); } catch (e) {}
        var o = {}; for (var k in c) o[k] = c[k];
        o.el = cv; o.seq = null;
        return o;
      }
    } catch (e) {}
    return c;
  }
  function renderClipInto(canvas, c, tt) {
    if (!canvas || !c || typeof drawClip !== 'function') return;
    var g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#0a0c10'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
    for (var x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (var y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    var s = state() || {}, SW = s.w || 1920, SH = s.h || 1080;
    var k = Math.min(W / SW, H / SH);
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    g.translate((W - SW * k) / 2, (H - SH * k) / 2);
    g.scale(k, k);
    try { (typeof drawClipMB === 'function' ? drawClipMB : drawClip)(g, c, tt, SW, SH); } catch (e) {}
    g.restore();
  }

  /* ---------- لوب معاينة الكليب ---------- */
  var PV = { raf: 0, canvas: null, clip: null, t0: 0 };
  function stopPV() { if (PV.raf) { cancelAnimationFrame(PV.raf); PV.raf = 0; } }
  function startPV(canvas, c) {
    stopPV();
    PV.canvas = canvas; PV.clip = c; PV.t0 = performance.now();
    var pc = previewProxy(c), last = 0;
    function frame(now) {
      if (!canvas.isConnected) { stopPV(); return; }
      PV.raf = requestAnimationFrame(frame);
      if (!canvas.offsetParent || canvas.offsetWidth === 0) return;
      if (now - last < 33) return;
      last = now;
      var dur = Math.max(.4, c.dur || 1);
      var span = Math.min(dur, 3.2);
      var u = ((now - PV.t0) / 1000) % (span + .8);
      var lt = Math.min(span, u) * (dur / span);
      renderClipInto(canvas, pc, c.start + lt);
    }
    PV.raf = requestAnimationFrame(frame);
  }

  /* ---------- لوب معاينة بلاطات السلوكيات ---------- */
  var TL = { raf: 0, box: null, list: [] };
  function stopTiles() { if (TL.raf) { cancelAnimationFrame(TL.raf); TL.raf = 0; } }
  function roundRect(g, x, y, w, h, r) {
    if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; }
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function drawTile(cv, id, now) {
    var b = BH[id]; if (!b) return;
    var g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#101319'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    var r = {};
    try {
      if (b.io === 'loop') r = b.f(((now / 1000) % 4), 1, W, H) || {};
      else { var u = cl01(((now / 1000) % 1.9) / 1.25); r = b.f(ez('out')(u), 1, W, H) || {}; }
    } catch (e) { r = {}; }
    g.save();
    if (r.clip) { g.beginPath(); g.rect(r.clip[0], r.clip[1], r.clip[2], r.clip[3]); g.clip(); }
    if (r.circ != null && r.circ !== null) { g.beginPath(); g.arc(W / 2, H / 2, Math.max(1, Math.hypot(W, H) * r.circ), 0, PI2); g.clip(); }
    g.globalAlpha = cl01(r.a === undefined ? 1 : r.a);
    g.translate(W / 2 + (r.tx || 0), H / 2 + (r.ty || 0));
    g.rotate(r.rot || 0);
    g.scale((r.s || 1) * (r.sx || 1), (r.s || 1) * (r.sy || 1));
    if (r.blur) { try { g.filter = 'blur(' + Math.min(8, r.blur / 4) + 'px)'; } catch (e) {} }
    var w = W * .46, h = H * .52;
    roundRect(g, -w / 2, -h / 2, w, h, 4);
    g.fillStyle = '#e8edf7'; g.fill();
    g.fillStyle = '#2f6bff'; g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * .34);
    g.fillStyle = '#9aa4b8'; g.fillRect(-w / 2 + 3, h / 2 - h * .28, w - 6, h * .1);
    g.restore();
  }
  function startTiles(box, ids) {
    stopTiles();
    TL.box = box; TL.list = ids;
    function frame(now) {
      if (!box.isConnected) { stopTiles(); return; }
      TL.raf = requestAnimationFrame(frame);
      if (!box.offsetParent || box.offsetWidth === 0) return;
      var cvs = box.querySelectorAll('canvas[data-bid]');
      for (var i = 0; i < cvs.length; i++) { try { drawTile(cvs[i], cvs[i].dataset.bid, now); } catch (e) {} }
    }
    TL.raf = requestAnimationFrame(frame);
  }

  /* ================================================================
   * ٤) بطاقة الحركة (دخول / خروج / تكرار) + معاينات البلاطات
   * ================================================================ */
  var UI = { slot: 'in', light: 0 };
  function bhIds(slot) {
    var out = [];
    for (var k in BH) { if (slot === 'loop' ? BH[k].io === 'loop' : BH[k].io === 'io') out.push(k); }
    return out;
  }
  function slotOf(c) { return (c.bh || {})[UI.slot] || {}; }
  function applyBehavior(c, slot, id) {
    SNAP();
    c.bh = c.bh || {};
    var cur = c.bh[slot] || {};
    if (!id) delete c.bh[slot];
    else if (slot === 'loop') c.bh[slot] = { id: id, speed: num(cur.speed, 1), amt: num(cur.amt, 1) };
    else c.bh[slot] = { id: id, dur: num(cur.dur, .6), amt: num(cur.amt, 1), ease: cur.ease || (slot === 'out' ? 'in' : 'out') };
    REQ();
  }
  function slotCtlHtml(c) {
    var b = slotOf(c), ids = bhIds(UI.slot);
    var opts = '<option value="">بدون حركة</option>' + ids.map(function (k) {
      return '<option value="' + k + '"' + (b.id === k ? ' selected' : '') + '>' + BH[k].n + '</option>';
    }).join('');
    var s = '<div class="gmm-lrow"><select id="gmmSel" style="flex:1">' + opts + '</select><button class="gmm-chip" id="gmmClr" title="امسح الحركة">مسح</button></div>';
    if (UI.slot === 'loop') {
      s += '<label class="gmm-lbl">السرعة × <b id="gmmSpdV">' + num(b.speed, 1).toFixed(2) + '</b></label>' +
        '<input type="range" id="gmmSpd" min=".1" max="4" step=".05" value="' + num(b.speed, 1) + '">';
    } else {
      s += '<label class="gmm-lbl">المدة (ثانية) <b id="gmmDurV">' + num(b.dur, .6).toFixed(2) + '</b></label>' +
        '<input type="range" id="gmmDur" min=".1" max="3" step=".05" value="' + num(b.dur, .6) + '">';
    }
    s += '<label class="gmm-lbl">القوة <b id="gmmAmtV">' + Math.round(num(b.amt, 1) * 100) + '%</b></label>' +
      '<input type="range" id="gmmAmt" min="0" max="2" step=".05" value="' + num(b.amt, 1) + '">';
    if (UI.slot !== 'loop') {
      s += '<label class="gmm-lbl">التخفيف</label><select id="gmmEase">' + Object.keys(EZ).map(function (k) {
        var dflt = b.ease || (UI.slot === 'out' ? 'in' : 'out');
        return '<option value="' + k + '"' + (dflt === k ? ' selected' : '') + '>' + EZ[k][0] + '</option>';
      }).join('') + '</select>';
    }
    return s;
  }
  function tilesHtml(c) {
    var b = slotOf(c), ids = bhIds(UI.slot);
    return ids.map(function (k) {
      return '<button class="gmm-tile' + (b.id === k ? ' on' : '') + '" data-bid="' + k + '" title="' + BH[k].n + '">' +
        '<canvas data-bid="' + k + '" width="76" height="48"></canvas><span>' + BH[k].n + '</span></button>';
    }).join('');
  }
  function refreshSlot(el, c) {
    var ctl = el.querySelector('#gmmSlotCtl'), tiles = el.querySelector('#gmmTiles');
    if (!ctl || !tiles) return;
    ctl.innerHTML = slotCtlHtml(c);
    tiles.innerHTML = tilesHtml(c);
    var sel = ctl.querySelector('#gmmSel');
    if (sel) sel.onchange = function () { applyBehavior(c, UI.slot, sel.value); refreshSlot(el, c); };
    var clr = ctl.querySelector('#gmmClr');
    if (clr) clr.onclick = function () { applyBehavior(c, UI.slot, ''); refreshSlot(el, c); };
    function live(key, el2, fmt) {
      if (!el2) return;
      el2.oninput = function () {
        c.bh = c.bh || {};
        var o = c.bh[UI.slot];
        if (!o || !o.id) { o = c.bh[UI.slot] = { id: UI.slot === 'loop' ? 'float' : (UI.slot === 'out' ? 'fade' : 'fade'), dur: .6, amt: 1, speed: 1, ease: UI.slot === 'out' ? 'in' : 'out' }; }
        o[key] = +el2.value;
        var lab = ctl.querySelector(fmt === 'x' ? '#gmmSpdV' : fmt === 'd' ? '#gmmDurV' : '#gmmAmtV');
        if (lab) lab.textContent = fmt === 'p' ? Math.round(+el2.value * 100) + '%' : (+el2.value).toFixed(2);
        REQ();
      };
    }
    live('dur', ctl.querySelector('#gmmDur'), 'd');
    live('amt', ctl.querySelector('#gmmAmt'), 'p');
    live('speed', ctl.querySelector('#gmmSpd'), 'x');
    var ez2 = ctl.querySelector('#gmmEase');
    if (ez2) ez2.onchange = function () {
      c.bh = c.bh || {};
      var o = c.bh[UI.slot];
      if (o && o.id) { o.ease = ez2.value; REQ(); }
    };
    tiles.querySelectorAll('.gmm-tile').forEach(function (t) {
      t.onclick = function () {
        var id = t.dataset.bid;
        applyBehavior(c, UI.slot, id === (slotOf(c).id || '') ? '' : id);
        refreshSlot(el, c);
      };
    });
    startTiles(tiles, bhIds(UI.slot));
  }
  function behaviorCard(c) {
    var body = '<div class="gmm-wrap">' +
      '<div class="gmm-prevwrap"><canvas id="gmmPrev" width="480" height="270"></canvas><span class="gmm-tag">معاينة حقيقية للكليب بحركته</span></div>' +
      '<div class="ds-seg" id="gmmSlots">' +
      ['in:دخول', 'out:خروج', 'loop:تكرار'].map(function (s) {
        var p = s.split(':');
        return '<button data-slot="' + p[0] + '"' + (UI.slot === p[0] ? ' class="on"' : '') + '>' + p[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="gmm-tiles" id="gmmTiles"></div><div id="gmmSlotCtl"></div>' +
      '<p class="gmm-note">السلوكيات بتشتغل في المعاينة والتصدير بنفس الكود، وبتتجمع مع الانتقالات القديمة.</p></div>';
    return card({ id: 'gmmBehCard', ic: '◑', title: 'الحركة (سلوكيات)', badge: 'دخول · خروج · تكرار', body: body });
  }
  function wireBehavior(el, c) {
    var pv = el.querySelector('#gmmPrev');
    if (pv) startPV(pv, c);
    el.querySelectorAll('#gmmSlots button').forEach(function (b) {
      b.onclick = function () {
        UI.slot = b.dataset.slot;
        el.querySelectorAll('#gmmSlots button').forEach(function (x) { x.classList.toggle('on', x === b); });
        refreshSlot(el, c);
      };
    });
    refreshSlot(el, c);
  }

  /* ================================================================
   * ٥) الكاميرا 2D: كيفريمات على مؤشر الوقت + حركات جاهزة بمعاينة
   * ================================================================ */
  function camList(c) {
    var s = state() || {};
    if (c) return (c.camK || (c.camK = []));
    return (s.camK || (s.camK = []));
  }
  /* قراءة بس: أي مسار رسم أو عرض بيقرا الكيفريمات مش من حقه يكتب في المشروع.
     قبل كده camList هنا كانت بتعمل camK=[] أول ما الكاميرا تترسم، فالسجل يشوف
     «تعديل كاميرا» من غير أي دوسة من المستخدم. */
  function camKeys(c) {
    var s = state() || {};
    return (c ? c.camK : s.camK) || [];
  }
  function camAtNow(c) {
    var s = state() || {}, list = camKeys(c);
    var v = null;
    try { if (list.length && typeof CAM === 'object' && CAM.at) v = CAM.at(num(s.t, 0), list); } catch (e) { v = null; }
    if (!v) v = { x: (s.w || 1920) / 2, y: (s.h || 1080) / 2, z: 1, rot: 0 };
    return { x: num(v.x, (s.w || 1920) / 2), y: num(v.y, (s.h || 1080) / 2), z: num(v.z, 1), rot: num(v.rot, 0) };
  }
  function setCamVal(c, key, val) {
    SNAP();
    var s = state() || {}, list = camList(c), t = num(s.t, 0);
    if (!list.length) list.push({ t: 0, x: (s.w || 1920) / 2, y: (s.h || 1080) / 2, z: 1, rot: 0 });
    var cur = camAtNow(c), i = -1;
    for (var j = 0; j < list.length; j++) if (Math.abs(list[j].t - t) < .04) { i = j; break; }
    if (i >= 0) list[i][key] = val;
    else list.push({ t: +t.toFixed(3), x: cur.x, y: cur.y, z: cur.z, rot: cur.rot, [key]: val });
    list.sort(function (a, b) { return a.t - b.t; });
    if (c) s.camMode = 'clip';
    REQ();
  }
  var CAMP = [
    ['zin', 'زوم داخل', { z: 1 }, { z: 1.4 }],
    ['zout', 'زوم خارج', { z: 1.4 }, { z: 1 }],
    ['panR', 'بان يمين', { x: -.12 }, { x: .12 }],
    ['panL', 'بان شمال', { x: .12 }, { x: -.12 }],
    ['tilt', 'ميل لفوق', { y: .1 }, { y: -.1 }],
    ['rot', 'دوران', { rot: -.07 }, { rot: .07 }],
    ['ken', 'كين بيرنز', { z: 1.06, x: -.05, y: -.04 }, { z: 1.32, x: .06, y: .05 }],
    ['whip', 'بان سريع', { x: -.22 }, { x: .22 }]
  ];
  function camPresetKeys(c, p) {
    var s = state() || {}, w = s.w || 1920, h = s.h || 1080, cx = w / 2, cy = h / 2;
    var dur = Math.max(.6, Math.min(c ? (c.dur || 3) : (s.dur || 6), 6));
    var t0 = num(s.t, 0);
    function mk(o) { return { x: cx + num(o.x, 0) * w, y: cy + num(o.y, 0) * h, z: num(o.z, 1), rot: num(o.rot, 0) }; }
    var A = mk(p[2]), B = mk(p[3]);
    return [{ t: +t0.toFixed(3), x: A.x, y: A.y, z: A.z, rot: A.rot },
            { t: +(t0 + dur).toFixed(3), x: B.x, y: B.y, z: B.z, rot: B.rot }];
  }
  function applyCamPreset(c, p) {
    SNAP();
    var s = state() || {}, list = camList(c), kf = camPresetKeys(c, p);
    list.length = 0;
    kf.forEach(function (k) { list.push(k); });
    if (c) s.camMode = 'clip';
    REQ(); T('كاميرا: ' + p[1] + ' — اتعملت كيفريمات على التايم لاين');
  }
  function mockScene(g, W, H) {
    g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1;
    for (var x = 0; x <= W; x += W / 8) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (var y = 0; y <= H; y += H / 5) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    g.fillStyle = '#22304a'; g.fillRect(W * .12, H * .55, W * .3, H * .3);
    g.fillStyle = '#2f6bff'; g.fillRect(W * .55, H * .28, W * .3, H * .42);
    g.fillStyle = '#e8edf7'; g.fillRect(W * .18, H * .2, W * .26, H * .08);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.strokeRect(W * .06, H * .1, W * .88, H * .8);
  }
  function drawCamPrev(cv, keys, phase) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    var s = state() || {}, SW = s.w || 1920, SH = s.h || 1080;
    var k = Math.min(W / SW, H / SH);
    g.save();
    g.translate((W - SW * k) / 2, (H - SH * k) / 2);
    g.scale(k, k);
    g.beginPath(); g.rect(0, 0, SW, SH); g.clip();
    var cm = null;
    if (keys && keys.length) {
      var a = keys[0], b = keys[keys.length - 1];
      var t = a.t + (b.t - a.t) * phase;
      try { cm = CAM.at(t, keys); } catch (e) { cm = null; }
    }
    if (cm) {
      g.translate(SW / 2, SH / 2); g.scale(cm.z, cm.z); g.rotate(-(cm.rot || 0));
      g.translate(-cm.x, -cm.y);
    }
    mockScene(g, SW, SH);
    g.restore();
  }

  var CPV = { raf: 0 };
  function stopCamPrev() { if (CPV.raf) { cancelAnimationFrame(CPV.raf); CPV.raf = 0; } }
  function startCamPrev(cv, c) {
    stopCamPrev();
    var t0 = performance.now();
    function frame(now) {
      if (!cv.isConnected) { stopCamPrev(); return; }
      CPV.raf = requestAnimationFrame(frame);
      if (window.__GM_URG && window.__GM_URG()) return;   /* قراءة offsetParent بتجبر layout كل فريم */
      if (!cv.offsetParent || cv.offsetWidth === 0) return;
      var keys = camKeys(c);
      var ph = ((now - t0) / 2600) % 1;
      drawCamPrev(cv, keys, ph);
    }
    CPV.raf = requestAnimationFrame(frame);
  }
  function cameraCard(c) {
    /* الرسم بيقرا بس: camKeys مش بتنشئ مصفوفة. الكتابة (سلايدر/+ كيفريم/حذف/مسح)
       لسه بتروح لـcamList اللي بتنشئها وقت التعديل الفعلي. قبل كده مجرد رسم الكارت
       كان بيحط camK:[] على الكليب، فالسجل يشوف «تعديل كاميرا» من غير أي دوسة. */
    var cm = camAtNow(c), list = camKeys(c), s = state() || {};
    var W = s.w || 1920, H = s.h || 1080;
    var body = '<div class="gmm-prevwrap"><canvas id="gmmCamPrev" width="420" height="236"></canvas><span class="gmm-tag">معاينة حركة الكاميرا</span></div>' +
      '<label class="gmm-lbl">تحريك أفقي <b id="gvX">' + Math.round(cm.x) + '</b></label>' +
      '<input type="range" id="gmmCX" min="0" max="' + W + '" step="1" value="' + Math.round(cm.x) + '">' +
      '<label class="gmm-lbl">تحريك رأسي <b id="gvY">' + Math.round(cm.y) + '</b></label>' +
      '<input type="range" id="gmmCY" min="0" max="' + H + '" step="1" value="' + Math.round(cm.y) + '">' +
      '<label class="gmm-lbl">زوم <b id="gvZ">' + cm.z.toFixed(2) + '×</b></label>' +
      '<input type="range" id="gmmCZ" min="0.2" max="4" step="0.01" value="' + cm.z + '">' +
      '<label class="gmm-lbl">دوران <b id="gvR">' + Math.round(cm.rot * 180 / Math.PI) + '°</b></label>' +
      '<input type="range" id="gmmCR" min="-0.6" max="0.6" step="0.005" value="' + cm.rot + '">' +
      '<div class="gmm-lrow" style="margin-top:6px"><button class="gmm-chip" id="gmmCK">+ كيفريم</button>' +
      '<button class="gmm-chip" id="gmmCD">حذف كيفريم</button><button class="gmm-chip" id="gmmCX2">مسح الكل</button></div>' +
      '<div class="gmm-lrow" style="margin-top:4px"><button class="gmm-chip" id="gmmCProj">طبّق على المشروع</button>' +
      '<button class="gmm-chip" id="gmmCClip">كاميرا للكليب</button></div>' +
      '<label class="gmm-lbl">حركات جاهزة (مرّر على أي واحدة تشوفها في المعاينة فوق)</label>' +
      '<div class="gmm-tiles" style="grid-template-columns:repeat(2,1fr);max-height:none">' +
      CAMP.map(function (p, i) {
        return '<button class="gmm-tile" data-cam="' + i + '"><span style="padding:5px 3px;font-size:10px">' + p[1] + '</span></button>';
      }).join('') + '</div>' +
      '<p class="gmm-note">' + (c ? (list.length ? list.length + ' كيفريم على الكليب ده — الكاميرا بتتحرك بينهم.' : 'مفيش كيفريمات: أول ما تحرك سلايدر بيتضاف كيفريم عند مؤشر الوقت.')
        : 'مفيش كليب محدد — التعديل هنا بيروح لكاميرا المشروع كله.') + '</p>';
    return card({ id: 'gmmCamCard', ic: '▣', title: 'الكاميرا 2D', badge: (list.length || 0) + ' كيفريم', body: body });
  }
  function wireCamera(el, c) {
    var cv = el.querySelector('#gmmCamPrev');
    if (cv) startCamPrev(cv, c);
    var s = state() || {};
    function sl(id, key, lab, fmt) {
      var i = el.querySelector(id); if (!i) return;
      i.oninput = function () {
        var v = +i.value;
        setCamVal(c, key, v);
        var b = el.querySelector(lab);
        if (b) b.textContent = fmt === 'deg' ? Math.round(v * 180 / Math.PI) + '°' : fmt === 'z' ? v.toFixed(2) + '×' : Math.round(v);
      };
    }
    sl('#gmmCX', 'x', '#gvX', 'px');
    sl('#gmmCY', 'y', '#gvY', 'px');
    sl('#gmmCZ', 'z', '#gvZ', 'z');
    sl('#gmmCR', 'rot', '#gvR', 'deg');
    var k = el.querySelector('#gmmCK');
    if (k) k.onclick = function () {
      SNAP();
      var list = camList(c), cm = camAtNow(c), t = num(s.t, 0), i = -1;
      for (var j = 0; j < list.length; j++) if (Math.abs(list[j].t - t) < .04) { i = j; break; }
      var o = { t: +t.toFixed(3), x: cm.x, y: cm.y, z: cm.z, rot: cm.rot };
      if (i >= 0) list[i] = o; else list.push(o);
      list.sort(function (a, b) { return a.t - b.t; });
      if (c) s.camMode = 'clip';
      REQ(); INSP(); T('كيفريم كاميرا عند ' + t.toFixed(2) + ' ثانية');
    };
    var d = el.querySelector('#gmmCD');
    if (d) d.onclick = function () {
      var list = camList(c), t = num(s.t, 0), bi = -1, bd = 9;
      for (var j = 0; j < list.length; j++) { var dd = Math.abs(list[j].t - t); if (dd < bd) { bd = dd; bi = j; } }
      if (bi < 0 || bd > .35) { T('مفيش كيفريم قريب من المؤشر'); return; }
      SNAP(); list.splice(bi, 1); REQ(); INSP(); T('اتشال الكيفريم');
    };
    var x2 = el.querySelector('#gmmCX2');
    if (x2) x2.onclick = function () { SNAP(); camList(c).length = 0; REQ(); INSP(); T('مسحت كيفريمات الكاميرا'); };
    var pj = el.querySelector('#gmmCProj');
    if (pj) pj.onclick = function () {
      if (!c) { T('اختار كليب الأول'); return; }
      SNAP(); s.camK = (c.camK || []).map(function (k2) { return Object.assign({}, k2); });
      s.camMode = 'project'; REQ(); INSP(); T('الكاميرا بقت للمشروع كله');
    };
    var cl2 = el.querySelector('#gmmCClip');
    if (cl2) cl2.onclick = function () { s.camMode = 'clip'; REQ(); INSP(); T('الكاميرا بقت للكليب المحدد'); };
    el.querySelectorAll('[data-cam]').forEach(function (b) {
      var p = CAMP[+b.dataset.cam];
      b.onmouseenter = function () {
        if (!cv) return;
        stopCamPrev();
        var keys = camPresetKeys(c, p), t0 = performance.now();
        (function loop(now) {
          if (!cv.isConnected) return;
          CPV.raf = requestAnimationFrame(loop);
          drawCamPrev(cv, keys, ((now - t0) / 2200) % 1);
        })(performance.now());
      };
      b.onmouseleave = function () { startCamPrev(cv, c); };
      b.onclick = function () { applyCamPreset(c, p); INSP(); };
    });
  }

  /* ================================================================
   * ٦) كاميرا 3D كخيار
   * ================================================================ */
  function card3d(c) {
    var on = !!(c && c.cam3 && c.cam3.on);
    var body = '<div class="gmm-lrow"><button class="gmm-chip' + (on ? ' on' : '') + '" id="gmm3dOn">' + (on ? 'الكاميرا 3D شغالة' : 'تشغيل كاميرا 3D') + '</button>' +
      '<button class="gmm-chip" id="gmm3dOff">إطفاء</button></div>' +
      '<div class="gmm-tiles" style="grid-template-columns:repeat(2,1fr);max-height:none;margin-top:5px">' +
      '<button class="gmm-chip" data-c3="orbit">مدار 360°</button>' +
      '<button class="gmm-chip" data-c3="push">دفع للداخل</button>' +
      '<button class="gmm-chip" data-c3="rise">طلوع</button>' +
      '<button class="gmm-chip" data-c3="par">بارالاكس</button></div>' +
      '<p class="gmm-note">الكاميرا 3D بتلف حوالين الطبقات اللي عليها عمق (z3). تشغيلها بيعلّم الطبقات المرئية 3D بعمق 0 عشان تشوف الأثر فورًا.</p>';
    return card({ id: 'gmm3dCard', ic: '⬢', title: 'كاميرا 3D (خيار)', badge: on ? 'شغالة' : 'مقفولة', body: body });
  }
  function webglOK() {
    try { var cv = document.createElement('canvas'); return !!(cv.getContext('webgl') || cv.getContext('experimental-webgl')); } catch (e) { return false; }
  }
  function wire3d(el, c) {
    if (!c || typeof CAM3 !== 'object') return;
    function base() { try { return CAM3.def(); } catch (e) { return { on: true, az: 0, el: 0, d: 5, roll: 0, fov: 50, tx: 0, ty: 0, tz: 0 }; } }
    function enable() {
      /* من غير WebGL مفيش إسقاط 3D — بنقولها للمستخدم بالعربي بدل ما يشغّل
         الكاميرا ويلاقي الصورة زي ما هي. الكاميرا المسطحة بتفضل شغالة عادي. */
      if (!webglOK()) { T('كاميرا 3D محتاجة كارت شاشة (WebGL) على المتصفح ده — الكاميرا المسطحة شغالة عادي'); return false; }
      SNAP();
      c.p = c.p || {};
      if (c.p.d3 === undefined) c.p.d3 = 1;
      c.cam3 = Object.assign(base(), c.cam3 || {}, { on: true });
      try { CAM3.ensure3D && CAM3.ensure3D(true); } catch (e) {}
      REQ(); INSP(); T('كاميرا 3D شغالة على الكليب ده');
    }
    var b = el.querySelector('#gmm3dOn'); if (b) b.onclick = enable;
    var o = el.querySelector('#gmm3dOff');
    if (o) o.onclick = function () { if (c.cam3) c.cam3.on = false; REQ(); INSP(); T('كاميرا 3D اتقفلت'); };
    el.querySelectorAll('[data-c3]').forEach(function (b2) {
      b2.onclick = function () {
        if (enable() === false) return;
        var s = state() || {}, dur = Math.max(1, c.dur || 3), t0 = num(s.t, 0), v0 = Object.assign(base(), c.cam3 || {});
        var a = Object.assign({}, v0), z = Object.assign({}, v0);
        if (b2.dataset.c3 === 'orbit') { a.az = 0; z.az = 360; }
        else if (b2.dataset.c3 === 'push') { a.d = 6.5; z.d = 2.6; }
        else if (b2.dataset.c3 === 'rise') { a.el = -22; z.el = 18; }
        else { a.az = -28; z.az = 28; a.el = -6; z.el = 10; }
        c.camK3 = [{ t: +t0.toFixed(3), v: a, e: 'ease' }, { t: +(t0 + dur).toFixed(3), v: z, e: 'ease' }];
        REQ(); INSP(); T('حركة 3D: ' + b2.textContent);
      };
    });
  }

  /* ================================================================
   * ٧) موشن بلور (العنصر + الكاميرا)
   * ================================================================ */
  function mbCard(c) {
    var mb = num(c && c.p && c.p.mb, 0), cb = num(c && c.p && c.p.cmb, 0);
    var body = '<label class="gmm-lbl">بلور حركة العنصر <b id="gvMB">' + mb.toFixed(2) + '</b></label>' +
      '<input type="range" id="gmmMB" min="0" max="6" step="0.1" value="' + mb + '">' +
      '<div class="gmm-tiles" style="grid-template-columns:repeat(4,1fr);max-height:none;margin-top:4px">' +
      '<button class="gmm-chip" data-mb="0">مقفول</button><button class="gmm-chip" data-mb="1.2">خفيف</button>' +
      '<button class="gmm-chip" data-mb="2.6">متوسط</button><button class="gmm-chip" data-mb="4.4">قوي</button></div>' +
      '<label class="gmm-lbl" style="margin-top:8px">بلور حركة الكاميرا <b id="gvCB">' + Math.round(cb * 100) + '%</b></label>' +
      '<input type="range" id="gmmCB" min="0" max="1" step="0.02" value="' + cb + '">' +
      '<div class="gmm-tiles" style="grid-template-columns:repeat(4,1fr);max-height:none;margin-top:4px">' +
      '<button class="gmm-chip" data-cb="0">مقفول</button><button class="gmm-chip" data-cb=".3">خفيف</button>' +
      '<button class="gmm-chip" data-cb=".6">متوسط</button><button class="gmm-chip" data-cb="1">قوي</button></div>' +
      '<p class="gmm-note">بلور العنصر بيتحسب من سرعة العنصر نفسه (حركة/كيفريمز/انتقال). بلور الكاميرا بيتحسب من سرعة الكاميرا: بيعيد رسم الكليب بكاميرا مزحوزة على مسار الحركة — بيبان في التصدير كمان.</p>';
    return card({ id: 'gmmMBCard', ic: '≋', title: 'موشن بلور', badge: mb || cb ? 'شغال' : 'مقفول', body: body });
  }
  function wireMB(el, c) {
    var i = el.querySelector('#gmmMB');
    if (i) i.oninput = function () {
      c.p = c.p || {}; c.p.mb = +i.value;
      var b = el.querySelector('#gvMB'); if (b) b.textContent = (+i.value).toFixed(2);
      REQ();
    };
    var j = el.querySelector('#gmmCB');
    if (j) j.oninput = function () {
      c.p = c.p || {}; c.p.cmb = +j.value;
      var b = el.querySelector('#gvCB'); if (b) b.textContent = Math.round(+j.value * 100) + '%';
      REQ();
    };
    el.querySelectorAll('[data-mb]').forEach(function (b) {
      b.onclick = function () { SNAP(); c.p = c.p || {}; c.p.mb = +b.dataset.mb; REQ(); INSP(); };
    });
    el.querySelectorAll('[data-cb]').forEach(function (b) {
      b.onclick = function () { SNAP(); c.p = c.p || {}; c.p.cmb = +b.dataset.cb; REQ(); INSP(); };
    });
  }

  /* ================================================================
   * ٨) الإضاءة: كليب «إضاءة» على التايم لاين + محرر + مقابض على الكانفس
   * ================================================================ */
  var HEDIT = false, HOV = null, HDOWN = -1;
  function rigClip() {
    var s = state() || {};
    return (s.clips || []).filter(function (c) { return c.type === 'fx' && c.kind === 'lights'; })[0] || null;
  }
  function fxTrackId() {
    var s = state() || {};
    var t = (s.tracks || []).filter(function (x) { return x.k === 'fx' && !x.hid; })[0] || (s.tracks || [])[0];
    return t ? t.id : undefined;
  }
  function newRig() {
    var s = state() || {};
    var lights = LIGHT_PRESETS.studio.lights.map(function (o) { return lightDef(o); });
    var clip = { type: 'fx', kind: 'lights', name: 'إضاءة', start: 0, dur: Math.max(2, Math.round(s.dur || 6)), p: { lights: lights, dim: 0 } };
    var tid = fxTrackId(); if (tid != null) clip.track = tid;
    try { SNAP(); addClip(clip, true); } catch (e) { return null; }
    BTL(); REQ(); INSP();
    return clip;
  }
  function sliderRow(rig, l, key, label, min, max, step, fmt) {
    var v = num(l[key], 0);
    return '<label class="gmm-lbl">' + label + ' <b id="gvL_' + key + '">' + (fmt === 'p' ? Math.round(v * 100) + '%' : fmt === 'd' ? Math.round(v) + '°' : (+v).toFixed(2)) + '</b></label>' +
      '<input type="range" data-lk="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '">';
  }
  function lightListHtml(rig) {
    var L = rig.p.lights || [];
    if (!L.length) return '<p class="gmm-note">مفيش مصادر ضوء — دوس «+ مصدر ضوء».</p>';
    if (UI.light >= L.length) UI.light = 0;
    if (UI.light < 0) UI.light = 0;
    var rows = L.map(function (l, i) {
      var tn = (LIGHT_TYPES.filter(function (t) { return t[0] === l.type; })[0] || ['', 'نقطة'])[1];
      return '<button class="gmm-chip' + (i === UI.light ? ' on' : '') + '" data-li="' + i + '" style="display:flex;align-items:center;gap:5px;width:100%;margin-top:3px">' +
        '<span style="width:10px;height:10px;border-radius:3px;background:' + (l.color || '#fff') + ';border:1px solid #0007;flex:none"></span>' +
        '<span style="flex:1;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (i + 1) + ' — ' + tn + '</span>' +
        '<span data-lon="' + i + '" title="تشغيل/إطفاء" style="color:' + (l.on === false ? '#777' : '#4ade80') + '">' + (l.on === false ? '○' : '●') + '</span>' +
        '<span data-ldel="' + i + '" title="حذف" style="color:#ff8a8a">✕</span></button>';
    }).join('');
    var l = L[UI.light] || L[0], ed = '';
    if (l) {
      var hasAngle = (l.type === 'dir' || l.type === 'rim' || l.type === 'spot');
      var isArea = l.type === 'area';
      var isSpot = l.type === 'spot';
      var hasPos = l.type !== 'dir';
      var hasFall = (l.type === 'point' || l.type === 'spot' || l.type === 'area');
      var hasReach = (l.type === 'point' || l.type === 'spot');
      var nKf = (l.kfxy && l.kfxy.length) || 0;
      ed = '<div class="gmm-light"><div class="gmm-hd"><b style="font-size:11px">المصدر ' + (UI.light + 1) + '</b><span style="flex:1"></span>' +
        '<input type="color" id="gmmLCol" value="' + (l.color || '#ffffff') + '" style="width:36px;height:22px;padding:0;border:0;background:none">' +
        '<label class="gmm-chk" style="font-size:10px;display:flex;gap:3px;align-items:center"><input type="checkbox" id="gmmLOn" ' + (l.on === false ? '' : 'checked') + '> شغال</label></div>' +
        '<label class="gmm-lbl">النوع</label><select id="gmmLType">' + LIGHT_TYPES.map(function (t) {
          return '<option value="' + t[0] + '"' + (l.type === t[0] ? ' selected' : '') + '>' + t[1] + '</option>';
        }).join('') + '</select>' +
        '<label class="gmm-lbl">مربوط بعنصر</label><select id="gmmLLink">' +
        '<option value="">بدون ربط — موضع ثابت</option>' +
        ((state() || {}).clips || []).filter(function (c) { return c.type !== 'audio' && !(c.type === 'fx' && c.kind === 'lights'); })
          .map(function (c) {
            var nm = String((typeof label === 'function' ? label(c) : c.type) || c.type).replace(/[<>&"]/g, '');
            return '<option value="' + c.id + '"' + (String(l.link) === String(c.id) ? ' selected' : '') + '>' + nm + '</option>';
          }).join('') + '</select>' +
        sliderRow(rig, l, 'int', 'الشدة', 0, 2, .01) +
        (isArea
          ? sliderRow(rig, l, 'aw', 'عرض المساحة', .05, 1.5, .01, 'p') + sliderRow(rig, l, 'ah', 'ارتفاع المساحة', .03, 1.5, .01, 'p')
          : hasReach ? sliderRow(rig, l, 'r', isSpot ? 'المدى' : 'القطر', .05, 1.6, .01) : '') +
        (isSpot ? sliderRow(rig, l, 'cone', 'زاوية المخروط', 3, 85, 1, 'd') : '') +
        sliderRow(rig, l, 'soft', 'النعومة', .02, 1, .01) +
        (hasFall ? sliderRow(rig, l, 'fall', 'التلاشي مع المسافة', 0, 1, .01) : '') +
        ((hasAngle || isArea) ? sliderRow(rig, l, 'angle', 'الزاوية', -180, 180, 1, 'd') : '') +
        sliderRow(rig, l, 'flick', 'الوميض', 0, 1, .01) +
        '<label class="gmm-lbl">الدمج</label><select id="gmmLBlend">' + LIGHT_BLENDS.map(function (b) {
          return '<option value="' + b[0] + '"' + ((l.blend || 'screen') === b[0] ? ' selected' : '') + '>' + b[1] + '</option>';
        }).join('') + '</select>' +
        (hasPos
          ? ('<div class="gmm-lrow" style="margin-top:6px;gap:4px">' +
             '<button class="gmm-chip" id="gmmKfPos" style="flex:1" title="يسجّل موضع المصدر في اللحظة الحالية">◆ كيفريم موضع</button>' +
             '<button class="gmm-chip" id="gmmKfClr" title="امسح كيفريمات الموضع">مسح</button></div>' +
             '<p class="gmm-note">' + (l.link
               ? ('المصدر مربوط بعنصر — بيقعد على العنصر ويمشي معاه، والكيفريمات هنا مش مستخدمة')
               : (nKf ? ('كيفريمات الموضع: ' + nKf + ' — المصدر بيتحرك بينهم') : 'الموضع ثابت — سجّل كيفريمين والمصدر يعدّي بينهم')) + '</p>')
          : '<p class="gmm-note">المصدر الاتجاهي مالوش موضع — الضوء بيمشي على الكادر كله في اتجاه واحد، والزاوية لوحدها هي اللي بتغيّر النتيجة. الفرق عن «مساحة» إن المساحة مستطيل محدود بحواف ناعمة بتضوي حتة معيّنة بس.</p>') +
        '</div>';
    }
    return rows + ed;
  }
  function lightingCard(c) {
    var rig = (c && c.type === 'fx' && c.kind === 'lights') ? c : rigClip();
    var body;
    if (!rig) {
      body = '<div class="gmm-lrow"><button class="gmm-chip on" id="gmmAddRig">أضف إضاءة على الكانفس</button></div>' +
        '<p class="gmm-note">بيتعمل كليب «إضاءة» على التايم لاين جواه مصادر الضوء — بيتحفظ مع المشروع وبيتصدّر مع الفيديو، وبيتحرك مع الوقت.</p>' +
        '<label class="gmm-lbl">إضاءات جاهزة (بتعمل الكليب بمصادرها)</label>' +
        '<div class="gmm-tiles" style="grid-template-columns:repeat(2,1fr);max-height:none">' +
        Object.keys(LIGHT_PRESETS).map(function (k) {
          return '<button class="gmm-chip" data-lp="' + k + '">' + LIGHT_PRESETS[k].n + '</button>';
        }).join('') + '</div>';
    } else {
      var L = (rig.p && rig.p.lights) || [];
      body = '<div class="gmm-prevwrap"><canvas id="gmmLightPrev" width="420" height="236"></canvas><span class="gmm-tag">معاينة الإضاءة</span></div>' +
        '<div class="gmm-lrow" style="margin-top:5px"><label class="gmm-chk" style="font-size:10.5px;display:flex;gap:4px;align-items:center"><input type="checkbox" id="gmmHEdit"' + (HEDIT ? ' checked' : '') + '> تحرير على الكانفس</label>' +
        '<span style="flex:1"></span><b style="font-size:10px;color:var(--mu)">' + L.length + ' مصدر</b></div>' +
        '<label class="gmm-lbl">تعتيم عام <b id="gvDim">' + Math.round(num(rig.p.dim, 0) * 100) + '%</b></label>' +
        '<input type="range" id="gmmDim" min="0" max="1" step=".02" value="' + num(rig.p.dim, 0) + '">' +
        '<div id="gmmLightList">' + lightListHtml(rig) + '</div>' +
        '<div class="gmm-lrow" style="margin-top:6px"><button class="gmm-chip on" id="gmmAddL">+ مصدر ضوء</button>' +
        '<button class="gmm-chip" id="gmmAddRig">كليب إضاءة تاني</button></div>' +
        '<label class="gmm-lbl">إضاءات جاهزة (بتستبدل مصادر الكليب)</label>' +
        '<div class="gmm-tiles" style="grid-template-columns:repeat(2,1fr);max-height:none">' +
        Object.keys(LIGHT_PRESETS).map(function (k) {
          return '<button class="gmm-chip" data-lp="' + k + '">' + LIGHT_PRESETS[k].n + '</button>';
        }).join('') + '</div>';
    }
    return card({ id: 'gmmLightCard', ic: '☀', title: 'إضاءة متعددة المصادر', badge: rig ? ((rig.p.lights || []).length + ' مصدر') : 'مقفولة', body: body });
  }
  function drawLightPrev(cv, rig, tt) {
    var g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    mockScene(g, W, H);
    if (rig) { try { drawLightsClip(g, rig, tt, W, H, 1); } catch (e) {} }
  }
  function wireLighting(el, c) {
    var rig = (c && c.type === 'fx' && c.kind === 'lights') ? c : rigClip();
    var addRig = el.querySelector('#gmmAddRig');
    if (addRig) addRig.onclick = function () { newRig(); };
    /* البريستات بتشتغل حتى لو مفيش كليب إضاءة بعد: بتنشئه وتطبّق مصادرها في نفس الخطوة،
       فالفعلة الواحدة تفضل خطوة واحدة في السجل. */
    el.querySelectorAll('[data-lp]').forEach(function (b) {
      b.onclick = function () {
        SNAP();
        var p = LIGHT_PRESETS[b.dataset.lp]; if (!p) return;
        var rig2 = rigClip() || newRig();
        if (!rig2) return;
        rig2.p = rig2.p || {};
        rig2.p.lights = p.lights.map(function (o) { return lightDef(o); });
        UI.light = 0; REQ(); INSP(); T('إضاءة: ' + p.n);
      };
    });
    if (!rig) return;
    var cv = el.querySelector('#gmmLightPrev');
    if (cv) {
      var t0 = performance.now();
      (function loop(now) {
        if (!cv.isConnected) return;
        requestAnimationFrame(loop);
        if (!cv.offsetParent || cv.offsetWidth === 0) return;
        drawLightPrev(cv, rig, num((state() || {}).t, 0) + ((now - t0) / 1000) % 6);
      })(performance.now());
    }
    var he = el.querySelector('#gmmHEdit');
    if (he) he.onchange = function () { HEDIT = he.checked; T(HEDIT ? 'اسحب دوائر الضوء على الكانفس' : 'تحرير الإضاءة على الكانفس اتقفل'); };
    var dim = el.querySelector('#gmmDim');
    if (dim) dim.oninput = function () {
      rig.p = rig.p || {}; rig.p.dim = +dim.value;
      var b = el.querySelector('#gvDim'); if (b) b.textContent = Math.round(+dim.value * 100) + '%';
      REQ();
    };
    var addL = el.querySelector('#gmmAddL');
    if (addL) addL.onclick = function () {
      SNAP(); rig.p = rig.p || {}; rig.p.lights = rig.p.lights || [];
      rig.p.lights.push(lightDef({ x: .5, y: .4, color: '#ffffff' }));
      UI.light = rig.p.lights.length - 1; REQ(); INSP();
    };
    var list = el.querySelector('#gmmLightList');
    function rebuild() { if (!list) return; list.innerHTML = lightListHtml(rig); wireList(); }
    function wireList() {
      if (!list) return;
      list.querySelectorAll('[data-li]').forEach(function (b) {
        b.onclick = function (ev) {
          var del = ev.target.closest && ev.target.closest('[data-ldel]');
          var on = ev.target.closest && ev.target.closest('[data-lon]');
          var i = +b.dataset.li, L = rig.p.lights || [];
          if (del) { SNAP(); L.splice(i, 1); UI.light = Math.max(0, UI.light - (i <= UI.light ? 1 : 0)); REQ(); rebuild(); return; }
          if (on) { SNAP(); if (L[i]) L[i].on = (L[i].on === false); REQ(); rebuild(); return; }
          UI.light = i; rebuild();
        };
      });
      var l = (rig.p.lights || [])[UI.light];
      if (!l) return;
      var col = list.querySelector('#gmmLCol');
      if (col) col.oninput = function () { l.color = col.value; REQ(); };
      var on = list.querySelector('#gmmLOn');
      if (on) on.onchange = function () { l.on = on.checked; REQ(); };
      var ty = list.querySelector('#gmmLType');
      if (ty) ty.onchange = function () { l.type = ty.value; REQ(); rebuild(); };
      var lk = list.querySelector('#gmmLLink');
      if (lk) lk.onchange = function () {
        SNAP();
        if (lk.value) l.link = lk.value; else delete l.link;
        REQ(); rebuild();
        T(lk.value ? 'المصدر اتّربط بالعنصر' : 'الربط اتفك — المصدر رجع ثابت');
      };
      var bl = list.querySelector('#gmmLBlend');
      if (bl) bl.onchange = function () { l.blend = bl.value; REQ(); };
      list.querySelectorAll('[data-lk]').forEach(function (i2) {
        i2.oninput = function () {
          var k = i2.dataset.lk; l[k] = +i2.value;
          var b = list.querySelector('#gvL_' + k);
          if (b) b.textContent = ((k === 'flick' || k === 'aw' || k === 'ah') ? Math.round(+i2.value * 100) + '%'
            : (k === 'cone' || k === 'angle') ? Math.round(+i2.value) + '°' : (+i2.value).toFixed(2));
          REQ();
        };
      });
      /* كيفريم الموضع: بيسجّل x/y الحاليين عند زمن المشغّل نسبةً لبداية كليب الإضاءة */
      var kp = list.querySelector('#gmmKfPos');
      if (kp) kp.onclick = function () {
        SNAP();
        var st = state(), lt = Math.max(0, num(st && st.t, 0) - num(rig.start, 0));
        l.kfxy = (l.kfxy || []).filter(function (k) { return Math.abs(k[0] - lt) > .05; });
        l.kfxy.push([lt, num(l.x, .5), num(l.y, .5)]);
        l.kfxy.sort(function (a, b) { return a[0] - b[0]; });
        REQ(); rebuild(); T('كيفريم موضع عند ' + lt.toFixed(2) + ' ث');
      };
      var kc = list.querySelector('#gmmKfClr');
      if (kc) kc.onclick = function () { SNAP(); l.kfxy = null; REQ(); rebuild(); T('كيفريمات الموضع اتمسحت'); };
    }
    wireList();
  }

  /* ---------- مقابض الإضاءة على الكانفس ---------- */
  function overlay() {
    if (HOV && HOV.isConnected) return HOV;
    HOV = document.createElement('canvas');
    HOV.id = 'gmmHandles';
    HOV.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:70';
    document.body.appendChild(HOV);
    HOV.addEventListener('pointerdown', onDown);
    HOV.addEventListener('pointermove', onMove);
    HOV.addEventListener('pointerup', onUp);
    HOV.addEventListener('pointercancel', onUp);
    return HOV;
  }
  function activeRig() {
    var c = selected();
    if (!c || c.type !== 'fx' || c.kind !== 'lights') return null;
    return c;
  }
  function handleAt(e) {
    var rig = activeRig(); if (!rig) return -1;
    var cv = document.getElementById('cv'); if (!cv) return -1;
    var r = cv.getBoundingClientRect(), L = (rig.p && rig.p.lights) || [];
    for (var i = 0; i < L.length; i++) {
      var l = L[i]; if (!l || l.on === false || l.type === 'dir') continue;
      var _tN = num((state() || {}).t, 0);
      var LP = lightPos(l, Math.max(0, _tN - num(rig.start, 0)), _tN);
      var x = r.left + LP.x * r.width, y = r.top + LP.y * r.height;
      if (Math.hypot(e.clientX - x, e.clientY - y) < 18) return i;
    }
    return -1;
  }
  function onDown(e) {
    var i = handleAt(e); if (i < 0) return;
    e.preventDefault(); e.stopPropagation();
    var _lg = activeRig(); var _l = _lg && (_lg.p.lights || [])[i];
    if (_l && _l.link) { UI.light = i; INSP(); T('المصدر مربوط بعنصر — افكّ الربط من اللوحة عشان تحرّكه'); return; }
    HDOWN = i; try { HOV.setPointerCapture(e.pointerId); } catch (err) {}
    SNAP(); UI.light = i;
  }
  function onMove(e) {
    if (HDOWN < 0) return;
    var rig = activeRig(); if (!rig) return;
    var cv = document.getElementById('cv'); if (!cv) return;
    var r = cv.getBoundingClientRect(), L = (rig.p && rig.p.lights) || [], l = L[HDOWN];
    if (!l) return;
    e.preventDefault();
    var nx = cl((e.clientX - r.left) / Math.max(1, r.width), 0, 1);
    var ny = cl((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    l.x = nx; l.y = ny;
    /* لو المصدر متحرك بكيفريمات، السحب بيسجّل في كيفريم اللحظة الحالية (أو يضيف واحد)
       بدل ما يكتب موضع ثابت مالوش لازمة. */
    if (l.kfxy && l.kfxy.length) {
      var st = state(), lt = Math.max(0, num(st && st.t, 0) - num(rig.start, 0));
      var near = null;
      for (var q = 0; q < l.kfxy.length; q++) if (Math.abs(l.kfxy[q][0] - lt) <= .05) { near = l.kfxy[q]; break }
      if (near) { near[1] = nx; near[2] = ny }
      else { l.kfxy.push([lt, nx, ny]); l.kfxy.sort(function (a, b) { return a[0] - b[0] }) }
    }
    REQ();
  }
  function onUp() { HDOWN = -1; }
  function handlesTick() {
    requestAnimationFrame(handlesTick);
    var cv = document.getElementById('cv'), rig = activeRig();
    var on = HEDIT && rig && !!(rig.p && rig.p.lights && rig.p.lights.length);
    if (!on) { if (HOV && HOV.style.display !== 'none') { HOV.style.display = 'none'; HOV.classList.remove('on'); } return; }
    if (!cv) return;
    var r = cv.getBoundingClientRect();
    if (!r.width) return;
    var o = overlay(), dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    o.style.display = 'block'; o.classList.add('on');
    o.style.left = r.left + 'px'; o.style.top = r.top + 'px';
    o.style.width = r.width + 'px'; o.style.height = r.height + 'px';
    if (o.width !== W || o.height !== H) { o.width = W; o.height = H; }
    var g = o.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    var L = rig.p.lights || [];
    for (var i = 0; i < L.length; i++) {
      var l = L[i]; if (!l || l.on === false || l.type === 'dir') continue;
      var _tNow = num((state() || {}).t, 0);
      var LP2 = lightPos(l, Math.max(0, _tNow - num(rig.start, 0)), _tNow);
      var x = LP2.x * W, y = LP2.y * H;
      g.beginPath(); g.arc(x, y, 12 * dpr, 0, PI2);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
      g.lineWidth = (i === UI.light ? 3 : 2) * dpr;
      g.strokeStyle = i === UI.light ? '#4f8cff' : 'rgba(255,255,255,.8)';
      g.stroke();
      g.beginPath(); g.arc(x, y, 4 * dpr, 0, PI2);
      g.fillStyle = l.color || '#fff'; g.fill();
      g.fillStyle = 'rgba(255,255,255,.92)';
      g.font = 'bold ' + (11 * dpr) + 'px Cairo,sans-serif';
      g.textAlign = 'center';
      g.fillText(String(i + 1), x, y - 16 * dpr);
    }
  }

  /* ================================================================
   * ١٠) التركيب
   * ================================================================ */
  function sections() {
    var el = document.getElementById('insp');
    if (!el) return;
    if (el.querySelector('#gmmCards')) return;
    var c = selected(), s = state() || {};
    if (c && (s.msel || []).length > 1) return;
    var host = document.createElement('div');
    host.id = 'gmmCards';
    var html = '';
    var isLights = !!(c && c.type === 'fx' && c.kind === 'lights');
    if (c && c.type !== 'audio' && !isLights) html += behaviorCard(c) + cameraCard(c) + card3d(c) + mbCard(c);
    else if (!c) html += cameraCard(null);
    html += lightingCard(c);
    host.innerHTML = html;
    el.appendChild(host);
    try{
      var hd=document.getElementById('gmmHead');
      if(!hd){ hd=document.createElement('div'); hd.id='gmmHead'; hd.className='gmsec';
        hd.innerHTML='<span class="gmsc">▾</span><span class="gmst">تأثيرات بصرية</span>'; }
      if(host.previousElementSibling!==hd) el.insertBefore(hd,host);
    }catch(e){}
    try { jumpBar(el); } catch (e) {}
    try {
      if (c && c.type !== 'audio' && !(c.type === 'fx' && c.kind === 'lights')) {
        wireBehavior(host, c); wireCamera(host, c); wire3d(host, c); wireMB(host, c);
      } else if (!c) wireCamera(host, null);
      wireLighting(host, c);
    } catch (e) { try { console.warn('[gm-motion] wire', e); } catch (_) {} }
  }
  function jumpBar(el) {
    if (!el || el.querySelector('#gmmBar')) return;
    var bar = document.createElement('div');
    bar.id = 'gmmBar';
    bar.style.cssText = 'position:sticky;top:0;z-index:7;display:flex;gap:4px;padding:4px 2px;background:var(--p1);border-bottom:1px solid var(--ln);flex-wrap:wrap';
    bar.innerHTML = '<button class="gmm-chip" data-go="gmmBehCard">حركة</button>' +
      '<button class="gmm-chip" data-go="gmmCamCard">كاميرا 2D</button>' +
      '<button class="gmm-chip" data-go="gmm3dCard">3D</button>' +
      '<button class="gmm-chip" data-go="gmmMBCard">موشن بلور</button>' +
      '<button class="gmm-chip" data-go="gmmLightCard">إضاءة</button>';
    el.insertBefore(bar, el.firstChild);
    bar.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () {
        var t = document.getElementById(b.dataset.go);
        if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
    });
  }
  function hookAll() {
    try { hookTr(); } catch (e) {}
    try { hookCamShift(); } catch (e) {}
    try { hookCamBlur(); } catch (e) {}
    try { hookDraw(); } catch (e) {}
    if (typeof _inspBuild === 'function' && !_inspBuild.__gmm) {
      var prev = _inspBuild;
      _inspBuild = function () {
        /* إعادة بناء اللوحة كانت بترجّع السكرول لفوق مع كل تغيير (كيفريم، إضاءة…).
           بنحفظ مكان السكرول ونرجّعه لو نفس العنصر لسه محدد. */
        var el0 = document.getElementById('insp');
        var keep = el0 ? el0.scrollTop : 0;
        var same = (String(S && S.sel) === String(lastSel));
        prev.apply(this, arguments);
        try { sections(); } catch (e) { try { console.warn('[gm-motion] sections', e); } catch (_) {} }
        try {
          if (same && el0) el0.scrollTop = keep;
          lastSel = S ? S.sel : null;
        } catch (e) {}
      };
      _inspBuild.__gmm = 1;
    }
    return DONE.tr && DONE.mb &&
      !!(window.CAM && CAM.at && CAM.at.__gmm) &&
      !!(typeof draw === 'function' && draw.__gmm) &&
      !!(typeof _inspBuild === 'function' && _inspBuild.__gmm);
  }
  function boot() {
    injectCss();
    if (hookAll()) { try { handlesTick(); } catch (e) {} return true; }
    return false;
  }
  var bootTries = 0, lastSel = null;
  /* لوحة الخصائص بتتبني مرة واحدة عند تشغيل التطبيق قبل ما نركّب — بنعيد بناءها
     مرة بعد التركيب عشان كروت المحور تبان من غير ما المستخدم يلمس حاجة. */
  function firstInsp() { setTimeout(function () { try { INSP(); } catch (e) {} }, 400); }
  if (!boot()) {
    var iv = setInterval(function () {
      if (boot() || ++bootTries > 80) { clearInterval(iv); firstInsp(); }
    }, 150);
  } else firstInsp();

  window.GMM = {
    v: '1.0',
    BH: BH, EZ: EZ, bhXf: bhXf, hasBH: hasBH,
    behaviorList: function (slot) { return bhIds(slot || 'in'); },
    applyBehavior: function (clip, slot, id) { applyBehavior(clip, slot, id); INSP(); },
    camList: camList, camAtNow: camAtNow, setCamVal: setCamVal, camPresets: CAMP,
    dbg: DBG, done: DONE, rig: rigClip, newRig: newRig, lightDef: lightDef, lightPresets: LIGHT_PRESETS,
    drawLights: drawLightsClip, renderClipInto: renderClipInto,
    openLighting: function () {
      /* فتح اللوحة مش تعديل: ما نعملش كليب إضاءة لمجرد إن اللوحة اتفتحت.
         الكليب بيتعمل عند أول اختيار فعلي (بريست أو «أضف إضاءة»). */
      var r = rigClip(), s = state();
      if (r && s) { s.sel = r.id; s.msel = [r.id]; BTL(); REQ(); INSP(); }
      return r;
    },
    editHandles: function (v) { HEDIT = !!v; return HEDIT; }
  };
  try { console.log('[gm-motion] v1.0 — سلوكيات + كاميرا 2D/3D + موشن بلور + إضاءة متعددة'); } catch (e) {}
})();
