/* ==========================================================================
   recstudio.js — محور التسجيل: الشاشة والنافذة والكاميرا والمايك جوّه البرنامج
   --------------------------------------------------------------------------
   بيتبني على اللي موجود (b1.js فيه مسجّل بسيط) بس بيعمل الحاجات اللي كانت
   ناقصة أو مكسورة:

   ١. اختيار المصدر: قائمة شاشات ونوافذ بمصغّراتها من desktopCapturer
      (rec-main.js). من غيرها getDisplayMedia في النسخة المثبّتة بيترفض.
   ٢. تسجيل منفصل: الشاشة/النافذة فيديو، الكاميرا فيديو، المايك صوت،
      وصوت النظام صوت — كل واحد ملف لوحده زي كمتازيا، فتقدر تحرّك كل
      واحد لوحده على التايم لاين بدل ما يكونوا ملزوقين في بعض.
   ٣. مدة حقيقية: MediaRecorder بيكتب webm من غير Duration، فمدة الفيديو
      بتطلع null/Infinity. بنحسب المدة بالساعة (بدون وقت الإيقاف المؤقت)
      وبنصلّح الـmetadata بالـseek عشان السكرول والتصدير يشتغلوا صح.
   ٤. جودة زي التصدير: المايك ٤٨ كيلو هرتز بدون echoCancellation /
      noiseSuppression / autoGainControl (دي كانت بتاكل الصوت)،
      والـopus ١٢٨ كيلو، والفيديو bitrate محسوب من المقاس والـfps.
   ٥. عدّاد وقت + زر إيقاف + إيقاف مؤقت في شريط عائم، وعد تنازلي قبل البدء.
   ٦. التسجيل بينزل على التايم لاين عند المكان اللي المستخدم يختاره
      (المؤشر / آخر المشروع / وقت محدد) وبإزاحة متزامنة بين المصادر.
   ٧. الملفات بتتحفظ على القرص في Videos/GM Recordings (Electron) عشان
      المشروع ما يفقدش التسجيل لو الملف أكبر من حد التضمين في .gobyproj.

   كل الكود بتاعنا. مفيش مكتبات خارجية.
   ========================================================================== */
