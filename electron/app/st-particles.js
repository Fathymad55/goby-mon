/* st-particles.js — أداة جزيئات: 147 بريست من particle-presets.json، بتتحسب من الزمن مباشرة
   فالمعاينة = التصدير، وكل باراميتر في PARAMS.md ظاهر كسلايدر على الكليب. */
(function(){
 const ID="particles";
 const CATAR={fire:"نار",smoke:"دخان",sparks:"شرر",explosions:"انفجارات",particles:"جسيمات",
  "light-leaks":"تسريب ضوء",bokeh:"بوكيه","dust-grain":"غبار وحبيبات",impacts:"اصطدامات",weather:"طقس",horror:"رعب"};
 const DEF={presetId:"fire-01",count:0,direction:null,spread:null,speed:1,size:1,gravity:null,
  turbulence:null,opacity:null,lifetime:1,hue:0,bg:"#00000000",dur:3,w:1080,h:1920};

 function pre(p){
  const P=window.P2D; if(!P)return null;
  const base=P.get(p.presetId)||P.presets[0]; if(!base)return null;
  return base;
 }
 function live(p){
  const L={};
  if(p.count) L.count=p.count;
  if(p.direction!=null&&p.direction!=="") L.direction=+p.direction;
  if(p.spread!=null&&p.spread!=="") L.spread=+p.spread;
  if(p.speed&&p.speed!==1) L.speed=+p.speed;
  if(p.size&&p.size!==1) L.size=+p.size;
  if(p.gravity!=null&&p.gravity!=="") L.gravity=+p.gravity;
  if(p.turbulence!=null&&p.turbulence!=="") L.turbulence=+p.turbulence;
  if(p.opacity!=null&&p.opacity!=="") L.opacity=+p.opacity;
  if(p.lifetime&&p.lifetime!==1) L.lifetime=+p.lifetime;
  if(p.hue) L.hue=+p.hue;
  return L;
 }
 function render(cv,p,t){
  const ctx=cv.getContext("2d");
  ctx.clearRect(0,0,cv.width,cv.height);
  if(p.bg&&p.bg!=="#00000000"&&p.bg!=="transparent"){ctx.fillStyle=p.bg;ctx.fillRect(0,0,cv.width,cv.height)}
  if(!window.P2D||!window.P2D.presets.length){
   ctx.fillStyle="#ff9c9c";ctx.font="700 22px Cairo,sans-serif";ctx.textAlign="center";
   ctx.fillText("البريستات لسه بتتحمّل…",cv.width/2,cv.height/2);return;
  }
  const b=pre(p); if(!b)return;
  const dur=Math.max(.2,p.dur||3);
  const isBurst=(b.spawn&&b.spawn.mode==="burst");
  const loopOn=(p.loop==null)?!isBurst:!!p.loop;
  /* التيارات المستمرة (مطر/دخان/شرر) بتمشي على الزمن المطلق: كل جزئية بتعيد تدوير
     دورة حياتها لوحدها جوه المحرك، فمفيش قطع ولا قفزة عند حدود المدة */
  const lt=isBurst?(loopOn?(t%dur):t):t;
  if(isBurst&&!loopOn&&t>dur)return;
  const clip={p:{pre:b,live:live(p)},dur:dur};
  try{window.P2D.draw(ctx,clip,lt,cv.width,cv.height)}catch(e){}
 }
 function ui(h,ctx){
  const p=ctx.get(), P=window.P2D;
  const list=(P&&P.presets)||[];
  let opts="";
  Object.keys(CATAR).forEach(function(c){
   const L2=list.filter(x=>x.cat===c); if(!L2.length)return;
   opts+='<optgroup label="'+CATAR[c]+'">'+L2.map(x=>'<option value="'+x.id+'"'+(p.presetId===x.id?' selected':'')+'>'+x.ar+'</option>').join("")+'</optgroup>';
  });
  const rng=(k,lbl,mn,mx,st,val)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${val}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${val}">`;
  h.innerHTML=`<label class="ds-lab">البريست (${list.length})</label>
   <select class="ds-in" id="pPre">${opts||'<option>لسه بيتحمّل…</option>'}</select>
   ${rng("count","عدد الجزيئات",0,400,5,p.count||0)}
   ${rng("speed","السرعة (×)",0.1,3,.05,p.speed||1)}
   ${rng("size","الحجم (×)",0.2,3,.05,p.size||1)}
   ${rng("lifetime","العمر (×)",0.2,3,.05,p.lifetime||1)}
   ${rng("direction","الاتجاه (درجة، 0=فوق)",0,360,5,p.direction==null?0:p.direction)}
   ${rng("spread","زاوية الانتشار",0,360,5,p.spread==null?0:p.spread)}
   ${rng("gravity","الجاذبية",-1,3,.05,p.gravity==null?0:p.gravity)}
   ${rng("turbulence","الاضطراب",0,0.3,.005,p.turbulence==null?0:p.turbulence)}
   ${rng("opacity","الشفافية",0,1,.05,p.opacity==null?1:p.opacity)}
   ${rng("hue","إزاحة اللون (درجة)",0,360,5,p.hue||0)}
   <div class="ds-row" style="margin-top:8px"><div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${(p.bg||"#00000000").slice(0,7)}"></div></div>
   <label class="ds-lab" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="pLoop"${p.loop?" checked":""}> تكرار المؤثر (burst = مرة واحدة افتراضي)</label>
   <div class="ds-acts" style="margin-top:8px"><button class="ds-btn" id="pClr">رجّع باراميترات البريست</button></div>
   <p class="ds-note">كل فريم بيتحسب من الزمن مباشرة — نفس الشكل في المعاينة والتصدير، والـseek مظبوط.</p>`;
  const sel=h.querySelector("#pPre");
  if(sel)sel.onchange=()=>{
   const pr=(window.P2D&&window.P2D.get(sel.value))||{};
   const o={presetId:sel.value,count:0,direction:null,spread:null,speed:1,size:1,gravity:null,turbulence:null,opacity:null,lifetime:1,hue:0};
   if(pr.duration)o.dur=pr.duration;
   ctx.set(o,true);
  };
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{
   const k=r.dataset.k, lbl=h.querySelector(`[data-v="${k}"]`);
   if(lbl)lbl.textContent=r.value;
   const o={};o[k]=+r.value;ctx.set(o);
  });
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  const lk=h.querySelector("#pLoop");
  if(lk)lk.onchange=()=>ctx.set({loop:lk.checked},true);
  const clr=h.querySelector("#pClr");
  if(clr)clr.onclick=()=>ctx.set({count:0,direction:null,spread:null,speed:1,size:1,gravity:null,turbulence:null,opacity:null,lifetime:1,hue:0},true);
 }
 STC.reg({id:ID,name:"جزيئات",cat:"مؤثرات",icon:IG("fx",16),
  desc:"147 بريست جزيئات: نار، دخان، شرر، انفجارات، بوكيه، غبار، طقس — بباراميترات كاملة",
  help:"اختار بريست واضبط العدد والسرعة والحجم والاتجاه والجاذبية واللون. بيتحسب من الزمن مباشرة فالمعاينة هي التصدير.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
