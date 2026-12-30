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
 #studio .stc{position:relative;display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--ds-r-xl);cursor:pointer;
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
 /* ===== معاينة عائمة: سحب حر، تصغير/تكبير، تثبيت، إغلاق ===== */
 #studio .stpvw{flex:1;min-width:0;display:flex;min-height:0}
 #studio .stpvw .flthd{display:none}
 #studio .stpvw.flt{position:fixed;z-index:390;display:flex;flex-direction:column;min-width:140px;min-height:90px;
   border:1px solid var(--ac);border-radius:12px;background:#0b1020;box-shadow:0 18px 50px #000d;overflow:hidden;
   transition:left .16s ease,top .16s ease,width .16s ease,height .16s ease}
 #studio .stpvw.flt .flthd{display:flex;align-items:center;gap:4px;padding:3px 5px;flex:none;
   background:linear-gradient(#182034,#111726);border-bottom:1px solid var(--ln);cursor:grab;touch-action:none;
   font-size:11px;color:#cfd6e6;user-select:none;-webkit-user-select:none}
 #studio .stpvw.flt.drag .flthd{cursor:grabbing}
 #studio .stpvw.flt .flthd b{font-size:11px;font-weight:700;letter-spacing:.2px}
 #studio .stpvw.flt .fltbtn{flex:none;width:24px;height:21px;padding:0;border-radius:6px;border:1px solid var(--ln);
   background:#0a0f1c;color:#cfd6e6;font-size:12px;line-height:1;cursor:pointer}
 #studio .stpvw.flt .fltbtn.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #studio .stpvw.flt .stpv{flex:1;min-height:0;border:0;border-radius:0;background:repeating-conic-gradient(#1a1f30 0% 25%,#141926 0% 50%) 50%/18px}
 #studio .stpvw.flt .stpv canvas{max-width:100%;max-height:100%;box-shadow:none}
 #studio .stpvw.flt .fltrz{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize;touch-action:none;
   background:linear-gradient(135deg,transparent 46%,#54607d 47%,#54607d 55%,transparent 56%)}
 /* ===== ولا لوحة إعدادات تتقطع: حجم على قد المحتوى والشاشة، وسكرول جوّاها لو زادت ===== */
 #studio .stb{padding-bottom:calc(20px + env(safe-area-inset-bottom))}
 #studio .stpanel{padding-bottom:calc(14px + env(safe-area-inset-bottom))}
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
  #studio .stpvw.flt{max-width:calc(100vw - 12px)}
  #studio .stpanel{padding-bottom:calc(var(--stbarh,180px) + 16px + env(safe-area-inset-bottom))}
  #studio .sedb{padding-bottom:calc(var(--stbarh,180px) + 8px)}
  #studio .stbar{position:sticky;bottom:0;z-index:6}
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
      <button id="stFloat" class="ds-btn gh sttg" style="flex:none;min-width:104px" title="معاينة عائمة: تسحبها في أي مكان، تصغّرها، تثبتها، أو تقفلها">معاينة عائمة</button><button id="stTgPv" class="ds-btn gh sttg" style="flex:none;min-width:92px">طي المعاينة</button><button id="stSaveP" class="ds-btn gh" style="flex:none;min-width:110px">حفظ المشروع</button></div>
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
      <button id="stExQ" class="ds-btn" style="flex:none;min-width:64px" title="ألفا سريع: MOV qtrle — تصدير أسرع ~٢.٤ مرة، الملف أكبر ~١.٥ مرة">ألفا سريع</button>
      <button id="stExC" class="ds-btn" style="flex:none;min-width:104px" title="تصدير مفرغ: الكارت على خلفية خضرا موحّدة (#00B140) — نزّله على التايم لاين وشغّل عليه الكروما كي عشان يطلع بخلفية شفافة">تصدير مفرغ</button>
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
 $("#stSeek").oninput=e=>{STU.t=+e.target.value/1000*(STU.dur||5);try{if(STU.tool&&STU.tool.sounds)STU.sndSync()}catch(_){}STU.paint()};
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
  /* المقاس المختار لازم يحدّد مقاس الـPNG فعلاً (كان الـselect مفيش عليه مستمع، والـPNG بيطلع بمقاس المعاينة) */
  const syncSz=()=>{try{STU.sz=STEXPORT.sizeFor(STU.tool,STU.params,fr.value)}catch(e){STU.sz=null}};
  fr.onchange=syncSz; STU.syncSz=syncSz; syncSz();
  const stt=$("#stExSt");
  const run=async(fn)=>{const bs=["#stExV","#stExA","#stExQ","#stExC","#stExK","#stPng","#stAdd"].map(s=>$(s));bs.forEach(b=>b&&(b.disabled=true));
   try{if(STU.tool&&STU.tool.sounds){await STU.sndLoad();STU.sndSync()}}catch(e){}
   try{const r=await fn(q=>{if(stt)stt.textContent="بيصدّر… "+Math.round(q*100)+"%"});
    if(stt){const au=r&&r.W?((r.audioState==="aac"||r.audioState==="pcm")?" + صوت":(r.audio?" (الصوت اتصدّر لوحده — المتصفح مش بيشفّر AAC)":" من غير صوت")):"";
     stt.textContent=r&&r.W?("تم: "+r.W+"×"+r.H+(r.codec?" ("+r.codec+")":"")+au):"تم"}
    if(typeof toast==="function")toast("التصدير خلص")}catch(e){if(stt)stt.textContent="فشل: "+String(e&&e.message||e).slice(0,100);
    if(typeof toast==="function")toast("التصدير فشل: "+String(e&&e.message||e).slice(0,100))}
   finally{bs.forEach(b=>b&&(b.disabled=false))}};
  const P=()=>Object.assign({},STU.params,{dur:STU.dur});
  $("#stExV").onclick=()=>run(q=>STEXPORT.exportVideo(STU.tool,P(),fr.value,q));
  $("#stExA").onclick=()=>run(q=>STEXPORT.exportOverlay(STU.tool,P(),fr.value,"alpha",q));
  const qb=$("#stExQ");if(qb)qb.onclick=()=>run(q=>STEXPORT.exportOverlay(STU.tool,P(),fr.value,"qtrle",q));
  $("#stExC").onclick=()=>run(q=>STEXPORT.exportOverlay(STU.tool,P(),fr.value,"chroma",q));
  $("#stExK").onclick=()=>run(q=>STEXPORT.exportCamtasia(STU.tool,P(),fr.value,q));
 }else{["#stFr","#stExV","#stExA","#stExQ","#stExC","#stExK"].forEach(s=>{const b=$(s);if(b)b.style.display="none"})}
 $("#stSaveP").onclick=()=>STU.saveProject();
 $("#stSearch").oninput=()=>STU.paintGrid();
 el.querySelector("#stCat").onclick=e=>{const b=e.target.closest("button");if(!b)return;STU.cat=b.dataset.c;STU.paintGrid()};
 el.querySelector("#stGrid").onclick=e=>{
  const f=e.target.closest("[data-fav]");if(f){const id=f.dataset.fav;STC.setFav(id,!STC.isFav(id));STU.paintGrid();return}
  const o=e.target.closest("[data-open]");if(o){STU.openTool(o.dataset.open);return}
  /* الكارت كله بيفتح الأداة، مش زرار «افتح» بس */
  const card=e.target.closest(".stc[data-id]");if(card)STU.openTool(card.dataset.id)};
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
 const _g=el.querySelector("#stGrid");
 if(!list.length){_g.innerHTML=`<p class="ds-note" style="grid-column:1/-1">مفيش أداة بالاسم ده.</p>`;return}
 /* الكروت بتتبني على دفعات (~١٠ في الفريم) بدل ما الـ٣٦ كارت يتبنوا في تاسك واحد */
 const _tok=(STU._paintTok=(STU._paintTok||0)+1);
 _g.innerHTML="";
 let _i=0;
 const _step=function(){
  if(_tok!==STU._paintTok)return;
  const part=list.slice(_i,_i+10);_i+=10;
  if(part.length)_g.insertAdjacentHTML("beforeend",part.map(function(t){return stCard(t)}).join(""));
  if(_i<list.length)(window.requestAnimationFrame||function(f){setTimeout(f,16)})(_step);
 };
 _step();
};

