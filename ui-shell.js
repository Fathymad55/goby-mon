/* ui-shell.js — عمود المكتبة الجديد + تخطيط كمتازيا.
   العمود بقى حاوية واحدة (#uisLib) بتملك كل حاجة: البحث، الشجرة، رأس مكتبة الوسائط،
   صف الاستيراد، والشبكة. لوحة المكتبة القديمة (#lib) بتتخفي بالكامل، وأبناؤها
   (#medialib, #igBtn, #grid) بيتنقلوا جوّه الحاوية الجديدة بنفس عناصرهم، فسلوك
   التطبيق نفسه ما بيتغيّرش — الشجرة والشبكة بيضغطوا على نفس الأزرار الأصلية. */
(function(){
 window.__uis=1;
 window.GOBY_TL_LTR=1;
 try{
  if(document.getElementById("uisLib"))return;

  var byKey={},TABS=[],startKey="media";
  [].slice.call(document.querySelectorAll("#tabs button")).forEach(function(b){
   if(b.dataset&&b.dataset.t){if(!byKey[b.dataset.t])TABS.push(b.dataset.t);byKey[b.dataset.t]=b}
   if(b.dataset&&b.dataset.t&&/(^|\s)on(\s|$)/.test(b.className))startKey=b.dataset.t;
  });

  var CATS=[
   ["وسائط","Media",["media","stock","bg"]],
   ["عناصر وتعليقات","Annotations",["text","shape","icons","flags","quran","wb"]],
   ["انتقالات","Transitions",["trans"]],
   ["حركة وسلوك","Behaviours",["an","mg","tmpl","lk"]],
   ["مؤثرات بصرية","Visual FX",["filt","fx","vfx"]],
   ["مؤثرات صوتية","Audio FX",["sfx","af","afx"]],
   ["كاميرا ومؤشر","Camera",[]],
   ["كابشن","Captions",["cap","tts"]]
  ];

  /* ---------- تخطيط ---------- */
  function applyLayout(){
   var app=document.getElementById("app");if(!app)return;
   try{
    app.style.setProperty("grid-template-areas","'top top top' 'tabs tabs tabs' 'lib prev insp' 'tl tl tl'","important");
    app.style.setProperty("grid-template-columns","300px minmax(0px,1fr) 340px","important");
    app.style.setProperty("grid-template-rows","44px 0 minmax(0,1fr) 40vh","important");
    var tl=document.getElementById("tl");if(tl)tl.style.setProperty("direction","ltr","important");
    var nm=document.getElementById("names");
    if(nm){nm.style.setProperty("order","0","important");nm.style.setProperty("direction","rtl","important");nm.style.setProperty("width","232px","important");nm.style.setProperty("min-width","232px","important")}
    ["scroll","ruler","lanes"].forEach(function(id){var e=document.getElementById(id);if(e)e.style.setProperty("direction","ltr","important")});
    var lib=document.getElementById("lib");if(lib)lib.style.setProperty("display","none","important");
    var tabsEl=document.getElementById("tabs");if(tabsEl)tabsEl.style.setProperty("display","none","important");
    var insp=document.getElementById("insp");
    if(insp){insp.classList.remove("mob");insp.style.setProperty("overflow-y","auto","important");insp.style.setProperty("padding-bottom","18px","important")}
    var anv=document.getElementById("anvBtn");if(anv)anv.style.setProperty("display","none","important");
    var shell=document.getElementById("uisLib");if(shell)shell.style.setProperty("grid-area","lib","important");
    fitRows();
   }catch(e){window.__uisErr2=String((e&&e.message)||e)}
  }

  /* ارتفاع الشجرة والشبكة = مضاعف صف كامل، فمافيش صف أو كارت مقصوص */
  function fitRows(){
   var shell=document.getElementById("uisLib");if(!shell)return;
   var q=document.getElementById("uisQ"),tree=document.getElementById("uisTree"),
       mh=document.getElementById("uisMediaHdr"),mb=document.getElementById("uisMediaBody"),
       ig=document.getElementById("igBtn"),gw=document.getElementById("uisGridWrap");
   if(!q||!tree||!gw)return;
   var H=shell.clientHeight;if(!H)return;
   var fixed=(q.offsetHeight||0)+(mh?mh.offsetHeight:0)+(ig?ig.offsetHeight:0)+14;
   if(mb&&mb.classList.contains("open"))fixed+=(mb.offsetHeight||0);
   var avail=H-fixed;if(avail<160)avail=160;
   /* زي الموكاب: الشجرة هي العمود، والمكتبة والشبكة شرايط صغيرة تحتها */
   var gH=96;
   gw.style.setProperty("height",gH+"px","important");
   var tH=Math.max(140,avail-gH-6);
   tree.style.setProperty("height",tH+"px","important");
  }

  applyLayout();
  function redrawTL(){try{if(typeof buildTL==="function")buildTL()}catch(e){}}
  window.addEventListener("load",function(){setTimeout(redrawTL,400);setTimeout(redrawTL,1200)});
  setTimeout(redrawTL,900);
  window.addEventListener("load",function(){applyLayout();setTimeout(applyLayout,600);setTimeout(applyLayout,1500)});
  setInterval(applyLayout,1200);

  /* ---------- الحاوية ---------- */
  var app=document.getElementById("app");
  var legacy=document.getElementById("lib");
  if(!app)return;

  var shell=document.createElement("div");
  shell.id="uisLib";
  shell.style.cssText="grid-area:lib;display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;gap:6px;padding:6px 6px 8px;direction:rtl";

  var q=document.createElement("input");
  q.id="uisQ";q.className="uic-q";q.placeholder="🔍 ابحث في كل الأقسام…";
  shell.appendChild(q);

  var host=document.createElement("div");
  host.id="uisTree";
  host.style.cssText="flex:0 0 auto;min-height:88px;overflow:auto;border:1px solid #ffffff14;border-radius:10px;background:#0d121b";
  shell.appendChild(host);

  var res=document.createElement("div");res.className="uic-res";res.style.display="none";host.appendChild(res);

  var mh=document.createElement("button");
  mh.id="uisMediaHdr";mh.type="button";
  mh.style.cssText="flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #ffffff1f;border-radius:10px;background:#131a26;color:#cfe0ff;font:700 11px CairoSB,sans-serif;cursor:pointer;direction:rtl;text-align:start";
  mh.innerHTML="<span style='flex:1'>مكتبة الوسائط</span><b id='uisMediaCaret' style='font-size:11px'>▾</b>";
  shell.appendChild(mh);

  var mbody=document.createElement("div");
  mbody.id="uisMediaBody";
  mbody.style.cssText="flex:0 0 auto;max-height:150px;overflow:auto;display:none";
  shell.appendChild(mbody);

  var gw=document.createElement("div");
  gw.id="uisGridWrap";
  gw.style.cssText="flex:0 0 auto;min-height:88px;overflow:auto;border:1px solid #ffffff14;border-radius:10px;background:#0d121b";
  shell.appendChild(gw);

  app.appendChild(shell);

  /* نقل العناصر الأصلية جوّه الحاوية الجديدة (نفس العناصر = نفس السلوك) */
  var ml=document.getElementById("medialib");if(ml){ml.style.setProperty("position","static","important");mbody.appendChild(ml)}
  var ig=document.getElementById("igBtn");if(ig){ig.style.setProperty("display","","important");shell.appendChild(ig)}
  var grid=document.getElementById("grid");
  if(grid){
   grid.style.cssText="position:static!important;width:auto!important;height:auto!important;max-height:none!important;overflow:visible!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;padding:6px!important;z-index:auto!important;top:auto!important;bottom:auto!important;left:auto!important;right:auto!important";
   gw.appendChild(grid);
  }
  if(legacy)legacy.style.setProperty("display","none","important");

  mh.onclick=function(){
   var open=mbody.style.display!=="none";
   mbody.style.display=open?"none":"block";
   mbody.classList.toggle("open",!open);
   document.getElementById("uisMediaCaret").textContent=open?"▾":"▴";
   fitRows();
  };

  /* ---------- الشجرة ---------- */
  var ITEMS={},done={};
  function readGrid(k){
   var g=document.getElementById("grid");if(!g)return [];
   var a=[].slice.call(g.querySelectorAll(".it")).map(function(e){
    var s=e.querySelector("span"),bd=e.querySelector(".itb");
    return {n:((s?s.textContent:e.textContent)||"").trim(),b:bd?(bd.textContent||"").trim():""};
   });
   ITEMS[k]=a;done[k]=1;return a;
  }
  function tabName(k){var b=byKey[k];return b?((b.textContent||"").trim()||k):k}
  function harvest(k,cb){
   if(done[k])return cb(ITEMS[k]||[]);
   var b=byKey[k];if(!b)return cb([]);
   try{b.click()}catch(e){return cb([])}
   setTimeout(function(){cb(readGrid(k))},420);
  }
  function harvestAll(cb){
   var ks=TABS.filter(function(k){return !done[k]}),i=0;
   (function step(){
    if(i>=ks.length)return cb();
    var k=ks[i++];
    try{byKey[k].click()}catch(e){}
    setTimeout(function(){readGrid(k);step()},300);
   })();
  }
  function openItem(k,i){
   var b=byKey[k];if(!b)return;
   b.click();
   setTimeout(function(){
    var a=[].slice.call(document.querySelectorAll("#grid .it")),el=a[i];
    if(el){el.scrollIntoView({block:"center"});el.click()}
   },300);
  }
  function cam2d(){
   try{
    CAM.mount();CAM.ui();
    var p=document.getElementById("camP");
    if(p){p.scrollIntoView({block:"center"});p.style.outline="2px solid #38bdf8";setTimeout(function(){p.style.outline=""},1800)}
   }catch(e){}
  }
  function clickNamed(txt){
   harvestAll(function(){
    for(var k in ITEMS){var a=ITEMS[k];for(var i=0;i<a.length;i++){if(a[i].n.indexOf(txt)>=0){openItem(k,i);return}}}
    if(window.toast)toast("مالقيتش «"+txt+"» في المكتبة");
   });
  }
  var CAMITEMS=[
   ["كاميرا 2D — لوحة الكاميرا",cam2d],
   ["كاميرا 3D (أداة استوديو)",function(){clickNamed("كاميرا 3D")}],
   ["SmartFocus (بييجي مع خطوة الكاميرا)",function(){cam2d();if(window.toast)toast("SmartFocus لسه — هيتعمل في خطوة الكاميرا")}]
  ];

  function row(txt,fn,tag,badge){
   var it=document.createElement("button");it.type="button";it.className="uic-i";
   if(badge){var bd=document.createElement("i");bd.className="uic-bdg";bd.textContent=badge;it.appendChild(bd)}
   if(tag){var s=document.createElement("small");s.className="uic-cat";s.textContent=tag;it.appendChild(s)}
   var sp=document.createElement("span");sp.textContent=txt;it.appendChild(sp);
   it.onclick=function(){
    [].slice.call(host.querySelectorAll(".uic-i.on")).forEach(function(x){x.classList.remove("on")});
    it.classList.add("on");
    try{fn()}catch(e){}
   };
   return it;
  }
  function group(label,en,keys,extra){
   var g=document.createElement("div");g.className="uic-g";
   var h=document.createElement("div");h.className="uic-h";
   h.innerHTML="<span>"+label+"</span><span style='color:#7d8595;font-size:10px'>"+en+"</span><i>…</i>";
   var b=document.createElement("div");b.className="uic-b";
   var filled=false;
   function setCount(){var n=b.querySelectorAll(".uic-i").length;h.querySelector("i").textContent=n}
   function fill(){
    (extra||[]).forEach(function(it){b.appendChild(row(it[0],it[1],"كاميرا",""))});
    if(extra)setCount();
    var pending=keys.length;
    if(!pending)return;
    keys.forEach(function(k){
     var sub=document.createElement("div");sub.className="uic-tab";sub.textContent=tabName(k);b.appendChild(sub);
     var box=document.createElement("div");box.className="uic-box";b.appendChild(box);
     harvest(k,function(list){
      if(!list.length){var e=document.createElement("div");e.className="uic-empty";e.textContent="فاضي";box.appendChild(e)}
      list.slice(0,60).forEach(function(it,i){box.appendChild(row(it.n,function(){openItem(k,i)},null,it.b))});
      if(list.length>60){
       var m=document.createElement("button");m.type="button";m.className="uic-more";
       m.textContent="+"+(list.length-60)+" كمان — افتح المكتبة";
       m.onclick=function(){byKey[k].click()};
       box.appendChild(m);
      }
      if(--pending===0)setCount();
     });
    });
   }
   g._fill=fill;g._keys=keys;g._extra=extra||[];
   h.onclick=function(){g.classList.toggle("open");if(g.classList.contains("open")&&!filled){filled=true;fill()}};
   g.appendChild(h);g.appendChild(b);
   return g;
  }

  CATS.forEach(function(c,ci){
   var g=group(c[0],c[1],c[2],c[0]==="كاميرا ومؤشر"?CAMITEMS:null);
   host.appendChild(g);
   if(ci===0){g.classList.add("open");g._fill()}
  });

  function refreshCounts(){
   [].slice.call(host.querySelectorAll(".uic-g")).forEach(function(g){
    var ks=g._keys||[],ok=ks.every(function(k){return done[k]});
    var n=(g._extra||[]).length;
    ks.forEach(function(k){n+=(ITEMS[k]||[]).length});
    var i=g.querySelector(".uic-h i");
    if(i)i.textContent=(ok||!ks.length)?n:"…";
   });
  }

  function runSearch(){
   var v=(q.value||"").trim();
   if(!v){
    res.style.display="none";
    [].slice.call(host.querySelectorAll(".uic-g")).forEach(function(g){g.style.display=""});
    return;
   }
   res.style.display="block";res.innerHTML="<div class='uic-empty'>بيحمّل…</div>";
   [].slice.call(host.querySelectorAll(".uic-g")).forEach(function(g){g.style.display="none"});
   harvestAll(function(){
    res.innerHTML="";var n=0;
    CATS.forEach(function(c){c[2].forEach(function(k){(ITEMS[k]||[]).forEach(function(it,i){
     if(it.n.indexOf(v)>=0&&n<200){res.appendChild(row(it.n,function(){openItem(k,i)},c[0]+" › "+tabName(k),it.b));n++}
    })})});
    CAMITEMS.forEach(function(it){if(it[0].indexOf(v)>=0){res.appendChild(row(it[0],it[1],"كاميرا",""));n++}});
    if(!n){var e=document.createElement("div");e.className="uic-empty";e.textContent="مفيش نتيجة لـ «"+v+"»";res.appendChild(e)}
    fitRows();
   });
  }
  q.oninput=runSearch;
  q.addEventListener("focus",function(){harvestAll(function(){if((q.value||"").trim())runSearch();refreshCounts()})});

  var st2=document.createElement("style");st2.id="uishellTreeCss";
  st2.textContent=[
   "#uisLib input.uic-q{flex:0 0 auto;width:100%;box-sizing:border-box;padding:7px 10px;border-radius:8px;border:1px solid #2a3140;background:#111319;color:#cfd6e4;font:600 12px CairoSB,sans-serif;direction:rtl}",
   "#uisLib input.uic-q::placeholder{color:#6f7a8c}",
   "#uisLib #uisTree{display:flex;flex-direction:column;gap:4px;padding:6px;border:0;background:transparent;overflow:auto}",
   "#uisLib #uisTree .uic-g{flex:0 0 auto;border:0!important;border-bottom:1px solid #ffffff0f!important;border-radius:0!important;background:transparent!important;overflow:hidden;padding:2px 0 4px}",
   "#uisLib .uic-h{position:relative!important;display:flex;align-items:center;gap:6px;min-height:36px!important;padding:8px 12px!important;cursor:pointer;font:700 13px CairoSB,sans-serif!important;color:#eef1f7!important;background:transparent!important;border:0!important;border-radius:0!important;direction:rtl}",
   "#uisLib .uic-h i{position:absolute!important;left:12px!important;right:auto!important;top:50%!important;transform:translateY(-50%)!important;margin:0!important;font-style:normal;font:700 11px CairoSB,sans-serif!important;color:#8e9bb0!important;background:transparent!important;border:0!important;padding:0!important;box-shadow:none!important;min-width:0!important;line-height:1!important}",
   "#uisLib .uic-b{display:none;padding:2px 6px 6px}",
   "#uisLib .uic-g.open .uic-b{display:block}",
   "#uisLib .uic-tab{font:700 10px CairoSB,sans-serif;color:#8fb6ff;padding:5px 10px 2px;opacity:.9}",
   "#uisLib .uic-box{display:flex;flex-direction:column}",
   "#uisLib .uic-empty{color:#8e96a6;font:500 11px CairoSB,sans-serif;padding:4px 8px}",
   "#uisLib .uic-more{margin:3px 8px;padding:4px 6px;border-radius:8px;border:1px dashed #ffffff33;background:transparent;color:#9fb0c9;font:600 10.5px CairoSB,sans-serif;cursor:pointer}",
   "#uisLib .uic-res{display:flex;flex-direction:column;padding:2px 0}",
   "#uisLib .uic-i{display:flex;align-items:center;gap:7px;min-height:34px!important;width:100%;box-sizing:border-box;text-align:start;padding:8px 12px!important;margin:0!important;border:0!important;border-bottom:1px solid #ffffff0a!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;color:#c8cfdc!important;font:500 12.5px CairoSB,sans-serif!important;font-weight:500!important;cursor:pointer;overflow:hidden;direction:rtl}",
   "#uisLib .uic-i:hover{background:#ffffff0d!important;color:#fff!important}",
   "#uisLib .uic-i.on{background:#2f8f7a26;color:#8fd1c1;border-inline-start:2px solid #2f8f7a}",
   "#uisLib .uic-i>span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
   "#uisLib .uic-bdg{flex:0 0 auto;font:800 9px CairoSB,sans-serif!important;color:#8fd1c1!important;background:#16302c!important;border:1px solid #24514a!important;border-radius:5px!important;padding:1px 5px!important;letter-spacing:.3px;font-weight:800!important}",
   "#uisLib .uic-cat{flex:0 0 auto;color:#7d8595;font:600 9.5px CairoSB,sans-serif}",
   "#uisGridWrap #grid{display:grid}",
   "#uisGridWrap .it{scroll-snap-align:start}",
   "#uisGridWrap{scroll-snap-type:y proximity}",
   "#uisLib #medialib{max-height:150px;overflow:auto}",
   "#uisLib #medialib canvas,#uisLib #medialib img{max-height:96px;width:auto;display:block;margin:0 auto}",
   "#uisLib #medialib #binpv{padding:4px}",
   "#uisGridWrap .it{border-radius:10px;overflow:hidden}"
  ].join("\n");
  document.head.appendChild(st2);

  setTimeout(function(){
   var act=(function(){
    var b=[].slice.call(document.querySelectorAll("#tabs button[data-t]")).filter(function(x){return /(^|\s)on(\s|$)/.test(x.className)});
    return b.length?b[0].dataset.t:"media";
   })();
   harvestAll(function(){refreshCounts();
    var back=function(){try{byKey[act].click()}catch(e){}fitRows()};
    back();setTimeout(back,700)});
  },2600);
  var st3=document.createElement("style");st3.id="uishellCamtasiaCss";
  st3.textContent=[
   /* الخيط الأحمر زي كمتازيا */
   "#ph::before{background:#ff3b30!important;width:2px!important;left:-1px!important;box-shadow:0 0 6px #ff3b3066!important}",
   "#ph::after{left:-6px!important;border:6px solid transparent!important;border-top:9px solid #ff3b30!important}",
   "#ph{z-index:60!important}",
   /* المسارات غامقة والعناصر الملوّنة جواها زي كمتازيا */
   "#lanes .lane{background:#1a1c22!important;background-image:repeating-linear-gradient(90deg,#ffffff07 0 1px,transparent 1px 60px)!important;border-bottom:1px solid #26282f!important}",
   "#lanes .clip{top:4px!important;height:calc(100% - 9px)!important;border-radius:8px!important;border:1px solid #ffffff26!important;box-shadow:0 1px 3px #000000a6,inset 0 1px 0 #ffffff2e!important;background-image:none!important}",
   "#lanes .clip.t-media,#lanes .clip.t-video{background:linear-gradient(#3d74b0,#2b5182)!important}",
   "#lanes .clip.t-audio{background:linear-gradient(#2f8468,#215c4a)!important}",
   "#lanes .clip.t-text{background:linear-gradient(#8e3f52,#6b2c3c)!important}",
   "#lanes .clip.t-shape,#lanes .clip.t-bg{background:linear-gradient(#41857a,#2d6058)!important}",
   "#lanes .clip.t-fx,#lanes .clip.t-short{background:linear-gradient(#4d5468,#373c4b)!important}",
   "#lanes .clip .cl{background:transparent!important;border-radius:0!important;padding:0 4px!important;font:700 10.5px CairoSB,sans-serif!important;color:#f2f5fa!important;box-shadow:none!important}",
   "#lanes .clip.sel{outline:2px solid #7fb0ff!important;outline-offset:-1px!important}"
  ].join("\n");
  document.head.appendChild(st3);
  /* ---------- شريط القوائم زي كمتازيا: عناصر نصية على اليمين + زر التصدير الأخضر على الشمال ---------- */
  var MENU=[
   ["ملف",[["مشروع جديد","bNew"],["توليد صورة بالوصف","bImgGen"],["حركة الصور","bImgMot"]]],
   ["تحرير",[["تراجع","bUndo"],["إعادة","bRedo"]]],
   ["عرض",[["معاينة عائمة","bFloat"],["الخصائص","bInsp"],["اللغة","bLang"],["ملفات المشروع","bPF"]]],
   ["أدوات",[["الإعدادات","bSet"],["كاميرا 3D","bCam3"],["المصادر والتراخيص","bCred"]]],
   ["تسجيل",[["جودة المعاينة","bQ"]]],
   ["تصدير",[["تصدير مباشر","bExp2"],["تصدير فيديو","bExp"]]],
   ["مساعدة",[["مجلدات الخطوط","bFonts"]]]
  ];
  function buildTopbar(){
   if(document.getElementById("uisBar"))return;
   var bar=document.createElement("div");bar.id="uisBar";
   var drop=document.createElement("div");drop.id="uisDrop";document.body.appendChild(drop);
   var openBtn=null;
   function close(){drop.style.display="none";if(openBtn)openBtn.classList.remove("on");openBtn=null}
   document.addEventListener("pointerdown",function(e){
    if(drop.contains(e.target))return;
    if(openBtn&&openBtn.contains(e.target))return;
    close();
   },true);
   var right=document.createElement("div");right.className="uisBarR";
   var logo=document.createElement("span");logo.className="uisLogo";logo.textContent="Goby";right.appendChild(logo);
   var nav=document.createElement("div");nav.id="uisMenu";right.appendChild(nav);
   MENU.forEach(function(m){
    var b=document.createElement("button");b.type="button";b.className="uisMB";b.textContent=m[0];
    b.onclick=function(){
     if(openBtn===b){close();return}
     close();openBtn=b;b.classList.add("on");
     drop.innerHTML="";
     m[1].forEach(function(a){
      var it=document.createElement("button");it.type="button";it.textContent=a[0];
      it.onclick=function(){close();var t=document.getElementById(a[1]);if(t)t.click()};
      drop.appendChild(it);
     });
     var r=b.getBoundingClientRect();
     drop.style.display="flex";
     drop.style.left=Math.round(Math.min(r.left,window.innerWidth-220))+"px";
     drop.style.top=Math.round(r.bottom+6)+"px";
    };
    nav.appendChild(b);
   });
   bar.appendChild(right);
   var left=document.createElement("div");left.className="uisBarL";
   var exp=document.createElement("button");exp.type="button";exp.id="uisExp";exp.className="uisExp";exp.textContent="تصدير فيديو";
   exp.onclick=function(){var t=document.getElementById("bExp");if(t)t.click()};
   left.appendChild(exp);
   bar.appendChild(left);
   document.body.appendChild(bar);
  }
  function topbarCss(){
   var st4=document.createElement("style");st4.id="uishellTopCss";
   st4.textContent=[
    "#top{display:none!important}",
    "#uisBar{position:fixed;left:0;right:0;top:0;height:44px;z-index:300;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#14161c;border-bottom:1px solid #23262e;box-sizing:border-box;direction:rtl;font-family:CairoSB,sans-serif}",
    "#uisBar .uisBarR{display:flex;align-items:center;gap:10px;min-width:0}",
    "#uisBar .uisLogo{font:800 15px CairoSB,sans-serif;color:#eaf0fa;letter-spacing:.2px;padding-inline-end:6px}",
    "#uisMenu{display:flex;align-items:center;gap:1px}",
    "#uisMenu .uisMB{background:transparent!important;border:0!important;border-radius:6px!important;padding:6px 11px!important;font:600 12.5px CairoSB,sans-serif!important;color:#c9d1e0!important;box-shadow:none!important;cursor:pointer!important}",
    "#uisMenu .uisMB:hover,#uisMenu .uisMB.on{background:#ffffff12!important;color:#fff!important}",
    "#uisBar .uisBarL{display:flex;align-items:center;gap:8px}",
    "#uisBar .uisExp{background:linear-gradient(180deg,#43d685,#2aa866)!important;border:1px solid #2aa866!important;border-radius:7px!important;padding:7px 18px!important;font:800 12.5px CairoSB,sans-serif!important;color:#07230f!important;cursor:pointer!important;box-shadow:none!important}",
    "#uisBar .uisExp:hover{filter:brightness(1.06)}",
    "#uisDrop{display:none;position:fixed;z-index:400;flex-direction:column;gap:2px;background:#1b1e26;border:1px solid #2c313d;border-radius:10px;padding:6px;box-shadow:0 14px 34px #000b;min-width:200px}",
    "#uisDrop button{display:flex!important;width:100%!important;box-sizing:border-box!important;justify-content:flex-start!important;background:transparent!important;border:0!important;border-radius:7px!important;padding:8px 10px!important;font:600 12px CairoSB,sans-serif!important;color:#dfe5f0!important;box-shadow:none!important;text-align:start!important;direction:rtl!important;cursor:pointer!important}",
    "#uisDrop button:hover{background:#ffffff14!important}"
   ].join("\n");
   document.head.appendChild(st4);
  }
  topbarCss();
  setTimeout(buildTopbar,1200);setTimeout(buildTopbar,3000);
  /* ---------- شريط الأقسام الرأسي جنب الشجرة زي كمتازيا ---------- */
  var RAILN={"وسائط":"وسائط","عناصر وتعليقات":"عناصر","انتقالات":"انتقال","حركة وسلوك":"حركة","مؤثرات بصرية":"مؤثرات","مؤثرات صوتية":"صوت","كاميرا ومؤشر":"كاميرا","كابشن":"كابشن"};
  function railKeys(cat){
   var out=[];
   (cat[2]||[]).forEach(function(k){out.push(k)});
   return out;
  }
  function buildRail(){
   var lib=document.getElementById("uisLib");if(!lib)return;
   if(document.getElementById("uisRail"))return;
   var rail=document.createElement("div");rail.id="uisRail";
   CATS.forEach(function(c){
    var keys=railKeys(c);
    if(!keys.length)return;
    var has=keys.some(function(k){return document.querySelector('#tabs button[data-t="'+k+'"]')});
    if(!has)return;
    var b=document.createElement("button");b.type="button";b.className="uisRB";
    b.dataset.keys=keys.join(",");
    b.textContent=RAILN[c[0]]||c[0];
    b.onclick=function(){
     for(var i=0;i<keys.length;i++){var t=document.querySelector('#tabs button[data-t="'+keys[i]+'"]');if(t){t.click();break}}
     setTimeout(sync,80);
    };
    rail.appendChild(b);
   });
   function sync(){
    var on=null;
    [].slice.call(document.querySelectorAll("#tabs button[data-t]")).forEach(function(t){
     if(/(^|\s)on(\s|$)/.test(t.className))on=t.dataset.t;
    });
    [].slice.call(rail.children).forEach(function(b){
     b.classList.toggle("on",!!on&&b.dataset.keys.split(",").indexOf(on)>=0);
    });
   }
   lib.appendChild(rail);
   sync();setInterval(sync,900);
  }
  function railCss(){
   var st5=document.createElement("style");st5.id="uishellRailCss";
   st5.textContent=[
    "#uisLib{position:relative!important}",
    "#uisLib>div:not(#uisRail),#uisLib>input{margin-right:50px!important;margin-left:0!important;max-width:calc(100% - 50px)!important;box-sizing:border-box!important}",
    "#uisRail{position:absolute!important;top:0!important;right:0!important;bottom:0!important;width:50px!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:3px!important;padding:8px 4px!important;background:#12141a!important;border-left:1px solid #23262e!important;box-sizing:border-box!important;overflow-y:auto!important;overflow-x:hidden!important}",
    "#uisRail .uisRB{flex:0 0 auto!important;background:transparent!important;border:0!important;border-radius:6px!important;padding:8px 2px!important;font:600 10.5px CairoSB,sans-serif!important;color:#93a0b5!important;box-shadow:none!important;cursor:pointer!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;line-height:1.1!important;text-align:center!important}",
    "#uisRail .uisRB:hover{background:#ffffff10!important;color:#dfe6f2!important}",
    "#uisRail .uisRB.on{background:#2f8f7a!important;color:#eafff8!important;font-weight:800!important}"
   ].join("\n");
   document.head.appendChild(st5);
  }
  railCss();
  setTimeout(buildRail,1500);setTimeout(buildRail,3200);setTimeout(buildRail,5200);
  /* ---------- لوحة الخصائص: أقسام بعناوين وصفوف قيمة زي كمتازيا ---------- */
  function inspCss(){
   var st6=document.createElement("style");st6.id="uishellInspCss";
   st6.textContent=[
    "#insp{display:flex!important;flex-direction:column!important;gap:10px!important;padding:10px 12px!important;background:#15171d!important}",
    "#inspTabs{order:-1!important;background:transparent!important;border-bottom:1px solid #23262e!important;padding:0 0 8px!important;margin:0!important}",
    "#inspTabs button{background:#1b1e26!important;border:1px solid #2a3040!important;border-radius:7px!important;font:600 11.5px CairoSB,sans-serif!important;color:#a8b2c4!important;padding:6px 4px!important}",
    "#inspTabs button.on{background:#2f8f7a!important;border-color:#2f8f7a!important;color:#eafff8!important;font-weight:800!important}",
    "#insp h3{margin:0 0 2px!important;font:800 11px CairoSB,sans-serif!important;color:#8f9bb0!important;letter-spacing:.2px}",
    "#insp label{display:block!important;margin:8px 0 3px!important;font:600 10.5px CairoSB,sans-serif!important;color:#8b93a5!important}",
    "#insp input,#insp select,#insp textarea{background:#141821!important;border:1px solid #2a3040!important;border-radius:7px!important;padding:7px 9px!important;font:600 12px CairoSB,sans-serif!important;color:#e6ecf6!important;box-shadow:none!important}",
    "#insp input:focus,#insp select:focus,#insp textarea:focus{border-color:#2f8f7a!important;outline:0!important}",
    "#insp .row{display:grid!important;grid-template-columns:1fr 1fr!important;gap:8px!important}",
    "#insp .row>*{flex:none!important;min-width:0!important}",
    "#insp .projBlk{order:99!important;grid-template-columns:1fr 1fr 1fr!important;gap:6px!important;margin:6px 0 0!important;padding:8px!important;background:#171a21!important;border:1px solid #262b36!important;border-radius:10px!important}",
    "#insp .projBlk>div{background:transparent!important;border:0!important;padding:0!important}",
    "#insp .projBlk label{margin:0 0 2px!important;font-size:9.5px!important}",
    "#insp .projBlk b{font-size:11.5px!important}",
    "#insp .insG,#insp>div{min-width:0!important}"
   ].join("\n");
   document.head.appendChild(st6);
  }
  inspCss();
  /* ---------- بلوك المشروع في تاب لوحده عشان اللوحة تفتح على خصائص العنصر ---------- */
  function inspShow(proj){
   var host=document.getElementById("insp");if(!host)return;
   host.classList.toggle("uisProjOn",!!proj);
   var bar=document.getElementById("uisInspTabs");
   if(bar)[].slice.call(bar.children).forEach(function(b){b.classList.toggle("on",(b.dataset.p==="1")===!!proj)});
  }
  function projTab(){
   var host=document.getElementById("insp");if(!host)return;
   var bar=document.getElementById("uisInspTabs");if(bar)bar.remove();
   host.classList.remove("uisProjOn");
  }
  function projTabCss(){
   var st7=document.createElement("style");st7.id="uishellProjCss";
   st7.textContent=[
    "#insp{align-items:stretch!important}","#uisInspTabs{display:flex!important;width:100%!important;box-sizing:border-box!important;gap:4px!important;padding:0 0 8px!important;margin:0 0 6px!important;border-bottom:1px solid #23262e!important;background:#15171d!important;order:-2!important}",
    "#uisInspTabs button{flex:1!important;padding:6px 4px!important;border-radius:7px!important;background:#1b1e26!important;border:1px solid #2a3040!important;font:600 11.5px CairoSB,sans-serif!important;color:#a8b2c4!important;cursor:pointer!important;box-shadow:none!important}",
    "#uisInspTabs button.on{background:#2f8f7a!important;border-color:#2f8f7a!important;color:#eafff8!important;font-weight:800!important}",
    "#insp:not(.uisProjOn) #pinfo{display:none!important}",
    "#insp.uisProjOn>*:not(#uisInspTabs):not(#pinfo){display:none!important}"
   ].join("\n");
   document.head.appendChild(st7);
  }
  projTabCss();
  setInterval(function(){try{projTab()}catch(e){}},700);
  /* ---------- أقسام قابلة للفتح والقفل + التسمية جنب الحقل ---------- */
  function inspSections(){
   var host=document.getElementById("insp");if(!host)return;
   if(host.querySelector(".uisSec"))return;
   var kids=[].slice.call(host.children).filter(function(e){
    return e.id!=="pinfo"&&e.id!=="uisInspTabs"&&!e.classList.contains("inspSec");
   });
   if(kids.length<4)return;
   /* الحقول: كل label وبعده عنصر تحكم يتلمّوا في صف واحد */
   for(var i=0;i<kids.length;i++){
    var e=kids[i];
    if(e.tagName==="LABEL"&&!e.classList.contains("uisSecH")){
     var nx=e.nextElementSibling;
     var okCtrl=nx&&(nx.tagName==="INPUT"||nx.tagName==="SELECT"||nx.tagName==="TEXTAREA"||nx.classList.contains("nw-box"));
     if(!okCtrl&&nx&&nx.tagName==="DIV"&&!nx.classList.contains("row")&&!nx.classList.contains("uisFld")){
      var inner=nx.querySelectorAll("input,select,textarea");
      if(inner.length===1&&!nx.querySelector("label"))okCtrl=true;
     }
     if(okCtrl){
      var f=document.createElement("div");f.className="uisFld";
      e.parentNode.insertBefore(f,e);f.appendChild(e);f.appendChild(nx);
     }
    }
   }
   if(window.__uisSecOn!==1)return;
   /* الأقسام: label اللي بعده صف حقول بيبقى عنوان قسم بيتقفل */
   var heads=[].slice.call(host.querySelectorAll(":scope>label, .uisFld")).filter(function(e){
    var nx=e.nextElementSibling;
    return e.tagName==="LABEL"&&nx&&(nx.classList.contains("row")||nx.classList.contains("uisFld"));
   });
   heads.forEach(function(h){
    h.classList.add("uisSecH");
    var sec=document.createElement("div");sec.className="uisSec";
    var head=document.createElement("button");head.type="button";head.className="uisSecT";
    head.innerHTML="<span></span><i>⌄</i>";head.querySelector("span").textContent=h.textContent;
    var body=document.createElement("div");body.className="uisSecB";
    h.parentNode.insertBefore(sec,h);
    sec.appendChild(head);sec.appendChild(body);
    h.remove();
    var n=h.nextElementSibling;
    body.appendChild(h);
    var cur=sec.nextElementSibling;
    while(cur&&!(cur.tagName==="LABEL"&&cur.nextElementSibling&&(cur.nextElementSibling.classList.contains("row")||cur.nextElementSibling.classList.contains("uisFld")))&&!cur.classList.contains("uisSec")){
     var nxt=cur.nextElementSibling;body.appendChild(cur);cur=nxt;
    }
    head.onclick=function(){var on=body.style.display==="none";body.style.display=on?"":"none";head.querySelector("i").textContent=on?"⌄":"›"};
   });
  }
  function inspSecCss(){
   var st8=document.createElement("style");st8.id="uishellSecCss";
   st8.textContent=[
    "#insp .uisSec{border:1px solid #23262e!important;border-radius:9px!important;background:#171a21!important;margin:0 0 8px!important;overflow:hidden!important}",
    "#insp .uisSecT{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;box-sizing:border-box!important;background:transparent!important;border:0!important;padding:9px 10px!important;font:700 11.5px CairoSB,sans-serif!important;color:#c6cedd!important;cursor:pointer!important;box-shadow:none!important;text-align:start!important;direction:rtl!important}",
    "#insp .uisSecT i{font-style:normal!important;color:#7f8a9d!important;font-size:12px!important}",
    "#insp .uisSecB{padding:2px 10px 10px!important}",
    "#insp .uisFld{display:flex!important;align-items:center!important;gap:8px!important;margin:6px 0!important;min-width:0!important}",
    "#insp .uisFld>label{margin:0!important;flex:0 0 84px!important;text-align:start!important;font:600 10.5px CairoSB,sans-serif!important;color:#8b93a5!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}",
    "#insp .uisFld>input,#insp .uisFld>select,#insp .uisFld>textarea,#insp .uisFld>.nw-box{flex:1 1 auto!important;min-width:0!important}",
    "#insp .row{gap:8px!important}",
    /* صف الأدوات الزيادة بيتقفل */
    "#tlbar.uisFold{display:none!important}",
    "#tl{position:relative!important}",
    "#uisTlFold{position:absolute;left:6px;top:2px;z-index:40;background:#1b1e26;border:1px solid #2a3040;color:#a8b2c4;border-radius:6px;font:700 11px CairoSB,sans-serif;padding:2px 7px;cursor:pointer}",
    /* شرائح المكتبة كنص */
    "#uisLib #medialib button{background:transparent!important;border:0!important;border-radius:0!important;padding:4px 6px!important;font:600 11px CairoSB,sans-serif!important;color:#8b93a5!important;box-shadow:none!important}",
    "#uisLib #medialib button:hover{color:#dfe6f2!important}",
    "#uisLib #medialib button.on,#uisLib #medialib button.pri{color:#5fd3b4!important;font-weight:800!important;background:transparent!important}"
   ].join("\n");
   document.head.appendChild(st8);
  }
  function tlFold(){
   var bar=document.getElementById("tlbar");if(!bar||document.getElementById("uisTlFold"))return;
   var tl=document.getElementById("tl");if(!tl)return;
   var b=document.createElement("button");b.type="button";b.id="uisTlFold";b.textContent="⌃ أدوات";
   b.onclick=function(){
    var f=tl.classList.toggle("folded");
    b.textContent=f?"⌄ أدوات":"⌃ أدوات";
   };
   tl.appendChild(b);
  }
  inspSecCss();
  setInterval(function(){},900);
  setInterval(function(){try{tlFold()}catch(e){}},1500);
  window.UISHELL={cats:CATS,items:ITEMS,harvestAll:harvestAll,fitRows:fitRows};
 }catch(e){window.__uisErr=String((e&&e.message)||e);}
})();
