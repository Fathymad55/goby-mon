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
    app.style.setProperty("grid-template-columns","300px minmax(0px,1fr) 300px","important");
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
   var card=gw.querySelector(".it");
   var rowH=card?Math.round(card.offsetHeight)+8:0;
   var gH;
   if(rowH>0)gH=Math.min(Math.max(rowH+10,140),avail-88);else gH=Math.round(avail*0.4);
   if(gH<88)gH=88;
   var tH=Math.floor((avail-gH-6)/22)*22;
   if(tH<88){tH=88;gH=Math.max(88,avail-94)}
   tree.style.setProperty("height",tH+"px","important");
   gw.style.setProperty("height",gH+"px","important");
  }

  applyLayout();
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
   "#uisLib input.uic-q{flex:0 0 auto;width:100%;box-sizing:border-box;padding:6px 10px;border-radius:10px;border:1px solid #ffffff1f;background:#0d121b;color:#dbe4f7;font:500 11px CairoSB,sans-serif}",
   "#uisLib #uisTree .uic-g{border-bottom:1px solid #ffffff0f}",
   "#uisLib .uic-h{display:flex;align-items:center;gap:6px;padding:5px 8px;cursor:pointer;font:700 11.5px CairoSB,sans-serif;color:#dbe4f7;background:#111824}",
   "#uisLib .uic-h i{font-style:normal;font:700 9.5px CairoSB,sans-serif;color:#8fb6ff;background:#132135;border:1px solid #1e3350;border-radius:6px;padding:1px 5px}",
   "#uisLib .uic-b{display:none;padding:2px 0 6px}",
   "#uisLib .uic-g.open .uic-b{display:block}",
   "#uisLib .uic-tab{font:700 10px CairoSB,sans-serif;color:#8fb6ff;padding:5px 10px 2px;opacity:.9}",
   "#uisLib .uic-box{display:flex;flex-direction:column}",
   "#uisLib .uic-empty{color:#8e96a6;font:500 11px CairoSB,sans-serif;padding:4px 8px}",
   "#uisLib .uic-more{margin:3px 8px;padding:4px 6px;border-radius:8px;border:1px dashed #ffffff33;background:transparent;color:#9fb0c9;font:600 10.5px CairoSB,sans-serif;cursor:pointer}",
   "#uisLib .uic-res{display:flex;flex-direction:column;padding:2px 0}",
   "#uisLib .uic-i{display:flex;align-items:center;gap:6px;min-height:22px;width:100%;box-sizing:border-box;text-align:start;padding:2px 10px 2px 8px;border:0;border-inline-start:2px solid transparent;background:transparent;color:#c9d4e6;font:500 11px CairoSB,sans-serif;cursor:pointer;overflow:hidden}",
   "#uisLib .uic-i:hover{background:#ffffff0d}",
   "#uisLib .uic-i.on{background:#16324f;border-inline-start-color:#38bdf8;color:#eaf3ff}",
   "#uisLib .uic-i>span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
   "#uisLib .uic-bdg{flex:0 0 auto;font:800 8.5px CairoSB,sans-serif;color:#9fd7ff;background:#0e2b3d;border:1px solid #1d4a63;border-radius:5px;padding:1px 4px;letter-spacing:.3px}",
   "#uisLib .uic-cat{flex:0 0 auto;color:#7d8595;font:600 9.5px CairoSB,sans-serif}",
   "#uisGridWrap #grid{display:grid}",
   "#uisGridWrap .it{scroll-snap-align:start}",
   "#uisGridWrap{scroll-snap-type:y proximity}"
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
  window.UISHELL={cats:CATS,items:ITEMS,harvestAll:harvestAll,fitRows:fitRows};
 }catch(e){window.__uisErr=String((e&&e.message)||e);}
})();
