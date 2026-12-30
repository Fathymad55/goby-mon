/* ==========================================================================
   gm-pen.js — أداة القلم: ترسم سهم/دايرة/شخبطة فوق الصورة جوه البرنامج
   --------------------------------------------------------------------------
   بدل ما المستخدم يرسم بره ويرفع PNG: الرسم بيتخزّن مع الكليب (p.ink) في المشروع،
   بيتحرك ويتكبّر مع الطبقة، وبيتصدّر مع الفيديو بنفس كود الرسم.

   الشكل: كليب type:"code" gen:"pen_ink" على مساره الخاص فوق كل المسارات،
   وكل خط = {t: النوع, pts:[[u,v]...], col, w, t0} بإحداثيات نسبية من الكادر.
   ========================================================================== */
(function(){
 if(window.GMPEN)return;
 const TAU=Math.PI*2;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const COLORS=["#ff3b30","#ffd60a","#ffffff","#111111","#34c759","#0a84ff"];
 const TOOLS=[["arrow","سهم"],["circle","دايرة"],["rect","مستطيل"],["free","قلم حر"],["line","خط"],["hl","هايلايتر"],["eraser","ممحاة"]];

 /* ---------- الرسم ---------- */
 function polyPartial(x,pts,frac){
  if(pts.length<2)return;
  const total=[];let len=0;
  for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);total.push(d);len+=d}
  let want=len*cl(frac,0,1);
  x.beginPath();x.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++){
   const d=total[i-1];
   if(want>=d){x.lineTo(pts[i][0],pts[i][1]);want-=d}
   else{const u=d>1e-6?want/d:0;x.lineTo(pts[i-1][0]+(pts[i][0]-pts[i-1][0])*u,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*u);break}
  }
  x.stroke();
 }
 function arrowHead(x,a,b,size){
  const ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
  x.beginPath();x.moveTo(b[0],b[1]);
  x.lineTo(b[0]-size*Math.cos(ang-.42),b[1]-size*Math.sin(ang-.42));
  x.lineTo(b[0]-size*Math.cos(ang+.42),b[1]-size*Math.sin(ang+.42));
  x.closePath();x.fill();
 }
 function strokePath(x,s,w,h,frac){
  const pts=(s.pts||[]).map(p=>[p[0]*w,p[1]*h]);
  if(pts.length<2)return;
  const base=Math.max(1,(+s.w||1.2)*Math.min(w,h)/1000);
  x.strokeStyle=s.col||"#ff3b30";x.fillStyle=s.col||"#ff3b30";
  x.lineWidth=base;x.lineCap="round";x.lineJoin="round";
  x.shadowColor="rgba(0,0,0,.35)";x.shadowBlur=base*1.4;
  if(s.t==="hl"){
   x.globalAlpha*=.42;x.lineWidth=base*4.2;x.shadowColor="transparent";
   polyPartial(x,pts,frac);x.globalAlpha/=.42;return;
  }
  if(s.t==="free"||s.t==="line"){polyPartial(x,pts,frac);return}
  if(s.t==="arrow"){
   const a=pts[0],b=pts[1];
   polyPartial(x,[a,b],cl(frac/.82,0,1));
   if(frac>.82){const k=cl((frac-.82)/.18,0,1);arrowHead(x,a,[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],Math.max(base*6,Math.min(w,h)*.022))}
   return;
  }
  if(s.t==="rect"){
   const a=pts[0],b=pts[1];
   x.globalAlpha*=cl(frac/.35,0,1);
   x.strokeRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]));
   return;
  }
  if(s.t==="circle"){
   const a=pts[0],b=pts[1];
   const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,rx=Math.abs(b[0]-a[0])/2,ry=Math.abs(b[1]-a[1])/2;
   x.globalAlpha*=cl(frac/.35,0,1);
   /* دايرة بإيد حرة: شوية تمويج بسيط بدل القوس الهندسي */
   x.beginPath();
   const steps=44;
   for(let i=0;i<=steps;i++){
    const ang=(i/steps)*TAU;
    const wob=1+Math.sin(ang*3+.7)*.012+Math.cos(ang*5)*.008;
    const px=cx+Math.cos(ang)*rx*wob,py=cy+Math.sin(ang)*ry*wob;
    i?x.lineTo(px,py):x.moveTo(px,py);
   }
   x.stroke();return;
  }
 }
 function drawInk(x,w,h,t,P,c){
  const list=(P.ink||[]);
  const anim=P.anim!==0;
  for(const s of list){
   const p=anim?cl((t-(+s.t0||0))/.28,0,1):1;
   if(p<=0)continue;
   x.save();strokePath(x,s,w,h,p);x.restore();
  }
 }
 try{
  if(window.DRAW&&DRAW.register){
   if(DRAW.cats)DRAW.cats.ink="قلم";
   DRAW.register("pen_ink","قلم وشرح على الصورة","ink",drawInk,{ink:[],anim:1});
  }
 }catch(e){}
 window.GMPEN={drawInk,strokePath,polyPartial,arrowHead};
})();

