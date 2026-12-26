// @ts-check
import { getState } from './store.js';
import { $ } from './app.js';
import { ser } from './app.js';
/* pstore.js — مشاريع دائمة على الجهاز (IndexedDB): جديد / حفظ / حفظ باسم / فتح / نسخ / حذف + مشاريع حديثة
   + حفظ الميديا نفسها (مش بس الأسماء) + حفظ تلقائي بالميديا + نسخ احتياطية قبل أي تغيير كبير + إعادة ربط الملفات المفقودة
   + ملفات شخصية محلية (UUID ثابت لكل ملف، بيانات كل ملف مفصولة). كله على الجهاز، مفيش سيرفر ولا حسابات. */
(function(){
 const DBN="gobymon-store",uid=()=>(crypto.randomUUID?crypto.randomUUID():"p"+Date.now().toString(36)+Math.random().toString(36).slice(2,10));
 const DEFTR=JSON.stringify(getState().tracks),DEFTID=getState().tid;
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
  for(const m of getState().media){const b=await blobOf(m);if(!b){out.push({name:m.name,kind:m.kind,key:null,dur:m.dur});continue}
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
 function thumbURL(){try{const c=document.createElement("canvas");c.width=160;c.height=Math.round(160*getState().h/getState().w);c.getContext("2d").drawImage(cv,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.6)}catch(e){return""}}
 async function saveRec(id,name,extra){const media=await storeMedia();
  const rec=Object.assign({id,prof:profId(),name,ts:Date.now(),json:snapJSON(),media,masks:(window.VMASK&&VMASK.dumpAll)?VMASK.dumpAll():null,w:getState().w,h:getState().h,dur:getState().dur,clips:getState().clips.length,th:thumbURL()},extra||{});
  await put("projects",rec);return rec}
 async function save(name){name=(name||cur.name||"").trim();if(!name)throw new Error("اكتب اسم للمشروع");
  const id=cur.id||("p:"+uid());const rec=await saveRec(id,name);cur.id=id;cur.name=name;getState().dirty=false;try{localStorage.gm_cur=id}catch(e){}return rec}
 async function saveAs(name){name=(name||"").trim();if(!name)throw new Error("اكتب اسم للمشروع");
  const ex=(await list()).find(p=>p.name===name&&p.id!==cur.id);
  if(ex){await backup("قبل الكتابة فوق «"+name+"»",ex)}
  cur.id=ex?ex.id:"p:"+uid();return save(name)}
 async function list(){if(!profId())return[];const a=(await all("projects")).filter(p=>p.prof===profId());return a}
 /* ---------- المشروع كملف على القرص (البرنامج المثبّت) ----------
    الملف هو نفس صيغة exportRec: ملف .gobymon واحد شايل التايم لاين والميديا جوّه.
    مخزن IndexedDB بيفضل شغال زي ما هو (حفظ تلقائي وأمان)، والملف بيتكتب فوقه. */
 function nativeProj(){try{return (window.montageNative&&window.montageNative.proj)||null}catch(e){return null}}
 function hasFile(){return !!nativeProj()}
 async function recForDisk(name){return saveRec(cur.id||("p:"+uid()),name||cur.name||"مشروع")}
 async function saveFile(opt){
  const np=nativeProj();
  if(!np)throw new Error("حفظ الملفات في البرنامج المثبّت بس");
  const o=opt||{};
  const rec=await recForDisk(o.name);
  const blob=await exportRec(rec);
  const data=new Uint8Array(await blob.arrayBuffer());
  /* o.path = كتابة لمسار معروف من غير نافذة (سيلف-تست الـCI، ونسخة لمجلد) */
  const asNew=!!o.asNew||!cur.path;
  const r=o.path?await np.saveTo({data,path:o.path})
                :(asNew?await np.saveAs({data,name:rec.name}):await np.saveTo({data,path:cur.path}));
  if(r&&r.ok){cur.path=r.path;cur.name=rec.name;try{localStorage.gm_curpath=r.path}catch(e){}}
  return r;
 }
 async function openFile(path){
  const np=nativeProj();
  if(!np)throw new Error("فتح الملفات في البرنامج المثبّت بس");
  let r;
  if(path)r=await np.read({path});
  else r=await np.open();
  if(!r||!r.ok)return r||{ok:false};
  const bytes=new Uint8Array(r.data||[]);
  const f=new File([bytes],String(r.path||"project.gobymon"));
  const rec=await importFile(f);
  cur.id=rec.id;cur.name=rec.name;cur.path=r.path||null;
  try{localStorage.gm_curpath=cur.path||""}catch(e){}
  return {ok:true,path:cur.path,rec};
 }
 async function recentFiles(){const np=nativeProj();if(!np)return[];try{const r=await np.recent();return (r&&r.items)||[]}catch(e){return[]}}
 async function migrateToDisk(){
  const np=nativeProj();
  if(!np)return {ok:false,why:"مش برنامج مثبّت"};
  const made=[],failed=[];
  const items=await list();
  for(const p of items){
   try{
    if(p.ts===0&&p.tpl)continue;              /* قوالب جاهزة مش مشاريع بتاعته */
    if(String(p.id).indexOf("auto:")===0)continue;  /* الحفظ التلقائي مش مشروع */
    const blob=await exportRec(p);
    const data=new Uint8Array(await blob.arrayBuffer());
    /* من غير نوافذ: بيتكتبوا كلهم في مجلد واحد جوّه Documents */
    const dir=await np.exportDir();
    const r=await np.mediaWrite({dir:(dir&&dir.dir)||"",name:String(p.name||p.id)+".gobymon",data});
    if(r&&r.ok)made.push({id:p.id,name:p.name,path:r.path});else failed.push({id:p.id,name:p.name,why:(r&&r.err)||"?"});
   }catch(e){failed.push({id:p.id,name:p.name,why:String(e&&e.message||e)})}
  }
  return {ok:true,made,failed,kept:items.length};
 }
 async function backup(label,rec){
  const base=rec||{json:snapJSON(),media:await storeMedia(),w:getState().w,h:getState().h,dur:getState().dur,clips:getState().clips.length,name:cur.name||"بدون اسم"};
  const b=Object.assign({},base,{id:"bak:"+uid(),prof:profId(),ts:Date.now(),label:label||"",th:base.th||thumbURL()});
  await put("projects",b);
  const baks=(await list()).filter(p=>p.id.startsWith("bak:")).sort((a,b)=>b.ts-a.ts);for(const o of baks.slice(12))await del("projects",o.id);return b}
 async function openRec(rec,noBackup){
  if(!noBackup&&getState().clips.length)await backup("قبل فتح «"+rec.name+"»");
  const j=JSON.parse(rec.json),miss=[],med=[];
  /* المشاريع القديمة كانت بتحفظ كاش الخلفية جوه الملف، وبيرجع كائن فاضي بيكسر الفريم */
  (j.clips||[]).forEach(c=>{delete c._bgc;delete c._bgc2;delete c._bgk});
  for(const r of rec.media||[]){let m=null;if(r.key){const e=await get("blobs",r.key);if(e&&e.blob)try{m=await mkMedia(r,e.blob)}catch(x){}}
   if(m)med.push(m);else miss.push(r.name)}
  getState().media.forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});
  getState().media=med;getState().w=j.w;getState().h=j.h;getState().dur=j.dur;getState().tid=j.tid;getState().uid=j.uid;getState().cam=j.cam;getState().camK=j.camK;getState().cam3=j.cam3;getState().camK3=j.camK3;getState().camMode=j.camMode||(((j.camK&&j.camK.length)||(j.camK3&&j.camK3.length))?"project":"clip");getState().tracks=j.tracks;getState().clips=j.clips;getState().marks=j.marks||[];getState().seqs=j.seqs||[];getState().seqCur=j.seqCur||null;getState().cardTray=j.cardTray||[];try{NEST&&NEST.fix()}catch(e){}
  getState().capStyle=j.capStyle||null;
  sizeCanvas();try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){}
  getState().sel=null;getState().msel=[];hist=[];relink();buildTL();insp();req();try{pfBuild()}catch(e){}
  // الصوت المدمج بيتعمل له ديكود تاني، وأي تنقية صوت كانت متطبقة بتتعاد أوتوماتيك
  try{if(rec.masks&&window.VMASK&&VMASK.loadAll)await VMASK.loadAll(rec.masks)}catch(e){}
  try{await ensureClipAudio()}catch(e){}
  try{if(window.PITCH&&PITCH.reapplyAll)await PITCH.reapplyAll()}catch(e){}
  try{if(window.NR&&NR.reapplyAll)await NR.reapplyAll()}catch(e){}
  cur.id=rec.id.startsWith("p:")?rec.id:null;cur.name=rec.id.startsWith("p:")?rec.name:"";PS.missing=miss;
  toast(miss.length?"اتفتح المشروع، وفيه "+miss.length+" ملف مفقود":"اتفتح المشروع بالميديا");return miss}
 async function newProject(){if(getState().clips.length)await backup("قبل مشروع جديد");
  getState().capStyle=null;
  getState().clips=[];getState().seqs=[];getState().seqCur=null;getState().cam=null;getState().camK=[];getState().cam3=null;getState().camK3=[];getState().tracks=JSON.parse(DEFTR);getState().tid=DEFTID;getState().uid=1;getState().t=0;getState().dur=12;getState().sel=null;getState().msel=[];getState().marks=[];hist=[];getState().media.forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});getState().media=[];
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
 async function autoSave(){if(autoBusy||!getState().clips.length||!profId())return;autoBusy=true;try{await saveRec(AUTO(),"حفظ تلقائي",{auto:true})}catch(e){}finally{autoBusy=false}}
 /* بصمة وقت الحفظ التلقائي في IndexedDB — عشان نقارنها بحفظ localStorage
    ونسترجع الأحدث، مش الأول اللي يلاقيه. */
 async function autoTs(){try{await migrate()}catch(e){}try{const r=await get("projects",AUTO());return (r&&+r.ts)||0}catch(e){return 0}}
 async function restoreAutoIDB(){try{await migrate()}catch(e){}const r=await get("projects",AUTO());if(!r||!(r.clips>0))return false;
  if((+r.ts||0)>=(window.__gobySessionStart||0))return false;
  askBanner("لقيت مشروع محفوظ تلقائيا ("+new Date(r.ts).toLocaleString("ar-EG")+"، "+r.clips+" عنصر). استرجعه مع الملفات؟").then(ok=>{if(ok)openRec(r,true).catch(e=>toast(e.message))});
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
  getState().media=(getState().media||[]).filter(m=>!names.includes(m.name)).concat(out);
  try{relink()}catch(e){}try{buildTL()}catch(e){}try{req()}catch(e){}
  return out.length;
 }
 // ---- ربط مع الاستيراد ----
 if(typeof importFiles==="function"){const _i=importFiles;importFiles=async function(files){const n0=getState().media.length,fl=[...files];await _i.apply(this,arguments);
  for(let i=n0;i<getState().media.length;i++){const m=getState().media[i],f=fl.find(x=>x.name===m.name);if(f&&(m.kind==="audio"||m.kind==="image"))m.srcFile=f}
  getState().dirty=true;try{if(PS.missing&&PS.missing.length){PS.missing=PS.missing.filter(n=>!getState().media.some(m=>m.name===n))}}catch(e){}};window.importFiles=importFiles}
 // ---- واجهة ----
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 let panel=null;
 async function paint(){if(!panel)return;
  L=(await list()).filter(p=>p.id.startsWith("p:")).sort((a,b)=>b.ts-a.ts),B=(await list()).filter(p=>p.id.startsWith("bak:")).sort((a,b)=>b.ts-a.ts),A=await get("projects",AUTO());
  let est="";try{const e=await navigator.storage.estimate();est=" • مساحة مستخدمة "+(e.usage/1048576).toFixed(0)+" MB من "+(e.quota/1048576).toFixed(0)+" MB"}catch(e){}
  const row=(p,bak)=>`<div class="ds-row" style="display:flex;gap:6px;align-items:center;margin:6px 0">${p.th?`<img src="${p.th}" style="width:44px;border-radius:6px;background:#000">`:""}<div style="flex:1;min-width:0"><div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(bak?(p.label||p.name):p.name)}</div><div style="font-size:11px;color:var(--mu)">${new Date(p.ts).toLocaleString("ar-EG")} • ${p.clips||0} عنصر • ${(p.media||[]).length} ملف</div></div>
   <button class="ds-btn" data-o="${p.id}">${bak?"استرجاع":"فتح"}</button>${bak?"":`<button class="ds-btn" data-c="${p.id}">نسخ</button>`}<button class="ds-btn" data-d="${p.id}">حذف</button></div>`;
  const miss=(PS.missing||[]).filter(n=>!getState().media.some(m=>m.name===n));
  panel.innerHTML=`<div class="ds-card" style="min-width:min(520px,92vw);max-height:80vh;overflow:auto"><div class="ds-hd"><b>المشاريع</b><button class="ds-btn" id="psX" style="margin-inline-start:auto">إغلاق</button></div>
  <p class="ds-note" style="margin:4px 0">كل المشاريع محفوظة على الجهاز ده بس (من غير حساب ولا سيرفر).${est}</p>
  <label class="ds-lab">اسم المشروع</label><input class="ds-in" id="psName" value="${esc(cur.name)}" placeholder="مثلا: حلقة 1">
  <div class="ds-acts"><button class="ds-btn" id="psSave">حفظ</button><button class="ds-btn" id="psSaveAs">حفظ باسم</button><button class="ds-btn" id="psNew">مشروع جديد</button><button class="ds-btn pri" id="psNew3D">مشروع 3D</button></div>
  ${miss.length?`<div class="ds-card" style="margin-top:8px"><b>ملفات مفقودة (${miss.length})</b><p class="ds-note">${miss.map(esc).join("، ")}</p><button class="ds-btn" id="psRelink">إعادة ربط (اختار الملفات بنفس الأسماء)</button></div>`:""}
  <div class="ds-acts"><button class="ds-btn" id="psExp">تصدير المشروع كملف</button><button class="ds-btn" id="psImp">استيراد ملف مشروع</button><input type="file" id="psImpF" accept=".gobymon" style="display:none"></div>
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
  q("#psExp").onclick=act(async()=>{const n=nm().trim()||cur.name;if(!n)throw new Error("اكتب اسم للمشروع الأول");const r=await save(n);const b=await exportRec(r);dl(b,n.replace(/[\\/:*?"<>|]/g,"_")+".gobymon");toast("اتصدّر "+(b.size/1048576).toFixed(1)+" MB")});
  q("#psImp").onclick=()=>q("#psImpF").click();
  q("#psImpF").onchange=act(async e=>{const f=e.target.files[0];if(!f)return;const r=await importFile(f);toast("اتستورد «"+r.name+"» (اتضاف للمشاريع، افتحه من القائمة)")});
  const rl=q("#psRelink");if(rl)rl.onclick=()=>{const i=$("#file");if(i)i.click()};
  panel.querySelectorAll("[data-o]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.o);if(r)await openRec(r)}));
  panel.querySelectorAll("[data-c]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.c);if(!r)return;await put("projects",Object.assign({},r,{id:"p:"+uid(),name:r.name+" (نسخة)",ts:Date.now()}))}));
  panel.querySelectorAll("[data-d]").forEach(b=>b.onclick=act(async()=>{if(!confirm("حذف نهائي؟ (مشروع واحد بس)"))return;await del("projects",b.dataset.d);if(b.dataset.d===cur.id){cur.id=null}}))
  /* قوالب السلاسل + ستايلاته: قسم جوه نفس اللوحة (tpl-store.js) */
  try{if(window.TPLSTORE&&TPLSTORE.decorate)TPLSTORE.decorate(panel)}catch(e){}}
 function openPanel(){if(panel){close();return}panel=document.createElement("div");panel.id="psPanel";panel.style.cssText="position:fixed;inset:0;z-index:9000;background:#000a;display:flex;align-items:center;justify-content:center";
  panel.addEventListener("mousedown",e=>{if(e.target===panel)close()});document.body.appendChild(panel);paint()}
 function close(){if(panel){panel.remove();panel=null}}
 const top=document.getElementById("top"),bpf=document.getElementById("bPF");
 if(top&&bpf){const b=document.createElement("button");b.id="bProj";b.textContent="المشاريع";b.title="المشاريع (Ctrl+S للحفظ)";bpf.parentNode.insertBefore(b,bpf);b.onclick=openPanel}
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&(e.key==="s"||e.key==="S")){e.preventDefault();if(cur.name)save().then(()=>toast("اتحفظ «"+cur.name+"»")).catch(x=>toast(x.message));else openPanel()}},true);
 migrate();setInterval(()=>{if(getState().dirty)autoSave()},30000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden&&getState().dirty)autoSave()});
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
 window.PS={hasFile,saveFile,openFile,recentFiles,migrateToDisk,migrate,exportRec,importFile,cur,profiles,profId,save,saveAs,list,backup,openRec,newProject,autoSave,autoTs,restoreAutoIDB,missing:[],db,get,put,del,all,openPanel,storeMedia,mediaByName};
 addEventListener("load",()=>{try{MODS.register("pstore",{label:"المشاريع"})}catch(e){}})
})();

/* ESM: الحفاظ على الظهور العام للملفات الكلاسيكية */
export {};
