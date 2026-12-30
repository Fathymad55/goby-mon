/* ==== scopes.js ==== */
/* ============================================================
   Goby mon — SCOPES (scopes.js)
   سكوبس حقيقية بتتحسب من بكسلات المعاينة نفسها:
   Waveform / RGB Parade / Vectorscope / Histogram.
   مفيش رسومات ديكورية: كل نقطة = بكسل حقيقي من الفريم.
   ============================================================ */
(function(){
const W=336,H=284,PW=168,PH=116;   // مقاس اللوحة وكل سكوب
const SW=168,SH=104;               // دقة القراءة من المعاينة
let box=null,cvs=null,ctx2=null,tmp=null,tx=null,raf=0,on=false,last=0;
let wf=null,pd=null,vs=null,hsR=null,hsG=null,hsB=null;

function ui(){
 if(box)return box;
 box=document.createElement("div");box.id="scopes";
 box.style.cssText="position:absolute;inset-inline-start:10px;bottom:10px;width:"+W+"px;height:"+H+"px;z-index:9;"+
  "background:#0c0d10ee;border:1px solid var(--ln);border-radius:10px;box-shadow:0 10px 30px #000b;padding:6px;display:none";
 cvs=document.createElement("canvas");cvs.width=W;cvs.height=H;cvs.style.cssText="width:100%;height:100%;display:block;border-radius:6px";
 box.appendChild(cvs);ctx2=cvs.getContext("2d");
 const xb=document.createElement("button");xb.textContent="×";xb.title="قفل السكوبس";
 xb.style.cssText="position:absolute;inset-inline-end:4px;top:2px;width:20px;height:18px;padding:0;border:1px solid var(--ln);background:var(--p2);color:var(--tx);border-radius:5px;font-size:13px;line-height:1;cursor:pointer;z-index:2";
 xb.onclick=()=>{toggle(false);const b=document.getElementById("bScopes");if(b)b.classList.remove("on")};
 box.appendChild(xb);
 tmp=document.createElement("canvas");tmp.width=SW;tmp.height=SH;tx=tmp.getContext("2d",{willReadFrequently:true});
 wf=new Float32Array(SW*PH);pd=new Float32Array(SW*PH);vs=new Float32Array(PW*PH);hsR=new Float32Array(W);hsG=new Float32Array(W);hsB=new Float32Array(W);
 const st=document.getElementById("stage");if(st){st.style.position="relative";st.appendChild(box)}else document.body.appendChild(box);
 return box;
}
function lbl(t,x,y){ctx2.fillStyle="#8f9199";ctx2.font="10px system-ui,sans-serif";ctx2.textAlign="left";ctx2.fillText(t,x,y)}
function panel(x,y,w,h,title){
 ctx2.fillStyle="#111216";ctx2.fillRect(x,y,w,h);
 ctx2.strokeStyle="#2a2b30";ctx2.lineWidth=1;ctx2.strokeRect(x+.5,y+.5,w-1,h-1);
 lbl(title,x+5,y-3);
}
function clearAll(){wf.fill(0);pd.fill(0);vs.fill(0);hsR.fill(0);hsG.fill(0);hsB.fill(0)}
function readFrame(){
 const cv=document.getElementById("cv");if(!cv)return null;
 try{tx.clearRect(0,0,SW,SH);tx.drawImage(cv,0,0,SW,SH);return tx.getImageData(0,0,SW,SH).data}catch(e){return null}
}
function accum(d){
 clearAll();
 for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){
  const i=(y*SW+x)*4,r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,a=d[i+3]/255;
  if(a<.02)continue;
  const l=.2126*r+.7152*g+.0722*b;
  const py=Math.min(PH-1,Math.max(0,Math.round((1-l)*(PH-1))));
  wf[py*SW+x]+=1;
  const pw=Math.floor(SW/3),off=(x<pw?0:x<2*pw?1:2),cx0=off*pw+Math.floor((x%pw));
  const v=off===0?r:off===1?g:b;
  const p2=Math.min(PH-1,Math.max(0,Math.round((1-v)*(PH-1))));
  pd[p2*SW+Math.min(SW-1,cx0)]+=1;
  const cb=-.169*r-.331*g+.5*b,cr=.5*r-.419*g-.081*b;
  const vx=Math.round((PW-1)/2+cb*1.6*(PW-1)/2),vy=Math.round((PH-1)/2-cr*1.6*(PH-1)/2);
  if(vx>=0&&vx<PW&&vy>=0&&vy<PH)vs[vy*PW+vx]+=1;
  hsR[Math.min(W-1,Math.round(r*(W-1)))]+=1;
  hsG[Math.min(W-1,Math.round(g*(W-1)))]+=1;
  hsB[Math.min(W-1,Math.round(b*(W-1)))]+=1;
 }
}
function paint(){
 if(!ctx2)return;
 ctx2.clearRect(0,0,W,H);
 // waveform
 panel(4,22,PW-6,PH,"الموجة · سطوع");
 const img=ctx2.getImageData(4,22,PW-6,PH),a=img.data;
 for(let y=0;y<PH;y++)for(let x=0;x<SW&&x<PW-6;x++){
  const v=wf[y*SW+x];if(!v)continue;
  const k=Math.min(1,v*.5),p=((y)*(PW-6)+x)*4;
  a[p]=Math.round(120+135*k);a[p+1]=Math.round(220*k+40*k);a[p+2]=Math.round(150*k);a[p+3]=255;
 }
 ctx2.putImageData(img,4,22);
 // parade
 panel(PW+4,22,PW-6,PH,"باريد RGB");
 const im2=ctx2.getImageData(PW+4,22,PW-6,PH),b2=im2.data;
 for(let y=0;y<PH;y++)for(let x=0;x<SW&&x<PW-6;x++){
  const v=pd[y*SW+x];if(!v)continue;
  const p=(y*(PW-6)+x)*4,k=Math.min(1,v*.5),ch=Math.floor(x/(SW/3));
  b2[p]=ch===0?Math.round(255*k):0;b2[p+1]=ch===1?Math.round(255*k):0;b2[p+2]=ch===2?Math.round(255*k):0;b2[p+3]=255;
 }
 ctx2.putImageData(im2,PW+4,22);
 // vectorscope
 panel(4,PH+42,PW-6,PH,"فيكتورسكوب");
 ctx2.strokeStyle="#2a2b30";ctx2.beginPath();ctx2.arc(4+(PW-6)/2,PH+42+PH/2,PH*.44,0,7);ctx2.stroke();
 const im3=ctx2.getImageData(4,PH+42,PW-6,PH),b3=im3.data;
 for(let y=0;y<PH;y++)for(let x=0;x<PW-6&&x<PW;x++){
  const v=vs[y*PW+x];if(!v)continue;
  const p=(y*(PW-6)+x)*4,k=Math.min(1,v*.6);
  b3[p]=Math.round(90+165*k);b3[p+1]=Math.round(200*k);b3[p+2]=Math.round(230*k);b3[p+3]=255;
 }
 ctx2.putImageData(im3,4,PH+42);
 // histogram
 panel(PW+4,PH+42,PW-6,PH,"هيستوجرام");
 const im4=ctx2.getImageData(PW+4,PH+42,PW-6,PH),b4=im4.data,hw=PW-6;
 const sets=[hsR,hsG,hsB],cols=[[255,90,120],[90,220,150],[110,150,255]];
 let mx=1;for(const arr of sets)for(let i=0;i<W;i++)if(arr[i]>mx)mx=arr[i];
 for(let ch=0;ch<3;ch++){const arr=sets[ch];
  for(let x=0;x<hw;x++){
   const v=arr[Math.min(W-1,Math.round(x/hw*(W-1)))]/mx;
   const hgt=Math.round(Math.pow(v,.45)*PH);
   for(let y=0;y<hgt;y++){const p=((PH-1-y)*hw+x)*4;b4[p]=Math.min(255,b4[p]+cols[ch][0]/3);b4[p+1]=Math.min(255,b4[p+1]+cols[ch][1]/3);b4[p+2]=Math.min(255,b4[p+2]+cols[ch][2]/3);b4[p+3]=255}
  }}
 ctx2.putImageData(im4,PW+4,PH+42);
}
function tick(){
 if(!on)return;
 const d=readFrame();if(!d)return;
 accum(d);paint();
}
function toggle(force){
 ui();
 on=force===undefined?!on:!!force;
 box.style.display=on?"block":"none";
 if(on&&!raf)raf=setInterval(tick,120);
 if(!on&&raf){clearInterval(raf);raf=0}
 return on;
}
function mountBtn(){
 const ctl=document.getElementById("ctl");if(!ctl||document.getElementById("bScopes"))return;
 const b=document.createElement("button");b.id="bScopes";b.textContent="السكوبس";b.title="Waveform / Parade / Vectorscope / Histogram";
 b.onclick=()=>{const v=toggle();b.classList.toggle("on",v)};
 const fps=document.getElementById("fps");ctl.insertBefore(b,fps||null);
}
window.SCOPES={toggle,paint,accum,tick,ok:()=>true};
try{if(window.MODS)MODS.register("scopes",{label:"السكوبس",sleep:()=>{try{toggle(false)}catch(e){}}})}catch(e){}
addEventListener("load",()=>{try{mountBtn()}catch(e){}});
setTimeout(()=>{try{mountBtn()}catch(e){}},1500);
})();
;
/* ==== volband.js ==== */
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
;
/* ==== afxcopy.js ==== */
/* afxcopy.js — نسخ معالجة الصوت من كليب صوت ولصقها على كليب أو على كل كليبات الصوت.
   اللي بيتنسخ: EQ (منخفض/متوسط/عالي) + ضغط + صدى + مستوى الصوت + الكسب + البان.
   بعد اللصق بيتعمل حساب المعالجة من جديد على كل كليب، فالصوت بيتغيّر فعلًا مش الشكل بس. */
(function(){
 if(window.AFXCOPY)return;
 const pick=c=>{const p=(c&&c.p)||{};return {fx:JSON.parse(JSON.stringify(p.fx||{})),vol:p.vol,gain:p.gain,pan:p.pan}};
 const fxOn=o=>!!(o&&(o.low||o.mid||o.high||(o.comp>0)||(o.rev>0)));
 window.AFXCOPY={
  copy:function(c){
   if(!c||c.type!=="audio")return toast("اختار كليب صوت الأول");
   const src=pick(c);
   if(!fxOn(src.fx)&&src.vol==null&&src.gain==null&&src.pan==null)return toast("الكليب ده مفيهوش معالجة تنسخها");
   window.__afxClip=src;toast("اتنسخت معالجة الصوت ("+(fxOn(src.fx)?"EQ/ضغط/صدى":"مستوى")+")");return true;
  },
  paste:function(c,all){
   const src=window.__afxClip;
   if(!src)return toast("انسخ معالجة صوت الأول");
   const tg=all?S.clips.filter(x=>x.type==="audio"):[c].filter(x=>x&&x.type==="audio");
   if(!tg.length)return toast("مفيش كليبات صوت");
   try{snap()}catch(e){}
   tg.forEach(x=>{x.p=x.p||{};x.p.fx=JSON.parse(JSON.stringify(src.fx||{}));
    if(src.vol!=null)x.p.vol=src.vol;if(src.gain!=null)x.p.gain=src.gain;if(src.pan!=null)x.p.pan=src.pan;
    x._fxbuf=null;x._fxkey=null;
    try{if(typeof fxApply==="function")fxApply(x,true)}catch(e){}});
   try{S.dirty=true}catch(e){}
   buildTL();try{insp()}catch(e){};req();
   toast("معالجة الصوت اتطبقت على "+tg.length+" كليب");return true;
  }
 };
 /* إضافة بنود في قائمة الزر الأيمن على الكليبات */
 const _s=window.showCM;
 if(typeof _s==="function"&&!_s.__afxc){
  window.showCM=function(x,y,c){
   _s(x,y,c);
   try{
    if(!c||(c.type!=="audio"&&c.type!=="media"))return;
    const cm=document.getElementById("cm");if(!cm)return;
    const add=(l,f)=>{const b=document.createElement("button");b.innerHTML="<span>"+l+"</span>";
     b.onclick=()=>{try{hideCM()}catch(e){};f()};cm.insertBefore(b,cm.firstChild)};
    if(c.type==="audio")add("نسخ معالجة الصوت",()=>AFXCOPY.copy(c));
    if(window.__afxClip&&c.type==="audio"){add("لصق المعالجة هنا",()=>AFXCOPY.paste(c,false));add("لصق على كل كليبات الصوت",()=>AFXCOPY.paste(c,true))}
   }catch(e){}
  };
  window.showCM.__afxc=1;
 }
})();
;
/* ==== speedpanel.js ==== */
/* ==========================================================
   speedpanel.js — لوحة السرعة والتوقيت لكليب
   كليك يمين على كليب فيديو أو صوت → «السرعة والتوقيت…»
   اللوحة بتغيّر السرعة الحقيقية للكليب (c.p.speed) وتحافظ على نفس
   محتوى المصدر، فطول الكليب في التايم لاين بيتغيّر معاها فعلًا،
   والصوت بيتشغّل بنفس السرعة الجديدة في التشغيل والتصدير.
   Alt + سحب حرف الكليب = إعادة توقيت (retime) بنفس الحساب.
   ========================================================== */
(function(){
 const PR=[.25,.5,1,1.5,2,4];
 const num=v=>Math.round(v*100)/100;
 let box=null,cur=null,ref=null,chips=null,rst=null,retime=false,chipEl=null,cssDone=false;

 /* أقصى محتوى متاح من المصدر بعد نقطة البداية (ثانية) — أو null لو مش معروف */
 function limit(c){
  if(!c)return null;
  const in0=c.p.in||0;let d=null;
  if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO")d=c.el.duration;
  else if(c.type==="audio"&&c.buf)d=c.buf.duration;
  if(!d||!isFinite(d)||d<=0)return null;
  return Math.max(.1,d-in0);
 }

 function elOf(c){return document.querySelector('.clip[data-id="'+c.id+'"]')}

 function paint(){
  if(!box||!cur)return;
  const c=cur,sp=num(c.p.speed||1);
  const d=box.querySelector("#spdD"),s=box.querySelector("#spdS"),v=box.querySelector("#spdV"),r=box.querySelector("#spdR");
  if(d)d.textContent=c.dur.toFixed(2)+"ث";
  if(s)s.textContent=(c.dur*(c.p.speed||1)).toFixed(2)+"ث";
  if(v)v.textContent=sp+"×";
  if(r&&document.activeElement!==r)r.value=Math.min(4,Math.max(.25,sp));
  if(chips)for(const k in chips)chips[k].className="ds-btn "+(Math.abs(sp-+k)<.001?"pri":"gh");
  if(rst)rst.style.display=Math.abs(sp-1)<.001?"none":"";
 }

 /* setSpeed: بيحسب المدة من طول المصدر الأصلي، مش من المدة الحالية */
 function setSpeed(n,commit){
  const c=cur;if(!c||!ref)return;
  if(!ref.snapped){try{snap()}catch(e){};ref.snapped=true}
  const lim=limit(c);
  let nn=clamp(+n||1,.25,8);
  if(lim!=null&&ref.src/nn>lim)nn=clamp(ref.src/lim,.25,8);
  c.p.speed=num(nn);
  c.dur=Math.max(.1,ref.src/nn);
  if(c.start+c.dur>S.dur-1)S.dur=Math.ceil(c.start+c.dur+1);
  const e2=elOf(c);if(e2){e2.style.width=Math.max(14,c.dur*S.zoom)+"px";const b=e2.querySelector(".bdg2");if(b){}}
  paint();
  if(commit){try{buildTL()}catch(e){};try{insp()}catch(e){}}
  try{req()}catch(e){}
 }

 function close(){
  if(box){box.remove();box=null}
  cur=null;ref=null;chips=null;rst=null;
  document.removeEventListener("pointerdown",outside,true);
  document.removeEventListener("keydown",escKey,true);
  document.removeEventListener("scroll",onScroll,true);
 }
 function outside(e){if(box&&!box.contains(e.target))close()}
 function escKey(e){if(e.key==="Escape"){if(retime){e.preventDefault();e.stopPropagation();disarm();return}if(box){e.preventDefault();e.stopPropagation();close()}}}
 function onScroll(){if(box)close()}

 function open(c){
  if(!c)return;
  if(c.type!=="media"&&c.type!=="audio")return toast("السرعة والتوقيت للفيديو والصوت بس");
  close();
  cur=c;const sp=c.p.speed||1;ref={dur:c.dur,sp,src:c.dur*sp,snapped:false};
  const e0=elOf(c),r=e0?e0.getBoundingClientRect():null;
  const W=272;
  box=document.createElement("div");
  box.id="spdP";box.className="ds-card";
  box.style.cssText="position:fixed;z-index:62;width:"+W+"px;direction:rtl;padding:12px 12px 10px;margin:0;visibility:hidden";
  box.innerHTML=
   '<div class="ds-hd" style="margin:0 26px 8px 0"><span class="ds-ic">⏱</span><b>السرعة والتوقيت</b></div>'+
   '<div id="spdPre" style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:0 0 10px"></div>'+
   '<label class="ds-lab" style="display:flex;justify-content:space-between;align-items:center">سرعة مخصصة <b id="spdV" style="color:var(--tx)">1×</b></label>'+
   '<input id="spdR" type="range" min=".25" max="4" step=".05" value="1">'+
   '<div class="ds-lab" style="display:flex;justify-content:space-between"><span>مدة الكليب</span><b id="spdD" style="color:var(--tx)">0</b></div>'+
   '<div class="ds-lab" style="display:flex;justify-content:space-between"><span>محتوى المصدر المستخدم</span><b id="spdS" style="color:var(--tx)">0</b></div>'+
   '<div class="ds-acts" style="display:flex;gap:6px;margin-top:9px"><button class="ds-btn gh" id="spdRst" style="display:none">سرعة طبيعية (1×)</button><button class="ds-btn pri" id="spdArm">إعادة التوقيت بالسحب</button></div>'+
   '<p class="ds-lab" style="line-height:1.75;margin:9px 0 0">«إعادة التوقيت بالسحب» بيشغّل وضع مؤقت: بعدها اسحب حرف أي كليب فيديو أو صوت، والطول والسرعة بيتغيّروا مع بعض. السحب العادي من غير الوضع ده = قص من غير ما السرعة تتغيّر.</p>'+
   '<button id="spdX" title="قفل اللوحة" style="position:absolute;top:6px;left:6px;width:26px;height:26px;padding:0;line-height:1;font-size:15px">×</button>';
  document.body.appendChild(box);
  const pre=box.querySelector("#spdPre");chips={};
  PR.forEach(v=>{const b=document.createElement("button");b.style.cssText="padding:6px 4px;font-size:12px;width:100%";
   b.textContent=v+"×";b.title="سرعة "+v+"×";b.onclick=()=>{setSpeed(v,true)};pre.appendChild(b);chips[v]=b});
  rst=box.querySelector("#spdRst");
  rst.onclick=()=>setSpeed(1,true);
  const armB=box.querySelector("#spdArm");
  if(armB)armB.onclick=()=>{close();arm()};
  box.querySelector("#spdX").onclick=()=>close();
  const rng=box.querySelector("#spdR");
  rng.oninput=()=>setSpeed(+rng.value,false);
  rng.onchange=()=>setSpeed(+rng.value,true);
  paint();
  /* المكان: فوق الكليب لو فيه مساحة، وإلا تحته — بمقاس اللوحة الحقيقي بعد ما اتبنت */
  const bh=box.offsetHeight||240,bw=box.offsetWidth||W;
  let left=r?r.left+Math.min(20,Math.max(0,r.width/2-40)):innerWidth/2-bw/2;
  left=Math.max(8,Math.min(left,innerWidth-bw-8));
  let top=r?r.top-bh-10:120;
  if(top<54)top=Math.min(innerHeight-bh-8,(r?r.bottom+10:120));
  box.style.left=left+"px";box.style.top=Math.max(54,top)+"px";box.style.visibility="";
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",escKey,true);
  document.addEventListener("scroll",onScroll,true);
 }

 /* ---- وضع إعادة التوقيت (زي أداة Rate Stretch) ---- */
 function style(){
  if(cssDone)return;cssDone=true;
  const st=document.createElement("style");st.id="spdCss";
  st.textContent="#lanes.rtmode .clip .h{background:var(--ac)!important;width:7px!important;opacity:1!important;cursor:ew-resize!important}#lanes.rtmode .clip{cursor:ew-resize}";
  document.head.appendChild(st);
 }
 function chip(on){
  const ln=document.getElementById("lanes");
  if(!on){if(chipEl){chipEl.remove();chipEl=null}if(ln)ln.classList.remove("rtmode");return}
  if(ln)ln.classList.add("rtmode");
  if(chipEl)return;
  chipEl=document.createElement("div");chipEl.id="rtChip";
  chipEl.style.cssText="position:fixed;z-index:63;left:50%;transform:translateX(-50%);bottom:152px;display:flex;align-items:center;gap:8px;background:#14161ff2;border:1px solid var(--ac);border-radius:999px;padding:6px 8px 6px 12px;box-shadow:0 10px 30px #000b;direction:rtl;font-size:11.5px;font-weight:700;color:var(--tx);white-space:nowrap";
  chipEl.innerHTML="<span>وضع إعادة التوقيت شغال — اسحب حرف الكليب</span>";
  const b=document.createElement("button");b.textContent="إيقاف";b.style.cssText="padding:4px 10px;font-size:11.5px";
  b.onclick=()=>{disarm();try{toast("وضع إعادة التوقيت اتوقف")}catch(e){}};
  chipEl.appendChild(b);document.body.appendChild(chipEl);
 }
 function arm(){style();retime=true;chip(true);try{toast("اسحب حرف أي كليب فيديو أو صوت — الطول والسرعة بيتغيّروا مع بعض")}catch(e){}}
 function disarm(){retime=false;chip(false)}

 window.SPEEDP={open,close,limit,arm,disarm,get retime(){return retime},get current(){return cur}};
})();
;
/* ==== fxpick.js ==== */
/* ==========================================================
   fxpick.js — أيقونة المؤثرات على الكليب + قائمة اختيار + ميني بانل
   دوس على أيقونة FX اللي على الكليب:
   • لو الكليب عليه مؤثرات → ميني بانل صغير فوق الكليب بيوريك المؤثرات
     الشغالة، ولكل واحد «إعدادات» (بتفتح لوحة إعداداته الحقيقية) و«شيل».
   • لو مفيهوش → بتفتح قائمة الاختيار على طول.
   كل المؤثرات دي موجودة أصلًا في البرنامج وبتتطبق بنفس كودها (FXMENU)،
   مفيش نسخة تانية من أي مؤثر هنا.
   ========================================================== */
