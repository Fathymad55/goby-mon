/* ==== toolman.js ==== */
window.TOOLMAN=[{"id": "particles", "file": "st-particles.js", "name": "جزيئات", "cat": "مؤثرات"}, {"id": "carousel3d", "file": "st-carousel3d.js", "name": "كاروسيل 3D", "cat": "3D"}, {"id": "charts", "file": "st-charts.js", "name": "إنفوجرافيك ورسوم بيانية", "cat": "إنفوجرافيك"}, {"id": "datanews", "file": "st-datanews.js", "name": "حزمة أرقام (شاشة كاملة)", "cat": "إنفوجرافيك"}, {"id": "datacmp", "file": "st-datacmp.js", "name": "مقارنة رقمين (تراكب)", "cat": "إنفوجرافيك"}, {"id": "datachips", "file": "st-datachips.js", "name": "شرائح أرقام (تراكب)", "cat": "إنفوجرافيك"}, {"id": "motion", "file": "st-motion.js", "name": "موشن جرافيك وطقس وإضاءة", "cat": "موشن"}, {"id": "objects3d", "file": "st-objects3d.js", "name": "مكتبة مجسمات 3D", "cat": "3D"}, {"id": "map", "file": "st-map.js", "name": "مسار على خريطة", "cat": "خرائط"}, {"id": "geo", "file": "st-geo.js", "name": "خريطة تحليل", "cat": "خرائط"}, {"id": "social", "file": "st-social.js", "name": "تصميمات سوشيال", "cat": "سوشيال"}, {"id": "socialsim", "file": "st-socialsim.js", "name": "محاكي سوشيال", "cat": "سوشيال"}, {"id": "stickman", "file": "st-stickman.js", "name": "ستيك مان", "cat": "شخصيات"}, {"id": "card", "file": "st-card.js", "name": "كارت", "cat": "كروت"}, {"id": "world", "file": "st-world.js", "name": "المشهد", "cat": "مشاهد"}, {"id": "rig2d", "file": "st-rig2d.js", "name": "شخصية بعظام (ريج 2D)", "cat": "شخصيات"}, {"id": "templates", "file": "st-templates.js", "name": "قوالب جاهزة", "cat": "قوالب"}, {"id": "styles", "file": "st-styles.js", "name": "ستايلات مونتاج جاهزة", "cat": "قوالب"}, {"id": "styles40", "file": "st-styles40.js", "name": "ستايلات مونتاج ٤٠", "cat": "قوالب"}, {"id": "svgscene", "file": "st-svg.js", "name": "مشهد SVG قابل للتعديل", "cat": "قوالب"}, {"id": "char3d", "file": "st-char3d.js", "name": "شخصيات 3D", "cat": "3D"}, {"id": "toon2d", "file": "st-toon2d.js", "name": "شخصية كرتون", "cat": "شخصيات"}, {"id": "bgcut", "file": "st-bgcut.js", "name": "إزالة الخلفية", "cat": "مؤثرات"}, {"id": "facepuppet", "file": "st-facepuppet.js", "name": "وش بيتكلم", "cat": "مؤثرات"}, {"id": "handwrite", "file": "st-handwrite.js", "name": "كتابة يدوية", "cat": "نصوص"}];
;
/* ==== studio.js ==== */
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
;
/* ==== st-fxlib.js ==== */
/* ==========================================================
   st-fxlib.js — مكتبة مؤثرات واحدة مشتركة
   كل أنواع الموشن والطقس والإضاءة في كتالوج واحد: النوع، الاسم،
   البارامترات الافتراضية، ووضع الدمج والطبقة والشفافية.
   بتستهلكها أداة الموشن وأي أداة تانية وكليب المؤثر على التايم لاين،
   فمفيش نسختين من نفس المؤثر في المشروع.
   ========================================================== */
(function(){
 if(window.STFX)return;
 const LIST=[["none","بدون"],["glow","توهج"],["neon","نيون"],["mask","قناع دائري"],["blur","بلور"],["fade","تلاشي"],
  ["fog","ضباب"],["smoke","دخان"],["rain","مطر"],["snow","ثلج"],["particles","جسيمات"],["stars","نجوم"],
  ["cinelight","إضاءة سينمائية"],["sunrays","أشعة شمس"],["lightning","برق"],["waves","موجات"],["flicker","وميض"],["streaks","خطوط ضوئية"]];
 const GROUPS=[["نصوص وحركة",["type","neon","streaks","particles","smoke","flicker","waves","bgflow"]],
  ["طقس",["rain","snow","clouds","lightning","fog","stars"]],
  ["إضاءة",["sunrays","cinelight"]]];
 const BLENDS=[["source-over","عادي"],["screen","إضاءة"],["lighten","تفتيح"],["multiply","تعتيم"],["overlay","تراكب"],["soft-light","ناعم"]];
 const LAYERS=[["over","فوق العنصر"],["under","تحت العنصر"],["top","فوق كل العناصر"]];
 const DEFAULTS={glow:{op:.8,blend:"screen",col:"#6c8cff"},neon:{op:.9,blend:"screen",col:"#7cf0ff"},
  fog:{op:.6,blend:"source-over",col:"#88bbff"},rain:{op:.7,blend:"source-over",col:"#9fd0ff"},
  snow:{op:.8,blend:"source-over",col:"#ffffff"},cinelight:{op:.6,blend:"screen",col:"#ffd08a"},
  sunrays:{op:.5,blend:"screen",col:"#ffd27a"},fade:{op:1,blend:"source-over"}};
 function rnd(seed){let s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
 function norm(f){f=f||{};const d=DEFAULTS[f.type]||{};
  return Object.assign({type:f.type||f.kind||"none",op:f.op==null?1:f.op,blend:f.blend||"source-over",layer:f.layer||"over"},d,f)}
 function apply(g,f,src,W,H,t,free){
  const k=f.type||f.kind||"none";
  const A=f.op==null?1:f.op;
  g.globalAlpha=A;
  g.globalCompositeOperation=f.blend||"source-over";
  const col=f.col||f.c1||"#6c8cff";
  if(k==="none"){g.drawImage(src,0,0);return}
  if(k==="glow"||k==="neon"){
   const b=Math.min(W,H)*(f.amount||.04);
   g.shadowColor=col;g.shadowBlur=b*2;g.shadowOffsetX=0;g.shadowOffsetY=0;
   g.drawImage(src,0,0);g.drawImage(src,0,0);
   g.shadowBlur=0;g.drawImage(src,0,0);return;
  }
  if(k==="blur"){try{g.filter="blur("+Math.round(Math.min(W,H)*(f.amount||.012))+"px)"}catch(e){}g.drawImage(src,0,0);g.filter="none";return}
  if(k==="mask"){
   g.drawImage(src,0,0);
   g.globalCompositeOperation="destination-in";
   g.beginPath();g.arc(W/2,H/2,Math.min(W,H)*(f.amount||.45),0,Math.PI*2);g.fillStyle="#fff";g.fill();
   g.globalCompositeOperation="source-over";return;
  }
  if(k==="fade"){
   g.drawImage(src,0,0);
   g.globalCompositeOperation="destination-in";
   const lg=g.createLinearGradient(0,H,0,0);
   lg.addColorStop(0,"#fff");lg.addColorStop(1,"rgba(255,255,255,"+(1-Math.min(1,f.amount==null?.6:f.amount))+")");
   g.fillStyle=lg;g.fillRect(0,0,W,H);
   g.globalCompositeOperation="source-over";return;
  }
  if(k==="fog"||k==="smoke"||k==="rain"||k==="snow"||k==="particles"||k==="stars"){
   if(free){g.globalCompositeOperation="source-over"}
   else{g.drawImage(src,0,0);g.globalCompositeOperation="source-atop"}
   const R=rnd(7777+Math.round((f.amount||.5)*100));
   const n=Math.round(60+(f.amount||.5)*160);
   for(let i=0;i<n;i++){
    const px=R()*W,py=((R()*H)+t*((k==="rain"||k==="snow")?H*.35:H*.05))%H;
    const r=Math.max(1,Math.min(W,H)*(k==="rain"?.0025:(.004+R()*.01)));
    g.fillStyle=col;g.globalAlpha=A*(.25+R()*.5);
    g.beginPath();g.arc(px,py,r,0,Math.PI*2);g.fill();
   }
   g.globalAlpha=1;g.globalCompositeOperation="source-over";return;
  }
  if(k==="cinelight"||k==="sunrays"){
   if(free){g.globalCompositeOperation="source-over"}
   else{g.drawImage(src,0,0);g.globalCompositeOperation="source-atop"}
   const ang=(f.angle||-.35)+Math.sin(t*.8)*.18;
   g.save();g.translate(W/2,H/2);g.rotate(ang);
   const w=Math.max(W,H)*1.6;
   const lg=g.createLinearGradient(-w/2,0,w/2,0);
   lg.addColorStop(0,"#00000000");lg.addColorStop(.5,col);lg.addColorStop(1,"#00000000");
   g.fillStyle=lg;g.fillRect(-w/2,-H,w,H*2);g.restore();
   g.globalAlpha=1;g.globalCompositeOperation="source-over";return;
  }
  g.drawImage(src,0,0);
 }
 /* تراكم المؤثرات فوق بعض: under → العنصر → over → top (بعد كل العناصر) */
 function stackItem(x,it,W,H,t,defer,drawBase){
  const all=(it.fx||[]).map(norm);
  const under=all.filter(f=>f.layer==="under"),over=all.filter(f=>f.layer==="over"),top=all.filter(f=>f.layer==="top");
  const base=document.createElement("canvas");base.width=W;base.height=H;
  drawBase(base.getContext("2d"),it,W,H);
  let cur=base;
  if(under.length){
   const eff=document.createElement("canvas");eff.width=W;eff.height=H;const g=eff.getContext("2d");
   for(const f of under){try{apply(g,f,base,W,H,t||0,true)}catch(e){}}
   const mix=document.createElement("canvas");mix.width=W;mix.height=H;const m=mix.getContext("2d");
   m.drawImage(eff,0,0);m.drawImage(base,0,0);cur=mix;
  }
  x.save();x.globalAlpha=1;x.drawImage(cur,0,0);x.restore();
  let withOver=cur;
  if(over.length){
   withOver=cur;
   for(const f of over){
    const d=document.createElement("canvas");d.width=W;d.height=H;const g=d.getContext("2d");
    apply(g,f,withOver,W,H,t||0,false);withOver=d;
   }
   x.save();x.globalAlpha=1;x.drawImage(withOver,0,0);x.restore();
  }
  if(top.length&&defer){
   for(const f of top){
    const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
    apply(g,f,withOver,W,H,t||0,false);defer.push(c);
   }
  }
 }
 window.STFX={LIST,GROUPS,BLENDS,LAYERS,DEFAULTS,norm,apply,stackItem,rnd,version:1};
})();
;
/* ==== cpp3d-fx.js ==== */
/* ==========================================================
   cpp3d-fx.js — 96 print/graphics effects for Goby mon, ported from
   cpp-3d-styles (#Print + #Graphics families). One WebGL2 program,
   12 kernels, 96 presets. Each preset reads an element's canvas and
   returns it restyled: it works on any layer or text, costs one
   fullscreen pass, and keeps the layer's alpha shape.
   Mount: <script src="cpp3d-fx.js"></script> after st-fxlib.js
   ========================================================== */
(function(){
 if(window.CPP3D) return;
 const PRESETS = [{"id":"c3:16","n":16,"name":"Hammered sunlight","k":"printgrid","ink":"#56390d","accent":"#f7f288","scale":0.98,"fam":"Graphics"},{"id":"c3:33","n":33,"name":"Echo contours","k":"poster","ink":"#0d4a56","accent":"#88bcf7","scale":1.17,"fam":"Graphics"},{"id":"c3:36","n":36,"name":"Moonlit mezzotint","k":"engrave","ink":"#56190d","accent":"#f7c388","scale":0.91,"fam":"Print"},{"id":"c3:71","n":71,"name":"Phosphor contouring","k":"blueprint","ink":"#0d0d56","accent":"#b088f7","scale":0.91,"fam":"Graphics"},{"id":"c3:85","n":85,"name":"Anamorphic freight graphics","k":"poster","ink":"#0d2356","accent":"#8d88f7","scale":0.91,"fam":"Graphics"},{"id":"c3:88","n":88,"name":"Ballpoint tangles","k":"printgrid","ink":"#0d1c56","accent":"#9888f7","scale":1.11,"fam":"Graphics"},{"id":"c3:92","n":92,"name":"Sunshade pictograms","k":"printgrid","ink":"#0d5648","accent":"#88e4f7","scale":0.91,"fam":"Graphics"},{"id":"c3:95","n":95,"name":"White correction pen","k":"blueprint","ink":"#56120d","accent":"#f7b888","scale":1.11,"fam":"Graphics"},{"id":"c3:102","n":102,"name":"Continuous vermilion contour","k":"duotone","ink":"#564e0d","accent":"#dcf788","scale":1.11,"fam":"Graphics"},{"id":"c3:106","n":106,"name":"Couture in negative space","k":"duotone","ink":"#56300d","accent":"#f7e588","scale":0.91,"fam":"Graphics"},{"id":"c3:123","n":123,"name":"Clocked colour proofs","k":"halftone","ink":"#0d2656","accent":"#8888f7","scale":1.11,"fam":"Print"},{"id":"c3:127","n":127,"name":"Constructivism","k":"newsprint","ink":"#561a0d","accent":"#f7c488","scale":0.91,"fam":"Print"},{"id":"c3:131","n":131,"name":"Laundry negative","k":"engrave","ink":"#56420d","accent":"#edf788","scale":1.17,"fam":"Print"},{"id":"c3:134","n":134,"name":"Swiss International Typographic Style","k":"poster","ink":"#56200d","accent":"#f7cd88","scale":0.91,"fam":"Graphics"},{"id":"c3:136","n":136,"name":"Cel shading","k":"printgrid","ink":"#56200d","accent":"#f7ce88","scale":1.04,"fam":"Graphics"},{"id":"c3:141","n":141,"name":"Flexographic air pillows","k":"halftone","ink":"#0d5644","accent":"#88eaf7","scale":0.91,"fam":"Print"},{"id":"c3:155","n":155,"name":"Tear strip illustration","k":"comic","ink":"#0d1f56","accent":"#9488f7","scale":0.91,"fam":"Print"},{"id":"c3:162","n":162,"name":"Confectionery in register","k":"duotone","ink":"#560d1b","accent":"#f79a88","scale":0.91,"fam":"Graphics"},{"id":"c3:172","n":172,"name":"Lifted aquatint","k":"newsprint","ink":"#56360d","accent":"#f7ef88","scale":1.11,"fam":"Print"},{"id":"c3:175","n":175,"name":"Carbon transfer relief","k":"woodcut","ink":"#56360d","accent":"#f7ef88","scale":0.85,"fam":"Print"},{"id":"c3:197","n":197,"name":"Variable width race numerals","k":"poster","ink":"#561e0d","accent":"#f7ca88","scale":0.91,"fam":"Graphics"},{"id":"c3:203","n":203,"name":"Travel-time terrain","k":"blueprint","ink":"#0d3056","accent":"#8894f7","scale":0.85,"fam":"Graphics"},{"id":"c3:211","n":211,"name":"Fluted slab serifs","k":"blueprint","ink":"#0d4656","accent":"#88b7f7","scale":0.91,"fam":"Graphics"},{"id":"c3:218","n":218,"name":"Monoline punctuation rigging","k":"duotone","ink":"#56300d","accent":"#f7e588","scale":0.91,"fam":"Graphics"},{"id":"c3:221","n":221,"name":"Swell cut engraving","k":"engrave","ink":"#56330d","accent":"#f7ea88","scale":1.11,"fam":"Print"},{"id":"c3:224","n":224,"name":"Following cutaway","k":"printgrid","ink":"#561e0d","accent":"#f7ca88","scale":0.85,"fam":"Graphics"},{"id":"c3:228","n":228,"name":"Drypoint burr","k":"engrave","ink":"#56380d","accent":"#f7f188","scale":1.11,"fam":"Print"},{"id":"c3:231","n":231,"name":"Exploded axial drawing","k":"blueprint","ink":"#0d3556","accent":"#889cf7","scale":0.85,"fam":"Graphics"},{"id":"c3:234","n":234,"name":"Voxel art animation","k":"duotone","ink":"#0d4b56","accent":"#88bdf7","scale":1.04,"fam":"Graphics"},{"id":"c3:235","n":235,"name":"Open bite etching","k":"engrave","ink":"#564f0d","accent":"#daf788","scale":1.11,"fam":"Print"},{"id":"c3:239","n":239,"name":"Psychedelic poster","k":"poster","ink":"#350d56","accent":"#ed88f7","scale":0.91,"fam":"Graphics"},{"id":"c3:242","n":242,"name":"Roulette engraving","k":"engrave","ink":"#56390d","accent":"#f7f388","scale":1.11,"fam":"Print"},{"id":"c3:260","n":260,"name":"Split chevron camouflage","k":"printgrid","ink":"#56360d","accent":"#f7ef88","scale":0.91,"fam":"Graphics"},{"id":"c3:277","n":277,"name":"Monotype ghost pull","k":"newsprint","ink":"#560d12","accent":"#f7a888","scale":1.11,"fam":"Print"},{"id":"c3:281","n":281,"name":"Magnetic flip signs","k":"poster","ink":"#564f0d","accent":"#daf788","scale":0.91,"fam":"Graphics"},{"id":"c3:284","n":284,"name":"Blind embossed white","k":"letterpress","ink":"#56270d","accent":"#f7d888","scale":1.11,"fam":"Print"},{"id":"c3:291","n":291,"name":"Bridged stencil print","k":"halftone","ink":"#56100d","accent":"#f7b488","scale":1.11,"fam":"Print"},{"id":"c3:298","n":298,"name":"Grease lithograph","k":"newsprint","ink":"#563d0d","accent":"#f5f788","scale":1.11,"fam":"Print"},{"id":"c3:305","n":305,"name":"Ukiyo-e woodblock printing","k":"woodcut","ink":"#562d0d","accent":"#f7e088","scale":1.11,"fam":"Print"},{"id":"c3:326","n":326,"name":"Brazilian cordel woodcut","k":"woodcut","ink":"#56410d","accent":"#eff788","scale":1.11,"fam":"Print"},{"id":"c3:372","n":372,"name":"Racquet string graphics","k":"printgrid","ink":"#0d3d56","accent":"#88a9f7","scale":0.91,"fam":"Graphics"},{"id":"c3:386","n":386,"name":"Banded pole graphics","k":"duotone","ink":"#56480d","accent":"#e4f788","scale":0.91,"fam":"Graphics"},{"id":"c3:399","n":399,"name":"Braided sorting machine","k":"blueprint","ink":"#0d3856","accent":"#88a1f7","scale":0.85,"fam":"Graphics"},{"id":"c3:417","n":417,"name":"Subtractive shadow printing","k":"halftone","ink":"#56320d","accent":"#f7e888","scale":1.11,"fam":"Print"},{"id":"c3:424","n":424,"name":"Cut light portraiture","k":"newsprint","ink":"#56360d","accent":"#f7ee88","scale":1.11,"fam":"Print"},{"id":"c3:428","n":428,"name":"Radial breakfast layout","k":"printgrid","ink":"#561c0d","accent":"#f7c788","scale":0.91,"fam":"Graphics"},{"id":"c3:449","n":449,"name":"Editorial halftone","k":"halftone","ink":"#56440d","accent":"#eaf788","scale":0.91,"fam":"Print"},{"id":"c3:456","n":456,"name":"Pop Art","k":"poster","ink":"#564b0d","accent":"#e0f788","scale":0.91,"fam":"Graphics"},{"id":"c3:463","n":463,"name":"Op Art","k":"printgrid","ink":"#56170d","accent":"#f7bf88","scale":0.91,"fam":"Graphics"},{"id":"c3:470","n":470,"name":"Risograph","k":"riso","ink":"#0d1e56","accent":"#9588f7","scale":0.91,"fam":"Print"},{"id":"c3:496","n":496,"name":"Comic book animation","k":"comic","ink":"#56390d","accent":"#f7f288","scale":1.24,"fam":"Print"},{"id":"c3:509","n":509,"name":"Two-tone graphic silhouettes","k":"poster","ink":"#561c0d","accent":"#f7c788","scale":1.17,"fam":"Graphics"},{"id":"c3:510","n":510,"name":"Digital rain","k":"duotone","ink":"#0d562b","accent":"#88f7de","scale":1.24,"fam":"Graphics"},{"id":"c3:511","n":511,"name":"Black ink stippling","k":"newsprint","ink":"#56250d","accent":"#f7d588","scale":0.85,"fam":"Print"},{"id":"c3:516","n":516,"name":"Japanese gyotaku fish printing","k":"halftone","ink":"#562a0d","accent":"#f7dd88","scale":1.17,"fam":"Print"},{"id":"c3:517","n":517,"name":"Sachplakat object poster","k":"poster","ink":"#56430d","accent":"#ebf788","scale":1.24,"fam":"Graphics"},{"id":"c3:521","n":521,"name":"Variable-width kinetic typography","k":"poster","ink":"#0d0e56","accent":"#ad88f7","scale":1.04,"fam":"Graphics"},{"id":"c3:522","n":522,"name":"Didone fashion masthead","k":"duotone","ink":"#560d16","accent":"#f7a188","scale":1.11,"fam":"Graphics"},{"id":"c3:523","n":523,"name":"Y2K liquid chrome lettering","k":"blueprint","ink":"#0d3456","accent":"#889bf7","scale":1.17,"fam":"Graphics"},{"id":"c3:525","n":525,"name":"Hidden-line instruction drawing","k":"poster","ink":"#56280d","accent":"#f7da88","scale":0.85,"fam":"Graphics"},{"id":"c3:526","n":526,"name":"Engineering blueprint","k":"blueprint","ink":"#0d2e56","accent":"#8892f7","scale":0.91,"fam":"Print"},{"id":"c3:529","n":529,"name":"Kinetic action anime","k":"poster","ink":"#560d18","accent":"#f79f88","scale":1.11,"fam":"Graphics"},{"id":"c3:530","n":530,"name":"Retro mecha anime","k":"duotone","ink":"#0d3656","accent":"#889ef7","scale":1.17,"fam":"Graphics"},{"id":"c3:533","n":533,"name":"Colour ASCII art","k":"poster","ink":"#56100d","accent":"#f7b488","scale":0.91,"fam":"Graphics"},{"id":"c3:534","n":534,"name":"One-bit ordered dithering","k":"dither","ink":"#56150d","accent":"#f7bd88","scale":0.98,"fam":"Graphics"},{"id":"c3:535","n":535,"name":"Isometric pixel art","k":"blueprint","ink":"#56280d","accent":"#f7d988","scale":1.04,"fam":"Graphics"},{"id":"c3:536","n":536,"name":"Hidden-line wireframe","k":"printgrid","ink":"#560f0d","accent":"#f7b388","scale":1.11,"fam":"Graphics"},{"id":"c3:537","n":537,"name":"Soft 3D app icon","k":"poster","ink":"#0d2556","accent":"#8a88f7","scale":1.17,"fam":"Graphics"},{"id":"c3:539","n":539,"name":"Mesh gradient abstraction","k":"blueprint","ink":"#180d56","accent":"#c188f7","scale":0.85,"fam":"Graphics"},{"id":"c3:540","n":540,"name":"Responsive modular layout","k":"printgrid","ink":"#56250d","accent":"#f7d588","scale":0.91,"fam":"Graphics"},{"id":"c3:541","n":541,"name":"Botanical cyanotype","k":"newsprint","ink":"#0d2f56","accent":"#8894f7","scale":0.98,"fam":"Print"},{"id":"c3:552","n":552,"name":"Synthwave","k":"printgrid","ink":"#560d37","accent":"#f7889f","scale":1.24,"fam":"Graphics"},{"id":"c3:553","n":553,"name":"Digital glitch","k":"poster","ink":"#0d3f56","accent":"#88abf7","scale":0.85,"fam":"Graphics"},{"id":"c3:556","n":556,"name":"Knolling","k":"blueprint","ink":"#0d3f56","accent":"#88abf7","scale":1.04,"fam":"Graphics"},{"id":"c3:557","n":557,"name":"Editorial duotone","k":"duotone","ink":"#56550d","accent":"#d1f788","scale":1.11,"fam":"Print"},{"id":"c3:558","n":558,"name":"Split-screen match cut","k":"duotone","ink":"#56130d","accent":"#f7ba88","scale":1.17,"fam":"Graphics"},{"id":"c3:560","n":560,"name":"Sports broadcast opener","k":"printgrid","ink":"#0d2556","accent":"#8b88f7","scale":0.85,"fam":"Graphics"},{"id":"c3:563","n":563,"name":"Force-directed network","k":"blueprint","ink":"#56270d","accent":"#f7d888","scale":1.04,"fam":"Graphics"},{"id":"c3:564","n":564,"name":"Global flow map","k":"printgrid","ink":"#0d2d56","accent":"#8891f7","scale":1.11,"fam":"Graphics"},{"id":"c3:576","n":576,"name":"Reduction linocut","k":"woodcut","ink":"#56300d","accent":"#f7e588","scale":0.98,"fam":"Print"},{"id":"c3:580","n":580,"name":"Polish theatre poster","k":"poster","ink":"#561a0d","accent":"#f7c488","scale":1.24,"fam":"Print"},{"id":"c3:591","n":591,"name":"Mid-century limited animation","k":"comic","ink":"#0d5256","accent":"#88c8f7","scale":1.04,"fam":"Graphics"},{"id":"c3:592","n":592,"name":"Chibi anime","k":"printgrid","ink":"#3c560d","accent":"#a8f788","scale":1.11,"fam":"Graphics"},{"id":"c3:594","n":594,"name":"Newspaper comic strip","k":"comic","ink":"#56360d","accent":"#f7ee88","scale":1.24,"fam":"Print"},{"id":"c3:598","n":598,"name":"Memphis Milano","k":"printgrid","ink":"#562d0d","accent":"#f7e088","scale":1.04,"fam":"Graphics"},{"id":"c3:602","n":602,"name":"Early home-console 3D","k":"dither","ink":"#562c0d","accent":"#f7df88","scale":0.85,"fam":"Graphics"},{"id":"c3:616","n":616,"name":"Negative-space logo reveal","k":"printgrid","ink":"#56240d","accent":"#f7d388","scale":0.85,"fam":"Graphics"},{"id":"c3:617","n":617,"name":"Industrial design marker sketch","k":"engrave","ink":"#0d2f56","accent":"#8894f7","scale":0.91,"fam":"Graphics"},{"id":"c3:619","n":619,"name":"Schematic transit map","k":"blueprint","ink":"#0d4856","accent":"#88b9f7","scale":1.04,"fam":"Graphics"},{"id":"c3:623","n":623,"name":"Gold foil stationery","k":"letterpress","ink":"#56420d","accent":"#edf788","scale":0.85,"fam":"Print"},{"id":"c3:624","n":624,"name":"Isotype pictorial statistics","k":"riso","ink":"#56380d","accent":"#f7f288","scale":0.91,"fam":"Graphics"},{"id":"c3:625","n":625,"name":"Inflatable typography","k":"poster","ink":"#560d11","accent":"#f7a988","scale":0.98,"fam":"Graphics"},{"id":"c3:626","n":626,"name":"Neumorphic controls","k":"duotone","ink":"#56260d","accent":"#f7d688","scale":1.04,"fam":"Graphics"},{"id":"c3:628","n":628,"name":"Long-shadow graphics","k":"printgrid","ink":"#0d5556","accent":"#88ccf7","scale":1.17,"fam":"Graphics"},{"id":"c3:629","n":629,"name":"Wayfinding pictograms","k":"poster","ink":"#0d2956","accent":"#888bf7","scale":1.24,"fam":"Graphics"},{"id":"c3:630","n":630,"name":"Liquid motion graphics","k":"duotone","ink":"#562e0d","accent":"#f7e288","scale":0.85,"fam":"Graphics"}];
 const BY_ID = {}; PRESETS.forEach(p=>BY_ID[p.id]=p);

 const VS = "#version 300 es\nin vec2 aPos; out vec2 vUv;\nvoid main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.,1.);}";

 const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uMode;
uniform float uScale, uAmt, uTime;
uniform vec3 uInk, uAcc;

float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
vec3 paperCol(){ return vec3(0.945,0.925,0.885); }
vec3 tex(vec2 uv){ return texture(uSrc, uv).rgb; }

float bayer4(vec2 p){
  int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0));
  float m[16] = float[16](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
  return (m[y*4+x]+0.5)/16.0;
}
// ---- 0 halftone: dot screen at 24 degrees, dot area follows ink coverage
vec3 mHalftone(vec2 uv, vec3 c){
  float cov = 1.0-lum(c);
  vec2 p = uv*uRes/max(1.0,uScale);
  float a=0.4189; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=R*p; vec2 f=fract(q)-0.5;
  float r=0.70*sqrt(clamp(cov,0.0,1.0));
  float dotm=1.0-smoothstep(r-0.09,r,length(f));
  vec3 col=mix(paperCol(), uInk, dotm);
  return mix(c,col,uAmt);
}
// ---- 1 dither: ordered 4x4, two inks
vec3 mDither(vec2 uv, vec3 c){
  float l=lum(c);
  float b=bayer4(uv*uRes/uScale);
  float on=step(b,l);
  return mix(uAcc,uInk,on);
}
// ---- 2 riso: two spot inks, slight misregistration, paper grain
vec3 mRiso(vec2 uv, vec3 c){
  vec2 off=vec2(0.0022,-0.0011)*uAmt;
  float l1=1.0-lum(c), l2=1.0-lum(tex(uv+off));
  vec3 p=paperCol()*(0.94+0.10*noise(uv*uRes*0.35));
  p=mix(p,uInk,step(0.42,l1)*0.88);
  p=mix(p,uAcc,step(0.34,l2)*0.66);
  return p;
}
// ---- 3 duotone
vec3 mDuotone(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  vec3 col=mix(uInk,uAcc,pow(l,0.85));
  col*=0.94+0.12*noise(uv*uRes*0.5);
  return col;
}
// ---- 4 comic: flat inks, outline, screentone in midtones
vec3 mComic(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 e=1.5/uRes;
  float lx=lum(tex(uv+vec2(e.x,0.0))), ly=lum(tex(uv+vec2(0.0,e.y)));
  float edge=length(vec2(lx-l,ly-l));
  float flatL=floor(l*4.0)/4.0;
  vec3 col=mix(paperCol(),uInk,clamp(1.0-flatL,0.0,1.0));
  float tone=step(0.5,fract((uv.x*uRes.x+uv.y*uRes.y)/(uScale*0.5)));
  col=mix(col,uAcc,smoothstep(0.45,0.55,flatL)*(0.20+0.25*tone));
  col*=1.0-smoothstep(0.06,0.14,edge)*0.92;
  return col;
}
// ---- 5 poster: hard posterise, saturated palette
vec3 mPoster(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  float n=4.0;
  float q=floor(l*n)/(n-1.0);
  vec3 col=mix(uInk,uAcc,clamp(q,0.0,1.0));
  col*=0.90+0.20*step(0.5,fract(l*n));
  return mix(c,col,0.92);
}
// ---- 6 newsprint: grey + fine screen + fibre
vec3 mNewsprint(vec2 uv, vec3 c){
  float g=lum(c);
  vec2 p=uv*uRes/max(1.0,uScale*1.15);
  float a=0.785; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=R*p; vec2 f=fract(q)-0.5;
  float r=0.68*sqrt(clamp(1.0-g,0.0,1.0));
  float dotm=1.0-smoothstep(r-0.1,r,length(f));
  vec3 col=mix(paperCol()*(0.96+0.08*noise(uv*uRes*0.6)), vec3(0.09,0.09,0.10), dotm*0.95);
  return col;
}
// ---- 7 engrave: curved hatching, density follows shadow
vec3 mEngrave(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 p=uv*uRes;
  float ang=0.85+0.30*sin(uv.y*4.0);
  float d=dot(p,vec2(cos(ang),sin(ang)));
  float lines=0.5+0.5*sin(d*(1.15/max(0.6,uScale)));
  float inkCov=clamp((1.0-l)*(0.30+1.25*lines),0.0,1.0);
  return mix(paperCol(),uInk,inkCov);
}
// ---- 8 woodcut: rough high-contrast carve
vec3 mWoodcut(vec2 uv, vec3 c){
  float l=lum(c);
  float n=noise(uv*uRes*0.035)*0.5+noise(uv*uRes*0.12)*0.5;
  float th=0.5+(n-0.5)*0.30*uAmt;
  float ink=step(l,th);
  vec3 col=mix(paperCol(),uInk,ink);
  col*=0.95+0.10*noise(uv*uRes*0.9);
  return col;
}
// ---- 9 blueprint: cyan linework on drafting blue + grid
vec3 mBlueprint(vec2 uv, vec3 c){
  float l=lum(c);
  vec2 e=1.6/uRes;
  float gx=abs(lum(tex(uv+vec2(e.x,0.0)))-l), gy=abs(lum(tex(uv+vec2(0.0,e.y)))-l);
  float edge=clamp((gx+gy)*7.0,0.0,1.0);
  vec3 bg=vec3(0.045,0.10,0.22);
  vec2 g=abs(fract(uv*uRes/(uScale*14.0))-0.5);
  float grid=smoothstep(0.47,0.5,max(g.x,g.y))*0.22;
  vec3 col=bg+vec3(0.15,0.55,0.75)*grid;
  col=mix(col, vec3(0.80,0.95,1.0), edge);
  col=mix(col, uInk, smoothstep(0.85,0.15,l)*0.20);
  return col;
}
// ---- 10 letterpress: ink sits in a pressed relief
vec3 mLetterpress(vec2 uv, vec3 c){
  float l=clamp((lum(c)-0.10)/0.80,0.0,1.0);
  vec2 e=2.0/uRes;
  float dx=lum(tex(uv+vec2(e.x,0.0)))-lum(tex(uv-vec2(e.x,0.0)));
  float dy=lum(tex(uv+vec2(0.0,e.y)))-lum(tex(uv-vec2(0.0,e.y)));
  float relief=clamp(0.5+ (dx*0.5+dy*0.5)*3.0*uAmt,0.0,1.0);
  vec3 col=mix(paperCol()*(0.93+0.12*noise(uv*uRes*0.8)), uInk, clamp(1.0-l,0.0,1.0)*0.95);
  col*=0.86+0.30*relief;
  return col;
}
// ---- 11 printgrid: pattern overlay on a flattened graphic
vec3 mPrintGrid(vec2 uv, vec3 c){
  float l=lum(c);
  vec3 base=mix(uInk,uAcc,clamp(l,0.0,1.0));
  vec2 p=uv*uRes/(uScale*18.0);
  float g=step(0.92,fract(p.x))*0.5+step(0.92,fract(p.y))*0.5;
  vec3 col=mix(base, paperCol(), clamp(g,0.0,1.0)*0.35);
  return mix(c,col,0.88);
}

void main(){
  vec4 s=texture(uSrc,vUv);
  if(s.a<0.004){ outColor=vec4(0.0); return; }
  vec3 c=s.rgb;
  vec3 col;
  if(uMode==0) col=mHalftone(vUv,c);
  else if(uMode==1) col=mDither(vUv,c);
  else if(uMode==2) col=mRiso(vUv,c);
  else if(uMode==3) col=mDuotone(vUv,c);
  else if(uMode==4) col=mComic(vUv,c);
  else if(uMode==5) col=mPoster(vUv,c);
  else if(uMode==6) col=mNewsprint(vUv,c);
  else if(uMode==7) col=mEngrave(vUv,c);
  else if(uMode==8) col=mWoodcut(vUv,c);
  else if(uMode==9) col=mBlueprint(vUv,c);
  else if(uMode==10) col=mLetterpress(vUv,c);
  else col=mPrintGrid(vUv,c);
  outColor=vec4(clamp(col,0.0,1.0)*s.a, s.a);
}`;

 const MODE={halftone:0,dither:1,riso:2,duotone:3,comic:4,poster:5,newsprint:6,engrave:7,woodcut:8,blueprint:9,letterpress:10,printgrid:11};
 const MODE_AR={halftone:'هافتون',dither:'ديزر',riso:'ريزو',duotone:'ديوثون',comic:'كوميك',poster:'بوستر',newsprint:'جرنال',engrave:'حفر',woodcut:'لينوكوت',blueprint:'بلوبرنت',letterpress:'ليتربرس',printgrid:'جرافيك'};

 let gl=null, prog=null, vao=null, tex=null, cv=null, W=0, H=0, fails=0;
 function init(){
  cv=document.createElement('canvas'); cv.width=cv.height=2;
  gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,depth:false});
  if(!gl) return false;
  const mk=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();
  gl.attachShader(prog,mk(gl.VERTEX_SHADER,VS));
  gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,FS));
  gl.bindAttribLocation(prog,0,'aPos');
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  return true;
 }
 function hex(h){ h=(h||'#888888').replace('#','');
   return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }

 /* STFX-compatible: g is the 2D context that receives the result, src is the element's canvas */
 function apply(g,f,src,w,h,t,free){
  if(!gl && !init()) return;
  const p=BY_ID[f.type]||PRESETS[0];
  const RW=Math.min(1920,Math.max(2,Math.round(w))), RH=Math.min(1920,Math.max(2,Math.round(h)));
  if(cv.width!==RW||cv.height!==RH){ cv.width=RW; cv.height=RH; }
  gl.viewport(0,0,RW,RH);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); }
  catch(e){ fails++; return; }
  gl.useProgram(prog);
  gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),RW,RH);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),(p.scale||1)*Math.max(1,RW/1080)* (f.scale||1));
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),f.amount==null?1:f.amount);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),t||0);
  const ik=hex(f.ink||p.ink), ak=hex(f.accent||p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.bindVertexArray(null);
  g.save();
  g.globalAlpha=f.op==null?1:f.op;
  if(f.blend) g.globalCompositeOperation=f.blend;
  g.drawImage(cv,0,0,w,h);
  g.restore();
  return true;
 }
 function list(){ return PRESETS.map(p=>[p.id, '#'+p.n+' '+p.name]); }
 function groups(){ const out={}; PRESETS.forEach(p=>{ (out[p.k]=out[p.k]||[]).push(p.id); });
   return Object.keys(out).map(k=>[MODE_AR[k]+' ('+out[k].length+')', out[k]]); }
 function defaults(id){ const p=BY_ID[id]||PRESETS[0];
   return {type:p.id, op:1, blend:'source-over', layer:'over', amount:1, ink:p.ink, accent:p.accent, scale:1}; }

 /* shader-only bench: upload the source once, then time N pure draws */
 function bench(src,w,h,id,n){
  if(!gl && !init()) return 0;
  const p=BY_ID[id]||PRESETS[0];
  if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
  gl.viewport(0,0,w,h);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  gl.useProgram(prog); gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),w,h);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),p.scale||1);
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),1);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),0);
  const ik=hex(p.ink), ak=hex(p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  const t=[];
  for(let i=0;i<n;i++){
    const t0=performance.now();
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.finish();
    t.push(performance.now()-t0);
  }
  gl.bindVertexArray(null);
  t.sort((a,b)=>a-b);
  return +t[Math.floor(n/2)].toFixed(3);
 }
 window.CPP3D={list,groups,defaults,apply,bench,presets:PRESETS,info:id=>BY_ID[id],MODE_AR,version:1};

 /* zero-patch integration: hook the editor's own effect pipeline, so every preset
    shows up in the existing right-click / effect menus with no edit to st-fxlib.js */
 try{
  if(window.STFX && !window.STFX.__cpp3d){
   const orig=window.STFX.apply;
   window.STFX.apply=function(g,f,src,w,h,t,free){
    if(f && typeof f.type==='string' && f.type.indexOf('c3:')===0) return apply(g,f,src,w,h,t,free);
    return orig.apply(window.STFX,arguments);
   };
   window.STFX.LIST.push.apply(window.STFX.LIST, list());
   if(window.STFX.GROUPS) window.STFX.GROUPS.push.apply(window.STFX.GROUPS, groups());
   window.STFX.__cpp3d=1;
  }
 }catch(e){}

})();
;
/* ==== cpp3d-fx2.js ==== */
/* ==========================================================
   cpp3d-fx2.js — دفعة البصريات/السينماتوغرافي/الخامات من cpp-3d-styles
   205 ستايل على 15 محرّك WebGL2. نفس فكرة cpp3d-fx.js: pass واحد لكل أداة،
   بيشتغل على أي layer أو نص، وبيحترم شفافية العنصر.
   مُعرّفات c32: عشان متتعارضش مع c3: بتاعة دفعة الطباعة.
   ========================================================== */
(function(){
 if(window.CPP3D2) return;
 const PRESETS = [{"id":"c32:1","n":1,"name":"Chased brass marquetry","k":"metalmat","fam":"Materials","ink":"#38270f","accent":"#bc8e4f","scale":0.86,"amt":0.45},{"id":"c32:2","n":2,"name":"Pulled amber","k":"metalmat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":0.91,"amt":0.55},{"id":"c32:7","n":7,"name":"Furnace halation","k":"halation","fam":"Materials","ink":"#4c3322","accent":"#f2b185","scale":1.19,"amt":0.55},{"id":"c32:9","n":9,"name":"Cathedral flash glass","k":"frost","fam":"Optics","ink":"#4c3322","accent":"#f2b285","scale":0.8,"amt":0.75},{"id":"c32:11","n":11,"name":"Slipstream basalt","k":"anamorphic","fam":"Cinematography","ink":"#223b4c","accent":"#85c5f2","scale":0.91,"amt":0.45},{"id":"c32:15","n":15,"name":"Gilt smalti","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":1.13,"amt":0.35},{"id":"c32:21","n":21,"name":"Solarised silver","k":"frost","fam":"Cinematography","ink":"#4c2822","accent":"#f29485","scale":0.97,"amt":0.45},{"id":"c32:30","n":30,"name":"Broken gilt","k":"godrays","fam":"Materials","ink":"#4c3a22","accent":"#f2c385","scale":0.97,"amt":0.35},{"id":"c32:31","n":31,"name":"Marbled crema","k":"claymat","fam":"Materials","ink":"#38220f","accent":"#bc834f","scale":1.02,"amt":0.45},{"id":"c32:34","n":34,"name":"Salt mirror","k":"metalmat","fam":"Cinematography","ink":"#38130f","accent":"#bc5a4f","scale":1.19,"amt":0.75},{"id":"c32:39","n":39,"name":"Gilded flower porcelain","k":"claymat","fam":"Materials","ink":"#38260f","accent":"#bc8d4f","scale":0.97,"amt":0.75},{"id":"c32:42","n":42,"name":"Prismatic lantern glass","k":"chromatic","fam":"Optics","ink":"#22334c","accent":"#85b0f2","scale":1.13,"amt":0.55},{"id":"c32:45","n":45,"name":"Tooled saddle leather","k":"metalmat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.8,"amt":0.35},{"id":"c32:46","n":46,"name":"Sunlit cells","k":"claymat","fam":"Materials","ink":"#381f0f","accent":"#bc7a4f","scale":0.86,"amt":0.45},{"id":"c32:53","n":53,"name":"Chitin interference","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc774f","scale":1.24,"amt":0.65},{"id":"c32:54","n":54,"name":"Sequential trichrome","k":"metalmat","fam":"Optics","ink":"#0f2438","accent":"#4f86bc","scale":0.8,"amt":0.75},{"id":"c32:56","n":56,"name":"Sugar and flame","k":"claymat","fam":"Materials","ink":"#38220f","accent":"#bc834f","scale":0.91,"amt":0.45},{"id":"c32:57","n":57,"name":"Piped gingerbread","k":"claymat","fam":"Materials","ink":"#381a0f","accent":"#bc6c4f","scale":0.97,"amt":0.55},{"id":"c32:61","n":61,"name":"Lapis filigree","k":"textile","fam":"Materials","ink":"#0f2438","accent":"#4f87bc","scale":1.19,"amt":0.45},{"id":"c32:63","n":63,"name":"Brilliant cut","k":"heat","fam":"Optics","ink":"#4c3022","accent":"#f2aa85","scale":0.8,"amt":0.65},{"id":"c32:66","n":66,"name":"Occultation plate","k":"frost","fam":"Optics","ink":"#22444c","accent":"#85def2","scale":0.97,"amt":0.45},{"id":"c32:72","n":72,"name":"Floodlit high speed","k":"waterfx","fam":"Cinematography","ink":"#4c2822","accent":"#f29485","scale":0.8,"amt":0.55},{"id":"c32:73","n":73,"name":"Rain lenses","k":"bokeh","fam":"Optics","ink":"#22344c","accent":"#85b5f2","scale":0.86,"amt":0.65},{"id":"c32:77","n":77,"name":"Haunted parquet","k":"filmstock","fam":"Optics","ink":"#4c2622","accent":"#f29085","scale":1.08,"amt":0.55},{"id":"c32:78","n":78,"name":"Combustion microscopy","k":"halation","fam":"Materials","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:79","n":79,"name":"Refracted breath","k":"heat","fam":"Optics","ink":"#22464c","accent":"#85e1f2","scale":1.19,"amt":0.75},{"id":"c32:80","n":80,"name":"Amber stunt print","k":"motes","fam":"Cinematography","ink":"#4c3a22","accent":"#f2c385","scale":1.24,"amt":0.35},{"id":"c32:82","n":82,"name":"Raked glass apparition","k":"frost","fam":"Optics","ink":"#4c2922","accent":"#f29885","scale":0.86,"amt":0.55},{"id":"c32:84","n":84,"name":"Knife-edge schlieren","k":"frost","fam":"Optics","ink":"#22444c","accent":"#85def2","scale":0.97,"amt":0.75},{"id":"c32:86","n":86,"name":"Snell’s window","k":"heat","fam":"Optics","ink":"#494c22","accent":"#eaf285","scale":1.08,"amt":0.45},{"id":"c32:89","n":89,"name":"Foreground precipice","k":"tiltshift","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.24,"amt":0.75},{"id":"c32:90","n":90,"name":"Porcelain lithophane grotto","k":"claymat","fam":"Optics","ink":"#381a0f","accent":"#bc6c4f","scale":0.8,"amt":0.35},{"id":"c32:91","n":91,"name":"Light in flight","k":"frost","fam":"Optics","ink":"#222e4c","accent":"#85a3f2","scale":0.86,"amt":0.45},{"id":"c32:93","n":93,"name":"Inferior mirage","k":"frost","fam":"Optics","ink":"#4c3922","accent":"#f2c185","scale":0.97,"amt":0.65},{"id":"c32:94","n":94,"name":"Load-bearing sunbeams","k":"godrays","fam":"Optics","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.75},{"id":"c32:96","n":96,"name":"Burning back projection","k":"metalmat","fam":"Cinematography","ink":"#38240f","accent":"#bc874f","scale":1.13,"amt":0.45},{"id":"c32:97","n":97,"name":"Pierced terracotta","k":"tiltshift","fam":"Materials","ink":"#4c3322","accent":"#f2b185","scale":1.19,"amt":0.55},{"id":"c32:98","n":98,"name":"Ripple caustics","k":"heat","fam":"Optics","ink":"#224a4c","accent":"#85ecf2","scale":1.24,"amt":0.65},{"id":"c32:99","n":99,"name":"Cylindrical mirror caricature","k":"metalmat","fam":"Optics","ink":"#382a0f","accent":"#bc984f","scale":0.8,"amt":0.75},{"id":"c32:100","n":100,"name":"Diving bell silver","k":"heat","fam":"Optics","ink":"#224c3a","accent":"#85f2c4","scale":0.86,"amt":0.35},{"id":"c32:104","n":104,"name":"Flameworked glass calligraphy","k":"frost","fam":"Optics","ink":"#22494c","accent":"#85ebf2","scale":1.08,"amt":0.75},{"id":"c32:107","n":107,"name":"Cathedral surf","k":"heat","fam":"Optics","ink":"#224c4c","accent":"#85f2f1","scale":1.24,"amt":0.55},{"id":"c32:110","n":110,"name":"Flash wall acrobatics","k":"halation","fam":"Optics","ink":"#224c37","accent":"#85f2bc","scale":0.91,"amt":0.35},{"id":"c32:117","n":117,"name":"Barefoot varnish","k":"waterfx","fam":"Materials","ink":"#4c3422","accent":"#f2b485","scale":0.8,"amt":0.55},{"id":"c32:119","n":119,"name":"Chronophotographic ranks","k":"claymat","fam":"Cinematography","ink":"#0f2638","accent":"#4f8dbc","scale":0.91,"amt":0.75},{"id":"c32:122","n":122,"name":"Mixed frame rate action","k":"halation","fam":"Cinematography","ink":"#22444c","accent":"#85def2","scale":1.08,"amt":0.55},{"id":"c32:138","n":138,"name":"Tin concertina","k":"metalmat","fam":"Materials","ink":"#38250f","accent":"#bc894f","scale":0.97,"amt":0.65},{"id":"c32:146","n":146,"name":"Clay cane portraiture","k":"claymat","fam":"Materials","ink":"#0f3835","accent":"#4fbcb4","scale":0.91,"amt":0.45},{"id":"c32:148","n":148,"name":"Vacuum-formed theatre","k":"anamorphic","fam":"Materials","ink":"#224c46","accent":"#85f2e1","scale":1.02,"amt":0.65},{"id":"c32:166","n":166,"name":"Corner shop hemisphere","k":"frost","fam":"Optics","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.45},{"id":"c32:168","n":168,"name":"Frustrated reflection","k":"lightleak","fam":"Optics","ink":"#224c4c","accent":"#85f1f2","scale":1.13,"amt":0.65},{"id":"c32:171","n":171,"name":"Needle-eye landscapes","k":"tiltshift","fam":"Optics","ink":"#223f4c","accent":"#85d0f2","scale":0.8,"amt":0.45},{"id":"c32:173","n":173,"name":"Barbershop silver","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a885","scale":0.91,"amt":0.65},{"id":"c32:180","n":180,"name":"Bass bell street","k":"metalmat","fam":"Optics","ink":"#38260f","accent":"#bc8d4f","scale":0.8,"amt":0.35},{"id":"c32:185","n":185,"name":"Weather through a pocket","k":"tiltshift","fam":"Optics","ink":"#4c4222","accent":"#f2d985","scale":1.08,"amt":0.35},{"id":"c32:189","n":189,"name":"Contact print under suction","k":"claymat","fam":"Materials","ink":"#38250f","accent":"#bc8b4f","scale":0.8,"amt":0.75},{"id":"c32:194","n":194,"name":"Slit finish","k":"halation","fam":"Cinematography","ink":"#4c2922","accent":"#f29885","scale":1.08,"amt":0.75},{"id":"c32:200","n":200,"name":"Burnished graphite","k":"claymat","fam":"Materials","ink":"#38160f","accent":"#bc604f","scale":0.91,"amt":0.35},{"id":"c32:201","n":201,"name":"Ring flash rodeo","k":"halation","fam":"Cinematography","ink":"#4c3622","accent":"#f2b985","scale":0.97,"amt":0.45},{"id":"c32:208","n":208,"name":"Torch calligraphy","k":"halation","fam":"Optics","ink":"#223b4c","accent":"#85c5f2","scale":0.86,"amt":0.65},{"id":"c32:215","n":215,"name":"Whip blades","k":"metalmat","fam":"Cinematography","ink":"#38230f","accent":"#bc854f","scale":1.24,"amt":0.35},{"id":"c32:222","n":222,"name":"Scarifier sunrise","k":"claymat","fam":"Materials","ink":"#38280f","accent":"#bc914f","scale":1.13,"amt":0.55},{"id":"c32:223","n":223,"name":"Eccentric wheel throwing","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc764f","scale":1.19,"amt":0.65},{"id":"c32:229","n":229,"name":"Rolling copper","k":"motes","fam":"Materials","ink":"#4c2c22","accent":"#f29e85","scale":1.02,"amt":0.75},{"id":"c32:236","n":236,"name":"Bottling foam","k":"heat","fam":"Materials","ink":"#224c35","accent":"#85f2b5","scale":0.91,"amt":0.45},{"id":"c32:243","n":243,"name":"Concrete tide","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc784f","scale":0.8,"amt":0.65},{"id":"c32:244","n":244,"name":"Combed slipware breakers","k":"claymat","fam":"Materials","ink":"#38260f","accent":"#bc8d4f","scale":0.86,"amt":0.75},{"id":"c32:250","n":250,"name":"Film noir","k":"waterfx","fam":"Cinematography","ink":"#4c2622","accent":"#f28f85","scale":1.19,"amt":0.35},{"id":"c32:253","n":253,"name":"Zebra reflection studio","k":"frost","fam":"Optics","ink":"#22324c","accent":"#85aff2","scale":0.86,"amt":0.65},{"id":"c32:254","n":254,"name":"A lake on one eyelid","k":"heat","fam":"Optics","ink":"#4c4622","accent":"#f2e185","scale":0.91,"amt":0.75},{"id":"c32:255","n":255,"name":"Box-shaped pressure waves","k":"heat","fam":"Optics","ink":"#4c3b22","accent":"#f2c585","scale":0.97,"amt":0.35},{"id":"c32:257","n":257,"name":"Golden Age Hollywood musical","k":"metalmat","fam":"Cinematography","ink":"#381c0f","accent":"#bc724f","scale":1.08,"amt":0.55},{"id":"c32:261","n":261,"name":"Two drums at dusk","k":"claymat","fam":"Materials","ink":"#38230f","accent":"#bc854f","scale":0.8,"amt":0.45},{"id":"c32:264","n":264,"name":"Three-strip Technicolor","k":"metalmat","fam":"Cinematography","ink":"#38120f","accent":"#bc574f","scale":0.97,"amt":0.75},{"id":"c32:266","n":266,"name":"Strain grid in gel","k":"heat","fam":"Materials","ink":"#4c222a","accent":"#f28598","scale":1.08,"amt":0.45},{"id":"c32:267","n":267,"name":"Streamlining by light pipe","k":"frost","fam":"Optics","ink":"#223f4c","accent":"#85d0f2","scale":1.13,"amt":0.55},{"id":"c32:271","n":271,"name":"Tilt-shift miniatures","k":"bokeh","fam":"Optics","ink":"#4c3322","accent":"#f2b285","scale":0.86,"amt":0.45},{"id":"c32:272","n":272,"name":"Bugle bead rain","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7b4f","scale":0.91,"amt":0.55},{"id":"c32:273","n":273,"name":"Laminated failure","k":"filmstock","fam":"Materials","ink":"#4c3122","accent":"#f2ac85","scale":0.97,"amt":0.65},{"id":"c32:278","n":278,"name":"Chiaroscuro cinematography","k":"textile","fam":"Cinematography","ink":"#38200f","accent":"#bc7d4f","scale":1.24,"amt":0.65},{"id":"c32:280","n":280,"name":"Zebra deflectometry","k":"metalmat","fam":"Optics","ink":"#0f2638","accent":"#4f8cbc","scale":0.86,"amt":0.35},{"id":"c32:285","n":285,"name":"Hyperreal macro photography","k":"halation","fam":"Cinematography","ink":"#4c3322","accent":"#f2b185","scale":1.13,"amt":0.35},{"id":"c32:287","n":287,"name":"Air-gap interference","k":"metalmat","fam":"Optics","ink":"#38290f","accent":"#bc954f","scale":1.24,"amt":0.55},{"id":"c32:288","n":288,"name":"Vacuum fluorescent dashboard","k":"halation","fam":"Optics","ink":"#224c4c","accent":"#85f1f2","scale":0.8,"amt":0.65},{"id":"c32:290","n":290,"name":"Local slow motion","k":"motes","fam":"Cinematography","ink":"#4c3022","accent":"#f2a985","scale":0.91,"amt":0.35},{"id":"c32:292","n":292,"name":"Climbing photography","k":"halation","fam":"Cinematography","ink":"#4c3722","accent":"#f2bb85","scale":1.02,"amt":0.55},{"id":"c32:295","n":295,"name":"Electrophoretic luggage tags","k":"claymat","fam":"Materials","ink":"#38190f","accent":"#bc6a4f","scale":1.19,"amt":0.35},{"id":"c32:296","n":296,"name":"Hopper salt","k":"claymat","fam":"Materials","ink":"#381e0f","accent":"#bc774f","scale":1.24,"amt":0.45},{"id":"c32:299","n":299,"name":"Split-level underwater photography","k":"heat","fam":"Optics","ink":"#22454c","accent":"#85e0f2","scale":0.91,"amt":0.75},{"id":"c32:302","n":302,"name":"Edge-lit acrylic annunciators","k":"frost","fam":"Optics","ink":"#4c2922","accent":"#f29685","scale":1.08,"amt":0.55},{"id":"c32:303","n":303,"name":"The icicle beneath the ice","k":"godrays","fam":"Optics","ink":"#223f4c","accent":"#85cff2","scale":1.13,"amt":0.65},{"id":"c32:304","n":304,"name":"Stratified age","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc734f","scale":1.19,"amt":0.75},{"id":"c32:306","n":306,"name":"Sliding clay","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc734f","scale":0.8,"amt":0.45},{"id":"c32:308","n":308,"name":"Projection workshop","k":"frost","fam":"Optics","ink":"#22424c","accent":"#85d7f2","scale":0.91,"amt":0.65},{"id":"c32:309","n":309,"name":"Lipstick relief","k":"textile","fam":"Materials","ink":"#380f18","accent":"#bc4f68","scale":0.97,"amt":0.75},{"id":"c32:310","n":310,"name":"Liquid armour on sea kale","k":"heat","fam":"Optics","ink":"#4c3e22","accent":"#f2cd85","scale":1.02,"amt":0.35},{"id":"c32:311","n":311,"name":"Hinged water mirrors","k":"waterfx","fam":"Optics","ink":"#4c3422","accent":"#f2b285","scale":1.08,"amt":0.45},{"id":"c32:313","n":313,"name":"Arena snow","k":"motes","fam":"Materials","ink":"#22364c","accent":"#85b8f2","scale":1.19,"amt":0.65},{"id":"c32:317","n":317,"name":"A web made of suns","k":"waterfx","fam":"Optics","ink":"#22474c","accent":"#85e6f2","scale":0.91,"amt":0.55},{"id":"c32:318","n":318,"name":"Dissenting convex mirrors","k":"metalmat","fam":"Optics","ink":"#38200f","accent":"#bc7d4f","scale":0.97,"amt":0.65},{"id":"c32:320","n":320,"name":"Foam quarry","k":"claymat","fam":"Materials","ink":"#0f2038","accent":"#4f7dbc","scale":1.08,"amt":0.35},{"id":"c32:323","n":323,"name":"Inlaid manicure","k":"claymat","fam":"Materials","ink":"#0f2a38","accent":"#4f96bc","scale":1.24,"amt":0.65},{"id":"c32:328","n":328,"name":"Terrazzo fault line","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc754f","scale":1.02,"amt":0.65},{"id":"c32:330","n":330,"name":"Waterline fragrance","k":"heat","fam":"Optics","ink":"#22414c","accent":"#85d6f2","scale":1.13,"amt":0.35},{"id":"c32:334","n":334,"name":"Hand-tinted silent comedy","k":"halation","fam":"Cinematography","ink":"#4c4122","accent":"#f2d585","scale":0.86,"amt":0.75},{"id":"c32:338","n":338,"name":"Light through a molehill","k":"claymat","fam":"Cinematography","ink":"#38230f","accent":"#bc854f","scale":1.08,"amt":0.65},{"id":"c32:341","n":341,"name":"Neon cyberpunk","k":"halation","fam":"Cinematography","ink":"#22424c","accent":"#85d8f2","scale":1.24,"amt":0.45},{"id":"c32:342","n":342,"name":"Korean inlaid celadon","k":"claymat","fam":"Materials","ink":"#0f3826","accent":"#4fbc8d","scale":0.8,"amt":0.55},{"id":"c32:345","n":345,"name":"A cave hung with fishing lines","k":"halation","fam":"Optics","ink":"#22414c","accent":"#85d4f2","scale":0.97,"amt":0.35},{"id":"c32:348","n":348,"name":"Panning sports photography","k":"halation","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:352","n":352,"name":"Wing leather at dawn","k":"frost","fam":"Optics","ink":"#4c3022","accent":"#f2a985","scale":0.86,"amt":0.55},{"id":"c32:355","n":355,"name":"Split-diopter suspense","k":"metalmat","fam":"Cinematography","ink":"#38200f","accent":"#bc7c4f","scale":1.02,"amt":0.35},{"id":"c32:357","n":357,"name":"Oil streaks on a hull","k":"anamorphic","fam":"Materials","ink":"#4c3022","accent":"#f2aa85","scale":1.13,"amt":0.55},{"id":"c32:359","n":359,"name":"The spiral room","k":"halation","fam":"Cinematography","ink":"#4c2f22","accent":"#f2a685","scale":1.24,"amt":0.75},{"id":"c32:365","n":365,"name":"Cellular running soles","k":"claymat","fam":"Materials","ink":"#34380f","accent":"#b1bc4f","scale":1.08,"amt":0.35},{"id":"c32:366","n":366,"name":"A thousand little eclipses","k":"frost","fam":"Optics","ink":"#4c3b22","accent":"#f2c685","scale":1.13,"amt":0.45},{"id":"c32:371","n":371,"name":"String envelopes","k":"frost","fam":"Optics","ink":"#4c2e22","accent":"#f2a585","scale":0.91,"amt":0.45},{"id":"c32:376","n":376,"name":"Runway shimmer","k":"frost","fam":"Optics","ink":"#4c3122","accent":"#f2ac85","scale":1.19,"amt":0.45},{"id":"c32:380","n":380,"name":"The green well","k":"godrays","fam":"Optics","ink":"#4c4622","accent":"#f2e185","scale":0.91,"amt":0.35},{"id":"c32:381","n":381,"name":"Negative tailoring","k":"heat","fam":"Optics","ink":"#4c2522","accent":"#f28d85","scale":0.97,"amt":0.45},{"id":"c32:385","n":385,"name":"Stroboscopic whirl","k":"godrays","fam":"Cinematography","ink":"#224c42","accent":"#85f2d7","scale":1.19,"amt":0.35},{"id":"c32:387","n":387,"name":"The bark remembers fire","k":"filmstock","fam":"Materials","ink":"#4c3022","accent":"#f2aa85","scale":0.8,"amt":0.55},{"id":"c32:390","n":390,"name":"Blister mosaic","k":"claymat","fam":"Materials","ink":"#38210f","accent":"#bc7f4f","scale":0.97,"amt":0.35},{"id":"c32:393","n":393,"name":"Translucent candy electronics","k":"heat","fam":"Materials","ink":"#4c3d22","accent":"#f2cb85","scale":1.13,"amt":0.65},{"id":"c32:397","n":397,"name":"Butter strata","k":"waterfx","fam":"Materials","ink":"#4c3c22","accent":"#f2c785","scale":0.86,"amt":0.55},{"id":"c32:400","n":400,"name":"Coaxial precision controls","k":"metalmat","fam":"Materials","ink":"#381e0f","accent":"#bc764f","scale":1.02,"amt":0.35},{"id":"c32:404","n":404,"name":"Cloud in broth","k":"halation","fam":"Materials","ink":"#4c3922","accent":"#f2c185","scale":1.24,"amt":0.75},{"id":"c32:407","n":407,"name":"Soft key monolith","k":"claymat","fam":"Materials","ink":"#0f1a38","accent":"#4f6cbc","scale":0.91,"amt":0.55},{"id":"c32:409","n":409,"name":"Recursive floodwater","k":"heat","fam":"Optics","ink":"#22454c","accent":"#85dff2","scale":1.02,"amt":0.75},{"id":"c32:411","n":411,"name":"Kitchen thunder","k":"claymat","fam":"Materials","ink":"#38240f","accent":"#bc864f","scale":1.13,"amt":0.45},{"id":"c32:414","n":414,"name":"Flush black glass","k":"frost","fam":"Optics","ink":"#4c2722","accent":"#f29185","scale":0.8,"amt":0.75},{"id":"c32:418","n":418,"name":"Camera obscura","k":"frost","fam":"Optics","ink":"#4c3422","accent":"#f2b385","scale":1.02,"amt":0.65},{"id":"c32:421","n":421,"name":"Culinary colour sections","k":"claymat","fam":"Materials","ink":"#0f3832","accent":"#4fbcae","scale":1.19,"amt":0.45},{"id":"c32:425","n":425,"name":"1980s music video","k":"halation","fam":"Cinematography","ink":"#4c4b22","accent":"#f2f085","scale":0.91,"amt":0.35},{"id":"c32:427","n":427,"name":"Dark-field suspension","k":"heat","fam":"Optics","ink":"#4c2422","accent":"#f28b85","scale":1.02,"amt":0.55},{"id":"c32:429","n":429,"name":"Running on holes","k":"waterfx","fam":"Optics","ink":"#224b4c","accent":"#85f0f2","scale":1.13,"amt":0.75},{"id":"c32:432","n":432,"name":"Natural-light social documentary","k":"waterfx","fam":"Cinematography","ink":"#224c46","accent":"#85f2e2","scale":0.8,"amt":0.55},{"id":"c32:435","n":435,"name":"Suspended noodle calligraphy","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.97,"amt":0.35},{"id":"c32:439","n":439,"name":"German Expressionist cinema","k":"halation","fam":"Cinematography","ink":"#4c2622","accent":"#f28f85","scale":1.19,"amt":0.75},{"id":"c32:441","n":441,"name":"Stacked focal relief","k":"bokeh","fam":"Optics","ink":"#4c3b22","accent":"#f2c585","scale":0.8,"amt":0.45},{"id":"c32:442","n":442,"name":"Staggered shear in pastry","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7c4f","scale":0.86,"amt":0.55},{"id":"c32:443","n":443,"name":"Cliff chalk","k":"claymat","fam":"Materials","ink":"#381d0f","accent":"#bc744f","scale":0.91,"amt":0.65},{"id":"c32:446","n":446,"name":"Laminated impact","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a685","scale":1.08,"amt":0.45},{"id":"c32:447","n":447,"name":"Parabolic mirror cabinet","k":"tiltshift","fam":"Optics","ink":"#4c3b22","accent":"#f2c785","scale":1.13,"amt":0.55},{"id":"c32:450","n":450,"name":"A lake keeps the stars","k":"waterfx","fam":"Optics","ink":"#22304c","accent":"#85aaf2","scale":0.8,"amt":0.35},{"id":"c32:457","n":457,"name":"Eyes along the flood line","k":"frost","fam":"Optics","ink":"#22394c","accent":"#85bff2","scale":1.19,"amt":0.55},{"id":"c32:460","n":460,"name":"Spalling pier","k":"metalmat","fam":"Materials","ink":"#0f2638","accent":"#4f8cbc","scale":0.86,"amt":0.35},{"id":"c32:462","n":462,"name":"Viscous rope coiling","k":"claymat","fam":"Materials","ink":"#38200f","accent":"#bc7c4f","scale":0.97,"amt":0.55},{"id":"c32:468","n":468,"name":"Hinged looking-glass chorus","k":"frost","fam":"Optics","ink":"#4c2f22","accent":"#f2a885","scale":0.8,"amt":0.65},{"id":"c32:469","n":469,"name":"Soap-film saddle","k":"filmstock","fam":"Optics","ink":"#223d4c","accent":"#85cbf2","scale":0.86,"amt":0.75},{"id":"c32:474","n":474,"name":"Wet-plate collodion portraiture","k":"textile","fam":"Optics","ink":"#38160f","accent":"#bc614f","scale":1.13,"amt":0.75},{"id":"c32:476","n":476,"name":"Structured-light repair","k":"metalmat","fam":"Optics","ink":"#0f2c38","accent":"#4f9dbc","scale":1.24,"amt":0.45},{"id":"c32:481","n":481,"name":"Analogue video art","k":"filmstock","fam":"Cinematography","ink":"#224c4c","accent":"#85f1f2","scale":1.02,"amt":0.45},{"id":"c32:482","n":482,"name":"Feature CGI with squash and stretch","k":"halation","fam":"Cinematography","ink":"#4c3122","accent":"#f2ac85","scale":1.08,"amt":0.55},{"id":"c32:484","n":484,"name":"Peeling blacklight tape","k":"frost","fam":"Optics","ink":"#24224c","accent":"#8a85f2","scale":1.19,"amt":0.75},{"id":"c32:486","n":486,"name":"Invisible rain shelter","k":"heat","fam":"Optics","ink":"#223d4c","accent":"#85ccf2","scale":0.8,"amt":0.45},{"id":"c32:488","n":488,"name":"Swing-lens panoramic photography","k":"metalmat","fam":"Optics","ink":"#38230f","accent":"#bc854f","scale":0.91,"amt":0.65},{"id":"c32:495","n":495,"name":"Photo booth portraiture","k":"metalmat","fam":"Cinematography","ink":"#381d0f","accent":"#bc734f","scale":0.8,"amt":0.35},{"id":"c32:500","n":500,"name":"Electrical contact drawing","k":"halation","fam":"Optics","ink":"#22374c","accent":"#85baf2","scale":1.08,"amt":0.35},{"id":"c32:501","n":501,"name":"Expressive feature animation","k":"frost","fam":"Cinematography","ink":"#4c2c22","accent":"#f29e85","scale":1.13,"amt":0.45},{"id":"c32:503","n":503,"name":"Wet streets at night","k":"anamorphic","fam":"Cinematography","ink":"#22414c","accent":"#85d6f2","scale":1.24,"amt":0.65},{"id":"c32:504","n":504,"name":"High-key black-and-white photography","k":"waterfx","fam":"Cinematography","ink":"#4c3222","accent":"#f2ae85","scale":0.8,"amt":0.75},{"id":"c32:505","n":505,"name":"Reflections in a train window","k":"frost","fam":"Optics","ink":"#4c3622","accent":"#f2ba85","scale":0.86,"amt":0.35},{"id":"c32:506","n":506,"name":"White seamless packshot","k":"claymat","fam":"Cinematography","ink":"#381e0f","accent":"#bc784f","scale":0.91,"amt":0.45},{"id":"c32:507","n":507,"name":"Black-on-black rim lighting","k":"metalmat","fam":"Cinematography","ink":"#38100f","accent":"#bc504f","scale":0.97,"amt":0.55},{"id":"c32:508","n":508,"name":"Tone-on-tone studio colour","k":"chromatic","fam":"Cinematography","ink":"#4c2233","accent":"#f285b2","scale":1.02,"amt":0.65},{"id":"c32:524","n":524,"name":"Hand-bent neon script","k":"halation","fam":"Optics","ink":"#4c2223","accent":"#f28587","scale":0.91,"amt":0.75},{"id":"c32:528","n":528,"name":"Functionalist industrial design","k":"motes","fam":"Materials","ink":"#4c3022","accent":"#f2a985","scale":1.13,"amt":0.65},{"id":"c32:531","n":531,"name":"Romantic fairy-tale CGI","k":"halation","fam":"Cinematography","ink":"#222e4c","accent":"#85a4f2","scale":0.8,"amt":0.45},{"id":"c32:538","n":538,"name":"Frosted glass interface","k":"frost","fam":"Optics","ink":"#22284c","accent":"#8594f2","scale":1.19,"amt":0.65},{"id":"c32:547","n":547,"name":"Anthropomorphic feature comedy","k":"halation","fam":"Cinematography","ink":"#4c3a22","accent":"#f2c485","scale":1.19,"amt":0.55},{"id":"c32:549","n":549,"name":"Mechanical pantomime","k":"halation","fam":"Cinematography","ink":"#224c49","accent":"#85f2ea","scale":0.8,"amt":0.75},{"id":"c32:551","n":551,"name":"Early ray-traced CGI","k":"godrays","fam":"Optics","ink":"#22284c","accent":"#8594f2","scale":0.91,"amt":0.45},{"id":"c32:555","n":555,"name":"Circuit board macro","k":"metalmat","fam":"Cinematography","ink":"#0f382c","accent":"#4fbc9e","scale":1.13,"amt":0.35},{"id":"c32:566","n":566,"name":"Low-pressure sodium night","k":"halation","fam":"Cinematography","ink":"#4c3122","accent":"#f2ad85","scale":1.24,"amt":0.45},{"id":"c32:567","n":567,"name":"Epic moonlit silhouette","k":"halation","fam":"Cinematography","ink":"#22374c","accent":"#85bcf2","scale":0.8,"amt":0.55},{"id":"c32:568","n":568,"name":"Single practical lighting","k":"halation","fam":"Cinematography","ink":"#4c3322","accent":"#f2b285","scale":0.86,"amt":0.65},{"id":"c32:569","n":569,"name":"Searchlight in sea fog","k":"godrays","fam":"Cinematography","ink":"#223d4c","accent":"#85caf2","scale":0.91,"amt":0.75},{"id":"c32:570","n":570,"name":"Long-lens aerial perspective","k":"frost","fam":"Cinematography","ink":"#4c3922","accent":"#f2c185","scale":0.97,"amt":0.35},{"id":"c32:571","n":571,"name":"Pushed black-and-white 35 mm","k":"waterfx","fam":"Cinematography","ink":"#4c2622","accent":"#f28e85","scale":1.02,"amt":0.45},{"id":"c32:572","n":572,"name":"Reflected infrared photography","k":"halation","fam":"Cinematography","ink":"#4c2822","accent":"#f29585","scale":1.08,"amt":0.55},{"id":"c32:573","n":573,"name":"Tungsten-balanced colour negative","k":"halation","fam":"Cinematography","ink":"#4c3422","accent":"#f2b385","scale":1.13,"amt":0.65},{"id":"c32:574","n":574,"name":"Bleach bypass print","k":"metalmat","fam":"Cinematography","ink":"#38130f","accent":"#bc5a4f","scale":1.19,"amt":0.75},{"id":"c32:575","n":575,"name":"Super 8 daylight reversal","k":"filmstock","fam":"Cinematography","ink":"#22474c","accent":"#85e6f2","scale":1.24,"amt":0.35},{"id":"c32:581","n":581,"name":"Rotating polariser","k":"heat","fam":"Cinematography","ink":"#4c3722","accent":"#f2bc85","scale":1.08,"amt":0.45},{"id":"c32:582","n":582,"name":"Anamorphic focus pull","k":"bokeh","fam":"Cinematography","ink":"#4c3322","accent":"#f2b085","scale":1.13,"amt":0.55},{"id":"c32:583","n":583,"name":"Vertigo dolly zoom","k":"halation","fam":"Cinematography","ink":"#223f4c","accent":"#85cff2","scale":1.19,"amt":0.65},{"id":"c32:584","n":584,"name":"Rear-curtain flash","k":"halation","fam":"Cinematography","ink":"#4c2922","accent":"#f29785","scale":1.24,"amt":0.75},{"id":"c32:585","n":585,"name":"Petzval portrait","k":"bokeh","fam":"Optics","ink":"#4c3e22","accent":"#f2cf85","scale":0.8,"amt":0.35},{"id":"c32:586","n":586,"name":"Bright-field glass photography","k":"frost","fam":"Optics","ink":"#4c3222","accent":"#f2af85","scale":0.86,"amt":0.45},{"id":"c32:588","n":588,"name":"Hard sunlight still life","k":"halation","fam":"Cinematography","ink":"#4c4122","accent":"#f2d785","scale":0.97,"amt":0.65},{"id":"c32:589","n":589,"name":"Dappled daylight","k":"claymat","fam":"Cinematography","ink":"#38280f","accent":"#bc924f","scale":1.02,"amt":0.75},{"id":"c32:590","n":590,"name":"Split lighting with colour gels","k":"halation","fam":"Cinematography","ink":"#222e4c","accent":"#85a3f2","scale":1.08,"amt":0.35},{"id":"c32:604","n":604,"name":"Lenticular 3D print","k":"frost","fam":"Optics","ink":"#223a4c","accent":"#85c4f2","scale":0.86,"amt":0.75},{"id":"c32:605","n":605,"name":"Glossy eco-futurism","k":"waterfx","fam":"Optics","ink":"#223d4c","accent":"#85ccf2","scale":0.91,"amt":0.35},{"id":"c32:607","n":607,"name":"İznik underglaze ceramics","k":"claymat","fam":"Materials","ink":"#0f2738","accent":"#4f8ebc","scale":1.02,"amt":0.55},{"id":"c32:611","n":611,"name":"Automotive strip lighting","k":"halation","fam":"Cinematography","ink":"#4c2222","accent":"#f28586","scale":1.24,"amt":0.45},{"id":"c32:612","n":612,"name":"Tilt-shift time-lapse photography","k":"tiltshift","fam":"Cinematography","ink":"#22494c","accent":"#85ebf2","scale":0.8,"amt":0.55},{"id":"c32:613","n":613,"name":"Luxury watch photography","k":"metalmat","fam":"Cinematography","ink":"#0f2838","accent":"#4f93bc","scale":0.86,"amt":0.65},{"id":"c32:614","n":614,"name":"Backlit beverage photography","k":"bokeh","fam":"Cinematography","ink":"#4c3b22","accent":"#f2c585","scale":0.91,"amt":0.75},{"id":"c32:615","n":615,"name":"Aerial wildlife tracking","k":"frost","fam":"Cinematography","ink":"#2c4c22","accent":"#9ff285","scale":0.97,"amt":0.35},{"id":"c32:618","n":618,"name":"Levitating food photography","k":"halation","fam":"Cinematography","ink":"#4c3e22","accent":"#f2ce85","scale":1.13,"amt":0.65},{"id":"c32:621","n":621,"name":"Editorial double exposure","k":"halation","fam":"Cinematography","ink":"#4c2f22","accent":"#f2a785","scale":0.8,"amt":0.45},{"id":"c32:622","n":622,"name":"Product colourway lineup","k":"halation","fam":"Cinematography","ink":"#4c2c22","accent":"#f2a085","scale":0.86,"amt":0.55},{"id":"c32:627","n":627,"name":"Turned wooden toys","k":"filmstock","fam":"Materials","ink":"#4c3b22","accent":"#f2c685","scale":1.13,"amt":0.55}];
 const BY_ID = {}; PRESETS.forEach(p=>BY_ID[p.id]=p);

 const VS = "#version 300 es\nin vec2 aPos; out vec2 vUv;\nvoid main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.,1.);}";

 const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSrc;
uniform vec2 uRes;
uniform int uMode;
uniform float uScale, uAmt, uTime;
uniform vec3 uInk, uAcc;

float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
vec3 tex(vec2 uv){ return texture(uSrc, clamp(uv, vec2(0.0), vec2(1.0))).rgb; }
vec2 px(){ return 1.0/uRes; }

// --- 0 halation: bright areas bloom and bleed a warm ring, like film
vec3 mHalation(vec2 uv, vec3 c){
  float r = (2.0+6.0*uAmt)*max(1.0,uRes.x/1080.0);
  vec3 acc = vec3(0.0);
  for(int i=0;i<8;i++){
    float a = 6.2831853*float(i)/8.0;
    acc += tex(uv + vec2(cos(a),sin(a))*r*px());
  }
  acc /= 8.0;
  vec3 bright = max(acc - 0.62, 0.0);
  vec3 halo = bright * vec3(1.0,0.45,0.30) * 1.6 * uAmt;
  return c + halo;
}
// --- 1 anamorphic: horizontal streaks from the hottest points
vec3 mAnamorphic(vec2 uv, vec3 c){
  vec3 acc = vec3(0.0);
  float w = 0.0016*uScale;
  for(int i=-6;i<=6;i++){
    float t = float(i)/6.0;
    acc += tex(uv + vec2(t*w*3.0, 0.0))*exp(-abs(t)*2.2);
  }
  acc /= 6.0;
  vec3 streak = max(acc-0.55,0.0)*vec3(0.45,0.70,1.0)*2.2*uAmt;
  return c + streak;
}
// --- 2 chromatic: radial colour split
vec3 mChromatic(vec2 uv, vec3 c){
  vec2 d = (uv-0.5);
  float k = 0.0060*uScale*uAmt;
  float r = tex(uv - d*k).r;
  float g = c.g;
  float b = tex(uv + d*k).b;
  return vec3(r,g,b);
}
// --- 3 bokeh: wide blur that keeps highlights as soft discs
vec3 mBokeh(vec2 uv, vec3 c){
  vec3 acc = vec3(0.0); float wsum=0.0;
  float rad = (2.0+7.0*uAmt)*max(1.0,uRes.x/1080.0);
  for(int i=0;i<12;i++){
    float a = 6.2831853*float(i)/12.0;
    float rr = rad*(0.45+0.55*fract(float(i)*0.37+0.13));
    vec2 o = vec2(cos(a),sin(a))*rr*px();
    float w = 1.0;
    acc += tex(uv+o)*w; wsum += w;
  }
  acc /= wsum;
  vec3 hot = max(acc-0.70,0.0)*2.0;
  return mix(c, acc, 0.55) + hot*vec3(1.0,0.95,0.85)*uAmt;
}
// --- 4 tilt-shift: blur grows away from a horizontal band
vec3 mTiltShift(vec2 uv, vec3 c){
  float d = abs(uv.y-0.5)*2.0;
  float k = smoothstep(0.25,1.0,d)*uAmt;
  vec3 acc = vec3(0.0);
  for(int i=0;i<8;i++){
    float a = 6.2831853*float(i)/8.0;
    acc += tex(uv + vec2(cos(a),sin(a))*k*6.0*px());
  }
  acc/=8.0;
  return mix(c, acc, k*0.9);
}
// --- 5 god rays: radial march from the frame's hot spot
vec3 mGodRays(vec2 uv, vec3 c){
  vec2 light = vec2(0.5, 0.86);
  // find the brightest of a few candidates so the rays come from the real source
  float best=0.0;
  vec2 cands[5];
  cands[0]=vec2(0.5,0.86); cands[1]=vec2(0.25,0.80); cands[2]=vec2(0.75,0.80);
  cands[3]=vec2(0.5,0.62); cands[4]=vec2(0.5,0.96);
  for(int i=0;i<5;i++){ float l=lum(tex(cands[i])); if(l>best){best=l; light=cands[i];} }
  vec2 dir = (light-uv);
  float acc=0.0, trans=1.0;
  for(int i=1;i<=8;i++){
    float t=float(i)/8.0;
    vec2 p = uv + dir*t*0.85;
    float l = lum(tex(p));
    trans *= (1.0 - 0.10*step(0.55,l));
    acc += trans*exp(-t*1.1)*0.1;
  }
  vec3 rays = uAcc*acc*uAmt*(0.9+2.6*best);
  return c + rays;
}
// --- 6 light leak: warm wash from one edge
vec3 mLightLeak(vec2 uv, vec3 c){
  float side = 0.5+0.5*sin(uTime*0.2);
  float g = exp(-pow((uv.x-side*1.2+0.1)/0.55,2.0));
  vec3 leak = mix(vec3(1.0,0.55,0.25), vec3(1.0,0.85,0.45), uv.y)*g*uAmt*0.55;
  return c + leak;
}
// --- 7 frost: frosted glass, blurred through a still noise surface
vec3 mFrost(vec2 uv, vec3 c){
  vec3 acc=vec3(0.0);
  for(int i=0;i<9;i++){
    float a=6.2831853*float(i)/9.0;
    vec2 o=vec2(cos(a),sin(a))*noise(uv*uRes*0.02+float(i))*3.0*px()*(1.0+uAmt*3.0);
    acc+=tex(uv+o);
  }
  acc/=9.0;
  float frost = noise(uv*uRes*0.35)*0.5+noise(uv*uRes*0.9)*0.5;
  return mix(c, acc, 0.65+0.3*uAmt) + vec3(0.75,0.82,0.92)*frost*0.06*uAmt;
}
// --- 8 heat: shimmering displacement, strongest near the bottom
vec3 mHeat(vec2 uv, vec3 c){
  float amp = 0.0035*uAmt*(0.35+0.65*(1.0-uv.y));
  float x = sin(uv.y*38.0+uTime*4.0)*amp + sin(uv.y*17.0-uTime*2.3)*amp*0.6;
  float y = cos(uv.x*24.0+uTime*3.1)*amp*0.5;
  return tex(uv+vec2(x,y));
}
// --- 9 water: ripple refraction plus a caustic shimmer
vec3 mWater(vec2 uv, vec3 c){
  vec2 p = uv*uRes/max(1.0,uScale*10.0);
  float t = uTime*0.7;
  float dx = sin(p.y*3.1+t)*0.5 + sin(p.y*7.3-t*1.7)*0.25;
  float dy = cos(p.x*2.7-t*1.1)*0.5 + cos(p.x*6.1+t*0.9)*0.25;
  vec2 off = vec2(dx,dy)*0.006*uAmt;
  vec3 col = tex(uv+off);
  float caustic = pow(max(0.0, sin(p.x*2.3+t)*sin(p.y*2.9-t*1.3)), 6.0);
  col += uAcc*caustic*uAmt*0.95;
  return col;
}
// --- 10 motes: floating dust catching the light
vec3 mMotes(vec2 uv, vec3 c){
  vec3 col=c;
  float k = max(1.0,uRes.x/1080.0);
  for(int i=0;i<14;i++){
    float fi=float(i);
    vec2 seed=vec2(hash(vec2(fi,1.0)), hash(vec2(fi,3.0)));
    vec2 sp=vec2(seed.x+uTime*0.02*(0.5+hash(vec2(fi,7.0))),
                 seed.y-uTime*0.03*(0.4+hash(vec2(fi,11.0))));
    vec2 d=(uv-fract(sp))*uRes/k;
    float r=1.6+2.4*hash(vec2(fi,5.0));
    float dd=dot(d,d)/(r*r);
    float m=(1.0-clamp(dd,0.0,1.0));
    m*=m*0.55*uAmt;
    col += vec3(1.0,0.92,0.78)*m;
  }
  return col;
}
// --- 11 film stock: grain, gate weave, slight halation and colour drift
vec3 mFilmStock(vec2 uv, vec3 c){
  vec2 weave = vec2(sin(uTime*0.9), cos(uTime*1.3))*0.0006*uAmt;
  vec3 col = tex(uv+weave);
  float g = hash(uv*uRes+uTime*31.0)-0.5;
  col += g*0.055*uAmt;
  col *= vec3(1.03,1.0,0.96);
  col = mix(col, col*vec3(0.92,1.0,1.06), 0.25);
  float vig = 1.0-0.35*pow(length((uv-0.5)*vec2(1.1,1.0)),2.0)*uAmt;
  return col*vig;
}
// --- 12 clay material: matte, soft shading, thumbprint surface
vec3 mClay(vec2 uv, vec3 c){
  float l = lum(c);
  float soft = floor(l*6.0)/6.0;
  vec3 mat = mix(uInk, uAcc, clamp(soft*0.9+0.1,0.0,1.0));
  vec3 col = mix(c, mat*(0.40+0.95*l), 0.60);
  float bump = noise(uv*uRes*0.09)*0.5+noise(uv*uRes*0.3)*0.5;
  col *= 0.86+0.26*bump;
  vec3 n = normalize(vec3((bump-0.5)*1.6, (noise(uv*uRes*0.12+7.0)-0.5)*1.6, 1.0));
  float spec = pow(max(dot(n, normalize(vec3(0.4,0.7,0.6))),0.0), 6.0);
  return col + vec3(1.0,0.97,0.92)*spec*0.10;
}
// --- 13 metal material: contrast, anisotropic sheen, rim
vec3 mMetal(vec2 uv, vec3 c){
  float l = clamp((lum(c)-0.12)/0.76,0.0,1.0);
  vec3 col = mix(c, mix(uInk, uAcc, pow(l,0.75))*(0.42+1.00*l), 0.55);
  float sweep = 0.5+0.5*sin((uv.x*0.7+uv.y*0.5)*9.0+uTime*0.6);
  col += uAcc*pow(sweep,8.0)*0.35*uAmt;
  vec2 e=1.5/uRes;
  float edge = abs(lum(tex(uv+vec2(e.x,0)))-lum(tex(uv-vec2(e.x,0))))
             + abs(lum(tex(uv+vec2(0,e.y)))-lum(tex(uv-vec2(0,e.y))));
  col += uAcc*clamp(edge*3.0,0.0,1.0)*0.25;
  return col;
}
// --- 14 textile: woven threads over a softened image
vec3 mTextile(vec2 uv, vec3 c){
  vec2 p = uv*uRes/max(1.0,uScale*3.0);
  float warp = 0.5+0.5*sin(p.x*3.14159);
  float weft = 0.5+0.5*sin(p.y*3.14159);
  float weave = (warp*weft);
  float thread = 0.85+0.30*weave;
  vec3 col = c*thread;
  col += uAcc*(1.0-weave)*0.045*uAmt;
  vec2 o = vec2(sin(p.y*3.14159), sin(p.x*3.14159))*1.2*px()*uAmt;
  return mix(col, tex(uv+o)*thread, 0.22);
}

void main(){
  vec4 s=texture(uSrc,vUv);
  if(s.a<0.004){ outColor=vec4(0.0); return; }
  vec3 c=s.rgb;
  vec3 col;
  if(uMode==0) col=mHalation(vUv,c);
  else if(uMode==1) col=mAnamorphic(vUv,c);
  else if(uMode==2) col=mChromatic(vUv,c);
  else if(uMode==3) col=mBokeh(vUv,c);
  else if(uMode==4) col=mTiltShift(vUv,c);
  else if(uMode==5) col=mGodRays(vUv,c);
  else if(uMode==6) col=mLightLeak(vUv,c);
  else if(uMode==7) col=mFrost(vUv,c);
  else if(uMode==8) col=mHeat(vUv,c);
  else if(uMode==9) col=mWater(vUv,c);
  else if(uMode==10) col=mMotes(vUv,c);
  else if(uMode==11) col=mFilmStock(vUv,c);
  else if(uMode==12) col=mClay(vUv,c);
  else if(uMode==13) col=mMetal(vUv,c);
  else col=mTextile(vUv,c);
  outColor=vec4(clamp(col,0.0,1.0)*s.a, s.a);
}`;

 const MODE={halation:0,anamorphic:1,chromatic:2,bokeh:3,tiltshift:4,godrays:5,lightleak:6,
             frost:7,heat:8,waterfx:9,motes:10,filmstock:11,claymat:12,metalmat:13,textile:14};
 const MODE_AR={halation:'هالو وتوهج',anamorphic:'أنامورفيك',chromatic:'زيغ لوني',bokeh:'بوكيه',
   tiltshift:'تيلت-شيفت',godrays:'أعمدة نور',lightleak:'تسريب ضوء',frost:'زجاج مصنفر',
   heat:'اهتزاز حراري',waterfx:'ماء وكاوستيكس',motes:'ذرات',filmstock:'فيلم',claymat:'طين وحجر',
   metalmat:'معدن',textile:'نسيج'};

 let gl=null, prog=null, vao=null, tex0=null, cv=null;
 function init(){
  cv=document.createElement('canvas'); cv.width=cv.height=2;
  gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,depth:false});
  if(!gl) return false;
  const mk=(t,src)=>{const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));return s;};
  prog=gl.createProgram();
  gl.attachShader(prog,mk(gl.VERTEX_SHADER,VS));
  gl.attachShader(prog,mk(gl.FRAGMENT_SHADER,FS));
  gl.bindAttribLocation(prog,0,'aPos');
  gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  tex0=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex0);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  return true;
 }
 function hex(h){ h=(h||'#888888').replace('#','');
   return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }

 function apply(g,f,src,w,h,t,free){
  if(!gl && !init()) return;
  const p=BY_ID[f.type]||PRESETS[0];
  const RW=Math.min(1920,Math.max(2,Math.round(w))), RH=Math.min(1920,Math.max(2,Math.round(h)));
  if(cv.width!==RW||cv.height!==RH){ cv.width=RW; cv.height=RH; }
  gl.viewport(0,0,RW,RH);
  gl.bindTexture(gl.TEXTURE_2D,tex0);
  try{ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); }catch(e){ return; }
  gl.useProgram(prog); gl.bindVertexArray(vao);
  gl.uniform1i(gl.getUniformLocation(prog,'uSrc'),0);
  gl.uniform2f(gl.getUniformLocation(prog,'uRes'),RW,RH);
  gl.uniform1i(gl.getUniformLocation(prog,'uMode'),MODE[p.k]||0);
  gl.uniform1f(gl.getUniformLocation(prog,'uScale'),(p.scale||1)*Math.max(1,RW/1080));
  gl.uniform1f(gl.getUniformLocation(prog,'uAmt'),f.amount==null?(p.amt==null?0.7:p.amt):f.amount);
  gl.uniform1f(gl.getUniformLocation(prog,'uTime'),t||0);
  const ik=hex(f.ink||p.ink), ak=hex(f.accent||p.accent);
  gl.uniform3f(gl.getUniformLocation(prog,'uInk'),ik[0],ik[1],ik[2]);
  gl.uniform3f(gl.getUniformLocation(prog,'uAcc'),ak[0],ak[1],ak[2]);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.bindVertexArray(null);
  g.save();
  g.globalAlpha=f.op==null?1:f.op;
  if(f.blend) g.globalCompositeOperation=f.blend;
  g.drawImage(cv,0,0,w,h);
  g.restore();
  return true;
 }
 function list(){ return PRESETS.map(p=>[p.id, '#'+p.n+' '+p.name]); }
 function groups(){ const out={}; PRESETS.forEach(p=>{ (out[p.k]=out[p.k]||[]).push(p.id); });
   return Object.keys(out).map(k=>[MODE_AR[k]+' ('+out[k].length+')', out[k]]); }
 function defaults(id){ const p=BY_ID[id]||PRESETS[0];
   return {type:p.id, op:1, blend:'source-over', layer:'over', amount:p.amt==null?0.7:p.amt, ink:p.ink, accent:p.accent}; }

 window.CPP3D2={list,groups,defaults,apply,presets:PRESETS,info:id=>BY_ID[id],MODE_AR,version:1};

 try{
  if(window.STFX && !window.STFX.__cpp3d2){
   const orig=window.STFX.apply;
   window.STFX.apply=function(g,f,src,w,h,t,free){
    if(f && typeof f.type==='string' && f.type.indexOf('c32:')===0) return apply(g,f,src,w,h,t,free);
    return orig.apply(window.STFX,arguments);
   };
   window.STFX.LIST.push.apply(window.STFX.LIST, list());
   if(window.STFX.GROUPS) window.STFX.GROUPS.push.apply(window.STFX.GROUPS, groups());
   window.STFX.__cpp3d2=1;
  }
 }catch(e){}
})();
;
/* ==== geo-ne.js ==== */
/* بيانات حدود الدول: Natural Earth (public domain) https://www.naturalearthdata.com — مبسّطة لمنطقة شمال شرق أفريقيا */
window.GEO_NE=[{"n":"Yemen","r":[[[53.09,16.65],[52.58,16.47],[52.33,16.29],[52.24,16.17],[52.17,15.96],[52.22,15.66],[51.75,15.44],[51.6,15.34],[51.32,15.23],[50.53,15.04],[50.17,14.85],[49.91,14.83],[49.35,14.64],[49.05,14.46],[48.93,14.27],[48.67,14.05],[48.28,14.0],[47.99,14.05],[47.63,13.86],[47.41,13.66],[46.98,13.55],[46.79,13.47],[46.5,13.42],[45.92,13.39],[45.66,13.34],[45.39,13.07],[45.16,13.0],[45.04,12.82],[44.76,12.76],[44.62,12.82],[44.36,12.67],[44.01,12.61],[43.63,12.74],[43.49,12.7],[43.48,12.84],[43.23,13.27],[43.28,13.69],[43.23,13.86],[43.09,14.01],[43.09,14.2],[43.01,14.48],[43.02,14.55],[42.92,14.82],[42.94,14.94],[42.86,15.13],[42.66,15.23],[42.7,15.33],[42.79,15.27],[42.8,15.33],[42.72,15.65],[42.84,16.03],[42.8,16.37],[43.03,16.55],[43.1,16.66],[43.16,16.69],[43.18,16.81],[43.12,16.94],[43.16,17.2],[43.24,17.27],[43.19,17.36],[43.35,17.49],[43.42,17.52],[43.54,17.5],[43.71,17.37],[43.92,17.32],[44.16,17.4],[45.15,17.43],[45.41,17.32],[45.53,17.3],[46.31,17.23],[46.73,17.27],[46.98,16.95],[47.14,16.95],[47.44,17.11],[47.58,17.45],[48.17,18.16],[49.04,18.58],[49.19,18.62],[51.98,19.0],[52.73,17.3],[52.8,17.27],[53.09,16.65]],[[42.59,15.3],[42.56,15.28],[42.55,15.32],[42.6,15.43],[42.62,15.37],[42.59,15.3]],[[42.76,13.7],[42.69,13.67],[42.73,13.75],[42.79,13.77],[42.76,13.7]],[[42.79,13.97],[42.76,13.96],[42.69,14.01],[42.76,14.07],[42.8,14.01],[42.79,13.97]]]},{"n":"Uganda","r":[[[33.9,-1.0],[30.81,-0.99],[30.6,-1.07],[30.36,-1.07],[30.1,-1.37],[29.93,-1.47],[29.88,-1.45],[29.82,-1.34],[29.58,-1.39],[29.56,-0.98],[29.65,-0.54],[29.63,-0.44],[29.72,0.1],[29.78,0.17],[29.93,0.5],[29.94,0.82],[30.18,0.97],[30.24,1.1],[30.32,1.19],[30.48,1.24],[30.94,1.68],[31.25,2.04],[31.27,2.15],[31.18,2.27],[31.08,2.29],[30.96,2.4],[30.83,2.4],[30.73,2.46],[30.77,2.68],[30.85,2.85],[30.84,2.93],[30.75,3.04],[30.83,3.28],[30.91,3.41],[30.89,3.46],[30.84,3.49],[30.93,3.63],[31.05,3.73],[31.15,3.79],[31.22,3.79],[31.55,3.68],[31.8,3.8],[31.94,3.61],[32.14,3.52],[32.2,3.61],[32.34,3.71],[32.84,3.8],[33.0,3.88],[33.15,3.77],[33.49,3.75],[33.98,4.22],[34.13,3.89],[34.19,3.87],[34.16,3.81],[34.44,3.65],[34.4,3.41],[34.45,3.16],[34.52,3.12],[34.59,2.92],[34.74,2.82],[34.81,2.62],[34.87,2.59],[34.91,2.48],[34.88,2.42],[34.96,2.06],[34.98,1.72],[34.94,1.6],[34.78,1.38],[34.8,1.25],[34.6,1.16],[34.48,1.04],[34.41,0.87],[34.27,0.69],[34.16,0.6],[34.04,0.29],[33.94,0.17],[33.9,-1.0]]]},{"n":"Turkey","r":[[[41.51,41.52],[41.82,41.43],[41.93,41.5],[42.21,41.49],[42.47,41.44],[42.61,41.58],[42.79,41.56],[42.82,41.49],[42.91,41.47],[43.17,41.29],[43.14,41.27],[43.2,41.2],[43.43,41.16],[43.45,41.06],[43.63,40.93],[43.72,40.72],[43.67,40.57],[43.57,40.48],[43.71,40.17],[43.67,40.13],[43.94,40.02],[44.29,40.04],[44.4,40.0],[44.73,39.75],[44.82,39.65],[44.59,39.77],[44.46,39.67],[44.39,39.42],[44.02,39.38],[44.08,39.22],[44.18,39.15],[44.15,38.99],[44.17,38.93],[44.27,38.84],[44.26,38.7],[44.3,38.56],[44.3,38.39],[44.45,38.33],[44.38,38.26],[44.21,37.91],[44.22,37.88],[44.34,37.87],[44.56,37.74],[44.59,37.71],[44.55,37.66],[44.57,37.44],[44.72,37.36],[44.8,37.27],[44.76,37.22],[44.77,37.14],[44.61,37.18],[44.28,36.98],[44.25,36.98],[44.2,37.05],[44.19,37.25],[44.11,37.3],[44.01,37.31],[43.84,37.22],[43.68,37.23],[43.09,37.37],[42.94,37.33],[42.77,37.37],[42.46,37.13],[42.36,37.11],[42.31,37.23],[42.2,37.3],[42.06,37.21],[41.52,37.09],[41.27,37.07],[40.96,37.11],[40.71,37.1],[40.02,36.83],[39.36,36.68],[38.77,36.69],[38.44,36.86],[38.19,36.9],[37.44,36.64],[37.07,36.65],[36.94,36.76],[36.66,36.8],[36.6,36.7],[36.54,36.46],[36.64,36.23],[36.48,36.22],[36.38,36.17],[36.35,36.0],[36.2,35.94],[36.15,35.83],[36.13,35.83],[35.89,35.92],[35.96,36.0],[35.81,36.31],[35.88,36.41],[36.19,36.66],[36.18,36.81],[36.05,36.91],[35.66,36.72],[35.63,36.65],[35.54,36.6],[35.39,36.58],[34.7,36.82],[34.3,36.6],[33.95,36.3],[33.7,36.18],[32.93,36.1],[32.8,36.04],[32.53,36.1],[32.38,36.18],[32.02,36.53],[31.35,36.8],[30.64,36.87],[30.58,36.8],[30.56,36.53],[30.45,36.27],[30.39,36.24],[30.23,36.31],[29.69,36.16],[29.22,36.32],[29.14,36.4],[29.04,36.69],[28.97,36.72],[28.9,36.67],[28.82,36.67],[28.48,36.8],[28.3,36.81],[28.2,36.69],[28.02,36.63],[28.01,36.67],[28.08,36.75],[27.8,36.74],[27.66,36.67],[27.45,36.71],[27.47,36.75],[27.63,36.79],[28.0,36.83],[28.24,37.03],[27.35,37.02],[27.26,36.98],[27.25,37.08],[27.3,37.13],[27.54,37.16],[27.52,37.25],[27.38,37.34],[27.22,37.39],[27.15,37.6],[27.07,37.66],[27.08,37.69],[27.22,37.73],[27.25,37.88],[27.23,37.98],[26.94,38.06],[26.88,38.05],[26.81,38.14],[26.68,38.2],[26.58,38.15],[26.29,38.28],[26.34,38.37],[26.42,38.37],[26.43,38.44],[26.37,38.56],[26.38,38.62],[26.44,38.64],[26.51,38.63],[26.59,38.56],[26.59,38.42],[26.67,38.34],[26.73,38.42],[26.86,38.37],[27.1,38.42],[27.14,38.45],[26.97,38.45],[26.91,38.48],[26.76,38.71],[26.91,38.78],[27.01,38.89],[26.82,38.96],[26.85,39.12],[26.68,39.29],[26.91,39.52],[26.9,39.55],[26.83,39.56],[26.11,39.47],[26.1,39.57],[26.16,39.66],[26.15,39.87],[26.18,39.99],[26.31,40.02],[26.48,40.2],[26.74,40.4],[27.01,40.4],[27.12,40.45],[27.29,40.46],[27.33,40.38],[27.48,40.32],[27.73,40.33],[27.85,40.38],[27.73,40.48],[27.77,40.51],[27.88,40.51],[27.99,40.49],[27.93,40.38],[27.96,40.37],[28.29,40.4],[28.63,40.38],[29.01,40.39],[29.05,40.42],[28.79,40.53],[28.96,40.63],[29.84,40.74],[29.85,40.76],[29.36,40.81],[29.11,40.94],[29.05,41.01],[29.09,41.18],[29.15,41.22],[29.32,41.23],[29.92,41.15],[30.34,41.2],[30.81,41.09],[31.25,41.11],[31.35,41.16],[31.46,41.32],[32.09,41.59],[32.31,41.73],[33.28,42.01],[34.75,41.96],[35.01,42.06],[35.16,42.03],[35.11,41.96],[35.12,41.89],[35.21,41.79],[35.3,41.73],[35.56,41.63],[35.92,41.71],[36.05,41.68],[36.18,41.43],[36.28,41.34],[36.41,41.27],[36.51,41.26],[36.65,41.35],[36.78,41.36],[36.99,41.27],[37.07,41.18],[37.77,41.08],[37.91,41.0],[38.38,40.92],[39.43,41.11],[39.81,40.98],[40.13,40.94],[40.27,40.96],[40.69,41.11],[40.82,41.19],[41.08,41.26],[41.41,41.42],[41.51,41.52]]]},{"n":"Syria","r":[[[35.89,35.92],[36.15,35.83],[36.2,35.94],[36.35,36.0],[36.38,36.17],[36.48,36.22],[36.64,36.23],[36.54,36.46],[36.6,36.7],[36.66,36.8],[36.94,36.76],[37.07,36.65],[37.44,36.64],[38.19,36.9],[38.44,36.86],[38.77,36.69],[39.36,36.68],[40.02,36.83],[40.71,37.1],[40.96,37.11],[41.27,37.07],[41.52,37.09],[42.06,37.21],[42.2,37.3],[42.31,37.23],[42.36,37.11],[42.35,37.06],[41.79,36.6],[41.42,36.52],[41.3,36.38],[41.25,36.07],[41.35,35.81],[41.35,35.64],[41.25,35.43],[41.22,35.29],[41.2,34.77],[40.99,34.43],[40.94,34.39],[40.69,34.33],[38.77,33.37],[36.82,32.32],[36.37,32.39],[36.22,32.49],[36.06,32.53],[35.9,32.71],[35.79,32.73],[35.89,32.94],[35.78,33.29],[35.84,33.42],[36.03,33.59],[35.94,33.67],[35.97,33.73],[36.09,33.83],[36.37,33.84],[36.28,33.92],[36.35,34.01],[36.46,34.06],[36.59,34.22],[36.5,34.43],[36.33,34.5],[36.43,34.61],[36.38,34.66],[36.3,34.68],[36.26,34.63],[35.98,34.63],[35.89,34.95],[35.94,35.22],[35.9,35.42],[35.76,35.57],[35.84,35.85],[35.89,35.92]]]},{"n":"South Sudan","r":[[[33.98,4.22],[33.49,3.75],[33.15,3.77],[33.0,3.88],[32.84,3.8],[32.34,3.71],[32.2,3.61],[32.14,3.52],[31.94,3.61],[31.8,3.8],[31.55,3.68],[31.15,3.79],[30.93,3.63],[30.84,3.49],[30.76,3.62],[30.7,3.64],[30.59,3.62],[30.51,3.84],[30.2,3.98],[29.87,4.33],[29.68,4.59],[29.55,4.64],[29.47,4.61],[29.39,4.5],[29.23,4.39],[29.15,4.39],[28.94,4.49],[28.73,4.5],[28.43,4.32],[28.19,4.35],[27.98,4.53],[27.79,4.64],[27.66,4.85],[27.49,4.97],[27.26,5.29],[27.23,5.56],[27.14,5.72],[26.73,6.0],[26.59,6.02],[26.51,6.07],[26.31,6.46],[26.36,6.63],[26.17,6.78],[26.04,6.96],[25.89,7.07],[25.38,7.33],[25.28,7.43],[25.18,7.56],[25.24,7.65],[25.25,7.72],[25.2,7.81],[24.85,8.14],[24.74,8.19],[24.29,8.29],[24.21,8.37],[24.18,8.46],[24.22,8.61],[24.15,8.67],[24.16,8.7],[24.21,8.77],[24.3,8.81],[24.53,8.89],[24.55,9.01],[24.65,9.18],[24.67,9.39],[24.78,9.53],[24.79,9.78],[25.0,10.05],[25.02,10.24],[25.07,10.29],[25.8,10.42],[25.86,10.41],[25.92,10.17],[26.17,9.97],[26.55,9.53],[26.66,9.48],[27.07,9.61],[27.88,9.6],[28.05,9.33],[28.84,9.33],[28.84,9.46],[28.98,9.59],[29.24,9.72],[29.47,9.77],[29.6,9.92],[29.61,10.06],[30.0,10.28],[30.48,9.98],[30.75,9.73],[31.15,9.77],[31.23,9.8],[31.66,10.22],[31.85,10.48],[31.93,10.66],[32.42,11.09],[32.34,11.31],[32.34,11.71],[32.07,12.01],[32.74,12.01],[32.72,12.22],[33.2,12.22],[33.13,11.94],[33.12,11.69],[33.07,11.61],[33.17,10.85],[33.13,10.75],[33.37,10.65],[33.91,10.18],[33.96,10.05],[33.96,9.86],[33.9,9.72],[33.87,9.51],[33.89,9.46],[34.08,9.46],[34.1,8.68],[34.07,8.54],[33.95,8.44],[33.28,8.44],[33.23,8.4],[33.0,7.9],[33.08,7.82],[33.23,7.76],[33.67,7.67],[33.9,7.51],[34.02,7.37],[34.06,7.23],[34.28,7.0],[34.48,6.9],[34.56,6.78],[34.71,6.66],[34.96,6.04],[34.98,5.86],[35.08,5.67],[35.27,5.49],[33.98,4.22]]]},{"n":"Sudan","r":[[[34.08,9.46],[33.89,9.46],[33.87,9.51],[33.9,9.72],[33.96,9.86],[33.96,10.05],[33.91,10.18],[33.37,10.65],[33.13,10.75],[33.17,10.85],[33.07,11.61],[33.12,11.69],[33.13,11.94],[33.2,12.22],[32.72,12.22],[32.74,12.01],[32.07,12.01],[32.34,11.71],[32.34,11.31],[32.42,11.09],[31.93,10.66],[31.85,10.48],[31.66,10.22],[31.23,9.8],[31.15,9.77],[30.75,9.73],[30.48,9.98],[30.0,10.28],[29.61,10.06],[29.6,9.92],[29.47,9.77],[29.24,9.72],[28.98,9.59],[28.84,9.46],[28.84,9.33],[28.05,9.33],[27.88,9.6],[27.07,9.61],[26.66,9.48],[26.55,9.53],[26.17,9.97],[25.92,10.17],[25.86,10.41],[25.8,10.42],[25.07,10.29],[25.02,10.24],[25.0,10.05],[24.79,9.78],[24.78,9.53],[24.67,9.39],[24.65,9.18],[24.55,9.01],[24.53,8.89],[24.21,8.77],[24.15,8.67],[23.68,8.73],[23.54,8.82],[23.55,8.94],[23.49,8.99],[23.47,9.12],[23.6,9.26],[23.62,9.34],[23.65,9.82],[23.31,10.39],[22.96,10.75],[22.86,10.92],[22.94,11.19],[22.92,11.35],[22.85,11.4],[22.78,11.41],[22.59,11.58],[22.56,11.67],[22.58,11.99],[22.56,12.03],[22.47,12.07],[22.39,12.46],[22.41,12.55],[22.35,12.66],[22.23,12.71],[21.93,12.68],[21.88,12.7],[21.82,12.79],[21.91,13.0],[21.99,13.11],[22.16,13.21],[22.23,13.33],[22.22,13.47],[22.11,13.73],[22.11,13.8],[22.17,13.91],[22.54,14.16],[22.45,14.28],[22.38,14.55],[22.47,14.63],[22.67,14.72],[22.68,14.85],[22.76,15.0],[22.93,15.16],[22.97,15.31],[22.93,15.53],[23.11,15.7],[23.6,15.75],[23.97,15.72],[23.98,20.0],[24.98,20.0],[24.98,22.0],[31.21,22.0],[31.26,22.0],[31.36,22.19],[31.4,22.2],[31.46,22.19],[31.49,22.15],[31.43,22.0],[36.87,22.0],[36.93,21.59],[37.08,21.33],[37.26,21.11],[37.26,21.04],[37.15,21.1],[37.14,20.98],[37.23,20.56],[37.19,20.39],[37.19,20.12],[37.26,19.79],[37.25,19.58],[37.36,19.09],[37.47,18.82],[37.6,18.72],[37.73,18.69],[37.92,18.56],[38.2,18.25],[38.28,18.29],[38.33,18.22],[38.57,18.07],[38.61,18.0],[38.42,17.82],[38.37,17.72],[38.25,17.59],[37.8,17.47],[37.55,17.32],[37.41,17.06],[37.01,17.06],[36.98,16.8],[36.89,16.62],[36.91,16.3],[36.81,15.99],[36.68,15.73],[36.52,15.25],[36.43,15.13],[36.52,14.26],[36.44,13.99],[36.45,13.84],[36.39,13.63],[36.21,13.27],[36.16,13.09],[36.12,12.76],[36.11,12.73],[35.82,12.69],[35.67,12.62],[35.25,11.96],[35.11,11.82],[34.96,11.28],[34.93,10.87],[34.77,10.75],[34.57,10.88],[34.43,10.79],[34.34,10.66],[34.28,10.53],[34.31,10.19],[34.16,9.85],[34.08,9.46]]]},{"n":"Somalia","r":[[[41.53,-1.7],[41.52,-1.57],[40.98,-0.87],[40.98,2.84],[41.34,3.2],[41.91,4.03],[42.02,4.14],[42.23,4.2],[42.79,4.29],[42.9,4.36],[43.02,4.56],[43.13,4.64],[43.58,4.86],[43.99,4.95],[44.94,4.91],[46.42,6.5],[47.98,8.0],[48.94,9.45],[48.94,11.26],[49.39,11.34],[49.64,11.45],[50.11,11.53],[50.47,11.73],[50.64,11.94],[50.79,11.98],[51.26,11.83],[51.22,11.66],[51.08,11.34],[51.14,10.66],[51.09,10.49],[51.03,10.45],[51.19,10.48],[51.19,10.55],[51.37,10.47],[51.38,10.39],[51.21,10.43],[50.93,10.34],[50.83,9.71],[50.83,9.43],[50.69,9.24],[50.64,9.11],[50.43,8.85],[50.29,8.51],[50.1,8.2],[49.85,7.96],[49.67,7.47],[49.23,6.78],[49.09,6.41],[49.05,6.17],[48.65,5.49],[48.23,4.95],[47.98,4.5],[46.88,3.29],[46.05,2.48],[45.83,2.31],[44.92,1.81],[44.33,1.39],[43.47,0.62],[41.98,-0.97],[41.73,-1.43],[41.53,-1.7]]]},{"n":"Somaliland","r":[[[48.94,11.26],[48.94,9.45],[47.98,8.0],[46.98,8.0],[44.02,8.99],[43.62,9.34],[43.48,9.38],[43.39,9.48],[43.18,9.88],[43.07,9.93],[42.84,10.2],[42.66,10.6],[43.25,11.5],[43.44,11.35],[43.63,11.04],[43.85,10.78],[44.16,10.55],[44.39,10.43],[44.94,10.44],[45.34,10.65],[45.82,10.84],[46.46,10.73],[46.56,10.75],[46.97,10.93],[47.23,11.1],[47.41,11.17],[47.71,11.11],[48.02,11.14],[48.57,11.32],[48.94,11.26]]]},{"n":"Saudi Arabia","r":[[[36.9,25.38],[36.72,25.53],[36.53,25.6],[36.5,25.64],[36.53,25.69],[36.59,25.62],[36.75,25.56],[36.95,25.41],[36.9,25.38]],[[41.99,16.72],[42.06,16.71],[42.03,16.76],[42.06,16.8],[42.17,16.71],[42.16,16.57],[42.07,16.67],[41.96,16.65],[41.9,16.68],[41.78,16.85],[41.86,16.89],[41.88,16.95],[41.86,17.0],[41.92,16.99],[41.95,16.94],[41.95,16.75],[41.99,16.72]],[[51.98,19.0],[49.04,18.58],[48.17,18.16],[47.58,17.45],[47.44,17.11],[47.14,16.95],[46.98,16.95],[46.73,17.27],[46.31,17.23],[45.53,17.3],[45.41,17.32],[45.15,17.43],[44.16,17.4],[43.92,17.32],[43.71,17.37],[43.6,17.47],[43.42,17.52],[43.19,17.36],[43.24,17.27],[43.16,17.2],[43.12,16.94],[43.18,16.81],[43.16,16.69],[43.1,16.66],[43.03,16.55],[42.8,16.37],[42.7,16.74],[42.55,16.87],[42.54,16.96],[42.38,17.12],[42.29,17.43],[42.05,17.67],[41.75,17.89],[41.51,18.26],[41.43,18.45],[41.23,18.68],[41.12,19.08],[40.91,19.49],[40.79,19.65],[40.76,19.75],[40.62,19.82],[40.48,19.99],[40.08,20.27],[39.88,20.29],[39.73,20.39],[39.61,20.52],[39.49,20.74],[39.28,20.97],[39.09,21.31],[39.15,21.43],[39.15,21.52],[38.99,21.88],[39.03,22.2],[39.1,22.39],[39.06,22.59],[39.0,22.7],[39.01,22.77],[38.88,22.88],[38.94,22.88],[38.8,23.05],[38.71,23.31],[38.46,23.71],[38.29,23.91],[37.92,24.18],[37.82,24.19],[37.71,24.27],[37.54,24.29],[37.18,24.82],[37.27,24.96],[37.15,25.29],[36.92,25.64],[36.76,25.75],[36.67,26.04],[36.52,26.11],[36.25,26.59],[35.85,27.07],[35.76,27.26],[35.58,27.43],[35.42,27.73],[35.18,28.04],[35.08,28.09],[34.72,28.13],[34.62,28.07],[34.62,28.15],[34.78,28.51],[34.8,28.72],[34.95,29.35],[36.07,29.2],[36.48,29.5],[36.7,29.83],[36.76,29.87],[37.47,30.0],[37.65,30.33],[37.98,30.5],[36.96,31.49],[38.96,32.0],[39.15,32.12],[40.37,31.94],[42.07,31.08],[44.69,29.2],[46.36,29.06],[46.53,29.1],[47.43,28.99],[47.52,28.84],[47.58,28.63],[47.67,28.53],[48.44,28.54],[48.63,28.13],[48.81,27.9],[48.83,27.8],[48.8,27.72],[48.91,27.63],[49.24,27.49],[49.17,27.44],[49.41,27.18],[49.54,27.15],[49.72,26.96],[49.99,26.83],[50.15,26.66],[50.03,26.7],[50.01,26.68],[50.03,26.53],[50.19,26.41],[50.21,26.31],[50.16,26.1],[50.03,26.11],[50.08,25.96],[50.24,25.62],[50.45,25.43],[50.56,25.09],[50.8,24.79],[50.86,24.68],[50.97,24.57],[51.09,24.57],[51.27,24.61],[51.34,24.56],[51.41,24.57],[51.42,24.53],[51.31,24.34],[51.57,24.29],[51.59,24.08],[52.55,22.93],[55.1,22.62],[55.19,22.7],[55.64,22.0],[54.98,20.0],[51.98,19.0]],[[36.6,25.71],[36.54,25.73],[36.55,25.81],[36.58,25.86],[36.6,25.71]]]},{"n":"Libya","r":[[[9.52,30.23],[9.89,30.39],[10.22,30.78],[10.26,30.94],[10.12,31.46],[10.28,31.68],[10.48,31.74],[10.61,31.93],[10.83,32.08],[11.51,32.41],[11.53,32.52],[11.45,32.64],[11.51,33.18],[11.81,33.09],[12.28,32.86],[12.75,32.8],[13.28,32.91],[13.54,32.82],[13.84,32.79],[14.16,32.71],[14.51,32.51],[15.18,32.39],[15.27,32.31],[15.36,32.16],[15.36,31.97],[15.5,31.66],[15.71,31.43],[16.12,31.26],[16.78,31.21],[17.35,31.08],[17.83,30.93],[17.95,30.85],[18.19,30.78],[18.67,30.42],[18.94,30.29],[19.12,30.27],[19.29,30.29],[19.71,30.49],[20.01,30.8],[20.11,30.96],[20.15,31.08],[20.14,31.2],[19.96,31.56],[19.93,31.82],[20.03,32.11],[20.37,32.43],[20.62,32.58],[21.06,32.78],[21.43,32.8],[21.64,32.94],[21.84,32.91],[22.19,32.92],[23.09,32.62],[23.13,32.45],[23.11,32.33],[23.29,32.21],[23.8,32.16],[24.13,32.01],[24.68,32.02],[24.95,31.95],[25.02,31.88],[25.15,31.66],[24.85,31.34],[24.88,31.06],[24.97,30.78],[24.88,30.46],[24.7,30.2],[24.98,29.18],[24.98,20.0],[23.98,20.0],[23.98,19.5],[15.98,23.45],[14.22,22.62],[13.6,23.12],[13.48,23.18],[11.97,23.52],[11.51,24.31],[10.69,24.55],[10.44,24.48],[10.33,24.53],[10.12,24.79],[10.03,25.05],[10.0,25.33],[9.45,26.07],[9.42,26.15],[9.49,26.33],[9.86,26.55],[9.89,26.85],[9.84,26.92],[9.79,27.05],[9.75,27.33],[9.92,27.79],[9.86,28.04],[9.82,28.56],[9.84,28.97],[9.82,29.11],[9.64,29.64],[9.31,30.11],[9.52,30.23]]]},{"n":"Lebanon","r":[[[35.98,34.63],[36.26,34.63],[36.3,34.68],[36.38,34.66],[36.43,34.61],[36.33,34.5],[36.5,34.43],[36.59,34.22],[36.46,34.06],[36.35,34.01],[36.28,33.92],[36.37,33.84],[36.09,33.83],[36.02,33.78],[35.94,33.67],[36.03,33.6],[36.02,33.56],[35.6,33.24],[35.58,33.27],[35.53,33.25],[35.49,33.12],[35.41,33.08],[35.11,33.08],[35.61,34.03],[35.65,34.25],[35.8,34.44],[35.98,34.55],[35.98,34.63]]]},{"n":"Kenya","r":[[[33.9,-1.0],[33.94,0.17],[34.04,0.29],[34.16,0.6],[34.27,0.69],[34.41,0.87],[34.48,1.04],[34.6,1.16],[34.8,1.25],[34.78,1.38],[34.97,1.64],[34.98,1.77],[34.96,2.06],[34.88,2.42],[34.91,2.48],[34.87,2.59],[34.81,2.62],[34.74,2.82],[34.59,2.92],[34.52,3.12],[34.45,3.16],[34.4,3.41],[34.44,3.65],[34.16,3.81],[34.19,3.87],[34.13,3.89],[33.98,4.22],[35.27,5.49],[35.27,5.41],[35.33,5.37],[35.47,5.42],[35.74,5.34],[35.79,5.28],[35.8,5.16],[35.76,4.95],[35.76,4.81],[36.02,4.47],[36.91,4.41],[38.09,3.65],[38.61,3.6],[39.23,3.48],[39.49,3.46],[39.66,3.58],[39.84,3.85],[40.77,4.27],[41.14,3.96],[41.32,3.94],[41.88,3.98],[41.34,3.2],[40.96,2.81],[40.98,-0.87],[41.52,-1.57],[41.53,-1.7],[41.39,-1.87],[41.27,-1.95],[41.11,-1.98],[41.0,-1.95],[40.95,-2.06],[40.89,-2.02],[40.92,-2.19],[40.9,-2.27],[40.82,-2.34],[40.81,-2.39],[40.64,-2.54],[40.4,-2.56],[40.22,-2.69],[40.18,-2.82],[40.2,-3.02],[40.12,-3.25],[39.99,-3.35],[39.86,-3.58],[39.82,-3.79],[39.73,-3.99],[39.49,-4.48],[39.38,-4.62],[39.29,-4.61],[39.22,-4.69],[39.19,-4.68],[37.8,-3.67],[37.71,-3.54],[37.61,-3.5],[37.69,-3.25],[37.64,-3.04],[34.05,-1.04],[33.9,-1.0]]]},{"n":"Jordan","r":[[[35.79,32.73],[35.9,32.71],[36.06,32.53],[36.22,32.49],[36.37,32.39],[36.82,32.32],[38.77,33.37],[39.06,32.49],[38.98,32.47],[39.04,32.31],[39.25,32.35],[39.29,32.24],[38.96,32.0],[36.96,31.49],[37.98,30.5],[37.65,30.33],[37.47,30.0],[36.76,29.87],[36.7,29.83],[36.48,29.5],[36.07,29.2],[36.02,29.19],[34.95,29.35],[35.07,29.98],[35.14,30.14],[35.14,30.42],[35.44,31.13],[35.4,31.23],[35.47,31.56],[35.56,31.77],[35.53,31.98],[35.57,32.24],[35.55,32.4],[35.57,32.64],[35.61,32.68],[35.79,32.73]]]},{"n":"Israel","r":[[[35.84,33.42],[35.78,33.29],[35.89,32.94],[35.79,32.73],[35.61,32.68],[35.57,32.64],[35.55,32.4],[35.48,32.4],[35.36,32.51],[35.19,32.53],[35.06,32.46],[34.96,32.16],[34.99,31.91],[34.96,31.82],[35.13,31.82],[35.2,31.75],[34.95,31.6],[34.88,31.37],[35.1,31.37],[35.45,31.48],[35.4,31.23],[35.44,31.13],[35.17,30.52],[35.14,30.42],[35.14,30.14],[35.07,29.98],[34.97,29.55],[34.9,29.48],[34.66,30.19],[34.53,30.45],[34.24,31.21],[34.35,31.29],[34.35,31.36],[34.53,31.53],[34.48,31.59],[34.68,31.9],[35.11,33.08],[35.41,33.08],[35.49,33.12],[35.53,33.25],[35.58,33.27],[35.6,33.24],[35.84,33.42]]]},{"n":"Palestine","r":[[[34.48,31.59],[34.53,31.53],[34.35,31.36],[34.35,31.29],[34.24,31.21],[34.2,31.32],[34.48,31.59]],[[35.55,32.4],[35.57,32.24],[35.53,31.98],[35.56,31.77],[35.5,31.67],[35.45,31.48],[35.1,31.37],[34.88,31.37],[34.95,31.6],[35.2,31.75],[35.13,31.82],[34.95,31.84],[34.99,31.91],[34.96,32.16],[35.06,32.46],[35.19,32.53],[35.36,32.51],[35.48,32.4],[35.55,32.4]]]},{"n":"Iraq","r":[[[42.36,37.11],[42.46,37.13],[42.77,37.37],[42.94,37.33],[43.09,37.37],[43.68,37.23],[43.84,37.22],[44.01,37.31],[44.11,37.3],[44.19,37.25],[44.2,37.05],[44.25,36.98],[44.28,36.98],[44.61,37.18],[44.73,37.16],[44.8,37.06],[44.88,36.8],[45.02,36.7],[45.05,36.47],[45.11,36.41],[45.21,36.4],[45.24,36.36],[45.36,36.02],[45.56,35.98],[45.78,35.82],[46.17,35.82],[46.27,35.77],[46.26,35.74],[46.04,35.67],[45.99,35.61],[45.98,35.48],[46.11,35.32],[46.16,35.2],[46.13,35.13],[45.92,35.03],[45.68,34.8],[45.64,34.57],[45.5,34.58],[45.44,34.41],[45.54,34.22],[45.53,34.15],[45.4,33.97],[45.47,33.92],[45.74,33.6],[45.88,33.61],[45.87,33.49],[45.98,33.47],[46.02,33.42],[46.15,33.23],[46.08,33.09],[46.11,32.96],[46.38,32.93],[46.57,32.83],[47.12,32.47],[47.28,32.47],[47.37,32.42],[47.51,32.15],[47.83,31.79],[47.68,31.4],[47.68,31.0],[48.01,30.99],[48.02,30.47],[48.15,30.42],[48.23,30.32],[48.33,30.29],[48.4,30.19],[48.44,30.04],[48.55,29.96],[48.45,29.94],[48.35,29.96],[48.14,30.04],[47.98,30.01],[47.98,29.98],[47.67,30.1],[47.33,30.08],[47.22,30.04],[47.11,29.96],[46.91,29.54],[46.77,29.35],[46.53,29.1],[46.36,29.06],[44.72,29.19],[42.86,30.5],[42.07,31.08],[40.37,31.94],[39.15,32.12],[39.29,32.24],[39.25,32.35],[39.04,32.31],[38.98,32.47],[39.06,32.49],[38.77,33.37],[40.69,34.33],[40.94,34.39],[40.99,34.43],[41.2,34.77],[41.22,35.29],[41.25,35.43],[41.35,35.64],[41.35,35.81],[41.25,36.07],[41.3,36.38],[41.42,36.52],[41.79,36.6],[42.35,37.06],[42.36,37.11]]]},{"n":"Iran","r":[[[53.91,37.34],[54.19,37.33],[54.7,37.47],[54.74,37.5],[54.9,37.78],[55.08,37.9],[55.38,38.05],[55.58,38.1],[56.27,38.08],[56.32,38.19],[56.44,38.25],[57.19,38.22],[57.31,38.13],[57.35,37.97],[57.98,37.83],[58.32,37.65],[58.44,37.64],[58.55,37.69],[58.65,37.65],[58.81,37.68],[59.3,37.51],[59.37,37.33],[59.45,37.25],[59.56,37.18],[59.95,37.04],[60.06,36.96],[60.34,36.64],[61.12,36.64],[61.17,36.57],[61.16,36.43],[61.21,36.1],[61.15,35.98],[61.25,35.87],[61.24,35.66],[61.28,35.51],[61.19,35.31],[61.1,35.27],[61.15,35.09],[61.07,34.92],[61.08,34.86],[60.96,34.71],[60.95,34.65],[60.73,34.52],[60.89,34.32],[60.64,34.31],[60.49,34.09],[60.53,33.84],[60.49,33.71],[60.51,33.64],[60.57,33.59],[60.91,33.54],[60.92,33.51],[60.56,33.14],[60.58,32.99],[60.83,32.25],[60.79,31.88],[60.82,31.5],[61.66,31.38],[61.76,31.29],[61.81,31.07],[61.81,30.91],[61.78,30.83],[60.84,29.86],[61.32,29.37],[61.34,29.27],[61.62,28.79],[61.89,28.55],[62.35,28.41],[62.56,28.23],[62.76,28.24],[62.74,28.0],[62.81,27.5],[62.75,27.27],[62.91,27.22],[63.17,27.25],[63.26,27.21],[63.3,27.12],[63.24,27.08],[63.25,26.88],[63.19,26.84],[63.16,26.65],[62.79,26.64],[62.44,26.56],[62.31,26.49],[62.24,26.36],[62.13,26.37],[62.09,26.32],[61.84,26.23],[61.75,25.84],[61.66,25.75],[61.59,25.2],[61.53,25.2],[61.41,25.1],[60.66,25.28],[60.59,25.41],[60.51,25.44],[60.4,25.31],[60.02,25.38],[59.9,25.36],[59.82,25.4],[59.62,25.4],[59.46,25.48],[59.05,25.42],[58.8,25.55],[58.53,25.59],[58.2,25.59],[57.94,25.69],[57.8,25.65],[57.73,25.73],[57.34,25.79],[57.21,26.04],[57.2,26.16],[57.1,26.37],[57.04,26.8],[56.91,27.0],[56.73,27.13],[56.36,27.2],[56.12,27.14],[55.94,27.04],[55.65,26.98],[55.52,26.83],[55.42,26.77],[55.29,26.79],[54.9,26.56],[54.76,26.5],[54.65,26.51],[54.25,26.7],[54.07,26.73],[53.71,26.73],[53.51,26.85],[53.45,26.94],[52.98,27.14],[52.69,27.32],[52.6,27.49],[52.48,27.62],[52.19,27.72],[52.03,27.82],[51.59,27.86],[51.28,28.13],[51.28,28.22],[51.09,28.51],[51.06,28.73],[51.02,28.78],[50.87,28.87],[50.84,28.93],[50.88,29.06],[50.67,29.15],[50.65,29.21],[50.65,29.42],[50.17,29.92],[50.07,30.2],[49.98,30.21],[49.55,30.03],[49.43,30.13],[49.03,30.33],[49.0,30.37],[49.05,30.4],[49.19,30.38],[49.25,30.41],[49.23,30.47],[49.13,30.51],[49.0,30.51],[49.04,30.45],[48.92,30.4],[48.89,30.33],[48.92,30.12],[48.87,30.06],[48.83,30.04],[48.67,30.03],[48.55,29.96],[48.44,30.04],[48.4,30.19],[48.33,30.29],[48.23,30.32],[48.15,30.42],[48.02,30.47],[48.01,30.99],[47.68,31.0],[47.68,31.4],[47.83,31.79],[47.51,32.15],[47.37,32.42],[47.28,32.47],[47.12,32.47],[46.57,32.83],[46.38,32.93],[46.11,32.96],[46.08,33.09],[46.15,33.23],[46.02,33.42],[45.98,33.47],[45.87,33.49],[45.88,33.61],[45.74,33.6],[45.47,33.92],[45.4,33.97],[45.53,34.15],[45.54,34.22],[45.44,34.41],[45.5,34.58],[45.64,34.57],[45.68,34.8],[45.92,35.03],[46.13,35.13],[46.16,35.2],[46.11,35.32],[45.98,35.48],[45.99,35.61],[46.04,35.67],[46.26,35.74],[46.27,35.77],[46.17,35.82],[45.78,35.82],[45.56,35.98],[45.36,36.02],[45.24,36.36],[45.21,36.4],[45.08,36.43],[45.03,36.53],[45.02,36.7],[44.88,36.8],[44.77,37.13],[44.76,37.22],[44.79,37.29],[44.57,37.44],[44.55,37.66],[44.59,37.71],[44.34,37.87],[44.22,37.88],[44.21,37.91],[44.38,38.26],[44.45,38.33],[44.3,38.39],[44.3,38.56],[44.26,38.7],[44.27,38.84],[44.17,38.93],[44.15,38.99],[44.18,39.15],[44.08,39.22],[44.02,39.38],[44.39,39.42],[44.46,39.67],[44.59,39.77],[44.82,39.65],[45.14,39.25],[45.34,39.14],[45.48,39.01],[46.17,38.87],[46.32,38.91],[46.55,38.9],[46.85,39.15],[46.99,39.18],[47.34,39.42],[47.77,39.65],[48.0,39.68],[48.32,39.4],[48.14,39.31],[48.1,39.24],[48.12,39.17],[48.27,39.1],[48.29,39.02],[48.24,38.98],[48.05,38.94],[48.0,38.85],[48.2,38.72],[48.31,38.61],[48.42,38.59],[48.59,38.41],[48.87,38.44],[48.92,38.02],[49.08,37.67],[49.37,37.52],[50.13,37.41],[50.21,37.34],[50.34,37.15],[50.53,37.01],[51.12,36.74],[51.76,36.62],[52.19,36.62],[53.77,36.93],[53.91,36.93],[53.68,36.85],[53.77,36.82],[53.97,36.82],[54.02,36.85],[54.02,36.9],[53.91,37.34]]]},{"n":"Greece","r":[[[27.18,35.47],[27.14,35.41],[27.1,35.46],[27.12,35.51],[27.07,35.6],[27.16,35.73],[27.16,35.79],[27.22,35.82],[27.16,35.63],[27.23,35.48],[27.18,35.47]],[[27.84,35.93],[27.75,35.91],[27.72,35.96],[27.76,36.07],[27.72,36.17],[27.91,36.34],[28.23,36.43],[28.23,36.37],[28.14,36.21],[28.07,36.13],[28.09,36.06],[27.97,36.05],[27.84,35.93]],[[23.85,35.53],[24.01,35.53],[24.09,35.59],[24.17,35.59],[24.2,35.54],[24.11,35.5],[24.18,35.46],[24.25,35.47],[24.27,35.39],[24.35,35.36],[24.72,35.42],[25.0,35.41],[25.1,35.35],[25.48,35.31],[25.73,35.35],[25.76,35.33],[25.75,35.14],[25.79,35.12],[26.03,35.22],[26.17,35.22],[26.32,35.31],[26.24,35.05],[26.17,35.02],[25.83,35.02],[24.8,34.93],[24.75,34.95],[24.71,35.09],[24.46,35.16],[23.88,35.25],[23.64,35.23],[23.59,35.26],[23.55,35.42],[23.57,35.53],[23.61,35.57],[23.67,35.51],[23.71,35.55],[23.74,35.66],[23.79,35.56],[23.85,35.53]]]},{"n":"Ethiopia","r":[[[35.27,5.49],[35.08,5.67],[34.98,5.86],[34.96,6.04],[34.71,6.66],[34.56,6.78],[34.48,6.9],[34.28,7.0],[34.06,7.23],[34.02,7.37],[33.9,7.51],[33.67,7.67],[33.23,7.76],[33.08,7.82],[33.02,7.87],[33.01,7.95],[33.23,8.4],[33.28,8.44],[33.95,8.44],[34.09,8.58],[34.08,9.51],[34.16,9.85],[34.31,10.19],[34.28,10.53],[34.43,10.79],[34.57,10.88],[34.77,10.75],[34.93,10.87],[34.96,11.28],[35.11,11.82],[35.25,11.96],[35.67,12.62],[35.82,12.69],[36.11,12.73],[36.16,13.09],[36.21,13.27],[36.39,13.63],[36.45,13.84],[36.44,13.99],[36.52,14.26],[36.81,14.31],[37.02,14.27],[37.13,14.41],[37.26,14.45],[37.35,14.37],[37.51,14.16],[37.57,14.15],[37.88,14.85],[38.0,14.74],[38.22,14.65],[38.43,14.43],[38.81,14.48],[39.02,14.63],[39.07,14.63],[39.2,14.48],[39.27,14.47],[39.53,14.54],[39.76,14.5],[39.9,14.44],[40.14,14.46],[40.52,14.22],[40.82,14.11],[41.12,13.74],[41.36,13.5],[41.77,13.18],[41.95,12.88],[42.13,12.77],[42.38,12.47],[42.0,11.91],[41.79,11.69],[41.77,11.41],[41.8,10.98],[41.96,10.94],[42.56,11.08],[42.66,11.08],[42.78,11.01],[42.92,11.0],[42.66,10.6],[42.84,10.2],[43.07,9.93],[43.18,9.88],[43.3,9.61],[43.48,9.38],[43.62,9.34],[43.98,9.01],[46.98,8.0],[47.98,8.0],[46.42,6.5],[44.94,4.91],[43.99,4.95],[43.58,4.86],[43.13,4.64],[43.02,4.56],[42.86,4.32],[42.02,4.14],[41.88,3.98],[41.32,3.94],[41.14,3.96],[40.77,4.27],[39.84,3.85],[39.66,3.58],[39.49,3.46],[39.23,3.48],[38.61,3.6],[38.09,3.65],[36.91,4.41],[36.02,4.47],[35.76,4.81],[35.76,4.95],[35.8,5.16],[35.79,5.28],[35.74,5.34],[35.47,5.42],[35.33,5.37],[35.27,5.41],[35.27,5.49]]]},{"n":"Eritrea","r":[[[36.52,14.26],[36.43,15.13],[36.52,15.25],[36.68,15.73],[36.81,15.99],[36.91,16.3],[36.89,16.62],[36.98,16.8],[37.01,17.06],[37.41,17.06],[37.55,17.32],[37.8,17.47],[38.25,17.59],[38.37,17.72],[38.42,17.82],[38.61,18.0],[38.91,17.43],[39.03,17.09],[39.14,16.73],[39.22,16.19],[39.3,15.92],[39.42,15.79],[39.51,15.53],[39.58,15.52],[39.63,15.45],[39.72,15.21],[39.79,15.12],[39.82,15.2],[39.79,15.32],[39.81,15.41],[39.86,15.47],[40.04,15.34],[40.08,15.15],[40.2,15.01],[40.55,14.93],[40.8,14.74],[41.18,14.62],[41.66,13.98],[42.24,13.59],[42.35,13.4],[42.4,13.21],[42.52,13.22],[42.73,13.02],[42.8,12.86],[42.97,12.81],[43.0,12.9],[43.08,12.82],[43.12,12.71],[42.87,12.62],[42.77,12.42],[42.7,12.38],[42.48,12.51],[42.38,12.47],[42.13,12.77],[41.95,12.88],[41.77,13.18],[41.36,13.5],[41.12,13.74],[40.82,14.11],[40.52,14.22],[40.14,14.46],[39.9,14.44],[39.76,14.5],[39.53,14.54],[39.27,14.47],[39.2,14.48],[39.13,14.58],[39.02,14.63],[38.81,14.48],[38.43,14.43],[38.22,14.65],[38.0,14.74],[37.88,14.85],[37.57,14.15],[37.51,14.16],[37.35,14.37],[37.26,14.45],[37.13,14.41],[37.02,14.27],[36.81,14.31],[36.52,14.26]],[[40.08,16.08],[40.11,15.99],[40.0,16.04],[40.05,16.1],[40.08,16.08]],[[40.14,15.7],[40.18,15.64],[40.25,15.7],[40.41,15.63],[40.4,15.58],[39.98,15.61],[39.95,15.7],[40.02,15.66],[40.07,15.68],[40.02,15.73],[39.94,15.74],[39.95,15.79],[40.0,15.83],[39.96,15.89],[40.1,15.84],[40.13,15.79],[40.14,15.7]]]},{"n":"Egypt","r":[[[36.87,22.0],[31.43,22.0],[31.49,22.15],[31.46,22.19],[31.4,22.2],[31.36,22.19],[31.26,22.0],[31.21,22.0],[24.98,22.0],[24.98,29.18],[24.7,30.2],[24.88,30.46],[24.97,30.78],[24.88,31.06],[24.85,31.34],[25.15,31.66],[25.23,31.53],[25.38,31.51],[25.89,31.62],[27.25,31.38],[27.54,31.21],[27.83,31.2],[27.97,31.1],[28.52,31.05],[29.07,30.83],[29.43,30.93],[29.93,31.23],[30.05,31.27],[30.22,31.26],[30.39,31.46],[30.57,31.47],[30.92,31.57],[30.88,31.52],[30.56,31.42],[30.7,31.4],[31.0,31.46],[31.05,31.59],[31.08,31.6],[31.19,31.59],[31.52,31.46],[31.61,31.46],[31.89,31.54],[32.14,31.34],[32.08,31.34],[31.89,31.48],[31.88,31.41],[31.77,31.29],[32.01,31.22],[32.1,31.09],[32.21,31.12],[32.28,31.2],[32.22,31.29],[32.32,31.26],[32.6,31.07],[33.13,31.17],[33.19,31.09],[33.38,31.13],[33.67,31.13],[33.9,31.18],[34.2,31.32],[34.53,30.45],[34.66,30.19],[34.9,29.48],[34.74,29.27],[34.62,28.76],[34.45,28.36],[34.4,28.02],[34.22,27.76],[34.05,27.83],[33.76,28.05],[33.59,28.26],[33.25,28.57],[33.13,28.98],[32.87,29.29],[32.72,29.52],[32.57,29.97],[32.47,29.93],[32.49,29.85],[32.36,29.63],[32.4,29.53],[32.6,29.32],[32.64,29.18],[32.63,28.99],[32.78,28.79],[32.9,28.57],[33.2,28.21],[33.49,27.97],[33.55,27.9],[33.55,27.61],[33.7,27.34],[33.8,27.27],[33.85,27.18],[33.96,26.65],[34.05,26.55],[34.33,26.02],[34.56,25.69],[35.19,24.48],[35.48,24.16],[35.78,23.94],[35.63,23.95],[35.54,23.92],[35.5,23.78],[35.52,23.44],[35.7,22.95],[35.91,22.74],[36.23,22.63],[36.41,22.39],[36.83,22.1],[36.87,22.0]]]},{"n":"Djibouti","r":[[[43.25,11.5],[42.92,11.0],[42.78,11.01],[42.66,11.08],[42.56,11.08],[41.96,10.94],[41.8,10.98],[41.77,11.41],[41.79,11.69],[42.0,11.91],[42.38,12.47],[42.45,12.52],[42.7,12.38],[42.77,12.42],[42.87,12.62],[43.12,12.71],[43.35,12.37],[43.41,12.19],[43.38,12.09],[43.27,11.97],[43.05,11.83],[42.8,11.74],[42.64,11.56],[42.52,11.57],[42.54,11.5],[42.58,11.5],[42.91,11.59],[43.04,11.59],[43.16,11.57],[43.25,11.5]]]},{"n":"Northern Cyprus","r":[[[34.0,35.06],[33.87,35.09],[33.67,35.02],[33.53,35.04],[33.48,35.0],[33.46,35.1],[33.38,35.16],[33.19,35.17],[32.92,35.09],[32.78,35.12],[32.71,35.17],[32.88,35.18],[32.94,35.39],[33.31,35.34],[33.61,35.35],[34.06,35.47],[34.19,35.55],[34.56,35.66],[33.94,35.29],[33.91,35.2],[34.0,35.06]]]},{"n":"Cyprus","r":[[[32.71,35.17],[32.78,35.12],[32.92,35.09],[33.19,35.17],[33.38,35.16],[33.46,35.1],[33.48,35.0],[33.53,35.04],[33.67,35.02],[33.87,35.09],[34.0,35.06],[34.05,34.99],[33.7,34.97],[33.41,34.75],[33.12,34.7],[33.02,34.64],[33.01,34.57],[32.94,34.58],[32.87,34.66],[32.69,34.65],[32.45,34.73],[32.32,34.95],[32.3,35.08],[32.39,35.05],[32.56,35.16],[32.71,35.17]]]},{"n":"Democratic Republic of the Congo","r":[[[30.75,-8.19],[28.9,-8.48],[28.93,-8.59],[28.87,-8.79],[28.68,-9.02],[28.4,-9.22],[28.4,-9.28],[28.54,-9.51],[28.63,-9.83],[28.61,-10.4],[28.65,-10.55],[28.64,-10.67],[28.54,-10.8],[28.36,-11.48],[28.48,-11.81],[28.85,-12.12],[29.06,-12.35],[29.43,-12.43],[29.49,-12.42],[29.51,-12.23],[29.8,-12.15],[29.77,-13.44],[29.72,-13.45],[29.65,-13.41],[29.63,-13.3],[29.55,-13.25],[29.2,-13.4],[29.11,-13.39],[29.01,-13.37],[28.94,-13.31],[28.92,-13.21],[28.67,-12.86],[28.55,-12.84],[28.41,-12.52],[27.86,-12.29],[27.64,-12.27],[27.53,-12.2],[27.42,-11.95],[27.24,-11.78],[27.2,-11.61],[27.16,-11.58],[27.05,-11.62],[26.95,-11.9],[26.82,-11.96],[26.6,-11.97],[26.03,-11.89],[25.62,-11.74],[25.51,-11.75],[25.35,-11.62],[25.28,-11.4],[25.32,-11.24],[25.29,-11.21],[24.67,-11.35],[24.52,-11.44],[24.38,-11.42],[24.34,-11.37],[24.4,-11.26],[24.37,-11.13],[24.32,-11.07],[24.14,-11.03],[24.08,-10.89],[23.97,-10.87],[23.93,-10.89],[23.9,-10.98],[23.83,-11.01],[23.46,-10.97],[23.08,-11.09],[22.56,-11.06],[22.32,-11.2],[22.28,-11.19],[22.23,-11.12],[22.18,-10.89],[22.2,-10.83],[22.28,-10.78],[22.31,-10.69],[22.27,-10.26],[22.2,-10.04],[22.09,-9.86],[21.86,-9.59],[21.81,-9.47],[21.91,-8.69],[21.9,-8.34],[21.8,-8.11],[21.78,-7.87],[21.84,-7.42],[21.78,-7.32],[20.61,-7.28],[20.54,-7.18],[20.59,-6.92],[19.88,-6.99],[19.66,-7.04],[19.53,-7.14],[19.48,-7.28],[19.48,-7.47],[19.37,-7.66],[19.34,-7.97],[18.94,-8.0],[18.56,-7.94],[18.19,-8.02],[18.01,-8.11],[17.91,-8.07],[17.58,-8.1],[17.54,-8.08],[17.16,-7.46],[16.98,-7.26],[16.95,-7.16],[16.97,-7.06],[16.92,-6.93],[16.74,-6.62],[16.7,-6.16],[16.54,-5.97],[16.43,-5.9],[16.32,-5.87],[14.4,-5.89],[13.77,-5.86],[13.3,-5.88],[13.0,-5.84],[12.86,-5.85],[12.68,-5.96],[12.52,-6.0],[12.41,-5.99],[12.21,-5.76],[12.5,-5.7],[12.52,-5.15],[12.45,-5.07],[12.6,-4.98],[12.83,-4.74],[13.06,-4.65],[13.09,-4.6],[13.14,-4.6],[13.22,-4.71],[13.41,-4.84],[13.66,-4.72],[13.72,-4.45],[13.78,-4.43],[13.94,-4.49],[14.36,-4.3],[14.45,-4.45],[14.37,-4.59],[14.41,-4.83],[14.46,-4.87],[14.71,-4.88],[14.78,-4.85],[15.27,-4.31],[15.39,-4.25],[15.6,-4.03],[15.87,-3.93],[15.99,-3.77],[16.15,-3.46],[16.22,-3.03],[16.19,-2.28],[16.21,-2.18],[16.54,-1.84],[16.88,-1.23],[17.11,-1.06],[17.28,-1.0],[17.75,-0.55],[17.72,-0.28],[17.77,-0.05],[17.89,0.23],[17.93,0.54],[17.89,0.86],[17.9,1.12],[18.06,1.53],[18.07,2.01],[18.21,2.42],[18.49,2.92],[18.62,3.3],[18.6,3.68],[18.63,3.95],[18.62,4.12],[18.57,4.26],[18.59,4.35],[18.7,4.38],[18.83,4.52],[19.07,4.89],[19.32,5.07],[19.5,5.13],[19.69,5.12],[19.81,5.09],[20.23,4.83],[20.39,4.69],[20.56,4.46],[20.96,4.41],[21.13,4.33],[21.23,4.3],[21.35,4.31],[21.54,4.25],[21.69,4.28],[21.91,4.25],[22.42,4.13],[22.51,4.21],[22.71,4.59],[22.86,4.72],[23.12,4.74],[23.31,4.66],[23.42,4.66],[24.32,4.99],[24.44,5.01],[24.77,4.93],[24.98,4.98],[25.07,4.97],[25.25,5.03],[25.4,5.26],[25.52,5.31],[26.82,5.06],[27.02,5.18],[27.11,5.2],[27.4,5.11],[27.49,4.97],[27.66,4.85],[27.79,4.64],[27.98,4.53],[28.19,4.35],[28.43,4.32],[28.73,4.5],[28.94,4.49],[29.15,4.39],[29.23,4.39],[29.39,4.5],[29.47,4.61],[29.55,4.64],[29.68,4.59],[29.87,4.33],[30.2,3.98],[30.51,3.84],[30.59,3.62],[30.7,3.64],[30.76,3.62],[30.84,3.49],[30.89,3.46],[30.91,3.41],[30.83,3.28],[30.75,3.04],[30.85,2.89],[30.77,2.68],[30.73,2.46],[30.83,2.4],[30.96,2.4],[31.08,2.29],[31.18,2.27],[31.27,2.15],[31.25,2.04],[30.94,1.68],[30.48,1.24],[30.32,1.19],[30.24,1.1],[30.18,0.97],[29.94,0.82],[29.93,0.5],[29.78,0.17],[29.72,0.1],[29.63,-0.44],[29.65,-0.54],[29.56,-0.98],[29.58,-1.39],[29.35,-1.52],[29.2,-1.72],[29.13,-1.86],[29.13,-2.19],[28.88,-2.4],[28.86,-2.45],[28.92,-2.68],[29.01,-2.72],[29.02,-2.8],[29.22,-3.05],[29.21,-3.83],[29.22,-3.91],[29.33,-4.09],[29.4,-4.45],[29.32,-4.9],[29.61,-5.72],[29.48,-6.03],[29.54,-6.31],[29.71,-6.62],[30.11,-6.92],[30.21,-7.04],[30.31,-7.2],[30.75,-8.19]]]},{"n":"Chad","r":[[[23.98,19.5],[23.97,15.72],[23.6,15.75],[23.11,15.7],[22.93,15.53],[22.97,15.31],[22.93,15.16],[22.76,15.0],[22.68,14.85],[22.67,14.72],[22.47,14.63],[22.38,14.55],[22.45,14.28],[22.54,14.16],[22.17,13.91],[22.11,13.8],[22.11,13.73],[22.22,13.47],[22.23,13.33],[22.16,13.21],[21.99,13.11],[21.91,13.0],[21.82,12.79],[21.88,12.7],[21.93,12.68],[22.23,12.71],[22.35,12.66],[22.41,12.55],[22.39,12.46],[22.47,12.07],[22.56,12.03],[22.58,11.99],[22.56,11.67],[22.59,11.58],[22.78,11.41],[22.85,11.4],[22.92,11.35],[22.94,11.19],[22.86,10.92],[22.49,11.0],[22.24,10.89],[22.16,10.83],[22.04,10.82],[21.96,10.74],[21.77,10.64],[21.71,10.57],[21.73,10.37],[21.68,10.29],[21.63,10.24],[21.53,10.21],[21.4,10.0],[21.35,9.97],[21.26,9.97],[21.01,9.71],[20.98,9.64],[20.77,9.41],[20.34,9.13],[20.07,9.13],[19.95,9.07],[19.67,9.02],[19.15,9.02],[18.96,8.94],[18.89,8.89],[18.89,8.84],[19.11,8.66],[18.91,8.4],[18.63,8.17],[18.56,8.05],[17.65,7.98],[17.25,7.81],[17.12,7.7],[16.89,7.63],[16.79,7.55],[16.59,7.74],[16.55,7.87],[16.4,7.77],[16.38,7.68],[16.03,7.57],[15.96,7.51],[15.85,7.47],[15.48,7.52],[15.55,7.67],[15.55,7.79],[15.44,7.85],[15.25,8.32],[15.12,8.56],[14.86,8.8],[14.73,8.87],[14.33,9.2],[14.01,9.59],[13.98,9.69],[14.14,9.9],[14.24,9.98],[14.84,9.94],[15.13,9.98],[15.54,9.96],[15.65,10.01],[15.53,10.09],[15.28,10.36],[15.13,10.65],[15.03,11.11],[15.05,11.37],[15.12,11.54],[15.08,11.64],[15.08,11.85],[14.88,12.27],[14.85,12.5],[14.76,12.66],[14.62,12.73],[14.54,12.82],[14.52,12.98],[14.46,13.02],[14.24,13.08],[14.06,13.08],[13.61,13.71],[13.45,14.38],[13.64,14.63],[13.81,14.97],[14.37,15.75],[15.47,16.91],[15.73,19.9],[15.96,20.35],[15.59,20.73],[15.54,20.88],[15.61,20.95],[15.29,21.41],[15.18,21.52],[15.17,21.92],[14.98,23.0],[15.98,23.45],[23.98,19.5]]]},{"n":"Central African Republic","r":[[[24.15,8.67],[24.22,8.61],[24.18,8.46],[24.21,8.37],[24.29,8.29],[24.74,8.19],[24.85,8.14],[25.2,7.81],[25.25,7.72],[25.24,7.65],[25.18,7.56],[25.28,7.43],[25.38,7.33],[25.89,7.07],[26.04,6.96],[26.17,6.78],[26.36,6.63],[26.31,6.46],[26.51,6.07],[26.59,6.02],[26.73,6.0],[27.14,5.72],[27.23,5.56],[27.26,5.29],[27.4,5.11],[27.07,5.2],[26.82,5.06],[25.52,5.31],[25.4,5.26],[25.25,5.03],[25.07,4.97],[24.98,4.98],[24.77,4.93],[24.44,5.01],[24.32,4.99],[23.42,4.66],[23.31,4.66],[23.12,4.74],[22.86,4.72],[22.71,4.59],[22.51,4.21],[22.42,4.13],[21.91,4.25],[21.69,4.28],[21.54,4.25],[21.35,4.31],[21.23,4.3],[21.13,4.33],[20.96,4.41],[20.56,4.46],[20.39,4.69],[20.23,4.83],[19.81,5.09],[19.5,5.13],[19.32,5.07],[19.07,4.89],[18.83,4.52],[18.7,4.38],[18.59,4.35],[18.57,4.26],[18.62,4.12],[18.63,3.95],[18.6,3.68],[18.61,3.48],[18.47,3.62],[18.16,3.5],[18.11,3.55],[17.88,3.55],[17.49,3.69],[17.23,3.6],[16.67,3.54],[16.61,3.5],[16.57,3.46],[16.48,3.17],[16.47,2.83],[16.18,2.27],[16.11,2.47],[16.06,2.91],[15.9,3.1],[15.78,3.13],[15.13,3.83],[15.04,4.02],[15.14,4.04],[15.06,4.29],[15.02,4.36],[14.73,4.6],[14.64,5.18],[14.56,5.28],[14.62,5.5],[14.62,5.87],[14.58,5.92],[14.5,5.92],[14.43,6.04],[14.44,6.09],[14.51,6.16],[14.74,6.28],[14.86,6.56],[15.04,6.78],[15.21,7.21],[15.38,7.36],[15.48,7.52],[15.85,7.47],[15.96,7.51],[16.03,7.57],[16.38,7.68],[16.4,7.77],[16.55,7.87],[16.59,7.74],[16.79,7.55],[16.89,7.63],[17.12,7.7],[17.25,7.81],[17.65,7.98],[18.56,8.05],[18.63,8.17],[18.91,8.4],[19.11,8.66],[18.89,8.84],[18.89,8.89],[19.05,8.99],[19.15,9.02],[19.67,9.02],[19.95,9.07],[20.07,9.13],[20.34,9.13],[20.63,9.3],[20.89,9.53],[20.98,9.64],[21.01,9.71],[21.26,9.97],[21.35,9.97],[21.4,10.0],[21.53,10.21],[21.63,10.24],[21.68,10.29],[21.73,10.37],[21.71,10.57],[21.77,10.64],[21.96,10.74],[22.04,10.82],[22.16,10.83],[22.24,10.89],[22.49,11.0],[22.86,10.92],[22.96,10.75],[23.31,10.39],[23.65,9.82],[23.62,9.34],[23.6,9.26],[23.47,9.12],[23.49,8.99],[23.55,8.94],[23.54,8.82],[23.68,8.73],[24.15,8.67]]]}];
;
/* ==== st-quran.js ==== */
/* ==========================================================
   st-quran.js — أداة القرآن في استوديو جوبي مون
   نص عثماني من Tanzil (quran.js الموجود في المشروع، بدون أي تعديل)
   تلاوة لكل آية من everyayah.com (ملفات mp3 لكل آية) بتتخزن في الكاش،
   فالتوقيت بيبقى على طول التلاوة الحقيقية مش تقدير، والصوت بيدخل
   المعاينة والتصدير من نفس دالة audioTrack اللي المحرك بينده عليها.
   خلفيات مرسومة بالكود (من غير صور أو حقوق) + خطوط عربية من المشروع.
   ========================================================== */
(function () {
 const ID = "quran";
 const EVERY = "https://everyayah.com/data/";
 /* الأسماء دي اتأكدت واحدة واحدة بطلب حقيقي لملف 001001.mp3 (١١ اسم، واحد رجع 404 فاتشال) */
 const REC = [
  { f: "Alafasy_128kbps", n: "مشاري راشد العفاسي" },
  { f: "Abdul_Basit_Murattal_192kbps", n: "عبد الباسط عبد الصمد (مرتل)" },
  { f: "Husary_128kbps", n: "محمود خليل الحصري" },
  { f: "Minshawy_Murattal_128kbps", n: "محمد صديق المنشاوي" },
  { f: "Abdurrahmaan_As-Sudais_192kbps", n: "عبدالرحمن السديس" },
  { f: "Saood_ash-Shuraym_128kbps", n: "سعود الشريم" },
  { f: "Yasser_Ad-Dussary_128kbps", n: "ياسر الدوسري" },
  { f: "MaherAlMuaiqly128kbps", n: "ماهر المعيقلي" },
  { f: "Muhammad_Ayyoub_128kbps", n: "محمد أيوب" },
  { f: "Hudhaify_128kbps", n: "علي الحذيفي" }
 ];
 /* خطوط عربية محزومة فعلًا في vendor/fonts (مش أسماء على الفاضي): أميري قرآن للنص العثماني،
    أميري النسخي، وكايرو/تجوال للنصوص العادية. لو الخط مش موجود المتصفح بيستبدله بخط عشوائي
    والعلامات بتتبهدل — عشان كده بنحمّل الخط قبل الرسم. */
 const FONTS = [["Noto Naskh Arabic SB", "نسخ نوتو (الأفضل للنص العثماني)"], ["Cairo", "كايرو"], ["Tajawal", "تجوال"]];
 const BGS = [["night", "ليل ونجوم"], ["mosque", "مسجد"], ["orn", "زخرفة إسلامية"], ["paper", "ورق"], ["grad", "تدرّج هادي"]];
 const PAL = [["ذهبي", "#ffe9a8", "#c99b2e"], ["أبيض", "#ffffff", null], ["زمردي", "#dcffe9", "#2e8b57"], ["سماوي", "#dff3ff", "#2f6fa8"], ["وردي هادي", "#ffe4ef", "#a83a63"]];
 const ANI = [["بدون", ""], ["ظهور متدرج", "fadeUp"], ["بوب", "pop"], ["ضباب", "blurIn"]];
 const FRAMES = { reels: { w: 1080, h: 1920 }, wide: { w: 1920, h: 1080 }, square: { w: 1080, h: 1080 } };
 const DEF = {
  frame: "reels", sur: 0, from: 1, to: 3, rec: REC[0].f, font: "Noto Naskh Arabic SB", size: 92,
  pal: 0, bg: "night", ani: "fadeUp", credit: 1, dur: 5
 };
 const BASMALA = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";
 const AUD = new Map(); let ACX = null;
 const status = { loading: 0, total: 0, msg: "", error: "", durs: [] };

 function clone(o) { return JSON.parse(JSON.stringify(o)); }
 function pad3(n) { return ("00" + n).slice(-3); }
 function recOf(f) { return REC.find(r => r.f === f) || REC[0]; }
 function book() { return window.QURAN || null; }
 function surahName(i) { const q = book(); if (!q || !q.s[i]) return ""; return String(q.s[i].n || "").replace(/^سُورَةُ\s*/, "").trim(); }
 function surahEn(i) { const q = book(); return q && q.s[i] ? String(q.s[i].e || "") : ""; }
 function ayahText(s, a) { const q = book(); if (!q || !q.s[s] || !q.s[s].a[a - 1]) return ""; return q.s[s].a[a - 1]; }

 function loadBook() {
  return new Promise((res, rej) => {
   if (window.QURAN) return res(window.QURAN);
   const sc = document.createElement("script"); sc.src = "quran.js";
   sc.onload = () => window.QURAN ? res(window.QURAN) : rej(new Error("ملف النص محمّل بس مش مقروء"));
   sc.onerror = () => rej(new Error("تعذر تحميل نص القرآن (quran.js)"));
   document.head.appendChild(sc);
  });
 }
 function actx() {
  if (!ACX) { const C = window.AudioContext || window.webkitAudioContext; ACX = new C(); }
  return ACX;
 }
 function key(rec, s, a) { return rec + "|" + s + "|" + a; }
 function cached(rec, s, a) { return AUD.get(key(rec, s, a)) || null; }

 /* التلاوة: طلب واحد لكل آية، الكاش بيخلي التشغيل التاني أوفلاين */
 async function ayahAudio(rec, s, a) {
  const k = key(rec, s, a);
  if (AUD.has(k)) return AUD.get(k);
  /* p.sur هو فهرس السورة جوّه نص Tanzil (من صفر) — الترقيم في ملفات التلاوة يبدأ من ١ */
  const url = EVERY + rec + "/" + pad3(s + 1) + pad3(a) + ".mp3";
  let ab = null;
  try {
   if (window.caches) {
    const c = await caches.open("goby-quran-v1");
    let r = await c.match(url);
    if (!r) { const net = await fetch(url); if (net && net.ok) { try { await c.put(url, net.clone()) } catch (e) { } r = net } else r = null; }
    if (r && r.ok) ab = await r.arrayBuffer();
   }
  } catch (e) { }
  if (!ab) { const r = await fetch(url); if (!r.ok) throw new Error("ملف التلاوة مش موجود على المصدر (" + r.status + ")"); ab = await r.arrayBuffer(); }
  const buf = await actx().decodeAudioData(ab);
  const v = { buf, dur: buf.duration };
  AUD.set(k, v);
  return v;
 }

 function listOf(p) {
  const q = book(); if (!q || !q.s[p.sur]) return [];
  const n = q.s[p.sur].a.length;
  const a = Math.max(1, Math.min(n, +p.from || 1));
  const b = Math.max(a, Math.min(n, +p.to || a));
  const out = [];
  for (let k = a; k <= b; k++) out.push({ s: p.sur, a: k });
  return out;
 }
 /* التوقيت: من التلاوة الحقيقية لو محمّلة، وإلا تقدير من طول النص (٧٥ مللي للحرف) */
 function durations(p) {
  const list = listOf(p);
  return list.map(it => { const c = cached(p.rec, it.s, it.a); return c ? c.dur : Math.max(1.6, String(ayahText(it.s, it.a)).length * 0.075); });
 }
 function totalDur(p) { return durations(p).reduce((s, v) => s + v, 0); }
 function size(p) { const f = FRAMES[p.frame] || FRAMES.reels; return { w: f.w, h: f.h }; }

 async function ensureAudio(p, onStep) {
  const list = listOf(p);
  status.total = list.length; status.loading = 0; status.error = ""; status.msg = "";
  for (const it of list) {
   if (!cached(p.rec, it.s, it.a)) { try { await ayahAudio(p.rec, it.s, it.a); } catch (e) { status.error = "فشل تحميل الآية " + it.a + ": " + String(e.message || e); break; } }
   status.loading++;
   if (onStep) onStep(status.loading, status.total);
  }
  status.durs = durations(p);
  return { list, durs: status.durs, total: status.durs.reduce((s, v) => s + v, 0) };
 }
 async function audioTrack(p) {
  const list = listOf(p); if (!list.length) return null;
  const items = [];
  for (const it of list) { try { items.push(await ayahAudio(p.rec, it.s, it.a)); } catch (e) { } }
  if (!items.length) return null;
  const sr = 48000, total = items.reduce((s, v) => s + v.dur, 0);
  const oc = new OfflineAudioContext(2, Math.ceil(total * sr) + 1, sr);
  let at = 0;
  for (const v of items) { const src = oc.createBufferSource(); src.buffer = v.buf; src.connect(oc.destination); src.start(at); at += v.dur; }
  return await oc.startRendering();
 }

 /* ---------- الخلفيات (رسم بالكود) ---------- */
 function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
 function bg(x, p, W, H) {
  const t = 0;
  if (p.bg === "paper") {
   const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#f7efe0"); g.addColorStop(1, "#efe2cc");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   x.globalAlpha = .05; x.fillStyle = "#8a6a3a";
   for (let i = 0; i < 220; i++) { const r = 1 + hash(i) * 3; x.beginPath(); x.arc(hash(i + 9) * W, hash(i + 21) * H, r, 0, 7); x.fill(); }
   x.globalAlpha = 1; return;
  }
  if (p.bg === "grad") {
   const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0d2136"); g.addColorStop(.55, "#123a4d"); g.addColorStop(1, "#0a1622");
   x.fillStyle = g; x.fillRect(0, 0, W, H); return;
  }
  if (p.bg === "mosque") {
   const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#101c2c"); g.addColorStop(.62, "#1b2f42"); g.addColorStop(1, "#0a1119");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   /* أفق ومسجد: قباب ومآذن، كله أشكال بسيطة مش صور */
   const base = H * .82, s = Math.min(W, H) / 900;
   x.fillStyle = "#0a1119";
   x.fillRect(0, base, W, H - base);
   const dome = (cx, r) => { x.beginPath(); x.arc(cx, base - r * .15, r, Math.PI, 0); x.fill(); x.fillRect(cx - r, base - r * .15, r * 2, r * .15 + 2); };
   const minaret = (cx, h, w) => { x.fillRect(cx - w / 2, base - h, w, h); x.beginPath(); x.arc(cx, base - h, w * .62, Math.PI, 0); x.fill(); x.beginPath(); x.moveTo(cx, base - h - w * 2.6); x.lineTo(cx - w * .3, base - h - w * .6); x.lineTo(cx + w * .3, base - h - w * .6); x.fill(); };
   dome(W * .5, 150 * s); dome(W * .27, 92 * s); dome(W * .73, 92 * s);
   minaret(W * .14, 210 * s, 16 * s); minaret(W * .86, 210 * s, 16 * s); minaret(W * .38, 160 * s, 12 * s); minaret(W * .62, 160 * s, 12 * s);
   x.globalAlpha = .5; x.fillStyle = "#254a5e";
   for (let i = 0; i < 26; i++) { const w = W / 26; x.fillRect(i * w, base, w * .6, 4 * s); }
   x.globalAlpha = 1; return;
  }
  if (p.bg === "orn") {
   const g = x.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, Math.max(W, H) * .75);
   g.addColorStop(0, "#12283a"); g.addColorStop(1, "#07111a");
   x.fillStyle = g; x.fillRect(0, 0, W, H);
   x.save(); x.translate(W / 2, H / 2);
   x.strokeStyle = "rgba(120,190,190,.13)"; x.lineWidth = Math.max(1.2, Math.min(W, H) / 700);
   const R = Math.min(W, H);
   for (let ring = 1; ring <= 4; ring++) {
    const r = R * .12 * ring, sides = 8 + ring * 2;
    x.beginPath();
    for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 + ring * .12; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
    x.beginPath();
    for (let i = 0; i <= sides; i++) { const a = i / sides * Math.PI * 2 + ring * .12 + Math.PI / sides; const px = Math.cos(a) * r * .82, py = Math.sin(a) * r * .82; i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke();
   }
   x.restore(); return;
  }
  /* night: تدرّج ليلي + نجوم بتلمع */
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#081221"); g.addColorStop(.55, "#0d2438"); g.addColorStop(1, "#050a11");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
   const sx = hash(i) * W, sy = hash(i + 57) * H * .9, r = .6 + hash(i + 91) * 2.2;
   const tw = .35 + .65 * Math.abs(Math.sin((t + hash(i + 13) * 9) * .7));
   x.globalAlpha = .25 + .6 * tw; x.fillStyle = "#eaf4ff";
   x.beginPath(); x.arc(sx, sy, r, 0, 7); x.fill();
  }
  x.globalAlpha = 1;
  const mg = x.createRadialGradient(W * .78, H * .16, 4, W * .78, H * .16, Math.min(W, H) * .22);
  mg.addColorStop(0, "rgba(220,235,255,.55)"); mg.addColorStop(1, "rgba(220,235,255,0)");
  x.fillStyle = mg; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(232,244,255,.9)"; x.beginPath(); x.arc(W * .78, H * .16, Math.min(W, H) * .055, 0, 7); x.fill();
 }

 /* ---------- الرسم ---------- */
 function wrap(x, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = "";
  for (const w of words) {
   const test = cur ? cur + " " + w : w;
   if (x.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
 }
 /* الخط لازم يكون محمّل قبل ما نرسم على الكانفس، وإلا أول فريم بيطلع بخط بديل */
 const loaded = new Set();
 function q(f){ return '"' + f + '"' }
 function preloadFont(fam, px) {
  const k = fam + "|" + px;
  if (loaded.has(k) || !document.fonts) return;
  loaded.add(k);
  try { document.fonts.load("700 " + (px || 64) + "px " + fam).catch(function () { }); } catch (e) { }
 }
 function render(cv, p, t) {
  const T = size(p);
  if (cv.width !== T.w || cv.height !== T.h) { cv.width = T.w; cv.height = T.h; }
  const x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.shadowColor = "transparent";
  const W = T.w, H = T.h, portrait = H >= W;
  bg(x, p, W, H);
  if (!book()) {
   x.fillStyle = "#fff"; x.font = "700 " + Math.round(H * .035) + "px CairoSB, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
   x.fillText("بنحمّل نص القرآن…", W / 2, H / 2); return;
  }
  const durs = durations(p), list = listOf(p);
  const total = durs.reduce((s, v) => s + v, 0) || 1;
  const tt = Math.max(0, Math.min(total - 0.001, t));
  let acc = 0, idx = 0, local = 0;
  for (let i = 0; i < durs.length; i++) { if (tt < acc + durs[i] || i === durs.length - 1) { idx = i; local = Math.max(0, tt - acc); break; } acc += durs[i]; }
  const it = list[idx]; if (!it) return;
  const pal = PAL[Math.min(PAL.length - 1, +p.pal || 0)];
  const sizePx = Math.round(Math.max(18, Math.min(240, +p.size || 92)) * (portrait ? W / 1080 : H / 1080) * (portrait ? 1 : .92));
  const fam = (FONTS.find(f => f[0] === p.font) || FONTS[0])[0];
  preloadFont(fam, sizePx);

  /* حركة دخول الآية */
  const dur = durs[idx] || 3, prog = Math.max(0, Math.min(1, local / Math.min(1.1, dur * .6)));
  const ease = 1 - Math.pow(1 - prog, 3);
  let alpha = 1, dy = 0, scale = 1, blur = 0;
  if (p.ani === "fadeUp") { alpha = ease; dy = (1 - ease) * sizePx * .35; }
  else if (p.ani === "pop") { alpha = Math.min(1, prog * 2.2); scale = .86 + .14 * (1 + Math.sin(prog * Math.PI) * .06); }
  else if (p.ani === "blurIn") { alpha = ease; blur = (1 - ease) * 10; }

  /* اسم السورة فوق */
  x.save(); x.globalAlpha = .92; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + Math.round(sizePx * .34) + "px CairoSB, sans-serif";
  x.fillStyle = pal[1]; x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = sizePx * .18;
  const topY = portrait ? H * .12 : H * .13;
  x.fillText("سورة " + surahName(p.sur), W / 2, topY);
  x.restore();

  /* نص الآية — بيتصغّر تلقائيًا لحد ما يدخل في المساحة (آية طويلة زي آية الكرسي ما تطلعش بره الكادر) */
  const maxW = portrait ? W * .82 : W * .62;
  const availH = H * (portrait ? .58 : .54);
  let px = sizePx, lines = [];
  for (let guard = 0; guard < 14; guard++) {
   x.save(); x.direction = "rtl"; x.font = "700 " + px + "px " + q(fam) + ", serif";
   lines = wrap(x, ayahText(it.s, it.a), maxW); x.restore();
   if (lines.length * px * 1.62 <= availH || px <= 22) break;
   px = Math.max(22, Math.round(px * .9));
  }
  x.save();
  x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + px + "px " + q(fam) + ", serif";
  const lh = px * 1.62, blockH = lines.length * lh;
  const cy = portrait ? H * .5 : H * .52;
  x.globalAlpha = alpha;
  x.translate(W / 2, cy + dy); x.scale(scale, scale);
  if (blur) { try { x.filter = "blur(" + blur.toFixed(1) + "px)"; } catch (e) { } }
  x.fillStyle = pal[1];
  x.shadowColor = pal[2] || "rgba(0,0,0,.6)"; x.shadowBlur = px * (pal[2] ? .22 : .3);
  const startY = -blockH / 2 + lh / 2;
  for (let i = 0; i < lines.length; i++) x.fillText(lines[i], 0, startY + i * lh);
  x.restore();

  /* رقم الآية */
  x.save(); x.globalAlpha = .95; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = "700 " + Math.round(px * .3) + "px CairoSB, sans-serif";
  x.fillStyle = pal[1];
  const numY = Math.min(H * .88, cy + blockH / 2 + px * (portrait ? .75 : .62));
  x.strokeStyle = pal[2] || "rgba(255,255,255,.6)"; x.lineWidth = Math.max(1.5, px * .035);
  const r = px * .46;
  x.beginPath(); x.arc(W / 2, numY, r, 0, 7); x.stroke();
  x.fillText(String(it.a), W / 2, numY + px * .01);
  x.restore();

  /* البسملة لو أول آية في سورة مش الفاتحة ومش التوبة */
  if (it.a === 1 && p.sur !== 0 && p.sur !== 8) {
   x.save(); x.globalAlpha = .8; x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
   x.font = "700 " + Math.round(sizePx * .3) + "px " + q(fam) + ", serif"; x.fillStyle = pal[1];
   x.fillText(BASMALA, W / 2, topY + sizePx * .85);
   x.restore();
  }

  /* كارت المصدر في آخر ثانية ونص */
  if (+p.credit) {
   const creditIn = 1.6;
   if (t > total - creditIn) {
    const a = Math.max(0, Math.min(1, (t - (total - creditIn)) / .5));
    x.save(); x.globalAlpha = a * .92; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = "700 " + Math.round(sizePx * .19) + "px CairoSB, sans-serif"; x.fillStyle = pal[1];
    x.fillText("نص القرآن: Tanzil Project — CC BY 3.0 · التلاوة: " + recOf(p.rec).n + " — everyayah.com", W / 2, H * .93);
    x.restore();
   }
  }
 }

 /* ---------- الواجهة ---------- */
 function ui(h, ctx) {
  const p = ctx.get();
  const q = book();
  const surOpts = q ? q.s.map((s, i) => `<option value="${i}" ${i === +p.sur ? "selected" : ""}>${i + 1}. ${String(s.n || "").replace(/^سُورَةُ\s*/, "")}</option>`).join("") : "";
  const seg = (id, arr, cur) => `<div class="ds-seg" id="${id}">${arr.map(([v, l]) => `<button data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sel = (id, arr, cur) => `<select class="ds-in" id="${id}">${arr.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const nA = q && q.s[p.sur] ? q.s[p.sur].a.length : 7;
  h.innerHTML = `
   <label class="ds-lab">المقاس</label>${seg("qFr", [["reels", "ريلز 9:16"], ["wide", "عريض 16:9"], ["square", "مربع"]], p.frame)}
   <label class="ds-lab">السورة</label><select class="ds-in" id="qSur">${surOpts || '<option>بنحمّل النص…</option>'}</select>
   <div class="ds-row"><div><label class="ds-lab">من آية</label><input class="ds-in" type="number" id="qFrom" min="1" max="${nA}" value="${p.from}"></div>
   <div><label class="ds-lab">لآية</label><input class="ds-in" type="number" id="qTo" min="1" max="${nA}" value="${p.to}"></div></div>
   <p class="ds-note" style="margin:2px 0 6px">السورة فيها ${nA} آية.</p>
   <label class="ds-lab">القارئ (تلاوة حقيقية لكل آية)</label>${sel("qRec", REC.map(r => [r.f, r.n]), p.rec)}
   <label class="ds-lab">الخط</label>${sel("qFont", FONTS, p.font)}
   <div class="ds-row"><div><label class="ds-lab">حجم الخط</label><input class="ds-in" type="number" id="qSize" min="20" max="240" value="${p.size}"></div>
   <div><label class="ds-lab">لون النص</label>${sel("qPal", PAL.map((v, i) => [i, v[0]]), p.pal)}</div></div>
   <label class="ds-lab">الخلفية</label>${sel("qBg", BGS, p.bg)}
   <label class="ds-lab">حركة النص</label>${sel("qAni", ANI.map((v, i) => [v[1], v[0]]), p.ani)}
   <label class="ds-chk"><input type="checkbox" id="qCred" ${+p.credit ? "checked" : ""}> كارت المصدر (Tanzil + القارئ) في آخر الفيديو</label>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="qLoad">حمّل التلاوة واضبط التوقيت</button></div>
   <div class="ds-note" id="qSt">${status.msg || "التلاوة بتتحمّل مرة واحدة وبتتخزن، وبعدها بتشتغل من غير إنترنت."}</div>
   <p class="ds-note" style="margin-bottom:0">النص من Tanzil (CC BY 3.0) بدون أي تعديل. الصوت من everyayah.com. المعاينة والتصدير بيستخدموا نفس التوقيت ونفس البافر.</p>`;
  const st = h.querySelector("#qSt");
  const setDur = (d) => { ctx.set({ dur: d }, true); const el = document.querySelector("#stDur"); if (el) el.value = String(d); if (window.STU) STU.dur = d; };
  const changed = () => { ui(h, ctx) };
  h.querySelectorAll("#qFr button").forEach(b => b.onclick = () => { ctx.set({ frame: b.dataset.v }, true); changed(); });
  const bind = (id, key, cast) => { const e = h.querySelector(id); if (e) e.onchange = () => { ctx.set({ [key]: cast ? cast(e.value) : e.value }, true); changed(); } };
  bind("#qSur", "sur", Number); bind("#qRec", "rec"); bind("#qFont", "font"); bind("#qPal", "pal", Number); bind("#qBg", "bg"); bind("#qAni", "ani");
  const from = h.querySelector("#qFrom"), to = h.querySelector("#qTo"), sz = h.querySelector("#qSize"), cr = h.querySelector("#qCred");
  if (from) from.onchange = () => ctx.set({ from: Math.max(1, Math.min(nA, +from.value || 1)) }, true);
  if (to) to.onchange = () => ctx.set({ to: Math.max(1, Math.min(nA, +to.value || 1)) }, true);
  if (sz) sz.onchange = () => ctx.set({ size: Math.max(20, Math.min(240, +sz.value || 92)) }, true);
  if (cr) cr.onchange = () => ctx.set({ credit: cr.checked ? 1 : 0 }, true);
  const ld = h.querySelector("#qLoad");
  if (ld) ld.onclick = async () => {
   ld.disabled = true;
   const say = (a, b) => { if (st) st.textContent = "بحمّل التلاوة… " + a + " من " + b; };
   say(0, listOf(p).length);
   try {
    const r = await ensureAudio(p, say);
    const tot = Math.ceil(r.total);
    setDur(Math.max(2, tot));
    if (st) st.textContent = status.error ? status.error : ("جاهز: " + r.list.length + " آية، التلاوة " + r.total.toFixed(1) + " ثانية. المدة اتظبطت على " + Math.max(2, tot) + " ث.");
   } catch (e) { if (st) st.textContent = "فشل التحميل: " + String(e.message || e); }
   ld.disabled = false;
  };
  /* النص نفسه (1.35MB) بيتحمّل هنا؛ من غيره القائمة تفضل «بنحمّل النص…» والكليب بيتضاف بلا آيات */
  if (!book()) {
   loadBook().then(() => { ui(h, ctx); })
    .catch(() => { if (st) st.textContent = "تعذر تحميل نص القرآن — محتاج اتصال بالإنترنت مرة واحدة"; });
  }
  /* أول ما تفتح الأداة: نحمّل التلاوة لو الكاش فاضي، عشان التوقيت يبقى حقيقي */
  if (book() && listOf(p).some(it => !cached(p.rec, it.s, it.a))) {
   ensureAudio(p, (a, b) => { if (st && document.body.contains(st)) st.textContent = "بحمّل التلاوة… " + a + " من " + b; })
    .then(r => { if (r && r.total) { setDur(Math.max(2, Math.ceil(r.total)));
     const s2 = document.querySelector("#qSt");
     if (s2) s2.textContent = status.error ? status.error : ("جاهز: " + r.list.length + " آية، التلاوة " + r.total.toFixed(1) + " ثانية. المدة " + Math.max(2, Math.ceil(r.total)) + " ث."); } })
    .catch(e => { if (st) st.textContent = "محتاج إنترنت لتحميل التلاوة مرة واحدة: " + String(e.message || e); });
  }
 }

 if (window.STC) STC.reg({
  id: ID, name: "القرآن الكريم", cat: "قرآن", icon: (window.IG ? IG("note", 16) : "◆"),
  desc: "آيات بالنص العثماني مع تلاوة حقيقية لكل آية، خلفيات وخطوط عربية، ريلز وعريض، والتصدير زي المعاينة",
  help: "اختار السورة والآيات والقارئ. التلاوة بتتحمّل مرة واحدة وبتتخزن، والمدة والتوقيت بيظبطوا على طول التلاوة.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui,
  audioTrack: audioTrack, primeOne: function () { }, destroy: function () { }
 });
 window.QURANTOOL = { render, audioTrack, ensureAudio, durations, totalDur, listOf, DEF, REC, FONTS, BGS, PAL, ANI, status, cache: AUD, size, loadBook };
})();
;
/* ==== st-papermorph.js ==== */
/* ==========================================================
   st-papermorph.js — لوحة Papermorph جوّه استوديو جوبي مون
   Papermorph بيطلّع ملفين لكل مشهد: chNN.mp4 (فيديو) و chNN.srt (ترجمة).
   اللوحة دي بتاخدهم، بتنضّف الترجمة من علامة U+200F اللي الـpipeline بيحطها
   (المحرك مش بينضّفها، واتأكدت إنها بتفضل في النص لو دخلت زي ما هي)،
   وبعدين بتستورد الاتنين على التايم لاين من مسار الاستيراد الرسمي في البرنامج.
   مفيش سيك على الفيديو فريم فريم: القياس على MP4 حقيقي طلع ١٧٠ مللي
   للسيك الواحد (وسطي)، يعني تصدير ٣٠ فريم/ث بيبقى أبطأ ٥ مرات من الكليب.
   ========================================================== */
(function () {
 const ID = "papermorph";
 const DEF = { a: "", b: "", dur: 1.6, dir: "l", shadow: 1, tint: "#f4efe3", note: "" };
 const LAST = { video: "", dur: 0, cues: 0, clips: 0, media: 0, msg: "" };

 function clone(o) { return JSON.parse(JSON.stringify(o)); }
 function stripRTL(t) { return String(t || "").replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, ""); }
 function cueTimes(srt) {
  const re = /(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/g;
  const out = []; let m;
  while ((m = re.exec(String(srt || "")))) {
   const a = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
   const b = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8] / 1000;
   out.push({ a, b });
  }
  return out;
}
function size() { return { w: 1080, h: 1080 }; }

/* ---- محرك المورف: صفحة ورق بتتطبق وتكشف المشهد اللي بعدها ---- */
const IMGC = {};
function imgFor(src) {
  if (!src) return null;
  let e = IMGC[src];
  if (!e) { e = new Image(); e.src = src; IMGC[src] = e; }
  return (e.complete && e.naturalWidth) ? e : null;
}
function drawCover(x, im, W, H) {
  if (!im) return;
  const k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  const w = im.naturalWidth * k, h = im.naturalHeight * k;
  x.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}
function easeInOut(q) { return q < .5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2; }

function render(cv, p, t) {
  p = Object.assign({}, DEF, p || {});
  const W = cv.width, H = cv.height, x = cv.getContext("2d");
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, W, H);
  const A = imgFor(p.a), B = imgFor(p.b);
  if (!A && !B) {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#101c2a"); g.addColorStop(1, "#1b2b3a");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#dbeafe";
    x.font = "700 " + Math.round(H * .045) + "px CairoSB, sans-serif";
    x.fillText("Papermorph", W / 2, H * .42);
    x.font = "700 " + Math.round(H * .024) + "px CairoSB, sans-serif"; x.fillStyle = "#8fb0cc";
    x.fillText("حط صورتين فوق وشوف الورقة بتطبق بينهم", W / 2, H * .5);
    return;
  }
  const dur = Math.max(.2, +p.dur || 1.6);
  const q = easeInOut(Math.max(0, Math.min(1, (t || 0) / dur)));
  const dir = p.dir || "l";
  const sh = p.shadow == null ? 1 : Math.max(0, Math.min(2, +p.shadow));

  if (A) drawCover(x, A, W, H);
  else { x.fillStyle = "#0d1420"; x.fillRect(0, 0, W, H); }
  if (!B) return;

  const fw = (dir === "l" || dir === "r" ? W : H) * .16 * Math.sin(Math.PI * Math.max(.001, Math.min(.999, q)));
  x.save();
  if (dir === "l" || dir === "r") {
    const edge = dir === "l" ? W * q : W * (1 - q);
    x.beginPath();
    if (dir === "l") x.rect(0, 0, edge, H); else x.rect(edge, 0, W - edge, H);
    x.clip();
    drawCover(x, B, W, H);
    x.restore();
    const gx = x.createLinearGradient(dir === "l" ? edge - fw : edge + fw, 0, edge, 0);
    gx.addColorStop(0, "rgba(0,0,0,0)");
    gx.addColorStop(1, "rgba(0,0,0," + (0.5 * sh).toFixed(3) + ")");
    x.fillStyle = gx;
    x.fillRect(dir === "l" ? edge - fw : edge, 0, fw, H);
    x.fillStyle = p.tint || "#f4efe3";
    x.globalAlpha = .55;
    x.fillRect(dir === "l" ? edge - 2 : edge, 0, 2, H);
    x.globalAlpha = 1;
  } else {
    const edge = dir === "u" ? H * q : H * (1 - q);
    x.beginPath();
    if (dir === "u") x.rect(0, 0, W, edge); else x.rect(0, edge, W, H - edge);
    x.clip();
    drawCover(x, B, W, H);
    x.restore();
    const gy = x.createLinearGradient(0, dir === "u" ? edge - fw : edge + fw, 0, edge);
    gy.addColorStop(0, "rgba(0,0,0,0)");
    gy.addColorStop(1, "rgba(0,0,0," + (0.5 * sh).toFixed(3) + ")");
    x.fillStyle = gy;
    x.fillRect(0, dir === "u" ? edge - fw : edge, W, fw);
    x.fillStyle = p.tint || "#f4efe3";
    x.globalAlpha = .55;
    x.fillRect(0, dir === "u" ? edge - 2 : edge, W, 2);
    x.globalAlpha = 1;
  }
}
/* الاستيراد: نفس مسار البرنامج (فيديو -> مكتبة الميديا، srt -> كليبات ترجمة) */
async function importPair(videoFile, srtFile, onMsg) {
  const say = m => { LAST.msg = m; if (onMsg) onMsg(m); };
  if (!videoFile || !srtFile) throw new Error("اختار ملف MP4 وملف SRT");
  const raw = await srtFile.text();
  const clean = stripRTL(raw);
  const removed = (raw.match(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g) || []).length;
  const cues = cueTimes(clean);
  const cleanFile = new File([clean], srtFile.name, { type: srtFile.type || "application/x-subrip" });
  say("بستورد الفيديو والترجمة…");
  if (typeof window.importFiles !== "function") throw new Error("مسار الاستيراد في البرنامج مش متاح");
  /* S معرّفة في app.js بـlet فمش على window — بنوصلها بالاسم مع حماية */
  const ST = (function () { try { return (typeof S !== "undefined" && S) ? S : null } catch (e) { return null } })();
  const before = { media: (ST && ST.media ? ST.media.length : 0), clips: (ST && ST.clips ? ST.clips.length : 0) };
  await window.importFiles([videoFile, cleanFile]);
  const after = { media: (ST && ST.media ? ST.media.length : 0), clips: (ST && ST.clips ? ST.clips.length : 0) };
  const v = ((ST && ST.media) || []).find(m => m && m.name === videoFile.name);
  LAST.video = videoFile.name; LAST.dur = v && v.dur ? +(+v.dur).toFixed(2) : 0; LAST.cues = cues.length;
  LAST.media = after.media - before.media; LAST.clips = after.clips - before.clips;
  const lastCue = cues.length ? cues[cues.length - 1].b : 0;
  const warn = [];
  if (!LAST.media) warn.push("الفيديو ماتضافش لمكتبة الميديا");
  if (cues.length && LAST.dur && lastCue > LAST.dur + .25) warn.push("آخر ترجمة عند " + lastCue.toFixed(1) + "ث أطول من الفيديو (" + LAST.dur + "ث)");
  if (!cues.length) warn.push("الـSRT مفيهوش ولا سطر ترجمة");
  say((LAST.media ? "الفيديو دخل المكتبة (" + LAST.dur + "ث). " : "") + (LAST.clips ? "اتضاف " + LAST.clips + " سطر ترجمة. " : "") + (removed ? "اتشالت " + removed + " علامة اتجاه مخفية من الترجمة." : "") + (warn.length ? " ⚠ " + warn.join(" · ") : ""));
  return { dur: LAST.dur, cues: cues.length, clips: LAST.clips, media: LAST.media, removed, warn };
}
function ui(h, ctx) {
  const p = ctx.get();
  const dirLbl = { l: "من اليمين للشمال", r: "من الشمال لليمين", u: "من تحت لفوق", d: "من فوق لتحت" };
  h.innerHTML = `
   <label class="ds-lab">المشهد الأول (صورة)</label><input class="ds-in" type="file" id="pmA" accept="image/*">
   <label class="ds-lab">المشهد التاني (صورة)</label><input class="ds-in" type="file" id="pmB" accept="image/*">
   <div class="ds-row" style="margin-top:6px">
     <div><label class="ds-lab">مدة الطية <b id="pmDurV">${(+p.dur || 1.6).toFixed(1)}ث</b></label><input type="range" id="pmDur" min="0.3" max="6" step="0.1" value="${+p.dur || 1.6}"></div>
     <div><label class="ds-lab">اتجاه الطية</label><select class="ds-in" id="pmDir">${Object.keys(dirLbl).map(k => `<option value="${k}" ${(p.dir || "l") === k ? "selected" : ""}>${dirLbl[k]}</option>`).join("")}</select></div>
   </div>
   <label class="ds-lab">قوة الظل <b id="pmShV">${(+p.shadow == null ? 1 : +p.shadow).toFixed(1)}</b></label><input type="range" id="pmSh" min="0" max="2" step="0.1" value="${+p.shadow == null ? 1 : +p.shadow}">
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="pmAdd">أضف للتايم لاين</button></div>
   <p class="ds-note" id="pmMorphSt">${p.a && p.b ? "الصورتين جاهزين — دوس «أضف للتايم لاين» وشوف الطية في البريفيو." : "حط صورتين، وظبّط المدة والاتجاه، وبعدها ضيفه على التايم لاين."}</p>
   <hr style="border:0;border-top:1px solid #ffffff1a;margin:10px 0">
   <label class="ds-lab">فيديو المشهد (chNN.mp4)</label><input class="ds-in" type="file" id="pmV" accept="video/mp4,video/*">
   <label class="ds-lab">الترجمة (chNN.srt)</label><input class="ds-in" type="file" id="pmS" accept=".srt,text/plain">
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn pri" id="pmGo">استورد على التايم لاين</button></div>
   <div class="ds-note" id="pmSt">${LAST.msg || "اختار ملفي المشهد من Papermorph، واللوحة بتنضّف الترجمة وتستوردهم على التايم لاين."}</div>
   <p class="ds-note" style="margin-bottom:0">الفيديو بيدخل مكتبة الميديا والترجمة بتتحوّل كليبات نص على التايم لاين. علامة U+200F اللي بتيجي من الـpipeline بتتشال قبل الاستيراد.</p>`;
  const st = h.querySelector("#pmSt"), v = h.querySelector("#pmV"), s = h.querySelector("#pmS"), go = h.querySelector("#pmGo");
  const morphSt = h.querySelector("#pmMorphSt");
  const durEl = h.querySelector("#pmDur"), durV = h.querySelector("#pmDurV");
  const shEl = h.querySelector("#pmSh"), shV = h.querySelector("#pmShV");
  const dirEl = h.querySelector("#pmDir");
  const readImg = (file, key) => {
   if (!file) return;
   const r = new FileReader();
   r.onload = () => { ctx.set({ [key]: r.result }); if (morphSt) morphSt.textContent = (key === "a" ? "المشهد الأول" : "المشهد التاني") + " اتظبط: " + file.name; };
   r.readAsDataURL(file);
  };
  const aEl = h.querySelector("#pmA"), bEl = h.querySelector("#pmB");
  if (aEl) aEl.onchange = () => readImg(aEl.files && aEl.files[0], "a");
  if (bEl) bEl.onchange = () => readImg(bEl.files && bEl.files[0], "b");
  if (durEl) durEl.oninput = () => { const d = +durEl.value; durV.textContent = d.toFixed(1) + "ث"; ctx.set({ dur: d }); };
  if (shEl) shEl.oninput = () => { const d = +shEl.value; shV.textContent = d.toFixed(1); ctx.set({ shadow: d }); };
  if (dirEl) dirEl.onchange = () => ctx.set({ dir: dirEl.value });
  const add = h.querySelector("#pmAdd");
  if (add) add.onclick = () => {
   const q = ctx.get();
   if (!q.a || !q.b) { if (morphSt) morphSt.textContent = "محتاج صورتين الأول (المشهد الأول والمشهد التاني)."; return; }
   try {
    const c = window.STCLIP && STCLIP.addToTimeline({ tool: ID, params: JSON.parse(JSON.stringify(q)), dur: Math.max(1, +q.dur || 1.6) });
    if (morphSt) morphSt.textContent = c ? "اتضاف على التايم لاين (" + (+q.dur || 1.6).toFixed(1) + "ث) — حرّك المؤشر على الكليب عشان تشوف الطية." : "مفيش مسار استوديو فاضي.";
   } catch (e) { if (morphSt) morphSt.textContent = "فشل: " + String(e.message || e); }
  };
  if (go) go.onclick = async () => {
   go.disabled = true;
   try {
    const r = await importPair(v.files && v.files[0], s.files && s.files[0], m => { if (st) st.textContent = m; });
    if (st) st.textContent = LAST.msg;
    if (r.clips) { try { if (window.buildTL) buildTL(); if (window.insp) insp(); if (window.req) req(); } catch (e) { } }
   } catch (e) { if (st) st.textContent = "فشل الاستيراد: " + String(e.message || e); }
   go.disabled = false;
  };
  void p;
}

 if (window.STC) STC.reg({
  id: ID, name: "Papermorph", cat: "أدوات", icon: (window.IG ? IG("film", 16) : "◆"),
  desc: "طية ورق بين صورتين (مورف) + استيراد مشهد Papermorph (MP4 + SRT) على التايم لاين",
  help: "فوق: حط صورتين وبينهم طية ورق — ظبّط المدة والاتجاه وقوة الظل ودوس «أضف للتايم لاين». تحت: استيراد مشهد Papermorph (MP4 + SRT) مع تنضيف علامات الاتجاه المخفية.",
  defaults: () => clone(DEF), size: size, render: render, ui: ui, destroy: function () { }
 });
 window.PAPERMORPH = { importPair, stripRTL, cueTimes, LAST };
})();
;
/* ==== st-alpha.js ==== */
/* ==========================================================
   st-alpha.js — طبقة شفافة لكل حركة برمجية (MOV بألفا / بديل PNG)
   كل عنصر متحرك (عدّاد، نبض رنين، كتابة بحث، …) بيطلع لوحده على ملف MOV
   بمقاسه بالظبط، فوق عنصره في كمتازيا. الحركة بتتخبز في الملف (مفيش render)،
   ولما الحركة تخلص الطبقة بتبقى شفافة تمامًا فيبان النص الأصلي القابل للتعديل
   اللي تحتها. البداية والمدة والسرعة لكل عنصر لوحده، والكساء (easing) متخبز.
   لو الترميز فشل، بنرجع PNG sequence جوه الـzip بدل الـMOV.
   ========================================================== */
(function(){
 const FPSD=30, MAXPX=24e6;   // سقف بكسلات لكل طبقة (يقلّل الـfps لو الحجم كبير)

 /* ---------- أدوات ---------- */
 function ss(){return window.SOCIALSIM||null}
 const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const lin=t=>Math.max(0,Math.min(1,t));
 const easeOf=n=>n==="linear"?lin:sm;
 const midY=L=>L.base-L.size*.36;
 const slug=s=>String(s||"layer").replace(/[^\w\u0600-\u06FF-]+/g,"_").slice(0,40);

 function pngBytes(cv){return new Promise((ok,no)=>cv.toBlob(b=>{if(!b)return no(new Error("toBlob"));const r=new FileReader();
  r.onload=()=>ok(new Uint8Array(r.result));r.onerror=()=>no(new Error("read"));r.readAsArrayBuffer(b)},"image/png"))}

 /* ---------- الرسم: نص بنفس مكان المعاينة بالظبط ---------- */
 function drawTxt(c,L,str){
  const S=ss();c.save();c.direction=(L.align==="right")?"rtl":"ltr";c.font=(L.weight||"600")+" "+L.size+"px "+(S?S.FONT:"sans-serif");
  c.fillStyle=L.color;c.textAlign=L.align||"left";c.textBaseline="middle";c.fillText(String(str==null?"":str),L.ax,midY(L));c.restore();
 }

 /* ---------- خطة الطبقات الشفافة ---------- */
 /* كل عنصر: {name, mode:'replace'|'cover', targets:[اسم الطبقة الثابتة], t0, span, speed, box, draw(c,t)} */
 function list(params,dur,W,H){
  const S=ss();if(!S||typeof S.layers!=="function")return [];
  const p=JSON.parse(JSON.stringify(params||{}));
  const kind=p.kind||"post", C=S.PLAT[p.platform]||S.PLAT.fb, fmt=S.fmt;
  const layers=S.layers(p,dur,W,H);
  const byName={};layers.forEach(L=>{byName[L.name]=L});
  const out=[];
  const padBox=(L,px)=>({x:L.cx-L.w/2-(px||8),y:L.cy-L.h/2-(px||6),w:L.w+(px||8)*2,h:L.h+(px||6)*2});
  const kAt=(t,e)=>{const rt=Math.max(0,Math.min(1,(t-(+p.reactT0||0))/Math.max(.2,+p.reactDur||1.6)));return e(rt)};

  if(kind==="post"&&(+p.reactAnim!==0)){
   const t0=Math.max(0,+p.reactT0||0), span=Math.max(.2,+p.reactDur||1.6);
   const statL=byName["stats"];
   if(statL){
    const e=easeOf(p.ease||"smooth");
    out.push({name:"عدّاد الأرقام",mode:"replace",targets:["stats"],t0,span,speed:1,box:padBox(statL,10),
     draw:(c,t)=>{const k=kAt(t,e),L=statL;
      const str=p.platform==="ig"?fmt(p.likes*k)+" إعجاب":fmt(p.likes*k)+"  ·  "+fmt(p.comments*k)+" تعليق  ·  "+fmt(p.shares*k)+" مشاركة";
      drawTxt(c,L,str)}});
   }
   const withNum=(p.platform==="x"||p.platform==="tt");
   if(withNum)C.act.forEach((a2,i)=>{
    const L=byName["act"+(i+1)];if(!L)return;
    const val=a2[0]==="heart"||a2[0]==="like"?p.likes:a2[0]==="comment"?p.comments:a2[0]==="eye"?p.likes*7:p.shares;
    const e=easeOf(p.ease||"smooth");
    out.push({name:"عدّاد "+(a2[1]||a2[0]),mode:"replace",targets:["act"+(i+1)],t0:t0+.07*(i+1),span,speed:1,box:padBox(L,8),
     draw:(c,t)=>{drawTxt(c,L,fmt(val*kAt(t,e)))}});
   });
  }

  if(kind==="search"){
   const L=byName["query"],q=String(p.query||"");
   if(L&&q.trim()){
    const cps=Math.max(1,+p.cps||9),n=[...q].length,span=Math.max(1/FPSD,n/cps),t0=Math.max(0,+p.t0||0);
    const rtl=p.dir!=="ltr",D=p.dark;
    out.push({name:"كتابة البحث",mode:"replace",targets:["query"],t0,span,speed:1,box:padBox(L,18),
     draw:(c,t)=>{
      const typed=Math.min(n,Math.floor(Math.max(0,t-t0)*cps)),shown=[...q].slice(0,typed).join("");
      drawTxt(c,L,shown);
      const w=(()=>{c.save();c.font=(L.weight||"600")+" "+L.size+"px "+S.FONT;const ww=c.measureText(shown).width;c.restore();return ww})();
      if(Math.floor(t*2.2)%2===0||typed<n){c.save();c.fillStyle=L.color;c.fillRect(rtl?L.ax-w-4:L.ax+w+3,midY(L)-L.size*.6,3,L.size*1.2);c.restore()}
     }});
   }
  }

  if(kind==="call"){
   const R=byName["rings"];
   const acc=(+p.acceptAt>0?+p.acceptAt:null);
   if(R){
    const rtl=p.dir!=="ltr",cx=W/2,cy=H*.36,r=170;
    out.push({name:"نبض الرنين",mode:"cover",targets:["rings"],t0:0,span:Math.min(dur,acc==null?dur:acc),speed:1,box:{x:R.x,y:R.y,w:R.w,h:R.h},
     draw:(c,t)=>{for(let i=0;i<3;i++){const ph=((t*.9+i/3)%1);c.strokeStyle="#6c8cff";c.globalAlpha=(1-ph)*.55;c.lineWidth=6;
      c.beginPath();c.arc(cx,cy,r+20+ph*190,0,7);c.stroke()}c.globalAlpha=1}});
   }
  }
  return out;
 }

 /* ---------- رندر إطار بإطار ---------- */
 function framesOf(ov,fps){
  let bw=Math.max(2,Math.ceil(ov.box.w)),bh=Math.max(2,Math.ceil(ov.box.h));
  const f=Math.max(1,Math.round(ov.span/ov.speed*fps));
  // لو الطبقة كبيرة: نرندر بمقاس أصغر والكامتازيا بتكبّرها (الحركة ناعمة والملف أخف)
  let q=1;
  while(bw*q*bh*q*f>MAXPX&&q>0.3)q=Math.max(0.3,q*0.72);
  if(q<1){bw=Math.max(2,Math.ceil(bw*q));bh=Math.max(2,Math.ceil(bh*q))}
  const cv=document.createElement("canvas");cv.width=bw;cv.height=bh;
  const c=cv.getContext("2d");c.direction="ltr";
  return {bw,bh,f,q,cv,c,render(i){
   c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,bw,bh);
   c.save();c.scale(q,q);c.translate(-ov.box.x,-ov.box.y);c.beginPath();c.rect(ov.box.x,ov.box.y,bw/q+2,bh/q+2);c.clip();
   try{ov.draw(c,ov.t0+(i/fps)*ov.speed)}catch(e){}
   c.restore();c.globalAlpha=1;return cv}};
 }

 async function encode(fr,ov,fps){
  const F=await FFIMP.load(()=>{});
  const dir="al"+Math.random().toString(36).slice(2,8);
  const o=dir+".mov";
  try{await F.createDir(dir)}catch(e){}
  try{
   for(let i=0;i<fr.f;i++){fr.render(i);const b=await pngBytes(fr.cv);await F.writeFile(dir+"/f"+String(i).padStart(4,"0")+".png",b)}
   const tryCodec=async(codec,args)=>{
    try{await F.deleteFile(o)}catch(e){}
    const rc=await F.exec(["-y","-framerate",String(fps),"-i",dir+"/f%04d.png"].concat(args,["-vendor","apl0","-an",o]));
    if(rc!==0)return null;
    try{const d=await F.readFile(o);return (d&&d.length)?d:null}catch(e){return null}
   };
   const pref=window.ALPHA_FORCE||"qtrle";
   const pr=()=>tryCodec("prores",["-c:v","prores_ks","-profile:v","4444","-pix_fmt","yuva444p10le"]);
   const qr=()=>tryCodec("qtrle",["-c:v","qtrle","-pix_fmt","argb"]);
   let bytes=null,codec=pref;
   if(pref==="qtrle"){bytes=await qr();if(!bytes){bytes=await pr();codec="prores"}}
   else{bytes=await pr();if(!bytes){bytes=await qr();codec="qtrle"}}
   return {bytes,codec};
  }finally{
   try{const L=await F.listDir(dir);for(const e of L)await F.deleteFile(dir+"/"+e.name).catch(()=>{})}catch(e){}
   try{await F.deleteDir(dir)}catch(e){}
   try{await F.deleteFile(o)}catch(e){}
  }
 }

 /* ---------- طبقة واحدة ---------- */
 async function layer(ov,fps){
  fps=Math.max(1,Math.round(fps||FPSD));
  const fr=framesOf(ov,fps);
  const t0=performance.now();
  const enc=await encode(fr,ov,fps);
  const ms=Math.round(performance.now()-t0);
  if(enc&&enc.bytes){
   return {name:ov.name,mode:ov.mode,codec:enc.codec,kind:enc.codec==="prores"?"mov-prores":"mov-qtrle",
    bytes:enc.bytes,w:fr.bw,h:fr.bh,frames:fr.f,fps:fps,fpsUsed:Math.round(fps*(fr.f/Math.max(1,ov.span/ov.speed))/fps),q:fr.q,
    dur:ov.span/ov.speed,t0:ov.t0,speed:ov.speed,ms,box:ov.box,ext:"mov"};
  }
  // بديل: PNG sequence
  const seq=[];
  for(let i=0;i<fr.f;i++){fr.render(i);seq.push(await pngBytes(fr.cv))}
  return {name:ov.name,mode:ov.mode,kind:"pngseq",frames:fr.f,fps,w:fr.bw,h:fr.bh,dur:ov.span/ov.speed,t0:ov.t0,
   speed:ov.speed,ms:Math.round(performance.now()-t0),box:ov.box,ext:"zip",seq};
 }


 /* ---------- تطبيق قواعد الطبقات على الخطة الثابتة ---------- */
 function apply(layers,made,ovs){
  for(const M of made){
   const o=(ovs||[]).find(x=>x.name===M.name)||{},tg=o.targets||[];
   for(const nm of tg){
    const ix=layers.findIndex(L=>L.name===nm);if(ix<0)continue;
    if(M.mode==="cover")layers.splice(ix,1);
    else layers[ix].t0=Math.max(+layers[ix].t0||0,M.t0+M.dur);
   }
  }
  return layers;
 }
 try{window.ALPHA={list,layer,apply,drawTxt,framesOf,version:1}}catch(e){}
})();
;
/* ==== st-export.js ==== */
/* ==========================================================
   st-export.js — مسار تصدير مشترك لكل أدوات الاستوديو
   من داخل أي أداة:
     1) تصدير مباشر MP4 كامل الإطار بمقاس التصدير نفسه (مفيش رندر صغير يتكبّر)
     2) تراكب بألفا حقيقية: ProRes 4444 MOV عبر ffmpeg.wasm،
        وبديل مضمون: تسلسل PNG مضغوط ZIP (lossless)
     3) نسخة كروما على أخضر موحّد (#00B140) بنفس المقاس
     4) حزمة كامتازيا (project.tscproj + طبقة المحتوى)
   أدوات التراكب (بتحترم الشفافية): موشن/طقس، شرائح أرقام، مقارنة رقمين،
   مجسمات 3D، شخصيات 3D، كارت. باقي الأدوات مشاهد كاملة الإطار.
   ========================================================== */
(function(){
 const FRAMES={auto:null,square:{w:1080,h:1080},reels:{w:1080,h:1920},wide:{w:1920,h:1080},reels4k:{w:2160,h:3840},wide4k:{w:3840,h:2160}};
 const LIST=[["auto","تلقائي"],["square","مربع 1080×1080"],["reels","ريلز 9:16"],["wide","عريض 16:9"],["reels4k","4K عمودي"],["wide4k","4K عريض"]];
 const GREEN="#00B140";
 const OVERLAY=new Set(["motion","datachips","datacmp","objects3d","char3d","card","toon2d","carousel3d"]);

 function sizeFor(tool,p,frame){
  if(frame&&FRAMES[frame])return {w:FRAMES[frame].w,h:FRAMES[frame].h};
  if(p&&p.frame&&FRAMES[p.frame])return {w:FRAMES[p.frame].w,h:FRAMES[p.frame].h};
  /* «تلقائي» لأداة مشهد كامل بيتبع مقاس المشروع نفسه، مش مقاس افتراضي ثابت —
     عشان لو المستخدم غيّر الكانفس لـ1080×1080 التصدير يخرج بنفس المقاس. */
  if(!frame||frame==="auto"){
   try{ if(!OVERLAY.has(tool&&tool.id)&&window.S&&+S.w>0&&+S.h>0) return {w:Math.round(+S.w),h:Math.round(+S.h)} }catch(e){}
  }
  try{return tool.size?tool.size(p):{w:1080,h:1080}}catch(e){return {w:1080,h:1080}}
 }
 /* نسخة من الإعدادات متظبطة على مقاس التصدير ووضع الرسم */
 function patched(p,tool,W,H,mode){
  let q;try{q=JSON.parse(JSON.stringify(p||{}))}catch(e){q=Object.assign({},p)}
  if("w" in q||"h" in q){q.w=W;q.h=H}
  if("aspect" in q)q.aspect=W>H*1.2?"16:9":H>W*1.2?"9:16":"1:1";
  /* إرشادات الأمان/الشبكة إرشادات شاشة بس — عمرها ما تدخل الملف المصدَّر */
  if("safe" in q)q.safe=0;
  if("fmt" in q)q.fmt=H>W*1.2?"story":W>H*1.2?"cover":"post";
  if(mode==="alpha"||mode==="qtrle"||mode==="chroma"){
   if("bgOn" in q)q.bgOn=0;
   if(tool.id==="motion"||tool.id==="carousel3d")q.alphaBg=1;
   if(tool.id==="objects3d"||tool.id==="char3d")q.transparentBg=1;
  }
  return q;
 }
 /* رندر فريم واحد بمقاس التصدير نفسه. mode=chroma بيركب على أخضر موحّد من الرندر الأصلي RGBA */
 function renderFrame(tool,q,dur,tt,W,H,mode,cache){
  cache=cache||{};
  let cv=cache.cv;if(!cv)cv=cache.cv=document.createElement("canvas");
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  tool.render(cv,q,tt,{dur});
  if(mode!=="chroma")return cv;
  let out=cache.out;if(!out)out=cache.out=document.createElement("canvas");
  if(out.width!==W||out.height!==H){out.width=W;out.height=H}
  const g=out.getContext("2d");g.clearRect(0,0,W,H);g.fillStyle=GREEN;g.fillRect(0,0,W,H);g.drawImage(cv,0,0);
  return out;
 }

 /* ---------- تطبيع الجهارة لكل الأدوات (EBU R128) ---------- */
 const NORM={on:true,lufs:-16,tp:-1.5};
 try{const _n=JSON.parse(localStorage.getItem("se_audio_norm")||"null");if(_n)Object.assign(NORM,_n)}catch(e){}
 function getNorm(){return Object.assign({},NORM)}
 function setNorm(o){Object.assign(NORM,o||{});try{localStorage.setItem("se_audio_norm",JSON.stringify(NORM))}catch(e){}return getNorm()}
 function kWeight(d,sr){
  const B1=[1.53512485958697,-2.69169618940638,1.19839281085285],A1=[-1.69065929318241,.73248077421585];
  const B2=[1,-2,1],A2=[-1.99004745483398,.99007225036621];
  const pass=(x,b,a)=>{const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;
   for(let i=0;i<x.length;i++){const v=b[0]*x[i]+b[1]*x1+b[2]*x2-a[0]*y1-a[1]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
   return y};
  return pass(pass(Float32Array.from(d),B1,A1),B2,A2);
 }
 function measureLufs(buf){
  const ch=buf.numberOfChannels,sr=buf.sampleRate;let sum=0,peak=0,act=0,tot=0;
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);const w=kWeight(d,sr);
   let ms=0;for(let i=0;i<w.length;i++)ms+=w[i]*w[i];sum+=ms/w.length;
   for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>peak)peak=a;if(a>0.003)act++}
   tot+=d.length}
  return {lufs:+( -0.691+10*Math.log10(sum||1e-12)).toFixed(2),peakDb:+(20*Math.log10(peak||1e-9)).toFixed(2),
   active:+(act/Math.max(1,tot)).toFixed(3)};
 }
 async function normaliseBuf(buf){
  const m=measureLufs(buf);
  if(!NORM.on)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false};
  /* مادة متقطعة (ضربات صوت بين سكوت): التطبيع بيحسب الجهارة على طول الملف، فبيرفع الضربات
     لحد +24 dB. بنسيبها على الميكس اللي الأداة ظبطته. */
  if(m.active<0.2)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false,reason:"sparse"};
  /* ميكس فاضي أو شبه فاضي: مفيش حاجة تتظبط، وممنوع نرفع أرضية ضوضاء بـ+100 dB */
  if(!isFinite(m.lufs)||m.lufs<-60)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false};
  let g=NORM.lufs-m.lufs;
  if(g>24)g=24;
  const peakAfter=m.peakDb+g;
  if(peakAfter>NORM.tp)g-=(peakAfter-NORM.tp);
  if(!isFinite(g))g=0;
  const lin=Math.pow(10,g/20);
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(buf.numberOfChannels,buf.length,buf.sampleRate);
  const out=oc.createBuffer(buf.numberOfChannels,buf.length,buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++){const s=buf.getChannelData(c),d=out.getChannelData(c);
   for(let i=0;i<s.length;i++){const v=s[i]*lin;d[i]=v>1?1:(v<-1?-1:v)}}
  /* ليميتر نظر للأمام: بيسمح للجهارة الكلية توصل الهدف وpeak يفضل تحت السقف */
  const limitPass=(b2,ceilDb)=>{
   const ceil=Math.pow(10,ceilDb/20),ch2=b2.numberOfChannels,n2=b2.length,sr2=b2.sampleRate;
   const env=new Float32Array(n2);
   const rel=Math.exp(-1/(0.10*sr2));
   let gg=1;
   for(let i=0;i<n2;i++){
    let pk=0;for(let c=0;c<ch2;c++){const v=Math.abs(b2.getChannelData(c)[i]);if(v>pk)pk=v}
    const need=pk>ceil?ceil/pk:1;
    gg=need<gg?need:gg*rel+(1-rel);
    env[i]=gg;
   }
   const L=Math.max(1,Math.round(0.006*sr2));
   for(let i=0;i<n2;i++){let mn=1;const e=Math.min(n2,i+L);for(let k=i;k<e;k++)if(env[k]<mn)mn=env[k];env[i]=mn}
   let reduced=0;
   for(let c=0;c<ch2;c++){const d=b2.getChannelData(c);for(let i=0;i<n2;i++){if(env[i]<1)reduced=1;d[i]*=env[i]}}
   return reduced;
  };
  let m2=measureLufs(out);
  /* ٠.٨ تحت السقف: الترميز النهائي (AAC/MP3) بيطلع فوق الـwav بحوالي ٠.٦ dB
     لما المادة فيها موسيقى، فالسقف بيتظبط عشان الملف المسلَّم يفضل تحت الهدف */
  const limCeil=NORM.tp-0.8;
  if(m2.peakDb>limCeil+0.05||m2.lufs<NORM.lufs-0.3){
   limitPass(out,limCeil);
   m2=measureLufs(out);
   const extra=NORM.lufs-m2.lufs;
   if(extra>0.2){
    const lin2=Math.pow(10,extra/20);
    for(let c=0;c<buf.numberOfChannels;c++){const d=out.getChannelData(c);for(let i=0;i<d.length;i++){const v=d[i]*lin2;d[i]=v>1?1:(v<-1?-1:v)}}
    limitPass(out,limCeil);
    m2=measureLufs(out);
   }
  }
  return {buf:out,lufs:m2.lufs,peakDb:m2.peakDb,gainDb:+g.toFixed(2),applied:true,limited:true};
 }

 /* MP4 فيديو + WAV → MP4 بصوت AAC. للبلايدرات اللي مفيهاش AudioEncoder. */
 async function muxAudio(blob,audioBuf){
  const F=await FFIMP.load(()=>{});
  const dir="mx"+Math.random().toString(36).slice(2,8),vi=dir+"/v.mp4",ai=dir+"/a.wav",o=dir+"/out.mp4";
  try{await F.createDir(dir)}catch(e){}
  try{
   await F.writeFile(vi,new Uint8Array(await blob.arrayBuffer()));
   await F.writeFile(ai,wavFromBuffer(audioBuf));
   const rc=await F.exec(["-y","-i",vi,"-i",ai,"-c:v","copy","-c:a","aac","-b:a","128k","-movflags","+faststart",o]);
   if(rc!==0)throw new Error("ffmpeg mux rc "+rc);
   const d=await F.readFile(o);
   if(!d||!d.length)throw new Error("mux empty");
   const b=new Blob([d.buffer],{type:"video/mp4"});
   try{b.__audio="aac"}catch(e){}
   return b;
  }finally{
   for(const p of [vi,ai,o]){try{await F.deleteFile(p)}catch(e){}}
   try{await F.deleteDir(dir)}catch(e){}
  }
 }
 async function encodeMp4(frameAt,W,H,fps,total,onProg,audioBuf){
  if(!(window.VideoEncoder&&window.VideoFrame&&typeof Mp4Muxer!=="undefined"))throw new Error("التصدير السريع مش مدعوم في المتصفح ده");
  const bitrate=Math.round(Math.min(80e6,Math.max(6e6,W*H*fps*.18)));
  const codec=await pickCodecKind("avc",W,H,fps,bitrate);
  if(!codec)throw new Error("المتصفح مش قادر يشفّر H.264 بمقاس "+W+"×"+H);
  let audio=null,SND_AUDIO_STATE=null;
  if(audioBuf){try{const n=await normaliseBuf(audioBuf);audio=n.buf}catch(e){audio=null}}
  /* هل المتصفح بيقدر يشفّر AAC؟ لو لأ، منعلنش تراك صوت فاضي خالص، وبنسلّم البافر
     للـffmpeg يركّبه (نفس محرك ffmpeg.wasm المستخدم في الألفا). */
  let aacOk=false;
  if(audio&&window.AudioEncoder){
   try{
    if(AudioEncoder.isConfigSupported){
     const sup=await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate,bitrate:128000});
     aacOk=!!(sup&&sup.supported);
    }else aacOk=true;
   }catch(e){aacOk=false}
  }
  if(audio&&!aacOk)SND_AUDIO_STATE="needsMux";
  const muxCfg={target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:"avc",width:W,height:H,frameRate:fps},fastStart:"in-memory"};
  if(aacOk&&audio)muxCfg.audio={codec:"aac",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate};
  const muxer=new Mp4Muxer.Muxer(muxCfg);
  let err=null,ae=null;
  if(muxCfg.audio){
   ae=new AudioEncoder({output:(ch,m)=>{try{muxer.addAudioChunk(ch,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
   try{ae.configure({codec:"mp4a.40.2",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate,bitrate:128000})}
   catch(e){ae=null;audio=null;SND_AUDIO_STATE="unsupported"}
  }const ve=new VideoEncoder({output:(ch,m)=>{try{muxer.addVideoChunk(ch,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
  ve.configure({codec,width:W,height:H,bitrate,framerate:fps});
  for(let i=0;i<total;i++){
   const cv=await frameAt(i/fps);
   const vf=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
   ve.encode(vf,{keyFrame:i%(fps*2)===0});vf.close();
   if(onProg)onProg((i+1)/total);
   while(ve.encodeQueueSize>8)await new Promise(r=>setTimeout(r,16));
   if(err)break;
  }
  if(err){try{ve.close()}catch(e){}throw err}
  try{await ve.flush()}catch(e){try{ve.close()}catch(e2){}throw e}
  try{ve.close()}catch(e){}
  if(ae&&audio){
   const chs=audio.numberOfChannels,sr=audio.sampleRate,n=audio.length,data=[];
   for(let c=0;c<chs;c++)data.push(audio.getChannelData(c));
   const CH=4800;
   for(let off=0;off<n;off+=CH){
    const len=Math.min(CH,n-off),inter=new Float32Array(len*chs);
    for(let i=0;i<len;i++)for(let c=0;c<chs;c++)inter[i*chs+c]=data[c][off+i];
    const ad=new AudioData({format:"f32",sampleRate:sr,numberOfFrames:len,numberOfChannels:chs,timestamp:Math.round(off/sr*1e6),data:inter});
    ae.encode(ad);ad.close();
   }
   try{await ae.flush()}catch(e){}
   try{ae.close()}catch(e){}
  }
  muxer.finalize();
  const blob=new Blob([muxer.target.buffer],{type:"video/mp4"});
  try{blob.__audio=SND_AUDIO_STATE||(audio?"aac":null)}catch(e){}
  if(audio&&SND_AUDIO_STATE==="needsMux")try{blob.__audioBuf=audio}catch(e){}
  return blob;
 }

 /* PNG lossless لكل فريم بمقاس التصدير (الأساس لألفا الحقيقية) */
 /* toBlob بيعمل بلوك على كنفس أدوات الـ3D (WebGL) — اتقاس: 15 فريم وقفوا أكتر من 40 ثانية
   من غير رجوع، بينما toDataURL خلّص نفس الـ15 فريم في 7.4 ثانية. فبنقرأ الـPNG من dataURL. */
function pngBytes(cv){
  const u=cv.toDataURL("image/png"),i=u.indexOf(",");
  if(i<0)throw new Error("png");
  const bin=atob(u.slice(i+1)),arr=new Uint8Array(bin.length);
  for(let k=0;k<bin.length;k++)arr[k]=bin.charCodeAt(k);
  return Promise.resolve(arr);
 }

 async function zipOf(files){
  if(typeof TSCZ!=="undefined")return TSCZ(files);
  throw new Error("وحدة الضغط (zip) مش متاحة");
 }

 /* AudioBuffer → WAV 16-bit، عشان ffmpeg.wasm يقدر يحط الصوت في MOV الألفا */
 function wavFromBuffer(buf){
  const ch=buf.numberOfChannels,sr=buf.sampleRate,n=buf.length;
  const bytes=new Uint8Array(44+n*ch*2),dv=new DataView(bytes.buffer);
  const w=(o,s)=>{for(let i=0;i<s.length;i++)bytes[o+i]=s.charCodeAt(i)};
  w(0,"RIFF");dv.setUint32(4,36+n*ch*2,true);w(8,"WAVE");w(12,"fmt ");dv.setUint32(16,16,true);
  dv.setUint16(20,1,true);dv.setUint16(22,ch,true);dv.setUint32(24,sr,true);dv.setUint32(28,sr*ch*2,true);
  dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);w(36,"data");dv.setUint32(40,n*ch*2,true);
  const data=[];for(let c=0;c<ch;c++)data.push(buf.getChannelData(c));
  let o=44;
  for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const v=Math.max(-1,Math.min(1,data[c][i]));dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2}
  return bytes;
 }
 /* تراكب ألفا: ProRes 4444 (أو qtrle) عبر ffmpeg.wasm، ولو فشل تسلسل PNG lossless */
 async function encodeAlpha(tool,q,W,H,fps,total,dur,onProg,audioBuf,skipFF,tmo,preferQtrle){
  const cache={};
  const framePng=async i=>{if(tool.primeOne)try{await tool.primeOne(q,i/fps)}catch(e){}return pngBytes(renderFrame(tool,q,dur,i/fps,W,H,"alpha",cache))};
  /* مسار ffmpeg كله محدد بمهلة واحدة: بعض أدوات الـ3D بتعلّق الترميز (ProRes) من غير أي خطأ،
     فبعد المهلة بنسيبها ونرجع تسلسل PNG بشفافية كاملة — الزرار بيرجع بحاجة شغالة بدل ما يعلّق. */
  const _ff=async()=>{
   const F=await FFIMP.load(()=>{});
   if(!F)return null;
   const dir="se"+Math.random().toString(36).slice(2,8),o=dir+".mov";
   try{await F.createDir(dir)}catch(e){}
   try{
    for(let i=0;i<total;i++){await F.writeFile(dir+"/f"+String(i).padStart(4,"0")+".png",await framePng(i));if(onProg)onProg((i+1)/total*.8)}
    let haveAudio=false;
    if(audioBuf){try{await F.writeFile(dir+"/a.wav",wavFromBuffer(audioBuf));haveAudio=true}catch(e){haveAudio=false}}
    const tryC=async args=>{try{await F.deleteFile(o)}catch(e){}
     const ins=["-y","-framerate",String(fps),"-i",dir+"/f%04d.png"];
     if(haveAudio)ins.push("-i",dir+"/a.wav");
     const tail=haveAudio?["-c:a","pcm_s16le","-vendor","apl0",o]:["-vendor","apl0","-an",o];
     const rc=await F.exec(ins.concat(args,tail));
     if(rc!==0)return null;
     try{const d=await F.readFile(o);return d&&d.length?d:null}catch(e){return null}};
    /* qtrle أسرع ~٢.٤ مرة من ProRes 4444 في ffmpeg.wasm (اتقاس: 353 مللي مقابل 843 مللي
       لـ١٥ فريم 720×720) والملف أكبر ~١.٥ مرة. لو المستخدم طلب «سريع» بنقدّمه. */
    const tryProres=()=>tryC(["-c:v","prores_ks","-profile:v","4444","-pix_fmt","yuva444p10le"]);
    const tryQtrle=()=>tryC(["-c:v","qtrle","-pix_fmt","argb"]);
    let bytes=null,codec="";
    if(preferQtrle){bytes=await tryQtrle();codec="qtrle";if(!bytes){bytes=await tryProres();codec="prores4444"}}
    else{bytes=await tryProres();codec="prores4444";if(!bytes){bytes=await tryQtrle();codec="qtrle"}}
    return bytes?{bytes,codec,haveAudio}:null;
   }finally{
    try{const L=await F.listDir(dir);for(const e of L){try{await F.deleteFile(dir+"/"+e.name)}catch(x){}}}catch(e){}
    try{await F.deleteDir(dir)}catch(e){}try{await F.deleteFile(o)}catch(e){}
   }
  };
  if(!skipFF){
   try{
    const r=await Promise.race([_ff().catch(()=>null),new Promise(res=>setTimeout(()=>res(null),tmo||22000))]);
    if(r&&r.bytes){if(onProg)onProg(1);return {blob:new Blob([r.bytes.buffer],{type:"video/quicktime"}),ext:"mov",codec:r.codec,audio:!!r.haveAudio}}
   }catch(e){}
  }
  const files=[];
  for(let i=0;i<total;i++){files.push({name:"f"+String(i).padStart(4,"0")+".png",data:await framePng(i)});if(onProg)onProg((i+1)/total)}
  files.push({name:"README.txt",data:new TextEncoder().encode("PNG sequence, full alpha - "+W+"x"+H+" @ "+fps+"fps, "+total+" frames. Import into Camtasia as an image sequence.")});
  return {blob:await zipOf(files),ext:"zip",codec:"pngseq"};
 }
 async function exportVideo(tool,p,frame,onProg){
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(120,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  const q=patched(p,tool,W,H,"full"),cache={};
  let ab=null;try{if(tool.audioTrack)ab=await tool.audioTrack(q)}catch(e){}
  if(!ab)try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)ab=await SND.exportBuffer(dur)}catch(e){}
  const frameFull=async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"full",cache)};
  let blob=await encodeMp4(frameFull,W,H,fps,total,onProg,ab);
  if(blob.__audio==="needsMux"){try{blob=await muxAudio(blob,blob.__audioBuf)}catch(e){try{blob.__audio="muxfail"}catch(_){}}}
  await deliverBlob(blob,"mp4");
  return {W,H,bytes:blob.size,frames:total,ext:"mp4",audio:!!ab,audioState:blob.__audio||null};
 }

 async function exportOverlay(tool,p,frame,mode,onProg){
  if(!OVERLAY.has(tool.id))throw new Error("الأداة دي مشهد كامل — استخدم تصدير MP4");
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(60,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  if(mode==="alpha"||mode==="qtrle"){
   const q=patched(p,tool,W,H,"alpha");
   let abA=null;try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)abA=await SND.exportBuffer(dur)}catch(e){}
   /* أدوات الـ3D: ترميز ffmpeg بيعمل بلوك على الـmain thread (اتأكد بالقياس)، فبنمشي
      على تسلسل PNG بشفافية كاملة على طول — بيرجع في ثواني ومضمون. */
   /* char3d: ffmpeg بيعلّق في الترميز حتى بعد إصلاح pngBytes (اتقاس: 26 ثانية لحد المهلة)
      فبيمشي على تسلسل PNG بشفافية كاملة على طول — بيرجع في 7.4 ثانية. objects3d بيرجع ProRes عادي. */
   const r=await encodeAlpha(tool,q,W,H,fps,total,dur,onProg,abA,false,null,mode==="qtrle");
   await deliverBlob(r.blob,r.ext);
   return {W,H,ext:r.ext,codec:r.codec,bytes:r.blob.size,audio:!!r.audio,audioState:r.audio?"pcm":null};
  }
  const q=patched(p,tool,W,H,"chroma"),cache={};
  let abC=null;try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)abC=await SND.exportBuffer(dur)}catch(e){}
  const frameCh=async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"chroma",cache)};
  let blob=await encodeMp4(frameCh,W,H,fps,total,onProg,abC);
  if(blob.__audio==="needsMux"){try{blob=await muxAudio(blob,blob.__audioBuf)}catch(e){try{blob.__audio="muxfail"}catch(_){}}}
  await deliverBlob(blob,"mp4");
  return {W,H,ext:"mp4",codec:"h264-chroma",bytes:blob.size,audio:!!abC,audioState:blob.__audio||null};
 }

 async function exportCamtasia(tool,p,frame,onProg){
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(60,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  const overlay=OVERLAY.has(tool.id);
  const name=(tool.id||"tool")+"-"+W+"x"+H;
  let blob,ext;
  if(overlay){
   const q=patched(p,tool,W,H,"alpha");
   const r=await encodeAlpha(tool,q,W,H,fps,total,dur,q2=>onProg&&onProg(q2*.9),null,false,60000+total*1500);
   if(r.ext!=="mov"){await deliverBlob(r.blob,"zip");return {W,H,ext:"zip",codec:"pngseq",bytes:r.blob.size,note:"png-sequence-fallback"}}
   blob=r.blob;ext="mov";
  }else{
   const q=patched(p,tool,W,H,"full"),cache={};
   blob=await encodeMp4(async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"full",cache)},W,H,fps,total,q2=>onProg&&onProg(q2*.9));ext="mp4";
  }
  if(typeof tscProject!=="function")throw new Error("مولّد مشروع كامتازيا مش متاح");
  const proj=tscProject({W,H,fps,dur,name,ext,hasAudio:false});
  const files=[
   {name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))},
   {name:"media/"+name+"."+ext,data:new Uint8Array(await blob.arrayBuffer())},
   {name:"README.txt",data:new TextEncoder().encode("Goby mon — حزمة كامتازيا من أداة: "+(tool.name||tool.id)+"\nالمقاس: "+W+"x"+H+" @ "+fps+"fps\nافتح project.tscproj في Camtasia.\n"+(overlay?"الطبقة MOV بألفا حقيقية (ProRes 4444 أو qtrle).\n":""))}
  ];
  const z=await zipOf(files);
  await deliverBlob(z,"zip");
  return {W,H,ext:"zip",layer:ext,bytes:z.size};
 }

 try{window.STEXPORT={FRAMES,LIST,GREEN,OVERLAY,sizeFor,patched,renderFrame,exportVideo,exportOverlay,exportCamtasia,getNorm,setNorm,measureLufs,normaliseBuf,encodeMp4,version:2}}catch(e){}
})();
;
/* ==== st-tsc.js ==== */
/* ==========================================================
   st-tsc.js — «مشروع كمتازيا بطبقات» لمحاكي السوشيال
   بيصدّر zip فيه project.tscproj + media/: كل عنصر باين في اللقطة على تراك لوحده،
   والنصوص كليبات نص حقيقية قابلة للتعديل في كمتازيا، والصور ملفات منفصلة.
   الأبعاد والتوقيتات بتتحسب من نفس اللي المعاينة بترسمه، فالمكان مطابق.
   ========================================================== */
(function(){
 const LAYER_ID="tsclayers";
 function on(){try{const p=JSON.parse(localStorage.getItem("goby.exprof")||"null");return !!(p&&p.id===LAYER_ID)}catch(e){return false}}
 function socialClip(){
  const cl=(typeof S!=="undefined"&&S&&S.clips)?S.clips:[];
  const ok=c=>c&&c.type==="studio"&&c.st&&c.st.tool==="socialsim";
  const sel=cl.find(c=>c.id===S.sel&&ok(c));if(sel)return sel;
  const all=cl.filter(ok);return all.length?all[all.length-1]:null;
 }
 const hex=h=>{const m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(h||"").trim());if(!m)return{r:1,g:1,b:1,a:1};
  const v=parseInt(m[1],16);return{r:((v>>16)&255)/255,g:((v>>8)&255)/255,b:(v&255)/255,a:m[2]?parseInt(m[2],16)/255:1}};

 function framePlate(clip,t){
  const cv=document.createElement("canvas");cv.width=Math.round(S.w);cv.height=Math.round(S.h);
  const keep=S.clips;S.clips=keep.filter(x=>x!==clip);
  try{draw(cv.getContext("2d"),t,S.w,S.h,1)}catch(e){}
  finally{S.clips=keep}
  return cv;
 }
 function plate(L,PS){
  const w=Math.max(1,Math.ceil(L.w*PS)),h=Math.max(1,Math.ceil(L.h*PS));
  const cv=document.createElement("canvas");cv.width=w;cv.height=h;
  const c=cv.getContext("2d");c.direction="ltr";c.scale(PS,PS);c.translate(-L.x,-L.y);
  try{L.paint(c)}catch(e){}
  return cv;
 }

 function project(o){
  const F=o.F,W=o.W,H=o.H,clips=o.clips;
  const meta={WinSubProjectDisplayName:"",clipSpeedAttribute:false,effectApplied:"none"};
  let nid=10;const nxt=()=>++nid;
  const bin=[],files=[],names=new Map();
  const addImg=(name,cv)=>{if(names.has(name))return names.get(name);
   const id=bin.length+1;names.set(name,id);
   bin.push({id,src:"media/"+name,rect:[0,0,cv.width,cv.height],lastMod:"20260101T000000",
    sourceTracks:[{range:[0,1],type:1,editRate:10000000,trackRect:[0,0,cv.width,cv.height],sampleRate:0,bitDepth:8,numChannels:0,integratedLUFS:100.0,peakLevel:-1.0,metaData:""}]});
   files.push({name:"media/"+name,cv});return id};
  const addVid=(name,w,h)=>{if(names.has(name))return names.get(name);
   const id=bin.length+1;names.set(name,id);
   bin.push({id,src:"media/"+name,rect:[0,0,Math.max(2,Math.round(w)),Math.max(2,Math.round(h))],lastMod:"20260101T000000",
    sourceTracks:[{range:[0,1],type:1,editRate:10000000,trackRect:[0,0,Math.max(2,Math.round(w)),Math.max(2,Math.round(h))],sampleRate:0,bitDepth:8,numChannels:0,integratedLUFS:100.0,peakLevel:-1.0,metaData:""}]});
   return id};
  const nt=clips.reduce((m,c)=>Math.max(m,c.track+1),0);
  const T=[];for(let i=0;i<nt;i++)T.push([]);
  const end=Math.max.apply(null,clips.map(c=>c.start+c.dur));
  for(const c of clips.slice().sort((a,b)=>(a.track-b.track)||(a.start-b.start))){
   const s=Math.round(c.start*F),d=Math.max(1,Math.round(c.dur*F));
   const par={translation0:c.x||0,translation1:c.y||0,scale0:c.scale==null?1:c.scale,scale1:c.scale==null?1:c.scale,opacity:c.opacity==null?1:c.opacity};
   const com=()=>({effects:[],start:s,duration:d,mediaStart:0,mediaDuration:d,scalar:1,metadata:Object.assign({},meta),animationTracks:{}});
   let m;
   if(c.type==="text"){
    const col=hex(c.color);
    m={id:nxt(),_type:"Callout",
     def:{kind:"remix",shape:"text",style:"basic",height:Math.max(24,Math.round(c.h)),width:Math.max(24,Math.round(c.w)),
      "line-spacing":0.0,"word-wrap":1.0,"horizontal-alignment":"center","vertical-alignment":"center","resize-behavior":"resizeText",
      text:String(c.text==null?"":c.text),
      font:{"color-blue":col.b,"color-green":col.g,"color-red":col.r,size:Math.max(6,Math.round(c.size*10)/10),tracking:0.0,name:"Arial",weight:"Regular"}},
     attributes:{autoRotateText:true},parameters:par,...com()};
    m.mediaStart=0;
   }else if(c.type==="video"){
    const sid=addVid(c.file,c.pxw,c.pxh);
    m={id:nxt(),_type:"IMFile",src:sid,trackNumber:0,trimStartSum:0,
     attributes:{ident:String(c.file).replace(/\.(mov|zip|mp4)$/i,"")},parameters:par,...com()};
    m.mediaStart=0;m.mediaDuration=Math.max(1,Math.round(c.mediaFrames||d));
    m.scalar=c.speed==null?1:c.speed;
   }else{
    const sid=addImg(c.file,c.cv);
    m={id:nxt(),_type:"IMFile",src:sid,trackNumber:0,trimStartSum:0,
     attributes:{ident:String(c.file).replace(/\.png$/i,"")},parameters:par,...com()};
    m.mediaStart=0;m.mediaDuration=1;
   }
   T[c.track].push(m);
  }
  const ta=i=>({ident:"Track "+(i+1),audioMuted:false,videoHidden:false,magnetic:false,matte:0,metadata:{IsLocked:"False",trackHeight:"48"}});
  return {proj:{title:"Goby mon — محاكي سوشيال",description:"",author:"",targetLoudness:-18.0,shouldApplyLoudnessNormalization:true,
    videoFormatFrameRate:F,audioFormatSampleRate:44100,width:W,height:H,version:"3.0",editRate:F,
    authoringClientName:{name:"Camtasia",platform:"Mac",version:"2019.0.9"},
    sourceBin:bin,
    timeline:{id:3,sceneTrack:{scenes:[{duration:end,title:"",type:"",csml:{tracks:T.map((ms,i)=>({trackIndex:i,medias:ms}))}}]},
     trackAttributes:T.map((_,i)=>ta(i)),
     captionAttributes:{enabled:true,fontName:"Arial",fontSize:64,backgroundColor:[0,0,0,191],foregroundColor:[255,255,255,255],lang:"en",alignment:0,defaultFontSize:true,opacity:0.5,backgroundEnabled:true,backgroundOnlyAroundText:true},
     backgroundColor:[0,0,0,255]},
    metadata:{CanvasZoom:100,Date:"2026-01-01 12:00:00 AM",IsAutoSave:"0",Language:"ENU",ProjectDimensionsChanged:"0"}},
   files};
 }

 function check(proj,files,medias){
  const errs=[];
  const bin=proj.sourceBin||[];
  const bids=new Set();bin.forEach(b=>{if(bids.has(b.id))errs.push("id مصدر مكرر: "+b.id);bids.add(b.id)});
  const have=new Set(files.map(f=>f.name));if(medias)medias.forEach(n=>have.add(n));
  bin.forEach(b=>{if(!have.has(b.src))errs.push("ملف ناقص: "+b.src)});
  const tracks=proj.timeline.sceneTrack.scenes[0].csml.tracks;
  if(!tracks.length)errs.push("مفيش تراكات");
  const cids=new Set();
  tracks.forEach(t=>t.medias.forEach(m=>{
   if(cids.has(m.id))errs.push("id كليب مكرر: "+m.id);cids.add(m.id);
   if(!(m.duration>0))errs.push("كليب بدون مدة");
   if(m._type==="Callout"){if(!m.def||typeof m.def.text!=="string")errs.push("كليب نص بدون نص");if(!m.def.font||!m.def.font.name)errs.push("كليب نص بدون خط")}
   if(m._type==="IMFile"&&!bids.has(m.src))errs.push("كليب صورة بدون مصدر");
  }));
  return errs;
 }

 async function build(){
  try{
   /* رسالة واحدة بدل اتنين: الموديول بيتحمّل عند الطلب، فـ«مش محمّل» كانت مضلّلة —
      المشكلة الحقيقية إن المشروع مفيهوش كليب محاكي سوشيال. */
   const clip=socialClip();
   if(!clip){toast("البروفايل ده بيشتغل على كليب «محاكي سوشيال» — ضيف الكليب على التايم لاين الأول");return}
   if(!window.SOCIALSIM||typeof SOCIALSIM.layers!=="function"){
    try{if(window.STU&&STU.loadTool)await STU.loadTool("socialsim")}catch(e){}
    if(!window.SOCIALSIM||typeof SOCIALSIM.layers!=="function"){toast("مش قادر أحمّل محاكي السوشيال — افتح الأداة من الاستوديو مرة واحدة وجرّب تاني");return}
   }
   toast("بجهّز مشروع كمتازيا بطبقات…");
   const W=Math.round(S.w),H=Math.round(S.h),F=FPS();
   const size={w:clip.st.w||1080,h:clip.st.h||1080};
   const dw=((clip.p&&clip.p.w)||.6)*W, dh=dw*size.h/size.w;
   const left=(((clip.p&&clip.p.x!=null)?clip.p.x:.5)*W)-dw/2;
   const top=(((clip.p&&clip.p.y!=null)?clip.p.y:.5)*H)-dh/2;
   const sc=dw/size.w;
   const dur=Math.max(.5,clip.dur||5);
   const params=JSON.parse(JSON.stringify(clip.st.params||{}));
   const layers=SOCIALSIM.layers(params,dur,size.w,size.h);
   if(!layers.length){toast("مفيش عناصر أتصدّرها");return}
   // ===== طبقات شفافة للحركات البرمجية (MOV بألفا) =====
   let ovs=[],made=[];
   try{ovs=(window.ALPHA&&ALPHA.list)?ALPHA.list(params,dur,size.w,size.h):[]}catch(e){}
   if(ovs.length){
    /* نقصّ طبقة الحركة عند مدة العنصر — مفيش طبقة تعدّي نهاية المشهد */
    ovs=ovs.filter(o=>o&&(+o.t0||0)<dur);
    ovs.forEach(o=>{o.span=Math.max(1/F,Math.min(+o.span||dur,(dur-(+o.t0||0))))});
    for(let i=0;i<ovs.length;i++){
     try{toast("طبقة حركة "+(i+1)+"/"+ovs.length+": "+ovs[i].name+"…")}catch(_){}
     try{made.push(await ALPHA.layer(ovs[i],F))}catch(e){try{toast("طبقة الحركة فشلت: "+ovs[i].name)}catch(_){}}
    }
    if(window.ALPHA&&ALPHA.apply)ALPHA.apply(layers,made,ovs);
   }
   const PS=Math.min(2.5,Math.max(1,sc));
   const clips=[];
   const totalDur=Math.max(S.dur||0,clip.start+dur);
   const bg=framePlate(clip,clip.start+Math.min(.7,dur));
   clips.push({track:0,type:"image",file:"bg.png",cv:bg,x:0,y:0,scale:1,opacity:1,start:0,dur:totalDur});
   let tr=1,n=0;
   for(const L of layers){
    const t0=Math.max(0,Math.min(dur-1/F,L.t0||0)), t1=(L.t1==null?dur:Math.min(dur,L.t1));
    if(t1<=t0+1e-6)continue;
    const du=Math.max(1/F,t1-t0);
    if(du<1/F)continue;
    if(L.type==="text"){
     if(!String(L.text||"").trim())continue;
     clips.push({track:tr++,type:"text",text:L.text,
      w:L.w*sc,h:L.h*sc,size:L.size*sc,color:L.color,
      x:left+L.cx*sc-W/2,y:top+L.cy*sc-H/2,
      start:clip.start+t0,dur:du,opacity:hex(L.color).a});
    }else{
     const cv=plate(L,PS);n++;
     clips.push({track:tr++,type:"image",file:"layer"+String(n).padStart(2,"0")+".png",cv,
      x:left+(L.x+L.w/2)*sc-W/2,y:top+(L.y+L.h/2)*sc-H/2,
      scale:(L.w*sc)/cv.width,start:clip.start+t0,dur:du,opacity:1});
    }
   }
   // ===== كليبات طبقات الحركة فوق عناصرها =====
   const alphaFiles=[],medias=[],alphaInfo=[];
   for(let i=0;i<made.length;i++){
    const M=made[i],nm="alpha_"+String(i+1).padStart(2,"0");
    const bw=Math.max(2,Math.ceil(M.box.w)),bh=Math.max(2,Math.ceil(M.box.h));
    const cx=(M.box.x+M.box.w/2)*sc+left, cy=(M.box.y+M.box.h/2)*sc+top;
    const durW=Math.max(1/F,Math.min(M.dur,Math.max(0,dur-(M.t0||0))));
    alphaInfo.push({layer:nm,name:M.name,mode:M.mode,start:+(M.t0.toFixed(3)),duration:+durW.toFixed(3),
     speed:M.speed,fps:M.fps,frames:M.frames,size:[M.w,M.h],codec:M.kind,box:[Math.round(M.box.x),Math.round(M.box.y),bw,bh],ms:M.ms});
    if(M.bytes){
     alphaFiles.push({name:"media/"+nm+".mov",data:M.bytes});medias.push("media/"+nm+".mov");
     clips.push({track:tr++,type:"video",file:nm+".mov",pxw:M.w,pxh:M.h,mediaFrames:M.frames,
      x:cx-W/2,y:cy-H/2,scale:(bw*sc)/M.w,start:clip.start+M.t0,dur:durW,speed:M.speed,opacity:1});
    }else if(M.seq&&M.seq.length){
     for(let j=0;j<M.seq.length;j++)alphaFiles.push({name:"media/"+nm+"/f"+String(j+1).padStart(4,"0")+".png",data:M.seq[j]});
     try{
      const bm=await createImageBitmap(new Blob([M.seq[0]],{type:"image/png"}));
      const cv=document.createElement("canvas");cv.width=bm.width;cv.height=bm.height;cv.getContext("2d").drawImage(bm,0,0);
      clips.push({track:tr++,type:"image",file:nm+".png",cv,x:cx-W/2,y:cy-H/2,scale:(bw*sc)/cv.width,start:clip.start+M.t0,dur:durW,opacity:1});
     }catch(e){}
    }
   }
   const {proj,files}=project({W,H,F,clips});
   const errs=check(proj,files,medias);
   if(errs.length)throw new Error(errs.slice(0,3).join(" · "));
   const zipFiles=[];
   for(const f of files){
    const blob=await new Promise(r=>f.cv.toBlob(r,"image/png"));
    zipFiles.push({name:f.name,data:new Uint8Array(await blob.arrayBuffer())});
   }
   for(const af of alphaFiles)zipFiles.push(af);
   if(alphaInfo.length)zipFiles.push({name:"alpha_timings.json",data:new TextEncoder().encode(JSON.stringify({fps:F,layers:alphaInfo},null,2))});
   const codecs=[...new Set(alphaInfo.map(a=>a.codec))].join("+")||"";
   const codecName=codecs.indexOf("prores")>=0&&codecs.indexOf("qtrle")<0?"ProRes 4444 بألفا":"QuickTime Animation بألفا";
   const readme="مشروع كمتازيا بطبقات — محاكي سوشيال (Goby mon)\n\n"+
    "1) افتح project.tscproj في Camtasia. لو ظهرت الميديا offline استعمل Relink ووجّه لمجلد media.\n"+
    "2) كل عنصر باين في اللقطة على تراك لوحده: الخلفية تحت، وبعدها الكارت/البابلز/الأفاتارات كصور، والنصوص كليبات نص حقيقية.\n"+
    "3) النصوص قابلة للتعديل: دوس على كليب النص وغيّر الكلام أو الخط أو المقاس من لوحة الخصائص. الأسماء والأرقام والوقت والتوقيتات كلها نصوص حقيقية، مش صورة.\n"+
    "4) التوقيت محفوظ: بداية ونهاية كل عنصر زي التايم لاين بالظبط. في التعليقات كل تعليق بيبدأ في وقته، وفي المكالمة الرد بيحصل في وقته.\n"+
    "5) الحركة البرمجية: اللي في البند 6 متخبزة كطبقة حركة شفافة. اللي لسه مش متخبز (سكرول الفيديو بالمفاتيح، دخول الكارت، نبض أيقونة الإعجاب) واصل بحالته النهائية زي الأول. لو عايز الحركة زي المعاينة بالظبط من غير طبقات، سيبها كفيديو (بروفايل «مشروع كمتازيا» العادي).\n"+
    (alphaInfo.length?("\n6) طبقات الحركة الشفافة: "+alphaInfo.length+" ملف MOV بألفا ("+codecName+") فوق كل عنصر متحرك، فوقيه بالظبط في مكانه، بنفس البداية والمدة والسرعة.\n"+
      "   - العدّاد بيعدّ من صفر للرقم النهائي جوه كمتازيا، ولما يخلص الطبقة بتبقى شفافة تمامًا فيبان كليب النص القابل للتعديل اللي تحتها.\n"+
      "   - كل طبقة ليها بدايتها ومدةها وسرعتها لوحدها، ومكتوبين في alpha_timings.json جوه الـzip.\n"+
      "   - لو الألفا مش باينة عندك (خلفية سودا): قولّي وأنا أطلّعها PNG sequence بدل MOV.\n"):"");
   zipFiles.push({name:"README.txt",data:new TextEncoder().encode(readme)});
   zipFiles.unshift({name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))});
   if(window.__layDebug)try{window.__layDebugPkg={proj:JSON.parse(JSON.stringify(proj)),files:zipFiles.map(f=>({name:f.name,b64:f.data&&f.data.length?"":"",url:""}))}}catch(_){}
   if(window.__layDebug)try{window.__layDebugPkg={proj:JSON.parse(JSON.stringify(proj)),files:files.map(f=>({name:f.name,url:f.cv.toDataURL("image/png")}))}}catch(_){}
   const z=await TSCZ(zipFiles);
   const txt=clips.filter(c=>c.type==="text").length,img=clips.filter(c=>c.type==="image").length;
   toast("مشروع كمتازيا بطبقات: "+txt+" كليب نص + "+img+" صورة + "+alphaInfo.length+" طبقة حركة على "+tr+" تراك"+(codecs?" ("+codecs+")":""));
   await deliverBlob(z,"zip");
  }catch(e){toast("مشروع كمتازيا بطبقات فشل: "+((e&&e.message)||e))}
 }

 try{window.TSCLAY={build,on,ensureProfRow,layersOfClip:()=>{const c=socialClip();return c?SOCIALSIM.layers(JSON.parse(JSON.stringify(c.st.params)),c.dur,c.st.w,c.st.h):[]}}}catch(e){}


 /* صف البروفايلات في نافذة التصدير — بنضمن إنه يظهر (بيدخل جوه الكارت فوق) */
 function ensureProfRow(){
  try{
   const el=document.getElementById("expDlg");
   if(!el||el.classList.contains("hide")||el.querySelector("#exProf"))return;
   const list=(window.EXPROF&&window.EXPROF.list)||[{id:"camtasia",n:"مشروع كمتازيا"},{id:LAYER_ID,n:"مشروع كمتازيا بطبقات"}];
   let last=null;try{last=JSON.parse(localStorage.getItem("goby.exprof")||"null")}catch(e){}
   const box=document.createElement("div");box.id="exProf";box.style.cssText="margin:2px 0 10px";
   const lab=document.createElement("label");lab.className="ds-lab";lab.textContent="بروفايل تصدير جاهز";box.appendChild(lab);
   const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";box.appendChild(row);
   list.forEach(p=>{
    const b=document.createElement("button");b.type="button";b.textContent=p.n;b.dataset.p=p.id;
    const on=last&&last.id===p.id;
    b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid "+(on?"#6c8cff":"#ffffff26")+";background:"+(on?"#1b2a55":"#0e1424")+";color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer";
    if(p.id==="camtasia"||p.id===LAYER_ID)b.style.boxShadow="0 0 0 1px #a06cff88";
    b.onclick=()=>{try{(window.EXPROF&&window.EXPROF.apply)?EXPROF.apply(p):localStorage.setItem("goby.exprof",JSON.stringify(p))}catch(e){}
     row.querySelectorAll("button").forEach(x=>{const k=x===b;x.style.borderColor=k?"#6c8cff":"#ffffff26";x.style.background=k?"#1b2a55":"#0e1424"})};
    row.appendChild(b);
   });
   const head=el.querySelector(".ds-card");const first=head?head.querySelector(".ds-lab"):null;
   if(first&&first.parentNode===head)head.insertBefore(box,first);else el.appendChild(box);
  }catch(e){}
 }
 setInterval(()=>{if(document.hidden)return;const v=document.querySelector("#exWrap,#exPanel,#exportPanel");if(v&&!v.offsetParent)return;ensureProfRow()},2000);
 document.addEventListener("click",()=>{setTimeout(ensureProfRow,60);setTimeout(ensureProfRow,300)},true);

 /* الاختيار: بروفايل «مشروع كمتازيا بطبقات» في نافذة التصدير بيحوّل زرار التصدير للطبقات */
 document.addEventListener("click",e=>{
  const b=e.target&&e.target.closest?e.target.closest("#exGo"):null;
  if(!b||!on())return;
  e.preventDefault();e.stopPropagation();
  if(e.stopImmediatePropagation)e.stopImmediatePropagation();
  try{const x=document.getElementById("exX");if(x)x.click()}catch(_){}
  setTimeout(()=>{build()},60);
 },true);
})();
;
/* ==== uxclose.js ==== */
/* uxclose.js — قاعدة الإغلاق الموحّدة:
   أي حاجة بتتفتح من قائمة الكليك يمين لازم يبقى ليها × ظاهر في نفس الركن (فوق شمال) و Esc يقفلها.
   الكود بيشتغل عام: بيراقب أي طبقة (fixed/absolute فوق z-index معين) بتظهر بعد الكليك يمين وبيضيف ليها الزرار لو مش موجود. */
(function(){
 const MINZ=40,ARM_MS=3000,SKIP_MS=140;
 let armedAt=0;
 document.addEventListener("contextmenu",()=>{armedAt=Date.now()},true);
 const stack=[];
 function visible(el){
  if(!el||el.nodeType!==1)return false;
  if(el.classList&&el.classList.contains("hide"))return false;
  const s=getComputedStyle(el);
  if(s.display==="none"||s.visibility==="hidden"||+s.opacity===0)return false;
  const r=el.getBoundingClientRect();
  return r.width>60&&r.height>40;
 }
 function isOverlay(el){
  if(!(el instanceof HTMLElement))return false;
  const s=getComputedStyle(el);
  if(s.position!=="fixed"&&s.position!=="absolute")return false;
  if((parseInt(s.zIndex||"0",10)||0)<MINZ)return false;
  return visible(el);
 }
 function hasClose(el){
  if(el.querySelector("[data-uxclose]"))return true;
  const b=el.querySelector("button");
  if(b&&/^\s*[×✕✖x]\s*$/i.test(b.textContent||""))return true;
  if(/إغلاق|قفل/.test((el.querySelector("button")||{}).textContent||""))return true;
  return false;
 }
 function close(el){
  if(!el)return;
  try{
   if(el.classList&&el.classList.contains("hide")){el.classList.add("hide");return}
   const cs=getComputedStyle(el);
   if(cs.position==="fixed"||cs.position==="absolute"){el.style.display="none"}
   else el.classList.add("hide");
  }catch(e){}
 }
 function decorate(el){
  if(!isOverlay(el)||el.dataset.uxc||hasClose(el))return;
  /* قوايم الكليك يمين مالهاش زرار ×: بتتقفل بالضغط برة أو Esc. الزرار ده كان
     بيظهر جوه القائمة نفسها وبياكل مساحة من أول بند. */
  if(el.id==='gmCM'||el.id==='cm'||el.getAttribute&&el.getAttribute('role')==='menu')return;
  const s=getComputedStyle(el);
  if(s.position!=="fixed")return; // بنلمس الطبقات الثابتة بس، مش كل عنصر absolute
  const b=document.createElement("button");
  b.type="button";b.dataset.uxclose="1";b.textContent="×";
  b.title="إغلاق (Esc)";
  b.style.cssText="position:absolute;top:6px;left:6px;width:26px;height:26px;border-radius:8px;border:1px solid #ffffff2e;background:#0e1424;color:#dbe3ff;font:700 16px/1 system-ui;cursor:pointer;z-index:5";
  b.onclick=(ev)=>{ev.stopPropagation();close(el)};
  if(getComputedStyle(el).position==="fixed"&&!el.style.position)el.style.position="fixed";
  el.appendChild(b);
  el.dataset.uxc="1";
  if(stack.indexOf(el)<0)stack.push(el);
 }
 function scan(){
  if(!armedAt||Date.now()-armedAt>ARM_MS)return;
  if(Date.now()-armedAt<SKIP_MS)return; // القائمة نفسها مش محتاجة ×
  const kids=document.body.children;
  for(let i=0;i<kids.length;i++){const el=kids[i];if(el.tagName==="SCRIPT"||el.tagName==="STYLE")continue;decorate(el)}
 }
 document.addEventListener("keydown",e=>{
  if(e.key!=="Escape")return;
  let target=null;
  for(let i=document.body.children.length-1;i>=0;i--){
   const el=document.body.children[i];
   if(el.tagName==="SCRIPT"||el.tagName==="STYLE")continue;
   if(!isOverlay(el))continue;
   if(!visible(el))continue;
   target=el;break;
  }
  if(target){e.preventDefault();close(target);try{window.req&&req()}catch(_){}}
 },true);
 setInterval(scan,300);
 window.UXCLOSE={decorate,close,scan};
})();
;
/* ==== card3d.js ==== */
/* Goby mon — كارت 3D: وش الكارت نفسه بيتلف في الفراغ، والنص والصورة مطبوعين عليه.
   السلسلة حلقات 3D متوصلة بنقطة التعليق، والكارت يتمرجح ببندول (جاذبية + تخميد + زيادة).
   كل حاجة دالة نقية في الوقت: المعاينة والتصدير نفس الصورة. */
(function(){
 if(window.CARD3D)return;
 const TAU=Math.PI*2, DEG=Math.PI/180;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);

 /* البندول: تكامل بخطوة ثابتة من الصفر — نفس النتيجة كل مرة */
 function swing(d,t){
  const L=Math.max(.10,n(d.len,.42));
  const amp=cl(n(d.swAmp,1),0,3), spd=cl(n(d.swSpd,1),0,4), dk=cl(n(d.swDamp,.5),0,1);
  const damp=0.35+(1-dk)*3.4;
  let th=n(d.angle0,0)*DEG, om=0;
  const dt=1/120, steps=Math.min(1500,Math.max(0,Math.round((t||0)/dt)));
  for(let i=0;i<steps;i++){
   const tt=i*dt;
   const drive=amp*2.2*Math.sin(tt*spd*2.1+0.6);
   const acc=-(9.81/L)*Math.sin(th)-damp*om+drive;
   om+=acc*dt; th+=om*dt;
  }
  return th;
 }

 function draw(g,c,t,w,h){
  if(!window.CARDS||!CARDS.face)return;
  const d=Object.assign({},c.card||{});
  const fac=CARDS.face(c,t,w,h);
  const R=fac.rect;
  if(!R)return;
  const bw=R.w, bh=R.h, src=fac.cv;
  const th=swing(d,t);
  const roll=th*(cl(n(d.rollK,1),0,2));
  const yawA=cl(n(d.rotY,0),0,80)*DEG;
  const yawSpd=n(d.rotSpd,.6), dir=(n(d.rotDir,1)>=0?1:-1);
  const yaw=yawA*Math.sin((t||0)*yawSpd*1.6)*dir+cl(n(d.yaw0,0),-80,80)*DEG;
  const pitch=cl(n(d.tiltX,0),-70,70)*DEG;
  const ax=(R.ax!=null)?R.ax:(n(c.p&&c.p.x,.5)*w);
  const topY=(R.ay!=null)?R.ay:(n(d.top,.055)*h);
  const hangLen=(R.cy!=null&&R.ay!=null)?Math.max(20,R.cy-R.ay):n(d.len,.42)*h;
  const cx=ax+Math.sin(th)*hangLen, cy=topY+Math.cos(th)*hangLen;
  const foc=Math.max(w,h)*1.6;
  let K=1;
  const P=(lx,ly)=>{
   const x1=lx*Math.cos(yaw), z1=-lx*Math.sin(yaw);
   const y2=ly*Math.cos(pitch)-z1*Math.sin(pitch), z2=ly*Math.sin(pitch)+z1*Math.cos(pitch);
   const x3=x1*Math.cos(roll)-y2*Math.sin(roll), y3=x1*Math.sin(roll)+y2*Math.cos(roll);
   const k=foc/(foc+z2);
   return {x:cx+x3*k, y:cy+y3*k, k:k};
  };
  /* ملاءمة: لو الكارت المايل خرج عن الكادر بنصغّره لحد ما يدخل */
  (function(){
   const pts=[[-bw/2,0],[bw/2,0],[bw/2,bh],[-bw/2,bh]];
   for(let it=0;it<10;it++){
    let mnx=1e9,mny=1e9,mxx=-1e9,mxy=-1e9;
    for(const [lx,ly] of pts){const q=P(lx*K,ly*K);mnx=Math.min(mnx,q.x);mxx=Math.max(mxx,q.x);mny=Math.min(mny,q.y);mxy=Math.max(mxy,q.y)}
    const fx=(w*0.96)/(mxx-mnx), fy=(h*0.97)/(mxy-mny), fl=(w*0.03)/(Math.min(mnx,mxx)===0?1:Math.min(mnx+1e-6,1));
    let need=1;
    if(mxx>w*0.97||mnx<w*0.03)need=Math.min(need,fx);
    if(mxy>h*0.97)need=Math.min(need,fy);
    if(need>=0.999)break;
    K*=Math.max(0.5,need*0.97);
   }
  })();
  /* ظل */
  if(d.shadow){
   g.save();g.globalAlpha=.30*cl(n(d.shadow,1),0,1.6);g.filter="blur("+Math.max(2,w*.014)+"px)";g.fillStyle="#000";
   g.beginPath();g.ellipse(cx+Math.sin(th)*bh*.25,cy+bh*1.02,bw*.44,bh*.05,0,0,TAU);g.fill();g.restore();
  }
  /* السلسلة: حلقات حقيقية متوصلة من نقطة التعليق لحد حرف الكارت */
  const dist=Math.hypot(cx-ax,cy-topY);
  const flex=cl(n(d.chainFlex,.6),0,1);
  const linkW=Math.max(6,bw*0.072);
  const links=Math.max(3,Math.min(44,Math.round(dist/Math.max(5,linkW*0.72))));
  const tan=Math.atan2(cy-topY,cx-ax);
  for(let i=0;i<links;i++){
   const u=(i+.5)/links;
   const sag=flex*dist*0.13*Math.sin(u*Math.PI);
   const px=ax+(cx-ax)*u+sag*0.30, py=topY+(cy-topY)*u+sag;
   const lw=linkW*(1-u*0.10);
   const wide=(i%2===0);
   const rx0=wide?lw*0.60:lw*0.22, ry0=wide?lw*0.30:lw*0.44;
   g.save();g.translate(px,py);g.rotate(tan);
   g.lineWidth=Math.max(1.8,lw*0.20);g.strokeStyle="rgba(108,110,118,.98)";
   g.beginPath();g.ellipse(0,0,rx0,ry0,0,0,TAU);g.stroke();
   g.lineWidth=Math.max(.7,lw*0.06);g.strokeStyle="rgba(240,242,246,.9)";
   g.beginPath();g.ellipse(0,-ry0*0.12,rx0*0.86,ry0*0.72,0,Math.PI*1.02,Math.PI*1.92);g.stroke();
   g.restore();
  }
  /* حلقة التعليق على حرف الكارت */
  g.save();g.translate(cx,cy);
  g.lineWidth=Math.max(1.6,linkW*0.20);g.strokeStyle="rgba(128,130,136,.95)";
  g.beginPath();g.ellipse(0,0,linkW*0.34,linkW*0.24,0,0,TAU);g.stroke();g.restore();
  /* خلفية ورق قبل الشرائح: تسدّ أي خط رفيع بين الشرائح */
  (function(){
   const b00=P(-bw*K/2,0), b10=P(bw*K/2,0), b11=P(bw*K/2,bh*K), b01=P(-bw*K/2,bh*K);
   g.save();g.fillStyle=d.panel||"#f4f1ea";
   g.beginPath();g.moveTo(b00.x,b00.y);g.lineTo(b10.x,b10.y);g.lineTo(b11.x,b11.y);g.lineTo(b01.x,b01.y);g.closePath();g.fill();g.restore();
  })();
  /* وش الكارت: شرائح مضروبة في المنظور — النص والصورة على السطح مش طبقة فوقه */
  const N=Math.max(12,Math.min(34,Math.round(bw/13)));
  for(let i=0;i<N;i++){
   const x0=R.x+(bw*i)/N, x1=R.x+(bw*(i+1))/N;
   const ov=1.6;                                  /* تداخل بسيط بين الشرائح عشان مايبانش خط فاصل */
   const sx0=Math.max(R.x,x0-ov), sx1=Math.min(R.x+bw,x1+ov);
   const lx0=sx0-(R.x+bw/2), lx1=sx1-(R.x+bw/2);
   const p00=P(lx0*K,0), p10=P(lx1*K,0), p01=P(lx0*K,bh*K), p11=P(lx1*K,bh*K);
   const sw=Math.max(1,sx1-sx0), sh=bh;
   const a=(p10.x-p00.x)/sw, b=(p10.y-p00.y)/sw;
   const cc=(p01.x-p00.x)/(bh*K), dd=(p01.y-p00.y)/(bh*K);
   const e=p00.x-a*sx0-cc*R.y, f=p00.y-b*sx0-dd*R.y;
   g.save();
   g.setTransform(a,b,cc,dd,e,f);
   g.drawImage(src,sx0,R.y,sw,sh,sx0,R.y,sw,sh);
   g.restore();
  }
  /* حرف الكارت: خط رفيع يبيّن السماكة */
  const q00=P(-bw*K/2,0), q10=P(bw*K/2,0), q11=P(bw*K/2,bh*K), q01=P(-bw*K/2,bh*K);
  g.save();g.lineWidth=Math.max(1,w*.0018);g.strokeStyle="rgba(0,0,0,.22)";
  g.beginPath();g.moveTo(q00.x,q00.y);g.lineTo(q10.x,q10.y);g.lineTo(q11.x,q11.y);g.lineTo(q01.x,q01.y);g.closePath();g.stroke();
  g.restore();
 }
 window.CARD3D={draw:draw,swing:swing};
})();
;
/* ==== world.js ==== */
/* Goby mon — «المشهد»: عالم مرسوم بالكود، كله دالة نقية في الوقت.
   الشريحة 1: طريق بمنظور حقيقي + عربيات بتسارع ناعم + دخان شكمان
   + سما بشمس وقمر + سحابة ناعمة بهالة + مطر بخطوط.
   مافيش أي حالة مخزنة بين الفريمات: نفس t = نفس الصورة، فالمعاينة والتصدير واحد. */
(function(){
 if(window.WORLD)return;
 const TAU=Math.PI*2;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const lerp=(a,b,k)=>a+(b-a)*k;
 const mix=(c1,c2,k)=>[Math.round(lerp(c1[0],c2[0],k)),Math.round(lerp(c1[1],c2[1],k)),Math.round(lerp(c1[2],c2[2],k))];
 const rgb=c=>"rgb("+c[0]+","+c[1]+","+c[2]+")";
 const rgba=(c,a)=>"rgba("+c[0]+","+c[1]+","+c[2]+","+a+")";
 function rnd(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return (s%100000)/100000}}

 const DEF={
  chaos:0,accident:0,accAt:3,accZ:12,accWait:1.5,
  aspect:"9:16", quality:"light", geo:"road", buildings:7,
  hour:17.4, sunAz:200, sunSize:1,
  curve:.18, road:1,
  cars:6, speed:1,
  smoke:1, smokeLen:1,
  cloudDensity:.55, cloudDir:120, cloudDepth:.5, cloudSize:1, cloudsN:1,
  rain:.25, rainAngle:16, wind:1,
  lamps:1, trees:1, haze:.5, hills:1,
  ground:"grass", grassDensity:1, hillsType:"rock", hillsN:3,
  treesN:14, treesSpacing:11, treesDir:0, treesDepth:1,
  camX:0, camY:0, camZ:0, camYaw:0, camPitch:0, camFov:1, travel:0,
  lampsN:7, lampsSpacing:26, lampsDir:0, carsDir:0,
  peds:1, pedsN:10, pedsDensity:1, pedsDir:0, pedCross:.35,
  bikes:1, bikesN:4, bikesDir:0, bikeMix:.5, streetBusy:1,
  scene:"road",
  /* سكة حديد وقطر */
  debug:0,
  rail:0, railSide:0, railDist:12, trains:1, trainCars:4, trainSpeed:1, trainDir:0, trainLen:18,
  /* كوبري فوق الطريق */
  bridge:0, bridgeN:1, bridgeAt:70, bridgeGap:80, bridgeH:5.5, bridgeSpan:26
 };
 function Q(q){
  if(q==="high")return {drops:340,puffs:11,smokePerCar:18,stars:130,far:230,blades:520,pedMax:26,pedSimpleQ:.16};
  if(q==="balanced")return {drops:180,puffs:9,smokePerCar:12,stars:80,far:200,blades:300,pedMax:16,pedSimpleQ:.24};
  return {drops:90,puffs:7,smokePerCar:8,stars:44,far:170,blades:150,pedMax:9,pedSimpleQ:.34};
 }

 /* ---------------- السما ---------------- */
 function skyColors(hour){
  const stops=[
   {h:0,  top:[7,11,28],  bot:[16,20,44],  light:.10, tint:[110,140,215]},
   {h:4.6,top:[18,26,60], bot:[70,60,92],  light:.22, tint:[255,150,140]},
   {h:6.4,top:[74,116,186],bot:[255,176,124],light:.60,tint:[255,208,172]},
   {h:12, top:[66,148,226],bot:[190,222,247],light:1, tint:[255,250,240]},
   {h:16.6,top:[62,132,212],bot:[238,192,152],light:.88,tint:[255,226,192]},
   {h:18.6,top:[40,60,124], bot:[236,138,96], light:.46,tint:[255,170,130]},
   {h:20.6,top:[13,19,46],  bot:[42,42,84],  light:.16,tint:[130,150,220]},
   {h:24, top:[7,11,28],   bot:[16,20,44],  light:.10,tint:[110,140,215]}
  ];
  for(let i=0;i<stops.length-1;i++){
   const a=stops[i],b=stops[i+1];
   if(hour>=a.h&&hour<=b.h){
    const k=(hour-a.h)/Math.max(.001,b.h-a.h);
    return {top:mix(a.top,b.top,k),bot:mix(a.bot,b.bot,k),light:lerp(a.light,b.light,k),tint:mix(a.tint,b.tint,k)};
   }
  }
  return stops[0];
 }
 function sunPos(hour){
  const day=(hour-6)/12, isDay=hour>=6&&hour<=18;
  const moonDay=(((hour+12)%24)-6)/12;
  return {isDay,dayK:cl(day,0,1),sunUp:Math.sin(cl(day,0,1)*Math.PI),
          moonUp:Math.sin(cl(moonDay,0,1)*Math.PI),moonX:cl(moonDay,0,1)};
 }

 /* ---------------- الإسقاط: عمق حقيقي 1/z ---------------- */
 const ZNEAR=5.5;
 function projector(p,w,h){
  const q=Q(p.quality);
  const zFar=q.far;
  /* كاميرا: ارتفاع، إزاحة، دوران حول الهدف، ميل، وعدسة */
  const camX=n(p.camX,0), camY=n(p.camY,0), camZ=n(p.camZ,0);
  const yaw=cl(n(p.camYaw,0),-80,80)*Math.PI/180;
  const pitch=cl(n(p.camPitch,0),-40,40)*Math.PI/180;
  const fovK=cl(n(p.camFov,1),0.45,2.2);
  const horizon=h*cl((p.horizon||0.50)+Math.tan(pitch)*0.42-camY*0.010,0.06,0.94);
  const sNear=1/ZNEAR, sFar=1/zFar;
  const curve=n(p.curve,0);
  const fn=function proj(z){
   const zz=Math.max(0.4,z+camZ);
   const s=1/zz;
   const qq=cl((s-sFar)/(sNear-sFar),0,1);
   const y=horizon+(h*1.0-horizon)*qq;
   const halfW=w*(0.035+0.50*Math.pow(qq,1.05))*fovK;
   /* دوران حوالين هدف على الطريق: الهدف بيفضل في النص، والقريب والبعيد بيلفوا حواليه */
   const orbD=Math.max(2,n(p.camOrbit,18));
   const fpx=w*0.62;
   const orbK=(zz-orbD)/Math.max(orbD,zz);
   const xc=w*0.5+curve*w*0.55*Math.pow(1-qq,2)
     +Math.tan(yaw)*fpx*orbK
     +camX*w*0.45*Math.pow(1-qq,1.1);
   const scale=w*(0.02+0.30*Math.pow(qq,1.05))*fovK;
   return {q:qq,y,xc,halfW,scale,z,yaw};
  };
  /* عمق نسبة للكاميرا: سطح الطريق لازم يفضل من الكاميرا للبعيد مهما مشت */
  fn.camZ=camZ;
  fn.camW=-camZ;   /* مكان الكاميرا في العالم */
  fn.rel=function(d){return fn(d-camZ)};
  return fn;
 }

 /* ---------------- الطريق والأرض ---------------- */
 const CROSS_Z=[13,26,44,70];
 function drawGround(ctx,p,t,w,h,sky,proj,q){
  const hz=proj(1e6).y;
  const gtype=p.ground||"grass";
  const sand=(gtype==="sand"), dirt=(gtype==="dirt");
  /* أرضية: عشب أو رمل */
  const g=ctx.createLinearGradient(0,hz,0,h);
  if(dirt){
   g.addColorStop(0,rgb(mix([168,152,124],[206,190,158],sky.light)));
   g.addColorStop(.45,rgb(mix([138,120,94],[178,158,124],sky.light)));
   g.addColorStop(1,rgb(mix([104,90,70],[142,126,98],sky.light)));
  }else if(sand){
   g.addColorStop(0,rgb(mix([176,158,124],[214,196,158],sky.light)));
   g.addColorStop(.5,rgb(mix([150,132,100],[192,172,132],sky.light)));
   g.addColorStop(1,rgb(mix([118,102,76],[158,140,104],sky.light)));
  }else{
   g.addColorStop(0,rgb(mix([96,108,80],[140,152,110],sky.light)));
   g.addColorStop(.45,rgb(mix([70,84,58],[112,128,84],sky.light)));
   g.addColorStop(1,rgb(mix([44,54,38],[74,88,56],sky.light)));
  }
  ctx.fillStyle=g;ctx.fillRect(0,hz,w,h-hz);
  /* بقع وتدرّج في الأرض عشان ما تبقاش سطح لون واحد */
  {
   const rr2=rnd(8801);
   for(let i=0;i<46;i++){
    const yy=hz+(h-hz)*Math.pow(rr2(),0.5);
    const near=(yy-hz)/(h-hz);
    const xx=rr2()*w;
    const rw=w*(0.05+rr2()*0.16)*(0.35+near*1.1);
    const rh=rw*(0.18+rr2()*0.16);
    const tone=rr2();
    const base=dirt?[150,132,104]:(sand?[186,168,134]:[86,104,66]);
    const c2=mix(base,mix(sky.bot,[240,244,250],0.6),(1-near)*0.25);
    ctx.save();ctx.globalAlpha=(0.05+0.07*tone)*(0.4+near*0.9);
    ctx.fillStyle=rgb(tone>0.5?mix(c2,[255,255,255],0.16):mix(c2,[0,0,0],0.18));
    ctx.beginPath();ctx.ellipse(xx,yy,rw,rh,0,0,TAU);ctx.fill();ctx.restore();
   }
  }

  /* تلال بطبقات: كل طبقة أغمق/أفتح حسب بعدها، وبينها ضباب */
  const hN=Math.max(0,Math.min(4,Math.round(n(p.hillsN,3))));
  if(n(p.hills,1)>0.5&&hN>0){
   const hType=p.hillsType||"rock";
   const sunX=(window.__sunX!=null?window.__sunX:0.7);
   for(let li=0;li<hN;li++){
    const depthK=(li+1)/hN;                       /* 1 = أقرب طبقة، وبنرسم من الأبعد للأقرب */
    const baseH=hz*(0.040+0.115*(1-depthK)+0.02*(hN-li)/hN);
    const hazeK=0.62*(1-depthK)+0.10;
    let col;
    if(hType==="sand")col=mix([186,160,124],[228,206,168],depthK);
    else if(hType==="snow")col=mix([170,186,200],[238,244,250],depthK);
    else col=mix([104,92,80],[178,160,132],depthK);
    col=mix(col,mix(sky.bot,[240,244,250],0.6),hazeK*0.75);
    const r=rnd(700+li*137);
    const segs=72;
    const ridge=(x)=>{
     const u=x/w;
     const o1=Math.sin(u*3.1+li*1.7)*0.5+0.5;
     const o2=Math.sin(u*7.3+li*3.1)*0.26;
     const o3=Math.sin(u*15.7+li*5.3)*0.11;
     const o4=Math.sin(u*29.1+li*2.2)*0.05;
     const peaks=Math.pow(Math.abs(Math.sin(u*4.4+li*1.1)),1.7);
     return baseH*cl(0.26+0.44*o1+o2+o3+o4+0.34*peaks,0.10,1.20);
    };
    ctx.beginPath();ctx.moveTo(-2,hz+2);
    for(let i=0;i<=segs;i++){const x=w*i/segs;ctx.lineTo(x,hz-ridge(x))}
    ctx.lineTo(w+2,hz+2);ctx.closePath();
    const vg=ctx.createLinearGradient(0,hz-baseH*1.1,0,hz);
    vg.addColorStop(0,rgba(mix(col,[255,255,255],0.10+0.14*(1-depthK)),1));
    vg.addColorStop(0.62,rgba(col,1));
    vg.addColorStop(1,rgba(mix(col,[0,0,0],0.20),1));
    ctx.fillStyle=vg;ctx.fill();
    /* إضاءة الشمس على جانب واحد + ظل على الجانب التاني */
    const lg=ctx.createLinearGradient(sunX>0.5?0:w,0,sunX>0.5?w:0,0);
    lg.addColorStop(0,rgba(mix([255,236,200],[255,255,255],0.3),0.16*depthK*sky.light));
    lg.addColorStop(0.55,"rgba(0,0,0,0)");
    lg.addColorStop(1,"rgba(0,0,0,"+(0.14*depthK).toFixed(3)+")");
    ctx.fillStyle=lg;ctx.fill();
    /* حرف مضيء من ناحية الشمس */
    ctx.strokeStyle=rgba(mix(col,[255,248,232],0.55),0.30*sky.light+0.08);
    ctx.lineWidth=Math.max(1,w*0.0014);
    ctx.beginPath();
    for(let i=0;i<=segs;i++){const x=w*i/segs;if(i===0)ctx.moveTo(x,hz-ridge(x));else ctx.lineTo(x,hz-ridge(x))}
    ctx.stroke();
    /* ضباب جوّي بيتراكم على الطبقات الأبعد */
    const hzA=0.16*(1-depthK);
    if(hzA>0.01){
     const bg=ctx.createLinearGradient(0,hz-baseH*1.25,0,hz+2);
     bg.addColorStop(0,rgba(mix(sky.bot,[240,244,250],0.55),0));
     bg.addColorStop(0.65,rgba(mix(sky.bot,[240,244,250],0.62),hzA*0.75));
     bg.addColorStop(1,rgba(mix(sky.bot,[240,244,250],0.70),hzA));
     ctx.fillStyle=bg;ctx.fillRect(0,hz-baseH*1.25,w,baseH*1.25+2);
    }
    /* نسيج صخر/رمل على الطبقة القريبة بس */
    if(li===hN-1&&depthK>0.6){
     ctx.save();ctx.globalAlpha=0.20;
     ctx.fillStyle=hType==="sand"?"rgba(255,244,214,.55)":"rgba(58,50,44,.55)";
     ctx.lineWidth=Math.max(0.7,w*0.0012);
     for(let i=0;i<130;i++){
      const x=r()*w;
      const hh=ridge(x);
      const y0=hz-hh*(0.10+r()*0.72);
      const sz=w*0.0022*(0.5+r());
      ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x+sz,y0+sz*0.7);ctx.lineTo(x-sz*0.4,y0+sz*1.4);ctx.closePath();ctx.fill();
     }
     ctx.restore();
    }
   }
  }

  /* الطريق */
  const nseg=28;
  ctx.beginPath();
  for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW,pr.y)}
  for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW,pr.y)}
  ctx.closePath();
  const rg=ctx.createLinearGradient(0,hz,0,h);
  rg.addColorStop(0,rgb(mix([74,78,84],[104,108,112],sky.light)));
  rg.addColorStop(1,rgb(mix([38,40,44],[60,62,66],sky.light)));
  ctx.fillStyle=rg;ctx.fill();

  /* نسيج أسفلت خفيف */
  ctx.save();ctx.globalAlpha=.10;ctx.fillStyle="#000";
  for(let k=1;k<=3;k++){
   const kk=k/4;
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4),pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*(1-kk*0.4-0.06),pr.y)}
   ctx.closePath();ctx.fill();
  }
  ctx.restore();
  /* لمعة أسفلت لما يكون فيه مطر */
  const wet=cl(n(p.rain,0),0,1);
  if(wet>0.05){
   const wg=ctx.createLinearGradient(0,hz,0,h);
   wg.addColorStop(0,"rgba(190,205,225,0)");
   wg.addColorStop(.6,"rgba(190,205,225,"+(0.05*wet).toFixed(3)+")");
   wg.addColorStop(1,"rgba(210,225,245,"+(0.10*wet).toFixed(3)+")");
   ctx.save();ctx.globalCompositeOperation="lighter";ctx.fillStyle=wg;
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc-pr.halfW*.9,pr.y)}
   for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+pr.halfW*.9,pr.y)}
   ctx.closePath();ctx.fill();ctx.restore();
  }
  /* حواف الطريق */
  ctx.lineWidth=Math.max(1.2,w*0.004);ctx.strokeStyle=rgba([240,242,238],.55);
  for(const side of [-1,1]){
   ctx.beginPath();
   for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*0.94,pr.y)}
   ctx.stroke();
  }
  /* رصيف على الجنبين */
  {
   const pg=ctx.createLinearGradient(0,hz,0,h);
   pg.addColorStop(0,rgb(mix([132,130,124],[178,176,168],sky.light)));
   pg.addColorStop(1,rgb(mix([96,94,90],[150,148,142],sky.light)));
   ctx.fillStyle=pg;
   for(const side of [-1,1]){
    ctx.beginPath();
    for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.03,pr.y)}
    for(let i=nseg;i>=0;i--){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.62,pr.y)}
    ctx.closePath();ctx.fill();
   }
   /* حد الرصيف */
   ctx.strokeStyle=rgba([220,220,212],.45);ctx.lineWidth=Math.max(1,w*0.0035);
   for(const side of [-1,1]){
    ctx.beginPath();
    for(let i=0;i<=nseg;i++){const pr=proj.rel(lerp(ZNEAR,proj.__zFar||200,i/nseg));ctx.lineTo(pr.xc+side*pr.halfW*1.03,pr.y)}
    ctx.stroke();
   }
  }
  /* خط المنتصف المتقطع — على شبكة مطلقة فالخط بيفضل موجود مهما مشت الكاميرا */
  ctx.strokeStyle=rgba([250,246,225],.85);
  {
   const camB=proj.camW||0, Lf=proj.__zFar||200, dSp=7, dLen=3.6;
   let dz=Math.ceil((camB+ZNEAR)/dSp)*dSp;
   for(let z=dz;z<camB+Lf;z+=dSp){
    const pr=proj(z),pr2=proj(z+dLen);
    if(!pr||!pr2)continue;
    ctx.lineWidth=Math.max(1,pr.scale*0.055);
    ctx.beginPath();ctx.moveTo(pr.xc,pr.y);ctx.lineTo(pr2.xc,pr2.y);ctx.stroke();
   }
  }
  /* عواميد نور على الجنب */
  if(n(p.lamps,1)>0.5){
   const L=proj.__zFar||200;
   const lN=Math.max(0,Math.round(n(p.lampsN,7))), lSp=Math.max(6,n(p.lampsSpacing,26));
   const lDir=cl(n(p.lampsDir,0),0,360)*Math.PI/180;
   let li2=0;
   const camL=proj.camW||0;
   let lz0=Math.ceil((camL+18)/lSp)*lSp;
   for(let z=lz0;z<camL+L&&li2<lN;z+=lSp,li2++){
    for(const side of [-1,1]){
     const pr=proj(z);
     const poleH=pr.scale*2.4;
     const x=pr.xc+side*(pr.halfW*1.06);
     ctx.strokeStyle=rgba(mix([70,74,80],[150,154,160],sky.light),.9);
     ctx.lineWidth=Math.max(1,pr.scale*0.06);
     ctx.beginPath();ctx.moveTo(x,pr.y);ctx.lineTo(x,pr.y-poleH);ctx.stroke();
     ctx.beginPath();ctx.moveTo(x,pr.y-poleH);ctx.lineTo(x-side*pr.scale*0.5,pr.y-poleH*0.97);ctx.stroke();
     const on=sky.light<0.55;
     if(on){
      const gx=x-side*pr.scale*0.5, gy=pr.y-poleH*0.95;
      const gg=ctx.createRadialGradient(gx,gy,1,gx,gy,pr.scale*1.5);
      gg.addColorStop(0,"rgba(255,236,180,.85)");gg.addColorStop(1,"rgba(255,236,180,0)");
      ctx.fillStyle=gg;ctx.beginPath();ctx.arc(gx,gy,pr.scale*1.5,0,TAU);ctx.fill();
     }
    }
   }
  }
  /* شجر: جذع وفروع وطبقات ورق وظل */
  if(n(p.trees,1)>0.5){
   const L=proj.__zFar||200;
   const r=rnd(4242);
   const tN=Math.max(0,Math.round(n(p.treesN,14))), tSp=Math.max(4,n(p.treesSpacing,11));
   const tDir=cl(n(p.treesDir,0),0,360)*Math.PI/180, tDepth=cl(n(p.treesDepth,1),0,2);
   let ti=0;
   const camT=proj.camW||0;
   let tz0=Math.ceil((camT+14)/tSp)*tSp;
   for(let z=tz0;z<camT+L&&ti<tN;z+=tSp,ti++){
    const r=rnd(4242+Math.round(z/tSp)*7919);
    for(const side of [-1,1]){
     if(r()<0.35+0.30*Math.abs(Math.sin(tDir))*tDepth)continue;
     const zz=z+r()*6*tDepth;
     const pr=proj(zz);
     const x=pr.xc+side*(pr.halfW*1.08+pr.scale*(0.9+r()*1.4));
     const sp0=r();
     const hh=pr.scale*((sp0<0.28?2.9:sp0<0.58?2.1:sp0<0.80?1.5:1.05)+r()*0.9);
     const haze=cl((1-pr.q)*1.2,0,1)*0.75;
     const trunk=rgb(mix(mix([74,58,40],[122,96,64],sky.light),[150,170,175],haze*0.6));
     const leafK=0.78+r()*0.42;
     const leaf=mix(mix([36,78*leafK,46],[96,150*leafK,80],sky.light),[150,170,175],haze);
     /* ظل ناعم تحت الشجرة */
     ctx.save();ctx.globalAlpha=0.16*(0.4+0.6*sky.light);ctx.fillStyle="#000";
     ctx.beginPath();ctx.ellipse(x,pr.y,hh*0.30,hh*0.055,0,0,TAU);ctx.fill();ctx.restore();
     /* جذع */
     ctx.fillStyle=trunk;
     const tw=Math.max(1,hh*0.045);
     ctx.beginPath();
     ctx.moveTo(x-tw,pr.y);ctx.lineTo(x-tw*0.55,pr.y-hh*0.62);
     ctx.lineTo(x+tw*0.55,pr.y-hh*0.62);ctx.lineTo(x+tw,pr.y);ctx.closePath();ctx.fill();
     /* فروع */
     ctx.strokeStyle=trunk;ctx.lineWidth=Math.max(1,tw*0.7);
     for(const [bx,by,ang2] of [[0.55,-0.72],[0.62,-0.48]]){
      ctx.beginPath();ctx.moveTo(x,pr.y-hh*bx);
      ctx.lineTo(x+Math.cos(ang2*1.2)*hh*0.16,pr.y-hh*by);
      ctx.stroke();
     }
     ctx.fillStyle=rgb(leaf);
     if(sp0<0.28){
      /* نخل */
      const crownY=pr.y-hh*0.72;
      for(let f=0;f<7;f++){
       const a=-Math.PI/2+(f-3)*0.34;
       const droop=0.10+0.05*Math.abs(f-3);
       ctx.beginPath();
       ctx.ellipse(x+Math.cos(a)*hh*0.15,crownY+Math.sin(a)*hh*0.06+hh*droop,hh*0.17,hh*0.045,a,0,TAU);ctx.fill();
      }
      ctx.fillStyle=rgb(mix(leaf,[30,50,34],0.35));
      ctx.beginPath();ctx.ellipse(x,crownY,hh*0.055,hh*0.05,0,0,TAU);ctx.fill();
     }else{
      /* شجرة: طبقات ورق فوق بعض */
      const layers=sp0<0.58?4:3;
      for(let li3=0;li3<layers;li3++){
       const k3=li3/(layers-1||1);
       const cy=pr.y-hh*(0.52+k3*0.30);
       const rx=hh*(0.34-k3*0.10), ry=hh*(0.24-k3*0.06);
       ctx.fillStyle=rgb(mix(leaf,[0,0,0],0.10*(1-k3)));
       ctx.beginPath();ctx.ellipse(x+(k3-0.5)*hh*0.06,cy,rx,ry,0,0,TAU);ctx.fill();
      }
      /* لمعة الشمس على الجانب */
      ctx.fillStyle=rgb(mix(leaf,[255,250,220],0.22*sky.light));
      ctx.beginPath();ctx.ellipse(x+hh*0.10,pr.y-hh*0.78,hh*0.13,hh*0.09,0,0,TAU);ctx.fill();
     }
    }
   }
  }
  /* عشب في المقدمة بس (بيخف مع البعد) */
  if(n(p.grassDensity,1)>0.01&&(!sand||dirt)){
   const gd=cl(n(p.grassDensity,1),0,2)*(dirt?0.55:1);
   const nb=Math.round((q.blades||150)*gd);
   const r=rnd(5511);
   const curve0=n(p.curve,0);
   for(let i=0;i<nb;i++){
    const rx=r(), ry2=r(), rl=r();
    const y=hz+(h-hz)*Math.pow(ry2,0.55);
    if(y<hz+(h-hz)*0.30)continue;
    const near=(y-hz)/(h-hz);
    const x=rx*w;
    const qq=cl(near,0,1);
    const halfW0=w*(0.035+0.50*Math.pow(qq,1.05));
    const xc0=w*0.5+curve0*w*0.55*Math.pow(1-qq,2);
    if(Math.abs(x-xc0)<halfW0*1.66)continue;    /* مفيش عشب على الطريق ولا على الرصيف */
    const len=h*0.016*near*(0.6+rl*0.9);
    const sway=Math.sin(t*1.6+x*0.05+rl*6)*len*0.22*cl(n(p.wind,1),0,2);
    const col=dirt?mix([120,104,72],[176,158,112],0.25+near*0.55):mix([44,62,36],[126,150,88],0.25+near*0.55);
    ctx.strokeStyle=rgb(mix(col,mix(sky.bot,[240,244,250],0.6),(1-near)*0.35));
    ctx.lineWidth=Math.max(0.7,h*0.0012*(0.6+near));
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+sway*0.6,y-len*0.6,x+sway,y-len);ctx.stroke();
   }
  }
  /* علامات عبور المشاة */
  if(n(p.pedCross,.35)>0.02){
   const camC=proj.camW||0, perC=76, Lc=proj.__zFar||200;
   for(const cz0 of CROSS_Z){
    const kk=Math.ceil((camC+ZNEAR+2-cz0)/perC);
    const cz=cz0+kk*perC;
    if(cz>camC+Lc)continue;
    const a=proj(cz), b=proj(cz+2.1);
    if(a.q<0.02)continue;
    ctx.fillStyle="rgba(238,238,226,.40)";
    const nSt=7;
    for(let k=0;k<nSt;k++){
     const f0=-0.94+(1.88*k)/nSt, f1=f0+(1.88/nSt)*0.58;
     ctx.beginPath();
     ctx.moveTo(a.xc+f0*a.halfW,a.y);ctx.lineTo(a.xc+f1*a.halfW,a.y);
     ctx.lineTo(b.xc+f1*b.halfW,b.y);ctx.lineTo(b.xc+f0*b.halfW,b.y);
     ctx.closePath();ctx.fill();
    }
   }
  }
  /* ضباب الأفق */
  const hzz=ctx.createLinearGradient(0,hz-h*0.10,0,hz+h*0.16);
  const hm=cl(n(p.haze,.5),0,1);
  hzz.addColorStop(0,rgba(mix(sky.bot,[240,244,250],0.6),0));
  hzz.addColorStop(.42,rgba(mix(sky.bot,[240,244,250],0.7),.55*hm));
  hzz.addColorStop(1,rgba(mix(sky.bot,[240,244,250],0.7),0));
  ctx.fillStyle=hzz;ctx.fillRect(0,hz-h*0.10,w,h*0.26);
 }

 /* ---------------- عربيات ---------------- */
 const KINDS=["car","taxi","tuktuk","bus","car2"];
 function vehicle(p,i){
  const r=rnd(1337+i*977);
  const accM=n(p.accident,0)>0.5;
  const kind=i===901?"ambulance":(i===902?"police":(i>=900?"car":(i===0?"tuktuk":KINDS[i%KINDS.length])));
  const dirK=cl(n(p.carsDir,0),0,360)*Math.PI/180;
  const awayShare=0.5+0.5*Math.cos(dirK);        /* 0° كلهم رايحين، 180° كلهم جايين */
  const away0=(i%2===0)?(awayShare>=0.5):(awayShare>0.5?false:true);
  const away=(accM||i>=900)?false:away0;
  const dir=away?1:-1;
  const lane=(i>=901)?0.50:(away?0.50:-0.50);
  const slot=Math.floor(i/2);
  return {i,kind,dir,lane,away,slot,
   v0:i>=901?15:(i===900?9:(kind==="tuktuk"?7.5:(kind==="bus"?13:16))*(0.85+r()*0.35)*n(p.speed,1)),
   turning:r()<0.35,
   route:kind==="bus"?["الجيزة - الهرم","فيصل - الجيزة","الهرم - المنيب"][i%3]:"",
   z0:5+slot*17+r()*4,
   w:0.5+r()*0.7, ph:r()*TAU,
   col:kind==="ambulance"?"#f0f0ec":(kind==="police"?"#22406e":(kind==="car2"?"#c9524f":(kind==="bus"?"#3f7f6a":"#3f78c9")))};
 }
 function carZ(car,t){
  const v=car.v0*(1+0.16*Math.sin(car.w*t+car.ph)+0.05*Math.sin(2.3*car.w*t));
  const slow=car.kind==="tuktuk"?(t-0.42*Math.sin(t*0.95+car.ph)):t;   /* التوك توك بيقف ويكمل */
  const s=car.v0*(slow-(0.16/car.w)*Math.cos(car.w*t+car.ph)-(0.05/(2.3*car.w))*Math.cos(2.3*car.w*t));
  return car.z0+car.dir*s;   /* البعيدة بتزيد بعد، والجاية بتقرّب */
 }
 let W_CAMW=0;   /* مكان الكاميرا في العالم — بيتظبط كل فريم */
 function wrapZ(z,far){
  /* إعادة تدوير على الطريق، حوالين الكاميرا: العربيات والناس بيفضلوا في المشهد مهما مشت */
  const span=far-3;
  const base=W_CAMW;
  let u=((z-base-3)%span+span)%span;
  return base+3+u;
 }
 function rr(ctx,x,y,w,h,r){
 ctx.beginPath();
 ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
/* عربية من ورا (بعيدة) أو من قدام (جاية) — زي ما بتشوفها على طريق بيمشي بعيد */
/* ---------------- أبعاد العربية ---------------- */
function carDims(car,pr){
  const half=pr.halfW;
  const W=half*(car.kind==="bus"?0.62:(car.kind==="tuktuk"?0.42:0.53));
  const H=W*(car.kind==="bus"?1.45:(car.kind==="tuktuk"?1.30:0.74));
  return {W,H};
}
/* زجاج حقيقي: باطن غامق، اللي جوه بيبان، صبغة خفيفة، ولمعة فوق */
function glassPanel(ctx,path,box,sky,occ){
  ctx.save();
  ctx.beginPath();path();ctx.closePath();
  ctx.fillStyle="rgba(20,26,34,.92)";ctx.fill();
  ctx.save();ctx.clip();
  if(occ)occ();
  const bw=box.x1-box.x0, bh=box.y1-box.y0;
  ctx.fillStyle="rgba(146,180,212,"+(0.13+0.13*sky.light).toFixed(3)+")";
  ctx.fillRect(box.x0,box.y0,bw,bh);
  ctx.globalAlpha=0.09+0.11*sky.light;ctx.fillStyle="#ffffff";
  ctx.beginPath();
  ctx.moveTo(box.x0+bw*0.04,box.y1);ctx.lineTo(box.x0+bw*0.34,box.y0);
  ctx.lineTo(box.x0+bw*0.50,box.y0);ctx.lineTo(box.x0+bw*0.20,box.y1);
  ctx.closePath();ctx.fill();
  ctx.globalAlpha=0.06;
  ctx.beginPath();
  ctx.moveTo(box.x0+bw*0.60,box.y1);ctx.lineTo(box.x0+bw*0.80,box.y0);
  ctx.lineTo(box.x0+bw*0.88,box.y0);ctx.lineTo(box.x0+bw*0.68,box.y1);
  ctx.closePath();ctx.fill();
  ctx.restore();
  ctx.beginPath();path();ctx.closePath();
  ctx.strokeStyle="rgba(232,240,248,.24)";ctx.lineWidth=Math.max(1,bh*0.03);ctx.stroke();
  ctx.restore();
}
function occupant(ctx,cx,cy,s,skin,shirt,cap,hands){
  ctx.fillStyle=shirt;
  rr(ctx,cx-s*1.75,cy+s*0.80,s*3.5,s*2.1,s*0.55);ctx.fill();
  ctx.fillStyle=skin;
  ctx.fillRect(cx-s*0.38,cy+s*0.42,s*0.76,s*0.55);
  ctx.beginPath();ctx.arc(cx,cy,s,0,TAU);ctx.fill();
  if(cap){
   ctx.fillStyle="rgba(28,32,38,.92)";
   ctx.beginPath();ctx.arc(cx,cy-s*0.10,s*1.02,Math.PI,TAU);ctx.fill();
   ctx.fillRect(cx-s*1.06,cy-s*0.18,s*2.12,s*0.26);
  }else{
   ctx.fillStyle="rgba(32,27,23,.78)";
   ctx.beginPath();ctx.arc(cx,cy-s*0.16,s*0.99,Math.PI*1.02,TAU*0.99);ctx.fill();
  }
  if(hands){
   ctx.fillStyle=skin;
   for(const hx of hands){ctx.beginPath();ctx.arc(hx,cy+s*1.05,s*0.34,0,TAU);ctx.fill()}
  }
}
/* عجلة أسطوانة: جسم الكاوتش + جنب الكاوتش + الجنط والصرة، وبتلف مع السرعة */
function drawWheel(ctx,cx,cyBot,tyreW,dia,spin,dk,rimCol,steer,side,clipY){
  const hh=dia, tw=tyreW, cy=cyBot-hh;
  const sgn=(side===0?0:(side||1));
  ctx.save();
  /* الجزء اللي تحت حد البدن بس هو اللي بيبان */
  if(clipY!=null){ctx.beginPath();ctx.rect(cx-tw*4,clipY,tw*8,hh*3);ctx.clip()}
  if(steer){ctx.translate(cx,cyBot);ctx.rotate(steer*0.16);ctx.translate(-cx,-cyBot)}
  /* جسم الأسطوانة (المداس) مايل بره شوية */
  ctx.fillStyle="#141519";
  rr(ctx,cx+sgn*tw*0.40-tw*0.5,cy,tw,hh,tw*0.38);ctx.fill();
  /* جنب الكاوتش اللي ناحية الكاميرا */
  ctx.beginPath();ctx.ellipse(cx,cy+hh*0.5,tw*0.95,hh*0.5,0,0,TAU);
  ctx.fillStyle="#1c1e23";ctx.fill();
  ctx.strokeStyle="rgba(58,60,66,.9)";ctx.lineWidth=Math.max(1,tw*0.10);ctx.stroke();
  /* الجنط جوّه الجنب */
  const rx=tw*0.60, ry=hh*0.30, my=cy+hh*0.5;
  ctx.beginPath();ctx.ellipse(cx,my,rx,ry,0,0,TAU);
  ctx.fillStyle=rimCol||"#b9bec6";ctx.fill();
  ctx.beginPath();ctx.ellipse(cx,my,rx*0.62,ry*0.62,0,0,TAU);
  ctx.fillStyle="rgba(28,30,34,.62)";ctx.fill();
  if(dk>0.12){
   ctx.fillStyle="#767c84";
   ctx.beginPath();ctx.ellipse(cx,my,rx*0.24,ry*0.26,0,0,TAU);ctx.fill();
   ctx.fillStyle="#2a2d32";
   for(let k=0;k<5;k++){
    const a=spin+k*TAU/5;
    ctx.beginPath();ctx.ellipse(cx+Math.cos(a)*rx*0.46,my+Math.sin(a)*ry*0.46,rx*0.09,ry*0.12,0,0,TAU);ctx.fill();
   }
   ctx.globalAlpha=0.32;ctx.fillStyle="#fff";
   ctx.beginPath();ctx.ellipse(cx-rx*0.30,my-ry*0.34,rx*0.20,ry*0.18,0,0,TAU);ctx.fill();
   ctx.globalAlpha=1;
  }
  ctx.restore();
}
/* قوس العجلة: فتحة غامقة فوق الكاوتش */
function arch(ctx,cx,cy,rx,ry,a){
  ctx.save();ctx.globalAlpha=a==null?0.55:a;ctx.fillStyle="#101114";
  ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,Math.PI,TAU);ctx.fill();ctx.restore();
}
function drawEmergency(ctx,car,pr,sky,t){
  const dim=carDims(car,pr),W=dim.W,H=dim.H;
  const x=pr.xc+car.lane*pr.halfW,y=pr.y;
  const amb=car.kind==="ambulance";
  ctx.save();ctx.translate(x,y);
  ctx.fillStyle=amb?"#d23a34":"#f2f2ee";
  rr(ctx,-W*0.47,-H*0.50,W*0.94,H*0.075,W*0.01);ctx.fill();
  if(amb){
   ctx.fillStyle="#f6f6f2";rr(ctx,-W*0.09,-H*0.70,W*0.18,H*0.15,W*0.01);ctx.fill();
   ctx.fillStyle="#d23a34";
   ctx.fillRect(-W*0.012,-H*0.68,W*0.024,H*0.11);ctx.fillRect(-W*0.05,-H*0.635,W*0.10,H*0.024);
  }
  ctx.fillStyle=amb?"#d23a34":"#1b2a44";
  ctx.font="700 "+Math.max(6,Math.round(H*0.075))+"px system-ui,sans-serif";
  ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(amb?"إسعاف":"شرطة",0,-H*0.46);
  const ph=Math.floor(t*5)%2;
  const bw=W*0.46,bh=H*0.085,by=-H*1.13;
  for(const k of [0,1]){
   const on=(ph===k);
   const col=k===0?[235,40,40]:[50,100,245];
   const cx=(k===0?-1:1)*bw*0.25;
   if(on){
    const g=ctx.createRadialGradient(cx,by+bh*0.5,0,cx,by+bh*0.5,W*0.55);
    g.addColorStop(0,"rgba("+col.join(",")+",.55)");g.addColorStop(1,"rgba("+col.join(",")+",0)");
    ctx.fillStyle=g;ctx.fillRect(cx-W*0.6,by-W*0.5,W*1.2,W*1.1);
   }
   ctx.fillStyle=on?"rgb("+col.join(",")+")":"rgb("+col.map(c=>c*0.35|0).join(",")+")";
   rr(ctx,cx-bw*0.25,by,bw*0.5,bh,bh*0.3);ctx.fill();
  }
  ctx.restore();
}
function drawCar(ctx,car,pr,sky,t,w,sunK){
  const dim=carDims(car,pr), W=dim.W, H=dim.H;
  const wander=car.kind==="tuktuk"?Math.sin(t*0.8+car.ph)*0.07:Math.sin(t*0.33+car.ph)*0.025;
  const steer=car.kind==="tuktuk"?Math.cos(t*0.8+car.ph)*0.5:Math.cos(t*0.33+car.ph)*0.18;
  const x=pr.xc+(car.lane+wander)*pr.halfW, y=pr.y;
  const away=car.away;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=(col)=>mix(col,hazeCol,fog);
  const lit=sky.light<0.62;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const dk=cl((pr.q-0.30)/0.28,0,1);
  const body=tint(hexToRgb(car.col));
  const dark=(c,k)=>rgb(mix(c,[0,0,0],k));
  const lighten=(c,k)=>rgb(mix(c,[255,255,255],k));
  const v=car.variant||0;
  const SKIN=["#c98f63","#8d5a3a","#e0b48c"][v%3];
  const SHIRT=["#e8e4dc","#4a6a8a","#8a5a4a"][v%3];
  const rim=rgb(mix([190,194,200],hazeCol,fog));
  const spin=car.dir*car.v0*t*pr.scale/Math.max(1,W);
  const blink=car.turning&&((t*1.4+car.ph)%1<0.5);
  const dirt=(y0,y1,al)=>{
   const dg=ctx.createLinearGradient(0,y0,0,y1);
   dg.addColorStop(0,"rgba(94,82,64,0)");dg.addColorStop(1,"rgba(94,82,64,"+(al*dk).toFixed(3)+")");
   ctx.fillStyle=dg;
  };
  ctx.save();ctx.globalAlpha=nearA;ctx.translate(x,y);
  ctx.save();ctx.globalAlpha=.32*(0.35+0.65*sky.light);ctx.fillStyle="#000";
  const sx=((sunK!==undefined?sunK:0.5)-0.5)*W*1.4;
  ctx.beginPath();ctx.ellipse(sx,-W*0.02,W*0.64,W*0.13,0,0,TAU);ctx.fill();ctx.restore();
  if(lit&&!away&&dk>0.05){
   const cg=ctx.createLinearGradient(0,-H*0.20,0,H*1.1);
   cg.addColorStop(0,"rgba(255,244,206,"+(0.24*dk).toFixed(3)+")");
   cg.addColorStop(1,"rgba(255,244,206,0)");
   ctx.fillStyle=cg;
   ctx.beginPath();
   ctx.moveTo(-W*0.44,-H*0.20);ctx.lineTo(W*0.44,-H*0.20);
   ctx.lineTo(W*1.5,H*1.1);ctx.lineTo(-W*1.5,H*1.1);ctx.closePath();ctx.fill();
  }
  const wheel=(cx,cyBot,ww,hh,st,side,clipY)=>{drawWheel(ctx,cx,cyBot,ww,hh,spin,dk,rim,st||0,side,clipY)};
  /* ===== بدن بيتلف مع الكاميرا: جنب حقيقي بدل إسقاط مسطح ===== */
  const ya=pr.yaw||0, sa=Math.sin(ya), ca=Math.cos(ya);
  const sAbs=Math.min(1,Math.abs(sa)), cAbs=Math.max(0.38,Math.abs(ca));
  const Lf=(car.kind==="bus"?2.85:(car.kind==="tuktuk"?2.00:2.15));
  const Lpx=W*Lf, sidePx=Lpx*sAbs, sgn=sa>=0?1:-1;
  const yawOn=sAbs>0.05;
  if(yawOn){
   ctx.save();
   ctx.translate(sgn*(-sidePx*0.5+W*cAbs*0.5),0);
   ctx.scale(sgn*sidePx/Lpx,1);
   ctx.transform(1,-0.045*sgn,0,1,0,0);
   const L=Lpx;
   const swheel=(cx,r)=>{
    ctx.fillStyle="#15171b";ctx.beginPath();ctx.arc(cx,-r,r,0,TAU);ctx.fill();
    ctx.strokeStyle="rgba(70,72,78,.55)";ctx.lineWidth=Math.max(1,r*0.10);ctx.stroke();
    ctx.fillStyle=rim;ctx.beginPath();ctx.arc(cx,-r,r*0.56,0,TAU);ctx.fill();
    ctx.fillStyle="rgba(30,32,36,.78)";ctx.beginPath();ctx.arc(cx,-r,r*0.34,0,TAU);ctx.fill();
    ctx.fillStyle="#6e747c";ctx.beginPath();ctx.arc(cx,-r,r*0.13,0,TAU);ctx.fill();
   };
   const sarch=(cx,r)=>{ctx.save();ctx.fillStyle="rgba(14,16,20,.75)";
    ctx.beginPath();ctx.ellipse(cx,-r*0.98,r*1.22,r*1.24,0,Math.PI,TAU);ctx.fill();ctx.restore()};
   /* هيكل الجنب — التوك توك بدنه واطي والجنب مفتوح */
   ctx.fillStyle=rgb(body);
   if(car.kind==="tuktuk")rr(ctx,0,-H*0.44,L,H*0.44,W*0.035);else rr(ctx,0,-H,L,H*0.98,W*0.035);
   ctx.fill();
   if(car.kind!=="tuktuk"){
    /* خط الكتف */
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.34),0.22);
    rr(ctx,0,-H*0.665,L,H*0.020,0);ctx.fill();}
   /* تنورة غامقة + تراب تحت */
   ctx.fillStyle=rgba([0,0,0],0.15);rr(ctx,0,-H*0.15,L,H*0.15,0);ctx.fill();
   if(dk>0.12){const dg=ctx.createLinearGradient(0,-H*0.30,0,0);
    dg.addColorStop(0,"rgba(94,82,64,0)");dg.addColorStop(1,"rgba(94,82,64,"+(0.42*dk).toFixed(3)+")");
    ctx.fillStyle=dg;rr(ctx,0,-H*0.30,L,H*0.30,0);ctx.fill()}
   /* مفصلات الأبواب */
   if(dk>0.12&&car.kind!=="tuktuk"){
    ctx.strokeStyle=rgba([0,0,0],0.22*dk);ctx.lineWidth=Math.max(1,W*0.010);
    const dx=car.kind==="bus"?L*0.22:L*0.46;
    ctx.beginPath();ctx.moveTo(dx,-H*0.62);ctx.lineTo(dx,-H*0.06);ctx.stroke();
   }
   if(car.kind==="bus"){
    /* شبابيك طويلة + قوايم + باب قدام */
    const wy=-H*0.865, wh=H*0.30;
    ctx.fillStyle="rgba(24,30,38,.93)";rr(ctx,L*0.05,wy,L*0.90,wh,W*0.02);ctx.fill();
    if(dk>0.10){
     const s=wh*0.30;
     for(let k=0;k<5;k++){
      const cx=L*(0.13+0.175*k);
      ctx.fillStyle="rgba(20,26,34,.95)";ctx.beginPath();ctx.arc(cx,wy+wh*0.72,s,Math.PI,TAU);ctx.fill();
      ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(cx,wy+wh*0.60,s*0.86,0,TAU);ctx.fill();
      ctx.fillStyle=SHIRT;rr(ctx,cx-s*1.5,wy+wh*0.86,s*3.0,s*0.9,s*0.4);ctx.fill();
     }
    }
    ctx.fillStyle=rgba([230,238,246],0.16);rr(ctx,L*0.05,wy,L*0.90,wh,W*0.02);ctx.fill();
    ctx.strokeStyle=rgba([18,22,28],0.85);ctx.lineWidth=Math.max(1,W*0.014);
    for(let k=0;k<=5;k++){const px=L*(0.05+0.90*k/5);
     ctx.beginPath();ctx.moveTo(px,wy);ctx.lineTo(px,wy+wh);ctx.stroke()}
    /* الباب */
    ctx.fillStyle=rgba([22,28,36],0.90);rr(ctx,L*0.005,-H*0.90,L*0.075,H*0.86,W*0.02);ctx.fill();
    ctx.fillStyle=rgba([230,238,246],0.14);rr(ctx,L*0.012,-H*0.86,L*0.060,H*0.50,W*0.015);ctx.fill();
    /* شريط الدهان */
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.55),0.75);
    rr(ctx,0,-H*0.50,L,H*0.045,0);ctx.fill();
    sarch(L*0.16,H*0.115);sarch(L*0.80,H*0.115);
    swheel(L*0.16,H*0.115);swheel(L*0.80,H*0.115);
    /* رف سقف جانبي */
    ctx.strokeStyle=rgba([52,56,62],0.8);ctx.lineWidth=Math.max(1,W*0.016);
    ctx.beginPath();ctx.moveTo(L*0.04,-H*1.055);ctx.lineTo(L*0.96,-H*1.055);ctx.stroke();
   }else if(car.kind==="tuktuk"){
    /* توك توك من الجنب: الصالون مفتوح على الآخر — قوايم رفيعة وسقف قماش بس */
    const roofY=-H*0.99, floorY=-H*0.44;
    /* ضلمة جوّه الصالون */
    const gI=ctx.createLinearGradient(0,roofY,0,floorY);
    gI.addColorStop(0,"rgba(10,12,16,.62)");gI.addColorStop(1,"rgba(26,22,18,.80)");
    ctx.fillStyle=gI;rr(ctx,L*0.04,roofY,L*0.92,floorY-roofY,0);ctx.fill();
    /* بنش + راكبين */
    ctx.fillStyle="rgba(78,62,48,.95)";rr(ctx,L*0.30,floorY-H*0.055,L*0.56,H*0.055,W*0.01);ctx.fill();
    if(dk>0.10){
     for(const kx of [0.44,0.70]){
      const cx=L*kx,s=H*0.115;
      ctx.fillStyle="rgba(16,18,22,.85)";ctx.beginPath();ctx.arc(cx,floorY-H*0.19,s*0.72,Math.PI,TAU);ctx.fill();
      ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(cx,floorY-H*0.205,s*0.60,0,TAU);ctx.fill();
      ctx.fillStyle=SHIRT;rr(ctx,cx-s*1.0,floorY-H*0.16,s*2.0,s*0.75,s*0.3);ctx.fill();
     }
    }
    /* القوايم الرفيعة */
    ctx.fillStyle=dark(body,.32);
    for(const px of [L*0.07,L*0.50,L*0.93]){rr(ctx,px,roofY-H*0.01,W*0.020,floorY-roofY+H*0.01,0);ctx.fill()}
    /* سقف القماش ببروز وحرف مايل */
    ctx.fillStyle=rgba(mix(body,[0,0,0],0.44),0.96);
    ctx.beginPath();ctx.moveTo(L*0.01,roofY-H*0.055);ctx.lineTo(L*0.99,roofY-H*0.055);
    ctx.lineTo(L*0.96,roofY);ctx.lineTo(L*0.04,roofY);ctx.closePath();ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.12)";rr(ctx,L*0.03,roofY-H*0.055,L*0.94,H*0.011,0);ctx.fill();
    /* اللوحة المدهونة على البدن الواطي + ملصقات */
    const st2=["#c8402f","#2f6ab0","#2f8a52","#e0a020"][v%4];
    ctx.fillStyle=st2;rr(ctx,L*0.02,-H*0.34,L*0.94,H*0.20,0);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(255,255,255,.75)";rr(ctx,L*0.10,-H*0.30,L*0.16,H*0.045,W*0.008);ctx.fill();
     ctx.fillStyle="rgba(240,230,200,.9)";rr(ctx,L*0.34,-H*0.30,L*0.10,H*0.055,W*0.008);ctx.fill();
    }
    /* صندوق ورا */
    ctx.fillStyle=rgba(mix(body,[0,0,0],0.12),1);rr(ctx,L*0.88,-H*0.70,L*0.12,H*0.62,W*0.02);ctx.fill();
    sarch(L*0.14,H*0.135);sarch(L*0.78,H*0.135);
    swheel(L*0.14,H*0.135);swheel(L*0.78,H*0.135);
   }else{
    /* عربية: كابينة، شباكين، عمود، مراية، عجلتين */
    const roofY=-H*1.0;
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.10),1);
    ctx.beginPath();ctx.moveTo(L*0.26,-H*0.60);ctx.lineTo(L*0.34,roofY);
    ctx.lineTo(L*0.72,roofY);ctx.lineTo(L*0.80,-H*0.60);ctx.closePath();ctx.fill();
    const wy=-H*0.90, wh=H*0.26;
    ctx.fillStyle="rgba(24,30,38,.92)";
    rr(ctx,L*0.345,wy,L*0.155,wh,W*0.012);ctx.fill();
    rr(ctx,L*0.525,wy,L*0.175,wh,W*0.012);ctx.fill();
    if(dk>0.10){
     const s=wh*0.32;
     ctx.fillStyle=SKIN;ctx.beginPath();ctx.arc(L*0.425,wy+wh*0.52,s,0,TAU);ctx.fill();
     ctx.fillStyle=SHIRT;rr(ctx,L*0.425-s*1.4,wy+wh*0.78,s*2.8,s*0.9,s*0.4);ctx.fill();
    }
    ctx.fillStyle=rgba([230,238,246],0.15);
    rr(ctx,L*0.345,wy,L*0.155,wh,W*0.012);ctx.fill();
    rr(ctx,L*0.525,wy,L*0.175,wh,W*0.012);ctx.fill();
    /* مقبض الباب */
    if(dk>0.15){ctx.fillStyle=rgba([40,44,50],0.8);rr(ctx,L*0.50,-H*0.56,L*0.05,H*0.035,W*0.01);ctx.fill()}
    /* مراية */
    if(dk>0.15){ctx.fillStyle=dark(body,.35);rr(ctx,L*0.30,-H*0.70,W*0.035,H*0.075,W*0.01);ctx.fill()}
    sarch(L*0.20,H*0.145);sarch(L*0.76,H*0.145);
    swheel(L*0.20,H*0.145);swheel(L*0.76,H*0.145);
   }
   ctx.fillStyle="rgba(0,0,0,"+(0.10+0.10*sAbs).toFixed(3)+")";
   rr(ctx,0,-H,L,H*0.98,W*0.035);ctx.fill();
   ctx.restore();
  }
  ctx.save();
  if(yawOn){ctx.translate(-sgn*sidePx*0.5,0);ctx.scale(cAbs,1)}

  if(car.kind==="bus"){
   /* ---- أتوبيس ---- */
   ctx.fillStyle=rgb(body);rr(ctx,-W*0.5,-H,W,H*0.98,W*0.04);ctx.fill();
   if(dk>0.08){
    ctx.fillStyle=rgba(mix(body,[255,255,255],0.35),0.26*dk);
    rr(ctx,-W*0.5,-H*0.70,W,H*0.028,0);ctx.fill();
    ctx.strokeStyle=rgba([0,0,0],0.20*dk);ctx.lineWidth=Math.max(1,W*0.012);
    for(const fx of [-W*0.26,W*0.10]){ctx.beginPath();ctx.moveTo(fx,-H*0.68);ctx.lineTo(fx,-H*0.20);ctx.stroke()}
   }
   if(away){
    const wX=-W*0.40,wY=-H*0.90,wW=W*0.80,wH=H*0.32;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.17;
      for(let row=0;row<2;row++)for(let k=0;k<3;k++)
       occupant(ctx,wX+wW*(0.22+0.28*k),wY+wH*(0.36+0.40*row),s,SKIN,SHIRT,k===1);
    });
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.5,-H*0.46,W,H*0.20,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#ff5a4a":"#c8402f";
    rr(ctx,-W*0.46,-H*0.32,W*0.14,H*0.10,W*0.02);ctx.fill();
    rr(ctx,W*0.32,-H*0.32,W*0.14,H*0.10,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.9)";rr(ctx,-W*0.13,-H*0.19,W*0.26,H*0.075,W*0.015);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.085).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.152);
     ctx.strokeStyle=rgba([60,64,70],0.75);ctx.lineWidth=Math.max(1,W*0.014);
     ctx.beginPath();ctx.moveTo(-W*0.42,-H*1.02);ctx.lineTo(W*0.42,-H*1.02);ctx.stroke();
     for(const px of [-W*0.30,0,W*0.30]){ctx.beginPath();ctx.moveTo(px,-H*1.02);ctx.lineTo(px,-H*1.07);ctx.stroke()}
    }
   }else{
    ctx.fillStyle=dark(body,.35);rr(ctx,-W*0.46,-H*1.02,W*0.92,H*0.19,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#ffe9a8":"#f4f2e2";
    rr(ctx,-W*0.36,-H*0.985,W*0.72,H*0.115,W*0.012);ctx.fill();
    const bW0=W*0.72;
    if(bW0>26){
     const bW=W*0.72, fsz=Math.min(H*0.11,W*0.20);
     ctx.fillStyle="#1c2026";ctx.font="bold "+fsz.toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";
     const txt=car.route||"الجيزة - الهرم";
     const mw=ctx.measureText(txt).width;
     ctx.save();
     if(mw>bW*0.92){ctx.translate(0,-H*0.925);ctx.scale((bW*0.92)/mw,1);ctx.translate(0,H*0.925)}
     ctx.fillText(txt,0,-H*0.925);
     ctx.restore();
    }
    /* حمالة سقف */
    ctx.strokeStyle=rgba([52,56,62],0.85);ctx.lineWidth=Math.max(1,W*0.018);
    ctx.beginPath();ctx.moveTo(-W*0.40,-H*1.06);ctx.lineTo(W*0.40,-H*1.06);ctx.stroke();
    for(const px of [-W*0.32,0,W*0.32]){
     ctx.beginPath();ctx.moveTo(px,-H*1.06);ctx.lineTo(px,-H*1.11);ctx.stroke();
     ctx.beginPath();ctx.moveTo(px,-H*1.11);ctx.lineTo(px+W*0.06,-H*1.11);ctx.stroke();
    }
    const wX=-W*0.44,wY=-H*0.84,wW=W*0.88,wH=H*0.38;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.16;
      occupant(ctx,wX+wW*0.78,wY+wH*0.42,s,SKIN,SHIRT,false,[wX+wW*0.62,wX+wW*0.94]);
      occupant(ctx,wX+wW*0.22,wY+wH*0.54,s*0.9,["#8d5a3a","#c98f63"][v%2],SHIRT,false);
    });
    ctx.fillStyle=dark(body,.45);rr(ctx,-W*0.5,-H*0.32,W,H*0.32,W*0.02);ctx.fill();
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    rr(ctx,-W*0.40,-H*0.27,W*0.16,H*0.09,W*0.02);ctx.fill();
    rr(ctx,W*0.24,-H*0.27,W*0.16,H*0.09,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.9)";rr(ctx,-W*0.13,-H*0.22,W*0.26,H*0.07,W*0.015);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.075).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٥١٨",0,-H*0.185);
    }
   }
   if(dk>0.05){dirt(-H*0.30,0,0.40);rr(ctx,-W*0.5,-H*0.30,W,H*0.30,W*0.02);ctx.fill()}
   arch(ctx,-W*0.34,-W*0.04,W*0.15,W*0.20,0.5);arch(ctx,W*0.34,-W*0.04,W*0.15,W*0.20,0.5);
   wheel(-W*0.34,0,W*0.13,W*0.34,0,-1,-W*0.13);wheel(W*0.34,0,W*0.13,W*0.34,0,1,-W*0.13);
  }else if(car.kind==="tuktuk"){
   /* ---- توك توك بجاج: عجلة قدام، اتنين ورا، صالون ضيق مفتوح، مظلة على عواميد ---- */
   const stripe=["#c8402f","#2f6ab0","#2f8a52","#e0a020"][v%4];
   const lowY=-W*0.30;
   if(away){
    /* بدن ضيق بكتف مايل وسقف مدور */
    ctx.fillStyle=rgb(body);
    ctx.beginPath();
    ctx.moveTo(-W*0.38,lowY);
    ctx.lineTo(-W*0.40,-H*0.60);
    ctx.quadraticCurveTo(-W*0.40,-H*0.88,-W*0.30,-H*0.88);
    ctx.lineTo(W*0.30,-H*0.88);
    ctx.quadraticCurveTo(W*0.40,-H*0.88,W*0.40,-H*0.60);
    ctx.lineTo(W*0.38,lowY);
    ctx.closePath();ctx.fill();
    /* الصالون المفتوح: فتحة كبيرة مدورة، بنش وراكبين */
    const wX=-W*0.31,wY=-H*0.82,wW=W*0.62,wH=H*0.38;
    ctx.fillStyle="rgba(20,22,28,.94)";rr(ctx,wX,wY,wW,wH,W*0.07);ctx.fill();
    ctx.save();ctx.beginPath();rr(ctx,wX,wY,wW,wH,W*0.07);ctx.clip();
    /* مسند البنش */
    ctx.fillStyle="rgba(72,60,48,.95)";rr(ctx,wX,wY+wH*0.66,wW,wH*0.14,0);ctx.fill();
    const s2=wH*0.175;
    occupant(ctx,wX+wW*0.31,wY+wH*0.42,s2,["#8d5a3a","#a9714c"][v%2],SHIRT,false);
    occupant(ctx,wX+wW*0.69,wY+wH*0.44,s2*0.95,["#a9714c","#c98f63"][v%2],["#2f3a44","#8a5a4a"][v%2],false);
    ctx.restore();
    /* ستارة فينيل ملفوفة على جنب الفتحة */
    if(dk>0.25){
     ctx.fillStyle=rgba(mix(hexToRgb(stripe),[0,0,0],0.15),0.9);
     rr(ctx,-W*0.38,-H*0.80,W*0.06,H*0.34,W*0.025);ctx.fill();
     rr(ctx,W*0.32,-H*0.80,W*0.06,H*0.34,W*0.025);ctx.fill();
    }
    /* عواميد الصالون */
    ctx.fillStyle=dark(body,.45);
    rr(ctx,-W*0.34,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    rr(ctx,W*0.295,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    /* المظلة فوق ببروز */
    ctx.fillStyle=lighten(body,.20);
    ctx.beginPath();rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.11,W*0.045);ctx.fill();
    ctx.fillStyle=dark(body,.25);
    rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.03,W*0.014);ctx.fill();
    /* شنطة مزوّقة + استيكرات */
    ctx.fillStyle=rgb(hexToRgb(stripe));rr(ctx,-W*0.37,-H*0.40,W*0.74,H*0.13,W*0.02);ctx.fill();
    if(dk>0.2){
     ctx.fillStyle="rgba(255,240,180,.9)";
     for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(-W*0.20+k*W*0.20,-H*0.335,W*0.038,0,TAU);ctx.fill()}
    }
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.37,-H*0.27,W*0.74,H*0.16,W*0.02);ctx.fill();
    /* لمبات وشفاطة وشكمان */
    ctx.fillStyle=lit?"#ff6a55":"#c8402f";
    rr(ctx,-W*0.34,-H*0.24,W*0.09,H*0.08,W*0.02);ctx.fill();
    rr(ctx,W*0.25,-H*0.24,W*0.09,H*0.08,W*0.02);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.34,-H*0.235,W*0.07,H*0.07,W*0.01);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.92)";rr(ctx,-W*0.11,-H*0.185,W*0.22,H*0.075,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.07).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٣٩٨٧",0,-H*0.148);
     /* مراية على عمود */
     ctx.strokeStyle=dark(body,.3);ctx.lineWidth=Math.max(1,W*0.022);
     ctx.beginPath();ctx.moveTo(-W*0.40,-H*0.72);ctx.lineTo(-W*0.56,-H*0.78);ctx.stroke();
     ctx.fillStyle="rgba(200,214,228,.8)";rr(ctx,-W*0.62,-H*0.82,W*0.09,H*0.075,W*0.01);ctx.fill();
    }
    ctx.fillStyle=rgb(mix([92,94,100],hazeCol,fog));rr(ctx,W*0.26,-W*0.14,W*0.09,W*0.10,W*0.02);ctx.fill();
    if(dk>0.05){dirt(lowY,0,0.45);rr(ctx,-W*0.36,lowY,W*0.72,-lowY,W*0.02);ctx.fill()}
    /* العجل الورا مدسوس تحت البدن */
    wheel(-W*0.24,0,W*0.11,W*0.30,0,-1,-W*0.13);wheel(W*0.24,0,W*0.11,W*0.30,0,1,-W*0.13);
   }else{
    /* توك توك من قدام: عجلة واحدة وسواق تحت المظلة */
    ctx.fillStyle=rgb(body);
    ctx.beginPath();
    ctx.moveTo(-W*0.30,lowY);ctx.lineTo(-W*0.36,-H*0.62);
    ctx.lineTo(-W*0.30,-H*0.86);ctx.lineTo(W*0.30,-H*0.86);
    ctx.lineTo(W*0.36,-H*0.62);ctx.lineTo(W*0.30,lowY);
    ctx.closePath();ctx.fill();
    /* المظلة */
    ctx.fillStyle=lighten(body,.20);
    rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.11,W*0.045);ctx.fill();
    ctx.fillStyle=dark(body,.25);rr(ctx,-W*0.46,-H*0.95,W*0.92,H*0.03,W*0.014);ctx.fill();
    ctx.fillStyle=dark(body,.45);
    rr(ctx,-W*0.34,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    rr(ctx,W*0.295,-H*0.84,W*0.045,H*0.52,W*0.01);ctx.fill();
    const wX=-W*0.28,wY=-H*0.80,wW=W*0.56,wH=H*0.26;
    glassPanel(ctx,()=>{rr(ctx,wX,wY,wW,wH,W*0.02)},{x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s3=wH*0.30;
      occupant(ctx,wX+wW*0.50,wY+wH*0.50,s3,SKIN,SHIRT,true,[wX+wW*0.24,wX+wW*0.76]);
    });
    ctx.fillStyle=rgb(hexToRgb(stripe));rr(ctx,-W*0.34,-H*0.50,W*0.68,H*0.10,W*0.02);ctx.fill();
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.30,-H*0.36,W*0.60,H*0.22,W*0.025);ctx.fill();
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    ctx.beginPath();ctx.arc(0,-H*0.30,W*0.06,0,TAU);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";ctx.beginPath();ctx.arc(W*0.28,-H*0.42,W*0.05,0,TAU);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,226,.92)";rr(ctx,-W*0.11,-H*0.20,W*0.22,H*0.07,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.068).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٣٩٨٧",0,-H*0.165);
    }
    ctx.strokeStyle=dark(body,.3);ctx.lineWidth=Math.max(1,W*0.022);
    for(const sgn of [-1,1]){
     ctx.beginPath();ctx.moveTo(sgn*W*0.34,-H*0.74);ctx.lineTo(sgn*W*0.52,-H*0.80);ctx.stroke();
     ctx.fillStyle="rgba(200,214,228,.8)";
     rr(ctx,sgn*W*0.52-(sgn>0?0:W*0.09),-H*0.84,W*0.09,H*0.07,W*0.01);ctx.fill();
    }
    if(dk>0.05){dirt(lowY,0,0.42);rr(ctx,-W*0.30,lowY,W*0.60,-lowY,W*0.02);ctx.fill()}
    wheel(0,0,W*0.12,W*0.30,steer,0);
   }
  }else{
   /* ---- عربية ملاكي / تاكسي ---- */
   const taxi=car.kind==="taxi";
   const lowY=-W*0.30;
   /* بدن منحني: قاعدة عريضة، كتف مايل، خط كتف */
   ctx.fillStyle=rgb(body);
   ctx.beginPath();
   ctx.moveTo(-W*0.50,lowY);
   ctx.quadraticCurveTo(-W*0.53,-H*0.40,-W*0.48,-H*0.66);
   ctx.quadraticCurveTo(-W*0.46,-H*0.80,-W*0.38,-H*0.83);
   ctx.lineTo(W*0.38,-H*0.83);
   ctx.quadraticCurveTo(W*0.46,-H*0.80,W*0.48,-H*0.66);
   ctx.quadraticCurveTo(W*0.53,-H*0.40,W*0.50,lowY);
   ctx.closePath();ctx.fill();
   /* كابينة بزجاج مايل */
   ctx.fillStyle=lighten(body,.05);
   ctx.beginPath();
   ctx.moveTo(-W*0.43,-H*0.79);ctx.quadraticCurveTo(-W*0.39,-H*1.03,-W*0.29,-H*1.05);
   ctx.lineTo(W*0.29,-H*1.05);ctx.quadraticCurveTo(W*0.39,-H*1.03,W*0.43,-H*0.79);
   ctx.closePath();ctx.fill();
   if(dk>0.08){
    ctx.strokeStyle=rgba([255,255,255],0.22*dk);ctx.lineWidth=Math.max(1,W*0.016);
    ctx.beginPath();ctx.moveTo(-W*0.47,-H*0.54);ctx.quadraticCurveTo(0,-H*0.50,W*0.47,-H*0.54);ctx.stroke();
    ctx.strokeStyle=rgba([0,0,0],0.22*dk);ctx.lineWidth=Math.max(1,W*0.012);
    for(const fx of [-W*0.35,W*0.35]){
     ctx.beginPath();ctx.moveTo(fx,-H*0.76);ctx.lineTo(fx,-H*0.16);ctx.stroke();
    }
    ctx.fillStyle=rgba([30,32,36],0.75);
    rr(ctx,-W*0.27,-H*0.58,W*0.10,H*0.035,W*0.01);ctx.fill();
    rr(ctx,W*0.17,-H*0.58,W*0.10,H*0.035,W*0.01);ctx.fill();
   }
   if(away){
    const wX=-W*0.35,wY=-H*0.98,wW=W*0.70,wH=H*0.18;
    glassPanel(ctx,()=>{ctx.moveTo(-W*0.37,-H*0.80);ctx.quadraticCurveTo(-W*0.34,-H*0.97,-W*0.26,-H*0.99);ctx.lineTo(W*0.26,-H*0.99);ctx.quadraticCurveTo(W*0.34,-H*0.97,W*0.37,-H*0.80);ctx.closePath()},
     {x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.60;
      occupant(ctx,-W*0.16,-H*0.855,s,SKIN,SHIRT,v===1);
      occupant(ctx,W*0.16,-H*0.855,s*0.9,["#8d5a3a","#c98f63"][v%2],["#2f3a44","#b06a5a"][v%2],false);
     });
    ctx.fillStyle=dark(body,.42);rr(ctx,-W*0.49,-H*0.28,W*0.98,H*0.16,W*0.03);ctx.fill();
    ctx.fillStyle=lit?"#ff5747":"#c33a2c";
    rr(ctx,-W*0.46,-H*0.42,W*0.16,H*0.11,W*0.025);ctx.fill();
    rr(ctx,W*0.30,-H*0.42,W*0.16,H*0.11,W*0.025);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.45,-H*0.46,W*0.08,H*0.08,W*0.02);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,228,.92)";rr(ctx,-W*0.12,-H*0.245,W*0.24,H*0.10,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.075).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.196);
     ctx.fillStyle="rgba(40,38,34,.8)";
     rr(ctx,-W*0.55,-W*0.26,W*0.10,W*0.13,W*0.02);ctx.fill();
     rr(ctx,W*0.45,-W*0.26,W*0.10,W*0.13,W*0.02);ctx.fill();
    }
    if(lit){
     const gg=ctx.createRadialGradient(0,-H*0.32,W*0.05,0,-H*0.32,W*1.1);
     gg.addColorStop(0,"rgba(255,90,70,.35)");gg.addColorStop(1,"rgba(255,90,70,0)");
     ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.32,W*1.1,0,TAU);ctx.fill();
    }
   }else{
    const wX=-W*0.33,wY=-H*1.00,wW=W*0.66,wH=H*0.20;
    glassPanel(ctx,()=>{ctx.moveTo(-W*0.38,-H*0.80);ctx.quadraticCurveTo(-W*0.34,-H*0.98,-W*0.26,-H*1.00);ctx.lineTo(W*0.26,-H*1.00);ctx.quadraticCurveTo(W*0.34,-H*0.98,W*0.38,-H*0.80);ctx.closePath()},
     {x0:wX,y0:wY,x1:wX+wW,y1:wY+wH},sky,()=>{
      const s=wH*0.58;
      occupant(ctx,W*0.17,-H*0.885,s,SKIN,SHIRT,v===1,[W*0.03,W*0.31]);
      occupant(ctx,-W*0.17,-H*0.885,s*0.9,["#8d5a3a","#c98f63"][v%2],["#2f3a44","#b06a5a"][v%2],false);
     });
    ctx.fillStyle=dark(body,.14);rr(ctx,-W*0.48,-H*0.34,W*0.96,H*0.30,W*0.03);ctx.fill();
    ctx.fillStyle=dark(body,.50);rr(ctx,-W*0.26,-H*0.26,W*0.52,H*0.12,W*0.02);ctx.fill();
    if(dk>0.12){
     ctx.strokeStyle=rgba([0,0,0],0.25*dk);ctx.lineWidth=Math.max(1,W*0.012);
     ctx.beginPath();ctx.moveTo(-W*0.45,-H*0.62);ctx.lineTo(W*0.45,-H*0.62);ctx.stroke();
     for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(k*W*0.09,-H*0.26);ctx.lineTo(k*W*0.09,-H*0.14);ctx.stroke()}
    }
    ctx.fillStyle=lit?"#fff6d2":"#e8e6d8";
    rr(ctx,-W*0.46,-H*0.44,W*0.16,H*0.12,W*0.03);ctx.fill();
    rr(ctx,W*0.30,-H*0.44,W*0.16,H*0.12,W*0.03);ctx.fill();
    if(blink){ctx.fillStyle="#ffb020";rr(ctx,W*0.46,-H*0.48,W*0.08,H*0.08,W*0.02);ctx.fill()}
    if(dk>0.12){
     ctx.fillStyle="rgba(238,238,228,.92)";rr(ctx,-W*0.12,-H*0.185,W*0.24,H*0.08,W*0.02);ctx.fill();
     ctx.fillStyle="#20242a";ctx.font="bold "+(W*0.07).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("٧٤٢١",0,-H*0.148);
     ctx.strokeStyle=dark(body,.35);ctx.lineWidth=Math.max(1,W*0.02);
     for(const sgn of [-1,1]){
      ctx.beginPath();ctx.moveTo(sgn*W*0.44,-H*0.78);ctx.lineTo(sgn*W*0.60,-H*0.82);ctx.stroke();
      ctx.fillStyle="rgba(198,212,226,.85)";rr(ctx,sgn*W*0.60-(sgn>0?0:W*0.10),-H*0.86,W*0.10,H*0.07,W*0.01);ctx.fill();
     }
    }
    if(lit){
     const gg=ctx.createRadialGradient(0,-H*0.36,W*0.1,0,-H*0.36,W*2.0);
     gg.addColorStop(0,"rgba(255,246,210,.45)");gg.addColorStop(1,"rgba(255,246,210,0)");
     ctx.fillStyle=gg;ctx.beginPath();ctx.arc(0,-H*0.36,W*2.0,0,TAU);ctx.fill();
    }
   }
   if(dk>0.05){dirt(lowY,-W*0.02,0.40);rr(ctx,-W*0.50,lowY,W,-lowY,W*0.03);ctx.fill()}
   arch(ctx,-W*0.37,-W*0.04,W*0.15,W*0.21,0.45);arch(ctx,W*0.37,-W*0.04,W*0.15,W*0.21,0.45);
   wheel(-W*0.37,0,W*0.12,W*0.34,0,-1,-W*0.16);wheel(W*0.37,0,W*0.12,W*0.34,steer,1,-W*0.16);
   if(taxi){
    ctx.fillStyle="#f4f2e2";rr(ctx,-W*0.13,-H*1.18,W*0.26,H*0.09,W*0.015);ctx.fill();
    if(dk>0.3){
     ctx.fillStyle="#c8402f";ctx.font="bold "+(H*0.085).toFixed(1)+"px system-ui,sans-serif";
     ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("تاكسي",0,-H*1.140);
    }
   }
  }
  ctx.restore();
  ctx.restore();
}

/* ---------------- مشاة ---------------- */
function pedestrian(p,i,t,dirK,dens,far){
  const r=rnd(9001+i*613);
  const side=(i%2===0)?1:-1;
  const away=(i%3===0)?true:((i%3===2)?false:(Math.cos(dirK)>=0));
  const sp=1.05+r()*0.55;
  const lane=1.10+r()*0.45;
  const cross=i===900||(r()<cl(n(p.pedCross,.35)+n(p.chaos,0)*0.4,0,1)&&!+p.accident);
  const skin=["#c98f63","#8d5a3a","#e0b48c","#a9714c"][i%4];
  const shirt=["#e8e4dc","#4a6a8a","#8a5a4a","#2f3a44","#6a7a4a","#b06a5a"][i%6];
  const pants=["#2f3a48","#4a3a30","#5a6270","#22262c"][i%4];
  const h=0.92+r()*0.20, ph=r()*TAU, walks=sp*(0.85+r()*0.4);
  const cz=i===900?26:(CROSS_Z[i%CROSS_Z.length]+(((i/CROSS_Z.length)|0)%5-2)*1.15);
  const r0=r();
  let z,xf,tri=0,dirn=1,fallK=0;
  if(cross){
   z=cz;
   const sim=SIM.ped.get(i);
   if(sim){tri=sim.u;dirn=sim.dirn;fallK=sim.fall||0}
   else{const u=((t*0.10*(0.8+r0*0.5)+r0)%1);tri=u<0.5?u*2:(1-u)*2;dirn=(tri<0.5)?1:-1}
   xf=(side>0?1.15:-1.15)*(1-2*tri);
   if(i===900&&sim){z=sim.z;if(sim.latOv!=null)xf=sim.latOv/4}
  }else{
   const span=Math.max(6,far-8);
   const spacing=5.2/dens;
   const base=6+i*spacing*0.7+r()*spacing*0.5;
   const u=((base+(away?1:-1)*sp*t)%span+span)%span;
   z=6+u;
   xf=side*lane;
  }
  return {z,xf,away,walks,ph,h,skin,shirt,pants,cross,side,cz,sp,tri,dirn,fall:fallK};
}
function drawPed(ctx,ped,pr,sky,t,q,proj){
  const U=pr.halfW/4;
  const k=ped.h*1.10;
  const nearA=cl((1.02-pr.q)/0.10,0,1);
  if(nearA<=0.02||U*1.72*k<1.1)return;
  const lat=ped.xf*4, z=ped.z, head=ped.head||0;
  const haze=cl((1-pr.q)*1.2,0,1)*0.55;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const skin=mix(hexToRgb(ped.skin),hazeCol,haze);
  const shirt=mix(hexToRgb(ped.shirt),hazeCol,haze);
  const pants=mix(hexToRgb(ped.pants),hazeCol,haze);
  const hair=mix([ [30,26,22],[58,40,28],[22,20,20],[84,60,38] ][ped.hairI|0 || (Math.floor(ped.ph*7)%4)],hazeCol,haze*0.7);
  const shoeC=mix([28,26,26],hazeCol,haze);
  const ch=Math.cos(head), sh=Math.sin(head);
  const P3=(u,y,w)=>{
    if(th){const w2=w*Math.cos(th)+y*Math.sin(th),y2=Math.max(0.03,y*Math.cos(th)-w*Math.sin(th));w=w2;y=y2}
    const dz=-u*sh+w*ch, dl=u*ch+w*sh;
    const pp=proj(z+dz); const sc=pp.halfW/4;
    return {x:pp.xc+(lat+dl)*sc, y:pp.y-y*sc, s:sc, d:dz};
  };
  const spd=ped.spd||0, amp=cl(spd/1.3,0,1)*0.62;
  const ph=ped.ph+t*ped.walks*2.0;
  const bob=Math.abs(Math.cos(ph))*0.024*cl(spd/1.2,0,1);
  const lean=0.05+0.05*cl(spd/1.4,0,1);
  const th=(ped.fall||0)*Math.PI/2*0.97;
  const lit=(c,a)=>mix(c,[0,0,0],a);
  ctx.save();ctx.globalAlpha=nearA;
  const g0=P3(0,0.01,0);
  ctx.save();ctx.globalAlpha=.22*(0.4+0.6*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(g0.x,g0.y,Math.max(1,0.34*k*g0.s),Math.max(1,0.06*k*g0.s),0,0,TAU);ctx.fill();ctx.restore();
  if(U*1.72*k<Math.max(1,(ctx.canvas&&ctx.canvas.height||1080)/1080)*58){
   const hip=P3(0,0.90,0), top=P3(0,1.64,0), shd=P3(0,1.42,0), ft=P3(0,0.06,0);
   ctx.strokeStyle=rgb(pants);ctx.lineWidth=Math.max(1,0.21*k*hip.s);ctx.lineCap="round";
   ctx.beginPath();ctx.moveTo(hip.x,hip.y);ctx.lineTo(ft.x,ft.y);ctx.stroke();
   ctx.strokeStyle=rgb(shirt);ctx.lineWidth=Math.max(1,0.33*k*shd.s);
   ctx.beginPath();ctx.moveTo(shd.x,shd.y);ctx.lineTo(hip.x,hip.y);ctx.stroke();
   ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.arc(top.x,top.y,Math.max(1,0.12*k*top.s),0,TAU);ctx.fill();
   ctx.restore();return;
  }
  const parts=[];
  const seg=(A,B,wd,col,cap)=>{parts.push({d:(A.d+B.d)/2,f:()=>{
    ctx.strokeStyle=rgb(col);ctx.lineWidth=Math.max(1,wd*((A.s+B.s)/2));ctx.lineCap=cap||"round";
    ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();}})};
  const sleeveLong=(ped.ph*13|0)%3!==0;
  for(const sg of [-1,1]){
    const q1=ph+(sg>0?0:Math.PI);
    const a1=amp*Math.sin(q1);
    const flex=0.10+0.85*Math.max(0,Math.sin(q1+0.95));
    const y0=0.90-bob;
    const HIP=P3(0.092*sg*k,y0,0);
    const KN=P3(0.092*sg*k,y0-0.44*Math.cos(a1),0.44*Math.sin(a1));
    const ay=y0-0.44*Math.cos(a1)-0.42*Math.cos(a1-flex), aw=0.44*Math.sin(a1)+0.42*Math.sin(a1-flex);
    const AN=P3(0.092*sg*k,ay,aw);
    const TOE=P3(0.092*sg*k,Math.max(0.025,ay-0.06),aw+0.17);
    seg(HIP,KN,0.128*k,pants);seg(KN,AN,0.098*k,pants);
    seg(AN,TOE,0.085*k,shoeC);
    const a2=-0.50*amp*Math.sin(q1);
    const SHO=P3(0.190*sg*k,1.38-bob,lean*0.5);
    const EL=P3(0.200*sg*k,1.38-bob-0.29*Math.cos(a2),lean*0.5+0.29*Math.sin(a2));
    const hw=lean*0.5+0.29*Math.sin(a2)+0.27*Math.sin(a2+0.45+0.3*Math.max(0,-Math.sin(q1)));
    const HD=P3(0.205*sg*k,1.38-bob-0.29*Math.cos(a2)-0.27*Math.cos(a2+0.45),hw);
    const sleeve=sleeveLong?lit(shirt,.10):skin;
    seg(SHO,EL,0.108*k,lit(shirt,.10));seg(EL,HD,0.088*k,sleeve);
    parts.push({d:HD.d,f:()=>{ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.arc(HD.x,HD.y,Math.max(1,0.052*k*HD.s),0,TAU);ctx.fill();}});
  }
  /* الجذع */
  const tp=[];
  for(const su of [-1,1])for(const sw2 of [-1,1]){
   tp.push(P3(su*0.205*k,1.36-bob,lean*0.5+sw2*0.095));
   tp.push(P3(su*0.115*k,1.46-bob,lean*0.5+sw2*0.085));
   tp.push(P3(su*0.150*k,0.86-bob,sw2*0.085));
  }
  const hull=(pts)=>{pts=pts.slice().sort((p1,p2)=>p1.x-p2.x||p1.y-p2.y);
   const cr=(o,a2,b2)=>(a2.x-o.x)*(b2.y-o.y)-(a2.y-o.y)*(b2.x-o.x);
   const lo=[];for(const p1 of pts){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p1)<=0)lo.pop();lo.push(p1)}
   const up=[];for(let i=pts.length-1;i>=0;i--){const p1=pts[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p1)<=0)up.pop();up.push(p1)}
   lo.pop();up.pop();return lo.concat(up)};
  const hl=hull(tp);
  const tdepth=tp.reduce((m2,p1)=>m2+p1.d,0)/tp.length;
  const front=-ch, side=sh;          /* front>0: وشه للكاميرا */
  parts.push({d:tdepth,f:()=>{
    const gx0=Math.min(...hl.map(p1=>p1.x)),gx1=Math.max(...hl.map(p1=>p1.x));
    const gy0=Math.min(...hl.map(p1=>p1.y)),gy1=Math.max(...hl.map(p1=>p1.y));
    const gr=ctx.createLinearGradient(gx0,0,gx1,0);
    const sd=cl(side,-1,1);
    gr.addColorStop(0,rgb(lit(shirt,sd>0?.00:.14)));gr.addColorStop(1,rgb(lit(shirt,sd>0?.14:.00)));
    ctx.fillStyle=gr;ctx.beginPath();
    hl.forEach((p1,i)=>i?ctx.lineTo(p1.x,p1.y):ctx.moveTo(p1.x,p1.y));
    ctx.closePath();ctx.lineJoin="round";ctx.fill();
    ctx.strokeStyle=rgb(lit(shirt,.28));ctx.lineWidth=Math.max(1,0.016*k*tp[0].s);ctx.stroke();
    /* بنطلون: حزام */
    const cxm=(gx0+gx1)/2, sc=tp[0].s;
    if(Math.abs(front)>0.35){
     ctx.save();ctx.beginPath();hl.forEach((p1,i)=>i?ctx.lineTo(p1.x,p1.y):ctx.moveTo(p1.x,p1.y));ctx.closePath();ctx.clip();
     if(front>0){ /* قدام: فتحة رقبة وزراير */
      const nk=P3(0,1.44-bob,lean*0.5-0.08);
      ctx.fillStyle=rgb(skin);ctx.beginPath();
      ctx.moveTo(nk.x-0.07*k*sc,gy0);ctx.lineTo(nk.x+0.07*k*sc,gy0);ctx.lineTo(nk.x,gy0+0.17*k*sc);ctx.closePath();ctx.fill();
      ctx.strokeStyle=rgb(lit(shirt,.30));ctx.lineWidth=Math.max(1,0.014*k*sc);
      ctx.beginPath();ctx.moveTo(nk.x,gy0+0.17*k*sc);ctx.lineTo(nk.x,gy1);ctx.stroke();
     }else{ /* ورا: خط ضهر وياقة عالية */
      ctx.strokeStyle=rgb(lit(shirt,.22));ctx.lineWidth=Math.max(1,0.014*k*sc);
      ctx.beginPath();ctx.moveTo(cxm,gy0+0.04*k*sc);ctx.lineTo(cxm,gy1);ctx.stroke();
      ctx.fillStyle=rgba(lit(shirt,.18),0.55);
      ctx.fillRect(gx0,gy0,gx1-gx0,0.07*k*sc);
     }
     ctx.fillStyle=rgb(lit(pants,.2));ctx.fillRect(gx0,gy1-0.05*k*sc,gx1-gx0,0.05*k*sc);
     ctx.restore();
    }
  }});
  /* الراس */
  const NECK=P3(0,1.44-bob,lean*0.5), HC=P3(0,1.58-bob,lean*0.65);
  seg(NECK,HC,0.08*k,lit(skin,.06));
  parts.push({d:HC.d-0.05,f:()=>{
    const rr2=Math.max(1,0.108*k*HC.s);
    const hx=HC.x, hy=HC.y-rr2*0.1;
    /* الجمجمة بيضاوية */
    ctx.fillStyle=rgb(skin);ctx.beginPath();ctx.ellipse(hx,hy,rr2*0.92,rr2*1.12,0,0,TAU);ctx.fill();
    /* ودن */
    if(Math.abs(side)>0.5){ctx.fillStyle=rgb(lit(skin,.1));ctx.beginPath();ctx.ellipse(hx-side*rr2*0.05,hy+rr2*0.1,rr2*0.16,rr2*0.26,0,0,TAU);ctx.fill()}
    if(front<-0.15){
      /* من ورا: شعر مغطي الراس */
      ctx.fillStyle=rgb(hair);ctx.beginPath();ctx.ellipse(hx,hy-rr2*0.04,rr2*0.97,rr2*1.14,0,0,TAU);ctx.fill();
    }else{
      /* شعر فوق الجبهة (بيقل لما يلف) */
      ctx.fillStyle=rgb(hair);ctx.beginPath();
      ctx.ellipse(hx-side*rr2*0.10,hy-rr2*0.30,rr2*0.97,rr2*0.86,0,Math.PI*1.0,TAU*1.0);ctx.closePath();ctx.fill();
      if(Math.abs(side)>0.6){ctx.beginPath();ctx.ellipse(hx-side*rr2*0.42,hy-rr2*0.05,rr2*0.5,rr2*0.9,0,0,TAU);ctx.fill()}
      /* وش */
      const fx=hx+side*rr2*0.48;
      const eo=rr2*0.34*Math.max(0.25,front), ey=hy+rr2*0.02;
      ctx.fillStyle="#f4efe8";
      for(const e of [-1,1]){const ex=fx+e*eo;
        if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;
        ctx.beginPath();ctx.ellipse(ex,ey,rr2*0.13,rr2*0.085,0,0,TAU);ctx.fill();}
      ctx.fillStyle="rgb(26,20,18)";
      for(const e of [-1,1]){const ex=fx+e*eo+side*rr2*0.04;
        if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;
        ctx.beginPath();ctx.arc(ex,ey,rr2*0.062,0,TAU);ctx.fill();}
      /* حواجب */
      ctx.strokeStyle=rgb(lit(hair,0));ctx.lineWidth=Math.max(1,rr2*0.07);ctx.lineCap="round";
      for(const e of [-1,1]){if(Math.abs(side)>0.8&&e===(side>0?-1:1))continue;const ex=fx+e*eo;
        ctx.beginPath();ctx.moveTo(ex-rr2*0.14,ey-rr2*0.17);ctx.lineTo(ex+rr2*0.14,ey-rr2*0.20);ctx.stroke();}
      /* مناخير */
      ctx.fillStyle=rgb(lit(skin,.16));ctx.beginPath();
      const nx=fx+side*rr2*0.30, ny=hy+rr2*0.30;
      ctx.moveTo(nx,ny-rr2*0.28);ctx.lineTo(nx+rr2*(0.11+0.16*Math.abs(side)),ny);ctx.lineTo(nx-rr2*0.11*(1-Math.abs(side)),ny+rr2*0.02);ctx.closePath();ctx.fill();
      /* بق */
      ctx.strokeStyle="rgb(120,60,54)";ctx.lineWidth=Math.max(1,rr2*0.06);
      ctx.beginPath();ctx.moveTo(fx-rr2*0.15*(1-0.6*Math.abs(side)),hy+rr2*0.58);ctx.lineTo(fx+rr2*0.15*(1-0.6*Math.abs(side)),hy+rr2*0.58);ctx.stroke();
    }
  }});
  parts.sort((p1,p2)=>p2.d-p1.d);
  for(const pp of parts)pp.f();
  ctx.restore();
}

/* ---------------- محاكاة الحركة: فرملة وتباعد ومشي حقيقي ---------------- */
const SIM={key:"",t:0,veh:new Map(),ped:new Map(),acc:null};
function accOn(P){return n(P.accident,0)>0.5}
function accInfo(P,q){
  const at=cl(n(P.accAt,3),1.5,9);
  const cz=cl(n(P.accZ,12),6,40),wt=cl(n(P.accWait,1.5),0,6);
  return {at,cz,carZ0:cz+2.46+9*at,spawnA:at+wt,spawnP:at+wt+1.5,emZ0:Math.min(q.far-6,cz+75)};
}
function simKey(P,q){
  return [P.cars,P.carsDir,P.bikesN,P.bikesDir,P.bikeMix,P.speed,P.streetBusy,P.rail,
    P.trains,P.trainDir,P.trainSpeed,P.trainCars,P.trainLen,
    P.pedsN,P.pedsDir,P.pedCross,P.pedDensity,P.chaos,P.accident,P.accAt,P.accZ,P.accWait,P.quality,q.far].join("|");
}
function idmAcc(v,v0,s,dv){
  const A=1.9,B=2.4,T=1.15,s0=2.3;
  const sStar=s0+Math.max(0,v*T+v*dv/(2*Math.sqrt(A*B)));
  const sn=Math.max(s,0.12);
  return cl(A*(1-Math.pow(v/Math.max(v0,0.4),4)-Math.pow(sStar/sn,2)),-7,A);
}
function simDesc(P,q){
  const carsN=Math.max(0,Math.round(n(P.cars,4)));
  const out=[];
  for(let i=0;i<carsN;i++){
    const car=vehicle(P,i);
    car.z0=6+car.slot*(q.far*0.40)+(car.away?0:q.far*0.13);
    out.push({k:"c"+i,o:car,lat:car.lane*4,dir:car.dir,
      len:car.kind==="bus"?10.5:(car.kind==="tuktuk"?2.6:4.3),wid:1.9,
      v0:car.v0,z0:wrapZ(carZ(car,0),q.far)});
  }
  const bN=Math.max(0,Math.round(n(P.bikesN,4)*cl(n(P.streetBusy,1),0,3)));
  const bDir=cl(n(P.bikesDir,0),0,360)*Math.PI/180, mixK=cl(n(P.bikeMix,.5),0,1);
  for(let i=0;i<bN;i++){
    const b=bike(P,i,bDir,mixK);
    out.push({k:"b"+i,o:b,lat:b.lane*4,dir:b.dir,len:b.moto?1.9:1.8,wid:0.8,
      v0:b.v0,z0:wrapZ(b.z0,q.far)});
  }
  {
    const plan=trainPlan(P,q), side=railSign(P);
    const span=q.far-3;
    plan.forEach((pl,i)=>{
      out.push({k:"t"+i,o:pl.tc,lat:side*cl(n(P.railDist,12),8,40),dir:pl.tc.dir,
        len:pl.len,wid:2.9,v0:pl.tc.v0,
        z0:3+((i+0.2)*span/Math.max(1,plan.length))});
    });
  }
  const lanes={};
  for(const v of out){if(v.k[0]==="t"||v.acc)continue;const kk=v.lat.toFixed(2)+"|"+v.dir;if(!lanes[kk])lanes[kk]=[];lanes[kk].push(v)}
  const span=q.far-3;
  for(const kk in lanes){
    const arr=lanes[kk];arr.sort((a,b)=>a.k<b.k?-1:1);
    const n=arr.length;
    for(let i2=0;i2<n;i2++){
      const v=arr[i2];
      v.z0=3+((i2+0.15+0.5*((i2*37)%11)/11)*span/Math.max(1,n));
    }
  }
  if(accOn(P)){
    const A=accInfo(P,q);let ci=0;
    for(const v of out){
      if(v.acc||v.k[0]!=="c")continue;
      v.z0=A.carZ0+14+ci*17;ci++;
      if(v.z0>q.far-4)v.spawnT=1e9;
    }
    for(const idx of [900,901,902]){
      const car=vehicle(P,idx);
      out.push({k:"c"+idx,o:car,lat:car.lane*4,dir:-1,len:idx===901?5.2:4.3,wid:1.9,v0:car.v0,
        z0:idx===900?A.carZ0:A.emZ0,spawnT:idx===900?0:(idx===901?A.spawnA:A.spawnP),acc:idx});
    }
  }
  window.__z0=out.map(v=>[v.k,+v.lat.toFixed(2),v.dir,+v.z0.toFixed(1),v.len]);
  return out;
}
function simStep(P,q,tTarget){
  const key=simKey(P,q);
  if(SIM.key!==key||Math.floor(tTarget*30+1e-6)<Math.round(SIM.t*30)){SIM.key=key;SIM.t=0;SIM.veh.clear();SIM.ped.clear();SIM.acc=null}
  if(!SIM.veh.size)simAdvance(P,q,0);
  /* خطوات ثابتة ١/٣٠ ثانية: النتيجة تتحدد من الوقت بس، فالمعاينة والتصدير بيطلعوا نفس الحركة */
  const steps=Math.floor(tTarget*30+1e-6);
  let guard=0;
  while(Math.round(SIM.t*30)<steps&&guard++<40000){
    simAdvance(P,q,1/30);
    SIM.t=(Math.round(SIM.t*30)+1)/30;
  }
  window.__SIM=SIM;return SIM;
}
function simAdvance(P,q,dt){
  const CH=cl(n(P.chaos,0),0,1);
  const vs=simDesc(P,q);
  for(const v of vs){
    let s=SIM.veh.get(v.k);
    if(!s){s={z:v.z0,v:v.v0,brake:false,gap:1e9};SIM.veh.set(v.k,s)}
    s.meta=v;s.hid=(v.spawnT!=null&&SIM.t<v.spawnT);
  }
  const want=Math.max(0,Math.round(n(P.pedsN,10)*cl(n(P.streetBusy,1),0,3)));
  const pDir=cl(n(P.pedsDir,0),0,360)*Math.PI/180;
  const dens=Math.max(0.15,cl(n(P.pedsDensity,1),0,3));
  const obs=[];
  const ids=[];for(let i=0;i<want*3;i++)ids.push(i);
  const AI=accOn(P)?accInfo(P,q):null;
  if(AI)ids.push(900);
  for(const i of ids){
    const pd=pedestrian(P,i,0,pDir,dens,q.far);
    if(!pd.cross)continue;
    if(i===900){
      let s9=SIM.ped.get(900);
      if(!s9){s9={u:Math.max(0,0.717-1.4*(AI.at+0.1)/9.2),dirn:1,cruise:1.4,z:AI.cz,side:1,cross:true,fall:0,latOv:null,hit:false,v:0};SIM.ped.set(900,s9)}
      const tStart=AI.at+0.1-0.717*9.2/1.4;
      const car9=SIM.veh.get("c900");
      if(!s9.hit){
        if(SIM.t>=tStart-1e-9){s9.u=Math.min(1,s9.u+1.4*dt/9.2);s9.v=1.4}else s9.v=0;
        const lat9=1.15*(1-2*s9.u)*4;
        if(car9&&Math.abs(car9.z-s9.z)<(4.3+0.62)/2&&Math.abs(lat9-(-2))<1.26){
          s9.hit=true;s9.tHit=SIM.t;s9.zHit=s9.z;s9.latHit=lat9;s9.v=0;
          SIM.acc={t:SIM.t,zHit:s9.z};
        }
        obs.push({z:s9.z,lat:lat9,len:0.62,wid:0.62,v:0,id:900});
      }else{
        const f=cl((SIM.t-s9.tHit)/0.7,0,1),e=1-(1-f)*(1-f);
        s9.z=s9.zHit-3.4*e;s9.latOv=s9.latHit+0.6*e;
        s9.fall=cl((SIM.t-s9.tHit)/0.9,0,1);s9.v=0;
        obs.push({z:s9.z-0.8,lat:s9.latOv,len:1.7,wid:0.62,v:0,id:900});
      }
      continue;
    }
    let s=SIM.ped.get(i);
    if(!s){s={u:0,dirn:1,cruise:pd.sp*0.92,z:pd.cz,side:pd.side,cross:true,lat0v:(pd.side>0?1.15:-1.15)*4};SIM.ped.set(i,s)}
    let blocked=false;
    for(const v of vs){
      const st=SIM.veh.get(v.k);
      if(!st)continue;
      if(st.v<0.4)continue;
      if(Math.abs(v.lat)>4.2)continue;
      const g=(s.z-st.z)*v.dir;
      if(g>-6&&g<0){blocked=true;break}
      if(g>0&&g<Math.max(32,st.v*3.8)&&g/Math.max(st.v,1)<3.8){blocked=true;break}
    }
    const atKerb=(s.u<=0.02||s.u>=0.98);
    let cr=s.cruise;
    if(CH>0){const q1=i*2.17;cr*=cl(1+CH*0.5*Math.sin(SIM.t*0.9+q1)-CH*0.9*Math.max(0,Math.sin(SIM.t*0.31+q1*1.9)-0.5)*2,0.05,1.7)}
    const vv=(atKerb&&blocked)?0:cr;
    s.u+=vv*dt*s.dirn/9.2;
    if(s.u>=1){s.u=1;s.dirn=-1}
    if(s.u<=0){s.u=0;s.dirn=1}
    s.v=vv;
    const lat=(s.side>0?1.15:-1.15)*(1-2*s.u)*4;
    if(Math.abs(lat)<4.8)obs.push({z:s.z,lat,len:0.62,wid:0.62,v:0});
  }
  for(const v of vs){
    const s=SIM.veh.get(v.k);
    if(s.hid)continue;
    let gap=1e9,lv=0,lz=null,lhalf=0;
    for(const w of vs){
      if(w===v||w.dir!==v.dir)continue;
      if(Math.abs(w.lat-v.lat)>=(w.wid+v.wid)/2+0.15)continue;
      const sw=SIM.veh.get(w.k);if(!sw||sw.hid)continue;
      const g=(sw.z-s.z)*v.dir;
      if(g<=0||g>55)continue;
      const gg=g-(w.len+v.len)/2;
      if(gg<gap){gap=gg;lv=sw.v;lz=sw.z;lhalf=(w.len+v.len)/2}
    }
    for(const o of obs){
      if(o.id===900&&v.acc===900&&!SIM.acc)continue;
      if(Math.abs(o.lat)>3.75)continue;
      if(Math.abs(o.lat-v.lat)>=v.wid/2+0.5)continue;
      const g=(o.z-s.z)*v.dir;
      if(g<=0||g>Math.max(36,s.v*3.4))continue;
      const gg=g-(o.len+v.len)/2;
      if(gg<gap){gap=gg;lv=0;lz=o.z;lhalf=(o.len+v.len)/2}
    }
    if((v.acc===901||v.acc===902)&&SIM.acc){
      const stopZ=SIM.acc.zHit-3.4,g=(stopZ-s.z)*v.dir;
      if(g>0){const gg=g-v.len/2;if(gg<gap){gap=gg;lv=0}}
    }
    let v0=v.v0;
    if(CH>0&&!accOn(P)&&!v.acc&&!(v.o&&v.o.kind==="train")&&Math.abs(v.lat)<9){const ph=(v.k.length*7.31+(v.k.charCodeAt(v.k.length-1)||0)*1.7+(v.k.charCodeAt(1)||0)*0.93);
      const w=Math.sin(SIM.t*(0.31+0.07*(ph%3))+ph)*0.6+Math.sin(SIM.t*0.83+ph*2.1)*0.4;
      const dz=Math.max(0,Math.sin(SIM.t*0.37+ph*3.3)-0.55)*2.2;
      v0*=cl(1+CH*0.5*w-CH*0.8*dz,0.12,1.6)}
    if(v.acc===900&&(SIM.acc||SIM.t>=AI.at-0.45))v0=SIM.acc?0:6.5;
    if(v.o&&v.o.kind==="tuktuk")v0*=cl(1-0.42*Math.cos(SIM.t*0.95+v.o.ph),0.18,1.4);
    const a=gap<1e8?idmAcc(s.v,v0,gap,s.v-lv):1.9*(1-Math.pow(s.v/Math.max(v0,0.4),4));
    s.v=cl(s.v+a*dt,0,Math.max(v0*1.12,s.v));
    s.z+=v.dir*s.v*dt;
    const span=q.far-3;
    if(s.z>q.far)s.z-=span; else if(s.z<3)s.z+=span;
    s.brake=a<-0.45;s.gap=gap;
  }
  /* تمريرة أمان: مفيش جسمين متداخلين في نفس الحارة */
  const span2=q.far-3;
  for(let pass=0;pass<3;pass++){
    let moved=false;
    for(const v of vs){
      const s=SIM.veh.get(v.k);
      if(s.hid)continue;
      for(const w of vs){
        if(w===v||w.dir!==v.dir)continue;
        if(Math.abs(w.lat-v.lat)>=(w.wid+v.wid)/2+0.12)continue;
        const sw=SIM.veh.get(w.k);
        if(sw.hid)continue;
        const g=(sw.z-s.z)*v.dir;
        if(g<=0||g>60)continue;
        const need=(w.len+v.len)/2+0.08;
        if(g<need){
          s.z-=v.dir*(need-g);
          if(s.z>q.far)s.z-=span2; else if(s.z<3)s.z+=span2;
          s.v=Math.min(s.v,sw.v);moved=true;
        }
      }
    }
    if(!moved)break;
  }
}

/* ---------------- دراجات وموتوسيكلات ---------------- */
function bike(P,i,dirK,mixK){
  const r=rnd(3100+i*457);
  const moto=r()<mixK;
  const awayShare=0.5+0.5*Math.cos(dirK);
  const away=(i%2===0)?(awayShare>=0.5):(awayShare>0.5?false:true);
  const dir=away?1:-1;
  const lane=away?0.90:-0.90;
  const slot=Math.floor(i/2);
  const v0=(moto?14:6.5)*(0.85+r()*0.4)*n(P.speed,1);
  return {i,moto,dir,away,lane,v0,z0:8+slot*19+r()*5,ph:r()*TAU,
   col:moto?(r()<0.5?"#b8452f":"#2f3a44"):(r()<0.5?"#3a4a5a":"#2f6a5a"),
   shirt:["#e8e4dc","#4a6a8a","#8a5a4a","#2f3a44"][i%4],
   lean:(r()-0.5)*0.18};
}
function drawBike(ctx,b,pr,sky,t,w){
  const half=pr.halfW;
  const U=half/4;                 /* بيكسل لكل متر */
  const W=U*(b.moto?1.00:0.92);   /* طول الموتوسيكل/العجلة بالمتر */
  const wheelR=W*0.34;
  const nearA=cl((1.02-pr.q)/0.12,0,1);
  if(nearA<=0.02||W<1.1)return;
  const x=pr.xc+b.lane*half, y=pr.y;
  const haze=cl((1-pr.q)*1.15,0,1)*0.5;
  const hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=(c)=>mix(c,hazeCol,haze);
  const dist=b.v0*t;
  const spin=dist*pr.scale/wheelR;
  const lit=sky.light<0.62;
  ctx.save();ctx.globalAlpha=nearA;ctx.translate(x,y);
  ctx.save();ctx.globalAlpha=.24*(0.4+0.6*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(0,-wheelR*0.05,W*1.0,wheelR*0.30,0,0,TAU);ctx.fill();ctx.restore();
  ctx.scale((b.away?1:-1)*0.62,1);        /* ٣/٤: العجل بيبان بيضاوي والوش مايل */
  if(b.moto)ctx.rotate(b.lean);
  const hx=-W*0.58, fx=W*0.58, wy=-wheelR;
  /* عجل بيدور مع السرعة */
  for(const wx of [hx,fx]){
   ctx.strokeStyle=rgb(tint([24,26,30]));ctx.lineWidth=Math.max(1.2,wheelR*0.20);
   ctx.beginPath();ctx.arc(wx,wy,wheelR,0,TAU);ctx.stroke();
   ctx.strokeStyle="rgba(198,204,212,.38)";ctx.lineWidth=Math.max(0.6,wheelR*0.055);
   for(let k=0;k<2;k++){
    const a=spin+k*Math.PI/3;
    ctx.beginPath();
    ctx.moveTo(wx-Math.cos(a)*wheelR*0.84,wy-Math.sin(a)*wheelR*0.84);
    ctx.lineTo(wx+Math.cos(a)*wheelR*0.84,wy+Math.sin(a)*wheelR*0.84);
    ctx.stroke();
   }
   ctx.fillStyle=rgb(tint([150,154,160]));ctx.beginPath();ctx.arc(wx,wy,wheelR*0.13,0,TAU);ctx.fill();
  }
  const frame=rgb(tint(hexToRgb(b.col)));
  ctx.strokeStyle=frame;ctx.lineWidth=Math.max(1.2,W*0.13);ctx.lineCap="round";
  /* شاسيه */
  ctx.beginPath();
  ctx.moveTo(hx,wy);ctx.lineTo(-W*0.10,-wheelR*1.15);
  ctx.lineTo(W*0.10,-wheelR*1.15);ctx.lineTo(fx,wy);ctx.stroke();
  ctx.beginPath();ctx.moveTo(-W*0.10,-wheelR*1.15);ctx.lineTo(hx,wy);ctx.stroke();
  /* مقود */
  const barX=W*0.30, barY=-wheelR*1.95;
  ctx.beginPath();ctx.moveTo(W*0.10,-wheelR*1.15);ctx.lineTo(barX,barY);ctx.stroke();
  /* سواق */
  const seatY=-wheelR*1.35;
  const leanK=b.moto?0.55:0.28;
  const shX=-W*0.02+leanK*W*0.5, shY=seatY-W*0.72;
  const headX=shX+leanK*W*0.42, headY=shY-W*0.42;
  ctx.strokeStyle=rgb(tint(hexToRgb(b.shirt)));ctx.lineWidth=Math.max(1,W*0.30);
  ctx.beginPath();ctx.moveTo(-W*0.05,seatY);ctx.lineTo(shX,shY);ctx.stroke();
  /* دراعات للمقود */
  ctx.lineWidth=Math.max(1,W*0.16);
  ctx.beginPath();ctx.moveTo(shX,shY);ctx.lineTo(barX,barY);ctx.stroke();
  /* رجلين: بدال للعجلة، وثابتة للموتوسيكل */
  const crankX=-W*0.06, crankY=-wheelR*0.62;
  const pedal=b.moto?0.4:spin*0.5;
  ctx.lineWidth=Math.max(1,W*0.17);
  for(const s of [1,-1]){
   const a=pedal+(s>0?0:Math.PI);
   const kx=crankX+Math.cos(a)*W*0.34, ky=crankY+Math.sin(a)*W*0.34;
   ctx.beginPath();ctx.moveTo(-W*0.04,seatY);ctx.lineTo(kx,ky);ctx.stroke();
  }
  /* راس/خوذة */
  ctx.fillStyle=rgb(tint([30,26,22]));
  ctx.beginPath();ctx.arc(headX,headY,W*0.20,0,TAU);ctx.fill();
  if(b.moto){
   ctx.fillStyle=rgb(tint(hexToRgb(b.col)));
   ctx.beginPath();ctx.arc(headX,headY,W*0.24,Math.PI*0.95,TAU*0.98);ctx.fill();
  }
  /* لمبة */
  const lx=b.away?-W*0.55:W*0.62, ly=b.away?-wheelR*1.35:-wheelR*1.30;
  ctx.fillStyle=lit?(b.away?"#ff5747":"#fff6d2"):(b.away?"#c33a2c":"#e8e6d8");
  ctx.beginPath();ctx.arc(lx,ly,W*0.10,0,TAU);ctx.fill();
  if(lit&&!b.away){
   const gg=ctx.createRadialGradient(lx,ly,W*0.05,lx,ly,W*1.5);
   gg.addColorStop(0,"rgba(255,246,210,.40)");gg.addColorStop(1,"rgba(255,246,210,0)");
   ctx.fillStyle=gg;ctx.beginPath();ctx.arc(lx,ly,W*1.5,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function hexToRgb(h){const v=parseInt(h.slice(1),16);return [(v>>16)&255,(v>>8)&255,v&255]}

 function drawSmoke(ctx,p,t,car,pr,q,sky){
  if(n(p.smoke,1)<=0.01)return;
  const away=!!car.away;
  const dim=carDims(car,pr), W=dim.W, H=dim.H;
  const x=pr.xc+car.lane*pr.halfW;
  /* مؤخرة العربية في مكانها المحلي: تحت للبعيدة (ضهرها ناحية الكاميرا)، فوق للجاية */
  const rearY=away?(pr.y-H*0.06):(pr.y-H*0.98);
  const dirY=away?1:-1;
  const wind=cl(n(p.wind,1),0,2), wAng=n(p.rainAngle,16)*Math.PI/180;
  const cnt=Math.round(q.smokePerCar*2.2*cl(n(p.smoke,1),0,1.5));
  const life=1.5;
  for(let k=0;k<cnt;k++){
   const age0=((t/life+k/cnt)%1)*life;
   const k2=age0/life;
   const drift=age0*H*(away?2.8:1.8);                 /* العربية بعدت قد إيه فالدخان فضل ورا */
   const spread=Math.sin(age0*2.4+car.ph)*W*0.10*wind;
   const px=x+spread+Math.sin(wAng)*drift*0.40*wind;
   const py=rearY+dirY*drift+Math.cos(age0*2.1+car.ph)*H*0.05;
   const rr=W*(0.055+age0*(away?0.13:0.065));
   const a=(1-k2)*(1-k2)*0.21*cl(n(p.smokeLen,1),0,2);
   const gr=ctx.createRadialGradient(px,py,0,px,py,rr*2.1);
   gr.addColorStop(0,"rgba(202,202,210,"+a.toFixed(3)+")");
   gr.addColorStop(0.55,"rgba(200,200,208,"+(a*0.42).toFixed(3)+")");
   gr.addColorStop(1,"rgba(198,198,206,0)");
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(px,py,rr*2.1,0,TAU);ctx.fill();
  }
 }

 /* ---------------- سحاب ---------------- */
 function drawClouds(ctx,p,t,w,h,q,sky){
  const dens=cl(n(p.cloudDensity,.55),0,1);
  if(dens<=0.01)return;
  const dir=n(p.cloudDir,120)*Math.PI/180;
  const depth=cl(n(p.cloudDepth,.5),0,1);
  const size=n(p.cloudSize,1);
  const drift=Math.sin(t*0.05)*w*0.01;
  const nCl=Math.max(1,Math.min(4,Math.round(n(p.cloudsN,1))));
  for(let ci=0;ci<nCl;ci++){
  const dirC=dir+ci*0.35;
  const sideK=(nCl>1)?(ci-(nCl-1)/2):0;          /* كل مجموعة في ناحية مختلفة من السما */
  const cx=w*0.5+Math.cos(dirC)*w*0.45*(0.35+depth)+drift+sideK*w*0.52;
  const cy=h*(0.20+Math.abs(sideK)*0.07)+Math.sin(dirC)*h*0.05;
  const base=w*0.105*size*(1-Math.abs(sideK)*0.18);
  const puffs=Math.max(4,Math.round(q.puffs*Math.max(.5,dens)*(1-ci*0.12)));
  /* هالة ضباب حوالين الكتلة كلها (مش صندوق): طبقتين ناعمتين */
  for(const [rad,a] of [[base*4.2,0.07],[base*2.8,0.10]]){
   const hz=ctx.createRadialGradient(cx,cy,base*0.4,cx,cy,rad);
   hz.addColorStop(0,"rgba(240,244,252,"+(a*dens).toFixed(3)+")");
   hz.addColorStop(.6,"rgba(240,244,252,"+(a*dens*0.5).toFixed(3)+")");
   hz.addColorStop(1,"rgba(240,244,252,0)");
   ctx.fillStyle=hz;ctx.beginPath();ctx.arc(cx,cy,rad,0,TAU);ctx.fill();
  }
  /* كتل منفصلة: كل كتلة ليها قلب معتم وحرف ناعم، مرتبة على شكل سحابة (قاعدة مسطحة) */
  const litK=0.55+0.45*sky.light;
  for(let i=0;i<puffs;i++){
   const u=i/(Math.max(1,puffs-1));
   const arc=Math.sin(u*Math.PI);
   const rr=base*(0.55+0.55*arc)*(0.85+0.30*Math.sin(i*2.7+1.3));
   const px=cx+(u-0.5)*base*3.4+Math.sin(t*0.07+i*1.9)*w*0.004;
   const py=cy-arc*base*0.55+Math.cos(i*2.1)*base*0.10+Math.cos(t*0.06+i)*h*0.003;
   const g=ctx.createRadialGradient(px,py-rr*0.28,rr*0.10,px,py,rr);
   const a0=(0.42+0.16*arc)*dens*litK;
   g.addColorStop(0,"rgba(255,255,255,"+Math.min(1,a0*1.25).toFixed(3)+")");
   g.addColorStop(.62,"rgba(250,251,255,"+a0.toFixed(3)+")");
   g.addColorStop(.88,"rgba(232,238,250,"+(a0*0.45).toFixed(3)+")");
   g.addColorStop(1,"rgba(226,234,248,0)");
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,rr,0,TAU);ctx.fill();
   /* ظل خفيف أسفل الكتلة يبيّن إنها جسم مش بقعة */
   const sg=ctx.createLinearGradient(0,py+rr*0.15,0,py+rr*0.95);
   sg.addColorStop(0,"rgba(176,188,206,"+(0.16*dens).toFixed(3)+")");
   sg.addColorStop(1,"rgba(176,188,206,0)");
   ctx.fillStyle=sg;ctx.beginPath();ctx.ellipse(px,py+rr*0.42,rr*0.85,rr*0.42,0,0,TAU);ctx.fill();
  }
  }
 }

/* ---------------- مطر ---------------- */
 function drawRain(ctx,p,t,w,h,q){
  const inten=cl(n(p.rain,0),0,1);
  if(inten<=0.01)return;
  const cnt=Math.round(q.drops*inten);
  const ang=n(p.rainAngle,16)*Math.PI/180;
  const wind=n(p.wind,1);
  ctx.save();ctx.lineCap="round";
  for(let i=0;i<cnt;i++){
   const r=rnd(i*7919+13);
   const sx=r()*w, sy=r()*h, sp=0.55+r()*1.1, near=r();
   const len=h*(0.018+0.030*near);
   const y=((sy+t*sp*h*1.1)%(h*1.1));
   const x=((sx+Math.sin(ang)*t*sp*h*0.7*wind)%(w*1.3)+w*1.3)%(w*1.3);
   ctx.strokeStyle="rgba(214,230,246,"+(0.10+0.20*inten*near).toFixed(3)+")";
   ctx.lineWidth=Math.max(0.8,w*(0.0009+0.0011*near));
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-Math.sin(ang)*len,y+len);ctx.stroke();
  }
  ctx.restore();
 }

 
/* ---------------- جغرافيا: كورنيش بمية وعمارات ---------------- */
function drawGeo(ctx,p,t,w,h,sky,proj,q){
 const geo=p.geo||"road";
 if(geo!=="corniche")return;
 const half=4, walk=2.9;
 const zs=[];for(let i=0;i<44;i++)zs.push(2+Math.pow(i/43,1.65)*(q.far*0.80));
 const zFar=zs[zs.length-1], prF=proj(zFar), ppmF=prF.halfW/half;
 const innerX=(z)=>{const pr=proj(z),ppm=pr.halfW/half;return {x:pr.xc+(half+walk)*ppm,y:pr.y,ppm}};

 /* ===== عمارات على الشمال (بتبدأ من الأبعد للأقرب) ===== */
 const bN=Math.max(0,Math.round(n(p.buildings,7)));
 if(bN>0){
  for(let i=bN-1;i>=0;i--){
   const zc=20+i*13.5;
   if(zc>q.far*0.85)continue;
   const pr=proj(zc),ppm=pr.halfW/half;
   const bwM=9+((i*37)%5)*1.4, bhM=11+((i*53)%7)*1.9;
   const xR=pr.xc-(half+walk+3.2)*ppm, bwPx=bwM*ppm, bhPx=bhM*ppm;
   const x0=xR-bwPx, y0=pr.y-bhPx;
   if(bwPx<3||bhPx<3)continue;
   /* وش المبنى */
   const pal=[[206,196,180],[186,190,196],[214,202,178],[176,172,164],[200,190,186],[190,196,188],[222,210,190]];
   const base=pal[i%pal.length];
   const fc=mix(base,mix(sky.bot,[255,255,255],.4),(1-pr.q)*0.30);
   ctx.fillStyle=rgb(fc);ctx.fillRect(x0,y0,bwPx,bhPx);
   /* حرف مضيء على الشمال + ظل على اليمين */
   ctx.fillStyle=rgba(mix(fc,[255,255,255],.5),.35);ctx.fillRect(x0,y0,Math.max(1,bwPx*0.06),bhPx);
   ctx.fillStyle="rgba(0,0,0,.16)";ctx.fillRect(x0+bwPx*0.94,y0,Math.max(1,bwPx*0.06),bhPx);
   /* سقف */
   ctx.fillStyle=rgb(mix(fc,[0,0,0],.18));ctx.fillRect(x0,y0,bwPx,Math.max(1,bhPx*0.035));
   /* شبابيك */
   const floors=Math.max(2,Math.floor(bhM/3.1)), cols=Math.max(2,Math.floor(bwM/2.6));
   const gw=bwPx/cols, gh=bhPx/floors;
   const lit=sky.light<0.55;
   for(let f=0;f<floors;f++)for(let c2=0;c2<cols;c2++){
    const wx=x0+gw*(c2+0.22), wy=y0+gh*(f+0.30), ww=gw*0.56, wh=gh*0.44;
    if(ww<1||wh<1)continue;
    const on=lit?((i*7+f*3+c2*5)%5<2):false;
    ctx.fillStyle=on?rgba([255,226,160],.92):rgba(mix(fc,[26,34,44],.62),.85);
    ctx.fillRect(wx,wy,ww,wh);
    if(pr.q>0.10){ctx.fillStyle="rgba(255,255,255,.10)";ctx.fillRect(wx,wy,ww,Math.max(1,wh*0.22))}
   }
   /* بلكونات */
   if(pr.q>0.16){
    for(let f=1;f<floors;f++){
     const by=y0+gh*f;
     ctx.fillStyle="rgba(255,255,255,.14)";ctx.fillRect(x0+bwPx*0.06,by-gh*0.06,bwPx*0.88,Math.max(1,gh*0.055));
    }
   }
  }
 }

 /* ===== المية على يمين الطريق ===== */
 ctx.save();
 ctx.beginPath();
 for(let i=0;i<zs.length;i++){const a=innerX(zs[i]);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y)}
 ctx.lineTo(w,prF.y);ctx.lineTo(w,h);
 const a0=innerX(zs[0]);ctx.lineTo(a0.x,h);ctx.closePath();
 const wg=ctx.createLinearGradient(0,prF.y,0,h);
 wg.addColorStop(0,rgba(mix(sky.bot,[110,152,178],.55),1));
 wg.addColorStop(.28,rgba(mix([26,84,116],[104,166,194],sky.light),1));
 wg.addColorStop(1,rgba(mix([6,34,60],[14,58,88],sky.light),1));
 ctx.fillStyle=wg;ctx.fill();
 ctx.clip();
 if(sky.light>0.15){
  const sx=(window.__sunX!=null?window.__sunX:.5)*w;
  const rg=ctx.createLinearGradient(0,prF.y,0,h);
  rg.addColorStop(0,rgba([255,214,150],.28*sky.light));rg.addColorStop(1,rgba([255,214,150],0));
  ctx.fillStyle=rg;ctx.fillRect(0,prF.y,w,h-prF.y);
  for(let i=0;i<24;i++){
   const yy=prF.y+(h-prF.y)*Math.pow(i/24,1.22);
   const spread=w*(0.045+i*0.011), wob=Math.sin(t*1.6+i*0.9)*w*0.014;
   ctx.fillStyle=rgba([255,236,200],Math.max(0,(0.15-i*0.0045))*sky.light);
   ctx.beginPath();ctx.ellipse(sx+wob,yy,spread,Math.max(1,h*0.0022),0,0,TAU);ctx.fill();
  }
 }
 for(let i=0;i<32;i++){
  const k=i/32, yy=prF.y+(h-prF.y)*Math.pow(k,1.3);
  const x0=w*0.40+w*0.58*k, len=w*(0.09+0.14*Math.abs(Math.sin(i*2.1+t*0.7)));
  ctx.strokeStyle="rgba(255,255,255,"+(0.045+0.045*Math.abs(Math.sin(i*1.7+t*1.2))).toFixed(3)+")";
  ctx.lineWidth=Math.max(1,h*0.0015);
  ctx.beginPath();ctx.moveTo(x0,yy);ctx.lineTo(x0+len,yy);ctx.stroke();
 }
 ctx.restore();

 /* ===== حاجز حجري على حد المية ===== */
 ctx.save();
 ctx.beginPath();
 for(let i=0;i<zs.length;i++){const a=innerX(zs[i]);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y)}
 for(let i=zs.length-1;i>=0;i--){const a=innerX(zs[i]);ctx.lineTo(a.x,a.y-1.05*a.ppm)}
 ctx.closePath();
 const pg=ctx.createLinearGradient(0,prF.y-1.05*ppmF,0,h);
 pg.addColorStop(0,rgba(mix([206,198,182],sky.bot,.35),1));
 pg.addColorStop(1,rgba(mix([150,142,128],[176,168,152],sky.light),1));
 ctx.fillStyle=pg;ctx.fill();
 ctx.strokeStyle="rgba(0,0,0,.18)";ctx.lineWidth=Math.max(1,h*0.0012);ctx.stroke();
 ctx.restore();
}


/* ---------------- فيزياء الكيانات: جسم لكل عنصر ---------------- */
 function bodyOf(P,it){
  if(it.type==="car"){const c=it.car;
   const len=c.kind==="bus"?10.5:(c.kind==="ambulance"?5.2:(c.kind==="tuktuk"?2.6:4.3));
   return {ref:it,z:it.z,len,wid:1.9,lat:c.lane*4,dir:c.dir,spd:c.v0,grp:"c"+c.i,acc:c.i===900}}
  if(it.type==="bike"){const b=it.b;
   return {ref:it,z:it.z,len:b.moto?1.9:1.8,wid:0.8,lat:b.lane*4,dir:b.dir,spd:b.v0,grp:"b"+b.i}}
  if(it.type==="ped"){const d=it.pd;
   return {ref:it,z:it.z,len:(d.fall>0.5?1.7:0.62),wid:0.62,acc:d.id===900,lat:d.xf*4,dir:d.cross?0:(d.away?1:-1),grp:"p"+(d.id==null?0:d.id)}}
  if(it.type==="train"){const tc=it.tc;const side=(+P.railSide||0)===1?-1:1;
   return {ref:it,z:it.z,len:tc.carLen,wid:2.9,lat:side*cl(n(P.railDist,12),8,40),dir:tc.dir,grp:"t"+tc.i}}
  return null;
 }
 function resolveBodies(list){
  /* المشاة على رصيف بشبكة حارات ثابتة: مفيش جسمين في نفس المكان */
  const peds=list.filter(x=>x.ref.type==="ped");
  const SLOT=0.64, BASE=4.35, NS=7;
  const occ={L:[],R:[]};
  peds.sort((p,q2)=>p.z-q2.z||(p.grp<q2.grp?-1:1));
  for(const x of peds){
   const side=x.lat<0?-1:1, key=side<0?"L":"R";
   if(Math.abs(x.lat)<3.9){occ[key].push({lat:x.lat,z:x.z,w:x.wid,l:x.len});continue}
   const want=cl(Math.round((Math.abs(x.lat)-BASE)/SLOT),0,NS-1);
   let bestS=want,bestD=1e9;
   for(let k=0;k<NS;k++){
    const L=side*(BASE+k*SLOT);
    if(occ[key].some(o=>Math.abs(o.lat-L)<(o.w+x.wid)/2&&Math.abs(o.z-x.z)<(o.l+x.len)/2))continue;
    const d=Math.abs(k-want);
    if(d<bestD){bestD=d;bestS=k}
   }
   x.lat=side*(BASE+bestS*SLOT);
   occ[key].push({lat:x.lat,z:x.z,w:x.wid,l:x.len});
  }
 }
 function countOverlaps(list){
  let k=0;window.__pairs=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
   const a=list[i],b=list[j];
   if(a.grp&&b.grp&&a.grp===b.grp)continue;
   if(a.acc&&b.acc)continue;
   if(Math.abs(a.lat-b.lat)>=(a.wid+b.wid)/2)continue;
   if(Math.abs(a.z-b.z)<(a.len+b.len)/2){k++;(window.__pairs=window.__pairs||[]).push(a.grp[0]+b.grp[0]+(a.dir?'m':'s')+(b.dir?'m':'s')+' '+a.dir+b.dir+' lat'+a.lat.toFixed(2)+'/'+b.lat.toFixed(2)+' z'+a.z.toFixed(1)+'/'+b.z.toFixed(1))}
  }
  return k;
 }
 function drawBodies(ctx,P,list,w,h,proj){
  ctx.save();
  for(const b of list){
   const a=proj(b.z-b.len/2), c=proj(b.z+b.len/2);
   if(a.q<0.008||c.q<0.008)continue;
   const pma=a.halfW/4, pmc=c.halfW/4;
   const ax0=a.xc+(b.lat-b.wid/2)*pma, ax1=a.xc+(b.lat+b.wid/2)*pma;
   const cx0=c.xc+(b.lat-b.wid/2)*pmc, cx1=c.xc+(b.lat+b.wid/2)*pmc;
   ctx.beginPath();ctx.moveTo(ax0,a.y);ctx.lineTo(ax1,a.y);ctx.lineTo(cx1,c.y);ctx.lineTo(cx0,c.y);ctx.closePath();
   ctx.fillStyle=b.brake?"rgba(255,170,60,.30)":(b.dir?"rgba(70,220,150,.18)":"rgba(90,170,255,.20)");ctx.fill();
   ctx.strokeStyle=b.brake?"rgba(255,190,90,.95)":(b.dir?"rgba(130,255,190,.85)":"rgba(150,200,255,.9)");
   ctx.lineWidth=Math.max(1,w*0.0016);ctx.stroke();
  }
  ctx.restore();
 }
/* ---------------- الرسم الكامل ---------------- */
 /* ---------------- سكة حديد وقطر ---------------- */
 function railSign(p){return (+p.railSide||0)===1?-1:1}
 function drawRailTrack(ctx,p,t,w,h,sky,proj,q){
  const side=railSign(p), dist=cl(n(p.railDist,12),8,40), gauge=1.5;
  const N=34, zs=[];
  for(let i=0;i<N;i++)zs.push(3+Math.pow(i/(N-1),1.55)*(q.far*0.9));
  const px=(z,m)=>{const pz=proj(z),pm=pz.halfW/4;return {x:pz.xc+(side*dist+m)*pm,y:pz.y,pm,q:pz.q}};
  const haze=z=>cl((1-proj(z).q)*1.15,0,1)*0.6;
  ctx.save();
  /* الردمية */
  ctx.beginPath();
  for(let i=0;i<N;i++){const a=px(zs[i],-gauge*1.35);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y)}
  for(let i=N-1;i>=0;i--){const a=px(zs[i],gauge*1.35);ctx.lineTo(a.x,a.y)}
  ctx.closePath();
  const hz=proj(1e6).y, gg=ctx.createLinearGradient(0,hz,0,h);
  gg.addColorStop(0,rgba(mix([128,120,108],sky.bot,.62),1));
  gg.addColorStop(1,rgba([100,92,82],1));
  ctx.fillStyle=gg;ctx.fill();
  /* العوارض */
  for(let i=0;i<N-1;i++){
   const z0=zs[i], z1=zs[i]+(zs[i+1]-zs[i])*0.45;
   const a=px(z0,-gauge*1.1), b=px(z1,-gauge*1.1), c=px(z1,gauge*1.1), d=px(z0,gauge*1.1);
   if(Math.abs(c.x-a.x)<1.5)continue;
   ctx.fillStyle=rgba(mix(mix([92,78,64],sky.bot,haze(z0)*0.8),[0,0,0],0.10),0.95);
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.closePath();ctx.fill();
  }
  /* القضيبين */
  for(const m of [-gauge/2,gauge/2]){
   ctx.beginPath();
   for(let i=0;i<N;i++){const a=px(zs[i],m-0.075);i?ctx.lineTo(a.x,a.y):ctx.moveTo(a.x,a.y)}
   for(let i=N-1;i>=0;i--){const a=px(zs[i],m+0.075);ctx.lineTo(a.x,a.y)}
   ctx.closePath();
   ctx.fillStyle=rgba(mix([184,188,196],sky.bot,haze(6)*0.85),0.95);
   ctx.fill();
  }
  ctx.restore();
 }
 function trainPlan(P,q){
  const tN=Math.max(0,Math.round(n(P.trains,1)));
  if(n(P.rail,0)<=0.5||tN<1)return [];
  const span=q.far-3, out=[];
  for(let i=0;i<tN;i++){
    const tc=trainSet(P,i);
    let cars=Math.max(1,Math.round(n(P.trainCars,4)));
    const maxCars=Math.floor(span*0.80/(tN*tc.carLen));
    cars=Math.max(1,Math.min(cars,Math.max(1,maxCars)));
    out.push({tc,cars,len:cars*tc.carLen});
  }
  return out;
}
function trainSet(p,i){
  const r=rnd(9173+i*577);
  const dirK=cl(n(p.trainDir,0),0,360)*Math.PI/180;
  const away=Math.cos(dirK)>=0;
  return {i,away,dir:away?1:-1,
   v0:(13+r()*7)*n(p.trainSpeed,1),
   cars:Math.max(1,Math.round(n(p.trainCars,4))),
   carLen:cl(n(p.trainLen,18),8,30),
   z0:18+i*Math.max(60,220)+r()*24,
   col:["#2c5f93","#8c2f34","#2b6f5a"][i%3],
   stripe:["#e8e4d8","#f0d9a8","#dfe8dc"][i%3]};
 }
 function drawTrainCar(ctx,tc,ci,pr,sky,t,w,p,q,z,proj){
  const side=railSign(p), dist=cl(n(p.railDist,12),8,40);
  const Wm=2.9, Hm=3.45, Lm=tc.carLen;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5, hazeCol=mix(sky.bot,[240,244,250],.6);
  const tint=c=>mix(c,hazeCol,fog);
  const body=tint(hexToRgb(tc.col)), stripe=tint(hexToRgb(tc.stripe));
  const px=(zz,m)=>{const pz=proj(zz),pm=pz.halfW/4;return {x:pz.xc+m*pm,y:pz.y,pm}};
  const offVis=side*(dist-Wm/2), offFar=side*(dist+Wm/2);
  const nA=px(z,offVis), fA=px(z+Lm,offVis);
  const nT={x:nA.x,y:nA.y-Hm*nA.pm}, fT={x:fA.x,y:fA.y-Hm*fA.pm};
  const XY=u=>lerp(nA.x,fA.x,u), GY=u=>lerp(nA.y,fA.y,u), TY=u=>lerp(nT.y,fT.y,u);
  const vy=(u,fr)=>lerp(GY(u),TY(u),fr);
  const quad=(u0,u1,f0,f1,fill)=>{
   ctx.beginPath();ctx.moveTo(XY(u0),vy(u0,f0));ctx.lineTo(XY(u1),vy(u1,f0));
   ctx.lineTo(XY(u1),vy(u1,f1));ctx.lineTo(XY(u0),vy(u0,f1));ctx.closePath();
   ctx.fillStyle=fill;ctx.fill();
  };
  ctx.save();
  ctx.globalAlpha=nearA;
  /* ظل على الأرض */
  const gx=px(z+Lm*0.5,offVis);
  ctx.save();ctx.globalAlpha=nearA*0.17*(0.35+0.65*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse((nA.x+fA.x)/2,(nA.y+fA.y)/2,Math.max(2,Math.abs(fA.x-nA.x)*0.42+Wm*nA.pm*0.30),Math.max(1.2,Math.abs(fA.y-nA.y)*0.22+0.22*nA.pm),0,0,TAU);ctx.fill();ctx.restore();
  /* جنب العربية */
  ctx.beginPath();ctx.moveTo(nA.x,nA.y);ctx.lineTo(fA.x,fA.y);ctx.lineTo(fT.x,fT.y);ctx.lineTo(nT.x,nT.y);ctx.closePath();
  ctx.fillStyle=rgb(body);ctx.fill();
  /* شريط اللون تحت الشبابيك */
  quad(0,1,0.36,0.44,rgb(stripe));
  /* قاعدة غامقة */
  quad(0,1,0,0.16,rgb(mix(body,[0,0,0],0.42)));
  /* سقف مضيء */
  quad(0,1,0.94,1,rgb(mix(body,[255,255,255],0.22)));
  /* الشبابيك */
  const nWin=Math.max(4,Math.round(Lm/2.6));
  for(let k=0;k<nWin;k++){
   const u0=(k+0.16)/nWin, u1=(k+0.84)/nWin;
   const lit=sky.light<0.55?((k+ci)%3!==0):false;
   quad(u0,u1,0.50,0.84,lit?"rgba(255,226,160,.92)":"rgba(30,40,54,.86)");
   if(pr.q>0.10)quad(u0,u1,0.80,0.84,"rgba(255,255,255,.16)");
  }
  /* الوش القريب */
  const e0=px(z,offVis), e1=px(z,offFar);
  const ex0=Math.min(e0.x,e1.x), ew=Math.abs(e1.x-e0.x), eb=e0.y, et=eb-Hm*e0.pm;
  if(ew>2){
   rr(ctx,ex0,et,ew,Math.max(2,eb-et),Math.max(1,ew*0.09));ctx.fillStyle=rgb(body);ctx.fill();
   ctx.fillStyle="rgba(22,30,42,.86)";ctx.fillRect(ex0+ew*0.10,et+(eb-et)*0.10,ew*0.80,(eb-et)*0.24);
   ctx.fillStyle=rgba(stripe,0.85);ctx.fillRect(ex0+ew*0.06,et+(eb-et)*0.40,ew*0.88,Math.max(1,(eb-et)*0.05));
   const lampY=eb-(eb-et)*0.16, lw=Math.max(1,ew*0.14), lh=Math.max(1,(eb-et)*0.07);
   const lampCol=tc.away?"#ff5a4a":"#fff3c8";
   ctx.fillStyle=lampCol;ctx.fillRect(ex0+ew*0.12,lampY,lw,lh);ctx.fillRect(ex0+ew*0.74,lampY,lw,lh);
   if(!tc.away&&sky.light<0.7){ctx.save();ctx.globalAlpha=nearA*0.35;ctx.fillStyle="#fff3c8";
    ctx.beginPath();ctx.moveTo(ex0+ew*0.12,lampY);ctx.lineTo(ex0+ew*0.12+lw,lampY);
    ctx.lineTo(ex0+ew*0.12+lw*4,eb+lh*3);ctx.lineTo(ex0+ew*0.12-lw*2,eb+lh*3);ctx.closePath();ctx.fill();ctx.restore()}
  }
  /* حزام الشاسيه تحت العربية */
  ctx.fillStyle="rgba(18,20,24,.34)";
  ctx.fillRect(Math.min(nA.x,fA.x),Math.min(nA.y,fA.y)-Math.max(1,0.12*nA.pm),Math.abs(fA.x-nA.x),Math.max(1,0.12*nA.pm));
  ctx.restore();
 }
 /* ---------------- كوبري فوق الطريق ---------------- */
 function bridgeZ(p,i){return n(p.bridgeAt,70)+i*Math.max(20,n(p.bridgeGap,80))}
 function drawBridge(ctx,p,pr,sky,w,q){
  const ppm=pr.halfW/4;
  if(ppm<1)return;
  const clr=cl(n(p.bridgeH,5.5),3.5,12), spanM=cl(n(p.bridgeSpan,26),14,60);
  const deckY=pr.y-clr*ppm, th=Math.max(2,1.1*ppm);
  const x0=pr.xc-spanM/2*ppm, x1=pr.xc+spanM/2*ppm;
  if(x1-x0<10)return;
  const nearA=cl((1.02-pr.q)/0.14,0,1);
  if(nearA<=0.02)return;
  const fog=cl((1-pr.q)*1.15,0,1)*0.5, hazeCol=mix(sky.bot,[240,244,250],.6);
  const con=mix(hexToRgb("#b8b3a8"),hazeCol,fog);
  const conD=mix(con,[0,0,0],0.30), conL=mix(con,[255,255,255],0.26);
  ctx.save();ctx.globalAlpha=nearA;
  /* ظل الكوبري على الطريق */
  ctx.save();ctx.globalAlpha=nearA*0.26*(0.30+0.70*sky.light);ctx.fillStyle="#000";
  ctx.beginPath();ctx.ellipse(pr.xc,pr.y,(x1-x0)*0.42,Math.max(2,ppm*0.55),0,0,TAU);ctx.fill();ctx.restore();
  /* أعمدة */
  const pierW=Math.max(2,2.0*ppm), ph=pr.y-deckY;
  for(const s of [-1,1]){
   const pxx=pr.xc+s*(spanM*0.40)*ppm;
   ctx.fillStyle=rgb(conD);ctx.fillRect(pxx-pierW/2,deckY,pierW,ph);
   ctx.fillStyle=rgb(con);ctx.fillRect(pxx-pierW/2,deckY,pierW*0.60,ph);
   ctx.fillStyle=rgb(conL);ctx.fillRect(pxx-pierW/2,deckY,Math.max(1,pierW*0.16),ph);
   /* تاج تحت البلاطة */
   ctx.fillStyle=rgb(mix(con,[0,0,0],0.16));
   ctx.fillRect(pxx-pierW*0.86,deckY-Math.max(1,th*0.06),pierW*1.72,Math.max(1,th*0.40));
   /* قاعدة */
   const bh2=Math.max(1.5,0.30*ppm);
   ctx.fillStyle=rgb(mix(conD,[0,0,0],0.08));ctx.fillRect(pxx-pierW*0.95,pr.y-bh2,pierW*1.9,bh2);
  }
  /* سدّة الطرفين */
  const abutW=Math.max(2,1.2*ppm);
  for(const ax of [x0,x1-abutW]){
   ctx.fillStyle=rgb(mix(conD,[0,0,0],0.10));ctx.fillRect(ax,deckY,abutW,ph);
   ctx.fillStyle=rgb(con);ctx.fillRect(ax,deckY,abutW*0.45,ph);
  }
  /* البلاطة */
  ctx.fillStyle=rgb(conD);ctx.fillRect(x0,deckY,x1-x0,th);
  ctx.fillStyle=rgb(con);ctx.fillRect(x0,deckY-th*0.30,x1-x0,th*0.62);
  ctx.fillStyle=rgb(conL);ctx.fillRect(x0,deckY-th*0.30,x1-x0,Math.max(1,th*0.14));
  /* درابزين */
  const railTop=Math.max(2,0.95*ppm), rl=Math.max(1,0.10*ppm);
  ctx.fillStyle=rgb(mix(con,[56,62,70],0.55));
  ctx.fillRect(x0,deckY-th*0.30-railTop,x1-x0,rl);
  const posts=Math.max(4,Math.round((x1-x0)/Math.max(7,1.7*ppm)));
  for(let i=0;i<=posts;i++){
   const pxx=lerp(x0,x1,i/posts);
   ctx.fillRect(pxx,deckY-th*0.30-railTop,Math.max(1,rl),railTop);
  }
  ctx.restore();
 }
 function render(ctx,p,t,w,h){
  if(p&&p.scene==="alley"&&window.ALLEY){try{if(ALLEY.render(ctx,p,t,w,h))return}catch(e){try{console.error("alley",e)}catch(_){}}}
  const P=Object.assign({},DEF,p||{});
  /* مشي الكاميرا جوه العالم: بتحرّك الإسقاط للأمام مع الوقت، فالمشهد بيفضل متصل
     والعربيات والأشجار بتعدّي الكاميرا بدل ما الكاميرا تقف مكانها. */
  const _tv=n(P.travel,0);
  if(_tv)P.camZ=n(P.camZ,0)-_tv*(t||0);
  const q=Q(P.quality);
  const hour=cl(n(P.hour,17.4),0,24);
  const sky=skyColors(hour), sun=sunPos(hour);
  const proj=projector(P,w,h);
  proj.__zFar=q.far;
  W_CAMW=proj.camW||0;
  ctx.save();ctx.clearRect(0,0,w,h);

  /* سما */
  const horizon=proj(1e6).y;
  const sg=ctx.createLinearGradient(0,0,0,horizon+2);
  sg.addColorStop(0,rgb(sky.top));sg.addColorStop(1,rgb(sky.bot));
  ctx.fillStyle=sg;ctx.fillRect(0,0,w,horizon+2);
  /* نجوم */
  if(sky.light<0.34){
   const a=(0.34-sky.light)/0.34;
   for(let i=0;i<q.stars;i++){
    const r=rnd(i*3571+7);
    const sx=r()*w, sy=r()*horizon*0.9, al=a*(0.25+r()*0.65);
    let dim=1;
    if(window.__moonXY){const dx=sx-window.__moonXY.x, dy=sy-window.__moonXY.y;
     const dd=Math.hypot(dx,dy)/Math.max(1,window.__moonXY.r*4.2); if(dd<1)dim=0.18+0.82*dd}
    ctx.fillStyle="rgba(255,255,255,"+(al*dim).toFixed(3)+")";
    ctx.fillRect(sx,sy,Math.max(1,w*0.0015),Math.max(1,w*0.0015));
   }
  }
  /* شمس/قمر */
  const sunR=w*0.048*n(P.sunSize,1);
  const elev=cl(sun.sunUp,0,1);
  const sunCol=mix([255,132,58],[255,250,236],Math.pow(elev,0.55));
  const moonCol=[232,238,250];
  let moonXY=null;
  const drawSun=(cx,cy,r)=>{
   window.__sunX=cx/w;
   /* إكليل: طبقات ناعمة حوالين القرص */
   for(const kk of [3.4,2.2,1.35]){
    const a=(0.10+0.14*(1-elev))/Math.max(1,kk*0.55);
    const g=ctx.createRadialGradient(cx,cy,r*0.85,cx,cy,r*kk);
    g.addColorStop(0,rgba(sunCol,cl(a*1.6,0,0.5)));
    g.addColorStop(0.55,rgba(sunCol,a*0.5));
    g.addColorStop(1,rgba(sunCol,0));
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r*kk,0,TAU);ctx.fill();
   }
   /* القرص: قلب ساطع وحرف أغمق (limb darkening) */
   const d=ctx.createRadialGradient(cx-r*0.12,cy-r*0.12,r*0.04,cx,cy,r);
   d.addColorStop(0,rgba(mix(sunCol,[255,255,255],0.45),1));
   d.addColorStop(0.55,rgba(sunCol,1));
   d.addColorStop(0.88,rgba(mix(sunCol,[40,20,10],0.22),1));
   d.addColorStop(1,rgba(mix(sunCol,[40,20,10],0.42),0.92));
   ctx.fillStyle=d;ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();
  };
  const drawMoon=(cx,cy,r,hour)=>{
   moonXY={x:cx,y:cy,r:r};
   /* هالة ناعمة */
   const hg=ctx.createRadialGradient(cx,cy,r*0.85,cx,cy,r*3.4);
   hg.addColorStop(0,"rgba(216,228,250,.26)");
   hg.addColorStop(0.5,"rgba(216,228,250,.10)");
   hg.addColorStop(1,"rgba(216,228,250,0)");
   ctx.fillStyle=hg;ctx.beginPath();ctx.arc(cx,cy,r*3.4,0,TAU);ctx.fill();
   /* الطور من نفس كنترول الوقت */
   const ph=((hour/24)+0.5)%1;
   const f=(1-Math.cos(ph*TAU))/2;                 /* 0 محاق، 1 بدر */
   const waxing=ph<0.5;
   const rr=Math.max(1,r);
   /* القرص المضيء */
   ctx.save();
   ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.clip();
   ctx.fillStyle=rgba([64,70,92],1);ctx.beginPath();ctx.arc(cx,cy,rr,0,TAU);ctx.fill();
   const litG=ctx.createRadialGradient(cx-rr*0.25,cy-rr*0.25,rr*0.15,cx,cy,rr);
   litG.addColorStop(0,rgba([255,255,255],1));
   litG.addColorStop(0.7,rgba(moonCol,1));
   litG.addColorStop(1,rgba(mix(moonCol,[150,158,180],0.35),1));
   const a0=rr*Math.abs(2*f-1);
   ctx.fillStyle=litG;
   ctx.beginPath();
   if(waxing)ctx.arc(cx,cy,rr,-Math.PI/2,Math.PI/2,false);
   else ctx.arc(cx,cy,rr,Math.PI/2,-Math.PI/2,false);
   ctx.fill();
   ctx.beginPath();ctx.ellipse(cx,cy,Math.max(0.1,a0),rr,0,0,TAU);
   ctx.fillStyle=(f>0.5)?litG:rgba([64,70,92],1);
   ctx.fill();
   /* بحار القمر وفوهات: بس على الجزء المضيء */
   if(f>0.06){
    const r2=rnd(9182);
    ctx.globalAlpha=cl(f*1.15,0,1);
    for(let i=0;i<5;i++){
     const mx=cx+(r2()-0.5)*rr*1.2, my=cy+(r2()-0.5)*rr*1.2;
     const mr=rr*(0.16+r2()*0.20);
     ctx.fillStyle="rgba(150,158,178,.55)";
     ctx.beginPath();ctx.ellipse(mx,my,mr,mr*(0.7+r2()*0.5),r2()*3,0,TAU);ctx.fill();
    }
    for(let i=0;i<7;i++){
     const cx2=cx+(r2()-0.5)*rr*1.5, cy2=cy+(r2()-0.5)*rr*1.5;
     const cr=rr*(0.045+r2()*0.075);
     ctx.fillStyle="rgba(178,186,206,.65)";
     ctx.beginPath();ctx.arc(cx2,cy2,cr,0,TAU);ctx.fill();
     ctx.strokeStyle="rgba(232,238,252,.5)";ctx.lineWidth=Math.max(0.6,cr*0.30);
     ctx.beginPath();ctx.arc(cx2,cy2,cr*0.92,Math.PI*0.9,Math.PI*1.9);ctx.stroke();
    }
    ctx.globalAlpha=1;
   }
   ctx.restore();
  };
  if(sun.isDay&&elev>0.03){
   const cx=lerp(w*0.08,w*0.92,sun.dayK), cy=horizon*(1-elev*0.80);
   /* شريط ضباب دافي عند الأفق بيقوى لما الشمس تنزل */
   const bandA=0.10+0.42*(1-elev);
   const bg=ctx.createLinearGradient(0,horizon-h*0.16,0,horizon+h*0.05);
   bg.addColorStop(0,rgba(sunCol,0));
   bg.addColorStop(0.72,rgba(sunCol,bandA));
   bg.addColorStop(1,rgba(sunCol,0));
   ctx.fillStyle=bg;ctx.fillRect(0,horizon-h*0.16,w,h*0.21);
   /* توهج أوسع حوالين الشمس لما تكون واطية */
   const gl=ctx.createRadialGradient(cx,cy,sunR*0.5,cx,horizon+h*0.10,w*0.75);
   gl.addColorStop(0,rgba(sunCol,0.10+0.30*(1-elev)));
   gl.addColorStop(1,rgba(sunCol,0));
   ctx.fillStyle=gl;ctx.fillRect(0,0,w,horizon+h*0.12);
   drawSun(cx,cy,sunR);
  }else if(sun.moonUp>0.03){
   const cx=lerp(w*0.10,w*0.90,sun.moonX), cy=horizon*(1-sun.moonUp*0.72);
   drawMoon(cx,cy,sunR*0.78,hour);
  }
  window.__moonXY=moonXY;
  /* سحاب */
  drawClouds(ctx,P,t,w,h,q,sky);

  /* أرض + طريق + جنبات */
  drawGround(ctx,P,t,w,h,sky,proj,q);
  drawGeo(ctx,P,t,w,h,sky,proj,q);
  if(n(P.rail,0)>0.5)drawRailTrack(ctx,P,t,w,h,sky,proj,q);

  /* شارع حي: عربيات ودراجات ومشاة في قائمة واحدة من الأبعد للأقرب */
  const busy=cl(n(P.streetBusy,1),0,3);
  /* محاكاة الحركة: فرملة وتباعد حقيقي بدل التزحيح */
  simStep(P,q,t);
  const actors=[];
  const carsN=Math.max(0,Math.round(n(P.cars,4)));
  for(let i=0;i<carsN;i++){
   const car=vehicle(P,i);
   car.z0=6+car.slot*(q.far*0.40)+(car.away?0:q.far*0.13);
   car.variant=i%3;
   actors.push({type:"car",car,z:wrapZ(carZ(car,t),q.far)});
  }
  if(accOn(P))for(const idx of [900,901,902]){const car=vehicle(P,idx);car.variant=0;actors.push({type:"car",car,z:0})}
  {
   const plan=trainPlan(P,q);
   for(const pl of plan){
    const tc=pl.tc;
    for(let c2=0;c2<pl.cars;c2++){
     actors.push({type:"train",tc,ci:c2,z:wrapZ(tc.z0+tc.dir*tc.v0*t-c2*tc.carLen*tc.dir,q.far)});
    }
   }
  }
  if(n(P.bridge,0)>0.5){
   const bN=Math.max(1,Math.round(n(P.bridgeN,1)));
   for(let i=0;i<bN;i++){
    const zb=bridgeZ(P,i);
    if(zb>q.far*0.96)continue;
    actors.push({type:"bridge",z:zb});
   }
  }
  if(n(P.bikes,1)>0.5){
   const bN=Math.max(0,Math.round(n(P.bikesN,4)*busy));
   const bDir=cl(n(P.bikesDir,0),0,360)*Math.PI/180;
   const mixK=cl(n(P.bikeMix,.5),0,1);
   for(let i=0;i<bN;i++){
    const b=bike(P,i,bDir,mixK);
    actors.push({type:"bike",b,z:wrapZ(b.z0-b.dir*b.v0*t,q.far)});
   }
  }
  if(n(P.peds,1)>0.5){
   const want=Math.max(0,Math.round(n(P.pedsN,10)*busy));
   const pDir=cl(n(P.pedsDir,0),0,360)*Math.PI/180;
   const dens=Math.max(0.15,cl(n(P.pedsDensity,1),0,3));
   const near=[];
   for(let i=0;i<want*3&&near.length<want;i++){
    const pd=pedestrian(P,i,t,pDir,dens,q.far);
    pd.id=i;
    near.push({type:"ped",pd,z:pd.z});
   }
   near.sort((a,b)=>a.z-b.z);
   const selNear=near.slice(0,Math.min(want,q.pedMax));
  if(accOn(P)){const pd9=pedestrian(P,900,t,pDir,dens,q.far);pd9.id=900;selNear.push({type:"ped",pd:pd9,z:pd9.z})}
  for(const it of selNear){
   const pd=it.pd;
   if(pd.cross){
    const s2=SIM.ped.get(pd.id);
    pd.spd=s2?s2.v:pd.sp*0.9;
    const right=(pd.side<0&&pd.dirn>0)||(pd.side>0&&pd.dirn<0);
    const base=right?Math.PI/2:-Math.PI/2;
    const kk=cl((0.10-Math.min(pd.tri,1-pd.tri))/0.10,0,1);
    pd.head=base+kk*Math.PI*(base>0?1:-1);
   }else{pd.spd=pd.sp;pd.head=pd.away?0:Math.PI}
   if(pd.id===900&&pd.fall>0){pd.head=Math.PI;pd.spd=0}
   actors.push(it);
  }
  }
  /* جسم لكل كيان، وبعدين منع التراكب، وبعد كده الإسقاط */
  for(const it of actors){
   if(it.type==="car"||it.type==="bike"){
    const s2=SIM.veh.get(it.type==="car"?"c"+it.car.i:"b"+it.b.i);
    if(s2){it.z=s2.z;it.brake=s2.brake;it.vv=s2.v;if(s2.hid)it.skip=true}
   }else if(it.type==="train"){
    const s2=SIM.veh.get("t"+it.tc.i);
    if(s2)it.z=wrapZ(s2.z-it.ci*it.tc.carLen*it.tc.dir,q.far);
   }
  }
  const bodies=[];
  for(const it of actors){if(it.skip)continue;const bd=bodyOf(P,it);if(bd){if(it.brake)bd.brake=true;it.bd=bd;bodies.push(bd)}}
  resolveBodies(bodies);
  for(const it of actors){if(it.bd&&it.type==="ped")it.pd.xf=it.bd.lat/4}
  const live=[];
  for(const it of actors){
   if(it.skip)continue;
   if(it.bd)it.z=it.bd.z;
   it.z=wrapZ(it.z,q.far);   /* نعيد تدوير الجسم حوالين الكاميرا قبل الرسم */
   if(it.type==="ped")it.pd.z=it.z;   /* الشخص بيرسم أجزاءه بنفسه بـ proj فلازم يشوف نفس العمق المطلق */
   const pr=proj(it.z);
   /* قصّ قريب بالحجم: أي جسم هيطلع أطول من الكادر بيتشال بدل ما يبقى عمود بيغطّي الشاشة.
      المقياس ده بيغطّي كل الأنواع (عربية، عجلة، شخص) مش عمق واحد ثابت. */
   if(pr.q<0.012||pr.q>0.93)continue;
   if(pr.scale*2.2>h*0.92)continue;
   it.pr=pr;live.push(it);
  }
  live.sort((a,b)=>b.z-a.z);
  const overlaps=countOverlaps(bodies);
  window.__dbg={carsN,act:live.length,bodies:bodies.length,overlaps,braking:bodies.filter(x=>x.brake).length,far:q.far,pedMax:q.pedMax,busy};
  for(const it of live){
   if(it.type==="car"){
    /* الجاية: دخانها أبعد فبيترسم قبلها. البعيدة: دخانها أقرب فبيترسم بعدها */
    if(!it.car.away)drawSmoke(ctx,P,t,it.car,it.pr,q,sky);
    drawCar(ctx,it.car,it.pr,sky,t,w,sun.isDay?(sun.dayK):sun.moonX);
    if(it.car.kind==="ambulance"||it.car.kind==="police")drawEmergency(ctx,it.car,it.pr,sky,t);
    if(it.car.away)drawSmoke(ctx,P,t,it.car,it.pr,q,sky);
   }else if(it.type==="train"){
    drawTrainCar(ctx,it.tc,it.ci,it.pr,sky,t,w,P,q,it.z,proj);
   }else if(it.type==="bridge"){
    drawBridge(ctx,P,it.pr,sky,w,q);
   }else if(it.type==="bike"){
    drawBike(ctx,it.b,it.pr,sky,t,w);
   }else{
    drawPed(ctx,it.pd,it.pr,sky,t,q,proj);
   }
  }

  /* زرار الديبج: أجسام الكيانات + عدّ التراكبات */
  if(n(P.debug,0)>0.5){
   drawBodies(ctx,P,bodies,w,h,proj);
   const ok=overlaps===0;
   ctx.save();
   ctx.fillStyle="rgba(8,12,16,.74)";ctx.fillRect(w*0.02,h*0.028,w*0.34,h*0.072);
   ctx.fillStyle=ok?"#7dffb0":"#ff8f8f";
   ctx.font="600 "+Math.round(h*0.026)+"px system-ui,sans-serif";
   ctx.textAlign="left";ctx.textBaseline="middle";
   ctx.fillText("bodies "+bodies.length+"   overlaps "+overlaps+"   braking "+bodies.filter(x=>x.brake).length,w*0.033,h*0.064);
   ctx.restore();
  }

  /* مطر */
  drawRain(ctx,P,t,w,h,q);

  /* جو عام */
  if(sky.light<0.55){
   ctx.fillStyle=rgba(sky.tint,(0.55-sky.light)*0.30);ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
 }

 window.WORLD={defaults:()=>Object.assign({},DEF),render:render,Q:Q,skyColors:skyColors,sunPos:sunPos,vehicle:vehicle,carZ:carZ};
})();
;
/* ==== st-sound.js ==== */
/* Goby mon — st-sound.js
   طبقة صوت المشهد. تسجيلات حقيقية بترخيص متحقق بس. مفيش صوت مولّد (no synthesis, no TTS).
   كل حدث له: مستوى، كتم، إزاحة تزامن، تبديل ملف، معاينة. والمتحرك المستمر بيشتغل loop
   بيقرا حالة الحركة كل فريم.

   الواجهة:
     SND.load(url)                 يقرا manifest.json (base + mix + events)
     SND.preload([ids])            يفك ترميز الملفات قبل التشغيل
     SND.fire(id,{gain,rate,when}) ضربة واحدة في لحظة
     SND.loopOn(id,{gain})         loop لمتحرك مستمر
     SND.loopOff(id) / SND.loopLevel(id,v)
     SND.setMix(v) SND.setOffset(ms) SND.mute(id,on) SND.setGain(id,v) SND.swap(id,src)
     SND.preview(id)
     SND.tick(t)                   يستدعي الأحداث المجدولة اللي عدّت بين آخر t و t الحالية
     SND.schedule(events,loops)    جدول المشهد: [{t,id,gain,rate}] و [{id,gain,from,to}]
     SND.renderOffline(dur,sr)     يخلط التراك كله لـ AudioBuffer للتصدير
   ملاحظة: أي حدث src بتاعه فاضي بيتخطى بهدوء، عشان المشهد يشتغل قبل ما الملفات توصل.
*/
(function(){
 if(window.SND)return;
 const SND={ver:"1.0",man:null,ctx:null,buf:{},mix:1,off:0,mute:{},gain:{},loops:{},log:[],lastT:null,ev:[],lp:[]};
 const AC=()=>window.AudioContext||window.webkitAudioContext;

 SND.load=async function(url){
  const r=await fetch(url,{cache:"no-store"});
  if(!r.ok)throw new Error("manifest "+r.status);
  SND.man=await r.json();
  if(SND.man.mix!=null)SND.mix=SND.man.mix;
  return SND.man;
 };
 function ctx(){ if(!SND.ctx)SND.ctx=new (AC())(); return SND.ctx }
 function def(id){ return ((SND.man&&SND.man.events)||{})[id]||{} }
 async function bufFor(id,src){
  const key=id+"|"+(src||"");
  if(SND.buf[key])return SND.buf[key];
  const e=def(id); const s0=src||e.src; if(!s0)return null;
  const c=ctx();
  const res=await fetch(((SND.man&&SND.man.base)||"")+s0,{cache:"force-cache"});
  if(!res.ok)return null;
  const ab=await res.arrayBuffer();
  const b=await c.decodeAudioData(ab);
  SND.buf[key]=b; return b;
 }
 SND.preload=async function(ids){
  for(const id of (ids||Object.keys((SND.man&&SND.man.events)||{}))){
   try{await bufFor(id)}catch(e){}
  }
  return Object.keys(SND.buf).length;
 };
 function level(id){
  const e=def(id);
  return (SND.gain[id]!=null?SND.gain[id]:(e.gain!=null?e.gain:1));
 }
 SND.fire=async function(id,o){
  o=o||{};
  if(SND.mute[id])return null;
  const b=await bufFor(id,o.src); if(!b)return null;
  const c=ctx();
  const s=c.createBufferSource(); s.buffer=b;
  s.playbackRate.value=o.rate||1;
  const g=c.createGain();
  g.gain.value=(o.gain!=null?o.gain:1)*level(id)*SND.mix;
  s.connect(g); g.connect(c.destination);
  const at=(o.when!=null?o.when:c.currentTime)+(SND.off/1000);
  const sl=o.slice||def(id).slice;
  if(sl)s.start(Math.max(at,c.currentTime),sl.start||0,sl.dur||undefined);
  else s.start(Math.max(at,c.currentTime));
  SND.log.push({id:Array.isArray(id)?id[0]:id,t:+(at).toFixed(3),g:+g.gain.value.toFixed(3)});
  if(SND.log.length>500)SND.log.shift();
  return {src:s,gain:g};
 };
 SND.loopOn=async function(id,o){
  o=o||{};
  if(SND.loops[id])return SND.loops[id];
  const b=await bufFor(id); if(!b)return null;
  const c=ctx();
  const s=c.createBufferSource(); s.buffer=b; s.loop=true;
  const g=c.createGain(); g.gain.value=(o.gain!=null?o.gain:1)*level(id)*SND.mix;
  s.connect(g); g.connect(c.destination); s.start();
  SND.loops[id]={src:s,gain:g}; return SND.loops[id];
 };
 SND.loopOff=function(id){
  const l=SND.loops[id]; if(!l)return false;
  try{l.src.stop()}catch(e){}
  delete SND.loops[id]; return true;
 };
 SND.loopLevel=function(id,v){ const l=SND.loops[id]; if(!l)return false; l.gain.gain.value=v*level(id)*SND.mix; return true };
 SND.setMix=function(v){ SND.mix=Math.max(0,Math.min(2,+v||0));
  for(const k in SND.loops)SND.loops[k].gain.gain.value=SND.loops[k].gain.gain.value; return SND.mix };
 SND.setOffset=function(ms){ SND.off=Math.round(+ms||0); return SND.off };
 SND.mute=function(id,on){ SND.mute[id]=!!on; if(on)SND.loopOff(id); return SND.mute[id] };
 SND.setGain=function(id,v){ SND.gain[id]=+v; return SND.gain[id] };
 SND.swap=function(id,src){ if(!SND.man)SND.man={events:{}}; SND.man.events[id]=SND.man.events[id]||{}; SND.man.events[id].src=src; delete SND.buf[id]; return src };
 SND.preview=function(id){ return SND.fire(id,{gain:1}) };
 SND.status=function(){ const e=(SND.man&&SND.man.events)||{}; const out=[];
  for(const k in e)out.push({id:k,src:e[k].src||null,licence:e[k].licence||null,loaded:Object.keys(SND.buf).some(x=>x===k||x.indexOf(k+"|")===0),gain:level(k),muted:!!SND.mute[k]});
  return {mix:SND.mix,offset:SND.off,events:out,fired:SND.log.length} };

 /* ---------- جدول المشهد والتزامن ---------- */
 SND.schedule=function(events,loops){
  SND.ev=(events||[]).slice().sort((a,b)=>a.t-b.t);
  SND.lp=(loops||[]).slice();
  SND.lastT=null;
  return {events:SND.ev.length,loops:SND.lp.length,span:SND.ev.length?[SND.ev[0].t,SND.ev[SND.ev.length-1].t]:null};
 };
 /* tick(t): بيتنادى كل فريم من حلقة المشهد. t هو نفس زمن المشهد، فالضربات بتقع على الحركة. */
 SND.tick=function(t){
  if(!SND.ev.length)return 0;
  if(SND.lastT==null){SND.lastT=t;return 0}
  if(t<SND.lastT-1e-6){SND.lastT=-1e-6}               /* رجوع بالزمن = إعادة تشغيل: بنعدّي على أول الأحداث */
  let n=0;
  const now=(SND.ctx?SND.ctx.currentTime:0);
  for(const e of SND.ev){
   if(e.t>SND.lastT+1e-6&&e.t<=t+1e-6){
    SND.log.push({id:e.id,t:+e.t.toFixed(3),g:+(e.gain||1).toFixed(3),scheduled:1});
    if(SND.log.length>500)SND.log.shift();
    SND.fire(e.id,{gain:e.gain,rate:e.rate,when:now+Math.max(0,e.t-now*0)}); n++ }
  }
  SND.lastT=t;
  return n;
 };
 /* الخلط لملف التصدير: نفس الجدول بالظبط، بس على OfflineAudioContext */
 SND.renderOffline=async function(dur,sr){
  const c=new OfflineAudioContext(2,Math.ceil((dur||20)*(sr||48000)),sr||48000);
  const cache={};
  const get=async(id,src)=>{ const key=id+"|"+(src||""); if(cache[key]!==undefined)return cache[key];
   const e=def(id); const s0=src||e.src; if(!s0){cache[key]=null;return null}
   try{ const r=await fetch(((SND.man&&SND.man.base)||"")+s0,{cache:"force-cache"});
    const ab=await r.arrayBuffer(); const b=await c.decodeAudioData(ab); cache[key]=b; return b }
   catch(err){ cache[key]=null; return null } };
  for(const l of SND.lp){
   if(SND.mute[l.id])continue;                       /* كتم الـloop لازم يسري على التصدير كمان */
   const b=await get(l.id,l.src); if(!b)continue;
   const s=c.createBufferSource(); s.buffer=b; s.loop=true;
   const g=c.createGain(); g.gain.value=(l.gain!=null?l.gain:1)*level(l.id)*SND.mix;
   s.connect(g); g.connect(c.destination);
   s.start(Math.max(0,l.from||0), 0, Math.max(.01,(l.to!=null?l.to:dur)-(l.from||0)));
  }
  for(const e of SND.ev){
   if(SND.mute[e.id])continue;
   const b=await get(e.id,e.src); if(!b)continue;
   const s=c.createBufferSource(); s.buffer=b; s.playbackRate.value=e.rate||1;
   const g=c.createGain(); g.gain.value=(e.gain!=null?e.gain:1)*level(e.id)*SND.mix;
   s.connect(g); g.connect(c.destination);
   const sl=e.slice||def(e.id).slice;
   const at=Math.max(0,e.t+(SND.off/1000));
   if(sl)s.start(at,sl.start||0,sl.dur||undefined); else s.start(at);
  }
  return c.startRendering();
 };
 SND.exportBuffer=function(dur){return SND.renderOffline(dur||20,48000)};
 window.SND=SND;
})();
;
/* ==== alley.js ==== */
/* Goby mon — «الحارة»: مشهد حارة مصرية بـ three.js. كل حاجة دالة في الوقت t.
   طوب بمداميك وجير، شبابيك خشب بحلوق وعتبات وشيش، قهوة بلدي بكراسي وترابيزات، كشك، بلكونات، غسيل.
   مفيش حالة مخزنة بين الفريمات: نفس t = نفس الصورة. */
(function(){
 if(window.ALLEY)return;
 const TAU=Math.PI*2;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const sm=x=>{x=cl(x,0,1);return x*x*(3-2*x)};
 const hash=(a,b)=>{let h=Math.imul((a|0)^0x9e3779b9,0x85ebca6b)^Math.imul((b|0)+0x7f4a7c15,0xc2b2ae35);h^=h>>>13;h=Math.imul(h,0x27d4eb2f);h^=h>>>15;return (h>>>0)/4294967296};
 let R=null,S=null,CAM=null,CV=null,SIG="",ANIM={};

 /* ---------- خامات إجرائية ---------- */
 function canvasTex(w,h,draw,rep){
  const c=document.createElement("canvas");c.width=w;c.height=h;
  const g=c.getContext("2d");draw(g,w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;
  if(rep)t.repeat.set(rep[0],rep[1]);
  t.anisotropy=8;return {tex:t,canvas:c};
 }
 function bumpFrom(c,rep){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep[0],rep[1]);t.anisotropy=8;return t}
 function speckle(g,w,h,n,a,seed){
  for(let i=0;i<n;i++){const x=hash(i,seed)*w,y=hash(i,seed+9)*h,r=0.6+hash(i,seed+3)*1.8;
   g.fillStyle="rgba("+(hash(i,seed+5)>.5?"255,235,210":"20,12,8")+","+(a*hash(i,seed+7)).toFixed(3)+")";g.fillRect(x,y,r,r)}
 }
 function brickMaps(){
  const W=512,H=512,rows=14,bh=H/rows,bw=bh*2.9;
  const col=canvasTex(W,H,(g)=>{
   g.fillStyle="#7d6f60";g.fillRect(0,0,W,H);
   for(let r=0;r<rows;r++){
    const off=(r%2)*bw/2;
    for(let k=-1;k<Math.ceil(W/bw)+1;k++){
     const x=k*bw+off,y=r*bh,s=hash(r,k);
     const cv=(hash(r,k+3)-.5)*14;
     const base=[132+s*28+cv,114+s*24+cv*.8,98+s*20+cv*.7];
     const dull=hash(r*3,k*7)<.3;
     if(dull){base[0]=146+s*22;base[1]=126+s*18;base[2]=106+s*14}
     if(hash(r,k+9)<.035){base[0]*=.82;base[1]*=.82;base[2]*=.82}
     g.fillStyle="rgb("+base.map(v=>v|0).join(",")+")";
     g.fillRect(x+2,y+2,bw-4,bh-4);
     const gr=g.createLinearGradient(x,y,x,y+bh);gr.addColorStop(0,"rgba(255,230,200,.07)");gr.addColorStop(.5,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(0,0,0,.16)");
     g.fillStyle=gr;g.fillRect(x+2,y+2,bw-4,bh-4);
    }
   }

   const st=g.createLinearGradient(0,0,0,H);st.addColorStop(0,"rgba(30,20,12,.0)");st.addColorStop(1,"rgba(30,20,12,.16)");
   g.fillStyle=st;g.fillRect(0,0,W,H);
  },[2,2]);
  const bump=canvasTex(W,H,(g)=>{
   g.fillStyle="#7a7a7a";g.fillRect(0,0,W,H);
   for(let r=0;r<rows;r++){const off=(r%2)*bw/2;
    for(let k=-1;k<Math.ceil(W/bw)+1;k++){const x=k*bw+off,y=r*bh,s=hash(r,k+40);
     g.fillStyle="rgb("+(168+s*24|0)+","+(168+s*24|0)+","+(168+s*24|0)+")";g.fillRect(x+4,y+4,bw-8,bh-8)}}
 
  },[2,2]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[2,2])};
 }
 function plasterMaps(base,seed,patchy){
  const W=512,H=512;
  /* بؤج: مونة ناعمة، ضربات مالج، بقع دهان مقشّر، شقوق شعرية، رطوبة */
  const tooth=(g,amp)=>{ /* حبيبات ٣-٥ بكسل = ٢-٤ سم على الحيطة */
   for(let i=0;i<2600;i++){const x=hash(i,seed+201)*W,y=hash(i,seed+202)*H,r=.8+hash(i,seed+203)*1.0;
    g.fillStyle=(hash(i,seed+204)>.5?"rgba(255,252,244,":"rgba(64,56,46,")+(amp*.5*hash(i,seed+205)).toFixed(3)+")";
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
  };
  const col=canvasTex(W,H,(g)=>{
   g.fillStyle=base;g.fillRect(0,0,W,H);
   /* بقع كبيرة: غامق/فاتح */
   for(let i=0;i<16;i++){const x=hash(i,seed+60)*W,y=hash(i,seed+61)*H,r=60+hash(i,seed+62)*150;
    const gr2=g.createRadialGradient(x,y,2,x,y,r);const dk=hash(i,seed+63)>.45;
    gr2.addColorStop(0,dk?"rgba(92,84,70,.13)":"rgba(255,250,238,.15)");gr2.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr2;g.fillRect(x-r,y-r,r*2,r*2)}
   /* ضربات المالج: بيضاوي طويل، مائل، حافته ناعمة */
   for(let i=0;i<34;i++){
    const x=hash(i,seed+210)*W,y=hash(i,seed+211)*H,rx=26+hash(i,seed+212)*70,ry=8+hash(i,seed+213)*22,a=(hash(i,seed+214)-.5)*.13,rot=(hash(i,seed+215)-.5)*.9;
    g.save();g.translate(x,y);g.rotate(rot);g.scale(1,ry/rx);
    const gr=g.createRadialGradient(0,0,1,0,0,rx);
    gr.addColorStop(0,a>0?"rgba(255,251,240,"+a.toFixed(3)+")":"rgba(74,66,54,"+(-a).toFixed(3)+")");
    gr.addColorStop(.75,a>0?"rgba(255,251,240,"+(a*.5).toFixed(3)+")":"rgba(74,66,54,"+(-a*.5).toFixed(3)+")");
    gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();
   }
   /* رطوبة من الأرض + شمس فوق */
   const bt=g.createLinearGradient(0,H,0,H*.42);bt.addColorStop(0,"rgba(70,63,50,.40)");bt.addColorStop(.6,"rgba(70,63,50,.13)");bt.addColorStop(1,"rgba(70,63,50,0)");
   g.fillStyle=bt;g.fillRect(0,0,W,H);
   const tp=g.createLinearGradient(0,0,0,H*.55);tp.addColorStop(0,"rgba(255,251,240,.20)");tp.addColorStop(1,"rgba(255,251,240,0)");
   g.fillStyle=tp;g.fillRect(0,0,W,H);
   /* بقع دهان مقشّر: شكل غير منتظم بلون مختلف وحافة غامقة رقيقة */
   if(patchy)for(let i=0;i<14;i++){
    const cx=hash(i,seed+31)*W,cy=hash(i,seed+32)*H,rw=16+hash(i,seed+33)*34,rh=13+hash(i,seed+34)*26;
    const pts=[];for(let k=0;k<11;k++){const a=k/11*TAU,rr=.62+hash(i*13+k,seed+35)*.5;pts.push([cx+Math.cos(a)*rw*rr,cy+Math.sin(a)*rh*rr])}
    const tint=hash(i,seed+36);
    g.fillStyle=tint>.55?"rgba(196,182,158,.20)":(tint>.28?"rgba(150,138,118,.18)":"rgba(120,104,84,.15)");
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)g.lineTo(pts[k][0],pts[k][1]);g.closePath();g.fill();
    g.strokeStyle="rgba(56,46,34,.14)";g.lineWidth=1.1;g.stroke();
    g.strokeStyle="rgba(255,250,236,.18)";g.lineWidth=.9;g.save();g.translate(0,-1.4);g.stroke();g.restore();
   }
   tooth(g,.085);
   /* شقوق شعرية: خط غامق وخط فاتح جنبه */
   for(let i=0;i<12;i++){let x=hash(i,seed+8)*W,y=hash(i,seed+9)*H*.75;const len=50+hash(i,seed+7)*210;
    const pts=[[x,y]];for(let k=1;k<=7;k++){x+=(hash(i*7+k,seed+11)-.5)*16;y+=len/7;pts.push([x,y])}
    g.strokeStyle="rgba(48,40,32,.34)";g.lineWidth=.9;g.beginPath();g.moveTo(pts[0][0],pts[0][1]);for(const q of pts)g.lineTo(q[0],q[1]);g.stroke();
    g.strokeStyle="rgba(255,250,238,.14)";g.lineWidth=.7;g.beginPath();g.moveTo(pts[0][0]+1,pts[0][1]);for(const q of pts)g.lineTo(q[0]+1,q[1]);g.stroke();}
  },[1.5,1.5]);
  /* خريطة بارزة: نفس ضربات المالج + الحبيبات، من غير ضوضاء بكسل */
  const bump=canvasTex(W,H,(g)=>{
   g.fillStyle="#808080";g.fillRect(0,0,W,H);
   for(let i=0;i<34;i++){
    const x=hash(i,seed+210)*W,y=hash(i,seed+211)*H,rx=26+hash(i,seed+212)*70,ry=8+hash(i,seed+213)*22,a=(hash(i,seed+214)-.5)*.34,rot=(hash(i,seed+215)-.5)*.9;
    g.save();g.translate(x,y);g.rotate(rot);g.scale(1,ry/rx);
    const gr=g.createRadialGradient(0,0,1,0,0,rx);
    gr.addColorStop(0,a>0?"rgba(255,255,255,"+a.toFixed(3)+")":"rgba(0,0,0,"+(-a).toFixed(3)+")");
    gr.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,TAU);g.fill();g.restore();
   }

  },[1.5,1.5]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[1.5,1.5])};
 }
 function woodMap(base,seed,planks,vert){
  const W=256,H=256;
  const c=canvasTex(W,H,(g)=>{
   g.fillStyle=base;g.fillRect(0,0,W,H);
   const n=planks||4,pw=(vert?W:H)/n;
   for(let p=0;p<n;p++){
    g.save();if(vert){g.translate(p*pw,0)}else{g.translate(0,p*pw)}
    for(let i=0;i<46;i++){const o=hash(p*60+i,seed)*(pw-2);const len=(vert?H:W);
     g.strokeStyle="rgba("+(hash(i,seed+p)>.5?"30,18,8":"230,190,140")+","+(.06+.16*hash(i,seed+p+4)).toFixed(3)+")";g.lineWidth=.6+hash(i,seed+p+9)*1.4;
     g.beginPath();if(vert){g.moveTo(o,0);g.bezierCurveTo(o+4*Math.sin(i),len*.3,o-5,len*.7,o+2,len)}else{g.moveTo(0,o);g.bezierCurveTo(len*.3,o+4*Math.sin(i),len*.7,o-5,len,o+2)}g.stroke()}
    g.fillStyle="rgba(15,8,2,.65)";if(vert)g.fillRect(-1,0,2,H);else g.fillRect(0,-1,W,2);
    g.restore();
   }
   speckle(g,W,H,900,.3,seed+2);
  });
  return c.tex;
 }
 function wovenMap(){
  return canvasTex(128,128,(g,w,h)=>{
   g.fillStyle="#6b4a24";g.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=8)for(let x=0;x<w;x+=8){const o=((x+y)/8)%2;g.fillStyle=o?"#8a6430":"#4a3118";g.fillRect(x+(o?0:1),y+(o?1:0),7,3);g.fillStyle=o?"#4a3118":"#8a6430";g.fillRect(x+(o?1:0),y+(o?0:1),3,7)}
  },[3,3]).tex;
 }
 function cobbleMaps(){
  const W=512,H=512;
  const cells=[];
  const gx=14,gy=37;
  const pts=[];for(let r=0;r<gy;r++)for(let c=0;c<gx;c++)pts.push([(c+.5+(hash(r*gx+c,41)-.5)*.7)*W/gx,(r+.5+(hash(r*gx+c,42)-.5)*.7)*H/gy,hash(r*gx+c,43)]);
  const draw=(g,bump)=>{
   g.fillStyle=bump?"#2e2e2e":"#6b6153";g.fillRect(0,0,W,H);
   for(const p of pts){
    const n=5+((p[2]*3)|0),rad=(W/gx)*.92*(.92+.16*hash(p[2]*1000|0,44)),ry0=(H/gy)*.62/((W/gx)*.62);
    g.beginPath();for(let k=0;k<n;k++){const a=k/n*TAU+p[2]*6,rr=rad*(.78+.3*hash(k+(p[2]*1000|0),45));g.lineTo(p[0]+Math.cos(a)*rr,p[1]+Math.sin(a)*rr*ry0)}g.closePath();
    if(bump){g.fillStyle="rgb("+(150+p[2]*90|0)+","+(150+p[2]*90|0)+","+(150+p[2]*90|0)+")";g.fill()}
    else{const v=p[2];const dk2=hash((p[2]*10000)|0,61);const mul=dk2<.18?.58:(dk2>.93?1.42:(dk2>.86?1.18:1));
     g.fillStyle="rgb("+(Math.min(255,88+v*62)*mul|0)+","+(Math.min(255,80+v*54)*mul|0)+","+(Math.min(255,70+v*44)*mul|0)+")";g.fill();g.strokeStyle="rgba(40,34,26,.45)";g.lineWidth=1.2;g.stroke();
     const gr=g.createLinearGradient(p[0]-rad,p[1]-rad,p[0]+rad,p[1]+rad);gr.addColorStop(0,"rgba(255,235,200,.13)");gr.addColorStop(1,"rgba(0,0,0,.34)");g.fillStyle=gr;g.fill()}
   }
   if(!bump)speckle(g,W,H,7000,.3,77)
  };
  const col=canvasTex(W,H,(g)=>draw(g,false),[3,14]);
  const bump=canvasTex(W,H,(g)=>draw(g,true),[3,14]);
  return {map:col.tex,bump:bumpFrom(bump.canvas,[3,14])};
 }
 function clothMap(c1,c2,seed){
  return canvasTex(128,128,(g,w,h)=>{g.fillStyle=c1;g.fillRect(0,0,w,h);
   for(let y=0;y<h;y+=12){g.fillStyle=c2;g.globalAlpha=.55;g.fillRect(0,y,w,5)}g.globalAlpha=1;speckle(g,w,h,500,.25,seed)}).tex;
 }

 /* ---------- مواد ---------- */
 const MATS={};
 function mats(){
  if(MATS.brick)return MATS;
  const b=brickMaps();
  MATS.brick=new THREE.MeshStandardMaterial({map:b.map,bumpMap:b.bump,bumpScale:.075,roughness:.98,metalness:0,color:0xc6bdb4});
  const p1=plasterMaps("#c9c2b2",3,true);MATS.plasterA=new THREE.MeshStandardMaterial({map:p1.map,bumpMap:p1.bump,bumpScale:.22,roughness:.95,color:0xc2c4c2});
  const p2=plasterMaps("#c3bdaf",5,true);MATS.plasterB=new THREE.MeshStandardMaterial({map:p2.map,bumpMap:p2.bump,bumpScale:.22,roughness:.95,color:0xbdbebc});
  const p3=plasterMaps("#b8b6ac",8,true);MATS.plasterC=new THREE.MeshStandardMaterial({map:p3.map,bumpMap:p3.bump,bumpScale:.22,roughness:.95,color:0xb6b8b6});
  const cb=cobbleMaps();MATS.ground=new THREE.MeshStandardMaterial({map:cb.map,bumpMap:cb.bump,bumpScale:3,roughness:.92,color:0xffd9a6});
  MATS.woodDark=new THREE.MeshStandardMaterial({map:woodMap("#4a2e18",31,4,true),roughness:.8});
  MATS.woodMid=new THREE.MeshStandardMaterial({map:woodMap("#7a4e2a",32,3,true),roughness:.78});
  MATS.woodBlue=new THREE.MeshStandardMaterial({map:woodMap("#2f5f78",33,5,true),roughness:.74});
  MATS.woodGreen=new THREE.MeshStandardMaterial({map:woodMap("#3f6b4a",34,5,true),roughness:.74});
  MATS.seat=new THREE.MeshStandardMaterial({map:wovenMap(),roughness:.9});
  MATS.metal=new THREE.MeshStandardMaterial({color:0x34312d,roughness:.5,metalness:.7});
  MATS.tin=new THREE.MeshStandardMaterial({color:0x9a9a94,roughness:.45,metalness:.8});
  MATS.glass=new THREE.MeshStandardMaterial({color:0x182026,roughness:.08,metalness:.6});
  MATS.glassWarm=new THREE.MeshStandardMaterial({color:0x3a2210,emissive:0xff9a3c,emissiveIntensity:.9,roughness:.2});
  MATS.stone=new THREE.MeshStandardMaterial({color:0xb4aa98,roughness:.9});
  MATS.marble=(()=>{const c=document.createElement("canvas");c.width=128;c.height=128;const g=c.getContext("2d");
   g.fillStyle="#b6ad9c";g.fillRect(0,0,128,128);
   for(let i=0;i<26;i++){g.strokeStyle="rgba(120,112,98,"+(.10+.14*hash(i,401)).toFixed(2)+")";g.lineWidth=.7+hash(i,402)*1.4;
    g.beginPath();g.moveTo(hash(i,403)*128,0);g.bezierCurveTo(hash(i,404)*128,42,hash(i,405)*128,86,hash(i,406)*128,128);g.stroke()}
   for(let i=0;i<9;i++){const x=hash(i,411)*128,y=hash(i,412)*128,r=5+hash(i,413)*16;
    const gr=g.createRadialGradient(x,y,1,x,y,r);gr.addColorStop(0,"rgba(72,60,44,.22)");gr.addColorStop(1,"rgba(72,60,44,0)");g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)}
   const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
   return new THREE.MeshStandardMaterial({map:t,color:0xcac2b2,roughness:.42})})();
  MATS.dark=new THREE.MeshStandardMaterial({color:0x120c08,roughness:1});
  MATS.laundry=[clothMap("#cdc8bb","#b4ae9f",11),clothMap("#6d848c","#5c727a",12),clothMap("#8d6a60","#75544c",13),clothMap("#bdb094","#a4977c",14),clothMap("#d9d6cd","#c1beb3",15),clothMap("#75786f","#5f625a",16)].map(t=>new THREE.MeshStandardMaterial({map:t,roughness:1,side:THREE.DoubleSide}));
  MATS.cloth=[clothMap("#dcd6c6","#c2bba8",1),clothMap("#45606a","#364d56",2),clothMap("#8a5044","#6f3e35",3),clothMap("#b09054","#96793f",4),clothMap("#e2e0d8","#cac8c0",5)].map(t=>new THREE.MeshStandardMaterial({map:t,roughness:1,side:THREE.DoubleSide}));
  return MATS;
 }
 const BX=(w,h,d,m,x,y,z,parent,cast)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=cast!==false;o.receiveShadow=true;if(parent)parent.add(o);return o};
 const CY=(r1,r2,h,m,x,y,z,parent,seg)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg||14),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;if(parent)parent.add(o);return o};

 /* ---------- حاجات حقيقية الشكل ---------- */
 function chair(M,seed){ /* كرسي قهوة بلدي: رجلين خلفية طويلة، مقعد قش، ٣ شرايح ضهر، وصلات */
  const g=new THREE.Group(),W=.42,D=.40,SH=.45;
  const wood=seed%2?M.woodDark:M.woodMid;
  for(const sx of[-1,1])for(const sz of[-1,1]){
   const back=sz<0;
   const leg=CY(.016,.021,back?.92:SH,wood,sx*(W/2-.02),(back?.46:SH/2),sz*(D/2-.02),g,10);
   if(back){leg.rotation.x=-.05;leg.position.z-=.01}
  }
  BX(W,.035,D,M.seat,0,SH,0,g);
  BX(W+.02,.03,.03,wood,0,SH-.02,D/2-.01,g);BX(W+.02,.03,.03,wood,0,SH-.02,-D/2+.01,g);
  BX(.03,.03,D,wood,-W/2+.01,SH-.02,0,g);BX(.03,.03,D,wood,W/2-.01,SH-.02,0,g);
  for(const sx of[-1,1]){BX(.022,.022,D-.06,wood,sx*(W/2-.02),.19,0,g);}
  BX(W-.06,.022,.022,wood,0,.17,D/2-.04,g);
  for(let i=0;i<3;i++){const s=BX(W-.07,.07,.018,wood,0,.62+i*.1,-D/2-.02-.01*i,g);s.rotation.x=-.08-.02*i;s.scale.y=1-.06*i}
  g.rotation.y=(hash(seed,3)-.5)*.5;
  return g;
 }
 function table(M,sq){ /* ترابيزة قهوة: وش رخام/مفرش، رجل معدن بصليب */
  const g=new THREE.Group(),H=.72;
  const top=sq?BX(.62,.035,.62,M.marble,0,H,0,g):CY(.34,.34,.035,M.marble,0,H,0,g,28);
  BX(.64,.012,.64,M.metal,0,H-.024,0,g).visible=!!sq;
  CY(.022,.03,H-.03,M.metal,0,H/2-.015,0,g,12);
  for(let i=0;i<4;i++){const a=i*Math.PI/2;const f=BX(.30,.025,.04,M.metal,Math.cos(a)*.15,.02,Math.sin(a)*.15,g);f.rotation.y=-a}
  return g;
 }
 function glassCup(M,tea){
  const g=new THREE.Group();
  const gl=new THREE.Mesh(new THREE.CylinderGeometry(.034,.027,.085,18,1,true),new THREE.MeshStandardMaterial({color:0xffffff,transparent:true,opacity:.28,roughness:.05,metalness:.1,side:THREE.DoubleSide}));
  gl.position.y=.0425;g.add(gl);
  if(tea){const t=CY(.031,.026,.07,new THREE.MeshStandardMaterial({color:0x8a3a0a,emissive:0x3a1200,emissiveIntensity:.6,transparent:true,opacity:.92,roughness:.2}),0,.037,0,g,18)}
  const sa=CY(.058,.05,.008,new THREE.MeshStandardMaterial({color:0xece8de,roughness:.4}),0,.004,0,g,24);
  return g;
 }
 function windowUnit(M,o){ /* شباك: حلق خشب، عتبة، زجاج غاير، شيش بشرائح */
  const g=new THREE.Group(),w=o.w||.9,h=o.h||1.35,fm=o.frame||M.woodGreen;
  BX(w+.2,h+.2,.05,M.dark,0,0,-.01,g,false);
  BX(w+.14,.07,.09,fm,0,h/2+.04,.02,g);BX(w+.14,.07,.09,fm,0,-h/2-.02,.02,g);
  BX(.07,h+.1,.09,fm,-w/2-.03,0,.02,g);BX(.07,h+.1,.09,fm,w/2+.03,0,.02,g);
  BX(.04,h,.05,fm,0,0,.0,g);BX(w,.04,.05,fm,0,h*.1,.0,g);
  const glass=BX(w-.02,h-.02,.015,o.lit?M.glassWarm:M.glass,0,0,-.02,g,false);
  BX(w+.34,.07,.30,M.stone,0,-h/2-.1,.1,g);
  BX(w+.34,.03,.34,M.stone,0,-h/2-.14,.1,g);
  const open=o.open==null?.6:o.open;
  for(const sx of[-1,1]){
   const sh=new THREE.Group();sh.position.set(sx*(w/2+.03),0,.07);
   sh.rotation.y=-sx*open*1.35;
   const pw=w/2;
   BX(pw,h,.025,M.woodDark,-sx*pw/2,0,0,sh);
   for(let i=0;i<14;i++){const sl=BX(pw-.06,.04,.012,fm,-sx*pw/2,-h/2+.06+i*(h-.1)/13,.02,sh);sl.rotation.x=.5}
   g.add(sh);
  }
  return g;
 }
 function balcony(M,w){
  const g=new THREE.Group();
  BX(w,.1,.9,M.stone,0,0,.45,g);
  for(let i=0;i<=Math.round(w/.18);i++)BX(.025,.9,.025,M.metal,-w/2+.04+i*(w-.08)/Math.round(w/.18),.5,.88,g);
  BX(w,.04,.04,M.metal,0,.95,.88,g);BX(w,.03,.03,M.metal,0,.1,.88,g);
  for(const sx of[-1,1])for(let i=0;i<=4;i++)BX(.025,.9,.025,M.metal,sx*(w/2-.04),.5,.1+i*.19,g);
  return g;
 }
 function laundry(M,x0,y0,z0,x1,y1,z1,n,seed){
  const g=new THREE.Group();
  const a=new THREE.Vector3(x0,y0,z0),b=new THREE.Vector3(x1,y1,z1);
  const pts=[];for(let i=0;i<=24;i++){const k=i/24;pts.push(new THREE.Vector3().lerpVectors(a,b,k).add(new THREE.Vector3(0,-Math.sin(k*Math.PI)*.35,0)))}
  const rope=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,.006,4),M.metal);g.add(rope);
  g.userData.items=[];
  for(let i=0;i<n;i++){
   const k=(i+.7)/(n+.4),p=new THREE.Vector3().lerpVectors(a,b,k);p.y-=Math.sin(k*Math.PI)*.35;
   const big=hash(i,seed+31)>.78;const cw=(big?1.1:.3)+hash(i,seed)*.4,ch=(big?1.0:.4)+hash(i,seed+1)*.62;
   const geo=new THREE.PlaneGeometry(cw,ch,6,8);geo.translate(0,-ch/2,0);
   const m=new THREE.Mesh(geo,M.laundry[(i+seed)%M.laundry.length]);m.position.copy(p);
   m.position.y-=.05+hash(i,seed+21)*.34;m.rotation.y=(hash(i,seed+22)-.5)*(big?1.15:.42);m.rotation.z=(hash(i,seed+23)-.5)*(big?.5:.15);
   m.castShadow=true;m.receiveShadow=true;
   m.userData={base:geo.attributes.position.array.slice(),ch,ph:hash(i,seed+3)*TAU};g.add(m);g.userData.items.push(m);
   for(const px of[-cw*.35,cw*.35]){const pg=BX(.025,.07,.02,M.woodMid,p.x+px,p.y,p.z,g,false)}
  }
  return g;
 }

 /* ---------- بناء المشهد ---------- */
 let GLBCACHE={};
 function glbLoad(url,cb){
  if(window.__glbLoading){window.__glbQueue=window.__glbQueue||[];window.__glbQueue.push([url,cb]);return}
  const go=()=>{if(!(window.THREE&&THREE.GLTFLoader)){cb(null);return}
   if(GLBCACHE[url]){cb(GLBCACHE[url]);return}
   new THREE.GLTFLoader().load(url,g=>{GLBCACHE[url]=g;cb(g)},undefined,()=>cb(null))};
  if(window.THREE&&THREE.GLTFLoader)return go();
  window.__glbLoading=1;
  const s=document.createElement("script");s.src="vendor/three/GLTFLoader.js";
  s.onload=()=>{window.__glbLoading=0;go();(window.__glbQueue||[]).forEach(q=>glbLoad(q[0],q[1]));window.__glbQueue=[]};
  s.onerror=()=>{window.__glbLoading=0;cb(null)};document.head.appendChild(s);
 }
 function build(p){
  const M=mats();
  if(p.flatWall){[M.plasterA,M.plasterB,M.plasterC].forEach(mm=>{mm.map=null;mm.bumpMap=null;mm.needsUpdate=true})}
  S=new THREE.Scene();ANIM={laundry:[],steam:[],pigeons:[],dust:null,cat:null,boy:null,tuk:null};
  const AW=4.4,ZF=-40,ZN=14;
  S.background=new THREE.Color(0xf2c48a);
  S.fog=new THREE.FogExp2(0xc9c2b6,.024);
  /* أرضية */
  const gGeo=new THREE.PlaneGeometry(AW,ZN-ZF,26,64);
  {const pa=gGeo.attributes.position;for(let i=0;i<pa.count;i++){const xx=pa.getX(i);pa.setZ(i,.036*(1-Math.pow(Math.abs(xx)/(AW/2),2)))}gGeo.computeVertexNormals()}
  const gr=new THREE.Mesh(gGeo,M.ground);gr.rotation.x=-Math.PI/2;gr.position.set(0,0,(ZN+ZF)/2);gr.receiveShadow=true;S.add(gr);
  /* مصرف على جنب الحارة: مجرى حجر بحوايط + غطيان حديد */
  const gutX=AW/2-.62;
  BX(.26,.012,ZN-ZF,new THREE.MeshStandardMaterial({color:0x3b322a,roughness:.5}),gutX,.008,(ZN+ZF)/2,S,false);
  for(const gx2 of[gutX-.15,gutX+.15])BX(.05,.022,ZN-ZF,M.stone,gx2,.012,(ZN+ZF)/2,S,false);
  for(let i=0;i<10;i++)BX(.24,.018,.46,M.metal,gutX,.017,10.5-i*4.4,S,false);
  /* واجهات: يمين ويسار. قاعدة طوب وفوقها بياض مبقّع */
  const sides=[{x:-AW/2,dir:1,plas:[M.plasterA,M.plasterB]},{x:AW/2,dir:-1,plas:[M.plasterC,M.plasterA]}];
  let seed=0;
  for(const sd of sides){
   let z=ZN;
   while(z>ZF){
    const len=3.4+hash(seed,5)*2.6, hgt=8.5+hash(seed,6)*3.2, top=sd.plas[seed%2];
    const zc=z-len/2;seed++;
    const brickH=hash(seed,81)<.22?0:(1.05+hash(seed,82)*.75);
    const bm=M.brick.clone();bm.map=M.brick.map.clone();bm.map.needsUpdate=true;bm.map.repeat.set(len/1.45,brickH/1.02);bm.bumpMap=M.brick.bumpMap.clone();bm.bumpMap.repeat.copy(bm.map.repeat);bm.bumpMap.needsUpdate=true;bm.map.offset.set(hash(seed,71)*.8,hash(seed,72)*.8);bm.color.setScalar(.78+hash(seed,73)*.34);
    const cafeSeg=(sd.dir>0&&zc<-2.2&&zc>-11.2);
    if(!cafeSeg&&brickH>0)BX(.3,brickH,len,[bm,bm,bm,bm,bm,bm],sd.x+sd.dir*.15,brickH/2,zc,S);
    const pm=top.clone();pm.map=top.map.clone();pm.map.repeat.set(len/3,(hgt-brickH)/3);pm.map.needsUpdate=true;if(top.bumpMap){pm.bumpMap=top.bumpMap.clone();pm.bumpMap.repeat.copy(pm.map.repeat);pm.bumpMap.needsUpdate=true}
    if(cafeSeg){
     const openTop=2.4;
     BX(.3,hgt-openTop,len,pm,sd.x+sd.dir*.15,openTop+(hgt-openTop)/2,zc,S);
     BX(.34,.22,len,M.woodDark,sd.x+sd.dir*.15,openTop+.06,zc,S);
    } else {
     BX(.3,hgt-brickH,len,pm,sd.x+sd.dir*.15,brickH+(hgt-brickH)/2,zc,S);
    }
    if(brickH>0)BX(.5,.14,len+.04,M.stone,sd.x+sd.dir*.02,brickH+.05,zc,S);
    BX(.55,.2,len+.1,M.stone,sd.x+sd.dir*.08,hgt,zc,S);
    /* شبابيك في الأدوار */
    const nW=Math.max(1,Math.round(len/1.9));
    for(let fl=0;fl<3;fl++)for(let k=0;k<nW;k++){
     if(fl===0&&sd.dir>0&&zc<ZN-1&&zc>-11)continue;
     const wz=z-len*(k+.5)/nW,wy=3.5+fl*2.5;
     if(hash(seed*7+fl,k)<.18)continue;
     const wu=windowUnit(M,{w:.82,h:1.3,frame:hash(seed+fl,k+3)>.5?M.woodGreen:M.woodBlue,open:.2+hash(seed+fl,k)*.9,lit:hash(seed*3+fl,k+8)>.7});
     wu.position.set(sd.x+sd.dir*.3,wy,wz);wu.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;S.add(wu);
     if(fl===1&&hash(seed,k+11)>.45){const b=balcony(M,1.5);b.position.set(sd.x+sd.dir*.3,wy-.78,wz);b.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;S.add(b)}
    }
    /* خزان مية وصلات سطح */
    BX(.9,.12,len,M.stone,sd.x+sd.dir*.6,hgt-.02,zc,S);
    BX(.12,.5,len,pm,sd.x+sd.dir*.1,hgt+.25,zc,S);BX(.12,.5,len,pm,sd.x+sd.dir*1.1,hgt+.25,zc,S);
    BX(.9,.5,.12,pm,sd.x+sd.dir*.6,hgt+.25,zc-len/2,S);
    if(hash(seed,14)>.35){const ax=sd.x+sd.dir*.7;BX(.03,1.6,.03,M.metal,ax,hgt+.9,zc+.6,S);for(let k=0;k<4;k++)BX(.5-k*.08,.02,.02,M.metal,ax,hgt+.7+k*.3,zc+.6,S)}
    if(hash(seed,15)>.55){const dsh=new THREE.Mesh(new THREE.SphereGeometry(.35,14,8,0,TAU,0,1.1),M.tin);dsh.position.set(sd.x+sd.dir*.8,hgt+.6,zc-.8);dsh.rotation.z=sd.dir*.6;dsh.castShadow=true;S.add(dsh)}
    if(hash(seed,12)>.4){const t=CY(.5,.5,.9,M.tin,sd.x+sd.dir*.7,hgt+1.05,zc+.9,S,18);for(const lx of[-.35,.35])for(const lz of[-.35,.35])BX(.05,.6,.05,M.metal,sd.x+sd.dir*.7+lx,hgt+.35,zc+.9+lz,S)}
    z-=len;
   }
  }
  /* حبال غسيل عرض الحارة */
  const L1=laundry(M,-AW/2+.2,7.2,2.5,AW/2-.2,7.5,2.5,5,1),L2=laundry(M,-AW/2+.2,5.4,-6,AW/2-.2,5.7,-6.4,6,7),L3=laundry(M,-AW/2+.2,8.4,-15,AW/2-.2,8.2,-15,4,13);
  [L1,L2,L3].forEach(l=>{S.add(l);ANIM.laundry.push(...l.userData.items)});
  /* ===== قهوة بلدي على الشمال ===== */
  const cx=-AW/2;
  const cafe=new THREE.Group();cafe.position.y=.024;S.add(cafe);
  /* فتحة الواجهة: بنركّب إطار خشب وتندة */
  BX(.35,.2,8,M.woodDark,cx+.18,2.45,-6.6,cafe);
  for(const zz of[-2.7,-10.5])BX(.3,2.4,.28,M.woodMid,cx+.2,1.2,zz,cafe);
  BX(.12,2.05,.14,M.woodMid,cx+.14,1.02,-6.6,cafe);
  /* تندة واحدة متصلة: ورقة مائلة + حاشية + شراشيب + كوابيل في الحيطة كل ٣ شراشيب */
  const awY=3.18,awW=1.28,awL=8.4,awTilt=-.15;
  const aw=BX(awW,.06,awL,M.cloth[2],cx+.78,awY,-6.6,cafe);aw.rotation.z=awTilt;
  const awUnder=BX(awW-.06,.02,awL-.06,new THREE.MeshStandardMaterial({color:0x6e5a4c,roughness:1}),cx+.78,awY-.042,-6.6,cafe,false);awUnder.rotation.z=awTilt;
  const awOutX=cx+.78+Math.cos(awTilt)*awW/2, awOutY=awY+Math.sin(awTilt)*awW/2;
  const val=BX(.03,.18,awL,M.cloth[2],awOutX,awOutY-.09,-6.6,cafe);
  const scG=new THREE.CircleGeometry(.345,16,Math.PI,Math.PI);
  for(let i=0;i<14;i++){const sc=new THREE.Mesh(scG,M.cloth[0]);sc.position.set(awOutX+.015,awOutY-.17,-2.6-i*.6);sc.rotation.y=Math.PI/2;sc.castShadow=true;cafe.add(sc)}
  for(let i=0;i<14;i+=3){
   const bz=-2.6-i*.6;
   const dx=awOutX-(cx+.2),dy=(awOutY-.06)-2.60,len=Math.hypot(dx,dy);
   const st=BX(len,.05,.05,M.metal,cx+.2+dx/2,2.60+dy/2,bz,cafe);st.rotation.z=Math.atan2(dy,dx);
   BX(.07,.26,.07,M.metal,cx+.21,2.60,bz,cafe);
  }
  BX(2.4,.05,.6,M.woodDark,cx+.3,3.15,-6.6,cafe,false);
  /* غرفة القهوة من جوه: جدران وسقف وأرضية، مقفولة */
  const room=new THREE.Mesh(new THREE.BoxGeometry(3.2,2.35,7.9),new THREE.MeshStandardMaterial({color:0x1b100a,roughness:.99,side:THREE.BackSide}));
  room.position.set(cx-1.55,1.17,-6.6);room.receiveShadow=true;cafe.add(room);
  for(let r=0;r<3;r++){BX(.2,.04,5.6,M.woodDark,cx-.62,1.05+r*.44,-6.6,cafe);
   BX(.05,.02,5.6,M.woodMid,cx-.72,1.05+r*.44,-6.6,cafe,false);
   for(let k=0;k<18;k++){const gl=glassCup(M,hash(k,r)>.5);gl.position.set(cx-.6,1.07+r*.44,-4.1-k*.3);gl.scale.setScalar(.95);cafe.add(gl)}}
  const sg2=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.2),new THREE.MeshStandardMaterial({color:0x6a4a2a,roughness:1}));sg2.position.set(cx-3.1,1.9,-8.2);sg2.rotation.y=Math.PI/2;cafe.add(sg2);
  /* جوه: أرضية دافية وضوء وبنك وموقد */
  BX(2.6,.02,7.4,new THREE.MeshStandardMaterial({color:0x3a2c20,roughness:.92}),cx-1.35,.012,-6.6,cafe,false);
  BX(.15,2.3,7.4,new THREE.MeshStandardMaterial({color:0x2b1c12,roughness:.98}),cx-3.1,1.15,-6.6,cafe);
  for(let i=0;i<5;i++){BX(1.2,.05,.3,M.woodMid,cx-2.65+.0,1.2+i*.35,-3.5-i*0.9,cafe).rotation.y=0}
  const bank=BX(2.4,1.05,.7,M.woodDark,cx-.9,.52,-9.4,cafe);BX(2.5,.06,.8,M.marble,cx-.9,1.07,-9.4,cafe);
  BX(.5,.92,3.2,M.woodDark,cx-.55,.46,-5.6,cafe);
  BX(.62,.07,3.3,M.marble,cx-.55,.95,-5.6,cafe);
  /* موقد وإبريق */
  const stove=BX(.55,.7,.5,M.metal,cx-1.3,.35,-4.1,cafe);
  const pot=CY(.12,.16,.22,new THREE.MeshStandardMaterial({color:0xb87333,roughness:.35,metalness:.85}),cx-1.3,.81,-4.1,cafe,18);
  const kt=CY(.05,.1,.14,M.tin,cx-1.3,.99,-4.1,cafe,14);
  /* ترابيزات وكراسي بره على الحارة: مفيش تداخل، كل ترابيزة بتشيل ٢-٣ كراسي */
  const T=[[-1.55,-5.2],[-1.55,-7.4],[-1.0,-3.4],[-1.25,-9.0]];
  T.forEach((tp,i)=>{
   const tb=table(M,i%2===0);tb.position.set(tp[0],0,tp[1]);cafe.add(tb);
   const ch=i===1?3:2;
   for(let c=0;c<ch;c++){
    const a=(i*1.1)+c*(TAU/ch)*0.9+(c?0.4:0);
    const r=.63;
    const cr=chair(M,i*5+c);cr.position.set(tp[0]+Math.cos(a)*r,0,tp[1]+Math.sin(a)*r);cr.rotation.y=-a-Math.PI/2+(hash(i,c)-.5)*.3;cafe.add(cr)}
   if(i===0){const cup=glassCup(M,true);cup.position.set(tp[0]+.1,.738,tp[1]-.05);cafe.add(cup);const sp=glassCup(M,false);sp.position.set(tp[0]-.12,.738,tp[1]+.1);cafe.add(sp)}
  });
  /* طاولة نرد */
  const bg=BX(.55,.04,.38,M.woodDark,-.8,.74,-6.4,cafe);bg.visible=false;
  /* زبون قاعد على الترابيزة: cafe_man.glb بكليب sit (البديل الصناديق اتشال) */
  ANIM.cafeMan={obj:null,mixer:null,ready:false,clip:"",seat:null};
  window.__cafeMan=ANIM.cafeMan;
  {
   const seatG=new THREE.Group();seatG.position.set(-1.9,0.000,-5.2);seatG.rotation.y=Math.PI/2;
   cafe.add(seatG);ANIM.cafeMan.seat=seatG;
   glbLoad("vendor/models/cafe_man.glb",g=>{
    if(!g||!g.scene)return;
    const o=g.scene;
    /* مفيش سكيل ولا normalisation على الجروب: الأرقام جوّه الملف */
    o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false}});
    o.updateWorldMatrix(true,true);
    const clips=g.animations||[];
    const clip=clips.find(c=>/sit/i.test(c.name))||clips[0];
    if(clip){const mx=new THREE.AnimationMixer(o),ac=mx.clipAction(clip);
     ac.loop=THREE.LoopOnce;ac.clampWhenFinished=true;ac.play();mx.setTime(Math.min(4.9,clip.duration||4.9));
     ANIM.cafeMan.mixer=mx;ANIM.cafeMan.clip=clip.name;ANIM.cafeMan.dur=clip.duration}
    seatG.add(o);ANIM.cafeMan.obj=o;ANIM.cafeMan.ready=true;
   });
  }
  /* نور جوه القهوة: لمبتين بس، غرفة غامقة */
  for(let i=0;i<2;i++){const bz=-4.6-i*3.2;
   BX(.008,.5,.008,M.dark,cx-.85,2.12,bz,cafe,false);
   const bulb=new THREE.Mesh(new THREE.SphereGeometry(.07,12,10),new THREE.MeshBasicMaterial({color:0xffe6bc}));bulb.position.set(cx-.85,1.86,bz);cafe.add(bulb);
   const gl2=new THREE.Mesh(new THREE.SphereGeometry(.12,12,10),new THREE.MeshBasicMaterial({map:softDot(),color:0xffb45c,transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));gl2.position.copy(bulb.position);gl2.scale.set(1.5,1.5,1.5);cafe.add(gl2);
   const pl=new THREE.PointLight(0xffa244,1.6,3.6,2.0);pl.position.set(cx-.85,1.82,bz);cafe.add(pl);
  }
  const stoveGlow=new THREE.PointLight(0xff7a20,1.2,1.7,2.2);stoveGlow.position.set(cx-1.3,.86,-4.1);cafe.add(stoveGlow);
  const backTex=(()=>{const c=document.createElement("canvas");c.width=128;c.height=128;const g=c.getContext("2d");
   g.fillStyle="#1d120b";g.fillRect(0,0,128,128);
   for(let i=0;i<2;i++){const gr=g.createRadialGradient(64,44+i*52,2,64,44+i*52,44);gr.addColorStop(0,"rgba(120,70,32,.34)");gr.addColorStop(1,"rgba(20,12,6,0)");g.fillStyle=gr;g.fillRect(0,0,128,128)}
   return new THREE.CanvasTexture(c)})();
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.075,.26,10),new THREE.MeshBasicMaterial({color:0xffb848}));flame.position.set(cx-1.3,.79,-4.1);cafe.add(flame);ANIM.flame=flame;
  /* ===== كشك على اليمين ===== */
  const kx=AW/2-.62;
  const ks=new THREE.Group();ks.position.set(kx,.016,-1.2);S.add(ks);
  BX(1.0,1.9,1.5,M.woodBlue,0,.95,0,ks);BX(1.12,.08,1.62,M.woodDark,0,1.95,0,ks);
  BX(.82,.62,.08,new THREE.MeshStandardMaterial({color:0x1a1310,emissive:0x4a2408,emissiveIntensity:.4,roughness:.6}),-.04,1.25,.78,ks).rotation.y=0;
  BX(.9,.05,.05,M.woodDark,0,1.57,.79,ks);BX(.9,.05,.05,M.woodDark,0,.93,.79,ks);BX(.05,.64,.05,M.woodDark,-.44,1.25,.79,ks);BX(.05,.64,.05,M.woodDark,.44,1.25,.79,ks);
  const kshelf=BX(.9,.05,.34,M.woodMid,0,.95,.92,ks);
  /* بضاعة مكوّمة ورا الشباك */
  for(let i=0;i<4;i++){BX(.13,.2,.09,M.cloth[i%5],-.34+i*.16,1.06,.9,ks);BX(.12,.16,.08,M.cloth[(i+2)%5],-.33+i*.16,1.24,.9,ks)}
  /* ستاند مقرمشات معلق */
  for(let i=0;i<9;i++)BX(.11,.13,.02,M.cloth[(i*3)%5],.3,1.62-i*.13,.9,ks,false);
  BX(.12,.02,.02,M.metal,.3,1.72,.9,ks,false);
  /* تلاجة صغيرة */
  BX(.42,.72,.38,new THREE.MeshStandardMaterial({color:0xd6d2c6,roughness:.5}),.28,.36,-.55,ks);
  BX(.3,.5,.02,new THREE.MeshStandardMaterial({color:0x2a3238,emissive:0x6a4a18,emissiveIntensity:.35,roughness:.3}),.28,.5,-.36,ks,false);
  /* كرسي ورا الكشك */
  const kst=BX(.34,.05,.34,M.woodMid,-.55,.46,-.35,ks);for(const c of[[-.14,-.14],[.14,-.14],[-.14,.14],[.14,.14]])BX(.035,.46,.035,M.woodDark,-.55+c[0],.23,-.35+c[1],ks);
  /* لوحة أسعار */
  const ptxt=(()=>{const c=document.createElement("canvas");c.width=128;c.height=96;const g=c.getContext("2d");
   g.fillStyle="#e8e2d2";g.fillRect(0,0,128,96);g.fillStyle="#3a3028";g.font="bold 15px sans-serif";g.textAlign="center";
   g.fillText("أسعار",64,20);g.font="12px sans-serif";
   for(let i=0;i<4;i++){g.fillRect(14,30+i*16,52,4);g.fillRect(84,30+i*16,22,4)}
   return new THREE.CanvasTexture(c)})();
  const pb=new THREE.Mesh(new THREE.PlaneGeometry(.3,.24),new THREE.MeshStandardMaterial({map:ptxt,roughness:.9}));
  pb.position.set(-.02,1.62,.86);ks.add(pb);
  const ksign=BX(.9,.26,.04,M.woodDark,0,1.7,.78,ks);
  /* وسخ بيغمق ناحية الأرض ورطوبة */
  const grimeTex=(()=>{const c=document.createElement("canvas");c.width=32;c.height=128;const g=c.getContext("2d");const gr=g.createLinearGradient(0,128,0,0);gr.addColorStop(0,"rgba(20,12,6,.75)");gr.addColorStop(.45,"rgba(30,20,10,.28)");gr.addColorStop(1,"rgba(30,20,10,0)");g.fillStyle=gr;g.fillRect(0,0,32,128);
   for(let i=0;i<60;i++){g.fillStyle="rgba(15,10,5,"+(.05+.1*hash(i,91)).toFixed(2)+")";g.fillRect(hash(i,92)*32,hash(i,93)*128,1+hash(i,94)*4,6+hash(i,95)*30)}return new THREE.CanvasTexture(c)})();
  const grimeMat=new THREE.MeshBasicMaterial({map:grimeTex,transparent:true,depthWrite:false});
  for(const sd of sides){const gm=new THREE.Mesh(new THREE.PlaneGeometry(ZN-ZF,2.6),grimeMat);gm.rotation.y=sd.dir>0?Math.PI/2:-Math.PI/2;gm.position.set(sd.x+sd.dir*.006,1.3,(ZN+ZF)/2);S.add(gm)}
  /* تظليل التقاء الحيطة بالأرض */
  const aoTex=(()=>{const c=document.createElement("canvas");c.width=64;c.height=8;const g=c.getContext("2d");const gr=g.createLinearGradient(0,0,64,0);gr.addColorStop(0,"rgba(10,6,3,.7)");gr.addColorStop(1,"rgba(10,6,3,0)");g.fillStyle=gr;g.fillRect(0,0,64,8);return new THREE.CanvasTexture(c)})();
  for(const sd of sides){const ao=new THREE.Mesh(new THREE.PlaneGeometry(.8,ZN-ZF),new THREE.MeshBasicMaterial({map:aoTex,transparent:true,depthWrite:false}));ao.rotation.x=-Math.PI/2;ao.rotation.z=sd.dir>0?0:Math.PI;ao.position.set(sd.x+sd.dir*.4,.014,(ZN+ZF)/2);S.add(ao)}
  const blobTex=softDot();
  const blob=(x,z,r,a)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({map:blobTex,color:0x000000,transparent:true,opacity:a,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.016,z);S.add(m)};
  T.forEach(tp=>{blob(tp[0],tp[1],.7,.5);for(let k=0;k<3;k++)blob(tp[0]+Math.cos(k*2.1)*.62,tp[1]+Math.sin(k*2.1)*.62,.33,.45)});
  blob(kx,-1.2,1.2,.5);
  /* ===== حيطة الشمال: حياة حقيقية بمقاسات حقيقية ===== */
  {
   const sdL=sides.find(q=>q.dir>0), wx=sdL.x+sdL.dir*.32;
   const mtl=(c,r,m)=>new THREE.MeshStandardMaterial({color:c,roughness:r==null?.8:r,metalness:m||0});
   const dz=0.6,dw=1.05,dh=2.1;
   BX(.16,dh+.3,dw+.3,mtl(0x9a9184,.92),wx-.06,dh/2+.1,dz,S);
   BX(.1,dh,dw+.06,mtl(0x1e1a16,.95),wx+.02,dh/2,dz,S,false);
   BX(.07,dh,dw,mtl(0x2f4a42,.62,.25),wx+.05,dh/2,dz,S);
   /* كوابل بارزة على الباب */
   for(let i=0;i<2;i++)for(let k=0;k<2;k++)
    BX(.02,.5,dw-.3,mtl(0x2a453e,.6,.2),wx+.09,.52+i*.9,dz,S,false);
   for(const py of[.32,.62,1.42,1.72])BX(.03,.03,dw-.3,mtl(0x24403a,.55,.2),wx+.1,py,dz,S,false);
   /* مقبض بلمعة */
   BX(.1,.05,.05,mtl(0x2a2622,.5,.7),wx+.1,1.02,dz+dw/2-.16,S);
   const hd2=CY(.028,.028,.11,new THREE.MeshStandardMaterial({color:0xb8a888,roughness:.35,metalness:.75}),wx+.14,1.02,dz+dw/2-.22,S,10);hd2.rotation.z=Math.PI/2;
   /* عتبة ووسخ تحت الباب */
   BX(.5,.09,dw+.5,mtl(0xa9a091,.9),wx-.12,.045,dz,S);
   const dgr=(()=>{const c=document.createElement("canvas");c.width=64;c.height=64;const g=c.getContext("2d");
    const gr=g.createLinearGradient(0,64,0,0);gr.addColorStop(0,"rgba(18,12,6,.75)");gr.addColorStop(1,"rgba(18,12,6,0)");
    g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
   const dgm=new THREE.Mesh(new THREE.PlaneGeometry(dw,.4),new THREE.MeshBasicMaterial({map:dgr,transparent:true,depthWrite:false}));
   dgm.position.set(wx+.086,.2,dz);dgm.rotation.y=Math.PI/2;S.add(dgm);
   const stx=(()=>{const c=document.createElement("canvas");c.width=256;c.height=80;const g=c.getContext("2d");
    g.fillStyle="#6b4a2e";g.fillRect(0,0,256,80);
    g.strokeStyle="rgba(30,18,8,.5)";g.lineWidth=3;g.strokeRect(6,6,244,68);
    g.fillStyle="#e8dcc0";g.font="bold 40px sans-serif";g.textAlign="center";g.textBaseline="middle";
    g.fillText("بقالة",128,44);
    return new THREE.CanvasTexture(c)})();
   BX(.07,.44,1.4,mtl(0x6b4a2e,.85),wx+.03,2.55,dz,S);
   const sf=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.4),new THREE.MeshStandardMaterial({map:stx,roughness:.85}));
   sf.position.set(wx+.075,2.55,dz);sf.rotation.y=Math.PI/2;S.add(sf);
   BX(.22,.34,.28,mtl(0x8c8578,.7,.3),wx+.11,1.85,-1.35,S);
   BX(.02,.26,.2,mtl(0x2b2723,.5,.2),wx+.22,1.85,-1.35,S,false);
   const dial=(()=>{const c=document.createElement("canvas");c.width=96;c.height=96;const g=c.getContext("2d");
    g.fillStyle="#efe9d8";g.fillRect(0,0,96,96);g.strokeStyle="rgba(40,34,26,.7)";g.lineWidth=2;
    for(let i=0;i<12;i++){const a=i/12*TAU;g.beginPath();g.moveTo(48+Math.cos(a)*30,48+Math.sin(a)*30);g.lineTo(48+Math.cos(a)*40,48+Math.sin(a)*40);g.stroke()}
    g.strokeStyle="#8c2f24";g.lineWidth=3;g.beginPath();g.moveTo(48,48);g.lineTo(48+Math.cos(1.1)*34,48+Math.sin(1.1)*34);g.stroke();
    g.fillStyle="rgba(30,26,20,.55)";for(let i=0;i<3;i++)g.fillRect(18,72+i*7,60,3);
    return new THREE.CanvasTexture(c)})();
   const dpm=new THREE.Mesh(new THREE.PlaneGeometry(.17,.17),new THREE.MeshStandardMaterial({map:dial,roughness:.6}));
   dpm.position.set(wx+.232,1.87,-1.35);dpm.rotation.y=Math.PI/2;S.add(dpm);
   BX(.03,.06,.05,mtl(0x6a6458,.6,.4),wx+.235,1.72,-1.24,S,false);
   BX(.03,.03,.03,mtl(0x2a2622,.5,.6),wx+.24,1.72,-1.24,S,false);
   BX(.03,.34,.03,mtl(0x6a6458,.6,.3),wx+.24,1.85,-1.49,S,false);
   /* فوق ٢.٥م: شباك بقفلقة + مواسير + كابل ملفوف + لمبة حديد */
   {const wu2=windowUnit(M,{w:.9,h:1.35,frame:M.woodGreen,open:.85,lit:false});
    wu2.position.set(wx+.02,3.62,2.05);wu2.rotation.y=Math.PI/2;S.add(wu2);
    BX(.26,.06,1.16,mtl(0x9a9083,.92),wx+.1,4.3,2.05,S);
    BX(.3,.08,1.24,mtl(0x9d9486,.9),wx+.1,2.9,2.05,S);
    for(let k=0;k<6;k++)BX(.05,.62,.1,mtl(0x6d5b42,.85),wx+.16,3.62,1.56+k*.19,S);}
   {const wu3=windowUnit(M,{w:.8,h:1.2,frame:M.woodBlue,open:.35,lit:false});
    wu3.position.set(wx+.02,3.5,-4.15);wu3.rotation.y=Math.PI/2;S.add(wu3);
    BX(.3,.09,1.1,mtl(0xa89e90,.9),wx+.1,4.15,-4.15,S);}
   /* شباك تالت في وسط الكادر + كسرة حجرية + فتحة تهوية */
   {const wu4=windowUnit(M,{w:.85,h:1.28,frame:M.woodGreen,open:.55,lit:false});
    wu4.position.set(wx+.02,3.42,.35);wu4.rotation.y=Math.PI/2;S.add(wu4);
    BX(.22,.06,1.1,mtl(0x9a9083,.92),wx+.08,4.12,.35,S);
    BX(.2,.05,1.12,mtl(0xa2988a,.92),wx+.07,2.74,.35,S);}
   BX(.06,.05,ZN-ZF,mtl(0xa2988a,.94),wx+.05,2.58,(ZN+ZF)/2,S,false);
   {BX(.1,.22,.3,mtl(0x6d675c,.8),wx+.06,2.92,-1.95,S);
    for(let k=0;k<4;k++)BX(.02,.04,.26,mtl(0x8b857a,.7),wx+.11,2.86+k*.05,-1.95,S,false);}
   /* ماسورة مية نازلة من السطح لكابل ملتوي */
   BX(.06,6.4,.06,mtl(0x8d8578,.72,.25),wx+.05,3.6,1.05,S);
   for(const py of[2.6,4.2,5.4])BX(.1,.05,.14,mtl(0x6a6458,.7,.3),wx+.06,py,1.05,S,false);
   /* كابل ملفوف معلّق */
   {const cg=new THREE.Group();cg.position.set(wx+.09,3.05,-.75);
    for(let k=0;k<4;k++){const t=new THREE.Mesh(new THREE.TorusGeometry(.19+k*.02,.011,6,18),mtl(0x2b2723,.75));t.rotation.set(0,Math.PI/2,.1*k);cg.add(t)}
    cg.position.y=3.06;S.add(cg);}
   /* لمبة حديد على كسرة */
   {BX(.3,.05,.05,mtl(0x3a3630,.6,.5),wx+.15,4.0,-2.9,S);
    BX(.03,.34,.03,mtl(0x3a3630,.6,.5),wx+.3,3.86,-2.9,S,false);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(.17,.14,12,1,true),new THREE.MeshStandardMaterial({color:0x4a5a4e,roughness:.7,metalness:.3,side:THREE.DoubleSide}));
    shade.position.set(wx+.3,3.68,-2.9);S.add(shade);
    const blb=new THREE.Mesh(new THREE.SphereGeometry(.045,10,8),new THREE.MeshBasicMaterial({color:0xffe9c4}));blb.position.set(wx+.3,3.63,-2.9);S.add(blb);}
   BX(.03,1.5,.03,mtl(0x3a3630,.7),wx+.03,1.0,-1.35,S,false);
   BX(.03,.12,.03,mtl(0x3a3630,.7),wx+.03,1.72,-1.35,S,false);
   const acz=-2.45,acy=3.62;
   BX(.28,.42,.72,mtl(0xd8d3c8,.55,.1),wx+.14,acy,acz,S);
   BX(.05,.36,.68,mtl(0xbfb9ad,.6,.1),wx+.29,acy,acz,S,false);
   for(let i=0;i<6;i++)BX(.02,.3,.02,mtl(0xc8c2b6,.6),wx+.31,acy,acz-.28+i*.11,S,false);
   for(const bz2 of[acz-.26,acz+.26]){const br=BX(.3,.04,.04,mtl(0x6f6a60,.6,.5),wx+.13,acy-.24,bz2,S);br.rotation.z=.45}
   BX(.03,acy-.1,.03,mtl(0x9a9488,.7),wx+.06,acy/2-.05,acz+.34,S,false);
   BX(.03,acy-.1,.03,mtl(0x9a9488,.7),wx+.06,acy/2-.05,acz-.34,S,false);
   const damp=(()=>{const c=document.createElement("canvas");c.width=32;c.height=128;const g=c.getContext("2d");
    const gr=g.createLinearGradient(0,0,0,128);gr.addColorStop(0,"rgba(46,40,32,.45)");gr.addColorStop(1,"rgba(46,40,32,0)");
    g.fillStyle=gr;g.fillRect(8,0,16,128);return new THREE.CanvasTexture(c)})();
   const dp=new THREE.Mesh(new THREE.PlaneGeometry(.3,1.5),new THREE.MeshBasicMaterial({map:damp,transparent:true,depthWrite:false}));
   dp.position.set(wx+.012,2.15,-1.9);dp.rotation.y=Math.PI/2;S.add(dp);
   for(const pr of[[1.45,.045],[1.62,.028]]){
    CY(pr[1],pr[1],7.4,mtl(0x8b8578,.62,.3),wx+.09,3.8,pr[0],S,10);
    for(let i=0;i<9;i++)BX(.13,.05,.13,mtl(0x6f6a60,.7,.3),wx+.09,.6+i*.8,pr[0],S,false);
   }
   /* بوسترات مطبوعة: هيدر ملوّن، عنوان عربي، سطور، صورة، واحد مقطوع وتاني متبري */
   const posterTex=(kind)=>{const c=document.createElement("canvas");c.width=256;c.height=360;const g=c.getContext("2d");
    g.fillStyle="#e9e1cc";g.fillRect(0,0,256,360);
    const head=["#8c2f24","#1f4f6b","#3f5f33"][kind%3];
    g.fillStyle=head;g.fillRect(0,0,256,74);
    g.fillStyle="#f4efe2";g.font="bold 34px serif";g.textAlign="center";g.textBaseline="middle";
    g.fillText(["فرصة عمل","دروس خصوصية","صيانة أجهزة"][kind%3],128,38);
    /* صورة/شكل */
    g.fillStyle="#b9ab90";g.fillRect(16,86,224,104);
    g.fillStyle="#8a7c62";g.beginPath();g.arc(70,140,26,0,TAU);g.fill();
    g.fillStyle="#6e6248";g.fillRect(110,110,110,80);
    g.fillStyle="rgba(255,255,255,.25)";g.fillRect(110,110,110,10);
    /* سطور نص */
    g.fillStyle="rgba(44,38,30,.8)";
    for(let i=0;i<7;i++){const w=200-(i%3)*34;g.fillRect(24,208+i*19,w,7)}
    g.fillStyle=head;g.fillRect(24,344,120,10);
    /* قصبة/تمزّق */
    if(kind===1){g.save();g.globalCompositeOperation="destination-out";g.beginPath();g.moveTo(256,120);
     for(let k=0;k<9;k++)g.lineTo(256-18-hash(k,7)*26,120+k*13);g.lineTo(256,240);g.closePath();g.fill();g.restore()}
    if(kind===2){/* طرف متبري */
     g.save();g.globalCompositeOperation="destination-out";g.beginPath();g.moveTo(0,360);g.lineTo(52,360);g.lineTo(30,332);g.lineTo(44,318);g.lineTo(0,300);g.closePath();g.fill();g.restore()}
    return new THREE.CanvasTexture(c)};
   const posterSpots=[[-.72,1.52,.52,.72,0,0],[-1.95,1.6,.44,.62,1,-.06],[-1.86,1.44,.34,.48,2,.05]];
   for(const pp of posterSpots){
    const tex=posterTex(pp[4]);
    const pm=new THREE.Mesh(new THREE.PlaneGeometry(pp[2],pp[3]),new THREE.MeshStandardMaterial({map:tex,roughness:.95,transparent:true,alphaTest:.4}));
    pm.position.set(wx+.022+pp[4]*.004,pp[1],pp[0]);pm.rotation.y=Math.PI/2;pm.rotation.z=pp[5];pm.castShadow=false;S.add(pm);
   }
   /* بوستر متبري الطرف: زاوية ملفوفة */
   {const curl=new THREE.Mesh(new THREE.PlaneGeometry(.14,.1),new THREE.MeshStandardMaterial({color:0xf2ecdc,roughness:.9,side:THREE.DoubleSide}));
    curl.position.set(wx+.035,1.2,-.52);curl.rotation.set(0,Math.PI/2,.7);S.add(curl)}
   BX(.06,.16,.06,mtl(0x3a3630,.6,.5),wx+.03,3.35,-.2,S);
   CY(.16,.07,.14,mtl(0x8a8478,.5,.4),wx+.2,3.22,-.2,S,14);
   BX(.1,.02,.1,new THREE.MeshBasicMaterial({color:0xffe2b0}),wx+.2,3.15,-.2,S,false);
  }
  /* آخر مدماكين مبلولين عند الأرض */
  const wetMat=new THREE.MeshStandardMaterial({color:0x3c322a,roughness:.3,metalness:.18});
  for(const sd of sides){const segs=sd.dir>0?[[ZN,-2.2],[-11.2,ZF]]:[[ZN,ZF]];
   for(const zz of segs){BX(.02,.24,Math.abs(zz[0]-zz[1]),wetMat,sd.x+sd.dir*.32,.12,(zz[0]+zz[1])/2,S,false)}}
  /* حيطة اليمين: كابلات ولافتة ووسخ عند الأرض */
  {
   const sdR2=sides.find(q=>q.dir<0), wx4=sdR2.x+sdR2.dir*.34;
   const cab2=new THREE.MeshStandardMaterial({color:0x1c1a18,roughness:.85});
   for(const cb of[[3.2,-2,-16,.08],[4.2,0,-12,.06],[2.9,-18,-30,.1]]){
    const cy3=cb[0],cz3a=cb[1],cz3b=cb[2],sg3=cb[3];
    const pts=[];for(let i=0;i<=14;i++){const k=i/14;pts.push(new THREE.Vector3(wx4,cy3-Math.sin(k*Math.PI)*sg3,cz3a+(cz3b-cz3a)*k))}
    const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.013,5),cab2);m.castShadow=true;S.add(m);
    for(let i=1;i<6;i++){const k=i/6;BX(.05,.02,.02,new THREE.MeshStandardMaterial({color:0x8a8478,roughness:.6}),wx4+.02,cy3-Math.sin(k*Math.PI)*sg3-.02,cz3a+(cz3b-cz3a)*k,S,false)}
   }
   const sgn=(()=>{const c=document.createElement("canvas");c.width=192;c.height=64;const g=c.getContext("2d");
    g.fillStyle="#2f4a3a";g.fillRect(0,0,192,64);g.strokeStyle="rgba(230,220,190,.6)";g.lineWidth=3;g.strokeRect(5,5,182,54);
    g.fillStyle="#e8e2d2";g.font="bold 30px serif";g.textAlign="center";g.textBaseline="middle";g.fillText("نجار",96,34);
    return new THREE.CanvasTexture(c)})();
   const sm2=new THREE.Mesh(new THREE.PlaneGeometry(.9,.3),new THREE.MeshStandardMaterial({map:sgn,roughness:.9}));
   sm2.position.set(wx4-.02,2.5,-14.5);sm2.rotation.y=-Math.PI/2;S.add(sm2);
  }
  /* كابلات مدبّسة على الحيطة + طبق دش بكابله */
  {
   const sdL=sides.find(q=>q.dir>0), wx2=sdL.x+sdL.dir*.34;
   const cabMat=new THREE.MeshStandardMaterial({color:0x1c1a18,roughness:.85});
   for(const [cy2,cz1,cz2,sag2] of[[3.05,6,-14,.06],[3.9,4,-18,.10],[4.55,2,-9,.05]]){
    const pts=[];for(let i=0;i<=16;i++){const k=i/16;pts.push(new THREE.Vector3(wx2,cy2-Math.sin(k*Math.PI)*sag2,cz1+(cz2-cz1)*k))}
    const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,.014,5),cabMat);m.castShadow=true;S.add(m);
    for(let i=1;i<7;i++){const k=i/7;BX(.05,.02,.02,new THREE.MeshStandardMaterial({color:0x8a8478,roughness:.6}),wx2-.02,cy2-Math.sin(k*Math.PI)*sag2-.02,cz1+(cz2-cz1)*k,S,false)}
   }
   /* طبق دش على الحيطة اليمين */
   const sdR=sides.find(q=>q.dir<0), wx3=sdR.x+sdR.dir*.36;
   const dish=new THREE.Mesh(new THREE.SphereGeometry(.42,18,12,0,TAU,0,1.15),new THREE.MeshStandardMaterial({color:0xbdb6a8,roughness:.7,metalness:.15,side:THREE.DoubleSide}));
   dish.position.set(wx3-.12,2.75,-6.2);dish.rotation.set(-.5,0,-.9);dish.castShadow=true;S.add(dish);
   BX(.06,.06,.5,new THREE.MeshStandardMaterial({color:0x6a6458,roughness:.6}),wx3-.02,2.75,-6.2,S,false);
   const drop=[];for(let i=0;i<=10;i++){const k=i/10;drop.push(new THREE.Vector3(wx3-.02,2.6-k*2.1,-6.2-Math.sin(k*Math.PI)*.05))}
   const dm2=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(drop),10,.012,5),cabMat);S.add(dm2);
  }
  /* كابلات وأسلاك */
  const cable=(a,b,sag)=>{const pts=[];for(let i=0;i<=20;i++){const k=i/20;pts.push(new THREE.Vector3(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k-Math.sin(k*Math.PI)*sag,a[2]+(b[2]-a[2])*k))}
   const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,.012,5),M.dark);m.castShadow=true;S.add(m)};
  cable([-AW/2,9.4,6],[AW/2,9.0,5],.5);cable([-AW/2,8.8,-3],[AW/2,9.3,-2],.4);cable([-AW/2,10,-12],[AW/2,9.6,-13],.6);cable([-AW/2,7.6,-20],[AW/2,8,-21],.5);cable([-AW/2,9.5,-25],[AW/2,9.1,-24],.5);
  for(const sd of sides){if(sd.dir>0){cable([sd.x+sd.dir*.02,3.1,ZN],[sd.x+sd.dir*.02,3.0,-1.9],.0);cable([sd.x+sd.dir*.02,3.05,-11.4],[sd.x+sd.dir*.02,3.0,ZF],.0)}else cable([sd.x+sd.dir*.02,3.1,ZN],[sd.x+sd.dir*.02,3.0,ZF],.0);cable([sd.x+sd.dir*.02,6.2,ZN],[sd.x+sd.dir*.02,6.4,ZF],.05)}
  /* برج حمام على كوابيل في الحيطة: مش طاير في الهوا */
  {
   const pc=new THREE.Group();const py=8.55,pz=-3.6,px=AW/2-.62;
   BX(.95,.85,.75,M.woodMid,px,py,pz,pc);
   BX(1.02,.07,.82,M.woodDark,px,py+.45,pz,pc);
   BX(.95,.05,.8,M.woodDark,px,py-.44,pz,pc);
   for(let i=0;i<6;i++)BX(.9,.05,.02,M.woodDark,px,py-.34+i*.15,pz-.39,pc);
   BX(.55,.5,.02,M.dark,px,py+.02,pz-.385,pc);
   for(const bz of[-.28,.28]){const br=BX(.06,.06,.6,M.metal,px,py-.55,pz+bz,pc);br.rotation.x=.6}
   for(let i=0;i<3;i++){const pg=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),new THREE.MeshStandardMaterial({color:i%2?0x8a8a92:0xb0a89c,roughness:.9}));pg.scale.set(1,.85,1.25);pg.position.set(px-.12+i*.13,py-.4,pz-.42);pg.castShadow=true;pc.add(pg);
    const hd=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshStandardMaterial({color:0x6a6a72,roughness:.9}));hd.position.set(px-.12+i*.13,py-.34,pz-.5);pc.add(hd)}
   S.add(pc);
  }
  /* آخر الحارة: شارع حقيقي فيه حركة */
  /* الشارع اللي الحارة بتفتح عليه: واجهة قدامها بعمق + عربية + واحد بيعدي */
  const farZ=-33.5;
  {
   const fc=document.createElement("canvas");fc.width=768;fc.height=384;const fg=fc.getContext("2d");
   const sky2=fg.createLinearGradient(0,0,0,384);sky2.addColorStop(0,"#cfd8dc");sky2.addColorStop(.55,"#e6d3ae");sky2.addColorStop(1,"#d8bd93");
   fg.fillStyle=sky2;fg.fillRect(0,0,768,384);
   const wallG=fg.createLinearGradient(0,120,0,340);wallG.addColorStop(0,"#d6bd97");wallG.addColorStop(1,"#a8885f");
   fg.fillStyle=wallG;fg.fillRect(0,120,768,220);
   fg.fillStyle="rgba(70,54,36,.22)";fg.fillRect(0,120,768,7);fg.fillRect(0,214,768,6);
   for(let r=0;r<2;r++)for(let i=0;i<7;i++){
    const wx2=40+i*104,wy2=136+r*92;
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2,wy2,52,62);
    fg.fillStyle="#6b5236";fg.fillRect(wx2+3,wy2+3,46,56);
    fg.fillStyle="rgba(255,214,150,"+(hash(i,r+9)>.55?".55":".18")+")";fg.fillRect(wx2+6,wy2+6,40,50);
    fg.fillStyle=hash(i,r+3)>.5?"#3f5f4a":"#2f4f6b";
    fg.fillRect(wx2-11,wy2+2,12,58);fg.fillRect(wx2+51,wy2+2,12,58);
    fg.fillStyle="rgba(0,0,0,.25)";for(let k=0;k<7;k++){fg.fillRect(wx2-10,wy2+6+k*8,10,2);fg.fillRect(wx2+52,wy2+6+k*8,10,2)}
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2+25,wy2+3,2,56);fg.fillRect(wx2+5,wy2+30,42,2);
    fg.fillStyle="#3a2c1e";fg.fillRect(wx2-6,wy2+62,64,4);
    fg.fillStyle="rgba(40,30,20,.6)";for(let k=0;k<6;k++)fg.fillRect(wx2-4+k*12,wy2+54,2,10);
   }
   fg.fillStyle="#2a2018";fg.fillRect(60,252,150,88);
   fg.fillStyle="rgba(255,196,120,.55)";fg.fillRect(66,258,138,76);
   fg.fillStyle="#8c3a2e";fg.fillRect(54,246,162,10);
   fg.fillStyle="#3a2a1c";fg.fillRect(420,252,64,88);fg.fillStyle="#5c452c";fg.fillRect(426,258,52,76);
   fg.fillStyle="#2a2018";fg.fillRect(430,268,44,10);fg.fillRect(430,286,44,10);
   fg.fillStyle="#2f4f6b";fg.fillRect(300,240,104,26);
   fg.fillStyle="#e8e2d2";fg.font="bold 16px sans-serif";fg.textAlign="center";fg.fillText("ورشة",352,259);
   fg.fillStyle="#8a7a62";fg.fillRect(0,340,768,44);
   const farTex=new THREE.CanvasTexture(fc);farTex.encoding=THREE.sRGBEncoding;
   const facade=new THREE.Mesh(new THREE.PlaneGeometry(26,13),new THREE.MeshBasicMaterial({map:farTex,color:0x8e97a0,fog:true}));
   facade.position.set(0,5.6,farZ);if(!p.noStreet)S.add(facade);
   const crossG=new THREE.Mesh(new THREE.PlaneGeometry(30,7),M.ground);crossG.rotation.x=-Math.PI/2;crossG.position.set(0,.002,farZ+4.2);
   if(!p.noStreet)S.add(crossG);
   const carM=new THREE.MeshStandardMaterial({color:0x3f4a55,roughness:.5,metalness:.35});
   const car=new THREE.Group();car.position.set(-3.2,.02,farZ+3.4);car.rotation.y=.12;
   BX(1.7,.6,3.6,carM,0,.62,0,car);BX(1.55,.5,1.7,carM,0,1.15,-.15,car,false);
   for(const w of[[-.85,-1.15],[.85,-1.15],[-.85,1.15],[.85,1.15]]){const wh=CY(.29,.29,.19,new THREE.MeshStandardMaterial({color:0x141414,roughness:.9}),w[0],.29,w[1],car,12);wh.rotation.z=Math.PI/2}
   if(!p.noStreet)S.add(car);
   const walker=new THREE.Group();walker.position.set(2.6,.02,farZ+2.4);
   const wm2=new THREE.MeshStandardMaterial({color:0x2e2a26,roughness:.95});
   CY(.05,.045,.42,wm2,0,.5,0,walker,8);CY(.05,.045,.42,wm2,0,.1,0,walker,8);
   const wt=CY(.14,.12,.5,wm2,0,.95,0,walker,10);wt.scale.z=.7;
   const wh2=new THREE.Mesh(new THREE.SphereGeometry(.09,12,10),new THREE.MeshStandardMaterial({color:0x6a4a34,roughness:.8}));wh2.position.set(0,1.3,0);walker.add(wh2);
   ANIM.walker=walker;if(!p.noStreet)S.add(walker);
   const hazeM=new THREE.MeshBasicMaterial({color:0xb9bcb8,transparent:true,opacity:.5,depthWrite:false,fog:false});
   const haze=new THREE.Mesh(new THREE.PlaneGeometry(15,10),hazeM);haze.position.set(0,4.4,farZ+7.6);
   const haze2=new THREE.Mesh(new THREE.PlaneGeometry(12,8),new THREE.MeshBasicMaterial({color:0xc4c6c0,transparent:true,opacity:.34,depthWrite:false,fog:false}));haze2.position.set(0,3.6,farZ+12.5);
   if(!p.noStreet)S.add(haze);
  }
  /* بقع ندية غامقة (في الضل) + زبالة صغيرة */
  const dampMat=new THREE.MeshStandardMaterial({color:0x0d0b09,roughness:.6,metalness:0,transparent:true,opacity:.38});
  [[-1.35,-4.2,.55,.3],[-1.5,-10.4,.5,.28],[-1.15,-16.5,.6,.32],[-1.45,-1.6,.4,.24]].forEach(q=>{
   const shp=new THREE.Shape();const N2=13;
   for(let k=0;k<N2;k++){const a2=k/N2*TAU,rr=.62+.38*hash(k,701);const px=Math.cos(a2)*rr,py=Math.sin(a2)*rr;
    if(k===0)shp.moveTo(px,py);else shp.lineTo(px,py)}
   const gg2=new THREE.ShapeGeometry(shp);
   const m=new THREE.Mesh(gg2,dampMat);m.rotation.x=-Math.PI/2;m.scale.set(q[2],q[3],1);
   m.position.set(q[0],.032,q[1]);S.add(m)});
  const paperMat=new THREE.MeshStandardMaterial({color:0x9a917c,roughness:.98,side:THREE.DoubleSide});
  for(let i=0;i<5;i++){const lx=-1.55+hash(i,301)*2.4,lz=1.0-hash(i,302)*13;
   const pc=new THREE.Mesh(new THREE.PlaneGeometry(.07+hash(i,303)*.06,.09+hash(i,304)*.06),paperMat);
   pc.rotation.x=-Math.PI/2;pc.rotation.z=hash(i,305)*TAU;pc.position.set(lx,.035,lz);pc.castShadow=true;S.add(pc)}
  const buttMat=new THREE.MeshStandardMaterial({color:0xbfae90,roughness:1});
  for(let i=0;i<9;i++){const b=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.035,6),buttMat);
   b.rotation.z=Math.PI/2;b.rotation.y=hash(i,311)*TAU;b.position.set(-1.6+hash(i,312)*2.9,.04,.8-hash(i,313)*12);S.add(b)}
  /* لمعة ندية في الضل بس */
  const wetMat2=new THREE.MeshStandardMaterial({color:0x191613,roughness:.10,metalness:.10,transparent:true,opacity:.9});
  for(const wq of[[-1.45,-4.6,.5,.28],[-1.5,-8.2,.42,.24],[-1.35,-12.6,.55,.3],[-1.55,-16.2,.4,.22]]){
   const shp2=new THREE.Shape();const N3=11;
   for(let k=0;k<N3;k++){const a3=k/N3*TAU,rr=.6+.4*hash(k,811);const px=Math.cos(a3)*rr,py=Math.sin(a3)*rr;
    if(k===0)shp2.moveTo(px,py);else shp2.lineTo(px,py)}
   const m2=new THREE.Mesh(new THREE.ShapeGeometry(shp2),wetMat2);m2.rotation.x=-Math.PI/2;
   m2.scale.set(wq[2],wq[3],1);m2.position.set(wq[0],.034,wq[1]);S.add(m2);
  }
  /* ===== شمس واطية + سما + إضاءة ===== */
  const hemi=new THREE.HemisphereLight(0x9fb6cc,0x4a3626,.62);S.add(hemi);
  const sun=new THREE.DirectionalLight(0xffab52,4.7);
  sun.position.set(-3,9,-32);sun.target.position.set(0,0,-4);S.add(sun);S.add(sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  const sc=sun.shadow.camera;sc.left=-14;sc.right=14;sc.top=14;sc.bottom=-14;sc.near=1;sc.far=70;sun.shadow.bias=-.0009;sun.shadow.normalBias=.14;
  ANIM.sun=sun;if(p.noShadow)sun.castShadow=false;
  /* شعاع نور: مسطحات إضافية خفيفة */
  const shaft=new THREE.Group();
  {
   const sm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false,
    uniforms:{uT:{value:0}},
    vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"varying vec2 vUv;uniform float uT;void main(){float e=smoothstep(0.,.16,vUv.x)*smoothstep(1.,.84,vUv.x);float v=smoothstep(0.,.08,vUv.y)*smoothstep(1.,.70,vUv.y);float n=.74+.26*sin(vUv.y*19.+uT*1.6+vUv.x*27.)*sin(vUv.x*15.-uT*.8+vUv.y*6.);gl_FragColor=vec4(1.,.82,.55,e*v*n*.115);}"});
   const cone=new THREE.Mesh(new THREE.CylinderGeometry(.22,2.3,9.6,28,1,true),sm);
   cone.position.set(-.3,4.5,-13);cone.rotation.x=-.26;cone.rotation.z=.04;shaft.add(cone);
   ANIM.shaftMat=sm;
  }
  if(!p.noShaft)S.add(shaft);ANIM.shaft=shaft;
  /* غبار في الشمس */
  const dg=new THREE.BufferGeometry(),N=300,pp=new Float32Array(N*3);
  for(let i=0;i<N;i++){const yy=.4+hash(i,2)*5.2;pp[i*3]=(hash(i,1)-.5)*(1.5+yy*.22)-.3;pp[i*3+1]=yy;pp[i*3+2]=-7.5-hash(i,3)*15}
  dg.setAttribute("position",new THREE.BufferAttribute(pp,3));
  const dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xffe6b0,size:.017,transparent:true,opacity:.26,depthWrite:false,fog:false}));
  dust.userData.base=pp.slice();S.add(dust);ANIM.dust=dust;
  /* سقف بعيد: قبة سما وشمس */
  const sk=new THREE.Mesh(new THREE.SphereGeometry(90,16,12),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
   vertexShader:"varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
   fragmentShader:"varying vec3 v;void main(){float h=clamp(v.y*1.6+.12,0.,1.);vec3 lo=vec3(1.,.74,.42),hi=vec3(.36,.52,.78);vec3 c=mix(lo,hi,pow(h,.7));c=mix(vec3(.70,.66,.60),c,clamp(v.y*5.,0.,1.));float s=smoothstep(.985,.998,dot(v,normalize(vec3(-.07,.2,-1.))));c+=s*vec3(1.,.82,.6)*.30;gl_FragColor=vec4(c,1.);}"}));
  S.add(sk);
  /* ===== شخصيات: الواد (من ورا) والتوك توك ===== */
  ANIM.boy=boy(M);S.add(ANIM.boy);
  /* ===== المشّاء الحقيقي: adult_cast.glb. السكيل جوه الأرماتشر ٠.٠١، فمفيش سكيل على الجروب ===== */
  ANIM.glb={obj:null,mixer:null,ready:false,hipY:null,minY:null,maxY:null,clip:""};
  window.__alleyGlb=ANIM.glb;
  const WALKER_URL="";/* فاضي لحد ما الملف المعاد بناؤه يوصل */
  const wireWalker=(g)=>{
   if(!g||!g.scene)return;
   const o=g.scene;o.scale.set(1,1,1);
   /* الألوان جوّه الملف. مفيش أي override هنا. */
   o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});
   o.updateWorldMatrix(true,true);
   const v=new THREE.Vector3();let mn=1e9,mx=-1e9,hip=null;
   o.traverse(n=>{if(n.isBone){n.getWorldPosition(v);mn=Math.min(mn,v.y);mx=Math.max(mx,v.y);
    if(!hip&&/hips/i.test(n.name)){hip=v.y}}});
   ANIM.glb.hipY=hip;ANIM.glb.minY=mn;ANIM.glb.maxY=mx;
   const clip=(g.animations||[]).find(c=>/walk/i.test(c.name))||(g.animations||[])[0];
   if(clip){const mx2=new THREE.AnimationMixer(o);mx2.clipAction(clip).play();ANIM.glb.mixer=mx2;ANIM.glb.clip=clip.name}
   S.add(o);ANIM.glb.obj=o;ANIM.glb.ready=true;
  };
  if(WALKER_URL)glbLoad(WALKER_URL,wireWalker);
  const bBlob=new THREE.Mesh(new THREE.PlaneGeometry(.62,.62),new THREE.MeshBasicMaterial({map:softDot(),color:0x000000,transparent:true,opacity:.5,depthWrite:false}));
  bBlob.rotation.x=-Math.PI/2;bBlob.position.y=.03;S.add(bBlob);ANIM.boyBlob=bBlob;
  ANIM.tuk=tuktuk(M);S.add(ANIM.tuk);
  /* بخار من الإبريق */
  const sg=new THREE.BufferGeometry(),NS=60,sp=new Float32Array(NS*3);sg.setAttribute("position",new THREE.BufferAttribute(sp,3));
  const steam=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:.16,transparent:true,opacity:.16,depthWrite:false,map:softDot()}));
  steam.position.set(cx-1.3,1.1,-4.1);S.add(steam);ANIM.steamPts=steam;
 }
function shaftTex(){if(shaftTex.t)return shaftTex.t;const c=document.createElement("canvas");c.width=64;c.height=128;const g=c.getContext("2d");
  const a=g.createLinearGradient(0,0,64,0);a.addColorStop(0,"rgba(255,255,255,0)");a.addColorStop(.5,"rgba(255,255,255,1)");a.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=a;g.fillRect(0,0,64,128);
  g.globalCompositeOperation="destination-in";const b=g.createLinearGradient(0,0,0,128);b.addColorStop(0,"rgba(0,0,0,0)");b.addColorStop(.35,"rgba(0,0,0,1)");b.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=b;g.fillRect(0,0,64,128);return shaftTex.t=new THREE.CanvasTexture(c)}
 function softDot(){
  if(softDot.t)return softDot.t;
  const c=document.createElement("canvas");c.width=c.height=64;const g=c.getContext("2d");
  const gr=g.createRadialGradient(32,32,2,32,32,32);gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);
  return softDot.t=new THREE.CanvasTexture(c);
 }
 function boy(M){ /* واد صغير من ورا: قميص بقماش وطيّات، دراعات مكشوفة، صينية في إيديه */
  const g=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:0xa06c46,roughness:.72});
  const shirtTex=(()=>{const c=document.createElement("canvas");c.width=96;c.height=96;const gg=c.getContext("2d");
   gg.fillStyle="#5f6f78";gg.fillRect(0,0,96,96);
   for(let i=0;i<22;i++){const x=hash(i,3)*96;gg.strokeStyle="rgba(40,46,50,"+(.10+.16*hash(i,4)).toFixed(2)+")";gg.lineWidth=1+hash(i,5)*2.2;
    gg.beginPath();gg.moveTo(x,0);gg.quadraticCurveTo(x+7*hash(i,6)-3.5,48,x+5*hash(i,7)-2.5,96);gg.stroke()}
   const gr=gg.createLinearGradient(0,0,0,96);gr.addColorStop(0,"rgba(255,255,255,.20)");gr.addColorStop(.62,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(20,16,10,.30)");
   gg.fillStyle=gr;gg.fillRect(0,0,96,96);
   gg.fillStyle="rgba(30,26,20,.35)";gg.fillRect(0,90,96,6);
   return new THREE.CanvasTexture(c)})();
  const shirt=new THREE.MeshStandardMaterial({map:shirtTex,roughness:.94});
  const pants=new THREE.MeshStandardMaterial({color:0x2f3742,roughness:.92});
  const shoe=new THREE.MeshStandardMaterial({color:0x2a1e16,roughness:.9});
  g.userData.parts={};
  /* رجلين */
  const legL=new THREE.Group(),legR=new THREE.Group();legL.position.set(-.075,.62,0);legR.position.set(.075,.62,0);
  for(const l of[legL,legR]){
   CY(.052,.044,.30,pants,0,-.15,0,l,10);
   CY(.041,.038,.30,pants,0,-.45,0,l,10);
   BX(.03,.06,.06,pants,0,-.60,0,l,false);
   BX(.082,.045,.17,shoe,0,-.615,.035,l);
   g.add(l)}
  /* جسم */
  const torso=new THREE.Group();torso.position.set(0,.62,0);g.add(torso);
  const chest=CY(.125,.105,.42,shirt,0,.21,0,torso,16);chest.scale.z=.66;
  const hem=CY(.108,.112,.05,shirt,0,-.015,0,torso,16);hem.scale.z=.7;
  /* ياقة */
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.045,.011,6,14),shirt);collar.position.set(0,.42,0);collar.rotation.x=Math.PI/2;torso.add(collar);
  /* رقبة وراس */
  CY(.035,.04,.07,skin,0,.45,0,torso,10);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.098,20,16),skin);head.position.set(0,.55,.005);head.scale.set(.94,1.06,.96);head.castShadow=true;torso.add(head);
  for(const sx of[-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.022,8,8),skin);ear.position.set(sx*.093,.55,0);ear.scale.set(.6,1,.8);torso.add(ear)}
  const hair=new THREE.Mesh(new THREE.SphereGeometry(.101,20,16,0,TAU,0,Math.PI*.58),new THREE.MeshStandardMaterial({color:0x120f0b,roughness:1}));
  hair.position.set(0,.556,-.004);hair.scale.set(1,1.02,1.02);torso.add(hair);
  /* دراعات: كم قصير + ساعد مكشوف + إيد */
  const armL=new THREE.Group(),armR=new THREE.Group();armL.position.set(-.145,.36,0);armR.position.set(.145,.36,0);
  for(const a of[armL,armR]){
   const up=CY(.042,.036,.15,shirt,0,-.07,.03,a,10);up.rotation.x=-1.15;
   const fo=CY(.03,.026,.17,skin,0,-.17,.19,a,10);fo.rotation.x=-1.25;
   const hd=new THREE.Mesh(new THREE.SphereGeometry(.032,10,8),skin);hd.position.set(0,-.22,.3);a.add(hd);
   a.rotation.x=0;torso.add(a)}
  /* صينية */
  const tray=new THREE.Group();tray.position.set(0,.27,.33);torso.add(tray);
  CY(.2,.2,.014,M.tin,0,0,0,tray,28);
  for(let i=0;i<5;i++){const c=glassCup(M,true);c.position.set(Math.cos(i*1.26)*.1,.008,Math.sin(i*1.26)*.1);tray.add(c)}
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  g.userData.parts={legL,legR,torso,tray,armL,armR};
  return g;
 }
 function tuktuk(M){
  const g=new THREE.Group();
  const body=new THREE.MeshStandardMaterial({color:0x2e5aa8,roughness:.5,metalness:.2});
  const yel=new THREE.MeshStandardMaterial({color:0xe3b21c,roughness:.5});
  BX(1.2,.7,1.9,body,0,.75,0,g);BX(1.1,.08,1.5,yel,0,1.55,-.15,g);
  BX(1.0,.55,.08,M.glass,0,1.2,.78,g);
  for(const sx of[-1,1])BX(.04,.8,.04,M.metal,sx*.55,1.15,.72,g);
  const wm=new THREE.MeshStandardMaterial({color:0x151515,roughness:.9});
  g.userData.wheels=[];
  for(const [x,z] of[[-.6,-.7],[.6,-.7],[0,.85]]){const w=CY(.27,.27,.16,wm,x,.27,z,g,20);w.rotation.z=Math.PI/2;g.userData.wheels.push(w)}
  const hl=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),new THREE.MeshBasicMaterial({color:0xfff2c0}));hl.position.set(0,.9,.97);g.add(hl);
  return g;
 }

 /* ---------- كاميرا: لقطات ---------- */
 const SHOTS=[ /* t0,t1, from{pos,look,fov}, to{...} */
  /* ١ كرين */
  {t0:2,t1:7,ease:"inOut",from:{p:[1.0,6.8,6.2],l:[-.35,1.75,-9.0],f:47},to:{p:[.35,1.72,3.6],l:[-.3,1.4,-9.5],f:48}},
  /* ٢ دفع */
  {t0:7,t1:11,ease:"out",from:{p:[.5,1.5,3.5],l:[-1.6,1.1,-7],f:50},to:{p:[.35,1.42,-3.2],l:[-1.7,1.12,-9],f:49}},
  /* ٣ كلوز أب الزجاج */
  {t0:11,t1:15,ease:"drift",from:{p:[-1.30,1.52,-4.55],l:[-2.80,1.42,-6.30],f:38},to:{p:[-1.62,1.44,-5.15],l:[-2.86,1.38,-6.55],f:33}},
  /* ٤ من ورا المشّاء */
  {t0:15,t1:18,ease:"gentle",from:{p:[-1,1.35,-6.4],l:[-1.75,1.02,-8.9],f:48},to:{p:[-.72,1.28,-7.35],l:[-1.55,.98,-9.4],f:46}},
  /* ٥ واطي عند الرجلين */
  {t0:18,t1:20,ease:"out",from:{p:[.55,.30,-3.9],l:[-.15,.22,-8.4],f:60},to:{p:[.45,.25,-4.7],l:[-.25,.18,-9.2],f:58}}
 ];
 /* منحنيات حركة الكاميرا: مفيش خط مستقيم في أي لقطة */
 const EASE={
  inOut:u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,
  out:u=>1-Math.pow(1-u,3),
  in:u=>u*u*u,
  gentle:u=>u*u*(3-2*u),
  drift:u=>.5-.5*Math.cos(Math.PI*u)
 };
 function camAt(t){
  let i=0;for(let k=0;k<SHOTS.length;k++){if(t>=SHOTS[k].t0)i=k}
  const s=SHOTS[i],d=Math.max(.0001,s.t1-s.t0);
  const e=(EASE[s.ease]||EASE.inOut)(cl((t-s.t0)/d,0,1));
  const L=(a,b)=>a+(b-a)*e;
  const P=s.from.p.map((v,k)=>L(v,s.to.p[k])),Lk=s.from.l.map((v,k)=>L(v,s.to.l[k]));
  const sw=(f,a,ph)=>Math.sin(t*f+ph)*a;
  P[0]+=sw(.63,.006,0)+sw(1.71,.0022,1.3);
  P[1]+=sw(.51,.005,2.1)+sw(1.33,.0018,.7);
  Lk[0]+=sw(.43,.010,1.1);Lk[1]+=sw(.37,.008,2.6);
  return {p:P,l:Lk,f:L(s.from.f,s.to.f)};
 }

 /* ---------- الحركة كدالة في الوقت ---------- */
 function animate(t,p){
  if(ANIM.cafeMan&&ANIM.cafeMan.mixer)ANIM.cafeMan.mixer.setTime(Math.min(4.9,ANIM.cafeMan.dur||4.9));
  const sway=(x,z,ph)=>Math.sin(t*1.3+x*2.1+ph)*.5+Math.sin(t*2.7+z*3.3+ph*1.7)*.25;
  for(const m of ANIM.laundry){
   const pos=m.geometry.attributes.position,b=m.userData.base;
   for(let i=0;i<pos.count;i++){
    const y=-b[i*3+1];const k=y/m.userData.ch;
    pos.array[i*3+2]=sway(b[i*3],0,m.userData.ph)*k*.09;
    pos.array[i*3]=b[i*3]*(1-.04*k*Math.abs(sway(b[i*3],0,m.userData.ph)));
   }
   pos.needsUpdate=true;m.geometry.computeVertexNormals();
  }
  const d=ANIM.dust;if(d){const a=d.geometry.attributes.position,b=d.userData.base;
   for(let i=0;i<a.count;i++){a.array[i*3]=b[i*3]+Math.sin(t*.3+i)*.25;a.array[i*3+1]=b[i*3+1]+Math.sin(t*.22+i*1.7)*.2-((t*.03*(1+hash(i,4)))%1)*0;a.array[i*3+2]=b[i*3+2]+Math.cos(t*.25+i*.7)*.2}
   a.needsUpdate=true}
  const sp=ANIM.steamPts;if(sp){const a=sp.geometry.attributes.position;
   for(let i=0;i<a.count;i++){const age=((t*.5+hash(i,7))%1);a.array[i*3]=Math.sin(age*7+i)*.06*age+age*.05;a.array[i*3+1]=age*.95;a.array[i*3+2]=Math.cos(age*6+i*2)*.05*age}
   a.needsUpdate=true;sp.material.opacity=.16}
  if(ANIM.shaftMat)ANIM.shaftMat.uniforms.uT.value=t;
  if(ANIM.flame){const f=1+.25*Math.sin(t*23)+.15*Math.sin(t*37+1);ANIM.flame.scale.set(1,f,1);ANIM.flame.position.y=.72+.07*f}
  if(ANIM.walker){const wu=((t*.55)%1);ANIM.walker.position.x=3.4-wu*7.2;ANIM.walker.rotation.y=-Math.PI/2}
  if(ANIM.street)ANIM.street.forEach((m,i)=>{const sp=1.2+i*.35,x=((t*sp+i*3.1)%14)-7;m.position.x=(i%2?-1:1)*x})
  /* الواد: يعدّي القدّام عند ٧-١١ ثم يخرج من باب القهوة ١٥-١٨ ماشي في الحارة */
  const b=ANIM.boy;
  const walk=(t0,t1,z0,z1,x0,x1,face)=>{
   const u=cl((t-t0)/(t1-t0),0,1);return {z:z0+(z1-z0)*u,x:x0+(x1-x0)*u,u,face}};
  let bp;
  /* المشّاء ماشي بـ ١.٥ م/ث = سرعة الكليب الأرضية (خطوة ٠.٩٦م × خطوتين في الثانية) */
  if(t<12.8)bp=walk(6.6,12.6,1.2,-7.8,.9,.9,Math.PI);
  else if(t<15.2)bp={z:-4.3,x:-1.9,u:0,face:0,idle:1};
  else bp=walk(15.2,18.3,-4.3,-8.9,-1.6,.0,Math.PI);
  b.position.set(bp.x,.024,bp.z);b.rotation.y=bp.face;
  const moving=!bp.idle&&bp.u>0&&bp.u<1;
  const ph=t*7.2;
  const P=b.userData.parts;
  P.legL.rotation.x=moving?Math.sin(ph)*.55:0;P.legR.rotation.x=moving?-Math.sin(ph)*.55:0;
  P.torso.position.y=.62+(moving?Math.abs(Math.sin(ph))*.018:0);
  P.torso.rotation.z=moving?Math.sin(ph)*.03:0;
  P.tray.rotation.z=moving?Math.sin(ph*2)*.03:0;
  P.armL.rotation.x=moving?-Math.sin(ph)*.34:0;P.armR.rotation.x=moving?Math.sin(ph)*.34:0;
  if(ANIM.glb&&ANIM.glb.ready){
   const G=ANIM.glb;G.obj.position.set(bp.x,.024,bp.z);G.obj.rotation.y=bp.face;
   if(G.mixer)G.mixer.setTime(t);
  }
  b.visible=false;
  if(ANIM.boyBlob){ANIM.boyBlob.visible=b.visible;ANIM.boyBlob.position.set(bp.x,.03,bp.z)}
  /* التوك توك: يقطع الكادر ١٨-٢٠ */
  const tk=ANIM.tuk;const tu=cl((t-17.9)/(2.5),0,1);
  tk.position.set(1.15,.024,-9.0-tu*13);tk.rotation.y=Math.PI;tk.visible=t>=17.7;
  for(const w of tk.userData.wheels)w.rotation.x=-tu*40;
  tk.position.y=Math.sin(t*30)*.004;
 }

 /* ---------- الصوت: جدول مبني على نفس أرقام الحركة ---------- */
 const WALK=[{t0:6.6,t1:12.6,z0:1.2,z1:-7.8},{t0:15.2,t1:18.3,z0:-4.3,z1:-8.9}];
 const STEP=0.5;                       /* خطوتين في الثانية = الكليب ١.٠ث */
 function soundSchedule(){
  const ev=[],lp=[];
  /* أرضية الشارع والكشك والغسيل: loops مستمرة طول المشهد */
  lp.push({id:"street_bed",gain:.5,from:0,to:20.5});
  lp.push({id:"kiosk_radio",gain:.28,from:2,to:20.5});
  lp.push({id:"awning_cloth",gain:.22,from:1.5,to:20.5});
  /* خطوات على البلدورة، كل ٠.٥ث في نوافذ المشي، بتغيير خفيف في المستوى */
  let k=0;
  for(const w of WALK){
   for(let t=w.t0;t<=w.t1+1e-6;t+=STEP){
    const u=(t-w.t0)/(w.t1-w.t0);
    ev.push({t:+t.toFixed(3),id:"footstep_setts",gain:+(.55+.18*hash(k,7)).toFixed(3),rate:+(.97+.07*hash(k,11)).toFixed(3)});
    if(k%2===0)ev.push({t:+t.toFixed(3),id:"tray_rattle",gain:+(.30+.14*hash(k,13)).toFixed(3),rate:+(.98+.05*hash(k,17)).toFixed(3)});
    k++;
   }
  }
  /* باب القهوة عند الخروج */
  ev.push({t:15.18,id:"door_metal",gain:.42});
  /* عربيات بعيدة تعبر */
  ev.push({t:4.2,id:"traffic_pass",gain:.34,rate:.95});
  ev.push({t:13.8,id:"traffic_pass",gain:.26,rate:1.05});
  /* التوك توك: موتور loop مع عبور */
  lp.push({id:"tuktuk_engine",gain:.5,from:17.9,to:20.4});
  ev.push({t:19.2,id:"tuktuk_pass",gain:.6});
  /* كبايات على الترابيزة وقت اللقطة القريبة */
  ev.push({t:11.6,id:"cafe_clink",gain:.3});
  return {events:ev.sort((a,b)=>a.t-b.t),loops:lp};
 }

 function render(ctx,p,t,w,h){
  if(!window.THREE)return false;
  if(!R){CV=document.createElement("canvas");R=new THREE.WebGLRenderer({antialias:true,canvas:CV,preserveDrawingBuffer:true,alpha:false});R.setPixelRatio(1);
   R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.0}
  const sg="alley"+(p.noStreet?"|ns":"")+(p.noShaft?"|nh":"")+(p.flatWall?"|fw":"")+(p.noShadow?"|nsh":"");
  if(!S||SIG!==sg){build(p);SIG=sg}
  R.setSize(w,h,false);
  if(!CAM)CAM=new THREE.PerspectiveCamera(48,w/h,.1,160);
  const tt=Math.max(0,+t||0);
  const c=p.camFree?{p:[+p.cx||0,+p.cy||1.6,+p.cz||6],l:[+p.lx||0,+p.ly||1.4,+p.lz||-8],f:+p.cf||48}:camAt(tt);
  CAM.aspect=w/h;CAM.fov=(w<h)?c.f*1.28:c.f;CAM.updateProjectionMatrix();
  CAM.position.set(c.p[0],c.p[1],c.p[2]);CAM.lookAt(c.l[0],c.l[1],c.l[2]);
  animate(tt,p);
  if(window.SND&&SND.tick)SND.tick(tt);
  R.render(S,CAM);
  ctx.drawImage(CV,0,0,w,h);
  return true;
 }
 window.ALLEY={render,camAt,sound:soundSchedule,build:()=>{SIG=""}};
})();
;
/* ==== sbkeys.js ==== */
/* sbkeys.js — تايم لاين صغير جوه أداة المشهد + كي فريمز للكاميرا ولحركة العناصر.
   الفكرة: الكي فريمز بتتحسب جوه نفس مسار الرسم بتاع المحرر (draw على الزمن t)،
   فالمعاينة والتصدير بيقروا نفس الأرقام بالفريم — مفيش مسار تاني.
   المشهد بيتوسّع: العالم أكبر من الكادر (world × كادر)، والكاميرا بتتحرك جواه ومبتخرجش بره حدوده. */
const SBK=(()=>{
 const K={ start:0, dur:8, fps:30, world:1.6, worldOn:true,
  cam:[],                 /* [{t,tx,ty,z,ease}] — tx,ty مركز الكادر في العالم 0..1، z تقريب */
  objs:{} };              /* {clipId:[{t,x,y,sc,rot,op,ease}]} */
 let target="cam", P=null, raf=0, lastT=-1;

 /* ---------- استيفاء ---------- */
 const sm=x=>x*x*(3-2*x);
 function ease(a,b,u,kind){ if(kind==="linear")return a+(b-a)*u; return a+(b-a)*sm(Math.min(1,Math.max(0,u))); }
 function at(keys,t,fields){
  if(!keys||!keys.length)return null;
  const ks=keys.slice().sort((a,b)=>a.t-b.t);
  if(t<=ks[0].t)return pick(ks[0],fields);
  if(t>=ks[ks.length-1].t)return pick(ks[ks.length-1],fields);
  let i=0;while(i<ks.length-1&&ks[i+1].t<=t)i++;
  const a=ks[i],b=ks[i+1],u=(t-a.t)/Math.max(1e-6,b.t-a.t),out={};
  for(const f of fields){
   let av=a[f],bv=b[f];
   if(av==null&&bv==null){out[f]=null;continue}
   if(av==null)av=bv; if(bv==null)bv=av;
   out[f]=ease(av,bv,u,b.ease||"smooth");
  }
  return out;
 }
 function pick(k,fields){const o={};for(const f of fields){const v=k[f];if(v!=null)o[f]=v}return o;}
 function fieldsOf(ks){const s=new Set();for(const k of ks)for(const f in k)if(f!=="t"&&f!=="ease"&&typeof k[f]==="number")s.add(f);return [...s];}

 /* ---------- حدود الكاميرا ---------- */
 function camAt(t){
  const d=camDefault();
  const k=at(K.cam,t,["tx","ty","z"]);
  return k?{tx:k.tx,ty:k.ty,z:Math.max(.35,Math.min(4,k.z))}:d;
 }
 function camDefault(){return {tx:.5,ty:.5,z:1};}
 function viewRect(W,H){
  const c=camAt(localT());
  const ww=W*(K.worldOn?K.world:1), wh=H*(K.worldOn?K.world:1);
  const winW=Math.min(ww,W/Math.max(.35,c.z)), winH=Math.min(wh,H/Math.max(.35,c.z));
  let x=c.tx*ww-winW/2, y=c.ty*wh-winH/2;
  x=Math.max(0,Math.min(ww-winW,x)); y=Math.max(0,Math.min(wh-winH,y));
  return {x,y,w:winW,h:winH,ww,wh};
 }
 function localT(){ return (window.S?S.t:0)-K.start; }

 /* ---------- ربط بمسار الرسم الوحيد ---------- */
 let wrapped=false, wc=null;
 function wrap(){
  if(wrapped||typeof window.draw!=="function")return;
  wrapped=true; const base=window.draw;
  window.draw=function(ctx,t,w,h,scale,opt){
   const lt=t-K.start;
   const hasCam=K.cam.length>0&&K.worldOn;
   /* حركة العناصر: نعدّل p بتاع الكليب للفريم ده وبعدين نرجّعه */
   const touched=[];
   try{
    for(const id in K.objs){
     const ks=K.objs[id]; if(!ks||!ks.length)continue;
     const c=(window.S?S.clips:[]).find(x=>x.id===id); if(!c||!c.p)continue;
     if(t<c.start||t>=c.start+c.dur)continue;
     const v=at(ks,lt,fieldsOf(ks)); if(!v)continue;
     touched.push([c,Object.assign({},c.p)]);
     for(const f in v)if(v[f]!=null)c.p[f]=v[f];
    }
    if(!hasCam)return base(ctx,t,w,h,scale,opt);
    /* كاميرا: نرسم العالم كله على كانفس أوسع، وبعدين نقصّ نافذة الكاميرا منه */
    const r=viewRect(w,h);
    const sc=scale||1;
    const pw=Math.max(2,Math.round(r.ww*sc)), ph=Math.max(2,Math.round(r.wh*sc));
    if(!wc)wc=document.createElement("canvas");
    if(wc.width!==pw||wc.height!==ph){wc.width=pw;wc.height=ph;}
    const g=wc.getContext("2d");
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,pw,ph);
    base(g,t,r.ww,r.wh,sc,opt);
    ctx.save(); ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(wc, r.x*sc,r.y*sc,r.w*sc,r.h*sc,0,0,w*sc,h*sc);
    ctx.restore();
   } finally {
    for(const [c,p] of touched)c.p=p;
   }
  };
 }

 /* ---------- الكي فريمز ---------- */
 function addKey(){
  const lt=Math.round(localT()*K.fps)/K.fps;
  if(target==="cam"){
   const cur=camAt(lt);
   K.cam=K.cam.filter(k=>Math.abs(k.t-lt)>1e-4);
   K.cam.push({t:lt,tx:cur.tx,ty:cur.ty,z:cur.z,ease:"smooth"});
   K.cam.sort((a,b)=>a.t-b.t);
  }else{
   const c=(window.S?S.clips:[]).find(x=>x.id===target); if(!c)return toast&&toast("اختار عنصر الأول");
   const a=K.objs[target]||[];
   K.objs[target]=a.filter(k=>Math.abs(k.t-lt)>1e-4);
   const key={t:lt,ease:"smooth"};
   for(const f in c.p){const v=c.p[f];if(typeof v==="number"&&isFinite(v))key[f]=v}
   K.objs[target].push(key);
   K.objs[target].sort((a,b)=>a.t-b.t);
  }
  paint(); redraw(); toast&&toast("اتضاف كي فريم");
 }
 function delKey(){
  const lt=localT();
  const list=target==="cam"?K.cam:(K.objs[target]||[]);
  if(!list.length)return;
  let bi=0,bd=1e9;
  list.forEach((k,i)=>{const d=Math.abs(k.t-lt);if(d<bd){bd=d;bi=i}});
  if(bd>1/K.fps*1.5)return toast&&toast("قف على الكي فريم الأول");
  list.splice(bi,1);
  if(target!=="cam"&&!list.length)delete K.objs[target];
  paint(); redraw(); toast&&toast("اتحذف");
 }
 function jump(dir){
  const list=(target==="cam"?K.cam:(K.objs[target]||[])).slice().sort((a,b)=>a.t-b.t);
  if(!list.length)return;
  const lt=localT();
  const n=dir>0?list.find(k=>k.t>lt+1e-4):[...list].reverse().find(k=>k.t<lt-1e-4);
  if(n)seekTo(n.t);
 }
 function seekTo(ts){
  K.start=K.start||0;
  try{ seek(K.start+Math.max(0,Math.min(K.dur,ts))) }catch(e){}
  paint();
 }
 function redraw(){ try{req()}catch(e){} }

 /* ---------- التشغيل ---------- */
 function play(){
  if(raf){stop();return}
  const t0=performance.now(), s0=localT()>=K.dur-0.01?0:localT();
  const tick=()=>{
   const ts=s0+(performance.now()-t0)/1000;
   if(ts>=K.dur){stop();seekTo(K.dur-1/K.fps);return}
   seekTo(ts); raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick); paint();
 }
 function stop(){ if(raf)cancelAnimationFrame(raf); raf=0; paint(); }

 /* ---------- الواجهة ---------- */
 function ui(){
  const panel=document.getElementById("sbPanel"); if(!panel)return;
  if(document.getElementById("sbkBox")){P=document.getElementById("sbkBox");paint();return}
  P=document.createElement("div"); P.id="sbkBox";
  P.style.cssText="margin-top:12px;padding:10px;border-radius:12px;background:#0d1424;border:1px solid #ffffff1f";
  P.innerHTML=
   '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">'+
    '<b style="font-size:12px;color:#cfe">تايم لاين المشهد</b>'+
    '<span id="sbkT" style="font-family:monospace;font-size:12px;color:#9fe;background:#0a1020;padding:2px 6px;border-radius:6px">00:00.00</span>'+
    '<button id="sbkPlay" style="height:26px;padding:0 10px;border-radius:8px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-size:12px;cursor:pointer">▶ تشغيل</button>'+
    '<label style="font-size:11px;color:#8fa0bd">مدة المشهد <input id="sbkDur" type="number" min="1" max="120" step="1" value="'+K.dur+'" style="width:52px;background:#0a1020;color:#cfe;border:1px solid #ffffff22;border-radius:6px;padding:2px 4px"></label>'+
    '<label style="font-size:11px;color:#8fa0bd"><input id="sbkWorld" type="checkbox" '+(K.worldOn?"checked":"")+'> مساحة أوسع ('+K.world+'×)</label>'+
   '</div>'+
   '<input id="sbkScrub" type="range" min="0" max="'+(K.dur*K.fps|0)+'" value="0" style="width:100%;margin:8px 0 4px">'+
   '<div id="sbkRail" style="position:relative;height:18px;border-radius:6px;background:#0a1020;border:1px solid #ffffff14;margin-bottom:8px"></div>'+
   '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'+
    '<select id="sbkTarget" style="background:#0a1020;color:#cfe;border:1px solid #ffffff22;border-radius:8px;padding:3px 6px;font-size:12px"></select>'+
    '<button id="sbkPrev" style="height:24px;padding:0 8px;border-radius:7px;border:1px solid #ffffff22;background:#101a2c;color:#cfe;font-size:12px;cursor:pointer">◀</button>'+
    '<button id="sbkAdd" style="height:24px;padding:0 9px;border-radius:7px;border:1px solid #6c8cff88;background:#1b2748;color:#cfe;font-size:12px;cursor:pointer">+ كي فريم</button>'+
    '<button id="sbkDel" style="height:24px;padding:0 9px;border-radius:7px;border:1px solid #ff8f8f55;background:#2a1620;color:#fdd;font-size:12px;cursor:pointer">حذف</button>'+
    '<button id="sbkNext" style="height:24px;padding:0 8px;border-radius:7px;border:1px solid #ffffff22;background:#101a2c;color:#cfe;font-size:12px;cursor:pointer">▶</button>'+
    '<span id="sbkInfo" style="font-size:11px;color:#8fa0bd"></span>'+
   '</div>';
  panel.appendChild(P);
  P.querySelector("#sbkPlay").onclick=play;
  P.querySelector("#sbkAdd").onclick=addKey;
  P.querySelector("#sbkDel").onclick=delKey;
  P.querySelector("#sbkPrev").onclick=()=>jump(-1);
  P.querySelector("#sbkNext").onclick=()=>jump(1);
  P.querySelector("#sbkDur").onchange=e=>{K.dur=Math.max(1,Math.min(120,+e.target.value||8));syncScrub();paint()};
  P.querySelector("#sbkWorld").onchange=e=>{K.worldOn=e.target.checked;redraw()};
  P.querySelector("#sbkScrub").oninput=e=>{seekTo((+e.target.value)/K.fps)};
  P.querySelector("#sbkTarget").onchange=e=>{target=e.target.value;paint()};
  P.querySelector("#sbkRail").onclick=e=>{
   const r=e.currentTarget.getBoundingClientRect();
   seekTo(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*K.dur);
  };
  setInterval(()=>{ if(document.getElementById("sbkBox"))paint() },120);
  paint();
 }
 function syncScrub(){
  const sc=document.getElementById("sbkScrub"); if(!sc)return;
  sc.max=String(K.dur*K.fps|0); sc.value=String(Math.round(localT()*K.fps));
 }
 function targets(){
  const out=[["cam","الكاميرا"]];
  const cl=(window.S?S.clips:[]).filter(c=>c.type!=="audio"&&c.start<K.start+K.dur&&c.start+c.dur>K.start);
  for(const c of cl)out.push([c.id,(c.name||c.type||"عنصر")+(K.objs[c.id]?" ●":"")]);
  return out;
 }
 function paint(){
  if(!P||!document.body.contains(P))return;
  const tEl=document.getElementById("sbkT"); if(!tEl)return;
  const lt=Math.max(0,localT());
  const s=Math.floor(lt), f=Math.round((lt-s)*K.fps);
  tEl.textContent=String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")+"."+String(f).padStart(2,"0");
  syncScrub();
  const sel=document.getElementById("sbkTarget");
  const ts=targets(); const want=ts.map(x=>x[0]).join("|");
  if(sel.dataset.k!==want){ sel.dataset.k=want; sel.innerHTML=ts.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join(""); }
  if([...sel.options].some(o=>o.value===target))sel.value=target; else {target=ts[0][0];sel.value=target;}
  const rail=document.getElementById("sbkRail");
  const list=(target==="cam"?K.cam:(K.objs[target]||[]));
  rail.innerHTML="";
  const bar=document.createElement("div");
  bar.style.cssText="position:absolute;top:0;bottom:0;left:0;width:"+(K.dur?Math.min(100,lt/K.dur*100):0)+"%;background:#6c8cff22;border-radius:6px";
  rail.appendChild(bar);
  for(const k of list){
   const d=document.createElement("div");
   const pct=K.dur?Math.min(100,Math.max(0,k.t/K.dur*100)):0;
   d.style.cssText="position:absolute;top:4px;left:calc("+pct+"% - 5px);width:10px;height:10px;background:#ffd479;transform:rotate(45deg);border-radius:2px;cursor:pointer";
   d.onclick=ev=>{ev.stopPropagation();seekTo(k.t)};
   rail.appendChild(d);
  }
  const ph=document.createElement("div");
  const ppct=K.dur?Math.min(100,Math.max(0,lt/K.dur*100)):0;
  ph.style.cssText="position:absolute;top:0;bottom:0;left:calc("+ppct+"% - 1px);width:2px;background:#9fe";
  rail.appendChild(ph);
  const info=document.getElementById("sbkInfo");
  if(info)info.textContent=list.length+" كي فريم"+(K.worldOn?" · عالم "+K.world+"×":"");
 }
 function setScene(start,dur){
  K.start=Math.max(0,start||0); K.dur=Math.max(1,Math.round(dur||8));
  const d=document.getElementById("sbkDur"); if(d)d.value=String(K.dur);
  syncScrub(); paint();
 }

 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{wrap();});
 else wrap();
 setTimeout(wrap,1500);
 return {K,ui,play,stop,addKey,delKey,jump,seekTo,setScene,camAt,viewRect,paint,
  get target(){return target}, set target(v){target=v},
  exportState:()=>({start:K.start,dur:K.dur,fps:K.fps,world:K.world,worldOn:K.worldOn,cam:K.cam,objs:K.objs})};
})();
window.SBK=SBK;
;
/* ==== chargallery.js ==== */
/* chargallery.js — زرار «الشخصيات» + جاليري بمصغرات حقيقية.
   كل شخصية بتترسم بنفس محركها اللي هتترسم بيه في التايم لاين، والدوسة بتنزّلها كليب على المسار. */
(function(){
 if(window.CHG)return;
 const TAU=Math.PI*2;
 /* شخصيات 2D: نفس حقول ريج st-rig2d.js */
 const R2=[
  {id:"sabry",n:"عم صابر",ch:{skin:"#d9a273",bodyType:"man",face:"D",brow:"#8d8983",top:"shirt",bottom:"trousers",sleeve:.62,shirt:"#c9c3b0",pants:"#3a3f52",beard:1,height:1,build:1.05}},
  {id:"shab",n:"شاب قهوة",ch:{skin:"#e8b98f",bodyType:"man",face:"A",top:"shirt",bottom:"trousers",sleeve:.5,shirt:"#4a7ec4",pants:"#333a4d",height:1,build:.98}},
  {id:"moallem",n:"المعلم",ch:{skin:"#e3bb98",bodyType:"man",face:"C",top:"jacket",bottom:"trousers",sleeve:.85,shirt:"#2a2f3f",shirt2:"#eef2f8",pants:"#22293d",beard:1,height:1,build:1.12}},
  {id:"set",n:"ست بالحجاب",ch:{skin:"#dcae86",bodyType:"woman",face:"F",hairColor:"#241a16",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.62,hijab:1,hijabColor:"#5b6684",shirt:"#7d93b4",pants:"#2b3350",hairStyle:"none",height:.95,build:.9}},
  {id:"bent",n:"بنت شعرها مفرود",ch:{skin:"#f2cdb0",bodyType:"woman",face:"E",hairColor:"#3a2418",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.6,hairStyle:"long",shirt:"#b06a76",pants:"#39405a",height:.93,build:.86}},
  {id:"tifl",n:"طفل",ch:{skin:"#eec39c",bodyType:"child",face:"A",top:"shirt",bottom:"trousers",sleeve:.55,shirt:"#e0a33c",pants:"#3a4a6a",height:.72,build:.95}}
 ];
 const ACTS=[["idle","واقف"],["walk","ماشي"],["sit","قاعد"],["talk","بيتكلم"],["wave","بيحيّي"],["point","بيشاور"]];

 function rigParams(preset,act){return {w:1280,h:720,dur:6,
  char:Object.assign({eye:"#2a2320",outline:1,face:"auto"},preset.ch),
  dir:{auto:1,yaw:-24},
  seq:[{t:0,dur:6,act:act||"idle",x0:0,x1:0,yaw0:-24,yaw1:-24}],
  scene:{env:"room",time:"day",weather:"clear",props:[]},
  cam:{yaw:-10,pitch:8,dist:520,fov:42,tx:0,tz:0,ty:110}};}

 /* ---------- تسجيل أداة الريج 2D في الاستوديو ---------- */
 function regTool(){
  if(!window.RIG2D||!window.STC||STC.get("rig2d"))return;
  STC.reg({id:"rig2d",name:"شخصية 2D",cat:"شخصيات",icon:"☺",lib:"RIG2D",
   desc:"شخصية مرسومة بعظام: مشي، قعدة، كلام، ليب سينك عربي. المعاينة والتصدير من نفس المسار.",
   defaults(){return rigParams(R2[0],"idle")},
   size(){return {w:1280,h:720}},
   render(cv,p,t){try{RIG2D.render(cv,p||{},Math.max(0,t||0))}catch(e){}},
   ui(host,ctx){
    const p=ctx.get();
    host.innerHTML='<label class="ds-lab">الشخصية</label><select class="ds-in" id="r2who">'+
     R2.map(r=>'<option value="'+r.id+'"'+(p.char&&p.char.shirt===r.ch.shirt?" selected":"")+'>'+r.n+'</option>').join("")+
     '</select><label class="ds-lab" style="margin-top:6px">الحركة</label><select class="ds-in" id="r2act">'+
     ACTS.map(a=>'<option value="'+a[0]+'">'+a[1]+'</option>').join("")+'</select>';
    host.querySelector("#r2who").onchange=e=>{const r=R2.find(x=>x.id===e.target.value);if(r){const np=rigParams(r,"idle");ctx.set(np)}};
    host.querySelector("#r2act").onchange=e=>{const np=ctx.get();np.seq=[{t:0,dur:np.dur||6,act:e.target.value,x0:0,x1:0,yaw0:-24,yaw1:-24}];ctx.set(np)};
   }});
 }

 /* ---------- المصغرات ---------- */
 const TH=180;
 function thumbRig(preset){
  const cv=document.createElement("canvas");cv.width=TH;cv.height=TH;
  try{
   const p=rigParams(preset,"idle");
   p.w=TH;p.h=TH;p.cam=Object.assign({},p.cam,{dist:400,fov:40,tx:0,ty:120,yaw:-14,pitch:6});
   RIG2D.render(cv,p,0.2);
  }catch(e){}
  return cv;
 }
 function thumbTool(id,params){
  const cv=document.createElement("canvas");cv.width=TH;cv.height=TH;
  /* بنرندر مباشرة على كانفس المصغرة ومرتين في كل تِك: أول رندر بيرسم حالة التحميل،
     والتاني بيرسم المجسم (اتقاس: الأول 21 لون والتاني 809 لون). */
  const draw=()=>{try{
   const tool=STC.get(id);
   if(!tool||!tool.render||tool.stub)return;
   const P=Object.assign({},tool.defaults?tool.defaults():{},params,{w:TH,h:TH});
   tool.render(cv,P,0.6,{});
   tool.render(cv,P,0.6,{});
  }catch(e){}};
  const run=()=>{draw();[60,200,500,1000,1800,2800,4200,6500,9000,12000,15000].forEach(ms=>setTimeout(draw,ms))};
  try{
   const t=STC.get(id);
   if(!t||t.stub){if(window.STU&&STU.loadTool)STU.loadTool(id).then(run).catch(run);else run()}
   else run();
  }catch(e){run()}
  return cv;
 }

 /* ---------- الجاليري ---------- */
 let OV=null;
 function build(){
  if(OV)return OV;
  OV=document.createElement("div");OV.id="chgOv";
  OV.style.cssText="position:fixed;inset:0;z-index:900;background:#0a0e18ee;display:none;flex-direction:column;direction:rtl;font-family:inherit";
  OV.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:12px 12px;margin-top:46px;border-bottom:1px solid #ffffff1f">'+
   '<b style="font-size:15px;color:#e8eeff">الشخصيات</b><span id="chgCnt" style="font-size:11px;color:#8fa0bd"></span><span style="flex:1"></span>'+
   '<button id="chgX" style="width:34px;height:34px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:18px;cursor:pointer">×</button></div>'+
   '<div style="display:flex;align-items:center;gap:6px;padding:8px 12px 0">'+
   '<button id="chgPrev" style="width:36px;height:36px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:16px;cursor:pointer">›</button>'+
   '<button id="chgNext" style="width:36px;height:36px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:16px;cursor:pointer">‹</button>'+
   '<span style="font-size:11px;color:#8fa0bd">اسحب أو استخدم الأسهم — دوس على الشخصية تنزل في المشهد</span></div>'+
   '<div id="chgGrid" style="display:flex;gap:10px;overflow-x:auto;padding:12px;scroll-behavior:smooth"></div>';
  document.body.appendChild(OV);
  OV.querySelector("#chgX").onclick=close;
  OV.querySelector("#chgPrev").onclick=()=>{OV.querySelector("#chgGrid").scrollLeft-=TH+10};
  OV.querySelector("#chgNext").onclick=()=>{OV.querySelector("#chgGrid").scrollLeft+=TH+10};
  return OV;
 }
 function cards(){
  const out=[];
  if(window.RIG2D)for(const r of R2)out.push({n:r.n,sub:"2D مرسوم",cv:thumbRig(r),tool:"rig2d",params:rigParams(r,"idle")});
  const t3=window.STC&&STC.get("char3d");
 if(t3&&!t3.stub)for(const [who,l] of [["man","راجل 3D"],["woman","ست 3D"],["teen","مراهق 3D"]])
   out.push({n:l,sub:"3D glTF",cv:thumbTool("char3d",{who:who,act:"walk"}),tool:"char3d",params:{who:who,act:"walk"}});
  return out;
 }
 function paint(){
  const ov=build(),g=ov.querySelector("#chgGrid");
  g.innerHTML="";
  const list=cards();
  ov.querySelector("#chgCnt").textContent=list.length+" شخصية";
  list.forEach(c=>{
   const d=document.createElement("div");
   d.style.cssText="flex:0 0 "+TH+"px;cursor:pointer;text-align:center";
   c.cv.style.cssText="width:"+TH+"px;height:"+TH+"px;border-radius:14px;background:#111726;border:1px solid #ffffff1f;display:block";
   const nm=document.createElement("div");nm.textContent=c.n;
   nm.style.cssText="font-size:12px;color:#dfe8f7;margin-top:6px";
   const sb=document.createElement("div");sb.textContent=c.sub;
   sb.style.cssText="font-size:10px;color:#7f8ea8";
   d.appendChild(c.cv);d.appendChild(nm);d.appendChild(sb);
   d.onclick=()=>{add(c);close()};
   g.appendChild(d);
  });
  /* مصغرات 3D بتبدأ «بيحمّل…» لحد ما المجسم يخلص — بنعيد الرسم لما يجهز
     بدل ما الجاليري يفضل فاضي قدام المستخدم. */
  return list.length;
 }
 function add(c){
  try{
   if(window.STC&&STCLIP&&STCLIP.addToTimeline){STCLIP.addToTimeline({tool:c.tool,params:c.params,dur:6});return}
  }catch(e){}
  try{toast&&toast("مقدرتش أضيف الشخصية")}catch(e){}
 }
 function open(){const ov=build();ov.style.display="flex";paint();
  /* لو الأداة لسه stub (ملفها ما اتحمّلش) بنحمّلها ونعيد الرسم لما تخلص —
     قبل كده كان الجاليري بيفضل على «جاري الرسم…» للأبد. */
  try{
   const t=STC.get&&STC.get("char3d");
   if(!t||t.stub){
    const reload=()=>{if(OV&&OV.style.display!=="none")paint()};
    if(window.STU&&STU.loadTool)STU.loadTool("char3d").then(reload).catch(()=>{});
    let n=0;const iv=setInterval(()=>{n++;const tt=STC.get&&STC.get("char3d");if((tt&&!tt.stub)||n>20){clearInterval(iv);reload()}},500);
   }
  }catch(e){} }
 function close(){if(OV)OV.style.display="none"}

 function button(){
  if(document.getElementById("chgBtn"))return;
  const b=document.createElement("button");b.id="chgBtn";b.textContent="الشخصيات";
  /* الزرار مكانه في شريط الأدوات جنب «جودة المعاينة» — كان قبل كده position:fixed فوق
     التايم لاين (bottom:96px) فكان عايم على التراكات ويغطيها. */
  const host=document.getElementById("bQ");
  b.style.cssText="height:30px;padding:0 12px;border-radius:9px;border:1px solid #a78bfa66;background:#241a3a;color:#e6dcff;font-weight:800;font-size:12px;cursor:pointer;margin-inline-start:6px;flex:0 0 auto";
  if(host&&host.parentNode){host.parentNode.insertBefore(b,host.nextSibling)}
  else{b.style.cssText+="position:fixed;right:12px;top:56px;z-index:41";document.body.appendChild(b)}
  b.onclick=open;
 }
 function boot(){regTool();button();}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
 setTimeout(boot,1200);setTimeout(boot,3000);
 window.CHG={open,close,add,paint,rigParams,R2,ACTS,boot};
})();
;
/* ==== cartoon2d.js ==== */
/* cartoon2d.js — شخصية كرتون كلاسيك: ألوان مسطحة، كونتور واضح، تعبيرات مبالغ فيها، squash/stretch خفيف.
   كل حاجة دالة في الوقت t. نفس الدالة بترسم المعاينة والتصدير. */
(function(){
 if(window.CARTOON2D)return;
 const TAU=Math.PI*2, D=Math.PI/180;
 const L=(a,b,u)=>a+(b-a)*u, sm=u=>u*u*(3-2*u);
 const lerpPose=(A,B,u)=>{const o={};for(const k in A)o[k]=L(A[k],B[k]==null?A[k]:B[k],u);return o};

 /* ---------- أشكال ---------- */
 function shape(g,pts,fill,ink,lw){
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  g.closePath();
  if(fill){g.fillStyle=fill;g.fill()}
  if(ink){g.strokeStyle=ink;g.lineWidth=lw;g.stroke()}
 }
 function blob(g,cx,cy,rx,ry,fill,ink,lw,rot){
  g.save();g.translate(cx,cy);if(rot)g.rotate(rot);
  g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);
  if(fill){g.fillStyle=fill;g.fill()}
  if(ink){g.strokeStyle=ink;g.lineWidth=lw;g.stroke()}
  g.restore();
 }
 /* طرف (ذراع/رجل): شكل متسع من a لـb */
 function limb(g,ax,ay,bx,by,w1,w2,fill,ink,lw){
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
  const p=[[ax+nx*w1,ay+ny*w1],[bx+nx*w2,by+ny*w2],[bx-nx*w2,by-ny*w2],[ax-nx*w1,ay-ny*w1]];
  shape(g,p,fill,ink,lw);
  blob(g,bx,by,w2,w2,fill,ink,lw);
 }

 /* ---------- أوضاع ---------- */
 function pose(act,t){
  const bob=Math.sin(t*TAU*1.1)*.02;
  const base={hipY:0,lean:0,head:0,headX:0,aU1:16,aU2:6,aL1:-14,aL2:-8,bU1:16,bU2:6,bL1:-14,bL2:-8,
   lU1:6,lL1:4,rU1:-6,rL1:-4,mouth:.15,brow:0,eye:1,squash:1,sway:0};
  if(act==="idle"){
   const s=Math.sin(t*TAU*.55);
   return Object.assign(base,{hipY:bob*.5,lean:s*1.2,head:s*1.5,headX:s*.6,
    aU1:14+s*3,aL1:-12-s*3,bU1:14-s*3,bL1:-12+s*3,mouth:.1,squash:1+bob*.4});
  }
  if(act==="walk"){
   const c=t*TAU*1.6, s=Math.sin(c), c2=Math.cos(c);
   return Object.assign(base,{hipY:-Math.abs(c2)*.035,lean:3,
    lU1:s*30,lL1:Math.max(0,-s)*38,rU1:-s*30,rL1:Math.max(0,s)*38,
    aU1:14-s*26,aL1:-16-s*10,bU1:14+s*26,bL1:-16+s*10,
    head:-s*2,mouth:.16,squash:1+Math.abs(c2)*.03,sway:s*.8});
  }
  if(act==="talk"){
   const s=Math.sin(t*TAU*2.6), n=Math.sin(t*TAU*.9);
   return Object.assign(base,{hipY:bob,lean:n*2,head:n*3,headX:n*2,
    aU1:20+n*10,aL1:10+n*16,bU1:16-n*6,bL1:-14+n*10,
    mouth:.15+Math.abs(s)*.55,brow:n*3,eye:1-Math.abs(s)*.08,squash:1});
  }
  if(act==="wave"){
   const s=Math.sin(t*TAU*2.2);
   return Object.assign(base,{hipY:bob,lean:-2,head:3,headX:-1,
    aU1:-105+s*6,aL1:-75+s*22,bU1:16,bL1:-12,mouth:.42,brow:2,squash:1});
  }
  if(act==="surprise"){
   return Object.assign(base,{hipY:-.02,lean:-3,head:-4,headX:0,aU1:-40,aL1:-20,bU1:-40,bL1:-20,
    mouth:.75,brow:7,eye:1.18,squash:1.04});
  }
  if(act==="sad"){
   const n=Math.sin(t*TAU*.6);
   return Object.assign(base,{hipY:bob*1.4,lean:4,head:9,headX:1,aU1:22,aL1:-4,bU1:22,bL1:-4,
    mouth:.02,brow:-6,eye:.92,squash:.99,sway:n*.5});
  }
  if(act==="sit"){
   return Object.assign(base,{hipY:.06,lean:-2,head:1,
    lU1:80,lL1:0,rU1:80,rL1:0,aU1:26,aL1:34,bU1:26,bL1:34,mouth:.12,squash:1});
  }
  return base;
 }

 /* ---------- الرسم ---------- */
 function render(cv,p,t){
  const g=cv.getContext("2d"),W=cv.width,H=cv.height;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  p=p||{};const ch=p.char||{};
  const ink=ch.ink||"#20161c";
  const skin=ch.skin||"#f0c19b", hair=ch.hair||"#221a16", shirt=ch.shirt||"#3f7fd0",
        pants=ch.pants||"#2f3550", shoes=ch.shoes||"#241d20";
  const act=p.act||"idle";
  const P=pose(act,Math.max(0,t||0));
  const S=(p.scale||1)*(H/720)*430;          /* طول الجسم بالبكسل */
  const cx=W*(p.x==null?.5:p.x), cy=H*(p.y==null?.92:p.y);
  const yaw=(p.yaw==null?-14:p.yaw)*D, cosY=Math.cos(yaw), sinY=Math.sin(yaw);
  const lw=Math.max(2.2,S*.016);
  g.lineJoin="round";g.lineCap="round";
  /* ظل على الأرض */
  g.save();g.globalAlpha=.16;blob(g,cx,cy+S*.02,S*.26,S*.045,"#000");g.restore();

  g.save();
  g.translate(cx,cy);
  g.scale(P.squash,P.squash>1?2-P.squash:1+(1-P.squash)*.4);
  g.rotate(P.lean*D*.35);
  const hip=[0,-S*.46-P.hipY*S], sh=[0,-S*.78], neck=-S*.83, headR=S*.205, headY=neck-headR*.92;
  const side=(a)=>a*cosY;   /* دوران الجسم */

  /* الرجلين */
  const leg=(hx,up,lo,w,fill)=>{
   const kx=hx+Math.sin(up*D)*S*.24, ky=hip[1]+Math.cos(up*D)*S*.24;
   const fx=kx+Math.sin((up+lo)*D)*S*.24, fy=ky+Math.cos((up+lo)*D)*S*.24;
   limb(g,hx,hip[1],kx,ky,w,w*.86,fill,ink,lw);
   limb(g,kx,ky,fx,fy,w*.86,w*.7,fill,ink,lw);
   /* الجزمة */
   g.save();g.translate(fx,fy);g.rotate((up+lo)*D*.2);
   shape(g,[[-w*.95,0],[w*1.25,0],[w*1.35,w*.42],[-w*.95,w*.42]],shoes,ink,lw);
   g.restore();
  };
  const legW=S*.066;
  leg(side(-S*.055),P.lU1,P.lL1,legW,pants);
  leg(side(S*.055),P.rU1,P.rL1,legW,pants);

  /* الجسم */
  const bodyW=S*.165;
  shape(g,[[side(-bodyW*.86),sh[1]],[side(bodyW*.86),sh[1]],[side(bodyW*.72),hip[1]+S*.02],[side(-bodyW*.72),hip[1]+S*.02]],shirt,ink,lw);
  /* ذراعين */
  const armW=S*.052;
  const arm=(sx,up,lo,fill)=>{
   const ex=side(sx)+Math.sin(up*D)*S*.2, ey=sh[1]+Math.cos(up*D)*S*.2;
   const hx2=ex+Math.sin((up+lo)*D)*S*.2, hy2=ey+Math.cos((up+lo)*D)*S*.2;
   limb(g,side(sx),sh[1],ex,ey,armW,armW*.9,fill,ink,lw);
   limb(g,ex,ey,hx2,hy2,armW*.9,armW*.72,fill,ink,lw);
   blob(g,hx2,hy2,armW*1.05,armW*1.05,skin,ink,lw);
  };
  arm(-bodyW*.92,P.bU1,P.bL1,shirt);
  arm(bodyW*.92,P.aU1,P.aL1,shirt);

  /* الرقبة والراس */
  shape(g,[[side(-S*.032),sh[1]+S*.01],[side(S*.032),sh[1]+S*.01],[side(S*.03),neck],[side(-S*.03),neck]],skin,ink,lw);
  g.save();g.translate(side(P.headX*S*.004),headY+P.head*0+S*.0);g.rotate(P.head*D*.5);
  blob(g,0,0,headR,headR*1.08,skin,ink,lw);
  /* شعر */
  g.beginPath();
  g.ellipse(0,-headR*.34,headR*1.03,headR*.72,0,Math.PI*1.02,Math.PI*2.02);
  g.closePath();g.fillStyle=hair;g.fill();g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  if(ch.hairStyle==="long"){shape(g,[[-headR*1.0,-headR*.2],[-headR*1.12,headR*.9],[-headR*.55,headR*.95],[-headR*.62,-headR*.1]],hair,ink,lw);
   shape(g,[[headR*1.0,-headR*.2],[headR*1.12,headR*.9],[headR*.55,headR*.95],[headR*.62,-headR*.1]],hair,ink,lw);}
  if(ch.beard){g.beginPath();g.ellipse(0,headR*.52,headR*.82,headR*.6,0,0,Math.PI);g.fillStyle=hair;g.globalAlpha=.85;g.fill();g.globalAlpha=1;g.strokeStyle=ink;g.lineWidth=lw*.8;g.stroke()}
  /* ودان */
  blob(g,-headR*.98,headR*.02,headR*.17,headR*.24,skin,ink,lw*.8);
  blob(g,headR*.98,headR*.02,headR*.17,headR*.24,skin,ink,lw*.8);
  /* عيون كبيرة */
  const eR=headR*.33*P.eye, eY=-headR*.10, eX=headR*.36*cosY;
  const eyes=[[-eX,eY],[eX,eY]];
  for(const [ex,ey] of eyes){
   blob(g,ex,ey,eR*.92,eR*1.06,"#fff",ink,lw*.9);
   const px=ex+Math.sin(yaw)*eR*.5;
   blob(g,px,ey+eR*.06,eR*.56,eR*.62,"#1b1420",null,0);
  }
  /* حواجب */
  const browY=eY-eR*1.35-P.brow*headR*.05;
  const brow=(x,dir)=>{g.beginPath();g.moveTo(x-eR*.9, browY+dir*headR*.02);g.quadraticCurveTo(x,browY-eR*.42,x+eR*.9,browY+dir*headR*.02);
   g.strokeStyle=ink;g.lineWidth=lw*1.25;g.stroke()};
  brow(-eX,-1);brow(eX,1);
  /* مناخير وفم */
  g.beginPath();g.moveTo(0,eY+eR*.9);g.quadraticCurveTo(headR*.12,eY+eR*1.5,0,eY+eR*1.62);
  g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  const mY=eY+eR*2.15, mW=headR*.44, mO=P.mouth;
  g.beginPath();g.moveTo(-mW,mY);g.quadraticCurveTo(0,mY+mO*headR*1.15,mW,mY);
  if(mO>.14){g.quadraticCurveTo(0,mY-mO*headR*.25,-mW,mY);}
  g.closePath();
  g.fillStyle=mO>.14?"#7d2b34":"#2a1a1e";g.fill();g.strokeStyle=ink;g.lineWidth=lw;g.stroke();
  g.restore(); /* الراس */
  g.restore(); /* الجسم */

  /* كلمة فوق الراس لو مطلوب */
  if(p.label){g.fillStyle="#dfe8f7";g.font=Math.round(H*.028)+"px system-ui";g.textAlign="center";
   g.fillText(p.label,cx,H*.965)}
 }

 /* التسجيل بقى في st-toon2d.js (اللي فيه لوحة الإعدادات الكاملة) */
 function reg(){if(window.CARTOON2D&&!CARTOON2D.reg&&window.STC&&!STC.get("toon2d"))return;}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",reg);else reg();
 setTimeout(reg,1200);setTimeout(reg,3000);
 window.CARTOON2D={render,pose,reg};
})();
;
/* ==== cardpresets.js ==== */
/* Goby mon — مكتبة قوالب الكروت الجاهزة (الصينية)
   كل قالب = إعدادات كارت كاملة + نص عربي مكتوب زي مادة النشرة (مش نص عشوائي).
   التجميع على حسب اللي بينشر: عاجل وأخبار، أرقام، تصريحات، مقارنات،
   «إيه اللي حصل»، تحذيرات وتصحيحات، رياضة، اقتصاد، ومحايدة لأي حاجة تانية. */
(function(){
 if(window.CARDPRESETS)return;
 const P=o=>Object.assign({
  tpl:"board",aspect:"9:16",lay:"auto",align:"top",hang:"chain",len:.42,angle0:24,damp:.11,
  idle:.35,lock:0,shadow:1,scale:1,panel:"#f4f1ea",ink:"#151515",cap:"",tag:"",tagCol:"#c62828",
  dur:6
 },o||{});

 const GROUPS=[
  {id:"news",name:"عاجل وأخبار",items:[
   {label:"عاجل — صورة وعنوان تحتها",p:P({paper:0,style:"clean",lay:"under",tag:"عاجل",title:"انقطاع الكهرباء عن 3 مناطق في الجيزة",sub:"الشركة: الصيانة خلصت والساعة 8 بالليل",cap:"متابعة ميدانية"})},
   {label:"عاجل — عنوان فوق الصورة",p:P({paper:0,style:"tape",lay:"over",tag:"عاجل",panel:"#f4f1ea",title:"القبض على المتهم الثالث في واقعة المخزن",sub:"النيابة أمرت بحبسه 4 أيام على ذمة التحقيق"})},
   {label:"خبر — كارت نص بس",p:P({paper:0,style:"pin",lay:"auto",title:"مجلس الوزراء يوافق على لائحة جديدة للإيجار",sub:"بتتطبق من أول الشهر الجاي على العقود الجديدة",align:"center",angle0:12})},
   {label:"خبر — كابشن أسود",p:P({paper:0,style:"clip",lay:"under",title:"افتتاح محور جديد يربط 6 أكتوبر بالدائري",sub:"بيقلل المسافة 12 كيلومتر",cap:"تصوير: محمد سالم"})},
   {label:"خبر محلي — ورق أبيض",p:P({paper:0,style:"frame",lay:"under",panel:"#ffffff",ink:"#101010",title:"إغلاق طريق الهرم جزئيًا لمدة أسبوع",sub:"التحويلة من شارع الملك فيصل",angle0:6})},
   {label:"عاجل — خلفية غامقة",p:P({paper:0,style:"mat",lay:"over",panel:"#1f2430",ink:"#f4f1ea",tag:"عاجل",tagCol:"#ff5252",title:"رفع حالة الطوارئ في المحافظات الساحلية",sub:"متوقع أمطار غزيرة من بكرة الصبح"})}
  ]},
  {id:"numbers",name:"أرقام وإحصاءات",items:[
   {label:"رقم كبير — نسبة",p:P({paper:0,style:"ruled",lay:"auto",big:1,title:"38%",sub:"زيادة في أسعار الشحن خلال 6 شهور",align:"center",angle0:10})},
   {label:"رقم كبير — مبلغ",p:P({paper:0,style:"scallop",lay:"auto",big:1,title:"2.4 مليار",sub:"قيمة الصادرات الزراعية الربع الأول",align:"center",angle0:14,panel:"#ffffff"})},
   {label:"رقم كبير — عدد",p:P({paper:0,style:"sticker",lay:"auto",big:1,title:"1.2 مليون",sub:"مشترك جديد في خدمات الإنترنت",align:"center",angle0:18})},
   {label:"إحصائية — صورة ورقم",p:P({paper:0,style:"twine",lay:"under",big:1,title:"17%",sub:"نسبة البطالة في الربع الأخير",cap:"المصدر: الجهاز المركزي للتعبئة"})},
   {label:"رقم على خلفية غامقة",p:P({paper:0,style:"ribbon",lay:"auto",big:1,panel:"#12161f",ink:"#f5f0e6",title:"9.7",sub:"مليار جنيه استثمارات جديدة",align:"center",angle0:0})},
   {label:"مؤشر — تغيّر",p:P({paper:0,style:"peg",lay:"auto",big:1,title:"+4.3%",sub:"مؤشر البورصة الرئيسي خلال الأسبوع",align:"center",angle0:8,panel:"#eef7ee",ink:"#146c2e"})}
  ]},
  {id:"quotes",name:"تصريحات",items:[
   {label:"تصريح — نص كبير",p:P({paper:0,style:"sleeve",lay:"auto",title:"«مش هنسمح بأي تلاعب في الأسعار»",sub:"وزير التموين في مؤتمر صحفي",align:"center",angle0:6})},
   {label:"تصريح — مع صورة",p:P({paper:0,style:"spiral",lay:"under",title:"«المشروع هيفتح أبوابه قبل الصيف»",sub:"محافظ الجيزة خلال جولة تفقدية",cap:"تصوير: إسلام فتحي"})},
   {label:"تصريح — عنوان فوق الصورة",p:P({paper:0,style:"brass",lay:"over",title:"«الرقم اللي اتقال مش دقيق»",sub:"متحدث الوزارة يوضح تفاصيل القرار"})},
   {label:"تصريح قصير",p:P({paper:0,style:"stack",lay:"auto",title:"«محتاجين وقت»",sub:"مدير المستشفى عن أزمة الأسرّة",align:"center",angle0:0,panel:"#fff8e1"})},
   {label:"تصريح — ورق كريمي",p:P({paper:0,style:"hazard",lay:"auto",panel:"#f3e9d2",title:"«التعليم مش هيبقى زي الأول»",sub:"نائب الوزير في لقاء تلفزيوني",align:"center",angle0:20})},
   {label:"تصريح — خلفية غامقة",p:P({paper:0,style:"crumple",lay:"auto",panel:"#1b1b1b",ink:"#f6f2e8",title:"«الملف ده مش هيتقفل النهاردة»",sub:"مصدر قضائي لـ«جوبي مون»",align:"center",angle0:14})}
  ]},
  {id:"compare",name:"مقارنات",items:[
   {label:"قبل وبعد — صورة ونص",p:P({paper:0,style:"sticky",lay:"under",title:"قبل: 45 جنيه",sub:"بعد: 62 جنيه للكيلو",cap:"مقارنة أسعار سوق العبور"})},
   {label:"مقارنة رقمين",p:P({paper:0,style:"zigzag",lay:"auto",big:1,title:"2023 ← 2024",sub:"من 12 ألف لـ 19 ألف جنيه",align:"center",angle0:10})},
   {label:"الفرق بين العرضين",p:P({paper:0,style:"measure",lay:"auto",title:"الفرق بين العرضين",sub:"الفرق 40% في السعر النهائي",align:"center",angle0:8})},
   {label:"مقارنة — جدول بسيط",p:P({paper:0,style:"notebook",lay:"auto",title:"الأول: 3 شهور",sub:"التاني: 7 شهور — نفس التكلفة",align:"center",angle0:6})},
   {label:"مقارنة — ورق أبيض",p:P({paper:0,style:"chalktray",lay:"auto",panel:"#ffffff",title:"قبل القرار: 1200 جنيه",sub:"بعد القرار: 1650 جنيه",align:"center",angle0:16})},
   {label:"مقارنة — صورة فوق",p:P({paper:0,style:"folder",lay:"under",title:"سعر السنة اللي فاتت",sub:"وسعر النهاردة — نفس الصنف",cap:"المصدر: بيانات السوق"})}
  ]},
  {id:"recap",name:"إيه اللي حصل",items:[
   {label:"ملخص — 3 نقاط",p:P({paper:0,style:"canvas",lay:"auto",title:"إيه اللي حصل النهاردة",sub:"1) وقفة في المحطة\n2) تأخير 40 دقيقة\n3) تحويل المسار",align:"top",angle0:8})},
   {label:"تسلسل زمني",p:P({paper:0,style:"clipboard",lay:"auto",title:"من 6 الصبح لـ 9 بالليل",sub:"بداية الأزمة — قرار الإغلاق — عودة التشغيل",align:"center",angle0:12})},
   {label:"ملخص — مع صورة",p:P({paper:0,style:"mosaic",lay:"under",title:"خمس ساعات من التوقف",sub:"السبب: عطل في خط الضغط",cap:"ملخص الواقعة"})},
   {label:"ملخص — نقاط مرقمة",p:P({paper:0,style:"gridgraph",lay:"auto",panel:"#ffffff",title:"الخلاصة في 3 سطور",sub:"السبب — المتضررين — اللي جاي",align:"center",angle0:18})},
   {label:"ملخص — خلفية غامقة",p:P({paper:0,style:"perforated",lay:"auto",panel:"#151a22",ink:"#efe9dd",title:"إيه اللي حصل في الجلسة",sub:"الشاهد الأول — المستندات — التأجيل",align:"center",angle0:0})},
   {label:"ملخص — عنوان فوق الصورة",p:P({paper:0,style:"metal",lay:"over",title:"قصة يوم واحد",sub:"من الاعتقال لحد الإفراج"})}
  ]},
  {id:"warn",name:"تحذيرات وتصحيحات",items:[
   {label:"تحذير — ورق أصفر",p:P({paper:0,style:"wax",lay:"auto",panel:"#fff4d6",ink:"#5a3d00",tag:"تحذير",tagCol:"#b26a00",title:"بلاش مية الصنبور في المناطق دي",sub:"حتى إشعار تاني من الشركة",align:"center",angle0:8})},
   {label:"تصحيح — أحمر",p:P({paper:0,style:"ticket",lay:"auto",panel:"#fdecec",ink:"#7a1414",tag:"تصحيح",tagCol:"#c62828",title:"الرقم اللي نشرناه كان غلط",sub:"الصحيح 24 مش 42 — بنعتذر",align:"center",angle0:14})},
   {label:"تحذير — صورة",p:P({paper:0,style:"cork",lay:"under",tag:"تحذير",tagCol:"#b26a00",title:"إخلاء 12 وحدة سكنية",sub:"بعد تصدع في واجهة العمارة",cap:"الدفاع المدني"})},
   {label:"تصحيح — خلفية غامقة",p:P({paper:0,style:"chalk",lay:"auto",panel:"#2a1212",ink:"#f4f4f0",tag:"تصحيح",tagCol:"#ff6b6b",title:"الخبر ده مش صحيح",sub:"المصدر نفى اللي اتداول",align:"center",angle0:0})},
   {label:"تحذير — رقم كبير",p:P({paper:0,style:"wood",lay:"auto",big:1,panel:"#fff4d6",ink:"#5a3d00",title:"40°",sub:"درجة الحرارة المتوقعة بكرة",align:"center",angle0:10})},
   {label:"تحذير — مرور",p:P({paper:0,style:"badge",lay:"auto",title:"إغلاق كوبري الجلاء 3 أيام",sub:"استخدم محور صفط اللبن",align:"center",angle0:20})}
  ]},
  {id:"sports",name:"رياضة",items:[
   {label:"نتيجة مباراة",p:P({paper:0,style:"stamp",lay:"auto",big:1,title:"2 - 1",sub:"الأهلي × الزمالك — الدوري المصري",align:"center",angle0:10})},
   {label:"نتيجة — صورة",p:P({paper:0,style:"glass",lay:"under",big:1,title:"3 - 0",sub:"فوز خارج الأرض",cap:"الجولة 14"})},
   {label:"هدف — كارت سريع",p:P({paper:0,style:"tv",lay:"auto",panel:"#101820",ink:"#f2f2f2",title:"هدف في الدقيقة 89",sub:"من ضربة جزاء",align:"center",angle0:0})},
   {label:"جدول — مركز",p:P({paper:0,style:"leather",ink:"#f6efe2",lay:"auto",title:"الأهلي في المركز الأول",sub:"26 نقطة من 10 ماتشات",align:"center",angle0:16})},
   {label:"إصابة — خبر",p:P({paper:0,style:"holo",lay:"auto",panel:"#fff1f1",ink:"#7a1414",title:"غياب 6 أسابيع",sub:"إصابة في أربطة الركبة",align:"center",angle0:6})},
   {label:"مباراة — عنوان فوق الصورة",p:P({paper:0,style:"receipt",lay:"over",title:"الليلة 8 بالليل",sub:"الاستاد الدولي — بطولة أفريقيا"})}
  ]},
  {id:"econ",name:"اقتصاد",items:[
   {label:"سعر — صورة",p:P({paper:0,style:"neon",ink:"#151515",lay:"under",big:1,title:"62 جنيه",sub:"سعر كيلو اللحمة البلدى",cap:"سوق العبور النهاردة"})},
   {label:"تغيّر — أحمر",p:P({paper:0,style:"kraft",lay:"auto",big:1,panel:"#fdecec",ink:"#7a1414",title:"-8%",sub:"تراجع مؤشر العقارات",align:"center",angle0:8})},
   {label:"تغيّر — أخضر",p:P({paper:0,style:"blueprint",lay:"auto",big:1,panel:"#eef7ee",ink:"#e8f0ff",title:"+12%",sub:"نمو الصادرات غير البترولية",align:"center",angle0:12})},
   {label:"سعر الدولار",p:P({paper:0,style:"carbon",ink:"#f0f0f0",lay:"auto",big:1,title:"48.20",sub:"سعر الدولار في البنوك النهاردة",align:"center",angle0:0,panel:"#ffffff"})},
   {label:"قرار اقتصادي",p:P({paper:0,style:"postcard",lay:"auto",title:"البنك المركزي يثبّت الفائدة",sub:"على 27.25% للعائد الأساسي",align:"center",angle0:18})},
   {label:"اقتصاد — عنوان فوق الصورة",p:P({paper:0,style:"marble",lay:"over",title:"رفع أسعار الوقود الليلة",sub:"القرار يسري من 12 بالليل"})}
  ]},
  {id:"neutral",name:"محايدة لأي حاجة",items:[
   {label:"كارت أبيض بسيط",p:P({paper:0,style:"goldfoil",lay:"auto",panel:"#ffffff",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:10})},
   {label:"كارت ورق كريمي",p:P({paper:0,style:"denim",ink:"#f2f6ff",lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"center",angle0:18})},
   {label:"صورة بس",p:P({paper:0,style:"clean",lay:"auto",cap:"كابشن الصورة"})},
   {label:"صورة وعنوان تحتها",p:P({paper:0,style:"tape",lay:"under",title:"عنوان تحت الصورة",sub:"سطر توضيحي",cap:"مصدر الصورة"})},
   {label:"عنوان فوق الصورة",p:P({paper:0,style:"pin",lay:"over",title:"عنوان على الصورة",sub:"سطر توضيحي"})},
   {label:"كارت نص بس",p:P({paper:0,style:"clip",lay:"auto",title:"عنوان الكارت",sub:"سطر توضيحي قصير",align:"top",angle0:6})}
  ]},
  {id:"extra",name:"ستايلات إضافية",items:[
   {label:"سبورة وطباشير — عنوان",p:P({paper:0,style:"chalk",ink:"#f4f4f0",lay:"auto",title:"الحصة بكرة الصبح الساعة 8",sub:"ممنوع التأخير",align:"center",angle0:10})},
   {label:"نيون — رقم مضيء",p:P({paper:0,style:"neon",ink:"#151515",lay:"auto",big:1,title:"24 ساعة",sub:"خدمة العملاء شغالة على مدار اليوم",align:"center",angle0:0})},
   {label:"لوح زجاج — عنوان",p:P({paper:0,style:"glass",lay:"auto",title:"الافتتاح الرسمي الخميس الجاي",sub:"الدعوة للجمهور من 5 العصر",align:"center",angle0:12})},
   {label:"لوح خشب — خبر محلي",p:P({paper:0,style:"wood",lay:"auto",title:"ورشة النجارة في الحارة بتفتح أبوابها للشباب",sub:"تدريب مجاني 3 أيام",align:"top",angle0:14})},
   {label:"جينز — كارت شبابي",p:P({paper:0,style:"denim",ink:"#f2f6ff",lay:"auto",title:"مهرجان الموسيقى في الساحل",sub:"تذاكر من 300 جنيه",align:"center",angle0:8})},
   {label:"ورق ذهبي — جائزة",p:P({paper:0,style:"goldfoil",lay:"auto",big:1,title:"الأول",sub:"فريق الجامعة في مسابقة الروبوت",align:"center",angle0:10})},
   {label:"رخام — تصريح",p:P({paper:0,style:"marble",lay:"auto",title:"«المشروع هيتسلم قبل آخر السنة»",sub:"وزير النقل في مؤتمر صحفي",align:"center",angle0:16})},
   {label:"ألياف كربون — تقنية",p:P({paper:0,style:"carbon",ink:"#f0f0f0",lay:"auto",big:1,title:"120 ميجا",sub:"سرعة الإنترنت الجديدة في المحافظة",align:"center",angle0:6})},
   {label:"مخطط هندسي — مشروع",p:P({paper:0,style:"blueprint",ink:"#e8f0ff",lay:"auto",title:"محور جديد يربط 6 أكتوبر بالدائري",sub:"بيقلل المسافة 12 كيلومتر",align:"center",angle0:4})},
   {label:"جلد مخيط — قرار",p:P({paper:0,style:"leather",ink:"#f6efe2",lay:"auto",title:"البنك المركزي يثبّت الفائدة",sub:"على 27.25% للعائد الأساسي",align:"center",angle0:12})},
   {label:"كرافت مخيّط — إعلان",p:P({paper:0,style:"kraft",lay:"auto",title:"سوق الجمعة بيتفتح بكرة الصبح",sub:"من 7 لـ2 في ميدان الحي",align:"center",angle0:18})},
   {label:"لوح معدن — تحذير",p:P({paper:0,style:"metal",lay:"auto",tag:"تحذير",tagCol:"#e65100",title:"أمطار غزيرة على السواحل من بكرة",sub:"الأرصاد نصحت بتأجيل الرحلات البحرية",align:"center",angle0:8})},
   {label:"لوح فلين — إعلانات",p:P({paper:0,style:"cork",lay:"auto",title:"مدرسة الحي بتقبل تسجيل KG",sub:"التقديم لحد آخر الشهر",align:"top",angle0:14})},
   {label:"هولوجرام — إحصائية",p:P({paper:0,style:"holo",lay:"auto",big:1,title:"62%",sub:"من الشباب بيدفعوا أونلاين في 2026",align:"center",angle0:10})},
   {label:"برواز تلفزيون — خبر",p:P({paper:0,style:"tv",lay:"auto",title:"قرار عاجل: تعطيل الدراسة بكرة",sub:"بسبب حالة الطقس",align:"center",angle0:0})},
   {label:"فاتورة — أرقام",p:P({paper:0,style:"receipt",lay:"auto",big:1,title:"48.20",sub:"سعر الدولار في البنك الأهلي النهاردة",align:"center",angle0:2})},
   {label:"بطاقة بريدية — صورة",p:P({paper:0,style:"postcard",lay:"under",title:"كورنيش الإسكندرية بعد التطوير",sub:"افتتاح المرحلة الأولى الأسبوع الجاي",cap:"تصوير: فريق التحرير",angle0:6})},
   {label:"بج بحبل — إنجاز",p:P({paper:0,style:"badge",lay:"auto",title:"المركز الأول للفريق",sub:"في مسابقة البرمجة على مستوى الجمهورية",align:"center",angle0:12})},
   {label:"ختم بريدي — تصحيح",p:P({paper:0,style:"stamp",lay:"auto",tag:"تصحيح",tagCol:"#1a237e",title:"تصحيح لما نشرناه أمس عن أسعار البنزين",sub:"السعر الرسمي 13.75 جنيه مش 14.25",align:"center",angle0:10})},
   {label:"ختم شمع — قرار رسمي",p:P({paper:0,style:"wax",lay:"auto",title:"قرار جمهوري بتعديل لائحة الإيجار",sub:"يسري على العقود الجديدة",align:"center",angle0:8})},
   {label:"تذكرة مثقبة — فعالية",p:P({paper:0,style:"ticket",lay:"auto",title:"حفل الجمعة في دار الأوبرا",sub:"التذاكر نفدت والانتظار من 6 المسا",align:"center",angle0:6})}
  ]}
 ];

 const ALL=[];
 GROUPS.forEach(g=>g.items.forEach((it,i)=>{
  it.params=it.p;                       /* نفس المرجع، عشان أي حد يقرأ items.params يلاقيها */
  ALL.push({id:g.id+"-"+i,group:g.id,groupName:g.name,label:it.label,params:it.p});
 }));


 /* تصحيحات مقاسة على فريمات مصدّرة: أسطر بتطلع برة الورق أو تباينها ضعيف */
 const PATCH={
  "هدف — كارت سريع":{ink:"#f4f1ea"},   /* برواز تلفزيون غامق: حبر غامق كان بيضيع */
  "ألياف كربون — تقنية":{sub:""},
  "سعر الدولار":{sub:""},
  "خبر محلي — ورق أبيض":{sub:"التحويلة من فيصل"},
  "مقارنة — جدول بسيط":{sub:"7 شهور بنفس التكلفة"},
  "جدول — مركز":{sub:"26 نقطة في 10 ماتشات",ink:"#2a2118"},
  "جلد مخيط — قرار":{sub:"على 27.25%",ink:"#2a2118"},
  "سعر — صورة":{sub:""},
  "عاجل — صورة وعنوان تحتها":{sub:"الصيانة خلصت 8 بالليل"},
  "خبر — كابشن أسود":{sub:"أقصر بـ12 كيلومتر"},
  "إحصائية — صورة ورقم":{sub:""},
  "تصريح — مع صورة":{sub:"خلال جولة تفقدية"},
  "قبل وبعد — صورة ونص":{sub:"بعد: 62 جنيه"},
  "مقارنة — صورة فوق":{sub:"نفس الصنف النهاردة"},
  "ملخص — مع صورة":{sub:"عطل في خط الضغط"},
  "تحذير — صورة":{sub:"تصدع في الواجهة"},
  "نتيجة — صورة":{sub:""},
  "بطاقة بريدية — صورة":{sub:"المرحلة الأولى"}
 };
 ALL.forEach(x=>{const q=PATCH[x.label];if(q)Object.assign(x.params,q)});
 window.CARDPRESETS={groups:GROUPS,all:ALL,
  byGroup(id){return ALL.filter(x=>x.group===id)},
  count(){return ALL.length}};
})();
;
/* ==== st-prewarm.js ==== */
/* ==========================================================
   st-prewarm.js — تسخين مسبق لمجسمات 3D في وقت مفيش تفاعل
   الهدف: فتح «شخصيات 3D» ما يفكّش ملف 2.5 ميجا على الـmain thread
   وقت ما المستخدم يدوس. بنحمّل three.js + GLTFLoader + نفكّ المجسم
   الافتراضي بعد فتح التطبيق، والنتيجة بتتحفظ في window.__GLB_CACHE.
   ========================================================== */
(function(){
 if(window.__prewarmStarted)return;window.__prewarmStarted=1;
 window.__prewarmBoot=run; /* محور الأداء: البوابة بتستدعيه عند فتح تاب 3D بدل التحميل بدري */
 /* محور الأداء: البوابة بتمنع التسخين التلقائي بس، التعريفات بتفضل جاهزة عشان __prewarmBoot يشتغل عند الطلب */
 var __perfGate=!!(window.PERF&&window.PERF.prewarmOK&&!window.PERF.prewarmOK());
 const MODELS={man:"vendor/models/adult_man.glb",woman:"vendor/models/woman_slim_cast.glb",teen:"vendor/models/teen_lite.glb"};
 window.__GLB_CACHE=window.__GLB_CACHE||{};
 function script(src){return new Promise(ok=>{if(document.querySelector('script[src="'+src+'"]'))return ok(true);
  const s=document.createElement("script");s.src=src;s.onload=()=>ok(true);s.onerror=()=>ok(false);document.head.appendChild(s)})}
 function idle(fn,to){if(window.requestIdleCallback)return requestIdleCallback(fn,{timeout:to||5000});return setTimeout(fn,to||4000)}
 async function run(){
  const okT=await script("vendor/three/three.min.js");if(!okT||!window.THREE)return;
  const okG=await script("vendor/three/GLTFLoader.js");if(!okG||!THREE.GLTFLoader)return;
  const L=new THREE.GLTFLoader();
  for(const f of [MODELS.man,MODELS.woman,MODELS.teen]){
   if(window.__GLB_CACHE[f])continue;
   await new Promise(res=>{try{L.load(f,g=>{window.__GLB_CACHE[f]=g;res()},undefined,()=>res())}catch(e){res()}});
   await new Promise(r=>idle(r,2000));
  }
  try{if(window.__char3dWarmBuild){window.__char3dWarmBuild();window.__char3dWarmed=1}}catch(e){}
  window.__prewarmDone=1;
 }
 /* مش بنسخّن على شبكة موبايل مقنّنة أو لما المستخدم موفّر بيانات: 7 ميجا مجسمات مش مستاهلة
    تتحمّل قبل ما يحتاجها — نفس سياسة ffmpeg في app.js. التسخين بيحصل أول ما يفتح الشخصيات. */
 function metered(){try{const c=navigator.connection||{};return !!c.saveData||/(^|-)2g|(^|-)3g/.test(String(c.effectiveType||''))}catch(e){return false}}
 if(!__perfGate)setTimeout(()=>{if(metered())return;idle(()=>{try{run()}catch(e){}},6000)},2500);
})();
;
/* ==== render-queue.js ==== */
/* ==========================================================
   render-queue.js — طابور الرندر/التصدير
   بتحط أكتر من مهمة (WAV / إطار PNG / سلسلة إطارات PNG) وتشغّلهم
   واحد ورا التاني بحالة وتقدّم وحجم ناتج حقيقي لكل مهمة.
   ========================================================== */
const RQ={jobs:[],busy:false,el:null,stop:false,seq:0};

RQ.add=(kind,opt)=>{
 const j={id:++RQ.seq,kind,opt:opt||{},state:"queued",bytes:0,note:""};
 RQ.jobs.push(j);RQ.paint();return j;
};
RQ.wavBlob=(ab)=>{
 const ch=Math.min(2,ab.numberOfChannels),n=ab.length,bytes=n*ch*2;
 const buf=new ArrayBuffer(44+bytes),dv=new DataView(buf);
 const ws=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i))};
 const sr=ab.sampleRate;
 ws(0,"RIFF");dv.setUint32(4,36+bytes,true);ws(8,"WAVEfmt ");dv.setUint32(16,16,true);
 dv.setUint16(20,1,true);dv.setUint16(22,ch,true);dv.setUint32(24,sr,true);
 dv.setUint32(28,sr*ch*2,true);dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);
 ws(36,"data");dv.setUint32(40,bytes,true);
 const chans=[];for(let c=0;c<ch;c++)chans.push(ab.getChannelData(c));
 let o=44;
 for(let i=0;i<n;i++)for(let c=0;c<ch;c++){
  const v=Math.max(-1,Math.min(1,chans[c][i]));
  dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2;
 }
 return new Blob([buf],{type:"audio/wav"});
};
RQ.frameBlob=()=>new Promise(res=>{
 try{renderNow&&renderNow();const cv=document.getElementById("cv");
  cv.toBlob(b=>res(b),"image/png");
 }catch(e){res(null)}
});
/* إطار PNG بدقة المشروع: كانفس المعاينة بمقاس S.w*S.q (المعاينة شغالة على 0.5)،
   فالإطار المصدَّر كان بيطلع بنص دقة المشروع. بنرسم الفريم تاني على كانفس بمقاس
   المشروع الكامل بنفس دالة الرسم اللي التصدير بيستخدمها (draw بمقياس 1). */
RQ.frameFullBlob=()=>new Promise(res=>{
 try{
  renderNow&&renderNow();
  const W=Math.max(2,Math.round(S.w||1)),H=Math.max(2,Math.round(S.h||1));
  if(!RQ._fullCv)RQ._fullCv=document.createElement("canvas");
  const c=RQ._fullCv;
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}
  (window.draw||draw)(c.getContext("2d"),S.t,S.w,S.h,1);
  c.toBlob(b=>res(b),"image/png");
 }catch(e){res(null)}
});
RQ.runOne=async(j)=>{
 j.state="run";
 if(j.kind==="wav"){
  const ab=await renderAudioOffline(S.dur,48000,0);
  if(!ab)throw new Error("مفيش صوت في المشروع");
  const b=RQ.wavBlob(ab);j.bytes=b.size;j.note="WAV · "+S.dur.toFixed(1)+"ث";
  if(j.opt.download!==false)await deliverBlob(b,"wav");
 }else if(j.kind==="png"){
  const t=j.opt.t!=null?j.opt.t:S.t;
  S.t=Math.max(0,Math.min(S.dur,t));req();await new Promise(r=>setTimeout(r,60));
  const b=await RQ.frameFullBlob();if(!b)throw new Error("مقدرتش أرسم الفريم");
  j.bytes=b.size;j.note="PNG عند "+S.t.toFixed(2)+"ث";
  if(j.opt.download!==false)await deliverBlob(b,"png");
 }else if(j.kind==="pngseq"){
  const n=Math.max(1,Math.min(240,j.opt.frames||24)),fps=j.opt.fps||12;
  let total=0,ok=0;
  for(let i=0;i<n;i++){
   if(RQ.stop)break;
   S.t=Math.min(S.dur,(i/fps)%Math.max(.1,S.dur));req();
   await new Promise(r=>setTimeout(r,40));
   const b=await RQ.frameFullBlob();
   if(b){total+=b.size;ok++}
   j.bytes=total;j.note="إطارات "+ok+"/"+n;
   RQ.paint();
  }
  j.note="سلسلة "+ok+" إطار PNG · "+(total/1048576).toFixed(2)+" ميجا";
 }else throw new Error("نوع غير معروف");
 j.state="done";
 return j;
};
RQ.run=async()=>{
 if(RQ.busy)return;RQ.busy=true;RQ.stop=false;RQ.paint();
 try{
  for(const j of RQ.jobs){
   if(RQ.stop){j.state="canceled";continue}
   if(j.state!=="queued")continue;
   try{await RQ.runOne(j)}catch(e){j.state="error";j.note=String(e&&e.message||e)}
   RQ.paint();
  }
 }finally{RQ.busy=false;RQ.paint()}
};
RQ.paint=()=>{
 const el=RQ.el;if(!el)return;
 const box=el.querySelector("#rqList");if(!box)return;
 const names={wav:"صوت WAV",png:"إطار PNG",pngseq:"سلسلة إطارات"};
 box.innerHTML=RQ.jobs.map(j=>`<div class="rqrow" data-id="${j.id}" style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--ln);font-size:11.5px">
  <span style="flex:1">${names[j.kind]||j.kind} <b style="color:var(--mu);font-weight:600">${j.note||""}</b></span>
  <span style="min-width:78px;text-align:left;direction:ltr;color:${j.state==="done"?"#3fd9b4":j.state==="error"?"#ff5d8f":"var(--mu)"}">${j.state==="done"?(j.bytes/1024).toFixed(0)+" KB":j.state}</span>
 </div>`).join("")||'<p class="ds-note" style="margin:6px 0">الطابور فاضي — ضيف مهمة من فوق.</p>';
 const b=el.querySelector("#rqRun");if(b)b.textContent=RQ.busy?"شغال…":(RQ.jobs.some(j=>j.state==="queued")?"تشغيل الطابور":"تشغيل");
};
RQ.open=()=>{
 if(RQ.el&&RQ.el.style.display!=="none"){RQ.el.style.display="none";return}
 if(!RQ.el){
  const el=document.createElement("div");el.id="rqPanel";
  el.style.cssText="position:fixed;z-index:70;inset-inline-end:12px;top:70px;width:min(330px,92vw);max-height:60vh;overflow:auto;padding:10px;background:var(--p1);border:1px solid var(--ln);border-radius:10px;direction:rtl;font-size:12px;color:var(--tx);box-shadow:0 12px 40px #0008";
  el.innerHTML=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
    <b style="flex:1">طابور التصدير</b>
    <button class="ds-btn gh" id="rqX" style="flex:0 0 auto;padding:2px 8px">اقفل</button></div>
   <div class="ds-acts" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
    <button class="ds-btn" data-add="wav">+ WAV</button>
    <button class="ds-btn" data-add="png">+ إطار PNG</button>
    <button class="ds-btn" data-add="pngseq">+ سلسلة إطارات</button>
   </div>
   <div id="rqList"></div>
   <div class="ds-acts" style="margin-top:8px;display:flex;gap:6px">
    <button class="ds-btn pri" id="rqRun">تشغيل</button>
    <button class="ds-btn gh" id="rqStop">إيقاف</button>
    <button class="ds-btn gh" id="rqClear">تفضية</button>
   </div>
   <p class="ds-note">كل مهمة بتتحفظ لوحدها، والحجم المعروض هو حجم الملف الحقيقي.</p>`;
  document.body.appendChild(el);RQ.el=el;
  el.querySelector("#rqX").onclick=()=>el.style.display="none";
  el.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{
   const k=b.dataset.add;
   if(k==="pngseq")RQ.add("pngseq",{frames:24,fps:12});else RQ.add(k,{});
  });
  el.querySelector("#rqRun").onclick=()=>RQ.run();
  el.querySelector("#rqStop").onclick=()=>{RQ.stop=true};
  el.querySelector("#rqClear").onclick=()=>{RQ.jobs=RQ.jobs.filter(j=>j.state==="run");RQ.paint()};
 }
 RQ.el.style.display="";RQ.paint();
};
try{
 const mount=()=>{
  const ctl=document.getElementById("ctl")||document.getElementById("tlbar");
  if(!ctl||document.getElementById("rqBtn"))return;
  const b=document.createElement("button");b.id="rqBtn";b.className="ds-btn gh";b.title="طابور التصدير";
  b.textContent="الطابور";b.style.cssText="flex:none;font-size:11px;padding:2px 8px";
  b.onclick=()=>RQ.open();ctl.appendChild(b);
 };
 addEventListener("load",()=>setTimeout(mount,1500));setTimeout(mount,2200);
}catch(e){}
try{window.RQ=RQ}catch(e){}
try{if(window.MODS)MODS.register("rq",{label:"طابور التصدير",wake:()=>RQ.open()})}catch(e){}
;
/* ==== chime.js ==== */
/* chime.js — تنبيه صوتي هادي لما شغلة طويلة تخلص (تصدير، تحويل ffmpeg، استيراد تقيل، طابور الرندر).
   الصوت متولّد بالكامل بـ Web Audio (مفيش ملف صوت ولا مادة محمية). النجاح نغمتين رايقتين طالعتين،
   والفشل نغمة واحدة واطية نازلة، فمستحيل تتلخبط مع النجاح. الإعدادات: تشغيل/إيقاف + مستوى، متخزنة في إعدادات التطبيق.
   مش بيشتغل لو التبويب في الخلفية أو المتصفح مانع الصوت، والإشعار جوه التطبيق بيظهر زي ما هو. */
(function(){
 const K_ON="montage_chime",K_VOL="montage_chime_vol";
 const on=()=>localStorage.getItem(K_ON)!=="0";
 const vol=()=>{const v=parseFloat(localStorage.getItem(K_VOL));return isFinite(v)?Math.max(0,Math.min(1,v)):.35};
 let ctx=null,last=0;const C={played:0,skipped:0,lastKind:""};
 function tone(a,f,t0,dur,type,peak){const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(peak,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  o.connect(g);g.connect(a.destination);o.start(t0);o.stop(t0+dur+.05)}
 async function play(kind,force){
  if(!force&&!on())return false;
  if(document.hidden&&!force){C.skipped++;return false}
  const now=Date.now();if(!force&&now-last<900)return false;last=now;
  try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return false;ctx=ctx||new A();
   if(ctx.state==="suspended"){try{await ctx.resume()}catch(e){}}
   if(ctx.state!=="running"){C.skipped++;return false} // المتصفح مانع الصوت: نسكت والإشعار جوه التطبيق كفاية
   const t=ctx.currentTime+.02,p=.05+vol()*.25; // بيبدأ هادي جدا، وأعلى قيمة معتدلة
   if(kind==="fail"){tone(ctx,196,t,.55,"triangle",p*.9);tone(ctx,147,t+.18,.7,"triangle",p*.8)}
   else{tone(ctx,784,t,.5,"sine",p);tone(ctx,1047,t+.14,.8,"sine",p*.85)}
   C.played++;C.lastKind=kind;return true}catch(e){return false}}
 C.ok=()=>play("ok");C.fail=()=>play("fail");C.test=k=>play(k||"ok",true);C.on=on;C.vol=vol;
 C.set=(o,v)=>{if(o!=null)localStorage.setItem(K_ON,o?"1":"0");if(v!=null)localStorage.setItem(K_VOL,String(v))};
 const wrapAsync=(name,okFn)=>{try{const f=window[name];if(typeof f!=="function"||f.__ch)return;
  const w=async function(){const t0=performance.now();try{const r=await f.apply(this,arguments);if(okFn?okFn(performance.now()-t0,r):true)C.ok();return r}catch(e){C.fail();throw e}};w.__ch=1;window[name]=w;
  try{(0,eval)(name+"=window."+name)}catch(e){}}catch(e){console.error("chime wrap",name,e)}};
 // التصدير (فيديو وصوت)
 ["fastExport","exportWav","exportMp3","exportM4a"].forEach(n=>wrapAsync(n));
 // طابور الرندر: نغمة واحدة لما الطابور كله يخلص (نجاح لو مفيش خطأ، وإلا نغمة الفشل)
 try{if(window.RQ&&RQ.run&&!RQ.run.__ch){const r0=RQ.run;RQ.run=async function(){const had=RQ.jobs.filter(j=>j.state==="queued").length;await r0.apply(this,arguments);
  if(had){const bad=RQ.jobs.some(j=>j.state==="error");bad?C.fail():C.ok()}};RQ.run.__ch=1}}catch(e){}
 // تحويل ffmpeg: بس لو خد أكتر من ثانيتين (الصغير مش محتاج تنبيه)
 try{if(window.FFIMP&&FFIMP.transcode&&!FFIMP.transcode.__ch){const t0f=FFIMP.transcode;FFIMP.transcode=async function(){const s=performance.now();try{const r=await t0f.apply(this,arguments);if(performance.now()-s>2000)C.ok();return r}catch(e){if(performance.now()-s>2000)C.fail();throw e}};FFIMP.transcode.__ch=1}}catch(e){}
 // استيراد تقيل (أكتر من 4 ثواني)
 try{if(typeof importFiles==="function"&&!importFiles.__ch){const i0=importFiles;const w=async function(files){const s=performance.now(),n0=S.media.length;await i0.apply(this,arguments);if(performance.now()-s>4000&&S.media.length>n0)C.ok()};w.__ch=1;importFiles=w;window.importFiles=w}}catch(e){}
 // كارت الإعدادات في خصائص المشروع (لما مفيش عنصر متحدد)
 function ui(){if(typeof insp!=="function"||insp.__ch)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#chOn"))return;
   const body=`<label class="ds-lab"><input type="checkbox" id="chOn" ${on()?"checked":""}> نغمة لما التصدير والشغلات الطويلة تخلص</label>
    <label class="ds-lab">المستوى <b id="chVv">${Math.round(vol()*100)}%</b></label><input type="range" id="chV" min="0" max="1" step="0.05" value="${vol()}">
    <div class="ds-acts"><button class="ds-btn" id="chT">جرّب النجاح</button><button class="ds-btn" id="chF">جرّب الفشل</button></div>
    <p class="ds-note">النغمة بتتولّد في التطبيق (من غير ملف صوت). مبتشتغلش والتبويب في الخلفية، والفشل ليه نغمة واطية مختلفة.</p>`;
   el.insertAdjacentHTML("beforeend",DS.card({title:"تنبيه صوتي",body}));
   el.querySelector("#chOn").onchange=e=>C.set(e.target.checked,null);
   el.querySelector("#chV").oninput=e=>{C.set(null,+e.target.value);el.querySelector("#chVv").textContent=Math.round(+e.target.value*100)+"%"};
   el.querySelector("#chV").onchange=()=>C.test("ok");
   el.querySelector("#chT").onclick=()=>C.test("ok");el.querySelector("#chF").onclick=()=>C.test("fail")});
  insp.__ch=1;window.insp=insp}
 try{ui()}catch(e){console.error("chime ui",e)}
 window.CHIME=C;
 addEventListener("load",()=>{try{MODS.register("chime",{label:"تنبيه صوتي"})}catch(e){}});
})();
;
/* ==== keyhelp.js ==== */
/* keyhelp.js — مساعد مفاتيح الخدمات (Gemini حاليًا، وأي مزوّد يتضاف في PROV).
   المفاتيح بتتحفظ في متصفحك بس (localStorage) ومبتتصدّرش مع ملفات المشروع ولا بتتبعت لأي حد غير الخدمة نفسها.
   التطبيق مبيقدرش يفتح حسابات ولا يجيب مفاتيح لحد: انت اللي بتسجل وتنسخ المفتاح. */
(function(){
 const PROV={
  gemini:{name:"Gemini (جوجل)",key:"montage_gk",signup:"https://aistudio.google.com/apikey",use:"التعليق الصوتي TTS",
   steps:["دوس «سجّل بجوجل» وهيفتحلك صفحة المفاتيح في تبويب جديد.","سجّل دخول بحساب جوجل بتاعك.","دوس Create API key وانسخ المفتاح.","ارجع هنا ودوس «الصق المفتاح»."]}};
 const $=s=>document.querySelector(s);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const note=m=>{try{toast(m)}catch(e){try{console.warn(m)}catch(x){}}};
 const getK=p=>localStorage.getItem(PROV[p].key)||"";
 async function testKey(p,key){
  try{
   if(p==="gemini"){const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",{headers:{"x-goog-api-key":key}});
    if(r.ok)return{ok:true,msg:"المفتاح شغال ✓"};
    if(r.status===400||r.status===403||r.status===401)return{ok:false,msg:"المفتاح مش مقبول عند جوجل. اتأكد إنك نسخته كامل من غير مسافات، أو اعمل واحد جديد."};
    if(r.status===429)return{ok:true,msg:"المفتاح مقبول لكن الحصة المجانية خلصت دلوقتي (429). جرّب بعدين."};
    return{ok:false,msg:"رد غير متوقع من جوجل (HTTP "+r.status+")."}}
   return{ok:false,msg:"مزوّد غير معروف."}
  }catch(e){return{ok:false,msg:"مقدرتش أوصل للخدمة. اتأكد من النت (أو إن متصفحك مش مانع الطلب). "+e.message}}}
 function modal(html){let m=$("#khM");if(m)m.remove();m=document.createElement("div");m.id="khM";
  m.style.cssText="position:fixed;inset:0;z-index:200;background:#000a;display:flex;align-items:center;justify-content:center;direction:rtl";
  m.innerHTML=`<div style="background:#1d1e22;border:1px solid #ffffff22;border-radius:14px;max-width:560px;width:94%;max-height:90vh;overflow:auto;padding:16px;color:#eee;font-size:13px;line-height:1.7"><div style="display:flex;align-items:center"><b style="font-size:15px">${html.title}</b><button id="khX" style="margin-inline-start:auto">إغلاق ✕</button></div>${html.body}</div>`;
  document.body.appendChild(m);$("#khX").onclick=()=>m.remove();m.addEventListener("mousedown",e=>{if(e.target===m)m.remove()});return m}
 function provCard(p){const P=PROV[p],has=!!getK(p);
  return `<div class="khp" data-p="${p}" style="border:1px solid #ffffff1f;border-radius:10px;padding:10px;margin:10px 0">
   <b>${P.name}</b> <span style="color:var(--mu);font-size:11px">— ${P.use}</span> <span class="khst" style="float:left;font-size:11px;color:${has?"#34d399":"#aaa"}">${has?"محفوظ ✓":"مفيش مفتاح"}</span>
   <ol style="margin:6px 18px 6px 0;padding:0;font-size:12px">${P.steps.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="khS">سجّل بجوجل</button><button class="khP" style="font-weight:700;background:#ffc442;color:#111;padding:6px 14px">الصق المفتاح</button><button class="khT">اختبر المفتاح</button><button class="khD">امسح</button></div>
   <input class="khI" type="password" autocomplete="off" placeholder="أو الصق المفتاح هنا" style="width:100%;margin-top:6px">
   <div class="khR" style="margin-top:4px;font-size:12px;min-height:18px"></div></div>`}
 function openKeys(){
  const m=modal({title:"مفاتيح الخدمات",body:`<div style="color:var(--mu);font-size:12px">التطبيق <b>مبيقدرش يعمل حسابات ولا يجيب مفاتيح لحد</b>. إنت اللي بتسجل بحسابك وتنسخ المفتاح. المفتاح بيتحفظ في متصفحك بس، ومبيتصدّرش مع المشروع.</div>`+provCard("gemini")});
  m.querySelectorAll(".khp").forEach(box=>{const p=box.dataset.p,R=box.querySelector(".khR"),I=box.querySelector(".khI"),st=box.querySelector(".khst");
   const say=(t,ok)=>{R.textContent=t;R.style.color=ok===true?"#34d399":ok===false?"#f87171":"#ccc"};
   const refresh=()=>{const h=!!getK(p);st.textContent=h?"محفوظ ✓":"مفيش مفتاح";st.style.color=h?"#34d399":"#aaa"};
   const saveTest=async k=>{k=(k||"").trim();if(!k){say("مفيش مفتاح اتلصق.",false);return}I.value="";localStorage.setItem(PROV[p].key,k);refresh();say("بختبر المفتاح…");const r=await testKey(p,k);say(r.msg,r.ok);if(!r.ok){localStorage.removeItem(PROV[p].key);refresh()}};
   box.querySelector(".khS").onclick=()=>{window.open(PROV[p].signup,"_blank","noopener,noreferrer");say("اتفتحت صفحة التسجيل في تبويب جديد. بعد ما تنسخ المفتاح ارجع هنا ودوس «الصق المفتاح».")};
   box.querySelector(".khP").onclick=async()=>{try{const t=await navigator.clipboard.readText();await saveTest(t)}catch(e){say("المتصفح منعني أقرا الحافظة. الصق المفتاح في الخانة اللي تحت وهيتختبر.",false);I.focus()}};
   I.addEventListener("paste",e=>{const t=(e.clipboardData||window.clipboardData).getData("text");e.preventDefault();saveTest(t)});
   I.addEventListener("keydown",e=>{if(e.key==="Enter")saveTest(I.value)});
   box.querySelector(".khT").onclick=async()=>{const k=getK(p);if(!k){say("مفيش مفتاح محفوظ.",false);return}say("بختبر المفتاح…");const r=await testKey(p,k);say(r.msg,r.ok)};
   box.querySelector(".khD").onclick=()=>{localStorage.removeItem(PROV[p].key);refresh();say("اتمسح المفتاح من متصفحك.")}})}
 // كارت في خصائص المشروع (لما مفيش عنصر متحدد)
 function ui(){if(typeof insp!=="function"||insp.__kh)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#khOpen"))return;
   el.insertAdjacentHTML("beforeend",DS.card({title:"مفاتيح وخدمات خارجية",body:`<div class="ds-acts"><button class="ds-btn" id="khOpen">مفاتيح الخدمات</button></div><p class="ds-note">اختيارية. الباقي شغال محلي من غيرها. المفاتيح في متصفحك بس.</p>`}));
   el.querySelector("#khOpen").onclick=openKeys});
  insp.__kh=1;window.insp=insp}
 try{ui()}catch(e){console.error("keyhelp ui",e)}
 try{localStorage.removeItem("montage_agnes_k")}catch(e){}
 window.KEYHELP={openKeys,testKey,PROV};
 addEventListener("load",()=>{try{MODS.register("keyhelp",{label:"مفاتيح الخدمات"})}catch(e){}});
})();
;
/* ==== lumakey.js ==== */
/* lumakey.js — مفتاح سطوع: بيشيل الخلفية السودا (أو الغامقة) من لوجو أو صورة بدل مفتاح اللون الأخضر.
   بيشتغل مع نفس خانة «إزالة الخلفية»: اختار النوع «سطوع». الشفافية بتتحسب من أعلى قناة لون في كل بكسل. */
(function(){
 if(typeof chroma!=="function"||chroma.__lk)return;
 const orig=chroma;
 const w=function(x,W,H,col,tol,soft){
  if(col!=="luma")return orig.apply(this,arguments);
  const d=x.getImageData(0,0,W,H),a=d.data,lo=Math.max(0,(tol==null?.35:tol)*30),sp=Math.max(1,255-lo);
  for(let i=0;i<a.length;i+=4){const m=Math.max(a[i],a[i+1],a[i+2]);const al=Math.pow(Math.max(0,Math.min(1,(m-lo)/sp)),1.1);a[i+3]=Math.round(a[i+3]*al)}
  x.putImageData(d,0,0)};
 w.__lk=1;chroma=w;window.chroma=w;
 function ui(){if(typeof insp!=="function"||insp.__lk)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type!=="media"||!c.p.key)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#lkMode"))return;
   const ck=el.querySelector("#ck");if(!ck)return;const host=ck.closest("label");if(!host)return;
   host.insertAdjacentHTML("afterend",`<label style="display:block;margin:4px 0">نوع المفتاح <select id="lkMode" style="width:auto"><option value="c">لون (أخضر وغيره)</option><option value="l" ${c.p.keyCol==="luma"?"selected":""}>سطوع (خلفية سودا)</option></select></label>`);
   el.querySelector("#lkMode").onchange=e=>{snap();if(e.target.value==="l")c.p.keyCol="luma";else if(c.p.keyCol==="luma")c.p.keyCol="#00ff00";req();insp()}});
  insp.__lk=1;window.insp=insp}
 try{ui()}catch(e){console.error("lumakey ui",e)}
 window.LUMAKEY=true;
 addEventListener("load",()=>{try{MODS.register("lumakey",{label:"مفتاح سطوع"})}catch(e){}});
})();
;
/* ==== ckey.js ==== */
/* ckey.js — مفتاح كروما محسّن (Chroma Key 2): كشف تلقائي للون الخلفية، حواف ناعمة، choke، شيل انعكاس اللون (despill)،
   وتنضيف ألوان الحواف. بيشتغل فوق نفس خانة «إزالة الخلفية». المشاريع القديمة (من غير keyMode) بتفضل على المفتاح الكلاسيك زي ما هي. */
(function(){
 if(typeof chroma!=="function"||chroma.__ck2)return;
 const orig=chroma;
 const cbcr=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b];
 const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const toHex=c=>"#"+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
 const cache=new WeakMap();
 /* كشف لون الخلفية: عينات من الحواف الخارجية، أكتر مجموعة لونية مشبعة. بترجع {col:[r,g,b], tol, ok} */
 function detect(a,w,h,seed){
  const bw=Math.max(2,Math.round(Math.min(w,h)*.05)),step=Math.max(1,Math.round(Math.max(w,h)/160));
  const bins=new Map(),pts=[];
  const add=(x,y)=>{const i=(y*w+x)*4;if(a[i+3]<200)return;const r=a[i],g=a[i+1],b=a[i+2],[cb,cr]=cbcr(r,g,b);const s=Math.hypot(cb,cr);if(s<22)return;
   const k=Math.round(cb/10)+","+Math.round(cr/10);let o=bins.get(k);if(!o){o={n:0,r:0,g:0,b:0};bins.set(k,o)}o.n++;o.r+=r;o.g+=g;o.b+=b;pts.push([x,y,cb,cr])};
  for(let y=0;y<h;y+=step){for(let x=0;x<bw;x+=step)add(x,y);for(let x=w-bw;x<w;x+=step)add(x,y)}
  for(let x=bw;x<w-bw;x+=step){for(let y=0;y<bw;y+=step)add(x,y);for(let y=h-bw;y<h;y+=step)add(x,y)}
  if(seed){return tune(a,w,h,seed,pts)}
  let best=null;bins.forEach(o=>{if(!best||o.n>best.n)best=o});
  const total=Math.max(1,(Math.ceil(h/step)*Math.ceil(bw/step)*2+Math.ceil(w/step)*Math.ceil(bw/step)*2));
  if(!best||best.n<total*.12)return{ok:false};
  const col0=[best.r/best.n,best.g/best.n,best.b/best.n];
  const r=tune(a,w,h,col0,pts);r.conf=best.n/total;return r;
 }
 /* ضبط تلقائي: يلاقي مركز عنقود لون المفتاح في الصورة كلها وأول «وادي» بعده في توزيع المسافات، منه الحساسية */
 function tune(a,w,h,seed,pts){
  const st=Math.max(1,Math.round(Math.sqrt(w*h/20000))),[scb,scr]=cbcr(seed[0],seed[1],seed[2]);
  let sr=0,sg=0,sb=0,n=0;const H=new Float32Array(64);let tot=0;
  for(let y=0;y<h;y+=st)for(let x=0;x<w;x+=st){const i=(y*w+x)*4;if(a[i+3]<200)continue;const [cb,cr]=cbcr(a[i],a[i+1],a[i+2]),d=Math.hypot(cb-scb,cr-scr);
   if(d<18){sr+=a[i];sg+=a[i+1];sb+=a[i+2];n++}if(d<128){H[Math.floor(d/2)]++;tot++}}
  const col=n>20?[sr/n,sg/n,sb/n]:seed.slice();
  let pk=0;for(let i=0;i<8;i++)if(H[i]>H[pk])pk=i;
  let v=pk;const lim=Math.max(2,H[pk]*.06);
  for(let i=pk+1;i<62;i++){if(H[i]<=lim&&H[i+1]<=lim){v=i;break}v=i}
  let tol=(v+1)*2*.9;
  if(pts&&pts.length){const ds=pts.map(p=>Math.hypot(p[2]-scb,p[3]-scr)).filter(d=>d<60).sort((x,y)=>x-y);if(ds.length)tol=Math.max(tol,ds[Math.floor(ds.length*.9)]*1.2+4)}
  return{ok:n>20,col,tol:Math.max(14,Math.min(70,tol)),conf:n/Math.max(1,tot)};
 }
 function boxBlur(src,w,h,r,tmp){ // blur أفقي ورأسي
  if(r<1)return src;const out=new Float32Array(w*h),t=tmp||new Float32Array(w*h),n=2*r+1;
  for(let y=0;y<h;y++){let s=0,o=y*w;for(let x=-r;x<=r;x++)s+=src[o+Math.min(w-1,Math.max(0,x))];
   for(let x=0;x<w;x++){t[o+x]=s/n;s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)]}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[Math.min(h-1,Math.max(0,y))*w+x];
   for(let y=0;y<h;y++){out[y*w+x]=s/n;s+=t[Math.min(h-1,y+r+1)*w+x]-t[Math.max(0,y-r)*w+x]}}
  return out;
 }
 function erode(src,w,h,r){ // أقل قيمة في نافذة (شيل بكسلات الحافة والنقط الشاردة)
  if(r<1)return src;const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=1;const a=Math.max(0,x-r),b=Math.min(w-1,x+r);for(let k=a;k<=b;k++){const v=src[y*w+k];if(v<m)m=v}t[y*w+x]=m}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=1;const a=Math.max(0,y-r),b=Math.min(h-1,y+r);for(let k=a;k<=b;k++){const v=t[k*w+x];if(v<m)m=v}o[y*w+x]=m}
  return o;
 }
 const sstep=(a,b,x)=>{if(b<=a)return x>=a?1:0;const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
 function key2(x,w,h,col,tol,soft,P){
  const mode=P.keyMode,d=x.getImageData(0,0,w,h),a=d.data,sc=Math.max(1,w/1280);
  let kc,T,sf;
  if(mode==="auto"){
   let st=cache.get(P);const seed=P.keyPick?hex(P.keyPick):null;const det=detect(a,w,h,seed);
   if(det.ok){ if(!st)st={col:det.col.slice(),tol:det.tol};else{for(let i=0;i<3;i++)st.col[i]+=(det.col[i]-st.col[i])*.25;st.tol+=(det.tol-st.tol)*.25}st.ok=true}
   else if(!st)st={col:seed||hex(P.keyCol||"#00ff00"),tol:40,ok:false};
   cache.set(P,st);P.__kfound=toHex(st.col);P.__kok=st.ok;
   kc=st.col;T=st.tol;sf=Math.max(18,T*.8);
  }else{kc=hex(col||"#00ff00");T=(tol==null?.35:tol)*180*.8;sf=Math.max(1,(soft==null?.15:soft)*180)}
  const [kcb,kcr]=cbcr(kc[0],kc[1],kc[2]),kl=Math.hypot(kcb,kcr)||1,ux=kcb/kl,uy=kcr/kl;
  const N=w*h;let al=new Float32Array(N);
  for(let p=0,i=0;p<N;p++,i+=4){
   const r=a[i],g=a[i+1],b=a[i+2],[cb,cr]=cbcr(r,g,b);
   // مسافة اللون بس (من غير السطوع) + عقوبة لو البكسل مش في نفس اتجاه لون المفتاح
   const dd=Math.hypot(cb-kcb,cr-kcr);
   al[p]=sstep(T,T+sf,dd)*(a[i+3]/255);
  }
  const ch=Math.round((P.keyChoke??0)*sc),fe=Math.round((P.keyFeather??0)*sc);
  if(ch>0)al=erode(al,w,h,ch);
  if(fe>0)al=boxBlur(al,w,h,fe);
  // تثبيت: قيم قريبة من 0/1 بتتثبت عشان مفيش هالة ولا فتحات صغيرة
  for(let p=0;p<N;p++){const v=al[p];al[p]=v<.04?0:v>.96?1:v}
  const sp=P.keySpill??(mode==='auto'?Math.min(1,.5+kl/120):.8),ed=P.keyEdge??1;
  for(let p=0,i=0;p<N;p++,i+=4){
   const A=al[p];
   if(A<=0){a[i+3]=0;continue}
   let r=a[i],g=a[i+1],b=a[i+2];
   if(A<1&&ed>0){ // فك امتزاج لون الخلفية من البكسل نصف الشفاف
    const k=ed*(1-A),Y0=.299*r+.587*g+.114*b,[cb0,cr0]=cbcr(r,g,b);
    const ncb=(cb0-k*kcb)/(1-k),ncr=(cr0-k*kcr)/(1-k); // فك الامتزاج في الكروما بس، السطوع زي ما هو (أأمن مع الإضاءة غير المنتظمة)
    r=Math.max(0,Math.min(255,Y0+1.402*ncr));g=Math.max(0,Math.min(255,Y0-.344136*ncb-.714136*ncr));b=Math.max(0,Math.min(255,Y0+1.772*ncb));
   }
   if(sp>0){ // despill: شيل مكوّن لون المفتاح من الكروما (السطوع ثابت)
    const Y=.299*r+.587*g+.114*b,[cb,cr]=cbcr(r,g,b),s=cb*ux+cr*uy,m=Math.hypot(cb,cr)||1;
    if(s>0){const cosA=s/m,wgt=sstep(.35,.8,cosA)*sp,ncb=cb-ux*s*wgt,ncr=cr-uy*s*wgt;
     r=Y+1.402*ncr;g=Y-.344136*ncb-.714136*ncr;b=Y+1.772*ncb}
    r=Math.max(0,Math.min(255,r));g=Math.max(0,Math.min(255,g));b=Math.max(0,Math.min(255,b));
   }
   a[i]=r;a[i+1]=g;a[i+2]=b;a[i+3]=Math.round(255*A);
  }
  x.putImageData(d,0,0);
 }
 const w2=function(x,W,H,col,tol,soft,P){
  if(P&&col!=="luma"&&(P.keyMode==="auto"||P.keyMode==="manual"))return key2(x,W,H,col,tol,soft,P);
  return orig.apply(this,arguments)};
 w2.__ck2=1;w2.__lk=orig.__lk;chroma=w2;window.chroma=w2;window.CKEY={detect,key2,cbcr};
 function ui(){if(typeof insp!=="function"||insp.__ck2)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type!=="media"||!c.p.key||c.p.keyCol==="luma")return;const el=document.querySelector("#insp");if(!el||el.querySelector("#ckMode"))return;
   const ck=el.querySelector("#ck");if(!ck)return;const host=ck.closest("label");if(!host)return;const P=c.p,m=P.keyMode||"classic";
   const sl=(k,lab,mn,mx,st,df)=>`<label>${lab}</label><input type="range" min="${mn}" max="${mx}" step="${st}" data-ck="${k}" value="${P[k]??df}">`;
   let h=`<div id="ckbox" style="border:1px solid #444;border-radius:8px;padding:6px;margin:4px 0"><label style="display:block">وضع الكروما <select id="ckMode" style="width:auto"><option value="classic" ${m==="classic"?"selected":""}>كلاسيك (القديم)</option><option value="auto" ${m==="auto"?"selected":""}>تلقائي (يكتشف اللون)</option><option value="manual" ${m==="manual"?"selected":""}>يدوي متقدم</option></select></label>`;
   if(m==="auto")h+=`<div style="margin:4px 0"><label>لون تختاره (اختياري، أي لون)</label><input type="color" data-ck="keyPick" value="${P.keyPick||P.__kfound||"#00ff00"}"> ${window.EyeDropper?'<button id="ckEye" class="btn">التقط من الشاشة</button>':""} <button id="ckClr" class="btn">اكتشاف من الحواف</button><br>اللون اللي اتكشف: <span id="ckSw" style="display:inline-block;width:18px;height:18px;vertical-align:middle;border:1px solid #888;background:${P.__kfound||"#888"}"></span> <small>${P.__kok===false?"مش لاقي خلفية واضحة على الحواف، استخدم اليدوي":"من حواف الصورة"}</small></div>`;
   if(m==="auto"||m==="manual"){
    if(m==="manual")h+=`<label>لون الخلفية</label><input type="color" data-ck="keyCol" value="${P.keyCol||"#00ff00"}"> ${window.EyeDropper?'<button id="ckEye" class="btn">التقط من الشاشة</button>':""}<br><button id="ckDet" class="btn">كشف تلقائي للون</button>`+sl("keyTol","الحساسية (tolerance)",.05,.9,.01,.35)+sl("keySoft","النعومة (softness)",0,.5,.01,.15);
    h+=sl("keyChoke","تقليص الحافة (choke) بكسل",0,6,1,0)+sl("keyFeather","تنعيم الحافة (feather) بكسل",0,6,1,0)+sl("keySpill","شيل انعكاس اللون (despill)",0,1,.05,.8)+sl("keyEdge","تنضيف ألوان الحافة",0,1,.05,1)}
   h+="</div>";host.insertAdjacentHTML("afterend",h);
   el.querySelector("#ckMode").onchange=e=>{snap();const v=e.target.value;if(v==="classic")delete P.keyMode;else{P.keyMode=v;if(v==="auto")cache.delete(P)}req();insp()};
   el.querySelectorAll("[data-ck]").forEach(i=>{i.oninput=()=>{P[i.dataset.ck]=i.type==="color"?i.value:parseFloat(i.value);if(i.dataset.ck==="keyPick")cache.delete(P);req()};i.onchange=()=>snap()});
   const det=el.querySelector("#ckDet");if(det)det.onclick=()=>{snap();P.keyMode="auto";cache.delete(P);req();setTimeout(()=>{if(P.__kok&&P.__kfound){P.keyCol=P.__kfound}P.keyMode="manual";req();insp()},150)};
   const ey=el.querySelector("#ckEye");if(ey)ey.onclick=async()=>{try{const r=await new EyeDropper().open();snap();if(P.keyMode==="auto"){P.keyPick=r.sRGBHex;cache.delete(P)}else P.keyCol=r.sRGBHex;req();insp()}catch(e){}};
   const cl=el.querySelector("#ckClr");if(cl)cl.onclick=()=>{snap();delete P.keyPick;cache.delete(P);req();insp()};
  });
  insp.__ck2=1;window.insp=insp}
 try{ui()}catch(e){console.error("ckey ui",e)}
 addEventListener("load",()=>{try{MODS.register("ckey2",{label:"كروما محسّن"})}catch(e){}});
 window.CKEY2=true;
})();
;
/* ==== efx.js ==== */
/* efx.js — تأثيرات العناصر (كود أصلي، نسخة واحدة): مرايا/انعكاس، توهج، ظل، أثر حركة، glitch، موجة.
   اختيارية لكل عنصر (نص/صور/فيديو/مشهد ستيكمان كامل/بروبس/لوجو)، كل تأثير له تحكماته. بتشتغل في المعاينة والتصدير بنفس الدالة.
   المعادلات والعشوائية بذرة ثابتة، فنفس الفريم بيطلع نفس الشكل. */
(function(){
 if(window.EFX||typeof drawClip!=="function")return;
 const orig=drawClip;
 const SPEC={
  mirror:{n:"مرايا / انعكاس",d:{axis:"h",oy:.8,ox:.5,str:.55,fade:.7,rip:0,amp:.012,freq:40,sp:2},
   c:[["axis","اتجاه المرايا",{h:"أفقي (تحت خط)",v:"رأسي (جنب خط)"}],["oy","نقطة الأصل رأسي",0,1,.01],["ox","نقطة الأصل أفقي",0,1,.01],["str","قوة الانعكاس",0,1,.01],["fade","تلاشي الانعكاس",0,1,.01],["rip","موجة مية (تأثير البحر)",0,1,.01],["amp","ارتفاع الموجة",0,.05,.001],["freq","كثافة الموجة",5,120,1],["sp","سرعة الموجة",0,8,.1]]},
  glow:{n:"توهج",d:{str:.8,r:24},c:[["str","القوة",0,2,.05],["r","نصف القطر",2,80,1]]},
  shadow:{n:"ظل ساقط",d:{str:.5,dist:24,ang:60,r:12},c:[["str","القوة",0,1,.01],["dist","المسافة",0,120,1],["ang","الزاوية °",0,360,1],["r","نعومة",0,60,1]]},
  trail:{n:"أثر حركة",d:{n:5,str:.5,dt:.05},c:[["n","عدد النسخ",1,8,1],["str","القوة",0,1,.01],["dt","التباعد (ث)",.01,.2,.005]]},
  glitch:{n:"جليتش",d:{str:.5,sp:6,split:.012},c:[["str","القوة",0,1,.01],["sp","سرعة التغيّر",1,24,1],["split","فصل الألوان",0,.04,.001]]},
  edge:{n:"حواف",d:{side:"out",th:10,col:"#ffd400",col2:"",op:1,join:"round",glow:0,glowR:18,glowCol:"",bev:0,bevD:12,bevAng:135},
   c:[["side","مكان الحافة",{out:"خارجية",in:"داخلية",mid:"وسط"}],["th","السمك",0,60,.5],["col","اللون","color"],["col2","لون تدرج (اختياري)","color"],["op","الشفافية",0,1,.01],
      ["join","شكل الوصلة",{round:"مدور",miter:"حاد",bevel:"مشطوف"}],["glow","توهج حول الحافة",0,1,.01],["glowR","نصف قطر التوهج",2,60,1],
      ["glowCol","لون التوهج (اختياري)","color"],["bev","بروز 3D",0,1,.01],["bevD","عمق البروز (بكسل)",0,60,1],["bevAng","اتجاه الإضاءة °",0,360,1]]},
  wave:{n:"موجة",d:{amp:.015,freq:30,sp:3,dir:"h"},c:[["dir","الاتجاه",{h:"أفقي",v:"رأسي"}],["amp","الارتفاع",0,.08,.001],["freq","الكثافة",3,100,1],["sp","السرعة",0,10,.1]]}
 };
 const pool=[];
 function cvs(w,h){let c=pool.pop();if(!c)c=document.createElement("canvas");c.width=w;c.height=h;return c}
 function free(c){pool.push(c)}
 const rnd=s=>{const x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)};
 function strips(dst,src,w,h,amp,freq,sp,t,vertical,k){ // موجة: شرائح بتتزحزح بجيب
  const x=dst.getContext("2d"),st=2;
  if(!vertical){for(let y=0;y<h;y+=st){const dx=Math.sin(y/h*freq+t*sp)*amp*w*(k==null?1:k(y));x.drawImage(src,0,y,w,st,dx,y,w,st)}}
  else{for(let xx=0;xx<w;xx+=st){const dy=Math.sin(xx/w*freq+t*sp)*amp*h;x.drawImage(src,xx,0,st,h,xx,dy,st,h)}}
 }
 function render(ctx,c,t,w,h,dt,E,base){
  const BEHIND=[];
  const raw=document.createElement("canvas");// خلفية شفافة للعنصر لوحده
  const draw1=(tt)=>{const o=cvs(w,h),x=o.getContext("2d");const p0=c.p;c.p=Object.assign({},p0,{efx:null});try{orig(x,c,tt,w,h,dt)}finally{c.p=p0}return o};
  const o0=draw1(t);const sec=[];
  let cur=o0;
  // ترتيب: wave/glitch يغيّروا شكل العنصر الأساسي، ثم مرايا/ظل/توهج/أثر
  if(E.wave&&E.wave.on){const W=E.wave,n=cvs(w,h);strips(n,cur,w,h,W.amp,W.freq,W.sp,t,W.dir==="v");sec.push(cur);cur=n}
  if(E.glitch&&E.glitch.on){const G=E.glitch,n=cvs(w,h),x=n.getContext("2d"),ts=Math.floor(t*G.sp);
   const sh=6+Math.floor(rnd(ts)*10);
   x.globalCompositeOperation="source-over";
   for(let i=0;i<sh;i++){const y=Math.floor(rnd(ts*13+i)*h),hh=Math.floor(4+rnd(ts*7+i)*h*.06*G.str*2),on=rnd(ts*5+i)<.45+G.str*.3;const dx=on?(rnd(ts*3+i)-.5)*w*.1*G.str:0;x.drawImage(cur,0,y,w,hh,dx,y,w,hh)}
   const rest=cvs(w,h),rx=rest.getContext("2d");rx.drawImage(cur,0,0);
   // الأجزاء الغير مزحزحة + فصل قنوات اللون
   x.globalCompositeOperation="destination-over";x.drawImage(cur,0,0);x.globalCompositeOperation="source-over";
   const sp=G.split*w*G.str*(.5+rnd(ts));
   if(sp>.5){const tint=(col,dx)=>{const q=cvs(w,h),qx=q.getContext("2d");qx.drawImage(n,0,0);qx.globalCompositeOperation="source-in";qx.fillStyle=col;qx.fillRect(0,0,w,h);return q};
    const r=tint("#ff0040"),b=tint("#00e5ff");x.save();x.globalCompositeOperation="lighter";x.globalAlpha=.55*G.str;x.drawImage(r,sp,0);x.drawImage(b,-sp,0);x.restore();free(r);free(b)}
   free(rest);sec.push(cur);cur=n}
  // خلفية الانعكاس تحت العنصر
  if(E.mirror&&E.mirror.on){const M=E.mirror,m=cvs(w,h),mx=m.getContext("2d");
   if(M.axis==="v"){const ox=M.ox*w;mx.save();mx.translate(ox,0);mx.scale(-1,1);mx.translate(-ox,0);mx.drawImage(cur,0,0);mx.restore()}
   else{const oy=M.oy*h;mx.save();mx.translate(0,oy);mx.scale(1,-1);mx.translate(0,-oy);mx.drawImage(cur,0,0);mx.restore()}
   let mm=m;
   if(M.rip>0){const r2=cvs(w,h);strips(r2,m,w,h,M.amp*M.rip*3,M.freq,M.sp,t,M.axis==="v",y=>{const d=M.axis==="v"?1:Math.max(0,(y-M.oy*h)/h)*3+.3;return d});mm=r2;free(m)}
   // تلاشي بعيد عن خط المرايا + قصّ الجزء اللي قبل الخط
   const mk=mm.getContext("2d");mk.globalCompositeOperation="destination-in";
   if(M.axis==="v"){const ox=M.ox*w,g=mk.createLinearGradient(ox,0,ox+(w-ox)*(1-M.fade*.9)+1,0);g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,"+(1-M.fade)+")");mk.fillStyle=g;mk.fillRect(ox,0,w-ox,h)}
   else{const oy=M.oy*h,g=mk.createLinearGradient(0,oy,0,h);g.addColorStop(0,"rgba(0,0,0,1)");g.addColorStop(1,"rgba(0,0,0,"+(1-M.fade)+")");mk.fillStyle=g;mk.fillRect(0,oy,w,h-oy)}
   ctx.save();ctx.globalAlpha*=M.str;ctx.drawImage(mm,0,0,w,h);ctx.restore();free(mm)}
  if(E.shadow&&E.shadow.on){const S=E.shadow,a=S.ang*Math.PI/180,q=cvs(w,h),qx=q.getContext("2d");qx.drawImage(cur,0,0);qx.globalCompositeOperation="source-in";qx.fillStyle="#000";qx.fillRect(0,0,w,h);
   ctx.save();ctx.globalAlpha*=S.str;ctx.filter="blur("+(S.r*w/1080)+"px)";ctx.drawImage(q,Math.cos(a)*S.dist*w/1080,Math.sin(a)*S.dist*w/1080,w,h);ctx.restore();free(q)}
  if(E.trail&&E.trail.on){const T=E.trail;for(let i=T.n;i>=1;i--){const tt=t-i*T.dt,q=draw1(Math.max(c.start,tt));ctx.save();ctx.globalAlpha*=T.str*(1-i/(T.n+1))*.8;ctx.drawImage(q,0,0,w,h);ctx.restore();free(q)}}
  if(E.glow&&E.glow.on){const G=E.glow;ctx.save();ctx.globalCompositeOperation="lighter";ctx.filter="blur("+(G.r*w/1080)+"px) brightness(1.3)";ctx.globalAlpha*=Math.min(1,G.str);ctx.drawImage(cur,0,0,w,h);if(G.str>1){ctx.globalAlpha=G.str-1;ctx.drawImage(cur,0,0,w,h)}ctx.restore()}
  ctx.drawImage(cur,0,0,w,h);
  for(const [gq,ga] of BEHIND){ctx.save();ctx.globalCompositeOperation="lighter";ctx.globalAlpha*=ga;ctx.drawImage(gq,0,0,w,h);ctx.restore();free(gq)}
  /* حواف: حد خارجي/داخلي/وسط حول حدود ألفا العنصر (بعد الماسك)، بلون أو تدرج،
     مع توهج وبروز 3D. صفر سمك = مفيش أي رسم ولا أي حساب زيادة. */
  if(E.edge&&E.edge.on){
   const V=E.edge,th=+V.th||0;
   if(th>0.05){
    const solid=(src,col)=>{const q=cvs(w,h),x=q.getContext("2d");x.drawImage(src,0,0);x.globalCompositeOperation="source-in";x.fillStyle=col;x.fillRect(0,0,w,h);return q};
    const dil=(src,t)=>{const q=cvs(w,h),x=q.getContext("2d");const n=Math.max(8,Math.round(t*2));
     for(let i=0;i<n;i++){const a=i/n*Math.PI*2;x.drawImage(src,Math.cos(a)*t,Math.sin(a)*t)}x.drawImage(src,0,0);return q};
    const ero=(src,t)=>{const q=cvs(w,h),x=q.getContext("2d");x.drawImage(src,0,0);x.globalCompositeOperation="destination-in";const n=Math.max(8,Math.round(t*2));
     for(let i=0;i<n;i++){const a=i/n*Math.PI*2;x.drawImage(src,Math.cos(a)*t,Math.sin(a)*t)}return q};
    const sil=solid(cur,"#fff");
    const paint=(q)=>{ // لون أو تدرج
     const x=q.getContext("2d");x.globalCompositeOperation="source-in";
     if(V.col2&&String(V.col2).trim()){const a=(+V.bevAng||135)*Math.PI/180,g=x.createLinearGradient(w/2-Math.cos(a)*w*.6,h/2-Math.sin(a)*h*.6,w/2+Math.cos(a)*w*.6,h/2+Math.sin(a)*h*.6);
      g.addColorStop(0,V.col||"#fff");g.addColorStop(1,V.col2);x.fillStyle=g}
     else x.fillStyle=V.col||"#fff";
     x.fillRect(0,0,w,h)};
    let ring;
    if(V.side==="in"){const e=ero(sil,th);ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(sil,0,0);rx.globalCompositeOperation="destination-out";rx.drawImage(e,0,0);free(e)}
    else if(V.side==="mid"){const hf=th/2;const d=dil(sil,hf),e=ero(sil,hf),a=cvs(w,h),ax=a.getContext("2d");
     ax.drawImage(d,0,0);ax.globalCompositeOperation="destination-out";ax.drawImage(sil,0,0);free(d);
     const b=cvs(w,h),bx=b.getContext("2d");bx.drawImage(sil,0,0);bx.globalCompositeOperation="destination-out";bx.drawImage(e,0,0);free(e);
     ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(a,0,0);rx.drawImage(b,0,0);free(a);free(b)}
    else{const d=dil(sil,th);ring=cvs(w,h);const rx=ring.getContext("2d");rx.drawImage(d,0,0);rx.globalCompositeOperation="destination-out";rx.drawImage(sil,0,0);free(d)}
    paint(ring);
    // توهج: نفس الحلقة مبلورة ورا العنصر
    if((+V.glow||0)>0){const gg=cvs(w,h),gx=gg.getContext("2d");gx.filter="blur("+Math.max(1,(+V.glowR||18)*w/1080)+"px)";gx.drawImage(ring,0,0);gx.filter="none";
     if(V.glowCol&&String(V.glowCol).trim()){gx.globalCompositeOperation="source-in";gx.fillStyle=V.glowCol;gx.fillRect(0,0,w,h)}
     BEHIND.push([gg,Math.min(1,+V.glow)])}
    // بروز 3D: لمعة على اتجاه الإضاءة وظل على العكس، جوّه حدود الحلقة
    if((+V.bev||0)>0){const b=Math.max(1,(+V.bev||0)*(+V.bevD||th)),a=(+V.bevAng||135)*Math.PI/180,dx=Math.cos(a)*b,dy=-Math.sin(a)*b;
     const lit=solid(ring,"#ffffff"),sh=solid(ring,"#000000");
     ctx.save();ctx.globalAlpha*=Math.min(1,+V.bev);ctx.drawImage(sh,-dx,-dy,w,h);ctx.globalCompositeOperation="lighter";ctx.drawImage(lit,dx,dy,w,h);ctx.restore();free(lit);free(sh)}
    ctx.save();ctx.globalAlpha*=Math.max(0,Math.min(1,+V.op==null?1:+V.op));ctx.drawImage(ring,0,0,w,h);ctx.restore();
    free(ring);free(sil);
   }
  }
  free(cur);if(cur!==o0)free(o0);
 }
 const wrapped=function(ctx,c,t,w,h,dt){
  const E=c&&c.p&&c.p.efx;if(!E||!window.EFX||!Object.keys(E).some(k=>E[k]&&E[k].on))return orig(ctx,c,t,w,h,dt);
  return render(ctx,c,t,w,h,dt,E);
 };
 drawClip=wrapped;window.drawClip=wrapped;
 window.EFX={SPEC,wrapped,orig};
 function ui(){
  if(typeof insp!=="function"||insp.__efx)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(!c||c.type==="audio"||c.type==="fx"||c.type==="cap")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#efxbox"))return;const E=c.p.efx||{};
   let h=`<details id="efxbox" ${Object.keys(E).some(k=>E[k]&&E[k].on)?"open":""} style="border:1px solid #444;border-radius:8px;padding:6px;margin:6px 0"><summary>تأثيرات العنصر (مرايا، توهج، ظل، أثر، glitch، موجة)</summary>`;
   for(const k in SPEC){const S=SPEC[k],V=Object.assign({},S.d,E[k]||{});h+=`<div style="border-top:1px solid #333;margin-top:6px;padding-top:4px"><label><input type="checkbox" data-efx="${k}" data-p="on" ${V.on?"checked":""} style="width:auto"> <b>${S.n}</b></label>`;
    if(V.on)for(const r of S.c){if(r[2]==="color")h+=`<label>${r[1]}</label><input type="color" data-efx="${k}" data-p="${r[0]}" value="${V[r[0]]||"#ffffff"}" style="width:100%;height:28px;background:none;border:1px solid #444;border-radius:6px">`;
     else if(typeof r[2]==="object")h+=`<label>${r[1]} <select data-efx="${k}" data-p="${r[0]}" style="width:auto">${Object.keys(r[2]).map(o=>`<option value="${o}" ${V[r[0]]===o?"selected":""}>${r[2][o]}</option>`).join("")}</select></label>`;
     else h+=`<label>${r[1]}</label><input type="range" min="${r[2]}" max="${r[3]}" step="${r[4]}" data-efx="${k}" data-p="${r[0]}" value="${V[r[0]]}">`}
    h+="</div>"}
   h+="<small>التأثيرات اختيارية وبتتطبق على العنصر كله (للمشهد الستيكمان كله مش لشخصية لوحدها). المعاينة والتصدير بنفس الكود.</small></details>";
   el.insertAdjacentHTML("beforeend",h);
   el.querySelectorAll("[data-efx]").forEach(i=>{const k=i.dataset.efx,p=i.dataset.p;
    const set=()=>{c.p.efx=c.p.efx||{};c.p.efx[k]=Object.assign({},SPEC[k].d,c.p.efx[k]||{});c.p.efx[k][p]=i.type==="checkbox"?i.checked:(i.tagName==="SELECT"||i.type==="color"?i.value:parseFloat(i.value))};
    if(i.type==="checkbox")i.onchange=()=>{snap();set();req();insp()};else{i.oninput=()=>{set();req()};i.onchange=()=>{if(i.tagName==="SELECT"){snap();set();req()}else snap()}}});
  });insp.__efx=1;window.insp=insp}
 addEventListener("load",()=>{try{ui()}catch(e){console.error("efx ui",e)}try{MODS.register("efx",{label:"تأثيرات العناصر"})}catch(e){}});
})();
;
/* ==== marq.js ==== */
/* تحديد بالمربع على التايم لاين + سحب المجموعة. كود أصلي بتاعنا. لمس: ضغطة طويلة على فراغ. ماوس: سحب من فراغ. */
(function(){
 if(window.MARQ||typeof lanes==="undefined"||typeof setSel!=="function")return;
 const sc=document.getElementById("scroll");
 const box=document.createElement("div");box.id="marqbox";
 box.style.cssText="position:fixed;display:none;z-index:60;border:1.5px solid #6c8cff;background:#6c8cff30;border-radius:4px;pointer-events:none";
 document.body.appendChild(box);
 let st=null; // {x0,y0,x,y,mode}
 const hitClips=()=>{const l=Math.min(st.x0,st.x),r=Math.max(st.x0,st.x),t=Math.min(st.y0,st.y),b=Math.max(st.y0,st.y);const ids=[];
  lanes.querySelectorAll(".clip").forEach(el=>{const q=el.getBoundingClientRect();if(q.right<l||q.left>r||q.bottom<t||q.top>b)return;const c=S.clips.find(k=>k.id==+el.dataset.id);if(!c)return;const tr=S.tracks.find(x=>x.id===c.track);if(tr&&(tr.lock||tr.hid))return;ids.push(c.id)});return ids};
 const paint=()=>{const l=Math.min(st.x0,st.x),t=Math.min(st.y0,st.y);Object.assign(box.style,{display:"block",left:l+"px",top:t+"px",width:Math.abs(st.x-st.x0)+"px",height:Math.abs(st.y-st.y0)+"px"});
  const ids=hitClips();lanes.querySelectorAll(".clip").forEach(el=>el.classList.toggle("marqhit",ids.includes(+el.dataset.id)))};
 let auto=0;
 const edge=()=>{if(!st)return;const q=sc.getBoundingClientRect();let dx=0,dy=0;if(st.x>q.right-30)dx=14;else if(st.x<q.left+30)dx=-14;if(st.y>q.bottom-24)dy=12;else if(st.y<q.top+24)dy=-12;if(dx||dy){sc.scrollLeft+=dx;sc.scrollTop+=dy;paint()}};
 function begin(x,y,mode){st={x0:x,y0:y,x,y,mode,add:false};box.style.display="none";clearInterval(auto);auto=setInterval(edge,60)}
 function move(x,y){if(!st)return;st.x=x;st.y=y;paint()}
 function end(commit){if(!st)return;clearInterval(auto);const ids=commit?hitClips():[];box.style.display="none";lanes.querySelectorAll(".marqhit").forEach(el=>el.classList.remove("marqhit"));
  const add=st.add;st=null;
  if(commit){const cur=add?(S.msel||[]):[];const all=[...new Set([...cur,...ids])];if(all.length){setSel(all,all[all.length-1]);toast(all.length+" عنصر اتحددوا بالمربع")}else{setSel([],null);toast("مفيش عناصر جوه المربع")}}}
 const emptyLane=t=>t.classList&&t.classList.contains("lane");
 // ماوس
 lanes.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0||!emptyLane(e.target))return;
  const x0=e.clientX,y0=e.clientY;let on=false;
  const mv=ev=>{if(!on&&Math.hypot(ev.clientX-x0,ev.clientY-y0)>6){on=true;begin(x0,y0,"mouse");st.add=ev.shiftKey||ev.ctrlKey||ev.metaKey}if(on)move(ev.clientX,ev.clientY)};
  const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);if(on){end(true);window.__marqSwallow=Date.now()}};
  addEventListener("pointermove",mv);addEventListener("pointerup",up)},true);
 // لمس: ضغطة طويلة على فراغ
 let tt=null,t0=null;
 lanes.addEventListener("touchstart",e=>{clearTimeout(tt);if(e.touches.length!==1||!emptyLane(e.target)){t0=null;return}
  const p=e.touches[0];t0={x:p.clientX,y:p.clientY};
  tt=setTimeout(()=>{if(!t0)return;begin(t0.x,t0.y,"touch");try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}paint();toast("اسحب لتحديد عناصر")},450)},{passive:true});
 lanes.addEventListener("touchmove",e=>{const p=e.touches[0];if(st&&st.mode==="touch"){e.preventDefault();move(p.clientX,p.clientY);return}
  if(t0&&Math.hypot(p.clientX-t0.x,p.clientY-t0.y)>8){clearTimeout(tt);t0=null}},{passive:false});
 const tend=c=>e=>{clearTimeout(tt);t0=null;if(st&&st.mode==="touch")end(c)};
 lanes.addEventListener("touchend",tend(true));lanes.addEventListener("touchcancel",tend(false));
 // سحب مجموعة المحدد (تحريك في الزمن) لما أكتر من عنصر محدد
 lanes.addEventListener("pointerdown",e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;const el=e.target.closest(".clip");if(!el||e.target.classList.contains("l")||e.target.classList.contains("r"))return;
  const ids=S.msel||[];const id=+el.dataset.id;if(ids.length<2||!ids.includes(id))return;
  const L=ids.map(i=>S.clips.find(c=>c.id===i)).filter(c=>c&&!(S.tracks.find(t=>t.id===c.track)||{}).lock);if(L.length<2)return;
  e.stopImmediatePropagation();snap();const x0=e.clientX,s0=L.map(c=>c.start);let moved=false;const mn=Math.min(...s0);
  const mv=ev=>{const dt=Math.max(-mn,(ev.clientX-x0)/S.zoom);if(Math.abs(ev.clientX-x0)>3)moved=true;L.forEach((c,i)=>{c.start=s0[i]+dt;const q=lanes.querySelector('.clip[data-id="'+c.id+'"]');if(q)q.style.left=c.start*S.zoom+"px"});req()};
  const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);if(moved){L.forEach(c=>{if(c.start+c.dur>S.dur-1)S.dur=Math.ceil(c.start+c.dur+1)});
   const gr={};L.forEach(c=>{(gr[c.track]=gr[c.track]||[]).push(c)});let up=0,mk=0;
   Object.keys(gr).map(Number).sort((a,b)=>S.tracks.findIndex(t=>t.id===a)-S.tracks.findIndex(t=>t.id===b)).forEach(id=>{const g=gr[id];if(g.some(c=>!noOverlap(id,c)&&S.clips.some(o=>!L.includes(o)&&o.track===id&&o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6))){const r=jumpUp(g,id);r.made?mk++:up++}});
   buildTL();insp();req();toast("اتحرك "+L.length+" عناصر مع بعض"+(up||mk?" — "+(up?up+" مجموعة طلعت لمسار فاضي فوق":"")+(mk?" "+mk+" مسار جديد":""):""))}};
  addEventListener("pointermove",mv);addEventListener("pointerup",up)},true);
 const css=document.createElement("style");css.textContent=".clip.marqhit{outline:2px solid #6c8cff;filter:brightness(1.25)}";document.head.appendChild(css);
 window.MARQ={begin,move,end,hitClips};
})();
;
/* ==== hdrc.js ==== */
/* هيدر المسارات المضغوط: قفل + إخفاء/إظهار + تأثير للطبقة بس، عشان التايم لاين ياخد عرض أكبر على الموبايل. زر تبديل بين الكامل والمضغوط. كود أصلي بتاعنا. */
(function(){
 if(window.HDRC||typeof buildTL!=="function")return;
 const KEY="goby_hdr_compact";let on=false;try{on=localStorage.getItem(KEY)==="1"}catch(_){}
 const css=document.createElement("style");css.textContent=`
 #names .lrow .lfx{display:none}
 body.hdrc #tl #names{width:126px!important}
 body.hdrc #tl #names .lrow{flex-direction:row!important;gap:2px;padding:0 4px!important;justify-content:center!important}
 body.hdrc #tl #names .lrow .l1,body.hdrc #tl #names .lrow .lth,body.hdrc #tl #names .lrow .lcnt,body.hdrc #tl #names .lrow .lmore{display:none!important}
 body.hdrc #tl #names .lrow .l2{height:auto!important;justify-content:center!important;gap:2px!important}
 body.hdrc #tl #names .lrow .lb{width:20px!important;height:19px!important}
 body.hdrc #tl #names .lrow .lfx{display:grid!important}
 #hdrcBtn{position:absolute;left:2px;top:1px;z-index:8;width:30px;height:23px;padding:0;display:grid;place-items:center;background:var(--p2);border:1px solid var(--ln);border-radius:6px;color:var(--tx);cursor:pointer;font-size:13px;line-height:1}
 #hdrcBtn:hover{background:var(--p3,#2a2e44)}`;
 document.head.appendChild(css);
 const wrap=document.getElementById("tlwrap");if(!wrap)return;wrap.style.position="relative";
 const btn=document.createElement("button");btn.id="hdrcBtn";wrap.appendChild(btn);
 const paint=()=>{document.body.classList.toggle("hdrc",on);btn.textContent=on?"⇥":"⇤";btn.title=on?"رجّع هيدر المسارات الكامل":"صغّر هيدر المسارات (قفل / إخفاء / تأثير بس)";try{localStorage.setItem(KEY,on?"1":"0")}catch(_){}};
 const FX='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
 const orig=buildTL;
 function wrapped(){const r=orig.apply(this,arguments);
  document.querySelectorAll("#names .lrow").forEach(row=>{if(row.querySelector(".lfx"))return;const id=+row.dataset.id;const b=document.createElement("button");b.className="lb lfx";b.dataset.id=id;b.title="تأثير على الطبقة (بيحدد عناصرها ويفتح التأثيرات)";b.innerHTML=FX;
   b.onclick=e=>{e.stopPropagation();fxLayer(id)};const lk=row.querySelector(".llk");const host=(lk&&lk.parentNode)||row;host.insertBefore(b,lk?lk.nextSibling:null)});
  return r}
 function fxLayer(id){const ids=S.clips.filter(c=>c.track===id).map(c=>c.id);const tr=S.tracks.find(t=>t.id===id);
  if(!ids.length){toast("الطبقة فاضية، مفيش عناصر نطبّق عليها تأثير");return}
  setSel(ids,ids[ids.length-1]);try{tab="fx";buildTabs();buildGrid()}catch(_){}
  toast("اتحددت "+ids.length+" عنصر من «"+(tr?tr.n:"")+"»، اختار التأثير من التبويب")}
 buildTL=wrapped;window.buildTL=wrapped;
 btn.onclick=()=>{on=!on;paint()};
 paint();wrapped();
 window.HDRC={toggle:()=>{on=!on;paint()},fxLayer,get on(){return on}};
})();
;
/* ==== split.js ==== */
/* فاصل قابل للسحب بين المعاينة والتايم لاين: لمس أو ماوس، بيتحفظ، ضغطتين = رجوع للافتراضي. كود أصلي بتاعنا. */
(function(){
 if(window.SPLIT)return;const app=document.getElementById("app"),top=document.getElementById("top"),tl=document.getElementById("tl");if(!app||!top||!tl)return;
 const KEY="goby_split_frac";let frac=null;try{const v=parseFloat(localStorage.getItem(KEY));if(v>0&&v<1)frac=v}catch(_){}
 const st=document.createElement("style");document.head.appendChild(st);
 const bar=document.createElement("div");bar.id="splitBar";bar.title="اسحب لتكبير/تصغير المعاينة والتايم لاين. ضغطتين: رجوع للافتراضي";
 bar.innerHTML='<i></i>';document.body.appendChild(bar);
 const css=document.createElement("style");css.textContent="#splitBar{position:fixed;left:0;right:0;height:22px;z-index:14;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:row-resize;margin-top:-11px}#splitBar i{width:54px;height:5px;border-radius:3px;background:#8a93c9aa;box-shadow:0 0 0 1px #0008;transition:background .15s}#splitBar:hover i,#splitBar.on i{background:#6c8cff}";document.head.appendChild(css);
 const total=()=>app.getBoundingClientRect().height,topH=()=>top.getBoundingClientRect().height;
 const lim=p=>{const T=total(),t=topH();return Math.max(90,Math.min(T-t-130,p))};
 function place(){const r=document.getElementById("prev");const t=topH();let y;
  if(frac==null){const p=document.getElementById("prev");y=p?p.getBoundingClientRect().bottom:t+200}else y=t+lim(frac*(total()-t));
  bar.style.top=y+"px"}
 function apply(){if(frac==null){st.textContent="";place();return}const t=topH(),P=lim(frac*(total()-t));
  st.textContent="#app{grid-template-rows:"+t+"px "+P+"px minmax(0,1fr)!important}";place()}
 let rz=0;const poke=()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{dispatchEvent(new Event("resize"))})};
 let dragging=false;
 bar.addEventListener("pointerdown",e=>{e.preventDefault();dragging=true;bar.classList.add("on");try{bar.setPointerCapture(e.pointerId)}catch(_){};});
 bar.addEventListener("pointermove",e=>{if(!dragging)return;const t=topH();frac=lim(e.clientY-t)/(total()-t);apply();poke()});
 const end=()=>{if(!dragging)return;dragging=false;bar.classList.remove("on");try{localStorage.setItem(KEY,String(frac))}catch(_){}poke()};
 bar.addEventListener("pointerup",end);bar.addEventListener("pointercancel",end);
 function reset(){frac=null;try{localStorage.removeItem(KEY)}catch(_){}apply();poke();try{toast("رجّعت حجم المعاينة والتايم لاين للافتراضي")}catch(_){}}
 bar.addEventListener("dblclick",reset);
 let lt=0,lx=0,ly=0;bar.addEventListener("pointerup",e=>{if(e.pointerType==="mouse")return;const n=Date.now();if(n-lt<350&&Math.hypot(e.clientX-lx,e.clientY-ly)<20){lt=0;reset()}else{lt=n;lx=e.clientX;ly=e.clientY}});
 addEventListener("resize",()=>{apply()});addEventListener("orientationchange",()=>setTimeout(apply,200));
 setTimeout(apply,300);setTimeout(apply,1500);
 window.SPLIT={set:f=>{frac=f;apply();poke()},reset,get frac(){return frac}};
})();
;
/* ==== tlbars.js ==== */
/* شريطين تمرير ظاهرين للتايم لاين: أفقي (الوقت) ورأسي (المسارات)، بيتسحبوا بلمس وماوس، متزامنين مع التمرير والزوم. وبيزامن عمود أسماء المسارات مع التمرير الرأسي. كود أصلي بتاعنا. */
(function(){
 if(window.TLBARS)return;const sc=document.getElementById("scroll"),wrap=document.getElementById("tlwrap"),names=document.getElementById("names"),inner=document.getElementById("inner");
 if(!sc||!wrap||!names||!inner)return;wrap.style.position="relative";
 const css=document.createElement("style");css.textContent=`
 #scroll{scrollbar-width:none!important}#scroll::-webkit-scrollbar{display:none!important}
 #inner{margin-bottom:16px}
 #names{overflow:hidden;clip-path:inset(26px 0 0 0)}
 #names .lrow:first-child{margin-top:calc(0px - var(--sy,0px))}
 .tlbar{position:absolute;z-index:9;background:#ffffff0d;border-radius:7px;touch-action:none;user-select:none}
 .tlbar i{position:absolute;display:block;background:#8a93c9b8;border-radius:7px;box-shadow:0 0 0 1px #0007;touch-action:none;cursor:grab}
 .tlbar i:hover,.tlbar.on i{background:#6c8cff}
 .tlbar.off i{opacity:.35}
 #tlbH{height:12px}#tlbH i{top:1px;height:10px}
 #tlbV{width:12px}#tlbV i{left:1px;width:10px}`;
 document.head.appendChild(css);
 const H=document.createElement("div"),V=document.createElement("div");H.id="tlbH";V.id="tlbV";H.className=V.className="tlbar";
 const hi=document.createElement("i"),vi=document.createElement("i");H.appendChild(hi);V.appendChild(vi);wrap.appendChild(H);wrap.appendChild(V);
 const RULER=26;
 function layout(){const wr=wrap.getBoundingClientRect(),s=sc.getBoundingClientRect();
  H.style.left=(s.left-wr.left+2)+"px";H.style.width=(s.width-18)+"px";H.style.top=(s.bottom-wr.top-13)+"px";
  V.style.left=(s.right-wr.left-13)+"px";V.style.top=(s.top-wr.top+RULER+2)+"px";V.style.height=(s.height-RULER-18)+"px"}
 function upd(){layout();
  names.style.setProperty("--sy",sc.scrollTop+"px");
  const cw=sc.clientWidth,sw=sc.scrollWidth,tw=H.clientWidth;const tw_=Math.max(36,tw*cw/sw);const maxL=sw-cw;
  H.classList.toggle("off",maxL<=1);hi.style.width=Math.min(tw,tw_)+"px";hi.style.left=(maxL>1?sc.scrollLeft/maxL*(tw-tw_):0)+"px";
  const ch=sc.clientHeight-RULER,sh=sc.scrollHeight-RULER,th=V.clientHeight;const th_=Math.max(36,th*ch/Math.max(sh,1));const maxT=sh-ch;
  V.classList.toggle("off",maxT<=1);vi.style.height=Math.min(th,th_)+"px";vi.style.top=(maxT>1?sc.scrollTop/maxT*(th-th_):0)+"px"}
 sc.addEventListener("scroll",upd,{passive:true});addEventListener("resize",()=>setTimeout(upd,50));
 try{new ResizeObserver(upd).observe(inner);new ResizeObserver(upd).observe(sc)}catch(_){}
 setInterval(upd,700);
 function drag(el,thumb,axis){
  thumb.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();el.classList.add("on");try{thumb.setPointerCapture(e.pointerId)}catch(_){}
   const p0=axis==="x"?e.clientX:e.clientY,s0=axis==="x"?sc.scrollLeft:sc.scrollTop;
   const mv=ev=>{const p=axis==="x"?ev.clientX:ev.clientY;
    if(axis==="x"){const tw=el.clientWidth-thumb.offsetWidth,maxL=sc.scrollWidth-sc.clientWidth;sc.scrollLeft=s0+(p-p0)*(tw>0?maxL/tw:0)}
    else{const th=el.clientHeight-thumb.offsetHeight,maxT=sc.scrollHeight-sc.clientHeight;sc.scrollTop=s0+(p-p0)*(th>0?maxT/th:0)}};
   const up=()=>{el.classList.remove("on");thumb.removeEventListener("pointermove",mv);thumb.removeEventListener("pointerup",up);thumb.removeEventListener("pointercancel",up)};
   thumb.addEventListener("pointermove",mv);thumb.addEventListener("pointerup",up);thumb.addEventListener("pointercancel",up)});
  el.addEventListener("pointerdown",e=>{if(e.target!==el)return;e.preventDefault();const r=thumb.getBoundingClientRect();
   if(axis==="x")sc.scrollLeft+=(e.clientX<r.left?-1:1)*sc.clientWidth*.85;else sc.scrollTop+=(e.clientY<r.top?-1:1)*sc.clientHeight*.85})}
 drag(H,hi,"x");drag(V,vi,"y");
 setTimeout(upd,200);upd();
 window.TLBARS={upd};
})();
;
/* ==== drag.js ==== */
/* سحب سلس على التايم لاين: rAF + transform، أهداف لمس أكبر، سناب خفيف، سكرول تلقائي عند الحافة، فقاعة وقت وخط سناب.
   بيسحب كليب واحد، أو مجموعة كليبات (تجميع أو تحديد متعدد) مع بعض بنفس الحركة. كود أصلي بتاعنا. */
(function(){
 if(window.DRAGX||/nodragx/.test(location.href)||typeof lanes==="undefined"||typeof jumpUp!=="function")return;
 const sc=document.getElementById("scroll");
 const css=document.createElement("style");css.textContent=`
 .clip .h{width:min(12px,35%)}
 @media (pointer:coarse){.clip .h{width:min(24px,38%)}}
 .clip.dragx{z-index:20!important;opacity:.93;box-shadow:0 14px 28px #000c,0 0 0 2px #fff!important;cursor:grabbing;transition:none!important;filter:brightness(1.1)}
 .clip.dragx.gx{opacity:.82}
 #dragTip{position:fixed;z-index:70;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap}
 #snapLn{position:absolute;top:0;bottom:0;width:0;border-left:1.5px dashed #ffd166;z-index:18;pointer-events:none;display:none}`;
 document.head.appendChild(css);
 const tip=document.createElement("div");tip.id="dragTip";document.body.appendChild(tip);
 const ln=document.createElement("div");ln.id="snapLn";document.getElementById("inner").appendChild(ln);
 const RTLD=()=>{try{return (typeof tlRTL==="function")?!!tlRTL():false}catch(e){return false}};
 const TLW=()=>{try{return parseFloat(document.getElementById("inner").style.width)||0}catch(e){return 0}};
 const CX=c=>{const z=S.zoom||1;return RTLD()?Math.round((TLW()-(c.start+c.dur)*z)*100)/100:Math.round(c.start*z*100)/100};
 const TXt=t=>{const z=S.zoom||1;return RTLD()?Math.round((TLW()-t*z)*100)/100:Math.round(t*z*100)/100};
 const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return (m?m+":":"")+s.toFixed(2)+"ث"};

 lanes.addEventListener("pointerdown",e=>{
  if(TLDRAG||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const el=e.target.closest(".clip");if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id);if(!c)return;
  const tr0=S.tracks.find(t=>t.id===c.track);if(tr0&&tr0.lock)return; // التحذير في الكود الأصلي
  // أعضاء الحركة: الكليب لوحده، أو كل كليبات نفس المجموعة، أو التحديد المتعدد
  let set=[c];
  const grp=c.grp?S.clips.filter(x=>x.grp===c.grp):null;
  if(grp&&grp.length>1)set=grp;
  else if((S.msel||[]).length>1&&S.msel.includes(c.id))set=S.clips.filter(x=>S.msel.includes(x.id));
  if(!set.length)set=[c];
  e.stopImmediatePropagation();
  // Keep the actual clip nodes alive while the pointer is down, even while
  // video thumbnails finish loading. Rebuild only after releasing.
  TLDRAG=1;S.msel=set.map(x=>x.id);S.sel=c.id;
  lanes.querySelectorAll('.clip').forEach(x=>x.classList.toggle('sel',S.msel.includes(+x.dataset.id)));
  inspSoon();
  const els=set.map(x=>{const n=document.querySelector('.clip[data-id="'+x.id+'"]');return {c:x,el:n,s0:x.start,d0:x.dur}});
  const _rtl=RTLD();
  /* المقبض بيتحدد من مكان المؤشر على حرف الكليب، مش من العنصر اللي تحت الإيد: شارة
     المؤثرات (fxb) والكانفس بيقعدوا فوق المقبض، فالسحب من الحرف كان بيحرّك الكليب
     بدل ما يطوّله. حرف الكليب (±12px) بيكسب، وبعدها الكلاس، وبعدها نحدد الجهة من
     الشاشة (في العربي اليمين = بداية الكليب). الكليب الأقصر من 36px بيتحرك عادي
     عشان ما يبقاش فيه مكان للسحب. */
  let _hc="m";
  try{
   const _cr=el.getBoundingClientRect(),_E=12;
   const _nearL=Math.abs(e.clientX-_cr.left)<=_E,_nearR=Math.abs(_cr.right-e.clientX)<=_E;
   const _cls=e.target.classList&&(e.target.classList.contains("l")||e.target.classList.contains("r"));
   if((_nearL||_nearR||_cls)&&_cr.width>=36){
    let _px=e.clientX;
    if(!_nearL&&!_nearR){const _hr=e.target.getBoundingClientRect();_px=_hr.left+_hr.width/2}
    const _right=Math.abs(_px-_cr.left)>Math.abs(_cr.right-_px);
    _hc=_rtl?(_right?"l":"r"):(_right?"r":"l");
   }
  }catch(_){_hc=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m"}
  const mode=(set.length===1)?_hc:"m";
  const x0=e.clientX,y0=e.clientY,s0=c.start,d0=c.dur,sc0=sc.scrollLeft,src0=d0*(c.p.speed||1);let px=x0,py=y0,moved=false,raf=0,snapped=null,snapAnchor=null;snap();
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  const pts=[S.t,0,...S.clips.filter(o=>!set.includes(o)).flatMap(o=>[o.start,o.start+o.dur])];
  const R=5/S.zoom;
  const sn=v=>{if(S.nosnap)return{v,p:null};let best=null,bd=1e9;for(const p of pts){const d=Math.abs(p-v);if(d<bd){bd=d;best=p}}
   if(snapAnchor!=null&&Math.abs(snapAnchor-v)*S.zoom<9)return{v:snapAnchor,p:snapAnchor};
   if(best!=null&&bd<R){snapAnchor=best;return{v:best,p:best}}snapAnchor=null;return{v,p:null}};
  const frame=()=>{raf=0;
   const dt=(((px-x0)+(sc.scrollLeft-sc0))/S.zoom)*(_rtl?-1:1);let guide=null,rtInfo=null;
   if(mode==="m"){
    let ns=Math.max(0,s0+dt);const a=sn(ns),b=sn(ns+c.dur);
    if(a.p!=null&&(b.p==null||Math.abs(a.v-ns)<=Math.abs(b.v-(ns+c.dur)))){ns=Math.max(0,a.v);guide=a.p}else if(b.p!=null){ns=Math.max(0,b.v-c.dur);guide=b.p}
    const shift=ns-s0;
    for(const it of els){it.c.start=Math.max(0,it.s0+shift);if(it.el)it.el.style.transform="translateX("+((it.c.start-it.s0)*S.zoom*(_rtl?-1:1))+"px)"}
   }
   else if(mode==="l"){const a=sn(s0+dt);let ns=clamp(a.v,0,s0+d0-.1);guide=a.p;c.dur=d0-(ns-s0);c.start=ns;if(el){el.style.left=CX(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px"}}
   else{const a=sn(s0+d0+dt);c.dur=Math.max(.1,a.v-c.start);guide=a.p;if(el)el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
   /* وضع إعادة التوقيت (Rate Stretch): الطول والسرعة بيتغيّروا مع بعض ومحتوى المصدر بيفضل هو */
   if(window.SPEEDP&&SPEEDP.retime&&(mode==="l"||mode==="r")&&(c.type==="media"||c.type==="audio")){
    const lim=SPEEDP.limit(c);let nd=Math.max(.1,c.dur),nsp=clamp(src0/nd,.25,8);
    if(lim!=null&&nd>lim){nd=lim;nsp=clamp(src0/nd,.25,8)}
    c.dur=nd;c.p.speed=Math.round(nsp*100)/100;
    if(el){el.style.left=CX(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
    rtInfo="سرعة "+c.p.speed+"× · مدة "+nd.toFixed(2)+"ث"}
   if(guide!=null){ln.style.display="block";ln.style.left=TXt(guide)+"px"}else ln.style.display="none";
   tip.style.display="block";
   tip.textContent=(set.length>1?"×"+set.length+" · ":"")+((mode==="r")?"المدة "+c.dur.toFixed(2)+"ث":fmt(c.start))+((mode==="m"&&set.length===1)?"  ·  "+c.dur.toFixed(1)+"ث":"");
   if(rtInfo)tip.textContent=rtInfo;
   tip.style.left=Math.min(innerWidth-120,Math.max(4,px-30))+"px";tip.style.top=Math.max(4,py-46)+"px";
   if(mode==="m"){const l=document.elementsFromPoint(px,py).find(x=>x.classList&&x.classList.contains("lane"));
    if(l&&+l.dataset.id!==c.track){const t=S.tracks.find(t=>t.id===+l.dataset.id);
     if(t&&!t.lock&&!t.hid){
      const sameTrack=els.every(it=>it.c.track===c.track);
      if(sameTrack){for(const it of els){it.c.track=+l.dataset.id;if(it.el)l.appendChild(it.el);if(it.el)it.el.style.left=CX(it.c)+"px"}}
      else{c.track=+l.dataset.id;if(el)l.appendChild(el);if(el)el.style.left=CX(c)+"px"}
     }else if(t&&!frame._w){frame._w=1;toast("الطبقة «"+t.n+"» "+(t.lock?"مقفولة":"مخفية"))}}}
   const q=sc.getBoundingClientRect();let v=0;if(px>q.right-36)v=Math.min(18,(px-(q.right-36))/2+3);else if(px<q.left+36)v=-Math.min(18,((q.left+36)-px)/2+3);
   if(v){sc.scrollLeft+=v;if(!raf)raf=requestAnimationFrame(frame)}
   req()};
  const mv=ev=>{if(ev.pointerId!==e.pointerId)return;px=ev.clientX;py=ev.clientY;if(!moved&&Math.hypot(px-x0,py-y0)<4)return;moved=true;
   for(const it of els)if(it.el)it.el.classList.add("dragx");
   if(set.length>1&&el)el.classList.add("gx");
   if(!raf)raf=requestAnimationFrame(frame)};
  const up=ev=>{if(ev.pointerId!==e.pointerId)return;
   window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
   cancelAnimationFrame(raf);raf=0;
   if(moved&&ev.type==="pointerup"){px=ev.clientX;py=ev.clientY;frame();cancelAnimationFrame(raf)}
   TLDRAG=0;TLPEND=0;tip.style.display="none";ln.style.display="none";
   for(const it of els)if(it.el){it.el.classList.remove("dragx");it.el.classList.remove("gx");it.el.style.transform=""}
   if(moved){for(const it of els){if(!noOverlap(it.c.track,it.c)){const r=jumpUp([it.c],it.c.track);
     if(set.length===1)toast(r.made?"المسار مشغول — اتعمل مسار جديد فوقه":"المسار مشغول — العنصر طلع لأقرب مسار فاضي فوق")}}}
   if(!moved&&c.type==="text")setTimeout(openTextEdit,0);
   for(const it of els)if(it.c.start+it.c.dur>S.dur-1)S.dur=Math.ceil(it.c.start+it.c.dur+1);
   buildTL();insp();req();
   /* السحب مكانش بيسجّل خطوة في تاريخ التراجع خالص: التحريك والتقصير كانوا بيحصلوا
      على الشاشة وبعدين Ctrl+Z مبيعملهومش حاجة، وأول تعديل بعدهم كان بيبلعهم معاه.
      snap() القديمة مش كفاية — التاريخ الفعلي عند GMKEYS. */
   try{histCommit()}catch(e){}try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}};
  window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)},true);
 window.DRAGX={};
})();
;
/* ==== fxmenu.js ==== */
/* قائمة تأثيرات مناسبة لنوع العنصر + لوحة إعدادات في أعلى اليسار. كود أصلي بتاعنا. */
(function(){
 if(window.FXMENU||typeof showCM!=="function"||!window.EFX)return;
 const css=document.createElement("style");css.textContent=`
 #fxPanel{position:fixed;left:8px;top:50px;z-index:66;width:min(250px,86vw);max-height:60vh;overflow:auto;background:var(--p1);border:1px solid var(--ac);border-radius:14px;box-shadow:0 14px 40px #000c;padding:10px;display:none;direction:rtl}
 #fxPanel h4{margin:0 0 8px;font-size:13px;display:flex;justify-content:space-between;align-items:center}
 #fxPanel label{display:block;font-size:11px;color:var(--mu);margin:6px 0 2px}
 #fxPanel input[type=range]{width:100%}#fxPanel select{width:100%}
 #fxPanel .row{display:flex;gap:6px;margin-top:10px}#fxPanel .row button{flex:1;padding:6px;border-radius:8px}
 #cm .fxsec{width:100%;text-align:center;font-size:11px;color:var(--mu);padding:4px;border-top:1px solid var(--ln)}`;
 document.head.appendChild(css);
 const P=document.createElement("div");P.id="fxPanel";document.body.appendChild(P);
 const close=()=>{P.style.display="none"};
 let snapped=0;
 function panel(title,rows,onRemove){snapped=0;P.innerHTML="";const h=document.createElement("h4");h.innerHTML="<span>"+title+"</span>";const x=document.createElement("button");x.textContent="×";x.onclick=close;h.appendChild(x);P.appendChild(h);
  rows.forEach(r=>{const l=document.createElement("label");l.textContent=r.l;P.appendChild(l);
   if(r.opts){const s=document.createElement("select");for(const k in r.opts){const o=document.createElement("option");o.value=k;o.textContent=r.opts[k];if(String(r.get())===k)o.selected=true;s.appendChild(o)}s.onchange=()=>{if(!snapped++)snap();r.set(s.value);req()};P.appendChild(s)}
   else{const i=document.createElement("input");i.type="range";i.min=r.min;i.max=r.max;i.step=r.step;i.value=r.get();const v=document.createElement("span");v.style.cssText="font-size:10px;color:var(--mu);margin-inline-start:6px";v.textContent=(+i.value).toFixed(2);l.appendChild(v);i.oninput=()=>{if(!snapped++)snap();r.set(+i.value);v.textContent=(+i.value).toFixed(2);req()};P.appendChild(i)}});
  const row=document.createElement("div");row.className="row";if(onRemove){const b=document.createElement("button");b.textContent="إزالة التأثير";b.onclick=()=>{snap();onRemove();close();insp();req()};row.appendChild(b)}
  const ok=document.createElement("button");ok.textContent="تم";ok.onclick=close;row.appendChild(ok);P.appendChild(row);P.style.display="block"}
 function applyEfx(c,k){const sp=EFX.SPEC[k];snap();c.p=c.p||{};c.p.efx=c.p.efx||{};c.p.efx[k]=Object.assign({},sp.d,c.p.efx[k]||{},{on:true});req();insp();
  panel(sp.n,sp.c.map(r=>Array.isArray(r[2])||typeof r[2]==="object"&&r[2]!==null&&!Array.isArray(r[2])?{l:r[1],opts:r[2],get:()=>c.p.efx[k][r[0]],set:v=>{c.p.efx[k][r[0]]=v}}:{l:r[1],min:r[2],max:r[3],step:r[4],get:()=>c.p.efx[k][r[0]],set:v=>{c.p.efx[k][r[0]]=v}}),()=>{c.p.efx[k].on=false})}
 function applyFilt(c,k){snap();c.filt=k;req();insp();panel("فلتر: "+FILT[k][0],[],()=>{c.filt=null})}
 function volPanel(c){panel("مستوى الصوت",[{l:"المستوى",min:0,max:2,step:.01,get:()=>c.p.vol??1,set:v=>{c.p.vol=v}}])}
 function applyTr(c,key,k){snap();c[key]=k;if(!(c.trD>0))c.trD=.5;req();insp();const lab=key==="trIn"?"دخول":"خروج";panel(lab+": "+(TRANS[k].n||k),[{l:"مدة (ثانية)",min:.1,max:Math.min(3,Math.max(.2,c.dur/2)),step:.05,get:()=>c.trD,set:v=>{c.trD=v}}],()=>{c[key]="none"})}
 function applyTA(c,key,k){snap();c.p=c.p||{};c.p[key]=k;if(!c.p.animD)c.p.animD=.6;req();insp();panel((key==="anim"?"دخول النص: ":"خروج النص: ")+((TANIM[k]&&(TANIM[k].n||TANIM[k][0]))||k),[{l:"مدة الأنيميشن (ثانية)",min:.1,max:2,step:.05,get:()=>c.p.animD,set:v=>{c.p.animD=v}}],()=>{c.p[key]="none"})}
 function applyA12(c,k){snap();c.p=c.p||{};c.p.a12=Object.assign({},c.p.a12||{},{k});req();insp();const D=A12.DEF||{amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0};
  const R=[["amp","المسافة/الحجم",.3,2,.05],["ex","مبالغة",.3,2,.05],["sq","ضغط وتمدد",0,1.5,.05],["an","توقّع",0,1,.05],["ft","متابعة وتجاوز",0,1,.05],["ar","قوس الحركة",0,1,.05],["sec","حركة ثانوية",0,1,.05],["sp","السرعة",.3,3,.05],["d0","تأخير البداية (ث)",0,5,.1]];
  panel("حركة: "+A12.PRE[k].n,R.map(r=>({l:r[1],min:r[2],max:r[3],step:r[4],get:()=>c.p.a12[r[0]]??({amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0})[r[0]],set:v=>{c.p.a12[r[0]]=v}})),()=>{delete c.p.a12})}
 const visual=c=>["text","shape","media","bg"].includes(c.type);
 const orig=showCM;
 function wrapped(x,y,c){orig(x,y,c);
  const b=document.createElement("button");b.innerHTML="<b style=\"width:24px\">"+IG("sparkle",14)+"</b><span>تأثيرات "+(c.type==="audio"?"الصوت":"العنصر")+"</span>";
  b.onclick=()=>subMenu(x,y,c);cm.insertBefore(b,cm.firstChild);cm.style.top=Math.min(y,innerHeight-cm.offsetHeight-8)+"px"}
 function subMenu(x,y,c){cm.innerHTML="";cm.style.display="flex";const g=document.createElement("div");g.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:6px;max-height:320px;overflow:auto;width:100%";
  const add=(t,f)=>{const b=document.createElement("button");b.textContent=t;b.onclick=()=>{hideCM();f()};g.appendChild(b)};
  const sec=t=>{const d=document.createElement("div");d.className="fxsec";d.style.gridColumn="1/-1";d.textContent=t;g.appendChild(d)};
  if(c.type==="audio"){sec("صوت: ده المتاح فعلًا للصوت");add("مستوى الصوت",()=>volPanel(c));add("تسريع ×2",()=>spd(c,2));add("إبطاء ÷2",()=>spd(c,.5));add(c.p.rev?"إلغاء العكس":"عكس الصوت",()=>{snap();c.p.rev=!c.p.rev;c.rb=null;insp();req()})}
  else if(visual(c)){sec("مؤثرات حركة وشكل");for(const k in EFX.SPEC)add(EFX.SPEC[k].n,()=>applyEfx(c,k));sec("فلاتر لون");for(const k in FILT)add(FILT[k][0],()=>applyFilt(c,k));
   if(["text","media","shape"].includes(c.type)){
    const nm=(o,k)=>o&&(o.n||o[0])||k;
    sec("دخول");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;add(nm(TRANS[k],k),()=>applyTr(c,"trIn",k))}
    sec("خروج");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;add(nm(TRANS[k],k),()=>applyTr(c,"trOut",k))}
    if(c.type==="text"&&typeof TANIM==="object"){sec("أنيميشن النص (دخول)");for(const k in TANIM){if(k==="none")continue;add(nm(TANIM[k],k),()=>applyTA(c,"anim",k))}sec("أنيميشن النص (خروج)");for(const k in TANIM){if(k==="none")continue;add(nm(TANIM[k],k),()=>applyTA(c,"animOut",k))}}
    if(window.A12){sec("حركة بمبادئ الأنيمشن (فيزياء)");for(const k in A12.PRE)add(A12.PRE[k].n,()=>applyA12(c,k))}}}
  else{sec("مفيش تأثيرات مناسبة للنوع ده");}
  // أقسام مطوية: دوس على العنوان يفتح/يقفل
  const secs=[...g.querySelectorAll(".fxsec")];secs.forEach((d,i)=>{const kids=[];let n=d.nextElementSibling;while(n&&!n.classList.contains("fxsec")){kids.push(n);n=n.nextElementSibling}
   const set=o=>{kids.forEach(k=>k.style.display=o?"":"none");d.textContent=(o?"▾ ":"▸ ")+d.dataset.t+" ("+kids.length+")"};d.dataset.t=d.textContent;d.style.cursor="pointer";d.style.fontWeight="800";d.style.color="var(--tx)";d.onclick=()=>set(kids[0]&&kids[0].style.display==="none");set(i===0)});
  cm.appendChild(g);cm.style.top=Math.min(y,innerHeight-cm.offsetHeight-8)+"px"}
 showCM=wrapped;window.showCM=wrapped;
 window.FXMENU={panel,applyEfx,applyFilt,applyTr,applyTA,applyA12};
})();
;
/* ==== nav.js ==== */
/* ENP مرحلة 1: التنقل الرئيسي (14 قسم بأيقونات SVG مرسومة بالكود) + تبويبات الإنسبكتور حسب النوع (اختيارية، "الكل" هو الافتراضي). كود أصلي بتاعنا. */
(function(){
 if(window.ENPNAV||typeof insp!=="function")return;
 const I=(d)=>'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
 const IC={
  home:I('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  media:I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>'),
  edit:I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10"/><path d="M9 9l5 2-5 2z"/>'),
  audio:I('<path d="M4 10v4"/><path d="M8 7v10"/><path d="M12 4v16"/><path d="M16 8v8"/><path d="M20 11v2"/>'),
  color:I('<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 12h8"/><path d="M12 12l-6 4"/>'),
  fx:I('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
  trans:I('<rect x="3" y="6" width="9" height="12" rx="1.5"/><rect x="12" y="6" width="9" height="12" rx="1.5"/><path d="M10 12h4"/><path d="M12.5 10l2 2-2 2"/>'),
  anim:I('<circle cx="6" cy="17" r="2"/><circle cx="18" cy="7" r="2"/><path d="M8 17c6 0 2-10 8-10" stroke-dasharray="2 2.5"/>'),
  mg:I('<path d="M4 18L9 8l4 6 3-4 4 8z"/><circle cx="17" cy="6" r="2"/>'),
  d3:I('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/>'),
  ai:I('<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 7V4"/><circle cx="12" cy="3.5" r="1"/><circle cx="9.5" cy="12" r="1.2"/><circle cx="14.5" cy="12" r="1.2"/><path d="M9.5 15.5h5"/>'),
  tpl:I('<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="4" rx="1.5"/><rect x="13" y="10" width="8" height="10" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/>'),
  exp:I('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>'),
  set:I('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>')};
 const tabTo=k=>()=>{try{tab=k;buildTabs();buildGrid()}catch(_){}document.getElementById("lib")&&document.getElementById("lib").scrollIntoView&&0};
 const clickId=id=>()=>{const b=document.getElementById(id);if(b)b.click()};
 const SEC=[
  ["home","الرئيسية والمشاريع","Home & Projects",()=>{if(window.PS&&PS.openPanel)PS.openPanel();else toast("لوحة المشاريع مش متاحة")},"مشاريعك المحفوظة وإنشاء جديد واستيراد وتصدير مشروع","كامل"],
  ["media","مكتبة الميديا","Media Library",tabTo("media"),"ملفاتك المستوردة، صور وفيديو وصوت","كامل"],
  ["edit","مونتاج الفيديو","Video Editing",()=>{toast("وضع المونتاج: التايم لاين تحت، اسحب وقص وقصّ حر")},"التايم لاين، القص، التقليم، المسارات، التحديد بالمربع","كامل"],
  ["audio","استوديو الصوت","Audio Studio",tabTo("af"),"مكتبة مؤثرات صوتية بفئات على محرك الصوت الحقيقي: EQ وديناميكس وصدى وخلطات جاهزة، ومؤثرات الصوت في تبويب «أصوات»","كامل"],
  ["color","تلوين الألوان","Color Grading",tabTo("lk"),"لوكات تلوين على محرك GRADE بالبكسل (تصحيح، مزاج، أفلام، أبيض وأسود) + فلاتر سريعة في تبويب «فلاتر»","كامل"],
  ["fx","مكتبة المؤثرات","Effects Library",tabTo("afx"),"مكتبة موحّدة بفئات: فلاتر الصورة وتأثيرات العناصر (مرايا، توهج، ظل، أثر، جلتيش، موجة) — كلها على محركاتها الأصلية","كامل"],
  ["trans","مكتبة الانتقالات","Transitions Library",tabTo("trans"),"انتقالات دخول وخروج بفئات وبحث ومفضلة وبريسيتات","كامل"],
  ["anim","استوديو الأنيميشن","Animation Studio",tabTo("an"),"حركات دخول وخروج ونص وحركة مستمرة بكيفريمز حقيقية، ومبادئ الأنيميشن من كليك يمين","كامل"],
  ["mg","موشن جرافيكس","Motion Graphics",tabTo("mg"),"عناصر الموشن الجاهزة","كامل"],
  ["d3","استوديو 3D","3D Studio",tabTo("shape"),"عناصر 3D وكاميرا 3D حقيقية","كامل"],
  ["ai","استوديو الذكاء","AI Studio",tabTo("tts"),"تعليق صوتي وترجمة وقناع الشخص وإزالة الخلفية (بمفاتيحك المحلية)","جزئي"],
  ["tpl","القوالب","Templates",tabTo("text"),"قوالب نصوص وعناوين. قوالب المشروع الكاملة في مرحلة قادمة","جزئي"],
  ["exp","التصدير والريندر","Export & Render",clickId("bExp"),"تصدير فيديو بجودات وطابور تصدير","كامل"],
  ["set","الإعدادات","Settings",()=>{const b=document.getElementById("bKeys");if(b)b.click();else toast("الإعدادات")},"مفاتيح الخدمات وجودة المعاينة والخطوط","كامل"]];
 const css=document.createElement("style");css.textContent=`
 #enpNav{position:fixed;inset:0;z-index:80;background:#000b;display:none;align-items:center;justify-content:center;direction:rtl}
 #enpNav.on{display:flex}
 #enpNav .box{background:var(--p1);border:1px solid var(--ln);border-radius:18px;padding:14px;width:min(560px,94vw);max-height:90vh;overflow:auto;box-shadow:0 20px 60px #000}
 #enpNav h3{margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;font-size:15px}
 #enpNav .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
 #enpNav .c{display:flex;flex-direction:column;gap:3px;align-items:flex-start;text-align:right;padding:10px;border:1px solid var(--ln);border-radius:12px;background:var(--p2);color:var(--tx);cursor:pointer;position:relative}
 #enpNav .c:hover{border-color:var(--ac)}#enpNav .c b{font-size:12px}#enpNav .c small{color:var(--mu);font-size:10px;line-height:1.35}#enpNav .c em{position:absolute;top:8px;left:8px;font-style:normal;font-size:9px;padding:1px 6px;border-radius:8px;background:#34d39933;color:#34d399}
 #enpNav .c em.p{background:#ffd16633;color:#ffd166}
 #enpNavBtn{display:grid;place-items:center;padding:3px 8px}
 #inspTabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px;position:sticky;top:0;z-index:4;background:var(--p1);padding:4px 0}
 #inspTabs button{padding:3px 9px;font-size:11px;border-radius:12px}#inspTabs button.on{background:var(--ac);color:#fff}#inspTabs button i{font-style:normal;opacity:.7;margin-inline-start:3px}`;
 document.head.appendChild(css);
 const nv=document.createElement("div");nv.id="enpNav";nv.innerHTML='<div class="box"><h3><span>الأقسام</span><button id="enpX">×</button></h3><div class="g"></div><div style="margin-top:8px;font-size:10px;color:var(--mu)">«جزئي» يعني القسم بيفتح الموجود حاليًا من أدواته، والباقي بيتبني في مراحل ENP. مفيش زر شكلي.</div></div>';document.body.appendChild(nv);
 const g=nv.querySelector(".g");SEC.forEach(([k,ar,en,f,desc,st])=>{const b=document.createElement("button");b.className="c";b.innerHTML=IC[k]+"<b>"+ar+"</b><small dir=ltr style='text-align:right'>"+en+"</small><small>"+desc+"</small><em class='"+(st==="جزئي"?"p":"")+"'>"+st+"</em>";b.onclick=()=>{nv.classList.remove("on");f()};g.appendChild(b)});
 nv.addEventListener("pointerdown",e=>{if(e.target===nv)nv.classList.remove("on")});nv.querySelector("#enpX").onclick=()=>nv.classList.remove("on");
 const nb=document.createElement("button");nb.id="enpNavBtn";nb.title="الأقسام";nb.innerHTML=IC.tpl.replace('width="26" height="26"','width="18" height="18"');nb.onclick=()=>nv.classList.add("on");
 const top=document.getElementById("top");const br=document.getElementById("brand");if(top)top.insertBefore(nb,br?br.nextSibling:top.firstChild);
 // ===== تبويبات الإنسبكتور (اختيارية) =====
 const GR=[["all","الكل"],["tr","تحويل"],["fx","تأثيرات"],["an","أنيميشن"],["col","لون"],["au","صوت"],["mk","قناع"],["tx","نص"]];
 const rules=[["tx",/تعديل النص|حرف|تنسيق النص|ستروك/],["mk",/قناع|ماسك/],["au",/صوت|مستوى|ثابت|vol|EQ/i],["an",/دخول|خروج|مدة الانتقال|مبادئ الأنيمشن|أنيميشن|حركة|تحريك 3D|كي فريم/],["col",/الألوان|لوحة|لون|تلوين|درجة/],["fx",/فلتر|عقد التأثيرات|دمج|طمس|تأثيرات العنصر|كروما|مؤثر|3D طبقة|تدوير/],["tr",/أفقي|رأسي|الحجم|دوران|ميل|عمق|الشفافية|الطبقات|نسخ الحركة|نسخة فوق|بداية|المدة/]];
 let cur="all";try{cur=localStorage.getItem("goby_insp_tab")||"all"}catch(_){}
 const classify=el=>{const t=(el.textContent||"").replace(/\s+/g," ").slice(0,60);if(el.id==="a12box")return"an";if(el.id==="efxbox")return"fx";for(const [g,re] of rules)if(re.test(t))return g;return null};
 const orig=insp;
 function wrapped(){const r=orig.apply(this,arguments);try{decorate()}catch(_){}return r}
 function decorate(){const el=document.getElementById("insp");if(!el||el.querySelector("#inspTabs"))return;const kids=[...el.children];if(kids.length<4)return;
  let last="tr";const grp=kids.map(k=>{const g=classify(k);if(g){// عناصر صغيرة (label/row) بتتبع آخر مجموعة
    if(/^(LABEL|INPUT|SELECT|DIV)$/.test(k.tagName)&&!k.className.includes("card")&&!k.id&&k.tagName!=="DIV"){return last}
    last=g;return g}return last});
  kids.forEach((k,i)=>k.dataset.ig=grp[i]);
  const cnt={};grp.forEach(g=>cnt[g]=(cnt[g]||0)+1);
  const bar=document.createElement("div");bar.id="inspTabs";GR.forEach(([k,l])=>{if(k!=="all"&&!cnt[k])return;const b=document.createElement("button");b.dataset.g=k;b.innerHTML=l+(k==="all"?"":"<i>"+cnt[k]+"</i>");b.onclick=()=>{cur=k;try{localStorage.setItem("goby_insp_tab",k)}catch(_){}apply()};bar.appendChild(b)});
  el.insertBefore(bar,el.firstChild);apply()}
 function apply(){const el=document.getElementById("insp");if(!el)return;const bar=el.querySelector("#inspTabs");if(!bar)return;if(cur!=="all"&&!bar.querySelector('[data-g="'+cur+'"]'))cur="all";
  bar.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.g===cur));
  [...el.children].forEach(k=>{if(k===bar)return;k.style.display=(cur==="all"||k.dataset.ig===cur)?"":"none"})}
 insp=wrapped;window.insp=wrapped;
 window.ENPNAV={SEC,IC,open:()=>nv.classList.add("on")};
})();
;
/* ==== trans2.js ==== */
/* ==========================================================
   trans2.js — توسيع مكتبة الانتقالات (v0.97.1)
   10 انتقالات جديدة مكتوبة بالكود، كلها بتستخدم نفس حقول
   محرك الانتقالات الموجود (a, tx, ty, s, sx, sy, rot, blur)
   فبتشتغل في المعاينة والتصدير من غير أي تعديل في الريندر.
   مفيش أي كود أو أسماء من أي مشروع تاني.
   ========================================================== */
(function(){
 if(typeof TRANS!=="object")return;
 var add=function(k,n,f){if(!TRANS[k])TRANS[k]={n:n,f:f}};

 /* انزلاق ضبابي: بيدخل من الجنب مع ضبابية بتخف */
 add("glideL","انزلاق ضبابي يسار",function(p,w){return {a:clamp(p*2),tx:-(1-eOut(p))*w*.55,blur:(1-p)*11}});
 add("glideR","انزلاق ضبابي يمين",function(p,w){return {a:clamp(p*2),tx:(1-eOut(p))*w*.55,blur:(1-p)*11}});
 add("glideU","صعود ضبابي",function(p,w,h){return {a:clamp(p*2),ty:(1-eOut(p))*h*.4,blur:(1-p)*9}});

 /* ميل دخول: بيلف ويصغر شوية وهو داخل */
 add("tiltIn","ميل دخول",function(p,w){return {a:clamp(p*3),rot:(1-eOut(p))*-.35,s:.82+.18*eOut(p),tx:-(1-eOut(p))*w*.12}});

 /* حلزون: لف مع تكبير */
 add("spiralIn","حلزون",function(p){return {a:clamp(p*2),rot:(1-eOut(p))*2.2,s:.35+.65*eOut(p)}});

 /* فرد رأسي/أفقي */
 add("unfoldV","فرد رأسي",function(p){return {a:clamp(p*2),sy:Math.max(.02,eOut(p))}});
 add("unfoldH","فرد أفقي",function(p){return {a:clamp(p*2),sx:Math.max(.02,eOut(p))}});

 /* سقوط مرتد */
 add("dropBounce","سقوط مرتد",function(p,w,h){return {a:clamp(p*5),ty:-(1-eBounce(p))*h*.35,s:.9+.1*eBounce(p)}});

 /* تكبير لولبي */
 add("zoomSpin","تكبير لولبي",function(p){return {a:clamp(p*2),s:.5+.5*eOut(p),rot:(1-eOut(p))*-1.1}});

 /* انزلاق مرتد */
 add("slideBounce","انزلاق مرتد",function(p,w){return {a:clamp(p*3),tx:(1-eBounce(p))*w}});

 /* قطع ناعم: ظهور سريع جدًا بتكبير خفيف */
 add("softCut","قطع ناعم",function(p){return {a:clamp(p*6),s:.96+.04*p}});
})();
;
/* ==== trans3.js ==== */
/* ==========================================================
   trans3.js — انتقالات محتاجة طبقة فوق الكليب (v0.97.2)
   dip to black / dip to white / flash / وهج دافئ.
   الطريقة: بنلفّ trState (حساب الحالة) وdrawClip (الرسم).
   لو الانتقال من النوع الجديد، بنرسم الكليب في كانفاس مؤقت بنفس
   ترانسفورم الكاميرا، وبعدين نركّب فوقه طبقة اللون بـsource-atop
   فتبقى الطبقة على بكسلات الكليب بس. لو مفيش انتقال جديد، المسار
   القديم بالظبط من غير أي كلفة زيادة.
   كود أصلي بتاعنا، مفيش أي أصل أو كود خارجي.
   ========================================================== */
(function(){
 if(typeof drawClip!=="function"||typeof TRANS!=="object")return;

 /* دالة الانتقال بترجّع الحالة العادية + طبقة اختيارية */
 var ADV={
  dipB:function(p){return {ovl:{col:"#000000",a:Math.pow(1-p,1.6)}}},
  dipW:function(p){return {ovl:{col:"#ffffff",a:Math.pow(1-p,1.6)}}},
  flash:function(p){return {ovl:{col:"#ffffff",a:Math.pow(1-p,3)*.92}}},
  warmGlow:function(p){return {ovl:{col:"#ff8a3d",a:Math.pow(1-p,1.4)*.55}}}
 };
 /* الانتقالات العادية بترجّع {} فمفيش طبقة */
 var NAMES={dipB:"تلاشي للأسود",dipW:"تلاشي للأبيض",flash:"فلاش",warmGlow:"وهج دافئ"};
 for(var k in ADV){if(!TRANS[k])TRANS[k]={n:NAMES[k],f:function(){return {}}}}

 function advOf(c,t){
  var lt=t-c.start,d=c.trD||0;
  if(!d)return null;
  if(c.trIn&&ADV[c.trIn]&&lt<d){var p1=clamp(lt/d);return ADV[c.trIn](p1)}
  var rem=c.dur-lt;
  if(c.trOut&&ADV[c.trOut]&&rem<d){var p2=1-clamp(rem/d);return ADV[c.trOut](p2)}
  return null;
 }

 var SCR=document.createElement("canvas"),SX=null;
 var _dc=drawClip;
 drawClip=function(ctx,c,t,w,h,dt){
  var adv=null;
  try{adv=advOf(c,t+(dt||0))}catch(e){}
  if(!adv||!adv.ovl)return _dc.apply(this,arguments);
  var cw=ctx.canvas.width,ch=ctx.canvas.height;
  if(SCR.width!==cw||SCR.height!==ch){SCR.width=cw;SCR.height=ch;SX=null}
  if(!SX)SX=SCR.getContext("2d");
  var s=SX;
  s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,cw,ch);
  try{s.setTransform(ctx.getTransform())}catch(e){}
  s.globalAlpha=1;s.globalCompositeOperation="source-over";
  _dc.call(this,s,c,t,w,h,dt);
  ctx.save();
  try{ctx.setTransform(1,0,0,1,0,0)}catch(e){}
  ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
  ctx.drawImage(SCR,0,0);
  ctx.globalCompositeOperation="source-atop";
  ctx.globalAlpha=Math.max(0,Math.min(1,adv.ovl.a));
  ctx.fillStyle=adv.ovl.col;
  ctx.fillRect(0,0,cw,ch);
  ctx.restore();
 };
})();
;
/* ==== trans4.js ==== */
/* ==========================================================
   trans4.js — انتقالات إضافية (v0.98.6)
   RGB split، حرق فيلم، تسريب ضوء، مسح دائري، مسح luma، بلور حركة.
   كلها بتشتغل وقت الانتقال بس، وبترجع المسار العادي لو مفيش انتقال من النوع ده.
   كود أصلي بتاعنا.
   ========================================================== */
(function(){
 if(typeof drawClip!=="function"||typeof TRANS!=="object")return;
 if(window.__T4)return; window.__T4=1;
 const NAMES={rgbSplit:"انفصال ألوان (RGB)",filmBurn:"حرق فيلم",lightLeak:"تسريب ضوء",radialWipe:"مسح دائري",lumaWipe:"مسح ضوئي",motionBlur:"بلور حركة"};
 for(const k in NAMES)if(!TRANS[k])TRANS[k]={n:NAMES[k],f:function(){return{}}};
 const tmp=document.createElement("canvas"),tmp2=document.createElement("canvas");
 function sz(cv2,w,h){if(cv2.width!==w)cv2.width=w;if(cv2.height!==h)cv2.height=h}
 function prog(c,t){
  const lt=t-c.start,d=c.trD||0; if(!d)return null;
  if(c.trIn&&NAMES[c.trIn]&&lt<d)return {k:c.trIn,p:Math.max(0,Math.min(1,lt/d)),dir:1};
  const rem=c.dur-lt;
  if(c.trOut&&NAMES[c.trOut]&&rem<d)return {k:c.trOut,p:1-Math.max(0,Math.min(1,rem/d)),dir:-1};
  return null;
 }
 const _dc=drawClip;
 drawClip=function(ctx,c,t,w,h,dt){
  const st=prog(c,t);
  if(!st)return _dc.apply(this,arguments);
  const p=st.p, W=Math.round(w),H=Math.round(h);
  sz(tmp,W,H);sz(tmp2,W,H);
  const g=tmp.getContext("2d"); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H);
  _dc.call(this,g,c,t,w,h,dt);
  if(st.k==="rgbSplit"){
   const dx=w*.012*(1-p)+1;
   ctx.save();
   ctx.drawImage(tmp,0,0);
   const drawTint=(col,off)=>{
    const g2=tmp2.getContext("2d");g2.setTransform(1,0,0,1,0,0);g2.clearRect(0,0,W,H);
    g2.drawImage(tmp,0,0);g2.globalCompositeOperation="multiply";g2.fillStyle=col;g2.fillRect(0,0,W,H);g2.globalCompositeOperation="source-over";
    ctx.globalCompositeOperation="lighter";ctx.globalAlpha=.5*Math.max(0,1-p);ctx.drawImage(tmp2,off,0);
   };
   drawTint("#ff0000",-dx);drawTint("#0000ff",dx);
   ctx.restore();return;
  }
  if(st.k==="motionBlur"){
   const n=6,dist=w*.03*(1-p);
   ctx.save();ctx.globalAlpha=1/Math.sqrt(n);
   for(let i=0;i<n;i++)ctx.drawImage(tmp,(i/(n-1)-.5)*dist,0);
   ctx.restore();return;
  }
  if(st.k==="radialWipe"){
   ctx.save();
   ctx.beginPath();ctx.arc(w/2,h/2,Math.max(1,Math.hypot(w,h)*p*.62),0,Math.PI*2);ctx.clip();
   ctx.drawImage(tmp,0,0);ctx.restore();return;
  }
  if(st.k==="lumaWipe"){
   ctx.save();
   const g2=tmp2.getContext("2d");g2.globalCompositeOperation="source-over";g2.setTransform(1,0,0,1,0,0);g2.clearRect(0,0,W,H);
   const lg=g2.createLinearGradient(0,0,w,0);
   lg.addColorStop(0,"rgba(255,255,255,1)");lg.addColorStop(Math.max(.001,p),"rgba(255,255,255,1)");lg.addColorStop(Math.min(1,p+.001),"rgba(255,255,255,0)");lg.addColorStop(1,"rgba(255,255,255,0)");
   g2.drawImage(tmp,0,0);g2.globalCompositeOperation="destination-in";g2.fillStyle=lg;g2.fillRect(0,0,W,H);
   ctx.drawImage(tmp2,0,0);ctx.restore();return;
  }
  /* filmBurn / lightLeak: الكليب + طبقة تدرّج */
  ctx.drawImage(tmp,0,0);
  ctx.save();
  if(st.k==="filmBurn"){
   const a=Math.pow(1-p,1.5)*.95;
   const rg=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.hypot(w,h)*.62);
   rg.addColorStop(0,"rgba(255,180,80,"+(a*.9)+")");
   rg.addColorStop(.55,"rgba(255,90,20,"+(a*.6)+")");
   rg.addColorStop(1,"rgba(40,0,0,"+(a*.9)+")");
   ctx.globalCompositeOperation="screen";ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
  }else{
   const a=Math.pow(1-p,1.2)*.7, x=(1-p)*w*1.3-w*.15;
   const lg=ctx.createLinearGradient(x,0,x+w*.55,h);
   lg.addColorStop(0,"rgba(255,240,200,0)");
   lg.addColorStop(.5,"rgba(255,230,190,"+a+")");
   lg.addColorStop(1,"rgba(255,200,140,0)");
   ctx.globalCompositeOperation="screen";ctx.fillStyle=lg;ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
 };
 window.T4={names:NAMES};
})();
;
/* ==== trans5.js ==== */
/* ==========================================================
   trans5.js — مكتبة الانتقالات الكبيرة (٢٠٠ انتقال)
   كل انتقال دالة نقية في p (0..1) بترجع نفس حقول محرك الانتقالات:
   {a, tx, ty, s, sx, sy, rot, blur} — فبتشتغل في المعاينة والتصدير
   بنفس الكود، وكلها بترجع للحالة الطبيعية عند p=1.
   التوليد من عائلات بمعاملات، مفيش أسماء أو أصول من أي مشروع تاني.
   ========================================================== */
(function(){
 /* التحميل بيختلف بين نسخة الريبو والبيلد (effects.js ممكن تتحمّل defer)،
    فبنشغّل التوليد أول ما TRANS يبقى موجود. */
 function go(){
  if(window.__T5DONE)return;window.__T5DONE=1;
  if(typeof TRANS!=="object"||!TRANS)return;
 var E={
  lin:function(t){return t},
  smooth:function(t){return t*t*(3-2*t)},
  out:function(t){return 1-Math.pow(1-t,3)},
  expo:function(t){return t<=0?0:Math.pow(2,10*(t-1))},
  back:function(t){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)},
  bounce:function(t){return typeof eBounce==="function"?eBounce(t):E.out(t)}
 };
 var CL=function(v,a,b){return v<a?a:(v>b?b:v)};
 var A=function(p,k){return CL(p*(k||2),0,1)};
 var OWN=[];
 var add=function(k,n,f){if(!TRANS[k]){TRANS[k]={n:n,f:f};OWN.push(k)}};

 /* ١) انزلاق من ٨ اتجاهات × ٣ إيقاعات = ٢٤ */
 var DIRS=[[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"],[-1,-1,"يسار فوق"],[1,-1,"يمين فوق"],[-1,1,"يسار تحت"],[1,1,"يمين تحت"]];
 var EA=[["ناعم","out"],["خطي","lin"],["مرتد","back"]];
 DIRS.forEach(function(d){EA.forEach(function(e){
  add("sld_"+Math.abs(d[0])+Math.abs(d[1])+(d[0]<0?"l":d[0]>0?"r":"")+(d[1]<0?"u":d[1]>0?"d":"")+"_"+e[1],
   "انزلاق "+d[2]+" "+e[0],function(p,w,h){var t=1-E[e[1]](p);return {a:A(p*2),tx:t*w*.55*d[0],ty:t*h*.55*d[1]}});
 })});

 /* ٢) انزلاق بضبابية من ٨ اتجاهات × شدتين = ١٦ */
 DIRS.forEach(function(d){[6,16].forEach(function(bl){
  add("blur_"+d[2].replace(/ /g,"")+"_"+bl,"انزلاق ضبابي "+d[2]+" "+bl,
   function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.5*d[0],ty:t*h*.5*d[1],blur:(1-p)*bl}});
 })});

 /* ٣) تكبير/تصغير × ٤ شدة × ٢ إيقاع = ١٦ */
 [["تكبير",0.35],["تكبير",0.6],["تصغير",1.7],["تصغير",2.6]].forEach(function(z,i){
  ["out","back"].forEach(function(e){
   add("zoom_"+i+"_"+e,(z[0]==="تكبير"?"دخول بتكبير ":"دخول بتصغير ")+z[1]+" — "+e,
    function(p){var t=E[e](p);return {a:A(p*2),s:z[0]==="تكبير"?(1-z[1])+z[1]*t:1+(z[1]-1)*(1-t)}});
  });
 });

 /* ٤) دوران دخول من ٨ زوايا × اتجاهين = ١٦ */
 [[-0.4,0.4],[-0.8,0.8],[-1.4,1.4],[-2.2,2.2],[-3.14,3.14],[-0.2,0.2],[-1.0,1.0],[-2.8,2.8]].forEach(function(r,i){
  [1,-1].forEach(function(sgn){
   add("rotin_"+i+(sgn>0?"a":"b"),"دوران دخول "+(i+1)+" "+(sgn>0?"يمين":"شمال"),
    function(p){var t=1-E.out(p);return {a:A(p*2.5),rot:t*r[0]*sgn,s:.85+.15*E.out(p)}});
  });
 });

 /* ٥) سحق/تمدد ٦ أشكال */
 [["x",0.1],["x",0.35],["y",0.1],["y",0.35],["xy",0.2],["xy",0.5]].forEach(function(q,i){
  add("squash_"+i,"سحق "+(q[0]==="x"?"أفقي":q[0]==="y"?"رأسي":"ثنائي")+" "+q[1],
   function(p){var t=Math.max(0.02,E.out(p));var o={a:A(p*3)};
    if(q[0]==="x"||q[0]==="xy")o.sx=q[1]+(1-q[1])*t;
    if(q[0]==="y"||q[0]==="xy")o.sy=q[1]+(1-q[1])*t;return o});
 });

 /* ٦) سقوط مرتد ٦ شدات */
 [0.15,0.25,0.4,0.55,0.7,1.0].forEach(function(k,i){
  add("drop_"+i,"سقوط مرتد "+Math.round(k*100),function(p,w,h){var t=1-E.bounce(p);return {a:A(p*4),ty:-t*h*k,s:.94+.06*E.bounce(p)}});
 });

 /* ٧) قلب ٤ */
 [["x",1],["x",-1],["y",1],["y",-1]].forEach(function(q,i){
  add("flip_"+i,"قلب "+(q[0]==="x"?"أفقي":"رأسي")+(q[1]>0?" يمين":" شمال"),
   function(p){var t=Math.sin(p*Math.PI/2);var o={a:1};if(q[0]==="x")o.sx=Math.max(0.02,Math.abs(t));else o.sy=Math.max(0.02,Math.abs(t));return o});
 });

 /* ٨) قزحية من ٨ زوايا */
 DIRS.forEach(function(d,i){
  add("iris_"+i,"قزحية من "+d[2],function(p){var t=Math.max(0.02,E.out(p));return {a:A(p*3),s:t*.95+.05,tx:(1-t)*d[0]*20,ty:(1-t)*d[1]*20}});
 });

 /* ٩) جليتش ٦ */
 [8,14,20,28,36,46].forEach(function(amp,i){
  add("glitch_"+i,"جليتش "+amp,function(p,w){
   var t=1-p,ph=Math.sin(p*Math.PI*6+0.9);
   return {a:A(p*3),tx:ph*amp*1.4*t,sx:1+(ph*amp/700)*t,blur:t*2.5};
  });
 });

 /* ١٠) لف + تكبير ١٠ */
 [0.5,0.8,1.1,1.5,1.9,2.3,2.7,3.1,3.6,4.2].forEach(function(r,i){
  add("spin_"+i,"لف وتكبير "+r,function(p){var t=1-E.out(p);return {a:A(p*2),rot:t*r,s:.6+.4*E.out(p)}});
 });

 /* ١١) تلاشي بتكبير ناعم ١٠ */
 [1.04,1.08,1.12,1.18,1.25,0.96,0.92,0.88,0.82,0.75].forEach(function(z,i){
  add("soft_"+i,"ظهور ناعم "+z,function(p){var t=E.out(p);return {a:CL(p*1.6,0,1),s:1+(z-1)*(1-t)}});
 });

 /* ١٢) دوران + انزلاق ١٢ */
 [[-0.6,-1,0],[-0.6,1,0],[0.6,-1,0],[0.6,1,0],[-0.9,0,-1],[0.9,0,-1],[-0.9,0,1],[0.9,0,1],[-1.4,-1,-1],[1.4,1,1],[-1.4,1,-1],[1.4,-1,1]].forEach(function(q,i){
  add("rotsld_"+i,"دوران وانزلاق "+(i+1),function(p,w,h){var t=1-E.out(p);return {a:A(p*2.5),rot:t*q[0],tx:t*w*.4*q[1],ty:t*h*.4*q[2]}});
 });

 /* ١٣) خطوات/تقطيع ٨ */
 [2,3,4,5,6,8,10,12].forEach(function(n,i){
  add("step_"+i,"ظهور على "+n+" خطوات",function(p){var q=Math.min(1,Math.floor(p*n+0.0001)/n);return {a:q<=0?0.001:q,s:1}});
 });

 /* ١٤) ميل/قص ٨ */
 [[1,-0.35],[1,0.35],[-1,-0.35],[-1,0.35],[1,-0.6],[1,0.6],[-1,-0.6],[-1,0.6]].forEach(function(q,i){
  add("skew_"+i,"ميل "+(i+1),function(p,w){var t=1-E.out(p);return {a:A(p*2.5),rot:t*q[1]*.5,sx:Math.max(.05,1-Math.abs(t*q[1])),tx:t*w*.25*q[0]}});
 });

 /* ١٥) انزلاق مرتد ٨ اتجاهات */
 DIRS.forEach(function(d,i){
  add("sldb_"+i,"انزلاق مرتد "+d[2],function(p,w,h){var t=1-E.bounce(p);return {a:A(p*3),tx:t*w*.5*d[0],ty:t*h*.5*d[1]}});
 });

 /* ١٦) ضبابية دخول من ٤ جهات × شدتين */
 [["x",-1],["x",1],["y",-1],["y",1]].forEach(function(q,i){[8,18].forEach(function(bl){
  add("bl_"+i+"_"+bl,"دخول ضبابي "+(q[0]==="x"?"أفقي":"رأسي")+" "+bl,
   function(p,w,h){var t=1-E.out(p);var o={a:CL(p*1.8,0,1),blur:t*bl};
    if(q[0]==="x")o.tx=t*w*.25*q[1];else o.ty=t*h*.25*q[1];return o});
 })});

 /* ١٧) من الزاوية للوسط ٨ */
 DIRS.forEach(function(d,i){
  add("corner_"+i,"من "+d[2]+" للوسط",function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.45*d[0],ty:t*h*.45*d[1],s:.7+.3*E.out(p)}});
 });

 /* ١٨) سقوط مع دوران ٨ */
 [0.4,0.8,1.2,1.6,-0.4,-0.8,-1.2,-1.6].forEach(function(r,i){
  add("droprot_"+i,"سقوط ودوران "+(i+1),function(p,h){var t=1-E.bounce(p);return {a:A(p*3),ty:-t*(h||1)*.3,rot:t*r}});
 });

 /* ١٩) نبض ٨ */
 [0.06,0.1,0.16,0.22,0.3,0.4,0.5,0.65].forEach(function(k,i){
  add("pulse_"+i,"نبض "+Math.round(k*100),function(p){var s=1+k*Math.sin(p*Math.PI);return {a:A(p*3),s:s}});
 });

 /* ٢٠) ستارة ٨ */
 [[1,0],[1,1],[0,0],[0,1],[1,2],[1,3],[0,2],[0,3]].forEach(function(q,i){
  add("curtain_"+i,"ستارة "+(i+1),function(p){var t=Math.max(.02,E.out(p));var o={a:A(p*2)};
   if(q[0])o.sy=t;else o.sx=t;
   o.tx=(1-t)*8*(q[1]%2?1:-1);return o});
 });

 /* ٢١) انزلاق + تكبير ١٢ */
 var ZO=[[0.7,"تصغير"],[1.25,"تكبير"],[1.6,"تكبير قوي"]];
 [[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"]].forEach(function(d){
  ZO.forEach(function(z){
   add("sldz_"+d[2].replace(/ /g,"")+"_"+z[0],"انزلاق "+d[2]+" "+z[1],
    function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.45*d[0],ty:t*h*.45*d[1],s:1+(z[0]-1)*(1-E.out(p))}});
  });
 });

 /* تنظيف: أي انتقال مالوش تأثير مرئي أو مش بيرجع للحالة الطبيعية بيتشال */
 try{
  var bad=[],W=1000,H=600;
  for(var oi=0;oi<OWN.length;oi++){
   var k=OWN[oi],e=TRANS[k];if(!e||typeof e.f!=="function"){bad.push(k);continue}
   var p5=e.f(0.5,W,H),p1=e.f(1,W,H);
   if(!p5||!p1){bad.push(k);continue}
   var vis=Math.abs((p5.a===undefined?1:p5.a)-1)>0.05||Math.abs(p5.tx||0)>2||Math.abs(p5.ty||0)>2||
     Math.abs((p5.s===undefined?1:p5.s)-1)>0.02||Math.abs((p5.sx===undefined?1:p5.sx)-1)>0.02||
     Math.abs((p5.sy===undefined?1:p5.sy)-1)>0.02||Math.abs(p5.rot||0)>0.02||(p5.blur||0)>1;
   var rest=Math.abs((p1.a===undefined?1:p1.a)-1)<0.01&&Math.abs(p1.tx||0)<0.5&&Math.abs(p1.ty||0)<0.5&&
     Math.abs((p1.s===undefined?1:p1.s)-1)<0.01&&Math.abs((p1.sx===undefined?1:p1.sx)-1)<0.01&&
     Math.abs((p1.sy===undefined?1:p1.sy)-1)<0.01&&Math.abs(p1.rot||0)<0.01;
   if(!vis||!rest)bad.push(k);
  }
  bad.forEach(function(k){try{delete TRANS[k]}catch(e){}});
  window.__TRANS5={mine:OWN.length,alive:OWN.filter(function(k){return !!TRANS[k]}).length,bad:bad.length,badKeys:bad.slice(0,20)};
 }catch(e){try{console.error("trans5 clean",e)}catch(_){}}
}
 if(typeof TRANS==="object"&&TRANS)go();
 else{document.addEventListener("DOMContentLoaded",go);addEventListener("load",go);}
})();
;
/* ==== trans6.js ==== */
/* ==========================================================
   trans6.js — دخولات وخروجات (٢٠٠ دخول + ٢٠٠ خروج)
   كل بريسِت دالة نقية في p بترجع حقول محرك الانتقالات نفسها
   ({a,tx,ty,s,sx,sy,rot,blur,clip,circ}), بترجع للحالة الطبيعية عند p=1،
   والخروج هو نفسه الدخول معكوس في الزمن (p → 1-p).
   التوليد من عائلات بمعاملات — مفيش أسماء أو أصول من أي مشروع تاني.
   ========================================================== */
(function(){
 function go(){
  if(window.__T6DONE)return;window.__T6DONE=1;
  if(typeof TRANS!=="object"||!TRANS)return;
  var E={
   lin:function(t){return t},
   smooth:function(t){return t*t*(3-2*t)},
   out:function(t){return 1-Math.pow(1-t,3)},
   in:function(t){return t*t*t},
   back:function(t){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)},
   elastic:function(t){if(t<=0)return 0;if(t>=1)return 1;return Math.pow(2,-10*t)*Math.sin((t*10-.75)*(2*Math.PI/3))+1}
  };
  var CL=function(v,a,b){return v<a?a:(v>b?b:v)};
  var OWN=[];
  var add=function(k,n,f,io){
   if(TRANS[k])return;
   TRANS[k]={n:n,f:f,io:io};
   OWN.push(k);
  };
  var mirror=function(f){return function(p,w,h){return f(1-p,w,h)}};

  /* ===== ١) انزلاق من ٨ اتجاهات × ٥ إيقاعات = ٤٠ ===== */
  var DIRS=[[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"],[-1,-1,"يسار فوق"],[1,-1,"يمين فوق"],[-1,1,"يسار تحت"],[1,1,"يمين تحت"]];
  var EASE=[["ناعم","out"],["خطي","lin"],["مرتد","back"],["مرن","elastic"],["بطيء","in"]];
  DIRS.forEach(function(d){EASE.forEach(function(e){
   var key="in_slide_"+Math.abs(d[0])+Math.abs(d[1])+(d[0]<0?"l":d[0]>0?"r":"")+(d[1]<0?"u":d[1]>0?"d":"")+"_"+e[1];
   var f=function(p,w,h){var t=1-E[e[1]](p);return {a:CL(p*2.5,0,1),tx:t*w*.6*d[0],ty:t*h*.6*d[1]}};
   add(key,"دخول انزلاق "+d[2]+" "+e[0],f,"in");
   add(key.replace("in_","out_"),"خروج انزلاق "+d[2]+" "+e[0],mirror(f),"out");
  })});

  /* ===== ٢) انزلاق بضبابية: ٨ اتجاهات × ٣ شدات = ٢٤ ===== */
  DIRS.forEach(function(d){[5,12,22].forEach(function(bl){
   var key="in_slideblur_"+d[2].replace(/ /g,"")+"_"+bl;
   var f=function(p,w,h){var t=1-E.out(p);return {a:CL(p*2.2,0,1),tx:t*w*.5*d[0],ty:t*h*.5*d[1],blur:(1-p)*bl}};
   add(key,"دخول ضبابي "+d[2]+" "+bl,f,"in");
   add(key.replace("in_","out_"),"خروج ضبابي "+d[2]+" "+bl,mirror(f),"out");
  })});

  /* ===== ٣) تكبير من مقياس ابتدائي × ٤ إيقاعات = ٢٠ ===== */
  [.15,.35,.55,.75,.9].forEach(function(s0){["out","back","elastic","smooth"].forEach(function(e){
   var key="in_scale_"+Math.round(s0*100)+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*3,0,1),s:s0+(1-s0)*k}};
   add(key,"دخول تكبير من "+Math.round(s0*100)+"% — "+e,f,"in");
   add(key.replace("in_","out_"),"خروج تصغير لـ"+Math.round(s0*100)+"% — "+e,mirror(f),"out");
  })});

  /* ===== ٤) دوران دخول: ٤ زوايا × ٣ إيقاعات = ١٢ ===== */
  [-90,90,180,270].forEach(function(ang){["out","back","smooth"].forEach(function(e){
   var key="in_rot_"+ang+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),rot:(1-k)*ang*Math.PI/180,s:.6+.4*k}};
   add(key,"دخول دوران "+ang+"° "+e,f,"in");
   add(key.replace("in_","out_"),"خروج دوران "+ang+"° "+e,mirror(f),"out");
  })});

  /* ===== ٥) دوران + تكبير: ٣ سرعات × ٤ = ١٢ ===== */
  [1,2,3].forEach(function(sp){["out","back","elastic","smooth"].forEach(function(e){
   var key="in_spin_"+sp+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),rot:(1-k)*Math.PI*sp,s:.3+.7*k}};
   add(key,"دخول لف وتكبير "+sp+"x "+e,f,"in");
   add(key.replace("in_","out_"),"خروج لف وتصغير "+sp+"x "+e,mirror(f),"out");
  })});

  /* ===== ٦) ظهور مع صعود/هبوط: ٤ اتجاهات × ٣ مسافات = ١٢ ===== */
  [[0,-1,"من تحت"],[0,1,"من فوق"],[-1,0,"من اليمين"],[1,0,"من الشمال"]].forEach(function(d){
   [.08,.18,.3].forEach(function(k){
    var key="in_fade_"+d[2].replace(/ /g,"")+"_"+Math.round(k*100);
    var f=function(p,w,h){var t=1-E.out(p);return {a:CL(p*1.6,0,1),tx:t*w*k*d[0],ty:t*h*k*d[1]}};
    add(key,"دخول تلاشي "+d[2]+" "+Math.round(k*100),f,"in");
    add(key.replace("in_","out_"),"خروج تلاشي "+d[2]+" "+Math.round(k*100),mirror(f),"out");
   })});

  /* ===== ٧) كشف بقناع مستطيل من ٤ جهات × ٣ إيقاعات = ١٢ ===== */
  [[0,"من اليمين"],[1,"من الشمال"],[2,"من فوق"],[3,"من تحت"]].forEach(function(side){
   ["out","smooth","lin"].forEach(function(e){
    var key="in_wipe_"+side[0]+"_"+e;
    var f=function(p,w,h){var k=E[e](p),r;
     if(side[0]===0)r=[0,0,k*w,h];else if(side[0]===1)r=[w-k*w,0,k*w,h];
     else if(side[0]===2)r=[0,0,w,k*h];else r=[0,h-k*h,w,k*h];
     return {a:1,clip:r}};
    add(key,"دخول كشف "+side[1]+" "+e,f,"in");
    add(key.replace("in_","out_"),"خروج كشف "+side[1]+" "+e,mirror(f),"out");
   })});

  /* ===== ٨) قزحية/دائرة: ٣ مقاسات × ٢ = ٦ ===== */
  [.6,.9,1.4].forEach(function(k0){["out","smooth"].forEach(function(e){
   var key="in_iris_"+Math.round(k0*100)+"_"+e;
   var f=function(p,w,h){var k=E[e](p);return {a:1,circ:{x:w/2,y:h/2,r:Math.hypot(w,h)*.55*k*k0}}};
   var fo=function(p,w,h){var k=E[e](p);return {a:1,circ:{x:w/2,y:h/2,r:Math.hypot(w,h)*.55*k*k0*.7}}};
   add(key,"دخول قزحية "+Math.round(k0*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج قزحية "+Math.round(k0*100)+" "+e,mirror(fo),"out");
  })});

  /* ===== ٩) ارتداد واستقرار: ٤ مسافات × ٣ = ١٢ ===== */
  [.1,.2,.3,.45].forEach(function(d){["back","elastic","out"].forEach(function(e){
   var key="in_bounce_"+Math.round(d*100)+"_"+e;
   var f=function(p,w,h){var t=1-E[e](p);return {a:CL(p*2,0,1),ty:t*h*d,s:1-Math.abs(t)*.06}};
   add(key,"دخول ارتداد "+Math.round(d*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج ارتداد "+Math.round(d*100)+" "+e,mirror(f),"out");
  })});

  /* ===== ١٠) ستائر/شرائح: ٤ اتجاهات × ٣ = ١٢ ===== */
  [[0,"رأسي"],[1,"أفقي"]].forEach(function(o){
   [3,5,8].forEach(function(n){["out","smooth"].forEach(function(e){
    var key="in_blinds_"+o[0]+"_"+n+"_"+e;
    var f=function(p,w,h){var k=E[e](p),rs=[];
     for(var i=0;i<n;i++){var band=(o[0]===0)?[0,i*h/n,w,k*h/n]:[i*w/n,0,k*w/n,h];rs.push(band)}
     return {a:1,rects:rs}};
    add(key,"دخول ستارة "+o[1]+" "+n+" "+e,f,"in");
    add(key.replace("in_","out_"),"خروج ستارة "+o[1]+" "+n+" "+e,mirror(f),"out");
   })});
  });

  /* ===== ١١) قلب: محورين × ٢ = ٤ ===== */
  [["x","أفقي"],["y","رأسي"]].forEach(function(ax){["out","smooth"].forEach(function(e){
   var key="in_flip_"+ax[0]+"_"+e;
   var f=function(p){var k=E[e](p),c=Math.abs(Math.cos((1-k)*Math.PI/2));
    return {a:CL(p*2,0,1),sx:ax[0]==="x"?Math.max(.02,c):1,sy:ax[0]==="y"?Math.max(.02,c):1}};
   add(key,"دخول قلب "+ax[1]+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج قلب "+ax[1]+" "+e,mirror(f),"out");
  })});

  /* ===== ١٢) سحق وتمدد: ٣ نسب × ٢ = ٦ ===== */
  [.3,.5,.7].forEach(function(k0){["out","back"].forEach(function(e){
   var key="in_squash_"+Math.round(k0*100)+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),sx:k0+(1-k0)*k,sy:1.25-.25*k}};
   add(key,"دخول سحق "+Math.round(k0*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج سحق "+Math.round(k0*100)+" "+e,mirror(f),"out");
  })});

  /* ===== ١٣) ميل ودخول: ٤ زوايا = ٤ ===== */
  [-20,-10,10,20].forEach(function(deg){
   var key="in_tilt_"+deg;
   var f=function(p){var k=E.out(p);return {a:CL(p*2,0,1),rot:(1-k)*deg*Math.PI/180,tx:(1-k)*40,s:.85+.15*k}};
   add(key,"دخول ميل "+deg+"°",f,"in");
   add(key.replace("in_","out_"),"خروج ميل "+deg+"°",mirror(f),"out");
  });

  /* ===== ١٤) انزلاق مع تجاوز: ٤ اتجاهات × ٢ = ٨ ===== */
  DIRS.slice(0,4).forEach(function(d){[1.12,1.3].forEach(function(ov){
   var key="in_overshoot_"+d[2].replace(/ /g,"")+"_"+Math.round(ov*100);
   var f=function(p,w,h){var k=E.back(p),t=(1-k)*ov;return {a:CL(p*2.5,0,1),tx:t*w*.5*d[0],ty:t*h*.5*d[1]}};
   add(key,"دخول تجاوز "+d[2]+" "+Math.round(ov*100),f,"in");
   add(key.replace("in_","out_"),"خروج تجاوز "+d[2]+" "+Math.round(ov*100),mirror(f),"out");
  })});

  /* ===== ١٥) سقوط من فوق بارتداد: ٤ مسافات = ٤ ===== */
  [.6,.9,1.3,1.8].forEach(function(hh){
   var key="in_drop_"+Math.round(hh*100);
   var f=function(p,w,h){var t=1-E.back(p);return {a:CL(p*3,0,1),ty:-t*h*hh*.4,s:1-Math.abs(t)*.04}};
   add(key,"دخول سقوط "+Math.round(hh*100),f,"in");
   add(key.replace("in_","out_"),"خروج سقوط "+Math.round(hh*100),mirror(f),"out");
  });

  /* ===== ١٦) دفعة مع تعتيم: ٤ اتجاهات = ٤ ===== */
  DIRS.slice(0,4).forEach(function(d){
   var key="in_push_"+d[2].replace(/ /g,"");
   var f=function(p,w,h){var t=1-E.smooth(p);return {a:.35+.65*CL(p*1.6,0,1),tx:t*w*.9*d[0],ty:t*h*.9*d[1],s:1+.12*t}};
   add(key,"دخول دفعة "+d[2],f,"in");
   add(key.replace("in_","out_"),"خروج دفعة "+d[2],mirror(f),"out");
  });

  /* ===== ١٧) ظهور متدرج (خطوات): ٣ خطوات × ٢ = ٦ ===== */
  [3,5,8].forEach(function(n){["lin","smooth"].forEach(function(e){
   var key="in_steps_"+n+"_"+e;
   var f=function(p){var k=E[e](p);return {a:Math.min(1,Math.ceil(k*n)/n),s:.94+.06*k}};
   add(key,"دخول خطوات "+n+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج خطوات "+n+" "+e,mirror(f),"out");
  })});

  /* ===== ١٨) تكبير مع ضبابية: ٤ شدات = ٤ ===== */
  [4,8,14,22].forEach(function(bl){
   var key="in_zoomb_"+bl;
   var f=function(p){var k=E.out(p);return {a:CL(p*2,0,1),s:.7+.3*k,blur:(1-k)*bl}};
   add(key,"دخول تكبير ضبابي "+bl,f,"in");
   add(key.replace("in_","out_"),"خروج تصغير ضبابي "+bl,mirror(f),"out");
  });

  window.__T6={in:OWN.filter(function(k){return k.indexOf("in_")===0}).length,
               out:OWN.filter(function(k){return k.indexOf("out_")===0}).length,
               keys:OWN};
 }
 if(typeof TRANS==="object"&&TRANS)go();
 else{var n=0,t=setInterval(function(){n++;if((typeof TRANS==="object"&&TRANS)||n>200){clearInterval(t);go()}},40)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);
})();
;
/* ==== anim7.js ==== */
/* ==========================================================
   anim7.js — ٢٠٠ حركة مستمرة (تحريك)
   كل حركة دالة نقية f(lt,dur,w,h) بترجع نفس حقول محرك الانتقال
   ({a,tx,ty,s,sx,sy,rot,blur,clip,circ})، والزمن جاي من التايم لاين
   بتاعنا مش من ساعة النظام، فالمعاينة والتصدير بيدّوا نفس الشكل فريم فريم.
   الحركات كلها دورية وبتبدأ من الحالة الطبيعية عند lt=0 عشان مفيش قفزة.
   مفيش أي أصل أو كود من مشروع تاني — كلها معادلات.
   ========================================================== */
(function(){
 if(window.__A7)return;
 var L={},OWN=[];
 var TAU=Math.PI*2;
 function add(k,n,f){if(L[k])return;L[k]={n:n,f:f};OWN.push(k)}
 function osc(lt,sp){return Math.sin(TAU*sp*lt)}          /* -1..1 */
 function pos(lt,sp){return .5+.5*Math.sin(TAU*sp*lt)}    /* 0..1 */
 function rad(d){return d*Math.PI/180}

 /* ١) نبض تكبير: ٤ شِدّات × ٤ سرعات = ١٦ */
 [.04,.09,.15,.22].forEach(function(a){[.8,1.4,2.2,3.2].forEach(function(sp){
  add("an_pulse_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض تكبير "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {s:1+a*osc(lt,sp)}});
 })});

 /* ٢) نبض أفقي (عرض): ٣ × ٣ = ٩ */
 [.05,.1,.16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_pulsex_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض عرض "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {sx:1+a*osc(lt,sp)}});
 })});

 /* ٣) نبض رأسي (طول): ٣ × ٣ = ٩ */
 [.05,.1,.16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_pulsey_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض طول "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {sy:1+a*osc(lt,sp)}});
 })});

 /* ٤) اهتزاز أفقي: ٣ × ٣ = ٩ */
 [.01,.02,.035].forEach(function(a){[6,9,13].forEach(function(sp){
  add("an_shakex_"+Math.round(a*1000)+"_"+sp,
   "اهتزاز أفقي "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w){return {tx:a*w*osc(lt,sp)}});
 })});

 /* ٥) اهتزاز رأسي: ٣ × ٣ = ٩ */
 [.01,.02,.035].forEach(function(a){[6,9,13].forEach(function(sp){
  add("an_shakey_"+Math.round(a*1000)+"_"+sp,
   "اهتزاز رأسي "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){return {ty:a*h*osc(lt,sp)}});
 })});

 /* ٦) مدار دائري: ٣ أنصاف × ٣ سرعات = ٩ */
 [.02,.04,.07].forEach(function(a){[.8,1.6,2.6].forEach(function(sp){
  add("an_orbit_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "مدار دائري "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){
    return {tx:a*w*(Math.cos(TAU*sp*lt)-1),ty:a*h*Math.sin(TAU*sp*lt)}});
 })});

 /* ٧) دوران مستمر: ٣ سرعات × ٢ اتجاه = ٦ */
 [.15,.35,.7].forEach(function(sp){[1,-1].forEach(function(dr){
  add("an_spin_"+String(sp).replace(".","")+"_"+(dr>0?"cw":"ccw"),
   "دوران مستمر "+sp+" لفة/ث "+(dr>0?"مع عقارب":"عكس عقارب"),
   function(lt){return {rot:TAU*sp*lt*dr}});
 })});

 /* ٨) تمايل دوران: ٣ زوايا × ٣ سرعات = ٩ */
 [4,9,16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_wob_"+a+"_"+String(sp).replace(".",""),
   "تمايل دوران "+a+"° سرعة "+sp,function(lt){return {rot:rad(a)*osc(lt,sp)}});
 })});

 /* ٩) طفو: ٣ مسافات × ٣ سرعات = ٩ */
 [.015,.03,.055].forEach(function(a){[.4,.8,1.4].forEach(function(sp){
  add("an_float_"+Math.round(a*1000)+"_"+String(sp).replace(".",""),
   "طفو "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){return {ty:-a*h*osc(lt,sp)}});
 })});

 /* ١٠) وميض: ٣ عُمق × ٣ سرعات = ٩ */
 [.35,.6,.85].forEach(function(dp){[1.5,3,5].forEach(function(sp){
  add("an_flick_"+Math.round(dp*100)+"_"+String(sp).replace(".",""),
   "وميض "+Math.round(dp*100)+"% سرعة "+sp,function(lt){return {a:1-dp*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ١١) نبض ضبابي: ٣ شِدّات × ٣ سرعات = ٩ */
 [4,9,16].forEach(function(b){[.8,1.6,2.6].forEach(function(sp){
  add("an_blur_"+b+"_"+String(sp).replace(".",""),
   "نبض ضبابي "+b+"px سرعة "+sp,function(lt){return {blur:b*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ١٢) زوم دريفت: ٣ شِدّات × ٢ اتجاه = ٦ */
 [.08,.16,.28].forEach(function(a){[1,-1].forEach(function(dr){
  add("an_zoom_"+Math.round(a*100)+"_"+(dr>0?"in":"out"),
   "زوم مستمر "+Math.round(a*100)+"% "+(dr>0?"داخل":"خارج"),
   function(lt){return {s:1+dr*a*.5*(1-Math.cos(TAU*.25*lt))}});
 })});

 /* ١٣) بانوراما: ٤ اتجاهات × ٢ مسافات = ٨ */
 [[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"]].forEach(function(d){
  [.03,.07].forEach(function(a){
   add("an_pan_"+(d[2])+"_"+Math.round(a*100),
    "بانوراما "+d[2]+" "+Math.round(a*100)+"%",function(lt,du,w,h){
     return {tx:a*w*d[0]*osc(lt,.5),ty:a*h*d[1]*osc(lt,.5)}});
  })
 });

 /* ١٤) ارتداد: ٣ ارتفاعات × ٣ سرعات = ٩ */
 [.02,.045,.08].forEach(function(a){[1.2,2.2,3.4].forEach(function(sp){
  add("an_bounce_"+Math.round(a*1000)+"_"+String(sp).replace(".",""),
   "ارتداد "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){
    return {ty:-a*h*Math.abs(Math.sin(Math.PI*sp*lt))}});
 })});

 /* ١٥) تأرجح من القاعدة: ٣ زوايا × ٣ سرعات = ٩ */
 [5,10,18].forEach(function(a){[.9,1.6,2.6].forEach(function(sp){
  add("an_swing_"+a+"_"+String(sp).replace(".",""),
   "تأرجح "+a+"° سرعة "+sp,function(lt,d,w){
    var r=rad(a)*osc(lt,sp);return {rot:r,tx:-Math.sin(r)*w*.18}});
 })});

 /* ١٦) ضغط وتمدد: ٣ شِدّات × ٣ سرعات = ٩ */
 [.06,.12,.2].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_squash_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "ضغط وتمدد "+Math.round(a*100)+"% سرعة "+sp,function(lt){
    var v=osc(lt,sp);return {sx:1+a*v,sy:1-a*v}});
 })});

 /* ١٧) رجفة: ٣ شِدّات × ٣ سرعات = ٩ */
 [.006,.012,.02].forEach(function(a){[7,11,16].forEach(function(sp){
  var OX=.6*Math.sin(1.3),OY=1+.6*Math.sin(.7);
  add("an_jitter_"+Math.round(a*1000)+"_"+sp,
   "رجفة "+(a*100).toFixed(1)+"% سرعة "+sp,function(lt,d,w,h){
    return {tx:a*w*(Math.sin(TAU*sp*lt)+.6*Math.sin(TAU*sp*2.7*lt+1.3)-OX),
            ty:a*h*(Math.cos(TAU*sp*1.7*lt)+.6*Math.sin(TAU*sp*3.1*lt+.7)-OY)}});
 })});

 /* ١٨) مسح ضوئي: ٣ سرعات × ٢ محور = ٦ */
 [.5,1,1.8].forEach(function(sp){[0,1].forEach(function(ax){
  add("an_wipe_"+String(sp).replace(".","")+"_"+(ax?"v":"h"),
   "مسح "+(ax?"رأسي":"أفقي")+" سرعة "+sp,function(lt,d,w,h){
    var k=1-.35*.5*(1-Math.cos(TAU*sp*lt));
    if(k>=.999)return {};
    return ax?{clip:[0,0,w,h*k]}:{clip:[0,0,w*k,h]}});
 })});

 /* ١٩) قزحية نبض: ٣ سرعات × ٣ عُمق = ٩ */
 [.5,1,1.8].forEach(function(sp){[.55,.72,.88].forEach(function(dp){
  add("an_iris_"+String(sp).replace(".","")+"_"+Math.round(dp*100),
   "قزحية "+Math.round(dp*100)+"% سرعة "+sp,function(lt){
    return {circ:1-dp*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ٢٠) تلاشي مع نبض: ٣ سرعات × ٣ عُمق = ٩ */
 [1,2,3].forEach(function(sp){[.3,.5,.7].forEach(function(dp){
  add("an_fadep_"+sp+"_"+Math.round(dp*100),
   "تلاشي نابض "+Math.round(dp*100)+"% سرعة "+sp,function(lt){
    return {a:1-dp*.5*(1-Math.cos(TAU*sp*lt)),s:1+.15*dp*osc(lt,sp)}});
 })});

 /* ٢١) دوران مع نبض: ٣ سرعات × ٣ شِدّات = ٩ */
 [.5,1,2].forEach(function(sp){[.05,.1,.16].forEach(function(a){
  add("an_spinp_"+String(sp).replace(".","")+"_"+Math.round(a*100),
   "دوران نابض "+sp+" لفة/ث "+Math.round(a*100)+"%",function(lt){
    return {rot:TAU*sp*lt,s:1+a*osc(lt,sp*2)}});
 })});

 /* ٢٢) ارتداد دوران: ٣ سرعات × ٣ زوايا = ٩ */
 [1.2,2.2,3.4].forEach(function(sp){[6,12,20].forEach(function(a){
  add("an_rotb_"+String(sp).replace(".","")+"_"+a,
   "ارتداد دوران "+a+"° سرعة "+sp,function(lt,d,w,h){
    var k=Math.abs(Math.sin(Math.PI*sp*lt));
    return {rot:rad(a)*k,ty:-h*.012*k}});
 })});

 /* ٢٣) نبضة قلب: ٥ سرعات = ٥ */
 function beat(ph){
  var p1=Math.max(0,Math.sin(Math.PI*Math.min(1,ph/.22)));
  var p2=Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,ph-.3)/.22)));
  return p1+.55*p2;
 }
 [.9,1.3,1.8,2.4,3.2].forEach(function(sp){
  add("an_beat_"+String(sp).replace(".",""),
   "نبضة قلب سرعة "+sp,function(lt){return {s:1+.1*beat((lt*sp)%1)}});
 });

 window.LOOP=L;
 window.__A7={count:OWN.length,keys:OWN,names:OWN.map(function(k){return L[k].n})};

 /* ---- الوصل بمحرك الرسم: نلفّ trState عشان الحركة تدخل في المعاينة والتصدير ---- */
 function wire(){
  if(typeof trState!=="function"||trState.__a7)return false;
  var _ts=trState;
  var w=function(c,t,w2,h){
   var o=_ts.apply(this,arguments);
   if(c&&c.an&&L[c.an]){
    var r=null;
    try{r=L[c.an].f(t-c.start,c.dur||1,w2,h)}catch(e){r=null}
    if(r){
     if(r.a!==undefined)o.a*=r.a;
     if(r.tx)o.tx+=r.tx;
     if(r.ty)o.ty+=r.ty;
     if(r.s)o.s*=r.s;
     if(r.sx)o.sx*=r.sx;
     if(r.sy)o.sy*=r.sy;
     if(r.rot)o.rot+=r.rot;
     if(r.blur)o.blur+=r.blur;
     if(r.clip)o.clip=r.clip;
     if(r.circ!==undefined&&r.circ!==null)o.circ=r.circ;
    }
   }
   return o;
  };
  w.__a7=1;
  trState=w;
  return true;
 }
 if(!wire()){var n=0,iv=setInterval(function(){n++;if(wire()||n>200)clearInterval(iv)},40)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wire);else setTimeout(wire,0);
})();
;
/* ==== presets-lib.js ==== */
/* presets-lib.js — مكتبة البريستس الموحدة (بحث + معاينة حية قبل التطبيق)
   تابات: انتقالات / دخولات / خروجات / ألوان. كل عنصر ليه معاينة حية بتشتغل بنفس
   دالة الانتقال الحقيقية (TRANS[k].f) على عنصر نموذجي، والتطبيق بيروح على الكليب المحدد.
   PLIB.open(tab) — تفتح المكتبة. */
(function(){
 if(window.PLIB)return;
 var TABS=[["trans","انتقالات"],["in","دخولات"],["out","خروجات"],["anim","تحريك"],["pal","ألوان"]];
 var state={tab:"trans",q:"",sel:null,raf:0,t0:0};
 var ov=null,pv=null,pvg=null,pvName=null,grid=null,searchEl=null,tabEl=null,statEl=null,applyBtn=null;
 var useBar=null,useRow=null,useNote=null,useTitle=null,useBtnTop=null,useBtnNew=null;

 function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
 function transKeys(io){
  var out=[];
  for(var k in TRANS){
   if(k==="none"||TRANS[k].gl!==undefined)continue;
   var t=TRANS[k]||{};
   if(io){if(t.io!==io)continue}
   else if(t.io)continue;          /* الدخولات والخروجات ليها تابها لوحدها */
   out.push(k);
  }
  return out;
 }
 function palList(){return (window.PALETTES||[]).map(function(p,i){return {k:p.id||String(i),n:p.name,p:p,kind:"pal"}})}

 /* ---- ستايلاتك: عدّاد + آخر استخدام + مفضلة (الستايلات الأربعين) ----
    كل حاجة في مفتاح localStorage لوحدها (مش جوه goby.ui16.settings: حفظ الإعدادات
    بيكتب الأوبجكت كله فأي مفتاح جواه بيتمسح مع أول حفظ من نافذة الإعدادات):
      goby.plib.use40   {id:عدد مرات الاستخدام}
      goby.plib.last40  {id:وقت آخر استخدام}
      goby.plib.fav40   [ids المفضلة]
      goby.plib.mode40  "top" | "new"
    العدّاد بيزيد مرة واحدة لكل ستايل بيتحط على التايم لاين. */
 var USE_KEY="goby.plib.use40",LAST_KEY="goby.plib.last40",FAV_KEY="goby.plib.fav40",MODE_KEY="goby.plib.mode40",USE_MAX=8,LAST_CLIP=null;
 function readJSON(k,d){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v}catch(e){return d}}
 function writeJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
 function useMap(){var v=readJSON(USE_KEY,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
 function lastMap(){var v=readJSON(LAST_KEY,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
 function favArr(){var v=readJSON(FAV_KEY,[]);return Array.isArray(v)?v:[]}
 function isFav(id){return favArr().indexOf(id)>=0}
 function toggleFav(id){
  var a=favArr(),i=a.indexOf(id);
  if(i>=0)a.splice(i,1);else a.unshift(id);
  writeJSON(FAV_KEY,a);try{paintUsed()}catch(e){}
  return i<0;
 }
 function curMode(){return readJSON(MODE_KEY,"top")==="new"?"new":"top"}
 function setMode(m){writeJSON(MODE_KEY,m==="new"?"new":"top");try{paintUsed()}catch(e){}}
 function useCount(id){return +useMap()[id]||0}
 function lastUsed(id){return +lastMap()[id]||0}
 function styleUsed(id,clipId){
  if(!id)return;
  /* القسم ولوحة الأداة الاتنين بينادوا على نفس الإضافة — الكليب الواحد بيتعد مرة */
  if(clipId!=null){if(LAST_CLIP===clipId)return;LAST_CLIP=clipId}
  var m=useMap();m[id]=(+m[id]||0)+1;writeJSON(USE_KEY,m);
  var l=lastMap();l[id]=Date.now();writeJSON(LAST_KEY,l);
  try{paintUsed()}catch(e){}
 }
 function ago(ts){
  if(!ts)return "";
  var d=Date.now()-ts;if(d<0)d=0;
  var mi=Math.floor(d/60000);
  if(mi<1)return "الآن";
  if(mi<60)return "من "+mi+" دقيقة";
  var h=Math.floor(mi/60);
  if(h<24)return "من "+h+" ساعة";
  var dd=Math.floor(h/24);
  if(dd===1)return "امبارح";
  if(dd<7)return "من "+dd+" يوم";
  var w=Math.floor(dd/7);
  if(w<5)return "من "+w+" أسبوع";
  return "من "+Math.max(1,Math.floor(dd/30))+" شهر";
 }
 /* عناصر الستايلات الأربعين + العدّاد وآخر استخدام والمفضلة والوسوم */
 function styleItems(){
  var defs=(window.STYLES40&&window.STYLES40.defs)||[];
  if(!defs.length)return [];
  var m=useMap(),lm=lastMap(),fv=favArr();
  return defs.map(function(s,i){
   var tags=["نص","ستايل","style","text"];
   try{var t=window.STYLES40&&STYLES40.tags&&STYLES40.tags(s);if(t&&t.length)tags=tags.concat(t)}catch(e){}
   var c=+m[s.id]||0,fav=fv.indexOf(s.id)>=0;
   if(c>0)tags.push("مستخدم","اتستخدم");
   else tags.push("جديد","ما استخدمتش");
   if(fav)tags.push("مفضلة","مفضل");
   return {k:s.id,n:s.n,kind:"style",tags:tags,c:c,last:+lm[s.id]||0,fav:fav,i:i};
  });
 }
 /* ترتيب القسم: المفضلة الأول دايمًا، وبعدها حسب الوضع —
    «الأكثر» عدد المرات (والتعادل بترتيب الأربعين)، «الأحدث» وقت آخر استخدام (والتعادل بترتيب الأربعين). */
 function sectionList(){
  var L=styleItems();
  if(!L.length)return [];
  var nw=curMode()==="new";
  var cmp=nw
   ?function(a,b){return (b.last-a.last)||(a.i-b.i)}
   :function(a,b){return (b.c-a.c)||(a.i-b.i)};
  var fav=L.filter(function(x){return x.fav}).sort(cmp);
  var rest=L.filter(function(x){return !x.fav}).sort(cmp);
  return fav.concat(rest).slice(0,USE_MAX);
 }
 function usedList(){return sectionList()}
 function ensureStyles(){
  if(window.STYLES40)return Promise.resolve(true);
  if(window.__plibS40)return window.__plibS40;
  var pr;
  if(window.STU&&STU.loadTool)pr=STU.loadTool("styles40");
  else pr=new Promise(function(res){
   var s=document.createElement("script");s.src="st-styles40.js";s.async=true;
   s.onload=function(){res(!!window.STYLES40)};s.onerror=function(){res(false)};
   document.head.appendChild(s);
  });
  window.__plibS40=Promise.resolve(pr).then(function(ok){window.__plibS40=null;return ok});
  return window.__plibS40;
 }
 function addStyle(id){
  var tool=(window.STC&&STC.get)?STC.get("styles40"):null;
  if(!tool){ensureStyles().then(function(ok){if(ok)addStyle(id);else toast&&toast("الستايلات مش متحمّلة")});return null}
  var params={kind:id};
  try{params=Object.assign({},tool.defaults?tool.defaults():{},{kind:id})}catch(e){}
  var c=null;
  try{c=window.STCLIP&&STCLIP.addToTimeline({tool:"styles40",params:params,dur:params.dur||6})}catch(e){}
  if(!c){toast&&toast("مش قادر أضيف — التايم لاين لسه مش جاهز");return null}
  styleUsed(id,c.id);
  return c;
 }
 function paintModeBtns(){
  var nw=curMode()==="new";
  [[useBtnTop,!nw],[useBtnNew,nw]].forEach(function(p){
   var b=p[0];if(!b)return;
   b.style.background=p[1]?"#ffd166":"#131a2b";
   b.style.color=p[1]?"#20180a":"#cfdcf5";
   b.style.borderColor=p[1]?"transparent":"#ffffff26";
  });
 }
 function paintUsed(){
  if(!useRow)return;
  var L=sectionList();
  if(!L.length){if(useBar)useBar.style.display="none";return}
  useBar.style.display="";
  useRow.innerHTML="";
  var nw=curMode()==="new";
  if(useTitle)useTitle.textContent=nw?"الأحدث استخدامًا":"الأكثر استخدامًا";
  paintModeBtns();
  var used=L.filter(function(x){return x.c>0}).length;
  if(useNote)useNote.textContent=nw
   ?(used?"مرتب بالأحدث استخدامًا":"لسه مفيش استخدام — أول "+L.length+" من الـ٤٠")
   :(used?"مرتب بعدد المرات على التايم لاين":"أول "+L.length+" من الـ٤٠ لحد ما تبدأ تستخدم");
  var frag=document.createDocumentFragment();
  L.forEach(function(it){
   var b=el("div","position:relative;flex:none;display:flex;flex-direction:column;gap:3px;align-items:center;padding:6px 6px 5px;border-radius:12px;cursor:pointer;border:1px solid "+(it.fav?"#ffd16688":"#ffffff22")+";background:linear-gradient(160deg,#1b2036,#0f1322);color:#dfe9ff;font:700 11px CairoSB,sans-serif");
   b.tabIndex=0;b.setAttribute("role","button");
   var cv=document.createElement("canvas");cv.width=118;cv.height=66;
   cv.style.cssText="width:118px;height:66px;border-radius:8px;background:#0d1117";
   try{if(window.STYLES40&&STYLES40.render)STYLES40.render(cv,{kind:it.k,dur:6},2.4)}catch(e){}
   b.appendChild(cv);
   var nm=el("span","font-size:11px;line-height:1.3;text-align:center;max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",it.n);
   b.appendChild(nm);
   var meta=it.c?((it.c+"×")+(it.last?(" · "+ago(it.last)):"")):"لسه ما استخدمتش";
   b.appendChild(el("span","font:700 9.5px CairoSB,sans-serif;color:"+(it.c?"#ffd166":"#7c8ba3")+";max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",meta));
   var star=el("button","position:absolute;top:4px;inset-inline-end:4px;width:22px;height:22px;display:grid;place-items:center;border-radius:8px;border:1px solid "+(it.fav?"#ffd166":"#ffffff2a")+";background:#0007;color:"+(it.fav?"#ffd166":"#9fb3c8")+";font-size:13px;line-height:1;cursor:pointer;padding:0",it.fav?"★":"☆");
   star.title=it.fav?"شيلها من المفضلة":"ضيفها للمفضلة";
   star.setAttribute("data-fav",it.k);
   star.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}toggleFav(it.k)};
   b.appendChild(star);
   b.title=it.n+" — "+(it.c?("اتستخدمت "+it.c+" مرة، آخر مرة "+ago(it.last)):"لسه ما استخدمتش")+(it.fav?" · مفضلة":"");
   b.dataset.id=it.k;
   b.onclick=function(){addStyle(it.k)};
   b.onkeydown=function(e){if(e&&(e.key==="Enter"||e.key===" ")){e.preventDefault();addStyle(it.k)}};
   frag.appendChild(b);
  });
  useRow.appendChild(frag);
 }
 function qhas(q,x){return x!=null&&String(x).toLowerCase().indexOf(q)>=0}
 function qtags(q,arr){for(var i=0;i<arr.length;i++)if(qhas(q,arr[i]))return true;return false}
 function items(){
  var q=state.q.trim().toLowerCase();
  var out=[];
  if(state.tab==="pal"){
   var L=palList().map(function(x){x.tags=["ألوان","لون","pal"];return x});
   if(q)L=L.filter(function(x){return qhas(q,x.n)||qtags(q,x.tags)});
   out=L;
  }else if(state.tab==="anim"){
   var LP=window.LOOP||{},KA=[];
   for(var ka in LP)KA.push(ka);
   var LA=KA.map(function(k){return {k:k,n:LP[k].n,kind:"anim",tags:["تحريك","حركة","anim"]}});
   if(q)LA=LA.filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   out=LA;
  }else{
   var tg=state.tab==="in"?["دخول","in"]:state.tab==="out"?["خروج","out"]:["انتقال","trans"];
   var K=transKeys(state.tab==="in"?"in":state.tab==="out"?"out":null);
   var LT=K.map(function(k){return {k:k,n:TRANS[k].n,tags:tg}});
   if(q)LT=LT.filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   out=LT;
  }
  /* البحث كمان بيروح للستايلات الأربعين بوسومها: نص / بولارويد / آلة كاتبة / دفع / مفضلة / مستخدم */
  if(q){
   var LS=styleItems().filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   if(LS.length)out=out.concat(LS);
  }
  return out;
 }

 /* ---- معاينة حية: بنرسم عنصر نموذجي بنفس حقول محرك الانتقال ---- */
 function drawPreview(t,p){
  if(!pvg)return;
  /* ستايل من الأربعين: بنرسمه بدالته الحقيقية — تقيلة شوية فبنرسمها ١٠ مرات في الثانية */
  if(p.kind==="style"){
   var nw2=performance.now();
   if(nw2-(state.sl||0)<100)return;
   state.sl=nw2;
   try{if(window.STYLES40&&STYLES40.render)STYLES40.render(pv,{kind:p.k,dur:6},((nw2-state.t0)/1000)%6)}catch(e){}
   return;
  }
  var W=pv.width,H=pv.height;
  pvg.setTransform(1,0,0,1,0,0);pvg.clearRect(0,0,W,H);
  pvg.fillStyle="#0d1117";pvg.fillRect(0,0,W,H);
  /* خلفية ثابتة عشان يبان الفرق */
  for(var i=0;i<7;i++){
   pvg.fillStyle=i%2?"#16233a":"#122033";
   pvg.fillRect((i*W/7)|0,0,Math.ceil(W/7)+1,H);
  }
  var r={};
  if(p.kind==="pal"){
   var c=p.p;
   pvg.fillStyle=c.fill;pvg.fillRect(W*.1,H*.12,W*.8,H*.76);
   pvg.fillStyle=c.glow;pvg.fillRect(W*.18,H*.2,W*.64,H*.12);
   pvg.fillStyle=c.stroke;pvg.fillRect(W*.18,H*.62,W*.64,H*.1);
   return;
  }
  if(p.kind==="anim"){ try{ r=(window.LOOP[p.k].f(t*1.6,1.6,W,H))||{} }catch(e){ r={} } }
  else try{ r=TRANS[p.k].f(t,W,H)||{} }catch(e){ r={} }
  var a=r.a===undefined?1:r.a,s=r.s===undefined?1:r.s,sx=r.sx===undefined?1:r.sx,sy=r.sy===undefined?1:r.sy;
  pvg.save();
  if(r.clip){pvg.beginPath();pvg.rect(r.clip[0],r.clip[1],r.clip[2]-r.clip[0],r.clip[3]-r.clip[1]);pvg.clip()}
  if(r.circ!==null&&r.circ!==undefined){pvg.beginPath();pvg.arc(W/2,H/2,Math.hypot(W,H)*r.circ,0,7);pvg.clip()}
  pvg.globalAlpha=Math.max(0,Math.min(1,a));
  pvg.translate(W/2+(r.tx||0),H/2+(r.ty||0));
  pvg.rotate(r.rot||0);
  pvg.scale(s*sx,s*sy);
  if(r.blur)pvg.filter="blur("+Math.min(14,r.blur)+"px)";
  var bw=W*.62,bh=H*.62;
  var gr=pvg.createLinearGradient(-bw/2,-bh/2,bw/2,bh/2);
  gr.addColorStop(0,"#7ee0ff");gr.addColorStop(1,"#c86bff");
  pvg.fillStyle=gr;
  var rad=Math.min(bw,bh)*.12;
  pvg.beginPath();
  pvg.moveTo(-bw/2+rad,-bh/2);
  pvg.arcTo(bw/2,-bh/2,bw/2,bh/2,rad);
  pvg.arcTo(bw/2,bh/2,-bw/2,bh/2,rad);
  pvg.arcTo(-bw/2,bh/2,-bw/2,-bh/2,rad);
  pvg.arcTo(-bw/2,-bh/2,bw/2,-bh/2,rad);
  pvg.closePath();pvg.fill();
  pvg.filter="none";
  pvg.fillStyle="#0b1020";pvg.font="bold "+Math.round(H*.14)+"px CairoSB,sans-serif";
  pvg.textAlign="center";pvg.textBaseline="middle";
  pvg.fillText("معاينة",0,0);
  pvg.restore();
 }
 function loop(){
  if(!ov){state.raf=0;return}
  var dur=1100,u=((performance.now()-state.t0)%dur)/dur;
  var p=(state.tab==="anim")?u:(u<0.62?u/0.62:1);
  if(state.sel)drawPreview(Math.min(1,p),state.sel);
  state.raf=requestAnimationFrame(loop);
 }
 function pick(it){
  state.sel=it;state.t0=performance.now();state.sl=0;
  if(pvName)pvName.textContent=it.n;
  if(applyBtn){applyBtn.disabled=false;applyBtn.textContent=it.kind==="style"?"ضيف على التايم لاين":"طبّق على الكليب"}
  if(!state.raf)state.raf=requestAnimationFrame(loop);
 }
 function apply(){
  var it=state.sel;if(!it)return;
  if(it.kind==="style"){addStyle(it.k);return}
  if(state.tab==="pal"){
   try{
    var pl=(window.PALETTES||[]).filter(function(x){return (x.id||"")===it.k})[0];
    if(window.palApply&&pl)window.palApply(pl);
    toast&&toast("اتطبقت اللوحة: "+it.n);
   }catch(e){}
   return;
  }
  if(state.tab==="anim"){
   var ca=null;try{ca=sel&&sel()}catch(e){}
   if(!ca){toast&&toast("اختار كليب في التايم لاين الأول");return}
   try{snap&&snap()}catch(e){}
   ca.an=(ca.an===it.k)?null:it.k;
   try{buildTL&&buildTL();req&&req();insp&&insp()}catch(e){}
   toast&&toast(ca.an?("اتطبّقت الحركة: "+it.n):"اتشالت الحركة");
   return;
  }
  var c=null;try{c=sel&&sel()}catch(e){}
  if(!c){toast&&toast("اختار كليب في التايم لاين الأول");return}
  try{snap&&snap()}catch(e){}
  var field=state.tab==="out"?"trOut":"trIn";
  if(state.tab==="trans")field=(c.trIn&&c.trIn!=="none")?"trOut":"trIn";
  c[field]=it.k;
  if(!(c.trD>0))c.trD=.6;
  try{buildTL&&buildTL();req&&req();insp&&insp()}catch(e){}
  toast&&toast("اتطبّق: "+it.n);
 }
 function paintGrid(){
  if(!grid)return;
  var L=items();
  var ns=0;L.forEach(function(x){if(x.kind==="style")ns++});
  if(statEl)statEl.textContent=state.q.trim()?((L.length-ns)+" بريسِت + "+ns+" ستايل"):(L.length+" بريسِت");
  grid.innerHTML="";
  var frag=document.createDocumentFragment();
  L.forEach(function(it){
   var b=el("button","position:relative;display:flex;flex-direction:column;gap:4px;align-items:center;padding:8px 6px;border-radius:12px;cursor:pointer;border:1px solid "+(it.kind==="style"&&it.fav?"#ffd16688":"#ffffff22")+";background:linear-gradient(160deg,#1b2036,#0f1322);color:#dfe9ff;font:700 11px CairoSB,sans-serif");
   var cv=document.createElement("canvas");cv.width=150;cv.height=84;
   cv.style.cssText="width:150px;height:84px;border-radius:8px;background:#0d1117";
   var n=el("span","font-size:11px;line-height:1.3;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",it.n);
   b.appendChild(cv);b.appendChild(n);
   /* نجمة المفضلة على بلاطات الستايلات في نتايج البحث */
   if(it.kind==="style"){
    var fs=el("span","position:absolute;top:6px;inset-inline-end:6px;width:22px;height:22px;display:grid;place-items:center;border-radius:8px;border:1px solid "+(it.fav?"#ffd166":"#ffffff2a")+";background:#0007;color:"+(it.fav?"#ffd166":"#9fb3c8")+";font-size:13px;line-height:1;cursor:pointer;z-index:2",it.fav?"★":"☆");
    fs.title=it.fav?"شيلها من المفضلة":"ضيفها للمفضلة";
    fs.setAttribute("data-fav",it.k);
    fs.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}toggleFav(it.k);try{paintGrid()}catch(_){}};
    b.appendChild(fs);
   }
   /* معاينة مصغرة ثابتة عند منتصف الانتقال */
   try{
    if(it.kind==="style"){
     if(window.STYLES40&&STYLES40.render)STYLES40.render(cv,{kind:it.k,dur:6},2.4);
    }else{
    var g=cv.getContext("2d");
    var W=cv.width,H=cv.height;
    g.fillStyle="#0d1117";g.fillRect(0,0,W,H);
    for(var si=0;si<7;si++){g.fillStyle=si%2?"#16233a":"#122033";g.fillRect((si*W/7)|0,0,Math.ceil(W/7)+1,H)}
    if(state.tab==="pal"){
     var c=it.p;g.fillStyle=c.fill;g.fillRect(W*.1,H*.12,W*.8,H*.76);
     g.fillStyle=c.glow;g.fillRect(W*.18,H*.2,W*.64,H*.12);
     g.fillStyle=c.stroke;g.fillRect(W*.18,H*.62,W*.64,H*.1);
    }else{
     var r={};
     if(it.kind==="anim"){try{r=(window.LOOP[it.k].f(0.8,1.6,W,H))||{}}catch(e){}}
     else try{r=TRANS[it.k].f(0.45,W,H)||{}}catch(e){}
     g.save();
     if(r.clip){g.beginPath();g.rect(r.clip[0],r.clip[1],r.clip[2]-r.clip[0],r.clip[3]-r.clip[1]);g.clip()}
     if(r.circ!==null&&r.circ!==undefined){g.beginPath();g.arc(W/2,H/2,Math.hypot(W,H)*r.circ,0,7);g.clip()}g.globalAlpha=Math.max(0,Math.min(1,r.a===undefined?1:r.a));
     g.translate(W/2+(r.tx||0),H/2+(r.ty||0));g.rotate(r.rot||0);
     g.scale((r.s===undefined?1:r.s)*(r.sx===undefined?1:r.sx),(r.s===undefined?1:r.s)*(r.sy===undefined?1:r.sy));
     if(r.blur)g.filter="blur("+Math.min(10,r.blur)+"px)";
     var bw2=W*.5,bh2=H*.56;
     var gr=g.createLinearGradient(-bw2/2,-bh2/2,bw2/2,bh2/2);gr.addColorStop(0,"#7ee0ff");gr.addColorStop(1,"#c86bff");
     g.fillStyle=gr;g.fillRect(-bw2/2,-bh2/2,bw2,bh2);g.restore();
    }
    }
   }catch(e){}
   b.onclick=function(){pick(it);Array.prototype.forEach.call(grid.children,function(x){x.style.borderColor="#ffffff22"});b.style.borderColor="#6c8cff"};
   frag.appendChild(b);
  });
  grid.appendChild(frag);
 }
 function setTab(t){
  state.tab=t;state.sel=null;if(pvName)pvName.textContent="اختار بريسِت";
  if(applyBtn){applyBtn.disabled=true;applyBtn.textContent="طبّق على الكليب"}
  if(tabEl)Array.prototype.forEach.call(tabEl.children,function(b){b.classList.toggle("on",b.dataset.t===t)});
  paintGrid();
 }
 function open(tab){
  if(ov){setTab(tab||state.tab);return}
  ov=el("div","position:fixed;inset:0;z-index:9600;background:#000c;backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl");
  var card=el("div","background:linear-gradient(170deg,#0c1020,#141a2e 60%,#0a0e1a);border:1px solid #ffffff1f;border-radius:16px;width:min(1100px,96vw);height:min(86vh,760px);display:flex;flex-direction:column;color:#e8eefc;font-family:CairoSB,sans-serif;box-shadow:0 30px 80px #000b;overflow:hidden");
  var head=el("div","display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #ffffff1a");
  head.appendChild(el("b","font-size:15px","مكتبة البريستس"));
  searchEl=document.createElement("input");
  searchEl.id="plibSearch";
  searchEl.placeholder="ابحث بالاسم أو الوسم (نص، دخول، بولارويد، مفضلة)…";
  searchEl.style.cssText="flex:1;min-width:120px;padding:9px 12px;border-radius:10px;border:1px solid #ffffff26;background:#0f1424;color:#e8eefc;font:700 13px CairoSB,sans-serif";
  searchEl.oninput=function(){
   state.q=searchEl.value;paintGrid();
   if(state.q.trim()&&!window.STYLES40)ensureStyles().then(function(ok){if(ok){try{paintUsed()}catch(e){}paintGrid()}});
  };
  head.appendChild(searchEl);
  statEl=el("span","font:700 12px CairoSB,sans-serif;color:#9fb3c8","");
  statEl.id="plibStat";
  head.appendChild(statEl);
  var x=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 12px CairoSB,sans-serif","إغلاق");
  x.onclick=close;head.appendChild(x);
  card.appendChild(head);
  /* قسم ستايلاتك فوق المكتبة — الستايلات الأربعين اللي بتتستخدم كل يوم */
  useBar=el("div","display:flex;flex-direction:column;gap:6px;padding:10px 14px 0;flex:none");
  var uh=el("div","display:flex;align-items:center;gap:8px;flex-wrap:wrap");
  useTitle=el("b","font-size:12.5px;color:#ffd166","الأكثر استخدامًا");
  uh.appendChild(useTitle);
  var useSeg=el("div","display:flex;gap:4px");
  useBtnTop=el("button","padding:4px 10px;border-radius:8px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 10.5px CairoSB,sans-serif","الأكثر");
  useBtnNew=el("button","padding:4px 10px;border-radius:8px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 10.5px CairoSB,sans-serif","الأحدث");
  useBtnTop.id="plibModeTop";useBtnTop.onclick=function(){setMode("top")};
  useBtnNew.id="plibModeNew";useBtnNew.onclick=function(){setMode("new")};
  useSeg.appendChild(useBtnTop);useSeg.appendChild(useBtnNew);
  uh.appendChild(useSeg);
  useNote=el("span","font:700 10.5px CairoSB,sans-serif;color:#8fa3bf","");
  useNote.id="plibUseNote";
  uh.appendChild(useNote);
  useBar.appendChild(uh);
  useRow=el("div","display:flex;gap:8px;overflow:auto;padding-bottom:4px");
  useRow.id="plibUse";
  useBar.appendChild(useRow);
  card.appendChild(useBar);
  tabEl=el("div","display:flex;gap:6px;padding:10px 14px;flex-wrap:wrap");
  TABS.forEach(function(t){
   var b=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 12px CairoSB,sans-serif",t[1]);
   b.dataset.t=t[0];b.onclick=function(){setTab(t[0])};
   tabEl.appendChild(b);
  });
  card.appendChild(tabEl);
  var body=el("div","display:flex;gap:12px;padding:0 14px 14px;flex:1;min-height:0");
  grid=el("div","flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px;align-content:start");
  grid.id="plibGrid";body.appendChild(grid);
  var side=el("div","width:300px;flex:none;display:flex;flex-direction:column;gap:8px");
  pvName=el("div","font:800 13px CairoSB,sans-serif;color:#cfdcf5","اختار بريسِت");
  pv=document.createElement("canvas");pv.width=290;pv.height=170;
  pv.style.cssText="width:100%;border-radius:12px;background:#0d1117;border:1px solid #ffffff14";
  pvg=pv.getContext("2d");
  applyBtn=el("button","padding:11px 14px;border-radius:12px;border:0;background:#2f6df6;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif","طبّق على الكليب");
  applyBtn.id="plibApply";applyBtn.disabled=true;applyBtn.onclick=apply;
  var hint=el("p","font:700 11px CairoSB,sans-serif;color:#8fa3bf;margin:0","المعاينة بتشتغل بنفس دالة الحركة أو الانتقال الحقيقية. التطبيق بيروح على الكليب المحدد في التايم لاين. الحركة بتتداس تاني عشان تتشال.");
  side.appendChild(pvName);side.appendChild(pv);side.appendChild(applyBtn);side.appendChild(hint);
  body.appendChild(side);
  card.appendChild(body);
  ov.appendChild(card);
  document.body.appendChild(ov);
  setTab(tab||"trans");
  if(window.STYLES40)paintUsed();
  else{useRow.textContent="بيتحمّل…";ensureStyles().then(function(ok){if(ok)paintUsed();else if(useRow)useRow.textContent="مش قادر أحمّل الستايلات"})}
 }
 function close(){
  if(state.raf)cancelAnimationFrame(state.raf);
  state.raf=0;state.sel=null;
  if(ov){ov.remove();ov=null}
  grid=null;pvg=null;useBar=null;useRow=null;useNote=null;useTitle=null;useBtnTop=null;useBtnNew=null;
 }
 window.PLIB={open:open,close:close,state:state,styleUsed:styleUsed,used:usedList,addStyle:addStyle,useCount:useCount,useCountOf:useCount,lastUsed:lastUsed,toggleFav:toggleFav,isFav:isFav,favs:favArr,setMode:setMode,mode:curMode,styles:styleItems,USE_KEY:USE_KEY,LAST_KEY:LAST_KEY,FAV_KEY:FAV_KEY,MODE_KEY:MODE_KEY};
 /* زرار المكتبة في الشريط العلوي */
 function mount(){
  var top=document.getElementById("top");
  if(!top||document.getElementById("bPLIB"))return;
  var b=document.createElement("button");
  b.id="bPLIB";b.title="مكتبة البريستس (انتقالات، دخولات، خروجات، تحريك، ألوان)";b.textContent="المكتبة";
  var ref0=document.getElementById("bTTS")||document.getElementById("bQ")||document.getElementById("bSet");
  var ref=(ref0&&ref0.parentNode===top)?ref0:null;   /* على الموبايل ممكن تكون جوه قايمة مش ابن مباشر للشريط */
  top.insertBefore(b,ref);
  b.onclick=function(){open("trans")};
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
;
/* ==== lib.js ==== */
/* ==========================================================
   lib.js — ENP مرحلة 2 (v0.96.8)
   تنظيم المكتبة: فئات لكل تبويب، بحث موحد عربي/إنجليزي، مفضلة،
   أحدث المستخدم، بريسيتات (حفظ/تطبيق/تصدير/استيراد آمن)، وقوائم
   كسولة للتبويبات الكبيرة. كل البيانات محلية في المتصفح، ومفيش
   أي تعديل على سلوك التبويبات الأصلية لما الفلاتر مطفية.
   ========================================================== */
(function(){
"use strict";

var LS="goby.lib.v1";
var LIM={fav:500,recent:24,presets:120};
var LIB={fav:{},recent:[],presets:[],cat:{},mode:"all",q:"",chunk:48,all:[],vis:[],tab:""};
window.LIB=LIB;

/* ---------- سجلات المحرر (const في ملفات تانية، فبنجيبها بحذر) ---------- */
var R_TRANS=null,R_FILT=null,R_SHAPES=null,R_BG=null,R_PALN=null,R_TXT=null,R_SOUNDS=null,R_TANIM=null;
try{R_TRANS=TRANS}catch(e){}
try{R_FILT=FILT}catch(e){}
try{R_SHAPES=SHAPES}catch(e){}
try{R_BG=BG}catch(e){}
try{R_PALN=PALN}catch(e){}
try{R_TXT=TXT}catch(e){}
try{R_SOUNDS=SOUNDS}catch(e){}
try{R_TANIM=TANIM}catch(e){}

var TABN={bg:"خلفيات",text:"نصوص",shape:"أشكال",trans:"انتقالات",filt:"فلاتر",sfx:"أصوات",media:"ميديا"};

/* ---------- أيقونات SVG أصلية (مفيش إيموجي) ---------- */
var I={
 search:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
 star:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z"/></svg>',
 starOn:'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z"/></svg>',
 clock:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="7.5"/><path d="M12 8v4.4l3 1.8"/></svg>',
 sliders:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>',
 x:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- تخزين آمن ---------- */
function load(){
 try{
  var o=JSON.parse(localStorage.getItem(LS)||"{}");
  if(!o||typeof o!=="object")return;
  if(o.fav&&typeof o.fav==="object"){var n=0;for(var k in o.fav){if(o.fav[k]&&n<LIM.fav){LIB.fav[k]=1;n++}}}
  if(Object.prototype.toString.call(o.recent)==="[object Array]")LIB.recent=o.recent.filter(function(x){return typeof x==="string"}).slice(0,LIM.recent);
  if(Object.prototype.toString.call(o.presets)==="[object Array]")LIB.presets=o.presets.map(validPreset).filter(Boolean).slice(0,LIM.presets);
  if(o.cat&&typeof o.cat==="object")for(var t in o.cat)if(typeof o.cat[t]==="string")LIB.cat[t]=o.cat[t];
  if(o.mode==="fav"||o.mode==="recent"||o.mode==="all")LIB.mode=o.mode;
 }catch(e){}
}
function save(){
 try{localStorage.setItem(LS,JSON.stringify({fav:LIB.fav,recent:LIB.recent,presets:LIB.presets,cat:LIB.cat,mode:LIB.mode}))}catch(e){}
}

/* ---------- تطبيع عربي للبحث ---------- */
function norm(s){
 return String(s==null?"":s).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
  .replace(/[^\w\u0600-\u06FF]+/g," ").trim();
}

/* ---------- الفئات ---------- */
var CATS={
 trans:[
  ["basic","أساسي",["none","fade"]],
  ["slide","انزلاق",["slideL","slideR","slideU","slideD","glideL","glideR","glideU","slideBounce"]],
  ["zoom","تكبير وبوب",["zoomIn","zoomOut","pop","bounce","dropBounce","zoomSpin","softCut"]],
  ["rot","دوران و3D",["flip","flipV","spin","swing","tiltIn","spiralIn","unfoldV","unfoldH"]],
  ["wipe","مسح وأقنعة",["wipeR","wipeL","wipeD","iris"]],
  ["spec","مؤثرات خاصة",["blur","glitch"]]
 ],
 filt:[
  ["color","ألوان",["warm","cool","vivid","neon","gold","teal","rose","hueA","hueB","hueC","punch"]],
  ["mono","أبيض وأسود وسيبيا",["bw","sepia","noir"]],
  ["tone","إضاءة ودرجة",["cine","bright","dark","fade","pastel","dream"]],
  ["blur","ضبابية",["blurS","blurL"]],
  ["inv","قلب الألوان",["invert"]]
 ],
 bg:[
  ["soft","ناعم",["blobs","aurora","bokeh","waves"]],
  ["geo","هندسي",["grid","rays","stripes","solid"]],
  ["d3","3D",["clay"]],
  ["scene","مشهد",["alley_egy"]]
 ],
 shape:[["all","كل الأشكال",null]],
 text:[["all","كل الأنماط",null]],
 sfx:[["all","كل الأصوات",null]]
};
function catOf(tab,key){
 if(window.SECT&&SECT[tab]){var L=SECT[tab];for(var z=0;z<L.length;z++)if(L[z].k===key)return L[z].c;return "other"}
 var base=String(key||"").split("#")[0];
 var list=CATS[tab];
 if(!list||list.length<2)return "all";
 for(var i=0;i<list.length;i++){var a=list[i][2];if(a&&a.indexOf(base)>=0)return list[i][0]}
 if(tab==="trans"&&R_TRANS&&R_TRANS[base]&&R_TRANS[base].gl!==undefined)return "gl";
 return "other";
}
function catList(tab){
 if(window.SECT&&SECT[tab]){var seen=[],out=[];SECT[tab].forEach(function(pp){if(seen.indexOf(pp.c)<0){seen.push(pp.c);out.push([pp.c,(window.SECTCAT&&SECTCAT[pp.c])||pp.c])}});if(SECT[tab].some(function(pp){return pp.c&&!SECTCAT[pp.c]}))out.push(["other","أخرى"]);return out}
 var list=CATS[tab]||[];
 var out=list.map(function(c){return [c[0],c[1]]});
 if(tab==="trans"&&R_TRANS){
  var hasGL=false;for(var k in R_TRANS)if(k!=="none"&&R_TRANS[k].gl!==undefined){hasGL=true;break}
  if(hasGL)out.push(["gl","انتقالات GL"]);
 }
 if(out.length>1)out.push(["other","أخرى"]);
 return out;
}

/* ---------- خريطة الاسم -> المفتاح ---------- */
function keyMap(tab){
 var m={};
 if(tab==="trans"&&R_TRANS){for(var k in R_TRANS)if(k!=="none")m[R_TRANS[k].n]=k}
 else if(tab==="filt"&&R_FILT){for(var k2 in R_FILT)m[R_FILT[k2][0]]=k2}
 else if(tab==="shape"&&R_SHAPES){for(var k3 in R_SHAPES)m[R_SHAPES[k3]]=k3}
 else if(tab==="text"&&R_TXT){for(var i=0;i<R_TXT.length;i++)m[R_TXT[i][0]]="t"+i}
 else if(tab==="bg"&&R_BG&&R_PALN){
  for(var k4 in R_BG)for(var p=0;p<R_PALN.length;p++)m[R_BG[k4][0]+" "+R_PALN[p]]=k4+"#"+p;
 }
 else if(tab==="sfx"&&R_SOUNDS){for(var k5 in R_SOUNDS)m[R_SOUNDS[k5]]=k5}
 else if(window.SECT&&SECT[tab]){for(var i3=0;i3<SECT[tab].length;i3++)m[SECT[tab][i3].n]=SECT[tab][i3].k}
 return m;
}

/* ---------- أحدث المستخدم ---------- */
function pushRecent(k){
 var i=LIB.recent.indexOf(k);if(i>=0)LIB.recent.splice(i,1);
 LIB.recent.unshift(k);
 if(LIB.recent.length>LIM.recent)LIB.recent.length=LIM.recent;
 save();
}
function isRecent(k){return LIB.recent.indexOf(k)>=0}

/* ---------- البرESET ---------- */
var BUILT=[
 {id:"b1",name:"سينمائي هادي",tab:"filt",key:"cine",filt:"cine",trIn:"fade",trOut:"fade",built:true},
 {id:"b2",name:"بوب سريع",tab:"trans",key:"pop",trIn:"pop",trOut:"pop",built:true},
 {id:"b3",name:"حالم وناعم",tab:"filt",key:"dream",filt:"dream",trIn:"blur",trOut:"fade",built:true},
 {id:"b4",name:"درامي أبيض وأسود",tab:"filt",key:"noir",filt:"noir",trIn:"fade",trOut:"fade",built:true},
 {id:"b5",name:"نيون جليتش",tab:"filt",key:"neon",filt:"neon",trIn:"glitch",trOut:"fade",built:true},
 {id:"b6",name:"ذهبي فخم",tab:"filt",key:"gold",filt:"gold",trIn:"zoomIn",trOut:"fade",built:true},
 {id:"b7",name:"مسح نضيف",tab:"trans",key:"wipeR",trIn:"wipeR",trOut:"wipeL",built:true},
 {id:"b8",name:"قلب 3D",tab:"trans",key:"flip",trIn:"flip",trOut:"spin",built:true}
];
function validPreset(p){
 if(!p||typeof p!=="object")return null;
 var name=String(p.name==null?"":p.name).slice(0,60).replace(/[<>]/g,"").trim();
 if(!name)return null;
 var tab=String(p.tab||"");
 if(!TABN[tab])tab="trans";
 var key=String(p.key||"").slice(0,40);
 var filt=(p.filt&&R_FILT&&R_FILT[p.filt])?String(p.filt):null;
 var trIn=(p.trIn&&R_TRANS&&R_TRANS[p.trIn])?String(p.trIn):null;
 var trOut=(p.trOut&&R_TRANS&&R_TRANS[p.trOut])?String(p.trOut):null;
 if(!filt&&!trIn&&!trOut)return null;
 return {id:String(p.id||("u"+Date.now().toString(36)+Math.random().toString(36).slice(2,6))).slice(0,40),
  name:name,tab:tab,key:key,filt:filt,trIn:trIn,trOut:trOut,ts:+(p.ts||Date.now())};
}

/* ---------- واجهة الشريط ---------- */
var barEl=null,catsEl=null,qEl=null,cntEl=null;
function makeBar(){
 if(barEl)return barEl;
 barEl=document.createElement("div");barEl.id="libBar";
 barEl.innerHTML=
  '<div class="lb-r1">'+
   '<span class="lb-ic">'+I.search+'</span>'+
   '<input id="libQ" class="lb-q" type="search" placeholder="ابحث في المكتبة (عربي أو إنجليزي)">'+
   '<button id="libFav" class="lb-b" title="المفضلة فقط">'+I.star+'</button>'+
   '<button id="libRec" class="lb-b" title="أحدث المستخدم">'+I.clock+'</button>'+
   '<button id="libPre" class="lb-b lb-pre" title="البريسيتات">'+I.sliders+'</button>'+
  '</div>'+
  '<div class="lb-r2"><div id="libCats" class="lb-cats"></div><span id="libCnt" class="lb-cnt"></span></div>';
 qEl=barEl.querySelector("#libQ");catsEl=barEl.querySelector("#libCats");cntEl=barEl.querySelector("#libCnt");
 qEl.value=LIB.q;
 qEl.oninput=function(){LIB.q=this.value;render()};
 barEl.querySelector("#libFav").onclick=function(){LIB.mode=(LIB.mode==="fav")?"all":"fav";save();paintMode();render()};
 barEl.querySelector("#libRec").onclick=function(){LIB.mode=(LIB.mode==="recent")?"all":"recent";save();paintMode();render()};
 barEl.querySelector("#libPre").onclick=openPresets;
 paintMode();
 return barEl;
}
function paintMode(){
 if(!barEl)return;
 var f=barEl.querySelector("#libFav"),r=barEl.querySelector("#libRec");
 f.classList.toggle("on",LIB.mode==="fav");r.classList.toggle("on",LIB.mode==="recent");
 f.innerHTML=LIB.mode==="fav"?I.starOn:I.star;
}
function buildCats(tab){
 if(!catsEl)return;
 var list=catList(tab);
 catsEl.innerHTML="";
 if(list.length<2){catsEl.style.display="none";return}
 catsEl.style.display="flex";
 var cur=LIB.cat[tab]||"all";
 var all=document.createElement("button");all.className="lb-chip"+(cur==="all"?" on":"");all.textContent="الكل";
 all.onclick=function(){LIB.cat[tab]="all";save();render();buildCats(tab)};
 catsEl.appendChild(all);
 list.forEach(function(c){
  var b=document.createElement("button");b.className="lb-chip"+(cur===c[0]?" on":"");
  b.textContent=c[1];
  b.onclick=function(){LIB.cat[tab]=c[0];save();render();buildCats(tab);
   try{b.scrollIntoView({inline:"center",block:"nearest"})}catch(e){}};
  catsEl.appendChild(b);
 });
}

/* ---------- عرض ---------- */
var rendered=0;
function render(){
 var g=document.getElementById("grid");if(!g)return;
 var q=norm(LIB.q),mode=LIB.mode,cat=LIB.cat[LIB.tab]||"all",tab=LIB.tab;
 var vis=LIB.all.filter(function(it){
  if(mode==="fav"&&!LIB.fav[tab+"|"+it.key])return false;
  if(mode==="recent"&&!isRecent(tab+"|"+it.key))return false;
  if(cat!=="all"&&it.cat!==cat)return false;
  if(q&&it.t.indexOf(q)<0)return false;
  return true;
 });
 if(mode==="recent")vis.sort(function(a,b){return LIB.recent.indexOf(tab+"|"+a.key)-LIB.recent.indexOf(tab+"|"+b.key)});
 LIB.vis=vis;rendered=0;
 /* تاب مفيهوش عناصر مكتبة أصلًا (فورم زي موشن/قرآن/سبورة/ترجمة) مش لازم يبان فوقه
    شريط بحث و«0 عنصر» وفلتر مفضلة — الشريط ده كان بيوهم إن التاب ناقص وهو سليم. */
 var hasLib=LIB.all.length>0&&LIB.tab===tab;
 g.innerHTML="";
 var bar=makeBar();
 bar.style.display=hasLib?"":"none";
 g.appendChild(bar);
 more();
 if(!vis.length&&q&&hasLib)crossHint(g,q);
}
function more(){
 var g=document.getElementById("grid");if(!g)return;
 var old=g.querySelector("#libMore");if(old)old.remove();
 var end=Math.min(rendered+LIB.chunk,LIB.vis.length);
 for(var i=rendered;i<end;i++){var _el=LIB.vis[i].el;g.appendChild(_el);
  /* البلاطة المؤجّلة بترسم مصغّرها أول مرة تظهر في الشبكة بس */
  try{if(window.__drawLazyTile)window.__drawLazyTile(_el)}catch(e){}}
 rendered=end;
 var left=LIB.vis.length-end;
 if(left>0){
  var b=document.createElement("button");b.id="libMore";b.className="lb-more";
  b.textContent="عرض المزيد ("+left+" فاضل)";b.onclick=more;g.appendChild(b);
 }
 if(!LIB.vis.length&&!(qEl&&norm(qEl.value))&&LIB.all.length){
  var d=document.createElement("div");d.className="lb-empty";d.textContent="مفيش عناصر في الفلتر ده";g.appendChild(d);
 }
 cntEl&&(cntEl.textContent=(LIB.vis.length===LIB.all.length?LIB.all.length+" عنصر":LIB.vis.length+" من "+LIB.all.length));
}
function crossHint(g,q){
 var hits=cross(q);
 if(!hits.length)return;
 var box=document.createElement("div");box.className="lb-cross";
 var h=document.createElement("b");h.textContent="نتائج في تبويبات تانية:";box.appendChild(h);
 hits.forEach(function(x){
  var b=document.createElement("button");b.className="lb-crossrow";
  b.textContent=x.label+" — "+(TABN[x.t]||x.t);
  b.onclick=function(){goTab(x.t,x.label)};
  box.appendChild(b);
 });
 g.appendChild(box);
}
function cross(q){
 var out=[];
 function push(t,label,key){if(norm(label+" "+key).indexOf(q)>=0)out.push({t:t,label:label,key:key})}
 if(R_TRANS)for(var k in R_TRANS)if(k!=="none")push("trans",R_TRANS[k].n,k);
 if(R_FILT)for(var k2 in R_FILT)push("filt",R_FILT[k2][0],k2);
 if(R_SHAPES)for(var k3 in R_SHAPES)push("shape",R_SHAPES[k3],k3);
 if(R_BG)for(var k4 in R_BG)push("bg",R_BG[k4][0],k4);
 if(R_SOUNDS)for(var k5 in R_SOUNDS)push("sfx",R_SOUNDS[k5],k5);
 return out.slice(0,10);
}
function goTab(t,label){
 try{tab=t;buildTabs();LIB.q="";LIB.mode="all";LIB.cat[t]="all";buildGrid();
  if(qEl)qEl.value="";
  toast&&toast("روحنا لتبويب "+(TABN[t]||t)+" — دور على «"+label+"»");
 }catch(e){}
}

/* ---------- الرسم فوق كل تبويب ---------- */
var UNIFORM={trans:1,filt:1,shape:1,text:1,bg:1,sfx:1,flags:1,icons:1,af:1,lk:1,an:1,afx:1};
LIB.organize=function(){
 var g=document.getElementById("grid");if(!g)return;
 var t="";try{t=tab}catch(e){}
 LIB.tab=t;
 if(!UNIFORM[t])return;
 var km=keyMap(t),items=[];
 Array.prototype.slice.call(g.children).forEach(function(el){
  if(!el.classList||!el.classList.contains("it"))return;
  /* الاسم في بلاطة المكتبة جوه <span>، وآخر عنصر في البلاطة هو زر النجمة.
     الكود كان بياخد آخر عنصر فكان بيفهرس كل البلاطات باسم "★"، وبالتالي
     البحث والتصنيفات والمفضلة كانوا كلهم على نفس المفتاح. */
  var sp=el.querySelector("span")||el.lastElementChild;
  var label=sp&&sp.textContent?String(sp.textContent).trim():"";
  var key=km[label]||label;
  items.push({el:el,label:label,key:key,cat:catOf(t,key),t:norm(label+" "+key)});
 });
 LIB.all=items;
 items.forEach(function(it){
  var k=t+"|"+it.key,b=document.createElement("button");
  b.type="button";b.className="lb-star"+(LIB.fav[k]?" on":"");
  b.innerHTML=LIB.fav[k]?I.starOn:I.star;
  b.onclick=function(e){
   e.stopPropagation();e.preventDefault();
   if(LIB.fav[k])delete LIB.fav[k];else LIB.fav[k]=1;
   save();b.classList.toggle("on",!!LIB.fav[k]);b.innerHTML=LIB.fav[k]?I.starOn:I.star;
   if(LIB.mode==="fav")render();
  };
  it.el.appendChild(b);
 });
 buildCats(t);
 render();
};

/* ---------- بريسيتات ---------- */
var preEl=null;
function openPresets(){
 if(preEl){preEl.remove();preEl=null;return}
 preEl=document.createElement("div");preEl.id="libPrePanel";preEl.className="modal";
 var list=BUILT.concat(LIB.presets);
 var html='<div class="lp-h"><b>البريسيتات</b><span class="sp"></span><button id="lpClose" class="lp-x" title="قفل">'+I.x+'</button></div>'+
  '<div class="lp-b"><div class="lp-save"><input id="lpName" class="lp-in" placeholder="اسم البريسيت الجديد" maxlength="60">'+
  '<button id="lpAdd" class="lp-btn pri">حفظ من العنصر المحدد</button></div>'+
  '<div class="lp-note">البريسيت بياخد الفلتر وحركة الدخول والخروج من العنصر المحدد، وبيتطبق على أي عنصر تاني.</div>'+
  '<div id="lpList" class="lp-list"></div>'+
  '<div class="lp-f"><button id="lpExp" class="lp-btn">تصدير ملف</button><button id="lpImp" class="lp-btn">استيراد ملف</button><input id="lpFile" type="file" accept="application/json,.json" style="display:none"></div>'+
  '<div class="lp-note">الاستيراد بيتحقق من كل بريسيت قبل ما يتحفظ: مفيش أكواد، مفيش مفاتيح غريبة، والحد 120 بريسيت.</div></div>';
 preEl.innerHTML=html;
 document.body.appendChild(preEl);
 var lp=preEl.querySelector("#lpList");
 function paintList(){
  lp.innerHTML="";
  if(!list.length){lp.innerHTML='<div class="lp-note">لسه مفيش بريسيتات محفوظة.</div>';return}
  list.forEach(function(p){
   var row=document.createElement("div");row.className="lp-row";
   var n=document.createElement("b");n.textContent=p.name;row.appendChild(n);
   var d=document.createElement("span");d.className="lp-tag";
   d.textContent=[p.filt?("فلتر: "+((R_FILT&&R_FILT[p.filt])?R_FILT[p.filt][0]:p.filt)):"",p.trIn?("دخول: "+((R_TRANS&&R_TRANS[p.trIn])?R_TRANS[p.trIn].n:p.trIn)):"",p.trOut?("خروج: "+((R_TRANS&&R_TRANS[p.trOut])?R_TRANS[p.trOut].n:p.trOut)):""].filter(Boolean).join(" · ");
   row.appendChild(d);
   var ap=document.createElement("button");ap.className="lp-btn pri";ap.textContent="تطبيق";ap.onclick=function(){applyPreset(p)};
   row.appendChild(ap);
   if(!p.built){
    var del=document.createElement("button");del.className="lp-btn";del.textContent="حذف";
    del.onclick=function(){LIB.presets=LIB.presets.filter(function(x){return x.id!==p.id});save();
     list=BUILT.concat(LIB.presets);paintList()};
    row.appendChild(del);
   }
   lp.appendChild(row);
  });
 }
 paintList();
 preEl.querySelector("#lpClose").onclick=function(){preEl.remove();preEl=null};
 preEl.querySelector("#lpAdd").onclick=function(){
  var c=null;try{c=sel()}catch(e){}
  if(!c)return toast&&toast("اختار عنصر في التايم لاين الأول");
  var nm=(preEl.querySelector("#lpName").value||"").trim();
  if(!nm)nm="بريسيت "+(LIB.presets.length+1);
  var p=validPreset({name:nm,tab:"trans",key:"",filt:(c.filt&&c.filt!=="none")?c.filt:null,
   trIn:(c.trIn&&c.trIn!=="none")?c.trIn:null,trOut:(c.trOut&&c.trOut!=="none")?c.trOut:null});
  if(!p)return toast&&toast("العنصر ده مفيهوش فلتر ولا حركة تتحفظ");
  LIB.presets.unshift(p);if(LIB.presets.length>LIM.presets)LIB.presets.length=LIM.presets;
  save();list=BUILT.concat(LIB.presets);paintList();
  preEl.querySelector("#lpName").value="";
  toast&&toast("اتحفظ البريسيت");
 };
 preEl.querySelector("#lpExp").onclick=function(){
  try{
   var data=JSON.stringify({app:"goby-mon",kind:"lib-presets",v:1,presets:LIB.presets},null,1);
   var b=new Blob([data],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");
   a.href=u;a.download="goby-presets.json";document.body.appendChild(a);a.click();a.remove();
   setTimeout(function(){URL.revokeObjectURL(u)},1500);
   toast&&toast("اتصدّر ملف البريسيتات");
  }catch(e){toast&&toast("التصدير فشل")}
 };
 preEl.querySelector("#lpImp").onclick=function(){preEl.querySelector("#lpFile").click()};
 preEl.querySelector("#lpFile").onchange=function(){
  var f=this.files&&this.files[0];if(!f)return;
  if(f.size>512000)return toast&&toast("الملف كبير أوي (الحد 500 كيلو)");
  var fr=new FileReader();
  fr.onload=function(){
   var ok=0,bad=0;
   try{
    var o=JSON.parse(String(fr.result||""));
    var arr=Object.prototype.toString.call(o)==="[object Array]"?o:(o&&Object.prototype.toString.call(o.presets)==="[object Array]"?o.presets:null);
    if(!arr)throw 0;
    arr.slice(0,300).forEach(function(x){
     var p=validPreset(x);
     if(!p){bad++;return}
     var dup=LIB.presets.some(function(y){return y.name===p.name&&y.filt===p.filt&&y.trIn===p.trIn});
     if(!dup){LIB.presets.push(p);ok++}
    });
    if(LIB.presets.length>LIM.presets)LIB.presets=LIB.presets.slice(0,LIM.presets);
    save();list=BUILT.concat(LIB.presets);paintList();
    toast&&toast("استيراد: "+ok+" بريسيت"+(bad?(" · اتجاهل "+bad):""));
   }catch(e){toast&&toast("الملف مش صالح")}
  };
  fr.readAsText(f);
  this.value="";
 };
}
function applyPreset(p){
 var c=null;try{c=sel()}catch(e){}
 if(!c)return toast&&toast("اختار عنصر في التايم لاين الأول");
 if(c.type==="audio"||c.type==="fx")return toast&&toast("البريسيت ده للعناصر المرئية بس");
 try{snap&&snap()}catch(e){}
 if(p.filt&&R_FILT&&R_FILT[p.filt])c.filt=p.filt;
 if(p.trIn&&R_TRANS&&R_TRANS[p.trIn])c.trIn=p.trIn;
 if(p.trOut&&R_TRANS&&R_TRANS[p.trOut])c.trOut=p.trOut;
 try{insp();req()}catch(e){}
 toast&&toast("اتطبق: "+p.name);
}

/* ---------- تثبيت الشريط فوق buildGrid ---------- */
(function(){
 var orig=null;
 try{orig=window.buildGrid}catch(e){}
 if(typeof orig!=="function")return;
 window.buildGrid=function(){
  var r=orig.apply(this,arguments);
  try{LIB.organize()}catch(e){}
  return r;
 };
})();

/* تسجيل أحدث المستخدم بنقرة (capture قبل معالج العنصر) */
(function(){
 var g=document.getElementById("grid");
 if(!g)return;
 g.addEventListener("click",function(e){
  var t=e.target;
  while(t&&t!==g){if(t.classList&&t.classList.contains("it"))break;t=t.parentNode}
  if(!t||t===g)return;
  for(var i=0;i<LIB.all.length;i++)if(LIB.all[i].el===t){pushRecent(LIB.tab+"|"+LIB.all[i].key);return}
 },true);
})();

/* ---------- CSS ---------- */
(function(){
 var st=document.createElement("style");
 st.textContent=`
#libBar{grid-column:1/-1;position:sticky;top:-6px;z-index:7;display:flex;flex-direction:column;gap:6px;
 margin:-6px -6px 2px;padding:8px 6px 6px;background:linear-gradient(#111730,#0c1120);border-bottom:1px solid var(--ln);
 box-shadow:0 8px 18px #000b}
#libBar .lb-r1{display:flex;align-items:center;gap:5px}
#libBar .lb-ic{color:var(--mu);display:flex;align-items:center;flex:none}
#libBar .lb-q{flex:1;min-width:40px;height:30px;padding:0 9px;border-radius:999px;border:1px solid var(--ln);
 background:#0007;color:var(--tx);font:600 12px Cairo,Tajawal,sans-serif;outline:none}
#libBar .lb-q:focus{border-color:var(--ac)}
#libBar .lb-b{flex:none;height:30px;width:30px;display:inline-flex;align-items:center;justify-content:center;
 border-radius:9px;border:1px solid var(--ln);background:#0007;color:var(--mu);cursor:pointer;padding:0}
#libBar .lb-b.on{color:#ffd166;border-color:#ffd16666;background:#ffd1661f}
#libBar .lb-r2{display:flex;align-items:center;gap:6px;min-width:0}
#libBar .lb-cats{display:flex;flex-wrap:wrap;gap:5px;overflow-x:visible;flex:1;min-width:0;padding-bottom:2px}
#libBar .lb-cnt{flex:none;font:700 10px Cairo,Tajawal,sans-serif;color:var(--mu);white-space:nowrap}
#libBar .lb-chip{flex:none;padding:4px 9px;border-radius:999px;border:1px solid var(--ln);background:#0007;color:var(--mu);
 font:700 10.5px Cairo,Tajawal,sans-serif;cursor:pointer;white-space:nowrap}
#libBar .lb-chip.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
#grid .it{position:relative}
#grid .lb-star{position:absolute;inset-inline-start:4px;top:4px;width:22px;height:22px;display:grid;place-items:center;
 border-radius:7px;border:1px solid #ffffff1f;background:#0009;color:#ffffff9c;cursor:pointer;padding:0;z-index:3}
#grid .lb-star.on{color:#ffd166;border-color:#ffd16666;background:#000c}
#grid .lb-more{grid-column:1/-1;margin:6px auto;padding:8px 16px;border-radius:999px;border:1px dashed var(--ln);
 background:#0006;color:var(--mu);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#grid .lb-empty{grid-column:1/-1;padding:14px;text-align:center;color:var(--mu);font:700 12px Cairo,Tajawal,sans-serif}
#grid .lb-cross{grid-column:1/-1;display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid var(--ln);border-radius:12px;background:#0005}
#grid .lb-cross b{font:700 11.5px Cairo,Tajawal,sans-serif;color:var(--mu);margin-bottom:2px}
#grid .lb-crossrow{text-align:start;padding:6px 8px;border-radius:9px;border:1px solid #ffffff14;background:#0006;
 color:var(--tx);font:600 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#libPrePanel{position:fixed;inset:auto 8px 8px 8px;max-width:520px;margin:0 auto;z-index:380;display:flex;flex-direction:column;
 max-height:74vh;border-radius:16px;border:1px solid var(--ln);background:linear-gradient(170deg,#101527,#0a0e1a);
 box-shadow:0 24px 60px #000c;direction:rtl;color:var(--tx);font-family:inherit;overflow:hidden}
#libPrePanel .lp-h{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln)}
#libPrePanel .lp-h .sp{flex:1}
#libPrePanel .lp-x{width:28px;height:28px;border-radius:9px;border:1px solid var(--ln);background:#0006;color:var(--mu);cursor:pointer;display:grid;place-items:center}
#libPrePanel .lp-b{padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:8px}
#libPrePanel .lp-save{display:flex;gap:6px}
#libPrePanel .lp-in{flex:1;min-width:0;height:32px;padding:0 10px;border-radius:10px;border:1px solid var(--ln);background:#0006;color:var(--tx);font:600 12px Cairo,Tajawal,sans-serif}
#libPrePanel .lp-btn{flex:none;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--ln);background:#0006;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#libPrePanel .lp-btn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
#libPrePanel .lp-list{display:flex;flex-direction:column;gap:6px}
#libPrePanel .lp-row{display:flex;align-items:center;gap:8px;padding:8px;border-radius:11px;border:1px solid #ffffff14;background:#0005;flex-wrap:wrap}
#libPrePanel .lp-row b{font:700 12px Cairo,Tajawal,sans-serif}
#libPrePanel .lp-tag{flex:1;min-width:100px;font:600 10.5px Cairo,Tajawal,sans-serif;color:var(--mu)}
#libPrePanel .lp-note{font:600 10.5px Cairo,Tajawal,sans-serif;color:var(--mu);line-height:1.7}
#libPrePanel .lp-f{display:flex;gap:6px}
`;
 document.head.appendChild(st);
})();

/* ---------- إقلاع ---------- */
load();
(function(){
 function boot(){try{buildGrid()}catch(e){}}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,60)});
 else setTimeout(boot,60);
 setTimeout(boot,700);
})();
})();
;
/* ==== qmode.js ==== */
/* qmode.js — أوضاع الجودة: اقتصادي / متوازن / احترافي.
   بتغيّر حاجتين بس (وبنقولها بصراحة): دقة المعاينة (ربع / نص / كاملة) وبت-ريت تصدير MP4 السريع (x0.6 / x1 / x1.8).
   متحفوظ في إعدادات المتصفح (montage_qmode). مش بيغيّر ملفات المشروع. */
(function(){
 const K="montage_qmode",M={eco:{n:"اقتصادي",q:.25,br:.6,d:"معاينة ربع الدقة، تصدير أخف وأصغر"},bal:{n:"متوازن",q:.5,br:1,d:"معاينة نص الدقة، تصدير عادي"},pro:{n:"احترافي",q:1,br:1.8,d:"معاينة كاملة، تصدير بجودة أعلى وحجم أكبر"}};
 const get=()=>M[localStorage.getItem(K)]?localStorage.getItem(K):"bal";
 function apply(k,fromUser){const m=M[k];window.QBR=m.br;
  if(fromUser||localStorage.getItem(K)){try{S.q=m.q;if(typeof qLabel==="function")qLabel();if(typeof sizeCanvas==="function")sizeCanvas();if(typeof req==="function")req()}catch(e){}}}
 function set(k){localStorage.setItem(K,k);apply(k,true);try{const m2=M[k];if(window.pqSet)pqSet(m2.q,true);else{localStorage.setItem("goby_pq",String(m2.q));localStorage.setItem("goby_pq_manual","1")}}catch(e){}}
 function ui(){if(typeof insp!=="function"||insp.__qm)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#qmBox"))return;
   const cur=get();
   el.insertAdjacentHTML("beforeend",DS.card({title:"جودة الشغل",body:`<div id="qmBox" class="ds-acts">${Object.keys(M).map(k=>`<button class="ds-btn${k===cur?" on":""}" data-k="${k}" style="${k===cur?"outline:2px solid #ffc442":""}">${M[k].n}</button>`).join("")}</div><p class="ds-note" id="qmN">${M[cur].d}. بيغيّر دقة المعاينة وبت-ريت التصدير السريع بس.</p>`}));
   el.querySelectorAll("#qmBox button").forEach(b=>b.onclick=()=>{set(b.dataset.k);insp()})});
  insp.__qm=1;window.insp=insp}
 try{ui()}catch(e){console.error("qmode ui",e)}
 window.QMODE={get,set,M,apply};
 addEventListener("load",()=>{try{MODS.register("qmode",{label:"أوضاع الجودة"})}catch(e){}; if(localStorage.getItem(K)&&!(window.pqManual&&pqManual()))apply(get(),false);else window.QBR=1});
})();
;
/* ==== audio-panel.js ==== */
/* ==========================================================
   audio-panel.js — مسار الصوت الحقيقي: باص رئيسي + باص لكل مسار،
   عدّادات L/R مع peak hold، وميكسر بفيدر وكتم وسولو.
   كل عدّاد بيقرأ من AnalyserNode حقيقي — مفيش عدّاد بيعرض وهم.
   ========================================================== */
const AUDP={bus:null,anL:null,anR:null,trk:new Map(),peak:{l:0,r:0,hl:0,hr:0},raf:0,el:null,on:false};

function audBus(){
 const a=ac();
 if(AUDP.bus)return AUDP.bus;
 const m=a.createGain();m.gain.value=1;
 const sp=a.createChannelSplitter(2);
 const l=a.createAnalyser(),r=a.createAnalyser();
 l.fftSize=1024;r.fftSize=1024;l.smoothingTimeConstant=.55;r.smoothingTimeConstant=.55;
 m.connect(sp);sp.connect(l,0);sp.connect(r,1);m.connect(a.destination);
 AUDP.bus=m;AUDP.anL=l;AUDP.anR=r;
 return m;
}
function audTrack(id){
 const a=ac();const key=String(id);
 if(AUDP.trk.has(key))return AUDP.trk.get(key);
 const tr=S.tracks.find(t=>String(t.id)===key)||{};
 const g=a.createGain();
 const an=a.createAnalyser();an.fftSize=512;an.smoothingTimeConstant=.5;
 g.gain.value=(tr.vol==null?1:tr.vol)*(tr.mute?0:1);
 g.connect(an);an.connect(audBus());
 const o={g,an,tr};AUDP.trk.set(key,o);return o;
}
function audTrackApply(tr){
 const o=AUDP.trk.get(String(tr.id));if(!o)return;
 const solo=S.tracks.some(t=>t.solo);
 const on=solo?!!tr.solo:!tr.mute;
 o.g.gain.value=(tr.vol==null?1:tr.vol)*(on?1:0);
}
function audLevel(an){
 if(!an)return {rms:0,peak:0};
 const d=new Float32Array(an.fftSize);an.getFloatTimeDomainData(d);
 let s=0,pk=0;for(let i=0;i<d.length;i++){const v=d[i];s+=v*v;const av=v<0?-v:v;if(av>pk)pk=av}
 return {rms:Math.sqrt(s/d.length),peak:pk};
}
const AUDP_DB=v=>v>0?20*Math.log10(v):-90;
function audDraw(cv,l,r,hl,hr){
 if(!cv)return;const g=cv.getContext("2d"),W=cv.width,H=cv.height;
 g.clearRect(0,0,W,H);
 const col=v=>v>0.89?"#ff5d8f":v>0.6?"#ffd166":"#3fd9b4";
 const bar=(x,val,hold)=>{
  const h=Math.max(0,Math.min(1,(AUDP_DB(val)+60)/60));
  g.fillStyle="#0f1013";g.fillRect(x,0,W/2-2,H);
  g.fillStyle=col(val);g.fillRect(x,H*(1-h),W/2-2,H*h);
  if(hold>0.001){const y=H*(1-Math.max(0,Math.min(1,(AUDP_DB(hold)+60)/60)));g.fillStyle="#fff";g.fillRect(x,y,W/2-2,1.5)}
 };
 bar(0,l,hl);bar(W/2,r,hr);
}
function audTick(){
 if(!AUDP.on)return;
 const a=audLevel(AUDP.anL),b=audLevel(AUDP.anR);
 const decay=0.94;
 AUDP.peak.l=Math.max(a.peak,AUDP.peak.l*decay);AUDP.peak.r=Math.max(b.peak,AUDP.peak.r*decay);
 AUDP.peak.hl=Math.max(a.peak,AUDP.peak.hl-0.004);AUDP.peak.hr=Math.max(b.peak,AUDP.peak.hr-0.004);
 const m=document.getElementById("audMeter");if(m)audDraw(m,AUDP.peak.l,AUDP.peak.r,AUDP.peak.hl,AUDP.peak.hr);
 const lv=document.getElementById("audLv");
 if(lv)lv.textContent=(AUDP_DB(Math.max(AUDP.peak.l,AUDP.peak.r))).toFixed(1)+" dB";

}
function audStartMeter(){if(AUDP.on)return;AUDP.on=true;audBus();AUDP.raf=setInterval(audTick,33)}
function audStopMeter(){AUDP.on=false;if(AUDP.raf)clearInterval(AUDP.raf);AUDP.raf=0}

/* ---------- الميكسر ---------- */
function audMixerBuild(){
 const el=document.getElementById("audMix");
 if(!el)return;
 const tracks=S.tracks.filter(t=>t.k==="audio"||S.clips.some(c=>c.track===t.id&&(c.type==="audio"||(c.type==="media"&&c.abuf))));
 if(!tracks.length){el.innerHTML='<p class="ds-note">مفيش مسارات صوت لسه. ضيف مسار صوت أو كليب فيه صوت.</p>';return}
 const mx=`<div class="audrow" style="border-bottom:2px solid var(--ln)"><div class="audnm">الماستر<span id="audLufsV">—</span></div><div class="audmid"><input type="range" class="audf" id="audMst" min="0" max="150" value="${Math.round((S.master==null?1:S.master)*100)}"><div class="audbtn"><button id="audLufsB" style="flex:0 0 auto;padding:2px 6px">قياس LUFS</button><button id="audNormB" style="flex:0 0 auto;padding:2px 6px">تطبيع -14</button><button id="audLimB" class="${S.limit===false?"":"on"}" style="flex:0 0 auto;padding:2px 6px">Limiter</button></div></div><canvas class="audm" width="26" height="54" data-an="__m"></canvas></div>`;
 el.innerHTML=mx+tracks.map(tr=>{
  const vol=Math.round((tr.vol==null?1:tr.vol)*100);
  return `<div class="audrow" data-id="${tr.id}">
   <div class="audnm">${tr.n||"صوت"}<span>${vol}%</span></div>
   <div class="audmid"><input type="range" class="audf" min="0" max="150" value="${vol}" data-id="${tr.id}">
     <div class="audbtn"><button data-m="${tr.id}" class="${tr.mute?"on":""}" title="كتم">M</button><button data-s="${tr.id}" class="${tr.solo?"on":""}" title="سولو">S</button></div></div>
   <canvas class="audm" width="26" height="54" data-an="${tr.id}"></canvas>
  </div>`}).join("");
 {const ms=el.querySelector("#audMst");if(ms)ms.oninput=()=>{S.master=(+ms.value)/100;if(AUDP.bus)AUDP.bus.gain.value=S.master;S.dirty=true};
  const lb=el.querySelector("#audLimB");if(lb)lb.onclick=()=>{S.limit=S.limit===false;lb.classList.toggle("on",S.limit!==false);S.dirty=true};
  const nb=el.querySelector("#audNormB");if(nb)nb.onclick=async()=>{const v=el.querySelector("#audLufsV");if(v)v.textContent="…";
   const r=await audNormalize(-14);if(v&&r)v.textContent=r.lufs+" LUFS";};
  const lu=el.querySelector("#audLufsB");if(lu)lu.onclick=async()=>{const v=el.querySelector("#audLufsV");if(v)v.textContent="…";await audMeasureLufs()};}
 el.querySelectorAll(".audf").forEach(r=>r.oninput=()=>{
  const tr=S.tracks.find(t=>String(t.id)===r.dataset.id);if(!tr)return;
  tr.vol=(+r.value)/100;audTrackApply(tr);S.dirty=true;
  const s=r.parentElement.parentElement.querySelector(".audnm span");if(s)s.textContent=r.value+"%"});
 el.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{
  const tr=S.tracks.find(t=>String(t.id)===b.dataset.m);if(!tr)return;tr.mute=!tr.mute;b.classList.toggle("on",!!tr.mute);audTrackApply(tr);S.dirty=true});
 el.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{
  const tr=S.tracks.find(t=>String(t.id)===b.dataset.s);if(!tr)return;tr.solo=!tr.solo;b.classList.toggle("on",!!tr.solo);
  S.tracks.forEach(audTrackApply);S.dirty=true});

}
function audMixTick(){
 if(!AUDP.on)return;
 document.querySelectorAll("#audMix canvas[data-an]").forEach(cv=>{
  const o=AUDP.trk.get(String(cv.dataset.an));
  if(!o){const g=cv.getContext("2d");g.clearRect(0,0,cv.width,cv.height);return}
  const v=audLevel(o.an);
  audDraw(cv,v.peak,v.peak,v.peak,v.peak);
 });

}

function audOpen(){
 let el=document.getElementById("audMix");
 if(el&&el.style.display!=="none"){el.style.display="none";return}
 if(!el){
  el=document.createElement("div");el.id="audMix";
  el.style.cssText="position:fixed;z-index:60;inset-inline-start:12px;bottom:96px;width:min(340px,92vw);max-height:60vh;overflow:auto;padding:10px;background:var(--p1);border:1px solid var(--ln);border-radius:10px;direction:rtl;font-size:12px;color:var(--tx)";
  document.body.appendChild(el);
  const st=document.createElement("style");st.textContent=`
  #audMix .audrow{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--ln)}
  #audMix .audnm{flex:0 0 88px;font-size:11.5px;display:flex;flex-direction:column;gap:2px}
  #audMix .audnm span{color:var(--mu);font-size:10px}
  #audMix .audmid{flex:1;display:flex;flex-direction:column;gap:5px}
  #audMix .audf{width:100%}
  #audMix .audbtn{display:flex;gap:5px}
  #audMix .audbtn button{flex:0 0 28px;padding:2px 0;font-size:10.5px;font-weight:800}
  #audMix .audbtn button.on{background:var(--ac)!important;border-color:var(--ac)!important;color:#12121a!important}
  #audMix .audm{border:1px solid var(--ln);border-radius:4px;background:#0f1013}
  `;document.head.appendChild(st);
 }
 el.style.display="";audMixerBuild();
 if(!AUDP.mixRaf)AUDP.mixRaf=setInterval(audMixTick,60);
 if(!AUDP.on){audStartMeter()}
}

/* عدّاد رئيسي في شريط النقل */
function audMeterMount(){
 const ctl=document.getElementById("ctl")||document.getElementById("tlbar");
 if(!ctl||document.getElementById("audMeter"))return;
 const box=document.createElement("div");
 box.style.cssText="display:flex;align-items:center;gap:6px;flex:none";
 box.innerHTML=`<canvas id="audMeter" width="18" height="34" title="مستوى الصوت L/R"></canvas><span id="audLv" style="font-size:10.5px;color:var(--mu);min-width:52px;direction:ltr;text-align:center">-90 dB</span>`;
 ctl.appendChild(box);
}
try{
 addEventListener("load",()=>{try{audMeterMount()}catch(e){}});
 setTimeout(()=>{try{audMeterMount()}catch(e){}},1200);
}catch(e){}

/* ---------- LUFS (ITU-R BS.1770-4) + الماستر ---------- */
function audKWeight(buf,sr){
 const n=buf.length,out=new Float32Array(n);
 const d=buf;
 // stage 1 high-shelf, stage 2 high-pass (BS.1770 coefficients @48k scaled by sr)
 const b1=[1.53512485958697,-2.69169618940638,1.19839281085285],a1=[1,-1.69065929318241,0.73248077421585];
 const b2=[1,-2,1],a2=[1,-1.99004745483398,0.99007225036621];
 let x1=0,x2=0,y1=0,y2=0;
 for(let i=0;i<n;i++){const x=d[i];const y=b1[0]*x+b1[1]*x1+b1[2]*x2-a1[1]*y1-a1[2]*y2;x2=x1;x1=x;y2=y1;y1=y;out[i]=y}
 let u1=0,u2=0,v1=0,v2=0;
 for(let i=0;i<n;i++){const x=out[i];const y=b2[0]*x+b2[1]*u1+b2[2]*u2-a2[1]*v1-a2[2]*v2;u2=u1;u1=x;v2=v1;v1=y;out[i]=y}
 return out;
}
function audLufs(buffer){
 if(!buffer)return null;
 const sr=buffer.sampleRate,ch=Math.min(2,buffer.numberOfChannels);
 const kw=[];for(let c=0;c<ch;c++)kw.push(audKWeight(buffer.getChannelData(c),sr));
 const win=Math.round(sr*0.4),step=Math.round(sr*0.1),blocks=[];
 for(let s=0;s+win<=buffer.length;s+=step){let sum=0;for(let c=0;c<ch;c++){let e=0;const d=kw[c];for(let i=s;i<s+win;i++)e+=d[i]*d[i];sum+=e/win}blocks.push(sum)}
 if(!blocks.length)return null;
 const L=z=>-0.691+10*Math.log10(z);
 const g1=blocks.filter(z=>L(z)>-70);
 if(!g1.length)return -Infinity;
 const rel=g1.reduce((a,b)=>a+b,0)/g1.length;
 const g2=g1.filter(z=>L(z)>L(rel)-10);
 if(!g2.length)return null;
 const abs=g2.reduce((a,b)=>a+b,0)/g2.length;
 return {lufs:+L(abs).toFixed(1),lra:+(L(Math.max(...g2))-L(Math.min(...g2))).toFixed(1),blocks:blocks.length};
}
async function audMeasureLufs(){
 try{pause();const buf=await renderAudioOffline(S.dur,48000,0);const r=audLufs(buf);const el=document.getElementById("audLufsV");
  if(el)el.textContent=r?(r.lufs+" LUFS · "+r.lra+" LU"):"—";
  return r}catch(e){return null}
}

async function audNormalize(target){
 target=target==null?-14:target;
 try{
  pause();
  const before=await audLufs(await renderAudioOffline(S.dur,48000,0));
  if(!before||!isFinite(before.lufs))return null;
  const gainDb=target-before.lufs;
  const cur=(S.master==null?1:S.master);
  let next=cur*Math.pow(10,gainDb/20);
  next=Math.max(0,Math.min(2,next));
  S.master=next;S.dirty=true;
  if(AUDP.bus)AUDP.bus.gain.value=next;
  try{audMixerBuild()}catch(e){}
  const after=await audLufs(await renderAudioOffline(S.dur,48000,0));
  return {before:before.lufs,after:after?after.lufs:null,lufs:after?after.lufs:null,master:next};
 }catch(e){return null}
}
try{window.audNormalize=audNormalize}catch(e){}
;
/* ==== grade.js ==== */
/* ============================================================
   Goby mon — ENP CINEMATIC COLOR ENGINE  (grade.js)
   تلوين حقيقي بالـWebGL على مستوى البكسل لكل كليب.
   مش فلتر CSS ومش صورة جاهزة: كل شيدر بيتحسب لكل بكسل
   (تعريض، تباين، تشبع، حرارة، صبغة، جاما، رفع الظلال، قوة الإضاءة، فينييت).
   الأصل ما بيتغيّرش: الإعدادات بتتحفظ على الكليب وبتتطبق في المعاينة والتصدير.
   ============================================================ */
(function(){
const VS="attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";
const FS=[
"precision highp float;varying vec2 v;",
"uniform sampler2D tx;",
"uniform float ex,ct,sa,tp,tn,gm,vg,vf;",
"uniform vec3 li,ga,gc,lf,gn;",
"uniform sampler2D crv;",
"uniform sampler2D lut;",
"uniform float mkOn,mkType,mkX,mkY,mkW,mkH,mkF,mkInv,mkAmt;",
"uniform sampler2D mktx;",
"uniform float lutOn,lutN,lutAmt;",
"uniform float con;",
"vec3 lutSample(vec3 c){",
" c=clamp(c,0.,1.);",
" float n=lutN;",
" float slice=1.0/n;",
" float pix=slice/n;",
" float inner=pix*(n-1.0);",
" float z0=floor(c.b*(n-1.0));",
" float z1=min(z0+1.0,n-1.0);",
" float xo=pix*0.5+c.r*inner;",
" float y=(c.g*(n-1.0)+0.5)/n;",
" vec3 t0=texture2D(lut,vec2(xo+z0*slice,y)).rgb;",
" vec3 t1=texture2D(lut,vec2(xo+z1*slice,y)).rgb;",
" return mix(t0,t1,c.b*(n-1.0)-z0);",
"}",
"void main(){",
" vec4 s=texture2D(tx,v);vec3 o=s.rgb,c=o;",
" c*=pow(2.,ex);",                       // exposure (stops)
" c=(c-.5)*ct+.5;",                      // contrast
" c.r+=tp*.10;c.b-=tp*.10;",             // temperature warm/cool
" c.g+=tn*.09;c.r-=tn*.045;c.b-=tn*.045;",// tint green/magenta
" float l=dot(c,vec3(.2126,.7152,.0722));",// luma (Rec.709)
" c=mix(vec3(l),c,sa);",                 // saturation
" c=c*ga+li;",                           // gain + lift (scalar + wheels)
" c=c*gn+lf;",                           // per-channel gain/lift from wheels
" c=pow(max(c,0.),vec3(1./max(gm,.05)));",// gamma
" c=pow(max(c,0.),1./max(gc,vec3(.05)));",// per-channel gamma from wheels
" if(con>0.5){",
"  float l=dot(c,vec3(.2126,.7152,.0722));",
"  float nl=texture2D(crv,vec2(clamp(l,0.,1.),.5)).a;",
"  vec3 cc=vec3(texture2D(crv,vec2(clamp(c.r,0.,1.),.5)).r,texture2D(crv,vec2(clamp(c.g,0.,1.),.5)).g,texture2D(crv,vec2(clamp(c.b,0.,1.),.5)).b);",
"  if(nl>.001)cc*=nl/max(l,.001);",
"  c=cc;",
" }",
" if(lutOn>0.5){c=mix(c,lutSample(c),lutAmt);}",
" if(mkOn>0.5){",
"  float mv=1.0;",
"  vec2 q=v-vec2(mkX,1.0-mkY);",
"  if(mkType<0.5){",
"   vec2 e=vec2(max(mkW,0.001)*0.5,max(mkH,0.001)*0.5);",
"   vec2 dd=abs(q)/e;",
"   float inside=max(dd.x,dd.y);",
"   mv=1.0-smoothstep(1.0-max(mkF,0.001),1.0,inside);",
"  }else if(mkType<1.5){",
"   float rr=length(q/vec2(max(mkW,0.001)*0.5,max(mkH,0.001)*0.5));",
"   mv=1.0-smoothstep(1.0-max(mkF,0.001),1.0,rr);",
"  }else{",
"   mv=texture2D(mktx,vec2(v.x,1.0-v.y)).r;",
"  }",
"  if(mkInv>0.5)mv=1.0-mv;",
"  c=mix(o,c,clamp(mv*mkAmt,0.0,1.0));",
" }",
" vec2 d=(v-.5)*2.;float r=length(d)/1.41421356;",
" c*=1.-vg*smoothstep(vf,vf+.45,r);",    // vignette
" gl_FragColor=vec4(clamp(c,0.,1.),s.a);",
"}"].join("\n");

const DEF={ex:0,ct:1,sa:1,tp:0,tn:0,gm:1,li:0,ga:1,vg:0};
const LOOKS=[
 ["سينمائي",{ex:.06,ct:1.14,sa:1.06,tp:-.06,li:-.015,ga:1.04,vg:.22}],
 ["تيل أورانج",{ct:1.12,sa:1.12,tp:-.22,tn:.06,li:-.025,ga:1.05,vg:.18}],
 ["دافئ",{tp:.28,ct:1.05,sa:1.1,ex:.03}],
 ["بارد",{tp:-.28,tn:-.06,ct:1.06,sa:1.02}],
 ["نوار",{sa:0,ct:1.3,ex:.05,vg:.34,ga:.98}],
 ["فينتاج",{sa:.78,tp:.16,li:.05,ga:.94,ct:.94,vg:.28}],
 ["درامي",{ct:1.34,ex:-.1,sa:.94,vg:.4,li:-.02}],
 ["حلمي",{sa:1.02,li:.06,ga:.96,ct:.92,vg:.16,gm:1.12}],
 ["طبيعي",{}]
];
let cv=null,g=null,prog=null,U={},tex=null,failed=false,src=null,sx=null,ctex=null,ckey='',ltex=null,lkey='',mtex=null,mkey='';
function setup(){
 if(g||failed)return !!g;
 try{
  cv=document.createElement("canvas");cv.width=cv.height=2;
  g=cv.getContext("webgl",{premultipliedAlpha:true,preserveDrawingBuffer:true,alpha:true})||cv.getContext("experimental-webgl");
  if(!g)throw new Error("no webgl");
  const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};
  prog=g.createProgram();g.attachShader(prog,sh(g.VERTEX_SHADER,VS));g.attachShader(prog,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(prog);
  if(!g.getProgramParameter(prog,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(prog));
  g.useProgram(prog);
  const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);
  const a=g.getAttribLocation(prog,"a");g.enableVertexAttribArray(a);g.vertexAttribPointer(a,2,g.FLOAT,false,0,0);
  ["ex","ct","sa","tp","tn","gm","vg","vf","li","ga","lf","gn","gc","crv","con","lut","lutOn","lutN","lutAmt","mkOn","mkType","mkX","mkY","mkW","mkH","mkF","mkInv","mkAmt","mktx"].forEach(n=>U[n]=g.getUniformLocation(prog,n));
  tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  ctex=g.createTexture();g.bindTexture(g.TEXTURE_2D,ctex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(256*4));
  ltex=g.createTexture();g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,ltex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,2,2,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(16).fill(255));
  g.activeTexture(g.TEXTURE0);
  src=document.createElement("canvas");sx=src.getContext("2d");
  return true;
 }catch(e){failed=true;try{console.warn("GRADE disabled:",e&&e.message)}catch(_){}return false}
}
// ===== LUT (.CUBE) =====
const LUTS={};
const LUTKEY="goby.luts.v1";
function b64(u8){let s2="";for(let i=0;i<u8.length;i++)s2+=String.fromCharCode(u8[i]);return btoa(s2)}
function unb64(b){const s2=atob(b),u=new Uint8Array(s2.length);for(let i=0;i<s2.length;i++)u[i]=s2.charCodeAt(i);return u}
function lutSave(){
 try{const o={};for(const k in LUTS)o[k]={n:LUTS[k].n,d:b64(LUTS[k].data)};localStorage.setItem(LUTKEY,JSON.stringify(o))}catch(e){}
}
function lutLoad(){
 try{const o=JSON.parse(localStorage.getItem(LUTKEY)||"{}");
  for(const k in o){try{LUTS[k]={n:o[k].n,data:unb64(o[k].d)}}catch(e){}}}catch(e){}
}
function parseCUBE(txt,name){
 const lines=String(txt).split(/\r?\n/);
 let n=0,vals=[],dmin=[0,0,0],dmax=[1,1,1],is1d=0;
 for(const ln of lines){
  const s2=ln.trim();if(!s2||s2[0]==="#"||s2[0]==="T")continue;
  const u=s2.toUpperCase();
  if(u.startsWith("LUT_3D_SIZE")){n=parseInt(s2.split(/\s+/)[1],10);continue}
  if(u.startsWith("LUT_1D_SIZE")){is1d=parseInt(s2.split(/\s+/)[1],10);continue}
  if(u.startsWith("DOMAIN_MIN")){dmin=s2.split(/\s+/).slice(1).map(Number);continue}
  if(u.startsWith("DOMAIN_MAX")){dmax=s2.split(/\s+/).slice(1).map(Number);continue}
  if(/^[-+\d.eE]/.test(s2)){const p3=s2.split(/\s+/).map(Number);if(p3.length>=3&&p3.every(v=>isFinite(v)))vals.push(p3[0],p3[1],p3[2])}
 }
 if(is1d&&!n)throw new Error("LUT_1D غير مدعوم — استخدم LUT_3D_SIZE");
 if(!n||n<2||n>65)throw new Error("حجم LUT غير مدعوم ("+n+")");
 if(vals.length<n*n*n*3)throw new Error("بيانات LUT ناقصة");
 const data=new Uint8Array(n*n*n*3);
 const span=[dmax[0]-dmin[0]||1,dmax[1]-dmin[1]||1,dmax[2]-dmin[2]||1];
 for(let i=0;i<n*n*n;i++){
  for(let ch=0;ch<3;ch++){
   let v=(vals[i*3+ch]-dmin[ch])/span[ch];
   data[i*3+ch]=Math.max(0,Math.min(255,Math.round(v*255)));
  }}
 return {n,data};
}
function uploadLUT(name){
 const L=LUTS[name];if(!L)return false;
 const key=name+":"+L.n;if(key===lkey)return true;lkey=key;
 const n=L.n,W=n*n,H=n,buf=new Uint8Array(W*H*4);
 for(let b=0;b<n;b++)for(let gg=0;gg<n;gg++)for(let r=0;r<n;r++){
  const i=(r+gg*n+b*n*n)*3,px=((b*n+r)+gg*W)*4;
  buf[px]=L.data[i];buf[px+1]=L.data[i+1];buf[px+2]=L.data[i+2];buf[px+3]=255;
 }
 g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,ltex);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,buf);
 g.activeTexture(g.TEXTURE0);
 return true;
}
function maskActive(gr){const m=gr&&gr.mask;
 if(!m||!m.type||m.type==="none")return false;
 if(m.type==="subject"&&!m._m)return false;
 return (m.amt===undefined?1:m.amt)>0.001}
function lutActive(gr){return !!(gr&&gr.lut&&LUTS[gr.lut.name]&&(gr.lut.amt===undefined?1:gr.lut.amt)>0.001)}
// منحنى ناعم (monotone cubic) → جدول 256 قيمة
function curveLUT(pts){
 const p=(pts&&pts.length>1?pts:[[0,0],[1,1]]).slice().sort((a,b)=>a[0]-b[0]);
 const n=p.length,xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
 const d=[],m=[];
 for(let i=0;i<n-1;i++){const h=Math.max(1e-6,xs[i+1]-xs[i]);d.push((ys[i+1]-ys[i])/h)}
 m[0]=d[0];m[n-1]=d[n-2];
 for(let i=1;i<n-1;i++)m[i]=(d[i-1]+d[i])/2;
 for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=0;m[i+1]=0;continue}
  const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;
  if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i]}}
 const out=new Uint8Array(256);
 for(let i=0;i<256;i++){
  const x=i/255;let y=x;
  if(x<=xs[0])y=ys[0];else if(x>=xs[n-1])y=ys[n-1];
  else{let k=0;while(k<n-2&&x>xs[k+1])k++;
   const h=xs[k+1]-xs[k],t=(x-xs[k])/h,t2=t*t,t3=t2*t;
   y=(2*t3-3*t2+1)*ys[k]+(t3-2*t2+t)*h*m[k]+(-2*t3+3*t2)*ys[k+1]+(t3-t2)*h*m[k+1]}
  out[i]=Math.max(0,Math.min(255,Math.round(y*255)));
 }
 return out;
}
function curvesActive(cv2){
 if(!cv2)return false;
 for(const k of ["m","r","g","b"]){const p=cv2[k];if(p&&p.length>2)return true;if(p&&p.length===2&&(Math.abs(p[0][0])>1e-4||Math.abs(p[0][1])>1e-4||Math.abs(p[1][0]-1)>1e-4||Math.abs(p[1][1]-1)>1e-4))return true}
 return false;
}
function uploadCurves(cv2){
 const key=JSON.stringify(cv2||{});
 if(key===ckey)return;
 ckey=key;
 const L={m:curveLUT(cv2&&cv2.m),r:curveLUT(cv2&&cv2.r),g:curveLUT(cv2&&cv2.g),b:curveLUT(cv2&&cv2.b)};
 const buf=new Uint8Array(256*4);
 for(let i=0;i<256;i++){buf[i*4]=L.r[i];buf[i*4+1]=L.g[i];buf[i*4+2]=L.b[i];buf[i*4+3]=L.m[i]}
 g.activeTexture(g.TEXTURE1);
 g.bindTexture(g.TEXTURE_2D,ctex);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,256,1,0,g.RGBA,g.UNSIGNED_BYTE,buf);
 g.activeTexture(g.TEXTURE0);
}
function active(v,k){return v!==undefined&&Math.abs(v-(DEF[k]!==undefined?DEF[k]:0))>1e-6}
// عجلة لون: (x,y) من -1 لـ1 → إزاحة في RGB (x = أحمر/أزرق، y = أخضر/ماجنتا)
function wheelVec(w,k){
 if(!w)return [0,0,0];
 const x=Math.max(-1,Math.min(1,w[0]||0)),y=Math.max(-1,Math.min(1,w[1]||0));
 const r=x*k, b=-x*k, g=y*k*.85;
 return [r-g*.5, g, b-g*.5];
}
function wheelActive(w){return !!w&&(Math.abs(w[0]||0)>1e-4||Math.abs(w[1]||0)>1e-4)}
function has(gr){
 if(!gr||window.__gOff)return false;
 for(const k in DEF)if(active(gr[k],k))return true;
 if(wheelActive(gr.wl)||wheelActive(gr.wm)||wheelActive(gr.wh))return true;
 if(curvesActive(gr.curves))return true;
 if(lutActive(gr))return true;
 if(maskActive(gr))return true;
 return false;
}
// يرسم المصدر في كانفس بنفس مقاسه المعروض، يمرره على الشيدر، ويرجّع كانفس جاهز للرسم
function box(el,dw,dh,gr){
 if(!has(gr))return null;
 if(!setup())return null;
 const W=Math.max(2,Math.min(2560,Math.round(dw))),H=Math.max(2,Math.min(2560,Math.round(dh)));
 if(src.width!==W||src.height!==H){src.width=W;src.height=H}
 sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,W,H);
 try{sx.drawImage(el,0,0,W,H)}catch(e){return null}
 return run(gr,W,H);
}
function run(gr,W,H){
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 g.viewport(0,0,W,H);
 g.bindTexture(g.TEXTURE_2D,tex);
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);
 try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src)}catch(e){g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);return null}
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
 g.uniform1f(U.ex,gr.ex||0);g.uniform1f(U.ct,gr.ct===undefined?1:gr.ct);g.uniform1f(U.sa,gr.sa===undefined?1:gr.sa);
 g.uniform1f(U.tp,gr.tp||0);g.uniform1f(U.tn,gr.tn||0);g.uniform1f(U.gm,gr.gm||1);
 const con=curvesActive(gr.curves);
 if(con){uploadCurves(gr.curves);g.uniform1i(U.crv,1)}
 const lOn=lutActive(gr)&&uploadLUT(gr.lut.name);
 g.uniform1f(U.lutOn,lOn?1:0);
 if(lOn){g.uniform1i(U.lut,2);g.uniform1f(U.lutN,LUTS[gr.lut.name].n);g.uniform1f(U.lutAmt,gr.lut.amt===undefined?1:gr.lut.amt)}
 g.uniform1f(U.con,con?1:0);
 const mk=gr.mask||{},mOn=maskActive(gr);
 g.uniform1f(U.mkOn,mOn?1:0);
 if(mOn){
  const isSubj=mk.type==="subject"&&mk._m;
  g.uniform1f(U.mkType,mk.type==="subject"?2:(mk.type==="ellipse"?1:0));
  if(isSubj){
   if(!mtex){mtex=g.createTexture()}
   g.activeTexture(g.TEXTURE3);g.bindTexture(g.TEXTURE_2D,mtex);
   g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
   try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,mk._m)}catch(e){}
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
   g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
   g.uniform1i(U.mktx,3);
   g.activeTexture(g.TEXTURE0);
  }
  g.uniform1f(U.mkX,mk.x===undefined?.5:mk.x);g.uniform1f(U.mkY,mk.y===undefined?.5:mk.y);
  g.uniform1f(U.mkW,mk.w===undefined?.6:mk.w);g.uniform1f(U.mkH,mk.h===undefined?.6:mk.h);
  g.uniform1f(U.mkF,mk.feather===undefined?.12:mk.feather);
  g.uniform1f(U.mkInv,mk.inv?1:0);g.uniform1f(U.mkAmt,mk.amt===undefined?1:mk.amt);
 }
 g.uniform1f(U.vg,gr.vg||0);g.uniform1f(U.vf,.34);
 g.uniform3f(U.li,gr.li||0,gr.li||0,gr.li||0);g.uniform3f(U.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga,gr.ga===undefined?1:gr.ga);
 const wl=wheelVec(gr.wl,.14),wm=wheelVec(gr.wm,.14),wh=wheelVec(gr.wh,.20);
 g.uniform3f(U.lf,wl[0],wl[1],wl[2]);
 g.uniform3f(U.gn,1+wh[0],1+wh[1],1+wh[2]);
 g.uniform3f(U.gc,1+wm[0],1+wm[1],1+wm[2]);
 g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
 g.drawArrays(g.TRIANGLE_STRIP,0,4);
 return cv;
}
function drawWheel(cv2,w){
 const c=cv2.getContext("2d"),W=cv2.width,H=cv2.height,cx=W/2,cy=H/2,R=W/2-3;
 c.clearRect(0,0,W,H);
 const gr=c.createRadialGradient(cx,cy,0,cx,cy,R);
 gr.addColorStop(0,"#1c1d21");gr.addColorStop(.72,"#1c1d21");gr.addColorStop(1,"#2a2b31");
 c.fillStyle=gr;c.beginPath();c.arc(cx,cy,R,0,7);c.fill();
 for(let i=0;i<72;i++){const a=i/72*Math.PI*2;c.beginPath();c.arc(cx,cy,R-2.5,a,a+.075);c.strokeStyle="hsl("+Math.round(i/72*360)+",70%,55%)";c.lineWidth=4;c.stroke()}
 c.strokeStyle="#3a3b42";c.lineWidth=1;c.beginPath();c.moveTo(cx-R+6,cy);c.lineTo(cx+R-6,cy);c.moveTo(cx,cy-R+6);c.lineTo(cx,cy+R-6);c.stroke();
 const x=(w&&w[0])||0,y=(w&&w[1])||0;
 c.beginPath();c.arc(cx+x*(R-7),cy-y*(R-7),4.5,0,7);c.fillStyle="#e7e8ec";c.fill();c.strokeStyle="#000";c.lineWidth=1;c.stroke();
}
function drawCurve(canvas,curves,ch){
 const c=canvas.getContext("2d"),W=canvas.width,H=canvas.height,pad=6;
 c.clearRect(0,0,W,H);
 c.fillStyle="#111216";c.fillRect(0,0,W,H);
 c.strokeStyle="#26272c";c.lineWidth=1;
 for(let i=1;i<4;i++){const gx=pad+(W-2*pad)*i/4,gy=pad+(H-2*pad)*i/4;
  c.beginPath();c.moveTo(gx,pad);c.lineTo(gx,H-pad);c.moveTo(pad,gy);c.lineTo(W-pad,gy);c.stroke()}
 c.strokeStyle="#33343a";c.beginPath();c.moveTo(pad,H-pad);c.lineTo(W-pad,pad);c.stroke();
 const pts=(curves&&curves[ch])||[[0,0],[1,1]];
 const lut=curveLUT(pts);
 const col=ch==="r"?"#ff5d6c":ch==="g"?"#3fd9b4":ch==="b"?"#6c9bff":"#e7e8ec";
 c.strokeStyle=col;c.lineWidth=1.6;c.beginPath();
 for(let i=0;i<256;i++){const x=pad+(W-2*pad)*(i/255),y=H-pad-(H-2*pad)*(lut[i]/255);i?c.lineTo(x,y):c.moveTo(x,y)}
 c.stroke();
 for(const p of pts){const x=pad+(W-2*pad)*Math.max(0,Math.min(1,p[0])),y=H-pad-(H-2*pad)*Math.max(0,Math.min(1,p[1]));
  c.beginPath();c.arc(x,y,3.6,0,7);c.fillStyle="#e7e8ec";c.fill();c.strokeStyle="#000";c.lineWidth=1;c.stroke()}
}
const STC=document.createElement("canvas");STC.width=64;STC.height=36;
function stats(el){
 const t=STC.getContext("2d",{willReadFrequently:true});
 try{t.clearRect(0,0,64,36);t.drawImage(el,0,0,64,36)}catch(e){return null}
 const d=t.getImageData(0,0,64,36).data;let r=0,g2=0,b=0,n=0;
 for(let i=0;i<d.length;i+=4){if(d[i+3]<8)continue;r+=d[i];g2+=d[i+1];b+=d[i+2];n++}
 if(!n)return null;
 r/=n;g2/=n;b/=n;
 return {r:r/255,g:g2/255,b:b/255,l:(.2126*r+.7152*g2+.0722*b)/255};
}
function matchCurves(cur,ref){
 if(!cur||!ref)return null;
 const mk=(m,t)=>{const a=Math.max(.02,Math.min(.98,m)),b2=Math.max(0,Math.min(1,t));return [[0,0],[+a.toFixed(4),+b2.toFixed(4)],[1,1]]};
 return {r:mk(cur.r,ref.r),g:mk(cur.g,ref.g),b:mk(cur.b,ref.b)};
}
window.GRADE={has,box,run,LOOKS,DEF,stats,matchCurves,LUTS,parseCUBE,lutSave,lutLoad,uploadLUT,lutActive,wheelVec,drawWheel,drawCurve,curveLUT,curvesActive,
 ok:()=>!!(setup()&&!failed),
 // تقييم رياضي للمعادلة على لون واحد (يستخدمه الاختبار الآلي)
 evalColor(r,gg,b,gr){
  const f=(x,n)=>Math.min(1,Math.max(0,x));
  let c=[r,gg,b];const ex=gr.ex||0,ct=gr.ct===undefined?1:gr.ct,sa=gr.sa===undefined?1:gr.sa,tp=gr.tp||0,tn=gr.tn||0,gm=gr.gm||1,vg=gr.vg||0,li=gr.li||0,ga=gr.ga===undefined?1:gr.ga;
  c=c.map(x=>x*Math.pow(2,ex));
  c=c.map(x=>(x-.5)*ct+.5);
  c[0]+=tp*.10;c[2]-=tp*.10;c[1]+=tn*.09;c[0]-=tn*.045;c[2]-=tn*.045;
  const l=.2126*c[0]+.7152*c[1]+.0722*c[2];
  c=c.map(x=>l+(x-l)*sa);
  c=c.map(x=>x*ga+li);
  const wl=wheelVec(gr.wl,.14),wm=wheelVec(gr.wm,.14),wh=wheelVec(gr.wh,.20);
  c=c.map((x,i)=>x*(1+wh[i])+wl[i]);
  c=c.map((x,i)=>Math.pow(Math.max(0,x),1/Math.max(1+wm[i],.05)));
  c=c.map(x=>Math.pow(Math.max(0,x),1/Math.max(gm,.05)));
  if(vg>0){const d=Math.hypot(1,1)/1.41421356;const t=Math.min(1,Math.max(0,(d-.34)/.45));c=c.map(x=>x*(1-vg*(t*t*(3-2*t))))}
  return c.map(x=>f(x));
 }};
})();
try{lutLoad()}catch(e){}
try{if(window.MODS)MODS.register("grade",{label:"تلوين سينمائي",wake:()=>{window.GRADE&&GRADE.ok()}})}catch(e){}
;
