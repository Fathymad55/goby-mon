// @ts-check
// ===== تصدير حاويات إضافية: MOV و MKV =====
// بنصدّر MP4 (H.264/AAC) بالمسار السريع، وبعدين نحول الحاوية بس (stream copy)
// عن طريق ffmpeg.wasm المُجهّز عندنا — من غير إعادة ترميز، فالجودة زي ما هي
// والوقت ثواني. الكود الأصلي بتاعنا؛ ffmpeg.wasm أصل خارجي مذكور في الكريدتس.
(function(){
 if(window.REMUX)return;

 const MIME={mov:"video/quicktime",mkv:"video/x-matroska"};

 /* البرنامج المثبّت بيشحن ffmpeg.exe حقيقي: نحوّل بيه بدل محرك الـwasm (32 م.ب
    في الذاكرة وأبطأ). لو مش موجود، أو فشل، بنرجع لمحرك الصفحة زي الأول. */
 function ntc(){try{const t=window.montageNative&&window.montageNative.tc;return (t&&typeof t.run==="function")?t:null}catch(e){return null}}
 async function nativeRun(blob,args,ext,outExt,msg){
  const tc=ntc();
  if(!tc)return null;
  let info=null;try{info=await tc.info()}catch(e){}
  if(!info||!info.has)return null;
  msg&&msg("تحويل بـ ffmpeg المحلي…");
  const r=await tc.run({data:new Uint8Array(await blob.arrayBuffer()),args,ext,outExt});
  if(!r||!r.ok)throw new Error("ffmpeg "+(r&&r.err||"failed"));
  const bytes=r.data instanceof Uint8Array?r.data:new Uint8Array(r.data||[]);
  return bytes;
 }

 // نمسك الملف اللي التصدير السريع بيطلعه بدل ما ينزّله على طول
 const _dl=window.deliverBlob;
 window.deliverBlob=async function(b,e){
  if(window.__captureExport){const f=window.__captureExport;window.__captureExport=null;f({blob:b,ext:e});return}
  return _dl(b,e);
 };

 async function convert(blob,kind){
  const msg=m=>{try{expProg(m)}catch(e){}};
  try{
   const args=kind==="mov"
    ?["-i","{in}","-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mov","-y","{out}"]
    :["-i","{in}","-c:v","copy","-c:a","aac","-b:a","192k","-f","matroska","-y","{out}"];
   const b=await nativeRun(blob,args,"mp4",kind,msg);
   if(b&&b.length>1024)return {blob:new Blob([b],{type:MIME[kind]||"application/octet-stream"}),ext:kind,bytes:b.length,native:true};
  }catch(e){try{console.warn("native convert",e)}catch(_){}}
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const f=await FFIMP.load(msg);
  const ts=Date.now(),inn="rmx_in_"+ts+".mp4",out="rmx_out_"+ts+"."+kind;
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل الحاوية… "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await blob.arrayBuffer()));
   // MOV: الفيديو بيتنسخ زي ما هو، والصوت بيتعاد ترميزه AAC لأن ffmpeg بيفشل
   // في نسخ صوت MP4 (esds) جوه حاوية MOV. MKV بينسخ الاتنين زي ما هما.
   const args=kind==="mov"
    ?["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mov","-y",out]
    :["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-f","matroska","-y",out];
   const rc=await f.exec(args);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return {blob:new Blob([d.buffer],{type:MIME[kind]||"application/octet-stream"}),ext:kind,bytes:d.length};
  }finally{
   f.off("progress",prog);
   for(const n of [inn,out]){try{await f.deleteFile(n)}catch(e){}}
  }
 }

 async function aacFix(blob){
  const msg=m=>{try{expProg(m)}catch(e){}};
  try{
   const args=["-i","{in}","-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mp4","-y","{out}"];
   const b=await nativeRun(blob,args,"mp4","mp4",msg);
   if(b&&b.length>1024)return new Blob([b],{type:"video/mp4"});
  }catch(e){try{console.warn("native aacFix",e)}catch(_){}}
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const f=await FFIMP.load(msg);
  const ts=Date.now(),inn="aac_in_"+ts+".mp4",out="aac_out_"+ts+".mp4";
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل الصوت لـ AAC… "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await blob.arrayBuffer()));
   const rc=await f.exec(["-i",inn,"-c:v","copy","-c:a","aac","-b:a","192k","-movflags","+faststart","-f","mp4","-y",out]);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return new Blob([d.buffer],{type:"video/mp4"});
  }finally{
   f.off("progress",prog);
   for(const n of [inn,out]){try{await f.deleteFile(n)}catch(e){}}
  }
 }

 async function exportAs(kind,opts){
  opts=opts||{};
  if(typeof fastExport!=="function")throw new Error("التصدير السريع مش متاح");
  let cap;const got=new Promise(r=>cap=r);
  window.__captureExport=cap;
  let ok=false;
  try{ok=await fastExport(Object.assign({},opts,{container:"mp4"}))}
  finally{window.__captureExport=null}
  if(ok!==true)throw new Error("التصدير السريع (WebCodecs) مش مدعوم على الجهاز ده");
  const r=await got;
  if(!r||!r.blob)throw new Error("مفيش ملف اتولد من التصدير");
  return await convert(r.blob,kind);
 }

 window.REMUX={convert,exportAs,aacFix};
})();

/* ESM: حراسة اسماء داخل IIFE */
export {};
