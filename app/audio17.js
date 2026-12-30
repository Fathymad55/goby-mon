/* =====================================================================
   audio17.js — محور الصوت: ميكسر مسارات كامل + إدراج مؤثرات + أتمتة
   + إزالة ضوضاء وتحسين صوت، بنفس الكود في المعاينة والتصدير.

   الملف ده ملحق (append-only): مبيعدّلش أي ملف من محاور تانية، وبيتحمّل
   آخر حاجة بعد b9 و ui16 و tl-cam عشان يلفّ الدوال العامة.

   اللي بيضيفه:
   1) سلسلة لكل مسار: high-pass + EQ ثلاثي + de-ess + compressor + reverb
      + مظروف مستوى (فيد + كي فريمز) + فيدر + بان + عدّاد. المعاينة والتصدير
      بيبنوا نفس السلسلة بنفس الأرقام.
   2) الفيدر والبان والكتم والسولو بقوا بيدخلوا التصدير. قبل كده الفيدر
      كان بيأثر على المعاينة بس (renderAudioOffline كان بيقرأ mute/solo
      ومش بيقرأ tr.vol خالص) — ده اللي كان بيخلي الصوت المصدَّر مش زي المعاينة.
   3) إزالة ضوضاء (طرح طيفي) وتحسين صوت على مستوى العينة، بيتحسبوا مرة
      وبيتحفظوا على الكليب، فالمعاينة والتصدير بياخدوا نفس البافر.
   4) تصدير WAV لكل مسار لوحده (stems) — ده الطريق العملي لتشغيل VST3
      من بره البرنامج في بيئة المتصفح/Electron من غير موديول نيتف.
   ===================================================================== */
