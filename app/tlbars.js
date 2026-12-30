/* شريطين تمرير ظاهرين للتايم لاين: أفقي (الوقت) ورأسي (المسارات)، بيتسحبوا بلمس وماوس، متزامنين مع التمرير والزوم. وبيزامن عمود أسماء المسارات مع التمرير الرأسي. كود أصلي بتاعنا. */
(function(){
 if(window.TLBARS)return;const sc=document.getElementById("scroll"),wrap=document.getElementById("tlwrap"),names=document.getElementById("names"),inner=document.getElementById("inner");
 if(!sc||!wrap||!names||!inner)return;wrap.style.position="relative";
 const css=document.createElement("style");css.textContent=`
 #scroll{scrollbar-width:none!important}#scroll::-webkit-scrollbar{display:none!important}
 #inner{margin-bottom:16px}
 #names{overflow:hidden;clip-path:inset(26px 0 0 0)}
 #names .lrow:first-child{margin-top:calc(0px - var(--sy,0px))}
 .tlbar{position:absolute;z-index:9;background:#ffffff0d;border-radius:7px;touch-action:none;user-select:none}
 .tlbar i{position:absolute;display:block;background:#8a93c9b8;border-radius:7px;box-shadow:0 0 0 1px #0007;touch-action:none;cursor:grab}
 .tlbar i:hover,.tlbar.on i{background:#6c8cff}
 .tlbar.off i{opacity:.35}
 #tlbH{height:12px}#tlbH i{top:1px;height:10px}
 #tlbV{width:12px}#tlbV i{left:1px;width:10px}`;
 document.head.appendChild(css);
 const H=document.createElement("div"),V=document.createElement("div");H.id="tlbH";V.id="tlbV";H.className=V.className="tlbar";
 const hi=document.createElement("i"),vi=document.createElement("i");H.appendChild(hi);V.appendChild(vi);wrap.appendChild(H);wrap.appendChild(V);
 const RULER=26;
 function layout(){const wr=wrap.getBoundingClientRect(),s=sc.getBoundingClientRect();
  H.style.left=(s.left-wr.left+2)+"px";H.style.width=(s.width-18)+"px";H.style.top=(s.bottom-wr.top-13)+"px";
  V.style.left=(s.right-wr.left-13)+"px";V.style.top=(s.top-wr.top+RULER+2)+"px";V.style.height=(s.height-RULER-18)+"px"}
 function upd(){layout();
  names.style.setProperty("--sy",sc.scrollTop+"px");
  const cw=sc.clientWidth,sw=sc.scrollWidth,tw=H.clientWidth;const tw_=Math.max(36,tw*cw/sw);const maxL=sw-cw;
  H.classList.toggle("off",maxL<=1);hi.style.width=Math.min(tw,tw_)+"px";hi.style.left=(maxL>1?sc.scrollLeft/maxL*(tw-tw_):0)+"px";
  const ch=sc.clientHeight-RULER,sh=sc.scrollHeight-RULER,th=V.clientHeight;const th_=Math.max(36,th*ch/Math.max(sh,1));const maxT=sh-ch;
  V.classList.toggle("off",maxT<=1);vi.style.height=Math.min(th,th_)+"px";vi.style.top=(maxT>1?sc.scrollTop/maxT*(th-th_):0)+"px"}
 sc.addEventListener("scroll",upd,{passive:true});addEventListener("resize",()=>setTimeout(upd,50));
 try{new ResizeObserver(upd).observe(inner);new ResizeObserver(upd).observe(sc)}catch(_){}
 setInterval(upd,700);
 function drag(el,thumb,axis){
  thumb.addEventListener("pointerdown",e=>{e.preventDefault();e.stopPropagation();el.classList.add("on");try{thumb.setPointerCapture(e.pointerId)}catch(_){}
   const p0=axis==="x"?e.clientX:e.clientY,s0=axis==="x"?sc.scrollLeft:sc.scrollTop;
   const mv=ev=>{const p=axis==="x"?ev.clientX:ev.clientY;
    if(axis==="x"){const tw=el.clientWidth-thumb.offsetWidth,maxL=sc.scrollWidth-sc.clientWidth;sc.scrollLeft=s0+(p-p0)*(tw>0?maxL/tw:0)}
    else{const th=el.clientHeight-thumb.offsetHeight,maxT=sc.scrollHeight-sc.clientHeight;sc.scrollTop=s0+(p-p0)*(th>0?maxT/th:0)}};
   const up=()=>{el.classList.remove("on");thumb.removeEventListener("pointermove",mv);thumb.removeEventListener("pointerup",up);thumb.removeEventListener("pointercancel",up)};
   thumb.addEventListener("pointermove",mv);thumb.addEventListener("pointerup",up);thumb.addEventListener("pointercancel",up)});
  el.addEventListener("pointerdown",e=>{if(e.target!==el)return;e.preventDefault();const r=thumb.getBoundingClientRect();
   if(axis==="x")sc.scrollLeft+=(e.clientX<r.left?-1:1)*sc.clientWidth*.85;else sc.scrollTop+=(e.clientY<r.top?-1:1)*sc.clientHeight*.85})}
 drag(H,hi,"x");drag(V,vi,"y");
 setTimeout(upd,200);upd();
 window.TLBARS={upd};
})();
