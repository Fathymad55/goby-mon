/* capui.js — زرا «كابشن» و«SRT» في الشريط العلوي.
   الشغل نفسه كان موجود جوه تاب «ترجمة» (ستايل + كلمة كلمة + توزيع نص + استيراد/تصدير SRT)،
   بس كان مدفون. الزرارين دول بيفتحوه من غير ما المستخدم يدوّر. */
(function(){
function openCapTab(){
 try{
  const b=document.querySelector('#tabs button[data-t="cap"]');
  if(b){b.click();try{b.scrollIntoView({block:"nearest"})}catch(e){}return true}
 }catch(e){}
 try{ if(typeof tab!=="undefined"){ tab="cap"; if(typeof buildTabs==="function")buildTabs(); if(typeof buildGrid==="function")buildGrid(); if(typeof gPanel==="function")gPanel(true) } }catch(e){}
 return false;
}
function srtPanel(){
 let p=document.getElementById("srtP");
 if(p){p.style.display="block";return p}
 p=document.createElement("div");p.id="srtP";
 p.style.cssText="position:fixed;z-index:9998;inset-inline-start:16px;top:64px;width:300px;background:#161c26;border:1px solid #ffffff26;border-radius:14px;padding:14px;direction:rtl;font:600 13px CairoSB,sans-serif;color:#dfe9ff;box-shadow:0 12px 40px #000a";
 p.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">ملفات SRT</b><button id="srtX" style="background:#26303f;border:0;color:#dfe9ff;border-radius:8px;padding:2px 10px;cursor:pointer;font:800 14px CairoSB">×</button></div>'
 +'<button id="srtI" class="ds-btn" style="width:100%;padding:9px;border-radius:10px;margin-bottom:8px">⬇ استيراد SRT</button>'
 +'<button id="srtE" class="ds-btn pri" style="width:100%;padding:9px;border-radius:10px;margin-bottom:8px">⬆ تصدير SRT</button>'
 +'<div style="color:#9fb3c8;font-size:11px;line-height:1.7">التصدير بياخد كل النصوص على التايم لاين ويكتبها ملف SRT بتوقيتاتها. الاستيراد بيدخل السطور ككابشنات كلمة بكلمة. أقصى حروف السطر والإزاحة من تاب «ترجمة».</div>';
 document.body.appendChild(p);
 p.querySelector("#srtX").onclick=()=>{p.style.display="none"};
 p.querySelector("#srtE").onclick=()=>{try{ if(window.SRTX&&SRTX.exportNow){SRTX.exportNow()} else toast("التصدير مش جاهز") }catch(e){try{toast("فشل التصدير: "+e.message)}catch(_){}}};
 p.querySelector("#srtI").onclick=()=>{const i=document.createElement("input");i.type="file";i.accept=".srt,text/plain";
  i.onchange=async()=>{try{ if(!i.files[0])return; if(typeof importSRT==="function"){await importSRT(await i.files[0].text());try{toast("اتقرأ "+i.files[0].name)}catch(e){}} else toast("استيراد SRT مش جاهز") }catch(e){try{toast("فشل الاستيراد: "+e.message)}catch(_){}}};
  i.click()};
 return p;
}
function mk(id,txt,title,grad,fn){
 const top=document.getElementById("top");if(!top||document.getElementById(id))return;
 const b=document.createElement("button");b.id=id;b.textContent=txt;b.title=title;
 b.style.cssText="background:"+grad+";color:#fff;font-weight:800;border:0;border-radius:10px;padding:6px 12px;cursor:pointer";
 b.onclick=fn;top.insertBefore(b,top.firstChild);
}
function mount(){
 mk("bCap","💬 كابشن","ستايل الترجمة + كلمة كلمة + توزيع نص (تاب ترجمة)","linear-gradient(135deg,#2563eb,#0ea5e9)",openCapTab);
 mk("bSrt","SRT","استيراد/تصدير ملف SRT","linear-gradient(135deg,#0f766e,#14b8a6)",srtPanel);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else setTimeout(mount,400);
setTimeout(mount,1500);
addEventListener("keydown",e=>{
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="s"){e.preventDefault();srtPanel()}
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==="c"){e.preventDefault();openCapTab()}
});
window.CAPUI={openTab:openCapTab,srt:srtPanel};
})();
