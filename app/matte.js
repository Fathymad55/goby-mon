// ===== قناع مسار (Track Matte) =====
// بيستخدم كليب من مسار تاني كقناع شفافية (ألفا) أو قناع إضاءة (luma) للكليب ده.
// كود أصلي بتاعنا. بيشتغل في المعاينة والتصدير لأن الاتنين بيمرّوا من drawClipMB.
(function(){
 if(window.MATTE)return;

 function topClip(trackId,t){
  const list=(S.clips||[]).filter(c=>c.track===trackId&&c.type!=="audio"&&c.type!=="fx"&&t>=c.start&&t<c.start+c.dur);
  return list.length?list[list.length-1]:null;
 }
 function mk(cv,w,h){if(!cv){cv=document.createElement("canvas")}if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return cv}
 let C1=null,C2=null,C3=null,C4=null;

 function lumaToAlpha(cv,w,h){
  // سقف دقة القناع عشان يفضل خفيف على أجهزة 4GB
  const cap=640,k=Math.min(1,cap/Math.max(w,h));
  const tw=Math.max(2,Math.round(w*k)),th=Math.max(2,Math.round(h*k));
  const t=mk(C4,tw,th),x=t.getContext("2d",{willReadFrequently:true});
  x.clearRect(0,0,tw,th);x.drawImage(cv,0,0,tw,th);
  let d;try{d=x.getImageData(0,0,tw,th)}catch(e){return null}
  const p=d.data;
  for(let i=0;i<p.length;i+=4){
   const a=(p[i]*0.2126+p[i+1]*0.7152+p[i+2]*0.0722)*p[i+3]/255;
   p[i]=255;p[i+1]=255;p[i+2]=255;p[i+3]=a;
  }
  x.putImageData(d,0,0);
  return t;
 }

 function drawMatted(ctx,c,t,w,h,raw){
  const m=c.matte;
  const src=topClip(m.track,t);
  if(!src)return raw.call(this,ctx,c,t,w,h);
  const cw=ctx.canvas.width,chh=ctx.canvas.height;
  if(!cw||!chh)return raw.call(this,ctx,c,t,w,h);
  C1=mk(C1,cw,chh);const a=C1.getContext("2d");
  a.setTransform(1,0,0,1,0,0);a.clearRect(0,0,cw,chh);
  try{a.setTransform(ctx.getTransform())}catch(e){a.setTransform(1,0,0,1,0,0)}
  raw.call(this,a,c,t,w,h);

  C2=mk(C2,cw,chh);const b=C2.getContext("2d");
  b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,cw,chh);
  try{b.setTransform(ctx.getTransform())}catch(e){b.setTransform(1,0,0,1,0,0)}
  raw.call(this,b,src,t,w,h);

  let matteCv=C2;
  if(m.mode==="luma"){
   const l=lumaToAlpha(C2,cw,chh);
   if(l){matteCv=mk(C3,cw,chh);const g=matteCv.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,chh);g.drawImage(l,0,0,cw,chh)}
  }
  if(m.inv){
   const inv=mk(C3===matteCv?null:C3,cw,chh);const g=inv.getContext("2d");
   g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.clearRect(0,0,cw,chh);
   g.fillStyle="#fff";g.fillRect(0,0,cw,chh);
   g.globalCompositeOperation="destination-out";g.drawImage(matteCv,0,0);
   g.globalCompositeOperation="source-over";
   matteCv=inv;
  }
  // القوة: نلخبط ألفا القناع ناحية 1 بدل ما نخلط طبقتين (أخف وأدق)
  const amt=m.amt===undefined?1:Math.max(0,Math.min(1,m.amt));
  if(amt<1){
   const g=matteCv.getContext("2d");
   g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";
   g.globalAlpha=1-amt;g.fillStyle="#fff";g.fillRect(0,0,cw,chh);g.restore();
  }
  a.setTransform(1,0,0,1,0,0);
  a.globalCompositeOperation="destination-in";
  a.drawImage(matteCv,0,0);
  a.globalCompositeOperation="source-over";

  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(C1,0,0);
  ctx.restore();
 }

 function install(){
  if(window.__matteInstalled||typeof window.drawClipMB!=="function")return;
  window.__matteInstalled=true;
  const raw=window.drawClipMB;
  window.drawClipMB=function(ctx,c,t,w,h){
   if(!c||!c.matte||!c.matte.track)return raw.apply(this,arguments);
   try{return drawMatted.call(this,ctx,c,t,w,h,raw)}catch(e){return raw.apply(this,arguments)}
  };
 }

 // ---- واجهة المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c||c.type==="audio"||c.type==="fx")return;
  const el=document.getElementById("insp");if(!el)return;
  if(el.querySelector("#mtBox"))return;
  const tracks=(S.tracks||[]).filter(tr=>tr.id!==c.track&&tr.k!=="audio"&&tr.k!=="fx");
  const m=c.matte||{};
  let h='<h3 style="margin-top:14px">◧ قناع مسار (Track Matte)</h3>';
  if(!tracks.length)h+='<div class="ds-note">محتاج مسار تاني فيه كليب عشان تستخدمه كقناع.</div>';
  else{
   h+='<label>المسار المصدر (الكليب اللي فوق يبقى القناع)</label><select id="mtTrack"><option value="">بدون قناع</option>'+tracks.map(tr=>`<option value="${tr.id}" ${m.track===tr.id?"selected":""}>${tr.n||("مسار "+tr.id)}</option>`).join("")+'</select>';
   h+=`<label>نوع القناع</label><select id="mtMode"><option value="alpha" ${m.mode!=="luma"?"selected":""}>شفافية (ألفا)</option><option value="luma" ${m.mode==="luma"?"selected":""}>إضاءة (luma)</option></select>`;
   h+=`<label><input type="checkbox" id="mtInv" ${m.inv?"checked":""} style="width:auto"> اعكس القناع</label>`;
   h+=`<label>قوة القناع</label><input type="range" id="mtAmt" min="0" max="1" step=".05" value="${m.amt??1}">`;
   h+='<div class="ds-note">الكليب المصدر بيفضل ظاهر — خبّي مساره بعين المسار لو مش عايزه.</div>';
  }
  el.insertAdjacentHTML("beforeend",h);
  const tr=document.getElementById("mtTrack");
  if(tr)tr.onchange=()=>{snap();if(!tr.value){delete c.matte}else{c.matte=Object.assign({mode:"alpha",amt:1},c.matte||{},{track:+tr.value})}insp();req()};
  const md=document.getElementById("mtMode");
  if(md)md.onchange=()=>{if(!c.matte)return;snap();c.matte.mode=md.value;req()};
  const iv=document.getElementById("mtInv");
  if(iv)iv.onchange=()=>{if(!c.matte)return;snap();c.matte.inv=iv.checked;req()};
  const am=document.getElementById("mtAmt");
  if(am)am.oninput=()=>{if(!c.matte)return;c.matte.amt=+am.value;req()};
 });

 window.MATTE={install,topClip};
 setTimeout(install,0);
})();
