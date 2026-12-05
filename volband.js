/* volband.js — شريط مستوى الصوت (الربber band) على كليب الصوت نفسه في التايم لاين.
   نقط فوق الكليب: دوس مرتين على الكليب تضيف نقطة، اسحب النقطة تعدّل المستوى والوقت،
   Alt+كليك على النقطة يشيلها. القيم بتتحفظ مع المشروع والاوتوسيف، وبتأثر على الصوت
   في المعاينة والتصدير عن طريق autoG (مستقلة تمامًا عن فيدر الميكسر). كود أصلي بتاعنا. */
(function(){
 if(window.VOLBAND)return;
 const NS="http://www.w3.org/2000/svg";
 const pts=c=>(c&&c.p&&c.p.autos)||[];
 const G=(c,t)=>{try{return typeof autoG==="function"?autoG(c,t):1}catch(e){return 1}};
 function draw(el,c){
  const W=Math.max(14,c.dur*S.zoom),H=el.offsetHeight||36;
  let sv=el.querySelector("svg.env");
  if(!sv){sv=document.createElementNS(NS,"svg");sv.setAttribute("class","env");el.appendChild(sv)}
  sv.setAttribute("width",W);sv.setAttribute("height",H);
  sv.style.cssText="position:absolute;left:0;top:0;pointer-events:none;z-index:6;overflow:visible";
  const y=v=>H-4-v*(H-8);
  let d="";
  for(let i=0;i<=32;i++){const t=c.dur*i/32;d+=(i?"L":"M")+(t*S.zoom).toFixed(1)+","+y(G(c,t)).toFixed(1)}
  const A=pts(c);
  let html=`<path d="${d}" fill="none" stroke="${A.length?"#ffd166":"#ffffff5c"}" stroke-width="2" stroke-linejoin="round"/>`;
  if(!A.length)html+=`<text x="6" y="12" fill="#ffffff8a" style="font:700 9px Cairo,system-ui">اضغط مرتين تضيف نقطة مستوى</text>`;
  for(const p of A)html+=`<circle class="envp" data-t="${p.t}" cx="${(p.t*S.zoom).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="5" fill="#ffd166" stroke="#1a1206" stroke-width="1.5" style="pointer-events:auto;cursor:grab"/>`;
  sv.innerHTML=html;
 }
 function decorate(){
  document.querySelectorAll("#lanes .clip").forEach(el=>{
   const c=S.clips.find(x=>x.id==+el.dataset.id);
   if(!c||c.type!=="audio"){const old=el.querySelector("svg.env");if(old)old.remove();return}
   draw(el,c);
  });
 }
 /* مستمع واحد على اللينات كلها (تفويض) — بيفضل شغال مهما اتعاد بناء الكليبات */
 function bindOnce(){
  const ln=document;if(document.body.dataset.envBound)return;
  document.body.dataset.envBound="1";
  ln.addEventListener("pointerdown",e=>{
   const cir=e.target&&e.target.closest?e.target.closest(".envp"):null;if(!cir)return;
   const el=cir.closest(".clip");if(!el)return;
   const c=S.clips.find(x=>x.id==+el.dataset.id);if(!c||c.type!=="audio")return;
   e.stopPropagation();e.preventDefault();
   const p=pts(c).find(q=>Math.abs(q.t-+cir.dataset.t)<1e-6);if(!p)return;
   if(e.altKey){c.p.autos=pts(c).filter(q=>q!==p);try{S.dirty=true}catch(_){};draw(el,c);req();toast("نقطة اتشالت — فاضل "+pts(c).length+" نقطة");return}
   try{cir.setPointerCapture(e.pointerId)}catch(_){}
   const r=el.getBoundingClientRect();
   const mv=ev=>{p.t=Math.max(0,Math.min(c.dur,(ev.clientX-r.left)/S.zoom));p.v=Math.max(0,Math.min(1,1-(ev.clientY-r.top-4)/(r.height-8)));draw(el,c);req()};
   const up=()=>{window.removeEventListener("pointermove",mv,true);window.removeEventListener("pointerup",up,true);try{S.dirty=true}catch(_){};try{startAudio()}catch(_){};toast("مستوى الصوت: "+Math.round(p.v*100)+"% عند "+p.t.toFixed(2)+"ث")};
   window.addEventListener("pointermove",mv,true);window.addEventListener("pointerup",up,true);
  },true);
  ln.addEventListener("dblclick",e=>{
   const el=e.target&&e.target.closest?e.target.closest(".clip"):null;if(!el)return;
   if(e.target.closest&&e.target.closest(".envp"))return;
   const c=S.clips.find(x=>x.id==+el.dataset.id);if(!c||c.type!=="audio")return;
   e.stopPropagation();e.preventDefault();
   const r=el.getBoundingClientRect();
   const t=Math.max(0,Math.min(c.dur,(e.clientX-r.left)/S.zoom));
   const v=Math.max(0,Math.min(1,1-(e.clientY-r.top-4)/(r.height-8)));
   if(window.AUDX&&AUDX.autoAdd)AUDX.autoAdd(c,t,v);else{c.p.autos=c.p.autos||[];c.p.autos.push({t:t,v:v});c.p.autos.sort((a,b)=>a.t-b.t)}
   try{S.dirty=true}catch(_){}
   draw(el,c);req();toast("نقطة مستوى اتضافت عند "+t.toFixed(2)+"ث — اسحبها تعدّل، Alt+كليك تشيلها");
  },true);
 }
 const _b=buildTL;buildTL=function(){_b();try{bindOnce();decorate()}catch(e){}};
 try{bindOnce();decorate()}catch(e){}
 window.VOLBAND={draw:decorate};
})();
