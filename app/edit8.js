/* edit8.js — بروفايلات تصدير جاهزة (يوتيوب، ريلز/شورتس، مربع، واتساب، مسودة، صوت فقط) + بروفايل مخصص بيتحفظ.
   البروفايل بيظبط مقاس المشروع + نوع الملف + نسبة الفريمات قبل التصدير. كود أصلي بتاعنا. */
(function(){
 const PK="goby.exprof";
 const P=[
  {id:"yt1080",n:"يوتيوب 1080p",w:1920,h:1080,k:"mp4",mul:"100"},
  {id:"yt4k",n:"يوتيوب 4K",w:3840,h:2160,k:"mp4",mul:"50"},
  {id:"reels",n:"ريلز / شورتس",w:1080,h:1920,k:"mp4",mul:"100"},
  {id:"square",n:"إنستجرام مربع",w:1080,h:1080,k:"mp4",mul:"100"},
  {id:"wa",n:"واتساب",w:720,h:1280,k:"mp4",mul:"75"},
  {id:"draft",n:"مسودة سريعة",w:854,h:480,k:"mp4",mul:"50"},
  {id:"camtasia",n:"مشروع كمتازيا",w:null,h:null,k:"mp4",mul:"100",vc:"avc"},
  {id:"tsclayers",n:"مشروع كمتازيا بطبقات",w:null,h:null,k:"mp4",mul:"100",vc:"avc"},
  {id:"audio",n:"صوت فقط",w:null,h:null,k:"wav",mul:"100"}
 ];
 let custom=null;
 try{custom=JSON.parse(localStorage.getItem(PK)||"null")}catch(e){custom=null}
 if(custom&&custom.id==="custom")P.push(custom);
 function apply(p){
  const el=document.getElementById("expDlg"); if(!el)return false;
  /* البروفايل اللي المستخدم دُس عليه لازم يكسب على إعدادات التصدير المحفوظة (ui16)
     اللي كانت بتتطبق بعد 700 مللي من فتح النافذة وبتكتب فوق «نسبة الفريمات». */
  try{window.__exProfPicked=Date.now()}catch(e){}
  if(p.w&&p.h){ S.w=p.w; S.h=p.h; try{sizeCanvas()}catch(e){} }
  const k=el.querySelector("#exKind"); if(k){k.value=p.k;const seg=el.querySelector("#segKind");if(seg)seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.k))}
  const m=el.querySelector("#exMul"); if(m){m.value=p.mul;const seg2=el.querySelector("#segMul");if(seg2)seg2.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.mul))}
  if(p.vc){const vs=el.querySelector("#exVC");if(vs){vs.value=p.vc;const sg=el.querySelector("#segVC");if(sg)sg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===p.vc));try{vs.dispatchEvent(new Event("change"))}catch(e){}}}
  try{k.dispatchEvent(new Event("change"))}catch(e){}
  try{localStorage.setItem(PK,JSON.stringify(p))}catch(e){}
  try{buildTL();req()}catch(e){}
  try{const extra=(p.id==="camtasia")?" · هيطلع zip مشروع كمتازيا":((p.id==="tsclayers")?" · هيطلع zip بطبقات: نصوص قابلة للتعديل":"");toast("بروفايل: "+p.n+" — "+((p.w&&p.h)?(p.w+"×"+p.h):"من غير تغيير مقاس")+" · "+p.k.toUpperCase()+extra)}catch(e){}
  return true;
 }
 function chips(el){
  if(el.querySelector("#exProf"))return;
  const box=document.createElement("div"); box.id="exProf";
  box.style.cssText="margin:2px 0 10px";
  const lab=document.createElement("label"); lab.className="ds-lab"; lab.textContent="بروفايل تصدير جاهز"; box.appendChild(lab);
  const row=document.createElement("div"); row.style.cssText="display:flex;gap:6px;flex-wrap:wrap"; box.appendChild(row);
  let last=null; try{last=JSON.parse(localStorage.getItem(PK)||"null")}catch(e){}
  P.forEach(p=>{
   const b=document.createElement("button"); b.type="button"; b.textContent=p.n; b.dataset.p=p.id;
   b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid "+(last&&last.id===p.id?"#6c8cff":"#ffffff26")+";background:"+(last&&last.id===p.id?"#1b2a55":"#0e1424")+";color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer";
   b.onclick=()=>{apply(p);row.querySelectorAll("button").forEach(x=>{const on=x===b;x.style.borderColor=on?"#6c8cff":"#ffffff26";x.style.background=on?"#1b2a55":"#0e1424"})};
   if(p.id==="camtasia"){b.style.boxShadow="0 0 0 1px #a06cff88";b.style.color="#e6dcff"}
   row.appendChild(b);
  });
  const sv=document.createElement("button"); sv.type="button"; sv.textContent="احفظ الحالي كبروفايلي";
  sv.style.cssText="padding:5px 9px;border-radius:9px;border:1px dashed #ffffff33;background:none;color:#9fb0d8;font:700 11px Cairo,system-ui;cursor:pointer";
  sv.onclick=()=>{
   const k=el.querySelector("#exKind"),m=el.querySelector("#exMul");
   const p={id:"custom",n:"بروفايلي",w:S.w,h:S.h,k:k?k.value:"mp4",mul:m?m.value:"100"};
   const i=P.findIndex(x=>x.id==="custom"); if(i>=0)P[i]=p; else P.push(p);
   custom=p; try{localStorage.setItem(PK,JSON.stringify(p))}catch(e){}
   box.remove(); chips(el); toast("اتحفظ بروفايلك: "+S.w+"×"+S.h+" · "+p.k.toUpperCase());
  };
  row.appendChild(sv);
  const head=el.querySelector(".ds-card"); const first=head?head.querySelector(".ds-lab"):null;
  if(first&&first.parentNode===head)head.insertBefore(box,first); else el.appendChild(box);
 }
 function wrap(){
  if(typeof expDialog!=="function"||expDialog.__p8)return;
  const _e=expDialog; const w=function(){
   const r=_e.apply(this,arguments);
   const put=()=>{try{const el=document.getElementById("expDlg"); if(el&&!el.classList.contains("hide"))chips(el)}catch(e){}};
   put();setTimeout(put,120);setTimeout(put,450);
   return r;
  }; w.__p8=1; expDialog=w; window.expDialog=w;
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(wrap,400)); else setTimeout(wrap,400);
 setTimeout(wrap,1700);
 window.EXPROF={list:P,apply:apply};
})();
