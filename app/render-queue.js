/* ==========================================================
   render-queue.js — طابور الرندر/التصدير
   بتحط أكتر من مهمة (WAV / إطار PNG / سلسلة إطارات PNG) وتشغّلهم
   واحد ورا التاني بحالة وتقدّم وحجم ناتج حقيقي لكل مهمة.
   ========================================================== */
const RQ={jobs:[],busy:false,el:null,stop:false,seq:0};

RQ.add=(kind,opt)=>{
 const j={id:++RQ.seq,kind,opt:opt||{},state:"queued",bytes:0,note:""};
 RQ.jobs.push(j);RQ.paint();return j;
};
RQ.wavBlob=(ab)=>{
 const ch=Math.min(2,ab.numberOfChannels),n=ab.length,bytes=n*ch*2;
 const buf=new ArrayBuffer(44+bytes),dv=new DataView(buf);
 const ws=(o,t)=>{for(let i=0;i<t.length;i++)dv.setUint8(o+i,t.charCodeAt(i))};
 const sr=ab.sampleRate;
 ws(0,"RIFF");dv.setUint32(4,36+bytes,true);ws(8,"WAVEfmt ");dv.setUint32(16,16,true);
 dv.setUint16(20,1,true);dv.setUint16(22,ch,true);dv.setUint32(24,sr,true);
 dv.setUint32(28,sr*ch*2,true);dv.setUint16(32,ch*2,true);dv.setUint16(34,16,true);
 ws(36,"data");dv.setUint32(40,bytes,true);
 const chans=[];for(let c=0;c<ch;c++)chans.push(ab.getChannelData(c));
 let o=44;
 for(let i=0;i<n;i++)for(let c=0;c<ch;c++){
  const v=Math.max(-1,Math.min(1,chans[c][i]));
  dv.setInt16(o,v<0?v*32768:v*32767,true);o+=2;
 }
 return new Blob([buf],{type:"audio/wav"});
};
RQ.frameBlob=()=>new Promise(res=>{
 try{renderNow&&renderNow();const cv=document.getElementById("cv");
  cv.toBlob(b=>res(b),"image/png");
 }catch(e){res(null)}
});
/* إطار PNG بدقة المشروع: كانفس المعاينة بمقاس S.w*S.q (المعاينة شغالة على 0.5)،
   فالإطار المصدَّر كان بيطلع بنص دقة المشروع. بنرسم الفريم تاني على كانفس بمقاس
   المشروع الكامل بنفس دالة الرسم اللي التصدير بيستخدمها (draw بمقياس 1). */
