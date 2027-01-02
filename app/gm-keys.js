/*!
 * gm-keys.js — الاختصارات + التراجع الكامل + الحفظ التلقائي والنسخ (goby mon / GM)
 * =====================================================================
 * ملف مستقل بيتحمّل بعد كل الـ bundles (وبعد ملفات المحاور التانية)،
 * وبيشتغل على الدوال العامة اللي التطبيق بيستخدمها من غير ما يلمس أي ملف تاني:
 *
 *   ١) اختصارات لوحة مفاتيح على طريقة كمتازيا: قص / نسخ / لصق / تقسيم / حذف /
 *      تراجع / إعادة / تشغيل / حفظ / تصدير / زوم / بداية ونهاية / علامة / فريز...
 *      الطبقة دي هي المرجع الوحيد: أي تركيبة مسجّلة عندنا بتتنفّذ هنا وبس،
 *      والهاندلرز القديمة في الـ bundles بتتبلّك (stopImmediatePropagation)،
 *      فإعادة تعيين أي اختصار بتبقى فعّالة فعلاً.
 *   ٢) شاشة اختصارات كاملة قابلة للتعديل (بحث + مجموعات + تغيير + افتراضي + كل الافتراضي)
 *      وبتتحفظ على الجهاز (localStorage: gm.keys.v2)، وبتظهر كمان جوه الإعدادات > الاختصارات.
 *   ٣) تراجع/إعادة كامل: لقطة كاملة لحالة المشروع (كليبات + مسارات + نص + مؤثرات +
 *      كاميرا + كي فريمز + علامات + مشاهد + مقاس ومدة المشروع)، مش الكليبات بس.
 *      الالتقاط بيحصل عند نهاية أي عملية (رفع الماوس/مفتاح/تغيير/إدخال + فحص دوري)،
 *      وكل خطوة ليها وصف بالعربي (إضافة نص / حذف عنصر / تحريك / تعديل خصائص...).
 *   ٤) حفظ تلقائي كل فترة (قابل للضبط) بيعمل نسخ (versions) في مخزن المشاريع
 *      على الجهاز، وشاشة «السجل والنسخ» تقدر ترجع لأي نسخة أو أي خطوة في الجلسة.
 *
 * كود أصلي بتاعنا. مفيش أي مكتبة خارجية.
 */
