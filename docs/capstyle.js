// @ts-check
/* capstyle.js — ستايل الكابشن بقى بتاع المشروع، مش بتاع القالب
   ==================================================================
   القالب بيدّي ستايل بداية (من tpl-spec)، وبعد كده المشروع بيملك ستايله:
   الحجم، اللون، الموضع، الشيت وشفافيته، الكاريوكي ولونه، الميل، وطريقة العرض.

   القاعدة اللي بتحمي المشاريع القديمة:
     ١) فيه capStyle على المشروع؟ هو الستايل.
     ٢) مفيش؟ الستايل هو اللي على الشاشة فعلًا: أول سطر كابشن في المشروع.
     ٣) ولا فيه كابشن؟ مشروع قالب: ستايل السلسلة اللي اتفتح منها.
     ٤) ولا ده؟ الشكل الكلاسيكي اللي البرنامج بيستخدمه من غير قالب.
   يعني أي مشروع قديم بيتقري بنفس شكله بالظبط، ومفيش حاجة بتتغير لوحدها.

   الحقول هنا هي نفسها اللي الكليب بيرسم بيها (p)، عشان اللي في اللوحة هو اللي
   بيتحفظ في المشروع وهو اللي بيتشاف على الكانفس.
   ================================================================== */
import { peekState } from './store.js';

