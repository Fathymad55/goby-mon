/* ===== لوحة «كل الأدوات والمكتبات» — قائمة ثابتة على يمين الواجهة =====
   الهدف: كل أداة استوديو وكل مكتبة تتفتح بضغطة واحدة من غير قوايم متداخلة.
   الكمبيوتر: زر على الحرف اليمين + لوحة بتفتح من اليمين.
   الموبايل: نفس اللوحة بتاخد عرض الشاشة (درج من اليمين). */
(function () {
  if (window.__ALLNAV) return;
  window.__ALLNAV = 1;
  var LIBIC = {stock:"palette",tmpl:"cube",vfx:"sparkle",bg:"camera",text:"scroll",shape:"cube",trans:"link",an:"wave",filt:"snow",lk:"brush",fx:"magic",afx:"sparkle",sfx:"speaker",af:"speaker",flags:"star",icons:"brush",tts:"mic",cap:"note",wb:"pen",mg:"compass",quran:"note",media:"film"};
  function ic(n,s){try{return (window.IG||window.ICON||function(){return ""})(n,s||16)}catch(e){return ""}}
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  var CSS = ''
  + '#anvBtn{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:9380;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 5px;border-radius:12px 0 0 12px;border:1px solid #ffffff2e;border-right:none;'
  + 'background:linear-gradient(180deg,#2a3358,#151b30);color:#dfe8ff;cursor:pointer;font:700 11.5px/1 inherit;white-space:nowrap}'
  + '#anvBtn:hover{background:linear-gradient(180deg,#33406e,#1a2340);color:#fff;opacity:1}'
  + '#anvBtn .anv-b-ic{font-size:0;line-height:0}'
  + '@media (max-width:760px){#anvBtn{padding:0;width:44px;height:44px;justify-content:center;border-radius:14px;border-right:1px solid #ffffff2e;right:6px}#anvBtn .anv-tx{display:none}}'
  + '#anvBd{position:fixed;inset:0;background:#0009;z-index:9390;opacity:0;pointer-events:none;transition:opacity .16s}'
  + 'body.anv-on #anvBd{opacity:1;pointer-events:auto}'
  + '#anvDrw{position:fixed;top:0;bottom:0;right:0;width:min(390px,92vw);z-index:9400;display:flex;flex-direction:column;'
  + 'background:linear-gradient(170deg,#1b2238,#0e1322);border-left:1px solid #ffffff24;box-shadow:-18px 0 50px #000a;'
  + 'transform:translateX(103%);transition:transform .18s ease-out;direction:rtl;color:#e7eeff}'
  + 'body.anv-on #anvDrw{transform:none}'
  + '#anvDrw .anv-hd{display:flex;align-items:center;gap:8px;padding:12px 12px 8px;border-bottom:1px solid #ffffff14}'
  + '#anvDrw .anv-hd b{font-size:14px}'
  + '#anvDrw .anv-x{margin-inline-start:auto;width:30px;height:30px;border-radius:9px;border:1px solid #ffffff2a;background:#0c1220;color:#cfe0ff;cursor:pointer;font-size:16px;line-height:1}'
  + '#anvDrw .anv-q{padding:10px 12px 6px}'
  + '#anvDrw .anv-q input{width:100%;padding:9px 11px;border-radius:11px;background:#0b1120;border:1px solid #ffffff26;color:#fff;font:inherit;font-size:13px}'
  + '#anvDrw .anv-bd{flex:1;overflow:auto;padding:4px 12px 16px}'
  + '#anvDrw .anv-sec{display:flex;align-items:center;gap:6px;margin:12px 0 6px;font-size:12px;font-weight:800;color:#9fb4dd}'
  + '#anvDrw .anv-sec i{flex:1;height:1px;background:#ffffff17}'
  + '#anvDrw .anv-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}'
  + '#anvDrw .anv-it{display:flex;align-items:center;gap:7px;padding:8px 9px;border-radius:11px;border:1px solid #ffffff1f;background:#ffffff08;color:#e7eeff;cursor:pointer;text-align:right;font:inherit;font-size:12px;line-height:1.25}'
  + '#anvDrw .anv-it:hover{background:#ffffff16;border-color:#ffffff3a}'
  + '#anvDrw .anv-it svg{flex:none;opacity:.9}'
  + '#anvDrw .anv-it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}'
  + '#anvDrw .anv-empty{padding:14px;color:#8b9bb8;font-size:12px}'
  + '@media (max-width:760px){#anvBtn{padding:10px 5px;font-size:10px}#anvDrw{width:94vw}#anvDrw .anv-grid{grid-template-columns:1fr}}';
  var st = document.createElement("style"); st.id = "anvCss"; st.textContent = CSS; document.head.appendChild(st);

  var rail = document.createElement("button");
  rail.id = "anvBtn"; rail.type = "button"; rail.title = "كل الأدوات والمكتبات";
  rail.innerHTML = '<span class="anv-b-ic">' + ic("sliders", 18) + '</span><span class="anv-tx">الأدوات</span>';
  var bd = document.createElement("div"); bd.id = "anvBd";
  var drw = document.createElement("div"); drw.id = "anvDrw";
  drw.innerHTML = '<div class="anv-hd"><b>كل الأدوات والمكتبات</b><span id="anvCnt" style="font-size:11px;color:#9fb4dd"></span><button class="anv-x" id="anvX" title="إغلاق">✕</button></div>'
    + '<div class="anv-q"><input id="anvQ" placeholder="ابحث باسم الأداة أو المكتبة…" autocomplete="off"></div>'
    + '<div class="anv-bd"><div id="anvTools"></div><div id="anvLibs"></div></div>';

  function tools() { try { return (window.STC && STC.list()) || []; } catch (e) { return []; } }
  function libs() { try { return window.LIBTABS || []; } catch (e) { return []; } }

  function render(q) {
    q = (q || "").trim().toLowerCase();
    var T = tools(), L = libs();
    var tl = T.filter(function (t) { return !q || ((t.name || "") + " " + (t.cat || "") + " " + t.id).toLowerCase().indexOf(q) >= 0; });
    var ll = L.filter(function (x) { return !q || String(x[1] || "").toLowerCase().indexOf(q) >= 0; });
    var byCat = {}, order = [];
    tl.forEach(function (t) { var c = t.cat || "أدوات"; if (!byCat[c]) { byCat[c] = []; order.push(c); } byCat[c].push(t); });
    var h = '<div class="anv-sec">الأدوات <span style="opacity:.7">' + tl.length + ' من ' + T.length + '</span><i></i></div>';
    if (!tl.length) h += '<div class="anv-empty">مفيش أداة بالاسم ده</div>';
    order.forEach(function (c) {
      h += '<div style="margin:6px 0 3px;font-size:11px;color:#8fa4cc">' + esc(c) + '</div><div class="anv-grid">'
        + byCat[c].map(function (t) {
          var icon = (t.icon && String(t.icon).indexOf("<svg") === 0) ? t.icon : ic("sparkle", 16);
          return '<button class="anv-it" data-tool="' + esc(t.id) + '" title="' + esc((t.desc || t.name || "")) + '">' + icon + '<span>' + esc(t.name || t.id) + '</span></button>';
        }).join("") + '</div>';
    });
    h += '<div class="anv-sec">المكتبات <span style="opacity:.7">' + ll.length + '</span><i></i></div>';
    if (!ll.length) h += '<div class="anv-empty">مفيش مكتبة بالاسم ده</div>';
    h += '<div class="anv-grid">' + ll.map(function (x) {
      return '<button class="anv-it" data-lib="' + esc(x[0]) + '">' + ic(LIBIC[x[0]] || "sparkle", 16) + '<span>' + esc(x[1]) + '</span></button>';
    }).join("") + '</div>';
    h += '<div class="anv-sec">كمان<i></i></div><div class="anv-grid">'
      + '<button class="anv-it" data-lib="__studio">' + ic("compass", 16) + '<span>استوديو الأدوات</span></button>'
      + '<button class="anv-it" data-lib="__fonts">' + ic("note", 16) + '<span>الخطوط</span></button>'
      + '</div>';
    var tb = document.getElementById("anvTools"), lb = document.getElementById("anvLibs");
    if (tb && lb) { tb.innerHTML = h; lb.innerHTML = ""; }
    var cnt = document.getElementById("anvCnt");
    if (cnt) cnt.textContent = T.length + ' أداة · ' + L.length + ' مكتبة';
  }

  function open() { place(); render(document.getElementById("anvQ") ? document.getElementById("anvQ").value : ""); document.body.classList.add("anv-on"); }
  function close() { document.body.classList.remove("anv-on"); }

  document.body.appendChild(rail); document.body.appendChild(bd); document.body.appendChild(drw);
  /* الزر بيلزق على الحرف الشمال للمكتبة (اللي على يمين الشاشة) عشان ميغطيش شبكة الخامات */
  function place(){
    try{
      var lib=document.getElementById("lib");
      if(!lib){ rail.style.right="0px"; return; }
      var r=lib.getBoundingClientRect();
      if(!r.width||r.left<=0||r.left>innerWidth-40){ rail.style.right="0px"; return; }
      rail.style.right=Math.max(0,Math.round(innerWidth-r.left+2))+"px";
    }catch(e){ rail.style.right="0px"; }
  }
  window.addEventListener("resize",place); place(); setTimeout(place,800); setTimeout(place,2500);
  rail.onclick = function () { if (document.body.classList.contains("anv-on")) close(); else open(); };
  bd.onclick = close;
  drw.addEventListener("pointerdown", function (e) { e.stopPropagation(); }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  document.getElementById("anvX").onclick = close;
  document.getElementById("anvQ").oninput = function () { render(this.value); };

  drw.addEventListener("click", function (e) {
    var b = e.target.closest(".anv-it"); if (!b) return;
    var tid = b.getAttribute("data-tool"), lid = b.getAttribute("data-lib");
    close();
    if (tid) {
      try { if (window.STU && STU.open) STU.open(); } catch (err) {}
      setTimeout(function () { try { STU.openTool(tid); } catch (err) {} }, 260);
      return;
    }
    if (lid === "__studio") { try { STU.open(); } catch (err) {} return; }
    if (lid === "__fonts") {
      var ok = false; try { ok = window.openFonts && window.openFonts(); } catch (err) {}
      if (!ok) { try { window.openLibTab && window.openLibTab("text"); } catch (err) {} try { if (window.toast) toast("اختار كليب نص الأول عشان تفتح الخطوط"); } catch (err) {} }
      return;
    }
    if (lid) { try { window.openLibTab && window.openLibTab(lid); } catch (err) {} }
  });

  /* الأعداد بتتحسب أول ما الأداة تفتح، والأدوات بتحمّل بالكسل فبنحدّث عند أول فتح */
  setTimeout(function () { try { render(""); } catch (e) {} }, 2500);
  window.ALLNAV = { open: open, close: close, render: render };
})();
