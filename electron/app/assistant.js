/* المساعد — a local command bus on top of window.BUS.
   A command that changes the app runs here and answers immediately, with no network.
   Two things are not done without a confirmation: deleting, and exporting. */
(function () {
  if (window.ASST) return;
  var ar = true;
  function pick(a, b) { return ar ? a : b; }
  /* أي نص جاي من مشروع/كليب بيتكتب في HTML لازم يتعمله escape */
  function aesc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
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
    var reg = window.TOOLMAN || [];
    q = String(q || '').trim();
    if (!q) return null;
    function find(list) {
      var best = null;
      list.forEach(function (x) {
        if (x.id === q || x.name === q) best = best || x;
      });
      if (best) return best;
      list.forEach(function (x) { if (!best && (x.name.indexOf(q) >= 0 || q.indexOf(x.name) >= 0)) best = x; });
      if (best) return best;
      list.forEach(function (x) { if (!best && x.id.indexOf(q.toLowerCase()) === 0) best = x; });
      return best;
    }
    return find(reg) || ((window.STC && STC.list) ? find(STC.list()) : null);
  }

  /* ---------- the parser: local, instant, no model ---------- */
  var NUM = '(\\d+(?:\\.\\d+)?)';
  var RULES = [
    { re: /^(شغل|تشغيل|play)$/i, run: function () { run('playback.toggle'); return pick('شغّلت المعاينة', 'Playing'); } },
    { re: /^(وقف|إيقاف|باز|pause|stop)$/i, run: function () { run('playback.toggle'); return pick('وقفت المعاينة', 'Paused'); } },
    { re: new RegExp('^(?:روح|اذهب|انتقل|خدني)\\s*(?:ل|إلى|عند|على)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); return pick('رحت لـ ' + tc(+m[1]), 'Moved to ' + tc(+m[1])); } },
    { re: /^(?:اقسم|اقطع|قسّم|قص)\s*(?:هنا|دلوقتي|عند راس التشغيل|عند المؤشر)$/i,
      run: function () { var t = (window.__tl && __tl.state && __tl.state.playhead) || 0;
        run('timeline.seek', { t: t }); var s2 = run('timeline.split', { t: t });
        return pick('قصّيت عند ' + tc(t) + (s2 && s2.clips ? ' — الكليبات بقت ' + s2.clips : ''), 'Split at ' + tc(t)); } },
    { re: new RegExp('^(?:اقسم|قسّم|اقطع|قص)\\s*(?:عند|على|في)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); var s = run('timeline.split', { t: +m[1] });
        return pick('قصّيت عند ' + tc(+m[1]) + (s && s.clips ? ' — الكليبات بقت ' + s.clips : ''), 'Split at ' + tc(+m[1])); } },
    { re: /^(تراجع|رجّع|undo)$/i, run: function () { run('timeline.undo'); return pick('رجّعت خطوة', 'Undone'); } },
    { re: /^(كرر|redo)$/i, run: function () { run('timeline.redo'); return pick('كررت خطوة', 'Redone'); } },
    { re: /^(احفظ|حفظ|save)(\s+المشروع|\s+project)?$/i, run: function () {
        var r = null, e1 = null;
        try { r = run('project.save'); } catch (e) { e1 = String((e && e.message) || e); }
        if (r) return pick('حفظت المشروع — ' + r.clips + ' كليب، ' + r.bytes + ' بايت', 'Saved ' + r.clips + ' clips');
        /* المحرّر الأساسي مالوش مسار الحفظ بتاع bus — بنحفظ من زرار «حفظ المشروع» نفسه
           اللي بينزّل ملف .gobyproj، بدل ما نقول «no_timeline» للمستخدم. */
        var bs = document.getElementById('bSaveProj');
        if (bs) { bs.click(); return pick('حفظت المشروع كملف .gobyproj — هينزل في التنزيلات', 'Saved as a .gobyproj file'); }
        return pick('الحفظ مش متاح هنا (' + (e1 || '') + ')', 'Save not available'); } },
    { re: /^(?:افتح|هات|open)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        run('tool.open', { id: t.id }); return pick('فتحت: ' + t.name, 'Opened ' + t.name); } },
    { re: /^(?:ضيف|أضف|add)\s+(?:نص|عنوان|text)\s+(.+)$/i, run: function (m) {
        var txt = String(m[1] || '').trim(); if (!txt) return pick('اكتب النص بعد «ضيف نص»', 'Say the text');
        if (typeof addClip !== 'function') return pick('مش قادر أضيف نص هنا', 'Cannot add text here');
        var at = (window.S && S.t) || 0;
        var c = addClip({ type: 'text', track: 'text', text: txt, dur: 4, start: at,
          p: { size: 72, col: '#ffffff', x: .5, y: .5, bold: true, anim: 'fadeUp', animD: .3, mv: 'none', d3: 0, shb: .3 } }, true);
        try { if (typeof buildTL === 'function') buildTL(); if (window.req) req(); } catch (e) {}
        return pick('أضفت نص «' + txt + '» على مسار النص عند ' + tc(at), 'Added text at ' + tc(at)); } },
    { re: /^(?:ضيف|أضف|add)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        if (t.id === 'cpp3d' || t.id === 'papermorph') return pick('«' + t.name + '» مش كليب في التايم لاين — افتحه من الاستوديو وطبّقه على العنصر', t.name + ' is not a timeline clip - open it in the studio');
        var c = window.TOOLCLIP && TOOLCLIP.add(t.id);
        if (!c && window.STCLIP && STCLIP.addToTimeline) {
          var d = {}; try { d = STC.get(t.id).defaults(); } catch (e) {}
          try { c = STCLIP.addToTimeline({ tool: t.id, params: d, dur: 6 }); } catch (e) {}
        }
        if (!c) return pick('مش قادر أضيف', 'Could not add');
        return pick('أضفت «' + t.name + '» على المسار ' + c.track + ' عند ' + tc(c.start), 'Added on track ' + c.track); } },
    { re: /^(?:شيل|احذف|امسح|delete)\s*(?:الكليب)?\s*(?:المحدد)?$/i, needsSel: 'delete' },
    { re: /^(?:شيل|احذف|امسح|delete)\s*(?:الكليب|المقطع|الفيديو)?\s*(?:ده|دي|دة|ديه|المحدد|اللي عليه|اللي محدده|هو|هي)\s*(?:الكليب|المقطع)?$/i, needsSel: 'delete' },
    { re: /^(?:شيل|احذف|امسح|delete)\s+(.+)$/i, run: function (m) {
        var q = String(m[1] || '').replace(/^الكليب\s*/, '').replace(/\s+(ده|دي|دة|ديه|المحدد)$/, '').trim();
        var clips = (window.__tl && window.__tl.state && window.__tl.state.clips) || [];
        var hit = clips.filter(function (c) { return (c.name || (c.n && c.n[0]) || '') === q; })[0] ||
                  clips.filter(function (c) { return ((c.name || (c.n && c.n[0]) || '')).indexOf(q) >= 0; })[0];
        if (!hit) return pick('مفيش كليب اسمه «' + q + '»', 'No clip named ' + q);
        pend = { kind: 'delete', ids: [hit.id] };
        var bar = document.createElement('div');
        bar.className = 'aconf';
        bar.innerHTML = '<span>' + pick('أحذف «' + aesc(hit.name || q) + '»؟', 'Delete it?') + '</span><button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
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

  /* ---------- قاموس الأوامر: القاموس مبني من نفس قواعد التنفيذ الحقيقية، فأي أمر معروض هنا بينفّذ فعلاً ---------- */
  var REG = [];  /* أوامر بتسجّلها الأدوات بنفسها: {id, ar:[...], ex, run, params} */
  function phrasings(re) {
    try {
      var s = String(re && re.source || "");
      var m = s.match(/\(\?:([^()]*)\)/) || s.match(/\(([^()]*)\)/);
      var inner = m ? m[1] : s;
      return inner.split("|").map(function (x) {
        return x.replace(/\\s\*|\\s\+|\\s/g, " ").replace(/\\d\+\(\?:\\\\\.\\d\+\)\?/g, "رقم")
          .replace(/\[\^?[^\]]*\]/g, "").replace(/[\^$\\]/g, "").replace(/\s+/g, " ").trim();
      }).filter(function (x) { return x && x.length > 1; });
    } catch (e) { return []; }
  }
  function dictList() {
    var out = [];
    RULES.forEach(function (r, i) {
      var ex = phrasings(r.re);
      if (!ex.length) return;
      var kind = r.needsSel ? "بتأكيد" : (r.confirm ? "بتأكيد" : (typeof r.run === "function" ? "تنفيذ مباشر" : ""));
      if (!kind) return;
      var ex0 = ex[0];
      if (/\\d/.test(r.re.source) && !/[0-9]/.test(ex0)) ex0 = ex0 + " 5";
      out.push({ id: "rule" + (i + 1), ar: ex, ex: ex0, kind: kind, src: "المحرر" });
    });
    (window.TOOLMAN || []).forEach(function (t) {
      out.push({ id: "tool.open:" + t.id, ar: ["افتح " + t.name], ex: "افتح " + t.name, kind: "تنفيذ مباشر", src: "أداة", tool: t.id });
      out.push({ id: "tool.add:" + t.id, ar: ["أضف " + t.name], ex: "أضف " + t.name, kind: "تنفيذ مباشر", src: "أداة", tool: t.id });
    });
    REG.forEach(function (x) {
      var ex = x.ex || (x.ar && x.ar[0]) || x.id;
      out.push({ id: x.id, ar: x.ar || [ex], ex: ex, kind: "تنفيذ مباشر", src: x.src || "أداة", run: x.run });
    });
    return out;
  }
  function score(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 3;
    if (b.indexOf(a) >= 0 || a.indexOf(b) >= 0) return 2;
    var wa = a.split(/\s+/).filter(Boolean), wb = b.split(/\s+/).filter(Boolean), n = 0;
    wa.forEach(function (w) { if (w.length > 1 && wb.some(function (v) { return v.indexOf(w) === 0 || w.indexOf(v) === 0; })) n++; });
    return n ? 1 + n / Math.max(wa.length, wb.length) : 0;
  }
  function suggest(text, k) {
    var best = [];
    dictList().forEach(function (c) {
      var sc = 0;
      c.ar.forEach(function (p) { sc = Math.max(sc, score(text, p)); });
      if (sc > 0) best.push({ c: c, sc: sc });
    });
    best.sort(function (a, b) { return b.sc - a.sc; });
    var out = [], seen = {};
    best.forEach(function (x) { if (out.length < (k || 3) && !seen[x.c.ex]) { seen[x.c.ex] = 1; out.push(x.c); } });
    return out;
  }
  window.ASSTCMD = {
    add: function (o) { if (o && o.id && typeof o.run === "function") { REG.push(o); return true } return false },
    list: dictList,
    suggest: suggest,
    run: function (id, args) {
      var hit = REG.filter(function (x) { return x.id === id; })[0];
      if (hit) return hit.run(args || {});
      var m = /^tool\.(open|add):(.+)$/.exec(String(id || ""));
      if (m) return submit(m[1] === "open" ? "افتح " + (toolByName(m[2]) || {}).name : "أضف " + (toolByName(m[2]) || {}).name);
      return null;
    }
  };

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


  /* تطبيع الكتابة المصرية + قاموس الكلمات -> أمر حقيقي */
  function norm(t) {
    t = String(t || '');
    t = t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\u0640/g, '');
    t = t.replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A').replace(/\u0621/g, '');
    t = t.replace(/[\u0660-\u0669]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48); });
    t = t.replace(/[\u06F0-\u06F9]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48); });
    t = t.replace(/[\u060C\u061B.,!?\u061F]/g, ' ').replace(/\s+/g, ' ').trim();
    ['يعني','طيب','بقى','خلاص','كده','شويه','كمان','بس','دلوقتي','لو سمحت','من فضلك'].forEach(function (w) {
      t = t.replace(new RegExp('(^| )' + w + '( |$)', 'g'), ' ');
    });
    return t.replace(/\s+/g, ' ').trim();
  }
  function dictMatch(text) {
    var n = norm(text), D = window.ASSDICT || { imp: [], obj: [], neg: [], entries: [] };
    var words = n.split(' ').filter(Boolean);
    /* gate 1: short. a long sentence is talk, not an order */
    if (words.length > 12) return { no: 'long' };
    /* gate 2: it must not be a question or a description */
    if (/[?\u061F]/.test(text) || /(^| )(هل|ليه|ازاي|امتى|كام|يعني|يعنى)( |$)/.test(n) || /[:()]/.test(text)) return { no: 'question' };
    /* gate 3: the negative list wins over everything */
    for (var i = 0; i < D.neg.length; i++) { var g = norm(D.neg[i]).trim(); if (!g) continue;
      if (g.indexOf(' ') >= 0) { if (n.indexOf(g) >= 0) return { no: 'negative' }; }
      else if (n.split(' ').indexOf(g) >= 0) return { no: 'negative' }; }
    /* gate 4: it must open with an imperative aimed at the app */
    var first = words[0] || '';
    var isImp = D.imp.some(function (w) { return norm(w) === first || (first.indexOf(norm(w)) === 0 && Math.abs(first.length - norm(w).length) <= 2); });
    if (!isImp) return { no: 'not_imperative' };
    /* gate 5: it must name something the editor actually has */
    var hasObj = D.obj.some(function (w) { return n.indexOf(norm(w)) >= 0; });
    /* an unambiguous verb on its own is allowed only for the few verbs that cannot mean anything else */
    var selfVerb = ['وقف', 'كرر', 'اقسم', 'اقطع', 'احفظ', 'صد', 'صدر', 'شغل'].indexOf(first) >= 0;
    if (!hasObj && !selfVerb) return { no: 'no_object' };
    var best = null, bestScore = 0;
    D.entries.forEach(function (e) {
      var ok = e.k.every(function (w) { return n.indexOf(norm(w)) >= 0; });
      if (!ok) return;
      if (e.k.length > bestScore) { best = e; bestScore = e.k.length; }
    });
    if (!best) return { no: 'no_entry' };
    var args = {};
    if (best.arg === 't') {
      var m = n.match(/(\d+(?:\.\d+)?)/);
      if (!m) return { no: 'no_time' };
      args.t = +m[1];
    } else if (best.arg === 'tool') {
      var tl = toolByName(n);
      if (!tl) return { no: 'no_tool' };
      args.id = tl.id;
    } else if (best.arg === 'name' || best.arg === 'plate' || best.arg === 'preset') {
      var drop = ['بلاطه','بلايت','بيئه','مؤثر','صوت','كاميرا','كليب','الكليب','لي','علي','في','فى','عند','من','اسمه','اسمها'];
      var ws = n.split(' ');
      var rest = ws.filter(function (w, i) { return i > 0 && drop.indexOf(w) < 0; }).join(' ').trim();
      if (!rest && best.arg === 'name') return { ask: true, cmd: best.cmd, args: {}, question: 'أنهي كليب أحذف؟' };
      if (!rest) return { no: 'no_arg' };
      if (best.arg === 'name') args.name = rest;
      else if (best.arg === 'plate') args.plate = rest;
      else args.preset = rest;
    }
    return { cmd: best.cmd, args: args, ask: !!best.ask };
  }
  function parse(text) {
    var s = String(text || '').trim();
    if (!s) return null;
    /* أمر صريح على أداة: القاموس بيكسب أي إجابة، عشان «ضيف مؤثر» تنفّذ مش تتشرح */
    var dm0 = dictMatch(s);
    if (dm0 && dm0.cmd) {
      if (dm0.cmd === 'clip.delete') return { confirm: 'delete', text: s, cmd: dm0.cmd, args: dm0.args };
      return { cmd: dm0.cmd, args: dm0.args || {}, ask: !!dm0.ask, text: s };
    }
    /* سؤال حرفة: بيجاوب من ملف الحرفة اللي البرنامج شايله، مش من معرفة عامة */
    if (window.ASSTCAPS) { var C0 = window.ASSTCAPS.answer(s); if (C0) return { text: s, say: C0 }; }
    if (/أحسن طريقة|افضل طريقة|أفضل طريقة|إزاي أعمل|ازاي اعمل|إيه أحسن|ايه احسن|how do i|best way/i.test(s) && window.ASSTCRAFT) {
      var A0 = window.ASSTCRAFT.answer(s);
      if (A0) return { text: s, say: A0 };
    }
    if (/^(?:انت|أنت|انتي)\s*مين|مين\s*(?:انت|أنت)|انت\s*فتحي|أنت\s*فتحي|انت\s*المساعد|are you (?:instinct|fathy)/i.test(s)) {
      var P0 = window.ASSTPROFILE || {};
      return { text: s, say: (P0.self && P0.self.say_when_asked) || 'أنا مساعد جوه المحرر — بشتغل على التايم لاين هنا.' };
    }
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
    /* الاقتراحات بتتولّد من قاموس الأوامر الحقيقي؛ لو مفيش تقارب نرجع للخريطة القديمة */
    var sug = suggest(s, 3);
    if (sug.length === 1) return { understood: sug[0].ex, text: s };
    if (sug.length > 1) return { suggest: sug, text: s };
    var guess = nearest(s);
    if (guess) return { understood: guess, text: s };
    if (STUB || getKey()) return { text: s, model: true };
    return { text: s, say: pick('مش فاهم الأمر: «' + s + '» — مش هخمّن. الأوامر اللي أعرفها: روح لـ 10 · قسّم عند 8 · شغّل · أضف إزالة الخلفية · احفظ · احذف <اسم الكليب>',
      'Not understood, not guessing: ' + s) };
  }


  /* ---------- the model layer: only for what the local parser cannot map.
     Whatever it answers must resolve to a real bus command, or nothing happens. ---------- */
  var KEY_STORE = 'goby.asst.key';
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) {} }
  var STUB = null;
  function catalogList() { try { return window.BUS.catalog(); } catch (e) { return []; } }
  function modelPrompt() {
    var cmds = catalogList().filter(function (c) { return !c.long; })
      .map(function (c) { return c.name + ' args:' + JSON.stringify(c.args || {}); }).join('\n');
    return 'حوّل جملة عربية عامية إلى أمر واحد من الأوامر دي فقط:\n' + cmds +
      '\nارجع JSON بس بالشكل {"cmd":"اسم الأمر","args":{...}} أو {"cmd":null} لو مش واضح.';
  }
  function modelAsk(text) {
    if (STUB) return Promise.resolve(STUB(text));
    var key = getKey();
    if (!key) return Promise.resolve(null);
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(key);
    var body = { contents: [{ parts: [{ text: modelPrompt() + '\n\nالجملة: ' + text }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } };
    var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 6000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(to);
        var c = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0];
        return (c && c.text) || null;
      })
      .catch(function () { clearTimeout(to); return '__timeout__'; });
  }
  /* nothing reaches the timeline unless it passes every one of these */
  function validate(raw) {
    if (raw === '__timeout__') return { ok: false, why: 'slow' };
    if (raw == null || String(raw).trim() === '') return { ok: false, why: 'empty' };
    var o = raw;
    if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (e) { return { ok: false, why: 'garbage' }; } }
    if (!o || typeof o !== 'object' || !o.cmd) return { ok: false, why: 'garbage' };
    var known = catalogList().filter(function (c) { return c.name === o.cmd; })[0];
    if (!known) return { ok: false, why: 'unknown_cmd' };
    var args = (o.args && typeof o.args === 'object') ? o.args : {}, spec = known.args || {}, out = {};
    var NUMK0 = { t: 1, start: 1, dur: 1, w: 1, h: 1, fps: 1 };
    Object.keys(args).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(spec, k) || NUMK0[k]) out[k] = args[k];
    });
    var bad = false;
    var NUMK = { t: 1, start: 1, dur: 1, w: 1, h: 1, fps: 1, 'in': 1, out: 1, vol: 1, x: 1, y: 1, z: 1, sc: 1, op: 1, amt: 1, time: 1, size: 1, lh: 1, ls: 1, weight: 1, at: 1, level: 1 };
    function numSpec(d) {
      if (typeof d === 'number') return true;
      if (typeof d !== 'string') return false;
      var t = d.trim().toLowerCase();
      if (/^(bool|boolean|true\/false)$/.test(t)) return false;
      if (/^(number|num|seconds|sec|px|fps|ratio|degree|degrees|db|ms|percent)$/.test(t)) return true;
      if (/^-?\d+(\.\d+)?\s*\.\.\s*-?\d+(\.\d+)?$/.test(t)) return true;
      if (/^(seconds|px|number|fps)\b/.test(t)) return true;
      return false;
    }
    Object.keys(out).forEach(function (k) {
      var v = out[k];
      var numeric = (spec[k] !== undefined) ? numSpec(spec[k]) : !!NUMK[k];
      if (numeric) {
        if (v === '' || v === null || v === undefined) { bad = true; return; }
        var n = Number(v);
        if (!isFinite(n)) bad = true; else out[k] = n;
      } else if (v === undefined) { bad = true; }
    });
    if (bad) return { ok: false, why: 'bad_args' };
    return { ok: true, cmd: known.name, args: out };
  }
  var WHY = {
    slow: ['الموديل اتأخر — مفيش حاجة اتعملت', 'Model too slow - nothing done'],
    empty: ['الموديل رجّع فاضي — مفيش حاجة اتعملت', 'Empty answer - nothing done'],
    garbage: ['رد غير مفهوم — مفيش حاجة اتعملت', 'Unreadable answer - nothing done'],
    unknown_cmd: ['فهم حاجة مش موجودة في البرنامج — مفيش حاجة اتعملت', 'Unknown command - nothing done'],
    bad_args: ['الأمر ناقص أو غلط — مفيش حاجة اتعملت', 'Bad arguments - nothing done']
  };
  function explain(why) { var w = WHY[why] || WHY.garbage; return pick(w[0], w[1]); }
  function runModel(text) {
    return modelAsk(text).then(function (raw) {
      var v = validate(raw);
      if (!v.ok) { say(explain(v.why), 'bad'); return v; }
      say(pick('فهمت إنك تقصد: ' + v.cmd + ' — أنفّذ؟', 'Understood: ' + v.cmd + ' — run it?'), 'me');
      return new Promise(function (res) {
        var bar = document.createElement('div');
        bar.className = 'aconf';
        bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
        logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          bar.remove();
          if (b.dataset.n) { say(pick('اتلغى — مفيش حاجة اتعملت', 'Cancelled - nothing done')); res({ ok: false, why: 'declined' }); return; }
          try { run(v.cmd, v.args); say(pick('اتنفّذ: ' + v.cmd, 'Ran: ' + v.cmd), 'ok'); res({ ok: true, cmd: v.cmd }); }
          catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); res({ ok: false, why: 'error' }); }
        });
      });
    });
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
    var dm = dictMatch(text);
    if (dm && dm.cmd) {
      say('> ' + text, 'me');
      if (dm.ask || dm.cmd === 'clip.delete' || dm.cmd === 'timeline.exportWasm') { askConfirm(dm.cmd === 'clip.delete' ? 'delete' : 'export', text); return; }
      try { run(dm.cmd, dm.args); say(pick('اتنفّذ: ' + dm.cmd, 'Ran: ' + dm.cmd), 'ok'); }
      catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
      return;
    }
    var p = parse(text);
    if (!p) return;
    say('> ' + p.text, 'me');
    if (p.model) { say(pick('بفكر…', 'Thinking…'), 'me', true); runModel(p.text); return; }
    if (p.suggest) {
      say(pick('مش أمر أعرفه بالظبط — أقرب الأوامر اللي بتشتغل:', 'Not an exact command - the closest real ones:'), 'me');
      var box = document.createElement('div'); box.className = 'aconf';
      p.suggest.forEach(function (c) {
        var b = document.createElement('button'); b.textContent = c.ex; b.style.marginInlineEnd = '4px';
        b.onclick = function () { box.remove(); submit(c.ex); };
        box.appendChild(b);
      });
      logEl.appendChild(box); logEl.scrollTop = logEl.scrollHeight; return;
    }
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
      '<button id="asstGear" title="' + pick('إعدادات', 'Settings') + '">⚙</button>' +
      '<button id="asstX" title="' + pick('إخفاء المساعد', 'Hide assistant') + '">✕</button>' +
      '<span class="ahint">' + pick('بينفّذ جوّه البرنامج فورًا', 'Runs inside the app') + '</span></div>' +
      '<div class="alog" id="asstLog"></div>' +
      '<div class="arow"><input id="asstIn" type="text" placeholder="' + pick('اكتب أمر… مثال: روح لـ 10', 'Type a command…') + '">' +
      '<button id="asstMic" title="' + pick('ميكروفون', 'Mic') + '">🎙</button>' +
      '<button id="asstGo">' + pick('نفّذ', 'Run') + '</button></div>' +
      '<div class="acfg" id="asstCfg"><label>' + pick('مفتاح Google AI Studio (بيفضل على جهازك بس)', 'Google AI Studio key (stays on this machine)') + '</label>' +
      '<div class="arow" style="padding:0"><input id="asstKey" type="password" placeholder="AIza…" autocomplete="off">' +
      '<button id="asstKeySave">' + pick('حفظ', 'Save') + '</button></div>' +
      '<span class="anote" id="asstKeyNote"></span></div>' +
      '<div class="acfg" id="asstRelay"><label>' + pick('جسر الريلّاي (المفتاح بيتحفظ على جهازك بس)', 'Relay bridge (key stays on this machine)') + '</label>' +
      '<div class="arow" style="padding:0"><input id="asstRelayKey" type="password" placeholder="relay key…" autocomplete="off">' +
      '<button id="asstRelaySave">' + pick('حفظ', 'Save') + '</button><button id="asstRelayOn">' + pick('تشغيل', 'On') + '</button><button id="asstRelayClr">' + pick('امسح الطابور', 'Clear queue') + '</button></div>' +
      '<span class="anote" id="brstate">' + pick('الجسر: مقفول — الصق المفتاح فوق مرة واحدة وبيتحفظ على الجهاز بس، وبعدين دوس تشغيل', 'Bridge: off — paste the key above once (saved on this device only), then press On') + '</span></div>';
    document.body.appendChild(el);
    /* مكانه فوق: زر في الشريط العلوي + إخفاء بزر ✕، والحالة بتتحفظ */
    var VK = 'goby.asst.vis';
    function setVis(v) {
      el.classList.toggle('hid', !v);
      var bt = document.getElementById('bAsst'); if (bt) bt.classList.toggle('on', !!v);
      try { localStorage.setItem(VK, v ? '1' : '0'); } catch (e) {}
      if (v) placeTop();
    }
    function placeTop() {
      var t = document.getElementById('top');
      var b = t ? Math.round(t.getBoundingClientRect().bottom) : 46;
      /* شريط مساحات العمل تحت الشريط العلوي — المساعد يقف تحته مش فوقه */
      var w = document.getElementById('wstabs');
      if (w && w.getBoundingClientRect().height > 0) b = Math.round(w.getBoundingClientRect().bottom);
      el.style.setProperty('--asstTop', (b + 2) + 'px');
    }
    var bA = document.getElementById('bAsst');
    if (!bA) {
      bA = document.createElement('button'); bA.id = 'bAsst'; bA.dataset.tip = pick('المساعد', 'Assistant'); bA.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10h7"/></svg>';
      bA.title = pick('إظهار/إخفاء المساعد', 'Show/hide assistant');
      var tp = document.getElementById('top'), anchor = document.getElementById('bSet');
      if (tp) tp.insertBefore(bA, tp.firstChild); else document.body.appendChild(bA);
      if (tp && anchor && anchor.parentNode === tp) tp.insertBefore(anchor, bA.nextSibling);
    }
    /* إظهار/إخفاء الأيقونة نفسها — إعداد مستقل عن فتح النافذة، وبيتحفظ */
    var IK = 'goby.asst.icon';
    function setIcon(v) {
      bA.style.display = v ? '' : 'none';
      try { localStorage.setItem(IK, v ? '1' : '0'); } catch (e) {}
      if (!v) setVis(false);
    }
    window.asstIcon = setIcon;
    bA.onclick = function () { setVis(el.classList.contains('hid')); };
    el.querySelector('#asstX').addEventListener('click', function () { setVis(false); });
    addEventListener('resize', placeTop);
    var v0 = true; try { v0 = localStorage.getItem(VK) !== '0'; } catch (e) {}
    setVis(v0);
    window.asstShow = setVis;
    var i0 = true; try { i0 = localStorage.getItem(IK) !== '0'; } catch (e) {}
    setIcon(i0);
    logEl = el.querySelector('#asstLog');
    inp = el.querySelector('#asstIn');
    micEl = el.querySelector('#asstMic');
    el.querySelector('#asstGo').addEventListener('click', function () { submit(inp.value); inp.value = ''; });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { submit(inp.value); inp.value = ''; } });
    inp.addEventListener('focus', function () { el.classList.add('open'); setTimeout(fitTimeline, 0); });
    inp.addEventListener('blur', function () { setTimeout(function () { if (!el.querySelector('.aconf') && !el.querySelector('.acfg.on')) { el.classList.remove('open'); fitTimeline(); } }, 180); });
    el.querySelector('.ahd').addEventListener('dblclick', function () { el.classList.toggle('open'); });
    var cfg = el.querySelector('#asstCfg');
    el.querySelector('#asstGear').addEventListener('click', function () {
      var open = !el.querySelector('.acfg.on');
      el.querySelectorAll('.acfg').forEach(function (c) { c.classList.toggle('on', open); });
      el.classList.add('open');
      if (open) { var rk0 = el.querySelector('#asstRelayKey'); if (rk0 && window.ASSTBRIDGE && ASSTBRIDGE.keyValue) rk0.value = ASSTBRIDGE.keyValue(); try { if (window.ASSTBRIDGE && ASSTBRIDGE.paint) ASSTBRIDGE.paint(); } catch (e) {} }
      try { if (el.classList.contains('open')) setTimeout(fitTimeline, 0); } catch (e) {}
    });
    var kn = el.querySelector('#asstKeyNote');
    function noteKey() { kn.textContent = getKey() ? pick('فيه مفتاح محفوظ على الجهاز', 'A key is saved on this machine') : pick('مفيش مفتاح — الأوامر المحلية بس', 'No key - local commands only'); }
    noteKey();
    el.querySelector('#asstKeySave').addEventListener('click', function () {
      var v = el.querySelector('#asstKey').value.trim();
      setKey(v); el.querySelector('#asstKey').value = ''; noteKey();
      say(v ? pick('اتحفظ المفتاح على جهازك — مش هيتبعت في أي لوج', 'Key saved on your machine') : pick('اتشال المفتاح', 'Key removed'), 'ok');
    });
    /* الجسر: المفتاح مرة واحدة، وتشغيل/إيقاف في أي وقت */
    try {
      if (window.ASSTBRIDGE) {
        var rk = el.querySelector('#asstRelayKey');
        var rn = el.querySelector('#brstate');
        function paintRelay() {
          try { if (ASSTBRIDGE.paint) return ASSTBRIDGE.paint(); } catch (e) {}
          var c = ASSTBRIDGE.cfg();
          rn.textContent = !c.on ? pick('الجسر: مقفول', 'Bridge: off') : (!c.keySet ? pick('الجسر: محتاج المفتاح', 'Bridge: needs the key') : pick('الجسر: مستني', 'Bridge: waiting'));
          el.querySelector('#asstRelayOn').textContent = c.on ? pick('إيقاف', 'Off') : pick('تشغيل', 'On');
        }
        paintRelay();
        el.querySelector('#asstRelaySave').addEventListener('click', function () {
          var v = rk.value.trim();
          if (!v) return say(pick('اكتب المفتاح الأول', 'Enter the key first'), 'warn');
          ASSTBRIDGE.save({ key: v }); rk.value = v; paintRelay();
          say(pick('اتحفظ مفتاح الجسر على جهازك — مش هيتبعت في أي لوج', 'Bridge key saved on this machine'), 'ok');
        });
        el.querySelector('#asstRelayClr') && el.querySelector('#asstRelayClr').addEventListener('click', function () {
          try { ASSTBRIDGE.clearQueue().then(function (n) { say(n < 0 ? pick('مش قادر أمسح الطابور — المفتاح مرفوض أو الشبكة واقفة', 'Could not clear the queue - key rejected or offline') : pick('اتمسح ' + n + ' أمر من الطابور', 'Cleared ' + n + ' command(s)'), n < 0 ? 'warn' : 'ok'); }, function () { say(pick('مش قادر أمسح الطابور', 'Could not clear the queue'), 'warn'); }); } catch (e) {}
        });
        el.querySelector('#asstRelayOn').addEventListener('click', function () {
          var c = ASSTBRIDGE.cfg();
          if (!c.keySet) return say(pick('لازم المفتاح الأول', 'Save the key first'), 'warn');
          ASSTBRIDGE.save({ on: !c.on }); paintRelay();
          say(!c.on ? pick('الجسر شغال — بيسأل كل 5 ثواني', 'Bridge on - polling every 5s') : pick('الجسر قفل — مفيش إرسال', 'Bridge off'), 'ok');
        });
      }
    } catch (e) {}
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
      '#asst{position:fixed;left:var(--asstLeft,300px);right:var(--asstRight,100px);transform:none;top:var(--asstTop,46px);width:auto;max-width:none;background:#10161e;border:1px solid #24303f;border-radius:11px;display:flex;flex-direction:column;z-index:9000;box-shadow:0 14px 34px #000a;font-size:12px;border-top-left-radius:0;border-top-right-radius:0;color:#cfd8e6;direction:rtl}' +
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
      '#asst .aconf button{padding:3px 8px}' +
      '#asst .acfg{display:none;padding:6px 8px;border-top:1px solid #1d2634}' +
      '#asst .acfg.on{display:block}' +
      '#asst .acfg label{display:block;font-size:10.5px;color:#7d8a9d;margin-bottom:4px}' +
      '#asst .anote{display:block;font-size:10px;color:#6d7b8e;margin-top:3px}' +
      '#asst .ahd button{padding:2px 6px;font-size:11px}' +
      '#top{overflow-x:auto;scrollbar-width:thin}#top #bAsst svg{width:20px;height:20px;fill:none;stroke:#cfd8e6;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#top #bAsst.on svg{stroke:#8fe0a8}#asst.hid{display:none}#bAsst.on{background:#2a3b52;color:#fff}';
    document.head.appendChild(s);
  }

  /* the expanded panel takes its height from the timeline instead of sitting on top of the tracks */
  var tlSaved = null;
  function fitTimeline() {
    var tlEl = document.getElementById('tl');
    if (!tlEl) return;
    var h = 0; /* المساعد فوق وعايم، مفيش داعي يقلّص التايم لاين */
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
  window.ASST = { profile: function () { return window.ASSTPROFILE || null; }, dictMatch: dictMatch, norm: norm, start: start, submit: submit, parse: parse, say: say, nearest: nearest, runModel: runModel, validate: validate, modelAsk: modelAsk, setStub: function (f) { STUB = f; }, getKey: getKey, setKey: setKey };
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(start, 300);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 300); });
})();
