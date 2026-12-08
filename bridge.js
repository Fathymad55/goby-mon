/* bridge.js — جسر اختياري: البرنامج بيسأل عنوان واحد كل كام ثانية لو الجسر شغال،
   بينفّذ أي أمر جاي من الكتالوج بس، وبيرجّع اللي شايفه. مفيش عنوان ولا توكن في الريبو.
   الجسر مقفول افتراضيًا؛ وهو مقفول مفيش سؤال ولا إرسال. */
(function () {
  var K_URL = 'goby.bridge.url', K_TOK = 'goby.bridge.tok', K_ON = 'goby.bridge.on';
  var state = { on: false, phase: 'off', lastAt: 0, lastCmd: '', lastErr: '', outcome: '', polls: 0, sent: 0 };
  var timer = null, busy = false;

  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k) || ''; if (v === null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return ''; }
  }
  function cfg() { return { url: ls(K_URL), token: ls(K_TOK), on: ls(K_ON) === '1' }; }
  function save(c) {
    if (c.url !== undefined) ls(K_URL, c.url);
    if (c.token !== undefined) ls(K_TOK, c.token);
    if (c.on !== undefined) ls(K_ON, c.on ? '1' : null);
    apply();
  }
  /* الحالة اللي بتتبعت: مفيش مسارات بره مجلد الشغل، ومفيش أي توكن */
  function snapshot() {
    var out = { cmd: state.lastCmd, outcome: state.outcome || null, ok: null, error: state.lastErr || null, clips: null, playhead: null, project: null, assistant: '', at: Date.now() };
    try {
      var info = window.BUS.run('timeline.info');
      if (info && info.ok) { out.clips = info.result.clips; out.playhead = info.result.playhead; }
    } catch (e) {}
    try { out.project = (window.PROJ && (PROJ.name || PROJ.title)) || document.title || ''; } catch (e) {}
    try { var lg = document.querySelector('.alog .aline:last-child'); out.assistant = lg ? String(lg.textContent).slice(0, 300) : ''; } catch (e) {}
    return out;
  }
  /* عنوان الحالة مشتق من عنوان الأوامر: /cmd → /state */
  function stateUrl(u) {
    var x = String(u || '').replace(/\/+$/, '');
    if (/\/cmd$/.test(x)) return x.replace(/\/cmd$/, '/state');
    return x + '/state';
  }
  function post(url, token, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bridge-Token': token }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }); });
  }
  var DESTRUCTIVE = { 'clip.delete': 1, 'timeline.exportWasm': 1, 'timeline.exportStart': 1 };
  var OPTIONAL = { at: 1, dur: 1, x: 1, y: 1, sc: 1, by: 1, dir: 1, which: 1, edge: 1, path: 1, value: 1, w: 1, h: 1, fps: 1, name: 1, text: 1, kind: 1, tool: 1 };
  function validateStrict(item) {
    var o = item;
    if (typeof item === 'string') { try { o = JSON.parse(item); } catch (e) { return { ok: false, why: 'garbage' }; } }
    if (!o || typeof o !== 'object') return { ok: false, why: 'garbage' };
    var cmd = String(o.cmd || o.command || '');
    if (!cmd) return { ok: false, why: 'no_command' };
    var cat = (window.BUS.catalog() || []).filter(function (c) { return c.name === cmd; })[0];
    if (!cat) return { ok: false, cmd: cmd, why: 'unknown_cmd' };
    var args = (o.args && typeof o.args === 'object') ? o.args : {};
    var need = Object.keys(cat.args || {}).filter(function (k) { return !OPTIONAL[k]; });
    for (var i = 0; i < need.length; i++) {
      if (args[need[i]] === undefined || args[need[i]] === null || args[need[i]] === '') return { ok: false, cmd: cmd, why: 'missing_arg:' + need[i] };
    }
    var extra = Object.keys(args).filter(function (k) { return !(k in (cat.args || {})) && !OPTIONAL[k]; });
    if (extra.length) return { ok: false, cmd: cmd, why: 'unknown_arg:' + extra[0] };
    var v = window.ASST && ASST.validate ? ASST.validate({ cmd: cmd, args: args }) : { ok: true, cmd: cmd, args: args };
    if (!v.ok) return { ok: false, cmd: cmd, why: v.why || 'invalid' };
    return { ok: true, cmd: v.cmd, args: v.args || args };
  }
  function askUser(cmd) {
    return new Promise(function (res) {
      var host = document.querySelector('.alog') || document.body;
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<span>الجسر عايز ينفّذ «' + cmd + '» — أنفّذ؟</span><button data-y="1">أيوه</button><button data-n="1">لأ</button>';
      host.appendChild(bar);
      var done = false;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || done) return;
        done = true; bar.remove(); res(!!b.dataset.y);
      });
    });
  }
  /* الصورة مش بتوقف الأمر: لو فشلت، الـ state بيتبعت من غيرها وبسبب */
  function withImage(url, token, payload) {
    return capture().then(function (cap) {
      if (cap && cap.dataUrl) { payload.image = cap.dataUrl; payload.imageBytes = cap.bytes; }
      else payload.imageError = (cap && cap.error) || 'capture_failed';
      return post(url, token, payload);
    }).catch(function (e) {
      payload.imageError = String(e && e.message || e).slice(0, 80);
      return post(url, token, payload);
    });
  }
  function poll() {
    var c = cfg();
    if (!c.on || !c.url) { state.phase = 'off'; paint(); return; }
    if (busy) return;
    busy = true; state.polls++;
    fetch(c.url, { headers: { 'X-Bridge-Token': c.token } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        state.lastAt = Date.now(); state.phase = 'connected';
        var item = j && (j.command || j.cmd || (j.pending && j.pending[0]));
        if (!item) { paint(); busy = false; return; }
        var v = validateStrict(item);
        if (!v.ok) {
          state.lastCmd = v.cmd || ''; state.lastErr = v.why; state.outcome = 'refused_validation';
          return withImage(stateUrl(c.url), c.token, Object.assign(snapshot(), { ok: false, error: v.why, outcome: 'refused_validation' }));
        }
        var go = function () {
          var res = window.BUS.run(v.cmd, v.args || {});
          state.lastCmd = v.cmd; state.lastErr = res.ok ? '' : String(res.error || 'failed');
          state.sent++; state.outcome = res.ok ? 'executed' : 'failed_in_bus';
          return withImage(stateUrl(c.url), c.token, Object.assign(snapshot(), { ok: !!res.ok, outcome: state.outcome }));
        };
        if (DESTRUCTIVE[v.cmd]) {
          return askUser(v.cmd).then(function (yes) {
            if (!yes) {
              state.lastCmd = v.cmd; state.lastErr = 'refused_by_user'; state.outcome = 'refused_by_user';
              return withImage(stateUrl(c.url), c.token, Object.assign(snapshot(), { ok: false, error: 'refused_by_user', outcome: 'refused_by_user' }));
            }
            return go();
          });
        }
        return go();
      })
      .catch(function (e) { state.phase = 'waiting'; state.lastErr = String(e && e.message || e).slice(0, 120); paint(); })
      .then(function () { busy = false; paint(); });
  }
  /* صورة الشاشة: بيتصوّر الكانفس الحقيقي (البرفيو + التايم لاين) — مفيش نصوص
     ولا حقول إعدادات في الصورة، فالتوكن والمفتاح مش ممكن يتسربوا منها. */
  function capture() {
    return new Promise(function (res) {
      try {
        var cvs = Array.prototype.slice.call(document.querySelectorAll('canvas')).filter(function (c) {
          return c.offsetWidth > 40 && c.offsetHeight > 20 && c.width > 0 && c.height > 0;
        });
        if (!cvs.length) return res({ error: 'no_canvas' });
        var W = Math.min(1280, Math.max.apply(null, cvs.map(function (c) { return c.width; })));
        var H = cvs.reduce(function (a, c) { return a + Math.round(c.height * (W / c.width)); }, 0);
        if (H > 4000) H = 4000;
        var out = document.createElement('canvas');
        out.width = W; out.height = Math.min(H, 1600);
        var g = out.getContext('2d');
        g.fillStyle = '#101014'; g.fillRect(0, 0, out.width, out.height);
        var y = 0;
        for (var i = 0; i < cvs.length && y < out.height; i++) {
          var c = cvs[i], h = Math.round(c.height * (W / c.width));
          try { g.drawImage(c, 0, y, W, h); } catch (e) {}
          y += h;
        }
        var q = 0.72, data = out.toDataURL('image/jpeg', q);
        var tries = 0;
        while (data.length * 0.75 > 300 * 1024 && tries < 6) {
          tries++;
          var sc = Math.sqrt((300 * 1024) / (data.length * 0.75));
          var c2 = document.createElement('canvas');
          c2.width = Math.max(80, Math.round(out.width * sc)); c2.height = Math.max(60, Math.round(out.height * sc));
          c2.getContext('2d').drawImage(out, 0, 0, c2.width, c2.height);
          out = c2; q = Math.max(0.4, q - 0.08); data = out.toDataURL('image/jpeg', q);
        }
        res({ dataUrl: data, bytes: Math.round(data.length * 0.75), w: out.width, h: out.height });
      } catch (e) { res({ error: String(e && e.message || e).slice(0, 80) }); }
    });
  }
  function apply() {
    var c = cfg();
    state.on = !!c.on;
    if (timer) { clearInterval(timer); timer = null; }
    if (state.on) { state.phase = 'waiting'; timer = setInterval(poll, 4000); poll(); }
    else state.phase = 'off';
    paint();
  }
  function paint() {
    var el = document.getElementById('brstate');
    if (!el) return;
    var t = state.lastAt ? new Date(state.lastAt).toLocaleTimeString('ar-EG') : '';
    el.textContent = state.phase === 'off' ? 'الجسر: مقفول'
      : state.phase === 'connected' ? ('الجسر: متصل — آخر تبادل ' + t + ' · ' + state.sent + ' أمر')
        : 'الجسر: مستني الرد';
    el.dataset.phase = state.phase;
  }
  window.ASSTBRIDGE = {
    cfg: function () { return { url: ls(K_URL), tokenSet: !!ls(K_TOK), on: ls(K_ON) === '1' }; },
    save: save, poll: poll, state: function () { return Object.assign({}, state); },
    snapshot: snapshot, apply: apply, capture: capture, _poll: poll
  };
  apply();
})();
