/* قائمة تأثيرات مناسبة لنوع العنصر + لوحة إعدادات في أعلى اليسار. كود أصلي بتاعنا. */
(function(){
 if(window.FXMENU||typeof showCM!=="function"||!window.EFX)return;
 const css=document.createElement("style");css.textContent=`
 #fxPanel{position:fixed;left:8px;top:50px;z-index:66;width:min(250px,86vw);max-height:60vh;overflow:auto;background:var(--p1);border:1px solid var(--ac);border-radius:14px;box-shadow:0 14px 40px #000c;padding:10px;display:none;direction:rtl}
 #fxPanel h4{margin:0 0 8px;font-size:13px;display:flex;justify-content:space-between;align-items:center}
 #fxPanel label{display:block;font-size:11px;color:var(--mu);margin:6px 0 2px}
 #fxPanel input[type=range]{width:100%}#fxPanel select{width:100%}
 #fxPanel .row{display:flex;gap:6px;margin-top:10px}#fxPanel .row button{flex:1;padding:6px;border-radius:8px}
 #cm .fxsec{width:100%;text-align:center;font-size:11px;color:var(--mu);padding:4px;border-top:1px solid var(--ln)}`;
 document.head.appendChild(css);
 const P=document.createElement("div");P.id="fxPanel";document.body.appendChild(P);
 const close=()=>{P.style.display="none"};
 let snapped=0;
 function panel(title,rows,onRemove){snapped=0;P.innerHTML="";const h=document.createElement("h4");h.innerHTML="<span>"+title+"</span>";const x=document.createElement("button");x.textContent="×";x.onclick=close;h.appendChild(x);P.appendChild(h);
  rows.forEach(r=>{const l=document.createElement("label");l.textContent=r.l;P.appendChild(l);
   if(r.opts){const s=document.createElement("select");for(const k in r.opts){const o=document.createElement("option");o.value=k;o.textContent=r.opts[k];if(String(r.get())===k)o.selected=true;s.appendChild(o)}s.onchange=()=>{if(!snapped++)snap();r.set(s.value);req()};P.appendChild(s)}
   else{const i=document.createElement("input");i.type="range";i.min=r.min;i.max=r.max;i.step=r.step;i.value=r.get();const v=document.createElement("span");v.style.cssText="font-size:10px;color:var(--mu);margin-inline-start:6px";v.textContent=(+i.value).toFixed(2);l.appendChild(v);i.oninput=()=>{if(!snapped++)snap();r.set(+i.value);v.textContent=(+i.value).toFixed(2);req()};P.appendChild(i)}});
  const row=document.createElement("div");row.className="row";if(onRemove){const b=document.createElement("button");b.textContent="إزالة التأثير";b.onclick=()=>{snap();onRemove();close();insp();req()};row.appendChild(b)}
  const ok=document.createElement("button");ok.textContent="تم";ok.onclick=close;row.appendChild(ok);P.appendChild(row);P.style.display="block"}
 function applyEfx(c,k){const sp=EFX.SPEC[k];snap();c.p=c.p||{};c.p.efx=c.p.efx||{};c.p.efx[k]=Object.assign({},sp.d,c.p.efx[k]||{},{on:true});req();insp();
  panel(sp.n,sp.c.map(r=>Array.isArray(r[2])||typeof r[2]==="object"&&r[2]!==null&&!Array.isArray(r[2])?{l:r[1],opts:r[2],get:()=>c.p.efx[k][r[0]],set:v=>{c.p.efx[k][r[0]]=v}}:{l:r[1],min:r[2],max:r[3],step:r[4],get:()=>c.p.efx[k][r[0]],set:v=>{c.p.efx[k][r[0]]=v}}),()=>{c.p.efx[k].on=false})}
 function applyFilt(c,k){snap();c.filt=k;req();insp();panel("فلتر: "+FILT[k][0],[],()=>{c.filt=null})}
 function volPanel(c){panel("مستوى الصوت",[{l:"المستوى",min:0,max:2,step:.01,get:()=>c.p.vol??1,set:v=>{c.p.vol=v}}])}
 function applyTr(c,key,k){snap();c[key]=k;if(!(c.trD>0))c.trD=.5;req();insp();const lab=key==="trIn"?"دخول":"خروج";panel(lab+": "+(TRANS[k].n||k),[{l:"مدة (ثانية)",min:.1,max:Math.min(3,Math.max(.2,c.dur/2)),step:.05,get:()=>c.trD,set:v=>{c.trD=v}}],()=>{c[key]="none"})}
 function applyTA(c,key,k){snap();c.p=c.p||{};c.p[key]=k;if(!c.p.animD)c.p.animD=.6;req();insp();panel((key==="anim"?"دخول النص: ":"خروج النص: ")+((TANIM[k]&&(TANIM[k].n||TANIM[k][0]))||k),[{l:"مدة الأنيميشن (ثانية)",min:.1,max:2,step:.05,get:()=>c.p.animD,set:v=>{c.p.animD=v}}],()=>{c.p[key]="none"})}
 function applyA12(c,k){snap();c.p=c.p||{};c.p.a12=Object.assign({},c.p.a12||{},{k});req();insp();const D=A12.DEF||{amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0};
  const R=[["amp","المسافة/الحجم",.3,2,.05],["ex","مبالغة",.3,2,.05],["sq","ضغط وتمدد",0,1.5,.05],["an","توقّع",0,1,.05],["ft","متابعة وتجاوز",0,1,.05],["ar","قوس الحركة",0,1,.05],["sec","حركة ثانوية",0,1,.05],["sp","السرعة",.3,3,.05],["d0","تأخير البداية (ث)",0,5,.1]];
  panel("حركة: "+A12.PRE[k].n,R.map(r=>({l:r[1],min:r[2],max:r[3],step:r[4],get:()=>c.p.a12[r[0]]??({amp:1,ex:1,sq:.7,an:.6,ft:.5,ar:.5,sec:.5,sp:1,d0:0})[r[0]],set:v=>{c.p.a12[r[0]]=v}})),()=>{delete c.p.a12})}
 const visual=c=>["text","shape","media","bg"].includes(c.type);
 const orig=showCM;
 function wrapped(x,y,c){orig(x,y,c);
  const b=document.createElement("button");b.innerHTML="<b style=\"width:24px\">"+IG("sparkle",14)+"</b><span>تأثيرات تناسب «"+(c.type==="audio"?"الصوت":"العنصر")+"»</span>";
  b.onclick=()=>subMenu(x,y,c);cm.insertBefore(b,cm.firstChild);cm.style.top=Math.min(y,innerHeight-cm.offsetHeight-8)+"px"}
 function subMenu(x,y,c){cm.innerHTML="";cm.style.display="flex";const g=document.createElement("div");g.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:6px;max-height:320px;overflow:auto;width:100%";
  const add=(t,f)=>{const b=document.createElement("button");b.textContent=t;b.onclick=()=>{hideCM();f()};g.appendChild(b)};
  const sec=t=>{const d=document.createElement("div");d.className="fxsec";d.style.gridColumn="1/-1";d.textContent=t;g.appendChild(d)};
  if(c.type==="audio"){sec("صوت: ده المتاح فعلًا للصوت");add("مستوى الصوت",()=>volPanel(c));add("تسريع ×2",()=>spd(c,2));add("إبطاء ÷2",()=>spd(c,.5));add(c.p.rev?"إلغاء العكس":"عكس الصوت",()=>{snap();c.p.rev=!c.p.rev;c.rb=null;insp();req()})}
  else if(visual(c)){sec("مؤثرات حركة وشكل");for(const k in EFX.SPEC)add(EFX.SPEC[k].n,()=>applyEfx(c,k));sec("فلاتر لون");for(const k in FILT)add(FILT[k][0],()=>applyFilt(c,k));
   if(["text","media","shape"].includes(c.type)){
    const nm=(o,k)=>o&&(o.n||o[0])||k;
    sec("دخول");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;add(nm(TRANS[k],k),()=>applyTr(c,"trIn",k))}
    sec("خروج");for(const k in TRANS){if(k==="none"||TRANS[k].gl!==undefined)continue;add(nm(TRANS[k],k),()=>applyTr(c,"trOut",k))}
    if(c.type==="text"&&typeof TANIM==="object"){sec("أنيميشن النص (دخول)");for(const k in TANIM){if(k==="none")continue;add(nm(TANIM[k],k),()=>applyTA(c,"anim",k))}sec("أنيميشن النص (خروج)");for(const k in TANIM){if(k==="none")continue;add(nm(TANIM[k],k),()=>applyTA(c,"animOut",k))}}
    if(window.A12){sec("حركة بمبادئ الأنيمشن (فيزياء)");for(const k in A12.PRE)add(A12.PRE[k].n,()=>applyA12(c,k))}}}
  else{sec("مفيش تأثيرات مناسبة للنوع ده");}
  // أقسام مطوية: دوس على العنوان يفتح/يقفل
  const secs=[...g.querySelectorAll(".fxsec")];secs.forEach((d,i)=>{const kids=[];let n=d.nextElementSibling;while(n&&!n.classList.contains("fxsec")){kids.push(n);n=n.nextElementSibling}
   const set=o=>{kids.forEach(k=>k.style.display=o?"":"none");d.textContent=(o?"▾ ":"▸ ")+d.dataset.t+" ("+kids.length+")"};d.dataset.t=d.textContent;d.style.cursor="pointer";d.style.fontWeight="800";d.style.color="var(--tx)";d.onclick=()=>set(kids[0]&&kids[0].style.display==="none");set(i===0)});
  cm.appendChild(g);cm.style.top=Math.min(y,innerHeight-cm.offsetHeight-8)+"px"}
 showCM=wrapped;window.showCM=wrapped;
 window.FXMENU={panel,applyEfx,applyFilt,applyTr,applyTA,applyA12};
})();
