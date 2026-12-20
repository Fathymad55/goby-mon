/* expsess.js — جلسة تصدير متوقفة محفوظة على الجهاز (IndexedDB)
   الهدف: لما التصدير يتوقف، الفريمات المضغوطة اللي خلصت تتحفظ، فالتصدير يكمّل
   من نفس الفريم حتى بعد إعادة تحميل الصفحة أو قفل التطبيق.
   التخزين: مخزن meta (سجل واحد id="cur") + مخزن chunk (سجل لكل فريم مضغوط). */
window.EXPS=(function(){
 const DB="gobyExps",VER=1,M="meta",C="chunk",ID="cur";
 /* سقف الحفظ بيتحدد من ذاكرة الجهاز بدل رقم ثابت: ٥٪ من الرام، بحد أقصى ٤٢٠ ميجا
    وبحد أدنى ٦٤ ميجا. على جهاز ٤ جيجا السقف بيبقى ~٢٠٠ ميجا بدل ما يزاحم التصدير على الرام. */
 const DEVMEM=(navigator&&navigator.deviceMemory)||4;
 const CAP=Math.min(420,Math.max(64,Math.round(DEVMEM*1024*0.05)))*1024*1024;
 let dbp=null,fps=0,buf=[],bufBytes=0,pending=Promise.resolve(),tooBig=false,curBytes=0,off=false;

 function db(){
  if(dbp)return dbp;
  dbp=new Promise((res,rej)=>{
   /* لو فتح التخزين علّق (تاب تاني ماسك القاعدة أو القاعدة في حالة سيئة) ما نعلّقش التصدير كله:
      بعد ٣ ثواني بنفشل وبنكمّل من غير استكمال — التصدير أهم من الحفظ المؤقت. */
   let done=false;
   const tm=setTimeout(()=>{if(!done){done=true;try{dbp=null}catch(e){};rej(new Error("idb open timeout"))}},3000);
   const ok=v=>{if(done)return;done=true;clearTimeout(tm);res(v)};
   const bad=e=>{if(done)return;done=true;clearTimeout(tm);rej(e)};
   let r;try{r=indexedDB.open(DB,VER)}catch(e){bad(e);return}
   r.onupgradeneeded=()=>{const d=r.result;
    if(!d.objectStoreNames.contains(M))d.createObjectStore(M,{keyPath:"id"});
    if(!d.objectStoreNames.contains(C))d.createObjectStore(C,{keyPath:"k"})};
   r.onsuccess=()=>ok(r.result);r.onerror=()=>bad(r.error);r.onblocked=()=>bad(new Error("db blocked"));
  });
  return dbp;
 }
 function rq(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
 const pad=n=>String(Math.max(0,Math.round(n))).padStart(8,"0");
 const keyOf=idx=>ID+":"+pad(idx);
 function idxOf(ts){return fps>0?Math.round(ts*fps/1e6):0}
 function dc(cfg){ /* decoderConfig قابل للتخزين */
  const o={codec:cfg.codec,codedWidth:cfg.codedWidth,codedHeight:cfg.codedHeight};
  try{if(cfg.description){const b=cfg.description;const ab=b instanceof ArrayBuffer?b.slice(0):new Uint8Array(b).slice().buffer;o.description=ab}}catch(e){}
  try{if(cfg.colorSpace)o.colorSpace=cfg.colorSpace}catch(e){}
  return o;
 }

 async function clear(){
  buf=[];bufBytes=0;curBytes=0;tooBig=false;
  try{const d=await db();const t=d.transaction([M,C],"readwrite");t.objectStore(M).clear();t.objectStore(C).clear();
   await Promise.race([new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)}),
    new Promise(r=>setTimeout(r,2000))])}catch(e){}
 }
 async function begin(params,i){
  buf=[];bufBytes=0;curBytes=0;tooBig=false;off=false;fps=params&&params.fps||0;
  await clear();
  await setMeta({id:ID,params:params,i:i||0,started:Date.now(),done:false});
 }
 async function setMeta(m){const d=await db();const t=d.transaction(M,"readwrite");await rq(t.objectStore(M).put(m))}
 async function getMeta(){try{const d=await db();const t=d.transaction(M,"readonly");return (await rq(t.objectStore(M).get(ID)))||null}catch(e){return null}}
 async function rebegin(i){ /* نكمل على نفس المحفوظ: بنحدّث رقم الفريم بس */
  const m=await getMeta();if(!m)return false;m.i=i||0;m.done=false;await setMeta(m);return true}

 function add(chunk,meta){
  if(off||tooBig)return;
  let sz=0;try{sz=chunk.byteLength||0}catch(e){}
  curBytes+=sz;
  if(curBytes>CAP){tooBig=true;off=true;return}
  let data;try{data=new ArrayBuffer(sz);chunk.copyTo(data)}catch(e){return}
  const rec={k:keyOf(idxOf(chunk.timestamp)),t:chunk.type,ts:chunk.timestamp,d:chunk.duration,data:data,
   first:(meta&&meta.decoderConfig)?dc(meta.decoderConfig):null};
  buf.push(rec);bufBytes+=sz;
  if(buf.length>=48||bufBytes>=6*1024*1024)flushSoon();
 }
 function flushSoon(){pending=pending.then(doFlush).catch(()=>{})}
 async function doFlush(){
  if(!buf.length)return;
  const rows=buf;buf=[];bufBytes=0;
  try{const d=await db();const t=d.transaction(C,"readwrite");const s=t.objectStore(C);
   for(const r of rows)s.put(r);
   await new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}catch(e){}
 }
 async function flush(){await pending;await doFlush()}
 async function setI(i){await flush();const m=await getMeta();if(!m)return;m.i=i;await setMeta(m)}
 async function has(){const m=await getMeta();return !!(m&&m.params&&!m.done&&m.i>0)}
 async function load(){
  const m=await getMeta();if(!m||!m.params)return null;
  const d=await db();const t=d.transaction(C,"readonly");const st=t.objectStore(C);
  /* قراءة تدريجية بمؤشر بدل getAll + ترتيب: المفاتيح متسلسلة ومبطّنة، فالمؤشر بيرجّعها
     بالترتيب الصح، وبنوقف عند أول فجوة — مفيش مصفوفة كبيرة ولا ترتيب على كل السجلات. */
  const chunks=[];let bytes=0;let expect=0;
  await new Promise((res,rej)=>{
   const cur=st.openCursor();
   cur.onerror=()=>rej(cur.error);
   cur.onsuccess=()=>{
    const c=cur.result;
    if(!c){res();return}
    const r=c.value;
    const idx=parseInt(String(r.k).slice(ID.length+1),10)||0;
    if(idx===expect){ bytes+=r.data.byteLength; chunks.push({t:r.t,ts:r.ts,d:r.d,data:r.data,first:r.first}); expect++ }
    c.continue();
   };
  });
  return {params:m.params,i:m.i||0,total:m.params.total||0,chunks:chunks,bytes:bytes,started:m.started,cap:CAP};
 }
 function info(){return {tooBig:tooBig,bytes:curBytes,cap:CAP}}

 return {begin:begin,rebegin:rebegin,add:add,flush:flush,setI:setI,has:has,load:load,clear:clear,info:info};
})();