(function () {
  "use strict";
  if (window.GMAUD) return;

  /* AUDP معرّفة بـconst في b7 ⇒ مش على window، فالوصول ليها بالاسم بس */
  const AUDPX = () => { try { return (typeof AUDP !== "undefined") ? AUDP : null; } catch (e) { return null; } };
  window.__gmAudp = AUDPX;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const dbToG = (db) => Math.pow(10, db / 20);

  /* ------------------------------------------------------------------
     1) FFT صغير (radix-2) — بيستخدمه إزالة الضوضاء الطيفية
     ------------------------------------------------------------------ */
  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (2 * Math.PI) / len * (inv ? 1 : -1);
      const wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const ur = re[i + k], ui = im[i + k];
          const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
          const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
          re[i + k] = ur + vr; im[i + k] = ui + vi;
          re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
          const ncr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  /* ------------------------------------------------------------------
     2) إزالة الضوضاء الطيفية (spectral subtraction)
     بتشتغل على الـAudioBuffer مرة واحدة، والنتيجة بتتحفظ على الكليب،
     فالمعاينة والتصدير بياخدوا نفس العينات بالظبط.
     ------------------------------------------------------------------ */
  const DN_N = 1024, DN_HOP = 256;

  function denoiseChannel(src, amount) {
    const n = src.length;
    const out = new Float32Array(n);
    const win = new Float32Array(DN_N);
    for (let i = 0; i < DN_N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (DN_N - 1));
    const frames = Math.max(1, Math.floor((n - DN_N) / DN_HOP) + 1);
    const re = new Float32Array(DN_N), im = new Float32Array(DN_N);
    const mags = new Float32Array(frames * (DN_N / 2 + 1));
    const energies = new Float32Array(frames);
    /* مرحلة أ: طيف كل فريم + طاقة الفريم */
    for (let f = 0; f < frames; f++) {
      const off = f * DN_HOP;
      for (let i = 0; i < DN_N; i++) {
        const s = off + i < n ? src[off + i] : 0;
        re[i] = s * win[i]; im[i] = 0;
      }
      fft(re, im, false);
      let e = 0;
      for (let k = 0; k <= DN_N / 2; k++) {
        const m = Math.hypot(re[k], im[k]);
        mags[f * (DN_N / 2 + 1) + k] = m; e += m * m;
      }
      energies[f] = e;
    }
    /* مرحلة ب: الضوضاء = متوسط أطيف أهدأ 15% من الفريمات */
    const order = Array.from({ length: frames }, (_, i) => i).sort((a, b) => energies[a] - energies[b]);
    const quiet = Math.max(1, Math.round(frames * 0.15));
    const noise = new Float32Array(DN_N / 2 + 1);
    for (let q = 0; q < quiet; q++) {
      const f = order[q], base = f * (DN_N / 2 + 1);
      for (let k = 0; k <= DN_N / 2; k++) noise[k] += mags[base + k] / quiet;
    }
    /* مرحلة ج: الطرح + أرضية طيفية (بتقلل الصوت المعدني/الموسيقي) */
    const over = 1.0 + 2.4 * amount;        // قوة الطرح
    const floor = 0.02 + 0.06 * (1 - amount); // أرضية نسبية
    for (let f = 0; f < frames; f++) {
      const off = f * DN_HOP, base = f * (DN_N / 2 + 1);
      for (let i = 0; i < DN_N; i++) {
        const s = off + i < n ? src[off + i] : 0;
        re[i] = s * win[i]; im[i] = 0;
      }
      fft(re, im, false);
      for (let k = 0; k <= DN_N / 2; k++) {
        const m = Math.hypot(re[k], im[k]) || 1e-9;
        const sub = m - over * noise[k];
        const keep = Math.max(sub, floor * m) / m;
        re[k] *= keep; im[k] *= keep;
        if (k > 0 && k < DN_N / 2) { re[DN_N - k] *= keep; im[DN_N - k] *= keep; }
      }
      fft(re, im, true);
      for (let i = 0; i < DN_N; i++) {
        const idx = off + i;
        if (idx < n) out[idx] += re[i] * win[i];
      }
    }
    /* تعويض تداخل نوافذ Hann (hop = N/4 ⇒ المجموع 1.5) */
    const norm = 1 / 1.5;
    for (let i = 0; i < n; i++) out[i] *= norm;
    return out;
  }

  /* biquad بسيط (RBJ) — مستخدم في تحسين الصوت */
  function biquadCoeffs(type, f0, Q, gainDb, sr) {
    const w0 = (2 * Math.PI * f0) / sr, cs = Math.cos(w0), sn = Math.sin(w0);
    const alpha = sn / (2 * Q), A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === "highpass") {
      b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2;
      a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha;
    } else if (type === "peaking") {
      b0 = 1 + alpha * A; b1 = -2 * cs; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cs; a2 = 1 - alpha / A;
    } else { /* highshelf */
      const beta = 2 * Math.sqrt(A) * alpha;
      b0 = A * ((A + 1) + (A - 1) * cs + beta);
      b1 = -2 * A * ((A - 1) + (A + 1) * cs);
      b2 = A * ((A + 1) + (A - 1) * cs - beta);
      a0 = (A + 1) - (A - 1) * cs + beta;
      a1 = 2 * ((A - 1) - (A + 1) * cs);
      a2 = (A + 1) - (A - 1) * cs - beta;
    }
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
  }
  function biquadRun(d, c) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y;
    }
  }

  /* تحسين الصوت: HPF + حضور + ترويب + ضغط + تطبيع للقمة */
  function enhanceChannel(d, sr, amount) {
    const a = clamp(amount, 0, 1);
    /* مستوى الدخل قبل أي معالجة — بنرجعله في الآخر */
    let inSum = 0;
    for (let i = 0; i < d.length; i++) inSum += d[i] * d[i];
    const inRms = Math.sqrt(inSum / Math.max(1, d.length));
    biquadRun(d, biquadCoeffs("highpass", 90, 0.707, 0, sr));
    biquadRun(d, biquadCoeffs("peaking", 2800, 1.1, 3.5 * a, sr));
    /* De-esser ديناميكي بدل الرف الثابت: بنفصل الباند العالي، بنقيس مغلفه،
       وبنقلّله بس في اللحظات اللي فيها سيبيلانس — الرف الثابت كان بيعتّم
       كل الحاجات العالية دايمًا وفايدته كانت نص ديسيبل بس. */
    if (a > 0) {
      const hp = Float32Array.from(d);
      biquadRun(hp, biquadCoeffs("highpass", 5500, 0.707, 0, sr));
      const atk = Math.exp(-1 / (0.002 * sr)), rel = Math.exp(-1 / (0.060 * sr));
      const thr = dbToG(-34), maxCut = 12 * a;
      let env = 0;
      for (let i = 0; i < d.length; i++) {
        const v = Math.abs(hp[i]);
        env = v > env ? atk * env + (1 - atk) * v : rel * env + (1 - rel) * v;
        if (env > thr) {
          const over = Math.min(1, (20 * Math.log10(env / thr)) / 12);
          const cut = Math.pow(10, (-maxCut * over) / 20);
          d[i] += hp[i] * (cut - 1);
        }
      }
    }
    /* ضغط بسيط بمغلف */
    const thr = dbToG(-20), ratio = 1 + 2.2 * a, atk = Math.exp(-1 / (0.008 * sr)), rel = Math.exp(-1 / (0.12 * sr));
    let env = 0;
    for (let i = 0; i < d.length; i++) {
      const av = Math.abs(d[i]);
      env = av > env ? atk * env + (1 - atk) * av : rel * env + (1 - rel) * av;
      if (env > thr) {
        const over = env / thr;
        const g = Math.pow(over, 1 / ratio - 1);
        d[i] *= g;
      }
    }
    /* مستوى ثابت: قبل كده كنا بنطبّع القمة لـ -1dBFS، وده كان بيرفع الكليب
       ~7dB ويخرّب توازن الميكس (الفيدر بيقول 90% والكليب أعلى 10dB).
       دلوقتي بنرجّع نفس RMS الدخل، وبنسقّط بس لو القمة عدت 0.99. */
    let outSum = 0, pk = 0;
    for (let i = 0; i < d.length; i++) { const v = d[i]; outSum += v * v; const av = v < 0 ? -v : v; if (av > pk) pk = av; }
    const outRms = Math.sqrt(outSum / Math.max(1, d.length));
    if (inRms > 1e-6 && outRms > 1e-6) {
      let g = inRms / outRms;
      if (pk * g > 0.99) g = 0.99 / pk;
      for (let i = 0; i < d.length; i++) d[i] *= g;
    }
    return d;
  }

  function processBuffer(buf, o) {
    const dn = clamp(num(o.denoise, 0), 0, 1), en = clamp(num(o.enhance, 0), 0, 1);
    if (!dn && !en) return buf;
    const ac0 = (typeof ac === "function") ? ac() : new (window.AudioContext || window.webkitAudioContext)();
    const out = ac0.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      let d = buf.getChannelData(ch).slice();
      if (dn) d = denoiseChannel(d, dn);
      if (en) d = enhanceChannel(d, buf.sampleRate, en);
      out.copyToChannel(d, ch);
    }
    return out;
  }

  /* ------------------------------------------------------------------
     3) موديل المسار + سلسلة المؤثرات
     ------------------------------------------------------------------ */
  const FXKEYS = ["hp", "low", "mid", "high", "deess", "comp", "rev"];
  function fxOf(tr) {
    const f = (tr && tr.fx) || {};
    return {
      hp: clamp(num(f.hp, 0), 0, 400),
      low: clamp(num(f.low, 0), -18, 18),
      mid: clamp(num(f.mid, 0), -18, 18),
      high: clamp(num(f.high, 0), -18, 18),
      deess: clamp(num(f.deess, 0), 0, 1),
      comp: clamp(num(f.comp, 0), 0, 1),
      rev: clamp(num(f.rev, 0), 0, 1)
    };
  }
  function fxActive(f) {
    f = fxOf({ fx: f });
    return !!(f.hp || f.low || f.mid || f.high || f.deess || f.comp || f.rev);
  }

  /* ضجيج صدى ثابت البذرة: نفس الـIR في المعاينة والتصدير حرف بحرف */
  function irBuffer(ctx, sec) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    let s = 0x9e3779b9;
    const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (rnd() * 2 - 1) * Math.pow(1 - t, 2.4);
      }
    }
    return b;
  }

  /* مظروف مستوى المسار: فيد + كي فريمز. نفس الدالة في المعاينة والتصدير. */
  function envAt(tr, t, span) {
    let g = 1;
    const fi = num(tr.afi, 0), fo = num(tr.afo, 0);
    const t0 = span ? span.t0 : 0, t1 = span ? span.t1 : 0;
    if (fi > 0 && t < t0 + fi) g *= clamp((t - t0) / fi, 0, 1);
    if (fo > 0 && t > t1 - fo) g *= clamp((t1 - t) / fo, 0, 1);
    const A = tr.autos;
    if (A && A.length) {
      if (t <= A[0].t) g *= A[0].v;
      else if (t >= A[A.length - 1].t) g *= A[A.length - 1].v;
      else {
        for (let i = 0; i < A.length - 1; i++) {
          if (t >= A[i].t && t <= A[i + 1].t) {
            const d = A[i + 1].t - A[i].t;
            g *= d <= 0 ? A[i + 1].v : A[i].v + (A[i + 1].v - A[i].v) * ((t - A[i].t) / d);
            break;
          }
        }
      }
    }
    return g;
  }

  function trackSpan(tr) {
    let t0 = Infinity, t1 = -Infinity;
    try {
      for (const c of S.clips) {
        if (String(c.track) !== String(tr.id)) continue;
        if (c.type !== "audio" && !(c.type === "media" && (c.abuf || c.file || c.el)) && c.type !== "studio") continue;
        t0 = Math.min(t0, c.start); t1 = Math.max(t1, c.start + c.dur);
      }
    } catch (e) { }
    if (!isFinite(t0)) { t0 = 0; t1 = (typeof S !== "undefined" && S.dur) || 0; }
    return { t0, t1: Math.max(t1, t0 + 0.01) };
  }

  /* سلسلة المسار. بترجع {input, out, auto, trim, pan, an, nodes} */
  function buildChain(ctx, tr, opts) {
    opts = opts || {};
    const f = fxOf(tr);
    const nodes = [];
    let node = ctx.createGain();          // مدخل المسار (الكليبات بتوصل هنا)
    const input = node;
    if (f.hp > 0) {
      const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = f.hp; hp.Q.value = 0;
      node.connect(hp); node = hp; nodes.push(hp);
    }
    if (f.low || f.mid || f.high) {
      const lo = ctx.createBiquadFilter(); lo.type = "lowshelf"; lo.frequency.value = 200; lo.gain.value = f.low;
      const mid = ctx.createBiquadFilter(); mid.type = "peaking"; mid.frequency.value = 1200; mid.Q.value = 1; mid.gain.value = f.mid;
      const hi = ctx.createBiquadFilter(); hi.type = "highshelf"; hi.frequency.value = 4500; hi.gain.value = f.high;
      node.connect(lo); lo.connect(mid); mid.connect(hi); node = hi; nodes.push(lo, mid, hi);
    }
    if (f.deess > 0) {
      const ds = ctx.createBiquadFilter(); ds.type = "highshelf"; ds.frequency.value = 6200; ds.gain.value = -f.deess * 14;
      node.connect(ds); node = ds; nodes.push(ds);
    }
    if (f.comp > 0) {
      const cp = ctx.createDynamicsCompressor();
      cp.threshold.value = -10 - f.comp * 30; cp.ratio.value = 1 + f.comp * 11;
      cp.knee.value = 12; cp.attack.value = 0.006; cp.release.value = 0.2;
      node.connect(cp); node = cp; nodes.push(cp);
    }
    if (f.rev > 0) {
      const w = Math.min(1, f.rev);
      const dry = ctx.createGain(); dry.gain.value = 1 - w * 0.35;
      const wet = ctx.createGain(); wet.gain.value = w * 1.6;
      const pre = ctx.createDelay(1); pre.delayTime.value = 0.02;
      const cv = ctx.createConvolver(); cv.normalize = true;
      cv.buffer = irBuffer(ctx, 0.5 + w * 1.6);
      const mix = ctx.createGain(); mix.gain.value = 1;
      node.connect(dry); dry.connect(mix);
      node.connect(pre); pre.connect(cv); cv.connect(wet); wet.connect(mix);
      node = mix; nodes.push(dry, wet, pre, cv, mix);
    }
    const auto = ctx.createGain(); auto.gain.value = 1;
    node.connect(auto);
    const trim = ctx.createGain(); trim.gain.value = 1;
    auto.connect(trim);
    /* البانر بيتحط بس لما البان يبقى مش صفر: StereoPanner على مصدر مونو
       بينزل 3dB حتى عند المنتصف، وده كان هيخلي الصوت المصدَّر أخفض من
       الأصل حتى لو المستخدم لمسش حاجة. pan=0 معناها «من غير بانر» حرفيًا. */
    const wantPan = Math.abs(num(tr.pan, 0)) > 1e-4;
    const pan = (wantPan && ctx.createStereoPanner) ? ctx.createStereoPanner() : null;
    let tail = trim;
    if (pan) { trim.connect(pan); tail = pan; }
    /* العدّاد بيتحط في مسار الصوت نفسه (مش تفريعة جانبية): التحليل بيتم
       لما يكون العقدة جزء من المسار اللي بيوصل للمخرج. */
    const an = ctx.createAnalyser ? ctx.createAnalyser() : null;
    let outNode = tail;
    if (an) { an.fftSize = 512; an.smoothingTimeConstant = 0.5; tail.connect(an); outNode = an; }
    /* الدك: عقدة مكسب في آخر السلسلة، منحناها بيتحسب من مسار المُشغِّل */
    let duckG = null;
    if (duckCfg(tr)) { duckG = ctx.createGain(); duckG.gain.value = 1; outNode.connect(duckG); outNode = duckG; nodes.push(duckG); }
    return { input, auto, trim, pan, an, out: outNode, nodes, fx: f, duck: duckG };
  }

  function soloActive() {
    try { return (S.tracks || []).some(t => t.solo); } catch (e) { return false; }
  }
  function trackOn(tr) {
    const solo = soloActive();
    return solo ? !!tr.solo : !tr.mute;
  }
  function trimValue(tr) {
    return clamp(num(tr.vol, 1), 0, 2) * (trackOn(tr) ? 1 : 0);
  }

  /* جدولة مظروف المسار من لحظة معينة (نفس الأرقام في المعاينة والتصدير) */
  function scheduleEnv(gainParam, tr, fromT, dur, ctxNow, span) {
    try {
      gainParam.cancelScheduledValues(ctxNow);
      const fi = num(tr.afi, 0), fo = num(tr.afo, 0), A = tr.autos;
      if (!fi && !fo && (!A || !A.length)) { gainParam.setValueAtTime(1, ctxNow); return; }
      const N = Math.min(900, Math.max(8, Math.round(dur * 40)));
      const curve = new Float32Array(N);
      for (let i = 0; i < N; i++) curve[i] = envAt(tr, fromT + (dur * i) / (N - 1), span);
      gainParam.setValueAtTime(curve[0], ctxNow);
      gainParam.setValueCurveAtTime(curve, ctxNow, Math.max(0.05, dur));
    } catch (e) {
      try { gainParam.setValueAtTime(1, ctxNow); } catch (_) { }
    }
  }

  /* ------------------------------------------------------------------
     3.5) الدك (ducking): الموسيقى تنزل لوحدها تحت الكلام.
     المنحنى بيتحسب من عينات مسار المُشغِّل نفسه (مش تقدير)، وبيتطبّق
     كـGainNode على مسار الموسيقى — نفس الدالة بالظبط في المعاينة والتصدير.
     ------------------------------------------------------------------ */
  function duckCfg(tr) {
    const d = (tr && tr.duck) || null;
    if (!d || !d.on) return null;
    const amount = clamp(num(d.amount, 0.7), 0, 1);
    const depth = amount * 18;                    /* أقصى خفض ١٨ dB */
    if (depth < 0.5) return null;
    return { by: d.by == null ? '' : String(d.by), depth: depth, thr: num(d.thr, -38) };
  }
  /* منحنى مكسب بنفس طول المدى: بلوك كل ١٠ مللي، بيهبط لما المُشغِّل بيتكلم
     وبيرجع ببطء بعده. مصفوفة أرقام — مفيش عشوائية، فالتصدير = المعاينة. */
  function duckCurve(tr, t0, dur) {
    const cfg = duckCfg(tr);
    if (!cfg || !(dur > 0)) return null;
    const nb = Math.max(2, Math.min(4000, Math.round(dur * 100)));
    const lvl = new Float32Array(nb);
    const trig = (S.clips || []).filter(c => String(c.track) === cfg.by && (c.type === "audio" || c.type === "media"));
    for (const c of trig) {
      let b = null;
      try { b = (c.type === "audio") ? bufferOf(c) : (G && G.mediaBuffer ? G.mediaBuffer(c) : c.abuf); } catch (e) { b = null; }
      if (!b || !b.length) continue;
      const sr = b.sampleRate || 48000, sp = num(c.p && c.p.speed, 1) || 1;
      const d0 = b.getChannelData(0), d1 = b.numberOfChannels > 1 ? b.getChannelData(1) : d0;
      const blockLen = Math.max(1, Math.round((dur / nb) * sr));
      for (let i = 0; i < nb; i++) {
        const t = t0 + (dur * i) / (nb - 1);
        const lt = (t - num(c.start, 0)) * sp + num(c.p && c.p.in, 0);
        if (lt < 0 || lt >= num(c.dur, b.duration) * sp) continue;
        const s0 = Math.floor(lt * sr);
        let acc = 0, cnt = 0;
        for (let k = 0; k < blockLen; k++) {
          const idx = s0 + k;
          if (idx >= b.length) break;
          const v = (d0[idx] + d1[idx]) * 0.5;
          acc += v * v; cnt++;
        }
        if (cnt) { const r = Math.sqrt(acc / cnt); if (r > lvl[i]) lvl[i] = r; }
      }
    }
    const thr = Math.pow(10, cfg.thr / 20);
    const floor = Math.pow(10, -cfg.depth / 20);
    const atk = Math.exp(-1 / (0.03 * 100)), rel = Math.exp(-1 / (0.35 * 100));
    const out = new Float32Array(nb);
    let g = 1;
    for (let i = 0; i < nb; i++) {
      const tg = lvl[i] > thr ? floor : 1;
      g = tg < g ? atk * g + (1 - atk) * tg : rel * g + (1 - rel) * tg;
      out[i] = g;
    }
    return out;
  }
  function scheduleDuck(param, tr, t0, dur, when) {
    if (!param) return;
    const w = when || 0;
    try {
      param.cancelScheduledValues(w);
      const cv = duckCurve(tr, t0, dur);
      if (!cv) { param.setValueAtTime(1, w); return; }
      param.setValueAtTime(cv[0], w);
      param.setValueCurveAtTime(cv, w, Math.max(0.05, dur));
    } catch (e) { try { param.setValueAtTime(1, w); } catch (_) { } }
  }

  /* ------------------------------------------------------------------
     4) وصل المعاينة: audTrack / audTrackApply
     ------------------------------------------------------------------ */
  const LIVE = { chains: new Map(), gen: 0 };

  function liveChain(id) {
    const key = String(id);
    const tr = (S.tracks || []).find(t => String(t.id) === key) || { id: id };
    /* التوقيع بيشمل المؤثرات وحالة البان بس: الفيدر والكتم والسولو بيتطبقوا
       على trim على طول، فسحب الفيدر مش بيعيد بناء السلسلة (ومش بيعيد بناء
       الصدى) مع كل حركة ماوس. */
    const panOn = Math.abs(num(tr.pan, 0)) > 1e-4;
    const sig = JSON.stringify([fxOf(tr), panOn]);
    let o = LIVE.chains.get(key);
    if (o && o.sig === sig) return o;
    const a = (typeof ac === "function") ? ac() : new (window.AudioContext || window.webkitAudioContext)();
    const ch = buildChain(a, tr, {});
    ch.out.connect(typeof audBus === "function" ? audBus() : a.destination);
    if (o) { try { o.nodes.concat([o.auto, o.trim, o.pan, o.input]).forEach(n => { try { n.disconnect() } catch (e) { } }) } catch (e) { } }
    ch.sig = sig; ch.tr = tr; ch.ctx = a;
    ch.trim.gain.value = trimValue(tr);
    if (ch.pan) ch.pan.pan.value = clamp(num(tr.pan, 0), -1, 1);
    LIVE.chains.set(key, ch);
    /* العدّاد القديم بيقرأ من AUDP.trk — بنوصل التحليل بتاعنا هناك */
    try {
      const A = AUDPX();
      if (A && A.trk) A.trk.set(key, { g: ch.trim, an: ch.an, tr: tr });
    } catch (e) { }
    return ch;
  }

  const _audTrack = window.audTrack;
  window.audTrack = function (id) {
    try {
      const ch = liveChain(id);
      return { g: ch.input, an: ch.an, tr: ch.tr, chain: ch };
    } catch (e) {
      return _audTrack ? _audTrack(id) : { g: ac().createGain(), an: null, tr: {} };
    }
  };

  const _audTrackApply = window.audTrackApply;
  window.audTrackApply = function (tr) {
    try {
      const o = LIVE.chains.get(String(tr.id));
      if (o) {
        o.trim.gain.value = trimValue(tr);
        if (o.pan) o.pan.pan.value = clamp(num(tr.pan, 0), -1, 1);
        o.tr = tr;
      }
    } catch (e) { }
    try { if (_audTrackApply) _audTrackApply(tr); } catch (e) { }
  };

  function liveInvalidate() { LIVE.chains.forEach((o, k) => { const tr = (S.tracks || []).find(t => String(t.id) === k); if (tr) { try { o.trim.gain.value = trimValue(tr); } catch (e) { } } }); }

  /* جدولة المظروف عند التشغيل/السيك */
  function armEnvelopes(fromT) {
    const a = (typeof ac === "function") ? ac() : null;
    if (!a) return;
    const now = a.currentTime;
    const dur = Math.max(0.05, (S.dur || 0) - fromT);
    LIVE.chains.forEach((ch, k) => {
      const tr = ch.tr || {};
      scheduleEnv(ch.auto.gain, tr, fromT, dur, now, trackSpan(tr));
      if (ch.duck) scheduleDuck(ch.duck.gain, tr, fromT, dur, now);
    });
  }

  const _startAudio = window.startAudio;
  if (typeof _startAudio === "function") {
    window.startAudio = function (dest) {
      /* المسارات بتتغير بين تشغيل وتشغيل (كي فريمز/فيدر) — نعيد بناء اللي اتغير */
      try { LIVE.chains.forEach((o, k) => { const tr = (S.tracks || []).find(t => String(t.id) === k); if (tr) { const sig = JSON.stringify([fxOf(tr), Math.abs(num(tr.pan, 0)) > 1e-4]); if (sig !== o.sig) LIVE.chains.delete(k); } }); } catch (e) { }
      const r = _startAudio.apply(this, arguments);
      try { armEnvelopes(typeof S !== "undefined" ? S.t : 0); } catch (e) { }
      return r;
    };
  }

  window.GMAUD = {
    fxOf, fxActive, fxKeys: FXKEYS, envAt, trackSpan, buildChain, trimValue, trackOn,
    processBuffer, denoiseChannel, enhanceChannel, scheduleEnv, irBuffer, liveChain,
    duckCfg, duckCurve, scheduleDuck,
    invalidate: () => { LIVE.chains.forEach((o) => { try { o.nodes.forEach(n => n.disconnect()); } catch (e) { } }); LIVE.chains.clear(); },
    chains: LIVE.chains
  };
})();

