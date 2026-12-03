/* accounts.js — حسابات محلية على الجهاز بس (من غير سيرفر): إنشاء حساب + دخول + خروج + تغيير كلمة السر.
   كلمة السر بتتخزن مهشّرة (PBKDF2-SHA256، ملح عشوائي، 210000 دورة) ومش بتتخزن أبدا كنص. لكل حساب معرّف UUID ثابت،
   ومشاريعه وميدياه وإعداداته مفصولة عن أي حساب تاني على نفس الجهاز. مفيش حاجة بتتمسح لما الجلسة تخلص.
   الحساب مش بينتقل بين الأجهزة، والبيانات مش مشفّرة (الفصل منطقي مش حماية من حد معاه الجهاز). */
(function(){
 const te=new TextEncoder(),IT=210000;
 const b64=u=>btoa(String.fromCharCode.apply(null,u)),unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const uid=()=>(crypto.randomUUID?crypto.randomUUID():"a"+Date.now().toString(36)+Math.random().toString(36).slice(2,12));
 const list=()=>{try{return JSON.parse(localStorage.gm_accounts||"[]")}catch(e){return[]}};
 const save=a=>localStorage.gm_accounts=JSON.stringify(a);
 async function hash(pw,salt,it){if(!(crypto&&crypto.subtle))throw new Error("المتصفح مش بيدعم التشفير المطلوب (محتاج https)");
  const k=await crypto.subtle.importKey("raw",te.encode(pw),"PBKDF2",false,["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:it,hash:"SHA-256"},k,256))}
 const eq=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a[i]^b[i];return d===0};
 const sKeys=()=>{const o=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^montage[_-]/.test(k))o.push(k)}return o};
 function saveSettings(id){if(!id)return;const o={};for(const k of sKeys())o[k]=localStorage.getItem(k);localStorage["gm_settings:"+id]=JSON.stringify(o)}
 function loadSettings(id){for(const k of sKeys())localStorage.removeItem(k);try{const o=JSON.parse(localStorage["gm_settings:"+id]||"{}");for(const k in o)localStorage.setItem(k,o[k])}catch(e){}}
 const sess=()=>sessionStorage.gm_sess||localStorage.gm_remember||null;
 const id=()=>{const s=sess();return s&&list().some(a=>a.id===s)?s:null};
 const cur=()=>list().find(a=>a.id===id())||null;
 function setSession(i,remember){sessionStorage.gm_sess=i;if(remember)localStorage.gm_remember=i;else localStorage.removeItem("gm_remember")}
 const valid=(n,p)=>{n=(n||"").trim();if(n.length<2||n.length>30)throw new Error("اسم الحساب من 2 لـ30 حرف");if((p||"").length<6)throw new Error("كلمة السر 6 حروف على الأقل")};
 async function create(name,pw,remember){valid(name,pw);name=name.trim();const a=list();
  if(a.some(x=>x.name.toLowerCase()===name.toLowerCase()))throw new Error("الاسم ده مستخدم على الجهاز");
  const salt=crypto.getRandomValues(new Uint8Array(16)),h=await hash(pw,salt,IT);
  // أول حساب بيستلم بيانات النسخ القديمة (الملف الشخصي القديم + الإعدادات) بدل ما تضيع
  let aid=uid(),adopt=false;if(!a.length){const lp=localStorage.gm_profile;if(lp){aid=lp;adopt=true}else adopt=true}
  a.push({id:aid,name,salt:b64(salt),hash:b64(h),it:IT,created:Date.now(),legacy:adopt});save(a);
  if(a.length>1){saveSettings(sess());for(const k of sKeys())localStorage.removeItem(k)}else if(adopt)saveSettings(aid);
  setSession(aid,remember);localStorage.gm_profile=aid;return aid}
 async function signIn(name,pw,remember){
  const lk=+(localStorage.gm_lock||0);if(Date.now()<lk)throw new Error("محاولات كتير غلط. استنى "+Math.ceil((lk-Date.now())/1000)+" ثانية");
  const a=list().find(x=>x.name.toLowerCase()===(name||"").trim().toLowerCase());
  const salt=a?unb64(a.salt):crypto.getRandomValues(new Uint8Array(16)),h=await hash(pw||"",salt,a?a.it:IT);
  if(!a||!eq(h,unb64(a.hash))){const f=(+localStorage.gm_fail||0)+1;localStorage.gm_fail=f;if(f>=5){localStorage.gm_lock=Date.now()+Math.min(300000,15000*(f-4))}throw new Error("الاسم أو كلمة السر غلط")}
  localStorage.gm_fail=0;localStorage.gm_lock=0;
  const prev=sess();if(prev&&prev!==a.id)saveSettings(prev);
  loadSettings(a.id);setSession(a.id,remember);localStorage.gm_profile=a.id;return a.id}
 async function changePassword(oldp,newp){const c=cur();if(!c)throw new Error("مش مسجّل دخول");valid("xx",newp);
  const h=await hash(oldp||"",unb64(c.salt),c.it);if(!eq(h,unb64(c.hash)))throw new Error("كلمة السر الحالية غلط");
  const salt=crypto.getRandomValues(new Uint8Array(16)),nh=await hash(newp,salt,IT),a=list(),x=a.find(y=>y.id===c.id);x.salt=b64(salt);x.hash=b64(nh);x.it=IT;save(a)}
 async function signOut(){const i=id();try{if(window.PS)await PS.autoSave(true)}catch(e){}
  saveSettings(i);for(const k of sKeys())localStorage.removeItem(k);sessionStorage.removeItem("gm_sess");localStorage.removeItem("gm_remember");location.reload()}
 addEventListener("beforeunload",()=>{const i=id();if(i)saveSettings(i)});
 // ---- شاشة الدخول ----
 let ov=null;
 function gate(){if(id()||ov)return;ov=document.createElement("div");ov.id="accGate";
  ov.style.cssText="position:fixed;inset:0;z-index:20000;background:#0d0f14;display:flex;align-items:center;justify-content:center;overflow:auto;direction:rtl";
  document.body.appendChild(ov);paint(list().length?"in":"new")}
 function paint(mode){const accs=list();
  ov.innerHTML=`<div class="ds-card" style="width:min(420px,92vw)"><div class="ds-hd"><b>Goby mon</b></div>
  <div class="ds-seg" style="margin:6px 0"><button id="agIn" class="${mode==="in"?"on":""}" ${accs.length?"":"disabled"}>دخول</button><button id="agNew" class="${mode==="new"?"on":""}">حساب جديد</button></div>
  ${mode==="in"&&accs.length?`<p class="ds-note" style="margin:2px 0">الحسابات على الجهاز ده: ${accs.map(a=>`<a data-n="${a.name.replace(/"/g,"&quot;")}" style="color:var(--ac);cursor:pointer">${a.name.replace(/</g,"&lt;")}</a>`).join(" • ")}</p>`:""}
  <label class="ds-lab">اسم الحساب</label><input class="ds-in" id="agN" autocomplete="username">
  <label class="ds-lab">كلمة السر</label><input class="ds-in" id="agP" type="password" autocomplete="${mode==="in"?"current-password":"new-password"}">
  ${mode==="new"?`<label class="ds-lab">أكّد كلمة السر</label><input class="ds-in" id="agP2" type="password" autocomplete="new-password">`:""}
  <label class="ds-lab"><input type="checkbox" id="agR"> افتكرني على الجهاز ده</label>
  <div class="ds-acts"><button class="ds-btn" id="agGo">${mode==="in"?"دخول":"إنشاء الحساب"}</button></div><p class="ds-note" id="agE" style="color:#ff8a8a;min-height:18px"></p>
  <p class="ds-note">الحساب ده موجود على الجهاز ده بس، من غير سيرفر، ومش بينتقل لجهاز تاني. كلمة السر بتتخزن مهشّرة ومفيش طريقة لاستعادتها لو اتنسيت. بيانات كل حساب مفصولة عن التاني، بس مش مشفّرة (فصل منطقي، مش حماية من حد معاه الجهاز نفسه). صدّر مشاريعك كملف للنسخ الاحتياطي.${accs.length===0&&localStorage.gm_profile?" المشاريع الموجودة على الجهاز هتتنقل للحساب الأول اللي تعمله.":""}</p></div>`;
  const q=s=>ov.querySelector(s);q("#agIn").onclick=()=>paint("in");q("#agNew").onclick=()=>paint("new");
  ov.querySelectorAll("[data-n]").forEach(a=>a.onclick=()=>{q("#agN").value=a.dataset.n;q("#agP").focus()});
  const go=async()=>{const e=q("#agE");e.textContent="";q("#agGo").disabled=true;try{
    if(mode==="new"){if(q("#agP").value!==q("#agP2").value)throw new Error("كلمتين السر مش زي بعض");await create(q("#agN").value,q("#agP").value,q("#agR").checked)}
    else await signIn(q("#agN").value,q("#agP").value,q("#agR").checked);
    location.reload()}catch(x){e.textContent=x.message;q("#agGo").disabled=false}};
  q("#agGo").onclick=go;ov.querySelectorAll("input").forEach(i=>i.onkeydown=e=>{if(e.key==="Enter")go()})}
 window.ACC={list,id,cur,create,signIn,signOut,changePassword,gate,signedIn:()=>!!id(),saveSettings};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",gate);else gate();
})();
