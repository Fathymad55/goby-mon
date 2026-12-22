/* voicerec.js — تسجيل تعليق صوتي من مايك الجهاز وحطه على التايم لاين.
   المسار: getUserMedia (مايك) → MediaRecorder → فك ترميز → AudioBuffer → كليب صوت على مسار الصوت
   عند علامة التشغيل اللي بدأت عندها التسجيل. اختياري: المعاينة بتشتغل وانت بتسجّل (عشان تشوف الصورة)،
   تنقية الكلام بعد التسجيل (NR.voiceChain)، وتوطية الصوت الأصلي تحت التعليق (VOICE.duckUnder).
   مفيش مكتبة زيادة، والمايك بيتقفل أول ما التسجيل يخلص — مش بيفضل شغال في الخلفية. */
(function(){
 if(window.VOREC)return;
 const SK="goby.vorec";
 const DEF={clean:true,duck:true,level:0.3,play:true,dev:""};
 const load=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(SK)||"{}"))}catch(e){return Object.assign({},DEF)}};
 const save=p=>{try{localStorage.setItem(SK,JSON.stringify(p))}catch(e){}};
 const MIMES=["audio/webm;codecs=opus","audio/webm","audio/mp4","audio/ogg;codecs=opus"];
 const R={on:false,rec:null,stream:null,chunks:[],an:null,raf:0,t0:0,at:0,last:null,mime:""};

 function pickMime(){for(const m of MIMES){try{if(window.MediaRecorder&&MediaRecorder.isTypeSupported(m))return m}catch(e){}}return ""}
 function why(e){
  const n=e&&e.name||"";
  if(n==="NotAllowedError")return "المتصفح رفض إذن المايك — افتح إذن المايك للموقع وجرّب تاني";
  if(n==="NotFoundError")return "مفيش مايك متوصل بالجهاز";
  if(n==="NotReadableError")return "المايك مشغول في برنامج تاني";
  return String(e&&e.message||e);
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  let p=document.getElementById("voP");
  if(p)return p;
  const s=load();
  p=document.createElement("div");p.id="voP";
  p.style.cssText="position:fixed;z-index:9998;inset-inline-start:16px;top:64px;width:310px;background:#161c26;border:1px solid #ffffff26;border-radius:14px;padding:14px;direction:rtl;font:600 13px CairoSB,sans-serif;color:#dfe9ff;box-shadow:0 12px 40px #000a;display:none";
  p.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">تعليق صوتي</b><button id="voX" style="background:#26303f;border:0;color:#dfe9ff;border-radius:8px;padding:2px 10px;cursor:pointer;font:800 14px CairoSB">×</button></div>'
   +'<label style="display:block;margin-bottom:4px;color:#9fb3c8">المايك</label>'
   +'<select id="voDev" style="width:100%;background:#0f1520;color:#dfe9ff;border:1px solid #ffffff22;border-radius:9px;padding:7px;margin-bottom:10px"><option value="">المايك الافتراضي</option></select>'
   +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input id="voPlay" type="checkbox" '+(s.play?"checked":"")+'> شغّل المعاينة وانا بسجّل</label>'
   +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input id="voClean" type="checkbox" '+(s.clean?"checked":"")+'> نقّي الصوت بعد التسجيل (ضوضاء + بوابة + مستوى)</label>'
   +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input id="voDuck" type="checkbox" '+(s.duck?"checked":"")+'> وطّي الصوت الأصلي تحت التعليق</label>'
   +'<canvas id="voMeter" width="282" height="10" style="width:100%;height:10px;background:#0f1520;border:1px solid #ffffff1a;border-radius:5px;margin-bottom:8px"></canvas>'
   +'<div id="voSt" style="color:#9fb3c8;margin-bottom:8px">جاهز — دوس تسجيل واتكلم</div>'
   +'<button id="voGo" class="ds-btn pri" style="width:100%;padding:9px;border-radius:10px">● ابدأ التعليق</button>';
  document.body.appendChild(p);
  p.querySelector("#voX").onclick=()=>{if(R.on)stop();p.style.display="none"};
  p.querySelector("#voGo").onclick=()=>{R.on?stop():start()};
  const persist=()=>{const q=load();q.play=p.querySelector("#voPlay").checked;q.clean=p.querySelector("#voClean").checked;q.duck=p.querySelector("#voDuck").checked;q.dev=p.querySelector("#voDev").value;save(q)};
  p.querySelector("#voPlay").onchange=persist;p.querySelector("#voClean").onchange=persist;p.querySelector("#voDuck").onchange=persist;
  p.querySelector("#voDev").onchange=persist;
  return p;
 }
 function status(t){try{const s=document.getElementById("voSt");if(s)s.textContent=t}catch(e){}}
 function setGo(t){try{const b=document.getElementById("voGo");if(b)b.textContent=t}catch(e){}}

 /* أسماء المايكات بتبان بعد أول إذن، فبنحدّث القايمة كل مرة بعد التسجيل */
 async function devices(){
  try{
   const sel=document.getElementById("voDev");if(!sel)return;
   const all=await navigator.mediaDevices.enumerateDevices();
   const ins=all.filter(d=>d.kind==="audioinput"&&d.deviceId);
   if(ins.length<1)return;
   const cur=load().dev||"";
   sel.innerHTML='<option value="">المايك الافتراضي</option>'+ins.map((d,i)=>'<option value="'+d.deviceId+'"'+(d.deviceId===cur?" selected":"")+'>'+(d.label||("مايك "+(i+1)))+'</option>').join("");
  }catch(e){}
 }

 function meter(on){
  const cv=document.getElementById("voMeter");if(!cv)return;
  const g=cv.getContext("2d");
  const draw=()=>{
   const W=cv.width,H=cv.height;g.clearRect(0,0,W,H);
   let v=0;
   try{if(R.an){const d=new Float32Array(R.an.fftSize);R.an.getFloatTimeDomainData(d);let s=0;for(let i=0;i<d.length;i++)s+=d[i]*d[i];v=Math.sqrt(s/d.length)}}
   catch(e){}
   const w=Math.min(1,v*4);
   g.fillStyle=w>0.85?"#ff5d8f":w>0.6?"#ffd166":"#3fd9b4";g.fillRect(0,0,W*w,H);
   if(on)R.raf=requestAnimationFrame(draw);
  };
  if(on&&!R.raf)draw(); else if(!on){cancelAnimationFrame(R.raf);R.raf=0;g.clearRect(0,0,cv.width,cv.height)}
 }

 /* ---------- التسجيل ---------- */
 async function start(){
  if(R.on)return;
  if(!window.MediaRecorder)return status("المتصفح ده مش بيدعم تسجيل الصوت");
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return status("مفيش وصول للمايك في المتصفح ده");
  const p=ui();const s=load();
  try{
   const cons=s.dev?{deviceId:{exact:s.dev}}:true;
   const stream=await navigator.mediaDevices.getUserMedia({audio:cons});
   R.stream=stream;
   const a=ac();
   const src=a.createMediaStreamSource(stream);
   const an=a.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.4;
   src.connect(an);R.src=src;R.an=an;
   R.mime=pickMime();
   R.chunks=[];
   R.rec=new MediaRecorder(stream,R.mime?{mimeType:R.mime}:undefined);
   R.rec.ondataavailable=e=>{if(e.data&&e.data.size)R.chunks.push(e.data)};
   R.rec.onstop=finish;
   R.at=Math.max(0,S.t||0);
   R.rec.start(500);
   R.t0=performance.now();R.on=true;
   setGo("■ وقّف واحفظ");meter(true);
   status("بيسجّل… 0.0ث");
   R.timer=setInterval(()=>{const d=(performance.now()-R.t0)/1000;status("بيسجّل… "+d.toFixed(1)+"ث — اتكلم عادي")},200);
   stream.getAudioTracks()[0].onended=()=>{if(R.on)stop()};
   if(s.play){try{pause();seek(R.at);play()}catch(e){}}
   devices();
  }catch(e){
   R.on=false;setGo("● ابدأ التعليق");meter(false);status(why(e));
  }
 }

 function stop(){
  if(!R.rec||!R.on)return;
  R.on=false;clearInterval(R.timer);
  try{R.rec.stop()}catch(e){}
  setGo("● ابدأ التعليق");meter(false);
  try{if(S.playing)pause()}catch(e){}
  status("بيجهّز الصوت…");
 }

 async function finish(){
  const p=ui(),s=load();
  try{
   const blob=new Blob(R.chunks,{type:(R.chunks[0]&&R.chunks[0].type)||R.mime||"audio/webm"});
   R.chunks=[];
   try{R.stream&&R.stream.getTracks().forEach(t=>t.stop())}catch(e){}
   try{R.src&&R.src.disconnect()}catch(e){}
   R.stream=null;R.an=null;R.src=null;R.rec=null;
   const buf=await ac().decodeAudioData(await blob.arrayBuffer());
   if(!buf||!buf.duration)throw new Error("الملف المسجّل فاضي");
   const at=R.at||0;
   const clip=addClip({type:"audio",track:"audio",buf,name:"تعليق صوتي "+new Date().toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}),dur:buf.duration,start:at,p:{vol:1}});
   R.last={dur:buf.duration,at,id:clip&&clip.id,samples:buf.length,rate:buf.sampleRate};
   let msg="التعليق دخل التايم لاين ("+buf.duration.toFixed(1)+"ث)";
   if(s.clean&&window.NR&&NR.voiceChain){
    status("بينقّي الصوت…");
    try{
     const r=await NR.voiceChain(clip,{amount:60});
     if(r&&r.before&&r.after)msg+=" · الضوضاء "+r.before.noiseDb+" → "+r.after.noiseDb+" dB";
    }catch(e){}
   }
   if(s.duck&&window.VOICE&&VOICE.duckUnder){try{const n=VOICE.duckUnder(clip,s.level||0.3);if(n)msg+=" · وطّينا "+n+" مقطع تحته"}catch(e){}}
   try{buildTL();insp();req()}catch(e){}
   status("تم ✓ "+buf.duration.toFixed(1)+"ث على مسار الصوت");
   try{toast(msg)}catch(e){}
  }catch(e){status("فشل تجهيز التسجيل: "+why(e))}
 }

 function open(){const p=ui();p.style.display="block";devices()}

 window.VOREC={open,start,stop,state:()=>({on:R.on,mime:R.mime,at:R.at,last:R.last})};

 /* زرار في الشريط العلوي */
 function mount(){
  const top=document.getElementById("top");if(!top)return;
  if(document.getElementById("bVoiceRec"))return;
  const b=document.createElement("button");b.id="bVoiceRec";b.className="ib";
  b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg><span>تعليق</span>';
  b.title="تعليق صوتي — سجّل من المايك";b.dataset.tip=b.title;
  b.onclick=open;top.insertBefore(b,top.firstChild);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else setTimeout(mount,300);
 setTimeout(mount,1500);
 addEventListener("keydown",e=>{if(e.key==="Escape"&&R.on)stop()});
})();
