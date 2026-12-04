/* تحديد بالمربع على التايم لاين + سحب المجموعة. كود أصلي بتاعنا. لمس: ضغطة طويلة على فراغ. ماوس: سحب من فراغ. */
(function(){
 if(window.MARQ||typeof lanes==="undefined"||typeof setSel!=="function")return;
 const sc=document.getElementById("scroll");
 const box=document.createElement("div");box.id="marqbox";
 box.style.cssText="position:fixed;display:none;z-index:60;border:1.5px solid #6c8cff;background:#6c8cff30;border-radius:4px;pointer-events:none";
 document.body.appendChild(box);
 let st=null; // {x0,y0,x,y,mode}
 const hitClips=()=>{const l=Math.min(st.x0,st.x),r=Math.max(st.x0,st.x),t=Math.min(st.y0,st.y),b=Math.max(st.y0,st.y);const ids=[];
  lanes.querySelectorAll(".clip").forEach(el=>{const q=el.getBoundingClientRect();if(q.right<l||q.left>r||q.bottom<t||q.top>b)return;const c=S.clips.find(k=>k.id==+el.dataset.id);if(!c)return;const tr=S.tracks.find(x=>x.id===c.track);if(tr&&(tr.lock||tr.hid))return;ids.push(c.id)});return ids};
 const paint=()=>{const l=Math.min(st.x0,st.x),t=Math.min(st.y0,st.y);Object.assign(box.style,{display:"block",left:l+"px",top:t+"px",width:Math.abs(st.x-st.x0)+"px",height:Math.abs(st.y-st.y0)+"px"});
  const ids=hitClips();lanes.querySelectorAll(".clip").forEach(el=>el.classList.toggle("marqhit",ids.includes(+el.dataset.id)))};
 let auto=0;
 const edge=()=>{if(!st)return;const q=sc.getBoundingClientRect();let dx=0,dy=0;if(st.x>q.right-30)dx=14;else if(st.x<q.left+30)dx=-14;if(st.y>q.bottom-24)dy=12;else if(st.y<q.top+24)dy=-12;if(dx||dy){sc.scrollLeft+=dx;sc.scrollTop+=dy;paint()}};
 function begin(x,y,mode){st={x0:x,y0:y,x,y,mode,add:false};box.style.display="none";clearInterval(auto);auto=setInterval(edge,60)}
 function move(x,y){if(!st)return;st.x=x;st.y=y;paint()}
 function end(commit){if(!st)return;clearInterval(auto);const ids=commit?hitClips():[];box.style.display="none";lanes.querySelectorAll(".marqhit").forEach(el=>el.classList.remove("marqhit"));
  const add=st.add;st=null;
  if(commit){const cur=add?(S.msel||[]):[];const all=[...new Set([...cur,...ids])];if(all.length){setSel(all,all[all.length-1]);toast(all.length+" عنصر اتحددوا بالمربع")}else{setSel([],null);toast("مفيش عناصر جوه المربع")}}}
 const emptyLane=t=>t.classList&&t.classList.contains("lane");
 // ماوس
 lanes.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0||!emptyLane(e.target))return;
  const x0=e.clientX,y0=e.clientY;let on=false;
  const mv=ev=>{if(!on&&Math.hypot(ev.clientX-x0,ev.clientY-y0)>6){on=true;begin(x0,y0,"mouse");st.add=ev.shiftKey||ev.ctrlKey||ev.metaKey}if(on)move(ev.clientX,ev.clientY)};
  const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);if(on){end(true);window.__marqSwallow=Date.now()}};
  addEventListener("pointermove",mv);addEventListener("pointerup",up)},true);
 // لمس: ضغطة طويلة على فراغ
 let tt=null,t0=null;
 lanes.addEventListener("touchstart",e=>{clearTimeout(tt);if(e.touches.length!==1||!emptyLane(e.target)){t0=null;return}
  const p=e.touches[0];t0={x:p.clientX,y:p.clientY};
  tt=setTimeout(()=>{if(!t0)return;begin(t0.x,t0.y,"touch");try{navigator.vibrate&&navigator.vibrate(15)}catch(_){}paint();toast("اسحب لتحديد عناصر")},450)},{passive:true});
 lanes.addEventListener("touchmove",e=>{const p=e.touches[0];if(st&&st.mode==="touch"){e.preventDefault();move(p.clientX,p.clientY);return}
  if(t0&&Math.hypot(p.clientX-t0.x,p.clientY-t0.y)>8){clearTimeout(tt);t0=null}},{passive:false});
 const tend=c=>e=>{clearTimeout(tt);t0=null;if(st&&st.mode==="touch")end(c)};
 lanes.addEventListener("touchend",tend(true));lanes.addEventListener("touchcancel",tend(false));
 // سحب مجموعة المحدد (تحريك في الزمن) لما أكتر من عنصر محدد
 lanes.addEventListener("pointerdown",e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;const el=e.target.closest(".clip");if(!el||e.target.classList.contains("l")||e.target.classList.contains("r"))return;
  const ids=S.msel||[];const id=+el.dataset.id;if(ids.length<2||!ids.includes(id))return;
  const L=ids.map(i=>S.clips.find(c=>c.id===i)).filter(c=>c&&!(S.tracks.find(t=>t.id===c.track)||{}).lock);if(L.length<2)return;
  e.stopImmediatePropagation();snap();const x0=e.clientX,s0=L.map(c=>c.start);let moved=false;const mn=Math.min(...s0);
  const mv=ev=>{const dt=Math.max(-mn,(ev.clientX-x0)/S.zoom);if(Math.abs(ev.clientX-x0)>3)moved=true;L.forEach((c,i)=>{c.start=s0[i]+dt;const q=lanes.querySelector('.clip[data-id="'+c.id+'"]');if(q)q.style.left=c.start*S.zoom+"px"});req()};
  const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);if(moved){L.forEach(c=>{if(c.start+c.dur>S.dur-1)S.dur=Math.ceil(c.start+c.dur+1)});
   const gr={};L.forEach(c=>{(gr[c.track]=gr[c.track]||[]).push(c)});let up=0,mk=0;
   Object.keys(gr).map(Number).sort((a,b)=>S.tracks.findIndex(t=>t.id===a)-S.tracks.findIndex(t=>t.id===b)).forEach(id=>{const g=gr[id];if(g.some(c=>!noOverlap(id,c)&&S.clips.some(o=>!L.includes(o)&&o.track===id&&o.start<c.start+c.dur-1e-6&&c.start<o.start+o.dur-1e-6))){const r=jumpUp(g,id);r.made?mk++:up++}});
   buildTL();insp();req();toast("اتحرك "+L.length+" عناصر مع بعض"+(up||mk?" — "+(up?up+" مجموعة طلعت لمسار فاضي فوق":"")+(mk?" "+mk+" مسار جديد":""):""))}};
  addEventListener("pointermove",mv);addEventListener("pointerup",up)},true);
 const css=document.createElement("style");css.textContent=".clip.marqhit{outline:2px solid #6c8cff;filter:brightness(1.25)}";document.head.appendChild(css);
 window.MARQ={begin,move,end,hitClips};
})();
