/* ============================================================
   Goby mon — عقد التأثيرات (fxchain.js)
   سلسلة تأثيرات مرتبة لكل كليب: كل عقدة بتتطبق على ناتج اللي قبلها،
   في المعاينة وفي التصدير (نفس دالة الرسم). مفيش تأثير وهمي:
   كل عقدة بتعدّل بكسلات فعلية وبتتقاس.
   ============================================================ */
(function(){
const NODES={
 blur:{n:"بلور",def:6,min:0,max:60,step:.5,u:"px",note:"تنعيم/عزل عمق الميدان"},
 sharpen:{n:"حدة",def:.8,min:0,max:2.5,step:.05,u:"",note:"تفاصيل أوضح (unsharp)"},
 glow:{n:"توهج",def:.55,min:0,max:1,step:.02,u:"",note:"هالة ضوء حول الإضاءة العالية"},
 grain:{n:"حبيبات",def:.28,min:0,max:1,step:.02,u:"",note:"خام فيلم — بيشتغل مع الفيديو"},
 vignette:{n:"فينييت",def:.5,min:0,max:1,step:.02,u:"",note:"تغميق الأطراف"},
 pixel:{n:"بكسلة",def:14,min:2,max:90,step:1,u:"px",note:"تقطيع رقمي/موزاييك"},
 mirror:{n:"انعكاس",def:1,min:0,max:1,step:1,u:"",note:"قلب أفقي"},
 hue:{n:"تدوير اللون",def:40,min:-180,max:180,step:5,u:"°",note:"لفة كاملة على عجلة الألوان"}
};
let S1=null,T1=null,T2=null,NZ=null;
function mk(cv,w,h){if(!cv)cv=document.createElement("canvas");if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return cv}
function copy(dst,src,filter){const x=dst.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,dst.width,dst.height);x.filter=filter||"none";x.drawImage(src,0,0);x.filter="none"}
function noise(){if(NZ)return NZ;const n=mk(document.createElement("canvas"),128,128),x=n.getContext("2d"),d=x.createImageData(128,128);
 for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}
 x.putImageData(d,0,0);NZ=n;return n}
function sharpen(cv,amt){const w=cv.width,h=cv.height,x=cv.getContext("2d",{willReadFrequently:true});
 const src=x.getImageData(0,0,w,h),a=src.data,b=new Uint8ClampedArray(a.length),k=amt*0.6;
 for(let y=0;y<h;y++){for(let q=0;q<w;q++){const i=(y*w+q)*4;
  for(let ch=0;ch<3;ch++){const c0=a[i+ch];
   const l=q>0?a[i-4+ch]:c0,r=q<w-1?a[i+4+ch]:c0,u2=y>0?a[i-w*4+ch]:c0,d2=y<h-1?a[i+w*4+ch]:c0;
   b[i+ch]=Math.max(0,Math.min(255,c0+k*(c0*4-l-r-u2-d2)))}b[i+3]=a[i+3]}}
 x.putImageData(new ImageData(b,w,h),0,0)}
