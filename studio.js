/* ==========================================================
   studio.js — PRO MOTION GRAPHICS & 3D STUDIO
   لوحة الأدوات + محرر كل أداة (معاينة حقيقية، تشغيل، تصدير،
   إضافة إلى Timeline). كل أداة في ملف مستقل وبتتحمّل عند فتحها.
   ========================================================== */
const STU={open:false,tool:null,params:null,t:0,playing:false,raf:0,el:null,cv:null,host:null,
 draft(id){return STC.read("draft."+id,null)},saveDraft(){if(this.tool)STC.write("draft."+this.tool.id,{params:this.params,dur:this.dur})}};

try{window.STU=STU}catch(e){}

function stEsc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}

function stCard(t){
 const fav=STC.isFav(t.id);
 return `<div class="stc" data-id="${t.id}">
  <div class="stc-ic">${t.icon||"◆"}</div>
  <div class="stc-tx"><b>${stEsc(t.name)}</b><span>${stEsc(t.desc||"")}</span></div>
  <button class="stc-fav${fav?" on":""}" data-fav="${t.id}" title="مفضلة">${fav?IGF("star",14):IG("star",14)}</button>
  <button class="stc-go ds-btn pri" data-open="${t.id}">افتح</button>
 </div>`}

function stShell(){
 if(STU.el)return STU.el;
 const el=document.createElement("div");el.id="studio";
 el.style.cssText="position:fixed;inset:0;z-index:340;display:none;flex-direction:column;background:linear-gradient(170deg,#0c1020,#141a2e 60%,#0a0e1a);direction:rtl;color:var(--tx);font-family:inherit";
 document.body.appendChild(el);
 const st=document.createElement("style");st.textContent=`
 #studio.on{display:flex!important}
 #studio .sth{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln);background:#0b0f1ccc;backdrop-filter:blur(8px);flex:none}
 #studio .sth b{font-size:14px}
 #studio .sth .sp{flex:1}
 #studio .stb{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
 #studio .stgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
 #studio .stc{position:relative;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--ds-r-xl);
   background:linear-gradient(160deg,var(--ds-card1),var(--ds-card2));border:1px solid var(--ds-cardLn);
   box-shadow:0 12px 26px #000a,inset 0 1px 0 #ffffff22}
 #studio .stc-ic{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:22px;
   background:linear-gradient(160deg,var(--ac),var(--ac2));box-shadow:0 6px 14px #0009,inset 0 1px 0 #ffffff66}
 #studio .stc-tx{display:flex;flex-direction:column;gap:3px}
 #studio .stc-tx b{font-size:13.5px}
 #studio .stc-tx span{font-size:11px;color:var(--mu);line-height:1.6}
 #studio .stc-fav{position:absolute;inset-inline-start:8px;top:8px;width:28px;height:28px;border-radius:10px;border:1px solid var(--ln);
   background:#0006;color:var(--mu);font-size:15px;cursor:pointer}
 #studio .stc-fav.on{color:#ffd166;border-color:#ffd16655}
 #studio .stcat{display:flex;gap:6px;overflow:auto;padding-bottom:2px}
 #studio .stcat button{flex:none;padding:6px 10px;border-radius:999px;border:1px solid var(--ln);background:#0006;color:var(--mu);font-size:11.5px;font-weight:700;cursor:pointer}
 #studio .stcat button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #studio .sed{flex:1;display:none;flex-direction:column;min-height:0}
 #studio .sed.on{display:flex}
 #studio .sedh{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--ln);flex:none}
 #studio .sedb{flex:1;display:flex;min-height:0;gap:10px;padding:10px}
 #studio .stpv{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;background:
   repeating-conic-gradient(#1a1f30 0% 25%,#141926 0% 50%) 50%/22px 22px;border:1px solid var(--ln);border-radius:var(--ds-r-l);overflow:hidden}
 #studio .stpv canvas{max-width:100%;max-height:100%;display:block;box-shadow:0 10px 30px #000a}
 #studio .stpanel{flex:0 0 300px;max-width:44vw;overflow:auto;padding-inline-end:2px}
 #studio .stbar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-top:1px solid var(--ln);flex:none;flex-wrap:wrap}
 #studio .stbar .grow{flex:1;min-width:120px}
 #studio .stbar input[type=range]{flex:1;min-width:90px}
 #studio .sttime{font-variant-numeric:tabular-nums;font-size:12px;color:var(--mu);min-width:92px;text-align:center;direction:ltr}
 #studio .ds-seg{flex-wrap:wrap}
 #studio .ds-seg button{flex:1 1 28%;min-width:62px}
 #studio.hidedash .stcat,#studio.hidedash .stgrid{display:none}
 #studio .stexp{display:contents}
 #studio .sttg{display:none;flex:none}
 #studio.pvoff .stpv{display:none}
 #studio.exoff .stexp{display:none}
 @media (max-width:820px){
  #studio .sedh{flex-wrap:wrap}
  #studio .sedb{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;flex-direction:column;padding:8px;gap:8px}
  #studio .stpanel{flex:none;max-width:none;width:100%;overflow:visible;padding-bottom:4px}
  #studio .stpv{flex:none;max-height:none}
  #studio .stpv canvas{max-height:52vh}
  #studio .sth{backdrop-filter:none;-webkit-backdrop-filter:none;background:#0b0f1c}
  #studio .stbar{backdrop-filter:none;-webkit-backdrop-filter:none}
  #studio .sttg{display:inline-flex}
  #studio .stexp{display:flex;flex-wrap:wrap;gap:6px;flex:1 1 100%}
  #studio .stbar{background:#0b0f1cf2;backdrop-filter:blur(8px)}
  #studio .stbar .ds-btn{min-width:0}
  #studio .stgrid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}
 }
 `;document.head.appendChild(st);
 el.innerHTML=`<div class="sth"><b>${IG('film',14)} استوديو الموشن والـ3D</b><span class="sp"></span>
   <input id="stSearch" class="ds-in" placeholder="ابحث عن أداة…" style="width:180px;flex:none">
   <button id="stClose" class="ds-btn gh" style="flex:none;min-width:80px">إغلاق</button></div>
  <div class="stb">
   <div class="stcat" id="stCat"></div>
   <div class="stgrid" id="stGrid"></div>
   <div class="sed" id="stEd">
    <div class="sedh"><button id="stBack" class="ds-btn gh" style="flex:none;min-width:86px">رجوع</button><b id="stName" style="font-size:13.5px"></b><span class="sp" style="flex:1"></span>
      <button id="stTgPv" class="ds-btn gh sttg" style="flex:none;min-width:92px">طي المعاينة</button><button id="stSaveP" class="ds-btn gh" style="flex:none;min-width:110px">حفظ المشروع</button></div>
    <div class="sedb"><div class="stpv" id="stPv"></div><div class="stpanel" id="stPanel"></div></div>
    <div class="stbar">
      <button id="stPlay" class="ds-btn" style="flex:none;min-width:78px">▶ تشغيل</button>
      <input id="stSeek" type="range" min="0" max="1000" value="0">
      <span class="sttime" id="stTime">0.00 / 5.00</span>
      <label class="ds-lab" style="margin:0;flex:none">المدة</label>
      <input id="stDur" class="ds-in" type="number" min="0.5" max="60" step="0.5" value="5" style="width:74px;flex:none">
      <button id="stTgEx" class="ds-btn gh sttg" style="flex:none;min-width:96px" title="طي أو فتح جزء التصدير">طي التصدير</button>
      <span class="stexp" id="stExp">
      <select id="stFr" class="ds-in" style="width:108px;flex:none" title="مقاس التصدير"></select>
      <button id="stPng" class="ds-btn gh" style="flex:none;min-width:70px" title="صورة ثابتة PNG بالمقاس الحالي">PNG</button>
      <button id="stExV" class="ds-btn" style="flex:none;min-width:64px" title="فيديو كامل الإطار بالمقاس المختار">MP4</button>
      <button id="stExA" class="ds-btn" style="flex:none;min-width:64px" title="تراكب بشفافية حقيقية (ProRes 4444 MOV أو تسلسل PNG)">ألفا</button>
      <button id="stExC" class="ds-btn" style="flex:none;min-width:70px" title="نفس المحتوى على أخضر موحّد للتركيب بالكروما">كروما</button>
      <button id="stExK" class="ds-btn" style="flex:none;min-width:84px" title="حزمة مشروع كامتازيا بطبقة المحتوى">كامتازيا</button>
      <button id="stAdd" class="ds-btn pri" style="flex:none;min-width:150px">إضافة إلى Timeline</button>
      </span>
      <span class="sttime" id="stExSt" style="flex-basis:100%"></span>
    </div>
   </div>
  </div>`;
 const $=s=>el.querySelector(s);
 $("#stClose").onclick=()=>STU.close();
 $("#stBack").onclick=()=>STU.back();
 $("#stPlay").onclick=()=>STU.toggle();
 $("#stSeek").oninput=e=>{STU.t=+e.target.value/1000*(STU.dur||5);STU.paint()};
 $("#stDur").onchange=e=>{STU.dur=Math.max(.5,Math.min(60,+e.target.value||5));STU.saveDraft();STU.paint()};
 $("#stPng").onclick=()=>STU.exportPNG();
 const tgPv=$("#stTgPv"),tgEx=$("#stTgEx");
 const stGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
 const stSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
 if(tgPv)tgPv.onclick=()=>{const off=el.classList.toggle("pvoff");tgPv.textContent=off?"إظهار المعاينة":"طي المعاينة";stSet("goby.stPv",off?"0":"1")};
 const setEx=off=>{el.classList.toggle("exoff",off);if(tgEx)tgEx.textContent=off?"فتح التصدير":"طي التصدير";stSet("goby.stEx",off?"0":"1")};
 if(tgEx){tgEx.onclick=()=>setEx(!el.classList.contains("exoff"));
  if(window.innerWidth<=820&&stGet("goby.stEx")!=="1")setEx(true);}

 $("#stAdd").onclick=()=>STU.addToTimeline();
 if(window.STEXPORT){const fr=$("#stFr");fr.innerHTML=STEXPORT.LIST.map(([v,l])=>`<option value="${v}">${l}</option>`).join("");
  const stt=$("#stExSt");
  const run=async(fn)=>{const bs=["#stExV","#stExA","#stExC","#stExK","#stPng","#stAdd"].map(s=>$(s));bs.forEach(b=>b&&(b.disabled=true));
   try{const r=await fn(q=>{if(stt)stt.textContent="بيصدّر… "+Math.round(q*100)+"%"});
    if(stt)stt.textContent=r&&r.W?("تم: "+r.W+"×"+r.H+(r.codec?" ("+r.codec+")":"")):"تم";
    if(typeof toast==="function")toast("التصدير خلص")}catch(e){if(stt)stt.textContent="فشل: "+String(e&&e.message||e).slice(0,100);
    if(typeof toast==="function")toast("التصدير فشل: "+String(e&&e.message||e).slice(0,100))}
   finally{bs.forEach(b=>b&&(b.disabled=false))}};
  const P=()=>Object.assign({},STU.params,{dur:STU.dur});
  $("#stExV").onclick=()=>run(q=>STEXPORT.exportVideo(STU.tool,P(),fr.value,q));
  $("#stExA").onclick=()=>run(q=>STEXPORT.exportOverlay(STU.tool,P(),fr.value,"alpha",q));
  $("#stExC").onclick=()=>run(q=>STEXPORT.exportOverlay(STU.tool,P(),fr.value,"chroma",q));
  $("#stExK").onclick=()=>run(q=>STEXPORT.exportCamtasia(STU.tool,P(),fr.value,q));
 }else{["#stFr","#stExV","#stExA","#stExC","#stExK"].forEach(s=>{const b=$(s);if(b)b.style.display="none"})}
 $("#stSaveP").onclick=()=>STU.saveProject();
 $("#stSearch").oninput=()=>STU.paintGrid();
 el.querySelector("#stCat").onclick=e=>{const b=e.target.closest("button");if(!b)return;STU.cat=b.dataset.c;STU.paintGrid()};
 el.querySelector("#stGrid").onclick=e=>{
  const f=e.target.closest("[data-fav]");if(f){const id=f.dataset.fav;STC.setFav(id,!STC.isFav(id));STU.paintGrid();return}
  const o=e.target.closest("[data-open]");if(o)STU.openTool(o.dataset.open)};
 STU.el=el;return el};

