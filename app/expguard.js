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
