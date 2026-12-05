/* ==========================================================
   fxpick.js — أيقونة المؤثرات على الكليب + قائمة اختيار + ميني بانل
   دوس على أيقونة FX اللي على الكليب:
   • لو الكليب عليه مؤثرات → ميني بانل صغير فوق الكليب بيوريك المؤثرات
     الشغالة، ولكل واحد «إعدادات» (بتفتح لوحة إعداداته الحقيقية) و«شيل».
   • لو مفيهوش → بتفتح قائمة الاختيار على طول.
   كل المؤثرات دي موجودة أصلًا في البرنامج وبتتطبق بنفس كودها (FXMENU)،
   مفيش نسخة تانية من أي مؤثر هنا.
   ========================================================== */
(function(){
 if(window.FXPICK)return;
 const OKT=c=>["text","shape","media","bg"].includes(c.type);
 const elOf=c=>document.querySelector('.clip[data-id="'+c.id+'"]');
 let pick=null,mini=null,cur=null;
 const css=document.createElement("style");css.id="fxPickCss";
 css.textContent="#lanes .clip .fxb{position:absolute;top:2px;left:2px;z-index:6;display:flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:5px;background:#0009;border:1px solid #ffffff2e;cursor:pointer;opacity:.9}"+
  "#lanes .clip .fxb:hover{opacity:1;border-color:var(--ac)}"+
  "#lanes .clip .fxb svg{width:13px;height:13px;display:block}"+
  "#lanes .clip .fxb.on{border-color:var(--ac);background:#ff7ab633}";
 document.head.appendChild(css);

 function labelOf(c){try{return label(c)}catch(e){return "العنصر"}}
 function nameOf(o,k){return (o&&(o.n||o[0]))||k}

 /* ---------- المؤثرات الشغالة على الكليب ---------- */
 function active(c){
  const L=[];
  if(c.filt&&c.filt!=="none")L.push({k:"filt",n:"فلتر: "+nameOf(typeof FILT!=="undefined"?FILT[c.filt]:null,c.filt),set:()=>FXMENU.applyFilt(c,c.filt),del:()=>{c.filt="none"}});
  const E=c.p&&c.p.efx||{};
  for(const k in E){if(!E[k]||!E[k].on)continue;
   L.push({k:"efx-"+k,n:nameOf(EFX.SPEC[k],k),set:()=>FXMENU.applyEfx(c,k),del:()=>{E[k].on=false}})}
  if(c.trIn&&c.trIn!=="none")L.push({k:"trIn",n:"دخول: "+nameOf(TRANS[c.trIn],c.trIn),set:()=>FXMENU.applyTr(c,"trIn",c.trIn),del:()=>{c.trIn="none"}});
  if(c.trOut&&c.trOut!=="none")L.push({k:"trOut",n:"خروج: "+nameOf(TRANS[c.trOut],c.trOut),set:()=>FXMENU.applyTr(c,"trOut",c.trOut),del:()=>{c.trOut="none"}});
  if(c.p&&c.p.anim&&c.p.anim!=="none")L.push({k:"anim",n:"حركة نص: "+nameOf(TANIM[c.p.anim],c.p.anim),set:()=>FXMENU.applyTA(c,"anim",c.p.anim),del:()=>{c.p.anim="none"}});
  if(c.p&&c.p.animOut&&c.p.animOut!=="none")L.push({k:"animOut",n:"خروج نص: "+nameOf(TANIM[c.p.animOut],c.p.animOut),set:()=>FXMENU.applyTA(c,"animOut",c.p.animOut),del:()=>{c.p.animOut="none"}});
  if(c.p&&c.p.a12&&c.p.a12.k&&window.A12&&A12.PRE[c.p.a12.k])L.push({k:"a12",n:"حركة: "+nameOf(A12.PRE[c.p.a12.k],c.p.a12.k),set:()=>FXMENU.applyA12(c,c.p.a12.k),del:()=>{delete c.p.a12}});
  return L;
 }

 /* ---------- مكان اللوحة: فوق الكليب ---------- */
 function place(box,c){
  const el=elOf(c),r=el?el.getBoundingClientRect():null;
  const bh=box.offsetHeight||200,bw=box.offsetWidth||240;
  let left=r?r.left+Math.min(20,Math.max(0,r.width/2-40)):innerWidth/2-bw/2;
  left=Math.max(8,Math.min(left,innerWidth-bw-8));
  let top=r?r.top-bh-10:120;
  if(top<54)top=Math.min(innerHeight-bh-8,(r?r.bottom+10:120));
  box.style.left=left+"px";box.style.top=Math.max(54,top)+"px";box.style.visibility="";
 }

 function closeAll(){
  if(pick){pick.remove();pick=null}
  if(mini){mini.remove();mini=null}
  document.removeEventListener("pointerdown",outside,true);
  document.removeEventListener("keydown",esc,true);
  document.removeEventListener("scroll",scrolled,true);
 }
 function outside(e){
  if(pick&&pick.contains(e.target))return;
  if(mini&&mini.contains(e.target))return;
  closeAll();
 }
 function esc(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeAll()}}
 function scrolled(){closeAll()}
 function watch(){
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",esc,true);
  document.addEventListener("scroll",scrolled,true);
 }

 /* ---------- الميني بانل ---------- */
 function openMini(c){
  if(!c)return;
  const keep=cur;closeAll();cur=c;
  const L=active(c);
  mini=document.createElement("div");mini.id="fxMini";mini.className="ds-card";
  mini.style.cssText="position:fixed;z-index:62;width:242px;direction:rtl;padding:10px 10px 8px;margin:0;visibility:hidden";
  mini.innerHTML='<div class="ds-hd" style="margin:0 24px 6px 0"><span class="ds-ic">✦</span><b>مؤثرات الكليب</b></div>'+
   '<div id="fxRows" style="display:flex;flex-direction:column;gap:5px;max-height:190px;overflow:auto"></div>'+
   '<button class="ds-btn pri" id="fxAdd" style="width:100%;margin-top:8px;padding:7px 6px;font-size:12px">+ ضيف مؤثر</button>'+
   '<button id="fxMiniX" title="قفل" style="position:absolute;top:6px;left:6px;width:24px;height:24px;padding:0;line-height:1;font-size:14px">×</button>';
  document.body.appendChild(mini);
  const rows=mini.querySelector("#fxRows");
  if(!L.length)rows.innerHTML='<div class="ds-lab" style="margin:0">مفيش مؤثرات على الكليب ده لسه.</div>';
  L.forEach(it=>{
   const r=document.createElement("div");
   r.style.cssText="display:flex;align-items:center;gap:4px;background:var(--p2);border:1px solid var(--ln);border-radius:8px;padding:4px 6px";
   const s=document.createElement("span");s.textContent=it.n;s.style.cssText="flex:1;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
   const b1=document.createElement("button");b1.textContent="إعدادات";b1.style.cssText="padding:3px 7px;font-size:10.5px";
   b1.onclick=()=>{const cc=cur;closeAll();it.set();if(cc){/* اللوحة بتاعت الإعدادات مفتوحة دلوقتي */}};
   const b2=document.createElement("button");b2.textContent="شيل";b2.style.cssText="padding:3px 7px;font-size:10.5px";
   b2.onclick=()=>{snap();it.del();req();try{insp()}catch(e){}buildTL();openMini(c);toast("المؤثر اتشال")};
   r.appendChild(s);r.appendChild(b1);r.appendChild(b2);rows.appendChild(r)});
  mini.querySelector("#fxAdd").onclick=()=>{openPicker(c)};
  mini.querySelector("#fxMiniX").onclick=()=>closeAll();
  place(mini,c);watch();
  if(keep&&keep!==c)return;
 }

 /* ---------- قائمة الاختيار ---------- */
 function chip(parent,text,fn){
  const b=document.createElement("button");b.className="ds-btn gh";b.textContent=text;
  b.style.cssText="padding:6px 4px;font-size:11.5px;width:100%";
  b.onclick=()=>{const c=cur;closeAll();try{fn()}catch(e){}
   const P=document.getElementById("fxPanel");if(P)P.style.display="none";
   try{insp()}catch(e){}try{buildTL()}catch(e){}
   openMini(c);};
  parent.appendChild(b);return b;
 }
 function sec(parent,t){
  const d=document.createElement("div");d.textContent=t;
  d.style.cssText="grid-column:1/-1;font-size:10.5px;color:var(--mu);font-weight:800;margin:6px 0 1px";
  parent.appendChild(d);
 }
 function openPicker(c){
  if(!c)return;
  if(pick){pick.remove();pick=null}
  cur=c;
  const wasMini=!!mini;if(mini){mini.remove();mini=null}
  pick=document.createElement("div");pick.id="fxPick";pick.className="ds-card";
  pick.style.cssText="position:fixed;z-index:63;width:268px;direction:rtl;padding:10px;margin:0;visibility:hidden";
  pick.innerHTML='<div class="ds-hd" style="margin:0 24px 6px 0"><span class="ds-ic">✦</span><b>اختار مؤثر</b></div>'+
   '<div id="fxGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:300px;overflow:auto"></div>'+
   '<button id="fxPickX" title="قفل" style="position:absolute;top:6px;left:6px;width:24px;height:24px;padding:0;line-height:1;font-size:14px">×</button>';
  document.body.appendChild(pick);
  const g=pick.querySelector("#fxGrid");
  if(typeof FILT!=="undefined"){sec(g,"فلاتر لون");for(const k in FILT){if(k==="none")continue;chip(g,FILT[k][0],()=>FXMENU.applyFilt(c,k))}}
  if(window.EFX&&EFX.SPEC){sec(g,"مؤثرات على العنصر");for(const k in EFX.SPEC)chip(g,EFX.SPEC[k].n,()=>FXMENU.applyEfx(c,k))}
  if(typeof TRANS!=="undefined"){
   sec(g,"انتقال دخول");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;chip(g,nameOf(TRANS[k],k),()=>FXMENU.applyTr(c,"trIn",k))}
   sec(g,"انتقال خروج");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;chip(g,nameOf(TRANS[k],k),()=>FXMENU.applyTr(c,"trOut",k))}}
  if(c.type==="text"&&typeof TANIM==="object"){
   sec(g,"حركة نص (دخول)");for(const k in TANIM){if(k==="none")continue;chip(g,nameOf(TANIM[k],k),()=>FXMENU.applyTA(c,"anim",k))}
   sec(g,"حركة نص (خروج)");for(const k in TANIM){if(k==="none")continue;chip(g,nameOf(TANIM[k],k),()=>FXMENU.applyTA(c,"animOut",k))}}
  if(window.A12&&A12.PRE&&FXMENU.applyA12){sec(g,"حركة بمبادئ الأنيمشن");for(const k in A12.PRE)chip(g,A12.PRE[k].n,()=>FXMENU.applyA12(c,k))}
  pick.querySelector("#fxPickX").onclick=()=>{closeAll()};
  place(pick,c);watch();
  if(wasMini)return;
 }

 /* ---------- أيقونة FX على الكليب ---------- */
 document.addEventListener("pointerdown",e=>{
  const b=e.target.closest&&e.target.closest(".fxb");if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  try{hideCM()}catch(_e){}
  const c=S.clips.find(x=>x.id==+b.dataset.id);if(!c||!OKT(c))return;
  if(!window.FXMENU){try{toast("قائمة المؤثرات مش جاهزة")}catch(_e){}return}
  if(active(c).length)openMini(c);else openPicker(c);
 },true);

 window.FXPICK={openPicker,openMini,active,close:closeAll};
})();
