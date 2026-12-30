/* ==== expsess.js ==== */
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
;
/* ==== sfx.js ==== */
/* sfx.js — مكتبة مؤثرات حقيقية (تسجيلات CC0) مع ترخيص ومصدر ومؤلف لكل ملف. مفيش صوت مُصنّع. */
(function(){
 window.SFX = [
 {
  "id": "chain-rattle",
  "ar": "رنة سلسلة",
  "file": "assets/sfx/chain_rattle_keys_05.ogg",
  "dur": 0.57,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نزول عنصر / رنة"
 },
 {
  "id": "chain-rattle-long",
  "ar": "رنة سلسلة طويلة",
  "file": "assets/sfx/chain_rattle_keys_06.ogg",
  "dur": 0.64,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نزول عنصر"
 },
 {
  "id": "creak",
  "ar": "صرير",
  "file": "assets/sfx/swing_creak_01.ogg",
  "dur": 0.48,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نهاية حركة / تمايل"
 },
 {
  "id": "creak-short",
  "ar": "صرير قصير",
  "file": "assets/sfx/swing_creak_02.ogg",
  "dur": 0.39,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "نهاية حركة"
 },
 {
  "id": "whoosh",
  "ar": "هوا",
  "file": "assets/sfx/spin_whoosh_air.ogg",
  "dur": 1.4,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/air-woosh-move",
  "author": "Almitory",
  "use": "دوران / انتقال"
 },
 {
  "id": "winch",
  "ar": "سلسلة تقيلة",
  "file": "assets/sfx/chain_heavy_winch.ogg",
  "dur": 1.81,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/chain-winch-sounds",
  "author": "bart",
  "use": "سحب / رفع تقيل"
 }
, {
  "id": "hammer-hit",
  "ar": "ضربة شاكوش",
  "file": "assets/sfx/hammer_01.ogg",
  "dur": 0.5,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت / ضربة عند دخول عنصر"
 },
 {
  "id": "hammer-hit-2",
  "ar": "ضربة شاكوش قصيرة",
  "file": "assets/sfx/hammer_04.ogg",
  "dur": 0.26,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت سريع / نقر قوي"
 },
 {
  "id": "keys-tap",
  "ar": "طقطقة كيبورد",
  "file": "assets/sfx/keys_01.ogg",
  "dur": 0.41,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "كتابة / نقر"
 },
 {
  "id": "door-open",
  "ar": "فتح باب",
  "file": "assets/sfx/door_open_01.ogg",
  "dur": 0.43,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "انتقال / كشف"
 },
 {
  "id": "metal-clang",
  "ar": "رنة معدن",
  "file": "assets/sfx/metal_sheet_02.ogg",
  "dur": 0.43,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "إمباكت معدني / تنبيه"
 },
 {
  "id": "wood-squeak",
  "ar": "صرير خشب",
  "file": "assets/sfx/wood_squeak_02.ogg",
  "dur": 0.39,
  "licence": "CC0 1.0",
  "src": "https://opengameart.org/content/100-cc0-metal-and-wood-sfx",
  "author": "rubberduck",
  "use": "حركة خفيفة / سحب"
 }];
 window.SFXBY = function(q){ q=String(q||'').trim(); var f=null;
  window.SFX.forEach(function(s){ if(f)return; if(s.id===q||s.ar===q) f=s; });
  if(!f) window.SFX.forEach(function(s){ if(!f&&s.ar.indexOf(q)>=0) f=s; });
  return f; };
})();
;
/* ==== models3d.js ==== */
window.MODELS3D=[{"id": "bld-house-01", "ar": "بيت صغير", "category": "buildings", "file": "assets/models3d/buildings/bld-house-01.glb", "size_bytes": 16548, "triangles": 164, "size_m": [6.6, 5.18, 8.6], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-house-01.png"}, {"id": "bld-house-02", "ar": "بيت بسقف رمادي", "category": "buildings", "file": "assets/models3d/buildings/bld-house-02.glb", "size_bytes": 16596, "triangles": 164, "size_m": [7.6, 5.62, 9.6], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-house-02.png"}, {"id": "bld-house-03", "ar": "بيت أزرق", "category": "buildings", "file": "assets/models3d/buildings/bld-house-03.glb", "size_bytes": 14728, "triangles": 140, "size_m": [6.1, 4.8, 7.6], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-house-03.png"}, {"id": "bld-villa", "ar": "فيلا", "category": "buildings", "file": "assets/models3d/buildings/bld-villa.glb", "size_bytes": 34008, "triangles": 396, "size_m": [11.4, 6.3, 12.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-villa.png"}, {"id": "bld-apartment-01", "ar": "عمارة سكنية ٥ أدوار", "category": "buildings", "file": "assets/models3d/buildings/bld-apartment-01.glb", "size_bytes": 91764, "triangles": 1128, "size_m": [14.4, 16.6, 10.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-apartment-01.png"}, {"id": "bld-apartment-02", "ar": "عمارة سكنية ٨ أدوار", "category": "buildings", "file": "assets/models3d/buildings/bld-apartment-02.glb", "size_bytes": 127340, "triangles": 1584, "size_m": [12.4, 25.6, 9.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-apartment-02.png"}, {"id": "bld-tower", "ar": "برج زجاجي", "category": "buildings", "file": "assets/models3d/buildings/bld-tower.glb", "size_bytes": 66612, "triangles": 816, "size_m": [12.09, 60.0, 12.09], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-tower.png"}, {"id": "bld-skyscraper", "ar": "ناطحة سحاب متدرجة", "category": "buildings", "file": "assets/models3d/buildings/bld-skyscraper.glb", "size_bytes": 19532, "triangles": 204, "size_m": [16.0, 51.0, 16.09], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-skyscraper.png"}, {"id": "bld-shop", "ar": "محل تجاري", "category": "buildings", "file": "assets/models3d/buildings/bld-shop.glb", "size_bytes": 8420, "triangles": 60, "size_m": [8.4, 5.3, 9.5], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-shop.png"}, {"id": "bld-mosque", "ar": "مسجد بمئذنتين", "category": "buildings", "file": "assets/models3d/buildings/bld-mosque.glb", "size_bytes": 35672, "triangles": 400, "size_m": [16.0, 19.3, 12.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-mosque.png"}, {"id": "bld-hut", "ar": "كوخ دائري", "category": "buildings", "file": "assets/models3d/buildings/bld-hut.glb", "size_bytes": 12484, "triangles": 128, "size_m": [5.9, 4.4, 6.2], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-hut.png"}, {"id": "bld-warehouse", "ar": "مخزن", "category": "buildings", "file": "assets/models3d/buildings/bld-warehouse.glb", "size_bytes": 4804, "triangles": 32, "size_m": [20.6, 8.0, 12.6], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/bld-warehouse.png"}, {"id": "veh-sedan-red", "ar": "سيارة سيدان حمرا", "category": "vehicles", "file": "assets/models3d/vehicles/veh-sedan-red.glb", "size_bytes": 39628, "triangles": 448, "size_m": [1.99, 1.79, 4.46], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-sedan-red.png"}, {"id": "veh-sedan-blue", "ar": "سيارة سيدان زرقا", "category": "vehicles", "file": "assets/models3d/vehicles/veh-sedan-blue.glb", "size_bytes": 39628, "triangles": 448, "size_m": [1.99, 1.79, 4.46], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-sedan-blue.png"}, {"id": "veh-taxi", "ar": "تاكسي", "category": "vehicles", "file": "assets/models3d/vehicles/veh-taxi.glb", "size_bytes": 39616, "triangles": 448, "size_m": [1.99, 1.79, 4.46], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-taxi.png"}, {"id": "veh-hatchback", "ar": "سيارة هاتشباك", "category": "vehicles", "file": "assets/models3d/vehicles/veh-hatchback.glb", "size_bytes": 39628, "triangles": 448, "size_m": [1.88, 1.79, 3.86], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-hatchback.png"}, {"id": "veh-suv", "ar": "سيارة دفع رباعي", "category": "vehicles", "file": "assets/models3d/vehicles/veh-suv.glb", "size_bytes": 39612, "triangles": 448, "size_m": [2.13, 2.15, 4.76], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-suv.png"}, {"id": "veh-pickup", "ar": "بيك أب", "category": "vehicles", "file": "assets/models3d/vehicles/veh-pickup.glb", "size_bytes": 42896, "triangles": 472, "size_m": [2.18, 2.05, 5.26], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-pickup.png"}, {"id": "veh-van", "ar": "فان", "category": "vehicles", "file": "assets/models3d/vehicles/veh-van.glb", "size_bytes": 34396, "triangles": 400, "size_m": [2.18, 2.6, 5.2], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-van.png"}, {"id": "veh-bus", "ar": "أتوبيس", "category": "vehicles", "file": "assets/models3d/vehicles/veh-bus.glb", "size_bytes": 45356, "triangles": 532, "size_m": [2.74, 3.3, 11.05], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-bus.png"}, {"id": "veh-truck", "ar": "شاحنة", "category": "vehicles", "file": "assets/models3d/vehicles/veh-truck.glb", "size_bytes": 49472, "triangles": 576, "size_m": [2.5, 3.6, 9.65], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/veh-truck.png"}, {"id": "air-airliner", "ar": "طيارة ركاب", "category": "aircraft", "file": "assets/models3d/aircraft/air-airliner.glb", "size_bytes": 37996, "triangles": 420, "size_m": [34.0, 9.45, 38.9], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/air-airliner.png"}, {"id": "air-prop", "ar": "طيارة صغيرة بمروحة", "category": "aircraft", "file": "assets/models3d/aircraft/air-prop.glb", "size_bytes": 23512, "triangles": 252, "size_m": [10.0, 3.17, 6.75], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/air-prop.png"}, {"id": "air-jet", "ar": "طيارة نفاثة", "category": "aircraft", "file": "assets/models3d/aircraft/air-jet.glb", "size_bytes": 21536, "triangles": 236, "size_m": [9.0, 3.8, 14.75], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/air-jet.png"}, {"id": "air-heli", "ar": "هليكوبتر", "category": "aircraft", "file": "assets/models3d/aircraft/air-heli.glb", "size_bytes": 17584, "triangles": 176, "size_m": [9.0, 3.99, 10.05], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/air-heli.png"}, {"id": "air-glider", "ar": "طيارة شراعية", "category": "aircraft", "file": "assets/models3d/aircraft/air-glider.glb", "size_bytes": 11824, "triangles": 112, "size_m": [17.0, 2.32, 6.25], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/air-glider.png"}, {"id": "arm-tank-01", "ar": "دبابة زيتي", "category": "armored", "file": "assets/models3d/armored/arm-tank-01.glb", "size_bytes": 55696, "triangles": 656, "size_m": [3.5, 2.5, 8.7], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/arm-tank-01.png"}, {"id": "arm-tank-02", "ar": "دبابة رملي", "category": "armored", "file": "assets/models3d/armored/arm-tank-02.glb", "size_bytes": 55764, "triangles": 656, "size_m": [3.7, 2.5, 9.35], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/arm-tank-02.png"}, {"id": "arm-tank-light", "ar": "دبابة خفيفة", "category": "armored", "file": "assets/models3d/armored/arm-tank-light.glb", "size_bytes": 55804, "triangles": 656, "size_m": [2.9, 2.5, 6.8], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/arm-tank-light.png"}, {"id": "arm-apc", "ar": "مدرعة نقل", "category": "armored", "file": "assets/models3d/armored/arm-apc.glb", "size_bytes": 66656, "triangles": 796, "size_m": [3.34, 3.1, 6.0], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/arm-apc.png"}, {"id": "arm-car", "ar": "عربية مدرعة", "category": "armored", "file": "assets/models3d/armored/arm-car.glb", "size_bytes": 33480, "triangles": 388, "size_m": [2.68, 2.45, 4.6], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/arm-car.png"}, {"id": "tree-pine", "ar": "شجرة صنوبر", "category": "trees", "file": "assets/models3d/trees/tree-pine.glb", "size_bytes": 10484, "triangles": 84, "size_m": [3.99, 7.28, 4.09], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-pine.png"}, {"id": "tree-pine-tall", "ar": "صنوبر طويل", "category": "trees", "file": "assets/models3d/trees/tree-pine-tall.glb", "size_bytes": 10488, "triangles": 84, "size_m": [6.84, 12.48, 7.02], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-pine-tall.png"}, {"id": "tree-round", "ar": "شجرة مدورة", "category": "trees", "file": "assets/models3d/trees/tree-round.glb", "size_bytes": 9384, "triangles": 88, "size_m": [3.35, 5.25, 3.06], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-round.png"}, {"id": "tree-autumn", "ar": "شجرة خريفية", "category": "trees", "file": "assets/models3d/trees/tree-autumn.glb", "size_bytes": 9388, "triangles": 88, "size_m": [3.35, 5.25, 3.06], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-autumn.png"}, {"id": "tree-palm", "ar": "نخلة", "category": "trees", "file": "assets/models3d/trees/tree-palm.glb", "size_bytes": 41508, "triangles": 500, "size_m": [6.12, 9.12, 6.12], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-palm.png"}, {"id": "tree-bush", "ar": "شجيرة", "category": "trees", "file": "assets/models3d/trees/tree-bush.glb", "size_bytes": 7176, "triangles": 60, "size_m": [2.32, 1.22, 1.53], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-bush.png"}, {"id": "tree-bare", "ar": "شجرة عارية", "category": "trees", "file": "assets/models3d/trees/tree-bare.glb", "size_bytes": 6972, "triangles": 76, "size_m": [2.69, 4.59, 2.12], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/tree-bare.png"}, {"id": "st-lamp", "ar": "عمود إنارة", "category": "street", "file": "assets/models3d/street/st-lamp.glb", "size_bytes": 8592, "triangles": 88, "size_m": [1.85, 6.09, 0.5], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-lamp.png"}, {"id": "st-bench", "ar": "دكة", "category": "street", "file": "assets/models3d/street/st-bench.glb", "size_bytes": 5492, "triangles": 48, "size_m": [1.8, 1.03, 0.5], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-bench.png"}, {"id": "st-sign", "ar": "لافتة طريق", "category": "street", "file": "assets/models3d/street/st-sign.glb", "size_bytes": 6184, "triangles": 48, "size_m": [0.8, 2.95, 0.12], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-sign.png"}, {"id": "st-bin", "ar": "سلة قمامة", "category": "street", "file": "assets/models3d/street/st-bin.glb", "size_bytes": 8024, "triangles": 80, "size_m": [0.68, 0.99, 0.65], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-bin.png"}, {"id": "st-fence", "ar": "سور خشب", "category": "street", "file": "assets/models3d/street/st-fence.glb", "size_bytes": 9276, "triangles": 96, "size_m": [3.1, 1.2, 0.09], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-fence.png"}, {"id": "st-trafficlight", "ar": "إشارة مرور", "category": "street", "file": "assets/models3d/street/st-trafficlight.glb", "size_bytes": 14828, "triangles": 140, "size_m": [0.4, 5.75, 0.35], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-trafficlight.png"}, {"id": "st-bollard", "ar": "عمود حماية", "category": "street", "file": "assets/models3d/street/st-bollard.glb", "size_bytes": 6728, "triangles": 64, "size_m": [0.25, 0.9, 0.25], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-bollard.png"}, {"id": "st-busstop", "ar": "موقف أتوبيس", "category": "street", "file": "assets/models3d/street/st-busstop.glb", "size_bytes": 9496, "triangles": 72, "size_m": [3.2, 2.7, 1.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-busstop.png"}, {"id": "st-hydrant", "ar": "حنفية حريق", "category": "street", "file": "assets/models3d/street/st-hydrant.glb", "size_bytes": 10528, "triangles": 112, "size_m": [0.64, 0.9, 0.4], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-hydrant.png"}, {"id": "st-mailbox", "ar": "صندوق بريد", "category": "street", "file": "assets/models3d/street/st-mailbox.glb", "size_bytes": 6720, "triangles": 64, "size_m": [0.5, 1.66, 0.5], "licence": "Original, generated by Instinct for Goby mon, free for any use", "thumb": "assets/models3d/thumbs/st-mailbox.png"}, {"id": "nasa-x57", "ar": "طيارة تجريبية كهربائية (NASA X-57 Maxwell)", "category": "aircraft", "file": "assets/models3d/nasa/x57.glb", "size_bytes": 4120620, "triangles": 210863, "size_m": [0, 0, 0], "license": "Public Domain (NASA)", "src": "github.com/nasa/NASA-3D-Resources", "note": "decimated from 1.37M faces (Draco→plain GLB)", "usage": "مشهد عام/تقني فقط — ممنوع تُعرض كطيارة تركية بالاسم"}, {"id": "nasa-globalhawk", "ar": "مسيّرة استطلاع (NASA Global Hawk)", "category": "aircraft", "file": "assets/models3d/nasa/globalhawk.glb", "size_bytes": 702288, "triangles": 0, "size_m": [0, 0, 0], "license": "Public Domain (NASA)", "src": "github.com/nasa/NASA-3D-Resources", "note": "Draco decoded + optimized", "usage": "مشهد عام/تقني فقط — ممنوع تُعرض كمسيّرة تركية بالاسم"}, {"id": "nasa-dish", "ar": "طبق رادار ٧٠ متر (NASA)", "category": "buildings", "file": "assets/models3d/nasa/dish70.glb", "size_bytes": 2216584, "triangles": 0, "size_m": [0, 0, 0], "license": "Public Domain (NASA)", "src": "github.com/nasa/NASA-3D-Resources", "usage": "مشهد عام/تقني فقط"}, {"id": "nasa-rocket", "ar": "صاروخ إطلاق (NASA Jupiter-C)", "category": "aircraft", "file": "assets/models3d/nasa/jupiter-c.glb", "size_bytes": 149372, "triangles": 0, "size_m": [0, 0, 0], "license": "Public Domain (NASA)", "src": "github.com/nasa/NASA-3D-Resources", "usage": "مشهد عام/تقني فقط — ممنوع يُعرض كصاروخ تركي بالاسم"}];
;
/* ==== plates.js ==== */
/* plates.js — بيئات المشهد (18). المصدر: وجدها على فيسبوك، المصدر الأصلي مجهول، مفيش ترخيص مثبت.
   استخدمه في المشهد أو كخلفية على التايم لاين. متتنشرش ولا تتصدّر لقنواته إلا لما يطلب الفيديو بنفسه.
   كل بلايت قابل للتبديل بصورة تانية من غير ما يتلمس المشهد أو حركة الكاميرا. */
(function(){
  window.PLATES = [
 {
  "id": "pond-field",
  "ar": "البركة في الحقل",
  "file": "assets/plates/pond-field.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "hut-hill",
  "ar": "العشة على التبة",
  "file": "assets/plates/hut-hill.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "river-village",
  "ar": "القرية على النهر",
  "file": "assets/plates/river-village.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "path-trees",
  "ar": "الطريق بين الشجرتين",
  "file": "assets/plates/path-trees.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "lake-boat",
  "ar": "البحيرة والمركب",
  "file": "assets/plates/lake-boat.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "meat-market",
  "ar": "سوق اللحمة",
  "file": "assets/plates/meat-market.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "bench-tree",
  "ar": "الدكة تحت الشجرة",
  "file": "assets/plates/bench-tree.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "sunset-river",
  "ar": "الغروب على النهر",
  "file": "assets/plates/sunset-river.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "two-palms-sunset",
  "ar": "نخلتين وقت الغروب",
  "file": "assets/plates/two-palms-sunset.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "stone-ghat",
  "ar": "سلّم النهر الحجري",
  "file": "assets/plates/stone-ghat.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "white-house",
  "ar": "البيت الأبيض",
  "file": "assets/plates/white-house.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "round-pond",
  "ar": "البركة المدورة",
  "file": "assets/plates/round-pond.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "sack-shed",
  "ar": "مظلة الأجولة",
  "file": "assets/plates/sack-shed.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "ploughed-field",
  "ar": "الأرض المحروثة",
  "file": "assets/plates/ploughed-field.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "four-palms",
  "ar": "أربع نخيلات على الطريق",
  "file": "assets/plates/four-palms.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "red-tile-shop",
  "ar": "الدكان بطوب أحمر",
  "file": "assets/plates/red-tile-shop.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "mud-house-gate",
  "ar": "البيت الطيني ببوابة حمرا",
  "file": "assets/plates/mud-house-gate.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 },
 {
  "id": "thatch-house-rug",
  "ar": "بيت القش والسجادة",
  "file": "assets/plates/thatch-house-rug.jpg",
  "source": "وجدها على فيسبوك (Facebook)",
  "licence": "المصدر الأصلي مجهول — مفيش ترخيص مثبت",
  "use": "بيئة مشهد + خلفية على التايم لاين. مش تتحط في أي نشر أو تصدير لقنواته غير لما يطلب الفيديو ده بنفسه."
 }
];
  window.PLATEBY = function(q){ q=String(q||'').trim(); var f=null;
    window.PLATES.forEach(function(p){ if(f)return; if(p.id===q||p.ar===q) f=p; });
    if(!f) window.PLATES.forEach(function(p){ if(!f&&p.ar.indexOf(q)>=0) f=p; });
    return f; };
})();
;
/* ==== bus.js ==== */
/* bus.js — ناقل أوامر واحد للتطبيق + نموذج شغل طويل (jobs).
   - كل أمر ليه اسم ثابت ووسائط واضحة؛ الواجهة والمساعد والجسر بينادوا نفس الناقل.
   - الأمر الطويل بيرجع jobId فورًا، والشغل بيكمل، وحالته بتتسأل بأمر تاني.
   - مفيش تقدّم وهمي: التقدّم بيتسجل بس لما الأمر نفسه يبلّغ عنه،
     ولو الأمر مش قادر يبلّغ بيدّي state="unknown" صريحة. */
(function(){
 const REG=new Map(), LOG=[], JOBS=new Map();
 let JOBSEQ=1;

 function register(name,fn,meta){
  if(typeof name!=='string'||!name)throw new Error('bad_command_name');
  if(typeof fn!=='function')throw new Error('bad_command_fn');
  REG.set(name,{name:name,fn:fn,meta:meta||{}});
 }
 function okLog(name){ LOG.push({t:Date.now(),name:name,ok:true}); if(LOG.length>300)LOG.shift(); }
 function errLog(name,msg){ LOG.push({t:Date.now(),name:name,ok:false,error:msg}); if(LOG.length>300)LOG.shift(); }

 function run(name,args){
  const e=REG.get(name);
  if(!e)return {ok:false,error:'unknown_command:'+name};
  if(e.meta&&e.meta.long)return start(name,args);
  let out;
  try{ out=e.fn(args||{}); }
  catch(err){ const m=String((err&&err.message)||err); errLog(name,m); return {ok:false,error:m}; }
  okLog(name); return {ok:true,result:out};
 }

 function snap(j){
  return {id:j.id,name:j.name,state:j.state,progress:j.progress,startedAt:j.started,endedAt:j.ended,
   durationMs:j.ended?j.ended-j.started:(Date.now()-j.started),error:j.error,result:j.result,notes:j.notes.slice(-20),args:j.args};
 }
 function start(name,args){
  const e=REG.get(name);
  if(!e)return {ok:false,error:'unknown_command:'+name};
  const id='job-'+JOBSEQ++;
  const j={id:id,name:name,args:args||{},state:'running',started:Date.now(),ended:null,progress:null,error:null,result:null,notes:[],cancel:false};
  JOBS.set(id,j);
  const api={
   id:id,
   progress:function(p,note){
    if(typeof p==='number'&&isFinite(p))j.progress=Math.max(0,Math.min(1,p));
    if(note)j.notes.push({t:Date.now(),note:String(note)});
   },
   note:function(m){ j.notes.push({t:Date.now(),note:String(m)}); },
   unknown:function(m){ j.state='unknown'; if(m)j.notes.push({t:Date.now(),note:String(m)}); },
   cancelled:function(){ return j.cancel; }
  };
  Promise.resolve().then(function(){ return e.fn(j.args,api); }).then(function(res){
   j.result=(res===undefined?null:res);
   if(j.state==='running')j.state='done';
   j.ended=Date.now(); okLog(name);
  }).catch(function(err){
   j.error=String((err&&err.message)||err); j.state='failed'; j.ended=Date.now(); errLog(name,j.error);
  });
  return {ok:true,jobId:id,state:'running'};
 }

 function jobInfo(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; return {ok:true,job:snap(j)}; }
 function jobList(){ const a=Array.from(JOBS.values()).sort(function(x,y){return y.started-x.started;}).slice(0,50).map(snap); return {ok:true,count:a.length,jobs:a}; }
 function cancel(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id};
  if(j.ended)return {ok:true,state:j.state,note:'already_finished'};
  j.cancel=true; j.notes.push({t:Date.now(),note:'cancel_requested'}); return {ok:true,state:j.state,note:'cancel_requested'};
 }

 function catalog(){ return Array.from(REG.values()).map(function(e){ return {name:e.name,args:e.meta.args||{},long:!!e.meta.long,desc:e.meta.desc||''}; }); }
 function click(id){ const el=document.getElementById(id); if(!el)throw new Error('no_element:'+id); el.click(); return id; }
 function num(v,d){ const n=Number(v); return isFinite(n)?n:d; }
 function TL(){ const t=(window.APP&&window.APP.tl)||window.tl; if(!t||!t.set)throw new Error('no_timeline'); return t; }

 window.BUS={register:register,run:run,start:start,job:jobInfo,jobs:jobList,cancel:cancel,catalog:catalog,click:click,log:function(){return LOG.slice();}};

 /* ---------- أوامر الواجهة ---------- */
 register('ui.click',function(a){ return click(a.id); },{args:{id:'string'},desc:'يضغط زرار الواجهة بنفس المسار اللي المستخدم بيضغطه'});

 /* ---------- التايم لاين ---------- */
 register('timeline.split',function(){ return click('tl2split'); },{desc:'قص عند رأس القراءة'});
 register('timeline.undo',function(){ return click('undo'); },{desc:'تراجع'});
 register('timeline.redo',function(){ return click('redo'); },{desc:'إعادة'});
 register('timeline.seek',function(a){
  const tl=TL(); const t=Math.max(0,num(a.t,0));
  tl.set({playhead:t}); if(tl.render)tl.render(); return t;
 },{args:{t:'seconds'},desc:'نقل رأس القراءة'});
 register('timeline.info',function(){
  const tl=TL(); const s=tl.state;
  const sel=s.sel?(typeof s.sel.slice==='function'?s.sel.slice():Array.from(s.sel)):[];
  return {playhead:s.playhead,tracks:(s.tracks||[]).length,clips:(s.clips||[]).length,sel:sel};
 },{desc:'حالة التايم لاين'});

 /* ---------- الكليبات ---------- */
 function findClip(id){
  const tl=TL(); const cs=(tl.state&&tl.state.clips)||[];
  for(let i=0;i<cs.length;i++) if(String(cs[i].id)===String(id)) return cs[i];
  throw new Error('no_clip:'+id);
 }
 register('clip.get',function(a){ const c=findClip(a.id); return {id:c.id,track:c.track,start:c.start,dur:c.dur,st:c.st||null}; },{args:{id:'clip id'},desc:'كليب بالمعرّف'});
 register('selection.info',function(){
   const t=TL(), s=t.state||{};
   const ids=s.sel?Array.from(s.sel):((s.selected||[]).slice());
   return {ids:ids,count:ids.length};
 },{desc:'الكليب المحدد — من حالة التايم لاين نفسها'});
 register('clip.delete',function(a){
   const tl=TL(), s=tl.state;
   let ids=(a&&a.ids)||[];
   if(!ids.length){ let sel=(s.selected&&s.selected.length)?s.selected.slice():((s.sel&&s.sel.size)?Array.from(s.sel):[]); if(sel.length)ids=sel; }
   if(!ids.length)throw new Error('nothing_selected');
   const before=s.clips.length;
   const keep=s.clips.filter(function(c){ return ids.indexOf(c.id)<0; });
   if(keep.length===before)throw new Error('clip_not_found');
   tl.set({clips:keep,selected:[]});
   return {deleted:before-keep.length,left:keep.length};
 },{args:{ids:'array of clip ids (default: the selection)'},desc:'حذف كليب — بيحتاج تأكيد من المساعد'});
 register('clip.setToolParam',function(a){
  const c=findClip(a.id); if(!c.st)throw new Error('clip_has_no_tool');
  const bag=c.st.params||c.st.p||c.st;
  if(!bag||typeof bag!=='object')throw new Error('no_params');
  if(!a.path)throw new Error('need_path');
  const parts=String(a.path).split('.');
  let o=bag; for(let i=0;i<parts.length-1;i++){ if(!o[parts[i]])o[parts[i]]={}; o=o[parts[i]]; }
  o[parts[parts.length-1]]=a.value;
  const tl=TL(); if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl&&tl.state.playhead)||0); }catch(e){}
  return {id:c.id,path:a.path,value:a.value};
 },{args:{id:'clip id',path:'a.b',value:'any'},desc:'تعديل إعداد في كليب أداة'});


 /* ---------- المدة والتريم ---------- */
 function commitClips(tl){ tl.set({clips:(tl.state.clips||[]).slice()}); if(tl.render)tl.render(); }
 register('clip.setDuration',function(a){
  const tl=TL(), c=findClip(a.id); const d=Number(a.dur);
  if(!isFinite(d)||d<0.1)throw new Error('bad_duration');
  c.dur=Math.round(d*1000)/1000; commitClips(tl);
  return {id:c.id,start:c.start,dur:c.dur};
 },{args:{id:'clip id',dur:'seconds'},desc:'طول الكليب بالثواني'});
 register('clip.trim',function(a){
  const tl=TL(), c=findClip(a.id); const by=Number(a.by);
  const edge=a.edge||'tail';
  if(!isFinite(by)||by<=0)throw new Error('bad_amount');
  if(edge!=='head'&&edge!=='tail')throw new Error('bad_edge');
  if(by>=c.dur-0.1)throw new Error('too_long');
  if(edge==='head'){ c.start=Math.round((c.start+by)*1000)/1000; c.dur=Math.round((c.dur-by)*1000)/1000; }
  else { c.dur=Math.round((c.dur-by)*1000)/1000; }
  commitClips(tl);
  return {id:c.id,start:c.start,dur:c.dur,edge:edge,by:by};
 },{args:{id:'clip id',edge:'head|tail',by:'seconds'},desc:'تريم من الأول أو الآخر'});

 /* ---------- الحجم والمكان ---------- */
 register('clip.transform',function(a){
  const tl=TL(), c=findClip(a.id); c.p=c.p||{x:.5,y:.5,sc:1,op:1,w:.6,rot:0};
  const out={id:c.id};
  if(a.sc!==undefined){ const v=Number(a.sc); if(!isFinite(v)||v<=0||v>8)throw new Error('bad_scale'); c.p.sc=v; out.sc=v; }
  if(a.x!==undefined){ const v=Number(a.x); if(!isFinite(v))throw new Error('bad_x'); c.p.x=Math.max(0,Math.min(1,v)); out.x=c.p.x; }
  if(a.y!==undefined){ const v=Number(a.y); if(!isFinite(v))throw new Error('bad_y'); c.p.y=Math.max(0,Math.min(1,v)); out.y=c.p.y; }
  if(out.sc===undefined&&out.x===undefined&&out.y===undefined)throw new Error('nothing_to_change');
  commitClips(tl);
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return out;
 },{args:{id:'clip id',sc:'1 = original',x:'0..1',y:'0..1'},desc:'حجم ومكان الكليب في الكادر'});
 register('clip.fit',function(a){
  const tl=TL(), c=findClip(a.id); c.p=c.p||{x:.5,y:.5,sc:1,op:1,w:.6,rot:0};
  c.p.sc=1; c.p.x=.5; c.p.y=.5; commitClips(tl);
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {id:c.id,sc:1,x:.5,y:.5};
 },{args:{id:'clip id'},desc:'الكليب يملأ الكادر في النص'});

 /* ---------- الوسائط: فيديو وصور من مجلد الشغل ---------- */
 function mediaTrack(tl){
  const tr=(tl.state.tracks||[]).filter(function(x){return x.k==='media';})[0];
  if(tr)return tr;
  const nt={id:'md',k:'media',n:'وسائط'};
  tl.set({tracks:[nt].concat(tl.state.tracks||[])});
  return nt;
 }
 register('media.add',function(a){
  const tl=TL(); const src=String(a.src||'').trim();
  if(!src)throw new Error('need_src');
  const ext=(src.split('.').pop()||'').toLowerCase();
  const kind=(a.kind==='video'||['mp4','webm','mov','m4v'].indexOf(ext)>=0)?'video':'image';
  const tr=mediaTrack(tl);
  const dur=Math.max(.1,Number(a.dur)||(kind==='image'?4:5));
  const at=Math.max(0,Number(a.at)||0);
  const c={id:'md'+Date.now().toString(36),track:tr.id,start:at,dur:dur,n:[src.split('/').pop()],
   type:'media',kind:kind,src:src,p:{x:.5,y:.5,sc:1,op:1}};
  const cs=(tl.state.clips||[]).slice(); cs.push(c);
  tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {id:c.id,track:tr.id,start:c.start,dur:c.dur,kind:kind,src:src};
 },{args:{src:'file path',kind:'image|video',at:'seconds',dur:'seconds'},desc:'ضيف صورة أو فيديو على التايم لاين'});
 register('media.list',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return c.type==='media';}).map(function(c){
   return {id:c.id,kind:c.kind,src:c.src,start:c.start,dur:c.dur};
  });
 },{desc:'كليبات الوسائط على التايم لاين'});
 /* ---------- الصوت على الكليب ---------- */
 function audioTrack(tl){
  const tr=(tl.state.tracks||[]).filter(function(x){return x.k==='audio';})[0];
  if(tr)return tr;
  const nt={id:'au',k:'audio',n:'صوت'};
  tl.set({tracks:[nt].concat(tl.state.tracks||[])});
  return nt;
 }
 register('audio.add',function(a){
  const tl=TL(); const src=String(a.src||'').trim(); if(!src)throw new Error('need_src');
  const tr=audioTrack(tl);
  const c={id:'au'+Date.now().toString(36),track:tr.id,start:Math.max(0,Number(a.at)||0),
   dur:Math.max(.1,Number(a.dur)||5),n:[src.split('/').pop()],type:'audio',src:src,'in':Math.max(0,Number(a.in)||0),
   vol:(a.vol===undefined?1:Math.max(0,Math.min(1,Number(a.vol)))),mute:false,fadeIn:0,fadeOut:0};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  return {id:c.id,track:tr.id,start:c.start,dur:c.dur,vol:c.vol};
 },{args:{src:'file path',at:'seconds',dur:'seconds',in:'seconds',vol:'0..1'},desc:'ضيف مقطع صوت'});
 register('clip.setVolume',function(a){
  const tl=TL(), c=findClip(a.id); const v=Number(a.vol);
  if(!isFinite(v)||v<0||v>1)throw new Error('bad_volume');
  c.vol=v; commitClips(tl);
  return {id:c.id,vol:c.vol};
 },{args:{id:'clip id',vol:'0..1'},desc:'مستوى صوت الكليب'});
 register('clip.mute',function(a){
  const tl=TL(), c=findClip(a.id); const on=(a.on===undefined?true:!!a.on);
  c.mute=on; commitClips(tl);
  return {id:c.id,mute:c.mute};
 },{args:{id:'clip id',on:'true|false'},desc:'كتم الكليب'});
 register('clip.fade',function(a){
  const tl=TL(), c=findClip(a.id);
  const fi=Number(a['in']), fo=Number(a.out);
  if(!isFinite(fi)||!isFinite(fo)||fi<0||fo<0)throw new Error('bad_fade');
  if(fi+fo>c.dur)throw new Error('fade_longer_than_clip');
  c.fadeIn=fi; c.fadeOut=fo; commitClips(tl);
  return {id:c.id,fadeIn:fi,fadeOut:fo,dur:c.dur};
 },{args:{id:'clip id',in:'seconds',out:'seconds'},desc:'فيد إن وفيد آوت'});
 register('audio.list',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return c.type==='audio';}).map(function(c){
   return {id:c.id,src:c.src,start:c.start,dur:c.dur,vol:c.vol,mute:!!c.mute,fadeIn:c.fadeIn||0,fadeOut:c.fadeOut||0};
  });
 },{desc:'مقاطع الصوت على التايم لاين'});
 /* ---------- بيئات المشهد (بلايتس) ---------- */
 register('plate.list',function(){
  const P=window.PLATES||[];
  return P.map(function(p){return {id:p.id,ar:p.ar,licence:p.licence};});
 },{desc:'بيئات المشهد المتاحة'});
 /* مسار البيئات: بيتحط في آخر المسارات = أعمق طبقة، فمهما حصل بيترسم الأول
    وكل حاجة تانية ترسم فوقه. ومش بيتشارك مع مسار الكليبات. */
 function plateTrack(tl){
  const trs=(tl.state.tracks||[]);
  let tr=trs.filter(function(x){return x.k==='plate';})[0];
  if(!tr){ tr={id:'pl',k:'plate',n:'بيئات'}; tl.set({tracks:trs.concat([tr])}); }
  return tr;
 }
 register('plate.add',function(a){
  const tl=TL(); const q=String(a.plate||'').trim();
  const p=window.PLATEBY?window.PLATEBY(q):null;
  if(!p)throw new Error('no_plate');
  const kind='image';
  const tr=plateTrack(tl);
  const dur=Math.max(.1,Number(a.dur)||5), at=Math.max(0,Number(a.at)||0);
  const c={id:'pl'+Date.now().toString(36),track:tr.id,start:at,dur:dur,n:[p.ar],type:'media',kind:kind,
   src:p.file,plate:p.id,p:{x:.5,y:.5,sc:1,op:1}};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  /* لو فيه كليب كامل الكادر فوق البلايت في نفس الوقت، بنقولها صريح بدل ما تختفي في السكات */
  const trs=(tl.state.tracks||[]), idx={}; trs.forEach(function(t,i){idx[t.id]=i;});
  const coveredBy=(tl.state.clips||[]).filter(function(o){
    return o.id!==c.id && idx[o.track]!==undefined && idx[o.track]<idx[c.track] &&
      o.start < c.start+c.dur && o.start+o.dur > c.start;
  }).map(function(o){return (o.n&&o.n[0])||o.type||o.id;});
  return {id:c.id,plate:p.id,ar:p.ar,start:c.start,dur:c.dur,src:c.src,track:tr.id,coveredBy:coveredBy};
 },{args:{plate:'plate id or name',at:'seconds',dur:'seconds'},desc:'حط بيئة مشهد على التايم لاين'});
 /* تبديل البلايت في خطوة واحدة: الصورة تتغير، والمشهد والحركة والكي فريمز ما يتلمسوش */
 register('plate.swap',function(a){
  const tl=TL(); const q=String(a.plate||'').trim(), to=String(a.to||'').trim();
  const from=window.PLATEBY?window.PLATEBY(q):null, dest=window.PLATEBY?window.PLATEBY(to):null;
  if(!from)throw new Error('no_plate');
  if(!dest)throw new Error('no_target_plate');
  const cs=(tl.state.clips||[]).slice(); let n=0;
  cs.forEach(function(c){
   if(c.plate===from.id||(c.type==='media'&&c.src===from.file)){ c.src=dest.file; c.plate=dest.id; c.n=[dest.ar]; n++; }
  });
  if(!n)throw new Error('plate_not_on_timeline');
  tl.set({clips:cs}); if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {from:from.id,to:dest.id,swapped:n};
 },{args:{plate:'current plate',to:'new plate'},desc:'بدّل صورة بيئة من غير ما تلمس المشهد'});
 /* ---------- مؤثرات صوتية حقيقية (CC0) ---------- */
 register('sfx.list',function(){
  return (window.SFX||[]).map(function(s){return {id:s.id,ar:s.ar,file:s.file,dur:s.dur,licence:s.licence,author:s.author};});
 },{desc:'مكتبة المؤثرات الحقيقية بتراخيصها'});
 register('sfx.place',function(a){
  const tl=TL(); const q=String(a.name||'').trim();
  const s=window.SFXBY?window.SFXBY(q):null;
  if(!s)throw new Error('no_sfx');
  const tr=audioTrack(tl);
  const at=Math.max(0,Number(a.at)||0);
  const lvl=(a.level===undefined?0.35:Math.max(0,Math.min(1,Number(a.level))));
  if(!isFinite(lvl))throw new Error('bad_level');
  const c={id:'sx'+Date.now().toString(36),track:tr.id,start:at,dur:s.dur,n:[s.ar],type:'audio',
   src:s.file,'in':0,vol:lvl,mute:false,fadeIn:0,fadeOut:0,sfx:s.id};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.preloadMedia)PB.preloadMedia(s.file,'audio'); }catch(e){}
  return {id:c.id,sfx:s.id,ar:s.ar,at:c.start,dur:c.dur,level:c.vol,licence:s.licence};
 },{args:{name:'sfx id or name',at:'seconds',level:'0..1'},desc:'حط مؤثر حقيقي على لحظة محددة تحت التعليق'});
 register('sfx.placed',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return !!c.sfx;}).map(function(c){
   return {id:c.id,sfx:c.sfx,ar:(c.n&&c.n[0])||'',at:c.start,dur:c.dur,level:c.vol};
  });
 },{desc:'المؤثرات المحطوطة على التايم لاين'});
 register('sfx.remove',function(a){
  const tl=TL(); const id=String(a.id||'').trim();
  if(!id)throw new Error('need_id');
  const cs=(tl.state.clips||[]).filter(function(c){return c.id!==id;});
  if(cs.length===(tl.state.clips||[]).length)throw new Error('no_such_clip');
  tl.set({clips:cs}); if(tl.render)tl.render();
  return {removed:id};
 },{args:{id:'clip id'},desc:'شيل مؤثر واحد (رجوع)'});
 /* ---------- خطوة زمنية ---------- */
 register('playhead.nudge',function(a){
  const tl=TL(); const dir=Number(a.dir)<0?-1:1; const by=Math.abs(Number(a.by))||1/30;
  const t=Math.max(0,Math.min(tlEnd(tl),(Number(tl.state.playhead)||0)+dir*by));
  tl.set({playhead:Math.round(t*1000)/1000}); if(tl.render)tl.render();
  return {playhead:tl.state.playhead};
 },{args:{dir:'1|-1',by:'seconds'},desc:'قدّم أو رجّع رأس القراءة'});
 register('playhead.edge',function(a){
  const tl=TL(); const w=a.which==='end'?'end':'start';
  const t=w==='end'?tlEnd(tl):0;
  tl.set({playhead:t}); if(tl.render)tl.render();
  return {playhead:t,which:w};
 },{args:{which:'start|end'},desc:'أول المشروع أو آخره'});
 function tlEnd(tl){ const cs=(tl.state&&tl.state.clips)||[]; let e=0; cs.forEach(function(c){ e=Math.max(e,(c.start||0)+(c.dur||0)); }); return e; }

 /* ---------- حفظ المشروع وفتحه ---------- */
 const SAVE_KEY='goby.tl.v1';
 function plain(v){
   return JSON.parse(JSON.stringify(v,function(k,x){
     if(k==='thumbs')return undefined;
     if(x&&typeof x==='object'&&(x instanceof HTMLCanvasElement||x instanceof HTMLImageElement||x instanceof Image))return undefined;
     return x;
   }));
 }
 register('project.save',function(){
   const tl=TL(), s=tl.state;
   const data={v:1,at:Date.now(),proj:plain(window.PROJ||{}),tracks:plain(s.tracks),clips:plain(s.clips),playhead:s.playhead||0};
   const str=JSON.stringify(data);
   let stored=false,err=null;
   try{ localStorage.setItem(SAVE_KEY,str); stored=true; }catch(e){ err=String((e&&e.message)||e); }
   return {bytes:str.length,clips:data.clips.length,tracks:data.tracks.length,stored:stored,error:err};
 },{desc:'حفظ المشروع كله (مساراته وكليباته وإعدادات الأدوات)'});
 register('project.load',function(){
   let str=null; try{ str=localStorage.getItem(SAVE_KEY); }catch(e){ throw new Error('no_storage'); }
   if(!str)throw new Error('no_saved_project');
   const d=JSON.parse(str); const tl=TL();
   if(!d||!d.clips)throw new Error('bad_project');
   if(d.proj){ try{ window.PROJ=Object.assign(window.PROJ||{},d.proj); }catch(e){} }
   tl.set({tracks:d.tracks,clips:d.clips,playhead:d.playhead||0});
   try{ if(window.PB&&PB.drawAt)PB.drawAt(d.playhead||0); }catch(e){}
   /* the project settings just changed under the properties panel: repaint it so it never shows old numbers */
   try{ if(window.__repaintInsp)window.__repaintInsp(); }catch(e){}
   return {clips:d.clips.length,tracks:(d.tracks||[]).length,at:d.at,bytes:str.length};
 },{desc:'فتح آخر مشروع محفوظ'});
 register('project.info',function(){
   let str=null; try{ str=localStorage.getItem(SAVE_KEY); }catch(e){}
   if(!str)return {saved:false};
   const d=JSON.parse(str);
   return {saved:true,clips:(d.clips||[]).length,at:d.at,bytes:str.length};
 },{desc:'هل فيه مشروع محفوظ'});


 /* ---------- فريم للتصدير ---------- */
 register('timeline.frame',function(a){
   if(!window.PB||!PB.frameAt)throw new Error('no_playback');
   var s=TL().state;
   var t=(a&&a.time!=null)?+a.time:(s.playhead||0);
   var P=window.PROJ||{};
   var w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920;
   var r=PB.frameAt(t,w,h);
   return {w:r.canvas.width,h:r.canvas.height,time:t,clips:r.clips,png:r.canvas.toDataURL('image/png')};
 },{args:{time:'seconds',w:'px',h:'px'},desc:'يرسم فريم بمقاس المشروع من نفس مسار المعاينة'});

 /* ---------- تحميل صور كليبات الأدوات قبل التصدير ---------- */
 const PRE={started:false,total:0,ready:0,failed:[],pending:0};
 function preReset(){ PRE.started=false; PRE.total=0; PRE.ready=0; PRE.failed=[]; PRE.pending=0; }
 register('timeline.preload',function(a){
   const tl=TL();
   const clips=tl.state.clips.filter(function(c){ return c.st&&c.st.tool; });
   const timeoutMs=(a&&a.timeoutMs)||8000;
   preReset(); PRE.started=true; PRE.total=clips.length;
   clips.forEach(function(c){
     const p=c.st.params||{};
     if(!p.src){ PRE.failed.push({id:c.id,tool:c.st.tool,reason:'no_source'}); return; }
     PRE.pending++;
     let done=false;
     const im=new Image();
     const to=setTimeout(function(){ if(done)return; done=true; PRE.pending--; PRE.failed.push({id:c.id,tool:c.st.tool,reason:'timeout'}); },timeoutMs);
     im.onload=function(){ if(done)return; done=true; clearTimeout(to); p.__img=im; PRE.pending--; PRE.ready++; };
     im.onerror=function(){ if(done)return; done=true; clearTimeout(to); PRE.pending--; PRE.failed.push({id:c.id,tool:c.st.tool,reason:'load_failed'}); };
     im.src=p.src;
   });
   return {clips:clips.length,pending:PRE.pending,ready:PRE.ready,failed:PRE.failed.length};
 },{args:{timeoutMs:'ms'},desc:'يبدأ تحميل صور كليبات الأدوات'});
 register('timeline.preloadStatus',function(){
   return {started:PRE.started,total:PRE.total,ready:PRE.ready,pending:PRE.pending,
           failed:PRE.failed.slice(),done:PRE.started&&PRE.pending===0};
 },{desc:'حالة تحميل صور كليبات الأدوات'});

 /* ---------- تصدير التايم لاين: MediaRecorder من كانفس بمقاس المشروع ---------- */
 const EX={active:false,done:false,error:null,frames:0,total:0,mime:null,bytes:0,duration:0};
 register('timeline.exportStart',function(a){
   if(EX.active)throw new Error('export_running');
   if(!window.PB||!PB.composite)throw new Error('no_compositor');
   if(typeof MediaRecorder==='undefined')throw new Error('no_mediarecorder');
   const s=TL().state, P=window.PROJ||{};
   const toolClips=s.clips.filter(function(c){ return c.st&&c.st.tool; });
   if(toolClips.length){
     if(!PRE.started)throw new Error('preload_gate: not_started');
     if(PRE.pending>0)throw new Error('preload_gate: still_loading');
     if(PRE.failed.length){
       const names=PRE.failed.map(function(f){ return f.id+'('+f.reason+')'; }).join(', ');
       throw new Error('preload_gate: '+names);
     }
   }
   const w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920, fps=(a&&a.fps)||P.fps||30;
   let dur=0; s.clips.forEach(function(c){ dur=Math.max(dur,c.start+c.dur); });
   if(a&&a.maxSeconds) dur=Math.min(dur,+a.maxSeconds);
   if(!dur)throw new Error('empty_timeline');
   const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
   const manual=!!(a&&a.manual);
   const stream=cv.captureStream(manual?0:fps);
   const vtrack=stream.getVideoTracks()[0];
   const tries=['video/mp4;codecs=avc1.4d0028','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
   let mime=null;
   for(let i=0;i<tries.length;i++){ try{ if(MediaRecorder.isTypeSupported(tries[i])){ mime=tries[i]; break; } }catch(e){} }
   if(!mime)throw new Error('no_recorder_codec');
   const rec=new MediaRecorder(stream,{mimeType:mime});
   const chunks=[]; rec.ondataavailable=function(e){ if(e.data&&e.data.size)chunks.push(e.data); };
   EX.active=true; EX.done=false; EX.error=null; EX.frames=0;
   EX.total=Math.max(1,Math.round(dur*fps)); EX.mime=mime; EX.bytes=0; EX.duration=dur;
   EX.w=w; EX.h=h; EX.fps=fps;
   rec.start(250);
   const t0=performance.now();
   (function(){
     (async function(){
       try{
         for(let i=0;i<EX.total;i++){
           PB.composite(cv, i/fps);
           if(manual&&vtrack&&vtrack.requestFrame)vtrack.requestFrame();
           EX.frames=i+1;
           const wait=(t0+(i+1)*1000/fps)-performance.now();
           if(wait>0)await new Promise(function(r){ setTimeout(r,wait); });
         }
         await new Promise(function(r){ rec.onstop=r; rec.stop(); });
         const blob=new Blob(chunks,{type:mime});
         EX.bytes=blob.size; window.__lastExportBlob=blob; EX.done=true;
         EX.elapsed=Math.round(performance.now()-t0);
       }catch(e){ EX.error=String((e&&e.message)||e); }
       EX.active=false;
     })();
   })();
   return {mime:mime,total:EX.total,duration:dur,w:w,h:h,fps:fps};
 },{args:{w:'px',h:'px',fps:'n',maxSeconds:'s'},desc:'يصدّر التايم لاين لملف فيديو'});
 register('timeline.exportStatus',function(){
   return {active:EX.active,done:EX.done,error:EX.error,frames:EX.frames,total:EX.total,
           mime:EX.mime,bytes:EX.bytes,duration:EX.duration,w:EX.w,h:EX.h,fps:EX.fps,elapsed:EX.elapsed||null};
 },{desc:'حالة التصدير'});

 /* ---------- تصدير بـffmpeg.wasm: فريمات PNG → x264 بـyuv420p/tv/faststart ---------- */
 const EXW={active:false,done:false,error:null,frames:0,total:0,bytes:0,mime:null,duration:0,w:0,h:0,fps:30,elapsed:null,stage:''};
 let _ff=null,_ffLoading=null;
 function ffLoad(){
   if(_ff)return Promise.resolve(_ff);
   if(_ffLoading)return _ffLoading;
   _ffLoading=(async function(){
     const B='vendor/ffmpeg/';
     if(!window.FFmpegWASM){
       await new Promise(function(ok,no){ const sc=document.createElement('script'); sc.src=B+'ffmpeg.js'; sc.onload=ok; sc.onerror=function(){no(new Error('ffmpeg_script_load_failed'));}; document.head.appendChild(sc); });
     }
     const FFC=['https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/','https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/'];
     let err=null;
     for(const base of FFC){
       const f=new FFmpegWASM.FFmpeg();
       try{ await f.load({coreURL:base+'ffmpeg-core.js',wasmURL:base+'ffmpeg-core.wasm'}); _ff=f; return f; }
       catch(e){ err=e; try{console.warn('ffmpeg core fallback',base,e&&e.message);}catch(_){} }
     }
     throw err||new Error('ffmpeg_core_unavailable');
   })();
   return _ffLoading;
 }
 register('timeline.exportWasm',function(a){
   if(EXW.active)throw new Error('export_running');
   if(!window.PB||!PB.composite)throw new Error('no_compositor');
   const s=TL().state, P=window.PROJ||{};
   const toolClips=s.clips.filter(function(c){ return c.st&&c.st.tool; });
   if(toolClips.length){
     if(!PRE.started)throw new Error('preload_gate: not_started');
     if(PRE.pending>0)throw new Error('preload_gate: still_loading');
     if(PRE.failed.length)throw new Error('preload_gate: '+PRE.failed.map(function(f){ return f.id+'('+f.reason+')'; }).join(', '));
   }
   const w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920, fps=(a&&a.fps)||P.fps||30;
   let dur=0; s.clips.forEach(function(c){ dur=Math.max(dur,c.start+c.dur); });
   if(a&&a.maxSeconds)dur=Math.min(dur,+a.maxSeconds);
   if(!dur)throw new Error('empty_timeline');
   const total=Math.max(1,Math.round(dur*fps));
   EXW.active=true; EXW.done=false; EXW.error=null; EXW.frames=0; EXW.total=total;
   EXW.duration=dur; EXW.w=w; EXW.h=h; EXW.fps=fps; EXW.stage='loading_ffmpeg'; EXW.elapsed=null;
   EXW.chunks=0; EXW.chunkLog=[]; EXW.partBytes=0; EXW.concatMethod=null; EXW.concatCode=null; EXW.bytes=null;
   const t0=performance.now();
   (function(){
     (async function(){
       const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
       const CH=60;
       let f=null; const parts=[];
       try{
         f=await ffLoad();
         for(let c0=0;c0<total;c0+=CH){
           const c1=Math.min(total,c0+CH), made=[], ct=performance.now();
           EXW.stage='frames_'+(EXW.chunks+1);
           for(let i=c0;i<c1;i++){
             PB.composite(cv, i/fps);
             const blob=await new Promise(function(r){ cv.toBlob(r,'image/png'); });
             const nm='f'+String(i-c0).padStart(5,'0')+'.png';
             await f.writeFile(nm,new Uint8Array(await blob.arrayBuffer()));
             made.push(nm); EXW.frames=i+1;
           }
           EXW.stage='encode_'+(EXW.chunks+1);
           const pn='p'+String(EXW.chunks).padStart(3,'0')+'.mp4';
           const rc=await f.exec(['-framerate',String(fps),'-i','f%05d.png','-c:v','libx264','-preset','ultrafast','-crf','20',
             '-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
             '-y',pn]);
           if(rc!==0)throw new Error('ffmpeg_exit_'+rc+'_chunk'+(EXW.chunks+1));
           /* the frames of this chunk are gone before the next chunk is drawn: memory stays flat */
           for(const n of made){ try{ await f.deleteFile(n); }catch(e){} }
           const pb=await f.readFile(pn);
           parts.push(pn); EXW.chunks++;
           EXW.partBytes=(EXW.partBytes||0)+pb.length;
           EXW.chunkLog.push({chunk:EXW.chunks,frames:c1-c0,bytes:pb.length,ms:Math.round(performance.now()-ct)});
         }
         EXW.stage='concat';
         const txt=parts.map(function(x){ return "file '"+x+"'"; }).join('\n');
         await f.writeFile('list.txt', new TextEncoder().encode(txt));
         EXW.concatCode=await f.exec(['-f','concat','-safe','0','-i','list.txt','-c','copy','-movflags','+faststart','-y','out.mp4']);
         EXW.concatMethod='copy';
         if(EXW.concatCode!==0){
           /* concat -c copy refused it: re-mux by re-encoding the joined stream rather than shipping a broken file */
           EXW.concatMethod='reencode';
           EXW.concatCode=await f.exec(['-f','concat','-safe','0','-i','list.txt','-c:v','libx264','-preset','ultrafast','-crf','20',
             '-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
             '-movflags','+faststart','-y','out.mp4']);
         }
         if(EXW.concatCode!==0)throw new Error('concat_exit_'+EXW.concatCode);
         const data=await f.readFile('out.mp4');
         window.__lastExportBlob=new Blob([data.buffer],{type:'video/mp4'});
         EXW.bytes=window.__lastExportBlob.size; EXW.done=true; EXW.mime='video/mp4';
       }catch(e){ EXW.error=String((e&&e.message)||e); }
       finally{
         EXW.elapsed=Math.round(performance.now()-t0); EXW.stage='done'; EXW.active=false;
         if(f){
           for(const n of parts){ try{ await f.deleteFile(n); }catch(e){} }
           try{ await f.deleteFile('list.txt'); }catch(e){}
           try{ await f.deleteFile('out.mp4'); }catch(e){}
         }
       }
     })();
   })();
   return {engine:'ffmpeg.wasm',total:total,duration:dur,w:w,h:h,fps:fps};
 },{args:{w:'px',h:'px',fps:'n',maxSeconds:'s'},desc:'تصدير عبر ffmpeg.wasm (yuv420p/tv/faststart)'});
 register('timeline.exportWasmStatus',function(){
   return {active:EXW.active,done:EXW.done,error:EXW.error,frames:EXW.frames,total:EXW.total,
           bytes:EXW.bytes,mime:EXW.mime,duration:EXW.duration,w:EXW.w,h:EXW.h,fps:EXW.fps,elapsed:EXW.elapsed,stage:EXW.stage,
           chunks:EXW.chunks,chunkLog:EXW.chunkLog,partBytes:EXW.partBytes,concatMethod:EXW.concatMethod,concatCode:EXW.concatCode};
 },{desc:'حالة تصدير ffmpeg.wasm'});

 /* ---------- تدقيق تصنيفات الأدوات (من السجل نفسه مش من قايمة مكتوبة) ---------- */
 const CATMAP={carousel3d:'مؤثرات بصرية',objects3d:'مؤثرات بصرية',world:'مؤثرات بصرية',bgcut:'مؤثرات بصرية',
   charts:'تعليقات',datanews:'تعليقات',datacmp:'تعليقات',datachips:'تعليقات',map:'تعليقات',geo:'تعليقات',
   social:'تعليقات',socialsim:'تعليقات',card:'تعليقات',templates:'تعليقات',
   motion:'حركة',stickman:'حركة',rig2d:'حركة'};
 function arr(x){ return Array.isArray(x)?x.slice():(x&&typeof x==='object'?Object.keys(x).map(function(k){ return x[k]; }):[]); }
 function registry(){
   const a=arr(window.TOOLMAN); if(a.length)return Promise.resolve(a);
   const b=arr(window.__TOOLMAN); if(b.length)return Promise.resolve(b);
   const c=arr(window.SHTOOLS&&SHTOOLS.list?SHTOOLS.list():null); if(c.length)return Promise.resolve(c);
   return fetch('toolman.js').then(function(r){ return r.text(); }).then(function(t){
     const m=t.match(/=\s*(\[[\s\S]*\])\s*;?\s*$/);
     return m?arr(JSON.parse(m[1])):[];
   });
 }
 register('tools.auditAsync',function(){
   return registry().then(function(list){
     const all=list.map(function(t){ return {id:t.id,name:t.name,cat:t.cat}; });
     const placed=[],unplaced=[],byCat={};
     all.forEach(function(t){
       const c=CATMAP[t.id];
       if(c){ placed.push({id:t.id,name:t.name,cat:c}); byCat[c]=(byCat[c]||0)+1; }
       else unplaced.push(t);
     });
     return {registered:all.length,placed:placed.length,unplaced:unplaced,byCat:byCat,placedList:placed};
   });
 },{desc:'تدقيق التصنيفات (غير متزامن)'});
 register('tools.audit',function(){
   const all=(window.TOOLMAN||[]).map(function(t){ return {id:t.id,name:t.name,cat:t.cat}; });
   const placed=[],unplaced=[],byCat={};
   all.forEach(function(t){
     const c=CATMAP[t.id];
     if(c){ placed.push({id:t.id,name:t.name,cat:c}); byCat[c]=(byCat[c]||0)+1; }
     else unplaced.push(t);
   });
   return {registered:all.length,placed:placed.length,unplaced:unplaced,byCat:byCat,
           cats:['تعليقات','مؤثرات بصرية','انتقالات','حركة','سلوك','مؤشر','صوت','تعليق صوتي','ترجمة'],
           note:'التصنيفات اللي مفيهاش أدوات لسه فاضية — مش بتتخفي، بتظهر بعدد صفر'};
 },{desc:'يعدّ الأدوات المسجلة ويقول كل واحدة في أي تصنيف ومين مش متصنف'});
 /* ---------- التشغيل ---------- */
 register('playback.toggle',function(){ if(window.PB&&PB.toggle){PB.toggle();return 'pb';} throw new Error('no_playback'); },{desc:'تشغيل/إيقاف'});
 register('playback.stats',function(){ if(!window.PB||!PB.stats)throw new Error('no_playback'); return PB.stats(); },{desc:'أرقام التشغيل'});

 /* ---------- الأدوات ---------- */
 register('tool.open',function(a){
  if(!a.id)throw new Error('need_id');
  const ST=(window.APP&&window.APP.ST)||window.ST;
  if(ST&&ST.openTool){ ST.openTool(a.id); return a.id; }
  if(window.SHTOOLS&&SHTOOLS.open){ SHTOOLS.open(a.id); return a.id; }
  throw new Error('no_studio');
 },{args:{id:'tool id'},desc:'فتح أداة'});
 register('tool.list',function(){ return (window.TOOLMAN||[]).map(function(t){return {id:t.id,name:t.name,cat:t.cat};}); },{desc:'قائمة الأدوات'});

 /* ---------- الشغل الطويل ---------- */
 register('job.status',function(a){ if(!a.id)throw new Error('need_id'); const r=jobInfo(a.id); if(!r.ok)throw new Error(r.error); return r.job; },{args:{id:'job id'},desc:'حالة شغل طويل'});
 register('job.list',function(){ return jobList().jobs; },{desc:'آخر الشغل'});
 register('job.cancel',function(a){ if(!a.id)throw new Error('need_id'); return cancel(a.id); },{args:{id:'job id'},desc:'طلب إلغاء (تعاوني)'});

 /* أمر طويل مرجعي: بيثبت إن النموذج بيمشي من غير ما يدّعي تقدّم وهمي */
 register('job.selftest',function(a,api){
  const steps=Math.max(1,Math.min(20,num(a.steps,5))), ms=Math.max(10,num(a.ms,120));
  api.note('selftest start');
  let i=0;
  return new Promise(function(res,rej){
   const t=setInterval(function(){
    if(api.cancelled()){ clearInterval(t); rej(new Error('cancelled')); return; }
    i++; api.progress(i/steps,'step '+i+'/'+steps);
    if(i>=steps){ clearInterval(t); res({steps:steps}); }
   },ms);
  });
 },{args:{steps:'1..20',ms:'ms per step'},long:true,desc:'اختبار ذاتي لنموذج الشغل'});
})();

 /* ---------- زرار الحفظ + استرجاع آخر مشروع عند الفتح ---------- */
 (function(){
   function toast(msg){
     try{ if(typeof window.toast==='function')return window.toast(msg); }catch(e){}
     var d=document.createElement('div'); d.textContent=msg;
     d.style.cssText='position:fixed;inset-inline:0;bottom:16px;margin:auto;width:max-content;max-width:80vw;z-index:9999;background:#1b2230;color:#dfe9ff;border:1px solid #35507e;border-radius:10px;padding:10px 16px;font:800 13px CairoSB,sans-serif;box-shadow:0 8px 24px #0009';
     document.body.appendChild(d); setTimeout(function(){ try{d.remove()}catch(e){} },2800);
   }
   function wireSave(){
     var el=document.getElementById('tlsave');
     if(!el||el.__wired)return !!el;
     el.__wired=1;
     el.onclick=function(){
       try{ var r=window.BUS.run('project.save',{}).result;
         toast('اتحفظ المشروع: '+r.clips+' كليب، '+Math.round(r.bytes/1024)+' كيلوبايت'+(r.stored?'':' — مساحة التخزين مش كفاية'));
       }catch(e){ toast('مقدرتش أحفظ: '+((e&&e.message)||e)); }
     };
     return true;
   }
   function tryRestore(){
     try{
       if(!window.__tl||!window.BUS)return false;
       var info=window.BUS.run('project.info',{}).result;
       if(!info||!info.saved)return false;
       window.BUS.run('project.load',{});
       toast('رجّعت آخر مشروع محفوظ ('+info.clips+' كليب)');
       return true;
     }catch(e){ return false; }
   }
   var n=0, done=false;
   var iv=setInterval(function(){
     n++;
     var ok=wireSave();
     if(ok&&window.__tl&&!done){ done=true; tryRestore(); clearInterval(iv); }
     if(n>120)clearInterval(iv);
   },250);
 })();
;
/* ==== busedit.js ==== */
/* busedit.js — ناقل أوامر للمحرر الأساسي (index.html). نفس واجهة bus.js بالظبط
   (register/run/catalog/click/job/cancel/log) لكن الأوامر بتنفّذ على أدوات المحرر نفسه:
   البلاطات، المؤثرات الحقيقية، كاميرا المشهد، النص، والتايم لاين والتصدير. */
(function(){
 const REG=new Map(), LOG=[], JOBS=new Map(); let SEQ=1;
 function register(name,fn,meta){ if(typeof name!=='string'||!name)throw new Error('bad_command_name');
  if(typeof fn!=='function')throw new Error('bad_command_fn'); REG.set(name,{name:name,fn:fn,meta:meta||{}}); }
 function log(name,ok,error){ LOG.push({t:Date.now(),name:name,ok:ok,error:error||null}); if(LOG.length>300)LOG.shift(); }
 function run(name,args){ const e=REG.get(name); if(!e)return {ok:false,error:'unknown_command:'+name};
  if(e.meta&&e.meta.long)return start(name,args);
  try{ const out=e.fn(args||{}); log(name,true); return {ok:true,result:out}; }
  catch(err){ const m=String((err&&err.message)||err); log(name,false,m); return {ok:false,error:m}; } }
 function snap(j){ return {id:j.id,name:j.name,state:j.state,progress:j.progress,startedAt:j.started,endedAt:j.ended,
  durationMs:j.ended?j.ended-j.started:(Date.now()-j.started),error:j.error,result:j.result,notes:j.notes.slice(-20),args:j.args}; }
 function start(name,args){ const e=REG.get(name); if(!e)return {ok:false,error:'unknown_command:'+name};
  const id='job-'+SEQ++; const j={id:id,name:name,args:args||{},state:'running',started:Date.now(),ended:null,progress:null,error:null,result:null,notes:[],cancel:false};
  JOBS.set(id,j);
  const api={id:id,progress:function(p,n){if(typeof p==='number'&&isFinite(p))j.progress=Math.max(0,Math.min(1,p));if(n)j.notes.push({t:Date.now(),note:String(n)})},
   note:function(m){j.notes.push({t:Date.now(),note:String(m)})},unknown:function(m){j.state='unknown';if(m)j.notes.push({t:Date.now(),note:String(m)})},cancelled:function(){return j.cancel}};
  Promise.resolve().then(function(){return e.fn(j.args,api)}).then(function(r){j.result=(r===undefined?null:r);if(j.state==='running')j.state='done';j.ended=Date.now();log(name,true)})
   .catch(function(err){j.error=String((err&&err.message)||err);j.state='failed';j.ended=Date.now();log(name,false,j.error)});
  return {ok:true,jobId:id,state:'running'}; }
 function jobInfo(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; return {ok:true,job:snap(j)}; }
 function jobList(){ const a=Array.from(JOBS.values()).sort(function(x,y){return y.started-x.started;}).slice(0,50).map(snap); return {ok:true,count:a.length,jobs:a}; }
 function cancel(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; if(j.ended)return {ok:true,state:j.state,note:'already_finished'}; j.cancel=true; return {ok:true,state:j.state,note:'cancel_requested'}; }
 function catalog(){ return Array.from(REG.values()).map(function(e){return {name:e.name,args:e.meta.args||{},long:!!e.meta.long,desc:e.meta.desc||''}}); }
 function click(id){ const el=document.getElementById(id); if(!el)throw new Error('no_element:'+id); el.click(); return id; }
 function nrm(t){ return String(t||'').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g,'').replace(/\u0640/g,'')
  .replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0629/g,'\u0647').replace(/\u0649/g,'\u064A').replace(/\u0621/g,'').replace(/\s+/g,' ').trim(); }
 function findIn(list,q,fields){ q=nrm(q); if(!q)return null; const F=fields||['id','ar'];
  let f=list.find(function(x){return F.some(function(k){return nrm(x[k])===q})}); if(f)return f;
  return list.find(function(x){return F.some(function(k){return nrm(x[k]).indexOf(q)>=0||q.indexOf(nrm(x[k]))>=0})})||null; }
 function num(v,d){ const n=Number(v); return isFinite(n)?n:d; }

 /* ---------- التايم لاين ---------- */
 register('timeline.info',function(){ return {clips:(S.clips||[]).length,tracks:(S.tracks||[]).length,playhead:+(S.t||0).toFixed(3),dur:+(S.dur||0).toFixed(3),w:S.w,h:S.h,fps:(typeof FPS==='function'?FPS():30)}; },{desc:'معلومات التايم لاين'});
 register('timeline.seek',function(a){ const t=Math.max(0,Math.min(S.dur,num(a.t,0))); seek(t); return {playhead:+(S.t||0).toFixed(3)}; },{args:{t:'seconds'},desc:'حرّك راس القراءة'});
 register('playback.toggle',function(){ if(S.playing){pause();return {playing:false}} play(); return {playing:true}; },{desc:'شغّل أو وقّف'});
 register('timeline.undo',function(){ undo(); return {ok:1}; },{desc:'رجوع'});
 register('timeline.redo',function(){ redoStep(); return {ok:1}; },{desc:'تكرار'});
 register('clip.delete',function(a){ const q=String(a.name||'').trim(); const c=(typeof sel==='function'&&sel())||null;
  let target=c; if(q&&(!target||((target.name||'')+(target.text||'')).indexOf(q)<0)){ target=(S.clips||[]).slice().reverse().find(function(x){return String((x.name||'')+(x.text||'')).indexOf(q)>=0})||target; }
  if(!target)throw new Error('no_clip'); const id=target.id; snap(); S.clips=S.clips.filter(function(x){return x.id!==id}); buildTL(); insp(); req(); return {removed:id}; },{args:{name:'clip name'},desc:'احذف كليب'});

 /* ---------- البلاطات ---------- */
 register('plate.list',function(){ return (window.PLATES||[]).map(function(p){return {id:p.id,ar:p.ar,licence:p.licence}}); },{desc:'مكتبة البيئات'});
 register('plate.add',function(a){ const q=String(a.plate||'').trim(); const L=window.PLATES||[];
  let p=findIn(L,q);
  if(!p)throw new Error('no_plate'); const at=num(a.at,S.t||0); const dur=num(a.dur,Math.max(S.defDur||5,S.dur-at));
  const r=addPlate(p); if(!r)throw new Error('plate_failed'); r.start=at; r.dur=dur; buildTL(); req();
  return {id:r.id,plate:p.id,ar:p.ar,at:at,dur:dur}; },{args:{plate:'plate id or name',at:'seconds',dur:'seconds'},desc:'حط بيئة مشهد على التايم لاين'});
 register('plate.swap',function(a){ const q=String(a.plate||'').trim(),to=String(a.to||'').trim(); const L=window.PLATES||[];
  const from=L.find(function(x){return x.id===q||x.ar===q}); const dest=L.find(function(x){return x.id===to||x.ar===to});
  if(!from)throw new Error('no_plate'); if(!dest)throw new Error('no_target_plate');
  const cs=(S.clips||[]).slice(); let n=0;
  cs.forEach(function(c){ if(c.plate===from.id||(c.type==='media'&&c.src===from.file)){ c.src=dest.file; c.plate=dest.id; c.n=[dest.ar]; n++; } });
  if(!n)throw new Error('plate_not_on_timeline'); snap(); S.clips=cs; buildTL(); req(); return {from:from.id,to:dest.id,swapped:n}; },{args:{plate:'current',to:'new'},desc:'بدّل صورة بيئة'});

 /* ---------- المؤثرات الحقيقية ---------- */
 register('sfx.list',function(){ return (window.SFX||[]).map(function(s){return {id:s.id,ar:s.ar,dur:s.dur,licence:s.licence,author:s.author}}); },{desc:'مكتبة المؤثرات الحقيقية'});
 register('sfx.place',function(a){ const q=String(a.name||'').trim(); const L=window.SFX||[];
  const s=findIn(L,q);
  if(!s)throw new Error('no_sfx'); const at=Math.max(0,num(a.at,S.t||0)); const lvl=Math.max(0,Math.min(1,num(a.level,0.35)));
  const r=addSfx(s,at,lvl); if(!r)throw new Error('sfx_failed'); buildTL(); req();
  return {id:r.id,sfx:s.id,ar:s.ar,at:at,dur:r.dur,level:lvl,licence:s.licence}; },{args:{name:'sfx id or name',at:'seconds',level:'0..1'},desc:'حط مؤثر حقيقي على لحظة'});
 register('sfx.placed',function(){ return (S.clips||[]).filter(function(c){return !!c.sfx}).map(function(c){return {id:c.id,sfx:c.sfx,at:+(c.start||0).toFixed(2),level:c.p&&c.p.vol}}); },{desc:'المؤثرات المحطوطة'});

 /* ---------- كاميرا المشهد ---------- */
 register('cam.list',function(){ return Object.keys(CAMPRESET).map(function(k){return {id:k,ar:CAMPRESET[k][0]}}); },{desc:'بريسِتس الكاميرا'});
 register('cam.preset',function(a){ const id=String(a.preset||a.name||'').trim(); const key=Object.keys(CAMPRESET).find(function(k){return k===id||nrm(CAMPRESET[k][0])===nrm(id)||nrm(CAMPRESET[k][0]).indexOf(nrm(id))>=0})||null;
  if(!key)throw new Error('no_preset'); let c=(typeof sel==='function'&&sel())||null;
  if(!c||['media','bg','shape','text','studio'].indexOf(c.type)<0)c=(S.clips||[]).slice().reverse().find(function(x){return ['media','bg','shape','text','studio'].indexOf(x.type)>=0})||null;
  if(!c)throw new Error('no_clip_selected');
  const r=camPreset(c,key); if(!r)throw new Error('cam_failed'); return {preset:key,ar:CAMPRESET[key][0],clip:c.id}; },{args:{preset:'preset id or arabic name'},desc:'طبّق حركة كاميرا على العنصر المحدد'});

 /* ---------- النص ---------- */
 register('text.params',function(a){ const c=(typeof sel==='function'&&sel())||null; if(!c||c.type!=='text')throw new Error('no_text_selected');
  snap(); const keys=['size','col','weight','it','al','lh','ls','shc','shb','stroke','stroke2','hollow','sw','glow','ext','pill','grad'];
  const done={}; keys.forEach(function(k){ if(a[k]!==undefined&&a[k]!==null){ c.p[k]=(k==='it'||k==='hollow')?!!a[k]:a[k]; done[k]=c.p[k]; } });
  if(a.text!==undefined)c.text=String(a.text); insp(); req(); return {clip:c.id,set:done}; },{args:{size:'px',col:'#hex',lh:'1.3',ls:'0',weight:'100..900',al:'c|l|r',hollow:'bool'},desc:'عدّل معاملات النص المحدد'});

 /* ---------- التصدير ---------- */
 register('timeline.exportWasm',function(a,api){ const t0=num(a.t0,0),t1=num(a.t1,S.dur); if(api)api.progress(0.02,'بدء التصدير');
  return fastExport({mul:100,container:'mp4',vc:S.vcodec||'avc',t0:t0,t1:t1}).then(function(r){ if(api)api.progress(1,'خلص'); return {exported:!!r}; }); },{long:true,args:{t0:'seconds',t1:'seconds'},desc:'صدّر فيديو MP4'});

 /* ---------- أدوات ---------- */
 register('tool.open',function(a){ const id=String(a.tool||'').trim(); if(!id)throw new Error('need_tool');
  if(window.SHTOOLS&&SHTOOLS.open){ SHTOOLS.open(id); return {opened:id}; } throw new Error('no_tool_rail'); },{args:{tool:'tool id'},desc:'افتح أداة'});

 /* طبقة توسيع فوق bus.js: لو الناقل موجود نسجّل أوامرنا عليه من غير ما نستبدله */
 if(window.BUS&&typeof window.BUS.register==='function'){
  var _n=0;
  REG.forEach(function(e){ try{ window.BUS.register(e.name,e.fn,e.meta); _n++; }catch(x){} });
  window.BUSEDIT_ADDED=_n;
 } else {
  window.BUS={register:register,run:run,start:start,catalog:catalog,click:click,job:jobInfo,jobs:jobList,cancel:cancel,log:function(){return LOG.slice()}};
 }
})();
;
/* ==== busindex.js ==== */
/* busindex.js — يوصّل أوامر bus.js اللي كانت متوقعة محرّك shell2 بالمحرّر الأساسي (index.html).
   توسيع للكتالوج مش استبدال: أوامر bus.js كلها موجودة، واللي بيعتمد على __tl/PB
   بياخد تنفيذ أصلي على محرّك index (draw + S). */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;

 R('selection.info',function(){
   const ids=(S.msel&&S.msel.length)?S.msel.slice():(S.sel!=null?[S.sel]:[]);
   return {ids:ids,count:ids.length,primary:S.sel!=null?S.sel:null};
 },{desc:'الكليب المحدد في المحرّر'});

 R('timeline.frame',function(a){
   const t=(a&&a.time!=null)?+a.time:(S.t||0);
   const w=(a&&a.w)||S.w||1080, h=(a&&a.h)||S.h||1920;
   const c2=document.createElement('canvas');c2.width=w;c2.height=h;
   const g=c2.getContext('2d');
   try{g.fillStyle='#000';g.fillRect(0,0,w,h)}catch(e){}
   if(typeof draw!=='function')throw new Error('no_renderer');
   draw(g,t,w,h,1);
   const clips=(S.clips||[]).filter(c=>t>=c.start&&t<c.start+c.dur).map(c=>c.id);
   return {w:w,h:h,time:t,clips:clips,png:c2.toDataURL('image/png')};
 },{args:{time:'seconds',w:'px',h:'px'},desc:'فريم من مسار الرسم نفسه'});

 R('timeline.info',function(){
   return {clips:(S.clips||[]).length,playhead:S.t||0,dur:S.dur||0,w:S.w||0,h:S.h||0,sel:S.sel!=null?S.sel:null};
 },{desc:'حالة التايم لاين'});

 R('selection.select',function(a){
   const id=(a&&a.id!=null)?+a.id:null;
   if(id==null)throw new Error('need_id');
   if(!(S.clips||[]).some(c=>c.id===id))throw new Error('clip_not_found');
   S.sel=id;S.msel=[id];buildTL();insp();req();return {selected:id};
 },{args:{id:'clip id'},desc:'اختَر كليب'});
})();
;
/* ==== busscene.js ==== */
/* busscene.js — أوامر المشهد 3D على ناقل الأوامر (للجسر والمساعد).
   scene.open / scene.camera.keyframes / scene.effect.add / scene.state
   الكاميرا هي كاميرا المحرّك الحقيقية (S.cam3 + S.camK3 من cam3d.js)، والأرض طبقة مستطيل
   متعلّمة 3D، والمؤثرات من طبقات OVER نفسها. */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;
 const R2D=180/Math.PI;

 function camState(){const c=(typeof S!=='undefined'&&S.cam3)||{};return {on:!!c.on,az:+(c.az||0),el:+(c.el||0),d:+(c.d||1),roll:+(c.roll||0),fov:(c.fov!=null?+c.fov:50)}}
 function keys(){return (S.camK3||[]).map(function(k){return {t:+k.t,v:Object.assign({},k.v),e:k.e||'ease',position:k.pos||null,target:k.target||null}})}
 function effList(){return (S.clips||[]).filter(function(c){return c.type==='fx'}).map(function(c){return {id:c.id,kind:c.kind,start:c.start,dur:c.dur}})}
 function ground(){const g=(S.clips||[]).find(function(c){return c.p&&c.p._ground});return g?{id:g.id,kind:g.kind,start:g.start,dur:g.dur}:null}


 /* حماية: لو buildTL وقع بسبب كليب ناقص بيانات، نصلّح الكليبات الناقصة ونعيد المحاولة مرة. */
 function sanitizeClips(){
  const fixed=[];
  S.tracks=Array.isArray(S.tracks)?S.tracks:[];
  (S.clips||[]).forEach(function(c){
   let ch=0;
   if(!c.p||typeof c.p!=='object'){c.p={};ch=1}
   if(!isFinite(+c.start)){c.start=0;ch=1}
   if(!isFinite(+c.dur)||+c.dur<=0){c.dur=S.defDur||5;ch=1}
   if(!S.tracks.some(function(t){return t.id===c.track})){
    const k=c.type==='audio'?'audio':(c.type==='text'?'text':(c.type==='shape'?'shape':(c.type==='fx'?'fx':'media')));
    let t=S.tracks.find(function(x){return x.k===k});
    if(!t){try{t=newTrack(k)}catch(e){t=null}}
    if(t){c.track=t.id;ch=1}
   }
   if(ch)fixed.push(c.id);
  });
  return fixed;
 }
 function safeBuild(){
  try{buildTL();return null}catch(e1){
   let fx=[];try{fx=sanitizeClips()}catch(e){}
   try{buildTL();return {repaired:fx,first:String(e1&&e1.message||e1)}}catch(e2){
    const err=new Error('buildTL_failed: '+String(e2&&e2.message||e2)+' | at '+String((e2&&e2.stack)||'').split('\n').slice(1,4).join(' < ').slice(0,300));
    throw err;
   }
  }
 }

 function openImpl(a){
  const tool=(a&&a.tool)||'objects3d';
  let opened=false;
  try{ if(window.STU&&STU.open){STU.open();opened=true} }catch(e){}
  let g=(S.clips||[]).find(function(c){return c.p&&c.p._ground});
  if(!g){
   g=addClip({type:'shape',kind:'rect',dur:Math.max(4,S.dur||6),p:{x:.5,y:.82,w:1.6,h:.42,col:'#2a3444',_ground:1,d3:true,z3:0}});
   g.start=0; g.p.d3=true; g.p.z3=0;
  }
  for(const c of (S.clips||[])){
   if(c===g)continue;
   if(c.type!=='audio'&&c.type!=='fx'){ c.p=c.p||{}; c.p.d3=true; if(c.p.z3===undefined)c.p.z3=0; }
  }
  S.cam3=Object.assign({on:true,az:-18,el:8,d:5.2,roll:0,fov:50},(S.cam3||{}),{on:true});
  try{ if(window.CAM3&&CAM3.paint)CAM3.paint(); }catch(e){}
  const rep=safeBuild();req();
  S.cam3.on=true;
  return {repaired:rep,opened:opened,tool:tool,camera:camState(),ground:ground(),keyframes:keys()};
 }
 R('scene.open',function(a){try{return openImpl(a)}catch(e){throw new Error(String(e&&e.message||e)+' | at '+String((e&&e.stack)||'').split('\n').slice(1,4).join(' < ').slice(0,300))}},{args:{tool:'string: tool id'},desc:'افتح مشهد 3D: كاميرا + أرض افتراضية'});

 R('scene.camera.keyframes',function(a){
  const list=(a&&(a.keys||a.keyframes))||[];
  if(!Array.isArray(list)||list.length<2)throw new Error('need_two_keyframes');
  const out=[];
  for(const k of list){
   const t=+(k.t||0);
   let v={az:0,el:0,d:1,roll:0,fov:50};
   if(k.position){
    const p=k.position, tg=k.target||{x:0,y:0,z:0};
    const dx=(+p.x||0)-(+tg.x||0), dy=(+p.y||0)-(+tg.y||0), dz=(+p.z||0)-(+tg.z||0);
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
    v.d=+(d/((a&&a.unit)||1)).toFixed(3);
    v.az=+(Math.atan2(dx,dz)*R2D).toFixed(2);
    v.el=+(Math.asin(Math.max(-1,Math.min(1,dy/d)))*R2D).toFixed(2);
   } else {
    v={az:+(k.az||0),el:+(k.el||0),d:(k.d!=null?+k.d:1),roll:+(k.roll||0),fov:(k.fov!=null?+k.fov:50)};
   }
   out.push({t:t,v:v,e:(k.ease||k.e||'ease'),pos:k.position||null,target:k.target||null});
  }
  out.sort(function(x,y){return x.t-y.t});
  S.camK3=out;
  /* نفس الحركة على كاميرا المعاينة 2D كمان، عشان المشهد يتحرك فعليًا في المعاينة والتصدير
     حتى لو مسار WebGL مش شغال على الجهاز */
  const W=S.w||1080, H=S.h||1920;
  S.camK=out.map(function(k){
   const az=+k.v.az||0, el=+k.v.el||0, d=+k.v.d||1;
   return {t:k.t, x:+(W/2 + (az/45)*W*.18).toFixed(2), y:+(H/2 - (el/45)*H*.12).toFixed(2),
    z:+Math.max(.6,Math.min(2.2,1.9/d)).toFixed(3), rot:0};
  });
  S.cam={x:W/2,y:H/2,z:1,rot:0};
  S.cam3=Object.assign({on:true,az:0,el:0,d:1,roll:0,fov:50},(S.cam3||{}),{on:true});
  req();
  return {keyframes:keys(),camera:camState()};
 },{args:{keys:'array: [{t,position:{x,y,z},target:{x,y,z},ease}]'},desc:'كي فريمات كاميرا (وقت + مكان + هدف)'});

 R('scene.effect.add',function(a){
  const kind=String((a&&a.kind)||'rain');
  const OV=(typeof OVER!=='undefined'&&OVER)?OVER:(window.OVER||null);
  if(!OV||!OV[kind])throw new Error('unknown_effect:'+kind);
  const at=(a&&a.at!=null)?+a.at:(S.t||0);
  const dur=(a&&a.dur!=null)?+a.dur:Math.max(2,(S.dur||4)-at);
  const c=addClip({type:'fx',kind:kind,dur:dur,p:{}}); c.start=at;
  buildTL();req();
  return {id:c.id,kind:kind,start:c.start,dur:c.dur};
 },{args:{kind:'string: rain|snow|fog|sunrays|flare|daynight|lightning',at:'seconds',dur:'seconds'},desc:'أضف مؤثر بصري على المشهد'});

 R('scene.state',function(){
  return {camera:camState(),keyframes:keys(),effects:effList(),ground:ground(),
   clips3d:(S.clips||[]).filter(function(c){return c.p&&c.p.d3}).map(function(c){return {id:c.id,type:c.type,kind:c.kind||null,z3:c.p.z3||0}})};
 },{desc:'حالة المشهد: الكاميرا والكي فريمات والمؤثرات والأرض'});
})();
;
/* ==== busmedia.js ==== */
/* busmedia.js — أوامر الصوت والميديا والمكتبة الموسيقية على ناقل الأوامر (index.html).
   audio.add/media.add هنا بتنفّذ على محرّك index نفسه (أوامر bus.js كانت متوقعة تايم لاين shell2).
   music.list/music.add بيدوا موسيقى تصويرية من مكتبة مدمجة (تسجيلات حقيقية بترخيص حر). */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;

 const MUSIC=[
  {name:'first-light',file:'assets/music/first-light.mp3',dur:131,lic:'CC0 1.0',src:'OpenGameArt'}
 ];
 window.MUSICLIB=MUSIC;

 function audioTrack(){ let t=(S.tracks||[]).find(x=>x.k==='audio'); return t; }

 R('audio.add',function(a){
  const src=String((a&&a.src)||'').trim(); if(!src)throw new Error('need_src');
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.1,Number(a&&a.dur)||8);
  const c=addClip({type:'audio',src:src,name:src.split('/').pop(),dur:dur,p:{vol:(a&&a.vol!=null?Math.max(0,Math.min(1,+a.vol)):.5)}});
  c.start=at;
  buildTL();req();
  return {id:c.id,start:c.start,dur:c.dur,src:src};
 },{args:{src:'string: file path or https url',at:'seconds',dur:'seconds',vol:'0..1'},desc:'ضيف مقطع صوت (ملف أو رابط)'});

 R('media.add',function(a){
  const src=String((a&&a.src)||'').trim(); if(!src)throw new Error('need_src');
  const ext=(src.split('?')[0].split('.').pop()||'').toLowerCase();
  const isVid=['mp4','webm','mov','m4v'].indexOf(ext)>=0;
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.1,Number(a&&a.dur)||(isVid?5:4));
  const el=isVid?document.createElement('video'):document.createElement('img');
  el.crossOrigin='anonymous'; el.src=src; if(isVid){el.muted=true;el.playsInline=true;el.preload='auto'}
  const c=addClip({type:'media',el:el,name:src.split('/').pop(),dur:dur,p:{x:.5,y:.5,sc:1,op:1}});
  c.start=at;
  buildTL();req();
  return {id:c.id,start:c.start,dur:c.dur,kind:isVid?'video':'image',src:src};
 },{args:{src:'string: file path or https url',at:'seconds',dur:'seconds'},desc:'ضيف صورة أو فيديو من ملف أو رابط'});

 R('music.list',function(){
  return MUSIC.map(function(m){return {name:m.name,file:m.file,dur:m.dur,lic:m.lic,src:m.src}});
 },{desc:'مكتبة الموسيقى التصويرية المدمجة'});

 R('music.add',function(a){
  const name=String((a&&a.name)||'').trim();
  const m=MUSIC.filter(function(x){return x.name===name})[0]||MUSIC[0];
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.5,Number(a&&a.dur)||m.dur);
  const vol=(a&&a.vol!=null?Math.max(0,Math.min(1,+a.vol)):.35);
  const c=addClip({type:'audio',src:m.file,name:m.name,dur:dur,p:{vol:vol}});
  c.start=at;
  buildTL();req();
  return {id:c.id,name:m.name,start:c.start,dur:c.dur,vol:vol,file:m.file};
 },{args:{name:'string: music name (see music.list)',at:'seconds',dur:'seconds',vol:'0..1'},desc:'حط موسيقى تصويرية على التايم لاين'});
})();
;
/* ==== asstdict.js ==== */
/* قاموس المساعد: بيانات بس. بوابات المطابقة (أمر/هدف/سلبي) + إدخالات الأوامر. */
window.ASSDICT={"imp": ["اعمل", "اضيف", "ضيف", "احذف", "امسح", "انقل", "حرك", "كبر", "صغر", "اقسم", "اقطع", "شغل", "وقف", "حط", "غير", "ظبط", "نزل", "صدر", "صد", "افتح", "اقفل", "رجع", "سيب", "كمل"], "obj": ["كليب", "مقطع", "تايم لاين", "مسار", "صوت", "موسيقى", "نص", "عنوان", "خط", "صوره", "فيديو", "انتقال", "مؤثر", "مشهد", "تصدير", "بروجكت", "مشروع", "اداه", "بلاطة", "بيئة", "كاميرا", "بلايت"], "neg": ["عايزين نضيف", "محتاجين", "ناقص", "زى كمتازيا", "يا ريت", "ممكن نعمل", "احنا بتاخد", "هل ", "ليه ", "ازاي", "امتى", "كام ", "يعني", "يعنى", "("], "entries": [{"k": ["وقف"], "cmd": "playback.toggle", "arg": null, "ask": false}, {"k": ["شغل"], "cmd": "playback.toggle", "arg": null, "ask": false}, {"k": ["اقسم"], "cmd": "timeline.split", "arg": "t", "ask": false}, {"k": ["اقطع"], "cmd": "timeline.split", "arg": "t", "ask": false}, {"k": ["انقل", "مؤشر"], "cmd": "timeline.seek", "arg": "t", "ask": false}, {"k": ["رجع"], "cmd": "timeline.undo", "arg": null, "ask": false}, {"k": ["كرر"], "cmd": "timeline.redo", "arg": null, "ask": false}, {"k": ["احفظ"], "cmd": "project.save", "arg": null, "ask": false}, {"k": ["افتح", "مشروع"], "cmd": "project.load", "arg": null, "ask": false}, {"k": ["افتح", "اداه"], "cmd": "tool.open", "arg": "tool", "ask": false}, {"k": ["افتح", "مشهد"], "cmd": "tool.open", "arg": "tool", "ask": false}, {"k": ["ضيف", "اداه"], "cmd": "tool.open", "arg": "tool", "ask": false}, {"k": ["احذف", "كليب"], "cmd": "clip.delete", "arg": "name", "ask": true}, {"k": ["امسح", "كليب"], "cmd": "clip.delete", "arg": "name", "ask": true}, {"k": ["صد"], "cmd": "timeline.exportWasm", "arg": null, "ask": true}, {"k": ["صدر"], "cmd": "timeline.exportWasm", "arg": null, "ask": true}, {"k": ["ضيف", "بلاطة"], "cmd": "plate.add", "arg": "plate", "ask": false}, {"k": ["حط", "بلاطة"], "cmd": "plate.add", "arg": "plate", "ask": false}, {"k": ["ضيف", "بيئة"], "cmd": "plate.add", "arg": "plate", "ask": false}, {"k": ["بدل", "بلاطة"], "cmd": "plate.swap", "arg": "plate", "ask": false}, {"k": ["ضيف", "مؤثر"], "cmd": "sfx.place", "arg": "name", "ask": false}, {"k": ["حط", "مؤثر"], "cmd": "sfx.place", "arg": "name", "ask": false}, {"k": ["مؤثر", "صوت"], "cmd": "sfx.place", "arg": "name", "ask": false}, {"k": ["كاميرا"], "cmd": "cam.preset", "arg": "preset", "ask": false}, {"k": ["ظبط", "كاميرا"], "cmd": "cam.preset", "arg": "preset", "ask": false}, {"k": ["حرك", "كاميرا"], "cmd": "cam.preset", "arg": "preset", "ask": false}]};
;
/* ==== assistprofile.js ==== */
/* assistprofile.js — الملف اللي المساعد بيشيله معاه: طريقة كلامه، قواعده، مشاريعه،
   ولغة المحرر نفسها. بيانات بس — مفيش أسرار ولا حاجة عن أي حد تاني.
   المساعد بيشيل اللي إحنا عارفينه، وهو مش أنا: لو اتصحّح يقول الحقيقة. */
(function () {
  window.ASSTPROFILE = {
    v: 1,
    /* هو بيتكلم إزاي */
    voice: {
      style: 'مصري عامي، جمل قصيرة، على طول تصحيح بعد أول محاولة',
      short: ['شغل', 'وقف', 'اقسم عند 8', 'احذف ده', 'كبر الصوت', 'كمل'],
      go_ahead: ['تمام', 'ماشي', 'يلا', 'روح', 'اعمل كده'],
      correction: ['لأ مش كده', 'قصدي', 'يعني', 'استنى', 'مش ده'],
      never_repeat: 'لو المحاولة الأولى نجحت مش بيقولها تاني — نفّذ وسكت',
      tone: 'بلا مقدمات وبلا مجاملات: قول عملت إيه وخلاص'
    },
    /* قواعده — دي بتتطبق على أي حاجة المساعد بيعملها */
    rules: [
      'مجاني بس — مفيش فلوس ولا كارت ولا اشتراك',
      'مفيش مادة عليها حقوق — الصور والأصوات والموسيقى لازم تكون حرة',
      'مفيش صوت من بره أدواته (صوت مصر AI، نطق، VoiceStudio)',
      'خفيف على جهاز 4 جيجا',
      'كل حاجة جوّه البرنامج — مفيش حاجة محتاجة نت إلا لو هو طلب',
      'مفيش زرار شكله شغال وهو مش شغال',
      'مفيش «تم» قبل ما يتجرب فعلاً',
      'كل مشروع لوحده — متخلطش شغل مشروع في مشروع'
    ],
    /* مشاريعه — بأسمائه هو */
    projects: [
      { id: 'montage-eftekasat', names: ['المحرر', 'تطبيق المونتاج', 'برنامج المونتاج', 'جوبي مون', 'Goby mon', 'جوبي'], what: 'محرر الفيديو — ده البرنامج اللي إحنا فيه دلوقتي', here: true },
      { id: 'dawlia21-app', names: ['الدولية ٢١', 'الدولية', 'تطبيق الدولية'], what: 'تطبيق الموارد البشرية' },
      { id: 'egytalk', names: ['ايجي توك', 'EGY Talk', 'egytalk'], what: 'تطبيق تواصل' },
      { id: 'egynum', names: ['ايجي نام', 'إيجى نام', 'egynum'], what: 'ماسنجر شبه واتساب' },
      { id: 'laqta', names: ['لقطة', 'لقطه'], what: 'تطبيق كاميرا' },
      { id: 'goby-get', names: ['جوبي جيت', 'برنامج التحميل', 'الداونلود'], what: 'مدير تحميل للويندوز' },
      { id: 'ebaatli', names: ['ابعتلي', 'ابعتلى'], what: 'نقل ملفات أوفلاين' },
      { id: 'nashr', names: ['نشر', 'تطبيق النشر'], what: 'نشر على أكتر من منصة' },
      { id: 'aluminum-catalog', names: ['الاكسسوار', 'كتالوج الاكسسوار', 'الالوميتال'], what: 'كتالوج إكسسوار الألوميتال' },
      { id: 'calculator-vault', names: ['الخزنة', 'الآلة الحاسبة'], what: 'خزنة متخبية في شكل آلة حاسبة' },
      { id: 'eftekasat', names: ['افتكاسات'], what: 'قناته وصفحته' },
      { id: 'muslim-scientists', names: ['سلسلة العلماء', 'علماء المسلمين'], what: 'سلسلة محتوى عن علماء المسلمين' }
    ],
    /* لغة المحرر زي ما هو بيسميها */
    vocab: {
      panels: ['التايم لاين', 'البرفيو', 'الخصائص', 'المساعد', 'الريل', 'المكتبة', 'المرحلة'],
      rail: ['ستايلات', 'إنفوجرافيك', 'شخصيات', '3D', 'نصوص', 'سوشيال', 'موشن', 'مشاهد', 'كروت', 'قوالب', 'خرايط'],
      timeline: ['كليب', 'مقطع', 'مسار', 'رأس القراءة', 'قص', 'تريم', 'مدة', 'محدد'],
      files: ['مشروع', 'تصدير', 'mp4', 'صوت', 'صورة', 'فيديو']
    },
    /* اللي هو مش بيعمله — يقول مش عارف بدل ما يخمّن */
    limits: [
      'لو الأمر مش موجود في الكتالوج يقول «مش عارف أعمل ده» ويقترح أقرب حاجة موجودة',
      'لو مش متأكد من اللي قصده بيسأل سؤال واحد قصير قبل ما ينفّذ',
      'الحذف والتصدير بيتأكدوا قبل التنفيذ',
      'هو مساعد جوه المحرر — مش فتحي ولا المساعد بتاعه، ولو اتسأل يقول كده بصراحة'
    ]
  };
  window.ASSTPROFILE.self = {
    what: 'مساعد جوه برنامج المونتاج',
    not: 'مش فتحي ومش المساعد بتاعه بره البرنامج',
    say_when_asked: 'أنا مساعد جوه المحرر — بشتغل على التايم لاين هنا. مش فتحي.'
  };
})();
;
/* ==== assistcraft.js ==== */
/* assistcraft.js — حرفة المونتاج اللي المساعد بيشيلها: أنواع المونتاج، الإيقاع،
   البنية، الصوت، النصوص، الحركة — وكل بند جنبه الأمر اللي في البرنامج بينفّذه.
   لو الأمر مش موجود في الكتالوج، البند بيقول كده صريح: مهارة مش قادر يعملها = كذبة. */
(function () {
  window.ASSTCRAFT = {
    v: 1,
    note: 'كل بند: القاعدة، الطريقة السريعة، الطريقة الاحترافية، والأمر اللي بينفّذها هنا.',
    kinds: [
      { id: 'reel', ar: 'ريل / شورت', en: 'Reel / Short', rule: 'الخطّاف في أول ثانيتين، قطع كل 1.5–3 ث، إيقاع سريع، نهاية تلفّ على البداية.', fast: 'قص على الإحساس وخد أول لقطة حلوة كخطّاف.', pro: 'اكتب الخطّاف الأول، قصّ عليه، وسيب كل لقطة تخدم الجملة اللي بعدها.', cmd: 'timeline.split' },
      { id: 'explainer', ar: 'شرح طويل', en: 'Explainer', rule: 'لقطة أطول (5–8 ث)، تنفّس بين الأفكار، جرافيك يشرح بدل الكلام.', fast: 'سلايدات وصوت فوقها.', pro: 'كل فكرة ليها لقطة وليها جرافيك، والصوت بيتنفّس مع الصورة.', cmd: 'clip.setDuration' },
      { id: 'news', ar: 'فقرة خبر', en: 'News segment', rule: 'معلومة أولاً، اسم ومكان على الشاشة، مفيش زخرفة على الخبر.', fast: 'عنوان واحد فوق الفيديو.', pro: 'لوير ثيرد ثابت + مصدر على الشاشة + قطع جاف بين الفقرات.', cmd: 'clip.setToolParam' },
      { id: 'promo', ar: 'برومو', en: 'Promo', rule: 'ضربات قصيرة على الموسيقى، شعار في الآخر، 15–30 ث.', fast: 'لقطات سريعة على الموسيقى.', pro: 'كل ضربة على البيت، ولقطة واحدة بتبيع الفكرة.', cmd: 'clip.fade' },
      { id: 'doc', ar: 'قطعة وثائقية', en: 'Documentary', rule: 'صوت الناس الأول، لقطات تغطية تحتها، إيقاع بطيء مسموح.', fast: 'تعليق صوتي فوق لقطات.', pro: 'سيب المقابلة تحكي، وغطّي على الكلام بصور تضيف مش تكرر.', cmd: 'audio.add' },
      { id: 'eftekasat', ar: 'ستايل افتكاسات', en: 'Eftekasat style', rule: 'ستيكمان وكروت ونص كبير، صوت مصري سريع، مفيش لحظة ساكتة.', fast: 'كروت جاهزة ونص فوق.', pro: 'كل انتقال ليه معنى، والنص بيتكتب بنفس إيقاع الكلام.', cmd: 'tool.open' }
    ],
    rhythm: [
      { id: 'hold', ar: 'طول اللقطة', en: 'Shot hold', rule: 'لقطة ثابتة من غير حدث: 2–4 ث. لو فيها حركة أو كلام: على طول الجملة.', fast: 'قص كل ثانيتين.', pro: 'اقطع لما المعلومة تخلص، مش لما الساعة تقول.', cmd: 'clip.setDuration' },
      { id: 'onaction', ar: 'قطع على الحركة', en: 'Cut on action', rule: 'اقطع في وسط الحركة عشان العين متلاحظش القطع.', fast: 'اقطع بين اللقطتين على أي نقطة.', pro: 'اقطع والفعل نصّه واقع، واللقطة اللي بعدها تكمّل نفس الفعل.', cmd: 'timeline.split' },
      { id: 'jl', ar: 'قطع J و L', en: 'J and L cuts', rule: 'صوت المشهد الجاي يبدأ قبل صورته (J)، أو صوت اللي فات يكمل بعد صورته (L).', fast: 'قطع مطابق صوت وصورة.', pro: 'قدّم أو أخّر مسار الصوت لوحده.', cmd: 'لسه مش في البرنامج: مسار صوت مستقل عن الصورة' },
      { id: 'match', ar: 'قطع متطابق', en: 'Match cut', rule: 'شكل أو حركة متشابهة توصل بين مشهدين.', fast: 'قطع على نفس اللون.', pro: 'نفس الشكل في نفس المكان من الكادر.', cmd: 'clip.transform' },
      { id: 'jump', ar: 'جامب كت', en: 'Jump cut', rule: 'ينفع للريل والكلام السريع، بيوحش في الوثائقي.', fast: 'قص الزيادة وبس.', pro: 'لو هتقص كلام، بدّل زاوية الكادر عشان ميبقاش ظاهر.', cmd: 'timeline.split' },
      { id: 'slowcut', ar: 'قطع بطيء', en: 'Slow cut', rule: 'لما المشهد فيه إحساس أو خسارة أو صمت، البطء هو الرسالة.', fast: 'قصّة زي أي مشهد.', pro: 'سيب اللقطة تكمل ثانية زيادة بعد ما الكلام يخلص.', cmd: 'clip.trim' }
    ],
    structure: [
      { id: 'hook', ar: 'الخطّاف', en: 'Hook', rule: 'أول ثانيتين: سؤال أو مفاجأة أو نتيجة. مفيش مقدمات.', fast: 'ابدأ بأول لقطة في الترتيب.', pro: 'ابدأ بأقوى لقطة عندك، وارجع للبداية بعدها.', cmd: 'playhead.edge' },
      { id: 'setup', ar: 'التأسيس', en: 'Setup', rule: 'مين وإيه وفين، في 5–10 ث.', fast: 'عنوان يقول الموضوع.', pro: 'لقطة واحدة تقول المكان، وصوت يقول الموضوع.', cmd: 'media.add' },
      { id: 'turn', ar: 'التحوّل', en: 'Turn', rule: 'المعلومة اللي بتقلب التوقع — نص الفيديو.', fast: 'حطّها في النص.', pro: 'حضّرلها بموسيقى ساكتة قبلها بلحظة.', cmd: 'clip.setVolume' },
      { id: 'payoff', ar: 'المخرَج', en: 'Payoff', rule: 'الوعد اللي في الخطّاف بيتحقق هنا.', fast: 'أطول لقطة عندك.', pro: 'أوضح لقطة + صوت بيقول النتيجة في جملة.', cmd: 'clip.setDuration' },
      { id: 'endcard', ar: 'كارت النهاية', en: 'End card', rule: '3–4 ث: اسم/متابعة/سؤال. قراءة واحدة.', fast: 'شعار بس.', pro: 'سطر واحد كبير + دعوة واحدة.', cmd: 'tool.open' }
    ],
    sound: [
      { id: 'bed', ar: 'موسيقى تحت الصوت', en: 'Music bed', rule: 'الموسيقى تسمع ومتغلبش الكلام: انزل 15–20 ديسيبل تحت الصوت.', fast: 'موسيقى بمستوى واحد.', pro: 'نزّل الموسيقى تحت كل جملة وارجّعها في السكات.', cmd: 'clip.setVolume' },
      { id: 'duck', ar: 'الدك', en: 'Ducking', rule: 'لما الصوت يبدأ الموسيقى تنزل لوحدها.', fast: 'نزّل الموسيقى كلها.', pro: 'فيد قصير على الموسيقى مع كل جملة.', cmd: 'clip.fade' },
      { id: 'beat', ar: 'القطع على البيت', en: 'Cut on the beat', rule: 'القطع على الضربة بيخلّي المشهد محسوس.', fast: 'قص على الإحساس.', pro: 'حدّد الضربة الأول وبعدين قص عليها.', cmd: 'timeline.split' },
      { id: 'room', ar: 'صوت المكان', en: 'Room tone', rule: 'سكات كامل بيبان مقطوع — سيب نص ثانية من صوت المكان.', fast: 'سكات تام.', pro: 'صوت المكان تحت كل حاجة.', cmd: 'audio.add' },
      { id: 'silence', ar: 'السكات', en: 'Silence', rule: 'السكات قبل الجملة المهمة بيخليها تسمع.', fast: 'موسيقى من الأول للآخر.', pro: 'اقطع الموسيقى ثانية قبل المخرَج.', cmd: 'clip.mute' }
    ],
    titles: [
      { id: 'readtime', ar: 'مدة العنوان', en: 'Title read time', rule: 'العنوان يفضل مقروء 2–3 ث على الأقل، وبعدها يمشي.', fast: 'عنوان على طول الفيديو.', pro: 'عنوان يدخل ويخرج مع الجملة.', cmd: 'clip.setDuration' },
      { id: 'margins', ar: 'الهوامش الآمنة', en: 'Safe margins', rule: 'سيب 10% من كل ناحية — التيك توك بيقطع فوق وتحت.', fast: 'النص على الحرف.', pro: 'النص جوه المربع الآمن في النص.', cmd: 'clip.transform' },
      { id: 'oneidea', ar: 'فكرة واحدة للكارت', en: 'One idea per card', rule: 'كارت = فكرة. تلات سطور كتير.', fast: 'كل الكلام في كارت.', pro: 'كل فكرة كارت، والتتابع هو الشرح.', cmd: 'tool.open' }
    ],
    motion: [
      { id: 'ease', ar: 'التسارع', en: 'Easing', rule: 'الحركة تبدأ وتهدى. الخط المستقيم (linear) بيبان رخيص.', fast: 'حركة خط مستقيم.', pro: 'إيز إن وإيز آوت في كل حركة.', cmd: 'لسه مش في البرنامج: kcurve ease editor' },
      { id: 'overshoot', ar: 'الزيادة والرجوع', en: 'Overshoot', rule: 'عنصر يعدّي مكانه ويرجع = حياة.', fast: 'يقف بالظبط في مكانه.', pro: 'يزيد 5% ويرجع.', cmd: 'clip.transform' },
      { id: 'stagger', ar: 'التتابع', en: 'Stagger', rule: 'العناصر تدخل واحد ورا التاني، مش كله مع بعض.', fast: 'كله يظهر مع بعض.', pro: 'فرق 80–120 مللي بين كل عنصر.', cmd: 'لسه مش في البرنامج: تتابع تلقائي' },
      { id: 'squash', ar: 'الانضغاط والتمدد', en: 'Squash and stretch', rule: 'أي حاجة بتتحرك بتتضغط في اتجاه الحركة.', fast: 'تحريك موضع بس.', pro: 'حجم + موضع مع بعض.', cmd: 'clip.transform' },
      { id: 'anticipate', ar: 'التمهيد', en: 'Anticipation', rule: 'حركة صغيرة عكس الاتجاه قبل الحركة الكبيرة.', fast: 'ابدأ الحركة فورًا.', pro: 'ارجع 3% لورا في أول 4 فريمات.', cmd: 'clip.transform' }
    ],
    /* التصحيح اللوني: ترتيب الشغل، مش سلايدر */
    colour: {
      order: [
        { id: 'wb', ar: 'توازن اللون الأبيض', en: 'White balance', rule: 'الأول دايماً: لو الأبيض مش أبيض، أي لوك هيزود الغلط.', fast: 'سيب الكاميرا زي ما هي.', pro: 'ظبط الأبيض على حاجة بيضا في الكادر الأول.', cmd: 'لسه مش في البرنامج: توازن لون أبيض للكليب' },
        { id: 'exposure', ar: 'التعريض', en: 'Exposure', rule: 'بعد الأبيض: خلي الوش مش محروق ومش غامق.', fast: 'زوّد السطوع كله.', pro: 'ظبط التعريض لحد ما التفاصيل ترجع في الوش.', cmd: 'لسه مش في البرنامج: تعريض للكليب' },
        { id: 'contrast', ar: 'التباين', en: 'Contrast', rule: 'بعد التعريض: التباين بيحدد شكل الصورة.', fast: 'تباين عالي على طول.', pro: 'تباين متوسط وبعدها منحنى.', cmd: 'لسه مش في البرنامج: منحنى تباين' },
        { id: 'look', ar: 'اللوك', en: 'The look', rule: 'آخر حاجة، وخفيف. اللوك اللي بيتخانق مع الفوتاج أسوأ من مفيش لوك.', fast: 'فلتر جاهز قوي.', pro: 'لوك خفيف + ثبات بين الكليبات.', cmd: 'لسه مش في البرنامج: لوك للكليب' },
        { id: 'consistency', ar: 'الثبات بين الكليبات', en: 'Consistency', rule: 'نفس المشهد مينفعش يغيّر لونه عند القطع — ده أهم من أي كليب لوحده.', fast: 'كل كليب لوحده.', pro: 'قارن كليب بجوار كليب وظبط الفرق قبل أي لوك.', cmd: 'لسه مش في البرنامج: مقارنة ألوان بين كليبين' }
      ],
      looks: [
        { id: 'clean', ar: 'نضيف', en: 'Clean', rule: 'ألوان طبيعية، تباين متوسط — للخبر والشرح.', cmd: 'لسه مش في البرنامج' },
        { id: 'warm', ar: 'دافي', en: 'Warm', rule: 'ميل للأصفر شوية — للقصص والحواديت.', cmd: 'لسه مش في البرنامج' },
        { id: 'night', ar: 'ليلي', en: 'Night', rule: 'أزرق غامق، سواد أعمق — للغموض.', cmd: 'لسه مش في البرنامج' },
        { id: 'eftekasat', ar: 'ستايل افتكاسات', en: 'Eftekasat look', rule: 'مشبع وحيوي مع نص كبير — للريلز.', cmd: 'لسه مش في البرنامج' },
        { id: 'flat', ar: 'مسطّح', en: 'Flat', rule: 'تباين واطي للأرشيف اللي هيتظبط بعدين.', cmd: 'لسه مش في البرنامج' }
      ]
    },
    /* تدقيق المشهد: بيقرا التايم لاين الحقيقي ويرجّع أعلى 3 بس */
    auditRules: [
      { id: 'notitle', ar: 'مفيش عنوان', test: 'no_title', fix: 'ضيف عنوان في أول 3 ث', cmd: 'tool.open' },
      { id: 'noend', ar: 'مفيش كارت نهاية', test: 'no_endcard', fix: 'ضيف كارت نهاية 3–4 ث', cmd: 'tool.open' },
      { id: 'deadair', ar: 'مقطع طويل من غير حاجة على الشاشة', test: 'empty_stretch', fix: 'اقصر أو اقسم', cmd: 'timeline.split' },
      { id: 'audioGap', ar: 'فجوة في الصوت', test: 'audio_gap', fix: 'سيب صوت مكان تحت الفجوة', cmd: 'audio.add' },
      { id: 'levels', ar: 'مستويات غير متساوية بين الكليبات', test: 'level_spread', fix: 'وحّد المستوى', cmd: 'clip.setVolume' },
      { id: 'longshot', ar: 'لقطة طويلة زيادة', test: 'shot_too_long', fix: 'قصّرها', cmd: 'clip.setDuration' },
      { id: 'texttime', ar: 'نص مش هيتقرا في وقته', test: 'text_too_short', fix: 'طوّل مدة الكارت', cmd: 'clip.setDuration' },
      { id: 'colourshift', ar: 'لون بيتغير عند القطع', test: 'colour_shift', fix: 'وحّد اللون', cmd: 'لسه مش في البرنامج' }
    ],
    /* الجواب المختصر على «إيه أحسن طريقة» */
    answer: function (q) {
      var t = String(q || ''), hit = null, all = [].concat(this.kinds, this.rhythm, this.structure, this.sound, this.titles, this.motion);
      all.forEach(function (e) { if (hit) return; if (t.indexOf(e.ar) >= 0 || t.indexOf(e.id) >= 0 || (e.en && t.toLowerCase().indexOf(String(e.en).toLowerCase()) >= 0)) hit = e; });
      if (!hit) return null;
      return '«' + hit.ar + '»: ' + hit.rule + ' — السريع: ' + hit.fast + ' — الاحترافي: ' + hit.pro + ' — الأمر: ' + hit.cmd;
    }
  };
})();
;
/* ==== assistcaps.js ==== */
/* assistcaps.js — قدرات المساعد في مؤثرات الصوت، بثلاث حالات صريحة:
   شغالة جوه البرنامج / فكرة بس (اتاخدت من مشروع تاني) / مش ممكن في المتصفح. */
(function () {
  window.ASSTCAPS = {
    v: 1,
    sfx: [
      { id: 'library', ar: 'مكتبة المؤثرات الحقيقية', status: 'شغالة جزئياً',
        what: 'مؤثرات أداة الكارت اتشحنت في 0.99.88 من تسجيلات CC0 حقيقية مع قايمة تراخيص.',
        real: 'التشغيل على حركة الكارت + مستوى وتبديل وإيقاف.',
        missing: 'باقي الأدوات لسه من غير مؤثرات.' },
      { id: 'real-sfx', ar: 'real-sfx (كتالوج CC0)', status: 'فكرة',
        what: 'فكرته: كتالوج أصوات واجهة CC0 صغيرة تتشحن مع البرنامج.',
        why: 'المشروع أداة وكيل مش حزمة ويب — بناخد الكتالوج لو الترخيص اتأكد ملف بملف.',
        next: 'فحص ترخيص كل ملف قبل أي شحن، وتسجيله في قايمة الأصول.' },
      { id: 'openverse', ar: 'Openverse (بحث CC)', status: 'فكرة تحتاج نت',
        what: 'مصدر للبحث عن أصوات CC حقيقية.',
        why: 'المساعد بيقدر يبحث لما النت متاح، وكل ملف بيتسجل ترخيصه ومصدره قبل الاستخدام.',
        next: 'بحث + تحميل + تسجيل ترخيص، ومن غير ترخيص مفيش استخدام.' },
      { id: 'earshot', ar: 'earshot (التحقق بالسمع)', status: 'شغالة الفكرة — التنفيذ عندنا',
        what: 'بعد التصدير بنفك الصوت ونقيس بداية كل مؤثر ونقارنها بلحظة الحركة (±فريم)، ونتأكد إن مستواه تحت التعليق.',
        why: 'موديل السمع في earshot محتاج torch + ~2.2 جيجا موديلات — مش مناسب لجهاز 4 جيجا، ومش ممكن في المتصفح.',
        proof: 'اتعمل مرة في 0.99.88: نغمات عند 0.00–0.79 / 1.32–1.54 / 2.17–2.43 / 3.03–3.24 ث، واتحركت مع تعديل الجدول.' },
      { id: 'gen', ar: 'توليد الأصوات', status: 'مش ممكن — وممنوع',
        what: 'earshot بيولّد أصوات من أجزاء مسجّلة.',
        why: 'ده صوت مُصنّع، وقاعدة فتحي: تسجيلات حقيقية بترخيص بس.' }
    ],
    answer: function (q) {
      var t = String(q || '');
      if (!/مؤثر|صوت|sfx|sound/i.test(t)) return null;
      var live = this.sfx.filter(function (x) { return x.status.indexOf('شغالة') === 0; });
      var idea = this.sfx.filter(function (x) { return x.status === 'فكرة' || x.status.indexOf('فكرة تحتاج') === 0; });
      var no = this.sfx.filter(function (x) { return x.status.indexOf('مش ممكن') === 0; });
      return 'مؤثرات الصوت: شغال دلوقتي ' + live.map(function (x) { return x.ar; }).join(' + ') +
        ' — أفكار لسه: ' + idea.map(function (x) { return x.ar; }).join(' + ') +
        ' — مش ممكن/ممنوع: ' + no.map(function (x) { return x.ar; }).join(' + ') + '.';
    }
  };
})();
;
/* ==== assistant.js ==== */
/* المساعد — a local command bus on top of window.BUS.
   A command that changes the app runs here and answers immediately, with no network.
   Two things are not done without a confirmation: deleting, and exporting. */
(function () {
  if (window.ASST) return;
  var ar = true;
  function pick(a, b) { return ar ? a : b; }
  /* أي نص جاي من مشروع/كليب بيتكتب في HTML لازم يتعمله escape */
  function aesc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var el = null, logEl = null, inp = null, micEl = null, pend = null;

  function say(text, kind, quiet) {
    var d = document.createElement('div');
    d.className = 'aline' + (kind ? ' ' + kind : '');
    d.textContent = text;
    logEl.appendChild(d);
    if (!quiet) { el.classList.add('open'); setTimeout(fitTimeline, 0); }
    logEl.scrollTop = logEl.scrollHeight;
    while (logEl.children.length > 60) logEl.removeChild(logEl.firstChild);
  }
  function run(name, args) {
    var r = window.BUS.run(name, args || {});
    if (!r || r.ok === false) throw new Error((r && r.error) || 'failed');
    return r.result;
  }
  function tc(t) {
    try { return window.I18N && I18N.tc ? I18N.tc(t) : (+t).toFixed(2); } catch (e) { return (+t).toFixed(2); }
  }
  function toolByName(q) {
    var reg = window.TOOLMAN || [];
    q = String(q || '').trim();
    if (!q) return null;
    function find(list) {
      var best = null;
      list.forEach(function (x) {
        if (x.id === q || x.name === q) best = best || x;
      });
      if (best) return best;
      list.forEach(function (x) { if (!best && (x.name.indexOf(q) >= 0 || q.indexOf(x.name) >= 0)) best = x; });
      if (best) return best;
      list.forEach(function (x) { if (!best && x.id.indexOf(q.toLowerCase()) === 0) best = x; });
      return best;
    }
    return find(reg) || ((window.STC && STC.list) ? find(STC.list()) : null);
  }

  /* ---------- the parser: local, instant, no model ---------- */
  var NUM = '(\\d+(?:\\.\\d+)?)';
  var RULES = [
    { re: /^(شغل|تشغيل|play)$/i, run: function () { run('playback.toggle'); return pick('شغّلت المعاينة', 'Playing'); } },
    { re: /^(وقف|إيقاف|باز|pause|stop)$/i, run: function () { run('playback.toggle'); return pick('وقفت المعاينة', 'Paused'); } },
    { re: new RegExp('^(?:روح|اذهب|انتقل|خدني)\\s*(?:ل|إلى|عند|على)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); return pick('رحت لـ ' + tc(+m[1]), 'Moved to ' + tc(+m[1])); } },
    { re: /^(?:اقسم|اقطع|قسّم|قص)\s*(?:هنا|دلوقتي|عند راس التشغيل|عند المؤشر)$/i,
      run: function () { var t = (window.__tl && __tl.state && __tl.state.playhead) || 0;
        run('timeline.seek', { t: t }); var s2 = run('timeline.split', { t: t });
        return pick('قصّيت عند ' + tc(t) + (s2 && s2.clips ? ' — الكليبات بقت ' + s2.clips : ''), 'Split at ' + tc(t)); } },
    { re: new RegExp('^(?:اقسم|قسّم|اقطع|قص)\\s*(?:عند|على|في)?\\s*' + NUM, 'i'),
      run: function (m) { run('timeline.seek', { t: +m[1] }); var s = run('timeline.split', { t: +m[1] });
        return pick('قصّيت عند ' + tc(+m[1]) + (s && s.clips ? ' — الكليبات بقت ' + s.clips : ''), 'Split at ' + tc(+m[1])); } },
    { re: /^(تراجع|رجّع|undo)$/i, run: function () { run('timeline.undo'); return pick('رجّعت خطوة', 'Undone'); } },
    { re: /^(كرر|redo)$/i, run: function () { run('timeline.redo'); return pick('كررت خطوة', 'Redone'); } },
    { re: /^(احفظ|حفظ|save)(\s+المشروع|\s+project)?$/i, run: function () {
        var r = null, e1 = null;
        try { r = run('project.save'); } catch (e) { e1 = String((e && e.message) || e); }
        if (r) return pick('حفظت المشروع — ' + r.clips + ' كليب، ' + r.bytes + ' بايت', 'Saved ' + r.clips + ' clips');
        /* المحرّر الأساسي مالوش مسار الحفظ بتاع bus — بنحفظ من زرار «حفظ المشروع» نفسه
           اللي بينزّل ملف .gobyproj، بدل ما نقول «no_timeline» للمستخدم. */
        var bs = document.getElementById('bSaveProj');
        if (bs) { bs.click(); return pick('حفظت المشروع كملف .gobyproj — هينزل في التنزيلات', 'Saved as a .gobyproj file'); }
        return pick('الحفظ مش متاح هنا (' + (e1 || '') + ')', 'Save not available'); } },
    { re: /^(?:افتح|هات|open)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        run('tool.open', { id: t.id }); return pick('فتحت: ' + t.name, 'Opened ' + t.name); } },
    { re: /^(?:ضيف|أضف|add)\s+(?:نص|عنوان|text)\s+(.+)$/i, run: function (m) {
        var txt = String(m[1] || '').trim(); if (!txt) return pick('اكتب النص بعد «ضيف نص»', 'Say the text');
        if (typeof addClip !== 'function') return pick('مش قادر أضيف نص هنا', 'Cannot add text here');
        var at = (window.S && S.t) || 0;
        var c = addClip({ type: 'text', track: 'text', text: txt, dur: 4, start: at,
          p: { size: 72, col: '#ffffff', x: .5, y: .5, bold: true, anim: 'fadeUp', animD: .3, mv: 'none', d3: 0, shb: .3 } }, true);
        try { if (typeof buildTL === 'function') buildTL(); if (window.req) req(); } catch (e) {}
        return pick('أضفت نص «' + txt + '» على مسار النص عند ' + tc(at), 'Added text at ' + tc(at)); } },
    { re: /^(?:ضيف|أضف|add)\s+(.+)$/i, run: function (m) { var t = toolByName(m[1]);
        if (!t) return pick('مفيش أداة بالاسم ده: ' + m[1], 'No tool named ' + m[1]);
        if (t.id === 'cpp3d' || t.id === 'papermorph') return pick('«' + t.name + '» مش كليب في التايم لاين — افتحه من الاستوديو وطبّقه على العنصر', t.name + ' is not a timeline clip - open it in the studio');
        var c = window.TOOLCLIP && TOOLCLIP.add(t.id);
        if (!c && window.STCLIP && STCLIP.addToTimeline) {
          var d = {}; try { d = STC.get(t.id).defaults(); } catch (e) {}
          try { c = STCLIP.addToTimeline({ tool: t.id, params: d, dur: 6 }); } catch (e) {}
        }
        if (!c) return pick('مش قادر أضيف', 'Could not add');
        return pick('أضفت «' + t.name + '» على المسار ' + c.track + ' عند ' + tc(c.start), 'Added on track ' + c.track); } },
    { re: /^(?:شيل|احذف|امسح|delete)\s*(?:الكليب)?\s*(?:المحدد)?$/i, needsSel: 'delete' },
    { re: /^(?:شيل|احذف|امسح|delete)\s*(?:الكليب|المقطع|الفيديو)?\s*(?:ده|دي|دة|ديه|المحدد|اللي عليه|اللي محدده|هو|هي)\s*(?:الكليب|المقطع)?$/i, needsSel: 'delete' },
    { re: /^(?:شيل|احذف|امسح|delete)\s+(.+)$/i, run: function (m) {
        var q = String(m[1] || '').replace(/^الكليب\s*/, '').replace(/\s+(ده|دي|دة|ديه|المحدد)$/, '').trim();
        var clips = (window.__tl && window.__tl.state && window.__tl.state.clips) || [];
        var hit = clips.filter(function (c) { return (c.name || (c.n && c.n[0]) || '') === q; })[0] ||
                  clips.filter(function (c) { return ((c.name || (c.n && c.n[0]) || '')).indexOf(q) >= 0; })[0];
        if (!hit) return pick('مفيش كليب اسمه «' + q + '»', 'No clip named ' + q);
        pend = { kind: 'delete', ids: [hit.id] };
        var bar = document.createElement('div');
        bar.className = 'aconf';
        bar.innerHTML = '<span>' + pick('أحذف «' + aesc(hit.name || q) + '»؟', 'Delete it?') + '</span><button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
        logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          bar.remove();
          if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); pend = null; return; }
          try { var r = run('clip.delete', { ids: pend.ids }); pend = null;
            say(pick('حذفت «' + (hit.name || q) + '» — باقي ' + r.left + ' كليب', 'Deleted, ' + r.left + ' left'), 'ok');
          } catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
        });
        return pick('هحذف «' + (hit.name || q) + '» — أكّد', 'Confirm delete');
      } },
  ];

  /* ---------- قاموس الأوامر: القاموس مبني من نفس قواعد التنفيذ الحقيقية، فأي أمر معروض هنا بينفّذ فعلاً ---------- */
  var REG = [];  /* أوامر بتسجّلها الأدوات بنفسها: {id, ar:[...], ex, run, params} */
  function phrasings(re) {
    try {
      var s = String(re && re.source || "");
      var m = s.match(/\(\?:([^()]*)\)/) || s.match(/\(([^()]*)\)/);
      var inner = m ? m[1] : s;
      return inner.split("|").map(function (x) {
        return x.replace(/\\s\*|\\s\+|\\s/g, " ").replace(/\\d\+\(\?:\\\\\.\\d\+\)\?/g, "رقم")
          .replace(/\[\^?[^\]]*\]/g, "").replace(/[\^$\\]/g, "").replace(/\s+/g, " ").trim();
      }).filter(function (x) { return x && x.length > 1; });
    } catch (e) { return []; }
  }
  function dictList() {
    var out = [];
    RULES.forEach(function (r, i) {
      var ex = phrasings(r.re);
      if (!ex.length) return;
      var kind = r.needsSel ? "بتأكيد" : (r.confirm ? "بتأكيد" : (typeof r.run === "function" ? "تنفيذ مباشر" : ""));
      if (!kind) return;
      var ex0 = ex[0];
      if (/\\d/.test(r.re.source) && !/[0-9]/.test(ex0)) ex0 = ex0 + " 5";
      out.push({ id: "rule" + (i + 1), ar: ex, ex: ex0, kind: kind, src: "المحرر" });
    });
    (window.TOOLMAN || []).forEach(function (t) {
      out.push({ id: "tool.open:" + t.id, ar: ["افتح " + t.name], ex: "افتح " + t.name, kind: "تنفيذ مباشر", src: "أداة", tool: t.id });
      out.push({ id: "tool.add:" + t.id, ar: ["أضف " + t.name], ex: "أضف " + t.name, kind: "تنفيذ مباشر", src: "أداة", tool: t.id });
    });
    REG.forEach(function (x) {
      var ex = x.ex || (x.ar && x.ar[0]) || x.id;
      out.push({ id: x.id, ar: x.ar || [ex], ex: ex, kind: "تنفيذ مباشر", src: x.src || "أداة", run: x.run });
    });
    return out;
  }
  function score(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b) return 0;
    if (a === b) return 3;
    if (b.indexOf(a) >= 0 || a.indexOf(b) >= 0) return 2;
    var wa = a.split(/\s+/).filter(Boolean), wb = b.split(/\s+/).filter(Boolean), n = 0;
    wa.forEach(function (w) { if (w.length > 1 && wb.some(function (v) { return v.indexOf(w) === 0 || w.indexOf(v) === 0; })) n++; });
    return n ? 1 + n / Math.max(wa.length, wb.length) : 0;
  }
  function suggest(text, k) {
    var best = [];
    dictList().forEach(function (c) {
      var sc = 0;
      c.ar.forEach(function (p) { sc = Math.max(sc, score(text, p)); });
      if (sc > 0) best.push({ c: c, sc: sc });
    });
    best.sort(function (a, b) { return b.sc - a.sc; });
    var out = [], seen = {};
    best.forEach(function (x) { if (out.length < (k || 3) && !seen[x.c.ex]) { seen[x.c.ex] = 1; out.push(x.c); } });
    return out;
  }
  window.ASSTCMD = {
    add: function (o) { if (o && o.id && typeof o.run === "function") { REG.push(o); return true } return false },
    list: dictList,
    suggest: suggest,
    run: function (id, args) {
      var hit = REG.filter(function (x) { return x.id === id; })[0];
      if (hit) return hit.run(args || {});
      var m = /^tool\.(open|add):(.+)$/.exec(String(id || ""));
      if (m) return submit(m[1] === "open" ? "افتح " + (toolByName(m[2]) || {}).name : "أضف " + (toolByName(m[2]) || {}).name);
      return null;
    }
  };

  /* what it thinks the sentence means, so it can be shown before anything runs */
  function nearest(text) {
    var s = String(text || '').toLowerCase();
    var words = { 'قص': 'اقسم عند 5', 'قطع': 'اقسم عند 5', 'split': 'اقسم عند 5',
      'شغل': 'شغل', 'تشغيل': 'شغل', 'play': 'شغل', 'وقف': 'وقف', 'ايقاف': 'وقف', 'pause': 'وقف',
      'حفظ': 'احفظ', 'save': 'احفظ', 'تراجع': 'تراجع', 'undo': 'تراجع',
      'احذف': 'احذف <اسم الكليب>', 'امسح': 'احذف <اسم الكليب>', 'delete': 'احذف <اسم الكليب>',
      'افتح': 'افتح <اسم الأداة>', 'ضيف': 'أضف <اسم الأداة>', 'اضف': 'أضف <اسم الأداة>' };
    var hit = null;
    Object.keys(words).forEach(function (k) { if (!hit && s.indexOf(k) >= 0) hit = words[k]; });
    if (!hit) return null;
    var t = toolByName(s);
    if (t && /افتح|ضيف|اضف/.test(hit)) hit = hit.replace('<اسم الأداة>', t.name);
    return hit;
  }


  /* تطبيع الكتابة المصرية + قاموس الكلمات -> أمر حقيقي */
  function norm(t) {
    t = String(t || '');
    t = t.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\u0640/g, '');
    t = t.replace(/[\u0623\u0625\u0622]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A').replace(/\u0621/g, '');
    t = t.replace(/[\u0660-\u0669]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x0660 + 48); });
    t = t.replace(/[\u06F0-\u06F9]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0x06F0 + 48); });
    t = t.replace(/[\u060C\u061B.,!?\u061F]/g, ' ').replace(/\s+/g, ' ').trim();
    ['يعني','طيب','بقى','خلاص','كده','شويه','كمان','بس','دلوقتي','لو سمحت','من فضلك'].forEach(function (w) {
      t = t.replace(new RegExp('(^| )' + w + '( |$)', 'g'), ' ');
    });
    return t.replace(/\s+/g, ' ').trim();
  }
  function dictMatch(text) {
    var n = norm(text), D = window.ASSDICT || { imp: [], obj: [], neg: [], entries: [] };
    var words = n.split(' ').filter(Boolean);
    /* gate 1: short. a long sentence is talk, not an order */
    if (words.length > 12) return { no: 'long' };
    /* gate 2: it must not be a question or a description */
    if (/[?\u061F]/.test(text) || /(^| )(هل|ليه|ازاي|امتى|كام|يعني|يعنى)( |$)/.test(n) || /[:()]/.test(text)) return { no: 'question' };
    /* gate 3: the negative list wins over everything */
    for (var i = 0; i < D.neg.length; i++) { var g = norm(D.neg[i]).trim(); if (!g) continue;
      if (g.indexOf(' ') >= 0) { if (n.indexOf(g) >= 0) return { no: 'negative' }; }
      else if (n.split(' ').indexOf(g) >= 0) return { no: 'negative' }; }
    /* gate 4: it must open with an imperative aimed at the app */
    var first = words[0] || '';
    var isImp = D.imp.some(function (w) { return norm(w) === first || (first.indexOf(norm(w)) === 0 && Math.abs(first.length - norm(w).length) <= 2); });
    if (!isImp) return { no: 'not_imperative' };
    /* gate 5: it must name something the editor actually has */
    var hasObj = D.obj.some(function (w) { return n.indexOf(norm(w)) >= 0; });
    /* an unambiguous verb on its own is allowed only for the few verbs that cannot mean anything else */
    var selfVerb = ['وقف', 'كرر', 'اقسم', 'اقطع', 'احفظ', 'صد', 'صدر', 'شغل'].indexOf(first) >= 0;
    if (!hasObj && !selfVerb) return { no: 'no_object' };
    var best = null, bestScore = 0;
    D.entries.forEach(function (e) {
      var ok = e.k.every(function (w) { return n.indexOf(norm(w)) >= 0; });
      if (!ok) return;
      if (e.k.length > bestScore) { best = e; bestScore = e.k.length; }
    });
    if (!best) return { no: 'no_entry' };
    var args = {};
    if (best.arg === 't') {
      var m = n.match(/(\d+(?:\.\d+)?)/);
      if (!m) return { no: 'no_time' };
      args.t = +m[1];
    } else if (best.arg === 'tool') {
      var tl = toolByName(n);
      if (!tl) return { no: 'no_tool' };
      args.id = tl.id;
    } else if (best.arg === 'name' || best.arg === 'plate' || best.arg === 'preset') {
      var drop = ['بلاطه','بلايت','بيئه','مؤثر','صوت','كاميرا','كليب','الكليب','لي','علي','في','فى','عند','من','اسمه','اسمها'];
      var ws = n.split(' ');
      var rest = ws.filter(function (w, i) { return i > 0 && drop.indexOf(w) < 0; }).join(' ').trim();
      if (!rest && best.arg === 'name') return { ask: true, cmd: best.cmd, args: {}, question: 'أنهي كليب أحذف؟' };
      if (!rest) return { no: 'no_arg' };
      if (best.arg === 'name') args.name = rest;
      else if (best.arg === 'plate') args.plate = rest;
      else args.preset = rest;
    }
    return { cmd: best.cmd, args: args, ask: !!best.ask };
  }
  function parse(text) {
    var s = String(text || '').trim();
    if (!s) return null;
    /* أمر صريح على أداة: القاموس بيكسب أي إجابة، عشان «ضيف مؤثر» تنفّذ مش تتشرح */
    var dm0 = dictMatch(s);
    if (dm0 && dm0.cmd) {
      if (dm0.cmd === 'clip.delete') return { confirm: 'delete', text: s, cmd: dm0.cmd, args: dm0.args };
      return { cmd: dm0.cmd, args: dm0.args || {}, ask: !!dm0.ask, text: s };
    }
    /* سؤال حرفة: بيجاوب من ملف الحرفة اللي البرنامج شايله، مش من معرفة عامة */
    if (window.ASSTCAPS) { var C0 = window.ASSTCAPS.answer(s); if (C0) return { text: s, say: C0 }; }
    if (/أحسن طريقة|افضل طريقة|أفضل طريقة|إزاي أعمل|ازاي اعمل|إيه أحسن|ايه احسن|how do i|best way/i.test(s) && window.ASSTCRAFT) {
      var A0 = window.ASSTCRAFT.answer(s);
      if (A0) return { text: s, say: A0 };
    }
    if (/^(?:انت|أنت|انتي)\s*مين|مين\s*(?:انت|أنت)|انت\s*فتحي|أنت\s*فتحي|انت\s*المساعد|are you (?:instinct|fathy)/i.test(s)) {
      var P0 = window.ASSTPROFILE || {};
      return { text: s, say: (P0.self && P0.self.say_when_asked) || 'أنا مساعد جوه المحرر — بشتغل على التايم لاين هنا.' };
    }
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i], m = s.match(r.re);
      if (!m) continue;
      if (r.run) { return { text: s, say: r.run(m) }; }
      if (r.needsSel) {
        var sel = [];
        try { sel = (run('selection.info', {}) || {}).ids || []; } catch (e) { sel = []; }
        if (!sel.length) return { text: s, say: pick('مفيش كليب محدد — اختار كليب من التايم لاين الأول وبعدين قول «احذف»', 'Nothing selected - select a clip first') };
        return { confirm: r.needsSel, text: s };
      }
      if (r.confirm) return { confirm: r.confirm, text: s };
      return { text: s, say: r.run(m) };
    }
    if (/^(?:صدّر|تصدير|export)/i.test(s)) return { confirm: 'export', text: s };
    /* not a command it can map: never guess. Offer the closest known shape, or say plainly that it did not understand */
    /* الاقتراحات بتتولّد من قاموس الأوامر الحقيقي؛ لو مفيش تقارب نرجع للخريطة القديمة */
    var sug = suggest(s, 3);
    if (sug.length === 1) return { understood: sug[0].ex, text: s };
    if (sug.length > 1) return { suggest: sug, text: s };
    var guess = nearest(s);
    if (guess) return { understood: guess, text: s };
    if (STUB || getKey()) return { text: s, model: true };
    return { text: s, say: pick('مش فاهم الأمر: «' + s + '» — مش هخمّن. الأوامر اللي أعرفها: روح لـ 10 · قسّم عند 8 · شغّل · أضف إزالة الخلفية · احفظ · احذف <اسم الكليب>',
      'Not understood, not guessing: ' + s) };
  }


  /* ---------- the model layer: only for what the local parser cannot map.
     Whatever it answers must resolve to a real bus command, or nothing happens. ---------- */
  var KEY_STORE = 'goby.asst.key';
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) {} }
  var STUB = null;
  function catalogList() { try { return window.BUS.catalog(); } catch (e) { return []; } }
  function modelPrompt() {
    var cmds = catalogList().filter(function (c) { return !c.long; })
      .map(function (c) { return c.name + ' args:' + JSON.stringify(c.args || {}); }).join('\n');
    return 'حوّل جملة عربية عامية إلى أمر واحد من الأوامر دي فقط:\n' + cmds +
      '\nارجع JSON بس بالشكل {"cmd":"اسم الأمر","args":{...}} أو {"cmd":null} لو مش واضح.';
  }
  function modelAsk(text) {
    if (STUB) return Promise.resolve(STUB(text));
    var key = getKey();
    if (!key) return Promise.resolve(null);
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(key);
    var body = { contents: [{ parts: [{ text: modelPrompt() + '\n\nالجملة: ' + text }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0 } };
    var ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 6000);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(to);
        var c = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0];
        return (c && c.text) || null;
      })
      .catch(function () { clearTimeout(to); return '__timeout__'; });
  }
  /* nothing reaches the timeline unless it passes every one of these */
  function validate(raw) {
    if (raw === '__timeout__') return { ok: false, why: 'slow' };
    if (raw == null || String(raw).trim() === '') return { ok: false, why: 'empty' };
    var o = raw;
    if (typeof raw === 'string') { try { o = JSON.parse(raw); } catch (e) { return { ok: false, why: 'garbage' }; } }
    if (!o || typeof o !== 'object' || !o.cmd) return { ok: false, why: 'garbage' };
    var known = catalogList().filter(function (c) { return c.name === o.cmd; })[0];
    if (!known) return { ok: false, why: 'unknown_cmd' };
    var args = (o.args && typeof o.args === 'object') ? o.args : {}, spec = known.args || {}, out = {};
    var NUMK0 = { t: 1, start: 1, dur: 1, w: 1, h: 1, fps: 1 };
    Object.keys(args).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(spec, k) || NUMK0[k]) out[k] = args[k];
    });
    var bad = false;
    var NUMK = { t: 1, start: 1, dur: 1, w: 1, h: 1, fps: 1, 'in': 1, out: 1, vol: 1, x: 1, y: 1, z: 1, sc: 1, op: 1, amt: 1, time: 1, size: 1, lh: 1, ls: 1, weight: 1, at: 1, level: 1 };
    function numSpec(d) {
      if (typeof d === 'number') return true;
      if (typeof d !== 'string') return false;
      var t = d.trim().toLowerCase();
      if (/^(bool|boolean|true\/false)$/.test(t)) return false;
      if (/^(number|num|seconds|sec|px|fps|ratio|degree|degrees|db|ms|percent)$/.test(t)) return true;
      if (/^-?\d+(\.\d+)?\s*\.\.\s*-?\d+(\.\d+)?$/.test(t)) return true;
      if (/^(seconds|px|number|fps)\b/.test(t)) return true;
      return false;
    }
    Object.keys(out).forEach(function (k) {
      var v = out[k];
      var numeric = (spec[k] !== undefined) ? numSpec(spec[k]) : !!NUMK[k];
      if (numeric) {
        if (v === '' || v === null || v === undefined) { bad = true; return; }
        var n = Number(v);
        if (!isFinite(n)) bad = true; else out[k] = n;
      } else if (v === undefined) { bad = true; }
    });
    if (bad) return { ok: false, why: 'bad_args' };
    return { ok: true, cmd: known.name, args: out };
  }
  var WHY = {
    slow: ['الموديل اتأخر — مفيش حاجة اتعملت', 'Model too slow - nothing done'],
    empty: ['الموديل رجّع فاضي — مفيش حاجة اتعملت', 'Empty answer - nothing done'],
    garbage: ['رد غير مفهوم — مفيش حاجة اتعملت', 'Unreadable answer - nothing done'],
    unknown_cmd: ['فهم حاجة مش موجودة في البرنامج — مفيش حاجة اتعملت', 'Unknown command - nothing done'],
    bad_args: ['الأمر ناقص أو غلط — مفيش حاجة اتعملت', 'Bad arguments - nothing done']
  };
  function explain(why) { var w = WHY[why] || WHY.garbage; return pick(w[0], w[1]); }
  function runModel(text) {
    return modelAsk(text).then(function (raw) {
      var v = validate(raw);
      if (!v.ok) { say(explain(v.why), 'bad'); return v; }
      say(pick('فهمت إنك تقصد: ' + v.cmd + ' — أنفّذ؟', 'Understood: ' + v.cmd + ' — run it?'), 'me');
      return new Promise(function (res) {
        var bar = document.createElement('div');
        bar.className = 'aconf';
        bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
        logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
        bar.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          bar.remove();
          if (b.dataset.n) { say(pick('اتلغى — مفيش حاجة اتعملت', 'Cancelled - nothing done')); res({ ok: false, why: 'declined' }); return; }
          try { run(v.cmd, v.args); say(pick('اتنفّذ: ' + v.cmd, 'Ran: ' + v.cmd), 'ok'); res({ ok: true, cmd: v.cmd }); }
          catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); res({ ok: false, why: 'error' }); }
        });
      });
    });
  }
  /* ---------- confirmations: delete and export never run on their own ---------- */
  function askConfirm(kind, text) {
    pend = { kind: kind, text: text };
    var bar = document.createElement('div');
    bar.className = 'aconf';
    var label = kind === 'delete' ? pick('أحذف الكليب المحدد؟', 'Delete the selected clip?')
      : pick('أصدّر المشروع؟ ده بياخد وقت.', 'Export the project?');
    bar.innerHTML = '<span>' + label + '</span><button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
    logEl.appendChild(bar);
    logEl.scrollTop = logEl.scrollHeight;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      bar.remove();
      if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); pend = null; return; }
      var p = pend; pend = null;
      try {
        if (p.kind === 'delete') {
          var r = run('clip.delete', p.ids ? { ids: p.ids } : {});
          say(pick('حذفت ' + r.deleted + ' كليب — باقي ' + r.left, 'Deleted ' + r.deleted + ', ' + r.left + ' left'), 'ok');
        } else {
          var s = run('timeline.exportWasm', {});
          say(pick('بدأ التصدير: ' + s.total + ' فريم — هقولك لما يخلص', 'Export started: ' + s.total + ' frames'), 'ok');
        }
      } catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
    });
  }

  function submit(text) {
    var dm = dictMatch(text);
    if (dm && dm.cmd) {
      say('> ' + text, 'me');
      if (dm.ask || dm.cmd === 'clip.delete' || dm.cmd === 'timeline.exportWasm') { askConfirm(dm.cmd === 'clip.delete' ? 'delete' : 'export', text); return; }
      try { run(dm.cmd, dm.args); say(pick('اتنفّذ: ' + dm.cmd, 'Ran: ' + dm.cmd), 'ok'); }
      catch (err) { say(pick('فشل: ', 'Failed: ') + err.message, 'bad'); }
      return;
    }
    var p = parse(text);
    if (!p) return;
    say('> ' + p.text, 'me');
    if (p.model) { say(pick('بفكر…', 'Thinking…'), 'me', true); runModel(p.text); return; }
    if (p.suggest) {
      say(pick('مش أمر أعرفه بالظبط — أقرب الأوامر اللي بتشتغل:', 'Not an exact command - the closest real ones:'), 'me');
      var box = document.createElement('div'); box.className = 'aconf';
      p.suggest.forEach(function (c) {
        var b = document.createElement('button'); b.textContent = c.ex; b.style.marginInlineEnd = '4px';
        b.onclick = function () { box.remove(); submit(c.ex); };
        box.appendChild(b);
      });
      logEl.appendChild(box); logEl.scrollTop = logEl.scrollHeight; return;
    }
    if (p.confirm) { askConfirm(p.confirm, p.text); return; }
    if (p.understood) {
      /* it shows the reading first, then waits for the yes before anything changes */
      say(pick('فهمت إنك تقصد: «' + p.understood + '» — أنفّذ؟', 'Understood as: "' + p.understood + '" — run it?'), 'me');
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
      logEl.appendChild(bar); logEl.scrollTop = logEl.scrollHeight;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        bar.remove();
        if (b.dataset.n) { say(pick('اتلغى — مش هخمّن.', 'Cancelled.')); return; }
        submit(p.understood);
      });
      return;
    }
    say(p.say, p.say && /مش فاهم|Not understood/.test(p.say) ? 'bad' : 'ok');
  }

  /* ---------- the panel: present on open, no setup ---------- */
  function build() {
    el = document.createElement('div');
    el.id = 'asst';
    el.innerHTML =
      '<div class="ahd"><b>' + pick('المساعد', 'Assistant') + '</b><s class="adot"></s>' +
      '<button id="asstGear" title="' + pick('إعدادات', 'Settings') + '">⚙</button>' +
      '<button id="asstX" title="' + pick('إخفاء المساعد', 'Hide assistant') + '">✕</button>' +
      '<span class="ahint">' + pick('بينفّذ جوّه البرنامج فورًا', 'Runs inside the app') + '</span></div>' +
      '<div class="alog" id="asstLog"></div>' +
      '<div class="arow"><input id="asstIn" type="text" placeholder="' + pick('اكتب أمر… مثال: روح لـ 10', 'Type a command…') + '">' +
      '<button id="asstMic" title="' + pick('ميكروفون', 'Mic') + '">🎙</button>' +
      '<button id="asstGo">' + pick('نفّذ', 'Run') + '</button></div>' +
      '<div class="acfg" id="asstCfg"><label>' + pick('مفتاح Google AI Studio (بيفضل على جهازك بس)', 'Google AI Studio key (stays on this machine)') + '</label>' +
      '<div class="arow" style="padding:0"><input id="asstKey" type="password" placeholder="AIza…" autocomplete="off">' +
      '<button id="asstKeySave">' + pick('حفظ', 'Save') + '</button></div>' +
      '<span class="anote" id="asstKeyNote"></span></div>' +
      '<div class="acfg" id="asstRelay"><label>' + pick('جسر الريلّاي (المفتاح بيتحفظ على جهازك بس)', 'Relay bridge (key stays on this machine)') + '</label>' +
      '<div class="arow" style="padding:0"><input id="asstRelayKey" type="password" placeholder="relay key…" autocomplete="off">' +
      '<button id="asstRelaySave">' + pick('حفظ', 'Save') + '</button><button id="asstRelayOn">' + pick('تشغيل', 'On') + '</button><button id="asstRelayClr">' + pick('امسح الطابور', 'Clear queue') + '</button></div>' +
      '<span class="anote" id="brstate">' + pick('الجسر: مقفول — الصق المفتاح فوق مرة واحدة وبيتحفظ على الجهاز بس، وبعدين دوس تشغيل', 'Bridge: off — paste the key above once (saved on this device only), then press On') + '</span></div>';
    document.body.appendChild(el);
    /* مكانه فوق: زر في الشريط العلوي + إخفاء بزر ✕، والحالة بتتحفظ */
    var VK = 'goby.asst.vis';
    function setVis(v) {
      el.classList.toggle('hid', !v);
      var bt = document.getElementById('bAsst'); if (bt) bt.classList.toggle('on', !!v);
      try { localStorage.setItem(VK, v ? '1' : '0'); } catch (e) {}
      if (v) placeTop();
    }
    function placeTop() {
      var t = document.getElementById('top');
      var b = t ? Math.round(t.getBoundingClientRect().bottom) : 46;
      /* شريط مساحات العمل تحت الشريط العلوي — المساعد يقف تحته مش فوقه */
      var w = document.getElementById('wstabs');
      if (w && w.getBoundingClientRect().height > 0) b = Math.round(w.getBoundingClientRect().bottom);
      el.style.setProperty('--asstTop', (b + 2) + 'px');
    }
    var bA = document.getElementById('bAsst');
    if (!bA) {
      bA = document.createElement('button'); bA.id = 'bAsst'; bA.dataset.tip = pick('المساعد', 'Assistant'); bA.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 10h7"/></svg>';
      bA.title = pick('إظهار/إخفاء المساعد', 'Show/hide assistant');
      var tp = document.getElementById('top'), anchor = document.getElementById('bSet');
      if (tp) tp.insertBefore(bA, tp.firstChild); else document.body.appendChild(bA);
      if (tp && anchor && anchor.parentNode === tp) tp.insertBefore(anchor, bA.nextSibling);
    }
    /* إظهار/إخفاء الأيقونة نفسها — إعداد مستقل عن فتح النافذة، وبيتحفظ */
    var IK = 'goby.asst.icon';
    function setIcon(v) {
      bA.style.display = v ? '' : 'none';
      try { localStorage.setItem(IK, v ? '1' : '0'); } catch (e) {}
      if (!v) setVis(false);
    }
    window.asstIcon = setIcon;
    bA.onclick = function () { setVis(el.classList.contains('hid')); };
    el.querySelector('#asstX').addEventListener('click', function () { setVis(false); });
    addEventListener('resize', placeTop);
    var v0 = true; try { v0 = localStorage.getItem(VK) !== '0'; } catch (e) {}
    setVis(v0);
    window.asstShow = setVis;
    var i0 = true; try { i0 = localStorage.getItem(IK) !== '0'; } catch (e) {}
    setIcon(i0);
    logEl = el.querySelector('#asstLog');
    inp = el.querySelector('#asstIn');
    micEl = el.querySelector('#asstMic');
    el.querySelector('#asstGo').addEventListener('click', function () { submit(inp.value); inp.value = ''; });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { submit(inp.value); inp.value = ''; } });
    inp.addEventListener('focus', function () { el.classList.add('open'); setTimeout(fitTimeline, 0); });
    inp.addEventListener('blur', function () { setTimeout(function () { if (!el.querySelector('.aconf') && !el.querySelector('.acfg.on')) { el.classList.remove('open'); fitTimeline(); } }, 180); });
    el.querySelector('.ahd').addEventListener('dblclick', function () { el.classList.toggle('open'); });
    var cfg = el.querySelector('#asstCfg');
    el.querySelector('#asstGear').addEventListener('click', function () {
      var open = !el.querySelector('.acfg.on');
      el.querySelectorAll('.acfg').forEach(function (c) { c.classList.toggle('on', open); });
      el.classList.add('open');
      if (open) { var rk0 = el.querySelector('#asstRelayKey'); if (rk0 && window.ASSTBRIDGE && ASSTBRIDGE.keyValue) rk0.value = ASSTBRIDGE.keyValue(); try { if (window.ASSTBRIDGE && ASSTBRIDGE.paint) ASSTBRIDGE.paint(); } catch (e) {} }
      try { if (el.classList.contains('open')) setTimeout(fitTimeline, 0); } catch (e) {}
    });
    var kn = el.querySelector('#asstKeyNote');
    function noteKey() { kn.textContent = getKey() ? pick('فيه مفتاح محفوظ على الجهاز', 'A key is saved on this machine') : pick('مفيش مفتاح — الأوامر المحلية بس', 'No key - local commands only'); }
    noteKey();
    el.querySelector('#asstKeySave').addEventListener('click', function () {
      var v = el.querySelector('#asstKey').value.trim();
      setKey(v); el.querySelector('#asstKey').value = ''; noteKey();
      say(v ? pick('اتحفظ المفتاح على جهازك — مش هيتبعت في أي لوج', 'Key saved on your machine') : pick('اتشال المفتاح', 'Key removed'), 'ok');
    });
    /* الجسر: المفتاح مرة واحدة، وتشغيل/إيقاف في أي وقت */
    try {
      if (window.ASSTBRIDGE) {
        var rk = el.querySelector('#asstRelayKey');
        var rn = el.querySelector('#brstate');
        function paintRelay() {
          try { if (ASSTBRIDGE.paint) return ASSTBRIDGE.paint(); } catch (e) {}
          var c = ASSTBRIDGE.cfg();
          rn.textContent = !c.on ? pick('الجسر: مقفول', 'Bridge: off') : (!c.keySet ? pick('الجسر: محتاج المفتاح', 'Bridge: needs the key') : pick('الجسر: مستني', 'Bridge: waiting'));
          el.querySelector('#asstRelayOn').textContent = c.on ? pick('إيقاف', 'Off') : pick('تشغيل', 'On');
        }
        paintRelay();
        el.querySelector('#asstRelaySave').addEventListener('click', function () {
          var v = rk.value.trim();
          if (!v) return say(pick('اكتب المفتاح الأول', 'Enter the key first'), 'warn');
          ASSTBRIDGE.save({ key: v }); rk.value = v; paintRelay();
          say(pick('اتحفظ مفتاح الجسر على جهازك — مش هيتبعت في أي لوج', 'Bridge key saved on this machine'), 'ok');
        });
        el.querySelector('#asstRelayClr') && el.querySelector('#asstRelayClr').addEventListener('click', function () {
          try { ASSTBRIDGE.clearQueue().then(function (n) { say(n < 0 ? pick('مش قادر أمسح الطابور — المفتاح مرفوض أو الشبكة واقفة', 'Could not clear the queue - key rejected or offline') : pick('اتمسح ' + n + ' أمر من الطابور', 'Cleared ' + n + ' command(s)'), n < 0 ? 'warn' : 'ok'); }, function () { say(pick('مش قادر أمسح الطابور', 'Could not clear the queue'), 'warn'); }); } catch (e) {}
        });
        el.querySelector('#asstRelayOn').addEventListener('click', function () {
          var c = ASSTBRIDGE.cfg();
          if (!c.keySet) return say(pick('لازم المفتاح الأول', 'Save the key first'), 'warn');
          ASSTBRIDGE.save({ on: !c.on }); paintRelay();
          say(!c.on ? pick('الجسر شغال — بيسأل كل 5 ثواني', 'Bridge on - polling every 5s') : pick('الجسر قفل — مفيش إرسال', 'Bridge off'), 'ok');
        });
      }
    } catch (e) {}
    wireMic();
    say(pick('جاهز — اكتب أمر أو دوس المايك', 'Ready'), 'ok', true);
  }

  /* voice: it shows what it heard and waits for a yes before acting */
  function wireMic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { micEl.disabled = true; micEl.title = pick('الميكروفون مش متاح في المتصفح ده', 'Mic not available here'); return; }
    var rec = new SR();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    micEl.addEventListener('click', function () {
      try { rec.start(); micEl.classList.add('on'); } catch (e) { say(pick('الميكروفون مش شغال دلوقتي', 'Mic unavailable'), 'bad'); }
    });
    rec.onresult = function (e) {
      micEl.classList.remove('on');
      var heard = (e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || '';
      if (!heard) { say(pick('مسمعتش حاجة', 'Heard nothing'), 'bad'); return; }
      /* understood first, then it acts on the yes */
      say(pick('سمعت: «' + heard + '» — أنفّذ؟', 'Heard: "' + heard + '" — run it?'), 'me');
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<button data-y="1">' + pick('أيوه', 'Yes') + '</button><button data-n="1">' + pick('لأ', 'No') + '</button>';
      logEl.appendChild(bar);
      bar.addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        bar.remove();
        if (b.dataset.n) { say(pick('اتلغى.', 'Cancelled.')); return; }
        submit(heard);
      });
    };
    rec.onerror = function () { micEl.classList.remove('on'); say(pick('الميكروفون: مش قادر أسمع', 'Mic error'), 'bad'); };
    rec.onend = function () { micEl.classList.remove('on'); };
  }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '#asst{position:fixed;left:var(--asstLeft,300px);right:var(--asstRight,100px);transform:none;top:var(--asstTop,46px);width:auto;max-width:none;background:#10161e;border:1px solid #24303f;border-radius:11px;display:flex;flex-direction:column;z-index:9000;box-shadow:0 14px 34px #000a;font-size:12px;border-top-left-radius:0;border-top-right-radius:0;color:#cfd8e6;direction:rtl}' +
      '#asst .ahd{display:none;align-items:center;gap:6px;padding:6px 9px;border-bottom:1px solid #1d2634}' +
      '#asst.open .ahd{display:flex}' +
      '#asst .ahd b{font-size:12px;color:#e8f0fb}' +
      '#asst .adot{width:7px;height:7px;border-radius:50%;background:#37d67a;text-decoration:none}' +
      '#asst .ahint{font-size:10px;color:#6d7b8e;margin-inline-start:auto}' +
      '#asst .alog{display:none;overflow:auto;padding:7px 9px;line-height:1.65;max-height:30vh}' +
      '#asst.open .alog{display:block}' +
      '#asst .aline{padding:1px 0;color:#b9c5d6}' +
      '#asst .aline.me{color:#8fa9cc}' +
      '#asst .aline.ok{color:#8fe0a8}' +
      '#asst .aline.bad{color:#e8a08f}' +
      '#asst .arow{display:flex;gap:6px;padding:6px 7px}' +
      '#asst input{flex:1;background:#0b1119;border:1px solid #26313f;border-radius:8px;color:#dfe8f5;padding:6px 8px;font:inherit}' +
      '#asst button{background:#1b2432;border:1px solid #2b3747;border-radius:8px;color:#cfd8e6;padding:6px 9px;font:inherit;cursor:default}' +
      '#asst button:hover{background:#233045}' +
      '#asst button.on{background:#2a3b52;color:#fff}' +
      '#asst .aconf{display:flex;gap:6px;align-items:center;padding:5px 0;color:#e5c07b}' +
      '#asst .aconf button{padding:3px 8px}' +
      '#asst .acfg{display:none;padding:6px 8px;border-top:1px solid #1d2634}' +
      '#asst .acfg.on{display:block}' +
      '#asst .acfg label{display:block;font-size:10.5px;color:#7d8a9d;margin-bottom:4px}' +
      '#asst .anote{display:block;font-size:10px;color:#6d7b8e;margin-top:3px}' +
      '#asst .ahd button{padding:2px 6px;font-size:11px}' +
      '#top{overflow-x:auto;scrollbar-width:thin}#top #bAsst svg{width:20px;height:20px;fill:none;stroke:#cfd8e6;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#top #bAsst.on svg{stroke:#8fe0a8}#asst.hid{display:none}#bAsst.on{background:#2a3b52;color:#fff}';
    document.head.appendChild(s);
  }

  /* the expanded panel takes its height from the timeline instead of sitting on top of the tracks */
  var tlSaved = null;
  function fitTimeline() {
    var tlEl = document.getElementById('tl');
    if (!tlEl) return;
    var h = 0; /* المساعد فوق وعايم، مفيش داعي يقلّص التايم لاين */
    if (h > 0) {
      if (tlSaved === null) tlSaved = tlEl.getBoundingClientRect().height;
      var want = Math.max(160, tlSaved - h);
      tlEl.style.height = want + 'px';
      if (window.__tl && window.__tl.layout) { try { window.__tl.layout(); } catch (e) {} }
    } else if (tlSaved !== null) {
      tlEl.style.height = '';
      tlSaved = null;
      if (window.__tl && window.__tl.layout) { try { window.__tl.layout(); } catch (e) {} }
    }
  }
  function start() {
    if (el) return;
    css(); build();
  }
  window.ASST = { profile: function () { return window.ASSTPROFILE || null; }, dictMatch: dictMatch, norm: norm, start: start, submit: submit, parse: parse, say: say, nearest: nearest, runModel: runModel, validate: validate, modelAsk: modelAsk, setStub: function (f) { STUB = f; }, getKey: getKey, setKey: setKey };
  if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(start, 300);
  else document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 300); });
})();
;
/* ==== relay-client.js ==== */
// relay-client.js — the app side of the bridge. No secret lives in this file:
// the key is pasted once into the app's own settings field and kept there.

const DEFAULT_POLL_MS = 5000;      // ask for commands every 5s
const DEFAULT_HEARTBEAT_MS = 600000; // report state even if nothing changed, every 10 min

function createRelay({ url, key, onCommand, getState, onError, pollMs = DEFAULT_POLL_MS, heartbeatMs = DEFAULT_HEARTBEAT_MS }) {
  if (!url || !key) throw new Error('relay: url and key are required');
  const base = url.replace(/\/+$/, '');
  const PAGE_ID = (function () {
    try { var p = sessionStorage.getItem('goby.pageId'); if (!p) { p = 'p' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('goby.pageId', p); } return p; }
    catch (e) { return 'p' + Math.random().toString(36).slice(2, 10); }
  })();
  window.RELAY_PAGE_ID = PAGE_ID;
  const TTL_MS = 60000;
  const firstSeen = {};
  const SEEN_KEY = 'goby.relay.seen';
  function loadSeen() { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch (e) { return new Set(); } }
  function saveSeen(s) { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...s].slice(-400))); } catch (e) {} }
  const seen = loadSeen();
  const results = {};
  let stopped = false;
  let timer = null;
  let lastState = '';
  let lastStateAt = 0;

  const headers = { 'content-type': 'application/json', 'x-relay-key': key };

  async function call(path, init = {}) {
    const res = await fetch(base + path, { ...init, headers });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`relay ${path} ${res.status} ${body.error || ''}`.trim());
    return body;
  }

  async function postState(state, done = []) {
    const json = JSON.stringify(state ?? null);
    const now = Date.now();
    const changed = json !== lastState;
    const due = now - lastStateAt > heartbeatMs;
    if (!changed && !due && done.length === 0) return;
    await call('/state', { method: 'POST', body: JSON.stringify({ done, state: state ?? null, page: PAGE_ID }) });
    lastState = json;
    lastStateAt = now;
  }

  async function tick() {
    if (stopped) return;
    let delay = pollMs;
    try {
      const { commands = [] } = await call('/commands');
      const mine = commands.filter((c) => c && c.id && !seen.has(c.id) && (!c.page || c.page === PAGE_ID));
      const others = commands.filter((c) => c && c.id && !seen.has(c.id) && c.page && c.page !== PAGE_ID);
      const now = Date.now();
      const expired = [];
      const fresh = [];
      for (const c of mine) {
        const at = +(c.at || c.ts || 0) || (firstSeen[c.id] = firstSeen[c.id] || now);
        if (now - at > TTL_MS) expired.push(c); else fresh.push(c);
      }
      if (others.length) { for (const c of others) seen.add(c.id); saveSeen(seen); }
      if (fresh.length || expired.length || others.length) {
        for (const cmd of fresh.concat(expired)) seen.add(cmd.id);
        saveSeen(seen);
        await postState(await getState(), fresh.concat(expired).concat(others).map((c) => c.id));
        for (const c of expired) results[c.id] = { ok: false, at: now, error: 'expired', version: window.BUILD_VERSION || null };
      }
      if (fresh.length) {
        for (const cmd of fresh) {
          try {
            await onCommand(cmd);
            results[cmd.id] = { ok: true, at: Date.now() };
          } catch (err) {
            results[cmd.id] = { ok: false, at: Date.now(), error: String((err && err.message) || err),
              version: window.BUILD_VERSION || (typeof VERSION !== 'undefined' ? VERSION : null),
              catalogCount: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).length : null };
            console.error('relay: command failed', cmd.id, err);
          }
        }
        await postState(await getState(), []);
      } else {
        await postState(await getState(), []);
      }
    } catch (err) {
      const msg = String((err && err.message) || err);
      console.error('relay: poll failed', msg);
      if (typeof onError === 'function') { try { onError(err); } catch (e) {} }
      // a rejected key will not fix itself: slow right down, but keep trying
      delay = / (401|403) /.test(msg) ? 30000 : Math.min(pollMs * 6, 30000);
    }
    if (!stopped) timer = setTimeout(tick, delay);
  }

  // Post the current state once at start, then begin polling.
  postState(typeof getState === 'function' ? getState() : null).catch(() => {});
  timer = setTimeout(tick, 0);

  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
    results() { return Object.assign({}, results); },
    pageId: PAGE_ID,
    async clear() {
      const { commands = [] } = await call('/commands');
      const ids = commands.filter((c) => c && c.id).map((c) => c.id);
      for (const id of ids) { seen.add(id); results[id] = { ok: false, at: Date.now(), error: 'cleared' }; }
      saveSeen(seen);
      await postState(await getState(), ids);
      return ids.length;
    },
    // Call this when something changes in the app so the state goes out right away.
    push() {
      return postState(typeof getState === 'function' ? getState() : null).catch(() => {});
    },
  };
}

// Usage in the app:
//
//   const relay = createRelay({
//     url: '<relay url>',
//     key: settings.relayKey,
//     onCommand: async (cmd) => { await runCommand(cmd.text); },   // throw to retry later
//     getState: () => ({ project: currentProject.name, clips: timeline.length, playhead, preview: '540x960', lastAction: lastActionText }),
//   });

window.createRelay = createRelay;
;
/* ==== bridge.js ==== */
/* bridge.js — الجسر الاختياري: البرنامج بيسأل الريلّاي كل 5 ثواني عن أوامر،
   بينفّذها حرفيًا (نفس الأمر ونفس الوسائط أو رفض بالسبب)، وبيرجّع اللي شايفه + صورة.
   المفتاح بيتكتب مرة في الإعدادات وبيتحفظ على الجهاز بس — مفيش مفتاح في الريبو.
   الجسر مقفول افتراضيًا؛ مقفول = مفيش سؤال ولا إرسال. */
(function () {
  var RELAY = 'https://relay-k7q2.fathyahmedesebaey2019.workers.dev';
  var K_URL = 'goby.relay.url', K_KEY = 'goby.relay.key', K_ON = 'goby.relay.on';
  var DESTRUCTIVE = { 'clip.delete': 1, 'timeline.exportWasm': 1, 'timeline.exportStart': 1 };
  var OPTIONAL = { at: 1, dur: 1, x: 1, y: 1, sc: 1, by: 1, dir: 1, which: 1, edge: 1, path: 1, value: 1, w: 1, h: 1, fps: 1, name: 1, text: 1, kind: 1, tool: 1, in: 1, out: 1, vol: 1, on: 1 };
  var st = { on: false, phase: 'off', lastAt: 0, lastCmd: '', lastErr: '', outcome: '', ran: 0 };
  var relay = null;
  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k) || ''; if (v === null || v === '') localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return ''; }
  }
  function cfg() { var k = ls(K_KEY), f = ls(K_ON); return { url: ls(K_URL) || RELAY, key: k, on: f === '1' }; }
  function save(c) {
    if (c.url !== undefined) ls(K_URL, c.url);
    if (c.key !== undefined) ls(K_KEY, c.key);
    if (c.on !== undefined) ls(K_ON, c.on ? '1' : '0');
    apply();
  }
  function spec(text) {
    var t = String(text || '').trim();
    if (!t) return { ok: false, why: 'empty' };
    if (t.charAt(0) === '{') {
      var o; try { o = JSON.parse(t); } catch (e) { return { ok: false, why: 'garbage' }; }
      return { ok: true, cmd: o.cmd || o.command, args: o.args || {} };
    }
    var m = t.match(/^([a-zA-Z][\w.]*)\s*(.*)$/);
    if (!m) return { ok: false, why: 'not_a_command_spec' };
    var args = {};
    if (m[2]) { try { args = JSON.parse(m[2]); } catch (e) { return { ok: false, why: 'garbage_args' }; } }
    return { ok: true, cmd: m[1], args: args };
  }
  function validateStrict(item) {
    var s = spec(item && item.text !== undefined ? item.text : item);
    if (!s.ok) return { ok: false, why: s.why };
    var cmd = String(s.cmd || '');
    if (!cmd) return { ok: false, why: 'no_command' };
    var cat = (window.BUS.catalog() || []).filter(function (c) { return c.name === cmd; })[0];
    if (!cat) return { ok: false, cmd: cmd, why: 'unknown_cmd' };
    var args = (s.args && typeof s.args === 'object') ? s.args : {};
    var need = Object.keys(cat.args || {}).filter(function (k) { return !OPTIONAL[k]; });
    for (var i = 0; i < need.length; i++) {
      if (args[need[i]] === undefined || args[need[i]] === null || args[need[i]] === '') return { ok: false, cmd: cmd, why: 'missing_arg:' + need[i] };
    }
    var v = window.ASST && ASST.validate ? ASST.validate({ cmd: cmd, args: args }) : { ok: true, cmd: cmd, args: args };
    if (!v.ok) return { ok: false, cmd: cmd, why: v.why || 'invalid' };
    return { ok: true, cmd: v.cmd, args: v.args || args };
  }
  function askUser(cmd) {
    return new Promise(function (res) {
      var host = document.querySelector('.alog') || document.body;
      var bar = document.createElement('div');
      bar.className = 'aconf';
      bar.innerHTML = '<span>الجسر عايز ينفّذ «' + cmd + '» — أنفّذ؟</span><button data-y="1">أيوه</button><button data-n="1">لأ</button>';
      host.appendChild(bar);
      var done = false;
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || done) return;
        done = true; bar.remove(); res(!!b.dataset.y);
      });
    });
  }
  function snapshot() {
    var o = { pageId: window.RELAY_PAGE_ID || null, version: window.BUILD_VERSION || null,
      catalogCount: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).length : null,
      commands: (window.BUS && BUS.catalog) ? (BUS.catalog() || []).slice(0, 10).map(function (c) { return c.name || c; }) : null,
      project: '', clips: null, playhead: null, preview: '', lastAction: st.lastCmd, outcome: st.outcome || null, ok: null, error: st.lastErr || null, at: Date.now() };
    try { var i = window.BUS.run('timeline.info'); if (i.ok) { o.clips = i.result.clips; o.playhead = i.result.playhead; } } catch (e) {}
    try { var cv = document.getElementById('pvcv'); if (cv) o.preview = cv.width + 'x' + cv.height; } catch (e) {}
    try { o.project = (window.PROJ && (PROJ.name || PROJ.title)) || document.title || ''; } catch (e) {}
    try { var lg = document.querySelector('.alog .aline:last-child'); o.assistant = lg ? String(lg.textContent).slice(0, 200) : ''; } catch (e) {}
    try { if (relay && relay.results) o.results = relay.results(); } catch (e) {}
    if (st.img && Date.now() - (st.imgAt || 0) < 120000) o.image = st.img;
    if (st.imgErr) o.imageError = st.imgErr;
    return o;
  }
  function capture() {
    return new Promise(function (res) {
      try {
        var cvs = Array.prototype.slice.call(document.querySelectorAll('canvas')).filter(function (c) { return c.offsetWidth > 40 && c.offsetHeight > 20 && c.width > 0; });
        if (!cvs.length) return res({ error: 'no_canvas' });
        var W = Math.min(1280, Math.max.apply(null, cvs.map(function (c) { return c.width; })));
        var H = Math.min(1600, cvs.reduce(function (a, c) { return a + Math.round(c.height * (W / c.width)); }, 0));
        var out = document.createElement('canvas'); out.width = W; out.height = H;
        var g = out.getContext('2d'); g.fillStyle = '#101014'; g.fillRect(0, 0, W, H);
        var y = 0;
        for (var i = 0; i < cvs.length && y < H; i++) { var c = cvs[i], h = Math.round(c.height * (W / c.width)); try { g.drawImage(c, 0, y, W, h); } catch (e) {} y += h; }
        var q = 0.72, data = out.toDataURL('image/jpeg', q), tries = 0;
        while (data.length * 0.75 > 300 * 1024 && tries < 6) {
          tries++; var sc = Math.sqrt((300 * 1024) / (data.length * 0.75));
          var c2 = document.createElement('canvas'); c2.width = Math.max(80, Math.round(out.width * sc)); c2.height = Math.max(60, Math.round(out.height * sc));
          c2.getContext('2d').drawImage(out, 0, 0, c2.width, c2.height); out = c2; q = Math.max(0.4, q - 0.08); data = out.toDataURL('image/jpeg', q);
        }
        res({ dataUrl: data, bytes: Math.round(data.length * 0.75), w: out.width, h: out.height });
      } catch (e) { res({ error: String(e && e.message || e).slice(0, 80) }); }
    });
  }
  function onCommand(item) {
    return new Promise(function (resolve, reject) {
      st.lastAt = Date.now(); st.phase = 'connected';
      var v = validateStrict(item);
      if (!v.ok) {
        st.lastCmd = v.cmd || ''; st.lastErr = v.why; st.outcome = 'refused_validation'; paint();
        return reject(new Error(v.why));
      }
      var go = function () {
        var res = window.BUS.run(v.cmd, v.args || {});
        st.lastCmd = v.cmd; st.lastErr = res.ok ? '' : String(res.error || 'failed');
        st.outcome = res.ok ? 'executed' : 'failed_in_bus';
        if (res.ok) st.ran++;
        paint();
        /* صورة الشاشة بعد كل أمر — لو فشلت، الـ state بيتبعت من غيرها */
        capture().then(function (cap) {
          if (cap && cap.dataUrl) { st.img = cap.dataUrl; st.imgAt = Date.now(); st.imgErr = ''; }
          else { st.imgErr = (cap && cap.error) || 'capture_failed'; }
          if (res.ok) return resolve(); else return reject(new Error(st.lastErr));
        }).catch(function (e) { st.imgErr = String(e && e.message || e).slice(0, 60); if (res.ok) resolve(); else reject(new Error(st.lastErr)); });
      };
      if (DESTRUCTIVE[v.cmd]) {
        return askUser(v.cmd).then(function (yes) {
          if (!yes) { st.lastCmd = v.cmd; st.lastErr = 'refused_by_user'; st.outcome = 'refused_by_user'; paint(); return reject(new Error('refused_by_user')); }
          go();
        });
      }
      go();
    });
  }
  function apply() {
    var c = cfg();
    if (relay) { try { relay.stop(); } catch (e) {} relay = null; }
    st.on = !!c.on;
    if (!st.on) { st.phase = 'off'; paint(); return; }
    if (!c.key) { st.phase = 'nokey'; paint(); return; }
    if (!window.createRelay) { st.phase = 'noclient'; paint(); return; }
    st.phase = 'waiting'; paint();
    relay = window.createRelay({ url: c.url, key: c.key, onCommand: onCommand, getState: function () { return snapshot(); }, pollMs: 5000, heartbeatMs: 600000,
      onError: function (err) {
        var m = String((err && err.message) || err);
        st.lastErr = m;
        st.phase = / (401|403) /.test(m) ? 'badkey' : 'offline';
        paint();
      } });
  }
  function paint() {
    var el = document.getElementById('brstate');
    if (!el) return;
    var t = st.lastAt ? new Date(st.lastAt).toLocaleTimeString('ar-EG') : '';
    var ver = window.BUILD_VERSION ? (' · النسخة ' + window.BUILD_VERSION) : '';
    el.textContent = st.phase === 'off' ? ('الجسر: مقفول' + ver + ' — دوس تشغيل')
      : st.phase === 'nokey' ? ('الجسر: مش متصل — المفتاح ناقص. الصقه في الخانة اللي فوق مرة واحدة وبيتحفظ على الجهاز بس' + ver)
        : st.phase === 'noclient' ? ('الجسر: مش قادر يبدأ — عميل الجسر مش متحمّل' + ver)
          : st.phase === 'connected' ? ('الجسر: متصل' + ver + ' — آخر تبادل ' + t + ' · ' + st.ran + ' أمر')
            : st.phase === 'badkey' ? ('الجسر: المفتاح مرفوض من الريلّاي — اتأكد من المفتاح (أو امسحه من الخانة اللي فوق)' + ver)
              : st.phase === 'offline' ? ('الجسر: الشبكة مش رادة — بيحاول تاني كل نص دقيقة' + ver)
                : ('الجسر: مستني الاتصال' + ver);
    el.dataset.phase = st.phase;
    var btn = document.getElementById('asstRelayOn');
    if (btn) btn.textContent = st.on ? 'إيقاف' : 'تشغيل';
  }
  try { fetch('version.json').then(function (r) { return r.json(); }).then(function (v) { if (v && v.version) window.SERVER_VERSION = v.version; }).catch(function () {}); } catch (e) {}
  window.ASSTBRIDGE = {
    clearQueue: function () { try { return relay ? relay.clear().catch(function () { return -1; }) : Promise.resolve(0); } catch (e) { return Promise.resolve(0); } },
    cfg: function () { return { url: ls(K_URL) || RELAY, keySet: !!ls(K_KEY), on: ls(K_ON) === '1' }; },
    keyValue: function () { return ls(K_KEY) || ''; },
    save: save, paint: paint, state: function () { return Object.assign({}, st); }, snapshot: snapshot,
    capture: capture, validateStrict: validateStrict, apply: apply, _onCommand: onCommand, url: RELAY
  };
  apply();
})();
;
/* ==== app.js ==== */
window.BUILD_VERSION="0.99.472";
var DEF_FONT="Cairo Black",LAT_FALLBACK=["Cairo Black","Cairo","Arial","sans-serif"];
const $=s=>document.querySelector(s);

/* ===== أولوية التفاعل: الشغل الخلفي يسيب الطريق لأول دوسة =====
   ~12 لوب خلفي (مصغّرات، معاينات، حرّاس layout) شغالين على الطول، كل واحد 40–160 مللي،
   فدوسة play بتستنى في الطابور. العلامة دي بتتحدد مع أي تفاعل (pointerdown/keydown/play)
   وبتفضل 500 مللي، وكل لوب خلفي بيشوفها ويأجّل نفسه دورة. العلامة بتتشال بالوقت لوحدها
   فمفيش لوب بيفضل واقف. */
window.__GM_URGENT=0;
window.__GM_URG_MARK=function(){try{window.__GM_URGENT=performance.now()+500}catch(e){}};
window.__GM_URG=function(){try{return performance.now()<window.__GM_URGENT}catch(e){return false}};
try{
 ['pointerdown','keydown','wheel','touchstart'].forEach(function(ev){
  window.addEventListener(ev,function(){window.__GM_URG_MARK()},{capture:true,passive:true});
 });
}catch(e){}
try{window.__gobySessionStart=window.__gobySessionStart||Date.now()}catch(e){}
const VERSION=(window.BUILD_VERSION||"0.0.0");
const S={w:1920,h:1080,dur:12,t:0,playing:false,zoom:80,sel:null,msel:[],defDur:5,prop:null,uid:1,q:.5,loop:false,fonts:["Cairo Black","Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi","Noto Kufi Arabic","Arial"],
 tracks:[{id:1,k:"fx",n:"مؤثرات",op:1,blend:"normal"},{id:2,k:"text",n:"نص"},{id:3,k:"shape",n:"عناصر"},{id:4,k:"media",n:"فيديو 1"},{id:5,k:"bg",n:"خلفية"},{id:6,k:"audio",n:"صوت 1"}],tid:7,clips:[],media:[]};
const cv=$("#cv"),cx=cv.getContext("2d");
let hist=[],redo=[];
try{
 document.addEventListener("pointerdown",e=>{
  const t=e.target;
  if(t.closest("#insp")||t.closest("#audMix")||t.closest("#stPanel")||t.closest("#cm")){
   if(t.tagName==="INPUT"&&t.type!=="range"&&t.type!=="checkbox")return;
   snap()}
 },true);
 document.addEventListener("focusin",e=>{
  const t=e.target;
  if((t.closest("#insp")||t.closest("#audMix"))&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA")&&t.type!=="range")snap();
 },true);
}catch(e){}
function histBytes(){let b=0;for(const x of hist)b+=x.length;return b}
function histUI(){try{const u=$("#bUndo"),r=$("#bRedo");
 if(u){u.disabled=!hist.length;u.dataset.tip="تراجع"+(hist.length?" ("+hist.length+" خطوة)":"");u.title=u.dataset.tip}
 if(r){r.disabled=!redo.length;r.dataset.tip="إعادة"+(redo.length?" ("+redo.length+" خطوة)":"");r.title=r.dataset.tip}}catch(e){}}
function snap(){
 const j=JSON.stringify({c:S.clips,t:S.tracks});
 if(hist.length&&hist[hist.length-1]===j){S.dirty=true;return}
 hist.push(j);
 while(hist.length>60||(hist.length>10&&histBytes()>6e6))hist.shift();
 redo=[];S.dirty=true;histUI()}
function redoStep(){if(!redo.length)return;hist.push(JSON.stringify({c:S.clips,t:S.tracks}));
 while(hist.length>60||(hist.length>10&&histBytes()>6e6))hist.shift();
 restore(redo.pop());histUI()}
try{window.redoStep=redoStep;window.snap=snap;window.histUI=histUI}catch(e){}
function toast(m){const t=$("#toast");t.textContent=m;t.style.display="block";clearTimeout(toast.i);toast.i=setTimeout(()=>t.style.display="none",1800)}
function stNote(m,ms){try{const t=$("#toast");if(!t)throw 0;t.textContent=String(m==null?"":m);t.style.display="block";clearTimeout(stNote.i);stNote.i=setTimeout(()=>t.style.display="none",ms||3600)}catch(e){try{console.warn(m)}catch(x){}}}
const KN={media:"فيديو",audio:"صوت",text:"نص",shape:"عناصر",bg:"خلفية",fx:"مؤثرات"};
function newTrack(k,after){const n=S.tracks.filter(t=>t.k===k).length+1;const tr={id:S.tid++,k,n:KN[k]+" "+n};
 let i=S.tracks.map(t=>t.k).lastIndexOf(k);
 if(i>=0){if(k==="media")S.tracks.splice(i,0,tr);else S.tracks.splice(i+1,0,tr);return tr}
 if(k==="audio"){S.tracks.push(tr);return tr}
 const OV=["fx","text","shape"];let lastOv=-1;S.tracks.forEach((t,ix)=>{if(OV.indexOf(t.k)>=0)lastOv=ix});
 S.tracks.splice(lastOv+1,0,tr);
 if(lastOv>=0){try{toast("المسار الجديد اتحط تحت مسارات النص — اسحبه فوق لو عايزه يغطيها")}catch(e){}}
 return tr}
function kindOfTrack(id){const t=S.tracks.find(x=>x.id===id);return t?t.k:null}
function noOverlap(trackId,c){return !S.clips.some(o=>o!==c&&o.track===trackId&&o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6)}
function placeFree(c,prefId){const k=kindOfTrack(prefId)||kindOfTrack(c.track)||"media";
 const cands=S.tracks.filter(t=>t.k===k).map(t=>t.id),order=[prefId,...cands.filter(id=>id!==prefId)].filter(id=>id!=null);
 for(const id of order)if(noOverlap(id,c))return{id,made:false};
 const tr=newTrack(k);return{id:tr.id,made:true}}
/* قفز لأعلى: لو العناصر وقعت على مكان مشغول، تروح لأقرب مسار من نفس النوع فوق فيه مكان فاضي، وإلا يتعمل مسار جديد فوق المسار الأصلي (الكل مع بعض) */
function jumpUp(list,fromId){const k=kindOfTrack(fromId)||kindOfTrack(list[0].track)||"media";const idx=S.tracks.findIndex(t=>t.id===fromId);
 const fits=id=>list.every(c=>S.clips.every(o=>o===c||list.includes(o)||o.track!==id||!(o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6)));
 for(let i=idx-1;i>=0;i--){const t=S.tracks[i];if(t.k!==k||t.lock||t.hid)continue;if(fits(t.id)){list.forEach(c=>c.track=t.id);return{id:t.id,made:false}}}
 const n=S.tracks.filter(t=>t.k===k).length+1;const tr={id:S.tid++,k,n:KN[k]+" "+n};S.tracks.splice(Math.max(0,idx),0,tr);list.forEach(c=>c.track=tr.id);return{id:tr.id,made:true}}
function freeTrack(k,st,du){const ts=S.tracks.filter(t=>t.k===k);if(k!=="media"&&k!=="audio")return ts[0]||newTrack(k);
 for(const t of ts){if(!S.clips.some(o=>o.track===t.id&&o.start<st+du&&st<o.start+o.dur))return t}return newTrack(k)}
function addTrack(k){snap();newTrack(k);buildTL();toast("تم إضافة مسار "+KN[k])}
function delTrack(id){const tr=S.tracks.find(t=>t.id===id);if(S.tracks.filter(t=>t.k===tr.k).length<2&&(tr.k==="media"||tr.k==="audio"))return toast("لازم يفضل مسار واحد");snap();S.clips=S.clips.filter(c=>c.track!==id);S.tracks=S.tracks.filter(t=>t.id!==id);S.sel=null;buildTL();insp();req()}
function addClip(c,sel=true){
 try{if(arguments[1]!==false)S.__demo=false}catch(e){}c.id=S.uid++;c.start??=S.t;c.dur??=(S.defDur||5);
 /* الخلفية بتستبدل اللي قبلها: المستخدم بيختار خلفية عشان يغيّرها، مش عشان القديمة تفضل
    مستخبية تحته وتطلع بعد ما الجديدة تخلص. بنشيل كليبات الخلفية اللي بتتقاطع مع المدى
    الجديد، والجديدة بتاخد نفس المسار. الشيل بيحصل قبل snap() فالتراجع بيرجّع الاتنين
    في خطوة واحدة. */
 let _bgOld=0,_bgTrack=null;
 try{
  if(c.type==="bg"){
   const _s=+c.start||0,_e=_s+(+c.dur||(S.defDur||5));
   const _dead=(S.clips||[]).filter(o=>o&&o!==c&&o.type==="bg"&&(+o.start||0)<_e-1e-6&&(+o.start||0)+(+o.dur||0)>_s+1e-6);
   if(_dead.length){
    _bgOld=_dead.length;_bgTrack=_dead[0].track;
    S.clips=S.clips.filter(o=>_dead.indexOf(o)<0);
    if(_dead.some(o=>String(o.id)===String(S.sel)))S.sel=null;
   }
  }
 }catch(e){}
 if(typeof c.track==="string")c.track=(_bgTrack!=null?_bgTrack:freeTrack(c.track,c.start,c.dur).id);
 /* لو المسار اللي وقع عليه العنصر مشغول في نفس اللحظة، بنحطه على أول مسار
    فاضي من نفس النوع (وبنعمل مسار جديد لو كله مشغول) بدل ما يتكدس فوق غيره
    ويختفي. ده placeFree اللي كان مكتوب ومش مستعمل. */
 try{if(!noOverlap(c.track,c)){const _pf=placeFree(c,c.track);if(_pf&&_pf.id!=null)c.track=_pf.id}}catch(e){}
 c.p??={};if(c.type==="text"&&!c.p.font)c.p.font=DEF_FONT;c.trIn??="none";c.trOut??="none";c.trD??=.5;c.filt??="none";snap();S.clips.push(c);
 /* استبدال الخلفية عملية واحدة للمستخدم، فسجل التراجع (HIST في gm-keys) بيسجّل
    خطوة واحدة زي أي إضافة عنصر — دوسة تراجع واحدة بترجّع الخلفية القديمة. */
 try{if(_bgOld)toast("الخلفية القديمة اتشالت")}catch(e){}
 /* النص الجديد افتراضيًا بيتكتب كلمة كلمة ومتزامن مع الصوت اللي تحته */
 try{if(c.type==="text"&&(!c.words||!c.words.length)&&!c.cap)capFit(c)}catch(e){}
 if(c.start+c.dur>S.dur)S.dur=Math.ceil(c.start+c.dur);if(sel)S.sel=c.id;
 /* الكاميرا 3D شغالة؟ الطبقة الجديدة تدخل المشهد فوراً بدل ما تفضل مسطّحة */
 try{if(window.CAM3&&S.cam3&&S.cam3.on&&CAM3.ensure3D)CAM3.ensure3D(true)}catch(e){}
 /* إضافة عنصر واحد بتبني فورًا زي الأول؛ لكن إضافة كتير في نفس اللحظة (استيراد/لصق) بتتبني مرة واحدة
    في آخر الطابور بدل ما تعيد بناء التايم لاين لكل عنصر */
 if(!_tlB){_tlB=1;tlTouch([c.track]);buildTL();Promise.resolve().then(function(){_tlB=0;if(_tlBq){_tlBq=0;try{buildTL()}catch(e){}}})}else{_tlBq=1;window.__TLPATCH=null}
 req();inspSoon();try{stAudioPrep()}catch(e){}return c}
let _tlB=0,_tlBq=0;
/* لوحة الخصائص بتتبني بعد ما التايم لاين يرسم — بناؤها بيفرض layout على الصفحة كلها
   وكان بيأخّر أول فريم بعد إضافة العنصر. إضافة كتير في نفس اللحظة بتتجمع في مرة واحدة. */
let _inspS=0;
function inspSoon(){if(_inspS)return;_inspS=1;const run=function(){_inspS=0;try{insp()}catch(e){}};if(window.requestIdleCallback)requestIdleCallback(run,{timeout:220});else requestAnimationFrame(run)}
const sel=()=>clipById(S.sel);
function clipById(v){return (S.clips||[]).find(c=>String(c.id)===String(v))}
function isSel(c){return !!c&&(c.id===S.sel||(S.msel||[]).includes(c.id))}
function mselList(){const a=(S.msel||[]).map(id=>clipById(id)).filter(Boolean);const p=sel();if(!a.length)return p?[p]:[];if(p&&!a.some(c=>c.id===p.id))a.unshift(p);return a}
function setSel(ids,primary){S.msel=[...new Set(ids)];S.sel=primary??(S.msel[0]??null);buildTL();insp()}
function selectAllClips(){const ids=S.clips.filter(c=>{const t=S.tracks.find(x=>x.id===c.track);return !(t&&t.hid)}).map(c=>c.id);
 if(!ids.length){toast("مفيش عناصر على التايم لاين");return}
 setSel(ids,ids[0]);toast("اتحدد "+ids.length+" عنصر — Delete يحذفهم، Ctrl+D ينسخهم، والسحب بتحركهم كلهم")}

// ================= RENDER =================
const GCV=[document.createElement("canvas"),document.createElement("canvas")];
function glActive(t){for(const c of S.clips){if(t<c.start||t>=c.start+c.dur)continue;const lt=t-c.start,ti=TRANS[c.trIn],to=TRANS[c.trOut];
  if(ti&&ti.gl!==undefined&&lt<c.trD)return{c,i:ti.gl,p:lt/c.trD,inn:true};const rem=c.dur-lt;if(to&&to.gl!==undefined&&rem<c.trD)return{c,i:to.gl,p:1-rem/c.trD,inn:false}}return null}
let MB=1,MBF=0;
function clipXform(c,t,w,h){const P=c.kf?Object.assign({},c.p,kfP(c,t-c.start)):c.p,o=trState(c,t,w,h);return{x:(P.x??.5)*w+o.tx,y:(P.y??.5)*h+o.ty,s:o.s*(P.sc||1),r:o.rot+(P.rot||0)}}
const MBLAY=document.createElement("canvas");
function drawClipMB(ctx,c,t,w,h){const mb=c.p.mb||0;if(mb<=0||c.type==="bg")return drawClip(ctx,c,t,w,h);
 const sh=.004+mb*.04,a=clipXform(c,t-sh,w,h),b=clipXform(c,t+sh,w,h),m=Math.min(w,h)*.5;
 const d=Math.hypot(b.x-a.x,b.y-a.y)+Math.abs(b.r-a.r)*m+Math.abs(b.s-a.s)*m;
 if(d<1.2)return drawClip(ctx,c,t,w,h);
 const k=Math.min(26,Math.max(3,Math.round(3+mb*4+d/14)));
 /* مسار الحركة بيترسم في طبقة لوحده بالجمع (lighter) وبعدين يتلزق مرة واحدة.
    الرسم المباشر على الكادر كان بيعتّم الصورة: كل لقطة بتترسم بشفافية صغيرة
    فوق الأسود فدقة اللون بتضيع مع كل تراكم (الخلفية 31 كانت بتبقى 1). */
 const cv=ctx.canvas,W=cv.width|0,H=cv.height|0;
 if(!W||!H)return drawClip(ctx,c,t,w,h);
 if(MBLAY.width!==W||MBLAY.height!==H){MBLAY.width=W;MBLAY.height=H}
 const g=MBLAY.getContext("2d");
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.clearRect(0,0,W,H);
 let M=null;try{M=ctx.getTransform()}catch(e){M=null}
 g.setTransform(M||new DOMMatrix([CS||1,0,0,CS||1,0,0]));
 /* متوسط جاري: أول لقطة كاملة، وكل لقطة بعدها بوزن 1/(i+1) — النتيجة متوسط
    اللقطات بالظبط (source-over عادي، مش جمع) فالصورة ما بتفتحش ولا بتعتّم. */
 /* ذيل الحركة الأول (لقطات خفيفة)، وبعده الفريم الحالي كامل في الآخر:
    كده سطوع الفريم مضمون 100% ومفيش تعتيم من التراكم، والذيل بيبان حوالين
    حواف العنصر المتحرك — اللي هو بالظبط اللي المفروض يبان. */
 const oM=MB,oF=MBF;MBF=oF;
 for(let i=0;i<k;i++){MB=oM/(i+1);drawClip(g,c,t,w,h,-sh+2*sh*i/(k-1));}
 MB=oM;MBF=oF;
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.filter="none";
 ctx.drawImage(MBLAY,0,0);ctx.restore()}
const LAYC=document.createElement("canvas");
const BLMODES={normal:"source-over",add:"lighter",screen:"screen",multiply:"multiply",overlay:"overlay",
 "soft-light":"soft-light","hard-light":"hard-light",difference:"difference",exclusion:"exclusion",
 darken:"darken",lighten:"lighten","color-dodge":"color-dodge","color-burn":"color-burn",hue:"hue",saturation:"saturation",color:"color",luminosity:"luminosity"};
const BLNAMES={normal:"عادي",add:"جمع (إضاءة)",screen:"شاشة",multiply:"ضرب",overlay:"تراكب","soft-light":"ضوء ناعم","hard-light":"ضوء قوي",difference:"فرق",exclusion:"استبعاد",darken:"تغميق",lighten:"تفتيح","color-dodge":"تفتيح لوني","color-burn":"حرق لوني",hue:"تدرج",saturation:"تشبع",color:"لون",luminosity:"سطوع"};
function lIcon(k,sz){const P={eye:'<path d="M1.5 12S5 5.5 12 5.5 22.5 12 22.5 12 19 18.5 12 18.5 1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.2"/>',
 eyeoff:'<path d="M3 3l18 18"/><path d="M10.6 6.1A9.9 9.9 0 0 1 12 6c7 0 10.5 6 10.5 6a17 17 0 0 1-3.2 3.9M6.4 8.1A17.6 17.6 0 0 0 1.5 12S5 18 12 18a9.7 9.7 0 0 0 3.6-.7"/>',
 lock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7"/>',
 unlock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.6"/>',
 more:'<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>'}[k]||'';
 return `<svg width="${sz||14}" height="${sz||14}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${P}</svg>`}
const visTrack3=id=>{const tr=S.tracks.find(t=>t.id===id);return !!(tr&&!tr.hid&&(!S.tracks.some(x=>x.solo)||tr.solo))};
let CS=1;function draw(ctx,t,w,h,scale,opt){CS=scale;
 if(!opt){const g=glActive(t);if(g&&glInit()&&glProg(g.i)){const W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale));GCV.forEach(c=>{if(c.width!==W||c.height!==H){c.width=W;c.height=H}});
   draw(GCV[0].getContext("2d"),t,w,h,scale,{skip:g.inn?g.c:null});draw(GCV[1].getContext("2d"),t,w,h,scale,{skip:g.inn?null:g.c});
   const r=glRun(g.i,GCV[0],GCV[1],g.p,W,H);if(r){ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(r,0,0,ctx.canvas.width,ctx.canvas.height);ctx.setTransform(scale,0,0,scale,0,0);return}}}
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle="#000";ctx.fillRect(0,0,w,h);
 const act=S.clips.filter(c=>t>=c.start&&t<c.start+c.dur&&!(opt&&opt.skip===c)&&!(opt&&opt.onlyTrack&&c.track!==opt.onlyTrack));
 /* الطبقة تترسم بالكاميرا 3D لو عليها d3، وكاميرتها الخاصة شغالة أو كاميرا المشروع شغالة.
    القرار لكل كليب لوحده — مش بيتأثر بالكليب المحدد */
 const c3=window.CAM3&&!(opt&&opt.no3d)?act.filter(c=>{
  if(!(c.p&&c.p.d3)||c.type==="audio"||c.type==="fx"||!visTrack3(c.track))return false;
  if(c.cam3&&(c.cam3Own||(S.camMode||"clip")==="clip"))return !!c.cam3.on;
  return !!(S.cam3&&S.cam3.on);
 }):[];
 // camera shake
 const visTrack=id=>{const tr=S.tracks.find(t=>t.id===id);return !!(tr&&!tr.hid&&(!S.tracks.some(x=>x.solo)||tr.solo))};
 let sx=0,sy=0;for(const c of act)if(c.type==="fx"&&c.kind==="shake"&&visTrack(c.track)){const k=(c.p.amt||1)*w*.006;sx+=(rnd(Math.floor(t*30))-.5)*2*k;sy+=(rnd(Math.floor(t*30)+99)-.5)*2*k}
 ctx.save();ctx.translate(sx,sy);if(sx||sy){ctx.translate(w/2,h/2);ctx.scale(1.03,1.03);ctx.translate(-w/2,-h/2)}
 /* الكاميرا بتتقرر لكل كليب لوحده جوّه drawClip (كاميرا الكليب، أو كاميرا المشروع في وضع «المشروع»).
    مش بنعمل تحويل على الكادر كله، عشان ما يتضاعفش على كليب عنده كاميرته. */
 const projCam=(window.CAM&&S.camK&&S.camK.length&&(S.camMode||(((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length))?"project":"clip"))==="project")?CAM.at(t,S.camK):null;
 const anySolo=S.tracks.some(t=>t.solo);
 for(let ti=S.tracks.length-1;ti>=0;ti--){const tr=S.tracks[ti];
  if(opt&&opt.onlyTrack&&tr.id!==opt.onlyTrack)continue;
  if(tr.hid)continue;
  if(anySolo&&!tr.solo)continue;
  const cl=act.filter(c=>c.track===tr.id&&c.type!=="audio"&&c.type!=="fx"&&!c3.includes(c));
  if(!cl.length)continue;
  const op=tr.op===undefined?1:tr.op,bl=tr.blend&&tr.blend!=="normal"?tr.blend:null;
  if(op>=.999&&!bl){for(const c of cl)drawClipMB(ctx,c,t,w,h);continue}
  const cw=ctx.canvas.width,chh=ctx.canvas.height;
  if(LAYC.width!==cw||LAYC.height!==chh){LAYC.width=cw;LAYC.height=chh}
  const lc=LAYC.getContext("2d");lc.setTransform(1,0,0,1,0,0);lc.clearRect(0,0,cw,chh);
  try{lc.setTransform(ctx.getTransform())}catch(e){lc.setTransform(CS,0,0,CS,0,0)}
  for(const c of cl)drawClipMB(lc,c,t,w,h);
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.globalAlpha=Math.max(0,Math.min(1,op));ctx.globalCompositeOperation=BLMODES[bl]||"source-over";
  ctx.drawImage(LAYC,0,0);ctx.restore()}
 ctx.restore();
 if(c3.length){
  /* الكليب اللي عليه كاميرا خاصة بيترسم لوحده بكاميرته، والباقي بكاميرا المشروع */
  const isOwn=c=>(c.cam3Own||(S.camMode||"clip")==="clip")&&c.cam3;
  const own=c3.filter(isOwn),glob=c3.filter(c=>!isOwn(c));
  const _ovr=window.__CAM3OVR;
  try{
   if(glob.length){window.__CAM3OVR={cam:(S.cam3||CAM3.def()),k:S.camK3||[]};
    const ok=CAM3.render(ctx,glob,t,w,h);if(!ok)for(const c of glob)drawClipMB(ctx,c,t,w,h)}
   for(const c of own){window.__CAM3OVR={cam:c.cam3,k:c.camK3||[]};
    const ok=CAM3.render(ctx,[c],t,w,h);if(!ok)drawClipMB(ctx,c,t,w,h)}
  }finally{window.__CAM3OVR=_ovr}
 }
 if(projCam){const kx=w/(S.w||w),ky=h/(S.h||h);ctx.save();ctx.translate(w/2,h/2);ctx.scale(projCam.z,projCam.z);ctx.rotate(-(projCam.rot||0));ctx.translate(-projCam.x*kx,-projCam.y*ky)}
 for(const c of act){if(c.type!=="fx"||c.kind==="shake")continue;if(!visTrack(c.track))continue;
  if(c.kind==="libfx"&&window.STFX){libFx(ctx,c,t);continue}
  const o=OVER[c.kind];if(o)o[1](ctx,w,h,t,PAL[c.pal||0],(t-c.start)/c.dur)}
 if(projCam)ctx.restore();
}

/* كليب مؤثر من المكتبة المشتركة: بياخد الصورة اللي اترسمت لحد دلوقتي ويطبق عليها
   مؤثرات الكليب بالترتيب (نفس مسار أداة الموشن بالظبط). */
function libFx(ctx,c,t){
 try{
  const fx=(c.p&&c.p.fx)||[];if(!fx.length)return;
  const cv=ctx.canvas,W=cv.width,H=cv.height;if(!W||!H)return;
  let src=document.createElement("canvas");src.width=W;src.height=H;
  const g0=src.getContext("2d");g0.setTransform(1,0,0,1,0,0);g0.drawImage(cv,0,0);
  for(const f of fx){
   const d=document.createElement("canvas");d.width=W;d.height=H;
   const dg=d.getContext("2d");
   try{
    if(f&&f.type==="cpp3d"&&(window.CPP3D||window.CPP3D2)){
     const mod=f.family==="optics"?window.CPP3D2:window.CPP3D;
     const def=(mod&&mod.defaults)?mod.defaults(f.id):null;
     if(def&&mod.apply){
      /* إعدادات الكليب بتغلب الافتراضي: القوة والشفافية والدمج */
      for(const k of ["amount","op","blend","scale","ink","accent"]) if(f[k]!=null) def[k]=f[k];
      const amt=(f.amount==null)?1:Math.max(0,Math.min(1,+f.amount));
      if(amt<1){
       /* قوة الستايل: الستايل بيتخلط مع الأصل بنسبة القوة */
       const tmp=document.createElement("canvas");tmp.width=W;tmp.height=H;
       const tg=tmp.getContext("2d");
       mod.apply(tg,def,src,W,H,t||0,false);
       dg.drawImage(src,0,0);dg.globalAlpha=amt;dg.drawImage(tmp,0,0);dg.globalAlpha=1;
      }else mod.apply(dg,def,src,W,H,t||0,false);
     }else dg.drawImage(src,0,0);
    }else STFX.apply(dg,STFX.norm(f),src,W,H,t||0,f&&f.layer==="under")
   }catch(e){continue}
   src=d;
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
  ctx.clearRect(0,0,W,H);ctx.drawImage(src,0,0);ctx.restore();
 }catch(e){}
}
try{window.addLibFxClip=function(fx,start,dur,track){
 const t=S.tracks.find(t=>t.id===track&&t.k==="fx"&&!t.lock&&!t.hid)||S.tracks.find(t=>t.k==="fx"&&!t.lock&&!t.hid);
 if(!t&&S.tracks.some(t=>t.k==="fx"))return null;
 return addClip({type:"fx",kind:"libfx",track:t?.id??"fx",start:start==null?0:+start,
  dur:dur==null?+S.dur||6:+dur,p:{fx:fx||[{type:"fog",op:.6}]}},false);
 };
}catch(e){}

function trState(c,t,w,h){const lt=t-c.start;let o={a:1,tx:0,ty:0,s:1,sx:1,sy:1,rot:0,blur:0,clip:null,rects:null,circ:null};
 const merge=r=>{if(r.a!==undefined)o.a*=r.a;if(r.tx)o.tx+=r.tx;if(r.ty)o.ty+=r.ty;if(r.s)o.s*=r.s;if(r.sx)o.sx*=r.sx;if(r.sy)o.sy*=r.sy;if(r.rot)o.rot+=r.rot;if(r.blur)o.blur+=r.blur;if(r.clip)o.clip=r.clip;if(r.rects)o.rects=r.rects;if(r.circ!==undefined)o.circ=r.circ};
 if(c.p&&c.p.a12&&window.A12){const r=A12.eval(c.p.a12,lt);merge({tx:r.tx*w,ty:r.ty*h,sx:r.sx,sy:r.sy,s:r.s,rot:r.rot,a:r.a})}
 if(c.trIn!=="none"&&lt<c.trD)merge(TRANS[c.trIn].f(clamp(lt/c.trD),w,h,t));
 const rem=c.dur-lt;if(c.trOut!=="none"&&rem<c.trD)merge(TRANS[c.trOut].f(clamp(rem/c.trD),w,h,t));return o}
function drawClip(ctx,c,t,w,h,dt){
 c=(window.KFX&&KFX.apply(c,t))||c;
 const tr=t+(dt||0),lt=tr-c.start,ltr=t-c.start,P=c.kf?Object.assign({},c.p,kfP(c,lt)):c.p,px=(P.x??.5)*w,py=(P.y??.5)*h,o=trState(c,tr,w,h);
 if(c.parent&&window.PARENT){if(PARENT.sync)PARENT.sync(c);const pr=PARENT.xf(c,t);o.tx+=pr.tx*w;o.ty+=pr.ty*h;o.s*=pr.s;o.rot+=pr.rot;o.a*=pr.a;if(PARENT.crop)PARENT.crop(c,P,t)}
 let cxm=c.type==="media"||c.type==="bg"?w/2:px,cym=c.type==="media"||c.type==="bg"?h/2:py;
 ctx.save();
 const f=[FILT[c.filt]?.[1]||"",P.ac?"contrast(1.12) saturate(1.2) brightness(1.04)":"",(window.TM?TM.frag(c):""),o.blur?`blur(${o.blur*w/1080}px)`:""].filter(Boolean).join(" ");if(f)ctx.filter=f;
 ctx.globalAlpha=clamp(o.a)*(P.op??1)*fadeG(c,lt)*(MB||1);
 if(MBF)ctx.filter=(ctx.filter&&ctx.filter!=="none"?ctx.filter+" ":"")+`blur(${MBF*w/1080}px)`;
 if(P.sh){ctx.shadowColor="rgba(0,0,0,.6)";ctx.shadowBlur=P.sh*w/1080;ctx.shadowOffsetY=P.sh*.4*w/1080;ctx.shadowOffsetX=P.sh*.15*w/1080} if(P.bm)ctx.globalCompositeOperation=P.bm;if(P.bl)ctx.filter=(ctx.filter&&ctx.filter!=="none"?ctx.filter+" ":"")+`blur(${P.bl*w/1080}px)`;
 if(o.rects){ctx.beginPath();for(const r of o.rects)ctx.rect(r[0],r[1],r[2],r[3]);ctx.clip()}
 if(o.clip){ctx.beginPath();ctx.rect(...[o.clip[0],o.clip[1],o.clip[2]-o.clip[0],o.clip[3]-o.clip[1]]);ctx.clip()}
 if(c.type==="media"&&(P.cl||P.cr||P.ct||P.cb)){ctx.beginPath();ctx.rect(w*(P.cl||0),h*(P.ct||0),w*(1-(P.cl||0)-(P.cr||0)),h*(1-(P.ct||0)-(P.cb||0)));ctx.clip()}
 if(c.type==="media"&&P.rad){const _rr=Math.max(0,+P.rad)*(w/1080);const _x0=w*(P.cl||0),_y0=h*(P.ct||0),_ww=w*(1-(P.cl||0)-(P.cr||0)),_hh=h*(1-(P.ct||0)-(P.cb||0));ctx.beginPath();if(ctx.roundRect)ctx.roundRect(_x0,_y0,_ww,_hh,_rr);else ctx.rect(_x0,_y0,_ww,_hh);ctx.clip()}
 if(o.circ!==null){ctx.beginPath();ctx.arc(cxm,cym,Math.hypot(w,h)*o.circ,0,7);ctx.clip()}
 if(c.type==="media"||c.type==="bg"){if(P.x!==undefined)o.tx+=(P.x-.5)*w;if(P.y!==undefined)o.ty+=(P.y-.5)*h}
 const crx=Math.cos((P.rx||0)*Math.PI/180),cry=Math.cos((P.ry||0)*Math.PI/180);
 ctx.translate(cxm+o.tx,cym+o.ty);ctx.rotate(o.rot+(P.rot||0)*(c.kf&&c.kf.rot?Math.PI/180:1));ctx.transform(1,Math.sin((P.ry||0)*Math.PI/180)*.18,Math.sin((P.rx||0)*Math.PI/180)*.18,1,0,0);ctx.scale(o.s*o.sx*(P.sc||1)*(P.stx||1)*(Math.abs(cry)<.02?.02:cry),o.s*o.sy*(P.sc||1)*(P.sty||1)*(Math.abs(crx)<.02?.02:crx));ctx.translate(-cxm,-cym);
 if(c.type==="media"&&window.__cropEdit!==c.id&&(P.kx0||P.ky0||P.kx1<1||P.ky1<1)){const x0=(P.kx0||0)*w,y0=(P.ky0||0)*h;ctx.beginPath();ctx.rect(x0,y0,(P.kx1??1)*w-x0,(P.ky1??1)*h-y0);ctx.clip()}
 if(c.type==="bg"){
  /* كاش لكل كليب في المساحة المحلية، والنسخ جوّه نفس تحويل الكليب —
     فالشكل مطابق للمسار العادي في كل الحالات (انتقال/دوران/زوم). */
  const _bt=t-c.start+(P.off||0);
  if(!window.__noBgCache){
   const bw=Math.max(2,Math.round(w)),bh=Math.max(2,Math.round(h));
   const _bk=c.kind+"|"+(c.pal||0)+"|"+bw+"x"+bh+"|"+Math.floor(_bt*2);
   /* كاش الخلفية لازم يكون كانفاس حقيقي: المشاريع القديمة كانت بتحفظ الكاش نفسه
      فبيرجع كائن فاضي، ولازم نبنيه من جديد بدل ما نرمي فریم كامل */
   if(!c._bgc||!c._bgc2||typeof c._bgc2.setTransform!=="function"){c._bgc=document.createElement("canvas");c._bgk="";c._bgc2=c._bgc.getContext("2d")}
   const bc=c._bgc,b2=c._bgc2;
   if(c._bgk!==_bk){
    if(bc.width!==bw||bc.height!==bh){bc.width=bw;bc.height=bh}
    b2.setTransform(1,0,0,1,0,0);b2.clearRect(0,0,bw,bh);
    const _bgp=BG[c.kind];
    if(_bgp)_bgp[1](b2,bw,bh,_bt,PAL[c.pal||0]);
    else{b2.fillStyle=(PAL[c.pal||0]||["#101522"])[0];b2.fillRect(0,0,bw,bh)}
    c._bgk=_bk;
   }
   ctx.drawImage(bc,0,0,w,h);
  }else{
   const _bgp=BG[c.kind];
   if(_bgp)_bgp[1](ctx,w,h,_bt,PAL[c.pal||0]);
   else{ctx.fillStyle=(PAL[c.pal||0]||["#101522"])[0];ctx.fillRect(0,0,w,h)}
  }
 } else if(c.type==="shape"){const bob=P.float?Math.sin(t*2)*h*.01:0;drawShape(ctx,c.kind,px,py+bob,(P.w||.3)*w,(P.h||.3)*w,P.col||COLS[0],P.soft!==false)}
 else if(c.type==="code"){try{if(window.DRAW)DRAW.render(ctx,c,lt,w,h,P)}catch(e){}}
 else if(c.type==="text")drawText(ctx,c,lt,w,h,px,py);
 else if(c.type==="studio"&&window.STCLIP)STCLIP.draw(ctx,c,t,w,h,px,py);
 else if(c.type==="card"&&window.CARDS)CARDS.draw(ctx,c,t,w,h,px,py);
 else if(c.type==="wb")drawWB(ctx,c,lt,w,h,px,py,P);
 else if(c.type==="seq"&&window.NEST){NEST.paint(ctx,c,t,w,h,P,lt)}
 else if(c.type==="media"){const el=(window.IMGCACHE&&IMGCACHE.use(c,w,h))||(window.PXY&&PXY.use(c))||c.el;
   if(c.seq&&c.seq.length&&el&&el.getContext){const _i=Math.max(0,Math.min(c.seq.length-1,Math.floor(Math.max(0,ltr)*(c.fps||30))));const _im=c.seq[_i];if(_im&&_im.complete){const _g=el.getContext("2d");_g.clearRect(0,0,el.width,el.height);try{_g.drawImage(_im,0,0,el.width,el.height)}catch(e){}}}
   if(el&&(el.videoWidth||el.naturalWidth||el.width)){
   if(el.tagName==="VIDEO"){syncVideo(el,c,ltr)}else if(c.lot){const fr=c.lot.totalFrames,fp=c.lot.frameRate||30;try{c.lot.goToAndStop((ltr*fp)%Math.max(1,fr-1),true)}catch(e){}}
   const iw=el.videoWidth||el.naturalWidth||el.width,ih=el.videoHeight||el.naturalHeight||el.height;const k=(P.fit==="width"?w/iw:(P.fit==="contain"?Math.min:Math.max)(w/iw,h/ih))*(1+(P.kb?.1*lt/c.dur:0));
   const GG=window.GRADE&&window.GRADE.has(c.g)?c.g:null;
   if(P.key){const sc=Math.min(1,CS);const tw=Math.max(2,Math.round(w*sc)),th=Math.max(2,Math.round(h*sc));KT.width=tw;KT.height=th;const kx=KT.getContext("2d",{willReadFrequently:true});kx.clearRect(0,0,tw,th);kx.drawImage(el,tw/2-iw*k*sc/2,th/2-ih*k*sc/2,iw*k*sc,ih*k*sc);chroma(kx,tw,th,P.keyCol||"#00ff00",P.keyTol??.35,P.keySoft??.15,P);
    const gk=GG?GRADE.box(KT,tw,th,GG):null;if(gk)ctx.drawImage(gk,0,0,w,h);else ctx.drawImage(KT,0,0,w,h)}
   else{const dw=iw*k,dh=ih*k;const gc=GG?GRADE.box(el,dw*CS,dh*CS,GG):null;const _dy=(P.anc==='bottom'?h-dh:P.anc==='top'?0:h/2-dh/2);ctx.drawImage(gc||el,w/2-dw/2,_dy,dw,dh);
    if(P.refl){try{const _rh=Math.max(6,Math.min(dh*0.45,(+P.reflH||180)*(w/1080)));const _rc=document.createElement('canvas');_rc.width=Math.max(2,Math.round(dw));_rc.height=Math.max(2,Math.round(_rh));const _rg=_rc.getContext('2d');const _sh=(_rh/dh)*ih;
      _rg.save();_rg.translate(0,_rh);_rg.scale(1,-1);_rg.drawImage(gc||el,0,ih-_sh,iw,_sh,0,0,dw,_rh);_rg.restore();
      _rg.globalCompositeOperation='destination-in';const _lg=_rg.createLinearGradient(0,0,0,_rh);_lg.addColorStop(0,'rgba(0,0,0,.65)');_lg.addColorStop(1,'rgba(0,0,0,0)');_rg.fillStyle=_lg;_rg.fillRect(0,0,dw,_rh);
      ctx.save();ctx.globalAlpha*=clamp(+P.refl);ctx.drawImage(_rc,w/2-dw/2,_dy+dh,dw,_rh);ctx.restore();}catch(e){}}}}}
 ctx.restore();
}
const KT=document.createElement("canvas");
function chroma(x,w,h,col,tol,soft){const d=x.getImageData(0,0,w,h),a=d.data,kr=parseInt(col.slice(1,3),16),kg=parseInt(col.slice(3,5),16),kb=parseInt(col.slice(5,7),16);
 const cb=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b],[kcb,kcr]=cb(kr,kg,kb),T=tol*180,Sf=soft*180+1;
 for(let i=0;i<a.length;i+=4){const [pb,pr]=cb(a[i],a[i+1],a[i+2]),dd=Math.hypot(pb-kcb,pr-kcr);
  if(dd<T)a[i+3]=0;else if(dd<T+Sf){const f=(dd-T)/Sf;a[i+3]*=f;const sp=1-f;if(a[i+1]>a[i]&&a[i+1]>a[i+2])a[i+1]=Math.max(a[i],a[i+2])*sp+a[i+1]*(1-sp)}}
 x.putImageData(d,0,0)}
function syncVideo(v,c,lt){const sp=c.p.speed||1;v.playbackRate=sp;v.muted=!!c.p.mute;v.volume=clamp((c.kf&&c.kf.vol?kfVal(c,"vol",lt):(c.p.vol??1))*fadeG(c,lt));
 if(c.p.rev){if(!v.paused)v.pause();const wr=(c.p.in||0)+Math.max(0,c.dur-lt)*sp;if(Math.abs(v.currentTime-wr)>.03&&!v.seeking)v.currentTime=wr;return}
 const want=lt*sp+(c.p.in||0);
 if(S.playing){if(v.paused){v.currentTime=want;v.play().catch(()=>{})}}else{if(!v.paused)v.pause();
  if(Math.abs(v.currentTime-want)>.03&&!v.seeking){v.currentTime=want;
   /* بعد ما الـseek يخلص اطلب رسمة تانية: قبل كده المعاينة كانت تفضل واقفة على الفريم القديم */
   if(!v.__skHook){v.__skHook=1;v.addEventListener("seeked",function(){try{_rSig="";req()}catch(e){}})}}
  else if(v.seeking&&!v.__skHook){v.__skHook=1;v.addEventListener("seeked",function(){try{_rSig="";req()}catch(e){}})}}}

const RTLRE=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/,LTRRE=/[A-Za-z\u00C0-\u024F]/;
function capDir(s){if(RTLRE.test(s))return"rtl";if(LTRRE.test(s))return"ltr";return null}
function capWords(text,dur){const ws=String(text||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean);if(!ws.length)return[];
 const tot=ws.reduce((a,w)=>a+Math.max(2,w.length)+1,0),unit=dur/tot;let t=0;
 return ws.map(w=>{const d=Math.max(.14,(Math.max(2,w.length)+1)*unit);const o={s:w,t:+t.toFixed(3),d:+d.toFixed(3)};t+=d;return o})}
/* capFit: النص بيتكتب كلمة كلمة — بنقسّم السطر كلمات ونوزّع توقيتها على مدة الصوت
   اللي تحته (لو في كليب صوت متداخل)، وإلا على مدة الكليب نفسه. */
function capFit(c){
 if(!c||c.type!=="text")return;
 const txt=String(c.text||"").trim();
 if(!txt){c.cap=false;c.words=[];return}
 let st=c.start,dur=c.dur;
 try{
  const aud=(S.clips||[]).filter(a=>a!==c&&(a.type==="audio"||a.kind==="audio"||a.track==="audio"));
  if(aud.length){
   const best=aud.map(a=>({a,o:Math.min(c.start+c.dur,a.start+a.dur)-Math.max(c.start,a.start)})).sort((x,y)=>y.o-x.o)[0];
   if(best&&best.o>0.4){st=Math.max(c.start,best.a.start);dur=Math.max(.4,Math.min(best.o,c.start+c.dur-st))}
  }
 }catch(e){}
 const ws=capWords(txt,dur||c.dur||5);
 if(!ws.length){c.cap=false;c.words=[];return}
 c.words=ws.map(w=>({s:w.s,t:+(w.t+(st-c.start)).toFixed(3),d:w.d}));
 c.cap=true;
 c.p=c.p||{};if(!c.p.cm)c.p.cm="line";
}
function capDraw(ctx,c,lt,size,px,py,w,h){
 const P=c.p,par=P.dir||(RTLRE.test(c.text||"")?"rtl":"ltr"),mode=P.cm||"line";
 const sp=ctx.measureText(" ").width;
 const ws=c.words.map(x=>({s:x.s,t:x.t,dir:capDir(x.s)||par,lat:!AR_RE.test(x.s)&&LT_RE.test(x.s)}));
 ws.forEach(x=>{ctx.font=txtFont(P,size,x.lat);x.w=ctx.measureText(x.s).width});ctx.font=txtFont(P,size,false);
 const maxW=w*.86,rows=[];let cur=[],cw=0;
 for(const x of ws){const add=(cur.length?sp:0)+x.w;if(cur.length&&cw+add>maxW){rows.push(cur);cur=[x];cw=x.w}else{cur.push(x);cw+=add}}
 if(cur.length)rows.push(cur);
 const lh=size*1.3,y0=py-(rows.length-1)*lh/2,rowW=rows.map(r=>r.reduce((s,x)=>s+x.w,0)+sp*(r.length-1)),bw=Math.max(...rowW);
 let k=-1;for(let i=0;i<ws.length;i++)if(lt>=ws[i].t-.001)k=i;
 if(P.pill){rows.forEach((r,ri)=>{const wi=k>=0?r.indexOf(ws[k]):-1;
   if(mode==="word"&&wi<0)return;
   let off0=0,vw=0;
   if(mode==="word"){off0=r.slice(0,wi).reduce((s,x)=>s+x.w+sp,0);vw=ws[k].w}
   else{const vis=r.filter(x=>ws.indexOf(x)<=k);if(!vis.length)return;vw=vis.reduce((s,x)=>s+x.w,0)+sp*(vis.length-1)}
   const pad=size*.3,pw=Math.max(vw+pad*2,size*1.1);
   const edge=par==="rtl"?px+rowW[ri]/2:px-rowW[ri]/2,ph=lh*.95,pyy=y0+ri*lh;
   ctx.fillStyle=P.pill;ctx.beginPath();ctx.roundRect(par==="rtl"?edge-off0-pw+pad:edge+off0-pad,pyy-ph/2,pw,ph,size*.5);ctx.fill()})}
 rows.forEach((r,ri)=>{const y=y0+ri*lh;let x0=par==="rtl"?px+rowW[ri]/2:px-rowW[ri]/2;
  for(const x of r){const idx=ws.indexOf(x),vis=mode==="word"?(idx===k):(idx<=k);
   if(vis&&(mode!=="word"||idx===k)){const _ad=Math.min(P.animD||.22,.12);const pr=clamp((lt-x.t)/_ad);
    const an=(TANIM[P.anim||"none"]||TANIM.none)[1](pr,h,w);
    const cx=par==="rtl"?x0-x.w/2:x0+x.w/2;
    ctx.save();ctx.globalAlpha*=(an.a??1);ctx.direction=x.dir;ctx.textAlign="center";ctx.font=txtFont(P,size,x.lat);
    if(an.blur)ctx.filter=`blur(${an.blur}px)`;
    const dx=cx+(an.tx||0),dy=y+(an.ty||0);
    if(an.rot||an.sx||an.sy){ctx.translate(dx,dy);if(an.rot)ctx.rotate(an.rot);ctx.scale(an.sx||1,an.sy||1);ctx.translate(-dx,-dy)}
    if(P.ext){ctx.shadowColor="transparent";for(let q=Math.round(size*.09);q>=1;q--){ctx.fillStyle=P.ext;ctx.fillText(x.s,dx+q*.6,dy+q)}}
    if(P.glow){ctx.shadowColor=P.glow;ctx.shadowBlur=size*.5}else{ctx.shadowColor=P.shc||"transparent";ctx.shadowBlur=P.glow?size*.5:0}
    if(P.stroke){ctx.lineWidth=size*(P.sw||.12);ctx.strokeStyle=P.stroke;ctx.lineJoin="round";ctx.strokeText(x.s,dx,dy)}
    if(!P.hollow){const _wd=(c.words&&c.words[idx]&&c.words[idx].d)||0;const _kc=(P.karaoke&&lt>=x.t+_wd*.999)?(P.kcol||"#ffd166"):null;ctx.fillStyle=_kc||P.col||"#fff";ctx.fillText(x.s,dx,dy)}
    ctx.restore()}
   x0=par==="rtl"?x0-x.w-sp:x0+x.w+sp}});
 c._bb={w:bw+(P.pill?size*.9:size*.3),h:rows.length*lh};
}
function convNums(txt,style){if(!txt)return txt;if(style==="lat")return String(txt).replace(/[\u0660-\u0669]/g,function(d){return String(d.charCodeAt(0)-0x0660)});if(style==="ind")return String(txt).replace(/[0-9]/g,function(d){return String.fromCharCode(0x0660+ +d)});return txt}
function drawText(ctx,c,lt,w,h,px,py){
 const P=c.p,_ad0=c.cap?Math.min(P.animD||.22,.12):(P.animD||.6),an=(TANIM[P.anim||"none"]||TANIM.none)[1](clamp(lt/_ad0),h,w),size=(P.size||90)*(an.s||1)*(an2s(c,lt,h,w));
 if(P.numStyle){c=Object.assign({},c,{text:convNums(c.text||"",P.numStyle)})}
 ctx.save();ctx.globalAlpha*=an.a??1;if(an.blur)ctx.filter=`blur(${an.blur}px)`;
 let an2={};if(P.animOut&&P.animOut!=="none"){const rem=c.dur-lt,dd=P.animD||.6;if(rem<dd)an2=TANIM[P.animOut][1](clamp(rem/dd),h,w)}
 const mv=P.mv&&P.mv!=="none"?TMOVE[P.mv](lt,h,w):{};
 ctx.globalAlpha*=(an2.a??1);if(an2.blur)ctx.filter=`blur(${an2.blur}px)`;
 const rollY=P.roll?(h+size*1.2)-(clamp(lt/Math.max(.1,c.dur),0,1))*(h+size*2.4):0;
 ctx.translate(px+(an.tx||0)+(an2.tx||0)+(mv.tx||0),py+(an.ty||0)+(an2.ty||0)+(mv.ty||0)+rollY);ctx.rotate((an.rot||0)+(an2.rot||0)+(mv.rot||0));ctx.scale((an.sx||1)*(an2.sx||1)*(mv.s||1),(an.sy||1)*(an2.sy||1)*(mv.s||1));ctx.translate(-px,-py);
 ctx.font=txtFont(P,size,false);ctx.textAlign=P.al==="l"?"left":P.al==="r"?"right":"center";ctx.textBaseline="middle";ctx.direction="rtl";try{if(P.ls)ctx.letterSpacing=(P.ls*size).toFixed(2)+"px"}catch(e){}
 if(c.cap&&c.words&&c.words.length){capDraw(ctx,c,lt,size,px,py,w,h);ctx.restore();return}
 let txt=c.text||"";if(an.chars!==undefined)txt=txt.slice(0,Math.ceil(txt.length*an.chars));
 const maxW=w*.86,words=txt.split(" "),lines=[];let cur="";
 for(const wd of words){const tt=cur?cur+" "+wd:wd;if(mWide(ctx,tt,size,P)>maxW&&cur){lines.push(cur);cur=wd}else cur=tt}lines.push(cur);
 const lh=size*(P.lh||1.3),y0=py-(lines.length-1)*lh/2;const bw=Math.max(...lines.map(l=>mWide(ctx,l,size,P)));c._bb={w:bw+(P.pill?size*.9:size*.3),h:lines.length*lh};const ax=P.al==="l"?px-bw/2:P.al==="r"?px+bw/2:px;
 if(P.pill){const mw=Math.max(...lines.map(l=>mWide(ctx,l,size,P)))+size*.9;ctx.fillStyle=P.pill;ctx.beginPath();ctx.roundRect(px-mw/2,py-lines.length*lh/2-size*.1,mw,lines.length*lh+size*.2,size*.5);ctx.fill()}
 lines.forEach((l,i)=>{const y=y0+i*lh;
  if(P.ext){ctx.shadowColor="transparent";for(let k=Math.round(size*.09);k>=1;k--){ctx.fillStyle=P.ext;paintLine(ctx,l,ax,y,size,P,"fill",k*.6,k)}}
  if(P.hsh){ctx.shadowColor="transparent";ctx.fillStyle=P.hsh;paintLine(ctx,l,ax,y,size,P,"fill",size*.06,size*.06)}
  if(P.glow){ctx.shadowColor=P.glow;ctx.shadowBlur=size*.5}else if(P.shc!==undefined||P.shb!==undefined){ctx.shadowColor=P.shc||"#0009";ctx.shadowBlur=(P.shb??.18)*size;ctx.shadowOffsetX=(P.shx||0)*size;ctx.shadowOffsetY=(P.shy??.06)*size}else if(!P.hsh&&!P.ext){ctx.shadowColor="#0009";ctx.shadowBlur=size*.18;ctx.shadowOffsetY=size*.06}else ctx.shadowColor="transparent";
  if(P.stroke2){ctx.lineWidth=size*(P.sw||.12)*2.2;ctx.strokeStyle=P.stroke2;ctx.lineJoin="round";paintLine(ctx,l,ax,y,size,P,"stroke",0,0)}
  if(P.stroke){ctx.lineWidth=size*(P.sw||.12);ctx.strokeStyle=P.stroke;ctx.lineJoin="round";paintLine(ctx,l,ax,y,size,P,"stroke",0,0)}
  if(!P.hollow){if(P.grad){const g=ctx.createLinearGradient(0,y-size*.6,0,y+size*.6);g.addColorStop(0,P.grad[0]);g.addColorStop(1,P.grad[1]);ctx.fillStyle=g}else ctx.fillStyle=P.col||"#fff";if(P.stroke||P.stroke2)ctx.shadowColor="transparent";paintLine(ctx,l,ax,y,size,P,"fill",0,0)}});
 ctx.restore();
}
// ================= PLAYBACK =================
let raf=0,need=false,t0=0,tStart=0,actx,adest,srcs=[],fpsN=0,fpsT=performance.now();
function req(){if(need)return;need=true;requestAnimationFrame(()=>{need=false;renderNow()})}
/* إعادة رسم قسرية: renderNow بتتخطى الرسم لو البصمة ما اتغيرتش، وده بيسيب الكليب على
   رسالة «بيحمّل…» لما أداة تخلص تحميل مكتبتها أو مجسمها بعد الرسمة الأولى. */
window.reqFull=function(){try{_rSig=""}catch(e){};req()};
function sizeCanvas(){cv.width=Math.round(S.w*S.q);cv.height=Math.round(S.h*S.q);cv.style.aspectRatio=S.w+"/"+S.h}
/* اختيار جودة المعاينة: بيتحفظ في المتصفح (goby_pq) مع علامة إنه اختيار يدوي (goby_pq_manual)،
   فما بيرجعش لوحده، والمحرك التلقائي ما يقدرش يرفعه فوق اللي اختاره المستخدم. */
const PQ_KEY="goby_pq",PQ_MAN="goby_pq_manual";
function pqManual(){try{return localStorage.getItem(PQ_MAN)==="1"}catch(e){return false}}
function pqSet(v,manual){
 v=+v;if(!(v>0))return;
 S.q=v;
 try{window.__pqNow=v;window.S&&(window.S.q=v)}catch(e){}
 if(manual!==false){
  try{localStorage.setItem(PQ_KEY,String(v));localStorage.setItem(PQ_MAN,"1");window.__pqCeil=v}catch(e){}
 }else{try{window.__pqCeil=v}catch(e){}}
 try{if(typeof qLabel==="function")qLabel()}catch(e){}
 sizeCanvas();try{_rSig=""}catch(e){}req();
 try{MODS&&MODS.paint&&MODS.paint()}catch(e){}
 try{if(window.STU&&STU.resize)STU.resize()}catch(e){}
}
window.pqSet=pqSet;window.pqManual=pqManual;
let _rSig="",_tcT=0,_lo=null,_loC=null;
/* رسمة إجبارية بعد الاسترجاع: renderNow بتتخطى الرسم لو البصمة ما اتغيرتش،
   فالمعاينة كانت تفضل سودا لحد ما تدوس تشغيل. */
window.forcePaint=function(){try{_rSig="";renderNow()}catch(e){}};
let _rSigNoT="",_statT=0,_statV=false;
/* هل المشهد الحالي ساكن (مفيش حاجة بتتغير مع الوقت)؟ الفحص محفوظ ٤٠٠ مللي
   عشان مايتكررش ٣٠ مرة في الثانية على مشاريع فيها ٢٠٠٠ عنصر. */
function staticScene(){
 const now=performance.now();
 if(now-_statT<400)return _statV;
 _statT=now; _statV=true;
 try{
  if(window.CAM3&&CAM3.on&&CAM3.on()){_statV=false;return _statV}
  for(const c of S.clips||[]){
   if(c.type==="media"){ if(c.el&&c.el.tagName==="VIDEO"){_statV=false;break} continue }
   if(c.type==="studio"){_statV=false;break}
   if(c.kf&&Object.keys(c.kf).length){_statV=false;break}
   const p=c.p||{};
   if(p.anim||p.motion||p.fx||p.filt||p.kenburns||p.typewriter||p.auto){_statV=false;break}
   if(c.filt&&c.filt!=="none"){_statV=false;break}
  }
 }catch(e){_statV=false}
 return _statV;
}
function renderNow(){
 /* مفيش إعادة رسم لو مفيش تغيير فعلي */
 const _sc=sel();
 /* حالة كاميرا 3D جزء من البصمة: قبل كده تعديل أي إعداد كاميرا ما كانش بيلغي إعادة الرسم
    فالمعاينة ما كانتش بتتغير (اتقاس على 8 إعدادات: كلها false). */
 let _camSig="";try{_camSig=(window.CAM3&&CAM3.on&&CAM3.on())?JSON.stringify(CAM3.state()):""}catch(e){}
 /* بصمة الكليبات الظاهرة وقت المؤشر: تغيير باراميتر (نص، لون، مسافة، مدة…) كان
    ما بيلغيش إعادة الرسم، فمقابض الأدوات بتبان ميتة في الكادر. */
 /* البصمة دي بتتستخدم بس عشان نتخطى الرسم لما مفيش تغيير — وده مش بيحصل أثناء
    التشغيل (التشغيل بيرسم كل فريم مهما كانت البصمة). فحسابها كل فريم كان شغل ضايع:
    لفة على كل الكليبات + ٣ JSON.stringify لكل كليب ظاهر = كلام جاهز للـGC ٣٠ مرة
    في الثانية (كانت ٦.٧٪ من وقت الـmain thread في التشغيل). */
 let _clipSig="";try{if(!S.playing){const _a=[];for(const c of S.clips){if(S.t>=c.start-.001&&S.t<=c.start+c.dur+.001)_a.push(c.id+":"+JSON.stringify(c.p||{})+":"+JSON.stringify((c.st&&c.st.params)||{})+":"+JSON.stringify(c.kf||{}))}_clipSig=_a.join(";").slice(0,6000)}}catch(e){}
 const sig=S.t.toFixed(3)+"|"+S.w+"x"+S.h+"|"+S.clips.length+"|"+(_sc&&_sc.id)+"|"+S.q+"|"+(S.playing?1:0)+"|"+_camSig+"|"+_clipSig;
 if(sig===_rSig&&!S.playing&&!window.__pvDrag&&!window.__pvHover)return;
 /* مشهد ساكن (صور/نص/خلفيات بدون فيديو أو كي فريمات أو أداة استوديو): الصورة
    اللي على الشاشة هي نفسها كل فريم، فإعادة رسمها ٣٠ مرة في الثانية شغل ضايع
    وبيعطّل التشغيل. بنرسم بس لما يتغير المشهد نفسه (كليب يبدأ/يخلص أو باراميتر).
    كانت المعاينة بتقع لـ ١٩ فريم/ث في مشروع صور+نص ثابت. */
 const sigNoT=S.w+"x"+S.h+"|"+S.clips.length+"|"+(_sc&&_sc.id)+"|"+S.q+"|"+_camSig+"|"+_clipSig;
 if(S.playing&&staticScene()&&sigNoT===_rSigNoT){ return }
 _rSigNoT=sigNoT;
 _rSig=sig;
 if(S.playing){
  /* أثناء التشغيل: رسم على دقة أقل ورفعه للشاشة — الشكل نفسه، شغل أقل */
  const q=Math.max(.25,S.q*.55),wq=Math.max(2,Math.round(S.w*q)),hq=Math.max(2,Math.round(S.h*q));
  /* وأدوات الاستوديو كمان بترسم على دقة أقل وهي شغالة: الكارت بالحجم الكامل كل فريم كان أغلى جزء في المعاينة */
  if(window.STCLIP)STCLIP.pq=Math.max(.35,Math.min(1,q*1.5));
  if(!_lo){_lo=document.createElement("canvas");_loC=_lo.getContext("2d")}
  if(_lo.width!==wq||_lo.height!==hq){_lo.width=wq;_lo.height=hq}
  draw(_loC,S.t,S.w,S.h,q);
  cx.setTransform(1,0,0,1,0,0);cx.imageSmoothingEnabled=true;
  cx.drawImage(_lo,0,0,cv.width,cv.height);
 }else{
  if(window.STCLIP)STCLIP.pq=1;
  draw(cx,S.t,S.w,S.h,S.q);
  if(window.__pvHover||window.__pvDrag)selBox();
 }
 const _n=performance.now();
 if(_n-_tcT>90){_tcT=_n;$("#tc").textContent=fmt(S.t)+" / "+fmt(S.dur);movePH()}
}
function fmt(t){const m=Math.floor(t/60),s=t-m*60;return String(m).padStart(2,"0")+":"+s.toFixed(2).padStart(5,"0")}
/* سياق صوت واحد للبرنامج كله. مش بنعمل resume قبل ما المستخدم يلمس الصفحة:
   كروم بيعتبره محاولة تشغيل من غير إيماءة فيطبع تحذير كل مرة، والفايدة صفر
   لأن المتصفح مش هيشغّل الصوت برضه. أول لمسة بتفتح الصوت مرة واحدة. */
let _acGesture=false;
function _acArm(){if(_acGesture)return;_acGesture=true;
 /* بنعمل الـAudioContext عند أول لمسة للصفحة (قبل دوسة play بشرطة زمن)، مش جوّه play:
    إنشاؤه أول مرة بياكل وقت في اللحظة اللي المستخدم مستني فيها الحركة. */
 const go=()=>{try{ac()}catch(e){}try{if(actx&&actx.state==="suspended")actx.resume()}catch(e){}
  window.removeEventListener("pointerdown",go,true);window.removeEventListener("keydown",go,true)};
 window.addEventListener("pointerdown",go,true);window.addEventListener("keydown",go,true)}
function ac(){if(!actx){actx=new (window.AudioContext||window.webkitAudioContext)()}
 if(actx.state==="suspended"){
  let ua=true;try{ua=!!(navigator.userActivation&&navigator.userActivation.hasBeenActive)}catch(e){}
  if(ua){try{actx.resume()}catch(e){}}else _acArm()}
 return actx}
function revBuf(b){const a=ac(),r=a.createBuffer(b.numberOfChannels,b.length,b.sampleRate);for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch).slice().reverse();r.copyToChannel(d,ch)}return r}
function bufferOf(c){if(c.buf){if(c.p.rev){if(!c.rb)c.rb=revBuf(c.buf);return c.rb}return c.buf}const a=ac();if(c.synth){const d=synth(c.synth,a.sampleRate),b=a.createBuffer(1,d.length,a.sampleRate);b.copyToChannel(d,0);return c.buf=b}return null}
function startAudio(dest){stopAudio();const a=ac();for(const c of S.clips){if(c.type!=="audio"&&!(c.type==="studio"&&c._abuf))continue;const b=c.type==="audio"?bufferOf(c):c._abuf;if(!b)continue;const end=c.start+c.dur;if(end<=S.t)continue;
  const s=a.createBufferSource();s.buffer=b;s.playbackRate.value=c.p.speed||1;const g=a.createGain();g.gain.value=((c.p.vol!=null)?c.p.vol:(c.type==="audio"?.5:1))*(c.p.gain??1);if(c.p.fi||c.p.fo||(c.p.autos&&c.p.autos.length)){const t0c=Math.max(0,S.t-c.start),rem=Math.max(.05,c.dur-t0c),N=Math.min(400,Math.max(8,Math.round(rem*40))),cv2=new Float32Array(N);for(let q=0;q<N;q++){const _tt=t0c+rem*q/(N-1);cv2[q]=(c.p.vol??.5)*(c.p.gain??1)*fadeG(c,_tt)*(typeof autoG==="function"?autoG(c,_tt):1)}try{g.gain.setValueCurveAtTime(cv2,a.currentTime+Math.max(0,c.start-S.t),rem)}catch(e){}}s.connect(g);var _o=g;if(c.p.pan){var _pn=a.createStereoPanner();_pn.pan.value=Math.max(-1,Math.min(1,c.p.pan));g.connect(_pn);_o=_pn}_o.connect(dest||(typeof audTrack==="function"?audTrack(c.track).g:a.destination));if(dest)g.connect(a.destination.constructor?dest:dest);
  const when=a.currentTime+Math.max(0,c.start-S.t),off=Math.max(0,S.t-c.start)+(c.p.in||0);s.start(when,off*(c.p.speed||1),Math.max(.01,(c.dur-Math.max(0,S.t-c.start))*(c.p.speed||1)));srcs.push(s)}}
function stopAudio(){srcs.forEach(s=>{try{s.stop()}catch(e){}});srcs=[]}
function play(){try{if(window.__GM_URG_MARK)window.__GM_URG_MARK()}catch(e){}if(S.playing)return;if(S.t>=S.dur-.01)S.t=0;S.playing=true;t0=performance.now();tStart=S.t;startAudio();try{if(window.audStartMeter)audStartMeter()}catch(e){}loop()}
function pause(){S.playing=false;stopAudio();try{if(window.audStopMeter)audStopMeter()}catch(e){}S.clips.forEach(c=>c.el?.pause?.());cancelAnimationFrame(raf);req()}
function FPS(){return +(localStorage.montage_fps||30)}
function loop(){raf=requestAnimationFrame(()=>{if(!S.playing)return;S.t=tStart+(performance.now()-t0)/1000;
 if(S.t>=S.dur){if(S.loop){S.t=0;tStart=0;t0=performance.now();startAudio()}else{S.t=S.dur;pause();return}}
 movePH(); /* الخيط بيتحرك كل فريم، مش مع إعادة الرسم */
 if(performance.now()-(S._lr||0)<1000/FPS()-3){loop();return}S._lr=performance.now();renderNow();followPH();fpsN++;if(performance.now()-fpsT>1000){$("#fps").textContent=fpsN+" fps";fpsN=0;fpsT=performance.now()}loop()})}
let _lthT=0;
function seek(t){S.t=clamp(t,0,S.dur);if(S.playing){tStart=S.t;t0=performance.now();startAudio()}req();
 clearTimeout(_lthT);_lthT=setTimeout(()=>{try{layerThumbs()}catch(e){}try{prewarmAt(S.t)}catch(e){}},220)}
/* تسخين الفيديو عند رأس التشغيل: من غير كده أول دوسة play بتستنى
   seek + تحميل الفريم (readyState=1) فالمعاينة بتفضل واقفة ~١٠٠-١٥٠ مللي. */
function prewarmAt(t){for(const c of (S.clips||[])){
 if(c.type!=="media")continue;if(!(t>=c.start&&t<c.start+c.dur))continue;
 const el=c.el;if(!el||el.tagName!=="VIDEO")continue;
 if(el.readyState>=3)continue;
 try{el.preload="auto"}catch(e){}
 const want=Math.max(0,(t-c.start)*(c.p&&c.p.speed||1)+((c.p&&c.p.in)||0));
 if(!el.seeking&&Math.abs(el.currentTime-want)>.05)try{el.currentTime=want}catch(e){}
}}
try{setTimeout(()=>{try{prewarmAt(S.t)}catch(e){}},1200)}catch(e){}
$("#play").onclick=()=>S.playing?pause():play();
$("#bStart").onclick=()=>seek(0);$("#bBack").onclick=()=>seek(S.t-1);$("#bFwd").onclick=()=>seek(S.t+1);
$("#bLoop").onclick=()=>{S.loop=!S.loop;chromeSet("bLoop","تكرار: "+(S.loop?"نعم":"لا"))};
$("#bFull").onclick=()=>cv.requestFullscreen?.();
const QL=[[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]];
$("#bQ").onclick=()=>{let i=QL.findIndex(q=>Math.abs(q[0]-S.q)<.01);if(i<0)i=QL.reduce((b,q,k)=>Math.abs(q[0]-S.q)<Math.abs(QL[b][0]-S.q)?k:b,0);pqSet(QL[(i+1)%QL.length][0],true)};
function qLabel(){chromeSet("bQ","جودة المعاينة: "+QL.find(q=>q[0]===S.q)[1])}
$("#bFloat").onclick=()=>{const p=$("#prev");p.classList.toggle("float");if(p.classList.contains("float")&&!p.dataset.pos){p.style.left="40px";p.style.top="70px";p.dataset.pos=1}setTimeout(()=>{buildTL();req()},50)};
{const p=$("#prev"),bar=document.createElement("div");bar.id="fbar";bar.textContent="⠿ اسحب لتحريك المعاينة، واسحب الركن لتغيير الحجم";p.prepend(bar);let d=null;
 bar.addEventListener("pointerdown",e=>{if(!p.classList.contains("float"))return;bar.setPointerCapture(e.pointerId);d=[e.clientX-p.offsetLeft,e.clientY-p.offsetTop]});
 bar.addEventListener("pointermove",e=>{if(d){p.style.left=clamp(e.clientX-d[0],0,innerWidth-80)+"px";p.style.top=clamp(e.clientY-d[1],0,innerHeight-60)+"px"}});bar.addEventListener("pointerup",()=>d=null)}
const ASPS=[["9:16",1080,1920],["16:9",1920,1080],["1:1",1080,1080],["4:5",1080,1350],["4:3",1440,1080]];
function aspLabel(){const a=ASPS.find(x=>x[1]===S.w&&x[2]===S.h);return a?a[0]:S.w+"×"+S.h}
/* مفتاح اللغة: بيقلب الواجهة كلها عربي/إنجليزي وبيتحفظ على الجهاز */
function langLabel(){try{return I18N.lang==="ar"?"EN":"ع"}catch(e){return "EN"}}
function langPaint(){const b=document.querySelector("#bLang");if(b){b.textContent=langLabel();b.title=(I18N.lang==="ar"?"Switch to English":"التبديل للعربية")}}
try{if(window.I18N){langPaint();I18N.autoLocalize();I18N.localize(document.body)}}catch(e){}
const _bLang=document.querySelector("#bLang");
if(_bLang)_bLang.onclick=()=>{try{I18N.setLang(I18N.lang==="ar"?"en":"ar");langPaint();_rSig="";req()}catch(e){}};
$("#bAspect").onclick=()=>{let i=ASPS.findIndex(x=>x[1]===S.w&&x[2]===S.h);const a=ASPS[(i+1)%ASPS.length];S.w=a[1];S.h=a[2];chromeSet("bAspect",a[0],a[0]);sizeCanvas();req();toast("نسبة العرض "+a[0]+" ("+S.w+"×"+S.h+")")};
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.ctrlKey||e.metaKey||e.altKey)return;/* الحروف لوحدها بس: أي تركيبة فيها Ctrl/Alt/Meta ملك gm-keys وأدواتها — قبل كده Ctrl+Alt+R كان بيعمل ripple (يحذف العنصر المحدد) وCtrl+Alt+D كان بيكرر */
 if(e.code==="Space"){e.preventDefault();S.playing?pause():play()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="a"){e.preventDefault();selectAllClips()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="d"){e.preventDefault();dup()}
 else if(e.key==="Delete"||e.key==="Backspace")delSel();else if(e.key==="ArrowLeft")seek(S.t-(e.shiftKey?1:1/30));else if(e.key==="ArrowRight")seek(S.t+(e.shiftKey?1:1/30));
 else if(e.key==="s")split();else if(e.key==="+"||e.key==="=")setZ(S.zoom*1.3);else if(e.key==="-")setZ(S.zoom/1.3);else if(e.key==="q")trimTo("l");else if(e.key==="w")trimTo("r");else if(e.key==="r")ripple();else if((e.ctrlKey||e.metaKey)&&e.key==="z"){e.preventDefault();if(e.shiftKey)redoStep();else undo()}
 else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();redoStep()}});
// ================= TIMELINE =================

function clipKind(c){
 const dur=+c.dur||0;
 if(c.type==="media"){
  const el=c.el;
  const isVid=!!(el&&(el.tagName==="VIDEO"||el.videoWidth));
  if(isVid)return "video";
  if(el&&el.tagName==="IMG")return "image";
  return (c.p&&c.p.vid)?"video":"image";
 }
 if(c.type==="audio")return dur<20?"short":"audio";
 if(["text","shape","bg"].includes(c.type))return c.type;
 if(dur<20)return "short";
 return c.type||"fx";
}
function clipClass(c){
 const k=clipKind(c);
 const m={video:"t-video",image:"t-image",audio:"t-audio",short:"t-short",text:"t-text",shape:"t-shape",bg:"t-bg",fx:"t-fx"};
 return m[k]||"t-fx";
}
function clipSrcKey(c){
 if(c.type==="media")return c.src||(c.el&&(c.el.currentSrc||c.el.src))||c.name||"";
 if(c.type==="audio")return c.src||c.name||"";
 return "";
}

const sc=$("#scroll"),lanes=$("#lanes"),inner=$("#inner");
let _lthSig="";
function layerThumbs(force){
 /* بصمة: نفس المؤشر ونفس العناصر ونفس الطبقات = مفيش داعي نرسم مصغّرات الطبقات تاني.
    قبل كده كل buildTL كان بيرسم كل طبقة من الأول (رسمة كاملة لكل طبقة). */
 const sig=S.t.toFixed(2)+"|"+S.tracks.length+"|"+S.tracks.map(t=>t.id+":"+(t.hid?1:0)).join(",")+"|"+S.clips.map(c=>c.id+":"+c.start.toFixed(2)+":"+c.dur.toFixed(2)+":"+c.track).join(",");
 if(!force&&sig===_lthSig)return;
 _lthSig=sig;
 const run=()=>{const t=S.t;document.querySelectorAll('#names canvas.lth').forEach(cv=>{const id=+cv.dataset.id;const x=cv.getContext("2d");if(!x)return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);x.fillStyle="#000";x.fillRect(0,0,cv.width,cv.height);try{draw(x,t,cv.width,cv.height,1,{onlyTrack:id})}catch(e){}})};
 if(window.__tlDrag){clearTimeout(_lthT);_lthT=setTimeout(run,160);return}
 run();
}
function clipBadges(c){
 const b=[];const add=(t,bg,tip)=>b.push(`<i class="bdg2" style="background:${bg}" title="${tip}">${t}</i>`);
 const P=c.p||{};
 if(c.filt&&c.filt!=="none")add("فلتر","#a5b4fc","فلتر: "+((typeof FILT!=="undefined"&&FILT[c.filt]&&FILT[c.filt][0])||c.filt));
 if(c.fx&&c.fx.length)add("FX"+c.fx.length,"#fcd34d","سلسلة تأثيرات: "+c.fx.length+" عقدة");
 if(c.g&&Object.keys(c.g).length)add("تلوين","#f9a8d4","تلوين سينمائي");
 if(c.lut)add("LUT","#7dd3fc","جدول ألوان LUT");
 const _af=c.p&&c.p.fx;if(_af&&(_af.low||_af.mid||_af.high||(_af.comp>0)||(_af.rev>0)))add("EQ","#fda4af","معالجة صوت: EQ / ضغط / صدى");
 if(c.mask||c.maskSrc)add("ماسك","#6ee7b7","ماسك/عزل موضعي");
 const sp=P.speed||1;if(Math.abs(sp-1)>0.01)add("×"+sp,"#fdba74","سرعة "+sp+"×");
 if(c.kf&&Object.keys(c.kf).length)add("◆","#c4b5fd","كي فريمات: "+Object.keys(c.kf).length+" خاصية");
 if(P.fi||P.fo)add("تلاشي","#93c5fd","تلاشي داخلي/خارجي");
 if(c.trIn&&c.trIn!=="none")add("دخول","#67e8f9","انتقال دخول");
 if(c.trOut&&c.trOut!=="none")add("خروج","#67e8f9","انتقال خروج");
 if(c.type==="media"&&P.rev)add("عكس","#fca5a5","الفيديو معكوس");
 if(!b.length)return "";
 return `<div class="bdgs">${b.slice(0,4).join("")}${b.length>4?`<i class="bdg2" style="background:#9fb0c8">+${b.length-4}</i>`:""}</div>`;
}
function fitZoomTL(){const w=Math.max(160,(sc.clientWidth||360)-2);return clamp(w/Math.max(.5,+S.dur||5),1,300)}
/* أيقونة مؤثرات الكليب: SVG بـ26 عقدة كانت بتتكرر على كل كليب. دلوقتي بتتحوّل مرة واحدة لصورة ويبقى الكليب عقدة واحدة بدلها (بناء التايم لاين أسرع). */
let _fxIco=null,_fxBg=null;
function fxIcoHTML(){
 if(_fxIco===null){
  try{
   const h=ICON("fx",15),m=/<svg[\s\S]*<\/svg>/.exec(h);
   if(m){let sv=m[0];if(!/xmlns=/.test(sv))sv=sv.replace("<svg",'<svg xmlns="http://www.w3.org/2000/svg"');
    /* الأيقونة بقت خلفية على الزرار نفسه بدل عقدة <i> جوه كل كليب */
    _fxBg='url(\"data:image/svg+xml;charset=utf-8,'+encodeURIComponent(sv)+'\")';_fxIco=''}
   else return h;
  }catch(e){return "FX"}
 }
 return _fxIco;
}
function fillLane(ln,tr){
const _seenSrc={};
S.clips.filter(c=>c.track===tr.id).forEach(c=>{const d=document.createElement("div");
 const _k=clipSrcKey(c);let _rep=false;
 if(_k&&c.type==="media"){if(_seenSrc[_k])_rep=true;_seenSrc[_k]=(_seenSrc[_k]||0)+1}
 d.className="clip "+clipClass(c)+(_rep?" rep":"")+(isSel(c)?" sel":"");d.dataset.id=c.id;
 d.style.left=cL(c)+"px";d.style.width=Math.max(14,c.dur*S.zoom)+"px";d.style.height=(tlH(S.tracks.find(t=>t.id===c.track))-6)+"px";d.innerHTML=`<i class="h l" title="اسحب لقص البداية — في وضع إعادة التوقيت السحب بيغيّر السرعة"></i><span class="cl">${escT(label(c))}</span>${kfMarks(c)}<i class="h r" title="اسحب لقص النهاية — في وضع إعادة التوقيت السحب بيغيّر السرعة"></i>`+(["text","shape","media","bg"].includes(c.type)?`<b class="fxb" data-id="${c.id}" title="مؤثرات الكليب">${fxIcoHTML()}</b>`:"")+clipBadges(c);ln.appendChild(d);
 if(c.type==="audio"&&!c.buf&&c.synth){try{c.buf=bufferOf(c)}catch(e){}}
 if(c.type==="audio"&&!c.buf&&!c.synth&&!c._dec&&(c.file||c.src)){c._dec=1;try{ensureClipAudio().then(()=>{c._dec=0;setTimeout(()=>{document.querySelectorAll("#lanes .clip").forEach(el2=>{const cc=clipById(el2.dataset.id);if(cc&&cc.type==="audio"&&cc.buf){const o2=el2.querySelector("canvas.cv");if(o2)o2.remove();paintClip(el2,cc)}})},80)}).catch(()=>{c._dec=0})}catch(e){c._dec=0}}
 if(_fxBg){const _fb=d.querySelector(".fxb");if(_fb){_fb.style.backgroundImage=_fxBg;_fb.style.backgroundSize="contain";_fb.style.backgroundPosition="center";_fb.style.backgroundRepeat="no-repeat"}}
 paintClip(d,c);
 if(c.type==="media"&&c.el&&c.el.tagName==="IMG"&&!c.el.complete){try{c.el.addEventListener("load",()=>{setTimeout(()=>{const el3=document.querySelector('.clip[data-id="'+c.id+'"]');if(el3){const o3=el3.querySelector("canvas.cv");if(o3)o3.remove();paintClip(el3,c)}},60)},{once:true})}catch(e){}}
});
const _srt=S.clips.filter(x=>x.track===tr.id).sort((a,b)=>a.start-b.start);
for(let qi=0;qi<_srt.length-1;qi++){const A=_srt[qi],B=_srt[qi+1];const os=B.start,oe=Math.min(A.start+A.dur,B.start+B.dur);
 if(oe-os>0.02){const nm=(B.trIn&&B.trIn!=="none"&&typeof TRANS!=="undefined"&&TRANS[B.trIn])?TRANS[B.trIn].n:"تراكب";
  const ov=document.createElement("div");ov.className="ovl";ov.style.left=(tlRTL()?(tlW()-oe*S.zoom):os*S.zoom)+"px";ov.style.width=Math.max(8,(oe-os)*S.zoom)+"px";
  ov.innerHTML=`<span>${nm} ${(oe-os).toFixed(2)}ث</span>`;ov.title="منطقة تراكب بين عنصرين: "+nm+" • "+(oe-os).toFixed(2)+" ثانية — الانتقال بيشتغل هنا";
  ln.appendChild(ov)}}
}
/* ---- buildTL تزايدي: لو اتغيّر مسار واحد بس بنعيد بناء المسار ده لوحده ---- */
let _tlFullSig="";
function scheduleRefit(){if(window.__REFIT_P)return;window.__REFIT_P=1;
 /* إعادة ضبط الزوم بعد الإضافة: تحريك الموجود بس (بدون إعادة بناء الـDOM) */
 const run=function(){window.__REFIT_P=0;
  if(TLDRAG){TLPEND=1;return}
  try{
   if(S.fitTL!==false)S.zoom=fitZoomTL();
   const zi=document.getElementById("zoom");if(zi)zi.value=S.zoom; try{[].slice.call(document.querySelectorAll("#tlbar input:not([type=range])")).forEach(function(n){if(n!==zi)n.value=Math.round(S.zoom)})}catch(_){}
   const W=S.fitTL!==false?Math.max(160,sc.clientWidth):Math.max(sc.clientWidth,(S.dur+4)*S.zoom);
   inner.style.width=W+"px";
   document.querySelectorAll("#lanes .clip").forEach(function(d){var c=clipById(d.dataset.id);if(!c)return;
    d.style.left=cL(c)+"px";d.style.width=Math.max(14,c.dur*S.zoom)+"px"});
   document.querySelectorAll("#lanes .ovl").forEach(function(o){o.remove()});
   const ru=document.getElementById("ruler");
   if(ru){let rh="";const step=S.zoom>=120?.5:S.zoom>=50?1:S.zoom>=30?2:5;const _rt=tlRTL();
    for(let t=0;t<=S.dur+4;t+=step)rh+=`<div class="tick${_rt?" rt":""}" style="left:${tX(t)}px">${fmtS(t)}</div>`;
    ru.innerHTML=rh;ru.style.width=W+"px"}
   _tlFullSig=tlStructSig();movePH();try{zwinRender()}catch(e){}
  }catch(e){try{buildTL()}catch(_){}}
 };
 if(window.requestIdleCallback)requestIdleCallback(run,{timeout:250});else setTimeout(run,120)}
function tlStructSig(){try{return S.zoom+"|"+inner.style.width+"|"+S.tracks.map(t=>t.id+(t.hid?"h":"")+(t.lock?"l":"")+(t.solo?"s":"")).join(",")+"|"+S.tracks.length}catch(e){return "?"}}
function tlTouch(ids){try{window.__TLPATCH=(window.__TLPATCH||[]).concat((ids||[]).filter(x=>x!=null))}catch(e){}}
function tlPatch(ids){
 if(!ids||!ids.length)return false;
 /* وضع «ملء العرض» مش مشكلة طالما الزوم المحسوب هو نفسه — لو اتغيّر مدة المشروع لازم rebuild كامل */
 if(S.fitTL!==false&&!window.__TLPATCH_FORCE){const z=fitZoomTL();if(Math.abs(z-(+S.zoom||0))>0.01)return false}
 if(tlStructSig()!==_tlFullSig)return false;
 const seen={};
 for(const id of ids){
  if(seen[id])continue;seen[id]=1;
  const tr=S.tracks.find(t=>t.id==id);if(!tr)return false;
  const ln=lanes.querySelector('.lane[data-id="'+id+'"]');if(!ln)return false;
  ln.innerHTML="";fillLane(ln,tr);
  const row=$("#names").querySelector('.lrow[data-id="'+id+'"]');
  if(row){const cnt=row.querySelector(".lcnt");if(cnt)cnt.textContent=S.clips.filter(c=>c.track==id).length}
 }
 $("#cnt").textContent=S.clips.length+" عنصر";movePH();try{zwinRender()}catch(e){}
 return true;
}
function buildTL(){
 // Thumbnail refreshes must not replace the element under an active pointer.
 if(TLDRAG){TLPEND=1;return}
 if(window.__TLPATCH){const _p=window.__TLPATCH;window.__TLPATCH=null;
  try{
   const _zFit=(S.fitTL!==false)?fitZoomTL():null;
   if(_zFit!==null&&Math.abs(_zFit-(+S.zoom||0))>0.01){window.__TLPATCH_FORCE=1;try{if(tlPatch(_p)){scheduleRefit();return}}finally{window.__TLPATCH_FORCE=0}}
   else if(tlPatch(_p))return;
  }catch(e){window.__TLPATCH_FORCE=0}}
 if(S.fitTL!==false){S.zoom=fitZoomTL();const zi=document.getElementById("zoom");if(zi)zi.value=S.zoom} try{[].slice.call(document.querySelectorAll("#tlbar input:not([type=range])")).forEach(function(n){if(n!==zi)n.value=Math.round(S.zoom)})}catch(_){}
 const W=S.fitTL!==false?Math.max(160,sc.clientWidth):Math.max(sc.clientWidth,(S.dur+4)*S.zoom);inner.style.width=W+"px";
 const K2L={media:"V",audio:"A",text:"T",shape:"S",fx:"FX",bg:"BG",seq:"N"};
 /* اسم المسار ما ينفعش يطلع "undefined" لو المسار اتخلق بنوع مش معروف */
 S.tracks.forEach(function(t){if(!t.n||t.n==="undefined"){t.n="مسار "+(({media:"V",audio:"A",text:"T",shape:"S",fx:"FX",bg:"BG",seq:"N"})[t.k]||"T")}});
 const TLC={media:"#3d7fd6",audio:"#2e9e6a",text:"#a63a4e",shape:"#4f9e8d",fx:"#5a6072",bg:"#3d7fd6",seq:"#8b5cf6"};
 const num={};
 /* عدّ العناصر لكل مسار مرة واحدة: كان filter جوه map = O(مسارات×عناصر) في كل إعادة بناء */
 const _cnt=new Map(); for(const c of (S.clips||[])) _cnt.set(c.track,(_cnt.get(c.track)||0)+1);
 const _solo=S.tracks.some(x=>x.solo);
 $("#names").innerHTML=S.tracks.map(t=>{const L=K2L[t.k]||"T";num[L]=(num[L]||0)+1;const tag=L+num[L];
  const n=_cnt.get(t.id)||0;
  return `<div class="lrow${t.hid?" hid":""}${t.lock?" lock":""}${t.solo?" solo":""}${(_solo&&!t.solo)?" dim":""}" data-id="${t.id}" style="height:${tlH(t)}px;--tlc:${TLC[t.k]||"#3b4256"}">
  <b class="ltag" title="نوع الطبقة: ${tag}">${L}</b><span class="lnm" data-id="${t.id}" title="${t.n} — دوس مرتين لتغيير الاسم">${t.n}</span>
  <button class="lb leye${t.hid?"":" on"}" data-id="${t.id}" title="${t.hid?"إظهار الطبقة":"إخفاء الطبقة"}">${lIcon(t.hid?"eyeoff":"eye",13)}</button>
  <button class="lb llk${t.lock?" on":""}" data-id="${t.id}" title="${t.lock?"فتح القفل":"قفل الطبقة (مش هتتعدل)"}">${lIcon(t.lock?"lock":"unlock",13)}</button>
  <button class="lb lmut${t.mute?" on":""}" data-id="${t.id}" title="كتم صوت الطبقة">M</button>
  <button class="lb lsol${t.solo?" on":""}" data-id="${t.id}" title="عزل الطبقة: تشوف وتسمع دي بس">S</button>
  <b class="lmore" data-id="${t.id}" title="إعدادات الطبقة">${lIcon("more",13)}</b><span class="lcnt" title="عدد العناصر في الطبقة">${n}</span>
  <b class="rz" data-id="${t.id}" title="اسحب لتغيير ارتفاع المسار"></b>
 </div>`}).join("");
layerThumbs();
$("#names").querySelectorAll(".leye").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 if(e.altKey){tr.solo=!tr.solo;if(tr.solo)tr.hid=false;buildTL();req();toast(tr.solo?"عزل الطبقة: "+tr.n+" (الباقي اتخبى مؤقتًا)":"إلغاء العزل: "+tr.n);return}
 tr.hid=!tr.hid;buildTL();req();toast(tr.hid?"الطبقة اتخفت: "+tr.n:"الطبقة ظهرت: "+tr.n)});
$("#names").querySelectorAll(".llk").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();tr.lock=!tr.lock;buildTL();req();toast(tr.lock?"الطبقة اتقفلت: "+tr.n:"الطبقة اتفتحت: "+tr.n)});
$("#names").querySelectorAll(".lmut").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 tr.mute=!tr.mute;try{audTrackApply(tr)}catch(e2){}
 S.clips.filter(c=>c.track===tr.id).forEach(c=>{if(c.el&&c.el.tagName==="VIDEO")try{c.el.muted=!!tr.mute}catch(e3){}});
 buildTL();req();toast(tr.mute?"الطبقة اتكتمت: "+tr.n:"صوت الطبقة رجع: "+tr.n)});
$("#names").querySelectorAll(".lsol").forEach(b=>b.onclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==b.dataset.id);if(!tr)return;snap();
 tr.solo=!tr.solo;if(tr.solo)tr.hid=false;
 try{S.tracks.forEach(x=>audTrackApply(x))}catch(e2){}
 buildTL();req();toast(tr.solo?"عزل الطبقة: "+tr.n+" — الباقي اتكتم واتخبى":"إلغاء العزل: "+tr.n)});
$("#names").querySelectorAll(".lmore").forEach(b=>b.onclick=e=>{e.stopPropagation();layerPop(+b.dataset.id,b)});
$("#names").querySelectorAll(".lrow").forEach(row=>{
 row.addEventListener("pointerdown",e=>{
  if(e.target.closest(".lb")||e.target.closest(".lmore")||e.target.closest(".rz")||e.target.closest(".xt"))return;
  const id=+row.dataset.id,tr=S.tracks.find(t=>t.id===id);if(!tr)return;
  const rows=[...$("#names").querySelectorAll(".lrow")];let moved=false,target=null;
  row.style.cursor="grabbing";
  const mv=ev=>{moved=true;const over=document.elementsFromPoint(ev.clientX,ev.clientY).find(x=>x.classList&&x.classList.contains("lrow"));
   rows.forEach(r=>r.style.boxShadow="");
   if(over&&over!==row){over.style.boxShadow="inset 0 0 0 1px var(--ac)";target=+over.dataset.id}};
  const up=()=>{row.removeEventListener("pointermove",mv);row.removeEventListener("pointerup",up);row.style.cursor="";
   rows.forEach(r=>r.style.boxShadow="");
   if(moved&&target&&target!==id){const i=S.tracks.findIndex(t=>t.id===id),j=S.tracks.findIndex(t=>t.id===target);
    if(i>=0&&j>=0){snap();const[m]=S.tracks.splice(i,1);S.tracks.splice(j,0,m);buildTL();req();toast("الطبقة اتحركت: "+m.n)}}
   else if(!moved){const ids=S.clips.filter(c=>c.track===id).map(c=>c.id);
    if(ids.length){S.msel=ids;S.sel=ids[ids.length-1];buildTL();insp();toast(ids.length+" عنصر اتحددوا من طبقة «"+tr.n+"»")}
    else toast("طبقة «"+tr.n+"» فاضية")}};
  row.addEventListener("pointermove",mv);row.addEventListener("pointerup",up);
 });
});
$("#names").querySelectorAll(".lnm").forEach(sp=>sp.ondblclick=e=>{e.stopPropagation();const tr=S.tracks.find(t=>t.id==sp.dataset.id);if(!tr)return;
 const v=prompt("اسم الطبقة:",tr.n);if(v===null)return;snap();tr.n=v.trim()||tr.n;buildTL();toast("الاسم اتغيّر: "+tr.n)});
 lanes.innerHTML="";
 S.tracks.forEach(tr=>{const ln=document.createElement("div");ln.className="lane";ln.dataset.k=tr.k;ln.dataset.id=tr.id;ln.style.height=tlH(tr)+"px";lanes.appendChild(ln);fillLane(ln,tr)});
 // ruler
 let rh="";const step=S.zoom>=120?.5:S.zoom>=50?1:S.zoom>=30?2:5;
 const _rt=tlRTL();for(let s=0;s<=S.dur+4;s+=step){rh+=`<div class="tick${_rt?" rt":""}" style="left:${tX(s)}px">${fmtS(s)}</div>`}
 $("#ruler").innerHTML=rh;$("#ruler").style.width=W+"px";
 $("#cnt").textContent=S.clips.length+" عنصر";movePH();try{zwinRender()}catch(e){}
try{_tlFullSig=tlStructSig()}catch(e){}
}
$("#names").addEventListener("pointerdown",e=>{const h=e.target.closest(".rz");if(!h)return;e.preventDefault();
 const id=+h.dataset.id,tr=S.tracks.find(t=>t.id===id);if(!tr)return;const y0=e.clientY,h0=tlH(tr);let moved=false;
 const mv=ev=>{moved=true;tr.h=clamp(h0+(ev.clientY-y0),24,140);
  const nd=h.closest("div");if(nd)nd.style.height=tr.h+"px";const ln=lanes.querySelector(`.lane[data-id="${id}"]`);if(ln)ln.style.height=tr.h+"px";
  lanes.querySelectorAll(`.lane[data-id="${id}"] .clip`).forEach(d=>{d.style.height=(tr.h-6)+"px";paintClip(d,clipById(d.dataset.id))})};
 const up=()=>{h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);if(moved){buildTL();req()}};
 h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up)});
let LAYPOP=null;
function layerPop(id,anchorEl){
 const tr=S.tracks.find(t=>t.id===id);if(!tr)return;
 if(LAYPOP){LAYPOP.remove();LAYPOP=null}
 const rect=anchorEl&&anchorEl.getBoundingClientRect?anchorEl.getBoundingClientRect():{right:400,top:300};
 const d=document.createElement("div");d.id="layPop";
 const opPct=Math.round((tr.op===undefined?1:tr.op)*100);
 d.innerHTML=`<div class="ds-card" style="padding:10px;margin:0;box-shadow:0 14px 40px #000c">
  <div class="ds-hd" style="margin-bottom:6px"><b>الطبقة: ${tr.n}</b></div>
  <label class="ds-lab">الاسم</label><input class="ds-in" id="lpName" value="${tr.n}">
  <label class="ds-lab">مزج الطبقة</label><select class="ds-in" id="lpBlend">${Object.keys(BLNAMES).map(k=>`<option value="${k}" ${((tr.blend||"normal")===k)?"selected":""}>${BLNAMES[k]}</option>`).join("")}</select>
  <label class="ds-lab">شفافية الطبقة <b class="ds-slv" id="lpOv">${opPct}%</b></label>
  <input type="range" id="lpOp" min="0" max="100" step="1" value="${opPct}">
  <div class="ds-acts"><button class="ds-btn" id="lpSolo">${tr.solo?"إلغاء العزل":"اعزل الطبقة"}</button></div>
  <div class="ds-acts"><button class="ds-btn" id="lpUp">طلّعها فوق</button><button class="ds-btn" id="lpDown">نزّلها تحت</button><button class="ds-btn" id="lpDel">حذف الطبقة</button><button class="ds-btn" id="lpClose">قفل اللوحة</button></div>
 </div>`;
 document.body.appendChild(d);
 const ph=d.offsetHeight||360;let ptop=Math.max(8,rect.top-60);if(ptop+ph>window.innerHeight-8)ptop=Math.max(8,window.innerHeight-ph-10);
 d.style.cssText=`position:fixed;z-index:60;width:230px;left:${Math.min(window.innerWidth-244,Math.max(8,rect.right+8))}px;top:${ptop}px`;
 LAYPOP=d;
 const close=()=>{if(LAYPOP){LAYPOP.remove();LAYPOP=null}};
 $("#lpName").onchange=e=>{snap();tr.n=e.target.value.trim()||tr.n;buildTL();close();toast("الاسم اتغيّر: "+tr.n)};
 $("#lpBlend").onchange=e=>{snap();tr.blend=e.target.value;req();toast("مزج الطبقة: "+BLNAMES[tr.blend])};
 $("#lpOp").oninput=e=>{tr.op=+e.target.value/100;const b=$("#lpOv");if(b)b.textContent=e.target.value+"%";req()};
 $("#lpOp").onchange=()=>{S.dirty=true};
 $("#lpClose").onclick=close;
 const move=dir=>{const i=S.tracks.indexOf(tr),j=i+dir;if(j<0||j>=S.tracks.length)return toast("مفيش مكان تاني");
  snap();S.tracks.splice(i,1);S.tracks.splice(j,0,tr);buildTL();req();
  layerPop(id,{getBoundingClientRect:()=>rect})};
 $("#lpSolo").onclick=()=>{snap();tr.solo=!tr.solo;if(tr.solo)tr.hid=false;buildTL();req();close();toast(tr.solo?"عزل الطبقة: "+tr.n:"إلغاء العزل: "+tr.n)};
 $("#lpUp").onclick=()=>move(-1);$("#lpDown").onclick=()=>move(1);
 $("#lpDel").onclick=()=>{close();delTrack(id)};
}
function waveDraw(g,w,H,pk){if(!pk||!pk.length)return;const hh=Math.max(6,H-4),y0=2;
 g.save();
 g.fillStyle="rgba(0,0,0,.28)";g.fillRect(0,0,w,H);
 const gr=g.createLinearGradient(0,y0,0,H);gr.addColorStop(0,"#ffffff");gr.addColorStop(.45,"#9fe0ff");gr.addColorStop(1,"#3f7bff");g.fillStyle=gr;
 const bw=Math.max(1.5,w/600);
 for(let x=0;x<w;x+=bw+1){const i=Math.min(pk.length-1,Math.floor(x/w*pk.length)),v=Math.max(.04,Math.min(1,pk[i]*1.25));const h2=v*hh;g.fillRect(x,y0+(hh-h2)/2,bw,h2)}
 g.strokeStyle="rgba(255,255,255,.35)";g.lineWidth=1;g.beginPath();g.moveTo(0,H/2);g.lineTo(w,H/2);g.stroke();
 g.restore()}
const PKC=new WeakMap(),THC=new WeakMap();
function peaks(buf){let p=PKC.get(buf);if(p)return p;const d=buf.getChannelData(0),n=600,b=Math.max(1,Math.floor(d.length/n));p=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=i*b;j<(i+1)*b&&j<d.length;j+=Math.max(1,b>>5))m=Math.max(m,Math.abs(d[j]));p[i]=m}PKC.set(buf,p);return p}
function thumbs(el){let t=THC.get(el);if(t)return t;t={a:[],done:false};THC.set(el,t);
 const v=document.createElement("video");v.muted=true;v.preload="auto";v.src=el.src;const N=14;let i=0,refreshId=0;
 const refresh=()=>{refreshId=0;
  if(TLDRAG){refreshId=setTimeout(refresh,120);return}
  const ids=new Set(S.clips.filter(c=>c.type==="media"&&c.el===el).map(c=>c.id));if(!ids.size)return;
  for(const node of lanes.querySelectorAll('.clip.t-video')){
   if(!ids.has(+node.dataset.id))continue;
   const c=clipById(node.dataset.id);if(!c)continue;
   if(c._pc?.parentNode===node)c._pc.remove();c._pcSig="";paintClip(node,c);
  }
 };
 const queue=()=>{if(!refreshId)refreshId=setTimeout(refresh,100)};
 const step=()=>{if(i>=N||!isFinite(v.duration)){t.done=true;queue();return}v.currentTime=Math.min(Math.max(0,v.duration-.05),v.duration*(i+.5)/N)};
 v.onloadedmetadata=step;v.onseeked=()=>{const c=document.createElement("canvas");c.width=96;c.height=54;
  try{c.getContext("2d").drawImage(v,0,0,96,54)}catch(e){}t.a.push(c);i++;if(i===1||i%4===0)queue();step()};
 v.onerror=()=>{t.done=true};return t;
}
const IMGTH=new WeakMap();
function imgThumb(el){
 let t=IMGTH.get(el);
 if(!t){const W=el.naturalWidth||el.width||1,Hh=el.naturalHeight||el.height||1;
  const k=Math.min(1,180/Math.max(W,Hh));
  t=document.createElement("canvas");t.width=Math.max(1,Math.round(W*k));t.height=Math.max(1,Math.round(Hh*k));
  try{t.getContext("2d").drawImage(el,0,0,t.width,t.height)}catch(e){}
  IMGTH.set(el,t);}
 return t;
}
/* المصغّر التقيل (فك صورة كبيرة/فيديو) بيتأجل لوقت فاضي: الكليب والمؤشر والسحب
   ميفضلوش مستنيين رسم المصغّر، والكليب بيظهر فوراً وبعدها المصغّر بيتحط مكانه */
const THQ=[];let THQrun=false;
function thPaintNow(){
 THQrun=false;
 /* ميزانية الدورة بتتحسب من بداية الدورة نفسها. قبل كده كانت بتتحسب من job.t0
    (وقت دخول العنصر الطابور)، فأول ما الدفعة تقدم عن 24 مللي كل دورة كانت
    بتخلص عنصر واحد بس — 300 كليب فيديو كانت بتاخد ~31 ثانية. */
 const _t0=performance.now();
 while(THQ.length){
  const job=THQ.shift();
  const cc=clipById(job.id);
  if(cc&&cc._pcQ){cc._pcQ=0;const node=job.d?.isConnected?job.d:lanes.querySelector('.clip[data-id="'+job.id+'"]');
   if(node)try{paintClipNow(node,cc)}catch(e){}}
  if(performance.now()-_t0>24)break;
 }
 if(THQ.length){THQrun=true;setTimeout(thPaintNow,24)}
}
function paintClip(d,c){
 const w=Math.max(14,c.dur*S.zoom|0);
 if(w<30)return;
 const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-8);
 const _sig=Math.min(w,3000)+"x"+H+"|"+(c.p&&c.p.in||0)+"|"+(c.p&&c.p.speed||1)+"|"+(c.dur.toFixed(2));
 if(c._pc&&c._pcSig===_sig){if(c.type==="media")d.classList.add("film");d.prepend(c._pc);return}
 const heavy=c.type==="media"&&c.el&&(c.el.tagName==="IMG"||c.el.tagName==="VIDEO");
 if(!heavy){paintClipNow(d,c);return}
 if(c._pcQ)return;
 c._pcQ=1;
 THQ.push({d:d,id:c.id,t0:performance.now()});
 if(c.type==="media")d.classList.add("film");
 if(!THQrun){THQrun=true;setTimeout(thPaintNow,16)}
}
function paintClipNow(d,c){const w=Math.max(14,c.dur*S.zoom|0);if(w<30)return;
 const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-8);
 /* كاش المصغّر: لو نفس العرض والارتفاع ونفس نقطة الدخول، نعيد استخدام نفس الكانفس بدل ما نرسمه من الأول */
 const _sig=Math.min(w,3000)+"x"+H+"|"+(c.p&&c.p.in||0)+"|"+(c.p&&c.p.speed||1)+"|"+(c.dur.toFixed(2));
 if(c._pc&&c._pcSig===_sig){if(c.type==="media")d.classList.add("film");d.prepend(c._pc);return}
 const cv=document.createElement("canvas");cv.className="cv";cv.width=Math.min(w,3000);cv.height=H;const g=cv.getContext("2d");
 if(c.type==="audio"&&c.buf){const p=peaks(c.buf),sp=c.p.speed||1,i0=(c.p.in||0),dur=c.buf.duration;g.fillStyle="rgba(255,255,255,.85)";for(let x=0;x<cv.width;x+=2){const tt=i0+(x/S.zoom)*sp;const pk=p[Math.min(p.length-1,Math.floor(tt/dur*p.length))]||0;const h=Math.max(1,pk*H*.9);g.fillRect(x,(H-h)/2,1.4,h)}d.prepend(cv)}
 else if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO"){const t=thumbs(c.el);const pk=vidPeaks(c);if(!t.a.length){if(pk){waveDraw(g,cv.width,H,pk);d.prepend(cv)}else d.classList.add("film");return}const sp=c.p.speed||1,i0=c.p.in||0,dur=c.el.duration||c.dur,tw=Math.round(H*16/9);for(let x=0;x<cv.width;x+=tw){const tt=i0+(x/S.zoom)*sp;const th=t.a[Math.min(t.a.length-1,Math.floor(tt/dur*14))];if(th)g.drawImage(th,x,0,tw,H)}if(pk)waveDraw(g,cv.width,H,pk);d.prepend(cv);d.classList.add("film")}
 else if(c.type==="media"&&c.el&&c.el.tagName==="IMG"){const tw=Math.round(H*16/9);const th=imgThumb(c.el);for(let x=0;x<cv.width;x+=tw)try{g.drawImage(th,x,0,tw,H)}catch(e){}d.prepend(cv);d.classList.add("film")}
 if(cv.parentNode===d){c._pc=cv;c._pcSig=_sig}}
const fmtS=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0")+(s%1?".5":"");
/* عنوان الكليب على التايم لاين: أداة الاستوديو (كارت/غيرها) بتاخد عنوانها العربي
   من إعدادات الأداة المحفوظة مع الكليب، زي ما كليب النص بياخد نصه. لو العنوان فاضي
   بنقع على الكابشن ثم السطر، وآخر حل اسم الأداة — عشان الكليب ما يبقاش «ميديا» مبهمة. */
function studioLabel(c){
 try{
  const st=c&&c.st;if(!st)return "";
  const p=(st.params)||{};
  const pick=[p.title,p.cap,p.sub].map(v=>String(v==null?"":v).trim()).filter(Boolean);
  if(pick.length)return pick[0].slice(0,24);
  const t=window.STC&&STC.get?STC.get(st.tool):null;
  return (t&&t.name)||"";
 }catch(e){return ""}
}
function label(c){return c.type==="text"?((c.text||(c.p&&c.p.txt)||"").slice(0,24)):c.type==="studio"?(studioLabel(c)||c.name||"استوديو"):c.type==="bg"?"خلفية "+(BG[c.kind]?BG[c.kind][0]:"مخصص"):c.type==="code"?"رسم: "+(c.name||c.gen||""):c.type==="shape"?SHAPES[c.kind]:c.type==="fx"?(c.kind==="libfx"?(c.name||window.STFX?.LIST.find(([id])=>id===c.p?.fx?.[0]?.type)?.[1]||"مؤثر"):OVER[c.kind]?.[0]||"مؤثر"):c.type==="audio"?"♪ "+(c.name||(SOUNDS&&SOUNDS[c.synth])||"صوت"):c.name||"ميديا"}
/* الخيط: عنصر واحد دايم في الـDOM، بيتحرك بـtransform بس (مفيش reflow)، ولو أي إعادة
   بناء أو تعديل شاله بيرجع يتزرع تاني — عشان ما يختفيش أبداً وهو شغال على صورة. */
let PH_EL=null;
function phEl(){
 if(PH_EL&&PH_EL.isConnected)return PH_EL;
 PH_EL=document.getElementById("ph");
 if(!PH_EL){PH_EL=document.createElement("div");PH_EL.id="ph"}
 const host=document.getElementById("inner");
 if(host&&PH_EL.parentNode!==host)host.appendChild(PH_EL);
 PH_EL.style.zIndex="60";PH_EL.style.display="block";
 return PH_EL;
}
/* ===== اتجاه التايم لاين: في العربي الوقت بيزيد من اليمين للشمال، و0:00 على اليمين ===== */
function tlRTL(){try{return window.__TL_LTR===false?(document.documentElement.getAttribute("dir")||"rtl")==="rtl":false}catch(e){return false}}
function tlW(){try{var w=parseFloat(inner.style.width)||0;return w||(S.dur*S.zoom)}catch(e){return S.dur*S.zoom}}
function tX(t){var z=S.zoom||1;return tlRTL()?Math.round((tlW()-t*z)*100)/100:Math.round(t*z*100)/100}
function cL(c){var z=S.zoom||1;return tlRTL()?Math.round((tlW()-(c.start+c.dur)*z)*100)/100:Math.round(c.start*z*100)/100}
function xT(x){var z=S.zoom||1;return Math.max(0,tlRTL()?(tlW()-x)/z:x/z)}
var TLDRAG=0,TLPEND=0;
function movePH(){
 const e=phEl();if(!e)return;
 const x=tX(S.t);
 e.style.transform="translateX("+x+"px)";
 e.dataset.x=String(x);e.dataset.t=String(Math.round(S.t*1000)/1000);
}
// scrollLeft is negative in an RTL scroller, but tX/cL are measured from
// the physical left edge of the timeline. Keep UI calculations in that space.
function tlViewLeft(next){
 const max=Math.max(0,sc.scrollWidth-sc.clientWidth),rtl=getComputedStyle(sc).direction==="rtl";
 if(next===undefined)return clamp(sc.scrollLeft+(rtl?max:0),0,max);
 sc.scrollLeft=clamp(next,0,max)-(rtl?max:0);
}
function followPH(){const x=tX(S.t),l=tlViewLeft(),w=sc.clientWidth;
 if(x<l+45)tlViewLeft(x-45);else if(x>l+w-55)tlViewLeft(x-w+55)}
/* بعد إضافة عنصر: ورّيه — التمرير الرأسي على مساره والأفقي على مكانه، عشان الكليب الجديد مييجيش بره الشاشة */
function revealClip(c){
 if(!c)return;
 const run=()=>{try{
  const lane=lanes.querySelector('.lane[data-id="'+c.track+'"]');
  if(lane){
   const lr=lane.getBoundingClientRect(),sr=sc.getBoundingClientRect();
   const dy=(lr.top+lr.height/2)-(sr.top+sr.height/2);
   if(Math.abs(dy)>4)sc.scrollTop=Math.max(0,sc.scrollTop+dy)
  }
  const z=S.zoom||1,x=cL(c),w=Math.max(14,c.dur*z),l=tlViewLeft(),vw=sc.clientWidth;
  if(vw&&(x<l+16||x+w>l+vw-16))tlViewLeft(x-(vw-w)/2);
  movePH();
 }catch(e){}};
 try{requestAnimationFrame(function(){requestAnimationFrame(run)})}catch(e){run()}
}
// scrub on ruler
function scrubFrom(e){const r=inner.getBoundingClientRect();seek(xT(e.clientX-r.left))}
$("#ruler").addEventListener("pointerdown",e=>{e.preventDefault();try{$("#ruler").setPointerCapture(e.pointerId)}catch(_e){}scrubFrom(e);const mv=ev=>scrubFrom(ev),up=()=>{$("#ruler").removeEventListener("pointermove",mv);$("#ruler").removeEventListener("pointerup",up)};$("#ruler").addEventListener("pointermove",mv);$("#ruler").addEventListener("pointerup",up)});
// clip drag / resize with snapping
lanes.addEventListener("pointerdown",e=>{try{window.__PDn=(window.__PDn||0)+1}catch(_e){}const el0=e.target.closest(".clip");
 if(el0){const c0=clipById(el0.dataset.id);const tr0=c0&&S.tracks.find(t=>t.id===c0.track);
  if(tr0&&tr0.lock){toast("الطبقة «"+tr0.n+"» مقفولة — افتح القفل الأول");return}}
 const el=e.target.closest(".clip");if(!el){if(e.target.classList.contains("lane")){S.sel=null;S.msel=[];buildTL();insp();scrubFrom(e)}return}
 const c=clipById(el.dataset.id);
 if(e.ctrlKey||e.metaKey||e.shiftKey){const cur=S.msel||[];const has=cur.includes(c.id);setSel(has?cur.filter(i=>i!==c.id):[...cur,c.id],has?(cur.find(i=>i!==c.id)??null):c.id);return}
 const keepGrp=(S.msel||[]).length>1&&(S.msel||[]).includes(c.id);if(!keepGrp)S.msel=[c.id];S.sel=c.id;
 document.querySelectorAll(".clip.sel").forEach(x=>x.classList.remove("sel"));document.querySelectorAll(".clip").forEach(x=>{const o=clipById(x.dataset.id);if(o&&isSel(o))x.classList.add("sel")});insp();
 try{window.__PDsel=(window.__PDsel||0)+1}catch(_e){}
 const grpStart=keepGrp?mselList().map(o=>[o,o.start]):null;
 const _rtlD=tlRTL();
 /* المقبض بيتحدد من مكانه على الشاشة مش من اسم الكلاس: في العربي اليمين = بداية الكليب */
 let _hc=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m";
 if(_hc!=="m"){try{const _hr=e.target.getBoundingClientRect(),_cr=el.getBoundingClientRect();
  const _right=Math.abs(_hr.left-_cr.left)>Math.abs(_hr.right-_cr.right);
  _hc=_rtlD?(_right?"l":"r"):(_right?"r":"l")}catch(_e){}}
 const mode=_hc,x0=e.clientX,s0=c.start,d0=c.dur;let moved=false;snap();TLDRAG=1;try{el.setPointerCapture(e.pointerId)}catch(_e){}
 try{window.__PDdrag=(window.__PDdrag||0)+1}catch(_e){}
 const pts=[S.t,0,...S.clips.filter(o=>o!==c).flatMap(o=>[o.start,o.start+o.dur])];const sn=v=>{if(S.nosnap)return v;for(const p of pts)if(Math.abs(p-v)*S.zoom<7)return p;return v};
 const mv=ev=>{if(ev.pointerId!==e.pointerId)return;moved=true;const dt=((ev.clientX-x0)/S.zoom)*(_rtlD?-1:1);
  if(mode==="m"&&grpStart&&grpStart.length>1){const d=Math.max(0,sn(s0+dt))-s0;grpStart.forEach(([o,os])=>{o.start=Math.max(0,os+d)});
   document.querySelectorAll(".clip.sel").forEach(el2=>{const o=clipById(el2.dataset.id);if(o)el2.style.left=cL(o)+"px"});req();return}
  if(mode==="m"){c.start=Math.max(0,sn(s0+dt));const e2=sn(c.start+c.dur);if(e2!==c.start+c.dur&&Math.abs(e2-(s0+dt+c.dur))<Math.abs(c.start-(s0+dt)))c.start=Math.max(0,e2-c.dur)}
  else if(mode==="l"){const ns=clamp(sn(s0+dt),0,s0+d0-.1);c.dur=d0-(ns-s0);c.start=ns}
  else c.dur=Math.max(.1,sn(s0+d0+dt)-c.start);
  el.style.left=cL(c)+"px";el.style.width=Math.max(14,c.dur*S.zoom)+"px";if(mode==="m"){const ln=document.elementsFromPoint(ev.clientX,ev.clientY).find(x=>x.classList?.contains("lane"));
  if(ln&&+ln.dataset.id!==c.track){
   const tgt=S.tracks.find(t=>t.id===+ln.dataset.id);
   if(tgt&&tgt.lock){if(!mv._w){mv._w=1;toast("الطبقة «"+tgt.n+"» مقفولة — مش هينفع تنقل عليها")}}
   else if(tgt&&tgt.hid){if(!mv._w){mv._w=1;toast("الطبقة «"+tgt.n+"» مخفية — ظهّرها الأول")}}
   else{c.track=+ln.dataset.id;ln.appendChild(el)}}}req()};
 const up=(ev)=>{if(ev.pointerId!==e.pointerId)return;TLDRAG=0;TLPEND=0;window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);
  if(moved&&!noOverlap(c.track,c)){const r=jumpUp([c],c.track);toast(r.made?"المسار مشغول — اتعمل مسار جديد فوقه":"المسار مشغول — العنصر طلع لأقرب مسار فاضي فوق")}
  if(!moved&&c.type==="text")setTimeout(openTextEdit,0);if(c.start+c.dur>S.dur){S.dur=Math.ceil(c.start+c.dur)}buildTL();insp();req()};
 window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)});
$("#zoom").oninput=e=>{const c=S.t;S.fitTL=false;S.zoom=+e.target.value;buildTL();tlViewLeft(tX(c)-sc.clientWidth/2)};
sc.addEventListener("wheel",e=>{if(e.ctrlKey){e.preventDefault();S.fitTL=false;S.zoom=clamp(S.zoom*(e.deltaY<0?1.15:.87),1,300);$("#zoom").value=S.zoom;buildTL()}},{passive:false});
function delSel(){let L=mselList();if(!L.length)return;
 const lk=L.filter(c=>{const t=S.tracks.find(x=>x.id===c.track);return !!(t&&t.lock)});
 if(lk.length){L=L.filter(c=>!lk.includes(c));toast(lk.length+(lk.length===1?" عنصر في طبقة مقفولة — افتح القفل الأول":" عناصر في طبقات مقفولة — افتح القفل الأول"))}
 if(!L.length)return;snap();const _dt=L.map(x=>x.track);S.clips=S.clips.filter(x=>!L.includes(x));S.sel=null;S.msel=[];tlTouch(_dt);buildTL();insp();req()}
function split(){const c=sel();if(!c||S.t<=c.start+.05||S.t>=c.start+c.dur-.05)return toast("حط المؤشر داخل العنصر");snap();const n={...c,p:{...c.p},id:S.uid++};
 n.start=S.t;n.dur=c.start+c.dur-S.t;if(c.type==="media")n.p.in=(c.p.in||0)+(S.t-c.start);c.dur=S.t-c.start;n.trIn="none";c.trOut="none";S.clips.push(n);S.sel=n.id;buildTL();insp();req()}
function ripple(){const c=sel();if(!c)return;snap();const d=c.dur,e=c.start+c.dur;S.clips=S.clips.filter(x=>x!==c);S.clips.forEach(x=>{if(x.track===c.track&&x.start>=e-.001)x.start-=d});S.sel=null;buildTL();insp();req()}
function trimTo(side){const c=sel();if(!c)return;if(S.t<=c.start||S.t>=c.start+c.dur)return toast("حط المؤشر داخل العنصر");snap();
 if(side==="l"){const d=S.t-c.start;c.start=S.t;c.dur-=d;if(c.type==="media"||c.type==="audio")c.p.in=(c.p.in||0)+d*(c.p.speed||1)}else c.dur=S.t-c.start;buildTL();insp();req()}
function dup(){const L=mselList();if(!L.length)return;snap();const made=[];
 for(const c of L){const n={...c,p:{...c.p},id:S.uid++,start:c.start+c.dur};S.clips.push(n);made.push(n.id);S.dur=Math.max(S.dur,Math.ceil(n.start+n.dur))}
 S.msel=made;S.sel=made[0];buildTL();req();toast(L.length>1?"اتنسخ "+L.length+" عنصر":"نسخة فوق الأصل في نفس المكان")}
function undo(){if(!hist.length)return;redo.push(JSON.stringify({c:S.clips,t:S.tracks}));restore(hist.pop());histUI()}
function restore(js){const old=S.clips,o2=JSON.parse(js);S.tracks=o2.t;S.clips=o2.c.map(c=>{const o=old.find(x=>x.id===c.id);if(o){c.el=o.el;c.buf=o.buf}return c});buildTL();insp();req()}
$("#bUndo").onclick=undo;$("#bRedo").onclick=()=>redoStep();
$("#bAddV").onclick=()=>addTrack("media");$("#bAddA").onclick=()=>addTrack("audio");$("#bRip").onclick=ripple;$("#bTL").onclick=()=>trimTo("l");$("#bTR").onclick=()=>trimTo("r");const setZ=z=>{const c=S.t;S.fitTL=false;S.zoom=clamp(z,1,300);$("#zoom").value=S.zoom;buildTL();tlViewLeft(tX(c)-sc.clientWidth/2)};
$("#bZi").onclick=()=>setZ(S.zoom*1.3);$("#bZo").onclick=()=>setZ(S.zoom/1.3);$("#bFit").onclick=()=>{S.fitTL=true;buildTL();sc.scrollLeft=0;const zi=$("#zoom");if(zi)zi.value=S.zoom};
$("#bSnapT").onclick=()=>{S.nosnap=!S.nosnap;chromeSet("bSnapT","مغناطيس: "+(S.nosnap?"لا":"نعم"))};
$("#bKeys").onclick=()=>{
 /* شاشة اختصارات واحدة بس (gm-keys). الشاشة القديمة دي اتشالت عشان مفيش توثيق مزدوج،
    وزرار «الاختصارات» بيفتح الشاشة الكاملة اللي فيها كل الأوامر قابلة للتعديل. */
 try{if(window.GMKEYS&&GMKEYS.keys&&GMKEYS.keys.open){GMKEYS.keys.open();return}}catch(e){}
 try{if(window.KEYS&&KEYS.open)KEYS.open()}catch(e){}
};
$("#bSplit").onclick=split;$("#bDup").onclick=dup;$("#bDel").onclick=delSel;
/* شريط التايم لاين: أربعة أزرار أساسية ظاهرة (مسار، مسار صوت، قص، مغناطيس، نص) والباقي مطوي ورا «⋯» */
try{
 const _bt=document.getElementById("bText");
 if(_bt)_bt.onclick=()=>{addClip({type:"text",track:"text",text:"اكتب نصك هنا",start:Math.max(0,S.t||0),dur:S.defDur||5,p:{size:90,col:"#ffffff",x:.5,y:.5}})};
 const _tm=document.getElementById("tlMore"),_tr=document.getElementById("tlRest");
 if(_tm&&_tr)_tm.onclick=()=>{const h=_tr.classList.toggle("hide");_tm.setAttribute("aria-expanded",h?"false":"true")};
 /* شريط التايم لاين: الأربعة الأساسية الأول وبالاسم، والباقي مطوي ورا «⋯».
   مفيش أي عنصر بيتحرك في الـDOM — الترتيب بـCSS والطي كلاس على الأزرار بس،
   عشان الموديولات اللي بتضيف أزرارها جنب زر موجود تفضل شغالة. */
try{
 const bar=document.getElementById("tlbar");
 if(bar){
  let bt=document.getElementById("bText");
  if(!bt){bt=document.createElement("button");bt.id="bText";bt.textContent="نص";bt.title="إضافة نص عند المؤشر";bar.appendChild(bt)}
  bt.onclick=()=>{addClip({type:"text",track:"text",text:"اكتب نصك هنا",start:Math.max(0,S.t||0),dur:S.defDur||5,p:{size:90,col:"#ffffff",x:.5,y:.5}})};
  if(!bt.classList.contains("ib")){bt.classList.add("ib");const sp=document.createElement("span");sp.className="tlb";sp.textContent="نص";bt.textContent="";bt.appendChild(sp)}
  const CORE=["bAddV","bAddA","bSplit","bSnapT","bText"];
  const VIEW=["bZo","bZi","bFit","bKeys"];
  CORE.forEach((id,i)=>{const b=document.getElementById(id);if(b){b.style.order=String(i+1);b.classList.add("tlCoreBtn")}});
  let more=document.getElementById("tlMore");
  if(!more){more=document.createElement("button");more.id="tlMore";more.textContent="⋯";more.title="بقية أدوات التايم لاين";bar.appendChild(more)}
  more.style.order="6";
  VIEW.forEach(id=>{const b=document.getElementById(id);if(b)b.style.order="30"});
  const z=document.getElementById("zoom");if(z)z.style.order="31";
  const cnt=document.getElementById("cnt");if(cnt)cnt.style.order="32";
  const sp2=bar.querySelector("span[style*='flex:1']");if(sp2)sp2.style.order="20";
  let collapsed=true;
  const apply=()=>{
   [...bar.children].forEach(el=>{
    if(el.tagName!=="BUTTON")return;
    if(CORE.includes(el.id)||VIEW.includes(el.id)||el.id==="tlMore")return;
    el.classList.toggle("tlHide",collapsed);
    el.style.order=String(10+(+el.dataset.ord||0));
   });
   more.textContent=collapsed?"⋯":"‹";
   more.setAttribute("aria-expanded",collapsed?"false":"true");
  };
  more.onclick=()=>{collapsed=!collapsed;apply()};
  apply();
  bar.addEventListener("click",e=>{if(e.target&&e.target.tagName==="BUTTON")setTimeout(apply,0)});
 }
}catch(e){}
const _li=document.getElementById("leImp");
 if(_li)_li.onclick=()=>{const f=document.getElementById("file");if(f)f.click()};
 const _lc=document.getElementById("leCard");
 if(_lc)_lc.onclick=()=>{try{const tl=STC.get("card");STCLIP.addToTimeline({tool:"card",params:tl.defaults(),dur:6})}catch(e){toast("الكارت مش جاهز لسه")}};
}catch(e){}
$("#bInsp").onclick=()=>{const el=$("#insp");if(!el)return;
 const L=mselList();
 if(!L.length){el.classList.add("show");toast("مفيش عنصر محدد — دوس على عنصر في التايم لاين الأول");return}
 try{insp()}catch(e){}
 el.classList.add("show");try{el.scrollIntoView({block:"nearest"})}catch(e){}
 el.classList.remove("flashp");void el.offsetWidth;el.classList.add("flashp");
 const c=sel()||L[0];
 toast(L.length>1?("خصائص "+L.length+" عنصر محدد"):("خصائص: "+(label?label(c):"العنصر")+" — البداية "+c.start.toFixed(2)+"ث · المدة "+c.dur.toFixed(2)+"ث"))};
// ================= INSPECTOR =================
function opt(obj,cur,fn){return Object.entries(obj).map(([k,v])=>`<option value="${k}" ${k===cur?"selected":""}>${fn?fn(v):v}</option>`).join("")}
let _inspQ=false,_inspPend=false,_inspReplay=false;
function insp(){
 if(_inspReplay)return; /* تمريرة الموديولات: الأساس بيقف هنا عشان مايبنيش تاني */
 if(_inspQ){_inspPend=true;return}
 _inspQ=true;
 requestAnimationFrame(()=>{_inspQ=false;try{_inspBuild()}catch(e){}
  /* البناء بقى مؤجّل لـrAF، والموديولات (تصحيح ثانوي/HDR/مبادئ الأنيمشن/عزل الشخص/مسار حركة...)
     بتلفّ insp وبتضيف قسمها بعد ما الأساس يرجع — يعني كانت بتحط القسم على اللوحة القديمة
     والبناء الجديد بيمسحه في نفس الفريم، فمكانش بيظهر للمستخدم. هنا بنعيد تشغيل السلسلة
     بعد البناء والأساس واقف، فأقسام الموديولات تفضل ظاهرة على اللوحة الجديدة. */
  try{_inspReplay=true;window.insp()}catch(e){}finally{_inspReplay=false}
  if(_inspPend){_inspPend=false;insp()}});
}

let _inspBuilt=false;
window.INSP_AFTER=window.INSP_AFTER||[];
function _inspBuild(){_inspBuilt=false;try{_inspBuildCore()}catch(e){}
 if(!_inspBuilt)return;
 const H=window.INSP_AFTER||[];for(let i=0;i<H.length;i++){try{H[i]()}catch(e){}}
 try{window.__inspGroup&&window.__inspGroup()}catch(e){}}
function _inspBuildCore(){const el=$("#insp"),c=sel();
 /* على الموبايل لوحة الخصائص درج مقفول: بنّاؤها (٨٠ كنترول، ~١٠٠ كيلو HTML) شغل ضايع
    طول ما هي مقفولة، وكان بيأخّر أول فريم بعد إضافة أي عنصر. تتبني أول ما تفتح. */
 if(el&&el.clientWidth===0&&el.clientHeight===0){
  window.__inspDirty=1;
  try{if(!window.__inspObs){window.__inspObs=1;new MutationObserver(()=>{
   const e2=$("#insp");if(window.__inspDirty&&e2&&(e2.clientWidth>0||e2.clientHeight>0)){window.__inspDirty=0;try{insp()}catch(_){}}})
   .observe(el,{attributes:true,attributeFilter:["class","style"]})}}catch(_){}
  return}
 _inspBuilt=true;
 if((S.msel||[]).length>1){const L=mselList();const types=[...new Set(L.map(x=>label(x).slice(0,14)))].slice(0,3).join(" · ");
  el.innerHTML=`<h3>${L.length} عناصر محددة</h3><div style="color:var(--mu);font-size:11px;margin-bottom:6px">${types}</div><label>المدة لكل واحد (ثانية)</label><input type="number" id="mdur" step=".1" min=".1" value="${L[0].dur.toFixed(1)}"><label>إزاحة البداية (+/- ثانية للكل)</label><input type="number" id="moff" step=".1" value="0"><div class="row" style="margin-top:8px"><button id="mcopy" style="padding:6px">نسخ الخصائص</button><button id="mpaste" style="padding:6px" ${S.prop?"":"disabled"}>لصق الخصائص</button></div><button id="mall" style="width:100%;margin-top:6px;padding:6px" ${S.prop?"":"disabled"}>تطبيق الخصائص على كل العناصر</button><p style="color:var(--mu);line-height:1.7;font-size:12px">Ctrl+كليك أو Shift+كليك يضيف/يشيل عنصر من التحديد. الخصائص = الحجم + الموضع + المدة. كليك يمين على أي عنصر في التحديد يفتح كل الأوامر.</p>`;
  $("#mdur").onchange=e=>{const v=Math.max(.1,+e.target.value);snap();L.forEach(k=>k.dur=v);fitDur(L);buildTL();insp();req()};
  $("#moff").onchange=e=>{const v=+e.target.value||0;if(!v)return;snap();L.forEach(k=>k.start=Math.max(0,k.start+v));fitDur(L);buildTL();insp();req()};
  $("#mcopy").onclick=()=>{copyProps();insp()};$("#mpaste")&&($("#mpaste").onclick=()=>pasteProps("all"));$("#mall")&&($("#mall").onclick=()=>pasteProps("all",true));return}
 if(!c){el.innerHTML=`<h3>المشروع</h3><label>المدة (ثانية)</label><input type="number" id="pd" value="${S.dur}" min="1"><label>المدة الافتراضية للعناصر الجديدة (ثانية)</label><input type="number" id="dd" value="${S.defDur||5}" min=".1" step=".1"><p style="color:var(--mu);line-height:1.7">اختار عنصر من التايم لاين عشان تعدل عليه، أو ضيف من المكتبة. اسحب العنصر للتحريك، واسحب حرفه للتقصير. مسافة = تشغيل، S = قص.</p>`;$("#pd")&&($("#pd").onchange=e=>{S.dur=Math.max(1,+e.target.value);buildTL()});$("#dd")&&($("#dd").onchange=e=>{S.defDur=Math.max(.1,+e.target.value);toast("المدة الافتراضية "+S.defDur+" ثانية")});return}
 let h=`<div class="inspSec"><span class="inspSecT">خصائص العنصر</span><span class="inspSecK">${({text:"نص",media:"ميديا",studio:"أداة استوديو",bg:"خلفية",audio:"صوت",shape:"شكل",code:"رسم بالكود",fx:"تأثير"})[c.type]||c.type}</span></div><h3 class="inspName">${label(c)}</h3><div class="row"><div><label>البداية</label><input type="number" step=".1" data-f="start" value="${c.start.toFixed(2)}"></div><div><label>المدة</label><input type="number" step=".1" data-f="dur" value="${c.dur.toFixed(2)}"></div></div>`;
 if(c.type==="text")h+=`<label>النص</label><input data-p="text" value="${c.text}"><div class="row"><div><label>الحجم</label><input type="number" data-p="size" value="${c.p.size||90}"></div><div><label>اللون</label><input type="color" data-p="col" value="${c.p.col||"#ffffff"}"></div></div><label>سُمك الحد الخارجي <b class="ds-slv" id="swv">${Math.round((c.p.sw||0)/0.4*100)}</b></label><div class="row"><input type="range" min="0" max="100" step="1" data-p="sw100" value="${Math.round((c.p.sw||0)/0.4*100)}"><div><label>لون الحد</label><input type="color" data-p="stroke" value="${c.p.stroke||"#000000"}"></div></div><label>الخط <a id="fpick" style="color:var(--ac);cursor:pointer">+ فولدر خطوط</a></label><select data-p="font">${fontOpts(c.p.font||"Cairo")}</select><div id="fpv" style="margin:6px 0 2px;padding:8px 10px;border:1px dashed #ffffff26;border-radius:10px;text-align:center;font-size:19px;line-height:1.5;font-weight:800;font-family:'${c.p.font||"Cairo"}','Cairo','Arial',sans-serif'">الدولية ٢١ — افتكاسات 123</div><label>شكل الأرقام</label><select data-p="numStyle"><option value="" ${!c.p.numStyle?"selected":""}>زي ما هي</option><option value="ind" ${c.p.numStyle==="ind"?"selected":""}>هندية ١٢٣</option><option value="lat" ${c.p.numStyle==="lat"?"selected":""}>عربية 123</option></select><label>حركة النص</label><select data-p="anim">${opt(TANIM,c.p.anim||"none",v=>v[0])}</select>`;
 if(c.type==="text")h+=`<label>الشكل والمحاذاة</label><div class="row"><div><label>الوزن</label><input type="number" min="100" max="900" step="100" data-p="weight" value="${c.p.weight||800}"></div><div><label class="ds-chk"><input type="checkbox" data-p="it" ${c.p.it?"checked":""}><span>مائل</span></label></div></div><label>المحاذاة</label><select data-p="al"><option value="c" ${(c.p.al||"c")==="c"?"selected":""}>في النص</option><option value="l" ${c.p.al==="l"?"selected":""}>شمال</option><option value="r" ${c.p.al==="r"?"selected":""}>يمين</option></select><div class="row"><div><label>ارتفاع السطر <b class="ds-slv" id="lhv">${(c.p.lh||1.3).toFixed(2)}</b></label><input type="range" min="1" max="2.4" step=".02" data-p="lh" value="${c.p.lh||1.3}"></div><div><label>تباعد الحروف <b class="ds-slv" id="lsv">${(c.p.ls||0).toFixed(2)}</b></label><input type="range" min="-0.05" max="0.6" step=".01" data-p="ls" value="${c.p.ls||0}"></div></div><label>ظل النص</label><div class="row"><div><label>اللون</label><input type="color" data-p="shc" value="${c.p.shc||"#000000"}"></div><div><label>البلور <b class="ds-slv" id="shbv">${(c.p.shb??0.18).toFixed(2)}</b></label><input type="range" min="0" max="0.6" step=".01" data-p="shb" value="${c.p.shb??0.18}"></div></div><label>حد تاني ومفرّغ</label><div class="row"><div><label>لون الحد التاني</label><input type="color" data-p="stroke2" value="${c.p.stroke2||"#000000"}"></div><div><label class="ds-chk"><input type="checkbox" data-p="hollow" ${c.p.hollow?"checked":""}><span>نص مفرّغ (حد بس)</span></label></div></div>`;
 if(c.type==="text")h+=`<label>كاريوكي (الكلمة بتتلوّن بعد نطقها)</label><div class="row"><label class="ds-chk"><input type="checkbox" data-p="karaoke" ${c.p.karaoke?"checked":""}><span>تشغيل</span></label><div><label>لون الكلمة</label><input type="color" data-p="kcol" value="${c.p.kcol||"#ffd166"}"></div></div><label class="ds-chk"><input type="checkbox" data-p="roll" ${c.p.roll?"checked":""}><span>كريديت متحرك (النص بيطلع لفوق)</span></label>`;
 if(c.type==="shape")h+=`<div class="row"><div><label>اللون</label><input type="color" data-p="col" value="${c.p.col}"></div><div><label>الحجم</label><input type="range" min=".05" max="1" step=".01" data-p="w" value="${c.p.w}"></div></div>`;
 if(c.type==="code")h+=`<label>ستايل الرسم</label><div class="ds-note" style="margin:0 0 6px">${c.name||c.gen||""}</div><div class="row"><div><label>لون ١</label><input type="color" data-p="c1" value="${c.p.c1||"#6c8cff"}"></div><div><label>لون ٢</label><input type="color" data-p="c2" value="${c.p.c2||"#ff4d8d"}"></div></div><label>السرعة</label><input type="range" min=".1" max="3" step=".05" data-p="sp" value="${c.p.sp??1}"><label>الكثافة</label><input type="range" min="0" max="1" step=".05" data-p="den" value="${c.p.den??.5}">`;
 if(["text","shape"].includes(c.type))h+=`<div class="row"><div><label>أفقي</label><input type="range" min="0" max="1" step=".01" data-p="x" value="${c.p.x??.5}"></div><div><label>رأسي</label><input type="range" min="0" max="1" step=".01" data-p="y" value="${c.p.y??.5}"></div></div><label>دوران</label><input type="range" min="-3.14" max="3.14" step=".05" data-p="rot" value="${c.p.rot||0}">`;
 if(c.type==="bg"||c.type==="fx")h+=`<label>الألوان</label><select data-f="pal">${PALN.map((n,i)=>`<option value="${i}" ${i===(c.pal||0)?"selected":""}>${n}</option>`).join("")}</select>`;
 if(c.type==="audio")h+=`<label>الصوت</label><input type="range" min="0" max="1" step=".05" data-p="vol" value="${c.p.vol??.5}">`;
 if(c.type==="media"||c.type==="audio")h+=`<label>السرعة (${c.p.speed||1}x)</label><input type="range" min=".25" max="4" step=".25" data-p="speed" value="${c.p.speed||1}">`;
 if(c.type==="media")h+=`<label>قص الإطار (يمين / يسار / فوق / تحت)</label><div class="row"><input type="range" min="0" max=".9" step=".01" data-p="cr" value="${c.p.cr||0}"><input type="range" min="0" max=".9" step=".01" data-p="cl" value="${c.p.cl||0}"></div><div class="row"><input type="range" min="0" max=".9" step=".01" data-p="ct" value="${c.p.ct||0}"><input type="range" min="0" max=".9" step=".01" data-p="cb" value="${c.p.cb||0}"></div><label>اتجاه</label><select data-p="fit"><option value="cover" ${c.p.fit!=="contain"?"selected":""}>ملء الشاشة</option><option value="contain" ${c.p.fit==="contain"?"selected":""}>احتواء</option><option value="width" ${c.p.fit==="width"?"selected":""}>عرض كامل</option></select>`;
 if(c.type==="media"){
 const G=c.g||{},gv=(k,d)=>G[k]!==undefined?G[k]:d;
 h+=DS.card({ic:"◐",title:"تلوين سينمائي",badge:"PRO",sub:"حساب لكل بكسل على كرت الشاشة، بيتطبق لايف وبيتحفظ مع الكليب — والأصل ما بيتغيّرش.",body:`
  <label class="ds-lab">تعريض <b class="ds-slv" id="gvEx">${(+gv("ex",0)).toFixed(2)}</b></label><input type="range" data-g="ex" min="-2" max="2" step=".05" value="${gv("ex",0)}">
  <label class="ds-lab">تباين <b class="ds-slv" id="gvCt">${(+gv("ct",1)).toFixed(2)}</b></label><input type="range" data-g="ct" min=".4" max="2" step=".02" value="${gv("ct",1)}">
  <label class="ds-lab">تشبع <b class="ds-slv" id="gvSa">${(+gv("sa",1)).toFixed(2)}</b></label><input type="range" data-g="sa" min="0" max="2.2" step=".02" value="${gv("sa",1)}">
  <label class="ds-lab">جاما <b class="ds-slv" id="gvGm">${(+gv("gm",1)).toFixed(2)}</b></label><input type="range" data-g="gm" min=".4" max="2.2" step=".02" value="${gv("gm",1)}">
  <label class="ds-lab">حرارة <b class="ds-slv" id="gvTp">${(+gv("tp",0)).toFixed(2)}</b></label><input type="range" data-g="tp" min="-1" max="1" step=".02" value="${gv("tp",0)}">
  <label class="ds-lab">صبغة <b class="ds-slv" id="gvTn">${(+gv("tn",0)).toFixed(2)}</b></label><input type="range" data-g="tn" min="-1" max="1" step=".02" value="${gv("tn",0)}">
  <label class="ds-lab">رفع الظلال <b class="ds-slv" id="gvLi">${(+gv("li",0)).toFixed(3)}</b></label><input type="range" data-g="li" min="-.15" max=".15" step=".005" value="${gv("li",0)}">
  <label class="ds-lab">قوة الإضاءة <b class="ds-slv" id="gvGa">${(+gv("ga",1)).toFixed(2)}</b></label><input type="range" data-g="ga" min=".8" max="1.25" step=".01" value="${gv("ga",1)}">
  <label class="ds-lab">فينييت <b class="ds-slv" id="gvVg">${(+gv("vg",0)).toFixed(2)}</b></label><input type="range" data-g="vg" min="0" max="1" step=".02" value="${gv("vg",0)}">
  <div class="ds-acts"><button class="ds-btn" id="gBefore">قبل / بعد</button><button class="ds-btn" id="gReset">تصفير</button></div>
  <label class="ds-lab">لوكات جاهزة</label><div id="gLooks"></div>`})}
if(c.type==="media"&&window.GRADE){
 h+=DS.card({ic:"◎",title:"عجلات الألوان",sub:"اسحب النقطة جوه العجلة: أفقي = أحمر/أزرق، رأسي = أخضر/ماجنتا، وكل عجلة بتأثر في نطاقها بس.",body:`
  <div class="ds-row" style="align-items:flex-start">
   <div style="text-align:center"><canvas class="gw" data-w="wl" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">ظلال</label></div>
   <div style="text-align:center"><canvas class="gw" data-w="wm" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">نص</label></div>
   <div style="text-align:center"><canvas class="gw" data-w="wh" width="78" height="78" style="width:100%;max-width:78px"></canvas><label class="ds-lab" style="justify-content:center;margin:4px 0 0">إضاءة</label></div>
  </div>
  <div class="ds-acts"><button class="ds-btn" id="gwReset">تصفير العجلات</button></div>`})}
if(c.type==="media"&&window.GRADE){
 h+=DS.card({ic:"∿",title:"المنحنيات",badge:"RGB · LUMA",sub:"اضغط في الفراغ تضيف نقطة، اسحبها تعدّل، ودوس مرتين عليها تشيلها.",body:`
  <div class="ds-seg" id="cvTabs"><button data-ch="m" class="${(window.__cvCh||"m")==="m"?"on":""}">سطوع</button><button data-ch="r" class="${window.__cvCh==="r"?"on":""}">أحمر</button><button data-ch="g" class="${window.__cvCh==="g"?"on":""}">أخضر</button><button data-ch="b" class="${window.__cvCh==="b"?"on":""}">أزرق</button></div>
  <canvas id="cvEd" width="260" height="160" style="width:100%;margin-top:8px;border:1px solid var(--ln);border-radius:8px;touch-action:none;cursor:crosshair;display:block"></canvas>
  <div class="ds-acts"><button class="ds-btn" id="cvReset">تصفير المنحنيات</button></div>`})}
if(c.type==="media"&&window.GRADE){
 const names=Object.keys(GRADE.LUTS||{}),cur=(c.g&&c.g.lut&&c.g.lut.name)||"",amt=(c.g&&c.g.lut&&c.g.lut.amt!==undefined)?c.g.lut.amt:1;
 h+=DS.card({ic:"▦",title:"LUT",badge:names.length+" محفوظ",sub:"جدول ألوان من ملف .CUBE حقيقي: بيتطبّق بثلاثي الأبعاد على كل بكسل، بشدة تتحكم فيها، وبيتحفظ على الجهاز ومع الكليب.",body:`
  <div class="ds-row"><select id="lutSel"><option value="">بدون LUT</option>${names.map(nm=>`<option value="${nm}" ${nm===cur?"selected":""}>${nm}</option>`).join("")}</select></div>
  <label class="ds-lab">شدة الـLUT <b class="ds-slv" id="lutAv">${(+amt).toFixed(2)}</b></label><input type="range" id="lutAmt" min="0" max="1" step=".01" value="${amt}">
  <div class="ds-acts"><button class="ds-btn" id="lutImp">استيراد .CUBE</button>${cur?`<button class="ds-btn" id="lutDel">حذف الـLUT</button>`:""}</div>
  <input type="file" id="lutFile" accept=".cube,.CUBE" style="display:none">`})}
if(c.type==="media"&&window.GRADE){
 const M=Object.assign({type:"none",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1},(c.g&&c.g.mask)||{});
 const isSubjM=M.type==="subject";
 h+=DS.card({ic:"◍",title:"الماسك",badge:"تلوين موضعي",sub:"التلوين والـLUT والمنحنيات بيتطبقوا جوه الشكل بس، بره الشكل الصورة بترجع زي ما هي.",body:`
  <div class="ds-seg" id="mkT" style="flex-wrap:wrap;gap:4px"><button data-t="none" class="${M.type==="none"?"on":""}">بدون</button><button data-t="rect" class="${M.type==="rect"?"on":""}">مستطيل</button><button data-t="ellipse" class="${M.type==="ellipse"?"on":""}">بيضاوي</button><button data-t="subject" class="${isSubjM?"on":""}">شخص (MediaPipe)</button></div>
  ${isSubjM?`<p class="ds-note" style="margin:6px 0 0">${(c.g&&c.g.mask&&c.g.mask._m)?"القناع محسوب من الموديل على صورة الكليب — التلوين بيتطبق على الشخص بس.":"القناع مش محسوب على الجهاز ده لسه — دوس «شخص (MediaPipe)» تاني بعد ما تحمّل الصفحة، أو افتح المشروع واعمل حساب للقناع."}</p>`:""}
  ${isSubjM?"":`<label class="ds-lab">مركز أفقي <b class="ds-slv" id="mX">${(+M.x).toFixed(2)}</b></label><input type="range" data-m="x" min="0" max="1" step=".01" value="${M.x}">
  <label class="ds-lab">مركز رأسي <b class="ds-slv" id="mY">${(+M.y).toFixed(2)}</b></label><input type="range" data-m="y" min="0" max="1" step=".01" value="${M.y}">
  <label class="ds-lab">العرض <b class="ds-slv" id="mW">${(+M.w).toFixed(2)}</b></label><input type="range" data-m="w" min=".02" max="1.6" step=".01" value="${M.w}">
  <label class="ds-lab">الارتفاع <b class="ds-slv" id="mH">${(+M.h).toFixed(2)}</b></label><input type="range" data-m="h" min=".02" max="1.6" step=".01" value="${M.h}">
  <label class="ds-lab">نعومة الحواف <b class="ds-slv" id="mF">${(+M.feather).toFixed(2)}</b></label><input type="range" data-m="feather" min=".01" max=".6" step=".01" value="${M.feather}">`}
  <label class="ds-lab">قوة التأثير <b class="ds-slv" id="mA">${(+M.amt).toFixed(2)}</b></label><input type="range" data-m="amt" min="0" max="1" step=".01" value="${M.amt}">
  <label class="ds-chk"><input type="checkbox" id="mkInv" ${M.inv?"checked":""}> اعكس الماسك</label>`})}
if(c.type==="media"&&window.GRADE){
 const st=c.el?GRADE.stats(c.el):null,R=window.__shotRef||null;
 const pc=v=>Math.round(v*100)+"%";
 h+=DS.card({ic:"⇄",title:"مطابقة اللقطات",sub:"بياخد متوسط أحمر/أخضر/أزرق للقطتين وبيظبط منحنيات الكليب ده عشان يطابق المرجع.",body:`
  <div class="ds-row"><div style="flex:1"><label class="ds-lab">الكليب الحالي</label><div class="ds-note" style="margin:0;direction:ltr;text-align:left">${st?`R ${pc(st.r)} · G ${pc(st.g)} · B ${pc(st.b)}`:"مفيش صورة"}</div></div></div>
  <div class="ds-row"><div style="flex:1"><label class="ds-lab">المرجع</label><div class="ds-note" style="margin:0;direction:ltr;text-align:left">${R?`R ${pc(R.r)} · G ${pc(R.g)} · B ${pc(R.b)}`:"مش متحدد"}</div></div></div>
  <div class="ds-acts"><button class="ds-btn" id="mtRef">خد الكليب ده كمرجع</button><button class="ds-btn" id="mtGo" ${R&&st?"":"disabled"}>طابق مع المرجع</button></div>`})}
if(c.type==="media")h+=`<label><input type="checkbox" id="ck" ${c.p.key?"checked":""} style="width:auto"> إزالة الخلفية الخضراء (Chroma Key)</label>${c.p.key?`<div class="row"><div><label>لون الخلفية</label><input type="color" data-p="keyCol" value="${c.p.keyCol||"#00ff00"}"></div></div><label>الحساسية</label><input type="range" min=".05" max=".9" step=".01" data-p="keyTol" value="${c.p.keyTol??.35}"><label>نعومة الحواف</label><input type="range" min="0" max=".5" step=".01" data-p="keySoft" value="${c.p.keySoft??.15}">`:""}`;
 if(["text","shape","media","bg"].includes(c.type))h+=`<label>دخول</label><select data-f="trIn">${opt(TRANS,c.trIn,v=>v.n)}</select><label>خروج</label><select data-f="trOut">${opt(TRANS,c.trOut,v=>v.n)}</select><label>مدة الانتقال</label><input type="range" min=".1" max="2" step=".05" data-f="trD" value="${c.trD}"><label>فلتر</label><select data-f="filt">${opt(FILT,c.filt,v=>v[0])}</select><label>شفافية</label><input type="range" min="0" max="1" step=".05" data-p="op" value="${c.p.op??1}">`;
 el.innerHTML=h;$("#fpick")&&($("#fpick").onclick=()=>fontMgr());$("#ck")&&($("#ck").onchange=e=>{c.p.key=e.target.checked;if(c.p.key&&!c.p.keyMode&&c.p.keyCol==null&&window.CKEY2)c.p.keyMode="auto";insp();req()});
 el.querySelectorAll("[data-f],[data-p]").forEach(i=>{const ev=i.tagName==="SELECT"||i.type==="number"?"onchange":"oninput";i[ev]=()=>{let v=i.type==="checkbox"?i.checked:(i.type==="number"||i.type==="range"?+i.value:i.value);if(i.dataset.f==="pal")v=+v;
  if(i.dataset.f)c[i.dataset.f]=v;
  else if(i.dataset.p==="sw100"){c.p.sw=Math.max(0,Math.min(100,v))/100*0.4;if(v>0&&!c.p.stroke)c.p.stroke="#000000";if(v===0)delete c.p.stroke}
  else c.p[i.dataset.p]=v;
  if(i.dataset.p==="text")c.text=v;if(i.dataset.f==="start"||i.dataset.f==="dur")buildTL();req()}});
 if(c.type==="media"&&window.GRADE){
  const glab={ex:"gvEx",ct:"gvCt",sa:"gvSa",gm:"gvGm",tp:"gvTp",tn:"gvTn",li:"gvLi",ga:"gvGa",vg:"gvVg"};
  el.querySelectorAll("[data-g]").forEach(i=>{i.oninput=()=>{c.g=c.g||{};c.g[i.dataset.g]=+i.value;const b=$("#"+glab[i.dataset.g]);if(b)b.textContent=(+i.value).toFixed(i.dataset.g==="li"?3:2);req()};i.onchange=()=>{S.dirty=true;req()}});
  const lk=$("#gLooks");
  if(lk)for(const [nm,v] of GRADE.LOOKS){const b=document.createElement("button");b.className="ds-btn";b.textContent=nm;b.onclick=()=>{snap();c.g=Object.assign({},v);insp();req();toast("لوك: "+nm)};lk.appendChild(b)}
  $("#gBefore")&&($("#gBefore").onclick=()=>{window.__gOff=!window.__gOff;req();toast(window.__gOff?"المعاينة من غير تلوين (قبل)":"التلوين رجع (بعد)")});
  $("#gReset")&&($("#gReset").onclick=()=>{snap();delete c.g;insp();req();toast("التلوين اتصفّر")});
  el.querySelectorAll("canvas.gw").forEach(cv=>{
   const key=cv.dataset.w;
   try{GRADE.drawWheel(cv,c.g&&c.g[key])}catch(e){}
   cv.style.cursor="crosshair";cv.style.touchAction="none";

   const set=e=>{const r=cv.getBoundingClientRect();let x=((e.clientX-r.left)/r.width-.5)*2,y=-((e.clientY-r.top)/r.height-.5)*2;
    const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}
    c.g=c.g||{};c.g[key]=[+x.toFixed(3),+y.toFixed(3)];GRADE.drawWheel(cv,c.g[key]);req()};
   let drag=false;
   cv.addEventListener("pointerdown",e=>{drag=true;snap();try{cv.setPointerCapture(e.pointerId)}catch(_){};set(e)});
   cv.addEventListener("pointermove",e=>{if(drag)set(e)});
   cv.addEventListener("pointerup",()=>{drag=false;S.dirty=true});
   cv.addEventListener("pointercancel",()=>{drag=false});
  });
  $("#gwReset")&&($("#gwReset").onclick=()=>{snap();if(c.g){delete c.g.wl;delete c.g.wm;delete c.g.wh}insp();req();toast("العجلات اتصفّرت")});
  {const ed=$("#cvEd");
   if(ed){
    let ch=window.__cvCh||"m";
    const ptsOf=()=>{c.g=c.g||{};c.g.curves=c.g.curves||{};if(!c.g.curves[ch]||c.g.curves[ch].length<2)c.g.curves[ch]=[[0,0],[1,1]];return c.g.curves[ch]};
    const redraw=()=>{try{GRADE.drawCurve(ed,c.g&&c.g.curves,ch)}catch(e){}};
    redraw();
    el.querySelectorAll("#cvTabs button").forEach(b=>{b.onclick=()=>{ch=window.__cvCh=b.dataset.ch;el.querySelectorAll("#cvTabs button").forEach(x=>x.classList.toggle("on",x===b));redraw()}});
    const toXY=e=>{const r=ed.getBoundingClientRect();const pad=6;
      return [Math.max(0,Math.min(1,((e.clientX-r.left)/r.width*ed.width-pad)/(ed.width-2*pad))),
              Math.max(0,Math.min(1,1-((e.clientY-r.top)/r.height*ed.height-pad)/(ed.height-2*pad)))]};
    let idx=-1,drag=false;
    const hit=(x,y)=>{const P=ptsOf();let best=-1,bd=1e9;
      P.forEach((p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);if(d<bd){bd=d;best=i}});
      return bd<.06?best:-1};
    ed.addEventListener("pointerdown",e=>{
      const [x,y]=toXY(e);idx=hit(x,y);const P=ptsOf();
      if(idx<0){P.push([x,y]);P.sort((a,b)=>a[0]-b[0]);idx=P.findIndex(p=>p[0]===x&&p[1]===y)}
      drag=true;snap();try{ed.setPointerCapture(e.pointerId)}catch(_){}
      apply(x,y);e.preventDefault();
    });
    const apply=(x,y)=>{const P=ptsOf();if(idx<0||idx>=P.length)return;
      const isEnd=idx===0||idx===P.length-1;
      P[idx]=[isEnd?P[idx][0]:x,y];redraw();req()};
    ed.addEventListener("pointermove",e=>{if(!drag)return;const [x,y]=toXY(e);apply(x,y)});
    ed.addEventListener("pointerup",()=>{drag=false;S.dirty=true});
    ed.addEventListener("pointercancel",()=>{drag=false});
    ed.addEventListener("dblclick",e=>{const [x,y]=toXY(e);const i=hit(x,y);const P=ptsOf();
      if(i>0&&i<P.length-1){snap();P.splice(i,1);redraw();req();toast("النقطة اتشالت")}});
    $("#cvReset")&&($("#cvReset").onclick=()=>{snap();if(c.g)delete c.g.curves;window.__cvCh=ch;insp();req();toast("المنحنيات اتصفّرت")});
   }}
  {const mkT=$("#mkT");
   if(mkT){
    mkT.querySelectorAll("button").forEach(b=>{b.onclick=()=>{snap();c.g=c.g||{};
      const M=c.g.mask||{x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};
      M.type=b.dataset.t;c.g.mask=M;insp();req();
      if(b.dataset.t==="subject"){
       if(!window.SUBJMASK)return toast("MediaPipe مش محمّل");
       toast("بحسب قناع الشخص…");
       SUBJMASK.apply(c,{amt:M.amt===undefined?1:M.amt,inv:M.inv}).then(r=>{insp();req();toast("قناع الشخص اتطبق — غطى "+Math.round(r.cover*100)+"% من الصورة")}).catch(e=>toast("فشل القناع: "+e.message));
       return}
      toast(b.dataset.t==="none"?"الماسك اتشال":"ماسك "+(b.dataset.t==="rect"?"مستطيل":"بيضاوي"))}});
    const lb={x:"mX",y:"mY",w:"mW",h:"mH",feather:"mF",amt:"mA"};
    el.querySelectorAll("[data-m]").forEach(i=>{i.oninput=()=>{c.g=c.g||{};
      const M=c.g.mask||{type:"ellipse",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};
      M[i.dataset.m]=+i.value;c.g.mask=M;
      const b=$("#"+lb[i.dataset.m]);if(b)b.textContent=(+i.value).toFixed(2);req()};i.onchange=()=>{S.dirty=true}});
    const inv=$("#mkInv");
    if(inv)inv.onchange=()=>{snap();c.g=c.g||{};const M=c.g.mask||{type:"ellipse",x:.5,y:.5,w:.6,h:.6,feather:.12,inv:false,amt:1};M.inv=inv.checked;c.g.mask=M;req()};
   }}
  {const mtR=$("#mtRef");
   if(mtR){
    mtR.onclick=()=>{const st=c.el?GRADE.stats(c.el):null;if(!st)return toast("الكليب مفيهوش صورة");
      window.__shotRef=st;insp();toast("المرجع اتحدد: R"+Math.round(st.r*100)+"% G"+Math.round(st.g*100)+"% B"+Math.round(st.b*100)+"%")};
    const go=$("#mtGo");
    if(go)go.onclick=()=>{const st=c.el?GRADE.stats(c.el):null,R=window.__shotRef;if(!st||!R)return;
      const mc=GRADE.matchCurves(st,R);if(!mc)return;snap();c.g=c.g||{};
      const old=c.g.curves||{};c.g.curves={m:old.m||[[0,0],[1,1]],r:mc.r,g:mc.g,b:mc.b};
      insp();req();toast("اتطابق: "+Math.round(st.l*100)+"% → "+Math.round(R.l*100)+"% سطوع")};
   }}
  {const sel2=$("#lutSel");
   if(sel2){
    sel2.onchange=()=>{snap();c.g=c.g||{};
      if(!sel2.value)delete c.g.lut;else c.g.lut={name:sel2.value,amt:(c.g.lut&&c.g.lut.amt!==undefined)?c.g.lut.amt:1};
      insp();req();toast(sel2.value?"LUT: "+sel2.value:"اتشال الـLUT")};
    const am=$("#lutAmt");
    if(am)am.oninput=()=>{if(!c.g||!c.g.lut)return;c.g.lut.amt=+am.value;const b=$("#lutAv");if(b)b.textContent=(+am.value).toFixed(2);req()};
    $("#lutDel")&&($("#lutDel").onclick=()=>{const nm=c.g&&c.g.lut&&c.g.lut.name;if(!nm)return;
      snap();try{delete GRADE.LUTS[nm];GRADE.lutSave()}catch(e){};delete c.g.lut;insp();req();toast("الـLUT اتحذف")});
    $("#lutImp")&&($("#lutImp").onclick=()=>$("#lutFile").click());
    const lf=$("#lutFile");
    if(lf)lf.onchange=async e=>{const f2=e.target.files&&e.target.files[0];if(!f2)return;
      try{const txt=await f2.text();const key=f2.name.replace(/\.cube$/i,"").slice(0,32);
        const L=GRADE.parseCUBE(txt,f2.name);GRADE.LUTS[key]=L;GRADE.lutSave();
        snap();c.g=c.g||{};c.g.lut={name:key,amt:1};insp();req();
        toast("LUT اتضاف: "+key+" ("+L.n+"³)");
      }catch(err){toast("ملف LUT غير صالح: "+(err&&err.message||""))}};
   }}
 }
}
// ================= LIBRARY =================
const TABS=[["stock","خامات"],["tmpl","قوالب"],["vfx","مؤثرات VFX"],["bg","خلفيات"],["text","نصوص"],["shape","عناصر 3D"],["trans","انتقالات"],["filt","فلاتر"],["fx","مؤثرات"],["sfx","أصوات"],["flags","أعلام"],["icons","أيقونات"],["tts","تعليق صوتي"],["cap","ترجمة"],["wb","سبورة"],["mg","موشن"],["quran","قرآن"],["media","ميديا"]];
let tab="bg";
/* الشريط الجانبي متجمّع في مجموعات — مجموعة واحدة مفتوحة في المرة */
const TGROUPS=[["مونتاج",["media","bg","trans","an"]],["خامات",["stock"]],["نصوص",["text","cap","tts"]],["عناصر ومؤثرات",["shape","filt","lk","fx","afx","vfx","flags","icons"]],["قوالب",["tmpl"]],["صوت",["sfx","af"]],["أدوات",["mg","quran","wb"]]];
try{window.LIBTABS=TABS;window.LIBGROUPS=TGROUPS;}catch(e){}
let tOpen=null;
function buildTabs(){
 const n=BGcount()+TXT.length+Object.keys(SHAPES).length*COLS.length+Object.keys(TRANS).length*1+Object.keys(FILT).length+Object.keys(OVER).length*3+Object.keys(SOUNDS).length;
 if(!tOpen){for(const [g,ks] of TGROUPS)if(ks.includes(tab)){tOpen=g;break}if(!tOpen)tOpen="مونتاج"}
 const lbl={};TABS.forEach(([k,l])=>lbl[k]=l);
 let h="";
 for(const [g,ks] of TGROUPS){
  const on=g===tOpen;
  /* مجموعة فيها تبويب واحد بتظهر كزرار واحد على طول — مش زرار جوه زرار */
  if(ks.length===1){h+=`<button class="tgrpSolo${ks[0]===tab?" on":""}" data-t="${ks[0]}">${lbl[ks[0]]||ks[0]}</button>`;continue}
  h+=`<button class="tgrp${on?" on":""}" data-g="${g}">${g}</button>`;
  h+=`<div class="tgb"${on?"":' style="display:none"'}>`+ks.map(k=>`<button data-t="${k}" class="${k===tab?"on":""}">${lbl[k]||k}</button>`).join("")+
     (g==="أدوات"?`<button class="tstudio" id="tStudio">استوديو الأدوات</button><button class="tstudio" id="auditBtn">تدقيق</button>`:"")+`</div>`;
 }
 h+=`<div style="width:100%;color:var(--mu);font-size:11px;padding:4px 2px">${n} عنصر جاهز</div>`;
 $("#tabs").innerHTML=h;
 $("#tabs").querySelectorAll(".tgrp").forEach(b=>b.onclick=()=>{tOpen=tOpen===b.dataset.g?null:b.dataset.g;buildTabs()});
 $("#tabs").querySelectorAll("button[data-t]").forEach(b=>b.onclick=()=>{const same=tab===b.dataset.t&&document.body.classList.contains("gp");tab=b.dataset.t;buildTabs();buildGrid();gPanel(!same)});
 const st=$("#tStudio");if(st)st.onclick=()=>{try{STU.open()}catch(e){}};
 const ab=$("#auditBtn");if(ab)ab.onclick=()=>{try{AUDIT.panel()}catch(e){}};
}
const BGcount=()=>Object.keys(BG).length*PAL.length;
const TXT=[];{const styles=[["عنوان كبير",{size:120,col:"#fff"}],["عنوان بوب",{size:110,anim:"pop",col:"#fff",stroke:"#000"}],["نيون",{size:100,col:"#fff",glow:"#6c8cff",anim:"blurIn"}],["كبسولة",{size:70,col:"#fff",pill:"#6c8cffcc",anim:"fadeUp"}],["كتابة",{size:70,anim:"type"}],["سفلي",{size:56,col:"#fff",pill:"#000a",anim:"slideR",y:.85}]];
 const cols=["#ffffff","#ffd166","#ff7ab6","#7dd3fc","#86efac"];styles.forEach(s=>cols.forEach(c=>TXT.push([s[0],{...s[1],col:s[1].pill||s[1].glow?s[1].col:c,glow:s[1].glow&&(c==="#ffffff"?s[1].glow:c)}])))}
/* رسم مصغّرات المكتبة: كان بيحصل كله في نفس اللحظة اللي بتتبني فيها الشبكة،
   وتبويب المؤثرات فيه مئات البلاطات فكان بيجمّد الواجهة ~٢ ثانية. دلوقتي
   الرسم بيتأجل لدفعات صغيرة بعد ما الشبكة تظهر، فالتبويب يفتح فورًا
   والمصغّرات تكمّل في الخلفية. */
let _thumbQ=null,_thumbTimer=0,_thumbTries=0,_thumbIdle=false;
/* رسم المصغّرات: الأولوية للي في الشاشة، والباقي بيتكمّل في وقت الفراغ.
   كده فتح تاب فيه أكتر من ألف بلاطة بيعرض المصغّرات اللي قدام المستخدم فورًا
   وباقي البلاطات بتترسم في الخلفية من غير ما توقف الواجهة. */
function _thumbGridBox(){try{const g=document.getElementById("grid");
 if(!g)return null;const r=g.getBoundingClientRect();
 if(!r.width&&!r.height)return null;return r}catch(e){return null}}
function _thumbKick(){if(!_thumbQ||!_thumbQ.length||_thumbTimer)return;_thumbTimer=setTimeout(_thumbFlush,0)}
function _thumbQueue(cv,fn){if(!_thumbQ)_thumbQ=[];_thumbQ.push([cv,fn]);_thumbKick()}
function _thumbDraw(list,budget){
 const t0=performance.now();let j=0;
 for(;j<list.length;j++){
  if(j&&performance.now()-t0>budget)break;
  try{list[j][1](list[j][0].getContext("2d"),96)}catch(e){}
 }
 return j;
}
function _thumbDrain(){
 _thumbIdle=false;
 if(!_thumbQ||!_thumbQ.length){_thumbQ=null;return}
 const n=_thumbDraw(_thumbQ,10);
 _thumbQ=_thumbQ.slice(n);
 if(_thumbQ.length)_thumbIdleNow();else _thumbQ=null;
}
function _thumbIdleNow(){
 if(_thumbIdle)return;_thumbIdle=true;
 setTimeout(_thumbDrain,16)
}
function _thumbFlush(){_thumbTimer=0;if(!_thumbQ||!_thumbQ.length){_thumbQ=null;return}
 /* مصغّر واحد ممكن ياخد 84 مللي — بنأجّل الدفعة كلها لو المستخدم لسه بيدوس */
 if(window.__GM_URG&&window.__GM_URG()){_thumbTimer=setTimeout(_thumbFlush,150);return}
 const t0=performance.now();
 while(_thumbQ.length&&performance.now()-t0<12){const it=_thumbQ.shift();try{it[1](it[0].getContext("2d"),96)}catch(e){}}
 if(_thumbQ.length)_thumbTimer=setTimeout(_thumbFlush,0);else _thumbQ=null}
try{if(!window.__thumbHooked){window.__thumbHooked=1;
 document.addEventListener("scroll",function(){_thumbKick()},true);
 window.addEventListener("resize",function(){_thumbKick()})}}catch(e){}
function thumb(drawFn){const k=document.createElement("canvas");k.width=k.height=96;
 if(_thumbQ){_thumbQueue(k,drawFn);return k}
 try{drawFn(k.getContext("2d"),96)}catch(e){}return k}
const LIBFAV=new Set((function(){try{return JSON.parse(localStorage.getItem("goby.libfav")||"[]")}catch(e){return []}})());
let FAVON=false;
const ITB={bg:"V",media:"V",text:"T",shape:"S",sfx:"A",trans:"TR",filt:"FX",fx:"FX",wb:"WB",mg:"MG",quran:"Q"};
function item(label,th,fn){const d=document.createElement("div");d.className="it";if(th instanceof HTMLElement)d.appendChild(th);else{const p=document.createElement("div");p.className="ph";p.textContent=th;d.appendChild(p)}const s=document.createElement("span");s.textContent=label;d.appendChild(s);
 const key=tab+"|"+label;d.dataset.key=key;if(LIBFAV.has(key))d.dataset.fav="1";
 const bd=document.createElement("i");bd.className="itb";bd.textContent=ITB[tab]||"•";d.appendChild(bd);
 const st=document.createElement("b");st.className="itf"+(LIBFAV.has(key)?" on":"");st.textContent="★";st.title="إضافة للمفضلة";st.onclick=function(e){e.stopPropagation();
  if(LIBFAV.has(key)){LIBFAV.delete(key);st.classList.remove("on");d.dataset.fav="0"}else{LIBFAV.add(key);st.classList.add("on");d.dataset.fav="1"}
  try{localStorage.setItem("goby.libfav",JSON.stringify(Array.from(LIBFAV)))}catch(_){}
  if(window.refreshLib)window.refreshLib();toast(LIBFAV.has(key)?"اتضاف للمفضلة":"اتشال من المفضلة")};
 d.appendChild(st);
 d.onclick=fn;
 /* كل بلاطة في المكتبة بقت تتسحب: بنخزّن نفس اللي الكليك بيعمله ونشغّله وقت الإفلات */
 d.draggable=true;
 d.ondragstart=function(e){window.__TILEDRAG={fn:fn,label:label,tab:tab};try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}try{dropOverlay(true,"اسيب العنصر على الكليب")}catch(_){}};
 d.ondragend=function(){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}};
 return d}

// ===== hub المؤثرات: مجموعات =====
const MBLP=[["بدون",0],["خفيف",.25],["متوسط",.55],["قوي",1]];
const ANIMP=[
 ["تحرك يمين","⟷",c=>({x:[[0,.2,kfEase],[c.dur,.8,kfEase]]})],
 ["تحرك فوق","↑",c=>({y:[[0,.72,kfEase],[c.dur,.28,kfEase]]})],
 ["زوم إن","＋",c=>({sc:[[0,1,kfEase],[c.dur,1.45,kfEase]]})],
 ["زوم أوت","－",c=>({sc:[[0,1.45,kfEase],[c.dur,1,kfEase]]})],
 ["لفة كاملة","↻",c=>({rot:[[0,0,kfEase],[c.dur,360,kfEase]]})],
 ["بندول","〜",c=>({rot:[[0,-9,kfEase],[c.dur/2,9,kfEase],[c.dur,-9,kfEase]]})],
 ["ظهور متدرج","◍",c=>({op:[[0,0,kfEase],[Math.min(c.dur*.35,1.2),1,kfEase]]})],
 ["ميل 3D","◫",c=>({ry:[[0,-28,kfEase],[c.dur/2,28,kfEase],[c.dur,-28,kfEase]]})],
 ["نبض","◎",c=>({sc:[[0,1,kfEase],[c.dur/2,1.16,kfEase],[c.dur,1,kfEase]]})],
 ["طفو","⇅",c=>({y:[[0,.55,kfEase],[c.dur/2,.45,kfEase],[c.dur,.55,kfEase]]})],
 ["اهتزاز سريع","≋",c=>{const k={x:[[0,.5,kfEase]]},n=6;for(let i=1;i<=n;i++)k.x.push([c.dur*i/n,.5+(i%2?.03:-.03),kfEase]);return k}],
 ["اختفاء متدرج","◌",c=>({op:[[0,1,kfEase],[c.dur,0,kfEase]]})],
 ["بوب أب","✦",c=>({sc:[[0,.05,kfEase],[Math.min(.35,c.dur*.4),1.14,kfEase],[Math.min(.55,c.dur*.6),1,kfEase]],op:[[0,0,kfEase],[Math.min(.2,c.dur*.3),1,kfEase]]})],
 ["نبض متكرر","◉",c=>{const k={sc:[[0,1,kfEase]]},n=Math.max(2,Math.round(c.dur/.8));for(let i=1;i<=n*2;i++)k.sc.push([c.dur*i/(n*2),i%2?1.12:1,kfEase]);return k}],
 ["كشف (Reveal)","▤",c=>({op:[[0,0,kfEase],[Math.min(.5,c.dur*.5),1,kfEase]],x:[[0,.3,kfEase],[Math.min(.5,c.dur*.5),.5,kfEase]],sc:[[0,.82,kfEase],[Math.min(.5,c.dur*.5),1,kfEase]]})],
 ["انجراف هادي","≈",c=>({x:[[0,.47,kfEase],[c.dur,.53,kfEase]],y:[[0,.52,kfEase],[c.dur,.48,kfEase]],rot:[[0,-1.5,kfEase],[c.dur,1.5,kfEase]]})],
 ["تكبير تدريجي","⤢",c=>({sc:[[0,.4,kfEase],[Math.min(.6,c.dur*.6),1,kfEase]],op:[[0,0,kfEase],[Math.min(.3,c.dur*.4),1,kfEase]]})],
 ["دوران Y (قلب)","⟲",c=>({ry:[[0,-90,kfEase],[Math.min(.6,c.dur*.6),0,kfEase]],op:[[0,0,kfEase],[Math.min(.2,c.dur*.3),1,kfEase]]})]
];
function fxGroup(g,t,n){const d=document.createElement("div");d.style.cssText="grid-column:1/-1;display:flex;align-items:center;gap:8px;margin:10px 2px 2px;color:#cfd6ff;font-size:12px;font-weight:700";
 d.innerHTML=`<span>${t}</span><span style="flex:1;height:1px;background:#ffffff22"></span><span style="color:var(--mu);font-weight:400">${n}</span>`;g.appendChild(d);return d}
function fxHub(add,g){
 const need=()=>{const c=sel();if(!c||c.type==="audio"||c.type==="fx"||c.type==="bg"||c.type==="cap"){toast("اختار عنصر الأول (نص/شكل/ميديا)");return null}return c};
 fxGroup(g,"تلوين لوني (Color Grading)",Object.keys(FILT).filter(k=>!["none","blurS","blurL","dream"].includes(k)).length+" فلتر");
 for(const k in FILT){if(["none","blurS","blurL","dream"].includes(k))continue;
  add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#ff7a59");gr.addColorStop(.5,"#6c8cff");gr.addColorStop(1,"#34d399");x.filter=FILT[k][1];x.fillStyle=gr;x.fillRect(0,0,s,s);x.filter="none";x.fillStyle="#ffffffcc";x.beginPath();x.arc(s*.3,s*.62,s*.16,0,7);x.fill()}),()=>{const c=need();if(!c)return;snap();c.filt=k;insp();req();toast("تلوين: "+FILT[k][0])})}
 fxGroup(g,"بلور","3 خيارات");
 for(const k of ["blurS","blurL","dream"])add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#7dd3fc");gr.addColorStop(1,"#6c8cff");x.fillStyle=gr;x.fillRect(0,0,s,s);x.fillStyle="#ffffffaa";x.beginPath();x.arc(s*.35,s*.5,s*.2,0,7);x.fill();x.fillRect(s*.55,s*.3,s*.25,s*.4);x.filter=FILT[k][1];x.fillStyle=gr;x.fillRect(0,0,s,s)}),()=>{const c=need();if(!c)return;snap();c.filt=k;insp();req();toast("بلور: "+FILT[k][0])});
 fxGroup(g,"موشن بلور (اتجاه الحركة)",(MBLP.length-1)+" شدة");
 for(const [n,v] of MBLP)add("موشن "+n,v?(v>=1?"≋≋":"≈"):"—",()=>{const c=need();if(!c)return;snap();c.p.mb=v;insp();req();toast(v?"موشن بلور "+n:"اتشال الموشن بلور")});
 fxGroup(g,"أنيميشن (حركة كي فريم)",ANIMP.length+" حركة");
 for(const [n,ic,fn] of ANIMP)add(n,ic,()=>{const c=need();if(!c)return;snap();c.kf=fn(c);if(!c.kf||!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req();toast("حركة: "+n)});
 fxGroup(g,"دخلات وخروجات (Transitions)",(Object.keys(TRANS).length-1)+" دخول");
 for(const k in TRANS){if(k==="none")continue;
  add(TRANS[k].n,TRANS[k].gl!==undefined?"◆":thumb((x,sz)=>{x.fillStyle="#181a26";x.fillRect(0,0,sz,sz);x.save();let o={};try{o=TRANS[k].f(.5,sz,sz,1)||{}}catch(e){}x.globalAlpha=o.a??1;x.translate(o.tx||0,o.ty||0);const gq=x.createLinearGradient(0,0,sz,sz);gq.addColorStop(0,"#ff7ab6");gq.addColorStop(1,"#7dd3fc");x.fillStyle=gq;x.fillRect(sz*.12,sz*.2,sz*.76,sz*.6);x.restore()}),()=>{const c=need();if(!c)return;snap();c.trIn=k;insp();req();toast("دخول: "+TRANS[k].n+" (الخروج من اللوحة)")})}
 fxGroup(g,"مؤثرات طبقات (Overlays)",Object.keys(OVER).length+" مؤثر");
 for(const k in OVER)for(let i=0;i<(k==="shake"?1:3);i++)add(OVER[k][0]+(i?" "+(i+1):""),thumb((x,sz)=>{const gr=x.createLinearGradient(0,0,sz,sz);gr.addColorStop(0,"#3a4fc9");gr.addColorStop(1,"#c43a73");x.fillStyle=gr;x.fillRect(0,0,sz,sz);x.fillStyle="#ffffffaa";x.beginPath();x.arc(sz*.35,sz*.55,18,0,7);x.fill();x.fillRect(sz*.5,sz*.4,34,34);try{OVER[k][1](x,sz,sz,1.3,PAL[i%PAL.length],.5)}catch(e){}x.globalCompositeOperation="source-over";x.globalAlpha=1}),()=>addClip({type:"fx",track:"fx",kind:k,pal:i,dur:k==="flash"?.4:Math.max(S.defDur||5,S.dur-S.t),p:{amt:1+i}}));
 if(window.STFX&&window.addLibFxClip){
  const libs=STFX.LIST.filter(([k])=>k!=="none");
  fxGroup(g,"مكتبة المؤثرات المشتركة (كليب مؤثر على التايم لاين)",libs.length+" نوع");
  for(const [k,n] of libs)add(n,thumb((x,sz)=>{
    const gr=x.createLinearGradient(0,0,sz,sz);gr.addColorStop(0,"#22305a");gr.addColorStop(1,"#5b2b52");x.fillStyle=gr;x.fillRect(0,0,sz,sz);
    x.fillStyle="#ffffffcc";x.beginPath();x.arc(sz*.5,sz*.5,sz*.22,0,7);x.fill();
    try{const tmp=document.createElement("canvas");tmp.width=sz;tmp.height=sz;const tg=tmp.getContext("2d");tg.drawImage(x.canvas,0,0,sz,sz,0,0,sz,sz);
      const out=document.createElement("canvas");out.width=sz;out.height=sz;const og=out.getContext("2d");
      STFX.apply(og,STFX.norm(Object.assign({type:k},STFX.DEFAULTS[k]||{})),tmp,sz,sz,1,false);
      x.clearRect(0,0,sz,sz);x.drawImage(out,0,0)}catch(e){}
  }),(drop)=>{const fx=[STFX.norm(Object.assign({type:k},STFX.DEFAULTS[k]||{}))];
    const c=addLibFxClip(fx,S.t,Math.max(1,(S.dur||6)-S.t),drop?.track);
    try{toast(c?"مؤثر «"+n+"» اتضاف على التايم لاين":"مفيش مسار متاح")}catch(e){}})
 }
 const note=document.createElement("div");note.style.cssText="grid-column:1/-1;margin:10px 2px;padding:8px 10px;border-radius:10px;background:#ffffff0d;color:var(--mu);font-size:11px;line-height:1.7";
 note.textContent="الأقنعة (Masks) لسه مش موجودة — جاية في ستيدج جاي. المتاح حاليًا: قص الإطار وكرومات كي من لوحة العنصر.";
 g.appendChild(note)}

async function addPlate(p){try{const im=new Image();im.src=p.file;await im.decode();
 const dur=Math.max(S.defDur||5,S.dur-S.t);
 const c=addClip({type:"media",track:"media",el:im,src:p.file,name:p.ar,dur,p:{fit:"cover",kb:true,vol:0}});
 if(c){c.plate=p.id;c.licence=p.licence;c.plateSource=p.source}
 try{toast("البيئة «"+p.ar+"» اتحطت على التايم لاين")}catch(e){}
 return c}catch(e){try{toast("مقدرتش أحمّل البلاطة")}catch(_){}return null}}
async function addSfx(s,at,level){try{const ab=await (await fetch(s.file)).arrayBuffer();const buf=normBuf(await ac().decodeAudioData(ab),0.9);
 const c=addClip({type:"audio",track:"audio",buf,name:s.ar,start:(at==null?S.t:Math.max(0,at)),dur:buf.duration,p:{vol:(level==null?0.55:Math.max(0,Math.min(1,level)))}});
 if(c){c.src=s.file;c.sfx=s.id;c.licence=s.licence;c.author=s.author}
 try{toast("المؤثر «"+s.ar+"» اتحط على التايم لاين — تسجيل حقيقي "+(s.licence||"")+" · "+(s.author||""))}catch(e){}
 return c}catch(e){try{toast("مقدرتش أحمّل المؤثر")}catch(_){}return null}}
/* ===== قوالب: تدرجات + قوالب نص + لوحة ألوان سريعة ===== */
function tmplGrid(add){
 const PALETTES=(typeof PAL!=="undefined")?PAL:[["#7c5cff","#4f8cff","#14172b"]];
 const CHIPS=[["BL","#4f8cff"],["OR","#ff9f45"],["GN","#3ddc97"],["PU","#a78bfa"],["RD","#ff5e62"],["YL","#ffd166"],["TL","#22d3ee"],["WH","#ffffff"]];
 const dur=Math.max(S.defDur||5,5);
 const g=document.getElementById("grid");
 const head=t=>{const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.pointerEvents="none";
  d.innerHTML='<div style="padding:6px 4px;color:var(--mu);font:700 11px/1 inherit">'+t+'</div>';g.appendChild(d)};
 const swatch=(stops)=>{const k=document.createElement("canvas");k.width=k.height=96;const x=k.getContext("2d");
  const gr=x.createLinearGradient(0,0,96,96);stops.forEach((c,i)=>gr.addColorStop(i/(stops.length-1),c));
  x.fillStyle=gr;x.fillRect(0,0,96,96);x.strokeStyle="#ffffff33";x.lineWidth=2;x.strokeRect(1,1,94,94);return k};
 head("تدرجات · P = ناعم");
 PALETTES.slice(0,8).forEach((pp,i)=>add("P"+(i+1),swatch([pp[0],pp[1],pp[2]]),()=>addClip({type:"bg",track:"bg",kind:"grad",pal:i%PALETTES.length,dur,p:{}})));
 head("تدرجات · M = معدني");
 PALETTES.slice(0,8).forEach((pp,i)=>add("M"+(i+1),swatch([pp[2],pp[0],"#ffffff",pp[1]]),()=>addClip({type:"bg",track:"bg",kind:"gradm",pal:i%PALETTES.length,dur,p:{}})));
 head("قوالب نص");
 const TS=(typeof TXT!=="undefined")?TXT:[];
 const seen={},picks=[];
 for(const tt of TS){if(seen[tt[0]])continue;seen[tt[0]]=1;picks.push(tt);if(picks.length>=6)break}
 picks.forEach((tt,i)=>add("T"+(i+1)+" · "+tt[0],thumb((x,s)=>{x.fillStyle="#1a1d29";x.fillRect(0,0,s,s);
  x.fillStyle=tt[1].col||"#fff";x.font="800 20px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("نص",s/2,s/2)}),
  ()=>addClip({type:"text",track:"text",text:"نص جديد",dur,p:Object.assign({},tt[1])})));
 head("لوحة ألوان سريعة (بتلوّن العنصر المحدد)");
 CHIPS.forEach((ch)=>add(ch[0],thumb((x,s)=>{x.fillStyle=ch[1];x.fillRect(0,0,s,s);x.fillStyle="#0008";x.font="700 16px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(ch[0],s/2,s/2)}),
  ()=>{const cc=(typeof sel==="function")?sel():null;
   if(!cc){toast("اختار عنصر الأول عشان اللون يتطبّق عليه");return}
   try{snap()}catch(e){}
   if(cc.type==="text"||cc.type==="shape")cc.p.col=ch[1]; else cc.p.tint=ch[1];
   buildTL();insp();req();toast("اللون اتطبّق: "+ch[0])}));
}
/* ===== مؤثرات VFX: تصنيفات + بلاطات بزر «طبّق» ===== */
var VFXCAT="all";
var VFX_F=[[ 'warm','دافئ','sepia(.35) saturate(1.35)'],['cool','بارد','hue-rotate(190deg) saturate(1.2)'],
 ['bw','أبيض وأسود','grayscale(1)'],['sepia','سيبيا','sepia(.85)'],['vivid','حيوي','saturate(1.9) contrast(1.1)'],
 ['fade','باهت','opacity(.65) saturate(.8)'],['cine','سينمائي','contrast(1.25) saturate(.9) sepia(.15)'],
 ['dark','غامق','brightness(.62)'],['bright','ساطع','brightness(1.4)'],['blurS','ضبابي خفيف','blur(1.5px)'],
 ['blurL','ضبابي قوي','blur(4px)'],['invert','سالب','invert(1)'],['neon','نيون','saturate(2.6) hue-rotate(285deg) contrast(1.2)'],
 ['gold','ذهبي','sepia(.5) saturate(2.2) hue-rotate(-12deg) brightness(1.1)'],['teal','تيل','hue-rotate(150deg) saturate(1.5)'],
 ['rose','وردي','hue-rotate(-30deg) saturate(1.5)'],['dream','حالم','blur(1px) brightness(1.15) saturate(1.3)'],
 ['noir','نوار','grayscale(1) contrast(1.32) brightness(1.12)'],['pastel','باستيل','saturate(.55) brightness(1.2)'],
 ['punch','قوي','contrast(1.5) saturate(1.6)'],['hueA','ألوان 1','hue-rotate(60deg)'],['hueB','ألوان 2','hue-rotate(140deg)'],['hueC','ألوان 3','hue-rotate(250deg)']];
var VFX_GLOW=[['neon','نيون','f'],['gold','ذهبي','f'],['dream','حالم','f'],['cine','سينمائي','f'],['bright','ساطع','f'],['vivid','حيوي','f'],['rose','وردي','f'],['teal','تيل','f'],
 ['lightLeak','تسريب ضوء','t'],['warmGlow','وهج دافئ','t'],['flash','فلاش','t'],['filmBurn','حرق فيلم','t'],['lumaWipe','مسح ضوئي','t'],['radialWipe','مسح دائري','t'],['dipW','تلاشي للأبيض','t'],['gl:burn','GL burn','t'],['gl:fadecolor','GL fadecolor','t'],['gl:undulatingBurnOut','GL undulating','t']];
var VFX_MOTION=[['slideL','انزلاق يسار'],['slideR','انزلاق يمين'],['slideU','انزلاق فوق'],['slideD','انزلاق تحت'],['zoomIn','تكبير'],['zoomOut','تصغير'],
 ['pop','بوب'],['bounce','ارتداد'],['flip','قلب 3D'],['spin','دوران'],['wipeR','مسح يمين'],['wipeL','مسح يسار'],['glideL','انزلاق ضبابي يسار'],
 ['glideR','انزلاق ضبابي يمين'],['glideU','صعود ضبابي'],['tiltIn','ميل دخول'],['spiralIn','حلزون'],['unfoldV','فرد رأسي'],['dropBounce','سقوط مرتد'],
 ['zoomSpin','تكبير لولبي'],['slideBounce','انزلاق مرتد'],['gl:SimpleZoom','GL SimpleZoom'],['gl:CrossZoom','GL CrossZoom'],['gl:rotate_scale_fade','GL rotate+scale'],['gl:windowslice','GL windowslice'],['gl:pinwheel','GL pinwheel']];
var VFX_TRANS=[['fade','تلاشي'],['flip','قلب 3D'],['glitch','جليتش'],['iris','فتحة دائرية'],['mosaic','فسيفساء'],['bars','أشرطة'],['barn','باب مزدوج'],
 ['blindsH','ستائر أفقية'],['blindsV','ستائر رأسية'],['wipeR','مسح يمين'],['wipeD','مسح تحت'],['softCut','قطع ناعم'],['dipB','تلاشي للأسود'],
 ['dipW','تلاشي للأبيض'],['flash','فلاش'],['warmGlow','وهج دافئ'],['rgbSplit','انفصال ألوان'],['filmBurn','حرق فيلم'],['lightLeak','تسريب ضوء'],
 ['radialWipe','مسح دائري'],['lumaWipe','مسح ضوئي'],['motionBlur','بلور حركة'],['gl:CircleCrop','GL CircleCrop'],['gl:Directional','GL Directional'],
 ['gl:Dreamy','GL Dreamy'],['gl:GlitchDisplace','GL GlitchDisplace'],['gl:GlitchMemories','GL GlitchMemories'],['gl:GridFlip','GL GridFlip'],
 ['gl:InvertedPageCurl','GL PageCurl'],['gl:Mosaic','GL Mosaic'],['gl:PolkaDotsCurtain','GL PolkaDots'],['gl:StereoViewer','GL StereoViewer'],
 ['gl:Swirl','GL Swirl'],['gl:WaterDrop','GL WaterDrop'],['gl:kaleidoscope','GL kaleidoscope'],['gl:perlin','GL perlin'],['gl:pixelize','GL pixelize'],
 ['gl:ripple','GL ripple'],['gl:hexagonalize','GL hexagonalize'],['gl:crosshatch','GL crosshatch'],['gl:crosswarp','GL crosswarp'],['gl:cube','GL cube'],
 ['gl:doorway','GL doorway'],['gl:flyeye','GL flyeye'],['gl:heart','GL heart'],['gl:morph','GL morph'],['gl:squareswire','GL squareswire'],
 ['gl:squeeze','GL squeeze'],['gl:swap','GL swap'],['gl:wind','GL wind'],['gl:windowblinds','GL windowblinds'],['gl:angular','GL angular']];
function vfxApply(kind,key){
  var c=(typeof sel==="function")?sel():null;
  if(!c){toast("اختار عنصر على التايم لاين الأول");return}
  try{snap()}catch(e){}
  if(kind==="f"){c.filt=key;toast("الفلتر اتطبّق")}
  else{c.trD=c.trD||.6;c.trIn=key;toast("الانتقال اتطبّق")}
  buildTL();insp();req();
}
function vfxThumb(cv,css){
  var x=cv.getContext("2d");
  var gr=x.createLinearGradient(0,0,cv.width,cv.height);
  gr.addColorStop(0,"#ff9f45");gr.addColorStop(.5,"#ff5e62");gr.addColorStop(1,"#7c5cff");
  x.fillStyle=gr;x.fillRect(0,0,cv.width,cv.height);
  x.fillStyle="#ffffff33";x.fillRect(0,cv.height/2-1,cv.width,2);
  x.fillStyle="#00000033";x.fillRect(cv.width/2-1,0,2,cv.height);
}
function vfxGrid(add){
  var g=document.getElementById("grid");
  var CATS=[["all","كل المؤثرات"],["glow","إضاءة وتوهج"],["filt","فلاتر"],["trans","انتقالات"],["motion","حركة"]];
  var bar=document.createElement("div");
  bar.className="it";bar.style.gridColumn="1/-1";bar.style.pointerEvents="auto";
  bar.style.position="sticky";bar.style.top="0";bar.style.zIndex="6";bar.style.background="var(--panel,#16181d)";bar.style.borderRadius="10px";
  bar.innerHTML='<div style="display:flex;flex-wrap:wrap;gap:6px;padding:2px 2px 4px">'+
    CATS.map(function(cc){return '<button class="vfxCat'+(VFXCAT===cc[0]?" on":"")+'" data-c="'+cc[0]+'" style="padding:4px 10px;border-radius:999px;font-size:11.5px">'+cc[1]+'</button>'}).join("")+
    '</div>';
  g.appendChild(bar);
  bar.querySelectorAll(".vfxCat").forEach(function(b){b.onclick=function(){VFXCAT=b.dataset.c;buildGrid()}});

  var items=[];
  function pushF(arr){arr.forEach(function(r){items.push({k:"f",key:r[0],n:r[1],css:r[2]||""})})}
  function pushT(arr){arr.forEach(function(r){items.push({k:"t",key:r[0],n:r[1]})})}
  if(VFXCAT==="all"){pushF(VFX_F);pushT(VFX_GLOW.filter(function(r){return r[2]==="t"}).map(function(r){return [r[0],r[1]]}));pushT(VFX_MOTION);pushT(VFX_TRANS.slice(0,26))}
  else if(VFXCAT==="glow"){pushF(VFX_GLOW.filter(function(r){return r[2]==="f"}).map(function(r){return [r[0],r[1],(VFX_F.filter(function(q){return q[0]===r[0]})[0]||[])[2]]}));pushT(VFX_GLOW.filter(function(r){return r[2]==="t"}).map(function(r){return [r[0],r[1]]}))}
  else if(VFXCAT==="filt"){pushF(VFX_F)}
  else if(VFXCAT==="trans"){pushT(VFX_TRANS)}
  else if(VFXCAT==="motion"){pushT(VFX_MOTION)}

  items.forEach(function(it){
    var d=document.createElement("div");
    d.className="it vfxTile";d.style.padding="5px 6px";d.style.display="flex";d.style.flexDirection="row";d.style.alignItems="center";d.style.gap="6px";d.style.minWidth="0";
    var cv=document.createElement("canvas");cv.width=96;cv.height=64;
    cv.style.width="42px";cv.style.height="28px";cv.style.borderRadius="8px";cv.style.display="block";cv.style.flex="0 0 auto";
    if(it.k==="f"&&it.css)cv.style.filter=it.css;
    vfxThumb(cv);
    d.appendChild(cv);
    var nm=document.createElement("div");nm.textContent=it.n;
    nm.style.cssText="font-size:11px;line-height:1.15;color:#dfe3ea;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1 1 auto;min-width:0";
    d.appendChild(nm);
    var b=document.createElement("button");b.textContent="طبّق";
    b.style.cssText="flex:0 0 auto;padding:3px 8px;border-radius:8px;background:linear-gradient(135deg,#7c5cff,#4f8cff);border:0;color:#fff;font-weight:800;font-size:10.5px;line-height:1.3";
    /* البلاطة كلها تتضغط زي باقي التابات — والزرار جواه بيفضل شغال من غير تنفيذ مزدوج */
    d.onclick=function(){vfxApply(it.k,it.key)};
    d.style.cursor="pointer";
    b.onclick=function(e){e.stopPropagation();vfxApply(it.k,it.key)};
    d.appendChild(b);
    g.appendChild(d);
  });
  if(!items.length){var e=document.createElement("div");e.className="it";e.style.gridColumn="1/-1";
    e.innerHTML='<div style="padding:10px;color:var(--mu);font-size:12px">مفيش مؤثرات في التصنيف ده</div>';g.appendChild(e)}
}
/* ===== خامات: مكتبة الستوك. stock.js والكتالوج بيتحمّلوا أول مرة التبويب يفتح =====
   مفيش أي سكربت أو صورة بتتحمّل في بداية التشغيل، فالمكتبة مش بتزوّد وقت الفتح. */
let _stkP=null;
function stockPanel(add,g){
 if(!_stkP)_stkP=new Promise(function(res,rej){
  const sc=document.createElement("script");sc.src="stock.js";
  sc.onload=function(){res(true)};sc.onerror=function(){rej(new Error("stock.js"))};
  document.head.appendChild(sc)});
 const wait=document.createElement("div");wait.className="it";wait.style.gridColumn="1/-1";
 wait.innerHTML='<div style="padding:14px;color:var(--mu);font-size:12px">بيحمّل مكتبة الخامات…</div>';
 g.appendChild(wait);
 _stkP.then(function(){
  try{wait.remove();window.STOCK.render(g,add)}
  catch(e){wait.remove();toast("مكتبة الخامات: "+(e&&e.message||e))}
 }).catch(function(){
  wait.innerHTML='<div style="padding:14px;color:#ff9a9a;font-size:12px">مقدرتش أحمّل stock.js — الملف مش موجود جانب index.html</div>';
 });
}
/* ===== gmLibThumb — مصغّرات حقيقية لبلاطات المكتبة، من ملف العنصر، وبتحميل كسول =====
   القاعدة: البلاطة بتعرض item.thumb لو موجود. أي عنصر مالوش thumb بيتعرض أول فريم
   من ملفه نفسه (فيديو أو صورة). مفيش مربع لون بدل الصورة.
   التحميل كسول: صورة المصغّر مبتتحمّلش غير لما البلاطة تقرب من الشاشة
   (loading=lazy + IntersectionObserver لأول فريم الفيديو)، فتاب فيه مئات البلاطات
   بيفتح من غير ما يحمّل مئات الصور.
   كل المسارات نسبية لـ index.html — يعني file:// محلي، مفيش أي طلب شبكة. */
(function(){
 if(window.GMLIBTH)return;
 var st=document.createElement('style');st.id='gmLibThumbCss';
 st.textContent=[
  '#grid .it>img.libth{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;border-radius:6px;background:#141c2b}',
  '#grid .it>img.libth.contain{object-fit:contain}',
  '#grid .it>canvas.libthv{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:6px;background:#141c2b}',
  '#grid.fxbig .it>img.libth{aspect-ratio:4/5;min-height:120px}',
  '#grid.fxbig .it>canvas.libthv{aspect-ratio:4/5;min-height:120px}'
 ].join('\n');
 try{document.head.appendChild(st)}catch(e){}

 var frameP={};       /* مسار الفيديو → Promise(dataURL لأول فريم) */
 var seen=new Set();
 function isLocal(u){u=String(u||'');return !/^[a-z][a-z0-9+.-]*:\/\//i.test(u)||/^file:/i.test(u)}
 function isVideo(u){return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(String(u||''))}
 function isImage(u){return /\.(png|jpe?g|webp|gif|avif|bmp)(\?|#|$)/i.test(String(u||''))}
 function makeImg(src,contain){
  var im=document.createElement('img');
  im.className='libth'+(contain?' contain':'');
  im.loading='lazy';im.decoding='async';im.alt='';im.draggable=false;
  im.dataset.local=isLocal(src)?'1':'0';
  im.addEventListener('error',function(){im.style.opacity='0'});
  im.src=src;
  return im;
 }
 /* أول فريم من فيديو: بنفك الفيديو مرة واحدة لكل مسار، والفريم بيتحفظ كـ dataURL */
 function firstFrameURL(src){
  if(frameP[src])return frameP[src];
  frameP[src]=new Promise(function(res,rej){
   var v=document.createElement('video');
   v.muted=true;v.playsInline=true;v.preload='auto';v.src=src;
   var done=false;
   function grab(){
    if(done)return;done=true;
    try{
     var w=v.videoWidth||0,h=v.videoHeight||0;
     if(!w||!h){rej(new Error('no frame'));return}
     var s=Math.min(1,192/Math.max(w,h));
     var cv=document.createElement('canvas');
     cv.width=Math.max(1,Math.round(w*s));cv.height=Math.max(1,Math.round(h*s));
     cv.getContext('2d').drawImage(v,0,0,cv.width,cv.height);
     res(cv.toDataURL('image/png'));
    }catch(e){rej(e)}
    try{v.removeAttribute('src');v.load()}catch(e){}
   }
   v.addEventListener('loadeddata',function(){try{v.currentTime=Math.min(.06,(v.duration||1)/3)}catch(e){grab()}});
   v.addEventListener('seeked',grab);
   v.addEventListener('error',function(){rej(new Error('video load'))});
   setTimeout(function(){if(!done)grab()},5000);
  });
  return frameP[src];
 }
 var io=null;
 function observe(el,fn){
  if(!('IntersectionObserver' in window)){fn();return}
  if(!io){
   io=new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ io.unobserve(e.target); try{e.target.__gmOnSeen&&e.target.__gmOnSeen()}catch(_){} } })
   },{root:null,rootMargin:'400px'});
  }
  el.__gmOnSeen=fn;io.observe(el);
 }
 /* بلاطة فيديو مالوش thumb: كانفس فاضي، وأول ما تقرب من الشاشة بنجيب أول فريم */
 function videoTile(src){
  var cv=document.createElement('canvas');cv.width=cv.height=96;cv.className='libthv';
  var x=cv.getContext('2d');
  x.fillStyle='#141c2b';x.fillRect(0,0,96,96);
  observe(cv,function(){
   firstFrameURL(src).then(function(url){
    var im=makeImg(url,true);
    im.dataset.realthumb='1';
    if(cv.parentNode)cv.parentNode.replaceChild(im,cv);
   }).catch(function(){
    x.strokeStyle='#39d0ff44';
    for(var i=0;i<96;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,96);x.stroke()}
   });
  });
  return cv;
 }
 window.GMLIBTH={
  img:makeImg,
  videoTile:videoTile,
  isLocal:isLocal,
  firstFrameURL:firstFrameURL,
  /* بلاطة عنصر ليه ملف: thumb الأول، وبعده أول فريم من الملف، وبعده null */
  tile:function(it){
   if(!it)return null;
   var thumb=it.thumb||it.th||it.poster;
   if(thumb)return makeImg(thumb,!!it.contain);
   var f=it.file||it.src;
   if(!f)return null;
   if(isVideo(f))return videoTile(f);
   if(isImage(f))return makeImg(f,true);
   return null;
  }
 };
})();

function buildGrid(){const g=$("#grid");g.innerHTML="";try{g.classList.toggle("fxbig",tab==="fx")}catch(e){}
 /* المصغّرات بتتجمّع وتترسم بعد البناء بدل ما تجمّد التبويب */
 _thumbQ=[];
 const bar=document.createElement("div");bar.className="libBar";
 bar.innerHTML='<button class="libTab'+(FAVON?"":" on")+'" data-f="0">الكل</button><button class="libTab'+(FAVON?" on":"")+'" data-f="1">\u2605 المفضلة</button><span class="libCnt"></span>';
 setTimeout(function(){
  if(!g.querySelector(".libBar")){const f=g.querySelector(":scope>.it");if(f)g.insertBefore(bar,f);else g.insertBefore(bar,g.firstChild||null)}
  const sIn=g.querySelector('input:not([type=range])');
  if(sIn&&!sIn.dataset.libHooked){sIn.dataset.libHooked="1";sIn.addEventListener("input",function(){setTimeout(function(){if(window.refreshLib)window.refreshLib()},60)})}
  if(window.refreshLib)window.refreshLib()},0);
 try{if(!window.__libObs){window.__libObs=new MutationObserver(function(){clearTimeout(window.__libT);window.__libT=setTimeout(function(){if(window.refreshLib)window.refreshLib()},80)});window.__libObs.observe(g,{childList:true});}}catch(e){}
 window.refreshLib=function(){const G=document.getElementById("grid");if(!G)return;G.querySelectorAll(".it").forEach(function(d){if(FAVON&&d.dataset.fav!=="1"){d.dataset.libhid="1";d.style.display="none"}else if(d.dataset.libhid==="1"){delete d.dataset.libhid;d.style.display=""}});const n=[].filter.call(G.querySelectorAll(".it"),function(d){return d.style.display!=="none"}).length;const c=G.querySelector(".libCnt");if(c)c.textContent=n+" عنصر"};
 bar.querySelectorAll(".libTab").forEach(function(b){b.onclick=function(){FAVON=b.dataset.f==="1";bar.querySelectorAll(".libTab").forEach(function(x){x.classList.toggle("on",x===b)});window.refreshLib()}});
 const add=(...a)=>g.appendChild(item(...a));
 if(tab==="tmpl"){tmplGrid(add)}
 if(tab==="vfx"){vfxGrid(add)}
 if(tab==="bg"){for(const _p of (window.PLATES||[]))add(_p.ar,(window.GMLIBTH&&GMLIBTH.tile(_p))||thumb((x,sz)=>{x.fillStyle="#0d1a2b";x.fillRect(0,0,sz,sz);x.fillStyle="#39d0ff";x.font="700 11px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("بيئة",sz/2,sz/2-8);x.font="700 8px Cairo,sans-serif";x.fillStyle="#7fa8c9";x.fillText("بلاطة",sz/2,sz/2+12)}),()=>addPlate(_p));
  for(const k in BG)for(let i=0;i<PAL.length;i++){add(BG[k][0]+" "+PALN[i],thumb((x,s)=>BG[k][1](x,s,s,1.5,PAL[i])),()=>addClip({type:"bg",track:"bg",kind:k,pal:i,dur:Math.max(S.defDur||5,S.dur-S.t)}))}}
 if(tab==="text"){TXT.forEach(([n,p],i)=>add(n,thumb((x,s)=>{x.fillStyle="#222";x.fillRect(0,0,s,s);x.font="800 26px "+(p.font?`"${p.font}"`:"Cairo")+",sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillStyle=p.col||"#fff";if(p.pill){x.fillStyle=p.pill;x.beginPath();x.roundRect(8,34,80,28,14);x.fill();x.fillStyle="#fff"}if(p.glow){x.shadowColor=p.glow;x.shadowBlur=10}x.fillText(p.en?"Aa":"نص",s/2,s/2)}),()=>addClip({type:"text",track:"text",text:p.en?"Your text":"اكتب نصك هنا",p:{...p},dur:S.defDur||5})))}
 if(tab==="shape"){for(const k in SHAPES)COLS.forEach(col=>add(SHAPES[k],thumb((x,s)=>{x.fillStyle="#15161e";x.fillRect(0,0,s,s);drawShape(x,k,s/2,s/2,s*.6,s*.6,col,true)}),()=>addClip({type:"shape",track:"shape",kind:k,p:{col,w:.3,h:.3,soft:true,float:true},dur:S.defDur||5,trIn:"pop"})))}
 if(tab==="trans"){for(const k in TRANS)if(k!=="none")add(TRANS[k].n,TRANS[k].gl!==undefined?glThumb(TRANS[k]):thumb((x,sz)=>{const sc=(x2,p,al)=>{let o={};try{o=TRANS[k].f(p,sz,sz,1)||{}}catch(e){}x2.save();x2.globalAlpha=al*(o.a??1);x2.translate(sz/2+(o.tx||0),sz/2+(o.ty||0));x2.rotate(o.r||0);const q=o.s||1;x2.scale(q*(o.sx||1),q*(o.sy||1));const g=x2.createLinearGradient(-30,-30,30,30);g.addColorStop(0,"#ffb04a");g.addColorStop(1,"#ff5d8f");x2.fillStyle=g;x2.beginPath();x2.roundRect(-30,-30,60,60,12);x2.fill();x2.restore()};x.fillStyle="#15161e";x.fillRect(0,0,sz,sz);sc(x,.12,.3);sc(x,.5,1)}),()=>{const c=sel();if(!c||!["text","shape","media","bg"].includes(c.type))return toast("اختار عنصر الأول");c.trIn=k;insp();req();S.t=c.start;seek(c.start);if(!S.playing)play()})}
 if(tab==="filt"){for(const k in FILT)add(FILT[k][0],thumb((x,s)=>{const gr=x.createLinearGradient(0,0,s,s);gr.addColorStop(0,"#ff7a59");gr.addColorStop(.5,"#6c8cff");gr.addColorStop(1,"#34d399");x.filter=FILT[k][1].replace(/(\d+)px/,(m,a)=>a/4+"px");x.fillStyle=gr;x.fillRect(0,0,s,s)}),()=>{const c=sel();if(!c||c.type==="audio"||c.type==="fx")return toast("اختار عنصر الأول");const cur=(c.filt&&c.filt!=="none")?c.filt:null;if(k==="none"&&!cur)return toast("مفيش فلتر متطبّق أصلاً — الفلتر الحالي: بدون");c.filt=k;insp();req();toast(k==="none"?"اتشال الفلتر":("فلتر: "+FILT[k][0]))})}
 if(tab==="wb"){wbPanel(add,g)}
 /* خلصنا بناء الشبكة: شغّل رسم المصغّرات المؤجّل */
 try{setTimeout(function(){if(_thumbQ&&_thumbQ.length)_thumbFlush();else _thumbQ=null},0)}catch(e){}
 if(tab==="stock"){stockPanel(add,g)}
 if(tab==="mg"){mgPanel(add,g)}
 if(tab==="fx"){fxHub(add,g);try{window.fxPackGrid&&fxPackGrid(add,g)}catch(e){}}
 if(tab==="sfx"){sfxPanel(g);
  for(const k in SOUNDS)add(SOUNDS[k]+" · مولّد",thumb((x,sz)=>{x.fillStyle="#1d1733";x.fillRect(0,0,sz,sz);let d;try{d=synth(k,8000)}catch(e){d=[]}const n=d.length||1,b=Math.max(1,Math.floor(n/80));const gr=x.createLinearGradient(0,0,sz,0);gr.addColorStop(0,"#8fa8ff");gr.addColorStop(1,"#4f8cff");x.fillStyle=gr;for(let i=0;i<80;i++){let m=0;for(let j=i*b;j<(i+1)*b&&j<n;j+=Math.max(1,b>>3))m=Math.max(m,Math.abs(d[j]||0));const hh=Math.max(2,m*sz*.8);x.fillRect(8+i*(sz-16)/80,(sz-hh)/2,1,hh)}}),()=>{addClip({type:"audio",track:"audio",synth:k,dur:synth(k,8000).length/8000,p:{vol:.5}});const c=sel(),a=ac(),b=bufferOf(c),s=a.createBufferSource();s.buffer=b;s.connect(a.destination);s.start()})}
 if(tab==="quran"){qBuildUI(g)}
 if(tab==="media"){const imp=document.createElement("div");imp.className="it";imp.style.gridColumn="1/-1";imp.innerHTML=`<div style="padding:10px;display:flex;gap:6px"><button id="bi" style="flex:1">+ ملفات</button><button id="bd" style="flex:1">+ فولدر (مؤثراتك)</button></div>`;g.appendChild(imp);$("#bi").onclick=()=>$("#file").click();$("#bd").onclick=()=>$("#dir").click();
  const pv=document.createElement("div");pv.className="it";pv.style.gridColumn="1/-1";pv.id="binpv";pv.innerHTML=`<div style="padding:8px;color:var(--mu)">اختار ملف عشان تشوفه هنا، وبعدين اسحبه للتايم لاين أو دوس "إضافة".</div>`;g.appendChild(pv);
  S.media.forEach((m,i)=>{const it=item(m.name,m.th||(m.kind==="audio"?"♪":"▶"),()=>binPreview(m));it.draggable=true;it.ondragstart=e=>e.dataTransfer.setData("text/plain",String(i));g.appendChild(it)})}
}
/* ===== لوحة المؤثرات الصوتية: تسجيلات حقيقية CC0، تسمعها قبل ما تحطها ===== */
/* كل تسجيل بيتظبط على نفس مستوى الذروة عشان المؤثرات تبان بنفس الصوت */
function normBuf(b,target){try{let pk=0;for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++){const a=d[i]<0?-d[i]:d[i];if(a>pk)pk=a}}
 if(pk>1e-4){const g=(target||0.9)/pk;if(g>0.02&&g<50){for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]*=g}}}
 return b}catch(e){return b}}
function sfxPreview(s){
 try{const a=ac();try{a.resume()}catch(_){}fetch(s.file).then(r=>r.arrayBuffer()).then(ab=>a.decodeAudioData(ab)).then(buf=>{
  if(window.__sfxPrev){try{window.__sfxPrev.stop()}catch(_){}}
  const src=a.createBufferSource(),gn=a.createGain();src.buffer=normBuf(buf,0.9);gn.gain.value=.9;src.connect(gn);gn.connect(a.destination);src.start();window.__sfxPrev=src;
 }).catch(e=>{window.__sfxErr=String(e&&e.message||e);toast("مقدرتش أشغّل المؤثر")})}catch(e){window.__sfxErr=String(e&&e.message||e);toast("مقدرتش أشغّل المؤثر")}
}
function sfxPanel(g){
 const hdr=t=>{const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.pointerEvents="none";
  d.innerHTML='<div style="padding:6px 4px;color:var(--mu);font:700 11px/1 inherit">'+t+'</div>';g.appendChild(d)};
 hdr("تسجيلات حقيقية · CC0 — دوس ▶ تسمع، أو اسحب على مسار الصوت");
 (window.SFX||[]).forEach(function(s){
  const d=document.createElement("div");d.className="it";d.draggable=true;d.dataset.sfx=s.id;
  d.title=s.ar+"\n"+(s.use||"")+"\n"+(s.licence||"")+" · "+(s.author||"")+"\n"+s.src;
  const k=document.createElement("canvas");k.width=k.height=96;const x=k.getContext("2d");
  x.fillStyle="#101a2e";x.fillRect(0,0,96,96);x.fillStyle="#39d0ff";x.font="700 26px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("♪",48,40);
  x.font="700 9px Cairo,sans-serif";x.fillStyle="#8fb6d6";x.fillText((s.dur?s.dur.toFixed(2):"")+"ث · CC0",48,64);
  d.appendChild(k);
  const bd=document.createElement("i");bd.className="itb";bd.textContent=ITB.sfx||"A";d.appendChild(bd);
  const lab=document.createElement("div");lab.textContent=s.ar;
  lab.style.cssText="padding:2px 4px 0;font-size:10.5px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
  d.appendChild(lab);
  const pv=document.createElement("button");pv.className="sfxpv";pv.textContent="▶ سمع";pv.title="سمع المؤثر قبل ما تحطه";
  pv.style.cssText="margin:2px 4px 5px;padding:2px 8px;border-radius:6px;border:1px solid #ffffff2b;background:#0b1220;color:#7be0ff;font:700 10.5px/1.5 inherit;cursor:pointer";
  pv.onclick=function(e){e.stopPropagation();e.preventDefault();sfxPreview(s)};d.appendChild(pv);
  d.onclick=function(){addSfx(s)};
  d.ondragstart=function(e){window.__TILEDRAG={fn:function(){addSfx(s)},label:s.ar,tab:"sfx"};try{e.dataTransfer.effectAllowed="copy";e.dataTransfer.setData("text/plain","goby-tile")}catch(_){}try{dropOverlay(true,"اسيب المؤثر على مسار الصوت")}catch(_){}};
  d.ondragend=function(){window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}};
  g.appendChild(d);
 });
 hdr("مولّد داخلي (مش تسجيل حقيقي)");
}
function binPreview(m){const pv=$("#binpv");pv.innerHTML="";const box=document.createElement("div");box.style.padding="6px";
 if(m.kind==="image"){const i=new Image();i.src=m.el.src;i.style.cssText="width:100%;border-radius:6px";box.appendChild(i)}
 else if(m.kind==="video"){const v=document.createElement("video");v.src=m.el.src;v.controls=true;v.style.cssText="width:100%;border-radius:6px";box.appendChild(v)}
 else{box.innerHTML=`<div>♪ ${escT(m.name)} (${m.dur.toFixed(1)}s)</div>`;const b=document.createElement("button");b.textContent="سماع";b.onclick=()=>{const a=ac(),s=a.createBufferSource();s.buffer=m.buf;s.connect(a.destination);s.start()};box.appendChild(b)}
 const ad=document.createElement("button");ad.className="pri";ad.style.marginTop="6px";ad.textContent="إضافة للتايم لاين";ad.onclick=()=>useMedia(m);box.appendChild(ad);pv.appendChild(box)}

/* ===== سحب وإفلات حقيقي: من الديسكتوب أو من تاب المتصفح على التايم لاين ===== */
let DROPOV=null,DRAGDEPTH=0;
function dropOverlay(on,label){
 if(!DROPOV){DROPOV=document.createElement("div");DROPOV.id="dropOv";
  DROPOV.style.cssText="position:fixed;inset:0;z-index:99999;pointer-events:none;display:none;align-items:center;justify-content:center;background:rgba(10,12,18,.55);box-shadow:inset 0 0 0 3px rgba(255,176,74,.9);font:700 22px/1.7 Cairo,system-ui,sans-serif;color:#ffd9a3;text-align:center;padding:28px;border-radius:10px";
  document.body.appendChild(DROPOV)}
 DROPOV.textContent=label||"اسيب الملف هنا — هيتحط على التايم لاين";
 DROPOV.style.display=on?"flex":"none";
}
function hasFiles(dt){if(!dt)return false;try{if(dt.types)for(const t of dt.types)if(t==="Files")return true}catch(e){}return !!(dt.files&&dt.files.length)}
function dtFiles(dt){
 const out=[];
 try{if(dt.files)for(const f of dt.files)if(f)out.push(f)}catch(e){}
 if(!out.length&&dt.items){try{for(const it of dt.items){if(it&&it.kind==="file"){const f=it.getAsFile();if(f)out.push(f)}}}catch(e){}}
 return out;
}
function dragHasPayload(e){if(window.__TILEDRAG)return true;const dt=e.dataTransfer;if(!dt)return false;if(hasFiles(dt))return true;try{if(dt.types)for(const t of dt.types)if(t==="text/uri-list"||t==="text/html")return true}catch(_){}return false}
async function fileFromDragUrl(dt){
 try{
  let u="";try{u=dt.getData("text/uri-list")||""}catch(e){}
  if(!u){try{const h=dt.getData("text/html")||"";const mm=/<img[^>]+src=["']([^"']+)["']/i.exec(h);if(mm)u=mm[1]}catch(e){}}
  u=String(u||"").split("\n").map(x=>x.trim()).filter(x=>x&&x[0]!=="#")[0];
  if(!u)return null;
  const r=await fetch(u,{mode:"cors"});if(!r.ok)return null;
  const b=await r.blob();if(!b||!b.size)return null;
  let nm=(u.split("?")[0].split("#")[0].split("/").pop()||"ملف").trim()||"ملف";
  if(!/\.[a-z0-9]{2,5}$/i.test(nm)){const t=(b.type||"").split("/")[1];nm=nm+"."+(t&&t!=="octet-stream"?t.replace(/\+.*/,""):"bin")}
  return new File([b],nm,{type:b.type||"application/octet-stream"});
 }catch(e){return null}
}
async function dropToTimeline(files,x,y,atTime){
 const list=Array.from(files||[]);
 if(!list.length)return;
 const before=S.media.length;
 await importFiles(list);
 const added=S.media.slice(before);
 if(!added.length){toast("مفيش ملف اتضاف");return}
 let lane=null;try{const el=document.elementFromPoint(x,y);lane=el&&el.closest?el.closest(".lane"):null}catch(e){}
 const r=inner.getBoundingClientRect();
 const st0=(atTime!=null&&isFinite(atTime))?Math.max(0,+atTime):Math.max(0,(x-r.left)/S.zoom);
 let at=st0,n=0,last=null;
 for(const m of added){
  const isA=m.kind==="audio";
  let tr=lane?S.tracks.find(t=>t.id===+lane.dataset.id):null;
  if(!tr||((tr.k==="audio")!==isA))tr=S.tracks.find(t=>t.k===(isA?"audio":"media"))||S.tracks.find(t=>t.k==="media")||tr;
  if(!tr)continue;
  const dur=isA?m.dur:(m.kind==="video"?m.dur:(S.defDur||5));
  let s=at;
  const busy=S.clips.filter(c=>c.track===tr.id).sort((a,b)=>a.start-b.start);
  let moved=true,guard=0;
  while(moved&&guard++<200){moved=false;
   for(const c of busy){if(s<c.start+c.dur&&s+dur>c.start){s=c.start+c.dur;moved=true}}
  }
  const base=isA?{type:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}}
                 :{type:"media",el:m.el,file:m.file,name:m.name,dur, p:{fit:"cover",kb:m.kind==="image",vol:1}};
  base.start=s;base.track=tr.id;last=addClip(base);n++;
  at=s+dur;
 }
 if(last)revealClip(last);
 if(n)toast(n===1?"الملف اتحط على التايم لاين":(n+" ملفات اتحطت على التايم لاين"));
}
lanes.addEventListener("dragover",e=>{if(dragHasPayload(e)){e.preventDefault();try{e.dataTransfer.dropEffect="copy"}catch(_){}dropOverlay(true)}});
window.addEventListener("dragover",e=>{if(dragHasPayload(e)){e.preventDefault();try{e.dataTransfer.dropEffect="copy"}catch(_){}dropOverlay(true)}},true);
window.addEventListener("dragleave",e=>{if(e.relatedTarget||e.clientX<=0||e.clientY<=0)dropOverlay(false)});
window.addEventListener("dragend",()=>dropOverlay(false));
window.addEventListener("drop",async e=>{
 if(window.__TILEDRAG){if(!(e.target&&e.target.closest&&e.target.closest("#lanes,.lane,#tl,.lanes"))){window.__TILEDRAG=null;dropOverlay(false);return}}
 const dt=e.dataTransfer;if(!dragHasPayload(e)){dropOverlay(false);return}
 e.preventDefault();dropOverlay(false);
 if(e.target&&e.target.closest&&e.target.closest("#lanes,.lane,#tl,.lanes"))return; /* التايم لاين بيعالجها بنفسه */
 if(hasFiles(dt)){await dropToTimeline(dtFiles(dt),e.clientX,e.clientY);return}
 const f=await fileFromDragUrl(dt);
 if(f)await dropToTimeline([f],e.clientX,e.clientY);
 else toast("الصورة دي مش مسموح تسحبها من الموقع — نزّلها على الجهاز واسحبها");
},true);
lanes.addEventListener("dragover",e=>e.preventDefault());
lanes.addEventListener("drop",e=>{e.preventDefault();if(window.__TILEDRAG){const _t=window.__TILEDRAG;window.__TILEDRAG=null;try{dropOverlay(false)}catch(_){}e.stopPropagation();const _r=inner.getBoundingClientRect(),_px=e.clientX-_r.left,_st=Math.max(0,(tlRTL()?(_r.width-_px):_px)/S.zoom);const _cl=e.target&&e.target.closest?e.target.closest(".clip"):null;const _id=_cl&&_cl.dataset?_cl.dataset.id:null;if(_id){const _c=S.clips.find(x=>x.id===+_id);if(_c){S.msel=[_c.id];S.sel=_c.id;/* وقت الإفلات نفسه، مش بداية الكليب */S.t=Math.max(_c.start,Math.min(_st,_c.start+(_c.dur||0)))}}else{S.sel=null;S.msel=[];S.t=Math.min(_st,S.dur||_st)}try{const _lane=e.target?.closest?.(".lane");_t.fn&&_t.fn({track:_lane?+_lane.dataset.id:undefined})}catch(_er){toast("مقدرتش أطبّق العنصر هنا")}
    /* بلاطات الفلاتر والتأثيرات بتتطبّق على كليب؛ لو الإفلات على مكان فاضي مفيش حاجة هتحصل — نقولها */
    if(!_id&&(_t.tab==="filt"||_t.tab==="afx"))try{toast("«"+(_t.label||"المؤثر")+"» بيتطبّق على كليب — اسحبه على الكليب نفسه")}catch(_){}try{buildTL();insp();req()}catch(_e2){}return}if(hasFiles(e.dataTransfer)){e.stopPropagation();dropToTimeline(dtFiles(e.dataTransfer),e.clientX,e.clientY);return}const m=S.media[+e.dataTransfer.getData("text/plain")];if(!m)return;const ln=e.target.closest(".lane");const r=inner.getBoundingClientRect();
 const _px=e.clientX-r.left;
 /* في العربي الوقت بيمشي من اليمين للشمال، فنحسب المكان بالعكس عشان الكليب ينزل تحت الإيد */
 const st=Math.max(0,(tlRTL()?(r.width-_px):_px)/S.zoom),tr=ln&&S.tracks.find(t=>t.id===+ln.dataset.id);const ok=!!tr;
 const base=m.kind==="audio"?{type:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}}:{type:"media",el:m.el,file:m.file,name:m.name,dur:m.kind==="video"?m.dur:(S.defDur||5),p:{fit:"cover",kb:m.kind==="image",vol:1}};
 base.start=st;base.track=ok?tr.id:(m.kind==="audio"?"audio":"media");if(ok&&S.clips.some(o=>o.track===tr.id&&o.start<st+base.dur&&st<o.start+o.dur))base.track=m.kind==="audio"?"audio":"media";addClip(base)});
const NTR=()=>(window.montageNative&&window.montageNative.transcode)?window.montageNative.transcode.bind(window.montageNative):(window.FFIMP?window.FFIMP.transcode:null);
async function importFiles(files){let n=0,dups=0;const bad=[];
 for(const f of files){
  /* نفس الملف مرتين (دوسة مزدوجة أو سحب مكرر) مايتضافش تاني */
  try{if(f&&f.name&&(S.media||[]).some(m=>m.name===f.name&&(m.size==null||f.size==null||m.size===f.size)&&m.kind!=="audio")){dups++;continue}}catch(e){}
  const ext=f.name.split(".").pop().toLowerCase(),url=URL.createObjectURL(f);
  try{if(/^(ttf|otf|woff2?)$/.test(ext)){const nm=f.name.replace(/\.\w+$/,"");const ff=new FontFace(nm,await f.arrayBuffer());await ff.load();document.fonts.add(ff);S.fonts.push(nm);n++}
  else if(f.type.startsWith("image/")){const im=new Image();im.src=url;await im.decode();const th=thumb((x,s)=>x.drawImage(im,0,0,s,s));S.media.push({name:f.name,kind:"image",el:im,th,size:f.size});n++}
  else if(f.type.startsWith("video/")){const v=document.createElement("video");v.src=url;v.muted=false;v.playsInline=true;v.preload="auto";const ok=await new Promise(r=>{v.onloadeddata=()=>r(true);v.onerror=()=>r(false);setTimeout(()=>r(false),15000)});
   if(ok&&(v.videoWidth>0||!NTR())){S.media.push({name:f.name,kind:"video",el:v,dur:v.duration||5,file:f,size:f.size});n++}
   else if(window.FFIMP&&FFIMP.extractAlphaFrames&&/\.(mov|mkv|avi)$/i.test(f.name)){
    /* الملف مش بيتفك في المتصفح (زي ProRes) — بنحوّله مع الحفاظ على الشفافية بدل MP4 بيفقدها */
    try{
     toast("استخراج الفريمات بألفا من "+f.name+" ...");
     const seq=await FFIMP.extractAlphaFrames(f,{maxW:1280});
     if(seq&&seq.frames&&seq.frames.length>1){
      const imgs=[];for(const u of seq.frames){const im=new Image();im.src=u;imgs.push(im)}
      await new Promise(r=>{let k=0;const tick=()=>{if(++k>=imgs.length||k>400)r();else setTimeout(tick,10)};tick()});
      const cv=document.createElement("canvas");cv.width=imgs[0].naturalWidth||seq.w||640;cv.height=imgs[0].naturalHeight||seq.h||360;
      const cg=cv.getContext("2d");cg.drawImage(imgs[0],0,0,cv.width,cv.height);
      S.media.push({name:f.name,kind:"video",el:cv,seq:imgs,fps:seq.fps||30,dur:seq.dur||imgs.length/30,alpha:true});n++;
      toast("اتحوّل بألفا: "+imgs.length+" فريم");
     }
     else if(NTR()){const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.playsInline=true;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}
     else bad.push(f.name)
    }catch(e){try{toast("فشل التحويل بألفا: "+String(e&&e.message||e).slice(0,60))}catch(_){}bad.push(f.name)}
   }
   else if(NTR()){toast("تحويل "+f.name+" ...");const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.playsInline=true;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}
   else bad.push(f.name)}
  else if(f.type.startsWith("audio/")||/^(mp3|wav|ogg|m4a)$/.test(ext)){const b=await ac().decodeAudioData(await f.arrayBuffer());S.media.push({name:f.name,kind:"audio",buf:b,dur:b.duration});n++}
  else if(ext==="srt"){importSRT(await f.text());n++}
  else if(NTR()){const u2=await NTR()(f);if(u2){const v2=document.createElement("video");v2.src=u2;v2.preload="auto";await new Promise(r=>{v2.onloadeddata=r;v2.onerror=r});S.media.push({name:f.name,kind:"video",el:v2,dur:v2.duration||5});n++}else bad.push(f.name)}else bad.push(f.name)}catch(e){bad.push(f.name)}}
 if(bad.length)stNote("ملفات مش مدعومة على الجهاز ده ("+bad.length+"):\n"+bad.slice(0,8).join("\n")+"\nحوّلها إلى MP4 (H.264) أو MP3/WAV. نسخة ويندوز بتحول أغلب الصيغ تلقائيا.");
 toast("تم استيراد "+n+" ملف");tab="media";buildTabs();buildGrid();try{if(window.MLPAINT)setTimeout(function(){MLPAINT()},250)}catch(_){}}
function useMedia(m){const c=m.kind==="audio"?addClip({type:"audio",track:"audio",buf:m.buf,name:m.name,dur:m.dur,p:{vol:.5}})
 :addClip({type:"media",track:"media",el:m.el,name:m.name,dur:m.kind==="video"?m.dur:(S.defDur||5),p:{fit:"cover",kb:m.kind==="image"}});
 revealClip(c);return c}
function importSRT(txt){const re=/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n([\s\S]*?)(?=\n\s*\n|$)/g;let m,n=0;const tm=(a,b,c,d)=>+a*3600+ +b*60+ +c+ +d/1000;
 while((m=re.exec(txt))){addClip({type:"text",track:"text",text:m[9].replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,"").replace(/\n/g," ").trim(),start:tm(m[1],m[2],m[3],m[4]),dur:tm(m[5],m[6],m[7],m[8])-tm(m[1],m[2],m[3],m[4]),p:{size:64,pill:"#000a",y:.8,anim:"fadeUp",animD:.25}},false);n++}toast("ترجمة: "+n+" سطر")}
$("#file").onchange=e=>{
 const fs=Array.from(e.target.files||[]);const toTL=window.__importToTimeline;window.__importToTimeline=false;
 /* بعد أي استيراد: عدّاد «مكتبة الوسائط» يتحدث من نفس مصدر البلاطات */
 try{setTimeout(function(){if(window.MLPAINT)MLPAINT()},300);setTimeout(function(){if(window.MLPAINT)MLPAINT()},1500)}catch(_){}
 if(!fs.length)return;
 if(toTL){const ln=document.querySelector('#lanes .lane[data-k="media"]')||document.querySelector('#lanes .lane');
  const r=ln?ln.getBoundingClientRect():{left:0,top:0,height:20};
  dropToTimeline(fs,r.left+Math.max(0,S.t)*S.zoom,r.top+(r.height||20)/2,S.t);}
 else importFiles(fs);
};
$("#dir").onchange=e=>importFiles(e.target.files);
/* ===== قائمة سطح المكتب: استيراد / تصدير ===== */
function openImportDialog(){const f=$("#file");if(f){window.__importToTimeline=true;f.value="";f.click();return true}toast("مفيش مدخل ملفات");return false}
try{
 if(window.montageNative&&typeof window.montageNative.onMenu==="function"){
  window.montageNative.onMenu(what=>{
   if(what==="import")openImportDialog();
   else if(what==="export"){const b=$("#bExp");if(b)b.click()}
   else if(what==="selectAll"){selectAllClips()}
  });
 }
}catch(e){}
addEventListener("keydown",e=>{
 if(/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||""))return;
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&String(e.key||"").toLowerCase()==="o"){e.preventDefault();openImportDialog()}
});
// ================= EXPORT =================
async function slowExport(){if(!window.MediaRecorder)return toast("المتصفح مش بيدعم التصدير");pause();const a=ac(),dest=a.createMediaStreamDestination();
 const ec=document.createElement("canvas");ec.width=S.w;ec.height=S.h;const ex=ec.getContext("2d");
 const stream=ec.captureStream(FPS());dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t));
 const mime=["video/mp4;codecs=avc1","video/webm;codecs=vp9,opus","video/webm"].find(m=>MediaRecorder.isTypeSupported(m));
 const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:8e6}),ch=[];rec.ondataavailable=e=>ch.push(e.data);
 const done=new Promise(r=>rec.onstop=r);S.t=0;S.playing=false;
 /* قبل ما نسجل: قفل كل فيديو على زمن البداية واستنى الـseek يخلص، عشان أول فريم ما يبقاش فاضي */
 const primeSeek=async()=>{const ps=[];for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
   const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;const want=(c.p.in||0)+lt*(c.p.speed||1);
   try{c.el.pause()}catch(e){}
   if(Math.abs(c.el.currentTime-want)>0.02){ps.push(new Promise(r=>{const h=()=>{c.el.removeEventListener("seeked",h);r()};c.el.addEventListener("seeked",h);setTimeout(r,900)}));try{c.el.currentTime=want}catch(e){}}}
   return Promise.all(ps)};
 await primeSeek();tStart=0;t0=performance.now();startAudio(dest);
 /* صوت الفيديو نفسه: قبل كده كان بيتسجل من كليبات الصوت المنفصلة بس، فالفيديو بصوته كان يطلع بدون صوته.
    بنشغّل نسخة صوتية من نفس الملف على الـdestination (عنصر الفيديو مقفول على الفريمات فمش بينفع ناخد منه صوت). */
 const expAud=[];
 try{for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO"||c.p.mute)continue;
   const src0=c.el.currentSrc||c.el.src;if(!src0)continue;
   try{const au=document.createElement("audio");au.src=src0;au.preload="auto";au.crossOrigin="anonymous";
     const node=a.createMediaElementSource(au);const gg=a.createGain();
     gg.gain.value=clamp((c.p.vol??1)*(c.p.gain??1));node.connect(gg);gg.connect(dest);gg.connect(a.destination);
     c.el.muted=true;c.__wasMuted=false;expAud.push({au,start:Math.max(0,c.start),in:(c.p.in||0),dur:c.dur});}catch(e){}
 }}catch(e){}
 /* صوت الفيديو اللي جوه مشهد/قالب: كان ناقص خالص (بيتصدّر صورة بلا صوت).
    بنحسب مقاطع الصوت بنفس منطق mediaT (سرعة/تكرار) وبنشغّل كل مقطع بإزاحته. */
 const expAudSeg=[];
 try{for(const c of S.clips){
   if(c.type!=="studio"||!c.st)continue;
   const pp=c.st.params||{};if(!pp.img)continue;
   let m=null;try{m=(S.media||[]).find(x=>x.name===pp.img)}catch(e){}
   if(!m||m.kind!=="video"||!m.el)continue;
   if(pp.mute)continue;
   const src0=m.el.currentSrc||m.el.src;if(!src0)continue;
   const speed=Math.max(.1,+(pp.speed||1));
   const durV=(isFinite(m.el.duration)&&m.el.duration>0)?m.el.duration:(+m.dur||0);
   if(!durV)continue;
   const mt=(t)=>{const loop=(pp.mLoop!=0),rep=Math.max(0,+(pp.mRep||0));const x=Math.max(0,t)*speed;
     if(!loop)return Math.max(0,Math.min(x,durV-.001));
     if(rep>0){const mx=durV*rep;return x>=mx?durV-.001:x%durV}
     return x%durV};
   const off0=Math.max(0,Math.min(mt(0),durV-.05));
   const loop=(pp.mLoop!=0),rep=Math.max(0,+(pp.mRep||0));
   const segs=[];
   if(!loop){segs.push({at:0,off:off0,len:Math.max(0,Math.min(c.dur,(durV-off0)/speed))})}
   else{const maxLen=rep>0?Math.min(c.dur,rep*durV/speed):c.dur;let t=0,off=off0;
     while(t<maxLen-.02&&segs.length<300){const len=Math.min((durV-off)/speed,maxLen-t);segs.push({at:t,off:off,len:len});t+=len;off=0}}
   if(!segs.length)continue;
   try{const au=document.createElement("audio");au.src=src0;au.preload="auto";au.crossOrigin="anonymous";
     const node=a.createMediaElementSource(au);const gg=a.createGain();
     gg.gain.value=clamp((pp.vol??1)*(pp.gain??1));node.connect(gg);gg.connect(dest);gg.connect(a.destination);
     try{au.playbackRate=speed}catch(e){}
     expAud.push({au:au});
     segs.forEach(sg=>expAudSeg.push({au:au,at:Math.max(0,c.start)+sg.at,off:sg.off,len:sg.len}));
   }catch(e){}
 }}catch(e){}
 expAudSeg.sort((p,q)=>p.at-q.at);
 expAudSeg.forEach(sg=>{try{const delay=Math.max(0,sg.at)*1000;
   const go=()=>{try{sg.au.currentTime=sg.off;sg.au.play().catch(()=>{})}catch(e){}
     if(isFinite(sg.len)&&sg.len>0)setTimeout(()=>{try{sg.au.pause()}catch(e){}},Math.max(30,sg.len*1000))};
   if(delay)setTimeout(go,delay);else go();
 }catch(e){}});
 expAud.forEach(o=>{if(!isFinite(o.start))return;try{const delay=Math.max(0,o.start)*1000;
   if(delay)setTimeout(()=>{try{o.au.currentTime=o.in;o.au.play().catch(()=>{})}catch(e){}},delay);
   else{o.au.currentTime=o.in;o.au.play().catch(()=>{})}}catch(e){}});
 rec.start(500);
 /* التصدير بيقفل كل فيديو على الزمن الصح بدل ما يسيبه شغال: قبل كده كان الفيديو بيكمل تشغيل لوحده
    فالإطار المصدَّر ما كانش بيطابق لحظة التايم لاين (الاوفرلاي صح والفيديو مزحوط زمنيًا). */
 const _spP=new Map();
function scenePrimeReady(){
 let ready=true;
 try{
  for(const c of (S.clips||[])){
   if(c.type!=="studio"||!c.st)continue;
   const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;
   const pp=c.st.params||{};if(!pp.img)continue;
   let isVid=false;
   try{const m=(S.media||[]).find(x=>x.name===pp.img);isVid=!!(m&&m.kind==="video")}catch(e){}
   if(!isVid)continue;
   const tool=(window.STC&&STC.get)?STC.get(c.st.tool):null;
   if(!tool||typeof tool.primeOne!=="function")continue;
   const key=lt.toFixed(3);
   const rec=_spP.get(c.id);
   if(rec&&rec.key===key){if(!rec.done)ready=false;continue}
   const nr={key:key,done:false};_spP.set(c.id,nr);
   Promise.resolve().then(()=>tool.primeOne(pp,lt)).then(()=>{nr.done=true}).catch(()=>{nr.done=true});
   ready=false;
  }
 }catch(e){}
 return ready;
}
const expSeek=()=>{let ready=scenePrimeReady();for(const c of S.clips){if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
  const lt=S.t-c.start;if(lt<0||lt>c.dur)continue;const want=(c.p.in||0)+lt*(c.p.speed||1);
  if(c.el.paused===false)try{c.el.pause()}catch(e){}
  if(c.el.seeking||Math.abs(c.el.currentTime-want)>0.05){ready=false;if(Math.abs(c.el.currentTime-want)>0.05)try{c.el.currentTime=want}catch(e){}}}
  return ready};
 try{if(window.STCLIP)STCLIP.pq=1}catch(e){}
 const b=$("#bExp");let lf=-1;const step=()=>{const raw=(performance.now()-t0)/1000;if(raw>=S.dur){rec.stop();return}const fr=Math.floor(raw*FPS());if(fr===lf){requestAnimationFrame(step);return}lf=fr;S.t=fr/FPS();
  const ready=expSeek();if(!ready&&performance.now()-(window.__expLastDraw||0)<260){requestAnimationFrame(step);return}
  window.__expLastDraw=performance.now();
  draw(ex,S.t,S.w,S.h,1);b.textContent="تصدير "+Math.round(S.t/S.dur*100)+"%";requestAnimationFrame(step)};step();await done;
 S.playing=false;stopAudio();try{expAud.forEach(o=>{try{o.au.pause()}catch(e){}});for(const c of S.clips){if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO"&&c.__wasMuted===false)c.el.muted=!!c.p.mute}}catch(e){}b.textContent="تصدير فيديو";const blob=new Blob(ch,{type:mime.split(";")[0]}),ext=mime.includes("mp4")?"mp4":"webm";
 if(window.AndroidApp){const nm="montage-"+Date.now()+"."+ext;if(AndroidApp.beginSave(nm,blob.type)){const CH=3*1024*512;for(let o=0;o<blob.size;o+=CH){const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(",")[1]);fr.readAsDataURL(blob.slice(o,o+CH))});AndroidApp.appendChunk(b64)}toast("اتحفظ: "+AndroidApp.finishSave())}}
 else{const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;l.download="video."+ext;l.click()}S.t=0;req();toast("تم التصدير")}
// ================= DEMO PROJECT =================
function demo(){
 /* الديمو مشروع عرض مش شغل المستخدم: مايتحفظش تلقائي أبدًا ولا يمسح مشروع محفوظ */
 S.__demo=true; S.pid=S.pid||("p"+Date.now());
 addClip({type:"bg",track:"bg",kind:"clay",pal:0,start:0,dur:12,p:{}},false);
 addClip({type:"fx",track:"fx",kind:"vignette",start:0,dur:12},false);addClip({type:"fx",track:"fx",kind:"grain",start:0,dur:12},false);addClip({type:"fx",track:"fx",kind:"dust",start:0,dur:12},false);
 addClip({type:"shape",track:"shape",kind:"circle",start:.3,dur:5,p:{col:"#ff7ab6",w:.34,h:.34,x:.5,y:.3,soft:true,float:true},trIn:"pop"},false);
 addClip({type:"shape",track:"shape",kind:"star",start:1.2,dur:4.5,p:{col:"#fbbf24",w:.16,h:.16,x:.78,y:.18,soft:true,float:true,rot:.3},trIn:"spin"},false);
 addClip({type:"text",track:"text",text:"افتكاسات",start:.8,dur:4,p:{size:190,col:"#fff",anim:"pop",glow:"#6c8cff",y:.3},trOut:"fade"},false);
 addClip({type:"text",track:"text",text:"مونتاج بسيط وسريع بإمكانيات كبيرة",start:2.2,dur:6,p:{size:80,col:"#ffd166",anim:"fadeUp",y:.55},trOut:"blur"},false);
 addClip({type:"text",track:"text",text:"اسحب، قص، وصدّر",start:5,dur:6,p:{size:64,col:"#fff",pill:"#6c8cffcc",anim:"slideR",y:.72}},false);
 addClip({type:"audio",track:"audio",synth:"whoosh",start:.2,dur:.7,p:{vol:.4}},false);addClip({type:"audio",track:"audio",synth:"pop",start:.45,dur:.18,p:{vol:.5}},false);addClip({type:"audio",track:"audio",synth:"sparkle",start:2.2,dur:.9,p:{vol:.3}},false);
 S.sel=null;hist=[];
}
// ================= UPDATER =================

/* شريط تحديث غير مُقاطِع: مفيش reload ولا ريستارت من عندنا — القرار للمستخدم */
function updateBanner(ver){
  try{
    var id="updBar";var old=document.getElementById(id);if(old)old.remove();
    var b=document.createElement("div");b.id=id;
    b.style.cssText="position:fixed;inset-inline:0;bottom:0;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:center;padding:8px 12px;background:#1b2436;color:#e8eefc;border-top:1px solid #3a4a68;font:600 13px Cairo,sans-serif";
    var t=document.createElement("span");t.textContent=(window.I18N&&I18N.lang==="en")?"Update "+ver+" is ready. Save your work, then restart when you want.":"تحديث "+ver+" جاهز — احفظ شغلك، وشغّل النسخة الجديدة وقت ما تحب";
    var go=document.createElement("button");go.textContent=(window.I18N&&I18N.lang==="en")?"Restart now":"شغّل النسخة الجديدة";
    go.style.cssText="padding:5px 12px;border-radius:8px;border:0;background:#3d7bfd;color:#fff;font:700 13px Cairo,sans-serif;cursor:pointer";
    go.onclick=function(){ if(document.body.dataset.dirty==="1" && !confirm((window.I18N&&I18N.lang==="en")?"Unsaved work may be lost. Continue?":"في شغل مش محفوظ. أكمل؟"))return; location.reload(); };
    var x=document.createElement("button");x.textContent="✕";x.style.cssText="background:none;border:0;color:#9fb0c8;cursor:pointer;font-size:15px";
    x.onclick=function(){b.remove()};
    b.appendChild(t);b.appendChild(go);b.appendChild(x);document.body.appendChild(b);
  }catch(e){}
}


/* حالة التحديث جوه التطبيق (نسخة سطح المكتب): بتعرض النسخة والحالة، والريستارت بقرار المستخدم */
function updateBannerEx(text,btnText,onClick,spinner){
  try{
    var id="updBar";var old=document.getElementById(id);if(old)old.remove();
    if(!text)return;
    var b=document.createElement("div");b.id=id;
    b.style.cssText="position:fixed;inset-inline:0;bottom:0;z-index:9999;display:flex;gap:10px;align-items:center;justify-content:center;padding:8px 12px;background:#1b2436;color:#e8eefc;border-top:1px solid #3a4a68;font:600 13px Cairo,sans-serif";
    var t=document.createElement("span");t.textContent=text;b.appendChild(t);
    if(btnText){var go=document.createElement("button");go.textContent=btnText;
      go.style.cssText="padding:5px 12px;border-radius:8px;border:0;background:#3d7bfd;color:#fff;font:700 13px Cairo,sans-serif;cursor:pointer";
      go.onclick=onClick;b.appendChild(go)}
    if(!spinner){var x=document.createElement("button");x.textContent="✕";x.style.cssText="background:none;border:0;color:#9fb0c8;cursor:pointer;font-size:15px";x.onclick=function(){b.remove()};b.appendChild(x)}
    document.body.appendChild(b);
  }catch(e){}
}
(function nativeUpdateUI(){
  try{
    var n=window.montageNative&&window.montageNative.update;
    if(!n||!n.onState)return;
    var EN=function(){try{return window.I18N&&I18N.lang==="en"}catch(e){return false}};
    n.onState(function(st){
      if(!st)return;
      if(st.state==="checking")updateBannerEx(EN()?"Checking for updates…":"بيتحقق من التحديثات…",null,null,true);
      else if(st.state==="downloading"){
        var mb=function(b){return Math.round((b||0)/104857.6)/10};
        var txt=(EN()?"Downloading update ":"بينزّل التحديث ")+(st.percent||0)+"%";
        if(st.total)txt+=" — "+mb(st.total)+" MB";
        if(st.total&&st.full&&st.total<st.full*0.95)txt+=(EN()?" (delta, full installer "+mb(st.full)+" MB)":" (دلتا — النسخة الكاملة "+mb(st.full)+" م.ب)");
        updateBannerEx(txt,null,null,true);
      }
      else if(st.state==="current"){var b=document.getElementById("updBar");if(b)b.remove()}
      else if(st.state==="ready"){
        var mb2=function(b){return Math.round((b||0)/104857.6)/10};
        var t2=(EN()?"Update "+st.version+" is ready — restart when you like":"تحديث "+st.version+" جاهز — شغّل النسخة الجديدة وقت ما تحب");
        if(st.full)t2+=(EN()?"  ·  installer "+mb2(st.full)+" MB":"  ·  الملف الكامل "+mb2(st.full)+" م.ب");
        updateBannerEx(t2,(EN()?"Restart now":"شغّل النسخة الجديدة"),function(){try{n.restart()}catch(e){}});
      }
      else if(st.state==="error")updateBannerEx(EN()?"Update check failed":"تعذّر التحقق من التحديث",EN()?"Retry":"حاول تاني",function(){try{n.check()}catch(e){}});
    });
  }catch(e){}
})();


/* أزرار النافذة (سطح المكتب بس): إغلاق/تكبير/تصغير مرسومة جوه شريطنا، ومش بتظهر في نسخة الويب */
(function winCtlUI(){
  try{
    var n=window.montageNative&&window.montageNative.winCtl;
    if(!n)return;
    document.documentElement.classList.add('native');
    var top=document.querySelector('#top');if(!top||document.getElementById('winCtl'))return;
    var wrap=document.createElement('div');wrap.id='winCtl';
    wrap.style.cssText='display:flex;gap:6px;align-items:center;margin-inline-start:10px;-webkit-app-region:no-drag';
    function mk(label,title,fn,cls){var b=document.createElement('button');b.type='button';b.textContent=label;b.title=title;b.className='wbtn'+(cls?' '+cls:'');b.onclick=fn;return b}
    wrap.appendChild(mk("—","تصغير",function(){n.min()}));
    wrap.appendChild(mk("▢","تكبير / استعادة",function(){n.max()}));
    wrap.appendChild(mk("✕","إغلاق",function(){n.close()},"wclose"));
    top.appendChild(wrap);
  }catch(e){}
})();

/* رقم النسخة ظاهر جنب اسم المشروع — بيتقرأ من version.json وقت التشغيل،
   فالمستخدم يقدر يعرف النسخة اللي شغالة من غير ما يفتح خصائص الملف. */
/* كاميرا 3D (مدار 360° + كيفريمات): الكود واللوحة كانوا موجودين بس مفيش زرار
   بيفتحهم، فالميزة كانت مستخبية. الزرار ده في الشريط العلوي بيفتح اللوحة. */
window.openCam3=function(){try{
 if(!window.CAM3){try{toast("كاميرا 3D لسه بتحمّل، جرّب تاني")}catch(e){};return}
 CAM3.paint();
}catch(e){try{toast("كاميرا 3D مش متاحة: "+((e&&e.message)||e))}catch(_){}}};
/* النسخة المعروضة = النسخة اللي الكود اللي شغال اتبني منها (window.BUILD_VERSION بيحطها build.py)،
   مش النسخة اللي على السيرفر. قبل كده كان بيقرا version.json فكان بيقول «آخر نسخة» وهو شغال نسخة قديمة.
   ولو السيرفر أحدث من اللي شغال، بنمسح الكاش والـSW ونعمل تحميل مرة واحدة (بحماية من التكرار). */
function healStale(serverV){try{
 const k="goby_heal_"+serverV;
 if(sessionStorage.getItem(k)==="1")return;
 sessionStorage.setItem(k,"1");
 (async()=>{
  try{const ks=await caches.keys();await Promise.all(ks.map(x=>caches.delete(x)))}catch(_){}
  try{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()))}catch(_){}
  /* كاش HTTP بتاع Pages (max-age=600) بيفضل يخدم نفس الملف حتى بعد مسح caches،
     فبنجبر إعادة تحقق للملفات الأساسية قبل التحميل. */
  try{await Promise.all(["app.js","sw.js","index.html","version.json"].map(u=>fetch(u+"?h="+Date.now(),{cache:"reload"})))}catch(_){}
  location.reload();
 })();
}catch(e){}}
(function verTag(){try{
 const el=document.getElementById("verTag");if(!el)return;
 const build=String(window.BUILD_VERSION||VERSION||"").trim();
 const set=(v,stale)=>{const t=String(v||"").trim();if(/^\d+(\.\d+)+$/.test(t)){
   el.textContent="v"+t+(stale?" ⚠":"");
   el.title=stale?("الكود الشغال نسخة "+t+" والسيرفر عليه نسخة أحدث — بيتحدّث دلوقتي"):("النسخة الشغالة فعلاً: "+t)}};
 set(build,false);
 fetch("version.json?"+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(v=>{
  const sv=String((v&&v.version)||"").trim();
  /* المقارنة بتشتغل بس لما الكود يكون مبني بختم BUILD_VERSION — ملف التطوير في الجذر مالوش ختم،
     ولو قارناه بالنسخة اللي على السيرفر كان هيفضل يعمل reload في حلقة. */
  if(!/^\d+(\.\d+)+$/.test(sv)||!window.BUILD_VERSION)return;
  const cmp=(a,b)=>{const A=a.split('.').map(Number),B=b.split('.').map(Number);for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i]||0,y=B[i]||0;if(x!==y)return x>y?1:-1}return 0};
  if(cmp(sv,build)>0){set(build,true);healStale(sv)}
 }).catch(()=>{});
}catch(e){}})();
async function checkUpdate(manual){try{const r=await fetch("version.json?"+Date.now(),{cache:"no-store"});const v=await r.json();
  const localV=(window.BUILD_VERSION||VERSION||'0');
  const cmp=(a,b)=>{const A=String(a).split('.').map(Number),B=String(b).split('.').map(Number);for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i]||0,y=B[i]||0;if(x!==y)return x>y?1:-1}return 0};
  const newer=/^\d+(\.\d+)*$/.test(String(v.version))&&cmp(v.version,localV)>0;
  if(newer&&/^https?:$/.test(location.protocol)){
   try{const reg=await navigator.serviceWorker?.getRegistration();await reg?.update()}catch(e){}
   try{const ks=await caches.keys();await Promise.all(ks.map(x=>caches.delete(x)))}catch(e){}
   updateBanner(v.version)
  }else if(manual)toast("أنت على آخر نسخة "+localV);
  try{const el=document.getElementById("verTag");if(el&&localV)el.textContent="v"+localV}catch(e){}}catch(e){manual&&toast("مفيش نت، شغال بالنسخة المحفوظة")}}
if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register("sw.js").catch(()=>{});
setInterval(()=>checkUpdate(false),600000);
// ================= INIT =================
S.q=.5;sizeCanvas();
try{if(pqManual()){const v=+(localStorage.getItem(PQ_KEY)||0);if(v>0){S.q=v;window.__pqCeil=v;sizeCanvas();qLabel()}}}catch(e){}
/* أي لمسة من المستخدم معناها إن الشغل بقى شغله، مش الديمو */
["pointerdown","keydown"].forEach(function(ev){addEventListener(ev,function(){try{S.__demo=false}catch(e){}},true)});
/* الإقلاع: لو فيه مشروع محفوظ تلقائيًا من جلسة سابقة، منفتحش الديمو خالص —
   كان الديمو بيتحفظ فوق مشروع المستخدم قبل ما الاسترجاع يشتغل. */
(function bootPick(){
 let j=null;try{j=JSON.parse(localStorage.getItem("montage-autosave")||"null")}catch(e){}
 if(j&&j.clips&&j.clips.length&&!j.demo)return;   /* هيترجع في restoreAuto */
 demo();
})();buildTabs();buildGrid();buildTL();insp();renderNow();
document.fonts.load('800 40px "Cairo"').then(req);
document.fonts.load('900 40px "Cairo Black"').then(req);
addEventListener("resize",()=>{buildTL()});
window.__S=S;/* S معرّف بـlet فمش على window تلقائيًا. موديولات كتير (st-card، studio، alley_scene) بتقراه من window.S فكانت بتاخد قيم افتراضية بدل قيم المشروع. */try{window.S=S}catch(e){}window.__seek=seek;window.__drawFrame=(ctx,t,w,h)=>draw(ctx,t,w,h,1,{});window.__sel=id=>{S.sel=id;buildTL();insp()};
{const h=new URLSearchParams(location.hash.slice(1));if(h.get("t"))seek(+h.get("t"));if(h.get("sel")){const c=S.clips.filter(x=>x.type===h.get("sel"))[0];c&&(S.sel=c.id,buildTL(),insp())}if(h.get("tab")){tab=h.get("tab");buildTabs();buildGrid()}}

// ================= CONTEXT MENU =================
let clipboard=null;const cm=document.createElement("div");cm.id="cm";document.body.appendChild(cm);
function hideCM(){cm.style.display="none"}
addEventListener("pointerdown",e=>{if(!cm.contains(e.target))hideCM()});
function showCM(x,y,c){if(!isSel(c)){S.msel=[c.id];S.sel=c.id}else if(!S.sel)S.sel=c.id;buildTL();insp();const it=[];const L=mselList(),multi=L.length>1;const vid=c.type==="media"&&c.el&&c.el.tagName==="VIDEO",aud=c.type==="audio";
 if((aud||(c.type==="media"&&(c.abuf||c._abuf0)))&&!multi)it.push(["fx","معالجات الصوت (٢٠)...",()=>{try{window.openAfx(c)}catch(e){}}]);
 it.push(["time",multi?"تحديد مدة "+L.length+" عناصر":"تحديد المدة...",()=>durMenu(x,y,L)]);
 if(multi)it.push(["tick","تطبيق مدة "+((S.defDur||5))+" ث على المحدد",()=>{snap();L.forEach(k=>k.dur=Math.max(.1,S.defDur||5));fitDur(L);buildTL();insp();req();toast("المدة اتطبقت على "+L.length+" عنصر")}]);
 it.push(["props","نسخ الخصائص (حجم + موضع + مدة)",copyProps]);
 if(S.prop){const nm=S.prop.from||"عنصر";
  it.push(["paste","لصق الخصائص كلها"+(multi?" على "+L.length+" عنصر":""),()=>pasteProps("all")]);
  it.push(["props","لصق الحجم بس",()=>pasteProps("size")]);
  it.push(["props","لصق الموضع بس",()=>pasteProps("pos")]);
  it.push(["time","لصق المدة بس",()=>pasteProps("dur")]);
  it.push(["tick","تطبيق خصائص \""+nm+"\" على كل العناصر",()=>pasteProps("all",true)])}
 it.push(["copy","نسخ",()=>{clipboard=JSON.parse(JSON.stringify({...c,el:undefined,buf:undefined}));clipboard._src=c;toast("تم النسخ")}]);
 if(clipboard)it.push(["paste","لصق عند المؤشر",pasteClip]);
 it.push(["dup","تكرار بعده مباشرة",dup]);
 it.push(["split","قص عند المؤشر",split]);
 if(vid||aud||c.type==="media")it.push(["rev",c.p.rev?"إلغاء العكس":"عكس التشغيل",()=>{snap();c.p.rev=!c.p.rev;c.rb=null;insp();req()}]);
 if(vid||aud)it.push(["fast","السرعة والتوقيت…",()=>{if(window.SPEEDP)SPEEDP.open(c);else toast("لوحة السرعة مش جاهزة")}]);
 if(vid||aud)it.push(["vol","مستوى الصوت",()=>volMenu(x,y,c)]);
 if(vid)it.push(["detach","فصل الصوت عن الفيديو",()=>detach(c)]);
 if(["text","shape","media","bg"].includes(c.type))it.push(["fx","إضافة مؤثر بصري",()=>fxMenu(x,y,c)]);
 it.push(["del","حذف",delSel]);it.push(["rip","حذف وسد الفراغ",ripple]);
 const TI=[["ظهور (تلاشي داخل)","fade","in"],["اختفاء (تلاشي خارج)","fade","out"],["تكبير","zoomIn","in"],["تصغير","zoomOut","in"],["دخول من اليمين","slideR","in"],["دخول من الشمال","slideL","in"],["دخول من تحت","slideD","in"],["دخول من فوق","slideU","in"],["النفاذ (بلور)","blur","in"]];
 TI.forEach(function(row){it.push([row[2]==="out"?"time":"fx",row[0],function(){snap();c.trD=c.trD||.6;if(row[2]==="out")c.trOut=row[1];else c.trIn=row[1];buildTL();insp();req();toast(row[0]+" اتطبّق")}])});
 it.push(["rev","استرجاع الأصل (بدون دخول/خروج)",function(){snap();c.trIn="none";c.trOut="none";buildTL();insp();req();toast("رجعت للوضع الأصلي")}]);
 cm.innerHTML="";it.forEach(([ic,l,f])=>{const b=document.createElement("button");b.innerHTML=ICON(ic,24)+"<span>"+l+"</span>";b.onclick=()=>{hideCM();f()};cm.appendChild(b)});
 var irow=document.createElement("div");irow.className="cmIcons";
 [["play","معاينة",function(){seek(c.start);play()}],["copy","نسخ",function(){clipboard=JSON.parse(JSON.stringify({...c,el:undefined,buf:undefined}));clipboard._src=c;toast("تم النسخ")}],["del","حذف",delSel]].forEach(function(a){
  var b=document.createElement("button");b.className="cmIb";b.title=a[1];b.innerHTML=ICON(a[0],18);b.onclick=function(){hideCM();a[2]()};irow.appendChild(b)});
 cm.insertBefore(irow,cm.firstChild);
 cm.style.display="flex";cm.style.left=Math.max(6,Math.min(x,innerWidth-210))+"px";cm.style.top=Math.max(8,Math.min(y,innerHeight-cm.offsetHeight-8))+"px"}
function fitDur(L){const end=Math.max(...L.map(k=>k.start+k.dur));if(isFinite(end)&&end>S.dur)S.dur=Math.ceil(end)}
function durMenu(x,y,L){const cur=(L[0]&&L[0].dur)||S.defDur||5;
 cm.innerHTML=`<div style="padding:10px;width:220px;color:#fff">مدة ${L.length>1?L.length+" عناصر":"العنصر"} (ثانية)<input type="number" id="dv" min=".1" step=".1" value="${cur.toFixed(1)}" style="width:100%;margin:6px 0"><div style="display:flex;gap:4px;flex-wrap:wrap">${[1,2,3,5,8,10].map(v=>`<button data-v="${v}" style="flex:1;padding:4px 0">${v}s</button>`).join("")}</div><button id="dok" style="width:100%;margin-top:8px;padding:6px">تطبيق</button><label style="display:block;margin-top:8px;font-size:11px;color:#bbb"><input type="checkbox" id="ddef" style="width:auto"> خليها الافتراضية للعناصر الجديدة</label></div>`;
 cm.style.display="block";cm.style.left=Math.max(6,Math.min(x,innerWidth-250))+"px";cm.style.top=Math.max(8,Math.min(y,innerHeight-cm.offsetHeight-8,innerHeight-220))+"px";
 cm.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>{$("#dv").value=b.dataset.v});
 $("#dok").onclick=()=>{const v=Math.max(.1,+$("#dv").value||cur);if($("#ddef").checked){S.defDur=v}snap();L.forEach(k=>k.dur=v);fitDur(L);buildTL();insp();req();hideCM();toast("المدة "+v+" ثانية"+(L.length>1?" لكل "+L.length+" عناصر":""))}}
function copyProps(){const c=sel();if(!c)return;const P=c.p||{};
 const cp=o=>o?JSON.parse(JSON.stringify(o)):null;
 S.prop={size:{sc:P.sc??1,size:P.size??null,w:P.w??null,h:P.h??null},pos:{x:P.x??.5,y:P.y??.5},dur:c.dur,from:label(c),
  cam:cp(c.cam),camK:cp(c.camK),cam3:cp(c.cam3),camK3:cp(c.camK3),hasCam:!!((c.camK&&c.camK.length)||(c.cam3&&c.cam3.on))};
 toast("نسخت الخصائص: الحجم والموضع والمدة"+(S.prop.hasCam?" + كاميرا الكليب":""))}
function pasteProps(what,all){const pr=S.prop;if(!pr)return toast("مفيش خصائص منسوخة");const T=all?S.clips.slice():mselList();if(!T.length)return;snap();
 T.forEach(c=>{c.p=c.p||{};
  if(what==="all"||what==="size"){if(pr.size.sc!=null)c.p.sc=pr.size.sc;if(pr.size.size!=null&&c.type==="text")c.p.size=pr.size.size;if(pr.size.w!=null&&c.type==="shape"){c.p.w=pr.size.w;c.p.h=pr.size.h}}
  if(what==="all"||what==="pos"){if(boxy(c)){c.p.x=pr.pos.x;c.p.y=pr.pos.y}}
  if(what==="all"||what==="dur")c.dur=Math.max(.1,pr.dur);
  /* الكاميرا بتتنسخ نسخة مستقلة: تعديل الكليب الأصلي بعد كده ما بيأثرش على اللي اتنقلت له */
  if(what==="all"&&pr.hasCam){c.camK=(pr.camK||[]).map(k=>Object.assign({},k));
   if(pr.cam)c.cam=Object.assign({},pr.cam);
   if(pr.cam3){c.cam3=Object.assign({},pr.cam3);c.camK3=(pr.camK3||[]).map(k=>({t:k.t,v:Object.assign({},k.v),e:k.e}))}}});
 fitDur(T);buildTL();insp();req();toast((what==="all"?"الحجم والموضع والمدة":what==="size"?"الحجم":what==="pos"?"الموضع":"المدة")+" اتطبقت على "+T.length+" عنصر")}
function spd(c,k){snap();const old=c.p.speed||1,n=clamp(old*k,.25,8);c.p.speed=n;c.dur=Math.max(.1,c.dur*old/n);buildTL();insp();req();toast("السرعة "+n+"x")}
function pasteClip(){if(!clipboard)return;const n=JSON.parse(JSON.stringify({...clipboard,_src:undefined}));const src=clipboard._src;n.el=src.el;n.buf=src.buf;n.start=S.t;n.track=S.tracks.find(t=>t.id===src.track)?src.track:n.track;
 if((n.type==="media"||n.type==="audio")&&S.clips.some(o=>o.track===n.track&&o.start<n.start+n.dur&&n.start<o.start+o.dur))n.track=n.type;addClip(n)}
function volMenu(x,y,c){cm.innerHTML=`<div style="padding:10px;width:190px;color:#fff">مستوى الصوت <b id="vv">${Math.round((c.p.vol??(c.type==="audio"?.5:1))*100)}%</b><input type="range" min="0" max="1" step=".05" value="${c.p.vol??(c.type==="audio"?.5:1)}" id="vr"></div>`;cm.style.display="block";
 $("#vr").oninput=e=>{c.p.vol=+e.target.value;$("#vv").textContent=Math.round(c.p.vol*100)+"%"};$("#vr").onchange=()=>{insp()}}
function fxMenu(x,y,c){cm.innerHTML="";cm.style.display="flex";const g=document.createElement("div");g.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:6px;max-height:300px;overflow:auto";
 for(const k in FILT){const b=document.createElement("button");b.textContent=FILT[k][0];b.onclick=()=>{snap();c.filt=k;hideCM();insp();req()};g.appendChild(b)}cm.appendChild(g)}
async function detach(c){try{toast("جاري فصل الصوت...");const ab=await (await fetch(c.el.src)).arrayBuffer();const buf=await ac().decodeAudioData(ab);snap();
 addClip({type:"audio",track:"audio",buf,name:"صوت "+(c.name||""),start:c.start,dur:c.dur,p:{in:c.p.in||0,speed:c.p.speed||1,rev:c.p.rev,vol:c.p.vol??1}},false);c.p.mute=true;buildTL();insp();req();toast("تم فصل الصوت في مسار صوت جديد")}catch(e){toast("الفيديو ده مفيهوش صوت أو مش قابل للفصل")}}
/* قائمة الكليك يمين: موديولات كتير بتزوّد بنود على نفس القائمة، فبنتأكد إن كل بند ظاهر مرة
   واحدة بس (كان فيه «اعمل مجموعة» و«حذف» متكررين). */
function dedupeCM(){
 try{
  const m=document.getElementById("cm");if(!m)return;
  const seen=new Set();
  [...m.querySelectorAll("button")].forEach(b=>{
   const t=(b.textContent||"").replace(/\s+/g," ").trim();
   if(!t)return;
   if(seen.has(t)){b.remove()}else{seen.add(t)}
  });
 }catch(e){}
}
function cmOpen(x,y,c){try{showCM(x,y,c)}catch(e){}setTimeout(dedupeCM,0)}
lanes.addEventListener("contextmenu",e=>{const el=e.target.closest(".clip");if(!el)return;e.preventDefault();cmOpen(e.clientX,e.clientY,clipById(el.dataset.id))});
{let lp;lanes.addEventListener("pointerdown",e=>{if(e.pointerType!=="touch")return;const el=e.target.closest(".clip");if(!el)return;const x=e.clientX,y=e.clientY;lp=setTimeout(()=>{lp=null;showCM(x,y,clipById(el.dataset.id))},550)});
 ["pointerup","pointercancel"].forEach(ev=>lanes.addEventListener(ev,()=>{clearTimeout(lp)}));lanes.addEventListener("pointermove",e=>{if(lp&&e.pointerType==="touch"&&(Math.abs(e.movementX)>3||Math.abs(e.movementY)>3)){clearTimeout(lp);lp=null}})}
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key==="c"){const c=sel();if(c){clipboard=JSON.parse(JSON.stringify({...c,el:undefined,buf:undefined}));clipboard._src=c;toast("تم النسخ")}}if((e.ctrlKey||e.metaKey)&&e.key==="v")pasteClip();if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="d"){e.preventDefault();dup()}if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==="c"){e.preventDefault();copyProps()}if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key.toLowerCase()==="v"){e.preventDefault();pasteProps("all")}});
// ================= 3D ICONS =================
const GL={play:"M8 5v14l11-7z",pause:"M7 5h4v14H7zM13 5h4v14h-4z",undo:"M12 5V2L6 7l6 5V9a6 6 0 1 1-6 6H4a8 8 0 1 0 8-10z",redo:"M12 5V2l6 5-6 5V9a6 6 0 1 0 6 6h2a8 8 0 1 1-8-10z",
 split:"M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8 8l12 10-1.5 1.5L8 11zM8 16l4-3.3 1.4 1.4L9.5 17.5z",
 del:"M6 7h12l-1 14H7zM9 3h6l1 2h4v2H4V5h4z",copy:"M8 3h11v14H8zM5 7h2v12h10v2H5z",dup:"M4 4h10v10H4zM10 10h10v10H10z",paste:"M9 2h6v3H9zM5 4h3v2h8V4h3v17H5z",plus:"M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z",minus:"M4 11h16v2H4z",
 fit:"M3 9V3h6L7 5l3 3-2 2-3-3zM21 9V3h-6l2 2-3 3 2 2 3-3zM3 15v6h6l-2-2 3-3-2-2-3 3zM21 15v6h-6l2-2-3-3 2-2 3 3z",keys:"M3 6h18v12H3zM5 8v2h2V8zm4 0v2h2V8zm4 0v2h2V8zm4 0v2h2V8zM5 12v2h2v-2zm4 0v2h6v-2zm8 0v2h2v-2z",
 exp:"M11 3h2v9l3-3 1.4 1.4L12 16l-5.4-5.6L8 9l3 3zM4 18h16v3H4z",bg:"M3 5h18v14H3zM5 7v10h14V7z",text:"M5 5h14v3h-5.5v11h-3V8H5z",shape:"M12 2l9 5v10l-9 5-9-5V7zM12 5L6 8.4v7.2L12 19l6-3.4V8.4z",
 trans:"M3 7l6 5-6 5zM21 7l-6 5 6 5zM11 5h2v14h-2z",filt:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3v12a6 6 0 0 1 0-12z",img:"M4 6h16v12H4zM6.5 15.5l3.2-3.6 2.3 2.2 2.6-3.1 2.9 3.4M9 10.2v.01",mot:"M3 7h6l2-2h4l2 2h4v11H3zM3 12l4-3 3 3 3-4 6 6",fx:"M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4zM19 15l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z",
 sfx:"M9 18V5l11-2v13a3 3 0 1 1-2-2.8V7L11 8.2V18a3 3 0 1 1-2-2.8z",media:"M3 6h8l2 2h8v11H3zM5 10v7h14v-7z",vid:"M3 6h12v12H3zM17 10l4-3v10l-4-3z",aud:"M9 18V5l11-2v13a3 3 0 1 1-2-2.8V7L11 8.2V18a3 3 0 1 1-2-2.8z",
 rev:"M12 5v3L7 4l5-4v3a9 9 0 1 1-9 9h2a7 7 0 1 0 7-7z",fast:"M3 6l9 6-9 6zM12 6l9 6-9 6z",slow:"M21 6l-9 6 9 6zM12 6l-9 6 9 6z",vol:"M3 9h4l5-4v14l-5-4H3zM15 8a5 5 0 0 1 0 8l-1.2-1.4a3 3 0 0 0 0-5.2zM18 5a9 9 0 0 1 0 14l-1.2-1.4a7 7 0 0 0 0-11.2z",
 detach:"M9 18V5l8-1.5v10M6 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM14 8h7v2h-7z",rip:"M4 5h6v14H4zM14 8h6v8h-6z",mag:"M10 3a7 7 0 1 0 4.2 12.6L19 20.4 20.4 19l-4.8-4.8A7 7 0 0 0 10 3z",full:"M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z",loop:"M7 7h10v3l4-4-4-4v3H5v6h2zM17 17H7v-3l-4 4 4 4v-3h12v-6h-2z",first:"M5 5h2v14H5zM9 12l10-7v14z",
 time:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 5v5l4 2-1 1.7-5-2.7V7z",q:"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm-1 13v-2h2v2zm0-4V7h2v5z",aspect:"M4 6h16v12H4zM6 8v8h12V8z",props:"M4 7h10v2H4zM16 7h4v2h-4zM4 15h4v2H4zM10 15h10v2H10zM14 5h2v6h-2zM8 13h2v6H8z",tick:"M5 12l5 5 9-10-2-2-7 8-3-3z",mushaf:"M3 4.9c3.1-.35 6.3.3 8.2 1.75v13.1c-1.9-1.45-5.1-2.1-8.2-1.75zM21 4.9c-3.1-.35-6.3.3-8.2 1.75v13.1c1.9-1.45 5.1-2.1 8.2-1.75z"};
const GC={play:["#a8c4ff","#4f8cff"],pause:["#a8c4ff","#4f8cff"],undo:["#7be0ff","#3b82f6"],redo:["#7be0ff","#3b82f6"],split:["#ff7a7a","#e11d48"],del:["#ff8a8a","#dc2626"],copy:["#a5f3fc","#0ea5e9"],dup:["#a5f3fc","#0ea5e9"],paste:["#a5f3fc","#0ea5e9"],plus:["#86efac","#16a34a"],minus:["#fca5a5","#ef4444"],fit:["#c4b5fd","#7c3aed"],keys:["#fde68a","#f59e0b"],exp:["#fcd34d","#f97316"],bg:["#93c5fd","#4f46e5"],text:["#f9a8d4","#db2777"],shape:["#6ee7b7","#059669"],trans:["#fdba74","#ea580c"],filt:["#d8b4fe","#9333ea"],fx:["#fde047","#eab308"],sfx:["#c4b5fd","#6d28d9"],media:["#fdba74","#ea580c"],vid:["#fdba74","#ea580c"],aud:["#c4b5fd","#6d28d9"],rev:["#67e8f9","#0891b2"],fast:["#fcd34d","#f97316"],slow:["#93c5fd","#2563eb"],vol:["#a78bfa","#7c3aed"],detach:["#f0abfc","#c026d3"],rip:["#fda4af","#e11d48"],mag:["#5eead4","#0d9488"],full:["#a5b4fc","#4f46e5"],loop:["#86efac","#16a34a"],first:["#ff9a5a","#ff3d81"],time:["#7dd3fc","#0284c7"],q:["#fde68a","#d97706"],aspect:["#f9a8d4","#be185d"],props:["#99f6e4","#0f766e"],tick:["#86efac","#16a34a"],img:["#fbcfe8","#db2777"],mot:["#a7f3d0","#0f766e"],mushaf:["#a7f3d0","#0b7a5b"]};
let _ic=0;function ICON(n,sz=22){const g=GL[n]||GL.plus,c=GC[n]||["#a5b4fc","#4f46e5"],id="g"+(_ic++);
 const h="h"+id,e="e"+id;
 return `<svg class="ic" width="${sz}" height="${sz}" viewBox="0 0 32 32"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".28" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient><radialGradient id="${h}" cx=".33" cy=".2" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="${e}" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient><filter id="s${id}" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx="0" dy="2.4" stdDeviation="2.6" flood-color="#000" flood-opacity=".34"/></filter></defs><g filter="url(#s${id})"><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${id})"/><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${e})"/><rect x="1.6" y="1.6" width="28.8" height="28.8" rx="10" fill="url(#${h})"/></g><g transform="translate(6.5 6.5) scale(.79)"><path d="${g}" fill="#000" opacity=".2" transform="translate(0 .7)"/><path d="${g}" fill="#fff" fill-rule="evenodd"/></g><rect x="2.2" y="2" width="27.6" height="28" rx="9.6" fill="none" stroke="#fff" stroke-opacity=".15" stroke-width=".9"/></svg>`}
const IM={bFl:"full",mvTog:"media",bFloat:"full",bPF:"media",bFonts:"text",bCred:"q",bExp2:"exp",bUndo:"undo",bRedo:"redo",bAspect:"aspect",bQ:"mushaf",bInsp:"props",bExp:"exp",bStart:"first",bBack:"slow",bFwd:"fast",bLoop:"loop",bFull:"full",bAddV:"vid",bAddA:"aud",bTL:"split",bTR:"split",bRip:"rip",bSplit:"split",bDup:"dup",bDel:"del",bSnapT:"mag",bZo:"minus",bZi:"plus",bFit:"fit",bKeys:"keys",bImgGen:"img",bImgMot:"mot"};
function decorate(){for(const id in IM){const b=document.getElementById(id);if(b&&!b.querySelector(".ic")){b.insertAdjacentHTML("afterbegin",ICON(IM[id],id==="bExp"?20:22));b.classList.add("ib")}}
 const p=$("#play");if(p&&!p.dataset.d){p.dataset.d=1;p.innerHTML=ICON("play",30);p.classList.remove("pri")}
 document.querySelectorAll("#tabs button:not(.tgrp)").forEach(b=>{if(!b.querySelector(":scope > svg.ic, :scope > svg.ig")){b.insertAdjacentHTML("afterbegin",(window.IG?IG:ICON)(({bg:"palette",text:"scroll",shape:"cube",trans:"link",filt:"snow",fx:"sparkle",sfx:"speaker",flags:"star",icons:"brush",tts:"mic",cap:"note",wb:"pen",mg:"compass",quran:"note",media:"film"})[b.dataset.t]||"plus",18));b.classList.add("ib")}});
 }
const _bt=buildTabs,_bl=buildTL;buildTabs=function(){_bt();decorate()};buildTL=function(){_bl();decorate()};
const _play=play,_pause=pause;play=function(){_play();$("#play").innerHTML=ICON("pause",30)};pause=function(){_pause();$("#play").innerHTML=ICON("play",30)};
decorate();

// ================= FONT FOLDERS (used in place, not copied) =================
const BUNDLED=["Cairo","Tajawal","Amiri","Noto Naskh Arabic","Almarai","Reem Kufi","Noto Kufi Arabic","Arial"];const FFS=[];
/* الخط الأساسي لكل حاجة بنعملها: VIP Hala Bold. لو الملف مش منزّل على الجهاز،
   المتصفح بينزل للخط اللي بعده في السلسلة (Cairo ثم Arial) فمافيش مربعات فاضية
   للحروف اللاتينية أو العربية. */
window.DEF_FONT=DEF_FONT;
function fontStack(name){const n=name||DEF_FONT;return '"'+n+'",'+LAT_FALLBACK.map(f=>f==="sans-serif"?f:'"'+f+'"').join(",")}
/* الخط اللاتيني المصاحب: VIP Hala بيرسم الأرقام هندية، فالحروف والأرقام اللاتينية بتتكتب بـCairo
   وكل سطر فيه عربي ولاتيني مع بعض بيتقسم مقاطع، كل مقطع بخطه، والترتيب البصري من اليمين للشمال. */
const LAT_STACK='"Cairo Black","Cairo","Arial",sans-serif';
const AR_RE=/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARL_RE=/[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LT_RE=/[A-Za-z0-9\u00C0-\u024F]/;
function txtFont(P,size,lat){const w=P.bold===false?500:(P.weight||900);return (P.it?"italic ":"")+w+" "+size+"px "+(lat?LAT_STACK:fontStack(P.font))}
function scriptRuns(s){const out=[];let cur="",cl=null;const str=String(s==null?"":s);
 for(const ch of str){let lat=null;if(LT_RE.test(ch))lat=true;else if(AR_RE.test(ch))lat=false;
  if(lat===null){cur+=ch;continue}
  if(cl===null){cl=lat;cur+=ch;continue}
  if(lat!==cl){out.push({s:cur,lat:cl});cur=ch;cl=lat}else cur+=ch}
 if(cur)out.push({s:cur,lat:!!cl});return out}
function mWide(ctx,l,size,P){const L=atomsLayout(l);if(L.a.length<2){ctx.font=txtFont(P,size,L.a[0]?L.a[0].lat:false);return ctx.measureText(l).width}return atomsTotal(ctx,L,size,P)}
/* تقسيم السطر كلمات: كل كلمة بخطها (عربي Hala / لاتيني Cairo)، والمسافات بتتوزّع بين
   الكلمات المتجاورة بصريًا بعد عكس ترتيب المقاطع للاتجاه العربي. */
function lineAtoms(l){const out=[];const toks=String(l==null?"":l).split(/(\s+)/);let gap=false;
 for(const t of toks){if(!t)continue;if(/^\s+$/.test(t)){gap=true;continue}
  out.push({s:t,lat:!ARL_RE.test(t)&&LT_RE.test(t),gap:gap&&out.length>0,idx:out.length});gap=false}
 return out}
function atomsVisual(a){const blocks=[];
 for(let i=0;i<a.length;i++){const x=a[i];
  if(x.lat&&i>0&&a[i-1].lat&&blocks.length&&blocks[blocks.length-1].lat)blocks[blocks.length-1].items.push(x);
  else blocks.push({lat:!!x.lat,items:[x]})}
 const v=[];for(let i=blocks.length-1;i>=0;i--)for(const it of blocks[i].items)v.push(it);return v}
function atomsLayout(l){const a=lineAtoms(l),v=atomsVisual(a),gaps=[];
 for(let i=0;i+1<v.length;i++){const p=v[i],q=v[i+1];
  gaps.push(!(Math.abs(p.idx-q.idx)===1&&!a[Math.max(p.idx,q.idx)].gap))}
 gaps.push(false);
 return {a,v,gaps}}
function atomsTotal(ctx,L,size,P){let t=0;
 for(const x of L.a){ctx.font=txtFont(P,size,x.lat);t+=ctx.measureText(x.s).width}
 ctx.font=txtFont(P,size,false);const spW=ctx.measureText(" ").width;let g=0;
 for(const b of L.gaps)if(b)g++;return t+g*spW}
function paintLine(ctx,l,ax,y,size,P,mode,dx,dy){
 const L=atomsLayout(l),a=L.a,v=L.v,base=txtFont(P,size,false);
 if(a.length<2){ctx.font=txtFont(P,size,a[0]?a[0].lat:false);(mode==="stroke"?ctx.strokeText:ctx.fillText).call(ctx,l,ax+(dx||0),y+(dy||0));ctx.font=base;return}
 const w={};for(const x of a){ctx.font=txtFont(P,size,x.lat);w[x.idx]=ctx.measureText(x.s).width}
 ctx.font=base;const spW=ctx.measureText(" ").width;
 const total=atomsTotal(ctx,L,size,P);
 let x=P.al==="l"?ax:P.al==="r"?ax-total:ax-total/2;
 for(let i=0;i<v.length;i++){const p=v[i];ctx.font=txtFont(P,size,p.lat);ctx.textAlign="center";ctx.direction=p.lat?"ltr":"rtl";
  (mode==="stroke"?ctx.strokeText:ctx.fillText).call(ctx,p.s,x+w[p.idx]/2+(dx||0),y+(dy||0));x+=w[p.idx];
  if(L.gaps[i])x+=spW}
 ctx.textAlign=P.al==="l"?"left":P.al==="r"?"right":"center";ctx.direction="rtl";ctx.font=base}
/* لو ملف الخط اتحط في assets/fonts بالاسم ده بيتحمّل تلقائيًا من غير أي إعداد. */
try{const _st=document.createElement("style");_st.id="defFontFace";_st.textContent='@font-face{font-family:"Cairo Black";src:url("assets/fonts/Cairo-Variable.ttf") format("truetype");font-weight:200 900;font-display:swap}'
 +'@font-face{font-family:"Cairo";src:url("assets/fonts/Cairo-Variable.ttf") format("truetype");font-weight:200 900;font-display:swap}'
 +'@font-face{font-family:"VIP Hala Bold";src:url("assets/fonts/VIPHala-Bold.otf") format("opentype");font-weight:400 900;font-display:swap}';document.head.appendChild(_st)}catch(e){}
/* أي خط مستورد اسمه فيه hala بيتسجّل كمان باسم VIP Hala Bold عشان الافتراضي يشتغل */
function halaAlias(buf,fam){try{if(/hala/i.test(fam)&&fam!=="VIP Hala Bold"){document.fonts.add(new FontFace("VIP Hala Bold",buf));if(window.S&&S.fonts&&!S.fonts.includes("VIP Hala Bold"))S.fonts.push("VIP Hala Bold")}}catch(e){}}
const FDB=()=>new Promise((res,rej)=>{const r=indexedDB.open("montage",1);r.onupgradeneeded=()=>r.result.createObjectStore("fd");r.onsuccess=()=>res(r.result);r.onerror=rej});
async function fdPut(k,v){const d=await FDB();return new Promise(r=>{const t=d.transaction("fd","readwrite");t.objectStore("fd").put(v,k);t.oncomplete=r})}
async function fdAll(){const d=await FDB();return new Promise(r=>{const t=d.transaction("fd"),o=t.objectStore("fd"),q=o.getAll(),k=o.getAllKeys();t.oncomplete=()=>r(k.result.map((x,i)=>[x,q.result[i]]))})}
async function loadFontsFromHandle(h){let n=0;for await(const [name,e] of h.entries()){if(e.kind==="file"&&/\.(ttf|otf|woff2?)$/i.test(name)){try{const f=await e.getFile(),fam=name.replace(/\.\w+$/,"");const _buf=await f.arrayBuffer();const ff=new FontFace(fam,_buf);await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);halaAlias(_buf,fam);n++}catch(e){}}
  else if(e.kind==="directory")n+=await loadFontsFromHandle(e)}return n}
window.__fontFromAndroid=async(name,b64)=>{try{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const fam=name.replace(/\.\w+$/,"");const ff=new FontFace(fam,u.buffer);await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);halaAlias(u.buffer,fam)}catch(e){}};
window.__fontsDone=n=>{toast("اتحمل "+n+" خط من الفولدر");insp()};
if(window.AndroidApp)setTimeout(()=>AndroidApp.loadSavedFonts(),1500);
async function pickFontFolder(){
 if(window.AndroidApp){AndroidApp.pickFontFolder();return}
 if(window.montageNative?.pickFontFolder){const r=await window.montageNative.pickFontFolder();for(const f of r.fonts){try{const ff=new FontFace(f.name,f.data);await ff.load();document.fonts.add(ff);S.fonts.push(f.name)}catch(e){}}toast("خطوط من الفولدر: "+r.fonts.length+" (من مكانها)");insp();return}
 if(window.showDirectoryPicker){try{const h=await showDirectoryPicker({mode:"read"});await ffAdd(h)}catch(e){}return}
 $("#fontdir").click()}
$("#fontdir").onchange=async e=>{let n=0;for(const f of e.target.files){if(/\.(ttf|otf|woff2?)$/i.test(f.name)){try{const fam=f.name.replace(/\.\w+$/,"");const ff=new FontFace(fam,await f.arrayBuffer());await ff.load();document.fonts.add(ff);if(!S.fonts.includes(fam))S.fonts.push(fam);n++}catch(e){}}}toast("خطوط للجلسة دي: "+n+" (المتصفح ده مش بيحفظ الفولدر)");insp()};
ffRestore();

// ================= AUTOSAVE (every 30 s) =================
const AK="montage-autosave";
const ser=()=>JSON.stringify({v:1,ts:Date.now(),pid:S.pid||null,demo:!!S.__demo,w:S.w,h:S.h,dur:S.dur,tid:S.tid,uid:S.uid,cam:S.cam,camK:S.camK,cam3:S.cam3,camK3:S.camK3,camMode:S.camMode,tracks:S.tracks,marks:(S.marks||[]).map(m=>({id:m.id,t:m.t,name:m.name,c:m.c})),seqs:S.seqs||[],seqCur:S.seqCur||null,clips:S.clips.map(c=>({...c,el:undefined,buf:undefined,rb:undefined,abuf:undefined,srcFile:undefined,_nrDone:undefined,_bgc:undefined,_bgc2:undefined,_bgk:undefined,_abuf:undefined,mediaName:c.name})),cardTray:S.cardTray||[],cap:S.capStyle||null});
function autoMaskJSON(){try{if(!window.VMASK||!VMASK.dumpAll)return null;const m=VMASK.dumpAll();if(!m)return null;const t=JSON.stringify(m);return t.length>2600000?null:m}catch(e){return null}}
function forceAutosave(){try{if(S.__demo)return false;if(!S.clips.length)return false;const j=ser();const mk=autoMaskJSON();localStorage.setItem(AK,mk?j.slice(0,-1)+',"masks":'+JSON.stringify(mk)+'}':j);S.dirty=false;S.lastSave=Date.now();return true}catch(e){return false}}
function autosave(){if(!S.dirty||!S.clips.length)return;if(!forceAutosave())return;const a=$("#fps");if(a&&!S.playing)a.textContent="حُفظ تلقائيا "+new Date().toLocaleTimeString("ar-EG")}
/* الحفظ التلقائي كان كل ٣٠ ثانية + قبل الإغلاق، والـbeforeunload مش مضمون
   (خصوصًا مع reload أو إغلاق التاب). النتيجة إن آخر نص دقيقة من الشغل بيضيع.
   بقى فيه فحص كل ثانيتين: أي تعديل (S.dirty) بيتحفظ خلال ثانيتين، والـ٣٠ ثانية
   فضلت كشبكة أمان. */
setInterval(autosave,30000);
setInterval(function(){try{if(S.dirty&&S.clips.length)autosave()}catch(e){}},2000);addEventListener("beforeunload",autosave);document.addEventListener("visibilitychange",()=>{if(document.hidden)autosave()});
function askBanner(msg,yes,no){return new Promise(res=>{const d=document.createElement("div");d.style.cssText="position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:9500;background:#1b1d23;color:#eee;border:1px solid #444;border-radius:10px;padding:10px 14px;display:flex;gap:10px;align-items:center;max-width:92vw;direction:rtl;font-size:13px";
 const t=document.createElement("span");t.textContent=msg;const a=document.createElement("button"),b=document.createElement("button");a.textContent=yes||"استرجاع";b.textContent=no||"تجاهل";a.className=b.className="ds-btn";a.style.cssText=b.style.cssText="white-space:nowrap;flex:0 0 auto;min-width:auto";
 const fin=v=>{clearTimeout(tm);d.remove();res(v)};a.onclick=()=>fin(true);b.onclick=()=>fin(false);const tm=setTimeout(()=>fin(false),30000);d.append(t,a,b);document.body.appendChild(d)})}
window.askBanner=askBanner;
function restoreAuto(){try{const j=JSON.parse(localStorage.getItem(AK)||"null");if(!j||!(j.clips&&j.clips.length))return;
 if((+j.ts||0)>=(window.__gobySessionStart||0))return;
 /* استرجاع تلقائي: قبل كده كان بيسأل في شريط تحت، ولو المستخدم ما خدش باله بيفضل
    على مشروع الديمو ومشروعه القديم يبان كإنه ضاع. دلوقتي بيرجّعه لوحده، ومعاه
    نسخة احتياطية من الحالة اللي كانت مفتوحة قبل الاسترجاع. */
 try{localStorage.setItem("montage-autosave-bak",localStorage.getItem(AK)||"")}catch(e){}
 (function(){
 S.__demo=false;S.pid=j.pid||("p"+Date.now());S.w=j.w;S.h=j.h;S.dur=j.dur;S.tid=j.tid;S.uid=j.uid;S.cam=j.cam;S.camK=j.camK;S.cam3=j.cam3;S.camK3=j.camK3;S.camMode=j.camMode||(((j.camK&&j.camK.length)||(j.camK3&&j.camK3.length))?"project":"clip");S.tracks=j.tracks;S.clips=j.clips;S.clips.forEach(c=>{delete c._bgc;delete c._bgc2;delete c._bgk});S.seqs=j.seqs||[];S.seqCur=j.seqCur||null;try{NEST&&NEST.fix()}catch(e){}try{if(j.masks&&window.VMASK&&VMASK.loadAll)VMASK.loadAll(j.masks).then(()=>{buildTL();req()})}catch(e){}sizeCanvas();try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){}S.sel=null;hist=[];buildTL();insp();req();try{if(window.NR&&NR.reapplyAll)NR.reapplyAll().then(()=>{buildTL();req()})}catch(e){}
  /* الملفات نفسها: بنجيبها بالاسم من مخزن المشاريع بدل ما نسيب المشهد من غير صور */
  try{const need=[...new Set([].concat((S.clips||[]).filter(c=>c.type==="media"&&!c.el&&c.mediaName).map(c=>c.mediaName),(S.clips||[]).filter(c=>c.type==="studio"&&c.st&&c.st.params&&c.st.params.img).map(c=>c.st.params.img)).filter(Boolean))];
   if(need.length&&window.PS&&PS.mediaByName)PS.mediaByName(need).then(n=>{if(n){toast("اتربطت "+n+" ملفات من مخزن المشاريع");buildTL();req()}else toast("فيه "+need.length+" ملف لازم تستوردهم تاني بنفس الاسم")})}catch(e){}
  try{forcePaint()}catch(e){}setTimeout(function(){try{forcePaint()}catch(e){}},150);toast("اترجّع آخر مشروع محفوظ (آخر تعديل "+new Date(j.ts).toLocaleTimeString("ar-EG")+")")})()}catch(e){}}
function relink(){S.clips.forEach(c=>{if(c.type==="media"&&!c.el&&c.mediaName){const m=S.media.find(x=>x.name===c.mediaName&&x.kind!=="audio");if(m)c.el=m.el}if(c.type==="audio"&&!c.buf&&!c.synth&&c.mediaName){const m=S.media.find(x=>x.name===c.mediaName);if(m)c.buf=m.buf}});stAudioPrep();req()}
/* أصوات أدوات الاستوديو في المعاينة: بنجيبها مرة واحدة وبنحطها على الكليب
   عشان التشغيل يجدها جاهزة (التصدير بيعمل نفس الحاجة لوحده) */
function stAudioPrep(){for(const c of (S.clips||[])){
 if(c.type!=="studio"||!c.st||!c.st.tool)continue;
 if(c._abuf!==undefined)continue;
 let tl2=null;try{tl2=(window.STC&&STC.get)?STC.get(c.st.tool):null}catch(e){}
 if(!tl2||typeof tl2.audioTrack!=="function"){c._abuf=null;continue}
 c._abuf=null;
 try{Promise.resolve(tl2.audioTrack(c.st.params||{})).then(b=>{c._abuf=b||null}).catch(()=>{})}catch(e){}
}}
const _imp=importFiles;importFiles=async function(f){await _imp(f);relink()};
/* كان بيسترجع حفظ IndexedDB على طول ويسيب حفظ localStorage، فلو التعديل الأخير
   اتحفظ في localStorage بس (أسرع)، الاسترجاع كان بيرجّع نسخة أقدم ويضيّع الشغل.
   بقى بنقارن وقت الاتنين ونسترجع الأحدث. */
/* فتح مشروع من المخزن كمان لازم يرسم فريم فورًا بدل ما المعاينة تفضل سودا */
try{if(window.PS&&PS.openRec){const _or=PS.openRec;PS.openRec=async function(){const r=await _or.apply(this,arguments);try{forcePaint()}catch(e){}setTimeout(function(){try{forcePaint()}catch(e){}},150);return r}}}catch(e){}
setTimeout(async()=>{
 let idbTs=0;try{if(window.PS&&PS.autoTs)idbTs=await PS.autoTs()}catch(e){}
 let lsTs=0;try{const j=JSON.parse(localStorage.getItem(AK)||"null");lsTs=(j&&+j.ts)||0}catch(e){}
 if(idbTs&&idbTs>=lsTs){try{if(await PS.restoreAutoIDB())return}catch(e){}}
 restoreAuto();
},600);
/* تحميل مسبق لمحرك ffmpeg (32 م.ب) في وقت الفراغ: لو المستخدم صدّر قبل كده،
   أو لو الشبكة مش مقنّنة. لو أول مرة وعلى شبكة موبايل، بنستنى لما يفتح التصدير. */
try{setTimeout(function(){try{
 const warm=localStorage.getItem("montage_ffmpeg_warm")==="1";
 const cn=navigator.connection||{};
 const metered=!!cn.saveData||/(^|-)2g|(^|-)3g/.test(String(cn.effectiveType||""));
 if(!warm&&metered)return;
 const go=function(){try{if(window.FFIMP&&FFIMP.load)FFIMP.load().catch(function(){})}catch(e){}};
 if(window.requestIdleCallback)requestIdleCallback(go,{timeout:8000});else setTimeout(go,4000);
}catch(e){}},2500)}catch(e){}

// ===== keyframes =====
const KFP={x:["أفقي",0,1,.01,.5],y:["رأسي",0,1,.01,.5],sc:["الحجم",.05,4,.01,1],rot:["دوران Z °",-720,720,1,0],op:["الشفافية",0,1,.01,1],rx:["دوران X °",-180,180,1,0],ry:["دوران Y °",-180,180,1,0],z3:["عمق Z (3D)",-2000,2000,1,0],
 cl:["قص يسار",0,1,.01,0],cr:["قص يمين",0,1,.01,0],ct:["قص أعلى",0,1,.01,0],cb:["قص أسفل",0,1,.01,0],
 kx0:["قص داخلي x0",0,1,.01,0],ky0:["قص داخلي y0",0,1,.01,0],kx1:["قص داخلي x1",0,1,.01,1],ky1:["قص داخلي y1",0,1,.01,1],
 bl:["بلور",0,40,.5,0],sh:["ظل",0,80,1,0],kb:["كين برنز",0,1,.01,0],vol:["مستوى الصوت",0,2,.01,1]};
const EASE={lin:["خطي",t=>t],ease:["ناعم",t=>t*t*(3-2*t)],in:["بطيء ثم سريع",t=>t*t*t],out:["سريع ثم بطيء",t=>1-Math.pow(1-t,3)],back:["ارتداد",t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}],spring:["سبرينج",t=>{const z=.35,w=9,wd=w*Math.sqrt(1-z*z);return t<=0?0:t>=1?1:1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}],overshoot:["ارتداد مطاطي",t=>{const z=.18,w=13,wd=w*Math.sqrt(1-z*z);return t<=0?0:t>=1?1:1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}]};
/* سبرينج مخمّد: ζ نسبة التخميد و ω التردد — حل مغلق، فالقيمة دالة في الزمن. */
function springEase(t,z,w){if(!(t>0))return 0;if(t>1)t=1;z=+z>0?+z:.35;w=+w>0?+w:9;
 if(z<1){const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t))}
 return 1-Math.exp(-w*t)*(1+w*t)}
function kfBase(c,k){const P=c.p||{};if(k.indexOf("st.")===0){const sp=(c.st&&c.st.params)||{};const v=+sp[k.slice(3)];return isFinite(v)?v:0}if(k.indexOf("fx.")===0){const i=+k.slice(3);return (c.fx&&c.fx[i]&&+c.fx[i].amt)||0}if(k.indexOf("g.")===0){const gk=k.slice(2);return (c.g&&+c.g[gk])||0}if(k==="kx1")return P.kx1??1;if(k==="ky1")return P.ky1??1;if(k==="vol")return P.vol??1;return k==="x"?(P.x??.5):k==="y"?(P.y??.5):k==="sc"?(P.sc??1):k==="op"?(P.op??1):(P[k]||0)}
/* تماس المنحنى عند المفتاح: مشتق مركزي من المفتاحين الحواليه، بصفر عند الطرفين
   وبحد 3× ميل الجزء (Fritsch-Carlson) عشان القيمة ما تتجاوزش المفاتيح.
   النتيجة: الحركة بتعدّي على المفتاح الأوسط بسرعة متصلة بدل ما تقف عنده،
   ومفتاحين بس بيفضلوا زي ما هما (تخفيف ناعم عند الطرفين). */
function kfSlope(a,i){const n=a.length;if(n<3||i<=0||i>=n-1)return 0;
 const dt=a[i+1][0]-a[i-1][0];if(!(dt>1e-6))return 0;
 const d0=(a[i][1]-a[i-1][1])/Math.max(1e-6,a[i][0]-a[i-1][0]);
 const d1=(a[i+1][1]-a[i][1])/Math.max(1e-6,a[i+1][0]-a[i][0]);
 if(d0*d1<=0)return 0;
 let m=(a[i+1][1]-a[i-1][1])/dt;
 const lim=3*Math.min(Math.abs(d0),Math.abs(d1));
 if(Math.abs(m)>lim)m=(m<0?-lim:lim);
 return m}
function kfHermite(a,i,lt){const p=a[i],q=a[i+1],dt=Math.max(1e-6,q[0]-p[0]);
 const u=Math.max(0,Math.min(1,(lt-p[0])/dt)),u2=u*u,u3=u2*u;
 const m0=(i===0)?0:kfSlope(a,i),m1=(i===a.length-2)?0:kfSlope(a,i+1);
 return (2*u3-3*u2+1)*p[1]+(u3-2*u2+u)*dt*m0+(-2*u3+3*u2)*q[1]+(u3-u2)*dt*m1}
function kfVal(c,k,lt){const a=c.kf&&c.kf[k];if(!a||!a.length)return kfBase(c,k);if(lt<=a[0][0])return a[0][1];const L=a[a.length-1];if(lt>=L[0])return L[1];
 for(let i=0;i<a.length-1;i++){const p=a[i],q=a[i+1];if(lt>=p[0]&&lt<=q[0]){const e=p[2]||"ease";if(e==="ease"||e==="smooth")return kfHermite(a,i,lt);
  const u=(lt-p[0])/Math.max(1e-6,q[0]-p[0]);
  /* سبرينج لكل كي فريم: ζ و ω في الخانة الرابعة [t,v,'spring',[z,w]] */
  if(e==="spring"){const pr=(p[3]&&p[3].length===2)?p[3]:[.35,9];return p[1]+(q[1]-p[1])*springEase(u,pr[0],pr[1])}
  const f=(EASE[e]||EASE.ease)[1](u);return p[1]+(q[1]-p[1])*f}}return L[1]}
function kfP(c,lt){const o={};for(const k in c.kf)if(c.kf[k]&&c.kf[k].length)o[k]=kfVal(c,k,lt);return o}
function kfMarks(c){if(!c.kf)return"";const ts=new Set();for(const k in c.kf)(Array.isArray(c.kf[k])?c.kf[k]:[]).forEach(a=>{if(Array.isArray(a)&&a.length>1&&isFinite(+a[0]))ts.add(+a[0].toFixed(2))});return[...ts].map(t=>`<b class="kd" style="left:${t*S.zoom}px"></b>`).join("")}
let kfEase="ease",kfClip=null;
function kfToggle(c,k){const lt=S.t-c.start;if(lt<0||lt>c.dur)return toast("حط المؤشر داخل العنصر");snap();c.kf??={};const a=c.kf[k]??=[];const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0){a.splice(i,1);if(!a.length)delete c.kf[k]}else{a.push([lt,kfVal(c,k,lt),kfEase]);a.sort((p,q)=>p[0]-q[0])}if(c.kf&&!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req()}
function kfSet(c,k,v){const lt=S.t-c.start;if(k.indexOf("st.")===0&&!(c.kf&&c.kf[k]&&c.kf[k].length)){c.st&&c.st.params&&(c.st.params[k.slice(3)]=v);return}if(c.kf&&c.kf[k]&&c.kf[k].length){snap();const a=c.kf[k];const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0)a[i][1]=v;else{a.push([Math.max(0,Math.min(c.dur,lt)),v,kfEase]);a.sort((p,q)=>p[0]-q[0])}buildTL()}else{if(k==="rot")c.p.rot=v;else c.p[k]=v}req()}
function kfStartEnd(c){snap();c.kf??={};for(const k of ["sc","op","x","y","rot"]){c.kf[k]=[[0,kfVal(c,k,0),kfEase],[c.dur,kfVal(c,k,c.dur),kfEase]]}buildTL();insp();req();toast("ضفت كي فريم بداية ونهاية، روح للنهاية وعدّل القيم")}
function kfCopy(c){if(!c.kf)return toast("مفيش حركة للنسخ");window.__kfClip=JSON.parse(JSON.stringify(c.kf));toast("اتنسخت الحركة")}
function kfPaste(c,all){if(!window.__kfClip)return toast("انسخ حركة الأول");snap();const tg=all?S.clips.filter(x=>x.type!=="audio"&&x.type!=="fx"):[c];tg.forEach(x=>{const kf=JSON.parse(JSON.stringify(window.__kfClip)),sc=x.dur/(kfPaste.src||x.dur);for(const k in kf)kf[k].forEach(a=>a[0]=Math.min(x.dur,a[0]));x.kf=kf});buildTL();insp();req();toast("اتطبقت على "+tg.length+" عنصر")}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx")return;const el=$("#insp");const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
 let h=`<h3 style="margin-top:14px">◆ كي فريم وأتمتة</h3><div class="row"><button id="kse">بداية/نهاية</button><select id="kez">${Object.entries(EASE).map(([k,v])=>`<option value="${k}" ${k===kfEase?"selected":""}>${v[0]}</option>`).join("")}</select></div>`;
 for(const k in KFP){const f=KFP[k],v=kfVal(c,k,lt),on=c.kf&&c.kf[k]&&c.kf[k].some(a=>Math.abs(a[0]-lt)<.04);h+=`<label>${f[0]}${c.kf&&c.kf[k]?" ("+c.kf[k].length+" كي)":""}</label><div class="row" style="align-items:center"><input type="range" min="${f[1]}" max="${f[2]}" step="${f[3]}" data-kv="${k}" value="${v}" style="flex:4"><button data-kk="${k}" style="flex:1;${on?"background:#ff5d8f":""}">◆</button></div>`}
 const _spr=[];for(const kk in (c.kf||{})){const aa=c.kf[kk];if(!aa)continue;const ii=aa.findIndex(x=>Math.abs(x[0]-lt)<.04);if(ii>=0)_spr.push([kk,ii])}
 if(_spr.length){h+=`<label>سبرينج ζ / ω لكل كي فريم</label>`;_spr.forEach(([kk,ii])=>{const pr=(c.kf[kk][ii][3]&&c.kf[kk][ii][3].length===2)?c.kf[kk][ii][3]:[.35,9];
  h+=`<div class="row" style="align-items:center;gap:6px;margin-bottom:4px"><span style="flex:2;font-size:11px;opacity:.8">${kk}</span><input type="number" step="0.05" min="0.05" max="2" data-sz="${kk}:${ii}" value="${pr[0]}" style="flex:1"><input type="number" step="0.5" min="1" max="60" data-sw="${kk}:${ii}" value="${pr[1]}" style="flex:1"></div>`})}
 h+=`<div id="kfxBox"></div>`;
 h+=`<div class="row" style="margin-top:6px"><button id="kcp">نسخ الحركة</button><button id="kps">لصق</button><button id="kpa">لصق للكل</button></div>`;
 el.insertAdjacentHTML("beforeend",h);$("#kse").onclick=()=>kfStartEnd(c);$("#kez").onchange=e=>kfEase=e.target.value;$("#kcp").onclick=()=>kfCopy(c);$("#kps").onclick=()=>kfPaste(c,false);$("#kpa").onclick=()=>kfPaste(c,true);
 el.querySelectorAll("[data-kk]").forEach(b=>b.onclick=()=>kfToggle(c,b.dataset.kk));el.querySelectorAll("[data-kv]").forEach(i=>i.oninput=()=>kfSet(c,i.dataset.kv,+i.value));
 el.querySelectorAll("[data-sz],[data-sw]").forEach(inp=>inp.oninput=()=>{
  const parts=inp.dataset.sz?inp.dataset.sz.split(":"):inp.dataset.sw.split(":");
  const key=parts[0], idx=+parts[1], a2=c.kf[key];if(!a2||!a2[idx])return;
  const cur=(a2[idx][3]&&a2[idx][3].length===2)?a2[idx][3].slice():[.35,9];
  if(inp.dataset.sz)cur[0]=Math.max(.05,Math.min(2,+inp.value));else cur[1]=Math.max(1,Math.min(60,+inp.value));
  a2[idx][3]=cur;a2[idx][2]="spring";try{req()}catch(e){}try{forcePaint&&forcePaint()}catch(e){}
 })});

function an2s(c,lt,h,w){const P=c.p;if(P.animOut&&P.animOut!=="none"){const rem=c.dur-lt,dd=P.animD||.6;if(rem<dd){const r=TANIM[P.animOut][1](clamp(rem/dd),h,w);return r.s||1}}return 1}
const TMOVE={none:()=>({}),float:t=>({ty:Math.sin(t*2)*12}),shake:t=>({tx:Math.sin(t*60)*5,ty:Math.cos(t*47)*4}),pulse:t=>({s:1+Math.sin(t*4)*.05}),swing:t=>({rot:Math.sin(t*3)*.06}),bob:t=>({ty:Math.abs(Math.sin(t*4))*-16}),wave:t=>({tx:Math.sin(t*2.5)*16,ty:Math.sin(t*5)*6}),drift:t=>({tx:t*10,s:1+t*.01}),heart:t=>({s:1+Math.max(0,Math.sin(t*6))*.08}),jelly:t=>({s:1+Math.sin(t*8)*.04,rot:Math.sin(t*5)*.03})};
const TMOVEN={none:"ثابتة",float:"طفو",shake:"اهتزاز",pulse:"نبض",swing:"أرجحة",bob:"نط",wave:"موجة",drift:"انجراف",heart:"دقّة قلب",jelly:"جيلي"};

// ===== generated text styles (parametric families x palettes x animations) =====
{const PC=[["#ffffff","#6c8cff","#1b1f4a","أبيض"],["#ffd166","#ff7a59","#5a2a00","أصفر"],["#ff6fa5","#ffd1e6","#6b0f3a","وردي"],["#4ade80","#e8ffe9","#064e2b","أخضر"],["#38bdf8","#e0f7ff","#05304d","سماوي"],["#c084fc","#f3e8ff","#3b1067","بنفسجي"],["#fb7185","#fff1f2","#6b0f1a","أحمر"],["#fb923c","#fff7ed","#5a2300","برتقالي"],["#facc15","#111111","#3a3000","كوميك"],["#0f172a","#ffffff","#94a3b8","كحلي"]];
const FAM=[["ظل ناعم",(c)=>({col:c[0]})],["إطار خارجي",(c)=>({col:c[0],stroke:c[2],sw:.14})],["إطار ملون",(c)=>({col:"#fff",stroke:c[0],sw:.16})],["نيون",(c)=>({col:"#fff",glow:c[0]})],["كبسولة",(c)=>({col:c[3]==="كحلي"?"#fff":"#111",pill:c[0]+"ee"})],["تدرج",(c)=>({grad:[c[0],c[1]],stroke:c[2],sw:.08})],["ثلاثي الأبعاد",(c)=>({col:c[0],ext:c[2]})],["إطار مزدوج",(c)=>({col:c[0],stroke:"#fff",stroke2:c[2],sw:.07})],["مفرّغ",(c)=>({hollow:true,stroke:c[0],sw:.06})],["ستيكر",(c)=>({col:c[0],stroke:"#fff",stroke2:"#0008",sw:.1})],["شريط",(c)=>({col:"#fff",pill:c[2]+"dd",y:.85,size:60})],["توهج وإطار",(c)=>({col:"#fff",glow:c[0],stroke:c[2],sw:.07})],["ريترو",(c)=>({col:c[1],ext:c[0],stroke:c[2],sw:.05})],["كوميك",(c)=>({col:c[0],stroke:"#000",sw:.14,hsh:"#000"})],["مظلل حاد",(c)=>({col:c[0],hsh:c[2]})],["زجاج",(c)=>({col:"#fff",pill:"#ffffff30",stroke:"#fff",sw:.03})]];
const AIN=["fadeUp","pop","slideR","blurIn","drop","zoom","spin","rubber","bounceIn","glitch","type","flipX"],AOUT=["none","fadeUp","zoomOut","blurIn","slideL","none"];
const MV=["none","float","pulse","swing","bob","wave","heart","jelly","shake","drift"];let n=0;
for(const lang of ["ar","en"])FAM.forEach((f,fi)=>PC.forEach((c,ci)=>{for(let v=0;v<(lang==="ar"?2:2);v++){const k=n++;const p={size:100,...f[1](c),anim:AIN[(k*7+fi+v)%AIN.length],animOut:AOUT[(k+ci)%AOUT.length],mv:v?MV[(k+fi)%MV.length]:"none"};if(lang==="en"){p.en=1;p.font="Impact"}
 if(lang==="ar"&&v===0&&fi<6&&ci<2)continue;TXT.push([(lang==="en"?"EN ":"")+f[0]+" "+c[3]+(v?" +":""),p])}}));}
const TICOL={bold:["#c4b5fd","#7c3aed"],italic:["#a5f3fc","#0e7490"],up:["#86efac","#15803d"],down:["#fdba74","#c2410c"],l:["#93c5fd","#1d4ed8"],c:["#f9a8d4","#be185d"],r:["#fcd34d","#b45309"]};
function TICON(k,on){const col=TICOL[k]||["#a5b4fc","#4f46e5"],id="ti"+(_ic++);let g="";
 if(k==="l")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="4" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="4" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else if(k==="c")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="7" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="5" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else if(k==="r")g=`<rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#fff"/><rect x="10" y="10.7" width="10" height="2.6" rx="1.3" fill="#fff"/><rect x="6" y="16.4" width="14" height="2.6" rx="1.3" fill="#fff"/>`;
 else{const tx=k==="bold"?"B":k==="italic"?"I":k==="up"?"A+":"A−";g=`<text x="12" y="17" text-anchor="middle" font-size="${k==="up"||k==="down"?12:14}" font-weight="900" font-style="${k==="italic"?"italic":"normal"}" font-family="system-ui,sans-serif" fill="#fff">${tx}</text>`}
 return `<svg class="ti" width="30" height="30" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${col[0]}"/><stop offset="1" stop-color="${col[1]}"/></linearGradient></defs><rect x=".6" y=".6" width="22.8" height="22.8" rx="7.6" fill="url(#${id})"/><rect x="1.2" y="1" width="21.6" height="9.5" rx="6" fill="#fff" fill-opacity=".18"/><rect x=".6" y=".6" width="22.8" height="22.8" rx="7.6" fill="none" stroke="#fff" stroke-opacity="${on?".6":".2"}"/><g opacity="${on?"1":".82"}">${g}</g></svg>`}
function slRow(label,attrs,val,fmt){const mn=+attrs.min,mx=+attrs.max,pct=Math.max(0,Math.min(100,Math.round((val-mn)/(mx-mn||1)*100)));
 return `<div class="slrow"><div class="slh"><span>${label}</span><b class="slv">${fmt(val)}</b></div><input type="range" ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(" ")} value="${val}" style="--fill:${pct}%"></div>`}
document.addEventListener("input",e=>{const i=e.target;if(i&&i.type==="range"){const mn=+i.min||0,mx=+i.max||100;i.style.setProperty("--fill",Math.max(0,Math.min(100,(i.value-mn)/(mx-mn||1)*100))+"%")}},true);

// ================= FONT PICKER (all fonts, live preview of the real text) =================
const ARF=["Cairo","Tajawal","Amiri","Noto Kufi Arabic","Almarai","Changa","Lateef","Scheherazade New","Aref Ruqaa","Reem Kufi","El Messiri","Harmattan","Mada","Rakkas","Lemonada","Baloo Bhaijaan 2","Noto Naskh Arabic","Noto Sans Arabic","IBM Plex Sans Arabic","Alexandria"];
let SYSF=null,SYSErr=null;
async function readSysFonts(){
 if(!window.queryLocalFonts){SYSErr="المتصفح/النظام ده مش بيدعم قراءة خطوط الجهاز";return false}
 try{const fl=await window.queryLocalFonts();SYSF=[...new Set(fl.map(f=>f.family))].sort((a,b)=>a.localeCompare(b));SYSErr=null;return true}
 catch(e){SYSErr=(e&&e.name==="NotAllowedError")?"محتاج إذن قراءة خطوط الجهاز (اضغط الزرار ووافق)":"مش قادر أقرأ خطوط الجهاز ("+(e&&e.name||e)+")";return false}
}
function fontPicker(c){
 let o=document.getElementById("fpOv");
 const cur=()=>c.p.font||"Cairo";
 if(o)o.remove();
 o=document.createElement("div");o.id="fpOv";
 o.style.cssText="position:fixed;inset:0;z-index:9500;background:#000c;display:flex;align-items:center;justify-content:center;padding:10px;direction:rtl";
 o.innerHTML=`<div style="width:min(560px,96vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:20px;box-shadow:0 24px 60px #000c;overflow:hidden">
  <div style="display:flex;align-items:center;gap:8px;padding:12px 12px 8px"><b style="color:#fff;font-size:15px">الخطوط</b><span id="fpCnt" style="font-size:11px;color:#93a3c4"></span><span style="flex:1"></span><button id="fpX" style="background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;border-radius:10px;padding:4px 10px;cursor:pointer">إغلاق</button></div>
  <div style="padding:0 12px 8px"><input id="fpQ" placeholder="ابحث باسم الخط…" style="width:100%;padding:9px 11px;border-radius:12px;background:#0b1120;border:1px solid #ffffff26;color:#fff;font-size:14px"></div>
  <div id="fpChips" style="display:flex;gap:6px;padding:0 12px 8px;flex-wrap:wrap"></div>
  <div id="fpList" style="flex:1;overflow:auto;padding:0 10px 12px"></div>
  <div style="padding:8px 12px 12px;border-top:1px solid #ffffff14;font-size:11px;color:#8b9bb8;line-height:1.7" id="fpNote"></div>
 </div>`;
 document.body.appendChild(o);
 const note=o.querySelector("#fpNote");
 let filt="all",q="";
 const paint=()=>{
  const list=o.querySelector("#fpList");list.innerHTML="";
  const isAr=!c.p.en;
  const ql=(q||"").toLowerCase().trim();
  const G=window.GMFONTS||[];
  const col=(title,script,dim)=>{
   const wrap=document.createElement("div");
   wrap.style.cssText="flex:1;min-width:0;display:flex;flex-direction:column;opacity:"+(dim?".4":"1")+";transition:opacity .15s";
   const h=document.createElement("div");
   h.style.cssText="font-size:11px;color:#8b9bb8;padding:2px 4px 6px;border-bottom:1px solid #ffffff14;margin-bottom:6px";
   const arr=G.filter(x=>x.s===script&&(!ql||x.n.toLowerCase().includes(ql)||x.f.toLowerCase().includes(ql)));
   const fams=[...new Set(arr.map(x=>x.n))];
   h.textContent=title+" · "+fams.length+" عيلة";
   wrap.appendChild(h);
   const box=document.createElement("div");
   box.style.cssText="overflow:auto;flex:1;display:flex;flex-direction:column;gap:2px;padding-bottom:8px";
   fams.forEach(n=>{
    const on=n===cur();
    const row=document.createElement("button");
    row.style.cssText="display:block;width:100%;text-align:right;padding:6px 8px;border-radius:9px;border:1px solid "+(on?"#4ade8088":"transparent")+";background:"+(on?"#0b2a1c":"transparent")+";color:#e8eefc;cursor:pointer;font-family:'"+n+"',sans-serif;font-size:17px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
    row.textContent=n;row.title=n;
    row.onmouseenter=()=>{if(!on)row.style.background="#ffffff0f"};
    row.onmouseleave=()=>{if(!on)row.style.background="transparent"};
    row.onclick=()=>{snap();c.p.font=n;req();o.remove();insp();toast("الخط: "+n)};
    box.appendChild(row);
   });
   if(!fams.length)box.innerHTML='<div style="color:#8b9bb8;font-size:12px;padding:10px">مفيش خطوط بالبحث ده</div>';
   wrap.appendChild(box);
   return wrap;
  };
  const cols=document.createElement("div");
  cols.style.cssText="display:flex;gap:10px;height:100%;align-items:stretch";
  cols.appendChild(col("عربي","ar",false));
  cols.appendChild(col("إنجليزي","en",isAr));
  list.appendChild(cols);
  o.querySelector("#fpCnt").textContent=(window.GMFONTS||[]).length+" خط مدمج";
  note.innerHTML=isAr?"العمود الإنجليزي باهت لأن النص الحالي عربي — تقدر تختار منه برضه لو عايز. الاسم في كل عمود مكتوب بخطه نفسه.":"النص الحالي إنجليزي، فالعمود العربي باهت.";
 };
 const chips=[["all","الكل"],["bundled","المدمجة"],["sys","خطوط الجهاز"],["fav","★ المفضلة"],["ar","عربي"]];
 const ch=o.querySelector("#fpChips");
 const paintChips=()=>{ch.innerHTML="";chips.forEach(([k,l])=>{const b=document.createElement("button");b.textContent=l;b.style.cssText="padding:5px 10px;border-radius:10px;font-size:11.5px;cursor:pointer;border:1px solid "+(filt===k?"#4ade80":"#ffffff22")+";background:"+(filt===k?"#0b2a1c":"#0f1420")+";color:#dbe4f7";b.onclick=()=>{filt=k;paintChips();paint()};ch.appendChild(b)});
  const sb=document.createElement("button");sb.textContent="اقرأ خطوط الجهاز";sb.style.cssText="padding:5px 10px;border-radius:10px;font-size:11.5px;cursor:pointer;border:1px solid #38bdf888;background:#07222e;color:#bfe9ff";
  sb.onclick=async()=>{sb.textContent="بيقرأ…";const ok=await readSysFonts();sb.textContent=ok?"اقرأ تاني":"حاول تاني";paintChips();paint()};
  ch.appendChild(sb)};
 paintChips();paint();
 o.querySelector("#fpQ").oninput=e=>{q=e.target.value;paint()};
 o.querySelector("#fpX").onclick=()=>o.remove();
 o.onclick=e=>{if(e.target===o)o.remove()};
}
// ===== text editing UX =====
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="text")return;const P=c.p,el=$("#insp");
 const an=Object.entries(TANIM).map(([k,v])=>[k,v[0]]);const op=(arr,cur)=>arr.map(([k,n])=>`<option value="${k}" ${k===(cur||"none")?"selected":""}>${n}</option>`).join("");
 el.insertAdjacentHTML("afterbegin",`<div class="txcard">
  <div class="txhead"><span class="txico">✎</span><b>تعديل النص</b><span class="txbadge">${(c.text||"").length} حرف</span></div>
  <textarea id="txq" rows="2" class="txq" style="font-family:'${P.font||"Cairo"}',sans-serif">${(c.text||"").replace(/</g,"&lt;")}</textarea>
  <div class="txfrow"><button id="fsel" class="txfs txfbtn" title="اختار خط من كل الخطوط">${P.font||"Cairo"} <b style="opacity:.6">▾</b></button><button id="ffav" class="txfav" title="مفضلة (أقصى 10)">${FAV().includes(P.font||"Cairo")?IGF("star",14):IG("star",14)}</button></div>
  <div class="txprev" id="txprev" style="font-family:'${P.font||"Cairo"}',sans-serif">أبجد هوّز — ${P.font||"Cairo"}</div>
  <div class="txsect">الألوان</div>
  <div class="txcols">
   <label class="txcol"><span>لون النص</span><input type="color" data-p="col" value="${P.col||"#ffffff"}"></label>
   <label class="txcol"><span>لون الإطار</span><input type="color" data-tp="stroke" value="${P.stroke||"#000000"}"></label>
   <label class="txcol"><span>لون الظل</span><input type="color" data-tp="shc" value="${(P.shc||"#000000").slice(0,7)}"></label>
  </div>
  <div class="txsect">الإطار والظل</div>
  ${slRow("سُمك الإطار",{min:0,max:.4,step:.01,"data-tp":"sw"},P.stroke?(P.sw||.12):0,v=>Math.round(v*100)+"%")}
  ${slRow("تمويه الظل",{min:0,max:1,step:.02,"data-tp":"shb"},P.shb??.18,v=>Math.round(v*100)+"%")}
  ${slRow("بُعد الظل",{min:0,max:.3,step:.01,"data-tp":"shy"},P.shy??.06,v=>Math.round(v*100)+"%")}
  <div class="txsect">الحركة</div>
  <div class="tx2col"><div><label>دخول</label><select data-tp="anim">${op(an,P.anim)}</select></div><div><label>خروج</label><select data-tp="animOut">${op(an,P.animOut)}</select></div></div>
  <label>حركة مستمرة</label><select data-tp="mv">${op(Object.entries(TMOVEN),P.mv)}</select>
 </div>`);
 $("#fsel").onclick=()=>fontPicker(c);
 $("#ffav").onclick=()=>{const f=P.font||"Cairo",a=FAV(),i=a.indexOf(f);if(i>=0)a.splice(i,1);else{if(a.length>=10)return toast("أقصى حد 10 خطوط مفضلة");a.unshift(f)}localStorage.setItem("montage_fav",JSON.stringify(a));insp()};
 const tq=$("#txq");tq.oninput=()=>{c.text=tq.value;P.text=tq.value;if(c.cap)try{capFit(c)}catch(e){};const bd=document.querySelector(".txcard .txbadge");if(bd)bd.textContent=(c.text||"").length+" حرف";req()};
 el.querySelectorAll("[data-tp]").forEach(i=>{i._fmt=(i.type==="range"&&["sw","shb","shy"].includes(i.dataset.tp))?(v=>Math.round(v*100)+"%"):null;const f=()=>{let v=i.type==="range"?+i.value:i.value;if(i._fmt){const lb=i.closest(".slrow"),bb=lb&&lb.querySelector(".slv");if(bb)bb.textContent=i._fmt(v)}const k=i.dataset.tp;if(k==="stroke"&&!P.sw)P.sw=.12;if(k==="sw"){if(v===0){delete P.stroke;return req()}if(!P.stroke)P.stroke="#000000"}P[k]=v;req()};i.oninput=f;i.onchange=f});
 el.querySelectorAll("[data-p=col]").forEach(i=>{i.oninput=()=>{P.col=i.value;delete P.grad;req()}})});
function openTextEdit(){const c=sel();if(!c)return;insp();$("#insp").classList.add("show");const t=$("#txq");if(t&&c.type==="text")setTimeout(()=>t.focus(),50)}
// tap text on preview -> select + open editor
cv.addEventListener("click",e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*S.w,y=(e.clientY-r.top)/r.height*S.h;
 const cand=S.clips.filter(c=>(c.type==="text"||c.type==="shape")&&S.t>=c.start&&S.t<c.start+c.dur);let hit=null;
 for(const c of cand.reverse()){const P=c.p,px=(P.x??.5)*S.w,py=(P.y??.5)*S.h;const sz=c.type==="text"?(P.size||90):(P.w||.3)*S.w;const wd=c.type==="text"?Math.min(S.w*.86,(c.text||"").length*sz*.55+sz):sz,ht=c.type==="text"?sz*1.4*Math.max(1,Math.ceil(((c.text||"").length*sz*.55)/(S.w*.86))):sz;
  if(Math.abs(x-px)<wd/2&&Math.abs(y-py)<ht/2){hit=c;break}}
 if(hit){S.sel=hit.id;buildTL();openTextEdit()}});

// mobile: library / timeline share one area
window.openLibTab=function(t){try{tab=t;buildTabs();buildGrid();gPanel(true);return true}catch(e){return false}};

/* ================= بالتات افتكاسات (تاب «ألوان») ================= */
window.openPalettes=function(){
 var o=document.getElementById("palOv"); if(o)o.remove();
 var D=window.GMPALETTES||{videos:[],series:[]};
 var sel=(S.clips||[]).filter(function(x){return x.id===S.sel})[0];
 var target=(sel&&sel.type==="text")?sel:null;
 o=document.createElement("div");o.id="palOv";
 o.style.cssText="position:fixed;inset:0;z-index:9501;background:#000c;display:flex;align-items:center;justify-content:center;padding:10px;direction:rtl";
 function card(p,kind){
  var w=document.createElement("div");
  w.style.cssText="background:#141a2e;border:1px solid #ffffff1a;border-radius:14px;padding:8px;min-width:250px;flex:0 0 auto";
  var h=document.createElement("div");
  h.style.cssText="font-size:12px;color:#dbe4f7;margin:0 2px 6px;display:flex;gap:6px;align-items:center";
  h.innerHTML='<b style="font-weight:600">'+p.ar+'</b><span style="color:#7c8aa8;font-size:10px">'+p.en+'</span>';
  w.appendChild(h);
  var row=document.createElement("div");row.style.cssText="display:flex;gap:4px";
  (p.roles||[]).forEach(function(r){
   var b=document.createElement("button");
   b.title=(r.n||"")+" — "+r.h+" ("+(r.r||"")+")";
   b.style.cssText="flex:1;height:38px;border-radius:8px;border:1px solid #ffffff26;cursor:pointer;background:"+r.h+";position:relative";b.style.setProperty("background",r.h,"important");b.style.setProperty("border-color",r.h,"important");
   b.onclick=function(){
    try{navigator.clipboard.writeText(r.h)}catch(e){}
    if(target){snap();target.p.col=r.h;req();insp();toast("اللون: "+r.h+" — "+(r.n||""))}
    else{toast("اتنسخ: "+r.h+" — "+(r.n||""))}
   };
   row.appendChild(b);
  });
  w.appendChild(row);
  var lab=document.createElement("div");
  lab.style.cssText="display:flex;gap:4px;margin-top:4px";
  (p.roles||[]).forEach(function(r){
   var t=document.createElement("div");
   t.style.cssText="flex:1;font-size:9px;color:#8b9bb8;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
   t.textContent=r.n||r.r||"";t.title=r.h;
   lab.appendChild(t);
  });
  w.appendChild(lab);
  return w;
 }
 var body=document.createElement("div");
 body.style.cssText="width:min(980px,97vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:20px;box-shadow:0 24px 60px #000c;overflow:hidden";
 var head=document.createElement("div");
 head.style.cssText="display:flex;align-items:center;gap:8px;padding:12px 12px 8px";
 head.innerHTML='<b style="color:#fff;font-size:15px">ألوان</b><span style="font-size:11px;color:#93a3c4">'+((D.videos||[]).length+(D.series||[]).length)+' بالتة · '+((D.videos||[]).length)+' فيديو + '+((D.series||[]).length)+' سلسلة</span><span style="flex:1"></span><span style="font-size:11px;color:'+(target?"#7fe0a0":"#8b9bb8")+'">'+(target?"الضغط بيطبّق اللون على الكليب المحدد":"مفيش كليب نص محدد — الضغط بينسخ الكود")+'</span><button id="palX" style="background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;border-radius:10px;padding:4px 10px;cursor:pointer">إغلاق</button>';
 body.appendChild(head);
 var sc=document.createElement("div");sc.style.cssText="overflow:auto;padding:0 12px 14px";
 function section(title,arr){
  var h=document.createElement("div");
  h.style.cssText="font-size:12px;color:#a9b7d4;margin:10px 2px 6px";
  h.textContent=title+" ("+arr.length+")";
  sc.appendChild(h);
  var grid=document.createElement("div");
  grid.style.cssText="display:flex;gap:8px;flex-wrap:wrap";
  arr.forEach(function(p){grid.appendChild(card(p))});
  sc.appendChild(grid);
 }
 section("بالتات الفيديوهات",D.videos||[]);
 section("بالتات السلاسل",D.series||[]);
 body.appendChild(sc);
 o.appendChild(body);
 document.body.appendChild(o);
 o.querySelector("#palX").onclick=function(){o.remove()};
 o.onclick=function(e){if(e.target===o)o.remove()};
 return true;
};
window.openFonts=function(){try{var c=(S.clips||[]).filter(function(x){return x.id===S.sel})[0];if(c&&c.type==="text"){fontPicker(c);return true}}catch(e){}return false};
function gPanel(on){document.body.classList.toggle("gp",!!on);if(!on)return;const g=$("#grid"),r=$("#lib").getBoundingClientRect(),W=innerWidth;g.style.left=g.style.right="auto";const w=Math.min(360,W*.88);if(r.left>W/2)g.style.right=(W-r.left+6)+"px";else g.style.left=(r.right+6)+"px";}
{const mq=()=>matchMedia("(max-width:820px)").matches;
 document.addEventListener("pointerdown",e=>{if(!document.body.classList.contains("gp"))return;if(e.target.closest("#grid,#tabs,#lib,.modal,dialog"))return;gPanel(false)},true);
 $("#grid").addEventListener("click",e=>{if(mq()&&e.target.closest(".it")&&tab!=="media")setTimeout(()=>gPanel(false),150)});
 addEventListener("resize",()=>{if(document.body.classList.contains("gp"))gPanel(true)})}

// ===== project files panel =====
function pfBuild(){const el=$("#pf");if(!el.classList.contains("on"))return;const used={};S.clips.forEach(c=>{const k=c.type==="media"||c.type==="audio"?(c.mediaName||c.name):null;if(k)used[k]=(used[k]||0)+1});
 const fonts=new Set(S.clips.filter(c=>c.type==="text").map(c=>c.p.font||"Cairo"));
 el.innerHTML=`<h4><span class="sp">ملفات المشروع (${S.media.length})</span><button id="pfPin" title="تثبيت">${localStorage.montage_pin==="1"?IGF("pin",14):IG("pin",14)}</button><button id="pfX" title="إخفاء">✕</button></h4>`;el.classList.toggle("pin",localStorage.montage_pin==="1");$("#pfPin").onclick=()=>{localStorage.montage_pin=localStorage.montage_pin==="1"?"0":"1";pfBuild();toast(localStorage.montage_pin==="1"?"الملفات مثبتة وفاضلة مفتوحة":"اتفك التثبيت")};$("#pfX").onclick=()=>{el.classList.remove("on");localStorage.montage_pin="0"};
 if(!S.media.length)el.insertAdjacentHTML("beforeend",`<p style="color:var(--mu);font-size:11px;line-height:1.6">مفيش ملفات لسه. استورد من تبويب ميديا وهتظهر هنا.</p>`);
 S.media.forEach((m,i)=>{const d=document.createElement("div");d.className="pfi";d.draggable=true;d.ondragstart=e=>e.dataTransfer.setData("text/plain",String(i));
  let th;if(m.th instanceof HTMLElement){th=m.th.cloneNode?document.createElement("canvas"):null;th.width=th.height=96;th.getContext("2d").drawImage(m.th,0,0)}
  else if(m.kind==="video"){const t=THC.get(m.el);th=document.createElement("canvas");th.width=th.height=96;if(t&&t.a[0])th.getContext("2d").drawImage(t.a[0],0,0,96,96*9/16*1.0+30);else{thumbs(m.el)}}
  else{th=document.createElement("div");th.className="pi";th.textContent=m.kind==="audio"?"♪":"▶"}
  d.appendChild(th);d.insertAdjacentHTML("beforeend",`<span title="${escT(m.name)}">${escT(m.name)}</span>${used[m.name]?`<b>${escT(String(used[m.name]))}×</b>`:""}`);d.onclick=()=>{useMedia(m);pfBuild();if(localStorage.montage_pin!=="1"&&matchMedia("(max-width:820px)").matches)el.classList.remove("on")};el.appendChild(d)});
 if(fonts.size)el.insertAdjacentHTML("beforeend",`<h4 style="margin-top:8px">الخطوط المستخدمة</h4><div style="font-size:11px;color:var(--mu)">${[...fonts].join("، ")}</div>`)}
/* مشروع جديد فاضي: كان مفيش طريق في الواجهة تبدأ منه مشروع نضيف غير ما تمسح كليب كليب */
$("#bNew").onclick=()=>{
 if(!confirm("مشروع جديد فاضي؟ التايم لاين هيتمسح — المشروع الحالي محفوظ في النسخة التلقائية."))return;
 try{pause()}catch(e){}
 S.clips=[];S.media=[];S.sel=null;S.msel=[];S.t=0;S.dur=12;S.defDur=5;
 S.tracks=[{id:1,k:"fx",n:"مؤثرات",op:1,blend:"normal"},{id:2,k:"text",n:"نص"},{id:3,k:"shape",n:"عناصر"},{id:4,k:"media",n:"فيديو 1"},{id:5,k:"bg",n:"خلفية"},{id:6,k:"audio",n:"صوت 1"}];S.tid=7;
 try{buildTL()}catch(e){}try{buildGrid()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}try{seek(0)}catch(e){}
 try{tlTouch&&tlTouch(["fx","text","shape","media","bg","audio"])}catch(e){}
 try{toast("مشروع جديد فاضي — التايم لاين نضيف")}catch(e){}
};
$("#bPF").onclick=()=>{$("#pf").classList.toggle("on");if(!$("#pf").classList.contains("on"))localStorage.montage_pin="0";pfBuild()};if(localStorage.montage_pin==="1"){$("#pf").classList.add("on");setTimeout(pfBuild,300)}
{const _b=buildTL;buildTL=function(){_b();pfBuild()}}
{const _g=buildGrid;buildGrid=function(){_g();pfBuild()}}

// ===== slider bubbles =====
{const B=$("#sbub");let hideT;const fmtV=r=>{const mn=+r.min||0,mx=+r.max||100,v=+r.value;if(mx<=1&&mn>=0)return Math.round(v*100)+"%";if(mx<=4&&mn>=0)return (+v.toFixed(2))+"×";return String(+v.toFixed(2))};
 const upd=r=>{const mn=+r.min||0,mx=+r.max||100,f=(r.value-mn)/(mx-mn||1);r.style.setProperty("--fill",(f*100)+"%")};
 const show=r=>{upd(r);const b=r.getBoundingClientRect(),mn=+r.min||0,mx=+r.max||100,f=(r.value-mn)/(mx-mn||1);B.textContent=fmtV(r);B.style.display="block";B.style.left=(b.left+11+f*(b.width-22))+"px";B.style.top=(b.top-2)+"px";clearTimeout(hideT);hideT=setTimeout(()=>B.style.display="none",900)};
 document.addEventListener("input",e=>{if(e.target.type==="range")show(e.target)},true);
 document.addEventListener("pointerdown",e=>{if(e.target.type==="range")setTimeout(()=>show(e.target),0)},true);
 document.addEventListener("pointerup",()=>{clearTimeout(hideT);hideT=setTimeout(()=>B.style.display="none",500)},true);
 const init=()=>document.querySelectorAll("input[type=range]").forEach(upd);new MutationObserver(init).observe(document.body,{childList:true,subtree:true});init()}

function FAV(){try{return JSON.parse(localStorage.getItem("montage_fav")||"[]")}catch(e){return[]}}
function fontOpts(cur){const fv=FAV(),o=f=>`<option ${f===cur?"selected":""} style="font-family:'${f}'">${f}</option>`;const inF=new Set();let g="";
 for(const f of FFS){if(!f.on)continue;f.faces.forEach(x=>inF.add(x.fam));g+=`<optgroup label="📁 ${f.name} (${f.faces.length})">${f.faces.map(x=>o(x.fam)).join("")}</optgroup>`}
 const bundled=[...new Set(S.fonts)].filter(x=>!inF.has(x)||BUNDLED.includes(x));
 return(fv.length?`<optgroup label="★ المفضلة">${fv.map(o).join("")}</optgroup>`:"")+`<optgroup label="الخطوط المدمجة (${bundled.length})">${bundled.map(o).join("")}</optgroup>`+g}

{const s=$("#fpsSel");s.value=String(FPS());s.onchange=()=>{localStorage.montage_fps=s.value;toast("معدل الإطارات "+s.value+" للمعاينة والتصدير")}}

// ===== v0.6.1: drag/scale/rotate on preview, layer order, text card =====
function curP(c){return c.kf?Object.assign({},c.p,kfP(c,S.t-c.start)):c.p}
function boxy(c){return ["text","shape","media","studio","card","wb","seq"].includes(c.type)}
function gbox(c){const P=curP(c),w=S.w,h=S.h;let bw,bh,x,y;
 if(c.type==="text"){bw=c._bb?c._bb.w:(P.size||90)*4;bh=c._bb?c._bb.h:(P.size||90)*1.4;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="shape"){bw=(P.w||.3)*w;bh=(P.h||.3)*w;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="media"){bw=w;bh=h;x=w/2+((P.x??.5)-.5)*w;y=h/2+((P.y??.5)-.5)*h}
 else if(c.type==="studio"){const ar=(c.st&&c.st.w&&c.st.h)?(c.st.h/c.st.w):(h/w);bw=(P.w??1)*w;bh=bw*ar;x=(P.x??.5)*w;y=(P.y??.5)*h}
 else if(c.type==="card"||c.type==="wb"||c.type==="seq"){bw=(P.w??.8)*w;bh=bw*((c.type==="card")?1.35:0.7);x=(P.x??.5)*w;y=(P.y??.5)*h}
 else return null;
 const sc=P.sc||1,sw=sc*(P.stx||1),sh=sc*(P.sty||1),rot=(P.rot||0)*(c.kf&&c.kf.rot?Math.PI/180:1);return{x,y,w:bw*sw,h:bh*sh,rot,sc,sw,sh,bw,bh}}
function toLocal(b,px,py){const dx=px-b.x,dy=py-b.y,c=Math.cos(-b.rot),s=Math.sin(-b.rot);return[dx*c-dy*s,dx*s+dy*c]}
function toWorld(b,lx,ly){const c=Math.cos(b.rot),s=Math.sin(b.rot);return[b.x+lx*c-ly*s,b.y+lx*s+ly*c]}
function kcss(){const r=cv.getBoundingClientRect();return S.w/r.width}
function hdPts(b){
 const c=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b2])=>toWorld(b,a*b.w/2,b2*b.h/2));
 const e=[toWorld(b,b.w/2,0),toWorld(b,-b.w/2,0),toWorld(b,0,b.h/2),toWorld(b,0,-b.h/2)];
 return {c:c,e:e};
}
function selBox(){const c=sel();if(!c||!boxy(c)||S.t<c.start||S.t>=c.start+c.dur)return;const b=gbox(c);if(!b)return;const k=kcss();
 /* إعدادات مقابض التحديد — لازم تتعرف قبل أول استخدام ليها تحت (كانت معرّفة بعد
    أول قراءة لـCF، فـselBox كانت بترمي ReferenceError وتوقف رسم المقابض). */
 const CF=window.__HCFG||{size:1,bw:1,color:'#2fd47a',edge:1,rot:1,dist:1,alpha:1};
 cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
 const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b2])=>toWorld(b,a*b.w/2,b2*b.h/2));
 cx.globalAlpha=(CF.alpha==null?1:CF.alpha);cx.lineWidth=1.2*k*(CF.bw||1);cx.strokeStyle=CF.color||"#2fd47a";cx.setLineDash([]);cx.shadowColor="#0009";cx.shadowBlur=3*k;
 cx.beginPath();pts.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.stroke();
 cx.shadowBlur=0;
 const A=pts[0],B=pts[1],C=pts[2],D=pts[3];
 const arm=9*k*(CF.size||1), off=6.5*k;
 const seg=(p,q)=>{cx.beginPath();cx.moveTo(p[0],p[1]);cx.lineTo(q[0],q[1]);cx.strokeStyle=CF.color||"#2fd47a";cx.lineWidth=2.4*k*(CF.bw||1);cx.stroke()};
 const u=(p,q)=>{const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1;return [dx/L,dy/L]};
 const add=(p,v,s)=>{return [p[0]+v[0]*s,p[1]+v[1]*s]};
 // الزوايا: قوس L بره الحدود
 [[A,B,D],[B,A,C],[C,B,D],[D,A,C]].forEach(([p,n1,n2])=>{
   const v1=u(p,n1),v2=u(p,n2);
   const o1=add(p,v1,-off),o2=add(p,v2,-off);
   const c0=[o1[0]+v2[0]*off, o1[1]+v2[1]*off];
   seg(c0, add(c0,v1,arm)); seg(c0, add(c0,v2,arm));
 });
 // الحواف: بار قصير موازي للحافة
 const bar=(m,v)=>{const h=5.0*k*(CF.edge||1),g=2.2*k*(CF.edge||1);seg([m[0]-v[0]*h,m[1]-v[1]*h],[m[0]-v[0]*g,m[1]-v[1]*g]);seg([m[0]+v[0]*g,m[1]+v[1]*g],[m[0]+v[0]*h,m[1]+v[1]*h])};
 const topM=[(A[0]+B[0])/2,(A[1]+B[1])/2], botM=[(D[0]+C[0])/2,(D[1]+C[1])/2];
 const lftM=[(A[0]+D[0])/2,(A[1]+D[1])/2], rgtM=[(B[0]+C[0])/2,(B[1]+C[1])/2];
 const vt=u(A,B), vb=u(D,C), vl=u(A,D), vr=u(B,C);
 bar(add(topM,vl,-off),vt); bar(add(botM,vl,off),vb);
 bar(add(lftM,vt,-off),vl); bar(add(rgtM,vt,off),vr);
 // أيقونة التدوير
 const rp=toWorld(b,0,rotOff(b,k)),tp=topM;
 if(rp[1]<tp[1]){cx.beginPath();cx.moveTo(tp[0],tp[1]);cx.lineTo(rp[0],rp[1]);cx.strokeStyle="#2fd47a";cx.lineWidth=1.2*k;cx.stroke();}
 const rr=6.5*k*(CF.rot||1);cx.beginPath();cx.arc(rp[0],rp[1],rr,Math.PI*0.25,Math.PI*1.9);cx.strokeStyle=CF.color||"#2fd47a";cx.lineWidth=1.8*k*(CF.bw||1);cx.stroke();
 const ang=Math.PI*0.25;const ax=rp[0]+rr*Math.cos(ang),ay=rp[1]+rr*Math.sin(ang);
 cx.beginPath();cx.moveTo(ax-3.2*k,ay-1.6*k);cx.lineTo(ax+1.2*k,ay-0.4*k);cx.lineTo(ax-1.6*k,ay+3.0*k);cx.closePath();cx.fillStyle="#2fd47a";cx.fill();
 const lx=b.x,ly=b.y+b.h/2+26*k;
 cx.font="600 "+(13*k).toFixed(1)+"px system-ui,sans-serif";cx.textAlign="center";cx.textBaseline="middle";
 const lbl=Math.round(b.w)+"×"+Math.round(b.h);
 const tw=cx.measureText(lbl).width+14*k;
 cx.fillStyle="rgba(10,12,18,.72)";cx.beginPath();cx.roundRect?cx.roundRect(lx-tw/2,ly-11*k,tw,22*k,7*k):cx.rect(lx-tw/2,ly-11*k,tw,22*k);cx.fill();
 cx.fillStyle="#e8ecf5";cx.direction="ltr";cx.fillText(lbl,lx,ly);cx.direction="rtl";
 cx.restore()}
// إطار التحديد بيظهر بس وقت ما بتشتغل على البريفيو (ماوس فوقه أو سحب)، مش طبقة دايمة على الصورة
{const pv=document.getElementById("prev")||cv;
 let ht=null;
 const on=()=>{window.__pvHover=true;clearTimeout(ht);ht=setTimeout(()=>{window.__pvHover=false;try{req()}catch(e){}},2500);try{req()}catch(e){}};
 const off=()=>{window.__pvHover=false;try{req()}catch(e){}};
 pv.addEventListener("pointerenter",on);pv.addEventListener("pointermove",on);pv.addEventListener("pointerleave",off);
 cv.addEventListener("pointerdown",()=>{window.__pvDrag=true;window.__pvHover=true});
 addEventListener("pointerup",()=>{if(window.__pvDrag){window.__pvDrag=false;try{req()}catch(e){}}});
 addEventListener("pointercancel",()=>{window.__pvDrag=false;window.__pvHover=false});}
function setProp(c,k,v){const lt=S.t-c.start;if(c.kf&&c.kf[k]&&c.kf[k].length){const a=c.kf[k],i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);if(i>=0)a[i][1]=v;else{a.push([Math.max(0,Math.min(c.dur,lt)),v,kfEase]);a.sort((p,q)=>p[0]-q[0])}}else c.p[k]=v}
/* مقبض التدوير فوق الصندوق بـ42 بكسل — لو العنصر قريب من حد الكادر العلوي
   المقبض كان بيطلع بره المعاينة ومش بيتقبض عليه. بنقصّه لجوه بـ14 بكسل. */
 function rotOff(b,k){const C=window.__HCFG||{dist:1};const above=-b.h/2-20*k*(C.dist||1);return ((b.y+above)>12*k)?above:-(b.h/2-16*k)}
function hitClip(x,y){const order=[];S.tracks.forEach(t=>S.clips.filter(c=>c.track===t.id).forEach(c=>order.push(c)));
 for(const c of order){if(!boxy(c)||S.t<c.start||S.t>=c.start+c.dur)continue;const b=gbox(c);if(!b)continue;const[lx,ly]=toLocal(b,x,y);if(Math.abs(lx)<=b.w/2&&Math.abs(ly)<=b.h/2)return c}return null}
cv.style.touchAction="none";
{let drag=null;window.__dragged=false;
 const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*S.w,(e.clientY-r.top)/r.height*S.h]};
 /* اختيار سريع: تغيير الاختيار مش محتاج يعيد بناء التايم لاين كله ولا لوحة الخصائص
    في نفس اللحظة — بنعلّم العنصر المختار بس، ولوحة الخصائص تتحدّث في أول فرصة.
    قبل كده كل دوسة على المعاينة كانت بتعمل buildTL()+insp() فبتاخد ٢٥٠–١٠٠٠ مللي. */
 function selFast(id){
  S.sel=id;
  try{const els=document.querySelectorAll('.clip');for(let i=0;i<els.length;i++){els[i].classList.toggle('sel',+els[i].dataset.id===id)}}catch(e){}
  clearTimeout(selFast._t);
  /* لوحة الخصائص أول بناء ليها ~١٠٠ مللي، فبنأجّلها لبعد الرسمة الجاية:
     الفريم اللي بعد الدوسة بيرسم صندوق التحديد بس، واللوحة تيجي بعده. */
  requestAnimationFrame(function(){selFast._t=setTimeout(function(){try{insp()}catch(e){}},0)});
 }
 cv.addEventListener("pointerdown",e=>{if(S.playing)return;const[x,y]=pt(e),k=kcss();window.__dragged=false;
  let c=sel();let mode=null;
  const _tool=(window.__CTOOL||'scale');
  if(c&&boxy(c)&&S.t>=c.start&&S.t<c.start+c.dur&&_tool!=='sel'){const b=gbox(c);if(b){const sp=toWorld(b,b.w/2,b.h/2),rp=toWorld(b,0,rotOff(b,k));const rm=toWorld(b,b.w/2,0),bm=toWorld(b,0,b.h/2);
   const hs=hdPts(b);
   const near=(p)=>Math.hypot(x-p[0],y-p[1])<13*k;
   if(near(rp)&&(_tool==='rot'||_tool==='scale'))mode="r";
   else if(_tool==='rot'){/* في وضع التدوير: المقبض بس */}
   else if(near(hs.c[0])||near(hs.c[1])||near(hs.c[2])||near(hs.c[3]))mode="c";
   else if(near(hs.e[0]))mode="eR"; else if(near(hs.e[1]))mode="eL";
   else if(near(hs.e[2]))mode="eB"; else if(near(hs.e[3]))mode="eT";
   else if(Math.abs(x-sp[0])<b.w/2&&Math.abs(y-sp[1])<b.h/2)mode="m"}}
  if(!mode){const h=hitClip(x,y);if(!h)return;
    if(_tool==='group'){
      const cur=(S.msel||[]).slice();
      const i=cur.indexOf(h.id);
      if(i<0){cur.push(h.id);S.msel=cur;S.sel=h.id}
      else {S.msel=cur;S.sel=h.id}
      try{selFast(h.id)}catch(_){}
      try{buildTL();insp()}catch(_){}
      if(cur.length>1){mode="m"}
      else{return}
    } else {
      if(!c||c.id!==h.id){selFast(h.id);try{var _g=window.gmGroupOf&&gmGroupOf(h.id);if(_g)S.msel=_g.ids.slice()}catch(_){}}c=h;mode="m";
    }
  }
  snap();const b=gbox(c),P=curP(c);let g0=null;
  try{ if(mode==="m"&&(S.msel||[]).length>1){ g0=S.msel.map(function(id){return S.clips.find(function(z){return z.id===id})}).filter(Boolean).map(function(z){return {c:z,x:z.p&&z.p.x!=null?z.p.x:.5,y:z.p&&z.p.y!=null?z.p.y:.5}}) } }catch(_){}
  drag={c,mode,x0:x,y0:y,px:P.x??.5,py:P.y??.5,sc:P.sc||1,sw:P.stx||1,sh:P.sty||1,rot:b.rot,d0:Math.hypot(x-b.x,y-b.y)||1,b,g0,id:e.pointerId};cv.setPointerCapture(e.pointerId);e.preventDefault()});
 cv.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const[x,y]=pt(e),d=drag,c=d.c;
  if(Math.hypot(x-d.x0,y-d.y0)>6*kcss())window.__dragged=true;if(!window.__dragged)return;
  if(d.mode==="m"){
    if(d.g0&&d.g0.length>1){const dx=(x-d.x0)/S.w,dy=(y-d.y0)/S.h;d.g0.forEach(function(g){setProp(g.c,"x",g.x+dx);setProp(g.c,"y",g.y+dy)})}
    else{setProp(c,"x",d.px+(x-d.x0)/S.w);setProp(c,"y",d.py+(y-d.y0)/S.h)}}
  else if(d.mode==="c"){setProp(c,"sc",clamp(d.sc*Math.hypot(x-d.b.x,y-d.b.y)/d.d0,.1,8))}
  else if(d.mode==="eR"||d.mode==="eL"){const dx=Math.max(1,Math.abs(d.x0-d.b.x));const ns=clamp(d.sw*Math.abs(x-d.b.x)/dx,.05,8);const oldW=d.b.w*d.sw,newW=d.b.w*ns;
    setProp(c,"stx",ns);const shift=((newW-oldW)/2)/S.w;if(d.mode==="eR")setProp(c,"x",(curP(c).x??.5)+shift);else setProp(c,"x",(curP(c).x??.5)-shift)}
  else if(d.mode==="eB"||d.mode==="eT"){const dy=Math.max(1,Math.abs(d.y0-d.b.y));const ns=clamp(d.sh*Math.abs(y-d.b.y)/dy,.05,8);const oldH=d.b.h*d.sh,newH=d.b.h*ns;
    setProp(c,"sty",ns);const shift=((newH-oldH)/2)/S.h;if(d.mode==="eB")setProp(c,"y",(curP(c).y??.5)+shift);else setProp(c,"y",(curP(c).y??.5)-shift)}
  /* مقابض العرض/الارتفاع بتغيّر التمدد (stx/sty) — مش سُمك الحد.
     قبل كده كانوا بيكتبوا في p.sw/p.sh اللي هما سُمك الحد للنص، فسحب
     المقبض كان بيغيّر الحد الخارجي بدل ما يمدّد العنصر. */

  else{let a=Math.atan2(y-d.b.y,x-d.b.x)+Math.PI/2;setProp(c,"rot",c.kf&&c.kf.rot?a*180/Math.PI:a)}
  req()});
 const end=e=>{if(!drag)return;const d=drag;drag=null;if(window.__dragged){buildTL();insp();setTimeout(()=>window.__dragged=false,50)}};
 cv.addEventListener("pointerup",end);cv.addEventListener("pointercancel",end)}
// layer order
function moveLayer(c,how){snap();const nz=S.tracks;let i=nz.findIndex(t=>t.id===c.track);
 const mk=at=>{const tr={id:S.tid++,k:c.type==="media"?"media":c.type,n:KN[c.type]+" "+(nz.length+1)};nz.splice(at,0,tr);return tr};
 const free=t=>t&&t.k!=="audio"&&!S.clips.some(o=>o!==c&&o.track===t.id&&o.start<c.start+c.dur&&c.start<o.start+o.dur);
 if(how==="front"){const t=nz[0];if(t&&t.id!==c.track&&free(t))c.track=t.id;else if(i!==0)c.track=mk(0).id}
 else if(how==="back"){let j=nz.length-1;while(j>=0&&nz[j].k==="audio")j--;const t=nz[j];if(t&&t.id!==c.track&&free(t))c.track=t.id;else if(i!==j)c.track=mk(j+1).id}
 else if(how==="fwd"){if(i===0)return toast("هو أصلا في المقدمة");const t=nz[i-1];if(free(t))c.track=t.id;else c.track=mk(i).id}
 else{let j=i+1;if(j>=nz.length||nz[j].k==="audio")return toast("هو أصلا في الخلف");const t=nz[j];if(free(t))c.track=t.id;else c.track=mk(j).id}
 S.tracks=S.tracks.filter(t=>t.k==="audio"||S.clips.some(o=>o.track===t.id)||t.id===c.track||S.tracks.length<3);
 buildTL();insp();req();toast("اتغير ترتيب الطبقة")}
function selToAdjLayer(dir){const L=mselList();if(!L.length)return toast("اختار عنصر الأول");
 const ids=[...new Set(L.map(c=>c.track))];
 if(ids.length>1)return toast("العناصر من أكتر من طبقة — استخدم «طبقة جديدة للعناصر»");
 const i=S.tracks.findIndex(t=>t.id===ids[0]),j=i+dir;
 if(i<0)return;
 if(j<0||j>=S.tracks.length)return toast(dir<0?"دي أعلى طبقة":"دي أقل طبقة");
 const tgt=S.tracks[j];
 if(tgt.lock)return toast("الطبقة «"+tgt.n+"» مقفولة — افتح القفل الأول");
 snap();L.forEach(c=>c.track=tgt.id);buildTL();req();toast(L.length+(L.length===1?" عنصر اتنقل":" عناصر اتنقلوا")+" لطبقة «"+tgt.n+"»")}
function selToNewLayer(){const L=mselList();if(!L.length)return toast("اختار عنصر الأول");
 const i=Math.max(0,S.tracks.findIndex(t=>t.id===L[0].track));
 const base=S.tracks[i]||{k:"media"};
 snap();const tr={id:S.tid++,k:base.k,n:"طبقة "+(S.tracks.length+1)};
 S.tracks.splice(i,0,tr);L.forEach(c=>c.track=tr.id);buildTL();req();toast(L.length+(L.length===1?" عنصر في طبقة جديدة: ":" عناصر في طبقة جديدة: ")+tr.n)}
function layerMenu(x,y,c){cm.innerHTML=`<div style="padding:8px;display:flex;flex-direction:column;gap:6px;width:190px">${[["front","⤒ إلى الأمام"],["fwd","↑ خطوة للأمام"],["bwd","↓ خطوة للخلف"],["back","⤓ إلى الخلف"]].map(([k,l])=>`<button data-l="${k}">${l}</button>`).join("")}
 <div style="height:1px;background:var(--ln);margin:2px 0"></div>
 <button data-mv="-1">⬆ انقل للطبقة اللي فوق</button><button data-mv="1">⬇ انقل للطبقة اللي تحت</button><button data-mv="new">✚ طبقة جديدة للعناصر</button></div>`;cm.style.display="flex";cm.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>{hideCM();moveLayer(c,b.dataset.l)});
 cm.querySelectorAll("[data-mv]").forEach(b=>b.onclick=()=>{hideCM();const v=b.dataset.mv;v==="new"?selToNewLayer():selToAdjLayer(+v)})}
{const _s=showCM;showCM=function(x,y,c){_s(x,y,c);if(["text","shape","media","bg"].includes(c.type)){const b=document.createElement("button");b.innerHTML="<span>ترتيب الطبقات</span>";b.onclick=()=>layerMenu(x,y,c);cm.insertBefore(b,cm.firstChild)}}}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||!["text","shape","media","bg"].includes(c.type))return;const el=$("#insp");
 el.insertAdjacentHTML("beforeend",`<div class="tcard" style="margin-top:10px"><h3>الطبقات والتحريك</h3><div class="tb"><button data-l="front" title="إلى الأمام">⤒</button><button data-l="fwd" title="خطوة للأمام">↑</button><button data-l="bwd" title="خطوة للخلف">↓</button><button data-l="back" title="إلى الخلف">⤓</button></div><p style="color:var(--mu);font-size:11px;margin:6px 0 0;line-height:1.6">اسحب العنصر على المعاينة للتحريك، النقطة الوردية للتكبير، الصفراء للتدوير.</p></div>`);
 el.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>moveLayer(c,b.dataset.l))})}
// text card toolbar
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="text")return;const P=c.p,el=$("#insp");
 const h3=[...el.children].find(x=>x.tagName==="H3");if(!h3||el.querySelector("#ttb"))return;
 const bar=document.createElement("div");bar.id="ttb";bar.className="tb";const on=(v)=>v?" on":"";
 bar.innerHTML=`<button class="icb" data-a="b" title="عريض">${TICON("bold",P.bold!==false)}</button><button class="icb" data-a="i" title="مائل">${TICON("italic",!!P.it)}</button><button class="icb" data-a="m" title="تصغير الخط">${TICON("down",false)}</button><button class="icb" data-a="p" title="تكبير الخط">${TICON("up",false)}</button><button class="icb" data-a="l" title="محاذاة يسار">${TICON("l",P.al==="l")}</button><button class="icb" data-a="c" title="توسيط">${TICON("c",!P.al||P.al==="c")}</button><button class="icb" data-a="r" title="محاذاة يمين">${TICON("r",P.al==="r")}</button>`;
 h3.after(bar);
 bar.querySelectorAll("button").forEach(b=>b.onclick=()=>{const k=b.dataset.a;snap();if(k==="b")P.bold=P.bold===false?true:false;else if(k==="i")P.it=!P.it;else if(k==="m")P.size=Math.max(10,Math.round((P.size||90)*.9));else if(k==="p")P.size=Math.min(600,Math.round((P.size||90)*1.1));else P.al=k==="c"?undefined:k;req();insp()});
 // group the card pieces visually
 const kids=[...el.children],i0=kids.indexOf(h3),wrap=document.createElement("div");wrap.className="tcard";const stop=kids.findIndex((x,j)=>j>i0&&x.tagName==="H3"&&x!==h3);
 [...kids.slice(0,i0),...kids.slice(i0,stop<0?kids.length:stop)].forEach(x=>wrap.appendChild(x));if(c.type==="text")wrap.classList.add("txcard");el.prepend(wrap)})}

// ===== credits / licenses =====
const CREDITS=[["Supertonic-3 (توليد الصوت المحلي) — الأوزان","https://huggingface.co/Supertone/supertonic-3","BigScience OpenRAIL-M (استخدام تجاري مجاني) — خاضع لقيود الاستخدام في Attachment A: ممنوع: مخالفة القانون، إيذاء القُصّر، معلومات كاذبة للإضرار، تشهير أو مضايقة، تقليد صوت شخص من غير موافقته، نصائح طبية، قرارات قانونية آلية، التمييز، ونشر محتوى من غير التنبيه إنه متولّد بالذكاء الاصطناعي (القائمة الكاملة في TERMS.md ونص الترخيص). نص الترخيص كامل في ملف LICENSE-model.txt جوه فولدر tts-service مع البرنامج","موديل Supertone، بيشتغل محليًا على المعالج. الكود (supertonic) MIT"],
["Supertonic (كود الاستدلال) + ONNX Runtime + NumPy","https://github.com/supertone-inc/supertonic","MIT / MIT / BSD","بيشتغل في سايدكار بايثون جنب البرنامج على 127.0.0.1:3901، بلا نت بعد تحميل الموديل أول مرة"],
["Nominatim (بحث الأسماء) + بلاطات OpenStreetMap","https://operations.osmfoundation.org/policies/nominatim/","ODbL / © مساهمو OpenStreetMap","بحث أماكن بحد طلب/ثانية، وبلاطات الخريطة بتتحمل من الإنترنت وقت الاستخدام"],["lottie-web","https://github.com/airbnb/lottie-web","MIT","استيراد أنيميشن Lottie (بيتحمل من الإنترنت أول استخدام)"],["Cairo + Tajawal (خطوط الواجهة)","https://fonts.google.com/specimen/Cairo","OFL-1.1","بتتحمل من Google Fonts لما يكون في نت"],["Gemini TTS (مفتاحك أنت)","https://ai.google.dev/gemini-api/docs/speech-generation","واجهة جوجل بمفتاحك الشخصي","التعليق الصوتي جوه المحرر؛ المفتاح محفوظ على جهازك بس"],["simple-icons","https://github.com/simple-icons/simple-icons","CC0-1.0 (الأيقونات). الشعارات علامات تجارية لأصحابها","أيقونات السوشيال (بتتحمل من الإنترنت)"],["flag-icons","https://github.com/lipis/flag-icons","MIT","أعلام الدول (بتتحمل من الإنترنت لما تختارها)"],["mp4-muxer","https://github.com/Vanilagy/mp4-muxer","MIT","كتابة ملف MP4 في التصدير السريع"],["gl-transitions","https://github.com/gl-transitions/gl-transitions","MIT (واحد BSD-3 وواحد BSD-2)","انتقالات GLSL، كل واحد باسم كاتبه"],["anime.js","https://github.com/juliangarnier/anime","MIT","محرك أنيميشن بالكود (timeline/easing) — بيتدرج بالوقت بتاعنا عشان التصدير يبقى فريم فريم"],["@tweenjs/tween.js","https://github.com/tweenjs/tween.js","MIT","تينر خفيف للحركات البسيطة"],["KUTE.js","https://github.com/thednp/kute.js","MIT","تينر إضافي (خصائص/منحنيات)"],["lottie-web","https://github.com/airbnb/lottie-web","MIT","تشغيل ملفات Lottie (JSON) بالوقت"],["Tabler Icons (أيقونات السبورة)","https://tabler.io/icons","MIT","أصول وضع السبورة: الأيقونات المرسومة تلقائيًا من النص"],["MediaPipe (إزالة الخلفية)","https://ai.google.dev/edge/mediapipe","Apache-2.0","موديل سيلفي سجمنتيشن لفصل الشخص عن الخلفية (بيتحمل عند أول استخدام)"],["OpenCV.js (تثبيت الحركة)","https://opencv.org/","Apache-2.0","تحليل حركة الكاميرا وتثبيت الصورة (بيتحمل عند أول استخدام)"],["Motion Canvas (نموذج المشاهد)","https://github.com/motion-canvas/motion-canvas","MIT","إلهام نموذج المشاهد الوصفية في وضع موشن جرافيكس — التشغيل بمحرك التطبيق"],["webm-muxer","https://github.com/Vanilagy/webm-muxer","MIT","كتابة ملف WebM (VP9 + Opus) في التصدير"],["lamejs","https://github.com/zhuker/lamejs","LGPL-3.0","ترميز MP3 (تحويل LAME لجافاسكريبت) — السورس متاح في الريبو العام"],["GSAP","https://gsap.com/community/standard-license/","ترخيص Standard no-charge من Webflow (مش open-source) — مضمَّن كوحدة معزولة وممكن يتشال بـ GSAP_ON=false","محرك أنيميشن احترافي. ملاحظة: بند Prohibited Uses بيمنع استخدامه في أدوات بتبني أنيميشن بواجهة مرئية منافسة لـWebflow — محتاج قرار المستخدم قبل أي نشر عام"],["Natural Earth (حدود الدول)","https://www.naturalearthdata.com","Public domain","حدود الدول في أداة خريطة التحليل (مدمجة، مبسّطة)"],["ffmpeg.wasm (استيراد الصيغ غير المدعومة)","https://github.com/ffmpegwasm/ffmpeg.wasm","الغلاف MIT. ملف core (@ffmpeg/core 0.12.10) ترخيصه GPL-2.0-or-later","تحويل HEVC/MKV/AVI/MOV وغيرها لـ MP4 جوه المتصفح. بيتحمل من نفس الدومين أول استخدام بس"]];
function showCredits(){let o=document.getElementById("credOv");if(!o){o=document.createElement("div");o.id="credOv";o.style.cssText="position:fixed;inset:0;z-index:300;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px";document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()}}
 const gl=GLT.filter(t=>t[0]!=="cannabisleaf").map(t=>`<div style="font-size:11px;padding:2px 0;border-bottom:1px solid #ffffff12">${t[0]} — ${String(t[4]).split("\n")[0]} — ${t[5]}</div>`).join("");
 o.innerHTML=`<div class="tcard" style="max-width:560px;width:100%;max-height:86vh;overflow:auto;direction:rtl"><h3>المصادر والتراخيص (مفتوحة المصدر فقط)</h3>${CREDITS.map(c=>`<p style="margin:6px 0"><b>${c[0]}</b> — ${c[2]}<br><span style="color:var(--mu);font-size:11px">${c[3]} · ${c[1]}</span></p>`).join("")}<h3 style="margin-top:10px">انتقالات GL (${GLT.length-1})</h3><div dir="ltr">${gl}</div><button id="credX" style="margin-top:10px;width:100%">إغلاق</button></div>`;$("#credX").onclick=()=>o.remove()}
$("#bCred").onclick=showCredits;

// ===== stacked duplicate (same time, same place, one layer above) =====
function dupStack(c){c=c||sel();if(!c||c.type==="audio"&&false)return;snap();const n={...c,p:JSON.parse(JSON.stringify(c.p)),id:S.uid++};if(c.kf)n.kf=JSON.parse(JSON.stringify(c.kf));
 if(c.type==="audio"){const i=S.tracks.findIndex(t=>t.id===c.track),tr={id:S.tid++,k:"audio",n:KN.audio+" "+(S.tracks.length+1)};S.tracks.splice(i+1,0,tr);n.track=tr.id}
 else{const i=Math.max(0,S.tracks.findIndex(t=>t.id===c.track)),tr={id:S.tid++,k:c.type==="media"?"media":c.type,n:KN[c.type]+" "+(S.tracks.length+1)};S.tracks.splice(i,0,tr);n.track=tr.id}
 S.clips.push(n);S.sel=n.id;buildTL();insp();req();toast("نسخة فوق الأصل في نفس المكان")}
addEventListener("keydown",e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="d"){e.preventDefault();e.stopImmediatePropagation();}});
{const _s=showCM;showCM=function(x,y,c){_s(x,y,c);const b=document.createElement("button");b.innerHTML="<span>نسخة فوقه (Ctrl+D)</span>";b.onclick=()=>{hideCM();dupStack(c)};cm.insertBefore(b,cm.firstChild)}}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c)return;const el=$("#insp");if(el.querySelector("#dupS"))return;el.insertAdjacentHTML("beforeend",`<button id="dupS" style="width:100%;margin-top:8px;border-radius:14px">⧉ نسخة فوق الأصل (Ctrl+D)</button>`);$("#dupS").onclick=()=>dupStack(c)})}

// ===== أبعاد العنصر بالبكسل + كتابة العرض/الطول + ملاءمة الكادر =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){try{
 const el=$("#insp"),c=sel();if(!el||!c||!boxy(c))return;
 if(el.querySelector("#dimBox"))return;
 const b=gbox(c);if(!b)return;
 el.insertAdjacentHTML("beforeend",`<div id="dimBox" style="margin-top:10px;border-top:1px solid var(--ln);padding-top:8px">
  <div style="font-size:11px;color:var(--mu);margin-bottom:5px">المقاس الحقيقي (بكسل) — عدّل العرض أو الطول لوحده</div>
  <div style="display:flex;gap:6px">
   <label style="flex:1;font-size:11px;color:var(--mu)">العرض<input id="dimW" type="number" min="4" step="1" value="${Math.round(b.w)}" style="width:100%"></label>
   <label style="flex:1;font-size:11px;color:var(--mu)">الطول<input id="dimH" type="number" min="4" step="1" value="${Math.round(b.h)}" style="width:100%"></label>
  </div>
  <button id="dimFit" class="ds-btn gh" style="width:100%;margin-top:7px">ملاءمة الكادر (${S.w}×${S.h})</button>
 </div>`);
 const applyDim=(axis,px)=>{const bb=gbox(c);if(!bb||!px)return;const cur=axis==="w"?bb.w:bb.h;
  if(cur<1)return;snap();const key=axis==="w"?"sw":"sh";
  setProp(c,key,clamp((curP(c)[key]||1)*(px/cur),.02,20));buildTL();req();insp()};
 el.querySelector("#dimW").onchange=e=>applyDim("w",+e.target.value);
 el.querySelector("#dimH").onchange=e=>applyDim("h",+e.target.value);
 el.querySelector("#dimFit").onclick=()=>{const bb=gbox(c);if(!bb||bb.w<1||bb.h<1)return;snap();
  setProp(c,"x",.5);setProp(c,"y",.5);
  setProp(c,"sw",clamp((curP(c).sw||1)*(S.w/bb.w),.02,20));
  setProp(c,"sh",clamp((curP(c).sh||1)*(S.h/bb.h),.02,20));
  buildTL();req();insp();toast("العنصر بقى بمقاس الكادر "+S.w+"×"+S.h)};
}catch(e){}})}

// ===== fade handles with curve (in/out) =====
function fadeG(c,lt){const P=c.p;let g=1;const fi=P.fi||0,fo=P.fo||0;if(fi>0&&lt<fi)g*=Math.pow(Math.max(0,lt/fi),Math.pow(2,2*(P.fic||0)));const rem=c.dur-lt;if(fo>0&&rem<fo)g*=Math.pow(Math.max(0,rem/fo),Math.pow(2,2*(P.foc||0)));return g}
function fadeDecor(){document.querySelectorAll("#lanes .clip").forEach(el=>{const c=clipById(el.dataset.id);if(!c||!["media","audio","text","shape","bg"].includes(c.type))return;if(el.querySelector(".fd"))return;
 const P=c.p;const d=document.createElement("div");d.className="fd";d.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:visible";el.appendChild(d);
 /* ارتفاع الكليب معروف من ارتفاع مساره — نفس اللي fillLane بيحطه بالظبط. قراءة
    el.offsetHeight لكل كليب كانت layout إجباري ×عدد الكليبات في كل بناء (٨٦ مللي عند
    ٣٠٠ كليب)، ورسم المنحنيات بقى كتابة DOM واحدة بدل أربع لكل كليب. */
 const render=()=>{const W=Math.max(14,c.dur*S.zoom);const H=Math.max(14,tlH(S.tracks.find(t=>t.id===c.track))-6)||36;
  const curve=(len,cc,rev)=>{const n=24,pts=[];for(let i=0;i<=n;i++){const x=len*i/n,g=Math.pow(i/n,Math.pow(2,2*cc));pts.push([rev?W-x:x,H*(1-g)])}return pts};
  const poly=(pts,end)=>{const s=pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");return `<polygon points="${s} ${end}" fill="#0007"/><polyline points="${s}" fill="none" stroke="#fff" stroke-width="1.6"/>`};
  const fi=Math.min(W*.9,(P.fi||0)*S.zoom),fo=Math.min(W*.9,(P.fo||0)*S.zoom);let svg="";
  if(fi>1)svg+=poly(curve(fi,P.fic||0,false),`${fi},0 0,0`);if(fo>1)svg+=poly(curve(fo,P.foc||0,true),`${W-fo},0 ${W},0`);
  d.innerHTML=`<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0;pointer-events:none;overflow:visible">${svg}</svg><i class="fh" data-s="in" style="left:${fi-8}px"></i><i class="fh" data-s="out" style="left:${W-fo-8}px"></i>`};
 render();
 el.__fdRender=render;
 if(!document.body.dataset.fdBound){document.body.dataset.fdBound="1";
  document.addEventListener("pointerdown",e=>{
   const hh=e.target&&e.target.closest?e.target.closest(".fh"):null;if(!hh)return;
   const el2=hh.closest(".clip");if(!el2)return;
   const c2=clipById(el2.dataset.id);if(!c2)return;
   e.stopPropagation();e.preventDefault();
   const P2=c2.p,inn=hh.dataset.s==="in",r=el2.getBoundingClientRect(),y0=e.clientY,c0=inn?(P2.fic||0):(P2.foc||0);
   const rd=el2.__fdRender||function(){};
   const mv=ev=>{const x=ev.clientX-r.left,len=inn?x/S.zoom:(r.width-x)/S.zoom,L=clamp(len,0,c2.dur*.9),cc=clamp(c0+(ev.clientY-y0)/60,-1,1);if(inn){P2.fi=L;P2.fic=cc}else{P2.fo=L;P2.foc=cc}rd();req()};
   const up=()=>{window.removeEventListener("pointermove",mv,true);window.removeEventListener("pointerup",up,true);S.dirty=true;try{insp()}catch(_){};try{startAudio()}catch(_){}};
   window.addEventListener("pointermove",mv,true);window.addEventListener("pointerup",up,true);
  },true)}
})}
{const _b=buildTL;buildTL=function(){_b();fadeDecor()}}
fadeDecor();

// ===== auto-cut: silence removal for audio clips (in-house, no library) =====
function silenceMap(c,thrDb,minSil){const b=bufferOf(c)||(c&&c._abuf0)||null;if(!b)return null;const d=b.getChannelData(0),sr=b.sampleRate,win=Math.round(sr*.02),n=Math.floor(d.length/win),thr=Math.pow(10,thrDb/20),loud=new Uint8Array(n);
 for(let i=0;i<n;i++){let s=0;for(let j=0;j<win;j+=4){const v=d[i*win+j];s+=v*v}loud[i]=Math.sqrt(s/(win/4))>thr?1:0}
 const segs=[];let i=0;while(i<n){if(loud[i]){let j=i;let gap=0,last=i;while(j<n){if(loud[j]){last=j;gap=0}else{gap++;if(gap*.02>=minSil)break}j++}segs.push([i*.02,(last+1)*.02]);i=last+1+gap}else i++}
 return segs}
function autoSilenceOne(c,thrDb,minSil,pad){const sp=c.p.speed||1;if(sp!==1)return null;const segs=silenceMap(c,thrDb,minSil);if(!segs)return null;
 const inOff=c.p.in||0,keep=segs.map(([s,e])=>[Math.max(0,s-pad),Math.min(c.dur+inOff,e+pad)]).filter(([s,e])=>e>inOff&&s<inOff+c.dur).map(([s,e])=>[Math.max(s,inOff),Math.min(e,inOff+c.dur)]);
 if(!keep.length)return null;const saved=c.dur-keep.reduce((x,[s,e])=>x+e-s,0);if(saved<.05)return null;
 let cur=c.start;const out=keep.map(([s,e])=>{const n={...c,p:{...c.p,in:s},id:S.uid++,start:cur,dur:e-s};cur+=e-s;return n});
 S.clips=S.clips.filter(x=>x!==c).concat(out);return {cuts:keep.length,saved,first:out[0],kept:cur-out[0].start}}
async function ensureMediaAudio(c){if(!c||c.type!=="media")return null;if(c._abuf0)return c._abuf0;if(c._abuf0===null)return null;
 const src=c.src||(c.el&&(c.el.currentSrc||c.el.src));if(!src){c._abuf0=null;return null}
 try{const ab=await (await fetch(src)).arrayBuffer();const b=await ac().decodeAudioData(ab);c._abuf0=b;return b}catch(e){c._abuf0=null;return null}}
async function autoSilence(c,thrDb,minSil,padMs,all){const pad=Math.max(0,(padMs==null?80:+padMs)/1000);
 if(!all&&c&&c.type==="media"&&!c._abuf0)await ensureMediaAudio(c);
 if((c.p&&c.p.speed||1)!==1&&!all)return toast("قص الصمت للصوت بسرعة 1x بس حاليا");
 if(!all&&!silenceMap(c,thrDb,minSil))return toast("الصوت لسه بيتحمل");
 snap();
 let targets=all?((S.clips||[]).filter(x=>x.type==="audio"||(x.type==="media"&&(x.abuf||x._abuf0||x.src)))):[c];
 if(all){for(const t of targets.slice()){if(t.type==="media"&&!t._abuf0)await ensureMediaAudio(t)}}
 targets=targets.filter(t=>t.type==="audio"||(t._abuf0||t.abuf));
 let cuts=0,saved=0,first=null,used=0;
 for(const t of targets.slice()){const r=autoSilenceOne(t,thrDb,minSil,pad);if(r){cuts+=r.cuts;saved+=r.saved;used++;first=first||r.first}}
 if(!used)return toast("مفيش صمت أطول من "+minSil+" ثانية");
 if(first)S.sel=first.id;
 buildTL();insp();req();
 toast("اتقص "+(all?(used+" كليب، "):"")+cuts+" مقطع، اتشال "+saved.toFixed(1)+" ثانية صمت")}

// ===== font folders manager (read in place, per-folder on/off, separate from bundled) =====
const FON=()=>{try{return JSON.parse(localStorage.montage_fon||"{}")}catch(e){return{}}};
async function ffScan(h,faces,depth=0){for await(const [name,e] of h.entries()){if(e.kind==="file"&&/\.(ttf|otf|woff2?)$/i.test(name)){try{const f=await e.getFile(),fam=name.replace(/\.\w+$/,"");const ff=new FontFace(fam,await f.arrayBuffer());await ff.load();faces.push({fam,ff})}catch(_){}}else if(e.kind==="directory"&&depth<3)await ffScan(e,faces,depth+1)}}
async function ffOn(f){if(!f.faces.length||!f.loaded){f.faces=[];await ffScan(f.handle,f.faces);f.loaded=true}f.faces.forEach(x=>{try{document.fonts.add(x.ff)}catch(_){}if(!S.fonts.includes(x.fam))S.fonts.push(x.fam)});f.on=true;const o=FON();o[f.key]=true;localStorage.montage_fon=JSON.stringify(o)}
function ffOff(f){f.faces.forEach(x=>{try{document.fonts.delete(x.ff)}catch(_){}if(!BUNDLED.includes(x.fam)&&!FFS.some(g=>g!==f&&g.on&&g.faces.some(y=>y.fam===x.fam)))S.fonts=S.fonts.filter(n=>n!==x.fam)});f.on=false;const o=FON();o[f.key]=false;localStorage.montage_fon=JSON.stringify(o)}
async function ffAdd(h){const key="fonts:"+h.name;let f=FFS.find(x=>x.key===key);if(!f){f={key,name:h.name,handle:h,faces:[],on:false,perm:true};FFS.push(f)}f.handle=h;await fdPut(key,h);await ffOn(f);toast("اتحمل "+f.faces.length+" خط من "+h.name+" (بيتقرأ من مكانه، مفيش نسخ)");insp();fontMgr()}
async function ffRestore(){try{if(!window.indexedDB||!window.showDirectoryPicker)return;const all=await fdAll(),on=FON();for(const [k,h] of all){if(!k.startsWith("fonts:"))continue;const f={key:k,name:h.name,handle:h,faces:[],on:false,perm:false};FFS.push(f);if((await h.queryPermission({mode:"read"}))==="granted"){f.perm=true;if(on[k]!==false)await ffOn(f)}}
  if(FFS.some(f=>!f.perm))toast("فيه فولدرات خطوط محتاجة تصريح: افتح 'مجلدات الخطوط'")}catch(e){}}
async function ffDel(f){const d=await FDB();await new Promise(r=>{const t=d.transaction("fd","readwrite");t.objectStore("fd").delete(f.key);t.oncomplete=r});if(f.on)ffOff(f);FFS.splice(FFS.indexOf(f),1)}
function fontMgr(){let o=document.getElementById("fmOv");if(!o){o=document.createElement("div");o.id="fmOv";o.style.cssText="position:fixed;inset:0;z-index:300;background:#000b;display:flex;align-items:center;justify-content:center;padding:14px";document.body.appendChild(o);o.onclick=e=>{if(e.target===o)o.remove()}}
 const can=!!window.showDirectoryPicker,native=!!window.AndroidApp||!!window.montageNative;
 o.innerHTML=`<div class="tcard" style="max-width:520px;width:100%;max-height:86vh;overflow:auto;direction:rtl"><h3>مجلدات الخطوط</h3>
 <p style="color:var(--mu);font-size:11px;line-height:1.7;margin:0 0 8px">الخطوط بتتقرأ من مكانها على جهازك ومش بتتنسخ جوه التطبيق، ومفصولة عن الخطوط المدمجة (${BUNDLED.length}). فعّل أو أوقف أي فولدر.</p>
 ${FFS.length?FFS.map((f,i)=>`<div class="fmrow" style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:14px;background:#0e1124;margin-bottom:6px;box-shadow:inset 0 2px 6px #000a"><div style="flex:1"><b>📁 ${f.name}</b><div style="font-size:11px;color:var(--mu)">${f.perm?(f.on?f.faces.length+" خط شغّال":"موقوف"):"محتاج تصريح"}</div></div>${f.perm?`<button data-i="${i}" data-a="t" class="${f.on?"pri":""}" style="border-radius:14px;min-width:64px">${f.on?"شغّال":"موقوف"}</button>`:`<button data-i="${i}" data-a="g" style="border-radius:14px">تصريح</button>`}<button data-i="${i}" data-a="d" title="إزالة" style="border-radius:14px">✕</button></div>`).join(""):`<div style="color:var(--mu);font-size:12px;padding:8px">لسه مفيش فولدرات.</div>`}
 <button class="pri" id="fmAdd" style="width:100%;margin-top:6px;border-radius:14px">+ إضافة فولدر خطوط</button>
 <p style="color:var(--mu);font-size:11px;line-height:1.7;margin:8px 0 0">${can?"المتصفح ده بيدعم يفتح الفولدر ويفتكره (Chrome/Edge على الكمبيوتر). ممكن يطلب منك التصريح تاني بعد إعادة التشغيل.":native?"نسخة التطبيق: بتتعامل مع الفولدر عن طريق التطبيق نفسه.":"المتصفح ده (غالبا أندرويد) مش بيسمح يفتك الفولدر: الخطوط بتتحمل للجلسة دي بس. على الأندرويد استخدم تطبيق الـAPK."}</p>
 <button id="fmX" style="margin-top:8px;width:100%;border-radius:14px">إغلاق</button></div>`;
 $("#fmX").onclick=()=>o.remove();$("#fmAdd").onclick=()=>pickFontFolder();
 o.querySelectorAll("[data-a]").forEach(b=>b.onclick=async()=>{const f=FFS[+b.dataset.i],ac=b.dataset.a;if(ac==="t"){f.on?ffOff(f):await ffOn(f)}else if(ac==="g"){try{if((await f.handle.requestPermission({mode:"read"}))==="granted"){f.perm=true;await ffOn(f)}}catch(_){}}else await ffDel(f);insp();fontMgr()})}

$("#bFonts").onclick=fontMgr;
try{$("#bPal").onclick=function(){window.openPalettes&&window.openPalettes()}}catch(e){}

// ===== FAST export (WebCodecs + mp4-muxer MIT), frame by frame, faster than real time =====
const FASTOK=!!(window.VideoEncoder&&window.VideoFrame&&window.AudioEncoder&&window.AudioData&&typeof Mp4Muxer!=="undefined");
function safeFileName(nm,ext){let v=String(nm||"").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"-").replace(/\s+/g," ").trim().replace(/^\.+|\.+$/g,"");
 if(!v)v="goby-mon";if(v.length>90)v=v.slice(0,90);return v+"."+ext}
function autoName(ext){const d=new Date(),p2=v=>String(v).padStart(2,"0");
 let base="goby-mon";try{if(window.S&&S.name)base=String(S.name).replace(/\.[a-z0-9]+$/i,"")}catch(e){}
 return safeFileName(base+"-"+d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+"-"+p2(d.getHours())+p2(d.getMinutes()),ext)}
function expLog(kind,msg){try{const a=JSON.parse(localStorage.getItem("goby.errlog")||"[]");
 a.unshift({t:new Date().toISOString(),kind:String(kind||"export"),msg:String(msg).slice(0,600)});
 localStorage.setItem("goby.errlog",JSON.stringify(a.slice(0,20)))}catch(e){}}
function expFail(e){
 const msg=String((e&&e.message)||e||"خطأ غير معروف");
 const det=["الوقت: "+new Date().toLocaleString("ar-EG"),"السبب: "+msg,
  "الدقة: "+S.w+"×"+S.h,"السرعة: "+FPS()+" fps","المدة: "+(S.dur||0).toFixed(2)+"ث",
  "الترميز: "+(S.vcodec||"avc"),"التسريع: "+(window.FASTOK?"مدعوم":"غير مدعوم"),
  "المقاطع: "+((S.clips||[]).length),"أنوية: "+(navigator.hardwareConcurrency||"?"),
  "رام: "+(navigator.deviceMemory||"?")+"جيجا"].join("\n");
 expLog("export",msg);
 try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.err){EXPUI.errTxt.textContent=det;EXPUI.err.dataset.det=det;EXPUI.err.classList.remove("hide");EXPUI.err.style.display="block";
  expBarSet(null);EXPUI.st.textContent="فشل ✖";EXPUI.el.classList.remove("hide")}}catch(_){}
 try{console.error("[EXPORT]",msg)}catch(_){}
 return det}
async function deliverBlob(blob,ext){if(window.__testHook)return window.__testHook(blob,ext);
 if(window.__exSaveHandle){const h=window.__exSaveHandle;try{const w=await h.createWritable();await w.write(blob);await w.close();window.__lastFileName=h.name;try{window.__lastBlobURL=URL.createObjectURL(blob)}catch(_){}toast("اتحفظ: "+h.name);return}catch(e){try{console.warn("saveHandle",e)}catch(_){}toast("مقدرتش أكتب في المكان اللي اخترته — الملف هينزل في التنزيلات")}}
 if(window.AndroidApp){const nm="montage-"+Date.now()+"."+ext;if(AndroidApp.beginSave(nm,blob.type)){const CH=3*1024*512;for(let o=0;o<blob.size;o+=CH){const b64=await new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result.split(",")[1]);fr.readAsDataURL(blob.slice(o,o+CH))});AndroidApp.appendChunk(b64)}toast("اتحفظ: "+AndroidApp.finishSave())}}
 else if(window.montageNative&&window.montageNative.saveBlob){
  const nm=autoName(ext);
  try{const r=await window.montageNative.saveBlob(nm,await blob.arrayBuffer());
   if(r&&r.ok){toast("اتحفظ: "+r.path)}else{toast("اتلغى الحفظ — الملف ماتحفظش")}
  }catch(e){const m=String((e&&e.message)||e);expLog("save",m);
   throw new Error("مش قادر يحفظ الملف على الجهاز ("+m+") — جرّب اسم تاني أو مجلد تاني")}
 }
 else{const u=URL.createObjectURL(blob),l=document.createElement("a");l.href=u;const _nm=(typeof autoName==="function"?autoName(ext):("video."+ext));l.download=_nm;l.click();window.__lastFileName=_nm;window.__lastBlobURL=u}}
async function pickVpCodec(w,h,fps){for(const c of ["vp09.00.10.08","vp09.00.31.08","vp8"]){try{const s=await VideoEncoder.isConfigSupported({codec:c,width:w,height:h,bitrate:8e6,framerate:fps});if(s.supported){VCHW=false;VCHWN="مشفّر برمجي (VP9)";window.__ENCINFO={codec:c,hw:"software",hwName:VCHWN,tries:[c+":ok"]};try{console.log("[enc] VP9",c,VCHWN)}catch(e){};return c}}catch(e){}}return null}
const VC_CODECS={avc:["avc1.640034","avc1.640028","avc1.4d0028","avc1.42001f"],
 hevc:["hvc1.1.6.L123.B0","hvc1.1.6.L120.B0","hvc1.1.6.L93.B0","hev1.1.6.L93.B0"],
 av1:["av01.0.09M.08","av01.0.08M.08","av01.0.05M.08","av01.0.04M.08"]};
const VC_NAMES={avc:"H.264",hevc:"H.265/HEVC",av1:"AV1"};
let VCHW=false,VCHWN="";
/* ترتيب مسار الترميز بيتحدد من تاب «الأداء» في الإعدادات: تلقائي / أقصى عتاد / برمجي فقط */
function hwOrder(){try{var m=(window.PERF&&window.PERF.gpuMode)?window.PERF.gpuMode():"auto";if(m==="max")return["prefer-hardware"];if(m==="off")return["prefer-software","no-preference"]}catch(e){}return["prefer-hardware","no-preference"]}
/* فحص حقيقي للمشفّر: isConfigSupported ممكن يقول «مدعوم» والهاردوير يفشل وقت الترميز،
 فبنجرّب فريم واحد فعلي قبل ما نعتمد عليه، ولو فشل بننزل على المسار البرمجي. */
async function probeEnc(codec,W,H,fps,bitrate,hw){
 try{
  var ok=0,fail=null;
  var ve=new VideoEncoder({output:function(){ok=1},error:function(e){fail=e}});
  ve.configure({codec:codec,width:W,height:H,bitrate:bitrate||8e6,framerate:fps,hardwareAcceleration:hw});
  var cv=document.createElement("canvas");cv.width=W;cv.height=H;
  var cx=cv.getContext("2d");cx.fillStyle="#000";cx.fillRect(0,0,W,H);
  var vf=new VideoFrame(cv,{timestamp:0});
  ve.encode(vf,{keyFrame:true});vf.close();
  await ve.flush();
  try{ve.close()}catch(e){}
  return !!ok&&!fail;
 }catch(e){return false}
}
async function pickCodecKind(kind,w,h,fps,bitrate){const L=VC_CODECS[kind]||VC_CODECS.avc;
 var tries=[];
 for(const hw of hwOrder())for(const c of L){try{
  const s=await VideoEncoder.isConfigSupported({codec:c,width:w,height:h,bitrate:bitrate||8e6,framerate:fps,hardwareAcceleration:hw});
  if(!s.supported){tries.push(c+"/"+hw+":unsupported");continue}
  if(hw==="prefer-hardware"){const pr=await probeEnc(c,w,h,fps,bitrate||8e6,hw);tries.push(c+"/"+hw+(pr?":ok":":probe-failed"));if(!pr)continue}
  else tries.push(c+"/"+hw+":ok");
  VCHW=hw==="prefer-hardware";VCHWN=VCHW?"مشفّر الجهاز (هاردوير)":"مشفّر برمجي";
  window.__ENCINFO={kind:kind,codec:c,hw:hw,hwName:VCHWN,tries:tries};
  try{console.log("[enc]",(VC_NAMES[kind]||kind),c,hw,"=>",VCHWN,"|",tries.join(" , "))}catch(e){}
  return c}catch(e){tries.push(c+"/"+hw+":err")}}
 VCHW=false;VCHWN="مشفّر برمجي";window.__ENCINFO={kind:kind,codec:null,hw:"none",hwName:VCHWN,tries:tries};
 try{console.log("[enc] no encoder for",kind,"|",tries.join(" , "))}catch(e){}
 return null}
async function pickCodec(w,h,fps){return pickCodecKind("avc",w,h,fps)}
/* كاش لصوت المصدر: قبل كده كل كليب كان بيفك صوت الملف من أول وجديد، فمشروع فيه ٣ مقاطع
   من نفس فيديو 1080p طويل كان بيفك ٣ نسخ من نفس الـAudioBuffer في الذاكرة (مئات الميجا) → كراش التصدير. */
window.__audCache=window.__audCache||new Map();
function _audKey(c){try{if(c.file&&c.file.name)return "f:"+c.file.name+":"+c.file.size;const u=(c.el&&(c.el.currentSrc||c.el.src))||c.src||"";return "u:"+u}catch(e){return "x:"+c.id}}
async function ensureClipAudio(){const pend=S.clips.filter(c=>(c.type==="media"&&!c.abuf&&!c.noAud&&(c.file||c.src||c.el))||(c.type==="audio"&&!c.buf&&!c.synth&&(c.file||c.src)));
 for(const c of pend){try{
   const key=_audKey(c);let _dec=window.__audCache.get(key);
   if(!_dec){const f=c.file||null;const raw=f?await f.arrayBuffer():await (await fetch((c.el&&(c.el.currentSrc||c.el.src))||c.src)).arrayBuffer();_dec=await ac().decodeAudioData(raw);window.__audCache.set(key,_dec)}
   if(c.type==="audio"){c.buf=_dec;if(!c.dur||c.dur>_dec.duration)c.dur=Math.min(_dec.duration,c.dur||_dec.duration)}else c.abuf=_dec
  }catch(e){c.noAud=true}}
 return pend.length}
async function renderAudioOffline(dur,sr,off){off=off||0;try{await ensureClipAudio()}catch(e){}
 const n=Math.max(1,Math.ceil(dur*sr)),oc=new OfflineAudioContext(2,n,sr);let any=false;
 const master=oc.createGain();master.gain.value=(S.master==null?1:Math.max(0,Math.min(2,S.master)));master.connect(oc.destination);
 const anySolo=S.tracks.some(t=>t.solo);
 /* أصوات أدوات الاستوديو (زي «وش بيتكلم»): كل أداة بتقدّم audioTrack(params) بنفسها */
 const stBuf=new Map();
 for(const c of S.clips){
  if(c.type!=="studio"||!c.st||!c.st.tool)continue;
  try{const tl2=(window.STC&&STC.get)?STC.get(c.st.tool):null;
   if(tl2&&typeof tl2.audioTrack==="function"){const b2=await tl2.audioTrack(c.st.params||{});if(b2&&b2.length)stBuf.set(c.id,b2)}
  }catch(e){}
 }
 for(const c of S.clips){const isVid=c.type==="media"&&c.abuf&&!c.p.mute,isStu=c.type==="studio"&&stBuf.has(c.id);if(c.type!=="audio"&&!isVid&&!isStu)continue;
  const _tr=S.tracks.find(t=>t.id===c.track);if(_tr&&(_tr.mute||(anySolo&&!_tr.solo)))continue;const b=c.type==="audio"?bufferOf(c):(isStu?stBuf.get(c.id):c.abuf);if(!b)continue;any=true;const s=oc.createBufferSource();s.buffer=b;s.playbackRate.value=c.p.speed||1;const g=oc.createGain();const vol=(c.p.vol??(c.type==="audio"?.5:1))*(c.p.gain??1)*((c.st&&c.st.params&&c.st.params.gain)||1);g.gain.value=vol;
  const sp0=c.p.speed||1,st=c.start-off,skip=Math.max(0,-st),when=Math.max(0,st);
  if(when>=dur)continue;const len=Math.min(c.dur*sp0-skip,dur-when);if(len<=0)continue;
  if(c.p.fi||c.p.fo||(c.p.autos&&c.p.autos.length)){const N=Math.min(800,Math.max(8,Math.round(c.dur*40))),cv2=new Float32Array(N);for(let q=0;q<N;q++){const _tt=c.dur*q/(N-1);cv2[q]=vol*fadeG(c,_tt)*(typeof autoG==="function"?autoG(c,_tt):1)}try{g.gain.setValueCurveAtTime(cv2,when,Math.max(.05,Math.min(c.dur,dur-when)))}catch(e){}}
  s.connect(g);if(c.p.pan){const _p=oc.createStereoPanner();_p.pan.value=Math.max(-1,Math.min(1,c.p.pan));g.connect(_p);_p.connect(master)}else g.connect(master);s.start(when,(c.p.in||0)*sp0+skip,Math.max(.01,len))}
 if(!any){try{oc.close().catch(function(){})}catch(_){}return null}
 const out=await oc.startRendering();
 if(S.limit!==false){for(let ch=0;ch<out.numberOfChannels;ch++){const d=out.getChannelData(ch);const th=0.97;for(let i=0;i<d.length;i++){const v=d[i],av=v<0?-v:v;if(av>th){const k=th+(1-th)*Math.tanh((av-th)/0.03);d[i]=v<0?-k:k}}}}
 try{oc.close().catch(function(){})}catch(_){}
 return out}
/* الكتابة على القرص بالتدريج: بدل ما الملف كله يتجمع في الرام، mp4-muxer بيكتب
   على ملف مؤقت في تخزين المتصفح (OPFS) وبعدين بنسلّمه كـFile من القرص —
   ده اللي بيمنع الـOOM في المشاريع الطويلة. لو OPFS مش متاح بنرجع للطريقة القديمة. */
/* مهلة على كل خطوة من خطوات تجهيز ملف الحفظ: لو الـOPFS علّق (بيحصل على أجهزة/متصفحات
   معينة) التصدير كان بيقف عند «تجهيز جلسة الحفظ» للأبد من غير أي رسالة. دلوقتي بنكمل بتنزيل عادي. */
function _exT(p,ms,label){
 return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout:"+(label||"disk"))),ms||3000))]);
}
async function exDiskTarget(ext,signal){
 const aborted=()=>!!(signal&&signal.aborted);
 try{
  if(aborted())return null;
  if(window.__exSaveHandle&&window.__exSaveHandle.createWritable&&window.Mp4Muxer&&Mp4Muxer.FileSystemWritableFileStreamTarget){
   const fws=await _exT(window.__exSaveHandle.createWritable(),3000,'writable2');
   if(aborted()){try{await fws.abort()}catch(_){};return null}
   const cnt={n:0};
   const ts=new TransformStream({transform(ch,ctrl){try{cnt.n+=(ch&&ch.byteLength)||0}catch(_){};ctrl.enqueue(ch)}});
   const pipe=ts.readable.pipeTo(fws);
   return {target:new Mp4Muxer.FileSystemWritableFileStreamTarget(ts.writable),name:window.__exSaveHandle.name,direct:true,
     done:async()=>{try{await ts.writable.close()}catch(_){};try{await pipe}catch(_){};const f=await window.__exSaveHandle.getFile();return f}};
  }
  if(!(navigator.storage&&navigator.storage.getDirectory))return null;
  if(!(window.Mp4Muxer&&Mp4Muxer.FileSystemWritableFileStreamTarget))return null;
  const root=await _exT(navigator.storage.getDirectory(),2500,'opfs');
  try{await _exT((async()=>{for await(const [nm,h] of root.entries()){if(/^goby-exp-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}})(),2000,'clean')}catch(_){}
  const nm="goby-exp-"+Date.now()+"."+ext;
  const fh=await _exT(root.getFileHandle(nm,{create:true}),2500,'handle');
  const ws=await _exT(fh.createWritable(),3000,'writable');
  if(aborted()){try{await ws.abort()}catch(_){};try{await root.removeEntry(nm)}catch(_){};return null}
  return {target:new Mp4Muxer.FileSystemWritableFileStreamTarget(ws),name:nm,signal,
    done:async()=>{await ws.close();const f=await fh.getFile();return f}};
 }catch(e){try{console.warn("exDiskTarget",e)}catch(_){}return null}
}
/* طابور تصدير: كان أي طلب تصدير تاني بيبدأ فورًا وبيتخانق مع الأول على المعالج
   (وكان ممكن يطلع ملفين ناقصين). دلوقتي طلب واحد بيشتغل والباقي بيستنى دوره،
   والطلب المتطابق لنفس التصدير بيتجاهل بدل ما يتنفّذ مرتين. */
let EXPQ=[],EXPSIG=null;
function expSig(o){o=o||{};return [o.container||"mp4",o.vc||S.vcodec||"avc",o.mul||100,o.t0||0,(o.t1==null?S.dur:o.t1)].join("|")}
async function fastExport(o){
 /* الخطوط لازم تكون محمّلة قبل أول فريم: القياس بياخد عرض البديل والرسم بيطلع بالخط
    الحقيقي، فالكلمات كانت بتتراكب في التصدير (اتشافت في فريم «افتكاسات» آخر الوثائقي). */
 try{ if(document.fonts&&document.fonts.ready) await document.fonts.ready }catch(e){}
 try{ await document.fonts.load('900 40px "Cairo Black"') }catch(e){}
 const sig=expSig(o);
 if(window.__EXPORTING||EXPQ.length){
  if(sig===EXPSIG){try{toast("نفس التصدير شغال بالفعل — مش هيتكرر")}catch(e){};return false}
  try{toast("فيه تصدير شغال — طلبك اتحط في الطابور")}catch(e){}
  await new Promise(r=>{EXPQ.push(r);const t=setInterval(()=>{if(!window.__EXPORTING&&EXPQ[0]===r){clearInterval(t);EXPQ.shift();r()}},400)});
 }
 window.__EXPORTING=1;EXPSIG=sig;
 try{return await fastExport0(o)}
 finally{window.__EXPORTING=0;EXPSIG=null;req()}
}
let EXPSESS=null,EXPPAUSED=null;
function expHasPaused(){return !!(EXPPAUSED||(EXPSESS&&EXPSESS.paused&&!EXPSESS.done))}
function expSameNorm(a,b){return !!a&&!!b&&a.mul===b.mul&&a.container===b.container&&(a.vc||"avc")===(b.vc||"avc")&&Math.abs(a.t0-b.t0)<1e-6&&Math.abs(a.t1-b.t1)<1e-6}
async function fastExport0(o){
 try{if(window.STCLIP)STCLIP.pq=1}catch(e){}
 o=o||{};
 const norm={mul:o.mul||100,container:o.container||"mp4",vc:o.vc||S.vcodec||"avc",t0:o.t0||0,t1:o.t1==null?S.dur:o.t1};
 /* فيه تصدير متوقف محفوظ بنفس الإعدادات؟ نكمّل من نفس الفريم */
 if(EXPPAUSED&&expSameNorm(EXPPAUSED.norm,norm)){try{if(await EXPS.has()){EXPPAUSED=null;return await expResume()}}catch(e){}}
 /* بعد إعادة تحميل الصفحة مفيش جلسة في الرام: نشوف المحفوظ على الجهاز */
if(!EXPPAUSED){try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: قراءة جلسة تصدير محفوظة";window.__EXPSTAGE="EXPS.load";
  const rec=await Promise.race([EXPS.load(),new Promise(r=>setTimeout(()=>r(null),6000))]);
  if(rec&&rec.params&&rec.i>0&&rec.i<rec.params.total){
   const pn={mul:rec.params.mul,container:rec.params.isW?"webm":"mp4",vc:rec.params.vc||"avc",t0:rec.params.t0,t1:rec.params.t1};
   if(expSameNorm(pn,norm))return await expResume()}}catch(e){}}
 if(EXPSESS&&!EXPSESS.done){try{EXPSESS.ve.close()}catch(e){}}
 EXPSESS=null;EXPPAUSED=null;
try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: تفريغ جلسة قديمة";window.__EXPSTAGE="EXPS.clear";
  await Promise.race([EXPS.clear(),new Promise(r=>setTimeout(r,6000))])}catch(e){}
 /* حارس: لو التهيئة (expStart) واقفة من غير أي تقدّم، نطلع رسالة واضحة بدل وقفة ساكتة */
 const __st0=performance.now();
 const __wd=setTimeout(()=>{try{
   if(performance.now()-__st0<18000)return;
   const b=document.getElementById("exSt");
   /* لو فيه سؤال مفتوح قبل التصدير (زي «آخر المشروع فاضي») التصدير مستني إجابتك — مش واقف */
   if(document.getElementById("egB0")){if(b)b.textContent="التصدير مستني إجابتك على سؤال قبل البدء — اختار من النافذة اللي فوق";return}
   if(b)b.textContent="التصدير واقف في التهيئة من أكتر من ١٨ ثانية — مفيش تقدّم. اضغط «إلغاء» وجرب: تصدير أقصر، أو استبدال الفيديو بملف أصغر، أو إعادة تحميل الصفحة.";
   try{toast("التصدير واقف في التهيئة — شوف رسالة نافذة التصدير")}catch(e){}
   window.__EXPSTALL=1;
 }catch(e){}},18000);
 let __ses=null;
try{__ses=await Promise.race([expStart(norm),new Promise(r=>setTimeout(()=>r("__stall"),45000))])}finally{clearTimeout(__wd)} console.log('[EXP] after expStart');
 if(__ses==="__stall"){window.__EXPSTALL=1;const b=document.getElementById("exSt");if(b)b.textContent="التصدير ما قدرش يبدأ (تهيئة طويلة) — اتلغى. جرّب مشروع أقصر أو ملف أصغر.";throw new Error("export start timeout")}
 EXPSESS=__ses;if(!EXPSESS)return false;
 return await expRun(EXPSESS);
}
/* ===== فحص قبل التصدير (preflight) — ميديا ناقصة/تالفة، خطوط مش مدمجة، كوديك ===== */
window.gmPreflight=async function(){
 const probs=[],fonts=new Set(((window.GMFONTS)||[]).map(f=>f.n));
 (S.clips||[]).forEach(function(c,i){
  if(c.type==="media"){
   const src=c.el&&(c.el.currentSrc||c.el.src);
   if(!c.file&&!src&&!c.seq)probs.push({t:"media-missing",block:true,id:c.id,label:"مقطع "+(i+1)+" («"+(c.mediaName||c.name||"بدون اسم")+"») — الملف مش موجود",fix:"relink"});
   else if(c.el&&c.el.tagName==="VIDEO"&&!c.seq&&!(c.el.duration>0))probs.push({t:"media-broken",block:true,id:c.id,label:"مقطع "+(i+1)+" («"+(c.mediaName||c.name||"بدون اسم")+"») — الملف تالف أو مش بيتقرأ",fix:"relink"});
  }
  if(c.type==="text"&&c.p&&c.p.font&&!fonts.has(c.p.font))probs.push({t:"font-missing",block:false,id:c.id,label:"خط «"+c.p.font+"» مش مدمج — هيتستبدل بـCairo في التصدير",fix:"none"});
 });
 let codecOk=true;
 try{const r=await VideoEncoder.isConfigSupported({codec:"avc1.640028",width:S.w,height:S.h,bitrate:6e6,framerate:FPS()});codecOk=!!r.supported}catch(e){codecOk=false}
 if(!codecOk)probs.push({t:"codec",block:false,label:"ترميز H.264 مش مدعوم على الجهاز — هيتم الترميز بمشفّر بديل",fix:"none"});
 return {problems:probs,codecOk};
};
window.gmRelink=function(id,f){
 const c=(S.clips||[]).filter(function(x){return x.id===id})[0];if(!c||!f)return false;
 try{const url=URL.createObjectURL(f);c.file=f;c.mediaName=f.name;c.mediaMissing=false;
  if(String(f.type||"").indexOf("image/")===0){const im=new Image();im.src=url;c.el=im}
  else{const v=document.createElement("video");v.src=url;v.muted=true;v.playsInline=true;c.el=v}
  try{buildTL()}catch(e){}try{req()}catch(e){}return true}catch(e){return false}
};
window.gmPreflightDialog=function(pf){
 return new Promise(function(res){
  const o=document.createElement("div");o.id="pfOv";
  o.style.cssText="position:fixed;inset:0;z-index:9502;background:#000c;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl";
  const rows=pf.problems.map(function(p){
   return '<div style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #ffffff14"><span style="flex:1;font-size:12.5px;color:#e8eefc">'+p.label+'</span>'+(p.fix==="relink"?'<button data-rel="'+p.id+'" style="padding:4px 9px;border-radius:8px;background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;font-size:11px;cursor:pointer">اختار ملف بديل</button>':'')+'</div>';
  }).join("");
  o.innerHTML='<div style="width:min(560px,96vw);max-height:86vh;overflow:auto;background:linear-gradient(160deg,#252c52,#141a2e);border:1px solid #ffffff26;border-radius:18px;padding:14px;box-shadow:0 24px 60px #000c"><div style="display:flex;gap:8px;align-items:center"><b style="color:#fff;font-size:15px">فحص قبل التصدير</b><span style="font-size:11px;color:#93a3c4">'+pf.problems.length+' مشكلة</span></div><div style="margin:8px 0">'+rows+'</div><div style="display:flex;gap:8px;margin-top:10px"><button id="pfGo" style="flex:1;padding:9px;border-radius:10px;background:#2aa866;border:1px solid #2aa866;color:#07230f;font-weight:800;cursor:pointer">كمّل التصدير برضه</button><button id="pfNo" style="flex:0 0 auto;padding:9px 12px;border-radius:10px;background:#0f1420;border:1px solid #ffffff22;color:#cbd6ea;cursor:pointer">رجوع</button></div></div>';
  document.body.appendChild(o);
  o.querySelectorAll("[data-rel]").forEach(function(b){b.onclick=function(){const inp=document.createElement("input");inp.type="file";inp.accept="video/*,audio/*,image/*";inp.onchange=function(){const f=inp.files&&inp.files[0];if(f&&window.gmRelink(b.dataset.rel,f)){b.textContent="اتغيّر ✓";b.disabled=true}};inp.click()}});
  o.querySelector("#pfGo").onclick=function(){o.remove();res(true)};
  o.querySelector("#pfNo").onclick=function(){o.remove();res(false)};
 });
};

async function expStart(norm){
 /* حفظ الفريمات المضغوطة أثناء التصدير: ده أساس الاستكمال بعد القطع.
   العلم ده كان بيتقرأ في الكود وماكانش بيتحط في أي مكان، فالجلسة كانت بتتحفظ
   برقم فريم من غير أي فريمات — يعني استكمال مستحيل. */
 if(window.EXPSAVE==null)window.EXPSAVE=1;
 /* النسبة بتقلّل الأبعاد مش الفريمات: كانت بتضرب الـfps فتصدير 50% يطلع 15 fps بدل 30
    وبنفس المقاس 1080×1920. دلوقتي الأبعاد بتتقلّل والـfps يفضل زي المشروع. */
 const mul=Math.max(10,Math.min(100,+norm.mul||100)),fps=Math.max(1,Math.round(FPS())),
       W=Math.max(2,Math.round(S.w*mul/100)&~1),H=Math.max(2,Math.round(S.h*mul/100)&~1);
 const t0=Math.max(0,Math.min(norm.t0,S.dur)),t1=Math.min(S.dur,Math.max(t0+0.05,norm.t1)),ED=t1-t0;
 const total=Math.max(1,Math.floor(ED*fps));pause();
 const isW=norm.container==="webm";
 const vc=isW?"vp9":(norm.vc||"avc");
 /* مراحل التهيئة بتتكتب في نافذة التصدير: عشان لما يحصل تعليق نعرف المرحلة بالاسم مش بالتخمين */
 const __stg=(s)=>{try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: "+s;window.__EXPSTAGE=s}catch(e){}};
 __stg("اختيار المشفّر");
try{const b=document.getElementById("exSt");if(b)b.textContent="تهيئة: فحص دعم الترميز على الجهاز";window.__EXPSTAGE="فحص دعم الترميز"}catch(e){}
 const codec=isW?await pickVpCodec(W,H,fps):await pickCodecKind(vc,W,H,fps,Math.round((S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1)));
 if(!codec){toast("الجهاز/المتصفح مش بيدعم ترميز "+((VC_NAMES[vc]||vc))+" — اختار ترميز تاني من قائمة التصدير");return null}
 /* نقول للمستخدم بصراحة إيه اللي بيترمّز بيه، مش بس بعد ما التصدير يخلص */
 try{expProg("الترميز: "+(VCHWN||"—"))}catch(e){}
 __stg("اختيار ترميز الصوت");const SR=48000;let acodec=null;
 /* نستنى كل أدوات الاستوديو تخلص تجهيزها (تتبع الوش مثلاً) قبل أول فريم، عشان التصدير ميطبعش شاشة انتظار */
 try{const b0=$("#bExp");if(b0)b0.textContent="تجهيز الأدوات…"}catch(e){}
 for(const c0 of S.clips){
  if(c0.type!=="studio"||!c0.st||!c0.st.tool)continue;
  try{const t3=(window.STC&&STC.get)?STC.get(c0.st.tool):null;if(t3&&typeof t3.primeOne==="function")await t3.primeOne(c0.st.params||{},0)}catch(e){}
 }
 /* لازم نفك صوت الفيديو قبل ما نقرر إن فيه صوت: قبل كده الشرط كان بيسأل عن c.abuf
    وهو لسه ما اتفكش، فالنتيجة كانت دايماً «مفيش صوت» والمسار السريع بيطلع من غير صوت. */
 __stg("فك صوت المصادر");try{await ensureClipAudio()}catch(e){}
 const hasAudio=S.clips.some(c=>{
  if(c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute))return true;
  if(c.type==="studio"&&c.st&&c.st.tool){try{const t2=(window.STC&&STC.get)?STC.get(c.st.tool):null;return !!(t2&&typeof t2.audioTrack==="function")}catch(e){return false}}
  return false;
 });
 if(hasAudio)for(const [cn,ms] of (isW?[["opus","opus"]]:[["mp4a.40.2","aac"],["opus","opus"]])){try{if((await AudioEncoder.isConfigSupported({codec:cn,sampleRate:SR,numberOfChannels:2,bitrate:128000})).supported){acodec=[cn,ms];break}}catch(e){}}
 const mv=isW?{codec:codec.startsWith("vp09")?"V_VP9":"V_VP8",width:W,height:H,frameRate:fps}:{codec:(vc==="hevc"?"hevc":vc==="av1"?"av1":"avc"),width:W,height:H};
 const audioFallback=!isW&&!!acodec&&acodec[0]==="opus";
 const ma=acodec?{codec:isW?"A_OPUS":acodec[1],numberOfChannels:2,sampleRate:SR}:null;
 /* الهدف على القرص أول: الملف كله في الرام كان بيوقّع التصدير على المشاريع الكبيرة.
    لو مفيش هدف قرص، بنكتب MP4 مجزّأ (fragmented) بدل fastStart في الرام —
    يعني مفيش نسخة تانية للملف كله في الذاكرة، والملف يفضل صالح. */
 const dskT=isW?null:await exDiskTarget("mp4");
 const muxer=isW
   ?new WebMMuxer.Muxer({target:new WebMMuxer.ArrayBufferTarget(),video:mv,...(ma?{audio:ma}:{})})
   :new Mp4Muxer.Muxer({target:(dskT?dskT.target:new Mp4Muxer.ArrayBufferTarget()),video:mv,...(ma?{audio:ma}:{}),
     fastStart:(dskT?false:"fragmented")});
 try{ if(window.EXPLOGPUSH) EXPLOGPUSH(dskT?"الكتابة على القرص مباشرة ("+dskT.name+")":"كتابة في الرام بنمط مجزّأ (مفيش هدف قرص)", dskT?"ok":"warn") }catch(e){}
 const bitrate=Math.round((S.w*S.h>1.5e6?10e6:6e6)*(window.QBR||1));
 const X={norm,mul,fps,W,H,t0,t1,ED,total,SR,isW,codec,acodec,audioFallback,muxer,dsk:dskT,i:0,TD:0,err:null,t00:performance.now(),paused:false,done:false,bitrate,mv,ma};
 try{X.mb=await mbPrep();if(X.mb)try{expProg("تسريع: فك مباشر بـmediabunny ("+X.mb.size+" مقطع)")}catch(e){}}catch(e){}
 X.ec=document.createElement("canvas");X.ec.width=W;X.ec.height=H;X.ex=X.ec.getContext("2d");
 X.ve=new VideoEncoder({output:(ch,m)=>{muxer.addVideoChunk(ch,m);if(window.EXPSAVE)try{EXPS.add(ch,m)}catch(e){}},error:e=>X.err=e});
 X.ve.configure({codec,width:W,height:H,bitrate,framerate:fps,hardwareAcceleration:VCHW?"prefer-hardware":"no-preference"});
 __stg("تجهيز جلسة الحفظ");try{await Promise.race([EXPS.begin({mul,fps,W,H,t0,t1,total,SR,isW,codec,acodec,bitrate,mv,ma,vc}),new Promise(r=>setTimeout(r,3000))])}catch(e){}
 S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO").forEach(c=>{try{c.el.pause()}catch(e){}});
 return X;
}
/* ===== فك الفيديو بـmediabunny بدل seek عنصر <video> =====
   القياس: 15.2 مللي/فريم مقابل 208 مللي في مسار seek. لو المكتبة مش موجودة أو فشلت، بنرجع للمسار القديم. */
async function mbPrep(){
 try{
  /* mediabunny 765KB — بنحمّله هنا أول ما نصدّر فعلاً، مش مع إقلاع البرنامج */
  if(!window.MB&&window.MBload){try{await window.MBload()}catch(e){}}
  if(!window.MB||!window.MB.Input||!window.MB.CanvasSink)return null;
  const map=new Map();
  for(const c of S.clips){
   if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
   let blob=c.file;
   if(!blob){const u=c.el.currentSrc||c.el.src;if(!u)continue;blob=await (await fetch(u)).blob()}
   const input=new window.MB.Input({source:new window.MB.BlobSource(blob),formats:window.MB.ALL_FORMATS});
   const track=await input.getPrimaryVideoTrack();
   if(!track)continue;
   const sink=new window.MB.CanvasSink(track);
   const from=Math.max(0,(c.p&&c.p.in)||0),to=from+Math.max(.1,c.dur||5);
   map.set(c.id,{input,track,sink,it:sink.canvases(from,to),last:null});
  }
  return map.size?map:null;
 }catch(e){try{console.warn("mbPrep failed",e)}catch(_){}return null}
}
async function expRun(X){
 const b=$("#bExp"),fps=X.fps,W=X.W,H=X.H,t0=X.t0,total=X.total;
 X.paused=false;window.__EXPPAUSE=false;window.__EXPCANCEL=false;if(!X.t00)X.t00=performance.now();expBarSet(0);
 const vids=()=>S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO");
 for(;X.i<total;X.i++){
  const __now=performance.now();
  if(X.__li!==X.i){X.__li=X.i;X.__lt=__now}
  else if(__now-(X.__lt||__now)>45000)throw new Error("التصدير واقف من غير تقدّم عند فريم "+(X.i+1)+" من "+total+" — غالبًا الذاكرة أو الترميز على الجهاز ده. جرّب تقليل جودة التصدير أو مدة أقصر");
  if(window.__EXPCANCEL){window.__EXPCANCEL=false;try{await X.ve.flush()}catch(e){};try{X.ve.close()}catch(e){};X.done=true;expBarSet(null);expProg("اتلغى التصدير — مفيش ملف اتحفظ");return}
  if(window.__EXPPAUSE){X.paused=true;window.__EXPPAUSE=false;b.textContent="تصدير فيديو";
   try{await X.ve.flush()}catch(e){}
   try{await EXPS.flush();await EXPS.setI(X.i)}catch(e){}
   try{X.ve.close()}catch(e){}
   X.done=true;EXPPAUSED={norm:X.norm,i:X.i,total:X.total};
   expProg("⏸ وقف عند فريم "+(X.i+1)+" / "+total+" — محفوظ على الجهاز: «ابدأ التصدير» يكمّل من نفس الفريم حتى بعد إعادة تحميل الصفحة");return "paused"}
  /* نقطة استرجاع كل ثانية: قبل كده مكان الفريم كان بيتحفظ بس عند الوقف اليدوي،
     فقفل التاب أو انهيار المتصفح كان بيضيّع الجلسة كلها والتصدير يبدأ من الأول.
     دلوقتي بنحفظ رقم الفريم والفريمات المضغوطة كل ثانية، فالاستكمال يشتغل بعد reload. */
  if(!X.__ckBusy&&(!X.__ckT||__now-X.__ckT>1000)){X.__ckT=__now;X.__ckBusy=1;
   (async()=>{try{await EXPS.flush();await EXPS.setI(X.i)}catch(e){}finally{X.__ckBusy=0}})()}
  const i=X.i,t=t0+i/fps;S.t=t;
  let kf=(i%(fps*2)===0);if(X.forceKey){kf=true;X.forceKey=false}
  const __swapped=[];
  for(const c of vids()){if(t<c.start||t>=c.start+c.dur)continue;const v=c.el,sp=c.p.speed||1,want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-(t-c.start))*sp:(t-c.start)*sp+(c.p.in||0);
   if(X.mb&&X.mb.get(c.id)){
    try{const st=X.mb.get(c.id);
     while((!st.last||st.last.timestamp<want-0.001)){const n=await st.it.next();if(n.done)break;st.last=n.value}
     if(st.last&&st.last.canvas){__swapped.push([c,v]);c.el=st.last.canvas;continue}
    }catch(e){}
   }
   /* أول فريم (i===0): العنصر بيكون عند 0 من غير فريم مفكوك، فالرسم بيطلع أسود. بنستنى
      loadeddata وبعدها بنعمل seek قسري 1 مللي عشان الفريم يتفكّ فعلاً قبل draw. */
   if(i===0&&v.readyState<2){await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("loadeddata",f);r()}};v.addEventListener("loadeddata",f);setTimeout(f,1500)})}
   if(Math.abs(v.currentTime-want)>.001||(i===0&&v.currentTime<.001)){await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=want+((i===0&&want<.001)?1e-3:0);setTimeout(f,1500)})}}
  if(window.STC_CARD_PRIME){await window.STC_CARD_PRIME(t)}
  /* فريم مقاوم للفشل: بنحاول 3 مرات بتأخير متزايد، ولو فشل برضه بنتخطاه ونسجّله
     بدل ما التصدير كله يقع. الفريم المتخطّى بيتسجل في __EXPSKIP وفي ملخص التصدير. */
  let __fok=false,__ferr=null;
  for(let __ft=0;__ft<3&&!__fok;__ft++){
   try{
    if(__ft){await new Promise(r=>setTimeout(r,150*__ft));try{X.err=null}catch(e){}}
    const td0=performance.now();draw(X.ex,t,W,H,1,{});X.TD+=performance.now()-td0;
    for(const pr of __swapped){try{pr[0].el=pr[1]}catch(e){}}
    let fr=null;
    try{fr=new VideoFrame(X.ec,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});X.ve.encode(fr,{keyFrame:kf||__ft>0})}
    finally{try{if(fr)fr.close()}catch(e){}}
    while(X.ve.encodeQueueSize>6){await new Promise(r=>setTimeout(r,2))}
    if(X.err){const e=X.err;X.err=null;throw e}
    __fok=true;
   }catch(e){__ferr=e}
  }
  if(!__fok){
   X.skipped=(X.skipped||0)+1;
   try{(window.__EXPSKIP=window.__EXPSKIP||[]).push({frame:i,err:String((__ferr&&__ferr.message)||__ferr)})}catch(_){}
   expStage("frame-skipped "+i);
   if(X.skipped>Math.max(5,Math.floor(total*.1)))throw new Error("التصدير فشل في "+X.skipped+" فريم من "+total+" — آخر خطأ: "+String((__ferr&&__ferr.message)||__ferr));
  }
  if(i%3===0||i===total-1){const e2=expEta(i+1,total,X.t00);expBarSet((i+1)/total);
   expProg("فريم "+(i+1)+" / "+total+" • "+Math.round((i+1)/total*100)+"% • فاضل ≈ "+expFmtT(e2.left)+" • "+Math.round(e2.per)+" مللي/فريم")}
  /* نفسح مهمة واحدة لكل فريم بدل كل 6 فريمات: الترميز مش محتاج التزامن ده،
     والفريم الواحد تحت 50 مللي، فمفيش مهمة طويلة تجمّد الواجهة */
  await new Promise(r=>setTimeout(r,0))
 }
 expStage("video-flush:start");await X.ve.flush();expStage("video-flush:done");
 b.textContent="تجهيز الصوت…";
 if(X.acodec){const ae=new AudioEncoder({output:(ch,m)=>{try{if(X.muxer)X.muxer.addAudioChunk(ch,m)}catch(_e){}},error:e=>X.err=e});
  ae.configure({codec:X.acodec[0],sampleRate:X.SR,numberOfChannels:2,bitrate:128000});
  /* صوت متدفق: بنرسم ونرمّز نوافذ ٢٠ ثانية ونحررها على طول، بدل ما نبني بافر المشروع كله في الرام */
  const WIN=20,CH=4800;let aDone=0;
  for(let w=0;w<X.ED-0.001;w+=WIN){
   const len=Math.min(WIN,X.ED-w);
   let ab=null;for(let at=0;at<2&&!ab;at++){try{ab=await renderAudioOffline(len,X.SR,t0+w)}catch(e){if(at===1){try{(window.__EXPSKIP=window.__EXPSKIP||[]).push({audioWindow:w,err:String((e&&e.message)||e)})}catch(_){}}}}
   /* نافذة من غير أي صوت (مثلاً كليب أداة استوديو مفيهوش صوت في الجزء ده) كانت
      بترجّع null فالتصدير يقع بـ getChannelData of null. بنكتب صمت بدالها. */
   if(!ab||!ab.length){try{ab=new AudioBuffer({length:Math.max(1,Math.round(len*X.SR)),sampleRate:X.SR,numberOfChannels:2})}catch(e){ab=null}}
   if(!ab){await new Promise(r=>setTimeout(r,0));continue}
   const L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L;
   for(let o=0;o<ab.length;o+=CH){
    const n=Math.min(CH,ab.length-o),d=new Float32Array(n*2);
    d.set(L.subarray(o,o+n),0);d.set(R.subarray(o,o+n),n);
    const ad=new AudioData({format:"f32-planar",sampleRate:X.SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round((w*X.SR+o)/X.SR*1e6),data:d});
    ae.encode(ad);ad.close();
    while(ae.encodeQueueSize>16)await new Promise(r=>setTimeout(r,2));
   }
   aDone+=len;expStage("audio "+Math.round(aDone)+"/"+Math.round(X.ED));expProg("صوت "+Math.round(aDone)+" / "+Math.round(X.ED)+" ث");
   await new Promise(r=>setTimeout(r,0));
  }
  await ae.flush()}
 expStage("finalize:start");X.muxer.finalize();expStage("finalize:done");
 let blob=null;
 if(X.dsk){try{expStage("disk:done:start");blob=await X.dsk.done();expStage("disk:done:end");expProg("اتكتب على القرص: "+(blob.size?(Math.round(blob.size/104857.6)/10+" ميجا"):""))}catch(e){try{console.warn("dsk done",e)}catch(_){}blob=null}}
 if(!blob)blob=new Blob([X.muxer.target.buffer],{type:X.isW?"video/webm":"video/mp4"});
 if(!X.isW&&X.audioFallback&&window.EXPCOMPAT!==false&&window.EXPCOMPAT!==0&&window.REMUX&&window.REMUX.aacFix){
  try{b.textContent="تحويل الصوت لـ AAC…";expProg("المتصفح مش بيدعم ترميز AAC — بنحوّل الصوت بمحرك ffmpeg المدمج عشان الملف يتبعت على واتساب…");
   const fx=await window.REMUX.aacFix(blob);
   if(fx&&fx.size>1024){blob=fx;X.acodec=["mp4a.40.2","aac"];X.audioFallback=false;X.aacFixed=true}
  }catch(e){try{console.warn("aacFix",e)}catch(_){}}
  b.textContent="تصدير فيديو";
 }
 if(X.dsk&&X.dsk.direct){window.__lastFileName=X.dsk.name;expProg("اتحفظ: "+X.dsk.name);try{window.__lastBlobURL=null}catch(_){}}else{await deliverBlob(blob,X.isW?"webm":"mp4")}
 expBarSet(1);S.t=0;req();
 const secs=(performance.now()-X.t00)/1000;
 window.__lastExport={hw:VCHW,hwName:VCHWN,secs,dur:X.ED,frames:total,fps,mul:X.mul,t0,t1:X.t1,bytes:blob.size,codec:X.codec,audio:X.acodec?X.acodec[1]:"none",drawSecs:X.TD/1000,resumed:!!X.resumed};
 b.textContent="تصدير فيديو";
 {const expF=Math.max(1,Math.floor(X.ED*fps)),okF=total===expF,okA=!!X.acodec,okB=blob.size>1024;
  let sc=(X.skipped?"⚠️ اتخطّى "+X.skipped+" فريم (مسجّلين في __EXPSKIP) • ":"")+(okF?"الفريمات مطابقة ("+total+" = "+expF+") ✅":"الفريمات مختلفة ("+total+" ≠ "+expF+") ⚠️")+" • "+(okA?"الصوت داخل التصدير ✅":"مفيش صوت في المشروع")+" • "+(okB?"الحجم سليم ✅":"الحجم مشكوك ⚠️");
  if(X.aacFixed)sc+=" • الصوت اتحوّل لـ AAC بعد التصدير ✅";
  if(X.audioFallback)sc+=" • ⚠️ الصوت اتسجل Opus جوه MP4 لأن المتصفح مش بيدعم AAC — بعض البرامج (بريمير، مشغلات ويندوز القديمة) ممكن متقراش الصوت. لو حصل، صدّر WebM أو جرّب على نسخة الويندوز.";
  try{sc+=" • الترميز: "+(VCHWN||"—")}catch(_){}
  expSummary((X.isW?"فيديو WebM ("+(X.codec.startsWith("vp09")?"VP9":"VP8")+" + Opus)":"فيديو "+(X.isW?"":"MP4/")+((VC_NAMES[(X.norm&&X.norm.vc)||"avc"]||"H.264")+" + AAC"))+(t0>0||X.ED<S.dur-.01?" — جزء "+t0.toFixed(1)+"→"+X.t1.toFixed(1)+" ث":""),{frames:total,fps,W,H,dur:X.ED,secs,bytes:blob.size,audio:X.acodec?X.acodec[1]:"لا",sc})}
 toast("تم التصدير في "+secs.toFixed(1)+" ث لفيديو "+X.ED+" ث ("+(X.ED/secs).toFixed(1)+"x)");
 X.done=true;EXPSESS=null;EXPPAUSED=null;try{await EXPS.clear()}catch(e){};return true;
}
/* استكمال تصدير متوقف من الفريمات المحفوظة (نفس الصفحة أو بعد إعادة تحميل) */
async function expResume(){
 let rec=null;try{rec=await EXPS.load()}catch(e){}
 if(!rec||!rec.params)return false;
 const st=rec.params,fps=st.fps,W=st.W,H=st.H,t0=st.t0,t1=st.t1,total=st.total,isW=!!st.isW,codec=st.codec,acodec=st.acodec||null,SR=st.SR||48000;
 if(!(rec.i>0)||rec.i>=total)return false;
 if(!st.mv)return false;
 pause();
 const dsk0=(!isW)?await exDiskTarget("mp4"):null;
 const muxer=isW?new WebMMuxer.Muxer({target:new WebMMuxer.ArrayBufferTarget(),video:st.mv,...(st.ma?{audio:st.ma}:{})}):new Mp4Muxer.Muxer({target:(dsk0?dsk0.target:new Mp4Muxer.ArrayBufferTarget()),video:st.mv,...(st.ma?{audio:st.ma}:{}),fastStart:"in-memory"});
 const X={norm:{mul:st.mul,container:isW?"webm":"mp4",vc:st.vc||"avc",t0,t1},mul:st.mul,fps,W,H,t0,t1,ED:t1-t0,total,SR,isW,codec,acodec,muxer,i:rec.i,TD:0,err:null,t00:performance.now(),paused:false,done:false,resumed:true,bitrate:st.bitrate,mv:st.mv,ma:st.ma,forceKey:true,dsk:dsk0};
 X.ec=document.createElement("canvas");X.ec.width=W;X.ec.height=H;X.ex=X.ec.getContext("2d");
 X.ve=new VideoEncoder({output:(ch,m)=>{muxer.addVideoChunk(ch,m);try{EXPS.add(ch,m)}catch(e){}},error:e=>X.err=e});
 X.ve.configure({codec,width:W,height:H,bitrate:st.bitrate||6e6,framerate:fps,hardwareAcceleration:VCHW?"prefer-hardware":"no-preference"});
 let replayed=0;
 for(const c of rec.chunks){try{const ch=new EncodedVideoChunk({type:c.t,timestamp:c.ts,duration:c.d,data:c.data});muxer.addVideoChunk(ch,c.first?{decoderConfig:c.first}:undefined);replayed++}catch(e){}}
 try{await EXPS.rebegin(rec.i)}catch(e){}
 S.clips.filter(c=>c.type==="media"&&c.el&&c.el.tagName==="VIDEO").forEach(c=>{try{c.el.pause()}catch(e){}});
 window.__EXPORTING=1;
 try{const r=await expRun(X);window.__lastResume={from:rec.i,replayed,total};return r}
 catch(e){expFail(e);return false}
 finally{window.__EXPORTING=0;req()}
}
$("#bExp").onclick=()=>expDialog();
/* زر استوديو الموشن والـ3D */
try{if(!document.getElementById("bStudio")){const top=document.getElementById("top");
 const sb=document.createElement("button");sb.id="bStudio";sb.className="ib";
 sb.innerHTML=ICON("fx",20)+"<span>استوديو</span>";
 sb.dataset.tip="استوديو الموشن جرافيك والـ3D";sb.title=sb.dataset.tip;
 sb.onclick=()=>{try{if(window.STU)STU.open();else toast("الاستوديو لسه بيحمّل")}catch(e){toast("مش قادر أفتح الاستوديو")}};
 const mb=document.createElement("button");mb.id="bMix";mb.className="ib";
 mb.innerHTML=ICON("aud",20)+"<span>ميكسر</span>";mb.dataset.tip="ميكسر الصوت — فيدر وعدّاد لكل مسار";mb.title=mb.dataset.tip;
 mb.onclick=()=>{try{audOpen()}catch(e){toast("الميكسر مش جاهز")}};
 if(top)top.insertBefore(mb,top.firstChild);
 if(top)top.insertBefore(sb,top.firstChild)}}catch(e){}
try{MODS.register("studio",{label:"استوديو",wake:()=>{},sleep:()=>{if(window.STU&&STU.open_)STU.close()}})}catch(e){}
if(FASTOK){const x=$("#bExp2");x.style.display="";x.onclick=()=>slowExport()}
// ================= EXPORT PANEL (frame-stepped) =================
let EXPUI=null;
function expProg(t){if(EXPUI&&EXPUI.st){EXPUI.st.textContent=t}else{const b=$("#bExp");if(b)b.textContent=t}}
function expStage(n){try{localStorage.setItem("goby.expstage",n+" @"+Date.now());window.__stage=n}catch(_){}}
function expBarSet(p){try{const w=document.getElementById("exPW"),b=document.getElementById("exPB");if(!w||!b)return;if(p==null){w.style.display="none";b.style.width="0%";return}w.style.display="";b.style.width=(Math.max(0,Math.min(1,p))*100).toFixed(1)+"%"}catch(e){}}
function expFmtT(sec){sec=Math.max(0,Math.round(sec));if(sec<60)return sec+" ث";const m=Math.floor(sec/60),r=sec%60;if(m<60)return m+" د"+(r?" "+r+" ث":"");const h=Math.floor(m/60);return h+" س "+(m%60)+" د"}
function expEta(done,total,t00){const el=Math.max(.001,(performance.now()-t00)/1000),rate=el/Math.max(1,done),per=rate*1000;
 window.__EXRATE=window.__EXRATE?(window.__EXRATE*.7+per*.3):per;try{window.__EXRATE_RES=S.w*S.h}catch(e){}
 return {left:rate*(total-done),per:per}}
function expSummary(kind,d){
 const expTxt=(d.dur*d.fps).toFixed(0);
 let s=d.frames?("خلص: "+kind+" • "+d.frames+" فريم • "+d.fps+" fps • "+d.W+"×"+d.H+" • "+d.dur.toFixed(2)+" ث • "+Math.round(d.bytes/1024)+"KB • الوقت "+(d.secs||0).toFixed(1)+" ث\nالمتوقع = "+d.dur.toFixed(2)+" × "+d.fps+" = "+expTxt+" فريم — المحسوب فعليًا: "+d.frames):("خلص: "+kind+" • "+d.dur.toFixed(2)+" ث • "+Math.round(d.bytes/1024)+"KB • 48kHz استيريو 16-bit");
 if(d.sc)s+="\nفحص الناتج: "+d.sc;
 if(EXPUI&&EXPUI.sum){EXPUI.sum.textContent=s;EXPUI.sum.style.display="block";EXPUI.st.textContent="تم ✔"}
 window.__lastExportSummary=s;try{const dn=document.getElementById("exDone");if(dn)dn.style.display="flex"}catch(e){}
}
async function exportWav(opt){
 opt=opt||{};pause();expProg("تجهيز الصوت…");const SR=48000;
 /* المدى المحدد في نافذة التصدير بيتحترم زي MP3 وM4A — قبل كده كان بيصدّر المشروع
    كله والنافذة بتقول «(جزء)». */
 const t0=Math.max(0,Math.min(opt.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,opt.t1==null?S.dur:opt.t1)),ED=t1-t0;
 const ab=await renderAudioOffline(ED,SR,t0);
 /* renderAudioOffline بيرجع null لو مفيش أي كليب فيه صوت. قبل كده الكود كان بيكمل
    على null ويطلع للمستخدم رسالة خام: Cannot read properties of null (reading 'numberOfChannels'). */
 if(!ab){toast("مفيش صوت في المشروع");return false}
 const ch=Math.min(2,ab.numberOfChannels),n=ab.length,bytes=n*ch*2,buf=new ArrayBuffer(44+bytes),dv=new DataView(buf);
 const ws=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i))};
 ws(0,"RIFF");dv.setUint32(4,36+bytes,true);ws(8,"WAVE");ws(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,ch,true);
 dv.setUint32(24,SR,true);dv.setUint32(28,SR*ch*2,true);dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);ws(36,"data");dv.setUint32(40,bytes,true);
 const chs=[];for(let c=0;c<ch;c++)chs.push(ab.getChannelData(c));
 let o=44;for(let i=0;i<n;i++){for(let c=0;c<ch;c++){let v=Math.max(-1,Math.min(1,chs[c][i]));dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2}}
 const blob=new Blob([buf],{type:"audio/wav"});await deliverBlob(blob,"wav");
 expSummary("صوت WAV",{frames:0,fps:0,W:0,H:0,dur:ED,secs:0,bytes:blob.size});
 toast("تم تصدير الصوت WAV ("+ED.toFixed(1)+" ث)");
}
async function exportMp3(o){o=o||{};pause();expProg("تجهيز الصوت…");const SR=48000,BR=192;
 const t0=Math.max(0,Math.min(o.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,o.t1==null?S.dur:o.t1)),ED=t1-t0,t00=performance.now();
 const L0=(typeof lamejs==="function"&&lamejs.Mp3Encoder)?lamejs:(lamejs());
 const ab=await renderAudioOffline(ED,SR,t0);if(!ab){toast("مفيش صوت في المشروع");return false}
 const enc=new L0.Mp3Encoder(2,SR,BR),L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L,out=[],BLK=1152;
 const toI16=a=>{const r=new Int16Array(a.length);for(let i=0;i<a.length;i++){let v=Math.max(-1,Math.min(1,a[i]));r[i]=v<0?v*32768:v*32767}return r};
 for(let i=0;i<L.length;i+=BLK){const n=Math.min(BLK,L.length-i),lb=toI16(L.subarray(i,i+n)),rb=toI16(R.subarray(i,i+n));const buf=enc.encodeBuffer(lb,rb);if(buf.length)out.push(new Uint8Array(buf));if((i/BLK)%200===0){expProg("MP3 "+Math.round(i/L.length*100)+"%");await new Promise(r=>setTimeout(r,0))}}
 const end=enc.flush();if(end.length)out.push(new Uint8Array(end));
 const blob=new Blob(out,{type:"audio/mpeg"});await deliverBlob(blob,"mp3");
 const secs=(performance.now()-t00)/1000;
 window.__lastExport={secs,dur:ED,frames:0,fps:0,bytes:blob.size,audio:"mp3",t0,t1,kind:"mp3"};
 expSummary("صوت MP3 ("+BR+"kbps)",{frames:0,fps:0,W:0,H:0,dur:ED,secs,bytes:blob.size,sc:(blob.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
 toast("تم تصدير MP3 ("+ED.toFixed(1)+" ث، "+Math.round(blob.size/1024)+"KB)");return true
}
async function exportM4a(o){o=o||{};pause();expProg("تجهيز الصوت…");const SR=48000;
 const t0=Math.max(0,Math.min(o.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+.05,o.t1==null?S.dur:o.t1)),ED=t1-t0,t00=performance.now();
 let sup=false;try{sup=(await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",sampleRate:SR,numberOfChannels:2,bitrate:192000})).supported}catch(e){}
 if(!sup){
  /* المتصفح مش فيه مشفّر AAC (WebCodecs) — بنبني WAV مؤقت ونحوّله M4A/AAC بمحرك ffmpeg المدمج */
  try{
   expProg("المتصفح مش بيدعم AAC — بنحوّل بمحرك ffmpeg…");
   const ab2=await renderAudioOffline(ED,SR,t0);if(!ab2){toast("مفيش صوت في المشروع");return false}
   const nch=Math.min(2,ab2.numberOfChannels||1),len=ab2.length,total=44+len*nch*2,dv=new DataView(new ArrayBuffer(total));
   const wr=(o,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(o+i,s.charCodeAt(i))};
   wr(0,"RIFF");dv.setUint32(4,total-8,true);wr(8,"WAVEfmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,nch,true);
   dv.setUint32(24,SR,true);dv.setUint32(28,SR*nch*2,true);dv.setUint16(32,nch*2,true);dv.setUint16(34,16,true);wr(36,"data");dv.setUint32(40,len*nch*2,true);
   const chans=[];for(let c=0;c<nch;c++)chans.push(ab2.getChannelData(c));
   let o3=44;for(let i=0;i<len;i++)for(let c=0;c<nch;c++){let s2=chans[c][i];s2=s2>1?1:(s2<-1?-1:s2);dv.setInt16(o3,s2<0?s2*0x8000:s2*0x7fff,true);o3+=2}
   const f=await FFIMP.load(function(mm){try{expProg(mm)}catch(_){}});
   const ts2=Date.now(),inn="m4a_"+ts2+".wav",out2="m4a_"+ts2+".m4a";
   await f.writeFile(inn,new Uint8Array(dv.buffer));
   const rc=await f.exec(["-i",inn,"-c:a","aac","-b:a","192k","-movflags","+faststart","-y",out2]);
   if(rc!==0)throw new Error("ffmpeg exit "+rc);
   const d=await f.readFile(out2);await f.deleteFile(inn).catch(()=>{});await f.deleteFile(out2).catch(()=>{});
   const blob2=new Blob([d.buffer],{type:"audio/mp4"});await deliverBlob(blob2,"m4a");
   const secs2=(performance.now()-t00)/1000;
   window.__lastExport={secs:secs2,dur:ED,frames:0,fps:0,bytes:blob2.size,audio:"aac",t0,t1,kind:"m4a",via:"ffmpeg"};
   expSummary("صوت M4A (AAC) — عن طريق ffmpeg",{frames:0,fps:0,W:0,H:0,dur:ED,secs:secs2,bytes:blob2.size,sc:(blob2.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
   toast("تم تصدير M4A ("+ED.toFixed(1)+" ث، "+Math.round(blob2.size/1024)+"KB)");return true
  }catch(e){try{expProg("تعذّر تصدير M4A: "+String(e&&e.message||e).slice(0,90))}catch(_){}try{toast("تعذّر تصدير M4A — جرّب MP3 أو WAV")}catch(_){}return false}
 }
 const ab=await renderAudioOffline(ED,SR,t0);if(!ab){toast("مفيش صوت في المشروع");return false}
 const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),audio:{codec:"aac",numberOfChannels:2,sampleRate:SR},fastStart:"in-memory"});
 let err=null;const ae=new AudioEncoder({output:(ch,m)=>muxer.addAudioChunk(ch,m),error:e=>err=e});
 ae.configure({codec:"mp4a.40.2",sampleRate:SR,numberOfChannels:2,bitrate:192000});
 const CH=4800,L=ab.getChannelData(0),R=ab.numberOfChannels>1?ab.getChannelData(1):L;
 for(let o2=0;o2<ab.length;o2+=CH){const n=Math.min(CH,ab.length-o2),d=new Float32Array(n*2);d.set(L.subarray(o2,o2+n),0);d.set(R.subarray(o2,o2+n),n);
  const ad=new AudioData({format:"f32-planar",sampleRate:SR,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(o2/SR*1e6),data:d});ae.encode(ad);ad.close();if((o2/CH)%50===0)await new Promise(r=>setTimeout(r,0))}
 await ae.flush();if(err)throw err;muxer.finalize();
 const blob=new Blob([muxer.target.buffer],{type:"audio/mp4"});await deliverBlob(blob,"m4a");
 const secs=(performance.now()-t00)/1000;
 window.__lastExport={secs,dur:ED,frames:0,fps:0,bytes:blob.size,audio:"aac",t0,t1,kind:"m4a"};
 expSummary("صوت M4A (AAC)",{frames:0,fps:0,W:0,H:0,dur:ED,secs,bytes:blob.size,sc:(blob.size>1024?"حجم سليم ✅":"حجم مشكوك ⚠️")});
 toast("تم تصدير M4A ("+ED.toFixed(1)+" ث، "+Math.round(blob.size/1024)+"KB)");return true
}
function expDialog(){
 /* محرك ffmpeg (32 م.ب) بيتحمّل في الخلفية أول ما تفتح نافذة التصدير،
    عشان تحويل الصوت لـ AAC ما يدفعش تمن التحميل ده وسط التصدير */
 try{if(window.FFIMP&&FFIMP.load)FFIMP.load().catch(function(){})}catch(e){}
 try{localStorage.setItem("montage_ffmpeg_warm","1")}catch(e){}
 if(EXPUI&&EXPUI.el&&!EXPUI.el.classList.contains("hide")){EXPUI.el.classList.add("hide");return}
 if(!EXPUI){
  const el=document.createElement("div");
  el.id="expDlg";
  if(!document.getElementById("expDlgCSS")){const st=document.createElement("style");st.id="expDlgCSS";st.textContent="#expDlg{position:fixed;inset:0;z-index:320;background:#000a;backdrop-filter:blur(6px);display:flex!important;align-items:center;justify-content:center;padding:14px}#expDlg.hide{display:none!important}";document.head.appendChild(st)}
  const segK=[["mp4","MP4"],["webm","WebM"],["mov","MOV"],["mkv","MKV"],["wav","WAV"],["m4a","M4A"],["mp3","MP3"]];
  const segF=[["100","100%"],["75","75%"],["50","50%"],["25","25%"]];
  const segC=[["avc","H.264"],["hevc","H.265"],["av1","AV1"]];
  const segB=(id,arr)=>`<div class="ds-seg" id="${id}">${arr.map(([v,l],i)=>`<button type="button" data-v="${v}" class="${i?"":"on"}">${l}</button>`).join("")}</div>`;
  el.innerHTML=`<div class="ds-card" style="width:min(430px,94vw);max-height:90vh;overflow:auto;margin:0">
   <div class="ds-hd"><span class="ds-ic">⬇</span><b>تصدير</b><span class="ds-badge" id="exBadge"></span></div>
   <label class="ds-lab">النوع</label>${segB("segKind",segK)}
   <select id="exKind" style="display:none">${segK.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <div id="vcWrap"><label class="ds-lab">ترميز الفيديو (Codec)</label>${segB("segVC",segC)}
   <select id="exVC" style="display:none">${segC.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <p class="ds-note" id="exVCnote" style="margin:4px 0 0"></p></div>
   <label class="ds-lab">نسبة الفريمات (fps)</label>${segB("segMul",segF)}
   <select id="exMul" style="display:none">${segF.map(([v])=>`<option value="${v}">${v}</option>`).join("")}</select>
   <label class="ds-chk"><input type="checkbox" id="exRange"><span>تصدير جزء فقط (من - إلى بالثواني)</span></label>
   <div class="ds-row"><input id="exT0" class="ds-in" type="number" step="0.1" min="0" value="0" disabled><input id="exT1" class="ds-in" type="number" step="0.1" min="0" disabled></div>
   <div id="exInfo" class="ds-note" style="background:#0006;border:1px solid var(--ds-cardLn);border-radius:var(--ds-r-m);padding:8px;white-space:pre-wrap"></div>
   <p class="ds-note" style="margin:6px 0 0">أول تصدير بيحمّل محرك ffmpeg (حوالي 32 ميجا) مرة واحدة بس — بعد كده بيتحفظ على الجهاز ومش بيتحمّل تاني.</p>
   <div class="ds-row" style="align-items:flex-start"><div id="exDev" class="ds-note" style="margin:0;flex:2"></div><button type="button" id="exDevGo" class="ds-btn gh" style="flex:0 0 auto;padding:6px 9px;font-size:11.5px">طبّق المقترح</button></div>
      <div id="exFile" class="ds-note" style="margin:6px 0 0;background:#0006;border:1px solid var(--ds-cardLn);border-radius:var(--ds-r-m);padding:8px;white-space:pre-wrap;line-height:1.7"></div>
   <div class="ds-row" style="margin-top:6px"><button type="button" id="exPick" class="ds-btn gh" style="flex:0 0 auto;padding:6px 9px;font-size:11.5px">اختار مكان الحفظ</button><div id="exPath" class="ds-note" style="margin:0;flex:2"></div></div>
<div class="ds-row" style="margin-top:10px"><button type="button" id="exGo" class="ds-btn pri">ابدأ التصدير</button><button type="button" id="exPause" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">⏸ إيقاف</button><button type="button" id="exStop" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">⏹ إلغاء</button><button type="button" id="exX" class="ds-btn gh" style="flex:0 0 auto;min-width:92px">إغلاق</button></div>
   <div id="exPW" style="display:none;margin-top:10px;height:10px;border-radius:6px;background:#0008;border:1px solid var(--ds-cardLn);overflow:hidden"><div id="exPB" style="height:100%;width:0%;background:linear-gradient(90deg,#22bbdd,#5fd97a);transition:width .12s linear"></div></div>
   <div id="exSt" style="margin-top:8px;color:var(--ds-ok);font-size:12px;min-height:16px"></div>
   <div id="exDone" style="display:none;margin-top:8px;gap:6px"><button type="button" id="exOpen" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">افتح الملف</button><button type="button" id="exWhere" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">أين الملف؟</button><button type="button" id="exAgain" class="ds-btn pri" style="flex:1;padding:6px 8px;font-size:11.5px">إعادة التصدير</button></div>
   <div id="exSum" style="display:none;margin-top:8px;padding:8px;border-radius:var(--ds-r-m);background:#0b2a1c;color:#b9f5d6;font-size:11.5px;white-space:pre-wrap;line-height:1.6"></div>
   <div id="exErr" class="hide" style="display:none;margin-top:8px;padding:9px;border-radius:var(--ds-r-m);background:#3a1016;border:1px solid #7a2634;color:#ffd9de;font-size:11.5px;line-height:1.65">
     <div style="font-weight:700;margin-bottom:4px">سبب الفشل (التفاصيل كاملة تحت)</div>
     <div id="exErrTxt" style="white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:11px;max-height:150px;overflow:auto"></div>
     <div style="display:flex;gap:6px;margin-top:8px">
       <button type="button" id="exErrCopy" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">انسخ التفاصيل</button>
       <button type="button" id="exErrLog" class="ds-btn gh" style="flex:1;padding:6px 8px;font-size:11.5px">سجل الأخطاء</button>
     </div>
   </div>
   <p class="ds-note">MOV و MKV: بيصدّر MP4 الأول وبعدين يحوّل الحاوية بس (stream copy) بمحرك ffmpeg المدمج — نفس الجودة بالظبط، والتحويل بياخد ثواني، وأول مرة بس بيحمّل المحرك.</p>
   <p class="ds-note">التصدير بيتعمل فريم فريم: كل فريم بيترسم على توقيته بالظبط (مش تسجيل شاشة)، وبنفس كود الرسم اللي في البريفيو. النسبة الافتراضية 100% — قلّلها بس لو التصدير طويل.</p>
  </div>`;
  const segSync=(segId,sel)=>{const seg=el.querySelector(segId),s2=el.querySelector(sel);seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{seg.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));s2.value=b.dataset.v;s2.dispatchEvent(new Event("change"))})};
  segSync("#segKind","#exKind");segSync("#segMul","#exMul");segSync("#segVC","#exVC");
  if(!S.vcodec){let _v=null;try{_v=localStorage.getItem("goby.vc")}catch(e){}S.vcodec=(_v==="hevc"||_v==="av1")?_v:"avc"}
  el.querySelector("#exVC").value=(S.vcodec||"avc");
  el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===(S.vcodec||"avc")));
  el.querySelector("#exVC").addEventListener("change",e=>{S.vcodec=e.target.value;try{localStorage.setItem("goby.vc",e.target.value)}catch(er){}el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===e.target.value));info()});
  const vcCache={};
  const probeVC=async()=>{const k=el.querySelector("#exKind").value,video=(k==="mp4"||k==="mkv");
   el.querySelector("#vcWrap").style.display=video?"":"none";
   if(k==="mov")el.querySelector("#exVCnote").textContent="MOV بيطلع H.264 دايمًا — AV1 و H.265 مش مدعومين جوه حاوية MOV";
   if(!video)return;
   const key=S.w+"x"+S.h;
   if(!vcCache[key]){const r={};for(const [v] of segC){let ok=false;try{ok=!!(await pickCodecKind(v,S.w-S.w%2,S.h-S.h%2,FPS()))}catch(e){}r[v]=ok}vcCache[key]=r}
   const okMap=vcCache[key],bad=[];
   segC.forEach(([v,l])=>{const btn=el.querySelector('#segVC button[data-v="'+v+'"]');const ok=!!okMap[v];
    btn.disabled=!ok;btn.style.opacity=ok?"":"0.4";btn.title=ok?("الجهاز بيدعم "+l):("الجهاز/المتصفح مش بيدعم ترميز "+l);
    if(!ok)bad.push(l)});
   if(!okMap[el.querySelector("#exVC").value]){const fb=(segC.find(([v])=>okMap[v])||["avc"])[0];el.querySelector("#exVC").value=fb;S.vcodec=fb;el.querySelector("#segVC").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===fb))}
   el.querySelector("#exVCnote").textContent=bad.length?("مش مدعوم على الجهاز ده: "+bad.join(" / ")+" — الخيارات التانية شغالة عادي"):"كل الترميزات مدعومة على الجهاز ده";
  };
  el.__probe=probeVC;
  el.addEventListener("click",e=>{if(e.target===el)el.classList.add("hide")});
  const exEsc=e=>{if(e.key==="Escape"&&!el.classList.contains("hide")){el.classList.add("hide")}};addEventListener("keydown",exEsc);
  document.body.appendChild(el);
  EXPUI={el,st:el.querySelector("#exSt"),sum:el.querySelector("#exSum"),info:el.querySelector("#exInfo"),dev:el.querySelector("#exDev"),probeVC,
  err:el.querySelector("#exErr"),errTxt:el.querySelector("#exErrTxt")};
 el.querySelector("#exErrCopy").onclick=async()=>{const txt=(EXPUI.err&&EXPUI.err.dataset.det)||(EXPUI.errTxt&&EXPUI.errTxt.textContent)||"";
  try{await navigator.clipboard.writeText(txt);toast("اتنسخت التفاصيل — الصقها وأنا أصلّح")}catch(e){
   try{const t=document.createElement("textarea");t.value=txt;document.body.appendChild(t);t.select();document.execCommand("copy");t.remove();toast("اتنسخت التفاصيل")}catch(e2){toast("مش قادر أنسخ — التفاصيل ظاهرة قدامك")}}};
 el.querySelector("#exErrLog").onclick=()=>{let a=[];try{a=JSON.parse(localStorage.getItem("goby.errlog")||"[]")}catch(e){}
  stNote(a.length?("آخر "+a.length+" خطأ:\n\n"+a.map(x=>x.t.slice(11,19)+" — "+x.msg).join("\n")):"مفيش أخطاء مسجلة")};
  el.querySelector("#exX").onclick=()=>{el.classList.add("hide")};
  const exExt=()=>{const k=el.querySelector("#exKind").value;return k==="mp4"?"mp4":k};
  const paintFile=()=>{const f=document.getElementById("exFile");if(!f)return;const ext=exExt();
   const nm=(window.__exSaveHandle&&window.__exSaveHandle.name)||(typeof autoName==="function"?autoName(ext):("goby."+ext));
   f.textContent="الملف: "+nm+"\nمكان الحفظ: "+(window.__exSaveHandle?("المكان اللي اخترته — "+window.__exSaveHandle.name):"مجلد التنزيلات (Downloads)");
   const pth=document.getElementById("exPath");if(pth)pth.textContent=window.__exSaveHandle?"":"تقدر تختار مكان تاني قبل البدء";};
  paintFile();
  el.querySelector("#exPick").onclick=async()=>{const ext=exExt();
   if(!window.showSaveFilePicker){toast("المتصفح ده مش بيدعم اختيار مكان — الملف هينزل في التنزيلات");return}
   try{const h=await window.showSaveFilePicker({suggestedName:(typeof autoName==="function"?autoName(ext):("goby."+ext))});window.__exSaveHandle=h;paintFile();toast("هيتحفظ: "+h.name)}catch(e){}};
  el.querySelector("#exStop").onclick=()=>{if(window.__EXPORTING){window.__EXPCANCEL=true;EXPUI.st.textContent="بيلغي…"}else toast("مفيش تصدير شغال دلوقتي")};
  el.querySelector("#exOpen").onclick=()=>{const u=window.__lastBlobURL;if(u){window.open(u,"_blank")}else toast("مفيش ملف من تصدير في الجلسة دي")};
  el.querySelector("#exWhere").onclick=()=>{toast(window.__exSaveHandle?("المكان: "+window.__exSaveHandle.name):("المكان: مجلد التنزيلات — الملف: "+(window.__lastFileName||"—")))};
  el.querySelector("#exAgain").onclick=()=>{const dn=document.getElementById("exDone");if(dn)dn.style.display="none";const sm=document.getElementById("exSum");if(sm)sm.style.display="none";el.querySelector("#exGo").click()};
  el.querySelector("#exPause").onclick=()=>{if(window.__EXPORTING){window.__EXPPAUSE=true;EXPUI.st.textContent="بيوقف بعد الفريم الحالي…"}else toast("مفيش تصدير شغال دلوقتي")};
  const rng=()=>{const on=el.querySelector("#exRange").checked;const a=+el.querySelector("#exT0").value||0;const b=+el.querySelector("#exT1").value||S.dur;const t0=Math.max(0,Math.min(a,S.dur)),t1=Math.min(S.dur,Math.max(t0+0.05,b));return {on,t0,t1,ed:t1-t0}};
  const info=()=>{try{if(el.__probe)el.__probe()}catch(e){}const k=el.querySelector("#exKind").value,m=+el.querySelector("#exMul").value;const bd=el.querySelector("#exBadge");if(bd)bd.textContent=k.toUpperCase()+" • "+S.w+"×"+S.h,fps=Math.max(1,Math.round(FPS()*m/100));const r=rng(),D=r.on?r.ed:S.dur,tot=Math.max(1,Math.floor(D*fps));
   const vcTxt=(k==="mp4"||k==="mkv")?(" • ترميز "+(VC_NAMES[S.vcodec||"avc"]||"H.264")):(k==="mov"?" • ترميز H.264":(k==="webm"?" • ترميز VP9":""));
  EXPUI.info.textContent=(k==="mp4"||k==="webm"||k==="mov"||k==="mkv")?("الدقة "+S.w+"×"+S.h+vcTxt+" • المدة "+(r.on?"الجزء "+r.t0.toFixed(2)+"→"+r.t1.toFixed(2)+" ("+r.ed.toFixed(2)+" ث)":"الكلي "+S.dur.toFixed(2)+" ث")+"\nفريمات: "+tot+" ("+fps+" fps من "+FPS()+")"):("مدة الصوت "+(r.on?r.ed.toFixed(2)+" ث (جزء)":S.dur.toFixed(2)+" ث")+" • "+(k==="mp3"?"MP3 192kbps 48kHz استيريو":(k==="m4a"?"M4A AAC 48kHz استيريو":"WAV 16-bit 48kHz استيريو")));try{if(window.SZEST)SZEST.append(k,D)}catch(e){}
   try{const _b=(window.__EXRATE?window.__EXRATE*Math.max(.25,(S.w*S.h)/Math.max(1,window.__EXRATE_RES||S.w*S.h)):(window.MB?65:208));
    EXPUI.info.textContent+="\nالوقت المتوقع ≈ "+expFmtT(_b*tot/1000)+" • ~"+Math.round(_b)+" مللي/فريم (بيتحدّث من المعدل الحقيقي أثناء التصدير)";}catch(e){}
   try{if(typeof paintFile==="function")paintFile()}catch(e){}};
  const exStart=el.querySelector("#exT0"),exEnd=el.querySelector("#exT1");
  const bounds=()=>{const dur=Math.max(0,+S.dur||0);
   exStart.max=String(Math.max(0,Math.min(dur,Number(exEnd.value)||dur)-.1));
   exEnd.min=String(Math.min(dur,Math.max(0,Number(exStart.value)||0)+.1));exEnd.max=String(dur);
   info()};
  const rOn=()=>{const on=el.querySelector("#exRange").checked;exStart.disabled=!on;exEnd.disabled=!on;bounds()};
  el.querySelector("#exRange").onchange=rOn;exStart.oninput=exEnd.oninput=bounds;
  exEnd.value=(S.dur||0).toFixed(2);bounds();
  (()=>{const cores=navigator.hardwareConcurrency||4,mem=navigator.deviceMemory||4,fast=!!(FASTOK&&!window.__noFast);
   let mul=100,why="";
   if(!fast){mul=50;why="من غير تسريع WebCodecs — الأفضل 50%"}
   else if(cores>=8&&mem>=8){mul=100;why="جهاز قوي"}
   else if(cores>=4&&mem>=4){mul=(S.dur>180?75:100);why=S.dur>180?"مدة طويلة على جهاز متوسط — 75%":"جهاز متوسط"}
   else {mul=50;why="موارد محدودة — 50% أوضح من فشل التصدير"};
   EXPUI.devMul=mul;
   EXPUI.dev.textContent="جهازك: "+cores+" نواة • ~"+mem+" جيجا رام • تسريع: "+(fast?"مدعوم":"غير مدعوم")+"\nالمقترح: "+mul+"% من الأبعاد (الفريمات بتفضل زي المشروع) ("+Math.max(1,Math.round(FPS()*mul/100))+" fps) — "+why;})();
  el.querySelector("#exDevGo").onclick=()=>{el.querySelector("#exMul").value=String(EXPUI.devMul);info()};
  el.querySelector("#exKind").onchange=info;el.querySelector("#exMul").onchange=info;info();
  el.querySelector("#exGo").onclick=async()=>{
   const k=el.querySelector("#exKind").value,m=+el.querySelector("#exMul").value;
   /* تحذير مرة واحدة قبل التصدير: كليب نص لسه على النص الافتراضي أو فاضي */
   if(!window.__exPlaceholderOk){
    const bad=(S.clips||[]).filter(c=>c.type==="text"&&(!String(c.text||"").trim()||String(c.text||"").trim()==="اكتب نصك هنا"));
    if(bad.length){
     const names=bad.slice(0,3).map(c=>"نص #"+((S.clips.indexOf(c))+1)+" عند "+(+c.start||0).toFixed(1)+"ث ("+(String(c.text||"").trim()||"فاضي")+")").join("، ");
     const more=bad.length>3?(" و"+(bad.length-3)+" كمان"):"";
     const ok=await askBanner("فيه "+bad.length+" كليب نص لسه على النص الافتراضي أو فاضي: "+names+more+" — تكمّل التصدير كده؟","كمّل التصدير","رجوع");
     if(!ok){try{EXPUI.st.textContent="التصدير اتلغى — عدّل كليب النص الأول"}catch(_){}return}
     window.__exPlaceholderOk=true;setTimeout(function(){window.__exPlaceholderOk=false},1500);
    }
   }
   /* فحص قبل التصدير: ميديا ناقصة/تالفة، خطوط مش مدمجة، كوديك — قبل أي شغل */
   try{const pf=await window.gmPreflight();if(pf.problems.some(function(p){return p.block})&&!window.__exPfOk){
     const ok=await window.gmPreflightDialog(pf);
     if(!ok){try{EXPUI.st.textContent="التصدير اتلغى من الفحص الأولي"}catch(_){}return}
     window.__exPfOk=true;setTimeout(function(){window.__exPfOk=false},1500);
   }}catch(e){try{console.warn("preflight",e)}catch(_){}}
   if(!window.__exSaveHandle&&window.showSaveFilePicker&&!window.__noSavePicker&&k!=="wav"&&k!=="m4a"&&k!=="mp3"){
    try{const ext=(k==="mp4"||k==="mov"||k==="mkv")?"mp4":k;window.__exSaveHandle=await window.showSaveFilePicker({suggestedName:(typeof autoName==="function"?autoName(ext):("goby."+ext))});paintFile()}catch(e){/* إلغاء المستخدم لمربع الحفظ مش خطأ — من غير تحذير في الكونسول */if(!(e&&e.name==="AbortError")){try{console.warn("savePicker",e)}catch(_){}}}
   }
   EXPUI.sum.style.display="none";try{if(EXPUI.err){EXPUI.err.classList.add("hide");EXPUI.err.style.display="none"}}catch(_){}EXPUI.st.textContent="بيبدأ…";
   try{
    const rr=rng();
    if(k==="wav"){await exportWav(rr.on?{t0:rr.t0,t1:rr.t1}:{})}
    else if(k==="m4a"){await exportM4a(rr.on?{t0:rr.t0,t1:rr.t1}:{})}
    else if(k==="mp3"){await exportMp3(rr.on?{t0:rr.t0,t1:rr.t1}:{})}
    else if(k==="mov"||k==="mkv"){
     if(!FASTOK||window.__noFast){EXPUI.st.textContent="التصدير السريع (WebCodecs) مش مدعوم على الجهاز ده — MOV/MKV محتاجينه";return}
     EXPUI.st.textContent="بيصدّر الفيديو وبعدين يحوّل الحاوية (بدون إعادة ترميز)…";
     const r=await REMUX.exportAs(k,{mul:m,vc:(k==="mov"?"avc":(S.vcodec||"avc")),...(rr.on?{t0:rr.t0,t1:rr.t1}:{})});
     await deliverBlob(r.blob,r.ext);
     EXPUI.st.textContent="تم ✔ ("+k.toUpperCase()+" — "+(r.bytes?(r.bytes<1048576?Math.round(r.bytes/1024)+" كيلو":(Math.round(r.bytes/1048576*10)/10+" ميجا")):"")+")";
     return;
    }
    else{
     if(!FASTOK||window.__noFast){EXPUI.st.textContent="التصدير السريع (WebCodecs) مش مدعوم على الجهاز ده — هجرّب المسار الاحتياطي";el.classList.add("hide");return slowExport()}
     const ok=await fastExport({mul:m,container:(k==="webm"?"webm":"mp4"),vc:(S.vcodec||"avc"),...(rr.on?{t0:rr.t0,t1:rr.t1}:{})});
     if(!ok){EXPUI.st.textContent="مش مدعوم — جرب المتصفح على كروم/إيدج حديث";return}
    }
   }catch(e){expFail(e)}
  };
 }
 EXPUI.el.classList.remove("hide");EXPUI.sum.style.display="none";EXPUI.st.textContent=expHasPaused()?"فيه تصدير متوقف عند فريم — «ابدأ التصدير» هيكمّل من نفس المكان":"";
 try{EXPS.load().then(rec=>{if(EXPUI&&EXPUI.st&&rec&&rec.params&&rec.i>0&&rec.i<rec.params.total&&!window.__EXPORTING)EXPUI.st.textContent="فيه تصدير متوقف محفوظ عند فريم "+(rec.i+1)+" من "+rec.params.total+" — «ابدأ التصدير» يكمّل منه (أو «امسح» من الشريط لو عايز تبدأ من الأول)"}).catch(()=>{})}catch(e){}
 const ev=new Event("change");EXPUI.el.querySelector("#exKind").dispatchEvent(ev);
}


// ===== widescreen -> vertical reel (blur-fill / smart pan / split) =====
function reelMake(c,mode){if(c.type!=="media")return;snap();const sx=S.w/S.h;
 const ar=(()=>{const el=c.el;const iw=el?.videoWidth||el?.naturalWidth||el?.width||16,ih=el?.videoHeight||el?.naturalHeight||el?.height||9;return iw/ih})();
 if(ar<=sx*1.05)return toast("الفيديو ده أصلا طولي أو قريب منه، مش محتاج تحويل");
 const i=S.tracks.findIndex(t=>t.id===c.track);
 const below=()=>{const tr={id:S.tid++,k:"media",n:KN.media+" "+(S.tracks.length+1)};S.tracks.splice(i+1,0,tr);return tr.id};
 const copy=()=>{const n={...c,p:JSON.parse(JSON.stringify(c.p)),id:S.uid++};delete n.kf;return n};
 delete c.kf;c.p.x=.5;c.p.y=.5;c.p.sc=1;
 if(mode==="fill"){c.p.fit="contain";const n=copy();n.p.fit="cover";n.p.vol=0;n.p.mute=true;n.filt="blur";n.track=below();n.p.sc=1.1;S.clips.push(n);toast("ملء بخلفية مموهة: المشهد كامل بدون قص")}
 else if(mode==="pan"){c.p.fit="cover";const span=ar/sx-1;const x=span/2*(1)+0;c.kf={x:[[0,span*.5/ar*ar,kfEase],[c.dur,-span*.5,kfEase]]};c.kf.x[0][1]=.5+span/2;c.kf.x[1][1]=.5-span/2;toast("تحريك تلقائي من اليسار لليمين (قص جزء من المشهد)")}
 else if(mode==="split"){c.p.fit="contain";c.p.y=.28;c.p.sc=1;const n=copy();n.p.fit="cover";n.p.vol=0;n.p.mute=true;n.p.y=.76;n.p.sc=1.35;n.track=below();S.clips.push(n);toast("تقسيم: المشهد كامل فوق وتكبير تحت")}
 buildTL();insp();req()}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="media")return;const el=$("#insp");if(el.querySelector("#reelB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="reelB" style="margin-top:10px"><h3>▮ تحويل لريل (9:16)</h3><div class="tb"><button data-r="fill">خلفية مموهة</button><button data-r="pan">بان تلقائي</button><button data-r="split">تقسيم</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">الفيديو العريض مستحيل يتحط كله في الشاشة الطولية من غير ما يصغر أو يتقص. خلفية مموهة = كامل بس أصغر. بان = ملء الشاشة بس بيقص الأطراف ويتحرك. تقسيم = الكامل فوق وتكبير تحت.</p></div>`);
 el.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>reelMake(c,b.dataset.r))})}

// ===== كاميرا المشهد: ٧ بريسِتس على أي عنصر مرئي (كي فريمات جاهزة) =====
const CAMPRESET={
 in:   ["دخلان بطيء",  {sc:[[0,1],[1,1.15]]}],
 turn: ["دوران ٣٦٠",   {rot:[[0,0],[1,360]]}],
 fwd:  ["تقدم للأمام", {sc:[[0,1],[1,1.35]]}],
 back: ["سحب للخلف",   {sc:[[0,1.35],[1,1]]}],
 rise: ["رفع لفوق",    {y:[[0,0.60],[1,0.40]]}],
 orbit:["لفة حوالين",  {x:[[0,0.34],[1,0.66]],sc:[[0,1.12],[1,1.12]]}],
 still:["ثابت",        {}]
};
function camPreset(c,id){const P=CAMPRESET[id];if(!P)return null;
 if(!c||!["media","bg","shape","text","studio"].includes(c.type)){try{toast("اختار عنصر مرئي الأول")}catch(e){}return null}
 snap();const D=Math.max(.2,c.dur||1),E=(typeof kfEase==="function"?kfEase:undefined);
 const kf={};for(const k in P[1])kf[k]=P[1][k].map(a=>[a[0]*D,a[1],E]);
 if(Object.keys(kf).length)c.kf=kf;else delete c.kf;
 try{buildTL()}catch(e){} try{insp()}catch(e){} try{req()}catch(e){}
 try{toast("كاميرا: "+P[0])}catch(e){}
 return {id:id,name:P[0],kf:c.kf||null};
}
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||!["media","bg","shape","text","studio"].includes(c.type))return;const el=$("#insp");if(!el||el.querySelector("#camB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="camB" style="margin-top:10px"><h3>⌾ كاميرا المشهد</h3><div class="tb">${Object.keys(CAMPRESET).map(k=>`<button data-cam="${k}">${CAMPRESET[k][0]}</button>`).join("")}</div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">البريسِت بيحط كي فريمين (بداية ونهاية العنصر) وبيتظبط على طوله. تقدر تعدّل أي قيمة بعد كده من كي فريمات.</p></div>`);
 el.querySelectorAll("[data-cam]").forEach(b=>b.onclick=()=>camPreset(c,b.dataset.cam));
 /* كاميرا 3D الحقيقية (مدار 360°) كان ليها لوحة وكود شغالين بس مفيش زرار بيفتحها،
    فالمستخدم مكانش يقدر يوصلها. الزرار ده بيفتح اللوحة اللي فيها المدار والكيفريمات. */
 el.insertAdjacentHTML("beforeend",`<div class="tcard" style="margin-top:10px"><h3>⌾ كاميرا 3D (مدار 360°)</h3><div class="tb"><button id="cam3Open">افتح كاميرا 3D</button><button id="cam3Orbit">مدار 360° جاهز</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">بتلف حوالي الطبقات اللي عليها 3D بعمق حقيقي، وكل إعداد ليه كيفريم وتخفيف.</p></div>`);
 const c3o=el.querySelector("#cam3Open");if(c3o)c3o.onclick=()=>{try{CAM3.paint();toast("كاميرا 3D: فعّل «تفعيل» وبعدها «مدار 360° كامل»")}catch(e){toast("كاميرا 3D مش متاحة: "+(e&&e.message||e))}};
 const c3r=el.querySelector("#cam3Orbit");if(c3r)c3r.onclick=()=>{try{CAM3.ensure3D&&CAM3.ensure3D();const st=CAM3.state();st.on=true;CAM3.orbit360();req()}catch(e){toast("مدار 360 فشل: "+(e&&e.message||e))}};
})}


// ===== blend modes + blur amount =====
const BMODES=[["","عادي"],["multiply","ضرب (غامق)"],["screen","شاشة (فاتح)"],["overlay","أوفرلاي"],["soft-light","ضوء ناعم"],["hard-light","ضوء حاد"],["color-dodge","تفتيح لوني"],["color-burn","حرق لوني"],["darken","الأغمق"],["lighten","الأفتح"],["difference","فرق"],["exclusion","استبعاد"],["hue","تدرج"],["saturation","تشبع"],["color","لون"],["luminosity","إضاءة"]];
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="bg"&&0)return;const el=$("#insp");if(!c||el.querySelector("#bmB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="bmB" style="margin-top:10px"><h3>◐ دمج وطمس</h3><label>وضع الدمج مع اللي تحته</label><select id="bmS">${BMODES.map(m=>`<option value="${m[0]}"${(c.p.bm||"")===m[0]?" selected":""}>${m[1]}</option>`).join("")}</select><label>طمس (Blur)</label><input type="range" id="blS" min="0" max="60" value="${c.p.bl||0}"><label>موشن بلور (على الحركة) <b id="mbV">${Math.round((c.p.mb||0)*100)}%</b></label><input type="range" id="mbS" min="0" max="600" step="10" value="${Math.round((c.p.mb||0)*100)}"><div style="color:var(--mu);font-size:11px;line-height:1.6">موشن بلور = تمويه اتجاهي بيتحسب من سرعة العنصر نفسه (حركة/كي فريمز/انتقال). 0 = مقفول.</div></div>`);
 $("#bmS").onchange=e=>{snap();c.p.bm=e.target.value||undefined;req()};$("#blS").oninput=e=>{c.p.bl=+e.target.value||undefined;req()};$("#blS").onchange=()=>snap();$("#mbS").oninput=e=>{c.p.mb=+e.target.value/100||undefined;$("#mbV").textContent=e.target.value+"%";req()};$("#mbS").onchange=()=>snap()})}

// ===== paper-style entrance/exit (procedural, transform-only; approximate: no real tearing/burning textures) =====
Object.assign(TRANS,{
 pp_print:{n:"ورق: طباعة (يتسحب من الطابعة)",f:(p,w,h)=>({a:clamp(p*4),clip:[0,0,w,h*eOut(p)],ty:-(1-eOut(p))*h*.04})},
 pp_drop:{n:"ورق: وقوع مترنح",f:(p,w,h)=>({a:clamp(p*3),ty:-(1-eOut(p))*h*.9,rot:Math.sin(p*9)*(1-p)*.25})},
 pp_flutter:{n:"ورق: رفرفة نازلة",f:(p,w,h)=>({a:clamp(p*3),ty:-(1-p)*h*.7,tx:Math.sin(p*14)*(1-p)*w*.12,rot:Math.cos(p*10)*(1-p)*.3})},
 pp_fold:{n:"ورق: فتح مطوي",f:(p,w)=>({a:clamp(p*3),sx:Math.max(.02,eOut(p)),clip:[w*(1-eOut(p))/2,-1e4,w*(1+eOut(p))/2,1e4]})},
 pp_page:{n:"ورق: قلب صفحة",f:p=>({a:clamp(p*2),sx:Math.max(.02,Math.abs(Math.cos((1-eOut(p))*Math.PI/2))),tx:-(1-p)*0})},
 pp_crumple:{n:"ورق: فرد من مكرمش",f:(p)=>({a:clamp(p*2),s:.35+.65*eBack(p),rot:(1-p)*.6,blur:(1-p)*10})},
 pp_burn:{n:"ورق: حرق (ظهور بوميض)",f:(p,w,h,t)=>({a:clamp(p*1.6)*(1-.25*(1-p)*Math.abs(Math.sin(t*38))),blur:(1-p)*14,s:1+(1-p)*.04})},
 pp_stick:{n:"ورق: لزقة سريعة",f:p=>({a:clamp(p*5),s:1+(1-eOut(p))*.45,rot:(1-eOut(p))*-.08})},
 pp_cornerL:{n:"ورق: يتسحب من ركن يسار",f:(p,w,h)=>({a:clamp(p*3),tx:-(1-eOut(p))*w*.6,ty:(1-eOut(p))*h*.4,rot:-(1-eOut(p))*.4})},
 pp_cornerR:{n:"ورق: يتسحب من ركن يمين",f:(p,w,h)=>({a:clamp(p*3),tx:(1-eOut(p))*w*.6,ty:-(1-eOut(p))*h*.4,rot:(1-eOut(p))*.4})},
 pp_shuffle:{n:"ورق: خلط وفرد",f:(p,w)=>({a:clamp(p*3),tx:Math.sin(p*Math.PI*3)*(1-p)*w*.25,rot:Math.sin(p*Math.PI*3)*(1-p)*.2,s:.8+.2*eOut(p)})},
 pp_roll:{n:"ورق: لفة تتفرد",f:(p,w,h)=>({a:clamp(p*3),clip:[0,0,w*eIO(p),h],sy:1+(1-p)*.08})},
 pp_tear:{n:"ورق: قطع ينزل (تقسيم)",f:(p,w,h)=>({a:clamp(p*3),clip:[0,0,w,h*(.5+.5*eOut(p))],ty:-(1-eOut(p))*h*.5,rot:(1-p)*.05})},
 pp_wobble:{n:"ورق: بندول",f:p=>({a:clamp(p*3),rot:Math.sin(p*12)*(1-p)*.35,s:.6+.4*eBack(p)})}
});

// ===== flags tab (flag-icons, MIT; lazy from jsDelivr CDN, needs internet; not bundled) =====
const FLAGCODES="af,ax,al,dz,as,ad,ao,ai,aq,ag,ar,am,aw,sh-ac,au,at,az,bs,bh,bd,bb,es-pv,by,be,bz,bj,bm,bt,bo,bq,ba,bw,bv,br,io,bn,bg,bf,bi,cv,kh,cm,ca,ic,es-ct,ky,cf,cefta,td,cl,cn,cx,cp,cc,co,km,ck,cr,hr,cu,cw,cy,cz,ci,cd,dk,dg,dj,dm,do,eac,ec,eg,sv,gb-eng,gq,er,ee,sz,et,eu,fk,fo,fm,fj,fi,fr,gf,pf,tf,ga,es-ga,gm,ge,de,gh,gi,gr,gl,gd,gp,gu,gt,gg,gn,gw,gy,ht,hm,va,hn,hk,hu,is,in,id,ir,iq,ie,im,il,it,jm,jp,je,jo,kz,ke,ki,xk,kw,kg,la,lv,arab,lb,ls,lr,ly,li,lt,lu,mo,mg,mw,my,mv,ml,mt,mh,mq,mr,mu,yt,mx,md,mc,mn,me,ms,ma,mz,mm,na,nr,np,nl,nc,nz,ni,ne,ng,nu,nf,kp,mk,gb-nir,mp,no,om,pc,pk,pw,pa,pg,py,pe,ph,pn,pl,pt,pr,qa,cg,ro,ru,rw,re,bl,sh-hl,sh,kn,lc,mf,pm,vc,ws,sm,st,sa,gb-sct,sn,rs,sc,sl,sg,sx,sk,si,sb,so,za,gs,kr,ss,es,lk,ps,sd,sr,sj,se,ch,sy,tw,tj,tz,th,tl,tg,tk,to,tt,sh-ta,tn,tm,tc,tv,tr,ug,ua,ae,gb,un,um,us,xx,uy,uz,vu,ve,vn,vg,vi,gb-wls,wf,eh,ye,zm,zw".split(",");const FLAGV="7.2.3",FLAGU=c=>`./vendor/flags/${c}.svg`;
let flagQ="";const _dn=(()=>{try{return new Intl.DisplayNames(["ar"],{type:"region"})}catch(e){return null}})();
const flagName=c=>{try{return _dn?_dn.of(c.toUpperCase())||c.toUpperCase():c.toUpperCase()}catch(e){return c.toUpperCase()}};
{const _bg=buildGrid;buildGrid=function(){_bg();if(tab!=="flags")return;const g=$("#grid");g.innerHTML="";
 const s=document.createElement("div");s.className="it";s.style.gridColumn="1/-1";s.innerHTML=`<div style="padding:8px"><input id="fq" placeholder="ابحث عن دولة" value="${flagQ}" style="width:100%"><div style="color:var(--mu);font-size:11px;margin-top:4px">${FLAGCODES.length} علم (MIT، flag-icons). بيتحمل من الإنترنت أول ما تختاره.</div></div>`;g.appendChild(s);
 const list=FLAGCODES.filter(c=>!flagQ||flagName(c).includes(flagQ)||c.includes(flagQ.toLowerCase()));
 list.forEach(c=>{const im=document.createElement("img");im.loading="lazy";im.src=FLAGU(c);im.style.cssText="width:100%;height:70px;object-fit:contain";const it=item(flagName(c),im,async()=>{const el=new Image();el.crossOrigin="anonymous";el.src=FLAGU(c);try{await el.decode()}catch(e){return toast("محتاج إنترنت لتحميل العلم")}
  snap();addClip({type:"media",track:"media",kind:"image",name:flagName(c),el,p:{sc:.6}});buildTL();req()});g.appendChild(it)});
 $("#fq").oninput=e=>{flagQ=e.target.value;const p=e.target.selectionStart;buildGrid();const q=$("#fq");q.focus();q.setSelectionRange(p,p)}}}

// ===== social icons tab (simple-icons CC0, lazy from jsDelivr; logos stay trademarks of their owners) =====
const SIC={"appstore": ["App Store", "0D96F6"], "applemusic": ["Apple Music", "FA243C"], "behance": ["Behance", "1769FF"], "bitcoin": ["Bitcoin", "F7931A"], "canva": ["Canva", "00C4CC"], "discord": ["Discord", "5865F2"], "dribbble": ["Dribbble", "EA4C89"], "ethereum": ["Ethereum", "3C3C3D"], "facebook": ["Facebook", "0866FF"], "figma": ["Figma", "F24E1E"], "github": ["GitHub", "181717"], "gmail": ["Gmail", "EA4335"], "google": ["Google", "4285F4"], "googlemaps": ["Google Maps", "4285F4"], "googleplay": ["Google Play", "414141"], "instagram": ["Instagram", "FF0069"], "kick": ["Kick", "53FC19"], "line": ["LINE", "00C300"], "linkedin": ["LinkedIn", "0A66C2"], "medium": ["Medium", "000000"], "messenger": ["Messenger", "00B2FF"], "netflix": ["Netflix", "E50914"], "openai": ["OpenAI", "412991"], "patreon": ["Patreon", "000000"], "paypal": ["PayPal", "003087"], "pinterest": ["Pinterest", "BD081C"], "reddit": ["Reddit", "FF4500"], "signal": ["Signal", "3B45FD"], "snapchat": ["Snapchat", "FFFC00"], "soundcloud": ["SoundCloud", "FF5500"], "spotify": ["Spotify", "1ED760"], "substack": ["Substack", "FF6719"], "telegram": ["Telegram", "26A5E4"], "threads": ["Threads", "000000"], "tiktok": ["TikTok", "000000"], "tumblr": ["Tumblr", "36465D"], "twitch": ["Twitch", "9146FF"], "viber": ["Viber", "7360F2"], "vimeo": ["Vimeo", "1AB7EA"], "wechat": ["WeChat", "07C160"], "whatsapp": ["WhatsApp", "25D366"], "x": ["X", "000000"], "youtube": ["YouTube", "FF0000"]};const SICV="13.21.0";let sicStyle="3d";
async function sicRender(slug,style){const [title,hex]=SIC[slug];const t=await (await fetch(`./vendor/sicons/${slug}.svg`)).text();
 const col=style==="flat"?"#"+hex:"#ffffff";const svg=t.replace("<svg",`<svg fill="${col}"`);const u=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));const im=new Image();im.src=u;await im.decode();
 const N=512,k=document.createElement("canvas");k.width=k.height=N;const g=k.getContext("2d");
 if(style==="3d"){const b="#"+hex;g.save();g.shadowColor="rgba(0,0,0,.45)";g.shadowBlur=36;g.shadowOffsetY=22;const gr=g.createLinearGradient(0,40,0,N-40);gr.addColorStop(0,"#ffffff55");gr.addColorStop(.08,b);gr.addColorStop(1,b);g.fillStyle=b;g.beginPath();g.roundRect(46,36,N-92,N-92,96);g.fill();g.restore();
  const sh=g.createLinearGradient(0,36,0,N);sh.addColorStop(0,"rgba(255,255,255,.45)");sh.addColorStop(.5,"rgba(255,255,255,0)");sh.addColorStop(1,"rgba(0,0,0,.35)");g.fillStyle=sh;g.beginPath();g.roundRect(46,36,N-92,N-92,96);g.fill();
  g.save();g.shadowColor="rgba(0,0,0,.5)";g.shadowBlur=14;g.shadowOffsetY=8;g.drawImage(im,136,126,240,240);g.restore()}
 else g.drawImage(im,64,64,N-128,N-128);
 URL.revokeObjectURL(u);return k}
{const _bg2=buildGrid;buildGrid=function(){_bg2();if(tab!=="icons")return;const g=$("#grid");g.innerHTML="";
 const s=document.createElement("div");s.className="it";s.style.gridColumn="1/-1";s.innerHTML=`<div style="padding:8px"><div class="row"><button id="sc3" class="${sicStyle==="3d"?"on":""}">شكل 3D تقريبي</button><button id="scf" class="${sicStyle==="flat"?"on":""}">مسطح بلون الشعار</button></div><div style="color:var(--mu);font-size:11px;margin-top:4px;line-height:1.6">${Object.keys(SIC).length} أيقونة (simple-icons، CC0). الشعارات علامات تجارية لأصحابها، استخدمها بحذر. شكل 3D هنا تأثير ظل وتدرج مرسوم بالكود، مش مجسم حقيقي.</div></div>`;g.appendChild(s);
 $("#sc3").onclick=()=>{sicStyle="3d";buildGrid()};$("#scf").onclick=()=>{sicStyle="flat";buildGrid()};
 Object.keys(SIC).forEach(slug=>{const ph=document.createElement("div");ph.style.cssText="height:70px;display:flex;align-items:center;justify-content:center";const it=item(SIC[slug][0],ph,async()=>{try{const k=await sicRender(slug,sicStyle);const im=new Image();im.src=k.toDataURL();await im.decode();snap();addClip({type:"media",track:"media",kind:"image",name:SIC[slug][0],el:im,p:{sc:.5}});buildTL();req()}catch(e){toast("محتاج إنترنت لتحميل الأيقونة")}});g.appendChild(it);
  sicRender(slug,sicStyle).then(k=>{k.style.cssText="height:70px;width:70px";ph.appendChild(k)}).catch(()=>{ph.textContent="⚠"})})}}

// ===== simple background removal for still images (corner-colour flood fill; works on plain backgrounds only) =====
async function bgCut(c,tol){const el=c.el;if(!el||!(c.kind==="image"||el.tagName==="IMG"))return toast("متاح للصور بس");const W=el.naturalWidth||el.width,H=el.naturalHeight||el.height,sc=Math.min(1,1600/Math.max(W,H)),w=Math.round(W*sc),h=Math.round(H*sc);
 const k=document.createElement("canvas");k.width=w;k.height=h;const g=k.getContext("2d",{willReadFrequently:true});g.drawImage(el,0,0,w,h);const id=g.getImageData(0,0,w,h),d=id.data;
 const px=(x,y)=>(y*w+x)*4;const cs=[[0,0],[w-1,0],[0,h-1],[w-1,h-1]].map(([x,y])=>d.slice(px(x,y),px(x,y)+3));
 const seen=new Uint8Array(w*h),st=[];const near=(i)=>cs.some(r=>Math.hypot(d[i]-r[0],d[i+1]-r[1],d[i+2]-r[2])<=tol);
 const push=(x,y)=>{const p=y*w+x;if(!seen[p]&&near(p*4)){seen[p]=1;st.push(p)}};
 for(let x=0;x<w;x++){push(x,0);push(x,h-1)}for(let y=0;y<h;y++){push(0,y);push(w-1,y)}
 while(st.length){const p=st.pop(),x=p%w,y=(p/w)|0;if(x>0)push(x-1,y);if(x<w-1)push(x+1,y);if(y>0)push(x,y-1);if(y<h-1)push(x,y+1)}
 let cut=0;for(let p=0;p<w*h;p++)if(seen[p]){d[p*4+3]=0;cut++}
 // soften edge by 1px
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const p=y*w+x;if(!seen[p]&&(seen[p-1]||seen[p+1]||seen[p-w]||seen[p+w]))d[p*4+3]=150}
 g.putImageData(id,0,0);const im=new Image();im.src=k.toDataURL("image/png");await im.decode();snap();c.el=im;c.p.cut=1;req();toast(`اتشال ${Math.round(cut*100/(w*h))}% من الصورة كخلفية`);return cut/(w*h)}
function bcBuild(){const c=sel();if(!c||c.type!=="media"||!(c.kind==="image"||(c.el&&c.el.tagName==="IMG")))return;const el=$("#insp");if(el.querySelector("#bcB"))return;
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="bcB" style="margin-top:10px"><h3>${IG('scissors',14)} شيل الخلفية (بسيط)</h3><label>الحساسية</label><input type="range" id="bcT" min="8" max="120" value="40"><div class="tb"><button id="bcG">شيل الخلفية</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">بيشتغل كويس لو الخلفية لون واحد أو قريب منه (حواف الصورة). مش بيفصل شخص من خلفية معقدة، ده محتاج موديل ذكاء اصطناعي وهييجي في مرحلة لاحقة. يمكنك التراجع بـ Ctrl+Z.</p></div>`);
 $("#bcG").onclick=()=>bgCut(c,+$("#bcT").value)}
 const _i3=insp;
 window.insp=function(){_i3();try{bcBuild()}catch(e){}};
 try{const _bh=document.getElementById("insp");if(_bh)new MutationObserver(function(){try{bcBuild()}catch(e){}}).observe(_bh,{childList:true,subtree:true})}catch(e){}

// ===== in-editor voice-over via the user's OWN Gemini key (key stays in this browser's localStorage; never in the repo) =====
const GV=[["Charon","Informative"],["Zephyr","Bright"],["Puck","Upbeat"],["Kore","Firm"],["Fenrir","Excitable"],["Leda","Youthful"],["Orus","Firm"],["Aoede","Breezy"],["Callirrhoe","Easy-going"],["Autonoe","Bright"],["Enceladus","Breathy"],["Iapetus","Clear"],["Umbriel","Easy-going"],["Algieba","Smooth"],["Despina","Smooth"],["Erinome","Clear"],["Algenib","Gravelly"],["Rasalgethi","Informative"],["Laomedeia","Upbeat"],["Achernar","Soft"],["Alnilam","Firm"],["Schedar","Even"],["Gacrux","Mature"],["Pulcherrima","Forward"],["Achird","Friendly"],["Zubenelgenubi","Casual"],["Vindemiatrix","Gentle"],["Sadachbia","Lively"],["Sadaltager","Knowledgeable"],["Sulafat","Warm"]];
const TTSM="gemini-3.8-flash-tts",TTSURL="https://generativelanguage.googleapis.com/v1beta/interactions";
function ttsSplit(t,max=4500){const out=[];let cur="";for(const s of t.split(/(?<=[.!?؟۔\n])/)){if((cur+s).length>max&&cur){out.push(cur);cur=""}cur+=s}if(cur.trim())out.push(cur);return out.map(x=>x.trim()).filter(Boolean)}
async function ttsOne(text,voice,style,key){
 const body={model:TTSM,input:[{type:"user_input",content:[{type:"text",text,annotations:style?[{type:"speech_metadata",style}]:[]}]}],response_format:{type:"audio"},generation_config:{speech_config:[{voice}]}};
 const r=await fetch(TTSURL,{method:"POST",headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error?.message||("HTTP "+r.status));
 let d=null;for(const s of j.steps||[])for(const c of s.content||[])if(c.type==="audio"&&c.data)d=c.data;if(!d)throw new Error("الرد مفيهوش صوت");
 const bin=atob(d),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return await ac().decodeAudioData(u.buffer)}
function ttsConcat(bufs){if(bufs.length===1)return bufs[0];const sr=bufs[0].sampleRate,n=bufs.reduce((s,b)=>s+b.length+Math.round(sr*.25),0),o=ac().createBuffer(1,n,sr),ch=o.getChannelData(0);let p=0;for(const b of bufs){ch.set(b.getChannelData(0),p);p+=b.length+Math.round(sr*.25)}return o}
// ===== v0.10.0: quick controls, 3-axis rotation, preview context menu, non-destructive crop on preview =====
window.__cropEdit=null;
const cropOf=c=>({x0:c.p.kx0||0,y0:c.p.ky0||0,x1:c.p.kx1??1,y1:c.p.ky1??1});
function cropStart(c){if(c.type!=="media")return;window.__cropEdit=c.id;S.sel=c.id;buildTL();insp();qcShow();req();toast("اسحب حواف أو زوايا الإطار على المعاينة. دوس تم لما تخلص")}
function cropEnd(){window.__cropEdit=null;qcShow();insp();req()}
function cropReset(c){snap();delete c.p.kx0;delete c.p.ky0;delete c.p.kx1;delete c.p.ky1;insp();req()}
{const _sb=selBox;selBox=function(){const c=sel();if(window.__cropEdit&&c&&c.id===window.__cropEdit&&c.type==="media"){const b=gbox(c);if(!b)return;const k=kcss(),r=cropOf(c);
  const W=(fx,fy)=>toWorld(b,(fx-.5)*b.w,(fy-.5)*b.h);cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
  cx.beginPath();[[0,0],[1,0],[1,1],[0,1]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();
  [[r.x0,r.y0],[r.x0,r.y1],[r.x1,r.y1],[r.x1,r.y0]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();cx.fillStyle="rgba(0,0,0,.6)";cx.fill("evenodd");
  cx.lineWidth=2.5*k;cx.strokeStyle="#ffd166";cx.setLineDash([]);cx.beginPath();[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]].forEach(([a,b2],i)=>{const p=W(a,b2);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])});cx.closePath();cx.stroke();
  for(const[hx,hy]of cropHandles(r)){const p=W(hx,hy);cx.beginPath();cx.rect(p[0]-9*k,p[1]-9*k,18*k,18*k);cx.fillStyle="#ffd166";cx.fill();cx.strokeStyle="#fff";cx.lineWidth=2*k;cx.stroke()}cx.restore();return}
  _sb()}}
const cropHandles=r=>{const mx=(r.x0+r.x1)/2,my=(r.y0+r.y1)/2;return[[r.x0,r.y0],[mx,r.y0],[r.x1,r.y0],[r.x1,my],[r.x1,r.y1],[mx,r.y1],[r.x0,r.y1],[r.x0,my]]};
{let dr=null;const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*S.w,(e.clientY-r.top)/r.height*S.h]};
 cv.addEventListener("pointerdown",e=>{const c=sel();if(!window.__cropEdit||!c||c.id!==window.__cropEdit)return;e.stopImmediatePropagation();e.preventDefault();const b=gbox(c);if(!b)return;const[x,y]=pt(e),k=kcss(),[lx,ly]=toLocal(b,x,y),fx=lx/b.w+.5,fy=ly/b.h+.5,r=cropOf(c);
  let hit=-1;cropHandles(r).forEach(([hx,hy],i)=>{if(Math.hypot((hx-fx)*b.w,(hy-fy)*b.h)<24*k&&hit<0)hit=i});
  let mode=hit>=0?hit:(fx>r.x0&&fx<r.x1&&fy>r.y0&&fy<r.y1?"m":null);if(mode===null)return;snap();dr={c,b,mode,fx0:fx,fy0:fy,r,id:e.pointerId};cv.setPointerCapture(e.pointerId)},true);
 cv.addEventListener("pointermove",e=>{if(!dr||e.pointerId!==dr.id)return;e.stopImmediatePropagation();const{c,b,mode,r}=dr,[x,y]=pt(e),[lx,ly]=toLocal(b,x,y),fx=clamp(lx/b.w+.5),fy=clamp(ly/b.h+.5),m=.04;let n={...r};
  if(mode==="m"){const dx=fx-dr.fx0,dy=fy-dr.fy0,w=r.x1-r.x0,h=r.y1-r.y0;n.x0=clamp(r.x0+dx,0,1-w);n.y0=clamp(r.y0+dy,0,1-h);n.x1=n.x0+w;n.y1=n.y0+h}
  else{const L=[0,1,2,7].includes(mode),R=[2,3,4].includes(mode),T=[0,1,2].includes(mode),B=[4,5,6].includes(mode),Lf=[0,6,7].includes(mode);
   if(Lf)n.x0=Math.min(fx,r.x1-m);if(R)n.x1=Math.max(fx,r.x0+m);if(T)n.y0=Math.min(fy,r.y1-m);if(B)n.y1=Math.max(fy,r.y0+m)}
  c.p.kx0=n.x0;c.p.ky0=n.y0;c.p.kx1=n.x1;c.p.ky1=n.y1;req()},true);
 const up=e=>{if(dr&&e.pointerId===dr.id){dr=null;insp()}};cv.addEventListener("pointerup",up,true);cv.addEventListener("pointercancel",up,true)}
addEventListener("keydown",e=>{if(e.key==="Escape"&&window.__cropEdit)cropEnd()});
// quick controls box
const qc=document.createElement("div");qc.id="qc";
qc.style.cssText="position:fixed;z-index:60;display:none;flex-direction:column;gap:8px;padding:10px 12px;border-radius:18px;background:linear-gradient(160deg,#252a4af2,#161a32f5);backdrop-filter:blur(10px);border:1px solid #ffffff22;color:#fff;font-size:12px;box-shadow:0 14px 30px #000a,inset 0 1px 0 #ffffff26;direction:rtl;touch-action:none;min-width:170px";
document.body.appendChild(qc);
const QCK="goby.qc.v1";
let QCS=(()=>{try{return JSON.parse(localStorage.getItem(QCK)||"{}")}catch(e){return {}}})();
const qcSave=()=>{try{localStorage.setItem(QCK,JSON.stringify(QCS))}catch(e){}};
function qcApply(){
 const sc=QCS.sc||1;
 qc.style.fontSize=(12*sc)+"px";
 qc.querySelectorAll("input[type=range]").forEach(r=>{r.style.width=(118*sc)+"px"});
 qc.querySelectorAll(".qcl,.qcv").forEach(e=>{e.style.fontSize=(11*sc)+"px"});
 if(QCS.x!=null&&QCS.y!=null){qc.style.left=QCS.x+"px";qc.style.top=QCS.y+"px";qc.dataset.pinned="1"}
}
function qcWire(){
 const hd=qc.querySelector("#qcHd"),rs=qc.querySelector("#qcRs");
 if(hd)hd.onpointerdown=e=>{
  if(e.target.closest("button"))return;
  e.preventDefault();const r=qc.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
  try{hd.setPointerCapture(e.pointerId)}catch(_){}
  const mv=ev=>{QCS.x=Math.max(0,Math.min(innerWidth-40,ev.clientX-dx));QCS.y=Math.max(0,Math.min(innerHeight-40,ev.clientY-dy));qc.style.left=QCS.x+"px";qc.style.top=QCS.y+"px"};
  const up=()=>{hd.removeEventListener("pointermove",mv);hd.removeEventListener("pointerup",up);qcSave()};
  hd.addEventListener("pointermove",mv);hd.addEventListener("pointerup",up);
 };
 if(rs)rs.onpointerdown=e=>{
  e.preventDefault();try{rs.setPointerCapture(e.pointerId)}catch(_){}
  const x0=e.clientX,s0=QCS.sc||1;
  const mv=ev=>{QCS.sc=Math.max(.75,Math.min(1.9,s0+(ev.clientX-x0)/140));qcApply()};
  const up=()=>{rs.removeEventListener("pointermove",mv);rs.removeEventListener("pointerup",up);qcSave()};
  rs.addEventListener("pointermove",mv);rs.addEventListener("pointerup",up);
 };
}
function qcShow(){const c=sel();const ok=c&&boxy(c);if(!ok){qc.style.display="none";return}
 const P=curP(c);
 if(window.__cropEdit===c.id){qc.innerHTML=`<div class="qchd" id="qcHd"><span class="qcgrip">⠿</span><b>وضع القص</b></div><div class="ds-acts" style="margin-top:6px"><button class="ds-btn pri" id="qcD">تم</button><button class="ds-btn gh" id="qcR">إعادة ضبط</button></div><i class="qcrs" id="qcRs"></i>`;qc.style.display="flex";qcApply();qcWire();$("#qcD").onclick=cropEnd;$("#qcR").onclick=()=>cropReset(c)}
 else{
  qc.innerHTML=`<div class="qchd" id="qcHd"><span class="qcgrip">⠿</span><b>معاينة سريعة</b><span class="qchint" id="qcHint">اسحب من هنا للنقل · الزاوية للتكبير</span></div>
   <div class="qcrow"><span class="qcl">تكبير</span><b class="qcv" id="qsv">${Math.round((P.sc||1)*100)}%</b><input id="qs" type="range" min="10" max="400" value="${Math.round((P.sc||1)*100)}"></div>
   <div class="qcrow"><span class="qcl">الشفافية</span><b class="qcv" id="qov">${Math.round((P.op??1)*100)}%</b><input id="qo" type="range" min="0" max="100" value="${Math.round((P.op??1)*100)}"></div>
   <i class="qcrs" id="qcRs"></i>`;
  qc.style.display="flex";qcApply();qcWire();
  $("#qs").oninput=e=>{setProp(c,"sc",+e.target.value/100);$("#qsv").textContent=e.target.value+"%";req()};$("#qs").onchange=()=>snap();
  $("#qo").oninput=e=>{setProp(c,"op",+e.target.value/100);$("#qov").textContent=e.target.value+"%";req()};$("#qo").onchange=()=>snap();
 }
 if(QCS.x==null){const r=cv.getBoundingClientRect();qc.style.left=Math.max(4,r.left+r.width/2-qc.offsetWidth/2)+"px";qc.style.top=Math.max(4,r.top+6)+"px"}}

{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){qcShow();const c=sel();if(!c||!(c.type==="media"||c.type==="text"||c.type==="shape"))return;const el=$("#insp");if(el.querySelector("#rotB"))return;
 const P=curP(c),dg=a=>Math.round(((a%360)+360)%360),z=dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI));
 el.insertAdjacentHTML("beforeend",`<div class="tcard" id="rotB" style="margin-top:10px"><h3>⟳ تدوير 360° (X/Y/Z)</h3><div class="tb"><button data-q="l">↶ 90 يسار</button><button data-q="r">↷ 90 يمين</button><button data-q="h">قلب أفقي</button><button data-q="v">قلب رأسي</button></div>
 <label>Z (في مستوى الشاشة) <b id="rzv">${z}°</b></label><input type="range" id="rz" min="0" max="360" value="${z}"><label>X (ميل رأسي) <b id="rxv">${dg(P.rx||0)}°</b></label><input type="range" id="rx" min="0" max="360" value="${dg(P.rx||0)}"><label>Y (ميل أفقي) <b id="ryv">${dg(P.ry||0)}°</b></label><input type="range" id="ry" min="0" max="360" value="${dg(P.ry||0)}">
 <p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">Z تدوير حقيقي. X وY تقريب ثنائي الأبعاد (تقصير وميل)، مش منظور 3D حقيقي.</p></div>`);
 const setZ=d=>{setProp(c,"rot",d*(c.kf&&c.kf.rot?1:Math.PI/180))};
 $("#rz").oninput=e=>{setZ(+e.target.value);$("#rzv").textContent=e.target.value+"°";req()};$("#rx").oninput=e=>{c.p.rx=+e.target.value;$("#rxv").textContent=e.target.value+"°";req()};$("#ry").oninput=e=>{c.p.ry=+e.target.value;$("#ryv").textContent=e.target.value+"°";req()};
 ["rz","rx","ry"].forEach(i=>$("#"+i).onchange=()=>snap());
 el.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{snap();const q=b.dataset.q;if(q==="l")setZ(dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI)-90));if(q==="r")setZ(dg((P.rot||0)*(c.kf&&c.kf.rot?1:180/Math.PI)+90));if(q==="h")c.p.ry=((c.p.ry||0)+180)%360;if(q==="v")c.p.rx=((c.p.rx||0)+180)%360;insp();req()});
 if(c.type==="media"){const cr=cropOf(c);el.insertAdjacentHTML("beforeend",`<div class="tcard" id="cropB" style="margin-top:10px"><h3>▣ قص (غير مدمر)</h3><div class="tb"><button id="cpE">${cr.x0||cr.y0||cr.x1<1||cr.y1<1?"عدّل القص":"ابدأ القص"}</button><button id="cpR">إلغاء القص</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">القص على العنصر ده بس على التايم لاين. الملف الأصلي ما بيتغيرش، وتقدر ترجع وتعدل في أي وقت.</p></div>`);$("#cpE").onclick=()=>cropStart(c);$("#cpR").onclick=()=>cropReset(c)}})}
addEventListener("resize",()=>qcShow());
// preview context menu + new items
{const _sc=showCM;showCM=function(x,y,c){_sc(x,y,c);if(!["text","shape","media"].includes(c.type))return;const add=(l,f)=>{const b=document.createElement("button");b.innerHTML=ICON("fx",24)+"<span>"+l+"</span>";b.onclick=()=>{hideCM();f()};cm.insertBefore(b,cm.lastElementChild.previousElementSibling||null)};
  add(c.p.sh?"إلغاء الظل":"إضافة ظل",()=>{snap();c.p.sh=c.p.sh?undefined:24;insp();req()});
  add(c.p.ac?"إلغاء اللون التلقائي":"لون تلقائي",()=>{snap();c.p.ac=c.p.ac?undefined:1;insp();req()});
  if(c.type==="media"&&c.kind==="image")add("شيل خلفية الصورة",()=>bgCut(c,40));
  if(c.type==="media")add(c.p.kx0||c.p.ky0||c.p.kx1<1||c.p.ky1<1?"تعديل القص":"قص (على المعاينة)",()=>cropStart(c))}}
cv.addEventListener("contextmenu",e=>{if(S.playing)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*S.w,y=(e.clientY-r.top)/r.height*S.h,h=hitClip(x,y);if(!h)return;e.preventDefault();cmOpen(e.clientX,e.clientY,h)});

// ===== floating / pinnable / resizable preview =====
{const prev=$("#prev");prev.style.position="relative";prev.style.overflow="hidden";
 let PV={on:false,x:20,y:40,w:260,lock:false};try{PV={...PV,...JSON.parse(localStorage.montage_pv||"{}")}}catch(e){}
 const bar=document.createElement("div");bar.id="pvBar";bar.style.cssText="position:absolute;z-index:7;display:none;height:26px;align-items:center;gap:6px;padding:0 8px;border-radius:10px 10px 0 0;background:linear-gradient(160deg,#4b5cff,#8a4bff);color:#fff;font-size:10px;white-space:nowrap;overflow:hidden;touch-action:none;cursor:grab;user-select:none;direction:rtl";
 bar.innerHTML=`<span style="flex:1;overflow:hidden">⠿ اسحب</span><button id="pvLk" style="padding:0 6px;background:#0004;border-radius:6px">${IG('pin',14)}</button><button id="pvDk" style="padding:0 6px;background:#0004;border-radius:6px">⤓ تثبيت مكانها</button>`;
 const hd=document.createElement("div");hd.id="pvH";hd.style.cssText="position:absolute;z-index:7;display:none;width:22px;height:22px;border-radius:6px;background:#ffd166;border:2px solid #fff;touch-action:none;cursor:nwse-resize";
 prev.appendChild(bar);prev.appendChild(hd);
 const save=()=>localStorage.montage_pv=JSON.stringify(PV);
 const clampPV=()=>{const R=prev.getBoundingClientRect();PV.w=Math.max(100,Math.min(PV.w,R.width-10,(R.height-34)*S.w/S.h));const h=PV.w*S.h/S.w;PV.x=Math.max(0,Math.min(PV.x,R.width-PV.w));PV.y=Math.max(28,Math.min(PV.y,R.height-h))};
 window.applyPV=function(){const on=PV.on;if(!on){cv.style.position=cv.style.left=cv.style.top=cv.style.width=cv.style.height=cv.style.zIndex="";cv.style.maxWidth=cv.style.maxHeight="";bar.style.display=hd.style.display="none";$("#bFl")&&($("#bFl").classList.remove("on"));return}
  clampPV();Object.assign(cv.style,{position:"absolute",left:PV.x+"px",top:PV.y+"px",width:PV.w+"px",height:"auto",maxWidth:"none",maxHeight:"none",zIndex:5});const h=PV.w*S.h/S.w;
  Object.assign(bar.style,{display:"flex",left:PV.x+"px",top:(PV.y-26)+"px",width:PV.w+"px",cursor:PV.lock?"default":"grab"});Object.assign(hd.style,{display:PV.lock?"none":"block",left:(PV.x+PV.w-14)+"px",top:(PV.y+h-14)+"px"});
  $("#pvLk").innerHTML=(PV.lock?IGF("lock",13):IG("pin",13))+" "+(PV.lock?"مثبت":"تثبيت");$("#bFl")&&$("#bFl").classList.add("on")};
 let dg=null;bar.addEventListener("pointerdown",e=>{if(PV.lock||e.target.tagName==="BUTTON")return;dg={m:"m",x:e.clientX,y:e.clientY,px:PV.x,py:PV.y};bar.setPointerCapture(e.pointerId)});
 bar.addEventListener("pointermove",e=>{if(!dg||dg.m!=="m")return;PV.x=dg.px+e.clientX-dg.x;PV.y=dg.py+e.clientY-dg.y;applyPV()});bar.addEventListener("pointerup",()=>{if(dg){dg=null;save()}});
 hd.addEventListener("pointerdown",e=>{if(PV.lock)return;dg={m:"r",x:e.clientX,w:PV.w};hd.setPointerCapture(e.pointerId)});
 hd.addEventListener("pointermove",e=>{if(!dg||dg.m!=="r")return;PV.w=dg.w+(e.clientX-dg.x);applyPV();req()});hd.addEventListener("pointerup",()=>{if(dg){dg=null;save()}});
 $("#pvLk").onclick=()=>{PV.lock=!PV.lock;save();applyPV()};$("#pvDk").onclick=()=>{PV.on=false;save();applyPV()};
 $("#ctl").insertAdjacentHTML("beforeend",`<button id="bFl" title="معاينة عائمة">⧉ عائمة</button>`);
 $("#bFl").onclick=()=>{if(!PV.on){const R=prev.getBoundingClientRect(),c=cv.getBoundingClientRect();PV.x=c.left-R.left;PV.y=c.top-R.top;PV.w=c.width;PV.on=true}else PV.on=false;save();applyPV();req()};
 const _sz=sizeCanvas;sizeCanvas=function(){_sz();applyPV()};addEventListener("resize",()=>PV.on&&applyPV());
 window.__pv=PV;if(PV.on)setTimeout(applyPV,50)}

// ===== Lottie import (lottie-web MIT, loaded lazily from CDN on first .json import) =====
let _lotP=null;function lotLoad(){return _lotP||(_lotP=new Promise((ok,no)=>{const s=document.createElement("script");s.src="./vendor/lottie.min.js";s.onload=()=>ok(window.lottie);s.onerror=()=>{_lotP=null;no(new Error("مكتبة Lottie مش موجودة في vendor"))};document.head.appendChild(s)}))}
async function lottieAdd(f){const d=JSON.parse(await f.text());if(!(d&&d.v&&Array.isArray(d.layers)))throw new Error("الملف ده مش Lottie صالح");const L=await lotLoad();
 const k=document.createElement("canvas");const sc=Math.min(2,1080/Math.max(d.w||512,d.h||512));k.width=Math.round((d.w||512)*sc);k.height=Math.round((d.h||512)*sc);const g=k.getContext("2d");g.scale(sc,sc);
 const an=L.loadAnimation({renderer:"canvas",loop:false,autoplay:false,animationData:d,rendererSettings:{context:g,clearCanvas:true,scaleMode:"noScale"}});
 await new Promise(r=>{if(an.isLoaded)r();else{an.addEventListener("DOMLoaded",r);setTimeout(r,1500)}});an.goToAndStop(0,true);
 const dur=Math.max(.5,Math.min(60,an.totalFrames/(an.frameRate||30)));snap();addClip({type:"media",track:"media",kind:"image",el:k,lot:an,name:f.name,dur,p:{fit:"contain"}});buildTL();req();toast("اتضاف Lottie: "+dur.toFixed(1)+" ث")}
{const _imp=importFiles;importFiles=async function(files){const rest=[];for(const f of files){if(/\.(json|lottie)$/i.test(f.name)){try{await lottieAdd(f)}catch(e){toast(e.message)}}else rest.push(f)}if(rest.length)return _imp(rest)}}

// ===== captions: script auto-split, SRT import/export, animation presets (all in-house) =====
const CAPP=[["كلاسيك كبسولة",{size:64,col:"#ffffff",pill:"#000b",anim:"fadeUp",animOut:"none",animD:.25}],["يوتيوب أصفر",{size:70,col:"#ffe14d",stroke:"#000",anim:"pop",animD:.2}],["نيون",{size:68,col:"#ffffff",glow:"#6c8cff",anim:"blurIn",animD:.3}],["كتابة حرف حرف",{size:64,col:"#ffffff",pill:"#000a",anim:"type",animD:.6}],["انزلاق يمين",{size:64,col:"#ffffff",pill:"#e63a7acc",anim:"slideR",animD:.3}],["سقوط مرتد",{size:68,col:"#fff",stroke:"#111",anim:"drop",animD:.5}],["زوم",{size:72,col:"#fff",stroke:"#000",anim:"zoom",animD:.3}],["بسيط",{size:58,col:"#ffffff",anim:"fadeUp",animD:.2}]];
let capSel=0;
function capClips(){return S.clips.filter(c=>c.type==="text"&&c.cap).sort((a,b)=>a.start-b.start)}
function capSplit(txt,maxW){const words=txt.replace(/\s+/g," ").trim().split(" ").filter(Boolean),out=[];let cur=[];for(const w of words){cur.push(w);if(cur.length>=maxW||/[.!?؟،,:؛]$/.test(w)){out.push(cur.join(" "));cur=[]}}if(cur.length)out.push(cur.join(" "));return out}
let capMode="line";
function capAdd(lines,start,span){snap();const p=CAPP[capSel][1];
 const flat=[];lines.forEach((l,li)=>l.split(" ").filter(Boolean).forEach(s=>flat.push({s,li})));
 const tot=flat.reduce((a,w)=>a+Math.max(2,w.s.length)+1,0),unit=span?span/tot:.07;let t=start;
 flat.forEach(w=>{w.d=Math.max(.18,(Math.max(2,w.s.length)+1)*unit);w.t=t;t+=w.d});
 let n=0;
 lines.forEach((l,li)=>{const ws=flat.filter(w=>w.li===li);if(!ws.length)return;const st=ws[0].t,last=ws[ws.length-1],en=last.t+last.d;
  addClip({type:"text",track:"text",text:l,start:st,dur:en-st,cap:true,words:ws.map(w=>({s:w.s,t:+(w.t-st).toFixed(3),d:+w.d.toFixed(3)})),p:{...p,y:.8,cm:capMode}},false);n++});
 buildTL();req();toast(n+" سطر ترجمة")}
function capApply(){snap();capClips().forEach(c=>{const y=c.p.y;c.p={...CAPP[capSel][1],y,cm:capMode};if(!c.words||!c.words.length)c.words=capWords(c.text,c.dur)});req();insp();toast("اتطبق الستايل على "+capClips().length+" سطر")}
const fmtT=s=>{s=Math.max(0,s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sc=Math.floor(s%60),ms=Math.round((s%1)*1000);return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sc).padStart(2,"0")+","+String(ms).padStart(3,"0")};
function srtPrefs(){try{return JSON.parse(localStorage.getItem("goby.srt")||"{}")||{}}catch(e){return{}}}
function srtSavePrefs(p){try{localStorage.setItem("goby.srt",JSON.stringify(p))}catch(e){}}
function capBuildSRT(){
 let cs=capClips(); if(!cs.length)cs=S.clips.filter(c=>c.type==="text");
 const pr=srtPrefs(),wrap=Math.max(10,+pr.wrap||42),off=+pr.offset||0;
 const clean=t=>String(t||"").replace(/<[^>]*>/g," ").replace(/[\u200b\u200e\u200f]/g,"").replace(/\s+/g," ").trim();
 let rows=cs.map(c=>({s:Math.max(0,c.start+off),e:Math.max(0,c.start+c.dur+off),t:clean(c.text)})).filter(r=>r.t&&(r.e-r.s)>0.05).sort((a,b)=>a.s-b.s);
 let fixed=0,dropped=cs.length-rows.length;
 for(let i=0;i<rows.length-1;i++){if(rows[i].e>rows[i+1].s){rows[i].e=Math.max(rows[i].s+0.08,rows[i+1].s-0.01);fixed++}}
 const wrapLine=(t,n)=>{const w=t.split(" ");if(t.length<=n||w.length<2)return t;let a="",b="";for(const x of w){if((a+" "+x).trim().length<=n)a=(a+" "+x).trim();else b=(b+" "+x).trim()}return b?a+"\n"+b:a};
 const body=rows.map((r,i)=>`${i+1}\n${fmtT(r.s)} --> ${fmtT(r.e)}\n${wrapLine(r.t,wrap)}\n`).join("\n");
 return {text:body,count:rows.length,fixed,dropped,wrap,offset:off};
}
function capExport(){
 const r=capBuildSRT();
 if(!r.count)return toast("مفيش نصوص للتصدير");
 const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
 const u=URL.createObjectURL(new Blob(["\ufeff"+r.text],{type:"text/plain;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download=nm+".srt";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
 toast("اتصدر SRT: "+r.count+" سطر"+(r.fixed?" · "+r.fixed+" تراكب اتصلح":"")+(r.dropped?" · "+r.dropped+" سطر فاضي اتشال":"")+" · "+r.wrap+" حرف/سطر");
 return r;
}
window.SRTX={exportNow:capExport,build:capBuildSRT,prefs:srtPrefs,save:srtSavePrefs};
{const _is=importSRT;importSRT=function(txt){const before=new Set(S.clips.map(c=>c.id));_is(txt);S.clips.forEach(c=>{if(!before.has(c.id)&&c.type==="text"){c.cap=true;c.words=capWords(c.text,c.dur);c.p={...CAPP[capSel][1],y:.8,cm:capMode}}});buildTL();req()}}
{const _bg4=buildGrid;buildGrid=function(){_bg4();if(tab!=="cap")return;const g=$("#grid");g.innerHTML="";const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";d.style.cursor="default";
 d.innerHTML=`<div style="padding:10px;font-size:12px;line-height:1.8"><b>1) ستايل الترجمة</b><select id="cpS" style="width:100%">${CAPP.map((x,i)=>`<option value="${i}"${i===capSel?" selected":""}>${x[0]}</option>`).join("")}</select><button id="cpA" style="width:100%">طبّق الستايل على كل الأسطر الحالية</button><label>طريقة العرض</label><select id="cpM" style="width:100%"><option value="line">سطر كامل، الكلمات بتظهر واحدة واحدة</option><option value="word">كلمة واحدة بس في الشاشة</option></select>
 <b>2) وزّع نص على التايم لاين</b><textarea id="cpT" rows="5" style="width:100%" placeholder="الصق النص هنا"></textarea><label>أقصى كلمات في السطر <b id="cpWv">6</b></label><input type="range" id="cpW" min="2" max="14" value="6"><div style="color:var(--mu);font-size:11px">لو اخترت مقطع صوت، النص بيتوزع على مدته. غير كده بيبدأ من المؤشر بسرعة قراءة تقريبية.</div><button id="cpG" style="width:100%">وزّع</button>
 <b>3) SRT</b><div class="row"><button id="cpI">استيراد SRT</button><button id="cpX">تصدير SRT</button></div><div class="row"><label style="flex:1;font-size:11px">أقصى حروف في السطر <input id="cpWr" type="number" min="16" max="80" step="1" style="width:64px"></label><label style="flex:1;font-size:11px">إزاحة التوقيت (ث) <input id="cpOf" type="number" step="0.05" style="width:64px"></label></div>${(window.__ASRDEV&&window.__ASRDEV())?'<div style="color:var(--mu);font-size:11px;margin-top:6px">تحويل الكلام لنص: زرار <b>«🎙 تفريغ الصوت»</b> في الشريط العلوي — بيشتغل بموديل محلي أوفلاين وبيطلع كابشنات على التايم لاين + ملف SRT.</div>':''}</div>`;g.appendChild(d);
 $("#cpS").onchange=e=>{capSel=+e.target.value};$("#cpM").value=capMode;$("#cpM").onchange=e=>{capMode=e.target.value};$("#cpA").onclick=capApply;$("#cpW").oninput=e=>$("#cpWv").textContent=e.target.value;
 $("#cpG").onclick=()=>{const t=$("#cpT").value.trim();if(!t)return toast("اكتب النص");const c=sel(),span=c&&c.type==="audio"?c.dur:0,st=c&&c.type==="audio"?c.start:S.t;capAdd(capSplit(t,+$("#cpW").value),st,span)};
 try{const _p=srtPrefs();$("#cpWr").value=_p.wrap||42;$("#cpOf").value=_p.offset||0;
  $("#cpWr").onchange=e=>{const p=srtPrefs();p.wrap=Math.max(10,Math.min(80,+e.target.value||42));srtSavePrefs(p);toast("أقصى حروف في السطر: "+p.wrap)};
  $("#cpOf").onchange=e=>{const p=srtPrefs();p.offset=+e.target.value||0;srtSavePrefs(p);toast("إزاحة التوقيت: "+p.offset+"ث")}}catch(e){}
 $("#cpX").onclick=capExport;$("#cpI").onclick=()=>{const i=document.createElement("input");i.type="file";i.accept=".srt,text/plain";i.onchange=async()=>{if(i.files[0])importSRT(await i.files[0].text())};i.click()}}}

// ================= BRAND / LOGO (in-house canvas, no libraries) =================
const APPNAME="Goby mon";
function logoFrame(g,S,t){
 g.clearRect(0,0,S,S);g.save();
 const cx=S/2,cy=S/2,bx=S*.34,r=S*.19,d=Math.max(2,S*.05),ph=t*.9;
 const hue=Math.sin(ph)*.5+.5;
 const gr=g.createLinearGradient(cx-bx,cy-bx,cx+bx,cy+bx);
 gr.addColorStop(0,`hsl(${218+hue*18},95%,62%)`);gr.addColorStop(.5,`hsl(${268+hue*14},92%,58%)`);gr.addColorStop(1,`hsl(${330-hue*20},95%,60%)`);
 g.translate(cx,cy);g.rotate(Math.sin(t*.6)*.10);g.scale(1+Math.sin(t*.9)*.03,1-Math.sin(t*.9)*.03);
 for(let i=d;i>0;i--){g.globalAlpha=.85;g.fillStyle=`hsl(${258},55%,${12+i/d*10}%)`;g.beginPath();g.roundRect(-bx+i*.55,-bx+i*.55,bx*2,bx*2,r);g.fill()}
 g.globalAlpha=1;g.fillStyle=gr;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();
 const sh=g.createLinearGradient(0,-bx,0,bx);sh.addColorStop(0,"rgba(255,255,255,.38)");sh.addColorStop(.45,"rgba(255,255,255,0)");g.fillStyle=sh;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();
 g.textAlign="center";g.textBaseline="middle";g.direction="ltr";
 g.font=`900 ${Math.round(S*.26)}px "Cairo","Tajawal",sans-serif`;
 g.fillStyle="rgba(0,0,0,.45)";g.fillText("GOBY",1.5,S*.06);
 g.fillStyle="#fff";g.fillText("GOBY",0,S*.04);
 g.font=`800 ${Math.round(S*.115)}px "Cairo","Tajawal",sans-serif`;g.fillStyle="rgba(255,255,255,.82)";g.fillText("MON",0,S*.235);
 const sw=g.createLinearGradient(-bx*1.4,-bx*1.4,bx*1.4,bx*1.4),o=((t*.35)%1)*2.8-1.4;
 sw.addColorStop(Math.max(0,Math.min(1,o)),"rgba(255,255,255,0)");sw.addColorStop(Math.max(0,Math.min(1,o+.12)),"rgba(255,255,255,.5)");sw.addColorStop(Math.max(0,Math.min(1,o+.24)),"rgba(255,255,255,0)");
 g.globalAlpha=.9;g.fillStyle=sw;g.beginPath();g.roundRect(-bx,-bx,bx*2,bx*2,r);g.fill();g.globalAlpha=1;
 g.restore()}
function logoStart(){
 const bt=document.getElementById("brandTxt");if(bt)bt.textContent=APPNAME;
 document.title=APPNAME;
 const cv=document.getElementById("logo3d");
 if(cv){const g=cv.getContext("2d"),t0=performance.now();
  /* الشعار بيرسم كل فريم (45–114 مللي للفريم). أثناء التفاعل بينزل لـ10 فريم/ثانية
     بدل 60 — نفس الحركة، بس مش بيزاحم دوسة المستخدم. */
  let _lLast=-1e9;
  const tick=(now)=>{now=now||performance.now();
   if(!(window.__GM_URG&&window.__GM_URG())||now-_lLast>100){_lLast=now;logoFrame(g,cv.width,(performance.now()-t0)/1000)}
   cv._raf=requestAnimationFrame(tick)};
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches)tick();else logoFrame(g,cv.width,0)}
 try{const ic=document.createElement("canvas");ic.width=ic.height=128;logoFrame(ic.getContext("2d"),128,1.2);
  const l=document.querySelector('link[rel="icon"]')||document.head.appendChild(Object.assign(document.createElement("link"),{rel:"icon"}));l.href=ic.toDataURL("image/png")}catch(e){}
}
logoStart();

// ================= الشعار: حركة + فتح الموقع =================
const APP_SITE="https://fathymad55.github.io/goby-mon/";
function openSite(){
 try{if(window.montageNative&&window.montageNative.openExternal){window.montageNative.openExternal(APP_SITE);return}}catch(e){}
 try{window.open(APP_SITE,"_blank","noopener")}catch(e){location.href=APP_SITE}
}
function brandInit(){
 const b=document.getElementById("brand");if(!b||b._wired)return;b._wired=1;
 b.style.cursor="pointer";b.title="افتح موقع Goby mon";
 b.setAttribute("role","link");b.tabIndex=0;
 b.onclick=()=>openSite();
 b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openSite()}};
}
brandInit();setTimeout(brandInit,600);setTimeout(brandInit,1800);


// ================= CONNECTION INDICATOR (green/red, live) =================
function connInit(){
 const host=document.getElementById("brand")||document.querySelector("header")||document.body;
 const el=document.createElement("span");el.id="conn";
 el.style.cssText="display:inline-flex;align-items:center;gap:6px;font:600 12px Cairo,Tajawal,sans-serif;padding:4px 10px;border-radius:999px;margin-inline-start:10px;border:1px solid transparent;transition:all .25s;vertical-align:middle";
 el.innerHTML='<i id="connDot" style="width:9px;height:9px;border-radius:50%;display:inline-block;background:#f43;box-shadow:0 0 8px #f43"></i><b id="connTxt" style="font-weight:700">جارٍ الفحص</b>';
 host.appendChild(el);
 const dot=el.querySelector("#connDot"),txt=el.querySelector("#connTxt");
 function paint(ok,checked){
  if(!checked){el.style.background="rgba(255,255,255,.06)";el.style.borderColor="rgba(255,255,255,.12)";el.style.color="#c9c9d6";dot.style.background="#8a8aa0";dot.style.boxShadow="none";txt.textContent="جارٍ الفحص";return}
  if(ok){el.style.background="rgba(34,197,94,.14)";el.style.borderColor="rgba(34,197,94,.45)";el.style.color="#7ef2a8";dot.style.background="#22c55e";dot.style.boxShadow="0 0 10px #22c55e,0 0 3px #22c55e";txt.textContent="متصل"}
  else{el.style.background="rgba(244,63,94,.14)";el.style.borderColor="rgba(244,63,94,.45)";el.style.color="#ff9aa9";dot.style.background="#f43";dot.style.boxShadow="0 0 10px #f43";txt.textContent="غير متصل"}}
 async function probe(){
  if(location.protocol==="file:"){paint(true,true);return}
  if(!navigator.onLine){paint(false,true);return}
  const urls=["version.json"];
  for(const u of urls){try{
   const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);
   const r=await fetch(u+"?ping="+Date.now(),{method:"GET",cache:"no-store",signal:c.signal,mode:u.startsWith("http")&&location.protocol==="file:"?"no-cors":"cors"});
   clearTimeout(t);if(r.ok||r.type==="opaque"){paint(true,true);return}
  }catch(e){}}
  /* فشل الفحص مش معناه «غير متصل»: لو المتصفح شايف نفسه متصل بنعرض حالة محايدة بدل الأحمر */
  if(!navigator.onLine){paint(false,true);return}
  paint(false,false);}
 paint(false,false);probe();
 setTimeout(probe,4000);setTimeout(probe,12000);
 addEventListener("online",()=>{paint(false,false);probe()});
 addEventListener("offline",()=>paint(false,true));
 setInterval(probe,30000);
}
connInit();

// ================= أيقونات بدون نص + tooltips (اسم + اختصار) =================
const TIPS={bFl:["معاينة عائمة داخل المشهد",""],mvTog:["المكتبة ⇄ التايم لاين",""],bUndo:["تراجع","Ctrl+Z"],bRedo:["إعادة",""],bAspect:["نسبة الأبعاد: 9:16 → 16:9 → 1:1 → 4:5 → 4:3",""],bQ:["جودة المعاينة",""],bFloat:["معاينة عائمة",""],bPF:["ملفات المشروع",""],bInsp:["خصائص العنصر",""],bFonts:["مجلدات الخطوط",""],bCred:["المصادر والتراخيص",""],bExp2:["بث مباشر",""],bExp:["تصدير فيديو",""],bStart:["أول المشروع",""],bBack:["رجوع ثانية","←"],bFwd:["تقدّم ثانية","→"],play:["تشغيل / إيقاف","مسافة"],bLoop:["تكرار التشغيل",""],bFull:["شاشة كاملة",""],bAddV:["مسار فيديو جديد",""],bAddA:["مسار صوت جديد",""],bSplit:["قص عند المؤشر","S"],bTL:["قص قبل المؤشر","Q"],bTR:["قص بعد المؤشر","W"],bRip:["حذف وسد الفراغ","R"],bDup:["تكرار العنصر","Ctrl+D"],bDel:["حذف المحدد","Delete"],bSnapT:["مغناطيس الالتصاق",""],bZo:["تصغير الزوم","-"],bZi:["تكبير الزوم","+"],bFit:["ملء العرض",""],bKeys:["اختصارات الكيبورد",""],bImgGen:["توليد صورة بالوصف","Ctrl+G"],bImgMot:["حركة جاهزة للصور","Ctrl+M"]};
const TIPS_TAB={quran:"القرآن الكريم",bg:"خلفيات",text:"نصوص",shape:"عناصر 3D",trans:"انتقالات",filt:"فلاتر",fx:"مؤثرات",sfx:"أصوات",flags:"أعلام",icons:"أيقونات",tts:"تعليق صوتي",cap:"ترجمة",media:"ميديا"};
function escT(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function ensureTip(){let t=document.getElementById("tip");if(!t){t=document.createElement("div");t.id="tip";document.body.appendChild(t)}return t}
let tipTimer=null,suppressClick=false;
function showTip(el,x,y){if(!el)return;const tip=ensureTip();
 const lbl=el.dataset.tip||"";if(!lbl)return;const sc=el.dataset.sc||"";
 tip.innerHTML=escT(lbl)+(sc?`<kbd>${escT(sc)}</kbd>`:"");tip.style.display="block";
 const r=el.getBoundingClientRect(),tw=tip.offsetWidth,th=tip.offsetHeight;
 let px=(x==null)?(r.left+r.width/2-tw/2):x-tw/2, py=(y==null)?(r.top-th-9):y-th;
 if(py<6)py=r.bottom+9;
 px=Math.max(6,Math.min(innerWidth-tw-6,px));py=Math.max(6,Math.min(innerHeight-th-6,py));
 tip.style.left=px+"px";tip.style.top=py+"px"}
function hideTip(){const t=document.getElementById("tip");if(t)t.style.display="none";clearTimeout(tipTimer);tipTimer=null}
function hideLabels(){
 document.querySelectorAll("#top button,#tlbar button,#ctl button,#tabs button,#mvTog").forEach(b=>{
  const id=b.id;
  if(TIPS[id]){b.dataset.tip=TIPS[id][0];b.dataset.sc=TIPS[id][1]||""}
  else if(b.dataset.t&&TIPS_TAB[b.dataset.t]){b.dataset.tip=TIPS_TAB[b.dataset.t];b.dataset.sc=""}
  else{const lbl=(b.dataset.tip||b.textContent||"").trim();if(lbl){b.dataset.tip=lbl;b.dataset.sc=""}}
  const _tip=(b.dataset.tip||b.title||b.textContent||"").trim();const al=(_tip||"زر")+(b.dataset.sc?" ("+b.dataset.sc+")":"");b.setAttribute("aria-label",al);if(!b.title)b.title=al;
  [...b.childNodes].forEach(n=>{if(n.nodeType===3&&n.textContent.trim()){const sp=document.createElement("span");sp.className="tlb";sp.textContent=n.textContent;n.replaceWith(sp)}});
  if(b.querySelector(".ic"))b.classList.add("ib");else b.classList.remove("ib")})}
function chromeSet(id,text,badge){const b=document.getElementById(id);if(!b)return;
 let st=badge;if(st==null){const p=String(text).split(":");st=p.length>1?p.slice(1).join(":").trim():String(text).trim()}
 let bd=b.querySelector(".bdg");if(!bd){bd=document.createElement("i");bd.className="bdg";b.appendChild(bd)}
 bd.textContent=st;b.dataset.tip=(TIPS[id]?TIPS[id][0]:text);b.setAttribute("aria-label",b.dataset.tip+" — "+st)}
document.addEventListener("mouseover",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)showTip(b)});
document.addEventListener("mouseout",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)hideTip()});
document.addEventListener("focusin",e=>{const b=e.target.closest&&e.target.closest(".ib");if(b)showTip(b)});
document.addEventListener("focusout",()=>hideTip());
addEventListener("scroll",()=>hideTip(),true);
document.addEventListener("pointerdown",e=>{if(e.pointerType==="touch"){const b=e.target.closest&&e.target.closest(".ib");if(!b)return;clearTimeout(tipTimer);tipTimer=setTimeout(()=>{showTip(b,e.clientX,e.clientY-30);suppressClick=true},480)}});
["pointerup","pointercancel"].forEach(ev=>document.addEventListener(ev,()=>clearTimeout(tipTimer)));
document.addEventListener("click",e=>{if(suppressClick){suppressClick=false;e.stopPropagation();e.preventDefault()}},true);
{const _bt2=buildTabs,_bl2=buildTL;buildTabs=function(){_bt2();hideLabels()};buildTL=function(){_bl2();hideLabels()}}
setTimeout(()=>{decorate();hideLabels();try{chromeSet("bLoop","تكرار: "+(S.loop?"نعم":"لا"));chromeSet("bSnapT","مغناطيس: "+(S.nosnap?"لا":"نعم"));chromeSet("bAspect",aspLabel(),aspLabel());qLabel()}catch(e){}},0);

// ================= تايم لاين: زووم حر + ارتفاع المسارات + موجات الصوت =================
function tlH(tr){return Math.max(40,Math.min(140,(tr&&tr.h)||44))}
function zwinRender(){const w=document.getElementById("zwin");if(!w)return;
 const total=Math.max(S.dur+4,1),vw=sc.clientWidth/S.zoom,a=sc.scrollLeft/S.zoom;
 const need=total*S.zoom>sc.clientWidth+6;w.style.display=need?"block":"none";if(!need)return;
 let zw=w.querySelector(".zw");if(!zw){w.innerHTML='<div class="zw"><i class="l"></i><i class="r"></i></div>';zw=w.querySelector(".zw")}
 const wd=Math.max(4,Math.min(100,vw/total*100)),l=Math.max(0,Math.min(100-wd,a/total*100));
 zw.style.left=l+"%";zw.style.width=wd+"%"}
{const w=document.getElementById("zwin");
 if(w){w.addEventListener("pointerdown",e=>{
  const r=w.getBoundingClientRect(),total=Math.max(S.dur+4,1);
  const mode=e.target.classList.contains("l")?"l":e.target.classList.contains("r")?"r":"m";
  const x0=e.clientX,z0=S.zoom,s0=sc.scrollLeft,vw=sc.clientWidth,a0=s0/z0,b0=(s0+vw)/z0;let moved=false;
  try{w.setPointerCapture(e.pointerId)}catch(_e){}
  const mv=ev=>{moved=true;const dt=(ev.clientX-x0)/r.width*total;
   if(mode==="m"){sc.scrollLeft=Math.max(0,(a0+dt)*S.zoom)}
   else if(mode==="l"){const na=Math.max(0,Math.min(b0-.4,a0+dt));S.fitTL=false;S.zoom=clamp(vw/(b0-na),1,300);sc.scrollLeft=na*S.zoom;buildTL()}
   else{const nb=Math.max(a0+.4,Math.min(total,b0+dt));S.fitTL=false;S.zoom=clamp(vw/(nb-a0),1,300);sc.scrollLeft=a0*S.zoom;buildTL()}
   const zi=$("#zoom");if(zi)zi.value=S.zoom;zwinRender()};
  const up=()=>{w.removeEventListener("pointermove",mv);w.removeEventListener("pointerup",up);if(moved){buildTL();req()}};
  w.addEventListener("pointermove",mv);w.addEventListener("pointerup",up)})}
 sc.addEventListener("scroll",()=>{zwinRender()});
 addEventListener("resize",()=>zwinRender());}
/* بصمات صوت الفيديو: كانت بتتفك لكل كليب لوحده (fetch كامل + decodeAudioData) وكل
   واحدة بتنادي buildTL كامل — في مشروع ٣٠٠ كليب ده ١٣٥ تنزيل و١٣٥ إعادة بناء للتايم لاين.
   دلوقتي: مرة واحدة لكل مصدر، والرسم يتحدّث للكليبات اللي عليها نفس المصدر بس. */
const PKV=new Map(),PKD=new Set();
function vidPeaks(c){
 if(c._pk!==undefined)return c._pk;
 const src=(c.el&&(c.el.currentSrc||c.el.src))||c.src||"";if(!src)return null;
 if(PKV.has(src)){c._pk=PKV.get(src);c._aud=!!c._pk;return c._pk}
 if(PKD.has(src))return null;PKD.add(src);
 (async()=>{let v=null;try{const r=await fetch(src);const ab=await r.arrayBuffer();const buf=await ac().decodeAudioData(ab);v=peaks(buf)}catch(e){v=null}
  PKV.set(src,v);PKD.delete(src);
  try{const ids=new Set();
   for(const o of S.clips){if(o.type!=="media")continue;const s2=(o.el&&(o.el.currentSrc||o.el.src))||o.src||"";if(s2!==src)continue;o._pk=v;o._aud=!!v;o._pcSig="";ids.add(o.id)}
   if(ids.size)document.querySelectorAll("#lanes .clip").forEach(el=>{if(!ids.has(+el.dataset.id))return;const cc=clipById(el.dataset.id);if(!cc)return;const o2=el.querySelector("canvas.cv");if(o2)o2.remove();paintClip(el,cc)});
  }catch(e){}
 })();
 return null}

// ================= تبويب القرآن (stage 1) =================
const QREC=[
 {id:7,n:"مشاري راشد العفاسي",st:"مرتل"},{id:3,n:"عبدالرحمن السديس",st:"مرتل"},{id:4,n:"أبو بكر الشاطري",st:"مرتل"},{id:5,n:"هاني الرفاعي",st:"مرتل"},
 {id:10,n:"سعود الشريم",st:"مرتل"},{id:1,n:"عبد الباسط عبد الصمد",st:"مجوّد"},{id:2,n:"عبد الباسط عبد الصمد",st:"مرتل"},
 {id:8,n:"محمد صديق المنشاوي",st:"مجوّد"},{id:9,n:"محمد صديق المنشاوي",st:"مرتل"},
 {id:6,n:"محمود خليل الحصري",st:"مرتل"},{id:12,n:"محمود خليل الحصري",st:"المعلّم"},{id:11,n:"محمد الطبلاوي",st:"مرتل"}];
const QPAL=[["أبيض","#ffffff",null],["ذهبي","#ffe9a8","#c99b2e"],["زمردي","#dcffe9","#2e8b57"],["سماوي","#dff3ff","#2f6fa8"],["وردي هادي","#ffe4ef","#a83a63"],["عاجي","#fff6e6",null]];
const QANI=[["بدون",null],["ظهور متدرج","fadeUp"],["بوب","pop"],["انزلاق","slideR"],["ضباب","blurIn"],["سقوط","drop"],["زوم","zoom"]];
function loadQuranText(){return new Promise((res,rej)=>{if(window.QURAN)return res(window.QURAN);
 const s=document.createElement("script");s.src="quran.js";s.onload=()=>window.QURAN?res(window.QURAN):rej(new Error("ملف النص محمّل بس مش مقروء"));s.onerror=()=>rej(new Error("تعذر تحميل نص القرآن (quran.js)"));document.head.appendChild(s)})}
function qBuildUI(g){
 const box=document.createElement("div");box.className="ds-panel";
 box.innerHTML=DS.card({ic:"📖",title:"القرآن الكريم",badge:"Tanzil · CC BY 3.0",
  sub:"نص القرآن من Tanzil بدون أي تعديل. اختار السورة والآيات.",
  body:`<label class="ds-lab">السورة</label><select id="qSur" class="ds-in"></select>
  <div class="ds-row"><div><label class="ds-lab">من آية</label><input type="number" id="qFrom" class="ds-in" min="1" value="1"></div>
  <div><label class="ds-lab">لآية</label><input type="number" id="qTo" class="ds-in" min="1" value="1"></div></div>
  <label class="ds-lab">القارئ (بيتسجل مع أداة القرآن)</label><select id="qRec" class="ds-in">${QREC.map((r,i)=>`<option value="${i}">${r.n} — ${r.st}</option>`).join("")}</select>
  <label class="ds-lab">لون النص</label><select id="qPal" class="ds-in">${QPAL.map((p,i)=>`<option value="${i}">${p[0]}</option>`).join("")}</select>
  <label class="ds-lab">حركة النص</label><select id="qAni" class="ds-in">${QANI.map((a,i)=>`<option value="${i}">${a[0]}</option>`).join("")}</select>
  <div class="ds-row"><div><label class="ds-lab">حجم الخط</label><input type="number" id="qSize" class="ds-in" value="84" min="20" max="240"></div>
  <div><label class="ds-lab">مدة كل آية (ث)</label><input type="number" id="qDur" class="ds-in" value="${S.defDur||5}" min="1" step=".5"></div></div>
  <label class="ds-chk"><input type="checkbox" id="qCred" checked> كارت المصدر (Tanzil + القارئ) في آخر الفيديو</label>
  <div class="ds-row"><button id="qAdd" class="ds-btn pri">أضف الآيات للتايم لاين</button></div>
  <div id="qMsg" class="ds-note" style="min-height:16px"></div>`});
 g.appendChild(box);
 const sur=box.querySelector("#qSur"),from=box.querySelector("#qFrom"),to=box.querySelector("#qTo"),msg=box.querySelector("#qMsg");
 /* النص بقى بيتحمّل عند الطلب (1.35MB)، فبنقول للمستخدم إنه بيتحمّل بدل قائمة فاضية */
 msg.textContent="بيتحمّل نص القرآن…";
 loadQuranText().then(q=>{
  sur.innerHTML=q.s.map((s,i)=>`<option value="${i}">${i+1}. ${s.n.replace(/^سُورَةُ\s*/,"")} — ${s.e}</option>`).join("");
  const upd=()=>{const n=q.s[+sur.value].a.length;to.max=n;from.max=n;if(+to.value>n)to.value=n;msg.textContent="عدد آيات السورة: "+n};
  sur.onchange=upd;upd();
  box.querySelector("#qAdd").onclick=()=>{
   const i=+sur.value,n=q.s[i].a.length;let a=Math.max(1,Math.min(n,+from.value||1)),b=Math.max(a,Math.min(n,+to.value||a));
   const pal=QPAL[+box.querySelector("#qPal").value],ani=QANI[+box.querySelector("#qAni").value][1];
   const size=Math.max(20,Math.min(240,+box.querySelector("#qSize").value||84)),dur=Math.max(1,+box.querySelector("#qDur").value||5);
   const rec=QREC[+box.querySelector("#qRec").value];
   snap();let t=S.t;const made=[];
   for(let k=a;k<=b;k++){
    const c=addClip({type:"text",track:"text",text:q.s[i].a[k-1],start:t,dur:dur,p:{size:size,col:pal[1],glow:pal[2]||null,anim:ani||"none",y:.5}},false);
    c.trIn="fade";c.trOut="fade";c.trD=.4;made.push(c);t+=dur;
   }
   if(box.querySelector("#qCred").checked){
    /* مفيش صوت تلاوة متحمّل في الأداة دي، فالكارت بيذكر المصدر المستخدم فعلًا بس —
       ممنوع ندّعي قارئ أو مصدر صوت مش موجود. */
    const credit="نص القرآن: Tanzil Project — CC BY 3.0";
    addClip({type:"text",track:"text",text:credit,start:t,dur:Math.max(4,dur),p:{size:34,col:"#ffffff",y:.9,anim:"fadeUp"}},false);
   }
   S.dur=Math.max(S.dur,Math.ceil(t+dur));S.sel=made[0]?made[0].id:null;buildTL();insp();req();
   msg.textContent="اتضاف "+made.length+" آية من سورة "+q.s[i].n.replace(/^سُورَةُ\s*/,"");
  };
 }).catch(e=>{msg.textContent=e.message});
}

// ===== عقد التأثيرات: كارت في لوحة الخصائص =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 try{
  if(window.FXCHAIN&&S.sel!=null){
   const c=sel();
   if(c&&["media","text","shape","bg"].includes(c.type)){
    const el=$("#insp");
    el.insertAdjacentHTML("beforeend",FXCHAIN.card(c));
    FXCHAIN.wire(el,c,{snap,req,toast,redraw:()=>{insp();req()},dirty:()=>{S.dirty=true;req()}});
   }
  }
 }catch(e){}
})}
// ===== مساعد التلوين (قواعد) في لوحة الخصائص =====
{(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 try{
  if(window.GASSIST&&S.sel!=null){
   const c=sel();
   if(c&&c.type==="media"){
    const el=$("#insp");
    el.insertAdjacentHTML("beforeend",GASSIST.card(c));
    GASSIST.wire(el,c,{snap,toast,redraw:()=>{insp();req()}});
   }
  }
 }catch(e){}
})}

// ===== زر الخصائص العائم على الموبايل (كان زرار ميت) =====
{const t=document.getElementById("mvTog");
 if(t)t.onclick=()=>{const el=$("#insp");if(!el)return;el.classList.toggle("show");
  const on=el.classList.contains("show");t.textContent=on?"اقفل":"الخصائص";t.dataset.tip=on?"اقفل لوحة الخصائص":"خصائص العنصر المحدد"};}

/* ===== شريط استكمال التصدير المتوقف (بعد إعادة تحميل الصفحة) ===== */
(async function expResumeBar(){
 try{
  if(!window.EXPS)return;
  const rec=await EXPS.load();
  if(!rec||!rec.params||!(rec.i>0)||rec.i>=rec.params.total)return;
  if(document.getElementById("expResBar"))return;
  const kb=Math.round((rec.bytes||0)/1048576);
  const changed=Math.abs((S.dur||0)-rec.params.t1)>0.05;
  const bar=document.createElement("div");bar.id="expResBar";
  bar.style.cssText="position:fixed;left:8px;right:8px;bottom:152px;z-index:299;display:flex;gap:8px;align-items:center;padding:8px 10px;border-radius:14px;background:#0f1a2bf5;border:1px solid #2b3a55;color:#dbeafe;font-size:11.5px;box-shadow:0 10px 26px #0009;direction:rtl";
  const txt=document.createElement("span");
  txt.style.cssText="flex:1;line-height:1.6;white-space:pre-wrap";
  txt.textContent="⏸ تصدير متوقف محفوظ: فريم "+(rec.i+1)+" من "+rec.params.total+(kb?(" • "+kb+" ميجا"):"")+" — يكمّل من نفس الفريم."+(changed?"\nالمشروع اتغيّر بعد الإيقاف، فالنتيجة ممكن تختلف.":"");
  const bGo=document.createElement("button"),bDel=document.createElement("button");
  const bs="padding:7px 12px;font-size:11.5px;cursor:pointer;flex:0 0 auto;white-space:nowrap;min-width:78px;text-align:center";
  bGo.className="pri";bGo.style.cssText=bs;
  bGo.textContent="كمّل التصدير";bGo.dataset.tip="يكمّل التصدير من نفس الفريم المحفوظ";
  bDel.style.cssText=bs;
  bDel.textContent="امسح";bDel.dataset.tip="حذف التصدير المتوقف من الجهاز";
  bGo.onclick=async()=>{bar.remove();try{expDialog()}catch(e){}setTimeout(()=>{try{expResume()}catch(e){toast("مش قادر أكمّل التصدير")}},60)};
  bDel.onclick=async()=>{try{await EXPS.clear()}catch(e){}bar.remove();toast("اتمسح التصدير المتوقف")};
  bar.appendChild(txt);bar.appendChild(bGo);bar.appendChild(bDel);
  document.body.appendChild(bar);
 }catch(e){}
})();

// ===== تصدير .tscproj (كاميرتازيا) + مشروع ستيك مان التجريبي =====
const TSCZ=(()=>{const T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
 const crc=u=>{let c=~0;for(let i=0;i<u.length;i++)c=T[(c^u[i])&255]^(c>>>8);return~c>>>0};
 const enc=new TextEncoder();
 return async files=>{const parts=[],cd=[];let off=0;
  for(const f of files){const nm=enc.encode(f.name),u=f.data instanceof Uint8Array?f.data:new Uint8Array(await f.data.arrayBuffer()),cr=crc(u);
   const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint32(14,cr,true);h.setUint32(18,u.length,true);h.setUint32(22,u.length,true);h.setUint16(26,nm.length,true);
   parts.push(h.buffer,nm,u);
   const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint32(16,cr,true);c.setUint32(20,u.length,true);c.setUint32(24,u.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
   cd.push(c.buffer,nm);off+=30+nm.length+u.length}
  let cs=0;for(const x of cd)cs+=x.byteLength||x.length;
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,e.buffer],{type:"application/zip"})}})();
function tscProject(o){ // o:{W,H,fps,dur,name,ext,hasAudio}
 const F=o.fps,fr=Math.max(1,Math.round(o.dur*F)),vn="media/"+o.name+"."+o.ext;
 const meta={WinSubProjectDisplayName:"",clipSpeedAttribute:false,effectApplied:"none"};
 const com=()=>({effects:[],start:0,duration:fr,mediaStart:0,mediaDuration:fr,scalar:1,metadata:{...meta},animationTracks:{}});
 const st=[{range:[0,fr],type:0,editRate:F,trackRect:[0,0,o.W,o.H],sampleRate:F,bitDepth:0,numChannels:0,metaData:o.name+"."+o.ext+";"}];
 if(o.hasAudio)st.push({range:[0,Math.round(o.dur*44100)],type:2,editRate:44100,trackRect:[0,0,0,0],sampleRate:44100,bitDepth:16,numChannels:2,metaData:""});
 const vid={id:5,_type:"VMFile",src:1,trackNumber:0,attributes:{ident:o.name},parameters:{},...com()};
 const clip=o.hasAudio?{id:4,_type:"UnifiedMedia",video:vid,audio:{id:6,_type:"AMFile",src:1,trackNumber:1,attributes:{ident:o.name,gain:1.0,mixToMono:false},channelNumber:"0,1",...com()},...com()}:{...vid,id:4,video:undefined};
 if(!o.hasAudio){delete clip.video}
 return{title:"Goby mon",description:"",author:"",targetLoudness:-18.0,shouldApplyLoudnessNormalization:true,videoFormatFrameRate:F,audioFormatSampleRate:44100,width:o.W,height:o.H,version:"3.0",editRate:F,
  authoringClientName:{name:"Camtasia",platform:"Mac",version:"2019.0.9"},
  sourceBin:[{id:1,src:vn,rect:[0,0,o.W,o.H],lastMod:"20260101T000000",sourceTracks:st}],
  timeline:{id:3,sceneTrack:{scenes:[{duration:fr/F,title:"",type:"",csml:{tracks:[{trackIndex:0,medias:[clip]}]}}]},trackAttributes:[{ident:"Track 1",audioMuted:false,videoHidden:false,magnetic:false,matte:0,metadata:{IsLocked:"False",trackHeight:"48"}}],
   captionAttributes:{enabled:true,fontName:"Arial",fontSize:64,backgroundColor:[0,0,0,191],foregroundColor:[255,255,255,255],lang:"en",alignment:0,defaultFontSize:true,opacity:0.5,backgroundEnabled:true,backgroundOnlyAroundText:true},backgroundColor:[0,0,0,255]},
  metadata:{CanvasZoom:100,Date:"2026-01-01 00:00:00 AM",IsAutoSave:"0",Language:"ENU",ProjectDimensionsChanged:"0"}}}
let TSCBUSY=false;
async function tscPackage(blob,ext,hasAudio){
  const u=URL.createObjectURL(blob),v=document.createElement("video");v.muted=true;v.preload="metadata";v.src=u;
  await new Promise((r,j)=>{v.onloadedmetadata=r;v.onerror=()=>j(new Error("مقدرتش أقرا الفيديو المصدّر"))});
  const W=v.videoWidth||S.w,H=v.videoHeight||S.h,dur=isFinite(v.duration)&&v.duration>0?v.duration:S.dur;URL.revokeObjectURL(u);
  const nm="goby-video",proj=tscProject({W,H,fps:FPS(),dur,name:nm,ext,hasAudio});
  return await TSCZ([{name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))},{name:"media/"+nm+"."+ext,data:blob},
   {name:"README.txt",data:new TextEncoder().encode("افتح project.tscproj في Camtasia. لو الميديا ظهرت offline استعمل Relink ووجّه لمجلد media.\n")}]);
}
function tscModeOn(){try{const p=JSON.parse(localStorage.getItem("goby.exprof")||"null");return !!(p&&p.id==="camtasia")}catch(e){return false}}
(function(){const o=deliverBlob;deliverBlob=async function(blob,ext){
  if(!TSCBUSY&&tscModeOn()&&(ext==="mp4"||ext==="webm")){
   try{const hasAudio=S.clips.some(c=>c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute));
    const z=await tscPackage(blob,ext,hasAudio);toast("اتجهّز مشروع كمتازيا (zip فيه project.tscproj + media)");return o(z,"zip")}
   catch(e){toast("تعذّر تجهيز مشروع كمتازيا: "+(e&&e.message||e));return o(blob,ext)}}
  return o(blob,ext)}})();
async function tscExport(){
 if(TSCBUSY)return;TSCBUSY=true;const hook0=window.__testHook;let cap=null;
 const hasAudio=S.clips.some(c=>c.type==="audio"||(c.type==="media"&&c.abuf&&!c.p.mute));
 try{
  toast("هيصدّر الفيديو الأول وبعدها يلفّه كمشروع كاميرتازيا");
  window.__testHook=(b,e)=>{cap={b,e}};
  const dlgOpen=document.getElementById("exGo")&&!document.getElementById("exGo").closest(".hide");
  if(!dlgOpen){expDialog();await new Promise(r=>setTimeout(r,350))}
  const go=document.getElementById("exGo");if(!go)throw new Error("نافذة التصدير ماظهرتش");go.click();
  for(let i=0;i<3000&&!cap;i++){await new Promise(r=>setTimeout(r,300));const t=(document.getElementById("exSt")||{}).textContent||"";if(/فشل|مش مدعوم/.test(t))break}
  window.__testHook=hook0;
  if(!cap)throw new Error("التصدير ماخلصش — شوف رسالة الخطأ في نافذة التصدير");
  const zip=await tscPackage(cap.b,cap.e||"mp4",hasAudio);
  await deliverBlob(zip,"zip");
  if(ext!=="mp4")toast("تنبيه: الفيديو اتصدّر "+ext+" — كاميرتازيا بتفضّل mp4");
 }catch(e){toast("تصدير كاميرتازيا فشل: "+(e&&e.message||e))}
 finally{window.__testHook=hook0;TSCBUSY=false;try{const x=document.getElementById("exX");if(x)x.click()}catch(_){}}
}
function loadStickDemo(){
 try{snap()}catch(_){}
 if(S.clips.length){
  const n=S.clips.length,saved=forceAutosave();
  const msg="هيتم استبدال المشروع الحالي ("+n+" عنصر) بمشروع ستيك مان التجريبي.\n\n"+
   (saved?"✔ المشروع الحالي اتحفظ تلقائيًا دلوقتي، وهيتسألك عن استرجاعه أول ما تفتح التطبيق تاني.\n"
          :"⚠ ماقدرتش أحفظ المشروع الحالي (مساحة التخزين؟) — خد نسخة قبل ما تكمّل.\n")+
   "وكمان تقدر ترجع بـ Ctrl+Z بعد الاستبدال.\n\nكمّل؟";
  if(!confirm(msg))return;
 }
 S.clips=[];S.t=0;S.sel=null;S.w=1920;S.h=1080;try{chromeSet("bAspect","16:9","16:9");sizeCanvas()}catch(_){}
 const fig=(act,expr)=>[{act,expr:expr||"happy",size:1.8,color:"#222222",hat:0,glasses:0,tie:0,dress:0}];
 const shots=[{env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("stand","neutral"),caption:"وقفة عادية (Idle)",dur:3},
  {env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("walk","happy"),caption:"مشي (Walk)",dur:4},
  {env:"plain",time:"day",weather:"clear",light:"none",cam:"static",figs:fig("wave","happy"),caption:"سلام (Wave)",dur:3}];
 addClip({type:"bg",track:"bg",kind:"clay",pal:0,start:0,dur:10,p:{}},false);
 const c=window.STCLIP&&STCLIP.addToTimeline({tool:"stickman",dur:10,params:Object.assign(JSON.parse(JSON.stringify(window.STC.get("stickman").defaults())),{env:"plain",bg:"#e6ecf7",shots})});
 if(c){c.start=0;c.p.w=1}
 S.dur=10;S.t=0;buildTL();insp();req();toast("مشروع ستيك مان جاهز — دوس تشغيل");
}
(function(){const top=document.getElementById("top");if(!top)return;
 const mk=(id,txt,tip,fn,bg)=>{const b=document.createElement("button");b.id=id;b.textContent=txt;b.title=tip;b.onclick=fn;b.style.cssText="flex:0 0 auto;white-space:nowrap;font-weight:700;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:"+bg;return b};
 const b1=mk("bTsc","⬇ Camtasia","تصدير المشروع كملف .tscproj يتفتح في Camtasia",tscExport,"linear-gradient(90deg,#6c8cff,#a06cff)");
 const b2=mk("bStkDemo","▶ مشروع ستيك مان","مشروع تجريبي جاهز: وقفة، مشي، سلام",loadStickDemo,"#2a8f6a");
 top.insertBefore(b2,top.firstChild);top.insertBefore(b1,top.firstChild);
 const hook=()=>{const row=document.getElementById("exGo")&&document.getElementById("exGo").parentElement;if(row&&!document.getElementById("exTsc")){const b=document.createElement("button");b.type="button";b.id="exTsc";b.className="ds-btn gh";b.textContent="تصدير Camtasia (.tscproj)";b.style.cssText="flex:0 0 auto";b.onclick=tscExport;row.appendChild(b)}};
 new MutationObserver(hook).observe(document.body,{childList:true,subtree:true});hook()})();
/* هندسة الشكل الجديد — بتتحقن في الآخر عشان تكسب أي قاعدة سابقة */
(function(){
  var st=document.createElement('style');st.id='layoutNew';
  st.textContent=[
    /* الشكل المكتبي بس فوق ٨٢٠px — تحته الموبايل بيحكم بـ ds.js/uilayout.js، وكانت القاعدة دي بتغلبها بـ !important */
    '@media(min-width:821px){html #app{grid-template-rows:44px 30px minmax(160px,1fr) minmax(260px,42vh)!important;grid-template-columns:300px 1fr 260px!important;grid-template-areas:"top top top" "tabs tabs tabs" "insp prev lib" "tl tl tl"!important}html[dir=ltr] #app{grid-template-columns:76px 1fr 250px!important;grid-template-areas:"top top top" "lib prev insp" "tl tl tl"!important}}',
    'html[dir=rtl] #tl #names{order:0!important;border-inline-end:1px solid #2b3a55!important;border-inline-start:0!important}',
    'html[dir=ltr] #tl #names{order:0!important}',
    'html body #lib>#grid{position:static!important;display:grid!important;width:auto!important;max-width:100%!important;height:auto!important;top:auto!important;bottom:auto!important;inset:auto!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;z-index:auto!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;grid-auto-rows:min-content!important;gap:6px!important;padding:6px!important;overflow:visible!important;flex:0 0 auto!important;min-height:0!important;align-content:start!important}',
    'html body #lib{display:grid!important;grid-template-columns:86px minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-areas:"tabs media" "tabs grid"!important;position:relative!important;overflow:hidden!important;gap:0!important}',
    'html body #lib>#tabs{grid-area:tabs!important;grid-row:1/span 2!important;grid-column:1!important;height:100%!important;max-height:none!important;flex-wrap:nowrap!important;overflow-y:auto!important;align-content:start!important}',
    'html body #lib>#medialib{grid-area:media!important;grid-row:1!important;grid-column:2!important;min-height:0!important;max-height:none!important;overflow:hidden!important}',
    'html body #lib>#grid{grid-area:grid!important;grid-row:2!important;grid-column:2!important;width:auto!important;max-width:100%!important;min-width:0!important;height:auto!important;overflow-y:auto!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;padding:6px!important;gap:6px!important}',
    'html body #lib>#igBtn{position:absolute!important;bottom:6px!important;left:6px!important;z-index:5!important}',
    'html.native #top{-webkit-app-region:drag}',
    'html.native #top button,html.native #top input,html.native #top select{-webkit-app-region:no-drag}',
    '#winCtl .wbtn{width:30px;height:24px;border-radius:6px;border:1px solid #2b3a55;background:#141826;color:#cfe0ff;font:700 12px/1 Cairo,sans-serif;cursor:pointer}',
    '#winCtl .wbtn:hover{background:#1d2a44}',
    '#winCtl .wclose:hover{background:#b3261e;border-color:#b3261e;color:#fff}',
    'html #tl{overflow:hidden!important}',
    'html #tlwrap{min-height:0!important;overflow:hidden!important}',
    'html #scroll{min-height:0!important}',
    '@media(min-width:821px){html #app{padding-bottom:48px!important;box-sizing:border-box!important}}',
    'html[dir=rtl] #ruler .tick.rt{border-left:0!important;border-right:1px solid var(--mu)!important;padding-left:0!important;padding-right:3px!important;transform:translateX(-100%)}',
    'html #lib #tabs{display:flex!important;flex-wrap:wrap!important;gap:4px!important;padding:6px!important;overflow:auto!important;max-height:38%!important}'
  ].join('\n');
  document.head.appendChild(st);
})();

/* ---- شريط علوي بلا فيض: الأدوات قليلة الاستخدام تدخل قائمة «⋯»، وزر التصدير يفضل ظاهر ---- */
(function(){
 function go(){
  var top=document.getElementById("top");if(!top||document.getElementById("bMore"))return;
  var st=document.createElement("style");
  st.textContent=
   "#top{overflow:visible!important;flex-wrap:nowrap;gap:4px;padding:4px 6px}"+
   "#top>button,#top>select{padding:4px 7px;font-size:12px;line-height:1.5;min-width:0;white-space:nowrap}"+
   "#top .sp{flex:1 1 auto;min-width:6px}"+
   "#bMore{font-weight:800;padding:2px 10px!important}"+
   "#top #bExp.pri{background:linear-gradient(180deg,#2ea8ff,#1b7fe0);border-color:#1b7fe0;color:#fff;font-weight:800;padding:5px 16px!important}"+
   "#top{height:44px!important;align-items:center!important}"+
   "#top #brand{display:flex!important;align-items:center!important;gap:6px!important;margin:0!important;height:26px!important;line-height:1!important;flex:0 0 auto}"+
   "#top #logo3d{width:22px!important;height:22px!important;border-radius:7px!important;margin:0!important}"+
   "#top #brandTxt{font-size:12.5px!important;font-weight:800!important;color:#fff!important;white-space:nowrap}"+
   "#top #brand>*{max-height:24px!important}"+
   "#top #bExp .tlb{display:inline!important;font-size:12.5px!important;font-weight:800!important;color:#fff!important}"+
   "#top{position:relative}"+
   "#pvZ{display:flex;align-items:center;gap:1px;background:#26272c;border:1px solid #34363c;border-radius:9px;padding:1px;flex:0 0 auto;margin:0 4px}"+
   "#top #projbar input{max-width:104px!important}"+
   "#pvZ .pzb{width:18px;height:18px;padding:0!important;border:0!important;background:transparent!important;color:#d5d8de!important;font:800 14px/1 ui-monospace,monospace;cursor:pointer;border-radius:6px}"+
   "#pvZ .pzb:hover{background:#ffffff14!important;color:#fff!important}"+
   "#pvZ b{font:700 11px/1 ui-monospace,monospace;color:#e7e8ea;min-width:42px;text-align:center;cursor:pointer}"+
   "#ctl{position:relative;padding-right:196px!important}"+
   "#tp{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;z-index:2}"+
   "#ctl .tcR{position:absolute;right:12px;top:50%;transform:translateY(-50%);direction:ltr;margin:0}"+
   "#topMenu{position:fixed;z-index:9999;min-width:250px;background:#121821;border:1px solid #26303f;border-radius:14px;padding:6px;box-shadow:0 20px 60px #000c;display:none}"+
   "#topMenu.on{display:block}"+
   "#topMenu .tm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 8px;border-radius:9px;color:#c9d4e2;font-size:12px}"+
   "#topMenu .tm-row:hover{background:#1b2431}"+
   "#topMenu .tm-row>*{font-size:12px;padding:3px 6px}";
  document.head.appendChild(st);
  var more=document.createElement("button");more.id="bMore";more.title="القائمة";more.textContent="⋯";
  var menu=document.createElement("div");menu.id="topMenu";
  var move=["bPF","bInsp","fpsSel","bFonts","bFloat","bNewShell","bCred","bDS","bMG","bWB","chgBtn"];
  move.forEach(function(id){
   var el=document.getElementById(id);if(!el)return;
   var row=document.createElement("div");row.className="tm-row";
   var lb=document.createElement("span");lb.textContent=(el.title||el.textContent||id).replace(/\s*\(.*\)\s*$/,"");
   row.appendChild(lb);row.appendChild(el);menu.appendChild(row);
  });
  var ex=document.getElementById("bExp");
  if(ex){ex.style.setProperty("background","linear-gradient(180deg,#43d685,#2aa866)","important");
   ex.style.setProperty("color","#07230f","important");ex.style.setProperty("border","1px solid #2aa866","important");
   ex.style.setProperty("padding","5px 16px","important");ex.style.setProperty("border-radius","9px","important");
   ex.style.setProperty("box-shadow","0 2px 10px #2aa86655","important");}
  var pz=document.createElement("div");pz.id="pvZ";
  pz.innerHTML='<button class="pzb" id="pvZm" title="تصغير المعاينة">\u2212</button><b id="pvZv" title="زوم المعاينة — دوس للرجوع 100%">100%</b><button class="pzb" id="pvZp" title="تكبير المعاينة">+</button>';
  var PVSTEPS=[0.25,0.33,0.5,0.67,0.75,1,1.25,1.5,2,3],pvi=5;
  function pvApply(){var c=document.getElementById("cv");if(!c)return;var z=PVSTEPS[pvi];
   if(window.PV&&PV.on){c.style.transform="";}else{c.style.transform="scale("+z+")";c.style.transformOrigin="center center";}
   var v=document.getElementById("pvZv");if(v)v.textContent=Math.round(z*100)+"%";}
  pz.querySelector("#pvZm").onclick=function(e){e.stopPropagation();if(pvi>0){pvi--;pvApply();}};
  pz.querySelector("#pvZp").onclick=function(e){e.stopPropagation();if(pvi<PVSTEPS.length-1){pvi++;pvApply();}};
  pz.querySelector("#pvZv").onclick=function(e){e.stopPropagation();pvi=5;pvApply();};
  window.__pvApply=pvApply;
  var pb=document.getElementById("projbar");
  if(pb&&pb.parentNode===top)top.insertBefore(pz,pb);else top.appendChild(pz);
  var ctl=document.getElementById("ctl");
  if(ctl&&!document.getElementById("tp")){
   var tp=document.createElement("div");tp.id="tp";
   ["bStart","bBack","play","bFwd"].forEach(function(id){var e=document.getElementById(id);if(e)tp.appendChild(e)});
   ctl.appendChild(tp);
   var tcs=ctl.querySelector(".tc");if(tcs)tcs.classList.add("tcR");
  }
  var br=document.getElementById("brand"),mix=document.getElementById("bMix");
  if(br&&mix&&br.parentNode===top&&mix.parentNode===top)top.insertBefore(br,mix);
  try{var _rn=renderNow;renderNow=function(){_rn.apply(this,arguments);window.__pvApply();}}catch(e){}
  setTimeout(pvApply,300);
  top.insertBefore(more,top.querySelector(".sp")||null);
  document.body.appendChild(menu);
  more.onclick=function(e){e.stopPropagation();var on=menu.classList.toggle("on");
   var r=more.getBoundingClientRect();menu.style.top=(r.bottom+6)+"px";menu.style.left=Math.max(8,Math.min(r.left,innerWidth-270))+"px";};
  document.addEventListener("pointerdown",function(e){if(!menu.contains(e.target)&&e.target!==more)menu.classList.remove("on")});
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();
})();
/* ===== تابات الخصائص: صوت / مؤثرات / خصائص ===== */
(function(){
 let INSPTAB="خصائص";
 function headOf(k){try{const h=k.querySelector&&k.querySelector("h3,.ds-hd,.ds-sect-t,.inspSecT,summary");return h?h.textContent:""}catch(_){return ""}}
 function catOf(t){t=t||"";
  if(/صوت|موسيق|مستوى|موجة|كتم|سوم|تطبيع|dB|سرعة|توقيت/.test(t))return "صوت";
  if(/مؤثر|فلتر|لون|تدرج|بلور|ظل|LUT|تشبع|سطوع|تباين|توهج|حدود|شفافية|مزج/.test(t))return "مؤثرات";
  return "خصائص"}
 function apply(){const host=document.getElementById("insp");if(!host)return;
  const bar=host.querySelector("#inspTabs");if(!bar)return;
  /* شريط التابات مخفي بالـCSS في الواجهة الحالية. لو خفيّ، مينفعش نخفي مجموعات:
     كانت بتخفي قسم الصوت والمؤثرات ومفيش طريقة ترجّعها. */
  if(getComputedStyle(bar).display==="none"){host.querySelectorAll(".insG").forEach(g=>g.style.display="");return}
  bar.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.c===INSPTAB));
  host.querySelectorAll(".insG").forEach(g=>{g.style.display=(g.dataset.cat==="*"||g.dataset.cat===INSPTAB)?"":"none"})}
 function group(){const host=document.getElementById("insp");if(!host)return;
  if(host.querySelector("#inspTabs"))return;
  const kids=Array.prototype.slice.call(host.children);if(!kids.length)return;
  let head=null;if(kids[0]&&kids[0].tagName==="H3")head=kids.shift();
  const buckets={"صوت":[],"مؤثرات":[],"خصائص":[]};
  let cur="خصائص";
  kids.forEach(function(k){
   const hd=headOf(k);
   const isLab=k.tagName==="LABEL"||k.tagName==="H3"||!!hd||(k.classList&&(k.classList.contains("ds-sect")||k.classList.contains("ds-card")));
   if(isLab)cur=catOf(hd||(k.tagName==="LABEL"?k.textContent:""));
   (buckets[cur]||buckets["خصائص"]).push(k)});
  host.innerHTML="";
  if(head)host.appendChild(head);
  const bar=document.createElement("div");bar.id="inspTabs";
  ["صوت","مؤثرات","خصائص"].forEach(function(c){const b=document.createElement("button");b.textContent=c;b.dataset.c=c;b.onclick=function(){INSPTAB=c;apply()};bar.appendChild(b)});
  host.appendChild(bar);
  Object.keys(buckets).forEach(function(c){const d=document.createElement("div");d.className="insG";d.dataset.cat=c;buckets[c].forEach(function(e){d.appendChild(e)});host.appendChild(d)});
  apply()}
 window.__inspGroup=group;
 setTimeout(function(){try{group()}catch(e){}},1500);
})();

/* ===== عرض المكتبة: سحب من الحرف + حفظ (يشتغل على كل التابات) ===== */
(function(){
 try{
  var KEY="goby.libw";
  var root=document.documentElement;
  var w=parseFloat(localStorage.getItem(KEY)||"")||360;
  var g=document.getElementById("grid"); if(!g)return;
  var want=w;
  function apply(v){
   want=v;
   /* سقف ذكي: سيب على الأقل 300px للمفتش و380px للبريفيو، عشان مفيش قطع على أي مقاس شاشة */
   var cap=Math.max(320,Math.min(640,window.innerWidth-680));
   v=Math.max(320,Math.min(v,cap));
   root.style.setProperty("--libw",v+"px");
   try{g.style.setProperty("width","min("+v+"px,90vw)","important")}catch(_){}
   try{
    var app=document.getElementById("app");if(app){
     var cs=getComputedStyle(app).gridTemplateColumns.split(" ");
     if(cs.length===3&&window.innerWidth>820){
      var rtl=(root.getAttribute("dir")!=="ltr"),li=rtl?2:0,out=cs.slice();
      out[li]=Math.round(v)+"px";
      var mw=-1,mx=0;
      out.forEach(function(c,k){var n=parseFloat(c)||0;if(k!==li&&n>mx){mx=n;mw=k}});
      if(mw>=0)out[mw]="minmax(0,1fr)";
      app.style.setProperty("grid-template-columns",out.join(" "),"important");
     }
    }
   }catch(_){}
  }
  apply(w);
  var h=document.createElement("div");
  h.id="libGrip";
  h.title="اسحب لتغيير عرض المكتبة";
  h.style.cssText="position:fixed;z-index:31;width:12px;cursor:ew-resize;display:none;border-radius:6px;background:linear-gradient(180deg,#ffffff00,#ffffff22,#ffffff00)";
  document.body.appendChild(h);
  function place(){
   try{
    var r=g.getBoundingClientRect(),rtl=(root.getAttribute("dir")!=="ltr");
    var vis=getComputedStyle(g).display!=="none"&&r.width>0;
    h.style.display=vis?"block":"none";
    if(!vis)return;
    h.style.top=r.top+"px";h.style.height=r.height+"px";
    h.style.left=((rtl?r.left:r.right)-6)+"px";
   }catch(e){}
  }
  setInterval(place,350);
  window.addEventListener("resize",function(){try{apply(want)}catch(_){}});
  var drag=null;
  h.addEventListener("pointerdown",function(e){drag={x:e.clientX,w:g.getBoundingClientRect().width};try{h.setPointerCapture(e.pointerId)}catch(_){}e.preventDefault()});
  h.addEventListener("pointermove",function(e){
   if(!drag)return;
   var rtl=(root.getAttribute("dir")!=="ltr");
   var d=rtl?(drag.x-e.clientX):(e.clientX-drag.x);
   var nw=Math.max(320,Math.min(640,drag.w+d));
   apply(nw);place();
  });
  h.addEventListener("pointerup",function(){
   if(!drag)return;drag=null;
   var nw=parseFloat(root.style.getPropertyValue("--libw"))||360;
   try{localStorage.setItem(KEY,String(Math.round(want)))}catch(_){}
  });
 }catch(e){}
})();

/* ===== شريط التشغيل تحت البريفيو: تخطيط فليكس حقيقي بدل التراكب، والثانوي يختفي لو المساحة ضاقت ===== */
(function(){
 try{
  var st=document.createElement('style');st.id='ctlFit';
  st.textContent=[
   '#ctl{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:6px!important;overflow:hidden!important;position:relative!important;padding:6px 10px!important}',
   '#ctl #tp{position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important;margin:0 2px!important;z-index:auto!important;flex:0 0 auto!important}',
   '#ctl>*{flex:0 0 auto!important;min-width:0!important}',
   '#ctl .tc{min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis}',
   '#ctl #fps{flex:0 0 auto!important}','#ctl #rqBtn{order:9!important}','#ctl .tc{order:0!important;position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important}'
  ].join("");
  document.head.appendChild(st);
  var c=document.getElementById('ctl');if(!c)return;
  function dbSpan(){for(var i=0;i<c.children.length;i++){var e=c.children[i];if(e.tagName!=='BUTTON'&&e.tagName!=='DIV'||e.id==='tp'){if(e.tagName!=='BUTTON'&&/dB/.test(e.textContent||''))return e}}for(var j=0;j<c.children.length;j++){var d=c.children[j];if(/dB/.test(d.textContent||'')&&!d.querySelector('button'))return d}return null}
  function fit(){
   try{
    var t=[dbSpan(),document.getElementById('fps'),document.getElementById('bScopes'),document.getElementById('bSafe'),document.getElementById('bFl'),document.getElementById('bLoop'),document.getElementById('rqBtn')];
    t.forEach(function(e){if(e)e.style.removeProperty('display')});
    for(var i=0;i<t.length;i++){
     if(c.scrollWidth<=c.clientWidth+1)break;
     var e=t[i];if(e)e.style.setProperty('display','none','important');
    }
   }catch(_){}
  }
  try{new ResizeObserver(fit).observe(c)}catch(_){}
  window.addEventListener('resize',fit);
  setInterval(fit,900);fit();
 }catch(e){}
})();

/* معاينة حية لخط النص + شكل الأرقام في إعدادات النص */
(function(){
 try{
  document.addEventListener("change",function(e){
   var t=e.target;if(!t||!t.getAttribute)return;
   var p=t.getAttribute("data-p");
   if(p!=="font"&&p!=="numStyle")return;
   var pv=document.getElementById("fpv");if(!pv)return;
   var sel=document.querySelector('select[data-p="font"]');
   if(sel)pv.style.fontFamily="'"+sel.value+"'";
   var ns=document.querySelector('select[data-p="numStyle"]');
   var sample="الدولية ٢١ — 123";
   if(ns&&ns.value==="ind")sample=sample.replace(/[0-9]/g,function(d){return String.fromCharCode(0x0660+ +d)});
   if(ns&&ns.value==="lat")sample=sample.replace(/[\u0660-\u0669]/g,function(d){return String(d.charCodeAt(0)-0x0660)});
   pv.textContent=sample;
  },true);
 }catch(e){}
})();

/* ===== شريط تشغيل واضح تحت المعاينة: أزرار كبيرة، تشغيل/إيقاف، أول المشروع، إطار للخلف/للأمام، الزمن، تكرار ===== */
(function(){
 try{
  var st=document.createElement('style');st.id='pbarX';
  st.textContent=[
   '#ctl{padding:6px 10px!important;min-height:52px!important;flex-wrap:nowrap!important;gap:8px!important}',
   '#ctl #tp{position:static!important;left:auto!important;right:auto!important;top:auto!important;transform:none!important;display:flex!important;align-items:center!important;gap:6px!important;order:-2!important;flex:0 0 auto!important;z-index:auto!important}',
   '#ctl #pvScrub{flex:1 1 auto!important;width:auto!important;min-width:70px!important;order:2!important}',
   '#ctl #nw-box{order:3!important;flex:0 0 auto!important}',
   '#ctl #tp button{min-width:42px!important;height:38px!important;font-size:15px!important;border-radius:11px!important;padding:0 9px!important;background:#1f2129!important;border:1px solid #33363f!important;color:#e6e8ee!important;display:inline-flex!important;align-items:center!important;justify-content:center!important}',
   '#ctl #tp #play{min-width:50px!important;height:42px!important;font-size:19px!important;background:linear-gradient(180deg,#2ea8ff,#1b7fe0)!important;border-color:#1b7fe0!important;color:#fff!important}',
   '#ctl #tp #bLoop2{min-width:0!important;padding:0 9px!important;font-size:11px!important;font-weight:800!important;white-space:nowrap!important;letter-spacing:0}',
   '#ctl #tp #bLoop2 .tlb{display:inline!important;font-size:inherit!important;font-weight:inherit!important;white-space:nowrap!important}',
   '#ctl .tc{order:-1!important;font-size:12.5px!important;min-width:112px!important;flex:0 0 auto!important}',
   '@media(max-width:560px){#ctl{flex-wrap:wrap!important;row-gap:6px!important}#ctl #tp button{min-width:44px!important;height:44px!important;font-size:16px!important}#ctl #tp #play{min-width:54px!important;height:48px!important;font-size:21px!important}#ctl #tp #bLoop2{min-width:0!important;padding:0 7px!important;font-size:10.5px!important}#ctl .tc{min-width:0!important;font-size:11.5px!important}}'
  ].join("");
  document.head.appendChild(st);
  var tp=document.getElementById('tp');
  if(tp){tp.style.setProperty('position','static','important');tp.style.setProperty('left','auto','important');tp.style.setProperty('transform','none','important');}
  var bs=document.getElementById('bStart');if(bs){bs.title='أول المشروع (Home)';bs.onclick=function(e){e.preventDefault();seek(0)}}
  var bb=document.getElementById('bBack');if(bb){bb.textContent='◀|';bb.title='إطار للخلف (←)';bb.onclick=function(e){e.preventDefault();seek(S.t-1/FPS())}}
  var bf=document.getElementById('bFwd');if(bf){bf.textContent='|▶';bf.title='إطار للأمام (→)';bf.onclick=function(e){e.preventDefault();seek(S.t+1/FPS())}}
  var LOOPKEY='montage_loop';
  function paintLoop(){var b=document.getElementById('bLoop2');if(!b)return;
   b.innerHTML='<span class="tlb" style="display:inline">'+(S.loop?'تكرار: نعم':'تكرار: لا')+'</span>';b.style.setProperty('white-space','nowrap','important');
   b.style.setProperty('background',S.loop?'#1f6f4a':'#1f2129','important');
   b.style.setProperty('border-color',S.loop?'#2f9e6b':'#33363f','important');
   b.style.setProperty('color',S.loop?'#d7ffe9':'#e6e8ee','important');}
  try{var lv=localStorage.getItem(LOOPKEY);S.loop=(lv===null)?true:(lv==='1')}catch(e){S.loop=true}
  if(tp&&!document.getElementById('bLoop2')){
   var lb=document.createElement('button');lb.id='bLoop2';lb.type='button';
   lb.onclick=function(e){e.preventDefault();S.loop=!S.loop;try{localStorage.setItem(LOOPKEY,S.loop?'1':'0')}catch(_){}paintLoop();toast('التكرار: '+(S.loop?'شغال — بيرجع من أول المشروع':'مقفول'))};
   tp.appendChild(lb);
  }
  paintLoop();setTimeout(paintLoop,800);
  addEventListener('keydown',function(e){
   if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
   if(e.code==='Home'){e.preventDefault();seek(0)}
   else if(e.code==='End'){e.preventDefault();seek(S.dur)}
  });
  setInterval(function(){
   var b=document.getElementById('play');
   if(b&&window.ICON){var w=S.playing?'pause':'play';if(b.dataset.ic!==w){b.dataset.ic=w;b.innerHTML=ICON(w,24)}}
   var l=document.getElementById('bLoop2');
   if(l&&((l.textContent||'').indexOf('نعم')>0)!==!!S.loop)paintLoop();
  },250);
 }catch(e){try{console.warn('pbar',e)}catch(_){}}
})();

/* ===== حفظ المشروع كملف .gobyproj وفتحه تاني من الواجهة ===== */
(function(){
 try{
  var CAP=80*1024*1024; /* أقصى حجم لملفات الميديا اللي بتتحفظ جوه المشروع */
  function b64(blob){return new Promise(function(res,rej){var fr=new FileReader();fr.onload=function(){res(String(fr.result).split(",")[1]||"")};fr.onerror=rej;fr.readAsDataURL(blob)})}
  async function blobOf(m){
   try{ if(m.file instanceof Blob) return m.file; }catch(e){}
   try{ var u=(m.el&&(m.el.currentSrc||m.el.src))||""; if(!u) return null; var r=await fetch(u); if(!r.ok) return null; return await r.blob(); }catch(e){ return null }
  }
  function cleanClip(c){var o={};for(var k in c){if(k==="el"||k==="file"||k==="buf"||k==="abuf"||k==="rb"||k==="th"||k==="lot"||k==="seq")continue;if(typeof c[k]==="function")continue;o[k]=c[k]}return o}
  async function saveProj(){
   try{
    var files=[],total=0,manifest=[];
    for(var i=0;i<S.media.length;i++){var m=S.media[i];var b=await blobOf(m);
     if(!b){manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:false});continue}
     if(total+b.size>CAP){manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:false});continue}
     total+=b.size;manifest.push({name:m.name,kind:m.kind,dur:m.dur,embedded:true,mime:b.type||""});
     files.push({name:m.name,data:await b64(b)})}
    /* كل كليب ميديا لازم يطلع من الملف مربوط باسم ميديته. الكليبات اللي بتتعمل
       برمجيًا (سكربتات/قوالب) مبيبقى عندها name، فالربط كان بيضيع والصور
       كانت بتفتح فاضية. هنا بنربط عن طريق عنصر الميديا نفسه قبل الحفظ. */
    var elName=new Map();
    for(var mi=0;mi<S.media.length;mi++){var mm=S.media[mi];if(mm&&mm.el)elName.set(mm.el,mm.name)}
    for(var ci=0;ci<S.clips.length;ci++){var cc=S.clips[ci];
     if((cc.type==="media"||cc.type==="audio")&&!cc.mediaName){
      var nm2=cc.name||elName.get(cc.el);
      if(nm2)cc.mediaName=nm2}}
    var proj={app:"goby-mon",format:"gobyproj",v:2,savedAt:new Date().toISOString(),
      w:S.w,h:S.h,dur:S.dur,fps:FPS(),master:S.master,
      cam3:S.cam3?Object.assign({},S.cam3):null,
      camK3:(S.camK3||[]).map(function(k){return {t:k.t,v:Object.assign({},k.v),e:k.e||"ease",pos:k.pos||null,target:k.target||null}}),
      camMode:S.camMode||null,
      tracks:(S.tracks||[]).map(function(t){var o={};for(var k in t){if(typeof t[k]!=="function")o[k]=t[k]}return o}),
      tid:S.tid,clips:S.clips.map(cleanClip),media:manifest,files:files};
    var blob=new Blob([JSON.stringify(proj)],{type:"application/json"});
    var u=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=u;a.download="project-"+new Date().toISOString().slice(0,16).replace(/[:T]/g,"-")+".gobyproj";a.click();
    setTimeout(function(){try{URL.revokeObjectURL(u)}catch(e){}},4000);
    toast("المشروع اتحفظ كملف ("+Math.round(blob.size/1024)+" كيلوبايت)");
   }catch(e){toast("حفظ المشروع فشل: "+(e&&e.message||e))}
  }
  async function openProj(file){
   try{
    var proj=JSON.parse(await file.text());
    if(proj.format!=="gobyproj")return toast("الملف ده مش مشروع Goby mon");
    pause();
    S.clips=[];S.media=[];S.sel=null;S.msel=[];
    S.w=proj.w||S.w;S.h=proj.h||S.h;S.dur=proj.dur||12;try{if(proj.fps)localStorage.montage_fps=proj.fps}catch(e){}
    try{ S.cam3=proj.cam3?Object.assign({},proj.cam3):null;
      S.camK3=(proj.camK3||[]).map(function(k){return {t:+k.t,v:Object.assign({},k.v||{}),e:k.e||"ease",pos:k.pos||null,target:k.target||null}});
      S.camMode=proj.camMode||null;
      if(window.CAM3&&CAM3.paint)setTimeout(function(){try{CAM3.paint()}catch(e){}},60);
    }catch(e){}
    /* المسارات (الترتيب والظهور والشفافية) كانت مش بتتحفظ خالص، فالمشروع
       يفتح بكليبات على مسارات مش موجودة ومحدش بيرسمها. بنسترجعها، وبنعمل
       أي مسار ناقص بيشاور عليه كليب. */
    try{
     if(proj.tracks&&proj.tracks.length){S.tracks=proj.tracks.map(function(t){var o={};for(var k in t)o[k]=t[k];return o})}
     S.tracks=S.tracks||[];
     var tmax=0;S.tracks.forEach(function(t){if(+t.id>tmax)tmax=+t.id});
     (proj.clips||[]).forEach(function(c){if(+c.track>tmax)tmax=+c.track});
     for(var ti2=1;ti2<=tmax;ti2++){
      if(!S.tracks.some(function(t){return +t.id===ti2}))S.tracks.push({id:ti2,name:"مسار "+ti2})}
     S.tracks.sort(function(a,b){return (+a.id)-(+b.id)});
     S.tid=tmax||S.tid;
    }catch(e){}
    var byName={};
    for(var i=0;i<(proj.files||[]).length;i++){
     var f=proj.files[i],man=(proj.media||[])[i]||{};
     var bin=atob(f.data),len=bin.length,u8=new Uint8Array(len);
     for(var j=0;j<len;j++)u8[j]=bin.charCodeAt(j);
     var blob=new Blob([u8],{type:man.mime||"application/octet-stream"});
     var url=URL.createObjectURL(blob),kind=man.kind||"video",el;
     if(kind==="image"){el=new Image();el.src=url;await el.decode().catch(function(){});}
     else{el=document.createElement(kind==="audio"?"audio":"video");el.src=url;el.preload="auto";el.playsInline=true;
      await new Promise(function(r){el.onloadeddata=r;el.onerror=r;setTimeout(r,4000)})}
     var rec={name:man.name,kind:kind,dur:man.dur,el:el,file:new File([blob],man.name||"media",{type:blob.type})};
     S.media.push(rec);byName[man.name]=rec;
    }
    /* احتياطي للملفات القديمة اللي اتخزنت من غير ربط: بنوزّع الميديا
       المستوردة على كليبات الميديا بالترتيب بدل ما تفتح فاضية. */
    var unlinked=[];
    for(var ui=0;ui<S.media.length;ui++)unlinked.push(S.media[ui]);
    for(var k=0;k<proj.clips.length;k++){
     var c=proj.clips[k];
     if(c.type==="media"||c.type==="audio"){
      var nm=c.mediaName||c.name,m2=byName[nm];
      if(!m2){for(var uj=0;uj<unlinked.length;uj++){var cand=unlinked[uj];
        if(!cand._used&&(c.type==="audio")===(cand.kind==="audio")){m2=cand;break}}}
      if(m2){c.el=m2.el;c.file=m2.file;c.mediaName=m2.name;m2._used=true;delete byName[m2.name]}
     }
     c.id=++S.uid;S.clips.push(c);
    }
    try{if(window.CA&&CA.checkProject)CA.checkProject()}catch(e){}
    /* مشروع فيه خلفية الحارة: موديولها بيتحمّل قبل الرندر */
    try{if(window.MODneedForProject)MODneedForProject(S.clips)}catch(e){}
    try{sizeCanvas()}catch(e){}
    buildTL();insp();req();try{layerThumbs()}catch(e){}
    toast("المشروع اتفتح: "+S.clips.length+" عنصر"+(proj.files&&proj.files.length<((proj.media||[]).length)?" — فيه ملفات ميديا محتاجة استيراد يدوي":""));
   }catch(e){toast("فتح المشروع فشل: "+(e&&e.message||e))}
  }
  var top=document.getElementById("top");
  if(top){
   var bs=document.createElement("button");bs.id="bSaveProj";bs.textContent="حفظ المشروع";bs.title="حفظ المشروع كملف .gobyproj يفتح تاني في البرنامج";
   bs.style.cssText="flex:0 0 auto;font-weight:800;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:#1f6f4a";
   bs.onclick=saveProj;
   var bo=document.createElement("button");bo.id="bOpenProj";bo.textContent="فتح مشروع";bo.title="فتح ملف .gobyproj";
   bo.style.cssText="flex:0 0 auto;font-weight:800;padding:4px 10px;border-radius:8px;border:1px solid #fff3;color:#fff;background:#2a4f8f";
   var inp=document.createElement("input");inp.type="file";inp.accept=".gobyproj,application/json";inp.style.display="none";
   inp.onchange=function(){if(inp.files&&inp.files[0])openProj(inp.files[0]);inp.value=""};
   bo.onclick=function(){inp.click()};
   top.insertBefore(bo,top.firstChild);top.insertBefore(bs,top.firstChild);document.body.appendChild(inp);
  }
 }catch(e){try{console.warn("projfile",e)}catch(_){}}
})();
;
/* ==== modload.js ==== */
/* modload.js — تحميل موديولات المكتبة الثقيلة عند الطلب، مش مع الإقلاع.
   fxall.js وsect.js وalley_scene.js كانوا بيتحمّلوا ويتنفّذوا مع فتح البرنامج
   وكانوا بياخدوا ≈٠.٩ ثانية من زمن الـmain thread (بناء شبكات المصغّرات)
   قبل ما حد يفتح تابهم. دلوقتي:
     - أزرار تاباتهم مسجّلة هنا فورًا عشان الشريط يبان زي ما هو،
     - الموديول بيتحمّل أول ما التاب يتفتح (أو أول ما مشروع فيه خلفية الحارة يتفتح)،
     - وفي الآخر بنحمّلهم في الخلفية بعد ما الصفحة تهدى، فمفيش حاجة تفضل ناقصة. */
(function(){
 if(window.MODload)return;
 var DONE={},LOADING={};
 function load(src){
  if(DONE[src])return Promise.resolve(src);
  if(LOADING[src])return LOADING[src];
  LOADING[src]=new Promise(function(res){
   var s=document.createElement("script");s.src=src;
   s.onload=function(){DONE[src]=1;res(src)};
   s.onerror=function(){LOADING[src]=null;res(null)};
   document.head.appendChild(s);
  });
  return LOADING[src];
 }
 window.MODload=load;
 /* تاب المكتبة → الموديول اللي بيرسمه */
 var MAP={afx:"fxall.js",an:"sect.js",lk:"sect.js",af:"sect.js",bg:"alley_scene.js"};
 /* fxall بيبني على sect (بيقرأ window.SECT)، فلازم يتعمل له تحميل بعده */
 var DEP={"fxall.js":["sect.js"]};
 function loadWith(src){
  var d=DEP[src]||[];
  return Promise.all(d.map(load)).then(function(){return load(src)});
 }
 window.MODforTab=function(t){return MAP[t]||null};
 /* مشروع محفوظ فيه خلفية الحارة: الموديول لازم يكون موجود قبل الرندر */
 window.MODneedForProject=function(clips){
  var need=[];
  (clips||[]).forEach(function(c){
   if(!c)return;
   if(c.type==="bg"&&c.kind==="alley_egy"&&need.indexOf("alley_scene.js")<0)need.push("alley_scene.js");
  });
  need.forEach(loadWith);
  return need.length;
 };
 /* أزرار التابات اللي الموديولات بتضيفها — بنسجّلها هنا بنفس الترتيب */
 try{
  var addTab=function(after,k,l){
   if(TABS.some(function(x){return x[0]===k}))return;
   var i=TABS.findIndex(function(x){return x[0]===after});if(i<0)i=TABS.length-1;
   TABS.splice(i+1,0,[k,l]);
  };
  addTab("fx","afx","تأثيرات");
  addTab("trans","an","حركة");
  addTab("filt","lk","تلوين");
  addTab("sfx","af","صوت+");
  /* الشريط كان اتبنى قبل ما نسجّل الأزرار دي، فبنعيد بناءه عشان تظهر وتشتغل */
  try{buildTabs()}catch(e){}
 }catch(e){}
 /* بنميّز ضغطة المستخدم على تاب من إعادة بناء برمجية وقت الإقلاع
    (فهرس المكتبة بيمر على التابات ويسيب تاب الخلفيات مفتوح لحظة). */
 var USER=0;
 try{
  document.addEventListener("click",function(e){
   var b=e.target&&e.target.closest?e.target.closest("#tabs button[data-t]"):null;
   if(!b)return;
   USER=1;setTimeout(function(){USER=0},600);
  },true);
 }catch(e){}
 /* أول ما تاب يتفتح: حمّل موديوله وبعدين أعد بناء الشبكة عشان بلاطاته تظهر */
 try{
  var _bg=buildGrid,busy={};
  buildGrid=function(){
   var t="";try{t=tab}catch(e){}
   var m=MAP[t];
   if(m&&!DONE[m]&&!busy[m]){
    busy[m]=1;
    /* بنستنى لحظة ونتأكد إن التاب لسه مفتوح: كده بناء الشبكة البرمجي وقت
       الإقلاع مش بيسحب الموديول بدري. */
    setTimeout(function(){
     busy[m]=0;
     var now="";try{now=tab}catch(e){}
     if(now!==t||!USER)return;
     loadWith(m).then(function(){try{buildGrid()}catch(e){}});
    },150);
   }
   return _bg.apply(this,arguments);
  };
 }catch(e){}
 /* شبكة أمان: بعد ما الصفحة تهدى، حمّلهم في الخلفية */
 try{setTimeout(function(){loadWith("sect.js").then(function(){return load("alley_scene.js")});loadWith("fxall.js")},8000)}catch(e){}
})();
;
/* ==== fxchain.js ==== */
/* ============================================================
   Goby mon — عقد التأثيرات (fxchain.js)
   سلسلة تأثيرات مرتبة لكل كليب: كل عقدة بتتطبق على ناتج اللي قبلها،
   في المعاينة وفي التصدير (نفس دالة الرسم). مفيش تأثير وهمي:
   كل عقدة بتعدّل بكسلات فعلية وبتتقاس.
   ============================================================ */
(function(){
const NODES={
 blur:{n:"بلور",def:6,min:0,max:60,step:.5,u:"px",note:"تنعيم/عزل عمق الميدان"},
 sharpen:{n:"حدة",def:.8,min:0,max:2.5,step:.05,u:"",note:"تفاصيل أوضح (unsharp)"},
 glow:{n:"توهج",def:.55,min:0,max:1,step:.02,u:"",note:"هالة ضوء حول الإضاءة العالية"},
 grain:{n:"حبيبات",def:.28,min:0,max:1,step:.02,u:"",note:"خام فيلم — بيشتغل مع الفيديو"},
 vignette:{n:"فينييت",def:.5,min:0,max:1,step:.02,u:"",note:"تغميق الأطراف"},
 pixel:{n:"بكسلة",def:14,min:2,max:90,step:1,u:"px",note:"تقطيع رقمي/موزاييك"},
 mirror:{n:"انعكاس",def:1,min:0,max:1,step:1,u:"",note:"قلب أفقي"},
 hue:{n:"تدوير اللون",def:40,min:-180,max:180,step:5,u:"°",note:"لفة كاملة على عجلة الألوان"}
};
let S1=null,T1=null,T2=null,NZ=null;
function mk(cv,w,h){if(!cv)cv=document.createElement("canvas");if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return cv}
function copy(dst,src,filter){const x=dst.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,dst.width,dst.height);x.filter=filter||"none";x.drawImage(src,0,0);x.filter="none"}
function noise(){if(NZ)return NZ;const n=mk(document.createElement("canvas"),128,128),x=n.getContext("2d"),d=x.createImageData(128,128);
 for(let i=0;i<d.data.length;i+=4){const v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}
 x.putImageData(d,0,0);NZ=n;return n}
function sharpen(cv,amt){const w=cv.width,h=cv.height,x=cv.getContext("2d",{willReadFrequently:true});
 const src=x.getImageData(0,0,w,h),a=src.data,b=new Uint8ClampedArray(a.length),k=amt*0.6;
 for(let y=0;y<h;y++){for(let q=0;q<w;q++){const i=(y*w+q)*4;
  for(let ch=0;ch<3;ch++){const c0=a[i+ch];
   const l=q>0?a[i-4+ch]:c0,r=q<w-1?a[i+4+ch]:c0,u2=y>0?a[i-w*4+ch]:c0,d2=y<h-1?a[i+w*4+ch]:c0;
   b[i+ch]=Math.max(0,Math.min(255,c0+k*(c0*4-l-r-u2-d2)))}b[i+3]=a[i+3]}}
 x.putImageData(new ImageData(b,w,h),0,0)}
function applyChain(cv,chain){
 const w=cv.width,h=cv.height;if(!w||!h)return;
 for(const nd of chain){const amt=+nd.amt;if(!(amt>0))continue;const x=cv.getContext("2d");
  if(nd.k==="blur"){T1=mk(T1,w,h);copy(T1,cv,`blur(${(amt).toFixed(1)}px)`);copy(cv,T1)}
  else if(nd.k==="glow"){T1=mk(T1,w,h);copy(T1,cv,`blur(${Math.max(2,Math.round(Math.min(w,h)*.012*amt))}px)`);
   x.save();x.globalCompositeOperation="lighter";x.globalAlpha=Math.min(1,amt*.9);x.drawImage(T1,0,0);x.restore()}
  else if(nd.k==="grain"){const p=x.createPattern(noise(),"repeat");x.save();x.globalCompositeOperation="overlay";x.globalAlpha=Math.min(1,amt);x.fillStyle=p;x.fillRect(0,0,w,h);x.restore()}
  else if(nd.k==="vignette"){const g=x.createRadialGradient(w/2,h/2,Math.min(w,h)*.18,w/2,h/2,Math.max(w,h)*.72);
   g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,"rgba(0,0,0,"+Math.min(1,amt).toFixed(3)+")");
   x.save();x.globalCompositeOperation="source-over";x.fillStyle=g;x.fillRect(0,0,w,h);x.restore()}
  else if(nd.k==="pixel"){const f=Math.max(2,amt),sw=Math.max(1,Math.round(w/f)),sh=Math.max(1,Math.round(h/f));
   T1=mk(T1,sw,sh);const a=T1.getContext("2d");a.clearRect(0,0,sw,sh);a.drawImage(cv,0,0,sw,sh);
   x.save();x.imageSmoothingEnabled=false;x.clearRect(0,0,w,h);x.drawImage(T1,0,0,w,h);x.restore()}
  else if(nd.k==="mirror"){T1=mk(T1,w,h);copy(T1,cv);x.save();x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);x.translate(w,0);x.scale(-1,1);x.drawImage(T1,0,0);x.restore()}
  else if(nd.k==="hue"){T1=mk(T1,w,h);copy(T1,cv,`hue-rotate(${amt}deg)`);copy(cv,T1)}
  else if(nd.k==="sharpen"){sharpen(cv,amt)}
 }
}
// ---- wrap the clip renderer so the chain applies per clip (preview + export) ----
function install(){
 if(window.__fxInstalled||typeof window.drawClipMB!=="function")return;
 window.__fxInstalled=true;
 const raw=window.drawClipMB;
 window.drawClipMB=function(ctx,c,t,w,h){
  c=(window.KFX&&KFX.apply(c,t))||c;
  if(!c||!c.fx||!c.fx.length)return raw.apply(this,arguments);
  const cw=ctx.canvas.width,ch=ctx.canvas.height;if(!cw||!ch)return raw.apply(this,arguments);
  S1=mk(S1,cw,ch);const fx=S1.getContext("2d");fx.setTransform(1,0,0,1,0,0);fx.clearRect(0,0,cw,ch);
  try{fx.setTransform(ctx.getTransform())}catch(e){fx.setTransform(1,0,0,1,0,0)}
  raw.call(this,fx,c,t,w,h);
  try{applyChain(S1,c.fx)}catch(e){}
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(S1,0,0);ctx.restore();
 };
}
// ---- inspector card ----
function card(c){
 const fx=c.fx||[];
 const rows=fx.map((nd,i)=>{const N=NODES[nd.k]||{n:nd.k,min:0,max:1,step:.01,u:""};
  return `<div class="fxrow" data-i="${i}" style="display:block;padding:5px 0 7px;border-bottom:1px solid var(--ln)">
   <div style="display:flex;align-items:center;gap:5px;margin-bottom:3px">
    <b style="font-size:11px;flex:1">${i+1}. ${N.n}</b>
    <b class="ds-slv" data-v="${i}" style="min-width:40px;text-align:center">${fmtV(nd.amt,N.u)}</b>
    <button class="ds-btn fxup" data-i="${i}" title="قدّم العقدة" ${i===0?"disabled":""}>↑</button>
    <button class="ds-btn fxdn" data-i="${i}" title="أخّر العقدة" ${i===fx.length-1?"disabled":""}>↓</button>
    <button class="ds-btn fxdel" data-i="${i}" title="شيل العقدة">×</button>
   </div>
   <input type="range" class="fxa" data-i="${i}" min="${N.min}" max="${N.max}" step="${N.step}" value="${nd.amt}" style="--fill:${Math.max(0,Math.min(100,((nd.amt-N.min)/((N.max-N.min)||1))*100)).toFixed(0)}%"></div>`}).join("");
 return DS.card({ic:"◈",title:"عقد التأثيرات",badge:"PRO",sub:"سلسلة مرتبة على الكليب: كل عقدة بتتطبق على ناتج اللي قبلها — في المعاينة وفي التصدير. الترتيب بيفرق فعلًا.",
  body:`${rows||'<p class="ds-note">مفيش عقد لسه. ضيف أول عقدة من تحت.</p>'}
   <div class="ds-acts"><select class="ds-in" id="fxAdd" style="flex:1">${Object.entries(NODES).map(([k,v])=>`<option value="${k}">${v.n} — ${v.note}</option>`).join("")}</select><button class="ds-btn" id="fxAddB">+ ضيف عقدة</button></div>
   ${fx.length?'<button class="ds-btn" id="fxClr" style="margin-top:6px">امسح كل العقد</button>':''}`});
}
function fmtV(v,u){return u==="px"?Math.round(v)+"px":u==="°"?Math.round(v)+"°":(+v).toFixed(2)}
function wire(el,c,api){
 const snap=api.snap,req=api.req,toast=api.toast,redraw=api.redraw;
 el.querySelectorAll(".fxa").forEach(inp=>{inp.oninput=()=>{const i=+inp.dataset.i;c.fx[i].amt=+inp.value;const b=el.querySelector('[data-v="'+i+'"]');if(b)b.textContent=fmtV(+inp.value,(NODES[c.fx[i].k]||{}).u);
  const N=NODES[c.fx[i].k]||{min:0,max:1};inp.style.setProperty("--fill",(Math.max(0,Math.min(100,(+inp.value-N.min)/((N.max-N.min)||1)*100))).toFixed(0)+"%");req()};inp.onchange=()=>{S_dirty(api)}});
 el.querySelectorAll(".fxup").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(i<=0)return;snap();const t=c.fx[i];c.fx[i]=c.fx[i-1];c.fx[i-1]=t;redraw()});
 el.querySelectorAll(".fxdn").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;if(i>=c.fx.length-1)return;snap();const t=c.fx[i];c.fx[i]=c.fx[i+1];c.fx[i+1]=t;redraw()});
 el.querySelectorAll(".fxdel").forEach(b=>b.onclick=()=>{const i=+b.dataset.i;snap();c.fx.splice(i,1);if(!c.fx.length)delete c.fx;redraw();toast("العقدة اتشالت")});
 const ab=el.querySelector("#fxAddB");
 if(ab)ab.onclick=()=>{const k=el.querySelector("#fxAdd").value;snap();c.fx=c.fx||[];c.fx.push({k,amt:NODES[k].def});redraw();toast("اتضافت عقدة: "+NODES[k].n)};
 const cb=el.querySelector("#fxClr");
 if(cb)cb.onclick=()=>{snap();delete c.fx;redraw();toast("كل العقد اتشالت")};
}
function S_dirty(api){try{api.dirty()}catch(e){}}
window.FXCHAIN={NODES,card,wire,install,applyChain};
setTimeout(install,0);
if(document.readyState!=="loading")install();else document.addEventListener("DOMContentLoaded",install);
try{if(window.MODS)MODS.register("fxchain",{label:"عقد التأثيرات",wake:()=>{install()}})}catch(e){}
})();
;
/* ==== gradeassist.js ==== */
/* ============================================================
   Goby mon — مساعد التلوين بالقواعد (gradeassist.js)
   مفيش موديل ولا AI: بيقيس الإطار فعليًا (سطوع/تباين/تشبع/ميل لوني)
   وبيقترح قيم تلوين على نفس محرك GRADE، وبيشرح سبب كل اقتراح.
   ============================================================ */
(function(){
function stats(canvas){
 const w=canvas.width,h=canvas.height;if(!w||!h)return null;
 const x=canvas.getContext("2d",{willReadFrequently:true});
 let d;try{d=x.getImageData(0,0,w,h).data}catch(e){return null}
 const step=Math.max(4,Math.floor((w*h)/40000))*4;
 let n=0,sum=0,sum2=0,rs=0,gs=0,bs=0,sat=0,dark=0,bright=0;
 for(let i=0;i<d.length;i+=step){const r=d[i],g=d[i+1],b=d[i+2];
  const l=(.2126*r+.7152*g+.0722*b)/255;
  sum+=l;sum2+=l*l;rs+=r;gs+=g;bs+=b;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b);sat+=mx?(mx-mn)/mx:0;
  if(l<.02)dark++;if(l>.98)bright++;n++}
 if(!n)return null;
 const avg=sum/n,std=Math.sqrt(Math.max(0,sum2/n-avg*avg));
 return {avg,std,sat:sat/n,r:rs/n,g:gs/n,b:bs/n,dark:dark/n,bright:bright/n,n};
}
function suggest(s){
 if(!s)return {grade:{},notes:[],why:"مفيش صورة أقيسها"};
 const g={},notes=[];
 const ev=v=>Math.round(v*100)/100;
 // exposure
 if(s.avg<.30){g.ex=ev(Math.min(.9,(.34-s.avg)*2.2));notes.push({k:"ex",t:"الصورة غامقة (سطوع "+Math.round(s.avg*100)+"%) — رفع التعريض",v:"+"+g.ex.toFixed(2)+" stop"})}
 else if(s.avg>.68){g.ex=ev(-Math.min(.9,(s.avg-.62)*2.2));notes.push({k:"ex",t:"الصورة فاتحة أوي (سطوع "+Math.round(s.avg*100)+"%) — تقليل التعريض",v:g.ex.toFixed(2)+" stop"})}
 else notes.push({k:"ex",t:"التعريض في المدى الطبيعي ("+Math.round(s.avg*100)+"%)",v:"سيبه زي ما هو"});
 // contrast from std dev
 if(s.std<.16){g.ct=ev(1+Math.min(.45,(.19-s.std)*2.6));notes.push({k:"ct",t:"تباين واطي (انحراف "+s.std.toFixed(3)+") — زيادة التباين",v:"×"+g.ct.toFixed(2)})}
 else if(s.std>.30){g.ct=ev(1-Math.min(.2,(s.std-.28)*1.4));notes.push({k:"ct",t:"تباين عالي جدًا — تنعيم بسيط",v:"×"+g.ct.toFixed(2)})}
 else notes.push({k:"ct",t:"التباين متوازن ("+s.std.toFixed(3)+")",v:"سيبه"});
 // colour cast: compare r vs b, g vs (r+b)/2
 const rb=(s.r-s.b)/255, gmag=(s.g-(s.r+s.b)/2)/255;
 if(rb>.05){g.tp=ev(-Math.min(.5,rb*2.2));notes.push({k:"tp",t:"الصورة مايلة للبرتقالي/الدافي — تصحيح ناحية البرد",v:g.tp.toFixed(2)})}
 else if(rb<-.05){g.tp=ev(Math.min(.5,-rb*2.2));notes.push({k:"tp",t:"الصورة مايلة للأزرق — تصحيح ناحية الدفء",v:"+"+g.tp.toFixed(2)})}
 else notes.push({k:"tp",t:"توازن الألوان طبيعي",v:"سيبه"});
 if(Math.abs(gmag)>.035){g.tn=ev(-Math.max(-.4,Math.min(.4,gmag*2)));notes.push({k:"tn",t:(gmag>0?"أخضر زايد — تعديل الماجنتا":"ماجنتا زايد — تعديل الأخضر"),v:g.tn.toFixed(2)})}
 // saturation
 if(s.sat<.22){g.sa=ev(1+Math.min(.5,(.26-s.sat)*2));notes.push({k:"sa",t:"تشبع واطي ("+Math.round(s.sat*100)+"%) — زيادة التشبع",v:"×"+g.sa.toFixed(2)})}
 else if(s.sat>.55){g.sa=ev(1-Math.min(.25,(s.sat-.5)*1.2));notes.push({k:"sa",t:"تشبع عالي — تنعيم",v:"×"+g.sa.toFixed(2)})}
 // clipping
 if(s.dark>.25)notes.push({k:"clip",t:"فيه "+Math.round(s.dark*100)+"% ظلال محروقة (أسود صافي)",v:"محتاج رفع ظلال (Lift)"});
 if(s.bright>.12)notes.push({k:"clip",t:"فيه "+Math.round(s.bright*100)+"% إضاءات محروقة (أبيض صافي)",v:"محتاج تنزيل Gain"});
 return {grade:g,notes};
}
function card(c){
 return DS.card({ic:IG("sparkle",14),title:"مساعد التلوين",badge:"قواعد",sub:"بيقيس الإطار اللي في المعاينة (سطوع، تباين، تشبع، ميل لوني) وبيقترح تلوين — مفيش AI، قواعد على أرقام حقيقية.",body:`
  <div id="gaStats" class="ds-note">لسه مفيش قياس — دوس «اقيس الإطار».</div>
  <div id="gaList" style="margin:6px 0"></div>
  <div class="ds-acts"><button class="ds-btn" id="gaRun">اقيس الإطار</button><button class="ds-btn" id="gaApply" disabled>طبّق الاقتراح</button></div>`});
}
function wire(el,c,api){
 let last=null;
 const statsEl=el.querySelector("#gaStats"),listEl=el.querySelector("#gaList"),ap=el.querySelector("#gaApply"),run=el.querySelector("#gaRun");
 if(!run)return;
 run.onclick=()=>{
  const cv=document.getElementById("cv");
  const s=stats(cv);
  if(!s){statsEl.textContent="مش قادر أقرا بكسلات المعاينة";return}
  last=suggest(s);
  statsEl.innerHTML=`سطوع ${Math.round(s.avg*100)}% · تباين ${s.std.toFixed(3)} · تشبع ${Math.round(s.sat*100)}% · ميل (R−B) ${Math.round(s.r-s.b)}`;
  listEl.innerHTML=last.notes.map(n=>`<div style="font-size:11px;padding:3px 0;border-bottom:1px solid var(--ln);display:flex;gap:6px"><span style="flex:1">${n.t}</span><b class="ds-slv" style="min-width:64px;text-align:left">${n.v}</b></div>`).join("");
  const has=Object.keys(last.grade).length>0;
  ap.disabled=!has;ap.textContent=has?"طبّق الاقتراح ("+Object.keys(last.grade).length+" إعداد)":"مفيش تغيير مطلوب";
 };
 ap.onclick=()=>{if(!last||!Object.keys(last.grade).length)return;
  api.snap();c.g=Object.assign({},c.g||{},last.grade);api.redraw();
  api.toast("التلوين اتطبق من المساعد: "+Object.keys(last.grade).length+" إعداد")};
}
window.GASSIST={stats,suggest,card,wire};
try{if(window.MODS)MODS.register("gradeassist",{label:"مساعد التلوين",wake:()=>{}})}catch(e){}
})();
;
/* ==== subjectmask.js ==== */
/* ==========================================================
   subjectmask.js — قناع الشخص (MediaPipe Selfie Segmenter)
   بيعمل قناع أبيض/أسود للشخص من نفس صورة الكليب، وبيتحط كقناع
   للتلوين (نفس مسار الماسك المستطيل/البيضاوي) — فالتلوين والـLUT
   والمنحنيات بيتطبقوا على الشخص بس. الموديل محلي (vendor/mp).
   ========================================================== */
(function(){
async function maskFor(c,maxSide){
 if(!c||!c.el)throw new Error("الكليب مش صورة/فيديو");
 if(typeof mpLoad!=="function")throw new Error("موديل MediaPipe مش محمّل");
 const {seg}=await mpLoad();
 const el=c.el;
 const W=el.naturalWidth||el.videoWidth||el.width,H=el.naturalHeight||el.videoHeight||el.height;
 if(!W||!H)throw new Error("مفيش أبعاد للصورة");
 const k=Math.min(1,(maxSide||512)/Math.max(W,H));
 const w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k));
 const src=document.createElement("canvas");src.width=w;src.height=h;
 const sx=src.getContext("2d",{willReadFrequently:true});
 sx.drawImage(el,0,0,w,h);
 const res=seg.segment(src);
 const m=res.categoryMask,mw=m.width,mh=m.height,md=m.getAsUint8Array();
 const out=document.createElement("canvas");out.width=mw;out.height=mh;
 const ox=out.getContext("2d");
 const img=ox.createImageData(mw,mh),d=img.data;
 let on=0;
 for(let i=0;i<mw*mh;i++){
  const v=md[i]?255:0;if(v)on++;
  d[i*4]=v;d[i*4+1]=v;d[i*4+2]=v;d[i*4+3]=255;
 }
 ox.putImageData(img,0,0);
 if(res.close)res.close();
 return {mask:out,cover:on/(mw*mh),w:mw,h:mh};
}
async function apply(c,opt){
 opt=opt||{};
 const r=await maskFor(c,opt.maxSide);
 const g=c.g=c.g||{};
 g.mask=g.mask||{};
 g.mask.type="subject";
 g.mask.amt=opt.amt===undefined?1:opt.amt;
 g.mask.inv=!!opt.inv;
 Object.defineProperty(g.mask,"_m",{value:r.mask,enumerable:false,writable:true,configurable:true});
 return r;
}
function has(c){return !!(c&&c.g&&c.g.mask&&c.g.mask.type==="subject"&&c.g.mask._m)}
window.SUBJMASK={maskFor,apply,has};
try{if(window.MODS)MODS.register("subjectmask",{label:"قناع الشخص",wake:()=>{}})}catch(e){}
})();
;
/* ==== amask.js ==== */
/* amask.js — أقنعة شفافية للكليب (مستطيل/دائرة/بيضاوي/مستطيل مدوّر) + ريشة + عكس
   + كيفريمات للقناع + تتبع تلقائي (مطابقة قالب SAD، بدون مكتبات). تتطبق في المعاينة والتصدير. */
(function(){
 const SH=[["rect","مستطيل"],["round","مستطيل مدوّر"],["ellipse","بيضاوي / دائرة"]];
 const TMP=document.createElement("canvas");
 function def(){return{on:true,shape:"ellipse",x:.5,y:.5,w:.4,h:.4,rot:0,feather:.02,inv:false,kf:[]}}
 function at(am,lt){const o={x:am.x,y:am.y,w:am.w,h:am.h,rot:am.rot},k=am.kf;
  if(!k||!k.length)return o;
  const f=k.slice().sort((a,b)=>a[0]-b[0]);
  const pick=r=>({x:r[1],y:r[2],w:r[3],h:r[4],rot:r[5]});
  if(lt<=f[0][0])return pick(f[0]);if(lt>=f[f.length-1][0])return pick(f[f.length-1]);
  for(let i=0;i<f.length-1;i++){const a=f[i],b=f[i+1];if(lt>=a[0]&&lt<=b[0]){const u=(lt-a[0])/Math.max(1e-6,b[0]-a[0]);
    const s=u*u*(3-2*u),L=j=>a[j]+(b[j]-a[j])*s;return{x:L(1),y:L(2),w:L(3),h:L(4),rot:L(5)}}}
  return o}
 function path(g,am,m,w,h){const cx=m.x*w,cy=m.y*h,mw=m.w*w,mh=m.h*h;
  g.save();g.translate(cx,cy);g.rotate((m.rot||0)*Math.PI/180);g.beginPath();
  if(am.shape==="ellipse")g.ellipse(0,0,Math.max(1,mw/2),Math.max(1,mh/2),0,0,Math.PI*2);
  else{const r=am.shape==="round"?Math.min(mw,mh)*.2:0,x=-mw/2,y=-mh/2;
   g.moveTo(x+r,y);g.arcTo(x+mw,y,x+mw,y+mh,r);g.arcTo(x+mw,y+mh,x,y+mh,r);g.arcTo(x,y+mh,x,y,r);g.arcTo(x,y,x+mw,y,r);g.closePath()}
  g.restore()}
 function wrap(){
  if(typeof drawClipMB!=="function"||drawClipMB.__am)return;
  const orig=drawClipMB;
  drawClipMB=function(ctx,c,t,w,h){
   const am=c.am;if(!am||!am.on||am.shape==="none")return orig(ctx,c,t,w,h);
   const cv=ctx.canvas;if(TMP.width!==cv.width||TMP.height!==cv.height){TMP.width=cv.width;TMP.height=cv.height}
   const g=TMP.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.globalAlpha=1;g.filter="none";g.clearRect(0,0,TMP.width,TMP.height);
   let M;try{M=ctx.getTransform()}catch(e){M=new DOMMatrix([1,0,0,1,0,0])}
   g.setTransform(M);orig(g,c,t,w,h);
   const m=at(am,t-c.start),sc=Math.hypot(M.a,M.b)||1,fe=Math.max(0,am.feather||0)*Math.min(w,h)*sc;
   g.save();g.setTransform(M);g.globalCompositeOperation=am.inv?"destination-out":"destination-in";
   if(fe>.3)g.filter="blur("+fe.toFixed(2)+"px)";
   g.fillStyle="#000";path(g,am,m,w,h);g.fill();g.restore();
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(TMP,0,0);ctx.restore()};
  drawClipMB.__am=1;window.drawClipMB=drawClipMB}
 // ---- تتبع ----
 const TW=200;
 async function frameAt(c,t,cv){
  const v=c.type==="media"&&c.el&&c.el.tagName==="VIDEO"?c.el:null;
  if(v){const sp=c.p.speed||1;let want=c.p.rev?(c.p.in||0)+Math.max(0,c.dur-(t-c.start))*sp:(t-c.start)*sp+(c.p.in||0);
   want=Math.min(want,Math.max(0,(v.duration||1e9)-.05));if(Math.abs(v.currentTime-want)>.001)await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=want;setTimeout(f,1500)})}
  const g=cv.getContext("2d");g.setTransform(1,0,0,1,0,0);g.fillStyle="#808080";g.fillRect(0,0,cv.width,cv.height);
  g.setTransform(cv.width/S.w,0,0,cv.width/S.w,0,0);
  const sv=window.CS;try{window.CS=cv.width/S.w}catch(e){}
  drawClip(g,c,t,S.w,S.h);
  g.setTransform(1,0,0,1,0,0);
  const d=g.getImageData(0,0,cv.width,cv.height).data,o=new Float32Array(cv.width*cv.height);
  for(let i=0;i<o.length;i++)o[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;return o}
 function patch(f,W,x0,y0,pw,ph){const o=new Float32Array(pw*ph);for(let y=0;y<ph;y++)for(let x=0;x<pw;x++)o[y*pw+x]=f[(y0+y)*W+x0+x];return o}
 function match(f,W,H,T,pw,ph,cx,cy,R){let best=1e18,bx=cx,by=cy;
  for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const x0=cx+dx,y0=cy+dy;if(x0<0||y0<0||x0+pw>W||y0+ph>H)continue;
   let s=0;for(let y=0;y<ph;y+=2){const r=(y0+y)*W+x0,q=y*pw;for(let x=0;x<pw;x+=2){const e=f[r+x]-T[q+x];s+=e<0?-e:e}if(s>=best)break}
   if(s<best){best=s;bx=x0;by=y0}}
  return{x:bx,y:by,cost:best/(pw*ph/4)}}
 async function track(c,onp){
  const am=c.am;if(!am||!am.on)throw new Error("فعّل قناع الأول");
  const H=Math.round(TW*S.h/S.w),cv=document.createElement("canvas");cv.width=TW;cv.height=H;
  const lt0=Math.max(0,Math.min(c.dur,S.t-c.start)),step=.05,pts=[];
  const m0=at(am,lt0);let pw=Math.max(8,Math.round(m0.w*TW)),ph=Math.max(8,Math.round(m0.h*H));
  pw=Math.min(pw,TW-4);ph=Math.min(ph,H-4);
  let cx=Math.round(m0.x*TW-pw/2),cy=Math.round(m0.y*H-ph/2);cx=Math.max(0,Math.min(TW-pw,cx));cy=Math.max(0,Math.min(H-ph,cy));
  let f=await frameAt(c,c.start+lt0,cv),T=patch(f,TW,cx,cy,pw,ph);
  const out=[[lt0,m0.x,m0.y,m0.w,m0.h,m0.rot,0]];let lost=0,worst=0;
  const T0=Float32Array.from(T),n=Math.floor((c.dur-lt0)/step),CAP=Math.max(4,Math.round(TW*.025)),costs=[],spans=[];
  let curLost=false,ls=0,hold=0;
  for(let i=1;i<=n;i++){const lt=lt0+i*step;
   f=await frameAt(c,c.start+lt,cv);
   const med=costs.length?costs.slice(-8).sort((a,b)=>a-b)[Math.floor(Math.min(costs.length,8)/2)]:0;
   const thr=Math.max(14,med*2.2+4);
   let r=match(f,TW,H,T,pw,ph,cx,cy,CAP);
   // حد أقصى للإزاحة: لو القفزة أكبر من CAP نعتبرها غير موثوقة
   const jump=Math.hypot(r.x-cx,r.y-cy);
   let bad=r.cost>thr||jump>CAP*1.05||(Math.abs(r.x-cx)>=CAP&&Math.abs(r.y-cy)>=CAP);
   if(bad||curLost){
    // إعادة اكتشاف: بحث واسع بالقالب الأصلي
    const rr=match(f,TW,H,T0,pw,ph,cx,cy,Math.round(TW*.5));
    const rr2=match(f,TW,H,T,pw,ph,cx,cy,Math.round(TW*.25));
    const q=rr.cost<=rr2.cost?rr:rr2;
    if(q.cost<=Math.max(18,thr*.9)&&Math.hypot(q.x-cx,q.y-cy)<=TW*.5&&(!curLost||true)&&q.cost<(curLost?16:thr)){
     if(curLost){spans.push([+ls.toFixed(2),+lt.toFixed(2)]);curLost=false}
     r=q;bad=false}
   }
   worst=Math.max(worst,r.cost);
   if(bad){lost++;if(!curLost){curLost=true;ls=lt}
    out.push([lt,(cx+pw/2)/TW,(cy+ph/2)/H,m0.w,m0.h,m0.rot,1])}
   else{
    costs.push(r.cost);cx=r.x;cy=r.y;
    out.push([lt,(cx+pw/2)/TW,(cy+ph/2)/H,m0.w,m0.h,m0.rot,0]);
    const nt=patch(f,TW,cx,cy,pw,ph);for(let k=0;k<T.length;k++)T[k]=T[k]*.85+nt[k]*.15}
   if(onp&&i%5===0){onp(i,n);await new Promise(r=>setTimeout(r,0))}}
  if(curLost)spans.push([+ls.toFixed(2),+(lt0+n*step).toFixed(2)]);
  return{kf:out,lost,worst,spans}}
 // ---- واجهة ----
 function ui(){
  if(typeof insp!=="function"||insp.__am)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx"||(S.msel||[]).length>1)return;
   const el=$("#insp");if(!el)return;const am=c.am,on=!!(am&&am.on);
   const lt=Math.max(0,Math.min(c.dur,S.t-c.start)),m=on?at(am,lt):null;
   const sl=(k,lab,mn,mx,st,v)=>`<label class="ds-lab">${lab} <b class="ds-slv" id="amv_${k}">${(+v).toFixed(2)}</b></label><input type="range" data-am="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`;
   const body=`<div class="ds-acts"><button class="ds-btn" id="amOn">${on?"إلغاء القناع":"إضافة قناع"}</button></div>`+(on?
    `<label class="ds-lab">الشكل</label><select class="ds-in" id="amShape">${SH.map(s=>`<option value="${s[0]}" ${am.shape===s[0]?"selected":""}>${s[1]}</option>`).join("")}</select>`+
    sl("x","أفقي",-.5,1.5,.01,m.x)+sl("y","رأسي",-.5,1.5,.01,m.y)+sl("w","العرض",.02,2,.01,m.w)+sl("h","الارتفاع",.02,2,.01,m.h)+sl("rot","دوران°",-180,180,1,m.rot)+sl("feather","ريشة الحافة",0,.3,.005,am.feather)+
    `<label class="ds-lab"><input type="checkbox" id="amInv" ${am.inv?"checked":""}> عكس القناع</label>
     <div class="ds-acts"><button class="ds-btn" id="amKf">كي فريم للقناع (${(am.kf||[]).length})</button><button class="ds-btn" id="amKc">مسح الكيفريمات</button></div>
     <div class="ds-acts"><button class="ds-btn" id="amTr">تتبع تلقائي من المؤشر للنهاية</button></div>
     ${am.lostSpans&&am.lostSpans.length?`<p class="ds-note" style="color:#ff6b6b">⚠ التتبع فقد الهدف في: ${am.lostSpans.map(x=>x[0]+"–"+x[1]+"ث").join("، ")} — القناع هناك واقف في آخر مكان موثوق.</p>`:(am.tracked?`<p class="ds-note" style="color:#6bd48a">التتبع ثابت طول المدة.</p>`:"")}
     <p class="ds-note" id="amSt">التتبع بيتابع الحركة (إزاحة) بس، ولو الجسم بيدور أو بيكبر أو بيتغطى صحّح بكيفريم يدوي.</p>`:"");
   el.insertAdjacentHTML("beforeend",DS.card({title:"قناع الشفافية",body}));
   const rd=()=>{insp();req()};
   $("#amOn").onclick=()=>{snap();if(on)c.am=null;else c.am=def();rd()};
   if(!on)return;
   $("#amShape").onchange=e=>{snap();am.shape=e.target.value;req()};
   el.querySelectorAll("[data-am]").forEach(i=>i.oninput=()=>{const k=i.dataset.am,v=+i.value;$("#amv_"+k).textContent=v.toFixed(2);
    if(k==="feather"){am.feather=v}else if(am.kf&&am.kf.length){const idx={x:1,y:2,w:3,h:4,rot:5}[k];let r=am.kf.find(a=>Math.abs(a[0]-lt)<.04);
      if(!r){const q=at(am,lt);r=[lt,q.x,q.y,q.w,q.h,q.rot];am.kf.push(r)}r[idx]=v}else am[k]=v;req()});
   el.querySelectorAll("[data-am]").forEach(i=>i.onchange=()=>snap());
   $("#amInv").onchange=e=>{snap();am.inv=e.target.checked;req()};
   $("#amKf").onclick=()=>{snap();const q=at(am,lt);am.kf=(am.kf||[]).filter(a=>Math.abs(a[0]-lt)>=.04);am.kf.push([lt,q.x,q.y,q.w,q.h,q.rot]);toast("اتضاف كي فريم للقناع");rd()};
   $("#amKc").onclick=()=>{snap();am.kf=[];rd()};
   $("#amTr").onclick=async()=>{const b=$("#amTr"),st=$("#amSt");b.disabled=true;try{
     const r=await track(c,(i,n)=>{st.textContent="تتبع… "+i+" / "+n});snap();
     am.kf=(am.kf||[]).filter(a=>a[0]<lt-.04).concat(r.kf);am.lostSpans=r.spans;am.tracked=true;
     toast(r.lost?"⚠ التتبع فقد الهدف في "+r.lost+" إطار ("+r.spans.map(x=>x[0]+"–"+x[1]+"ث").join("، ")+") — صحّح بكيفريم يدوي":"التتبع خلص: "+r.kf.length+" كي فريم");}catch(e){toast("التتبع فشل: "+e.message)}
     rd()}});
  insp.__am=1;window.insp=insp}
 window.AMASK={at,track,def,wrap,ui};
 try{wrap();ui();addEventListener("load",()=>{try{MODS.register("amask",{label:"أقنعة الشفافية"})}catch(e){console.error("amask reg",e)}})}catch(e){console.error("amask",e)}
})();
;
/* ==== ffimp.js ==== */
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
;
/* ==== proxy.js ==== */
/* proxy.js — ميديا بروكسي: نسخة فيديو خفيفة (عرض 480) للمعاينة بس، عن طريق ffmpeg.wasm. التصدير بيستخدم الأصلي دايما. */
(function(){
 const P={on:true,busy:0};
 P.use=c=>{if(!P.on||window.__EXPORTING||!c.el||c.el.tagName!=="VIDEO")return null;const m=(S.media||[]).find(x=>x.el===c.el);return m&&m.pel&&m.pel.videoWidth?m.pel:null};
 P.make=async m=>{if(!m||m.kind!=="video"||!m.file||!window.FFIMP)throw new Error("مفيش ملف أصلي");
  P.busy++;try{const u=await FFIMP.transcode(m.file,{maxW:480});const v=document.createElement("video");v.src=u;v.playsInline=true;v.muted=true;v.preload="auto";
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("proxy load"));setTimeout(()=>no(new Error("timeout")),30000)});m.pel=v;req();return v}finally{P.busy--}};
 P.clear=m=>{if(m&&m.pel){try{URL.revokeObjectURL(m.pel.src)}catch(e){}delete m.pel;req()}};
 window.PXY=P;
 function ui(){const ins=document.getElementById("insp");if(!ins||document.getElementById("pxyBox"))return;}
 const old=window.binPreview;
 try{const _bp=binPreview;binPreview=function(m){_bp(m);if(m.kind!=="video")return;const pv=document.getElementById("binpv");if(!pv)return;
  const d=document.createElement("div");d.style.cssText="padding:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const b=document.createElement("button");b.id="pxyBtn";b.textContent=m.pel?"حذف البروكسي":"إنشاء بروكسي (معاينة خفيفة)";
  const st=document.createElement("span");st.id="pxySt";st.style.cssText="font-size:11px;color:var(--mu)";st.textContent=m.pel?"البروكسي شغال للمعاينة. التصدير بالأصلي.":"";
  b.onclick=async()=>{if(m.pel){P.clear(m);b.textContent="إنشاء بروكسي (معاينة خفيفة)";st.textContent="اتحذف";return}
   b.disabled=true;st.textContent="بحوّل… (أول مرة بيحمّل ffmpeg)";try{await P.make(m);b.textContent="حذف البروكسي";st.textContent="جاهز. المعاينة بالبروكسي والتصدير بالأصلي."}catch(e){st.textContent="فشل: "+e.message}b.disabled=false};
  d.append(b,st);pv.appendChild(d)}}catch(e){}
})();
;
/* ==== pvzoom.js ==== */
/* pvzoom.js — زووم المعاينة لحد 1000% (عجلة الماوس حوالين المؤشر / قرص بإصبعين / أزرار + و − / ملاءمة).
   السحب: زر الماوس الأوسط أو Alt+سحب أو Shift+سحب. تحويل CSS على المعاينة بس — مفيش أي تأثير على التصدير أو الليّ أوت. */
(function(){
 const prev=document.getElementById("prev"),stage=document.getElementById("stage");if(!prev||!stage)return;
 const Z={z:1,px:0,py:0};window.PVZ=Z;
 prev.style.overflow="hidden";prev.style.position=prev.style.position||"relative";stage.style.transformOrigin="50% 50%";
 const lab=document.createElement("div");
 lab.id="pvzBar";lab.style.cssText="position:absolute;top:8px;left:8px;z-index:6;display:flex;gap:2px;align-items:center;direction:ltr;background:#0b0d12cc;border:1px solid #ffffff1a;border-radius:8px;padding:2px 4px;backdrop-filter:blur(4px)";
 lab.innerHTML='<button class="ds-btn" style="min-width:0;flex:0 0 auto;width:24px;height:22px;padding:0;font-size:14px;line-height:20px;overflow:visible" id="pvzM" title="تصغير">−</button><span id="pvzL" style="min-width:48px;text-align:center;font-size:12px;color:var(--mu,#aaa)">100%</span><button class="ds-btn" style="min-width:0;flex:0 0 auto;width:24px;height:22px;padding:0;font-size:14px;line-height:20px;overflow:visible" id="pvzP" title="تكبير">+</button><button class="ds-btn" style="min-width:0;flex:0 0 auto;white-space:nowrap;height:22px;padding:0 10px;font-size:11px;line-height:1" id="pvzF" title="ملاءمة / إعادة ضبط">ملاءمة</button><button class="ds-btn" style="min-width:0;flex:0 0 auto;white-space:nowrap;height:22px;padding:0 10px;font-size:11px;line-height:1" id="pvzPan" title="تحريك المعاينة بالسحب — مقفول افتراضيًا">ثابتة</button>';
 prev.appendChild(lab);
 /* قفل التحريك: افتراضيًا المعاينة ثابتة في مكانها، والزوم بس (ومن غير أي إزاحة) */
 let PANON=false;try{PANON=localStorage.getItem("pv_pan")==="1"}catch(_){}
 function paintPan(){const b=document.getElementById("pvzPan");if(!b)return;b.textContent=PANON?"تحريك":"ثابتة";b.style.color=PANON?"#ffd479":"#9fe6b4";b.title=PANON?"المعاينة بتتحرك بالسحب — دوس للقفل":"المعاينة ثابتة في مكانها — دوس للسماح بالسحب"}
 function apply(){if(!PANON){Z.px=0;Z.py=0}
  stage.style.transform=Z.z===1&&!Z.px&&!Z.py?"":`translate(${Z.px}px,${Z.py}px) scale(${Z.z})`;document.getElementById("pvzL").textContent=Math.round(Z.z*100)+"%"}
 function center(){const r=stage.getBoundingClientRect();return{x:r.left+r.width/2-Z.px,y:r.top+r.height/2-Z.py}}
 function zoomAt(f,cx,cy){const z2=Math.max(.25,Math.min(10,Z.z*f));
  if(PANON){const c=center(),k=z2/Z.z;Z.px=(cx-c.x)-((cx-c.x)-Z.px)*k;Z.py=(cy-c.y)-((cy-c.y)-Z.py)*k}
  Z.z=z2;if(Math.abs(Z.z-1)<.02){Z.z=1;Z.px=Z.py=0}apply()}
 function fit(){Z.z=1;Z.px=Z.py=0;apply()}
 function mid(){const r=prev.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
 const panBtn=document.getElementById("pvzPan");
 if(panBtn)panBtn.onclick=()=>{PANON=!PANON;try{localStorage.setItem("pv_pan",PANON?"1":"0")}catch(_){}paintPan();apply();try{toast(PANON?"التحريك اتفتح — اسحب المعاينة":"المعاينة اتقفلت في مكانها")}catch(_){}}
 paintPan();
 prev.addEventListener("wheel",e=>{e.preventDefault();const m=mid();zoomAt(e.deltaY<0?1.15:1/1.15,PANON?e.clientX:m[0],PANON?e.clientY:m[1])},{passive:false});
 document.getElementById("pvzP").onclick=()=>zoomAt(1.3,...mid());
 document.getElementById("pvzM").onclick=()=>zoomAt(1/1.3,...mid());
 document.getElementById("pvzF").onclick=fit;
 let pan=null;
 prev.addEventListener("pointerdown",e=>{if(e.target.closest("#pvzBar"))return;if(!PANON)return;if(e.button===1||e.altKey||e.shiftKey){e.preventDefault();e.stopPropagation();pan={x:e.clientX,y:e.clientY,px:Z.px,py:Z.py};try{prev.setPointerCapture(e.pointerId)}catch(_){}}},true);
 prev.addEventListener("pointermove",e=>{if(!pan)return;Z.px=pan.px+e.clientX-pan.x;Z.py=pan.py+e.clientY-pan.y;apply()});
 /* إصبع واحد = تحريك المعاينة زي الماوس بالظبط */
 let tp=null;
 prev.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")return;if(e.target.closest("#pvzBar"))return;if(!PANON)return;
  if(tp===null){tp={x:e.clientX,y:e.clientY,px:Z.px,py:Z.py,moved:0};try{prev.setPointerCapture(e.pointerId)}catch(_){}}},{passive:true});
 prev.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||!tp)return;
  const dx=e.clientX-tp.x,dy=e.clientY-tp.y;tp.moved+=Math.abs(dx)+Math.abs(dy);
  if(tp.moved>4){Z.px=tp.px+dx;Z.py=tp.py+dy;apply();e.preventDefault()}},{passive:false});
 const tpend=e=>{if(e.pointerType!=="mouse")tp=null};
 prev.addEventListener("pointerup",tpend);prev.addEventListener("pointercancel",tpend);
 const end=()=>{pan=null};prev.addEventListener("pointerup",end);prev.addEventListener("pointercancel",end);
 prev.addEventListener("auxclick",e=>{if(e.button===1)e.preventDefault()});
 // قرص بإصبعين
 let pt=new Map(),d0=0;
 prev.addEventListener("touchmove",e=>{if(e.touches.length===2){e.preventDefault();const a=e.touches[0],b=e.touches[1],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  if(d0)zoomAt(d/d0,(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2);d0=d}},{passive:false});
 prev.addEventListener("touchend",()=>{d0=0});
 addEventListener("load",()=>{try{MODS.register("pvzoom",{label:"زووم المعاينة"})}catch(e){}});
})();
;
/* ==== mb.js ==== */
/* mb.js — تحميل mediabunny (MPL-2.0) عند الطلب فقط، وتوفيره للتطبيق كـwindow.MB.
   الملف 765KB ومش محتاجينه غير وقت التصدير، فمش بنحمّله مع إقلاع البرنامج.
   استخدم window.MBload() في أي مكان محتاج mediabunny؛ لو فشل التحميل التطبيق يكمّل
   على المسار القديم (seek بعنصر <video>). */
(function(){
  if(window.MBload)return;
  var p=null;
  window.MBload=function(){
    if(window.MB)return Promise.resolve(window.MB);
    if(p)return p;
    p=new Promise(function(res,rej){
      var s=document.createElement('script');
      s.type="module";
      s.textContent="import * as MB from './vendor/mediabunny.min.mjs';window.MB=MB;window.dispatchEvent(new Event('mb-ready'));";
      s.onerror=function(){p=null;try{console.warn('mediabunny load failed')}catch(e){}rej(new Error('mediabunny load failed'))};
      window.addEventListener('mb-ready',function(){res(window.MB)},{once:true});
      document.head.appendChild(s);
      setTimeout(function(){if(!window.MB){p=null;rej(new Error('mediabunny timeout'))}},20000);
    });
    return p;
  };
})();
;
/* ==== projinfo.js ==== */
/* Goby mon — صندوق بيانات المشروع + زر تشغيل أخضر + شريط تمرير أخضر للمعاينة.
   خفيف: قراءة S فقط، وبيكتب في الـDOM لما القيمة تتغير. */
(function(){
 if(window.__PINFO)return;window.__PINFO=1;
 const st=document.createElement("style");
 st.textContent=`
#lanes .lane{contain:layout style;content-visibility:auto;contain-intrinsic-size:auto 44px}
#pinfo{margin:8px 10px 4px;padding:8px 10px;border:1px solid var(--ln,#2a2f3a);border-radius:10px;background:rgba(255,255,255,.03);font-size:12px}
#pinfo b{display:block;margin-bottom:6px;font-size:12px}
#pinfo .r{display:flex;justify-content:space-between;gap:8px;padding:2px 0}
#pinfo .r span:first-child{color:var(--mu,#8b93a7)}
#pinfo .r span:last-child{direction:ltr;font-variant-numeric:tabular-nums;font-weight:700}
#ctl #play,#ctl #play:hover,#ctl #play:active{background:#22c55e!important;background-image:none!important;outline:0!important;color:#06220f!important;border:0!important;border-radius:50%!important;width:38px!important;height:38px!important;min-width:38px;padding:0!important;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 10px #22c55e55}
#ctl #play:hover{background:#34d874!important}
#ctl #play>*{display:none!important}#ctl #play::after{content:'\\25B6';font-size:17px;line-height:1;margin-inline-start:2px;color:#06220f}#ctl #play.pl::after{content:'\\275A\\275A';font-size:13px;letter-spacing:1px;margin:0}
#pvScrub{flex:1 1 120px;min-width:90px;max-width:100%;accent-color:#22c55e;height:8px;cursor:pointer;direction:rtl}
#pvScrub::-webkit-slider-runnable-track{height:8px;border-radius:4px;background:linear-gradient(270deg,#22c55e var(--p,0%),#2b3140 var(--p,0%))}
#pvScrub::-webkit-slider-thumb{-webkit-appearance:none;width:16px;height:16px;border-radius:50%;background:#22c55e;margin-top:-4px;border:2px solid #fff}
`;
 document.head.appendChild(st);
 const $=s=>document.querySelector(s);
 const tc=s=>{s=Math.max(0,+s||0);const m=Math.floor(s/60),x=s-m*60;return String(m).padStart(2,"0")+":"+x.toFixed(2).padStart(5,"0")};
 function mount(){
  const insp=$("#insp"),ctl=$("#ctl");
  if(!insp||!ctl||typeof S==="undefined")return setTimeout(mount,400);
  if(!$("#pinfo")){
   const b=document.createElement("div");b.id="pinfo";
   b.innerHTML='<div class="inspTop"><span class="t">الخصائص</span><span class="k">بيانات المشروع</span></div><div class="projBlk"><div><label>الكادر</label><b id="piSz"></b></div><div><label>المعدل</label><b id="piFps"></b></div><div><label>المدة</label><b id="piDur"></b></div></div>';
   insp.prepend(b);
   new MutationObserver(()=>{const x=$("#pinfo")||b;if(insp.firstChild!==x)insp.prepend(x)}).observe(insp,{childList:true});
  }
  if(!$("#pvScrub")){
   const r=document.createElement("input");r.type="range";r.id="pvScrub";r.min=0;r.max=1000;r.step=1;r.value=0;r.title="شريط التشغيل";
   const sp=ctl.querySelector('span[style*="flex:1"]');ctl.insertBefore(r,sp||null);
   let drag=0;
   r.addEventListener("pointerdown",()=>{drag=1});r.addEventListener("pointerup",()=>{drag=0});
   r.addEventListener("input",()=>{try{seek(S.dur*r.value/1000)}catch(e){}});
   r._drag=()=>drag;
  }
  let last="";
  (function loop(){
   try{
    const pb=$("#play");if(pb)pb.classList.toggle("pl",!!S.playing);
    const f=$("#fpsSel"),fps=f?f.value:"30";
    const k=S.w+"|"+S.h+"|"+fps+"|"+S.dur+"|"+Math.round(S.t*30);
    if(k!==last){
     last=k;
     $("#piSz").textContent=S.w+" × "+S.h;$("#piFps").textContent=fps+" fps";$("#piDur").textContent=tc(S.dur);
     const r=$("#pvScrub");
     if(r&&!(r._drag&&r._drag())){const v=S.dur>0?Math.round(S.t/S.dur*1000):0;r.value=v;r.style.setProperty("--p",(v/10)+"%")}
    }
   }catch(e){}
   requestAnimationFrame(loop);
  })();
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
;
/* ==== layoutfit.js ==== */
/* layoutfit.js — بيمنع تراكب الأيقونات على أي سكيل/DPI (100/125/150%) على ويندوز.
   CSS متأخر بيكسب على طبقات الـoverrides القديمة: شريط الأدوات ما بيتضغطش (بيسكرول وزرار التصدير ثابت)،
   تبويبات المكتبة ما بتتعصرش تحت شريط البحث، ورؤوس المسارات ليها عرض أدنى وأزرارها ما بتتراكبش. */
(function(){
 const css=`
#top{flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;scrollbar-width:thin;column-gap:6px!important}
#top>*{flex:0 0 auto!important;min-width:0;white-space:nowrap}
#top>.sp{flex:1 1 0!important;min-width:0!important}
#top>button,#top>select{max-width:none!important}
#top input{width:auto!important}
#top h1{margin:0 6px!important;flex:0 0 auto!important}
#top>#bExp{order:-2}
@media (max-width:1250px){#top #brandTxt{display:none}}
#lib{overflow-y:auto!important;overflow-x:hidden!important;min-height:0!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))!important}
html body #lib>#medialib{flex:0 0 auto!important}
html body #lib{padding-bottom:calc(30px + env(safe-area-inset-bottom,0px))!important}
html body #lib>#grid{padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))!important}
html body #lib #tabs{flex:0 0 auto!important;min-height:0!important;max-height:40%!important;overflow-x:hidden!important;overflow-y:auto!important;flex-direction:row!important;flex-wrap:wrap!important;scrollbar-width:thin;padding:4px 6px!important;position:sticky!important;top:0!important;background:var(--p1,#16181d)!important;z-index:8}
html body #lib #tabs>button{writing-mode:horizontal-tb!important;width:auto!important;flex:0 0 auto!important;min-height:0!important;height:30px!important;padding:4px 8px!important;font-size:12px!important;white-space:nowrap}
html body #lib #tabs>.tgb{flex:0 0 100%!important;height:auto!important;width:100%!important}
html body #lib>#grid{flex:0 0 auto!important;min-height:0!important;overflow:visible!important;align-content:start!important;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))!important}
#libBar{top:0!important}
#libBar .lb-r1,#libBar .lb-r2{flex-wrap:nowrap}
#libBar .lb-q{min-width:0!important}
html body #tl #names{width:max(176px,var(--namew,0px))!important;min-width:176px!important}
#tl #names .lrow{flex-wrap:nowrap!important;overflow:hidden!important;gap:2px!important;padding-inline:4px!important}
#tl #names .lrow>*{flex:0 0 auto!important}
#tl #names .lrow .lnm{flex:1 1 0!important;min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
#tl #names .lrow .lb{width:20px!important;height:20px!important;min-width:20px!important;padding:0!important}
#tlbar{flex-wrap:wrap!important;row-gap:4px!important;height:auto!important;max-height:none!important}
#tlbar>*{flex:0 0 auto!important}
`;
 function put(){const st=document.createElement("style");st.id="layoutfitCss";st.textContent=css;(document.body||document.head).appendChild(st)}
 if(document.body)put();else document.addEventListener("DOMContentLoaded",put);
})();
;
/* ==== facecore.js ==== */
/* facecore.js — نواة «الوش المتكلم»: كشف الوش + نقاط الملامح (MediaPipe Face Landmarker محلي، من غير شبكة)
   وقص الوش بألفا (قناع بيضاوي متنعّم). الكشف في أي thread، والرسم على canvas عادي.
   FACE = {init, detect(src), oval(L,W,H), cutout(src,L,opt), anchors(L,W,H)} */
(function(){
 const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
 const LIPS_OUT=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
 const LIPS_IN=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];
 let fl=null,loading=null,err=null;
 const base=()=>document.baseURI;
 const MPB=(window.MP_BASE||"./vendor/mp/");
 async function init(){
  if(fl)return fl; if(loading)return loading;
  loading=(async()=>{
   try{
    const mod=await import(MPB+"vision_bundle.mjs");
    const fs=await mod.FilesetResolver.forVisionTasks(MPB+"wasm/");
    fl=await mod.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MPB+"face_landmarker.task",delegate:'CPU'},runningMode:'IMAGE',numFaces:1,outputFaceBlendshapes:true});
    return fl;
   }catch(e){err=e;loading=null;throw e}
  })();
  return loading;
 }
 /* src: صورة/فيديو/canvas. بيرجع {L:[{x,y}] مقيسة 0..1, bs:{اسم:قيمة}} أو null لو مفيش وش */
 async function detect(src){
  const m=await init();
  const r=m.detect(src);
  if(!r.faceLandmarks||!r.faceLandmarks.length)return null;
  const bs={};((r.faceBlendshapes&&r.faceBlendshapes[0]&&r.faceBlendshapes[0].categories)||[]).forEach(c=>{bs[c.categoryName]=c.score});
  return {L:r.faceLandmarks[0],bs};
 }
 const pt=(L,i,W,H)=>({x:L[i].x*W,y:L[i].y*H});
 function anchors(L,W,H){
  const m=(a,b)=>{const p=pt(L,a,W,H),q=pt(L,b,W,H);return {x:(p.x+q.x)/2,y:(p.y+q.y)/2}};
  const eyeL=m(33,133),eyeR=m(362,263),mouth=m(13,14);
  const mc=m(61,291),w=Math.hypot(pt(L,291,W,H).x-pt(L,61,W,H).x,pt(L,291,W,H).y-pt(L,61,W,H).y);
  const fw=Math.hypot(pt(L,454,W,H).x-pt(L,234,W,H).x,pt(L,454,W,H).y-pt(L,234,W,H).y);
  const roll=Math.atan2(eyeR.y-eyeL.y,eyeR.x-eyeL.x);
  return {eyeL,eyeR,mouth:mc,mouthW:w,faceW:fw,roll,ipd:Math.hypot(eyeR.x-eyeL.x,eyeR.y-eyeL.y)};
 }
 function path(g,L,idx,W,H){g.beginPath();idx.forEach((i,k)=>{const p=pt(L,i,W,H);k?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y)});g.closePath()}
 /* قص الوش: بيرجع {cv, box:{x,y,w,h}} — الـcanvas بحجم صندوق الوش بس، وألفا حقيقي (مفيش خلفية) */
 function cutout(src,L,opt){
  opt=opt||{};
  const W=src.naturalWidth||src.videoWidth||src.width,H=src.naturalHeight||src.videoHeight||src.height;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;OVAL.forEach(i=>{const p=pt(L,i,W,H);x0=Math.min(x0,p.x);y0=Math.min(y0,p.y);x1=Math.max(x1,p.x);y1=Math.max(y1,p.y)});
  const pad=Math.round((x1-x0)*.08);x0=Math.max(0,Math.floor(x0-pad));y0=Math.max(0,Math.floor(y0-pad));x1=Math.min(W,Math.ceil(x1+pad));y1=Math.min(H,Math.ceil(y1+pad));
  const w=x1-x0,h=y1-y0;
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;
  const mg=mask.getContext('2d');mg.translate(-x0,-y0);mg.fillStyle='#fff';
  const fe=Math.max(1,(opt.feather!=null?opt.feather:.012)*(x1-x0));
  mg.filter='blur('+fe.toFixed(1)+'px)';path(mg,L,OVAL,W,H);mg.fill();mg.filter='none';
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');
  g.drawImage(src,x0,y0,w,h,0,0,w,h);g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
  return {cv:cv,box:{x:x0,y:y0,w:w,h:h}};
 }
 window.FACE={init,detect,anchors,cutout,OVAL,LIPS_OUT,LIPS_IN,path,state:()=>({ready:!!fl,loading:!!loading,err:err&&String(err)})};
})();
;
/* ==== facepuppet.js ==== */
/* facepuppet.js — تحريك الوش المقصوص بالصوت: الفم بيفتح بدرجات (فك + تجويف + أسنان)، تقويس الشفة (ابتسامة)، رمشة/غمزة.
   FACE.puppet(srcCanvasOrImg, L, cut) → {render(g,x,y,scale,params)};  FACE.envelope(audioBuffer, fps, opt) → Float32Array درجة الفتح 0..1 لكل فريم.
   params: {open:0..1, smile:-1..1, blinkL:0..1, blinkR:0..1, mouthSize:0.5..1.5} */
(function(){
 if(!window.FACE)return;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sm=t=>t*t*(3-2*t);
 /* ---- الصوت → فتح الفم: RMS لكل فريم، نطاق ديناميكي من الـpercentile، هجوم سريع وانطلاق أبطأ ---- */
 function envelope(buf,fps,opt){
  opt=opt||{};fps=fps||30;
  const sr=buf.sampleRate,ch=buf.getChannelData(0),hop=sr/fps,n=Math.ceil(buf.duration*fps);
  const rms=new Float32Array(n);
  for(let i=0;i<n;i++){const a=Math.floor(i*hop),b=Math.min(ch.length,Math.floor((i+1)*hop)+Math.floor(hop*.5));let s=0;for(let k=a;k<b;k++)s+=ch[k]*ch[k];rms[i]=Math.sqrt(s/Math.max(1,b-a))}
  const sorted=Array.from(rms).sort((x,y)=>x-y);
  const lo=Math.max(sorted[Math.floor(n*.2)]||0,1e-4)*1.5,hi=Math.max(sorted[Math.floor(n*.95)]||0,lo*2);
  const out=new Float32Array(n);let y=0;const atk=opt.attack||.65,rel=opt.release||.28;
  for(let i=0;i<n;i++){
   let v=clamp((rms[i]-lo)/(hi-lo),0,1);v=Math.pow(v,opt.gamma||.8);
   y+=(v-y)*(v>y?atk:rel);out[i]=y;
  }
  return out;
 }
 function puppet(src,L,cut){
  const bx=cut.box.x,by=cut.box.y,w=cut.cv.width,h=cut.cv.height;
  const W0=src.naturalWidth||src.videoWidth||src.width,H0=src.naturalHeight||src.videoHeight||src.height;
  const P=i=>({x:L[i].x*W0-bx,y:L[i].y*H0-by});
  const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const upIn=[78,191,80,81,82,13,312,311,310,415,308].map(P),loIn=[78,95,88,178,87,14,317,402,318,324,308].map(P);
  const cL=P(61),cR=P(291),lipC=mid(P(13),P(14)),chin=P(152);
  const mw=Math.hypot(cR.x-cL.x,cR.y-cL.y),fh=chin.y-P(10).y;
  const eye=(o,i,a,b)=>({c:mid(P(o),P(i)),w:Math.hypot(P(o).x-P(i).x,P(o).y-P(i).y),up:P(a),lo:P(b)});
  const eyeL=eye(33,133,159,145),eyeR=eye(362,263,386,374);
  /* لون الجلد من الخد القريب من العين */
  const skRGB=(()=>{try{const g=cut.cv.getContext("2d"),p=P(50),d=g.getImageData(clamp(Math.round(p.x),0,w-1),clamp(Math.round(p.y),0,h-1),4,4).data;let r=0,gg=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];gg+=d[i+1];b+=d[i+2]}const n=d.length/4;return [r/n,gg/n,b/n]}catch(e){return [197,140,106]}})();
  const sk="rgb("+Math.round(skRGB[0])+","+Math.round(skRGB[1])+","+Math.round(skRGB[2])+")";
  /* حدود التجويف من نقاط الشفايف نفسها: من الشفة العليا الداخلية لحد أطرف نقطة في الشفة السفلية.
     كده التجويف ما يطلعش فوق الشنب ولا ينزل على الدقن، مهما كانت قوة الفتح. */
  const lipTop=Math.min.apply(null,upIn.map(q=>q.y));
  const lipBot=P(17).y-mw*.02;
  const maxH=Math.max(mw*.09,Math.min((lipBot-lipTop)*1.15,mw*.40));
  const PADB=Math.ceil(fh*.16);
  const lipDark=(()=>{try{const g=cut.cv.getContext("2d"),p=P(14),d=g.getImageData(clamp(Math.round(p.x),0,w-1),clamp(Math.round(p.y+mw*.03),0,h-1),2,2).data;return [d[0],d[1],d[2]]}catch(e){return [120,60,60]}})();
  function render(g,x,y,sc,p){
   p=p||{};const o=clamp(p.open||0,0,1)*(p.mouthSize||1),sm0=clamp(p.smile||0,-1,1);
   /* الوضع الخفيف (الافتراضي): فتحة صغيرة + ظل على الشفة بدل فتح كامل،
      لأن صورة ساكنة مفيهاش معلومة عن جوّه الفم، فالفتحة الكبيرة بتبان بقعة. */
   const sub=(p.subtle===0)?0:1;
   const jaw=o*(sub?.42:1)*fh*.13,ramp=fh*.40,yc=lipC.y;
   g.save();g.translate(x,y);g.scale(sc,sc);
   const tmp=document.createElement("canvas");tmp.width=w;tmp.height=h+PADB;const t=tmp.getContext("2d");
   /* الجزء العلوي ثابت */
   t.drawImage(cut.cv,0,0,w,Math.ceil(yc),0,0,w,Math.ceil(yc));
   /* الجزء السفلي: شرائح بتتزاح لتحت تدريجيًا = فك بيتحرك من غير فجوات */
   const step=2;
   for(let sy=Math.floor(yc);sy<h;sy+=step){
    const d0=jaw*sm(clamp((sy-yc)/ramp,0,1)),d1=jaw*sm(clamp((sy+step-yc)/ramp,0,1));
    t.drawImage(cut.cv,0,sy,w,Math.min(step,h-sy),0,sy+d0,w,Math.min(step,h-sy)+(d1-d0)+.6);
   }
   /* تجويف الفم: شفة علوية داخلية ثابتة، سفلية متزاحة بقيمة jaw */
   if(o>.03){
    /* التجويف بشكل فم حقيقي: قطع ناقص جوه الشفايف (مش مثلث)، بأسنان في النص العلوي ولسان تحت.
       الارتفاع محصور بين الشفة العليا الداخلية وأطرف نقطة في الشفة السفلية، فما بيطلعش على الشنب ولا الدقن. */
    const cx=(cL.x+cR.x)/2;
    const lipTopY=Math.min.apply(null,upIn.map(q=>q.y));
    const lipGap=Math.max.apply(null,loIn.map(q=>q.y))-lipTopY;
    const openK=Math.max(0,Math.min(1.2,o));
    const hMax=(maxH!=null?maxH:lipGap*1.15);
    const hMin=lipGap*.22;
    let hh=Math.max(1.0,hMin+(hMax-hMin)*Math.min(1,openK));
    if(sub)hh=Math.min(hh,Math.max(1.2,lipGap*.55));
    const ry=hh/2, cyy=lipTopY+ry, rx=Math.max(2,mw*.44);
    /* التجويف بيترسم على كانفس صغير بحواف مبلورة (blur) بدل قطع ناقص صريح،
       فبيدوب في الشفايف الحقيقية بدل ما يبان فم مرسوم. */
    const pd=Math.ceil(Math.max(rx,ry)*.9)+2;
    const mc=document.createElement("canvas");
    mc.width=Math.ceil(rx*2+pd*2); mc.height=Math.ceil(ry*2+pd*2);
    const m2=mc.getContext("2d");
    const MX=rx+pd, MY=ry+pd;
    const blur=Math.max(1.2,Math.min(rx,ry)*.42);
    const gr=m2.createLinearGradient(0,MY-ry,0,MY+ry);
    if(sub){gr.addColorStop(0,"rgba(58,26,30,.92)");gr.addColorStop(.55,"rgba(40,16,20,.86)");gr.addColorStop(1,"rgba(28,11,15,.72)");}
    else{gr.addColorStop(0,"#2a0d12");gr.addColorStop(.5,"#150609");gr.addColorStop(1,"#0c0407");}
    m2.save();m2.filter="blur("+blur+"px)";
    m2.beginPath();m2.ellipse(MX,MY,rx*.94,ry*.94,0,0,Math.PI*2);m2.fillStyle=gr;m2.fill();
    m2.restore();
    /* ظل الشفة العليا جوه التجويف */
    m2.save();m2.beginPath();m2.ellipse(MX,MY,rx*.9,ry*.9,0,0,Math.PI*2);m2.clip();
    m2.filter="blur("+Math.max(1,blur*.7)+"px)";
    const sh2=m2.createLinearGradient(0,MY-ry,0,MY-ry*.05);
    sh2.addColorStop(0,"rgba(0,0,0,.75)");sh2.addColorStop(1,"rgba(0,0,0,0)");
    m2.fillStyle=sh2;m2.fillRect(0,MY-ry,mc.width,ry*1.05);
    /* أسنان علوية رقيقة، بس لما الفم يفتح كفاية */
    if(!sub&&openK>.3){
     const th=ry*(.30+.16*Math.min(1,openK));
     m2.fillStyle="rgba(212,204,188,"+(.45+.30*Math.min(1,openK)).toFixed(2)+")";
     m2.beginPath();
     m2.moveTo(MX-rx*.90,MY-ry);
     m2.lineTo(MX+rx*.90,MY-ry);
     m2.quadraticCurveTo(MX+rx*.50,MY-ry+th*1.25,MX,MY-ry+th);
     m2.quadraticCurveTo(MX-rx*.50,MY-ry+th*1.25,MX-rx*.90,MY-ry);
     m2.closePath();m2.fill();
    }
    /* لسان خفيف لما الفتحة تبقى كبيرة */
    if(!sub&&openK>.55){
     m2.fillStyle="rgba(118,44,54,"+(.30+.22*Math.min(1,openK)).toFixed(2)+")";
     m2.beginPath();m2.ellipse(MX,MY+ry*.62,rx*.44,ry*.34,0,0,Math.PI*2);m2.fill();
    }
    m2.restore();
    t.drawImage(mc,cx-MX,cyy-MY);
    /* ظل تحت الشفة العليا + لمعة خفيفة على الشفة السفلى: بيدّي إحساس بالحركة
       بدل ما العين تشوف «فتحة» بس. */
    if(sub&&o>.03){
     const shH=Math.max(1.5,mw*.10)*(.4+.6*Math.min(1,o));
     t.save();
     t.filter="blur("+Math.max(1,mw*.035).toFixed(1)+"px)";
     const sg=t.createLinearGradient(0,lipTopY-shH,0,lipTopY+ry*.5);
     sg.addColorStop(0,"rgba(0,0,0,0)");sg.addColorStop(.65,"rgba(0,0,0,"+(.20+.18*Math.min(1,o)).toFixed(2)+")");sg.addColorStop(1,"rgba(0,0,0,0)");
     t.fillStyle=sg;t.fillRect(cx-rx*1.15,lipTopY-shH,rx*2.3,shH+ry*.5);
     t.filter="none";
     const hg=t.createLinearGradient(0,cyy+ry*.6,0,cyy+ry*2.6);
     hg.addColorStop(0,"rgba(255,240,230,"+(.10+.10*Math.min(1,o)).toFixed(2)+")");hg.addColorStop(1,"rgba(255,240,230,0)");
     t.save();t.filter="blur("+Math.max(1,mw*.03).toFixed(1)+"px)";
     t.fillStyle=hg;t.beginPath();t.ellipse(cx,cyy+ry*1.5,rx*.62,Math.max(1,ry*.9),0,0,7);t.fill();t.restore();
     t.restore();
    }
   }
   /* تقويس الشفة: بنزحزح زوايا الفم لفوق/تحت بتشويه خفيف حوالين الزاوية */
   if(Math.abs(sm0)>.02){
    const lift=sm0*mw*.07,cpy=document.createElement("canvas");cpy.width=w;cpy.height=tmp.height;cpy.getContext("2d").drawImage(tmp,0,0);
    for(const c of [cL,cR]){
     const rx=mw*.22,ry=mw*.15;t.save();t.beginPath();t.ellipse(c.x,c.y+ry*.2,rx,ry,0,0,7);t.clip();
     t.drawImage(cpy,c.x-rx,c.y-ry,2*rx,2*ry,c.x-rx,c.y-ry-lift,2*rx,2*ry);t.restore();
    }
   }
   /* رمشة/غمزة: جفن بلون الجلد بيقفل من فوق لتحت */
   for(const [e,bk] of [[eyeL,p.blinkL||0],[eyeR,p.blinkR||0]]){
    if(bk<=.02)continue;
    const ew=e.w*1.12,top=e.up.y-ew*.10,bot=e.lo.y+ew*.04,b=clamp(bk,0,1),cur=top+(bot-top)*b;
    const eh=Math.max(2,e.lo.y-e.up.y),sw=ew*.62;
    t.save();t.beginPath();t.ellipse(e.c.x,(e.up.y+e.lo.y)/2,sw,eh*.75+ew*.07,0,0,7);t.clip();
    t.drawImage(tmp,e.c.x-sw,e.lo.y+eh*.25,sw*2,eh*1.6,e.c.x-sw,top,sw*2,(bot-top));
    t.restore();
    t.save();t.strokeStyle="rgba(35,18,12,"+(0.45+0.35*b)+")";t.lineWidth=Math.max(1.2,ew*.05);
    t.beginPath();t.moveTo(e.c.x-sw*.9,cur);t.quadraticCurveTo(e.c.x,cur+ew*.09*b,e.c.x+sw*.9,cur);t.stroke();t.restore();
   }
   g.drawImage(tmp,0,0);g.restore();
  }
  return {render,w,h,pad:PADB,box:cut.box,lipTop:lipTop,lipBot:lipBot,maxH:maxH,anchors:{cL,cR,lipC,chin,eyeL,eyeR,mw,fh}};
 }
 FACE.puppet=puppet;FACE.envelope=envelope;
})();
;
/* ==== facepuppet-track.js ==== */
/* facepuppet-track.js — تتبع الوش في فيديو (خطوة 4): عينات من مركز العينين + المسافة بينهم + ميل الخط،
   وبعدها استيفاء خطي لأي وقت. كل الكشف محلي (MediaPipe Face Landmarker).
   FACE.track(video,{fps,onProg}) → {samples:[{t,nx,ny,s,roll}],fps,w,h,dur}
   FACE.trackAt(trk,t) → {nx,ny,s,roll} مستوفاة، FACE.seekVideo(v,t), FACE.videoRig(...) */
(function(){
 if(!window.FACE)return;
 function seek(v,t){
  return new Promise(function(res){
   let done=false;
   const fin=function(){
    if(done)return;done=true;
    try{v.removeEventListener('seeked',fin)}catch(e){}
    clearTimeout(tm);
    /* فريم واحد إضافي يتلوّن بعد السيك، وإلا drawImage بيرسم الفريم القديم */
    requestAnimationFrame(function(){res()});
   };
   const tm=setTimeout(fin,2000);
   if(Math.abs(v.currentTime-t)<0.004)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
  });
 }
 async function track(video,opt){
  opt=opt||{};
  const fps=Math.max(2,Math.min(30,opt.fps||12));
  const dur=isFinite(video.duration)?video.duration:0;
  if(!dur)throw new Error('مدة الفيديو لسه مش معروفة');
  /* الفيديو لازم يبقى في الصفحة (حتى لو مستخبي) عشان المتصفح يفك ترميز الفريمات وقت السيك */
  if(!video.isConnected){
   video.style.cssText='position:fixed;left:-4000px;top:0;width:640px;height:360px;opacity:.01;pointer-events:none';
   document.body.appendChild(video);
  }
  const vw=video.videoWidth||1280,vh=video.videoHeight||720;
  const W=Math.min(480,Math.max(160,Math.round(vw/2))),H=Math.max(2,Math.round(W*vh/vw));
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  /* تشغيل/إيقاف سريع عشان المتصفح يبدأ يفك ترميز الفريمات فعليًا */
  try{await video.play();}catch(e){}
  video.pause();
  const n=Math.max(1,Math.min(900,Math.round(dur*fps)));
  const S=[];
  /* الفريم اللي بعد السيك ممكن يترسم لسه اللي قبله (الفيديو لسه بيفكّ ترميز)،
     فكل العينات بتطلع نفس الرقم والوش «بيتتبّع» وهو واقف. بنرسم لحد ما البصمة
     تتغيّر فعلًا قبل ما نشتغل على الفريم. */
  let prevSig=-1,prevT=-9;
  const sigOf=()=>{const d=g.getImageData(0,0,W,H).data;let s=0;for(let k=0;k<d.length;k+=997)s=(s+d[k])%1000003;return s};
  for(let i=0;i<n;i++){
   const t=Math.min(dur-0.001,i/fps);
   await seek(video,t);
   let sig=-1;
   for(let att=0;att<6;att++){
    g.drawImage(video,0,0,W,H);
    sig=sigOf();
    if(sig!==prevSig||t<=prevT+0.02)break;
    await new Promise(function(r){setTimeout(r,70)});
   }
   prevSig=sig;prevT=t;
   let d=null;
   try{d=await FACE.detect(cv)}catch(e){}
   if(d&&d.L&&d.L.length){
    const a=FACE.anchors(d.L,W,H);
    S.push({t:t,nx:(a.eyeL.x+a.eyeR.x)/2/W,ny:(a.eyeL.y+a.eyeR.y)/2/H,s:a.ipd,roll:a.roll});
   }else S.push({t:t,miss:1});
   if(opt.onProg)opt.onProg((i+1)/n);
  }
  const good=S.filter(function(x){return !x.miss}).length;
  if(!good)throw new Error('مفيش وش واضح في الفيديو');
  if(good<S.length*0.5)throw new Error('الوش اتلقط في '+good+' من '+S.length+' فريم بس');
  /* الفراغات بتتاخد من أقرب عينة صالحة قبلها أو بعدها */
  const out=S.map(function(x,i){
   if(!x.miss)return x;
   let a=null,b=null;
   for(let k=i;k>=0;k--)if(!S[k].miss){a=S[k];break}
   for(let k=i;k<S.length;k++)if(!S[k].miss){b=S[k];break}
   const src=a||b;return {t:x.t,nx:src.nx,ny:src.ny,s:src.s,roll:src.roll};
  });
  return {samples:out,fps:fps,w:W,h:H,dur:dur};
 }
 function trackAt(trk,t){
  const S=trk.samples;if(!S||!S.length)return null;
  const x=Math.max(0,t)*trk.fps;
  const i=Math.max(0,Math.min(S.length-1,Math.floor(x))),j=Math.min(S.length-1,i+1),f=Math.max(0,Math.min(1,x-i));
  const a=S[i],b=S[j],L=function(p,q){return p+(q-p)*f};
  return {nx:L(a.nx,b.nx),ny:L(a.ny,b.ny),s:L(a.s,b.s),roll:L(a.roll,b.roll)};
 }
 /* رِج الوش من فريم مرجعي: القص والمحرك مبنيين مرة واحدة، والباقي بيتبع العينات */
 async function videoRig(video,trk,tRef,W,H){
  await seek(video,tRef);
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const vw=video.videoWidth||W,vh=video.videoHeight||H;
  const k=Math.min(W/vw,H/vh),dw=vw*k,dh=vh*k,ox=(W-dw)/2,oy=(H-dh)/2;
  g.drawImage(video,ox,oy,dw,dh);
  const d=await FACE.detect(cv);
  if(!d||!d.L)throw new Error('مفيش وش في الفريم المرجعي');
  const cut=FACE.cutout(cv,d.L);
  const P=FACE.puppet(cv,d.L,cut);
  const ref=trackAt(trk,tRef);
  return {P:P,fit:{ox:ox,oy:oy,dw:dw,dh:dh},ref:ref,W:W,H:H};
 }
 FACE.track=track;FACE.trackAt=trackAt;FACE.seekVideo=seek;FACE.videoRig=videoRig;
})();
;
/* ==== objtrack.js ==== */
/* objtrack.js — تتبّع عنصر عام (مش وش): المستخدم بيحدّد مستطيل على فريم،
   وبنتبعه في باقي الكليب بمطابقة قالب (NCC) على نسخة مصغّرة رمادية.
   مش بيفهم العنصر إيه — بيتبعه من شكله، فبيشتغل على شخوص 2D/3D وأي جسم. */
window.OTRK=(function(){
 const TPL_W=48;            /* عرض قالب المطابقة بالبكسل على نسخة مصغّرة */
 function grab(video,W){
  const vw=video.videoWidth||640,vh=video.videoHeight||360;
  const w=Math.max(80,Math.min(360,W)),h=Math.max(2,Math.round(w*vh/vw));
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{willReadFrequently:true});
  return {cv,g,w,h};
 }
 function gray(g,w,h){
  const d=g.getImageData(0,0,w,h).data,out=new Float32Array(w*h);
  for(let i=0,j=0;i<d.length;i+=4,j++)out[j]=d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114;
  return out;
 }
 function ncc(A,aw,B,bw,ax,ay,bx,by,tw,th){
  let sa=0,sb=0,saa=0,sbb=0,sab=0;const n=tw*th;
  for(let y=0;y<th;y++){
   const ra=(ay+y)*aw, rb=(by+y)*bw;
   for(let x=0;x<tw;x++){
    const va=A[ra+ax+x],vb=B[rb+bx+x];
    sa+=va;sb+=vb;saa+=va*va;sbb+=vb*vb;sab+=va*vb;
   }
  }
  const num=sab-sa*sb/n,den=Math.sqrt(Math.max(1e-9,(saa-sa*sa/n))*Math.max(1e-9,(sbb-sb*sb/n)));
  return num/den;
 }
 function seek(v,t){
  return new Promise(function(res){
   let done=false;const fin=function(){if(done)return;done=true;try{v.removeEventListener('seeked',fin)}catch(e){}res()};
   if(Math.abs(v.currentTime-t)<0.004)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
   setTimeout(fin,1500);
  });
 }
 async function track(video,box,opt){
  opt=opt||{};
  const fps=Math.max(1,Math.min(15,opt.fps||6));
  const dur=isFinite(video.duration)?video.duration:0;
  if(!dur)throw new Error('مدة الفيديو مش معروفة');
  if(!video.isConnected){video.style.cssText='position:fixed;left:0;top:0;width:8px;height:8px;opacity:.02;pointer-events:none';document.body.appendChild(video)}
  try{await video.play()}catch(e){} video.pause();
  const {cv,g,w,h}=grab(video,opt.width||320);
  const n=Math.max(1,Math.min(300,Math.round(dur*fps)));
  await seek(video,0);g.drawImage(video,0,0,w,h);
  let base=gray(g,w,h);
  /* المستطيل جاي بنِسَب (0..1) من كادر الفيديو */
  const bw=Math.max(6,Math.round(box.w*w)),bh=Math.max(6,Math.round(box.h*h));
  const tpl=TPL_W, tph=Math.max(6,Math.round(tpl*bh/bw));
  const tmp=new Float32Array(tpl*tph);
  const bx0=Math.round(box.x*w),by0=Math.round(box.y*h);
  for(let y=0;y<tph;y++)for(let x=0;x<tpl;x++){
   const sx=bx0+Math.min(bw-1,Math.round(x*bw/tpl)),sy=by0+Math.min(bh-1,Math.round(y*bh/tph));
   tmp[y*tpl+x]=base[sy*w+sx]||0;
  }
  const out=[];let px=bx0,py=by0,prevSig=-1,prevT=-9;
  const sigOf=(a)=>{let s=0;for(let k=0;k<a.length;k+=311)s=(s+a[k])%1000003;return s};
  for(let i=0;i<n;i++){
   const t=Math.min(dur-0.001,i/fps);
   await seek(video,t);
   let cur=null,sig=-1;
   for(let att=0;att<5;att++){
    g.drawImage(video,0,0,w,h);cur=gray(g,w,h);sig=sigOf(cur);
    if(sig!==prevSig||t<=prevT+0.02)break;
    await new Promise(function(r){setTimeout(r,60)});
   }
   prevSig=sig;prevT=t;
   const R=Math.max(8,Math.round(bw*0.35)),step=Math.max(1,Math.round(R/6));
   let best=-2,bxx=px,byy=py;
   for(let dy=-R;dy<=R;dy+=step)for(let dx=-R;dx<=R;dx+=step){
    const x=px+dx,y=py+dy;
    if(x<0||y<0||x+tpl>w||y+tph>h)continue;
    const s=ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph);
    if(s>best){best=s;bxx=x;byy=y}
   }
   for(let dy=-step;dy<=step;dy++)for(let dx=-step;dx<=step;dx++){
    const x=bxx+dx,y=byy+dy;
    if(x<0||y<0||x+tpl>w||y+tph>h)continue;
    const s=ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph);
    if(s>best){best=s;bxx=x;byy=y}
   }
   /* تحسين تحت-بكسلي: بناخد سكور الجيران على كل محور ونعمل قطع مكافئ،
      فالمكان بيطلع بكسر بكسل بدل ما يتقرّب لأقرب بكسل (ده كان أكبر مصدر خطأ). */
   let fx=bxx,fy=byy;
   const sc1=function(x,y){if(x<0||y<0||x+tpl>w||y+tph>h)return null;return ncc(tmp,tpl,cur,w,0,0,x,y,tpl,tph)};
   if(best>0){
    const sL=sc1(bxx-1,byy),sR=sc1(bxx+1,byy);
    if(sL!=null&&sR!=null){const den=(sL-2*best+sR);if(den<-1e-6){let d=0.5*(sL-sR)/den;if(d>1)d=1;if(d<-1)d=-1;fx=bxx+d}}
    const sU=sc1(bxx,byy-1),sD=sc1(bxx,byy+1);
    if(sU!=null&&sD!=null){const den=(sU-2*best+sD);if(den<-1e-6){let d=0.5*(sU-sD)/den;if(d>1)d=1;if(d<-1)d=-1;fy=byy+d}}
   }
   px=bxx;py=byy;
   out.push({t:t,x:(fx+tpl/2)/w,y:(fy+tph/2)/h,score:+best.toFixed(3)});
   if(opt.onProg)opt.onProg((i+1)/n);
  }
  /* لو عيّنتين طلعوا نفس المكان بالظبط يبقى الفيديو مدّاش فريم جديد في السيك
     (بيبصل)، والعيّنة دي بتخلّي الاستيكر يتهزّ. بنستبدلها بنص المسافة بين
     اللي قبلها واللي بعدها. */
  for(let i=1;i<out.length-1;i++){
   if(Math.abs(out[i].x-out[i-1].x)<1e-6&&Math.abs(out[i].y-out[i-1].y)<1e-6){
    out[i].x=(out[i-1].x+out[i+1].x)/2;out[i].y=(out[i-1].y+out[i+1].y)/2;out[i].interp=1;
   }
  }
  const good=out.filter(function(o){return o.score>0.35}).length;
  return {samples:out,good:good,n:out.length,w:w,h:h,dur:dur};
 }
 /* بيكتب كيفريمات موضع على كليب (نص/شكل/ستيكر) من نتايج التتبّع */
 function applyKeyframes(clip,samples){
  if(!clip||!samples||!samples.length)return 0;
  clip.kf=clip.kf||{};
  const kx=[],ky=[];
  samples.forEach(function(s){kx.push({t:+s.t.toFixed(3),v:+s.x.toFixed(4),e:'lin'});ky.push({t:+s.t.toFixed(3),v:+s.y.toFixed(4),e:'lin'})});
  clip.kf['p.x']=kx;clip.kf['p.y']=ky;
  return kx.length;
 }
 return {track,applyKeyframes};
})();
;
/* ==== otrk-ui.js ==== */
/* otrk-ui.js — واجهة التتبّع العام: بتسحب مستطيل حوالين أي عنصر على الفريم،
   والبرنامج بيتبعه في الكليب ويولّد شكل بيتحرك معاه (كيفريمات x/y).
   التتبّع نفسه في objtrack.js (مطابقة قالب NCC على نسخة مصغّرة). */
(function(){
 if(!window.OTRK)return;
 const prevEl=()=>document.getElementById('prev');
 const cvEl=()=>document.getElementById('cv');

 /* أشكال الاستيكر المتتبَّع — بنستخدم أشكال المحرر نفسها (effects.js) */
 const KIND_KEY='goby.otrk.kind';
 /* SHAPES معرّفة في effects.js بـconst، يعني مش على window — بنقراها كمعرّف عام */
 function shapesObj(){try{if(typeof SHAPES!=='undefined')return SHAPES}catch(e){}return (window.SHAPES||{star:'نجمة',circle:'دائرة'})}
 function kindList(){try{return Object.keys(shapesObj())}catch(e){return ['star']}}
 function shapeName(k){try{return shapesObj()[k]||k}catch(e){return k}}
 function kindGet(){try{const k=localStorage.getItem(KIND_KEY);return (k&&kindList().includes(k))?k:'star'}catch(e){return 'star'}}
 function kindSet(k){try{localStorage.setItem(KIND_KEY,k)}catch(e){}}
 function kindRow(cur,cb){
  const wrap=document.createElement('div');
  wrap.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
  kindList().forEach(function(k){
   const b=document.createElement('button');
   b.type='button';b.title=shapeName(k);
   b.style.cssText='width:34px;height:34px;padding:0;border-radius:9px;cursor:pointer;background:#15161e;border:2px solid '+(k===cur?'#7c3aed':'#2a3444');
   const cv=document.createElement('canvas');cv.width=34;cv.height=34;
   try{drawShape(cv.getContext('2d'),k,17,17,23,23,'#ffd166',true)}catch(e){}
   b.appendChild(cv);
   b.onclick=function(){cb(k)};
   wrap.appendChild(b);
  });
  return wrap;
 }

 /* مستطيل الفيديو جوه المشهد (منسوب للمشهد 0..1) — نفس حساب الرسم في app.js
    للميديا: الفيديو بيترسم في النص بمقياس fit×(sc). بنستخدمه في الاتجاهين:
    من المشهد لفريم الفيديو (وقت السحب) ومن فريم الفيديو للمشهد (وقت الكيفريمات). */
 function mediaRect(c){
  const el=c&&c.el;if(!el)return null;
  const iw=el.videoWidth||el.naturalWidth||el.width||0,ih=el.videoHeight||el.naturalHeight||el.height||0;
  if(!iw||!ih)return null;
  const w=S.w,h=S.h,P=c.p||{};
  const k=(P.fit==="width"?w/iw:(P.fit==="contain"?Math.min:Math.max)(w/iw,h/ih))*(P.sc||1);
  const dw=iw*k,dh=ih*k;
  return {x:(w/2-dw/2+((P.x??.5)-.5)*w)/w,y:(h/2-dh/2+((P.y??.5)-.5)*h)/h,w:dw/w,h:dh/h};
 }

 /* سحب المستطيل على المعاينة. بترجع مستطيل بِنِسَب فريم الفيديو أو null. */
 function pickBox(c){
  return new Promise(function(res){
   const cv=cvEl(),host=prevEl()||cv&&cv.parentElement;
   if(!cv||!host)return res(null);
   const mr=mediaRect(c);
   if(!mr)return res(null);
   const ov=document.createElement('div');
   ov.id='otrkPick';
   ov.style.cssText='position:absolute;inset:0;z-index:70;cursor:crosshair;background:rgba(6,10,18,.42);touch-action:none';
   const rc=document.createElement('div');
   rc.style.cssText='position:absolute;display:none;border:2px solid #ff2d55;background:rgba(255,45,85,.14);box-shadow:0 0 0 9999px rgba(6,10,18,.28)';
   const tip=document.createElement('div');
   tip.style.cssText='position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#0e131c;color:#dfe9ff;font:800 13px CairoSB,sans-serif;padding:7px 12px;border-radius:9px;white-space:nowrap;direction:rtl';
   tip.textContent='اسحب مستطيل حوالين العنصر اللي عايز تربطه (Esc للإلغاء)';
   ov.appendChild(rc);ov.appendChild(tip);
   host.appendChild(ov);
   const b0=cv.getBoundingClientRect(),o0=ov.getBoundingClientRect();
   let st=null;
   const norm=function(e){
    const b=cv.getBoundingClientRect();
    return {x:Math.max(0,Math.min(1,(e.clientX-b.left)/Math.max(1,b.width))),y:Math.max(0,Math.min(1,(e.clientY-b.top)/Math.max(1,b.height)))};
   };
   const drawRect=function(a,b){
    const o=ov.getBoundingClientRect(),bb=cv.getBoundingClientRect();
    const x0=bb.left-o.left+Math.min(a.x,b.x)*bb.width,y0=bb.top-o.top+Math.min(a.y,b.y)*bb.height;
    const w=Math.abs(a.x-b.x)*bb.width,h=Math.abs(a.y-b.y)*bb.height;
    rc.style.display='block';rc.style.left=x0+'px';rc.style.top=y0+'px';rc.style.width=w+'px';rc.style.height=h+'px';
   };
   const done=function(v){try{ov.remove()}catch(e){}document.removeEventListener('keydown',key);res(v)};
   const key=function(e){if(e.key==='Escape')done(null)};
   document.addEventListener('keydown',key);
   ov.addEventListener('pointerdown',function(e){e.preventDefault();st=norm(e);ov.setPointerCapture(e.pointerId);drawRect(st,st)});
   ov.addEventListener('pointermove',function(e){if(!st)return;drawRect(st,norm(e))});
   ov.addEventListener('pointerup',function(e){
    if(!st)return done(null);
    const en=norm(e);
    const x=Math.min(st.x,en.x),y=Math.min(st.y,en.y),w=Math.abs(en.x-st.x),h=Math.abs(en.y-st.y);
    st=null;
    if(w<0.02||h<0.02){tip.textContent='المستطيل صغير أوي — جرّب تاني';setTimeout(function(){done(null)},900);return}
    /* من المشهد لفريم الفيديو */
    const vx=(x-mr.x)/mr.w,vy=(y-mr.y)/mr.h,vw=w/mr.w,vh=h/mr.h;
    const cl=function(v){return Math.max(0,Math.min(1,v))};
    const v={x:cl(vx),y:cl(vy),w:Math.min(1-cl(vx),vw),h:Math.min(1-cl(vy),vh)};
    done(v);
   });
  });
 }

 /* ينفّذ التتبّع ويولّد الشكل المتتبَّع */
 async function go(c){
  if(!c||c.type!=='media')return toast('اختار كليب فيديو الأول');
  if(!c.el||!c.el.videoWidth)return toast('الفيديو لسه مش محمّل');
  const vbox=await pickBox(c);
  if(!vbox)return;
  const mr=mediaRect(c);
  /* بنتبّع على عنصر فيديو مستقل بنفس المصدر، مش على عنصر المعاينة —
     عنصر المعاينة بيتحرّك مع الرسم فالسيك بيتلخبط والتتبّع بيعلّق. */
  const src=(c.el&&(c.el.currentSrc||c.el.src))||c.src||'';
  if(!src)return toast('مش لاقي مصدر الفيديو');
  const tv=document.createElement('video');
  tv.muted=true;tv.playsInline=true;tv.preload='auto';tv.src=src;
  const okLoad=await new Promise(function(res){
   const tm=setTimeout(function(){res(false)},15000);
   tv.onloadedmetadata=function(){clearTimeout(tm);res(true)};
   tv.onerror=function(){clearTimeout(tm);res(false)};
  });
  if(!okLoad)return toast('مقدرتش أحمّل الفيديو للتتبّع');
  const tip=document.createElement('div');
  tip.style.cssText='position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;background:#0e131c;color:#dfe9ff;font:800 14px CairoSB,sans-serif;padding:10px 16px;border-radius:10px;direction:rtl';
  tip.textContent='بيتتبّع… 0%';document.body.appendChild(tip);
  let r=null;
  try{
   r=await OTRK.track(tv,vbox,{fps:8,width:320,onProgress:function(f){tip.textContent='بيتتبّع… '+Math.round(f*100)+'%'}});
  }catch(e){tip.remove();try{tv.remove()}catch(_){}return toast('التتبّع فشل: '+((e&&e.message)||e))}
  tip.remove();try{tv.remove()}catch(_){}
  const sp=c.p.speed||1,inT=c.p.in||0;
  const kx=[],ky=[];
  (r.samples||[]).forEach(function(s){
   const lt=(s.t-inT)/sp;
   if(lt<-0.001||lt>c.dur+0.001)return;
   const t=+Math.max(0,Math.min(c.dur,lt)).toFixed(3);
   const sx=+(mr.x+s.x*mr.w).toFixed(4),sy=+(mr.y+s.y*mr.h).toFixed(4);
   if(kx.length&&Math.abs(kx[kx.length-1][0]-t)<0.02){kx[kx.length-1][1]=sx;ky[ky.length-1][1]=sy;return}
   kx.push([t,sx,'lin']);ky.push([t,sy,'lin']);
  });
  if(kx.length<2)return toast('التتبّع رجع أقل من عيّمتين — جرّب مستطيل أوضح');
  /* حجم الشكل نص حجم المستطيل اللي اتسحب، عشان يبان استيكر على الجسم مش يغطيه */
  const bw=Math.max(.04,Math.min(.35,vbox.w*mr.w*.5)),bh=Math.max(.04,Math.min(.35,vbox.h*mr.h*.5*S.h/S.w));
  const n={type:'shape',track:'shape',kind:kindGet(),start:c.start,dur:c.dur,
   p:{col:'#ffd166',w:+bw.toFixed(3),h:+bh.toFixed(3),x:kx[0][1],y:ky[0][1],soft:true,float:false},trIn:'none'};
  n.kf={x:kx,y:ky};
  addClip(n,true);
  try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
  const bad=(r.n||0)-(r.good||0);
  toast('تم التتبّع — '+(r.good||0)+' من '+(r.n||0)+' عيّنة'+(bad?(' ('+bad+' ضعيفة)'):''));
 }

 /* زرار التتبّع في لوحة الخصائص لأي كليب فيديو */
 function addBtn(){
  const c=(typeof sel==='function')?sel():null;
  const el=document.getElementById('insp');
  if(!el)return;
  const old=document.getElementById('otrkBtn');
  if(!c||c.type!=='media'){if(old)old.remove();return}
  if(old)return;
  const wrap=document.createElement('div');
  wrap.id='otrkBtn';
  wrap.style.cssText='margin:8px 0 10px';
  const b=document.createElement('button');
  b.id='otrkGo';
  b.textContent='🎯 تتبّع عنصر — اربط شكل بحركة الجسم';
  b.style.cssText='width:100%;padding:11px 10px;border:0;border-radius:10px;background:#7c3aed;color:#fff;font:800 13px CairoSB,sans-serif;cursor:pointer';
  b.onclick=function(){go(c)};
  const lab=document.createElement('div');
  lab.textContent='شكل الاستيكر';
  lab.style.cssText='font:700 11px CairoSB,sans-serif;color:#9fb3c8;margin:8px 0 2px;direction:rtl';
  wrap.appendChild(lab);
  wrap.appendChild(kindRow(kindGet(),function(k){kindSet(k);try{insp()}catch(e){}}));
  wrap.appendChild(b);
  const hint=document.createElement('div');
  hint.textContent='اسحب مستطيل حوالين العنصر على الفريم، والبرنامج يتبعه ويحط نجمة بتتحرك معاه.';
  hint.style.cssText='font:700 11px CairoSB,sans-serif;color:#9fb3c8;margin-top:5px;line-height:1.5;direction:rtl';
  wrap.appendChild(hint);
  el.insertBefore(wrap,el.firstChild);
 }
 /* أي إعادة رسم للوحة الخصائص بتمسح الزرار، فالمراقب بيرجّعه بعد كل تحديث —
    وده مستقل عن أي غلاف تاني بيلف insp في باقي الملفات. */
 /* شكل أي كليب شكل (منهم الاستيكر المتتبَّع) يتغيّر من لوحة الخصائص */
 function kindPick(){
  const el=document.getElementById('insp');
  if(!el)return;
  let c=null;try{c=(typeof sel==='function')?sel():null}catch(e){}
  const sig=(c&&c.type==='shape')?(c.id+':'+(c.kind||'')):'';
  if(el.dataset.otrkKind===sig&&document.getElementById('otrkKind'))return;
  el.dataset.otrkKind=sig;
  const old=document.getElementById('otrkKind');
  if(old)old.remove();
  if(!sig)return;
  const box=document.createElement('div');box.id='otrkKind';
  const lab=document.createElement('div');lab.textContent='الشكل';
  lab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;margin:8px 0 2px;direction:rtl';
  box.appendChild(lab);
  box.appendChild(kindRow(c.kind||'star',function(k){
   c.kind=k;kindSet(k);
   try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
   try{toast('الشكل: '+shapeName(k))}catch(e){}
  }));
  el.insertBefore(box,el.firstChild);
 }

 function watch(){
  const el=document.getElementById('insp');
  if(!el){setTimeout(watch,400);return}
  try{new MutationObserver(function(){try{addBtn()}catch(e){}try{kindPick()}catch(e){}}).observe(el,{childList:true})}catch(e){}
  try{addBtn()}catch(e){}try{kindPick()}catch(e){}
 }
 watch();
 window.OTRKUI={go:go,mediaRect:mediaRect,pickBox:pickBox};
})();
;
/* ==== ttsui.js ==== */
/* ttsui.js — «صوت من نص»: نص → صوت (Supertonic-3 محلي على المعالج) → ميديا + كليب على التايم لاين.
   الخدمة: 127.0.0.1:3901 (ويندوز: بتشتغل لوحدها كسايدكار؛ الويب/الأندرويد: لازم تتشغّل يدويًا). بلا نت وبلا كارت شاشة.
   مفيش أي كود ولا موديل بيتحمّل من الصفحة نفسها. */
(function(){
 const PORT=3901,URL0="http://127.0.0.1:"+PORT;
 const NAT=()=>window.montageNative&&window.montageNative.tts||null;
 const LANGS=[["ar","العربية"],["en","English"],["fr","Français"],["es","Español"],["de","Deutsch"],["tr","Türkçe"],["hi","हिन्दी"],["pt","Português"],["ru","Русский"],["ja","日本語"],["ko","한국어"],["it","Italiano"]];
 const VOICES=["M1","M2","M3","M4","M5","F1","F2","F3","F4","F5"];
 let ov=null,busy=false,last=null,state={ok:false};
 const $$=(s,r)=>(r||document).querySelector(s);
 async function health(ms){
  try{const c=new AbortController();const t=setTimeout(()=>c.abort(),ms||1500);const r=await fetch(URL0+"/health",{signal:c.signal});clearTimeout(t);if(!r.ok)return {ok:false};const j=await r.json();return Object.assign({ok:!!j.ok},j)}catch(e){return {ok:false}}
 }
 async function ensureService(setSt){
  let h=await health();if(h.ok)return h;
  const n=NAT();
  if(n){
   setSt("بيشغّل خدمة الصوت... (أول مرة بينزّل الموديل ~400 ميجا مرة واحدة، بعدها أوفلاين)");
   try{await n.start()}catch(e){}
   for(let i=0;i<180;i++){await new Promise(r=>setTimeout(r,1500));h=await health(1200);if(h.ok)return h;
    try{const s=await n.status();if(s&&s.state==="failed"){setSt("الخدمة وقفت: "+(s.detail||"")); return {ok:false}}if(s&&s.log)setSt(s.log)}catch(e){}}
   return {ok:false};
  }
  return {ok:false,web:true};
 }
 function css(){
  if($$("#ttsCss"))return;const s=document.createElement("style");s.id="ttsCss";
  s.textContent=`#ttsOv{position:fixed;inset:0;z-index:400;background:#000b;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}
#ttsOv .ttsBox{width:min(560px,100%);max-height:100%;overflow:auto;background:var(--p1,#14171d);border:1px solid var(--ln,#2a2b30);border-radius:14px;padding:14px;box-sizing:border-box;color:var(--tx,#e8eaf0);direction:rtl}
#ttsOv h3{margin:0 0 10px;font-size:15px}#ttsOv label{display:block;font-size:11px;color:var(--mu,#8b93a7);margin:8px 0 3px}
#ttsOv textarea{width:100%;min-height:110px;box-sizing:border-box;resize:vertical;background:var(--p2,#1b1f27);border:1px solid var(--ln,#2a2b30);border-radius:8px;color:inherit;padding:8px;font:inherit}
#ttsOv .ttsRow{display:flex;gap:8px;flex-wrap:wrap}#ttsOv .ttsRow>div{flex:1 1 120px;min-width:0}
#ttsOv select,#ttsOv input[type=range]{width:100%}#ttsOv .ttsBt{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}#ttsOv .ttsBt button{flex:0 0 auto!important;width:auto!important;height:auto!important;min-height:34px;padding:6px 14px!important;white-space:nowrap!important;writing-mode:horizontal-tb!important}#ttsOv .ttsBt{position:static!important}
#ttsOv .ttsStt{margin-top:8px;font-size:12px;color:var(--mu,#8b93a7);min-height:18px;white-space:pre-wrap}#ttsOv audio{position:static!important;display:block;width:100%!important;margin-top:8px;max-width:100%}#ttsOv .ttsBox *{box-sizing:border-box}`;
  document.head.appendChild(s);
 }
 function open(){
  css();if(ov){ov.style.display="flex";check();return}
  ov=document.createElement("div");ov.id="ttsOv";
  ov.innerHTML=`<div class="ttsBox"><h3>صوت من نص (محلي، بلا نت)</h3>
<label>النص</label><textarea id="ttsText" placeholder="اكتب الكلام اللي عايز تسمعه"></textarea>
<div class="ttsRow"><div><label>اللغة</label><select id="ttsLang">${LANGS.map(l=>`<option value="${l[0]}">${l[1]}</option>`).join("")}</select></div>
<div><label>الصوت</label><select id="ttsVoice">${VOICES.map(v=>`<option>${v}</option>`).join("")}</select></div>
<div><label>السرعة <span id="ttsSpV">1.0</span></label><input type="range" id="ttsSp" min="0.7" max="1.4" step="0.05" value="1"></div></div>
<div class="ttsBt"><button class="pri" id="ttsGo">ولّد وضيف على التايم لاين</button><button id="ttsPv">جرّب بس</button><button id="ttsX">إغلاق</button></div>
<div class="ttsStt" id="ttsSt"></div><div style="margin-top:8px;font-size:10.5px;color:var(--mu,#8b93a7)">الصوت متولّد بالذكاء الاصطناعي: ممنوع انتحال صوت شخص من غير إذنه أو التضليل، ولازم تنبّه المشاهد إنه مولّد آليًا. التفاصيل: المصادر والتراخيص.</div><audio id="ttsAu" controls style="display:none"></audio></div>`;
  document.body.appendChild(ov);
  const sp=$$("#ttsSp",ov);sp.oninput=()=>$$("#ttsSpV",ov).textContent=(+sp.value).toFixed(2);
  $$("#ttsX",ov).onclick=()=>{ov.style.display="none"};
  ov.addEventListener("pointerdown",e=>{if(e.target===ov)ov.style.display="none"});
  $$("#ttsGo",ov).onclick=()=>gen(true);$$("#ttsPv",ov).onclick=()=>gen(false);
  check();
 }
 const setSt=m=>{const e=ov&&$$("#ttsSt",ov);if(e)e.textContent=m};
 async function check(){
  const h=await health();state=h;
  if(h.ok)setSt("الخدمة شغالة — "+h.model+" · "+(h.voices||[]).length+" أصوات");
  else setSt(NAT()?"الخدمة هتشتغل تلقائيًا أول ما تدوس «ولّد».":"الخدمة المحلية مش شغالة على "+URL0+".\nشغّلها من فولدر tts (start.bat) ثم ارجع هنا. نسخة ويندوز بتشغّلها لوحدها.");
 }
 async function gen(insert){
  if(busy)return;const text=$$("#ttsText",ov).value.trim();if(!text){setSt("اكتب نص الأول");return}
  busy=true;$$("#ttsGo",ov).disabled=$$("#ttsPv",ov).disabled=true;
  try{
   const h=await ensureService(setSt);
   if(!h.ok){setSt(h.web?"الخدمة المحلية مش شغالة على "+URL0+" — شغّلها (start.bat) وجرّب تاني.":"مقدرتش أشغّل الخدمة.");return}
   setSt("بيولّد الصوت...");
   const t0=performance.now();
   /* مهلة واضحة: بعد ٥ ث رسالة «بيجهّز الصوت…» + زرار إلغاء، وسقف ٣٠ ث برسالة مفهومة
      بدل ما الطلب يعلّق من غير أي تفسير. */
   const ctl=new AbortController();
   let slowT=null,capT=null,timedOut=false;
   slowT=setTimeout(()=>{ try{setSt("بيجهّز الصوت… (طال أكتر من ٥ ث — ممكن تدوس «إلغاء»)");if(!document.getElementById("ttsCancel")){const b=document.createElement("button");b.id="ttsCancel";b.textContent="إلغاء";b.style.cssText="margin-inline-start:8px;padding:2px 10px;border-radius:8px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;cursor:pointer";b.onclick=()=>{try{ctl.abort()}catch(e){}};const host=$$("#ttsSt",ov)||ov;host.appendChild(b)}}catch(e){} },5000);
   capT=setTimeout(()=>{ timedOut=true;try{ctl.abort("timeout")}catch(e){} },30000);
   let r;
   try{
     r=await fetch(URL0+"/tts",{method:"POST",signal:ctl.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({text,voice:$$("#ttsVoice",ov).value,lang:$$("#ttsLang",ov).value,speed:+$$("#ttsSp",ov).value})});
   }catch(err){
     const aborted=String(err&&err.name||"").indexOf("Abort")>=0;
     setSt(timedOut?"خدمة الصوت ماردتش في ٣٠ ثانية — جرّب تاني، أو قصّر النص، أو اتأكد إن الخدمة شغالة.":(aborted?"اتلغى توليد الصوت.":"مقدرتش أوصل لخدمة الصوت: "+String(err&&err.message||err)));
     return;
   }finally{ clearTimeout(slowT); clearTimeout(capT); try{const c=document.getElementById("ttsCancel");if(c)c.remove()}catch(e){} }
   if(!r.ok){let m="";try{m=(await r.json()).error}catch(e){}setSt("فشل التوليد: "+(m||r.status));return}
   const ab=await r.arrayBuffer();const secs=r.headers.get("X-Audio-Seconds"),gs=r.headers.get("X-Gen-Seconds");
   const blob=new Blob([ab],{type:"audio/wav"});last=blob;
   const au=$$("#ttsAu",ov);au.src=URL.createObjectURL(blob);au.style.display="block";
   if(insert){
    const buf=await ac().decodeAudioData(ab.slice(0));
    const nm="صوت: "+text.slice(0,24);
    S.media.push({name:nm,kind:"audio",buf,dur:buf.duration});
    try{snap()}catch(e){}
    addClip({type:"audio",track:"audio",buf,name:nm,start:Math.max(0,S.t||0),dur:buf.duration,p:{vol:1}});
    try{if(typeof buildGrid==="function")buildGrid()}catch(e){}
    setSt("اتضاف على التايم لاين — "+buf.duration.toFixed(1)+" ث (التوليد "+gs+" ث)");
   }else setSt("جاهز — "+secs+" ث (التوليد "+gs+" ث)");
  }catch(e){setSt("خطأ: "+String(e&&e.message||e))}
  finally{busy=false;$$("#ttsGo",ov).disabled=$$("#ttsPv",ov).disabled=false}
 }
 function mount(){
  const top=document.getElementById("top");if(!top||document.getElementById("bTTS"))return;
  const b=document.createElement("button");b.id="bTTS";b.title="صوت من نص (محلي)";b.textContent="صوت من نص";
  const ref0=document.getElementById("bQ")||document.getElementById("bSet");
  const ref=(ref0&&ref0.parentNode===top)?ref0:null;   /* على الموبايل الأزرار دي بتتنقل جوه قايمة، فمش شرط تكون ابن مباشر للشريط */
  top.insertBefore(b,ref);b.onclick=open;
 }
 window.TTSUI={open,health,gen};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
;
/* ==== asr.js ==== */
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
;
/* ==== tlgest.js ==== */
/* tlgest.js — إيماءات التايم لاين
   إصبع واحد: سحب = تحريك التايم لاين (بان) · إصبعين: قرص = زووم حوالين نفس النقطة.
   ماوس: Alt أو Shift أو الزر الأوسط + سحب = تحريك · عجلة + Ctrl = زووم (موجود أصلاً).
   نفس طبقة الإيماءات المستخدمة في معاينة الأدوات (TMEDIA) وفي معاينة المشروع (pvzoom). */
function tlgestBoot(){
 const sc=document.getElementById("scroll");if(!sc||sc.__tlgest)return;sc.__tlgest=1;
 const cl=(v,a,b)=>v<a?a:(v>b?b:v);
 const zoomEl=()=>document.getElementById("zoom");
 const setZoom=z=>{
  if(typeof S==="undefined")return;
  S.fitTL=false;S.zoom=cl(z,1,300);
  const zi=zoomEl();if(zi)zi.value=S.zoom;
  try{buildTL()}catch(e){}
 };
 const dist=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)||1;
 let pts=new Map(),st=null;
 const onClip=t=>!!(t&&t.closest&&t.closest(".clip"));
 sc.addEventListener("pointerdown",e=>{
  const mouse=e.pointerType==="mouse";
  if(mouse&&!(e.button===1||e.altKey||e.shiftKey))return;
  if(!mouse&&onClip(e.target))return;
  if(mouse)try{sc.setPointerCapture(e.pointerId)}catch(_){}
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===1)st={x:e.clientX,y:e.clientY,sl:sc.scrollLeft,moved:0,pinch:false};
  else if(pts.size===2&&st){
   const a=[...pts.values()];
   st.pinch=true;st.d0=dist(a);st.z0=(typeof S!=="undefined"?S.zoom:80);
   st.mid=(a[0].x+a[1].x)/2;st.sl=sc.scrollLeft;st.moved=99;
  }
 },{passive:true});
 sc.addEventListener("pointermove",e=>{
  if(!pts.has(e.pointerId)||!st)return;
  pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size>=2&&st.pinch){
   const a=[...pts.values()],d=dist(a),mid=(a[0].x+a[1].x)/2;
   setZoom(st.z0*(d/st.d0));
   sc.scrollLeft=Math.max(0,st.sl+(st.mid-mid));
   e.preventDefault();return;
  }
  if(pts.size!==1)return;
  const dx=e.clientX-st.x,dy=e.clientY-st.y;
  st.moved+=Math.abs(dx)+Math.abs(dy);
  if(Math.abs(dx)>2){
   sc.scrollLeft=Math.max(0,st.sl-dx);
   if(Math.abs(dx)>Math.abs(dy))e.preventDefault();
  }
 },{passive:false});
 const end=e=>{pts.delete(e.pointerId);if(!pts.size)st=null;else if(pts.size<2&&st)st.pinch=false};
 sc.addEventListener("pointerup",end);sc.addEventListener("pointercancel",end);
 /* لمس صريح: بيشتغل حتى لو المتصفح حاول ياخد القرص لنفسه */
 let tpts=new Map(),tst=null;
 sc.addEventListener("touchstart",e=>{
  if(e.touches.length===1&&onClip(e.target))return;
  tpts.clear();for(const t of e.touches)tpts.set(t.identifier,{x:t.clientX,y:t.clientY});
  if(e.touches.length===1){const t=e.touches[0];tst={x:t.clientX,sl:sc.scrollLeft,moved:0,pinch:false}}
  else if(e.touches.length===2){const a=[...tpts.values()];
   tst={pinch:true,d0:dist(a),z0:(typeof S!=="undefined"?S.zoom:80),mid:(a[0].x+a[1].x)/2,sl:sc.scrollLeft,moved:99}}
 },{passive:true});
 sc.addEventListener("touchmove",e=>{
  if(!tst)return;
  if(e.touches.length>=2&&tst.pinch){
   const a=[...e.touches].map(t=>({x:t.clientX,y:t.clientY})),d=dist(a),mid=(a[0].x+a[1].x)/2;
   setZoom(tst.z0*(d/tst.d0));sc.scrollLeft=Math.max(0,tst.sl+(tst.mid-mid));
   e.preventDefault();return;
  }
  if(e.touches.length===1&&!tst.pinch){
   const t=e.touches[0],dx=t.clientX-tst.x;
   tst.moved+=Math.abs(dx);
   if(Math.abs(dx)>3){sc.scrollLeft=Math.max(0,tst.sl-dx);e.preventDefault()}
  }
 },{passive:false});
 sc.addEventListener("touchend",()=>{tst=null});sc.addEventListener("touchcancel",()=>{tst=null});
}
function tlgestTry(){const sc=document.getElementById("scroll");if(!sc)return false;tlgestBoot();return !!sc.__tlgest}
if(!tlgestTry()){
 document.addEventListener("DOMContentLoaded",tlgestTry);addEventListener("load",tlgestTry);
 let n=0;const iv=setInterval(()=>{if(tlgestTry()||++n>60)clearInterval(iv)},200);
}
;
/* ==== pstore.js ==== */
/* pstore.js — مشاريع دائمة على الجهاز (IndexedDB): جديد / حفظ / حفظ باسم / فتح / نسخ / حذف + مشاريع حديثة
   + حفظ الميديا نفسها (مش بس الأسماء) + حفظ تلقائي بالميديا + نسخ احتياطية قبل أي تغيير كبير + إعادة ربط الملفات المفقودة
   + ملفات شخصية محلية (UUID ثابت لكل ملف، بيانات كل ملف مفصولة). كله على الجهاز، مفيش سيرفر ولا حسابات. */
(function(){
 const DBN="gobymon-store",uid=()=>(crypto.randomUUID?crypto.randomUUID():"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
 const DEFTR=JSON.stringify(S.tracks),DEFTID=S.tid;
 // ---- مساحة عمل واحدة مفتوحة للكل (مفيش حسابات) ----
 const WS="default";
 function profiles(){return[{id:WS,name:"الجهاز ده"}]}
 function profId(){return WS}
 // ---- قاعدة البيانات ----
 let dbp=null;
 const db=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("projects",{keyPath:"id"}).createIndex("prof","prof");d.createObjectStore("blobs",{keyPath:"key"})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
 const tx=async(st,mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction(st,mode),s=t.objectStore(st),r=fn(s);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})};
 const put=(st,v)=>tx(st,"readwrite",s=>s.put(v)),get=(st,k)=>tx(st,"readonly",s=>s.get(k)),del=(st,k)=>tx(st,"readwrite",s=>s.delete(k)),all=(st)=>tx(st,"readonly",s=>s.getAll());
 const cur={id:null,name:""};
 // ---- ميديا ----
 const skey=(m,b)=>profId()+"|"+m.name+"|"+(b?b.size:0);
 async function blobOf(m){if(m.srcFile)return m.srcFile;if(m.file&&m.kind!=="video")return m.file;
  if(m.el&&m.el.src&&(m.kind==="video"||m.kind==="image"))try{return await (await fetch(m.el.src)).blob()}catch(e){}
  return m.file||null}
 async function storeMedia(){const out=[];
  for(const m of S.media){const b=await blobOf(m);if(!b){out.push({name:m.name,kind:m.kind,key:null,dur:m.dur});continue}
   const k=m.skey||skey(m,b);if(!m.skey){const ex=await get("blobs",k);if(!ex)await put("blobs",{key:k,prof:profId(),blob:b,name:m.name,size:b.size});m.skey=k}
   out.push({name:m.name,kind:m.kind,key:k,dur:m.dur})}
  return out}
 async function mkMedia(r,b){
  if(r.kind==="image"){const url=URL.createObjectURL(b),im=new Image();im.src=url;await im.decode();return{name:r.name,kind:"image",el:im,th:thumb((x,s)=>x.drawImage(im,0,0,s,s)),skey:r.key}}
  if(r.kind==="video"){const v=document.createElement("video");v.src=URL.createObjectURL(b);v.playsInline=true;v.preload="auto";
   const ok=await new Promise(z=>{v.onloadeddata=()=>z(true);v.onerror=()=>z(false);setTimeout(()=>z(false),15000)});if(!ok)return null;
   return{name:r.name,kind:"video",el:v,dur:v.duration||r.dur||5,skey:r.key}}
  if(r.kind==="audio"){const buf=await ac().decodeAudioData(await b.arrayBuffer());return{name:r.name,kind:"audio",buf,dur:buf.duration,skey:r.key,srcFile:b}}
  return null}
 // ---- مشروع ----
 function snapJSON(){return ser()}
 function thumbURL(){try{const c=document.createElement("canvas");c.width=160;c.height=Math.round(160*S.h/S.w);c.getContext("2d").drawImage(cv,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.6)}catch(e){return""}}
 async function saveRec(id,name,extra){const media=await storeMedia();
  const rec=Object.assign({id,prof:profId(),name,ts:Date.now(),json:snapJSON(),media,masks:(window.VMASK&&VMASK.dumpAll)?VMASK.dumpAll():null,w:S.w,h:S.h,dur:S.dur,clips:S.clips.length,th:thumbURL()},extra||{});
  await put("projects",rec);return rec}
 async function save(name){name=(name||cur.name||"").trim();if(!name)throw new Error("اكتب اسم للمشروع");
  const id=cur.id||("p:"+uid());const rec=await saveRec(id,name);cur.id=id;cur.name=name;S.dirty=false;try{localStorage.gm_cur=id}catch(e){}return rec}
 async function saveAs(name){name=(name||"").trim();if(!name)throw new Error("اكتب اسم للمشروع");
  const ex=(await list()).find(p=>p.name===name&&p.id!==cur.id);
  if(ex){await backup("قبل الكتابة فوق «"+name+"»",ex)}
  cur.id=ex?ex.id:"p:"+uid();return save(name)}
 async function list(){if(!profId())return[];const a=(await all("projects")).filter(p=>p.prof===profId());return a}
 async function backup(label,rec){
  const base=rec||{json:snapJSON(),media:await storeMedia(),w:S.w,h:S.h,dur:S.dur,clips:S.clips.length,name:cur.name||"بدون اسم"};
  const b=Object.assign({},base,{id:"bak:"+uid(),prof:profId(),ts:Date.now(),label:label||"",th:base.th||thumbURL()});
  await put("projects",b);
  const baks=(await list()).filter(p=>p.id.startsWith("bak:")).sort((a,b)=>b.ts-a.ts);for(const o of baks.slice(12))await del("projects",o.id);return b}
 async function openRec(rec,noBackup){
  if(!noBackup&&S.clips.length)await backup("قبل فتح «"+rec.name+"»");
  const j=JSON.parse(rec.json),miss=[],med=[];
  /* المشاريع القديمة كانت بتحفظ كاش الخلفية جوه الملف، وبيرجع كائن فاضي بيكسر الفريم */
  (j.clips||[]).forEach(c=>{delete c._bgc;delete c._bgc2;delete c._bgk});
  for(const r of rec.media||[]){let m=null;if(r.key){const e=await get("blobs",r.key);if(e&&e.blob)try{m=await mkMedia(r,e.blob)}catch(x){}}
   if(m)med.push(m);else miss.push(r.name)}
  S.media.forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});
  S.media=med;S.w=j.w;S.h=j.h;S.dur=j.dur;S.tid=j.tid;S.uid=j.uid;S.cam=j.cam;S.camK=j.camK;S.cam3=j.cam3;S.camK3=j.camK3;S.camMode=j.camMode||(((j.camK&&j.camK.length)||(j.camK3&&j.camK3.length))?"project":"clip");S.tracks=j.tracks;S.clips=j.clips;S.marks=j.marks||[];S.seqs=j.seqs||[];S.seqCur=j.seqCur||null;S.cardTray=j.cardTray||[];S.capStyle=j.cap||null;try{NEST&&NEST.fix()}catch(e){}
  sizeCanvas();try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){}
  S.sel=null;S.msel=[];hist=[];relink();buildTL();insp();req();try{pfBuild()}catch(e){}
  // الصوت المدمج بيتعمل له ديكود تاني، وأي تنقية صوت كانت متطبقة بتتعاد أوتوماتيك
  try{if(rec.masks&&window.VMASK&&VMASK.loadAll)await VMASK.loadAll(rec.masks)}catch(e){}
  try{await ensureClipAudio()}catch(e){}
  try{if(window.NR&&NR.reapplyAll)await NR.reapplyAll()}catch(e){}
  cur.id=rec.id.startsWith("p:")?rec.id:null;cur.name=rec.id.startsWith("p:")?rec.name:"";PS.missing=miss;
  toast(miss.length?"اتفتح المشروع، وفيه "+miss.length+" ملف مفقود":"اتفتح المشروع بالميديا");return miss}
 async function newProject(){if(S.clips.length)await backup("قبل مشروع جديد");
  S.clips=[];S.seqs=[];S.seqCur=null;S.cam=null;S.camK=[];S.cam3=null;S.camK3=[];S.tracks=JSON.parse(DEFTR);S.tid=DEFTID;S.uid=1;S.t=0;S.dur=12;S.sel=null;S.msel=[];S.marks=[];hist=[];S.media.forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});S.media=[];
  cur.id=null;cur.name="";PS.missing=[];buildTL();insp();req();try{pfBuild()}catch(e){}toast("مشروع جديد (النسخة السابقة اتحفظت في النسخ الاحتياطية)")}

 // ---- تصدير / استيراد مشروع كملف .gobymon ----
 // الشكل: "GOBYMON1" (8 بايت) + u32 طول الهيدر + هيدر JSON (UTF-8) + ملفات الميديا ورا بعض بالترتيب
 const MAGIC="GOBYMON1";
 async function exportRec(rec){const parts=[],media=[];
  for(const r of rec.media||[]){let b=null;if(r.key){const e=await get("blobs",r.key);if(e&&e.blob)b=e.blob}
   media.push({name:r.name,kind:r.kind,dur:r.dur,size:b?b.size:0,type:b?b.type:""});if(b)parts.push(b)}
  const head=new TextEncoder().encode(JSON.stringify({v:1,app:"gobymon",name:rec.name,json:rec.json,w:rec.w,h:rec.h,dur:rec.dur,clips:rec.clips,th:rec.th||"",masks:rec.masks||null,media,exported:Date.now()}));
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,head.length,true);
  return new Blob([MAGIC,len,head].concat(parts),{type:"application/octet-stream"})}
 async function importFile(file){
  if(file.size<16)throw new Error("الملف مش مشروع Goby mon");
  const hd=new Uint8Array(await file.slice(0,12).arrayBuffer());if(new TextDecoder().decode(hd.slice(0,8))!==MAGIC)throw new Error("الملف مش مشروع Goby mon (.gobymon)");
  const hl=new DataView(hd.buffer).getUint32(8,true);if(hl<2||hl>64*1048576||12+hl>file.size)throw new Error("الملف تالف (الهيدر)");
  let h;try{h=JSON.parse(new TextDecoder().decode(new Uint8Array(await file.slice(12,12+hl).arrayBuffer())))}catch(e){throw new Error("الملف تالف (الهيدر)")}
  if(!h||h.app!=="gobymon"||typeof h.json!=="string")throw new Error("الملف مش مشروع Goby mon");
  let tot=0;for(const m of h.media||[])tot+=m.size||0;if(12+hl+tot!==file.size)throw new Error("الملف ناقص أو تالف (الأحجام مش مطابقة)");
  if(!profId())throw new Error("سجّل دخول الأول");
  JSON.parse(h.json);let off=12+hl;const media=[];
  for(const m of h.media||[]){if(!m.size){media.push({name:m.name,kind:m.kind,key:null,dur:m.dur});continue}
   const b=file.slice(off,off+m.size,m.type||"");off+=m.size;const k=profId()+"|"+m.name+"|"+m.size;
   if(!(await get("blobs",k)))await put("blobs",{key:k,prof:profId(),blob:b,name:m.name,size:m.size});media.push({name:m.name,kind:m.kind,key:k,dur:m.dur})}
  const id="p:"+uid(),rec={id,prof:profId(),name:(h.name||"مشروع مستورد")+" (مستورد)",ts:Date.now(),json:h.json,media,masks:h.masks||null,w:h.w,h:h.h,dur:h.dur,clips:h.clips,th:h.th||""};
  await put("projects",rec);return rec}
 function dl(b,n){const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=n;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}

 // ---- ترحيل بيانات الحسابات/الملفات القديمة لمساحة العمل الواحدة (من غير ما حاجة تضيع) ----
 let mp=null;const migrate=()=>mp||(mp=migrate0());
 async function migrate0(){if(localStorage.gm_migrated_v1)return;
  try{const all0=await all("projects");let n=0,autos=0;
   for(const r of all0){
    if(r.prof===WS&&r.id!=="auto:"+WS)continue;
    if(r.id.startsWith("auto:")&&r.id!=="auto:"+WS){ // حفظ تلقائي لحساب قديم: بيتحوّل لمشروع عادي عشان ميتكتبش فوقه
     if(r.clips>0){await put("projects",Object.assign({},r,{id:"p:"+uid(),prof:WS,name:"حفظ تلقائي قديم"+(r.name&&r.name!=="حفظ تلقائي"?" - "+r.name:""),auto:false}));autos++}
     await del("projects",r.id);continue}
    if(r.prof!==WS){await put("projects",Object.assign({},r,{prof:WS}));n++}}
   for(const b of await all("blobs")){if(b.prof!==WS)await put("blobs",Object.assign({},b,{prof:WS}))}
   // الإعدادات (زي مفتاح Gemini المحلي) اللي كانت متخزنة لكل حساب: بتتدمج من غير ما تكتب فوق حاجة موجودة
   const del2=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("gm_settings:")){try{const o=JSON.parse(localStorage.getItem(k)||"{}");for(const kk in o)if(localStorage.getItem(kk)==null&&o[kk]!=null)localStorage.setItem(kk,o[kk])}catch(e){}del2.push(k)}}
   del2.forEach(k=>localStorage.removeItem(k));
   ["gm_accounts","gm_remember","gm_fail","gm_lock","gm_profiles","gm_profile"].forEach(k=>localStorage.removeItem(k));try{sessionStorage.removeItem("gm_sess")}catch(e){}
   localStorage.gm_migrated_v1=JSON.stringify({ts:Date.now(),projects:n,autos});
   if(n||autos)setTimeout(()=>{try{toast("اتنقل "+(n+autos)+" مشروع من الحسابات القديمة لمساحة العمل المفتوحة")}catch(e){}},1500)
  }catch(e){console.error("migrate",e)}}
 // ---- حفظ تلقائي ----
 const AUTO=()=>"auto:"+profId();
 let autoBusy=false;
 async function autoSave(){if(autoBusy||!S.clips.length||!profId())return;autoBusy=true;try{await saveRec(AUTO(),"حفظ تلقائي",{auto:true})}catch(e){}finally{autoBusy=false}}
 /* بصمة وقت الحفظ التلقائي في IndexedDB — عشان نقارنها بحفظ localStorage
    ونسترجع الأحدث، مش الأول اللي يلاقيه. */
 async function autoTs(){try{await migrate()}catch(e){}try{const r=await get("projects",AUTO());return (r&&+r.ts)||0}catch(e){return 0}}
 async function restoreAutoIDB(){try{await migrate()}catch(e){}const r=await get("projects",AUTO());if(!r||!(r.clips>0))return false;
 if((+r.ts||0)>=(window.__gobySessionStart||0))return false;
 /* بيرجّعه لوحده زي restoreAuto، مش بيسأل. السؤال في شريط تحت كان بيخلّي
    البرنامج يفتح على مشروع فاضي والمستخدم ما يخدش باله إن شغله مستني إجابة. */
 try{openRec(r,true).catch(e=>toast(e.message))}catch(e){return false}
 return true}
 // ---- جلب ميديا بالاسم من مخزن المشاريع (للمسار الاحتياطي للحفظ التلقائي) ----
 async function mediaByName(names){
  if(!names||!names.length)return 0;
  let blobs=[];try{blobs=await all("blobs")}catch(e){return 0}
  const out=[];
  for(const nm of names){
   const cands=blobs.filter(b=>b.name===nm).sort((a,b)=>(b.size||0)-(a.size||0));
   for(const e of cands){if(!e||!e.blob)continue;let m=null;
    try{m=await mkMedia({name:nm,kind:(e.blob.type||"").startsWith("video")?"video":"image",key:e.key},e.blob)}catch(x){m=null}
    if(m){out.push(m);break}}
  }
  if(!out.length)return 0;
  S.media=(S.media||[]).filter(m=>!names.includes(m.name)).concat(out);
  try{relink()}catch(e){}try{buildTL()}catch(e){}try{req()}catch(e){}
  return out.length;
 }
 // ---- ربط مع الاستيراد ----
 if(typeof importFiles==="function"){const _i=importFiles;importFiles=async function(files){const n0=S.media.length,fl=[...files];await _i.apply(this,arguments);
  for(let i=n0;i<S.media.length;i++){const m=S.media[i],f=fl.find(x=>x.name===m.name);if(f&&(m.kind==="audio"||m.kind==="image"))m.srcFile=f}
  S.dirty=true;try{if(PS.missing&&PS.missing.length){PS.missing=PS.missing.filter(n=>!S.media.some(m=>m.name===n))}}catch(e){}};window.importFiles=importFiles}
 // ---- واجهة ----
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 let panel=null;
 async function paint(){if(!panel)return;
  L=(await list()).filter(p=>p.id.startsWith("p:")).sort((a,b)=>b.ts-a.ts),B=(await list()).filter(p=>p.id.startsWith("bak:")).sort((a,b)=>b.ts-a.ts),A=await get("projects",AUTO());
  let est="";try{const e=await navigator.storage.estimate();est=" • مساحة مستخدمة "+(e.usage/1048576).toFixed(0)+" MB من "+(e.quota/1048576).toFixed(0)+" MB"}catch(e){}
  const row=(p,bak)=>`<div class="ds-row" style="display:flex;gap:6px;align-items:center;margin:6px 0">${p.th?`<img src="${p.th}" style="width:44px;border-radius:6px;background:#000">`:""}<div style="flex:1;min-width:0"><div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(bak?(p.label||p.name):p.name)}</div><div style="font-size:11px;color:var(--mu)">${new Date(p.ts).toLocaleString("ar-EG")} • ${p.clips||0} عنصر • ${(p.media||[]).length} ملف</div></div>
   <button class="ds-btn" data-o="${p.id}">${bak?"استرجاع":"فتح"}</button>${bak?"":`<button class="ds-btn" data-c="${p.id}">نسخ</button>`}<button class="ds-btn" data-d="${p.id}">حذف</button></div>`;
  const miss=(PS.missing||[]).filter(n=>!S.media.some(m=>m.name===n));
  panel.innerHTML=`<div class="ds-card" style="min-width:min(520px,92vw);max-height:80vh;overflow:auto"><div class="ds-hd"><b>المشاريع</b><button class="ds-btn" id="psX" style="margin-inline-start:auto">إغلاق</button></div>
  <p class="ds-note" style="margin:4px 0">كل المشاريع محفوظة على الجهاز ده بس (من غير حساب ولا سيرفر).${est}</p>
  <label class="ds-lab">اسم المشروع</label><input class="ds-in" id="psName" value="${esc(cur.name)}" placeholder="مثلا: حلقة 1">
  <div class="ds-acts"><button class="ds-btn" id="psSave">حفظ</button><button class="ds-btn" id="psSaveAs">حفظ باسم</button><button class="ds-btn pri" id="psNew">مشروع جديد</button><button class="ds-btn" id="psNew3D">مشروع 3D</button></div>
  ${miss.length?`<div class="ds-card" style="margin-top:8px"><b>ملفات مفقودة (${miss.length})</b><p class="ds-note">${miss.map(esc).join("، ")}</p><button class="ds-btn" id="psRelink">إعادة ربط (اختار الملفات بنفس الأسماء)</button></div>`:""}
  <div class="ds-acts"><button class="ds-btn" id="psExp">تصدير المشروع كملف</button><button class="ds-btn" id="psImp">استيراد ملف مشروع</button><input type="file" id="psImpF" accept=".gobymon" style="display:none"></div>
  <div style="margin:0 0 8px"><button class="ds-btn" id="psDemo" style="font-size:11px;padding:2px 8px;opacity:.75" title="يفتح المشروع التجريبي اللي بيشرح البرنامج">المشروع التجريبي</button></div>
  <label class="ds-lab" style="margin-top:8px">المشاريع الأخيرة</label>${L.length?L.map(p=>row(p,false)).join(""):'<p class="ds-note">لسه مفيش مشاريع محفوظة.</p>'}
  ${A&&A.clips>0?`<label class="ds-lab">الحفظ التلقائي</label>${row(Object.assign({},A,{name:"حفظ تلقائي"}),true)}`:""}
  <label class="ds-lab" style="margin-top:8px">نسخ احتياطية تلقائية (قبل الفتح / مشروع جديد / الكتابة فوق)</label>${B.length?B.map(p=>row(p,true)).join(""):'<p class="ds-note">مفيش نسخ بعد.</p>'}</div>`;
  const q=s=>panel.querySelector(s),nm=()=>q("#psName").value;
  const act=fn=>async e=>{try{await fn(e)}catch(x){toast(x.message||"فشلت العملية")}paint()};
  q("#psX").onclick=close;
  q("#psSave").onclick=act(async()=>{await save(nm());toast("اتحفظ «"+cur.name+"» بالميديا")});
  q("#psSaveAs").onclick=act(async()=>{await saveAs(nm());toast("اتحفظ باسم «"+cur.name+"»")});
  q("#psNew").onclick=act(async()=>{await newProject()});
 const n3=q("#psNew3D");if(n3)n3.onclick=act(async()=>{await newProject();setTimeout(()=>{try{window.start3DProject&&window.start3DProject()}catch(e){}},250)});
  const dm=q("#psDemo");if(dm)dm.onclick=act(async()=>{await newProject();try{if(typeof demo==="function")demo()}catch(e){}paint()});
  q("#psExp").onclick=act(async()=>{const n=nm().trim()||cur.name;if(!n)throw new Error("اكتب اسم للمشروع الأول");const r=await save(n);const b=await exportRec(r);dl(b,n.replace(/[\\/:*?"<>|]/g,"_")+".gobymon");toast("اتصدّر "+(b.size/1048576).toFixed(1)+" MB")});
  q("#psImp").onclick=()=>q("#psImpF").click();
  q("#psImpF").onchange=act(async e=>{const f=e.target.files[0];if(!f)return;const r=await importFile(f);toast("اتستورد «"+r.name+"» (اتضاف للمشاريع، افتحه من القائمة)")});
  const rl=q("#psRelink");if(rl)rl.onclick=()=>{const i=$("#file");if(i)i.click()};
  panel.querySelectorAll("[data-o]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.o);if(r)await openRec(r)}));
  panel.querySelectorAll("[data-c]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.c);if(!r)return;await put("projects",Object.assign({},r,{id:"p:"+uid(),name:r.name+" (نسخة)",ts:Date.now()}))}));
  panel.querySelectorAll("[data-d]").forEach(b=>b.onclick=act(async()=>{if(!confirm("حذف نهائي؟ (مشروع واحد بس)"))return;await del("projects",b.dataset.d);if(b.dataset.d===cur.id){cur.id=null}}))}
 function openPanel(){if(panel){close();return}panel=document.createElement("div");panel.id="psPanel";panel.style.cssText="position:fixed;inset:0;z-index:9000;background:#000a;display:flex;align-items:center;justify-content:center";
  panel.addEventListener("mousedown",e=>{if(e.target===panel)close()});document.body.appendChild(panel);paint()}
 function close(){if(panel){panel.remove();panel=null}}
 const top=document.getElementById("top"),bpf=document.getElementById("bPF");
 if(top&&bpf){const b=document.createElement("button");b.id="bProj";b.textContent="المشاريع";b.title="المشاريع (Ctrl+S للحفظ)";bpf.parentNode.insertBefore(b,bpf);b.onclick=openPanel}
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&(e.key==="s"||e.key==="S")){e.preventDefault();if(cur.name)save().then(()=>toast("اتحفظ «"+cur.name+"»")).catch(x=>toast(x.message));else openPanel()}},true);
 migrate();setInterval(()=>{if(S.dirty)autoSave()},30000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&S.dirty)autoSave()});
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
 /* الإقلاع: يفتح آخر مشروع اشتغل عليه المستخدم بدل ما يفضل على الديمو.
    القرار بالوقت: لو الحالة اللي اترجعت من الجلسة اللي فاتت أحدث من المشروع المحفوظ،
    بنسيبها هي (هي آخر شغل فعلاً)؛ غير كده بنفتح المشروع. */
 setTimeout(async function(){try{
  const id=(function(){try{return localStorage.getItem("gm_cur")}catch(e){return null}})();
  if(!id)return;
  const r=await get("projects",id);if(!r||!r.json)return;
  let cur=null;try{cur=JSON.parse(localStorage.getItem("montage-autosave")||"null")}catch(e){}
  const curTs=(cur&&+cur.ts)||0;
  if(cur&&!cur.demo&&curTs>(+r.ts||0))return;      /* فيه شغل أحدث على الشاشة — منلمسوش */
  await openRec(r,true);toast("اتفتح آخر مشروع: «"+(r.name||"")+"»");
 }catch(e){}},2600);
 window.PS={migrate,exportRec,importFile,cur,profiles,profId,save,saveAs,list,backup,openRec,newProject,autoSave,autoTs,restoreAutoIDB,missing:[],db,get,put,all,openPanel,storeMedia,mediaByName};
 addEventListener("load",()=>{try{MODS.register("pstore",{label:"المشاريع"})}catch(e){}})
})();
;
/* ==== vmask.js ==== */
/* vmask.js — عزل الشخص في الفيديو (ذكي، MediaPipe Selfie Segmenter محلي): بيحلل الكليب كل N ثانية على دقة منخفضة (proxy)
   ويخزّن قناع ثقة 0..255 لكل عينة، وأثناء المعاينة والتصدير بيعمل دمج زمني بين أقرب قناعين ويطبّقه كألفا ناعم على إطار الفيديو
   بدقته الأصلية (حد أقصى 1280). الكروما كي موجود أصلا في خصائص الكليب (P.key) ويشتغل بعد العزل. */
(function(){
 const VM={};let segP=null;
 const MPB=(window.MP_BASE||"./vendor/mp/");
 const AW=384;
 /* النموذج بيجي من mpLoad (mp.js) اللي بيجرّب مسارين للـwasm: ./vendor/mp و ./vendor/mp/wasm.
    قبل كده هنا كان بنا يبني الـFilesetResolver من MPB+"wasm" بس — والفولدر ده مش موجود في
    الشحنة الحالية (الملفات في vendor/mp مباشرة)، فالتحليل كان بيفشل دايمًا برسالة "undefined". */
 async function getSeg(){if(segP)return segP;
  segP=(async()=>{const r=await mpLoad();return r.seg})()
   .catch(e=>{segP=null;throw new Error("تعذر تحميل نموذج العزل: "+((e&&(e.message||e.type))||e||"خطأ غير معروف"))});return segP}
 const srcT=(c,lt)=>{const sp=c.p.speed||1;return c.p.rev?(c.p.in||0)+Math.max(0,c.dur-lt)*sp:lt*sp+(c.p.in||0)};
 async function seek(v,t){if(Math.abs(v.currentTime-t)<.001)return;await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;v.removeEventListener("seeked",f);r()}};v.addEventListener("seeked",f);v.currentTime=t;setTimeout(f,2000)})}
 async function analyze(c,o){o=o||{};
  if(!c||c.type!=="media"||!c.el)throw new Error("اختار كليب فيديو أو صورة");
  const seg=await getSeg(),isV=c.el.tagName==="VIDEO",step=o.step||.1;
  const W0=isV?c.el.videoWidth:(c.el.naturalWidth||c.el.width),H0=isV?c.el.videoHeight:(c.el.naturalHeight||c.el.height);
  if(!W0||!H0)throw new Error("الكليب مش جاهز");
  const w=Math.min(AW,W0),h=Math.max(2,Math.round(w*H0/W0)),cv=document.createElement("canvas");cv.width=w;cv.height=h;const g=cv.getContext("2d",{willReadFrequently:true});
  let v=null;if(isV){v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=c.el.src;
   await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(new Error("تعذر فتح الفيديو للتحليل"));setTimeout(()=>no(new Error("مهلة فتح الفيديو")),15000)})}
  const n=isV?Math.max(1,Math.floor(c.dur/step)+1):1,masks=[],t0=performance.now();
  for(let i=0;i<n;i++){const lt=Math.min(c.dur,i*step);
   if(isV)await seek(v,Math.min(Math.max(0,(v.duration||1e9)-.05),srcT(c,lt)));
   g.drawImage(isV?v:c.el,0,0,w,h);
   const res=seg.segment(cv),cm=res.confidenceMasks&&res.confidenceMasks[0];
   if(!cm){res.close&&res.close();throw new Error("النموذج ما رجّعش قناع")}
   const f=cm.getAsFloat32Array(),u=new Uint8Array(f.length);for(let k=0;k<f.length;k++){const x=f[k];u[k]=x<=0?0:x>=1?255:Math.round(x*255)}
   masks.push(u);res.close&&res.close();
   if(o.onp&&(i%3===0||i===n-1)){o.onp(i+1,n);await new Promise(r=>setTimeout(r,0))}}
  const sec=(performance.now()-t0)/1000;
  VM[c.id]={step,w,h,n,masks,sec,fps:n/sec};
  const p=c.vm=Object.assign({on:true,inv:false,lo:.3,hi:.7,feather:0,step},c.vm||{});p.on=true;p.n=n;p.sec=+sec.toFixed(2);
  return {n,sec,fps:n/sec,w,h}}
 // ---- رسم ----
 const AC=document.createElement("canvas"),MC=document.createElement("canvas"),last={};
 function alphaFor(c,lt,src){src=src||c;const d=VM[src.id],p=src.vm;if(!d)return null;
  const u=Math.max(0,Math.min(d.n-1,lt/d.step)),i0=Math.floor(u),i1=Math.min(d.n-1,i0+1),f=u-i0,key=[src.id,i0,i1,Math.round(f*20),p.lo,p.hi].join("|");
  if(last.key===key)return AC;
  if(AC.width!==d.w||AC.height!==d.h){AC.width=d.w;AC.height=d.h}
  const x=AC.getContext("2d"),img=x.createImageData(d.w,d.h),o=img.data,A=d.masks[i0],B=d.masks[i1],lo=p.lo,hi=Math.max(lo+.01,p.hi);
  for(let k=0;k<A.length;k++){const cf=(A[k]*(1-f)+B[k]*f)/255;let a=(cf-lo)/(hi-lo);a=a<=0?0:a>=1?1:a*a*(3-2*a);o[k*4]=255;o[k*4+1]=255;o[k*4+2]=255;o[k*4+3]=Math.round(a*255)}
  x.putImageData(img,0,0);last.key=key;return AC}
 function wrap(){if(typeof drawClipMB!=="function"||drawClipMB.__vm)return;const orig=drawClipMB;
  drawClipMB=function(ctx,c,t,w,h){
   const p=c.vm;if(!p||!p.on||c.type!=="media"||!c.el||!VM[c.id])return orig(ctx,c,t,w,h);
   const el=c.el,isV=el.tagName==="VIDEO",lt=t-c.start;
   const iw=isV?el.videoWidth:(el.naturalWidth||el.width),ih=isV?el.videoHeight:(el.naturalHeight||el.height);
   if(!iw||!ih)return orig(ctx,c,t,w,h);
   if(isV)try{syncVideo(el,c,lt)}catch(e){}
   const k=Math.min(1,1280/Math.max(iw,ih)),mw=Math.round(iw*k),mh=Math.round(ih*k);
   if(MC.width!==mw||MC.height!==mh){MC.width=mw;MC.height=mh}
   const g=MC.getContext("2d");g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation="source-over";g.filter="none";g.globalAlpha=1;g.clearRect(0,0,mw,mh);
   try{g.drawImage(el,0,0,mw,mh)}catch(e){return orig(ctx,c,t,w,h)}
   const A=alphaFor(c,lt);
   if(A){g.globalCompositeOperation=p.inv?"destination-out":"destination-in";g.imageSmoothingEnabled=true;g.imageSmoothingQuality="high";
    if(p.feather>0)g.filter="blur("+(p.feather*mw/100).toFixed(1)+"px)";g.drawImage(A,0,0,mw,mh);g.filter="none";g.globalCompositeOperation="source-over"}
   c.el=MC;try{return orig(ctx,c,t,w,h)}finally{c.el=el}};
  drawClipMB.__vm=1;window.drawClipMB=drawClipMB}
 // ---- واجهة ----
 function ui(){if(typeof insp!=="function"||insp.__vm)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="media"||!c.el||(S.msel||[]).length>1)return;const el=$("#insp");if(!el)return;
   const p=c.vm,has=!!(p&&VM[c.id]),isV=c.el.tagName==="VIDEO";
   const sl=(k,lab,mn,mx,st,v)=>`<label class="ds-lab">${lab} <b class="ds-slv" id="vmv_${k}">${(+v).toFixed(2)}</b></label><input type="range" data-vm="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`;
   const body=`<p class="ds-note" style="margin-top:0">عزل الشخص بنموذج محلي على دقة منخفضة (${AW}px) وبعدها بيتطبق كألفا ناعم على الدقة الأصلية، في المعاينة والتصدير.${isV?"":" (صورة: قناع واحد)"}</p>
    ${isV?`<label class="ds-lab">كثافة التحليل</label><select class="ds-in" id="vmStep"><option value=".2" ${(p&&p.step)===.2?"selected":""}>كل 0.2 ث (أسرع)</option><option value=".1" ${!p||p.step===.1||!p.step?"selected":""}>كل 0.1 ث</option><option value=".05" ${(p&&p.step)===.05?"selected":""}>كل 0.05 ث (أدق)</option></select>`:""}
    <div class="ds-acts"><button class="ds-btn" id="vmGo">${has?"إعادة التحليل":"تحليل وعزل الشخص"}</button>${has?`<button class="ds-btn" id="vmOff">${p.on?"إيقاف العزل":"تشغيل العزل"}</button><button class="ds-btn" id="vmDel">حذف</button>`:""}</div>
    <p class="ds-note" id="vmSt">${has?"محسوب: "+VM[c.id].n+" قناع في "+VM[c.id].sec.toFixed(1)+" ث ("+VM[c.id].fps.toFixed(1)+" عينة/ث)":(p&&p.n?"الأقنعة المحفوظة مش في الذاكرة بعد إعادة التحميل: اعمل تحليل تاني.":"")}</p>
    ${has?sl("lo","بداية الحافة",0,1,.01,p.lo)+sl("hi","نهاية الحافة",0,1,.01,p.hi)+sl("feather","ريشة (نعومة)",0,3,.1,p.feather)+`<label class="ds-lab"><input type="checkbox" id="vmInv" ${p.inv?"checked":""}> عكس (إزالة الشخص وإبقاء الخلفية)</label>`:""}`;
   el.insertAdjacentHTML("beforeend",DS.card({title:"عزل الشخص (ذكي)",badge:"PRO",body}));
   const rd=()=>{insp();req()};
   $("#vmGo").onclick=async()=>{const b=$("#vmGo"),st=$("#vmSt");b.disabled=true;try{snap();st.textContent="تحميل النموذج…";
     const st0=$("#vmStep");const r=await analyze(c,{step:st0?+st0.value:.1,onp:(i,n)=>{st.textContent="تحليل "+i+" / "+n}});
     toast("اتحلل "+r.n+" قناع بسرعة "+r.fps.toFixed(1)+" عينة/ث")}catch(e){toast("فشل العزل: "+e.message)}rd()};
   if(has){$("#vmOff").onclick=()=>{snap();p.on=!p.on;rd()};$("#vmDel").onclick=()=>{snap();delete VM[c.id];c.vm=null;rd()};
    el.querySelectorAll("[data-vm]").forEach(i=>{i.oninput=()=>{p[i.dataset.vm]=+i.value;$("#vmv_"+i.dataset.vm).textContent=(+i.value).toFixed(2);req()};i.onchange=()=>snap()});
    $("#vmInv").onchange=e=>{snap();p.inv=e.target.checked;req()}}});
  insp.__vm=1;window.insp=insp}
 // ---- حفظ القناع مع المشروع (PNG في قناة الألفا، فالحجم يفضل صغير) ----
 function dumpOne(d){
  if(!d||!d.masks||!d.masks.length)return null;
  const c2=document.createElement("canvas");c2.width=d.w;c2.height=d.h;
  const x=c2.getContext("2d");const img=x.createImageData(d.w,d.h);
  const out=[];
  for(const m of d.masks){
   for(let i=0;i<m.length;i++){const o=i*4;img.data[o]=255;img.data[o+1]=255;img.data[o+2]=255;img.data[o+3]=m[i]}
   x.putImageData(img,0,0);
   out.push(c2.toDataURL("image/png"));
  }
  return {step:d.step,w:d.w,h:d.h,n:d.n,sec:d.sec,masks:out};
 }
 function dumpAll(){
  const o={};
  for(const id in VM){try{const d=dumpOne(VM[id]);if(d)o[id]=d}catch(e){}}
  return Object.keys(o).length?o:null;
 }
 async function loadAll(obj){
  if(!obj)return 0;let n=0;
  for(const id in obj){
   const d=obj[id];if(!d||!d.masks||!d.masks.length)continue;
   const masks=[];
   for(const u of d.masks){
    const im=new Image();im.src=u;
    try{await im.decode()}catch(e){continue}
    const c2=document.createElement("canvas");c2.width=d.w;c2.height=d.h;
    const x=c2.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,d.w,d.h);
    const px=x.getImageData(0,0,d.w,d.h).data;
    const m=new Uint8Array(d.w*d.h);
    for(let i=0;i<m.length;i++)m[i]=px[i*4+3];
    masks.push(m);
   }
   if(masks.length){VM[id]={step:d.step,w:d.w,h:d.h,n:masks.length,masks,sec:d.sec||0};n++}
  }
  return n;
 }
 window.VMASK={analyze,VM,wrap,ui,getSeg,dumpAll,loadAll,dumpOne};
 try{wrap();ui();addEventListener("load",()=>{try{MODS.register("vmask",{label:"عزل الشخص بالفيديو"})}catch(e){console.error("vmask reg",e)}})}catch(e){console.error("vmask",e)}
})();
;
/* ==== cam3d.js ==== */
/* cam3d.js — كاميرا 3D حقيقية: مدار 360° حوالين نقطة، ميل، دوران (roll)، dolly، مجال رؤية (FOV)، وانتقال النقطة المستهدفة.
   الطبقات اللي عليها "3D" بتتحط على مستوى بعمق z وبتتسقط بمنظور حقيقي على WebGL مع اختبار عمق (depth test)،
   فالكاميرا تقدر تلف حواليها وترجع. الطبقات العادية (من غير 3D) والكاميرا 2D القديمة شغالين زي ما هم.
   كل خصائص الكاميرا ليها كي فريم وتخفيف (easing). مفيش حاجة هنا بتحتاج سيرفر أو مفتاح. */
const CAM3=(()=>{
 const R=Math.PI/180;
 const PR={az:["مدار أفقي °",-720,720,1,0],el:["ارتفاع °",-89,89,1,0],d:["المسافة (dolly) ×",.2,5,.01,1],roll:["ميل جانبي °",-180,180,1,0],fov:["مجال الرؤية °",15,120,1,50],tx:["هدف X",-1500,1500,1,0],ty:["هدف Y",-1500,1500,1,0],tz:["هدف Z",-2000,2000,1,0],dof:["عمق الميدان (قوة)",0,1,.01,0],dofF:["مسافة التركيز Z",-2000,2000,10,0],focal:["عدسة — بُعد بؤري (مم)",12,200,1,35],fnum:["فتحة العدسة f/",1,22,.1,4],mblur:["موشن بلور كاميرا (قوة)",0,1,.01,0],proj:["إسقاط كاميرا (ثبات المقاس)",0,1,1,0]};
 const def=()=>{const o={on:false};for(const k in PR)o[k]=PR[k][4];return o};
 /* كاميرا خاصة بالكليب المحدد. وقت الرسم بنمرر كاميرا الكليب اللي بيترسم عبر __CAM3OVR،
    عشان كاميرا كليب ما تتسرّبش لكليب تاني. وقت التعديل (واجهة) بنستخدم الكليب المحدد. */
 const OVR=()=>window.__CAM3OVR||null;
 const clipMode=()=>{try{const m=S.camMode;if(m)return m==="clip";return !((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length)||(S.cam3&&S.cam3.on))}catch(e){return true}};
 const ownClip=()=>{try{
  const c=(typeof sel==="function")?sel():null;
  if(!c||c.type==="audio")return null;
  return c;
 }catch(e){return null}};
 const st=()=>{const o=OVR();if(o)return o.cam;const c=ownClip();if(c)return c.cam3||(c.cam3=def());return S.cam3||(S.cam3=def())};
 const KS=()=>{const o=OVR();if(o)return o.k||[];const c=ownClip();if(c)return c.camK3||(c.camK3=[]);return S.camK3||(S.camK3=[])};
 let ease="ease";
 const EZ=k=>((typeof EASE!=="undefined"&&EASE[k])||[0,u=>u])[1];
 /* كل قيمة كاميرا لازم تبقى رقم. مشروع محفوظ من نسخة قديمة (أو كاميرا ناقصة خاصية)
    كانت بتخلّي القيمة undefined، فالمصفوفة تطلع NaN والكادر يبقى أسود بالكامل.
    هنا أي قيمة ناقصة أو مش رقم بترجع لقيمتها الافتراضية. */
 const DEF0=def();
 const san=(src,out)=>{out=out||{};for(const p in PR){const v=src?src[p]:undefined;out[p]=(v==null||!isFinite(+v))?DEF0[p]:+v}return out};
 function at(t){const b=st(),k=KS();const o=san(b);if(!k.length)return o;
  const s=k.slice().sort((a,c)=>a.t-c.t);
  if(t<=s[0].t)return san(s[0].v,o);const L=s[s.length-1];if(t>=L.t)return san(L.v,o);
  for(let i=0;i<s.length-1;i++){const a=s[i],c=s[i+1];if(t>=a.t&&t<=c.t){const u=EZ(a.e)((t-a.t)/Math.max(1e-6,c.t-a.t));const va=san(a.v),vb=san(c.v);for(const p in PR)o[p]=va[p]+(vb[p]-va[p])*u;return o}}
  return san(L.v,o)}
 const on=()=>{const o=OVR();if(o)return !!(o.cam&&o.cam.on);const c=ownClip();return !!((c&&c.cam3&&c.cam3.on)||(S.cam3&&S.cam3.on))};
 // ---- رياضيات ----
 const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
 const nrm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]};
 const crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function viewProj(cm,w,h){const d0=(h/2)/Math.tan(cm.fov*R/2),D=d0*cm.d,el=Math.max(-89,Math.min(89,cm.el))*R,az=cm.az*R;
  const T=[cm.tx,cm.ty,cm.tz],E=[T[0]+D*Math.sin(az)*Math.cos(el),T[1]+D*Math.sin(el),T[2]+D*Math.cos(az)*Math.cos(el)];
  const f=nrm([T[0]-E[0],T[1]-E[1],T[2]-E[2]]);let r=nrm(crs(f,[0,1,0]));let u=crs(r,f);
  const cr=Math.cos(cm.roll*R),sr=Math.sin(cm.roll*R);const r2=[r[0]*cr+u[0]*sr,r[1]*cr+u[1]*sr,r[2]*cr+u[2]*sr],u2=[-r[0]*sr+u[0]*cr,-r[1]*sr+u[1]*cr,-r[2]*sr+u[2]*cr];
  const V=new Float32Array([r2[0],u2[0],-f[0],0, r2[1],u2[1],-f[1],0, r2[2],u2[2],-f[2],0, -(r2[0]*E[0]+r2[1]*E[1]+r2[2]*E[2]),-(u2[0]*E[0]+u2[1]*E[1]+u2[2]*E[2]),(f[0]*E[0]+f[1]*E[1]+f[2]*E[2]),1]);
  const n=d0*.04,fa=d0*40,t=1/Math.tan(cm.fov*R/2),a=w/h;
  const P=new Float32Array([t/a,0,0,0, 0,t,0,0, 0,0,(fa+n)/(n-fa),-1, 0,0,2*fa*n/(n-fa),0]);
  return{VP:mul(P,V),V,E}}
 function model(w,h,z,rx,ry,tx,ty){const cx=Math.cos(rx*R),sx=Math.sin(rx*R),cy=Math.cos(ry*R),sy=Math.sin(ry*R);
  // M = T(z) * Ry * Rx * S(w,h)
  const Rx=[1,0,0,0, 0,cx,sx,0, 0,-sx,cx,0, 0,0,0,1],Ry=[cy,0,-sy,0, 0,1,0,0, sy,0,cy,0, 0,0,0,1];
  const Sc=[w,0,0,0, 0,h,0,0, 0,0,1,0, 0,0,0,1],Tm=[1,0,0,0, 0,1,0,0, 0,0,1,0, +(tx||0),+(ty||0),z,1];
  return mul(new Float32Array(Tm),mul(new Float32Array(Ry),mul(new Float32Array(Rx),new Float32Array(Sc))))}
 // ---- WebGL ----
 let G=null,tried=false;
 function init(){if(G||tried)return G;tried=true;
  try{const c=document.createElement("canvas"),gl=c.getContext("webgl",{premultipliedAlpha:true,alpha:true,antialias:true,preserveDrawingBuffer:false});if(!gl)return null;
   const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x};
   const p=gl.createProgram();gl.attachShader(p,mk(gl.VERTEX_SHADER,"attribute vec2 p;uniform mat4 m;varying vec2 uv;void main(){uv=vec2(p.x+.5,.5-p.y);gl_Position=m*vec4(p,0.,1.);}"));
   gl.attachShader(p,mk(gl.FRAGMENT_SHADER,"precision mediump float;varying vec2 uv;uniform sampler2D t;uniform float a;uniform float fl;void main(){vec2 q=uv;if(fl>0.5)q.x=1.0-q.x;vec4 c=texture2D(t,q)*a;if(c.a<.003)discard;gl_FragColor=c;}"));
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error("link");
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,.5,-.5,-.5,.5,.5,.5]),gl.STATIC_DRAW);
   G={c,gl,p,b,m:gl.getUniformLocation(p,"m"),a:gl.getUniformLocation(p,"a"),fl:gl.getUniformLocation(p,"fl"),tex:[],lay:[],loc:gl.getAttribLocation(p,"p")}}catch(e){console.error("cam3d gl",e);G=null}
  return G}
 const frag=(c,t)=>c.kf?Object.assign({},c.p,kfP(c,t-c.start)):c.p;
 function strip(c){const k=c.kf?Object.assign({},c.kf):null;if(k){delete k.rx;delete k.ry;delete k.z3}const p=Object.assign({},c.p,{rx:0,ry:0});return Object.assign({},c,{p,kf:k&&Object.keys(k).length?k:null})}
 // بترسم فريم 3D واحد على كانفس WebGL وبترجّع الكانفس (أو null لو WebGL مش متاح)
 let MBA=null;
 function drawGL(ctx,list,t,w,h){const g=init();if(!g)return null;const gl=g.gl,cw=ctx.canvas.width,ch=ctx.canvas.height;
  if(g.c.width!==cw||g.c.height!==ch){g.c.width=cw;g.c.height=ch}
  const cm=at(t),vp=viewProj(cm,w,h),nT=S.tracks.length;
  /* عمق الميدان (اختياري): الطبقات البعيدة عن مستوى التركيز بتتبلور، والقريبة منه بتفضل حادة.
     لما القوة = 0 مفيش أي فلتر خالص، فالسلوك القديم ما بيتغيرش ولا بيتحسب أي حاجة زيادة. */
  const dof=Math.max(0,Math.min(1,+cm.dof||0)),fz=+cm.dofF||0;
  /* عدسة: البُعد البؤري الأطول والفتحة الأوسع = عمق ميدان أقل وبلور أقوى (اتجاه فيزيائي صحيح).
     التأثير هنا على عمق الميدان بس؛ الكادر نفسه بيتحكم فيه مجال الرؤية fov. */
  const lensK=Math.max(.2,Math.min(4,(+cm.focal||35)/50)), apK=Math.max(.25,Math.min(4,4/Math.max(1,+cm.fnum||4)));
  /* إسقاط كاميرا (اختياري): الطبقة اللي على عمق بتتكبر بمقدار قسمة المنظور بالظبط،
     فمقاسها على الشاشة بيفضل زي ما هو وهي على عمقها. ده اللي بيخلي تفكيك الصورة
     لطبقات عمق يبان عمق حقيقي بدل ما يبان كل عنصر صغر/كبر لوحده. */
  const proj=(+cm.proj||0)>=.5;
  const scrW=M=>{const a=mul(vp.VP,M);
   const pj=(x,y)=>{const Wp=a[3]*x+a[7]*y+a[15];if(!isFinite(Wp)||Math.abs(Wp)<1e-6)return null;return[(a[0]*x+a[4]*y+a[12])/Wp,(a[1]*x+a[5]*y+a[13])/Wp]};
   const p1=pj(-.5,-.5),p2=pj(.5,-.5);return (p1&&p2)?Math.hypot(p2[0]-p1[0],p2[1]-p1[1]):0};
  const items=list.map((c,i)=>{const P=frag(c,t),tr=S.tracks.find(x=>x.id===c.track),ti=Math.max(0,S.tracks.indexOf(tr)),z=(P.z3||0)+(nT-ti)*.02;
   /* مقاس وموضع كل طبقة في العالم: sc3 (مقاس) وx3/y3 (إزاحة أفقية/رأسية بوحدات الكادر) */
   const sc3=(P.sc3==null||!isFinite(+P.sc3)||+P.sc3<=0)?1:+P.sc3, x3=+(P.x3||0), y3=+(P.y3||0);
   let M=model(w*sc3,h*sc3,z,P.rx||0,P.ry||0,x3,y3);
   if(proj&&Math.abs(z)>1){const r0=scrW(model(w*sc3,h*sc3,0,P.rx||0,P.ry||0,x3,y3)),r1=scrW(M);
    if(r1>1e-4&&r0>1e-4){const k=Math.max(.05,Math.min(20,r0/r1));M=model(w*k*sc3,h*k*sc3,z,P.rx||0,P.ry||0,x3,y3)}}
   const mv=mul(vp.V,M),depth=mv[14];return{c,M,depth,op:tr&&tr.op!==undefined?tr.op:1}}).sort((a,b)=>a.depth-b.depth);
  gl.viewport(0,0,cw,ch);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(g.p);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,g.b);gl.enableVertexAttribArray(g.loc);gl.vertexAttribPointer(g.loc,2,gl.FLOAT,false,0,0);
  items.forEach((it,i)=>{let lc=g.lay[i];if(!lc)lc=g.lay[i]=document.createElement("canvas");if(lc.width!==cw||lc.height!==ch){lc.width=cw;lc.height=ch}
   const x=lc.getContext("2d");x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cw,ch);x.setTransform(cw/w,0,0,cw/w,0,0);
   if(dof>0){const bz=Math.abs((it.c.p&&+it.c.p.z3||0)-fz),kk=Math.min(1,bz/900),px=dof*kk*16*lensK*apK;x.filter=px>0.35?"blur("+px.toFixed(1)+"px)":"none"}
   /* سرعة كل طبقة لوحدها (اختياري): انزلاق بسرعة بكسل/ثانية لكل طبقة، فكل عمق
      يتحرك بمعدله هو جنب حركة الكاميرا. صفر = مفيش أي تغيير في الرسم. */
   const sp=+((it.c.p&&it.c.p.dspd)||0),spy=+((it.c.p&&it.c.p.dspdy)||0);
   try{if(sp||spy){const dt=t-(it.c.start||0);x.save();x.translate(sp*dt,spy*dt);drawClipMB(x,strip(it.c),t,w,h);x.restore()}
   else drawClipMB(x,strip(it.c),t,w,h)}catch(e){console.error("cam3d layer",e)}
   if(dof>0)x.filter="none";
   let tx=g.tex[i];if(!tx){tx=g.tex[i]=gl.createTexture()}gl.bindTexture(gl.TEXTURE_2D,tx);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lc);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   /* لو الطبقة ظهرها للكاميرا (مدار أكتر من 90°) بنعكس الإحداثي الأفقي في الشيدر،
      فالنص يتقري صح من الضهر بدل ما يطلع مقلوب — ده اللي بيحصل في مدار 360°. */
   {const M=it.M;const nx=M[8],ny=M[9],nz=M[10],cx=M[12],cy=M[13],cz=M[14];
    const E=vp.E||[0,0,0];const facing=nx*(E[0]-cx)+ny*(E[1]-cy)+nz*(E[2]-cz);
    gl.uniform1f(g.fl,facing<0?1:0)}
   gl.uniformMatrix4fv(g.m,false,mul(vp.VP,it.M));gl.uniform1f(g.a,it.op);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)});
  return g.c}
 /* موشن بلور كاميرا (اختياري): بيتحسب من سرعة الكاميرا نفسها على مدى الغالق،
    فالكاميرا الثابتة = مفيش بلور خالص مهما كانت القوة. بنجمع ٦ فريمات فرعية على
    كانفس تراكم ونعرضهم مرة واحدة. لما القوة = 0 بنرسم فريم واحد زي الأول بالظبط
    (نفس المسار القديم، مفيش أي حساب ولا حمل إضافي). */
 function render(ctx,list,t,w,h){
  const mb=Math.max(0,Math.min(1,+at(t).mblur||0));
  const cw=ctx.canvas.width,ch=ctx.canvas.height;
  if(mb<=0){const c=drawGL(ctx,list,t,w,h);if(!c)return false;
   ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(c,0,0,cw,ch);ctx.restore();return true}
  const N=4,shut=mb*.09;
  if(!MBA||MBA.width!==cw||MBA.height!==ch){MBA=document.createElement("canvas");MBA.width=cw;MBA.height=ch}
  /* الجمع بـ lighter مش source-over: كل فريم فرعي بيضيف ألفا 1/N فالنتيجة ألفا 1 بالظبط
     ومتوسط حقيقي للفريمات. لو جمعنا بـ source-over الطبقات بتبقى شفافة جزئيًا (غلط). */
  const ax=MBA.getContext("2d");ax.setTransform(1,0,0,1,0,0);ax.globalCompositeOperation="source-over";ax.clearRect(0,0,cw,ch);
  ax.globalCompositeOperation="lighter";ax.globalAlpha=1/N;
  for(let k=0;k<N;k++){const c=drawGL(ctx,list,t+((k/(N-1))-.5)*shut,w,h);if(!c)return false;ax.drawImage(c,0,0,cw,ch)}
  ax.globalAlpha=1;ax.globalCompositeOperation="source-over";
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(MBA,0,0,cw,ch);ctx.restore();return true}
 // ---- تحكم ----
 /* الكاميرا مالهاش تأثير غير على طبقات معلّمة 3D. لو مفيش ولا طبقة 3D، بنحوّل الطبقات المرئية (ميديا/نص/عناصر) لـ3D بعمق 0 عشان أي إعداد يبان فورًا. */
 function ensure3D(quiet){try{
  /* كل طبقة لسه مالهاش قرار 3D بتتعلّم 3D — مش بنقف عند أول طبقة معلّمة،
     وإلا أي فيديو يتضاف بعد ما الكاميرا اتشغّلت يفضل بره الكاميرا */
  const vis=S.clips.filter(c=>(c.type==="media"||c.type==="text"||c.type==="shape")&&!(c.p&&c.p.d3!==undefined));
  if(!vis.length)return;
  try{snap()}catch(e){}
  vis.forEach(c=>{c.p=c.p||{};c.p.d3=true;if(c.p.z3===undefined)c.p.z3=0});
  if(!quiet)try{toast("حوّلت "+vis.length+" طبقة لـ3D عشان الكاميرا تأثّر عليها")}catch(e){}
 }catch(e){}}
 function setVal(k,v){ensure3D();const b=st(),ks=KS();v=Math.max(PR[k][1]*(k==="az"?1:1),Math.min(PR[k][2],v));
  if(ks.length){const cur=at(S.t),o=ks.find(a=>Math.abs(a.t-S.t)<.04);if(o)o.v[k]=v;else{const nv=Object.assign({},cur);nv[k]=v;ks.push({t:+(S.t||0).toFixed(3),v:nv,e:ease});ks.sort((a,c)=>a.t-c.t)}}else b[k]=v;
  try{if(typeof _rSig!=="undefined")_rSig=""}catch(e){}
  req()}
 function kfAdd(){const cur=at(S.t),ks=KS(),i=ks.findIndex(a=>Math.abs(a.t-S.t)<.04);const o={t:+(S.t||0).toFixed(3),v:Object.assign({},cur),e:ease};if(i>=0)ks[i]=o;else ks.push(o);ks.sort((a,c)=>a.t-c.t);req();paint();toast("كيفريم كاميرا 3D عند "+S.t.toFixed(2)+" ث")}
 function kfDel(){const ks=KS();let bi=-1,bd=9;ks.forEach((a,i)=>{const d=Math.abs(a.t-S.t);if(d<bd){bd=d;bi=i}});if(bi<0||bd>.35)return toast("مفيش كيفريم 3D قريب من المؤشر");ks.splice(bi,1);req();paint()}
 function orbit360(){const b=st();b.on=true;
  /* من غير كده الطبقات مش معلّمة 3D، والفلتر في draw() بيتخطاها فالكاميرا تتسجل من غير أثر */
  ensure3D();const base=at(S.t);
  const kf=[{t:0,v:Object.assign({},base,{az:0}),e:"lin"},{t:+(S.dur).toFixed(3),v:Object.assign({},base,{az:360}),e:"lin"}];
  const c=ownClip();if(c){c.camK3=kf}else{S.camK3=kf}
  req();paint();toast("مدار 360° كامل: بيبدأ ويرجع لنفس الزاوية")}

 /* ---- توحيد مكان الإعدادات: أي لوحة بتقعد في نفس مكان لوحة الخصائص وبنفس شكلها ---- */
 function dockPanel(el){
  if(!el)return;
  const ins=document.getElementById("insp");
  let r=null;
  if(ins){const st=getComputedStyle(ins);if(st.display!=="none"&&ins.offsetParent!==null)r=ins.getBoundingClientRect()}
  const mob=window.innerWidth<=820;
  const bar=document.querySelector("#tlbar")||document.querySelector(".tlbar");
  let bh=0;try{bh=(bar&&bar.getBoundingClientRect().height)||0}catch(e){}
  el.style.position="fixed";
  el.style.direction="rtl";
  el.style.display="flex";el.style.flexDirection="column";
  el.style.boxSizing="border-box";
  el.style.overflow="auto";el.style.webkitOverflowScrolling="touch";
  el.style.background="var(--p1,#141a2b)";
  el.style.border="1px solid var(--ln,#ffffff22)";
  el.style.borderRadius=mob?"14px 14px 0 0":"12px";
  el.style.padding="8px";
  el.style.boxShadow="0 12px 26px #000a";
  el.style.zIndex="86";
  if(r){
   el.style.left=Math.round(r.left)+"px";el.style.top=Math.round(r.top)+"px";
   el.style.right="auto";el.style.bottom="auto";
   el.style.width=Math.round(r.width)+"px";el.style.height=Math.round(r.height)+"px";
   el.style.maxHeight="none";
  }else{
   el.style.left="12px";el.style.right="12px";el.style.width="auto";
   el.style.bottom="0px";
   el.style.top="auto";
   el.style.height="auto";
   el.style.maxHeight=Math.round(window.innerHeight*0.45)+"px";
   el.style.borderRadius="0";
  }
 }
 try{window.DOCK=dockPanel}catch(e){}

 // ---- واجهة ----
 let P=null,mouse=false,painted="";
 const signature=(b,cm,ks)=>JSON.stringify([clipMode(),ownClip()?.id,!!b.on,mouse,ks.length,cm]);
 function paint(){if(!P)return;dockPanel(P);const b=st(),cm=at(S.t),ks=KS();
  painted=signature(b,cm,ks);
  const row=k=>`<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:5px"><span>${PR[k][0]}</span><b id="c3v_${k}" style="direction:ltr">${(+cm[k]).toFixed(k==="d"?2:0)}</b></label><div style="display:grid;grid-template-columns:minmax(50px,1fr) auto auto;align-items:center;gap:3px"><input type="range" data-c3="${k}" min="${PR[k][1]}" max="${PR[k][2]}" step="${PR[k][3]}" value="${cm[k]}" style="width:100%;max-width:100%"></div>`;
  P.innerHTML=`<div id="cam3Hdr" style="display:flex;align-items:center;gap:6px"><b style="font-size:13px;color:#fff">كاميرا 3D</b><span style="flex:1"></span><span style="font-size:10px;color:#8b9bb8">${ks.length} كيفريم</span><button class="ds-btn" id="c3x" style="min-width:32px;min-height:32px;padding:0 8px">×</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3clip" style="flex:1;${clipMode()?'border-color:#4ade80;background:#0b2a1c;':''}font-size:10.5px">كاميرا الكليب</button><button class="ds-btn" id="c3proj" style="flex:1;${clipMode()?'':'border-color:#f59e0b;background:#2a1c07;'}font-size:10.5px">طبّق على المشروع كله</button></div>
  <label style="font-size:11px;color:#cbd6ea;display:block;margin-top:3px"><input type="checkbox" id="c3on" ${b.on?"checked":""}> تفعيل (الطبقات اللي عليها 3D بتدور حواليها)</label>
  <label style="font-size:11px;color:#cbd6ea;display:block;margin-top:3px"><input type="checkbox" id="c3ms" ${mouse?"checked":""}> تحكم بالماوس (سحب = مدار، Shift+سحب = تحريك، عجلة = قرب/بعد)</label>
  ${Object.keys(PR).map(row).join("")}
  <div style="display:flex;gap:6px;margin-top:8px"><select id="c3e" class="ds-in" style="flex:1">${Object.keys(EASE).map(k=>`<option value="${k}" ${k===ease?"selected":""}>${EASE[k][0]}</option>`).join("")}</select><button class="ds-btn" id="c3k">+ كيفريم</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3d" style="flex:1">حذف كيفريم</button><button class="ds-btn" id="c3c" style="flex:1">مسح الكل</button></div>
  <div style="display:flex;gap:6px;margin-top:6px"><button class="ds-btn" id="c3o" style="flex:1">مدار 360° كامل</button><button class="ds-btn" id="c3r" style="flex:1">إعادة ضبط</button></div>`;
  const q=s=>P.querySelector(s);
  const c3x=q("#c3x");if(c3x)c3x.onclick=()=>{P.style.display="none"};
  q("#c3on").onchange=e=>{snap&&0;b.on=e.target.checked;if(b.on)ensure3D();req()};
  q("#c3ms").onchange=e=>{mouse=e.target.checked};
  const clipB=q("#c3clip");if(clipB)clipB.onclick=()=>{S.camMode="clip";req();paint();toast("كاميرا 3D بقت للكليب المحدد")};
  const projB=q("#c3proj");if(projB)projB.onclick=()=>{const c=(typeof sel==="function")?sel():null;
   if(!c||c.type==="audio"){toast("اختار كليب الأول");return}
   S.cam3=Object.assign(def(),c.cam3||{},{});S.camK3=(c.camK3||[]).map(k=>({t:k.t,v:Object.assign({},k.v),e:k.e}));
   S.camMode="project";delete c.cam3Own;req();paint();toast("كاميرا 3D بقت للمشروع كله")};
  P.querySelectorAll("[data-c3]").forEach(i=>{i.oninput=()=>{setVal(i.dataset.c3,+i.value);const v=q("#c3v_"+i.dataset.c3);if(v)v.textContent=(+i.value).toFixed(i.dataset.c3==="d"?2:0)}});
  q("#c3e").onchange=e=>{ease=e.target.value};q("#c3k").onclick=kfAdd;q("#c3d").onclick=kfDel;
  q("#c3c").onclick=()=>{const c=ownClip();if(c){c.camK3=[]}else{S.camK3=[]}req();paint()};q("#c3o").onclick=orbit360;
  q("#c3r").onclick=()=>{const c=ownClip();if(c){c.cam3=Object.assign(def(),{on:b.on});c.camK3=[]}else{S.cam3=Object.assign(def(),{on:b.on});S.camK3=[]}req();paint()}}
 function mount(){if(document.getElementById("cam3P"))return;
  P=document.createElement("div");P.id="cam3P";P.style.cssText="position:fixed;left:228px;bottom:56px;z-index:40;width:250px;max-height:72vh;overflow:auto;padding:8px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";document.body.appendChild(P);
  /* index.html فيه زرار #bCam3 أصلًا بينادي openCam3؛ إنشاء واحد تاني بنفس المعرّف
     كان بيخلّي الضغط عليه غير مضمون. بنعيد استخدام الموجود بدل ما نكرّره. */
  const b=document.getElementById("bCam3")||document.createElement("button");
  if(!b.id){b.id="bCam3";b.textContent="3D";b.title="كاميرا 3D (مدار 360°)";b.style.cssText="height:30px;min-width:44px;padding:0 10px;border-radius:9px;border:1px solid #ffffff26;background:#101522;color:#cfe;font-weight:700;font-size:11px;cursor:pointer;margin-inline-start:6px;flex:0 0 auto";
  if(!b.dataset.c3wired){b.dataset.c3wired="1";b.onclick=()=>{const open=P.style.display==="none";
   if(open){const pn=document.getElementById("cam3pP");if(pn)pn.style.display="none";dockPanel(P)}
   else{P.style.display="none"}paint()}}
  if(!b.isConnected){const host=document.getElementById("bQ");if(host&&host.parentNode)host.parentNode.insertBefore(b,host.nextSibling);else document.body.appendChild(b)}}
  const b3=document.createElement("button");b3.id="bNew3D";b3.textContent="مشروع 3D";b3.title="ابدأ مشروع بكاميرا 3D شغالة وعنصر على مستوى عمق";
  b3.style.cssText="position:fixed;left:110px;bottom:12px;z-index:41;height:34px;padding:0 12px;border-radius:11px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-weight:700;font-size:12px;cursor:pointer";
  b3.onclick=()=>start3D();document.body.appendChild(b3);
  setInterval(()=>{if(P.style.display!=="none"&&!P.contains(document.activeElement)&&!P.matches(":hover")&&painted!==signature(st(),at(S.t),KS()))paint()},500);
  /* ---- تحكم كاميرا باللمس: سحب = مدار، إصبعين = زوم، سحب بثلاثة؟ لأ: التحريك من المسارات ---- */
 try{
  if(!document.getElementById("cam3MobCss")){
   const stl=document.createElement("style");stl.id="cam3MobCss";
   stl.textContent=`@media (max-width:820px){
     #cam3P,#cam3pP{padding:10px!important;-webkit-overflow-scrolling:touch}
     #cam3P input[type=range],#cam3pP input[type=range]{height:26px}
     #cam3pP .ds-btn{font-size:12px!important;padding:8px 4px!important;min-height:34px}
     #cam3P .ds-btn{min-height:36px}
     #cam3Hdr,#cpHdr{position:sticky;top:-10px;z-index:2}
   }`;
   document.head.appendChild(stl);
  }
 }catch(e){}
 {const pts=new Map();
  const cam=()=>at(S.t);
  const dragTo=(k,delta)=>{setVal(k,delta)};
  cv.addEventListener("pointerdown",e=>{
   if(!on())return;
   if(e.pointerType==="mouse"&&!mouse)return;
   e.stopImmediatePropagation();e.preventDefault();
   try{cv.setPointerCapture(e.pointerId)}catch(_){}
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size===1){const c0=cam();cv.__c0={az:c0.az,el:c0.el,tx:c0.tx,ty:c0.ty,d:c0.d,x:e.clientX,y:e.clientY}}
   else if(pts.size===2){const a=[...pts.values()];cv.__pinch={d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y),d0:cam().d}}
  },true);
  cv.addEventListener("pointermove",e=>{
   if(!pts.has(e.pointerId))return;
   e.stopImmediatePropagation();e.preventDefault();
   pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pts.size>=2&&cv.__pinch){
    const a=[...pts.values()];const d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
    setVal("d",Math.max(.2,Math.min(5,cv.__pinch.d0*(cv.__pinch.d/Math.max(1,d)))));
    return;
   }
   const c0=cv.__c0;if(!c0)return;
   const r=cv.getBoundingClientRect();
   const dx=e.clientX-c0.x,dy=e.clientY-c0.y;
   if(e.shiftKey||e.button===2){const k=S.h/r.height*c0.d;setVal("tx",c0.tx-dx*k);setVal("ty",c0.ty+dy*k)}
   else{setVal("az",c0.az-dx*.4);setVal("el",c0.el+dy*.4)}
  },true);
  const endP=e=>{pts.delete(e.pointerId);if(pts.size<2)cv.__pinch=null;if(!pts.size){cv.__c0=null;paint()}};
  cv.addEventListener("pointerup",endP,true);
  cv.addEventListener("pointercancel",endP,true);
 }
 cv.addEventListener("wheel",e=>{if(!mouse||!on())return;e.preventDefault();const c0=at(S.t);setVal("d",c0.d*(e.deltaY>0?1.08:.925));paint()},{passive:false,capture:true})}
 // ---- كارت 3D في خصائص الطبقة ----
 function inspHook(){if(typeof insp!=="function"||insp.__c3)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type==="audio"||c.type==="fx"||(S.msel||[]).length>1)return;const el=$("#insp");if(!el)return;
   const body=`<label class="ds-lab"><input type="checkbox" id="c3L" ${c.p.d3?"checked":""}> طبقة 3D (بتتحط على مستوى بعمق Z وبتتأثر بالكاميرا 3D)</label>`+
    (c.p.d3?`<p class="ds-note">العمق (Z) والميل X/Y عليهم كي فريم من كارت الكي فريم. تفعيل الكاميرا 3D من زر 3D أسفل الشمال. لو الكاميرا 3D مقفولة الطبقة بتتعرض عادي.</p>`:"");
   el.insertAdjacentHTML("beforeend",DS.card({title:"3D",body}));
   $("#c3L").onchange=e=>{snap();c.p.d3=e.target.checked;if(c.p.d3&&c.p.z3===undefined)c.p.z3=0;insp();req()}});
  insp.__c3=1;window.insp=insp}
 try{if(typeof KFP!=="undefined"&&!KFP.z3)KFP.z3=["عمق Z (3D)",-2000,2000,1,0]}catch(e){}
 try{inspHook()}catch(e){console.error("cam3d insp",e)}
 addEventListener("load",()=>{try{MODS.register("cam3d",{label:"كاميرا 3D"})}catch(e){}});
 setTimeout(mount,600);
 /* ===== مشروع 3D بضغطة: خلفية + عنصر على مستوى 3D + كاميرا شغالة + اللوحة مفتوحة ===== */
 function start3D(){
  const nid=()=>"c"+Math.random().toString(36).slice(2,9);
  try{
   const dur=Math.max(6,+S.dur||6);
   const vt=S.tracks.find(t=>t.k!=="audio")||S.tracks[0];
   const tid=vt&&vt.id;
   if(!S.clips.some(c=>c.type==="bg"))S.clips.push({id:(typeof uid==="function"?uid():nid()),type:"bg",track:tid,start:0,dur:dur,kind:"grad",pal:0,p:{}});
   S.clips.push({id:(typeof uid==="function"?uid():nid()),type:"text",track:tid,start:0,dur:dur,
    p:{txt:"نص 3D",size:170,col:"#ffffff",x:.5,y:.5,d3:true,z3:-150}});
  }catch(e){try{console.error("start3D clips",e)}catch(_){}}
  try{ if(typeof buildTL==="function")buildTL() }catch(e){}
  try{ if(typeof req==="function")req() }catch(e){}
  try{ if(typeof paint==="function")paint() }catch(e){}
  try{ if(typeof insp==="function")insp() }catch(e){}
  try{ S.cam3=Object.assign(def(),{on:true,az:-18,el:8,d:5.2}); S.camK3=[]; S.t=0 }catch(e){try{console.error("start3D cam",e)}catch(_){}}
  try{ if(P){P.style.display="";dockPanel(P)} }catch(e){}
  try{ if(typeof req==="function")req(); if(typeof paint==="function")paint() }catch(e){}
  try{ if(typeof toast==="function")toast("مشروع 3D: اسحب في المعاينة تلف بالكاميرا · Shift+سحب تحرّك · العجلة تقرّب") }catch(e){}
  return true;
 }
 window.start3DProject=start3D;
 return{at,on,render,setVal,kfAdd,kfDel,orbit360,def,PR,viewProj,model,mul,paint,state:st,keys:KS,isMouse:()=>mouse,ensure3D}
})();
window.CAM3=CAM3;
;
/* ==== cam3presets.js ==== */
/* ==========================================================
   cam3presets.js — مكتبة حركات كاميرا 3D (٥٦ بريسيت) + اقتراحات من المشهد نفسه
   كل بريسيت = كي فريمات حقيقية على كاميرا CAM3 (az/el/d/roll/fov/tx/ty/tz)
   بإعدادات قابلة للتعديل: المدة، المسافة، الزاوية، التخفيف، نقطة التركيز.
   مفيش أنيميشن ثابت: الحركة بتتحسب من المشهد (عدد الطبقات، أعماقها، العنصر المركّز عليه).
   + إصلاح تلقائي (قلب جيمبال، قفزة، سرعة مستحيلة، كاميرا جوّه عنصر)
   + خانة اقتراح جمب كل إعداد: القيمة الغلط/الأوفر بيظهر جنبها الاقتراح وضغطة تطبقه.
   ========================================================== */
(function(){
 if(window.CAM3P||!window.CAM3)return;
 const P={dur:0,dist:1,angle:45,ease:"ease",focus:-1};
 const DEFP={dur:0,dist:1,angle:45,ease:"ease",focus:-1};

 function st(){try{return (typeof S!=="undefined")?S:((window.S)||{})}catch(e){return (window.S)||{}}}
 function layers(){const s=st();return (s.clips||[]).filter(c=>c.p&&c.p.d3&&c.type!=="audio"&&c.type!=="fx")}
 function focusClip(){
  const L=layers();if(!L.length)return null;const s=st();
  if(P.focus>=0&&L[P.focus])return L[P.focus];
  if(s.sel!=null){const c=L.find(x=>x.id===s.sel);if(c)return c}
  return L.slice().sort((a,b)=>(+b.p.z3||0)-(+a.p.z3||0))[0];
 }
 function world(c){const s=st(),w=s.w||1080,h=s.h||1920,p=c.p||{};
  return {x:((p.x!=null?p.x:.5)-.5)*w,y:-((p.y!=null?p.y:.5)-.5)*h,z:(+p.z3||0)}}
 function scene(){const L=layers(),zs=L.map(c=>+c.p.z3||0);
  return {n:L.length,spread:zs.length?Math.max(...zs)-Math.min(...zs):0,
   minZ:zs.length?Math.min(...zs):0,maxZ:zs.length?Math.max(...zs):0,
   near:zs.length?Math.max(...zs):0,far:zs.length?Math.min(...zs):0,layers:L}}
 function D(){const s=st();return P.dur>0?P.dur:Math.max(.8,+s.dur||6)}
 function base(){const b=(CAM3.state&&CAM3.state())||{};
  return Object.assign({on:true,az:0,el:5,d:1,roll:0,fov:50,tx:0,ty:0,tz:0},b||{},{on:true})}
 function V(o){return Object.assign(base(),o)}
 function K(t,o,e){return {t:+t.toFixed(3),v:V(o),e:e||P.ease}}
 const A=()=>P.angle*P.dist;          /* مدى الزاوية */
 const W=()=>{const c=focusClip();return c?world(c):{x:0,y:0,z:0}};

 /* ====== العائلات ====== */
 const FAM=[
  {id:"fly",n:"طيران بين الطبقات"},
  {id:"orbit",n:"مدار حوالين عنصر"},
  {id:"dolly",n:"دولي (قرب/بعد)"},
  {id:"crane",n:"كرين (طلوع/نزول)"},
  {id:"parallax",n:"بارالاكس أفقي"},
  {id:"push",n:"تعدية عناصر"},
  {id:"reveal",n:"كشف"},
  {id:"arc",n:"أقواس"},
  {id:"hand",n:"إحساس كاميرا يد"},
  {id:"follow",n:"متابعة عنصر"},
  {id:"depth",n:"رحلة عمق"},
  {id:"roll",n:"ميل ورول"},
  {id:"zoom",n:"زوم ناعم"},
  {id:"end",n:"ختام وكارت نهائي"},
  {id:"dof",n:"عمق الميدان (فوكس)"}
 ];

 /* ====== المكتبة ====== */
 const LIST=[
  /* --- طيران --- */
  {id:"flyL2R",fam:"fly",n:"طيران يسار ← يمين",hint:"بتعدّي بين الطبقات من الشمال لليمين",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الطيران بينهم بيكشف البارالاكس",
   make:()=>{const a=A();return [K(0,{az:-a/2,el:4,d:1.38,tx:-W().x*.5,tz:-200}),K(D(),{az:a/2,el:7,d:1.08,tx:W().x*.5,tz:200})]}},
  {id:"flyR2L",fam:"fly",n:"طيران يمين ← يسار",hint:"نفس الطيران بالعكس",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — اتجاه معاكس لنفس الإحساس",
   make:()=>{const a=A();return [K(0,{az:a/2,el:4,d:1.38,tx:W().x*.5,tz:200}),K(D(),{az:-a/2,el:7,d:1.08,tx:-W().x*.5,tz:-200})]}},
  {id:"flyIn",fam:"fly",n:"طيران للداخل",hint:"من بعيد لجوّه المشهد",
   need:s=>s.n>=2,why:s=>"فروق العمق "+Math.round(s.spread)+" — الدخول بيبان فيه العمق",
   make:()=>[K(0,{az:-8,el:6,d:1.7,tx:0,tz:0}),K(D(),{az:8,el:6,d:.78,tx:W().x*.4,tz:W().z})]},
  {id:"flyOut",fam:"fly",n:"طيران للخارج",hint:"بيطلع بره المشهد ويكشفه كله",
   need:s=>s.n>=2,why:s=>"مناسب لختام مشهد فيه "+s.n+" طبقات",
   make:()=>[K(0,{az:6,el:6,d:.8,tx:W().x*.4,tz:W().z}),K(D(),{az:-6,el:8,d:1.72,tx:0,tz:0})]},
  {id:"flyDiag",fam:"fly",n:"طيران قطري",hint:"قطري مع طلوع خفيف",
   need:s=>s.n>=2,why:s=>"قطري بيمشي على قطر الكادر — حيوي لأي عدد عناصر",
   make:()=>{const a=A();return [K(0,{az:-a/2,el:0,d:1.4}),K(D()*.5,{az:0,el:10,d:1.05}),K(D(),{az:a/2,el:18,d:.92})]}},
  {id:"flyZigzag",fam:"fly",n:"طيران متعرّج",hint:"يمين/شمال/يمين — حركة غنية",
   need:s=>s.n>=3,why:s=>s.n+" عناصر — التعرّج بيمر على أكتر من عنصر",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:4,d:1.3}),K(D()/2,{az:a,el:12,d:1.0}),K(D(),{az:-a/2,el:6,d:1.15})]}},
  /* --- مدار --- */
  {id:"orbitR",fam:"orbit",n:"مدار يمين",hint:"لفة حوالين العنصر المركّز",
   need:s=>s.n>=1,why:()=>"العنصر المركّز عليه بيلف حواليه — بيدي إحساس مجسّم",
   make:()=>{const w=W(),a=Math.max(60,A());return [K(0,{az:0,el:4,d:P.dist*.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:a,el:6,d:P.dist*.88,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitL",fam:"orbit",n:"مدار شمال",hint:"نفس المدار بالعكس",
   need:s=>s.n>=1,why:()=>"اتجاه معاكس — مناسب لو العنصر على يمين الكادر",
   make:()=>{const w=W(),a=Math.max(60,A());return [K(0,{az:0,el:4,d:P.dist*.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:-a,el:6,d:P.dist*.88,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitFull",fam:"orbit",n:"مدار ٣٦٠° كامل",hint:"لفة كاملة بترجع لنفس الزاوية",
   need:s=>s.n>=1,why:()=>"لفة كاملة — الأنسب لعنصر لوحده في الكادر",
   make:()=>{const w=W();return [K(0,{az:0,el:6,d:P.dist,tx:w.x,ty:w.y,tz:w.z},"lin"),K(D(),{az:360,el:6,d:P.dist,tx:w.x,ty:w.y,tz:w.z},"lin")]}},
  {id:"orbitQuarter",fam:"orbit",n:"مدار ربع لفة",hint:"٩٠° بس — هادي",
   need:s=>s.n>=1,why:()=>"ربع لفة هادي مش بيشوّش القراية",
   make:()=>{const w=W();return [K(0,{az:0,el:4,d:P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:90,el:8,d:P.dist*.92,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitTilt",fam:"orbit",n:"مدار بميل",hint:"مدار مع طلوع",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الميل بيكشف فرق العمق",
   make:()=>{const w=W(),a=Math.max(50,A());return [K(0,{az:-a/2,el:2,d:P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:a/2,el:24,d:P.dist*.9,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitClose",fam:"orbit",n:"مدار قريب",hint:"مدار وإنت قريب من العنصر",
   need:s=>s.n>=1,why:()=>"قرب + مدار = إحساس مجسّم قوي",
   make:()=>{const w=W();return [K(0,{az:0,el:3,d:.78,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:Math.max(45,A()*.7),el:9,d:.66,tx:w.x,ty:w.y,tz:w.z})]}},
  /* --- دولي --- */
  {id:"dollyIn",fam:"dolly",n:"دولي للداخل",hint:"قرب ناعم على العنصر",
   need:s=>s.n>=1,why:()=>"قرب ناعم على العنصر المركّز عليه",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:1.6*P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:5,d:.62*P.dist,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyOut",fam:"dolly",n:"دولي للخارج",hint:"يبعد ويكشف المشهد",
   need:s=>s.n>=2,why:s=>"الكشف للخارج بيبيّن "+s.n+" عناصر مرة واحدة",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:.7*P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:7,d:1.55*P.dist,tx:0,ty:0,tz:0})]}},
  {id:"dollyInSlow",fam:"dolly",n:"دولي بطيء",hint:"قرب طويل هادي",
   need:s=>s.n>=1,why:()=>"حركة بطيئة للفيديو الطويل — مش بتتعب العين",
   make:()=>{const w=W();return [K(0,{az:0,el:4,d:1.45,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:4,d:.85,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyPunch",fam:"dolly",n:"دولي سريع (بانش)",hint:"قرب سريع في نص المدة",
   need:s=>s.n>=1,why:()=>"بانش سريع مناسب لبداية قوية",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:1.5,tx:w.x,ty:w.y,tz:w.z}),K(D()*.45,{az:0,el:5,d:.6,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyReveal",fam:"dolly",n:"دولي كاشف",hint:"يبعد مع طلوع خفيف",
   need:s=>s.n>=2,why:s=>"بيكشف "+s.n+" طبقات بإحساس عمق",
   make:()=>[K(0,{az:0,el:2,d:.8}),K(D(),{az:0,el:14,d:1.6})]},
  /* --- كرين --- */
  {id:"craneUp",fam:"crane",n:"كرين لفوق",hint:"طلوع بالكاميرا مع ثبات الهدف",
   need:()=>1,why:()=>"حركة رأسية ناعمة مناسبة لأي مشهد",
   make:()=>[K(0,{el:-4,d:1.1}),K(D(),{el:26,d:1.05})]},
  {id:"craneDown",fam:"crane",n:"كرين لتحت",hint:"نزول بالكاميرا",
   need:()=>1,why:()=>"نزول بيدي إحساس ثقل ورزانة",
   make:()=>[K(0,{el:24,d:1.1}),K(D(),{el:-6,d:1.05})]},
  {id:"craneUpSlow",fam:"crane",n:"كرين لفوق بطيء",hint:"طلوع طويل",
   need:()=>1,why:()=>"مناسب للمشاهد الطويلة والهدوء",
   make:()=>[K(0,{el:0,d:1.2}),K(D(),{el:18,d:1.15})]},
  {id:"craneDropIn",fam:"crane",n:"نزول ودخول",hint:"من فوق لجوّه المشهد",
   need:s=>s.n>=2,why:s=>"نزول + قرب — بيدخل على "+s.n+" عناصر",
   make:()=>[K(0,{el:32,d:1.5,tz:0}),K(D(),{el:4,d:.9,tz:W().z})]},
  /* --- بارالاكس --- */
  {id:"parallaxL",fam:"parallax",n:"مسح بارالاكس شمال",hint:"مسح أفقي بيكشف فروق العمق",
   need:s=>s.n>=2&&s.spread>=150,why:s=>"فروق عمق "+Math.round(s.spread)+" وحدة — المسح بيبان فيه",
   make:()=>[K(0,{az:Math.min(30,A()/2),el:2,d:1}),K(D(),{az:-Math.min(30,A()/2),el:2,d:1})]},
  {id:"parallaxR",fam:"parallax",n:"مسح بارالاكس يمين",hint:"نفس المسح بالعكس",
   need:s=>s.n>=2&&s.spread>=150,why:s=>"نفس البارالاكس في الاتجاه التاني",
   make:()=>[K(0,{az:-Math.min(30,A()/2),el:2,d:1}),K(D(),{az:Math.min(30,A()/2),el:2,d:1})]},
  {id:"parallaxDeep",fam:"parallax",n:"بارالاكس عميق",hint:"مسح واسع مع تحريك الهدف",
   need:s=>s.spread>=350,why:s=>"عمق كبير ("+Math.round(s.spread)+") — يستاهل مسح واسع",
   make:()=>[K(0,{az:-A()/2,el:3,d:1.15,tx:-W().x*.6,tz:-150}),K(D(),{az:A()/2,el:3,d:1.15,tx:W().x*.6,tz:150})]},
  {id:"parallaxShallow",fam:"parallax",n:"بارالاكس هادي",hint:"مسح ضيق جدًا",
   need:s=>s.n>=2,why:s=>"عمق متوسط — مسح ضيق أنضف",
   make:()=>[K(0,{az:-12,el:2,d:1}),K(D(),{az:12,el:2,d:1})]},
  {id:"parallaxDiag",fam:"parallax",n:"بارالاكس قطري",hint:"مسح مع طلوع",
   need:s=>s.n>=2,why:()=>"مسح + طلوع = إحساس عمق أكتر",
   make:()=>[K(0,{az:-A()/2,el:-2,d:1.05}),K(D(),{az:A()/2,el:14,d:1.05})]},
  /* --- تعدية --- */
  {id:"pushPastL",fam:"push",n:"تعدية عنصر قدام (شمال)",hint:"بتعدّي طبقة قريبة على الشمال",
   need:s=>s.spread>=300,why:s=>"فيه طبقة قريبة (عمق "+Math.round(s.near)+") — التعدية بيدي عمق قوي",
   make:()=>[K(0,{az:18,el:4,d:1.5,tx:-140,tz:0}),K(D(),{az:-8,el:6,d:.9,tx:120,tz:-120})]},
  {id:"pushPastR",fam:"push",n:"تعدية عنصر قدام (يمين)",hint:"نفس التعدية بالعكس",
   need:s=>s.spread>=300,why:()=>"نفس الفكرة في الاتجاه التاني",
   make:()=>[K(0,{az:-18,el:4,d:1.5,tx:140,tz:0}),K(D(),{az:8,el:6,d:.9,tx:-120,tz:-120})]},
  {id:"pushPastCenter",fam:"push",n:"تعدية من النص",hint:"دخول مباشر بين الطبقات",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الدخول من النص أوضح",
   make:()=>[K(0,{az:0,el:3,d:1.65,tz:0}),K(D(),{az:0,el:6,d:.72,tz:W().z})]},
  {id:"pushPastFast",fam:"push",n:"تعدية سريعة",hint:"نفس التعدية في نص الوقت",
   need:s=>s.spread>=300,why:()=>"سريعة — مناسبة للانتقالات",
   make:()=>[K(0,{az:14,el:4,d:1.45,tx:-100}),K(D()*.5,{az:-6,el:6,d:.85,tx:100,tz:-100})]},
  /* --- كشف --- */
  {id:"revealTilt",fam:"reveal",n:"كشف بميل",hint:"ميل بيكشف الطبقات",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الميل بيكشف اللي ورا",
   make:()=>[K(0,{az:0,el:2,d:1.05,roll:0}),K(D(),{az:6,el:16,d:1.05,roll:-4})]},
  {id:"revealTurn",fam:"reveal",n:"كشف بالدوران",hint:"لفة بتكشف العناصر",
   need:s=>s.n>=2,why:()=>"لفة أفقية بتكشف العناصر المخفية",
   make:()=>[K(0,{az:-40,el:4,d:1.1}),K(D(),{az:10,el:6,d:1})]},
  {id:"revealRise",fam:"reveal",n:"كشف بطلوع",hint:"طلوع من تحت",
   need:()=>1,why:()=>"طلوع بيكشف من تحت لفوق",
   make:()=>[K(0,{el:-14,d:1.1}),K(D(),{el:10,d:1})]},
  {id:"revealSettle",fam:"reveal",n:"كشف واستقرار",hint:"دخول سريع ثم ثبات",
   need:()=>1,why:()=>"دخول ثم ثبات — بيخلّي العين ترتاح",
   make:()=>[K(0,{az:-24,el:8,d:1.35}),K(D()*.5,{az:0,el:5,d:1}),K(D(),{az:0,el:5,d:1})]},
  /* --- أقواس --- */
  {id:"arcRise",fam:"arc",n:"قوس وطلوع",hint:"قوس أفقي مع طلوع واقتراب",
   need:s=>s.n>=3,why:s=>s.n+" عناصر — قوس واسع بيلمّ المشهد كله",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:0,d:1.3}),K(D(),{az:a,el:22,d:.95})]}},
  {id:"arcFall",fam:"arc",n:"قوس ونزول",hint:"قوس مع نزول",
   need:s=>s.n>=2,why:()=>"قوس بنزول — إحساس انسيابي",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:20,d:1.25}),K(D(),{az:a,el:-2,d:1})]}},
  {id:"arcWide",fam:"arc",n:"قوس واسع",hint:"قوس على كامل الزاوية",
   need:s=>s.n>=2,why:s=>"زاوية "+Math.round(A())+"° — قوس بيغطي الكادر",
   make:()=>[K(0,{az:-A(),el:4,d:1.35}),K(D(),{az:A(),el:10,d:1.05})]},
  {id:"arcTight",fam:"arc",n:"قوس ضيق",hint:"قوس صغير هادي",
   need:()=>1,why:()=>"قوس صغير — مش بيشتت",
   make:()=>[K(0,{az:-A()/4,el:4,d:1.1}),K(D(),{az:A()/4,el:9,d:1})]},
  /* --- كاميرا يد --- */
  {id:"handSoft",fam:"hand",n:"هزة ناعمة",hint:"هزة يد بسيطة (٤ كي فريم)",
   need:()=>1,why:()=>"هزة خفيفة بتدي إحساس كاميرا حقيقية مش جرافيك",
   make:()=>[K(0,{az:0,el:5}),K(D()/3,{az:1.2,el:5.8}),K(D()*2/3,{az:-1,el:5.2}),K(D(),{az:.6,el:5.6})]},
  {id:"handWalk",fam:"hand",n:"هزة مشي",hint:"بوب رأسية زي المشي",
   need:()=>1,why:()=>"بوب رأسية بسيطة — إحساس كاميرا محمولة",
   make:()=>[K(0,{el:5}),K(D()/2,{el:7.4}),K(D(),{el:5.2})]},
  {id:"handDrift",fam:"hand",n:"انجراف يد",hint:"انجراف بطيء + قرب خفيف",
   need:()=>1,why:()=>"انجراف هادي مناسب للمشاهد اللي فيها كلام",
   make:()=>[K(0,{az:-3,el:4,d:1.05}),K(D(),{az:4,el:5.5,d:.95})]},
  /* --- متابعة --- */
  {id:"followL",fam:"follow",n:"متابعة عنصر (شمال)",hint:"الهدف يتحرك مع العنصر",
   need:s=>s.n>=2,why:()=>"العنصر المركّز عليه بيتابع في الكادر",
   make:()=>{const w=W();return [K(0,{az:10,el:4,d:1.15,tx:-w.x*.5,ty:w.y,tz:w.z}),K(D(),{az:-6,el:6,d:.98,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"followR",fam:"follow",n:"متابعة عنصر (يمين)",hint:"متابعة بالعكس",
   need:s=>s.n>=2,why:()=>"نفس المتابعة في الاتجاه التاني",
   make:()=>{const w=W();return [K(0,{az:-10,el:4,d:1.15,tx:w.x*.5,ty:w.y,tz:w.z}),K(D(),{az:6,el:6,d:.98,tx:w.x,ty:w.y,tz:w.z})]}},
  /* --- رحلة عمق --- */
  {id:"depthJourney",fam:"depth",n:"رحلة عمق للداخل",hint:"من الأبعد للأقرب",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" — رحلة من الأبعد للأقرب",
   make:()=>[K(0,{d:1.7,tz:s0().far}),K(D(),{d:.8,tz:s0().near})]},
  {id:"depthReturn",fam:"depth",n:"رجوع من العمق",hint:"من الأقرب للأبعد",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"بيكشف المشهد كله بالرجوع",
   make:()=>[K(0,{d:.82,tz:s0().near}),K(D(),{d:1.7,tz:s0().far})]},
  {id:"depthBounce",fam:"depth",n:"غوص ورجوع",hint:"قرب ثم بعد",
   need:s=>s.n>=2,why:()=>"حركة تنفّس بين القريب والبعيد",
   make:()=>[K(0,{d:1.3}),K(D()*.5,{d:.78}),K(D(),{d:1.25})]},
  /* --- رول --- */
  {id:"rollCw",fam:"roll",n:"ميل مع عقارب الساعة",hint:"رول بسيط",
   need:()=>1,why:()=>"ميل خفيف بيدي حيوية",
   make:()=>[K(0,{roll:0}),K(D(),{roll:8})]},
  {id:"rollCcw",fam:"roll",n:"ميل عكس عقارب الساعة",hint:"رول بالعكس",
   need:()=>1,why:()=>"نفس الميل في الاتجاه التاني",
   make:()=>[K(0,{roll:0}),K(D(),{roll:-8})]},
  {id:"rollLevel",fam:"roll",n:"تعديل الميل",hint:"بيرجّع الكادر مستوي",
   need:()=>1,why:()=>"بيصحّح ميل الكادر — مناسب لو الكاميرا مايلة",
   make:()=>[K(0,{roll:10}),K(D(),{roll:0})]},
  /* --- زوم --- */
  {id:"zoomInSoft",fam:"zoom",n:"زوم للداخل",hint:"تضييق مجال الرؤية",
   need:()=>1,why:()=>"زوم بصري من غير حركة مكان — هادي",
   make:()=>[K(0,{fov:56}),K(D(),{fov:38})]},
  {id:"zoomOutSoft",fam:"zoom",n:"زوم للخارج",hint:"توسيع مجال الرؤية",
   need:()=>1,why:()=>"توسيع بيكشف حوالين العنصر",
   make:()=>[K(0,{fov:38}),K(D(),{fov:60})]},
  /* --- ختام --- */
  {id:"endCardIn",fam:"end",n:"ختام على الكارت",hint:"يستقر على العنصر",
   need:s=>s.n>=1,why:()=>"استقرار على العنصر — نهاية نضيفة",
   make:()=>{const w=W();return [K(0,{az:12,el:7,d:1.2,tx:w.x*.6,ty:w.y,tz:w.z}),K(D(),{az:0,el:5,d:.95,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"endCardOut",fam:"end",n:"ختام واسع",hint:"يبعد عن الكارت",
   need:s=>s.n>=1,why:()=>"بعد هادي عن الكارت في الآخر",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:-12,el:8,d:1.35,tx:0,tz:0})]}},
  /* --- عمق الميدان --- */
  {id:"dofPull",fam:"dof",n:"سحب فوكس (قريب ← بعيد)",hint:"التركيز بينتقل من طبقة قريبة لطبقة بعيدة",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة — سحب الفوكس بيبان لما الطبقات متباعدة",
   make:()=>{const sc=s0();return [K(0,{dof:.75,dofF:sc.near}),K(D(),{dof:.75,dofF:sc.far})]}},
  {id:"dofPullBack",fam:"dof",n:"سحب فوكس (بعيد ← قريب)",hint:"نفس السحب بالعكس",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"اتجاه معاكس لسحب الفوكس",
   make:()=>{const sc=s0();return [K(0,{dof:.75,dofF:sc.far}),K(D(),{dof:.75,dofF:sc.near})]}},
  {id:"dofSoft",fam:"dof",n:"عمق ميدان ناعم",hint:"بلور خفيف يفصل العنصر عن الخلفية",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — البلور بيفصل العنصر المركّز عن اللي وراه",
   make:()=>{const w=W();return [K(0,{dof:.45,dofF:w.z}),K(D(),{dof:.45,dofF:w.z})]}},
  {id:"whipPan",fam:"fly",n:"بان سريع (موشن بلور)",hint:"لفة سريعة — الحواف بتسيح مع اتجاه الحركة",
   need:s=>s.n>=1,why:s=>"بيشتغل مع "+s.n+" طبقة — البلور بيطلع من سرعة الكاميرا نفسها",
   make:()=>[K(0,{az:-70,mblur:.75}),K(D(),{az:70,mblur:.75})]},
  {id:"depthPush",fam:"dolly",n:"دخول في العمق (يعدّي القريبة)",hint:"الكاميرا تدخل وتعدّي الطبقة القريبة وترجع — أقوى إحساس بالدخول",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة بين "+s.n+" طبقات — الدخول بيبان لما الطبقات متباعدة",
   make:()=>[K(0,{d:1.7,proj:1}),K(D()*.45,{d:.55,proj:1}),K(D(),{d:1.7,proj:1})]},
  {id:"depthPushSoft",fam:"dolly",n:"دخول في العمق (يقف قبل القريبة)",hint:"دخول أهدى: يقف قبل ما يعدّي الطبقة القريبة ويرجع",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة — الدخول الهادي محتاج مسافة بين الطبقات",
   make:()=>[K(0,{d:1.6,proj:1}),K(D()*.45,{d:.95,proj:1}),K(D(),{d:1.6,proj:1})]},
  {id:"dollyZoom",fam:"dolly",n:"دولي زوم (فيرتيجو)",hint:"يقرب ويفتح مجال الرؤية في نفس الوقت — الخلفية بتتمد",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — دولي زوم بيبان لما فيه خلفية بعمق",
   make:()=>[K(0,{d:1.9,fov:32}),K(D(),{d:.75,fov:76})]},
  /* --- مركّبات --- */
  {id:"craneOrbitUp",fam:"crane",n:"كرين + مدار",hint:"طلوع مع لف",
   need:s=>s.n>=2,why:()=>"مركّب: طلوع ولفة مع بعض",
   make:()=>[K(0,{az:-A()/2,el:0,d:1.2}),K(D(),{az:A()/2,el:24,d:1})]},
  {id:"parallaxZoom",fam:"parallax",n:"بارالاكس + زوم",hint:"مسح مع تضييق",
   need:s=>s.n>=2,why:()=>"مسح مع زوم — عمق مضاعف",
   make:()=>[K(0,{az:-A()/2,el:3,d:1.1,fov:58}),K(D(),{az:A()/2,el:3,d:1.1,fov:42})]},
  {id:"pushOrbit",fam:"push",n:"تعدية ثم مدار",hint:"تعدية وبعدها لفة",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"تعدية ثم مدار — حركة غنية",
   make:()=>[K(0,{az:16,el:4,d:1.45}),K(D()*.55,{az:-4,el:6,d:.85}),K(D(),{az:34,el:8,d:.85})]}
 ];
 function s0(){return scene()}
 function pr(id){return LIST.find(x=>x.id===id)}

 /* ====== إصلاح تلقائي ====== */
 function fix(keys){
  const notes=[];if(!keys||!keys.length)return {keys:[],notes};
  const out=keys.map(k=>({t:+k.t,v:Object.assign({},k.v),e:k.e||P.ease}));
  out.forEach(k=>{const v=k.v;
   if(v.el>85){notes.push("ارتفاع "+Math.round(v.el)+"° بيتحول 85° (كان هيقلب الكادر)");v.el=85}
   if(v.el<-85){notes.push("ارتفاع "+Math.round(v.el)+"° بيتحول -85°");v.el=-85}
   if(v.d>5){notes.push("مسافة "+v.d.toFixed(2)+" بعيدة جدًا → 5");v.d=5}
   if(v.d<.2){notes.push("مسافة "+v.d.toFixed(2)+" جوّه العنصر → 0.2");v.d=.2}
  });
  for(let i=1;i<out.length;i++){
   let d=out[i].v.az-out[i-1].v.az;
   if(Math.abs(d)>170){const sh=d-Math.sign(d)*(Math.abs(d)-Math.abs(((d+540)%360)-180));notes.push("قفزة زاوية "+Math.round(d)+"° بين كي فريمين → أقصر مسار");out[i].v.az=out[i-1].v.az+(((d+540)%360)-180)}
   if(out[i].t-out[i-1].t<.35){out[i].t=+(out[i-1].t+.35).toFixed(3);notes.push("المدة بين كي فريمين أقل من 0.35 ث → سرعة مستحيلة، اتظبطت")}
  }
  return {keys:out,notes};
 }
 /* ====== تطبيق ====== */
 function apply(id){
  const p=pr(id);if(!p)return;
  let f;try{f={keys:p.make()}}catch(e){toast("البريسيت محتاج طبقة 3D الأول");return}
  const fx=fix(f.keys);
  st().cam3=Object.assign(base(),{on:true});st().camK3=fx.keys;
  try{buildTL()}catch(e){}try{req()}catch(e){}
  toast("بريسيت «"+p.n+"» اتطبق"+(fx.notes.length?" — "+fx.notes.length+" إصلاح تلقائي":""));
  paint();
 }
 function clearAll(){try{snap&&snap()}catch(e){}st().camK3=[];try{req()}catch(e){}paint();toast("اتمسحت حركة الكاميرا")}

 /* ====== اقتراحات حسب المشهد ====== */
 function suggest(){
  const sc=scene();
  if(!sc.n)return [{id:null,n:"مفيش طبقات 3D",why:"فعّل «طبقة 3D» على عنصرين على الأقل وحدّد عمق كل واحد (عمق Z) — بعدها الاقتراحات هتظهر."}];
  const out=[];
  LIST.forEach(p=>{let ok=false;try{ok=!!p.need(sc)}catch(e){ok=false}
   if(!ok)return;let why="";try{why=p.why(sc)}catch(e){why=p.hint}
   let score=1;
   if(sc.n>=3)score+=1; if(sc.n>=6)score+=1;
   if(sc.spread>=400)score+=1.5; if(sc.spread>=800)score+=1;
   if(p.fam==="fly"||p.fam==="depth")score+=sc.n>=2?1:0;
   if(p.fam==="push"||p.fam==="parallax")score+=sc.spread>=300?1:0;
   if(p.fam==="hand"||p.fam==="end")score+=.4;
   out.push({id:p.id,n:p.n,fam:p.fam,why,score:+score.toFixed(2)});
  });
  out.sort((a,b)=>b.score-a.score);
  /* تنويع: مفيش أكتر من اتنين من نفس العائلة في أول الاقتراحات */
  const cnt={},pick=[];
  for(const x of out){cnt[x.fam]=(cnt[x.fam]||0);if(cnt[x.fam]>=2)continue;cnt[x.fam]++;pick.push(x);if(pick.length>=8)break}
  return pick;
 }
 function groups(){return FAM.map(f=>({id:f.id,n:f.n,items:LIST.filter(p=>p.fam===f.id).map(p=>({id:p.id,n:p.n,hint:p.hint}))}))}

 /* ====== خانة الاقتراح (شيب) ====== */
 const RULES={
  el:v=>(v>60?45:v<-60?-45:null),
  d:v=>(v>2.2?1.4:v<0.35?0.5:null),
  fov:v=>(v>85?60:v<20?35:null),
  dur:v=>(v>8?5:null),
  dist:v=>(v>1.8?1.2:v<0.5?1:null),
  angle:v=>(v>120?60:null),
  focal:v=>(v>120?50:null),
  fnum:v=>(v<1.4?2.8:null),
  mblur:v=>(v>.9?.6:null)
 };
 const CHIPSTYLE="display:inline-block;margin-inline-start:6px;padding:1px 7px;border-radius:9px;border:1px solid #f0a33c;background:#3a2a12;color:#ffd08a;font-size:10px;font-weight:800;cursor:pointer;vertical-align:middle";
 function chip(label,onTap){
  const b=document.createElement("button");b.type="button";b.className="cpsug";b.textContent="اقتراح "+label;
  b.title="القيمة دي أوفر — اضغط لتطبيق "+label+" فورًا";b.style.cssText=CHIPSTYLE;
  b.onclick=e=>{e.stopPropagation();e.preventDefault();onTap()};return b;
 }
 const PRN={az:"مدار أفقي",el:"ارتفاع",d:"المسافة",roll:"ميل جانبي",fov:"مجال الرؤية",tx:"هدف X",ty:"هدف Y",tz:"هدف Z",mblur:"موشن بلور"};
 function wrapCam3(){
  if(!window.CAM3||CAM3.__cpWrap)return;const orig=CAM3.paint;if(typeof orig!=="function")return;
  CAM3.paint=function(){
   const r=orig.apply(this,arguments);
   try{
    const panel=document.getElementById("cam3P");if(!panel)return r;
    panel.querySelectorAll("[data-c3]").forEach(inp=>{
     const k=inp.dataset.c3,rule=RULES[k];if(!rule)return;
     const sug=rule(+inp.value);if(sug==null)return;
     const lab=panel.querySelector("#c3v_"+k);if(!lab||lab.parentNode.querySelector(".cpsug"))return;
     lab.appendChild(chip((k==="d"?sug.toFixed(2):Math.round(sug))+(k==="d"?"×":(k==="fov"||k==="el")?"°":""),()=>{
      try{CAM3.setVal(k,sug)}catch(e){}
      CAM3.paint();try{req()}catch(e){}try{toast("اتظبط: "+PRN[k]+" = "+sug)}catch(e){}
     }));
    });
   }catch(e){}
   return r;
  };CAM3.__cpWrap=1;
  /* الحقن المستمر: أي إعادة رسم للوحة أثناء التشغيل بتمسح الشيب، فبنرجعه كل ٣٠٠ مللي */
  setInterval(()=>{
   if(document.hidden)return;
   try{
    const panel=document.getElementById("cam3P");if(!panel||panel.style.display==="none")return;
    panel.querySelectorAll("[data-c3]").forEach(inp=>{
     const k=inp.dataset.c3,rule=RULES[k];if(!rule)return;
     const sug=rule(+inp.value);if(sug==null)return;
     const lab=panel.querySelector("#c3v_"+k);if(!lab||lab.parentNode.querySelector(".cpsug"))return;
     lab.appendChild(chip((k==="d"?sug.toFixed(2):Math.round(sug))+(k==="d"?"×":(k==="fov"||k==="el")?"°":""),()=>{
      try{CAM3.setVal(k,sug)}catch(e){}
      CAM3.paint();try{req()}catch(e){}try{toast("اتظبط: "+PRN[k]+" = "+sug)}catch(e){}
     }));
    });
   }catch(e){}
  },700);
 }

 /* ====== واجهة البريسيتس ====== */
 let Pn=null;
 function paint(){
  if(!Pn)return;try{if(window.DOCK)DOCK(Pn)}catch(e){}const sc=scene(),sg=suggest();
  const row=(k,lab,min,max,step,val,suf)=>'<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:6px"><span>'+lab+'</span><b id="cp_'+k+'v" style="direction:ltr">'+val+suf+'</b></label><input type="range" data-cp="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'" style="width:100%">';
  let fams="";
  FAM.forEach(f=>{const items=LIST.filter(p=>p.fam===f.id);if(!items.length)return;
   fams+='<div style="font-size:10px;color:#8b9bb8;margin-top:7px;font-weight:700">'+f.n+' <span style="opacity:.6">('+items.length+')</span></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:3px">'+
    items.map(p=>'<button class="ds-btn" data-pr="'+p.id+'" title="'+p.hint+'" style="font-size:12px;padding:8px 4px;min-height:34px;line-height:1.2">'+p.n+'</button>').join("")+'</div>'});
  Pn.innerHTML='<div id="cpHdr" style="display:flex;align-items:center;gap:6px;position:sticky;top:-8px;background:#1a2035;padding:2px 0;z-index:2"><b style="font-size:13px;color:#fff">بريسيتس الكاميرا</b><span style="flex:1"></span><span style="font-size:10px;color:#8b9bb8">'+LIST.length+' بريسيت · '+sc.n+' طبقة</span><button class="ds-btn" id="cpX" style="min-width:32px;min-height:32px;padding:0 8px">×</button></div>'+
   '<div style="font-size:10px;color:#8b9bb8;margin-top:3px">عمق المشهد: '+Math.round(sc.minZ)+' → '+Math.round(sc.maxZ)+'</div>'+
   row("dur","المدة (ث، 0 = طول المشروع)",0,20,.5,P.dur,"")+
   row("dist","المسافة ×",.4,2.5,.05,P.dist,"×")+
   row("angle","الزاوية °",10,160,5,P.angle,"°")+
   '<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:6px"><span>التخفيف</span></label><select id="cpEase" class="ds-in" style="width:100%">'+Object.keys(EASE).map(k=>'<option value="'+k+'" '+(k===P.ease?"selected":"")+'>'+EASE[k][0]+'</option>').join("")+'</select>'+
   '<div style="font-size:11px;color:#cbd6ea;margin-top:8px;border-top:1px solid #ffffff22;padding-top:6px">اقتراحات لمشهدك ده (مش قايمة ثابتة):</div>'+
   sg.map((x,i)=>'<div style="margin-top:5px"><button class="ds-btn" data-sg="'+i+'" style="width:100%;text-align:right;font-size:11px">'+(x.id?"◈ ":"")+x.n+'</button><div style="font-size:10px;color:#8b9bb8;margin-top:2px">'+x.why+'</div></div>').join("")+
   '<div style="font-size:11px;color:#cbd6ea;margin-top:8px;border-top:1px solid #ffffff22;padding-top:6px">المكتبة كاملة:</div>'+fams+
   '<div style="display:flex;gap:6px;margin-top:8px"><button class="ds-btn" id="cpClr" style="flex:1">مسح الحركة</button><button class="ds-btn" id="cpRst" style="flex:1">إعدادات البريسيت</button></div>';
  function paintChips(){
   Pn.querySelectorAll(".cpsug").forEach(x=>x.remove());
   Pn.querySelectorAll("[data-cp]").forEach(inp=>{
    const k=inp.dataset.cp,rule=RULES[k];if(!rule)return;
    const sug=rule(+inp.value);if(sug==null)return;
    const lab=Pn.querySelector("#cp_"+k+"v");if(!lab)return;
    lab.appendChild(chip((k==="dist"?sug.toFixed(2):sug)+(k==="dist"?"×":k==="angle"?"°":""),()=>{
     P[k]=sug;const sl=Pn.querySelector('[data-cp="'+k+'"]');if(sl)sl.value=sug;
     const v=Pn.querySelector("#cp_"+k+"v");if(v)v.textContent=sug+(k==="dist"?"×":k==="angle"?"°":"");
     paintChips();try{toast("اتظبط: "+k+" = "+sug)}catch(e){}
    }));
   });
  }
  Pn.querySelectorAll("[data-cp]").forEach(i=>{i.oninput=()=>{P[i.dataset.cp]=+i.value;const v=Pn.querySelector("#cp_"+i.dataset.cp+"v");if(v)v.textContent=(+i.value)+(i.dataset.cp==="dist"?"×":i.dataset.cp==="angle"?"°":"");paintChips()}});
  paintChips();
  const cpX=Pn.querySelector("#cpX");if(cpX)cpX.onclick=()=>{Pn.style.display="none"};
  const es=Pn.querySelector("#cpEase");if(es)es.onchange=e=>{P.ease=e.target.value};
  Pn.querySelectorAll("[data-pr]").forEach(b=>b.onclick=()=>apply(b.dataset.pr));
  Pn.querySelectorAll("[data-sg]").forEach(b=>b.onclick=()=>{const x=suggest()[+b.dataset.sg];if(x&&x.id)apply(x.id);else if(x)toast(x.why)});
  const c1=Pn.querySelector("#cpClr");if(c1)c1.onclick=clearAll;
  const c2=Pn.querySelector("#cpRst");if(c2)c2.onclick=()=>{Object.assign(P,DEFP);paint()};
 }
 function mount(){
  if(document.getElementById("cam3pP"))return;
  Pn=document.createElement("div");Pn.id="cam3pP";
  Pn.style.cssText="position:fixed;left:228px;bottom:56px;z-index:42;width:252px;max-height:76vh;overflow:auto;padding:8px;border-radius:14px;background:linear-gradient(160deg,#20263f,#121722);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";
  document.body.appendChild(Pn);
  const b=document.createElement("button");b.id="bCam3P";b.textContent="بريسيتس";b.title="بريسيتس حركة الكاميرا 3D";
  b.style.cssText="position:fixed;left:110px;bottom:12px;z-index:43;height:34px;padding:0 10px;border-radius:11px;border:1px solid #ffffff26;background:#101522;color:#cfe;font-weight:700;cursor:pointer;font-size:12px";
  b.onclick=()=>{const c3=document.getElementById("cam3P");if(c3)c3.style.display="none";const open=Pn.style.display==="none";Pn.style.display=open?"flex":"none";if(open&&window.DOCK)DOCK(Pn);paint()};
  document.body.appendChild(b);
 }
 setTimeout(mount,800);setTimeout(wrapCam3,1200);setInterval(wrapCam3,4000);
 addEventListener("load",()=>{try{MODS.register("cam3presets",{label:"بريسيتس كاميرا 3D"})}catch(e){}});
 window.CAM3P={apply,clearAll,suggest,scene,fix,LIST,params:P,fixList:fix,paint,chips:wrapCam3,groups,count:LIST.length};
})();
;
/* ==== worklog.js ==== */
/* ==========================================================
   worklog.js — عداد ساعات العمل: لكل مشروع لوحده + إجمالي التطبيق.
   خفيف جدًا: عداد كل ٣٠ ثانية + حفظ عند تصغير الصفحة أو قفلها.
   مفيش أي شغل جوه حلقة الرسم (draw/req) ولا أي حساب لكل فريم.
   ========================================================== */
(function(){
 const K="goby.worklog";
 function load(){try{const j=JSON.parse(localStorage.getItem(K)||"{}");
  return {total:+(j.total||0),proj:j.proj||{},last:+(j.last||0)}}catch(e){return {total:0,proj:{},last:0}}}
 const D=load();
 const curId=()=>{try{return (window.PS&&PS.cur&&PS.cur.id)||"unnamed"}catch(e){return "unnamed"}};
 /* بيعد بس وهو شغال: النافذة مفتوحة وفيه تركيز، وفيه حركة فعلية. أول ما تصغّر أو تقفل أو تسيبه من غير حركة بيوقف. */
 const IDLE_S=180;   /* ٣ دقايق من غير أي إدخال = وقف العدّ */
 let lastInput=Date.now();
 ["mousemove","pointerdown","mousedown","keydown","wheel","touchstart","input"].forEach(ev=>
  addEventListener(ev,()=>{lastInput=Date.now()},{passive:true,capture:true}));
 const focused=()=>{try{return document.visibilityState==="visible"&&(document.hasFocus?document.hasFocus():true)}catch(e){return true}};
 const active=()=>focused()&&((Date.now()-lastInput)/1000<IDLE_S);
 let lastTick=Date.now(),dirty=false;
 function save(){if(!dirty)return;try{localStorage.setItem(K,JSON.stringify(D));dirty=false}catch(e){}}
 function flush(){
  const now=Date.now();let dt=(now-lastTick)/1000;lastTick=now;
  if(!isFinite(dt)||dt<0||dt>120)dt=0;      /* الجهاز نايم أو الصفحة متجمدة: مش بنحسبها */
  if(!active()||!dt)return save();
  D.total+=dt;const id=curId();D.proj[id]=(D.proj[id]||0)+dt;D.last=now;dirty=true;save();
 }
 setInterval(()=>{try{flush()}catch(e){}},30000);
 addEventListener("visibilitychange",()=>{if(document.hidden)flush();else lastTick=Date.now()});
 addEventListener("blur",flush);addEventListener("focus",()=>{lastTick=Date.now();lastInput=Date.now()});
 addEventListener("pagehide",flush);addEventListener("beforeunload",flush);
 function fmt(s){s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
  return h?(h+" س "+m+" د"):(m+" د")}
 function line(){const id=curId();return "ساعات العمل — المشروع ده: "+fmt(D.proj[id]||0)+" • التطبيق كله: "+fmt(D.total)}
 function shortLine(){const id=curId();return "ساعات العمل: "+fmt(D.proj[id]||0)+" • إجمالي التطبيق: "+fmt(D.total)}
 /* الظهور الوحيد: وقت الرندر (شريط تقدم التصدير) + جوه الإعدادات. مفيش أي حاجة في واجهة المونتاج */
 function attach(){
  const pan=document.getElementById("setPanel");if(!pan||!pan.classList.contains("on"))return;
  let d=pan.querySelector("#wlSet");
  if(d){d.textContent=shortLine();return}
  d=document.createElement("div");d.id="wlSet";
  d.style.cssText="position:absolute;inset-inline-start:12px;bottom:10px;padding:6px 10px;border-radius:9px;background:#ffffff10;border:1px solid #ffffff20;color:#cfe4ff;font-size:12px;direction:rtl;pointer-events:none";
  d.textContent=shortLine();
  const cs=getComputedStyle(pan);if(cs.position==="static")pan.style.position="relative";
  pan.appendChild(d);
 }
 /* شريط تقدم الرندر: بياخد نفس نص التقدم ويضاف عليه الساعات والدقايق */
 function wrapProg(){ /* مبقاش يلزق عدّاد الساعات في سطر التقدم — العداد ليه شريحة لوحده في اللوحة */
  if(!window.expProg||window.expProg.__wl)return;window.expProg.__wl=1;
 }
 setInterval(()=>{try{attach();wrapProg()}catch(e){}},1500);
 window.WORKLOG={get:()=>({total:D.total,proj:Object.assign({},D.proj)}),fmt,line,shortLine,flush,attach,wrapProg,idleSecs:IDLE_S,active,lastInputAt:()=>lastInput};
})();
;
/* ==== depthstack.js ==== */
/* ==========================================================
   depthstack.js — تقسيم صورة واحدة لطبقات عمق بضغطة
   الأصل بيقعد في النص، وكل نسخة بتاخد عمق مختلف بنفس المقاس على الشاشة
   (بالإسقاط)، فالكاميرا لما تتحرك بتطلع بارالاكس حقيقي بين الطبقات.
   المستخدم بعد كده بيقص كل طبقة بالماسك اللي عايزه.
   ========================================================== */
(function(){
 if(window.DSTK)return;
 const LBL="قسّم لطبقات عمق";
 function cur(){try{return (typeof sel==="function")?sel():null}catch(e){return null}}
 function split(n,spread,drift){
  const c=cur();
  if(!c)return toast("اختار العنصر الأول (صورة أو فيديو)");
  if(c.type!=="media")return toast("التقسيم بيشتغل على صورة أو فيديو");
  n=Math.max(2,Math.min(8,n|0||3));spread=Math.max(200,Math.min(4000,spread|0||1400));drift=Math.max(-200,Math.min(200,+drift||0));
  snap();
  const base=JSON.parse(JSON.stringify(c.p||{}));
  const step=n>1?spread/(n-1):0, made=[];
  for(let i=0;i<n;i++){
   const z=Math.round(spread/2-i*step);
   const sp=drift?Math.round(drift*(z/(spread/2))):0;
   if(i===0){c.p=Object.assign({},base,{d3:true,z3:z,dspd:sp});made.push(c);continue}
   const at=Math.max(0,S.tracks.findIndex(t=>t.id===c.track));
   const tr={id:S.tid++,k:"media",n:"طبقة عمق "+(i+1)};
   S.tracks.splice(at,0,tr);
   const cp=Object.assign({},c,{id:S.uid++,track:tr.id,p:Object.assign({},base,{d3:true,z3:z,dspd:sp})});
   if(c.kf)cp.kf=JSON.parse(JSON.stringify(c.kf));
   S.clips.push(cp);made.push(cp);
  }
  S.cam3=Object.assign({},(S.cam3||{}),{on:true,proj:1});
  S.sel=made[0].id;
  buildTL();insp();req();
  toast(n+" طبقة عمق من "+Math.round(spread/2)+" لـ −"+Math.round(spread/2)+" — الإسقاط اشتغل، حرّك الكاميرا");
  return made;
 }
 window.DSTK={split:split,layers:()=>S.clips.filter(c=>c.p&&c.p.d3&&c.type==="media")};
 /* زرار في لوحة الخصائص جنب «نسخة فوق الأصل» */
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  try{
   const el=document.getElementById("insp");if(!el||el.querySelector("#dsBtn"))return;
   const c=cur();if(!c||c.type!=="media")return;
   el.insertAdjacentHTML("beforeend",'<div style="margin-top:8px;display:flex;gap:6px;align-items:center;direction:rtl"><button id="dsBtn" style="flex:1;border-radius:14px">'+LBL+'</button><select id="dsN" style="width:70px;padding:4px"><option value="2">طبقتين</option><option value="3" selected>٣ طبقات</option><option value="4">٤ طبقات</option><option value="5">٥ طبقات</option><option value="6">٦ طبقات</option></select></div><div style="margin-top:6px;display:flex;gap:6px;align-items:center;direction:rtl"><span style="font-size:11px;color:#8b9bb8">سرعة كل طبقة (القريبة بتتحرك أكتر)</span><select id="dsSpd" style="flex:1;padding:4px"><option value="0" selected>ثابتة (زي الكاميرا بس)</option><option value="12">خفيفة</option><option value="25">متوسطة</option><option value="50">قوية</option></select></div>');
   document.getElementById("dsBtn").onclick=()=>{const s=document.getElementById("dsN"),v=document.getElementById("dsSpd");split(s?+s.value:3,1400,v?+v.value:0)};
  }catch(e){}
 });
})();
;
/* ==== expguard.js ==== */
/* ==========================================================
   expguard.js — حماية من التصدير الفاضي في الآخر
   قبل أي تصدير: لو نهاية التصدير بعد آخر محتوى في المشروع، بيظهر
   تحذير بالمدة بالأرقام، ومعاه اختيار: قصّر المدة، ثبّت آخر فريم،
   أو كمّل زي ما هو. الافتراضي إنه ميسيبكش تصدّر فريمات فاضية بالساكت.

   وكمان حارس «المشروع فاضي»: لو مفيش أي كليب على التايم لاين، أو
   الصيغة صوت بس ومفيش أي كليب فيه صوت، التصدير بيوقف بنافذة عربية
   مفهومة بدل ما يرمي رسالة خام زي
   Cannot read properties of null (reading 'numberOfChannels').
   ========================================================== */
(function(){
 if(window.__expGuard)return;window.__expGuard=1;
 const rawStart=expStart, rawDraw=draw, rawRun=expRun;
 function lastContent(){
  /* آخر محتوى = أطول نهاية على كل المسارات: صورة/فيديو/نص/شكل/استوديو/صوت/مؤثرات.
     قبل كده كنا بنتجاهل الصوت والمؤثرات، فمشروع فيه موسيقى لآخر ثانية كان بيتحسب فاضي في آخره. */
  let e=0;
  for(const c of (S.clips||[])){
   if(!c)continue;
   const b=+c.start||0,d=+c.dur||0;
   if(b+d>e)e=b+d;
  }
  return e;
 }
 function ask(msg,labels){
  return new Promise(res=>{
   /* تحصين: أي مسار بيبدأ تصدير (زرار، أداة داخلية، كود مستقبلي) لازم يبان له إن
      التصدير واقف مستني إجابة، مش واقف لوحده من غير سبب. */
   try{const b=document.getElementById("exSt");if(b)b.textContent="التصدير مستني إجابتك على سؤال قبل البدء — اختار من النافذة اللي فوق";window.__EXPSTAGE="expguard-wait"}catch(e){}
   const o=document.createElement("div");
   o.id="expGuardOv";
   o.style.cssText="position:fixed;inset:0;z-index:400;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px";
   o.innerHTML='<div style="max-width:460px;width:100%;background:#151a2b;border:1px solid #2a3350;border-radius:16px;padding:14px;direction:rtl">'
    +'<h3 style="margin:0 0 8px;font-size:15px">قبل التصدير</h3>'
    +'<p id="egMsg" style="margin:0 0 12px;font-size:12.5px;line-height:1.8;color:#cbd6ea"></p>'
    +labels.map((L,i)=>'<button id="egB'+i+'" style="width:100%;margin-top:6px;padding:9px;border-radius:12px;border:1px solid #2a3350;background:'+(i===0?"#1d4ed8":"#1b2136")+';color:#fff;font-size:12.5px;cursor:pointer">'+L+'</button>').join("")
    +'</div>';
   document.body.appendChild(o);
   o.querySelector("#egMsg").textContent=msg;
   labels.forEach((L,i)=>{const b=o.querySelector("#egB"+i);if(b)b.onclick=()=>{o.remove();try{window.__EXPSTAGE="";}catch(e){};res(i)}});
  });
 }
 expStart=async function(norm){
  try{
   norm=norm||{};
   if(await blockIfEmpty(norm.container||"mp4"))return null;
   const t0=Math.max(0,+norm.t0||0), t1=Math.min(+norm.t1||S.dur,S.dur), last=lastContent();
   if(last>0.01 && t1>last+0.05 && t1-t0>0.1){
    const empty=+(t1-last).toFixed(2);
    const msg="التصدير لآخر "+t1.toFixed(2)+" ثانية، وآخر حاجة في المشروع بتخلص عند "+last.toFixed(2)+" ثانية. "
      +"يعني آخر "+empty+" ثانية هتطلع فاضية (سودة).";
    const pick=await ask(msg,["قصّر المدة لـ "+last.toFixed(2)+" ثانية","ثبّت آخر فريم لحد النهاية","كمّل زي ما هو (هيكون فيه فاضي في الآخر)"]);
    if(pick===0)norm=Object.assign({},norm,{t1:last});
    else if(pick===1)window.__EXPHOLD_END=last;
   }
  }catch(e){console.error("expguard",e)}
  return await rawStart(norm)
 };
 draw=function(cx,t,w,h,s,o){
  if(window.__EXPHOLD_END!=null && t>window.__EXPHOLD_END-0.001)t=window.__EXPHOLD_END-0.001;
  return rawDraw(cx,t,w,h,s,o);
 };
 /* علامة «ثبّت آخر فريم» لازم تفضل شغالة طول التصدير، فبتتشال لما expRun يخلص */
 expRun=async function(X){try{return await rawRun(X)}finally{window.__EXPHOLD_END=null}};
 /* ---------- حارس «المشروع فاضي» ----------
    كل مسارات التصدير السبعة (MP4/WebM/MOV/MKV/WAV/M4A/MP3) بتبدأ من زرار
    «ابدأ التصدير» في نافذة التصدير، فالحارس بيتعلّق على الزرار ده نفسه:
    بيشتغل قبل أي شغل (وقبل أي رسالة خطأ خام) وبيقفل التصدير بنافذة عربية.
    كمان على expStart لأي مسار تاني بينادي التصدير من غير النافذة. */
 const AUDIO_ONLY={wav:1,m4a:1,mp3:1};
 function projectState(){
  try{
   const cl=(S.clips||[]).filter(c=>c&&c.type);
   return {n:cl.length,audio:cl.filter(c=>c.type==="audio"||c.type==="media"||(c.type==="studio"&&c.st&&c.st.tool)).length};
  }catch(e){return {n:0,audio:0}}
 }
 function emptyInfo(kind){
  const k=String(kind||"").toLowerCase(),st=projectState();
  if(!st.n)return {t:"المشروع فاضي — مفيش حاجة تتصدّر",m:"التايم لاين مفيش عليه أي كليب. ضيف فيديو أو صورة أو نص أو صوت الأول، وبعدين ابدأ التصدير."};
  if(AUDIO_ONLY[k]&&!st.audio)return {t:"مفيش صوت في المشروع",m:"صيغة "+k.toUpperCase()+" بتصدّر الصوت بس، ومفيش على التايم لاين أي كليب فيه صوت. ضيف كليب صوت أو فيديو فيه صوت — أو اختار MP4 أو WebM."};
  return null;
 }
 function tell(info){
  return new Promise(res=>{
   const o=document.createElement("div");
   o.id="expEmptyOv";
   o.style.cssText="position:fixed;inset:0;z-index:420;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px";
   o.innerHTML='<div style="max-width:440px;width:100%;background:#151a2b;border:1px solid #2a3350;border-radius:16px;padding:16px;direction:rtl">'
    +'<h3 id="egTitle" style="margin:0 0 8px;font-size:15px;color:#ffd9a8"></h3>'
    +'<p id="egBody" style="margin:0 0 12px;font-size:12.5px;line-height:1.9;color:#cbd6ea"></p>'
    +'<button type="button" id="egOk" style="width:100%;padding:9px;border-radius:12px;border:1px solid #2a3350;background:#1d4ed8;color:#fff;font-size:12.5px;cursor:pointer">تمام</button>'
    +'</div>';
   document.body.appendChild(o);
   o.querySelector("#egTitle").textContent=info.t;
   o.querySelector("#egBody").textContent=info.m;
   const done=()=>{try{o.remove()}catch(e){};res()};
   o.querySelector("#egOk").onclick=done;
   o.onclick=e=>{if(e.target===o)done()};
  });
 }
 async function blockIfEmpty(kind){
  const info=emptyInfo(kind);
  if(!info)return false;
  try{const b=document.getElementById("exSt");if(b)b.textContent=info.t+" — التصدير ما بدأش";window.__EXPSTAGE="expguard-empty"}catch(e){}
  try{toast(info.t)}catch(e){}
  try{console.warn("[expguard] "+info.t)}catch(e){}
  await tell(info);
  return true;
 }
 function dialogKind(){try{const k=document.getElementById("exKind");return k?String(k.value||""):""}catch(e){return ""}}
 const rawDlg=window.expDialog;
 window.expDialog=function(){
  const r=rawDlg.apply(this,arguments);
  try{
   const go=document.getElementById("exGo");
   if(go&&!go.__egGuard){
    const h=go.onclick;
    go.onclick=async function(){if(await blockIfEmpty(dialogKind()))return;return h?h.apply(this,arguments):undefined};
    go.__egGuard=1;
   }
  }catch(e){try{console.warn("expguard dialog",e)}catch(_){}}
  return r;
 };
 window.EXPGUARD={lastContent,emptyInfo,blockIfEmpty,projectState};
})();
;
/* ==== expres.js ==== */
/* Goby mon — دقة التصدير: من مقاس المشروع لحد 4K، زائد مقاس مخصص وقفل النسبة */
(function(){
 if(window.__EXPRES)return;window.__EXPRES=1;
 const ev=n=>Math.max(2,Math.round((+n||0)/2)*2);
 const R={mode:"proj",cw:1920,ch:1080};
 window.EXPRES=R;
 try{const j=JSON.parse(localStorage.getItem("goby.expres")||"null");
  if(j&&typeof j==="object"){if(["proj","1080","1440","2160","custom"].indexOf(j.mode)>=0)R.mode=j.mode;
   if(j.cw>0)R.cw=ev(j.cw);if(j.ch>0)R.ch=ev(j.ch)}}catch(e){}
 R.compat=true;
 try{if(localStorage.getItem("goby.expcompat")==="0")R.compat=false}catch(e){}
 window.EXPCOMPAT=R.compat;
 R.save=()=>{try{localStorage.setItem("goby.expres",JSON.stringify({mode:R.mode,cw:R.cw,ch:R.ch}))}catch(e){}};
 R.saveCompat=()=>{try{localStorage.setItem("goby.expcompat",R.compat?"1":"0")}catch(e){}};
 /* المقاس الحقيقي للتصدير: الضلع الأصغر = الهدف، والنسبة تفضل زي المشروع */
 R.target=function(){
  const w=Math.max(2,S.w|0),h=Math.max(2,S.h|0);
  if(R.mode==="custom"){const t={w:ev(R.cw),h:ev(R.ch)};return (t.w===w&&t.h===h)?null:t}
  if(R.mode==="proj")return null;
  const short=+R.mode||0;if(!short)return null;
  const s=short/Math.min(w,h),t={w:ev(w*s),h:ev(h*s)};
  if(t.w===w&&t.h===h)return null;
  return t;
 };
 R.label=function(t){if(!t)return S.w+"×"+S.h+" (مقاس المشروع)";
  const name=R.mode==="2160"?"4K":(R.mode==="1440"?"1440p":(R.mode==="1080"?"1080p":"مخصص"));
  return t.w+"×"+t.h+" ("+name+")"};
 R.px=t=>(t?t.w*t.h:(S.w*S.h));
 /* التصدير نفسه: بنبدّل مقاس المشروع لحظة بدء التصدير بس (كل الرسم والترميز بيقرأ منه) */
 const rawStart=window.expStart;
 window.expStart=async function(norm){
  const t=R.target();if(!t)return rawStart.apply(this,arguments);
  const ow=S.w,oh=S.h,oq=window.QBR;
  S.w=t.w;S.h=t.h;
  try{window.QBR=Math.max(oq||1,Math.min(3,(t.w*t.h)/3.5e6))}catch(e){}
  try{return await rawStart.apply(this,arguments)}
  finally{
   S.w=ow;S.h=oh;try{window.QBR=oq}catch(e){}
   /* تحقق: حالة المشروع لازم ترجع زي ما كانت بالحرف — لو اختلفت بنقولها في سجل التصدير */
   try{ if((S.w!==ow||S.h!==oh)&&window.EXPLOGPUSH) EXPLOGPUSH("تحذير: مقاس المشروع ما رجعش لحاله ("+S.w+"×"+S.h+" بدل "+ow+"×"+oh+")",'err') }catch(e){}
  }
 };
 /* صف الدقة جوه نافذة التصدير */
 const PRES=[["proj","المشروع"],["1080","1080p"],["1440","1440p"],["2160","4K"],["custom","مخصص"]];
 function build(el){
  if(el.querySelector("#exResSeg"))return;
  const box=document.createElement("div");box.id="exResBox";
  box.innerHTML=`<label class="ds-lab">دقة التصدير</label>
   <div class="ds-seg" id="exResSeg">${PRES.map(([v,l])=>`<button type="button" data-v="${v}" class="${v===R.mode?"on":""}">${l}</button>`).join("")}</div>
   <div class="ds-row" id="exResCustom" style="display:${R.mode==="custom"?"flex":"none"};gap:6px;align-items:center">
    <input id="exResW" class="ds-in" type="number" min="16" max="7680" step="2" value="${R.cw}" style="flex:1;min-width:0">
    <span style="opacity:.7">×</span>
    <input id="exResH" class="ds-in" type="number" min="16" max="7680" step="2" value="${R.ch}" style="flex:1;min-width:0">
    <label class="ds-chk" style="margin:0;flex:0 0 auto"><input type="checkbox" id="exResLock" checked><span>قفل النسبة</span></label>
   </div>
   <label class="ds-lab" style="margin-top:8px">توافق الملف</label>
   <label class="ds-chk" style="margin:0"><input type="checkbox" id="exCompat" ${R.compat?"checked":""}><span>يفتح ويتبعت في أي مكان (H.264 + AAC)</span></label>
   <p class="ds-note" id="exCompatNote" style="margin:2px 0 0"></p>
   <p class="ds-note" id="exResNote" style="margin:4px 0 0"></p>`;
  const anchor=el.querySelector("#exInfo");
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor);else el.appendChild(box);
  const seg=box.querySelector("#exResSeg"),cus=box.querySelector("#exResCustom");
  const note=box.querySelector("#exResNote");
  const cbox=box.querySelector("#exCompat"),cnote=box.querySelector("#exCompatNote");
  let aacOk=null;
  const compatNote=()=>{
   if(!cnote)return;
   if(!R.compat){cnote.textContent="من غير التحويل: الصوت بيتكتب Opus جوه MP4 — أسرع شوية، بس واتساب وبعض برامج المونتاج بترفضه.";return}
   if(aacOk===null){cnote.textContent="بنتأكد من ترميز الصوت…";return}
   cnote.textContent=aacOk
    ? "المتصفح بيدعم AAC: الفيديو H.264 والصوت AAC، والملف بيبدأ يشتغل من أول ثانية (faststart)."
    : "المتصفح مش بيدعم ترميز AAC، فهنحوّل الصوت بعد التصدير بمحرك ffmpeg المدمج (ثواني، وأول مرة بس بيحمّل المحرك). الملف النهائي H.264 + AAC زي أي فيديو عادي.";
  };
  if(cbox)cbox.onchange=()=>{R.compat=!!cbox.checked;window.EXPCOMPAT=R.compat;R.saveCompat();compatNote()};
  compatNote();
  (async()=>{try{aacOk=(await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported}catch(e){aacOk=false}compatNote()})();
  const refresh=()=>{
   const t=R.target(),px=R.px(t),base=S.w*S.h,ratio=px/Math.max(1,base);
   let s=R.label(t);
   if(t)s+=" • "+((px/1e6).toFixed(1))+" ميجا بكسل للفريم"+(ratio>1.05?(" • وقت أطول ~"+(ratio>4?(Math.round(ratio)):(Math.round(ratio*10)/10))+"× من مقاس المشروع"):"");
   if(!FASTOK)s+=" — التصدير السريع (WebCodecs) مش متاح على الجهاز ده، فالدقة دي هتترجع لمقاس المشروع";
   else if(t&&t.w*t.h>4.2e6&&(S.dur||0)>90)s+=" — 4K على مشروع طويل: الأفضل تصدّر جزء الأول وتتأكد";
   note.textContent=s;
   seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===R.mode));
   cus.style.display=R.mode==="custom"?"flex":"none";
   try{const k=el.querySelector("#exKind");if(k)k.dispatchEvent(new Event("change"))}catch(e){}
  };
  seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{
   R.mode=b.dataset.v;R.save();
   if(R.mode==="custom"&&R.cw===1920&&R.ch===1080){const t=R.target();R.cw=ev(S.w);R.ch=ev(S.h);box.querySelector("#exResW").value=R.cw;box.querySelector("#exResH").value=R.ch}
   dropPaused();refresh()});
  const wIn=box.querySelector("#exResW"),hIn=box.querySelector("#exResH"),lk=box.querySelector("#exResLock");
  const ar=()=>S.w/S.h;
  wIn.oninput=()=>{R.cw=ev(wIn.value);if(lk.checked)R.ch=ev(R.cw/ar()),hIn.value=R.ch;R.save();dropPaused();refresh()};
  hIn.oninput=()=>{R.ch=ev(hIn.value);if(lk.checked)R.cw=ev(R.ch*ar()),wIn.value=R.cw;R.save();dropPaused();refresh()};
  lk.onchange=()=>{if(lk.checked){R.ch=ev(R.cw/ar()),hIn.value=R.ch;R.save();dropPaused();refresh()}};
  el.__exResRefresh=refresh;

  /* خلي سطر المعلومات فوق يقول الدقة الحقيقية للتصدير مش دقة المشروع */
  try{
   const inf=el.querySelector("#exInfo");
   if(inf&&!inf.__exResObs){
    inf.__exResObs=1;
    const fix=()=>{
     const t=R.target();if(!t)return;
     const cur=inf.textContent||"";
     const want="الدقة "+t.w+"×"+t.h;
     const bad=new RegExp("الدقة "+S.w+"×"+S.h);
     if(bad.test(cur)&&cur.indexOf(want)<0){
      const qbr=Math.max(1,Math.min(3,(t.w*t.h)/3.5e6));
      let out=cur.replace(bad,want);
      out=out.replace(/(الحجم المتوقع ~ )([0-9.]+)/,(m,a,n)=>a+(Math.round(parseFloat(n)*qbr*10)/10));
      inf.textContent=out;
     }
    };
    new MutationObserver(()=>{try{fix()}catch(e){}}).observe(inf,{childList:true,characterData:true,subtree:true});
   }
  }catch(e){}
  refresh();
 }
 function dropPaused(){ /* تصدير متوقف بدقة تانية مايكملش بالدقة الجديدة */
  if(window.__EXPORTING)return;
  try{EXPPAUSED=null}catch(e){}
  try{if(window.EXPS)EXPS.clear()}catch(e){}
 }
 const rawDlg=window.expDialog;
 window.expDialog=function(){
  const r=rawDlg.apply(this,arguments);
  try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.el)build(EXPUI.el)}catch(e){console.warn("expres",e)}
  return r;
 };
 window.EXPRES_INFO=()=>({mode:R.mode,target:R.target(),label:R.label(R.target())});
})();
;
/* ==== physx.js ==== */
/* Goby mon — محرك فيزياء متزامن مع التايم لاين (سبرينج + بندول)
   القاعدة: الحالة بتتحسب من الوقت t لوحدها، مفيش حالة متخزنة ولا عشوائية،
   فالفريم المصدّر = الفريم اللي في المعاينة، وفتح المشروع تاني بيرجّع نفس الحركة. */
(function(){
 if(window.PHYS)return;
 const TAU=Math.PI*2;
 function clamp(v,a,b){return v<a?a:(v>b?b:v)}
 function num(v,d){v=+v;return isFinite(v)?v:d}

 /* بندول مخمّد (زاوية صغيرة): θ(t)=A·e^(−ζω t)·cos(ωd·t)+idle·sin(2π·f·t)
    len بالمتر (أو أي وحدة متسقة)، gravity 9.81 افتراضيًا، damp نسبة تخميد 0..1+ */
 function pendulum(o,t){
  o=o||{};
  const g=num(o.gravity,9.81),L=Math.max(.02,num(o.len,.5));
  const w0=Math.sqrt(g/L);                    // التردد الطبيعي
  const z=Math.max(0,num(o.damp,.08));        // تخميد
  const A=(num(o.angle0,0.28))*Math.PI/180;   // سعة البداية بالدرجات → راديان
  const wd=w0*Math.sqrt(Math.max(0,1-z*z))||w0;
  const swing=A*Math.exp(-z*w0*t)*Math.cos(wd*t);
  const idle=Math.max(0,num(o.idle,0))*Math.PI/180;      // sway خفيف مستمر
  const idleF=num(o.idleHz,.35);
  const drift=idle?idle*Math.sin(TAU*idleF*t):0;
  return {angle:(swing+drift)*180/Math.PI,swing:swing*180/Math.PI,drift:drift*180/Math.PI,
   // الزمن اللي بعده التأرجح بيبقى أقل من نص درجة
   settle:(A>0?(Math.log(Math.abs(A)*180/Math.max(.5,num(o.eps,.5)))/(z*w0||1)):0)};
 }
 /* سبرينج مخمّد بين from وto: حل مغلق (under/critical/over) */
 function spring(o,t){
  o=o||{};
  const from=num(o.from,0),to=num(o.to,1);
  const k=Math.max(1e-6,num(o.stiffness,120)),m=Math.max(1e-6,num(o.mass,1));
  const c=Math.max(0,num(o.damping,14));
  const w0=Math.sqrt(k/m),z=c/(2*Math.sqrt(k*m));
  const x0=from-to,v0=num(o.v0,0),d=x0;
  let x;
  if(z<1){const wd=w0*Math.sqrt(1-z*z);
   x=Math.exp(-z*w0*t)*(d*Math.cos(wd*t)+((v0+z*w0*d)/wd)*Math.sin(wd*t));}
  else if(Math.abs(z-1)<1e-6){x=(d+v0*t+w0*d*t)*Math.exp(-w0*t);}
  else{const r1=-w0*(z-Math.sqrt(z*z-1)),r2=-w0*(z+Math.sqrt(z*z-1));
   const c2=(v0-r1*d)/(r2-r1),c1=d-c2;x=c1*Math.exp(r1*t)+c2*Math.exp(r2*t);}
  return {value:to+x,offset:x,vel:0,overshoot:z<1?Math.abs(d)*Math.exp(-z*Math.PI/Math.sqrt(1-z*z)):0};
 }
 /* أول زمن بيستقر فيه (مش بيتحسب كاش، دالة نقية عشان تتست) */
 function settleTime(fn,o,tol,maxT){
  tol=num(tol,.004);maxT=num(maxT,8);
  const end=fn(o,maxT);const target=typeof end==="object"?(end.value!==undefined?end.value:0):end;
  let lo=0,hi=maxT;
  for(let i=0;i<40;i++){const mid=(lo+hi)/2;const v=fn(o,mid);
   const val=typeof v==="object"?(v.value!==undefined?v.value:v.angle):v;
   if(Math.abs(val-target)<tol)hi=mid;else lo=mid;}
  return hi;
 }
 window.PHYS={pendulum,spring,settleTime,clamp};
})();
;
/* ==== app.tail.js ==== */
/* باقي app.js الملزوق في آخر b5 (المصدر app.js مش بيوصله) — ده الكود الشغّال فعلاً؛
   متتحركش من مكانه: ترتيب التحميل بيعتمد على إنه بعد physx. */


/* ---- شريط علوي أيقونات فقط: كل زر بيبقى أيقونة موحّدة 26x26 والاسم في tooltip ---- */
(function(){
  if(window.__TOPICO)return; window.__TOPICO=1;
  var MAP={bDemoFast:'\u26A1',bDemoDoc:'\uD83C\uDF9E',bDemoTalk:'\uD83C\uDFAC',bCap:'\uD83D\uDCAC',bRec:'\u23FA',bASR:'\uD83C\uDF99',bImgMot:'\uD83D\uDDBC',bImgGen:'\u2728',bMore:'\u22EF',bSrt:'SRT'};
  var st=document.createElement('style'); st.id='topIco';
  st.textContent=
   '#top>button:not(#bExp){width:26px!important;min-width:26px!important;height:26px!important;padding:0!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;font-size:14px!important;line-height:1!important;border-radius:8px!important;background:#22242b!important;border:1px solid #33363e!important;color:#dfe2e8!important;overflow:hidden!important;flex:0 0 auto!important;box-shadow:none!important;background-image:none!important}'+
   '#top>button:not(#bExp):hover{background:#2c2f38!important;border-color:#4a4e58!important;color:#fff!important}'+
   '#top>#bSrt{font:800 8.5px/1 ui-monospace,monospace!important;letter-spacing:-.2px}'+
   '#top>#bExp{flex:0 0 auto!important;width:auto!important;min-width:118px!important;padding:4px 10px!important;height:26px!important;font-size:11.5px!important;border-radius:8px!important;white-space:nowrap!important}';
  document.head.appendChild(st);
  function fix(){
    Object.keys(MAP).forEach(function(k){
      var b=document.getElementById(k); if(!b)return;
      var t=(b.getAttribute('data-lab')||b.textContent||'').replace(/\s+/g,' ').trim();
      if(t&&t!==MAP[k])b.setAttribute('data-lab',t);
      var lab=b.getAttribute('data-lab')||k;
      if(b.title!==lab)b.title=lab;
      if(b.textContent!==MAP[k])b.textContent=MAP[k];
    });
  }
  fix(); setInterval(fix,700);
  document.addEventListener('DOMContentLoaded',fix);
})();


/* ---- أقسام لوحة الخصائص (زي كمتازيا) + شريط الكانفس العائم ---- */
(function(){
  if(window.__INSSEC)return; window.__INSSEC=1;
  var GROUPS=[
    ['توقيت',['start','dur','mdur','moff']],
    ['تحويل',['x','y','rot','w','h','size','al','weight','it','lh','ls']],
    ['النص',['text','font','numStyle']],
    ['تأثيرات بصرية',['col','stroke','sw','sw100','shc','shb','stroke2','hollow','filt','pal','c1','c2','sp','den']],
    ['تأثيرات صوتية',['vol','speed']],
    ['حركات',['anim','trIn','trOut','karaoke','kcol','roll','float','soft']]
  ];
  function keyOf(n){try{var e=n.querySelector&&n.querySelector('[data-p],[data-f]');if(e)return e.getAttribute('data-p')||e.getAttribute('data-f')||'';if(n.id)return n.id;}catch(_){}return '';}
  function groupOf(k){for(var i=0;i<GROUPS.length;i++)if(GROUPS[i][1].indexOf(k)>=0)return GROUPS[i][0];return '';}
  function mkhead(name){
    var d=document.createElement('div'); d.className='gmsec'; d.setAttribute('data-g',name);
    d.innerHTML='<span class="gmsc">▾</span><span class="gmst">'+name+'</span>';
    d.onclick=function(){
      var open=d.classList.toggle('closed'); var n=d.nextElementSibling;
      while(n&&!(n.classList&&n.classList.contains('gmsec'))){n.style.display=open?'none':'';n=n.nextElementSibling}
    };
    return d;
  }
  function run(){
    var el=document.getElementById('insp'); if(!el)return;
    var kids=Array.prototype.slice.call(el.children); if(!kids.length)return;
    if(kids.some(function(k){return k.classList&&k.classList.contains('gmsec')}))return;
    var ORDER=['توقيت','تحويل','النص','تأثيرات بصرية','تأثيرات صوتية','حركات','خصائص أخرى'];
    var frag=document.createDocumentFragment(), buckets={}, i=0, cur=null;
    for(;i<kids.length;i++){
      var k=kids[i];
      if(k.classList&&(k.classList.contains('inspSec')||k.classList.contains('inspName'))){frag.appendChild(k);continue}
      var isBox=(k.id==='insG')||(k.classList&&k.classList.contains('insG'))||!!(k.querySelector&&k.querySelector('.insG'));
      var g=isBox?'خصائص أخرى':(groupOf(keyOf(k))||cur||'خصائص أخرى'); cur=g;
      (buckets[g]=buckets[g]||[]).push(k);
    }
    ORDER.forEach(function(g){ if(!buckets[g])return; frag.appendChild(mkhead(g)); buckets[g].forEach(function(n){frag.appendChild(n)}) });
    Object.keys(buckets).forEach(function(g){ if(ORDER.indexOf(g)>=0)return; frag.appendChild(mkhead(g)); buckets[g].forEach(function(n){frag.appendChild(n)}) });
    el.innerHTML=''; el.appendChild(frag);
  }
  var pend=0,busy=0;
  function hook(){ if(pend||busy)return; pend=1; requestAnimationFrame(function(){pend=0;if(busy)return;busy=1;try{run()}catch(e){}busy=0}) }
  function attach(){ var el=document.getElementById('insp'); if(!el||el.__secObs)return; el.__secObs=1;
    new MutationObserver(hook).observe(el,{childList:true,subtree:false}); }
  attach(); setTimeout(attach,1500); setTimeout(attach,4000);
  var st=document.createElement('style'); st.id='secCss';
  st.textContent=
   '#insp .gmsec{display:flex;align-items:center;gap:6px;margin:8px -2px 4px;padding:4px 6px;border-radius:7px;background:#20222a;border:1px solid #2f323b;cursor:pointer;user-select:none}'+
   '#insp .gmsec:hover{background:#262932}'+
   '#insp .gmsec .gmsc{font-size:9px;color:#8b909b;transition:transform .15s}'+
   '#insp .gmsec.closed .gmsc{transform:rotate(-90deg)}'+
   '#insp .gmsec .gmst{font:800 11.5px/1.2 Cairo,sans-serif;color:#d8dbe2;letter-spacing:.2px}'+
   '@media(min-width:821px){#prev{position:relative!important}'+
   '#prev>#ctl{position:absolute!important;bottom:12px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:auto!important;max-width:calc(100% - 28px)!important;background:#1b1d23f2!important;border:1px solid #3a3d45!important;border-radius:14px!important;box-shadow:0 10px 28px #000b!important;padding:4px 10px!important;z-index:20!important;overflow:visible!important}}';
  document.head.appendChild(st);
})();


/* ---- لوحات الشمال قابلة للقفل: X + Esc + سكرول جوه الحدود + حالة محفوظة ---- */
(function(){
  if(window.__PANELX)return; window.__PANELX=1;
  var LS='gmPanels';
  function st(){try{return JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){return{}}}
  function sv(o){try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}}
  var ST=st();

  var css=document.createElement('style'); css.id='panelxCss';
  css.textContent=
   /* سكرول جوه الحدود */
   'html body #lib>#grid{overflow-y:auto!important;overflow-x:hidden!important}'+
   'html body #lib>#medialib{overflow:hidden!important;min-height:0!important}'+
   'html body #lib>#medialib .ml-grid{overflow-y:auto!important;overflow-x:hidden!important;min-height:0!important}'+
   'html body #insp{overflow-y:auto!important;overflow-x:hidden!important}'+
   'html body #insp *{max-width:100%!important;box-sizing:border-box!important}'+
   'html body #insp label{white-space:normal!important;overflow-wrap:anywhere!important;line-height:1.35!important}'+
   'html body #insp .row{display:flex!important;gap:6px!important;flex-wrap:wrap!important}'+
   'html body #insp .row>div{flex:1 1 0!important;min-width:0!important}'+
   'html body #insp input,html body #insp select{min-width:0!important;width:100%!important}'+
   /* زر X */
   '.gmbar{display:flex;align-items:center;justify-content:space-between;gap:6px;position:sticky;top:0;z-index:39;background:#1c1e25;border-bottom:1px solid #2f323b;padding:3px 4px;margin:-4px -4px 4px;border-radius:6px}'+
   '.gmbar b{font:800 11.5px/1.2 Cairo,sans-serif;color:#d8dbe2}'+
   '.gmX{position:static;top:3px;inset-inline-end:3px;width:20px;height:20px;border-radius:6px;border:1px solid #3a3d45;background:#22242b;color:#cfd3da;font:700 12px/1 Cairo,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:40;padding:0;flex:0 0 auto}'+
   '.gmX:hover{background:#b3261e;border-color:#b3261e;color:#fff}'+
   'html body #lib>#grid{position:relative!important}'+
   'html body #medialib{position:relative!important}'+
   'html body #insp{position:relative!important}'+
   /* إغلاق لوحة اليمين */
   'body.noinsp #insp{display:none!important}'+
   '@media(min-width:821px){body.noinsp #app{grid-template-columns:76px 1fr 0!important}}'+
   /* إغلاق صندوق مكتبة الوسائط */
   'body.nomedialib #medialib{display:none!important}'+
   'html body.nomedialib #lib{grid-template-rows:minmax(0,1fr)!important}';
  document.head.appendChild(css);

  function mkX(id,fn,label){
    var b=document.createElement('button'); b.className='gmX'; b.id=id; b.type='button';
    b.textContent='\u2715'; b.title=label||'اقفل اللوحة';
    b.onclick=function(ev){ev.preventDefault();ev.stopPropagation();fn()};
    return b;
  }
  function closeGrid(){ try{gPanel(false)}catch(e){} document.body.classList.remove('gp'); ST.grid=0; sv(ST); }
  function closeMedialib(){ document.body.classList.add('nomedialib'); ST.mlib=0; sv(ST); }
  function closeInsp(){ document.body.classList.add('noinsp'); ST.insp=0; sv(ST); }

  function ensure(){
    var g=document.getElementById('grid');
    if(g&&!document.getElementById('gridX')){
      var bar=document.createElement('div'); bar.className='gmbar'; bar.id='gridBar';
      var t=document.createElement('b'); t.textContent=({media:'مكتبة الوسائط',text:'النصوص',fx:'التأثيرات',trans:'الانتقالات',filt:'الفلاتر',audio:'الأصوات',bg:'الخلفيات',shape:'الأشكال',cap:'الكابشن',icons:'الأيقونات',flags:'الأعلام'}[tab]||'المكتبة');
      bar.appendChild(t); bar.appendChild(mkX('gridX',closeGrid)); g.insertBefore(bar,g.firstChild);
    }
    var m=document.getElementById('medialib');
    if(m&&!document.getElementById('mlX')){ var hd=m.querySelector('.ml-hd'); (hd||m).appendChild(mkX('mlX',closeMedialib)); }
    var i=document.getElementById('insp');
    if(i&&!document.getElementById('inspX')){ var ib=document.createElement('div'); ib.className='gmbar'; ib.id='inspBar';
      ib.appendChild(mkX('inspX',closeInsp)); i.insertBefore(ib,i.firstChild); }
  }
  var busy=0;
  function hook(){ if(busy)return; busy=1; requestAnimationFrame(function(){busy=0;try{ensure()}catch(e){}}) }
  function attach(){
    ['grid','medialib','insp'].forEach(function(id){
      var el=document.getElementById(id); if(!el||el.__pxObs)return; el.__pxObs=1;
      try{new MutationObserver(hook).observe(el,{childList:true})}catch(e){}
    });
  }
  attach(); setTimeout(attach,800); setTimeout(attach,2500);

  /* Esc يقفل أعلى حاجة مفتوحة */
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    if(document.querySelector('dialog[open]'))return;
    if(document.body.classList.contains('gp')){closeGrid();e.stopPropagation();return}
    if(!document.body.classList.contains('noinsp')){closeInsp();e.stopPropagation();return}
  },true);

  /* استرجاع الحالة */
  try{
    if(ST.grid===1&&typeof tab==='string'){ document.body.classList.add('gp'); }
    if(ST.mlib===0)document.body.classList.add('nomedialib');
    if(ST.insp===0)document.body.classList.add('noinsp');
  }catch(e){}

  /* فتح تاب تاني يقفل اللي قبله: مكتبة الوسائط تظهر مع تاب الميديا بس */
  var _bt=window.buildTabs;
  if(typeof _bt==='function'){
    window.buildTabs=function(){
      _bt.apply(null,arguments);
      try{
        if(typeof tab==='string'&&tab!=='media')document.body.classList.add('nomedialib');
        else if(ST.mlib!==0)document.body.classList.remove('nomedialib');
      }catch(e){}
    };
  }
})();



/* ---- لوحة اليمين: تابات (الخصائص / التأثيرات / الأخطاء) — الخصائص بتاعة العنصر المحدد بس ---- */
(function(){
  if(window.__RIGHTTABS)return; window.__RIGHTTABS=1;
  var LSK='gmRightTab';
  var RT=localStorage.getItem(LSK)||'set';
  var NAMES={set:'الخصائص',fx:'التأثيرات',err:'الأخطاء'};
  var order=['set','fx','err'];

  var css=document.createElement('style'); css.id='rtCss';
  css.textContent=
   'html body #insp{padding-top:0!important;display:flex!important;flex-direction:column!important}'+
   '#rightTabs{display:flex;gap:2px;flex-wrap:nowrap;padding:4px 3px;position:sticky;top:0;z-index:38;background:#1c1e25;border-bottom:1px solid #2f323b;flex:0 0 auto}'+
   '#rightTabs button{flex:1 1 0;min-width:0;font:700 9.5px/1.2 Cairo,sans-serif;padding:3px 1px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#b9bec8;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
   '#rightTabs button.on{background:#2fd47a;border-color:#2fd47a;color:#08130c}'+
   '#rightBody{padding:6px 4px;display:flex;flex-direction:column;gap:5px;overflow-y:auto;min-height:0}'+
   '#rightBody .rr{display:flex;align-items:center;gap:5px;padding:5px;border:1px solid #2f323b;border-radius:7px;background:#171920;cursor:pointer}'+
   '#rightBody .rr:hover{border-color:#2fd47a}'+
   '#rightBody .rr b{font:700 11px/1.3 Cairo,sans-serif;color:#dde1e8;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
   '#rightBody .rr i{font:400 9.5px/1 Cairo,sans-serif;color:#8b909b;flex:0 0 auto}'+
   '#rightBody .rrx{width:18px;height:18px;flex:0 0 auto;border-radius:5px;border:1px solid #3a3d45;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0}'+
   '#rightBody .rrx:hover{background:#b3261e;border-color:#b3261e;color:#fff}'+
   '#rightBody select{width:100%;font:700 11px/1.5 Cairo,sans-serif;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#dfe2e8;padding:5px}'+
   '#rightBody .gmnone{font:400 11px/1.7 Cairo,sans-serif;color:#8b909b;padding:6px 2px}'+
   'body.rtx #insp>*:not(#rightTabs):not(#inspBar):not(#rightBody){display:none!important}';
  document.head.appendChild(css);

  function errlog(){ if(!window.__ERRLOG){window.__ERRLOG=[]; window.addEventListener('error',function(e){try{window.__ERRLOG.push(String(e.message||'error'))}catch(_){}});} return window.__ERRLOG }
  function row(name,sub,onx,onclick){
    var d=document.createElement('div'); d.className='rr';
    var b=document.createElement('b'); b.textContent=name; d.appendChild(b);
    if(sub){var i=document.createElement('i'); i.textContent=sub; d.appendChild(i)}
    if(onx){var x=document.createElement('button'); x.className='rrx'; x.textContent='\u2715'; x.title='شيل'; x.onclick=function(ev){ev.stopPropagation();onx()}; d.appendChild(x)}
    if(onclick)d.onclick=onclick;
    return d;
  }
  function body(){
    var b=document.createElement('div'); b.id='rightBody';
    if(RT==='fx'){
      var c=null; try{c=sel()}catch(e){}
      if(!c){b.innerHTML='<div class="gmnone">اختار عنصر من التايم لاين عشان تشوف تأثيراته.</div>';return b}
      var cur=[];
      if(c.filt&&c.filt!=='none')cur.push(['فلتر: '+((window.FILT&&FILT[c.filt]&&FILT[c.filt][0])||c.filt),function(){snap();c.filt='none';insp();req();render(true)}]);
      if(c.trIn&&c.trIn!=='none')cur.push(['دخول: '+((window.TRANS&&TRANS[c.trIn]&&TRANS[c.trIn].n)||c.trIn),function(){snap();c.trIn='none';insp();req();render(true)}]);
      if(c.p&&c.p.anim&&c.p.anim!=='none')cur.push(['حركة نص: '+c.p.anim,function(){snap();c.p.anim='none';insp();req();render(true)}]);
      if(c.trOut&&c.trOut!=='none')cur.push(['خروج: '+((window.TRANS&&TRANS[c.trOut]&&TRANS[c.trOut].n)||c.trOut),function(){snap();c.trOut='none';insp();req();render(true)}]);
      if(!cur.length)b.innerHTML='<div class="gmnone">مفيش تأثيرات على العنصر ده.</div>';
      else cur.forEach(function(p){b.appendChild(row(p[0],'مطبّق',p[1]))});
      var selEl=document.createElement('select');
      var o0=document.createElement('option'); o0.value=''; o0.textContent='+ ضيف تأثير…'; selEl.appendChild(o0);
      try{Object.keys(FILT).forEach(function(k){if(FILT[k][1]!=='none'){var o=document.createElement('option');o.value='filt:'+k;o.textContent='فلتر — '+FILT[k][0];selEl.appendChild(o)}})}catch(e){}
      try{Object.keys(TRANS).forEach(function(k){if(k!=='none'){var o=document.createElement('option');o.value='tr:'+k;o.textContent='انتقال — '+TRANS[k].n;selEl.appendChild(o)}})}catch(e){}
      try{(window.TANIM||[]).forEach(function(v){if(v[0]&&v[0]!=='none'){var o=document.createElement('option');o.value='an:'+v[0];o.textContent='حركة — '+(v[1]||v[0]);selEl.appendChild(o)}})}catch(e){}
      selEl.onchange=function(){
        var v=selEl.value; if(!v)return; var q=v.split(':'); var k=q[0],n=q.slice(1).join(':');
        try{ snap(); if(k==='filt')c.filt=n; else if(k==='tr')c.trIn=n; else if(k==='an')c.p.anim=n; insp(); req(); }catch(e){}
        selEl.value=''; render(true);
      };
      b.appendChild(selEl);
      return b;
    }
    if(RT==='err'){
      var E=errlog();
      if(!E.length){b.innerHTML='<div class="gmnone">مفيش أخطاء مسجّلة في الجلسة دي.</div>';return b}
      E.slice(-40).reverse().forEach(function(m){b.appendChild(row(m,''))});
      return b;
    }
    return null;
  }

  var lastSig='';
  function render(force){
    var i=document.getElementById('insp'); if(!i)return;
    var c=null; try{c=sel()}catch(e){}
    var sig=RT+'|'+(c?c.id:'-')+'|'+(c?[c.filt||'',c.trIn||'',c.trOut||'',(c.p&&c.p.anim)||''].join(','):'')+'|'+i.children.length;
    if(!force&&sig===lastSig&&document.getElementById('rightTabs')&&((RT==='set')||document.getElementById('rightBody')))return;
    lastSig=sig;
    var tabs=document.getElementById('rightTabs');
    if(!tabs){
      tabs=document.createElement('div'); tabs.id='rightTabs';
      order.forEach(function(k){var x=document.createElement('button');x.dataset.k=k;x.textContent=NAMES[k];x.onclick=function(){RT=k;try{localStorage.setItem(LSK,k)}catch(e){}render(true)};tabs.appendChild(x)});
      i.insertBefore(tabs,i.firstChild);
    }
    Array.prototype.forEach.call(tabs.children,function(x){x.classList.toggle('on',x.dataset.k===RT)});
    var old=document.getElementById('rightBody'); if(old)old.remove();
    document.body.classList.toggle('rtx',RT!=='set');
    if(RT!=='set'){ var bd=body(); if(bd)i.appendChild(bd) }
  }
  var busy=0;
  function hook(){ if(busy)return; busy=1; requestAnimationFrame(function(){busy=0;try{render()}catch(e){}}) }
  function attach(){ var i=document.getElementById('insp'); if(!i||i.__rtObs)return; i.__rtObs=1; try{new MutationObserver(hook).observe(i,{childList:true})}catch(e){} render(true); }
  attach(); setTimeout(attach,900); setTimeout(attach,2600); setTimeout(attach,5200);
})();

/* ---- اختصارات كمتازيا: أسهم تحرّك العنصر المحدد (Shift = خطوة كبيرة) — لو مفيش تحديد ترجع للشريط الزمني ---- */
(function(){
  if(window.__ARROWS)return; window.__ARROWS=1;
  function typing(t){ if(!t)return false; var n=(t.tagName||'').toLowerCase(); return n==='input'||n==='textarea'||n==='select'||t.isContentEditable }
  document.addEventListener('keydown',function(e){
    if(e.key.indexOf('Arrow')!==0)return;
    if(typing(e.target))return;
    var c=null; try{c=sel()}catch(_){}
    if(!c)return;
    var step=e.shiftKey?0.05:0.005;
    if(!c.p)c.p={};
    if(c.p.x===undefined)c.p.x=0.5;
    if(c.p.y===undefined)c.p.y=0.5;
    var dx=0,dy=0;
    if(e.key==='ArrowLeft')dx=-step; else if(e.key==='ArrowRight')dx=step;
    else if(e.key==='ArrowUp')dy=-step; else if(e.key==='ArrowDown')dy=step; else return;
    e.preventDefault(); e.stopPropagation();
    try{ if(typeof snap==='function')snap(); }catch(_){}
    c.p.x=Math.max(-0.5,Math.min(1.5,c.p.x+dx));
    c.p.y=Math.max(-0.5,Math.min(1.5,c.p.y+dy));
    try{req()}catch(_){}
    try{insp()}catch(_){}
  },true);
})();

/* ---- تاب بريسيتات الحركة: كاميرا / نص / انتقالات / تأثيرات — كل بريست بيولّد كيفريمز حقيقية على الكليب ---- */
(function(){
  if(window.__GMPRE)return; window.__GMPRE=1;
  function kf2(c,pairs){ var kf={}; Object.keys(pairs).forEach(function(k){ var a=pairs[k]; kf[k]=a.map(function(v){return [Math.round(v[0]*c.dur*1000)/1000, v[1], 'ease']}) }); return kf }
  function cam(c,mode){
    var d=c.dur;
    if(mode==='zin')  return kf2(c,{sc:[[0,1],[d,1.28]]});
    if(mode==='zout') return kf2(c,{sc:[[0,1.28],[d,1]]});
    if(mode==='push') return kf2(c,{sc:[[0,1],[d,1.18]],y:[[0,0.52],[d,0.47]]});
    if(mode==='pull') return kf2(c,{sc:[[0,1.18],[d,1]],y:[[0,0.47],[d,0.52]]});
    if(mode==='panlr')return kf2(c,{x:[[0,0.35],[d,0.65]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='panrl')return kf2(c,{x:[[0,0.65],[d,0.35]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='panud')return kf2(c,{y:[[0,0.35],[d,0.65]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='rotr') return kf2(c,{rot:[[0,0],[d,3]],sc:[[0,1.05],[d,1.05]]});
    if(mode==='rotl') return kf2(c,{rot:[[0,0],[d,-3]],sc:[[0,1.05],[d,1.05]]});
    if(mode==='ken')  return kf2(c,{sc:[[0,1],[d,1.22]],x:[[0,0.42],[d,0.58]],y:[[0,0.58],[d,0.45]]});
    if(mode==='shake1'||mode==='shake2'||mode==='shake3'||mode==='hand'){
      var amp=mode==='shake1'?0.006:mode==='shake2'?0.012:mode==='shake3'?0.02:0.003;
      var n=mode==='hand'?6:12, xs=[], ys=[], seed=mode==='hand'?3:7;
      for(var i=0;i<=n;i++){
        var t=d*i/n, r=Math.sin(i*seed*1.7+1)*Math.cos(i*seed*0.9);
        var r2=Math.cos(i*seed*2.3+2)*Math.sin(i*seed*1.1);
        var decay=mode==='hand'?1:(1-i/n*0.35);
        xs.push([t,0.5+r*amp*decay]); ys.push([t,0.5+r2*amp*decay]);
      }
      return {x:xs.map(function(a){return[a[0],a[1],'linear']}),y:ys.map(function(a){return[a[0],a[1],'linear']})};
    }
    return null;
  }
  function txt(c,mode){
    var d=c.dur;
    if(mode==='fade') return kf2(c,{op:[[0,0],[Math.min(.6,d*.25),1],[d,1]]});
    if(mode==='fadeout')return kf2(c,{op:[[0,1],[Math.max(0,d-.6),1],[d,0]]});
    if(mode==='slideup')return kf2(c,{y:[[0,0.62],[Math.min(.8,d*.3),0.5]]});
    if(mode==='pop') return kf2(c,{sc:[[0,0.6],[Math.min(.5,d*.2),1.06],[Math.min(.7,d*.3),1]]});
    if(mode==='wobble'){var xs=[],ys=[];for(var i=0;i<=10;i++){var t=d*i/10;xs.push([t,0.5+Math.sin(i*1.3)*0.012]);ys.push([t,0.5+Math.cos(i*1.1)*0.008])}return {x:xs.map(function(a){return[a[0],a[1],'ease']}),y:ys.map(function(a){return[a[0],a[1],'ease']})}}
    return null;
  }
  var GROUPS={
    'كاميرا':[['Zoom In','zin'],['Zoom Out','zout'],['Push In','push'],['Pull Out','pull'],['Pan ←→','panlr'],['Pan →←','panrl'],['Pan ↑↓','panud'],['Rotate ↻','rotr'],['Rotate ↺','rotl'],['Ken Burns','ken'],['اهتزاز خفيف','shake1'],['اهتزاز متوسط','shake2'],['اهتزاز قوي','shake3'],['Handheld','hand']],
    'نص':[['Fade In','fade'],['Fade Out','fadeout'],['Slide Up','slideup'],['Pop','pop'],['Wobble','wobble']],
    'انتقالات':[['Fade','fade'],['Slide','slide'],['Zoom','zoom'],['Wipe','wipe'],['Push','push']],
    'تأثيرات':[['أبيض وأسود','bw'],['سيبيا','sepia'],['بلور خفيف','blurS'],['حلم','dream'],['تباين','contrast']]
  };
  function apply(kind,mode){
    var c=null; try{c=sel()}catch(e){}
    if(!c)return toast('اختار كليب من التايم لاين الأول');
    try{snap()}catch(e){}
    if(kind==='كاميرا'){ var k=cam(c,mode); if(k){c.kf=Object.assign(c.kf||{},k)} }
    else if(kind==='نص'){ var t=txt(c,mode); if(t){c.kf=Object.assign(c.kf||{},t)} }
    else if(kind==='انتقالات'){ c.trIn=mode }
    else if(kind==='تأثيرات'){ c.filt=mode }
    try{buildTL();insp();req()}catch(e){}
    toast('اتطبّق: '+mode);
  }
  function grid(){
    var g=document.getElementById('grid'); if(!g)return;
    g.innerHTML='';
    Object.keys(GROUPS).forEach(function(grp){
      var h=document.createElement('div'); h.textContent=grp; h.style.cssText='grid-column:1/-1;font:800 11px/1.4 Cairo,sans-serif;color:#9aa1ad;padding:6px 2px 2px';
      g.appendChild(h);
      GROUPS[grp].forEach(function(it){
        var b=document.createElement('button'); b.className='it'; b.type='button';
        b.style.cssText='display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;font:700 11px/1.3 Cairo,sans-serif;color:#dfe2e8;background:#191b22;border:1px solid #2f323b;border-radius:9px;cursor:pointer;padding:4px';
        b.textContent=it[0];
        b.onclick=function(){apply(grp,it[1])};
        g.appendChild(b);
      });
    });
  }
  function hook(){
    var tabs=document.getElementById('tabs');
    if(tabs&&!document.getElementById('tabPre')){
      var t=document.createElement('button'); t.id='tabPre'; t.dataset.t='gmpre'; t.textContent='بريسيتات';
      t.onclick=function(){ try{tab='gmpre';buildTabs();gPanel(true);grid()}catch(e){} };
      tabs.appendChild(t);
    }
    var _bg=window.buildGrid;
    if(_bg&&!_bg.__preWrapped){
      var w=function(){ _bg.apply(null,arguments); try{ if(tab==='gmpre') grid() }catch(e){} };
      w.__preWrapped=1; window.buildGrid=w;
    }
  }
  hook(); setTimeout(hook,1200); setTimeout(hook,3500);
})();

/* ---- قوايم كليك يمين (كمتازيا): كليب / مساحة فاضية / الكانفس / رأس تراك — بلغتين ---- */
(function(){
  if(window.__GMCM)return; window.__GMCM=1;
  function EN(){ try{ return (window.LANG==='en')||String(document.documentElement.lang||'').toLowerCase().indexOf('en')===0 }catch(e){return false} }
  function L(a,e){ return EN()?e:a }
  var M=null;
  function close(){ if(M){M.remove();M=null} }
  function open(x,y,items){
    close();
    var m=document.createElement('div'); m.id='gmCM';
    m.style.cssText='position:fixed;z-index:99999;min-width:200px;background:#1b1d24;border:1px solid #3a3d45;border-radius:10px;box-shadow:0 16px 40px #000c;padding:4px;direction:'+(EN()?'ltr':'rtl');
    items.forEach(function(it){
      if(it==='-'){var hr=document.createElement('div');hr.style.cssText='height:1px;background:#2f323b;margin:3px 2px';m.appendChild(hr);return}
      var b=document.createElement('button'); b.type='button';
      b.style.cssText='display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;padding:6px 8px;border:0;background:transparent;color:#e3e6ec;font:600 12px/1.3 Cairo,sans-serif;border-radius:7px;cursor:pointer;text-align:'+(EN()?'left':'right');
      var t=document.createElement('span'); t.textContent=it[0]; b.appendChild(t);
      if(it[2]&&it[2]!==it[0]){var k=document.createElement('i');k.style.cssText='font:400 10px/1 ui-monospace,monospace;color:#8b909b;font-style:normal';k.textContent=it[2];b.appendChild(k)}
      b.onmouseenter=function(){b.style.background='#2fd47a';b.style.color='#08130c'};
      b.onmouseleave=function(){b.style.background='transparent';b.style.color='#e3e6ec'};
      b.onclick=function(){ close(); try{ it[1]() }catch(e){ try{toast('مش متاح: '+e.message)}catch(_){} } };
      m.appendChild(b);
    });
    document.body.appendChild(m); M=m;
    var r=m.getBoundingClientRect();
    m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-6))+'px';
    m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-6))+'px';
  }
  document.addEventListener('pointerdown',function(e){ if(M&&!e.target.closest('#gmCM'))close() },true);
  document.addEventListener('keydown',function(e){ if(e.key==='Escape')close() },true);

  function patchCM(){
    if(typeof showCM!=='function'||showCM.__gmPatched)return;
    var _s=showCM;
    window.showCM=function(x,y,c){
      _s.apply(null,arguments);
      try{
        var cm=document.getElementById('cm'); if(!cm||!c)return;
        var add=function(label,fn,key){
          var b=document.createElement('button'); b.type='button';
          b.innerHTML='<span>'+label+'</span>'+(key?'<i style="font-style:normal;color:#8b909b;font-size:10px">'+key+'</i>':'');
          b.onclick=function(){ try{hideCM()}catch(e){}; try{fn()}catch(e){try{toast('مش متاح')}catch(_){}} };
          cm.insertBefore(b,cm.firstChild);
        };
        if(c.type==='media'||c.type==='audio'){
          add(L('سرعة ٢x','Clip speed 2x'),function(){ snap(); c.p=c.p||{}; c.p.speed=2; buildTL(); insp(); req(); });
          add(L('سرعة ١.٥x','Clip speed 1.5x'),function(){ snap(); c.p=c.p||{}; c.p.speed=1.5; buildTL(); insp(); req(); });
          add(L('سرعة ٠.٥x','Clip speed 0.5x'),function(){ snap(); c.p=c.p||{}; c.p.speed=0.5; buildTL(); insp(); req(); });
        }
        add(L('حذف وسد الفراغ','Ripple delete'),function(){ ripple() },'Ctrl+Del');
        add(L('قص عند المؤشر','Split at playhead'),function(){ split() },'S');
      }catch(e){}
    };
    showCM.__gmPatched=1;
  }
  patchCM(); setTimeout(patchCM,1500); setTimeout(patchCM,4000);


  function clipItems(c){
    var it=[];
    it.push([L('قص عند المؤشر','Split at playhead'),function(){ try{S.sel=c.id}catch(e){} split() },'S']);
    it.push([L('نسخة','Duplicate'),function(){ try{S.sel=c.id;S.msel=[c.id]}catch(e){} dup() },'Ctrl+D']);
    it.push([L('حذف','Delete'),function(){ try{S.sel=c.id;S.msel=[c.id]}catch(e){} delSel() },'Delete']);
    it.push([L('حذف وسد الفراغ','Ripple delete'),function(){ try{S.sel=c.id}catch(e){} ripple() },'Ctrl+Del']);
    if(c.type==='media'||c.type==='audio'){
      it.push('-');
      [2,1.5,0.5].forEach(function(v){
        it.push([L('سرعة '+v+'x','Clip speed '+v+'x'),function(){ try{snap()}catch(e){} c.p=c.p||{}; c.p.speed=v; try{buildTL();insp();req();toast('السرعة '+v+'x')}catch(e){} }]);
      });
    }
    it.push('-');
    it.push([L('بريسيتات الحركة','Motion presets'),function(){ try{tab='gmpre';buildTabs();gPanel(true)}catch(e){} }]);
    return it;
  }

  function emptyItems(){
    return [
      [L('مسار فيديو جديد','Insert video track'),function(){ addTrack('media') }],
      [L('مسار صوت جديد','Insert audio track'),function(){ addTrack('audio') }],
      '-',
      [L('تحديد الكل','Select all'),function(){ selectAllClips() },'Ctrl+A'],
      [L('إلغاء التحديد','Deselect all'),function(){ setSel([],null) },'Ctrl+Shift+D']
    ];
  }
  function canvasItems(){
    return [
      [L('نسخة فوق الأصل','Duplicate'),function(){ dupStack() },'Ctrl+D'],
      [L('حذف','Delete'),function(){ delSel() },'Delete'],
      '-',
      [L('خصائص المشروع','Project settings'),function(){ try{setSel([],null);insp()}catch(e){} }]
    ];
  }
  function trackItems(tr){
    return [
      [L('مسار فوق','Insert track above'),function(){ addTrack(tr&&tr.k==='audio'?'audio':'media') }],
      [L('شيل المسار','Remove track'),function(){ if(tr)delTrack(tr.id) }]
    ];
  }
  document.addEventListener('contextmenu',function(e){
    try{
      if(e.target.closest('#cm')||e.target.closest('#gmCM'))return;
      var inTL=e.target.closest('#tl'), inNames=e.target.closest('#names'), inStage=e.target.closest('#stage')||e.target.closest('#cv');
      if(inNames){
        var kids=Array.prototype.slice.call(inNames.children).filter(function(n){return n.offsetHeight>0});
        var idx=kids.indexOf(e.target.closest('#names > *'));
        var tr=(idx>=0&&S.tracks[idx])?S.tracks[idx]:null;
        e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,trackItems(tr)); return;
      }
      if(inTL){
        var clipEl=e.target.closest('.clip');
        if(clipEl&&clipEl.dataset&&clipEl.dataset.id){
          var cid=+clipEl.dataset.id; var cc=S.clips.find(function(z){return z.id===cid});
          if(cc){ try{S.sel=cc.id;S.msel=[cc.id];buildTL();insp()}catch(_){}
            e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,clipItems(cc)); return; }
        }
        setTimeout(function(){ var cm=document.getElementById('cm'); if(cm&&cm.offsetParent)return;
          open(e.clientX,e.clientY,emptyItems()); },0);
        return;
      }
      if(inStage){
        e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,canvasItems()); return;
      }
    }catch(err){}
  },true);
})();

/* ---- أدوات الكانفس: تحديد / كروب / حجم / تدوير — المقابض بتتغيّر حسب الأداة ---- */
(function(){
  if(window.__CTOOLS)return; window.__CTOOLS=1;
  var KEY='gmCanvasTool';
  var T=(function(){try{return localStorage.getItem(KEY)||'scale'}catch(e){return 'scale'}})();
  window.__CTOOL=T;
  var NAMES={sel:'تحديد',group:'كروب',scale:'حجم',rot:'تدوير'};
  var ICON={sel:'➤',group:'▣',scale:'⤢',rot:'↻'};
  function setTool(t){ T=t; window.__CTOOL=t; try{localStorage.setItem(KEY,t)}catch(e){} paint(); try{req()}catch(e){} }
  window.__setCTool=setTool;
  window.__getCTool=function(){return T};

  var bar=document.createElement('div'); bar.id='ctools';
  bar.style.cssText='position:absolute;z-index:22;left:10px;bottom:64px;display:flex;gap:3px;padding:3px;border-radius:10px;background:#1b1d23f2;border:1px solid #3a3d45;box-shadow:0 8px 22px #000a;direction:rtl';
  Object.keys(NAMES).forEach(function(k){
    var b=document.createElement('button'); b.type='button'; b.dataset.tool=k;
    b.title=NAMES[k];
    b.style.cssText='width:30px;height:26px;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 13px/1 Cairo,sans-serif;cursor:pointer;padding:0';
    b.textContent=ICON[k];
    b.onclick=function(){ setTool(k) };
    bar.appendChild(b);
  });
  function mount(){ var p=document.getElementById('prev'); if(!p||document.getElementById('ctools'))return; p.appendChild(bar); paint(); }
  function paint(){
    Array.prototype.forEach.call(bar.children,function(b){
      var on=b.dataset.tool===T;
      b.style.background=on?'#2fd47a':'#22242b'; b.style.color=on?'#08130c':'#cfd3da'; b.style.borderColor=on?'#2fd47a':'#33363e';
    });
  }
  mount(); setTimeout(mount,800); setTimeout(mount,2500);

  /* إخفاء/إظهار المقابض حسب الأداة */
  var _sb=window.selBox;
  if(typeof _sb==='function'){
    window.selBox=function(){
      if(T==='rot'){
        var c=null;try{c=sel()}catch(e){}
        if(!c)return;
        var b=null;try{b=gbox(c)}catch(e){}
        if(!b)return;
        var k=kcss();
        cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
        var tp=toWorld(b,0,-b.h/2), rp=toWorld(b,0,rotOff(b,k));
        cx.beginPath();cx.moveTo(tp[0],tp[1]);cx.lineTo(rp[0],rp[1]);cx.strokeStyle="#2fd47a";cx.lineWidth=1.2*k;cx.stroke();
        var rr=6.5*k;cx.beginPath();cx.arc(rp[0],rp[1],rr,Math.PI*0.25,Math.PI*1.9);cx.strokeStyle="#2fd47a";cx.lineWidth=1.8*k;cx.stroke();
        var ang=Math.PI*0.25,ax=rp[0]+rr*Math.cos(ang),ay=rp[1]+rr*Math.sin(ang);
        cx.beginPath();cx.moveTo(ax-3.2*k,ay-1.6*k);cx.lineTo(ax+1.2*k,ay-0.4*k);cx.lineTo(ax-1.6*k,ay+3.0*k);cx.closePath();cx.fillStyle="#2fd47a";cx.fill();
        cx.restore();return;
      }
      if(T==='sel'){
        var c2=null;try{c2=sel()}catch(e){}
        if(!c2)return;
        var b2=null;try{b2=gbox(c2)}catch(e){}
        if(!b2)return;
        var k2=kcss();
        cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
        var p2=[[-1,-1],[1,-1],[1,1],[-1,1]].map(function(a){return toWorld(b2,a[0]*b2.w/2,a[1]*b2.h/2)});
        cx.lineWidth=1.2*k2;cx.strokeStyle="#2fd47a";cx.setLineDash([]);
        cx.beginPath();p2.forEach(function(q,i){i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1])});cx.closePath();cx.stroke();
        cx.restore();return;
      }
      return _sb.apply(null,arguments);
    };
  }

  /* منع التقاط المقابض في وضع التحديد/التدوير */
  document.addEventListener('pointerdown',function(e){
    if(!e.target||e.target.id!=='cv')return;
    if(T==='scale'||T==='group')return;
    /* في وضع التدوير: نسمح فقط بالمقبض، وفي وضع التحديد: نمنع أي التقاط مقبض */
    if(T==='sel'){ window.__NO_HANDLES=1; setTimeout(function(){window.__NO_HANDLES=0},0) }
  },true);
})();

/* مؤشرات المقابض: تحريك / تكبير زاوية / تمديد حافة / تدوير */
(function(){
  if(window.__HCUR)return; window.__HCUR=1;
  var cvEl=document.getElementById('cv'); if(!cvEl)return;
  function setC(c){ if(cvEl.style.cursor!==c)cvEl.style.cursor=c }
  cvEl.addEventListener('pointermove',function(e){
    var tool=window.__CTOOL||'scale';
    var c=null;try{c=sel()}catch(_){}
    if(!c||!boxy(c)){setC('');return}
    var b=null;try{b=gbox(c)}catch(_){}
    if(!b){setC('');return}
    var r=cvEl.getBoundingClientRect();
    var x=(e.clientX-r.left)/r.width*S.w, y=(e.clientY-r.top)/r.height*S.h, k=kcss();
    var hs=hdPts(b);
    var near=function(p){return Math.hypot(x-p[0],y-p[1])<13*k};
    var rp=toWorld(b,0,rotOff(b,k));
    if(tool==='rot'){ setC(near(rp)?'grab':''); return }
    if(tool==='sel'){ setC(Math.abs(x-b.x)<b.w/2&&Math.abs(y-b.y)<b.h/2?'move':''); return }
    if(near(rp)){setC('grab');return}
    if(near(hs.c[0])||near(hs.c[2])){setC('nwse-resize');return}
    if(near(hs.c[1])||near(hs.c[3])){setC('nesw-resize');return}
    if(near(hs.e[0])||near(hs.e[1])){setC('ew-resize');return}
    if(near(hs.e[2])||near(hs.e[3])){setC('ns-resize');return}
    setC(Math.abs(x-b.x)<b.w/2&&Math.abs(y-b.y)<b.h/2?'move':'');
  },{passive:true});
})();

/* ---- إعدادات مقابض التحديد: حجم/سمك/لون/طول الخطوط/أيقونة التدوير/الشفافية + حفظ ---- */
(function(){
  if(window.__HCFGP)return; window.__HCFGP=1;
  var KEY='gmHandleCfg';
  var DEF={size:1,bw:1,color:'#2fd47a',edge:1,rot:1,dist:1,alpha:1};
  var CFG=Object.assign({},DEF);
  try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');Object.keys(DEF).forEach(function(k){if(typeof s[k]==='number'||typeof s[k]==='string')CFG[k]=s[k]})}catch(e){}
  window.__HCFG=CFG;
  function save(){try{localStorage.setItem(KEY,JSON.stringify(CFG))}catch(e){}}
  window.__hcfg=function(){return CFG};

  var btn=null;
  var pnl=null;
  function row(label,key,min,max,step){
    var w=document.createElement('label'); w.style.cssText='display:flex;align-items:center;gap:6px;font:600 11px/1.3 Cairo,sans-serif;color:#cfd3da';
    var t=document.createElement('span'); t.textContent=label; t.style.cssText='flex:0 0 86px';
    var i=document.createElement('input'); i.type='range'; i.min=min; i.max=max; i.step=step; i.value=CFG[key]; i.style.cssText='flex:1';
    var v=document.createElement('b'); v.textContent=(typeof CFG[key]==='number'?CFG[key].toFixed(2):CFG[key]); v.style.cssText='flex:0 0 38px;text-align:center;font:700 10px/1 ui-monospace,monospace;color:#9aa1ad';
    i.oninput=function(){CFG[key]=parseFloat(i.value);v.textContent=CFG[key].toFixed(2);save();try{req()}catch(e){}};
    w.appendChild(t);w.appendChild(i);w.appendChild(v);return w;
  }
  function build(){
    pnl=document.createElement('div'); pnl.id='hcfg';
    pnl.className='sc';
    pnl.style.cssText='position:static;width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:7px;padding:12px 14px;border-radius:12px;background:transparent;border:0;direction:rtl;margin:0 0 8px';
    var hd=document.createElement('div'); hd.textContent='إعدادات المقابض'; hd.style.cssText='font:800 11.5px/1.3 Cairo,sans-serif;color:#e3e6ec;display:flex;justify-content:space-between;align-items:center';
    pnl.appendChild(hd);
    pnl.appendChild(row('حجم المقبض','size',0.5,2.5,0.1));
    pnl.appendChild(row('سمك الحدود','bw',0.5,3,0.1));
    pnl.appendChild(row('طول خط الحافة','edge',0.4,2.5,0.1));
    pnl.appendChild(row('حجم أيقونة الدوران','rot',0.5,2.5,0.1));
    pnl.appendChild(row('بُعد أيقونة الدوران','dist',0.4,3,0.1));
    pnl.appendChild(row('الشفافية','alpha',0.2,1,0.05));
    var col=document.createElement('label'); col.style.cssText='display:flex;align-items:center;gap:6px;font:600 11px/1.3 Cairo,sans-serif;color:#cfd3da';
    var ct=document.createElement('span'); ct.textContent='لون الحدود'; ct.style.cssText='flex:0 0 86px';
    var ci=document.createElement('input'); ci.type='color'; ci.value=CFG.color; ci.style.cssText='flex:1;height:22px;background:transparent;border:0';
    ci.oninput=function(){CFG.color=ci.value;save();try{req()}catch(e){}};
    col.appendChild(ct);col.appendChild(ci);pnl.appendChild(col);
    var rs=document.createElement('button'); rs.type='button'; rs.textContent='رجّع الافتراضي';
    rs.style.cssText='margin-top:2px;height:24px;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo;cursor:pointer';
    rs.onclick=function(){Object.keys(DEF).forEach(function(k){CFG[k]=DEF[k]});save();pnl.remove();pnl=null;build();try{req()}catch(e){}};
    pnl.appendChild(rs);
  }
  function mount(){
    if(window.S&&window.S.playing)return;
    var sp=document.getElementById('setPanel');
    if(!sp)return;
    var vis=getComputedStyle(sp).display!=='none'&&sp.offsetHeight>100;
    if(!vis)return;
    var host=sp.querySelector('.setBody')||document.getElementById('setBody')||sp;
    if(!pnl)build();
    if(pnl.parentNode!==host)host.appendChild(pnl);
  }
  setInterval(mount,600); mount();
})();

/* ---- كروب حقيقي: تجميع/فك تجميع، بيتحفظ مع المشروع، وأي عضو بيحدد المجموعة كلها ---- */
(function(){
  if(window.__GMGROUP)return; window.__GMGROUP=1;
  function ensure(){ if(!Array.isArray(S.groups))S.groups=[]; }
  window.gmGroupOf=function(id){
    ensure();
    for(var i=0;i<S.groups.length;i++){ if(S.groups[i].ids.indexOf(id)>=0) return S.groups[i] }
    return null;
  };
  window.gmGroup=function(){
    var L=[];try{L=mselList()}catch(e){}
    if(L.length<2)return toast('اختار عنصرين على الأقل');
    ensure();
    var ids=L.map(function(c){return c.id});
    S.groups.forEach(function(g){ g.ids=g.ids.filter(function(x){return ids.indexOf(x)<0}) });
    S.groups=S.groups.filter(function(g){return g.ids.length>1});
    S.groups.push({id:(S.gid=(S.gid||1)+1),n:'مجموعة '+(S.groups.length+1),ids:ids});
    try{snap()}catch(e){}
    try{buildTL();insp();req()}catch(e){}
    toast('اتجمعوا في مجموعة ('+ids.length+' عناصر) — Ctrl+G');
  };
  window.gmUngroup=function(c){
    ensure();
    var g=gmGroupOf((c&&c.id)||((sel()||{}).id));
    if(!g)return toast('العنصر مش جوه مجموعة');
    S.groups=S.groups.filter(function(x){return x!==g});
    try{snap()}catch(e){}
    try{buildTL();insp();req()}catch(e){}
    toast('اتفكت المجموعة');
  };
  /* توسيع التحديد لأعضاء المجموعة عند الضغط على أي عضو */
  var _sf=window.selFast;
  if(typeof _sf==='function'){
    window.selFast=function(id){
      _sf(id);
      try{ var g=gmGroupOf(id); if(g){ S.msel=g.ids.slice(); } }catch(e){}
    };
  }
  /* بنود القايمة */
  var _cm=window.showCM;
  if(typeof _cm==='function'&&!_cm.__grp){
    window.showCM=function(x,y,c){
      _cm.apply(null,arguments);
      try{
        var cm=document.getElementById('cm'); if(!cm||!c)return;
        var mk=function(label,fn,key){
          var b=document.createElement('button'); b.type='button';
          b.innerHTML='<span>'+label+'</span>'+(key?'<i style="font-style:normal;color:#8b909b;font-size:10px">'+key+'</i>':'');
          b.onclick=function(){try{hideCM()}catch(e){};fn()};
          cm.insertBefore(b,cm.firstChild);
        };
        if(gmGroupOf(c.id))mk('فك التجميع',function(){gmUngroup(c)},'Ctrl+U');
        else if((S.msel||[]).length>1)mk('تجميع',function(){gmGroup()},'Ctrl+G');
      }catch(e){}
    };
    window.showCM.__grp=1;
  }
  document.addEventListener('keydown',function(e){
    if(!(e.ctrlKey||e.metaKey))return;
    var k=String(e.key||'').toLowerCase();
    if(k!=='g'&&k!=='u')return;
    var t=e.target&&e.target.tagName; if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return;
    e.preventDefault(); e.stopPropagation();
    if(k==='g')gmGroup(); else gmUngroup(sel());
  },true);
})();

/* ---- مسافات متساوية بين البانلات زي كمتازيا ---- */
(function(){
  if(window.__GMGAPS)return; window.__GMGAPS=1;
  var st=document.createElement('style'); st.id='gmGaps';
  st.textContent=
   '@media(min-width:821px){'+
   'html #app{gap:8px!important;padding:8px!important;box-sizing:border-box!important}'+
   'html #app>#prev,html #app>#insp,html #app>#lib,html #app>#tl{border-radius:10px!important;overflow:hidden!important}'+
   'html #app>#tl{margin-top:2px!important}'+
   'html #insp{border-radius:10px!important}'+
   '}';
  document.head.appendChild(st);
})();

/* ---- إعدادات مركزية بإصدار + ترحيل (GMS) — أي إعداد جديد يتسجل هنا قبل ما يتستخدم ---- */
(function(){
  if(window.GMS)return;
  var KEY='goby.settings';
  var SCHEMA={
    v:2,
    defaults:{
      'handle.size':1,'handle.bw':1,'handle.color':'#2fd47a','handle.edge':1,
      'handle.rot':1,'handle.dist':1,'handle.alpha':1,
      'canvas.tool':'scale',
      'panel.rightTab':'set',
      'panel.leftOpen':1,'panel.rightOpen':1,'panel.inspW':300
    }
  };
  var vals=Object.assign({},SCHEMA.defaults);
  function load(){
    var raw=null;try{raw=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
    if(raw&&raw.v===SCHEMA.v&&raw.values){Object.keys(SCHEMA.defaults).forEach(function(k){if(raw.values[k]!==undefined)vals[k]=raw.values[k]});return}
    /* ترحيل من المفاتيح القديمة */
    try{
      var old=JSON.parse(localStorage.getItem('gmHandleCfg')||'{}');
      ['size','bw','color','edge','rot','dist','alpha'].forEach(function(k){if(old[k]!==undefined)vals['handle.'+k]=old[k]});
    }catch(e){}
    try{var t=localStorage.getItem('gmCanvasTool');if(t)vals['canvas.tool']=t}catch(e){}
    try{var r=localStorage.getItem('gmRightTab');if(r)vals['panel.rightTab']=r}catch(e){}
    save();
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify({v:SCHEMA.v,values:vals}))}catch(e){}}
  window.GMS={
    version:SCHEMA.v,
    defaults:function(){return Object.assign({},SCHEMA.defaults)},
    get:function(k){return vals[k]!==undefined?vals[k]:SCHEMA.defaults[k]},
    set:function(k,v){ if(SCHEMA.defaults[k]===undefined)return false; vals[k]=v; save(); return true },
    all:function(){return Object.assign({},vals)},
    reset:function(){vals=Object.assign({},SCHEMA.defaults);save()}
  };
  load();
  /* مزامنة الإعدادات القديمة مع الوحدات اللي بتقراها */
  try{
    if(window.__HCFG){window.__HCFG.size=GMS.get('handle.size');window.__HCFG.bw=GMS.get('handle.bw');window.__HCFG.color=GMS.get('handle.color');window.__HCFG.edge=GMS.get('handle.edge');window.__HCFG.rot=GMS.get('handle.rot');window.__HCFG.dist=GMS.get('handle.dist');window.__HCFG.alpha=GMS.get('handle.alpha')}
    if(window.__setCTool&&GMS.get('canvas.tool'))window.__setCTool(GMS.get('canvas.tool'));
  }catch(e){}
})();

/* ---- شيل شريط الأوامر وزر سيكربتس من الواجهة (وظائفهم: شريط الأوامر بيتنقل لإعدادات البرنامج) ---- */
(function(){
  if(window.__GMHIDE)return; window.__GMHIDE=1;
  var st=document.createElement('style'); st.id='gmHideCss';
  st.textContent='#asstIn,#asstGo,#asstBar,.asstBar,.asst,.arow,#nestBtn{display:none!important}'+
   'html body #asstWrap,html body .asstWrap{display:none!important}'+
   'html body #prev>#asst,html body #prev .asst{display:none!important}';
  document.head.appendChild(st);
  function sweep(){
    try{
      document.querySelectorAll('#prev button,#prev div,#prev span').forEach(function(e){
        var t=(e.textContent||'').trim();
        if(t==='سيكربتس'||t==='سكريبتس'){ e.style.display='none'; var p=e.parentElement; if(p&&p.id!=='prev'&&p.children.length<4)p.style.display='none'; }
      });
      ['asstIn','asstGo'].forEach(function(id){var e=document.getElementById(id);if(e){var p=e.parentElement;if(p&&p.id!=='prev'&&p.id!=='app'&&p.children.length<=2)p.style.display='none'}});
      document.querySelectorAll('#prev *').forEach(function(e){var t=(e.textContent||'').trim();var ti=(e.getAttribute&&(e.getAttribute('title')||e.getAttribute('aria-label')))||'';var cl=String(e.className||'');if(t.indexOf('سيكر')>=0||ti.indexOf('سيكر')>=0||/script/i.test(cl)){e.style.display='none'}});
    }catch(e){}
  }
  sweep(); setInterval(sweep,800);
})();

/* ---- سكشن «المساعد والتسلسل» جوه إعدادات البرنامج (الوظيفة محفوظة، الواجهة الرئيسية نضيفة) ---- */
(function(){
  if(window.__GMSEC)return; window.__GMSEC=1;
  var box=null;
  function build(){
    box=document.createElement('div'); box.id='gmAssistSec'; box.className='sc';
    box.style.cssText='display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:12px;direction:rtl;margin:0 0 8px';
    box.innerHTML='<h4 style="margin:0;font:800 12px/1.4 Cairo,sans-serif">المساعد والتسلسل</h4>'+
      '<p style="margin:0;font:400 11px/1.6 Cairo,sans-serif;color:#8b909b">الوظيفتين دول اتشالوا من الواجهة الرئيسية. شغّالين من هنا.</p>';
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:6px';
    var inp=document.createElement('input'); inp.type='text'; inp.placeholder='اكتب أمر… مثال: روح لـ 10';
    inp.style.cssText='flex:1;height:30px;border-radius:8px;border:1px solid #33363e;background:#14161c;color:#e3e6ec;padding:0 8px;font:600 12px/1 Cairo,sans-serif';
    var go=document.createElement('button'); go.type='button'; go.textContent='نفّذ';
    go.style.cssText='height:30px;padding:0 14px;border-radius:8px;border:1px solid #2fd47a;background:#2fd47a;color:#08130c;font:800 12px/1 Cairo,sans-serif;cursor:pointer';
    go.onclick=function(){
      try{
        var a=document.getElementById('asstIn'), b=document.getElementById('asstGo');
        if(!a||!b)return;
        a.value=inp.value; a.dispatchEvent(new Event('input',{bubbles:true}));
        b.click();
      }catch(e){}
    };
    row.appendChild(inp); row.appendChild(go); box.appendChild(row);
    var seq=document.createElement('button'); seq.type='button'; seq.textContent='تسلسل / سيكوينس';
    seq.style.cssText='height:30px;padding:0 14px;border-radius:8px;border:1px solid #33363e;background:#22242b;color:#dfe2e8;font:700 12px/1 Cairo,sans-serif;cursor:pointer;align-self:flex-start';
    seq.onclick=function(){ try{var n=document.getElementById('nestBtn'); if(n)n.click()}catch(e){} };
    box.appendChild(seq);
  }
  function mount(){
    if(window.S&&window.S.playing)return;
    var sp=document.getElementById('setPanel'); if(!sp)return;
    if(getComputedStyle(sp).display==='none'||sp.offsetHeight<100)return;
    var host=sp.querySelector('.setBody')||document.getElementById('setBody'); if(!host)return;
    if(!box)build();
    if(box.parentNode!==host)host.appendChild(box);
  }
  setInterval(mount,600); mount();
})();

/* ---- زر طي شريط النسخة (chevron) — الشريط مايتشالش، بيتطوى ويفتح ---- */
(function(){
  if(window.__GMVER)return; window.__GMVER=1;
  var KEY='gmVerCollapsed';
  var collapsed=false; try{collapsed=localStorage.getItem(KEY)==='1'}catch(e){}
  function findBar(){
    /* أثناء التشغيل: المسح ده بيقرا offsetHeight لكل عنصر تحت #top (layout إجباري)
       كل ٩٠٠ مللي وبيقطع الفريم. بنأجّله لحد ما التشغيل يقف. */
    if(window.S&&window.S.playing)return null;
    var els=Array.prototype.slice.call(document.querySelectorAll('#top *,body>div,body>*'));
    for(var i=0;i<els.length;i++){
      var e=els[i]; if(!e||e.id==='gmVerBtn')continue;
      var t=(e.textContent||'');
      if(t.length<160&&/v\d+\.\d+\.\d+/.test(t)&&e.offsetHeight>0&&e.offsetHeight<70&&e.children.length<=6)return e;
    }
    return null;
  }
  function apply(){
    var bar=findBar(); if(!bar)return;
    if(!document.getElementById('gmVerBtn')){
      var b=document.createElement('button'); b.id='gmVerBtn'; b.type='button'; b.title='طي/فتح شريط النسخة';
      b.style.cssText='width:20px;height:18px;border-radius:5px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0;margin-inline-start:4px;vertical-align:middle';
      b.onclick=function(){ collapsed=!collapsed; try{localStorage.setItem(KEY,collapsed?'1':'0')}catch(e){}; apply(); };
      bar.appendChild(b);
    }
    var btn=document.getElementById('gmVerBtn');
    if(btn){ btn.textContent=collapsed?'▸':'▾'; }
    Array.prototype.forEach.call(bar.childNodes,function(n){
      if(n===btn)return;
      if(n.nodeType===3){n.__gmHidden=collapsed; return}
      if(n.nodeType===1){ n.style.display=collapsed?'none':'' }
    });
    bar.style.height=collapsed?'18px':'';
    bar.style.minHeight=collapsed?'18px':'';
    bar.style.overflow=collapsed?'hidden':'';
    bar.style.padding=collapsed?'0 4px':'';
  }
  setInterval(apply,900); apply(); setTimeout(apply,1500); setTimeout(apply,3500);
})();

/* ---- توسيع بانل الخصائص بالسحب + حفظ العرض ---- */
(function(){
  if(window.__GMRES)return; window.__GMRES=1;
  var MIN=200,MAX=520;
  function cur(){ try{ return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--inspw'))||300 }catch(e){ return 300 } }
  function setW(px){ px=Math.max(MIN,Math.min(MAX,px)); document.documentElement.style.setProperty('--inspw',px+'px');
    try{var a=document.getElementById('app');var rtl=document.documentElement.dir==='rtl';
      if(a)a.style.gridTemplateColumns=rtl?(px+'px minmax(0,1fr) 76px'):('76px minmax(0,1fr) '+px+'px');
    }catch(e){}
    try{GMS&&GMS.set&&GMS.set('panel.inspW',px)}catch(e){} }
  function init(){
    var w=null; try{ w=GMS&&GMS.get&&GMS.get('panel.inspW') }catch(e){}
    if(!w){ try{ w=parseInt(localStorage.getItem('gmInspW'))||0 }catch(e){} }
    if(w)setW(w);
    var oldSt=document.getElementById('gmResCss'); if(oldSt)oldSt.remove();
    var st=document.createElement('style'); st.id='gmResCss';
    st.textContent=
     '@media(min-width:821px){'+
     'html:root{--inspw:'+(w||300)+'px}'+
     'html body[dir=ltr] #app{grid-template-columns:76px minmax(0,1fr) var(--inspw)!important}'+
     'html body[dir=rtl] #app{grid-template-columns:var(--inspw) minmax(0,1fr) 76px!important}'+
     'html body #insp{position:relative!important;height:100%!important}'+
     '#gmResize{position:absolute;top:0;bottom:0;width:8px;cursor:col-resize;z-index:30;background:transparent}'+
     'html[dir=ltr] #gmResize{right:0}html[dir=rtl] #gmResize{left:0}'+
     '#gmResize:hover{background:#2fd47a55}'+
     '}';
    document.head.appendChild(st);
    var insp=document.getElementById('insp'); if(!insp||document.getElementById('gmResize'))return;
    var h=document.createElement('div'); h.id='gmResize';
    h.onpointerdown=function(e){
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      var x0=e.clientX, w0=insp.getBoundingClientRect().width;
      var ltr=document.documentElement.dir!=='rtl';
      var mv=function(ev){ var d=ev.clientX-x0; if(!ltr)d=-d; setW(w0+d); };
      var up=function(){ window.removeEventListener('pointermove',mv); window.removeEventListener('pointerup',up); try{localStorage.setItem('gmInspW',String(cur()))}catch(e){}; try{req()}catch(e){} };
      window.addEventListener('pointermove',mv); window.addEventListener('pointerup',up);
    };
    insp.appendChild(h);
  }
  setInterval(init,1000); init(); setTimeout(init,1500);
})();

/* ---- منطقة سحب/إفلات في المسافة بين المكتبة والمعاينة ---- */
(function(){
  if(window.__GMDROP)return; window.__GMDROP=1;
  var strip=null;
  function inGap(x,y){
    var lib=document.getElementById('lib'), prev=document.getElementById('prev');
    if(!lib||!prev)return false;
    var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
    var left=Math.min(a.right,b.right), right=Math.max(a.left,b.left);
    var top=Math.min(a.top,b.top), bottom=Math.max(a.bottom,b.bottom);
    var l=Math.min(a.right,b.right), r=Math.max(a.left,b.left);
    return x>=l-6 && x<=r+6 && y>=top && y<=bottom;
  }
  function ensureStrip(){
    if(strip)return strip;
    strip=document.createElement('div'); strip.id='gmDropStrip';
    strip.style.cssText='position:fixed;z-index:25;pointer-events:none;display:none;border-radius:8px;background:#2fd47a22;border:1px dashed #2fd47a';
    document.body.appendChild(strip); return strip;
  }
  function show(x,y){
    var lib=document.getElementById('lib'), prev=document.getElementById('prev'); if(!lib||!prev)return;
    var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
    var s=ensureStrip();
    s.style.left=Math.min(a.right,b.right)+'px';
    s.style.width=Math.max(4,Math.abs(a.left-b.right))+'px';
    s.style.top=Math.min(a.top,b.top)+'px';
    s.style.height=Math.max(a.height,b.height)+'px';
    s.style.display='block';
  }
  function hide(){ if(strip)strip.style.display='none' }
  document.addEventListener('dragstart',function(){ setTimeout(function(){ if(window.__TILEDRAG)show() },0) },true);
  document.addEventListener('dragend',hide,true);
  document.addEventListener('dragover',function(e){
    if(!window.__TILEDRAG)return;
    if(!inGap(e.clientX,e.clientY)){hide();return}
    e.preventDefault(); e.dataTransfer.dropEffect='copy'; show();
  },true);
  document.addEventListener('drop',function(e){
    if(!window.__TILEDRAG)return;
    if(!inGap(e.clientX,e.clientY))return;
    e.preventDefault(); e.stopPropagation(); hide();
    var d=window.__TILEDRAG; window.__TILEDRAG=null;
    try{ if(typeof d.fn==='function'){ d.fn(); try{toast('اتضاف من منطقة السحب: '+(d.label||''))}catch(_){} } }catch(err){}
  },true);
})();
/* شريط أدوات التايم لاين في سطر واحد دايمًا */
(function(){ if(window.__TLNOWRAP)return; window.__TLNOWRAP=1;
 var st=document.createElement('style'); st.id='tlNowrap';
 st.textContent='html body #tlbar{flex-wrap:nowrap!important;overflow:visible!important;white-space:nowrap!important}'+
  'html body #tlbar>button,html body #tlbar>select,html body #tlbar>span{flex:0 0 auto!important;white-space:nowrap!important}'+
  'html body #tlbar{padding:2px 4px!important;gap:3px!important}'+
  'html body #tlbar>button{padding:2px 6px!important;font-size:11px!important}'+
  'html body #tlbar>button.tlHide{display:inline-flex!important}';
 document.head.appendChild(st);
})();

/* شريط الحالة (ساعات العمل) كان متراكب على المحتوى — يتحط في الركن الشمال تحت بحجم صغير */
(function(){ if(window.__GMSTAT)return; window.__GMSTAT=1;
 var st=document.createElement('style'); st.id='gmStatCss';
 st.textContent='#statsBar,#workStats,.workstats,.statusbar,#statusBar{left:10px!important;right:auto!important;bottom:6px!important;top:auto!important;font-size:9.5px!important;opacity:.75;pointer-events:none;z-index:5!important;background:transparent!important}';
 document.head.appendChild(st);
 function sweep(){ try{ document.querySelectorAll('div,span').forEach(function(e){ var t=(e.textContent||''); if(t.length<80&&/ساعات العمل/.test(t)&&e.children.length<=4){ e.style.cssText+=';position:fixed!important;left:10px!important;right:auto!important;bottom:6px!important;top:auto!important;font-size:9.5px!important;opacity:.7;pointer-events:none;z-index:5!important;background:transparent!important'; } }); }catch(e){} }
 sweep(); setInterval(sweep,1200);
})();


/* ---- تكبير بانل الخصائص لطول البرنامج (زر ⤢ أو دبل كليك على الهيدر) + التايم لاين يقف قبله 8px ---- */
(function(){
  if(window.__GMTALL)return; window.__GMTALL=1;
  var KEY='gmInspTall';
  function on(){ try{ return localStorage.getItem(KEY)==='1' }catch(e){ return false } }
  function apply(v){
    document.body.classList.toggle('gmInspTall',!!v);
    try{ localStorage.setItem(KEY,v?'1':'0') }catch(e){}
    try{ GMS&&GMS.set&&GMS.set('panel.inspTall',!!v) }catch(e){}

    var rebuild=function(){ try{ buildTL() }catch(e){}; try{ req() }catch(e){} };
    rebuild(); setTimeout(rebuild,120); setTimeout(rebuild,420);
    var syncLbl=function(){ try{[].slice.call(document.querySelectorAll('#tlbar input')).forEach(function(n){ if(n.type!=='range') n.value=Math.round(S.zoom); });}catch(e){} };
    setTimeout(syncLbl,80); setTimeout(syncLbl,300); setTimeout(syncLbl,700);
  }
  window.gmInspTall=function(v){ apply(v===undefined?!on():!!v); return on(); };
  var st=document.createElement('style'); st.id='gmTallCss';
  st.textContent=[
   'body.gmInspTall #insp{grid-row:3 / 5!important;height:100%!important;align-self:stretch!important}',
   'body.gmInspTall #tl{grid-column:1 / 3!important;width:auto!important;margin-right:0!important}',
   'body.gmInspTall #tlwrap{max-height:none!important}',
   'body.gmInspTall #tlbar{flex-wrap:nowrap!important;overflow:visible!important}',
   'body.gmInspTall #tlbar{gap:1px!important;padding:1px 3px!important;flex-wrap:wrap!important;row-gap:2px!important}',
   'body.gmInspTall #tlbar>button{padding:1px 4px!important;font-size:10px!important;min-width:0!important;gap:2px!important}',
   'body.gmInspTall #tlbar>button span{font-size:10px!important}',
   'body.gmInspTall #tlbar>input[type=range]{flex:0 0 84px!important;min-width:84px!important}',
   'body.gmInspTall #tlbar>input[type=number]{width:44px!important;min-width:44px!important}',
   'body.gmInspTall #tlbar>select{font-size:10px!important;padding:1px 4px!important}',
   'body.gmInspTall #tlbar>button.tlHide{display:inline-flex!important}',
   'body.gmInspTall #tlbar.tlExpanded{flex-wrap:wrap!important;height:auto!important;row-gap:3px!important}',
   '#gmTallBtn{margin-inline-start:6px;width:22px;height:22px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 13px/1 Cairo,sans-serif;cursor:pointer;flex:0 0 auto;padding:0}',
   '#gmTallBtn:hover{background:#2a2d36;color:#2fd47a}'
  ].join('');
  document.head.appendChild(st);
  function mount(){
    var top=document.querySelector('#insp .inspTop'); if(!top)return;
    if(!document.getElementById('gmTallBtn')){
      var b=document.createElement('button'); b.id='gmTallBtn'; b.type='button';
      b.textContent='\u2922';
      b.title='\u062a\u0643\u0628\u064a\u0631 \u0627\u0644\u0628\u0627\u0646\u0644 \u0644\u0637\u0648\u0644 \u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062c (\u062f\u0628\u0644 \u0643\u0644\u064a\u0643 \u0639\u0644\u0649 \u0627\u0644\u0647\u064a\u062f\u0631)';
      b.onclick=function(e){ e.stopPropagation(); apply(!on()); };
      top.appendChild(b);
      top.addEventListener('dblclick',function(e){ if(e.target&&e.target.closest&&e.target.closest('button'))return; apply(!on()); });
    }
  }
  function boot(){ mount(); document.body.classList.toggle('gmInspTall',on()); }
  setInterval(function(){ mount(); var v=on(); if(document.body.classList.contains('gmInspTall')!==v) document.body.classList.toggle('gmInspTall',v); },900);
  boot(); setTimeout(boot,1200);
  function syncExpanded(){ try{ var m=document.getElementById('tlMore'), b=document.getElementById('tlbar'); if(m&&b) b.classList.toggle('tlExpanded', m.textContent!=='\u22ef'); }catch(e){} }
  setInterval(syncExpanded,700);

})();

/* ---- selects الإعدادات: كانت بتظهر كمستطيل فاضي (نص بلون الخلفية) ---- */
(function(){ if(window.__GMSIN)return; window.__GMSIN=1;
 var st=document.createElement('style'); st.id='gmSinCss';
 st.textContent='html body #setBody select.sin,html body .spc select.sin,html body #setPanel select.sin{color:#e6e8ee!important;-webkit-text-fill-color:#e6e8ee!important;background:#17181b!important;border:1px solid #3a3e48!important;border-radius:8px!important;appearance:auto!important;-webkit-appearance:auto!important;padding:3px 8px!important;min-width:150px!important;height:26px!important;font:600 11.5px/1.2 Cairo,sans-serif!important;text-indent:0!important;line-height:20px!important}html body select.sin option{color:#e6e8ee!important;background:#17181b!important}';
 document.head.appendChild(st);
})();

/* ---- إصلاح هندسة شريط الفراغ + مسار إفلات احتياطي على window ---- */
(function(){ if(window.__GMDROP2)return; window.__GMDROP2=1;
 function gap(){ var lib=document.getElementById('lib'), prev=document.getElementById('prev'); if(!lib||!prev)return null;
   var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
   var l=a.right, r=b.left; if(r<l){var t=l;l=r;r=t}
   return {l:l,r:r,top:Math.min(a.top,b.top),h:Math.max(a.height,b.height)}; }
 function fixStrip(){ var s=document.getElementById('gmDropStrip'); if(!s)return;
   /* الشريط ده بيظهر وقت سحب البلاطة بس (show عند dragstart وhide عند dragend)،
      وكان بيشتغل كل 120 مللي وهو مخفي: بيقرأ getBoundingClientRect لـlib وprev
      (إجبار layout كامل) وبعدها getComputedStyle، وبعدين يرجع من غير ما يعمل حاجة.
      القياس: ~77 مللي كل 120 مللي على الفاضي — يعني الـmain thread مشغول ٦٥٪ من
      الوقت، وأول دوسة play بتستنى في الطابور. دلوقتي بيشتغل وقت السحب بس. */
   if(!window.__TILEDRAG)return;
   if(window.__GM_URG&&window.__GM_URG())return;
   var g=gap(); if(!g)return;
   if(getComputedStyle(s).display==='none')return;
   s.style.left=g.l+'px'; s.style.width=Math.max(4,g.r-g.l)+'px'; s.style.top=g.top+'px'; s.style.height=g.h+'px'; }
 setInterval(fixStrip,120);
 function inGap(x,y){ var g=gap(); if(!g)return false; return x>=g.l-8 && x<=g.r+8 && y>=g.top && y<=g.top+g.h; }
 window.addEventListener('drop',function(e){ if(!window.__TILEDRAG)return; if(!inGap(e.clientX,e.clientY))return;
   e.preventDefault(); var d=window.__TILEDRAG; window.__TILEDRAG=null;
   var s=document.getElementById('gmDropStrip'); if(s)s.style.display='none';
   try{ if(typeof d.fn==='function'){ d.fn(); try{toast('اتضاف من منطقة السحب: '+(d.label||''))}catch(_){} } }catch(err){}
 },false);
})();


/* ---- محرر المنحنى والكي فريمز: صوت/سرعة/بان/شفافية/حجم/دوران لأي عنصر ---- */
(function(){
  if(window.__GMCURVE)return; window.__GMCURVE=1;
  var PROPS=[['vol','الصوت',0,2],['speed','السرعة',0.25,4],['x','الموضع X',0,1],['y','الموضع Y',0,1],['op','الشفافية',0,1],['sc','الحجم',0.1,3],['rot','الدوران',-180,180]];
  var cur='vol', wrap=null, cv=null, g=null, dragIdx=-1, hoverIdx=-1;
  function selC(){ try{ return (typeof sel==='function')?sel():null }catch(e){ return null } }
  function prop(){ for(var i=0;i<PROPS.length;i++) if(PROPS[i][0]===cur) return PROPS[i]; return PROPS[0] }
  function baseVal(c,k){ try{ return kfVal(c,k,0) }catch(e){ return 0 } }
  function arr(c,make){ c.kf=c.kf||{}; if(!c.kf[cur]&&make){ c.kf[cur]=[[0,baseVal(c,cur)],[c.dur,baseVal(c,cur)]] } return c.kf[cur]||[] }
  function clampN(v,a,b){ return Math.max(a,Math.min(b,v)) }
  function px2t(x,c){ var r=cv.getBoundingClientRect(); return clampN((x-r.left)/r.width,0,1)*c.dur }
  function px2v(y){ var r=cv.getBoundingClientRect(), P=prop(); var f=clampN((y-r.top)/r.height,0,1); return P[3]-(P[3]-P[2])*f }
  function draw(){
    var c=selC(); if(!cv) return; var r=cv.getBoundingClientRect(); if(!r.width) return;
    var dpr=window.devicePixelRatio||1; cv.width=Math.round(r.width*dpr); cv.height=Math.round(r.height*dpr);
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,r.width,r.height);
    g.fillStyle='#14161b'; g.fillRect(0,0,r.width,r.height);
    var P=prop();
    g.strokeStyle='#23262e'; g.lineWidth=1;
    for(var i=0;i<=4;i++){ var yy=Math.round(i*r.height/4)+0.5; g.beginPath(); g.moveTo(0,yy); g.lineTo(r.width,yy); g.stroke() }
    for(var j=0;j<=6;j++){ var xx=Math.round(j*r.width/6)+0.5; g.beginPath(); g.moveTo(xx,0); g.lineTo(xx,r.height); g.stroke() }
    g.fillStyle='#8b90a0'; g.font='9px Cairo,sans-serif'; g.textAlign='left';
    g.fillText(String(P[3]),3,10); g.fillText(String(P[2]),3,r.height-3);
    if(!c){ g.fillStyle='#6b7080'; g.textAlign='center'; g.fillText('اختار عنصر الأول',r.width/2,r.height/2); return }
    var a=arr(c,false), dur=c.dur||1;
    function X(t){ return t/dur*r.width }
    function Y(v){ return r.height-((v-P[2])/(P[3]-P[2]||1))*r.height }
    g.strokeStyle='#2fd47a'; g.lineWidth=2; g.beginPath();
    if(!a.length){ var v0=baseVal(c,cur); g.moveTo(0,Y(v0)); g.lineTo(r.width,Y(v0)) }
    else{
      g.moveTo(0,Y(kfVal(c,cur,0)));
      for(var t=0;t<=dur;t+=dur/60){ g.lineTo(X(t),Y(kfVal(c,cur,t))) }
    }
    g.stroke();
    if(a.length){
      a.forEach(function(k,i){
        var x=X(k[0]), y=Y(k[1]), rr=(i===dragIdx||i===hoverIdx)?5.5:4;
        g.beginPath(); g.fillStyle=i===dragIdx?'#ffd166':'#c4b5fd'; g.arc(x,y,rr,0,Math.PI*2); g.fill();
        g.strokeStyle='#0b0c10'; g.lineWidth=1; g.stroke();
      });
    }
    var ct=clampN(S.t-c.start,0,c.dur), cvv=kfVal(c,cur,ct);
    g.strokeStyle='#ffffff55'; g.beginPath(); g.moveTo(X(ct),0); g.lineTo(X(ct),r.height); g.stroke();
    g.fillStyle='#e6e8ee'; g.textAlign='right'; g.fillText(P[1]+' = '+(Math.round(cvv*100)/100)+'  ◆ '+(a?a.length:0),r.width-4,10);
  }
  function hit(x,y){
    var c=selC(); if(!c) return -1; var a=arr(c,false), r=cv.getBoundingClientRect(), P=prop(), dur=c.dur||1;
    for(var i=0;i<a.length;i++){
      var px=a[i][0]/dur*r.width, py=r.height-((a[i][1]-P[2])/(P[3]-P[2]||1))*r.height;
      if(Math.abs(px-(x-r.left))<7 && Math.abs(py-(y-r.top))<7) return i;
    }
    return -1;
  }
  function setPt(c,i,t,v){
    var a=arr(c,true), P=prop(); v=clampN(v,P[2],P[3]);
    a[i][0]=clampN(t,0,c.dur); a[i][1]=v;
    a.sort(function(p,q){return p[0]-q[0]});
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
  }
  function build(){
    var insp=document.getElementById('insp'); if(!insp) return;
    if(document.getElementById('gmcWrap')){ wrap=document.getElementById('gmcWrap'); cv=document.getElementById('gmcCv'); g=cv.getContext('2d'); return }
    wrap=document.createElement('div'); wrap.id='gmcWrap';
    wrap.style.cssText='direction:rtl;margin:6px 8px 10px;padding:8px;border:1px solid #2a2d36;border-radius:10px;background:#101216';
    var hd=document.createElement('div'); hd.textContent='محرر المنحنى والكي فريمز';
    hd.style.cssText='font:800 11.5px/1.4 Cairo,sans-serif;color:#e3e6ec;margin-bottom:6px';
    wrap.appendChild(hd);
    var chips=document.createElement('div'); chips.style.cssText='display:flex;flex-wrap:wrap;gap:3px;margin-bottom:6px';
    PROPS.forEach(function(P){
      var b=document.createElement('button'); b.type='button'; b.textContent=P[1]; b.dataset.p=P[0];
      b.style.cssText='font:700 10px/1 Cairo,sans-serif;padding:4px 6px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;cursor:pointer';
      b.onclick=function(){ cur=P[0]; syncChips(); draw() };
      chips.appendChild(b);
    });
    wrap.appendChild(chips);
    cv=document.createElement('canvas'); cv.id='gmcCv';
    cv.style.cssText='width:100%;height:120px;display:block;border-radius:8px;cursor:crosshair';
    wrap.appendChild(cv); g=cv.getContext('2d');
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:4px;margin-top:6px';
    function mk(t,fn,tip){ var b=document.createElement('button'); b.type='button'; b.textContent=t; b.title=tip||t;
      b.style.cssText='flex:1;font:700 10px/1 Cairo,sans-serif;padding:5px 4px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;cursor:pointer';
      b.onclick=fn; row.appendChild(b); return b }
    mk('◆ أضف عند المؤشر',function(){
      var c=selC(); if(!c) return;
      var lt=clampN(S.t-c.start,0,c.dur); var a=arr(c,true);
      try{ snap() }catch(e){}
      if(a.some(function(k){return Math.abs(k[0]-lt)<0.02})) return;
      a.push([lt,kfVal(c,cur,lt),'ease']); a.sort(function(p,q){return p[0]-q[0]});
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    mk('بداية/نهاية',function(){ var c=selC(); if(!c) return; try{ snap() }catch(e){}
      var v=kfVal(c,cur,0); c.kf=c.kf||{}; c.kf[cur]=[[0,v], [c.dur,v]];
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    mk('امسح',function(){ var c=selC(); if(!c) return; try{ snap() }catch(e){}
      if(c.kf) delete c.kf[cur]; if(c.kf&&!Object.keys(c.kf).length) delete c.kf;
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    wrap.appendChild(row);
    var tip=document.createElement('div'); tip.id='gmcTip';
    tip.style.cssText='font:600 9.5px/1.4 Cairo,sans-serif;color:#8b90a0;margin-top:5px';
    tip.textContent='اسحب النقطة لتغيير الوقت والقيمة · دبل كليك على النقطة يمسحها · كليك فاضي يضيف نقطة';
    wrap.appendChild(tip);
    insp.appendChild(wrap);
    function syncChips(){ [].slice.call(chips.children).forEach(function(b){ var on=b.dataset.p===cur;
      b.style.background=on?'#2fd47a':'#22242b'; b.style.color=on?'#08120c':'#cfd3da' }) }
    syncChips();
    cv.addEventListener('pointerdown',function(e){
      var c=selC(); if(!c) return;
      var i=hit(e.clientX,e.clientY);
      if(i>=0){ dragIdx=i; cv.setPointerCapture(e.pointerId); draw(); return }
      try{ snap() }catch(e){}
      var a=arr(c,true), t=px2t(e.clientX,c), v=px2v(e.clientY);
      a.push([t,v,'ease']); a.sort(function(p,q){return p[0]-q[0]});
      dragIdx=a.findIndex(function(k){return Math.abs(k[0]-t)<1e-6});
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    cv.addEventListener('pointermove',function(e){
      if(dragIdx<0){ var h=hit(e.clientX,e.clientY); if(h!==hoverIdx){ hoverIdx=h; draw() } return }
      var c=selC(); if(!c) return;
      setPt(c,dragIdx,px2t(e.clientX,c),px2v(e.clientY)); draw();
    });
    cv.addEventListener('pointerup',function(e){ if(dragIdx>=0){ dragIdx=-1; try{snap()}catch(_){} draw() } });
    cv.addEventListener('dblclick',function(e){
      var c=selC(); if(!c) return; var i=hit(e.clientX,e.clientY); if(i<0) return;
      var a=arr(c,false); if(a.length<=1) return;
      try{ snap() }catch(_){}
      a.splice(i,1); try{ buildTL() }catch(_){}; try{ req() }catch(_){}; draw();
    });
    window.addEventListener('resize',function(){ setTimeout(draw,80) });
  }
  setInterval(function(){ build(); draw() },700);
  build(); setTimeout(function(){ build(); draw() },1200);
})();


/* ---- قالب «دوبلاج كوميدى»: مشهد جاهز بمقاسات مأخوذة بالبكسل من الفيديو المرجعي ---- */
(function(){
  if(window.__GMDUBTPL)return; window.__GMDUBTPL=1;
  var NAME='دوبلاج كوميدى';
  var RULES=[
    'دوبلاج عامية بالكامل زي حوار المشهد.',
    'لكل شخصية صوت من نفس جنسها: Fenrir للأثقل، Puck للأصغر.',
    'كل جملة على حركة شفايفها في الصورة.',
    'الصوت الأصلي بيتشال (mute) قبل التصدير.',
    'الصورة copy بدون إعادة ترميز.',
    'أقصى سرعة للتسريع ١٫٣٥×.'
  ];
  function loadImg(src){ return new Promise(function(res){ var i=new Image(); i.onload=function(){res(i)}; i.onerror=function(){res(null)}; i.src=src }) }
  function toastIt(t){ try{ toast(t) }catch(e){} }
  function notesOverlay(){
    var old=document.getElementById('gmDubNotes'); if(old){old.remove();return}
    var o=document.createElement('div'); o.id='gmDubNotes';
    o.style.cssText='position:fixed;inset:0;z-index:9999;background:#000000aa;display:flex;align-items:center;justify-content:center;direction:rtl';
    var c=document.createElement('div');
    c.style.cssText='width:min(520px,92vw);max-height:80vh;overflow:auto;background:#161a20;border:1px solid #2a2f38;border-radius:14px;padding:16px 18px;color:#e6e8ee;font:600 13px/1.8 Cairo,sans-serif';
    c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
      '<b style="font:800 15px Cairo,sans-serif">قواعد «'+NAME+'»</b>'+
      '<button id="gmDubX" style="background:#23272f;border:0;color:#cfd3da;border-radius:8px;padding:3px 10px;cursor:pointer;font:800 14px Cairo">×</button></div>'+
      '<ol style="margin:0;padding-inline-start:18px">'+RULES.map(function(r){return '<li>'+r+'</li>'}).join('')+'</ol>'+
      '<div style="margin-top:10px;color:#8b90a0;font-size:11.5px">المقاسات: ١٠٨٠×١٩٢٠ · ٢٥ فريم/ث · البانر #EAE3C6 · النص #322911 · البرتقالي #E7A639 · الخلفية من #07181A لـ #061216</div>';
    o.appendChild(c); document.body.appendChild(o);
    o.onclick=function(e){ if(e.target===o)o.remove() };
    c.querySelector('#gmDubX').onclick=function(){ o.remove() };
  }
  async function build(){
    try{ snap() }catch(e){}
    var bg=await loadImg('assets/gm-dub-bg.png');
    var ban=await loadImg('assets/gm-dub-banner.png');
    var mk=await loadImg('assets/gm-dub-mark.png');
    var slot=await loadImg('assets/gm-dub-slot.png');
    if(!bg||!ban||!mk){ toastIt('مش لاقي ملفات القالب (assets)'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    /* مسح المشهد الحالي وبناء القالب من الأول */
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    try{ S.tracks.forEach(function(t){ t.id=t.id }); }catch(e){}
    function add(clip){ try{ var cc=addClip(clip,false); if(cc&&cc.type==='text'){ try{ cc.cap=0; delete cc.words; delete cc.cap }catch(e){} } return cc }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5,op:1}});
    if(slot) add({type:'media',track:'media',el:slot,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'media',track:'media',el:ban,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'media',track:'media',el:mk,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.4944,y:0.0948,size:65,col:'#322911',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'افتكاسات',
      p:{x:0.4981,y:0.875,size:64,col:'#E7A639',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'الحلقة 2 • مسرح مصر',
      p:{x:0.5157,y:0.9219,size:32,col:'#9AA19F',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    try{ S.sel=null; S.msel=[] }catch(e){}
    try{ if(typeof sizeCanvas==='function')sizeCanvas() }catch(e){}
    try{ buildTL() }catch(e){}
    try{ if(window.reqFull)reqFull(); else req() }catch(e){}
    setTimeout(function(){ try{ if(typeof sizeCanvas==='function')sizeCanvas(); if(window.reqFull)reqFull() }catch(e){} },300);
    try{ toast('القالب اتحمّل: '+NAME+' — غيّر النص ورقم الحلقة من الخصائص') }catch(e){}
  }
  function applyFrame(){
    var c=null; try{ c=(typeof sel==='function')?sel():null }catch(e){}
    if(!c) return toastIt('اختار كليب الفيديو الأول');
    try{ snap() }catch(e){}
    c.p.rad=32; c.p.sh=26; c.p.refl=0.5; c.p.reflH=180;
    c.p.x=0.5; c.p.y=0.4372; c.p.fit='cover';
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
    toastIt('اتطبّق إطار المرجع على: '+((c.text||c.name||'الكليب')).slice(0,24));
  }
  function card(){
    var d=document.createElement('div'); d.className='it'; d.id='gmDubCard';
    d.style.cssText='grid-column:1/-1;display:flex;gap:10px;align-items:center;padding:8px;border:1px solid #2fd47a55;border-radius:12px;background:#12211a;cursor:pointer';
    var th=document.createElement('canvas'); th.width=th.height=64;
    var x=th.getContext('2d');
    x.fillStyle='#07181A'; x.fillRect(0,0,64,64);
    x.fillStyle='#EAE3C6'; x.beginPath(); x.moveTo(12,8); x.lineTo(54,8); x.lineTo(52,20); x.lineTo(15,20); x.closePath(); x.fill();
    x.fillStyle='#2b3b3f'; x.fillRect(12,24,40,26);
    x.fillStyle='#E7A639'; x.fillRect(20,54,24,3);
    th.style.cssText='width:64px;height:64px;border-radius:8px;flex:0 0 auto';
    d.appendChild(th);
    var t=document.createElement('div');
    t.innerHTML='<div style="font:800 12.5px Cairo,sans-serif;color:#e6e8ee">'+NAME+'</div><div style="font:600 10.5px/1.6 Cairo,sans-serif;color:#8b90a0">مشهد ١٠٨٠×١٩٢٠ جاهز: بانر ورقي + إطار فيديو + لوجو. النص ورقم الحلقة يتعدّلوا.</div>';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); build() };
    var fb=document.createElement('button'); fb.type='button'; fb.textContent='إطار الفيديو';
    fb.title='يطبّق إطار المرجع على العنصر المحدد: حواف 32px + ظل + انعكاس';
    fb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    fb.onclick=function(e){ e.stopPropagation(); applyFrame() };
    d.appendChild(fb);
    var nb=document.createElement('button'); nb.type='button'; nb.textContent='القواعد';
    nb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    nb.onclick=function(e){ e.stopPropagation(); notesOverlay() };
    d.appendChild(nb);
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='tmpl') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmDubCard')) return;
      g.insertBefore(card(), g.firstChild);
    }catch(e){}
  }

  /* ضبط تلقائي: الكابشن ما يخرجش بره القصاصة — بنقيس النص ونصغّر الخط لو احتاج */
  function fitCaption(){
    try{ window.__fitRuns=(window.__fitRuns||0)+1;
      var fr=null,cap=null;
      for(var i=0;i<S.clips.length;i++){ var c=S.clips[i]; if(c.type==='code'&&c.kind==='dubframe') fr=c }
      if(!fr) return;
      cap=clipById(fr.p.capId); if(!cap) return;
      var w=S.w||1080;
      var g=document.createElement('canvas').getContext('2d');
      var size=cap.p.size||76;
      var guard=0;
      while(guard++<24){
        g.font='900 '+size+'px "Tajawal","Cairo",sans-serif';
        var tw=g.measureText(cap.text||'').width;
        if(tw+150*(w/1080) <= w-90) break;
        size-=2; if(size<=44) break;
      }
      if(Math.round(size)!==Math.round(cap.p.size)){ cap.p.size=size; try{buildTL()}catch(e){}; try{req()}catch(e){} }
      window.__fitLast={size:Math.round(size),tw:Math.round(tw||0)};
    }catch(e){ window.__fitErr=String(e&&e.message||e) }
  }
  try{ window.fitCaption=fitCaption }catch(e){}
  setInterval(fitCaption,900);

  setInterval(mount,800); setTimeout(mount,1500);
  window.gmDubTemplate=build; window.gmDubNotes=notesOverlay;
})();


/* ---- قالب «دوبلاج كوميدى» — نسخة المواصفات الرسمية (aftkakat style spec, 29 Dec 2026) ---- */
(function(){
  if(window.__GMDUB2)return; window.__GMDUB2=1;
  var NAME='دوبلاج كوميدى';
  var SPEC={
    bgTop:'#0B2426', bgBottom:'#061415', accent:'#E9A83A', paper:'#F3E8CD', ink:'#261A0C',
    barText:'#B0AA9C', light:'#F5EEE2',
    scrapH:158, scrapTop:96, scrapPad:150,
    capFont:'Tajawal', capSize:76, capTopInScrap:44,
    logoFont:'Lalezar', logoSize:104, logoTop:1610,
    barFont:'Tajawal', barSize:32, lineY:1724, barTextY:1752, barPad:54,
    vidX:108, vidY:300, vidW:864, vidH:1080, vidR:30,
    shDX:8, shDY:22, shBlur:24, shA:0.63,
    reflH:110, reflGap:6, reflA:0.30
  };
  var RULES=[
    'دوبلاج عامية بالكامل زي حوار المشهد.',
    'لكل شخصية صوت من نفس جنسها: Fenrir للأثقل، Puck للأصغر.',
    'كل جملة على حركة شفايفها في الصورة.',
    'الصوت الأصلي بيتشال قبل التصدير.',
    'الصورة copy بدون إعادة ترميز.',
    'أقصى سرعة للتسريع ١٫٣٥×.',
    'الكابشن: جملة واحدة، ٤ كلمات كحد أقصى، نكتة مش وصف للمشهد.',
    'التصدير: 1080×1920 · 25fps · H.264 CRF 24 · AAC 192k · -16 LUFS · قمة -1.5 dBTP.'
  ];
  function toastIt(t){ try{ toast(t) }catch(e){} }
  /* الخطوط المضمّنة */
  (function fonts(){
    try{
      var list=[['Tajawal','assets/fonts/Tajawal-Bold.ttf','700'],['Tajawal','assets/fonts/Tajawal-Bold.ttf','900'],['Tajawal','assets/fonts/Tajawal-Bold.ttf','bold'],['Tajawal','assets/fonts/Tajawal-Medium.ttf','500'],['Tajawal','assets/fonts/Tajawal-Medium.ttf','600'],['Lalezar','assets/fonts/Lalezar-Regular.ttf','400'],['Lalezar','assets/fonts/Lalezar-Regular.ttf','900']];
      window.__GMFONTP=[];
      /* ملف الخط الواحد كان بيتجاب لحد ٣ مرات (وزن ٧٠٠/٩٠٠/bold على نفس الملف) —
         بنجيب البايتات مرة واحدة ونعمل منها FontFace لكل وزن. */
      var __ffCache={};
      var fetchBuf=function(url){ if(!__ffCache[url])__ffCache[url]=fetch(url).then(function(r){return r.arrayBuffer()}); return __ffCache[url] };
      list.forEach(function(f){
        try{
          var pr=fetchBuf(f[1]).then(function(buf){
            var ff=new FontFace(f[0],buf,{weight:f[2]});
            return ff.load().then(function(l){ try{document.fonts.add(l)}catch(e){}; return l });
          }).catch(function(){ return null });
          window.__GMFONTP.push(pr);
        }catch(e){}
      });
    }catch(e){}
  })();
  function loadImg(src){ return new Promise(function(res){ var i=new Image(); i.onload=function(){res(i)}; i.onerror=function(){res(null)}; i.src=src }) }
  /* كليب «كود» بيرسم القصاصة + الخط الفاصل + مثلث التشغيل، مقاساته من النص الفعلي */
  function ensureDraw(){
    if(window.__GMDRAW) return;
    window.__GMDRAW=1;
    var old=window.DRAW&&window.DRAW.render;
    window.DRAW=window.DRAW||{};
    window.DRAW.render=function(ctx,c,lt,w,h,P){
      if(!c||c.kind!=='dubframe'){ if(old) return old.apply(window.DRAW,arguments); return }
      var k=w/1080;
      var cap='',bar='';
      try{ cap=(clipById(c.p.capId)||{}).text||''; }catch(e){}
      try{ bar=(clipById(c.p.barId)||{}).text||''; }catch(e){}
      ctx.save();
      /* القصاصة — العرض = عرض الكابشن + 150، والخط بيصغر لو النص طويل */
      ctx.direction='rtl'; ctx.textAlign='center'; ctx.textBaseline='middle';
      try{ ctx.letterSpacing='0px' }catch(e){}
      var base=SPEC.capSize*k;
      ctx.font='700 '+base+'px Tajawal, Cairo, sans-serif';
      var twBase=Math.max(1, ctx.measureText(cap||' ').width);
      var maxText=Math.max(120*k, w-60-150*k);
      var fitK=Math.min(1, maxText/twBase);
      var capSize=Math.max(30*k, base*fitK);
      ctx.font='700 '+capSize+'px Tajawal, Cairo, sans-serif';
      var tw=ctx.measureText(cap||' ').width;
      var sw=Math.min(w-60, Math.max(220*k, tw+SPEC.scrapPad*k)), shh=SPEC.scrapH*k, sx=(w-sw)/2, sy=SPEC.scrapTop*k;
      /* ظل القصاصة */
      ctx.save();
      ctx.shadowColor='rgba(0,0,0,.47)'; ctx.shadowBlur=16*k; ctx.shadowOffsetX=4*k; ctx.shadowOffsetY=14*k;
      ctx.fillStyle=SPEC.paper; ctx.beginPath(); ctx.rect(sx,sy,sw,shh); ctx.fill();
      ctx.restore();
      /* حواف ممزقة: قطع 36–64px بانحراف حتى 5px */
      var seed=c.p.seed||7;
      function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff }
      function torn(x0,y0,x1,y1,horiz){
        ctx.beginPath();
        if(horiz){ ctx.moveTo(x0,y0); var x=x0; while(x<x1){ var step=(36+rnd()*28)*k; var nx=Math.min(x1,x+step); ctx.lineTo(nx,y0+(rnd()*10-5)*k); x=nx } ctx.lineTo(x1,y0); }
        else{ ctx.moveTo(x0,y0); var y=y0; while(y<y1){ var step2=(36+rnd()*28)*k; var ny=Math.min(y1,y+step2); ctx.lineTo(x0+(rnd()*10-5)*k,ny); y=ny } ctx.lineTo(x0,y1); }
      }
      ctx.fillStyle=SPEC.paper;
      ctx.beginPath();
      ctx.moveTo(sx,sy);
      var x=sx; var s2=c.p.seed||7;
      function rnd2(){ s2=(s2*1103515245+12345)&0x7fffffff; return s2/0x7fffffff }
      while(x<sx+sw){ var st=(36+rnd2()*28)*k; var nx=Math.min(sx+sw,x+st); ctx.lineTo(nx,sy+(rnd2()*10-5)*k); x=nx }
      var y=sy;
      while(y<sy+shh){ var st2=(36+rnd2()*28)*k; var ny=Math.min(sy+shh,y+st2); ctx.lineTo(sx+sw+(rnd2()*10-5)*k,ny); y=ny }
      x=sx+sw;
      while(x>sx){ var st3=(36+rnd2()*28)*k; var nx2=Math.max(sx,x-st3); ctx.lineTo(nx2,sy+shh+(rnd2()*10-5)*k); x=nx2 }
      y=sy+shh;
      while(y>sy){ var st4=(36+rnd2()*28)*k; var ny2=Math.max(sy,y-st4); ctx.lineTo(sx+(rnd2()*10-5)*k,ny2); y=ny2 }
      ctx.closePath(); ctx.fill();
      /* حبيبات 5% */
      try{
        ctx.globalAlpha=.05; ctx.fillStyle='#000';
        for(var i=0;i<90;i++){ var gx=sx+rnd2()*sw, gy=sy+rnd2()*shh; ctx.fillRect(gx,gy,1.2*k,1.2*k) }
        ctx.globalAlpha=1;
      }catch(e){}
      /* الكابشن نفسه (مرسوم هنا عشان يفضل جوه القصاصة مهما طال) */
      try{
        ctx.fillStyle=SPEC.ink; ctx.direction='rtl'; ctx.textAlign='center'; ctx.textBaseline='middle';
        try{ ctx.letterSpacing='0px' }catch(e){}
        ctx.font='700 '+capSize+'px Tajawal, Cairo, sans-serif';
        ctx.fillText(cap||'', w/2, sy+SPEC.capTopInScrap*k+capSize*0.62);
      }catch(e){}
      /* الخط الفاصل + مثلث التشغيل */
      ctx.font='500 '+(SPEC.barSize*k)+'px Tajawal, Cairo, sans-serif';
      var bw=ctx.measureText(bar||' ').width+SPEC.barPad*k;
      var lx=(w-bw)/2, ly=SPEC.lineY*k;
      ctx.strokeStyle='rgba(233,168,58,.43)'; ctx.lineWidth=Math.max(1,2*k);
      ctx.beginPath(); ctx.moveTo(lx,ly); ctx.lineTo(lx+bw,ly); ctx.stroke();
      /* المثلث على شمال الخط: 24×30 */
      var tx=lx-14*k, ty=ly-8*k;
      ctx.fillStyle=SPEC.accent; ctx.beginPath();
      ctx.moveTo(tx,ty); ctx.lineTo(tx,ty+30*k); ctx.lineTo(tx+24*k,ty+15*k); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
  }
  async function build(){
    ensureDraw();
    try{ if(window.__GMFONTP) await Promise.all(window.__GMFONTP); }catch(e){}
    try{ await Promise.all([document.fonts.load('700 76px Tajawal'),document.fonts.load('500 32px Tajawal'),document.fonts.load('400 104px Lalezar')]); }catch(e){}
    try{ snap() }catch(e){}
    var V='?v='+Date.now();
    var bg=await loadImg('assets/gm-dub-bg2.png'+V);
    var slot=await loadImg('assets/gm-dub-slot2.png'+V);
    if(!bg){ toastIt('مش لاقي ملفات القالب'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    function add(clip){ try{ var cc=addClip(clip,false); if(cc&&cc.type==='text'){ try{ cc.cap=0; delete cc.words; delete cc.cap }catch(e){} } return cc }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    if(slot) add({type:'media',track:'media',el:slot,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    var cap=add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.5,y:(SPEC.scrapTop+SPEC.capTopInScrap+SPEC.capSize*0.55)/1920,size:SPEC.capSize,col:SPEC.ink,font:'Tajawal',sh:0,shc:'transparent',shb:0,op:0}});
    try{ if(cap){ cap.p.op=0; cap.name='كابشن القصاصة' } }catch(e){}
    var logoT=add({type:'text',track:'text',start:0,dur:D,text:'افتكاسات',
      p:{x:0.5,y:(SPEC.logoTop+SPEC.logoSize*0.62)/1920,size:SPEC.logoSize,col:SPEC.accent,font:'Lalezar',sh:0,shc:'transparent',shb:0}});
    var bar=add({type:'text',track:'text',start:0,dur:D,text:'الحلقة الأولى • مسرح مصر',
      p:{x:0.5,y:(SPEC.barTextY+SPEC.barSize*0.62)/1920,size:SPEC.barSize,col:SPEC.barText,font:'Tajawal',sh:0,shc:'transparent',shb:0}});
    var frame=add({type:'code',track:'media',start:0,dur:D,kind:'dubframe',p:{capId:cap&&cap.id,barId:bar&&bar.id,seed:7}});
    try{ if(cap)cap.p.op=1 }catch(e){}
    try{ S.sel=null; S.msel=[] }catch(e){}
    try{ if(typeof sizeCanvas==='function')sizeCanvas() }catch(e){}
    try{ buildTL() }catch(e){}
    try{ if(window.reqFull)reqFull(); else req() }catch(e){}
    setTimeout(function(){ try{ if(typeof sizeCanvas==='function')sizeCanvas(); if(window.reqFull)reqFull() }catch(e){} },400);
    try{ toast('القالب اتحمّل: '+NAME+' — عدّل الكابشن وشريط الحلقة من الخصائص') }catch(e){}
  }
  function notesOverlay(){
    var old=document.getElementById('gmDubNotes'); if(old){old.remove();return}
    var o=document.createElement('div'); o.id='gmDubNotes';
    o.style.cssText='position:fixed;inset:0;z-index:9999;background:#000000aa;display:flex;align-items:center;justify-content:center;direction:rtl';
    var c=document.createElement('div');
    c.style.cssText='width:min(540px,92vw);max-height:80vh;overflow:auto;background:#161a20;border:1px solid #2a2f38;border-radius:14px;padding:16px 18px;color:#e6e8ee;font:600 13px/1.8 Tajawal,Cairo,sans-serif';
    c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
      '<b style="font:700 15px Tajawal,Cairo,sans-serif">قواعد «'+NAME+'»</b>'+
      '<button id="gmDubX" style="background:#23272f;border:0;color:#cfd3da;border-radius:8px;padding:3px 10px;cursor:pointer;font:800 14px Cairo">×</button></div>'+
      '<ol style="margin:0;padding-inline-start:18px">'+RULES.map(function(r){return '<li>'+r+'</li>'}).join('')+'</ol>'+
      '<div style="margin-top:10px;color:#8b90a0;font-size:11.5px">المقاسات من حزمة الستايل: 1080×1920 · الفيديو 864×1080 عند (108,300) · استدارة 30px · الظل (+8,+22) تمويه 24 أسود 63% · الانعكاس 110px بشفافية 30% · القصاصة #F3E8CD ارتفاع 158 أعلاها 96 · كابشن Tajawal Bold 76 #261A0C · لوجو Lalezar 104 #E9A83A · شريط الحلقة Tajawal Medium 32 #B0AA9C</div>';
    o.appendChild(c); document.body.appendChild(o);
    o.onclick=function(e){ if(e.target===o)o.remove() };
    c.querySelector('#gmDubX').onclick=function(){ o.remove() };
  }
  function card(){
    var d=document.createElement('div'); d.className='it'; d.id='gmDubCard';
    d.style.cssText='grid-column:1/-1;display:flex;gap:10px;align-items:center;padding:8px;border:1px solid #2fd47a55;border-radius:12px;background:#12211a;cursor:pointer';
    var th=document.createElement('canvas'); th.width=th.height=64;
    var x=th.getContext('2d');
    x.fillStyle='#0B2426'; x.fillRect(0,0,64,64);
    x.fillStyle='#F3E8CD'; x.fillRect(12,6,40,11);
    x.fillStyle='#1a2024'; x.fillRect(12,22,40,26);
    x.fillStyle='#E9A83A'; x.fillRect(20,54,24,3);
    th.style.cssText='width:64px;height:64px;border-radius:8px;flex:0 0 auto';
    d.appendChild(th);
    var t=document.createElement('div');
    t.innerHTML='<div style="font:800 12.5px Cairo,sans-serif;color:#e6e8ee">'+NAME+'</div><div style="font:600 10.5px/1.6 Cairo,sans-serif;color:#8b90a0">مطابق لحزمة الستايل: قصاصة #F3E8CD + إطار 864×1080 + لوجو Lalezar + شريط الحلقة.</div>';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); build() };
    var nb=document.createElement('button'); nb.type='button'; nb.textContent='القواعد';
    nb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    nb.onclick=function(e){ e.stopPropagation(); notesOverlay() };
    d.appendChild(nb);
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='tmpl') return;
      var g=document.getElementById('grid'); if(!g) return;
      var old=document.getElementById('gmDubCard'); if(old&&old.dataset.v!=='2') old.remove();
      if(document.getElementById('gmDubCard')) return;
      var c=card(); c.dataset.v='2'; g.insertBefore(c, g.firstChild);
    }catch(e){}
  }
  setInterval(mount,800); setTimeout(mount,1500);
  window.gmDubTemplate=build; window.gmDubNotes=notesOverlay;
})();


/* ---- أشكال جاهزة (زجاج) + بانل حركة بـ٨ اتجاهات ---- */
(function(){
  if(window.__GMGSHAPE)return; window.__GMGSHAPE=1;
  var VAR={
    slab:{n:'لوح زجاج فاضي',w:.62,h:.30,r:26,tint:'#cfe9dd'},
    card:{n:'كارت زجاج',w:.46,h:.26,r:22,tint:'#d8ecff'},
    chip:{n:'شريحة لوجو',w:.30,h:.13,r:18,tint:'#e6f5ea'},
    bar:{n:'شريط باسم',w:.56,h:.10,r:14,tint:'#f2f7ee'}
  };
  var DIRS=[['↖',-1,-1],['↑',0,-1],['↗',1,-1],['←',-1,0],['•',0,0],['→',1,0],['↙',-1,1],['↓',0,1],['↘',1,1]];
  var DIST=[['من بره الفريم',1.15],['مسافة قصيرة',0.22],['نقطة على الكانفس',0.0]];
  function toastIt(t){ try{ toast(t) }catch(e){} }
  /* رسم الشكل الزجاجي */
  (function draw(){
    if(window.__GMGDRW) return; window.__GMGDRW=1;
    var old=window.DRAW&&window.DRAW.render;
    window.DRAW=window.DRAW||{};
    window.DRAW.render=function(ctx,c,lt,w,h,P){
      if(!c||c.kind!=='gshape'){ if(old) return old.apply(window.DRAW,arguments); return }
      var V=VAR[c.variant]||VAR.slab, k=w/1080;
      var bw=(P.w||V.w)*w, bh=(P.h||V.h)*h, r=(P.r||V.r)*k;
      var cx=(P.x??.5)*w, cy=(P.y??.5)*h;
      ctx.save();
      /* ظل */
      ctx.shadowColor='rgba(0,0,0,.42)'; ctx.shadowBlur=26*k; ctx.shadowOffsetY=12*k;
      /* زجاج: تدرج أبيض شفاف */
      var g=ctx.createLinearGradient(cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2);
      g.addColorStop(0,'rgba(255,255,255,.30)');
      g.addColorStop(.45,'rgba(255,255,255,.13)');
      g.addColorStop(1,'rgba(255,255,255,.22)');
      ctx.fillStyle=g;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,r); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh);
      ctx.fill();
      /* لمعة أعلى */
      ctx.shadowColor='transparent';
      var g2=ctx.createLinearGradient(0,cy-bh/2,0,cy-bh/2+bh*.42);
      g2.addColorStop(0,'rgba(255,255,255,.38)'); g2.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=g2; ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh*.42,[r,r,0,0]); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh*.42); ctx.fill();
      /* حدود رقيقة + تينت goby */
      ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=Math.max(1,1.6*k);
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,r); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh); ctx.stroke();
      ctx.strokeStyle='rgba(47,212,122,.45)'; ctx.lineWidth=Math.max(1,2*k);
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2+3*k,cy-bh/2+3*k,bw-6*k,bh-6*k,Math.max(2,r-3*k)); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh); ctx.stroke();
      /* نص إن وجد */
      if(c.text){ ctx.fillStyle='rgba(10,24,18,.82)'; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.font='700 '+(Math.min(bh*.42,44*k))+'px Tajawal, Cairo, sans-serif';
        ctx.fillText(c.text,cx,cy) }
      ctx.restore();
    };
  })();
  function addShape(variant){
    var V=VAR[variant]; if(!V) return;
    try{ snap() }catch(e){}
    var c=addClip({type:'code',track:'media',kind:'gshape',variant:variant,start:S.t,dur:Math.max(3,S.defDur||5),
      text:variant==='chip'?'GOBY':variant==='bar'?'اسم الضيف':'',
      p:{x:.5,y:.42,w:V.w,h:V.h,r:V.r,op:1}});
    try{ if(c){ c.name='شكل: '+V.n } }catch(e){}
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
    toastIt('اتضاف: '+V.n+' — افتح بانل الحركة من الخصائص');
  }
  /* ---- بانل الحركة ---- */
  function cfg(c){ c.gmMotion=c.gmMotion||{inDir:4,inDist:0,outDir:4,outDist:0,inDur:.6,outDur:.6,same:true}; return c.gmMotion }
  function offset(dirIdx,distVal,w,h){
    var d=DIRS[dirIdx]||DIRS[4]; return {dx:d[1]*distVal, dy:d[2]*distVal};
  }
  function applyMotion(c){
    if(!c||c.kind!=='gshape') return;
    var m=cfg(c), base={x:(c.p.x??.5), y:(c.p.y??.5)};
    var din=offset(m.inDir,DIST[m.inDist][1]);
    var dout=offset(m.same?m.inDir:m.outDir, DIST[m.same?m.inDist:m.outDist][1]);
    var kf={};
    var tin=Math.max(.05,+m.inDur||.6), tout=Math.max(.05,+m.outDur||.6);
    if(m.inDist===2 && m.inDir===4){ /* نقطة على الكانفس: ظهور بالشفافية */
      kf.op=[[0,0],[tin,1]];
    } else {
      kf.x=[[0, base.x+din.dx],[tin, base.x]];
      kf.y=[[0, base.y+din.dy],[tin, base.y]];
      kf.op=[[0,0],[tin*.6,1]];
    }
    var end=Math.max(tin+.1, c.dur-tout);
    if(m.outDist===2 && (m.same?m.inDir:m.outDir)===4){
      kf.op=kf.op.concat([[end,1],[c.dur,0]]);
    } else {
      kf.x=kf.x.concat([[end, base.x],[c.dur, base.x+dout.dx]]);
      kf.y=kf.y.concat([[end, base.y],[c.dur, base.y+dout.dy]]);
      kf.op=kf.op.concat([[end,1],[c.dur,0]]);
    }
    c.kf=kf;
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
  }
  function panel(){
    var c=null; try{ c=(typeof sel==='function')?sel():null }catch(e){}
    var insp=document.getElementById('insp'); if(!insp) return;
    var old=document.getElementById('gmMotionPanel'); if(old) old.remove();
    if(!c||c.kind!=='gshape') return;
    var m=cfg(c);
    var box=document.createElement('div'); box.id='gmMotionPanel';
    box.style.cssText='direction:rtl;margin:6px 8px 10px;padding:9px;border:1px solid #2a2d36;border-radius:10px;background:#101216;font:600 11px Cairo,sans-serif;color:#dfe3ea';
    box.innerHTML='<div style="font:800 12px Cairo;margin-bottom:6px">حركة الشكل</div>';
    function grid(title,cur,cb){
      var wrap=document.createElement('div'); wrap.style.cssText='margin-bottom:6px';
      var t=document.createElement('div'); t.textContent=title; t.style.cssText='font:700 10.5px Cairo;color:#9aa1ad;margin-bottom:3px';
      wrap.appendChild(t);
      var g=document.createElement('div'); g.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:3px;max-width:132px';
      DIRS.forEach(function(d,i){
        var b=document.createElement('button'); b.type='button'; b.textContent=d[0];
        b.style.cssText='height:26px;border-radius:6px;border:1px solid '+(i===cur?'#2fd47a':'#33363e')+';background:'+(i===cur?'#173626':'#1b1e25')+';color:'+(i===cur?'#7ef0b0':'#cfd3da')+';font:700 13px Cairo;cursor:pointer';
        b.onclick=function(){ cb(i) };
        g.appendChild(b);
      });
      wrap.appendChild(g); return wrap;
    }
    function distRow(title,cur,cb){
      var w=document.createElement('div'); w.style.cssText='margin-bottom:6px';
      var t=document.createElement('div'); t.textContent=title; t.style.cssText='font:700 10.5px Cairo;color:#9aa1ad;margin-bottom:3px';
      w.appendChild(t);
      var row=document.createElement('div'); row.style.cssText='display:flex;gap:3px;flex-wrap:wrap';
      DIST.forEach(function(d,i){
        var b=document.createElement('button'); b.type='button'; b.textContent=d[0];
        b.style.cssText='padding:4px 6px;border-radius:6px;border:1px solid '+(i===cur?'#2fd47a':'#33363e')+';background:'+(i===cur?'#173626':'#1b1e25')+';color:'+(i===cur?'#7ef0b0':'#cfd3da')+';font:700 10px Cairo;cursor:pointer';
        b.onclick=function(){ cb(i) };
        row.appendChild(b);
      });
      w.appendChild(row); return w;
    }
    function num(label,val,cb){
      var w=document.createElement('div'); w.style.cssText='display:flex;align-items:center;gap:6px;margin-bottom:6px';
      var l=document.createElement('span'); l.textContent=label; l.style.cssText='flex:1;color:#9aa1ad;font:700 10.5px Cairo';
      var i=document.createElement('input'); i.type='number'; i.step='0.1'; i.min='0.1'; i.value=val;
      i.style.cssText='width:64px;height:24px;border-radius:6px;border:1px solid #33363e;background:#171a20;color:#e6e8ee;font:700 11px Cairo;padding:0 6px';
      i.onchange=function(){ cb(+i.value) };
      w.appendChild(l); w.appendChild(i); return w;
    }
    box.appendChild(grid('الدخول',m.inDir,function(i){ m.inDir=i; if(m.same)m.outDir=i; applyMotion(c); panel() }));
    box.appendChild(distRow('مسافة الدخول',m.inDist,function(i){ m.inDist=i; applyMotion(c); panel() }));
    box.appendChild(grid('الخروج',m.same?m.inDir:m.outDir,function(i){ m.outDir=i; applyMotion(c); panel() }));
    box.appendChild(distRow('مسافة الخروج',m.same?m.inDist:m.outDist,function(i){ m.outDist=i; applyMotion(c); panel() }));
    box.appendChild(num('مدة الدخول (ث)',m.inDur,function(v){ m.inDur=v; applyMotion(c); panel() }));
    box.appendChild(num('مدة الخروج (ث)',m.outDur,function(v){ m.outDur=v; applyMotion(c); panel() }));
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:4px;margin-top:4px';
    var same=document.createElement('button'); same.type='button'; same.textContent='الخروج نفس الدخول بالعكس';
    same.style.cssText='flex:1;padding:5px 6px;border-radius:7px;border:1px solid '+(m.same?'#2fd47a':'#33363e')+';background:'+(m.same?'#173626':'#1b1e25')+';color:'+(m.same?'#7ef0b0':'#cfd3da')+';font:700 10px Cairo;cursor:pointer';
    same.onclick=function(){ m.same=!m.same; if(m.same)m.outDir=m.inDir; applyMotion(c); panel() };
    row.appendChild(same); box.appendChild(row);
    insp.insertBefore(box, insp.firstChild.nextSibling);
  }
  /* تاب «أشكال جاهزة» في المكتبة */
  function card(variant){
    var V=VAR[variant];
    var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:6px';
    var th=document.createElement('canvas'); th.width=th.height=96;
    var x=th.getContext('2d');
    x.fillStyle='#0d1a18'; x.fillRect(0,0,96,96);
    var bw=Math.round(96*V.w), bh=Math.round(96*V.h), bx=(96-bw)/2, by=(96-bh)/2, r=Math.min(12,V.r/2);
    x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=8; x.shadowOffsetY=4;
    var g=x.createLinearGradient(bx,by,bx+bw,by+bh);
    g.addColorStop(0,'rgba(255,255,255,.42)'); g.addColorStop(1,'rgba(255,255,255,.16)');
    x.fillStyle=g; x.beginPath(); x.roundRect ? x.roundRect(bx,by,bw,bh,r) : x.rect(bx,by,bw,bh); x.fill();
    x.shadowColor='transparent'; x.strokeStyle='rgba(47,212,122,.5)'; x.lineWidth=1.5;
    x.beginPath(); x.roundRect ? x.roundRect(bx,by,bw,bh,r) : x.rect(bx,by,bw,bh); x.stroke();
    th.style.cssText='width:100%;border-radius:8px';
    d.appendChild(th);
    var t=document.createElement('div'); t.textContent=V.n; t.style.cssText='font:700 10.5px Cairo,sans-serif;color:#cfd3da;text-align:center';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); addShape(variant) };
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='gshape') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmShapeWrap')) return;
      var wrap=document.createElement('div'); wrap.id='gmShapeWrap';
    var srch=document.createElement('input'); srch.id='gmShapeSearch'; srch.type='text'; srch.placeholder='ابحث في الأشكال…'; srch.value=window.__gmShapeQ||'';
    srch.style.cssText='grid-column:1/-1;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:2px';
    srch.oninput=function(){ window.__gmShapeQ=this.value; var w=document.getElementById('gmShapeWrap'); if(w){ w.remove(); window.__gmGridSig=null; grid(); var n2=document.getElementById('gmShapeSearch'); if(n2){ n2.focus(); n2.setSelectionRange(n2.value.length,n2.value.length); } } };
    wrap.appendChild(srch);
      wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:4px 0 8px';
      ['slab','card','chip','bar'].forEach(function(v){ wrap.appendChild(card(v)) });
      g.insertBefore(wrap,g.firstChild);
    }catch(e){}
  }
  setInterval(mount,800); setTimeout(mount,1500);
  setInterval(panel,900);
  window.gmAddShape=addShape; window.gmApplyMotion=applyMotion;
  /* تسجيل التاب — عبر window.LIBTABS/LIBGROUPS لأنها نفس مصفوفات التطبيق */
  try{
    var LT=window.LIBTABS, LG=window.LIBGROUPS;
    if(LT && !LT.some(function(t){return t[0]==='gshape'})){
      LT.push(['gshape','أشكال جاهزة']);
      if(LG && !LG.some(function(g){return g[0]==='أشكال'})) LG.push(['أشكال',['gshape']]);
      var prevTab=(typeof tab!=='undefined')?tab:null;
      try{ if(window.openLibTab){ window.openLibTab('gshape'); if(prevTab) window.openLibTab(prevTab); } }catch(e){}
    }
  }catch(e){}
})();

/* ---- إصلاح: أزرار شريط التايم لاين تفقد كلامها بعد قفل الإنسبكتور الطويل ---- */
(function(){ if(window.__GMTLLBL)return; window.__GMTLLBL=1;
  var orig=window.hideLabels;
  if(typeof orig==='function'){
    window.hideLabels=function(){
      var r=orig.apply(this,arguments);
      try{ document.querySelectorAll('#tlbar button').forEach(function(b){ if(b.querySelector(':scope > span.tlb')) b.dataset.gmtlb='1' }); }catch(e){}
      return r;
    };
  }
  function restore(){
    try{
      if(document.body.classList.contains('gmInspTall')) return;
      document.querySelectorAll('#tlbar button[data-gmtlb]').forEach(function(b){
        var sp=b.querySelector(':scope > span.tlb'); if(!sp) return;
        b.replaceChild(document.createTextNode(sp.textContent), sp);
        b.classList.remove('ib');
        delete b.dataset.gmtlb;
      });
    }catch(e){}
  }
  try{ new MutationObserver(function(){ restore() }).observe(document.body,{attributes:true,attributeFilter:['class']}); }catch(e){}
  setTimeout(restore,4000);
  setInterval(restore,900);
  window.gmRestoreTL=restore;
})();


/* ===== gmShapesV2 — مكتبة «أشكال جاهزة» (40 شكل) + 40 بريست حركة ===== */
(function(){ if(window.__GMSH2)return; window.__GMSH2=1;
var ACC='#2fd47a', INK='#0B1410', TXT='#EAF3EE';
function rr(x,cx,cy,w,h,r){ x.beginPath(); if(x.roundRect)x.roundRect(cx,cy,w,h,Math.min(r,w/2,h/2)); else x.rect(cx,cy,w,h); }
function glassBox(x,cx,cy,w,h,r,alpha){
  var g=x.createLinearGradient(0,cy-h/2,0,cy+h/2);
  g.addColorStop(0,'rgba(255,255,255,'+(0.30*alpha)+')');
  g.addColorStop(.45,'rgba(255,255,255,'+(0.12*alpha)+')');
  g.addColorStop(1,'rgba(255,255,255,'+(0.05*alpha)+')');
  rr(x,cx-w/2,cy-h/2,w,h,r); x.fillStyle=g; x.fill();
  x.strokeStyle='rgba(255,255,255,'+(0.55*alpha)+')'; x.lineWidth=Math.max(1.2,w*0.006); x.stroke();
  rr(x,cx-w/2+2,cy-h/2+2,w-4,h*0.30,r*0.7); x.fillStyle='rgba(255,255,255,'+(0.10*alpha)+')'; x.fill();
}
function label(x,t,cx,cy,size,col,weight){
  x.save(); x.fillStyle=col||TXT; x.textAlign='center'; x.textBaseline='middle';
  x.font=(weight||700)+' '+size+'px Tajawal, Cairo, sans-serif';
  try{ x.direction='rtl'; }catch(e){}
  x.fillText(t,cx,cy); x.restore();
}
function accentBar(x,cx,cy,w,h,r){ rr(x,cx-w/2,cy-h/2,w,h,r||h/2); x.fillStyle=ACC; x.fill(); }

var SH=[
 ['g-slab','لوح زجاج','زجاج','glass',{r:26,ratio:.66,text:'لوح'}],
 ['g-card','كارت زجاج','زجاج','glass',{r:20,ratio:.56,text:'كارت'}],
 ['g-chip','شريحة لوجو','زجاج','glass',{r:999,ratio:.26,text:'LOGO'}],
 ['g-bar','شريط باسم','زجاج','glass',{r:14,ratio:.18,text:'اسم الحلقة'}],
 ['g-circle','دايرة زجاج','زجاج','circle',{text:'دايرة'}],
 ['c-up','كارت طالع من تحت','كروت','cardUp',{text:'طالع'}],
 ['c-split','كارت بينقسم','كروت','cardSplit',{text:'بينقسم'}],
 ['c-fold','كارت بيتلم','كروت','cardFold',{text:'بيتلم'}],
 ['c-circle','دايرة بتفتح كارت','كروت','circleCard',{text:'بتفتح'}],
 ['c-liquid','إرجاع سائل','كروت','liquidBack',{text:'سائل'}],
 ['q-line','اقتباس بخط','اقتباس','quote',{style:0,text:'«الجملة هنا»'}],
 ['q-marks','اقتباس بعلامات','اقتباس','quote',{style:1,text:'«الجملة هنا»'}],
 ['q-box','اقتباس في صندوق','اقتباس','quote',{style:2,text:'«الجملة هنا»'}],
 ['q-side','اقتباس جانبي','اقتباس','quote',{style:3,text:'«الجملة هنا»'}],
 ['i-chip','شريحة معلومة','معلومة','info',{style:0,text:'معلومة'}],
 ['i-panel','بانل معلومة','معلومة','info',{style:1,text:'معلومة'}],
 ['i-icon','أيقونة معلومة','معلومة','info',{style:2,text:'معلومة'}],
 ['i-stat','رقم وإحصائية','معلومة','info',{style:3,text:'85%'}],
 ['s-pill','زر اشترك كبسولة','اشتراك','sub',{style:0,text:'اشترك'}],
 ['s-red','زر اشترك أحمر','اشتراك','sub',{style:1,text:'اشترك'}],
 ['s-glass','زر اشترك زجاج','اشتراك','sub',{style:2,text:'اشترك'}],
 ['b-new','شارة جديد','شارة','badge',{style:0,text:'جديد'}],
 ['b-live','شارة مباشر','شارة','badge',{style:1,text:'مباشر'}],
 ['b-verify','شارة موثّق','شارة','badge',{style:2,text:'موثّق'}],
 ['d-burst','خصم انفجاري','خصم','discount',{style:0,text:'50%'}],
 ['d-tag','تاج خصم','خصم','discount',{style:1,text:'خصم 30%'}],
 ['d-strip','شريط خصم','خصم','discount',{style:2,text:'خصم 20%'}],
 ['n-big','عدّاد رقم كبير','عدّاد','counter',{style:0,text:'1000'}],
 ['n-card','عدّاد في كارت','عدّاد','counter',{style:1,text:'250'}],
 ['n-ring','عدّاد في حلقة','عدّاد','counter',{style:2,text:'75%'}],
 ['p-bar','شريط تقدم','تقدم','progress',{style:0,text:'60%'}],
 ['p-steps','خطوات تقدم','تقدم','progress',{style:1,text:'3/5'}],
 ['p-ring','حلقة تقدم','تقدم','progress',{style:2,text:'80%'}],
 ['a-right','سهم يمين','سهم','arrow',{style:0}],
 ['a-curve','سهم منحني','سهم','arrow',{style:1}],
 ['a-dot','مؤشر نقطة','سهم','arrow',{style:2}],
 ['f-photo','إطار صورة','إطار','frame',{style:0,text:'صورة'}],
 ['f-polaroid','إطار بولارويد','إطار','frame',{style:1,text:'صورة'}],
 ['t-mini','جدول صغير','جدول','table',{style:0}],
 ['t-rows','جدول صفوف','جدول','table',{style:1}],
];
window.GMSHAPES=SH;

function drawShape(x,c,lt,w,h,P){
  var id=c.shapeId||'g-slab', s=null;
  for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var kind=s[3], pr=s[4]||{}, t=s[1];
  var AC=(c&&c.shapeColor)||ACC;
  if(c.shapeText) pr=Object.assign({},pr,{text:c.shapeText});
  var cx=(P.x==null?.5:P.x)*w, cy=(P.y==null?.5:P.y)*h;
  var bw=(P.w||0.62)*w, bh=bw*0.55;
  x.save(); x.translate(cx,cy);
  try{ x.direction='rtl'; }catch(e){}
  var fs=Math.max(12,bw*0.10);
  if(kind==='glass'){ bh=bw*pr.ratio; glassBox(x,0,0,bw,bh,pr.r*(bw/540),1); label(x,pr.text,0,0,fs*1.1,TXT); }
  else if(kind==='circle'){ var r=bw*0.34; x.beginPath(); x.arc(0,0,r,0,7); var g=x.createRadialGradient(0,-r*.4,r*.1,0,0,r); g.addColorStop(0,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,.08)'); x.fillStyle=g; x.fill(); x.strokeStyle='rgba(255,255,255,.55)'; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardUp'){ bh=bw*.62; rr(x,-bw/2,-bh/2,bw,bh,18); x.fillStyle='rgba(12,26,22,.86)'; x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); accentBar(x,0,bh/2-10,bw*.5,6); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='cardSplit'){ bh=bw*.6; var gp=bw*.03; rr(x,-bw/2,-bh/2,bw/2-gp,bh,14); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); rr(x,gp,-bh/2,bw/2-gp,bh,14); x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardFold'){ bh=bw*.58; rr(x,-bw/2,-bh/2,bw,bh*.8,16); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); x.beginPath(); x.moveTo(-bw/2,bh*.3); x.lineTo(bw/2,bh*.3); x.lineTo(bw/2,bh*.45); x.lineTo(-bw/2,bh*.45); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='circleCard'){ var rr2=bw*.2; x.beginPath(); x.arc(0,0,rr2,0,7); x.fillStyle='rgba(47,212,122,.9)'; x.fill(); rr(x,-bw*.35,-bh*.18,bw*.7,bh*.36,10); x.fillStyle='rgba(255,255,255,.92)'; x.fill(); label(x,pr.text,0,-bh*.34,fs*.85,TXT); }
  else if(kind==='liquidBack'){ x.beginPath(); x.moveTo(-bw/2,0); x.bezierCurveTo(-bw*.2,-bw*.34,bw*.2,bw*.34,bw/2,0); x.lineTo(bw/2,bw*.26); x.bezierCurveTo(bw*.2,bw*.5,-bw*.2,-bw*.1,-bw/2,bw*.26); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,bw*.05,fs*1.05,INK,800); }
  else if(kind==='cardStack'){ bh=bw*.5; for(var k=2;k>=0;k--){ rr(x,-bw/2+k*10,-bh/2-k*10,bw,bh,14); x.fillStyle=k?'rgba(255,255,255,'+(0.10+k*0.05)+')':'rgba(12,26,22,.9)'; x.fill(); if(!k){ x.strokeStyle=AC; x.lineWidth=2; x.stroke(); } } label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='quote'){ var st=pr.style; if(st===2){ rr(x,-bw/2,-bw*.2,bw,bw*.4,14); x.fillStyle='rgba(12,26,22,.85)'; x.fill(); } if(st===3){ x.fillStyle=AC; x.fillRect(-bw/2-8,-bw*.2,6,bw*.4); } if(st===0){ x.fillStyle=AC; x.fillRect(-bw*.4,bw*.22,bw*.8,4); } if(st===1){ label(x,'❝',-bw/2+fs,-bw*.18,fs*2.4,AC); } label(x,pr.text,0,0,fs*1.15,TXT); }
  else if(kind==='info'){ var st2=pr.style; if(st2===1){ rr(x,-bw/2,-bw*.22,bw,bw*.44,16); x.fillStyle='rgba(12,26,22,.88)'; x.fill(); x.strokeStyle='rgba(255,255,255,.18)'; x.stroke(); } if(st2===2){ x.beginPath(); x.arc(-bw*.32,0,fs*.9,0,7); x.fillStyle=AC; x.fill(); label(x,'i',-bw*.32,0,fs*1.2,INK); } label(x,pr.text,st2===2?bw*.06:0,0,fs*1.2,TXT); }
  else if(kind==='sub'){ var st3=pr.style, bg=st3===1?'#E23B3B':(st3===2?'rgba(255,255,255,.16)':AC); var col=st3===2?TXT:INK; rr(x,-bw*.3,-fs*.95,bw*.6,fs*1.9,999); x.fillStyle=bg; x.fill(); if(st3===2){ x.strokeStyle='rgba(255,255,255,.6)'; x.lineWidth=2; x.stroke(); } label(x,pr.text,0,0,fs*1.05,col,700); }
  else if(kind==='badge'){ var st4=pr.style, bg2=st4===0?AC:(st4===1?'#E23B3B':'#3B82F6'); rr(x,-bw*.26,-fs*.9,bw*.52,fs*1.8,999); x.fillStyle=bg2; x.fill(); label(x,pr.text,0,0,fs*.95,st4===0?INK:'#fff',700); }
  else if(kind==='discount'){ var st5=pr.style; if(st5===0){ x.beginPath(); for(var a=0;a<24;a++){ var ang=a*Math.PI/12, rad=a%2?bw*.34:bw*.26; x.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad);} x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.1,INK,800); } else if(st5===1){ rr(x,-bw*.3,-fs*1.1,bw*.6,fs*2.2,10); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.0,INK,800); } else { rr(x,-bw/2,-fs*.85,bw,fs*1.7,6); x.fillStyle='rgba(226,59,59,.92)'; x.fill(); label(x,pr.text,0,0,fs,  '#fff',700); } }
  else if(kind==='counter'){ var st6=pr.style; if(st6===1){ rr(x,-bw*.32,-bw*.2,bw*.64,bw*.4,14); x.fillStyle='rgba(12,26,22,.9)'; x.fill(); } if(st6===2){ x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.2)'; x.lineWidth=10; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); } label(x,pr.text,0,0,fs*(st6===0?2.0:1.5),TXT,800); }
  else if(kind==='progress'){ var st7=pr.style; if(st7===0){ rr(x,-bw/2,-7,bw,14,7); x.fillStyle='rgba(255,255,255,.16)'; x.fill(); rr(x,-bw/2,-7,bw*.6,14,7); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-fs*.9,fs*.9,TXT); } else if(st7===1){ for(var s2=0;s2<5;s2++){ x.beginPath(); x.arc(-bw*.4+s2*bw*.2,0,9,0,7); x.fillStyle=s2<3?AC:'rgba(255,255,255,.2)'; x.fill(); } label(x,pr.text,0,fs*1.2,fs*.9,TXT); } else { x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.18)'; x.lineWidth=12; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); label(x,pr.text,0,0,fs*1.1,TXT,800); } }
  else if(kind==='arrow'){ var st8=pr.style; x.strokeStyle=AC; x.lineWidth=Math.max(6,fs*.5); x.lineCap='round'; x.beginPath(); if(st8===1){ x.moveTo(-bw*.3,fs*.8); x.quadraticCurveTo(0,-fs*1.4,bw*.28,-fs*.2); } else if(st8===2){ x.moveTo(-bw*.05,0); x.lineTo(bw*.05,0); } else { x.moveTo(-bw*.28,0); x.lineTo(bw*.26,0); } x.stroke(); if(st8!==2){ x.beginPath(); x.moveTo(bw*.26,-fs*.6); x.lineTo(bw*.42,0); x.lineTo(bw*.26,fs*.6); x.closePath(); x.fillStyle=AC; x.fill(); } else { x.beginPath(); x.arc(0,0,fs*1.05,0,7); x.fillStyle=AC; x.fill(); x.beginPath(); x.arc(0,0,fs*1.9,0,7); x.strokeStyle=AC; x.lineWidth=3; x.stroke(); } }
  else if(kind==='frame'){ var st9=pr.style; var fw=bw*.62, fh=fw*1.1; rr(x,-fw/2,-fh/2,fw,fh,st9===1?6:16); x.fillStyle='rgba(255,255,255,.10)'; x.fill(); x.strokeStyle=st9===1?'#fff':AC; x.lineWidth=st9===1?8:3; x.stroke(); if(st9===1){ rr(x,-fw/2,-fh/2-fh*.16,fw,fh*.16,4); x.fillStyle='#fff'; x.fill(); } label(x,pr.text,0,fh*.28,fs*.9,TXT); }
  else if(kind==='table'){ var st10=pr.style, cols=st10===2?3:2, rows=st10===1?4:3; var tw=bw*.9, th=rows*fs*1.5; rr(x,-tw/2,-th/2,tw,th,8); x.fillStyle='rgba(22,38,33,.96)'; x.fill(); x.strokeStyle='rgba(255,255,255,.42)'; x.lineWidth=1.6; x.stroke(); x.fillStyle='rgba(47,212,122,.22)'; x.fillRect(-tw/2,-th/2,tw,th/rows); for(var r2=1;r2<rows;r2++){ x.beginPath(); x.moveTo(-tw/2,-th/2+r2*(th/rows)); x.lineTo(tw/2,-th/2+r2*(th/rows)); x.stroke(); } for(var c2=1;c2<cols;c2++){ x.beginPath(); x.moveTo(-tw/2+c2*(tw/cols),-th/2); x.lineTo(-tw/2+c2*(tw/cols),th/2); x.stroke(); } }
  x.restore();
}

/* ---- 40 بريست حركة: 8 اتجاهات × 5 منحنيات ---- */
var DIRS=[['يمين',1,0],['شمال',-1,0],['فوق',0,-1],['تحت',0,1],['يمين فوق',1,-1],['يمين تحت',1,1],['شمال فوق',-1,-1],['شمال تحت',-1,1]];
var CURVES=[['سريع',1],['ناعم',2],['ارتداد',3],['دوران',6],['تكبير',4],['تلاشي',5]];
var PRE=[];
DIRS.forEach(function(d,di){ CURVES.forEach(function(cv,ci){
  PRE.push({id:'m'+di+'_'+ci, name:'دخول من '+d[0]+' — '+cv[0], dx:d[1], dy:d[2], curve:cv[1]});
});});
window.GMPRESETS=PRE;

function buildKf(c,pre,dist){
  var dur=(c.gmMotion&&c.gmMotion.inDur)||0.8, outDur=(c.gmMotion&&c.gmMotion.outDur)||0.6;
  var tot=c.dur||5, d=dist==null?1.15:dist;
  var sx=0.5+pre.dx*d, sy=0.5+pre.dy*d;
  var kx=[[0,sx],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
  var ky=[[0,sy],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
  var op=[[0,0],[dur*0.6,1],[tot-outDur,1],[tot,0]];
  var kf={x:kx,y:ky,op:op};
  if(pre.curve===3){ // ارتداد: زيادة بسيطة بعد الوصول
    kx=[[0,sx],[dur*0.75,0.5-0.06*(pre.dx||1)],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.75,0.5-0.06*(pre.dy||1)],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===6){ // دوران
    kf.rot=[[0,-0.35],[dur,0],[tot-outDur,0],[tot,0.35]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===4){ // تكبير
    kf.sc=[[0,0.6],[dur,1],[tot-outDur,1],[tot,0.6]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===5){ // تلاشي فقط
    kf.x=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.y=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.op=[[0,0],[dur,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===1){ // سريع: معظم الحركة في أول ٣٠٪
    kx=[[0,sx],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===2){ // ناعم: نقطة وسط
    kx=[[0,sx],[dur*0.55,0.5+(sx-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.55,0.5+(sy-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  }
  return kf;
}
window.gmApplyPreset=function(c,pid){
  var pre=null; for(var i=0;i<PRE.length;i++) if(PRE[i].id===pid){ pre=PRE[i]; break }
  if(!pre) return null;
  var dist=0.5;
  try{ var m=c.gmMotion||{}; dist=(m.inDist!=null?m.inDist:1.15) }catch(e){}
  c.kf=buildKf(c,pre,dist); c.presetId=pid;
  try{ if(typeof buildTL==='function')buildTL(); if(typeof insp==='function')insp(); }catch(e){}
  return c.kf;
};

/* ---- واجهة المكتبة ---- */
function thumb(canvas,id,e){
  var x=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  var k=(e==null?1:e);
  x.clearRect(0,0,w,h);
  var g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#123'); g.addColorStop(1,'#0a1512');
  x.fillStyle=g; x.fillRect(0,0,w,h);
  x.save();
  x.globalAlpha=0.25+0.75*k;
  var dy=(1-k)*h*0.35, sc=0.86+0.14*k;
  x.translate(w/2,h/2+dy); x.scale(sc,sc); x.translate(-w/2,-h/2);
  drawShape(x,{shapeId:id},0,w,h,{x:.5,y:.5,w:.62});
  x.restore();
}
function thumbLoop(){
  try{
    var w=document.getElementById('gmShapeWrap'); if(!w) return;
    var cv=w.querySelectorAll('canvas'), now=Date.now()/1000;
    for(var i=0;i<cv.length;i++){
      var c=cv[i], r=c.getBoundingClientRect();
      if(r.bottom<-40||r.top>innerHeight+40) continue;
      var ph=(now*0.55+i*0.11)%1;
      var e=ph<0.5?ph*2:(1-ph)*2;
      thumb(c,c.dataset.sid,e);
    }
  }catch(e){}
}
function grid(){
  try{
    if(typeof tab==='undefined'||tab!=='gshape') return;
    var g=document.getElementById('grid'); if(!g) return;
    var sig=(typeof tab!=='undefined'?tab:'')+'|'+(window.__gmShapeQ||'');
    var old=document.getElementById('gmShapeWrap');
    if(old && window.__gmGridSig===sig) return;
    window.__gmGridSig=sig;
    if(old) old.remove();
    var wrap=document.createElement('div'); wrap.id='gmShapeWrap';
    wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:6px;padding:6px 2px 10px';
    var srch=document.createElement('input'); srch.id='gmShapeSearch'; srch.type='text'; srch.placeholder='ابحث في الأشكال…'; srch.value=window.__gmShapeQ||'';
    srch.style.cssText='grid-column:1/-1;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:2px';
    srch.oninput=function(){ window.__gmShapeQ=this.value; var w=document.getElementById('gmShapeWrap'); if(w){ w.remove(); window.__gmGridSig=null; grid(); var n2=document.getElementById('gmShapeSearch'); if(n2){ n2.focus(); n2.setSelectionRange(n2.value.length,n2.value.length); } } };
    wrap.appendChild(srch);
    var fams={}; var Q=(window.__gmShapeQ||'').trim();
    SH.forEach(function(s){ if(Q && s[1].indexOf(Q)<0 && s[0].indexOf(Q)<0) return; (fams[s[2]]=fams[s[2]]||[]).push(s) });
    Object.keys(fams).forEach(function(f){
      var hd=document.createElement('div');
      hd.textContent=f+' ('+fams[f].length+')';
      hd.style.cssText='grid-column:1/-1;font:700 11px Cairo,sans-serif;color:#2fd47a;padding:6px 2px 2px';
      wrap.appendChild(hd);
      fams[f].forEach(function(s){
        var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:5px;border-radius:10px';
        var cv=document.createElement('canvas'); cv.width=120; cv.height=90; cv.dataset.sid=s[0]; cv.style.cssText='width:100%;border-radius:8px;background:#0a1512';
        thumb(cv,s[0]);
        d.appendChild(cv);
        var t=document.createElement('div'); t.textContent=s[1]; t.style.cssText='font:700 10px Cairo,sans-serif;color:#cfd3da;text-align:center;line-height:1.25';
        d.appendChild(t);
        d.onclick=function(e){ e.stopPropagation(); window.gmAddShape(s[0]) };
        wrap.appendChild(d);
      });
    });
    g.insertBefore(wrap,g.firstChild);
  }catch(e){}
}
window.gmShapesGrid=grid;
window.gmAddShape=function(id){
  var s=null; for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var c={type:'code',kind:'gshape',shapeId:s[0],name:s[1],track:'media',start:Math.max(0,S.t||0),dur:S.defDur||5,p:{x:.5,y:.5,w:.62,op:1},gmMotion:{inDir:5,inDist:1.15,outDir:5,outDist:1.15,inDur:.8,outDur:.6,same:true}};
  try{ addClip(c); }catch(e){ try{ S.clips.push(c); }catch(e2){} }
  try{ S.sel=c.id; buildTL(); insp(); }catch(e){}
  return c;
};
var oldRender=window.DRAW&&DRAW.render;
if(window.DRAW&&typeof oldRender==='function'){
  DRAW.render=function(ctx,c,lt,w,h,P){
    if(c.kind==='gshape'){ try{ drawShape(ctx,c,lt,w,h,P||c.p||{}); return }catch(e){} }
    return oldRender.apply(this,arguments);
  };
}
var oldGrid=window.buildGrid;
if(typeof oldGrid==='function'){ window.buildGrid=function(){ var r=oldGrid.apply(this,arguments); setTimeout(grid,0); return r; }; }
setInterval(grid,350);
setInterval(thumbLoop,90);

/* ---- بانل الـ40 بريست داخل الإنسبكتور ---- */
function presetPanel(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    if(document.getElementById('gmPreGrid')) return;
    var box=document.createElement('div'); box.id='gmPreGrid';
    box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
    var hd=document.createElement('div'); hd.textContent='بريستات الحركة ('+PRE.length+')'; hd.style.cssText='font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px';
    box.appendChild(hd);
    var byDir={}; PRE.forEach(function(pr){ var k=pr.name.split(' — ')[0]; (byDir[k]=byDir[k]||[]).push(pr) });
    Object.keys(byDir).forEach(function(dir){
      var row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:4px;margin-bottom:3px';
      var lb=document.createElement('div'); lb.textContent=dir.replace('دخول من ',''); lb.style.cssText='flex:0 0 62px;font:700 9px Cairo,sans-serif;color:#8d99a8;text-align:right';
      row.appendChild(lb);
      var gw=document.createElement('div'); gw.style.cssText='display:grid;grid-template-columns:repeat(6,1fr);gap:3px;flex:1';
      byDir[dir].forEach(function(pr){
        var b=document.createElement('button'); b.type='button'; b.textContent=pr.name.split(' — ')[1]||'';
        b.title=pr.name;
        b.style.cssText='font:700 9px Cairo,sans-serif;padding:4px 1px;border-radius:6px;border:1px solid #2a2f38;background:#171b22;color:#cfd3da;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        b.onclick=function(e){ e.stopPropagation(); var c=null; try{c=sel()}catch(_){}; if(!c)return; window.gmApplyPreset(c,pr.id); b.style.background='#2fd47a'; b.style.color='#08130c'; setTimeout(function(){b.style.background='#171b22'; b.style.color='#cfd3da'},700); };
        gw.appendChild(b);
      });
      row.appendChild(gw); box.appendChild(row);
    });
    var note=document.createElement('div'); note.textContent='٨ اتجاهات × ٦ منحنيات — المدة من الحقول فوق'; note.style.cssText='font:400 9.5px Cairo,sans-serif;color:#8d99a8;margin-top:5px';
    box.appendChild(note);
    // خصائص الشكل المحدد
    var selc=null; try{ selc=sel() }catch(_){}
    if(selc&&selc.kind==='gshape'){
      var pr2=document.createElement('div'); pr2.id='gmShapeProps';
      pr2.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      pr2.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" value="'+String(selc.shapeText||'').replace(/"/g,'&quot;')+'" placeholder="اكتب النص" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" value="'+Math.round(((selc.p&&selc.p.w)||0.62)*100)+'" style="width:100%">';
      host.appendChild(pr2);
      var ti=document.getElementById('gmSText');
      if(ti) ti.oninput=function(){ selc.shapeText=this.value; try{ renderNow() }catch(e){} };
      var sw=document.getElementById('gmSW');
      if(sw) sw.oninput=function(){ selc.p=selc.p||{}; selc.p.w=(+this.value)/100; try{ renderNow() }catch(e){} };
    }
    host.appendChild(box);
  }catch(e){}
}
setInterval(presetPanel,1100);

/* ---- خصائص الشكل المحدد (نص + عرض) ---- */
function shapeProps(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    var c=null; try{ c=sel() }catch(e){}
    if(c&&c.kind==='gshape') window.__gmLastShape=c.id;
    if(!c||c.kind!=='gshape'){ var lid=window.__gmLastShape; if(lid){ try{ var kk=S.clips.filter(function(x){return x.id===lid})[0]; if(kk&&kk.kind==='gshape') c=kk }catch(e){} } }
    var box=document.getElementById('gmShapeProps');
    if(!c||c.kind!=='gshape'){ if(box) box.remove(); return }
    if(!box){
      box=document.createElement('div'); box.id='gmShapeProps';
      box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      box.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" style="width:100%">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin:6px 0 3px">لون الشكل</label>'+
        '<input id="gmSC" type="color" value="#2fd47a" style="width:100%;height:26px;border-radius:7px;border:1px solid #2a2f38;background:#171b22">';
      host.appendChild(box);
    }
    var ti=document.getElementById('gmSText'), sw=document.getElementById('gmSW');
    if(ti&&document.activeElement!==ti){ ti.value=c.shapeText||''; ti.oninput=function(){ c.shapeText=this.value; try{ renderNow() }catch(e){} }; }
    if(sw&&document.activeElement!==sw){ sw.value=Math.round(((c.p&&c.p.w)||0.62)*100); sw.oninput=function(){ c.p=c.p||{}; c.p.w=(+this.value)/100; try{ renderNow() }catch(e){} }; }
    var sc=document.getElementById('gmSC');
    if(sc&&document.activeElement!==sc){ sc.value=c.shapeColor||'#2fd47a'; sc.oninput=function(){ c.shapeColor=this.value; try{ renderNow() }catch(e){} }; }
  }catch(e){}
}
setInterval(shapeProps,700);

})();

/* ===== gmLibTiles — تصغير بلاطات المكتبة + معاينة عند الهوفر ===== */
(function(){ if(window.__GMLIBT)return; window.__GMLIBT=1;
  var st=document.createElement('style'); st.id='gmLibTilesCss';
  st.textContent=[
   'html body #grid{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important;padding:6px!important}',
   'html body #grid>.it{padding:3px!important;border-radius:8px!important;gap:3px!important}',
   'html body #grid>.it>canvas,html body #grid>.it>img{max-height:54px!important;height:auto!important;border-radius:6px!important}',
   'html body #grid>.it>div{font-size:8.5px!important;line-height:1.15!important;max-height:2.3em;overflow:hidden}',
   'html body #gmShapeWrap{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important}',
   'html body #gmShapeWrap .it{padding:3px!important}',
   'html body #gmShapeWrap canvas{max-height:54px!important}',
   'html body #gmShapeWrap .it>div{font-size:8.5px!important;line-height:1.15!important}',
   '#gmHoverPrev{position:fixed;z-index:99998;pointer-events:none;display:none;padding:6px;border-radius:10px;background:#0f151c;border:1px solid #2fd47a;box-shadow:0 8px 24px #000a}',
   '#gmHoverPrev canvas,#gmHoverPrev img{display:block;width:150px;height:auto;border-radius:6px}',
   '#gmHoverPrev .nm{margin-top:4px;font:700 10px Cairo,sans-serif;color:#dfe7ee;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  ].join('');
  document.head.appendChild(st);

  var box=null;
  function ensure(){ if(box&&document.body.contains(box))return box;
    box=document.createElement('div'); box.id='gmHoverPrev'; document.body.appendChild(box); return box; }
  function hide(){ if(box) box.style.display='none'; }
  function show(it,x,y){
    var b=ensure(); b.innerHTML='';
    var cv=it.querySelector('canvas');
    var img=it.querySelector('img');
    var nm=(it.textContent||'').trim().split('\n')[0].slice(0,40);
    if(cv){ var c2=document.createElement('canvas'); c2.width=cv.width; c2.height=cv.height; c2.getContext('2d').drawImage(cv,0,0); b.appendChild(c2); }
    else if(img){ var i2=document.createElement('img'); i2.src=img.src; b.appendChild(i2); }
    else return hide();
    var d=document.createElement('div'); d.className='nm'; d.textContent=nm; b.appendChild(d);
    b.style.display='block';
    var w=170,h=b.getBoundingClientRect().height||170;
    b.style.left=Math.min(x+16,innerWidth-w-8)+'px';
    b.style.top=Math.min(Math.max(8,y-h/2),innerHeight-h-8)+'px';
  }
  document.addEventListener('mousemove',function(e){
    var it=e.target.closest&&e.target.closest('#grid .it,#gmShapeWrap .it');
    if(!it){ hide(); return }
    show(it,e.clientX,e.clientY);
  },true);
  document.addEventListener('mouseleave',hide,true);
  document.addEventListener('scroll',hide,true);
  var _LIBCOLS='repeat(auto-fill,minmax(62px,1fr))';
  /* القيم بتتحط مرة واحدة وبس لما تتغير فعلاً. قبل كده كانت بتتحط كل ٤٠٠ مللي
     فبتعمل relayout لشبكة فيها أكتر من ألف بلاطة من غير أي داعي — وده كان
     إحساس «التاب تقيل» وهو مفتوح. */
  function fixCols(force){
    try{
      var g=document.getElementById('grid');
      if(g&&(force||g.__libCols!==_LIBCOLS)){
        g.__libCols=_LIBCOLS;
        g.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        g.style.setProperty('gap','5px','important');
        g.style.setProperty('padding','6px','important');
      }
      var w=document.getElementById('gmShapeWrap');
      if(w&&(force||w.__libCols!==_LIBCOLS)){
        w.__libCols=_LIBCOLS;
        w.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        w.style.setProperty('gap','5px','important');
      }
    }catch(e){}
  }
  setInterval(function(){fixCols(false)},2000); setTimeout(function(){fixCols(true)},1200); setTimeout(function(){fixCols(true)},3000);
  try{window.addEventListener('resize',function(){fixCols(true)})}catch(e){}
  window.gmLibTiles=function(){ return true };
})();

/* ===== gmScroll — مقبض سكرول ظاهر في المكتبة والإنسبكتور وكل القوايم ===== */
(function(){ if(window.__GMSCROLL)return; window.__GMSCROLL=1;
  var st=document.createElement('style'); st.id='gmScrollCss';
  st.textContent=[
   'html body ::-webkit-scrollbar{width:9px!important;height:9px!important}',
   'html body ::-webkit-scrollbar-track{background:#0d1218!important;border-radius:6px!important}',
   'html body ::-webkit-scrollbar-thumb{background:#46525f!important;border-radius:6px!important;border:2px solid #0d1218!important;min-height:36px!important}',
   'html body ::-webkit-scrollbar-thumb:hover{background:#2fd47a!important}',
   'html body ::-webkit-scrollbar-corner{background:#0d1218!important}',
   'html body #grid{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #insp{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #tabs{scrollbar-width:thin;scrollbar-color:#46525f #0d1218}'
  ].join('');
  document.head.appendChild(st);
})();

/* ===== gmThumb — مقبض سكرول ظاهر (مش معتمد على سكرولبار المتصفح) ===== */
(function(){ if(window.__GMTHUMB)return; window.__GMTHUMB=1;
  function mk(el){
    if(!el||!el.parentElement) return;
    var id='gmThumb_'+(el.id||'x');
    var t=document.getElementById(id);
    if(!t){ t=document.createElement('div'); t.id=id;
      t.style.cssText='position:absolute;width:6px;border-radius:4px;background:#5a6b7a;pointer-events:none;z-index:60;opacity:0;transition:opacity .15s';
      el.parentElement.style.position=el.parentElement.style.position||'relative';
      el.parentElement.appendChild(t);
    }
    function upd(){
      try{
        var r=el.getBoundingClientRect(), hr=el.parentElement.getBoundingClientRect();
        var can=el.scrollHeight>el.clientHeight+4 && r.height>20;
        t.style.opacity=can?'0.95':'0';
        if(!can) return;
        var hh=Math.max(28, r.height*(el.clientHeight/el.scrollHeight));
        t.style.height=hh+'px';
        var max=el.scrollHeight-el.clientHeight;
        var pos=(max>0?el.scrollTop/max:0)*(r.height-hh);
        t.style.top=Math.round(r.top-hr.top+pos)+'px';
        t.style.left=Math.round(r.right-hr.left-8)+'px';
      }catch(e){}
    }
    if(!el.__gmThumbBound){ el.__gmThumbBound=1; el.addEventListener('scroll',upd,{passive:true}); window.addEventListener('resize',upd); }
    upd(); return upd;
  }
  function all(){
    ['grid','insp','tabs'].forEach(function(id){
      var el=document.getElementById(id);
      if(el){ el.style.setProperty('overflow-y','auto','important'); mk(el); }
    });
  }
  /* كان setInterval(all,600): كل 600 مللي بيقرأ getBoundingClientRect مرتين لكل لوحة
     (grid/insp/tabs) — يعني layout كامل للصفحة كل 600 مللي، 116 مللي للدورة، على الفاضي
     لو مفيش حاجة اتغيرت. ده كان بيخلي أول دوسة play تستنى في الطابور.
     دلوقتي: مرة عند الإقلاع + كل تغيير حقيقي في محتوى اللوحات (MutationObserver)
     + scroll/resize (مربوطين أصلاً جوه mk) — نفس الشكل بالظبط، من غير polling. */
  var _t=0;
  function kick(){ clearTimeout(_t); _t=setTimeout(function(){
    if(window.__GM_URG&&window.__GM_URG()){ kick(); return }
    all();
  },120); }
  function watch(){
    ['grid','insp','tabs'].forEach(function(id){
      var el=document.getElementById(id); if(!el||el.__gmThumbW)return; el.__gmThumbW=1;
      try{ new MutationObserver(kick).observe(el,{childList:true,subtree:true}); }catch(e){}
    });
  }
  setTimeout(function(){ all(); watch(); },1200);
  setTimeout(function(){ all(); watch(); },3000);
})();

/* ===== gmPrev — معاينات حية للبلاطات (lazy: بس الظاهر والباندل مفتوح) ===== */
(function(){ if(window.__GMPREV)return; window.__GMPREV=1;
  var raf=null, t0=performance.now();
  function panelOpen(){
    var p=document.getElementById('grid');
    if(!p) return false;
    var r=p.getBoundingClientRect();
    return r.width>40 && r.height>40 && r.bottom>0 && r.top<innerHeight;
  }
  function visible(el){
    var r=el.getBoundingClientRect();
    return r.bottom>-20 && r.top<innerHeight+20 && r.width>0;
  }
  function prep(it){
    if(it.__gmp) return it.__gmp;
    var cv=it.querySelector('canvas');
    if(cv && cv.width>2){
      var buf=document.createElement('canvas'); buf.width=cv.width; buf.height=cv.height;
      buf.getContext('2d').drawImage(cv,0,0);
      it.__gmp={kind:'canvas',buf:buf,target:cv};
      return it.__gmp;
    }
    var img=it.querySelector('img');
    if(img && img.complete && img.naturalWidth>2){
      it.__gmp={kind:'img',src:img,target:null};
      return it.__gmp;
    }
    it.__gmp={kind:'none'};
    return it.__gmp;
  }
  function draw(p,ph){
    var e=ph<0.5?ph*2:(1-ph)*2;
    if(p.kind==='canvas'){
      var c=p.target, x=c.getContext('2d');
      x.clearRect(0,0,c.width,c.height);
      var sc=1+0.10*e, w=c.width*sc, h=c.height*sc;
      x.drawImage(p.buf,(c.width-w)/2,(c.height-h)/2+(1-e)*c.height*0.06,w,h);
    } else if(p.kind==='img'){
      var s=p.src; s.style.transformOrigin='50% 50%';
      s.style.transform='scale('+(1+0.06*e)+') translateY('+((1-e)*2).toFixed(1)+'px)';
    }
  }
  function tick(){
    raf=null;
    /* معاينة حية للبلاطات: 103 مللي للدورة — بتقف وقت تفاعل المستخدم وترجع لوحدها */
    if(window.__GM_URG&&window.__GM_URG()){ setTimeout(loop,300); return }
    if(!panelOpen()){ setTimeout(loop,700); return }
    var now=performance.now(), ph=((now-t0)/2200)%1;
    var its=[].slice.call(document.querySelectorAll('#grid .it')).slice(0,120);
    /* قراءة كل الـrects الأول وبعدين الكتابة: الكود كان بيقرأ rect ويكتب transform
       لكل بلاطة بالتناوب، وكل كتابة بتلغي الـlayout فالقراءة اللي بعدها بتجبر
       layout كامل من جديد — 120 layout في الدورة (103 مللي كل 90 مللي).
       دلوقتي layout واحد للقراءة كلها وبعده الكتابات. نفس الشكل بالظبط. */
    var vis=its.map(function(it){ try{return visible(it)}catch(e){return false} });
    var n=0;
    its.forEach(function(it,i){
      if(!vis[i]) return;
      var p=prep(it); if(p.kind==='none') return;
      draw(p,(ph+i*0.08)%1); n++;
    });
    window.__gmPrevCount=n;
    setTimeout(loop,90);
  }
  function loop(){ if(!raf) raf=setTimeout(tick,0) }
  setTimeout(loop,2500);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) loop() });
})();

/* ===== gmPrev2 — معاينة حقيقية للانتقالات بمحرّك التطبيق نفسه (TRANS[k].f) ===== */
(function(){ if(window.__GMPREV2)return; window.__GMPREV2=1;
  function keys(){ var out=[]; try{ for(var k in TRANS){ if(k!=='none') out.push(k) } }catch(e){} return out }
  function draw(cv,key,p){
    var x=cv.getContext('2d'), sz=cv.width;
    x.clearRect(0,0,sz,sz);
    x.fillStyle='#15161e'; x.fillRect(0,0,sz,sz);
    var base=x.createLinearGradient(0,0,sz,sz); base.addColorStop(0,'#243044'); base.addColorStop(1,'#131a26');
    x.fillStyle=base; x.fillRect(sz*.1,sz*.15,sz*.8,sz*.7);
    var o={}; try{ o=TRANS[key].f(p,sz,sz,1)||{} }catch(e){}
    x.save(); x.globalAlpha=(o.a==null?1:o.a);
    x.translate(sz/2+(o.tx||0), sz/2+(o.ty||0)); x.rotate(o.r||0);
    var q=o.s||1; x.scale(q*(o.sx||1), q*(o.sy||1));
    var g=x.createLinearGradient(-30,-30,30,30); g.addColorStop(0,'#ffb04a'); g.addColorStop(1,'#ff5d8f');
    x.fillStyle=g; x.beginPath();
    if(x.roundRect) x.roundRect(-30,-30,60,60,12); else x.rect(-30,-30,60,60);
    x.fill(); x.restore();
  }
  function tick(){
    try{
      if(typeof tab==='undefined'||tab!=='trans'){ window.__gmPrev2Count=0; return }
      var g=document.getElementById('grid'); if(!g) return;
      var r=g.getBoundingClientRect(); if(r.width<40||r.height<40) return;
      var ks=keys(); if(!ks.length) return;
      var its=[].slice.call(g.querySelectorAll('.it'));
      var now=performance.now(), p=((now%1400)/1400);
      var n=0;
      its.forEach(function(it,i){
        var cv=it.querySelector('canvas'); if(!cv) return;
        var b=it.getBoundingClientRect(); if(b.bottom<-10||b.top>innerHeight+10) return;
        var k=ks[i]; if(!k) return;
        draw(cv,k,p); n++;
      });
      window.__gmPrev2Count=n;
    }catch(e){}
  }
  setInterval(tick,80);
})();

/* ===== gmAudioPrev — معاينة صوت حقيقية عند الهوفر على بلاطات الأصوات ===== */
(function(){ if(window.__GMAUDIO)return; window.__GMAUDIO=1;
  var ctx=null, src=null, gain=null, timer=null, plays=0;
  window.__gmAudioPlays=0;
  function keys(){ var out=[]; try{ for(var k in SOUNDS) out.push(k) }catch(e){} return out }
  function stop(){ try{ if(src){ src.stop(0) } }catch(e){} src=null; clearTimeout(timer); }
  function play(k){
    try{
      stop();
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume();
      var d=synth(k,8000); if(!d||!d.length) return;
      var buf=ctx.createBuffer(1,d.length,8000); buf.copyToChannel(d,0);
      src=ctx.createBufferSource(); src.buffer=buf;
      gain=ctx.createGain(); gain.gain.value=0.9;
      src.connect(gain); gain.connect(ctx.destination); src.start(0);
      plays++; window.__gmAudioPlays=plays;
      timer=setTimeout(stop,1400);
    }catch(e){}
  }
  document.addEventListener('mouseover',function(e){
    try{
      if(typeof tab==='undefined'||tab!=='sfx') return;
      var it=e.target.closest&&e.target.closest('#grid .it'); if(!it) return;
      var txt=(it.textContent||'').replace(' · مولّد','').trim();
      var ks=keys(), k=null;
      for(var j=0;j<ks.length;j++){ var nm=SOUNDS[ks[j]]; if(nm && (txt===nm || txt.indexOf(nm)===0)){ k=ks[j]; break } }
      if(!k) return;
      if(it.__gmAudioKey===k) return;
      it.__gmAudioKey=k; play(k);
    }catch(e){}
  },true);
  document.addEventListener('mouseleave',stop,true);
  window.gmAudioStop=stop; window.gmAudioPlay=play;
})();

/* ===== gms-library-animation v6 (ملحق في آخر الملف) ===== */

/* ---- إصلاح: أزرار شريط التايم لاين تفقد كلامها بعد قفل الإنسبكتور الطويل ---- */
(function(){ if(window.__GMTLLBL)return; window.__GMTLLBL=1;
  var orig=window.hideLabels;
  if(typeof orig==='function'){
    window.hideLabels=function(){
      var r=orig.apply(this,arguments);
      try{ document.querySelectorAll('#tlbar button').forEach(function(b){ if(b.querySelector(':scope > span.tlb')) b.dataset.gmtlb='1' }); }catch(e){}
      return r;
    };
  }
  function restore(){
    try{
      if(document.body.classList.contains('gmInspTall')) return;
      document.querySelectorAll('#tlbar button[data-gmtlb]').forEach(function(b){
        var sp=b.querySelector(':scope > span.tlb'); if(!sp) return;
        b.replaceChild(document.createTextNode(sp.textContent), sp);
        b.classList.remove('ib');
        delete b.dataset.gmtlb;
      });
    }catch(e){}
  }
  try{ new MutationObserver(function(){ restore() }).observe(document.body,{attributes:true,attributeFilter:['class']}); }catch(e){}
  setTimeout(restore,4000);
  setInterval(restore,900);
  window.gmRestoreTL=restore;
})();



/* ===== gmLibTiles — تصغير بلاطات المكتبة + معاينة عند الهوفر ===== */
(function(){ if(window.__GMLIBT)return; window.__GMLIBT=1;
  var st=document.createElement('style'); st.id='gmLibTilesCss';
  st.textContent=[
   'html body #grid{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important;padding:6px!important}',
   'html body #grid>.it{padding:3px!important;border-radius:8px!important;gap:3px!important}',
   'html body #grid>.it>canvas,html body #grid>.it>img{max-height:54px!important;height:auto!important;border-radius:6px!important}',
   'html body #grid>.it>div{font-size:8.5px!important;line-height:1.15!important}',
   'html body #grid>.it>div{font-size:9px!important;line-height:1.2!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;white-space:normal!important;text-overflow:clip!important;max-height:2.5em}',
   'html body #gmShapeWrap{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important}',
   'html body #gmShapeWrap .it{padding:3px!important}',
   'html body #gmShapeWrap canvas{max-height:54px!important}',
   'html body #gmShapeWrap .it>div{font-size:8.5px!important;line-height:1.15!important}',
   '#gmHoverPrev{position:fixed;z-index:99998;pointer-events:none;display:none;padding:6px;border-radius:10px;background:#0f151c;border:1px solid #2fd47a;box-shadow:0 8px 24px #000a}',
   '#gmHoverPrev canvas,#gmHoverPrev img{display:block;width:150px;height:auto;border-radius:6px}',
   '#gmHoverPrev .nm{margin-top:4px;font:700 10px Cairo,sans-serif;color:#dfe7ee;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  ].join('');
  document.head.appendChild(st);

  var box=null;
  function ensure(){ if(box&&document.body.contains(box))return box;
    box=document.createElement('div'); box.id='gmHoverPrev'; document.body.appendChild(box); return box; }
  function hide(){ if(box) box.style.display='none'; }
  function show(it,x,y){
    var b=ensure(); b.innerHTML='';
    var cv=it.querySelector('canvas');
    var img=it.querySelector('img');
    var nm=(it.textContent||'').trim().split('\n')[0].slice(0,40);
    if(cv){ var c2=document.createElement('canvas'); c2.width=cv.width; c2.height=cv.height; c2.getContext('2d').drawImage(cv,0,0); b.appendChild(c2); }
    else if(img){ var i2=document.createElement('img'); i2.src=img.src; b.appendChild(i2); }
    else return hide();
    var d=document.createElement('div'); d.className='nm'; d.textContent=nm; b.appendChild(d);
    b.style.display='block';
    var w=170,h=b.getBoundingClientRect().height||170;
    b.style.left=Math.min(x+16,innerWidth-w-8)+'px';
    b.style.top=Math.min(Math.max(8,y-h/2),innerHeight-h-8)+'px';
  }
  document.addEventListener('mousemove',function(e){
    var it=e.target.closest&&e.target.closest('#grid .it,#gmShapeWrap .it');
    if(!it){ hide(); return }
    show(it,e.clientX,e.clientY);
  },true);
  document.addEventListener('mouseleave',hide,true);
  document.addEventListener('scroll',hide,true);
  var _LIBCOLS='repeat(auto-fill,minmax(62px,1fr))';
  /* القيم بتتحط مرة واحدة وبس لما تتغير فعلاً. قبل كده كانت بتتحط كل ٤٠٠ مللي
     فبتعمل relayout لشبكة فيها أكتر من ألف بلاطة من غير أي داعي — وده كان
     إحساس «التاب تقيل» وهو مفتوح. */
  function fixCols(force){
    try{
      var g=document.getElementById('grid');
      if(g&&(force||g.__libCols!==_LIBCOLS)){
        g.__libCols=_LIBCOLS;
        g.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        g.style.setProperty('gap','5px','important');
        g.style.setProperty('padding','6px','important');
      }
      var w=document.getElementById('gmShapeWrap');
      if(w&&(force||w.__libCols!==_LIBCOLS)){
        w.__libCols=_LIBCOLS;
        w.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        w.style.setProperty('gap','5px','important');
      }
    }catch(e){}
  }
  setInterval(function(){fixCols(false)},2000); setTimeout(function(){fixCols(true)},1200); setTimeout(function(){fixCols(true)},3000);
  try{window.addEventListener('resize',function(){fixCols(true)})}catch(e){}
  window.gmLibTiles=function(){ return true };
})();






/* ===== gmTxtStyles — ستايلات خطوط جاهزة (عربي/إنجليزي) للتاب نصوص ===== */
(function(){ if(window.GMTXTSTY)return; window.GMTXTSTY=1;
  var ST=[
    ['عنوان عربي ثقيل','ar','Alexandria',900,120,'#FFFFFF',{stroke:'#000000',strokeW:6}],
    ['عنوان عربي ذهبي','ar','Lalezar',400,118,'#E9A83A',{}],
    ['كابشن أبيض','ar','Tajawal',700,76,'#FFFFFF',{pill:'#000000aa'}],
    ['اقتباس فخم','ar','Amiri',700,92,'#F3E8CD',{}],
    ['كوفي هندسي','ar','Reem Kufi',700,104,'#FFFFFF',{stroke:'#2fd47a',strokeW:5}],
    ['نص ساخر','ar','Marhey',700,96,'#FFD95E',{}],
    ['English headline','en','Montserrat',800,110,'#FFFFFF',{}],
    ['Bold impact','en','Bungee',400,104,'#FFD95E',{stroke:'#000000',strokeW:6}],
    ['Serif quote','en','Playfair Display',700,88,'#F3E8CD',{}],
    ['Script accent','en','Caveat Brush',400,110,'#FFFFFF',{}],
    ['Tech mono','en','Press Start 2P',400,64,'#7dd3fc',{}],
    ['Poster slab','en','Alfa Slab One',400,96,'#FFFFFF',{stroke:'#ff5d8f',strokeW:5}]
  ];
  window.GMTXTSTYLES=ST;
  function apply(st){
    var name=st[0], script=st[1], font=st[2], w=st[3], size=st[4], col=st[5], extra=st[6]||{};
    var c=null; try{ c=sel() }catch(e){}
    if(!c || c.type!=='text'){
      try{
        c=addClip({type:'text',track:'text',text:(script==='ar'?'اكتب نصك هنا':'Your text here'),start:Math.max(0,S.t||0),dur:S.defDur||5,p:{x:.5,y:.5}});
      }catch(e){ return null }
    }
    try{ snap() }catch(e){}
    c.p=c.p||{};
    c.p.font=font; c.p.fw=w; c.p.size=size; c.p.col=col;
    if(extra.stroke){ c.p.stroke=extra.stroke; c.p.strokeW=extra.strokeW||5 } else { c.p.stroke=null }
    if(extra.pill){ c.p.pill=extra.pill } else { c.p.pill=null }
    try{ S.sel=c.id; buildTL(); insp(); req() }catch(e){}
    try{ toast('ستايل: '+name+' — '+font) }catch(e){}
    return c;
  }
  window.gmApplyTxtStyle=function(i){ var st=ST[i]; if(st) return apply(st); return null };
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='text') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmTxtWrap')) return;
      var wrap=document.createElement('div'); wrap.id='gmTxtWrap';
      wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px;padding:6px 2px 8px';
      var hd=document.createElement('div'); hd.textContent='ستايلات خطوط جاهزة ('+ST.length+')'; hd.style.cssText='grid-column:1/-1;font:700 11px Cairo,sans-serif;color:#2fd47a;padding:2px';
      wrap.appendChild(hd);
      ST.forEach(function(st,i){
        var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;padding:5px;border-radius:10px;background:#121821;border:1px solid #232b36';
        var cv=document.createElement('canvas'); cv.width=180; cv.height=64; cv.style.cssText='width:100%;border-radius:8px;background:#0a1017';
        var x=cv.getContext('2d');
        x.fillStyle='#0a1017'; x.fillRect(0,0,180,64);
        x.fillStyle=st[5]; x.textAlign='center'; x.textBaseline='middle';
        x.font=(st[3]||700)+' '+Math.min(30,st[4]*0.26)+'px "'+st[2]+'", Cairo, sans-serif';
        try{ x.direction = st[1]==='ar'?'rtl':'ltr' }catch(e){}
        x.fillText(st[1]==='ar'?'نموذج الخط':'Sample', 90, 32);
        d.appendChild(cv);
        var t=document.createElement('div'); t.textContent=st[0]; t.style.cssText='font:700 9.5px Cairo,sans-serif;color:#cfd3da;text-align:center;margin-top:3px';
        d.appendChild(t);
        d.onclick=function(e){ e.stopPropagation(); apply(st) };
        wrap.appendChild(d);
      });
      g.insertBefore(wrap,g.firstChild);
    }catch(e){}
  }
  setInterval(mount,700);
})();
;
