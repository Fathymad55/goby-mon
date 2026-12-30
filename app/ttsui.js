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
