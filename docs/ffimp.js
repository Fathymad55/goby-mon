/* ffimp.js — استيراد الصيغ اللي المتصفح مش بيفكها (HEVC/MKV/AVI/MOV/WMV/FLV/...) عن طريق ffmpeg.wasm (core مُجهّز @ffmpeg/core 0.12.10، GPL-2.0+،
   من نفس الدومين ومحمّل lazy أول مرة بس). بيحوّل لـ MP4 (H.264 + AAC) يشتغل على التايم لاين. */
(function(){
 let ff=null,loading=null;const B="vendor/ffmpeg/";
 function sc(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("load "+src));document.head.appendChild(s)})}
 async function load(onmsg){
  if(ff)return ff;if(loading)return loading;
  loading=(async()=>{onmsg&&onmsg("تحميل محرك ffmpeg (أول مرة بس)…");
   if(!window.FFmpegWASM)await sc(B+"ffmpeg.js");
   const f=new FFmpegWASM.FFmpeg();
   const abs=u=>new URL(u,document.baseURI).href;
   await f.load({coreURL:abs(B+"core/ffmpeg-core.js"),wasmURL:abs(B+"core/ffmpeg-core.wasm")});
   ff=f;return f})();
  try{return await loading}finally{loading=null}}
 async function transcode(file,opt){opt=opt||{};
  const msg=m=>{try{toast(m)}catch(e){}};
  const f=await load(msg);
  const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"")||"bin",inn="in_"+Date.now()+"."+ext,out="out_"+Date.now()+".mp4";
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل "+file.name+" … "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await file.arrayBuffer()));
   const mw=opt.maxW||1280,vf="scale='min("+mw+",iw)':-2:flags=bicubic,format=yuv420p";
   let rc=await f.exec(["-i",inn,"-vf",vf,"-c:v","libx264","-preset","ultrafast","-crf","23","-c:a","aac","-b:a","128k","-movflags","+faststart","-y",out]);
   if(rc!==0){await f.deleteFile(out).catch(()=>{});
    rc=await f.exec(["-i",inn,"-vf",vf,"-an","-c:v","libx264","-preset","ultrafast","-crf","23","-movflags","+faststart","-y",out])}
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return URL.createObjectURL(new Blob([d.buffer],{type:"video/mp4"}))
  }finally{f.off("progress",prog);for(const n of [inn,out])await f.deleteFile(n).catch(()=>{})}}
 /* تحويل بيحافظ على قناة الشفافية: ProRes 4444 أو أي mov بألفا → WebM VP9 yuva420p
    المتصفح بيفك شفافية VP9، فالكليب بيرجع طبقة زي ما اتصدّر. */
 async function transcodeAlpha(file,opt){
  opt=opt||{};
  const msg=m=>{try{toast(m)}catch(e){}};
  const f=await load(msg);
  const ext=(file.name.split(".").pop()||"mov").toLowerCase().replace(/[^a-z0-9]/g,"")||"mov",inn="in_"+Date.now()+"."+ext,out="out_"+Date.now()+".webm";
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل بألفا "+file.name+" … "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await file.arrayBuffer()));
   const mw=opt.maxW||1280;
   const vf="scale='min("+mw+",iw)':-2:flags=bicubic,format=yuva420p";
   const rc=await f.exec(["-i",inn,"-vf",vf,"-c:v","libvpx-vp9","-b:v","0","-crf",String(opt.crf||30),"-row-mt","1","-an","-y",out]);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out);
   return URL.createObjectURL(new Blob([d.buffer],{type:"video/webm"}));
  }finally{f.off("progress",prog);for(const n of [inn,out])await f.deleteFile(n).catch(()=>{})}
 }
 window.FFIMP={load,transcode,transcodeAlpha,version:"ffmpeg.wasm core 0.12.10 / wrapper 0.12.15"};
})();