function stFixBar(){
 try{
  const b=STU.el&&STU.el.querySelector(".stbar");if(!b)return;
  const h=Math.round(b.getBoundingClientRect().height);
  if(h>0)STU.el.style.setProperty("--stbarh",h+"px");
 }catch(e){}
}
addEventListener("resize",()=>{clearTimeout(window._stbT);window._stbT=setTimeout(stFixBar,120)});
STU.open=function(){stShell();this.paintGrid();this.el.classList.add("on");this.el.classList.remove("hidedash");this.el.querySelector("#stEd").classList.remove("on");this.open_=true;stFixBar();setTimeout(stFixBar,60)};
STU.close=function(){this.stop();if(!this.el)return;this.el.classList.remove("on");this.open_=false;if(this.tool&&this.tool.destroy)try{this.tool.destroy()}catch(e){}};
STU.back=function(){this.stop();
 const _id=this.tool&&this.tool.id;
 if(this.tool&&this.tool.destroy)try{this.tool.destroy()}catch(e){}
 /* الكاش التقيل بيتفك، بس الأداة تفضل مسجّلة: لو شيلناها من السجل، السكربت بيتحمّل تاني
    وهو بيرجع من أوله (if(window.ST...) return) فمش بيتسجل، والنتيجة إن الأداة نفسها مش بتفتح
    تاني بعد «رجوع» في نفس الجلسة. */
 if(_id){try{STCLIP.free(_id)}catch(e){}}
 this.tool=null;this.el.querySelector("#stEd").classList.remove("on");this.el.classList.remove("hidedash");this.paintGrid()};

