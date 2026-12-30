/* st-phys2d.js — نوع كليب «فيزياء 2D» على التايم لاين.
   الجسم (كلمة / شكل / صورة / فيديو) بيتحرك بمحرك phys2d.js: جاذبية، ارتداد، احتكاك،
   دفعة أولى، دوران، وثلاثة أوضاع: سقوط / تصادم / انفجار (تكسير لقطع). الماسك شكل
   بيتقص عليه العنصر (دايرة/مربع/مستدير/مثلث/نجمة/سُدَاسي).
   كل فريم بيتحسب من الزمن، فالمعاينة هي التصدير والـseek مظبوط. */
(function () {
  if (window.__STPHYS2D) return;
  window.__STPHYS2D = 1;
  var ID = "phys2d";

  var DEF = {
    elem: "word", text: "افتكاسات", color: "#F8F7F2", font: "Cairo", fontWeight: 900,
    shape: "circle", mask: "none", media: "",
    gravity: 1.8, bounce: 0.45, friction: 0.35, impulse: 2.2, spin: 0.8,
    mode: "fall", count: 5, shards: 7, cut: "alpha", dust: 0.7, size: 0.42, seed: 7,
    hitDir: -35, focus: 0.6, hitAt: "edge", cracks: 7,
    shadow: 1, bg: "#00000000", dur: 4, w: 1080, h: 1080
  };

  function mediaList(kind) {
    try {
      return ((typeof S !== "undefined" && S && S.media) || []).filter(function (m) {
        return kind === "video" ? m.kind === "video" : m.kind === "image";
      });
    } catch (e) { return []; }
  }

  function render(cv, p, t) {
    var ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!window.PHYS2D) return;
    try { window.PHYS2D.draw(ctx, p, t, cv.width, cv.height); } catch (e) {
      ctx.fillStyle = "#e0524a"; ctx.font = "700 20px Cairo,sans-serif"; ctx.textAlign = "center";
      ctx.fillText("خطأ في الفيزياء: " + (e && e.message), cv.width / 2, cv.height / 2);
    }
  }

  var LASTUI = null;
  function ui(h, ctx) {
    /* بنحتفظ بآخر (حاوية، ctx) عشان لو الوضع/نوع العنصر اتغيّر نعيد بناء اللوحة —
       من غير كده الخيارات المشروطة (التقطيع/عدد القطع/اتجاه الضربة) ما كانتش بتظهر
       إلا لو المستخدم قفل الأداة وفتحها تاني. */
    LASTUI = { h: h, ctx: ctx };
    var p = ctx.get();
    var E = window.PHYS2D || { masks: ["none"] };
    function sel(k, label, opts, val) {
      return '<label class="ds-lab">' + label + '</label><select class="ds-in" data-s="' + k + '">' +
        opts.map(function (o) {
          var v = o.v != null ? o.v : o, n = o.n != null ? o.n : o;
          return '<option value="' + v + '"' + (String(val) === String(v) ? " selected" : "") + '>' + n + '</option>';
        }).join("") + '</select>';
    }
    function rng(k, label, mn, mx, st, val) {
      return '<label class="ds-lab">' + label + '<span class="ds-slv" data-v="' + k + '">' + val + '</span></label>' +
        '<input type="range" data-k="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + val + '">';
    }
    var imgs = mediaList("image"), vids = mediaList("video");
    var mediaOpts = '<option value="">— أول ' + (p.elem === "video" ? "فيديو" : "صورة") + ' في المشروع —</option>' +
      (p.elem === "video" ? vids : imgs).map(function (m) {
        return '<option value="' + m.name + '"' + (p.media === m.name ? " selected" : "") + '>' + m.name + '</option>';
      }).join("");

    h.innerHTML =
      sel("elem", "نوع العنصر", [{ v: "word", n: "كلمة" }, { v: "shape", n: "شكل" }, { v: "image", n: "صورة" }, { v: "video", n: "فيديو" }], p.elem) +
      (p.elem === "word" ? '<label class="ds-lab">الكلمة</label><input class="ds-in" data-t="text" value="' + (p.text || "") + '">' : "") +
      (p.elem === "shape" ? sel("shape", "الشكل", [{ v: "circle", n: "دايرة" }, { v: "rect", n: "مربع" }, { v: "star", n: "نجمة" }, { v: "triangle", n: "مثلث" }], p.shape) : "") +
      ((p.elem === "image" || p.elem === "video") ? '<label class="ds-lab">الميديا من المشروع</label><select class="ds-in" data-s="media">' + mediaOpts + '</select>' +
        '<p class="ds-note" style="margin:4px 0 8px">' + (p.elem === "video" ? vids.length + " فيديو" : imgs.length + " صورة") + ' في المشروع</p>' : "") +
      sel("mask", "شكل الماسك", E.masks.map(function (m) {
        return { v: m, n: { none: "بدون (مستطيل)", circle: "دايرة", square: "مربع", rounded: "مستدير", triangle: "مثلث", star: "نجمة", hex: "سُداسي" }[m] || m };
      }), p.mask) +
      sel("mode", "الوضع", [{ v: "fall", n: "سقوط وارتداد" }, { v: "collide", n: "تصادم أجسام" }, { v: "explode", n: "انفجار / تكسير" }], p.mode) +
      rng("size", "حجم العنصر", 0.08, 0.9, 0.01, p.size) +
      rng("gravity", "الجاذبية (ارتفاع/ث²)", 0, 6, 0.05, p.gravity) +
      rng("bounce", "الارتداد", 0, 0.95, 0.01, p.bounce) +
      rng("friction", "الاحتكاك", 0, 1, 0.01, p.friction) +
      rng("impulse", "الدفعة الأولى", 0, 6, 0.05, p.impulse) +
      rng("spin", "الدوران (لفة/ث)", -8, 8, 0.1, p.spin) +
      (p.mode === "collide" ? rng("count", "عدد الأجسام", 2, 24, 1, p.count) : "") +
      (p.mode === "explode" ? sel("cut", "طريقة التقطيع", [{ v: "alpha", n: "من شفافية الفن" }, { v: "crack", n: "شقوق (كسر حقيقي)" }, { v: "grid", n: "شبكة مربعات" }], p.cut || "alpha") : "") +
      (p.mode === "explode" && (p.cut || "alpha") !== "crack" ? rng("shards", "عدد القطع", 2, 40, 1, p.shards) : "") +
      (p.mode === "explode" && (p.cut || "alpha") === "crack" ? rng("cracks", "عدد الشقوق", 3, 18, 1, p.cracks == null ? 7 : p.cracks) : "") +
      (p.mode === "explode" ? rng("hitDir", "اتجاه الضربة °", -180, 180, 5, p.hitDir == null ? -35 : p.hitDir) : "") +
      (p.mode === "explode" ? rng("focus", "قوة اتجاه الضربة", 0, 1, 0.05, p.focus == null ? 0.6 : p.focus) : "") +
      (p.mode === "explode" ? sel("hitAt", "نقطة الاصطدام", [{ v: "edge", n: "أقرب حافة (تلقائي)" }, { v: "center", n: "المركز" }], p.hitAt || "edge") : "") +
      rng("dust", "الغبار عند الاصطدام", 0, 1, 0.05, p.dust) +
      rng("seed", "البذرة (شكل التكسير)", 1, 99, 1, p.seed) +
      '<div class="ds-row" style="margin-top:8px"><div><label class="ds-lab">اللون</label><input type="color" data-c="color" value="' + (p.color || "#F8F7F2").slice(0, 7) + '"></div>' +
      '<div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="' + (p.bg || "#00000000").slice(0, 7) + '"></div></div>' +
      '<p class="ds-note">كل فريم بيتحسب من الزمن: المعاينة = التصدير، والـseek مظبوط. الفيزياء بتتحسب مرة واحدة وتتخزن، والرسم بياخد حالته من الزمن.</p>';

    h.querySelectorAll("[data-k]").forEach(function (r) {
      r.oninput = function () {
        var k = r.dataset.k, lbl = h.querySelector('[data-v="' + k + '"]');
        if (lbl) lbl.textContent = r.value;
        var o = {}; o[k] = +r.value; ctx.set(o);
      };
    });
    h.querySelectorAll("[data-s]").forEach(function (s) {
      s.onchange = function () {
        var o = {}; o[s.dataset.s] = s.value;
        ctx.set(o, s.dataset.s === "elem");
        if (s.dataset.s === "mode" || s.dataset.s === "elem" || s.dataset.s === "cut") { try { ui(LASTUI.h, LASTUI.ctx) } catch (e) {} }
      };
    });
    h.querySelectorAll("[data-t]").forEach(function (i) {
      i.oninput = function () { var o = {}; o[i.dataset.t] = i.value; ctx.set(o); };
    });
    h.querySelectorAll("input[type=color]").forEach(function (c) {
      c.oninput = function () { var o = {}; o[c.dataset.c] = c.value; ctx.set(o); };
    });
  }

  STC.reg({
    id: ID, name: "فيزياء 2D", cat: "حركة", icon: "◆",
    desc: "كلمة أو شكل أو صورة أو فيديو بيتحرك بجاذبية وارتداد واحتكاك — سقوط، تصادم، أو انفجار لقطع",
    help: "اختار العنصر والماسك والوضع، واضبط الجاذبية والارتداد والاحتكاك والدفعة. كل فريم بيتحسب من الزمن فالمعاينة هي التصدير.",
    defaults: function () { return Object.assign({}, DEF); },
    /* حجم كانفس الأداة بيتبع نسبة المشروع عشان الكليب يغطي الكادر كامل (مش مربع جوه 16:9) */
    size: function (p) {
      var w = 1080, h = 1080;
      try { if (typeof S !== "undefined" && S && S.w && S.h) h = Math.round(1080 * S.h / S.w / 2) * 2; } catch (e) {}
      return { w: w, h: h };
    },
    render: render,
    ui: ui,
    destroy: function () {}
  });
})();
