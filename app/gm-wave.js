/*!
 * gm-wave.js — موجة صوت حقيقية على كليبات الصوت والفيديو في التايم لاين.
 *
 * المبدأ: الموجة بتتحسب من عينات الصوت نفسها مرة واحدة، وتتخزن مع الكليب،
 * والرسم بيقرا منها — مش بيعيد الحساب مع كل رسمة.
 *
 * - الدلاء: ماكس |العينة| لكل دلو، على كل القنوات (مش القناة الأولى بس)،
 *   بمعدل 120 دلو/ثانية لحد 40000 دلو للملف (≈ 11 دلو/ث للملفات الطويلة).
 *   التخزين: خاصية غير قابلة للتسلسل على الكليب (_wv) + كاش بالمصدر،
 *   فالكليبات اللي من نفس الملف بتتشارك نفس الموجة.
 * - الرسم: كل عمود بكسل بياخد ماكس الدلاء اللي تحته، فالقمم القصيرة مش بتضيع
 *   وقت الزوم البعيد، والزمن بيتحسب من نقطة الدخول والسرعة (والعكس لو الكليب معكوس).
 * - الدقة قبل الشكل: مفيش تطبيع ولا حد أدنى مصطنع — السكوت بيطلع فاضي فعلًا
 *   (تحت 0.004 مفيش عمود، وفيه خط منتصف رفيع بس).
 *
 * بتحل محل نسخة الموجة القديمة (600 دلو لكل ملف، ومطبَّعة على أعلى 3%) عن طريق
 * نفس الدوال العامة اللي app.js بينادي عليها: peaks / vidPeaks / waveDraw / paintClipNow.
 */