STU.paintGrid=function(){
 if(!this.el)return;
 const el=this.el,cat=this.cat||"all",q=(el.querySelector("#stSearch").value||"").trim().toLowerCase();
 const cats=["all"].concat([...new Set(STC.list().map(t=>t.cat))]);
 el.querySelector("#stCat").innerHTML=cats.map(c=>`<button data-c="${c}" class="${c===cat?"on":""}">${c==="all"?"كل الأدوات":stEsc(c)}</button>`).join("");
 let list=STC.list().filter(t=>(cat==="all"||t.cat===cat)&&(!q||(t.name+" "+t.desc+" "+t.id).toLowerCase().includes(q)));
 const favs=new Set(STC.favs()),rec=STC.recent();
 const rk=id=>{const i=rec.indexOf(id);return i<0?99:i};
 list=list.map((t,i)=>({t,i})).sort((a,b)=>((favs.has(b.t.id)?1:0)-(favs.has(a.t.id)?1:0))||(rk(a.t.id)-rk(b.t.id))||(a.i-b.i)).map(o=>o.t);
 el.querySelector("#stGrid").innerHTML=
  (list.length?list.map(t=>stCard(t)).join(""):`<p class="ds-note" style="grid-column:1/-1">مفيش أداة بالاسم ده.</p>`);
};