(function () {
  'use strict';
  if (window.GMKEYS) return;
  window.GMKEYS = 1;

  var Q = function (s, r) { return (r || document).querySelector(s); };
  var KB = 'gm.keys.v2';          /* الاختصارات المخصّصة */
  var VB = 'gm.versions.v1';      /* إعدادات النسخ/الحفظ التلقائي */
  var TYPEN = { media: 'فيديو', audio: 'صوت', text: 'نص', shape: 'عنصر', bg: 'خلفية', fx: 'مؤثر', studio: 'مشهد', seq: 'مشهد' };

  /* ================= 0) أدوات صغيرة ================= */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function G(n) { try { var v = window[n]; if (v !== undefined) return v; } catch (e) {} try { return (0, eval)(n); } catch (e) { return null; } }
  function F(n, args) { var f = G(n); if (typeof f === 'function') { try { return f.apply(null, args || []); } catch (e) { try { console.warn('[gm-keys]', n, e); } catch (_) {} } } return null; }
  function say(m) { var t = G('toast'); if (typeof t === 'function') { try { t(m); } catch (e) {} } }
  function ST() { return G("S") || {}; }
  function isEdit(el) {
    el = el || document.activeElement; if (!el) return false;
    var t = String(el.tagName || '').toUpperCase();
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable === true;
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function dayClock(ts) {
    var d = new Date(ts || Date.now()), n = new Date();
    var same = d.toDateString() === n.toDateString();
    return (same ? '' : (d.getDate() + '/' + (d.getMonth() + 1) + '  ')) + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  }
  function mk(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }

  /* ================= 1) جدول الأوامر ================= */
  /* كل أمر: id / label / group / def (مصفوفة تركيبات) / run */
  var GROUPNAME = { edit: 'تحرير', play: 'تشغيل وتنقّل', file: 'ملف', view: 'عرض وتايم لاين' };
  var CMD = [];
  function cmd(id, group, label, def, run) { CMD.push({ id: id, group: group, label: label, def: def || [], run: run }); }

  /* --- تحرير --- */
  cmd('undo', 'edit', 'تراجع', ['Ctrl+KeyZ'], function () { HIST.undo(); });
  cmd('redo', 'edit', 'إعادة', ['Ctrl+Shift+KeyZ', 'Ctrl+KeyY'], function () { HIST.redo(); });
  cmd('cut', 'edit', 'قص', ['Ctrl+KeyX'], function () { if (copySel()) { F('delSel'); say('اتقص'); } });
  cmd('copy', 'edit', 'نسخ', ['Ctrl+KeyC'], function () { copySel(); });
  cmd('paste', 'edit', 'لصق', ['Ctrl+KeyV'], function () { F('pasteClip'); });
  cmd('dup', 'edit', 'تكرار', ['Ctrl+KeyD', 'Ctrl+Shift+KeyD'], function () { F('dup'); });
  cmd('selectAll', 'edit', 'تحديد كل العناصر', ['Ctrl+KeyA'], function () { F('selectAllClips'); });
  cmd('del', 'edit', 'حذف', ['Delete', 'Backspace'], function () { F('delSel'); });
  cmd('ripple', 'edit', 'حذف وسد الفراغ', ['Shift+Delete', 'KeyR'], function () { F('ripple'); });
  cmd('split', 'edit', 'تقسيم عند المؤشر', ['KeyS'], function () { F('split'); });
  cmd('trimL', 'edit', 'قص أول العنصر للمؤشر', ['KeyQ'], function () { F('trimTo', ['l']); });
  cmd('trimR', 'edit', 'قص آخر العنصر للمؤشر', ['KeyW'], function () { F('trimTo', ['r']); });
  cmd('addText', 'edit', 'نص جديد عند المؤشر', ['KeyT'], function () {
    var s = ST(); F('addClip', [{ type: 'text', track: 'text', text: 'اكتب نصك هنا', start: Math.max(0, s.t || 0), dur: s.defDur || 5, p: { size: 90, col: '#ffffff', x: .5, y: .5 } }]);
  });
  cmd('props', 'edit', 'خصائص العنصر المحدد', ['F2'], function () { var b = document.getElementById('bInsp'); if (b) b.click(); });
  cmd('copyProps', 'edit', 'نسخ خصائص العنصر', ['Ctrl+Alt+KeyC'], function () { F('copyProps'); });
  cmd('pasteProps', 'edit', 'لصق الخصائص', ['Ctrl+Alt+KeyV'], function () { F('pasteProps', ['all']); });
  cmd('mark', 'edit', 'علامة عند المؤشر', ['KeyM'], function () {
    var s = ST(); if (window.EDIT4 && EDIT4.add) { EDIT4.add(s.t); say('علامة عند ' + (+s.t || 0).toFixed(2) + 'ث'); }
  });
  /* توليد صورة وحركة الصور: كانوا مكتوبين في التولتيب والترجمة وأيضًا في قائمة
     «اختصارات أجزاء تانية» من غير أي معالج. دلوقتي بقوا أوامر حقيقية بتضغط
     زرار الأداة نفسه، وCtrl+G بقى للتوليد (التجميع عنده Ctrl+Alt+G). */
  cmd('imgGen', 'tools', 'توليد صورة بالوصف', ['Ctrl+KeyG'], function () {
    var b = document.getElementById('bImgGen');
    if (b) { b.click(); return; }
    say('أداة توليد الصور مش متاحة');
  });
  cmd('imgMot', 'tools', 'حركة جاهزة للصور', ['Ctrl+KeyM'], function () {
    var b = document.getElementById('bImgMot');
    if (b) { b.click(); return; }
    say('أداة حركة الصور مش متاحة');
  });
  cmd('freeze', 'edit', 'فريز فريم عند المؤشر', ['KeyF'], function () {
    if (window.FREEZE && FREEZE.freeze) FREEZE.freeze(null, 2).then(function (r) { if (r && r.err) say(r.err); });
  });
  cmd('group', 'edit', 'تجميع المحدد', ['Ctrl+Alt+KeyG'], function () { if (window.EDIT5 && EDIT5.group) EDIT5.group(); });
  cmd('ungroup', 'edit', 'فك التجميع', ['Ctrl+Alt+Shift+KeyG', 'Ctrl+Shift+KeyG'], function () { if (window.EDIT5 && EDIT5.ungroup) EDIT5.ungroup(); });

  /* --- تشغيل وتنقّل --- */
  cmd('play', 'play', 'تشغيل / إيقاف', ['Space'], function () { var s = ST(); if (s.playing) F('pause'); else F('play'); });
  cmd('home', 'play', 'بداية المشروع', ['Home'], function () { F('seek', [0]); });
  cmd('end', 'play', 'نهاية المشروع', ['End'], function () { F('seek', [+ST().dur || 0]); });
  cmd('frameL', 'play', 'إطار للخلف', ['ArrowLeft'], function () { F('seek', [+ST().t - 1 / 30]); });
  cmd('frameR', 'play', 'إطار للأمام', ['ArrowRight'], function () { F('seek', [+ST().t + 1 / 30]); });
  cmd('secL', 'play', 'ثانية للخلف', ['Shift+ArrowLeft'], function () { F('seek', [+ST().t - 1]); });
  cmd('secR', 'play', 'ثانية للأمام', ['Shift+ArrowRight'], function () { F('seek', [+ST().t + 1]); });

  /* --- ملف --- */
  cmd('save', 'file', 'حفظ المشروع', ['Ctrl+KeyS'], function () { doSave(false); });
  cmd('saveAs', 'file', 'حفظ باسم', ['Ctrl+Alt+KeyS'], function () { doSave(true); });
  cmd('open', 'file', 'فتح مشروع', ['Ctrl+KeyO'], function () { var P = window.PS; if (P && P.openPanel) P.openPanel(); else F('openImportDialog'); });
  cmd('newProj', 'file', 'مشروع جديد', ['Ctrl+KeyN'], function () {
    var st = ST();
    if ((st.clips || []).length && !confirm(isEn() ? 'New empty project? The timeline will be cleared (a backup is kept).' : 'مشروع جديد فاضي؟ التايم لاين هيتمسح — النسخة السابقة بتتحفظ في النسخ الاحتياطية.')) return;
    var P = window.PS; if (P && P.newProject) P.newProject().then(function () { HIST.reset(); say('مشروع جديد'); }); });
  cmd('import', 'file', 'استيراد ملفات', ['Ctrl+KeyI'], function () { F('openImportDialog'); });
  cmd('export', 'file', 'تصدير الفيديو', ['Ctrl+KeyE'], function () { var f = G('expDialog'); if (typeof f === 'function') return f(); var b = document.getElementById('bExp'); if (b) b.click(); });
  cmd('versions', 'file', 'السجل والنسخ', ['Ctrl+KeyH'], function () { HIST.openPanel('versions'); });

  /* --- عرض وتايم لاين --- */
  cmd('shortcuts', 'view', 'شاشة الاختصارات', ['F1', 'Ctrl+Slash'], function () { KEYS.open(); });
  cmd('history', 'view', 'سجل التعديلات (تراجع متعدد)', ['Ctrl+Shift+KeyH'], function () { HIST.openPanel('history'); });
  cmd('zin', 'view', 'تكبير التايم لاين', ['Equal', 'NumpadAdd'], function () { var s = ST(); F('setZ', [+s.zoom * 1.3]); });
  cmd('zout', 'view', 'تصغير التايم لاين', ['Minus', 'NumpadSubtract'], function () { var s = ST(); F('setZ', [+s.zoom / 1.3]); });
  cmd('zfit', 'view', 'ملء التايم لاين', ['Ctrl+Digit0'], function () { var b = document.getElementById('bFit'); if (b) b.click(); });
  cmd('trackV', 'view', 'مسار فيديو جديد', ['Alt+KeyV'], function () { F('addTrack', ['media']); });
  cmd('trackA', 'view', 'مسار صوت جديد', ['Alt+KeyA'], function () { F('addTrack', ['audio']); });
  cmd('safe', 'view', 'مساحات الأمان', ['Shift+KeyS'], function () { if (window.SAFEAREA && SAFEAREA.toggle) SAFEAREA.toggle(); });

  /* --- أوامر كانت أزرار بس في الواجهة (مفيش ليها سجل): دخلت السجل عشان تظهر
     في F1 ولوحة الإعدادات وتتغيّر زي أي اختصار. كل تركيبة اتأكدنا إنها فاضية. --- */
  cmd('fullscreen', 'view', 'شاشة كاملة للمعاينة', ['Ctrl+Shift+KeyF'], function () {
    var b = document.getElementById('bFull'); if (b) { b.click(); return; }
    say('الشاشة الكاملة مش متاحة');
  });
  cmd('loop', 'play', 'تكرار التشغيل', ['Ctrl+Shift+KeyL'], function () {
    var b = document.getElementById('bLoop2'); if (b) { b.click(); return; }
    var s = ST(); s.loop = !s.loop; say(s.loop ? 'التكرار شغال' : 'التكرار مقفول');
  });
  cmd('snap', 'view', 'مغناطيس الالتصاق', ['Ctrl+Shift+KeyS'], function () {
    var b = document.getElementById('bSnapT'); if (b) b.click();
    var s = ST(); say(s.nosnap ? 'المغناطيس مقفول' : 'المغناطيس شغال');
  });
  cmd('gapsClose', 'edit', 'اقفل الفراغات', ['Alt+KeyG'], function () {
    if (typeof closeGaps === 'function') return closeGaps();
    var b = document.getElementById('bCloseGaps'); if (b) { b.click(); return; }
    say('اقفل الفراغات مش متاح');
  });
  /* Ctrl+Alt+Q بيتاكل من النظام/المتصفح (مقيس: مفيش حدث keydown بيوصل للصفحة)، فبقى Alt+Q */
  cmd('quality', 'view', 'جودة المعاينة', ['Alt+KeyQ'], function () {
    var b = document.getElementById('bQ'); if (b) { b.click(); return; }
    say('جودة المعاينة مش متاحة');
  });
  cmd('inspector', 'view', 'إظهار/إخفاء لوحة الخصائص', ['Ctrl+Alt+KeyI'], function () {
    var b = document.getElementById('bInsp'); if (b) { b.click(); return; }
    say('لوحة الخصائص مش متاحة');
  });
  cmd('aspect', 'view', 'نسبة الأبعاد', ['Ctrl+Alt+KeyA'], function () {
    var b = document.getElementById('aspBtn') || document.getElementById('bAspect');
    if (b) { b.click(); return; }
    say('نسبة الأبعاد مش متاحة');
  });
  cmd('mixer', 'view', 'ميكسر الصوت', ['Ctrl+Alt+Shift+KeyM'], function () {
    try { if (typeof audOpen === 'function') return audOpen(); } catch (e) {}
    var b = document.getElementById('bMix'); if (b) { b.click(); return; }
    say('الميكسر مش جاهز');
  });
  cmd('lockTrack', 'view', 'قفل/فتح الطبقة المحددة', ['Ctrl+Alt+Shift+KeyL'], function () {
    var selFn = G('sel'), c = selFn ? selFn() : null, s = ST();
    var tr = c ? (s.tracks || []).find(function (t) { return t.id === c.track; }) : null;
    if (!tr) { say('اختار عنصر الأول'); return; }
    try { F('snap'); } catch (e) {}
    tr.lock = !tr.lock;
    try { F('buildTL'); F('req'); } catch (e) {}
    say((tr.lock ? 'الطبقة اتقفلت: ' : 'الطبقة اتفتحت: ') + (tr.n || ''));
  });

  /* النسخ: نفس متغير clipboard اللي التطبيق بيستخدمه في pasteClip */
  function copySel() {
    var selFn = G('sel');
    var c = typeof selFn === 'function' ? selFn() : null;
    if (!c) { say('اختار عنصر الأول'); return false; }
    var cp = JSON.parse(JSON.stringify({ ...c, el: undefined, buf: undefined }));
    cp._src = c;
    window.__gmcp = cp;
    try { (0, eval)('clipboard = window.__gmcp'); } catch (e) { try { window.clipboard = cp; } catch (_) {} }
    say('اتنسخ');
    return true;
  }
  function doSave(as) {
    /* النسخة المثبتة بتحفظ المشروع كملف على القرص من قائمة «ملف» (main.js).
       الاختصار لازم يعمل نفس الحاجة: قبل كده Ctrl+S كان بيسأل «اكتب اسم المشروع
       واحفظ» بينما القائمة مكتوب قدام «حفظ المشروع» Ctrl+S. */
    var nat = null; try { nat = window.montageNative && montageNative.proj; } catch (e) {}
    var d = G('diskSave');
    if (nat && nat.saveTo && typeof d === 'function') { try { d(!!as); return; } catch (e) {} }
    var P = window.PS;
    if (!P) return;
    var nm = (P.cur && P.cur.name || '').trim();
    if (as || !nm) { if (P.openPanel) P.openPanel(); say('اكتب اسم المشروع واحفظ'); return; }
    try {
      P.save(nm).then(function () { say('اتحفظ «' + nm + '»'); HIST.versions.save('يدوي', 'حفظ ' + nm); }).catch(function (x) { say(x.message || 'فشل الحفظ'); });
    } catch (e) { say('فشل الحفظ'); }
  }

  /* ================= 2) الترجمات والتركيبات ================= */
  var KEYNAME = {
    Space: 'مسافة', Delete: 'Delete', Backspace: 'Backspace', Enter: 'Enter', Tab: 'Tab', Escape: 'Esc',
    ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
    Equal: '=', Minus: '-', Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
    BracketLeft: '[', BracketRight: ']', Semicolon: '؛', Quote: '\'',
    NumpadAdd: 'num+', NumpadSubtract: 'num-', NumpadEnter: 'num Enter', Home: 'Home', End: 'End',
    PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Insert'
  };
  function pretty(cb) {
    if (!cb) return '—';
    return String(cb).split('+').map(function (p) {
      if (p === 'Ctrl') return 'Ctrl';
      if (p === 'Shift') return 'Shift';
      if (p === 'Alt') return 'Alt';
      if (KEYNAME[p]) return KEYNAME[p];
      if (/^Key[A-Z]$/.test(p)) return p.slice(3);
      if (/^Digit\d$/.test(p)) return p.slice(5);
      if (/^F\d{1,2}$/.test(p)) return p;
      return p;
    }).join(' + ');
  }
  function comboOf(e) {
    var c = [];
    if (e.ctrlKey || e.metaKey) c.push('Ctrl');
    if (e.altKey) c.push('Alt');
    if (e.shiftKey) c.push('Shift');
    c.push(e.code || e.key || '');
    return c.join('+');
  }
  var custom = lsGet(KB, {}) || {};
  var byId = {};
  CMD.forEach(function (k) { byId[k.id] = k; });
  function eff(k) { var c = custom[k.id]; return (c && c.length) ? c : k.def; }
  function ownerOf(cb, skip) { for (var i = 0; i < CMD.length; i++) { var k = CMD[i]; if (k === skip) continue; if (eff(k).indexOf(cb) >= 0) return k; } return null; }
  function lookup(cb) { for (var i = 0; i < CMD.length; i++) { if (eff(CMD[i]).indexOf(cb) >= 0) return CMD[i]; } return null; }
  function saveKeys() { lsSet(KB, custom); }

  /* ================= 3) محرك التراجع الكامل ================= */
  var HIST = (function () {
    var states = [], keys = [], labels = [], stamps = [], idx = -1;
    var MAX = 150, MAXB = 24 * 1024 * 1024, bytes = 0;
    var pool = new Map(), busy = false, vers = null;

    /* لقطة كاملة: ser() بتاعة التطبيق (كل حاجة ما عدا el/buf) + أسماء الملفات */
    function snapObj() {
      var ser = G('ser');
      if (typeof ser !== 'function') return null;
      var o; try { o = JSON.parse(ser()); } catch (e) { return null; }
      delete o.ts;
      delete o.demo;   /* علامة مشروع الديمو: حالة جلسة مش بيانات مشروع */
      /* كاشات الرسم بتتغيّر لوحدها (مقاس البكسل، التوقيعات) — مش جزء من المشروع */
      (o.clips || []).forEach(function (c) { for (var k in c) { if (k.charAt(0) === '_') delete c[k]; } });
      var s = ST();
      /* المؤشر الزمني جزء من الحالة: التراجع والإعادة بيرجّعوا المكان اللي
         المستخدم واقف فيه. تحريك المؤشر لوحده مش تعديل — keyOf بتشيل ph. */
      o.ph = Math.max(0, +s.t || 0);
      o.m = (s.media || []).map(function (m) { return m.name; });
      (s.media || []).forEach(function (m) { try { pool.set(m.name, m); } catch (e) {} });
      return o;
    }
    function currentJson() { var o = snapObj(); return o ? JSON.stringify(o) : null; }
    /* بصمة المقارنة: بتشيل الكاشات (_) والحاويات الفاضية ({}, []) اللي التطبيق
       بيعملها لوحده أول ما تلمس العنصر (زي kf:{} و words:[]) — مش تعديل حقيقي */
    /* كاميرا 3D افتراضية غير مفعّلة (on:false وكل القيم على def()) = مفيش كاميرا.
       بعض مسارات الرسم بتعملها من غير أي تعديل، وكانت بتطلع خطوة وهمية «كاميرا». */
    function cam3Idle(v) {
      if (!v || typeof v !== 'object' || v.on) return false;
      var d = null;
      try { d = (window.CAM3 && typeof CAM3.def === 'function') ? CAM3.def() : null; } catch (e) { d = null; }
      if (!d) return false;
      for (var k in d) { if (JSON.stringify(v[k]) !== JSON.stringify(d[k])) return false; }
      for (var k2 in v) { if (!(k2 in d)) return false; }
      return true;
    }
    /* حركة افتراضية غير مستخدمة (كل المراحل type:none والحركة مش متقفلة) = مفيش حركة */
    function moIdle(v) {
      if (!v || typeof v !== 'object' || v.on === false) return false;
      var st = ['in', 'during', 'out'];
      for (var i = 0; i < st.length; i++) {
        var s = v[st[i]];
        if (s && s.type && s.type !== 'none') return false;
      }
      return true;
    }
    function norm(v) {
      if (Array.isArray(v)) {
        var a = [], i;
        for (i = 0; i < v.length; i++) { var r = norm(v[i]); if (r !== undefined) a.push(r); }
        return a.length ? a : undefined;
      }
      if (v && typeof v === 'object') {
        var o = {}, n = 0;
        for (var k in v) {
          if (k.charAt(0) === '_') continue;
          if (k === 'cam3' && cam3Idle(v[k])) continue;
          if (k === 'mo' && moIdle(v[k])) continue;
          var r2 = norm(v[k]);
          if (r2 !== undefined) { o[k] = r2; n++; }
        }
        return n ? o : undefined;
      }
      /* null وundefined حاجة واحدة: التطبيق بيكتب null في مشروع جديد وبعدين
         موديول تاني بيحوّله [] أو بيسيبه — من غير السطر ده الفرق بيبان كتعديل
         وهمي، وبيدمّر فرع الإعادة في commit(). */
      return (v === null || v === undefined) ? undefined : v;
    }
    /* ph (المؤشر) بيتشال من البصمة: تحريك المؤشر لوحده مش تعديل ومش خطوة تراجع،
       لكنه بيفضل مخزّن في اللقطة عشان التراجع يرجّعه. */
    function keyOf(o) {
      if (!o) return 'null';
      var c = {}, k;
      for (k in o) { if (k === 'ph') continue; c[k] = o[k]; }
      return JSON.stringify(norm(c));
    }
    function peek() { return idx >= 0 ? states[idx] : null; }

    function trim() {
      var sum = 0, i;
      for (i = 0; i < states.length; i++) sum += states[i].length;
      bytes = sum;
      while (states.length > MAX || (states.length > 8 && bytes > MAXB)) {
        bytes -= states.shift().length; keys.shift(); labels.shift(); stamps.shift(); idx--;
        if (idx < -1) idx = -1;
      }
    }

    function tn(list) {
      var s = {};
      list.forEach(function (c) { var k = TYPEN[c.type] || 'عنصر'; s[k] = (s[k] || 0) + 1; });
      return Object.keys(s).map(function (k) { return (s[k] > 1 ? s[k] + ' ' : '') + k; }).join(' و ');
    }
    /* وصف الخطوة من فرق الحالتين — بالعربي */
    function diffLabel(a, b) {
      try {
        /* الوصف بيتقارن بالحالة المطبّعة: null و[] حاجة واحدة (زي ما commit بتشوفهم)،
           وإلا كل خطوة تطلع «كاميرا» من غير أي تعديل كاميرا حقيقي */
        var A = norm(JSON.parse(a)) || {}, B = norm(JSON.parse(b)) || {}, out = [];
        if (A.w !== B.w || A.h !== B.h) out.push('مقاس المشروع');
        if (A.dur !== B.dur) out.push('مدة المشروع');
        var ac = {}, bc = {}, id;
        (A.clips || []).forEach(function (c) { ac[c.id] = c; });
        (B.clips || []).forEach(function (c) { bc[c.id] = c; });
        var add = [], rem = [], mv = 0, pr = 0;
        for (id in bc) {
          if (!ac[id]) { add.push(bc[id]); continue; }
          var o = ac[id], n = bc[id];
          if (o.start !== n.start || o.dur !== n.dur || o.track !== n.track) mv++;
          else if (o.type !== n.type || o.text !== n.text || o.trIn !== n.trIn || o.trOut !== n.trOut ||
            o.filt !== n.filt || o.kind !== n.kind || o.src !== n.src ||
            JSON.stringify(o.p) !== JSON.stringify(n.p) || JSON.stringify(o.kf) !== JSON.stringify(n.kf)) pr++;
        }
        for (id in ac) if (!bc[id]) rem.push(ac[id]);
        if (add.length && !rem.length) out.push('إضافة ' + tn(add));
        else if (rem.length && !add.length) out.push('حذف ' + tn(rem));
        else if (add.length || rem.length) out.push('تعديل العناصر');
        if (mv) out.push(mv === 1 ? 'تحريك/توقيت' : 'تحريك ' + mv + ' عناصر');
        if (pr) out.push(pr === 1 ? 'خصائص' : 'خصائص ' + pr + ' عناصر');
        if (JSON.stringify(A.tracks) !== JSON.stringify(B.tracks)) out.push('مسارات');
        if (JSON.stringify(A.marks) !== JSON.stringify(B.marks)) out.push('علامات');
        if (JSON.stringify(A.cam) !== JSON.stringify(B.cam) || JSON.stringify(A.camK) !== JSON.stringify(B.camK) ||
          JSON.stringify(A.cam3) !== JSON.stringify(B.cam3) || JSON.stringify(A.camK3) !== JSON.stringify(B.camK3)) out.push('كاميرا');
        if (JSON.stringify(A.seqs) !== JSON.stringify(B.seqs)) out.push('مشاهد');
        if (JSON.stringify(A.m) !== JSON.stringify(B.m)) out.push('مكتبة الملفات');
        if (!out.length) out.push('تعديل');
        return out.slice(0, 2).join(' · ');
      } catch (e) { return 'تعديل'; }
    }

    /* تسجيل خطوة لو الحالة اتغيّرت فعلاً */
    function commit(auto, label) {
      if (busy) return false;
      /* وقت الإفلات (وبعد تحميل ملف الخامات) الحالة بتتغيّر كذا مرة: العنصر بيتضاف،
         بعدين بياخد مساره ووقته، بعدين المصغّرات والكاش. كل ده خطوة واحدة للمستخدم،
         فبنكتم الالتقاط لحد ما الحالة تستقر — من أي مسار، مش من histCommit بس. */
      if (window.__DROPPING) return false;
      /* نبضة الالتقاط الدورية (أو change/input) بعد تراجع/إعادة: لو مفيش دوسة من
         المستخدم، الحالة اللي بتتغيّر دي كتابة من الكود مش تعديل — متسجلهاش،
         لأن commit بترمي فرع الإعادة اللي لسه المستخدم راجع منه. */
      if (auto && !gesture && lastApply && (Date.now() - lastApply) < 2000) return false;
      var o = snapObj(); if (!o) return false;
      var j = JSON.stringify(o), kk = keyOf(o);
      if (idx >= 0 && keys[idx] === kk) return false;
      var lab = label ? String(label) : (idx >= 0 ? diffLabel(states[idx], j) : 'بداية');
      if (idx < states.length - 1) { states.length = idx + 1; keys.length = idx + 1; labels.length = idx + 1; stamps.length = idx + 1; }
      states.push(j); keys.push(kk); labels.push(lab); stamps.push(Date.now()); idx = states.length - 1;
      trim(); paintBtns();
      try { if (vers) { vers.tick(); if (vers.schedule) vers.schedule(); } } catch (e) {}
      return true;
    }

    /* تطبيق حالة كاملة على S مع الحفاظ على el/buf بتاع الكليبات (مفيش إعادة تحميل) */
    function applyObj(o) {
      if (!o) return false;
      var s = ST(), old = s.clips || [], byId = {};
      old.forEach(function (c) { byId[c.id] = c; });
      busy = true;
      try {
        /* نقل أمين: أي مفتاح موجود في اللقطة بيتحط زي ما هو، واللي مش موجود بيتشال
           (بدل ما نحوّل الغياب لـ null/[] فالفرق يبان كإنه تعديل ويولّد خطوة وهمية) */
        ['w', 'h', 'dur', 'tid', 'uid', 'cam', 'camK', 'cam3', 'camK3', 'camMode', 'seqs', 'seqCur', 'cardTray', 'pid'].forEach(function (k) {
          if (k in o) s[k] = o[k]; else delete s[k];
        });
        if (o.tracks && o.tracks.length) s.tracks = o.tracks;
        /* مكان المؤشر مع الحالة المرجوعة */
        if (o.ph != null) s.t = Math.max(0, +o.ph || 0);
        s.marks = JSON.parse(JSON.stringify(o.marks || []));
        s.capStyle = ('cap' in o) ? o.cap : undefined;
        s.clips = (o.clips || []).map(function (c) {
          var p = byId[c.id];
          if (p) {
            if (p.el) c.el = p.el;
            if (p.buf) c.buf = p.buf;
            if (p.abuf) c.abuf = p.abuf;
            if (p._abuf !== undefined) c._abuf = p._abuf;
          }
          return c;
        });
        if (o.m) {
          var want = o.m.slice(), med = (s.media || []).slice();
          want.forEach(function (n) { var m = pool.get(n); if (m && med.indexOf(m) < 0) med.push(m); });
          s.media = med.filter(function (m) { return want.indexOf(m.name) >= 0; });
        }
        if (s.sel && !s.clips.some(function (c) { return String(c.id) === String(s.sel); })) s.sel = null;
        s.msel = (s.msel || []).filter(function (id) { return s.clips.some(function (c) { return String(c.id) === String(id); }); });
        if (s.clips.length && s.t > s.dur) s.t = Math.max(0, s.dur - 0.04);
        /* المقاس: لو اتغيّر بس نعيد ضبط الكانفس (ضبطه بيمسح الرسمة) */
        try {
          var cvEl = document.getElementById('cv');
          var wantW = Math.round(s.w * (s.q || 1)), wantH = Math.round(s.h * (s.q || 1));
          if (!cvEl || cvEl.width !== wantW || cvEl.height !== wantH) F('sizeCanvas');
        } catch (e) {}
        F('relink'); F('buildTL'); F('insp');
        /* لوحة النص بتمسك كائن الكليب؛ التراجع بيبدّل الكائنات، فاللوحة لازم تتبني
           تاني على الكائن الجديد وإلا أي كتابة بعد التراجع تضيع في صمت. */
        try { if (window.GTP && GTP.state && GTP.state().on && GTP.open) GTP.open(); } catch (e) {}
        /* بصمة الرسم بتخلّي المعاينة تفضل سودا لو الكانفس اتمسح — بنلغيها ونرسم فورًا */
        try { (0, eval)('_rSig=""'); } catch (e) {}
        F('req');
        try { var fp = G('forcePaint'); if (typeof fp === 'function') fp(); } catch (e) {}
        try { if (window.NR && NR.reapplyAll) NR.reapplyAll(); } catch (e) {}
        try { if (window.VMASK && VMASK.reapplyAll) VMASK.reapplyAll(); } catch (e) {}
        s.dirty = true;
      } finally { busy = false; lastApply = Date.now(); gesture = false; }
      return true;
    }

    /* لقطة من غير أي كليب مش خطوة تراجع: دي حالة الإقلاع (أو مشروع فاضي اتسجل قبل
       ما المستخدم يبني شغله). تطبيقها بيمسح التايم لاين كله بضغطة Ctrl+Z — ده اللي
       المستخدم شافه. بنرفضها وبنعيد ضبط السجل على الحالة الحالية بدل المسح. */
    function staleEmpty(o) {
      try {
        var cur = ST();
        /* لقطة فاضية واحدة بس (خط الأساس بتاع الإقلاع) هي المشبوهة: لو المشروع
           اتحمّل من غير ما السجل يتصفّر، التراجع عليها بيمسح التايم لاين كله.
           لكن لو السجل فيه خطوة تانية (يعني الفاضي اتسجل قبل إضافة أول عنصر
           بخطوة واحدة)، ده مشروع فاضي حقيقي والمستخدم لازم يرجع له بتراجع واحد. */
        return !!o && (!o.clips || !o.clips.length) && !!(cur.clips && cur.clips.length) && states.length <= 1;
      } catch (e) { return false; }
    }
    /* إعادة ضبط السجل على الحالة الحالية نفسها (مش على اللقطة المرفوضة):
       بعدها idx=0 يعني «مفيش تراجع»، والمشروع اللي على الشاشة هو خط الأساس. */
    function rebase() {
      var j = null; try { j = currentJson(); } catch (e) { j = null; }
      if (!j) return;
      var k = null; try { k = keyOf(JSON.parse(j)); } catch (e) { k = null; }
      states = [j]; keys = [k]; labels = ['بداية']; stamps = [Date.now()]; idx = 0;
    }
    function undo() {
      if (idx <= 0) { say('مفيش تراجع'); return false; }
      var lab = labels[idx] || 'تعديل';
      if (ST().playing) F('pause');
      var o = JSON.parse(states[idx - 1]);
      if (staleEmpty(o)) { rebase(); paintBtns(); say('مفيش تراجع'); return false; }
      idx--; applyObj(o);
      paintBtns(); say('تراجع: ' + lab);
      return true;
    }
    function redo() {
      if (idx >= states.length - 1) { say('مفيش إعادة'); return false; }
      var o = JSON.parse(states[idx + 1]);
      if (staleEmpty(o)) { say('مفيش إعادة'); return false; }
      idx++; applyObj(o);
      paintBtns(); say('إعادة: ' + (labels[idx] || 'تعديل'));
      return true;
    }
    function jump(i) {
      i = Math.max(0, Math.min(states.length - 1, i | 0));
      if (i === idx) return false;
      idx = i; applyObj(JSON.parse(states[idx])); paintBtns();
      say('رجعت لخطوة ' + (i + 1) + ' من ' + states.length);
      return true;
    }
    function reset() { states = []; keys = []; labels = []; stamps = []; idx = -1; bytes = 0; commit(); paintBtns(); }
    /* خط أساس لازم يتسجّل بعد الإقلاع: من غير كده أول تعديل في مشروع جديد بيبقى
       هو نفسه «بداية»، فمفيش حالة فاضية يرجع لها المستخدم بتراجع واحد. */
    try {
      setTimeout(function () {
        try { if (!states.length) { commit(); paintBtns(); } } catch (e) {}
      }, 900);
    } catch (e) {}
    function info() {
      return { count: states.length, idx: idx, labels: labels.slice(), stamps: stamps.slice(),
        sizes: states.map(function (x) { return x.length; }) };
    }

    function paintBtns() {
      try {
        var u = document.getElementById('bUndo'), r = document.getElementById('bRedo');
        if (u) { u.disabled = idx <= 0; u.dataset.tip = 'تراجع' + (idx > 0 ? ' — ' + (labels[idx] || '') : ''); u.title = u.dataset.tip; }
        if (r) { r.disabled = idx >= states.length - 1; r.dataset.tip = 'إعادة' + (idx < states.length - 1 ? ' — ' + (labels[idx + 1] || '') : ''); r.title = r.dataset.tip; }
      } catch (e) {}
    }

    return {
      commit: commit, undo: undo, redo: redo, jump: jump, reset: reset, info: info,
      currentKey: function () { try { return keyOf(JSON.parse(currentJson())); } catch (e) { return null } },
      peek: peek, applyObj: applyObj, snapObj: snapObj, currentJson: currentJson, paintBtns: paintBtns,
      stateAt: function (i) { return states[i] || null; },
      keyNow: function () { var o = snapObj(); return o ? keyOf(o) : null; },
      openPanel: function (t) { openPanel(t); },
      setVers: function (v) { vers = v; },
      get versions() { return vers; }
    };
  })();

  /* ================= 4) الحفظ التلقائي والنسخ (versions) ================= */
  var VER = (function () {
    var cfg = lsGet(VB, null) || { every: 60, keep: 30 };
    if (!cfg.every && cfg.every !== 0) cfg.every = 60;
    if (!cfg.keep) cfg.keep = 30;
    var lastJson = '', lastAt = 0, busy = false, lastMsg = '';
    var LOG = [];
    function cfgSave() { lsSet(VB, cfg); }
    function P() { return window.PS || null; }
    function thumb() {
      try {
        var cv = document.getElementById('cv'); if (!cv || !cv.width) return '';
        var c = document.createElement('canvas'); c.width = 168;
        c.height = Math.max(1, Math.round(168 * cv.height / cv.width));
        c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', .6);
      } catch (e) { return ''; }
    }
    /* أسماء الميديا اللي في الحالة: من مكتبة الوسائط + من العناصر نفسها.
       قبل كده كانت بتتاخد من S.media بس، ولو النسخة اتاخدت قبل ما الميديا
       تتحمّل (بعد فتح مشروع أو استرجاع) كانت بتتحفظ بقائمة فاضية — والرجوع
       ليها بيفقد ربط الميديا. */
    function mediaNames(o) {
      var names = [], seen = {};
      function add(n) { if (!n) return; n = String(n); if (seen[n]) return; seen[n] = 1; names.push(n) }
      try { ((ST().media) || []).forEach(function (m) { add(m && m.name) }) } catch (e) {}
      (o.clips || []).forEach(function (c) {
        if (!c) return;
        /* mediaName بيتكتب لكل عنصر وقت الحفظ (c.name) — حتى النص والأشكال. لو خدناه
           من أي عنصر، اسم النص بيتحسب «ملف ميديا»، والرجوع للنسخة بيقول «ملف محتاج
           استيراد تاني» وهو مش ملف أصلًا. بناخده من عناصر الميديا بس. */
        var isMedia = (c.type === 'media' || c.type === 'audio' || c.type === 'studio');
        if (isMedia && c.mediaName) add(c.mediaName);
        if ((c.type === 'media' || c.type === 'audio') && c.name) add(c.name);
        if (c.type === 'studio' && c.st && c.st.params && c.st.params.img) add(c.st.params.img);
      });
      return names;
    }
    function needsMedia(o) {
      return (o.clips || []).some(function (c) {
        if (!c) return false;
        if (c.type === 'media' || c.type === 'audio') return true;
        return c.type === 'studio' && !!(c.st && c.st.params && c.st.params.img);
      });
    }
    function save(kind, label) {
      var p = P(); if (!p) return Promise.resolve(null);
      var o = HIST.snapObj(); if (!o) return Promise.resolve(null);
      if (kind === 'auto' && !(o.clips || []).length) return Promise.resolve(null);
      var names = mediaNames(o);
      /* مشروع فيه ميديا والميديا لسه ما اتحمّلتش: مناخدش نسخة ناقصة، نستنى الدورة الجاية */
      if (needsMedia(o) && !names.length) return Promise.resolve(null);
      var rec = {
        id: 'ver:' + Date.now() + ':' + Math.random().toString(36).slice(2, 7),
        prof: p.profId(), name: label || '', kind: kind || 'auto', ts: Date.now(),
        json: JSON.stringify(o), w: o.w, h: o.h, dur: o.dur, clips: (o.clips || []).length,
        media: names.map(function (n) { return { name: n }; }), th: thumb()
      };
      busy = true;
      if (LOG.length > 100) LOG.shift();
      LOG.push({ t: Date.now(), kind: rec.kind, why: label || '', frame: (function () { try { return location.pathname + '|' + (window.top === window ? 'top' : 'frame'); } catch (e) { return '?'; } })() });
      return p.put('projects', rec).then(function () {
        busy = false; lastAt = Date.now(); lastJson = HIST.keyNow();
        return prune().then(function () { paintBadge(); return rec; });
      }).catch(function (e) { busy = false; return null; });
    }
    function list() {
      var p = P(); if (!p) return Promise.resolve([]);
      return p.list().then(function (all) {
        return (all || []).filter(function (r) { return String(r.id).indexOf('ver:') === 0; })
          .sort(function (a, b) { return b.ts - a.ts; });
      }).catch(function () { return []; });
    }
    function remove(id) {
      var p = P(); if (!p) return Promise.resolve(false);
      return p.list().then(function () { return p.db(); }).then(function (db) {
        return new Promise(function (ok, no) {
          var t = db.transaction('projects', 'readwrite');
          t.objectStore('projects').delete(id);
          t.oncomplete = function () { ok(true); }; t.onerror = function () { no(t.error); };
        });
      }).catch(function () { return false; });
    }
    function prune() {
      return list().then(function (all) {
        var autos = all.filter(function (r) { return r.kind === 'auto'; });
        var mans = all.filter(function (r) { return r.kind !== 'auto'; });
        var jobs = [];
        autos.slice(Math.max(0, +cfg.keep || 30)).forEach(function (r) { jobs.push(remove(r.id)); });
        mans.slice(60).forEach(function (r) { jobs.push(remove(r.id)); });
        return Promise.all(jobs);
      }).catch(function () {});
    }
    /* الحفظ التلقائي: بيشتغل بس لو الحالة اتغيّرت، وبفاصل زمني من الإعدادات */
    function tick() {
      if (busy) return;
      var every = +cfg.every || 0;
      if (!every) return;
      if (document.hidden) return;
      var s = ST();
      if (!s.clips || !s.clips.length) return;
      var k = HIST.keyNow(); if (!k) return;
      if (k === lastJson) return;
      if (Date.now() - lastAt < every * 1000) return;
      lastJson = k; lastAt = Date.now();
      save('auto', 'حفظ تلقائي').then(function (r) { if (r) lastMsg = 'اتحفظت نسخة تلقائية ' + dayClock(r.ts); paintBadge(); });
    }
    /* حفظ فوري بعد 3 ثواني من آخر تعديل: بيتكتب في سجل واحد ثابت (ver:live)
       بدل ما يعمل نسخة كل تعديل، وكمان بيحدّث لقطة localStorage اللي البرنامج
       بيسترجع منها أول ما يفتح — فالفقد بعد أي قفل مفاجئ بيبقى 3 ثواني مش 60. */
    var liveTimer = null, LIVE = 'ver:live';
    function liveSave() {
      var p = P(); if (!p) return Promise.resolve(null);
      var o = HIST.snapObj(); if (!o) return Promise.resolve(null);
      var names = mediaNames(o);
      if (needsMedia(o) && !names.length) return Promise.resolve(null);
      var rec = {
        id: LIVE, prof: p.profId(), name: 'آخر حالة', kind: 'auto', ts: Date.now(),
        json: JSON.stringify(o), w: o.w, h: o.h, dur: o.dur, clips: (o.clips || []).length,
        media: names.map(function (n) { return { name: n }; }), th: thumb()
      };
      try {
        var raw = G('ser');
        localStorage.setItem('montage-autosave', typeof raw === 'function' ? raw() : JSON.stringify(o));
      } catch (e) {}
      return p.put('projects', rec).then(function () {
        lastAt = Date.now(); lastMsg = 'اتحفظت نسخة ' + dayClock(rec.ts); paintBadge(); return rec;
      }).catch(function () { return null; });
    }
    function schedule() {
      if (!+cfg.every) return;              /* الحفظ التلقائي مقفول من الإعدادات */
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () { liveTimer = null; liveSave(); }, 3000);
    }
    function paintBadge() {
      var b = document.getElementById('gmSaveBadge');
      if (b) b.textContent = lastMsg || ('حفظ تلقائي كل ' + (cfg.every ? cfg.every + 'ث' : '— مغلق'));
    }
    function statusText() {
      if (lastAt && isEn()) return 'Last auto-save ' + dayClock(lastAt);
      return lastMsg || (isEn() ? 'Auto-save is running in the background' : 'الحفظ التلقائي شغال في الخلفية');
    }
    function restore(rec) {
      var o;
      try { o = JSON.parse(rec.json); } catch (e) { say('النسخة دي تالفة'); return Promise.resolve(false); }
      return save('pre', 'قبل استرجاع نسخة').then(function () {
        var p = P(), want = (o.m && o.m.length) ? o.m : mediaNames(o), have = (ST().media || []).map(function (m) { return m.name; });
        var need = want.filter(function (n) { return have.indexOf(n) < 0; });
        var prep = (need.length && p && p.mediaByName) ? p.mediaByName(need).catch(function () {}) : Promise.resolve();
        return prep.then(function () {
          HIST.applyObj(o);
          HIST.commit();
          HIST.paintBtns();
          var miss = want.filter(function (n) { return !(ST().media || []).some(function (m) { return m.name === n; }); });
          say(miss.length ? ('رجعت النسخة، و' + miss.length + ' ملف محتاج استيراد تاني') : ('رجعت نسخة ' + dayClock(rec.ts)));
          return true;
        });
      });
    }
    return {
      save: save, list: list, remove: remove, restore: restore, tick: tick, paintBadge: paintBadge,
      schedule: schedule, liveSave: liveSave,
      cfg: cfg, cfgSave: cfgSave, get lastAt() { return lastAt; }, get lastMsg() { return lastMsg; }, log: LOG, statusText: statusText
    };
  })();
  HIST.setVers(VER);

  /* ================= 5) الستايل ================= */
  var CSS = `
.gmk-ov{position:fixed;inset:0;z-index:9800;background:#000a;display:flex;align-items:center;justify-content:center;padding:18px;direction:rtl}
.gmk-win{background:var(--p1,#1d2024);color:var(--tx,#e9ecef);border:1px solid var(--ln,#333940);border-radius:14px;
  width:min(900px,96vw);max-height:88vh;display:flex;flex-direction:column;box-shadow:0 24px 60px #000b;
  font-family:Cairo,system-ui,sans-serif;overflow:hidden}
.gmk-hd{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--ln,#333940);background:var(--p1,#1d2024)}
.gmk-hd b{font-size:15px;font-weight:800}
.gmk-hd .gmk-sp{flex:1}
.gmk-x{width:30px;height:30px;border-radius:8px;border:1px solid var(--ln,#333940);background:var(--p2,#262a2f);
  color:var(--tx,#e9ecef);font:800 16px Cairo;cursor:pointer;line-height:1}
.gmk-x:hover{border-color:var(--ac,#3ecf8e);color:var(--ac,#3ecf8e)}
.gmk-tabs{display:flex;gap:6px;padding:8px 14px;border-bottom:1px solid var(--ln,#333940)}
.gmk-tab{height:28px;padding:0 12px;border-radius:8px;border:1px solid transparent;background:transparent;
  color:var(--mu,#9aa2ac);font:700 12px Cairo;cursor:pointer}
.gmk-tab:hover{color:var(--tx,#e9ecef);background:#ffffff0d}
.gmk-tab.on{background:var(--ac,#3ecf8e);color:#062018;border-color:var(--ac,#3ecf8e)}
.gmk-body{overflow:auto;padding:12px 14px;flex:1;min-height:120px}
.gmk-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #ffffff10}
.gmk-row:last-child{border-bottom:0}
.gmk-lbl{flex:1;font-size:12.5px;font-weight:600;min-width:0}
.gmk-chip{font:700 11px Cairo,monospace;padding:3px 9px;border-radius:7px;border:1px solid #ffffff2a;background:#ffffff10;
  color:var(--tx,#e9ecef);direction:ltr;min-width:62px;text-align:center;white-space:nowrap}
.gmk-chip.cap{border-color:var(--ac,#3ecf8e);color:var(--ac,#3ecf8e);background:#3ecf8e1a}
.gmk-chip.off{color:#7a828c;border-style:dashed}
.gmk-btn{height:27px;padding:0 10px;border-radius:8px;border:1px solid var(--ln,#333940);background:var(--p2,#262a2f);
  color:var(--tx,#e9ecef);font:700 11.5px Cairo;cursor:pointer;white-space:nowrap}
.gmk-btn:hover{border-color:var(--ac,#3ecf8e);color:var(--ac,#3ecf8e)}
.gmk-btn.pri{background:var(--ac,#3ecf8e);color:#062018;border-color:var(--ac,#3ecf8e)}
.gmk-btn.pri:hover{color:#062018;filter:brightness(1.06)}
.gmk-btn:disabled{opacity:.45;cursor:default}
.gmk-grp{font:800 12px Cairo;color:var(--ac,#3ecf8e);margin:14px 0 2px;letter-spacing:.2px}
.gmk-grp:first-child{margin-top:2px}
.gmk-note{color:var(--mu,#9aa2ac);font-size:11.5px;line-height:1.85;margin:0 0 10px}
.gmk-in{height:30px;border-radius:8px;border:1px solid var(--ln,#333940);background:var(--bg,#15171a);color:var(--tx,#e9ecef);
  padding:0 10px;font:600 12px Cairo;flex:1;min-width:80px}
.gmk-in:focus{outline:0;border-color:var(--ac,#3ecf8e)}
.gmk-sel{height:30px;border-radius:8px;border:1px solid var(--ln,#333940);background:var(--p2,#262a2f);color:var(--tx,#e9ecef);font:700 12px Cairo;padding:0 8px}
.gmk-ver{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #ffffff10}
.gmk-ver img{width:76px;height:auto;border-radius:7px;background:#000;flex:0 0 auto}
.gmk-ver .gm-t{font-size:12.5px;font-weight:700}
.gmk-ver .gm-s{font-size:11px;color:var(--mu,#9aa2ac);margin-top:2px}
.gmk-ver.cur{background:#3ecf8e14;border-radius:8px}
.gmk-hi{background:#ffffff0d}
.gmk-empty{color:var(--mu,#9aa2ac);font-size:12px;padding:14px 0;text-align:center}
.gmk-fbar{display:flex;gap:8px;align-items:center;padding:10px 14px;border-top:1px solid var(--ln,#333940);background:var(--p1,#1d2024)}
.gmk-badge{font:700 11px Cairo;color:var(--mu,#9aa2ac)}
#gmHistBtn,#gmKeysBtn{position:relative}
`;
  var st = document.createElement('style'); st.id = 'gmKeysCss'; st.textContent = CSS;
  document.head.appendChild(st);

  var live = { ov: null, kind: null, tab: null };

  function closeWin() { if (live.ov) { live.ov.remove(); live.ov = null; } }

  /* ================= 6) شاشة الاختصارات ================= */
  var KEYS = (function () {
    var capturing = null, filter = '';

    function open() {
      closeWin();
      var ov = mk('div', 'gmk-ov'); ov.id = 'gmKeysUI'; ov.setAttribute('data-i18n-skip', '1');
      var win = mk('div', 'gmk-win');
      win.appendChild(mk('div', 'gmk-hd', '<b>الاختصارات</b><span class="gmk-sp"></span>'));
      var head = win.firstChild;
      var search = mk('input', 'gmk-in'); search.placeholder = T('دوّر على أمر…'); search.style.maxWidth = '220px';
      search.oninput = function () { filter = search.value.trim(); paint(); };
      head.appendChild(search);
      var x = mk('button', 'gmk-x', '×'); x.title = 'إغلاق'; x.onclick = closeWin; head.appendChild(x);
      var body = mk('div', 'gmk-body'); win.appendChild(body);
      var fbar = mk('div', 'gmk-fbar');
      fbar.innerHTML = '<span class="gmk-badge">اضغط «غيّر» وبعدها التركيبة الجديدة. Esc تلغي، Delete تشيل الاختصار.</span><span style="flex:1"></span>';
      var all = mk('button', 'gmk-btn', 'كل الافتراضي'); all.onclick = function () {
        custom = {}; saveKeys(); paint(); say('الاختصارات رجعت للافتراضي');
      };
      fbar.appendChild(all);
      win.appendChild(fbar);
      ov.appendChild(win); document.body.appendChild(ov); live.ov = ov; live.kind = 'keys';
      try { ov.setAttribute('dir', isEn() ? 'ltr' : 'rtl'); } catch (e) {}
      localizeTree(ov); watchTree(ov);
      ov.onmousedown = function (e) { if (e.target === ov) closeWin(); };
      function paint() {
        body.innerHTML = '';
        var groups = {}, order = [];
        CMD.forEach(function (k) {
          if (filter) {
            var hay = (k.label + ' ' + pretty(eff(k)[0] || '') + ' ' + (GROUPNAME[k.group] || '')).toLowerCase();
            if (hay.indexOf(filter.toLowerCase()) < 0) return;
          }
          if (!groups[k.group]) { groups[k.group] = []; order.push(k.group); }
          groups[k.group].push(k);
        });
        if (!order.length) { body.appendChild(mk('div', 'gmk-empty', 'مفيش أمر بالاسم ده')); return; }
        order.forEach(function (g) {
          body.appendChild(mk('div', 'gmk-grp', GROUPNAME[g] || g));
          groups[g].forEach(function (k) { body.appendChild(rowOf(k, paint)); });
        });
        if (!filter) body.appendChild(extNote());
      }
      paint();
      return ov;
    }

    /* اختصارات أجزاء تانية في البرنامج — مش بتتعدل من هنا، وعشان كده مش بنستخدم تركيباتها */
    var EXT = [
      ['Ctrl + ,', 'الإعدادات'],
      ['Ctrl + Shift + R', 'التسجيل'],
      ['Ctrl + Shift + C', 'كابشن'],
      ['Ctrl + Alt + M', 'مراقبة الذاكرة'],
      ['Ctrl + Alt + R', 'الراوي'],
      ['Ctrl + Alt + D', 'لوحة الموديولات']
    ];
    var EXTBY = { 'Ctrl+KeyG': 'توليد صورة', 'Ctrl+KeyM': 'حركة الصور', 'Ctrl+Comma': 'الإعدادات',
      'Ctrl+Shift+KeyR': 'التسجيل', 'Ctrl+Shift+KeyC': 'كابشن', 'Ctrl+Alt+KeyM': 'مراقبة الذاكرة',
      'Ctrl+Alt+KeyR': 'الراوي', 'Ctrl+Alt+KeyD': 'لوحة الموديولات' };
    function extNote() {
      var w = mk('div');
      w.appendChild(mk('div', 'gmk-grp', 'اختصارات أجزاء تانية (مش من هنا)'));
      w.appendChild(mk('p', 'gmk-note', 'التركيبات دي بتاعة أدوات تانية جوه البرنامج، عشان كده مفيش أمر هنا واخدها. لو ربطت أمر بتركيبة منهم، أداتهم بتقف — الشاشة بتمنعك وتقولك مين ماسكها.'));
      EXT.forEach(function (r) {
        var row = mk('div', 'gmk-row');
        row.appendChild(mk('span', 'gmk-lbl', r[1]));
        row.appendChild(mk('span', 'gmk-chip', r[0]));
        w.appendChild(row);
      });
      return w;
    }

    function rowOf(k, repaint) {
      var r = mk('div', 'gmk-row');
      var lab = mk('span', 'gmk-lbl', k.label); r.appendChild(lab);
      var box = mk('span'); box.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end';
      var cur = eff(k);
      if (!cur.length) box.appendChild(mk('span', 'gmk-chip off', 'بدون'));
      cur.forEach(function (cb) { box.appendChild(mk('span', 'gmk-chip', pretty(cb))); });
      r.appendChild(box);
      var ch = mk('button', 'gmk-btn', 'غيّر');
      ch.onclick = function () {
        box.innerHTML = ''; box.appendChild(mk('span', 'gmk-chip cap', 'دوس التركيبة…'));
        capturing = function (cb, e) {
          if (e.code === 'Escape' && !e.ctrlKey && !e.altKey && !e.shiftKey) { capturing = null; repaint(); return; }
          if (e.code === 'Delete' || e.code === 'Backspace') { custom[k.id] = []; saveKeys(); capturing = null; repaint(); say('اتشال اختصار «' + k.label + '»'); return; }
          if (/^(Shift|Control|Alt|Meta)(Left|Right)?$/.test(e.code || '')) return;
          var own = ownerOf(cb, k);
          if (own) { say('التركيبة دي مستخدمة في «' + own.label + '»'); capturing = null; repaint(); return; }
          if (EXTBY[cb]) { say('التركيبة دي بتاعة «' + EXTBY[cb] + '» — مش هينفع تاخدها'); capturing = null; repaint(); return; }
          custom[k.id] = [cb]; saveKeys(); capturing = null; repaint();
          say('«' + k.label + '» بقى ' + pretty(cb));
        };
      };
      r.appendChild(ch);
      var rs = mk('button', 'gmk-btn', 'افتراضي');
      rs.onclick = function () { delete custom[k.id]; saveKeys(); repaint(); say('«' + k.label + '» رجع لـ ' + pretty(k.def[0] || 'بدون')); };
      r.appendChild(rs);
      return r;
    }

    /* نسخة مضغوطة جوه الإعدادات > الاختصارات */
    function renderInto(host) {
      if (!host) return;
      Array.prototype.slice.call(host.querySelectorAll('.gmk-mini')).forEach(function (x) { x.remove(); });
      var w = mk('div', 'gmk-mini');
      var p = mk('p', 'gmk-note', 'الاختصارات كلها قابلة للتعديل. الشاشة الكاملة فيها بحث وكل الأوامر.');
      w.appendChild(p);
      var b = mk('button', 'gmk-btn pri', 'افتح شاشة الاختصارات'); b.onclick = open; w.appendChild(b);
      var g = mk('div'); g.style.cssText = 'margin-top:10px'; w.appendChild(g);
      ['edit', 'play', 'file'].forEach(function (grp) {
        g.appendChild(mk('div', 'gmk-grp', GROUPNAME[grp] || grp));
        CMD.filter(function (k) { return k.group === grp; }).slice(0, 6).forEach(function (k) {
          var r = mk('div', 'gmk-row');
          r.appendChild(mk('span', 'gmk-lbl', k.label));
          r.appendChild(mk('span', 'gmk-chip', pretty(eff(k)[0] || '—')));
          g.appendChild(r);
        });
      });
      host.appendChild(w);
      return w;
    }

    function isCapturing() { return !!capturing; }
    function feed(cb, e) { if (capturing) { var f = capturing; capturing = null; f(cb, e); return true; } return false; }

    return { open: open, renderInto: renderInto, list: CMD, eff: eff, pretty: pretty, feed: feed, isCapturing: isCapturing, custom: function () { return custom; } };
  })();

  /* ================= 7) شاشة السجل والنسخ ================= */
  function openPanel(tab) {
    closeWin();
    var curTab = tab || 'versions';
    var ov = mk('div', 'gmk-ov'); ov.id = 'gmHistUI'; ov.setAttribute('data-i18n-skip', '1');
    var win = mk('div', 'gmk-win');
    var head = mk('div', 'gmk-hd', '<b>السجل والنسخ</b><span class="gmk-sp"></span>');
    var x = mk('button', 'gmk-x', '×'); x.onclick = closeWin; head.appendChild(x);
    win.appendChild(head);
    var tabs = mk('div', 'gmk-tabs');
    var body = mk('div', 'gmk-body');
    var fbar = mk('div', 'gmk-fbar');
    win.appendChild(tabs); win.appendChild(body); win.appendChild(fbar);
    ov.appendChild(win); document.body.appendChild(ov); live.ov = ov; live.kind = 'panel'; live.tab = curTab;
    try { ov.setAttribute('dir', isEn() ? 'ltr' : 'rtl'); } catch (e) {}
    localizeTree(ov); watchTree(ov);
    ov.onmousedown = function (e) { if (e.target === ov) closeWin(); };

    function tabBtn(id, label) {
      var b = mk('button', 'gmk-tab' + (curTab === id ? ' on' : ''), label);
      b.onclick = function () { curTab = id; paint(); };
      return b;
    }
    function paint() {
      tabs.innerHTML = ''; fbar.innerHTML = ''; body.innerHTML = '';
      tabs.appendChild(tabBtn('history', 'خطوات الجلسة'));
      tabs.appendChild(tabBtn('versions', 'النسخ المحفوظة'));
      if (curTab === 'history') paintHistory(); else paintVersions();
    }

    function paintHistory() {
      var inf = HIST.info();
      body.appendChild(mk('p', 'gmk-note', 'كل خطوة في الجلسة دي (تراجع كامل: كليبات، نص، مؤثرات، كاميرا، مسارات، مقاس المشروع). اضغط أي خطوة ترجع لها.'));
      if (!inf.count) { body.appendChild(mk('div', 'gmk-empty', 'لسه مفيش خطوات')); return; }
      for (var i = inf.count - 1; i >= 0; i--) {
        (function (i) {
          var r = mk('div', 'gmk-row' + (i === inf.idx ? ' gmk-hi' : ''));
          var n = mk('span', 'gmk-lbl', (i === inf.idx ? '● ' : '') + (i + 1) + '. ' + labEN(inf.labels[i] || 'بداية'));
          n.style.fontWeight = i === inf.idx ? '800' : '600';
          r.appendChild(n);
          r.appendChild(mk('span', 'gmk-chip', dayClock(inf.stamps[i])));
          var b = mk('button', 'gmk-btn' + (i === inf.idx ? ' pri' : ''), i === inf.idx ? 'إنت هنا' : 'روح');
          b.disabled = i === inf.idx;
          b.onclick = function () { HIST.jump(i); paint(); };
          r.appendChild(b);
          body.appendChild(r);
        })(i);
      }
      var f = mk('div'); f.style.cssText = 'display:flex;gap:8px;margin-top:12px';
      var u = mk('button', 'gmk-btn', 'تراجع (Ctrl+Z)'); u.onclick = function () { HIST.undo(); paint(); };
      var rr = mk('button', 'gmk-btn', 'إعادة (Ctrl+Shift+Z)'); rr.onclick = function () { HIST.redo(); paint(); };
      f.appendChild(u); f.appendChild(rr); body.appendChild(f);
    }

    function paintVersions() {
      var cfg = VER.cfg;
      var top = mk('div'); top.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px';
      top.appendChild(mk('span', 'gmk-badge', 'حفظ تلقائي كل'));
      var sel = mk('select', 'gmk-sel');
      [[0, 'مقفول'], [30, '30 ثانية'], [60, 'دقيقة'], [120, 'دقيقتين'], [300, '5 دقايق']].forEach(function (o) {
        var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1];
        if (+cfg.every === o[0]) op.selected = true; sel.appendChild(op);
      });
      sel.onchange = function () { cfg.every = +sel.value; VER.cfgSave(); VER.paintBadge(); say(cfg.every ? 'الحفظ التلقائي كل ' + cfg.every + ' ثانية' : 'الحفظ التلقائي مقفول'); };
      top.appendChild(sel);
      var keep = mk('select', 'gmk-sel');
      [10, 20, 30, 50].forEach(function (n) { var op = document.createElement('option'); op.value = n; op.textContent = (isEn() ? 'Keep ' : 'نحتفظ بـ ') + n; if (+cfg.keep === n) op.selected = true; keep.appendChild(op); });
      keep.onchange = function () { cfg.keep = +keep.value; VER.cfgSave(); say('بنحتفظ بآخر ' + cfg.keep + ' نسخة تلقائية'); };
      top.appendChild(keep);
      var now = mk('button', 'gmk-btn pri', 'نسخة دلوقتي');
      now.onclick = function () { now.disabled = true; VER.save('manual', 'نسخة يدوية').then(function (r) { now.disabled = false; if (r) { say('اتعملت نسخة'); paint(); } }); };
      top.appendChild(now);
      body.appendChild(top);
      body.appendChild(mk('p', 'gmk-note', 'النسخ محفوظة على الجهاز ده جوه مخزن المشاريع (من غير ميديا ثقيلة). «قبل استرجاع» بتتعمل لوحدها قبل أي رجوع لنسخة قديمة.'));
      var listBox = mk('div'); body.appendChild(listBox);
      listBox.appendChild(mk('div', 'gmk-empty', 'بجيب النسخ…'));
      VER.list().then(function (rows) {
        listBox.innerHTML = '';
        if (!rows.length) { listBox.appendChild(mk('div', 'gmk-empty', 'لسه مفيش نسخ محفوظة')); return; }
        rows.forEach(function (r) {
          var row = mk('div', 'gmk-ver');
          if (r.th) { var im = document.createElement('img'); im.src = r.th; row.appendChild(im); }
          var mid = mk('div'); mid.style.cssText = 'flex:1;min-width:0';
          mid.appendChild(mk('div', 'gm-t', (r.kind === 'auto' ? 'حفظ تلقائي' : (r.kind === 'pre' ? 'قبل استرجاع' : (r.name || 'نسخة يدوية')))));
          var meta = dayClock(r.ts) + ' · ' + (r.clips || 0) + (isEn() ? ' clips' : ' عنصر') + ' · ' + (r.w || '?') + '×' + (r.h || '?') + ((r.media || []).length ? ' · ' + r.media.length + (isEn() ? ' files' : ' ملف') : '');
          mid.appendChild(mk('div', 'gm-s', meta));
          row.appendChild(mid);
          var go = mk('button', 'gmk-btn pri', 'استرجاع');
          go.onclick = function () { go.disabled = true; VER.restore(r).then(function () { go.disabled = false; paint(); HIST.paintBtns(); }); };
          row.appendChild(go);
          var dl = mk('button', 'gmk-btn', 'حذف');
          dl.onclick = function () { VER.remove(r.id).then(function () { paint(); }); };
          row.appendChild(dl);
          listBox.appendChild(row);
        });
      });
      var status = mk('div', 'gmk-badge'); status.style.marginTop = '10px';
      status.textContent = VER.statusText ? VER.statusText() : (VER.lastMsg || 'الحفظ التلقائي شغال في الخلفية');
      body.appendChild(status);
    }
    paint();
    return ov;
  }

  /* ================= 8) مفتاح الاختصارات ================= */
  /* أي تركيبة ليها أمر = بتتنفّذ هنا وبس (والهاندلرز القديمة بتتبلّك).
     وأي تركيبة كانت افتراضي لأمر اتغيّر = بتتبلّك كمان، عشان إعادة التعيين تبقى حقيقية. */
  function suppressed(cb) {
    for (var i = 0; i < CMD.length; i++) {
      var k = CMD[i];
      if (k.def.indexOf(cb) >= 0 && eff(k).indexOf(cb) < 0) return k;
    }
    return null;
  }
  /* جوه خانة كتابة: الاختصارات العامة بس اللي بتشتغل، والباقي (Ctrl+A / Ctrl+Z / حروف)
     بيسيب للمتصفح عشان الكتابة والتراجع في النص يفضلوا طبيعيين */
  var EDITOK = ['save', 'saveAs', 'open', 'import', 'export', 'versions', 'history', 'shortcuts', 'props'];
  function onKey(e) {
    if (!e || e.isComposing) return;
    var cb = comboOf(e);
    if (KEYS.isCapturing()) { e.preventDefault(); e.stopImmediatePropagation(); KEYS.feed(cb, e); return; }
    if (/^(Shift|Control|Alt|Meta)(Left|Right)?$/.test(e.code || '')) return;
    var k = lookup(cb);
    if (isEdit(e.target)) {
      if (!k || EDITOK.indexOf(k.id) < 0) return;
      e.preventDefault(); e.stopImmediatePropagation();
      try { k.run(); } catch (x) { try { console.warn('[gm-keys]', k.id, x); } catch (_) {} }
      return;
    }
    if (k) {
      e.preventDefault(); e.stopImmediatePropagation();
      try { k.run(); } catch (x) { try { console.warn('[gm-keys]', k.id, x); } catch (_) {} }
      return;
    }
    var dead = suppressed(cb);
    if (dead) { e.preventDefault(); e.stopImmediatePropagation(); }
  }

  /* ================= 9) التقاط الخطوات ================= */
  var pd = false, inTmr = null;
  /* آخر تراجع/إعادة، وهل المستخدم عمل دوسة بعدها (الحراسة في commit) */
  var lastApply = 0, gesture = false;
  /* نفس السبب: change/blur/pointerup بيسيبوا مؤقت تسجيل، ولو المستخدم بدأ سحب في
     النفس بياخد لقطة في النص فتطلع خطوة زيادة للدوسة الواحدة. بنستنى السحب يخلص. */
  function softCommit(ms, tries) {
    setTimeout(function () {
      if (window.TLDRAG && (tries || 0) < 24) { softCommit(250, (tries || 0) + 1); return; }
      HIST.commit(true);
    }, ms || 40);
  }

  function bindSettle() {
    document.addEventListener('pointerdown', function (e) {
      gesture = true;
      var t = e.target;
      if (t && t.closest && t.closest('.gmk-ov')) return;
      pd = true;
    }, true);
    document.addEventListener('pointerup', function () {
      if (!pd) return;
      pd = false;
      softCommit(40);
    }, true);
    document.addEventListener('pointercancel', function () { pd = false; }, true);
    document.addEventListener('keyup', function (e) {
      gesture = true;
      if (isEdit(e.target)) return;
      softCommit(40);
    }, true);
    document.addEventListener('change', function () { gesture = true; softCommit(90); }, true);
    document.addEventListener('input', function (e) {
      gesture = true;
      if (isEdit(e.target)) return;
      clearTimeout(inTmr); inTmr = setTimeout(function () { HIST.commit(); }, 900);
    }, true);
    window.addEventListener('drop', function () { gesture = true; softCommit(350); }, true);
  }

  /* ================= 9b) اللغة ================= */
  /* الزرار بتاعنا مش جوه قاموس الترجمة العام (كلمة شائعة زي «السجل» لو دخلت القاموس
     هتترجم في كل حاجة). بنعلّمه data-i18n-skip وبنغيّر نصه إحنا على تغيير اللغة. */
  function isEn() { try { return !!(window.I18N && I18N.lang === 'en'); } catch (e) { return false; } }
  /* نصوص لوحاتنا إحنا بس (مش القاموس العام بتاع التطبيق) */
  var EN = {
    'السجل والنسخ': 'History & versions', 'خطوات الجلسة': 'Session steps', 'النسخ المحفوظة': 'Saved versions',
    'تراجع (Ctrl+Z)': 'Undo (Ctrl+Z)', 'إعادة (Ctrl+Shift+Z)': 'Redo (Ctrl+Shift+Z)',
    'روح': 'Go', 'إنت هنا': 'You are here', 'لسه مفيش خطوات': 'No steps yet', 'لسه مفيش نسخ محفوظة': 'No saved versions yet',
    'حفظ تلقائي كل': 'Auto-save every', 'مقفول': 'Off', '30 ثانية': '30 sec', 'دقيقة': '1 min', 'دقيقتين': '2 min',
    '5 دقايق': '5 min', 'نسخة دلوقتي': 'Save a version now', 'استرجاع': 'Restore', 'حذف': 'Delete',
    'حفظ تلقائي': 'Auto-save', 'قبل استرجاع': 'Before restore', 'نسخة يدوية': 'Manual version',
    'بجيب النسخ…': 'Loading versions…', 'الاختصارات': 'Shortcuts', 'دوّر على أمر…': 'Search a command…',
    'غيّر': 'Change', 'افتراضي': 'Default', 'كل الافتراضي': 'Reset all', 'بدون': 'None',
    'دوس التركيبة…': 'Press the combo…', 'إغلاق': 'Close',
    'تحرير': 'Edit', 'تشغيل وتنقل': 'Playback & navigation', 'ملف': 'File', 'عرض وتايم لاين': 'View & timeline',
    'اختصارات أجزاء تانية (مش من هنا)': 'Shortcuts of other tools (not editable here)',
    'التركيبات دي بتاعة أدوات تانية جوه البرنامج، عشان كده مفيش أمر هنا واخدها. لو ربطت أمر بتركيبة منهم، أداتهم بتقف — الشاشة بتمنعك وتقولك مين ماسكها.':
      'These combos belong to other tools in the app, so no command here takes them. If you bind one, that tool stops working — the screen blocks it and tells you who owns it.',
    'اضغط «غيّر» وبعدها التركيبة الجديدة. Esc تلغي، Delete تشيل الاختصار.': 'Click Change, then press the new combo. Esc cancels, Delete clears it.',
    'كل خطوة في الجلسة دي (تراجع كامل: كليبات، نص، مؤثرات، كاميرا، مسارات، مقاس المشروع). اضغط أي خطوة ترجع لها.':
      'Every step in this session (full undo: clips, text, effects, camera, tracks, project size). Click any step to go back to it.',
    'النسخ محفوظة على الجهاز ده جوه مخزن المشاريع (من غير ميديا ثقيلة). «قبل استرجاع» بتتعمل لوحدها قبل أي رجوع لنسخة قديمة.':
      'Versions are kept on this device inside the project store (without heavy media). A "before restore" copy is made automatically before going back to an older version.',
    'الحفظ التلقائي شغال في الخلفية': 'Auto-save is running in the background',
    'الاختصارات كلها قابلة للتعديل. الشاشة الكاملة فيها بحث وكل الأوامر.': 'All shortcuts are editable. The full screen has search and every command.',
    'افتح شاشة الاختصارات': 'Open the shortcuts screen',
    'مشروع': 'Project', 'مدة المشروع': 'Project duration', 'مقاس المشروع': 'Project size', 'مسارات': 'Tracks',
    'علامات': 'Markers', 'كاميرا': 'Camera', 'مشاهد': 'Scenes', 'مكتبة الملفات': 'Media library',
    'تعديل': 'Edit', 'بداية': 'Start', 'خصائص': 'Properties', 'تحريك/توقيت': 'Move / timing',
    'تعديل العناصر': 'Edit elements', 'نص': 'text', 'فيديو': 'video', 'صوت': 'audio', 'عنصر': 'element',
    'خلفية': 'background', 'مؤثر': 'effect', 'مشهد': 'scene',
    /* أسماء الأوامر الـ42 */
    'تراجع': 'Undo', 'إعادة': 'Redo', 'قص': 'Cut', 'نسخ': 'Copy', 'لصق': 'Paste', 'تكرار': 'Duplicate',
    'تحديد كل العناصر': 'Select all clips', 'حذف وسد الفراغ': 'Delete & close gap',
    'تقسيم عند المؤشر': 'Split at playhead', 'قص أول العنصر للمؤشر': 'Trim start to playhead',
    'قص آخر العنصر للمؤشر': 'Trim end to playhead', 'نص جديد عند المؤشر': 'New text at playhead',
    'خصائص العنصر المحدد': 'Selected clip properties', 'نسخ خصائص العنصر': 'Copy clip properties',
    'لصق الخصائص': 'Paste properties', 'علامة عند المؤشر': 'Marker at playhead',
    'فريز فريم عند المؤشر': 'Freeze frame at playhead', 'تجميع المحدد': 'Group selection', 'فك التجميع': 'Ungroup',
    'تشغيل / إيقاف': 'Play / pause', 'بداية المشروع': 'Go to start', 'نهاية المشروع': 'Go to end',
    'إطار للخلف': 'Previous frame', 'إطار للأمام': 'Next frame', 'ثانية للخلف': 'Back one second',
    'ثانية للأمام': 'Forward one second', 'حفظ المشروع': 'Save project', 'حفظ باسم': 'Save as',
    'فتح مشروع': 'Open project', 'مشروع جديد': 'New project', 'استيراد ملفات': 'Import files',
    'تصدير الفيديو': 'Export video', 'شاشة الاختصارات': 'Shortcuts screen',
    'سجل التعديلات (تراجع متعدد)': 'Edit history (multi-step undo)', 'تكبير التايم لاين': 'Zoom timeline in',
    'تصغير التايم لاين': 'Zoom timeline out', 'ملء التايم لاين': 'Fit timeline',
    'مسار فيديو جديد': 'New video track', 'مسار صوت جديد': 'New audio track', 'مساحات الأمان': 'Safe areas',
    /* أسماء أدوات تانية */
    'توليد صورة (أداة التوليد)': 'Generate image (generator tool)', 'حركة الصور': 'Image motion',
    'الإعدادات': 'Settings', 'التسجيل': 'Recording', 'كابشن': 'Captions', 'مراقبة الذاكرة': 'Memory monitor',
    'الراوي': 'Narrator', 'لوحة الموديولات': 'Modules panel',
    'مفيش أمر بالاسم ده': 'No command with that name',
    'تشغيل وتنقّل': 'Playback & navigation', 'مسافة': 'Space'
  };
  function T(s) { return (isEn() && EN[s]) ? EN[s] : s; }
  /* وصف خطوة بالعربي في السجل → إنجليزي في الوضع الإنجليزي */
  function labEN(s) {
    if (!isEn() || !s) return s;
    var out = String(s);
    if (EN[out]) return EN[out];
    out = out.replace(/إضافة /g, 'Add ').replace(/حذف /g, 'Delete ');
    out = out.replace(/تحريك (\d+) عناصر/g, 'Move $1 clips').replace(/خصائص (\d+) عناصر/g, 'Properties of $1 clips');
    out = out.replace(/فيديو/g, 'video').replace(/صوت/g, 'audio').replace(/نص/g, 'text')
             .replace(/عنصر/g, 'element').replace(/خلفية/g, 'background').replace(/مؤثر/g, 'effect').replace(/مشهد/g, 'scene');
    out = out.replace(/عناصر/g, 'elements').replace(/و/g, ' & ');
    return out;
  }
  /* ترجمة عُقد النص جوه لوحاتنا بالقاموس المحلي */
  function localizeTree(root) {
    if (!root || !isEn()) return root;
    try {
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
      while ((n = w.nextNode())) list.push(n);
      list.forEach(function (t) {
        var k = String(t.nodeValue || '').trim();
        if (k && EN[k] && k.length > 1) t.nodeValue = String(t.nodeValue).replace(k, EN[k]);
      });
      root.querySelectorAll('[title]').forEach(function (e) {
        var k = e.getAttribute('title');
        if (k && EN[k]) e.setAttribute('title', EN[k]);
      });
      root.querySelectorAll('[placeholder]').forEach(function (e) {
        var k = e.getAttribute('placeholder');
        if (k && EN[k]) e.setAttribute('placeholder', EN[k]);
      });
    } catch (e) {}
    return root;
  }
  function watchTree(ov) {
    if (!ov || !isEn()) return;
    try {
      var mo = new MutationObserver(function (recs) {
        if (mo._b) return; mo._b = 1;
        recs.forEach(function (r) {
          Array.prototype.forEach.call(r.addedNodes || [], function (n) {
            if (n.nodeType === 1) localizeTree(n);
            else if (n.nodeType === 3 && n.parentNode) localizeTree(n.parentNode);
          });
        });
        mo._b = 0;
      });
      mo.observe(ov, { childList: true, subtree: true });
    } catch (e) {}
  }
  function paintLang() {
    var b = document.getElementById('gmHistBtn');
    if (!b) return;
    var ar = !isEn();
    var txt = ar ? 'السجل' : 'History';
    var tip = ar ? 'السجل والنسخ (Ctrl+H)' : 'History & versions (Ctrl+H)';
    if (b.textContent !== txt) b.textContent = txt;
    if (b.title !== tip) b.title = tip;
    b.setAttribute('data-i18n-skip', '1');
    b.setAttribute('aria-label', txt);
    b.setAttribute('data-tip', txt);
  }

  /* ================= 10) ربط التطبيق ================= */
  function hookApp() {
    /* snap() القديمة: بقت بتنوّر «فيه تعديل» بس — التراجع عندنا */
    try {
      window.snap = function () { try { var s = ST(); s.dirty = true; } catch (e) {} return; };
    } catch (e) {}
    try { window.undo = function () { return HIST.undo(); }; } catch (e) {}
    try { window.redoStep = function () { return HIST.redo(); }; } catch (e) {}

    var u = document.getElementById('bUndo'), r = document.getElementById('bRedo');
    if (u && !u.__gm) {
      u.__gm = 1;
      u.onclick = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } HIST.undo(); };
      u.oncontextmenu = function (e) { e.preventDefault(); openPanel('history'); };
    }
    if (r && !r.__gm) {
      r.__gm = 1;
      r.onclick = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } HIST.redo(); };
      r.oncontextmenu = function (e) { e.preventDefault(); openPanel('history'); };
    }

    /* «اختصارات» في شريط التايم لاين → الشاشة الكاملة */
    var kb = document.getElementById('bKeys');
    if (kb && !kb.__gm) {
      kb.__gm = 1;
      kb.onclick = function (e) { if (e) { e.preventDefault(); e.stopPropagation(); } KEYS.open(); };
      kb.title = 'الاختصارات (F1)';
    }
    /* «السجل» جنبه */
    var bar = document.getElementById('tlbar');
    if (bar && !document.getElementById('gmHistBtn')) {
      var b = document.createElement('button');
      b.id = 'gmHistBtn'; b.setAttribute('data-i18n-skip', '1');
      b.textContent = 'السجل'; b.title = 'السجل والنسخ (Ctrl+H)';
      b.onclick = function (e) { if (e) { e.stopPropagation(); } openPanel('versions'); };
      if (kb && kb.parentNode === bar) bar.insertBefore(b, kb.nextSibling); else bar.appendChild(b);
    }
    HIST.paintBtns();
    try { paintLang(); } catch (e) {}
  }

  function hookOnce() {
    /* المشاريع: سجل جديد عند فتح/إنشاء مشروع */
    try {
      var p = window.PS;
      if (p && !p.__gmHooks) {
        p.__gmHooks = 1;
        if (p.openRec) {
          var _o = p.openRec;
          p.openRec = function () { var a = arguments; return _o.apply(this, a).then(function (x) { setTimeout(function () { HIST.reset(); }, 600); return x; }); };
        }
        if (p.newProject) {
          var _n = p.newProject;
          p.newProject = function () { var a = arguments; return _n.apply(this, a).then(function (x) { setTimeout(function () { HIST.reset(); }, 350); return x; }); };
        }
      }
    } catch (e) {}

    /* محرر الاختصارات القديم (جوه b6): بنوقف هاندلره عشان مفيش تنفيذ مزدوج */
    try {
      var old = window.KEYS;
      if (old && old !== KEYS && old.list && !old.__gmOff) {
        old.__gmOff = 1;
        var mig = lsGet('goby.keys', {}) || {};
        var moved = 0;
        Object.keys(mig).forEach(function (id) { if (byId[id] && !custom[id]) { custom[id] = [mig[id]]; moved++; } });
        if (moved) saveKeys();
        var _t = window.toast;
        window.toast = function () {};
        try { if (old.reset) old.reset(); } catch (e) {}
        window.toast = _t;
        old.list.forEach(function (k) { k.own = false; });
      }
    } catch (e) {}
    try { window.KEYS = KEYS; } catch (e) {}
  }

  function poll() {
    try {
      if (document.hidden) return;
      if (window.__GM_URG && window.__GM_URG()) return;   /* HIST.commit بتعمل layout — مش وقت الدوسة */
      hookApp();
      if (pd) return;
      if (window.TLDRAG) return;   /* نص سحب: السحب بيسجّل خطوته عند الإفلات */
      if (live.ov) return;
      if (isEdit()) return;
      HIST.commit(true);
    } catch (e) {}
  }

  function boot() {
    hookOnce();
    hookApp();
    window.addEventListener('keydown', onKey, true);
    try {
      if (window.I18N && I18N.on) I18N.on(function () {
        try { paintLang(); } catch (e) {}
        try {
          if (live.ov) {
            var kind = live.kind, tab = live.tab;
            closeWin();
            if (kind === 'keys') KEYS.open();
            else openPanel(tab || 'versions');
          }
        } catch (e) {}
      });
    } catch (e) {}
    bindSettle();
    setInterval(poll, 1500);
    setInterval(function () { try { VER.tick(); } catch (e) {} }, 8000);
    /* الهوكس بتتعاد بعد ما باقي الموديولات تخلص (بعضها بيستبدل الأزرار) */
    [300, 900, 1800, 3200, 5000].forEach(function (ms) { setTimeout(function () { hookOnce(); hookApp(); }, ms); });
    setTimeout(function () { if (HIST.info().count <= 1) HIST.reset(); VER.paintBadge(); }, 3000);
    addEventListener('beforeunload', function () { try { VER.save('auto', 'آخر لحظة'); } catch (e) {} });
    try { VER.paintBadge(); } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* ================= 11) الواجهة البرمجية للاختبار ================= */
  window.GMKEYS = {
    keys: KEYS, hist: HIST, versions: VER, open: openPanel, close: closeWin,
    commit: function (a, l) { return HIST.commit(a, l); }, undo: function () { return HIST.undo(); },
    redo: function () { return HIST.redo(); }, comboOf: comboOf, pretty: pretty, commands: CMD,
    state: function () { return HIST.info(); }
  };
})();
