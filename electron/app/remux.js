// ===== تصدير حاويات إضافية: MOV و MKV =====
// بنصدّر MP4 (H.264/AAC) بالمسار السريع، وبعدين نحول الحاوية بس (stream copy)
// عن طريق ffmpeg.wasm المُجهّز عندنا — من غير إعادة ترميز، فالجودة زي ما هي
// والوقت ثواني. الكود الأصلي بتاعنا؛ ffmpeg.wasm أصل خارجي مذكور في الكريدتس.
(function(){
 if(window.REMUX)return;

 const MIME={mov:"video/quicktime",mkv:"video/x-matroska"};

 // نمسك الملف اللي التصدير السريع بيطلعه بدل ما ينزّله على طول
 const _dl=window.deliverBlob;
 window.deliverBlob=async function(b,e){
  if(window.__captureExport){const f=window.__captureExport;window.__captureExport=null;f({blob:b,ext:e});return}
  return _dl(b,e);
 };

 async function convert(blob,kind){
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const msg=m=>{try{expProg(m)}catch(e){}};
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
  if(!window.FFIMP)throw new Error("محرك ffmpeg مش محمّل");
  const msg=m=>{try{expProg(m)}catch(e){}};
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
