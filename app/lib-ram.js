/* ==========================================================
   lib-ram.js — رام المكتبة: مصغّرات بره الشاشة وتابات مقفولة (محور الأداء)
   ----------------------------------------------------------
   المقاس قبل الملف ده على مشروع كبير، بعد فتح الـ٢٣ تاب:
     • تاب «مؤثرات»: ١٠٥٤ كانفس ٩٦×٩٦ = ٣٧ ميجا، و١٥٤٦ عنصر في الشبكة
     • تاب «أيقونات»: ٥١ كانفس = ٤٣ ميجا (كل واحد ~٨٦٠ كيلو)
     • تاب «خلفيات»: ١٨ صورة بمساحة ٤٥ ميجا مفكوكة في الرام
   والشبكة بتبني كل البلاطات مرة واحدة، والمستخدم شايف ~٢٠ منها بس.

   اللي بيعمله:
   1) أي كانفس مصغّر عنده دالة رسم (_gmPaint من thumb) بيتفكّ لما يبعد عن
      الشاشة (العرض والطول = ١ بيفرّغ الذاكرة) وبيترسم تاني لما يرجع.
   2) أي صورة بره الشاشة بيتشال منها src (الـbitmap المفكوك بيتحرر) وترجع
      لما تظهر تاني.
   3) الكانفسات اللي مش من thumb (زي الأيقونات) بتتصغّر لمقاس العرض الحقيقي ×٢
      بدل ٥٠٠ بكسل وهي معروضة في ١٠٠.
   4) عند تغيير التاب (الشبكة بتتفضى) بنحرر كانفسات وصور التاب القديم على طول
      بدل ما نستنى الـGC.
   للتعطيل وقت القياس: window.LIBRAM_OFF=1 قبل التحميل.
   ========================================================== */
