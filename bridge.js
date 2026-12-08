/* bridge.js — جسر اختياري: البرنامج بيسأل عنوان واحد كل كام ثانية لو الجسر شغال،
   بينفّذ أي أمر جاي من الكتالوج بس، وبيرجّع اللي شايفه. مفيش عنوان ولا توكن في الريبو.
   الجسر مقفول افتراضيًا؛ وهو مقفول مفيش سؤال ولا إرسال. */
(function () {
  var K_URL = 'goby.bridge.url', K_TOK = 'goby.bridge.tok', K_ON = 'goby.bridge.on';
  var state = { on: false, phase: 'off', lastAt: 0, lastCmd: '', lastErr: '', polls: 0, sent: 0 };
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
    var out = { cmd: state.lastCmd, ok: null, error: state.lastErr || null, clips: null, playhead: null, project: null, assistant: '', at: Date.now() };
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
        var v = window.ASST && ASST.validate ? ASST.validate(item) : { ok: false, why: 'no_validator' };
        if (!v.ok) {
          state.lastCmd = ''; state.lastErr = v.why;
          return post(stateUrl(c.url), c.token, Object.assign(snapshot(), { ok: false, error: v.why, refused: true }));
        }
        var res = window.BUS.run(v.cmd, v.args || {});
        state.lastCmd = v.cmd; state.lastErr = res.ok ? '' : String(res.error || 'failed');
        state.sent++;
        return post(stateUrl(c.url), c.token, Object.assign(snapshot(), { ok: !!res.ok }));
      })
      .catch(function (e) { state.phase = 'waiting'; state.lastErr = String(e && e.message || e).slice(0, 120); paint(); })
      .then(function () { busy = false; paint(); });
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
    snapshot: snapshot, apply: apply, _poll: poll
  };
  apply();
})();
