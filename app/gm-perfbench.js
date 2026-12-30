/* ==========================================================
   gm-perfbench.js — مقياس أداء للمستخدم (محور الأداء)
   ----------------------------------------------------------
   بيشتغل *بس* لما العنوان يبقى فيه ?perfbench=1. لو العلم مش موجود
   الملف مايتحمّلش أصلًا (شوف السطر المشروط في index.html) — يعني صفر
   تأثير على التشغيل العادي.

   بيبني مشروع ٣٠٠ كليب من ميديا جوه البرنامج نفسه (صور من app/ + فيديو
   بيتولّد بكود لو مفيش فيديو جاهز)، ويقيس:
     • زمن بناء التايم لاين (بناء كامل)
     • أول فريم متحرك بعد دوسة play
     • زمن الفريم أثناء التشغيل (p50 / p95) + الفريمات اللي اتسقطت في أول ٣ ثواني
     • إعادة بناء التايم لاين (p50 على ٥ مرات)
     • الرام (JS heap) + عدد العقد
   وفي الآخر بيعرض الأرقام في لوحة + بينزّل ملف تقرير نصي واحد.
   ========================================================== */
(function () {
  try {
    if (!/[?&]perfbench=1/.test(location.search)) return;
    if (window.__GMPB) return; window.__GMPB = 1;

    var N = +(new URLSearchParams(location.search).get('clips') || 300);
    var DUR = 300;
    var LOG = [];
    function log(s) { LOG.push(s); try { var e = document.getElementById('pbStat'); if (e) e.textContent = s } catch (x) { } }

    /* ---------- لوحة ---------- */
    var box = document.createElement('div');
    box.id = 'gmPerfBench';
    box.style.cssText = 'position:fixed;inset:auto 12px 12px 12px;max-height:70vh;overflow:auto;z-index:99999;background:#14161c;border:1px solid #2fd47a;border-radius:12px;padding:12px 14px;direction:rtl;color:#e6e8ee;font:600 12.5px/1.8 Cairo,system-ui;box-shadow:0 12px 50px #000c';
    box.innerHTML = '<div style="display:flex;gap:10px;align-items:center;margin-bottom:6px">' +
      '<b style="color:#2fd47a;font-size:14px">قياس أداء Goby mon</b>' +
      '<span id="pbStat" style="flex:1;color:#9fb0c8">بيبدأ…</span>' +
      '<button id="pbCopy" class="ds-btn" style="padding:3px 12px;flex:0 0 auto;width:auto;min-width:88px">انسخ</button>' +
      '<button id="pbSave" class="ds-btn" style="padding:3px 12px;flex:0 0 auto;width:auto;min-width:88px">احفظ التقرير</button>' +
      '<button id="pbX" class="ds-btn" style="padding:3px 10px;flex:0 0 auto;width:auto;min-width:36px">×</button></div>' +
      '<pre id="pbOut" style="margin:0;white-space:pre-wrap;font:600 12px/1.75 ui-monospace,Consolas,monospace;color:#cfd6e2"></pre>';
    function mount() { try { document.body.appendChild(box); } catch (e) { setTimeout(mount, 300) } }
    if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

    function out(txt) { try { document.getElementById('pbOut').textContent = txt } catch (e) { } }

    /* ---------- ميديا ---------- */
    function img(url) {
      return new Promise(function (res) {
        var el = new Image(); el.src = url;
        el.onload = function () { res(el) }; el.onerror = function () { res(null) };
      });
    }
    function genImage(w, h, c1, c2) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 60; i++) { g.globalAlpha = .06; g.fillStyle = '#fff'; g.fillRect(Math.random() * w, Math.random() * h, 40, 40) }
      g.globalAlpha = 1;
      return c;
    }
    /* فيديو بيتولّد بكود: كانفاس بيتسجل بـMediaRecorder — مفيش أي ملف مطلوب من المستخدم */
    function genVideo() {
      return new Promise(function (res) {
        try {
          var c = document.createElement('canvas'); c.width = 1280; c.height = 720;
          var g = c.getContext('2d');
          var st = c.captureStream ? c.captureStream(30) : null;
          if (!st || !window.MediaRecorder) return res(null);
          var mr = null;
          try { mr = new MediaRecorder(st, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 2500000 }) } catch (e) { try { mr = new MediaRecorder(st) } catch (e2) { return res(null) } }
          var chunks = [];
          mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data) };
          mr.onstop = function () {
            try {
              var blob = new Blob(chunks, { type: 'video/webm' });
              var url = URL.createObjectURL(blob);
              var v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto';
              v.onloadeddata = function () { res(v) }; v.onerror = function () { res(null) };
              setTimeout(function () { res(v) }, 4000);
            } catch (e) { res(null) }
          };
          var t0 = performance.now();
          var draw = function () {
            var t = (performance.now() - t0) / 1000;
            var gr = g.createLinearGradient(0, 0, 1280, 720);
            gr.addColorStop(0, 'hsl(' + ((t * 40) % 360) + ',55%,45%)');
            gr.addColorStop(1, 'hsl(' + ((t * 40 + 120) % 360) + ',55%,30%)');
            g.fillStyle = gr; g.fillRect(0, 0, 1280, 720);
            g.fillStyle = '#fff'; g.globalAlpha = .8;
            for (var i = 0; i < 8; i++) { g.fillRect((i * 180 + t * 300) % 1280, 120 + i * 60, 90, 90) }
            g.globalAlpha = 1;
            if (performance.now() - t0 < 3000) requestAnimationFrame(draw); else { try { mr.stop() } catch (e) { } }
          };
          mr.start(); requestAnimationFrame(draw);
        } catch (e) { res(null) }
      });
    }

    /* ---------- مشروع ٣٠٠ كليب ---------- */
    function build(vid, imgs) {
      var S = window.S;
      S.clips = []; S.sel = null; S.msel = []; S.dur = DUR; S.w = 1920; S.h = 1080; S.t = 0;
      S.tracks = [
        { id: 1, k: 'fx', n: 'مؤثرات', op: 1, blend: 'normal' },
        { id: 2, k: 'text', n: 'نص' },
        { id: 3, k: 'media', n: 'فيديو 1' },
        { id: 4, k: 'media', n: 'فيديو 2' },
        { id: 5, k: 'media', n: 'فيديو 3' },
        { id: 6, k: 'audio', n: 'صوت 1' },
        { id: 7, k: 'bg', n: 'خلفية' }
      ];
      S.tid = 7; S.media = [];
      var id = 0;
      function add(o) { o.id = ++id; o.trIn = o.trIn || 'none'; o.trOut = o.trOut || 'none'; o.trD = o.trD || .4; o.p = o.p || {}; S.clips.push(o); return o }
      var counts = { video: Math.round(N * .45), image: Math.round(N * .15), text: Math.round(N * .25), audio: Math.round(N * .10), fx: Math.round(N * .05) };
      var fxF = ['vignette', 'grain', 'leak', 'flash', 'bars', 'scan', 'dust'];
      var anims = ['none', 'none', 'fade', 'pop'];
      var txts = ['فيديو خمس دقايق', 'كابشن تجريبي', 'سطر تاني', 'مشهد تالت'];
      if (vid) S.media.push({ name: 'bench-video.webm', kind: 'video', dur: vid.duration || 3, el: vid, src: vid.src });
      for (var ii = 0; ii < imgs.length; ii++) S.media.push({ name: 'bench-img' + ii + '.png', kind: 'image', dur: 6, el: imgs[ii], src: imgs[ii].src });

      var vPer = Math.ceil(counts.video / 3);
      for (var tr = 0; tr < 3; tr++) {
        for (var i = 0; i < vPer && (tr * vPer + i) < counts.video; i++) {
          var slot = DUR / vPer, dur = Math.min(slot * .92, 12);
          var o = { type: 'media', track: 3 + tr, start: +(i * slot).toFixed(2), dur: +dur.toFixed(2), p: { fit: 'cover', in: 0, vol: 1, x: .5, y: .5 } };
          if (vid) { o.el = vid; o.name = 'bench-video.webm'; o.src = vid.src }
          else if (imgs.length) { o.el = imgs[(tr + i) % imgs.length]; o.name = 'bench-img' + ((tr + i) % imgs.length) + '.png'; o.src = o.el.src }
          add(o);
        }
      }
      for (var j = 0; j < counts.image && imgs.length; j++) {
        var sl2 = DUR / Math.max(1, counts.image);
        add({ type: 'media', track: 3 + (j % 3), start: +(j * sl2 + sl2 * .45).toFixed(2), dur: +Math.min(4, sl2 * .4).toFixed(2), name: 'bench-img' + (j % imgs.length) + '.png', el: imgs[j % imgs.length], src: imgs[j % imgs.length].src, p: { fit: 'cover', in: 0, vol: 1, x: .5, y: .5 } });
      }
      for (var k = 0; k < counts.text; k++) {
        var sl3 = DUR / Math.max(1, counts.text);
        add({ type: 'text', track: 2, start: +(k * sl3).toFixed(2), dur: +Math.min(3, sl3 * .5).toFixed(2), text: txts[k % txts.length] + ' ' + (k + 1), p: { size: 84, x: .5, y: .82, col: '#fff', al: 'center', anim: anims[k % anims.length], animD: .35, stroke: '#00000088', sw: .06, shb: .2 } });
      }
      for (var a = 0; a < counts.audio; a++) {
        var sl4 = DUR / Math.max(1, counts.audio);
        add({ type: 'audio', track: 6, start: +(a * sl4).toFixed(2), dur: +Math.min(20, sl4 * .9).toFixed(2), synth: 'tone', p: { vol: .5, in: 0 } });
      }
      for (var f = 0; f < counts.fx; f++) {
        var sl5 = DUR / Math.max(1, counts.fx);
        add({ type: 'fx', track: 1, start: +(f * sl5).toFixed(2), dur: +Math.min(4, sl5 * .8).toFixed(2), kind: fxF[f % fxF.length], pal: f % 6, p: { amt: 1 } });
      }
      return S.clips.length;
    }

    /* ---------- أدوات قياس ---------- */
    function pct(arr, p) { if (!arr.length) return null; var s = arr.slice().sort(function (a, b) { return a - b }); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2) }
    function avg(arr) { return arr.length ? +(arr.reduce(function (a, b) { return a + b }, 0) / arr.length).toFixed(2) : null }

    function main() {
      var cv = document.getElementById('cv'), cx = cv.getContext('2d');
      var sig = function () {
        try {
          var d = cx.getImageData(0, 0, Math.min(80, cv.width), Math.min(45, cv.height)).data, h = 2166136261;
          for (var i = 0; i < d.length; i += 4) h = ((h ^ d[i] ^ (d[i + 1] << 8)) * 16777619) | 0;
          return h;
        } catch (e) { return null }
      };
      var R = { clips: 0, build: {}, play: {}, rebuild: {}, mem: {} };

      var t0 = performance.now();
      var n = build(window.__pbVid || null, window.__pbImgs || []);
      R.clips = n;
      log('اتبنى ' + n + ' كليب…');

      var tb = performance.now();
      try { buildTL() } catch (e) { }
      try { req() } catch (e) { }
      R.build.buildTL = +(performance.now() - tb).toFixed(1);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          R.build.firstFrame = +(performance.now() - t0).toFixed(1);
          setTimeout(runPlay, 1200);
        });
      });

      function runPlay() {
        log('بيشتغل ويقيس أول ٣ ثواني…');
        try { if (S.playing) pause() } catch (e) { }
        S.t = 0; try { req() } catch (e) { }
        setTimeout(function () {
          var before = sig();
          var frames = [], gaps = [], last = performance.now(), tClick = last, firstMove = null;
          var playing = false;
          var rn = window.renderNow, dtimes = [];
          window.renderNow = function () { var a = performance.now(); var r = rn.apply(this, arguments); dtimes.push(performance.now() - a); return r };
          try { play() } catch (e) { }
          var tick = function () {
            var now = performance.now(), s = sig();
            if (s !== before && firstMove === null && now - tClick > 30) firstMove = now - tClick;
            before = s;
            if (last && playing) gaps.push(now - last);
            last = now;
            if (now - tClick < 3000) requestAnimationFrame(tick);
            else {
              window.renderNow = rn;
              try { if (S.playing) pause() } catch (e) { }
              R.play.firstMove = firstMove === null ? null : +firstMove.toFixed(1);
              R.play.drawP50 = pct(dtimes, .5); R.play.drawP95 = pct(dtimes, .95);
              R.play.drawAvg = avg(dtimes); R.play.drawCalls = dtimes.length;
              R.play.frameP50 = pct(gaps, .5); R.play.frameP95 = pct(gaps, .95);
              R.play.fps = gaps.length ? +(1000 / avg(gaps)).toFixed(1) : null;
              R.play.droppedPct = gaps.length ? +Math.max(0, (3000 / 33.3 - dtimes.length) / (3000 / 33.3) * 100).toFixed(1) : null;
              setTimeout(runRebuild, 300);
            }
          };
          playing = true; requestAnimationFrame(tick);
        }, 500);
      }

      function runRebuild() {
        log('بيقيس إعادة بناء التايم لاين…');
        var t = [], i = 0;
        var step = function () {
          var a = performance.now();
          try { buildTL() } catch (e) { }
          t.push(performance.now() - a);
          if (++i < 5) requestAnimationFrame(step);
          else {
            R.rebuild.p50 = pct(t, .5); R.rebuild.max = pct(t, .99);
            R.mem.nodes = document.getElementsByTagName('*').length;
            try { R.mem.heapMB = +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) } catch (e) { R.mem.heapMB = null }
            R.mem.canvases = document.querySelectorAll('canvas').length;
            R.mem.clipEls = document.querySelectorAll('#lanes .clip').length;
            finish();
          }
        };
        requestAnimationFrame(step);
      }

      function finish() {
        var L = [];
        L.push('تقرير أداء Goby mon');
        L.push('التاريخ: ' + new Date().toISOString());
        L.push('النسخة: ' + (window.BUILD_VERSION || '?') + '  ·  المتصفح: ' + (navigator.userAgent || ''));
        L.push('العنوان: ' + location.href);
        L.push('المشروع: ' + R.clips + ' كليب على ٧ مسارات، مدة ٥ دقايق، ١٩٢٠×١٠٨٠');
        L.push('الميديا: ' + (window.__pbVid ? 'فيديو متولّد بكود' : 'صور بس (الفيديو مش متاح)') + ' + ' + (window.__pbImgs || []).length + ' صورة');
        L.push('');
        L.push('زمن بناء التايم لاين (بناء كامل): ' + R.build.buildTL + ' مللي');
        L.push('الزمن لأول فريم بعد الفتح: ' + R.build.firstFrame + ' مللي');
        L.push('أول فريم متحرك بعد دوسة play: ' + (R.play.firstMove === null ? 'مفيش' : R.play.firstMove + ' مللي'));
        L.push('زمن الفريم (draw): p50 ' + R.play.drawP50 + ' مللي · p95 ' + R.play.drawP95 + ' مللي · متوسط ' + R.play.drawAvg + ' مللي');
        L.push('فجوة الفريمات: p50 ' + R.play.frameP50 + ' مللي · p95 ' + R.play.frameP95 + ' مللي · ~' + R.play.fps + ' فريم/ثانية');
        L.push('فريمات متأخرة عن ٣٠/ث في أول ٣ ثواني: ' + R.play.droppedPct + '%');
        L.push('إعادة بناء التايم لاين: p50 ' + R.rebuild.p50 + ' مللي · أقصى ' + R.rebuild.max + ' مللي');
        L.push('الرام (JS heap): ' + R.mem.heapMB + ' ميجا · عقد DOM: ' + R.mem.nodes + ' · كانفاسات: ' + R.mem.canvases + ' · كليبات في التايم لاين: ' + R.mem.clipEls);
        L.push('');
        L.push('ملحوظة: أرقام زمن الفريم بتعتمد على جهازك وكارت الشاشة. ابعت الملف ده زي ما هو.');
        var txt = L.join('\n');
        out(txt); log('خلص ✓');
        window.__pbReport = txt;
        try {
          var b = new Blob([txt], { type: 'text/plain' }), u = URL.createObjectURL(b), a = document.createElement('a');
          a.href = u; a.download = 'goby-perf-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.txt';
          document.body.appendChild(a); a.click(); setTimeout(function () { try { URL.revokeObjectURL(u); a.remove() } catch (e) { } }, 4000);
        } catch (e) { }
      }
    }

    function save() {
      var txt = window.__pbReport || '';
      if (!txt) return;
      try {
        var b = new Blob([txt], { type: 'text/plain' }), u = URL.createObjectURL(b), a = document.createElement('a');
        a.href = u; a.download = 'goby-perf.txt'; document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(u); a.remove() } catch (e) { } }, 4000);
      } catch (e) { }
    }
    function copy() { try { navigator.clipboard.writeText(window.__pbReport || '') } catch (e) { } }
    function bind() {
      var s = document.getElementById('pbSave'), c = document.getElementById('pbCopy'), x = document.getElementById('pbX');
      if (s) s.onclick = save; if (c) c.onclick = copy;
      if (x) x.onclick = function () { try { box.remove() } catch (e) { } };
    }

    /* ---------- إقلاع ---------- */
    var tries = 0;
    (function boot() {
      tries++;
      if (!(window.S && window.buildTL && window.draw && document.getElementById('cv'))) {
        if (tries < 120) return setTimeout(boot, 250);
        return log('البرنامج مش جاهز — جرّب تحديث الصفحة');
      }
      bind();
      log('بيجهّز الميديا…');
      var urls = ['alley_bg.png', 'assets/gm-dub-bg.png', 'assets/gm-dub-mark.png', 'alley_bg_blur.png'];
      Promise.all(urls.map(function (u) { return img(u) })).then(function (res) {
        var imgs = res.filter(Boolean);
        if (!imgs.length) { var c = genImage(1920, 1080, '#20304a', '#c04a6a'); imgs = [c]; }
        window.__pbImgs = imgs;
        return genVideo().then(function (v) { window.__pbVid = v; });
      }).then(function () {
        log('الميديا جاهزة — بيبني المشروع…');
        setTimeout(main, 400);
      }).catch(function (e) { log('حصل خطأ: ' + (e && e.message || e)) });
    })();
  } catch (e) { try { console.warn('perfbench', e) } catch (_) { } }
})();
