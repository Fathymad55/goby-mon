/* ==========================================================
   st-toon2d.js — أداة «شخصية كرتون» في شبكة الأدوات
   الرسم نفسه في cartoon2d.js (CARTOON2D.render) — هنا التسجيل
   ولوحة الإعدادات الكاملة، فالأداة بتتصدّر زي باقي الأدوات:
   MP4 / ألفا / كروما / حزمة كامتازيا، وبتتضاف للتايم لاين.
   ========================================================== */
(function(){
 const ID="toon2d";
 const DEF={x:.5,y:.92,scale:1,yaw:-14,act:"idle",dur:6,label:"",
  char:{skin:"#f0c19b",hair:"#221a16",shirt:"#3f7fd0",pants:"#2f3550",shoes:"#241d20",hairStyle:"short",beard:0}};
 const ACTS=[["idle","ثابت"],["walk","مشي"],["talk","كلام"],["wave","سلام"],["sit","قعدة"],["sad","زعلان"],["surprise","متفاجئ"]];
 const COLORS=[["skin","البشرة"],["hair","الشعر"],["shirt","القميص"],["pants","البنطلون"],["shoes","الجزمة"]];

 function render(cv,p,t){
  if(window.CARTOON2D&&typeof CARTOON2D.render==="function")return CARTOON2D.render(cv,p,t);
  const g=cv.getContext&&cv.getContext("2d");
  if(g){g.fillStyle="#101728";g.fillRect(0,0,cv.width,cv.height);
   g.fillStyle="#f87171";g.font="700 "+Math.round(cv.width*.045)+"px Cairo,Tajawal,sans-serif";g.textAlign="center";
   g.fillText("محرك الشخصية الكرتون مش محمّل",cv.width/2,cv.height/2)}
 }

 function ui(h,ctx){
  const p=ctx.get()||{};
  const c=Object.assign({},DEF.char,p.char||{});
  const setChar=patch=>ctx.set({char:Object.assign({},c,patch)},true);
  const rng=(k,lbl,mn,mx,st,v)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${v}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${v}">`;
  h.innerHTML=`<label class="ds-lab">الحركة</label>
   <div class="ds-seg" id="tAct">${ACTS.map(([k,l])=>`<button data-v="${k}" class="${p.act===k?"on":""}">${l}</button>`).join("")}</div>
   ${rng("scale","الحجم",.4,2.2,.05,p.scale==null?1:p.scale)}
   ${rng("yaw","الالتفات°",-45,45,1,p.yaw==null?-14:p.yaw)}
   ${rng("x","أفقي",0,1,.01,p.x==null?.5:p.x)}
   ${rng("y","رأسي",.2,1,.01,p.y==null?.92:p.y)}
   <label class="ds-lab">الألوان</label>
   <div class="ds-row" style="gap:6px;flex-wrap:wrap">
    ${COLORS.map(([k,l])=>`<div><label class="ds-lab">${l}</label><input type="color" data-c="${k}" value="${c[k]||"#888888"}"></div>`).join("")}
   </div>
   <label class="ds-lab">الشعر</label>
   <div class="ds-seg" id="tHair"><button data-v="short" class="${c.hairStyle==="long"?"":"on"}">قصير</button><button data-v="long" class="${c.hairStyle==="long"?"on":""}">طويل</button></div>
   <label class="ds-chk"><input type="checkbox" id="tBeard" ${c.beard?"checked":""}><span>لحية</span></label>
   <label class="ds-lab">نص فوق الشخصية (اختياري)</label>
   <input class="ds-in" id="tLab" value="${String(p.label||"").replace(/"/g,"&quot;")}">
   <p class="ds-note">كرتون 2D بألوان مسطحة وكونتور، بيتحرك مع الوقت. التصدير زي باقي الأدوات: MP4 / ألفا / كروما / حزمة كامتازيا.</p>`;

  const seg=(sel,k,fn)=>{const el=h.querySelector(sel);if(!el)return;
   el.onclick=e=>{const b=e.target.closest("button");if(!b)return;
    [...el.children].forEach(x=>x.classList.toggle("on",x===b));
    if(fn)fn(b.dataset.v);else ctx.set({[k]:b.dataset.v},true)}};
  seg("#tAct","act");
  seg("#tHair",null,v=>setChar({hairStyle:v}));
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{
   const k=r.dataset.k;const l=h.querySelector(`[data-v="${k}"]`);if(l)l.textContent=r.value;
   ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(ci=>ci.oninput=()=>setChar({[ci.dataset.c]:ci.value}));
  const bd=h.querySelector("#tBeard");if(bd)bd.onchange=()=>setChar({beard:bd.checked?1:0});
  const lb=h.querySelector("#tLab");if(lb)lb.oninput=e=>ctx.set({label:e.target.value});
 }

 STC.reg({id:ID,name:"شخصية كرتون",cat:"شخصيات",icon:"☺",
  desc:"كرتون كلاسيك: ألوان مسطحة، كونتور واضح، تعبيرات كبيرة، حركة مرنة.",
  help:"اختار الحركة والحجم والالتفات والألوان. الشخصية بتتحرك مع الوقت وبتتصدّر بنفس مسار باقي الأدوات.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:()=>({w:1280,h:720}),
  ui,render});
})();