RQ.frameFullBlob=()=>new Promise(res=>{
 try{
  renderNow&&renderNow();
  const W=Math.max(2,Math.round(S.w||1)),H=Math.max(2,Math.round(S.h||1));
  if(!RQ._fullCv)RQ._fullCv=document.createElement("canvas");
  const c=RQ._fullCv;
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}
  (window.draw||draw)(c.getContext("2d"),S.t,S.w,S.h,1);
  c.toBlob(b=>res(b),"image/png");
 }catch(e){res(null)}
});
RQ.runOne=async(j)=>{
 j.state="run";
 if(j.kind==="wav"){
  const ab=await renderAudioOffline(S.dur,48000,0);
  if(!ab)throw new Error("مفيش صوت في المشروع");
  const b=RQ.wavBlob(ab);j.bytes=b.size;j.note="WAV · "+S.dur.toFixed(1)+"ث";
  if(j.opt.download!==false)await deliverBlob(b,"wav");
 }else if(j.kind==="png"){
  const t=j.opt.t!=null?j.opt.t:S.t;
  S.t=Math.max(0,Math.min(S.dur,t));req();await new Promise(r=>setTimeout(r,60));
  const b=await RQ.frameFullBlob();if(!b)throw new Error("مقدرتش أرسم الفريم");
  j.bytes=b.size;j.note="PNG عند "+S.t.toFixed(2)+"ث";
  if(j.opt.download!==false)await deliverBlob(b,"png");
 }else if(j.kind==="pngseq"){
  const n=Math.max(1,Math.min(240,j.opt.frames||24)),fps=j.opt.fps||12;
  let total=0,ok=0;
  for(let i=0;i<n;i++){
   if(RQ.stop)break;
   S.t=Math.min(S.dur,(i/fps)%Math.max(.1,S.dur));req();
   await new Promise(r=>setTimeout(r,40));
   const b=await RQ.frameFullBlob();
   if(b){total+=b.size;ok++}
   j.bytes=total;j.note="إطارات "+ok+"/"+n;
   RQ.paint();
  }
  j.note="سلسلة "+ok+" إطار PNG · "+(total/1048576).toFixed(2)+" ميجا";
 }else throw new Error("نوع غير معروف");
 j.state="done";
 return j;
};
RQ.run=async()=>{
 if(RQ.busy)return;RQ.busy=true;RQ.stop=false;RQ.paint();
 try{
  for(const j of RQ.jobs){
   if(RQ.stop){j.state="canceled";continue}
   if(j.state!=="queued")continue;
   try{await RQ.runOne(j)}catch(e){j.state="error";j.note=String(e&&e.message||e)}
   RQ.paint();
  }
 }finally{RQ.busy=false;RQ.paint()}
};
RQ.paint=()=>{
 const el=RQ.el;if(!el)return;
 const box=el.querySelector("#rqList");if(!box)return;
 const names={wav:"صوت WAV",png:"إطار PNG",pngseq:"سلسلة إطارات"};
 box.innerHTML=RQ.jobs.map(j=>`<div class="rqrow" data-id="${j.id}" style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--ln);font-size:11.5px">
  <span style="flex:1">${names[j.kind]||j.kind} <b style="color:var(--mu);font-weight:600">${j.note||""}</b></span>
  <span style="min-width:78px;text-align:left;direction:ltr;color:${j.state==="done"?"#3fd9b4":j.state==="error"?"#ff5d8f":"var(--mu)"}">${j.state==="done"?(j.bytes/1024).toFixed(0)+" KB":j.state}</span>
 </div>`).join("")||'<p class="ds-note" style="margin:6px 0">الطابور فاضي — ضيف مهمة من فوق.</p>';
 const b=el.querySelector("#rqRun");if(b)b.textContent=RQ.busy?"شغال…":(RQ.jobs.some(j=>j.state==="queued")?"تشغيل الطابور":"تشغيل");
};
RQ.open=()=>{
 if(RQ.el&&RQ.el.style.display!=="none"){RQ.el.style.display="none";return}
 if(!RQ.el){
  const el=document.createElement("div");el.id="rqPanel";
  el.style.cssText="position:fixed;z-index:70;inset-inline-end:12px;top:70px;width:min(330px,92vw);max-height:60vh;overflow:auto;padding:10px;background:var(--p1);border:1px solid var(--ln);border-radius:10px;direction:rtl;font-size:12px;color:var(--tx);box-shadow:0 12px 40px #0008";
  el.innerHTML=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
    <b style="flex:1">طابور التصدير</b>
    <button class="ds-btn gh" id="rqX" style="flex:0 0 auto;padding:2px 8px">اقفل</button></div>
   <div class="ds-acts" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
    <button class="ds-btn" data-add="wav">+ WAV</button>
    <button class="ds-btn" data-add="png">+ إطار PNG</button>
    <button class="ds-btn" data-add="pngseq">+ سلسلة إطارات</button>
   </div>
   <div id="rqList"></div>
   <div class="ds-acts" style="margin-top:8px;display:flex;gap:6px">
    <button class="ds-btn pri" id="rqRun">تشغيل</button>
    <button class="ds-btn gh" id="rqStop">إيقاف</button>
    <button class="ds-btn gh" id="rqClear">تفضية</button>
   </div>
   <p class="ds-note">كل مهمة بتتحفظ لوحدها، والحجم المعروض هو حجم الملف الحقيقي.</p>`;
  document.body.appendChild(el);RQ.el=el;
  el.querySelector("#rqX").onclick=()=>el.style.display="none";
  el.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{
   const k=b.dataset.add;
   if(k==="pngseq")RQ.add("pngseq",{frames:24,fps:12});else RQ.add(k,{});
  });
  el.querySelector("#rqRun").onclick=()=>RQ.run();
  el.querySelector("#rqStop").onclick=()=>{RQ.stop=true};
  el.querySelector("#rqClear").onclick=()=>{RQ.jobs=RQ.jobs.filter(j=>j.state==="run");RQ.paint()};
 }
 RQ.el.style.display="";RQ.paint();
};
try{
 const mount=()=>{
  const ctl=document.getElementById("ctl")||document.getElementById("tlbar");
  if(!ctl||document.getElementById("rqBtn"))return;
  const b=document.createElement("button");b.id="rqBtn";b.className="ds-btn gh";b.title="طابور التصدير";
  b.textContent="الطابور";b.style.cssText="flex:none;font-size:11px;padding:2px 8px";
  b.onclick=()=>RQ.open();ctl.appendChild(b);
 };
 addEventListener("load",()=>setTimeout(mount,1500));setTimeout(mount,2200);
}catch(e){}
try{window.RQ=RQ}catch(e){}
try{if(window.MODS)MODS.register("rq",{label:"طابور التصدير",wake:()=>RQ.open()})}catch(e){}
