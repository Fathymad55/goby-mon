/* ==========================================================
   codeanim.js — كود حركة بيتطبّق على العنصر بجد
   تكتب كود JavaScript بنفسك (أو تكتب أمر بالعربي والبرنامج يحوّله كود)،
   والكود بيشتغل على الكليب في المعاينة وفي التصدير بنفس المسار — مش أوفرلاي ولا معاينة وهمية.
   الكود بيترجّع كائن فيه: dx, dy (نسبة من عرض/طول الكادر)، scale، rot (راديان)، alpha.
   بيتخزن جوه الكليب (c.ca) فبيتحفظ مع المشروع والأوتوسيف.
   ========================================================== */
(function(){
 if(window.CODEANIM||typeof drawClip!=="function")return;
 const orig=drawClip;
 const cache=new WeakMap();

 function compile(code){return new Function("t","dur","w","h","p",'"use strict";\n'+code)}
 function fnFor(c){
  const p=c.ca;if(!p||!p.code)return null;
  let r=cache.get(c);
  if(!r||r.code!==p.code){
   r={code:p.code,fn:null,err:""};
   try{r.fn=compile(p.code)}catch(e){r.err="خطأ في الكود: "+((e&&e.message)||e)}
   cache.set(c,r);
   if(r.err&&p.err!==r.err){p.err=r.err;try{req()}catch(_e){}}
   if(!r.err&&p.err){p.err="";try{req()}catch(_e){}}
  }
  return r;
 }
 function xf(c,t,w,h){
  const r=fnFor(c);if(!r||!r.fn)return null;
  let o;
  try{o=r.fn(t,c.dur||1,w,h,c.p||{})}catch(e){
   const m="خطأ وقت التشغيل: "+((e&&e.message)||e);
   if(c.ca&&c.ca.err!==m){c.ca.err=m;try{req()}catch(_e){}}
   return null;
  }
  if(!o||typeof o!=="object")return null;
  return o;
 }

 /* الرسم: بنلفّ drawClip. لو الكليب عليه كود حركة شغّال، بنطبّق التحويل حوالين مركز العنصر
    قبل ما الكليب يترسم، فالكود بيمشي في المعاينة والتصدير ومخططات الطبقات بنفس الطريقة. */
 drawClip=function(ctx,c,t,w,h,dt){
  const p=c&&c.ca;
  if(!p||!p.on||!p.code||!(w>0)||!(h>0))return orig.apply(this,arguments);
  const lt=t-c.start;
  const o=xf(c,lt,w,h);
  if(!o)return orig.apply(this,arguments);
  let dx=(+o.dx||0)*w, dy=(+o.dy||0)*h, sc=o.scale==null?1:+o.scale, rot=+o.rot||0, al=o.alpha==null?1:+o.alpha;
  if(!isFinite(dx))dx=0;if(!isFinite(dy))dy=0;if(!isFinite(sc)||sc===0)sc=1;if(!isFinite(rot))rot=0;if(!isFinite(al))al=1;
  if(al<0)al=0;if(al>1)al=1;
  if(!dx&&!dy&&sc===1&&!rot&&al===1)return orig.apply(this,arguments);
  const ml=c.type==="media"||c.type==="bg";
  const cx=ml?w/2:((c.p&&c.p.x!=null?c.p.x:.5)*w), cy=ml?h/2:((c.p&&c.p.y!=null?c.p.y:.5)*h);
  let hadOp=false,oldOp=null;
  if(al!==1&&c.p){hadOp=true;oldOp=c.p.op;c.p.op=(oldOp==null?1:+oldOp)*al}
  ctx.save();
  ctx.translate(dx,dy);
  if(sc!==1||rot){ctx.translate(cx,cy);if(rot)ctx.rotate(rot);if(sc!==1)ctx.scale(sc,sc);ctx.translate(-cx,-cy)}
  try{orig.call(this,ctx,c,t,w,h,dt)}finally{ctx.restore();if(hadOp)c.p.op=oldOp}
 };

 /* ============ أمر عربي → كود فعلي ============ */
 const AR="٠١٢٣٤٥٦٧٨٩";
 const toEn=s=>String(s).replace(/[٠-٩]/g,d=>String(AR.indexOf(d))).replace(/٫/g,".");
 const has=(s,...w)=>w.some(x=>s.includes(x));

 function gen(txt){
  let s=toEn(String(txt||"")).replace(/[\u064B-\u0652\u0640]/g,"").replace(/\s+/g," ").trim();
  if(!s)return {err:"اكتب أمر الأول، مثال: دخل من الشمال في ثانية"};
  let D=0.8;
  const dm=s.match(/([0-9]+(?:\.[0-9]+)?)\s*(ثانية|ثانيه|ثواني|ثوانى|ث)\b/);
  if(dm){const v=parseFloat(dm[1]);if(isFinite(v)&&v>0)D=Math.min(10,Math.max(.1,v))}
  const names=[],vars=[],E={dx:"0",dy:"0",scale:"1",rot:"0",alpha:"1"};
  const needK=()=>{if(!vars.some(v=>v.startsWith("k ="))){vars.push("const k = 1 - Math.pow(1 - Math.min(1, t / D), 3);   // منحنى حركة هادي (ease-out)")}};
  const needE=()=>{if(!vars.some(v=>v.startsWith("e ="))){vars.push("const e = Math.min(1, Math.max(0, (dur - t) / D));   // نهاية الكليب")}};
  if(has(s,"شمال","يسار","الشمال","اليسار")){needK();E.dx="-(1 - k)";names.push("دخل من الشمال")}
  else if(has(s,"يمين","اليمين")){needK();E.dx="(1 - k)";names.push("دخل من اليمين")}
  if(has(s,"فوق","أعلى","اعلى","الاعلى","الأعلى")){needK();E.dy="-(1 - k)";names.push("نزل من فوق")}
  else if(has(s,"تحت","أسفل","اسفل","الأسفل")){needK();E.dy="(1 - k)";names.push("طلع من تحت")}
  if(has(s,"تكبير","زوم","كبر","قرب")){needK();E.scale="0.6 + 0.4 * k";names.push("تكبير")}
  else if(has(s,"تصغير","صغر","بعد")){needK();E.scale="1.4 - 0.4 * k";names.push("تصغير")}
  if(has(s,"نبض","نبضة","دقة")){E.scale="1 + 0.08 * Math.sin(t * 6.283)";names.push("نبض")}
  if(has(s,"اهتزاز","اهتز","رجفة","رعشة")){E.dx="Math.sin(t * 47) * 0.012";E.dy="Math.cos(t * 39) * 0.01";names.push("اهتزاز")}
  if(has(s,"ارتداد","ارتد","بانس","bounce")){E.dy="-(Math.abs(Math.sin(t * 5)) * 0.06)";names.push("ارتداد")}
  if(has(s,"دوران مستمر","لف مستمر","بيلف","يدور")){E.rot="t * 1.5";names.push("دوران مستمر")}
  else if(has(s,"دوران","لف","يدور","مائل")){needK();E.rot="(1 - k) * -0.6";names.push("دوران في البداية")}
  if(has(s,"اختفاء","اختفى","اختف","يختفي","خروج")){needE();E.alpha="e";names.push("اختفاء في النهاية")}
  else if(has(s,"ظهور","يظهر","فيد","ظهور تدريجي")){needK();E.alpha="k";names.push("ظهور تدريجي")}
  if(!names.length)return {err:"مش فاهم الأمر. كلمات مدعومة: شمال، يمين، فوق، تحت، تكبير، تصغير، نبض، اهتزاز، ارتداد، دوران، دوران مستمر، ظهور، اختفاء — وممكن تحدد المدة: «في ثانية» أو «في 1.5 ثانية»."};
  const L=["// "+names.join(" + ")+" في "+D+" ثانية","const D = "+D+";"].concat(vars);
  L.push("return {");
  L.push("  dx: "+E.dx+",".padEnd(4)+"   // إزاحة أفقية بنسبة من عرض الكادر");
  L.push("  dy: "+E.dy+",   // إزاحة رأسية بنسبة من طول الكادر");
  L.push("  scale: "+E.scale+",");
  L.push("  rot: "+E.rot+",");
  L.push("  alpha: "+E.alpha);
  L.push("};");
  return {code:L.join("\n"),names};
 }

 /* ============ كروت الواجهة ============ */
 /* اقتراحات الحركة — بتتغيّر حسب نوع العنصر المحدد */
 const SUGS={
  text:[
   ["دخول من تحت مع ظهور","const D = 0.7;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: (1 - k) * 0.12, scale: 1, rot: 0, alpha: k };"],
   ["نبض تأكيد (3 نبضات)","const f = 2.2;\nconst p = Math.max(0, Math.sin(t * 6.283 * f));\nconst k = t < 0.35 ? 1 : 1 + 0.07 * p * Math.max(0, 1 - t / 1.4);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"],
   ["اهتزاز خفيف عند الظهور","const D = 0.5;\nconst a = Math.max(0, 1 - t / D) * 0.02;\nreturn { dx: Math.sin(t * 60) * a, dy: 0, scale: 1, rot: 0, alpha: 1 };"],
   ["انزلاق جانبي هادي","const D = 0.9;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 2);\nreturn { dx: (1 - k) * -0.18, dy: 0, scale: 1, rot: 0, alpha: k };"],
   ["سطر بيكبر مع الوقت","const k = Math.min(1, t / 1.2);\nreturn { dx: 0, dy: 0, scale: 0.94 + 0.06 * k, rot: 0, alpha: Math.min(1, k * 2) };"]
  ],
  media:[
   ["بانوراما: تكبير بطيء (Ken Burns)","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.02 + 0.10 * k, rot: 0, alpha: 1 };"],
   ["زوم خروج بطيء","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.14 - 0.12 * k, rot: 0, alpha: 1 };"],
   ["بارالاكس أفقي","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: (0.5 - k) * 0.06, dy: 0, scale: 1.06, rot: 0, alpha: 1 };"],
   ["دخول من اليمين","const D = 0.8;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: (1 - k) * 0.6, dy: 0, scale: 1, rot: 0, alpha: 1 };"],
   ["ميل بسيط مع حركة","const k = Math.min(1, t / Math.max(0.1, dur));\nreturn { dx: 0, dy: 0, scale: 1.08, rot: (0.5 - k) * 0.03, alpha: 1 };"]
  ],
  logo:[
   ["ظهور لوجو: تكبير + لف + ظهور","const D = 0.9;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: 0, scale: 0.55 + 0.45 * k, rot: (1 - k) * -0.35, alpha: k };"],
   ["لفة كاملة عند الدخول","const D = 1.1;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 2);\nreturn { dx: 0, dy: 0, scale: 0.6 + 0.4 * k, rot: (1 - k) * 6.283, alpha: k };"],
   ["طفو مستمر هادي","return { dx: Math.sin(t * 1.1) * 0.012, dy: Math.sin(t * 1.6) * 0.02, scale: 1, rot: Math.sin(t * 0.9) * 0.02, alpha: 1 };"],
   ["نبض لوجو","const k = 1 + 0.05 * Math.sin(t * 6.283 * 1.2);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"],
   ["ارتداد دخول","const D = 1.0;\nconst p = Math.min(1, t / D);\nconst k = 1 - Math.pow(1 - p, 3) + Math.sin(p * 9.4) * 0.05 * (1 - p);\nreturn { dx: 0, dy: 0, scale: 0.7 + 0.3 * k, rot: 0, alpha: Math.min(1, p * 2.2) };"]
  ],
  gfx:[
   ["تكبير مع ظهور","const D = 0.7;\nconst k = 1 - Math.pow(1 - Math.min(1, t / D), 3);\nreturn { dx: 0, dy: 0, scale: 0.6 + 0.4 * k, rot: 0, alpha: k };"],
   ["دوران مستمر","return { dx: 0, dy: 0, scale: 1, rot: t * 1.5, alpha: 1 };"],
   ["اهتزاز","return { dx: Math.sin(t * 47) * 0.012, dy: Math.cos(t * 39) * 0.01, scale: 1, rot: 0, alpha: 1 };"],
   ["نبض","const k = 1 + 0.08 * Math.sin(t * 6.283);\nreturn { dx: 0, dy: 0, scale: k, rot: 0, alpha: 1 };"]
  ]
 };
 /* نوع العنصر: نص / صورة أو فيديو / لوجو مفرّغ (صورة بخلفية شفافة) / جرافيك */
 function typeOf(c){
  if(!c)return "gfx";
  if(c.type==="text")return "text";
  if(c.type==="media"){
   if(c._caClear===undefined){
    c._caClear=false;
    try{
     const el=c.el, isImg=el&&(el.tagName==="IMG"||(el.naturalWidth&&!el.videoWidth));
     if(isImg){const t2=document.createElement("canvas");t2.width=t2.height=24;const x2=t2.getContext("2d");
      x2.drawImage(el,0,0,24,24);const d=x2.getImageData(0,0,24,24).data;
      for(let i=3;i<d.length;i+=4){if(d[i]<250){c._caClear=true;break}}}
    }catch(e){}
   }
   return c._caClear?"logo":"media";
  }
  return "gfx";
 }
 const TYPEAR={text:"نص",media:"صورة/فيديو",logo:"لوجو مفرّغ (خلفية شفافة)",gfx:"جرافيك"};

 function ui(){
  if(typeof insp!=="function")return;
  const _i=insp;
  insp=function(){
   _i();
   let c=null;try{c=sel()}catch(e){}
   if(!c||c.type==="audio"||c.type==="fx")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#codeanim"))return;
   const P=Object.assign({on:false,code:""},c.ca||{});
   const ty=typeOf(c), SG=SUGS[ty]||SUGS.gfx;
   el.insertAdjacentHTML("beforeend",
    '<div id="codeanim" class="ds-card" style="margin-top:8px">'+
     '<div class="ds-hd" style="margin-bottom:6px"><span class="ds-ic">◈</span><b>كود حركة (JavaScript)</b><span class="ds-badge">بيشتغل في المعاينة والتصدير</span></div>'+
     '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:6px"><input id="caOn" type="checkbox" '+(P.on?"checked":"")+' style="width:auto"><span>تشغيل كود الحركة على العنصر</span></div>'+
     '<textarea id="caCode" dir="ltr" spellcheck="false" style="width:100%;min-height:132px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.55;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:8px;resize:vertical">'+String(P.code||"").replace(/&/g,"&amp;").replace(/</g,"&lt;")+'</textarea>'+
     '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="ds-btn pri" id="caApply">تحقّق وطبّق</button><button class="ds-btn" id="caClr">امسح الكود</button></div>'+
     '<div id="caMsg" class="ds-lab" style="margin-top:6px;line-height:1.7"></div>'+
     '<div style="margin-top:10px;border-top:1px solid #2a2d36;padding-top:8px">'+
      '<div class="ds-lab" style="margin-bottom:4px">اكتب أمر بالعربي والبرنامج يحوّله كود:</div>'+
      '<div style="display:flex;gap:6px"><input id="caCmd" placeholder="مثال: دخل من الشمال في ثانية" style="flex:1;min-width:0;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:6px 8px;font-size:12px"><button class="ds-btn" id="caGen">حوّل لكود</button></div>'+
      '<div class="ds-lab" style="margin:8px 0 4px">اقتراحات حركة مناسبة للعنصر ده ('+TYPEAR[ty]+'):</div>'+
      '<div style="display:flex;gap:6px"><select id="caEx" style="flex:1;min-width:0;background:#12141a;color:#e6e8ee;border:1px solid #2a2d36;border-radius:8px;padding:6px 8px;font-size:12px">'+
        '<option value="">— اختار اقتراح —</option>'+SG.map((x,i)=>'<option value="'+i+'">'+x[0]+'</option>').join("")+'</select></div>'+
     '</div>'+
     '<p class="ds-lab" style="line-height:1.7;margin:8px 0 0">الكود بيشتغل كل فريم على الكليب نفسه. المتغيرات: <b>t</b> زمن الكليب بالثواني، <b>dur</b> طوله، <b>w</b>/<b>h</b> مقاس الكادر، <b>p</b> خصائص الكليب. الكود لازم يرجّع <b>{dx, dy, scale, rot, alpha}</b>: dx و dy نسبة من العرض والطول، rot بالراديان، alpha من 0 لـ 1. الكود بيتحفظ مع المشروع.</p>'+
    '</div>');
   const msg=(s,ok)=>{const m=el.querySelector("#caMsg");if(m){m.textContent=s||"";m.style.color=ok?"var(--ds-ok,#4ec98a)":"var(--ds-warn,#f0a33c)"}};
   if(P.err)msg(P.err,false);else if(P.code)msg("الكود متطبق وشغال.",true);
   const code=()=>el.querySelector("#caCode").value;
   const commit=(c2,on)=>{let cc=c;if(!cc)return;const prev=cc.ca?Object.assign({},cc.ca):null;cc.ca={on:on==null?(prev&&prev.on?true:false):on,code:c2};if(cc.ca.err)delete cc.ca.err;try{snap()}catch(e){}try{buildTL()}catch(e){}req()};
   el.querySelector("#caApply").onclick=()=>{
    const src=code();
    try{new Function("t","dur","w","h","p",'"use strict";\n'+src)}
    catch(e){msg("الكود فيه خطأ: "+((e&&e.message)||e),false);return}
    if(!/return\s+/.test(src)){msg("الكود مفيش فيه return — لازم يرجّع {dx, dy, scale, rot, alpha}.",false);return}
    commit(src,true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتطبق. شغّل المعاينة وشوف العنصر بيتحرك.",true);
   };
   el.querySelector("#caClr").onclick=()=>{el.querySelector("#caCode").value="";commit("",false);const on=el.querySelector("#caOn");if(on)on.checked=false;msg("اتمسح، والحركة اتوقفت.",true)};
   el.querySelector("#caOn").onchange=e=>{const on=e.target.checked;const src=code();if(on&&!src){msg("اكتب كود الأول أو حوّل أمر بالعربي.",false);e.target.checked=false;return}commit(src,on);msg(on?"شغّال.":"متوقف.",true)};
   el.querySelector("#caGen").onclick=()=>{
    const r=gen(el.querySelector("#caCmd").value);
    if(r.err){msg(r.err,false);return}
    el.querySelector("#caCode").value=r.code;
    commit(r.code,true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتحوّل لكود واتطبق: "+r.names.join(" + ")+". تقدر تعدّله براحتك.",true);
   };
   el.querySelector("#caEx").onchange=e=>{
    const i=e.target.value;if(i==="")return;
    const x=SG[+i];if(!x)return;
    el.querySelector("#caCode").value=x[1];commit(x[1],true);
    const on=el.querySelector("#caOn");if(on)on.checked=true;
    msg("اتطبق اقتراح «"+x[0]+"» على العنصر. الكود قدامك وتقدر تعدّله.",true);
   };
  };
  insp.__ca=1;window.insp=insp;
 }
 try{ui()}catch(e){console.error("codeanim ui",e)}
 window.CODEANIM={gen:gen,compile:compile};
 try{addEventListener("load",()=>{try{MODS.register("codeanim",{label:"كود حركة"})}catch(e){}})}catch(e){}
})();
