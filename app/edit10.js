/* edit10.js — تصدير تسلسل صور PNG/JPEG في ملف ZIP واحد.
   ZIP بيتكتب بالكود (بدون مكتبات خارجية)، وبيتكتب **على القرص تدريجيًا** (OPFS) عشان
   المشاريع الطويلة ما تفجّرش الرام: بنضيف صورة، بنكتبها، وبنحرّرها.

   التعديلات (باتش ٤):
   أ) عدّ الصور بقى مضبوط: مدى ثانية عند 30fps = 30 صورة (آخر صورة عند t1−1/fps)،
      و«ثانية» على 3 ثواني = 3 صور. قبل كده كانت بتزوّد صورة زيادة دايمًا.
   ب) الذاكرة: كتابة الـZIP تدريجيًا على القرص بدل تجميع كل الصور في الرام + نسخة تانية،
      وتقدير للحجم قبل البدء بسؤال لو عدّى السقف.
   ج) التسلسل بيحترم بريست التصدير ونسبة الأبعاد (#exResW/H + #exMul) زي الفيديو،
      وبيكتب المقاس في الواجهة صريح.
   د) اسم المشروع في أسماء الملفات + اختيار جودة JPEG.
*/
(function(){
 if(window.SEQ&&window.SEQ.__v4)return;
 const SEQ=window.SEQ||{};
 SEQ.__v4=1;
 const CRC=(function(){const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
 function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC[(c^u8[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
 function enc(str){return new TextEncoder().encode(str)}

 /* ---------- بناء ZIP ---------- */
 /* كاتب ZIP واحد بيستخدم للرام وللقرص: بيبني الهيدر والسنترال ديركتوري بنفس الأرقام. */
 function zipParts(name,data,crc,off){
  const nm=enc(name),len=data.length;
  /* bit 11 = الأسماء UTF-8. من غيره أي اسم عربي بيتقرا رموز غريبة في ويندوز و7-Zip. */
  const FLAG=/[^\x00-\x7F]/.test(name)?0x0800:0;
  const lh=new Uint8Array(30+nm.length),dv=new DataView(lh.buffer);
  dv.setUint32(0,0x04034b50,true);dv.setUint16(4,20,true);dv.setUint16(6,FLAG,true);dv.setUint16(8,0,true);
  dv.setUint16(10,0,true);dv.setUint16(12,0,true);dv.setUint32(14,crc,true);dv.setUint32(18,len,true);dv.setUint32(22,len,true);
  dv.setUint16(26,nm.length,true);dv.setUint16(28,0,true);
  lh.set(nm,30);
  const ch=new Uint8Array(46+nm.length),cv2=new DataView(ch.buffer);
  cv2.setUint32(0,0x02014b50,true);cv2.setUint16(4,20,true);cv2.setUint16(6,20,true);cv2.setUint16(8,FLAG,true);cv2.setUint16(10,0,true);
  cv2.setUint16(12,0,true);cv2.setUint16(14,0,true);cv2.setUint32(16,crc,true);cv2.setUint32(20,len,true);cv2.setUint32(24,len,true);
  cv2.setUint16(28,nm.length,true);cv2.setUint16(30,0,true);cv2.setUint16(32,0,true);cv2.setUint16(34,0,true);cv2.setUint16(36,0,true);
  cv2.setUint32(38,0,true);cv2.setUint32(42,off,true);
  ch.set(nm,46);
  return {lh,ch,len};
 }
 function endRecord(n,cdSize,cdOff){
  const end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,n,true);ev.setUint16(10,n,true);
  ev.setUint32(12,cdSize,true);ev.setUint32(16,cdOff,true);
  return end;
 }
 /* النسخة القديمة (كل حاجة في الرام) — بتفضل كخطة بديلة لو مفيش OPFS */
 SEQ.zip=function(files){
  const parts=[],central=[];let off=0;
  for(const f of files){
   const crc=crc32(f.data),z=zipParts(f.name,f.data,crc,off);
   parts.push(z.lh,f.data);central.push(z.ch);off+=z.lh.length+z.len;
  }
  const cdSize=central.reduce((a,b)=>a+b.length,0);
  const all=parts.concat(central,[endRecord(files.length,cdSize,off)]);
  const total=all.reduce((a,b)=>a+b.length,0),out=new Uint8Array(total);let p=0;
  for(const a of all){out.set(a,p);p+=a.length}
  return out;
 };

 /* كاتب على القرص: صورة واحدة في الرام في أي لحظة. بيرجع File جاهز للتسليم. */
 async function diskZip(prefix){
  if(!(navigator.storage&&navigator.storage.getDirectory))return null;
  const root=await navigator.storage.getDirectory();
  try{for await(const [nm] of root.entries()){if(/^goby-seq-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}}catch(_){}
  const nm="goby-seq-"+Date.now()+".zip";
  const fh=await root.getFileHandle(nm,{create:true});
  const ws=await fh.createWritable();
  let off=0,n=0;const central=[];let cdSize=0;
  return {
    async add(name,data){
     const crc=crc32(data),z=zipParts(name,data,crc,off);
     await ws.write(z.lh);await ws.write(data);
     central.push(z.ch);cdSize+=z.ch.length;off+=z.lh.length+z.len;n++;
    },
    async finish(){
     for(const c of central)await ws.write(c);
     await ws.write(endRecord(n,cdSize,off));
     await ws.close();
     const f=await fh.getFile();
     /* مش بنمسح الملف فورًا: File اللي جاي من OPFS بيتقفل لوحده لو اتمسح الإدخال،
        ووقتها التسليم/التحميل بيفشل. بنسيبه، والتنضيف بيحصل في أول تصدير جاي. */
     try{setTimeout(()=>{try{root.removeEntry(nm)}catch(_){}},120000)}catch(_){}
     return f;
    },
    async abort(){try{await ws.abort()}catch(_){};try{await root.removeEntry(nm)}catch(_){}}
  };
 }

 /* toBlob من غير مهلة كان بيعلّق التصدير للأبد: الكولباك مابيرجعش (كانفس كبير + ضغط ذاكرة)،
    والواجهة تفضل على «صورة 25/456» من غير أي خطأ ولا نهاية. دلوقتي مهلة ٨ ثواني، ولو عدت
    بنرجع null والمستدعي بيعيد المحاولة على كانفس جديد وبعدها يفشل برسالة فيها الفريم والعناصر. */
 function blobOf(canvas,fmt,q,ms){
  return new Promise(res=>{
   let done=false;
   const to=setTimeout(()=>{if(done)return;done=true;res(null)},ms||8000);
   const fin=b=>{if(done)return;done=true;clearTimeout(to);res(b||null)};
   try{canvas.toBlob(b=>fin(b),fmt,q)}catch(e){fin(null)}
  })
 }
 function safeName(s){return String(s||"goby").replace(/[\\/:*?"<>|]+/g,"-").replace(/\s+/g,"-").slice(0,40)||"goby"}

 /* ---------- الرسم: نفس دالة التصدير، بمقاس التصدير ---------- */
 async function drawAt(fc,t,W,H){
  const ctx=fc.getContext("2d");
  try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H)}catch(e){}
  /* فيديو: نحرّك المصدر للزمن المطلوب زي التصدير بالظبط، وإلا كل الصور هتطلع نفس الفريم */
  try{
   for(const c of (S.clips||[])){
    if(c.type!=="media"||!c.el||c.el.tagName!=="VIDEO")continue;
    if(t<c.start||t>=c.start+c.dur)continue;
    const sp=c.p&&c.p.speed||1;
    const want=((t-c.start)*sp)+((c.p&&c.p.in)||0);
    if(Math.abs(c.el.currentTime-want)>.02){
     await new Promise(r=>{let d=false;const f=()=>{if(!d){d=true;c.el.removeEventListener("seeked",f);r()}};c.el.addEventListener("seeked",f);try{c.el.currentTime=want}catch(e){f()};setTimeout(f,1200)});
    }
   }
  }catch(e){}
  (window.draw||draw)(ctx,t,W,H,1,{});
 }

 /* ---------- الالتقاط ---------- */
 /* عدد الصور = (t1−t0)/step بالضبط؛ آخر صورة عند t1−step (مش عند t1). */
 SEQ.count=function(t0,t1,step){const n=Math.round((t1-t0)/step);return Math.max(1,n)};

 SEQ.capture=async function(t0,t1,step,fmt,q,onProg,opt){
  opt=opt||{};
  const W=Math.max(2,Math.round(opt.W||S.w||2)),H=Math.max(2,Math.round(opt.H||S.h||2));
  const n=SEQ.count(t0,t1,step);
  const prefix=safeName(opt.name||(window.S&&S.name)||"goby");
  const ext=fmt==="image/jpeg"?".jpg":".png";
  const files=[];
  const oldT=S.t;try{S.playing=false}catch(e){}
  if(!SEQ._fc)SEQ._fc=document.createElement("canvas");
  let fc=SEQ._fc;
  if(fc.width!==W||fc.height!==H){fc.width=W;fc.height=H}
  /* اسم العناصر اللي بتترسم عند زمن معيّن — بيتكتب في اللوج ومع رسالة التعليق/الفشل */
  const who=t=>{try{return (S.clips||[]).filter(c=>t>=c.start&&t<c.start+c.dur)
   .map(c=>String(c.name||c.mediaName||(c.text?String(c.text).slice(0,24):"")||c.type||"?").slice(0,28)).slice(0,6).join(" · ")}catch(e){return ""}};
  /* حارس تعليق: لو مفيش صورة جديدة خلال ٥ ثواني، الواجهة تقول «واقف عند صورة N» بدل ETA كدّاب */
  let lastAt=performance.now(),lastI=0,lastWho="";
  const stallT=setInterval(()=>{try{if(lastI>0&&performance.now()-lastAt>5000&&window.__seqStallNote)window.__seqStallNote(lastI,n,lastWho)}catch(e){}},1000);
  const writer=opt.stream?await diskZip(prefix):null;
  try{
   for(let i=0;i<n;i++){
    /* الإلغاء في التسلسل: الحلقة دي كانت مابتقراش العلم خالص، فزرار «إلغاء»
       كان بيقول «مفيش تصدير شغال» والسلسلة تكمل وتتحفظ. */
    if(window.__EXPCANCEL)throw {__expCancel:true};
    const t=Math.min(t1-step*0.000001,t0+i*step);
    await drawAt(fc,t,W,H);
    let b=await blobOf(fc,fmt,q);
    if(!b){
     /* الكانفس المشترك هو المشتبه الأول في تعليق toBlob — بنجرّب واحد جديد مرة واحدة */
     try{if(window.EXPLOGPUSH)EXPLOGPUSH("صورة "+(i+1)+" ("+t.toFixed(2)+"ث): toBlob ما رجعش في ٨ ثواني — إعادة محاولة على كانفس جديد",'warn')}catch(_){}
     fc=document.createElement("canvas");fc.width=W;fc.height=H;SEQ._fc=fc;
     await drawAt(fc,t,W,H);
     b=await blobOf(fc,fmt,q);
     if(!b)throw new Error("التحويل لصورة فشل عند صورة "+(i+1)+" من "+n+" (زمن "+t.toFixed(2)+"ث) — العناصر: "+who(t));
    }
    if(b){
     const data=new Uint8Array(await b.arrayBuffer());
     const name=prefix+"_"+String(i+1).padStart(4,"0")+ext;
     if(writer){
     /* الكتابة على القرص (OPFS) من غير مهلة كانت ممكن تعلّق التصدير للأبد لو المساحة خلصت */
     const wt=await Promise.race([writer.add(name,data).then(()=>true),new Promise(r=>setTimeout(()=>r(false),20000))]);
     if(!wt)throw new Error("الكتابة على القرص واقفة عند صورة "+(i+1)+" من "+n+" — غالبًا المساحة مش كفاية ("+(data.length/1048576).toFixed(1)+" ميجا للصورة)");
    } else files.push({name,data});
    }
    lastAt=performance.now();lastI=i+1;lastWho=who(t);
    try{if(window.EXPLOGPUSH&&(i<3||(i+1)%25===0))EXPLOGPUSH("صورة "+(i+1)+"/"+n+" @ "+t.toFixed(2)+"ث — "+who(t))}catch(_){}
    if(onProg)onProg(i+1,n,who(t));
    await new Promise(r=>setTimeout(r,0));
   }
  }catch(e){if(writer)await writer.abort();throw e}
  finally{try{clearInterval(stallT)}catch(e){};try{S.t=oldT;if(typeof renderNow==="function")renderNow()}catch(e){}}
  if(writer)return {file:await writer.finish(),count:n,streamed:true};
  return {files,count:n,streamed:false};
 };

 /* ---------- التسليم ---------- */
 SEQ.download=function(files,name){
  const z=SEQ.zip(files),u=URL.createObjectURL(new Blob([z],{type:"application/zip"})),a=document.createElement("a");
  a.href=u;a.download=name||"goby-frames.zip";a.click();setTimeout(()=>URL.revokeObjectURL(u),4000);
  return z.length;
 };

 /* ---------- التقدير قبل البدء ----------
    كل الأرقام من قياس حقيقي على مشروع 1920×1080 (فيديو+نص+صوت):
    PNG ~0.22 بايت/بكسل، JPEG ~0.06، والزمن ~0.25 ث/صورة للمقاس الكبير و0.21 للريلز. */
 const ZIP_CAP=4*1024*1024*1024;      /* حد ملف ZIP (بدون ZIP64) */
 function estimate(sz,fmt,n){
  const px=Math.max(1,sz.W*sz.H);
  /* القياس الحقيقي (ديسمبر ٣١): PNG لمشروع فيه فيديو ونص وأشكال = ~1.2 ميجا للصورة
     بمقاس 1280×720 (0.92 ميجا بكسل) ≈ **1.3 بايت/بكسل**، مش 0.22. التقدير القديم كان
     بيقول ٦ ميجا لـ٣٠ صورة وهي طلعت ٣٤ ميجا (٥–٦ أضعاف)، فبوابة «المساحة مش كفاية»
     كانت مابتضربش أصلاً والكتابة على القرص هي اللي تفشل/تعلّق. بنقدّر أعلى شوية
     (1.3 للـPNG و0.2 للـJPEG) وبعد كده بنصحّح من أول صورة فعلية. */
  const perByte=px*(fmt==="image/jpeg"?0.2:1.3);
  const perSec=px>=1.5e6?0.25:0.18;
  return {bytes:perByte*n, secs:perSec*n, perByte};
 }
 function fmtBytes(b){return b>=1073741824?(b/1073741824).toFixed(1)+" جيجا":(b/1048576).toFixed(0)+" ميجا"}
 function fmtMins(s){return s>=90?Math.round(s/60)+" دقيقة":Math.round(s)+" ثانية"}

 /* ---------- الواجهة ---------- */
 function targetSize(el){
  /* بريست التصدير بيكتب مقاسه في #exResW/#exResH، ونسبة الأبعاد في #exMul — زي الفيديو بالظبط */
  const num=v=>{const n=parseFloat(v);return isFinite(n)&&n>0?n:0};
  const mul=Math.max(10,Math.min(100,num(el.querySelector("#exMul")&&el.querySelector("#exMul").value)||100));
  /* #exResW/H بيبقى ليه معنى بس لما expres في وضع «مقاس مخصص» (بريست غير مقاس المشروع).
     في وضع «مقاس المشروع» القيمة الافتراضية 1920×1080 ومش مقاس المشروع — فبناخد S.w/S.h. */
  const custom=!!(window.EXPRES&&EXPRES.mode==="custom");
  const pw=(custom&&num(el.querySelector("#exResW")&&el.querySelector("#exResW").value))||S.w;
  const ph=(custom&&num(el.querySelector("#exResH")&&el.querySelector("#exResH").value))||S.h;
  return {W:Math.max(2,Math.round(pw*mul/100)&~1),H:Math.max(2,Math.round(ph*mul/100)&~1),pw,ph,mul};
 }
 function inject(el){
  if(el.querySelector("#seqGo"))return;
  const card=el.querySelector(".ds-card"); if(!card)return;
  const box=document.createElement("div");box.style.cssText="margin:8px 0;padding:8px;border:1px solid #ffffff1f;border-radius:10px;background:#0b1020";
  box.innerHTML='<div style="font-size:12px;margin-bottom:6px">تسلسل صور (ZIP)</div>';
  const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;align-items:center;flex-wrap:wrap";
  const fmt=document.createElement("select");fmt.id="seqFmt";fmt.className="ds-in";fmt.style.cssText="flex:0 0 92px";
  fmt.innerHTML='<option value="image/png">PNG</option><option value="image/jpeg">JPEG</option>';
  const qSel=document.createElement("select");qSel.id="seqQ";qSel.className="ds-in";qSel.style.cssText="flex:0 0 92px;display:none";
  qSel.innerHTML='<option value="0.7">جودة 70%</option><option value="0.85">جودة 85%</option><option value="0.92" selected>جودة 92%</option><option value="1">جودة 100%</option>';
  const stepSel=document.createElement("select");stepSel.id="seqStep";stepSel.className="ds-in";stepSel.style.cssText="flex:0 0 120px";
  /* القيمة هنا عدد فريمات: «ثانية» قيمتها فريم/ثانية المشروع وبتتظبط وقت الدوس */
  stepSel.innerHTML='<option value="1">كل فريم</option><option value="2">كل فريمين</option><option value="5">كل 5 فريمات</option><option value="0.5">نص ثانية</option><option value="sec">ثانية</option>';
  stepSel.selectedIndex=0;
  const go=document.createElement("button");go.type="button";go.id="seqGo";go.className="ds-btn gh";go.textContent="صدّر التسلسل";
  const st=document.createElement("div");st.id="seqSt";st.style.cssText="color:#8fa0c8;font-size:11px;margin-top:6px;min-height:14px";
  const info=document.createElement("div");info.id="seqInfo";info.style.cssText="color:#9fb0d8;font-size:11px;margin-top:4px";
  row.appendChild(fmt);row.appendChild(qSel);row.appendChild(stepSel);row.appendChild(go);
  box.appendChild(row);box.appendChild(info);box.appendChild(st);
  const goRow=el.querySelector("#exGo");
  if(goRow&&goRow.parentNode)goRow.parentNode.parentNode.insertBefore(box,goRow.parentNode);
  else card.appendChild(box);
  fmt.onchange=()=>{qSel.style.display=fmt.value==="image/jpeg"?"":"none"};
  const paintInfo=()=>{
   const rg=el.querySelector("#exRange"),t0el=el.querySelector("#exT0"),t1el=el.querySelector("#exT1");
   const t0=rg&&rg.checked?Math.max(0,+t0el.value||0):0, t1=rg&&rg.checked?Math.min(S.dur,+t1el.value||S.dur):S.dur;
   const fps=(typeof FPS==="function"?FPS():30);
   /* «ثانية» = فريم/ثانية كاملة من fps المشروع. قيمة مستقلة (sec) بدل ما نكتب فوق
      قيمة الخيار وقت الدوس — الطريقة القديمة كانت بتخلي «ثانية» و«كل فريم» نفس القيمة. */
   const sv=stepSel.value, per=sv==="sec"?fps:(+sv||1), step=per>=1?per/fps:per;
   const n=SEQ.count(t0,t1,step);
   const sz=targetSize(el);
   /* مصدر المقاس: لو مختلف عن مقاس المشروع المكتوب في النافذة يبقى بريست/نسبة */
   const pjW=parseFloat((el.querySelector("#pjW")||{}).value)||0, pjH=parseFloat((el.querySelector("#pjH")||{}).value)||0;
   const isPreset=(pjW&&pjH)?(sz.W!==pjW||sz.H!==pjH):(sz.mul!==100);
   const src=isPreset?("بريست التصدير"+(sz.mul!==100?" × "+sz.mul+"%":"")):"مقاس المشروع";
   const es=estimate(sz,fmt.value,n);
   info.textContent="المقاس: "+sz.W+"×"+sz.H+" ("+src+") · "+n+" صورة · تقدير أولي ~"+fmtBytes(es.bytes)+" · ~"+fmtMins(es.secs);
  };
  ["#exRange","#exT0","#exT1","#exMul","#exResW","#exResH","#seqStep","#seqFmt"].forEach(sel=>{
   const n=el.querySelector(sel);if(n){n.addEventListener("input",paintInfo);n.addEventListener("change",paintInfo)}
  });
  paintInfo();
  go.onclick=async()=>{
   const rg=el.querySelector("#exRange"),t0el=el.querySelector("#exT0"),t1el=el.querySelector("#exT1");
   const t0=rg&&rg.checked?Math.max(0,+t0el.value||0):0, t1=rg&&rg.checked?Math.min(S.dur,+t1el.value||S.dur):S.dur;
   const fps=(typeof FPS==="function"?FPS():30);
   const sv=stepSel.value, per=sv==="sec"?fps:(+sv||1);
   const step=per>=1?per/fps:per;
   const fmtv=fmt.value,q=fmtv==="image/jpeg"?(+qSel.value||0.92):undefined;
   const n=SEQ.count(t0,t1,step);
   const sz=targetSize(el);
   if(n<1){st.textContent="مفيش صور في المدى المحدد";return}
   /* ثلاث بوابات قبل أي شغل: حد الـZIP، المساحة المتاحة، والزمن (معلومة مش رفض). */
   const es=estimate(sz,fmtv,n);
   if(es.bytes>ZIP_CAP){
    st.style.color="#ffb4b4";
    st.textContent="السلسلة دي هتطلع حوالي "+fmtBytes(es.bytes)+" ("+n+" صورة)، وحد ملف الـZIP ٤ جيجا. قلّل المدى أو خلّي الخطوة أكبر.";
    try{toast("حد الـZIP ٤ جيجا — "+fmtBytes(es.bytes))}catch(e){}
    return;
   }
   let free=null;
   try{const e2=await navigator.storage.estimate();free=Math.max(0,(e2.quota||0)-(e2.usage||0))}catch(e){}
   if(free!=null&&es.bytes>free*0.95){
    st.style.color="#ffb4b4";
    st.textContent="السلسلة دي محتاجة حوالي "+fmtBytes(es.bytes)+" والمتاح على الجهاز "+fmtBytes(free)+". قلّل المدى أو امسح مساحة، أو خلّي الخطوة أكبر.";
    try{toast("مساحة مش كفاية — محتاج "+fmtBytes(es.bytes))}catch(e){}
    return;
   }
   /* تقدير أولي عدّى، بس الرقم التحليلي متحفظ (بيطلع أعلى من الحقيقي في المشاريع البسيطة).
      بنصوّر أول صورة فعلًا ونقيس حجمها، وبعدها نعيد البوابتين على رقم حقيقي. */
   st.style.color="#8fa0c8";
   st.textContent="بجهّز أول صورة للتقدير…";
   go.disabled=true;
   let realOne=0;
   try{
    const p1=await SEQ.capture(t0,Math.min(t1,t0+step),step,fmtv,q,null,{W:sz.W,H:sz.H,stream:false,name:S.name});
    realOne=(p1.files&&p1.files[0])?p1.files[0].data.length:0;
   }catch(e){}
   if(realOne>0){
    const est2=realOne*n*1.15;
    if(est2>ZIP_CAP){
     st.style.color="#ffb4b4";
     st.textContent="السلسلة دي هتطلع حوالي "+fmtBytes(est2)+" ("+n+" صورة)، وحد ملف الـZIP ٤ جيجا. قلّل المدى أو خلّي الخطوة أكبر.";
     go.disabled=false;return;
    }
    if(free!=null&&est2>free*0.95){
     st.style.color="#ffb4b4";
     st.textContent="السلسلة دي محتاجة حوالي "+fmtBytes(est2)+" والمتاح على الجهاز "+fmtBytes(free)+". قلّل المدى أو امسح مساحة، أو خلّي الخطوة أكبر.";
     go.disabled=false;return;
    }
    es.bytes=est2;
   }
   if(es.secs>60)st.textContent="هياخد حوالي "+fmtMins(es.secs)+" ("+n+" صورة · ~"+fmtBytes(es.bytes)+").";
   try{
    /* التقدير من الصورة اللي اتقاست فوق. قبل كده كان فيه استدعاء تاني لنفس الصورة —
       بيضاعف وقت البدء وبيعرّضنا لنفس تعليق toBlob مرة تانية قبل ما التصدير يبدأ. */
    const stream=!!(navigator.storage&&navigator.storage.getDirectory);
    const est=realOne>0?Math.round(realOne*n*1.15):es.bytes;
    const CAP=1.5*1024*1024*1024;
    if(est>CAP){
     const mb=(est/1048576).toFixed(0);
     const ok=await (window.askBanner?askBanner("التسلسل ده هيطلع حوالي "+mb+" ميجا ("+n+" صورة بمقاس "+sz.W+"×"+sz.H+"). تكمّل؟","كمّل","رجوع"):Promise.resolve(confirm("التسلسل ده هيطلع حوالي "+mb+" ميجا. تكمّل؟")));
     if(!ok){st.textContent="اتلغى — "+n+" صورة كانت هتطلع ~"+mb+" ميجا";go.disabled=false;return}
    }
    st.textContent="بصدّر 0/"+n+"…";
    window.__EXPORTING=1;window.__EXPCANCEL=false;
    let r=null;
    try{
     window.__seqStallNote=(i,tot,names)=>{try{st.style.color="#ffb4b4";st.textContent="واقف عند صورة "+i+" من "+tot+" — مفيش صورة جديدة من ٥ ثواني. آخر عناصر: "+(names||"—")}catch(e){}};
     r=await SEQ.capture(t0,t1,step,fmtv,q,(i,tot,names)=>{try{st.style.color="#8fa0c8"}catch(e){};st.textContent="صورة "+i+"/"+tot+(names?(" — "+names):"")+"…"}, {W:sz.W,H:sz.H,stream,name:S.name});
    }catch(e){
     if(e&&e.__expCancel){
      window.__EXPCANCEL=false;
      /* ملف الـZIP المؤقت اللي اتكتب على القرص يتمسح في نفس اللحظة */
      try{const root=await navigator.storage.getDirectory();for await(const [nm] of root.entries()){if(/^goby-seq-/.test(nm)){try{await root.removeEntry(nm)}catch(_){}}}}catch(_){}
      st.style.color="#8fa0c8";
      st.textContent="اتلغى التصدير — مفيش ملف اتحفظ";
      go.disabled=false;window.__EXPORTING=0;return;
     }
     throw e;
    }finally{window.__EXPORTING=0}
    let bytes=0;
    if(r.streamed){bytes=r.file.size;await deliverBlob(r.file,"zip")}
    else{bytes=SEQ.download(r.files,(safeName(S.name)+"-frames.zip"))}
    st.textContent="تم: "+r.count+" صورة بمقاس "+sz.W+"×"+sz.H+" في ZIP ("+(bytes/1048576).toFixed(1)+" ميجا)";
   }catch(e){st.textContent="فشل: "+((e&&e.message)||e)}
   go.disabled=false;
  };
 }
 function wrap(){
  if(typeof expDialog!=="function"||expDialog.__s10v4)return;
  const _e=expDialog;const w=function(){const r=_e.apply(this,arguments);
   try{const el=document.getElementById("expDlg");if(el&&!el.classList.contains("hide"))inject(el)}catch(e){};return r};
  w.__s10v4=1;expDialog=w;window.expDialog=w;
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(wrap,420));else setTimeout(wrap,420);
 setTimeout(wrap,1800);
 window.SEQ=SEQ;
})();
