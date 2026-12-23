/* ENP مرحلة 1: التنقل الرئيسي (14 قسم بأيقونات SVG مرسومة بالكود) + تبويبات الإنسبكتور حسب النوع (اختيارية، "الكل" هو الافتراضي). كود أصلي بتاعنا. */
(function(){
 if(window.ENPNAV||typeof insp!=="function")return;
 const I=(d)=>'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>';
 const IC={
  home:I('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  media:I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>'),
  edit:I('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10"/><path d="M9 9l5 2-5 2z"/>'),
  audio:I('<path d="M4 10v4"/><path d="M8 7v10"/><path d="M12 4v16"/><path d="M16 8v8"/><path d="M20 11v2"/>'),
  color:I('<circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 12h8"/><path d="M12 12l-6 4"/>'),
  fx:I('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>'),
  trans:I('<rect x="3" y="6" width="9" height="12" rx="1.5"/><rect x="12" y="6" width="9" height="12" rx="1.5"/><path d="M10 12h4"/><path d="M12.5 10l2 2-2 2"/>'),
  anim:I('<circle cx="6" cy="17" r="2"/><circle cx="18" cy="7" r="2"/><path d="M8 17c6 0 2-10 8-10" stroke-dasharray="2 2.5"/>'),
  mg:I('<path d="M4 18L9 8l4 6 3-4 4 8z"/><circle cx="17" cy="6" r="2"/>'),
  d3:I('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5"/><path d="M12 12v9"/><path d="M12 12L4 7.5"/>'),
  ai:I('<rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 7V4"/><circle cx="12" cy="3.5" r="1"/><circle cx="9.5" cy="12" r="1.2"/><circle cx="14.5" cy="12" r="1.2"/><path d="M9.5 15.5h5"/>'),
  tpl:I('<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="4" rx="1.5"/><rect x="13" y="10" width="8" height="10" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/>'),
  exp:I('<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>'),
  set:I('<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>')};
 const tabTo=k=>()=>{try{tab=k;buildTabs();buildGrid()}catch(_){}document.getElementById("lib")&&document.getElementById("lib").scrollIntoView&&0};
 const clickId=id=>()=>{const b=document.getElementById(id);if(b)b.click()};
 const SEC=[
  ["home","الرئيسية والمشاريع","Home & Projects",()=>{if(window.PS&&PS.openPanel)PS.openPanel();else toast("لوحة المشاريع مش متاحة")},"مشاريعك المحفوظة وإنشاء جديد واستيراد وتصدير مشروع","كامل"],
  ["media","مكتبة الميديا","Media Library",tabTo("media"),"ملفاتك المستوردة، صور وفيديو وصوت","كامل"],
  ["edit","مونتاج الفيديو","Video Editing",()=>{toast("وضع المونتاج: التايم لاين تحت، اسحب وقص وقصّ حر")},"التايم لاين، القص، التقليم، المسارات، التحديد بالمربع","كامل"],
  ["audio","استوديو الصوت","Audio Studio",tabTo("af"),"مكتبة مؤثرات صوتية بفئات على محرك الصوت الحقيقي: EQ وديناميكس وصدى وخلطات جاهزة، ومؤثرات الصوت في تبويب «أصوات»","كامل"],
  ["color","تلوين الألوان","Color Grading",tabTo("lk"),"لوكات تلوين على محرك GRADE بالبكسل (تصحيح، مزاج، أفلام، أبيض وأسود) + فلاتر سريعة في تبويب «فلاتر»","كامل"],
  ["fx","مكتبة المؤثرات","Effects Library",tabTo("afx"),"مكتبة موحّدة بفئات: فلاتر الصورة وتأثيرات العناصر (مرايا، توهج، ظل، أثر، جلتيش، موجة) — كلها على محركاتها الأصلية","كامل"],
  ["trans","مكتبة الانتقالات","Transitions Library",tabTo("trans"),"انتقالات دخول وخروج بفئات وبحث ومفضلة وبريسيتات","كامل"],
  ["anim","استوديو الأنيميشن","Animation Studio",tabTo("an"),"حركات دخول وخروج ونص وحركة مستمرة بكيفريمز حقيقية، ومبادئ الأنيميشن من كليك يمين","كامل"],
  ["mg","موشن جرافيكس","Motion Graphics",tabTo("mg"),"عناصر الموشن الجاهزة","كامل"],
  ["d3","استوديو 3D","3D Studio",tabTo("shape"),"عناصر 3D وكاميرا 3D حقيقية","كامل"],
  ["ai","استوديو الذكاء","AI Studio",tabTo("tts"),"تعليق صوتي وترجمة وقناع الشخص وإزالة الخلفية (بمفاتيحك المحلية)","جزئي"],
  ["tpl","القوالب","Templates",tabTo("text"),"قوالب نصوص وعناوين. قوالب المشروع الكاملة في مرحلة قادمة","جزئي"],
  ["exp","التصدير والريندر","Export & Render",clickId("bExp"),"تصدير فيديو بجودات وطابور تصدير","كامل"],
  ["set","الإعدادات","Settings",()=>{const b=document.getElementById("bKeys");if(b)b.click();else toast("الإعدادات")},"مفاتيح الخدمات وجودة المعاينة والخطوط","كامل"]];
 const css=document.createElement("style");css.textContent=`
 #enpNav{position:fixed;inset:0;z-index:80;background:#000b;display:none;align-items:center;justify-content:center;direction:rtl}
 #enpNav.on{display:flex}
 #enpNav .box{background:var(--p1);border:1px solid var(--ln);border-radius:18px;padding:14px;width:min(560px,94vw);max-height:90vh;overflow:auto;box-shadow:0 20px 60px #000}
 #enpNav h3{margin:0 0 10px;display:flex;justify-content:space-between;align-items:center;font-size:15px}
 #enpNav .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
 #enpNav .c{display:flex;flex-direction:column;gap:3px;align-items:flex-start;text-align:right;padding:10px;border:1px solid var(--ln);border-radius:12px;background:var(--p2);color:var(--tx);cursor:pointer;position:relative}
 #enpNav .c:hover{border-color:var(--ac)}#enpNav .c b{font-size:12px}#enpNav .c small{color:var(--mu);font-size:10px;line-height:1.35}#enpNav .c em{position:absolute;top:8px;left:8px;font-style:normal;font-size:9px;padding:1px 6px;border-radius:8px;background:#34d39933;color:#34d399}
 #enpNav .c em.p{background:#ffd16633;color:#ffd166}
 #enpNavBtn{display:grid;place-items:center;padding:3px 8px}
 #inspTabs{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px;position:sticky;top:0;z-index:4;background:var(--p1);padding:4px 0}
 #inspTabs button{padding:3px 9px;font-size:11px;border-radius:12px}#inspTabs button.on{background:var(--ac);color:#fff}#inspTabs button i{font-style:normal;opacity:.7;margin-inline-start:3px}`;
 document.head.appendChild(css);
 const nv=document.createElement("div");nv.id="enpNav";nv.innerHTML='<div class="box"><h3><span>الأقسام</span><button id="enpX">×</button></h3><div class="g"></div><div style="margin-top:8px;font-size:10px;color:var(--mu)">«جزئي» يعني القسم بيفتح الموجود حاليًا من أدواته، والباقي بيتبني في مراحل ENP. مفيش زر شكلي.</div></div>';document.body.appendChild(nv);
 const g=nv.querySelector(".g");SEC.forEach(([k,ar,en,f,desc,st])=>{const b=document.createElement("button");b.className="c";b.innerHTML=IC[k]+"<b>"+ar+"</b><small dir=ltr style='text-align:right'>"+en+"</small><small>"+desc+"</small><em class='"+(st==="جزئي"?"p":"")+"'>"+st+"</em>";b.onclick=()=>{nv.classList.remove("on");f()};g.appendChild(b)});
 nv.addEventListener("pointerdown",e=>{if(e.target===nv)nv.classList.remove("on")});nv.querySelector("#enpX").onclick=()=>nv.classList.remove("on");
 const nb=document.createElement("button");nb.id="enpNavBtn";nb.title="الأقسام";nb.innerHTML=IC.tpl.replace('width="26" height="26"','width="18" height="18"');nb.onclick=()=>nv.classList.add("on");
 const top=document.getElementById("top");const br=document.getElementById("brand");if(top)top.insertBefore(nb,br?br.nextSibling:top.firstChild);
 // ===== تبويبات الإنسبكتور (اختيارية) =====
 const GR=[["all","الكل"],["tr","تحويل"],["fx","تأثيرات"],["an","أنيميشن"],["col","لون"],["au","صوت"],["mk","قناع"],["tx","نص"]];
 const rules=[["tx",/تعديل النص|حرف|تنسيق النص|ستروك/],["mk",/قناع|ماسك/],["au",/صوت|مستوى|ثابت|vol|EQ/i],["an",/دخول|خروج|مدة الانتقال|مبادئ الأنيمشن|أنيميشن|حركة|تحريك 3D|كي فريم/],["col",/الألوان|لوحة|لون|تلوين|درجة/],["fx",/فلتر|عقد التأثيرات|دمج|طمس|تأثيرات العنصر|كروما|مؤثر|3D طبقة|تدوير/],["tr",/أفقي|رأسي|الحجم|دوران|ميل|عمق|الشفافية|الطبقات|نسخ الحركة|نسخة فوق|بداية|المدة/]];
 let cur="all";try{cur=localStorage.getItem("goby_insp_tab")||"all"}catch(_){}
 const classify=el=>{const t=(el.textContent||"").replace(/\s+/g," ").slice(0,60);if(el.id==="a12box")return"an";if(el.id==="efxbox")return"fx";for(const [g,re] of rules)if(re.test(t))return g;return null};
 const orig=insp;
 function wrapped(){const r=orig.apply(this,arguments);try{decorate()}catch(_){}return r}
 function decorate(){const el=document.getElementById("insp");if(!el||el.querySelector("#inspTabs")||el.querySelector(".uis-sec"))return;/* الأقسام المكدّسة شغّالة: مفيش تابات */const kids=[...el.children];if(kids.length<4)return;
  let last="tr";const grp=kids.map(k=>{const g=classify(k);if(g){// عناصر صغيرة (label/row) بتتبع آخر مجموعة
    if(/^(LABEL|INPUT|SELECT|DIV)$/.test(k.tagName)&&!k.className.includes("card")&&!k.id&&k.tagName!=="DIV"){return last}
    last=g;return g}return last});
  kids.forEach((k,i)=>k.dataset.ig=grp[i]);
  const cnt={};grp.forEach(g=>cnt[g]=(cnt[g]||0)+1);
  const bar=document.createElement("div");bar.id="inspTabs";GR.forEach(([k,l])=>{if(k!=="all"&&!cnt[k])return;const b=document.createElement("button");b.dataset.g=k;b.innerHTML=l+(k==="all"?"":"<i>"+cnt[k]+"</i>");b.onclick=()=>{cur=k;try{localStorage.setItem("goby_insp_tab",k)}catch(_){}apply()};bar.appendChild(b)});
  el.insertBefore(bar,el.firstChild);apply()}
 function apply(){const el=document.getElementById("insp");if(!el)return;const bar=el.querySelector("#inspTabs");if(!bar)return;if(cur!=="all"&&!bar.querySelector('[data-g="'+cur+'"]'))cur="all";
  bar.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.g===cur));
  [...el.children].forEach(k=>{if(k===bar)return;k.style.display=(cur==="all"||k.dataset.ig===cur)?"":"none"})}
 insp=wrapped;window.insp=wrapped;
 window.ENPNAV={SEC,IC,open:()=>nv.classList.add("on")};
})();