(function(){
 if(window.FXPICK)return;
 const OKT=c=>["text","shape","media","bg"].includes(c.type);
 const elOf=c=>document.querySelector('.clip[data-id="'+c.id+'"]');
 let pick=null,mini=null,cur=null;
 const css=document.createElement("style");css.id="fxPickCss";
 css.textContent="#lanes .clip .fxb{position:absolute;top:2px;left:2px;z-index:6;display:flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:5px;background:#0009;border:1px solid #ffffff2e;cursor:pointer;opacity:.9}"+
  "#lanes .clip .fxb:hover{opacity:1;border-color:var(--ac)}"+
  "#lanes .clip .fxb svg{width:13px;height:13px;display:block}"+
  "#lanes .clip .fxb.on{border-color:var(--ac);background:#ff7ab633}";
 document.head.appendChild(css);

 function labelOf(c){try{return label(c)}catch(e){return "العنصر"}}
 function nameOf(o,k){return (o&&(o.n||o[0]))||k}

 /* ---------- المؤثرات الشغالة على الكليب ---------- */
 function active(c){
  const L=[];
  if(c.filt&&c.filt!=="none")L.push({k:"filt",n:"فلتر: "+nameOf(typeof FILT!=="undefined"?FILT[c.filt]:null,c.filt),set:()=>FXMENU.applyFilt(c,c.filt),del:()=>{c.filt="none"}});
  const E=c.p&&c.p.efx||{};
  for(const k in E){if(!E[k]||!E[k].on)continue;
   L.push({k:"efx-"+k,n:nameOf(EFX.SPEC[k],k),set:()=>FXMENU.applyEfx(c,k),del:()=>{E[k].on=false}})}
  if(c.trIn&&c.trIn!=="none")L.push({k:"trIn",n:"دخول: "+nameOf(TRANS[c.trIn],c.trIn),set:()=>FXMENU.applyTr(c,"trIn",c.trIn),del:()=>{c.trIn="none"}});
  if(c.trOut&&c.trOut!=="none")L.push({k:"trOut",n:"خروج: "+nameOf(TRANS[c.trOut],c.trOut),set:()=>FXMENU.applyTr(c,"trOut",c.trOut),del:()=>{c.trOut="none"}});
  if(c.p&&c.p.anim&&c.p.anim!=="none")L.push({k:"anim",n:"حركة نص: "+nameOf(TANIM[c.p.anim],c.p.anim),set:()=>FXMENU.applyTA(c,"anim",c.p.anim),del:()=>{c.p.anim="none"}});
  if(c.p&&c.p.animOut&&c.p.animOut!=="none")L.push({k:"animOut",n:"خروج نص: "+nameOf(TANIM[c.p.animOut],c.p.animOut),set:()=>FXMENU.applyTA(c,"animOut",c.p.animOut),del:()=>{c.p.animOut="none"}});
  if(c.p&&c.p.a12&&c.p.a12.k&&window.A12&&A12.PRE[c.p.a12.k])L.push({k:"a12",n:"حركة: "+nameOf(A12.PRE[c.p.a12.k],c.p.a12.k),set:()=>FXMENU.applyA12(c,c.p.a12.k),del:()=>{delete c.p.a12}});
  return L;
 }

 /* ---------- مكان اللوحة: فوق الكليب ---------- */
 function place(box,c){
  const el=elOf(c),r=el?el.getBoundingClientRect():null;
  const bh=box.offsetHeight||200,bw=box.offsetWidth||240;
  let left=r?r.left+Math.min(20,Math.max(0,r.width/2-40)):innerWidth/2-bw/2;
  left=Math.max(8,Math.min(left,innerWidth-bw-8));
  let top=r?r.top-bh-10:120;
  if(top<54)top=Math.min(innerHeight-bh-8,(r?r.bottom+10:120));
  box.style.left=left+"px";box.style.top=Math.max(54,top)+"px";box.style.visibility="";
 }

 function closeAll(){
  if(pick){pick.remove();pick=null}
  if(mini){mini.remove();mini=null}
  document.removeEventListener("pointerdown",outside,true);
  document.removeEventListener("keydown",esc,true);
  document.removeEventListener("scroll",scrolled,true);
 }
 function outside(e){
  if(pick&&pick.contains(e.target))return;
  if(mini&&mini.contains(e.target))return;
  closeAll();
 }
 function esc(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeAll()}}
 function scrolled(){closeAll()}
 function watch(){
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",esc,true);
  document.addEventListener("scroll",scrolled,true);
 }

 /* ---------- الميني بانل ---------- */
 function openMini(c){
  if(!c)return;
  const keep=cur;closeAll();cur=c;
  const L=active(c);
  mini=document.createElement("div");mini.id="fxMini";mini.className="ds-card";
  mini.style.cssText="position:fixed;z-index:62;width:242px;direction:rtl;padding:10px 10px 8px;margin:0;visibility:hidden";
  mini.innerHTML='<div class="ds-hd" style="margin:0 24px 6px 0"><span class="ds-ic">✦</span><b>مؤثرات الكليب</b></div>'+
   '<div id="fxRows" style="display:flex;flex-direction:column;gap:5px;max-height:190px;overflow:auto"></div>'+
   '<button class="ds-btn pri" id="fxAdd" style="width:100%;margin-top:8px;padding:7px 6px;font-size:12px">+ ضيف مؤثر</button>'+
   '<button id="fxMiniX" title="قفل" style="position:absolute;top:6px;left:6px;width:24px;height:24px;padding:0;line-height:1;font-size:14px">×</button>';
  document.body.appendChild(mini);
  const rows=mini.querySelector("#fxRows");
  if(!L.length)rows.innerHTML='<div class="ds-lab" style="margin:0">مفيش مؤثرات على الكليب ده لسه.</div>';
  L.forEach(it=>{
   const r=document.createElement("div");
   r.style.cssText="display:flex;align-items:center;gap:4px;background:var(--p2);border:1px solid var(--ln);border-radius:8px;padding:4px 6px";
   const s=document.createElement("span");s.textContent=it.n;s.style.cssText="flex:1;font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
   const b1=document.createElement("button");b1.textContent="إعدادات";b1.style.cssText="padding:3px 7px;font-size:10.5px";
   b1.onclick=()=>{const cc=cur;closeAll();it.set();if(cc){/* اللوحة بتاعت الإعدادات مفتوحة دلوقتي */}};
   const b2=document.createElement("button");b2.textContent="شيل";b2.style.cssText="padding:3px 7px;font-size:10.5px";
   b2.onclick=()=>{snap();it.del();req();try{insp()}catch(e){}buildTL();openMini(c);toast("المؤثر اتشال")};
   r.appendChild(s);r.appendChild(b1);r.appendChild(b2);rows.appendChild(r)});
  mini.querySelector("#fxAdd").onclick=()=>{openPicker(c)};
  mini.querySelector("#fxMiniX").onclick=()=>closeAll();
  place(mini,c);watch();
  if(keep&&keep!==c)return;
 }

 /* ---------- قائمة الاختيار ---------- */
 function chip(parent,text,fn){
  const b=document.createElement("button");b.className="ds-btn gh";b.textContent=text;
  b.style.cssText="padding:6px 4px;font-size:11.5px;width:100%";
  b.onclick=()=>{const c=cur;closeAll();try{fn()}catch(e){}
   const P=document.getElementById("fxPanel");if(P)P.style.display="none";
   try{insp()}catch(e){}try{buildTL()}catch(e){}
   openMini(c);};
  parent.appendChild(b);return b;
 }
 function sec(parent,t){
  const d=document.createElement("div");d.textContent=t;
  d.style.cssText="grid-column:1/-1;font-size:10.5px;color:var(--mu);font-weight:800;margin:6px 0 1px";
  parent.appendChild(d);
 }
 function openPicker(c){
  if(!c)return;
  if(pick){pick.remove();pick=null}
  cur=c;
  const wasMini=!!mini;if(mini){mini.remove();mini=null}
  pick=document.createElement("div");pick.id="fxPick";pick.className="ds-card";
  pick.style.cssText="position:fixed;z-index:63;width:268px;direction:rtl;padding:10px;margin:0;visibility:hidden";
  pick.innerHTML='<div class="ds-hd" style="margin:0 24px 6px 0"><span class="ds-ic">✦</span><b>اختار مؤثر</b></div>'+
   '<div id="fxGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:300px;overflow:auto"></div>'+
   '<button id="fxPickX" title="قفل" style="position:absolute;top:6px;left:6px;width:24px;height:24px;padding:0;line-height:1;font-size:14px">×</button>';
  document.body.appendChild(pick);
  const g=pick.querySelector("#fxGrid");
  if(typeof FILT!=="undefined"){sec(g,"فلاتر لون");for(const k in FILT){if(k==="none")continue;chip(g,FILT[k][0],()=>FXMENU.applyFilt(c,k))}}
  if(window.EFX&&EFX.SPEC){sec(g,"مؤثرات على العنصر");for(const k in EFX.SPEC)chip(g,EFX.SPEC[k].n,()=>FXMENU.applyEfx(c,k))}
  if(typeof TRANS!=="undefined"){
   sec(g,"انتقال دخول");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;chip(g,nameOf(TRANS[k],k),()=>FXMENU.applyTr(c,"trIn",k))}
   sec(g,"انتقال خروج");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;chip(g,nameOf(TRANS[k],k),()=>FXMENU.applyTr(c,"trOut",k))}}
  if(c.type==="text"&&typeof TANIM==="object"){
   sec(g,"حركة نص (دخول)");for(const k in TANIM){if(k==="none")continue;chip(g,nameOf(TANIM[k],k),()=>FXMENU.applyTA(c,"anim",k))}
   sec(g,"حركة نص (خروج)");for(const k in TANIM){if(k==="none")continue;chip(g,nameOf(TANIM[k],k),()=>FXMENU.applyTA(c,"animOut",k))}}
  if(window.A12&&A12.PRE&&FXMENU.applyA12){sec(g,"حركة بمبادئ الأنيمشن");for(const k in A12.PRE)chip(g,A12.PRE[k].n,()=>FXMENU.applyA12(c,k))}
  pick.querySelector("#fxPickX").onclick=()=>{closeAll()};
  place(pick,c);watch();
  if(wasMini)return;
 }

 /* ---------- أيقونة FX على الكليب ---------- */
 document.addEventListener("pointerdown",e=>{
  const b=e.target.closest&&e.target.closest(".fxb");if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  try{hideCM()}catch(_e){}
  const c=S.clips.find(x=>x.id==+b.dataset.id);if(!c||!OKT(c))return;
  if(!window.FXMENU){try{toast("قائمة المؤثرات مش جاهزة")}catch(_e){}return}
  if(active(c).length)openMini(c);else openPicker(c);
 },true);

 window.FXPICK={openPicker,openMini,active,close:closeAll};
})();
;
/* ==== hslsec.js ==== */
/* ==========================================================
   hslsec.js — تصحيح ثانوي HSL (Secondary)
   بيعدّل نطاق لون معيّن بس (هيو/تشبع/سطوع) من غير ما يلمس باقي الصورة،
   وبيديك معاينة ماسك حقيقية تشوف بيها النطاق اللي اتحدد.
   بيشتغل على أي كليب (فيديو/صورة/خلفية/نص/شكل) من غير ما يغيّر أي أداة تانية:
   بيلفّ drawClip وبيشتغل بس لما التصحيح الثانوي متشغّل على الكليب.
   الإعدادات بتتخزن جوه الكليب (c.sec) فبتتحفظ مع المشروع والأوتوسيف.
   ========================================================== */
