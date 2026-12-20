/* expsafe.js — شبكة أمان للتصدير: مفيش تعليق صامت.
   ١) لو تجهيز ملف الحفظ (OPFS/File System Access) علّق أو فشل، بنكمل بتنزيل عادي بعد مهلة.
   ٢) سجل تصدير ظاهر بالعربي خطوة بخطوة + زرار «نسخ تقرير التصدير». */
(function(){
 if(window.__EXPSAFE)return; window.__EXPSAFE=1;
 const LOG=[];
 function push(msg,kind){
  try{ LOG.push({t:+(performance.now()/1000).toFixed(1),msg:String(msg),kind:kind||'info'}); if(LOG.length>300)LOG.shift() }catch(e){}
  try{ paint() }catch(e){}
 }
 window.EXPLOG=LOG; window.EXPLOGPUSH=push;

 /* ١) مهلة + إلغاء حقيقي + قفل يمنع مسارين على نفس الملف */
 function wrapDisk(){
  if(typeof window.exDiskTarget!=="function"||window.exDiskTarget.__safe)return false;
  const raw=window.exDiskTarget;
  let busy=false;
  const safe=async function(ext){
   if(busy){ push("مسار حفظ تاني شغال — مش هنفتح واحد جديد",'warn'); return null }
   busy=true;
   const ac=(typeof AbortController!=="undefined")?new AbortController():null;
   let timedOut=false;
   const t0=performance.now();
   const p=(async()=>{ try{ return await raw.call(this,ext,ac&&ac.signal) }catch(e){ push("تجهيز الحفظ فشل: "+String(e&&e.message||e),'err'); return null } })();
   const timer=setTimeout(()=>{timedOut=true; try{ac&&ac.abort()}catch(e){}},6000);
   try{
    const r=await Promise.race([p,new Promise(res=>{ const w=setInterval(()=>{ if(timedOut){clearInterval(w);res('__timeout__')} },80) })]);
    if(r==='__timeout__'){
     push("تجهيز ملف الحفظ علّق — اتلغى فعليًا (AbortController) وبناكمّل بتنزيل عادي",'warn');
     try{ await p }catch(e){}
     return null;
    }
    if(r) push("ملف الحفظ جاهز ("+Math.round(performance.now()-t0)+" مللي)");
    else push("ملف الحفظ مش متاح — تنزيل عادي",'warn');
    return r;
   } finally { clearTimeout(timer); busy=false }
  };
  safe.__safe=1; window.exDiskTarget=safe; return true;
 }
 /* ٢) سجل مرئي */
 let el=null;
 function paint(){
  if(!el){
   el=document.createElement("div"); el.id="expLogBox";
   el.style.cssText="position:fixed;left:12px;bottom:12px;z-index:900;max-width:420px;max-height:36vh;overflow:auto;background:#0f1626ee;color:#dfe8f7;border:1px solid #2b3a52;border-radius:12px;padding:8px 10px;font:12px/1.6 Cairo,Tajawal,sans-serif;display:none;direction:rtl;box-shadow:0 8px 24px #0008";
   document.body.appendChild(el);
  }
  if(!LOG.length)return;
  el.style.display="block";
  el.innerHTML='<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px"><b style="flex:1">سجل التصدير</b>'
   +'<button id="expLogCopy" style="padding:2px 8px;border-radius:7px;border:1px solid #2b3a52;background:#1b2431;color:#dfe8f7;cursor:pointer">نسخ التقرير</button>'
   +'<button id="expLogHide" style="padding:2px 8px;border-radius:7px;border:1px solid #2b3a52;background:#1b2431;color:#dfe8f7;cursor:pointer">إخفاء</button></div>'
   +LOG.slice(-14).map(r=>'<div style="color:'+(r.kind==='err'?'#ff9b9b':r.kind==='warn'?'#ffd48a':'#b9c8dd')+'">'+r.t+'s — '+r.msg.replace(/[<>&]/g,'')+'</div>').join("");
  const c=el.querySelector("#expLogCopy"),h=el.querySelector("#expLogHide");
  if(c)c.onclick=()=>{ const txt=LOG.map(r=>r.t+"s\t"+r.kind+"\t"+r.msg).join("\n");
   try{ navigator.clipboard.writeText(txt); push("اتنسخ التقرير ("+LOG.length+" سطر)") }catch(e){ try{ const ta=document.createElement("textarea");ta.value=txt;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();push("اتنسخ التقرير")}catch(_){push("مش قادر أنسخ — التقرير في الكونسول",'err');console.log(txt)} } };
  if(h)h.onclick=()=>{ el.style.display="none" };
 }

 /* ٣) تسجيل مراحل التصدير الحقيقية */
 function hookStages(){
  if(typeof window.expProg!=="function"||window.expProg.__safe)return false;
  const raw=window.expProg;
  const w=function(m){ try{ push(String(m)) }catch(e){}; return raw.apply(this,arguments) };
  w.__safe=1; window.expProg=w;
  return true;
 }
 if(!hookStages()){ const t=setInterval(()=>{ if(hookStages()) clearInterval(t) },200) }
 /* تسجيل بداية/نهاية أي تصدير */
 try{
  const b=document.getElementById("bExp");
  if(b)b.addEventListener("click",()=>{ LOG.length=0; push("بداية تصدير") },true);
 }catch(e){}
 setInterval(()=>{
  const le=window.__lastExport;
  if(le&&le!==window.__seenExport){ window.__seenExport=le;
   push("نجح: "+le.frames+" فريم، "+le.secs+" ث، "+Math.round((le.bytes||0)/1024)+" ك.ب، ترميز "+le.codec,'ok') }
 },800);
})();
