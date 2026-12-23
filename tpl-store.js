/* tpl-store.js — القوالب جوه مخزن المشاريع نفسه
   ==================================================================
   مفيش مخزن تاني ومفيش ملفات جانبيه: القالب سجل في نفس object store بتاع pstore
   (نفس ser()، نفس الميديا، نفس إعادة الربط)، وبس بيتفرق في حاجتين:

     tpl:<series>:<ratio>   قالب شايل مع التطبيق — للقراءة بس، بيتحدّث مع النسخة
     sty:<uuid>             ستايل عملّه هو — بتاعه، بيتحفظ ويتعاد استخدامه
     p:<uuid>               مشروعه — عمر ما تحديث قالب أو تحديث تطبيق بيمسحه أو بيكتب فوقه

   الفصل ده هو اللي بيخلّي شغله يعيش: تحديث القوالب بيكتب على tpl: بس،
   والفتح من قالب بيعمل مشروع جديد (cur.id = null) فالقالب نفسه ما بيتغيرش أبدًا.

   لو سجل قالب قديم (tplv أقدم من TPLSPEC.VERSION) بيتعاد بناؤه من المواصفة.
   مشروع المستخدم اللي اتعمل من قالب قديم بيفضل زي ما هو — بنسجّل بس إنه جه من قالب أنهي نسخة.
   ================================================================== */
