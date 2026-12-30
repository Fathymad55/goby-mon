// ===== المساحات الآمنة (Safe areas) =====
// طبقة إرشادات فوق البريفبو (مش جوه الفيديو، فمش بتتصدّر): آمن للحركة 90%،
// آمن للنص 80%، خطوط التلت، ومناطق واجهة تيك توك/ريلز/شورتس (يمين + تحت + فوق).
(function(){
 if(window.SAFEAREA)return;
 let on=false,ov=null;

 function build(){
  const stage=document.getElementById("stage");if(!stage)return null;
  if(ov&&ov.parentNode)return ov;
  ov=document.createElement("div");ov.id="saOv";
  ov.style.cssText="position:absolute;inset:0;pointer-events:none;display:none;z-index:6";
  ov.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="width:100%;height:100%;overflow:visible">'+
   '<rect x="5" y="5" width="90" height="90" fill="none" stroke="#5ad1ff" stroke-width=".45" stroke-dasharray="2 1.4" opacity=".9"/>'+
   '<rect x="10" y="10" width="80" height="80" fill="none" stroke="#ffd166" stroke-width=".45" stroke-dasharray="1.2 1.2" opacity=".95"/>'+
   '<line x1="33.33" y1="0" x2="33.33" y2="100" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="66.66" y1="0" x2="66.66" y2="100" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="0" y1="33.33" x2="100" y2="33.33" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="0" y1="66.66" x2="100" y2="66.66" stroke="#ffffff" stroke-width=".25" opacity=".28"/>'+
   '<line x1="50" y1="47" x2="50" y2="53" stroke="#fff" stroke-width=".5" opacity=".7"/>'+
   '<line x1="47" y1="50" x2="53" y2="50" stroke="#fff" stroke-width=".5" opacity=".7"/>'+
   // مناطق واجهة تيك توك / ريلز / شورتس
   '<rect x="82" y="52" width="16" height="40" fill="#ff3b6b" fill-opacity=".13" stroke="#ff3b6b" stroke-width=".4" opacity=".9"/>'+
   '<rect x="2" y="82" width="78" height="16" fill="#ff3b6b" fill-opacity=".13" stroke="#ff3b6b" stroke-width=".4" opacity=".9"/>'+
   '<rect x="2" y="2" width="96" height="8" fill="#ff3b6b" fill-opacity=".09" stroke="#ff3b6b" stroke-width=".35" opacity=".8"/>'+
   '</svg>'+
   '<div style="position:absolute;left:50%;bottom:3px;transform:translateX(-50%);font:700 10px/1 Cairo,sans-serif;color:#ffd166;background:#000a;padding:3px 7px;border-radius:6px;white-space:nowrap">آمن للنص 80% · آمن للحركة 90% · المناطق الحمرا = واجهة تيك توك/ريلز</div>';
  stage.appendChild(ov);
  return ov;
 }

 function sync(){
  const o=ov,stage=document.getElementById("stage"),cv=document.getElementById("cv");
  if(!o||!stage||!cv)return;
  const a=stage.getBoundingClientRect(),b=cv.getBoundingClientRect();
  if(!b.width||!b.height)return;
  o.style.left=(b.left-a.left)+"px";o.style.top=(b.top-a.top)+"px";
  o.style.width=b.width+"px";o.style.height=b.height+"px";o.style.inset="auto";
 }
 function apply(){
  const o=build();if(!o)return false;
  o.style.display=on?"block":"none";
  if(on)sync();
  const btn=document.getElementById("saBtn");
  if(btn)btn.style.background=on?"#6c8cff":"#0009";
  return on;
 }

 function toggle(v){
  on=(v===undefined)?!on:!!v;
  apply();
  try{localStorage.setItem("goby.safe",on?"1":"0")}catch(e){}
  try{toast(on?"مساحات الأمان ظاهرة (مش بتتصدّر)":"مساحات الأمان اتخفت")}catch(e){}
  return on;
 }

 function btn(){
  const stage=document.getElementById("stage");if(!stage||document.getElementById("saBtn"))return;
  const b=document.createElement("button");b.id="saBtn";b.type="button";b.textContent="⌗ آمن";
  b.title="مساحات الأمان ومناطق واجهة تيك توك (Shift+S) — إرشادات بس، مش بتتصدّر";
  b.style.cssText="position:absolute;top:6px;right:6px;z-index:7;font:700 10.5px/1 Cairo,sans-serif;color:#fff;background:#0009;border:1px solid #ffffff33;border-radius:8px;padding:5px 8px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();toggle()};
  stage.appendChild(b);
  apply();
  addEventListener("resize",()=>{if(on)sync()});
  setInterval(()=>{if(on)sync()},700);
 }

 function init(){
  try{on=localStorage.getItem("goby.safe")==="1"}catch(e){}
  btn();
  const comboOf=e=>{const c=[];if(e.ctrlKey||e.metaKey)c.push("Ctrl");if(e.shiftKey)c.push("Shift");if(e.altKey)c.push("Alt");c.push(e.code||e.key);return c.join("+")};
  const wantKey=()=>{try{const k=window.KEYS&&KEYS.list&&KEYS.list.find(x=>x.id==="safe");if(k&&KEYS.eff)return KEYS.eff(k)}catch(e){}return "Shift+KeyS"};
  addEventListener("keydown",e=>{
   const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="SELECT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
   if(comboOf(e)===wantKey()){e.preventDefault();toggle()}
  });
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",init);else init();
 window.SAFEAREA={toggle,get on(){return on},apply,build};
})();
