/* المساعد — a local command bus on top of window.BUS.
   A command that changes the app runs here and answers immediately, with no network.
   Two things are not done without a confirmation: deleting, and exporting. */
(function () {
  if (window.ASST) return;
  var ar = true;
  function pick(a, b) { return ar ? a : b; }
  var el = null, logEl = null, inp = null, micEl = null, pend = null;

  function say(text, kind, quiet) {
    var d = document.createElement('div');
    d.className = 'aline' + (kind ? ' ' + kind : '');
    d.textContent = text;
    logEl.appendChild(d);
    if (!quiet) { el.classList.add('open'); setTimeout(fitTimeline, 0); }
    logEl.scrollTop = logEl.scrollHeight;
    while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  }
  function run(name, args) {
    var r = window.BUS.run(name, args || {});
    if (!r || r.ok === false) throw new Error((r && r.error) || 'failed');
    return r.result;
  }
  function tc(t) {
    try { return window.I18N && I18N.tc ? I18N.tc(t) : (+t).toFixed(2); } catch (e) { return (+t).toFixed(2); }
  }
  function toolByName(q) {
    var reg = window.TOOLMAN || [], best = null;
    q = String(q || '').trim();
    if (!q) return null;
    reg.forEach(function (x) {
      if (x.id === q || x.name === q) best = best || x;
    });
    if (best) return best;
    reg.forEach(function (x) { if (!best && (x.name.indexOf(q) >= 0 || q.indexOf(x.name) >= 0)) best = x; });
    if (best) return best;
    reg.forEach(function (x) { if (!best && x.id.indexOf(q.toLowerCase()) === 0) best = x; });
    return best;
  }

  /* ---------- the parser: local, instant, no model ---------- */
  var NUM = '(\\d+(?:\\.\\d+)?)';
  var RULES = [
    { re: /^(شغل|تشغيل|play)$/i, run: function () { run('playback.toggle'); return pick('شغّلت المعاينة', 'Playing'); } },
    { re: /^(وقف|إيقاف|باز|pause|stop)$/i, run: function () { run('playback.toggle'); return pick('وقفت المعاينة', 'Paused'); } },
    { re: new RegExp('^(?:روح|اذهب|انتقل|خدني)\\s*(?:ل|إلى|عند|على)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); return pick('رحت لـ ' + tc(+m[1]), 'Moved to ' + tc(+m[1])); } },
    { re: new RegExp('^(?:اقسم|قسّم|اقطع|قص)\\s*(?:عند|على|في)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); var s = run('timeline.split', { t: +m[1] });
        return pick('قصّيت عند ' + tc(+m[1]) + (s && s.clips ? ' — الكليبات بقت ' + s.clips : ''), 'Split at ' + tc(+m[1])); } },
    { re: /^(تراجع|رجّع|undo)$/i, run: function () { run('timeline.undo'); return pick('رجّعت خطوة', 'Undone'); } },
    { re: /^(كرر|redo)$/i, run: function () { run('timeline.redo'); return pick('كررت خطوة', 'Redone'); } },
    { re: /^(احفظ|حفظ|save)$/i, run: function () { var r = run('project.save');
        return pick('حفظت المشروع — ' + r.clips + ' كليب، ' + r.bytes + ' بايت', 'Saved ' + r.clips + ' clips'); } },
    { re: /^(?:افتح|هات|open)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        run('tool.open', { id: t.id }); return pick('فتحت: ' + t.name, 'Opened ' + t.name); } },
    { re: /^(?:ضيف|أضف|add)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        var c = window.TOOLCLIP && TOOLCLIP.add(t.id);
        if (!c) return pick('مش قادر أضيف', 'Could not add');
        return pick('أضفت «' + t.name + '» على المسار ' + c.track + ' عند ' + tc(c.start), 'Added on track ' + c.track); } },
    { re: /^(?:شيل|احذف|امسح|delete)\s*(?:الكليب)?\s*(?:المحدد)?$/i, needsSel: 'delete' },
    { re: /^(?:شيل|احذف|امسح|delete)\s+(.+)$/i, run: function (m) {
        var q = String(m[1] || '').replace(/^الكليب\s*/, '').trim();
        var clips = (window.__tl && window.__tl.state && window.__tl.state.clips) || [];
        var hit = clips.filter(function (c) { return (c.name || (c.n && c.n[0]) || '') === q; })[0] ||
                  clips.filter(function (c) { return ((c.name || (c.n && c.n[0]) || '')).indexOf(q) >= 0; })[0];
        if (!hit) return pick('مفيش كليب اسمه «' + q + '»', 'No clip named ' + q);
        pend = { kind: 'delete', ids: [hit.id] };
        var bar = document.createElement('div');
        bar.className = 'aconf';
        bar.innerHTML = '<span>' + pick('أحذف «' + (hit.name || q) + '»؟', 'Delete it?') + '</span><button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
        logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          bar.remove();
          if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); pend = null; return; }
          try { var r = run('clip.delete', { ids: pend.ids }); pend = null;
            say(pick('حذفت «' + (hit.name || q) + '» — باقي ' + r.left + ' كليب', 'Deleted, ' + r.left + ' left'), 'ok');
          } catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
        });
        return pick('هحذف «' + (hit.name || q) + '» — أكّد', 'Confirm delete');
      } },
  ];

  /* what it thinks the sentence means, so it can be shown before anything runs */
  function nearest(text) {
    var s = String(text || '').toLowerCase();
    var words = { 'قص': 'اقسم عند 5', 'قطع': 'اقسم عند 5', 'split': 'اقسم عند 5',
      'شغل': 'شغل', 'تشغيل': 'شغل', 'play': 'شغل', 'وقف': 'وقف', 'ايقاف': 'وقف', 'pause': 'وقف',
      'حفظ': 'احفظ', 'save': 'احفظ', 'تراجع': 'تراجع', 'undo': 'تراجع',
      'احذف': 'احذف <اسم الكليب>', 'امسح': 'احذف <اسم الكليب>', 'delete': 'احذف <اسم الكليب>',
      'افتح': 'افتح <اسم الأداة>', 'ضيف': 'أضف <اسم الأداة>', 'اضف': 'أضف <اسم الأداة>' };
    var hit = null;
    Object.keys(words).forEach(function (k) { if (!hit && s.indexOf(k) >= 0) hit = words[k]; });
    if (!hit) return null;
    var t = toolByName(s);
    if (t && /افتح|ضيف|اضف/.test(hit)) hit = hit.replace('<اسم الأداة>', t.name);
    return hit;
  }

  function parse(text) {
    var s = String(text || '').trim();
    if (!s) return null;
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i], m = s.match(r.re);
      if (!m) continue;
      if (r.run) { return { text: s, say: r.run(m) }; }
      if (r.needsSel) {
        var sel = [];
        try { sel = (run('selection.info', {}) || {}).ids || []; } catch (e) { sel = []; }
        if (!sel.length) return { text: s, say: pick('مفيش كليب محدد — اختار كليب من التايم لاين الأول وبعدين قول «احذف»', 'Nothing selected - select a clip first') };
        return { confirm: r.needsSel, text: s };
      }
      if (r.confirm) return { confirm: r.confirm, text: s };
      return { text: s, say: r.run(m) };
    }
    if (/^(?:صدّر|تصدير|export)/i.test(s)) return { confirm: 'export', text: s };
    /* not a command it can map: never guess. Offer the closest known shape, or say plainly that it did not understand */
    var guess = nearest(s);
    if (guess) return { understood: guess, text: s };
    return { text: s, say: pick('مش فاهم الأمر: «' + s + '» — مش هخمّن. الأوامر اللي أعرفها: روح لـ 10 · قسّم عند 8 · شغّل · أضف إزالة الخلفية · احفظ · احذف <اسم الكليب>',
      'Not understood, not guessing: ' + s) };
  }

  /* ---------- confirmations: delete and export never run on their own ---------- */
  function askConfirm(kind, text) {
    pend = { kind: kind, text: text };
    var bar = document.createElement('div');
    bar.className = 'aconf';
    var label = kind === 'delete' ? pick('أحذف الكليب المحدد؟', 'Delete the selected clip?')
      : pick('أصدّر المشروع؟ ده بياخد وقت.', 'Export the project?');
    bar.innerHTML = '<span>' + label + '</span><button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
    logEl.appendChild(bar);
    logEl.scrollTop = logEl.scrollHeight;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      bar.remove();
      if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); pend = null; return; }
      var p = pend; pend = null;
      try {
        if (p.kind === 'delete') {
          var r = run('clip.delete', p.ids ? { ids: p.ids } : {});
          say(pick('حذفت ' + r.deleted + ' كليب — باقي ' + r.left, 'Deleted ' + r.deleted + ', ' + r.left + ' left'), 'ok');
        } else {
          var s = run('timeline.exportWasm', {});
          say(pick('بدأ التصدير: ' + s.total + ' فريم — هقولك لما يخلص', 'Export started: ' + s.total + ' frames'), 'ok');
        }
      } catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
    });
  }

  function submit(text) {
    var p = parse(text);
    if (!p) return;
    say('> ' + p.text, 'me');
    if (p.confirm) { askConfirm(p.confirm, p.text); return; }
    if (p.understood) {
      /* it shows the reading first, then waits for the yes before anything changes */
      say(pick('فهمت إنك تقصد: «' + p.understood + '» — أنفّذ؟', 'Understood as: "' + p.understood + '" — run it?'), 'me');
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
      logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        bar.remove();
        if (b.dataset.n) { say(pick('اتلغى — مش هخمّن.', 'Cancelled.')); return; }
        submit(p.understood);
      });
      return;
    }
    say(p.say, p.say && /مش فاهم|Not understood/.test(p.say) ? 'bad' : 'ok');
  }

  /* ---------- the panel: present on open, no setup ---------- */
  function build() {
    el = document.createElement('div');
    el.id = 'asst';
    el.innerHTML =
      '<div class="ahd"><b>' + pick('المساعد', 'Assistant') + '</b><s class="adot"></s>' +
      '<span class="ahint">' + pick('بينفّذ جوّه البرنامج فورًا', 'Runs inside the app') + '</span></div>' +
      '<div class="alog" id="asstLog"></div>' +
      '<div class="arow"><input id="asstIn" type="text" placeholder="' + pick('اكتب أمر… مثال: روح لـ 10', 'Type a command…') + '">' +
      '<button id="asstMic" title="' + pick('ميكروفون', 'Mic') + '">🎙</button>' +
      '<button id="asstGo">' + pick('نفّذ', 'Run') + '</button></div>';
    document.body.appendChild(el);
    logEl = el.querySelector('#asstLog');
    inp = el.querySelector('#asstIn');
    micEl = el.querySelector('#asstMic');
    el.querySelector('#asstGo').addEventListener('click', function () { submit(inp.value); inp.value = ''; });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { submit(inp.value); inp.value = ''; } });
    inp.addEventListener('focus', function () { el.classList.add('open'); setTimeout(fitTimeline, 0); });
    inp.addEventListener('blur', function () { setTimeout(function () { if (!el.querySelector('.aconf')) { el.classList.remove('open'); fitTimeline(); } }, 120); });
    el.querySelector('.ahd').addEventListener('dblclick', function () { el.classList.toggle('open'); });
    wireMic();
    say(pick('جاهز — اكتب أمر أو دوس المايك', 'Ready'), 'ok', true);
  }

  /* voice: it shows what it heard and waits for a yes before acting */
  function wireMic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { micEl.disabled = true; micEl.title = pick('الميكروفون مش متاح في المتصفح ده', 'Mic not available here'); return; }
    var rec = new SR();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    micEl.addEventListener('click', function () {
      try { rec.start(); micEl.classList.add('on'); } catch (e) { say(pick('الميكروفون مش شغال دلوقتي', 'Mic unavailable'), 'bad'); }
    });
    rec.onresult = function (e) {
      micEl.classList.remove('on');
      var heard = (e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || '';
      if (!heard) { say(pick('مسمعتش حاجة', 'Heard nothing'), 'bad'); return; }
      /* understood first, then it acts on the yes */
      say(pick('سمعت: «' + heard + '» — أنفّذ؟', 'Heard: "' + heard + '" — run it?'), 'me');
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
      logEl.appendChild(bar);
      bar.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        bar.remove();
        if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); return; }
        submit(heard);
      });
    };
    rec.onerror = function () { micEl.classList.remove('on'); say(pick('الميكروفون: مش قادر أسمع', 'Mic error'), 'bad'); };
    rec.onend = function () { micEl.classList.remove('on'); };
  }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '#asst{position:fixed;inset-inline-start:50%;transform:translateX(-50%);bottom:0;width:460px;max-width:calc(100vw - 24px);background:#10161e;border:1px solid #24303f;border-radius:11px;display:flex;flex-direction:column;z-index:9000;box-shadow:0 14px 34px #000a;font-size:12px;color:#cfd8e6;direction:rtl}' +
      '#asst .ahd{display:none;align-items:center;gap:6px;padding:6px 9px;border-bottom:1px solid #1d2634}' +
      '#asst.open .ahd{display:flex}' +
      '#asst .ahd b{font-size:12px;color:#e8f0fb}' +
      '#asst .adot{width:7px;height:7px;border-radius:50%;background:#37d67a;text-decoration:none}' +
      '#asst .ahint{font-size:10px;color:#6d7b8e;margin-inline-start:auto}' +
      '#asst .alog{display:none;overflow:auto;padding:7px 9px;line-height:1.65;max-height:30vh}' +
      '#asst.open .alog{display:block}' +
      '#asst .aline{padding:1px 0;color:#b9c5d6}' +
      '#asst .aline.me{color:#8fa9cc}' +
      '#asst .aline.ok{color:#8fe0a8}' +
      '#asst .aline.bad{color:#e8a08f}' +
      '#asst .arow{display:flex;gap:6px;padding:6px 7px}' +
      '#asst input{flex:1;background:#0b1119;border:1px solid #26313f;border-radius:8px;color:#dfe8f5;padding:6px 8px;font:inherit}' +
      '#asst button{background:#1b2432;border:1px solid #2b3747;border-radius:8px;color:#cfd8e6;padding:6px 9px;font:inherit;cursor:default}' +
      '#asst button:hover{background:#233045}' +
      '#asst button.on{background:#2a3b52;color:#fff}' +
      '#asst .aconf{display:flex;gap:6px;align-items:center;padding:5px 0;color:#e5c07b}' +
      '#asst .aconf button{padding:3px 8px}';
    document.head.appendChild(s);
  }

  /* the expanded panel takes its height from the timeline instead of sitting on top of the tracks */
  var tlSaved = null;
  function fitTimeline() {
    var tlEl = document.getElementById('tl');
    if (!tlEl) return;
    var h = el && el.classList.contains('open') ? el.getBoundingClientRect().height : 0;
    if (h > 0) {
      if (tlSaved === null) tlSaved = tlEl.getBoundingClientRect().height;
      var want = Math.max(160, tlSaved - h);
      tlEl.style.height = want + 'px';
      if (window.__tl && window.__tl.layout) { try { window.__tl.layout(); } catch (e) {} }
    } else if (tlSaved !== null) {
      tlEl.style.height = '';
      tlSaved = null;
      if (window.__tl && window.__tl.layout) { try { window.__tl.layout(); } catch (e) {} }
    }
  }
  function start() {
    if (el) return;
    css(); build();
  }
  window.ASST = { start: start, submit: submit, parse: parse, say: say, nearest: nearest };
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(start, 300);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 300); });
})();