function applyChain(cv,chain){
 const w=cv.width,h=cv.height;if(!w||!h)return;
 for(const nd of chain){const amt=+nd.amt;if(!(amt>0))continue;const x=cv.getContext("2d");
  if(nd.k==="blur"){T1=mk(T1,w,h);copy(T1,cv,`blur(${(amt).toFixed(1)}px)`);copy(cv,T1)}
  else if(nd.k==="glow"){T1=mk(T1,w,h);copy(T1,cv,`blur(${Math.max(2,Math.round(Math.min(w,h)*.012*amt))}px)`);
   x.save();x.globalCompositeOperation="lighter";x.globalAlpha=Math.min(1,amt*.9);x.drawImage(T1,0,0);x.restore()}
  else if(nd.k==="grain"){const p=x.createPattern(noise(),"repeat");x.save();x.globalCompositeOperation="overlay";x.globalAlpha=Math.min(1,amt);x.fillStyle=p;x.fillRect(0,0,w,h);x.restore()}
  else if(nd.k==="vignette"){const g=x.createRadialGradient(w/2,h/2,Math.min(w,h)*.18,w/2,h/2,Math.max(w,h)*.72);
   g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,"+Math.min(1,amt).toFixed(3)+")");
   x.save();x.globalCompositeOperation="source-over";x.fillStyle=g;x.fillRect(0,0,w,h);x.restore()}
  else if(nd.k==="pixel"){const f=Math.max(2,amt),sw=Math.max(1,Math.round(w/f)),sh=Math.max(1,Math.round(h/f));
   T1=mk(T1,sw,sh);const a=T1.getContext("2d");a.clearRect(0,0,sw,sh);a.drawImage(cv,0,0,sw,sh);
   x.save();x.imageSmoothingEnabled=false;x.clearRect(0,0,w,h);x.drawImage(T1,0,0,w,h);x.restore()}
  else if(nd.k==="mirror"){T1=mk(T1,w,h);copy(T1,cv);x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);x.translate(w,0);x.scale(-1,1);x.drawImage(T1,0,0);x.restore()}
  else if(nd.k==="hue"){T1=mk(T1,w,h);copy(T1,cv,`hue-rotate(${amt}deg)`);copy(cv,T1)}
  else if(nd.k==="sharpen"){sharpen(cv,amt)}
 }
}
// ---- wrap the clip renderer so the chain applies per clip (preview + export) ----
function install(){
 if(window.__fxInstalled||typeof window.drawClipMB!=="function")return;
 window.__fxInstalled=true;
 const raw=window.drawClipMB;
 window.drawClipMB=function(ctx,c,t,w,h){
  c=(window.KFX&&KFX.apply(c,t))||c;
  if(!c||!c.fx||!c.fx.length)return raw.apply(this,arguments);
  const cw=ctx.canvas.width,ch=ctx.canvas.height;if(!cw||!ch)return raw.apply(this,arguments);
  S1=mk(S1,cw,ch);const fx=S1.getContext("2d");fx.setTransform(1,0,0,1,0,0);fx.clearRect(0,0,cw,ch);
  try{fx.setTransform(ctx.getTransform())}catch(e){fx.setTransform(1,0,0,1,0,0)}
  raw.call(this,fx,c,t,w,h);
  try{applyChain(S1,c.fx)}catch(e){}
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(S1,0,0);ctx.restore();
 };
}
// ---- inspector card ----
function card(c){
 const fx=c.fx||[];
 const rows=fx.map((nd,i)=>{const N=NODES[nd.k]||{n:nd.k,min:0,max:1,step:.01,u:""};
  return `<div class="fxrow" data-i="${i}" style="display:block;padding:5px 0 7px;border-bottom:1px solid var(--ln)">
   <div style="display:flex;align-items:center;gap:5px;margin-bottom:3px">
    <b style="font-size:11px;flex:1">${i+1}. ${N.n}</b>
    <b class="ds-slv" data-v="${i}" style="min-width:40px;text-align:center">${fmtV(nd.amt,N.u)}</b>
    <button class="ds-btn fxup" data-i="${i}" title="قدّم العقدة" ${i===0?"disabled":""}>↑</button>
    <button class="ds-btn fxdn" data-i="${i}" title="أخّر العقدة" ${i===fx.length-1?"disabled":""}>↓</button>
    <button class="ds-btn fxdel" data-i="${i}" title="شيل العقدة">×</button>
   </div>
   <input type="range" class="fxa" data-i="${i}" min="${N.min}" max="${N.max}" step="${N.step}" value="${nd.amt}" style="--fill:${Math.max(0,Math.min(100,((nd.amt-N.min)/((N.max-N.min)||1))*100)).toFixed(0)}%"></div>`}).join("");
 return DS.card({ic:"◈",title:"عقد التأثيرات",badge:"PRO",sub:"سلسلة مرتبة على الكليب: كل عقدة بتتطبق على ناتج اللي قبلها — في المعاينة وفي التصدير. الترتيب بيفرق فعلًا.",
  body:`${rows||'<p class="ds-note">مفيش عقد لسه. ضيف أول عقدة من تحت.</p>'}
   <div class="ds-acts"><select class="ds-in" id="fxAdd" style="flex:1">${Object.entries(NODES).map(([k,v])=>`<option value="${k}">${v.n} — ${v.note}</option>`).join("")}</select><button class="ds-btn" id="fxAddB">+ ضيف عقدة</button></div>
   ${fx.length?'<button class="ds-btn" id="fxClr" style="margin-top:6px">امسح كل العقد</button>':''}`});
}
function fmtV(v,u){return u==="px"?Math.round(v)+"px":u==="°"?Math.round(v)+"°":(+v).toFixed(2)}
function wire(el,c,api){
 const snap=api.snap,req=api.req,toast=api.toast,redraw=api.redraw;
 el.querySelectorAll(".fxa").forEach(inp=>{inp.oninput=()=>{const i=+inp.dataset.i;c.fx[i].amt=+inp.value;const b=el.querySelector('[data-v="'+i+'"]');if(b)b.textContent=fmtV(+inp.value,(NODES[c.fx[i].k]||{}).u);
  const N=NODES[c.fx[i].k]||{min:0,max:1};inp.style.setProperty("--fill",(Math.max(0,Math.min(100,(+inp.value-N.min)/((N.max-N.min)||1)*100))).toFixed(0)+"%");req()};inp.onchange=()=>{S_dirty(api)}});
 el.querySelectorAll(".fxup").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(i<=0)return;snap();const t=c.fx[i];c.fx[i]=c.fx[i-1];c.fx[i-1]=t;redraw()});
 el.querySelectorAll(".fxdn").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(i>=c.fx.length-1)return;snap();const t=c.fx[i];c.fx[i]=c.fx[i+1];c.fx[i+1]=t;redraw()});
 el.querySelectorAll(".fxdel").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;snap();c.fx.splice(i,1);if(!c.fx.length)delete c.fx;redraw();toast("العقدة اتشالت")});
 const ab=el.querySelector("#fxAddB");
 if(ab)ab.onclick=()=>{const k=el.querySelector("#fxAdd").value;snap();c.fx=c.fx||[];c.fx.push({k,amt:NODES[k].def});redraw();toast("اتضافت عقدة: "+NODES[k].n)};
 const cb=el.querySelector("#fxClr");
 if(cb)cb.onclick=()=>{snap();delete c.fx;redraw();toast("كل العقد اتشالت")};
}
function S_dirty(api){try{api.dirty()}catch(e){}}
window.FXCHAIN={NODES,card,wire,install,applyChain};
setTimeout(install,0);
if(document.readyState!=="loading")install();else document.addEventListener("DOMContentLoaded",install);
try{if(window.MODS)MODS.register("fxchain",{label:"عقد التأثيرات",wake:()=>{install()}})}catch(e){}
})();