/* ==========================================================================
   التفاعل: الرسم على المعاينة + الشريط + الحفظ مع المشروع
   ========================================================================== */
(function(){
 if(!window.GMPEN||window.__penUI)return;window.__penUI=1;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const COLORS=["#ff3b30","#ffd60a","#ffffff","#111111","#34c759","#0a84ff"];
 const TOOLS=[["arrow","سهم"],["circle","دايرة"],["rect","مستطيل"],["free","قلم حر"],["line","خط"],["hl","هايلايتر"],["eraser","ممحاة"]];
 const LS="goby.pen.v1";
 let on=false,tool="arrow",col="#ff3b30",width=3;
 try{const j=JSON.parse(localStorage.getItem(LS)||"null");if(j){tool=j.tool||tool;col=j.col||col;width=j.width||width}}catch(e){}
 const saveCfg=()=>{try{localStorage.setItem(LS,JSON.stringify({tool,col,width}))}catch(e){}};

 const cvEl=()=>document.getElementById("cv");
 function inkClip(make){
  /* الكليب المحدد لو هو قلم، وإلا آخر كليب قلم شغال على الوقت الحالي، وإلا واحد جديد */
  const selC=(typeof sel==="function")?sel():null;
  if(selC&&selC.gen==="pen_ink")return selC;
  const t=S.t||0;
  const found=(S.clips||[]).filter(c=>c.gen==="pen_ink"&&t>=c.start&&t<c.start+c.dur).pop();
  if(found)return found;
  if(!make)return null;
  let tr=(S.tracks||[]).find(x=>x.n==="قلم"&&x.k==="shape");
  if(!tr){tr={id:S.tid++,k:"shape",n:"قلم"};S.tracks.unshift(tr)}
  try{snap()}catch(e){}
  const c=addClip({type:"code",gen:"pen_ink",track:tr.id,start:Math.max(0,t),dur:Math.max(3,(S.dur||8)-Math.max(0,t)),
   p:{x:.5,y:.5,bw:1,rot:0,ink:[],anim:1}},false);
  c.asp=(S.h||1920)/(S.w||1080);
  /* لو المشروع فيه كاميرا 3D شغالة، الطبقات الـ3D بتترسم بعد كل الطبقات المسطحة
     فبتغطي القلم. القلم بيتحط قدام كل حاجة كطبقة 3D بعمق موجب. */
  try{
   if(S.cam3&&S.cam3.on){
    let top=-1e9;(S.clips||[]).forEach(o=>{if(o!==c&&o.p&&o.p.d3&&isFinite(+o.p.z3))top=Math.max(top,+o.p.z3)});
    c.p.d3=true;c.p.z3=Math.round(Math.max(400,top+250));
   }
  }catch(e){}
  try{buildTL();insp();req()}catch(e){}
  return c;
 }
 /* ---------- طبقة المعاينة (مؤشر الرسم قبل ما يتثبت) ---------- */
 let ov=null,ox=null;
 function overlay(){
  if(!ov){ov=document.createElement("canvas");ov.id="penOv";
   ov.style.cssText="position:fixed;pointer-events:none;z-index:60;display:none";
   document.body.appendChild(ov);ox=ov.getContext("2d")}
  return ov;
 }
 function placeOverlay(){
  const c=cvEl();if(!c)return;
  const r=c.getBoundingClientRect();const o=overlay();
  const dpr=Math.min(2,window.devicePixelRatio||1);
  o.style.left=r.left+"px";o.style.top=r.top+"px";o.style.width=r.width+"px";o.style.height=r.height+"px";
  o.width=Math.max(2,Math.round(r.width*dpr));o.height=Math.max(2,Math.round(r.height*dpr));
  o.style.display=on?"block":"none";
  ox.setTransform(dpr*r.width/(S.w||1080),0,0,dpr*r.height/(S.h||1920),0,0);
 }
 function clearOverlay(){if(ox){ox.save();ox.setTransform(1,0,0,1,0,0);ox.clearRect(0,0,ov.width,ov.height);ox.restore()}}
 /* ---------- تحويل إحداثيات ---------- */
 function uv(e){
  const c=cvEl();if(!c)return null;
  const r=c.getBoundingClientRect();
  return [cl((e.clientX-r.left)/Math.max(1,r.width),0,1),cl((e.clientY-r.top)/Math.max(1,r.height),0,1)];
 }
 let drag=null;
 /* t0 نسبي لبداية الكليب (مش للتايم لاين) — الرسم بيظهر في اللحظة اللي ات رسم فيها */
 function strokeObj(pts,start){
  return {t:tool==="eraser"?"free":tool,pts:pts,col:col,w:width,t0:Math.max(0,(S.t||0)-(start||0))};
 }
 function nearStroke(s,u,v){
  const pts=(s.pts||[]).map(p=>[p[0]*(S.w||1080),p[1]*(S.h||1920)]);
  const U=u*(S.w||1080),V=v*(S.h||1920);
  let best=1e9;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];
   const dx=b[0]-a[0],dy=b[1]-a[1];
   const L=dx*dx+dy*dy||1;
   const t=cl(((U-a[0])*dx+(V-a[1])*dy)/L,0,1);
   best=Math.min(best,Math.hypot(U-(a[0]+dx*t),V-(a[1]+dy*t)));
  }
  if(pts.length===1)best=Math.hypot(U-pts[0][0],V-pts[0][1]);
  return best;
 }
 function drawOverlay(pts){
  clearOverlay();
  if(!pts||pts.length<2)return;
  const s={t:tool,pts:pts,col:col,w:width};
  ox.save();GMPEN.strokePath(ox,s,S.w||1080,S.h||1920,1);ox.restore();
 }
 /* ---------- أحداث ---------- */
 function down(e){
  if(!on)return;
  const c=cvEl();
  if(!c||(e.target!==c&&e.target!==ov))return;
  e.stopImmediatePropagation();e.preventDefault();
  try{c.setPointerCapture(e.pointerId)}catch(_){}
  const p=uv(e);if(!p)return;
  if(tool==="eraser"){
   const cl2=inkClip(false);if(!cl2)return;
   const list=cl2.p.ink||[];
   let bi=-1,bd=1e9;
   list.forEach((s,i)=>{const d=nearStroke(s,p[0],p[1]);if(d<bd){bd=d;bi=i}});
   if(bi>=0&&bd<(S.w||1080)*.03){try{snap()}catch(_){}list.splice(bi,1);try{req()}catch(_){}}
   return;
  }
  drag={id:e.pointerId,pts:[p]};
  placeOverlay();drawOverlay(drag.pts);
 }
 function move(e){
  if(!drag||e.pointerId!==drag.id)return;
  e.stopImmediatePropagation();e.preventDefault();
  const p=uv(e);if(!p)return;
  const last=drag.pts[drag.pts.length-1];
  if(tool==="free"||tool==="hl"){if(Math.hypot(p[0]-last[0],p[1]-last[1])>.004)drag.pts.push(p)}
  else{drag.pts[1]=p}
  drawOverlay(drag.pts);
 }
 function up(e){
  if(!drag||(e.pointerId!==drag.id&&e.type!=="pointercancel"))return;
  const pts=drag.pts.slice();drag=null;clearOverlay();
  if(pts.length<2){if(tool==="free"||tool==="hl")return;pts.push([pts[0][0]+.001,pts[0][1]+.001])}
  const c=inkClip(true);if(!c)return;
  try{snap()}catch(_){}
  c.p.ink=c.p.ink||[];
  c.p.ink.push(strokeObj(pts,c.start||0));
  try{req();insp()}catch(_){}
 }
 window.addEventListener("pointerdown",down,true);
 window.addEventListener("pointermove",move,true);
 window.addEventListener("pointerup",up,true);
 window.addEventListener("pointercancel",up,true);
 window.addEventListener("keydown",e=>{
  if(!on)return;
  if(e.key==="Escape"){setOn(false)}
  if((e.ctrlKey||e.metaKey)&&(e.key==="z"||e.key==="Z")){
   const c=inkClip(false);if(!c)return;e.preventDefault();
   if((c.p.ink||[]).length){try{snap()}catch(_){}c.p.ink.pop();try{req()}catch(_){}}
  }
 },true);
 addEventListener("resize",()=>{if(on)placeOverlay()});
 setInterval(()=>{if(on)placeOverlay()},700);

 /* ---------- الشريط ---------- */
 let P=null;
 function setOn(v){
  on=!!v;
  const c=cvEl();if(c)c.style.cursor=on?"crosshair":"";
  if(on){placeOverlay();try{toast("القلم شغال: ارسم على المعاينة — Esc يخرج، Ctrl+Z يمسح آخر خط")}catch(e){}}
  else{clearOverlay();if(ov)ov.style.display="none"}
  paint();
 }
 function paint(){
  if(!P)return;
  try{if(window.DOCK)DOCK(P)}catch(e){}
  P.innerHTML=`<div style="display:flex;align-items:center;gap:6px"><b style="font-size:13px;color:#fff">قلم</b><span style="flex:1"></span>
   <button class="ds-btn" id="penOn" style="min-width:64px;min-height:28px;padding:0 8px;${on?"border-color:#4ade80;background:#0b2a1c;":""}">${on?"شغال":"شغّل"}</button>
   <button class="ds-btn" id="penX" style="min-width:30px;min-height:28px;padding:0 7px">×</button></div>
   <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px">
    ${TOOLS.map(([v,l])=>`<button class="ds-btn" data-tool="${v}" style="font-size:12px;padding:6px 4px;min-height:30px;${tool===v?"border-color:#4f8cff;background:#1b2a55;":""}">${l}</button>`).join("")}
   </div>
   <div style="display:flex;gap:5px;margin-top:7px">
    ${COLORS.map(c=>`<button data-col="${c}" style="width:26px;height:26px;border-radius:50%;border:2px solid ${col===c?"#4f8cff":"#ffffff33"};background:${c};cursor:pointer"></button>`).join("")}
   </div>
   <label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:7px"><span>سُمك الخط</span><b style="direction:ltr">${(+width).toFixed(1)}</b></label>
   <input type="range" id="penW" min="1" max="10" step=".5" value="${width}" style="width:100%">
   <div style="display:flex;gap:6px;margin-top:7px">
    <button class="ds-btn" id="penUndo" style="flex:1">امسح آخر خط</button>
    <button class="ds-btn" id="penClear" style="flex:1">امسح الكل</button>
   </div>
   <p class="ds-note">الرسم بيتحفظ مع الكليب في المشروع وبيتصدّر مع الفيديو. كل خط بيظهر في الوقت اللي رسمته فيه — تقدر تحرّك الكليب وتكبّره زي أي طبقة.</p>`;
  const q=id=>P.querySelector("#"+id);
  q("penOn").onclick=()=>setOn(!on);
  q("penX").onclick=()=>{setOn(false);P.style.display="none"};
  P.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{tool=b.dataset.tool;saveCfg();paint()});
  P.querySelectorAll("[data-col]").forEach(b=>b.onclick=()=>{col=b.dataset.col;saveCfg();paint()});
  q("penW").oninput=e=>{width=+e.target.value;saveCfg();const v=P.querySelector("#penW");if(v)v.parentNode.querySelector("b").textContent=width.toFixed(1)};
  q("penUndo").onclick=()=>{const c=inkClip(false);if(!c)return;if((c.p.ink||[]).length){try{snap()}catch(e){}c.p.ink.pop();req()}};
  q("penClear").onclick=()=>{const c=inkClip(false);if(!c)return;if((c.p.ink||[]).length){try{snap()}catch(e){}c.p.ink=[];req()}};
 }
 function mount(){
  if(document.getElementById("penP"))return;
  P=document.createElement("div");P.id="penP";
  P.style.cssText="position:fixed;left:228px;bottom:56px;z-index:45;width:236px;max-height:76vh;overflow:auto;padding:9px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";
  document.body.appendChild(P);
  const bar=document.getElementById("tlbar");
  let b=document.getElementById("bPen");
  if(!b){
   b=document.createElement("button");b.id="bPen";
   b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/></svg> قلم';
   b.title="قلم: ارسم سهم أو دايرة أو شخبطة فوق الصورة";
   b.onclick=()=>{const open=P.style.display==="none";
    if(open){try{["cam3P","cam3pP","b3dP"].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display="none"})}catch(e){}}
    P.style.display=open?"":"none";if(open)paint()};
   if(bar){const del=document.getElementById("bDel");if(del&&del.parentNode)bar.insertBefore(b,del);else bar.appendChild(b)}
   else document.body.appendChild(b);
  }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(mount,480));
 else setTimeout(mount,480);
 setTimeout(mount,1900);
 window.GMPEN.ui={setOn,isOn:()=>on,tool:v=>{tool=v;paint()},state:()=>({on,tool,col,width})};
})();
