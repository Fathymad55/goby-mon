/* cmdpal.js — لوحة أوامر واحدة (Ctrl+K)
   كل أمر في القوايم + كل أداة + كل تاب + كل بريسِت + كل ستايل + كل إعداد في مكان واحد.
   كل نتيجة بتقول مصدرها (أمر / أداة / تاب / بريسِت / ستايل / إعداد / زر)،
   وEnter بينفّذ أو بيفتح. النتيجة اللي محتاجة حاجة مش موجودة بتظهر معطّلة
   بسبب مكتوب جنبها — مش بتوعد بحاجة ومبتعملهاش.
   المصادر كلها من الكائنات الحيّة اللي التطبيق بيبنيها وقت التشغيل، مش قايمة مكتوبة بالإيد. */
(function(){
 if(window.CMDPAL)return;
 var MAX=40,OPEN=0,ov=null,inp=null,listEl=null,footEl=null;
 var E=[],F=[],SEL=0,T={build:0,open:0,search:0,last:0,renders:0},SETIDX=null,STYLES40PEND=0;
 var PRI={"أمر":0,"أداة":1,"تاب":2,"ستايل":3,"بريسِت":4,"إعداد":5,"زر":6};
 var GRP={edit:"تحرير",play:"تشغيل",file:"ملف",view:"عرض"};
 var TABN={trans:"انتقالات",in:"دخولات",out:"خروجات",anim:"تحريك",pal:"ألوان"};
 var SELCMDS={cut:1,copy:1,del:1,ripple:1,split:1,trimL:1,trimR:1,props:1,copyProps:1,pasteProps:1,dup:1,group:1,ungroup:1};
 /* «لصق» مش محتاج كليب محدد — محتاج حاجة منسوخة بس. كان متسجل في SELCMDS
    فكان بيطلع «محتاج كليب» وبيتعطّل وإحنا لسه منسوخين حاجة. */
 function hasClip(){try{return typeof clipboard!=="undefined"&&!!clipboard}catch(e){return false}}

 function norm(s){
  s=String(s==null?"":s).toLowerCase();
  s=s.replace(/[\u064B-\u0652\u0670\u0640]/g,"");
  s=s.replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي");
  return s.replace(/\s+/g," ").trim();
 }
 function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
 function clipSel(){try{return !!(window.S&&S.sel&&(S.clips||[]).some(function(c){return c.id===S.sel}))}catch(e){return false}}
 function say(m){try{if(typeof toast==="function")toast(m)}catch(e){}}

 /* ---------- المصادر ---------- */
 function presets(){
  var out=[];
  try{
   var T2=null;try{T2=(typeof TRANS!=="undefined")?TRANS:null}catch(e){T2=null}
   if(T2)for(var k in T2){
    if(k==="none"||T2[k].gl!==undefined)continue;
    var t=T2[k]||{};
    out.push({tab:t.io==="in"?"in":t.io==="out"?"out":"trans",k:k,n:t.n||k});
   }
   var LP=window.LOOP||{};
   for(var k2 in LP)out.push({tab:"anim",k:k2,n:(LP[k2]||{}).n||k2});
   (window.PALETTES||[]).forEach(function(p,i){out.push({tab:"pal",k:p.id||String(i),n:p.name||String(i)})});
  }catch(e){}
  return out;
 }
 /* خريطة الحرف الواحد → وظيفته الحقيقية من أوامر gm-keys (Q/W/R…) */
 function letterMap(){
  var m={};
  try{
   (window.GMKEYS&&GMKEYS.commands||[]).forEach(function(c){
    (c.def||[]).forEach(function(d){
     var mm=String(d).match(/^(?:Ctrl\+|Shift\+|Alt\+)*Key([A-Z])$/);
     if(mm)m[mm[1]]=c.label;
    });
   });
  }catch(e){}
  return m;
 }
 function settingsIndex(){
  if(SETIDX)return SETIDX;
  SETIDX=[];
  try{
   if(typeof openSettings!=="function")return SETIDX;
   openSettings("عام");
   var o=document.getElementById("uSetOv");if(!o)return SETIDX;
   var wasOn=o.classList.contains("on"),prev=o.style.display;
   o.style.display="none";                    /* كله جوه نفس المهمة: مفيش رسم فبلا فلاش */
   var nav=[].slice.call(document.querySelectorAll("#uSetNav .u-nav"));
   nav.forEach(function(b){
    var cat=b.textContent.trim();
    b.click();
    [].slice.call(document.querySelectorAll("#uSetPane .u-row")).forEach(function(r,i){
     var lab=((r.querySelector(".u-rl span")||{}).textContent||"").trim();
     var note=((r.querySelector(".u-rl i")||{}).textContent||"").trim();
     if(lab)SETIDX.push({cat:cat,label:lab,note:note,i:i});
    });
   });
   o.style.display=prev;
   if(!wasOn&&typeof closeSettings==="function")closeSettings();
  }catch(e){}
  return SETIDX;
 }

 function G(n){try{var v=(0,eval)(n);return v}catch(e){return null}}
 function libItems(){
  var out=[],tb={};
  (window.LIBTABS||[]).forEach(function(t){tb[t[0]]=t[1]});
  function add1(tab,n,kw,need){if(n)out.push({tab:tab,tabName:tb[tab]||tab,n:String(n),kw:kw||"",need:need||null})}
  try{var F=G("FILT");if(F)for(var k in F)add1("filt",F[k][0],k,clipSel)}catch(e){}
  try{var X=G("TXT");if(X)X.forEach(function(p){add1("text",p[0],"")})}catch(e){}
  try{var SH=G("SHAPES"),CO=G("COLS");if(SH&&CO)for(var s1 in SH)CO.forEach(function(c){add1("shape",SH[s1]+" "+c,"")})}catch(e){}
  try{var PL=window.PLATES||[];PL.forEach(function(p){add1("bg",p.ar||p.n||"","")})}catch(e){}
  try{var BG=G("BG"),PN=G("PALN");if(BG&&PN)for(var b1 in BG)PN.forEach(function(p,i){add1("bg",BG[b1][0]+" "+p,"")})}catch(e){}
  try{var SN=G("SOUNDS");if(SN)for(var k2 in SN)add1("sfx",SN[k2]+" · مولّد",k2)}catch(e){}
  return out;
 }
 /* تنفيذ عنصر مكتبة: يفتح تابّه ويدوّر على البلاطة ويعلمها وينقرها */
 function pickLib(it){
  libTab(it.tab);
  setTimeout(function(){
   var items=[].slice.call(document.querySelectorAll("#grid .it"));
   var hit=null;
   for(var i=0;i<items.length;i++){
    var t=(items[i].textContent||"").trim();
    if(t===it.n||t.indexOf(it.n)===0){hit=items[i];break}
   }
   if(!hit){say("مش لاقي البلاطة دي في التاب — افتح "+it.tabName);return}
   hit.scrollIntoView({block:"center"});
   hit.style.outline="2px solid #ffd166";
   setTimeout(function(){hit.style.outline=""},1200);
   try{hit.click()}catch(e){}
  },80);
 }
 function build(){
  var t0=performance.now();
  E=[];
  function add(src,grp,label,kw,run,opt){
   label=String(label||"").trim();
   if(!label||label.length<2)return;
   opt=opt||{};
   E.push({src:src,grp:grp||"",label:label,nl:norm(label),nk:norm(kw||""),run:run,pri:(PRI[src]==null?9:PRI[src]),
    need:opt.need||null,why:opt.why||"",dis:opt.dis||""});
  }
  /* ١) أوامر gm-keys */
  (window.GMKEYS&&GMKEYS.commands||[]).forEach(function(c){
   add("أمر",GRP[c.group]||c.group,c.label,c.id,function(){c.run()},
    c.id==="paste"?{need:hasClip,why:"محتاج نسخة"}:(SELCMDS[c.id]?{need:clipSel,why:"محتاج كليب"}:null));
  });
  /* ٢) الأدوات */
  /* كلمات إنجليزية لكل أداة وتاب (gm-tabkeys.js بيحطها) — عشان البحث بالإنجليزي يلاقيهم */
  var ENK=window.GM_ENKW||{};
  (window.STC&&STC.list()||[]).forEach(function(t){
   add("أداة",t.cat||"أدوات",t.name,t.id+" "+((ENK.tools||{})[t.id]||""),function(){openTool(t.id)},t.stub?{dis:"بتتحمّل"}:null);
  });
  /* ٣) تابات المكتبة */
  (window.LIBTABS||[]).forEach(function(t){add("تاب",(window.GM_TAB_COMBO||{})[t[0]]||"المكتبة",t[1],t[0]+" "+((ENK.tabs||{})[t[0]]||""),function(){libTab(t[0])})});
  /* ٣ب) شاشات بتتفتح من أزرار التابات (استوديو الأدوات / تدقيق / الراوي) */
  (window.GM_EXTRA_TABS||[]).forEach(function(x){
   add("تاب",x.grp||"شاشات",x.ar,x.en+" "+x.ar,function(){try{x.run()}catch(e){say("مش قادر أفتح "+x.ar)}});
  });
  /* ٤) بريسِتس */
  presets().forEach(function(p){
   add("بريسِت",TABN[p.tab]||p.tab,p.n,p.k+" "+p.tab+" "+(TABN[p.tab]||""),function(){openPreset(p)},
    {need:clipSel,why:"محتاج كليب"});
  });
  /* ٥) ستايلات الأربعين */
  ((window.STYLES40&&STYLES40.defs)||[]).forEach(function(s){
   var tg="";try{tg=(window.STYLES40.tags&&STYLES40.tags(s)||[]).join(" ")}catch(e){}
   add("ستايل","ستايلات ٤٠",s.n,s.id+" "+tg,function(){addStyle(s.id)});
  });
  /* ٥ب) عناصر المكتبة الرئيسية اللي ليها مصدر بيانات واضح */
  libItems().forEach(function(it){
   add("مكتبة",it.tabName,it.n,it.kw,function(){pickLib(it)},{need:it.need||null,why:"محتاج عنصر"});
  });
  /* ٦) الإعدادات: الأقسام + الصفوف */
  settingsIndex().forEach(function(r){
   add("إعداد",r.cat,r.label,r.cat+" "+r.note,function(){openSetRow(r)},{dis:r.note||""});
  });
  /* ٧) أزرار الشريط العلوي */
  var LM=letterMap();
  [].slice.call(document.querySelectorAll("#top button")).forEach(function(b){
   var lab=(b.getAttribute("aria-label")||b.title||b.textContent||"").trim();
   if(!lab&&b.id){lab=b.id}
   add("زر","الشريط العلوي",lab,b.id,function(){try{b.click()}catch(e){}},b.offsetParent?null:{dis:"مخفي"});
  });
  /* ٨) شريط التايم لاين — الحروف بتتترجم لوظيفتها */
  [].slice.call(document.querySelectorAll("#tlbar button, #tl button, .tlb button")).forEach(function(b){
   var tt=(b.title||"").trim(),tx=(b.textContent||"").trim(),ar=(b.getAttribute("aria-label")||"").trim();
   var lab=tx||ar||tt;
   /* زر عنوانه حرف واحد (Q/W/R): نعرض وظيفته الحقيقية من نص الزر، وإلا من أوامر الاختصارات */
   if(/^[A-Za-z]$/.test(tt)&&tx.length>1)lab=tx+" ("+tt+")";
   else if(/^[A-Za-z]$/.test(lab)&&LM[lab])lab=LM[lab]+" ("+lab+")";
   if(!lab||/^[A-Za-z]$/.test(lab)||/^[^\w\u0600-\u06FF]{1,2}$/.test(lab))return;
   add("زر","شريط التايم لاين",lab,b.id,function(){try{b.click()}catch(e){}});
  });
  /* ٩) مساحات العمل */
  [].slice.call(document.querySelectorAll("#wstabs button")).forEach(function(b){
   var lab=(b.textContent||b.title||"").trim();
   add("زر","مساحات العمل",lab,"",function(){try{b.click()}catch(e){}});
  });
  /* ١٠) الشاشات اللي مالهاش زر ظاهر (extras) */
  var EX=(window.EXTRAS&&EXTRAS.items)||[];
  EX.forEach(function(it){
   add("زر","شاشات مخفية",it.label,it.hint,function(){var m=it.get&&it.get();if(m&&m.open)try{m.open()}catch(e){say("مش قادر أفتح "+it.label)}});
  });
  T.build=performance.now()-t0;
  if(!window.STYLES40&&!STYLES40PEND){
   STYLES40PEND=1;
   try{
    if(window.STU&&STU.loadTool)STU.loadTool("styles40").then(function(ok){STYLES40PEND=0;if(ok){build();if(OPEN)render();}});
   }catch(e){STYLES40PEND=0}
  }
 }

 /* ---------- التنفيذ ---------- */
 function openTool(id){
  try{
   if(window.STU&&STU.open){STU.open();STU.openTool(id);return true}
  }catch(e){}
  say("الاستوديو لسه بيتحمّل");return false;
 }
 function libTab(id){
  var b=document.querySelector('#tabs button[data-t="'+id+'"]');
  if(b){b.click();return true}
  say("التاب ده مش موجود دلوقتي");return false;
 }
 function openPreset(p){
  try{
   if(!window.PLIB)return false;
   PLIB.open(p.tab);
   var i=document.getElementById("plibSearch");
   if(i){i.value=p.n;i.dispatchEvent(new Event("input",{bubbles:true}))}
   return true;
  }catch(e){return false}
 }
 function addStyle(id){
  try{return !!(window.PLIB&&PLIB.addStyle&&PLIB.addStyle(id))}catch(e){return false}
 }
 function openSetRow(r){
  try{
   if(typeof openSettings!=="function")return false;
   openSettings(r.cat);
   setTimeout(function(){
    var rows=document.querySelectorAll("#uSetPane .u-row");
    var el=rows[r.i];
    if(el){el.scrollIntoView({block:"center"});el.style.transition="background .2s";el.style.background="#ffd16644";setTimeout(function(){el.style.background=""},900)}
   },80);
   return true;
  }catch(e){return false}
 }

 /* ---------- البحث ---------- */
 function score(e,q){
  var L=e.nl;
  if(L===q)return 100;
  if(L.indexOf(q)===0)return 92;
  if((" "+L).indexOf(" "+q)>=0)return 84;
  if(L.indexOf(q)>=0)return 70;
  if(e.nk&&e.nk.indexOf(q)>=0)return 46;
  if(e.grp&&norm(e.grp).indexOf(q)>=0)return 30;
  return 0;
 }
 function filter(q){
  var t0=performance.now();
  q=norm(q);
  F=[];
  if(!q){
   for(var i=0;i<E.length&&F.length<MAX;i++)F.push(E[i]);
  }else{
   for(var j=0;j<E.length;j++){
    var s=score(E[j],q);
    if(s)F.push({e:E[j],s:s});
   }
   F.sort(function(a,b){return (b.s-a.s)||(a.e.pri-b.e.pri)||(a.e.label.length-b.e.label.length)});
   F=F.slice(0,MAX).map(function(x){return x.e});
  }
  T.search=performance.now()-t0;T.last=F.length;
  return F;
 }
 function stateOf(e){
  if(e.need){try{if(!e.need())return {ok:false,why:e.why}}catch(x){return {ok:false,why:e.why}}}
  return {ok:true};
 }

 /* ---------- الواجهة ---------- */
 function shell(){
  if(ov)return;
  ov=document.createElement("div");ov.id="cmdPal";
  ov.style.cssText="position:fixed;inset:0;z-index:9800;background:#000a;backdrop-filter:blur(3px);display:none;align-items:flex-start;justify-content:center;padding:70px 12px 12px;direction:rtl";
  var card=document.createElement("div");
  card.style.cssText="width:min(720px,96vw);max-height:min(66vh,560px);display:flex;flex-direction:column;background:linear-gradient(170deg,#121729,#0b0f1c);border:1px solid #ffffff26;border-radius:16px;box-shadow:0 26px 70px #000c;overflow:hidden;font-family:CairoSB,sans-serif;color:#e8eefc";
  inp=document.createElement("input");inp.id="cpQ";
  inp.placeholder="اكتب أمر أو أداة أو تاب أو بريسِت أو إعداد…  (Esc يقفل)";
  inp.style.cssText="width:100%;box-sizing:border-box;padding:15px 16px;border:0;border-bottom:1px solid #ffffff1c;background:#0d1222;color:#fff;font:700 15px CairoSB,sans-serif;outline:none";
  inp.oninput=function(){render()};
  listEl=document.createElement("div");listEl.id="cpList";
  listEl.style.cssText="flex:1;overflow:auto;padding:6px";
  footEl=document.createElement("div");footEl.id="cpFoot";
  footEl.style.cssText="display:flex;gap:10px;align-items:center;padding:8px 12px;border-top:1px solid #ffffff14;font:700 11px CairoSB,sans-serif;color:#8fa3bf";
  footEl.innerHTML='<span>↑↓ تنقل</span><span>Enter ينفّذ</span><span>Esc يقفل</span><span style="flex:1"></span><span id="cpCnt"></span>';
  card.appendChild(inp);card.appendChild(listEl);card.appendChild(footEl);
  ov.appendChild(card);
  ov.onmousedown=function(e){if(e.target===ov)close()};
  document.body.appendChild(ov);
 }
 function rowHTML(e,i,st){
  var badge={"أمر":"#6c8cff","أداة":"#38bdf8","تاب":"#22c55e","بريسِت":"#a78bfa","ستايل":"#ffd166","إعداد":"#f472b6","زر":"#94a3b8"}[e.src]||"#94a3b8";
  var dis=!st.ok||e.dis;
  var why=!st.ok?st.why:(e.dis||"");
  return '<div class="cp-row" data-i="'+i+'" style="display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;cursor:'+(dis?"default":"pointer")+';'+(dis?"opacity:.5;":"")+(i===SEL?"background:#1d2742;":"")+'">'
   +'<span style="flex:none;font:800 10px CairoSB,sans-serif;padding:2px 7px;border-radius:999px;background:'+badge+'22;color:'+badge+';border:1px solid '+badge+'55">'+esc(e.src)+'</span>'
   +'<b style="font:700 13px CairoSB,sans-serif;color:#e8eefc;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(e.label)+'</b>'
   +(why?'<span style="flex:none;font:700 10.5px CairoSB,sans-serif;color:#ffb4b4">'+esc(why)+'</span>':'')
   +(e.grp?'<span style="flex:none;font:700 10.5px CairoSB,sans-serif;color:#8fa3bf;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(e.grp)+'</span>':'')
   +'</div>';
 }
 function render(){
  if(!listEl)return;
  filter(inp?inp.value:"");
  if(!F.length){
   listEl.innerHTML='<div style="padding:22px;text-align:center;color:#8fa3bf;font:700 12.5px CairoSB,sans-serif">مفيش نتيجة للكلمة دي</div>';
  }else{
   var h="";
   for(var i=0;i<F.length;i++)h+=rowHTML(F[i],i,stateOf(F[i]));
   listEl.innerHTML=h;
   [].slice.call(listEl.children).forEach(function(r){
    var i=+r.dataset.i;
    r.onmouseenter=function(){SEL=i;paintSel()};
    r.onclick=function(){run(i)};
   });
  }
  if(SEL>=F.length)SEL=Math.max(0,F.length-1);
  paintSel();
  var cnt=document.getElementById("cpCnt");
  if(cnt)cnt.textContent=F.length+" من "+E.length;
  T.renders++;
 }
 function paintSel(){
  if(!listEl)return;
  [].slice.call(listEl.children).forEach(function(r,i){
   if(!r.dataset)return;
   var on=(+r.dataset.i===SEL);
   r.style.background=on?"#1d2742":"";
   if(on&&r.scrollIntoView)r.scrollIntoView({block:"nearest"});
  });
 }
 function run(i){
  var e=F[i];if(!e)return;
  var st=stateOf(e);
  if(!st.ok){say(st.why);return}
  if(e.dis&&e.src==="إعداد"){/* صف إعداد معطّل؟ مش معطّل — ملاحظة بس */ }
  close();
  try{e.run()}catch(x){say("مش قادر ينفّذ: "+e.label)}
 }
 function open(){
  if(OPEN)return;
  shell();
  /* بنعيد بناء الجرد في كل فتحة: موديولات كتير بتضيف أزرارها بعد الإقلاع
     (capstudio، recstudio، audio17…) فجرد اتعمل مرة واحدة بيسيبها برّه */
  build();
  OPEN=1;ov.style.display="flex";inp.value="";SEL=0;
  var t0=performance.now();
  render();
  requestAnimationFrame(function(){T.open=performance.now()-t0;try{inp.focus()}catch(e){}});
  setTimeout(function(){try{inp.focus()}catch(e){}},0);
 }
 function close(){
  if(!OPEN)return;
  OPEN=0;if(ov)ov.style.display="none";
 }
 function toggle(){OPEN?close():open()}

 /* ---------- لوحة المفاتيح ---------- */
 try{
  window.addEventListener("keydown",function(e){
   var k=(e.key||"").toLowerCase();
   if((e.ctrlKey||e.metaKey)&&k==="k"&&!e.altKey&&!e.shiftKey){e.preventDefault();e.stopImmediatePropagation();toggle();return}
   if(!OPEN)return;
   if(k==="escape"){e.preventDefault();e.stopImmediatePropagation();close();return}
   if(k==="arrowdown"){e.preventDefault();e.stopImmediatePropagation();SEL=Math.min(F.length-1,SEL+1);paintSel();return}
   if(k==="arrowup"){e.preventDefault();e.stopImmediatePropagation();SEL=Math.max(0,SEL-1);paintSel();return}
   if(k==="enter"){e.preventDefault();e.stopImmediatePropagation();run(SEL);return}
  },true);
 }catch(e){}

 window.CMDPAL={
  open:open,close:close,toggle:toggle,
  count:function(){return E.length},
  entries:function(){return E},
  search:function(q){if(!E.length)build();var r=filter(q);var by={};r.forEach(function(e){by[e.src]=(by[e.src]||0)+1});return {ms:+T.search.toFixed(2),count:r.length,bySrc:by}},
  timings:function(){return {build:+T.build.toFixed(2),open:+T.open.toFixed(2),search:+T.search.toFixed(2),entries:E.length}},
  rows:function(){return [].slice.call(document.querySelectorAll("#cpList .cp-row")).map(function(r){return {label:r.querySelector("b").textContent,src:r.children[0].textContent,dis:r.style.opacity==="0.5"}})},
  run:run,rebuild:function(){build();if(OPEN)render();return E.length}
 };
})();
