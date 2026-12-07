/* edit6.js — محرر اختصارات حقيقي. كود أصلي بتاعنا.
   كل اختصار ليه افتراضي من كود التطبيق، وتقدر تغيّره وتتحفظ على الجهاز،
   والاختصار القديم بيتبطّل لوحده عشان مفيش تعارض. الواجهة بتظهر جوه الإعدادات > الاختصارات. */
(function(){
 if(window.KEYS)return;
 const KSTORE="goby.keys";
 const K=[];
 function add(id,label,def,run,own){K.push({id,label,def,run,own:!!own})}
 const G=n=>{try{return window[n]}catch(e){return null}};
 add("play","تشغيل / إيقاف","Space",()=>{try{S.playing?pause():play()}catch(e){}});
 add("split","قص عند المؤشر","KeyS",()=>{const f=G("split");f&&f()});
 add("trimL","قص قبل المؤشر","KeyQ",()=>{const f=G("trimTo");f&&f("l")});
 add("trimR","قص بعد المؤشر","KeyW",()=>{const f=G("trimTo");f&&f("r")});
 add("ripple","حذف وسد الفراغ","KeyR",()=>{const f=G("ripple");f&&f()});
 add("del","حذف المحدد","Delete",()=>{const f=G("delSel");f&&f()});
 add("left","إطار للخلف","ArrowLeft",()=>{const f=G("seek");f&&f(S.t-1/30)});
 add("right","إطار للأمام","ArrowRight",()=>{const f=G("seek");f&&f(S.t+1/30)});
 add("zin","تكبير التايم لاين","Equal",()=>{const f=G("setZ");f&&f(S.zoom*1.3)});
 add("zout","تصغير التايم لاين","Minus",()=>{const f=G("setZ");f&&f(S.zoom/1.3)});
 add("undo","تراجع","Ctrl+KeyZ",()=>{const f=G("undo");f&&f()});
 add("redo","إعادة","Ctrl+Shift+KeyZ",()=>{const f=G("redoStep");f&&f()});
 add("copy","نسخ الكليب","Ctrl+KeyC",()=>{const f=G("copySel");if(f)return f();const c=typeof sel==="function"?sel():null;if(c&&window.clipboard!==undefined){}});
 add("paste","لصق","Ctrl+KeyV",()=>{const f=G("pasteClip");f&&f()});
 add("dup","تكرار بعده","Ctrl+Shift+KeyD",()=>{const f=G("dup");f&&f()});
 add("dupStack","نسخة فوقه","Ctrl+KeyD",()=>{const f=G("dupStack");f&&f()});
 add("mark","علامة عند المؤشر","KeyM",()=>{if(window.EDIT4)EDIT4.add(S.t);toast("علامة عند "+S.t.toFixed(2)+"ث")});
 add("group","مجموعة من المحدد","Ctrl+KeyG",()=>{if(window.EDIT5)EDIT5.group()});
 add("ungroup","فك المجموعة","Ctrl+Shift+KeyG",()=>{if(window.EDIT5)EDIT5.ungroup()});
 add("safe","مساحات الأمان (تيك توك / ريلز)","Shift+KeyS",()=>{if(window.SAFEAREA)SAFEAREA.toggle()});
 add("freeze","فريز فريم عند المؤشر","KeyF",()=>{const f=G("FREEZE");if(f)f.freeze(null,2).then(r=>{if(r&&r.err)toast(r.err)})},true);
 add("exp","نافذة التصدير","Ctrl+KeyE",()=>{const f=G("expDialog");f&&f()},true);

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
