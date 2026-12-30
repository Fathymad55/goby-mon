/* bridge.js — الجسر الاختياري: البرنامج بيسأل الريلّاي كل 5 ثواني عن أوامر،
   بينفّذها حرفيًا (نفس الأمر ونفس الوسائط أو رفض بالسبب)، وبيرجّع اللي شايفه + صورة.
   المفتاح بيتكتب مرة في الإعدادات وبيتحفظ على الجهاز بس — مفيش مفتاح في الريبو.
   الجسر مقفول افتراضيًا؛ مقفول = مفيش سؤال ولا إرسال. */
(function () {
  var RELAY = 'https://relay-k7q2.fathyahmedesebaey2019.workers.dev';
  var K_URL = 'goby.relay.url', K_KEY = 'goby.relay.key', K_ON = 'goby.relay.on';
  var DESTRUCTIVE = { 'clip.delete': 1, 'timeline.exportWasm': 1, 'timeline.exportStart': 1 };
  var OPTIONAL = { at: 1, dur: 1, x: 1, y: 1, sc: 1, by: 1, dir: 1, which: 1, edge: 1, path: 1, value: 1, w: 1, h: 1, fps: 1, name: 1, text: 1, kind: 1, tool: 1, in: 1, out: 1, vol: 1, on: 1 };
  var st = { on: false, phase: 'off', lastAt: 0, lastCmd: '', lastErr: '', outcome: '', ran: 0 };
  var relay = null;
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k) || ''; if (v === null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return ''; }
  }
  function cfg() { var k = ls(K_KEY), f = ls(K_ON); return { url: ls(K_URL) || RELAY, key: k, on: f === '1' }; }
  function save(c) {
    if (c.url !== undefined) ls(K_URL, c.url);
    if (c.key !== undefined) ls(K_KEY, c.key);
    if (c.on !== undefined) ls(K_ON, c.on ? '1' : '0');
    apply();
  }
  function spec(text) {
    var t = String(text || '').trim();
    if (!t) return { ok: false, why: 'empty' };
    if (t.charAt(0) === '{') {
      var o; try { o = JSON.parse(t); } catch (e) { return { ok: false, why: 'garbage' }; }
      return { ok: true, cmd: o.cmd || o.command, args: o.args || {} };
    }
    var m = t.match(/^([a-zA-Z][\w.]*)\s*(.*)$/);
    if (!m) return { ok: false, why: 'not_a_command_spec' };
    var args = {};
    if (m[2]) { try { args = JSON.parse(m[2]); } catch (e) { return { ok: false, why: 'garbage_args' }; } }
    return { ok: true, cmd: m[1], args: args };
  }
  function validateStrict(item) {
    var s = spec(item && item.text !== undefined ? item.text : item);
    if (!s.ok) return { ok: false, why: s.why };
    var cmd = String(s.cmd || '');
    if (!cmd) return { ok: false, why: 'no_command' };
    var cat = (window.BUS.catalog() || []).filter(function (c) { return c.name === cmd; })[0];
    if (!cat) return { ok: false, cmd: cmd, why: 'unknown_cmd' };
    var args = (s.args && typeof s.args === 'object') ? s.args : {};
    var need = Object.keys(cat.args || {}).filter(function (k) { return !OPTIONAL[k]; });
    for (var i = 0; i < need.length; i++) {
      if (args[need[i]] === undefined || args[need[i]] === null || args[need[i]] === '') return { ok: false, cmd: cmd, why: 'missing_arg:' + need[i] };
    }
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
  function snapshot() {
    var o = { pageId: window.RELAY_PAGE_ID || null, version: window.BUILD_VERSION || null,
      catalogCount: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).length : null,
      commands: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).slice(0, 10).map(function (c) { return c.name || c; }) : null,
      project: '', clips: null, playhead: null, preview: '', lastAction: st.lastCmd, outcome: st.outcome || null, ok: null, error: st.lastErr || null, at: Date.now() };
    try { var i = window.BUS.run('timeline.info'); if (i.ok) { o.clips = i.result.clips; o.playhead = i.result.playhead; } } catch (e) {}
    try { var cv = document.getElementById('pvcv'); if (cv) o.preview = cv.width + 'x' + cv.height; } catch (e) {}
    try { o.project = (window.PROJ && (PROJ.name || PROJ.title)) || document.title || ''; } catch (e) {}
    try { var lg = document.querySelector('.alog .aline:last-child'); o.assistant = lg ? String(lg.textContent).slice(0, 200) : ''; } catch (e) {}
    try { if (relay && relay.results) o.results = relay.results(); } catch (e) {}
    if (st.img && Date.now() - (st.imgAt || 0) < 120000) o.image = st.img;
    if (st.imgErr) o.imageError = st.imgErr;
    return o;
  }
  function capture() {
    return new Promise(function (res) {
      try {
        var cvs = Array.prototype.slice.call(document.querySelectorAll('canvas')).filter(function (c) { return c.offsetWidth > 40 && c.offsetHeight > 20 && c.width > 0; });
        if (!cvs.length) return res({ error: 'no_canvas' });
        var W = Math.min(1280, Math.max.apply(null, cvs.map(function (c) { return c.width; })));
        var H = Math.min(1600, cvs.reduce(function (a, c) { return a + Math.round(c.height * (W / c.width)); }, 0));
        var out = document.createElement('canvas'); out.width = W; out.height = H;
        var g = out.getContext('2d'); g.fillStyle = '#101014'; g.fillRect(0, 0, W, H);
        var y = 0;
        for (var i = 0; i < cvs.length && y < H; i++) { var c = cvs[i], h = Math.round(c.height * (W / c.width)); try { g.drawImage(c, 0, y, W, h); } catch (e) {} y += h; }
        var q = 0.72, data = out.toDataURL('image/jpeg', q), tries = 0;
        while (data.length * 0.75 > 300 * 1024 && tries < 6) {
          tries++; var sc = Math.sqrt((300 * 1024) / (data.length * 0.75));
          var c2 = document.createElement('canvas'); c2.width = Math.max(80, Math.round(out.width * sc)); c2.height = Math.max(60, Math.round(out.height * sc));
          c2.getContext('2d').drawImage(out, 0, 0, c2.width, c2.height); out = c2; q = Math.max(0.4, q - 0.08); data = out.toDataURL('image/jpeg', q);
        }
        res({ dataUrl: data, bytes: Math.round(data.length * 0.75), w: out.width, h: out.height });
      } catch (e) { res({ error: String(e && e.message || e).slice(0, 80) }); }
    });
  }
  function onCommand(item) {
    return new Promise(function (resolve, reject) {
      st.lastAt = Date.now(); st.phase = 'connected';
      var v = validateStrict(item);
      if (!v.ok) {
        st.lastCmd = v.cmd || ''; st.lastErr = v.why; st.outcome = 'refused_validation'; paint();
        return reject(new Error(v.why));
      }
      var go = function () {
        var res = window.BUS.run(v.cmd, v.args || {});
        st.lastCmd = v.cmd; st.lastErr = res.ok ? '' : String(res.error || 'failed');
        st.outcome = res.ok ? 'executed' : 'failed_in_bus';
        if (res.ok) st.ran++;
        paint();
        /* صورة الشاشة بعد كل أمر — لو فشلت، الـ state بيتبعت من غيرها */
        capture().then(function (cap) {
          if (cap && cap.dataUrl) { st.img = cap.dataUrl; st.imgAt = Date.now(); st.imgErr = ''; }
          else { st.imgErr = (cap && cap.error) || 'capture_failed'; }
          if (res.ok) return resolve(); else return reject(new Error(st.lastErr));
        }).catch(function (e) { st.imgErr = String(e && e.message || e).slice(0, 60); if (res.ok) resolve(); else reject(new Error(st.lastErr)); });
      };
      if (DESTRUCTIVE[v.cmd]) {
        return askUser(v.cmd).then(function (yes) {
          if (!yes) { st.lastCmd = v.cmd; st.lastErr = 'refused_by_user'; st.outcome = 'refused_by_user'; paint(); return reject(new Error('refused_by_user')); }
          go();
        });
      }
      go();
    });
  }
  function apply() {
    var c = cfg();
    if (relay) { try { relay.stop(); } catch (e) {} relay = null; }
    st.on = !!c.on;
    if (!st.on) { st.phase = 'off'; paint(); return; }
    if (!c.key) { st.phase = 'nokey'; paint(); return; }
    if (!window.createRelay) { st.phase = 'noclient'; paint(); return; }
    st.phase = 'waiting'; paint();
    relay = window.createRelay({ url: c.url, key: c.key, onCommand: onCommand, getState: function () { return snapshot(); }, pollMs: 5000, heartbeatMs: 600000,
      onError: function (err) {
        var m = String((err && err.message) || err);
        st.lastErr = m;
        st.phase = / (401|403) /.test(m) ? 'badkey' : 'offline';
        paint();
      } });
  }
  function paint() {
    var el = document.getElementById('brstate');
    if (!el) return;
    var t = st.lastAt ? new Date(st.lastAt).toLocaleTimeString('ar-EG') : '';
    var ver = window.BUILD_VERSION ? (' · النسخة ' + window.BUILD_VERSION) : '';
    el.textContent = st.phase === 'off' ? ('الجسر: مقفول' + ver + ' — دوس تشغيل')
      : st.phase === 'nokey' ? ('الجسر: مش متصل — المفتاح ناقص. الصقه في الخانة اللي فوق مرة واحدة وبيتحفظ على الجهاز بس' + ver)
        : st.phase === 'noclient' ? ('الجسر: مش قادر يبدأ — عميل الجسر مش متحمّل' + ver)
          : st.phase === 'connected' ? ('الجسر: متصل' + ver + ' — آخر تبادل ' + t + ' · ' + st.ran + ' أمر')
            : st.phase === 'badkey' ? ('الجسر: المفتاح مرفوض من الريلّاي — اتأكد من المفتاح (أو امسحه من الخانة اللي فوق)' + ver)
              : st.phase === 'offline' ? ('الجسر: الشبكة مش رادة — بيحاول تاني كل نص دقيقة' + ver)
                : ('الجسر: مستني الاتصال' + ver);
    el.dataset.phase = st.phase;
    var btn = document.getElementById('asstRelayOn');
    if (btn) btn.textContent = st.on ? 'إيقاف' : 'تشغيل';
  }
  try { fetch('version.json').then(function (r) { return r.json(); }).then(function (v) { if (v && v.version) window.SERVER_VERSION = v.version; }).catch(function () {}); } catch (e) {}
  window.ASSTBRIDGE = {
    clearQueue: function () { try { return relay ? relay.clear().catch(function () { return -1; }) : Promise.resolve(0); } catch (e) { return Promise.resolve(0); } },
    cfg: function () { return { url: ls(K_URL) || RELAY, keySet: !!ls(K_KEY), on: ls(K_ON) === '1' }; },
    keyValue: function () { return ls(K_KEY) || ''; },
    save: save, paint: paint, state: function () { return Object.assign({}, st); }, snapshot: snapshot,
    capture: capture, validateStrict: validateStrict, apply: apply, _onCommand: onCommand, url: RELAY
  };
  apply();
})();
