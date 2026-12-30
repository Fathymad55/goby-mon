/* keyhelp.js — مساعد مفاتيح الخدمات (Gemini حاليًا، وأي مزوّد يتضاف في PROV).
   المفاتيح بتتحفظ في متصفحك بس (localStorage) ومبتتصدّرش مع ملفات المشروع ولا بتتبعت لأي حد غير الخدمة نفسها.
   التطبيق مبيقدرش يفتح حسابات ولا يجيب مفاتيح لحد: انت اللي بتسجل وتنسخ المفتاح. */
(function(){
 const PROV={
  gemini:{name:"Gemini (جوجل)",key:"montage_gk",signup:"https://aistudio.google.com/apikey",use:"التعليق الصوتي TTS",
   steps:["دوس «سجّل بجوجل» وهيفتحلك صفحة المفاتيح في تبويب جديد.","سجّل دخول بحساب جوجل بتاعك.","دوس Create API key وانسخ المفتاح.","ارجع هنا ودوس «الصق المفتاح»."]}};
 const $=s=>document.querySelector(s);
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const note=m=>{try{toast(m)}catch(e){try{console.warn(m)}catch(x){}}};
 const getK=p=>localStorage.getItem(PROV[p].key)||"";
 async function testKey(p,key){
  try{
   if(p==="gemini"){const r=await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",{headers:{"x-goog-api-key":key}});
    if(r.ok)return{ok:true,msg:"المفتاح شغال ✓"};
    if(r.status===400||r.status===403||r.status===401)return{ok:false,msg:"المفتاح مش مقبول عند جوجل. اتأكد إنك نسخته كامل من غير مسافات، أو اعمل واحد جديد."};
    if(r.status===429)return{ok:true,msg:"المفتاح مقبول لكن الحصة المجانية خلصت دلوقتي (429). جرّب بعدين."};
    return{ok:false,msg:"رد غير متوقع من جوجل (HTTP "+r.status+")."}}
   return{ok:false,msg:"مزوّد غير معروف."}
  }catch(e){return{ok:false,msg:"مقدرتش أوصل للخدمة. اتأكد من النت (أو إن متصفحك مش مانع الطلب). "+e.message}}}
 function modal(html){let m=$("#khM");if(m)m.remove();m=document.createElement("div");m.id="khM";
  m.style.cssText="position:fixed;inset:0;z-index:200;background:#000a;display:flex;align-items:center;justify-content:center;direction:rtl";
  m.innerHTML=`<div style="background:#1d1e22;border:1px solid #ffffff22;border-radius:14px;max-width:560px;width:94%;max-height:90vh;overflow:auto;padding:16px;color:#eee;font-size:13px;line-height:1.7"><div style="display:flex;align-items:center"><b style="font-size:15px">${html.title}</b><button id="khX" style="margin-inline-start:auto">إغلاق ✕</button></div>${html.body}</div>`;
  document.body.appendChild(m);$("#khX").onclick=()=>m.remove();m.addEventListener("mousedown",e=>{if(e.target===m)m.remove()});return m}
 function provCard(p){const P=PROV[p],has=!!getK(p);
  return `<div class="khp" data-p="${p}" style="border:1px solid #ffffff1f;border-radius:10px;padding:10px;margin:10px 0">
   <b>${P.name}</b> <span style="color:var(--mu);font-size:11px">— ${P.use}</span> <span class="khst" style="float:left;font-size:11px;color:${has?"#34d399":"#aaa"}">${has?"محفوظ ✓":"مفيش مفتاح"}</span>
   <ol style="margin:6px 18px 6px 0;padding:0;font-size:12px">${P.steps.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>
   <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="khS">سجّل بجوجل</button><button class="khP" style="font-weight:700;background:#ffc442;color:#111;padding:6px 14px">الصق المفتاح</button><button class="khT">اختبر المفتاح</button><button class="khD">امسح</button></div>
   <input class="khI" type="password" autocomplete="off" placeholder="أو الصق المفتاح هنا" style="width:100%;margin-top:6px">
   <div class="khR" style="margin-top:4px;font-size:12px;min-height:18px"></div></div>`}
 function openKeys(){
  const m=modal({title:"مفاتيح الخدمات",body:`<div style="color:var(--mu);font-size:12px">التطبيق <b>مبيقدرش يعمل حسابات ولا يجيب مفاتيح لحد</b>. إنت اللي بتسجل بحسابك وتنسخ المفتاح. المفتاح بيتحفظ في متصفحك بس، ومبيتصدّرش مع المشروع.</div>`+provCard("gemini")});
  m.querySelectorAll(".khp").forEach(box=>{const p=box.dataset.p,R=box.querySelector(".khR"),I=box.querySelector(".khI"),st=box.querySelector(".khst");
   const say=(t,ok)=>{R.textContent=t;R.style.color=ok===true?"#34d399":ok===false?"#f87171":"#ccc"};
   const refresh=()=>{const h=!!getK(p);st.textContent=h?"محفوظ ✓":"مفيش مفتاح";st.style.color=h?"#34d399":"#aaa"};
   const saveTest=async k=>{k=(k||"").trim();if(!k){say("مفيش مفتاح اتلصق.",false);return}I.value="";localStorage.setItem(PROV[p].key,k);refresh();say("بختبر المفتاح…");const r=await testKey(p,k);say(r.msg,r.ok);if(!r.ok){localStorage.removeItem(PROV[p].key);refresh()}};
   box.querySelector(".khS").onclick=()=>{window.open(PROV[p].signup,"_blank","noopener,noreferrer");say("اتفتحت صفحة التسجيل في تبويب جديد. بعد ما تنسخ المفتاح ارجع هنا ودوس «الصق المفتاح».")};
   box.querySelector(".khP").onclick=async()=>{try{const t=await navigator.clipboard.readText();await saveTest(t)}catch(e){say("المتصفح منعني أقرا الحافظة. الصق المفتاح في الخانة اللي تحت وهيتختبر.",false);I.focus()}};
   I.addEventListener("paste",e=>{const t=(e.clipboardData||window.clipboardData).getData("text");e.preventDefault();saveTest(t)});
   I.addEventListener("keydown",e=>{if(e.key==="Enter")saveTest(I.value)});
   box.querySelector(".khT").onclick=async()=>{const k=getK(p);if(!k){say("مفيش مفتاح محفوظ.",false);return}say("بختبر المفتاح…");const r=await testKey(p,k);say(r.msg,r.ok)};
   box.querySelector(".khD").onclick=()=>{localStorage.removeItem(PROV[p].key);refresh();say("اتمسح المفتاح من متصفحك.")}})}
 // كارت في خصائص المشروع (لما مفيش عنصر متحدد)
 function ui(){if(typeof insp!=="function"||insp.__kh)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#khOpen"))return;
   el.insertAdjacentHTML("beforeend",DS.card({title:"مفاتيح وخدمات خارجية",body:`<div class="ds-acts"><button class="ds-btn" id="khOpen">مفاتيح الخدمات</button></div><p class="ds-note">اختيارية. الباقي شغال محلي من غيرها. المفاتيح في متصفحك بس.</p>`}));
   el.querySelector("#khOpen").onclick=openKeys});
  insp.__kh=1;window.insp=insp}
 try{ui()}catch(e){console.error("keyhelp ui",e)}
 try{localStorage.removeItem("montage_agnes_k")}catch(e){}
 window.KEYHELP={openKeys,testKey,PROV};
 addEventListener("load",()=>{try{MODS.register("keyhelp",{label:"مفاتيح الخدمات"})}catch(e){}});
})();
