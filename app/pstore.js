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
 /* ميديا محفوظة قبل كده (m.skey): بنتأكد إن البلوب موجود في المخزن وخلاص — من غير
    ما نقرا الملف نفسه. قبل كده blobOf (fetch كامل للملف) كان بيتنفّذ لكل ميديا في
    كل حفظ، فمشروع ٩ دقايق كان بيعيد قراءة مئات الميجا ميديا كل ٣٠ ثانية.
    لو البلوب مش موجود (مساحة اتمسحت مثلاً) بنقرا الملف ونحفظه من جديد. */
 async function storeMedia(){const out=[];
  for(const m of S.media){
   if(m.skey){let has=null;try{has=await get("blobs",m.skey)}catch(e){}
    if(has){out.push({name:m.name,kind:m.kind,key:m.skey,dur:m.dur});continue}
    m.skey=null}
   const b=await blobOf(m);if(!b){out.push({name:m.name,kind:m.kind,key:null,dur:m.dur});continue}
   const k=skey(m,b);const ex=await get("blobs",k);if(!ex)await put("blobs",{key:k,prof:profId(),blob:b,name:m.name,size:b.size});m.skey=k;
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
 /* ---- توافق المشاريع القديمة: تطبيع شكل المشروع قبل أي استخدام ----
    المشروع المحفوظ ممكن يكون من نسخة قديمة (حقول ناقصة) أو من نسخة أحدث (حقول غريبة).
    القاعدة: أي حقل ناقص ياخد قيمة افتراضية آمنة، واللي اتغيّر يتسجل في __fixes عشان
    المستخدم يعرف إن المشروع كان ناقص واتصلّح — مش يفتح ناقص في صمت ولا يقع.
    ملاحظة: مسارات المشروع ممكن تكون أرقام أو أسماء أنواع ("fx"/"text")، فمينفعش تتحوّل لرقم. */
 /* ---- رقم إصدار صيغة المشروع ----
    قبل كده الصيغة كانت من غير رقم: ser() بيكتب v:1 من v18 لحد 0.99.507، فمفيش طريقة
    تعرف المشروع اتحفظ بأي شكل إلا بالحزر على الحقول. من النسخة دي كل حفظ بياخد sv
    (schemaVersion) رقم حقيقي، وأي مشروع من غيره بيتعامل كإصدار 1 وبيترحّل خطوة خطوة.
    كل خطوة هنا ليها اختبار في tools/compat-check.mjs، وأي خطوة جديدة تتحط في الآخر
    وSCHEMA يزيد واحد. */
 const SCHEMA=2;
 const MIGRATIONS=[
  /* 1 → 2: نمط الشرح كان اسمه capStyle، والنسخة الحالية بتقراه من cap.
     المفاتيح القديمة اللي مش معروفة بتتجاهلها capstudio.style()، فالتحويل ما بيضرش. */
  function toV2(j){if((!j.cap||typeof j.cap!="object")&&j.capStyle&&typeof j.capStyle=="object"){j.cap=j.capStyle;return "نمط الشرح"}return null}
 ];
 /* بترجّع أسماء الخطوات اللي اتنفذت (للعرض للمستخدم). المشروع من إصدار أحدث من اللي
    شغال بيتفتح زي ما هو وبيتعلم بـ__newer — ما بنحاولش نرجّعه لورا ولا نمسح حاجة. */
 function migrateProject(j){
  const raw=(j.sv==null)?1:num(j.sv,1);
  const from=Math.max(1,Math.floor(isFinite(raw)?raw:1));
  if(from>SCHEMA){j.__newer=from;return []}
  const notes=[];
  for(let v=from;v<SCHEMA;v++){const step=MIGRATIONS[v-1];if(!step)continue;try{const n=step(j);if(n)notes.push(n)}catch(e){}}
  j.sv=SCHEMA;
  return notes;
 }
 const DEFW=1920,DEFH=1080,DEFDUR=12,DEFCLIPDUR=5;
 /* إعدادات التصدير (معدل الإطارات + الترميز) بقت جزء من المشروع نفسه، عشان مشروع اتصدّر
    على جهاز بـ25fps وH.265 ما يتصدّرش تاني بـ30fps على جهاز تاني. نفس الدالة بتتنادى
    من فتح المشروع ومن استرجاع الحفظ التلقائي. */
 function applyExp(exp){if(!exp||typeof exp!=="object")return;
  try{if(+exp.fps>0){const v=String(Math.round(+exp.fps));localStorage.montage_fps=v;
   /* معدل الإطارات ظاهر في أكتر من مكان حسب الواجهة المفتوحة (الشريط العلوي القديم
    أو شريط المشروع الجديد) — أي واحد موجود بيتحدّث، وإلا المشروع بيبقى 25fps واللي
    مكتوب قدام المستخدم 30. */
   ["fpsSel","pjFps"].forEach(id=>{const e=document.getElementById(id);if(!e||e.value===v)return;
    try{e.value=v;e.dispatchEvent(new Event("change"))}catch(x){}})}}catch(e){}
  try{if(typeof exp.vc==="string"&&exp.vc)S.vcodec=exp.vc}catch(e){}}
 const DEFTRACKS=[{id:1,k:"fx",n:"مؤثرات",op:1,blend:"normal"},{id:2,k:"text",n:"نص"},{id:3,k:"shape",n:"عناصر"},{id:4,k:"media",n:"فيديو 1"},{id:5,k:"bg",n:"خلفية"},{id:6,k:"audio",n:"صوت 1"}];
 const num=(v,d)=>{const n=+v;return isFinite(n)?n:d};
 function normalizeProject(j){
  if(!j||typeof j!=="object"||Array.isArray(j))throw new Error("ملف المشروع مش صالح");
  const fx=[];
  if(!(num(j.w,0)>0)){j.w=DEFW;fx.push("المقاس")}
  if(!(num(j.h,0)>0)){j.h=DEFH;if(fx.indexOf("المقاس")<0)fx.push("المقاس")}
  if(!(num(j.dur,0)>0))j.dur=DEFDUR;
  if(!Array.isArray(j.tracks)||!j.tracks.length){j.tracks=DEFTRACKS.map(t=>Object.assign({},t));fx.push("المسارات")}
  if(!Array.isArray(j.clips)){j.clips=[];fx.push("العناصر")}
  if(!Array.isArray(j.marks))j.marks=[];
  if(!Array.isArray(j.seqs))j.seqs=[];
  if(!Array.isArray(j.cardTray))j.cardTray=[];
  if(!Array.isArray(j.camK))j.camK=[];
  if(!Array.isArray(j.camK3))j.camK3=[];
  /* الترحيل من رقم الإصدار القديم لرقم النسخة الحالية (بيتحط j.sv هنا) */
  const mig=migrateProject(j);
  if(!j.cap||typeof j.cap!=="object")j.cap=null;
  j.uid=num(j.uid,1);j.tid=num(j.tid,7);
  if(j.camMode!=="project"&&j.camMode!=="clip")j.camMode=((j.camK.length||j.camK3.length)?"project":"clip");
  /* بيانات العنصر نفسه: التايم لاين بيقرأ c.start وc.dur وc.track، وأي واحدة غايبة كانت بتوقع الرسم */
  let fixed=0,dropped=0;
  const t0=(j.tracks[0]&&j.tracks[0].id!=null)?j.tracks[0].id:"media";
  const keep=[];
  j.clips.forEach((c,i)=>{
   if(!c||typeof c!=="object"||Array.isArray(c)){dropped++;return}
   if(!c.id)c.id="c"+i;
   if(typeof c.type!=="string"||!c.type)c.type="text";
   if(!(num(c.start,NaN)>=0)){c.start=num(c.t,0);fixed++}
   if(!(num(c.dur,0)>0)){c.dur=DEFCLIPDUR;fixed++}
   if(c.track==null){c.track=t0;fixed++}
   if(!c.p||typeof c.p!=="object"||Array.isArray(c.p)){c.p={};fixed++}
   keep.push(c)
  });
  if(dropped){j.clips=keep;fx.push(dropped+" عنصر تالف اتشال")}
  if(fixed)fx.push("بيانات "+fixed+" عنصر");
  /* مشروع كل عناصره تالفة ما يفتحش كأنه مشروع فاضي: ده مش إصلاح، ده مسح */
  if(dropped&&!j.clips.length)throw new Error("كل عناصر المشروع تالفة — مش هفتحه عشان ما يضيعش الشغل اللي على الشاشة");
  /* عنصر على مسار رقم مش موجود: بينزل أول مسار بدل ما يختفي من التايم لاين.
     أما المسار النصي (kind زي "fx"/"text"/"bg") فهو شكل المشاريع القديمة نفسها —
     مينفعش يتلمس، لأن لمسه بيرمي كل عناصر المشروع القديم على مسار واحد. */
  const tids={},kinds={};for(const t of j.tracks){if(t&&t.id!=null)tids[t.id]=1;if(t&&t.k!=null)kinds[t.k]=t.id}
  let orphan=0,migrated=0;
  /* نوع المسار المطابق لنوع العنصر — للعناصر اللي مسارها مش موجود خالص */
  const KIND_OF_TYPE={media:"media",image:"media",video:"media",studio:"media",audio:"audio",text:"text",fx:"fx",bg:"bg",shape:"shape"};
  const idsOfKind=k=>j.tracks.filter(t=>t&&t.k===k&&t.id!=null).map(t=>t.id);
  /* أول مسار من نفس النوع فاضي في وقت العنصر، وإلا آخر مسار من النوع ده.
     من غير كده كل عناصر النوع بترمي على مسار واحد وتغطي بعضها. */
  const freeOfKind=(k,c)=>{const ids=idsOfKind(k);if(!ids.length)return null;
   const busy=id=>j.clips.some(o=>o!==c&&o.track===id&&!(num(o.start,0)+num(o.dur,0)<=c.start||num(o.start,0)>=c.start+num(c.dur,0)));
   for(const id of ids)if(!busy(id))return id;
   return ids[ids.length-1]};
  for(const c of j.clips){
   /* المشاريع القديمة كانت بتحفظ مسار العنصر باسم النوع ("fx"/"text"/"bg")، والنسخة الحالية
      بتدور على المسار بالرقم — فالعناصر كانت بتفتح على تايم لاين فاضي ومعاينة سودة في صمت.
      بنحوّل الاسم لرقم مسار من نفس النوع، وبنختار مسار فاضي مش نفس المسار لكل العناصر. */
   if(typeof c.track==="string"){
    if(c.track in kinds){const id=freeOfKind(c.track,c);c.track=(id!=null?id:kinds[c.track]);migrated++;continue}
    c.track=t0;orphan++;continue
   }
   if(typeof c.track==="number"&&!(c.track in tids)){
    /* مسار العنصر مش موجود في المشروع (مثلاً مشروع قديم ناقص مساراته): بنحطه على مسار من
       نوعه بدل أول مسار في المشروع، لأن أول مسار عادةً مؤثرات والعنصر عليه ما بيترسمش. */
    const id=freeOfKind(KIND_OF_TYPE[c.type]||"",c);c.track=(id!=null?id:t0);orphan++}
  }
  if(migrated)fx.push("مسارات "+migrated+" عنصر بصيغة قديمة");
  if(orphan)fx.push(orphan===1?"1 عنصر على مسار مش موجود":orphan+" عناصر على مسار مش موجود");
  if(mig&&mig.length)fx.push("صيغة أقدم: "+mig.join(" + "));
  j.__fixes=fx;
  return j}

 async function openRec(rec,noBackup){
  if(!noBackup&&S.clips.length)await backup("قبل فتح «"+rec.name+"»");
  const j=normalizeProject(JSON.parse(rec.json)),miss=[],med=[];
  /* normalizeProject بترمي رسالة واضحة لو الملف مش كائن أصلًا، وبتحط الافتراضيات للناقص — كله قبل أي لمس لـS */
  /* المشاريع القديمة كانت بتحفظ كاش الخلفية جوه الملف، وبيرجع كائن فاضي بيكسر الفريم */
  (j.clips||[]).forEach(c=>{delete c._bgc;delete c._bgc2;delete c._bgk});
  for(const r of rec.media||[]){let m=null;if(r.key){const e=await get("blobs",r.key);if(e&&e.blob)try{m=await mkMedia(r,e.blob)}catch(x){}}
   if(m)med.push(m);else miss.push(r.name)}
  /* الحالة اللي على الشاشة بتتحفظ قبل التعديل: مشروع تالف ما ياخدش معاه الشغل المفتوح */
  const prev={media:S.media,w:S.w,h:S.h,dur:S.dur,tid:S.tid,uid:S.uid,cam:S.cam,camK:S.camK,cam3:S.cam3,camK3:S.camK3,camMode:S.camMode,tracks:S.tracks,clips:S.clips,marks:S.marks,seqs:S.seqs,seqCur:S.seqCur,cardTray:S.cardTray,capStyle:S.capStyle};
  try{
  S.media=med;S.w=j.w;S.h=j.h;S.dur=j.dur;S.tid=j.tid;S.uid=j.uid;S.cam=j.cam;S.camK=j.camK;S.cam3=j.cam3;S.camK3=j.camK3;S.camMode=j.camMode||(((j.camK&&j.camK.length)||(j.camK3&&j.camK3.length))?"project":"clip");S.tracks=j.tracks;S.clips=j.clips;S.marks=j.marks||[];S.seqs=j.seqs||[];S.seqCur=j.seqCur||null;S.cardTray=j.cardTray||[];S.capStyle=j.cap||null;try{NEST&&NEST.fix()}catch(e){}
  applyExp(j.exp);
  sizeCanvas();try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){}
  S.sel=null;S.msel=[];hist=[];relink();buildTL();insp();req();try{pfBuild()}catch(e){}
  }catch(err){
  /* وقع في نص الفتح (زي عنصر من نوع مش معروف): بنرجّع اللي كان على الشاشة ونقول السبب،
     بدل ما نسيب حالة نص-معدّلة أو نبلع الخطأ */
  try{Object.assign(S,prev);sizeCanvas();try{relink();buildTL();insp();req()}catch(e2){}}catch(e3){}
  throw new Error("المشروع ده مش قادر يفتح ("+((err&&err.message)||err)+") — الشغل اللي كان مفتوح سيبته زي ما هو")}
  /* ميديا المشروع القديم بتتشال بعد ما الفتح ينجح، مش قبله: لو رجعنا الحالة القديمة صورها تفضل شغالة */
  (prev.media||[]).forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});
  // الصوت المدمج بيتعمل له ديكود تاني، وأي تنقية صوت كانت متطبقة بتتعاد أوتوماتيك
  try{if(rec.masks&&window.VMASK&&VMASK.loadAll)await VMASK.loadAll(rec.masks)}catch(e){}
  try{await ensureClipAudio()}catch(e){}
  try{if(window.NR&&NR.reapplyAll)await NR.reapplyAll()}catch(e){}
  cur.id=rec.id.startsWith("p:")?rec.id:null;cur.name=rec.id.startsWith("p:")?rec.name:"";PS.missing=miss;
  /* المشروع اللي اتفتح هو «آخر مشروع»، وإلا الفتح من تاب تاني أو بعد reload كان بيرجع
     على مشروع فاضي والمستخدم يفتكر إن اللي فتحه اتشال. الحفظ التلقائي كمان بياخد
     نسخة فورًا عشان الإقلاع يلاقي نفس المحتوى حتى لو المتصفح اتقفل في نفس اللحظة. */
  try{if(cur.id)localStorage.gm_cur=cur.id}catch(e){}
  try{if(typeof forceAutosave==="function")forceAutosave()}catch(e){}
  {let msg=miss.length?"اتفتح المشروع، وفيه "+miss.length+" ملف مفقود":"اتفتح المشروع بالميديا";
   if(j.__fixes&&j.__fixes.length)msg+=" — المشروع كان ناقص ("+j.__fixes.join(" + ")+") واتصلّح";
   toast(msg)}
  return miss}
 async function newProject(){if(S.clips.length)await backup("قبل مشروع جديد");
  S.clips=[];S.seqs=[];S.seqCur=null;S.cam=null;S.camK=[];S.cam3=null;S.camK3=[];S.tracks=JSON.parse(DEFTR);S.tid=DEFTID;S.uid=1;S.t=0;S.dur=12;S.sel=null;S.msel=[];S.marks=[];hist=[];S.media.forEach(m=>{try{if(m.el&&m.el.src&&m.el.src.startsWith("blob:"))URL.revokeObjectURL(m.el.src)}catch(e){}});S.media=[];
  cur.id=null;cur.name="";PS.missing=[];buildTL();insp();req();try{pfBuild()}catch(e){}toast("مشروع جديد (النسخة السابقة اتحفظت في النسخ الاحتياطية)")}

 // ---- تصدير / استيراد مشروع كملف .gobymon ----
 // الشكل: "GOBYMON1" (8 بايت) + u32 طول الهيدر + هيدر JSON (UTF-8) + ملفات الميديا ورا بعض بالترتيب
 const MAGIC="GOBYMON1";
 /* التصدير بيرجّع Blob زي ما كان (كل المستدعين بيعملوا له arrayBuffer/download)، وبيحط عليه
    missing: أسماء الوسائط اللي مش مضمّنة في الملف. السبب: قبل كده الوسائط اللي بلوبها مش
    موجود في المخزن كانت بتتكتب في الهيدر بحجم 0 وبس — الملف يتصدّر «ناجح» وهو ناقص،
    والمستخدم يعرف عند الفتح (أو ما يعرفش خالص). */
 async function exportRec(rec){const parts=[],media=[],missing=[];
  for(const r of rec.media||[]){let b=null;if(r.key){const e=await get("blobs",r.key);if(e&&e.blob)b=e.blob}
   media.push({name:r.name,kind:r.kind,dur:r.dur,size:b?b.size:0,type:b?b.type:""});
   if(b)parts.push(b);else if(r.name)missing.push(r.name)}
  /* عناصر بتشاور على ملفات مش في قايمة ميديا المشروع أصلًا (مشروع من نسخة قديمة أو بعد
     كراش): الملف هيتفتح بعناصرها وملفاتها مش جواه — لازم يبان ده وقت التصدير كمان. */
  try{const jr=JSON.parse(rec.json);const have={};media.forEach(m=>{if(m.size)have[m.name]=1});
   for(const c of jr.clips||[]){const n=c&&c.mediaName;if(n&&!have[n]&&missing.indexOf(n)<0)missing.push(n)}}catch(e){}
  const head=new TextEncoder().encode(JSON.stringify({v:1,app:"gobymon",name:rec.name,json:rec.json,w:rec.w,h:rec.h,dur:rec.dur,clips:rec.clips,th:rec.th||"",masks:rec.masks||null,media,missing,exported:Date.now()}));
  const len=new Uint8Array(4);new DataView(len.buffer).setUint32(0,head.length,true);
  const out=new Blob([MAGIC,len,head].concat(parts),{type:"application/octet-stream"});
  try{out.missing=missing}catch(e){}
  return out}
 /* ملف مشروع نصي (JSON): نفس الشكل اللي الحفظ التلقائي ونسخة سطح المكتب (.goby) بيكتبوه.
    الميديا فيه بالإشارة (mediaName) مش مضمّنة، فبترجع في missing والمستخدم بيحددها من
    شريط «اربط الملفات». قبل كده كان أي ملف غير .gobymon بيترفض برسالة «مش مشروع». */
 async function importJSON(txt,fname){
  let j;try{j=JSON.parse(txt)}catch(e){throw new Error("ملف المشروع تالف (مش JSON صالح)")}
  if(!j||typeof j!=="object"||Array.isArray(j))throw new Error("ملف المشروع مش صالح");
  const norm=normalizeProject(j);const nfx=norm.__fixes||[];delete norm.__fixes;
  const names=[];for(const c of norm.clips||[]){if(!c)continue;const n=c.mediaName||((c.type==="media"||c.type==="audio")?c.name:"");
   if(n&&names.indexOf(n)<0)names.push(n)}
  const media=names.map(n=>({name:n,kind:"",key:null,dur:0}));
  const nm=String(fname||"").replace(/\.[^.]+$/,"").trim()||"مشروع مستورد";
  const rec={id:"p:"+uid(),prof:profId(),name:nm+" (مستورد)",ts:Date.now(),json:JSON.stringify(norm),media,masks:j.masks||null,w:norm.w,h:norm.h,dur:norm.dur,clips:norm.clips.length,th:"",missing:names};
  if(nfx.length)rec.fixed=nfx;
  await put("projects",rec);return rec}
 async function importFile(file){
  if(!file||!file.size)throw new Error("الملف فاضي");
  const first=new Uint8Array(await file.slice(0,Math.min(12,file.size)).arrayBuffer());
  /* النوع من محتوى الملف مش من امتداده: ملف .gobymon متسمّى .gobyproj (أو العكس) بيفتح عادي */
  if(new TextDecoder().decode(first.slice(0,8))!==MAGIC){
   const ch=String.fromCharCode(first[0]||0);
   if(ch==="{"||ch===" "||ch==="\n"||ch==="\t"||ch==="\r")return importJSON(await file.text(),file.name);
   throw new Error("الملف مش مشروع Goby mon (.gobymon أو JSON)")}
  if(file.size<16)throw new Error("الملف مش مشروع Goby mon");
  const hd=first;if(new TextDecoder().decode(hd.slice(0,8))!==MAGIC)throw new Error("الملف مش مشروع Goby mon (.gobymon)");
  const hl=new DataView(hd.buffer,hd.byteOffset,hd.byteLength).getUint32(8,true);if(hl<2||hl>64*1048576||12+hl>file.size)throw new Error("الملف تالف (الهيدر)");
  let h;try{h=JSON.parse(new TextDecoder().decode(new Uint8Array(await file.slice(12,12+hl).arrayBuffer())))}catch(e){throw new Error("الملف تالف (الهيدر)")}
  if(!h||h.app!=="gobymon"||typeof h.json!=="string")throw new Error("الملف مش مشروع Goby mon");
  let tot=0;for(const m of h.media||[])tot+=m.size||0;if(12+hl+tot!==file.size)throw new Error("الملف ناقص أو تالف (الأحجام مش مطابقة)");
  if(!profId())throw new Error("سجّل دخول الأول");
  const norm=normalizeProject(JSON.parse(h.json));const nfx=norm.__fixes||[];delete norm.__fixes;
  let off=12+hl;const media=[],missing=[];
  for(const m of h.media||[]){if(!m.size){media.push({name:m.name,kind:m.kind,key:null,dur:m.dur});missing.push(m.name);continue}
   const b=file.slice(off,off+m.size,m.type||"");off+=m.size;const k=profId()+"|"+m.name+"|"+m.size;
   if(!(await get("blobs",k)))await put("blobs",{key:k,prof:profId(),blob:b,name:m.name,size:m.size});media.push({name:m.name,kind:m.kind,key:k,dur:m.dur})}
  /* الهيدر بيسجل اللي اتصدّر ناقص، والملف القديم (من غير missing) لسه بيتقرا عادي */
  for(const n of h.missing||[])if(missing.indexOf(n)<0)missing.push(n);
  const id="p:"+uid(),rec={id,prof:profId(),name:(h.name||"مشروع مستورد")+" (مستورد)",ts:Date.now(),json:JSON.stringify(norm),media,masks:h.masks||null,w:norm.w,h:norm.h,dur:norm.dur,clips:norm.clips.length,th:h.th||"",missing};
  if(nfx.length)rec.fixed=nfx;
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
 /* فشل الحفظ التلقائي في المخزن (مساحة، معاملة فشلت) كان بيرجع false وخلاص —
    نفس الصمت اللي كان في الكتابة على القرص. بنبلّغ نفس الحارس. */
 async function autoSave(){if(autoBusy||!S.clips.length||!profId())return false;autoBusy=true;try{await saveRec(AUTO(),"حفظ تلقائي",{auto:true});try{window.__gmSaveHealth&&__gmSaveHealth.report("store",true)}catch(e){}return true}catch(e){try{window.__gmSaveHealth&&__gmSaveHealth.report("store",false)}catch(x){}return false}finally{autoBusy=false}}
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
   /* النوع من نوع الملف نفسه: الصوت كان بيتعامل كصورة، فكليب الصوت كان بيرجع
      من غير موجة ولا صوت بعد الكراش */
   const kindOfBlob=b=>{const t=String((b&&b.type)||"");
    if(/^video\//.test(t))return"video";if(/^audio\//.test(t))return"audio";
    if(/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(nm))return"audio";
    if(/\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(nm))return"video";return"image"};
   for(const e of cands){if(!e||!e.blob)continue;let m=null;
    try{m=await mkMedia({name:nm,kind:kindOfBlob(e.blob),key:e.key},e.blob)}catch(x){m=null}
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
  S.dirty=true;try{if(PS.missing&&PS.missing.length){PS.missing=PS.missing.filter(n=>!S.media.some(m=>m.name===n))}}catch(e){}
  /* الميديا نفسها بتتخزن على الجهاز أول ما تتستورد — مش مستنية «حفظ» ولا نبضة
     الحفظ التلقائي (٣٠ ثانية، وكانت بتتقفل لأن S.dirty بتتصفّر كل ثانيتين).
     من غير كده الاسترجاع بعد الكراش بيرجّع التايم لاين والمكتبة فاضية. */
  try{storeMedia().catch(function(){})}catch(e){}};window.importFiles=importFiles}
 // ---- واجهة ----
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 let panel=null;
 async function paint(){if(!panel)return;
  L=(await list()).filter(p=>p.id.startsWith("p:")).sort((a,b)=>b.ts-a.ts),B=(await list()).filter(p=>p.id.startsWith("bak:")).sort((a,b)=>b.ts-a.ts),A=await get("projects",AUTO());
  /* نسخ الشغل (ver:) كانت متخزنة في نفس المخزن بس مش معروضة هنا خالص، فالمستخدم
     ما كانش يشوفها ولا يعرف إنها موجودة. بنعرضها في قسم لوحدها. */
  V=(await list()).filter(p=>String(p.id).indexOf("ver:")===0).sort((a,b)=>b.ts-a.ts);
  let est="";try{const e=await navigator.storage.estimate();est=" • مساحة مستخدمة "+(e.usage/1048576).toFixed(0)+" MB من "+(e.quota/1048576).toFixed(0)+" MB"}catch(e){}
  const row=(p,bak,ver)=>`<div class="ds-row" style="display:flex;gap:6px;align-items:center;margin:6px 0">${p.th?`<img src="${p.th}" style="width:44px;border-radius:6px;background:#000">`:""}<div style="flex:1;min-width:0"><div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(ver?(p.id==="ver:live"?"آخر حالة":(p.name||"نسخة")):(bak?(p.label||p.name):p.name))}</div><div style="font-size:11px;color:var(--mu)">${new Date(p.ts).toLocaleString("ar-EG")} • ${p.clips||0} عنصر • ${(p.media||[]).length} ملف</div></div>
   <button class="ds-btn" ${ver?`data-v="${p.id}"`:`data-o="${p.id}"`}>${(bak||ver)?"استرجاع":"فتح"}</button>${(bak||ver)?"":`<button class="ds-btn" data-c="${p.id}">نسخ</button>`}<button class="ds-btn" data-d="${p.id}">حذف</button></div>`;
  const miss=(PS.missing||[]).filter(n=>!S.media.some(m=>m.name===n));
  panel.innerHTML=`<div class="ds-card" style="min-width:min(520px,92vw);max-height:80vh;overflow:auto"><div class="ds-hd"><b>المشاريع</b><button class="ds-btn" id="psX" style="margin-inline-start:auto">إغلاق</button></div>
  <p class="ds-note" style="margin:4px 0">كل المشاريع محفوظة على الجهاز ده بس (من غير حساب ولا سيرفر).${est}</p>
  <label class="ds-lab">اسم المشروع</label><input class="ds-in" id="psName" value="${esc(cur.name)}" placeholder="مثلا: حلقة 1">
  <div class="ds-acts"><button class="ds-btn" id="psSave">حفظ</button><button class="ds-btn" id="psSaveAs">حفظ باسم</button><button class="ds-btn pri" id="psNew">مشروع جديد</button><button class="ds-btn" id="psNew3D">مشروع 3D</button></div>
  ${miss.length?`<div class="ds-card" style="margin-top:8px"><b>ملفات مفقودة (${miss.length})</b><p class="ds-note">${miss.map(esc).join("، ")}</p><button class="ds-btn" id="psRelink">إعادة ربط (اختار الملفات بنفس الأسماء)</button></div>`:""}
  <div class="ds-acts"><button class="ds-btn" id="psExp">تصدير المشروع كملف (.gobymon)</button><button class="ds-btn" id="psImp">استيراد ملف مشروع (.gobymon / JSON)</button><input type="file" id="psImpF" accept=".gobymon,.gobyproj,.json,application/octet-stream,application/json" style="display:none"></div>
  <div style="margin:0 0 8px"><button class="ds-btn" id="psDemo" style="font-size:11px;padding:2px 8px;opacity:.75" title="يفتح المشروع التجريبي اللي بيشرح البرنامج">المشروع التجريبي</button></div>
  <label class="ds-lab" style="margin-top:8px">المشاريع الأخيرة</label>${L.length?L.map(p=>row(p,false)).join(""):'<p class="ds-note">لسه مفيش مشاريع محفوظة.</p>'}
  ${A&&A.clips>0?`<label class="ds-lab">الحفظ التلقائي</label>${row(Object.assign({},A,{name:"حفظ تلقائي"}),true)}`:""}
  <label class="ds-lab" style="margin-top:8px">نسخ الشغل التلقائية (${V.length})</label><p class="ds-note" style="margin:0 0 4px">نسخة حية بعد كل تعديل + نسخة كل دقيقة</p>${V.length?V.slice(0,20).map(p=>row(p,true,true)).join(""):'<p class="ds-note">مفيش نسخ شغل بعد.</p>'}
  <label class="ds-lab" style="margin-top:8px">نسخ احتياطية تلقائية (قبل الفتح / مشروع جديد / الكتابة فوق)</label>${B.length?B.map(p=>row(p,true)).join(""):'<p class="ds-note">مفيش نسخ بعد.</p>'}</div>`;
  const q=s=>panel.querySelector(s),nm=()=>q("#psName").value;
  const act=fn=>async e=>{try{await fn(e)}catch(x){toast(x.message||"فشلت العملية")}paint()};
  q("#psX").onclick=close;
  q("#psSave").onclick=act(async()=>{await save(nm());toast("اتحفظ «"+cur.name+"» بالميديا")});
  q("#psSaveAs").onclick=act(async()=>{await saveAs(nm());toast("اتحفظ باسم «"+cur.name+"»")});
  q("#psNew").onclick=act(async()=>{await newProject()});
 const n3=q("#psNew3D");if(n3)n3.onclick=act(async()=>{await newProject();setTimeout(()=>{try{window.start3DProject&&window.start3DProject()}catch(e){}},250)});
  const dm=q("#psDemo");if(dm)dm.onclick=act(async()=>{await newProject();try{if(typeof demo==="function")demo()}catch(e){}paint()});
  /* التصدير: الملف بينزل على الجهاز وبيشيل المشروع كله (تايم لاين + مسارات + ميديا مضمّنة
     + ستايلات + إعدادات التصدير + sv). لو فيه وسائط مش مضمّنة، الأسماء بتظهر للمستخدم
     وقت التصدير نفسه — مش بعدين وقت الفتح على جهاز تاني. */
  q("#psExp").onclick=act(async()=>{const n=nm().trim()||cur.name;if(!n)throw new Error("اكتب اسم للمشروع الأول");
   const r=await save(n);const b=await exportRec(r);const fn=n.replace(/[\\/:*?"<>|]/g,"_")+".gobymon";
   dl(b,fn);const miss=(b.missing||[]);
   if(miss.length)toast("اتصدّر «"+fn+"» ("+(b.size/1048576).toFixed(1)+" ميجا) بس ناقصه "+miss.length+" ملف: "+miss.slice(0,4).join("، ")+(miss.length>4?" و"+(miss.length-4)+" غيرهم":"")+" — هيتطلب تحددهم عند الفتح");
   else toast("اتصدّر «"+fn+"» — "+(b.size/1048576).toFixed(1)+" ميجا، فيه "+(r.clips||0)+" عنصر و"+((r.media||[]).length)+" ملف ميديا")});
  q("#psImp").onclick=()=>q("#psImpF").click();
  /* الاستيراد بيفتح المشروع على طول بنفس مسار فتح المشاريع (openRec)، ولو الملف ناقصه
     وسائط بيقول أسماءها وبيشغّل شريط «اربط الملفات» بدل ما المستخدم يشوف معاينة سودة. */
  q("#psImpF").onchange=act(async e=>{const f=e.target.files[0];if(!f)return;
   const r=await importFile(f);
   let bad=null;try{await openRec(r)}catch(x){bad=String(x&&x.message||x)}
   const miss=((r.missing&&r.missing.length)?r.missing:(PS.missing||[])).slice();
   if(bad)toast("اتستورد «"+r.name+"» بس مش قادر يفتحه: "+bad);
   else if(miss.length){toast("اتفتح «"+r.name+"» بس ناقصه "+miss.length+" ملف: "+miss.slice(0,4).join("، ")+(miss.length>4?" و"+(miss.length-4)+" غيرهم":"")+" — حددهم من شريط «اربط الملفات» تحت");try{window.MRELINK&&MRELINK.show()}catch(x){}}
   else toast("اتفتح «"+r.name+"» — "+(S.clips||[]).length+" عنصر و"+(S.media||[]).length+" ملف ميديا")});
  const rl=q("#psRelink");if(rl)rl.onclick=()=>{const i=$("#file");if(i)i.click()};
  panel.querySelectorAll("[data-o]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.o);if(r)await openRec(r)}));
  /* استرجاع نسخة شغل: بيمر على VER.restore عشان يربط الميديا بالاسم قبل ما يطبّق */
  panel.querySelectorAll("[data-v]").forEach(b=>b.onclick=act(async()=>{
   const r=(await list()).find(x=>x.id===b.dataset.v);if(!r)return;
   const v=window.GMKEYS&&GMKEYS.versions;
   if(v&&v.restore)await v.restore(r);else await openRec(r,true);}));
  panel.querySelectorAll("[data-c]").forEach(b=>b.onclick=act(async()=>{const r=await get("projects",b.dataset.c);if(!r)return;await put("projects",Object.assign({},r,{id:"p:"+uid(),name:r.name+" (نسخة)",ts:Date.now()}))}));
  panel.querySelectorAll("[data-d]").forEach(b=>b.onclick=act(async()=>{if(!confirm("حذف نهائي؟ (مشروع واحد بس)"))return;await del("projects",b.dataset.d);if(b.dataset.d===cur.id){cur.id=null}}))}
 function openPanel(){if(panel){close();return}panel=document.createElement("div");panel.id="psPanel";panel.style.cssText="position:fixed;inset:0;z-index:9000;background:#000a;display:flex;align-items:center;justify-content:center";
  panel.addEventListener("mousedown",e=>{if(e.target===panel)close()});document.body.appendChild(panel);paint()}
 function close(){if(panel){panel.remove();panel=null}}
 const top=document.getElementById("top"),bpf=document.getElementById("bPF");
 if(top&&bpf){const b=document.createElement("button");b.id="bProj";b.textContent="المشاريع";b.title="المشاريع (Ctrl+S للحفظ)";bpf.parentNode.insertBefore(b,bpf);b.onclick=openPanel}
 document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&(e.key==="s"||e.key==="S")){e.preventDefault();if(cur.name)save().then(()=>toast("اتحفظ «"+cur.name+"»")).catch(x=>toast(x.message));else openPanel()}},true);
 /* الحفظ التلقائي على IndexedDB كان معلّق على S.dirty، ونفس العلم بيصفّره حفظ
    localStorage كل ثانيتين (app.js forceAutosave) فكان تقريبًا مش بيشتغل أثناء
    الشغل العادي — والميديا بتتحفظ في المسار ده بس، يعني أي انهيار كان بيرجّع
    المشروع من غير ميديا. البوابة بقت بصمة محتوى المشروع نفسه (من غير ts اللي
    بيتغيّر كل مرة)، فمفيش علم مشترك يتصفّر من حد تاني، وبرضه مش بيحفظ لو
    مفيش تغيير. الإيقاع زي ما هو: ٣٠ ثانية. */
 const projSig=()=>{try{const o=JSON.parse(ser());
  /* الحقول اللي بتتغيّر من غير أي تعديل في المحتوى: وقت التسلسل، مؤشر التشغيل،
     سكرول التايم لاين، ومعرّف المشروع. لو ما شلناهاش، الحفظ التلقائي بيعتبر إن
     فيه تغيير كل ما المؤشر يتحرك (أثناء التشغيل مثلاً) وبيحفظ على الفاضي. */
  delete o.ts;delete o.t;delete o.tls;delete o.pid;return JSON.stringify(o)}catch(e){return null}};
 let idbSig=null;
 async function autoSaveIfChanged(){
  if(autoBusy||!S.clips.length||!profId())return false;
  const sig=projSig();if(!sig)return false;
  if(sig===idbSig)return false;
  const ok=await autoSave();
  if(ok)idbSig=sig;
  return ok}
 migrate();setInterval(()=>{autoSaveIfChanged().catch(function(){})},30000);
 document.addEventListener("visibilitychange",()=>{if(document.hidden)autoSaveIfChanged().catch(function(){})});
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
 }catch(e){/* مشروع آخر جلسة مش قادر يفتح: بنقول للمستخدم صريح بدل ما نبلع الخطأ ونسيبه على مشروع فاضي */
  try{toast("آخر مشروع مش قادر يفتح: "+((e&&e.message)||e))}catch(x){}}},2600);
 window.PS={schema:SCHEMA,migrateProject,migrate,normalize:normalizeProject,exportRec,importFile,applyExp,del,cur,profiles,profId,save,saveAs,list,backup,openRec,newProject,autoSave,autoTs,restoreAutoIDB,missing:[],db,get,put,all,openPanel,storeMedia,mediaByName};
 addEventListener("load",()=>{try{MODS.register("pstore",{label:"المشاريع"})}catch(e){}})
})();