(function () {
  "use strict";
  if (window.GMREC) return;
  window.GMREC = 1;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  /* الترجمة من gm-i18n-pack الأول (ملف الترجمة الوحيد)، وبعدها الوقوع على
     النص الإنجليزي المحلي لو النص لسه مش في الباك. */
  var T = function (ar, en) {
    try {
      if (window.GM_I18N && GM_I18N.t) {
        var v = GM_I18N.t(ar);
        if (v && v !== ar) return v;
        if (GM_I18N.lang === "en" && en) return en;
        return v || ar;
      }
    } catch (e) { }
    try { return window.I18N && I18N.lang === "en" ? en : ar; } catch (e) { return ar; }
  };
  var NAT = function () { try { return (window.montageNative && window.montageNative.rec) || null; } catch (e) { return null; } };
  var isNative = function () { return !!NAT(); };
  var now = function () { return performance.now(); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var toastIt = function (m) { try { toast(m); } catch (e) { } };
  var longNote = function (m, ms) { try { stNote(m, ms || 6000); } catch (e) { toastIt(m); } };
  var plat = function () { try { return (window.montageNative && window.montageNative.platform) || "web"; } catch (e) { return "web"; } };
  /* صوت الجهاز (loopback) بيتسجل على ويندوز، وعلى ماك ١٣+.
     في المتصفح Chrome بيعرض «مشاركة صوت التاب» — بنسيبها للمستخدم. */
  function sysAudioOK() {
    var p = plat();
    if (p === "web") return true;
    return p === "win32" || p === "darwin";
  }
  var SYS_TXT = {
    ar: "صوت الجهاز مش بيتسجل على النظام ده — بيشتغل على ويندوز (وماك ١٣+). استخدم المايك: علّم «صوت المايك» فوق.",
    en: "System audio is not captured on this system - it works on Windows (and macOS 13+). Use the microphone: tick \"Mic audio\" above."
  };
  var SYS_TXT_WIN = {
    ar: "صوت الجهاز مش راضي يشتغل. اتأكد من إعدادات الصوت في ويندوز (Stereo Mix / مخرج افتراضي) أو استخدم المايك.",
    en: "System audio could not start. Check Windows sound settings (Stereo Mix / virtual output) or use the microphone."
  };
  function sysMsg() {
    var p = plat();
    if (p === "win32" || p === "darwin") return T(SYS_TXT_WIN.ar, SYS_TXT_WIN.en);
    return T(SYS_TXT.ar, SYS_TXT.en);
  }
  var status = function (m, bad) { var e = $("#gmrSt"); if (e) { e.textContent = m; e.style.color = bad ? "#ff9b8a" : ""; } };
  function fmt(sec) {
    sec = Math.max(0, +sec || 0);
    var m = Math.floor(sec / 60), s = sec - m * 60;
    return String(m).padStart(2, "0") + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }
  function stamp() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  /* ======================================================================
   * الحالة
   * ==================================================================== */
  var R = {
    mode: "screen",          /* screen | window | camera | both | voice */
    src: "",                 /* معرّف المصدر المختار من القائمة */
    srcList: [],
    camId: "", micId: "",
    mic: true, sys: true, cd: 3, region: null,
    fps: 30, q: "high", res: "src",   /* src = زي المصدر | 1080 | 720 | 480 */
    place: "playhead", placeT: 0,
    on: false, paused: false, stopping: false,
    recs: [], t0: 0, pausedMs: 0, pauseAt: 0, timer: 0, tickAt: 0,
    streams: [], micStream: null, meterCtx: null, meterRAF: 0,
    camPrev: null, last: null, lastSet: null, usedNames: {},
    memBytes: 0, memCap: 120 * 1024 * 1024,   /* بعد كده بنسيب الملف على القرص بس */
  };
  var LS = "gmRecPrefs";
  function loadPrefs() {
    try {
      var o = JSON.parse(localStorage.getItem(LS) || "{}") || {};
      ["mode", "camId", "micId", "q", "res", "place"].forEach(function (k) { if (o[k] != null) R[k] = o[k]; });
      if (o.mic != null) R.mic = !!o.mic;
      if (o.sys != null) R.sys = !!o.sys;
      if (o.fps) R.fps = +o.fps;
      if (o.cd != null) R.cd = +o.cd;
    } catch (e) { }
  }
  function savePrefs() {
    try {
      localStorage.setItem(LS, JSON.stringify({
        mode: R.mode, camId: R.camId, micId: R.micId, mic: R.mic, sys: R.sys,
        fps: R.fps, q: R.q, res: R.res, cd: R.cd, place: R.place
      }));
    } catch (e) { }
  }

  /* ======================================================================
   * الستايل — نفس توكنز ui16 (رمادي محايد + أكسنت أخضر واحد)
   * ==================================================================== */
  function injectCss() {
    if ($("#gmrCss")) return;
    var st = document.createElement("style");
    st.id = "gmrCss";
    st.textContent = [
      "#gmrP{position:fixed;z-index:9997;left:14px;right:auto;top:52px;width:322px;max-height:calc(100vh - 96px);overflow:auto;",
      "background:#1d2024;border:1px solid #333940;border-radius:12px;box-shadow:0 18px 48px #000a;padding:12px;",
      "direction:rtl;font:600 12.5px/1.5 Cairo,Tajawal,system-ui,sans-serif;color:#e9ecef;display:none}",
      "#gmrP.on{display:block}",
      "#gmrP *{box-sizing:border-box}",
      "#gmrP .gmr-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}",
      "#gmrP .gmr-hd b{font-size:14px}",
      "#gmrP .gmr-x{background:#262a2f!important;border:1px solid #333940!important;color:#b8bec6!important;border-radius:8px;width:26px;height:24px;",
      "font:800 15px/1 Cairo,sans-serif;cursor:pointer}",
      "#gmrP .gmr-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:10px}",
      "#gmrP .gmr-modes button{width:100%;min-width:0;height:26px;border-radius:8px;border:1px solid #333940!important;",
      "background:#262a2f!important;color:#b8bec6!important;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      "#gmrP .gmr-modes button.on{background:#3ecf8e1f!important;border-color:#3ecf8e66!important;color:#3ecf8e!important}",
      "#gmrP .gmr-lab{display:flex;align-items:center;justify-content:space-between;color:#9aa2ac;font-size:11.5px;margin:2px 0 6px}",
      "#gmrP .gmr-lab button{background:#262a2f;border:1px solid #333940;color:#b8bec6;border-radius:7px;",
      "font:700 11px/1 Cairo,sans-serif;padding:4px 8px;cursor:pointer}",
      "#gmrP .gmr-src{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:170px;overflow:auto;margin-bottom:8px}",
      "#gmrP .gmr-src .it{position:relative;border:1px solid #333940;border-radius:8px;overflow:hidden;cursor:pointer;background:#15171a}",
      "#gmrP .gmr-src .it.on{border-color:#3ecf8e;box-shadow:0 0 0 1px #3ecf8e66 inset}",
      "#gmrP .gmr-src .it img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#0f1113}",
      "#gmrP .gmr-src .it span{display:block;padding:3px 5px;font:600 10.5px/1.3 Cairo,sans-serif;color:#b8bec6;",
      "white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      "#gmrP .gmr-src .it.on span{color:#3ecf8e}",
      "#gmrP .gmr-row{display:flex;align-items:center;gap:6px;margin-bottom:7px}",
      "#gmrP .gmr-row label{flex:0 0 74px;color:#9aa2ac;font-size:11.5px}",
      "#gmrP select,#gmrP input[type=number]{flex:1 1 auto;min-width:0;background:#15171a;color:#e9ecef;",
      "border:1px solid #333940;border-radius:8px;padding:5px 7px;font:600 11.5px/1.3 Cairo,sans-serif;direction:ltr}",
      "#gmrP .gmr-chk{display:flex;flex-wrap:wrap;gap:4px 12px;margin:2px 0 9px}",
      "#gmrP .gmr-chk label{display:flex;align-items:center;gap:5px;color:#b8bec6;font-size:11.5px;cursor:pointer}",
      "#gmrP input[type=checkbox]{appearance:none!important;-webkit-appearance:none!important;width:15px!important;height:15px!important;",
      "min-width:15px;border:1px solid #414851!important;border-radius:4px!important;background:#15171a!important;",
      "display:inline-grid!important;place-content:center;margin:0!important;padding:0!important;box-shadow:none!important;cursor:pointer}",
      "#gmrP input[type=checkbox]:checked{background:#3ecf8e!important;border-color:#3ecf8e!important}",
      "#gmrP input[type=checkbox]:checked::after{content:\"\";width:8px;height:4px;border-left:2px solid #062018;",
      "border-bottom:2px solid #062018;transform:rotate(-45deg) translate(1px,-1px)}",
      "#gmrP .gmr-lvl{height:7px;border-radius:4px;background:#15171a;border:1px solid #333940;overflow:hidden;margin:0 0 9px}",
      "#gmrP .gmr-lvl i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3ecf8e,#d6d64a 72%,#ff6b57);transition:width .07s linear}",
      "#gmrP .gmr-go{width:100%;height:34px;border-radius:9px;border:1px solid #2bb277!important;cursor:pointer;",
      "background:linear-gradient(180deg,#46d99a,#2bb277)!important;color:#062018!important;font:800 13px/1 Cairo,sans-serif}",
      "#gmrP .gmr-go.stop{background:linear-gradient(180deg,#f2665a,#d33b2f)!important;border-color:#d33b2f!important;color:#fff!important}",
      "#gmrP .gmr-note{color:#9aa2ac;font-size:11px;line-height:1.6;margin-top:7px;min-height:14px}",
      "#gmrP .gmr-warn{color:#e6c46a;background:#e6c46a12;border:1px solid #e6c46a33;border-radius:8px;padding:5px 7px;",
      "font-size:10.5px;line-height:1.6;margin:-2px 0 9px}",
      "#gmrP .gmr-last{margin-top:9px;padding-top:8px;border-top:1px solid #333940;display:none}",
      "#gmrP .gmr-last.on{display:block}",
      "#gmrP .gmr-last .r1{display:flex;align-items:center;justify-content:space-between;color:#e9ecef;font-size:11.5px;margin-bottom:6px}",
      "#gmrP .gmr-last .r2{display:flex;gap:5px}",
      "#gmrP .gmr-last button{flex:1 1 auto;height:26px;border-radius:7px;border:1px solid #333940!important;background:#262a2f!important;",
      "color:#b8bec6!important;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0 4px}",
      "#gmrP .gmr-last button:hover{border-color:#414851;color:#e9ecef}",
      "#gmrP #gmrPrev{width:100%;max-height:104px;aspect-ratio:16/9;border-radius:8px;background:#0f1113;border:1px solid #333940;margin-bottom:8px;object-fit:cover;display:none}",
      "#gmrP #gmrPrev.on{display:block}",
      /* شريط التسجيل العائم */
      "#gmrHud{position:fixed;z-index:10000;left:50%;right:auto;transform:translateX(-50%);top:52px;display:none;",
      "align-items:center;gap:10px;background:#15171af2;border:1px solid #333940;border-radius:12px;padding:7px 12px;",
      "box-shadow:0 12px 34px #000b;direction:rtl;font:700 12.5px/1 Cairo,sans-serif;color:#e9ecef}",
      "#gmrHud.on{display:flex}",
      "#gmrTlChip{display:none;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;background:#2a1414;border:1px solid #ff5a4d66;color:#ffd9d4;font:800 11.5px/1 Cairo,sans-serif;direction:rtl}",
      "#gmrTlChip.on{display:inline-flex}",
      "#gmrTlChip .dot{width:9px;height:9px;border-radius:50%;background:#ff5a4d;box-shadow:0 0 0 0 #ff5a4d99;animation:gmrPulse 1.4s infinite;flex:0 0 auto}",
      "#gmrTlChip b{direction:ltr;min-width:54px;text-align:center;font-variant-numeric:tabular-nums;color:#fff}",
      "#gmrTlChip .src{color:#ffb3aa;font-weight:700;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      "#gmrHud .dot{width:10px;height:10px;border-radius:50%;background:#ff5a4d;box-shadow:0 0 0 0 #ff5a4d99;animation:gmrPulse 1.4s infinite}",
      "#gmrHud.pz .dot{background:#e0b64a;animation:none}",
      "#gmrHud.prep .dot{background:#9aa2ac;animation:gmrPulse 1.4s infinite}",
      "#gmrRegSel{position:fixed;inset:0;z-index:100001;background:rgba(8,10,14,.72);cursor:crosshair;display:block}",
      "#gmrRegSel video{position:absolute;inset:0;margin:auto;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}",
      "#gmrRegSel .box{position:absolute;display:none;border:2px solid #3ecf8e;box-shadow:0 0 0 9999px rgba(8,10,14,.45);pointer-events:none}",
      "#gmrRegSel .hint{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:#141a20;color:#dfe6ee;font:700 13px Cairo,sans-serif;padding:8px 14px;border-radius:10px}",
      "#gmrHud.prep .t{color:#9aa2ac}",
      "#gmrHud.prep .lvl{opacity:.35}",
      "@keyframes gmrPulse{0%{box-shadow:0 0 0 0 #ff5a4d99}70%{box-shadow:0 0 0 9px #ff5a4d00}100%{box-shadow:0 0 0 0 #ff5a4d00}}",
      "#gmrHud .t{font:800 15px/1 Cairo,sans-serif;direction:ltr;min-width:64px;text-align:center;letter-spacing:.3px}",
      "#gmrHud .src{color:#9aa2ac;font-size:11px;max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      "#gmrHud .lvl{width:56px;height:6px;border-radius:3px;background:#262a2f;overflow:hidden}",
      "#gmrHud .lvl i{display:block;height:100%;width:0;background:linear-gradient(90deg,#3ecf8e,#d6d64a 75%,#ff6b57)}",
      "#gmrHud button{height:27px;border-radius:8px;border:1px solid #414851;background:#262a2f;color:#e9ecef;",
      "font:800 11.5px/1 Cairo,sans-serif;padding:0 9px;cursor:pointer}",
      "#gmrHud button.stop{background:#d33b2f;border-color:#d33b2f;color:#fff}",
      "#gmrCd{position:fixed;inset:0;z-index:10001;display:none;align-items:center;justify-content:center;",
      "background:#0009;backdrop-filter:blur(2px);pointer-events:none}",
      "#gmrCd.on{display:flex}",
      "#gmrCd b{font:900 96px/1 Cairo,sans-serif;color:#fff;text-shadow:0 8px 40px #000;animation:gmrPop .9s ease-out}",
      "@keyframes gmrPop{from{transform:scale(.55);opacity:.2}to{transform:scale(1);opacity:1}}",
      "#gmrCd .cap{position:absolute;bottom:16%;color:#dfe9ff;font:700 14px/1.4 Cairo,sans-serif;background:#15171ad9;",
      "border:1px solid #333940;border-radius:10px;padding:7px 14px}"
    ].join("");
    document.head.appendChild(st);
  }

  /* ======================================================================
   * اللوحة
   * ==================================================================== */
  function buildPanel() {
    if ($("#gmrP")) return $("#gmrP");
    var p = document.createElement("div");
    p.id = "gmrP";
    p.setAttribute("data-i18n-skip", "1");
    document.body.appendChild(p);
    paintPanel();
    return p;
  }

  function paintPanel() {
    var p = $("#gmrP"); if (!p) return;
    var m = R.mode, wantSrc = (m === "screen" || m === "window" || m === "both" || m === "region");
    var wantCam = (m === "camera" || m === "both");
    var h = "";
    h += '<div class="gmr-hd"><b>' + T("تسجيل", "Record") + '</b><button class="gmr-x" id="gmrX" title="' + T("إغلاق", "Close") + '">×</button></div>';
    h += '<div class="gmr-modes">' +
      [["screen", T("الشاشة", "Screen")], ["region", T("منطقة", "Region")], ["window", T("نافذة", "Window")], ["camera", T("الكاميرا", "Camera")],
       ["both", T("شاشة + كاميرا", "Screen + Cam")], ["voice", T("صوت فقط", "Audio only")]]
        .map(function (o) { return '<button data-m="' + o[0] + '"' + (m === o[0] ? ' class="on"' : "") + '>' + o[1] + "</button>"; }).join("") +
      "</div>";
    if (wantCam) h += '<video id="gmrPrev" muted playsinline></video>';
    if (wantSrc) {
      h += '<div class="gmr-lab"><span>' + (m === "window" ? T("النافذة", "Window") : T("المصدر", "Source")) +
        '</span><button id="gmrRefresh">' + T("تحديث", "Refresh") + "</button></div>";
      h += '<div class="gmr-src" id="gmrSrc"></div>';
      h += '<div class="gmr-note" id="gmrSrcNote"></div>';
    }
    if (m === "region") {
      var rg = R.region;
      var rgTxt = rg ? Math.round(rg.w * 100) + "% × " + Math.round(rg.h * 100) + "%" : T("لسه ما اتحددتش — هنسجل الشاشة كلها", "Not set yet - whole screen will be recorded");
      h += '<div class="gmr-row"><label>' + T("المنطقة", "Area") + '</label><button id="gmrRegPick">' + T("حدد المنطقة", "Select area") + "</button></div>";
      h += '<div class="gmr-note" id="gmrRegTxt">' + rgTxt + "</div>";
    }
    if (wantCam) h += '<div class="gmr-row"><label>' + T("الكاميرا", "Camera") + '</label><select id="gmrCam"></select></div>';
    h += '<div class="gmr-row"><label>' + T("المايك", "Microphone") + '</label><select id="gmrMic"></select></div>';
    h += '<div class="gmr-lvl" id="gmrLvl"><i></i></div>';
    var sysOK = sysAudioOK();
    h += '<div class="gmr-chk">' +
      '<label><input type="checkbox" id="gmrMicOn"' + (R.mic ? " checked" : "") + ">" + T("صوت المايك", "Mic audio") + "</label>" +
      '<label' + (sysOK ? "" : ' title="' + sysMsg().replace(/"/g, "&quot;") + '"') + '><input type="checkbox" id="gmrSysOn"' +
      (sysOK ? (R.sys ? " checked" : "") : " disabled") + ">" + T("صوت النظام", "System audio") + "</label>" +
      '<label><input type="checkbox" id="gmrCdOn"' + (R.cd ? " checked" : "") + ">" + T("عد تنازلي 3ث", "3s countdown") + "</label>" +
      "</div>";
    if (!sysOK) h += '<div class="gmr-warn">' + sysMsg() + "</div>";
    h += '<div class="gmr-row"><label>' + T("الإطارات", "Frame rate") + '</label><select id="gmrFps">' +
      [30, 60].map(function (f) { return '<option value="' + f + '"' + (R.fps === f ? " selected" : "") + ">" + f + "</option>"; }).join("") + "</select></div>";
    h += '<div class="gmr-row"><label>' + T("الدقة", "Resolution") + '</label><select id="gmrRes">' +
      [["src", T("زي المصدر", "Source")], ["1080", "1080p"], ["720", "720p"], ["480", "480p"]]
        .map(function (o) { return '<option value="' + o[0] + '"' + (String(R.res) === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
    h += '<div class="gmr-row"><label>' + T("الجودة", "Quality") + '</label><select id="gmrQ">' +
      [["high", T("عالية", "High")], ["mid", T("متوسطة", "Medium")], ["low", T("خفيفة", "Light")]]
        .map(function (o) { return '<option value="' + o[0] + '"' + (R.q === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
    h += '<div class="gmr-row"><label>' + T("مجلد الحفظ", "Save folder") + '</label><button id="gmrDir">' + T("تغيير", "Change") + '</button></div>';
    h += '<div class="gmr-note" id="gmrDirP" style="margin:-4px 0 8px"></div>';
    h += '<div class="gmr-row"><label>' + T("مكان النزول", "Place at") + '</label><select id="gmrPlace">' +
      [["playhead", T("عند المؤشر", "Playhead")], ["end", T("آخر المشروع", "Project end")], ["time", T("وقت محدد", "Set time")]]
        .map(function (o) { return '<option value="' + o[0] + '"' + (R.place === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
    h += '<div class="gmr-row" id="gmrTimeRow"' + (R.place === "time" ? "" : ' style="display:none"') + '><label>' + T("الوقت (ث)", "Time (s)") +
      '</label><input type="number" id="gmrTime" min="0" step="0.1" value="' + (R.placeT || 0) + '"></div>';
    h += '<button class="gmr-go" id="gmrGo">' + (R.on ? T("■ إيقاف التسجيل", "■ Stop") : T("● ابدأ التسجيل", "● Start recording")) + "</button>";
    h += '<div class="gmr-note" id="gmrSt"></div>';
    h += '<div class="gmr-last" id="gmrLast"></div>';
    p.innerHTML = h;
    wirePanel();
    if (wantSrc) loadSources();
    fillDevices();
    if (wantCam) startCamPrev(); else stopCamPrev();
    paintLast();
  }

  function wirePanel() {
    var p = $("#gmrP"); if (!p) return;
    $("#gmrX").onclick = closePanel;
    Array.prototype.forEach.call(p.querySelectorAll(".gmr-modes button"), function (b) {
      b.onclick = function () {
        if (R.on) return toastIt(T("وقّف التسجيل الأول", "Stop the current recording first"));
        R.mode = b.dataset.m; savePrefs(); paintPanel();
      };
    });
    var rf = $("#gmrRefresh"); if (rf) rf.onclick = function () { loadSources(true); };
    var rp = $("#gmrRegPick"); if (rp) rp.onclick = function () {
      if (R.on) return toastIt(T("وقّف التسجيل الأول", "Stop the current recording first"));
      pickRegion().then(function (rg) { if (rg) { R.region = rg; savePrefs(); paintPanel(); toastIt(T("المنطقة اتحددت", "Area set")); } });
    };
    var cam = $("#gmrCam"); if (cam) cam.onchange = function () { R.camId = cam.value; savePrefs(); startCamPrev(); };
    var mic = $("#gmrMic"); if (mic) mic.onchange = function () { R.micId = mic.value; savePrefs(); startMeter(); };
    var mo = $("#gmrMicOn"); if (mo) mo.onchange = function () { R.mic = mo.checked; savePrefs(); if (R.mic) startMeter(); else stopMeter(); };
    var so = $("#gmrSysOn"); if (so) so.onchange = function () { R.sys = so.checked; savePrefs(); };
    var co = $("#gmrCdOn"); if (co) co.onchange = function () { R.cd = co.checked ? 3 : 0; savePrefs(); };
    var fp = $("#gmrFps"); if (fp) fp.onchange = function () { R.fps = +fp.value; savePrefs(); };
    var dbtn = $("#gmrDir");
    if (dbtn) dbtn.onclick = async function () {
      var nat = NAT(); if (!nat || !nat.setdir) { toastIt(T("اختيار المجلد متاح في نسخة البرنامج بس.", "Choosing the folder works in the desktop app only.")); return; }
      try {
        var r = await nat.setdir();
        if (r && r.dir) { var dp = $("#gmrDirP"); if (dp) dp.textContent = r.dir; }
        if (r && r.ok) toastIt(T("مجلد التسجيلات اتغيّر", "Recordings folder changed"));
      } catch (e) { }
    };
    (async function () {
      try {
        var nat2 = NAT(); if (!nat2 || !nat2.dir) return;
        var d = await nat2.dir(); var dp2 = $("#gmrDirP"); if (dp2 && d && d.dir) dp2.textContent = d.dir;
      } catch (e) { }
    })();
    var rs = $("#gmrRes"); if (rs) rs.onchange = function () { R.res = rs.value; savePrefs(); if (R.mode === "camera" || R.mode === "both") startCamPrev(); };
    var q = $("#gmrQ"); if (q) q.onchange = function () { R.q = q.value; savePrefs(); };
    var pl = $("#gmrPlace"); if (pl) pl.onchange = function () {
      R.place = pl.value; savePrefs();
      var tr = $("#gmrTimeRow"); if (tr) tr.style.display = R.place === "time" ? "" : "none";
      if (R.place === "time") { var ti = $("#gmrTime"); if (ti && !+ti.value) ti.value = (curT()).toFixed(1); }
    };
    var ti = $("#gmrTime"); if (ti) ti.oninput = function () { R.placeT = Math.max(0, +ti.value || 0); savePrefs(); };
    $("#gmrGo").onclick = function () { R.on ? stopRec() : startRec(); };
  }

  function openPanel() {
    injectCss();
    buildPanel();
    var old = $("#recP"); if (old) old.style.display = "none";   /* لوحة المسجّل القديمة */
    var p = $("#gmrP");
    p.classList.add("on");
    if (!p.dataset.painted) { p.dataset.painted = "1"; paintPanel(); }
    else { loadSources(); startMeter(); if (R.mode === "camera" || R.mode === "both") startCamPrev(); }
    var b = $("#bRec"); if (b) b.classList.add("on");
  }
  function closePanel() {
    var p = $("#gmrP"); if (p) p.classList.remove("on");
    stopMeter(); stopCamPrev();
    var b = $("#bRec"); if (b) b.classList.remove("on");
  }
  function togglePanel() { var p = $("#gmrP"); (p && p.classList.contains("on")) ? closePanel() : openPanel(); }

  /* ======================================================================
   * الأجهزة: الكاميرا والمايك + مؤشر مستوى الصوت
   * ==================================================================== */
  function fillDevices() {
    var cam = $("#gmrCam"), mic = $("#gmrMic");
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    navigator.mediaDevices.enumerateDevices().then(function (list) {
      var vids = list.filter(function (d) { return d.kind === "videoinput"; });
      var auds = list.filter(function (d) { return d.kind === "audioinput"; });
      if (cam) {
        cam.innerHTML = vids.length
          ? vids.map(function (d, i) { return '<option value="' + d.deviceId + '">' + (d.label || (T("كاميرا ", "Camera ") + (i + 1))) + "</option>"; }).join("")
          : '<option value="">' + T("مفيش كاميرا", "No camera") + "</option>";
        if (R.camId && vids.some(function (d) { return d.deviceId === R.camId; })) cam.value = R.camId;
        else if (vids[0]) { R.camId = vids[0].deviceId; cam.value = R.camId; }
      }
      if (mic) {
        mic.innerHTML = auds.length
          ? auds.map(function (d, i) { return '<option value="' + d.deviceId + '">' + (d.label || (T("مايك ", "Mic ") + (i + 1))) + "</option>"; }).join("")
          : '<option value="">' + T("مفيش مايك", "No microphone") + "</option>";
        if (R.micId && auds.some(function (d) { return d.deviceId === R.micId; })) mic.value = R.micId;
        else if (auds[0]) { R.micId = auds[0].deviceId; mic.value = R.micId; }
      }
    }).catch(function () { });
  }

  /* مؤشر المستوى: بيفتح المايك للاختبار بس، وبيقفل أول ما اللوحة تتقفل */
  function startMeter() {
    stopMeter();
    if (!R.mic) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    var cons = micConstraints();
    navigator.mediaDevices.getUserMedia({ audio: cons }).then(function (s) {
      R.micStream = s;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC(); R.meterCtx = ctx;
      var src = ctx.createMediaStreamSource(s);
      var an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .75;
      src.connect(an);
      var buf = new Float32Array(an.fftSize);
      var bar = $("#gmrLvl i"), hbar = $("#gmrHud .lvl i");
      var loop = function () {
        if (!R.meterCtx) return;
        an.getFloatTimeDomainData(buf);
        var peak = 0;
        for (var i = 0; i < buf.length; i++) { var v = buf[i] < 0 ? -buf[i] : buf[i]; if (v > peak) peak = v; }
        var pct = clamp(Math.sqrt(peak) * 100, 0, 100);
        if (bar) bar.style.width = pct + "%";
        if (hbar) hbar.style.width = pct + "%";
        R.meterRAF = requestAnimationFrame(loop);
      };
      R.meterRAF = requestAnimationFrame(loop);
      fillDevices();
    }).catch(function (e) {
      status(T("المايك مش متاح: ", "Microphone unavailable: ") + (e && e.name === "NotAllowedError" ? T("الإذن مرفوض", "permission denied") : String(e && e.message || e)), true);
    });
  }
  function stopMeter() {
    try { cancelAnimationFrame(R.meterRAF); } catch (e) { }
    R.meterRAF = 0;
    /* close() على سياق مقفول بيرمي InvalidStateError، والوعد اللي بيرجع منه
       بيرفض من غير ما حد يمسكه، فكان بيطلع خطأ في الكونسول كل تسجيل. */
    try {
      var mc = R.meterCtx;
      if (mc && mc.state !== "closed") { var pr = mc.close(); if (pr && pr.catch) pr.catch(function () { }); }
    } catch (e) { }
    R.meterCtx = null;
    try { R.micStream && R.micStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
    R.micStream = null;
    var bar = $("#gmrLvl i"); if (bar) bar.style.width = "0%";
  }
  function micConstraints() {
    var a = {
      sampleRate: { ideal: 48000 }, channelCount: { ideal: 1 },
      echoCancellation: false, noiseSuppression: false, autoGainControl: false
    };
    if (R.micId) a.deviceId = { exact: R.micId };
    return a;
  }

  /* معاينة الكاميرا جوه اللوحة */
  function startCamPrev() {
    stopCamPrev();
    var v = $("#gmrPrev"); if (!v || !navigator.mediaDevices) return;
    var rb0 = resBox();
    var c = rb0 ? { width: { ideal: rb0.w }, height: { ideal: rb0.h }, frameRate: { ideal: R.fps } }
                : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: R.fps } };
    if (R.camId) c.deviceId = { exact: R.camId };
    navigator.mediaDevices.getUserMedia({ video: c }).then(function (s) {
      R.camPrev = s; v.srcObject = s; v.classList.add("on");
      var pl = v.play(); if (pl && pl.catch) pl.catch(function () { });
      fillDevices();
    }).catch(function (e) {
      status(T("الكاميرا مش متاحة: ", "Camera unavailable: ") + String(e && e.message || e), true);
    });
  }
  function stopCamPrev() {
    try { R.camPrev && R.camPrev.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
    R.camPrev = null;
    var v = $("#gmrPrev"); if (v) { v.srcObject = null; v.classList.remove("on"); }
  }

  /* ======================================================================
   * مصادر الشاشة/النوافذ
   * ==================================================================== */
  function loadSources(force) {
    var box = $("#gmrSrc"), note = $("#gmrSrcNote");
    if (!box) return;
    var nat = NAT();
    if (!nat || !nat.sources) {
      box.innerHTML = "";
      if (note) note.textContent = T("في المتصفح: هيفتح اختيار الشاشة بتاع النظام لما تدوس ابدأ.", "In the browser the system picker opens when you press Start.");
      return;
    }
    if (note) note.textContent = T("بيقرا الشاشات والنوافذ…", "Reading screens and windows…");
    var types = R.mode === "window" ? ["window"] : ["screen", "window"];
    nat.sources({ types: types, w: 288 }).then(function (r) {
      if (!r || !r.ok) { if (note) note.textContent = T("مش قادر أقرا المصادر: ", "Cannot list sources: ") + String(r && r.err || ""); return; }
      var list = (r.sources || []).filter(function (s) { return R.mode === "window" ? s.kind === "window" : s.kind === "screen"; });
      R.srcList = list;
      if (!list.length) { box.innerHTML = ""; if (note) note.textContent = T("مفيش نوافذ مفتوحة غير البرنامج نفسه.", "No other windows open."); return; }
      if (!R.src || !list.some(function (s) { return s.id === R.src; })) R.src = list[0].id;
      box.innerHTML = list.map(function (s) {
        return '<div class="it' + (s.id === R.src ? " on" : "") + '" data-id="' + s.id + '" title="' + (s.name || "").replace(/"/g, "&quot;") + '">' +
          (s.thumb ? '<img src="' + s.thumb + '" alt="">' : "") +
          "<span>" + (s.name || s.id) + "</span></div>";
      }).join("");
      Array.prototype.forEach.call(box.querySelectorAll(".it"), function (it) {
        it.onclick = function () {
          R.src = it.dataset.id;
          Array.prototype.forEach.call(box.querySelectorAll(".it"), function (x) { x.classList.toggle("on", x === it); });
          var nat2 = NAT(); if (nat2 && nat2.pick) nat2.pick(R.src);
          if (note) note.textContent = T("المصدر: ", "Source: ") + (it.querySelector("span") || {}).textContent;
        };
      });
      if (note) note.textContent = T("اختار المصدر — ده اللي هيتسجل.", "Pick the source to record.");
      var nat2 = NAT(); if (nat2 && nat2.pick) nat2.pick(R.src);
    }).catch(function (e) {
      if (note) note.textContent = T("فشل قراءة المصادر: ", "Listing failed: ") + String(e && e.message || e);
    });
  }

  /* مكان النزول */
  function curT() { try { return Math.max(0, +S.t || 0); } catch (e) { return 0; } }
  function endT() {
    try {
      var mx = 0;
      (S.clips || []).forEach(function (c) { var e = (+c.start || 0) + (+c.dur || 0); if (e > mx) mx = e; });
      return Math.max(mx, +S.dur || 0);
    } catch (e) { return 0; }
  }
  function baseStart() {
    if (R.place === "end") return endT();
    if (R.place === "time") { var ti = $("#gmrTime"); return Math.max(0, +((ti && ti.value) || R.placeT) || 0); }
    return curT();
  }
  /* مسار فاضي في نفس اللحظة لنفس النوع.
     التسجيل لازم ينزل متزامن: الصورة وصوت النظام والمايك كلهم من نفس اللحظة.
     قبل كده كنا بنسلّم المسار لـaddClip كنص ("audio") وهو بيدوّر على فراغ
     ويزحزح الكليب لآخر المسار لو ملقاش — فالمايك كان بينزل بعد صوت النظام
     بثانيتين ونص والصوت بقى مش متزامن مع الصورة، والكاميرا في «شاشة + كاميرا»
     كانت بتنزل بعد الشاشة بدل ما تبقى صورة صغيرة فوقها.
     الحل: بنختار المسار بنفسنا (أول مسار فاضي في اللحظة دي) ولو كله مشغول
     بنفتح مسار جديد، وبنبعت رقم المسار لـaddClip فمش بيلمس مكان الكليب. */
  function freeTrackAt(kind, start, dur) {
    var end = start + (+dur || 0);
    var ts = (S.tracks || []).filter(function (t) { return t.k === kind && !t.hid && !t.lock; });
    for (var i = 0; i < ts.length; i++) {
      var tid = ts[i].id;
      var busy = (S.clips || []).some(function (o) {
        return o && o.track === tid && (+o.start || 0) < end - 1e-6 && start < (+o.start || 0) + (+o.dur || 0) - 1e-6;
      });
      if (!busy) return tid;
    }
    try { if (typeof newTrack === "function") { var nt = newTrack(kind); if (nt && nt.id != null) return nt.id; } } catch (e) { }
    return ts.length ? ts[0].id : kind;
  }
  /* ======================================================================
   * التسجيل: كل مصدر ملف لوحده
   * ==================================================================== */
  function pickMime(kind) {
    var v = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    var a = ["audio/webm;codecs=opus", "audio/webm"];
    var list = kind === "video" ? v : a;
    for (var i = 0; i < list.length; i++) {
      try { if (window.MediaRecorder && MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { }
    }
    return "";
  }
  /* الدقة المطلوبة: «زي المصدر» معناها سيب الجهاز يقرر. غير كده بنطلب ارتفاع
     محدد ونسبة 16:9، والكادر بيتقصّر بالكانفس لو الجهاز رجّع أكبر من كده. */
  function resBox() {
    var v = String(R.res || "src");
    if (v === "src") return null;
    var h = +v; if (!h || h < 120) return null;
    return { w: Math.round(h * 16 / 9), h: h };
  }

  /* bitrate الفيديو من المقاس والـfps: 1080p30 ≈ 7.4 ميجا/ث */
  function vbit(w, h, fps) {
    var mul = R.q === "low" ? 0.45 : R.q === "mid" ? 0.7 : 1;
    var raw = (w || 1920) * (h || 1080) * (fps || 30) * 0.12 * mul;
    return Math.round(clamp(raw, 1500000, 24000000));
  }
  var ABIT = 128000;   /* التصدير بيكتب AAC 128k، فالopus 128k بنفس الجودة */

  /* منطقة من الشاشة: بنقص الجزء المطلوب على كانفس كل فريم، والمسجّل بياخد
     مسار الكانفس. المخرج نفس مسار webm العادي فالتحميل والمدة زي أي تسجيل. */
  /* رياضيات المنطقة: كسور (0..1) + مقاس المصدر → مستطيل بالبكسل.
     - بتقصّ أي جزء بره الكادر
     - بتقرّب لعرض/ارتفاع زوجي (مقاييس فردية بتكسر بعض المشغّلات والتصدير)
     - بترفض أي مساحة أصغر من الحد الأدنى بدل ما تسجّل شريط ١٦ بكسل
     دالة نقية عشان تتفحص لوحدها. */
  function regionPx(rg, sw, sh, opt) {
    var o = opt || {}, minW = o.minW || 32, minH = o.minH || 32;
    sw = Math.max(1, Math.round(+sw || 0)); sh = Math.max(1, Math.round(+sh || 0));
    rg = rg || {};
    var x = clamp(+rg.x || 0, 0, 1), y = clamp(+rg.y || 0, 0, 1);
    var w = clamp(+rg.w || 0, 0, 1), h = clamp(+rg.h || 0, 0, 1);
    if (x + w > 1) w = 1 - x;
    if (y + h > 1) h = 1 - y;
    var sx = Math.round(x * sw), sy = Math.round(y * sh);
    var pw = Math.round(w * sw), ph = Math.round(h * sh);
    if (sx + pw > sw) pw = sw - sx;
    if (sy + ph > sh) ph = sh - sy;
    if (sx < 0) { sx = 0; }
    if (sy < 0) { sy = 0; }
    pw -= pw % 2; ph -= ph % 2;
    var why = "";
    if (pw < minW || ph < minH) why = "small";
    return { ok: !why, why: why, x: sx, y: sy, w: Math.max(0, pw), h: Math.max(0, ph) };
  }

  function regionCanvas(screenS, fullOnly) {
    /* منطقة مخصصة، أو الكادر كله مصغّر للدقة المطلوبة.
       fullOnly = للكاميرا: بنصغّر الكادر كله ومش بناخد منطقة الشاشة. */
    var rg = (!fullOnly && R.region) || (resBox() ? { x: 0, y: 0, w: 1, h: 1 } : null); if (!rg) return null;
    var rbH = ((!fullOnly && R.region) ? 0 : (resBox() || {}).h) || 0;
    var vt = screenS.getVideoTracks()[0]; if (!vt) return null;
    var st = (vt.getSettings && vt.getSettings()) || {};
    var sw = st.width || 1920, sh = st.height || 1080;
    var rp = regionPx(rg, sw, sh, { minW: 16, minH: 16 });
    var cx = rp.x, cy = rp.y, cw = Math.max(16, rp.w), ch = Math.max(16, rp.h);
    var k = Math.min(1, 1920 / cw);   /* ما نكبّرش الملف بلا داعي */
    if (rbH && ch) k = Math.min(k, rbH / ch);
    var cv = document.createElement("canvas");
    cv.width = Math.max(2, Math.round(cw * k)); cv.height = Math.max(2, Math.round(ch * k));
    var g = cv.getContext("2d");
    var v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.srcObject = new MediaStream([vt]);
    try { v.play().catch(function () { }); } catch (e) { }
    var run = true, raf = 0;
    /* المقاس الحقيقي للفريم بييجي من الفيديو نفسه، مش من getSettings (ساعات
       بيقول 800×600 والفريم الحقيقي 800×450، والقص بيطلع مزحوط). */
    var draw = function () {
      if (!run) return;
      try {
        if (v.readyState >= 2) {
          var vw = v.videoWidth || sw, vh = v.videoHeight || sh;
          var rp2 = regionPx(rg, vw, vh, { minW: 16, minH: 16 });
          var sx = rp2.x, sy = rp2.y, sww = Math.max(16, rp2.w), shh = Math.max(16, rp2.h);
          var kk = Math.min(1, 1920 / sww);
          if (rbH && shh) kk = Math.min(kk, rbH / shh);
          var W = Math.max(2, Math.round(sww * kk)), H = Math.max(2, Math.round(shh * kk));
          if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
          g.drawImage(v, sx, sy, sww, shh, 0, 0, cv.width, cv.height);
        }
      } catch (e) { }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    var out = cv.captureStream(R.fps || 30);
    return {
      stream: out, w: cv.width, h: cv.height,
      stop: function () {
        run = false;
        try { cancelAnimationFrame(raf); } catch (e) { }
        try { v.srcObject = null; } catch (e) { }
        try { out.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
      }
    };
  }

  /* اختيار المنطقة: بنعرض الشاشة فوق كل حاجة والمستخدم بيسحب مستطيل.
     النتيجة كسور من كادر المصدر عشان تفضل صح مع أي مقاس شاشة. */
  function pickRegion() {
    return new Promise(function (resolve) {
      if (!navigator.mediaDevices) return resolve(null);
      getScreen().then(function (s) {
        var ov = document.createElement("div");
        ov.id = "gmrRegSel"; ov.setAttribute("data-i18n-skip", "1");
        ov.innerHTML = '<video muted playsinline></video><div class="box"></div><div class="hint"></div>';
        document.body.appendChild(ov);
        var vv = ov.querySelector("video"), box = ov.querySelector(".box");
        vv.srcObject = s; try { vv.play().catch(function () { }); } catch (e) { }
        ov.querySelector(".hint").textContent = T("اسحب على الجزء اللي عايزه · Esc للإلغاء", "Drag over the area you want · Esc to cancel");
        var done = false;
        function fin(rg) {
          if (done) return; done = true;
          try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
          try { ov.remove(); } catch (e) { }
          document.removeEventListener("keydown", onKey, true);
          resolve(rg || null);
        }
        function onKey(e) { if (e.key === "Escape") { e.preventDefault(); fin(null); } }
        document.addEventListener("keydown", onKey, true);
        function frac(e) {
          var r = vv.getBoundingClientRect();
          var vw = vv.videoWidth || 1, vh = vv.videoHeight || 1;
          var sc = Math.min(r.width / vw, r.height / vh);
          var dw = vw * sc, dh = vh * sc, ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
          return { x: clamp((e.clientX - ox) / dw, 0, 1), y: clamp((e.clientY - oy) / dh, 0, 1), r: r, dw: dw, dh: dh, ox: ox, oy: oy };
        }
        var a = null;
        ov.addEventListener("mousedown", function (e) { a = frac(e); ov.classList.add("drag"); });
        ov.addEventListener("mousemove", function (e) {
          if (!a) return;
          var b = frac(e);
          var x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
          box.style.display = "block";
          box.style.left = (a.ox + x1 * a.dw) + "px"; box.style.top = (a.oy + y1 * a.dh) + "px";
          box.style.width = ((x2 - x1) * a.dw) + "px"; box.style.height = ((y2 - y1) * a.dh) + "px";
        });
        ov.addEventListener("mouseup", function (e) {
          if (!a) return;
          var b = frac(e);
          var x1 = Math.min(a.x, b.x), y1 = Math.min(a.y, b.y);
          var w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
          a = null; ov.classList.remove("drag");
          if (w < .02 || h < .02) return;   /* دوسة غلط مش سحب */
          /* أصغر من الحد الأدنى بالبكسل: بنقولها ونخلي المستخدم يسحب تاني
             بدل ما نسجّل شريط رفيع مكانش قصده */
          var chk = regionPx({ x: x1, y: y1, w: w, h: h }, vv.videoWidth || 1, vv.videoHeight || 1);
          if (!chk.ok) {
            var hn = ov.querySelector(".hint");
            if (hn) hn.textContent = T("المنطقة صغيرة جدًا — اسحب مستطيل أكبر", "Area too small - drag a bigger box");
            return;
          }
          fin({ x: +x1.toFixed(4), y: +y1.toFixed(4), w: +w.toFixed(4), h: +h.toFixed(4) });
        });
        setTimeout(function () { try { vv.play().catch(function () { }); } catch (e) { } }, 120);
      }).catch(function () { resolve(null); });
    });
  }

  function mkRec(stream, kind, label) {
    var mime = pickMime(kind);
    var o = { mimeType: mime || undefined };
    if (kind === "video") {
      var t = stream.getVideoTracks()[0];
      var st = (t && t.getSettings && t.getSettings()) || {};
      o.videoBitsPerSecond = vbit(st.width, st.height, st.frameRate);
    } else {
      o.audioBitsPerSecond = ABIT;
    }
    var mr;
    try { mr = new MediaRecorder(stream, o); }
    catch (e) { mr = new MediaRecorder(stream); }
    var r = { mr: mr, chunks: [], kind: kind, label: label, stream: stream, startAt: 0 };
    mr.ondataavailable = function (e) {
      if (!e.data || !e.data.size) return;
      R.memBytes += e.data.size;
      if (!r.diskOnly) r.chunks.push(e.data);
      if (r.disk) {
        var blob = e.data;
        r.q = (r.q || Promise.resolve()).then(function () {
          return blob.arrayBuffer().then(function (ab) {
            return NAT().append({ key: r.disk.key, data: ab }).then(function (res) {
              if (res && res.ok) r.diskBytes = res.size; else r.diskErr = (res && res.err) || "append";
            });
          });
        }).catch(function (er) { r.diskErr = String((er && er.message) || er); });
      }
      /* حدّ الرام: بعد ١٢٠ ميجا بنمسح اللي في الذاكرة ونكمّل على القرص بس */
      if (r.disk && R.memBytes > R.memCap) {
        R.recs.forEach(function (x) { if (!x.diskOnly) { x.diskOnly = true; x.chunks = []; } });
        try { longNote(T("التسجيل بقى كبير — بنكتبه على القرص أول بأول، ومش هيتحفظ في الذاكرة.", "This recording is large - it is being written to disk as it goes, not held in memory."), 6000); } catch (e) { }
      }
    };
    return r;
  }

  /* رسالة واضحة بدل خطأ إنجليزي خام */
  function denyMsg(what) {
    if (what === "screen") return T(
      "صلاحية تسجيل الشاشة مرفوضة. افتح إعدادات ويندوز → الخصوصية → تسجيل الشاشة وفعّلها للبرنامج، أو سجّل نافذة واحدة بدل الشاشة.",
      "Screen recording permission was refused. Open Windows settings > Privacy > Screen recording and turn it on for the app, or record a single window instead.");
    if (what === "window-gone") return T(
      "النافذة اللي اخترتها اتقفلت — اختار نافذة تانية.",
      "The window you picked was closed - pick another window.");
    if (what === "mic") return T(
      "المايك مش متاح أو مرفوض. اختار مايك من القايمة، واتأكد من إعدادات ويندوز → الخصوصية → المايك إنه مسموح للبرنامج.",
      "The microphone is unavailable or refused. Pick a microphone from the list and allow the app in Windows settings > Privacy > Microphone.");
    return "";
  }
  function badName(e) {
    var n = (e && e.name) || "";
    if (n === "NotAllowedError") return T("الإذن مرفوض", "permission denied");
    if (n === "NotFoundError" || n === "OverconstrainedError") return T("مفيش جهاز متاح", "device not found");
    if (n === "NotReadableError") return T("الجهاز مشغول ببرنامج تاني", "device busy");
    if (n === "NotSupportedError") return T("مش مدعوم في النسخة دي", "not supported here");
    return String((e && e.message) || n || e);
  }

  /* المسار القديم لالتقاط الشاشة في Chromium/Electron (chromeMediaSource).
     محتاجينه لأن getDisplayMedia في بعض البيئات بيرفض بـNotReadableError
     (شاشات لينكس/سيرفرات من غير GPU) بينما نفس المصدر بيشتغل بالطريقة دي. */
  async function legacyScreen(withAudio) {
    var id = R.src;
    if (!id) throw new Error("no-source");
    var v = { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: id, maxFrameRate: R.fps } };
    var c = { video: v };
    if (withAudio) c.audio = { mandatory: { chromeMediaSource: "desktop" } };
    return await navigator.mediaDevices.getUserMedia(c);
  }

  /* لو المستخدم دوس F9 أو بدأ من غير ما يفتح اللوحة، مفيش مصدر مختار —
     بنقرا الشاشات وبناخد الأولى تلقائيًا بدل ما التسجيل يفشل */
  async function ensureSource() {
    if (R.src) return R.src;
    var nat = NAT();
    if (!nat || !nat.sources) return "";
    try {
      var r = await nat.sources({ types: R.mode === "window" ? ["window"] : ["screen", "window"], w: 160 });
      var list = ((r && r.sources) || []).filter(function (s) { return R.mode === "window" ? s.kind === "window" : s.kind === "screen"; });
      if (list.length) { R.src = list[0].id; if (nat.pick) await nat.pick(R.src); }
    } catch (e) { }
    return R.src;
  }

  /* سبب رفض الالتقاط من العملية الرئيسية: "source-gone" معناها المصدر اللي
     المستخدم اختاره مش موجود (نافذة اتقفلت) — ومنسجّلش حاجة تانية مكانه. */
  async function denyReason(nat) {
    try { if (nat && nat.deny) { var r = await nat.deny(); return (r && r.reason) || ""; } } catch (e) { }
    return "";
  }
  function goneErr() { var e = new Error(denyMsg("window-gone")); e.gm = 1; return e; }

  async function getScreen() {
    var nat = NAT();
    if (nat) await ensureSource();
    if (nat && nat.pick && R.src) { try { await nat.pick(R.src); } catch (e) { } }
    var wantAudio = R.sys && R.mode !== "camera" && R.mode !== "voice";
    var v = { frameRate: { ideal: R.fps, max: R.fps }, cursor: "always" };
    var rb = resBox();
    if (rb) { v.width = { ideal: rb.w }; v.height = { ideal: rb.h }; }
    if (R.mode === "window") v.displaySurface = { ideal: "window" };
    else if (R.mode === "screen") v.displaySurface = { ideal: "monitor" };
    var tryOnce = async function (withAudio) {
      return await navigator.mediaDevices.getDisplayMedia(withAudio ? { video: v, audio: true } : { video: v });
    };
    var s = null, firstErr = null;
    try { s = await tryOnce(wantAudio); }
    catch (e) {
      /* قبل أي محاولة تانية: لو السبب إن المصدر اختفى، بنوقف هنا */
      if ((await denyReason(nat)) === "source-gone") throw goneErr();
      firstErr = e;
      if (wantAudio) {
        /* لو الصوت هو اللي رفض الطلب كله، بنسجّل الصورة لوحدها */
        try { s = await tryOnce(false); }
        catch (e2) { firstErr = e2; }
        if (s) status(T("صوت النظام مش متاح هنا — هنسجّل الصورة بس.", "System audio unavailable here - video only."));
      }
    }
    if (!s && nat) {
      if ((await denyReason(nat)) === "source-gone") throw goneErr();
      /* المسار القديم: نفس المصدر اللي المستخدم اختاره من اللوحة */
      try { s = await legacyScreen(wantAudio && (R.sys)); }
      catch (e) {
        if (wantAudio) {
          try { s = await legacyScreen(false); } catch (e2) { firstErr = e2; }
          if (s) status(T("صوت النظام مش متاح هنا — هنسجّل الصورة بس.", "System audio unavailable here - video only."));
        } else firstErr = e;
      }
    }
    if (!s) throw firstErr || new Error("no screen");
    return s;
  }
  async function getCam() {
    var rb = resBox();
    var c = rb ? { width: { ideal: rb.w }, height: { ideal: rb.h }, frameRate: { ideal: R.fps } }
               : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: R.fps } };
    if (R.camId) c.deviceId = { exact: R.camId };
    return await navigator.mediaDevices.getUserMedia({ video: c });
  }
  async function getMic() {
    return await navigator.mediaDevices.getUserMedia({ audio: micConstraints() });
  }

  /* ======================================================================
   * عد تنازلي + شريط التسجيل العائم
   * ==================================================================== */
  function hudBuild() {
    var h = $("#gmrHud");
    if (h) return h;
    h = document.createElement("div");
    h.id = "gmrHud";
    h.setAttribute("data-i18n-skip", "1");
    h.innerHTML = '<span class="dot"></span><span class="t" id="gmrHudT">00:00.0</span>' +
      '<span class="src" id="gmrHudSrc"></span><span class="lvl"><i></i></span>' +
      '<button id="gmrHudP">' + T("إيقاف مؤقت", "Pause") + "</button>" +
      '<button class="stop" id="gmrHudS">' + T("■ إيقاف", "■ Stop") + "</button>";
    document.body.appendChild(h);
    $("#gmrHudS").onclick = function () { stopRec(); };
    $("#gmrHudP").onclick = function () { R.paused ? resumeRec() : pauseRec(); };
    return h;
  }
  function hudShow(srcLabel) {
    R.hudSrc = srcLabel || R.hudSrc || "";
    var h = hudBuild();
    h.classList.add("on"); h.classList.remove("pz", "prep");
    var pb = $("#gmrHudP"); if (pb) pb.style.display = "";
    var s = $("#gmrHudSrc"); if (s) s.textContent = srcLabel || "";
    var p = $("#gmrHudP"); if (p) p.textContent = T("إيقاف مؤقت", "Pause");
    tickPaint();
  }
  /* الإخفاء مينفعش يشتغل والتسجيل شغال: وقفة/حفظ تسجيل قديم بيكمل بعد ما
     تسجيل جديد يبدأ، وكان بيطفي مؤشر التسجيل الجديد. */
  function hudHide() {
    if (R.on) return;
    var h = $("#gmrHud"); if (h) h.classList.remove("on");
    tlChipHide();
  }
  /* مؤشر التسجيل على التايم لاين نفسه: نقطة حمراء + العدّاد + اسم المصدر.
     اللوحة ممكن تكون مقفولة أو متغطية، والمستخدم لازم يشوف إنه بيسجّل. */
  function tlChip() {
    var c = document.getElementById("gmrTlChip");
    if (c && c.isConnected) return c;
    var bar = document.getElementById("tlbar");
    if (!bar) return null;
    c = document.createElement("span");
    c.id = "gmrTlChip"; c.setAttribute("data-i18n-skip", "1");
    c.innerHTML = '<i class="dot"></i><b id="gmrTlT">00:00.0</b><span class="src" id="gmrTlSrc"></span>';
    bar.appendChild(c);
    return c;
  }
  function tlChipShow(src) {
    R.chipSrc = src || R.chipSrc || "";
    var c = tlChip(); if (!c) return;
    var s = document.getElementById("gmrTlSrc"); if (s && s.textContent !== R.chipSrc) s.textContent = R.chipSrc;
    c.classList.add("on");
  }
  function tlChipHide() {
    if (R.on) return;
    var c = document.getElementById("gmrTlChip"); if (c) c.classList.remove("on");
  }
  /* حالة «بيجهّز…»: بتظهر من أول دوسة لحد ما التسجيل يبدأ فعلًا، عشان المستخدم
     ما يفتكرش إنه بيسجّل وهو لسه بيستنى الأجهزة/اختيار الشاشة. */
  function hudPrep(msg) {
    var h = hudBuild();
    h.classList.add("on", "prep"); h.classList.remove("pz");
    var s = $("#gmrHudSrc"); if (s) s.textContent = msg || T("بيجهّز…", "Preparing…");
    var t = $("#gmrHudT"); if (t) t.textContent = "--:--.-";
    var p = $("#gmrHudP"); if (p) p.style.display = "none";
  }
  function tickPaint() {
    /* التايم لاين بيتعاد بناؤه وهو شغال (إضافة كليب مثلًا)، وده بيمسح شريحة
       المؤشر — فبنعيدها كل تكة طول ما التسجيل شغال. */
    if (R.on && R.chipSrc) { try { tlChipShow(R.chipSrc); } catch (e) { } }
    /* نفس الحكاية للشريط العائم: لو اتشال أو اتعاد بناؤه، بنرجّعه */
    if (R.on && R.hudSrc) {
      try {
        var hh = document.getElementById("gmrHud");
        if (hh) {
          if (!hh.classList.contains("on")) hh.classList.add("on");
          var hs = document.getElementById("gmrHudSrc");
          if (hs && hs.textContent !== R.hudSrc) hs.textContent = R.hudSrc;
        }
      } catch (e) { }
    }
    var ms = now() - R.t0 - R.pausedMs - (R.paused ? now() - R.pauseAt : 0);
    var t = $("#gmrHudT"); if (t) t.textContent = fmt(ms / 1000);
    var tc = document.getElementById("gmrTlT"); if (tc) tc.textContent = fmt(ms / 1000);
  }
  async function countdown() {
    if (!R.cd) return;
    var box = document.createElement("div");
    box.id = "gmrCd"; box.setAttribute("data-i18n-skip", "1");
    box.innerHTML = '<b></b><div class="cap"></div>';
    document.body.appendChild(box);
    box.querySelector(".cap").textContent = R.mode === "camera" || R.mode === "voice"
      ? T("التسجيل هيبدأ حالًا", "Recording starts now")
      : T("افتح اللي عايز تسجله دلوقتي", "Open what you want to record now");
    box.classList.add("on");
    for (var i = R.cd; i > 0; i--) {
      var b = box.querySelector("b");
      b.textContent = String(i);
      status(T("بيبدأ في ", "Starting in ") + i + "…");
      b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
      await new Promise(function (r) { setTimeout(r, 1000); });
    }
    box.remove();
  }

  /* ======================================================================
   * بدء / إيقاف / إيقاف مؤقت
   * ==================================================================== */
  async function startRec() {
    if (R.on) return;
    var md = navigator.mediaDevices;
    if (!md) return status(T("المتصفح مش بيدعم التسجيل هنا.", "Recording is not supported here."), true);
    var go = $("#gmrGo"); if (go) go.disabled = true;
    status(T("بجهّز الأجهزة…", "Preparing devices…"));
    hudPrep(T("بيجهّز الأجهزة…", "Preparing devices…"));
    R.recs = []; R.streams = []; R.stopping = false; R.paused = false; R.pausedMs = 0;
    var wantScreen = R.mode === "screen" || R.mode === "window" || R.mode === "both" || R.mode === "region";
    var wantCam = R.mode === "camera" || R.mode === "both";
    var wantMic = R.mode === "voice" ? true : R.mic;
    var problems = [];
    var screenS = null, camS = null, micS = null;

    try {
      if (wantScreen) {
        screenS = await getScreen();
        R.streams.push(screenS);
      }
    } catch (e) {
      problems.push(e && e.gm ? e.message : T("الشاشة: ", "Screen: ") + ((e && (e.name === "NotAllowedError" || e.name === "SecurityError")) ? denyMsg("screen") : badName(e)));
    }
    try {
      if (wantCam) { camS = await getCam(); R.streams.push(camS); }
    } catch (e) {
      problems.push(T("الكاميرا: ", "Camera: ") + badName(e));
    }
    try {
      if (wantMic) { micS = await getMic(); R.streams.push(micS); }
    } catch (e) {
      problems.push(T("المايك: ", "Mic: ") + ((e && (e.name === "NotAllowedError" || e.name === "NotFoundError")) ? denyMsg("mic") : badName(e)));
    }

    if (!screenS && !camS && !micS) {
      if (go) go.disabled = false;
      hudHide();
      status(problems.length ? problems.join(" · ") : T("مفيش مصدر اتفتح.", "Nothing opened."), true);
      R.streams.forEach(function (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } });
      R.streams = [];
      return;
    }
    if (problems.length) status(problems.join(" · "), true);
    /* قبل ما نبدأ: لو التسجيل مش هيكون فيه صوت خالص، نقولها بصراحة */
    if (wantScreen && !micS && (!screenS || !screenS.getAudioTracks().length)) {
      var noSound = sysAudioOK()
        ? T("التسجيل ده مش هيكون فيه صوت: صوت الجهاز مش متاح والمايك مقفول. علّم «صوت المايك» قبل التسجيل.", "This recording will have no sound: system audio is unavailable and the mic is off. Tick \"Mic audio\" first.")
        : sysMsg() + " " + T("والمايك مقفول كمان — التسجيل هيطلع من غير صوت.", "The mic is off too - the recording will have no sound.");
      longNote(noSound, 8000);
    }

    /* الكاميرا وهي في وضع «شاشة + كاميرا»: بنقفل معاينة اللوحة قبل التسجيل */
    stopCamPrev();

    await countdown();

    /* نبدأ كل المسجّلات في نفس اللحظة — الفرق بينهم بالملي ثانية بيتحسب كإزاحة */
    R.t0 = now();
    R.stampNow = stamp();
    R.memBytes = 0;
    var labels = [];
    try {
      if (screenS) {
        /* الفيديو من غير الصوت: صوت النظام بيتسجل في ملف لوحده، ولو ساب الصوت
           جوه ملف الفيديو كان بيتضاعف في التصدير (مرة من الكليب ومرة من ملف الصوت) */
        var reg = null;
        if (R.region || resBox()) { try { reg = regionCanvas(screenS); } catch (e) { reg = null; } }
        if (reg) R.regionStop = reg.stop;
        var vOnly = reg ? reg.stream : new MediaStream(screenS.getVideoTracks());
        var sv = mkRec(vOnly, "video", R.mode === "window" ? "window" : "screen");
        sv.mr.start(4000); sv.startAt = now() - R.t0;
        R.recs.push(sv); labels.push(R.mode === "window" ? T("نافذة", "window") : (reg ? T("منطقة", "area") : T("شاشة", "screen")));
        var vt = screenS.getVideoTracks()[0];
        if (vt) vt.onended = function () { if (R.on && !R.stopping) stopRec("ended"); };
        /* صوت النظام لو موجود: ملف صوت لوحده */
        var au = screenS.getAudioTracks();
        if (au.length) {
          var sa = mkRec(new MediaStream(au), "audio", "system");
          sa.mr.start(4000); sa.startAt = now() - R.t0;
          R.recs.push(sa); labels.push(T("صوت النظام", "system audio"));
        } else if (R.sys && sysAudioOK()) {
          /* صوت الجهاز مطلوب ومسموح على النظام ده بس مفيش مسار صوت جاي */
          warnNoSys(!!micS);
        }
      }
      if (camS) {
        /* الكاميرا كمان بتتصغّر بالكانفس لما الدقة مطلوبة: أجهزة كتير بتقول
           إنها نفّذت المقاس وبتسلّم فريمات أكبر منه، فالكانفس بيضمن المقاس. */
        var camReg = resBox() ? regionCanvas(camS, true) : null;
        if (camReg) { R.camRegStop = camReg.stop; }
        var camSrc = camReg ? camReg.stream : camS;
        var cv = mkRec(camSrc, "video", "camera");
        cv.mr.start(4000); cv.startAt = now() - R.t0;
        R.recs.push(cv); labels.push(T("كاميرا", "camera"));
      }
      if (micS) {
        var mi = mkRec(micS, "audio", "mic");
        mi.mr.start(4000); mi.startAt = now() - R.t0;
        R.recs.push(mi); labels.push(T("مايك", "mic"));
      }
    } catch (e) {
      if (go) go.disabled = false;
      hudHide();
      status(T("فشل بدء التسجيل: ", "Could not start: ") + badName(e), true);
      R.streams.forEach(function (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (er) { } });
      R.streams = []; R.recs = [];
      return;
    }
    if (!R.recs.length) { if (go) go.disabled = false; hudHide(); return status(T("مفيش مسجّل اشتغل.", "No recorder started."), true); }

    /* فتح ملف على القرص لكل مسجّل قبل ما نبدأ (Electron بس) */
    var natD = NAT();
    if (natD && natD.open) {
      for (var di = 0; di < R.recs.length; di++) {
        var rr = R.recs[di];
        try {
          var base = "rec-" + rr.label + "-" + R.stampNow;
          R.usedNames[base] = (R.usedNames[base] || 0) + 1;
          var nmD = base + (R.usedNames[base] > 1 ? "-" + R.usedNames[base] : "") + ".webm";
          var op = await natD.open({ name: nmD });
          if (op && op.ok) rr.disk = { key: op.key, name: nmD, path: op.path || "" };
        } catch (e) { }
      }
    }
    R.on = true; R.pausedMs = 0;
    recKeysOn();
    hudShow(labels.join(" + "));
    tlChipShow(labels.join(" + "));
    R.timer = setInterval(tickPaint, 100);
    if (go) { go.disabled = false; go.classList.add("stop"); go.textContent = T("■ إيقاف التسجيل", "■ Stop"); }
    /* بنقول المقاس الحقيقي اللي بيتسجل بيه — الإعداد مش دايماً الجهاز بينفّذه */
    var realSz = "";
    try {
      for (var ri = 0; ri < R.recs.length; ri++) {
        var rk = R.recs[ri]; if (rk.kind !== "video") continue;
        var rt = rk.stream && rk.stream.getVideoTracks && rk.stream.getVideoTracks()[0];
        var rs2 = rt && rt.getSettings ? rt.getSettings() : null;
        if (rs2 && rs2.width && rs2.height) { realSz = " · " + rs2.width + "×" + rs2.height; break; }
      }
      if (!realSz && reg && reg.w && reg.h) realSz = " · " + reg.w + "×" + reg.h;
    } catch (e) { }
    status(T("بيسجّل… ", "Recording… ") + labels.join(" + ") + realSz);
    if (R.mic && micS) startMeter2(micS);
  }

  /* تحذير واضح (مش سطر حالة بيمر): رسالة طويلة + ملاحظة تفضل في اللوحة */
  function warnNoSys(hasMic) {
    var m = sysMsg();
    if (!hasMic) m += "\n" + T("وكمان المايك مقفول — التسجيل هيطلع من غير صوت خالص.", "The microphone is off too - the recording will have no sound at all.");
    status(m, true);
    longNote(m, 7000);
    var n = document.getElementById("gmrNoSys");
    if (!n) {
      var box = document.createElement("div");
      box.id = "gmrNoSys"; box.className = "gmr-warn";
      var st = document.getElementById("gmrSt");
      if (st && st.parentNode) st.parentNode.insertBefore(box, st);
    }
    var b2 = document.getElementById("gmrNoSys");
    if (b2) b2.textContent = m;
  }

  /* مؤشر المستوى أثناء التسجيل بيقرا من نفس stream المايك */
  function startMeter2(stream) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      stopMeter();
      var ctx = new AC(); R.meterCtx = ctx;
      var src = ctx.createMediaStreamSource(stream);
      var an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .75;
      src.connect(an);
      var buf = new Float32Array(an.fftSize);
      var hbar = $("#gmrHud .lvl i");
      var loop = function () {
        if (!R.meterCtx) return;
        an.getFloatTimeDomainData(buf);
        var peak = 0;
        for (var i = 0; i < buf.length; i++) { var v = buf[i] < 0 ? -buf[i] : buf[i]; if (v > peak) peak = v; }
        if (hbar) hbar.style.width = clamp(Math.sqrt(peak) * 100, 0, 100) + "%";
        R.meterRAF = requestAnimationFrame(loop);
      };
      R.meterRAF = requestAnimationFrame(loop);
    } catch (e) { }
  }

  function pauseRec() {
    if (!R.on || R.paused) return;
    R.paused = true; R.pauseAt = now();
    R.recs.forEach(function (r) { try { if (r.mr.state === "recording") r.mr.pause(); } catch (e) { } });
    var h = $("#gmrHud"); if (h) h.classList.add("pz");
    var p = $("#gmrHudP"); if (p) p.textContent = T("استكمال", "Resume");
    status(T("التسجيل متوقف مؤقتًا", "Paused"));
  }
  function resumeRec() {
    if (!R.on || !R.paused) return;
    R.pausedMs += now() - R.pauseAt;
    R.paused = false;
    R.recs.forEach(function (r) { try { if (r.mr.state === "paused") r.mr.resume(); } catch (e) { } });
    var h = $("#gmrHud"); if (h) h.classList.remove("pz");
    var p = $("#gmrHudP"); if (p) p.textContent = T("إيقاف مؤقت", "Pause");
    status(T("بيسجّل…", "Recording…"));
  }

  function stopRec(why) {
    if (!R.on || R.stopping) return;
    R.stopping = true;
    var tEnd = now();
    if (R.paused) { R.pausedMs += tEnd - R.pauseAt; R.paused = false; }
    R.on = false;
    recKeysOff();
    clearInterval(R.timer); R.timer = 0;
    var go = $("#gmrGo");
    if (go) { go.classList.remove("stop"); go.textContent = T("● ابدأ التسجيل", "● Start recording"); }
    hudHide();
    var dur = (tEnd - R.t0 - R.pausedMs) / 1000;
    var waits = R.recs.map(function (r) {
      return new Promise(function (res) {
        var done = function () { res(); };
        try {
          if (r.mr.state !== "inactive") { r.mr.onstop = done; r.mr.stop(); } else done();
        } catch (e) { done(); }
        setTimeout(done, 2500);
      });
    });
    status(T("بجهّز الملفات…", "Finishing files…"));
    Promise.all(waits).then(function () {
      finish(dur).catch(function (e) {
        status(T("فشل تجهيز الملف: ", "Could not finish: ") + String(e && e.message || e), true);
        R.stopping = false;
      });
    });
    if (why === "ended") status(T("التسجيل وقف من شريط المتصفح.", "Stopped from the browser bar."));
  }
  /* ======================================================================
   * بعد الإيقاف: الملفات → مكتبة الوسائط → التايم لاين
   * ==================================================================== */
  /* مدة فيديو MediaRecorder بتبقى null/Infinity — بنحسبها بالساعة وبنصلّح
     الـmetadata بالـseek عشان السكرول والتصدير يشتغلوا على مدة صح */
  function fixDur(el, want) {
    return new Promise(function (res) {
      try {
        if (!el) return res(false);
        if (isFinite(el.duration) && el.duration > 0 && Math.abs(el.duration - want) < 0.7) return res(true);
        var done = false;
        var fin = function () {
          if (done) return; done = true;
          try { el.ontimeupdate = null; } catch (e) { }
          try { el.currentTime = 0; } catch (e) { }
          res(isFinite(el.duration) && el.duration > 0);
        };
        el.ontimeupdate = function () { if (isFinite(el.duration) && el.duration > 0) fin(); };
        try { el.currentTime = 1e6; } catch (e) { return res(false); }
        setTimeout(fin, 1500);
      } catch (e) { res(false); }
    });
  }

  /* كليب من ملف على القرص من غير ما نحمّله في الرام */
  function mediaFromPath(m) {
    return new Promise(function (res) {
      try {
        var v = document.createElement("video");
        v.src = "file://" + m.path;
        v.preload = "auto"; v.playsInline = true;
        var done = false;
        var fin = function (ok) {
          if (done) return; done = true;
          res(ok ? { name: m.name, kind: "video", el: v, dur: m.dur, size: m.size, path: m.path, recorded: true } : null);
        };
        v.onloadeddata = function () { fin(true); };
        v.onerror = function () { fin(false); };
        setTimeout(function () { fin(!!(v.videoWidth > 0)); }, 8000);
      } catch (e) { res(null); }
    });
  }

  async function finish(dur) {
    var recs = R.recs.slice();
    R.recs = [];
    try { if (R.regionStop) { R.regionStop(); R.regionStop = null; } } catch (e) { }
    R.streams.forEach(function (s) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } });
    R.streams = [];
    stopMeter();
    dur = Math.max(0.3, +dur || 0);

    var stampNow = R.stampNow || stamp();
    var metas = [], used = R.usedNames;
    var nat = NAT();
    /* نقفل ملفات القرص بعد ما آخر قطعة تتكتب */
    for (var ci = 0; ci < recs.length; ci++) {
      var rc = recs[ci];
      if (!rc.disk) continue;
      try { if (rc.q) await rc.q; } catch (e) { }
      try {
        var cl = await nat.close({ key: rc.disk.key });
        if (cl && cl.ok) { rc.disk.path = cl.path; rc.diskBytes = cl.size; }
      } catch (e) { }
    }
    recs.forEach(function (r) {
      var blob = null;
      if (!r.diskOnly) {
        try { blob = new Blob(r.chunks, { type: (r.chunks[0] && r.chunks[0].type) || (r.kind === "video" ? "video/webm" : "audio/webm") }); }
        catch (e) { blob = null; }
        if (blob && !blob.size) blob = null;
      }
      var off = Math.max(0, (r.startAt || 0) / 1000);
      var d = Math.max(0.3, dur - off);
      var nm = (r.disk && r.disk.name) || (function () {
        var base = "rec-" + r.label + "-" + stampNow;
        used[base] = (used[base] || 0) + 1;
        return base + (used[base] > 1 ? "-" + used[base] : "") + ".webm";
      })();
      var file = null;
      if (blob) {
        try { file = new File([blob], nm, { type: blob.type || "video/webm" }); }
        catch (e) { file = blob; file.name = nm; }
      }
      var path = (r.disk && r.disk.path) || "";
      if (!file && !path) return;                       /* مفيش لا ذاكرة ولا ملف */
      metas.push({ kind: r.kind, label: r.label, name: nm, file: file, path: path, off: off, dur: d,
        size: blob ? blob.size : (r.diskBytes || 0), diskOnly: !file });
    });
    if (!metas.length) {
      R.stopping = false;
      status(T("التسجيل طلع فاضي — مفيش ملف.", "The recording came out empty."), true);
      return;
    }

    /* ١) نسخة على القرص (Electron) — عشان المشروع ما يفقدش التسجيل */
    if (nat && nat.save) {
      for (var i = 0; i < metas.length; i++) {
        try {
          if (metas[i].path) {                            /* اتكتب على القرص وهو بيتسجل */
            if (nat.fix && !metas[i].diskOnly) { try { await nat.fix(metas[i].path); } catch (e) { } }
            continue;
          }
          var ab = await metas[i].file.arrayBuffer();
          var res = await nat.save({ name: metas[i].file.name, data: ab });
          if (res && res.ok) {
            metas[i].path = res.path;
            /* لو ffmpeg موجود: نكتب مدة الملف جواه عشان إعادة استيراده تبقى صح */
            if (nat.fix) { try { await nat.fix(res.path); } catch (e) { } }
          }
        } catch (e) { }
      }
    }

    /* ٢) المكتبة (بنستخدم مسار الاستيراد بتاع البرنامج نفسه) */
    try {
      var memFiles = metas.filter(function (m) { return m.file; }).map(function (m) { return m.file; });
      if (memFiles.length && typeof importFiles === "function") await importFiles(memFiles);
    } catch (e) { }
    /* التسجيلات الكبيرة: الكليب بيتقرأ من الملف على القرص مباشرة */
    for (var pi = 0; pi < metas.length; pi++) {
      var pm = metas[pi];
      if (pm.file || !pm.path) continue;
      try {
        var mv = await mediaFromPath(pm);
        if (mv) { (S.media || (S.media = [])).push(mv); pm.media = mv; }
      } catch (e) { }
    }
    metas.forEach(function (m) {
      var mm = m.media || null;
      if (!mm) { try { mm = (S.media || []).filter(function (x) { return x.name === (m.name || (m.file && m.file.name)); }).pop() || null; } catch (e) { } }
      m.media = mm;
      if (mm) {
        mm.dur = m.dur; mm.recorded = true; mm.size = m.size;
        if (m.path) mm.path = m.path;
      }
    });

    /* ٣) تصليح مدة الفيديو */
    for (var j = 0; j < metas.length; j++) {
      if (metas[j].kind === "video" && metas[j].media && metas[j].media.el) {
        try { await fixDur(metas[j].media.el, metas[j].dur); } catch (e) { }
      }
    }

    /* ٤) التايم لاين: كل مصدر كليب في مكانه + إزاحة التزامن */
    var base = baseStart();
    var items = [];
    /* كمتازيا: كاميرا فوق شاشة = صورة صغيرة في الركن، مش فريم كامل يغطي الشاشة.
       لسه قابلة للسحب والتكبير زي أي كليب. */
    var hasScreen = metas.some(function (m) { return m.kind === "video" && m.label !== "camera"; });
    var hasCam = metas.some(function (m) { return m.kind === "video" && m.label === "camera"; });
    var pip = hasScreen && hasCam;
    metas.forEach(function (m) {
      var start = +(base + m.off).toFixed(3);
      var c = null;
      /* المسار بيتحدد قبل الإضافة: نفس اللحظة لكل المصادر، ومسار لوحده لكل واحد */
      var tid = freeTrackAt(m.kind === "video" ? "media" : "audio", start, m.dur);
      try {
        if (m.kind === "video") {
          var pv = { fit: "contain", vol: 1 };
          if (pip && m.label === "camera") { pv.sc = .3; pv.x = .18; pv.y = .79; pv.sh = 16; }
          c = addClip({
            type: "media", track: tid, el: (m.media && m.media.el) || null, file: m.file,
            name: m.file.name, mediaName: m.file.name, dur: m.dur, start: start, p: pv
          });
        } else {
          c = addClip({
            type: "audio", track: tid, buf: (m.media && m.media.buf) || null, file: m.file,
            name: m.file.name, mediaName: m.file.name, dur: m.dur, start: start,
            p: { vol: .85 }
          });
        }
      } catch (e) { }
      if (c) { c.recorded = true; items.push({ id: c.id, off: m.off }); }
    });

    var ids = items.map(function (x) { return x.id; });
    try {
      if (ids.length) {
        S.msel = ids.slice(); S.sel = ids[0];
        var lastC = clipById(ids[ids.length - 1]);
        if (lastC) revealClip(lastC);
        buildTL(); insp(); req();
      }
    } catch (e) { }

    R.last = {
      dur: dur, base: base, items: items, ids: ids,
      files: metas.map(function (m) { return { name: (m.file && m.file.name) || m.name || "", path: m.path || "", dur: m.dur, kind: m.kind, label: m.label, file: m.file }; }),
      when: Date.now()
    };
    R.lastSet = { items: items, base: base };
    R.stopping = false;

    var labels = metas.map(function (m) {
      return m.kind === "video" ? (m.label === "camera" ? T("كاميرا", "camera") : T("شاشة", "screen"))
        : (m.label === "mic" ? T("مايك", "mic") : T("صوت النظام", "system"));
    });
    status(T("اتسجّل ", "Recorded ") + fmt(dur) + " — " + labels.join(" + ") + " · " + T("نزل عند ", "placed at ") + fmt(base));
    toastIt(T("التسجيل دخل التايم لاين (", "Recording added to the timeline (") + fmt(dur) + T(")", ")"));
    paintLast();
  }

  /* ======================================================================
   * نتيجة آخر تسجيل: نقل + فتح المجلد
   * ==================================================================== */
  function paintLast() {
    var box = $("#gmrLast"); if (!box) return;
    var L = R.last;
    if (!L) { box.classList.remove("on"); box.innerHTML = ""; return; }
    box.classList.add("on");
    var files = L.files || [];
    var path = (files.filter(function (f) { return f.path; })[0] || {}).path || "";
    var h = '<div class="r1"><span>' + T("آخر تسجيل: ", "Last: ") + fmt(L.dur) + "</span>" +
      '<span style="color:#9aa2ac;font-size:10.5px;direction:ltr">' + (files.length > 1 ? files.length + " files" : "") + "</span></div>";
    h += '<div class="r2"><button id="gmrMvH">' + T("عند المؤشر", "At playhead") + "</button>" +
      '<button id="gmrMvE">' + T("في الآخر", "At end") + "</button>" +
      (path ? '<button id="gmrMvO">' + T("افتح المجلد", "Open folder") + "</button>" : '<button id="gmrDl">' + T("تنزيل الملف", "Download file") + "</button>") + "</div>";
    box.innerHTML = h;
    /* في نسخة المتصفح مفيش حفظ على القرص، فبنخلي المستخدم ينزّل ملف التسجيل بنفسه */
    var dl = $("#gmrDl");
    if (dl) dl.onclick = function () {
      var fs2 = (R.last && R.last.files || []).filter(function (f) { return f.file; });
      fs2.forEach(function (f, i) {
        setTimeout(function () {
          try {
            var u = URL.createObjectURL(f.file), a = document.createElement("a");
            a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
          } catch (e) { }
        }, i * 250);
      });
      toastIt(T("بننزّل " + fs2.length + " ملف", "Downloading " + fs2.length + " file(s)"));
    };
    var mv = $("#gmrMvH"); if (mv) mv.onclick = function () { moveSet(curT()); };
    var me = $("#gmrMvE"); if (me) me.onclick = function () { moveSet(endT()); };
    var mo = $("#gmrMvO"); if (mo) mo.onclick = function () { var n = NAT(); if (n && n.reveal) n.reveal(path); };
  }

  function moveSet(to) {
    var S2 = R.lastSet; if (!S2 || !S2.items.length) return;
    to = Math.max(0, +to || 0);
    try { if (typeof snap === "function") snap(); } catch (e) { }
    var end = 0;
    S2.items.forEach(function (it) {
      var c = null;
      try { c = clipById(it.id); } catch (e) { }
      if (!c) return;
      c.start = +(to + it.off).toFixed(3);
      var e = c.start + (+c.dur || 0);
      if (e > end) end = e;
    });
    try {
      if (end > (S.dur || 0)) S.dur = Math.ceil(end);
      S.msel = S2.items.map(function (x) { return x.id; });
      buildTL(); insp(); req();
      var lc = clipById(S2.items[S2.items.length - 1].id); if (lc) revealClip(lc);
    } catch (e) { }
    S2.base = to; R.last.base = to;
    toastIt(T("التسجيل اتنقل لـ ", "Moved to ") + fmt(to));
  }

  /* ======================================================================
   * زر الشريط العلوي + الاختصارات
   * ==================================================================== */
  function btnHtml() {
    return '<span class="tb-ic"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"/></svg></span>' +
      '<span class="tb-lbl">' + T("تسجيل", "Record") + "</span>";
  }
  function mountButton() {
    var top = document.getElementById("top");
    if (!top) return;
    var b = document.getElementById("bRec");
    if (!b) {
      b = document.createElement("button");
      b.id = "bRec";
      b.type = "button";
      b.className = "tb-b";
      b.innerHTML = btnHtml();
      b.title = T("تسجيل الشاشة أو النافذة أو الكاميرا (Ctrl+Shift+R)", "Record screen, window or camera (Ctrl+Shift+R)");
      b.setAttribute("aria-label", b.title);
      b.dataset.tip = T("تسجيل", "Record");
      b.onclick = function (e) { e.preventDefault(); togglePanel(); };
    }
    var host = document.querySelector('#uTopBar .tb-g[data-g="إضافة"]') || document.getElementById("uTopBar") || top;
    if (b.parentElement !== host) host.insertBefore(b, host.firstChild);
  }
  function watchTop() {
    try {
      var mo = new MutationObserver(function () { if (!document.getElementById("bRec")) mountButton(); });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) { }
  }

  function boot() {
    injectCss();
    loadPrefs();
    mountButton();
    watchTop();
    /* المسجّل القديم (b1.js): نوجّه زراره واختصاره للوحة الجديدة بدل ما يفتح لوحته */
    try { if (window.REC) window.REC.open = openPanel; } catch (e) { }
    window.addEventListener("keydown", function (e) {
      var k = (e.key || "").toLowerCase();
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && k === "r") { e.preventDefault(); togglePanel(); return; }
      if (e.key === "F9" && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) {
        e.preventDefault();
        if (R.on) stopRec(); else { openPanel(); startRec(); }
      }
      if (e.key === "Escape" && R.on && !e.defaultPrevented) { /* Esc مش بيوقف — عشان مايتلغيش بالغلط */ }
    }, true);
    /* لو الشاشة اتقفلت من شريط المتصفح أو الصفحة اتخفت */
    window.addEventListener("beforeunload", function () { if (R.on) { try { stopRec(); } catch (e) { } } });
  }

  window.GMREC = {
    open: openPanel, close: closePanel, toggle: togglePanel,
    regionPx: regionPx, denyMsg: denyMsg,
    start: startRec, stop: stopRec, pause: pauseRec, resume: resumeRec,
    moveLast: moveSet, state: R,
    get last() { return R.last; }
  };

  /* اختصارات من خلال سجل اختصارات البرنامج نفسه (gm-keys): قبل التسجيل مفيش
     أي تدخّل — بنضيف أمر الإيقاف على Esc وقت التسجيل بس ونشيله بعده،
     وبنلفّ أمر «تشغيل» عشان مسافة توقف/تستكمل التسجيل بدل ما تشغّل المعاينة. */
  function recKeysOn() {
    try {
      var K = window.KEYS; if (!K || !K.list) return;
      if (K.list.some(function (c) { return c.id === "recStop"; })) return;
      K.list.unshift({
        id: "recStop", group: "rec", label: T("إيقاف التسجيل", "Stop recording"), def: ["Escape"],
        run: function () { if (R.on) stopRec("esc"); }
      });
      var play = null;
      for (var i = 0; i < K.list.length; i++) if (K.list[i].id === "play") { play = K.list[i]; break; }
      if (play && !play.__recWrap) {
        play.__recWrap = 1;
        var orig = play.run;
        play.run = function () {
          if (R.on) { if (R.paused) resumeRec(); else pauseRec(); return; }
          return orig.apply(this, arguments);
        };
      }
    } catch (e) { }
  }
  function recKeysOff() {
    try {
      var K = window.KEYS; if (!K || !K.list) return;
      for (var i = K.list.length - 1; i >= 0; i--) if (K.list[i].id === "recStop") K.list.splice(i, 1);
    } catch (e) { }
  }

  /* اختصارات وقت التسجيل بس: Esc يوقف، ومسافة توقف مؤقت/استكمال.
     مش بنلمس أي كيبورد غير والتسجيل شغال، وبنستثني الكتابة في الحقول. */
  window.addEventListener("keydown", function (e) {
    try {
      if (!R.on) return;
      var t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); stopRec("esc"); }
      else if (e.code === "Space" || e.key === " ") { e.preventDefault(); e.stopPropagation(); if (R.paused) resumeRec(); else pauseRec(); }
    } catch (er) { }
  }, true);   /* على window بـcapture: بيسبق اختصارات البرنامج (مسافة = تشغيل) */
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  setTimeout(boot, 1200);   /* الشريط العلوي بيتبني بعد التحميل في ui16 */
})();