/* =====================================================================
   الجزء التاني: بافر الكليب (إزالة ضوضاء/تحسين) + التصدير بنفس السلسلة
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;

  /* ---------- 1) إزالة الضوضاء والتحسين على مستوى الكليب ---------- */
  const _bufferOf = window.bufferOf;
  if (typeof _bufferOf === "function") {
    window.bufferOf = function (c) {
      const b = _bufferOf.apply(this, arguments);
      if (!b || !c || !c.p) return b;
      const dn = Math.max(0, Math.min(1, c.p.denoise || 0));
      const en = Math.max(0, Math.min(1, c.p.enhance || 0));
      if (!dn && !en) return b;
      const key = [dn, en, b.length, b.sampleRate, b.numberOfChannels].join("|");
      if (c._adnKey === key && c._adnBuf) return c._adnBuf;
      try {
        const out = G.processBuffer(b, { denoise: dn, enhance: en });
        c._adnBuf = out; c._adnKey = key;
        return out;
      } catch (e) {
        try { console.warn("audio17 process", e); } catch (_) { }
        return b;
      }
    };
  }
  /* لما يتغير إعداد الكليب، البافر المحسوب بيتشال */
  window.GMAUD.clipDirty = function (c) { if (c) { c._adnBuf = null; c._adnKey = null; c._adnBufM = null; c._adnKeyM = null; } };

  /* ---------- 2) الخلط للتصدير: نفس منطق b5 + سلسلة المسار ---------- */
  /* b9 بيلفّ renderAudioOffline بطبقة «تطبيع الجهارة» (rawRAO هو اللي جواه).
     عشان التطبيع يفضل شغال، إحنا بنحط نفسنا مكان rawRAO بالظبط، مش فوق
     الطبقة بتاعته. لو b9 مش موجود، بنلف الدالة زي ما هي. */
  const _renderAudioOffline = window.renderAudioOffline;
  const _rawBefore = (window.__EXPV3DBG && typeof window.__EXPV3DBG.rawRAO === "function") ? window.__EXPV3DBG.rawRAO : _renderAudioOffline;
  G.origRender = _rawBefore;   // للاختبار: مقارنة نسختنا بالأصل (من غير تطبيع الجهارة في الاتنين)
  G.rawBefore = _rawBefore;

  async function rawTrackRender(dur, sr, off) {
    off = off || 0;
    try {
      await ensureClipAudio();
    } catch (e) { }
    try {
      const n = Math.max(1, Math.ceil(dur * sr));
      const oc = new OfflineAudioContext(2, n, sr);
      let any = false;
      const master = oc.createGain();
      master.gain.value = (S.master == null ? 1 : Math.max(0, Math.min(2, S.master)));
      master.connect(oc.destination);
      const anySolo = S.tracks.some(t => t.solo);

      /* سلسلة لكل مسار (بتتبني مرة واحدة لكل تصدير) */
      const chains = new Map();
      const chainFor = (tr) => {
        const key = String(tr.id);
        if (chains.has(key)) return chains.get(key);
        let ch = null;
        try {
          ch = G.buildChain(oc, tr, {});
          ch.out.connect(master);
          ch.trim.gain.value = G.trimValue(tr);
          if (ch.pan) ch.pan.pan.value = Math.max(-1, Math.min(1, (typeof tr.pan === "number" ? tr.pan : 0)));
          const span = G.trackSpan(tr);
          G.scheduleEnv(ch.auto.gain, tr, off, Math.max(0.05, dur), 0, span);
          if (ch.duck) G.scheduleDuck(ch.duck.gain, tr, off, Math.max(0.05, dur), 0);
        } catch (e) { ch = null; }
        chains.set(key, ch);
        return ch;
      };

      /* أصوات أدوات الاستوديو (زي «وش بيتكلم»): كل أداة بتقدّم audioTrack(params) بنفسها */
      const stBuf = new Map();
      for (const c of S.clips) {
        if (c.type !== "studio" || !c.st || !c.st.tool) continue;
        try {
          const tl2 = (window.STC && STC.get) ? STC.get(c.st.tool) : null;
          if (tl2 && typeof tl2.audioTrack === "function") { const b2 = await tl2.audioTrack(c.st.params || {}); if (b2 && b2.length) stBuf.set(c.id, b2); }
        } catch (e) { }
      }

      for (const c of S.clips) {
        const isVid = c.type === "media" && c.abuf && !c.p.mute;
        const isStu = c.type === "studio" && stBuf.has(c.id);
        if (c.type !== "audio" && !isVid && !isStu) continue;
        const _tr = S.tracks.find(t => t.id === c.track);
        if (_tr && (_tr.mute || (anySolo && !_tr.solo))) continue;
        const b = c.type === "audio" ? bufferOf(c) : (isStu ? stBuf.get(c.id) : (G.mediaBuffer ? G.mediaBuffer(c) : c.abuf));
        if (!b) continue;
        any = true;
        const s = oc.createBufferSource(); s.buffer = b; s.playbackRate.value = c.p.speed || 1;
        const g = oc.createGain();
        const vol = (c.p.vol != null ? c.p.vol : (c.type === "audio" ? 0.5 : 1)) * (c.p.gain != null ? c.p.gain : 1) * ((c.st && c.st.params && c.st.params.gain) || 1);
        g.gain.value = vol;
        const sp0 = c.p.speed || 1, st = c.start - off, skip = Math.max(0, -st), when = Math.max(0, st);
        if (when >= dur) continue;
        const len = Math.min(c.dur * sp0 - skip, dur - when);
        if (len <= 0) continue;
        if (c.p.fi || c.p.fo || (c.p.autos && c.p.autos.length)) {
          const N = Math.min(800, Math.max(8, Math.round(c.dur * 40))), cv2 = new Float32Array(N);
          for (let q = 0; q < N; q++) { const _tt = c.dur * q / (N - 1); cv2[q] = vol * fadeG(c, _tt) * (typeof autoG === "function" ? autoG(c, _tt) : 1); }
          try { g.gain.setValueCurveAtTime(cv2, when, Math.max(0.05, Math.min(c.dur, dur - when))); } catch (e) { }
        }
        s.connect(g);
        let tail = g;
        if (c.p.pan) { const _p = oc.createStereoPanner(); _p.pan.value = Math.max(-1, Math.min(1, c.p.pan)); g.connect(_p); tail = _p; }
        const ch = _tr ? chainFor(_tr) : null;
        if (ch) tail.connect(ch.input); else tail.connect(master);
        s.start(when, (c.p.in || 0) * sp0 + skip, Math.max(0.01, len));
      }
      if (!any) { try { oc.close().catch(function () { }); } catch (_) { } return null; }
      const out = await oc.startRendering();
      if (S.limit !== false) {
        for (let ch = 0; ch < out.numberOfChannels; ch++) {
          const d = out.getChannelData(ch); const th = 0.97;
          for (let i = 0; i < d.length; i++) {
            const v = d[i], av = v < 0 ? -v : v;
            if (av > th) { const k = th + (1 - th) * Math.tanh((av - th) / 0.03); d[i] = v < 0 ? -k : k; }
          }
        }
      }
      try { oc.close().catch(function () { }); } catch (_) { }
      return out;
    } catch (e) {
      try { console.warn("audio17 render fallback", e); } catch (_) { }
      if (typeof _rawBefore === "function") return await _rawBefore(dur, sr, off);
      throw e;
    }
  }

  /* مرحلة «تطبيع الجهارة» اللي b9 بيعملها فوق الخلط. إحنا حطينا نفسنا مكان
     الدالة اللي جوه الطبقة بتاعته، فبنكرر خطوتها هنا بنفس أدواتها المكشوفة
     (measureRange/applyGain) — عشان ميزان الجهارة يفضل شغال زي الأصل. */
  async function loudStage(buf, dur, sr, off) {
    try {
      const V3 = window.__EXPV3DBG, ST = window.EXPV3;
      if (!V3 || !ST || !ST.loud || !buf || !buf.length || typeof V3.measureRange !== "function") return buf;
      const ed = Math.max(0.05, dur || 0), t0 = Math.max(0, off || 0);
      const m = await V3.measureRange(ed, t0, sr, null);
      if (!m || m.lufs == null || !isFinite(m.lufs) || m.lufs < -60) return buf;
      let g = ST.target - m.lufs;
      if (g > 24) g = 24; if (g < -24) g = -24;
      G.loud = { lufs: +m.lufs.toFixed(2), gain: +g.toFixed(2) };
      try { console.log("[LOUD]", JSON.stringify({ lufs: G.loud.lufs, gain: G.loud.gain, ed: ed })); } catch (e) { }
      if (!g) return buf;
      V3.applyGain(buf, g, ST.tp);
      return buf;
    } catch (e) {
      try { console.warn("audio17 loud", e); } catch (_) { }
      return buf;
    }
  }

  /* مؤثرات الكليب (٢٠ معالج في audiofx) كانت بتتحسب من طبقة لفّت
     renderAudioOffline قبل ما audio17 يلفّه، فكانت بتضيع من التصدير.
     دلوقتي بنحسبها هنا قبل أي رندر. */
  async function applyClipFx() {
    if (typeof fxApply !== "function" || typeof fxHas !== "function") return 0;
    let n = 0;
    for (const c of (S.clips || [])) {
      try {
        if (!c || !c.p || !fxHas(c.p.fx)) continue;
        const key = JSON.stringify(fxNorm(c.p.fx));
        if (c._fxkey === key && c._fxbuf) continue;
        await fxApply(c, true); n++;
      } catch (e) { }
    }
    return n;
  }
  G.applyClipFx = applyClipFx;
  window.renderAudioOffline = async function (dur, sr, off) {
    try { await applyClipFx(); } catch (e) { }
    const b = await rawTrackRender(dur, sr, off);
    return loudStage(b, dur, sr, off);
  };
  G.rawRender = rawTrackRender;

  try {
    if (window.__EXPV3DBG && typeof window.__EXPV3DBG.rawRAO === "function") {
      window.__EXPV3DBG.rawRAO = rawTrackRender;   // القياس بيقيس الصوت قبل التطبيع
    }
  } catch (e) { }

  /* ---------- 3) WAV: من بافر لملف ---------- */
  G.bufferToWav = function (ab) {
    const ch = Math.min(2, ab.numberOfChannels), n = ab.length, bytes = n * ch * 2;
    const buf = new ArrayBuffer(44 + bytes), dv = new DataView(buf);
    const ws = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
    ws(0, "RIFF"); dv.setUint32(4, 36 + bytes, true); ws(8, "WAVE"); ws(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, ab.sampleRate, true); dv.setUint32(28, ab.sampleRate * ch * 2, true);
    dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); ws(36, "data"); dv.setUint32(40, bytes, true);
    const chs = []; for (let c = 0; c < ch; c++) chs.push(ab.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < ch; c++) {
        let v = Math.max(-1, Math.min(1, chs[c][i]));
        dv.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2;
      }
    }
    return new Blob([buf], { type: "audio/wav" });
  };

  /* ---------- 4) تصدير مسار واحد (stem) ---------- */
  G.renderStem = async function (trackId, sr) {
    sr = sr || 48000;
    const tr = (S.tracks || []).find(t => String(t.id) === String(trackId));
    if (!tr) return null;
    await ensureClipAudio();
    const dur = S.dur || 0, n = Math.max(1, Math.ceil(dur * sr));
    const oc = new OfflineAudioContext(2, n, sr);
    const master = oc.createGain(); master.gain.value = 1; master.connect(oc.destination);
    const ch = G.buildChain(oc, tr, {});
    ch.out.connect(master);
    ch.trim.gain.value = Math.max(0, Math.min(2, typeof tr.vol === "number" ? tr.vol : 1));
    if (ch.pan) ch.pan.pan.value = Math.max(-1, Math.min(1, typeof tr.pan === "number" ? tr.pan : 0));
    G.scheduleEnv(ch.auto.gain, tr, 0, Math.max(0.05, dur), 0, G.trackSpan(tr));
    let any = false;
    for (const c of S.clips) {
      if (String(c.track) !== String(trackId)) continue;
      if (c.type !== "audio" && !(c.type === "media" && c.abuf)) continue;
      const b = c.type === "audio" ? bufferOf(c) : (G.mediaBuffer ? G.mediaBuffer(c) : c.abuf);
      if (!b) continue;
      any = true;
      const s = oc.createBufferSource(); s.buffer = b; s.playbackRate.value = c.p.speed || 1;
      const g = oc.createGain();
      const vol = (c.p.vol != null ? c.p.vol : (c.type === "audio" ? 0.5 : 1)) * (c.p.gain != null ? c.p.gain : 1);
      g.gain.value = vol;
      const sp0 = c.p.speed || 1, when = Math.max(0, c.start);
      if (when >= dur) continue;
      const len = Math.min(c.dur * sp0, dur - when);
      if (len <= 0) continue;
      if (c.p.fi || c.p.fo || (c.p.autos && c.p.autos.length)) {
        const N = Math.min(800, Math.max(8, Math.round(c.dur * 40))), cv2 = new Float32Array(N);
        for (let q = 0; q < N; q++) { const _tt = c.dur * q / (N - 1); cv2[q] = vol * fadeG(c, _tt) * (typeof autoG === "function" ? autoG(c, _tt) : 1); }
        try { g.gain.setValueCurveAtTime(cv2, when, Math.max(0.05, Math.min(c.dur, dur - when))); } catch (e) { }
      }
      s.connect(g);
      let tail = g;
      if (c.p.pan) { const _p = oc.createStereoPanner(); _p.pan.value = Math.max(-1, Math.min(1, c.p.pan)); g.connect(_p); tail = _p; }
      tail.connect(ch.input);
      s.start(when, (c.p.in || 0) * sp0, Math.max(0.01, len));
    }
    if (!any) { try { oc.close().catch(function () { }); } catch (_) { } return null; }
    return await oc.startRendering();
  };
})();