(function (global) {
  'use strict';
  if (global.__GMWAVE) return;
  global.__GMWAVE = 1;

  var RATE = 120;        /* دلو في الثانية */
  var MINB = 256;
  var MAXB = 40000;
  var EPS = 0.004;       /* أقل من كده = سكوت، مفيش عمود (في المدى الخطي) */
  /* مقياس العرض: dB هو الافتراضي زي برامج المونتاج — المادة الهادية بتبان،
     والسكوت بيفضل فاضي (تحت أرضية -٦٠dB مفيش عمود). المدى الخطي متاح للمقارنة. */
  var DB_FLOOR = 60;     /* أرضية المقياس بالسالب */
  var SCALE = 'db';
  try { var _sv = localStorage.getItem('gm.wave.scale'); if (_sv === 'lin' || _sv === 'db') SCALE = _sv; } catch (e) {}
  function ampToH(m, half) {
    if (SCALE === 'lin') {
      if (m < EPS) return 0;
      return Math.max(1.5, (m > 1 ? 1 : m) * half * 2);
    }
    var floorA = Math.pow(10, -DB_FLOOR / 20);        /* 0.001 = -60dB */
    if (!(m > floorA)) return 0;
    var db = 20 * Math.log(m > 1 ? 1 : m) / Math.LN10; /* 0..-60 */
    var k = (db + DB_FLOOR) / DB_FLOOR;                /* 0..1 */
    return Math.max(1.5, k * half * 2);
  }
  var STEP = 2;          /* خطوة العمود بالبكسل */
  var BARW = 1.6;        /* عرض العمود */

  /* ==== سقف فك الصوت: الموجة ما تكلّفش البرنامج تجمّد ====
     قبل كده كان أي كليب فيديو بيسحب الملف كله في الذاكرة (fetch أو file.arrayBuffer)
     وبيفك صوته كله في مرة واحدة عشان يرسم شريط الموجة. على ملف ١.٢ جيجا اتقاس
     حجب متواصل ٢٠ ثانية في الـmain thread — البرنامج بيقول «مش بيستجيب» والفيديو
     مش بيشتغل. الموجة على كليب فيديو رفاهية، التشغيل مش رفاهية. */
  var MAXBYTES = 64 * 1024 * 1024;   /* ٦٤ ميجا: أكبر من كده مايتقريش */
  var MAXSRCSECS = 360;              /* أو مصدر أطول من ٦ دقايق */
  var DEC_TIMEOUT = 20000;           /* سقف زمني لأي فك */
  var DEC_BUSY = false, DEC_QUEUE = [];

  function srcBytes(c) {
    try {
      if (c.file && c.file.size) return c.file.size;
      if (c.size) return c.size;
      var list = (global.S && global.S.media) || [];
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (!m) continue;
        if (m.el === c.el || (m.name && (m.name === c.mediaName || m.name === c.name))) { if (m.size) return m.size; }
      }
    } catch (e) {}
    return 0;
  }
  /* كليب صوت مستورد: بافره جاهز أصلاً (اتفك عند الاستيراد) فمفيش قراءة ملف هنا */
  function tooBigForWave(c) {
    if (!c) return true;
    if (c.type === 'audio') return false;
    if (srcBytes(c) > MAXBYTES) return true;
    var d = 0;
    try { if (c.el && isFinite(c.el.duration) && c.el.duration > 0) d = c.el.duration; } catch (e) {}
    if (!d) d = +c.dur || 0;
    return d > MAXSRCSECS;
  }
  function decSlot(fn) {
    return new Promise(function (resolve, reject) {
      var run = function () {
        DEC_BUSY = true;
        Promise.resolve().then(fn).then(function (v) { DEC_BUSY = false; next(); resolve(v); },
          function (e) { DEC_BUSY = false; next(); reject(e); });
      };
      DEC_QUEUE.push(run);
      if (!DEC_BUSY) next();
    });
  }
  function next() { if (DEC_BUSY) return; var r = DEC_QUEUE.shift(); if (r) r(); }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, ms); })]);
  }
  /* الفك بيتأجل لوقت فاضي: الاستيراد والرسم والتشغيل أهم منه */
  function whenIdle(fn) {
    var go = function () { try { fn(); } catch (e) {} };
    if (global.requestIdleCallback) global.requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 1200);
  }

  var PEAKS = new WeakMap();   /* AudioBuffer -> Float32Array */
  var SRCC = new Map();        /* مفتاح المصدر -> Float32Array */
  var INFLIGHT = new Map();    /* مفتاح المصدر -> Promise */
  var IDS = new WeakMap();     /* Float32Array -> رقم مميز */
  var SEQ = 0;

  function bucketsFor(dur) {
    var n = Math.round((+dur || 0) * RATE);
    if (!(n > 0)) n = MINB;
    return Math.max(MINB, Math.min(MAXB, n));
  }

  /* الموجة نفسها: ماكس مطلق لكل دلو على كل القنوات، مرة واحدة لكل AudioBuffer */
  function peaksOf(buf) {
    if (!buf || !buf.length) return null;
    var hit = PEAKS.get(buf);
    if (hit) return hit;
    var n = bucketsFor(buf.duration), len = buf.length;
    var out = new Float32Array(n);
    var chs = Math.max(1, buf.numberOfChannels || 1);
    for (var c = 0; c < chs; c++) {
      var d = buf.getChannelData(c);
      for (var b = 0; b < n; b++) {
        var s = Math.floor(b * len / n), e = Math.floor((b + 1) * len / n);
        if (e <= s) e = s + 1;
        var m = out[b];
        for (var i = s; i < e && i < len; i++) { var v = d[i]; if (v < 0) v = -v; if (v > m) m = v; }
        out[b] = m;
      }
    }
    try { out.__dur = buf.duration; } catch (e) {}
    PEAKS.set(buf, out);
    return out;
  }

  function idOf(a) { var i = IDS.get(a); if (!i) { i = ++SEQ; IDS.set(a, i); } return i; }

  function srcKey(c) {
    try { if (typeof _audKey === 'function') return _audKey(c); } catch (e) {}
    try {
      if (c.file && c.file.name) return 'f:' + c.file.name + ':' + c.file.size;
      var u = (c.el && (c.el.currentSrc || c.el.src)) || c.src || '';
      return u ? 'u:' + u : '';
    } catch (e) { return ''; }
  }

  /* الموجة الخاصة بالكليب: من البافر لو موجود، وإلا من كاش المصدر، وإلا نفك الصوت مرة */
  function clipPeaks(c) {
    if (!c) return null;
    if (c._wv && c._wv.length) return c._wv;
    var buf = (c.type === 'audio') ? (c.buf || null) : (c.abuf || null);
    if (buf) {
      var v = peaksOf(buf);
      if (v) { attach(c, v); if (c.type === 'audio' && !c._wvKey) c._wvKey = srcKey(c); }
      return v;
    }
    var k = srcKey(c);
    if (k && SRCC.has(k)) { var v2 = SRCC.get(k); attach(c, v2); return v2; }
    if (!c._wvNo) ensure(c, k);
    return null;
  }

  function attach(c, v) {
    try { Object.defineProperty(c, '_wv', { value: v, writable: true, configurable: true, enumerable: false }); }
    catch (e) { try { c._wv = v; } catch (e2) {} }
  }

  /* فك صوت المصدر مرة واحدة لكل ملف — بنستخدم نفس كاش الصوت بتاع التطبيق (__audCache)
     عشان التصدير يستفيد من نفس البافر بدل ما يفك تاني */
  function ensure(c, k) {
    if (!k) return;
    if (INFLIGHT.has(k)) return;
    if (c._wvNo) return;
    /* الحارس: ملف كبير مايتقريش كله عشان موجة */
    if (tooBigForWave(c)) { c._wvNo = true; return; }
    var src = c.file || c.src || (c.el && (c.el.currentSrc || c.el.src));
    if (!src) return;
    var cache = global.__audCache || (global.__audCache = new Map());
    var p = (async function () {
      try {
        var buf = cache.get(k);
        if (!buf) {
          /* فك واحد بس في المرة، وفي وقت فاضي، وبسقف زمني */
          buf = await new Promise(function (resolve, reject) {
            whenIdle(function () {
              decSlot(function () {
                return withTimeout((async function () {
                  var raw = c.file ? await c.file.arrayBuffer()
                    : await (await fetch((c.el && (c.el.currentSrc || c.el.src)) || c.src)).arrayBuffer();
                  /* بعد ما الملف كله اتقري: لو طلع أكبر من السقف (حجم مش معروف قبل كده) بنرميه */
                  if (raw && raw.byteLength > MAXBYTES) throw new Error('too-big');
                  return await ac().decodeAudioData(raw);
                })(), DEC_TIMEOUT);
              }).then(resolve, reject);
            });
          });
          cache.set(k, buf);
        }
        var v = peaksOf(buf);
        if (v) SRCC.set(k, v);
        if (c.type === 'audio') { if (!c.buf) c.buf = buf; }
        else if (!c.abuf) c.abuf = buf;
        return v;
      } catch (e) { c._wvNo = true; return null; }
    })();
    INFLIGHT.set(k, p);
    p.then(function (v) { INFLIGHT.delete(k); if (v) repaintSource(k); });
  }

  /* ---------- الرسم ---------- */

  function geom(c) {
    var w = Math.max(14, (c.dur || 0) * S.zoom | 0);
    if (w < 30) return null;
    var tr = S.tracks && S.tracks.find(function (t) { return t.id === c.track; });
    var H = Math.max(14, (typeof tlH === 'function' ? tlH(tr) : 44) - 8);
    return { W: Math.min(w, 3000), H: H };
  }

  /* بارات الموجة: كل عمود = ماكس الدلاء اللي بيغطيها زمن الكليب */
  function bars(g, W, mid, half, c, pk) {
    var n = pk.length, durS = pk.__dur || 1;
    var sp = (c.p && c.p.speed) || 1, i0 = (c.p && c.p.in) || 0, rev = !!(c.p && c.p.rev);
    var nb = Math.ceil(W / STEP), any = 0;
    var zoom = S.zoom || 1;
    for (var b = 0; b < nb; b++) {
      var x0 = b * STEP, x1 = Math.min(W, x0 + STEP);
      var t0 = i0 + (x0 / zoom) * sp, t1 = i0 + (x1 / zoom) * sp;
      if (rev) { var a = durS - t1, z = durS - t0; t0 = a; t1 = z; }
      var b0 = Math.floor(t0 / durS * n), b1 = Math.ceil(t1 / durS * n);
      if (b0 < 0) b0 = 0; if (b1 > n) b1 = n; if (b1 <= b0) b1 = b0 + 1;
      var m = 0;
      for (var q = b0; q < b1; q++) { if (pk[q] > m) m = pk[q]; }
      var h = ampToH(m, half);
      if (!h) continue;                          /* سكوت: مفيش عمود */
      g.rect(x0, mid - h / 2, Math.min(BARW, x1 - x0), h);
      any++;
    }
    return any;
  }

  function centerLine(g, W, mid) {
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, mid + .5); g.lineTo(W, mid + .5); g.stroke();
  }

  /* كليب صوت: الموجة على كامل ارتفاع الكليب (زي كمتازيا) */
  function drawAudio(g, W, H, c, pk) {
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    var any = bars(g, W, H / 2, H * .46, c, pk);
    if (any) g.fill();
    centerLine(g, W, H / 2);
  }

  /* كليب فيديو: شريط موجة تحت المصغرات */
  function drawBand(g, W, H, c, pk) {
    var bh = Math.max(10, Math.round(H * .46)), y0 = H - bh, mid = y0 + bh / 2;
    g.clearRect(0, y0, W, bh);
    g.fillStyle = 'rgba(4,8,16,.62)'; g.fillRect(0, y0, W, bh);
    var gr = g.createLinearGradient(0, y0, 0, H);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#bcd8ff');
    g.fillStyle = gr;
    g.beginPath();
    var any = bars(g, W, mid, (bh - 3) / 2, c, pk);
    if (any) g.fill();
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, y0 + .5); g.lineTo(W, y0 + .5); g.stroke();
  }

  /* بعد ما الرسم الأصلي يخلص: بنرسم الموجة الحقيقية على نفس الكانفس */
  function wavePaint(d, c) {
    if (!c) return;
    var _t0 = 0; if (global.__GMWAVE_PROF) _t0 = performance.now();
    try { wavePaint2(d, c); } finally {
      if (_t0) { global.WAVE.prof.n++; global.WAVE.prof.ms += performance.now() - _t0; }
    }
  }
  function wavePaint2(d, c) {
    var isAudio = c.type === 'audio';
    var isVid = c.type === 'media' && c.el && c.el.tagName === 'VIDEO';
    if (!isAudio && !isVid) return;
    var gg = geom(c); if (!gg) return;
    var pk = clipPeaks(c);
    var cv = d.querySelector('canvas.cv');
    if (!pk) {
      /* لسه بيفك: مفيش حاجة ترسم. لو فيه كانفس قديم بموجة قديمة بنسيبه لحد ما الفك يخلص. */
      return;
    }
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'cv';
      cv.width = gg.W; cv.height = gg.H;
      d.prepend(cv);
      c._pc = cv;
      c._pcSig = gg.W + 'x' + gg.H + '|' + ((c.p && c.p.in) || 0) + '|' + ((c.p && c.p.speed) || 1) + '|' + (c.dur.toFixed(2));
    }
    if (cv.width !== gg.W) cv.width = gg.W;
    if (cv.height !== gg.H) cv.height = gg.H;
    var sig = gg.W + 'x' + gg.H + '|' + ((c.p && c.p.in) || 0) + '|' + ((c.p && c.p.speed) || 1) + '|' +
      (c.dur || 0) + '|' + ((c.p && c.p.rev) ? 1 : 0) + '|' + (pk ? idOf(pk) : 0);
    if (cv.__wvSig === sig) return;
    /* كانفس واحد لكل كليب: الرسم الأصلي بيضيف كانفس جديد لما التوقيع يتغيّر والقديم بيفضل،
       فبنشيل الزيادة وقت الرسم بس (مش مع كل رسمة من الكاش). */
    var others = d.querySelectorAll('canvas.cv');
    for (var oi = 0; oi < others.length; oi++) { if (others[oi] !== cv) { try { others[oi].remove(); } catch (e) {} } }
    var g = cv.getContext('2d');
    if (isAudio) drawAudio(g, cv.width, cv.height, c, pk);
    else drawBand(g, cv.width, cv.height, c, pk);
    cv.__wvSig = sig;
  }

  /* ---------- إعادة الرسم لما الصوت يخلص فك ---------- */
  var REPQ = 0, REPSET = new Set();
  function repaintClip(c) {
    if (!c) return;
    REPSET.add(c);
    if (!REPQ) { REPQ = 1; setTimeout(flushRepaint, 0); }
  }
  function repaintSource(k) {
    (S.clips || []).forEach(function (c) { if (srcKey(c) === k) repaintClip(c); });
  }
  function flushRepaint() {
    REPQ = 0;
    var list = Array.from(REPSET); REPSET.clear();
    list.forEach(function (c) {
      var nodes = document.querySelectorAll('.clip[data-id="' + c.id + '"]');
      for (var i = 0; i < nodes.length; i++) { try { global.paintClipNow(nodes[i], c); } catch (e) {} }
    });
  }

  /* ---------- الحل مكان الدوال القديمة ---------- */

  /* الموجة الحقيقية بدل نسخة الـ600 دلو المطبَّعة */
  global.peaks = function (buf) { return peaksOf(buf); };

  /* الفيديو: من نفس البافر المفكوك/الكاش بدل فك تاني لكل كليب */
  global.vidPeaks = function (c) { return clipPeaks(c); };

  /* الشريط بيرسم في wavePaint بعد الرسم الأصلي، فمش محتاجين الرسم القديم */
  global.waveDraw = function () {};

  var _pcn = global.paintClipNow;
  if (typeof _pcn === 'function') {
    global.paintClipNow = function (d, c) {
      var r;
      if (c && c.type === 'audio') {
        /* الرسم القديم بيبني الكانفس ويقصّه؛ بنمرّرله نسخة من غير buf عشان
           ما يرسمش موجة 600 دلو بخط أدنى 1 بكسل، وبعدها بنرسم الحقيقية. */
        var proxy = Object.create(c);
        proxy.buf = null;
        r = _pcn.call(this, d, proxy);
      } else {
        r = _pcn.call(this, d, c);
      }
      /* الرسم ميتاكلش بصمت: أول خطأ بيتسجل مرة واحدة باسم الكليب */
      try { wavePaint(d, c); } catch (e) { if (!global.__GMWAVE_ERR) { global.__GMWAVE_ERR = 1; try { console.warn('[gm-wave] draw failed for clip', c && c.id, e && e.message); } catch (e2) {} } }
      return r;
    };
  }

  /* واجهة للاختبار والقياس */
  global.WAVE = {
    prof: { n: 0, ms: 0 },
    /* 'db' (افتراضي) أو 'lin' — التغيير بيعيد رسم كل الكليبات */
    scale: function (name) {
      if (name === 'db' || name === 'lin') {
        SCALE = name;
        try { localStorage.setItem('gm.wave.scale', name); } catch (e) {}
        document.querySelectorAll('#lanes canvas.cv').forEach(function (cv) { cv.__wvSig = ''; });
        (S.clips || []).forEach(function (c) { if (c.type === 'audio' || (c.el && c.el.tagName === 'VIDEO')) repaintClip(c); });
      }
      return SCALE;
    },
    peaks: peaksOf,
    ofClip: clipPeaks,
    rate: RATE,
    eps: EPS,
    buckets: bucketsFor,
    stats: function () {
      var withPk = 0, noPk = 0, drawn = 0;
      (S.clips || []).forEach(function (c) { if (c._wv) withPk++; else if (c.type === 'audio' || (c.el && c.el.tagName === 'VIDEO')) noPk++; });
      document.querySelectorAll('#lanes canvas.cv').forEach(function (cv) { if (cv.__wvSig) drawn++; });
      return { clips: (S.clips || []).length, withPeaks: withPk, pending: noPk, drawnCanvases: drawn };
    }
  };
})(window);