STU.open=function(){stShell();this.paintGrid();this.el.classList.add("on");this.el.classList.remove("hidedash");this.el.querySelector("#stEd").classList.remove("on");this.open_=true};
STU.close=function(){this.stop();if(!this.el)return;this.el.classList.remove("on");this.open_=false;if(this.tool&&this.tool.destroy)try{this.tool.destroy()}catch(e){}};
STU.back=function(){this.stop();if(this.tool&&this.tool.destroy)try{this.tool.destroy()}catch(e){}
 this.tool=null;this.el.querySelector("#stEd").classList.remove("on");this.el.classList.remove("hidedash");this.paintGrid()};

STU.ensureLib=function(t){
 if(!t.lib||window[t.lib])return Promise.resolve(true);
 if(!t.libSrc)return Promise.resolve(false);
 return new Promise(res=>{const s=document.createElement("script");s.src=t.libSrc;
  s.onload=()=>res(true);s.onerror=()=>res(false);document.head.appendChild(s)});
};
STU.openTool=function(id){
 const t=STC.get(id);if(!t)return;
 if(t.lib&&!window[t.lib]){STU.ensureLib(t).then(()=>{STU.openTool(id)});if(typeof toast==="function")toast("بحمّل مكتبة "+t.lib+"…");return}
 this.tool=t;STC.pushRecent(id);
 const d=this.draft(id)||{};
 this.params=JSON.parse(JSON.stringify(d.params||(t.defaults?t.defaults():{})));
 if(!d.params){try{const pw=typeof S!=="undefined"&&S.w,ph=typeof S!=="undefined"&&S.h;if(pw&&ph){const P=this.params;
   if("w" in P&&"h" in P){const k=Math.min(1,1920/Math.max(pw,ph));P.w=Math.round(pw*k/2)*2;P.h=Math.round(ph*k/2)*2}
   if(P.fmt&&"fmt" in P){P.fmt=pw>ph*1.2?"cover":ph>pw*1.2?"story":"post"}}}catch(e){}}
 this.dur=d.dur||(this.params.dur||5);
 const el=this.el;
 el.querySelector("#stEd").classList.add("on");el.classList.add("hidedash");
 el.querySelector("#stName").textContent=t.name;
 el.querySelector("#stDur").value=this.dur;
 const pv=el.querySelector("#stPv");
 pv.innerHTML="";const cv=document.createElement("canvas");
 let sz={w:1080,h:1080};try{sz=t.size?t.size(this.params):sz}catch(e){}
 cv.width=sz.w;cv.height=sz.h;pv.appendChild(cv);this.cv=cv;
 const panel=el.querySelector("#stPanel");
 panel.innerHTML=`<div class="ds-card" style="margin:0"><div class="ds-hd"><span class="ds-ic">${t.icon||"◆"}</span><b>${stEsc(t.name)}</b></div>
   <p class="ds-note" style="margin-top:0">${stEsc(t.help||t.desc||"")}</p><div id="stCtl"></div></div>`;
 const host=panel.querySelector("#stCtl");
 const ctx={set:(patch,rebuild)=>{Object.assign(this.params,patch||{});
   if(rebuild&&this.tool&&this.tool.rebuild)try{this.tool.rebuild(this.params)}catch(e){}
   this.saveDraft();this.paint()},
  get:()=>this.params,rerender:()=>this.paint()};
 if(t.ui)try{t.ui(host,ctx)}catch(e){host.innerHTML=`<p class="ds-note">خطأ في بناء الإعدادات: ${stEsc(e.message)}</p>`}
 this.t=0;this.paint();
 if(t.init)try{t.init(this.params)}catch(e){}
 this.play();
};