/* =====================================================================
   الجزء التالت: واجهة الميكسر (بتلفّ audMixerBuild القديمة)
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const num = (v, d) => (typeof v === "number" && isFinite(v) ? v : d);
  const r2 = (v) => Math.round(v * 100) / 100;

  function injectCss() {
    if ($("#gmaudCss")) return;
    const st = document.createElement("style");
    st.id = "gmaudCss";
    st.textContent = `
#audMix{width:min(600px,96vw)!important;max-height:76vh!important;padding:12px!important;font-size:12px!important}
#audMix .gm-h{display:flex;align-items:center;gap:8px;margin:0 0 8px}
#audMix .gm-h b{flex:1;font-size:13px}
#audMix .gm-x{width:26px;height:26px;border-radius:8px;border:1px solid var(--ln);background:#0006;color:var(--tx);cursor:pointer}
#audMix .gm-mst{display:flex;align-items:center;gap:8px;padding:7px 0 9px;border-bottom:2px solid var(--ln)}
#audMix .gm-row{display:flex;flex-direction:column;gap:6px;padding:8px 0;border-bottom:1px solid var(--ln)}
#audMix .gm-l1{display:flex;align-items:center;gap:8px}
#audMix .gm-l2{display:flex;align-items:center;gap:8px}
#audMix .gm-lb{font:700 9.5px Cairo,sans-serif;color:var(--mu)}
#audMix .gm-nm{flex:0 0 92px;display:flex;flex-direction:column;gap:2px;font-weight:700}
#audMix .gm-nm i{font-style:normal;font-size:10px;color:var(--mu);font-weight:600}
#audMix .gm-f{flex:1;min-width:60px;accent-color:var(--ac)}
#audMix .gm-pan{flex:1 1 130px;min-width:110px;accent-color:var(--ac)}
#audMix .gm-b{flex:0 0 26px;height:24px;padding:0;border-radius:7px;border:1px solid var(--ln);background:#0006;color:var(--mu);font:800 10.5px Cairo,sans-serif;cursor:pointer}
#audMix .gm-b.on{background:var(--ac);border-color:var(--ac);color:#0b120e}
#audMix .gm-val{flex:0 0 40px;text-align:center;direction:ltr;font:700 10.5px ui-monospace,monospace;color:var(--mu)}
#audMix .gm-m{width:26px;height:30px;border:1px solid var(--ln);border-radius:4px;background:#0f1013}
#audMix .gm-tools{display:flex;gap:5px;flex-wrap:wrap}
#audMix .gm-tools button{padding:3px 8px;border-radius:7px;border:1px solid var(--ln);background:#0006;color:var(--tx);font:700 10.5px Cairo,sans-serif;cursor:pointer}
#audMix .gm-tools button.on{border-color:var(--ac);color:var(--ac)}
#audMix .gm-rack{display:none;gap:8px;flex-wrap:wrap;padding:8px;border:1px solid var(--ln);border-radius:10px;background:#00000038}
#audMix .gm-rack.on{display:flex}
#audMix .gm-fld{display:flex;align-items:center;gap:5px;font-size:10.5px;color:var(--mu)}
#audMix .gm-fld input{width:74px;accent-color:var(--ac)}
#audMix .gm-fld b{min-width:30px;text-align:center;direction:ltr;color:var(--tx);font:700 10.5px ui-monospace,monospace}
#audMix .gm-auto{display:none;flex-direction:column;gap:5px}
#audMix .gm-auto.on{display:flex}
#audMix .gm-cv{width:100%;height:56px;border:1px solid var(--ln);border-radius:8px;background:#0b0c10;touch-action:none;direction:ltr}
#audMix .gm-note{font-size:10px;color:var(--mu);line-height:1.6}
`;
    document.head.appendChild(st);
  }

  function tracksForMix() {
    try {
      return (S.tracks || []).filter(t => t.k === "audio" || S.clips.some(c => c.track === t.id && (c.type === "audio" || (c.type === "media" && c.abuf))));
    } catch (e) { return []; }
  }

  function dbLabel(v) {
    if (v <= 0.0001) return "-∞";
    const db = 20 * Math.log10(v);
    return (db >= 0 ? "+" : "") + db.toFixed(1);
  }

  function paintMeters() {
    document.querySelectorAll("#audMix canvas.gm-m[data-an]").forEach(cv => {
      let o = null;
      try { const A = window.__gmAudp ? window.__gmAudp() : null; o = A && A.trk ? A.trk.get(String(cv.dataset.an)) : null; } catch (e) { }
      const g = cv.getContext("2d"), W = cv.width, H = cv.height;
      g.clearRect(0, 0, W, H);
      g.fillStyle = "#0f1013"; g.fillRect(0, 0, W, H);
      if (!o || !o.an) return;
      const d = new Float32Array(o.an.fftSize); o.an.getFloatTimeDomainData(d);
      let pk = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
      const h = Math.max(0, Math.min(1, (20 * Math.log10(pk || 1e-6) + 60) / 60));
      g.fillStyle = pk > 0.89 ? "#ff5d8f" : pk > 0.6 ? "#ffd166" : "#3fd9a0";
      g.fillRect(1, H * (1 - h), W - 2, H * h);
    });
  }

  /* ---------- رَك الدك ---------- */
  function duckBuild(rack, tr, btn) {
    const d = Object.assign({ on: false, by: "", amount: 0.7, thr: -38 }, tr.duck || {});
    const others = (S.tracks || []).filter(t => String(t.id) !== String(tr.id));
    rack.innerHTML = `
      <label class="gm-fld">المصدر (الكلام)
        <select data-dby style="background:#0006;color:var(--tx);border:1px solid var(--ln);border-radius:6px;padding:3px">
          ${others.map(t => `<option value="${t.id}"${String(d.by) === String(t.id) ? " selected" : ""}>${t.n || t.id}</option>`).join("")}
        </select>
      </label>
      <label class="gm-fld">مقدار الخفض
        <input type="range" data-dam min="0" max="1" step="0.05" value="${d.amount}">
        <b data-dv>${Math.round(d.amount * 18)} dB</b>
      </label>
      <div class="gm-note" style="width:100%">الموسيقى تنزل تلقائيًا وقت الكلام وترجع بعده. الحساب من صوت المسار نفسه، والمعاينة والتصدير بنفس الأرقام.</div>`;
    const sel = $("[data-dby]", rack), am = $("[data-dam]", rack), dv = $("[data-dv]", rack);
    const apply = () => {
      tr.duck = Object.assign({}, tr.duck, { on: true, by: sel.value, amount: +am.value });
      dv.textContent = Math.round((+am.value) * 18) + " dB";
      try { S.dirty = true; } catch (e) { }
      /* السلسلة بتحتاج إعادة بناء عشان عقدة الدك تظهر */
      try { G.invalidate(); } catch (e) { }
      try { if (S.playing) { pause(); play(); } } catch (e) { }
    };
    sel.onchange = apply; am.oninput = apply;
  }

  /* ---------- صف المسار ---------- */
  function strip(tr) {
    const vol = num(tr.vol, 1), pan = num(tr.pan, 0);
    const row = document.createElement("div");
    row.className = "gm-row"; row.dataset.id = tr.id;
    row.innerHTML = `
      <div class="gm-l1">
        <div class="gm-nm">${tr.n || "صوت"}<i>${Math.round(vol * 100)}%</i></div>
        <input class="gm-f" type="range" min="0" max="150" step="1" value="${Math.round(vol * 100)}" title="مستوى المسار">
        <span class="gm-val">${dbLabel(vol)}</span>
        <canvas class="gm-m" width="22" height="30" data-an="${tr.id}"></canvas>
      </div>
      <div class="gm-l2" style="direction:ltr">
        <span class="gm-lb">ش</span>
        <input class="gm-pan" type="range" min="-100" max="100" step="1" value="${Math.round(pan * 100)}" title="بان: -100 شمال / +100 يمين">
        <span class="gm-lb">ي</span>
        <span class="gm-val" data-panv="1">${Math.round(pan * 100)}</span>
        <button class="gm-b${tr.mute ? " on" : ""}" data-m="1" title="كتم">M</button>
        <button class="gm-b${tr.solo ? " on" : ""}" data-s="1" title="سولو">S</button>
      </div>
      <div class="gm-tools">
        <button data-fx="1" class="${G.fxActive(tr.fx) ? "on" : ""}">مؤثرات المسار</button>
        <button data-auto="1" class="${(tr.autos && tr.autos.length) || tr.afi || tr.afo ? "on" : ""}">أتمتة</button>
        <button data-dn="1" class="${num(tr.denoise, 0) ? "on" : ""}">إزالة ضوضاء</button>
        <button data-en="1" class="${num(tr.enhance, 0) ? "on" : ""}">تحسين الصوت</button>
        <button data-stem="1">WAV للمسار</button>
        <button data-duck="1" class="${(tr.duck && tr.duck.on) ? "on" : ""}">دك</button>
      </div>
      <div class="gm-rack"></div>
      <div class="gm-auto"></div>
      <div class="gm-rack gm-duck"></div>`;
    bindStrip(row, tr);
    return row;
  }

  function bindStrip(row, tr) {
    const f = $(".gm-f", row), nm = $(".gm-nm i", row), val = $(".gm-val", row);
    f.oninput = () => {
      tr.vol = (+f.value) / 100; nm.textContent = f.value + "%"; val.textContent = dbLabel(tr.vol);
      try { S.dirty = true; } catch (e) { }
      if (window.audTrackApply) audTrackApply(tr);
    };
    const p = $(".gm-pan", row);
    const pv = $("[data-panv]", row);
    p.oninput = () => { tr.pan = (+p.value) / 100; if (pv) pv.textContent = p.value; try { S.dirty = true; } catch (e) { } if (window.audTrackApply) audTrackApply(tr); };
    $("[data-m]", row).onclick = (e) => { tr.mute = !tr.mute; e.target.classList.toggle("on", !!tr.mute); try { S.dirty = true; } catch (x) { } (S.tracks || []).forEach(t => window.audTrackApply && audTrackApply(t)); };
    $("[data-s]", row).onclick = (e) => { tr.solo = !tr.solo; e.target.classList.toggle("on", !!tr.solo); try { S.dirty = true; } catch (x) { } (S.tracks || []).forEach(t => window.audTrackApply && audTrackApply(t)); };

    const rack = $(".gm-rack", row), auto = $(".gm-auto", row);
    /* الدك: الموسيقى تنزل لوحدها تحت الكلام. المصدر = مسار الكلام. */
    const bDuck = $("[data-duck]", row), duckRack = $(".gm-duck", row);
    if (bDuck && duckRack) bDuck.onclick = () => {
      const on = !(tr.duck && tr.duck.on);
      tr.duck = Object.assign({ by: "", amount: 0.7, thr: -38 }, tr.duck || {}, { on: on });
      if (!tr.duck.by) { const o2 = (S.tracks || []).find(t => String(t.id) !== String(tr.id)); if (o2) tr.duck.by = String(o2.id); }
      bDuck.classList.toggle("on", on);
      try { S.dirty = true; } catch (e) { }
      duckBuild(duckRack, tr, bDuck);
      duckRack.classList.toggle("on", on);
      try { if (S.playing) { pause(); play(); } } catch (e) { }
      try { toast(on ? "الدك شغّال: الموسيقى هتنزل تحت الكلام" : "الدك اتقفل"); } catch (e) { }
    };
    if (duckRack && tr.duck && tr.duck.on) duckBuild(duckRack, tr, bDuck);
    const bFx = $("[data-fx]", row), bAuto = $("[data-auto]", row), bDn = $("[data-dn]", row), bEn = $("[data-en]", row);
    bFx.onclick = () => { rack.classList.toggle("on"); if (rack.classList.contains("on")) rackBuild(rack, tr, bFx); };
    bAuto.onclick = () => { auto.classList.toggle("on"); if (auto.classList.contains("on")) autoBuild(auto, tr, bAuto); };
    bDn.onclick = () => { tr.denoise = num(tr.denoise, 0) > 0 ? 0 : 0.6; applyClipProc(tr); bDn.classList.toggle("on", num(tr.denoise, 0) > 0); };
    bEn.onclick = () => { tr.enhance = num(tr.enhance, 0) > 0 ? 0 : 0.7; applyClipProc(tr); bEn.classList.toggle("on", num(tr.enhance, 0) > 0); };
    $("[data-stem]", row).onclick = async (e) => {
      const b = e.target; b.disabled = true; b.textContent = "…";
      try {
        const ab = await G.renderStem(tr.id, 48000);
        if (!ab) { b.textContent = "مفيش صوت"; setTimeout(() => { b.textContent = "WAV للمسار"; b.disabled = false; }, 1500); return; }
        const blob = G.bufferToWav(ab);
        const a = document.createElement("a"); const u = URL.createObjectURL(blob);
        a.href = u; a.download = "stem-" + (tr.n || tr.id) + ".wav"; a.click();
        setTimeout(() => { try { URL.revokeObjectURL(u); } catch (x) { } }, 5000);
        b.textContent = "تم"; setTimeout(() => { b.textContent = "WAV للمسار"; b.disabled = false; }, 1500);
        try { toast("WAV للمسار: " + Math.round(blob.size / 1024) + " كيلوبايت"); } catch (x) { }
      } catch (err) { b.textContent = "خطأ"; b.disabled = false; }
    };
  }

  /* إزالة الضوضاء/التحسين على كل كليبات المسار */
  function applyClipProc(tr) {
    const dn = num(tr.denoise, 0), en = num(tr.enhance, 0);
    try { snap && snap(); } catch (e) { }
    (S.clips || []).forEach(c => {
      if (String(c.track) !== String(tr.id)) return;
      if (c.type !== "audio" && c.type !== "media") return;
      c.p = c.p || {};
      c.p.denoise = dn; c.p.enhance = en;
      G.clipDirty(c);
    });
    try { S.dirty = true; } catch (e) { }
    try { if (S.playing) { pause(); play(); } else { startAudio(); } } catch (e) { }
    try { toast(dn || en ? "المعالجة اتطبقت على كليبات المسار — هتتحسب في المعاينة والتصدير" : "المعالجة اتشالت من كليبات المسار"); } catch (e) { }
  }

  try { G.applyProc = applyClipProc; } catch (e) { }

  /* ---------- رَك المؤثرات (EQ / ضغط / صدى) ---------- */
  const FIELDS = [
    ["hp", "High-pass (Hz)", 0, 400, 10],
    ["low", "Low 200Hz (dB)", -18, 18, 1],
    ["mid", "Mid 1.2k (dB)", -18, 18, 1],
    ["high", "High 4.5k (dB)", -18, 18, 1],
    ["deess", "De-ess", 0, 1, 0.05],
    ["comp", "ضغط", 0, 1, 0.05],
    ["rev", "صدى", 0, 1, 0.05]
  ];
  function rackBuild(rack, tr, btn) {
    const f = G.fxOf(tr);
    rack.innerHTML = FIELDS.map(([k, label, mn, mx, st]) => `
      <label class="gm-fld">${label}
        <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${f[k]}">
        <b data-v="${k}">${k === "hp" ? Math.round(f[k]) : r2(f[k])}</b>
      </label>`).join("") + `
      <label class="gm-fld">إزالة ضوضاء
        <input type="range" data-proc="denoise" min="0" max="1" step="0.05" value="${num(tr.denoise, 0)}">
        <b data-pv="denoise">${Math.round(num(tr.denoise, 0) * 100)}%</b>
      </label>
      <label class="gm-fld">تحسين الصوت
        <input type="range" data-proc="enhance" min="0" max="1" step="0.05" value="${num(tr.enhance, 0)}">
        <b data-pv="enhance">${Math.round(num(tr.enhance, 0) * 100)}%</b>
      </label>
      <div class="gm-tools" style="width:100%">
        <button data-preset="voice">صوت واضح</button>
        <button data-preset="dialogue">حوار</button>
        <button data-preset="music">موسيقى</button>
        <button data-preset="off">صفر</button>
        <span class="gm-note" style="flex:1">المؤثرات دي بتشتغل أونلاين على المسار: نفس العقد في المعاينة والتصدير.</span>
      </div>`;
    rack.querySelectorAll("input[data-k]").forEach(inp => {
      inp.oninput = () => {
        const k = inp.dataset.k;
        tr.fx = tr.fx || {};
        tr.fx[k] = +inp.value;
        const v = rack.querySelector(`b[data-v="${k}"]`);
        if (v) v.textContent = k === "hp" ? Math.round(+inp.value) : r2(+inp.value);
        btn.classList.toggle("on", G.fxActive(tr.fx));
        try { S.dirty = true; } catch (e) { }
        rebuildLive(tr);
      };
    });
    /* شدة إزالة الضوضاء والتحسين: السلايدر بيعدّل، والمعالجة بتتحسب بعد ما
       تسيب الزرار (كل حركة كانت هتعيد معالجة الكليب من الأول). */
    rack.querySelectorAll("input[data-proc]").forEach(inp => {
      inp.oninput = () => {
        const k = inp.dataset.proc;
        tr[k] = +inp.value;
        const v = rack.querySelector(`b[data-pv="${k}"]`);
        if (v) v.textContent = Math.round(+inp.value * 100) + "%";
        try { S.dirty = true; } catch (e) { }
        clearTimeout(tr._procT);
        tr._procT = setTimeout(() => { applyClipProc(tr); rackBuild(rack, tr, btn); }, 320);
      };
    });
    rack.querySelectorAll("[data-preset]").forEach(b => {
      b.onclick = () => {
        const P = {
          voice: { hp: 90, low: -2, mid: 3, high: 1, deess: 0.35, comp: 0.4, rev: 0.06 },
          dialogue: { hp: 110, low: -3, mid: 2.5, high: 0, deess: 0.25, comp: 0.55, rev: 0.03 },
          music: { hp: 25, low: 1.5, mid: -1, high: 1.5, deess: 0, comp: 0.2, rev: 0.12 },
          off: { hp: 0, low: 0, mid: 0, high: 0, deess: 0, comp: 0, rev: 0 }
        }[b.dataset.preset];
        tr.fx = Object.assign({}, P);
        rackBuild(rack, tr, btn);
        try { S.dirty = true; } catch (e) { }
        rebuildLive(tr);
        try { toast("بريسيت المؤثرات: " + b.textContent); } catch (e) { }
      };
    });
  }

  function rebuildLive(tr) {
    try {
      G.chains.delete(String(tr.id));
      if (S.playing) { pause(); play(); } else { startAudio(); }
    } catch (e) { }
    try { (S.tracks || []).forEach(t => window.audTrackApply && audTrackApply(t)); } catch (e) { }
  }

  /* ---------- محرر الأتمتة: فيد + كي فريمز ---------- */
  function autoBuild(box, tr, btn) {
    const span = G.trackSpan(tr);
    box.innerHTML = `
      <div class="gm-tools">
        <label class="gm-fld">فيد داخلي <input type="range" data-a="afi" min="0" max="5" step="0.1" value="${num(tr.afi, 0)}"><b data-av="afi">${num(tr.afi, 0)}</b></label>
        <label class="gm-fld">فيد خارجي <input type="range" data-a="afo" min="0" max="5" step="0.1" value="${num(tr.afo, 0)}"><b data-av="afo">${num(tr.afo, 0)}</b></label>
        <button data-clear="1">امسح الكي فريمز</button>
      </div>
      <canvas class="gm-cv"></canvas>
      <div class="gm-note">دوس على الخط تضيف نقطة، اسحبها تعدّل المستوى، Alt+كليك تشيلها. المحور من بداية المسار (${span.t0.toFixed(2)}ث) لآخره (${span.t1.toFixed(2)}ث).</div>`;
    const cv = $("canvas", box);
    const draw = () => {
      const g = cv.getContext("2d"), W = cv.width = cv.clientWidth * 2, H = cv.height = 112;
      g.clearRect(0, 0, W, H);
      g.strokeStyle = "#ffffff18"; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
      const px = t => ((t - span.t0) / Math.max(0.01, span.t1 - span.t0)) * W;
      const py = v => H - 8 - v * (H - 16);
      g.strokeStyle = "var(--ac)"; g.strokeStyle = "#3fd9a0"; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i <= 120; i++) {
        const t = span.t0 + (span.t1 - span.t0) * i / 120;
        const x = px(t), y = py(G.envAt(tr, t, span));
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      (tr.autos || []).forEach(p => { g.fillStyle = "#ffd166"; g.beginPath(); g.arc(px(p.t), py(p.v), 6, 0, 7); g.fill(); });
    };
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    let drag = null;
    cv.addEventListener("pointerdown", e => {
      const p = pos(e);
      const T = span.t0 + p.x * (span.t1 - span.t0), V = Math.max(0, Math.min(1, 1 - (p.y * 112 - 8) / 96));
      const hit = (tr.autos || []).find(q => Math.abs(((q.t - span.t0) / Math.max(0.01, span.t1 - span.t0)) - p.x) < 0.02);
      if (e.altKey && hit) { tr.autos = tr.autos.filter(q => q !== hit); try { S.dirty = true; } catch (x) { } draw(); rebuildLive(tr); return; }
      if (hit) drag = hit;
      else { tr.autos = tr.autos || []; drag = { t: Math.max(0, T), v: V }; tr.autos.push(drag); tr.autos.sort((a, b) => a.t - b.t); }
      try { cv.setPointerCapture(e.pointerId); } catch (x) { }
      draw();
    });
    cv.addEventListener("pointermove", e => {
      if (!drag) return;
      const p = pos(e);
      drag.t = Math.max(0, span.t0 + p.x * (span.t1 - span.t0));
      drag.v = Math.max(0, Math.min(1, 1 - (p.y * 112 - 8) / 96));
      (tr.autos || []).sort((a, b) => a.t - b.t);
      draw();
    });
    cv.addEventListener("pointerup", () => { if (drag) { drag = null; try { S.dirty = true; } catch (x) { } rebuildLive(tr); } });
    cv.addEventListener("contextmenu", e => e.preventDefault());
    box.querySelectorAll("input[data-a]").forEach(inp => {
      inp.oninput = () => {
        const k = inp.dataset.a;
        tr[k] = +inp.value;
        const b = box.querySelector(`b[data-av="${k}"]`); if (b) b.textContent = inp.value;
        btn.classList.toggle("on", true);
        draw(); rebuildLive(tr);
      };
    });
    $("[data-clear]", box).onclick = () => { tr.autos = []; draw(); rebuildLive(tr); try { S.dirty = true; } catch (x) { } };
    setTimeout(draw, 30);
  }

  /* ---------- بناء الميكسر ---------- */
  function buildMixer() {
    injectCss();
    const el = document.getElementById("audMix");
    if (!el) return;
    const trs = tracksForMix();
    const master = num(S.master, 1);
    el.innerHTML = `
      <div class="gm-h"><b>ميكسر الصوت — مسار لكل شريط</b>
        <button class="gm-x" id="gmClose" title="قفل">✕</button></div>
      <div class="gm-mst">
        <div class="gm-nm">الماستر<i id="gmMstV">${Math.round(master * 100)}%</i></div>
        <input class="gm-f" id="gmMst" type="range" min="0" max="150" step="1" value="${Math.round(master * 100)}">
        <button class="gm-b${S.limit === false ? "" : " on"}" id="gmLim" title="محدد الذروة">L</button>
        <button class="gm-tools" style="border:0;background:none;padding:0"><button id="gmLufs">قياس LUFS</button><button id="gmNorm">تطبيع -14</button></button>
        <span class="gm-val" id="gmLufsV">—</span>
      </div>
      <div id="gmStrips"></div>
      ${trs.length ? "" : '<p class="gm-note">مفيش مسارات صوت في المشروع. ضيف كليب صوت أو فيديو فيه صوت.</p>'}
      <p class="gm-note">الفيدر والبان والكتم والسولو والمؤثرات والأتمتة بيدخلوا التصدير زي المعاينة بالظبط.
      إزالة الضوضاء والتحسين بيتحسبوا على عينات الكليب، فالصوت المصدَّر هو نفسه اللي سمعته.</p>`;
    const strips = $("#gmStrips", el);
    trs.forEach(tr => strips.appendChild(strip(tr)));
    $("#gmClose", el).onclick = () => { el.style.display = "none"; };
    const ms = $("#gmMst", el);
    ms.oninput = () => {
      S.master = (+ms.value) / 100;
      $("#gmMstV", el).textContent = ms.value + "%";
      try { S.dirty = true; } catch (e) { }
      try { const A = window.__gmAudp ? window.__gmAudp() : null; if (A && A.bus) A.bus.gain.value = S.master; } catch (e) { }
    };
    $("#gmLim", el).onclick = (e) => { S.limit = S.limit === false; e.target.classList.toggle("on", S.limit !== false); try { S.dirty = true; } catch (x) { } };
    $("#gmLufs", el).onclick = async () => {
      const v = $("#gmLufsV", el); v.textContent = "…";
      try { const r = await audMeasureLufs(); if (r) v.textContent = r.lufs + " LUFS"; } catch (e) { v.textContent = "—"; }
    };
    $("#gmNorm", el).onclick = async () => {
      const v = $("#gmLufsV", el); v.textContent = "…";
      try { const r = await audNormalize(-14); if (r) { v.textContent = r.lufs + " LUFS"; buildMixer(); } } catch (e) { v.textContent = "—"; }
    };
    if (!window.__gmMeterT) window.__gmMeterT = setInterval(paintMeters, 60);
    setTimeout(paintMeters, 120);
  }

  try { window.audMixerBuild = buildMixer; } catch (e) { }

  /* زر الميكسر في شريط النقل لو مش موجود */
  function mountBtn() {
    const ctl = document.getElementById("ctl");
    if (!ctl || document.getElementById("gmMixBtn")) return;
    const b = document.createElement("button");
    b.id = "gmMixBtn"; b.textContent = "ميكسر"; b.title = "ميكسر الصوت: مستوى/بان/كتم/سولو/مؤثرات/أتمتة";
    b.onclick = () => { try { audOpen(); } catch (e) { buildMixer(); } };
    const fps = document.getElementById("fps");
    ctl.insertBefore(b, fps || null);
  }
  try { addEventListener("load", mountBtn); setTimeout(mountBtn, 1200); setTimeout(mountBtn, 3000); } catch (e) { }

  /* ---------- أدوات الاختبار (بتتنادى من الهارنس بتاعنا) ---------- */
  G.mixerBuild = buildMixer;
  G.compareRenders = async function (sr) {
    sr = sr || 48000;
    const dur = S.dur;
    const mine = await (G.rawRender ? G.rawRender(dur, sr, 0) : window.renderAudioOffline(dur, sr, 0));
    const orig = await G.origRender(dur, sr, 0);
    if (!mine || !orig) return { ok: false, why: "no audio" };
    let maxd = 0, sum = 0, n = 0;
    const chs = Math.min(mine.numberOfChannels, orig.numberOfChannels);
    for (let c = 0; c < chs; c++) {
      const a = mine.getChannelData(c), b = orig.getChannelData(c);
      const len = Math.min(a.length, b.length);
      for (let i = 0; i < len; i++) { const d = Math.abs(a[i] - b[i]); if (d > maxd) maxd = d; sum += d * d; n++; }
    }
    return { ok: true, maxDiff: maxd, rmsDiff: Math.sqrt(sum / Math.max(1, n)), len: [mine.length, orig.length] };
  };
})();

