/* ==========================================================
   voice.js — موديول الصوت (تعليق + كلون) كعميل رفيع
   محرّكان:
   1) gemini: مفتاح المستخدم المجاني (نفس تبويب التعليق القديم) — بدون أي حساب جديد.
   2) http: أي محرك TTS/كلون خارجي بيطابق الـ API البسيط (/health /voices /clone /tts).
   المحرر مايشيلش أوزان موديلات ولا كود غير تجاري: بيبعت نص ويستقبل WAV.
   إعدادات المحرك بتتحفظ على الجهاز وبتتصدّر/تتستورد كملف JSON.
   ========================================================== */
(function(){
 if(window.VOICE)return;
 const SK="goby.voice.settings";
 const DEF={engine:"gemini",url:"http://127.0.0.1:8765",key:"",voice:"",style:"اقرأ بالعامية المصرية بنبرة وثائقية واضحة",duck:true,duckLevel:0.3};
 const load=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(SK)||"{}"))}catch(e){return Object.assign({},DEF)}};
 const save=s=>{try{localStorage.setItem(SK,JSON.stringify(s))}catch(e){}};
 const base=s=>(s.url||"").trim().replace(/\/+$/,"");
 const auth=s=>s.key?{Authorization:"Bearer "+s.key}:{};
 /* رسالة واضحة لو المتصفح منع محرك محلي http من صفحة https */
 function why(e){
  const m=String(e&&e.message||e),s=load();
  if(location.protocol==="https:"&&/^http:\/\//i.test(base(s)))
   return "المتصفح بيمنع الاتصال بمحرك محلي http من صفحة https. افتح المحرر من نسخة الويندوز، أو حط عنوان محرك https. ("+m+")";
  if(/Failed to fetch/i.test(m))
   return "المحرك مش راد: اتأكد إنه شغال على "+base(s)+" وإن الـ CORS مفتوح. ("+m+")";
  return m;
 }

 /* ---------- WAV: ترميز 16-bit PCM من AudioBuffer ---------- */
 function toWav(buf){
  const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate;
  const data=new DataView(new ArrayBuffer(44+n*2));
  const ws=(o,t)=>{for(let i=0;i<t.length;i++)data.setUint8(o+i,t.charCodeAt(i))};
  ws(0,"RIFF");data.setUint32(4,36+n*2,true);ws(8,"WAVE");ws(12,"fmt ");
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
  data.setUint32(24,sr,true);data.setUint32(28,sr*2,true);data.setUint16(32,2,true);data.setUint16(34,16,true);
  ws(36,"data");data.setUint32(40,n*2,true);
  const c0=buf.getChannelData(0),c1=ch>1?buf.getChannelData(1):null;
  for(let i=0;i<n;i++){const v=((c0[i]+(c1?c1[i]:0))/2)*32767;data.setInt16(44+i*2,Math.max(-32768,Math.min(32767,v)),true)}
  return new Uint8Array(data.buffer);
 }
 const b64=u=>{let s="";for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};

 /* ---------- HTTP client ---------- */
 async function jget(path){
  const s=load(),r=await fetch(base(s)+path,{headers:auth(s)});
  const t=await r.text();let j={};try{j=JSON.parse(t)}catch(e){}
  if(!r.ok)throw new Error((j&&(j.error||j.message))||("HTTP "+r.status));
  return j;
 }
 async function jpost(path,body){
  const s=load(),r=await fetch(base(s)+path,{method:"POST",headers:Object.assign({"Content-Type":"application/json"},auth(s)),body:JSON.stringify(body)});
  const t=await r.text();let j={};try{j=JSON.parse(t)}catch(e){}
  if(!r.ok)throw new Error((j&&(j.error||j.message))||("HTTP "+r.status));
  return j;
 }
 async function httpTTS(text,voice,style){
  const s=load(),r=await fetch(base(s)+"/tts",{method:"POST",headers:Object.assign({"Content-Type":"application/json"},auth(s)),body:JSON.stringify({text,voice,style,format:"wav"})});
  if(!r.ok){const t=await r.text();throw new Error(t.slice(0,180)||("HTTP "+r.status))}
  const ab=await r.arrayBuffer();
  if(ab.byteLength<44)throw new Error("الرد مش ملف صوت");
  return await ac().decodeAudioData(ab.slice(0));
 }

 /* ---------- وطّي الصوت الأصلي تحت الصوت الجديد ---------- */
 function duckUnder(clip,level){
  const a=clip.start,b=clip.start+clip.dur;let n=0;
  for(const c of S.clips){
   if(c===clip||c.type!=="audio")continue;
   const s2=c.start,e2=c.start+c.dur;
   if(e2<=a||s2>=b)continue;
   c.p=c.p||{};c.p.vol=Math.min(c.p.vol??1,level);n++;
  }
  return n;
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof buildGrid!=="function"||buildGrid.__voice)return;
  const _bg=buildGrid;
  buildGrid=function(){
   _bg();
   if(tab!=="tts")return;
   const g=document.querySelector("#grid");if(!g)return;
   const s=load(),hasKey=!!localStorage.getItem("montage_gk");
   g.innerHTML="";
   const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";
   d.innerHTML=`<div style="padding:10px;line-height:1.8;font-size:12px;cursor:default">
 <b>المحرك</b>
 <select id="vvEng" style="width:100%">
  <option value="gemini"${s.engine==="gemini"?" selected":""}>Gemini TTS — مجاني بمفتاحك (بدون كلون)</option>
  <option value="http"${s.engine==="http"?" selected":""}>محرك خارجي HTTP — يقبل كلون صوت</option>
 </select>
 <div id="vvGem" style="display:${s.engine==="gemini"?"":"none"}">
  <b>1) مفتاحك (Gemini API key)</b>
  <div style="color:var(--mu);font-size:11px">بيتحفظ على جهازك بس (localStorage)، مش بيتبعت لحد غير جوجل. الحالة: ${hasKey?"محفوظ ✓":"مش محفوظ"}</div>
  <input id="ttK" type="password" autocomplete="off" placeholder="الصق المفتاح هنا" style="width:100%">
  <div class="row"><button id="ttKs">حفظ</button><button id="ttKd">مسح المفتاح</button><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="padding:6px;color:#9db4ff">اطلب مفتاح مجاني (حسابك)</a></div>
  <b>2) الصوت</b><select id="ttV" style="width:100%">${((typeof GV!=="undefined"&&GV)||[]).map(x=>`<option value="${x[0]}">${x[0]} (${x[1]})${x[0]==="Charon"?" - نفس صوت طارق في نُطق":""}</option>`).join("")}</select>
  <b>3) الأسلوب</b><input id="ttS" value="${s.style.replace(/"/g,"&quot;")}" style="width:100%">
 </div>
 <div id="vvHttp" style="display:${s.engine==="http"?"":"none"}">
  <b>عنوان المحرك</b><input id="vvUrl" value="${s.url}" placeholder="http://127.0.0.1:8765" style="width:100%">
  <b>مفتاح المحرك (اختياري)</b><input id="vvKey" type="password" value="${s.key||""}" autocomplete="off" style="width:100%">
  <div class="row"><button id="vvTest">اختبار الاتصال</button><button id="vvLoad">تحديث الأصوات</button></div>
  <div id="vvSt" style="color:var(--mu);font-size:11px;min-height:16px">لسه ما اتصلناش</div>
  <b>الصوت على المحرك</b><select id="vvVoice" style="width:100%"><option value="">— اضغط «تحديث الأصوات» —</option></select>
  <b>كلون جديد من مقطع مرجعي</b>
  <div class="row"><input id="vvFile" type="file" accept="audio/*" style="flex:1"><button id="vvRec">تسجيل من المايك</button></div>
  <input id="vvName" placeholder="اسم الصوت الجديد" style="width:100%">
  <button id="vvClone" style="width:100%">اعمل كلون للصوت</button>
 </div>
 <b>النص</b><textarea id="ttT" rows="6" style="width:100%" placeholder="اكتب أو الصق النص (بيتقسم تلقائيا عند نهاية الجمل)"></textarea>
 <div style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="vvDuck" ${s.duck?"checked":""} style="width:auto"><span>وطّي الصوت الأصلي تحت الصوت الجديد</span><input id="vvLvl" type="range" min="0" max="1" step="0.05" value="${s.duckLevel}" style="flex:1"><b id="vvLvlV">${Math.round(s.duckLevel*100)}%</b></div>
 <button id="ttG" style="width:100%">ولّد وحط على التايم لاين</button>
 <div class="row"><button id="vvExp">احفظ إعدادات المحرك في ملف</button><button id="vvImpB">استورد ملف إعدادات</button><input id="vvImp" type="file" accept="application/json,.json" style="display:none"></div>
 <p style="color:var(--mu);font-size:11px;margin-top:6px">Gemini: الحصة المجانية محدودة (حوالي 10 طلبات يوميًا)، وأصوات جوجل جاهزة مش كلون. المحرك الخارجي: أي سيرفر بيطابق <code>/health /voices /clone /tts</code> بيرجّع WAV — المحرر مايشيلش أوزان ولا كود غير تجاري، فالترخيص مسؤولية المحرك اللي انت مختاره.</p>
 </div>`;
   g.appendChild(d);
   const el=id=>d.querySelector("#"+id);
   const persist=()=>{const cur=load();
    cur.engine=el("vvEng").value;cur.url=el("vvUrl").value.trim();cur.key=el("vvKey").value;
    cur.style=el("ttS").value;cur.duck=el("vvDuck").checked;cur.duckLevel=+el("vvLvl").value;
    if(el("vvVoice").value)cur.voice=el("vvVoice").value;
    save(cur);return cur};
   el("vvEng").onchange=()=>{const v=el("vvEng").value;el("vvGem").style.display=v==="gemini"?"":"none";el("vvHttp").style.display=v==="http"?"":"none";persist()};
   el("ttKs").onclick=()=>{const k=el("ttK").value.trim();if(!k)return toast("الصق المفتاح الأول");localStorage.setItem("montage_gk",k);el("ttK").value="";toast("اتحفظ المفتاح على جهازك");buildGrid()};
   el("ttKd").onclick=()=>{localStorage.removeItem("montage_gk");toast("اتمسح المفتاح");buildGrid()};
   el("vvUrl").onchange=persist;el("vvKey").onchange=persist;el("ttS").onchange=persist;
   el("vvDuck").onchange=persist;el("vvLvl").oninput=()=>{el("vvLvlV").textContent=Math.round(+el("vvLvl").value*100)+"%";persist()};
   const st=t=>{el("vvSt").textContent=t};
   el("vvTest").onclick=async()=>{persist();st("بيتصل…");
    try{const h=await jget("/health");
     st("متصل ✓ "+(h.name||"")+(h.languages?(" • لغات: "+[].concat(h.languages).slice(0,6).join(", ")):"")+(h.clone?" • بيدعم كلون":""));
    }catch(e){st("فشل الاتصال: "+why(e))}};
   el("vvLoad").onclick=async()=>{persist();st("بيجيب الأصوات…");
    try{const j=await jget("/voices");const list=Array.isArray(j)?j:(j.voices||[]);
     const sel=el("vvVoice");sel.innerHTML=list.length?list.map(v=>`<option value="${v.id}">${v.name||v.id}${v.cloned?" (كلون)":""}</option>`).join(""):'<option value="">— المحرك مفيهوش أصوات —</option>';
     const cur=load().voice;if(cur&&list.some(v=>v.id===cur))sel.value=cur;
     st("الأصوات: "+list.length) ;
    }catch(e){st("فشل: "+why(e))}};
   let rec=null,chunks=[];
   el("vvRec").onclick=async()=>{
    if(rec&&rec.state==="recording"){rec.stop();return}
    try{
     const ms=await navigator.mediaDevices.getUserMedia({audio:true});
     rec=new MediaRecorder(ms);chunks=[];
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
     rec.onstop=async()=>{
      ms.getTracks().forEach(t=>t.stop());
      el("vvRec").textContent="تسجيل من المايك";
      try{const buf=await ac().decodeAudioData(await new Blob(chunks).arrayBuffer());
       window.__voiceRef=toWav(buf);st("تسجيل جاهز ("+buf.duration.toFixed(1)+" ث) — اضغط «اعمل كلون»")}catch(e){st("التسجيل مش مقروء: "+e.message)}
     };
     rec.start();el("vvRec").textContent="إيقاف التسجيل";st("بيسجل…");
    }catch(e){st("مفيش إذن مايك: "+e.message)}
   };
   el("vvFile").onchange=async()=>{
    const f=el("vvFile").files[0];if(!f)return;
    try{const buf=await ac().decodeAudioData(await f.arrayBuffer());window.__voiceRef=toWav(buf);
     st("المقطع جاهز ("+buf.duration.toFixed(1)+" ث) — اضغط «اعمل كلون»");
     if(!el("vvName").value)el("vvName").value=f.name.replace(/\.[^.]+$/,"").slice(0,24);
    }catch(e){st("الملف مش مقروء: "+e.message)}
   };
   el("vvClone").onclick=async()=>{
    persist();const name=(el("vvName").value||"").trim()||("صوت "+(new Date().toLocaleTimeString("ar-EG")));
    if(!window.__voiceRef)return st("اختار مقطع مرجعي أو سجّل الأول");
    st("بيعمل كلون…");
    try{const r=await jpost("/clone",{name,audio:b64(window.__voiceRef),format:"wav"});
     const id=r.id||r.voice||r.voice_id;if(!id)throw new Error("الرد مفيهوش id للصوت");
     st("اتعمل كلون ✓ "+id);
     const sel=el("vvVoice");sel.insertAdjacentHTML("afterbegin",`<option value="${id}" selected>${name} (كلون)</option>`);
     const cur=load();cur.voice=id;save(cur);toast("الصوت الجديد اتضاف للقائمة");
    }catch(e){st("فشل الكلون: "+e.message)}
   };
   el("vvExp").onclick=()=>{
    const cur=persist();
    const blob=new Blob([JSON.stringify(cur,null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="goby-voice-settings.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("اتحفظ ملف الإعدادات");
   };
   el("vvImpB").onclick=()=>el("vvImp").click();
   el("vvImp").onchange=async()=>{
    const f=el("vvImp").files[0];if(!f)return;
    try{const j=JSON.parse(await f.text());save(Object.assign(load(),j));toast("اتقرأ ملف الإعدادات");buildGrid()}catch(e){toast("الملف مش JSON سليم")}
   };
   el("ttG").onclick=()=>generate(el,st);
  };
  buildGrid.__voice=1;window.buildGrid=buildGrid;
 }

 /* ---------- التوليد: نفس المسار للمحركين ---------- */
 async function generate(el,st){
  const txt=(el("ttT").value||"").trim();if(!txt)return toast("اكتب النص الأول");
  const s=load(),eng=el("vvEng").value,b=el("ttG");
  b.disabled=true;const old=b.textContent;
  try{
   let buf=null,name="";
   if(eng==="gemini"){
    const key=localStorage.getItem("montage_gk");if(!key)throw new Error("حط مفتاح Gemini الأول");
    const v=el("ttV").value,style=el("ttS").value.trim(),parts=ttsSplit(txt),bufs=[];
    for(let i=0;i<parts.length;i++){b.textContent=`بيولد ${i+1}/${parts.length} …`;bufs.push(await ttsOne(parts[i],v,style,key))}
    buf=ttsConcat(bufs);name="تعليق "+v;
   }else{
    const v=el("vvVoice").value;if(!v)throw new Error("اختار صوت من المحرك أو اعمل كلون");
    st("بيولّد على المحرك…");buf=await httpTTS(txt,v,el("ttS").value.trim());name=((el("vvVoice").selectedOptions[0]?.textContent||v).replace(/\s*\(كلون\)\s*$/,"")).slice(0,28);
   }
   const clip=addClip({type:"audio",track:"audio",buf,name,dur:buf.duration,p:{vol:1}});
   let msg="اتضاف على مسار الصوت ("+buf.duration.toFixed(1)+" ث)";
   if(el("vvDuck").checked){const n=duckUnder(clip,+el("vvLvl").value);req();if(n)msg+=" — وطّينا "+n+" مقطع صوت تحته"}
   st("تم ✓ "+(clip.dur||buf.duration).toFixed(1)+" ث على التايم لاين");toast(msg);
  }catch(e){st("فشل: "+why(e));toast("فشل التوليد: "+why(e))}
  b.disabled=false;b.textContent=old;
 }

 try{ui()}catch(e){console.error("voice ui",e)}
 window.VOICE={load,save,toWav,duckUnder,generate,DEF};
 try{addEventListener("load",()=>{try{MODS.register("voice",{label:"محرك الصوت"})}catch(e){}})}catch(e){}
})();
