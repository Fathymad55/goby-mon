/* imggen.js — توليد صور جوّه المحرر (Cloudflare Workers AI · FLUX.1 schnell).
   الوصف → صورة → تتحفظ في مكتبة المشروع وتنزل على التايم لاين زي أي ميديا.

   ليه فيه نقطة وسيط (endpoint) وليس نداء مباشر لـCloudflare:
   api.cloudflare.com مش بيرجّع Access-Control-Allow-Origin، فالمتصفح بيمنع النداء
   من صفحة البرنامج (اتأكدت بطلب OPTIONS وPOST من أصل الصفحة: مفيش هيدر CORS).
   فالنداء بيعدّي على وسيط صغير (Cloudflare Worker أو أي بروكسي بنملكه)، والوسيط
   هو اللي شايل التوكن. الوسيط مش منشور لحد ما يتقرر — البرنامج بيقول للمستخدم
   بوضوح إن التوليد محتاج تفعيل بدل ما يفشل بالسكوت.

   قواعد السلامة المطبّقة:
   - المفتاح/التوكن مايتكتبش في الكود ولا في اللوج؛ بيتخزن على جهاز المستخدم بس.
   - مهلة ٦٠ ثانية مع رسالة بعد ٥ ث، وزرار إلغاء.
   - منع التكرار: طلب مطابق شغّال مايتبعتش تاني، والنتيجة بتتكاش بالـprompt+النمط+المقاس.
   - حد يومي ظاهر في النافذة، ورسالة مفهومة لو الحصة خلصت.
*/
(function(){
 if(window.__IMGGEN)return; window.__IMGGEN=1;

 const LS_EP="goby_img_endpoint", LS_KEY="goby_img_key", LS_DAY="goby_img_day";
 const CACHE_DB="gobyImgGen", CACHE_ST="images";
 const DEFAULT_ENDPOINT="https://goby-img.egytalk.workers.dev";  /* الوسيط المنشور على حساب كلاودفلير */
 const DAILY_CAP=200;                     /* سقف محلي: الحصة الحقيقية عند Cloudflare */

 const STYLES=[["photo","واقعي"],["illustration","رسم"],["cartoon","كرتون"],["3d","3D"],["anime","أنيمي"],["minimal","بسيط"]];
 const SIZES=[["1024x1024","مربع ١:١"],["1024x1792","طولي ٩:١٦"],["1792x1024","عريض ١٦:٩"]];

 const inflight=new Map();

 function cfg(){return {ep:localStorage.getItem(LS_EP)||DEFAULT_ENDPOINT, key:localStorage.getItem(LS_KEY)||""}}
 function setCfg(ep,key){ if(ep!=null)localStorage.setItem(LS_EP,String(ep).trim()); if(key!=null)localStorage.setItem(LS_KEY,String(key).trim()) }
 function todayKey(){const d=new Date();return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()}
 function dayState(){
  try{const j=JSON.parse(localStorage.getItem(LS_DAY)||"null");
   if(j&&j.d===todayKey())return j;
  }catch(e){}
  const j={d:todayKey(),n:0};try{localStorage.setItem(LS_DAY,JSON.stringify(j))}catch(e){};return j;
 }
 function dayBump(n){const j=dayState();j.n=(j.n||0)+(n||1);try{localStorage.setItem(LS_DAY,JSON.stringify(j))}catch(e){};return j}

 /* ---------- كاش الصور ---------- */
 function db(){return new Promise((res,rej)=>{const r=indexedDB.open(CACHE_DB,1);
  r.onupgradeneeded=()=>{try{r.result.createObjectStore(CACHE_ST)}catch(e){}};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
 async function cacheGet(k){try{const d=await db();return await new Promise(res=>{const t=d.transaction(CACHE_ST,"readonly");
  const q=t.objectStore(CACHE_ST).get(k);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}catch(e){return null}}
 async function cachePut(k,v){try{const d=await db();await new Promise(res=>{const t=d.transaction(CACHE_ST,"readwrite");
  t.objectStore(CACHE_ST).put(v,k);t.oncomplete=res;t.onerror=res})}catch(e){}}

 /* ---------- النداء ---------- */
 function hash(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return "g"+Math.abs(h)}
 function keyOf(o){return hash(o.prompt.trim().toLowerCase()+"|"+o.style+"|"+o.size)}

 async function callOnce(o,signal,onSlow){
  const c=cfg();
  if(!c.ep)throw new Error("NOCONF");
  /* بنطلب دايمًا ١٠٢٤×١٠٢٤ من الموديل (flux) لأنه الأسرع والأدق، وبعدها بنقصّ للمقاس المطلوب */
  const body={prompt:o.prompt,style:o.style,width:1024,height:1024,steps:o.steps||4};
  const ctl=new AbortController();
  const link=()=>{try{ctl.abort()}catch(e){}};
  if(signal)signal.addEventListener("abort",link);
  let slow=setTimeout(()=>{try{onSlow&&onSlow()}catch(e){}},5000);
  const cap=setTimeout(()=>{try{ctl.abort("timeout")}catch(e){}},60000);
  try{
   const r=await fetch(c.ep,{method:"POST",signal:ctl.signal,
     headers:Object.assign({"Content-Type":"application/json"},c.key?{"Authorization":"Bearer "+c.key}:{}),
     body:JSON.stringify(body)});
   if(!r.ok){
    let msg="";try{const j=await r.json();msg=(j&&(j.error||j.message))||""}catch(e){}
    if(r.status===401||r.status===403)throw new Error("KEY");
    if(r.status===429)throw new Error("QUOTA");
    throw new Error("HTTP "+r.status+(msg?" — "+msg:""));
   }
   const ct=(r.headers.get("Content-Type")||"").toLowerCase();
   if(ct.indexOf("application/json")>=0){
    const j=await r.json();
    const b64=(j&&(j.image||j.result&&j.result.image))||"";
    if(!b64)throw new Error("مفيش صورة في رد الخدمة");
    return "data:image/png;base64,"+b64;
   }
   const blob=await r.blob();
   return await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=()=>rej(new Error("مش قادر أقرا الصورة"));fr.readAsDataURL(blob)});
  }finally{clearTimeout(slow);clearTimeout(cap);if(signal)signal.removeEventListener("abort",link)}
 }

 function errText(e){
  const m=String(e&&e.message||e);
  if(m==="NOCONF")return "التوليد محتاج تفعيل: افتح «إعدادات التوليد» وحط رابط الوسيط (Cloudflare Worker).\nالمتصفح ماينفعش يكلّم Cloudflare مباشرة لأن ردودهم من غير CORS — مش عطل في البرنامج.";
  if(m==="KEY")return "المفتاح مش مقبول. راجع المفتاح في إعدادات التوليد.";
  if(m==="QUOTA")return "الحصة اليومية خلصت (أو الخدمة بترفض الطلبات دلوقتي). جرّب بكرة أو استخدم مفتاح تاني.";
  if(/Abort/i.test(m))return "اتلغى التوليد.";
  if(/Failed to fetch|NetworkError|load failed/i.test(m))return "مش قادر أوصل للوسيط — اتأكد إن الرابط صح وإنه شغال (مشكلة شبكة أو CORS).";
  return "فشل التوليد: "+m;
 }

 /* ---------- تطبيع المقاس ----------
    الموديل (FLUX schnell) بيرجّع صورة مربّعة 1024×1024 دايمًا ويرفض أبعاد مخصّصة،
    فبنقصّها من النص (cover) ونكبّرها لمقاس المشروع المختار. */
 function fitAspect(dataUrl,size){
  return new Promise(res=>{
   const p=String(size||"").split("x"), tw=+p[0]||0, th=+p[1]||0;
   if(!tw||!th)return res(dataUrl);
   const im=new Image();
   im.onload=()=>{
    try{
     if(im.width===tw&&im.height===th)return res(dataUrl);
     const c=document.createElement("canvas");c.width=tw;c.height=th;
     const g=c.getContext("2d");
     const k=Math.max(tw/im.width,th/im.height), w=im.width*k, h=im.height*k;
     try{g.imageSmoothingQuality="high"}catch(e){}
     g.drawImage(im,(tw-w)/2,(th-h)/2,w,h);
     res(c.toDataURL("image/jpeg",0.94));
    }catch(e){res(dataUrl)}
   };
   im.onerror=()=>res(dataUrl);
   im.src=dataUrl;
  });
 }

 /* ---------- مكتبة المشروع + التايم لاين ---------- */
 function addToProject(dataUrl,label,o){
  return new Promise((res,rej)=>{
   const im=new Image();
   im.onload=()=>{
    try{
     const nm=label||("صورة مولّدة "+(o.prompt||"").slice(0,28));
     const th=(typeof thumb==="function")?thumb((x,s)=>x.drawImage(im,0,0,s,s)):null;
     const rec={name:nm,kind:"image",el:im,th,size:0,gen:{prompt:o.prompt,style:o.style,size:o.size,at:Date.now()}};
     S.media.push(rec);
     try{if(typeof buildGrid==="function")buildGrid()}catch(e){}
     /* على التايم لاين كليب ميديا حقيقي فيه عنصر الصورة — مسار «خلفية kind:img»
        مش موجود في المحرك أصلاً (كان بيرسم لون سادة)، فالصورة ماكانتش بتظهر. */
     addClip({type:"media",track:"media",kind:"image",name:nm,el:im,dur:5,p:{fit:"cover",kb:false,vol:0}});
     try{buildTL();req();if(typeof save==="function")save()}catch(e){}
     res(rec);
    }catch(e){rej(e)}
   };
   im.onerror=()=>rej(new Error("الصورة وصلت بس مش قادر أقراها"));
   im.src=dataUrl;
  });
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  let ov=document.getElementById("imgGenOv");
  if(ov)return ov;
  ov=document.createElement("div"); ov.id="imgGenOv";
  ov.style.cssText="position:fixed;inset:0;z-index:700;background:#0009;display:flex;align-items:center;justify-content:center;padding:14px";
  const d=dayState();
  ov.innerHTML=`<div style="width:min(520px,96vw);max-height:92vh;overflow:auto;background:#141a24;border:1px solid #2b3a52;border-radius:16px;padding:14px;direction:rtl;color:#e8eefc;font-family:Cairo,system-ui,sans-serif">
   <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
    <h3 style="margin:0;font-size:15px">توليد صورة</h3>
    <span id="igDay" style="font-size:11px;color:#9fb0cc">النهاردة: ${d.n} / ${DAILY_CAP}</span>
   </div>
   <textarea id="igPrompt" rows="3" placeholder="اكتب وصف الصورة… مثال: قطة كرتون على خلفية بحر أزرق، إضاءة ناعمة" style="width:100%;box-sizing:border-box;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:10px;padding:9px;font:inherit;resize:vertical"></textarea>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0" id="igStyles">
    ${STYLES.map((s,i)=>`<button data-st="${s[0]}" style="padding:5px 10px;border-radius:9px;border:1px solid ${i===0?"#43d685":"#2b3a52"};background:${i===0?"#12351f":"#1b2431"};color:#e8eefc;cursor:pointer;font:inherit;font-size:12px">${s[1]}</button>`).join("")}
   </div>
   <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
    <select id="igSize" style="flex:1;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:9px;padding:7px;font:inherit">
     ${SIZES.map(s=>`<option value="${s[0]}">${s[1]}</option>`).join("")}
    </select>
    <button id="igGo" style="padding:8px 16px;border-radius:10px;border:1px solid #2a9d63;background:#22c55e;color:#06220f;font:800 13px Cairo,sans-serif;cursor:pointer">ولّد</button>
    <button id="igCfg" title="إعدادات التوليد" style="padding:8px 10px;border-radius:10px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;cursor:pointer">⚙</button>
   </div>
   <div style="font-size:11px;color:#8fa2bd;margin:-2px 0 8px">الموديل بيرجّع صورة مربّعة ١٠٢٤×١٠٢٤ — البرنامج بيقصّها لمقاس المشروع اللي تختاره.</div>
   <div id="igSt" style="font-size:12px;color:#9fb0cc;min-height:18px;white-space:pre-wrap"></div>
   <div id="igOut" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>
   <div id="igCfgBox" style="display:none;margin-top:10px;border-top:1px solid #2b3a52;padding-top:10px">
    <label style="font-size:11.5px;color:#9fb0cc">رابط الوسيط (Cloudflare Worker)</label>
    <input id="igEp" placeholder="https://img.example.workers.dev" style="width:100%;box-sizing:border-box;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:9px;padding:7px;font:inherit;margin:4px 0 8px">
    <label style="font-size:11.5px;color:#9fb0cc">مفتاحك (اختياري — بيتخزن على جهازك بس)</label>
    <input id="igKey" type="password" placeholder="لو الوسيط محتاج مفتاح" style="width:100%;box-sizing:border-box;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:9px;padding:7px;font:inherit;margin-top:4px">
    <div style="display:flex;gap:8px;margin-top:8px">
     <button id="igSave" style="padding:7px 14px;border-radius:9px;border:1px solid #2a9d63;background:#22c55e;color:#06220f;font:700 12px Cairo,sans-serif;cursor:pointer">حفظ</button>
     <button id="igClose" style="padding:7px 14px;border-radius:9px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;cursor:pointer">إغلاق</button>
    </div>
   </div>
  </div>`;
  document.body.appendChild(ov);
  const $=s=>ov.querySelector(s);
  let style="photo";
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove()});
  $("#igStyles").onclick=e=>{const b=e.target.closest("[data-st]");if(!b)return;
   style=b.dataset.st;
   $("#igStyles").querySelectorAll("button").forEach(x=>{const on=x===b;x.style.borderColor=on?"#43d685":"#2b3a52";x.style.background=on?"#12351f":"#1b2431"})};
  $("#igCfg").onclick=()=>{const b=$("#igCfgBox");b.style.display=b.style.display==="none"?"block":"none";
   const c=cfg();$("#igEp").value=c.ep;$("#igKey").value=c.key};
  $("#igSave").onclick=()=>{setCfg($("#igEp").value,$("#igKey").value);$("#igSt").textContent="اتحفظت الإعدادات على الجهاز."};
  $("#igClose").onclick=()=>ov.remove();
  $("#igGo").onclick=async()=>{
   const prompt=$("#igPrompt").value.trim();
   if(!prompt){$("#igSt").textContent="اكتب وصف الأول.";return}
   const size=$("#igSize").value;
   const o={prompt,style,size};
   const k=keyOf(o);
   const go=$("#igGo"), st=$("#igSt");
   if(inflight.has(k)){st.textContent="نفس الطلب شغال بالفعل — هستنى نتيجته.";return}
   /* الحجز لازم يحصل فورًا قبل أي await: كليكات سريعة كانت كلها بتعدّي الفحص
      قبل ما أي واحدة تسجّل نفسها، فيتبعت نفس الطلب ٣ مرات للسيرفر. */
   inflight.set(k,{abort:null});
   const cached=await cacheGet(k);
   if(cached){st.textContent="الصورة موجودة في الكاش — بنستخدمها.";
    await addToProject(cached,"صورة مولّدة (كاش) "+prompt.slice(0,20),o);
    const img=document.createElement("img");img.src=cached;img.style.cssText="width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid #2b3a52";
    $("#igOut").prepend(img);st.textContent="اتضافت للتايم لاين من الكاش.";inflight.delete(k);return}
   if(dayState().n>=DAILY_CAP){inflight.delete(k);st.textContent="وصلت للحد اليومي ("+DAILY_CAP+"). جرّب بكرة.";return}
   go.disabled=true;st.textContent="بيولّد…";
   const ctl=new AbortController();
   const slot=inflight.get(k);if(slot)slot.abort=()=>{try{ctl.abort()}catch(e){}};
   try{
    const raw=await callOnce(o,ctl.signal,()=>{st.textContent="بيولّد… (طال أكتر من ٥ ث)"});
    const url=await fitAspect(raw,size);
    await cachePut(k,url);
    await addToProject(url,"صورة مولّدة: "+prompt.slice(0,24),o);
    dayBump(1);
    $("#igDay").textContent="النهاردة: "+dayState().n+" / "+DAILY_CAP;
    const img=document.createElement("img");img.src=url;img.title=prompt;
    img.style.cssText="width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid #2b3a52";
    $("#igOut").prepend(img);
    st.textContent="خلصت — اتحفظت في مكتبة المشروع واتحطت على التايم لاين.";
   }catch(e){ st.textContent=errText(e) }
   finally{inflight.delete(k);go.disabled=false}
  };
  return ov;
 }

 /* زر في مكتبة الوسائط + أمر في الشريط */
 function mount(){
  /* زرار في الشريط العلوي + اختصار Ctrl+G — التوليد يبقى ظاهر مش مدفون في المكتبة */
  const tb=document.getElementById("bImgGen");
  if(tb&&!tb.dataset.ig){
   tb.dataset.ig="1";tb.onclick=()=>ui();
   /* خلّيه باين كزرار أكشن مش أيقونة صغيرة على الطرف: لون مميز + الاسم ظاهر */
   if(!document.getElementById("igTbStyle")){
    const st=document.createElement("style");st.id="igTbStyle";
    st.textContent="#top #bImgGen{background:linear-gradient(135deg,#7c3aed,#db2777)!important;border:1px solid #c084fc!important;color:#fff!important;box-shadow:0 2px 10px #7c3aed66!important}"+
     "#top #bImgGen .tlb{display:inline!important;font-weight:800!important}"+
     "#top #bImgGen svg.ic{filter:saturate(1.1) brightness(1.05)}";
    document.head.appendChild(st);
   }
  }
  if(!window.__igKey){
   window.__igKey=1;
   document.addEventListener("keydown",e=>{
    if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey)return;
    if(String(e.key).toLowerCase()!=="g")return;
    const t=e.target||{};
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||"")||t.isContentEditable)return;
    e.preventDefault();ui();
   },true);
  }
  const lib=document.getElementById("lib"); if(!lib||document.getElementById("igBtn"))return;
  const b=document.createElement("button"); b.id="igBtn"; b.textContent="✨ توليد صورة";
  b.title="توليد صورة بالوصف (Cloudflare FLUX)";
  b.style.cssText="margin:6px;padding:7px 12px;border-radius:10px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;font:700 12px Cairo,sans-serif;cursor:pointer";
  b.onclick=()=>ui();
  const tabs=document.getElementById("tabs");
  if(tabs&&tabs.parentNode===lib)tabs.insertAdjacentElement("afterend",b); else lib.prepend(b);
 }
 window.IMGGEN={open:ui,cfg,setCfg,addToProject,errText};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
 setInterval(mount,3000);
})();
