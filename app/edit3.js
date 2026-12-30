/* edit3.js — تحرير دقيق على التايم لاين: سليب (Alt+سحب) وسلايد (Shift+سحب). كود أصلي بتاعنا.
   1) سليب: بتحرك محتوى الكليب جوه مصدره من غير ما تلمس مكانه أو مدته (Alt + سحب أفقي).
   2) سلايد: بتحرك الكليب وتزحزح جيرانه: اللي قبله بيتمدد/يتقلص واللي بعده بيتزحزح معاه (Shift + سحب أفقي). */
(function(){
 const EDIT3={};
 function srcDur(c){
  try{ if(c.type==="audio"&&c.buf&&isFinite(c.buf.duration))return c.buf.duration;
   if(c.el&&isFinite(c.el.duration)&&c.el.duration>0)return c.el.duration; }catch(e){}
  return 0;
 }
 /* سليب: dSec موجب = المصدر يتقدم للأمام جوه الكليب */
 EDIT3.slip=function(c,dSec){
  if(!c||!c.p)return {ok:false,msg:"مفيش كليب"};
  const sd=srcDur(c); if(!sd)return {ok:false,msg:"الكليب ده مفيهوش مصدر يقبل السحب (صورة أو نص)"};
  const sp=c.p.speed||1,in0=c.p.in||0,need=c.dur*sp,maxIn=Math.max(0,sd-need);
  const ni=Math.min(maxIn,Math.max(0,in0+dSec));
  c.p.in=ni;
  return {ok:true,from:in0,to:ni,max:maxIn,msg:"سليب: من "+ni.toFixed(2)+"ث"+(maxIn>0?" / أقصى "+maxIn.toFixed(2)+"ث":"")};
 };
 /* سلايد: dSec موجب = لليمين */
 EDIT3.slide=function(c,dSec){
  if(!c||!S||!S.clips)return {ok:false,msg:"مفيش كليب"};
  const same=S.clips.filter(o=>o!==c&&o.track===c.track).sort((a,b)=>a.start-b.start);
  const end=c.start+c.dur;
  let prev=null,next=null;
  for(const o of same)if(o.start+o.dur<=c.start+1e-3&&(!prev||o.start+o.dur>prev.start+prev.dur))prev=o;
  for(const o of same)if(o.start>=end-1e-3&&(!next||o.start<next.start))next=o;
  const lo=Math.max(prev?-(prev.dur-0.1):-c.start,-c.start);
  const hi=next?Math.max(0,40):Infinity;
  let d=Math.min(hi,Math.max(lo,dSec));
  if(!isFinite(d))d=0;
  if(Math.abs(d)<1e-6)return {ok:false,msg:"مفيش مساحة للتحريك"};
  c.start+=d; if(prev)prev.dur+=d; if(next)next.start+=d;
  return {ok:true,delta:d,prev:prev?prev.id:null,next:next?next.id:null,msg:"سلايد: "+c.start.toFixed(2)+"ث"};
 };
 /* واجهة السحب */
 function tipEl(){
  let t=document.getElementById("ed3Tip");
  if(!t){t=document.createElement("div");t.id="ed3Tip";
   t.style.cssText="position:fixed;z-index:80;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap";
   document.body.appendChild(t)}
  return t;
 }
 function startDrag(e){
  if(e.button>0||!(e.altKey||e.shiftKey))return;
  const el=e.target.closest?e.target.closest(".clip"):null; if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
  const tr=S.tracks.find(t=>t.id===c.track); if(tr&&tr.lock)return;
  if(c.type!=="media"&&c.type!=="audio")return;
  const mode=e.altKey?"slip":"slide";
  if(mode==="slip"&&!srcDur(c)){toast("سليب بيشتغل على الفيديو والصوت بس");return}
  e.preventDefault(); e.stopPropagation();
  const tip=tipEl(),x0=e.clientX; let last=0,acc=null;
  tip.style.display="block"; tip.style.left=Math.min(innerWidth-140,Math.max(6,e.clientX-40))+"px"; tip.style.top=Math.max(6,e.clientY-46)+"px";
  const mv=ev=>{
   const d=(ev.clientX-x0)/(S.zoom||1);
   const r=mode==="slip"?EDIT3.slip(c,-(d-last)):EDIT3.slide(c,d-last);
   last=d; if(r.ok){acc=r;try{req()}catch(_){}}
   tip.textContent=(r.msg||"")+(mode==="slide"&&!r.ok?"":""); tip.style.left=Math.min(innerWidth-140,Math.max(6,ev.clientX-40))+"px"; tip.style.top=Math.max(6,ev.clientY-46)+"px";
  };
  const up=()=>{
   document.removeEventListener("pointermove",mv,true); document.removeEventListener("pointerup",up,true);
   tip.style.display="none";
   try{buildTL()}catch(_){} try{insp()}catch(_){} try{req()}catch(_){}
   if(acc&&acc.ok)toast(mode==="slip"?"سليب: محتوى الكليب اتزحزح جوه مصدره":"سلايد: الكليب وجيرانه اتحركوا");
  };
  document.addEventListener("pointermove",mv,true); document.addEventListener("pointerup",up,true);
 }
 document.addEventListener("pointerdown",startDrag,true);
 window.EDIT3=EDIT3;
})();
