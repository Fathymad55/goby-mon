/* xfd.js — كروس فيد متساوي القدرة بين كليبين صوت متجاورين/متداخلين على نفس المسار.
   لو كليبين بيتداخلوا زمنياً، الكليب اللي داخل بيطلع بـsin واللي خارج بينزل بـcos
   على طول فترة التداخل، فمجموع الطاقة يفضل ثابت (مفيش هبدة ولا نقلة صوت مفاجئة).
   الحساب هنا بيستخدم أوضاع الكليبات الحالية كل مرة، فلو المستخدم حرّك كليب أو غيّر
   طوله الكروس فيد بيتحدّث لوحده في المعاينة والتصدير. */
(function(){
 if(window.xfGain)return;
 const MIN=0.02;                     /* أقل تداخل يستاهل كروس فيد (ثانية) */

 function audible(c){return c&&c.type!=="fx"&&!((c.p||{}).mute)}
 function clipsOf(trackId){
  try{return (S.clips||[]).filter(c=>c.track===trackId&&audible(c)&&c.type!=="text"&&c.type!=="shape"&&c.type!=="bg"&&c.type!=="studio")}
  catch(e){return []}
 }
 /* أطول تداخل مسموح: نص أقصر كليب، وبحد أقصى نص مدة كل واحد */
 function spans(c){
  const list=clipsOf(c.track).filter(o=>o!==c);
  let inLen=0,outLen=0;
  for(const o of list){
   /* طول التداخل محسوب بنفس الطريقة من ناحية الكليبين، فالطرفين بيعملوا كروس فيد
      بنفس الطول بالظبط (وإلا واحد يخلص بدري والتاني لسه بيتلاشى → الصوت يعلى) */
   const ov=Math.min(c.start+c.dur,o.start+o.dur)-Math.max(c.start,o.start);
   if(ov<=MIN)continue;
   const L=Math.min(ov,Math.min(c.dur,o.dur)*0.99);
   if(o.start<c.start)inLen=Math.max(inLen,L);
   else if(o.start>c.start)outLen=Math.max(outLen,L);
  }
  return {inLen:inLen,outLen:outLen};
 }
 function xfNeed(c){
  if(!c)return false;
  const s=spans(c);
  return s.inLen>MIN||s.outLen>MIN;
 }
 /* ربح الكليب c في اللحظة t (زمن التايم لاين المطلق) */
 function xfGain(c,t){
  if(!c)return 1;
  const s=spans(c);
  let g=1;
  if(s.inLen>MIN){
   const u=Math.max(0,Math.min(1,(t-c.start)/s.inLen));
   g*=Math.sin(u*Math.PI/2);
  }
  if(s.outLen>MIN){
   const u=Math.max(0,Math.min(1,(c.start+c.dur-t)/s.outLen));
   g*=Math.sin(u*Math.PI/2);
  }
  return Math.max(0,Math.min(1,g));
 }
 window.xfGain=xfGain;
 window.xfNeed=xfNeed;
 window.XFD={gain:xfGain,need:xfNeed,spans:spans};
})();
