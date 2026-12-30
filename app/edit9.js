/* edit9.js — مخزن الأصول: احفظ شكل أي كليب (فلتر + تأثيرات + انتقالات + بارامترات) كأصل باسم وفئة،
   ورجّعه على أي كليب تاني أو أضفه كليب جديد، مع تصدير واستيراد المخزن كملف JSON. كود أصلي بتاعنا. */
(function(){
 if(window.ASSET)return;
 const KEY="goby.assets";
 function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")||[]}catch(e){return[]}}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(list))}catch(e){}}
 let list=load();
 function uid(){return "a"+Date.now().toString(36)+Math.floor(Math.random()*999).toString(36)}
 const STYLE_KEYS=["filt","trIn","trOut","trD"];
 const P_KEYS=["c1","c2","col","size","font","sw","stroke","op","sh","bl","bm","den","sp","pal","fit","sc","x","y","r","rx","ry","w","h","efx","anim","cm","soft","kf"];
 function styleOf(c){
  const out={type:c.type,kind:c.kind,gen:c.gen,style:{},p:{}};
  STYLE_KEYS.forEach(k=>{if(c[k]!==undefined)out.style[k]=c[k]});
  P_KEYS.forEach(k=>{if(c.p&&c.p[k]!==undefined)out.p[k]=JSON.parse(JSON.stringify(c.p[k]))});
  if(c.type==="text")out.text=c.text||"";
  return out;
 }
 function starter(){
  const S1={id:uid(),name:"سينمائي دافي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"cine",trIn:"fade",trOut:"fade",trD:.6},p:{efx:{glow:{on:true}}}}};
  const S2={id:uid(),name:"نظيف حيوي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"none",trIn:"fade",trD:.4},p:{}}};
  const S3={id:uid(),name:"أبيض وأسود سينمائي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"noir",trD:.5},p:{}}};
  const S4={id:uid(),name:"حلم بنفسجي",cat:"ستايلات",kind:"style",data:{type:"media",style:{filt:"dream"},p:{efx:{blur:{on:true}}}}};
  const S5={id:uid(),name:"أصل نص أبيض",cat:"نصوص",kind:"style",data:{type:"text",text:"نص جديد",style:{},p:{col:"#ffffff",size:90,sh:8,sw:0}}};
  const S6={id:uid(),name:"أصل نص أصفر بحد",cat:"نصوص",kind:"style",data:{type:"text",text:"نص جديد",style:{},p:{col:"#ffd166",size:96,stroke:"#000000",sw:.12,sh:6}}};
  list=list.concat([S1,S2,S3,S4,S5,S6]); save();
 }
 if(!list.length)starter();
 const ASSET={
  get list(){return list},
  save:function(c,name,cat){
   if(!c)return null;
   const a={id:uid(),name:(name||"").trim()||("أصل "+(list.length+1)),cat:cat||"أصولي",kind:"style",data:styleOf(c)};
   list.push(a);save();try{toast("اتحفظ الأصل: "+a.name)}catch(e){}
   return a;
  },
  applyStyle:function(c,a){
   if(!c||!a||!a.data)return false;
   const d=a.data;
   if(d.style)for(const k in d.style)c[k]=d.style[k];
   if(d.p)c.p=Object.assign({},c.p||{},JSON.parse(JSON.stringify(d.p)));
   if(d.text&&c.type==="text")c.text=d.text;
   try{S.dirty=true}catch(e){}
   try{insp();req();buildTL()}catch(e){}
   return true;
  },
  addAt:function(a){
   if(!a||!a.data)return null;
   const d=a.data;
   const base={type:d.type||"shape",kind:d.kind,gen:d.gen,start:S.t,dur:S.defDur||5,p:JSON.parse(JSON.stringify(d.p||{}))};
   if(d.type==="text")base.text=d.text||"نص جديد",base.track="text";
   else if(d.type==="code")base.track="v2",base.name=(a.name||"رسم");
   else if(d.type==="shape")base.kind=d.kind||"circle",base.track="v2";
   else if(d.type==="bg")base.kind=d.kind||"grad",base.track="bg";
   else base.type="shape",base.kind="rect",base.track="v2";
   if(d.style)for(const k in d.style)base[k]=d.style[k];
   const c=addClip(base,true);
   try{req();buildTL();insp()}catch(e){}
   try{toast("اتضاف من المخزن: "+a.name)}catch(e){}
   return c;
  },
  remove:function(id){const i=list.findIndex(x=>x.id===id);if(i<0)return false;list.splice(i,1);save();return true},
  exportJSON:function(){return JSON.stringify({v:1,assets:list},null,1)},
  importJSON:function(txt){
   try{const j=JSON.parse(txt);const arr=Array.isArray(j)?j:(j.assets||[]);let n=0,skip=0;
    const have=new Set(list.map(a=>a.id));
    arr.forEach(a=>{if(!a||!a.data)return;if(a.id&&have.has(a.id)){skip++;return}a.id=a.id||uid();have.add(a.id);list.push(a);n++});save();window.__astSkipped=skip;return n}catch(e){return -1}
  }
 };
 window.ASSET=ASSET;
 /* ---------- الواجهة ---------- */
 function panel(){
  let d=document.getElementById("astGal"); if(d){d.remove();return}
  d=document.createElement("div");d.id="astGal";
  d.style.cssText="position:fixed;inset:0;z-index:210;background:#080c16f5;direction:rtl;color:#e8eefc;font:700 12px Cairo,system-ui;display:flex;flex-direction:column";
  const hd=document.createElement("div");hd.style.cssText="display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #ffffff1c";
  hd.innerHTML='<b style="flex:1;font-size:14px">مخزن الأصول</b>';
  const x=document.createElement("button");x.textContent="✕";x.style.cssText="width:28px;height:28px;border-radius:9px;border:1px solid #ffffff2a;background:#0006;color:#cfd6ff";x.onclick=()=>d.remove();hd.appendChild(x);d.appendChild(hd);
  const bar=document.createElement("div");bar.style.cssText="display:flex;gap:6px;padding:8px 12px;flex-wrap:wrap;align-items:center";
  const search=document.createElement("input");search.placeholder="بحث في الأصول…";search.style.cssText="flex:1;min-width:110px;padding:6px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0d1224;color:#e8eefc;font:700 12px Cairo,system-ui";
  bar.appendChild(search);
  const btn=(t,fn,st)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid #ffffff26;background:#0e1424;color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer;"+(st||"");b.onclick=fn;return b};
  bar.appendChild(btn("احفظ المحدد",()=>{
   const c=(typeof sel==="function")?sel():null;
   if(!c)return toast("حدد كليب الأول");
   const n=prompt("اسم الأصل",c.name||"أصل جديد"); if(n==null)return;
   ASSET.save(c,n,"أصولي"); render();
  }));
  bar.appendChild(btn("تصدير المخزن",()=>{
   const u=URL.createObjectURL(new Blob([ASSET.exportJSON()],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="goby-assets.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);
  }));
  bar.appendChild(btn("استيراد",()=>{
   const i=document.createElement("input");i.type="file";i.accept=".json,application/json";
   i.onchange=async()=>{if(!i.files[0])return;const n=ASSET.importJSON(await i.files[0].text());toast(n>0?("اتضاف "+n+" أصل"):"الملف مش مفهوم");render()};
   i.click();
  }));
  d.appendChild(bar);
  const listEl=document.createElement("div");listEl.style.cssText="flex:1;overflow:auto;padding:4px 12px 16px;display:flex;flex-direction:column;gap:8px";d.appendChild(listEl);
  function render(){
   listEl.innerHTML="";
   const q=search.value.trim();
   const items=list.filter(a=>!q||a.name.includes(q)||(a.cat||"").includes(q));
   if(!items.length){const e=document.createElement("div");e.textContent="المخزن فاضي — حدد كليب واضغط «احفظ المحدد»";e.style.cssText="color:#8fa0c8;padding:12px";listEl.appendChild(e)}
   items.forEach(a=>{
    const row=document.createElement("div");row.style.cssText="display:flex;align-items:center;gap:8px;background:#0f1626;border:1px solid #ffffff1c;border-radius:11px;padding:8px";
    const info=document.createElement("div");info.style.cssText="flex:1;min-width:0";
    info.innerHTML='<div style="font-size:12px">'+a.name+'</div><div style="color:#8fa0c8;font-size:10px">'+(a.cat||"—")+' · '+(a.data&&a.data.type||"?")+'</div>';
    const b1=btn("أضف",()=>ASSET.addAt(a));
    const b2=btn("طبّق على المحدد",()=>{const c=(typeof sel==="function")?sel():null;if(!c)return toast("حدد كليب الأول");ASSET.applyStyle(c,a);toast("اتطبق على: "+(c.name||c.type))});
    const b3=btn("حذف",()=>{ASSET.remove(a.id);render()},"border-color:#ff6b6b55;color:#ff9d9d");
    row.appendChild(info);row.appendChild(b1);row.appendChild(b2);row.appendChild(b3);
    listEl.appendChild(row);
   });
  }
  search.oninput=render;
  document.body.appendChild(d);render();
  return d;
 }
 window.ASSETSHOW=panel;
 function boot(){
  if(document.getElementById("bAst"))return;
  const bar=document.getElementById("tlbar");if(!bar)return;
  const b=document.createElement("button");b.id="bAst";b.title="مخزن الأصول";
  b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-2px"><path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/></svg> أصول';
  b.onclick=panel;
  const del=document.getElementById("bDel");
  if(del&&del.nextSibling)bar.insertBefore(b,del.nextSibling);else bar.appendChild(b);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,380));else setTimeout(boot,380);
 setTimeout(boot,1700);
})();
