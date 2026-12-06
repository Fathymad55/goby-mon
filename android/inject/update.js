/* Goby mon Android shell: in-app update check + font bridge.
   Injected after page load by MainActivity; __VER__ is replaced with the APK's versionName. */
(function () {
  var BUNDLED = "__VER__";
  if (window.__gobyApk) return;
  window.__gobyApk = 1;

  function cmp(a, b) {
    a = String(a || "0").split(".");
    b = String(b || "0").split(".");
    for (var i = 0; i < 3; i++) {
      var x = parseInt(a[i] || "0", 10) || 0;
      var y = parseInt(b[i] || "0", 10) || 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }

  function mk(tag, css, txt) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  }

  var bar = null;
  function showBar(v, url) {
    if (bar) { try { bar.remove(); } catch (e) {} }
    bar = mk("div", "position:fixed;left:50%;transform:translateX(-50%);top:6px;max-width:min(92vw,440px);" +
      "z-index:2147483000;background:#1c1f2b;border:1px solid #6c8cff;border-radius:14px;padding:8px 10px;" +
      "display:flex;gap:8px;align-items:center;direction:rtl;font-family:Cairo,Tajawal,system-ui,sans-serif;" +
      "color:#e8eaf6;box-shadow:0 10px 30px #000b");
    var info = mk("div", "flex:1;min-width:0;line-height:1.45;font-size:13px");
    var wide = (window.innerWidth || 0) >= 480;
    info.innerHTML = "نسخة جديدة: <b style=\"color:#9db1ff\">" + v + "</b>" +
      (wide ? "<div style=\"font-size:11px;color:#8a90ad\">بتتثبت فوق القديمة، ومشاريعك هتفضل زي ما هي</div>" : "");
    var sub = info.querySelector("div");
    var go = mk("button", "border:0;border-radius:12px;padding:10px 16px;background:#6c8cff;color:#fff;" +
      "font-weight:700;font-family:inherit;font-size:13px", "تحديث");
    var x = mk("button", "border:0;background:transparent;color:#8a90ad;font-size:18px;line-height:1;padding:2px 6px", "\u00d7");
    window.__apkProgress = function (p) { go.textContent = "بينزل " + p + "%"; };
    window.__apkDone = function () { go.textContent = "التثبيت اتفتح"; go.disabled = true; };
    window.__apkError = function (m) {
      go.disabled = false;
      go.textContent = "تحديث";
      if (sub) sub.textContent = "التحميل فشل: " + m + " — جرّب تاني";
    };
    go.onclick = function () {
      go.disabled = true;
      go.textContent = "بيبدأ...";
      if (sub) sub.textContent = "بينزل في الخلفية، التثبيت هيفتح لوحده";
      try { window.AndroidApp.downloadUpdate(url, v); }
      catch (e) { go.disabled = false; go.textContent = "تحديث"; if (sub) sub.textContent = "مش قادر يبدأ التحميل"; }
    };
    x.onclick = function () {
      try { localStorage.setItem("goby.apkSkip", v); } catch (e) {}
      try { bar.remove(); } catch (e) {}
      bar = null;
    };
    bar.appendChild(info);
    bar.appendChild(go);
    bar.appendChild(x);
    (document.body || document.documentElement).appendChild(bar);
  }

  /* fonts picked in the Android file picker arrive here */
  window.__androidFonts = function (list) {
    if (!list || !list.length) return;
    (function () {
      var i = 0, ok = 0;
      function step() {
        if (i >= list.length) {
          try { if (window.toast) toast("خطوط اتحملت: " + ok + " من " + list.length); } catch (e) {}
          try { if (window.insp) insp(); } catch (e) {}
          return;
        }
        var f = list[i++];
        try {
          var ff = new FontFace(f.name, "url(" + f.data + ")");
          ff.load().then(function (face) {
            try { document.fonts.add(face); } catch (e) {}
            try {
              if (window.S && S.fonts && S.fonts.indexOf(f.name) < 0) S.fonts.push(f.name);
            } catch (e) {}
            ok++;
            step();
          }).catch(function () { step(); });
        } catch (e) { step(); }
      }
      step();
    })();
  };


  /* every export that saves through an <a download> blob must reach the phone */
  function saveViaAndroid(href, name) {
    fetch(href).then(function (r) { return r.blob(); }).then(function (blob) {
      var type = blob.type || "application/octet-stream";
      if (!window.AndroidApp || !window.AndroidApp.beginSave(name, type)) {
        try { if (window.toast) toast("مش قادر يبدأ الحفظ"); } catch (e) {}
        return;
      }
      var CH = 3 * 512 * 1024;
      var o = 0;
      function step() {
        if (o >= blob.size) {
          var where = null;
          try { where = window.AndroidApp.finishSave(); } catch (e) {}
          try { if (window.toast) toast(where ? "اتحفظ: " + where : "الحفظ فشل"); } catch (e) {}
          return;
        }
        var fr = new FileReader();
        fr.onload = function () {
          try {
            var s = String(fr.result || "");
            window.AndroidApp.appendChunk(s.substring(s.indexOf(",") + 1));
          } catch (e) {}
          o += CH;
          step();
        };
        fr.onerror = function () { try { window.AndroidApp.cancelSave(); } catch (e) {} };
        fr.readAsDataURL(blob.slice(o, o + CH));
      }
      step();
    }).catch(function (e) {
      try { if (window.toast) toast("الحفظ فشل: " + e); } catch (e2) {}
    });
  }

  (function () {
    var proto = window.HTMLAnchorElement && HTMLAnchorElement.prototype;
    if (!proto || proto.__gobyHooked) return;
    proto.__gobyHooked = 1;
    var orig = proto.click;
    proto.click = function () {
      try {
        var name = this.getAttribute("download") || this.download || "";
        var href = this.href || "";
        if (name && window.AndroidApp && (href.indexOf("blob:") === 0 || href.indexOf("data:") === 0)) {
          saveViaAndroid(href, name);
          return;
        }
      } catch (e) {}
      return orig.apply(this, arguments);
    };
  })();

  /* the shell asks the network itself (no CORS in the way) and calls this */
  window.__gobyUpdate = function (v, url) {
    if (!v || !url) return;
    if (cmp(v, BUNDLED) <= 0) return;
    var skipped = null;
    try { skipped = localStorage.getItem("goby.apkSkip"); } catch (e) {}
    if (skipped === v) return;
    showBar(v, url);
  };
})();
