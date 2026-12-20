/* recorder.js — تسجيل الشاشة والنافذة والكاميرا جوّه البرنامج (كود أصلي بتاعنا).
   الشاشة/النافذة: getDisplayMedia مع الصوت النظامي + المايك (لو اتفعّل)، والمؤشر الحقيقي
   بيتسجّل مع الصورة (cursor:"always") فمفيش مؤشر مرسوم بالكود بيتعارض مع الحقيقي.
   الكاميرا: getUserMedia.
   بعد الإيقاف: الملف يدخل مكتبة الوسائط كليب فيديو على التايم لاين بمدة التسجيل الفعلية.
   ملاحظة صريحة: مؤثرات المؤشر (هالة + نبضة كليك) مش في النسخة دي — الشاشة بتتسجّل بمؤشرها الحقيقي. */
(function(){
const REC={on:false,rec:null,chunks:[],stream:null,t0:0,timer:0,src:"screen",mic:true,lastDur:0};
window.REC=REC;

function ui(){
 let p=document.getElementById("recP");
 if(p)return p;
 p=document.createElement("div");p.id="recP";
 p.style.cssText="position:fixed;z-index:9998;inset-inline-start:16px;top:64px;width:300px;background:#161c26;border:1px solid #ffffff26;border-radius:14px;padding:14px;direction:rtl;font:600 13px CairoSB,sans-serif;color:#dfe9ff;box-shadow:0 12px 40px #000a;display:none";
 p.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">تسجيل</b><button id="recX" style="background:#26303f;border:0;color:#dfe9ff;border-radius:8px;padding:2px 10px;cursor:pointer;font:800 14px CairoSB">×</button></div>'
 +'<label style="display:block;margin-bottom:6px;color:#9fb3c8">المصدر</label>'
 +'<select id="recSrc" style="width:100%;background:#0f1520;color:#dfe9ff;border:1px solid #ffffff22;border-radius:9px;padding:7px;margin-bottom:10px"><option value="screen">الشاشة (كل اللي عليها)</option><option value="window">نافذة واحدة</option><option value="cam">الكاميرا</option></select>'
 +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><input id="recMic" type="checkbox" checked> صوت المايك</label>'
 +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input id="recSys" type="checkbox" checked> صوت النظام (شاشة/نافذة)</label>'
 +'<label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input id="recCd" type="checkbox" checked> عدّ تنازلي ٣ ثواني</label>'
 +'<div id="recSt" style="color:#9fb3c8;margin-bottom:8px">جاهز</div>'
 +'<button id="recGo" class="ds-btn pri" style="width:100%;padding:9px;border-radius:10px">● ابدأ التسجيل</button>';
 document.body.appendChild(p);
 p.querySelector("#recX").onclick=()=>{p.style.display="none"};
 p.querySelector("#recGo").onclick=()=>{REC.on?stop():start()};
 p.querySelector("#recSrc").onchange=e=>{REC.src=e.target.value};
 p.querySelector("#recMic").onchange=e=>{REC.mic=e.target.checked};
 return p;
}
function status(t){try{const s=document.querySelector("#recSt");if(s)s.textContent=t}catch(e){}}
function setGo(txt){try{const b=document.querySelector("#recGo");if(b)b.textContent=txt}catch(e){}}

async function mixAudio(stream){
 const wantMic=REC.mic, wantSys=(REC.src!=="cam")&&document.querySelector("#recSys")?.checked!==false;
 if(!wantMic&&!wantSys)return stream;
 let mic=null;
 if(wantMic){try{mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch(e){status("المايك مش متاح — بنسجّل من غير صوت")}}
 const sys=stream.getAudioTracks();
 if(!mic&&!sys.length)return stream;
 const ac=new (window.AudioContext||window.webkitAudioContext)();
 const dest=ac.createMediaStreamDestination();
 if(sys.length){const s=ac.createMediaStreamSource(new MediaStream(sys));s.connect(dest)}
 if(mic){const s=ac.createMediaStreamSource(mic);s.connect(dest)}
 const out=new MediaStream();
 stream.getVideoTracks().forEach(t=>out.addTrack(t));
 dest.stream.getAudioTracks().forEach(t=>out.addTrack(t));
 REC.ac=ac;REC.micStream=mic;
 return out;
}

async function start(){
 const p=ui();
 try{
  let stream;
  if(REC.src==="cam"){
   stream=await navigator.mediaDevices.getUserMedia({video:{width:1280,height:720},audio:true});
  }else{
   stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:30,cursor:"always",displaySurface:REC.src==="window"?"window":"monitor"},audio:true,selfBrowserSurface:"include",surfaceSwitching:"include"});
  }
  stream=await mixAudio(stream);
  REC.stream=stream;
  const cd=document.querySelector("#recCd")?.checked!==false;
  if(cd){for(let i=3;i>0;i--){status("بيبدأ بعد "+i+"…");await new Promise(r=>setTimeout(r,1000))}}
  const types=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
  const mime=types.find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t))||"";
  REC.chunks=[];
  REC.rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:6_000_000}:undefined);
  REC.rec.ondataavailable=e=>{if(e.data&&e.data.size)REC.chunks.push(e.data)};
  REC.rec.onstop=finish;
  REC.rec.start(1000);
  REC.t0=performance.now();REC.on=true;
  setGo("■ وقّف التسجيل");status("بيسجّل… 0.0ث");
  REC.timer=setInterval(()=>{const s=(performance.now()-REC.t0)/1000;status("بيسجّل… "+s.toFixed(1)+"ث")},200);
  stream.getVideoTracks()[0].onended=()=>{if(REC.on)stop()};
 }catch(e){
  REC.on=false;setGo("● ابدأ التسجيل");status("مش قادر أبدأ: "+(e&&e.name==="NotAllowedError"?"رفضت الإذن":String(e&&e.message||e)));
 }
}

