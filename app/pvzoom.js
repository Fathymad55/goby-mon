/* pvzoom.js — زووم المعاينة لحد 1000% (عجلة الماوس حوالين المؤشر / قرص بإصبعين / أزرار + و − / ملاءمة).
   السحب: زر الماوس الأوسط أو Alt+سحب أو Shift+سحب. تحويل CSS على المعاينة بس — مفيش أي تأثير على التصدير أو الليّ أوت. */
(function(){
 const prev=document.getElementById("prev"),stage=document.getElementById("stage");if(!prev||!stage)return;
 const Z={z:1,px:0,py:0};window.PVZ=Z;
 prev.style.overflow="hidden";prev.style.position=prev.style.position||"relative";stage.style.transformOrigin="50% 50%";
 const lab=document.createElement("div");
 lab.id="pvzBar";lab.style.cssText="position:absolute;top:8px;left:8px;z-index:6;display:flex;gap:2px;align-items:center;direction:ltr;background:#0b0d12cc;border:1px solid #ffffff1a;border-radius:8px;padding:2px 4px;backdrop-filter:blur(4px)";
 lab.innerHTML='<button class="ds-btn" style="min-width:0;flex:0 0 auto;width:24px;height:22px;padding:0;font-size:14px;line-height:20px;overflow:visible" id="pvzM" title="تصغير">−</button><span id="pvzL" style="min-width:48px;text-align:center;font-size:12px;color:var(--mu,#aaa)">100%</span><button class="ds-btn" style="min-width:0;flex:0 0 auto;width:24px;height:22px;padding:0;font-size:14px;line-height:20px;overflow:visible" id="pvzP" title="تكبير">+</button><button class="ds-btn" style="min-width:0;flex:0 0 auto;white-space:nowrap;height:22px;padding:0 10px;font-size:11px;line-height:1" id="pvzF" title="ملاءمة / إعادة ضبط">ملاءمة</button><button class="ds-btn" style="min-width:0;flex:0 0 auto;white-space:nowrap;height:22px;padding:0 10px;font-size:11px;line-height:1" id="pvzPan" title="تحريك المعاينة بالسحب — مقفول افتراضيًا">ثابتة</button>';
 prev.appendChild(lab);
 /* قفل التحريك: افتراضيًا المعاينة ثابتة في مكانها، والزوم بس (ومن غير أي إزاحة) */
 let PANON=false;try{PANON=localStorage.getItem("pv_pan")==="1"}catch(_){}
 function paintPan(){const b=document.getElementById("pvzPan");if(!b)return;b.textContent=PANON?"تحريك":"ثابتة";b.style.color=PANON?"#ffd479":"#9fe6b4";b.title=PANON?"المعاينة بتتحرك بالسحب — دوس للقفل":"المعاينة ثابتة في مكانها — دوس للسماح بالسحب"}
 function apply(){if(!PANON){Z.px=0;Z.py=0}
  stage.style.transform=Z.z===1&&!Z.px&&!Z.py?"":`translate(${Z.px}px,${Z.py}px) scale(${Z.z})`;document.getElementById("pvzL").textContent=Math.round(Z.z*100)+"%"}
 function center(){const r=stage.getBoundingClientRect();return{x:r.left+r.width/2-Z.px,y:r.top+r.height/2-Z.py}}
 function zoomAt(f,cx,cy){const z2=Math.max(.25,Math.min(10,Z.z*f));
  if(PANON){const c=center(),k=z2/Z.z;Z.px=(cx-c.x)-((cx-c.x)-Z.px)*k;Z.py=(cy-c.y)-((cy-c.y)-Z.py)*k}
  Z.z=z2;if(Math.abs(Z.z-1)<.02){Z.z=1;Z.px=Z.py=0}apply()}
 function fit(){Z.z=1;Z.px=Z.py=0;apply()}
 function mid(){const r=prev.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
 const panBtn=document.getElementById("pvzPan");
 if(panBtn)panBtn.onclick=()=>{PANON=!PANON;try{localStorage.setItem("pv_pan",PANON?"1":"0")}catch(_){}paintPan();apply();try{toast(PANON?"التحريك اتفتح — اسحب المعاينة":"المعاينة اتقفلت في مكانها")}catch(_){}}
 paintPan();
 prev.addEventListener("wheel",e=>{e.preventDefault();const m=mid();zoomAt(e.deltaY<0?1.15:1/1.15,PANON?e.clientX:m[0],PANON?e.clientY:m[1])},{passive:false});
 document.getElementById("pvzP").onclick=()=>zoomAt(1.3,...mid());
 document.getElementById("pvzM").onclick=()=>zoomAt(1/1.3,...mid());
 document.getElementById("pvzF").onclick=fit;
 let pan=null;
 prev.addEventListener("pointerdown",e=>{if(e.target.closest("#pvzBar"))return;if(!PANON)return;if(e.button===1||e.altKey||e.shiftKey){e.preventDefault();e.stopPropagation();pan={x:e.clientX,y:e.clientY,px:Z.px,py:Z.py};try{prev.setPointerCapture(e.pointerId)}catch(_){}}},true);
 prev.addEventListener("pointermove",e=>{if(!pan)return;Z.px=pan.px+e.clientX-pan.x;Z.py=pan.py+e.clientY-pan.y;apply()});
 /* إصبع واحد = تحريك المعاينة زي الماوس بالظبط */
 let tp=null;
 prev.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")return;if(e.target.closest("#pvzBar"))return;if(!PANON)return;
  if(tp===null){tp={x:e.clientX,y:e.clientY,px:Z.px,py:Z.py,moved:0};try{prev.setPointerCapture(e.pointerId)}catch(_){}}},{passive:true});
 prev.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||!tp)return;
  const dx=e.clientX-tp.x,dy=e.clientY-tp.y;tp.moved+=Math.abs(dx)+Math.abs(dy);
  if(tp.moved>4){Z.px=tp.px+dx;Z.py=tp.py+dy;apply();e.preventDefault()}},{passive:false});
 const tpend=e=>{if(e.pointerType!=="mouse")tp=null};
 prev.addEventListener("pointerup",tpend);prev.addEventListener("pointercancel",tpend);
 const end=()=>{pan=null};prev.addEventListener("pointerup",end);prev.addEventListener("pointercancel",end);
 prev.addEventListener("auxclick",e=>{if(e.button===1)e.preventDefault()});
 // قرص بإصبعين
 let pt=new Map(),d0=0;
 prev.addEventListener("touchmove",e=>{if(e.touches.length===2){e.preventDefault();const a=e.touches[0],b=e.touches[1],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  if(d0)zoomAt(d/d0,(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2);d0=d}},{passive:false});
 prev.addEventListener("touchend",()=>{d0=0});
 addEventListener("load",()=>{try{MODS.register("pvzoom",{label:"زووم المعاينة"})}catch(e){}});
})();
