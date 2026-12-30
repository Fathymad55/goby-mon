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


  /* ---------- تقطيع من شفافية الفن (بدل شبكة المربعات) ----------
     بنرسم العنصر مرة واحدة على كانفس صغير، بنقرا الشفافية، بنحط K بذرة متباعدة
     (farthest-point) جوه الشكل نفسه، وكل بكسل بيتنسب لأقرب بذرة (Voronoi).
     النتيجة: القطع بتمشي على شكل الفن — اللوجو بيتقطع على خطوطه مش على شبكة.
     كل قطعة بتتحفظ كصورة جاهزة (الفن مقصوص على خليتها) فالرسم بعد كده drawImage واحدة. */
  var ART = new Map(), ART_MAX = 6;

  /* ---------- اتجاه الضربة ونقطة الاصطدام ----------
     p.hitDir (بالدرجات، 0 = يمين، 90 = تحت في إحداثيات الشاشة) = الاتجاه اللي القطع بتطير فيه.
     نقطة الاصطدام = الحافة المقابلة لاتجاه الضربة (افتراضي)، أو p.hitX/p.hitY لو المستخدم حدّدها.
     لو hitDir مش موجود خالص → null، والمحرك بيرجع للسلوك القديم حرفيًا (مشاريع قديمة متتكسرش). */
  function hitInfo(p, box) {
    if (p.hitDir == null || !isFinite(+p.hitDir)) return null;
    var a = (+p.hitDir) * Math.PI / 180;
    var ux = Math.cos(a), uy = Math.sin(a);
    var f = clamp(p.focus == null ? 0.6 : +p.focus, 0, 1);
    var hx, hy;
    if (p.hitAt === "center" || (p.hitX != null && p.hitY != null)) {
      hx = p.hitX != null ? clamp(+p.hitX, 0, 1) : 0.5;
      hy = p.hitY != null ? clamp(+p.hitY, 0, 1) : 0.5;
    } else {
      var sx = Math.abs(ux) > 1e-4 ? 0.5 / Math.abs(ux) : Infinity;
      var sy = Math.abs(uy) > 1e-4 ? 0.5 / Math.abs(uy) : Infinity;
      var s = Math.min(sx, sy) * 0.9;
      hx = 0.5 - ux * s; hy = 0.5 - uy * s;
    }
    return { ux: ux, uy: uy, hx: hx, hy: hy, f: f };
  }

  function artCells(p, cut) {
    var key = JSON.stringify([p.elem, p.text, p.shape, p.color, p.media, p.shards, p.seed, cut, p.fontWeight, p.textAspect,
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX, p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus]);
    var hit = ART.get(key);
    if (hit) return hit;
    var box = elemBox(p, 1);
    var RW = 320, RH = Math.max(8, Math.round(RW * box.h / box.w));
    var art = document.createElement("canvas"); art.width = RW; art.height = RH;
    var ac = art.getContext("2d");
    /* العنصر بيترسم حوالين نقطة الأصل، فبننقل للأوسط قبل الرسم */
    ac.save(); ac.translate(RW / 2, RH / 2);
    drawElem(ac, p, { w: RW, h: RH }, 0);
    ac.restore();
    var img = ac.getImageData(0, 0, RW, RH).data;
    var K = clamp(Math.round(p.shards || 7), 2, 40);
    var pix = [];
    for (var y = 0; y < RH; y++) for (var x = 0; x < RW; x++) {
      if (img[(y * RW + x) * 4 + 3] > 128) pix.push([x, y]);
    }
    var res = { rw: RW, rh: RH, art: art, cells: [] };
    if (!pix.length) { ART.set(key, res); return res; }
    /* نقطة الاصطدام: لو المستخدم مختارش نقطة، بتتاخد من الحافة اللي في وش اتجاه الضربة
       (الحاجة اللي بتتضرب بتتضرب من برّه، مش من نصّها). لو مفيش hitDir → سلوك قديم بالظبط. */
    var H = hitInfo(p, box);
    /* بذور متباعدة: أول واحدة عند نقطة الاصطدام (أو مركز الشكل)، وكل واحدة بعدها أبعد نقطة
       عن أقرب بذرة — والاختيار بيترجّح ناحية نقطة الاصطدام عشان القطع تبقى أصغر هناك. */
    var sx = 0, sy = 0, i, j;
    for (i = 0; i < pix.length; i++) { sx += pix[i][0]; sy += pix[i][1]; }
    sx /= pix.length; sy /= pix.length;
    var bias = null, hpx = sx, hpy = sy;
    if (H && H.f > 0) {
      hpx = H.hx * RW; hpy = H.hy * RH;
      var dmax = 1e-6;
      bias = new Float64Array(pix.length);
      for (i = 0; i < pix.length; i++) {
        var bx = (pix[i][0] - hpx) / RW, by = (pix[i][1] - hpy) / RH;
        bias[i] = Math.sqrt(bx * bx + by * by);
        if (bias[i] > dmax) dmax = bias[i];
      }
      for (i = 0; i < pix.length; i++) bias[i] = 1 + 3.5 * H.f * (1 - bias[i] / dmax);
    }
    var seeds = [], best = -1, bi = 0;
    for (i = 0; i < pix.length; i++) {
      var d0 = (pix[i][0] - hpx) * (pix[i][0] - hpx) + (pix[i][1] - hpy) * (pix[i][1] - hpy);
      if (best < 0 || d0 < best) { best = d0; bi = i; }
    }
    seeds.push(pix[bi]);
    var mind = new Float64Array(pix.length);
    for (i = 0; i < pix.length; i++) mind[i] = (pix[i][0] - seeds[0][0]) ** 2 + (pix[i][1] - seeds[0][1]) ** 2;
    for (var s = 1; s < K; s++) {
      var far = -1, fi = 0;
      for (i = 0; i < pix.length; i++) { var sc0 = bias ? mind[i] * bias[i] : mind[i]; if (sc0 > far) { far = sc0; fi = i; } }
      seeds.push(pix[fi]);
      for (i = 0; i < pix.length; i++) {
        var dd = (pix[i][0] - seeds[s][0]) ** 2 + (pix[i][1] - seeds[s][1]) ** 2;
        if (dd < mind[i]) mind[i] = dd;
      }
    }
    /* انتساب + إحصاء كل خلية */
    var lab = new Int16Array(RW * RH).fill(-1);
    var cnt = new Float64Array(K), cxs = new Float64Array(K), cys = new Float64Array(K), rad = new Float64Array(K);
    for (i = 0; i < pix.length; i++) {
      var px = pix[i][0], py = pix[i][1], bn = 0, bd = Infinity;
      for (j = 0; j < K; j++) {
        var q = (px - seeds[j][0]) ** 2 + (py - seeds[j][1]) ** 2;
        if (q < bd) { bd = q; bn = j; }
      }
      lab[py * RW + px] = bn;
      cnt[bn]++; cxs[bn] += px; cys[bn] += py;
    }
    for (i = 0; i < pix.length; i++) {
      var k = lab[pix[i][1] * RW + pix[i][0]];
      var dx = pix[i][0] - cxs[k] / cnt[k], dy = pix[i][1] - cys[k] / cnt[k];
      var r = dx * dx + dy * dy;
      if (r > rad[k]) rad[k] = r;
    }
    for (var kk = 0; kk < K; kk++) {
      if (!cnt[kk]) continue;
      /* خليتها كقناع أبيض + صورة القطعة (الفن مقصوص عليها) */
      var mk = document.createElement("canvas"); mk.width = RW; mk.height = RH;
      var mc = mk.getContext("2d");
      var md = mc.createImageData(RW, RH);
      for (i = 0; i < RW * RH; i++) {
        if (lab[i] === kk) { md.data[i * 4] = 255; md.data[i * 4 + 1] = 255; md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = 255; }
      }
      mc.putImageData(md, 0, 0);
      /* تصحيح: كان الرسم بيحط القطعة في مكانها الأصلي جوه الكانفس، والجسم بيتحرك لمركز
         القطعة — فالقطعة كانت بتتباعد مرتين (مرة بالمركز ومرة بالرسم). بنزح الرسم عشان
         مركز القطعة يبقى وسط الكانفس. مقصور على المشاريع الجديدة (hitDir موجود) عشان
         المشاريع القديمة تفضل زي ما هي بالظبط. */
      var pc = document.createElement("canvas"); pc.width = RW; pc.height = RH;
      var pctx = pc.getContext("2d");
      var fixC = p.hitDir != null;
      var shx = fixC ? RW / 2 - (cxs[kk] / cnt[kk]) : 0;
      var shy = fixC ? RH / 2 - (cys[kk] / cnt[kk]) : 0;
      var mks = mk;
      if (fixC) {
        mks = document.createElement("canvas"); mks.width = RW; mks.height = RH;
        var mksc = mks.getContext("2d"); mksc.drawImage(mk, shx, shy);
      }
      pctx.drawImage(art, shx, shy);
      pctx.globalCompositeOperation = "destination-in";
      pctx.drawImage(mks, 0, 0);
      pctx.globalCompositeOperation = "source-over";
      res.cells.push({
        cx: (cxs[kk] / cnt[kk]) / RW, cy: (cys[kk] / cnt[kk]) / RH,
        rad: Math.sqrt(rad[kk]) / RW, mask: mks, piece: pc, n: cnt[kk]
      });
    }
    ART.set(key, res);
    if (ART.size > ART_MAX) ART.delete(ART.keys().next().value);
    return res;
  }

  /* ---------- كسر بشقوق حقيقية (بدل خلايا Voronoi) ----------
     الشق بيبدأ من نقطة الاصطدام وبيجري في خط في اتجاه برّه، بيتشعّب، وبيتحط عليه
     حلقة (أو حلقتين) كسر تانية — زي الزجاج. القطع هي المناطق المقفولة بين الشقوق،
     مش خلايا حوالين بذور. نفس المبدأ: البيك مرة واحدة، والرسم بيقرا بالزمن. */
  function crackCells(p) {
    var key = JSON.stringify(["crack", p.elem, p.text, p.shape, p.color, p.media, p.seed, p.fontWeight, p.textAspect,
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX,
      p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus, p.cracks == null ? null : p.cracks]);
    var hit = ART.get(key);
    if (hit) return hit;
    var box = elemBox(p, 1);
    var RW = 320, RH = Math.max(8, Math.round(RW * box.h / box.w));
    var art = document.createElement("canvas"); art.width = RW; art.height = RH;
    var ac = art.getContext("2d");
    ac.save(); ac.translate(RW / 2, RH / 2);
    drawElem(ac, p, { w: RW, h: RH }, 0);
    ac.restore();
    var img = ac.getImageData(0, 0, RW, RH).data;
    var res = { rw: RW, rh: RH, art: art, cells: [] };
    var solid = function (x, y) {
      if (x < 0 || y < 0 || x >= RW || y >= RH) return false;
      return img[(y * RW + x) * 4 + 3] > 128;
    };
    /* نقطة الاصطدام جوه الفن: لو الحافة بعيدة عن أي بكسل، نقرّبها لأقرب بكسل فن */
    var H = hitInfo(p, box);
    var ix = (H ? H.hx : 0.5) * RW, iy = (H ? H.hy : 0.5) * RH;
    if (!solid(Math.round(ix), Math.round(iy))) {
      var bd = Infinity, bx2 = ix, by2 = iy;
      for (var y0 = 0; y0 < RH; y0 += 2) for (var x0 = 0; x0 < RW; x0 += 2) {
        if (!solid(x0, y0)) continue;
        var d2 = (x0 - ix) * (x0 - ix) + (y0 - iy) * (y0 - iy);
        if (d2 < bd) { bd = d2; bx2 = x0; by2 = y0; }
      }
      if (bd < Infinity) { ix = bx2; iy = by2; }
    }
    var barrier = new Uint8Array(RW * RH);
    function mark(x, y) {
      var xi = Math.round(x), yi = Math.round(y);
      /* شكل + : سمك ٢ بكسل فعليًا — ٣×٣ كان بياكل ١٨٪ من اللوجو الرفيع */
      var off = [0, 0, -1, 0, 1, 0, 0, -1, 0, 1];
      for (var q = 0; q < off.length; q += 2) {
        var mx = xi + off[q], my = yi + off[q + 1];
        if (mx < 0 || my < 0 || mx >= RW || my >= RH) continue;
        barrier[my * RW + mx] = 1;
      }
    }
    function seg(x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, n = Math.max(1, Math.round(Math.hypot(dx, dy)));
      for (var k = 0; k <= n; k++) mark(x1 + dx * k / n, y1 + dy * k / n);
    }
    var rr2 = rng((p.seed || 1) * 7717 + 13);
    var base = H ? Math.atan2(H.uy, H.ux) : 0;      /* اتجاه الضربة */
    var rays = clamp(Math.round(p.cracks == null ? 7 : p.cracks), 3, 18);
    /* حدود الفن نفسه — الحلقات والشقوق بتتقاس عليه مش على كانفس الأداة */
    var ax0 = RW, ay0 = RH, ax1 = 0, ay1 = 0;
    for (var pi2 = 0; pi2 < RW * RH; pi2++) {
      if (img[pi2 * 4 + 3] <= 128) continue;
      var pxx = pi2 % RW, pyy = (pi2 - pxx) / RW;
      if (pxx < ax0) ax0 = pxx; if (pxx > ax1) ax1 = pxx;
      if (pyy < ay0) ay0 = pyy; if (pyy > ay1) ay1 = pyy;
    }
    var artW = Math.max(8, ax1 - ax0), artH = Math.max(8, ay1 - ay0);
    var artDiag = Math.hypot(artW, artH);
    function markS(x, y) { if (solid(Math.round(x), Math.round(y))) mark(x, y); }
    function segS(x1, y1, x2, y2) {
      var dx = x2 - x1, dy = y2 - y1, n = Math.max(1, Math.round(Math.hypot(dx, dy)));
      for (var k = 0; k <= n; k++) markS(x1 + dx * k / n, y1 + dy * k / n);
    }
    /* شق شعاعي: بيعدّي الفراغات في الفن (شق في الزجاج بيكمل عبر الفتحة)
       وبيقطع كل حاجة صلبة في طريقه، وبيمشي بخط متعرّج وبيتشعّب. */
    function ray(x, y, a, cap, depth) {
      var wob = (rr2() - 0.5) * 0.10, px = x, py = y, len = 0, gap = 0;
      var brAt = depth === 0 ? cap * (0.25 + 0.45 * rr2()) : Infinity;
      var brDone = false;
      while (len < cap) {
        a += wob + (rr2() - 0.5) * 0.09;
        var nx = px + Math.cos(a) * 1.6, ny = py + Math.sin(a) * 1.6;
        if (nx < 0 || ny < 0 || nx >= RW || ny >= RH) break;
        if (!solid(Math.round(nx), Math.round(ny))) { gap += 1.6; if (gap > artDiag * 0.35) break; }
        else { gap = 0; segS(px, py, nx, ny); }
        px = nx; py = ny; len += 1.6;
        if (!brDone && len >= brAt && depth < 2) {
          brDone = true;
          var side = rr2() < 0.5 ? -1 : 1;
          ray(px, py, a + side * (0.35 + 0.45 * rr2()), (cap - len) * 0.7, depth + 1);
        }
      }
    }
    for (var i = 0; i < rays; i++) {
      /* نص الشقوق في اتجاه الضربة، والباقي موزّع حواليه */
      var spread = H ? 4.6 : 6.2832;
      var a0 = H ? base - spread / 2 + spread * (i + 0.5) / rays : 6.2832 * (i + 0.5) / rays;
      ray(ix, iy, a0 + (rr2() - 0.5) * 0.20, artDiag * 0.95, 0);
    }
    /* حلقات كسر (زي الزجاج): بتقسّم الطول لشرايح */
    var rings = 3;
    for (var g = 0; g < rings; g++) {
      var rad = artDiag * (0.14 + 0.20 * g + 0.04 * rr2());
      var steps = Math.max(96, Math.round(rad * 4));
      for (var k2 = 0; k2 <= steps; k2++) {
        var aa = 6.2832 * k2 / steps;
        var rr4 = rad * (1 + 0.10 * Math.sin(aa * 3 + g));
        markS(ix + Math.cos(aa) * rr4, iy + Math.sin(aa) * rr4);
      }
    }
    /* مناطق: flood fill على بكسلات الفن اللي مش على شق */
    var lab = new Int16Array(RW * RH).fill(-1), regs = [], stack = [];
    for (var y1 = 0; y1 < RH; y1++) for (var x1 = 0; x1 < RW; x1++) {
      var id0 = y1 * RW + x1;
      if (lab[id0] >= 0 || barrier[id0] || !solid(x1, y1)) continue;
      var id = regs.length;
      if (id >= 900) continue;
      var px2 = [], sx2 = 0, sy2 = 0;
      stack.push(id0); lab[id0] = id;
      while (stack.length) {
        var c2 = stack.pop(), cxx = c2 % RW, cyy = (c2 - cxx) / RW;
        px2.push(c2); sx2 += cxx; sy2 += cyy;
        var nb = [c2 - 1, c2 + 1, c2 - RW, c2 + RW];
        for (var q2 = 0; q2 < 4; q2++) {
          var n2 = nb[q2];
          if (n2 < 0 || n2 >= RW * RH) continue;
          if (lab[n2] >= 0 || barrier[n2]) continue;
          var nx2 = n2 % RW, ny2 = (n2 - nx2) / RW;
          if (Math.abs(nx2 - cxx) > 1) continue;   /* متلفّش على الصف */
          if (!solid(nx2, ny2)) continue;
          lab[n2] = id; stack.push(n2);
        }
      }
      if (px2.length < 14) { for (var z = 0; z < px2.length; z++) barrier[px2[z]] = 1; continue; }
      regs.push({ id: id, n: px2.length, cx: sx2 / px2.length, cy: sy2 / px2.length });
    }
    /* بكسلات الشق نفسها بتتنسب لأقرب منطقة: القطع بتترص جنب بعض بالظبط، والفن بيبقى
       كامل وقت السكون (مفيش أكل في اللوجو)، والشق بيبان كخط لما القطع تتباعد. */
    if (regs.length) {
      var bfs = [], seenB = 0;
      for (var i3 = 0; i3 < RW * RH; i3++) if (lab[i3] >= 0) bfs.push(i3);
      for (var head = 0; head < bfs.length; head++) {
        var c3 = bfs[head], x3 = c3 % RW, y3 = (c3 - x3) / RW;
        var nb3 = [c3 - 1, c3 + 1, c3 - RW, c3 + RW];
        for (var q5 = 0; q5 < 4; q5++) {
          var n5 = nb3[q5];
          if (n5 < 0 || n5 >= RW * RH) continue;
          var nx5 = n5 % RW, ny5 = (n5 - nx5) / RW;
          if (Math.abs(nx5 - x3) > 1) continue;
          if (lab[n5] >= 0 || !barrier[n5]) continue;
          lab[n5] = lab[c3]; bfs.push(n5); seenB++;
        }
      }
      /* إعادة حساب الحجم والمركز بعد الضم */
      for (var r4 = 0; r4 < regs.length; r4++) { regs[r4].n = 0; regs[r4].cx = 0; regs[r4].cy = 0; }
      for (var i4 = 0; i4 < RW * RH; i4++) {
        var lb = lab[i4];
        if (lb < 0) continue;
        var x4 = i4 % RW, y4 = (i4 - x4) / RW;
        for (var r5 = 0; r5 < regs.length; r5++) {
          if (regs[r5].id !== lb) continue;
          regs[r5].n++; regs[r5].cx += x4; regs[r5].cy += y4; break;
        }
      }
      for (var r6 = 0; r6 < regs.length; r6++) {
        if (!regs[r6].n) continue;
        regs[r6].cx /= regs[r6].n; regs[r6].cy /= regs[r6].n;
      }
    }
    /* صورة تشخيص: الفن رمادي والشقوق حمراء — بتستخدم في الفحص البصري */
    try {
      var dbg = document.createElement("canvas"); dbg.width = RW; dbg.height = RH;
      var dc = dbg.getContext("2d");
      dc.fillStyle = "#101010"; dc.fillRect(0, 0, RW, RH);
      dc.drawImage(art, 0, 0);
      dc.globalAlpha = 0.25; dc.drawImage(art, 0, 0); dc.globalAlpha = 1;
      var di = dc.getImageData(0, 0, RW, RH);
      for (var bi2 = 0; bi2 < RW * RH; bi2++) {
        if (barrier[bi2]) { di.data[bi2 * 4] = 255; di.data[bi2 * 4 + 1] = 40; di.data[bi2 * 4 + 2] = 40; di.data[bi2 * 4 + 3] = 255; }
      }
      dc.putImageData(di, 0, 0);
      res.dbg = dbg;
    } catch (e) {}
    if (!regs.length) { ART.set(key, res); return res; }
    var maxN = 0;
    for (var q3 = 0; q3 < regs.length; q3++) if (regs[q3].n > maxN) maxN = regs[q3].n;
    for (var r3 = 0; r3 < regs.length; r3++) {
      var rg = regs[r3];
      var mk = document.createElement("canvas"); mk.width = RW; mk.height = RH;
      var mc = mk.getContext("2d");
      var md = mc.createImageData(RW, RH);
      var rad2 = 0;
      for (var yy = 0; yy < RH; yy++) for (var xx = 0; xx < RW; xx++) {
        if (lab[yy * RW + xx] !== rg.id) continue;
        md.data[(yy * RW + xx) * 4] = 255; md.data[(yy * RW + xx) * 4 + 1] = 255; md.data[(yy * RW + xx) * 4 + 2] = 255; md.data[(yy * RW + xx) * 4 + 3] = 255;
        var ddx = xx - rg.cx, ddy = yy - rg.cy, rr3 = ddx * ddx + ddy * ddy;
        if (rr3 > rad2) rad2 = rr3;
      }
      mc.putImageData(md, 0, 0);
      /* نفس تصحيح المركز: الفن بيتزح عشان مركز القطعة يبقى وسط الكانفس */
      var shx2 = RW / 2 - rg.cx, shy2 = RH / 2 - rg.cy;
      var mks2 = document.createElement("canvas"); mks2.width = RW; mks2.height = RH;
      mks2.getContext("2d").drawImage(mk, shx2, shy2);
      var pcv2 = document.createElement("canvas"); pcv2.width = RW; pcv2.height = RH;
      var pctx2 = pcv2.getContext("2d");
      pctx2.drawImage(art, shx2, shy2);
      pctx2.globalCompositeOperation = "destination-in";
      pctx2.drawImage(mks2, 0, 0);
      pctx2.globalCompositeOperation = "source-over";
      res.cells.push({ cx: rg.cx / RW, cy: rg.cy / RH, rad: Math.sqrt(rad2) / RW, mask: mks2, piece: pcv2, n: rg.n });
    }
    ART.set(key, res);
    if (ART.size > ART_MAX) ART.delete(ART.keys().next().value);
    return res;
  }

  function bake(p, W, H) {
    var key = JSON.stringify([p.elem, p.text, p.shape, p.mask, p.media, p.gravity, p.bounce, p.friction,
      p.impulse, p.spin, p.mode, p.count, p.shards, p.size, p.seed, p.dur, p.textAspect, p.cut || "alpha",
      p.hitDir == null ? null : p.hitDir, p.hitAt || null, p.hitX == null ? null : p.hitX, p.hitY == null ? null : p.hitY, p.focus == null ? null : p.focus,
      p.cracks == null ? null : p.cracks]);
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
    var shards = null, artCells0 = null;
    if (mode === "explode") {
      var cutMode = p.cut || "alpha";
      if (cutMode === "crack") {
        var CC = crackCells(p);
        artCells0 = CC;
        shards = CC.cells.map(function (c) {
          return { cell: c, cx: (c.cx - 0.5) * box.w, cy: (c.cy - 0.5) * box.h, rad: c.rad * box.w * 0.9 };
        });
        if (!shards.length) shards = shardGrid(p, box, 1).map(function (s2) { return { poly: s2.poly, cx: s2.cx, cy: s2.cy, rad: s2.rad }; });
      } else if (cutMode === "alpha") {
        var A = artCells(p, "alpha");
        artCells0 = A;
        shards = A.cells.map(function (c) {
          return { cell: c, cx: (c.cx - 0.5) * box.w, cy: (c.cy - 0.5) * box.h, rad: c.rad * box.w * 0.9 };
        });
        if (!shards.length) shards = shardGrid(p, box, 1).map(function (s2) { return { poly: s2.poly, cx: s2.cx, cy: s2.cy, rad: s2.rad }; });
      } else {
        shards = shardGrid(p, box, 1);
      }
      /* اتجاه الضربة: القطع اللي في اتجاه الضربة بتطير أبعد وأسرع، واللي في الضد تفضل قريبة.
         من غير hitDir السلوك زي الأول بالظبط (sp شعاعي + عشوائية + -0.4 لفوق). */
      var HI = hitInfo(p, box);
      var hpx0 = HI ? (HI.hx - 0.5) * box.w : 0, hpy0 = HI ? (HI.hy - 0.5) * box.h : 0;
      var span0 = 0.5 * Math.hypot(box.w, box.h);
      for (i = 0; i < shards.length; i++) {
        var sh = shards[i];
        var ang = Math.atan2(sh.cy, sh.cx) + (r() - 0.5) * 0.5;
        var sp = imp * 0.3 * (0.55 + 0.9 * r());
        var vx0 = Math.cos(ang) * sp, vy0 = Math.sin(ang) * sp - 0.4;
        if (HI && HI.f > 0) {
          var along = (sh.cx - hpx0) * HI.ux + (sh.cy - hpy0) * HI.uy;
          var al = clamp(along / Math.max(1e-3, span0), -1, 1);       /* -1 = عكس الضربة، +1 = معاها */
          var wgt = 0.3 + 1.5 * (0.5 + 0.5 * al);                     /* 0.3 .. 1.8 */
          var push = imp * 0.55 * HI.f * (0.6 + 0.8 * r()) * wgt;
          vx0 = vx0 * (1 - 0.65 * HI.f) + HI.ux * push;
          /* رفع -0.4 القديم كان بيقلل استجابة الدفعة (ثابت مش متأثر بالقوة)، فبيتشال في مسار الضربة */
          vy0 = Math.sin(ang) * sp * (1 - 0.65 * HI.f) + HI.uy * push;
        }
        bodies.push({ x: 0.5 + sh.cx, y: 0.5 + sh.cy, vx: vx0, vy: vy0,
          rad: Math.max(0.012, sh.rad), crad: Math.max(0.012, sh.rad) * (HI ? 0.3 : 1),
          ang: 0, va: (r() - 0.5) * spin * 1.4, shard: sh, e: e0, mu: mu });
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
      /* نافذة انفصال: قطع الانفجار بتبدأ متلاصقة، فتصحيح التراكب بينها في أول 0.12 ث
         كان بيغلب قوة الانفجار نفسها. بنشيل التصادم بين القطع في النافذة دي بس (مسار hitDir). */
      var sepWin = HI && t < 0.12;
      if (!sepWin) for (i = 0; i < nb; i++) for (j = i + 1; j < nb; j++) {
        var A = bodies[i], B = bodies[j];
        var dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), rr = (A.crad || A.rad) + (B.crad || B.rad);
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
  var SCRATCH = null;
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
      if (meta.shard && meta.shard.cell) {
        /* قطعة من الشفافية: الفن مقصوص على خليتها من الأول */
        var cell = meta.shard.cell;
        var pcv = cell.piece, msk = cell.mask;
        if ((p.elem === "video") && pcv) {
          /* الفيديو بيتغيّر كل فريم: بنرسمه في كانفس مؤقت وبنقص بقناع الخلية */
          var scratch = SCRATCH || (SCRATCH = document.createElement("canvas"));
          if (scratch.width !== pcv.width || scratch.height !== pcv.height) { scratch.width = pcv.width; scratch.height = pcv.height; }
          var sctx = scratch.getContext("2d");
          sctx.clearRect(0, 0, scratch.width, scratch.height);
          sctx.save();
          sctx.scale(scratch.width / box.w, scratch.height / box.h);
          sctx.translate(box.w / 2, box.h / 2);
          drawElem(sctx, p, box, Math.max(0, lt));
          sctx.restore();
          sctx.globalCompositeOperation = "destination-in";
          sctx.drawImage(msk, 0, 0);
          sctx.globalCompositeOperation = "source-over";
          ctx.drawImage(scratch, -box.w / 2, -box.h / 2, box.w, box.h);
        } else if (pcv) {
          ctx.drawImage(pcv, -box.w / 2, -box.h / 2, box.w, box.h);
        }
      } else if (meta.shard) {
        /* تقطيع الشبكة القديم: قص على مضلع القطعة */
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
    masks: ["none", "circle", "square", "rounded", "triangle", "star", "hex"],
    crackDebug: function (p) { try { var c = crackCells(p); return c.dbg || null; } catch (e) { return null; } }
  };
})();
