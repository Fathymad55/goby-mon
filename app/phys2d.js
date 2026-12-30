/* phys2d.js — محرّك فيزياء 2D حقيقي داخل المحرر.
   الأساس: src/core-physics.js من universe-lab (أجسام صلبة، ارتداد، احتكاك كولوم، دوران)،
   معاد كتابته كوحدة واحدة في المحرر + طبقة زمن.

   المهم: المحاكاة بتتحسب مرة واحدة بخطوة ثابتة (bake) وبتتخزن، وبعد كده كل فريم بياخد
   حالته من المسار عند الزمن t — يعني الرسم دالة في t، مفيش حالة متتابعة بتتنقل بين الفريمات.
   النتيجة: المعاينة = التصدير، والـseek والقفز لأي وقت بيشتغلوا، وإعادة الرسم بنفس t
   بتطلع نفس الصورة بالحرف.

   الوحدات: كل الحساب في مساحة مطبَّعة [0..1] على عرض الكادر، فالبايك واحد للمعاينة
   (كانفس صغير) والتصدير (1080) — مفيش فرق بينهم ولا بايك تاني وقت التصدير. */
(function () {
  if (window.PHYS2D) return;

  /* ---------- عشوائية مثبتة بالبذرة ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- أشكال الماسك: مسار في إحداثيات محلية مركزها 0,0 ---------- */
  function maskPath(ctx, kind, w, h) {
    var x = -w / 2, y = -h / 2, i, a;
    ctx.beginPath();
    switch (kind) {
      case "circle":
        ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.2832); break;
      case "square":
        ctx.rect(x, y, w, h); break;
      case "rounded": {
        var r = Math.min(w, h) * 0.18;
        ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); break;
      }
      case "triangle":
        ctx.moveTo(0, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
      case "star": {
        var R = Math.min(w, h) / 2, r2 = R * 0.44, cx = 0, cy = 0;
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5;
          var rr = i % 2 ? r2 : R;
          var px = cx + Math.cos(a) * rr * (w / Math.min(w, h)), py = cy + Math.sin(a) * rr * (h / Math.min(w, h));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath(); break;
      }
      case "hex": {
        for (i = 0; i < 6; i++) {
          a = -Math.PI / 2 + i * Math.PI / 3;
          var hx = Math.cos(a) * w / 2, hy = Math.sin(a) * h / 2;
          i ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy);
        }
        ctx.closePath(); break;
      }
      default: ctx.rect(x, y, w, h);
    }
  }

  /* ---------- العنصر اللي جوه الماسك ---------- */
  function fontOf(p) { return (p.fontWeight || 900) + " " + 100 + "px " + (p.font || "Cairo") + ",sans-serif"; }

  function elemBox(p, W) {
    var ew = clamp(p.size || 0.42, 0.05, 1) * W;
    var kind = p.elem || "word";
    var ar = 1;
    if (kind === "image" || kind === "video") {
      var m = media(p);
      var w0 = 0, h0 = 0;
      try {
        if (m) { if (m.el && m.el.videoWidth) { w0 = m.el.videoWidth; h0 = m.el.videoHeight; }
          else if (m.el && m.el.naturalWidth) { w0 = m.el.naturalWidth; h0 = m.el.naturalHeight; }
          else if (m.el && m.el.width) { w0 = m.el.width; h0 = m.el.height; } }
      } catch (e) {}
      if (w0 && h0) ar = w0 / h0;
    } else if (kind === "shape") ar = 1;
    else ar = clamp(p.textAspect || 2.4, 0.4, 6);
    return { w: ew, h: ew / ar };
  }

  function media(p) {
    try {
      var list = (typeof S !== "undefined" && S && S.media) || [];
      if (!list.length) return null;
      if (p.media) { var f = list.find(function (x) { return x.name === p.media }); if (f) return f; }
      var want = p.elem === "video" ? "video" : "image";
      return list.find(function (x) { return x.kind === want }) || null;
    } catch (e) { return null; }
  }

  function drawElem(ctx, p, box, lt) {
    var kind = p.elem || "word";
    var w = box.w, h = box.h;
    if (kind === "shape") {
      ctx.fillStyle = p.color || "#FFD84D";
      ctx.beginPath();
      var s = p.shape || "circle";
      if (s === "rect") ctx.rect(-w / 2, -h / 2, w, h);
      else if (s === "star") { maskPath(ctx, "star", w, h); }
      else if (s === "triangle") { maskPath(ctx, "triangle", w, h); }
      else ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.2832);
      ctx.fill();
      return;
    }
    if (kind === "image" || kind === "video") {
      var m = media(p);
      if (m && m.el) {
        try {
          if (kind === "video") {
            var v = m.el;
            /* الفيديو بيتقدّم للزمن المطلوب عشان الفريم يبقى دالة في t (مش الفريم اللي صادف وقته) */
            if (v.readyState >= 2 && Math.abs((v.currentTime || 0) - lt) > 0.04 && !v.seeking) {
              try { v.currentTime = Math.max(0, lt); } catch (e) {}
            }
          }
          ctx.drawImage(m.el, -w / 2, -h / 2, w, h);
          return;
        } catch (e) {}
      }
      /* مفيش ميديا: بلوك ملوّن بدل ما العنصر يختفي من غير ما المستخدم يعرف */
      ctx.fillStyle = p.color || "#4E827D";
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = "#ffffffcc"; ctx.font = "700 " + Math.round(h * 0.16) + "px Cairo,sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(kind === "video" ? "اختار فيديو" : "اختار صورة", 0, 0);
      return;
    }
    /* كلمة */
    var txt = p.text || "افتكاسات";
    ctx.font = fontOf(p);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    var mw = 1;
    try { mw = ctx.measureText(txt).width || 1; } catch (e) {}
    var k = Math.min(w / mw, h / (100 * 0.82));
    ctx.save();
    ctx.scale(k, k);
    ctx.fillStyle = p.color || "#F8F7F2";
    try { ctx.fillText(txt, 0, 0); } catch (e) {}
    ctx.restore();
  }

  /* ---------- بايك المحاكاة ---------- */
  var CACHE = new Map(), CACHE_MAX = 10;

  function shardGrid(p, box, W) {
    var K = clamp(Math.round(p.shards || 7), 2, 40);
    var ar = box.w / box.h;
    var cols = Math.max(1, Math.round(Math.sqrt(K * ar))), rows = Math.max(1, Math.round(K / cols));
    var r = rng((p.seed || 1) * 7919 + 13);
    var xs = [0], ys = [0], i;
    for (i = 1; i < cols; i++) xs.push(i / cols + (r() - 0.5) * 0.5 / cols);
    for (i = 1; i < rows; i++) ys.push(i / rows + (r() - 0.5) * 0.5 / rows);
    xs.push(1); ys.push(1);
    var out = [];
    for (var cy = 0; cy < rows; cy++) for (var cx = 0; cx < cols; cx++) {
      var x0 = xs[cx], x1 = xs[cx + 1], y0 = ys[cy], y1 = ys[cy + 1];
      var cw = (x1 - x0) * box.w, ch = (y1 - y0) * box.h;
      /* مضلع القطعة في إحداثيات العنصر (مركزها 0,0) */
      var poly = [
        [x0 * box.w - box.w / 2, y0 * box.h - box.h / 2],
        [x1 * box.w - box.w / 2, y0 * box.h - box.h / 2],
        [x1 * box.w - box.w / 2, y1 * box.h - box.h / 2],
        [x0 * box.w - box.w / 2, y1 * box.h - box.h / 2]
      ];
      out.push({ poly: poly, cx: (x0 + x1) / 2 * box.w - box.w / 2, cy: (y0 + y1) / 2 * box.h - box.h / 2,
        rad: 0.5 * Math.hypot(cw, ch) / W, w: cw, h: ch });
    }
    return out;
  }

  function bake(p, W, H) {
    var key = JSON.stringify([p.elem, p.text, p.shape, p.mask, p.media, p.gravity, p.bounce, p.friction,
      p.impulse, p.spin, p.mode, p.count, p.shards, p.size, p.seed, p.dur, p.textAspect]);
    var hit = CACHE.get(key);
    if (hit) return hit;

    var dur = Math.max(0.2, p.dur || 3);
    var dt = 1 / 120, N = Math.ceil(dur / dt) + 1;
    var G = (p.gravity == null ? 1.8 : p.gravity);            /* ارتفاع شاشة/ث² */
    var e0 = clamp(p.bounce == null ? 0.45 : p.bounce, 0, 0.95);
    var mu = clamp(p.friction == null ? 0.35 : p.friction, 0, 1);
    var imp = p.impulse == null ? 2.2 : p.impulse;
    var spin = p.spin == null ? 2 : p.spin;
    var mode = p.mode || "fall";
    var box = elemBox(p, 1);                                   /* مطبَّع */
    var ground = 1 - 0.04, wallL = 0.02, wallR = 0.98;
    var r = rng((p.seed || 1) * 104729 + 7);

    var bodies = [], i, j;
    var shards = null;
    if (mode === "explode") {
      shards = shardGrid(p, box, 1);
      for (i = 0; i < shards.length; i++) {
        var sh = shards[i];
        var ang = Math.atan2(sh.cy, sh.cx) + (r() - 0.5) * 0.5;
        var sp = imp * 0.3 * (0.55 + 0.9 * r());
        bodies.push({ x: 0.5 + sh.cx, y: 0.5 + sh.cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.4,
          rad: Math.max(0.012, sh.rad), ang: 0, va: (r() - 0.5) * spin * 1.4, shard: sh, e: e0, mu: mu });
      }
    } else if (mode === "collide") {
      var n = clamp(Math.round(p.count || 5), 2, 24);
      for (i = 0; i < n; i++) {
        bodies.push({ x: 0.2 + (0.6 * (i + 0.5) / n) + (r() - 0.5) * 0.05, y: -0.08 - i * 0.16,
          vx: (r() - 0.5) * imp * 0.25, vy: imp * 0.15 * r(), rad: Math.max(0.02, box.w * 0.5),
          ang: (r() - 0.5) * 0.6, va: (r() - 0.5) * spin, shard: null, e: e0, mu: mu });
      }
    } else {
      bodies.push({ x: 0.5, y: 0.08, vx: imp * 0.02 * (r() - 0.5) * 2, vy: -imp * 0.1,
        rad: Math.max(0.02, Math.min(box.w, box.h) * 0.45), ang: 0, va: spin * 0.5, shard: null, e: e0, mu: mu });
    }

    var nb = bodies.length;
    var xs = new Float32Array(N * nb), ys = new Float32Array(N * nb), as = new Float32Array(N * nb);
    var impacts = [], touched = {};

    function put(k) { for (var q = 0; q < nb; q++) { xs[k * nb + q] = bodies[q].x; ys[k * nb + q] = bodies[q].y; as[k * nb + q] = bodies[q].ang; } }
    put(0);
    for (var s = 1; s < N; s++) {
      var t = s * dt;
      for (i = 0; i < nb; i++) {
        var b = bodies[i];
        b.vy += G * dt;
        b.vx *= (1 - 0.12 * dt); b.vy *= (1 - 0.06 * dt); b.va *= (1 - 0.5 * dt);
        b.x += b.vx * dt; b.y += b.vy * dt; b.ang += b.va * dt;
        /* الأرض */
        if (b.y + b.rad > ground) {
          b.y = ground - b.rad;
          if (b.vy > 0) {
            if (!touched[i] && b.vy > 0.35) { touched[i] = 1; impacts.push({ t: t, x: b.x, y: ground, v: b.vy, i: i }); }
            b.vy = -b.vy * b.e;
            if (Math.abs(b.vy) < 0.06) b.vy = 0;
          }
          /* احتكاك كولوم: بيبطّأ الانزلاق وبيحوّل الانزلاق لدوران */
          var vt = b.vx - b.va * b.rad;
          var dv = -Math.sign(vt) * Math.min(Math.abs(vt), mu * (1 + b.e) * G * dt * 1.6);
          b.vx += dv; b.va -= dv / Math.max(0.02, b.rad) * 0.5;
          b.vx *= (1 - mu * 0.9 * dt * 6);
        }
        if (b.x - b.rad < wallL) { b.x = wallL + b.rad; b.vx = Math.abs(b.vx) * b.e; b.va *= -0.7; }
        if (b.x + b.rad > wallR) { b.x = wallR - b.rad; b.vx = -Math.abs(b.vx) * b.e; b.va *= -0.7; }
      }
      /* تصادم جسم-جسم (دوائر): اندفاع مع ارتداد + احتكاك */
      for (i = 0; i < nb; i++) for (j = i + 1; j < nb; j++) {
        var A = bodies[i], B = bodies[j];
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), rr = A.rad + B.rad;
        if (d > 0 && d < rr) {
          var nx = dx / d, ny = dy / d, pen = rr - d;
          A.x -= nx * pen * 0.5; A.y -= ny * pen * 0.5; B.x += nx * pen * 0.5; B.y += ny * pen * 0.5;
          var rvx = B.vx - A.vx, rvy = B.vy - A.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            var e = Math.min(A.e, B.e), jn = -(1 + e) * vn / 2;
            A.vx -= jn * nx; A.vy -= jn * ny; B.vx += jn * nx; B.vy += jn * ny;
            var tx = -ny, ty = nx, vt2 = rvx * tx + rvy * ty;
            var jt = clamp(-vt2 / 2, -Math.abs(jn) * mu, Math.abs(jn) * mu);
            A.vx -= jt * tx; A.vy -= jt * ty; B.vx += jt * tx; B.vy += jt * ty;
            A.va += (r() - 0.5) * 1.2; B.va += (r() - 0.5) * 1.2;
          }
        }
      }
      put(s);
    }

    var out = { key: key, dt: dt, n: N, nb: nb, xs: xs, ys: ys, as: as, bodies: bodies, shards: shards,
      box: box, impacts: impacts, mode: mode, dur: dur, ground: ground };
    CACHE.set(key, out);
    if (CACHE.size > CACHE_MAX) CACHE.delete(CACHE.keys().next().value);
    return out;
  }

  function sample(bk, t) {
    var f = clamp(t / bk.dt, 0, bk.n - 1);
    var i0 = Math.floor(f), i1 = Math.min(bk.n - 1, i0 + 1), u = f - i0;
    var out = [];
    for (var q = 0; q < bk.nb; q++) {
      out.push({
        x: lerp(bk.xs[i0 * bk.nb + q], bk.xs[i1 * bk.nb + q], u),
        y: lerp(bk.ys[i0 * bk.nb + q], bk.ys[i1 * bk.nb + q], u),
        ang: lerp(bk.as[i0 * bk.nb + q], bk.as[i1 * bk.nb + q], u)
      });
    }
    return out;
  }

  /* ---------- الغبار: جزيئات محسوبة من الزمن (زي p2d) مش محاكاة ---------- */
  function drawDust(ctx, bk, t, W, H, p) {
    var amt = p.dust == null ? 0.7 : p.dust;
    if (amt <= 0.01) return;
    var per = Math.round(14 * amt) + 4;
    ctx.save();
    for (var k = 0; k < bk.impacts.length; k++) {
      var im = bk.impacts[k], age = t - im.t;
      if (age < 0 || age > 1.6) continue;
      var rr = rng((p.seed || 1) * 31 + k * 977);
      for (var i = 0; i < per; i++) {
        var dir = -Math.PI / 2 + (rr() - 0.5) * Math.PI * 1.35;
        var sp = 0.25 + rr() * 0.75;
        var vx = Math.cos(dir) * sp, vy = Math.sin(dir) * sp;
        var g = 1.9;
        var px = (im.x + vx * age) * W, py = (im.y + vy * age + 0.5 * g * age * age) * H;
        var life = 0.45 + rr() * 0.9;
        if (age > life) continue;
        var a = (1 - age / life) * 0.5 * amt;
        var rad = (0.004 + rr() * 0.012) * W * (1 + age * 1.6);
        var gr = ctx.createRadialGradient(px, py, 0, px, py, rad);
        gr.addColorStop(0, "rgba(255,246,222," + a.toFixed(3) + ")");
        gr.addColorStop(1, "rgba(255,246,222,0)");
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ---------- الرسم الكامل عند زمن lt ---------- */
  var stats = { bakes: 0, draws: 0, lastBakeMs: 0, lastDrawMs: 0 };
  function draw(ctx, p, lt, W, H) {
    var t0 = (window.performance || Date).now();
    if (p.bg && p.bg !== "#00000000" && p.bg !== "transparent") { ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); }
    var bk = bake(p, W, H);
    stats.bakes++;
    var st = sample(bk, Math.max(0, lt));
    var box = { w: bk.box.w * W, h: bk.box.h * H };
    var mask = p.mask || "none";
    var shadow = p.shadow == null ? 1 : p.shadow;

    /* ظل التماس على الأرض */
    if (shadow > 0.01) {
      for (var q = 0; q < st.length; q++) {
        var b0 = st[q], rad0 = bk.bodies[q].rad;
        var hgt = clamp((bk.ground - b0.y) / 0.6, 0, 1);
        var sa = (1 - hgt) * 0.34 * shadow * (bk.bodies[q].shard ? 0.45 : 1);
        if (sa <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = sa;
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.ellipse(b0.x * W, bk.ground * H + rad0 * H * 0.15, rad0 * W * (1.1 - hgt * 0.4), rad0 * H * 0.34 * (1 - hgt * 0.4), 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }

    for (var i = 0; i < st.length; i++) {
      var b = st[i], meta = bk.bodies[i];
      ctx.save();
      ctx.translate(b.x * W, b.y * H);
      ctx.rotate(b.ang);
      if (meta.shard) {
        /* القطعة: قص على مضلعها وبعدين رسم العنصر كامل جواها */
        ctx.beginPath();
        var poly = meta.shard.poly;
        for (var v = 0; v < poly.length; v++) {
          var px = poly[v][0] * W, py = poly[v][1] * H;
          v ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.closePath();
        ctx.clip();
        drawElem(ctx, p, box, Math.max(0, lt));
      } else {
        if (mask !== "none") { maskPath(ctx, mask, box.w, box.h); ctx.clip(); }
        drawElem(ctx, p, box, Math.max(0, lt));
      }
      ctx.restore();
    }
    drawDust(ctx, bk, Math.max(0, lt), W, H, p);
    stats.draws++;
    stats.lastDrawMs = (window.performance || Date).now() - t0;
  }

  window.PHYS2D = {
    draw: draw,
    bake: bake,
    sample: sample,
    stats: stats,
    clear: function () { CACHE.clear(); },
    masks: ["none", "circle", "square", "rounded", "triangle", "star", "hex"]
  };
})();