(function(){
 if(window.CAPSTYLE)return;

 /* الشكل الافتراضي = كابشن البرنامج الكلاسيكي: أبيض 64px على كبسولة سودا شفافة */
 const DEF={size:64,col:"#ffffff",sheet:"#000000",sheetA:.72,y:.8,karaoke:false,kcol:"#ffd166",rot:0,mode:"line"};

 const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
 const pad2=v=>clamp(Math.round(v),0,255).toString(16).padStart(2,"0");

 /* أي لون بنستخدمه في الكابشن -> {col:"#rrggbb",a:0..1}.
    الشفافية بتتقرا من #rrggbbaa أو #rgba، لأن الستايلات القديمة بتحفظ الشيت
    بصيغة "#000b". */
 function parse(c){
  const s=String(c||"").trim();
  let m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
  if(m)return {col:"#"+m[1].toLowerCase(),a:m[2]?parseInt(m[2],16)/255:1};
  m=/^#([0-9a-f]{3})([0-9a-f])?$/i.exec(s);
  if(m){const h=m[1];return {col:"#"+(h[0]+h[0]+h[1]+h[1]+h[2]+h[2]).toLowerCase(),a:m[2]?parseInt(m[2]+m[2],16)/255:1}}
  m=/^rgba?\(([^)]+)\)/i.exec(s);
  if(m){
   const p=m[1].split(",").map(x=>parseFloat(x));
   if(p.length>=3)return {col:"#"+pad2(p[0])+pad2(p[1])+pad2(p[2]),a:p.length>3?clamp(p[3],0,1):1};
  }
  return null;
 }

 /* الستايل -> قيمة الشيت اللي الكليب بيرسم بيها (فاضي = مفيش شيت) */
 function css(st){
  if(!st||!st.sheet)return "";
  const c=parse(st.sheet);
  if(!c)return String(st.sheet);
  const a=st.sheetA==null?1:clamp(st.sheetA,0,1);
  return a>=.995?c.col:c.col+pad2(a*255);
 }

 function norm(o){
  const s=Object.assign({},DEF,o||{});
  const sc=parse(s.sheet);
  const a=(o&&o.sheetA!=null)?clamp(+o.sheetA,0,1):(sc?sc.a:0);
  const pc=parse(s.col),kc=parse(s.kcol);
  return {
   size:clamp(Math.round(+s.size||DEF.size),12,260),
   col:pc?pc.col:String(s.col||DEF.col),
   sheet:sc?sc.col:"",
   sheetA:sc?a:0,
   y:clamp(s.y==null?DEF.y:+s.y,0,1),
   karaoke:!!s.karaoke,
   kcol:kc?kc.col:String(s.kcol||DEF.kcol),
   rot:clamp(+s.rot||0,-15,15),
   mode:s.mode==="word"?"word":"line"
  };
 }

 /* من حقول كليب كابشن (p) لستايل المشروع */
 function fromP(p){
  p=p||{};
  const pc=parse(p.pill);
  return norm({size:p.size,col:p.col,sheet:pc?pc.col:"",sheetA:pc?pc.a:0,y:p.y,
   karaoke:!!p.karaoke,kcol:p.kcol,rot:p.rot,mode:p.cm});
 }

 /* من ستايل المشروع لحقول الكليب (p) */
 function toP(st){
  const s=norm(st);
  const p={size:s.size,col:s.col,y:+s.y.toFixed(4),cm:s.mode};
  const sh=css(s);if(sh)p.pill=sh;
  if(s.karaoke){p.karaoke=1;p.kcol=s.kcol}
  if(s.rot)p.rot=s.rot;
  return p;
 }

 /* ستايل بداية سلسلة قالب. المقاس بيتحسب بنفس طريقة tpl-spec (نسبة من أصغر ضلع)
    عشان مشروع القالب يطلع بنفس أرقامه بالظبط. */
 function fromSeries(seriesId,ratio){
  const T=window.TPLSPEC;
  const S=T&&T.series?T.series(seriesId):null;
  if(!S||!S.caption)return norm({});
  const C=S.caption;
  let size=Math.round((+C.size||.046)*1080);
  try{const L=T.layoutFor(ratio||"9x16",seriesId);if(L&&L.capSize)size=L.capSize}catch(e){}
  return norm({size:size,col:C.col,sheet:C.sheet,y:C.y,karaoke:!!C.karaoke,kcol:C.highlight,rot:C.tilt,mode:C.mode});
 }

 function st(){try{return peekState()||null}catch(e){return null}}
 function capClips(S){return ((S&&S.clips)||[]).filter(c=>c&&c.type==="text"&&c.cap)}

 /* الستايل الفعلي للمشروع (بالترتيب اللي فوق) */
 /* الستايل الغالب على أسطر الكابشن: أول سطر مش دايمًا هو الشكل العام — مشروع
    فيه عنوان ١٩٠px وسطور ٦٤px كان اللوحة بتفتح على مقاس العنوان. بناخد الأكثر
    تكرارًا، ولو التعادل بناخد الأحدث. */
 function commonStyle(S){
  const seen=new Map();
  capClips(S).forEach((c,i)=>{
   if(!c.p)return;
   const st=fromP(c.p);
   const k=[st.size,st.col,st.sheet,Math.round(st.sheetA*100),Math.round(st.y*100),st.mode,st.karaoke?1:0].join("|");
   const e=seen.get(k);
   if(e){e.n++;e.last=i}else seen.set(k,{n:1,last:i,st:st});
  });
  let best=null;
  seen.forEach(e=>{if(!best||e.n>best.n||(e.n===best.n&&e.last>best.last))best=e});
  return best?best.st:null;
 }
 function of(){
  const S=st();if(!S)return norm({});
  if(S.capStyle)return norm(S.capStyle);
  const c=commonStyle(S);
  if(c)return c;
  if(S.tplFrom&&S.tplFrom.series)return fromSeries(S.tplFrom.series,S.tplFrom.ratio);
  return norm({});
 }

 /* حقول كليب كابشن جديد، بس لو المشروع ليه ستايل صريح. غير كده null
    عشان المسارات القديمة تفضل شغالة بنفس أرقامها. */
 function projectP(extra){
  const S=st();if(!S||!S.capStyle)return null;
  return Object.assign({font:"Cairo Black",anim:"fadeUp",animD:.2},toP(S.capStyle),extra||{});
 }

 /* بيمسح من الكليب كل حاجة الستايل مسؤول عنها وبعدين يحطها، فاللي مش من
    الستايل (أنيميشن، ستروك، إكس، إلخ) بيفضل زي ما هو. */
 function applyToClips(style){
  const S=st();if(!S)return 0;
  const P=toP(style||of());
  let n=0;
  capClips(S).forEach(c=>{
   const np=Object.assign({},c.p||{});
   np.size=P.size;np.col=P.col;np.y=P.y;np.cm=P.cm;
   if(P.pill)np.pill=P.pill;else delete np.pill;
   if(P.karaoke){np.karaoke=1;np.kcol=P.kcol}else{delete np.karaoke;delete np.kcol}
   if(P.rot)np.rot=P.rot;else delete np.rot;
   c.p=np;n++;
  });
  return n;
 }

 /* تعديل ستايل المشروع. apply=false لما الكليب نفسه هو اللي بيتظبط. */
 function set(patch,opt){
  const S=st();if(!S)return norm({});
  const next=norm(Object.assign({},of(),patch||{}));
  S.capStyle=next;
  try{S.dirty=true}catch(e){}
  if(!opt||opt.apply!==false)applyToClips(next);
  return next;
 }

 /* رجّع ستايل القالب (أو الافتراضي لو المشروع مش من قالب) */
 function clear(){
  const S=st();if(!S)return norm({});
  const seed=(S.tplFrom&&S.tplFrom.series)?fromSeries(S.tplFrom.series,S.tplFrom.ratio):norm({});
  S.capStyle=seed;
  try{S.dirty=true}catch(e){}
  applyToClips(seed);
  return seed;
 }

 window.CAPSTYLE={DEF:DEF,of:of,set:set,clear:clear,toP:toP,fromP:fromP,fromSeries:fromSeries,
  applyToClips:applyToClips,projectP:projectP,norm:norm,css:css,parse:parse};
})();

/* ES module: export for importers, window global unchanged. */
export const CAPSTYLE = window.CAPSTYLE;
