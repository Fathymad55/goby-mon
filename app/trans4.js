/* ==========================================================
   trans4.js — انتقالات إضافية (v0.98.6)
   RGB split، حرق فيلم، تسريب ضوء، مسح دائري، مسح luma، بلور حركة.
   كلها بتشتغل وقت الانتقال بس، وبترجع المسار العادي لو مفيش انتقال من النوع ده.
   كود أصلي بتاعنا.
   ========================================================== */
(function(){
 if(typeof drawClip!=="function"||typeof TRANS!=="object")return;
 if(window.__T4)return; window.__T4=1;
 const NAMES={rgbSplit:"انفصال ألوان (RGB)",filmBurn:"حرق فيلم",lightLeak:"تسريب ضوء",radialWipe:"مسح دائري",lumaWipe:"مسح ضوئي",motionBlur:"بلور حركة"};
 for(const k in NAMES)if(!TRANS[k])TRANS[k]={n:NAMES[k],f:function(){return{}}};
 const tmp=document.createElement("canvas"),tmp2=document.createElement("canvas");
 function sz(cv2,w,h){if(cv2.width!==w)cv2.width=w;if(cv2.height!==h)cv2.height=h}
 function prog(c,t){
  const lt=t-c.start,d=c.trD||0; if(!d)return null;
  if(c.trIn&&NAMES[c.trIn]&&lt<d)return {k:c.trIn,p:Math.max(0,Math.min(1,lt/d)),dir:1};
  const rem=c.dur-lt;
  if(c.trOut&&NAMES[c.trOut]&&rem<d)return {k:c.trOut,p:1-Math.max(0,Math.min(1,rem/d)),dir:-1};
  return null;
 }
 const _dc=drawClip;
 drawClip=function(ctx,c,t,w,h,dt){
  const st=prog(c,t);
  if(!st)return _dc.apply(this,arguments);
  const p=st.p, W=Math.round(w),H=Math.round(h);
  sz(tmp,W,H);sz(tmp2,W,H);
  const g=tmp.getContext("2d"); g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,W,H);
  _dc.call(this,g,c,t,w,h,dt);
  if(st.k==="rgbSplit"){
   const dx=w*.012*(1-p)+1;
   ctx.save();
   ctx.drawImage(tmp,0,0);
   const drawTint=(col,off)=>{
    const g2=tmp2.getContext("2d");g2.setTransform(1,0,0,1,0,0);g2.clearRect(0,0,W,H);
    g2.drawImage(tmp,0,0);g2.globalCompositeOperation="multiply";g2.fillStyle=col;g2.fillRect(0,0,W,H);g2.globalCompositeOperation="source-over";
    ctx.globalCompositeOperation="lighter";ctx.globalAlpha=.5*Math.max(0,1-p);ctx.drawImage(tmp2,off,0);
   };
   drawTint("#ff0000",-dx);drawTint("#0000ff",dx);
   ctx.restore();return;
  }
  if(st.k==="motionBlur"){
   const n=6,dist=w*.03*(1-p);
   ctx.save();ctx.globalAlpha=1/Math.sqrt(n);
   for(let i=0;i<n;i++)ctx.drawImage(tmp,(i/(n-1)-.5)*dist,0);
   ctx.restore();return;
  }
  if(st.k==="radialWipe"){
   ctx.save();
   ctx.beginPath();ctx.arc(w/2,h/2,Math.max(1,Math.hypot(w,h)*p*.62),0,Math.PI*2);ctx.clip();
   ctx.drawImage(tmp,0,0);ctx.restore();return;
  }
  if(st.k==="lumaWipe"){
   ctx.save();
   const g2=tmp2.getContext("2d");g2.globalCompositeOperation="source-over";g2.setTransform(1,0,0,1,0,0);g2.clearRect(0,0,W,H);
   const lg=g2.createLinearGradient(0,0,w,0);
   lg.addColorStop(0,"rgba(255,255,255,1)");lg.addColorStop(Math.max(.001,p),"rgba(255,255,255,1)");lg.addColorStop(Math.min(1,p+.001),"rgba(255,255,255,0)");lg.addColorStop(1,"rgba(255,255,255,0)");
   g2.drawImage(tmp,0,0);g2.globalCompositeOperation="destination-in";g2.fillStyle=lg;g2.fillRect(0,0,W,H);
   ctx.drawImage(tmp2,0,0);ctx.restore();return;
  }
  /* filmBurn / lightLeak: الكليب + طبقة تدرّج */
  ctx.drawImage(tmp,0,0);
  ctx.save();
  if(st.k==="filmBurn"){
   const a=Math.pow(1-p,1.5)*.95;
   const rg=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.hypot(w,h)*.62);
   rg.addColorStop(0,"rgba(255,180,80,"+(a*.9)+")");
   rg.addColorStop(.55,"rgba(255,90,20,"+(a*.6)+")");
   rg.addColorStop(1,"rgba(40,0,0,"+(a*.9)+")");
   ctx.globalCompositeOperation="screen";ctx.fillStyle=rg;ctx.fillRect(0,0,w,h);
  }else{
   const a=Math.pow(1-p,1.2)*.7, x=(1-p)*w*1.3-w*.15;
   const lg=ctx.createLinearGradient(x,0,x+w*.55,h);
   lg.addColorStop(0,"rgba(255,240,200,0)");
   lg.addColorStop(.5,"rgba(255,230,190,"+a+")");
   lg.addColorStop(1,"rgba(255,200,140,0)");
   ctx.globalCompositeOperation="screen";ctx.fillStyle=lg;ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
 };
 window.T4={names:NAMES};
})();