(function(){
 if(window.HSLSEC||typeof drawClip!=="function")return;
 const css=document.createElement("style");css.id="hslCss";
 css.textContent="#hslsec .hslr{display:flex!important;flex-direction:row!important;justify-content:space-between;align-items:center;font-size:11px;color:var(--mu);margin:8px 0 3px}"+
  "#hslsec .hslr span{display:inline-block!important;color:var(--mu)}"+
  "#hslsec .hslr b{display:inline-block!important;color:var(--tx);font-weight:800;font-size:12px}";
 document.head.appendChild(css);
 const DEF={on:false,h0:195,h1:255,s0:.15,s1:1,l0:0,l1:1,soft:.12,sa:1.4,ex:1,hd:0,show:false};
 const norm=v=>Object.assign({},DEF,v||{});
 const pool=[];

 const orig=drawClip;
 /* الرسم: الكليب بيترسم كامل الجودة، وبعدها نسخة مصحّحة بتتحسب على مقاس صغير
    (عشان السرعة على الأجهزة الضعيفة) وبتتركّب فوق الأصل بحدود ناعمة.
    النتيجة: النطاق المختار بس هو اللي بيتغيّر، والتصحيح بيتحفظ مع الكليب. */
 drawClip=function(ctx,c,t,w,h,dt){
  const sc=c&&c.sec;
  if(!sc||!sc.on||!(w>0)||!(h>0))return orig.apply(this,arguments);
  if(c.p&&c.p.bm)return orig.apply(this,arguments); /* البليند مود بيتم على الطبقة نفسها — التصحيح الثانوي بيقف هنا بدل ما يكسره */
  const P=norm(sc);
  const W=Math.max(2,Math.round(w)),H=Math.max(2,Math.round(h));
  const k=Math.min(1,360/Math.max(W,H)),mw=Math.max(2,Math.round(W*k)),mh=Math.max(2,Math.round(H*k));
  while(pool.length<1)pool.push(document.createElement("canvas"));
  const M=pool[0];
  if(M.width!==mw)M.width=mw;if(M.height!==mh)M.height=mh;
  const mx=M.getContext("2d");
  if(!mx)return orig.apply(this,arguments);
  mx.setTransform(1,0,0,1,0,0);mx.globalAlpha=1;mx.globalCompositeOperation="source-over";mx.filter="none";mx.clearRect(0,0,mw,mh);
  /* الكليب بيترسم على مقاس صغير مرة واحدة، والتصحيح والماسك بيتحسبوا عليه،
     وبعدين بيتكبّروا فوق الفريم بحدود ناعمة. مفيش نسخة كاملة الجودة من الكليب
     عشان السرعة تفضل كويسة على الأجهزة الضعيفة. */
  mx.setTransform(k,0,0,k,0,0);
  try{orig.call(this,mx,c,t,w,h,dt)}catch(e){return orig.apply(this,arguments)}
  mx.setTransform(1,0,0,1,0,0);
  let img;try{img=mx.getImageData(0,0,mw,mh)}catch(e){return orig.apply(this,arguments)}
  const d=img.data;
  const hA=P.h0,hB=P.h0>P.h1?P.h0+.5:P.h1;
  const sA=P.s0,sB=P.s0+.02>P.s1?P.s0+.02:P.s1;
  const lA=P.l0,lB=P.l0+.02>P.l1?P.l0+.02:P.l1;
  const hs=P.soft*70>.01?P.soft*70:.01, ss=P.soft*.7>.001?P.soft*.7:.001, ls=ss;
  const sa=P.sa==null?1:+P.sa, ex=P.ex==null?1:+P.ex, show=!!P.show;
  for(let i=0;i<d.length;i+=4){
   const a0=d[i+3];
   if(a0<2){d[i+3]=0;continue}
   const r=d[i],g=d[i+1],b=d[i+2];
   let mxv=r, mnv=r;
   if(g>mxv)mxv=g; if(b>mxv)mxv=b;
   if(g<mnv)mnv=g; if(b<mnv)mnv=b;
   const dif=mxv-mnv;
   if(!dif){d[i+3]=0;continue}
   const l=(mxv+mnv)/510;
   const st=l>.5?dif/(510-mxv-mnv):dif/(mxv+mnv);
   const dr=(mxv-r)/dif,dg=(mxv-g)/dif,db=(mxv-b)/dif;
   let hu=mxv===r?db-dg:(mxv===g?2+dr-db:4+dg-dr);
   hu*=60;if(hu<0)hu+=360;
   let m=1;
   if(hu<hA)m=hu<=hA-hs?0:1-(hA-hu)/hs;
   else if(hu>hB)m=hu>=hB+hs?0:1-(hu-hB)/hs;
   if(m<=0){d[i+3]=0;continue}
   if(st<sA){m*=st<=sA-ss?0:1-(sA-st)/ss}
   else if(st>sB){m*=st>=sB+ss?0:1-(st-sB)/ss}
   if(m<=0){d[i+3]=0;continue}
   if(l<lA){m*=l<=lA-ls?0:1-(lA-l)/ls}
   else if(l>lB){m*=l>=lB+ls?0:1-(l-lB)/ls}
   if(m<=0){d[i+3]=0;continue}
   const al=Math.round(a0*(m>1?1:m));
   if(show){d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=al;continue}
   const y=.299*r+.587*g+.114*b;
   let rr=y+(r-y)*sa, gg=y+(g-y)*sa, bb=y+(b-y)*sa;
   if(ex!==1){rr*=ex;gg*=ex;bb*=ex}
   d[i]=rr<0?0:rr>255?255:rr;
   d[i+1]=gg<0?0:gg>255?255:gg;
   d[i+2]=bb<0?0:bb>255?255:bb;
   d[i+3]=al;
  }
  try{mx.putImageData(img,0,0)}catch(e){return orig.apply(this,arguments)}
  /* الكليب الأصلي بيترسم الأول بجودة كاملة، وبعدها النسخة المصحّحة بتتركّب فوقه.
     قبل كده ما كانش بيترسم خالص، فالبكسلات اللي برّه النطاق كانت بتطلع شفافة
     (الماسك بيحط ألفا 0) — يعني تفعيل التصحيح كان بيمسح الكليب كله ما عدا شريحة لون واحدة.
     ده كان بيخالف وصف الأداة نفسه إن باقي الصورة ما بتتغيّرش. */
  try{orig.call(this,ctx,c,t,w,h,dt)}catch(e){}
  ctx.save();
  try{ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="low";ctx.drawImage(M,0,0,w,h)}catch(e){}
  ctx.restore();
 };

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof insp!=="function"||insp.__hsl)return;
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
   let c=null;try{c=sel()}catch(e){}
   if(!c||c.type==="audio"||c.type==="fx")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#hslsec"))return;
   const P=norm(c.sec);
   const row=(id,lab,min,max,step,val)=>`<div class="hslr"><span>${lab}</span><b id="${id}v">${(+val).toFixed(2)}</b></div><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
   el.insertAdjacentHTML("beforeend",
    '<div id="hslsec" class="ds-card" style="margin-top:8px"><div class="ds-hd" style="margin-bottom:6px"><span class="ds-ic">◑</span><b>تصحيح ثانوي HSL</b><span class="ds-badge">نطاق لون معيّن</span></div>'+
    '<div style="display:flex;align-items:center;gap:6px;font-size:12px"><input id="hslOn" type="checkbox" '+(P.on?"checked":"")+' style="width:auto"><span>تشغيل التصحيح الثانوي</span></div>'+
    row("hslH0","بداية الهيو °",0,359,1,P.h0)+row("hslH1","نهاية الهيو °",1,360,1,P.h1)+
    row("hslS0","أقل تشبع",0,1,.01,P.s0)+row("hslL0","أقل سطوع",0,1,.01,P.l0)+row("hslL1","أعلى سطوع",0,1,.01,P.l1)+
    row("hslSoft","نعومة الحواف",0,.5,.01,P.soft)+
    row("hslSa","تشبع النطاق",0,2.5,.02,P.sa)+row("hslEx","تعريض النطاق",.4,2,.02,P.ex)+row("hslHd","تدوير الهيو °",-60,60,1,P.hd)+
    '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px"><input id="hslShow" type="checkbox" '+(P.show?"checked":"")+' style="width:auto"><span>شوف الماسك (أبيض = النطاق المحدد)</span></div>'+
    '<p class="ds-lab" style="line-height:1.7;margin:6px 0 0">التصحيح بيتطبق على النطاق المحدد بس، وباقي الصورة ما بتتغيّرش. الإعدادات بتتحفظ مع الكليب في المشروع.</p>'+
    (c.p&&c.p.bm?'<p class="ds-lab" style="color:var(--ds-warn);line-height:1.7;margin:6px 0 0">الكليب ده عليه بليند مود، والتصحيح الثانوي مش بيشتغل معاه (البليند بيتم على الطبقة كلها).</p>':'')+
    '</div>');
   const set=()=>{const q=norm(c.sec);
    q.on=el.querySelector("#hslOn").checked;q.show=el.querySelector("#hslShow").checked;
    [["hslH0","h0"],["hslH1","h1"],["hslS0","s0"],["hslL0","l0"],["hslL1","l1"],["hslSoft","soft"],["hslSa","sa"],["hslEx","ex"],["hslHd","hd"]].forEach(([id,k])=>{
     const v=+el.querySelector("#"+id).value;q[k]=v;const b=el.querySelector("#"+id+"v");if(b)b.textContent=v.toFixed(2)});
    if(q.h1<=q.h0)q.h1=q.h0+1;
    c.sec=q;req()};
   let once=false;
   const onIn=()=>{if(!once){once=true;snap()}set()};
   el.querySelectorAll("#hslsec input").forEach(i=>{
    i.addEventListener("input",onIn);
    if(i.type==="checkbox")i.addEventListener("change",()=>{once=false;onIn()});
   });
  });
  insp.__hsl=1;window.insp=insp;
 }

 try{ui()}catch(e){console.error("hslsec ui",e)}
 window.HSLSEC={DEF,norm};
 try{addEventListener("load",()=>{try{MODS.register("hslsec",{label:"تصحيح ثانوي HSL"})}catch(e){}})}catch(e){}
})();
;
/* ==== tonemap.js ==== */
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
;
/* ==== codeanim.js ==== */
/* ==========================================================
   codeanim.js — كود حركة بيتطبّق على العنصر بجد
   تكتب كود JavaScript بنفسك (أو تكتب أمر بالعربي والبرنامج يحوّله كود)،
   والكود بيشتغل على الكليب في المعاينة وفي التصدير بنفس المسار — مش أوفرلاي ولا معاينة وهمية.
   الكود بيترجّع كائن فيه: dx, dy (نسبة من عرض/طول الكادر)، scale، rot (راديان)، alpha.
   بيتخزن جوه الكليب (c.ca) فبيتحفظ مع المشروع والأوتوسيف.
   ========================================================== */
(function(){
 if(window.CODEANIM||typeof drawClip!=="function")return;
 const orig=drawClip;
 const cache=new Map(); /* كود → دالة مترجمة */

 function compile(code){return new Function("t","dur","w","h","p",'"use strict";\n'+code)}

 /* ===== ثقة الكود =====
    الكود اللي بيتكتب في المحرر هنا بيتوثّق تلقائيًا (المستخدم كتبه بنفسه).
    الكود اللي بييجي مع ملف مشروع (مشروع حد تاني) مش بيتنفّذ غير لما المستخدم
    يوافق عليه مرة واحدة، وبعد كده بنحفظ بصمته (hash) فمش بيسأل تاني.
    من غير البوابة دي، فتح ملف مشروع كان بيشغّل أي كود JavaScript جواه. */
 const TRUST_KEY="goby.caTrust";
 function caHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)+"."+s.length}
 function caList(){try{return JSON.parse(localStorage.getItem(TRUST_KEY)||"[]")||[]}catch(e){return []}}
 function caTrusted(code){try{return caList().indexOf(caHash(code))>=0}catch(e){return false}}
 function caTrust(code){try{const a=caList(),h=caHash(code);if(a.indexOf(h)<0){a.push(h);if(a.length>300)a=a.slice(-300);localStorage.setItem(TRUST_KEY,JSON.stringify(a))}cache.delete(code)}catch(e){}}

 /* بوابة على فتح المشروع: لو فيه كود مش موثوق، بنسأل قبل ما يتنفّذ */
 function caCheckProject(){
  const SC=window.S||window.__S; /* app.js بيعرّف S كـ let، فمش على window — __S هو نفس المرجع */
  const bad=((SC&&SC.clips)||[]).filter(c=>c.ca&&c.ca.code&&c.ca.on&&!caTrusted(c.ca.code));
  if(!bad.length)return 0;
  const old=document.getElementById("caGate");if(old)old.remove();
  const bar=document.createElement("div");bar.id="caGate";
  bar.style.cssText="position:fixed;inset:auto 12px 12px 12px;z-index:9999;background:#1a1d26;border:1px solid #f0a33c88;border-radius:12px;padding:10px 12px;direction:rtl;color:#e6e8ee;font:600 12.5px/1.7 Cairo,system-ui;box-shadow:0 10px 40px #000b;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
  const sp=document.createElement("span");sp.style.flex="1";
  sp.textContent="المشروع ده فيه كود حركة ("+bad.length+" عنصر) بيتشغّل جوه البرنامج. شغّله بس لو المشروع من مصدر تثق فيه.";
  const b1=document.createElement("button");b1.className="ds-btn pri";b1.textContent="شغّل الكود";
  b1.onclick=function(){bad.forEach(c=>caTrust(c.ca.code));bar.remove();try{req()}catch(e){}};
  const b2=document.createElement("button");b2.className="ds-btn";b2.textContent="من غير كود";
  b2.onclick=function(){bad.forEach(c=>{c.ca.on=false});bar.remove();try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}};
  bar.appendChild(sp);bar.appendChild(b1);bar.appendChild(b2);document.body.appendChild(bar);
  return bad.length;
 }
 window.CA={trust:caTrust,trusted:caTrusted,hash:caHash,checkProject:caCheckProject};
 /* مصدر الكود الشغّال على الكليب: معاينة مؤقتة (window.__caPrev) أو الكود المحفوظ */
 function srcOf(c){
  const pv=window.__caPrev;
  if(pv&&pv.id===c.id&&pv.code)return {code:pv.code,tmp:true};
  if(c.ca&&c.ca.on&&c.ca.code)return {code:c.ca.code,tmp:false};
  return null;
 }
 function fnFor(code){
  if(cache.size>60)cache.clear();
  let r=cache.get(code);
  if(!r){
   if(!caTrusted(code))r={fn:null,err:"",blocked:true}; /* كود من ملف مشروع — مستني موافقة المستخدم */
   else{r={fn:null,err:""};try{r.fn=compile(code)}catch(e){r.err="خطأ في الكود: "+((e&&e.message)||e)}}
   cache.set(code,r)
  }
  return r;
 }
 function xf(c,src,t,w,h){
  const r=fnFor(src.code);
  if(!r.fn){
   if(r.blocked)return null;
   if(!src.tmp&&c.ca&&c.ca.err!==r.err){c.ca.err=r.err;try{req()}catch(_e){}}
   return null;
  }
  if(!src.tmp&&c.ca&&c.ca.err){c.ca.err=""}
  let o;
  try{o=r.fn(t,c.dur||1,w,h,c.p||{})}catch(e){
   const m="خطأ وقت التشغيل: "+((e&&e.message)||e);
   if(!src.tmp&&c.ca&&c.ca.err!==m){c.ca.err=m;try{req()}catch(_e){}}
   return null;
  }
  if(!o||typeof o!=="object")return null;
  return o;
 }

 /* الرسم: بنلفّ drawClip. لو الكليب عليه كود حركة شغّال، بنطبّق التحويل حوالين مركز العنصر
    قبل ما الكليب يترسم، فالكود بيمشي في المعاينة والتصدير ومخططات الطبقات بنفس الطريقة. */
 drawClip=function(ctx,c,t,w,h,dt){
  if(!c||!(w>0)||!(h>0))return orig.apply(this,arguments);
  const src=srcOf(c);
  if(!src)return orig.apply(this,arguments);
  const lt=t-c.start;
  const o=xf(c,src,lt,w,h);
  if(!o)return orig.apply(this,arguments);
  let dx=(+o.dx||0)*w, dy=(+o.dy||0)*h, sc=o.scale==null?1:+o.scale, rot=+o.rot||0, al=o.alpha==null?1:+o.alpha;
  if(!isFinite(dx))dx=0;if(!isFinite(dy))dy=0;if(!isFinite(sc)||sc===0)sc=1;if(!isFinite(rot))rot=0;if(!isFinite(al))al=1;
  if(al<0)al=0;if(al>1)al=1;
  if(!dx&&!dy&&sc===1&&!rot&&al===1)return orig.apply(this,arguments);
  const ml=c.type==="media"||c.type==="bg";
  const cx=ml?w/2:((c.p&&c.p.x!=null?c.p.x:.5)*w), cy=ml?h/2:((c.p&&c.p.y!=null?c.p.y:.5)*h);
  let hadOp=false,oldOp=null;
  if(al!==1&&c.p){hadOp=true;oldOp=c.p.op;c.p.op=(oldOp==null?1:+oldOp)*al}
  ctx.save();
  ctx.translate(dx,dy);
  if(sc!==1||rot){ctx.translate(cx,cy);if(rot)ctx.rotate(rot);if(sc!==1)ctx.scale(sc,sc);ctx.translate(-cx,-cy)}
  try{orig.call(this,ctx,c,t,w,h,dt)}finally{ctx.restore();if(hadOp)c.p.op=oldOp}
 };

 /* ============ أمر عربي → كود فعلي ============ */
 const AR="٠١٢٣٤٥٦٧٨٩";
 const toEn=s=>String(s).replace(/[٠-٩]/g,d=>String(AR.indexOf(d))).replace(/٫/g,".");
 const has=(s,...w)=>w.some(x=>s.includes(x));

 function gen(txt){
  let s=toEn(String(txt||"")).replace(/[\u064B-\u0652\u0640]/g,"")
   .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
   .replace(/\s+/g," ").trim();
  if(!s)return {err:"اكتب أمر الأول، مثال: دخل من الشمال في ثانية"};
  let D=0.8;
  const dm=s.match(/([0-9]+(?:\.[0-9]+)?)\s*(ثانية|ثانيه|ثواني|ثوانى|ث)\b/);
  if(dm){const v=parseFloat(dm[1]);if(isFinite(v)&&v>0)D=Math.min(10,Math.max(.1,v))}
  else if(/نص\s*(ثانية|ثانيه)/.test(s))D=0.5;
  else if(/ربع\s*(ثانية|ثانيه)/.test(s))D=0.25;
  const names=[],vars=[],E={dx:"0",dy:"0",scale:"1",rot:"0",alpha:"1"};
  const needK=()=>{if(!vars.some(v=>v.includes("const k ="))){vars.push("const k = 1 - Math.pow(1 - Math.min(1, t / D), 3);   // منحنى حركة هادي (ease-out)")}};
  const needE=()=>{if(!vars.some(v=>v.includes("const e ="))){vars.push("const e = Math.min(1, Math.max(0, (dur - t) / D));   // نهاية الكليب")}};
  const moveVerb=has(s,"حرك","حرّك","تحريك","اتحرك","حركه","حركة");
  if(moveVerb&&has(s,"فوق","أعلى","اعلى","لفوق")){const kk="const kk = Math.min(1, t / D);";vars.push(kk);E.dy="-0.3 * kk";names.push("تحريك لفوق")}
  else if(moveVerb&&has(s,"تحت","أسفل","اسفل","لتحت")){const kk="const kk = Math.min(1, t / D);";vars.push(kk);E.dy="0.3 * kk";names.push("تحريك لتحت")}
  else if(moveVerb&&has(s,"شمال","يسار","لشمال","ليسار")){const kk="const kk = Math.min(1, t / D);";vars.push(kk);E.dx="-0.3 * kk";names.push("تحريك للشمال")}
  else if(moveVerb&&has(s,"يمين","يمنة","ليمين")){const kk="const kk = Math.min(1, t / D);";vars.push(kk);E.dx="0.3 * kk";names.push("تحريك لليمين")}
  if(!moveVerb&&has(s,"شمال","يسار","شمالك","يسرك")){needK();E.dx="-(1 - k)";names.push("دخل من الشمال")}
  else if(has(s,"يمين","يمنة","يمينك")){needK();E.dx="(1 - k)";names.push("دخل من اليمين")}
  if(!moveVerb&&has(s,"فوق","أعلى","اعلى","الاعلى","الأعلى","فوقاني","لفوق")){needK();E.dy="-(1 - k)";names.push("نزل من فوق")}
  if(!moveVerb&&has(s,"تحت","أسفل","اسفل","الأسفل","تحتاني","لتحت")){needK();E.dy="(1 - k)";names.push("طلع من تحت")}
  if(has(s,"تكبير","زوم","كبر","قرب")){needK();E.scale="0.6 + 0.4 * k";names.push("تكبير")}
  else if(has(s,"تصغير","صغر","بعد")){needK();E.scale="1.4 - 0.4 * k";names.push("تصغير")}
  if(has(s,"نبض","نبضة","دقة")){E.scale="1 + 0.08 * Math.sin(t * 6.283)";names.push("نبض")}
  if(has(s,"اهتزاز","اهتز","رجفة","رعشة")){E.dx="Math.sin(t * 47) * 0.012";E.dy="Math.cos(t * 39) * 0.01";names.push("اهتزاز")}
  if(has(s,"ارتداد","ارتد","بانس","bounce")){E.dy="-(Math.abs(Math.sin(t * 5)) * 0.06)";names.push("ارتداد")}
  if(has(s,"تفجير","تدمير","انفجار","يتدمر","يتفجر","دمر","دمره","فجر","تفرط")){
   const kk="const kk = Math.min(1, t / D);";
   vars.push(kk);E.scale="1 + 0.9 * kk";E.alpha="1 - kk";E.rot="kk * 0.5";names.push("تدمير/تفجير")
  }
  if(has(s,"تجميع","يتجمع","يتلم","جمّع","جمع","لمّ","لمه","لمهم")){
   const kk="const kk = Math.min(1, t / D);";
   vars.push(kk);E.scale="1.9 - 0.9 * kk";E.alpha="kk";names.push("تجميع")
  }
  if(has(s,"ضوء","اضاءه","إضاءة","فلاش","وميض","يلمع","لمعه")){
   const kk="const kk = Math.min(1, t / D);";
   vars.push(kk);E.alpha="0.25 + 0.75 * kk";names.push("ضوء/وميض")
  }
  if(has(s,"نطه","نطة","قفزه","يقفز","ينط")){E.dy="-(Math.abs(Math.sin(t * 6)) * 0.09)";names.push("نطة")}
  if(has(s,"انجراف","يزحف","زحف")){E.dx="Math.min(1, t / D) * 0.25";names.push("انجراف")}
  if(has(s,"دوران مستمر","لف مستمر","بيلف","يدور")){E.rot="t * 1.5";names.push("دوران مستمر")}
  else if(has(s,"دوران","لفة","يلف","يدور","مائل","يتلفت")){needK();E.rot="(1 - k) * -0.6";names.push("دوران في البداية")}
  if(has(s,"اختفاء","اختفى","اختف","يختفي","خروج")){needE();E.alpha="e";names.push("اختفاء في النهاية")}
  else if(has(s,"ظهور","يظهر","فيد","ظهور تدريجي")){needK();E.alpha="k";names.push("ظهور تدريجي")}
  if(!names.length)return {err:"مش فاهم الأمر. كلمات مدعومة: شمال، يمين، فوق، تحت، تكبير، تصغير، نبض، اهتزاز، ارتداد، دوران، دوران مستمر، ظهور، اختفاء — وممكن تحدد المدة: «في ثانية» أو «في 1.5 ثانية»."};
  const L=["// "+names.join(" + ")+" في "+D+" ثانية","const D = "+D+";"].concat(vars);
  L.push("return {");
  L.push("  dx: "+E.dx+",".padEnd(4)+"   // إزاحة أفقية بنسبة من عرض الكادر");
  L.push("  dy: "+E.dy+",   // إزاحة رأسية بنسبة من طول الكادر");
  L.push("  scale: "+E.scale+",");
  L.push("  rot: "+E.rot+",");
  L.push("  alpha: "+E.alpha);
  L.push("};");
  return {code:L.join("\n"),names};
 }

 /* ============ تحويل الحركة لكي فريمات حقيقية على التايم لاين ============ */
 /* بياخد الكود اللي في الكارت، بيقيسه على طول الكليب، وبيحوّله كي فريمات في نظام الكي فريمات
    الموجود في البرنامج نفسه (x, y, sc, rot, op) — فبتظهر على التايم لاين وتتعدّل من قسم «كي فريم وأتمتة». */
 function toKeyframes(c,code){
  if(!c||!code)return {err:"مفيش كود نحوّله"};
  let f;
  try{f=compile(code)}catch(e){return {err:"الكود فيه خطأ: "+((e&&e.message)||e)}}
  const dur=Math.max(.1,+c.dur||1);
  const N=Math.max(2,Math.min(40,Math.round(dur*10)));
  const P=c.p||{};
  const bx=(P.x!=null?P.x:.5), by=(P.y!=null?P.y:.5), bs=(P.sc||1), bop=(P.op!=null?P.op:1);
  const brot=(P.rot||0); /* بالراديان في خصائص الكليب */
  const K={x:[],y:[],sc:[],rot:[],op:[]};
  for(let i=0;i<N;i++){
   const t=dur*i/(N-1);
   let o;
   try{o=f(t,dur,1080,1920,P)}catch(e){return {err:"الكود وقع عند الثانية "+t.toFixed(2)+": "+((e&&e.message)||e)}}
   if(!o||typeof o!=="object")return {err:"الكود مرجّعش كائن حركة عند الثانية "+t.toFixed(2)};
   const dx=+o.dx||0, dy=+o.dy||0, sc=(o.scale==null?1:+o.scale), rt=+o.rot||0, al=(o.alpha==null?1:+o.alpha);
   const e="ease";
   K.x.push([+t.toFixed(3),+(bx+dx).toFixed(5),e]);
   K.y.push([+t.toFixed(3),+(by+dy).toFixed(5),e]);
   K.sc.push([+t.toFixed(3),+(bs*(isFinite(sc)&&sc!==0?sc:1)).toFixed(5),e]);
   K.rot.push([+t.toFixed(3),+((brot+rt)*180/Math.PI).toFixed(3),e]);
   K.op.push([+t.toFixed(3),+Math.max(0,Math.min(1,bop*(isFinite(al)?al:1))).toFixed(4),e]);
  }
  /* تنضيف: نشيل النقط اللي على خط مستقيم بين جيرانها، والخصائص اللي مش بتتغيّر —
     عشان الكي فريمات تبقى قليلة ومقروءة على التايم لاين بدل ٣٠ علامة متلزقة. */
  const TOL={x:0.0015,y:0.0015,sc:0.002,rot:0.25,op:0.004};
  const prune=(arr,tol)=>{
   const a=arr.map(v=>v.slice());
   let changed=true;
   while(changed&&a.length>2){
    changed=false;
    for(let i=1;i<a.length-1;i++){
     const t0=a[i-1][0],v0=a[i-1][1],t1=a[i][0],v1=a[i][1],t2=a[i+1][0],v2=a[i+1][1];
     const f=(t2-t0)?(t1-t0)/(t2-t0):0;
     const lin=v0+(v2-v0)*f;
     if(Math.abs(v1-lin)<=tol){a.splice(i,1);changed=true;i--}
    }
   }
   return a;
  };
  const out={};
  for(const k in K){
   const a=K[k],first=a[0][1],moving=a.some(x=>Math.abs(x[1]-first)>1e-4);
   if(!moving)continue;
   const pr=prune(a,TOL[k]||0.002);
   out[k]=pr;
  }
  if(!Object.keys(out).length)return {err:"الحركة دي مش بتغيّر حاجة في العنصر (كل القيم ثابتة)"};
  return {kf:out,keys:Object.keys(out),samples:N,kept:Object.values(out).map(a=>a.length)};
 }

 /* ============ كروت الواجهة ============ */
 /* اقتراحات الحركة — بتتغيّر حسب نوع العنصر المحدد */
 const SUGS={
  text:[
   ["دخول من تحت مع ظهور","const D = 0.7;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: (1 - k) * 0.12, scale: 1, rot: 0, alpha: k };"],
   ["نبض تأكيد (3 نبضات)","const f = 2.2;\nconst p = Math.max(0, Math.sin(t * 6.283 * f));\nconst k = t < 0.35 ? 1 : 1 + 0.07 * p * Math.max(0, 1 - t / 1.4);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"],
   ["اهتزاز خفيف عند الظهور","const D = 0.5;\nconst a = Math.max(0, 1 - t / D) * 0.02;\nreturn { dx: Math.sin(t * 60) * a, dy: 0, scale: 1, rot: 0, alpha: 1 };"],
   ["انزلاق جانبي هادي","const D = 0.9;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 2);\nreturn { dx: (1 - k) * -0.18, dy: 0, scale: 1, rot: 0, alpha: k };"],
   ["سطر بيكبر مع الوقت","const k = Math.min(1, t / 1.2);\nreturn { dx: 0, dy: 0, scale: 0.94 + 0.06 * k, rot: 0, alpha: Math.min(1, k * 2) };"]
  ],
  media:[
   ["بانوراما: تكبير بطيء (Ken Burns)","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.02 + 0.10 * k, rot: 0, alpha: 1 };"],
   ["زوم خروج بطيء","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.14 - 0.12 * k, rot: 0, alpha: 1 };"],
   ["بارالاكس أفقي","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: (0.5 - k) * 0.06, dy: 0, scale: 1.06, rot: 0, alpha: 1 };"],
   ["دخول من اليمين","const D = 0.8;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: (1 - k) * 0.6, dy: 0, scale: 1, rot: 0, alpha: 1 };"],
   ["ميل بسيط مع حركة","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.08, rot: (0.5 - k) * 0.03, alpha: 1 };"]
  ],
  logo:[
   ["ظهور لوجو: تكبير + لف + ظهور","const D = 0.9;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: 0, scale: 0.55 + 0.45 * k, rot: (1 - k) * -0.35, alpha: k };"],
   ["لفة كاملة عند الدخول","const D = 1.1;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 2);\nreturn { dx: 0, dy: 0, scale: 0.6 + 0.4 * k, rot: (1 - k) * 6.283, alpha: k };"],
   ["طفو مستمر هادي","return { dx: Math.sin(t * 1.1) * 0.012, dy: Math.sin(t * 1.6) * 0.02, scale: 1, rot: Math.sin(t * 0.9) * 0.02, alpha: 1 };"],
   ["نبض لوجو","const k = 1 + 0.05 * Math.sin(t * 6.283 * 1.2);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"],
   ["ارتداد دخول","const D = 1.0;\nconst p = Math.min(1, t / D);\nconst k = 1 - Math.pow(1 - p, 3) + Math.sin(p * 9.4) * 0.05 * (1 - p);\nreturn { dx: 0, dy: 0, scale: 0.7 + 0.3 * k, rot: 0, alpha: Math.min(1, p * 2.2) };"]
  ],
  gfx:[
   ["تكبير مع ظهور","const D = 0.7;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: 0, scale: 0.6 + 0.4 * k, rot: 0, alpha: k };"],
   ["دوران مستمر","return { dx: 0, dy: 0, scale: 1, rot: t * 1.5, alpha: 1 };"],
   ["اهتزاز","return { dx: Math.sin(t * 47) * 0.012, dy: Math.cos(t * 39) * 0.01, scale: 1, rot: 0, alpha: 1 };"],
   ["نبض","const k = 1 + 0.08 * Math.sin(t * 6.283);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"]
  ]
 };
 /* نوع العنصر: نص / صورة أو فيديو / لوجو مفرّغ (صورة بخلفية شفافة) / جرافيك */
 function typeOf(c){
  if(!c)return "gfx";
  if(c.type==="text")return "text";
  if(c.type==="media"){
   if(c._caClear===undefined){
    c._caClear=false;
    try{
     const el=c.el, isImg=el&&(el.tagName==="IMG"||(el.naturalWidth&&!el.videoWidth));
     if(isImg){const t2=document.createElement("canvas");t2.width=t2.height=24;const x2=t2.getContext("2d");
      x2.drawImage(el,0,0,24,24);const d=x2.getImageData(0,0,24,24).data;
      for(let i=3;i<d.length;i+=4){if(d[i]<250){c._caClear=true;break}}}
    }catch(e){}
   }
   return c._caClear?"logo":"media";
  }
  return "gfx";
 }
 const TYPEAR={text:"نص",media:"صورة/فيديو",logo:"لوجو مفرّغ (خلفية شفافة)",gfx:"جرافيك"};

 function ui(){
  if(typeof insp!=="function")return;
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
   let c=null;try{c=sel()}catch(e){}
   if(!c||c.type==="audio"||c.type==="fx")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#codeanim"))return;
   const P=Object.assign({on:false,code:""},c.ca||{});
   const ty=typeOf(c), SG=SUGS[ty]||SUGS.gfx;
   el.insertAdjacentHTML("beforeend",
    '<div id="codeanim" class="ds-card" style="margin-top:8px">'+
     '<div class="ds-hd" style="margin-bottom:6px"><span class="ds-ic">◈</span><b>كود حركة (JavaScript)</b><span class="ds-badge">بيشتغل في المعاينة والتصدير</span></div>'+
     '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:6px"><input id="caOn" type="checkbox" '+(P.on?"checked":"")+' style="width:auto"><span>تشغيل كود الحركة على العنصر</span></div>'+
     '<textarea id="caCode" dir="ltr" spellcheck="false" style="width:100%;min-height:132px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.55;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:8px;resize:vertical">'+String(P.code||"").replace(/&/g,"&amp;").replace(/</g,"&lt;")+'</textarea>'+
     '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="ds-btn" id="caPrev">معاينة</button><button class="ds-btn pri" id="caApply">تنفيذ على العنصر</button><button class="ds-btn" id="caKf">حوّلها لكي فريمات</button><button class="ds-btn" id="caClr">امسح الكود</button></div>'+
     '<div id="caMsg" class="ds-lab" style="margin-top:6px;line-height:1.7"></div>'+
     '<div style="margin-top:10px;border-top:1px solid #2a2d36;padding-top:8px">'+
      '<div class="ds-lab" style="margin-bottom:4px">اكتب أمر بالعربي والبرنامج يحوّله كود:</div>'+
      '<div style="display:flex;gap:6px"><input id="caCmd" placeholder="مثال: دخل من الشمال في ثانية" style="flex:1;min-width:0;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:6px 8px;font-size:12px"><button class="ds-btn" id="caGen">حوّل لكود</button></div>'+
      '<div class="ds-lab" style="margin:8px 0 4px">اقتراحات حركة مناسبة للعنصر ده ('+TYPEAR[ty]+'):</div>'+
      '<div style="display:flex;gap:6px"><select id="caEx" style="flex:1;min-width:0;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:6px 8px;font-size:12px">'+
        '<option value="">— اختار اقتراح —</option>'+SG.map((x,i)=>'<option value="'+i+'">'+x[0]+'</option>').join("")+'</select></div>'+
     '</div>'+
     '<p class="ds-lab" style="line-height:1.7;margin:8px 0 0">الكود بيشتغل كل فريم على الكليب نفسه. المتغيرات: <b>t</b> زمن الكليب بالثواني، <b>dur</b> طوله، <b>w</b>/<b>h</b> مقاس الكادر، <b>p</b> خصائص الكليب. الكود لازم يرجّع <b>{dx, dy, scale, rot, alpha}</b>: dx و dy نسبة من العرض والطول، rot بالراديان، alpha من 0 لـ 1. الكود بيتحفظ مع المشروع.</p>'+
    '</div>');
   const msg=(s,ok)=>{const m=el.querySelector("#caMsg");if(m){m.textContent=s||"";m.style.color=ok?"var(--ds-ok,#4ec98a)":"var(--ds-warn,#f0a33c)"}};
   if(P.err)msg(P.err,false);else if(P.code)msg("الكود متطبق وشغال.",true);
   const code=()=>el.querySelector("#caCode").value;
   const commit=(c2,on)=>{let cc=c;if(!cc)return;if(c2)caTrust(c2);const prev=cc.ca?Object.assign({},cc.ca):null;cc.ca={on:on==null?(prev&&prev.on?true:false):on,code:c2};if(cc.ca.err)delete cc.ca.err;try{snap()}catch(e){}try{buildTL()}catch(e){}req()};
   el.querySelector("#caPrev").onclick=()=>{
    const src=code();
    if(!src){msg("اكتب كود الأول أو حوّل أمر بالعربي.",false);return}
    try{new Function("t","dur","w","h","p",'"use strict";\n'+src)}
    catch(e){msg("الكود فيه خطأ: "+((e&&e.message)||e),false);return}
    if(!/return\s+/.test(src)){msg("الكود مفيش فيه return — لازم يرجّع {dx, dy, scale, rot, alpha}.",false);return}
    caTrust(src);
    window.__caPrev={id:c.id,code:src};
    try{S.t=c.start}catch(e){}
    try{play()}catch(e){}
    msg("معاينة مؤقتة على العنصر — مش متحفوظ. لو عجبك اضغط «تنفيذ على العنصر».",true);
    clearTimeout(window.__caPrevT);
    window.__caPrevT=setTimeout(()=>{try{pause()}catch(e){}window.__caPrev=null;try{req()}catch(e){}msg("خلصت المعاينة. اضغط «تنفيذ على العنصر» لو عايز تحفظها.",true)},Math.min(5000,Math.max(1200,(c.dur||2)*1000)));
   };
   el.querySelector("#caApply").onclick=()=>{
    const src=code();
    try{new Function("t","dur","w","h","p",'"use strict";\n'+src)}
    catch(e){msg("الكود فيه خطأ: "+((e&&e.message)||e),false);return}
    if(!/return\s+/.test(src)){msg("الكود مفيش فيه return — لازم يرجّع {dx, dy, scale, rot, alpha}.",false);return}
    window.__caPrev=null;clearTimeout(window.__caPrevT);
    commit(src,true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتنفذ على العنصر واتحفظ. شغّل المعاينة وشوفه بيتحرك.",true);
   };
   el.querySelector("#caKf").onclick=()=>{
    const src=code();
    if(!src){msg("اكتب كود الأول أو حوّل أمر بالعربي.",false);return}
    const r=toKeyframes(c,src);
    if(r.err){msg(r.err,false);return}
    try{snap()}catch(e){}
    window.__caPrev=null;clearTimeout(window.__caPrevT);
    const prevCode=(c.ca&&c.ca.code)||src;
    c.kf=r.kf;
    c.ca={on:false,code:prevCode}; /* الكود بيتوقف عشان الحركة متتطبقش مرتين — الكود نفسه لسه محفوظ في الكارت */
    try{buildTL()}catch(e){}
    try{insp()}catch(e){}
    try{req()}catch(e){}
    msg("بقت كي فريمات على التايم لاين ("+r.keys.join(", ")+" — "+r.kept.join("/")+" نقطة). الكود اتوقف عشان ميتطبقش مرتين، وتقدر ترجّعه من نفس الكارت. عدّل الكي فريمات من قسم «كي فريم وأتمتة».",true);
   };
   el.querySelector("#caClr").onclick=()=>{el.querySelector("#caCode").value="";commit("",false);const on=el.querySelector("#caOn");if(on)on.checked=false;msg("اتمسح، والحركة اتوقفت.",true)};
   el.querySelector("#caOn").onchange=e=>{const on=e.target.checked;const src=code();if(on&&!src){msg("اكتب كود الأول أو حوّل أمر بالعربي.",false);e.target.checked=false;return}commit(src,on);msg(on?"شغّال.":"متوقف.",true)};
   el.querySelector("#caGen").onclick=()=>{
    const r=gen(el.querySelector("#caCmd").value);
    if(r.err){msg(r.err,false);return}
    el.querySelector("#caCode").value=r.code;
    commit(r.code,true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتحوّل لكود واتطبق: "+r.names.join(" + ")+". تقدر تعدّله براحتك.",true);
   };
   el.querySelector("#caEx").onchange=e=>{
    const i=e.target.value;if(i==="")return;
    const x=SG[+i];if(!x)return;
    el.querySelector("#caCode").value=x[1];commit(x[1],true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتطبق اقتراح «"+x[0]+"» على العنصر. الكود قدامك وتقدر تعدّله.",true);
   };
  });
  insp.__ca=1;window.insp=insp;
 }
 try{ui()}catch(e){console.error("codeanim ui",e)}
 window.CODEANIM={gen:gen,compile:compile};
 try{addEventListener("load",()=>{try{MODS.register("codeanim",{label:"كود حركة"})}catch(e){}})}catch(e){}
})();
;
/* ==== voice.js ==== */
/* ==========================================================
   voice.js — تبويب «تعليق صوتي» (Gemini TTS بمفتاح المستخدم)
   مسار واحد بس: نص → صوت جوجل → كليب على مسار الصوت.
   مفيش محرك محلي ولا كلون صوت ولا أوزان على الجهاز.
   المفتاح بيتحفظ على جهاز المستخدم في localStorage ومابيتصدّرش في المشروع.
   ========================================================== */
(function(){
 if(window.VOICE)return;
 const SK="goby.voice.settings";
 const DEF={voice:"",style:"اقرأ بالعامية المصرية بنبرة وثائقية واضحة",duck:true,duckLevel:0.3};
 const load=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(SK)||"{}"))}catch(e){return Object.assign({},DEF)}};
 const save=s=>{try{localStorage.setItem(SK,JSON.stringify(s))}catch(e){}};
 const KEYK="montage_gk";

 /* ---------- WAV: ترميز 16-bit PCM من AudioBuffer ---------- */
 function toWav(buf){
  const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate;
  const data=new DataView(new ArrayBuffer(44+n*2));
  const ws=(o,t)=>{for(let i=0;i<t.length;i++)data.setUint8(o+i,t.charCodeAt(i))};
  ws(0,"RIFF");data.setUint32(4,36+n*2,true);ws(8,"WAVE");ws(12,"fmt ");
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
  data.setUint32(24,sr,true);data.setUint32(28,sr*2,true);data.setUint16(32,2,true);data.setUint16(34,16,true);
  ws(36,"data");data.setUint32(40,n*2,true);
  const c0=buf.getChannelData(0),c1=ch>1?buf.getChannelData(1):null;
  for(let i=0;i<n;i++){const v=((c0[i]+(c1?c1[i]:0))/2)*32767;data.setInt16(44+i*2,Math.max(-32768,Math.min(32767,v)),true)}
  return new Uint8Array(data.buffer);
 }

 /* ---------- وطّي الصوت الأصلي تحت الصوت الجديد ---------- */
 function duckUnder(clip,level){
  const a=clip.start,b=clip.start+clip.dur;let n=0;
  for(const c of S.clips){
   if(c===clip||c.type!=="audio")continue;
   const s2=c.start,e2=c.start+c.dur;
   if(e2<=a||s2>=b)continue;
   c.p=c.p||{};c.p.vol=Math.min(c.p.vol??1,level);n++;
  }
  return n;
 }

 /* ---------- رسائل الخطأ بلغة مفهومة ---------- */
 function why(e,key){
  const m=String(e&&e.message||e);
  if(!key)return "محتاج مفتاح Gemini الأول — اطلبه مجانًا من اللينك فوق والصقه وحفظه.";
  if(/API key not valid|API_KEY_INVALID|400/.test(m))return "المفتاح مش مقبول عند جوجل. اتأكد إنه مفتاح Gemini API من AI Studio وإنه متفعّل.";
  if(/quota|RESOURCE_EXHAUSTED|429/i.test(m))return "خلصت حصة اليوم المجانية لمفتاحك. جرب تاني بعد ما الحصة تتجدد (بتتجدد منتصف الليل بتوقيت المحيط الهادي).";
  if(/Failed to fetch|NetworkError|network/i.test(m))return "مفيش اتصال بالإنترنت — توليد الصوت بيتم عند جوجل فمحتاج نت.";
  if(/الرد مفيهوش صوت/.test(m))return "جوجل رجّع رد بدون صوت. جرّب نص أقصر أو صوت تاني.";
  return m;
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof buildGrid!=="function"||buildGrid.__voice)return;
  const _bg=buildGrid;
  buildGrid=function(){
   _bg();
   if(tab!=="tts")return;
   const g=document.querySelector("#grid");if(!g)return;
   const s=load(),hasKey=!!localStorage.getItem(KEYK);
   g.innerHTML="";
   const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";
   d.innerHTML=`<div style="padding:10px;line-height:1.8;font-size:12px;cursor:default">
 <b>1) مفتاحك (Gemini API key)</b>
 <div style="color:var(--mu);font-size:11px">بيتحفظ على جهازك بس (localStorage)، مش بيتبعت لحد غير جوجل. الحالة: <span id="vvKeySt">${hasKey?"محفوظ ✓":"مش محفوظ"}</span></div>
 <input id="ttK" type="password" autocomplete="off" placeholder="الصق المفتاح هنا" style="width:100%">
 <div class="row"><button id="ttKs">حفظ</button><button id="ttKd">مسح المفتاح</button><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="padding:6px;color:#9db4ff">اطلب مفتاح مجاني (حسابك)</a></div>
 <b>2) الصوت</b><select id="ttV" style="width:100%">${((typeof GV!=="undefined"&&GV)||[]).map(x=>`<option value="${x[0]}"${s.voice===x[0]?" selected":""}>${x[0]} (${x[1]})${x[0]==="Charon"?" - نفس صوت طارق في نُطق":""}</option>`).join("")}</select>
 <b>3) الأسلوب</b><input id="ttS" value="${s.style.replace(/"/g,"&quot;")}" style="width:100%">
 <b>النص</b><textarea id="ttT" rows="6" style="width:100%" placeholder="اكتب أو الصق النص (بيتقسم تلقائيا عند نهاية الجمل)"></textarea>
 <div style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="vvDuck" ${s.duck?"checked":""} style="width:auto"><span>وطّي الصوت الأصلي تحت الصوت الجديد</span><input id="vvLvl" type="range" min="0" max="1" step="0.05" value="${s.duckLevel}" style="flex:1"><b id="vvLvlV">${Math.round(s.duckLevel*100)}%</b></div>
 <button id="ttG" style="width:100%">ولّد وحط على التايم لاين</button>
 <div id="vvSt" style="color:var(--mu);font-size:11px;min-height:18px;margin-top:6px"></div>
 <p style="color:var(--mu);font-size:11px;margin-top:6px">بيولّد بصوت جوجل على السحابة — مفيش أي موديل على جهازك، وبيشتغل على أي جهاز ضعيف. الطبقة المجانية: الحصة اليومية محدودة، وجودل مسموح لها تستخدم نصك وصوتك لتحسين منتجاتها في الطبقة دي. مفيش استنساخ صوت في المسار ده.</p>
 </div>`;
   g.appendChild(d);
   const el=id=>d.querySelector("#"+id);
   const st=t=>{el("vvSt").textContent=t||""};
   const persist=()=>{const cur=load();cur.voice=el("ttV").value;cur.style=el("ttS").value;cur.duck=el("vvDuck").checked;cur.duckLevel=+el("vvLvl").value;save(cur);return cur};
   el("ttV").onchange=persist;el("ttS").onchange=persist;el("vvDuck").onchange=persist;
   el("vvLvl").oninput=()=>{el("vvLvlV").textContent=Math.round(+el("vvLvl").value*100)+"%";persist()};
   el("ttKs").onclick=()=>{const k=el("ttK").value.trim();
    if(!k)return st("الصق المفتاح الأول في الخانة فوق.");
    localStorage.setItem(KEYK,k);el("ttK").value="";el("vvKeySt").textContent="محفوظ ✓";
    st("اتحفظ المفتاح على جهازك بس.");toast("اتحفظ المفتاح على جهازك")};
   el("ttKd").onclick=()=>{localStorage.removeItem(KEYK);el("vvKeySt").textContent="مش محفوظ";st("اتمسح المفتاح من جهازك.");toast("اتمسح المفتاح")};
   el("ttG").onclick=()=>generate(el,st);
  };
  buildGrid.__voice=1;window.buildGrid=buildGrid;
 }

 /* ---------- التوليد ---------- */
 async function generate(el,st){
  const txt=(el("ttT").value||"").trim();
  if(!txt)return st("اكتب النص الأول في خانة النص.");
  const key=localStorage.getItem(KEYK);
  if(!key)return st(why(new Error("nokey"),null));
  const b=el("ttG"),old=b.textContent;
  b.disabled=true;
  try{
   const v=el("ttV").value,style=el("ttS").value.trim(),parts=ttsSplit(txt),bufs=[];
   for(let i=0;i<parts.length;i++){
    b.textContent="بيولّد "+(i+1)+"/"+parts.length+" …";
    st("بيولّد عند جوجل…");
    bufs.push(await ttsOne(parts[i],v,style,key));
   }
   const buf=ttsConcat(bufs),name="تعليق "+v;
   const clip=addClip({type:"audio",track:"audio",buf,name,dur:buf.duration,p:{vol:1}});
   let msg="اتضاف على مسار الصوت ("+buf.duration.toFixed(1)+" ث)";
   if(el("vvDuck").checked){const n=duckUnder(clip,+el("vvLvl").value);req();if(n)msg+=" — وطّينا "+n+" مقطع صوت تحته"}
   st("تم ✓ "+(clip.dur||buf.duration).toFixed(1)+" ث على التايم لاين");
   toast(msg);
  }catch(e){
   const m=why(e,key);
   st("فشل: "+m);
  }
  b.disabled=false;b.textContent=old;
 }

 try{ui()}catch(e){console.error("voice ui",e)}
 window.VOICE={load,save,toWav,duckUnder,generate,DEF};
 try{addEventListener("load",()=>{try{MODS.register("voice",{label:"تعليق صوتي"})}catch(e){}})}catch(e){}
})();
;
/* ==== st-bgcut.js ==== */
/* st-bgcut.js — أداة «إزالة الخلفية» (MediaPipe Selfie Segmentation) — محلي بالكامل، مفيش شبكة.
   واجهة الأداة: زرار واحد + سلايدر شدة، والمتقدم (تنعيم/إيرود/لون بديل/عرض المات) جوه expander.
   النموذج: BGCUT = {init, render, maskFor, state} */
(function(){
 const ID="bgcut";
 const MP_DIR=(window.MP_BASE||"./vendor/mp/");
 /* المسار من عنوان الصفحة مش من عنوان السكربت — والأهم: فولدر الـwasm
    كان مكتوب 'vendor/mp/wasm' وهو مش موجود في الشحنة (الملفات جوه vendor/mp
    نفسها)، فالموديل ما كانش بيحمّل خالص. بنجرّب الاتنين. */
 const mpRoot=()=>{try{return new URL(MP_DIR,document.baseURI).href}catch(e){return MP_DIR}};
 const WASM_DIRS=()=>{const r=mpRoot().replace(/\/+$/,"");return [r,r+"/wasm"]};
 const DEF={w:1280,h:720,src:'',strength:0.6,matte:0,feather:1.5,erode:0,despill:1,bg:'',ready:0};
 let seg=null,loading=null,err=null,maskCache=null,maskKey='';

 /* ---- فيديو: ماسك مسبق الحساب في worker (بره الـmain thread) ---- */
 let vEl=null,vKey='',vMasks=null,vMeta=null,wk=null,wkReady=null,vCancel=false;
 const MASK_W=256,MASK_FPS=6;


 // Only repair a hole when its pixels do not look like the visible background.
 // Keep a conservative fallback for large regions on varied backgrounds.
 function repairHoles(mask,rgba,W,H){
  const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length),bins=new Uint32Array(4096);
  let tail=0,head=0;
  const add=k=>{if(!seen[k]&&mask[k]<128){seen[k]=1;q[tail++]=k}};
  const grow=k=>{const x=k%W;if(x)add(k-1);if(x<W-1)add(k+1);if(k>=W)add(k-W);if(k<mask.length-W)add(k+W)};
  for(let x=0;x<W;x++){add(x);add((H-1)*W+x)}
  for(let y=0;y<H;y++){add(y*W);add(y*W+W-1)}
  while(head<tail)grow(q[head++]);
  const minCount=Math.max(4,Math.floor(tail/1800));
  for(let j=0;j<tail;j+=3){const k=q[j];if(mask[k]>16)continue;const p=k*4;
   bins[((rgba[p]>>4)<<8)|((rgba[p+1]>>4)<<4)|(rgba[p+2]>>4)]++}
  function looksLikeBg(k){
   const p=k*4,r=rgba[p]>>4,g=rgba[p+1]>>4,b=rgba[p+2]>>4;
   for(let rr=Math.max(0,r-1);rr<=Math.min(15,r+1);rr++)
    for(let gg=Math.max(0,g-1);gg<=Math.min(15,g+1);gg++)
     for(let bb=Math.max(0,b-1);bb<=Math.min(15,b+1);bb++)if(bins[(rr<<8)|(gg<<4)|bb]>=minCount)return true;
   return false;
  }
  let changed=0;
  for(let k=0;k<mask.length;k++){
   if(seen[k]||mask[k]>=128)continue;
   head=tail=0;add(k);while(head<tail)grow(q[head++]);
   if(tail>mask.length*.005)continue;
   // A real opening can contain a majority of mixed edge pixels when narrow.
   // A visible patch of exterior colour is sufficient evidence to preserve it.
   let matches=0;for(let j=0;j<tail;j++)if(looksLikeBg(q[j]))matches++;
   if(matches>=Math.min(4,Math.max(1,Math.ceil(tail*.20))))continue;
   for(let j=0;j<tail;j++)mask[q[j]]=255;
   changed+=tail;
  }
  return changed;
 }

 /* اتجاه قناة الثقة: بنقارن قيمتها جوه بكسلات «الشخص» في categoryMask
    بقيمتها برّه — مقارنة مزدوجة على نفس البكسلات، مش متوسطات (المتوسطات
    بتغش لما الشخص بياخد نص الكادر). ولو النتيجة مش واضحة بنرجع للكاتيجوري. */
 function polInv(a,cat){
  if(!a||!cat)return false;
  const u=cat.getAsUint8Array(),step=Math.max(1,Math.floor(a.length/20000));
  let sp=0,np=0,sb=0,nb=0;
  for(let k=0;k<a.length;k+=step){ if(u[k]){sp+=a[k];np++} else {sb+=a[k];nb++} }
  if(!np||!nb)return false;
  return (sp/np)<(sb/nb);
 }
 /* كتل صغيرة معزولة من «الشخص» (زي شرائح الكنبة على حد الكادر) بتتشال:
    المكوّن المتصل الأكبر بس هو اللي بيفضل لو الباقي أقل من حد نسبة الكادر. */
 function dropSmall(m,w,h,minFrac){
  const seen=new Uint8Array(w*h),q=new Int32Array(w*h);let best=0,bestN=0;const comps=[];
  for(let i=0;i<w*h;i++){
   if(!m[i]||seen[i])continue;
   let head=0,tail=0;q[tail++]=i;seen[i]=1;
   while(head<tail){const k=q[head++];const x=k%w;
    if(x>0&&m[k-1]&&!seen[k-1]){seen[k-1]=1;q[tail++]=k-1}
    if(x<w-1&&m[k+1]&&!seen[k+1]){seen[k+1]=1;q[tail++]=k+1}
    if(k>=w&&m[k-w]&&!seen[k-w]){seen[k-w]=1;q[tail++]=k-w}
    if(k<w*h-w&&m[k+w]&&!seen[k+w]){seen[k+w]=1;q[tail++]=k+w}}
   comps.push({n:tail,list:Array.from(q.subarray(0,tail))});
   if(tail>bestN){bestN=tail;best=comps.length-1}
  }
  const min=Math.max(24,Math.floor(w*h*minFrac));
  comps.forEach((c,idx)=>{if(idx===best||c.n>=min)return;for(const k of c.list)m[k]=0});
 }
 function wkBoot(){
  if(wkReady)return wkReady;
  wkReady=(async()=>{
   const txt=await (await fetch(new URL(MP_DIR+'vision_bundle.mjs',base()).href)).text();
   const code=`
    self.importScripts=function(u){try{const x=new XMLHttpRequest();x.open('GET',u,false);x.send();(0,eval)(x.responseText)}catch(e){self.postMessage({t:'err',where:'imp',m:String(e&&e.message||e)})}};
    ${repairHoles.toString()}
    ${dropSmall.toString()}
    ${polInv.toString()}
    let seg=null;
    self.onmessage=async(e)=>{const d=e.data||{};
     if(d.t==='init'){try{const b=URL.createObjectURL(new Blob([d.txt],{type:'text/javascript'}));const mod=await import(b);
      let last=null;
      for(const dir of (d.wasm||[])){
       try{
        const fs=await mod.FilesetResolver.forVisionTasks(dir);
        seg=await mod.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:d.model,delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
        last=null;break;
       }catch(e){last=e}
      }
      if(last)throw last;
      self.postMessage({t:'ready'})}catch(err){self.postMessage({t:'err',where:'init',m:String((err&&err.message)||err)})}return}
     if(d.t==='frame'){try{const oc=new OffscreenCanvas(d.bmp.width,d.bmp.height);const g=oc.getContext('2d',{willReadFrequently:!!d.fill});g.drawImage(d.bmp,0,0);d.bmp.close();
      const r=seg.segment(oc);const c=r.confidenceMasks&&r.confidenceMasks[0];const a=c?c.getAsFloat32Array():null;
      /* الحقيقة هي categoryMask (غير صفر = الشخص، متأكد بالقياس على الصور).
         قناة الثقة كانت بتطلع احتمال الخلفية في الموديل ده، فاستخدامها مباشرة
         كان بيقلب القناع. بنستخدمها بس لو الكاتيجوري مش موجود. */
      let cp=null,cpw=0,cph=0;
      if(r.categoryMask){
       const u=r.categoryMask.getAsUint8Array();cp=new Uint8Array(u.length);
       for(let k=0;k<u.length;k++)cp[k]=u[k]?0:255;
       cpw=r.categoryMask.width;cph=r.categoryMask.height;
      }else if(a){cp=new Uint8Array(a.length);for(let k=0;k<a.length;k++){const v=a[k];cp[k]=v<=0?0:(v>=1?255:(v*255)|0)}  /* قناة الثقة = احتمال الشخص */
       cpw=c.width;cph=c.height}
      if(cp)dropSmall(cp,oc.width,oc.height,0.004);
      const changed=d.fill&&cp&&c&&c.width===oc.width&&c.height===oc.height?repairHoles(cp,g.getImageData(0,0,oc.width,oc.height).data,oc.width,oc.height):0;
      self.postMessage({t:'mask',i:d.i,changed,mw:cpw,mh:cph,w:c?c.width:0,h:c?c.height:0,m:cp?cp.buffer:null},cp?[cp.buffer]:[])}catch(err){self.postMessage({t:'err',where:'frame',m:String((err&&err.message)||err)})}return}
    };`;
   const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   wk=new Worker(u,{type:'module'});
   const ready=new Promise(function(res,rej){const on=function(e){const d=e.data||{};if(d.t==='ready'){wk.removeEventListener('message',on);res()}else if(d.t==='err'){wk.removeEventListener('message',on);rej(new Error(d.where+': '+d.m))}};wk.addEventListener('message',on)});
   wk.postMessage({t:'init',txt:txt,wasm:WASM_DIRS().map(u=>new URL(u,base()).href),model:new URL(MP_DIR+'selfie_segmenter.tflite',base()).href});
   await ready;return wk;
  })();
  return wkReady;
 }
 function videoFor(src){
  if(vKey===src&&vEl)return vEl;
  if(vEl)vEl.pause();
  vKey=src;vMasks=null;vMeta=null;vSnapKey=-1;vSnap=null;
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='auto';v.src=src;
  vEl=v;try{v.play().catch(function(){})}catch(e){}
  return v;
 }
 let vAudio=null,vAudioKey='';
 async function audioTrack(p){
  const src=p&&p.vsrc;if(!src)return null;
  const dur=Math.max(.1,+(p&&p.dur)||0);
  if(vAudioKey===src&&vAudio)return trimAudio(vAudio,dur);
  const r=await fetch(src);const ab=await r.arrayBuffer();
  const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
  let buf=null;
  try{buf=await ac.decodeAudioData(ab)}catch(e){return null}finally{try{await ac.close()}catch(e){}}
  if(!buf||!buf.length)return null;
  vAudioKey=src;vAudio=buf;
  return trimAudio(buf,dur);
 }
 function trimAudio(buf,dur){
  if(!dur||!buf||buf.duration<=dur+0.05)return buf;
  const n=Math.max(1,Math.min(buf.length,Math.round(dur*buf.sampleRate)));
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(buf.numberOfChannels,n,buf.sampleRate);
  const out=oc.createBuffer(buf.numberOfChannels,n,buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++)out.getChannelData(c).set(buf.getChannelData(c).subarray(0,n));
  return out;
 }
 function seekTo(v,t){
  return new Promise(function(res){let d=false,tm=null;
   const fin=function(){if(d)return;d=true;try{v.removeEventListener('seeked',fin)}catch(e){}if(tm)clearTimeout(tm);res()};
   if(Math.abs(v.currentTime-t)<0.002)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
   tm=setTimeout(fin,2500)});
 }
 function maskAt(t){
  if(!vMasks||!vMeta||!vMasks.length)return null;
  const i=Math.max(0,Math.min(vMasks.length-1,Math.round(Math.max(0,t)*vMeta.fps)));
  return vMasks[i]||null;
 }
 /* وقت الماسك نفسه: الماسك محسوب ٦ مرات في الثانية، فلازم الفيديو يتوقف
    على نفس اللحظة بالظبط. قبل كده كنا بنسيك الفيديو على وقت المؤشر والماسك
    على أقرب فريم ليه — فرق لحد ٨٣ مللي، والشخص بيمشي فيهم مسافة، فالفيديو
    كان بيبان منه شريط خلفية فاتح حوالين الجسم (هالة شبح). */
 /* لقطة الفيديو عند لحظة الماسك بالظبط. المعاينة بترسم من اللقطة مش من
    عنصر الفيديو اللي بيلعب، فالفريم والماسك دايمًا من نفس اللحظة. */
 let vSnap=null,vSnapKey=-1,vSnapJob=null;
 function maskIndex(t){
  if(!vMasks||!vMeta||!vMasks.length)return -1;
  return Math.max(0,Math.min(vMasks.length-1,Math.round(Math.max(0,t)*vMeta.fps)));
 }
 async function ensureSnap(v,i,prime){
  if(i<0||v!==vEl||vSnapKey===i)return;
  if(vSnapJob){
   if(!prime)return;
   await vSnapJob;
   if(v!==vEl||vSnapKey===i)return;
   return ensureSnap(v,i,true);
  }
  const mt=Math.min((v.duration||1)-0.001,i/(vMeta?.fps||6));
  vSnapJob=(async()=>{
   v.pause();await seekTo(v,mt);
   if(v!==vEl||v.seeking||v.readyState<2||Math.abs(v.currentTime-mt)>.03)return;
   if(!vSnap)vSnap=document.createElement('canvas');
   const w=v.videoWidth,h=v.videoHeight;
   if(vSnap.width!==w)vSnap.width=w;if(vSnap.height!==h)vSnap.height=h;
   vSnap.getContext('2d').drawImage(v,0,0,w,h);vSnapKey=i;
  })();
  try{await vSnapJob}catch(e){}finally{vSnapJob=null}
  if(!prime&&v===vEl)try{window.STC?.refresh(ID)}catch(e){}
 }
 async function buildVideoMasks(v,onProg,shouldStop){
  // Use a separate, paused decoder. Preview and export may seek the visible video.
  const decoder=document.createElement('video');
  decoder.muted=true;decoder.playsInline=true;decoder.preload='auto';
  try{
   await new Promise(function(resolve,reject){
    const clean=()=>{clearTimeout(timer);decoder.onloadeddata=null;decoder.onerror=null};
    const timer=setTimeout(()=>{clean();reject(new Error('مهلة تحميل فيديو الماسك انتهت'))},10000);
    decoder.onloadeddata=()=>{clean();resolve()};
    decoder.onerror=()=>{clean();reject(new Error('مقدرتش أحمّل فيديو الماسك'))};
    decoder.src=v.currentSrc||v.src;
   });
   return await sampleMasks(decoder,onProg,shouldStop);
  }finally{decoder.removeAttribute('src');decoder.load()}
 }
 async function sampleMasks(v,onProg,shouldStop){
  const dur=isFinite(v.duration)?v.duration:0;if(!dur)throw new Error('مدة الفيديو لسه مش معروفة');
  const W=Math.min(MASK_W,Math.max(64,v.videoWidth||MASK_W));
  const H=Math.max(2,Math.round(W*((v.videoHeight||9)/(v.videoWidth||16))));
  const fps=Math.max(2,Math.min(MASK_FPS,Math.floor(240/Math.max(.5,dur))||2));
  const n=Math.max(1,Math.min(240,Math.round(dur*fps)));
  /* الفيديو لازم يكون واقف: لو بيلعب، السيك بيتم بس التشغيل بيكمّل، والفريم اللي
     بيترسم للموديل بيبقى متأخر عن وقت العيّنة — فالماسك بيطلع مزحول عن الفريم. */
  try{v.pause()}catch(e){}
  const w=await wkBoot();
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const masks=new Array(n);let i=0,bad=0,filled=0,mw0=0,mh0=0;
  const doFill=fillOn;
  for(;i<n;i++){
   if(shouldStop&&shouldStop())throw new Error('__CANCEL__');
   const want=Math.min(dur-0.001,i/fps);
   await seekTo(v,want);
   if(v.seeking||v.readyState<2||Math.abs(v.currentTime-want)>0.03)throw new Error("فريم الفيديو مش جاهز");
   /* الفريم اللي بعد السيك ممكن يترسم فاضي (الفيديو لسه بيفكّ ترميز)، والموديل
      بيرجّع ماسك أصفار — فالخلفية تاكل الكادر كله. بنعيد الرسم والماسك لحد ٤ مرات
      لحد ما نلاقي ماسك فيه محتوى، وبنعدّ الفريمات اللي فشلت عشان نبلّغ المستخدم. */
   let m=null;
    for(let att=0;att<4;att++){
    g.drawImage(v,0,0,W,H);
    const bmp=await createImageBitmap(cv);
    m=await new Promise(function(res,rej){
     const on=function(e){const d=e.data||{};if(d.t==='mask'&&d.i===i){w.removeEventListener('message',on);res(d)}else if(d.t==='err'){w.removeEventListener('message',on);rej(new Error(d.m))}};
     w.addEventListener('message',on);w.postMessage({t:'frame',i:i,bmp:bmp,fill:doFill},[bmp]);
    });
    const arr=m&&m.m?new Uint8Array(m.m):null;
    let nz=0;if(arr)for(let k=0;k<arr.length;k+=7){if(arr[k]>8)nz++}
    if(m&&m.mw&&!mw0){mw0=m.mw;mh0=m.mh}
    if(arr&&nz*7>arr.length*0.01){masks[i]=arr;if(m.changed)filled++;break}
    masks[i]=arr||null;
    await new Promise(function(r){setTimeout(r,120)});
   }
   if(!masks[i]||masks[i].every(function(x){return x<=8}))bad++;
   if(onProg)onProg((i+1)/n);
  }
  vMasks=masks;vMeta={fps:fps,w:W,h:H,mw:mw0||W,mh:mh0||H,n:n,bad:bad,filled:filled};
  return vMeta;
 }
 /* تقليم الحافة: بنقشّر الماسك بكسل أو اتنين من برّه قبل التكبير،
    فالبكسلات المخلوطة (شخص + خلفية فاتحة) بتتشال بدل ما تبان هالة فاتحة. */
 function refineAlpha(a,w,h,erodePx){
  const ep=Math.max(0,Math.min(4,Math.round(erodePx||0)));
  if(!ep)return a;
  const out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const r0=Math.max(0,y-ep),r1=Math.min(h-1,y+ep);
   for(let x=0;x<w;x++){
    const c0=Math.max(0,x-ep),c1=Math.min(w-1,x+ep);
    let mn=255;
    for(let yy=r0;yy<=r1;yy++){const row=yy*w;for(let xx=c0;xx<=c1;xx++){const v=a[row+xx];if(v<mn){mn=v;if(!mn)break}}if(!mn)break}
    out[y*w+x]=mn;
   }
  }
  return out;
 }
 /* تقدير لون الشخص جوه الحافة: متوسط مرجّح بالعتامة + بلور.
    بكسلات الحافة النص-شفافة لونها في الأصل خليط (شخص + خلفية)، فبنستبدل
    لونها بلون الجسم القريب منه بدل ما تبان هالة فاتحة على الخلفية الغامقة. */
 function fgEstimate(srcImg,mw,mh,av){
  const c=document.createElement('canvas');c.width=mw;c.height=mh;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(srcImg,0,0,mw,mh);
  const d=g.getImageData(0,0,mw,mh).data;
  const num=new Float32Array(mw*mh*3),den=new Float32Array(mw*mh);
  for(let i=0,p=0,j=0;i<mw*mh;i++,p+=3,j+=4){
   const wt=av[i]/255;
   num[p]=d[j]*wt;num[p+1]=d[j+1]*wt;num[p+2]=d[j+2]*wt;den[i]=wt;
  }
  /* بلور ضيّق: لما يكون واسع بيسحب لون الخلفية جوه تقدير لون الشخص، والهالة ترجع */
  const r=Math.max(2,Math.round(mw/160));
  const blur1=function(src,ch){
   const tmp=new Float32Array(src.length),out=new Float32Array(src.length);
   for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
    let s=0,n=0;for(let k=-r;k<=r;k++){const xx=x+k;if(xx<0||xx>=mw)continue;s+=src[(y*mw+xx)*ch];n++}
    tmp[(y*mw+x)*ch]=s/n;
   }
   for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
    let s=0,n=0;for(let k=-r;k<=r;k++){const yy=y+k;if(yy<0||yy>=mh)continue;s+=tmp[(yy*mw+x)*ch];n++}
    out[(y*mw+x)*ch]=s/n;
   }
   return out;
  };
  const bn=blur1(num,3),bd=blur1(den,1);
  const out=new Uint8ClampedArray(mw*mh*4);
  for(let i=0,p=0,j=0;i<mw*mh;i++,p+=3,j+=4){
   const dv=bd[i],k=dv>0.03?1/dv:0;
   out[j]=bn[p]*k;out[j+1]=bn[p+1]*k;out[j+2]=bn[p+2]*k;out[j+3]=255;
  }
  return out;
 }
 function alphaOf(cv){
  const w=cv.width,h=cv.height;
  const g=cv.getContext('2d',{willReadFrequently:true});
  const d=g.getImageData(0,0,w,h).data,out=new Uint8Array(w*h);
  for(let i=0,j=3;i<out.length;i++,j+=4)out[i]=d[j];
  return out;
 }
 /* نستبدل لون بكسلات الحافة بلون الجسم (F) بنسبة ما البكسل شفاف —
    البكسلات المعتمة تفضل زي ما هي، والنص-شفافة تاخد لون الجسم، فمفيش تسريب. */
 function despillEdge(layer,fgFull,W,H){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data,F=fgFull;
  for(let i=0;i<d.length;i+=4){
   const a=d[i+3];
   if(!a||a>=235)continue;
   /* التصحيح كان 1.6 وبيقدر يوصل ١ (استبدال لون كامل) — ولما تقدير لون
      الشخص يطلع ملوّن غلط (خلفية صفرا + كنبة) بيسيب حلقة وردية على الشعر.
      خفّفناه وبقى بيبطّل عند 0.55 ومش بيلمس البكسلات شبه المعتمة. */
   let k=1.1*(1-a/255); if(k>0.55)k=0.55;
   for(let c=0;c<3;c++)d[i+c]=d[i+c]+(F[i+c]-d[i+c])*k;
  }
  lg.putImageData(im,0,0);
 }
 function maskCanvas(arr,w,h,strength,erodePx){
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45),hi=0.5+(s*0.45);
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const og=out.getContext('2d');const im=og.createImageData(w,h);
  const u8=(arr instanceof Uint8Array)||(arr.BYTES_PER_ELEMENT===1);
  const av=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
   const raw=u8?arr[i]/255:arr[i];
   let a=(raw-lo)/Math.max(0.001,hi-lo);a=a<0?0:a>1?1:a;
   av[i]=Math.round(a*255);
  }
  const rv=refineAlpha(av,w,h,erodePx);
  for(let i=0,p2=0;i<w*h;i++,p2+=4){
   im.data[p2]=255;im.data[p2+1]=255;im.data[p2+2]=255;im.data[p2+3]=rv[i];
  }
  og.putImageData(im,0,0);return out;
 }

 /* ===== الحافة على مقاس الصورة النهائية =====
    الماسك بيطلع من الموديل بدقة 256، والتكبير المباشر كان بيعمل درج مربّع
    (كل بكسل ماسك = 5 بكسلات في 1280). هنا بنكبّره على مرحلتين بنعومة،
    والتقليم والريشة بقوا بالبكسل الحقيقي مش بكسل الماسك. */
 const AUP=document.createElement('canvas'),AUP2=document.createElement('canvas'),AFIN=document.createElement('canvas');
 function erodeA(a,w,h,r){
  const tmp=new Uint8Array(w*h),out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const row=y*w;
   for(let x=0;x<w;x++){
    let m=255;
    for(let k=-r;k<=r;k++){const xx=x+k<0?0:(x+k>w-1?w-1:x+k);const v=a[row+xx];if(v<m)m=v}
    tmp[row+x]=m;
   }
  }
  for(let x=0;x<w;x++){
   for(let y=0;y<h;y++){
    let m=255;
    for(let k=-r;k<=r;k++){const yy=y+k<0?0:(y+k>h-1?h-1:y+k);const v=tmp[yy*w+x];if(v<m)m=v}
    out[y*w+x]=m;
   }
  }
  return out;
 }
 /* لون الخلفية الموضعي: متوسط مرجّح لبكسلات الخلفية بس (alpha≈0)، ببلور
    منفصل على البسط والمقام (normalized convolution) على دقة صغيرة. */
 const BGC=document.createElement('canvas');
 function bgField(srcImg,al,w,h,W,H,fx,fy,fw,fh){
  /* الحقل ناعم بطبيعته، فبنحسبه على 320 بكسل بالكتير — على الدقة الكاملة
     كان بياكل ذاكرة ضخمة والريندرر بيقع عند التصدير 1080p. */
  const cap=320;
  if(Math.max(w,h)>cap){
   const k=cap/Math.max(w,h);
   const w2=Math.max(8,Math.round(w*k)),h2=Math.max(8,Math.round(h*k));
   const al2=new Uint8Array(w2*h2);
   for(let y=0;y<h2;y++){const sy=Math.min(h-1,Math.floor(y*h/h2));
    for(let x=0;x<w2;x++)al2[y*w2+x]=al[Math.min(w-1,Math.floor(x*w/w2))+sy*w]}
   al=al2;w=w2;h=h2;
  }
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(srcImg,fx||0,fy||0,fw||w,fh||h);
  const d=g.getImageData(0,0,w,h).data,N=w*h;
  const num=new Float32Array(N*3),den=new Float32Array(N);
  for(let i=0;i<N;i++){
   const wt=1-al[i]/255;if(wt<=0.01)continue;
   num[i*3]=d[i*4]*wt;num[i*3+1]=d[i*4+1]*wt;num[i*3+2]=d[i*4+2]*wt;den[i]=wt;
  }
  const r=Math.max(2,Math.round(w/20));
  const blur=(a,ch)=>{ /* box blur منفصل */
   const t=new Float32Array(a.length),o=new Float32Array(a.length),n=2*r+1;
   for(let y=0;y<h;y++){const row=y*w;let s=0;
    for(let k=-r;k<=r;k++)s+=a[row+(k<0?0:(k>w-1?w-1:k))];
    for(let x=0;x<w;x++){t[row+x]=s/n;
     const xa=x-r<0?0:(x-r>w-1?w-1:x-r),xb=x+r+1>w-1?w-1:x+r+1;
     s+=a[row+xb]-a[row+xa];}}
   for(let x=0;x<w;x++){let s=0;
    for(let k=-r;k<=r;k++)s+=t[(k<0?0:(k>h-1?h-1:k))*w+x];
    for(let y=0;y<h;y++){o[y*w+x]=s/n;
     const ya=y-r<0?0:(y-r>h-1?h-1:y-r),yb=y+r+1>h-1?h-1:y+r+1;
     s+=t[yb*w+x]-t[ya*w+x];}}
   return o;
  };
  const n0=blur(num,3);
  const n1=blur(num.subarray(N,2*N),3);
  const n2=blur(num.subarray(2*N,3*N),3);
  const dn=blur(den,1);
  const out=new Uint8ClampedArray(N*4);
  for(let i=0;i<N;i++){
   const k=dn[i]>0.05?1/dn[i]:0;
   out[i*4]=n0[i]*k;out[i*4+1]=n1[i]*k;out[i*4+2]=n2[i]*k;out[i*4+3]=255;
  }
  if(BGC.width!==w||BGC.height!==h){BGC.width=w;BGC.height=h}
  const bgc=BGC.getContext('2d');bgc.putImageData(new ImageData(out,w,h),0,0);
  const up=document.createElement('canvas');up.width=W;up.height=H;
  const ug=up.getContext('2d',{willReadFrequently:true});
  ug.imageSmoothingEnabled=true;ug.imageSmoothingQuality='high';
  ug.drawImage(BGC,0,0,W,H);
  return ug.getImageData(0,0,W,H).data;
 }
 /* color bleed / edge extend: البكسلات النص-شفافة على الحافة لونها في المصدر
    خليط (شعر + حيطة). بناخد لون أقرب بكسل معتم حقيقي ونحطه مكانه — الـalpha
    ما بتتلمسش خالص، فالشعر الرقيق بيفضل رقيق بلونه الصح. */
 function edgeExtend(layer,W,H,passes){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data,N=W*H;
  const a=new Uint8Array(N);for(let i=0;i<N;i++)a[i]=d[i*4+3];
  const src=new Uint8Array(N);
  const band=[];
  for(let i=0;i<N;i++){
   if(a[i]>=250){src[i]=1;continue}
   if(a[i]>0)band.push(i);
  }
  if(!band.length)return;
  const NB=[-1,1,-W,W,-W-1,-W+1,W-1,W+1];
  let cur=band;
  for(let pass=0;pass<(passes||3);pass++){
   const next=[];
   for(const i of cur){
    if(src[i])continue;
    const x=i%W;
    let bi=-1,ba=-1;
    for(const o of NB){
     const j=i+o;if(j<0||j>=N)continue;
     if(o===-1||o===-W-1||o===W-1){if(x===0)continue}
     if(o===1||o===-W+1||o===W+1){if(x===W-1)continue}
     if(!src[j])continue;
     if(a[j]>ba){ba=a[j];bi=j}
    }
    if(bi<0){next.push(i);continue}
    d[i*4]=d[bi*4];d[i*4+1]=d[bi*4+1];d[i*4+2]=d[bi*4+2];
    src[i]=1;
   }
   cur=next;
   if(!cur.length)break;
  }
  lg.putImageData(im,0,0);
 }
 function unmixEdge(layer,Bf,W,H){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data;
  for(let i=0;i<d.length;i+=4){
   const a=d[i+3];
   if(a<=8||a>=250)continue;
   const af=Math.max(a/255,0.4),iv=1-af;
   /* الفك الكامل بيعمل حلقة باردة (سماوي) لما a صغيرة، فبنخلط 0.75
      وبنسقّف التصحيح عند ±40 درجة عن اللون الأصلي. */
   for(let c=0;c<3;c++){
    let v=(d[i+c]-iv*Bf[i+c])/af;
    v=d[i+c]+(v-d[i+c])*0.35;
    const lo=Math.max(0,d[i+c]-25),hi=Math.min(255,d[i+c]+25);
    d[i+c]=v<lo?lo:(v>hi?hi:v);
   }
  }
  lg.putImageData(im,0,0);
 }
 function alphaAt(mask,W,H,featherPx,erodePx){
  if(AUP.width!==W||AUP.height!==H){AUP.width=W;AUP.height=H}
  const ga=AUP.getContext('2d',{willReadFrequently:true});
  ga.setTransform(1,0,0,1,0,0);ga.globalCompositeOperation='source-over';ga.globalAlpha=1;ga.filter='none';
  ga.clearRect(0,0,W,H);ga.imageSmoothingEnabled=true;ga.imageSmoothingQuality='high';
  const mw=mask.width,mh=mask.height;
  if(mw*2<W){
   const bw=Math.max(mw*2,2),bh=Math.max(mh*2,2);
   if(AUP2.width!==bw||AUP2.height!==bh){AUP2.width=bw;AUP2.height=bh}
   const gb=AUP2.getContext('2d');gb.clearRect(0,0,bw,bh);gb.imageSmoothingEnabled=true;gb.imageSmoothingQuality='high';
   gb.drawImage(mask,0,0,bw,bh);
   ga.drawImage(AUP2,0,0,W,H);
  }else ga.drawImage(mask,0,0,W,H);
  const ep=Math.max(0,Math.min(4,Math.round(erodePx||0)));
  if(ep){
   const im=ga.getImageData(0,0,W,H),d=im.data,A=new Uint8Array(W*H);
   for(let i=0;i<A.length;i++)A[i]=d[i*4+3];
   const E=erodeA(A,W,H,ep);
   for(let i=0,p2=0;i<E.length;i++,p2+=4){d[p2]=255;d[p2+1]=255;d[p2+2]=255;d[p2+3]=E[i]}
   ga.putImageData(im,0,0);
  }
  const fe=Math.max(0,Math.min(4,featherPx==null?0:+featherPx));
  if(!fe)return AUP;
  if(AFIN.width!==W||AFIN.height!==H){AFIN.width=W;AFIN.height=H}
  const gf=AFIN.getContext('2d');
  gf.setTransform(1,0,0,1,0,0);gf.globalCompositeOperation='source-over';gf.globalAlpha=1;
  gf.clearRect(0,0,W,H);
  gf.filter='blur('+fe.toFixed(1)+'px)';
  gf.drawImage(AUP,0,0);
  gf.filter='none';
  return AFIN;
 }
 let sidN=0;
 const stillCache={key:'',cv:document.createElement('canvas')};
 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 async function init(){
  if(seg)return seg;
  if(loading)return loading;
  loading=(async()=>{
   const u=new URL(MP_DIR+'vision_bundle.mjs',base()).href;
   const txt=await (await fetch(u)).text();
   const burl=URL.createObjectURL(new Blob([txt],{type:'text/javascript'}));
   const mod=await import(burl);
   const model=new URL(MP_DIR+'selfie_segmenter.tflite',base()).href;
   let last=null;
   for(const dir of WASM_DIRS()){
    try{
     const fileset=await mod.FilesetResolver.forVisionTasks(new URL(dir,base()).href);
     seg=await mod.ImageSegmenter.createFromOptions(fileset,{
      baseOptions:{modelAssetPath:model,delegate:'CPU'},
      runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
     last=null;break;
    }catch(e){last=e}
   }
   if(last)throw last;
   return seg;
  })();
  try{ return await loading; }catch(e){
   const raw=String((e&&(e.message||e.type))||e);
   let webgl=false;
   try{const c=document.createElement('canvas');webgl=!!(c.getContext('webgl2')||c.getContext('webgl'))}catch(_){}
   err=webgl?('الملفات أو الـwasm مش قادرين يتحمّلوا: '+raw)
     :('جهازك مش بيدعم WebGL المطلوب لإزالة الخلفية (شغّل تسريع الرسومات) — '+raw);
   loading=null; throw new Error(err);
  }
 }

 function loadImg(src){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=()=>rej(new Error('image_load_failed')); im.src=src; }); }

 function maskFor(srcCanvas,strength,feather,erode){
  const key=[srcCanvas.width,srcCanvas.height,strength,feather,erode,srcCanvas.__stamp||0].join(':');
  if(maskCache&&maskKey===key)return maskCache;
  const res=seg.segment(srcCanvas);
  const conf=res.confidenceMasks&&res.confidenceMasks[0];
  /* المقاس لازم ييجي من نفس الماسك اللي بنقراه. قبل كده كنا بنقرا
     categoryMask بمقاس confidenceMask — ولما المقاسين يختلفوا القراية
     بتتزحلق وبتطلع مستطيلات بدل حدود الشخص. */
  let data=null,mw=0,mh=0;
  if(res.categoryMask){
   const u=res.categoryMask.getAsUint8Array();
   mw=res.categoryMask.width;mh=res.categoryMask.height;
   data=new Float32Array(u.length);
   for(let k=0;k<u.length;k++)data[k]=u[k]?0:1;   /* غير صفر = خلفية */
  }else if(conf){
   data=conf.getAsFloat32Array();mw=conf.width;mh=conf.height;
  }else{
   mw=srcCanvas.width;mh=srcCanvas.height;data=new Float32Array(mw*mh);
  }
  const out=document.createElement('canvas'); out.width=mw; out.height=mh;
  const og=out.getContext('2d'); const im=og.createImageData(mw,mh);
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45), hi=0.5+(s*0.45);
  const av=new Uint8Array(mw*mh);
  for(let i=0;i<mw*mh;i++){
   const v=data?data[i]:0;
   let a=(v-lo)/Math.max(0.001,(hi-lo)); a=a<0?0:(a>1?1:a);
   av[i]=Math.round(a*255);
  }
  const rv=refineAlpha(av,mw,mh,0);  /* التقليم بقى على بكسل الصورة النهائية في alphaAt */
  for(let i=0,p=0;i<mw*mh;i++,p+=4){
   im.data[p]=255; im.data[p+1]=255; im.data[p+2]=255; im.data[p+3]=rv[i];
  }
  og.putImageData(im,0,0);
  if(res.categoryMask&&res.categoryMask.close)res.categoryMask.close();
  if(conf&&conf.close)conf.close();
  maskCache=out; maskKey=key;
  return out;
 }

 function drawable(im){
  try{
   if(!im)return false;
   if(im instanceof HTMLCanvasElement||im instanceof ImageBitmap||im instanceof OffscreenCanvas)return true;
   if(im instanceof HTMLVideoElement)return im.readyState>=2&&im.videoWidth>0;
   if(im instanceof HTMLImageElement)return !!im.complete&&im.naturalWidth>0;
   return false;
  }catch(e){return false}
 }
 function note(g,W,H,msg){
  try{ g.fillStyle='rgba(20,26,36,.82)'; g.fillRect(0,H-46,W,46);
   g.fillStyle='#cfe0f5'; g.font='700 17px CairoSB,sans-serif'; g.textAlign='center'; g.direction='rtl';
   g.fillText(msg,W/2,H-16); g.textAlign='left'; }catch(e){}
 }
 function draw(cv,srcImg,p,matteOnly,ma){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  if(!drawable(srcImg)){
   g.fillStyle='#1a1f2a'; g.fillRect(0,0,W,H);
   note(g,W,H,(p&&p.src)?'بيحمّل الصورة…':'اختار صورة الأول (زرار «اختار صورة»)');
   return;
  }
  if(!seg&&!ma){
   g.drawImage(srcImg,0,0,W,H);
   note(g,W,H,err?('الموديل مش اشتغل: '+String(err).slice(0,70)):'دوس «شيل الخلفية» لتشغيل الموديل');
   return;
  }
  /* للصور: النتيجة ثابتة طول ما الإعدادات والمقاس ما اتغيروش، فبنكاش الطبقة
     النهائية. من غير الكاش كانت المعاينة تعيد الحساب ٦٠ مرة في الثانية
     والتصدير يفضل يلف على نفس الشغل. */
  if(srcImg&&!srcImg.__sid)try{srcImg.__sid='s'+(++sidN)}catch(e){}
  const stKey=ma?null:['L',W,H,srcImg.__sid||'',p.strength,p.feather,p.erode,p.despill,p.bg].join('|');
  if(stKey&&stillCache.key===stKey){
   if(p.bg){ g.fillStyle=p.bg; g.fillRect(0,0,W,H); }
   g.drawImage(stillCache.cv,0,0); return;
  }
  /* القاعدة: ممنوع تمدد. المصدر بيتحط بنسبته الأصلية (fit) ومتمركز في الكانفس،
     والماسك بيتحسب على المحتوى نفسه وبعدين بيتحط في نفس المستطيل. */
  const iw=srcImg.naturalWidth||srcImg.videoWidth||srcImg.width||W;
  const ih=srcImg.naturalHeight||srcImg.videoHeight||srcImg.height||H;
  const fk=Math.min(W/iw,H/ih);
  const fw=Math.max(2,Math.round(iw*fk)),fh=Math.max(2,Math.round(ih*fk));
  const fx=Math.round((W-fw)/2),fy=Math.round((H-fh)/2);
  const sc=document.createElement('canvas'); sc.width=fw; sc.height=fh;
  sc.getContext('2d').drawImage(srcImg,0,0,fw,fh);
  const m0=ma?maskCanvas(ma,(vMeta&&vMeta.mw)||(vMeta&&vMeta.w)||W,(vMeta&&vMeta.mh)||(vMeta&&vMeta.h)||H,p.strength,0):maskFor(sc,p.strength,p.feather,0);
  let mask=m0;
  if(fx||fy||fw!==W||fh!==H){
   mask=document.createElement('canvas');mask.width=W;mask.height=H;
   const mg=mask.getContext('2d');mg.imageSmoothingEnabled=true;mg.imageSmoothingQuality='high';
   mg.drawImage(m0,fx,fy,fw,fh);
  }
  const alpha=alphaAt(mask,W,H,p.feather,p.erode);
  if(matteOnly){
   g.fillStyle='#000'; g.fillRect(0,0,W,H); g.drawImage(alpha,0,0,W,H); return;
  }
  if(p.bg){ g.fillStyle=p.bg; g.fillRect(0,0,W,H); }
  const layer=document.createElement('canvas'); layer.width=W; layer.height=H;
  const lg=layer.getContext('2d'); lg.drawImage(srcImg,fx,fy,fw,fh);
  lg.globalCompositeOperation='destination-in'; lg.drawImage(alpha,0,0,W,H);
  /* إزالة الهالة الفاتحة: بنقدّر لون الخلفية حوالين الشخص ونشيله من بكسلات الحافة */
  if(p.despill!==0){
   try{
    const mw=Math.max(2,Math.round(mask.width/4)),mh=Math.max(2,Math.round(mask.height/4));
    const mc=document.createElement('canvas');mc.width=mw;mc.height=mh;
    mc.getContext('2d').drawImage(mask,0,0,mw,mh);
    /* فك الخلط: لون البكسل = a*الشخص + (1-a)*الخلفية، فبنطرح لون الخلفية
       الحقيقي اللي حوالين البكسل ونقسم على a. ده بيشيل تسريب لون الحيطة
       الصفرا من الشعر من غير ما نخترع لون (اللي كان بيعمل الحلقة الوردية). */
    edgeExtend(layer,W,H,3);
    const Bf=bgField(srcImg,alphaOf(mc),mw,mh,W,H,fx,fy,fw,fh);
    unmixEdge(layer,Bf,W,H);
   }catch(e){}
  }
  if(stKey){stillCache.key=stKey;stillCache.cv.width=W;stillCache.cv.height=H;
   const sc2=stillCache.cv.getContext('2d');sc2.clearRect(0,0,W,H);sc2.drawImage(layer,0,0);}
  g.drawImage(layer,0,0);
 }

 const imgCache={src:'',img:null};
 function currentImg(p){
  if(!p.src)return null;
  if(imgCache.src!==p.src){ imgCache.src=p.src; imgCache.img=null;
   const im=new Image(); im.onload=function(){ imgCache.img=im; imgCache.src=p.src; try{ if(window.STC&&STC.refresh)STC.refresh(ID); }catch(e){} try{ if(window.PB&&PB.drawAt)PB.drawAt((window.__tl&&__tl.state.playhead)||0); }catch(e){} }; im.src=p.src; }
  return imgCache.img;
 }
 function load(src){ return new Promise(function(res,rej){ const im=new Image(); im.onload=function(){ imgCache.src=src; imgCache.img=im; res(im); }; im.onerror=function(){ rej(new Error('image_load_failed')); }; im.src=src; }); }
 function render(cv,p,t,opts){
  const v=(p&&p.vsrc)?videoFor(p.vsrc):null;
  let srcImg=(v&&drawable(v))?v:((p&&p.__img)||currentImg(p));
  let ma=(v&&vMasks)?maskAt(t):null;
  if(v&&vMasks){
   const i=maskIndex(t);
   if(vSnapKey!==i)ensureSnap(v,i);
   if(vSnap&&vSnap.width>1){
    srcImg=vSnap;
    /* اللقطة اللي في الإيد هي اللي بنرسم ماسكها — لو اللقطة الجديدة لسه
       بتتحضّر بنفضل على الزوج القديم (فريم + ماسكه) بدل ما نخلط فريم
       بماسك لحظة تانية، وده اللي كان بيسيّب رقعة خلفية على الحافة. */
    if(vSnapKey>=0&&vSnapKey!==i)ma=maskAt(vSnapKey/((vMeta&&vMeta.fps)||6));
   }
  }
  draw(cv,srcImg,p,!!p.matte,ma);
 }
 /* التصدير بينادي دي قبل كل فريم وبيستنى، فالفيديو بيبقى واقف على الفريم الصح قبل الرسم */
 async function primeOne(q,t){
  const src=q&&q.vsrc;if(!src)return;
  const v=videoFor(src);if(!v||!isFinite(v.duration)||!v.duration)return;
  if(!vMasks)await buildVideoMasks(v);
  await ensureSnap(v,maskIndex(t),true);
 }

 function ui(host,ctx){
  const p=ctx.get();
  host.innerHTML='';
  const bar=document.createElement('div'); bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0';
  const btn=document.createElement('button'); btn.id='bcRun'; btn.textContent='شيل الخلفية';
  btn.style.cssText='font:800 14px CairoSB,sans-serif;padding:10px 18px;border:0;border-radius:10px;background:#2f7d5b;color:#fff;cursor:pointer';
  const file=document.createElement('input'); file.type='file'; file.accept='image/*,video/*'; file.id='bcFile'; file.style.display='none';
  const pick=document.createElement('button'); pick.textContent='اختار صورة'; pick.style.cssText='padding:8px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer';
  pick.onclick=()=>file.click();
  file.onchange=()=>{ const f=file.files&&file.files[0]; if(!f)return;
   if(/^video\//.test(f.type||'')){
    const url=URL.createObjectURL(f);const v=videoFor(url);vMasks=null;vMeta=null;
    const go=()=>{st.textContent='فيديو جاهز — دوس «شيل الخلفية»';ctx.set({vsrc:url,src:'',w:(v.videoWidth||1280)-(v.videoWidth||1280)%2,h:(v.videoHeight||720)-(v.videoHeight||720)%2});try{if(window.STU&&isFinite(v.duration)&&v.duration>0){STU.dur=Math.max(.5,Math.min(60,Math.round(v.duration*100)/100));var sd=document.querySelector('#stDur');if(sd)sd.value=STU.dur;STU.saveDraft&&STU.saveDraft()}}catch(_){}};
    if(v.readyState>=1)go();else v.addEventListener('loadedmetadata',go,{once:true});
    return;
   }
   const r=new FileReader();
   r.onload=()=>{
    /* المقاس لازم ياخد نسبة الصورة نفسها — قبل كده الصورة كانت بتتمدد على
       كانفس 1280×720 فالشخص يطلع عريض في المعاينة والتصدير. */
    const im=new Image();
    im.onload=()=>{
     const maxSide=1280,k=Math.min(1,maxSide/Math.max(im.naturalWidth,im.naturalHeight));
     ctx.set({src:r.result,vsrc:'',w:Math.round(im.naturalWidth*k),h:Math.round(im.naturalHeight*k)});
    };
    im.onerror=()=>ctx.set({src:r.result,vsrc:''});
    im.src=r.result;
   };
   r.readAsDataURL(f); };
  const st=document.createElement('span'); st.id='bcStat'; st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  const rng=document.createElement('input'); rng.type='range'; rng.id='bcStr'; rng.min='1'; rng.max='100'; rng.value=String(Math.round((p.strength==null?0.6:p.strength)*100));
  rng.style.cssText='flex:1;min-width:120px';
  const rl=document.createElement('span'); rl.textContent='الشدة'; rl.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  rng.oninput=()=>ctx.set({strength:Number(rng.value)/100});
  const pw=document.createElement('div');pw.id='bcProg';pw.style.cssText='display:none;height:8px;border-radius:6px;background:#26303f;overflow:hidden;flex:1 1 100%';
  const pf=document.createElement('div');pf.id='bcProgF';pf.style.cssText='height:100%;width:0;background:#2f7d5b;transition:width .12s linear';pw.appendChild(pf);
  const cb=document.createElement('button');cb.id='bcCancel';cb.textContent='إلغاء';cb.style.cssText='display:none;padding:6px 12px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#ffb3b3;cursor:pointer';
  const fillLbl=document.createElement('label'); fillLbl.id='bcFillWrap';
  fillLbl.style.cssText='display:inline-flex;align-items:center;gap:6px;font:700 12.5px CairoSB,sans-serif;color:#dfe9ff;background:#1b2230;border:1px solid #4a5568;border-radius:10px;padding:8px 12px;cursor:pointer';
  const fillCb=document.createElement('input'); fillCb.type='checkbox'; fillCb.id='bcFill'; fillCb.style.cssText='width:16px;height:16px;accent-color:#2f7d5b;cursor:pointer';
  fillCb.checked=(window.BGCUT&&BGCUT.getFill)?BGCUT.getFill():true;
  fillCb.onchange=()=>{try{BGCUT.setFill(fillCb.checked)}catch(e){};try{st.textContent=fillCb.checked?'سد الفجوات الداخلية: شغال':'سد الفجوات الداخلية: مقفول'}catch(e){}};
  fillLbl.appendChild(fillCb); fillLbl.appendChild(document.createTextNode('سد الفجوات الداخلية'));
  bar.appendChild(btn); bar.appendChild(fillLbl); bar.appendChild(pick); bar.appendChild(file); bar.appendChild(rl); bar.appendChild(rng); bar.appendChild(st); bar.appendChild(pw); bar.appendChild(cb);
  cb.onclick=()=>{vCancel=true;cb.disabled=true;st.textContent='بيلغي…'};
  host.appendChild(bar);

  const adv=document.createElement('details'); adv.style.cssText='margin-top:6px';
  const sum=document.createElement('summary'); sum.textContent='إعدادات متقدمة'; sum.style.cssText='cursor:pointer;font:700 13px CairoSB,sans-serif;color:#cfe0f5';
  adv.appendChild(sum);
  const box=document.createElement('div'); box.style.cssText='display:flex;gap:10px;flex-wrap:wrap;padding:8px 0;align-items:center';
  const mkChk=(label,key,val)=>{ const l=document.createElement('label'); l.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const c=document.createElement('input'); c.type='checkbox'; c.checked=!!p[key]; c.onchange=()=>ctx.set({[key]:c.checked?1:0});
   l.appendChild(c); l.appendChild(document.createTextNode(label)); return l; };
  const bgLab=document.createElement('label'); bgLab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
  const bg=document.createElement('input'); bg.type='color'; bg.value=p.bg||'#101820'; bg.oninput=()=>ctx.set({bg:bg.value});
  const trLab=document.createElement('label'); trLab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
  const tr=document.createElement('input'); tr.type='checkbox'; tr.checked=!p.bg; tr.style.cssText='width:15px;height:15px;accent-color:#2f7d5b;cursor:pointer';
  tr.title='الشفافية بتتحفظ في PNG — الفيديو MP4 مابيدعمش شفافية';
  tr.onchange=()=>ctx.set({bg:tr.checked?'':(bg.value||'#101820')});
  trLab.appendChild(tr); trLab.appendChild(document.createTextNode('خلفية شفافة'));
  box.appendChild(trLab);
  box.appendChild(mkChk('عرض المات','matte'));
  box.appendChild(mkChk('إزالة الهالة الفاتحة','despill'));
  {const el=document.createElement('label');el.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const er=document.createElement('input');er.type='range';er.min='0';er.max='3';er.step='1';er.value=String(p.erode==null?0:p.erode);er.style.width='80px';
   er.title='بيقصّ الحافة للداخل بالبكسل الحقيقي — بيشيل الهالة الفاتحة بس بيقصّ من الشعر';
   er.oninput=()=>ctx.set({erode:Number(er.value)});
   el.appendChild(document.createTextNode('تقليم الحافة (بكسل)'));el.appendChild(er);box.appendChild(el);}
  {const el=document.createElement('label');el.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const fe=document.createElement('input');fe.type='range';fe.min='0';fe.max='3';fe.step='0.5';fe.value=String(p.feather==null?1.5:p.feather);fe.style.width='80px';
   fe.title='نعومة الحافة بالبكسل — الريشة هي اللي بتشيل درج الشعر المربّع';
   fe.oninput=()=>ctx.set({feather:Number(fe.value)});
   el.appendChild(document.createTextNode('ريشة الحافة (بكسل)'));el.appendChild(fe);box.appendChild(el);}
  box.appendChild(bgLab);
  adv.appendChild(box); host.appendChild(adv);

  btn.onclick=async()=>{
   const P0=ctx.get()||{};
   if(P0.vsrc){
    if(!P0.vsrc)return;
    const v=videoFor(P0.vsrc);
    if(!v||!isFinite(v.duration)){st.textContent='الفيديو لسه بيحمّل…';return}
    btn.disabled=true;vCancel=false;cb.disabled=false;
    pw.style.display='block';cb.style.display='inline-block';pf.style.width='0%';
    const t0=performance.now();
    try{
     await buildVideoMasks(v,(f)=>{pf.style.width=Math.round(f*100)+'%';st.textContent='بيشيل الخلفية… '+Math.round(f*100)+'%'},()=>vCancel);
     if(vMeta.bad&&vMeta.bad>Math.max(1,Math.floor(vMeta.n*0.3))){
      /* بلاغ صادق: لو أغلب الفريمات رجعت ماسك فاضي، ده فشل مش نجاح */
      st.textContent='فشل: '+vMeta.bad+' من '+vMeta.n+' فريم مفيش فيهم شخص اتعرّف عليه — جرّب فيديو فيه شخص واحد واضح قصاد الكاميرا';
      st.style.color='#ff9a9a';vMasks=null;vMeta=null;
     }else{
      st.textContent='تم — '+vMeta.n+' فريم في '+((performance.now()-t0)/1000).toFixed(1)+' ث'+(vMeta.bad?(' (فيه '+vMeta.bad+' فريم مش واضح)'):'')+(vMeta.filled?(' — اتسدّت فجوة في '+vMeta.filled+' فريم'):'');
     }
    }catch(e){
     const m=String((e&&e.message)||e);
     st.textContent=(m.indexOf('__CANCEL__')>=0)?'اتلغى — '+Math.round(performance.now()-t0)+'ms':'فشل: '+m;
     if(m.indexOf('__CANCEL__')>=0){vMasks=null;vMeta=null}
    }
    btn.disabled=false;pw.style.display='none';cb.style.display='none';ctx.rerender&&ctx.rerender();return;
   }
   st.textContent='بيحمّل الموديل…';
   try{ await init(); st.textContent='جاهز — اشتغل'; ctx.rerender&&ctx.rerender(); }
   catch(e){ st.textContent='فشل: '+String((e&&e.message)||e); }
  };
  if(seg)st.textContent='جاهز'; else if(err)st.textContent='فشل سابق: '+err;
 }

 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"إزالة الخلفية",cat:"مؤثرات",icon:(window.IG?IG('cut',16):''),
   desc:'تشيل الخلفية اللي ورا شخص واقف قصاد الكاميرا — صورة أو فيديو، محليًا بالكامل',
   help:'الموديل ده بيشتغل على شخص واحد قصاد الكاميرا (زي سيلفي أو فيديو لك). في مشهد فيه ناس كتير أو قاعة، بيمسك اللي قدام ويعتبر الباقي خلفية، فالنتيجة بتبقى خشنة. اختار صورة أو فيديو، اضغط «شيل الخلفية»، والشدة بتوسّع أو تضيّق اللي بيتشال. «عرض المات» بيوريك اللي اتشال بالظبط. التصدير من الاستوديو بياخد أول 60 ثانية من الفيديو.',
   defaults:()=>JSON.parse(JSON.stringify(DEF)),
   size:p=>({w:p.w||1280,h:p.h||720}),
   render:render, primeOne:primeOne, ui:ui, audioTrack:audioTrack, destroy(){}
  });
 }
 var fillOn=true;
 window.BGCUT={init:init,load:load,render:function(cv,src,opts){ draw(cv,src,opts||{},!!(opts&&opts.matte)); },state:function(){return {ready:!!seg,loading:!!loading,error:err};},video:function(){return vEl},masks:function(){return {list:vMasks,meta:vMeta}},setFill:function(v){fillOn=!!v;return fillOn},getFill:function(){return fillOn}};
})();
;
/* ==== st-facepuppet.js ==== */
/* st-facepuppet.js — أداة «وش بيتكلم»: تختار صورة وش + ملف صوت، والفم بيتحرك مع الكلام لوحده،
   مع رمش تلقائي. التحليل كله محلي على الجهاز (FACE.envelope + FACE.puppet من facepuppet.js). */
(function(){
 const ID="facepuppet";
 const DEF={w:1280,h:720,src:'',vsrc:'',asrc:'',mouthSize:1,gain:1,smile:0,blink:1,bg:'#101820',inplace:1,subtle:1};
 let key='',rig=null,rigBusy=null,rigErr='';
 let akey='',env=null,envFps=30,aBusy=null,aErr='';
 let vkey='',vtrack=null,vrig=null,vbusy=null,verr='',vprog=0;

 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 function note(g,W,H,msg){
  try{ g.fillStyle='rgba(20,26,36,.82)'; g.fillRect(0,H-46,W,46);
   g.fillStyle='#cfe0f5'; g.font='700 17px CairoSB,sans-serif'; g.textAlign='center'; g.direction='rtl';
   g.fillText(msg,W/2,H-16); g.textAlign='left'; }catch(e){}
 }
 /* ---- تجهيز الوش: كشف + قص + محرك التحريك ---- */
 function loadRig(src){
  if(!src)return Promise.reject(new Error('مفيش صورة'));
  if(key===src&&rig)return Promise.resolve(rig);
  if(rigBusy&&key===src)return rigBusy;
  key=src;rig=null;rigErr='';
  rigBusy=(async()=>{
   const im=await new Promise(function(res,rej){const i=new Image();i.onload=function(){res(i)};i.onerror=function(){rej(new Error('الصورة مش بتفتح'))};i.src=src});
   const d=await FACE.detect(im);
   if(!d||!d.L||!d.L.length)throw new Error('مفيش وش واضح في الصورة');
   const cut=FACE.cutout(im,d.L);
   rig=FACE.puppet(im,d.L,cut);
   try{rig.im=im}catch(e){}
   return rig;
  })();
  rigBusy=rigBusy.catch(function(e){rigErr=String((e&&e.message)||e);rigBusy=null;throw e});
  return rigBusy;
 }
 /* ---- فيديو الوش: تتبع الوش في الفيديو مرة واحدة، وبعدها الحركة بتتحسب من العينات ---- */
 function loadVideo(src,W,H){
  if(!src)return Promise.reject(new Error('مفيش فيديو'));
  if(vkey===src&&vtrack&&vrig)return Promise.resolve({trk:vtrack,rig:vrig});
  if(vbusy&&vkey===src)return vbusy;
  vkey=src;vtrack=null;vrig=null;verr='';vprog=0;
  vbusy=(async()=>{
   const v=document.createElement('video');
   v.muted=true;v.playsInline=true;v.preload='auto';v.src=src;
   await new Promise(function(res,rej){
    const ok=function(){res()};
    v.addEventListener('loadedmetadata',ok,{once:true});
    v.addEventListener('error',function(){rej(new Error('الفيديو مش بيتفتح'))},{once:true});
    setTimeout(ok,8000);
   });
   if(!v.videoWidth)throw new Error('الفيديو مش مقروء');
   const trk=await FACE.track(v,{fps:12,onProg:function(x){vprog=x}});
   if(!trk||!trk.samples||!trk.samples.length)throw new Error('مفيش وش اتلقى في الفيديو');
   const good=trk.samples.filter(function(s){return !s.miss});
   if(!good.length)throw new Error('مفيش وش واضح في الفيديو');
   const tRef=good[Math.floor(good.length/2)].t;
   const rig=await FACE.videoRig(v,trk,tRef,W||1280,H||720);
   vtrack=trk;vrig=rig;vprog=1;
   return {trk:trk,rig:rig};
  })();
  vbusy=vbusy.catch(function(e){verr=String((e&&e.message)||e);vbusy=null;throw e});
  return vbusy;
 }

 /* ---- الصوت → منحنى فتح الفم ---- */
 function loadEnv(src){
  if(!src)return Promise.reject(new Error('مفيش صوت'));
  if(akey===src&&env)return Promise.resolve(env);
  if(aBusy&&akey===src)return aBusy;
  akey=src;env=null;aErr='';
  aBusy=(async()=>{
   const ab=await (await fetch(src)).arrayBuffer();
   const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
   const buf=await new Promise(function(res,rej){ac.decodeAudioData(ab,res,function(){rej(new Error('ملف الصوت مش مقروء'))})});
   try{ac.close()}catch(e){}
   env=FACE.envelope(buf,envFps);
   env.__dur=buf.duration;
   return env;
  })();
  aBusy=aBusy.catch(function(e){aErr=String((e&&e.message)||e);aBusy=null;throw e});
  return aBusy;
 }
 /* رمشة كل ~3.4 ثانية */
 function blinkAt(t){ const P=3.4,ph=((t%P)+P)%P; if(ph<3.2)return 0; return Math.sin(((ph-3.2)/0.2)*Math.PI); }
 function render(cv,p,t){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  /* خلفية شفافة: الوش يتركّب فوق فيديو/صورة تحته بدل ما يغطيها */
  if(!p||p.bg!=='none'){g.fillStyle=(p&&p.bg)||'#101820';g.fillRect(0,0,W,H)}
  const vmode=!!(p&&p.vsrc&&vtrack&&vrig);
  const r=vmode?vrig.P:rig;
  if(!r){
   if(p&&p.src&&key!==p.src&&!rigBusy)loadRig(p.src).then(function(){try{if(window.STC&&STC.refresh)STC.refresh(ID)}catch(e){}},function(){});
   if(p&&p.vsrc&&!vtrack&&!vbusy&&vkey!==p.vsrc)loadVideo(p.vsrc,W,H).then(function(){try{if(window.STC&&STC.refresh)STC.refresh(ID)}catch(e){}},function(){});
   const msg=(p&&p.vsrc)?(verr?('الفيديو: '+String(verr).slice(0,60)):(vbusy?('بيتبع الوش… '+Math.round(vprog*100)+'%'):'بيجهّز الفيديو…')):(rigErr?('الوش مش جاهز: '+String(rigErr).slice(0,70)):((p&&p.src)?'بيجهّز الوش…':'اختار صورة وش أو فيديو وش الأول'));
   note(g,W,H,msg);
   return;
  }
  let open=0;
  if(env&&env.length){ const i=Math.max(0,Math.min(env.length-1,Math.round(Math.max(0,t||0)*envFps))); open=Math.min(1,env[i]*((p&&p.gain)||1)); }
  const bk=blinkAt(t||0)*((p&&p.blink)?1:0);
  const hh=r.h+r.pad;
  let k=Math.min(W*0.92/r.w,H*0.96/hh);
  let ox=(W-r.w*k)/2, oy=H-hh*k, rot=0;
  if(vmode){
   const tr=FACE.trackAt(vtrack,t||0)||vrig.ref, rf=vrig.ref||{nx:.5,ny:.5,s:.2,roll:0};
   const rs=(rf.s>1e-4)?(tr.s/rf.s):1;
   k*=Math.max(.35,Math.min(2.6,rs));
   ox+=((tr.nx||.5)-(rf.nx||.5))*W;
   oy+=((tr.ny||.5)-(rf.ny||.5))*H;
   rot=(tr.roll||0)-(rf.roll||0);
  }
  /* وضع «في مكانه»: بنرسم الصورة الأصلية نفسها، وبناخد من الدمية الفم بس —
     فمافيش راس مكرّرة ولا قص بيضاوي، والتعديل على نفس الوش في نفس مكانه. */
  if(p&&p.inplace&&r.im&&!p.vsrc){
   const bx=r.box.x,by=r.box.y,iw=r.im.naturalWidth,ih=r.im.naturalHeight;
   g.drawImage(r.im,ox-bx*k,oy-by*k,iw*k,ih*k);
   const oc=document.createElement('canvas');oc.width=W;oc.height=H;
   const og=oc.getContext('2d');
   r.render(og,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:0,blinkR:0,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
   const A=r.anchors||{},cx0=(A.cL?A.cL.x:0),cx1=(A.cR?A.cR.x:0),mwA=Math.abs(cx1-cx0)||r.w*0.2;
   const mx0=Math.max(0,Math.floor(ox+(Math.min(cx0,cx1)-mwA*0.35)*k));
   const mx1=Math.min(W,Math.ceil(ox+(Math.max(cx0,cx1)+mwA*0.35)*k));
   const my0=Math.max(0,Math.floor(oy+(r.lipTop-(r.maxH||mwA*0.4))*k));
   const my1=Math.min(H,Math.ceil(oy+(r.lipBot+(r.maxH||mwA*0.4))*k));
   if(mx1>mx0&&my1>my0){
    /* الترقيع بحواف مبلّلة، وإلا بيبان خط مستطيل حوالين الفم */
    const pw=mx1-mx0,ph=my1-my0;
    const pc=document.createElement('canvas');pc.width=pw;pc.height=ph;
    const pg=pc.getContext('2d');
    pg.drawImage(oc,mx0,my0,pw,ph,0,0,pw,ph);
    /* الحواف بتتلحّم بقناع متبلر لوحده، فمحتوى الترقيع بيفضل حاد */
    const f=Math.max(2,Math.round(Math.min(pw,ph)*.18));
    const mk=document.createElement('canvas');mk.width=pw;mk.height=ph;
    const mg=mk.getContext('2d');
    mg.filter="blur("+Math.round(f*.6)+"px)";
    mg.fillStyle="#fff";mg.fillRect(f,f,Math.max(1,pw-2*f),Math.max(1,ph-2*f));
    mg.filter="none";
    pg.globalCompositeOperation="destination-in";
    pg.drawImage(mk,0,0);
    pg.globalCompositeOperation="source-over";
    g.drawImage(pc,mx0,my0);
   }
   return;
  }
  if(rot){
   g.save();g.translate(W/2,H/2);g.rotate(rot);g.translate(-W/2,-H/2);
   r.render(g,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:bk,blinkR:bk,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
   g.restore();
  } else r.render(g,ox,oy,k,{open:open,smile:(p&&p.smile)||0,blinkL:bk,blinkR:bk,mouthSize:(p&&p.mouthSize)||1,subtle:(p&&p.subtle===0)?0:1});
 }
 function primeOne(q,t){
  const jobs=[];
  if(q&&q.src)jobs.push(loadRig(q.src).catch(function(){}));
  if(q&&q.asrc)jobs.push(loadEnv(q.asrc).catch(function(){}));
  if(q&&q.vsrc)jobs.push(loadVideo(q.vsrc,(q.w||1280),(q.h||720)).catch(function(){}));
  return Promise.all(jobs);
 }
 function audioTrack(p){
  const src=p&&p.asrc;if(!src)return null;
  return fetch(src).then(function(r){return r.arrayBuffer()}).then(function(ab){
   const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
   return new Promise(function(res,rej){ac.decodeAudioData(ab,function(b){try{ac.close()}catch(e){}res(b)},function(){try{ac.close()}catch(e){}rej(new Error('audio_decode_failed'))})});
  });
 }
 function ui(host,ctx){
  const p=ctx.get();
  host.innerHTML='';
  const wrap=document.createElement('div');wrap.style.cssText='display:flex;flex-direction:column;gap:8px;padding:4px 0';
  const bar=document.createElement('div');bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap';
  const imgIn=document.createElement('input');imgIn.type='file';imgIn.accept='image/*';imgIn.style.display='none';imgIn.id='fpImg';
  const audIn=document.createElement('input');audIn.type='file';audIn.accept='audio/*';audIn.style.display='none';audIn.id='fpAud';
  const vidIn=document.createElement('input');vidIn.type='file';vidIn.accept='video/*';vidIn.style.display='none';vidIn.id='fpVid';
  const bVid=document.createElement('button');bVid.textContent='اختار فيديو الوش';bVid.style.cssText='padding:9px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 13px CairoSB,sans-serif';
  const bImg=document.createElement('button');bImg.textContent='اختار صورة الوش';bImg.style.cssText='padding:9px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 13px CairoSB,sans-serif';
  const bAud=document.createElement('button');bAud.textContent='اختار ملف الصوت';bAud.style.cssText=bImg.style.cssText;
  const bPlay=document.createElement('button');bPlay.textContent='شغّل المعاينة';bPlay.style.cssText='padding:9px 14px;border-radius:10px;border:0;background:#2f7d5b;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif';
  const st=document.createElement('span');st.id='fpStat';st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  bar.appendChild(bVid);bar.appendChild(bImg);bar.appendChild(bAud);bar.appendChild(bPlay);bar.appendChild(imgIn);bar.appendChild(vidIn);bar.appendChild(audIn);bar.appendChild(st);
  wrap.appendChild(bar);
  const pv=document.createElement('canvas');pv.id='fpPrev';pv.width=480;pv.height=270;
  pv.style.cssText='width:100%;max-width:520px;border-radius:10px;background:#0d1117';
  wrap.appendChild(pv);
  const sld=(label,key,min,max,val)=>{const l=document.createElement('label');l.style.cssText='display:flex;gap:8px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
   const s=document.createElement('input');s.type='range';s.min=min;s.max=max;s.value=val;s.style.cssText='flex:1;min-width:110px';
   const v=document.createElement('span');v.textContent=val;v.style.cssText='min-width:30px;color:#9fb3c8';
   s.oninput=function(){v.textContent=s.value;ctx.set({[key]:Number(s.value)});paint()};
   l.appendChild(document.createTextNode(label));l.appendChild(s);l.appendChild(v);return l};
  const rows=document.createElement('div');rows.style.cssText='display:flex;flex-direction:column;gap:6px';
  rows.appendChild(sld('حجم الفم',"mouthSize",60,160,Math.round((p.mouthSize||1)*100)));
  rows.appendChild(sld('حساسية الصوت',"gain",60,160,Math.round((p.gain||1)*100)));
  rows.appendChild(sld('ابتسامة',"smile",-100,100,Math.round((p.smile||0)*100)));
  const chk=document.createElement('label');chk.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=!!p.blink;cb.onchange=function(){ctx.set({blink:cb.checked?1:0});paint()};
  chk.appendChild(cb);chk.appendChild(document.createTextNode('رمش تلقائي'));
  rows.appendChild(chk);
  /* «في مكانه»: الصورة الأصلية زي ما هي والفم بس بيتحرك — من غير راس مقصوصة مكرّرة */
  const chk2=document.createElement('label');chk2.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb2=document.createElement('input');cb2.type='checkbox';cb2.id='fpInPlace';cb2.checked=(p.inplace!==0);
  cb2.onchange=function(){ctx.set({inplace:cb2.checked?1:0});paint();ctx.rerender&&ctx.rerender()};
  chk2.appendChild(cb2);chk2.appendChild(document.createTextNode('في مكانه (الصورة الأصلية، الفم بس بيتحرك)'));
  rows.appendChild(chk2);
  /* «خفيف»: فتحة صغيرة وظل على الشفة — الشكل المقنع من صورة ساكنة */
  const chk3=document.createElement('label');chk3.style.cssText='display:flex;gap:6px;align-items:center;font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  const cb3=document.createElement('input');cb3.type='checkbox';cb3.id='fpSubtle';cb3.checked=(p.subtle!==0);
  cb3.onchange=function(){ctx.set({subtle:cb3.checked?1:0});paint();ctx.rerender&&ctx.rerender()};
  chk3.appendChild(cb3);chk3.appendChild(document.createTextNode('حركة خفيفة (فتحة صغيرة + ظل شفة)'));
  rows.appendChild(chk3);
  wrap.appendChild(rows);
  host.appendChild(wrap);

  function params(){const q=ctx.get()||{};return {src:q.src||'',vsrc:q.vsrc||'',asrc:q.asrc||'',bg:q.bg||'#101820',mouthSize:(q.mouthSize||100)/100,gain:(q.gain||100)/100,smile:(q.smile||0)/100,blink:q.blink,subtle:(q.subtle===0)?0:1}};
  function paint(t){ render(pv,params(),t||0); }
  imgIn.onchange=function(){const f=imgIn.files&&imgIn.files[0];if(!f)return;
   const r=new FileReader();r.onload=function(){ctx.set({src:r.result});st.textContent='بيجهّز الوش…';
    loadRig(r.result).then(function(){st.textContent='الوش جاهز';paint();ctx.rerender&&ctx.rerender()},function(e){st.textContent='فشل: '+String(e.message||e)})};
   r.readAsDataURL(f)};
  audIn.onchange=function(){const f=audIn.files&&audIn.files[0];if(!f)return;
   const r=new FileReader();r.onload=function(){ctx.set({asrc:r.result});st.textContent='بيحلّل الصوت…';
    loadEnv(r.result).then(function(e){const d=(env&&env.__dur)||0;st.textContent='الصوت جاهز — '+d.toFixed(1)+' ث';
      try{if(window.STU&&d>0){STU.dur=Math.max(.5,Math.min(120,Math.round(d*100)/100));var sd=document.querySelector('#stDur');if(sd)sd.value=STU.dur;STU.saveDraft&&STU.saveDraft()}}catch(_){}
      paint();ctx.rerender&&ctx.rerender()},function(e){st.textContent='فشل: '+String(e.message||e)})};
   r.readAsDataURL(f)};
  let au=null,raf=0;
  bPlay.onclick=function(){
   const q=ctx.get()||{};if(!q.asrc){st.textContent='اختار ملف الصوت الأول';return}
   try{if(au){au.pause();cancelAnimationFrame(raf)} }catch(e){}
   au=new Audio(q.asrc);
   au.onloadedmetadata=function(){};
   au.onended=function(){cancelAnimationFrame(raf);paint(0)};
   au.play().then(function(){
    const tick=function(){if(!au||au.paused)return;paint(au.currentTime);raf=requestAnimationFrame(tick)};
    tick();
   }).catch(function(){st.textContent='المتصفح منع التشغيل — دوس تاني'});
  };
  vidIn.onchange=function(){const f=vidIn.files&&vidIn.files[0];if(!f)return;
   const rd=new FileReader();rd.onload=function(){ctx.set({vsrc:rd.result});st.textContent='بيتبع الوش في الفيديو…';
    const W=pv.width,H=pv.height;
    loadVideo(rd.result,W,H).then(function(){st.textContent='الفيديو متتبَّع — '+(vtrack.samples.length)+' عينة';paint(0);ctx.rerender&&ctx.rerender()},
     function(e){st.textContent='فشل: '+String(e.message||e)})};
   rd.readAsDataURL(f)};
  bVid.onclick=function(){vidIn.click()};
  bImg.onclick=function(){imgIn.click()};
  bAud.onclick=function(){audIn.click()};
  /* خلفية شفافة: الوش يتركّب فوق الفيديو/الصورة اللي تحته */
  const bgLbl=document.createElement('label');bgLbl.style.cssText='display:inline-flex;gap:5px;align-items:center;font:700 11px Cairo,sans-serif;color:#dfe9ff;cursor:pointer';
  const bgChk=document.createElement('input');bgChk.type='checkbox';bgChk.id='fpBgNone';bgChk.checked=(p.bg==='none');
  bgChk.onchange=function(){ctx.set({bg:bgChk.checked?'none':'#101820'});try{ctx.rerender&&ctx.rerender()}catch(e){}paint()};
  bgLbl.appendChild(bgChk);bgLbl.appendChild(document.createTextNode('خلفية شفافة'));
  bar.appendChild(bgLbl);
  if(p.vsrc&&vkey!==p.vsrc)loadVideo(p.vsrc,pv.width,pv.height).then(function(){paint()},function(){});
  else if(p.src&&key!==p.src)loadRig(p.src).then(function(){paint()},function(){});
  if(p.asrc&&akey!==p.asrc)loadEnv(p.asrc).then(function(){paint()},function(){});
  if(rigErr)st.textContent='فشل: '+rigErr;else if(rig&&env)st.textContent='جاهز';else if(rig)st.textContent='الوش جاهز — اختار الصوت';
  paint((window.__tl&&__tl.state&&__tl.state.playhead)||0);
 }
 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"وش بيتكلم",cat:"مؤثرات",icon:(window.IG?IG('user',16):''),
   desc:'صورة وش + صوت → الفم بيتحرك مع الكلام لوحده، مع رمش. كله محلي على الجهاز',
   help:'اختار صورة وش واضح (وش واحد قصاد الكاميرا)، واختار ملف الصوت اللي عايز الوش يتكلم بيه (مثلاً WAV من «صوت من نص»). الفم بيفتح ويقفل مع الكلام تلقائيًا، وبيغمض عينه كل شوية. «حساسية الصوت» بتكبّر أو تصغّر حركة الفم، و«حجم الفم» بيظبط مقدار الفتح. «شغّل المعاينة» بيسمّعك الصوت ويوريك الحركة في نفس الوقت. «اختار فيديو الوش» بيتبع الوش في الفيديو كله (تتبع محلي على الجهاز) والوش بيفضل لازق في مكانه مع الحركة والزوم والدوران، والفم بيتحرك مع الصوت اللي تختاره.',
   defaults:function(){return JSON.parse(JSON.stringify(DEF))},
   size:function(p){return {w:p.w||1280,h:p.h||720}},
   render:render,primeOne:primeOne,ui:ui,audioTrack:audioTrack,destroy:function(){}
  });
 }
 window.FACEP={render:render,load:loadRig,loadEnv:loadEnv,rig:function(){return rig},env:function(){return env}};
})();
;
/* ==== afxui.js ==== */
/* afxui.js — كارت «معالجات الصوت (٢٠)» في لوحة الكليب الصوتي.
   بيحط القيم في c.p.fx، والمحرك (audiofx.js) بيرندرها مرة واحدة وبيستخدمها في المعاينة والتصدير. */
(function(){
 const DEF=[
  ['low','EQ منخفض (dB)',-24,24,1],['mid','EQ وسط (dB)',-24,24,1],['high','EQ عالي (dB)',-24,24,1],
  ['hp','High-pass (Hz)',0,1000,10],['lp','Low-pass (Hz)',0,20000,100],
  ['gate','بوابة الضوضاء',0,1,0.01],['comp','ضغط',0,1,0.01],['lim','ليمتر',0,1,0.01],
  ['deess','De-esser',0,1,0.01],['norm','تطبيع',0,1,0.01],
  ['rev','صدى الغرفة',0,1,0.01],['echo','إيكو',0,1,0.01],['drive','دفء/تشبّع',0,1,0.01],
  ['width','اتساع ستيريو',0,2,0.01],['mono','مونو',0,1,0.01],['dc','قطع DC',0,1,0.01],
  ['fin','فيد دخول (ث)',0,3,0.01],['fout','فيد خروج (ث)',0,3,0.01],['trim','قص السكوت',0,1,0.01],
  ['gain','مكسب (dB)',-24,24,1]
 ];
 function hasAud(c){return !!c&&(c.type==='audio'||(c.type==='media'&&(c._abuf0||c.abuf)))}
 window.AFXDEFUI=DEF;
 window.hasAud=hasAud;window.openAfx=function(c){try{c=c||sel();if(!hasAud(c)){toast('اختار كليب فيه صوت الأول');return}S.sel=c.id;S.msel=[c.id];insp();setTimeout(()=>{const b=document.getElementById('afxB');if(b){b.scrollIntoView({block:'center'});b.style.outline='2px solid var(--ac,#4fc3f7)';setTimeout(()=>{b.style.outline=''},1400)}},120)}catch(e){}};
 const _tb=()=>{const bar=document.getElementById('tlbar');if(!bar||document.getElementById('bAfx'))return bar?true:false;const b=document.createElement('button');b.id='bAfx';b.textContent='معالجات الصوت';b.title='٢٠ معالج على كليب الصوت المحدد';b.onclick=()=>window.openAfx();const k=document.getElementById('bDel');k?k.after(b):bar.appendChild(b);return true};
 if(!_tb()){const t0=setInterval(()=>{if(_tb())clearInterval(t0)},300)}
 function hook(){
 if(typeof _inspBuild!=='function'||_inspBuild.__afx)return false;
 const w=_inspBuild;
 _inspBuild=function(){
  w.apply(this,arguments);
  let c=null;try{c=sel()}catch(e){c=null}
  if(!hasAud(c))return;
  const el=document.getElementById('insp'); if(!el||el.querySelector('#afxB'))return;
  window.__AFXUI=1;
  const fx=c.p.fx||{};
  const row=d=>`<div style="margin:4px 0 7px"><div style="display:flex;justify-content:space-between;align-items:center;gap:4px"><label style="font-size:11px">${d[1]}</label><b class="ds-slv" id="afxv_${d[0]}" style="font-size:10px">${fx[d[0]]!==undefined?fx[d[0]]:(d[0]==='width'?1:0)}</b></div><div style="display:grid;grid-template-columns:minmax(45px,1fr) auto auto;align-items:center;gap:3px"><input style="width:100%;max-width:100%" type="range" min="${d[2]}" max="${d[3]}" step="${d[4]}" data-afx="${d[0]}" value="${fx[d[0]]!==undefined?fx[d[0]]:(d[0]==='width'?1:0)}"></div></div>`;
  el.insertAdjacentHTML('beforeend',`<div class="tcard" id="afxB" style="margin-top:10px"><h3>♫ معالجات الصوت (٢٠) · <b id="afxN">${(window.fxCount?fxCount(c.p.fx):0)}</b> شغّال</h3><div style="max-height:320px;overflow:auto">${DEF.map(row).join('')}</div><div class="tb" style="margin-top:6px"><button class="pri" id="afxGo">طبّق المعالجة</button><button id="afxClr">صفّر الكل</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">المعالجة بتتحسب مرة واحدة على بافر الكليب، ونفس النتيجة بتتسمع في المعاينة وبتتكتب في الملف المصدَّر.</p></div>`);
  el.querySelectorAll('[data-afx]').forEach(i=>{i.oninput=()=>{const k=i.dataset.afx;c.p.fx=c.p.fx||{};c.p.fx[k]=+i.value;const v=el.querySelector('#afxv_'+k);if(v)v.textContent=i.value;const n=el.querySelector('#afxN');if(n)n.textContent=String(window.fxCount?fxCount(c.p.fx):0);clearTimeout(c._afxT);c._afxT=setTimeout(()=>{try{fxApply(c,true)}catch(e){}},250)};});
  const go=el.querySelector('#afxGo'); if(go)go.onclick=async()=>{try{await fxApply(c)}catch(e){}};
  const clr=el.querySelector('#afxClr'); if(clr)clr.onclick=()=>{delete c.p.fx;delete c._fxbuf;c._fxkey=null;if(c.type!=='audio'&&c._abuf0)c.abuf=c._abuf0;insp();req();};
 };
 _inspBuild.__afx=1;return true}
 if(!hook()){const t=setInterval(()=>{if(hook())clearInterval(t)},200)}
})();
;
/* ==== audit.js ==== */
/* audit.js — محرك التدقيق: بيفحص كل أزرار الواجهة وكل أداة في الاستوديو ويقول الشغّال والميت.
   - الأزرار: بيدوّر على كل زرار في الواجهة ويشوف هو موصول بكود البرنامج ولا لأ.
   - الأدوات: بيحمّل ملف كل أداة فعلًا ويتأكد إنها سجّلت نفسها في السجل.
   - لوحة النتيجة: زرار «تدقيق» تحت تاب الأدوات. */
