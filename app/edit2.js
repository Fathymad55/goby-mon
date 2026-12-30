/* ==========================================================
   edit2.js — أدوات مونتاج ناقصة (v0.97.4)
   1) مناطق آمنة على المعاينة (90% عنوان / 93% حركة) — طبقة واجهة
      بس، مش بتتصدّر، وبتتحفظ حالتها.
   2) فريز فريم: بياخد الفريم اللي عند المؤشر ويحطه كليب صورة
      بنفس المسار ويزحزح اللي بعده، مع تراجع عادي.
   كود أصلي بتاعنا.
   ========================================================== */
(function(){
"use strict";
if(window.EDIT2)return;
window.EDIT2={};

/* ---------- 1) مناطق آمنة ---------- */
var SAFEK="goby.safe";
var safeOn=false;
try{safeOn=localStorage.getItem(SAFEK)==="1"}catch(e){}
function ensureSafe(){
 var prev=document.getElementById("prev");if(!prev)return null;
 var d=document.getElementById("safeOv");
 if(d)return d;
 d=document.createElement("div");d.id="safeOv";
 d.innerHTML='<i class="sa" style="inset:5%"></i><i class="sa" style="inset:3.5%"></i>';
 prev.appendChild(d);
 var st=document.createElement("style");
 st.textContent=`
 #safeOv{position:absolute;inset:0;z-index:6;pointer-events:none;display:none}
 #safeOv.on{display:block}
 #safeOv .sa{position:absolute;border:1px dashed #ffffff66;border-radius:6px}
 #safeOv .sa:nth-child(1){border-color:#7dd3fc99}
 #safeOv .sa:nth-child(2){border-color:#ffd16677}
 `;
 document.head.appendChild(st);
 return d;
}
function paintSafe(){
 var d=ensureSafe();if(!d)return;
 d.classList.toggle("on",safeOn);
 var b=document.getElementById("bSafe");
 if(b)b.classList.toggle("on",safeOn);
}
function toggleSafe(){
 safeOn=!safeOn;
 try{localStorage.setItem(SAFEK,safeOn?"1":"0")}catch(e){}
 paintSafe();
 toast(safeOn?"مناطق الأمان ظاهرة (للعنوان 90% وللحركة 93%)":"مناطق الأمان اتخفت");
}
function addSafeBtn(){
 var ctl=document.getElementById("ctl");if(!ctl||document.getElementById("bSafe"))return;
 var b=document.createElement("button");b.id="bSafe";b.title="مناطق آمنة (شبكة العنوان والحركة)";
 b.textContent="▣ آمن";
 b.style.cssText="padding:0 8px;border-radius:8px;border:1px solid var(--ln);background:#0006;color:var(--mu);font:700 10.5px Cairo,Tajawal,sans-serif;cursor:pointer";
 b.onclick=toggleSafe;
 ctl.appendChild(b);
 paintSafe();
}

/* ---------- 2) فريز فريم ---------- */
function seekTo(el,tt){
 return new Promise(function(res){
  var done=function(){try{el.removeEventListener("seeked",done)}catch(e){};res()};
  try{el.addEventListener("seeked",done)}catch(e){res();return}
  try{el.currentTime=Math.max(0,Math.min((el.duration||tt)-.02,tt))}catch(e){res();return}
  setTimeout(done,1400);
 });
}
async function freezeHere(c){
 if(!c)return toast("اختار عنصر الأول");
 if(c.type!=="media")return toast("فريز فريم للفيديو والصور بس");
 var t=S.t;
 if(t<c.start||t>c.start+c.dur)return toast("حط المؤشر جوه العنصر");
 var el=c.el;
 if(!el)return toast("العنصر مفيهوش صورة");
 try{snap()}catch(e){}
 if(el.tagName==="VIDEO"){
  var lt=t-c.start,sp=c.p.speed||1,tt=(c.p.in||0)+lt*sp;
  await seekTo(el,tt);
 }
 var iw=el.videoWidth||el.naturalWidth||el.width||S.w,ih=el.videoHeight||el.naturalHeight||el.height||S.h;
 var cnv=document.createElement("canvas");cnv.width=iw;cnv.height=ih;
 try{cnv.getContext("2d").drawImage(el,0,0,iw,ih)}catch(e){return toast("مش قادر ألتقط الفريم ده")}
 var dur=2;
 var nc=null;
 try{
  nc=addClip({type:"media",track:c.track,kind:"image",el:cnv,name:"فريز فريم",start:t,dur:dur,
   p:{fit:c.p.fit||"contain"}},false);
 }catch(e){return toast("مش قادر أضيف الكليب")}
 for(var i=0;i<S.clips.length;i++){
  var o=S.clips[i];
  if(o===nc||o.track!==c.track)continue;
  if(o.start>=t-.001)o.start+=dur;
 }
 try{S.dur=Math.max(S.dur,Math.ceil(t+dur+1))}catch(e){}
 try{buildTL();insp();req()}catch(e){}
 toast("فريز فريم ٢ ثانية — واللي بعده اتزحزح");
}

/* ---------- تركيب ---------- */
(function(){
 if(typeof showCM==="function"){
  var _cm=showCM;
  showCM=function(x,y,c){
   _cm.apply(this,arguments);
   try{
    if(!c||c.type!=="media")return;
    var cmEl=null;try{cmEl=cm}catch(e){}if(!cmEl)cmEl=document.getElementById("cm");if(!cmEl)return;
    var b=document.createElement("button");
    b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/></svg><span>فريز فريم هنا</span>';
    b.onclick=function(){try{hideCM()}catch(e){};freezeHere(c)};
    cmEl.insertBefore(b,cmEl.lastElementChild?cmEl.lastElementChild.previousElementSibling:null);
   }catch(e){}
  };
 }
 function boot(){addSafeBtn();paintSafe()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,260)});
 else setTimeout(boot,260);
 setTimeout(boot,1300);
})();
window.EDIT2.freeze=freezeHere;
window.EDIT2.safe=function(v){safeOn=!!v;try{localStorage.setItem(SAFEK,safeOn?"1":"0")}catch(e){}paintSafe()};
})();
