/* ================= ANIM: unified animation-library layer (Goby mon) =================
   كل المكتبات هنا بتتدرج بالوقت بتاعنا (seek) مش بساعة النظام، عشان التصدير يبقى فريم فريم.
   GSAP_ON = false بيشيل GSAP من الحساب في خطوة واحدة (ترخيصه مش open-source). */
var GSAP_ON=true;
const ANIM=(()=>{
 const L={anime:window.anime||null,tween:window.TWEEN||null,kute:window.KUTE||null,lottie:window.lottie||null,gsap:(GSAP_ON&&window.gsap)||null};
 const has=()=>Object.entries(L).filter(([k,v])=>v).map(([k])=>k);
 function animeTimeline(steps){
  if(!L.anime)return null;
  const target={},tl=L.anime.createTimeline({autoplay:false});let at=0;
  for(const s of steps){
   const d=(s.dur||1)*1000,del=(s.delay||0)*1000;
   tl.add(target,Object.assign({},s.to,{duration:d,ease:s.ease||"easeOutQuad"}),at+del);
   at+=del+d;
  }
  return {at(t){tl.seek(t*1000);return Object.assign({},target)},lib:"anime",total:at/1000};
 }
 function tweenTo(from,to,dur){
  if(!L.tween)return null;
  const T=L.tween,obj=Object.assign({},from);
  const tw=new T.Tween(obj).to(to,dur*1000);try{tw.start(0)}catch(e){}
  return {at(t){tw.update(t*1000);return Object.assign({},obj)},lib:"tween"};
 }
 function lottieAt(container,data,fps){
  if(!L.lottie)return null;
  const an=L.lottie.loadAnimation({container,renderer:"canvas",loop:false,autoplay:false,animationData:data});
  return {at(t){an.goToAndStop(Math.round(t*(fps||30)),true)},lib:"lottie",an};
 }
 return {L,has,animeTimeline,tweenTo,lottieAt,gsapOn:()=>!!L.gsap};
})();
window.ANIM=ANIM;
