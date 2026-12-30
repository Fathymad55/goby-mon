/* فاصل قابل للسحب بين المعاينة والتايم لاين: لمس أو ماوس، بيتحفظ، ضغطتين = رجوع للافتراضي. كود أصلي بتاعنا. */
(function(){
 if(window.SPLIT)return;const app=document.getElementById("app"),top=document.getElementById("top"),tl=document.getElementById("tl");if(!app||!top||!tl)return;
 const KEY="goby_split_frac";let frac=null;try{const v=parseFloat(localStorage.getItem(KEY));if(v>0&&v<1)frac=v}catch(_){}
 const st=document.createElement("style");document.head.appendChild(st);
 const bar=document.createElement("div");bar.id="splitBar";bar.title="اسحب لتكبير/تصغير المعاينة والتايم لاين. ضغطتين: رجوع للافتراضي";
 bar.innerHTML='<i></i>';document.body.appendChild(bar);
 const css=document.createElement("style");css.textContent="#splitBar{position:fixed;left:0;right:0;height:22px;z-index:14;display:flex;align-items:center;justify-content:center;touch-action:none;cursor:row-resize;margin-top:-11px}#splitBar i{width:54px;height:5px;border-radius:3px;background:#8a93c9aa;box-shadow:0 0 0 1px #0008;transition:background .15s}#splitBar:hover i,#splitBar.on i{background:#6c8cff}";document.head.appendChild(css);
 const total=()=>app.getBoundingClientRect().height,topH=()=>top.getBoundingClientRect().height;
 const lim=p=>{const T=total(),t=topH();return Math.max(90,Math.min(T-t-130,p))};
 function place(){const r=document.getElementById("prev");const t=topH();let y;
  if(frac==null){const p=document.getElementById("prev");y=p?p.getBoundingClientRect().bottom:t+200}else y=t+lim(frac*(total()-t));
  bar.style.top=y+"px"}
 function apply(){if(frac==null){st.textContent="";place();return}const t=topH(),P=lim(frac*(total()-t));
  st.textContent="#app{grid-template-rows:"+t+"px "+P+"px minmax(0,1fr)!important}";place()}
 let rz=0;const poke=()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{dispatchEvent(new Event("resize"))})};
 let dragging=false;
 bar.addEventListener("pointerdown",e=>{e.preventDefault();dragging=true;bar.classList.add("on");try{bar.setPointerCapture(e.pointerId)}catch(_){};});
 bar.addEventListener("pointermove",e=>{if(!dragging)return;const t=topH();frac=lim(e.clientY-t)/(total()-t);apply();poke()});
 const end=()=>{if(!dragging)return;dragging=false;bar.classList.remove("on");try{localStorage.setItem(KEY,String(frac))}catch(_){}poke()};
 bar.addEventListener("pointerup",end);bar.addEventListener("pointercancel",end);
 function reset(){frac=null;try{localStorage.removeItem(KEY)}catch(_){}apply();poke();try{toast("رجّعت حجم المعاينة والتايم لاين للافتراضي")}catch(_){}}
 bar.addEventListener("dblclick",reset);
 let lt=0,lx=0,ly=0;bar.addEventListener("pointerup",e=>{if(e.pointerType==="mouse")return;const n=Date.now();if(n-lt<350&&Math.hypot(e.clientX-lx,e.clientY-ly)<20){lt=0;reset()}else{lt=n;lx=e.clientX;ly=e.clientY}});
 addEventListener("resize",()=>{apply()});addEventListener("orientationchange",()=>setTimeout(apply,200));
 setTimeout(apply,300);setTimeout(apply,1500);
 window.SPLIT={set:f=>{frac=f;apply();poke()},reset,get frac(){return frac}};
})();
