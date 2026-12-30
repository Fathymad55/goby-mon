/* ==========================================================
   asr.js — «التفريغ والكابشن»: صوت → نص عربي أوفلاين → كابشنات على التايم لاين + SRT.
   مفيش نت ومفيش مفتاح: الموديلات جوّه التطبيق (vendor/asr).
   سريع: wav2vec2 عربي (86 ميجا) — أدق: whisper-small (338 ميجا، بيتحمّل عند الطلب)
   احتياطي: whisper-base (79 ميجا).
   ========================================================== */
(function(){
 if(window.ASRUI)return;
 const MODELS={
  fast:{dir:"ar-eg-w2v2",label:"مصري — wav2vec2 عامية (303 ميجا)",mb:303,kind:"ctc",ram:"~٩٠٠ ميجا"},
  accurate:{dir:"whisper-small",remote:"Xenova/whisper-small",label:"أدق — whisper-small (249 ميجا · محتاج ~٢ جيجا رام فاضية)",mb:249,kind:"whisper",ram:"~2000"}
 };
 /* موديلات جاهزة في الكود بس مش ظاهرة لحد ما تتجرّب على جهاز حقيقي:
    whisper-base جرّبته هنا ووقع (التاب كراش من الرام)، وwhisper-small محتاج رام أكتر.
    سايبهم هنا عشان لما يتجرّبوا على جهاز فتحي يبقى الربط سطر واحد. */
 const MODELS_HIDDEN={
  base:{dir:"whisper-base",label:"احتياطي — whisper-base",mb:79,kind:"whisper"}
 };
 let T=null, LOADED={}, ov=null, busy=false, lastSegs=null;
 /* تصليح الكلمات الملتصقة: الموديل ساعات بيطلع كلمتين ملزوقين («وعشرونالعامل»).
    بنقسّمهم بكام قاموس كلمات عربي شائع جوّه التطبيق (vendor/asr/ar-words.txt) —
    تقسيم بس، مفيش تغيير حروف، ولو مفيش تقسيم كل أجزاؤه كلمات معروفة بنسيب الكلمة زي ما هي. */
 let WORDS=null;
 const HAR=/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]/g;
 function normAr(w){return w.replace(HAR,"").replace(/[أإآٱ]/g,"ا").replace(/[ىي]/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي").replace(/[^\u0621-\u064A]/g,"")}
 async function loadWords(){
  if(WORDS)return WORDS;
  WORDS=new Map();
  try{
   const r=await fetch("vendor/asr/ar-words.txt"); if(!r.ok)return WORDS;
   const t=await r.text();
   for(const ln of t.split("\n")){const i=ln.lastIndexOf(" ");if(i<1)continue;const w=ln.slice(0,i).trim(),c=+ln.slice(i+1);if(w&&c>0)WORDS.set(w,c)}
  }catch(e){}
  return WORDS;
 }
 function splitWord(w,W){
  /* متحفظ جدًا: كلمة طويلة (١٠ حروف وأكتر) ونقسّمها لجزأين بس،
     وكل جزء ٣ حروف على الأقل وشائع — عشان منبوظش أسماء علم زي «الفاروس». */
  if(w.length<10)return null;
  let best=null;
  for(let i=3;i<=w.length-3;i++){
   const a=w.slice(0,i),b=w.slice(i);
   if(!W.has(a)||!W.has(b))continue;
   const ca=W.get(a),cb=W.get(b);
   if(ca<1000||cb<1000)continue;
   const sc=Math.log(ca)+Math.log(cb);
   if(!best||sc>best.sc)best={sc,parts:[a,b]};
  }
  return best?best.parts:null;
 }
 function fixWords(text,W){
  if(!W||!W.size)return text;
  return String(text||"").split(/\s+/).map(t=>{
   const n=normAr(t);
   if(!n||W.has(n))return t;
   const parts=splitWord(n,W);
   return parts?parts.join(" "):t;
  }).join(" ").trim();
 }

 const $=s=>document.querySelector(s);
 const status=m=>{const e=$("#asrSt");if(e)e.textContent=m};
 function setBar(f){
  const w=$("#asrBar"),b=$("#asrFill");
  if(!w||!b)return;
  if(f==null){w.style.display="none";b.style.width="0";return}
  w.style.display="block";
  b.style.width=Math.max(2,Math.min(100,Math.round((f||0)*100)))+"%";
 }

 async function lib(){
  if(T)return T;
  status("بيحمّل محرك التفريغ…");
  /* مكتبة transformers + wasm الـonnxruntime بيتحملوا من CDN (٩٠٠ كيلو + ٢١.٦ ميجا)، والموديل نفسه (٨٩.٧ ميجا) جوّه البرنامج عشان التفريغ يشتغل من غير نت */
  /* المسار لازم يتحسب من الصفحة مش من الباندل: الكود ده جوه _b/b5.js، فـ"./vendor/asr/"
     بيتحل على /_b/vendor/asr/ (404) والأوفلاين كان بيقع. new URL(document.baseURI) بيحل على /vendor/asr/. */
  const AB=window.ASR_BASE||(function(){try{return new URL("vendor/asr/",document.baseURI).href}catch(e){return "./vendor/asr/"}})();
  try{ T=await import(AB+"transformers.min.js") }catch(e){ T=await import((function(){try{return new URL("vendor/asr/transformers.min.js",document.baseURI).href}catch(_){return "./vendor/asr/transformers.min.js"}})()) }
  T.env.allowRemoteModels=false; T.env.allowLocalModels=true;
  T.env.localModelPath="vendor/asr/"; T.env.backends.onnx.wasm.wasmPaths=AB;
  T.env.backends.onnx.wasm.numThreads=1;
  return T;
 }
 function resample(buf,sr){
  if(Math.abs(buf.sampleRate-sr)<1)return buf.getChannelData(0);
  const n=Math.ceil(buf.duration*sr), off=new OfflineAudioContext(1,n,sr);
  const src=off.createBufferSource(); src.buffer=buf; src.connect(off.destination); src.start();
  return off.startRendering().then(b=>b.getChannelData(0));
 }
 function ctcDecode(logits,vocab){
  const id2t={}; for(const k in vocab) id2t[vocab[k]]=k;
  const V=logits.dims[2], F=logits.dims[1], d=logits.data;
  const pad=vocab["<pad>"], unk=vocab["<unk>"], delim=vocab["|"];
  const words=[]; let cur="", curStart=0, prev=-1, frames=0;
  const frameSec=0; /* بيتحسب بره */
  for(let t=0;t<F;t++){
   let best=0,bv=-1e9;
   for(let v=0;v<V;v++){const x=d[t*V+v]; if(x>bv){bv=x;best=v}}
   if(best!==prev){
    if(best===delim){ if(cur){words.push({t0:curStart,t1:t,text:cur}); cur=""} }
    else if(best!==pad&&best!==unk){ if(!cur)curStart=t; cur+=id2t[best]||"" }
   }
   prev=best; frames=F;
  }
  if(cur)words.push({t0:curStart,t1:frames,text:cur});
  return {words,frames};
 }
 function group(words,frameSec,maxChars,maxSec){
  const segs=[]; let cur=null;
  for(const w of words){
   const s=w.t0*frameSec, e=Math.max(s+0.25,w.t1*frameSec);
   if(!cur)cur={start:s,end:e,text:w.text};
   else if((cur.text.length+w.text.length+1)>maxChars || (e-cur.start)>maxSec){segs.push(cur);cur={start:s,end:e,text:w.text}}
   else {cur.text+=" "+w.text; cur.end=e}
  }
  if(cur)segs.push(cur);
  return segs.map(s=>({start:+s.start.toFixed(2),end:+s.end.toFixed(2),text:s.text}));
 }
 let WK=null;
 function wkInit(dir,onSt){
  return new Promise((res,rej)=>{
   try{
    if(!WK){
     WK=new Worker(new URL('asr-worker.js',document.baseURI).href,{type:'module'});
     WK.onerror=function(e){try{WK.terminate()}catch(_){} WK=null; rej(new Error('الخيط المنفصل وقع: '+((e&&e.message)||'')))};
    }
    let done=false;
    WK.onmessage=function(ev){
     const d=ev.data||{};
     if(d.type==='ready'){done=true;res()}
     else if(d.type==='stage'){onSt&&onSt("الخيط: "+d.msg,0)}
     else if(d.type==='error'){done=true;rej(new Error(d.err||'فشل تحميل الموديل في الخيط'))}
    };
    onSt&&onSt("بيحمّل الموديل في خيط منفصل…",0);
    WK.postMessage({type:'init',dir:dir,pageBase:document.baseURI});
    setTimeout(function(){if(!done)rej(new Error('الموديل اتأخر في الخيط'))},240000);
   }catch(e){rej(e)}
  });
 }
 function ctcViaWorker(audio,dir,onSt){
  return wkInit(dir,onSt).then(function(){
   return new Promise(function(res,rej){
    let fin=false;
    WK.onmessage=function(ev){
     const d=ev.data||{};
     if(d.type==='progress')onSt&&onSt("بيفرّغ… "+Math.round(d.frac*100)+"% — قطعة "+(d.c+1)+" من "+d.total,d.frac);
     else if(d.type==='done'){fin=true;res({text:d.text,segments:d.segments})}
     else if(d.type==='error'){fin=true;rej(new Error(d.err||'فشل الخيط'))}
    };
    WK.postMessage({type:'run',audio:audio,chunk:12});
    setTimeout(function(){if(!fin)rej(new Error('التفريغ اتأخر في الخيط'))},600000);
   });
  }).catch(function(e){try{WK&&WK.terminate()}catch(_){} WK=null; throw e});
 }
 async function transcribe(audio,modelKey,onSt){
  const L=await lib(), m=MODELS[modelKey]||MODELS_HIDDEN[modelKey];
  if(!LOADED[m.dir]){
   onSt&&onSt("بيحمّل موديل "+m.label+"… (أول مرة بس)");
   if(m.kind==="ctc"){
    const proc=await L.AutoProcessor.from_pretrained(m.dir);
    const net=await L.AutoModelForCTC.from_pretrained(m.dir,{dtype:"q8"});
    LOADED[m.dir]={proc,net};
   }else{
    /* الموديل الأدق (249 ميجا) مش جوّه التطبيق: ملفاته أكبر من حد جيت هَب (100 ميجا للملف)،
       فبينزل أول مرة من Hugging Face ويتكاش في المتصفح — بعدها بيشتغل أوفلاين. */
    let mid=m.dir;
    if(modelKey==="accurate"){
     const local=await fetch("vendor/asr/"+m.dir+"/config.json",{method:"HEAD"}).then(r=>r.ok).catch(()=>false);
     if(!local&&m.remote){
      L.env.allowRemoteModels=true; mid=m.remote;
      onSt&&onSt("بينزّل الموديل الأدق أول مرة ("+m.mb+" ميجا)… لازم نت المرة دي بس");
     }
    }
    const pipe=await L.pipeline("automatic-speech-recognition",mid,{dtype:"q8",
     progress_callback:(pr)=>{try{if(pr&&pr.status==="progress"&&pr.total)onSt&&onSt("بينزّل الموديل الأدق… "+Math.round(pr.loaded/pr.total*100)+"%")}catch(e){}}});
    LOADED[m.dir]={pipe};
    if(modelKey==="accurate")L.env.allowRemoteModels=false;
   }
  }
  const o=LOADED[m.dir];
  onSt&&onSt("بيفرّغ…",0);
  if(m.kind==="ctc"){
   /* الخيط المنفصل الأول: الموديل المصري تقيل، ولو اشتغل في الصفحة بيقتل التاب على المقاطع الطويلة */
   try{
    if(window.GM_ASR_WORKER!==true)throw new Error("worker off");
    const wr=await ctcViaWorker(audio,m.dir,onSt);
    if(wr&&wr.segments&&wr.segments.length){
     const W0=await loadWords();
     wr.segments.forEach(function(s){s.text=fixWords(s.text,W0)});
     return {text:wr.segments.map(function(s){return s.text}).join(" "),segments:wr.segments,via:"worker"};
    }
   }catch(e){ try{console.warn("asr worker:",String((e&&e.message)||e))}catch(_){} }
   const vocab=await (await fetch("vendor/asr/"+m.dir+"/vocab.json")).json();
   /* الصوت الطويل بيتقسّم لقطع 12 ثانية بتداخل نص ثانية: شريط التقدم بيتحرك فعليًا،
      والذاكرة متتفرقعش، والكلمة اللي على الحد مبتتقصّش (بناخد تداخل ونرمي المكرر). */
   const CH=6*16000, OV=16000/4, FR=320;   /* 320 عينة = 20 مللي = فريم واحد */
   const chunks=Math.max(1,Math.ceil(audio.length/CH));
   const allWords=[]; let frames=0;
   for(let c=0;c<chunks;c++){
    const keepFrom=Math.floor(c*CH/FR);
    const a0=Math.max(0,c*CH-(c?OV:0)), b0=Math.min(audio.length,(c+1)*CH);
    onSt&&onSt("بيفرّغ… "+Math.round(c/chunks*100)+"% — قطعة "+(c+1)+" من "+chunks,c/chunks);
    const inp=await o.proc(audio.subarray(a0,b0));
    const out=await o.net(inp);
    const dd=ctcDecode(out.logits,vocab);
    /* تحرير التنسورات بعد كل قطعة: من غيرها الذاكرة بتتراكم على القطع وتقفل التاب */
    try{for(const k in inp){const v=inp[k];if(v&&v.dispose)v.dispose()}}catch(e){}
    try{if(out.logits&&out.logits.dispose)out.logits.dispose()}catch(e){}
    const base=Math.floor(a0/FR);
    for(let wi=0;wi<dd.words.length;wi++){
     const w=dd.words[wi], t0=w.t0+base;
     if(t0<keepFrom)continue;
     allWords.push({t0:t0,t1:w.t1+base,text:w.text});
    }
    frames=Math.max(frames,Math.floor(b0/FR));
   }
   onSt&&onSt("بيجمّع الكابشن…",1);
   const words=allWords;
   const frameSec=(audio.length/16000)/Math.max(1,frames);
   const segs=group(words,frameSec,42,3.6);
   const W=await loadWords();
   segs.forEach(s=>{s.text=fixWords(s.text,W)});
   return {text:segs.map(s=>s.text).join(" "),segments:segs};
  }
  const r=await o.pipe(audio,{language:"ar",task:"transcribe",return_timestamps:true,chunk_length_s:30,stride_length_s:5});
  const W=await loadWords();
  const segs=(r.chunks||[]).map(c=>({start:c.timestamp[0]||0,end:(c.timestamp[1]||((c.timestamp[0]||0)+3)),text:fixWords((c.text||"").trim(),W)})).filter(s=>s.text);
  return {text:fixWords(r.text||segs.map(s=>s.text).join(" "),W),segments:segs.length?segs:[{start:0,end:Math.min(5,audio.length/16000),text:fixWords((r.text||"").trim(),W)}]};
 }
 function srt(segs){
  const ts=v=>{const h=Math.floor(v/3600),m=Math.floor(v%3600/60),s=Math.floor(v%60),ms=Math.round((v-Math.floor(v))*1000);
   return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+","+String(ms).padStart(3,"0")};
  return segs.map((s,i)=>(i+1)+"\n"+ts(s.start)+" --> "+ts(s.end)+"\n"+s.text+"\n").join("\n");
 }
 function addCaptions(segs,startAt){
  let n=0;
  for(const s of segs){
   try{
    addClip({type:"text",track:"text",text:s.text,dur:Math.max(0.6,s.end-s.start),start:(startAt||0)+s.start,
     p:{size:64,col:"#ffffff",x:.5,y:.86,bold:true,anim:"fadeUp",animD:.25,mv:"none",d3:0,shb:.3}},false);
    n++;
   }catch(e){}
  }
  try{if(typeof buildTL==="function")buildTL(); if(typeof buildGrid==="function")buildGrid(); if(window.req)req()}catch(e){}
  return n;
 }
 function css(){
  if($("#asrCss"))return;
  const st=document.createElement("style");st.id="asrCss";
  st.textContent=`
  #asrOv{position:fixed;inset:0;background:#0009;display:flex;align-items:center;justify-content:center;z-index:9999}
  #asrBox{width:min(560px,94vw);background:#141a24;color:#e8eefc;border:1px solid #2b3a52;border-radius:14px;padding:16px;font-family:Cairo,Tajawal,sans-serif}
  #asrBox h3{margin:0 0 10px;font-size:16px}
  #asrBox label{display:block;font-size:12px;color:#9fb0cc;margin:8px 0 4px}
  #asrBox select,#asrBox textarea,#asrBox input[type=file]{width:100%;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:8px;padding:8px;font-family:inherit}
  #asrBox textarea{min-height:120px;resize:vertical}
  #asrBtns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
  #asrBtns button{flex:1;min-width:120px;padding:9px;border-radius:9px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;font-family:inherit;font-weight:700;cursor:pointer}
  #asrBtns button.pri{background:linear-gradient(180deg,#43d685,#2aa866);color:#07230f;border-color:#2aa866}
  #asrSt{margin-top:8px;font-size:12px;color:#8fd8b0;min-height:16px}
  #asrBar{display:none;height:7px;background:#0d131c;border:1px solid #2b3a52;border-radius:5px;margin-top:6px;overflow:hidden}
  #asrFill{display:block;height:100%;width:0;background:linear-gradient(90deg,#43d685,#2aa866);transition:width .18s linear}
  #asrNote{margin-top:6px;font-size:11px;color:#8b93a7;line-height:1.6}`;
  document.head.appendChild(st);
 }
 function open(){
  css();
  if(ov){ov.style.display="flex";return}
  ov=document.createElement("div");ov.id="asrOv";
  ov.innerHTML=`<div id="asrBox"><h3>التفريغ والكابشن التلقائي (أوفلاين)</h3>
   <label>الموديل</label>
   <select id="asrModel">${Object.entries(MODELS).map(([k,m])=>`<option value="${k}"${k==="fast"?" selected":""}>${m.label} — ${m.mb} ميجا</option>`).join("")}</select>
   <label>الصوت: كليب محدد في التايم لاين، أو ملف</label>
   <input type="file" id="asrFile" accept="audio/*,video/*">
   <div id="asrBtns"><button class="pri" id="asrGo">فرّغ</button><button id="asrAdd" disabled>ضيف كابشن للتايم لاين</button><button id="asrSrt" disabled>نزّل SRT</button><button id="asrX">إغلاق</button></div>
   <label>النص (تقدر تعدّله قبل الإضافة)</label>
   <textarea id="asrTxt" placeholder="هيظهر هنا بعد التفريغ…"></textarea>
   <div id="asrSt"></div>
   <div id="asrBar"><i id="asrFill"></i></div>
   <div id="asrNote">الموديل «سريع» عربي بحت وسريع. «أدق» بيحمّل عند الطلب وبياخد رام أكتر. مفيش نت ومفيش مفتاح — كله من ملفات التطبيق.</div>
  </div>`;
  document.body.appendChild(ov);
  $("#asrX").onclick=()=>ov.style.display="none";
  ov.addEventListener("pointerdown",e=>{if(e.target===ov)ov.style.display="none"});
  $("#asrGo").onclick=go;
  $("#asrAdd").onclick=()=>{
   if(!lastSegs)return;
   const n=addCaptions(lastSegs,0);
   status("اتضاف "+n+" كابشن على التايم لاين");
  };
  $("#asrSrt").onclick=()=>{
   if(!lastSegs)return;
   const b=new Blob([srt(lastSegs)],{type:"text/plain;charset=utf-8"});
   const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="captions.srt";a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
 }
 async function pickAudio(){
  const f=$("#asrFile").files&&$("#asrFile").files[0];
  const ac=window.ac||(window.actx?()=>actx:null);
  const ctx=(typeof ac==="function")?ac():new AudioContext();
  if(f){ const ab=await f.arrayBuffer(); const buf=await ctx.decodeAudioData(ab); return resample(buf,16000) }
  /* من التايم لاين: كليب محدد عنده صوت */
  let c=null; try{c=(typeof sel==="function")?sel():null}catch(e){}
  if(!c||!c.buf){ try{c=(S.clips||[]).find(x=>x.type==="audio"&&x.buf)||null}catch(e){} }
  if(!c||!c.buf) throw new Error("اختار كليب صوت في التايم لاين، أو ارفع ملف");
  return resample(c.buf,16000);
 }
 async function go(){
  if(busy)return; busy=true;
  $("#asrGo").disabled=true;
  try{
   const audio=await pickAudio();
   const key=$("#asrModel").value;
   const t0=performance.now();
   setBar(0);
   const r=await transcribe(audio,key,(m,f)=>{status(m);setBar(f)});
   const ms=Math.round(performance.now()-t0);
   lastSegs=r.segments;
   $("#asrTxt").value=r.text||"";
   $("#asrAdd").disabled=!r.segments||!r.segments.length;
   $("#asrSrt").disabled=!r.segments||!r.segments.length;
   setBar(null);
   status("خلص في "+(ms/1000).toFixed(1)+" ث — "+r.segments.length+" مقطع، صوت "+(audio.length/16000).toFixed(1)+" ث");
  }catch(e){ setBar(null); const msg=String(e&&e.message||e); status("فشل: "+(/fetch|network|Failed/i.test(msg)?"الموديل مش موجود محليًا ومفيش نت لتحميله — جرّب «سريع»":msg)) }
  finally{ busy=false; $("#asrGo").disabled=false }
 }
 /* التفريغ التلقائي مخفي افتراضيًا لحد ما مشكلة الذاكرة على الملفات الطويلة تتصلح:
    الموديل المصري (303 ميجا) بيدي 4/4 كلمات على مقطع 6 ث، بس التاب بيموت على مقطع 28 ث.
    بيتفتح بـ: ?asr=1 أو localStorage["goby.asr.dev"]="1" أو window.GM_ASR_DEV=true. */
 function asrDev(){
  try{
   if(window.GM_ASR_DEV===true)return true;
   if(/[?&]asr=1(&|$)/.test(String(location.search||"")))return true;
   return localStorage.getItem("goby.asr.dev")==="1";
  }catch(e){return false}
 }
 window.__ASRDEV=asrDev;
 function mount(){
  if(!asrDev())return;
  const top=document.getElementById("top"); if(!top||document.getElementById("bASR"))return;
  const b=document.createElement("button"); b.id="bASR"; b.title="تفريغ الصوت لنص + كابشن أوفلاين (موديل محلي)"; b.textContent="🎙 تفريغ الصوت";
  const ref=document.getElementById("bTTS")||document.getElementById("bQ")||document.getElementById("bSet");
  if(ref&&ref.parentNode===top) top.insertBefore(b,ref); else top.appendChild(b);
  b.onclick=open;
 }
 window.ASRUI={open,transcribe,srt,addCaptions,models:MODELS};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount); else mount();
 setTimeout(mount,800);
})();
