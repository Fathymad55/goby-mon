/* qmode.js — أوضاع الجودة: اقتصادي / متوازن / احترافي.
   بتغيّر حاجتين بس (وبنقولها بصراحة): دقة المعاينة (ربع / نص / كاملة) وبت-ريت تصدير MP4 السريع (x0.6 / x1 / x1.8).
   متحفوظ في إعدادات المتصفح (montage_qmode). مش بيغيّر ملفات المشروع. */
(function(){
 const K="montage_qmode",M={eco:{n:"اقتصادي",q:.25,br:.6,d:"معاينة ربع الدقة، تصدير أخف وأصغر"},bal:{n:"متوازن",q:.5,br:1,d:"معاينة نص الدقة، تصدير عادي"},pro:{n:"احترافي",q:1,br:1.8,d:"معاينة كاملة، تصدير بجودة أعلى وحجم أكبر"}};
 const get=()=>M[localStorage.getItem(K)]?localStorage.getItem(K):"bal";
 function apply(k,fromUser){const m=M[k];window.QBR=m.br;
  if(fromUser||localStorage.getItem(K)){try{S.q=m.q;if(typeof qLabel==="function")qLabel();if(typeof sizeCanvas==="function")sizeCanvas();if(typeof req==="function")req()}catch(e){}}}
 function set(k){localStorage.setItem(K,k);apply(k,true);try{const m2=M[k];if(window.pqSet)pqSet(m2.q,true);else{localStorage.setItem("goby_pq",String(m2.q));localStorage.setItem("goby_pq_manual","1")}}catch(e){}}
 function ui(){if(typeof insp!=="function"||insp.__qm)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#qmBox"))return;
   const cur=get();
   el.insertAdjacentHTML("beforeend",DS.card({title:"جودة الشغل",body:`<div id="qmBox" class="ds-acts">${Object.keys(M).map(k=>`<button class="ds-btn${k===cur?" on":""}" data-k="${k}" style="${k===cur?"outline:2px solid #ffc442":""}">${M[k].n}</button>`).join("")}</div><p class="ds-note" id="qmN">${M[cur].d}. بيغيّر دقة المعاينة وبت-ريت التصدير السريع بس.</p>`}));
   el.querySelectorAll("#qmBox button").forEach(b=>b.onclick=()=>{set(b.dataset.k);insp()})});
  insp.__qm=1;window.insp=insp}
 try{ui()}catch(e){console.error("qmode ui",e)}
 window.QMODE={get,set,M,apply};
 addEventListener("load",()=>{try{MODS.register("qmode",{label:"أوضاع الجودة"})}catch(e){}; if(localStorage.getItem(K)&&!(window.pqManual&&pqManual()))apply(get(),false);else window.QBR=1});
})();
