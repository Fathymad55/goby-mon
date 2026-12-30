/* demoproj.js — المشاريع التجريبية الثلاثة (ستايلات مونتاج) بزرار في الشريط العلوي.
   الملفات محفوظة .gobyproj في demo/ وبتفتح من نفس مسار «فتح مشروع» بالظبط،
   فمفيش مسار تحميل تاني ممكن يختلف عن المسار الحقيقي. */
(function(){
const PROJS=[
 {id:"bDemoTalk",txt:"🎬 ساخر",file:"talk-show.gobyproj",name:"talk-show.gobyproj",title:"ستايل كلامي ساخر: جرافيك على الكلام + كابشن كلمة بكلمة (60 ث · 1920×1080)"},
 {id:"bDemoDoc", txt:"📼 وثائقي",file:"documentary.gobyproj",name:"documentary.gobyproj",title:"ستايل وثائقي: كاميرا بطيئة وكابشن هادي (60 ث · 1920×1080)"},
 {id:"bDemoFast",txt:"⚡ سريع",file:"fast-edit.gobyproj",name:"fast-edit.gobyproj",title:"ستايل مونتاج سريع: قطع كل ١–٢ ثانية ونص كبير (20 ث · 1920×1080)"}
];
async function open(p){
 try{
  if(typeof toast==="function")toast("بفتح المشروع التجريبي…");
  const r=await fetch("demo/"+p.file,{cache:"no-store"});
  if(!r.ok)throw new Error("الملف مش موجود ("+r.status+")");
  const blob=await r.blob();
  const f=new File([blob],p.name,{type:"application/json"});
  const inp=document.querySelector('input[type=file][accept*="gobyproj"]');
  if(!inp)throw new Error("مسار فتح المشروع مش جاهز");
  const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;
  inp.dispatchEvent(new Event("change"));
 }catch(e){try{toast("مش قادر أفتح المشروع: "+(e&&e.message||e))}catch(_){}}
}
function mount(){
 const top=document.getElementById("top");if(!top)return;
 PROJS.forEach((p,i)=>{
  if(document.getElementById(p.id))return;
  const b=document.createElement("button");b.id=p.id;b.textContent=p.txt;b.title=p.title;
  b.style.cssText="background:linear-gradient(135deg,#7c3aed,#db2777);color:#fff;font-weight:800;border:0;border-radius:10px;padding:6px 11px;cursor:pointer";
  b.onclick=()=>open(p);top.insertBefore(b,top.firstChild);
 });
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else setTimeout(mount,500);
setTimeout(mount,1600);
window.DEMOPROJ={open,list:PROJS};
})();
