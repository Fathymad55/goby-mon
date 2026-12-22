/* trackauto.js — أوتوميشن على مستوى المسار (فوليوم وبان) مش على مستوى الكليب.
   النقاط بتتحفظ على المسار نفسه (tr.av للفوليوم، tr.ap للبان) فبتتحفظ مع المشروع،
   وبتتطبق في المعاينة (تحديث كل ٦٠ms أثناء التشغيل) وفي التصدير (منحنى حقيقي على
   باص المسار في الـOfflineAudioContext) — نفس الحساب في الاتنين. */
(function(){
 if(window.TRACKAUTO)return;

 function pts(tr,key){const a=tr&&tr[key];return (a&&a.length)?a.slice().sort((x,y)=>x.t-y.t):null}
 function val(tr,key,t){
  const A=pts(tr,key);
  if(!A)return key==="ap"?0:(tr&&tr.vol!=null?tr.vol:1);
  if(t<=A[0].t)return A[0].v;
  if(t>=A[A.length-1].t)return A[A.length-1].v;
  for(let i=0;i<A.length-1;i++){
   if(t>=A[i].t&&t<=A[i+1].t){
    const d=A[i+1].t-A[i].t;
    if(d<=0)return A[i+1].v;
    const k=(t-A[i].t)/d;
    return A[i].v+(A[i+1].v-A[i].v)*k;
   }
  }
  return A[A.length-1].v;
 }
 function has(tr,key){const A=pts(tr,key);return !!(A&&A.length>1)}
 /* منحنى جاهز لـsetValueCurveAtTime بين زمنين مطلقين */
 function curve(tr,key,from,to,n){
  if(!has(tr,key))return null;
  n=Math.max(8,n||256);
  const out=new Float32Array(n),base=(key==="av"&&tr.vol!=null)?tr.vol:1;
  for(let i=0;i<n;i++){
   const t=from+(to-from)*i/(n-1);
   const v=val(tr,key,t);
   out[i]=key==="ap"?Math.max(-1,Math.min(1,v)):Math.max(0,Math.min(2,base*v));
  }
  return out;
 }
 function add(tr,key,t,v){
  tr[key]=tr[key]||[];
  const q={t:Math.max(0,+t||0),v:key==="ap"?Math.max(-1,Math.min(1,v)):Math.max(0,Math.min(2,v))};
  tr[key].push(q);tr[key].sort((a,b)=>a.t-b.t);
  try{S.dirty=true}catch(e){}
  return q;
 }
 function clear(tr,key){delete tr[key];try{S.dirty=true}catch(e){}}

 /* المعاينة: تحديث باص المسار أثناء التشغيل (بدون تعارض مع منحنيات مجدولة) */
 let iv=0;
 function tick(){
  try{
   if(typeof S==="undefined"||!S||!S.playing)return;
   for(const tr of (S.tracks||[])){
    if(!has(tr,"av")&&!has(tr,"ap"))continue;
    const o=(typeof audTrack==="function")?audTrack(tr.id):null;if(!o)continue;
    if(has(tr,"av")){const base=(tr.vol==null?1:tr.vol);o.g.gain.value=Math.max(0,Math.min(2,base*val(tr,"av",S.t)))}
    if(has(tr,"ap")&&o.p)o.p.pan.value=Math.max(-1,Math.min(1,val(tr,"ap",S.t)));
   }
  }catch(e){}
 }
 function boot(){if(!iv)iv=setInterval(tick,60)}

 /* محرر صغير: كانفس بنقاط، دوس يضيف، اسحب يحرّك، Alt+دوس يشيل */
 function editor(tr,key){
  const old=document.getElementById("taEd");if(old)old.remove();
  key=key||"av";
  const box=document.createElement("div");box.id="taEd";
  box.style.cssText="position:fixed;inset-inline-start:12px;bottom:150px;z-index:70;width:min(360px,92vw);background:var(--p1,#16181d);border:1px solid var(--ln,#2a3140);border-radius:12px;padding:10px;direction:rtl;color:var(--tx,#e8eefc);font:600 12px CairoSB,sans-serif;box-shadow:0 12px 40px #000a";
  box.innerHTML='<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><b style="flex:1">أوتوميشن — '+(tr.n||"مسار")+'</b>'
   +'<button data-k="av" class="ds-btn'+(key==="av"?" pri":" gh")+'" style="padding:3px 8px">فوليوم</button>'
   +'<button data-k="ap" class="ds-btn'+(key==="ap"?" pri":" gh")+'" style="padding:3px 8px">بان</button>'
   +'<button data-x="1" class="ds-btn gh" style="padding:3px 8px">✕</button></div>'
   +'<canvas width="330" height="90" style="width:100%;height:90px;background:#0c1224;border:1px solid #ffffff1f;border-radius:8px;touch-action:none;direction:ltr"></canvas>'
   +'<div class="ds-note" style="margin-top:6px">دوس تضيف نقطة · اسحب تحرّكها · Alt+دوس تشيلها. بتتطبق على المسار كله في المعاينة والتصدير.</div>'
   +'<div class="row" style="margin-top:6px"><button data-x="clear" class="ds-btn gh" style="flex:1;padding:5px">امسح الأوتوميشن</button><span id="taInfo" class="ds-note" style="flex:1;margin:0"></span></div>';
  document.body.appendChild(box);
  const cv=box.querySelector("canvas"),g=cv.getContext("2d"),W=cv.width,H=cv.height;
  const dur=Math.max(.1,(typeof S!=="undefined"&&S.dur)||10);
  const info=box.querySelector("#taInfo");
  const py=v=>key==="ap"?(H/2-v*(H/2-6)):H-6-(v/Math.max(.001,(tr.vol||1)*2))*(H-12);
  const vy=y=>key==="ap"?((H/2-y)/(H/2-6)):((H-6-y)/(H-12))*Math.max(.001,(tr.vol||1)*2);
  const px=t=>t/dur*W, tx=x=>Math.max(0,Math.min(dur,x/W*dur));
  function draw(){
   g.clearRect(0,0,W,H);
   g.strokeStyle="#ffffff18";g.beginPath();g.moveTo(0,key==="ap"?H/2:H-6);g.lineTo(W,key==="ap"?H/2:H-6);g.stroke();
   const A=(tr[key]||[]);
   g.strokeStyle="#6c8cff";g.lineWidth=2;g.beginPath();
   if(A.length){g.moveTo(px(A[0].t),py(A[0].v));for(const p of A)g.lineTo(px(p.t),py(p.v))}
   else{g.moveTo(0,py(key==="ap"?0:(tr.vol||1)));g.lineTo(W,py(key==="ap"?0:(tr.vol||1)))}
   g.stroke();
   for(const p of A){g.fillStyle="#ffd166";g.beginPath();g.arc(px(p.t),py(p.v),4,0,7);g.fill()}
   info.textContent=A.length?("النقاط: "+A.length):"مفيش نقاط — لسه على الفيدر الثابت";
  }
  let drag=null;
  const pos=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*(W/r.width),y:(e.clientY-r.top)*(H/r.height)}};
  const hit=(x,y)=>{for(const p of (tr[key]||[])){if(Math.hypot(px(p.t)-x,py(p.v)-y)<10)return p}return null};
  cv.addEventListener("pointerdown",e=>{
   const q=pos(e),h=hit(q.x,q.y);
   if(e.altKey||e.button===2){if(h){tr[key]=tr[key].filter(x=>x!==h);try{S.dirty=true}catch(_){};draw()}return}
   if(h)drag=h;else drag=add(tr,key,tx(q.x),vy(q.y));
   try{cv.setPointerCapture(e.pointerId)}catch(_){};draw();
  });
  cv.addEventListener("pointermove",e=>{
   if(!drag)return;const q=pos(e);
   drag.t=tx(q.x);drag.v=vy(q.y);(tr[key]||[]).sort((a,b)=>a.t-b.t);draw();
  });
  cv.addEventListener("pointerup",()=>{if(drag){drag=null;try{S.dirty=true}catch(_){};try{req()}catch(_){}}});
  cv.addEventListener("contextmenu",e=>e.preventDefault());
  box.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>editor(tr,b.dataset.k));
  box.querySelector('[data-x="1"]').onclick=()=>box.remove();
  box.querySelector('[data-x="clear"]').onclick=()=>{clear(tr,key);draw()};
  draw();
  return box;
 }

 window.TRACKAUTO={val,curve,has,add,clear,editor,boot};
 boot();
})();
