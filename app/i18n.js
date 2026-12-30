/*!
 * I18N — the single translation source for Goby mon.
 * Every visible string lives in DICT below. Components never hard-code text:
 * they call I18N.t('key') (or receive strings from it) and re-render on change.
 * The chosen language is remembered in localStorage and drives <html lang/dir>.
 */
(function (g) {
  'use strict';

  /* key: [arabic, english] */
  var DICT = {
    'app.name': ['Goby mon', 'Goby mon'],
    'app.saved': ['محفوظ', 'Saved'],
    'app.unsaved': ['مش محفوظ', 'Unsaved'],
    'app.record': ['تسجيل', 'Record'],
    'app.share': ['مشاركة', 'Share'],
    'app.export': ['تصدير', 'Export'],
    'app.undo': ['تراجع', 'Undo'],
    'app.redo': ['إعادة', 'Redo'],
    'app.snapOn': ['المغناطيس شغال', 'Snapping on'],
    'app.delete': ['حذف', 'Delete'],
    'app.settings': ['إعدادات', 'Settings'],
    'app.language': ['اللغة', 'Language'],
    'app.zoom': ['التكبير', 'Zoom'],
    'app.menu': ['القائمة', 'Menu'],
    'share.local': ['تصدير ملف على الجهاز', 'Export a local file'],
    'share.youtube': ['نشر على يوتيوب', 'Publish to YouTube'],
    'share.drive': ['حفظ على Google Drive', 'Save to Google Drive'],
    'share.hint': ['بيتصدّر من نفس محرك التصدير', 'Uses the editor export engine'],
    'share.nashrMissing': ['مسار النشر (nashr) مش موجود في الريبو ده', 'The publish path (nashr) is not in this repo'],
    'app.minimize': ['تصغير', 'Minimize'],
    'app.maximize': ['تكبير', 'Maximize'],
    'app.close': ['إغلاق', 'Close'],

    'tool.media': ['المكتبة', 'Media'],
    'tool.anno': ['تعليقات', 'Annotations'],
    'tool.trans': ['انتقالات', 'Transitions'],
    'tool.behav': ['سلوك', 'Behaviors'],
    'tool.anim': ['حركة', 'Animations'],
    'tool.cursor': ['مؤثر المؤشر', 'Cursor Effects'],
    'tool.fx': ['مؤثرات بصرية', 'Visual Effects'],
    'tool.more': ['المزيد', 'More'],
    'tool.rec': ['تسجيل', 'Recorder'],
    'rec.screen': ['الشاشة', 'Screen'],
    'rec.cam': ['الكاميرا', 'Camera'],
    'rec.both': ['الشاشة + الكاميرا', 'Screen + Camera'],
    'rec.mic': ['الميكروفون', 'Microphone'],
    'rec.sys': ['صوت الجهاز', 'System audio'],
    'rec.countdown': ['عد تنازلي', 'Countdown'],
    'rec.off': ['من غير', 'Off'],
    'rec.start': ['ابدأ التسجيل', 'Start recording'],
    'rec.stop': ['إيقاف', 'Stop'],
    'rec.ready': ['جاهز للتسجيل. اختار المصدر الأول.', 'Ready. Pick a source first.'],
    'rec.recording': ['بيسجل…', 'Recording…'],
    'rec.denied': ['المتصفح رفض إذن التسجيل. جرّب تفتح التطبيق على الجهاز.', 'The browser refused capture permission.'],
    'rec.saved': ['التسجيل اتضاف للمكتبة وعلى المسار 1', 'Recording added to the bin and track 1'],
    'cur.click': ['نقر', 'Click'],
    'cur.highlight': ['سبوت لايت', 'Spotlight'],
    'cur.smooth': ['تنعيم الحركة', 'Smooth motion'],
    'cur.applied': ['مؤثر المؤشر اتطبق على الكليب المحدد', 'Cursor effect applied to the selected clip'],
    'cur.needSel': ['اختار كليب الأول', 'Select a clip first'],

    'panel.all': ['الكل', 'All'],
    'panel.fav': ['المفضلة', 'Favorites'],
    'panel.search': ['بحث…', 'Search…'],
    'panel.close': ['إغلاق اللوحة', 'Close panel'],

    'preview.title': ['المعاينة', 'Preview'],
    'preview.props': ['خصائص', 'Properties'],
    'preview.play': ['تشغيل', 'Play'],
    'preview.pause': ['إيقاف', 'Pause'],
    'preview.start': ['للبداية', 'Go to start'],
    'preview.rew': ['ارجاع', 'Rewind'],
    'preview.fwd': ['تقديم', 'Forward'],
    'preview.next': ['للنهاية', 'Go to end'],

    'insp.properties': ['خصائص', 'Properties'],
    'insp.effects': ['مؤثرات', 'Effects'],
    'insp.audio': ['صوت', 'Audio'],
    'insp.none': ['مفيش عنصر محدد', 'Nothing selected'],
    'insp.noneHint': ['اختار عنصر من التايم لاين عشان تشوف خصائصه هنا.',
      'Select a clip on the timeline to see its controls here.'],
    'insp.project': ['المشروع', 'Project'],
    'insp.canvas': ['الكادر', 'Canvas'],
    'insp.rate': ['المعدل', 'Frame rate'],
    'insp.duration': ['المدة', 'Duration'],
    'insp.scale': ['الحجم', 'Scale'],
    'insp.opacity': ['الشفافية', 'Opacity'],
    'insp.rotation': ['الدوران', 'Rotation'],
    'insp.position': ['الموضع', 'Position'],
    'insp.size': ['الأبعاد', 'Size'],
    'insp.width': ['العرض', 'Width'],
    'insp.height': ['الارتفاع', 'Height'],
    'insp.timing': ['التوقيت', 'Timing'],
    'insp.start': ['البداية', 'Start'],
    'insp.lock': ['قفل', 'Lock'],

    'tl.tracks': ['المسارات', 'Tracks'],
    'tl.addTrack': ['مسار', 'Track'],
    'tl.addVideo': ['مسار فيديو', 'Video track'],
    'tl.addAudio': ['مسار صوت', 'Audio track'],
    'tl.addText': ['مسار نصوص', 'Text track'],
    'tl.split': ['قص', 'Split'],
    'tl.splitTip': ['قص عند المؤشر (S)', 'Split at playhead (S)'],
    'tl.snap': ['مغناطيس', 'Snap'],
    'tl.snapTip': ['الالتصاق بحواف العناصر والمؤشر والعلامات', 'Snap to clip edges, playhead and markers'],
    'tl.fit': ['ملء العرض', 'Fit'],
    'tl.zoomIn': ['تكبير', 'Zoom in'],
    'tl.zoomOut': ['تصغير', 'Zoom out'],
    'tl.clips': ['{n} عنصر', '{n} clips'],
    'tl.empty': ['اسحب وسائط أو اضغط + مسار لتبدأ', 'Drop media here, or press + Track to start'],
    'tl.trackName': ['مسار {n}', 'Track {n}'],
    'tl.eyeShow': ['إظهار المسار', 'Show track'],
    'tl.eyeHide': ['إخفاء المسار', 'Hide track'],
    'tl.lockOn': ['قفل المسار', 'Lock track'],
    'tl.lockOff': ['فتح القفل', 'Unlock track'],
    'tl.mute': ['كتم', 'Mute'],
    'tl.solo': ['عزل', 'Solo'],
    'tl.resize': ['اسحب لتغيير ارتفاع المسار', 'Drag to resize the track'],

    'demo.project': ['قهوة في حارة بالليل', 'Coffee in a Night Alley']
  };

  var lang = 'ar';
  try { lang = localStorage.getItem('goby.lang') || 'ar'; } catch (e) {}
  if (lang !== 'ar' && lang !== 'en') lang = 'ar';
  var listeners = [];

  function t(key, vars) {
    var e = DICT[key];
    var s = e ? e[lang === 'ar' ? 0 : 1] : key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  /* demo/content rows may carry their own [ar,en] pair */
  function pick(pair) {
    if (pair == null) return '';
    if (typeof pair === 'string') return pair;
    return pair[lang === 'ar' ? 0 : 1] != null ? pair[lang === 'ar' ? 0 : 1] : pair[0];
  }
  function applyDir() {
    var r = document.documentElement;
    r.lang = lang;
    r.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
  /* Latin digits in both languages (the Egyptian norm), one place to change it */
  var NU = { ar: 'ar-EG-u-nu-latn', en: 'en-US' };
  function num(v, opts) {
    try { return new Intl.NumberFormat(NU[lang], opts || {}).format(v); }
    catch (e) { return String(v); }
  }
  function date(d, opts) {
    try { return new Intl.DateTimeFormat(NU[lang], opts || { year: 'numeric', month: 'long', day: 'numeric' }).format(d); }
    catch (e) { return String(d); }
  }
  function tc(sec) {
    sec = Math.max(0, +sec || 0);
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = Math.floor(sec) % 60;
    var cs = Math.floor((sec - Math.floor(sec)) * 100);
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
  }
  function setLang(l) {
    if (l !== 'ar' && l !== 'en') return;
    if (l === lang) return;
    lang = l;
    try { localStorage.setItem('goby.lang', l); } catch (e) {}
    applyDir();
    try { localize(document.body); } catch (e) {}
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](lang); } catch (e) {} }
  }
  function on(fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }


  /* ---------- DOM localisation ----------
     كل نص في القاموس ليه نسخة عربي ونسخة إنجليزي. بدل ما نلف على آلاف مواضع الكتابة،
     بنترجم شجرة الـDOM نفسها: أي عقدة نص قيمتها بالظبط = مدخل في القاموس بتتبدل.
     مراقب DOM بيعيد الترجمة على أي عنصر جديد (اللوحات بتبني نفسها وقت التشغيل). */
  var A2E = {}, E2A = {};
  function buildMaps() {
    A2E = {}; E2A = {};
    for (var k in DICT) { var a = DICT[k][0], e = DICT[k][1]; if (!a || !e || a === e) continue; if (!(a in A2E)) A2E[a] = e; if (!(e in E2A)) E2A[e] = a; }
  }
  buildMaps();
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, OPTION: 1, CODE: 1, PRE: 1 };
  var _localizing = false;
  function swapText(txt) {
    var lead = txt.match(/^\s*/)[0], trail = txt.match(/\s*$/)[0];
    var core = txt.trim();
    if (!core) return null;
    var out = lang === 'en' ? A2E[core] : E2A[core];
    if (out == null) return null;
    return lead + out + trail;
  }
  function localize(root) {
    if (_localizing) return;
    _localizing = true;
    try {
      root = root || document.body;
      if (!root) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var n, todo = [];
      while ((n = walker.nextNode())) {
        var p = n.parentNode;
        if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-i18n-skip],[contenteditable="true"]'))) continue;
        var v = swapText(n.nodeValue);
        if (v != null && v !== n.nodeValue) todo.push([n, v]);
      }
      for (var i = 0; i < todo.length; i++) todo[i][0].nodeValue = todo[i][1];
      var els = root.querySelectorAll ? root.querySelectorAll('[title],[placeholder],[aria-label]') : [];
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        ['title', 'placeholder', 'aria-label'].forEach(function (at) {
          var cur = el.getAttribute(at); if (!cur) return;
          var v2 = swapText(cur); if (v2 != null && v2 !== cur) el.setAttribute(at, v2);
        });
      }
    } finally { _localizing = false; }
  }
  var _mo = null;
  function autoLocalize() {
    if (_mo || typeof MutationObserver === 'undefined') return;
    _mo = new MutationObserver(function (recs) {
      if (_localizing) return;
      for (var i = 0; i < recs.length; i++) {
        var r = recs[i];
        if (r.type === 'childList') { for (var j = 0; j < r.addedNodes.length; j++) { var a = r.addedNodes[j]; if (a.nodeType === 1 || a.nodeType === 3) localize(a.nodeType === 3 ? a.parentNode : a); } }
      }
    });
    _mo.observe(document.body, { childList: true, subtree: true });
  }
  function addWords(pairs) {
    for (var i = 0; i < pairs.length; i++) { var a = pairs[i][0], e = pairs[i][1]; if (!a || !e || a === e) continue; if (!(a in A2E)) A2E[a] = e; if (!(e in E2A)) E2A[e] = a; }
  }

  applyDir();
  g.I18N = {
    t: t, pick: pick, setLang: setLang, on: on, localize: localize, autoLocalize: autoLocalize, addWords: addWords, num: num, date: date, tc: tc, applyDir: applyDir,
    get lang() { return lang; },
    get dir() { return lang === 'ar' ? 'rtl' : 'ltr'; },
    dict: DICT
  };
})(window);
