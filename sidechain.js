/* sidechain.js — دكّ حي (sidechain) غير تدميري: الكليب بيتوطّى وقت ما فيه صوت تاني
   بيتكلم على مسار تاني. الفرق عن الدكّ القديم في edit7 إن ده مش بيتحسب مرة واحدة
   ويتخزّن في البافر: الإعداد بيتحفظ على الكليب (c.p.sc) والمنحنى بيتحسب من أوضاع
   الكليبات الحالية كل مرة، فلو المستخدم حرّك كليب الكلام الدكّ بيتحرك معاه، وبيعيش
   بعد فتح المشروع. بيشتغل في المعاينة والتصدير بنفس الحساب. */
(function(){
 if(window.scGain)return;

 function cfg(c){
  const s=c&&c.p&&c.p.sc;
  if(!s)return null;
  return {amount:Math.max(0,Math.min(.95,+s.amount||.6)),
          atk:Math.max(.005,Math.min(1,+s.atk||.02)),
          rel:Math.max(.05,Math.min(3,+s.rel||.25)),
          src:s.src==null?"":String(s.src)};
 }
 /* فترات الكلام: كليبات على مسارات تانية (أو مسار محدد) */
 function windows(c,o){
  const out=[];
  try{
   for(const x of (S.clips||[])){
    if(x===c)continue;
    if(x.track===c.track)continue;
    if(o.src&&String(x.track)!==o.src)continue;
    if((x.p||{}).mute)continue;
    if(x.type!=="audio"&&x.type!=="media"&&x.type!=="studio")continue;
    const s=x.start,e=x.start+x.dur;
    if(e<=c.start||s>=c.start+c.dur)continue;
    out.push([s,e]);
   }
  }catch(e){}
  return out;
 }
 function scNeed(c){return !!cfg(c)&&windows(c,cfg(c)).length>0}
 /* ربح الكليب c في اللحظة t (زمن مطلق) */
 function scGain(c,t){
  const o=cfg(c);
  if(!o)return 1;
  let g=1;
  for(const w of windows(c,o)){
   const [s,e]=w;
   let k=0;
   if(t>=s-o.atk&&t<=e+o.rel){
    const up=t<s?Math.max(0,Math.min(1,(t-(s-o.atk))/o.atk)):1;
    const down=t>e?Math.max(0,Math.min(1,1-(t-e)/o.rel)):1;
    k=Math.min(up,down);
   }
   if(k>0)g=Math.min(g,1-o.amount*k);
  }
  return Math.max(0,Math.min(1,g));
 }
 function set(c,opt){
  if(!c)return {err:"مفيش عنصر"};
  c.p=c.p||{};
  c.p.sc=Object.assign({amount:.6,atk:.02,rel:.25},c.p.sc||{},opt||{});
  try{S.dirty=true}catch(e){}
  return {ok:true,sc:c.p.sc};
 }
 function clear(c){if(c&&c.p)delete c.p.sc;try{S.dirty=true}catch(e){}return {ok:true}}
 window.scGain=scGain;window.scNeed=scNeed;
 window.SIDECHAIN={gain:scGain,need:scNeed,set,clear,cfg};
})();