(function () {
  if (window.__LIBRAM) return; window.__LIBRAM = 1;
  if (window.LIBRAM_OFF) { window.LIBRAM = { off: true, stats: function () { return { off: true } } }; return; }

  var MARGIN = 600;                 /* هامش بره الشاشة قبل ما نفكّ */
  var MAX_SIDE = 256;               /* أقصى ضلع لكانفس مصغّر مش من thumb */
  var st = { released: 0, restored: 0, resized: 0, freedBytes: 0, savedBytes: 0 };
  var seen = new WeakSet();

  function grid() { return document.getElementById('grid') }

  function canvasBytes(c) { return (c.width || 0) * (c.height || 0) * 4 }

  function painter(c) { return (c && (c._gmPaint || c.__d)) || null }
  function releaseCanvas(c) {
    if (!c || c.dataset.gmlazy === '1' || !painter(c)) return false;
    st.freedBytes += canvasBytes(c);
    c.dataset.gmlazy = '1';
    try { c.width = 1; c.height = 1 } catch (e) { return false }
    st.released++;
    return true;
  }
  function restoreCanvas(c) {
    if (!c || !painter(c)) return false;
    if (c.dataset.gmlazy !== '1' && c.width > 1 && c.height > 1) return false;
    try { c.width = 96; c.height = 96; if (c._gmPaint) c._gmPaint(); else c.__d(c.getContext('2d'), 96) } catch (e) { }
    delete c.dataset.gmlazy;
    st.restored++;
    return true;
  }
  function releaseImg(im) {
    if (!im || im.dataset.gmsrc || !im.getAttribute('src')) return false;
    im.dataset.gmsrc = im.getAttribute('src');
    try { im.removeAttribute('src') } catch (e) { return false }
    st.freedBytes += (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
    st.released++;
    return true;
  }
  function restoreImg(im) {
    if (!im || !im.dataset.gmsrc) return false;
    try { im.src = im.dataset.gmsrc } catch (e) { }
    delete im.dataset.gmsrc;
    st.restored++;
    return true;
  }

  /* تصغير كانفس مش من thumb: العرض الحقيقي على الشاشة ×٢ (بحد أقصى MAX_SIDE) */
  function rightSize(c) {
    try {
      if (!c || painter(c) || c.dataset.gmlazy === '1') return;
      var w = c.width | 0, h = c.height | 0;
      if (!w || !h) return;
      var r = c.getBoundingClientRect();
      var dispW = Math.round(r.width || 0);
      if (!dispW) return;
      var target = Math.min(MAX_SIDE, Math.max(64, dispW * 2));
      if (w <= target * 1.6) return;                      /* مش oversized */
      var tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      tmp.getContext('2d').drawImage(c, 0, 0);
      var nh = Math.max(1, Math.round(h * target / w));
      c.width = target; c.height = nh;
      c.getContext('2d').drawImage(tmp, 0, 0, target, nh);
      st.savedBytes += w * h * 4 - target * nh * 4;
      st.resized++;
    } catch (e) { }
  }

  /* مفيش IntersectionObserver هنا عن قصد: في أول تجربة كان بيفكّ بلاطات ظاهرة
     ومش بيرجّعها (لأن الشبكة بتكون مخفية وقت البناء)، فالمكتبة طلعت فاضية.
     الفحص هنا مباشر على مكان العنصر على الشاشة وقت كل مسحة — مضمون ومقيس. */
  function nearViewport(el, extra) {
    /* بنقيس البلاطة نفسها مش الكانفس: الكانفس بعد ما يتفكّ (١×١) ممكن يوقع
       ارتفاع البلاطة لصفر، فمكانه يبان (٠,٠) ويتحسب «قريب» ونرجع نرسمه تاني
       فيلفّ في حلقة. البلاطة عندها عنوان وحدود فمقاسها ثابت. */
    var box = (el.closest && el.closest('.it')) || el;
    var r = box.getBoundingClientRect();
    if (!r.width && !r.height) { var r2 = el.getBoundingClientRect(); r = r2.width || r2.height ? r2 : r; }
    var m = extra == null ? MARGIN : extra;
    return r.bottom > -m && r.top < (window.innerHeight || 800) + m;
  }

  function watch(el) {
    if (!el || seen.has(el)) return;
    if (el.tagName !== 'CANVAS' && el.tagName !== 'IMG') return;
    if (el.closest && !el.closest('#grid')) return;        /* المكتبة بس */
    seen.add(el);
    if (el.tagName === 'CANVAS') rightSize(el);
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    var list = root.querySelectorAll('canvas,img');
    for (var i = 0; i < list.length; i++) watch(list[i]);
    if (root.tagName === 'CANVAS' || root.tagName === 'IMG') watch(root);
  }

  /* المسحة: اللي بره الشاشة بيتفكّ، واللي جوه الشاشة بيرجع */
  function sweep() {
    var g = grid(); if (!g) return 0;
    var list = g.querySelectorAll('canvas,img'), n = 0;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.tagName === 'CANVAS') {
        if (!painter(el)) continue;                        /* مش من thumb/thumbLazy: مش بنفكّه */
        if (el.dataset.gmlazy === '1' || el.width < 2 || el.height < 2) {
          if (nearViewport(el, 40)) { restoreCanvas(el); n++ }
        } else if (!nearViewport(el)) { releaseCanvas(el); n++ }
      } else {
        if (el.dataset.gmsrc) { if (nearViewport(el, 40)) { restoreImg(el); n++ } }
        else if (!nearViewport(el)) { releaseImg(el); n++ }
      }
    }
    return n;
  }

  var sweepT = 0;
  function kick(ms) { clearTimeout(sweepT); sweepT = setTimeout(function () { try { sweep() } catch (e) { } }, ms || 120) }

  /* تحرير اللي اتشال من الشجرة (تغيير تاب أو إعادة بناء الشبكة) */
  function purge(root) {
    if (!root || !root.querySelectorAll) return;
    var cv = root.querySelectorAll('canvas'), im = root.querySelectorAll('img'), i;
    for (i = 0; i < cv.length; i++) { try { if (painter(cv[i])) { cv[i].width = 0; cv[i].height = 0 } } catch (e) { } }
    for (i = 0; i < im.length; i++) { try { im[i].removeAttribute('src') } catch (e) { } }
    if (root.tagName === 'CANVAS' && painter(root)) { try { root.width = 0; root.height = 0 } catch (e) { } }
    if (root.tagName === 'IMG') { try { root.removeAttribute('src') } catch (e) { } }
  }

  function boot() {
    var g = grid();
    if (!g) { setTimeout(boot, 400); return; }
    scan(g);
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        for (var j = 0; j < m.removedNodes.length; j++) purge(m.removedNodes[j]);
        for (var k = 0; k < m.addedNodes.length; k++) scan(m.addedNodes[k]);
      }
      /* الشبكة بتتبني مخفية في الأول، فمكان العناصر بيبان ٠ وكل حاجة «قريبة».
         عشان كده بنمسح كذا مرة بعد البناء بدل مرة واحدة. */
      kick(0); kick(300); kick(1000); kick(2200);
    });
    try { mo.observe(g, { childList: true, subtree: true }) } catch (e) { }
    document.addEventListener('scroll', function () { kick(80) }, true);
    window.addEventListener('resize', function () { kick(150) });
    /* لوحة المكتبة بتفتح بتغيير كلاس على <body> — وقتها الشبكة كانت مخفية وقت
       البناء فكل البلاطات بتبان «قريبة» ومفيش حاجة بتتفكّ. بنمسح بعد الفتح. */
    try { new MutationObserver(function () { kick(150) }).observe(document.body, { attributes: true, attributeFilter: ['class'] }) } catch (e) { }
    /* شبكة أمان: مسحة خفيفة كل شوية (رخيصة: فحص مكان بس) */
    setInterval(function () { try { sweep() } catch (e) { } }, 1200);
    setInterval(function () { if (!g.isConnected) { g = grid(); if (g) { scan(g); try { mo.observe(g, { childList: true, subtree: true }) } catch (e) { } } } }, 3000);
    setTimeout(function () { kick(200) }, 800);
  }

  window.LIBRAM = {
    stats: function () {
      var g = grid(), cv = g ? g.querySelectorAll('canvas') : [], im = g ? g.querySelectorAll('img') : [];
      var mb = 0, i;
      for (i = 0; i < cv.length; i++) mb += canvasBytes(cv[i]);
      var imb = 0;
      for (i = 0; i < im.length; i++) imb += (im[i].naturalWidth || 0) * (im[i].naturalHeight || 0) * 4;
      return {
        canvases: cv.length, imgs: im.length,
        canvasMB: +(mb / 1048576).toFixed(1), imgMB: +(imb / 1048576).toFixed(1),
        released: st.released, restored: st.restored, resized: st.resized,
        freedMB: +(st.freedBytes / 1048576).toFixed(1), savedMB: +(st.savedBytes / 1048576).toFixed(1)
      };
    },
    releaseOffscreen: function () {
      var g = grid(); if (!g) return 0;
      var list = g.querySelectorAll('canvas,img'), n = 0;
      for (var i = 0; i < list.length; i++) {
        var el = list[i], r = el.getBoundingClientRect();
        var far = r.bottom < -MARGIN || r.top > innerHeight + MARGIN;
        if (!far) continue;
        if (el.tagName === 'CANVAS' ? releaseCanvas(el) : releaseImg(el)) n++;
      }
      return n;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