function stop(){
 if(!REC.rec)return;
 try{REC.lastDur=Math.max(0.4,(performance.now()-REC.t0)/1000)}catch(e){}
 REC.on=false;clearInterval(REC.timer);
 try{REC.rec.stop()}catch(e){}
 setGo("● ابدأ التسجيل");status("بيجهّز الملف…");
}

async function finish(){
 try{
  const blob=new Blob(REC.chunks,{type:REC.chunks[0]&&REC.chunks[0].type||"video/webm"});
  REC.chunks=[];
  try{REC.stream&&REC.stream.getTracks().forEach(t=>t.stop())}catch(e){}
  try{REC.ac&&REC.ac.close()}catch(e){}
  try{REC.micStream&&REC.micStream.getTracks().forEach(t=>t.stop())}catch(e){}
  const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,"-");
  const name="تسجيل-"+stamp+".webm";
  const file=new File([blob],name,{type:blob.type||"video/webm"});
  const n0=(S.media||[]).length;
  await importFiles([file]);
  const m=(S.media||[]).slice(n0).find(x=>x.name===name)||(S.media||[]).find(x=>x.name===name);
  const dur=Math.max(0.4,REC.lastDur||5);
  if(m){
   m.dur=dur;m.recorded=true;
   try{if(m.el&&m.el.duration===Infinity){m.el.currentTime=1e6;await new Promise(r=>{m.el.ontimeupdate=()=>{m.el.ontimeupdate=null;r()};setTimeout(r,600)})}}catch(e){}
   const tr=(S.tracks||[]).find(t=>t.k==="media")||(S.tracks||[])[0];
   addClip({type:"media",track:tr&&tr.id,kind:"video",mediaName:name,dur,start:S.t||0,p:{}});
   const c=S.clips[S.clips.length-1];
   if(c&&!c.el&&m.el)c.el=m.el;
   if(typeof buildTL==="function")buildTL();if(typeof req==="function")req();
   status("اتسجّل "+dur.toFixed(1)+"ث ودخل التايم لاين");
   if(typeof toast==="function")toast("التسجيل دخل التايم لاين ("+dur.toFixed(1)+"ث)");
  }else status("اتسجّل بس مش عارف أضيفه للمكتبة");
 }catch(e){status("فشل تجهيز الملف: "+(e&&e.message||e))}
}

function open(){const p=ui();p.style.display="block"}

/* زرار في الشريط العلوي */
function mount(){
 const top=document.getElementById("top");if(!top)return;
 if(document.getElementById("bRec"))return;
 const b=document.createElement("button");b.id="bRec";b.className="ds-btn";b.textContent="⏺ تسجيل";b.title="تسجيل الشاشة أو النافذة أو الكاميرا (Ctrl+Shift+R)";
 b.style.cssText="background:linear-gradient(135deg,#ef4444,#f97316);color:#fff;font-weight:800;border:0;border-radius:10px;padding:6px 12px;cursor:pointer";
 b.onclick=open;top.insertBefore(b,top.firstChild);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else setTimeout(mount,300);
setTimeout(mount,1500);
addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="r"){e.preventDefault();open()}});
})();