(function(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let SRC=null;
 async function corpus(){
  if(SRC!==null)return SRC;
  const urls=[...document.scripts].map(s=>s.src).filter(Boolean);
  const parts=[];
  for(const u of urls){try{parts.push(await (await fetch(u)).text())}catch(e){}}
  SRC=parts.join('\n');return SRC;
 }
 function label(el){return (el.textContent||el.value||el.getAttribute('aria-label')||el.title||'').replace(/\s+/g,' ').trim().slice(0,40)}
 function key(el){return el.id?('#'+el.id):(el.dataset.act?('act:'+el.dataset.act):(el.className?('.'+String(el.className).split(' ')[0]):el.tagName.toLowerCase())+'|'+label(el))}
 window.AUDIT={
  liveDefault:true,
  async run(opt){
   opt=opt||{};const src=await corpus();
   let tl=[];
   const scope=opt.scope||document.body;
   const els=[...scope.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')].filter(e=>!e.closest('#auditBox'));
   const dead=[],wired=[];
   for(const e of els){
    const inline=!!(e.onclick||e.getAttribute('onclick'));
    const k=key(e),id=e.id,act=e.dataset.act,cls=String(e.className||'').split(' ')[0];
    const hit=inline||(id&&src.includes(id))||(act&&src.includes(act))||(cls&&src.includes(cls));
    (hit?wired:dead).push(k);
   }
   /* فحص حي: حمّل ملف كل أداة وشوف اتسجّلت في STC ولا لأ */
   let live=[];
   if(opt.tools!==false){
    const man=(window.TOOLMAN||[]);
    for(const e of man){
     const id=e.id,file=e.file;
     if(window.STC&&STC.tools&&STC.tools[id]){live.push({tool:id,opened:true,cached:true});continue}
     let ok=false,err=null;
     try{
      const t=await (await fetch(file)).text();
      const s=document.createElement('script');s.textContent=t;document.head.appendChild(s);s.remove();
      ok=!!(window.STC&&STC.tools&&STC.tools[id]);
     }catch(x){err=String(x.message||x)}
     live.push({tool:id,opened:ok,err});
    }
   }
   tl=[];try{tl=(window.STC&&STC.list)?STC.list():[]}catch(e){}
   const stubs=tl.filter(t=>t.stub).map(t=>t.id);
   const real=tl.filter(t=>!t.stub);
   const noImpl=real.filter(t=>!(t.build||t.mount||t.open||t.make||t.create)).map(t=>t.id);
   const cats={};for(const t of tl)cats[t.cat||'أخرى']=(cats[t.cat||'أخرى']||0)+1;
   return {toolsTotal:tl.length,toolsReal:real.length,toolsStub:stubs.length,stubList:stubs.slice(0,30),toolsNoImpl:noImpl.slice(0,20),cats,
    buttons:els.length,wired:wired.length,dead:dead.length,deadList:dead.slice(0,40),
    live:live,liveOk:live.filter(t=>t.opened).length,liveFail:live.filter(t=>!t.opened).map(t=>t.tool),
    files:document.scripts.length};
  },
  async panel(){
   let b=document.getElementById('auditBox');
   if(!b){b=document.createElement('div');b.id='auditBox';
    b.style.cssText='position:fixed;inset:6% 8%;z-index:99999;background:#12161f;color:#e8eefc;border:1px solid #2b3a55;border-radius:14px;padding:14px;overflow:auto;direction:rtl;font-size:12px';
    document.body.appendChild(b);}
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div><p>بيشتغل… بيفحص الأزرار ويحمّل كل أداة.</p>';
   const x0=document.getElementById('auditX');if(x0)x0.onclick=()=>b.remove();
   const r=await this.run({tools:this.liveDefault!==false});
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div>'
    +'<p style="line-height:1.9">أدوات في السجل: <b>'+r.toolsTotal+'</b> · مسجّلة بحق: <b style="color:#6ee7b7">'+r.toolsReal+'</b> · ناقصة: <b style="color:'+(r.toolsStub?'#fca5a5':'#6ee7b7')+'">'+r.toolsStub+'</b><br>'
    +'فحص حي: حمّلت <b>'+r.live.length+'</b> أداة · نجحت: <b style="color:#6ee7b7">'+r.liveOk+'</b> · فشلت: <b style="color:'+(r.liveFail.length?'#fca5a5':'#6ee7b7')+'">'+r.liveFail.length+'</b><br>'
    +'أزرار: <b>'+r.buttons+'</b> · موصولة بالكود: <b style="color:#6ee7b7">'+r.wired+'</b> · ميتة: <b style="color:'+(r.dead?'#fca5a5':'#6ee7b7')+'">'+r.dead+'</b></p>'
    +'<div style="max-height:42vh;overflow:auto"><table style="width:100%;border-collapse:collapse"><tr><th align="right">أداة</th><th>اتسجّلت</th></tr>'
    +r.live.map(t=>'<tr><td>'+t.tool+'</td><td style="color:'+(t.opened?'#6ee7b7':'#fca5a5')+'">'+(t.opened?'✓':'لا')+'</td></tr>').join('')+'</table></div>'
    +(r.dead?'<p style="color:#fca5a5">أزرار بلا كود: '+r.deadList.join(' · ')+'</p>':'');
   const x=document.getElementById('auditX');if(x)x.onclick=()=>b.remove();
   return r;
  }
 };
 window.AUDIT_READY=1;
})();
;
/* ==== numwheel.js ==== */
/* ==========================================================
   numwheel.js — كل إعداد رقمي في البرنامج: عجلة ماوس + خانة تكتب فيها الرقم
   بجانب الحقول الرقمية عجلة للسحب بالماوس أو اللمس. السلايدر له كمان خانة
   رقمية، أما حقل الرقم الموجود فبيفضل زي ما هو. نفس المدى والخطوات في الاتنين.
   ========================================================== */
(function(){
 if(window.NW)return;
 var ENH=new WeakSet();
 var AR="٠١٢٣٤٥٦٧٨٩";
 function toLatin(s){
  s=String(s==null?"":s);
  for(var i=0;i<10;i++)s=s.split(AR[i]).join(String(i));
  s=s.replace(/[٠-٩]/g,function(c){return String(AR.indexOf(c))});
  return s.replace(/٫/g,".").replace(/[^0-9.\-+]/g,"");
 }
 function dec(v){
  var s=String(v);
  var i=s.indexOf(".");
  return i<0?0:(s.length-i-1);
 }
 function fmt(r,v){
  var st=parseFloat(r.step||"1");
  var d=st&&st<1?Math.min(4,dec(st)):0;
  var n=parseFloat(v);
  if(!isFinite(n))n=0;
  return d?n.toFixed(d):String(Math.round(n));
 }
 function fire(r){
  try{r.dispatchEvent(new Event("input",{bubbles:true}))}catch(e){}
  try{r.dispatchEvent(new Event("change",{bubbles:true}))}catch(e){}
 }
 function stepOf(r){
  var st=parseFloat(r.step||"1");
  if(!isFinite(st)||st<=0)st=1;
  return st;
 }
 function clampTo(r,v){
  var mn=r.min===""?-Infinity:parseFloat(r.min);
  var mx=r.max===""?Infinity:parseFloat(r.max);
  if(isFinite(mn)&&v<mn)v=mn;
  if(isFinite(mx)&&v>mx)v=mx;
  return v;
 }
 function setValue(r,v){
  const mn=r.min===""?NaN:Number(r.min),base=Number.isFinite(mn)?mn:0,st=stepOf(r);
  if(r.step!=="any")v=base+st*Math.round((v-base)/st);
  r.value=String(clampTo(r,+v.toFixed(8)));
 }
 function nudge(r,dir,mult){
  const cur=Number(r.value)||0;
  setValue(r,cur+stepOf(r)*dir*(mult||1));fire(r);sync(r);badgeSync(r);
 }
 function addDial(r){
  const d=document.createElement('button');d.type='button';d.className='nw-dial';
  const title=r.getAttribute('aria-label')||r.title||r.labels?.[0]?.textContent.trim()||r.previousElementSibling?.closest('label')?.textContent.trim();
  d.title='لف بالسحب يمين أو شمال';
  d.setAttribute('aria-label',title?'عجلة '+title:'تغيير القيمة بالسحب');
  d.innerHTML='<span aria-hidden="true">◔</span>';
  d.style.cssText='display:inline-grid;place-items:center;width:22px;height:22px;min-width:22px;flex:0 0 22px;margin:0 3px;padding:0;border:1px solid #ffffff40;border-radius:50%;background:#131d31;color:#b4d9ff;vertical-align:middle;cursor:ew-resize;touch-action:none;user-select:none';
  let active=null;
  d.onpointerdown=e=>{if(r.disabled||r.readOnly||!e.isPrimary||e.button!==0)return;e.preventDefault();e.stopPropagation();d.focus({preventScroll:true});
   active={id:e.pointerId,x:e.clientX,y:e.clientY,v:Number(r.value)||0,steps:0};d.setPointerCapture(e.pointerId)};
  d.onpointermove=e=>{if(!active||active.id!==e.pointerId)return;
   const dx=e.clientX-active.x,dy=active.y-e.clientY;
   const steps=Math.trunc((Math.abs(dx)>=Math.abs(dy)?dx:dy)/5)*(e.shiftKey?10:1);
   if(steps===active.steps)return;active.steps=steps;
   const prev=r.value;setValue(r,active.v+steps*stepOf(r));if(prev===r.value)return;
   active.changed=true;d.firstElementChild.style.transform='rotate('+((steps*12)%360)+'deg)';
   r.dispatchEvent(new Event('input',{bubbles:true}));sync(r);badgeSync(r);
  };
  const end=e=>{if(active?.id!==e.pointerId)return;const changed=active.changed;active=null;
   if(changed)r.dispatchEvent(new Event('change',{bubbles:true}));};
  d.onpointerup=d.onpointercancel=d.onlostpointercapture=end;
  d.onkeydown=e=>{if(r.disabled||r.readOnly||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();nudge(r,e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1,e.shiftKey?10:1)};
  r.insertAdjacentElement('afterend',d);
 }
 function sync(r){
  var box=r._nwb;
  if(!box)return;
  if(document.activeElement!==box)box.value=fmt(r,r.value);
 }
 /* بادج القيمة اللي جنب العنوان (b.ds-slv) لازم يتحدّث مع العجلة/الخانة/السحب */
 function badgeFor(r){
  var par=r.parentElement;
  if(par&&par.querySelector){var b=par.querySelector(".ds-slv");if(b)return b}
  var n=r.previousElementSibling,guard=0;
  while(n&&guard++<3){
   if(n.classList&&n.classList.contains("ds-slv"))return n;
   var q=n.querySelector?n.querySelector(".ds-slv"):null;if(q)return q;
   n=n.previousElementSibling;
  }
  var pp=par&&par.previousElementSibling;
  if(pp&&pp.querySelector){var q2=pp.querySelector(".ds-slv");if(q2)return q2}
  return null;
 }
 function badgeSync(r){
  var b=badgeFor(r);if(!b)return;
  var txt=String(b.textContent||"").trim();
  var suf=/[%٪]$/.test(txt)?"%":"";
  var cur=parseFloat(toLatin(txt)),v=parseFloat(r.value);
  if(suf&&Number(r.max)<=1){const pct=Math.round(100*v)+suf;if(txt!==pct)b.textContent=pct;return;}
  if(isFinite(cur)&&Math.abs(cur-v)<1e-9)return;
  b.textContent=fmt(r,r.value)+suf;
 }
 function enhance(r){
  if(!r||ENH.has(r))return;
  if(r.type!=="range"&&r.type!=="number")return;
  ENH.add(r);
  r.setAttribute("data-nw","1");
  addDial(r);
  /* عجلة الماوس */
  r.addEventListener("wheel",function(e){
   if(r.disabled||r.readOnly||e.ctrlKey&&!e.shiftKey&&!e.altKey)return;   /* زوم الصفحة بCtrl يفضل زي ما هو */
   e.preventDefault();
   var mult=e.shiftKey?10:(e.altKey?.1:1);
   nudge(r,e.deltaY<0?1:-1,mult);
  },{passive:false});
  if(r.type==='number'){
   r.addEventListener('change',()=>{if(r.value!==''&&Number.isFinite(Number(r.value)))setValue(r,Number(r.value))},true);
   return;
  }
  /* خانة الرقم */
  var host=r.parentElement;
  if(!host)return;
  if(r.style.width==="100%"&&!r.style.maxWidth)r.style.maxWidth="calc(100% - 94px)";
  var box=document.createElement("input");
  box.type="text";
  box.inputMode="decimal";
  box.className="nw-box";
  box.dir="ltr";
  box.value=fmt(r,r.value);
  box.title="اكتب الرقم أو لف العجلة على الشريط";
  box.setAttribute("data-nwbox","1");
  box.style.cssText="width:56px;flex:0 0 auto;margin:0 4px;vertical-align:middle;padding:2px 6px;border-radius:7px;border:1px solid #ffffff2e;background:#0f1424;color:#dfe9ff;font:700 11px CairoSB,sans-serif;text-align:center;direction:ltr";
  box.addEventListener("input",function(){
   var t=toLatin(box.value);
   if(t===""||t==="-"||t===".")return;
   var v=parseFloat(t);
   if(!isFinite(v))return;
   setValue(r,v);
   fire(r);
  });
  box.addEventListener("change",function(){box.value=fmt(r,r.value)});
  box.addEventListener("blur",function(){box.value=fmt(r,r.value)});
  box.addEventListener("keydown",function(e){
   if(e.key==="ArrowUp"||e.key==="ArrowDown"){
    e.preventDefault();
    nudge(r,e.key==="ArrowUp"?1:-1,e.shiftKey?10:1);
   }else if(e.key==="Enter"){box.blur()}
   e.stopPropagation();
  });
  box.addEventListener("wheel",function(e){
   e.preventDefault();e.stopPropagation();
   nudge(r,e.deltaY<0?1:-1,e.shiftKey?10:(e.altKey?.1:1));
  },{passive:false});
  try{r.insertAdjacentElement("afterend",box)}catch(e){host.appendChild(box)}
  r._nwb=box;
  r.addEventListener("input",function(){sync(r);badgeSync(r)});
  sync(r);
 }
 function scan(root){
  if(!root||root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
  if(root.nodeType===1&&root.matches&&root.matches('input[type="range"],input[type="number"]'))enhance(root);
  var list=root.querySelectorAll?root.querySelectorAll('input[type="range"],input[type="number"]'):null;
  if(list)for(var i=0;i<list.length;i++)enhance(list[i]);
 }
 function count(){
  var all=document.querySelectorAll('input[type="range"],input[type="number"]');
  var n=0;for(var i=0;i<all.length;i++)if(all[i].getAttribute("data-nw"))n++;
  return {controls:all.length,enhanced:n,ranges:document.querySelectorAll('input[type="range"]').length,numbers:document.querySelectorAll('input[type="number"]').length};
 }
 window.NW={enhance:enhance,scan:scan,count:count,badgeSync:badgeSync};
 function boot(){
  scan(document.body);
  var mo=new MutationObserver(function(ms){
   for(var i=0;i<ms.length;i++){
    var m=ms[i];
    for(var j=0;j<m.addedNodes.length;j++)scan(m.addedNodes[j]);
   }
  });
  mo.observe(document.body,{childList:true,subtree:true});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
;
/* ==== uitheme.js ==== */
/* ==========================================================
   uitheme.js — شريط مساحات العمل فوق (نفس روح المرجع اللي فتحي بعته)
   ٨ مساحات بأسماء عربية بنفس ترتيب المرجع، وكل واحدة بتعمل حاجة فعلية:
   • افتراضي: كل البانلات ظاهرة زي الأصل
   • مراجعة: معاينة كبيرة + التايم لاين أعلى، والمكتبة والخصائص مقفولين
   • تعلّم: بيفتح لوحة الاختصارات
   • شاشة صغيرة: واجهة مضغوطة (حشو أقل، تايم لاين أوسع)
   • قياسي: خصائص + معاينة + تايم لاين بدون مكتبة
   • مكتبات: بيفتح المكتبة
   • مساحتي ١ / ٢: بيحفظوا تخطيطك ويرجّعوه (ضغطة تطبّق، ضغطة مطوّلة تحفظ)
   ========================================================== */
(function () {
  "use strict";
  if (window.WSTABS) return;
  var KEY = "goby.ws.";

  var TABS = [
    { id: "def", n: "افتراضي" },
    { id: "rev", n: "مراجعة" },
    { id: "learn", n: "تعلّم" },
    { id: "small", n: "شاشة صغيرة" },
    { id: "std", n: "قياسي" },
    { id: "libs", n: "مكتبات" },
    { id: "mine1", n: "مساحتي ١" },
    { id: "mine2", n: "مساحتي ٢" }
  ];

  var bar = null, cur = "def", INIT_COLS = "";

  function app() { return document.getElementById("app"); }
  function lib() { return document.getElementById("lib"); }
  function insp() { return document.getElementById("insp"); }

  function clearModes() {
    var a = app(); if (!a) return;
    a.classList.remove("ws-rev", "ws-small", "ws-std");
  }

  function paint() {
    if (!bar) return;
    bar.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.dataset.ws === cur); });
  }

  function fit() { try { if (typeof buildTL === "function") buildTL(); } catch (e) {} }

  function layoutState() {
    var l = lib(), i = insp();
    return {
      lib: !!(l && (getComputedStyle(l).display !== "none") && !l.classList.contains("closed")),
      insp: !!(i && getComputedStyle(i).display !== "none"),
      tlh: (document.documentElement.style.getPropertyValue("--tlh") || "").trim(),
      cols: (document.getElementById("app") || { style: {} }).style.getPropertyValue("grid-template-columns") || ""
    };
  }

  function applyState(s) {
    var l = lib(), i = insp();
    if (l) l.classList.toggle("closed", !s.lib);
    if (i) i.style.display = s.insp ? "" : "none";
    if (s.tlh) document.documentElement.style.setProperty("--tlh", s.tlh);
    cols(app(), s.cols || null);
    fit();
  }

  /* أعمدة الشبكة inline بـ!important لأن طبقة التخطيط في app.js بتحقن !important */
  function cols(a, spec) {
    if (!a) return;
    if (spec) a.style.setProperty("grid-template-columns", spec, "important");
    else a.style.removeProperty("grid-template-columns");
  }

  function apply(id) {
    var a = app();
    cur = id; clearModes();
    cols(a, null);
    if (id === "def") {
      var l = lib(), i = insp();
      if (l) l.classList.remove("closed", "open");
      if (i) i.style.display = "";
      cols(a, INIT_COLS || null);
      fit();
    } else if (id === "rev") {
      if (innerWidth > 820) cols(a, "230px minmax(0,1fr) 150px");
      fit();
    } else if (id === "learn") {
      try { if (window.KEYHELP && KEYHELP.openKeys) KEYHELP.openKeys(); else toast("لوحة الاختصارات مش محمّلة"); }
      catch (e) { toast("لوحة الاختصارات مش محمّلة"); }
    } else if (id === "small") {
      a.classList.add("ws-small");
      fit();
    } else if (id === "std") {
      if (innerWidth > 820) cols(a, "300px minmax(0,1fr) 260px");
      fit();
    } else if (id === "libs") {
      var L = lib();
      if (L) { L.classList.remove("closed"); L.classList.add("open"); }
      fit();
    } else if (id === "mine1" || id === "mine2") {
      var raw = null;
      try { raw = localStorage.getItem(KEY + id); } catch (e) {}
      if (raw) { try { applyState(JSON.parse(raw)); toast("اترجّع تخطيط " + (id === "mine1" ? "١" : "٢")); } catch (e) {} }
      else { save(id); return; }
    }
    paint();
  }

  function save(id) {
    try { localStorage.setItem(KEY + id, JSON.stringify(layoutState())); toast("التخطيط اتحفظ في " + (id === "mine1" ? "مساحتي ١" : "مساحتي ٢")); }
    catch (e) { toast("مقدرتش أحفظ التخطيط"); }
  }

  function build() {
    var host = document.getElementById("app");
    if (!host) return;
    bar = document.getElementById("wstabs");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "wstabs";
      var top = document.getElementById("top");
      if (top && top.parentNode === host) host.insertBefore(bar, top.nextSibling);
      else host.insertBefore(bar, host.firstChild);
    }
    bar.innerHTML = TABS.map(function (t) {
      return '<button type="button" data-ws="' + t.id + '">' + t.n + "</button>";
    }).join("");
    bar.querySelectorAll("button").forEach(function (b) {
      b.onclick = function () { apply(b.dataset.ws); };
      b.oncontextmenu = function (e) {
        if (b.dataset.ws !== "mine1" && b.dataset.ws !== "mine2") return;
        e.preventDefault(); save(b.dataset.ws);
      };
      b.title = (b.dataset.ws === "mine1" || b.dataset.ws === "mine2")
        ? "ضغطة: ترجّع التخطيط المحفوظ · كليك يمين: تحفظ التخطيط الحالي"
        : "مساحة عمل";
    });
    paint();
  }

  function boot() {
    build();
    try { INIT_COLS = getComputedStyle(app()).gridTemplateColumns || ""; } catch (e) {}
  }
  window.WSTABS = { apply: apply, save: save, current: function () { return cur; } };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 0); });
  else setTimeout(boot, 0);
})();
;
/* ==== allnav.js ==== */
/* ===== لوحة «كل الأدوات والمكتبات» — قائمة ثابتة على يمين الواجهة =====
   الهدف: كل أداة استوديو وكل مكتبة تتفتح بضغطة واحدة من غير قوايم متداخلة.
   الكمبيوتر: زر على الحرف اليمين + لوحة بتفتح من اليمين.
   الموبايل: نفس اللوحة بتاخد عرض الشاشة (درج من اليمين). */
