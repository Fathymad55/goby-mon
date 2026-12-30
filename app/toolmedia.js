/* Goby mon — toolmedia.js
   طبقة الوسائط المشتركة لكل أداة بتاخد صورة أو فيديو: نفس المفاتيح، نفس الحساب، نفس الواجهة.
   أداة جديدة تاخد صورة أو فيديو بتحصل على الطبقة دي بمجرد إنها تقرا الإعدادات من p وتنده
   TMEDIA.draw / TMEDIA.time، وتحط TMEDIA.ui في البانل.

   المفاتيح في إعدادات الأداة (params):
     mLoop  1 = يلف على طول المدة (افتراضي) · 0 = مرة واحدة
     mRep   عدد اللفات (0 = على قد المدة)
     mFit   "auto" (افتراضي) | "contain" | "cover"
     mScale حجم إضافي (1 = زي ما هو)
     mZoom  تكبير القص (1 = بدون، أكبر = تقرّب على جزء)
     mPanX/mPanY إزاحة داخل الإطار (-1..1)
*/
(function(){
 if(window.TMEDIA)return;
 const n=(v,d)=>{v=+v;return isFinite(v)?v:d};
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 let last=null; /* آخر مستطيل رسمته الطبقة: أساس السحب واللمس */

 function cfg(p){
  p=p||{};
  return {loop:p.mLoop==null?1:(+p.mLoop?1:0),
   rep:Math.max(0,Math.round(n(p.mRep,0))),
   fit:(p.mFit==="contain"||p.mFit==="cover")?p.mFit:"auto",
   scale:cl(n(p.mScale,1),.1,4),
   zoom:cl(n(p.mZoom,1),.2,8),edge:cl(n(p.mEdge,0),0,1),
   panX:cl(n(p.mPanX,0),-1,1),panY:cl(n(p.mPanY,0),-1,1)};
 }
 /* وقت الوسائط عند زمن المشهد: يلف لآخر المدة أو لعدد لفات، وبعدها يقف على الآخر */
 function time(p,t,dur){
  const c=cfg(p),x=Math.max(0,+t||0);
  if(!c.loop||!(dur>0))return Math.max(0,Math.min(x,Math.max(0,(dur||1)-.001)));
  if(c.rep>0){const max=dur*c.rep;return x>=max?dur-.001:x%dur}
  return x%dur;
 }
 /* مقياس الاحتواء: أكبر مقياس يخلي الميديا كلها جوه الإطار من غير قص ولا تشويه */
 function autoScale(sw,sh,bw,bh,cover){
  if(!(sw>0&&sh>0&&bw>0&&bh>0))return 1;
  return cover?Math.max(bw/sw,bh/sh):Math.min(bw/sw,bh/sh);
 }
 /* التلقائي: يملأ لو النسبة قريبة (أقل من ١٥٪ فرق)، ويحتوي من غير قص لو مختلفة كتير */
 function fitMode(c,sw,sh,bw,bh){
  if(c.fit!=="auto")return c.fit;
  if(!(sw>0&&sh>0&&bw>0&&bh>0))return "cover";
  const a=Math.abs((sw/sh)/(bw/bh)-1);
  return a<=.15?"cover":"contain";
 }
 function metrics(src,bw,bh,p){
  const c=cfg(p);
  const sw=src&&(src.videoWidth||src.naturalWidth||src.width),sh=src&&(src.videoHeight||src.naturalHeight||src.height);
  if(!sw||!sh)return null;
  const mode=fitMode(c,sw,sh,bw,bh);
  const base=autoScale(sw,sh,bw,bh,mode==="cover");
  const s=base*c.scale*c.zoom;
  return {sw,sh,mode,base,s,dw:sw*s,dh:sh*s,c};
 }
 /* رسم داخل مستطيل: قص + ملاءمة + حجم + تكبير + إزاحة. المعاينة والتصدير نفس الدالة. */
 function draw(g,src,x,y,w,h,p,rad){
  if(!src)return null;
  const m=metrics(src,w,h,p);
  if(!m)return null;
  const cx=x+w/2+m.c.panX*w, cy=y+h/2+m.c.panY*h;
  g.save();
  if(rad&&g.beginPath&&g.roundRect){g.beginPath();g.roundRect(x,y,w,h,rad);g.clip()}
  else{g.beginPath();g.rect(x,y,w,h);g.clip()}
  try{g.drawImage(src,cx-m.dw/2,cy-m.dh/2,m.dw,m.dh)}catch(e){g.restore();return null}
  /* عمق الأطراف للداخل: ظل داخلي بيمشي مع حدود الإطار (نفس زوايا الورقة) */
  if(m.c.edge>0){
   const k=m.c.edge,bl=Math.max(2,Math.min(w,h)*.16*k);
   g.beginPath();g.rect(x-w,y-h,w*3,h*3);
   if(rad&&g.roundRect)g.roundRect(x,y,w,h,rad);else g.rect(x,y,w,h);
   g.shadowColor="rgba(0,0,0,"+(.35+.55*k).toFixed(3)+")";g.shadowBlur=bl;g.shadowOffsetX=0;g.shadowOffsetY=0;
   g.fillStyle="#000";g.fill("evenodd");
   g.shadowColor="transparent";g.shadowBlur=0;
  }
  g.restore();
  const r={x:cx-m.dw/2,y:cy-m.dh/2,w:m.dw,h:m.dh,box:{x,y,w,h},mode:m.mode,scale:m.s,base:m.base,src};
  last=r;
  return r;
 }
 function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
 /* واجهة واحدة لكل أداة: لف/تكرار + ملاءمة + حجم + تكبير + إزاحة + رجوع للتلقائي */
 function ui(host,ctx,opts){
  opts=opts||{};
  const p=ctx.get(),c=cfg(p);
  const pk=opts.panKeys||["mPanX","mPanY"];
  const card=document.createElement("div");
  card.className="ds-card";card.style.margin="10px 0 0";card.setAttribute("data-tm","1");
  card.innerHTML=`<div class="ds-hd"><span class="ds-ic">▣</span><b>${esc(opts.title||"الصورة أو الفيديو")}</b></div>
   <label class="ds-lab" style="margin-top:0">التكرار</label>
   <div class="ds-seg" data-seg="loop">
    <button type="button" data-v="1" class="${c.loop?"on":""}">يلف على طول المدة</button>
    <button type="button" data-v="0" class="${c.loop?"":"on"}">مرة واحدة بس</button>
   </div>
   <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
    <label class="ds-lab" style="margin:0;flex:1">عدد اللفات (0 = على قد المدة)<input class="ds-in" type="number" min="0" max="20" step="1" data-num="mRep" value="${c.rep}"></label>
   </div>
   <label class="ds-lab" style="margin-top:8px">الملاءمة</label>
   <div class="ds-seg" data-seg="fit">
    <button type="button" data-v="auto" class="${c.fit==="auto"?"on":""}">تلقائي</button>
    <button type="button" data-v="contain" class="${c.fit==="contain"?"on":""}">جوه الإطار (بدون قص)</button>
    <button type="button" data-v="cover" class="${c.fit==="cover"?"on":""}">يملا الإطار</button>
   </div>
   <p class="ds-note" data-fitnote style="margin:4px 0 0"></p>
   <label class="ds-lab" style="margin-top:6px">الحجم <span data-v="mScale">${c.scale.toFixed(2)}</span></label>
   <input type="range" data-rng="mScale" min="0.2" max="3" step="0.02" value="${c.scale}">
   <label class="ds-lab" style="margin-top:6px">تكبير القص (زووم) <span data-v="mZoom">${c.zoom.toFixed(2)}</span></label>
   <input type="range" data-rng="mZoom" min="1" max="4" step="0.02" value="${c.zoom}">
   <label class="ds-lab" style="margin-top:6px">عمق تأثير الأطراف للداخل <span data-v="mEdge">${c.edge.toFixed(2)}</span></label>
   <input type="range" data-rng="mEdge" min="0" max="1" step="0.02" value="${c.edge}">
   <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
    <label class="ds-lab" style="margin:0;flex:1">إزاحة أفقية<input class="ds-in" type="range" min="-1" max="1" step="0.02" data-rng="${pk[0]}" value="${cl(n(p[pk[0]],0),-1,1)}"></label>
    <label class="ds-lab" style="margin:0;flex:1">إزاحة رأسية<input class="ds-in" type="range" min="-1" max="1" step="0.02" data-rng="${pk[1]}" value="${cl(n(p[pk[1]],0),-1,1)}"></label>
   </div>
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" data-reset style="flex:1">رجّع التلقائي</button></div>`;
  host.appendChild(card);
  const set=(patch,rebuild)=>{Object.assign(p,patch);ctx.set(patch,rebuild)};
  card.querySelectorAll("[data-seg]").forEach(seg=>{
   seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
    seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
    const k=seg.dataset.seg==="loop"?"mLoop":"mFit";
    set(k==="mLoop"?{mLoop:+b.dataset.v}:{mFit:b.dataset.v},true)};
  });
  card.querySelectorAll("[data-rng]").forEach(r=>{
   r.oninput=()=>{const k=r.dataset.rng;const v=+r.value;
    const lab=card.querySelector(`[data-v="${k}"]`);if(lab)lab.textContent=v.toFixed(2);
    set({[k]:v})};
  });
  const rep=card.querySelector('[data-num="mRep"]');
  if(rep)rep.onchange=()=>set({mRep:Math.max(0,Math.min(20,Math.round(+rep.value||0)))},true);
  const pc=(opts.panCenter==null?0:opts.panCenter);
  card.querySelector("[data-reset]").onclick=()=>set({mFit:"auto",mScale:1,mZoom:1,mEdge:opts.edgeDef||0,[pk[0]]:pc,[pk[1]]:pc},true);
  const note=card.querySelector("[data-fitnote]");
  const paintNote=()=>{
   if(!note)return;
   let src=null;try{src=opts.media&&opts.media()}catch(e){src=null}
   const box=opts.box&&opts.box();const m=src&&box?metrics(src,box.w,box.h,p):null;
   if(!m){note.textContent="التلقائي: بيملا الإطار لو النسبة قريبة، ويحتوي من غير قص لو مختلفة كتير.";return}
   note.textContent="التلقائي دلوقتي: "+(m.mode==="cover"?"يملا الإطار":"جوه الإطار من غير قص")+
    " · نسبة الميديا "+m.sw+"×"+m.sh+" داخل "+Math.round(box.w)+"×"+Math.round(box.h);
  };
  const sync=()=>{
   const q=ctx.get();
   card.querySelectorAll("[data-rng]").forEach(r=>{
    const k=r.dataset.rng,v=+q[k];
    if(isFinite(v)&&document.activeElement!==r)r.value=v;
    const lab=card.querySelector(`[data-v="${k}"]`);if(lab&&isFinite(v))lab.textContent=v.toFixed(2);
   });
   const rn=card.querySelector('[data-num="mRep"]');if(rn&&document.activeElement!==rn)rn.value=cfg(q).rep;
   const segs=card.querySelectorAll("[data-seg]");
   segs.forEach(seg=>{const k=seg.dataset.seg==="loop"?"mLoop":"mFit",cur=String(cfg(q)[k]);
    seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===cur))});
   paintNote();
  };
  card.__sync=sync;
  paintNote();
  return {paint:paintNote,sync};
 }
 /* تحكم مباشر في المعاينة: سحب بإصبع واحد يحرّك، إصبعين يقرّبوا/يبعدوا،
   لمسة من غير سحب تفتح اختيار الصورة أو الفيديو، وإفلات ملف على المعاينة يقبله. */
 function wire(el,ctx,opts){
  if(!el)return null;
  el.style.touchAction="none";
  el.__tmCtx=ctx;el.__tmOpts=Object.assign(el.__tmOpts||{},opts||{});
  const O=()=>el.__tmOpts||{},C=()=>el.__tmCtx||ctx;
  const cv=()=>el.tagName==="CANVAS"?el:el.querySelector("canvas");
  if(el.__tmWire)return {sync:()=>{const c=document.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()},area:()=>O().box?O().box():last?last.box:null};
  el.__tmWire=1;
  const inpOf=()=>{const i=O().input;return typeof i==="string"?document.querySelector(i):(i||null)};
  const pick=()=>{if(O().pick)return O().pick();const i=inpOf();if(i)i.click()};
  const sync=()=>{if(O().sync)return O().sync();const c=document.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()};
  const src=()=>{try{return O().media?O().media():null}catch(e){return null}};
  const area=()=>{if(O().box){try{return O().box()}catch(e){return null}}return last?last.box:null};
  const pt=e=>{const c=cv();if(!c)return {x:0,y:0};const r=c.getBoundingClientRect();
   return {x:(e.clientX-r.left)*c.width/(r.width||1),y:(e.clientY-r.top)*c.height/(r.height||1)}};
  const ptr=new Map();let start=null,raf=0,pending=null,pinch=null;
  const apply=()=>{raf=0;if(!pending)return;const patch=pending;pending=null;C().set(patch);sync()};
  const push=p=>{pending=Object.assign(pending||{},p);if(!raf)raf=requestAnimationFrame(apply)};
  el.addEventListener("pointerdown",e=>{
   if(e.pointerType==="mouse"&&e.button!==0)return;
   try{el.setPointerCapture(e.pointerId)}catch(_){}
   const q=pt(e);ptr.set(e.pointerId,q);
   if(ptr.size===1)start={x:q.x,y:q.y,t:Date.now(),moved:0,panX:cfg(C().get()).panX,panY:cfg(C().get()).panY};
   else if(ptr.size===2){const a=[...ptr.values()];
    pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1,z:cfg(C().get()).zoom,
     cx:(a[0].x+a[1].x)/2,cy:(a[0].y+a[1].y)/2,panX:cfg(C().get()).panX,panY:cfg(C().get()).panY};
    if(start)start.moved=99}
   e.preventDefault();
  },{passive:false});
  el.addEventListener("pointermove",e=>{
   if(!ptr.has(e.pointerId))return;
   const prev=ptr.get(e.pointerId),q=pt(e);ptr.set(e.pointerId,q);
   if(ptr.size===2&&pinch){
    const a=[...ptr.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;
    const mid={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};
    const b=area();
    const patch={mZoom:+cl(pinch.z*(d/pinch.d),1,4).toFixed(3)};
    if(b&&b.w>0&&b.h>0){patch.mPanX=+cl(pinch.panX+(mid.x-pinch.cx)/b.w,-1,1).toFixed(3);
     patch.mPanY=+cl(pinch.panY+(mid.y-pinch.cy)/b.h,-1,1).toFixed(3)}
    push(patch);e.preventDefault();return;
   }
   if(ptr.size===1&&start){
    start.moved+=Math.abs(q.x-prev.x)+Math.abs(q.y-prev.y);
    const b=area();
    if(!b||b.w<=0||b.h<=0||start.moved<2)return;
    push({mPanX:+cl(start.panX+(q.x-start.x)/b.w,-1,1).toFixed(3),
          mPanY:+cl(start.panY+(q.y-start.y)/b.h,-1,1).toFixed(3)});
    e.preventDefault();
   }
  },{passive:false});
  const end=e=>{
   const had=ptr.delete(e.pointerId);
   if(ptr.size<2)pinch=null;
   if(ptr.size===0&&had&&start){
    const tap=start.moved<10&&Date.now()-start.t<500;
    start=null;
    if(tap&&(area()||!O().slotOnly))pick();
   }
   if(ptr.size===0)start=null;
  };
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);
  el.addEventListener("dragover",e=>{e.preventDefault();el.style.outline="2px dashed #6cf"});
  el.addEventListener("dragleave",()=>{el.style.outline=""});
  el.addEventListener("drop",e=>{
   e.preventDefault();el.style.outline="";
   const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!f)return;
   const inp=inpOf();if(!inp)return;
   try{const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files;inp.dispatchEvent(new Event("change",{bubbles:true}))}catch(_){}
  });
  return {sync,area};
 }
 window.TMEDIA={cfg,time,autoScale,fitMode,metrics,draw,ui,wire,get last(){return last},version:1};
})();