STU.ensureLib=function(t){
 if(!t.lib||window[t.lib])return Promise.resolve(true);
 if(!t.libSrc)return Promise.resolve(false);
 return new Promise(res=>{const s=document.createElement("script");s.src=t.libSrc;
  s.onload=()=>res(true);s.onerror=()=>res(false);document.head.appendChild(s)});
};
STU.loadTool=function(id){
 const e=(window.TOOLMAN||[]).find(x=>x.id===id);
 if(!e)return Promise.resolve(false);
 STU._load=STU._load||{};
 if(STU._load[id])return STU._load[id];
 STU._load[id]=new Promise(res=>{
  const sc=document.createElement("script");sc.src=e.file;sc.async=true;
  sc.onload=()=>res(!!STC.get(id));
  sc.onerror=()=>res(false);
  document.head.appendChild(sc);
 });
 return STU._load[id];
};
STU.openTool=function(id){
 const t0=STC.get(id);
 if(!t0||t0.stub){
  if(typeof toast==="function")toast("بحمّل الأداة…");
  STU.loadTool(id).then(ok=>{if(STU._load)STU._load[id]=null;
   if(ok)STU.openTool(id);else if(typeof toast==="function")toast("مش قادر أحمّل الأداة")});
  return;
 }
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
 el.querySelector("#stEd").classList.add("on");el.classList.add("hidedash");stFixBar();setTimeout(stFixBar,80);
 el.querySelector("#stName").textContent=t.name;
 el.querySelector("#stDur").value=this.dur;
 const pv=el.querySelector("#stPv");
 pv.innerHTML="";const cv=document.createElement("canvas");
 let sz={w:1080,h:1080};try{sz=t.size?t.size(this.params):sz}catch(e){}
 this.sz=sz;this.pq=stuPQ(t,sz);
 cv.width=Math.max(2,Math.round(sz.w*this.pq));cv.height=Math.max(2,Math.round(sz.h*this.pq));cv.style.aspectRatio=sz.w+"/"+sz.h;
 pv.appendChild(cv);this.cv=cv;
 const panel=el.querySelector("#stPanel");
 panel.innerHTML=`<div class="ds-card" style="margin:0"><div class="ds-hd"><span class="ds-ic">${t.icon||"◆"}</span><b>${stEsc(t.name)}</b></div>
   <p class="ds-note" style="margin-top:0">${stEsc(t.help||t.desc||"")}</p><p class="ds-note" id="stPqNote" style="margin:2px 0 8px"></p><div id="stCtl"></div></div>`;
 const host=panel.querySelector("#stCtl");
 const ctx={set:(patch,rebuild)=>{Object.assign(this.params,patch||{});
   if(rebuild&&this.tool&&this.tool.rebuild)try{this.tool.rebuild(this.params)}catch(e){}
   if(this.tool&&this.tool.sounds)try{this.sndSync();this.sndPaint&&this.sndPaint()}catch(e){}
   this.saveDraft();this.paint();
   /* معاينة المشروع (#cv) مش بتترسم تاني لما باراميتر الأداة يتغير، لأن توقيع الرسم
      مابيشملش st.params. من غير ده، مقابض الأداة بتبان ميتة في الكادر. */
   try{if(window.forcePaint)forcePaint()}catch(e){}},
  get:()=>this.params,rerender:()=>this.paint()};
 if(t.overlay)try{t.overlay(pv,cv,ctx)}catch(e){}
 if(t.ui)try{t.ui(host,ctx)}catch(e){host.innerHTML=`<p class="ds-note">خطأ في بناء الإعدادات: ${stEsc(e.message)}</p>`}
 try{stuSizeCv(this)}catch(e){}
 if(t.sounds){
  const cfg=STU.sndCfg(t.id);
  const sc=document.createElement("div");
  sc.className="ds-card";sc.style.margin="10px 0 0";
  sc.innerHTML=`<div class="ds-hd"><span class="ds-ic">♪</span><b>صوت الأداة</b></div>
   <label class="ds-chk" style="margin-top:0"><input type="checkbox" id="stSndOn" ${cfg.on?"checked":""}><span>الصوت شغّال في المعاينة والتصدير</span></label>
   <label class="ds-lab" style="margin-top:6px">المستوى الكلي <input class="ds-in" type="range" id="stSndG" min="0" max="1.5" step="0.05" value="${cfg.gain}"></label>
   <div id="stSndRows" style="display:flex;flex-direction:column;gap:6px;margin-top:8px"></div>
   <div class="ds-row" style="gap:6px;align-items:center;margin-top:8px">
    <select class="ds-in" id="stSndPick" style="flex:1;min-width:0"></select>
    <button class="ds-btn" id="stSndAdd" style="flex:none">أضف تأثير</button>
   </div>
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" id="stSndTry" style="flex:1">جرّب الأصوات</button></div>
   <p class="ds-note" id="stSndList" style="margin-bottom:0">بحمّل الأصوات…</p>`;
  panel.appendChild(sc);
  const rowsEl=sc.querySelector("#stSndRows"),pickEl=sc.querySelector("#stSndPick"),
        onEl=sc.querySelector("#stSndOn"),gEl=sc.querySelector("#stSndG"),
        tryB=sc.querySelector("#stSndTry"),lst=sc.querySelector("#stSndList");
  const man=()=>(window.SND&&SND.man&&SND.man.events)||{};
  const lab=id=>{const d=man()[id]||{};return d.label||id};
  const lib=()=>Object.keys(man()).filter(k=>{const d=man()[k];return d&&d.src&&d.kind!=="loop"})
   .sort((a,b)=>{const fa=/^foley\//.test(man()[a].src)?0:1,fb=/^foley\//.test(man()[b].src)?0:1;return fa-fb});
  const fillPick=()=>{if(!pickEl)return;
   const cur=pickEl.value;
   pickEl.innerHTML=lib().map(k=>`<option value="${k}">${stEsc(lab(k))}</option>`).join("");
   if(cur&&lib().indexOf(cur)>=0)pickEl.value=cur};
  const ANCN={release:"لحظة الفك",swing1:"أول تأرجح",swing2:"تاني تأرجح",spin:"بداية اللفة"};
  const rowHtml=(k,name,o,isX,atT)=>{
   const d=man()[k]||{};
   const cur=o.src||"";
   const opts=`<option value="">الأصلي (${stEsc(d.label||"")})</option>`+
     lib().filter(x=>x!==k).map(x=>`<option value="${man()[x].src}" ${cur===man()[x].src?"selected":""}>${stEsc(lab(x))}</option>`).join("");
   const anc=o.anchor||"release";
   const ancSel=isX?`<label class="ds-lab" style="margin-top:4px">وقت التركيب
     <select class="ds-in" data-anchor>${Object.keys(ANCN).map(a=>`<option value="${a}" ${anc===a?"selected":""}>${ANCN[a]}</option>`).join("")}</select></label>`:"";
   return `<details data-k="${k}" style="background:rgba(255,255,255,.04);border-radius:9px;padding:6px 8px">
    <summary style="cursor:pointer;font-size:12px;font-weight:700;display:flex;gap:6px;align-items:center">
     <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${stEsc(name)}</span>
     ${atT!=null?'<span style="opacity:.55;font-size:11px;font-variant-numeric:tabular-nums">@'+atT.toFixed(2)+'ث</span>':""}
     ${isX?'<span style="opacity:.6;font-size:11px">مضاف</span>':""}
     <span style="opacity:.5;font-size:11px">▾</span>
    </summary>
    <label class="ds-chk" style="margin-top:6px"><input type="checkbox" data-on ${o.on===0?"":"checked"}><span>شغّال</span></label>
    <label class="ds-lab" style="margin-top:4px">المستوى <input class="ds-in" type="range" data-gain min="0" max="1.5" step="0.05" value="${o.gain==null?1:o.gain}"></label>
    <label class="ds-lab" style="margin-top:4px">الصوت <select class="ds-in" data-src>${opts}</select></label>
    ${ancSel}
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">إزاحة (ms)<input class="ds-in" type="number" step="20" data-off value="${o.off||0}"></label>
     <label class="ds-lab" style="margin:0;flex:1">تكرار<input class="ds-in" type="number" min="1" max="8" step="1" data-rep value="${o.rep||1}"></label>
     <label class="ds-lab" style="margin:0;flex:1">كل (ث)<input class="ds-in" type="number" min="0.05" step="0.05" data-gap value="${o.gap||0.35}"></label>
    </div>
    ${isX?'<div class="ds-acts" style="margin-top:6px"><button class="ds-btn" data-del="'+k.slice(2)+'" style="flex:1">شيل التأثير</button></div>':""}
   </details>`;
  };
  STU.sndRows=()=>{
   if(!rowsEl)return;
   let r=null;try{r=t.sounds(STU.params,STU.dur)}catch(e){r=null}
   const base=((r&&r.events)||[]),seen={},rows=[];
   const anc=(r&&r.anchors)||{};
   for(const e of base){
    if(seen[e.id])continue;seen[e.id]=1;
    const o=(cfg.ev&&cfg.ev[e.id])||{};
    rows.push(rowHtml(e.id,lab(e.id),o,false,(e.t||0)+(+o.off||0)/1000));
   }
   for(const x of (cfg.extra||[]))rows.push(rowHtml("x:"+x.id,lab(x.id)+" · "+(ANCN[x.anchor]||"لحظة الفك"),x,true,anc[x.anchor]));
   rowsEl.innerHTML=rows.join("")||`<p class="ds-note" style="margin:0">مفيش صوت في الإعدادات دي.</p>`;
  };
  STU.sndList=()=>{
   if(!lst)return;
   if(!window.SND||!SND.man){lst.textContent="ملف الأصوات لسه ما وصلش";return}
   const ev=STU.sndEvents(STU.params,STU.dur);
   if(!ev.length){lst.textContent=cfg.on?"مفيش صوت في الإعدادات دي (كارت ثابت مثلًا)":"الصوت مقفول — التصدير هيطلع من غير صوت";return}
   lst.textContent=ev.length+" ضربة: "+ev.map(e=>lab(e.id)+" @"+e.t.toFixed(2)+"ث").join(" · ");
  };
  STU.sndPaint=()=>{STU.sndRows();STU.sndList();fillPick()};
  rowsEl.oninput=rowsEl.onchange=e=>{
   const row=e.target.closest("[data-k]");if(!row)return;
   const k=row.dataset.k,isX=k.indexOf("x:")===0;
   const box=isX?(cfg.extra||[]).find(x=>x.id===k.slice(2)):(cfg.ev[k]=cfg.ev[k]||{});
   if(!box)return;
   const tg=e.target;
   if(tg.hasAttribute("data-on"))box.on=tg.checked?1:0;
   else if(tg.hasAttribute("data-gain"))box.gain=+tg.value;
   else if(tg.hasAttribute("data-src"))box.src=tg.value||null;
   else if(tg.hasAttribute("data-off"))box.off=+tg.value||0;
   else if(tg.hasAttribute("data-rep"))box.rep=Math.max(1,Math.min(8,Math.round(+tg.value||1)));
   else if(tg.hasAttribute("data-gap"))box.gap=Math.max(.05,+tg.value||.35);
   else if(tg.hasAttribute("data-anchor"))box.anchor=tg.value;
   STU.sndSave(t.id,cfg);STU.sndSync();STU.sndList();
  };
  rowsEl.onclick=e=>{
   const d=e.target.closest("[data-del]");if(!d)return;
   cfg.extra=(cfg.extra||[]).filter(x=>x.id!==d.dataset.del);
   STU.sndSave(t.id,cfg);STU.sndSync();STU.sndPaint();
  };
  onEl.onchange=()=>{cfg.on=onEl.checked?1:0;STU.sndSave(t.id,cfg);STU.sndSync();STU.sndList()};
  gEl.oninput=()=>{cfg.gain=+gEl.value||0;STU.sndSave(t.id,cfg);STU.sndSync();STU.sndList()};
  sc.querySelector("#stSndAdd").onclick=()=>{
   const k=pickEl&&pickEl.value;if(!k||!man()[k])return;
   const id="e"+Date.now().toString(36);
   const anc=/whoosh|air|wind/i.test(k)?"spin":(/creak|squeak/i.test(k)?"swing1":"release");
   cfg.extra=(cfg.extra||[]).concat([{id,src:man()[k].src,anchor:anc,on:1,gain:1,off:0,rep:1,gap:.35}]);
   STU.sndSave(t.id,cfg);STU.sndSync();STU.sndPaint();
  };
  tryB.onclick=async()=>{
   if(!window.SND)return;
   if(SND.ctx&&SND.ctx.state==="suspended")try{await SND.ctx.resume()}catch(e){}
   const ev=STU.sndEvents(STU.params,STU.dur);
   if(!ev.length){STU.sndList();return}
   const now=SND.ctx?SND.ctx.currentTime:0;
   for(const e of ev)SND.fire(e.id,{src:e.src,gain:e.gain,when:now+Math.max(0,e.t)});
  };
  STU.sndLoad().then(()=>{
   try{const ids=STU.sndEvents(STU.params,STU.dur).map(e=>e.id);SND.preload([...new Set(ids)])}catch(e){}
   STU.sndSync();STU.sndPaint();
  });
 }
 this.t=0;this.paint();
 if(t.init)try{t.init(this.params)}catch(e){}
 // Heavy tools render a ready frame first instead of competing with their controls.
 if(STU_HEAVY[t.id]||t.id==="cpp3d")this.stop();else this.play();
};

/* ---------- صوت الأدوات: نفس الجدول بيغذّي المعاينة والتصدير ---------- */
STU.sndCfg=function(id){
 let c=null;try{c=JSON.parse(localStorage.getItem("goby.snd."+id)||"null")}catch(e){c=null}
 if(!c||typeof c!=="object")c={on:1,gain:.8};
 if(c.on==null)c.on=1;if(c.gain==null)c.gain=.8;
 if(!c.ev||typeof c.ev!=="object")c.ev={};
 if(!Array.isArray(c.extra))c.extra=[];
 return c;
};
STU.sndSave=function(id,c){try{localStorage.setItem("goby.snd."+id,JSON.stringify(c))}catch(e){}};
STU.sndLoad=function(){
 if(!window.SND)return Promise.resolve(false);
 if(STU.sndReady)return STU.sndReady;
 STU.sndReady=SND.load("sound/manifest.json").then(m=>true).catch(e=>{STU.sndReady=null;return false});
 return STU.sndReady;
};
STU.sndEvents=function(p,dur){
 const t=this.tool;if(!t||!t.sounds||!window.SND)return [];
 const c=this.sndCfg(t.id);if(!c.on)return [];
 let r=null;try{r=t.sounds(p||this.params,dur||this.dur)}catch(e){r=null}
 const base=(r&&r.events)||[],anc=(r&&r.anchors)||{},out=[];
 const add=(id,src,t0,mult,o)=>{
  const rep=Math.max(1,Math.min(8,Math.round(+o.rep||1))),gap=Math.max(.05,+o.gap||.35),sh=(+o.off||0)/1000;
  const g=+((mult*(o.gain==null?1:+o.gain)*c.gain)).toFixed(3);
  for(let k=0;k<rep;k++)out.push({t:Math.max(0,+(t0+k*gap+sh).toFixed(3)),id,src:src||undefined,gain:g});
 };
 for(const e of base){
  const o=(c.ev&&c.ev[e.id])||{};
  if(o.on===0)continue;
  add(e.id,o.src,e.t,(e.gain==null?1:e.gain),o);
 }
 for(const x of (c.extra||[])){
  if(x.on===0)continue;
  const t0=anc[x.anchor];
  if(t0==null)continue;
  add(x.id,x.src,t0,1,x);
 }
 out.sort((a,b)=>a.t-b.t);
 return out;
};
STU.sndSync=function(){
 if(!window.SND)return 0;
 const ev=this.sndEvents(this.params,this.dur);
 SND.schedule(ev,[]);
 return ev.length;
};

/* مقياس معاينة الأداة: بيتبع نفس اختيار جودة المعاينة بتاع التايم لاين (goby_pq)،
   وأدوات الـ3D التقيلة بتفتح على نصف الجودة لو المستخدم ما اختارش بنفسه. التصدير دايماً بالحجم الكامل. */
const STU_HEAVY={char3d:.5,objects3d:.5,world:.5};
function stuPQ(t,sz){
 try{
  const cur=+(window.__pqNow||(window.S&&window.S.q)||1);
  const d=STU_HEAVY[t&&t.id];
  /* الأدوات التقيلة: المعاينة سقفها دقة الأدوات التقيلة (نص) حتى لو جودة المعاينة كاملة — التصدير بيفضل كامل */
  if(d)return Math.min((cur>0&&cur<=1)?cur:1,d);
  if(typeof pqManual==="function"&&pqManual()){return (cur>0&&cur<=1)?cur:1}
  return (cur>0&&cur<=1)?cur:1;
 }catch(e){return 1}
}
function stuSizeCv(st){
 if(!st.cv||!st.sz)return;
 const pq=stuPQ(st.tool,st.sz);st.pq=pq;
 const w=Math.max(2,Math.round(st.sz.w*pq)),h=Math.max(2,Math.round(st.sz.h*pq));
 if(st.cv.width!==w||st.cv.height!==h){st.cv.width=w;st.cv.height=h}
 st.cv.style.aspectRatio=st.sz.w+"/"+st.sz.h;
 const n=st.el&&st.el.querySelector("#stPqNote");
 if(n)n.textContent="معاينة "+w+"×"+h+" ("+Math.round(pq*100)+"% من "+st.sz.w+"×"+st.sz.h+") — التصدير بالحجم الكامل";
}
STU.paintNow=function(){
 if(!this.cv||!this.tool)return;
 const cv=this.cv;
 /* تسخين الأداة مرة واحدة قبل أول رسم:
    char3d بيرندر أول فريم مختلف عن الفريم اللي بيتصدّر لحد ما الموديل يجهز
    (اتقاس: PSNR 16.34 على نفس المقاس 540×960، وبعد التسخين inf). */
 try{
  const id=this.tool.id;
  if(this.tool.primeOne&&this.__warmId!==id&&!this.__warming){
   this.__warming=id;
   const self=this,W=cv.width,H=cv.height;
   Promise.resolve(this.tool.primeOne(Object.assign({},this.params,{w:W,h:H}),this.t||0))
    .catch(()=>{}).then(()=>{
     self.__warming=null;self.__warmId=id;
     /* لو الموديل لسه بيحمّل: نعيد الرسم لحد ما يبقى جاهز، وبعدها نعلّم التسخين كامل */
     let n=0;
     const fin=()=>{self.__warmDone=id;try{self.paintNow()}catch(e){}};
     const tick=()=>{
      let ready=true;try{ready=self.tool&&self.tool.isReady?self.tool.isReady():true}catch(e){ready=true}
      try{self.paintNow()}catch(e){}
      if(ready||n++>240)return fin();
      setTimeout(tick,250);
     };
     tick();
    });
  }
 }catch(e){}
 try{this.tool.render(cv,this.params,this.t,{dur:this.dur})}catch(e){console.error("studio render",e)}
 const tm=this.el.querySelector("#stTime");if(tm)tm.textContent=this.t.toFixed(2)+" / "+(this.dur||0).toFixed(2);
 const sk=this.el.querySelector("#stSeek");if(sk&&document.activeElement!==sk)sk.value=String(Math.round(this.t/(this.dur||5)*1000));
};
/* الرسم بيتجمّع في فريم واحد: عشر تغييرات ورا بعض = رسمة واحدة، مش عشر رسمات على الـmain thread */
STU.resize=function(){if(!this.cv||!this.tool)return;const o=this.pq;stuSizeCv(this);if(this.pq!==o)this.paintNow()};
STU.paint=function(){
 if(!this.cv||!this.tool)return;
 const self=this;
 if(this.__pRaf||this.__pTm)return;
 this.__pRaf=requestAnimationFrame(function(){self.__pRaf=0;if(self.__pTm){clearTimeout(self.__pTm);self.__pTm=0}self.paintNow()});
 this.__pTm=setTimeout(function(){self.__pTm=0;if(self.__pRaf){cancelAnimationFrame(self.__pRaf);self.__pRaf=0}self.paintNow()},200);
};
STU.play=function(){this.stop();this.playing=true;
 if(window.SND&&SND.tick&&this.tool&&this.tool.sounds){try{this.sndSync();SND.tick(this.t)}catch(e){}}
 this.el.querySelector("#stPlay").textContent="⏸ إيقاف";
 const t0=performance.now()-this.t*1000;let last=-1e9;
 const step=ts=>{if(!this.playing)return;this.raf=requestAnimationFrame(step);
  const now=ts||performance.now();
  // المعاينة مخفية أو الاستوديو مقفول: الوقت بيمشي لكن مفيش رسم
  if(this.el&&(this.el.classList.contains("pvoff")||!this.el.classList.contains("on")))return;
  if(now-last<32)return;last=now;
  this.t=((now-t0)/1000)%(this.dur||5);
  if(window.SND&&SND.tick)try{SND.tick(this.t)}catch(e){}
  this.paint()};
 this.raf=requestAnimationFrame(step)};
STU.stop=function(){this.playing=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;
 if(this.el){const b=this.el.querySelector("#stPlay");if(b)b.textContent="▶ تشغيل"}};
STU.toggle=function(){this.playing?this.stop():this.play()};

STU.exportPNG=async function(){
 if(!this.cv||!this.tool)return;
 if(!this.sz&&this.syncSz)this.syncSz();
 let full=this.cv;
 if(this.sz){full=document.createElement("canvas");full.width=this.sz.w;full.height=this.sz.h}
 /* الـPNG بيتصدّر من this.params مباشرة (مش من patched)، فلازم نشيل إرشادات الأمان هنا كمان */
 let _p=this.params;
 try{_p=JSON.parse(JSON.stringify(this.params||{}));if('safe' in _p)_p.safe=0;if('grid' in _p)_p.grid=0;}catch(e){_p=this.params}
 this.tool.render(full,_p,this.t,{dur:this.dur});
 const ok=await stExportPNG(full,"studio-"+(this.tool.id)+"-"+Math.round(this.t*100)+".png");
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
 if(this.tool.id==="quran"&&!window.QURAN){if(typeof toast==="function")toast("نص القرآن لسه بيتحمّل — استنى ثانية وجرّب تاني");return}
 if(this.tool.id==="cpp3d"){
  /* مكتبة cpp-3d أداة تأثيرات على عنصر موجود، مش كليب في التايم لاين */
  if(typeof toast==="function")toast("مكتبة cpp-3d بتتطبّق على العنصر المحدد كتأثير — التوصيل لسه مش جاهز، مش هتحط كليب في المشروع");
  return;
 }
 if(this.tool.id==="papermorph"){
  /* Papermorph أداة استيراد: الزرار بيفتح اختيار الفيديو + الترجمة وينفّذ الاستيراد، مش بيحط كليب في المشروع */
  const v=document.getElementById("pmV"),s=document.getElementById("pmS"),go=document.getElementById("pmGo");
  const say=m=>{if(typeof toast==="function")toast(m)};
  if(!v||!s||!go)return say("لوحة Papermorph مش جاهزة");
  if(!(v.files&&v.files.length)){v.click();return say("اختار فيديو المشهد (MP4) الأول")}
  if(!(s.files&&s.files.length)){s.click();return say("اختار ملف الترجمة (SRT)")}
  go.click();return;
 }
 const p={tool:this.tool.id,params:JSON.parse(JSON.stringify(this.params)),dur:this.dur};
 const c=STCLIP.addToTimeline(p);
 if(!c){if(typeof toast==="function")toast("مش قادر أضيف — التايم لاين مش جاهز");return}
 this.saveProject();this.close();
};