STU.paint=function(){
 if(!this.cv||!this.tool)return;
 const cv=this.cv;
 try{this.tool.render(cv,this.params,this.t,{dur:this.dur})}catch(e){console.error("studio render",e)}
 const tm=this.el.querySelector("#stTime");if(tm)tm.textContent=this.t.toFixed(2)+" / "+(this.dur||0).toFixed(2);
 const sk=this.el.querySelector("#stSeek");if(sk&&document.activeElement!==sk)sk.value=String(Math.round(this.t/(this.dur||5)*1000));
};
STU.play=function(){this.stop();this.playing=true;this.el.querySelector("#stPlay").textContent="⏸ إيقاف";
 const t0=performance.now()-this.t*1000;let last=-1e9;
 const step=ts=>{if(!this.playing)return;this.raf=requestAnimationFrame(step);
  const now=ts||performance.now();
  // المعاينة مخفية أو الاستوديو مقفول: الوقت بيمشي لكن مفيش رسم
  if(this.el&&(this.el.classList.contains("pvoff")||!this.el.classList.contains("on")))return;
  if(now-last<32)return;last=now;
  this.t=((now-t0)/1000)%(this.dur||5);this.paint()};
 this.raf=requestAnimationFrame(step)};
STU.stop=function(){this.playing=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;
 if(this.el){const b=this.el.querySelector("#stPlay");if(b)b.textContent="▶ تشغيل"}};