/* =====================================================================
   الجزء الرابع: قياس الجهارة والتطبيع على الصوت الخام
   (الدالة العامة بترجع صوت مُطبَّع، فالقياس عليها كان بيقرا -16 دايمًا)
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;
  window.audMeasureLufs = async function () {
    try {
      if (typeof pause === "function") pause();
      const buf = await (G.rawRender ? G.rawRender(S.dur, 48000, 0) : renderAudioOffline(S.dur, 48000, 0));
      const r = (typeof audLufs === "function") ? audLufs(buf) : null;
      const el = document.getElementById("audLufsV");
      if (el) el.textContent = r ? (r.lufs + " LUFS · " + r.lra + " LU") : "—";
      const el2 = document.getElementById("gmLufsV");
      if (el2) el2.textContent = r ? (r.lufs + " LUFS") : "—";
      return r;
    } catch (e) { return null; }
  };
  window.audNormalize = async function (target) {
    target = target == null ? -14 : target;
    try {
      if (typeof pause === "function") pause();
      const raw = (d, s, o) => (G.rawRender ? G.rawRender(d, s, o) : renderAudioOffline(d, s, o));
      const before = await audLufs(await raw(S.dur, 48000, 0));
      if (!before || !isFinite(before.lufs)) return null;
      const gainDb = target - before.lufs;
      const cur = (S.master == null ? 1 : S.master);
      let next = cur * Math.pow(10, gainDb / 20);
      next = Math.max(0, Math.min(2, next));
      S.master = next; S.dirty = true;
      try { const A = window.__gmAudp ? window.__gmAudp() : null; if (A && A.bus) A.bus.gain.value = next; } catch (e) { }
      try { if (typeof audMixerBuild === "function") audMixerBuild(); } catch (e) { }
      const after = await audLufs(await raw(S.dur, 48000, 0));
      return { before: before.lufs, after: after ? after.lufs : null, lufs: after ? after.lufs : null, master: next };
    } catch (e) { return null; }
  };
})();

/* =====================================================================
   الجزء الخامس: صوت كليبات الفيديو يدخل الميكسر
   قبل كده الفيديو في المعاينة كان صوته طالع من عنصر <video> نفسه (بره
   Web Audio)، فالفيدر والكتم والسولو والمؤثرات مكانوش بيأثروا عليه،
   بينما التصدير بياخد صوته من الملف. يعني نفس المشروع كان بيطلع بصوت
   مختلف بين المعاينة والتصدير. هنا بنحوّل صوت العنصر جوه الـWeb Audio
   ونوصّله بسلسلة المسار، فبقى زي أي كليب صوت.
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;
  const WIRED = new WeakMap();   // عنصر الفيديو -> {node}

  function wire() {
    let a;
    try { a = ac(); } catch (e) { return; }
    for (const c of (S.clips || [])) {
      if (c.type !== "media" || !c.el || c.el.tagName !== "VIDEO") continue;
      let rec = WIRED.get(c.el);
      if (!rec) {
        try {
          rec = { node: a.createMediaElementSource(c.el) };
          WIRED.set(c.el, rec);
        } catch (e) { continue; }   // العنصر متوصّل قبل كده أو مش قابل للتوصيل
      }
      /* كليب عليه إزالة ضوضاء/تحسين: صوته بيتشغّل من البافر المعالَج،
         فعنصر الفيديو لازم يفضل مكتوم وإلا الصوت يتضاعف. */
      const usesBuf = !!c.p && ((c.p.denoise || 0) > 0 || (c.p.enhance || 0) > 0);
      if (usesBuf) {
        try { c.el.muted = true; } catch (e) { }
        if (c.__gmGain) { try { c.__gmGain.gain.value = 0; } catch (e) { } }
        continue;
      }
      try { c.el.muted = false; } catch (e) { }
      if (!c.__gmGain) {
        try { c.__gmGain = a.createGain(); rec.node.connect(c.__gmGain); } catch (e) { continue; }
      }
      const g = c.__gmGain, p = c.p || {};
      const vol = (p.vol != null ? p.vol : 1) * (p.gain != null ? p.gain : 1) * (p.mute ? 0 : 1);
      try { g.gain.value = vol; } catch (e) { }
      try { g.disconnect(); } catch (e) { }
      let dest = a.destination;
      try {
        const ch = (typeof audTrack === "function") ? audTrack(c.track) : null;
        if (ch && ch.g) dest = ch.g;
      } catch (e) { }
      try { g.connect(dest); } catch (e) { try { g.connect(a.destination); } catch (_) { } }
    }
  }

  const prev = window.startAudio;
  if (typeof prev === "function") {
    window.startAudio = function (dest) {
      const r = prev.apply(this, arguments);
      /* أثناء التسجيل (dest موجود) التطبيق بيعمل نسخة صوتية لوحده — منلمسش */
      if (!dest) { try { wire(); } catch (e) { } }
      return r;
    };
  }
  G.wireVideo = wire;
})();

