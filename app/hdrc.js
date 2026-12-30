/* هيدر المسارات المضغوط: قفل + إخفاء/إظهار + تأثير للطبقة بس، عشان التايم لاين ياخد عرض أكبر على الموبايل. زر تبديل بين الكامل والمضغوط. كود أصلي بتاعنا. */
(function(){
 if(window.HDRC||typeof buildTL!=="function")return;
 const KEY="goby_hdr_compact";let on=false;try{on=localStorage.getItem(KEY)==="1"}catch(_){}
 const css=document.createElement("style");css.textContent=`
 #names .lrow .lfx{display:none}
 body.hdrc #tl #names{width:126px!important}
 body.hdrc #tl #names .lrow{flex-direction:row!important;gap:2px;padding:0 4px!important;justify-content:center!important}
 body.hdrc #tl #names .lrow .l1,body.hdrc #tl #names .lrow .lth,body.hdrc #tl #names .lrow .lcnt,body.hdrc #tl #names .lrow .lmore{display:none!important}
 body.hdrc #tl #names .lrow .l2{height:auto!important;justify-content:center!important;gap:2px!important}
 body.hdrc #tl #names .lrow .lb{width:20px!important;height:19px!important}
 body.hdrc #tl #names .lrow .lfx{display:grid!important}
 #hdrcBtn{position:absolute;left:2px;top:1px;z-index:8;width:30px;height:23px;padding:0;display:grid;place-items:center;background:var(--p2);border:1px solid var(--ln);border-radius:6px;color:var(--tx);cursor:pointer;font-size:13px;line-height:1}
 #hdrcBtn:hover{background:var(--p3,#2a2e44)}`;
 document.head.appendChild(css);
 const wrap=document.getElementById("tlwrap");if(!wrap)return;wrap.style.position="relative";
 const btn=document.createElement("button");btn.id="hdrcBtn";wrap.appendChild(btn);
 const paint=()=>{document.body.classList.toggle("hdrc",on);btn.textContent=on?"⇥":"⇤";btn.title=on?"رجّع هيدر المسارات الكامل":"صغّر هيدر المسارات (قفل / إخفاء / تأثير بس)";try{localStorage.setItem(KEY,on?"1":"0")}catch(_){}};
 const FX='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>';
 const orig=buildTL;
 function wrapped(){const r=orig.apply(this,arguments);
  document.querySelectorAll("#names .lrow").forEach(row=>{if(row.querySelector(".lfx"))return;const id=+row.dataset.id;const b=document.createElement("button");b.className="lb lfx";b.dataset.id=id;b.title="تأثير على الطبقة (بيحدد عناصرها ويفتح التأثيرات)";b.innerHTML=FX;
   b.onclick=e=>{e.stopPropagation();fxLayer(id)};const lk=row.querySelector(".llk");const host=(lk&&lk.parentNode)||row;host.insertBefore(b,lk?lk.nextSibling:null)});
  return r}
 function fxLayer(id){const ids=S.clips.filter(c=>c.track===id).map(c=>c.id);const tr=S.tracks.find(t=>t.id===id);
  if(!ids.length){toast("الطبقة فاضية، مفيش عناصر نطبّق عليها تأثير");return}
  setSel(ids,ids[ids.length-1]);try{tab="fx";buildTabs();buildGrid()}catch(_){}
  toast("اتحددت "+ids.length+" عنصر من «"+(tr?tr.n:"")+"»، اختار التأثير من التبويب")}
 buildTL=wrapped;window.buildTL=wrapped;
 btn.onclick=()=>{on=!on;paint()};
 paint();wrapped();
 window.HDRC={toggle:()=>{on=!on;paint()},fxLayer,get on(){return on}};
})();
