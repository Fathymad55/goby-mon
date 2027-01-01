/* edit6.js — محرر اختصارات حقيقي. كود أصلي بتاعنا.
   كل اختصار ليه افتراضي من كود التطبيق، وتقدر تغيّره وتتحفظ على الجهاز،
   والاختصار القديم بيتبطّل لوحده عشان مفيش تعارض. الواجهة بتظهر جوه الإعدادات > الاختصارات. */
(function(){
 if(window.KEYS)return;
 const KSTORE="goby.keys";
 const K=[];
 function add(id,label,def,run,own){K.push({id,label,def,run,own:!!own})}
 const G=n=>{try{return window[n]}catch(e){return null}};
 /* الجدول القديم (٢٣ اختصار) اتشال: كان جدول تاني بافتراضيات مختلفة
    (تجميع Ctrl+G، تكرار Ctrl+Shift+D، نسخة فوق Ctrl+D) وبيتعارض مع السجل
    الحقيقي في gm-keys.js. الاختصارات كلها بقت من GMKEYS.commands، والملف ده
    بقى بس الغلاف القديم اللي window.KEYS بيتعمل منه قبل ما gm-keys يحل محله. */
 const NAME={Space:"مسافة",Delete:"Delete",Backspace:"Backspace",ArrowLeft:"←",ArrowRight:"→",ArrowUp:"↑",ArrowDown:"↓",Equal:"=",Minus:"-",Comma:",",Period:".",Slash:"/",Semicolon:"؛",Quote:"'",BracketLeft:"[",BracketRight:"]",Backslash:"\\",Enter:"Enter",Tab:"Tab",Escape:"Esc",NumpadAdd:"+ (رقمي)",NumpadSubtract:"- (رقمي)",NumpadEnter:"Enter (رقمي)"};
 function pretty(code){
  if(!code)return "—";
  return code.split("+").map(p=>{
   if(p==="Ctrl")return "Ctrl"; if(p==="Shift")return "Shift"; if(p==="Alt")return "Alt";
   if(NAME[p])return NAME[p];
   if(/^Key[A-Z]$/.test(p))return p.slice(3);
   if(/^Digit\d$/.test(p))return p.slice(5);
   if(/^F\d{1,2}$/.test(p))return p;
   return p;
  }).join(" + ");
 }
 let custom={};
 try{custom=JSON.parse(localStorage.getItem(KSTORE)||"{}")||{}}catch(e){custom={}}
 function save(){try{localStorage.setItem(KSTORE,JSON.stringify(custom))}catch(e){}}
 function eff(k){return custom[k.id]||k.def}
 function comboOf(e){
  const c=[]; if(e.ctrlKey||e.metaKey)c.push("Ctrl"); if(e.shiftKey)c.push("Shift"); if(e.altKey)c.push("Alt");
  c.push(e.code||e.key); return c.join("+");
 }
 function byCombo(cb){return K.find(k=>eff(k)===cb)||null}
 /* التقاط: بنعمل الاختصار المخصص، وبنسدّ الافتراضي القديم لو اتغيّر */
 function onKey(e){
  const t=e.target;
  if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
  if(window.KEYS&&KEYS._capture){e.preventDefault();e.stopImmediatePropagation();KEYS._capture(comboOf(e),e);return}
  const cb=comboOf(e);
  const hit=K.find(k=>eff(k)===cb&&eff(k)!==k.def);
  if(hit){e.preventDefault();e.stopImmediatePropagation();try{hit.run()}catch(x){};return}
  const own=K.find(k=>k.own&&eff(k)===cb);
  if(own){e.preventDefault();e.stopImmediatePropagation();try{own.run()}catch(x){};return}
  const stale=K.find(k=>k.def===cb&&eff(k)!==k.def);
  if(stale){e.preventDefault();e.stopImmediatePropagation();return}
 }
 window.addEventListener("keydown",onKey,true);
 function resetAll(){custom={};save();toast("الاختصارات رجعت للافتراضي")}
 function row(k,host){
  const r=document.createElement("div");r.className="row";r.style.cssText="display:flex;align-items:center;gap:6px;margin:5px 0";
  const lab=document.createElement("span");lab.textContent=k.label;lab.style.cssText="flex:1;font-size:12px";
  const chip=document.createElement("b");chip.textContent=pretty(eff(k));chip.style.cssText="flex:0 0 auto;white-space:nowrap;font:700 11px Cairo,system-ui;padding:3px 8px;border-radius:7px;border:1px solid #ffffff2a;background:#ffffff10;color:#e8eefc;min-width:64px;text-align:center;direction:ltr";
  const ch=document.createElement("button");ch.textContent="غيّر";ch.className="sbtn";ch.style.cssText="flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:56px;font-size:11px;padding:0 8px;white-space:nowrap";
  const rs=document.createElement("button");rs.textContent="افتراضي";rs.className="sbtn";rs.style.cssText="flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:56px;font-size:11px;padding:0 8px;white-space:nowrap";
  ch.onclick=()=>{
   chip.textContent="دوس المفتاح..."; chip.style.borderColor="#6c8cff";
   KEYS._capture=(cb,e)=>{
    if(e.code==="Escape"&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){KEYS._capture=null;chip.textContent=pretty(eff(k));chip.style.borderColor="#ffffff2a";return}
    if(["ShiftLeft","ShiftRight","ControlLeft","ControlRight","AltLeft","AltRight"].includes(e.code))return;
    const owner=K.find(o=>o!==k&&eff(o)===cb);
    if(owner){toast("الاختصار ده مستخدم عند «"+owner.label+"»");chip.textContent=pretty(eff(k));chip.style.borderColor="#ffffff2a";KEYS._capture=null;return}
    custom[k.id]=cb;save();KEYS._capture=null;chip.textContent=pretty(cb);chip.style.borderColor="#ffffff2a";toast("«"+k.label+"» بقى "+pretty(cb));
   };
  };
  rs.onclick=()=>{delete custom[k.id];save();chip.textContent=pretty(eff(k));toast("«"+k.label+"» رجع لـ "+pretty(k.def))};
  r.appendChild(lab);r.appendChild(chip);r.appendChild(ch);r.appendChild(rs);host.appendChild(r);
 }
 const KEYS={_capture:null,list:K,eff,pretty,reset:resetAll,
  renderInto:function(host){
   host.querySelectorAll(".krow").forEach(x=>x.remove());
   const wrap=document.createElement("div");wrap.className="krow";
   const p=document.createElement("p");p.textContent="دوس «غيّر» وبعدين اضغط المفتاح الجديد (Esc يلغي). الاختصار القديم بيتبطّل لوحده، واللي مش متغيّر بيفضل زي ما هو. بيتحفظ على الجهاز.";
   p.style.cssText="margin:0 0 6px;color:var(--mu);font-size:11px;line-height:1.7";wrap.appendChild(p);
   K.forEach(k=>row(k,wrap));
   const b=document.createElement("button");b.className="sbtn";b.textContent="كل الافتراضي";b.style.cssText="margin-top:8px";b.onclick=resetAll;wrap.appendChild(b);
   host.appendChild(wrap);
   return wrap;
  }
 };
 window.KEYS=KEYS;
})();
