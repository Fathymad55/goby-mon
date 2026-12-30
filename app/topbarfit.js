/* topbarfit.js — الشريط العلوي: مجموعات + «⋯ المزيد» بدل ما الأزرار تطلع برّه الشاشة.
   المشكلة الأصلية: #top صف واحد بلا التفاف، وبما إن الاتجاه RTL فكل اللي مالوش مكان
   بيتقذف على الشمال برّه الشاشة (زر المقاس كان عند x=-228). الحل: قياس حقيقي
   لمكان كل زر، وكل زر بيخرج عن حدود الشريط بيتنقل جوه قائمة «⋯» بنفس عنصره
   (فبيفضل شغال زي ما هو)، ولما المساحة ترجع بيرجع تاني. */
(function(){
 if(window.__TOPBARFIT)return; window.__TOPBARFIT=1;

 /* ترتيب الأولوية: ١ = يفضل ظاهر أطول وقت. المحمي لا يتحرك أبدًا. */
 const PROTECT=["brand","projbar","bExp","bImgGen","bImgMot","bDemoTalk","bDemoDoc","bDemoFast","bCap","bSrt","bASR","bRec","bMore","pvZ"];
 const RANK={
  bUndo:1,bRedo:1,bImgGen:1,bImgMot:1,bNew:2,bQ:3,bInsp:4,bPF:5,fpsSel:6,bStudio:7,bMix:7,bLang:8,
  bAspect:9,bASR:2,bCap:2,bSrt:2,bRec:2,bDemoTalk:1,bDemoDoc:1,bDemoFast:1,bTTS:9,bPLIB:9,chgBtn:9,bCam:9,bCam3:9,bSet:9,bAsst:9,
  bSaveProj:10,bOpenProj:10,bTsc:10,bStkDemo:10,bDS:10,bMG:10,bWB:10,bNewShell:10,
  bCred:10,bFonts:10,bFloat:10,bExp2:10,bSplit:10,bKeys:10,
  bExtras:3   /* زر «أدوات ▾» (شاشات extras) يفضل ظاهر */
 };
 const DEFAULT_RANK=9;

 /* مجموعات: فاصل رفيع قبل أول زر في كل مجموعة */
 const GROUPS=[
  {at:"bNew",      name:"الملف"},
  {at:"bUndo",     name:"تحرير"},
  {at:"bQ",        name:"عرض"},
  {at:"bASR",      name:"أدوات"},
  {at:"bExp",      name:"تصدير"}
 ];

 function rank(el){
  const id=el.id;
  if(id&&RANK[id]!=null)return RANK[id];
  if(el.tagName==="SELECT")return 7;
  return DEFAULT_RANK;
 }
 function movable(el){
  if(!el||!el.tagName)return false;
  if(el.id&&PROTECT.indexOf(el.id)>=0)return false;
  if(el.tagName!=="BUTTON"&&el.tagName!=="SELECT")return false;
  if(el.style&&el.style.display==="none")return false;
  if(el.classList&&el.classList.contains("sp"))return false;
  return true;
 }
 function label(el){
  const t=(el.dataset&&el.dataset.tip)||el.title||(el.textContent||"").trim()||el.id||"زر";
  return t.replace(/\s*\(.*\)\s*$/,"").trim();
 }
 function topEl(){ return document.getElementById("top") }

 function ensureUI(){
  const top=topEl(); if(!top)return null;
  let st=document.getElementById("tbfitStyle");
  if(!st){
   st=document.createElement("style"); st.id="tbfitStyle";
   st.textContent=
    "#top{flex-wrap:nowrap;gap:3px}"+
    "#top .tsep{flex:0 0 auto;width:1px;height:20px;background:#ffffff1f;margin:0 3px;border-radius:1px}"+
    "#top .tsep.off{display:none}"+
    "#bMore{flex:0 0 auto;font-weight:800;padding:2px 10px!important;border:1px solid #2b3a52!important;border-radius:8px!important;background:#1b2431!important;color:#e8eefc!important}"+
    "#topMenu{position:fixed;z-index:9999;min-width:264px;max-height:70vh;overflow:auto;background:#121821;border:1px solid #26303f;border-radius:14px;padding:6px;box-shadow:0 20px 60px #000c;display:none;direction:rtl}"+
    "#topMenu.on{display:block}"+
    "#topMenu .tm-h{font:700 10.5px/1 Cairo,system-ui,sans-serif;color:#7d8aa0;padding:8px 8px 4px;letter-spacing:.3px}"+
    "#topMenu .tm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 8px;border-radius:9px;color:#c9d4e2;font:600 12px/1.4 Cairo,system-ui,sans-serif;cursor:pointer}"+
    "#topMenu .tm-row:hover{background:#1b2431}"+
    "#topMenu .tm-row>*{font-size:12px!important;padding:3px 6px!important}"+
    "#topMenu .tm-row .tm-l{flex:1 1 auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
   document.head.appendChild(st);
  }
  let more=document.getElementById("bMore");
  if(!more){
   more=document.createElement("button"); more.id="bMore"; more.type="button";
   more.textContent="⋯"; more.title="المزيد من الأدوات";
  }
  let menu=document.getElementById("topMenu");
  if(!menu){ menu=document.createElement("div"); menu.id="topMenu"; document.body.appendChild(menu) }
  if(more.parentNode!==top){ const ex=document.getElementById("bExp"); if(ex&&ex.parentNode===top)top.insertBefore(more,ex); else top.appendChild(more) }
  return {top:top,more:more,menu:menu};
 }

 /* الفاصل بيتحط قبل أول عنصر في المجموعة، ولو العنصر ده مش في الشريط بيتخفي */
 function paintSeps(){
  const top=topEl(); if(!top)return;
  GROUPS.forEach((g,i)=>{
   const anchor=document.getElementById(g.at);
   let sep=document.getElementById("tsep"+i);
   if(!sep){ sep=document.createElement("span"); sep.id="tsep"+i; sep.className="tsep" }
   const inTop=anchor&&anchor.parentNode===top;
   if(!inTop){ sep.classList.add("off"); if(sep.parentNode)sep.parentNode.removeChild(sep); return }
   sep.classList.remove("off");
   if(anchor.previousElementSibling!==sep) top.insertBefore(sep,anchor);
  });
 }

 function offscreen(){
  const top=topEl(); if(!top)return null;
  const t=top.getBoundingClientRect();
  let worst=null,worstLeft=1e9;
  for(const el of top.children){
   if(el.classList&&el.classList.contains("off"))continue;
   const r=el.getBoundingClientRect();
   if(!r.width||!r.height)continue;
   const out=r.left<t.left-1||r.right>t.right+1||r.top<t.top-1||r.bottom>t.bottom+1;
   if(out&&r.left<worstLeft){ worstLeft=r.left; worst=el }
  }
  return worst;
 }
 function slack(){
  const top=topEl(); if(!top)return 0;
  const t=top.getBoundingClientRect();
  let minL=1e9,maxR=-1e9;
  for(const el of top.children){
   if(el.classList&&el.classList.contains("tsep"))continue;
   const r=el.getBoundingClientRect();
   if(!r.width)continue;
   minL=Math.min(minL,r.left); maxR=Math.max(maxR,r.right);
  }
  if(minL>maxR)return 0;
  return (t.width-(maxR-minL));
 }

 /* العناصر المتحركة المتاحة داخل الشريط، مرتبة بالأولوية (الأقل أولًا) */
 function candidates(){
  const top=topEl(); if(!top)return [];
  const out=[];
  for(const el of top.children){ if(movable(el))out.push(el) }
  out.sort((a,b)=>rank(b)-rank(a));
  return out;
 }
 function menuItems(menu){
  return [...menu.querySelectorAll(".tm-row")].map(r=>r.__el).filter(Boolean);
 }

 function addToMenu(menu,el){
  const hdr=menu.querySelector('[data-g="'+groupOf(el)+'"]');
  const row=document.createElement("div"); row.className="tm-row"; row.__el=el;
  const l=document.createElement("span"); l.className="tm-l"; l.textContent=label(el);
  row.appendChild(l); row.appendChild(el);
  row.onclick=e=>{ if(e.target===el||el.contains(e.target))return; el.click() };
  const g=groupOf(el);
  let head=null;
  for(const h of menu.querySelectorAll(".tm-h")){ if(h.dataset.g===g){head=h;break} }
  if(!head){ head=document.createElement("div"); head.className="tm-h"; head.dataset.g=g; head.textContent=g; menu.appendChild(head) }
  /* نحطه بعد آخر صف في نفس المجموعة */
  let anchor=head;
  for(const n of menu.children){
   if(n===head)continue;
   if(n.classList.contains("tm-h")){ if(anchor!==head)break; continue }
   if(n.classList.contains("tm-row"))anchor=n;
  }
  if(anchor===head&&head.nextSibling)menu.insertBefore(row,head.nextSibling); else anchor.insertAdjacentElement("afterend",row);
  el.classList.add("tbfit-moved");
  paintSeps();
 }
 function removeFromMenu(menu,el){
  const row=[...menu.querySelectorAll(".tm-row")].find(r=>r.__el===el);
  if(row){ row.__el=null; row.remove() }
  el.classList.remove("tbfit-moved");
  const top=topEl();
  if(top){ const ex=document.getElementById("bExp"); if(ex&&ex.parentNode===top)top.insertBefore(el,ex); else top.appendChild(el) }
  /* شيل عناوين المجموعات الفاضية */
  [...menu.querySelectorAll(".tm-h")].forEach(h=>{
   let n=h.nextElementSibling, has=false;
   while(n&&!n.classList.contains("tm-h")){ if(n.classList.contains("tm-row")){has=true;break} n=n.nextElementSibling }
   if(!has)h.remove();
  });
  paintSeps();
 }
 function groupOf(el){
  const id=el.id;
  if(["bNew","bOpenProj","bSaveProj","bPF","bStkDemo"].indexOf(id)>=0)return "الملف";
  if(["bUndo","bRedo"].indexOf(id)>=0)return "تحرير";
  if(["bQ","bFloat","bInsp","bLang","bDS","bMG","bWB","bNewShell","bAspect","pvZ"].indexOf(id)>=0)return "عرض";
  if(["bExp2","bTsc","bExp"].indexOf(id)>=0)return "تصدير";
  return "أدوات";
 }

 /* الفواصل زينة: اللي بيخرج عن الشريط بيتخفي (وإلا يفضل معلّق برّه) */
 function settleSeps(){
  const top=topEl(); if(!top)return;
  const t=top.getBoundingClientRect();
  for(let i=0;i<4;i++){
   let changed=false;
   for(const sep of top.querySelectorAll(".tsep")){
    const r=sep.getBoundingClientRect();
    if(!r.width)continue;
    const out=r.left<t.left-1||r.right>t.right+1;
    if(out&&!sep.classList.contains("off")){ sep.classList.add("off"); changed=true }
   }
   if(!changed)break;
  }
 }
 /* القائمة القديمة (app.js) كانت بتحط عناصر جوّه صفوف بدون عنوان مجموعة.
    بنرجّع العناصر للشريط ونفرّغها، وبعدها الترتيب كله من عندنا (مجموعات + أولوية). */
 function adoptLegacy(menu){
  const rows=[...menu.querySelectorAll(".tm-row")];
  if(!rows.length)return;
  const top=topEl();
  rows.forEach(row=>{
   const el=[...row.children].find(c=>c.tagName==="BUTTON"||c.tagName==="SELECT");
   if(el&&top){ const ex=document.getElementById("bExp"); top.insertBefore(el,(ex&&ex.parentNode===top)?ex:null) }
   row.remove();
  });
  menu.innerHTML="";
 }
 function fit(){
  const ui=ensureUI(); if(!ui)return;
  const {top,menu}=ui;
  if(!top.offsetWidth)return;
  if(!window.__TBF_ADOPT){ window.__TBF_ADOPT=1; adoptLegacy(menu) }
  /* ١) اللي برّه الشريط يدخل القائمة */
  let guard=0;
  for(;;){
   const bad=offscreen();
   if(!bad||guard++>60)break;
   if(bad.classList&&bad.classList.contains("tsep")){ bad.classList.add("off"); continue }
   if(movable(bad)){ addToMenu(menu,bad); continue }
   /* عنصر محمي (شريط المشروع، زر التصدير، «⋯») خرج عن الحدود: مش بنخفيه أبدًا،
      بنفضّي له مكان بنقل أقل عنصر أولوية للقائمة */
   const c=candidates();
   if(!c.length)break;
   addToMenu(menu,c[0]);
  }
  /* ٢) لو فيه مساحة فاضية كبيرة، نرجّع أعلى أولوية من القائمة */
  let back=0;
  while(slack()>40&&back++<24){
   const items=menuItems(menu);
   if(!items.length)break;
   items.sort((a,b)=>rank(a)-rank(b));
   const el=items[0];
   const before=offscreen();
   removeFromMenu(menu,el);
   if(offscreen()){ addToMenu(menu,el); break }
  }
  /* ٣) نص زر «⋯» يوضّح العدد */
  const n=menu.querySelectorAll(".tm-row").length;
  ui.more.textContent=n?("⋯ "+n):"⋯";
  ui.more.title=n?("المزيد — "+n+" أداة"):"المزيد من الأدوات";
  paintSeps();
  settleSeps();
 }

 /* القائمة */
 function bindMenu(){
  const ui=ensureUI(); if(!ui)return;
  const {more,menu}=ui;
  if(!more.__bound){
   more.__bound=1;
   more.onclick=e=>{
    e.preventDefault(); e.stopPropagation();
    const on=menu.classList.toggle("on");
    if(on){
     const r=more.getBoundingClientRect();
     menu.style.top=(r.bottom+6)+"px";
     const w=menu.offsetWidth||264;
     menu.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+"px";
    }
   };
   document.addEventListener("click",e=>{
    if(menu.classList.contains("on")&&!menu.contains(e.target)&&e.target!==more)menu.classList.remove("on");
   },true);
   addEventListener("keydown",e=>{ if(e.key==="Escape")menu.classList.remove("on") });
   menu.addEventListener("click",e=>{ if(e.target.closest(".tm-row"))setTimeout(()=>menu.classList.remove("on"),120) });
  }
 }

 let t=null;
 function schedule(){ clearTimeout(t); t=setTimeout(()=>{ try{bindMenu();fit()}catch(e){} },60) }
 addEventListener("resize",schedule);
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{bindMenu();setTimeout(fit,400)});
 else { bindMenu(); setTimeout(fit,400) }
 setInterval(()=>{ try{fit()}catch(e){} },2500);
 window.TOPBARFIT={fit:fit,addToMenu:addToMenu,offscreen:offscreen};
})();
