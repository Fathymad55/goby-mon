/* ⚠️ غير مستخدم: الملف ده مش متحمّل في index.html ولا داخل في أي bundle، فكل
   معالجات الكيبورد اللي جواه (مسافة/أسهم/Home/End) عمرها ما بتشتغل. الاختصارات
   الحقيقية في gm-keys.js. لو هتستخدمه، اشيل البانر ده وضيفه في tools/bundle.mjs. */
/* play.js — playback for the new shell: play/pause, a playhead that really advances,
   the preview drawing every visible clip at the current time (tool clips through their
   own render(), media clips through their frame strips), frame-accurate seek at the
   project fps, and space to toggle. Numbers come from PB.stats(), never from a claim. */
(function () {
  var FPS = 30;
  var playing = false, t = 0, raf = 0, last = 0, tmp = null;
  var frames = [], startedAt = 0;

  function tl() { return window.__tl; }
  function dur() { var s = tl() ? tl().state : null; if (!s) return 0; var d = 0; s.clips.forEach(function (c) { d = Math.max(d, c.start + c.dur); }); return d || 0; }
  function q(v) { return Math.round(v * FPS) / FPS; }

  function pv() {
    var f = document.getElementById('frame');
    if (!f) return null;
    var c = document.getElementById('pvcv');
    if (!c) {
      c = document.createElement('canvas');
      c.id = 'pvcv';
      c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      var tc = document.getElementById('toolcv');
      f.insertBefore(c, tc || null);
    }
    return c;
  }

  function size(c) {
    var r = c.getBoundingClientRect();
    var w = Math.max(160, Math.round(r.width) || 320), h = Math.max(120, Math.round(r.height) || 240);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return c;
  }

  /* one media element per source, shared by preview and export */
  var MEDIA = {};
  function mediaEl(cl) {
    var k = cl.src;
    var e = MEDIA[k];
    if (!e) {
      if (cl.kind === 'video') {
        var v = document.createElement('video');
        v.src = k; v.muted = true; v.playsInline = true; v.preload = 'auto';
        e = MEDIA[k] = { el: v, ok: true };
      } else {
        var im = new Image();
        e = MEDIA[k] = { el: im, ok: false };
        im.onload = function () { e.ok = true; try { if (window.PB && PB.drawAt && tl()) PB.drawAt(tl().state.playhead || 0); } catch (x) {} };
        im.onerror = function () { e.ok = false; };
        im.src = k;
      }
    }
    return e;
  }
  function trackOrder(s) {
    var m = {};
    (s.tracks || []).forEach(function (tr, i) { m[tr.id] = i; });
    return m;
  }

  /* composite() is the one draw path: the preview calls it on #pvcv, export calls it
     on a canvas of the project's own size. Nothing here reads the playhead or scroll. */
  function composite(c, time) {
    var g = c.getContext('2d');
    var s = tl().state, order = trackOrder(s);
    g.clearRect(0, 0, c.width, c.height);
    var vis = s.clips.filter(function (cl) { return time >= cl.start && time < cl.start + cl.dur; });
    /* lower tracks first, so the top track ends up on top */
    vis.sort(function (a, b) { return (order[b.track] || 0) - (order[a.track] || 0); });
    for (var i = 0; i < vis.length; i++) {
      var cl = vis[i], local = Math.max(0, time - cl.start);
      /* كل كليب يبدأ بشفافية كاملة: كليب قبله ممكن يكون سايب alpha=0 فيفسد اللي بعده */
      g.globalAlpha = 1;
      var tool = cl.st && window.STC ? window.STC.get(cl.st.tool) : null;
      if (tool && tool.render && !tool.stub) {
        var p = cl.st.params || {};
        try { if (window.__kf && window.__kf.paramsAt) p = window.__kf.paramsAt(cl, local) || p; } catch (e) {}
        if (!tmp) tmp = document.createElement('canvas');
        tmp.width = c.width; tmp.height = c.height;
        try { tool.render(tmp, p, local, { dur: cl.dur }); g.drawImage(tmp, 0, 0, c.width, c.height); } catch (e) {}
        g.globalAlpha = 1;
      } else if (cl.type === 'media' && cl.src) {
        var m = mediaEl(cl);
        if (m && m.ok) {
          var pm = cl.p || { x: .5, y: .5, sc: 1, op: 1 };
          if (cl.kind === 'video') {
            var want = (cl['in'] || 0) + local;
            try { if (Math.abs((m.el.currentTime || 0) - want) > 0.12) m.el.currentTime = want; } catch (e) {}
          }
          /* cover: fill the frame, keep the aspect */
          var iw = m.el.naturalWidth || m.el.videoWidth || 0, ih = m.el.naturalHeight || m.el.videoHeight || 0;
          if (iw && ih) {
            var sc = (pm.sc || 1) * Math.max(c.width / iw, c.height / ih);
            var dw = iw * sc, dh = ih * sc;
            var dx = (c.width - dw) * (pm.x === undefined ? .5 : pm.x);
            var dy = (c.height - dh) * (pm.y === undefined ? .5 : pm.y);
            try { g.globalAlpha = (pm.op === undefined ? 1 : pm.op); g.drawImage(m.el, dx, dy, dw, dh); g.globalAlpha = 1; } catch (e) {}
          }
        }
      } else if (cl.thumbs && cl.thumbs.length) {
        var k = Math.min(cl.thumbs.length - 1, Math.floor(local / Math.max(.001, cl.dur) * cl.thumbs.length));
        var th = cl.thumbs[k];
        if (th) { try { g.drawImage(th, 0, 0, c.width, c.height); } catch (e) {} }
      }
    }
    return vis.length;
  }

  /* ---------- الصوت: مقطع صوتي بمستوى وكتم وفيْد ---------- */
  var AUD = {};
  function audioEl(src) {
    var e = AUD[src];
    if (!e) { var a = document.createElement('audio'); a.src = src; a.preload = 'auto'; e = AUD[src] = a; }
    return e;
  }
  /* الكسب عند لحظة داخل الكليب: مستوى × الكتم × الفيد إن/آوت */
  function gainAt(cl, local) {
    var v = (cl.vol === undefined ? 1 : Math.max(0, Math.min(1, cl.vol)));
    if (cl.mute) return 0;
    var fi = Math.max(0, cl.fadeIn || 0), fo = Math.max(0, cl.fadeOut || 0);
    if (fi > 0 && local < fi) v *= Math.max(0, local / fi);
    var rem = (cl.dur || 0) - local;
    if (fo > 0 && rem < fo) v *= Math.max(0, rem / fo);
    return Math.max(0, Math.min(1, v));
  }
  function syncAudio(time) {
    var s = tl() && tl().state; if (!s) return 0;
    var auds = (s.clips || []).filter(function (c) { return c.type === 'audio' && c.src; });
    var live = 0;
    auds.forEach(function (cl) {
      var el = audioEl(cl.src);
      var inside = time >= cl.start && time < cl.start + cl.dur;
      var local = time - cl.start;
      if (!inside) { if (!el.paused) el.pause(); return; }
      var want = (cl['in'] || 0) + local;
      try { if (Math.abs((el.currentTime || 0) - want) > 0.25) el.currentTime = want; } catch (e) {}
      el.volume = gainAt(cl, local);
      if (el.paused && window.__pbPlaying) { try { el.play(); } catch (e) {} }
      if (el.paused) { /* في وضع السكون: بنحسب الكسب بس */ }
      live++;
    });
    return live;
  }
  /* تحميل مسبق: الكليب اللي بره وقت رأس القراءة مش بيترسم، فلو استنينا أول فريم
     بيطلع فاضي لأن الصورة لسه بتحمّل. بنحمّلها وقت الإضافة. */
  function preloadMedia(src, kind) {
    if (!src) return false;
    var e = mediaEl({ src: src, kind: kind || 'image' });
    return !!(e && e.el);
  }
  function drawAt(time) {
    var c = pv(); if (!c) return 0;
    size(c);
    var n = composite(c, time);
    try { syncAudio(time); } catch (e) {}
    var tc = document.getElementById('tct');
    if (tc) tc.textContent = fmt(time);
    var td = document.getElementById('tcd');
    if (td) td.textContent = fmt(dur());
    return n;
  }

  /* frame for export: the project's own size, independent of the preview element */
  function frameAt(time, w, h) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(2, Math.round(w || 1920));
    cv.height = Math.max(2, Math.round(h || 1080));
    var n = composite(cv, time);
    return { canvas: cv, clips: n };
  }

  function fmt(v) {
    v = Math.max(0, v || 0);
    var m = Math.floor(v / 60), s = Math.floor(v % 60), f = Math.floor((v % 1) * 100);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s + '.' + (f < 10 ? '0' : '') + f;
  }

  function playBtn() {
    var b = document.getElementById('pplay');
    if (b) b.textContent = playing ? '⏸' : '▶';
  }

  function step(now) {
    if (!playing) return;
    var dt = (now - last) / 1000; last = now;
    var end = dur();
    t = q(Math.min(end, t + dt));
    var a = performance.now();
    if (tl()) tl().seek(t);
    drawAt(t);
    frames.push({ gap: dt * 1000, cost: performance.now() - a });
    if (t >= end - 1e-6) { stop(); return; }
    raf = requestAnimationFrame(step);
  }

  function play() {
    if (playing) return;
    var end = dur(); if (!end) return;
    if (t >= end - 1e-6) t = 0;
    playing = true; frames = []; startedAt = performance.now(); last = startedAt;
    playBtn();
    if (window.TOOLCLIP && window.TOOLCLIP.hide) window.TOOLCLIP.hide();
    raf = requestAnimationFrame(step);
  }

  function stop() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0; playBtn();
    if (window.TOOLCLIP && window.TOOLCLIP.paint) window.TOOLCLIP.paint();
  }

  function toggle() { playing ? stop() : play(); }

  function seekTo(v) {
    t = q(Math.max(0, Math.min(dur(), v)));
    if (tl()) tl().seek(t);
    drawAt(t);
  }

  function stats() {
    var n = frames.length;
    if (!n) return { frames: 0, fps: 0, avgFrameMs: 0, worstFrameMs: 0, p95FrameMs: 0, droppedOver33ms: 0, durationSec: +dur().toFixed(2) };
    var gaps = frames.map(function (f) { return f.gap; }).sort(function (a, b) { return a - b; });
    var costs = frames.map(function (f) { return f.cost; }).sort(function (a, b) { return a - b; });
    var sum = 0, over = 0;
    gaps.forEach(function (x) { sum += x; if (x > 33.4) over++; });
    var span = startedAt ? (performance.now() - startedAt) / 1000 : 0;
    var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
    return {
      frames: n,
      fps: span ? +(n / span).toFixed(1) : 0,
      avgFrameMs: +avg(gaps).toFixed(1),
      p95FrameMs: +gaps[Math.floor(n * 0.95)].toFixed(1),
      worstFrameMs: +gaps[n - 1].toFixed(1),
      droppedOver33ms: over,
      avgRenderMs: +avg(costs).toFixed(2),
      worstRenderMs: +costs[n - 1].toFixed(2),
      durationSec: +dur().toFixed(2)
    };
  }

  function wire() {
    var b = document.getElementById('pplay');
    if (b) b.onclick = function (e) { e.preventDefault(); toggle(); };
    var pbs = document.querySelectorAll('#pbar .pb');
    if (pbs[0]) pbs[0].onclick = function () { stop(); seekTo(0); };
    if (pbs[1]) pbs[1].onclick = function () { seekTo(t - 1); };
    if (pbs[3]) pbs[3].onclick = function () { seekTo(t + 1); };
    if (pbs[4]) pbs[4].onclick = function () { stop(); seekTo(dur()); };
    document.addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); toggle(); }
      else if (e.key === 'Home') { stop(); seekTo(0); }
      else if (e.key === 'End') { stop(); seekTo(dur()); }
      else if (e.key === 'ArrowLeft') { seekTo(t - 1 / FPS); }
      else if (e.key === 'ArrowRight') { seekTo(t + 1 / FPS); }
    });
    /* scrubbing on the timeline redraws the preview at the same moment */
    if (window.__tl && window.__tl.onRedraw) {
      window.__tl.onRedraw(function () { if (!playing) { t = tl().state.playhead; drawAt(t); } });
    }
  }

  function boot() {
    if (!window.__tl) { setTimeout(boot, 120); return; }
    wire();
    t = window.__tl.state.playhead || 0;
    drawAt(t);
    window.PB = { mediaState: function(){ return Object.keys(MEDIA).map(function(k){ var e=MEDIA[k]; return {src:k, ok:!!e.ok, nw:(e.el.naturalWidth||e.el.videoWidth||0), complete:!!e.el.complete}; }); }, preloadMedia: preloadMedia, gainAt: gainAt, syncAudio: syncAudio, play: play, pause: stop, toggle: toggle, seek: seekTo, drawAt: drawAt, frameAt: frameAt, composite: composite, stats: stats, playing: function () { return playing; }, fps: FPS };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
