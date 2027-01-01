/* gm-text-panel.js — لوحة النص الكاملة (كمتازيا) لكليب النص في goby mon
   =====================================================================
   المشكلة اللي بتحلها: كليب النص كان بيورّث كل أقسام لوحة الخصائص (مستوى الصوت،
   الماسك، HSL، الكاميرا 3D…) فإعدادات النص نفسها كانت غرقانة في النص، ومفيش
   مكان واحد تعدّل منه النص: كتابة، خط، حجم، لون، حدود، ظل، محاذاة، مؤثرات،
   حركة، وإيقاف الحركة.

   اللي بتعمله:
   ١) لوحة «النص» بتفتح لوحدها لما تختار كليب نص — من التايم لاين أو من المعاينة.
   ٢) أربع خانات: النص · المظهر · المؤثرات · الحركة. كلها بتعدّل الكليب المحدد
      مباشرة، والتغيير بيظهر على المعاينة في نفس اللحظة (وقابل للتراجع).
   ٣) تعديل النص من المعاينة نفسها: دبل كليك على النص في الكادر بيفتح كتابة فوق
      النص بنفس الخط والحجم واللون والمحاذاة، وEnter يثبّت وEsc يلغي.
   ٤) الحجم بزرارين − / +، والخط من قائمة الخطوط المدمجة.
   ٥) الحركة: دخول/أثناء/خروج + حركة مستمرة، وزرار «إيقاف الحركة» بيوقف كل حركة
      على العنصر من الإعدادات، و«تشغيل الحركة» بيرجّعها زي ما كانت.
   ٦) النص ما بيتقطعش ولا يخرج من الكادر، واللوحة عمود واحد بمقاسات ثابتة فمفيش
      تداخل.

   اللوحة بتتحط فوق مساحة لوحة الخصائص نفسها (نفس المستطيل بالظبط) كطبقة مستقلة:
   لوحة الخصائص الأصلية بتتبني وتتهدّ من التطبيق كل ما تتغيّر حاجة، فأي حاجة
   نحطها جواها بتتمسح وبتولّد حلقة إعادة بناء. الطبقة المستقلة بتفضل ثابتة
   وبتتحرك مع مستطيل اللوحة نفسه.

   الملف ملحق مستقل: مش بيعدّل أي ملف تاني، وكل حاجة بتتوصّل بالدوال العامة
   اللي التطبيق بيستخدمها أصلًا (S, sel, req, insp, snap, TANIM, MO_FAM…).
*/
(function () {
  'use strict';
  if (window.GTP && window.GTP.__v) return;

  /* ---------------- أدوات صغيرة ---------------- */
  var $ = function (s, r) { try { return (r || document).querySelector(s); } catch (e) { return null; } };
  var $$ = function (s, r) { try { return Array.prototype.slice.call((r || document).querySelectorAll(s)); } catch (e) { return []; } };
  function st() { return (typeof S !== 'undefined') ? S : window.S; }
  function cur() { try { return (typeof sel === 'function') ? sel() : null; } catch (e) { return null; } }
  function isText(c) { return !!(c && c.type === 'text'); }
  function P(c) { if (!c.p) c.p = {}; return c.p; }
  function n(v, d) { v = +v; return isFinite(v) ? v : d; }
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function T(m) { try { toast(m); } catch (e) { } }
  function REQ() { try { if (typeof _rSig !== 'undefined') _rSig = ''; } catch (e) { } try { req(); } catch (e) { } }
  function SNAP() { try { snap(); } catch (e) { } }
  /* السحب على التايم لاين بيسجّل خطوة واحدة عند الإفلات. لو اللوحة سجّلت لقطة في
     نص السحب (watch بيسجّل نقطة بداية لما التحديد يتغير) الدوسة الواحدة تبقى خطوتين
     وتراجع واحد ما يرجّعش المكان. فبنأجّل التسجيل لحد ما السحب يخلص. */
  /* الدوسة الواحدة = خطوة واحدة: طول ما الإيد على الشاشة (pointerdown) أو فيه سحب
     شغال، أي لقطة بناخدها بتبقى في نص الدوسة. فبنأجّل التسجيل لحد ما الدوسة تخلص،
     والسحب نفسه بيسجّل خطوته عند الإفلات. */
  var _pdDown = false;
  try {
    document.addEventListener('pointerdown', function () { _pdDown = true; }, true);
    document.addEventListener('pointerup', function () { _pdDown = false; }, true);
    document.addEventListener('pointercancel', function () { _pdDown = false; }, true);
  } catch (e) { }
  function COMMIT() {
    if (_pdDown || window.TLDRAG) { COMMIT_SOON(400); return; }
    try { histCommit(); } catch (e) { }
  }
  /* تعديل النص بالكتابة مش بيسجّل خطوة تراجع لوحده: gm-keys بتتجاهل أحداث
     input/change الجاية من حقول الكتابة (عشان ما تعملش خطوة لكل حرف). فبنعمل
     سكتة قصيرة بعد آخر حرف ونسجّل خطوة واحدة للتعديل كله. */
  var _commitT = null;
  function COMMIT_SOON(ms) {
    clearTimeout(_commitT);
    _commitT = setTimeout(function () { _commitT = null; COMMIT(); }, ms || 700);
  }
  function COMMIT_FLUSH() { if (_commitT) { clearTimeout(_commitT); _commitT = null; COMMIT(); } }
  function BTL() { try { buildTL(); } catch (e) { } }
  /* اسم الكليب على التايم لاين بيتحدّث وإنت بتكتب (مش بعد ما تسيب الخانة) */
  var _btlT = null;
  function BTL_SOON() { clearTimeout(_btlT); _btlT = setTimeout(function () { _btlT = null; BTL(); }, 160); }
  function fontStackOf(name) { try { return (typeof fontStack === 'function') ? fontStack(name || 'Cairo Black') : '"' + (name || 'Cairo') + '",Cairo,Arial,sans-serif'; } catch (e) { return '"' + (name || 'Cairo') + '",Cairo,Arial,sans-serif'; } }
  function tanimKeys() { var o = []; try { for (var k in TANIM) { if (k === 'none') continue; o.push([k, TANIM[k][0] || k]); } } catch (e) { } return o; }
  function mvKeys() { var o = []; try { for (var k in TMOVEN) o.push([k, TMOVEN[k]]); } catch (e) { } return o; }
  function hex6(v, d) {
    var m = /^#?([0-9a-f]{6})/i.exec(String(v || ''));
    return m ? '#' + m[1].toLowerCase() : d;
  }

  /* ---------------- CSS ---------------- */
  var css = document.createElement('style');
  css.id = 'gtpCss';
  css.textContent = [
    '#gtpWrap{position:fixed;z-index:60;display:flex;flex-direction:column;background:linear-gradient(180deg,#191c27,#151822);border:1px solid var(--ln);border-radius:12px;box-shadow:0 18px 46px #000a;overflow:hidden;direction:rtl;box-sizing:border-box}',
    '#gtpWrap[hidden]{display:none!important}',
    '#gtpWrap *{box-sizing:border-box}',
    '#gtpHead{display:flex;align-items:center;gap:6px;padding:6px 8px;border-bottom:1px solid var(--ln);flex:0 0 auto;background:#1c1f2a}',
    '#gtpHead b{font-size:12.5px;font-weight:800;color:var(--tx)}',
    '#gtpHead .sub{font-size:10px;color:var(--mu);margin-inline-start:auto;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#gtpHead .x{width:22px;height:22px;flex:0 0 auto;border-radius:6px;border:1px solid var(--ln);background:#22242b;color:#cfd3da;font:700 12px/1 Cairo,sans-serif;cursor:pointer;padding:0}',
    '#gtpHead .x:hover{background:#b3261e;border-color:#b3261e;color:#fff}',
    '#gtpBody{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:clip;padding:6px 7px 16px;display:flex;flex-direction:column;gap:7px}',
    '#gtpBody *{font-family:inherit}',
    '.gtp-segs{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;flex:0 0 auto;position:sticky;top:-6px;z-index:6;background:#191c27;padding:3px 0 4px;margin:-6px 0 0}',
    '.gtp-segs button{font:700 10.5px/1.1 Cairo,system-ui,sans-serif;padding:6px 2px;border-radius:7px;border:1px solid var(--ln);background:#ffffff0d;color:#c3c7d0;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.gtp-segs button.on{background:var(--ac);border-color:var(--ac);color:#08130c}',
    '.gtp-card{background:linear-gradient(160deg,#20242f,#191c25);border:1px solid var(--ln);border-radius:10px;padding:7px 8px;display:flex;flex-direction:column;gap:5px}',
    '.gtp-lab{font-size:10.5px;color:var(--mu);display:flex;align-items:center;gap:5px;margin:1px 0 0}',
    '.gtp-lab b{color:#9fe8bf;font-weight:800;font-size:10.5px;background:#0b2a1c;border:1px solid #16a34a44;border-radius:5px;padding:0 5px}',
    '#gtpBody textarea,#gtpBody input[type=text],#gtpBody input[type=number],#gtpBody select{width:100%;background:#12151c;color:var(--tx);border:1px solid var(--ln);border-radius:7px;padding:5px 7px;font-size:12px;line-height:1.5}',
    '#gtpBody textarea{min-height:56px;resize:vertical;line-height:1.7}',
    '#gtpBody input[type=range]{width:100%;height:16px;margin:0;accent-color:var(--ac)}',
    '#gtpBody input[type=color]{width:100%;height:26px;padding:0;border:1px solid var(--ln);border-radius:6px;background:none;cursor:pointer}',
    '.gtp-r2{display:grid;grid-template-columns:1fr 1fr;gap:5px}',
    '.gtp-r3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}',
    '.gtp-b{font:700 11px/1.2 Cairo,system-ui,sans-serif;padding:6px 4px;border-radius:7px;border:1px solid var(--ln);background:#ffffff0d;color:#d5d9e2;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.gtp-b:hover{border-color:var(--ac)}',
    '.gtp-b.on{background:var(--ac);border-color:var(--ac);color:#08130c}',
    '.gtp-b.pri{background:linear-gradient(135deg,var(--ac),#1fae63);border-color:transparent;color:#08130c;font-weight:800}',
    '.gtp-b.warn{background:#3a1b1b;border-color:#a33;color:#ffd6d6}',
    '.gtp-size{display:grid;grid-template-columns:32px 1fr 32px;gap:4px;align-items:center}',
    '.gtp-size button{font:800 15px/1 Cairo,sans-serif;padding:5px 0;border-radius:7px;border:1px solid var(--ln);background:#ffffff0d;color:#d5d9e2;cursor:pointer}',
    '.gtp-size button:hover{border-color:var(--ac);color:#fff}',
    '.gtp-fbtn{display:flex;align-items:center;gap:6px;width:100%;padding:6px 8px;border-radius:8px;border:1px solid var(--ln);background:#12151c;color:var(--tx);cursor:pointer;text-align:start}',
    '.gtp-fbtn span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}',
    '.gtp-fbtn i{font-style:normal;color:var(--mu);font-size:10px}',
    '.gtp-chk{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--tx);cursor:pointer;margin:0}',
    '.gtp-chk input{width:auto;margin:0;accent-color:var(--ac)}',
    '.gtp-note{font-size:10px;color:var(--mu);line-height:1.65;margin:0}',
    '.gtp-sw{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}',
    '.gtp-sw button{height:22px;border-radius:5px;border:1px solid #ffffff26;cursor:pointer;padding:0}',
    '.gtp-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;max-height:186px;overflow-y:auto;padding:1px}',
    '.gtp-tiles button{font:700 10px/1.15 Cairo,sans-serif;padding:6px 2px;border-radius:6px;border:1px solid var(--ln);background:#ffffff0a;color:#cfd4dd;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.gtp-tiles button.on{background:var(--ac);border-color:var(--ac);color:#08130c}',
    '.gtp-mohead{display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:9px;border:1px solid var(--ln);background:#12151c}',
    '.gtp-mohead .stt{flex:1;font-size:11.5px;font-weight:800}',
    '.gtp-mohead .stt.on{color:#7fe0a0}',
    '.gtp-mohead .stt.off{color:#ffb4b4}',
    '.gtp-sep{height:1px;background:var(--ln);margin:2px 0}',
    '.gtp-sl{display:flex;align-items:center;gap:3px;min-width:0}',
    '.gtp-sl input[type=range]{flex:1 1 auto;min-width:40px;width:auto!important;max-width:none!important}',
    '.gtp-sl .nw-box{width:48px!important;flex:0 0 48px!important}',
    '.gtp-al3{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}',
    '.gtp-al3 button{height:26px;border-radius:6px;border:1px solid var(--ln);background:#ffffff0d;color:#cfd4dd;cursor:pointer;font:700 12px/1 Cairo,sans-serif;padding:0}',
    '.gtp-al3 button:hover{border-color:var(--ac);color:#fff}',
    '.gtp-al3 button.on{background:var(--ac);border-color:var(--ac);color:#08130c}',
    '#gtpGridOv{position:fixed;pointer-events:none;z-index:55;display:none}',
    '#gtpGridOv.on{display:block}',
    '#gtpGridOv i{position:absolute;background:#ffffff2e;box-shadow:0 0 2px #0008}',
    '#gtpGridOv i.v{top:0;bottom:0;width:1px}',
    '#gtpGridOv i.h{left:0;right:0;height:1px}',
    '#gtpGridOv i.c{background:#2fd47a88}',
    '#gtpSplit{flex:0 0 9px;display:flex;align-items:center;justify-content:center;cursor:ns-resize;background:#1c1f2a;border-top:1px solid var(--ln);touch-action:none;user-select:none}',
    '#gtpSplit i{width:46px;height:3px;border-radius:2px;background:#4a5162;display:block}',
    '#gtpSplit:hover i{background:var(--ac)}',
    '#gtpInline{position:fixed;z-index:9500;background:rgba(10,14,22,.55);border:2px solid var(--ac);border-radius:8px;padding:2px 6px;outline:none;overflow:hidden;direction:rtl;text-align:center;box-shadow:0 10px 30px #000a;caret-color:#fff}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------------- الحالة ---------------- */
  var TAB = 'txt';          // txt | look | fx | mo
  var ON = false;
  var lastId = null, lastObj = null;
  var closedFor = null;     // الكليب اللي المستخدم قفل اللوحة عليه
  var wrap = null, bodyEl = null;

  /* ---------------- الهيكل ---------------- */
  function buildWrap() {
    if (wrap && wrap.parentNode) return wrap;
    wrap = document.createElement('div');
    wrap.id = 'gtpWrap';
    wrap.innerHTML = '<div id="gtpHead"><b>لوحة النص</b><span class="sub" id="gtpSub"></span><button class="x" id="gtpProps" title="إظهار/إخفاء خصائص العنصر تحت اللوحة" style="width:auto;padding:0 7px;font-size:10.5px">خصائص</button><button class="x" id="gtpX" title="إغلاق لوحة النص">✕</button></div><div id="gtpBody"></div><div id="gtpSplit" title="اسحب لتغيير المساحة بين لوحة النص وخصائص العنصر"><i></i></div>';
    document.body.appendChild(wrap);
    bodyEl = $('#gtpBody', wrap);
    hookSplit();
    var pb = $('#gtpProps', wrap);
    if (pb) pb.onclick = function () { PROPS = !PROPS; try { localStorage.setItem('gm.tp.props', PROPS ? '1' : '0'); } catch (e) { } syncGeom(); };
    $('#gtpX', wrap).onclick = function () {
      var c = cur();
      if (isText(c)) closedFor = c.id;
      deactivate();
      T('قفلت لوحة النص — اختار كليب نص تاني أو دوس على النص في المعاينة');
    };
    return wrap;
  }

  /* نسبة اللوحة من ارتفاع العمود — بتتحفظ، والسحب بيغيّرها */
  var SPLIT_KEY = 'gm.tp.split';
  var SPLIT = (function () { var v = parseFloat(localStorage.getItem(SPLIT_KEY)); return (v > .2 && v < .9) ? v : .58; })();
  function saveSplit() { try { localStorage.setItem(SPLIT_KEY, String(SPLIT)); } catch (e) { } }
  /* على شاشة قصيرة العمود ما بيساعش الاتنين: الزرار بيدي اللوحة كل الارتفاع
     أو يرجّع الخصائص تحتها */
  var PROPS = (function () { try { return localStorage.getItem('gm.tp.props') !== '0'; } catch (e) { return true; } })();

  /* مستطيل العمود كامل — بنقيسه واللوحة الخصائص من غير التقييد اللي إحنا حاطينه،
     وإلا كل قياس ياخد المقاس المقيّد ويصغّر نفسه كل مرة */
  function cellRect(insp) {
    var mh = insp.style.maxHeight, as = insp.style.alignSelf, hg = insp.style.height;
    insp.style.maxHeight = ''; insp.style.alignSelf = ''; insp.style.height = '';
    var r = insp.getBoundingClientRect();
    insp.style.maxHeight = mh; insp.style.alignSelf = as; insp.style.height = hg;
    return r;
  }

  function syncGeom() {
    if (!ON || !wrap) return;
    var insp = document.getElementById('insp');
    if (!insp) { wrap.hidden = true; return; }
    var cs = window.getComputedStyle(insp);
    if (cs.display === 'none' || cs.visibility === 'hidden') { wrap.hidden = true; return; }
    var r = cellRect(insp);
    if (r.width < 40 || r.height < 40) { wrap.hidden = true; return; }
    wrap.hidden = false;
    /* اللوحة فوق، وخصائص العنصر تحت في نفس العمود: التايم لاين والخصائص الاتنين
       متاحين والنص محدد — مفيش حاجة مغطّية حاجة */
    var H = Math.round(r.height), MIN = 96;
    var pb2 = $('#gtpProps', wrap);
    if (pb2) { pb2.classList.toggle('on', PROPS); pb2.textContent = PROPS ? 'خصائص' : 'إظهار الخصائص'; }
    if (!PROPS) {
      wrap.hidden = false;
      stl.left = Math.round(r.left) + 'px';
      stl.top = Math.round(r.top) + 'px';
      stl.width = Math.round(r.width) + 'px';
      stl.height = Math.round(r.height) + 'px';
      insp.style.maxHeight = '0px'; insp.style.height = '0px'; insp.style.alignSelf = 'end';
      try { $('#gtpSplit', wrap).style.display = 'none'; } catch (e) { }
      return;
    }
    try { $('#gtpSplit', wrap).style.display = ''; } catch (e) { }
    var top = Math.round(H * SPLIT);
    top = Math.max(MIN, Math.min(top, H - MIN - 10));
    var stl = wrap.style;
    stl.left = Math.round(r.left) + 'px';
    stl.top = Math.round(r.top) + 'px';
    stl.width = Math.round(r.width) + 'px';
    stl.height = top + 'px';
    insp.style.maxHeight = Math.max(MIN, H - top - 4) + 'px';
    insp.style.height = Math.max(MIN, H - top - 4) + 'px';
    insp.style.alignSelf = 'end';
  }

  /* سحب الشريط بين اللوحة والخصائص */
  function hookSplit() {
    var bar = $('#gtpSplit', wrap); if (!bar || bar.__d) return; bar.__d = 1;
    var dragging = false, startY = 0, startSplit = 0, cellH = 1;
    bar.addEventListener('pointerdown', function (e) {
      var insp = document.getElementById('insp'); if (!insp) return;
      dragging = true; startY = e.clientY; startSplit = SPLIT;
      cellH = Math.max(120, cellRect(insp).height);
      try { bar.setPointerCapture(e.pointerId); } catch (er) { }
      e.preventDefault(); e.stopPropagation();
    });
    bar.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      SPLIT = Math.max(.22, Math.min(.85, startSplit + (e.clientY - startY) / cellH));
      syncGeom();
    });
    var end = function () { if (!dragging) return; dragging = false; saveSplit(); syncGeom(); };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
    bar.addEventListener('dblclick', function () { SPLIT = .58; saveSplit(); syncGeom(); });
  }

  /* ---------------- التفعيل ---------------- */
  function activate(force) {
    var c = cur();
    if (!isText(c)) { deactivate(); return; }
    buildWrap();
    if (!ON) { ON = true; wrap.hidden = false; }
    syncGeom();
    /* التراجع/الإعادة بيبدّلوا كائنات الكليبات بنفس الـid. الاعتماد على الـid لوحده
       كان بيخلّي اللوحة شغالة على كائن قديم، فأي كتابة بعد التراجع تضيع في صمت. */
    if (force || lastId !== c.id || lastObj !== c || !bodyEl.dataset.built) { lastId = c.id; lastObj = c; render(c); }
    var sub = $('#gtpSub', wrap);
    if (sub) { sub.textContent = (c.text || '').slice(0, 30) || 'بدون نص'; sub.title = c.text || ''; }
  }
  function deactivate() {
    ON = false; lastId = null; lastObj = null;
    if (wrap) wrap.hidden = true;
    try {
      var insp = document.getElementById('insp');
      if (insp) { insp.style.maxHeight = ''; insp.style.height = ''; insp.style.alignSelf = ''; }
    } catch (e) { }
  }

  /* ---------------- بناء اللوحة ---------------- */
  function render(c) {
    if (!bodyEl) return;
    var p = P(c);
    var sc = bodyEl.scrollTop || 0;
    var size = Math.round(n(p.size, 90));
    var fontName = p.font || 'Cairo Black';
    var famIn = (c.mo && c.mo['in'] && c.mo['in'].type) || 'none';
    var famDur = (c.mo && c.mo.during && c.mo.during.type) || 'none';
    var famOut = (c.mo && c.mo.out && c.mo.out.type) || 'none';
    var h = [];

    h.push('<div class="gtp-segs">' +
      '<button data-gtp-tab="txt" class="' + (TAB === 'txt' ? 'on' : '') + '">النص</button>' +
      '<button data-gtp-tab="look" class="' + (TAB === 'look' ? 'on' : '') + '">المظهر</button>' +
      '<button data-gtp-tab="fx" class="' + (TAB === 'fx' ? 'on' : '') + '">المؤثرات</button>' +
      '<button data-gtp-tab="mo" class="' + (TAB === 'mo' ? 'on' : '') + '">الحركة</button>' +
      '</div>');

    if (TAB === 'txt') {
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">النص <b id="gtpCount">' + (c.text || '').length + ' حرف</b></label>');
      h.push('<textarea id="gtpText" spellcheck="false">' + esc(c.text || '') + '</textarea>');
      h.push('<div class="gtp-r2"><button class="gtp-b pri" id="gtpInlineBtn">تعديل على المعاينة</button><button class="gtp-b' + (c.cap ? ' on' : '') + '" id="gtpCap">' + (c.cap ? 'كلمة بكلمة ✓' : 'كشف كلمة بكلمة') + '</button></div>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">الحجم <b id="gtpSizeV">' + size + 'px</b></label>');
      h.push('<div class="gtp-size"><button id="gtpSizeM" title="أصغر">−</button><input type="text" inputmode="numeric" id="gtpSize" value="' + size + '" style="text-align:center;font-weight:800"><button id="gtpSizeP" title="أكبر">+</button></div>');
      h.push('<label class="gtp-lab">الخط</label>');
      h.push('<button class="gtp-fbtn" id="gtpFontBtn" title="كل الخطوط المدمجة"><span style="font-family:' + esc(fontStackOf(fontName)) + '">' + esc(fontName) + '</span><i>كل الخطوط ▾</i></button>');
      h.push('<div class="gtp-r2"><select id="gtpWeight" data-p="weight">' + [['400', 'عادي'], ['500', 'وسط'], ['700', 'عريض'], ['800', 'أعرض'], ['900', 'أسمن']].map(function (o) { return '<option value="' + o[0] + '"' + (String(n(p.weight, 900)) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select><button class="gtp-b' + (p.it ? ' on' : '') + '" id="gtpIt">مائل</button></div>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">محاذاة النص جوه صندوقه</label>');
      h.push('<div class="gtp-r3"><button class="gtp-b' + ((p.al || 'c') === 'r' ? ' on' : '') + '" data-al="r">يمين</button><button class="gtp-b' + ((p.al || 'c') === 'c' ? ' on' : '') + '" data-al="c">وسط</button><button class="gtp-b' + ((p.al || 'c') === 'l' ? ' on' : '') + '" data-al="l">شمال</button></div>');
      h.push('<div class="gtp-sep"></div>');
      h.push('<label class="gtp-lab">محاذاة العنصر على الكادر</label>');
      h.push('<div class="gtp-al3">' + [
        ['↖', 'l', 't'], ['↑', 'c', 't'], ['↗', 'r', 't'],
        ['←', 'l', 'm'], ['●', 'c', 'm'], ['→', 'r', 'm'],
        ['↙', 'l', 'b'], ['↓', 'c', 'b'], ['↘', 'r', 'b']
      ].map(function (b) {
        var on = c.aln && c.aln.h === b[1] && c.aln.v === b[2];
        return '<button data-aln="' + b[1] + b[2] + '" class="' + (on ? 'on' : '') + '" title="' + b[0] + '">' + b[0] + '</button>';
      }).join('') + '</div>');
      h.push('<div class="gtp-r2"><button class="gtp-b' + (GRID ? ' on' : '') + '" id="gtpGridBtn">شبكة ٣×٣</button><button class="gtp-b' + (SNAPON ? ' on' : '') + '" id="gtpSnapBtn">سناب: ' + (SNAPON ? 'مفعّل' : 'مقفول') + '</button></div>');
      h.push('<p class="gtp-note">المحاذاة بتتحسب على الصندوق الظاهر بعد الدوران، وبتتظبط لوحدها لو مقاس الكادر اتغيّر.</p>');
      h.push(slider('gtpLh', 'ارتفاع السطر', 'lh', 1, 2.4, .02, n(p.lh, 1.3), 2));
      h.push(slider('gtpLs', 'تباعد الحروف', 'ls', -0.02, .5, .01, n(p.ls, 0), 2));
      h.push(slider('gtpCw', 'عرض العمود', 'cw', .3, 1, .01, n(p.cw, .86), 2));
      h.push('<div class="gtp-sep"></div>');
      h.push(slider('gtpX', 'أفقي', 'x', 0, 1, .005, n(p.x, .5), 2));
      h.push(slider('gtpY', 'رأسي', 'y', 0, 1, .005, n(p.y, .5), 2));
      h.push(slider('gtpRot', 'دوران', 'rot', -3.14, 3.14, .02, n(p.rot, 0), 2));
      h.push('</div>');
    }

    if (TAB === 'look') {
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">لون النص</label>');
      h.push('<input type="color" data-p="col" value="' + hex6(p.col, '#ffffff') + '">');
      h.push('<div class="gtp-sw">' + ['#ffffff', '#ffd166', '#ff6fa5', '#4ade80', '#38bdf8', '#c084fc'].map(function (x) { return '<button data-col="' + x + '" style="background:' + x + '"></button>'; }).join('') + '</div>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">الحد الخارجي <b id="gtpSwV">' + Math.round(n(p.sw, .12) * 100) + '%</b></label>');
      h.push('<input type="range" data-p="sw" min="0" max=".4" step=".01" value="' + n(p.sw, .12) + '">');
      h.push('<div class="gtp-r2"><div><label class="gtp-lab">لون الحد</label><input type="color" data-p="stroke" value="' + hex6(p.stroke, '#000000') + '"></div><div><label class="gtp-lab">حد تاني</label><input type="color" data-p="stroke2" value="' + hex6(p.stroke2, '#000000') + '"></div></div>');
      h.push('<label class="gtp-chk"><input type="checkbox" data-p="hollow"' + (p.hollow ? ' checked' : '') + '> نص مفرّغ (حد بس)</label>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">الظل</label>');
      h.push('<div class="gtp-r2"><div><label class="gtp-lab">اللون</label><input type="color" data-p="shc" value="' + hex6(p.shc, '#000000') + '"></div><div><label class="gtp-lab">البلور <b id="gtpShbV">' + Math.round(n(p.shb, .18) * 100) + '%</b></label><input type="range" data-p="shb" min="0" max=".6" step=".01" value="' + n(p.shb, .18) + '"></div></div>');
      h.push('<label class="gtp-lab">بُعد الظل <b id="gtpShyV">' + Math.round(n(p.shy, .06) * 100) + '%</b></label>');
      h.push('<input type="range" data-p="shy" min="0" max=".3" step=".01" value="' + n(p.shy, .06) + '">');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">خلفية النص (كبسولة)</label>');
      h.push('<input type="color" data-p="pill" value="' + hex6(p.pill, '#000000') + '">');
      h.push(slider('gtpPillA', 'شفافية الخلفية', 'pillA', 0, 1, .02, n(p.pillA, .7), 2));
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">توهج وإزاحة</label>');
      h.push('<div class="gtp-r2"><div><label class="gtp-lab">توهج</label><input type="color" data-p="glow" value="' + hex6(p.glow, '#00ffcc') + '"></div><div><label class="gtp-lab">إزاحة 3D</label><input type="color" data-p="ext" value="' + hex6(p.ext, '#1b2a6b') + '"></div></div>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">ستايلات جاهزة</label>');
      h.push('<div class="gtp-tiles" style="max-height:none">' + [
        ['أبيض بحد أسود', 'stWhite'], ['أصفر بظل', 'stYellow'], ['كبسولة سوداء', 'stPill'],
        ['نيون', 'stNeon'], ['ذهبي', 'stGold'], ['مفرّغ', 'stHollow'], ['سينمائي', 'stCinema'], ['نظيف', 'stClean']
      ].map(function (s) { return '<button data-style="' + s[1] + '">' + s[0] + '</button>'; }).join('') + '</div>');
      h.push('</div>');
    }

    if (TAB === 'fx') {
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">حركة دخول النص <b id="gtpAnimV">' + esc(animName(p.anim)) + '</b></label>');
      h.push('<div class="gtp-tiles">' + tanimKeys().map(function (k) { return '<button data-anim="' + k[0] + '" class="' + ((p.anim || 'none') === k[0] ? 'on' : '') + '">' + esc(k[1]) + '</button>'; }).join('') + '</div>');
      h.push('<div class="gtp-r2"><button class="gtp-b' + (!p.anim || p.anim === 'none' ? ' on' : '') + '" data-anim="none">بدون دخول</button><div><label class="gtp-lab">المدة <b id="gtpAnimDV">' + n(p.animD, .6).toFixed(2) + 'ث</b></label><input type="range" data-p="animD" min=".1" max="2" step=".05" value="' + n(p.animD, .6) + '"></div></div>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">حركة خروج النص</label>');
      h.push('<select data-p="animOut">' + '<option value="none"' + (!p.animOut || p.animOut === 'none' ? ' selected' : '') + '>بدون خروج</option>' + tanimKeys().map(function (k) { return '<option value="' + k[0] + '"' + (p.animOut === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select>');
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">مؤثرات على النص</label>');
      h.push('<label class="gtp-chk"><input type="checkbox" data-p="karaoke"' + (p.karaoke ? ' checked' : '') + '> كاريوكي (الكلمة تتلوّن بعد نطقها)</label>');
      h.push('<label class="gtp-chk"><input type="checkbox" data-p="roll"' + (p.roll ? ' checked' : '') + '> كريديت متحرك (النص يطلع لفوق)</label>');
      h.push('<div class="gtp-r2"><div><label class="gtp-lab">لون الكاريوكي</label><input type="color" data-p="kcol" value="' + hex6(p.kcol, '#ffd166') + '"></div><div><label class="gtp-lab">شكل الأرقام</label><select data-p="numStyle"><option value=""' + (!p.numStyle ? ' selected' : '') + '>زي ما هي</option><option value="ind"' + (p.numStyle === 'ind' ? ' selected' : '') + '>هندية ١٢٣</option><option value="lat"' + (p.numStyle === 'lat' ? ' selected' : '') + '>عربية 123</option></select></div></div>');
      h.push('</div>');
      h.push('<p class="gtp-note">كل مؤثر بيتطبق على الكليب المحدد على طول، وبيتحفظ مع المشروع.</p>');
    }

    if (TAB === 'mo') {
      var moOn = !(c.mo && c.mo.on === false);
      h.push('<div class="gtp-mohead"><span class="stt ' + (moOn ? 'on' : 'off') + '" id="gtpMoSt">الحركة ' + (moOn ? 'شغالة' : 'موقوفة') + '</span><button class="gtp-b ' + (moOn ? 'warn' : 'pri') + '" id="gtpMoTog">' + (moOn ? 'إيقاف الحركة' : 'تشغيل الحركة') + '</button></div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">الدخول</label>');
      h.push('<select data-mo="in.type">' + MO_FAM.in.map(function (o) { return '<option value="' + o[0] + '"' + (famIn === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
      if (famIn !== 'none') {
        h.push('<select data-mo="in.move">' + (MO_MOVES.in[famIn] || []).map(function (o) { return '<option value="' + o[0] + '"' + (((c.mo || {}).in || {}).move === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
        h.push(sliderMo('gtpInDur', 'المدة', 'in.dur', .1, 3, .05, n(((c.mo || {}).in || {}).dur, .6), 2));
      }
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">أثناء العرض</label>');
      h.push('<select data-mo="during.type">' + MO_FAM.during.map(function (o) { return '<option value="' + o[0] + '"' + (famDur === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
      if (famDur !== 'none') {
        h.push('<select data-mo="during.move">' + (MO_MOVES.during[famDur] || []).map(function (o) { return '<option value="' + o[0] + '"' + (((c.mo || {}).during || {}).move === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
        h.push(sliderMo('gtpDuTur', 'اللفة', 'during.turn', .5, 10, .1, n(((c.mo || {}).during || {}).turn, 3), 1));
        h.push(sliderMo('gtpDuZ', 'القوة', 'during.zoom', 1, 1.8, .01, n(((c.mo || {}).during || {}).zoom, 1.15), 2));
      }
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">الخروج</label>');
      h.push('<select data-mo="out.type">' + MO_FAM.out.map(function (o) { return '<option value="' + o[0] + '"' + (famOut === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
      if (famOut !== 'none') {
        h.push('<select data-mo="out.move">' + (MO_MOVES.out[famOut] || []).map(function (o) { return '<option value="' + o[0] + '"' + (((c.mo || {}).out || {}).move === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
        h.push(sliderMo('gtpOutDur', 'المدة', 'out.dur', .1, 3, .05, n(((c.mo || {}).out || {}).dur, .6), 2));
      }
      h.push('</div>');
      h.push('<div class="gtp-card">');
      h.push('<label class="gtp-lab">حركة مستمرة</label>');
      h.push('<select data-p="mv">' + mvKeys().map(function (o) { return '<option value="' + o[0] + '"' + ((p.mv || 'none') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>');
      h.push('</div>');
      if (c.bh && (c.bh['in'] || c.bh.out || c.bh.loop)) {
        h.push('<div class="gtp-card"><label class="gtp-lab">سلوكيات إضافية مطبّقة</label><p class="gtp-note">' + esc(bhTxt(c.bh)) + '</p><button class="gtp-b warn" id="gtpBhClear">امسح السلوكيات</button></div>');
      }
      h.push('<div class="gtp-r2"><button class="gtp-b" id="gtpPlayMo">معاينة الحركة</button><button class="gtp-b warn" id="gtpAllOff">إيقاف كل الحركة</button></div>');
      h.push('<p class="gtp-note">«إيقاف الحركة» بيوقف الدخول والخروج والحركة المستمرة والسلوكيات من غير ما تشيل الكليب من التايم لاين، و«تشغيل الحركة» بيرجّعها زي ما كانت.</p>');
    }

    bodyEl.innerHTML = h.join('');
    bodyEl.dataset.built = '1';
    bodyEl.scrollTop = sc;
    wire(c);
  }

  function slider(id, label, key, min, max, step, val, dec) {
    return '<label class="gtp-lab">' + label + ' <b id="' + id + 'V">' + (+val).toFixed(dec) + '</b></label>' +
      '<div class="gtp-sl"><input type="range" id="' + id + '" data-p="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>';
  }
  function sliderMo(id, label, key, min, max, step, val, dec) {
    return '<label class="gtp-lab">' + label + ' <b id="' + id + 'V">' + (+val).toFixed(dec) + '</b></label>' +
      '<div class="gtp-sl"><input type="range" id="' + id + '" data-mo="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"></div>';
  }
  function animName(k) { try { return (TANIM[k] && TANIM[k][0]) || 'بدون'; } catch (e) { return 'بدون'; } }
  function bhTxt(b) {
    var o = [];
    try { if (b['in'] && b['in'].id) o.push('دخول: ' + b['in'].id); } catch (e) { }
    try { if (b.out && b.out.id) o.push('خروج: ' + b.out.id); } catch (e) { }
    try { if (b.loop && b.loop.id) o.push('تكرار: ' + b.loop.id); } catch (e) { }
    return o.join(' · ') || '—';
  }

  /* ---------------- التوصيل ---------------- */
  function setPath(obj, path, val) {
    var q = path.split('.'), o = obj;
    for (var i = 0; i < q.length - 1; i++) { if (!o[q[i]] || typeof o[q[i]] !== 'object') o[q[i]] = {}; o = o[q[i]]; }
    o[q[q.length - 1]] = val;
  }
  function withAlpha(hex, a) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return hex;
    var al = Math.round(cl(n(a, 1), 0, 1) * 255).toString(16).padStart(2, '0');
    return '#' + m[1].toLowerCase() + al;
  }

  function wire(c) {
    var p = P(c);
    var b = bodyEl;

    $$('[data-gtp-tab]', b).forEach(function (x) {
      x.onclick = function () { TAB = x.dataset.gtpTab; render(cur() || c); };
    });

    var ta = $('#gtpText', b);
    if (ta) {
      ta.addEventListener('keydown', function (e) {
        if (!(e.ctrlKey || e.metaKey)) return;
        var k = (e.key || '').toLowerCase();
        if (k !== 'z' && k !== 'y') return;
        e.preventDefault(); e.stopPropagation();
        COMMIT_FLUSH();
        try {
          if (k === 'y' || e.shiftKey) redoStep(); else undo();
        } catch (err) { }
        setTimeout(function () { syncField(); }, 120);
      });
      ta.oninput = function () {
        c.text = ta.value; p.text = ta.value;
        var cnt = $('#gtpCount', b); if (cnt) cnt.textContent = ta.value.length + ' حرف';
        var sub = $('#gtpSub', wrap); if (sub) sub.textContent = (ta.value || '').slice(0, 30) || 'بدون نص';
        if (c.cap) { try { capFit(c); } catch (e) { } }
        REQ();
        BTL_SOON();
        COMMIT_SOON(700);
      };
      ta.onchange = function () { COMMIT_FLUSH(); BTL(); };
      ta.onblur = function () { COMMIT_FLUSH(); };
    }
    var inb = $('#gtpInlineBtn', b);
    if (inb) inb.onclick = function () { startInline(c); };
    var cap = $('#gtpCap', b);
    if (cap) cap.onclick = function () {
      SNAP();
      var on = !c.cap;
      try { if (typeof setCapOn === 'function') setCapOn(c, on); else { c.cap = on; if (on) capFit(c); } } catch (e) { }
      COMMIT(); render(c); REQ();
    };

    function setSize(v, commit) {
      v = cl(Math.round(n(v, 90)), 8, 600);
      SNAP(); p.size = v;
      if (c.aln) { try { alignTo(c, c.aln.h, c.aln.v, c.aln.m); } catch (e) { } }
      REQ();
      if (commit) COMMIT_SOON(0);
      var sv = $('#gtpSizeV', b); if (sv) sv.textContent = v + 'px';
      var si = $('#gtpSize', b); if (si && +si.value !== v) si.value = v;
    }
    var sm = $('#gtpSizeM', b); if (sm) sm.onclick = function () { setSize(n(p.size, 90) - Math.max(2, Math.round(n(p.size, 90) * .1)), true); };
    var sp = $('#gtpSizeP', b); if (sp) sp.onclick = function () { setSize(n(p.size, 90) + Math.max(2, Math.round(n(p.size, 90) * .1)), true); };
    var si2 = $('#gtpSize', b);
    if (si2) {
      si2.oninput = function () { var v = parseFloat(String(si2.value).replace(/[^0-9.]/g, '')); if (isFinite(v)) { SNAP(); p.size = cl(Math.round(v), 8, 600); REQ(); var sv2 = $('#gtpSizeV', b); if (sv2) sv2.textContent = p.size + 'px'; } };
      si2.onchange = function () { setSize(parseFloat(String(si2.value).replace(/[^0-9.]/g, '')), true); };
    }

    var fb = $('#gtpFontBtn', b);
    if (fb) fb.onclick = function () {
      try { fontPicker(c); } catch (e) { T('تعذر فتح قائمة الخطوط'); }
      setTimeout(function () { var sp2 = $('#gtpFontBtn span', b); if (sp2) { sp2.textContent = c.p.font || 'Cairo Black'; sp2.style.fontFamily = fontStackOf(c.p.font); } }, 900);
    };
    var it = $('#gtpIt', b);
    if (it) it.onclick = function () { SNAP(); p.it = !p.it; it.classList.toggle('on', !!p.it); REQ(); COMMIT(); };

    $$('[data-al]', b).forEach(function (x) {
      x.onclick = function () {
        SNAP(); p.al = x.dataset.al; REQ(); COMMIT();
        $$('[data-al]', b).forEach(function (y) { y.classList.toggle('on', y === x); });
      };
    });
    $$('[data-col]', b).forEach(function (x) {
      x.onclick = function () { SNAP(); p.col = x.dataset.col; delete p.grad; REQ(); COMMIT(); var ci = $('[data-p="col"]', b); if (ci) ci.value = x.dataset.col; };
    });
    $$('[data-aln]', b).forEach(function (x) {
      x.onclick = function () {
        var v = x.dataset.aln;
        SNAP(); alignTo(c, v.charAt(0), v.charAt(1)); REQ(); COMMIT();
        $$('[data-aln]', b).forEach(function (y) { y.classList.toggle('on', y === x); });
        T('محاذاة: ' + x.title);
      };
    });
    var gb = $('#gtpGridBtn', b);
    if (gb) gb.onclick = function () { GRID = !GRID; try { localStorage.setItem('gm.tp.grid', GRID ? '1' : '0'); } catch (e) { } gb.classList.toggle('on', GRID); paintGrid(); };
    var sb = $('#gtpSnapBtn', b);
    if (sb) sb.onclick = function () { SNAPON = !SNAPON; try { localStorage.setItem('gm.tp.snap', SNAPON ? '1' : '0'); } catch (e) { } sb.classList.toggle('on', SNAPON); sb.textContent = 'سناب: ' + (SNAPON ? 'مفعّل' : 'مقفول'); };
    $$('[data-style]', b).forEach(function (x) { x.onclick = function () { applyStyle(c, x.dataset.style); render(c); REQ(); COMMIT(); }; });
    $$('[data-anim]', b).forEach(function (x) { x.onclick = function () { SNAP(); p.anim = x.dataset.anim; REQ(); COMMIT(); render(c); }; });

    var mt = $('#gtpMoTog', b); if (mt) mt.onclick = function () { COMMIT_FLUSH(); toggleMotion(c); render(c); REQ(); COMMIT(); };
    var ao = $('#gtpAllOff', b); if (ao) ao.onclick = function () { stopAll(c); render(c); REQ(); COMMIT(); T('اتوقفت كل حركة النص'); };
    var bc = $('#gtpBhClear', b); if (bc) bc.onclick = function () { SNAP(); c.bh = {}; REQ(); COMMIT(); render(c); };
    var pm = $('#gtpPlayMo', b); if (pm) pm.onclick = function () { try { seek(Math.max(0, c.start - .05)); play(); } catch (e) { } };

    $$('[data-p],[data-mo]', b).forEach(function (el) {
      var key = el.dataset.p || el.dataset.mo;
      var isMo = !!el.dataset.mo;
      if (key === 'size') return;
      el.addEventListener('input', function () {
        var v;
        if (el.type === 'checkbox') v = el.checked;
        else if (el.type === 'number' || el.type === 'range') v = +el.value;
        else v = el.value;
        SNAP();
        if (isMo) {
          if (!c.mo) c.mo = (typeof moNew === 'function') ? moNew() : {};
          setPath(c.mo, key, v);
          if (c.mo.on === undefined) c.mo.on = true;
        } else {
          if (key === 'sw' && v > 0 && !p.stroke) p.stroke = '#000000';
          if (key === 'sw' && v === 0) delete p.stroke;
          if (key === 'pillA') { p.pillA = v; p.pill = withAlpha(hex6(p.pill, '#000000'), v); }
          else if (key === 'pill') { p.pill = withAlpha(hex6(v, '#000000'), n(p.pillA, .7)); }
          else p[key] = v;
        }
        var lbl = el.previousElementSibling;
        var bb = lbl && lbl.querySelector ? lbl.querySelector('b') : null;
        if (bb && el.type === 'range') {
          bb.textContent = (key === 'sw' || key === 'shb' || key === 'shy' || key === 'pillA') ? Math.round(v * 100) + '%' : (+v).toFixed(2);
        }
        /* لو العنصر متحاذي على الكادر، تغيير الدوران أو مقاس/شكل النص بيعيد
           حساب المحاذاة عشان الحرف يفضل ملزوق في نفس الحد */
        if (!isMo && c.aln && (key === 'rot' || key === 'size' || key === 'lh' || key === 'ls' || key === 'cw' || key === 'weight' || key === 'it')) {
          try { alignTo(c, c.aln.h, c.aln.v, c.aln.m); } catch (e) { }
        }
        REQ();
        if (isMo && /\.type$/.test(key)) { COMMIT(); render(c); }
      });
      el.addEventListener('change', function () { COMMIT(); BTL(); });
    });
  }

  /* ---------------- الحركة: إيقاف وتشغيل ---------------- */
  function snapshotMotion(c) {
    var keep = {};
    try { keep.mo = JSON.parse(JSON.stringify(c.mo || null)); } catch (e) { keep.mo = null; }
    var p = P(c);
    keep.anim = p.anim; keep.animOut = p.animOut; keep.mv = p.mv;
    try { keep.bh = c.bh ? JSON.parse(JSON.stringify(c.bh)) : null; } catch (e) { keep.bh = null; }
    c._gtpMoBack = keep;
  }
  function stopAll(c) {
    SNAP();
    var p = P(c);
    var anyOn = (c.mo && c.mo.on !== false) || (p.anim && p.anim !== 'none') || (p.animOut && p.animOut !== 'none') || (p.mv && p.mv !== 'none') || (c.bh && (c.bh['in'] || c.bh.out || c.bh.loop));
    if (anyOn) snapshotMotion(c);
    if (!c.mo) c.mo = (typeof moNew === 'function') ? moNew() : {};
    c.mo.on = false;
    p.anim = 'none'; p.animOut = 'none'; p.mv = 'none';
    if (c.bh) c.bh = {};
    try { if (typeof _rSig !== 'undefined') _rSig = ''; } catch (e) { }
    REQ();
  }
  function toggleMotion(c) {
    var p = P(c);
    if (!c.mo) c.mo = (typeof moNew === 'function') ? moNew() : {};
    if (c.mo.on === false) {
      var k = c._gtpMoBack || null;
      c.mo.on = true;
      if (k) {
        if (k.mo) { c.mo = k.mo; c.mo.on = true; }
        if (k.anim) p.anim = k.anim;
        if (k.animOut) p.animOut = k.animOut;
        if (k.mv) p.mv = k.mv;
        if (k.bh) c.bh = k.bh;
      }
      SNAP(); REQ(); T('الحركة رجعت زي ما كانت');
    } else {
      stopAll(c); T('اتوقفت الحركة');
    }
  }

  /* ---------------- محاذاة العنصر على الكادر ----------------
     القاعدة: بنحاذي الصندوق الظاهر (بعد الدوران) مش نقطة الارتكاز. المحاذاة
     بتتخزن على الكليب كنيّة (c.aln = h/v/هامش) وبتتحسب من جديد لما مقاس
     الكادر يتغيّر أو مقاس النص يتغيّر، فمش بتتكسر. */
  var MARGIN = .04;
  var SNAPON = (function () { try { return localStorage.getItem('gm.tp.snap') !== '0'; } catch (e) { return true; } })();
  var GRID = (function () { try { return localStorage.getItem('gm.tp.grid') === '1'; } catch (e) { return false; } })();

  function blockOf(c) {
    var bb = c._bb; if (!bb || !bb.w) return null;
    var p = P(c), al = p.al || 'c';
    return { w: bb.w, h: bb.h, dx: al === 'l' ? bb.w / 2 : al === 'r' ? -bb.w / 2 : 0 };
  }
  /* الصندوق الظاهر بعد الدوران: مقاسه، وإزاحة مركزه عن نقطة الارتكاز */
  function aabbOf(c) {
    var b = blockOf(c); if (!b) return null;
    var r = n(P(c).rot, 0), cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
    var cos = Math.cos(r), sin = Math.sin(r);
    return { W: b.w * cs + b.h * sn, H: b.w * sn + b.h * cs, cx: b.dx * cos, cy: b.dx * sin };
  }
  /* الصندوق اللي العين شايفاه: بنرسم النص لوحده ونقيس الحبر من البكسل.
     صندوق التخطيط (c._bb) أوسع من الحبر بحروف جانبية، فالمحاذاة بيه كانت
     بتسيب فراغ مش متساوي على الحدود. */
  function inkBox(c) {
    var S0 = st(), W = S0.w, H = S0.h;
    var cvv = document.createElement('canvas'); cvv.width = W; cvv.height = H;
    var g = cvv.getContext('2d', { willReadFrequently: true });
    try { drawClip(g, c, Math.min(S0.t || 0, c.start + c.dur / 2), W, H, 0); } catch (e) { return null; }
    var d = g.getImageData(0, 0, W, H).data;
    var x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (var y = 0; y < H; y++) {
      var row = y * W * 4;
      for (var x = 0; x < W; x++) {
        if (d[row + x * 4 + 3] > 110) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { x0: x0, x1: x1, y0: y0, y1: y1 };
  }
  function alignTo(c, h, v, m) {
    var S0 = st(), W = S0.w, H = S0.h, p = P(c);
    m = (m === undefined ? MARGIN : m);
    var mx = m * W, my = m * H;
    /* الكانفس بيقصّ النص جوه الكادر، فلو النص طالع بره الحد مرة واحدة الحساب
       بيبقى غير خطّي — بنعيدها لحد ما يثبت (٣ مرات كفاية) */
    for (var it = 0; it < 3; it++) {
      var box = inkBox(c); if (!box) return false;
      var dx = 0, dy = 0;
      if (h === 'l') dx = mx - box.x0;
      else if (h === 'r') dx = (W - mx) - box.x1;
      else dx = W / 2 - (box.x0 + box.x1) / 2;
      if (v === 't') dy = my - box.y0;
      else if (v === 'b') dy = (H - my) - box.y1;
      else dy = H / 2 - (box.y0 + box.y1) / 2;
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) break;
      p.x += dx / W; p.y += dy / H;
    }
    c.aln = { h: h, v: v, m: m };
    return true;
  }
  /* إعادة تطبيق المحاذاة على كل الكليبات اللي ليها نيّة محاذاة */
  function reapplyAll() {
    var S0 = st(); if (!S0) return 0;
    window.__gtpReap = (window.__gtpReap || 0) + 1;
    var did = 0;
    (S0.clips || []).forEach(function (c) {
      if (c.type !== 'text' || !c.aln) return;
      if (alignTo(c, c.aln.h, c.aln.v, c.aln.m)) did++;
    });
    if (did) REQ();
    return did;
  }

  /* سناب وقت السحب على المعاينة: مركز الكادر وحدوده (وخطوط التلتلو لو الشبكة شغالة) */
  var SNAP_PX = 9;
  function snapTargets() {
    var out = [.5];
    if (GRID) { out.push(1 / 3, 2 / 3); }
    out.push(MARGIN, 1 - MARGIN);
    return out;
  }
  function snapAxis(centerPx, size, total) {
    var best = null, bd = SNAP_PX;
    var tg = snapTargets();
    for (var i = 0; i < tg.length; i++) {
      /* الهدف: حد الكادر أو خط الشبكة أو المركز — بنحاذي مركز الصندوق أو حرفه */
      var targets = [];
      if (tg[i] === .5) { targets.push(total * .5); targets.push(total * .5 - size / 2); targets.push(total * .5 + size / 2); }
      else if (tg[i] === MARGIN || tg[i] === 1 - MARGIN) { targets.push(total * tg[i]); targets.push(total * tg[i] - size / 2); targets.push(total * tg[i] + size / 2); }
      else { targets.push(total * tg[i]); }
      for (var j = 0; j < targets.length; j++) {
        var d = Math.abs(centerPx - targets[j]);
        if (d < bd) { bd = d; best = targets[j]; }
      }
    }
    return best;
  }
  function snapClip(c) {
    if (!SNAPON || !isText(c)) return false;
    var S0 = st(), A = aabbOf(c); if (!A) return false;
    /* الحد بالبكسل على الشاشة (زي ما المستخدم شايفه)، مش بوحدات الكادر */
    try {
      var cvr = document.getElementById('cv').getBoundingClientRect();
      if (cvr && cvr.width > 10) SNAP_PX = 9 * (S0.w / cvr.width);
    } catch (e) { }
    var p = P(c);
    var cx = p.x * S0.w + A.cx, cy = p.y * S0.h + A.cy;
    var nx = snapAxis(cx, 0, S0.w), ny = snapAxis(cy, 0, S0.h);
    var ch = false;
    if (nx !== null) { p.x = (nx - A.cx) / S0.w; ch = true; }
    if (ny !== null) { p.y = (ny - A.cy) / S0.h; ch = true; }
    if (ch) { c.aln = null; REQ(); }
    return ch;
  }

  /* شبكة الكادر فوق المعاينة */
  var gridOv = null;
  function paintGrid() {
    var cvEl = document.getElementById('cv'); if (!cvEl) return;
    if (!gridOv) {
      gridOv = document.createElement('div'); gridOv.id = 'gtpGridOv';
      for (var i = 0; i < 4; i++) {
        var v = document.createElement('i'); v.className = 'v' + (i === 1 ? ' c' : ''); gridOv.appendChild(v);
        var hh = document.createElement('i'); hh.className = 'h' + (i === 1 ? ' c' : ''); gridOv.appendChild(hh);
      }
      document.body.appendChild(gridOv);
    }
    if (!GRID) { gridOv.classList.remove('on'); return; }
    var r = cvEl.getBoundingClientRect();
    gridOv.classList.add('on');
    gridOv.style.left = Math.round(r.left) + 'px';
    gridOv.style.top = Math.round(r.top) + 'px';
    gridOv.style.width = Math.round(r.width) + 'px';
    gridOv.style.height = Math.round(r.height) + 'px';
    var vs = gridOv.querySelectorAll('i.v'), hs = gridOv.querySelectorAll('i.h');
    [1 / 3, 1 / 2, 2 / 3, 0].forEach(function (f, i) {
      if (vs[i]) vs[i].style.left = (f * 100) + '%';
      if (hs[i]) hs[i].style.top = (f * 100) + '%';
    });
  }

  /* ---------------- ستايلات جاهزة ---------------- */
  function applyStyle(c, id) {
    var p = P(c); SNAP();
    var reset = function () { delete p.stroke2; p.hollow = false; delete p.pill; delete p.glow; delete p.ext; delete p.grad; p.sw = .12; };
    if (id === 'stWhite') { reset(); p.col = '#ffffff'; p.stroke = '#000000'; p.sw = .16; p.shc = '#000000'; p.shb = .25; p.shy = .07; }
    else if (id === 'stYellow') { reset(); p.col = '#ffd166'; p.stroke = '#2b1a00'; p.sw = .2; p.shc = '#000000'; p.shb = .3; p.shy = .1; }
    else if (id === 'stPill') { reset(); p.col = '#ffffff'; p.pill = '#000000b3'; p.pillA = .7; delete p.stroke; p.sw = 0; p.shb = .1; }
    else if (id === 'stNeon') { reset(); p.col = '#eaffff'; p.glow = '#00ffd5'; p.stroke = '#003a33'; p.sw = .1; p.shc = '#00ffd5'; p.shb = .5; }
    else if (id === 'stGold') { reset(); p.col = '#ffd77a'; p.grad = ['#fff3c4', '#e0a020']; p.stroke = '#3a2400'; p.sw = .16; p.shb = .28; }
    else if (id === 'stHollow') { reset(); p.col = '#ffffff'; p.hollow = true; p.stroke = '#ffffff'; p.sw = .14; p.shb = 0; }
    else if (id === 'stCinema') { reset(); p.col = '#f4f1ea'; p.stroke = '#0b0b0b'; p.sw = .1; p.shc = '#000000'; p.shb = .45; p.shy = .12; p.ls = .02; }
    else if (id === 'stClean') { reset(); p.col = '#ffffff'; delete p.stroke; p.sw = 0; p.shc = '#000000'; p.shb = .35; p.shy = .08; }
    REQ();
  }

  /* ---------------- تعديل النص على المعاينة ---------------- */
  var inlineEl = null, inlineC = null, inlineOrig = '';
  /* إخفاء النص المرسوم وقت الكتابة من غير ما نغيّر أي قيمة في الكليب:
     p.op = 0 كانت بتتسجّل خطوة تراجع زيادة. علامة _gtpEdit بتتشال من لقطات
     السجل (أي مفتاح بيبدأ بـ _ مش جزء من المشروع) فمفيش خطوة وهمية. */
  (function hideHook() {
    if (window.__gtpHideHook) return; window.__gtpHideHook = 1;
    try {
      var _dc = window.drawClip;
      if (typeof _dc === 'function') window.drawClip = function (ctx, c, t, w, h, dt) {
        if (c && c._gtpEdit) return;
        return _dc.apply(this, arguments);
      };
    } catch (e) { }
  })();
  function endInline(commit) {
    if (!inlineEl) return;
    var c = inlineC, txt = inlineEl.innerText;
    try { inlineEl.remove(); } catch (e) { }
    inlineEl = null; inlineC = null;
    if (c) { try { delete c._gtpEdit; } catch (e) { } }
    if (c && commit) { SNAP(); c.text = txt; P(c).text = txt; COMMIT(); BTL(); }
    else if (c && !commit) { c.text = inlineOrig; P(c).text = inlineOrig; }
    var ta = document.getElementById('gtpText');
    if (ta && c) ta.value = c.text || '';
    REQ();
  }
  function startInline(c, pt) {
    if (!isText(c)) return;
    if (inlineEl) endInline(true);
    var cvEl = document.getElementById('cv');
    if (!cvEl) return;
    var r = cvEl.getBoundingClientRect();
    var st0 = st();
    var k = r.width / (st0.w || 1920);
    var bb = c._bb || { w: (st0.w || 1920) * .5, h: (st0.h || 1080) * .12, top: (st0.h || 1080) * .44, left: (st0.w || 1920) * .25 };
    var p = P(c);
    var size = n(p.size, 90) * k;
    if (!(size > 4)) size = 24;
    var el = document.createElement('div');
    el.id = 'gtpInline';
    el.contentEditable = 'true';
    el.spellcheck = false;
    el.textContent = c.text || '';
    /* عرض صندوق الكتابة = عرض عمود النص اللي الكانفس بيرسم بيه (P.cw)، مش عرض
       السطر المقيس — وإلا الكتابة بتتلف بدري والنص بيطلع مختلف عن النتيجة */
    var colW = Math.max(80, Math.min(r.width, (n(p.cw, .86) * (st0.w || 1920)) * k));
    var w = Math.min(r.width - 4, colW + 22);
    var ax = r.left + (n(p.x, .5) * (st0.w || 1920)) * k;
    var left = p.al === 'l' ? ax : p.al === 'r' ? ax - w : ax - w / 2;
    var top = r.top + bb.top * k;
    left = Math.max(r.left + 2, Math.min(left, r.left + r.width - w - 2));
    top = Math.max(r.top + 2, Math.min(top, r.top + r.height - size * 1.6));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.width = w + 'px';
    el.style.minHeight = Math.max(28, bb.h * k + 8) + 'px';
    el.style.fontFamily = fontStackOf(p.font);
    el.style.fontWeight = String(n(p.weight, 900));
    el.style.fontStyle = p.it ? 'italic' : 'normal';
    el.style.fontSize = size.toFixed(1) + 'px';
    el.style.lineHeight = String(n(p.lh, 1.3));
    el.style.color = hex6(p.col, '#ffffff');
    el.style.textAlign = (p.al === 'l' ? 'left' : p.al === 'r' ? 'right' : 'center');
    document.body.appendChild(el);
    inlineEl = el; inlineC = c; inlineOrig = c.text || '';
    /* نخفي النص المرسوم على الكانفس وقت الكتابة — وإلا المستخدم بيشوف نسختين
       فوق بعض (المرسومة واللي بيكتبها) والنص بيبان مزحوم */
    c._gtpEdit = 1; REQ();
    el.addEventListener('input', function () {
      c.text = el.innerText; P(c).text = c.text;
      var cnt = document.getElementById('gtpCount'); if (cnt) cnt.textContent = c.text.length + ' حرف';
      var ta = document.getElementById('gtpText'); if (ta && ta.value !== c.text) ta.value = c.text;
      REQ();
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); endInline(true); }
      else if (e.key === 'Escape') { e.preventDefault(); endInline(false); }
      e.stopPropagation();
    });
    el.addEventListener('blur', function () { endInline(true); });
    try {
      el.focus();
      var s2 = window.getSelection(); s2.removeAllRanges();
      var placed = false;
      if (pt && typeof document.caretRangeFromPoint === 'function') {
        var cr = document.caretRangeFromPoint(pt.x, pt.y);
        if (cr && el.contains(cr.startContainer)) {
          /* زي الدبل كليك الطبيعي: بنحدد الكلمة اللي تحت المؤشر */
          var node = cr.startContainer, off = cr.startOffset;
          if (node && node.nodeType === 3) {
            var tx = node.data, a = off, b = off;
            while (a > 0 && !/\s/.test(tx.charAt(a - 1))) a--;
            while (b < tx.length && !/\s/.test(tx.charAt(b))) b++;
            cr.setStart(node, a); cr.setEnd(node, b);
          } else { cr.collapse(true); }
          s2.addRange(cr); placed = true;
        }
      }
      if (!placed) { var rg = document.createRange(); rg.selectNodeContents(el); s2.addRange(rg); }
    } catch (e) { }
    T('اكتب النص على المعاينة — Enter يثبّت، Esc يلغي');
  }

  /* الخانة بتعرض نص الكليب — بعد تراجع أو إعادة من أي مكان (زرار، اختصار، سجل) */
  function syncField() {
    var c = cur();
    if (!isText(c)) return;
    var ta = document.getElementById('gtpText');
    if (ta && document.activeElement !== ta && ta.value !== (c.text || '')) ta.value = c.text || '';
    var cnt = document.getElementById('gtpCount');
    if (cnt) cnt.textContent = (c.text || '').length + ' حرف';
    var sub = document.getElementById('gtpSub');
    if (sub) sub.textContent = (c.text || '').slice(0, 30) || 'بدون نص';
  }

  /* ---------------- فتح اللوحة مع التحديد ---------------- */
  var lastSelId = null;
  function watch() {
    var c = cur();
    var id = c ? c.id : null;
    if (id !== lastSelId) {
      lastSelId = id;
      if (isText(c) && closedFor !== c.id) {
        /* نقطة بداية للتراجع: حالة المشروع ومعاه الكليب — عشان أول Ctrl+Z
           ما يرجّعش لمشروع فاضي بدل ما يرجّع تعديل النص */
        COMMIT();
        activate(true);
      } else if (ON) deactivate();
    }
    if (ON) { syncGeom(); syncField(); }
  }

  /* openTextEdit القديم كان بيفتح كرت النص القديم — بنحوّله للوحتنا */
  try {
    window.openTextEdit = function () {
      var c = cur();
      if (!isText(c)) return;
      closedFor = null;
      activate(true);
      /* لو محرر المعاينة بيفتح دلوقتي، ما نخطفش التركيز منه: التركيز على خانة
         اللوحة كان بيقفل المحرر (blur) فيختفي قبل ما المستخدم يشوفه. */
      if (window.__gtpNoFocus && Date.now() < window.__gtpNoFocus) return;
      var ta = document.getElementById('gtpText');
      if (ta) setTimeout(function () {
        if (window.__gtpNoFocus && Date.now() < window.__gtpNoFocus) return;
        try { ta.focus(); ta.select(); } catch (e) { }
      }, 60);
    };
  } catch (e) { }

  /* Esc وقت الكتابة على المعاينة: البرنامج عنده معالج Escape في مرحلة الالتقاط
     على document بيقفل لوحة الخصائص وبيمنع باقي المعالجات — فالمفتاح كان بيخرج
     من الكتابة ويعتمد التعديل بدل ما يلغيه. بنمسكه على window (أول مرحلة) */
  if (!window.__gtpEsc) {
    window.__gtpEsc = 1;
    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !inlineEl) return;
      e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation();
      endInline(false);
      T('اتلغى التعديل');
    }, true);
  }

  /* دبل كليك على النص في المعاينة = كتابة مباشرة فوق النص */
  function hookPreview() {
    var cvEl = document.getElementById('cv');
    if (!cvEl || cvEl.__gtpDbl) return;
    cvEl.__gtpDbl = 1;
    cvEl.addEventListener('dblclick', function (e) {
      var c = cur();
      /* لو المحدد مش نص، بندوّر على النص اللي تحت المؤشر ونختاره — قبل كده كان
         الدبل كليك على النص في الكادر مابيعملش حاجة لو المحدد كليب تاني. */
      if (!isText(c)) {
        var id = null;
        try { id = window.__pickTextAt ? window.__pickTextAt(e.clientX, e.clientY) : null; } catch (err) { id = null; }
        if (id != null) {
          try { st().sel = id; st().msel = [id]; buildTL(); insp(); } catch (err) { }
          c = cur();
        }
      }
      if (!isText(c)) return;
      e.preventDefault(); e.stopPropagation();
      closedFor = null;
      try { window.__gtpNoFocus = Date.now() + 1200; } catch (err) { }
      activate(true);
      startInline(c, { x: e.clientX, y: e.clientY });
    }, true);
  }

  /* التايم لاين: أي دوسة على كليب نص تفتح اللوحة */
  function hookTimeline() {
    if (window.__gtpTl) return; window.__gtpTl = 1;
    /* دبل كليك على كليب نص في التايم لاين = محرر النص على المعاينة (زي الكمتازيا).
       قبل كده الدبل كليك كان بيفتح اللوحة بس، فمفيش محرر بيفتح. */
    document.addEventListener('dblclick', function (e) {
      try {
        var el = e.target && e.target.closest ? e.target.closest('.clip') : null;
        if (!el) return;
        var id = +el.dataset.id;
        var c = (st().clips || []).filter(function (x) { return x.id === id; })[0];
        if (!isText(c)) return;
        e.preventDefault(); e.stopPropagation();
        st().sel = c.id; st().msel = [c.id];
        try { buildTL(); } catch (err) { }
        try { insp(); } catch (err) { }
        closedFor = null; activate(true);
        setTimeout(function () { try { startInline(cur() || c); } catch (err) { } }, 40);
      } catch (err) { }
    }, true);
    /* دبل كليك على كليب نص في التايم لاين = محرر النص على المعاينة. بنعدّ الدوسات
       بنفسنا لأن سحب الكليب بيمسك الـpointer capture فحدث dblclick ممكن ما يوصلش. */
    var _tap = { id: null, t: 0 };
    function openInlineFor(c) {
      try { window.__gtpNoFocus = Date.now() + 1200; } catch(_e){}
      try {
        var s0 = st();
        if (!(s0.t >= c.start && s0.t < c.start + c.dur)) { s0.t = c.start + Math.min(.05, c.dur / 2); try { req(); } catch (err) { } }
        s0.sel = c.id; s0.msel = [c.id];
        try { buildTL(); } catch (err) { }
        try { insp(); } catch (err) { }
        closedFor = null; activate(true);
        setTimeout(function () { try { startInline(cur() || c); } catch (err) { } }, 40);
      } catch (err) { }
    }
    document.addEventListener('pointerdown', function (e) {
      try {
        var el = e.target && e.target.closest ? e.target.closest('.clip') : null;
        if (!el) return;
        var id = +el.dataset.id;
        var c = (st().clips || []).filter(function (x) { return x.id === id; })[0];
        if (!isText(c)) { if (ON) deactivate(); return; }
        closedFor = null;
        var now = Date.now();
        var dbl = (_tap.id === id && (now - _tap.t) < 500);
        _tap = { id: id, t: now };
        if (dbl) { e.preventDefault(); openInlineFor(c); return; }
        setTimeout(function () { activate(true); }, 0);
      } catch (err) { }
    }, true);
  }

  /* سحب النص على المعاينة: بعد ما البرنامج يحط الموضع، بنقرّبه لأقرب هدف */
  function hookDragSnap() {
    var cvEl = document.getElementById('cv');
    if (!cvEl || cvEl.__gtpSnap) return; cvEl.__gtpSnap = 1;
    var dragging = false, id = null;
    cvEl.addEventListener('pointerdown', function () { dragging = true; var c = cur(); id = c ? c.id : null; }, true);
    cvEl.addEventListener('pointermove', function () {
      if (!dragging) return;
      var c = cur(); if (!c || c.id !== id || !isText(c)) return;
      try { snapClip(c); } catch (e) { }
    });
    var up = function () { dragging = false; id = null; };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }

  function boot() {
    hookPreview(); hookTimeline(); hookDragSnap();
    paintGrid();
    /* مقاس الكادر اتغيّر → المحاذاة تتظبط لوحدها */
    if (!window.__gtpFrameIv) {
      window.__gtpFrameIv = 1;
      setInterval(function () {
        try {
          var S0 = st(); if (!S0) return;
          var key = S0.w + 'x' + S0.h;
          if (window.__gtpFrameKey && window.__gtpFrameKey !== key) reapplyAll();
          window.__gtpFrameKey = key;
          paintGrid();
        } catch (e) { }
      }, 400);
    }
    if (!window.__gtpIv) {
      window.__gtpIv = 1;
      setInterval(function () { try { watch(); } catch (e) { } }, 300);
      window.addEventListener('resize', function () { try { syncGeom(); } catch (e) { } });
      document.addEventListener('scroll', function () { try { syncGeom(); } catch (e) { } }, true);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 600); setTimeout(boot, 2000);

  /* واجهة للاختبار الآلي */
  window.GTP = {
    __v: 1,
    open: function () { closedFor = null; activate(true); },
    close: deactivate,
    tab: function (t) { TAB = t; var c = cur(); if (c) render(c); },
    state: function () { var c = cur(); return { on: ON, tab: TAB, id: c ? c.id : null, isText: isText(c), closedFor: closedFor }; },
    inline: function () { var c = cur(); if (isText(c)) startInline(c); },
    endInline: endInline,
    stopAll: function () { var c = cur(); if (isText(c)) { stopAll(c); render(c); } },
    geom: function () { var w = wrap; return w ? { hidden: w.hidden, w: w.clientWidth, h: w.clientHeight } : null; }
  };
})();