STU.toggle=function(){this.playing?this.stop():this.play()};

STU.exportPNG=async function(){
 if(!this.cv||!this.tool)return;
 this.tool.render(this.cv,this.params,this.t,{dur:this.dur});
 const ok=await stExportPNG(this.cv,"studio-"+(this.tool.id)+"-"+Math.round(this.t*100)+".png");
 if(typeof toast==="function")toast(ok?"اتصدّرت صورة PNG":"التصدير فشل — جرّب تاني");
};
STU.saveProject=function(){
 if(!this.tool)return;
 const p={id:this.pid||(this.pid=STC.newId()),tool:this.tool.id,params:JSON.parse(JSON.stringify(this.params)),dur:this.dur};
 STC.saveProject(p);STC.write("draft."+this.tool.id,{params:this.params,dur:this.dur});
 if(typeof toast==="function")toast("اتحفظ المشروع: "+this.tool.name);
};
STU.addToTimeline=function(){
 if(!this.tool)return;
 const p={tool:this.tool.id,params:JSON.parse(JSON.stringify(this.params)),dur:this.dur};
 const c=STCLIP.addToTimeline(p);
 if(!c){if(typeof toast==="function")toast("مش قادر أضيف — التايم لاين مش جاهز");return}
 this.saveProject();this.close();
};
