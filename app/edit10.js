/* edit10.js — تصدير تسلسل صور PNG/JPEG في ملف ZIP واحد + تقدير حجم تقريبي.
   ZIP بيتكتب بالكود (طريقة store بدون ضغط) عشان مفيش مكتبات خارجية. كود أصلي بتاعنا. */
(function(){
 const SEQ={};
 const CRC=(function(){const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
 function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
 function enc(str){return new TextEncoder().encode(str)}
 SEQ.zip=function(files){
  const parts=[],central=[];let off=0;
  for(const f of files){
   const name=enc(f.name),data=f.data,crc=crc32(data),len=data.length;
   const lh=new Uint8Array(30+name.length),dv=new DataView(lh.buffer);
   dv.setUint32(0,0x04034b50,true);dv.setUint16(4,20,true);dv.setUint16(6,0,true);dv.setUint16(8,0,true);
   dv.setUint16(10,0,true);dv.setUint16(12,0,true);dv.setUint32(14,crc,true);dv.setUint32(18,len,true);dv.setUint32(22,len,true);
   dv.setUint16(26,name.length,true);dv.setUint16(28,0,true);
   lh.set(name,30);
   parts.push(lh,data);
   const ch=new Uint8Array(46+name.length),cv2=new DataView(ch.buffer);
   cv2.setUint32(0,0x02014b50,true);cv2.setUint16(4,20,true);cv2.setUint16(6,20,true);cv2.setUint16(8,0,true);cv2.setUint16(10,0,true);
   cv2.setUint16(12,0,true);cv2.setUint16(14,0,true);cv2.setUint32(16,crc,true);cv2.setUint32(20,len,true);cv2.setUint32(24,len,true);
   cv2.setUint16(28,name.length,true);cv2.setUint16(30,0,true);cv2.setUint16(32,0,true);cv2.setUint16(34,0,true);cv2.setUint16(36,0,true);
   cv2.setUint32(38,0,true);cv2.setUint32(42,off,true);
   ch.set(name,46);
   central.push(ch);
   off+=lh.length+len;
  }
  const cdSize=central.reduce((a,b)=>a+b.length,0);
  const end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);
  ev.setUint32(12,cdSize,true);ev.setUint32(16,off,true);
  const all=parts.concat(central,[end]);
  const total=all.reduce((a,b)=>a+b.length,0),out=new Uint8Array(total);let p=0;
  for(const a of all){out.set(a,p);p+=a.length}
  return out;
 };
 function blobOf(canvas,fmt,q){return new Promise(res=>canvas.toBlob(b=>res(b),fmt,q))}
 SEQ.capture=async function(t0,t1,step,fmt,q,onProg){
  const files=[],total=Math.max(1,Math.floor((t1-t0)/step)+1);let i=0;
  const oldT=S.t,oldPlay=S.playing;
  try{S.playing=false}catch(e){}
  /* الفريم كان بيتسحب من كانفس المعاينة (S.w*S.q)، فصور الـZIP كانت بتطلع بنص دقة
     المشروع. بنرسم كل فريم على كانفس بمقاس المشروع الكامل — نفس طريقة إطار PNG. */
  if(!SEQ._fc)SEQ._fc=document.createElement("canvas");
  const fc=SEQ._fc;
  for(let t=t0;t<=t1+1e-6;t+=step){
   try{S.t=Math.min(t,S.dur);if(typeof renderNow==="function")renderNow();else if(typeof req==="function")req()}catch(e){}
   await new Promise(r=>setTimeout(r,0));
   try{const W=Math.max(2,Math.round(S.w||1)),H=Math.max(2,Math.round(S.h||1));
     if(fc.width!==W||fc.height!==H){fc.width=W;fc.height=H}
     (window.draw||draw)(fc.getContext("2d"),S.t,S.w,S.h,1);
   }catch(e){}
   const b=await blobOf(fc,fmt,q);
   if(b){const buf=new Uint8Array(await b.arrayBuffer());files.push({name:"frame_"+String(i+1).padStart(4,"0")+(fmt==="image/jpeg"?".jpg":".png"),data:buf})}
   i++; if(onProg)onProg(i,total);
  }
  try{S.t=oldT;if(typeof renderNow==="function")renderNow()}catch(e){}
  return files;
 };
 SEQ.download=function(files,name){
  const z=SEQ.zip(files),u=URL.createObjectURL(new Blob([z],{type:"application/zip"})),a=document.createElement("a");
  a.href=u;a.download=name||"goby-frames.zip";a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);
  return z.length;
 };
 /* زر جوه نافذة التصدير */
 function inject(el){
  if(el.querySelector("#seqGo"))return;
  const card=el.querySelector(".ds-card"); if(!card)return;
  const box=document.createElement("div");box.style.cssText="margin:8px 0;padding:8px;border:1px solid #ffffff1f;border-radius:10px;background:#0b1020";
  box.innerHTML='<div style="font-size:12px;margin-bottom:6px">تسلسل صور (ZIP)</div>';
  const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const fmt=document.createElement("select");fmt.id="seqFmt";fmt.className="ds-in";fmt.style.cssText="flex:0 0 96px";
  fmt.innerHTML='<option value="image/png">PNG</option><option value="image/jpeg">JPEG</option>';
  const stepSel=document.createElement("select");stepSel.id="seqStep";stepSel.className="ds-in";stepSel.style.cssText="flex:0 0 110px";
  /* القيمة هنا عدد فريمات: «ثانية» لازم تبقى فريم/ثانية كاملة (30 على 30fps).
     كانت 1 زي «كل فريم» بالظبط، فـ«ثانية» كانت بتصدّر كل فريم (مشروع ثانيتين = 61 صورة). */
  stepSel.innerHTML='<option value="1">كل فريم</option><option value="2">كل فريمين</option><option value="5">كل 5 فريمات</option><option value="0.5">نص ثانية</option><option value="1" data-sec="1">ثانية</option>';
  stepSel.selectedIndex=0;
  const go=document.createElement("button");go.type="button";go.id="seqGo";go.className="ds-btn gh";go.textContent="صدّر التسلسل";
  const st=document.createElement("div");st.id="seqSt";st.style.cssText="color:#8fa0c8;font-size:11px;margin-top:6px;min-height:14px";
  row.appendChild(fmt);row.appendChild(stepSel);row.appendChild(go);
  box.appendChild(row);box.appendChild(st);
  const goRow=el.querySelector("#exGo");
  if(goRow&&goRow.parentNode)goRow.parentNode.parentNode.insertBefore(box,goRow.parentNode);
  else card.appendChild(box);
  go.onclick=async()=>{
   const rg=el.querySelector("#exRange"),t0el=el.querySelector("#exT0"),t1el=el.querySelector("#exT1");
   const t0=rg&&rg.checked?Math.max(0,+t0el.value||0):0, t1=rg&&rg.checked?Math.min(S.dur,+t1el.value||S.dur):S.dur;
   const fps=(typeof FPS==="function"?FPS():30);
   /* «ثانية» بتتقرأ كعدد فريمات، فقيمتها فريم/ثانية المشروع مش 1 */
   try{const so=stepSel.querySelector('option[data-sec]');if(so)so.value=String(fps)}catch(e){}
   const per=+stepSel.value||1;
   const step=per>=1?per/fps:per;
   const fmtv=fmt.value,q=fmtv==="image/jpeg"?0.92:undefined;
   const n=Math.floor((t1-t0)/step)+1;
   if(n>1500&&!confirm("هيتصدّر "+n+" صورة — ده ممكن ياخد وقت. تكمّل؟"))return;
   go.disabled=true;st.textContent="بيجهّز 0/"+n+"…";
   try{
    const files=await SEQ.capture(t0,t1,step,fmtv,q,(i,tot)=>{st.textContent="فريم "+i+"/"+tot+"…"});
    const bytes=SEQ.download(files,"goby-frames.zip");
    st.textContent="تم: "+files.length+" صورة في ZIP ("+(bytes/1048576).toFixed(1)+" ميجا)";
   }catch(e){st.textContent="فشل: "+e.message}
   go.disabled=false;
  };
 }
 function wrap(){
  if(typeof expDialog!=="function"||expDialog.__s10)return;
  const _e=expDialog;const w=function(){const r=_e.apply(this,arguments);
   try{const el=document.getElementById("expDlg");if(el&&!el.classList.contains("hide"))inject(el)}catch(e){}
   return r};
  w.__s10=1;expDialog=w;window.expDialog=w;
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(wrap,420));else setTimeout(wrap,420);
 setTimeout(wrap,1800);
 window.SEQ=SEQ;
})();
