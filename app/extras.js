/* extras.js — زر «أدوات» في الشريط العلوي بيجمع الشاشات اللي كانت مبنية
   وجاهزة بس مفيش أي زر بيوصلها: الإعدادات، مكتبة البريستس، معرض الشخصيات،
   وصوت من نص (محلي). كل واحدة بتتفتح من نفس مكانها الأصلي (X.open()). */
(function(){
 if(window.EXTRAS)return;
 var ITEMS=[
  {id:"set", label:"الإعدادات", hint:"عام، المشروع، التسجيل، الترجمة", get:function(){return window.SETP}},
  {id:"plib",label:"مكتبة البريستس", hint:"263 بريسِت انتقالات وتأثيرات", get:function(){return window.PLIB}},
  {id:"chg", label:"معرض الشخصيات", hint:"شخصيات برسم كود وبارامترات ريج", get:function(){return window.CHG}},
  {id:"tts", label:"صوت من نص (محلي)", hint:"توليد كلام من غير إنترنت", get:function(){return window.TTSUI}}
 ];
 var btn=null,pop=null;
 function close(){if(pop){pop.remove();pop=null}if(btn)btn.classList.remove("on")}
 function open(){
  if(pop){close();return}
  pop=document.createElement("div");pop.id="extrasPop";
  pop.style.cssText="position:fixed;top:46px;inset-inline-end:10px;z-index:9998;background:#1e1f23;border:1px solid #34363c;border-radius:12px;padding:6px;min-width:250px;box-shadow:0 12px 40px #000b;direction:rtl";
  ITEMS.forEach(function(it){
   var row=document.createElement("button");
   row.style.cssText="display:flex;flex-direction:column;align-items:flex-start;gap:2px;width:100%;text-align:start;background:transparent;border:0;padding:8px 10px;border-radius:8px;cursor:pointer";
   row.onmouseenter=function(){row.style.background="#2a2c32"};
   row.onmouseleave=function(){row.style.background="transparent"};
   row.innerHTML='<b style="font-size:13px">'+it.label+'</b><span style="font-size:11px;opacity:.65">'+it.hint+'</span>';
   row.onclick=function(){
    var m=it.get();
    close();
    if(!m||typeof m.open!=="function"){try{toast("الأداة دي مش محمّلة")}catch(e){}return}
    try{m.open()}catch(e){try{toast("تعذر فتح "+it.label)}catch(_){}}
   };
   pop.appendChild(row);
  });
  document.body.appendChild(pop);
  btn.classList.add("on");
  setTimeout(function(){document.addEventListener("click",onDoc,{once:true})},0);
 }
 function onDoc(e){if(pop&&!pop.contains(e.target)&&e.target!==btn)close();else if(pop){document.addEventListener("click",onDoc,{once:true})}}
 function mount(){
  var top=document.getElementById("top");if(!top)return false;
  /* لازم يدخل جوه شريط المجموعات #uTopBar وجوه .tb-g وبكلاس tb-b،
     وإلا ui16.css بيخفي أي زر مباشر في #top (قاعدة #top>*:not(...)) */
  var host=document.querySelector('#uTopBar .tb-g[data-g="أدوات"]')||document.getElementById("uTopBar")||top;
  var have=document.getElementById("bExtras");
  if(have){if(have.parentNode!==host)host.appendChild(have);btn=have;return true}
  btn=document.createElement("button");btn.id="bExtras";btn.type="button";
  btn.className="tb-b";
  btn.title="شاشات إضافية: إعدادات، بريستس، شخصيات، صوت من نص";
  btn.setAttribute("aria-label","أدوات إضافية");
  btn.innerHTML='<span class="tb-ic">▾</span><span class="tb-lbl">أدوات</span>';
  btn.onclick=function(e){e.stopPropagation();open()};
  host.appendChild(btn);
  return true;
 }
 /* التسجيل قبل التركيب: لو الشريط لسه ما اتبناش، الشاشات تفضل معروفة لأي حد بيقراها */
 window.EXTRAS={open:open,close:close,items:ITEMS,mount:mount};
 mount();
 /* ui16 بيعيد بناء الشريط العلوي بـinnerHTML فبيمسح الزر — بنرجّعه أول ما يتشال */
 try{
  var top0=document.getElementById("top");
  if(top0)new MutationObserver(function(){if(!document.getElementById("bExtras"))mount()}).observe(top0,{childList:true});
 }catch(e){}
 try{setInterval(function(){if(!document.getElementById("bExtras"))mount()},2000)}catch(e){}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