/* =====================================================================
   الجزء السادس: إزالة الضوضاء والتحسين على كليبات الفيديو
   صوت الفيديو في التصدير جاي من الملف (abuf)، وفي المعاينة من عنصر
   <video> نفسه. عشان المعالجة تبان في الاتنين بنفس النتيجة:
   - التصدير بياخد البافر بعد المعالجة.
   - المعاينة، لو الكليب عليه معالجة، بتكتم عنصر الفيديو وبتشغّل البافر
     المعالَج بنفس اللحظة، فالمستخدم بيسمع نفس اللي هيتصدّر.
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;

  /* بافر الفيديو بعد المعالجة (أو الأصلي لو مفيش معالجة) */
  G.mediaBuffer = function (c) {
    if (!c || !c.abuf) return null;
    const dn = Math.max(0, Math.min(1, (c.p && c.p.denoise) || 0));
    const en = Math.max(0, Math.min(1, (c.p && c.p.enhance) || 0));
    if (!dn && !en) return c.abuf;
    const key = [dn, en, c.abuf.length, c.abuf.sampleRate].join("|");
    if (c._adnKeyM === key && c._adnBufM) return c._adnBufM;
    try {
      const out = G.processBuffer(c.abuf, { denoise: dn, enhance: en });
      c._adnBufM = out; c._adnKeyM = key;
      return out;
    } catch (e) {
      try { console.warn("audio17 media process", e); } catch (_) { }
      return c.abuf;
    }
  };

  const needsBuf = (c) => c && c.type === "media" && !!c.p && ((c.p.denoise || 0) > 0 || (c.p.enhance || 0) > 0);
  const active = [];
  function stopAll() { for (const s of active) { try { s.stop(); } catch (e) { } } active.length = 0; }

  function muteVideoAudio(on) {
    for (const c of (S.clips || [])) {
      if (!needsBuf(c) || !c.el) continue;
      try { c.el.muted = !!on; } catch (e) { }
    }
  }

  function startBufAudio() {
    let a; try { a = ac(); } catch (e) { return; }
    for (const c of (S.clips || [])) {
      if (!needsBuf(c)) continue;
      const p = c.p || {};
      if (p.mute) continue;
      const b = G.mediaBuffer(c);
      if (!b) { try { ensureClipAudio(); } catch (e) { } continue; }   // لسه بيتفك — المرة الجاية
      const end = c.start + c.dur;
      if (end <= S.t) continue;
      const sp = p.speed || 1;
      const off = Math.max(0, S.t - c.start) + (p.in || 0);
      if (off >= (b.duration || 0)) continue;
      const s = a.createBufferSource(); s.buffer = b; s.playbackRate.value = sp;
      const g = a.createGain();
      g.gain.value = (p.vol != null ? p.vol : 1) * (p.gain != null ? p.gain : 1);
      s.connect(g);
      let tail = g;
      if (p.pan) { const pn = a.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, p.pan)); g.connect(pn); tail = pn; }
      try {
        const ch = (typeof audTrack === "function") ? audTrack(c.track) : null;
        tail.connect(ch && ch.g ? ch.g : a.destination);
      } catch (e) { try { tail.connect(a.destination); } catch (_) { } }
      const when = a.currentTime + Math.max(0, c.start - S.t);
      const dur = Math.max(0.01, (c.dur - Math.max(0, S.t - c.start)) * sp);
      try { s.start(when, off * sp, dur); active.push(s); } catch (e) { }
    }
  }

  const prevStart = window.startAudio;
  if (typeof prevStart === "function") {
    window.startAudio = function (dest) {
      stopAll();
      muteVideoAudio(true);          // قبل ما العنصر يبدأ: مفيش صوت مزدوج
      const r = prevStart.apply(this, arguments);
      if (!dest) { try { startBufAudio(); } catch (e) { } }
      return r;
    };
  }
  const prevPause = window.pause;
  if (typeof prevPause === "function") {
    window.pause = function () {
      stopAll();
      try { muteVideoAudio(false); } catch (e) { }
      return prevPause.apply(this, arguments);
    };
  }
  G.startVideoAudio = startBufAudio;
})();

