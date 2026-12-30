/* ==========================================================
   tonemap.js — تونايت HDR (تحويل المدى العالي لمدى عادي)
   بيضغط الإضاءة العالية ويرفع المتوسط شوية، والأبيض بيفضل أبيض،
   من غير ما يلمس حاجة تانية في الكليب. المنحنى بيتعمل كـ SVG filter
   (feComponentTransfer/table) وبيتركّب على نفس فلتر الرسم بتاع الكليب،
   فالتكلفة على كرت الشاشة ومفيش باس بكسل زيادة.
   الإعدادات بتتخزن جوه الكليب (c.tm = 0..100) فبتتحفظ مع المشروع والأوتوسيف.
   ========================================================== */
(function(){
 if(window.TM||typeof drawClip!=="function")return;
 const Q=10,N=17;
 /* منحنى التونايت: y=(x - a·x^2.2)/(1-a) — رفع للمتوسط وضغط للإضاءة العالية،
    ومطبّع إن y(1)=1 عشان الأبيض ما يبقاش رمادي. رتيب دايمًا. */
 function curve(s){
  const a=0.3*Math.max(0,Math.min(1,s)),out=[];
  for(let i=0;i<N;i++){const x=i/(N-1);let y=(x-a*Math.pow(x,2.2))/(1-a);out.push(y<0?0:y>1?1:y)}
  for(let i=1;i<N;i++)if(out[i]<out[i-1])out[i]=out[i-1];
  out[0]=0;out[N-1]=1;return out;
 }
 function defs(){
  if(document.getElementById("tmDefs"))return;
  let s='<svg id="tmDefs" width="0" height="0" style="position:absolute;left:-9999px;top:0" aria-hidden="true">';
  for(let q=1;q<=Q;q++){const t=curve(q/Q).map(v=>v.toFixed(4)).join(" ");
   s+='<filter id="tmq'+q+'" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feComponentTransfer><feFuncR type="table" tableValues="'+t+'"/><feFuncG type="table" tableValues="'+t+'"/><feFuncB type="table" tableValues="'+t+'"/></feComponentTransfer></filter>';}
  s+='</svg>';
  document.body.insertAdjacentHTML("beforeend",s);
 }
 const cache={};
 /* بيرجّع جزء الفلتر اللي بيتحط في ctx.filter، أو "" لو التونايت مقفول */
 function frag(c){
  const v=Math.round((+((c&&c.tm)||0))/10);
  if(v<1)return "";
  const q=v>Q?Q:v;
  if(cache[q])return cache[q];
  defs();
  cache[q]="url(#tmq"+q+") saturate("+(1-0.12*(q/Q)).toFixed(2)+")";
  return cache[q];
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof insp!=="function"||insp.__tm)return;
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
   let c=null;try{c=sel()}catch(e){}
   if(!c||c.type==="audio"||c.type==="fx")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#tonemap"))return;
   const on=(+c.tm||0)>0,val=(+c.tm||0)>0?(+c.tm):60;
   el.insertAdjacentHTML("beforeend",
    '<div id="tonemap" class="ds-card" style="margin-top:8px"><div class="ds-hd" style="margin-bottom:6px"><span class="ds-ic">◒</span><b>تونايت HDR</b><span class="ds-badge">مدى عالي ← عادي</span></div>'+
    '<div style="display:flex;align-items:center;gap:6px;font-size:12px"><input id="tmOn" type="checkbox" '+(on?"checked":"")+' style="width:auto"><span>شغّل التونايت على الكليب ده</span></div>'+
    '<div class="ds-row" style="display:flex!important;justify-content:space-between;align-items:center;font-size:11px;color:var(--mu);margin:8px 0 3px"><span>قوة التونايت</span><b id="tmV" style="color:var(--tx);font-size:12px">'+(on?val+'%':'مقفول')+'</b></div>'+
    '<input id="tmS" type="range" min="5" max="100" step="5" value="'+val+'">'+
    '<p class="ds-lab" style="line-height:1.7;margin:6px 0 0">بيضغط الإضاءة العالية ويرفع المتوسط، والأبيض بيفضل أبيض (مفيش قص). المتصفح بيعمل تونايت تلقائي لفيديو HDR وقت الرسم على الكانفس، فالكارت ده زيادة يدوية فوق كده — مفيش طريقة موثوقة نعرف بيها إن الفيديو HDR من عنصر الفيديو نفسه، عشان كده التحكم يدوي مش كشف تلقائي. الإعداد بيتحفظ مع الكليب في المشروع.</p></div>');
   let once=false;
   const set=()=>{
    const o=el.querySelector("#tmOn").checked,v=+el.querySelector("#tmS").value;
    el.querySelector("#tmV").textContent=o?v+"%":"مقفول";
    c.tm=o?v:0;
    req()};
   const onIn=()=>{if(!once){once=true;snap()}set()};
   el.querySelector("#tmOn").onchange=()=>{once=false;onIn()};
   el.querySelector("#tmS").oninput=onIn;
  });
  insp.__tm=1;window.insp=insp;
 }
 try{ui()}catch(e){console.error("tonemap ui",e)}
 window.TM={frag,curve,Q};
 try{addEventListener("load",()=>{try{MODS.register("tonemap",{label:"تونايت HDR"})}catch(e){}})}catch(e){}
})();
