/* ffimp.js — استيراد الصيغ اللي المتصفح مش بيفكها (HEVC/MKV/AVI/MOV/WMV/FLV/...) عن طريق ffmpeg.wasm (core مُجهّز @ffmpeg/core 0.12.10، GPL-2.0+،
   من نفس الدومين ومحمّل lazy أول مرة بس). بيحوّل لـ MP4 (H.264 + AAC) يشتغل على التايم لاين. */
(function(){
 let ff=null,loading=null;const B="vendor/ffmpeg/";
 /* الـcore (٣٢ ميجا) بقى من CDN بكاش سنة كاملة؛ الملف md5 مطابق للنسخة اللي كانت جوّه البناء */
 const FFC=["core/","https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/","https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/"];
 function sc(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("load "+src));document.head.appendChild(s)})}
 async function load(onmsg){
  if(ff)return ff;if(loading)return loading;
  loading=(async()=>{onmsg&&onmsg("تحميل محرك ffmpeg (أول مرة بس)…");
   if(!window.FFmpegWASM)await sc(B+"ffmpeg.js");
   let err=null;
   for(const base of FFC){
    const f=new FFmpegWASM.FFmpeg();
    try{await f.load({coreURL:base+"ffmpeg-core.js",wasmURL:base+"ffmpeg-core.wasm"});ff=f;return f}
    catch(e){err=e;try{console.warn("ffmpeg core fallback",base,e&&e.message)}catch(_){}}
   }
   throw err||new Error("ffmpeg_core_unavailable")})();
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
 /* تحويل بيحافظ على قناة الشفافية. ffmpeg.wasm مش قادر يفك ProRes 4444 كامل في مرة واحدة
    (memory access out of bounds)، فبنقطّع الملف لجزء-جزء، نحوّل كل جزء VP9 بألفا،
    وبعدين نلزق الأجزاء بـconcat مع -c copy. النتيجة WebM بقناة yuva420p المتصفح بيفكها. */
 async function transcodeAlpha(file,opt){
  opt=opt||{};
  const msg=m=>{try{toast(m)}catch(e){}};
  const f=await load(msg);
  const ext=(file.name.split(".").pop()||"mov").toLowerCase().replace(/[^a-z0-9]/g,"")||"mov";
  const inn="in_"+Date.now()+"."+ext;
  const CH=+(opt.chunk||0.75);
  const parts=[];
  const logs=[];
  const onLog=e=>{if(logs.length<200)logs.push(e.message)};
  f.on("log",onLog);
  const prog=({progress})=>{if(progress>0&&progress<=1)msg("تحويل بألفا "+file.name+" … "+Math.round(progress*100)+"%")};
  f.on("progress",prog);
  try{
   await f.writeFile(inn,new Uint8Array(await file.arrayBuffer()));
   logs.length=0;
   await f.exec(["-i",inn]).catch(()=>{});
   let dur=0;
   for(const line of logs){const m=/Duration: (\d+):(\d+):(\d+\.\d+)/.exec(line);if(m){dur=(+m[1])*3600+(+m[2])*60+(+m[3]);break}}
   if(!dur)throw new Error("مقدرتش أقرا مدة الملف");
   const mw=opt.maxW||1280;
   const vf="scale='min("+mw+",iw)':-2:flags=bicubic,format=yuva420p";
   const n=Math.max(1,Math.ceil(dur/CH));
   for(let i=0;i<n;i++){
    const t0=(i*CH).toFixed(3),name="p"+i+".webm";
    const rc=await f.exec(["-ss",t0,"-t",String(CH),"-i",inn,"-vf",vf,"-c:v","libvpx-vp9","-b:v","0","-crf",String(opt.crf||32),"-row-mt","1","-an","-y",name]);
    if(rc===0)parts.push(name);
    else{try{await f.deleteFile(name)}catch(e){}}
   }
   if(!parts.length)throw new Error("مفيش جزء اتحوّل");
   let out=parts[0];
   if(parts.length>1){
    await f.writeFile("list.txt",new TextEncoder().encode(parts.map(x=>"file '"+x+"'").join("\n")));
    const rcC=await f.exec(["-f","concat","-safe","0","-i","list.txt","-c","copy","-y","out.webm"]);
    if(rcC===0)out="out.webm";
   }
   const d=await f.readFile(out);
   return URL.createObjectURL(new Blob([d.buffer],{type:"video/webm"}));
  }finally{
   f.off("log",onLog);f.off("progress",prog);
   for(const n2 of [inn,"list.txt","out.webm",...parts])await f.deleteFile(n2).catch(()=>{})
  }
 }
 /* استخراج تسلسل PNG بألفا من ملف ProRes/MOV. ترميز VP9 ألفا جوه ffmpeg.wasm بيضرب
    (memory access out of bounds) حتى على ٣٦٠ بكسل، لكن فك ProRes وكتابة PNG شغالين،
    فده المسار اللي بيحافظ على الشفافية فعلًا. بيرجع {frames:[objectURL...],fps,dur,w,h}. */
 async function extractAlphaFrames(file,opt){
  opt=opt||{};
  const msg=m=>{try{toast(m)}catch(e){}};
  const f=await load(msg);
  const ext=(file.name.split(".").pop()||"mov").toLowerCase().replace(/[^a-z0-9]/g,"")||"mov";
  const inn="fa_"+Date.now()+"."+ext;
  const logs=[];
  const onLog=e=>{if(logs.length<400)logs.push(e.message)};
  f.on("log",onLog);
  try{
   await f.writeFile(inn,new Uint8Array(await file.arrayBuffer()));
   logs.length=0;
   await f.exec(["-i",inn]).catch(()=>{});
   let dur=0,fps=30,w=0,h=0;
   for(const line of logs){
    let m=/Duration: (\d+):(\d+):(\d+\.\d+)/.exec(line);if(m&&!dur)dur=(+m[1])*3600+(+m[2])*60+(+m[3]);
    m=/(\d+)x(\d+)[,\s]/.exec(line);if(m&&!w){w=+m[1];h=+m[2]}
    m=/([\d.]+) fps/.exec(line);if(m&&fps===30)fps=Math.max(1,Math.round(+m[1]));
   }
   if(!dur)throw new Error("مقدرتش أقرا مدة الملف");
   const maxW=opt.maxW||1280;
   const nMax=opt.maxFrames||Math.min(900,Math.ceil(dur*fps));
   const out=[];
   const CH=opt.chunk||1.0;                       /* ثانية-ثانية عشان الذاكرة */
   for(let t0=0;t0<dur&&out.length<nMax;t0+=CH){
    logs.length=0;
    const rc=await f.exec(["-ss",t0.toFixed(3),"-t",String(CH),"-i",inn,"-vsync","0",
      "-vf","scale='min("+maxW+",iw)':-2:flags=bicubic","-y","fr%04d.png"]);
    if(rc!==0)continue;
    let names=[];
    try{names=(await f.listDir("/")).filter(x=>/^fr\d{4}\.png$/.test(x.name)).map(x=>x.name).sort()}catch(e){}
    for(const nm of names){
     if(out.length>=nMax)break;
     try{const d=await f.readFile(nm);out.push(URL.createObjectURL(new Blob([d.buffer],{type:"image/png"})))}catch(e){}
     try{await f.deleteFile(nm)}catch(e){}
    }
   }
   if(!out.length)throw new Error("مفيش فريمات اتطلعت");
   return {frames:out,fps:Math.min(60,Math.max(1,fps)),dur:out.length/Math.min(60,Math.max(1,fps)),w:w,h:h};
  }finally{
   f.off("log",onLog);
   try{const L=await f.listDir("/");for(const e of L){if(/^fr\d{4}\.png$/.test(e.name))await f.deleteFile(e.name).catch(()=>{})}}catch(e){}
   await f.deleteFile(inn).catch(()=>{})
  }
 }
 window.FFIMP={load,transcode,transcodeAlpha,extractAlphaFrames,version:"ffmpeg.wasm core 0.12.10 / wrapper 0.12.15"};
})();