(function(){
 if(window.TPLSTORE)return;
 const T="tpl:",ST="sty:";
 const uid=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"s"+Date.now().toString(36)+Math.random().toString(36).slice(2,8);

 function PS(){return window.PS||null}
 function ready(){return !!(PS()&&window.TPLSPEC&&window.TPLBOARD)}

 /* مشروع القالب: نفس شكل ser() بالظبط */
 function projectJSON(series,ratio){
  const sc=window.TPLBOARD.scaffold(series,ratio);
  if(!sc)return null;
  const j={v:1,ts:0,pid:null,demo:false,w:sc.w,h:sc.h,dur:sc.dur,tid:sc.tid,uid:sc.uid,
   cam:null,camK:[],cam3:null,camK3:[],camMode:"clip",
   tracks:sc.tracks,marks:[],seqs:[],seqCur:null,clips:sc.clips,cardTray:[]};
  return {json:JSON.stringify(j),w:sc.w,h:sc.h,dur:sc.dur,clips:sc.clips.length,layout:sc.layout};
 }
 function recId(series,ratio){return T+series+":"+ratio}
 function nameOf(series,ratio){
  const S=window.TPLSPEC.series(series),R=window.TPLSPEC.RATIO_BY_ID[ratio]||window.TPLSPEC.ratioOf(ratio);
  return S.short+" · "+R.name;
 }
 function mkRec(series,ratio){
  const p=projectJSON(series,ratio);if(!p)return null;
  const R=window.TPLSPEC.RATIO_BY_ID[ratio]||window.TPLSPEC.ratioOf(ratio);
  return {id:recId(series,ratio),prof:PS().profId(),name:nameOf(series,ratio),ts:0,
   json:p.json,media:[],w:p.w,h:p.h,dur:p.dur,clips:p.clips,th:"",
   tpl:1,tplv:window.TPLSPEC.VERSION,ro:1,series:series,ratio:ratio,
   ratioLabel:R.name,aspect:R.id.replace("x",":")};
 }

 /* القوالب الافتراضية: كل سلسلة في 9:16 (الأساسية) و16:9 (الطويل/المراجعة) */
 const DEFAULT_RATIOS=["9x16","16x9"];
 async function seed(){
  if(!ready())return {ok:false,why:"الموديولات مش جاهزة"};
  const made=[];
  for(const s of window.TPLSPEC.ORDER)for(const r of DEFAULT_RATIOS){
   const rec=mkRec(s,r);if(!rec)continue;
   const old=await PS().get("projects",rec.id);
   if(old&&+old.tplv===window.TPLSPEC.VERSION)continue;
   await PS().put("projects",rec);made.push(rec.id);
  }
  return {ok:true,made:made};
 }
 /* أي مقاس تاني بيتعمل عند الطلب (1:1، 4:5، 4:3 أو مقاس مخصص) */
 async function ensure(series,ratio){
  if(!ready())return null;
  const id=recId(series,ratio);
  const old=await PS().get("projects",id);
  if(old&&+old.tplv===window.TPLSPEC.VERSION)return old;
  const rec=mkRec(series,ratio);if(!rec)return null;
  await PS().put("projects",rec);return rec;
 }

 /* الترحيل: القوالب بس */
 async function migrate(){
  if(!ready())return {ok:false};
  const all=await PS().all("projects");
  let n=0;
  for(const r of all){
   if(!window.TPLSPEC.isTemplate(r))continue;
   if(+r.tplv===window.TPLSPEC.VERSION)continue;
   const parts=String(r.id).split(":");            /* tpl:series:ratio */
   const series=parts[1],ratio=parts[2];
   const rec=mkRec(series,ratio);
   if(!rec)continue;
   await PS().put("projects",Object.assign(rec,{id:r.id,ts:r.ts||0}));
   n++;
  }
  return {ok:true,migrated:n};
 }

 async function listTemplates(){
  if(!PS())return [];
  const all=await PS().list();
  return all.filter(window.TPLSPEC.isTemplate).sort((a,b)=>{
   const ia=window.TPLSPEC.ORDER.indexOf(a.series),ib=window.TPLSPEC.ORDER.indexOf(b.series);
   if(ia!==ib)return ia-ib;
   return (a.ratio==="9x16"?-1:1)-(b.ratio==="9x16"?-1:1);
  });
 }
 async function listStyles(){if(!PS())return[];return (await PS().list()).filter(window.TPLSPEC.isStyle).sort((a,b)=>b.ts-a.ts)}

 /* الفتح: مشروع جديد في كل مرة. القالب ما بيتفتحش للتحرير ولا بيتكتب عليه. */
 async function open(id,opt){
  if(!ready())throw new Error("القوالب مش جاهزة");
  const rec=await PS().get("projects",id);
  if(!rec)throw new Error("القالب مش موجود");
  const r=Object.assign({},rec);
  if(window.TPLSPEC.isTemplate(r)){
   const s=r.series,ra=r.ratio;
   const p=projectJSON(s,ra);          /* دايمًا من المواصفة الحالية */
   if(p){r.json=p.json;r.w=p.w;r.h=p.h;r.dur=p.dur;r.clips=p.clips}
  }
  /* id مش بيبدأ بـp: فـ openRec بيخلي cur.id فاضي = مشروع جديد */
  r.id="tpl-open:"+r.id+":"+uid();
  const miss=await PS().openRec(r,opt&&opt.noBackup);
  const cur=PS().cur;
  const R=window.TPLSPEC.RATIO_BY_ID[r.ratio]||{name:r.ratio};
  cur.name=(opt&&opt.name)||((r.series&&window.TPLSPEC.series(r.series)?window.TPLSPEC.series(r.series).short:"قالب")+" — "+(r.ratio||""));
  try{window.S&&(S.tplFrom={id:rec.id,tplv:rec.tplv||window.TPLSPEC.VERSION,series:r.series,ratio:r.ratio})}catch(e){}
  return {miss:miss||[],rec:r,cur:cur};
 }

 /* حفظ شغله من قالب: مشروع عادي باسمه — بيقعد في نفس القائمة ومكتوب إنه بتاعه */
 async function saveMine(name){
  if(!ready())throw new Error("القوالب مش جاهزة");
  const rec=await PS().save(name);
  return rec;
 }
 /* حفظ الستايل: نفس المشروع + علامة ستايل، وبيتعاد استخدامه */
 async function saveStyle(name){
  if(!ready())throw new Error("القوالب مش جاهزة");
  name=String(name||"").trim();if(!name)throw new Error("اكتب اسم للستايل");
  const media=await PS().storeMedia();
  const rec={id:ST+uid(),prof:PS().profId(),name:name,ts:Date.now(),json:PS()&&window.ser?ser():null,
   media:media,w:S.w,h:S.h,dur:S.dur,clips:S.clips.length,th:"",sty:1,
   fromTpl:(S.tplFrom&&S.tplFrom.id)||null,tplv:window.TPLSPEC.VERSION};
  await PS().put("projects",rec);
  return rec;
}
 /* تطبيق ستايل على المشروع الحالي: المسارات + ستايل النص/الكابشن + الكاميرا */
 async function applyStyle(id){
  if(!ready())throw new Error("الستايلات مش جاهزة");
  const rec=await PS().get("projects",id);if(!rec)throw new Error("الستايل مش موجود");
  const j=JSON.parse(rec.json||"{}");
  try{snap()}catch(e){}
  if(Array.isArray(j.tracks)&&j.tracks.length)S.tracks=JSON.parse(JSON.stringify(j.tracks));
  if(j.camK)S.camK=JSON.parse(JSON.stringify(j.camK));
  if(j.cam)S.cam=Object.assign({},j.cam);
  /* ستايل النص: من أول كليب كابشن في الستايل */
  const tc=(j.clips||[]).filter(c=>c.type==="text"&&c.p&&c.p.cm)[0];
  if(tc)S.clips.forEach(c=>{if(c.type==="text"&&c.cap)c.p=Object.assign({},c.p,tc.p,{y:(c.p&&c.p.y)||tc.p.y})});
  try{buildTL();insp();req()}catch(e){}
  return {ok:true,name:rec.name};
}

 /* قسم القوالب جوه لوحة المشاريع نفسها (pstore بينده decorate بعد كل رسم) */
 function decorate(panel){
  if(!panel||panel.querySelector("#tplSec"))return;
  const host=document.createElement("div");host.id="tplSec";
  host.innerHTML='<label class="ds-lab" style="margin-top:8px">قوالب جاهزة <span style="color:var(--mu);font-weight:400">(بتفتح كمشروع جديد — القالب ما بيتغيرش)</span></label>'+
   '<div id="tplSecBody" class="ds-note">بتحمّل…</div>';
  const box=panel.querySelector(".ds-card")||panel;
  box.appendChild(host);
  paint(host.querySelector("#tplSecBody"));
 }
 async function paint(el){
  if(!el)return;
  let tpl=[],sty=[];
  try{tpl=await listTemplates();sty=await listStyles()}catch(e){}
  const S=window.TPLSPEC;
  const row=r=>{
   const isT=!!r.tpl;
   const asp=isT?(r.ratioLabel||r.ratio):((r.w||0)+"×"+(r.h||0));
   const badge=isT?'<span style="font:800 9.5px Cairo,sans-serif;background:#6c8cff33;border:1px solid #6c8cff88;color:#cfe0ff;border-radius:6px;padding:1px 5px">قالب</span>'
                  :'<span style="font:800 9.5px Cairo,sans-serif;background:#43d68522;border:1px solid #43d68566;color:#bff5d5;border-radius:6px;padding:1px 5px">بتاعي</span>';
   return `<div class="ds-row" style="display:flex;gap:6px;align-items:center;margin:5px 0">
    <div style="width:34px;height:34px;border-radius:7px;background:${isT?"#1b2130":"#16241c"};border:1px solid #ffffff22;display:flex;align-items:center;justify-content:center;font:800 9px Cairo,sans-serif;color:#cfe0ff">${asp}</div>
    <div style="flex:1;min-width:0"><div style="font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.name}</div>
     <div style="font-size:10.5px;color:var(--mu)">${badge} ${isT?"":"· "+new Date(r.ts||0).toLocaleDateString("ar-EG")}</div></div>
    <button class="ds-btn" data-tpl="${r.id}" data-act="${isT?"open":"style"}">${isT?"افتح":"طبّق"}</button>
    ${isT?"":`<button class="ds-btn" data-del="${r.id}">حذف</button>`}
   </div>`;
  };
  el.innerHTML=(tpl.length?tpl.map(row).join(""):'<div style="font-size:11px">مفيش قوالب بعد — هتتزرع مع أول فتح.</div>')
   +(sty.length?'<label class="ds-lab" style="margin-top:6px">ستايلاتي</label>'+sty.map(row).join(""):"");
  el.querySelectorAll("[data-tpl]").forEach(b=>b.onclick=async()=>{
   try{
    if(b.dataset.act==="open"){await open(b.dataset.tpl);try{toast("اتفتح القالب كمشروع جديد")}catch(e){}}
    else{await applyStyle(b.dataset.tpl);try{toast("اتطبق الستايل")}catch(e){}}
    try{if(PS().openPanel)PS().openPanel()}catch(e){}
   }catch(e){try{toast(e.message||"فشل الفتح")}catch(_){}}
  });
  el.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{
   if(!confirm("حذف الستايل؟"))return;
   await PS().del("projects",b.dataset.del);
   try{PS().openPanel()}catch(e){}
  });
 }

 window.TPLSTORE={seed:seed,ensure:ensure,migrate:migrate,open:open,saveMine:saveMine,saveStyle:saveStyle,
  applyStyle:applyStyle,listTemplates:listTemplates,listStyles:listStyles,decorate:decorate,projectJSON:projectJSON,recId:recId};
})();
