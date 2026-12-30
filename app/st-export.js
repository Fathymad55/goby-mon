/* ==========================================================
   st-export.js — مسار تصدير مشترك لكل أدوات الاستوديو
   من داخل أي أداة:
     1) تصدير مباشر MP4 كامل الإطار بمقاس التصدير نفسه (مفيش رندر صغير يتكبّر)
     2) تراكب بألفا حقيقية: ProRes 4444 MOV عبر ffmpeg.wasm،
        وبديل مضمون: تسلسل PNG مضغوط ZIP (lossless)
     3) نسخة كروما على أخضر موحّد (#00B140) بنفس المقاس
     4) حزمة كامتازيا (project.tscproj + طبقة المحتوى)
   أدوات التراكب (بتحترم الشفافية): موشن/طقس، شرائح أرقام، مقارنة رقمين،
   مجسمات 3D، شخصيات 3D، كارت. باقي الأدوات مشاهد كاملة الإطار.
   ========================================================== */
(function(){
 const FRAMES={auto:null,square:{w:1080,h:1080},reels:{w:1080,h:1920},wide:{w:1920,h:1080},reels4k:{w:2160,h:3840},wide4k:{w:3840,h:2160}};
 const LIST=[["auto","تلقائي"],["square","مربع 1080×1080"],["reels","ريلز 9:16"],["wide","عريض 16:9"],["reels4k","4K عمودي"],["wide4k","4K عريض"]];
 const GREEN="#00B140";
 const OVERLAY=new Set(["motion","datachips","datacmp","objects3d","char3d","card","toon2d","carousel3d"]);

 function sizeFor(tool,p,frame){
  if(frame&&FRAMES[frame])return {w:FRAMES[frame].w,h:FRAMES[frame].h};
  if(p&&p.frame&&FRAMES[p.frame])return {w:FRAMES[p.frame].w,h:FRAMES[p.frame].h};
  /* «تلقائي» لأداة مشهد كامل بيتبع مقاس المشروع نفسه، مش مقاس افتراضي ثابت —
     عشان لو المستخدم غيّر الكانفس لـ1080×1080 التصدير يخرج بنفس المقاس. */
  if(!frame||frame==="auto"){
   try{ if(!OVERLAY.has(tool&&tool.id)&&window.S&&+S.w>0&&+S.h>0) return {w:Math.round(+S.w),h:Math.round(+S.h)} }catch(e){}
  }
  try{return tool.size?tool.size(p):{w:1080,h:1080}}catch(e){return {w:1080,h:1080}}
 }
 /* نسخة من الإعدادات متظبطة على مقاس التصدير ووضع الرسم */
 function patched(p,tool,W,H,mode){
  let q;try{q=JSON.parse(JSON.stringify(p||{}))}catch(e){q=Object.assign({},p)}
  if("w" in q||"h" in q){q.w=W;q.h=H}
  if("aspect" in q)q.aspect=W>H*1.2?"16:9":H>W*1.2?"9:16":"1:1";
  /* إرشادات الأمان/الشبكة إرشادات شاشة بس — عمرها ما تدخل الملف المصدَّر */
  if("safe" in q)q.safe=0;
  if("fmt" in q)q.fmt=H>W*1.2?"story":W>H*1.2?"cover":"post";
  if(mode==="alpha"||mode==="qtrle"||mode==="chroma"){
   if("bgOn" in q)q.bgOn=0;
   if(tool.id==="motion"||tool.id==="carousel3d")q.alphaBg=1;
   if(tool.id==="objects3d"||tool.id==="char3d")q.transparentBg=1;
  }
  return q;
 }
 /* رندر فريم واحد بمقاس التصدير نفسه. mode=chroma بيركب على أخضر موحّد من الرندر الأصلي RGBA */
 function renderFrame(tool,q,dur,tt,W,H,mode,cache){
  cache=cache||{};
  let cv=cache.cv;if(!cv)cv=cache.cv=document.createElement("canvas");
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  tool.render(cv,q,tt,{dur});
  if(mode!=="chroma")return cv;
  let out=cache.out;if(!out)out=cache.out=document.createElement("canvas");
  if(out.width!==W||out.height!==H){out.width=W;out.height=H}
  const g=out.getContext("2d");g.clearRect(0,0,W,H);g.fillStyle=GREEN;g.fillRect(0,0,W,H);g.drawImage(cv,0,0);
  return out;
 }

 /* ---------- تطبيع الجهارة لكل الأدوات (EBU R128) ---------- */
 const NORM={on:true,lufs:-16,tp:-1.5};
 try{const _n=JSON.parse(localStorage.getItem("se_audio_norm")||"null");if(_n)Object.assign(NORM,_n)}catch(e){}
 function getNorm(){return Object.assign({},NORM)}
 function setNorm(o){Object.assign(NORM,o||{});try{localStorage.setItem("se_audio_norm",JSON.stringify(NORM))}catch(e){}return getNorm()}
 function kWeight(d,sr){
  const B1=[1.53512485958697,-2.69169618940638,1.19839281085285],A1=[-1.69065929318241,.73248077421585];
  const B2=[1,-2,1],A2=[-1.99004745483398,.99007225036621];
  const pass=(x,b,a)=>{const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;
   for(let i=0;i<x.length;i++){const v=b[0]*x[i]+b[1]*x1+b[2]*x2-a[0]*y1-a[1]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
   return y};
  return pass(pass(Float32Array.from(d),B1,A1),B2,A2);
 }
 function measureLufs(buf){
  const ch=buf.numberOfChannels,sr=buf.sampleRate;let sum=0,peak=0,act=0,tot=0;
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);const w=kWeight(d,sr);
   let ms=0;for(let i=0;i<w.length;i++)ms+=w[i]*w[i];sum+=ms/w.length;
   for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>peak)peak=a;if(a>0.003)act++}
   tot+=d.length}
  return {lufs:+( -0.691+10*Math.log10(sum||1e-12)).toFixed(2),peakDb:+(20*Math.log10(peak||1e-9)).toFixed(2),
   active:+(act/Math.max(1,tot)).toFixed(3)};
 }
 async function normaliseBuf(buf){
  const m=measureLufs(buf);
  if(!NORM.on)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false};
  /* مادة متقطعة (ضربات صوت بين سكوت): التطبيع بيحسب الجهارة على طول الملف، فبيرفع الضربات
     لحد +24 dB. بنسيبها على الميكس اللي الأداة ظبطته. */
  if(m.active<0.2)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false,reason:"sparse"};
  /* ميكس فاضي أو شبه فاضي: مفيش حاجة تتظبط، وممنوع نرفع أرضية ضوضاء بـ+100 dB */
  if(!isFinite(m.lufs)||m.lufs<-60)return {buf,lufs:m.lufs,peakDb:m.peakDb,gainDb:0,applied:false};
  let g=NORM.lufs-m.lufs;
  if(g>24)g=24;
  const peakAfter=m.peakDb+g;
  if(peakAfter>NORM.tp)g-=(peakAfter-NORM.tp);
  if(!isFinite(g))g=0;
  const lin=Math.pow(10,g/20);
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(buf.numberOfChannels,buf.length,buf.sampleRate);
  const out=oc.createBuffer(buf.numberOfChannels,buf.length,buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++){const s=buf.getChannelData(c),d=out.getChannelData(c);
   for(let i=0;i<s.length;i++){const v=s[i]*lin;d[i]=v>1?1:(v<-1?-1:v)}}
  /* ليميتر نظر للأمام: بيسمح للجهارة الكلية توصل الهدف وpeak يفضل تحت السقف */
  const limitPass=(b2,ceilDb)=>{
   const ceil=Math.pow(10,ceilDb/20),ch2=b2.numberOfChannels,n2=b2.length,sr2=b2.sampleRate;
   const env=new Float32Array(n2);
   const rel=Math.exp(-1/(0.10*sr2));
   let gg=1;
   for(let i=0;i<n2;i++){
    let pk=0;for(let c=0;c<ch2;c++){const v=Math.abs(b2.getChannelData(c)[i]);if(v>pk)pk=v}
    const need=pk>ceil?ceil/pk:1;
    gg=need<gg?need:gg*rel+(1-rel);
    env[i]=gg;
   }
   const L=Math.max(1,Math.round(0.006*sr2));
   for(let i=0;i<n2;i++){let mn=1;const e=Math.min(n2,i+L);for(let k=i;k<e;k++)if(env[k]<mn)mn=env[k];env[i]=mn}
   let reduced=0;
   for(let c=0;c<ch2;c++){const d=b2.getChannelData(c);for(let i=0;i<n2;i++){if(env[i]<1)reduced=1;d[i]*=env[i]}}
   return reduced;
  };
  let m2=measureLufs(out);
  /* ٠.٨ تحت السقف: الترميز النهائي (AAC/MP3) بيطلع فوق الـwav بحوالي ٠.٦ dB
     لما المادة فيها موسيقى، فالسقف بيتظبط عشان الملف المسلَّم يفضل تحت الهدف */
  const limCeil=NORM.tp-0.8;
  if(m2.peakDb>limCeil+0.05||m2.lufs<NORM.lufs-0.3){
   limitPass(out,limCeil);
   m2=measureLufs(out);
   const extra=NORM.lufs-m2.lufs;
   if(extra>0.2){
    const lin2=Math.pow(10,extra/20);
    for(let c=0;c<buf.numberOfChannels;c++){const d=out.getChannelData(c);for(let i=0;i<d.length;i++){const v=d[i]*lin2;d[i]=v>1?1:(v<-1?-1:v)}}
    limitPass(out,limCeil);
    m2=measureLufs(out);
   }
  }
  return {buf:out,lufs:m2.lufs,peakDb:m2.peakDb,gainDb:+g.toFixed(2),applied:true,limited:true};
 }

 /* MP4 فيديو + WAV → MP4 بصوت AAC. للبلايدرات اللي مفيهاش AudioEncoder. */
 async function muxAudio(blob,audioBuf){
  const F=await FFIMP.load(()=>{});
  const dir="mx"+Math.random().toString(36).slice(2,8),vi=dir+"/v.mp4",ai=dir+"/a.wav",o=dir+"/out.mp4";
  try{await F.createDir(dir)}catch(e){}
  try{
   await F.writeFile(vi,new Uint8Array(await blob.arrayBuffer()));
   await F.writeFile(ai,wavFromBuffer(audioBuf));
   const rc=await F.exec(["-y","-i",vi,"-i",ai,"-c:v","copy","-c:a","aac","-b:a","128k","-movflags","+faststart",o]);
   if(rc!==0)throw new Error("ffmpeg mux rc "+rc);
   const d=await F.readFile(o);
   if(!d||!d.length)throw new Error("mux empty");
   const b=new Blob([d.buffer],{type:"video/mp4"});
   try{b.__audio="aac"}catch(e){}
   return b;
  }finally{
   for(const p of [vi,ai,o]){try{await F.deleteFile(p)}catch(e){}}
   try{await F.deleteDir(dir)}catch(e){}
  }
 }
 async function encodeMp4(frameAt,W,H,fps,total,onProg,audioBuf){
  if(!(window.VideoEncoder&&window.VideoFrame&&typeof Mp4Muxer!=="undefined"))throw new Error("التصدير السريع مش مدعوم في المتصفح ده");
  const bitrate=Math.round(Math.min(80e6,Math.max(6e6,W*H*fps*.18)));
  const codec=await pickCodecKind("avc",W,H,fps,bitrate);
  if(!codec)throw new Error("المتصفح مش قادر يشفّر H.264 بمقاس "+W+"×"+H);
  let audio=null,SND_AUDIO_STATE=null;
  if(audioBuf){try{const n=await normaliseBuf(audioBuf);audio=n.buf}catch(e){audio=null}}
  /* هل المتصفح بيقدر يشفّر AAC؟ لو لأ، منعلنش تراك صوت فاضي خالص، وبنسلّم البافر
     للـffmpeg يركّبه (نفس محرك ffmpeg.wasm المستخدم في الألفا). */
  let aacOk=false;
  if(audio&&window.AudioEncoder){
   try{
    if(AudioEncoder.isConfigSupported){
     const sup=await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate,bitrate:128000});
     aacOk=!!(sup&&sup.supported);
    }else aacOk=true;
   }catch(e){aacOk=false}
  }
  if(audio&&!aacOk)SND_AUDIO_STATE="needsMux";
  const muxCfg={target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:"avc",width:W,height:H,frameRate:fps},fastStart:"in-memory"};
  if(aacOk&&audio)muxCfg.audio={codec:"aac",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate};
  const muxer=new Mp4Muxer.Muxer(muxCfg);
  let err=null,ae=null;
  if(muxCfg.audio){
   ae=new AudioEncoder({output:(ch,m)=>{try{muxer.addAudioChunk(ch,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
   try{ae.configure({codec:"mp4a.40.2",numberOfChannels:audio.numberOfChannels,sampleRate:audio.sampleRate,bitrate:128000})}
   catch(e){ae=null;audio=null;SND_AUDIO_STATE="unsupported"}
  }const ve=new VideoEncoder({output:(ch,m)=>{try{muxer.addVideoChunk(ch,m)}catch(e){err=err||e}},error:e=>{err=err||e}});
  ve.configure({codec,width:W,height:H,bitrate,framerate:fps});
  for(let i=0;i<total;i++){
   const cv=await frameAt(i/fps);
   const vf=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
   ve.encode(vf,{keyFrame:i%(fps*2)===0});vf.close();
   if(onProg)onProg((i+1)/total);
   while(ve.encodeQueueSize>8)await new Promise(r=>setTimeout(r,16));
   if(err)break;
  }
  if(err){try{ve.close()}catch(e){}throw err}
  try{await ve.flush()}catch(e){try{ve.close()}catch(e2){}throw e}
  try{ve.close()}catch(e){}
  if(ae&&audio){
   const chs=audio.numberOfChannels,sr=audio.sampleRate,n=audio.length,data=[];
   for(let c=0;c<chs;c++)data.push(audio.getChannelData(c));
   const CH=4800;
   for(let off=0;off<n;off+=CH){
    const len=Math.min(CH,n-off),inter=new Float32Array(len*chs);
    for(let i=0;i<len;i++)for(let c=0;c<chs;c++)inter[i*chs+c]=data[c][off+i];
    const ad=new AudioData({format:"f32",sampleRate:sr,numberOfFrames:len,numberOfChannels:chs,timestamp:Math.round(off/sr*1e6),data:inter});
    ae.encode(ad);ad.close();
   }
   try{await ae.flush()}catch(e){}
   try{ae.close()}catch(e){}
  }
  muxer.finalize();
  const blob=new Blob([muxer.target.buffer],{type:"video/mp4"});
  try{blob.__audio=SND_AUDIO_STATE||(audio?"aac":null)}catch(e){}
  if(audio&&SND_AUDIO_STATE==="needsMux")try{blob.__audioBuf=audio}catch(e){}
  return blob;
 }

 /* PNG lossless لكل فريم بمقاس التصدير (الأساس لألفا الحقيقية) */
 /* toBlob بيعمل بلوك على كنفس أدوات الـ3D (WebGL) — اتقاس: 15 فريم وقفوا أكتر من 40 ثانية
   من غير رجوع، بينما toDataURL خلّص نفس الـ15 فريم في 7.4 ثانية. فبنقرأ الـPNG من dataURL. */
function pngBytes(cv){
  const u=cv.toDataURL("image/png"),i=u.indexOf(",");
  if(i<0)throw new Error("png");
  const bin=atob(u.slice(i+1)),arr=new Uint8Array(bin.length);
  for(let k=0;k<bin.length;k++)arr[k]=bin.charCodeAt(k);
  return Promise.resolve(arr);
 }

 async function zipOf(files){
  if(typeof TSCZ!=="undefined")return TSCZ(files);
  throw new Error("وحدة الضغط (zip) مش متاحة");
 }

 /* AudioBuffer → WAV 16-bit، عشان ffmpeg.wasm يقدر يحط الصوت في MOV الألفا */
 function wavFromBuffer(buf){
  const ch=buf.numberOfChannels,sr=buf.sampleRate,n=buf.length;
  const bytes=new Uint8Array(44+n*ch*2),dv=new DataView(bytes.buffer);
  const w=(o,s)=>{for(let i=0;i<s.length;i++)bytes[o+i]=s.charCodeAt(i)};
  w(0,"RIFF");dv.setUint32(4,36+n*ch*2,true);w(8,"WAVE");w(12,"fmt ");dv.setUint32(16,16,true);
  dv.setUint16(20,1,true);dv.setUint16(22,ch,true);dv.setUint32(24,sr,true);dv.setUint32(28,sr*ch*2,true);
  dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);w(36,"data");dv.setUint32(40,n*ch*2,true);
  const data=[];for(let c=0;c<ch;c++)data.push(buf.getChannelData(c));
  let o=44;
  for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const v=Math.max(-1,Math.min(1,data[c][i]));dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2}
  return bytes;
 }
 /* تراكب ألفا: ProRes 4444 (أو qtrle) عبر ffmpeg.wasm، ولو فشل تسلسل PNG lossless */
 async function encodeAlpha(tool,q,W,H,fps,total,dur,onProg,audioBuf,skipFF,tmo,preferQtrle){
  const cache={};
  const framePng=async i=>{if(tool.primeOne)try{await tool.primeOne(q,i/fps)}catch(e){}return pngBytes(renderFrame(tool,q,dur,i/fps,W,H,"alpha",cache))};
  /* مسار ffmpeg كله محدد بمهلة واحدة: بعض أدوات الـ3D بتعلّق الترميز (ProRes) من غير أي خطأ،
     فبعد المهلة بنسيبها ونرجع تسلسل PNG بشفافية كاملة — الزرار بيرجع بحاجة شغالة بدل ما يعلّق. */
  const _ff=async()=>{
   const F=await FFIMP.load(()=>{});
   if(!F)return null;
   const dir="se"+Math.random().toString(36).slice(2,8),o=dir+".mov";
   try{await F.createDir(dir)}catch(e){}
   try{
    for(let i=0;i<total;i++){await F.writeFile(dir+"/f"+String(i).padStart(4,"0")+".png",await framePng(i));if(onProg)onProg((i+1)/total*.8)}
    let haveAudio=false;
    if(audioBuf){try{await F.writeFile(dir+"/a.wav",wavFromBuffer(audioBuf));haveAudio=true}catch(e){haveAudio=false}}
    const tryC=async args=>{try{await F.deleteFile(o)}catch(e){}
     const ins=["-y","-framerate",String(fps),"-i",dir+"/f%04d.png"];
     if(haveAudio)ins.push("-i",dir+"/a.wav");
     const tail=haveAudio?["-c:a","pcm_s16le","-vendor","apl0",o]:["-vendor","apl0","-an",o];
     const rc=await F.exec(ins.concat(args,tail));
     if(rc!==0)return null;
     try{const d=await F.readFile(o);return d&&d.length?d:null}catch(e){return null}};
    /* qtrle أسرع ~٢.٤ مرة من ProRes 4444 في ffmpeg.wasm (اتقاس: 353 مللي مقابل 843 مللي
       لـ١٥ فريم 720×720) والملف أكبر ~١.٥ مرة. لو المستخدم طلب «سريع» بنقدّمه. */
    const tryProres=()=>tryC(["-c:v","prores_ks","-profile:v","4444","-pix_fmt","yuva444p10le"]);
    const tryQtrle=()=>tryC(["-c:v","qtrle","-pix_fmt","argb"]);
    let bytes=null,codec="";
    if(preferQtrle){bytes=await tryQtrle();codec="qtrle";if(!bytes){bytes=await tryProres();codec="prores4444"}}
    else{bytes=await tryProres();codec="prores4444";if(!bytes){bytes=await tryQtrle();codec="qtrle"}}
    return bytes?{bytes,codec,haveAudio}:null;
   }finally{
    try{const L=await F.listDir(dir);for(const e of L){try{await F.deleteFile(dir+"/"+e.name)}catch(x){}}}catch(e){}
    try{await F.deleteDir(dir)}catch(e){}try{await F.deleteFile(o)}catch(e){}
   }
  };
  if(!skipFF){
   try{
    const r=await Promise.race([_ff().catch(()=>null),new Promise(res=>setTimeout(()=>res(null),tmo||22000))]);
    if(r&&r.bytes){if(onProg)onProg(1);return {blob:new Blob([r.bytes.buffer],{type:"video/quicktime"}),ext:"mov",codec:r.codec,audio:!!r.haveAudio}}
   }catch(e){}
  }
  const files=[];
  for(let i=0;i<total;i++){files.push({name:"f"+String(i).padStart(4,"0")+".png",data:await framePng(i)});if(onProg)onProg((i+1)/total)}
  files.push({name:"README.txt",data:new TextEncoder().encode("PNG sequence, full alpha - "+W+"x"+H+" @ "+fps+"fps, "+total+" frames. Import into Camtasia as an image sequence.")});
  return {blob:await zipOf(files),ext:"zip",codec:"pngseq"};
 }
 async function exportVideo(tool,p,frame,onProg){
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(120,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  const q=patched(p,tool,W,H,"full"),cache={};
  let ab=null;try{if(tool.audioTrack)ab=await tool.audioTrack(q)}catch(e){}
  if(!ab)try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)ab=await SND.exportBuffer(dur)}catch(e){}
  const frameFull=async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"full",cache)};
  let blob=await encodeMp4(frameFull,W,H,fps,total,onProg,ab);
  if(blob.__audio==="needsMux"){try{blob=await muxAudio(blob,blob.__audioBuf)}catch(e){try{blob.__audio="muxfail"}catch(_){}}}
  await deliverBlob(blob,"mp4");
  return {W,H,bytes:blob.size,frames:total,ext:"mp4",audio:!!ab,audioState:blob.__audio||null};
 }

 async function exportOverlay(tool,p,frame,mode,onProg){
  if(!OVERLAY.has(tool.id))throw new Error("الأداة دي مشهد كامل — استخدم تصدير MP4");
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(60,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  if(mode==="alpha"||mode==="qtrle"){
   const q=patched(p,tool,W,H,"alpha");
   let abA=null;try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)abA=await SND.exportBuffer(dur)}catch(e){}
   /* أدوات الـ3D: ترميز ffmpeg بيعمل بلوك على الـmain thread (اتأكد بالقياس)، فبنمشي
      على تسلسل PNG بشفافية كاملة على طول — بيرجع في ثواني ومضمون. */
   /* char3d: ffmpeg بيعلّق في الترميز حتى بعد إصلاح pngBytes (اتقاس: 26 ثانية لحد المهلة)
      فبيمشي على تسلسل PNG بشفافية كاملة على طول — بيرجع في 7.4 ثانية. objects3d بيرجع ProRes عادي. */
   const r=await encodeAlpha(tool,q,W,H,fps,total,dur,onProg,abA,false,null,mode==="qtrle");
   await deliverBlob(r.blob,r.ext);
   return {W,H,ext:r.ext,codec:r.codec,bytes:r.blob.size,audio:!!r.audio,audioState:r.audio?"pcm":null};
  }
  const q=patched(p,tool,W,H,"chroma"),cache={};
  let abC=null;try{if(window.SND&&SND.exportBuffer&&SND.ev&&SND.ev.length)abC=await SND.exportBuffer(dur)}catch(e){}
  const frameCh=async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"chroma",cache)};
  let blob=await encodeMp4(frameCh,W,H,fps,total,onProg,abC);
  if(blob.__audio==="needsMux"){try{blob=await muxAudio(blob,blob.__audioBuf)}catch(e){try{blob.__audio="muxfail"}catch(_){}}}
  await deliverBlob(blob,"mp4");
  return {W,H,ext:"mp4",codec:"h264-chroma",bytes:blob.size,audio:!!abC,audioState:blob.__audio||null};
 }

 async function exportCamtasia(tool,p,frame,onProg){
  const S0=sizeFor(tool,p,frame),W=S0.w-S0.w%2,H=S0.h-S0.h%2;
  const dur=Math.min(60,Math.max(.5,+(p&&p.dur)||5)),fps=30,total=Math.max(1,Math.round(dur*fps));
  const overlay=OVERLAY.has(tool.id);
  const name=(tool.id||"tool")+"-"+W+"x"+H;
  let blob,ext;
  if(overlay){
   const q=patched(p,tool,W,H,"alpha");
   const r=await encodeAlpha(tool,q,W,H,fps,total,dur,q2=>onProg&&onProg(q2*.9),null,false,60000+total*1500);
   if(r.ext!=="mov"){await deliverBlob(r.blob,"zip");return {W,H,ext:"zip",codec:"pngseq",bytes:r.blob.size,note:"png-sequence-fallback"}}
   blob=r.blob;ext="mov";
  }else{
   const q=patched(p,tool,W,H,"full"),cache={};
   blob=await encodeMp4(async tt=>{if(tool.primeOne)try{await tool.primeOne(q,tt)}catch(e){}return renderFrame(tool,q,dur,tt,W,H,"full",cache)},W,H,fps,total,q2=>onProg&&onProg(q2*.9));ext="mp4";
  }
  if(typeof tscProject!=="function")throw new Error("مولّد مشروع كامتازيا مش متاح");
  const proj=tscProject({W,H,fps,dur,name,ext,hasAudio:false});
  const files=[
   {name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))},
   {name:"media/"+name+"."+ext,data:new Uint8Array(await blob.arrayBuffer())},
   {name:"README.txt",data:new TextEncoder().encode("Goby mon — حزمة كامتازيا من أداة: "+(tool.name||tool.id)+"\nالمقاس: "+W+"x"+H+" @ "+fps+"fps\nافتح project.tscproj في Camtasia.\n"+(overlay?"الطبقة MOV بألفا حقيقية (ProRes 4444 أو qtrle).\n":""))}
  ];
  const z=await zipOf(files);
  await deliverBlob(z,"zip");
  return {W,H,ext:"zip",layer:ext,bytes:z.size};
 }

 try{window.STEXPORT={FRAMES,LIST,GREEN,OVERLAY,sizeFor,patched,renderFrame,exportVideo,exportOverlay,exportCamtasia,getNorm,setNorm,measureLufs,normaliseBuf,encodeMp4,version:2}}catch(e){}
})();