/* =====================================================================
   الجزء السابع: معالجة المسار بتتطبّق على أي كليب عليه — تلقائيًا
   في كمتازيا معالجة المسار ملك المسار: أي كليب عليه بياخدها من غير ما
   تلمس حاجة. هنا بنعمل نفس الحاجة: أول ما المسار يبقى عليه إزالة ضوضاء/
   تحسين، كل كليباته (القديمة والجديدة) بتاخد القيمة، واللي بيتنقل لمسار
   نضيف بيتشال منه.
   ===================================================================== */
(function () {
  "use strict";
  const G = window.GMAUD;
  if (!G) return;

  function syncTrack(tr) {
    const dn = +(tr.denoise || 0), en = +(tr.enhance || 0);
    const on = dn > 0 || en > 0;
    let changed = 0;
    for (const c of (S.clips || [])) {
      if (String(c.track) !== String(tr.id)) continue;
      if (c.type !== "audio" && c.type !== "media") continue;
      c.p = c.p || {};
      const curD = +(c.p.denoise || 0), curE = +(c.p.enhance || 0);
      if (on) {
        if (curD !== dn || curE !== en) {
          c.p.denoise = dn; c.p.enhance = en;
          c._procFrom = String(tr.id);
          G.clipDirty(c); changed++;
        }
      } else if (c._procFrom === String(tr.id) && (curD || curE)) {
        c.p.denoise = 0; c.p.enhance = 0;
        delete c._procFrom;
        G.clipDirty(c); changed++;
      }
    }
    return changed;
  }

  function syncAll() {
    let n = 0;
    for (const tr of (S.tracks || [])) n += syncTrack(tr);
    return n;
  }
  G.syncProc = syncAll;

  /* بعد أي إضافة/لصق/سحب/تراجع: التايم لاين بيتبني من جديد، فبنزامن معاه */
  const wrap = (name, after) => {
    const f = window[name];
    if (typeof f !== "function" || f.__gmSync) return;
    const w = function () { const r = f.apply(this, arguments); try { after(); } catch (e) { } return r; };
    w.__gmSync = 1;
    window[name] = w;
  };
  wrap("buildTL", syncAll);
  wrap("addClip", syncAll);
  setTimeout(() => { try { syncAll(); } catch (e) { } }, 1500);
})();
