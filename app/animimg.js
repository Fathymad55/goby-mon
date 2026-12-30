/* Goby mon — animimg.js
   صورة متحركة (GIF / WebP متحرك / APNG) بتتفك لفريمات مرة واحدة، وكل أداة بتسأل عن الفريم
   اللي عند الوقت t. المعاينة والتصدير بيسألوا بنفس t، فالصورة بتتحرك في الاتنين بنفس الشكل.
   لو المتصفح مفيهوش ImageDecoder، بترجع null والأداة بترسم الصورة الثابتة زي الأول. */
(function(){
 if(window.ANIMIMG)return;
 const C=new Map();                 /* key → {frames:[{cv,dur}],w,h,total} */
 const busy=new Set();
 async function decode(data,type){
  if(!window.ImageDecoder)return null;
  let dec=null;
  try{
   dec=new ImageDecoder({data,type});
   try{await dec.tracks.ready}catch(e){}
   const tr=dec.tracks.selectedTrack;
   const n=Math.min(600,(tr&&tr.frameCount)||0);
   if(!n)return null;
   const frames=[];
   for(let i=0;i<n;i++){
    let r;try{r=await dec.decode({frameIndex:i,completeFramesOnly:true})}catch(e){break}
    const im=r.image;
    const cv=document.createElement("canvas");cv.width=im.displayWidth||im.codedWidth;cv.height=im.displayHeight||im.codedHeight;
    cv.getContext("2d").drawImage(im,0,0);
    frames.push({cv,dur:Math.max(20,(im.duration||100000)/1000)});
    if(im.close)im.close();
   }
   return frames.length?frames:null;
  }catch(e){return null}
  finally{try{if(dec)dec.close()}catch(e){}}
 }
 function rec(frames){return {frames,w:frames[0].cv.width,h:frames[0].cv.height,total:frames.reduce((a,f)=>a+f.dur,0)}}
 async function fromFile(file,key){
  const ty=(file&&file.type)||"";
  if(!/gif|webp|apng/i.test(ty))return null;
  const frames=await decode(await file.arrayBuffer(),ty);
  if(!frames)return null;
  const r=rec(frames);if(key)C.set(key,r);
  return r;
 }
 async function fromURL(url,key){
  const k=key||url;
  if(C.has(k))return C.get(k);
  if(busy.has(k))return null;
  busy.add(k);
  try{
   const r=await fetch(url);
   const ty=(r.headers.get("content-type")||"").split(";")[0];
   if(!/gif|webp|apng/i.test(ty)){busy.delete(k);return null}
   const frames=await decode(await r.arrayBuffer(),ty);
   if(!frames){busy.delete(k);return null}
   const out=rec(frames);C.set(k,out);busy.delete(k);
   return out;
  }catch(e){busy.delete(k);return null}
 }
 function at(r,t,loop){
  if(!r||!r.frames||!r.frames.length)return null;
  const tot=r.total||1;
  let ms=(+t||0)*1000;
  if(loop===false)ms=Math.max(0,Math.min(ms,tot-1));
  else ms=((ms%tot)+tot)%tot;
  for(const f of r.frames){if(ms<f.dur)return f.cv;ms-=f.dur}
  return r.frames[r.frames.length-1].cv;
 }
 /* الفريم عند الوقت t لمفتاح مخزّن (أو null لو مش صورة متحركة معروفة) */
 function pick(key,t,loop){const r=C.get(key);return r?at(r,t,loop):null}
 window.ANIMIMG={fromFile,fromURL,at,pick,has:k=>C.has(k),get:k=>C.get(k),count:()=>C.size,decode};
})();
