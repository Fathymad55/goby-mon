/* سحب سلس على التايم لاين: rAF + transform، أهداف لمس أكبر، سناب خفيف، سكرول تلقائي عند الحافة، فقاعة وقت وخط سناب.
   بيسحب كليب واحد، أو مجموعة كليبات (تجميع أو تحديد متعدد) مع بعض بنفس الحركة. كود أصلي بتاعنا. */
(function(){
 if(window.DRAGX||/nodragx/.test(location.href)||typeof lanes==="undefined"||typeof jumpUp!=="function")return;
 const sc=document.getElementById("scroll");
 const css=document.createElement("style");css.textContent=`
 .clip .h{width:min(12px,35%)}
 @media (pointer:coarse){.clip .h{width:min(24px,38%)}}
 .clip.dragx{z-index:20!important;opacity:.93;box-shadow:0 14px 28px #000c,0 0 0 2px #fff!important;cursor:grabbing;transition:none!important;filter:brightness(1.1)}
 .clip.dragx.gx{opacity:.82}
 #dragTip{position:fixed;z-index:70;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap}
 #snapLn{position:absolute;top:0;bottom:0;width:0;border-left:1.5px dashed #ffd166;z-index:18;pointer-events:none;display:none}`;
 document.head.appendChild(css);
 const tip=document.createElement("div");tip.id="dragTip";document.body.appendChild(tip);
 const ln=document.createElement("div");ln.id="snapLn";document.getElementById("inner").appendChild(ln);
 const RTLD=()=>{try{return (typeof tlRTL==="function")?!!tlRTL():false}catch(e){return false}};
 const TLW=()=>{try{return parseFloat(document.getElementById("inner").style.width)||0}catch(e){return 0}};
 const CX=c=>{const z=S.zoom||1;return RTLD()?Math.round((TLW()-(c.start+c.dur)*z)*100)/100:Math.round(c.start*z*100)/100};
 const TXt=t=>{const z=S.zoom||1;return RTLD()?Math.round((TLW()-t*z)*100)/100:Math.round(t*z*100)/100};
 const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return (m?m+":":"")+s.toFixed(2)+"ث"};

 lanes.addEventListener("pointerdown",e=>{
  if(TLDRAG||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const el=e.target.closest(".clip");if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id);if(!c)return;
  const tr0=S.tracks.find(t=>t.id===c.track);if(tr0&&tr0.lock)return; // التحذير في الكود الأصلي
  // أعضاء الحركة: الكليب لوحده، أو كل كليبات نفس المجموعة، أو التحديد المتعدد
  let set=[c];
  const grp=c.grp?S.clips.filter(x=>x.grp===c.grp):null;
  if(grp&&grp.length>1)set=grp;
  else if((S.msel||[]).length>1&&S.msel.includes(c.id))set=S.clips.filter(x=>S.msel.includes(x.id));
  if(!set.length)set=[c];
  e.stopImmediatePropagation();
  // Keep the actual clip nodes alive while the pointer is down, even while
  // video thumbnails finish loading. Rebuild only after releasing.
  TLDRAG=1;S.msel=set.map(x=>x.id);S.sel=c.id;
  lanes.querySelectorAll('.clip').forEach(x=>x.classList.toggle('sel',S.msel.includes(+x.dataset.id)));
  inspSoon();
  const els=set.map(x=>{const n=document.querySelector('.clip[data-id="'+x.id+'"]');return {c:x,el:n,s0:x.start,d0:x.dur}});
  const _rtl=RTLD();
  /* المقبض بيتحدد من مكان المؤشر على حرف الكليب، مش من العنصر اللي تحت الإيد: شارة
     المؤثرات (fxb) والكانفس بيقعدوا فوق المقبض، فالسحب من الحرف كان بيحرّك الكليب
     بدل ما يطوّله. حرف الكليب (±12px) بيكسب، وبعدها الكلاس، وبعدها نحدد الجهة من
     الشاشة (في العربي اليمين = بداية الكليب). الكليب الأقصر من 36px بيتحرك عادي
     عشان ما يبقاش فيه مكان للسحب. */
  let _hc="m";
  try{
   const _cr=el.getBoundingClientRect(),_E=12;
   const _nearL=Math.abs(e.clientX-_cr.left)<=_E,_nearR=Math.abs(_cr.right-e.clientX)<=_E;
   const _cls=e.target.classList&&(e.target.classList.contains("l")||e.target.classList.contains("r"));
   if((_nearL||_nearR||_cls)&&_cr.width>=36){
    let _px=e.clientX;
    if(!_nearL&&!_nearR){const _hr=e.target.getBoundingClientRect();_px=_hr.left+_hr.width/2}
    const _right=Math.abs(_px-_cr.left)>Math.abs(_cr.right-_px);
    _hc=_rtl?(_right?"l":"r"):(_right?"r":"l");
   }
  }catch(_){_hc=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m"}
  const mode=(set.length===1)?_hc:"m";
  const x0=e.clientX,y0=e.clientY,s0=c.start,d0=c.dur,sc0=sc.scrollLeft,src0=d0*(c.p.speed||1);let px=x0,py=y0,moved=false,raf=0,snapped=null,snapAnchor=null;snap();
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  const pts=[S.t,0,...S.clips.filter(o=>!set.includes(o)).flatMap(o=>[o.start,o.start+o.dur])];
  const R=5/S.zoom;
  const sn=v=>{if(S.nosnap)return{v,p:null};let best=null,bd=1e9;for(const p of pts){const d=Math.abs(p-v);if(d<bd){bd=d;best=p}}
   if(snapAnchor!=null&&Math.abs(snapAnchor-v)*S.zoom<9)return{v:snapAnchor,p:snapAnchor};
   if(best!=null&&bd<R){snapAnchor=best;return{v:best,p:best}}snapAnchor=null;return{v,p:null}};
  const frame=()=>{raf=0;
   const dt=(((px-x0)+(sc.scrollLeft-sc0))/S.zoom)*(_rtl?-1:1);let guide=null,rtInfo=null;
   if(mode==="m"){
    let ns=Math.max(0,s0+dt);const a=sn(ns),b=sn(ns+c.dur);
    if(a.p!=null&&(b.p==null||Math.abs(a.v-ns)<=Math.abs(b.v-(ns+c.dur)))){ns=Math.max(0,a.v);guide=a.p}else if(b.p!=null){ns=Math.max(0,b.v-c.dur);guide=b.p}
    const shift=ns-s0;
    for(const it of els){it.c.start=Math.max(0,it.s0+shift);if(it.el)it.el.style.transform="translateX("+((it.c.start-it.s0)*S.zoom*(_rtl?-1:1))+"px)"}
   }
   else if(mode==="l"){const a=sn(s0+dt);let ns=clamp(a.v,0,s0+d0-.1);guide=a.p;c.dur=d0-(ns-s0);c.start=ns;if(el){el.style.left=CX(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px"}}
   else{const a=sn(s0+d0+dt);c.dur=Math.max(.1,a.v-c.start);guide=a.p;if(el)el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
   /* وضع إعادة التوقيت (Rate Stretch): الطول والسرعة بيتغيّروا مع بعض ومحتوى المصدر بيفضل هو */
   if(window.SPEEDP&&SPEEDP.retime&&(mode==="l"||mode==="r")&&(c.type==="media"||c.type==="audio")){
    const lim=SPEEDP.limit(c);let nd=Math.max(.1,c.dur),nsp=clamp(src0/nd,.25,8);
    if(lim!=null&&nd>lim){nd=lim;nsp=clamp(src0/nd,.25,8)}
    c.dur=nd;c.p.speed=Math.round(nsp*100)/100;
    if(el){el.style.left=CX(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
    rtInfo="سرعة "+c.p.speed+"× · مدة "+nd.toFixed(2)+"ث"}
   if(guide!=null){ln.style.display="block";ln.style.left=TXt(guide)+"px"}else ln.style.display="none";
   tip.style.display="block";
   tip.textContent=(set.length>1?"×"+set.length+" · ":"")+((mode==="r")?"المدة "+c.dur.toFixed(2)+"ث":fmt(c.start))+((mode==="m"&&set.length===1)?"  ·  "+c.dur.toFixed(1)+"ث":"");
   if(rtInfo)tip.textContent=rtInfo;
   tip.style.left=Math.min(innerWidth-120,Math.max(4,px-30))+"px";tip.style.top=Math.max(4,py-46)+"px";
   if(mode==="m"){const l=document.elementsFromPoint(px,py).find(x=>x.classList&&x.classList.contains("lane"));
    if(l&&+l.dataset.id!==c.track){const t=S.tracks.find(t=>t.id===+l.dataset.id);
     if(t&&!t.lock&&!t.hid){
      const sameTrack=els.every(it=>it.c.track===c.track);
      if(sameTrack){for(const it of els){it.c.track=+l.dataset.id;if(it.el)l.appendChild(it.el);if(it.el)it.el.style.left=CX(it.c)+"px"}}
      else{c.track=+l.dataset.id;if(el)l.appendChild(el);if(el)el.style.left=CX(c)+"px"}
     }else if(t&&!frame._w){frame._w=1;toast("الطبقة «"+t.n+"» "+(t.lock?"مقفولة":"مخفية"))}}}
   const q=sc.getBoundingClientRect();let v=0;if(px>q.right-36)v=Math.min(18,(px-(q.right-36))/2+3);else if(px<q.left+36)v=-Math.min(18,((q.left+36)-px)/2+3);
   if(v){sc.scrollLeft+=v;if(!raf)raf=requestAnimationFrame(frame)}
   req()};
  const mv=ev=>{if(ev.pointerId!==e.pointerId)return;px=ev.clientX;py=ev.clientY;if(!moved&&Math.hypot(px-x0,py-y0)<4)return;moved=true;
   for(const it of els)if(it.el)it.el.classList.add("dragx");
   if(set.length>1&&el)el.classList.add("gx");
   if(!raf)raf=requestAnimationFrame(frame)};
  const up=ev=>{if(ev.pointerId!==e.pointerId)return;
   window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
   cancelAnimationFrame(raf);raf=0;
   if(moved&&ev.type==="pointerup"){px=ev.clientX;py=ev.clientY;frame();cancelAnimationFrame(raf)}
   TLDRAG=0;TLPEND=0;tip.style.display="none";ln.style.display="none";
   for(const it of els)if(it.el){it.el.classList.remove("dragx");it.el.classList.remove("gx");it.el.style.transform=""}
   if(moved){for(const it of els){if(!noOverlap(it.c.track,it.c)){const r=jumpUp([it.c],it.c.track);
     if(set.length===1)toast(r.made?"المسار مشغول — اتعمل مسار جديد فوقه":"المسار مشغول — العنصر طلع لأقرب مسار فاضي فوق")}}}
   if(!moved&&c.type==="text")setTimeout(openTextEdit,0);
   for(const it of els)if(it.c.start+it.c.dur>S.dur-1)S.dur=Math.ceil(it.c.start+it.c.dur+1);
   buildTL();insp();req();
   /* السحب مكانش بيسجّل خطوة في تاريخ التراجع خالص: التحريك والتقصير كانوا بيحصلوا
      على الشاشة وبعدين Ctrl+Z مبيعملهومش حاجة، وأول تعديل بعدهم كان بيبلعهم معاه.
      snap() القديمة مش كفاية — التاريخ الفعلي عند GMKEYS. */
   try{histCommit()}catch(e){}try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}};
  window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)},true);
 window.DRAGX={};
})();
