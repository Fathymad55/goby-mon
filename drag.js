/* سحب سلس لعنصر واحد على التايم لاين: rAF + transform، أهداف لمس أكبر، سناب خفيف، سكرول تلقائي عند الحافة، فقاعة وقت وخط سناب. كود أصلي بتاعنا. */
(function(){
 if(window.DRAGX||/nodragx/.test(location.href)||typeof lanes==="undefined"||typeof jumpUp!=="function")return;
 const sc=document.getElementById("scroll");
 const css=document.createElement("style");css.textContent=`
 .clip .h{width:min(12px,35%)}
 @media (pointer:coarse){.clip .h{width:min(24px,38%)}}
 .clip.dragx{z-index:20!important;opacity:.93;box-shadow:0 14px 28px #000c,0 0 0 2px #fff!important;cursor:grabbing;transition:none!important;filter:brightness(1.1)}
 #dragTip{position:fixed;z-index:70;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap}
 #snapLn{position:absolute;top:0;bottom:0;width:0;border-left:1.5px dashed #ffd166;z-index:18;pointer-events:none;display:none}`;
 document.head.appendChild(css);
 const tip=document.createElement("div");tip.id="dragTip";document.body.appendChild(tip);
 const ln=document.createElement("div");ln.id="snapLn";document.getElementById("inner").appendChild(ln);
 const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return (m?m+":":"")+s.toFixed(2)+"ث"};
 lanes.addEventListener("pointerdown",e=>{
  if(e.button>0||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const el=e.target.closest(".clip");if(!el)return;
  if((S.msel||[]).length>1&&(S.msel||[]).includes(+el.dataset.id))return; // المجموعة ليها handler تاني
  const c=S.clips.find(x=>x.id==+el.dataset.id);if(!c)return;const tr0=S.tracks.find(t=>t.id===c.track);if(tr0&&tr0.lock)return; // التحذير في الكود الأصلي
  e.stopImmediatePropagation();
  S.msel=[c.id];S.sel=c.id;document.querySelectorAll(".clip.sel").forEach(x=>x.classList.remove("sel"));el.classList.add("sel");insp();
  const mode=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m";
  const x0=e.clientX,y0=e.clientY,s0=c.start,d0=c.dur,sc0=sc.scrollLeft;let px=x0,py=y0,moved=false,raf=0,snapped=null,snapAnchor=null;snap();
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  const pts=[S.t,0,...S.clips.filter(o=>o!==c).flatMap(o=>[o.start,o.start+o.dur])];
  const R=5/S.zoom; // سناب خفيف: 5px بس، وبيسيب لو بعدت أكتر من 9px
  const sn=v=>{if(S.nosnap)return{v,p:null};let best=null,bd=1e9;for(const p of pts){const d=Math.abs(p-v);if(d<bd){bd=d;best=p}}
   if(snapAnchor!=null&&Math.abs(snapAnchor-v)*S.zoom<9)return{v:snapAnchor,p:snapAnchor};
   if(best!=null&&bd<R){snapAnchor=best;return{v:best,p:best}}snapAnchor=null;return{v,p:null}};
  let lane=null;
  const frame=()=>{raf=0;
   const dt=((px-x0)+(sc.scrollLeft-sc0))/S.zoom;let guide=null;
   if(mode==="m"){let ns=Math.max(0,s0+dt);const a=sn(ns),b=sn(ns+c.dur);
    if(a.p!=null&&(b.p==null||Math.abs(a.v-ns)<=Math.abs(b.v-(ns+c.dur)))){ns=Math.max(0,a.v);guide=a.p}else if(b.p!=null){ns=Math.max(0,b.v-c.dur);guide=b.p}
    c.start=ns;el.style.transform="translateX("+((c.start-s0)*S.zoom)+"px)"}
   else if(mode==="l"){const a=sn(s0+dt);let ns=clamp(a.v,0,s0+d0-.1);guide=a.p;c.dur=d0-(ns-s0);c.start=ns;el.style.left=c.start*S.zoom+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
   else{const a=sn(s0+d0+dt);c.dur=Math.max(.1,a.v-c.start);guide=a.p;el.style.width=Math.max(14,c.dur*S.zoom)+"px"}
   if(guide!=null){ln.style.display="block";ln.style.left=guide*S.zoom+"px"}else ln.style.display="none";
   tip.style.display="block";tip.textContent=(mode==="r"?"المدة ":"")+(mode==="r"?c.dur.toFixed(2)+"ث":fmt(c.start))+(mode==="m"?"  ·  "+c.dur.toFixed(1)+"ث":"");tip.style.left=Math.min(innerWidth-120,Math.max(4,px-30))+"px";tip.style.top=Math.max(4,py-46)+"px";
   if(mode==="m"){const l=document.elementsFromPoint(px,py).find(x=>x.classList&&x.classList.contains("lane"));
    if(l&&+l.dataset.id!==c.track&&kindOfTrack(+l.dataset.id)===kindOfTrack(c.track)){const t=S.tracks.find(t=>t.id===+l.dataset.id);
     if(t&&!t.lock&&!t.hid){c.track=+l.dataset.id;l.appendChild(el);el.style.left=s0*S.zoom+"px"}else if(t&&!frame._w){frame._w=1;toast("الطبقة «"+t.n+"» "+(t.lock?"مقفولة":"مخفية"))}}}
   // سكرول تلقائي عند الحافة
   const q=sc.getBoundingClientRect();let v=0;if(px>q.right-36)v=Math.min(18,(px-(q.right-36))/2+3);else if(px<q.left+36)v=-Math.min(18,((q.left+36)-px)/2+3);
   if(v){sc.scrollLeft+=v;if(!raf)raf=requestAnimationFrame(frame)}
   req()};
  const mv=ev=>{px=ev.clientX;py=ev.clientY;if(!moved&&Math.hypot(px-x0,py-y0)<4)return;moved=true;el.classList.add("dragx");if(!raf)raf=requestAnimationFrame(frame)};
  const up=()=>{el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up);cancelAnimationFrame(raf);tip.style.display="none";ln.style.display="none";el.classList.remove("dragx");el.style.transform="";
   if(moved&&!noOverlap(c.track,c)){const r=jumpUp([c],c.track);toast(r.made?"المسار مشغول — اتعمل مسار جديد فوقه":"المسار مشغول — العنصر طلع لأقرب مسار فاضي فوق")}
   if(!moved&&c.type==="text")setTimeout(openTextEdit,0);if(c.start+c.dur>S.dur-1){S.dur=Math.ceil(c.start+c.dur+1)}buildTL();insp();req()};
  el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up)},true);
 window.DRAGX={};
})();
