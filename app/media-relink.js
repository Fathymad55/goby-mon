/* app/media-relink.js — «اربط الملفات»: لما الميديا ما ترجعش مع المشروع.
   المشكلة اللي بيحلها: بعد قفل الصفحة وفتحها، التايم لاين بيرجع كامل بس الملفات
   (فيديو/صوت/صور) ما بترجعش، فالمعاينة تفضل سودة من غير أي رسالة واضحة.
   هنا بنعرض شريط ثابت فيه أسماء الملفات الناقصة وزر إعادة ربط بيفتح اختيار ملفات
   ويربطهم بالاسم، من غير أي إعادة تحميل ولا فقد للشغل اللي على الشاشة.
   ملف مستقل مش جوه أي باندل — زي gm-autosave.js. */
(function () {
  if (window.MRELINK) return;
  var BAR = 'gmRelinkBar';
  var dismissed = '';
  var pendingSince = 0;
  var lastSig = '';

  function clipName(c, i) { return c.mediaName || c.name || ('مقطع ' + (i + 1)); }
  function isMissing(c) {
    if (!c) return false;
    if (c.type === 'media') return !c.el && !c.file && !c.seq;
    if (c.type === 'audio') return !c.buf && !c.synth && !c.file && !c.src;
    return false;
  }
  function missing() {
    var out = [], seen = {};
    (window.S && S.clips || []).forEach(function (c, i) {
      if (!isMissing(c)) return;
      var n = clipName(c, i);
      if (seen[n]) { seen[n].n++; return; }
      seen[n] = { name: n, n: 1, kind: c.type };
      out.push(seen[n]);
    });
    return out;
  }
  function sig(list) { return list.map(function (x) { return x.name + '×' + x.n; }).join('|'); }

  function el(id) { return document.getElementById(id); }
  function build(list) {
    var bar = el(BAR);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = BAR;
      bar.style.cssText = 'position:fixed;bottom:14px;left:50%;transform:translateX(-50%);z-index:9600;' +
        'background:#1b1f2a;color:#eef2f9;border:1px solid #3a4a66;border-radius:12px;padding:10px 14px;' +
        'display:flex;gap:12px;align-items:flex-start;max-width:min(680px,94vw);direction:rtl;' +
        'font:600 12.5px/1.5 Cairo,system-ui,sans-serif;box-shadow:0 18px 40px #000a';
      bar.innerHTML =
        '<span style="font-size:17px;line-height:1.2">⚠</span>' +
        '<div style="flex:1;min-width:0">' +
          '<div id="gmRelinkT" style="font-weight:800;color:#ffd166"></div>' +
          '<div id="gmRelinkL" style="color:#b9c6dd;margin-top:2px;word-break:break-word"></div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;flex:0 0 auto">' +
          '<button id="gmRelinkB" type="button" style="background:#2563eb;border:0;color:#fff;border-radius:8px;padding:6px 12px;font:800 12px Cairo,sans-serif;cursor:pointer;white-space:nowrap">اربط الملفات</button>' +
          '<button id="gmRelinkX" type="button" style="background:#2a3345;border:1px solid #3d4b66;color:#cfd9ea;border-radius:8px;padding:5px 12px;font:700 11px Cairo,sans-serif;cursor:pointer">تجاهل</button>' +
        '</div>';
      document.body.appendChild(bar);
      el('gmRelinkB').onclick = pick;
      el('gmRelinkX').onclick = function () { dismissed = sig(missing()); hide(); };
    }
    var total = list.reduce(function (a, x) { return a + x.n; }, 0);
    el('gmRelinkT').textContent = total === 1 ? 'ملف واحد ناقص — المعاينة مش هترسمه' : total + ' ملفات ناقصة — المعاينة مش هترسمهم';
    el('gmRelinkL').textContent = list.slice(0, 5).map(function (x) {
      return x.name + (x.n > 1 ? ' (' + x.n + ' مقاطع)' : '');
    }).join(' · ') + (list.length > 5 ? ' · +' + (list.length - 5) + ' غيرهم' : '') +
      ' — الملفات محتاجة تتحدد من الجهاز تاني (نفس الاسم) عشان ترجع.';
    bar.style.display = 'flex';
  }
  function hide() { var b = el(BAR); if (b) b.style.display = 'none'; }

  function pick() {
    var inp = el('gmRelinkFile');
    if (!inp) {
      inp = document.createElement('input');
      inp.type = 'file'; inp.multiple = true; inp.id = 'gmRelinkFile';
      inp.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(inp);
      inp.onchange = function () { var fs = [].slice.call(inp.files || []); inp.value = ''; if (fs.length) attach(fs); };
    }
    inp.click();
  }

  function mediaFor(f, clip) {
    return new Promise(function (ok) {
      var name = f.name, url = URL.createObjectURL(f);
      var isAudio = clip.type === 'audio' || /^audio\//.test(f.type) || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(name);
      var isImage = /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(name);
      if (isAudio) {
        try {
          var fr = new FileReader();
          fr.onload = function () {
            var ac = (typeof window.ac === 'function') ? window.ac() : null;
            if (!ac) return ok(null);
            ac.decodeAudioData(fr.result).then(function (buf) {
              ok({ name: name, kind: 'audio', buf: buf, dur: buf.duration, file: f });
            }).catch(function () { ok(null); });
          };
          fr.onerror = function () { ok(null); };
          fr.readAsArrayBuffer(f);
        } catch (e) { ok(null); }
        return;
      }
      if (isImage) {
        var im = new Image();
        im.onload = function () {
          var th = null;
          try {
            th = (typeof window.thumb === 'function') ? window.thumb(function (x, s) { x.drawImage(im, 0, 0, s, s); }) : null;
          } catch (e) { th = null; }
          ok({ name: name, kind: 'image', el: im, th: th, file: f });
        };
        im.onerror = function () { ok(null); };
        im.src = url;
        return;
      }
      var v = document.createElement('video');
      v.src = url; v.playsInline = true; v.preload = 'auto'; v.muted = true;
      var done = false;
      var fin = function (good) {
        if (done) return; done = true;
        ok(good ? { name: name, kind: 'video', el: v, dur: (isFinite(v.duration) && v.duration > 0) ? v.duration : (clip.dur || 5), file: f } : null);
      };
      v.onloadeddata = function () { fin(true); };
      v.onerror = function () { fin(false); };
      setTimeout(function () { fin(v.readyState >= 2 || (isFinite(v.duration) && v.duration > 0)); }, 12000);
    });
  }

  /* الربط: بالاسم الأول، وأي ملف زيادة بيتطابق بالترتيب مع اسم ناقص (لو العدد متساوي) */
  async function attach(files) {
    var list = missing();
    if (!list.length) { hide(); return 0; }
    var byName = {}, left = files.slice();
    left.forEach(function (f) { byName[String(f.name || '').toLowerCase()] = f; });
    var pairs = [];
    list.forEach(function (x) {
      var f = byName[String(x.name).toLowerCase()];
      if (f) { pairs.push({ name: x.name, f: f }); left = left.filter(function (y) { return y !== f; }); }
    });
    var rest = list.filter(function (x) { return !pairs.some(function (p) { return p.name === x.name; }); });
    if (rest.length && rest.length === left.length) rest.forEach(function (x, i) { pairs.push({ name: x.name, f: left[i] }); });
    if (!pairs.length) { toast('مفيش ملف بنفس الاسم — سمّي الملف زي اللي في القائمة'); return 0; }
    var done = 0;
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      var clips = (S.clips || []).filter(function (c, idx) { return isMissing(c) && clipName(c, idx) === p.name; });
      var clip = clips[0] || { type: /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(p.name) ? 'audio' : 'media' };
      var m = null;
      try { m = await mediaFor(p.f, clip); } catch (e) { m = null; }
      if (!m) continue;
      m.name = p.name;
      S.media = (S.media || []).filter(function (x) { return x.name !== m.name; }).concat([m]);
      clips.forEach(function (c) {
        if (c.type === 'audio') { c.buf = m.buf; c.file = p.f; delete c._wv; if ('_pcSig' in c) c._pcSig = ''; }
        else { c.el = m.el; c.file = p.f; }
        c.mediaName = p.name;
        c.mediaMissing = false;
      });
      done++;
    }
    try { if (window.relink) relink(); } catch (e) { }
    try { if (window.stAudioPrep) stAudioPrep(); } catch (e) { }
    try { buildTL(); } catch (e) { }
    try { insp(); } catch (e) { }
    try { req(); } catch (e) { }
    try { forcePaint(); } catch (e) { }
    try { seek(S.t > 0 ? S.t : 0.05); } catch (e) { }
    /* الملفات المربوطة تتخزن على الجهاز تاني عشان الاسترجاع الجاي يلاقيها */
    try { if (window.PS && PS.storeMedia) PS.storeMedia().catch(function () { }); } catch (e) { }
    try { if (window.forceAutosave) forceAutosave(); } catch (e) { }
    try { if (window.MLPAINT) MLPAINT(); } catch (e) { }
    try { if (typeof buildGrid === 'function') buildGrid(); } catch (e) { }
    var still = missing();
    if (!still.length) { hide(); toast(done === 1 ? 'اتربط ملف واحد — المعاينة رجعت ترسم' : 'اتربطت ' + done + ' ملفات — المعاينة رجعت ترسم'); }
    else { build(still); toast('اتربط ' + done + ' من ' + list.length + ' — لسه ' + still.length + ' ناقص'); }
    return done;
  }

  function check(force) {
    try {
      if (!window.S || !S.clips || !S.clips.length) { hide(); pendingSince = 0; return; }
      if (document.hidden) return;
      var list = missing();
      if (!list.length) { hide(); pendingSince = 0; lastSig = ''; return; }
      var s = sig(list);
      if (s === dismissed) { hide(); return; }
      if (s !== lastSig) { lastSig = s; pendingSince = Date.now(); }
      /* نستنى شوية: الاسترجاع بيربط الملفات من المخزن بشكل غير متزامن */
      if (!force && Date.now() - pendingSince < 2200) return;
      build(list);
    } catch (e) { }
  }

  window.MRELINK = { check: check, missing: missing, attach: attach, show: function () { check(true); } };
  try {
    setInterval(check, 1500);
    addEventListener('load', function () { setTimeout(function () { check(false); }, 2500); });
  } catch (e) { }
})();