(function () {
  if (window.__ALLNAV) return;
  window.__ALLNAV = 1;
  var LIBIC = {stock:"palette",tmpl:"cube",vfx:"sparkle",bg:"camera",text:"scroll",shape:"cube",trans:"link",an:"wave",filt:"snow",lk:"brush",fx:"magic",afx:"sparkle",sfx:"speaker",af:"speaker",flags:"star",icons:"brush",tts:"mic",cap:"note",wb:"pen",mg:"compass",quran:"note",media:"film"};
  function ic(n,s){try{return (window.IG||window.ICON||function(){return ""})(n,s||16)}catch(e){return ""}}
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  var CSS = ''
  + '#anvBtn{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:9380;display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 5px;border-radius:12px 0 0 12px;border:1px solid #ffffff2e;border-right:none;'
  + 'background:linear-gradient(180deg,#2a3358,#151b30);color:#dfe8ff;cursor:pointer;font:700 11.5px/1 inherit;white-space:nowrap}'
  + '#anvBtn:hover{background:linear-gradient(180deg,#33406e,#1a2340);color:#fff;opacity:1}'
  + '#anvBtn .anv-b-ic{font-size:0;line-height:0}'
  + '@media (max-width:760px){#anvBtn{padding:0;width:44px;height:44px;justify-content:center;border-radius:14px;border-right:1px solid #ffffff2e;right:6px}#anvBtn .anv-tx{display:none}}'
  + '#anvBd{position:fixed;inset:0;background:#0009;z-index:9390;opacity:0;pointer-events:none;transition:opacity .16s}'
  + 'body.anv-on #anvBd{opacity:1;pointer-events:auto}'
  + '#anvDrw{position:fixed;top:0;bottom:0;right:0;width:min(390px,92vw);z-index:9400;display:flex;flex-direction:column;'
  + 'background:linear-gradient(170deg,#1b2238,#0e1322);border-left:1px solid #ffffff24;box-shadow:-18px 0 50px #000a;'
  + 'transform:translateX(103%);transition:transform .18s ease-out;direction:rtl;color:#e7eeff}'
  + 'body.anv-on #anvDrw{transform:none}'
  + '#anvDrw .anv-hd{display:flex;align-items:center;gap:8px;padding:12px 12px 8px;border-bottom:1px solid #ffffff14}'
  + '#anvDrw .anv-hd b{font-size:14px}'
  + '#anvDrw .anv-x{margin-inline-start:auto;width:30px;height:30px;border-radius:9px;border:1px solid #ffffff2a;background:#0c1220;color:#cfe0ff;cursor:pointer;font-size:16px;line-height:1}'
  + '#anvDrw .anv-q{padding:10px 12px 6px}'
  + '#anvDrw .anv-q input{width:100%;padding:9px 11px;border-radius:11px;background:#0b1120;border:1px solid #ffffff26;color:#fff;font:inherit;font-size:13px}'
  + '#anvDrw .anv-bd{flex:1;overflow:auto;padding:4px 12px 16px}'
  + '#anvDrw .anv-sec{display:flex;align-items:center;gap:6px;margin:12px 0 6px;font-size:12px;font-weight:800;color:#9fb4dd}'
  + '#anvDrw .anv-sec i{flex:1;height:1px;background:#ffffff17}'
  + '#anvDrw .anv-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}'
  + '#anvDrw .anv-it{display:flex;align-items:center;gap:7px;padding:8px 9px;border-radius:11px;border:1px solid #ffffff1f;background:#ffffff08;color:#e7eeff;cursor:pointer;text-align:right;font:inherit;font-size:12px;line-height:1.25}'
  + '#anvDrw .anv-it:hover{background:#ffffff16;border-color:#ffffff3a}'
  + '#anvDrw .anv-it svg{flex:none;opacity:.9}'
  + '#anvDrw .anv-it span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}'
  + '#anvDrw .anv-empty{padding:14px;color:#8b9bb8;font-size:12px}'
  + '@media (max-width:760px){#anvBtn{padding:10px 5px;font-size:10px}#anvDrw{width:94vw}#anvDrw .anv-grid{grid-template-columns:1fr}}';
  var st = document.createElement("style"); st.id = "anvCss"; st.textContent = CSS; document.head.appendChild(st);

  var rail = document.createElement("button");
  rail.id = "anvBtn"; rail.type = "button"; rail.title = "كل الأدوات والمكتبات";
  rail.innerHTML = '<span class="anv-b-ic">' + ic("sliders", 18) + '</span><span class="anv-tx">الأدوات</span>';
  var bd = document.createElement("div"); bd.id = "anvBd";
  var drw = document.createElement("div"); drw.id = "anvDrw";
  drw.innerHTML = '<div class="anv-hd"><b>كل الأدوات والمكتبات</b><span id="anvCnt" style="font-size:11px;color:#9fb4dd"></span><button class="anv-x" id="anvX" title="إغلاق">✕</button></div>'
    + '<div class="anv-q"><input id="anvQ" placeholder="ابحث باسم الأداة أو المكتبة…" autocomplete="off"></div>'
    + '<div class="anv-bd"><div id="anvTools"></div><div id="anvLibs"></div></div>';

  function tools() { try { return (window.STC && STC.list()) || []; } catch (e) { return []; } }
  function libs() { try { return window.LIBTABS || []; } catch (e) { return []; } }

  function render(q) {
    q = (q || "").trim().toLowerCase();
    var T = tools(), L = libs();
    var tl = T.filter(function (t) { return !q || ((t.name || "") + " " + (t.cat || "") + " " + t.id).toLowerCase().indexOf(q) >= 0; });
    var ll = L.filter(function (x) { return !q || String(x[1] || "").toLowerCase().indexOf(q) >= 0; });
    var byCat = {}, order = [];
    tl.forEach(function (t) { var c = t.cat || "أدوات"; if (!byCat[c]) { byCat[c] = []; order.push(c); } byCat[c].push(t); });
    var h = '<div class="anv-sec">الأدوات <span style="opacity:.7">' + tl.length + ' من ' + T.length + '</span><i></i></div>';
    if (!tl.length) h += '<div class="anv-empty">مفيش أداة بالاسم ده</div>';
    order.forEach(function (c) {
      h += '<div style="margin:6px 0 3px;font-size:11px;color:#8fa4cc">' + esc(c) + '</div><div class="anv-grid">'
        + byCat[c].map(function (t) {
          var icon = (t.icon && String(t.icon).indexOf("<svg") === 0) ? t.icon : ic("sparkle", 16);
          return '<button class="anv-it" data-tool="' + esc(t.id) + '" title="' + esc((t.desc || t.name || "")) + '">' + icon + '<span>' + esc(t.name || t.id) + '</span></button>';
        }).join("") + '</div>';
    });
    h += '<div class="anv-sec">المكتبات <span style="opacity:.7">' + ll.length + '</span><i></i></div>';
    if (!ll.length) h += '<div class="anv-empty">مفيش مكتبة بالاسم ده</div>';
    h += '<div class="anv-grid">' + ll.map(function (x) {
      return '<button class="anv-it" data-lib="' + esc(x[0]) + '">' + ic(LIBIC[x[0]] || "sparkle", 16) + '<span>' + esc(x[1]) + '</span></button>';
    }).join("") + '</div>';
    h += '<div class="anv-sec">كمان<i></i></div><div class="anv-grid">'
      + '<button class="anv-it" data-lib="__studio">' + ic("compass", 16) + '<span>استوديو الأدوات</span></button>'
      + '<button class="anv-it" data-lib="__fonts">' + ic("note", 16) + '<span>الخطوط</span></button>'
      + '</div>';
    var tb = document.getElementById("anvTools"), lb = document.getElementById("anvLibs");
    if (tb && lb) { tb.innerHTML = h; lb.innerHTML = ""; }
    var cnt = document.getElementById("anvCnt");
    if (cnt) cnt.textContent = T.length + ' أداة · ' + L.length + ' مكتبة';
  }

  function open() { place(); render(document.getElementById("anvQ") ? document.getElementById("anvQ").value : ""); document.body.classList.add("anv-on"); }
  function close() { document.body.classList.remove("anv-on"); }

  document.body.appendChild(rail); document.body.appendChild(bd); document.body.appendChild(drw);
  /* الزر بيلزق على الحرف الشمال للمكتبة (اللي على يمين الشاشة) عشان ميغطيش شبكة الخامات */
  function place(){
    try{
      var lib=document.getElementById("lib");
      if(!lib){ rail.style.right="0px"; return; }
      var r=lib.getBoundingClientRect();
      if(!r.width||r.left<=0||r.left>innerWidth-40){ rail.style.right="0px"; return; }
      rail.style.right=Math.max(0,Math.round(innerWidth-r.left+2))+"px";
    }catch(e){ rail.style.right="0px"; }
  }
  window.addEventListener("resize",place); place(); setTimeout(place,800); setTimeout(place,2500);
  rail.onclick = function () { if (document.body.classList.contains("anv-on")) close(); else open(); };
  bd.onclick = close;
  drw.addEventListener("pointerdown", function (e) { e.stopPropagation(); }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  document.getElementById("anvX").onclick = close;
  document.getElementById("anvQ").oninput = function () { render(this.value); };

  drw.addEventListener("click", function (e) {
    var b = e.target.closest(".anv-it"); if (!b) return;
    var tid = b.getAttribute("data-tool"), lid = b.getAttribute("data-lib");
    close();
    if (tid) {
      try { if (window.STU && STU.open) STU.open(); } catch (err) {}
      setTimeout(function () { try { STU.openTool(tid); } catch (err) {} }, 260);
      return;
    }
    if (lid === "__studio") { try { STU.open(); } catch (err) {} return; }
    if (lid === "__fonts") {
      var ok = false; try { ok = window.openFonts && window.openFonts(); } catch (err) {}
      if (!ok) { try { window.openLibTab && window.openLibTab("text"); } catch (err) {} try { if (window.toast) toast("اختار كليب نص الأول عشان تفتح الخطوط"); } catch (err) {} }
      return;
    }
    if (lid) { try { window.openLibTab && window.openLibTab(lid); } catch (err) {} }
  });

  /* الأعداد بتتحسب أول ما الأداة تفتح، والأدوات بتحمّل بالكسل فبنحدّث عند أول فتح */
  setTimeout(function () { try { render(""); } catch (e) {} }, 2500);
  window.ALLNAV = { open: open, close: close, render: render };
})();
;
