/* aspectui.js — تحكم واضح في مقاس المشروع: بريسِتات بضغطة + جودة المعاينة،
   وتأكيد قبل التغيير لو فيه عناصر. بيصلح كمان نص زر النسبة اللي كان بيتكرر. */
(function(){
 if(window.__ASPECTUI)return; window.__ASPECTUI=1;
 /* أرقام المقاس في صندوق بيانات المشروع كانت بتتعرض معكوسة في سياق RTL
    ("1080 × 1920" تظهر "1920 × 1080") — عزل اتجاهي للنص الرقمي */
 try{const st0=document.createElement("style");st0.textContent="#piSz,#pinfo .projBlk b{unicode-bidi:isolate;direction:ltr}#piSz{display:inline-block}";document.head.appendChild(st0)}catch(e){}
 const PRESETS=[
  ["عمودي 1080×1920 (ريلز)",1080,1920],
  ["أفقي 1920×1080 (يوتيوب)",1920,1080],
  ["مربع 1080×1080",1080,1080],
  ["عمودي 4:5 1080×1350 (إنستجرام)",1080,1350],
  ["عمودي 4K 2160×3840",2160,3840],
  ["أفقي 4K 3840×2160",3840,2160]
 ];
 const QS=[[0.35,"خفيفة (أسرع)"],[0.5,"متوسطة"],[0.75,"عالية"],[1,"كاملة (أبطأ)"]];
 const LRI="\u2066",PDI="\u2069";
 function sz(w,h){ return LRI+w+"×"+h+PDI }
 function ok(){ return typeof S!=="undefined" && S && S.w } 
 function cur(){ return ok()?[S.w|0,S.h|0]:[1920,1080] }
 function label(){
  const [w,h]=cur(); const r=(w/h);
  const nm=Math.abs(r-9/16)<0.02?"عمودي 9:16":Math.abs(r-16/9)<0.02?"أفقي 16:9":Math.abs(r-4/5)<0.02?"عمودي 4:5":Math.abs(r-1)<0.02?"مربع 1:1":w+"×"+h;
  return nm+" · "+sz(w,h);
 }
 function paintBtn(){
  if(!ok())return;
  const b=document.getElementById("bAspect"); if(!b)return;
  const bd=b.querySelector(".bdg"); if(bd)bd.remove();
  /* الكتابة لما القيمة تتغيّر بس: الـsetInterval تحت بينده كل ٤٠٠ مللي، وكان بيكتب
     النص والـtip من أول وجديد كل مرة (mutation لكل نداء على الفاضي). */
  const lab=label();
  if(b.__lab!==lab){ b.__lab=lab; b.textContent=lab; }
  const tip="مقاس المشروع — دوس تختار مقاس أو جودة";
  if(b.__tip!==tip){ b.__tip=tip; b.dataset.tip=tip; }
 }
 function apply(w,h,quiet){
  if(!ok())return false;
  const has=(S.clips||[]).length;
  const go=()=>{ S.w=w;S.h=h; try{sizeCanvas()}catch(e){} try{_rSig=""}catch(e){}
   try{if(typeof buildTL==="function")buildTL()}catch(e){}
   try{req()}catch(e){}
   try{if(typeof insp==="function")insp()}catch(e){}
   try{if(typeof save==="function")save()}catch(e){}
   try{MODS&&MODS.paint&&MODS.paint()}catch(e){}
   /* شريط المشروع فوق (pjW/pjH) ولوحة بيانات المشروع لازم يورّوا المقاس الجديد فورًا */
   try{const a=document.getElementById("pjW"),c=document.getElementById("pjH");
       if(a&&document.activeElement!==a)a.value=String(w);
       if(c&&document.activeElement!==c)c.value=String(h);}catch(e){}
   try{if(typeof chromeSet==="function")chromeSet("bAspect",label(),label())}catch(e){}
   paintBtn();
   try{toast("المقاس بقى "+sz(w,h))}catch(e){}
  };
  if(has&&!quiet&&!confirm("المشروع فيه "+has+" عنصر. تغيير المقاس هيغيّر الكادر — العناصر هتفضل في نفس مواضعها النسبية. نكمّل؟"))return false;
  go(); return true;
 }
 function menu(){
  const old=document.getElementById("aspOv"); if(old)old.remove();
  const o=document.createElement("div"); o.id="aspOv";
  o.style.cssText="position:fixed;inset:0;z-index:600;background:#0008;display:flex;align-items:center;justify-content:center";
  const [w,h]=cur();
  o.innerHTML=`<div style="width:min(420px,94vw);background:#141a24;border:1px solid #2b3a52;border-radius:14px;padding:14px;direction:rtl;color:#e8eefc;font-family:Cairo,Tajawal,sans-serif">
   <h3 style="margin:0 0 8px;font-size:15px">مقاس المشروع</h3>
   <div style="font-size:12px;color:#9fb0cc;margin-bottom:8px">الحالي: <b>${sz(w,h)}</b></div>
   <div id="aspList" style="display:flex;flex-direction:column;gap:6px">
    ${PRESETS.map((p,i)=>`<button data-i="${i}" style="direction:rtl;text-align:right;padding:9px 10px;border-radius:9px;border:1px solid ${(p[1]===w&&p[2]===h)?"#43d685":"#2b3a52"};background:${(p[1]===w&&p[2]===h)?"#12351f":"#1b2431"};color:#e8eefc;cursor:pointer;font-family:inherit">${p[0].replace(/([\u0660-\u0669\d]+×[\u0660-\u0669\d]+)/,LRI+"$1"+PDI)}</button>`).join("")}
   </div>
   <label style="display:block;font-size:12px;color:#9fb0cc;margin:12px 0 4px">جودة المعاينة</label>
   <select id="aspQ" style="width:100%;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:8px;padding:7px">
    ${QS.map(([v,l])=>`<option value="${v}" ${Math.abs((S.q||0.5)-v)<0.01?"selected":""}>${l}</option>`).join("")}
   </select>
   <div style="display:flex;gap:8px;margin-top:12px">
    <button id="aspClose" style="flex:1;padding:8px;border-radius:9px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;font-family:inherit;cursor:pointer">إغلاق</button>
   </div>
  </div>`;
  document.body.appendChild(o);
  o.addEventListener("click",e=>{ if(e.target===o)o.remove() });
  o.querySelector("#aspClose").onclick=()=>o.remove();
  o.querySelectorAll("[data-i]").forEach(btn=>btn.onclick=()=>{
   const p=PRESETS[+btn.dataset.i];
   if(apply(p[1],p[2])) o.remove();
  });
  o.querySelector("#aspQ").onchange=e=>{
   const v=+e.target.value;
   try{ if(typeof pqSet==="function")pqSet(v,true); else {S.q=v;sizeCanvas();req()} }catch(err){}
   try{toast("جودة المعاينة: "+Math.round(v*100)+"%")}catch(e){}
  };
 }
 /* تفويض على مستوى الصفحة: الزر بيتعاد بناؤه مع تغيير المشروع، فربط onclick
    مرة واحدة بيضيع. المستمع في مرحلة الالتقاط بيمنع سلوك التبديل القديم. */
 function ensureBtn(){
  if(!ok())return;
  /* زر في شريط المعاينة (#ctl) — الشريط العلوي بيفيض وبيرمي أزراره برّه الشاشة،
     فالمكان ده مضمون ظاهر مع كل المقاسات. وبيعرض المقاس الحالي بنفسه. */
  const ctl=document.getElementById("ctl");
  const host=ctl||document.getElementById("projbar");
  if(!host)return;
  let b=document.getElementById("aspBtn");
  if(b&&b.parentNode!==host){ try{b.remove()}catch(e){} b=null }
  if(!b){
   /* span مش button: فيه ديكور بيمسح نص أي button جوّه #top/#ctl ويحطّ أيقونة
      بمقاس ثابت، وكان بيبلّع الزر بتاعنا */
   b=document.createElement("span");
   b.id="aspBtn"; b.setAttribute("role","button"); b.tabIndex=0;
   b.style.cssText="flex:0 0 auto;height:26px;font:600 12px/1 Cairo,system-ui,sans-serif;padding:0 9px;border-radius:6px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:5px;margin-inline-start:6px";
   b.onclick=e=>{ e.preventDefault(); e.stopPropagation(); menu() };
   b.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); menu() } };
   const sc=document.getElementById("pvScrub");
   if(sc&&sc.parentNode===host) host.insertBefore(b,sc); else host.appendChild(b);
  }
  if(b.title!=="مقاس المشروع: بريسِتات + جودة المعاينة")b.title="مقاس المشروع: بريسِتات + جودة المعاينة";
  const t="⤢ المقاس "+sz(cur()[0],cur()[1]);
  if(b.textContent!==t)b.textContent=t;
 }
 function hook(){
  if(!ok())return false;
  if(!document.__aspClick){
   document.__aspClick=1;
   document.addEventListener("click",e=>{
    const t=e.target&&e.target.closest&&e.target.closest("#bAspect");
    if(!t)return;
    e.preventDefault(); e.stopPropagation();
    if(e.stopImmediatePropagation)e.stopImmediatePropagation();
    menu();
   },true);
  }
  ensureBtn();
  paintBtn();
  return true;
 }
 let t=setInterval(()=>{ try{ if(hook()) clearInterval(t) }catch(e){} },300);
 setTimeout(()=>{ try{ clearInterval(t) }catch(e){} },30000);
 /* أي تغيير من مكان تاني (مشروع جديد/فتح مشروع) يحدّث النص */
 setInterval(()=>{ try{ensureBtn();paintBtn()}catch(e){} },400);
 window.ASPECTUI={menu,apply,paintBtn,label};
})();
