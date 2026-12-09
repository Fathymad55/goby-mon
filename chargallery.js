/* chargallery.js — زرار «الشخصيات» + جاليري بمصغرات حقيقية.
   كل شخصية بتترسم بنفس محركها اللي هتترسم بيه في التايم لاين، والدوسة بتنزّلها كليب على المسار. */
(function(){
 if(window.CHG)return;
 const TAU=Math.PI*2;
 /* شخصيات 2D: نفس حقول ريج st-rig2d.js */
 const R2=[
  {id:"sabry",n:"عم صابر",ch:{skin:"#d9a273",bodyType:"man",face:"D",brow:"#8d8983",top:"shirt",bottom:"trousers",sleeve:.62,shirt:"#c9c3b0",pants:"#3a3f52",beard:1,height:1,build:1.05}},
  {id:"shab",n:"شاب قهوة",ch:{skin:"#e8b98f",bodyType:"man",face:"A",top:"shirt",bottom:"trousers",sleeve:.5,shirt:"#4a7ec4",pants:"#333a4d",height:1,build:.98}},
  {id:"moallem",n:"المعلم",ch:{skin:"#e3bb98",bodyType:"man",face:"C",top:"jacket",bottom:"trousers",sleeve:.85,shirt:"#2a2f3f",shirt2:"#eef2f8",pants:"#22293d",beard:1,height:1,build:1.12}},
  {id:"set",n:"ست بالحجاب",ch:{skin:"#dcae86",bodyType:"woman",face:"F",hairColor:"#241a16",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.62,hijab:1,hijabColor:"#5b6684",shirt:"#7d93b4",pants:"#2b3350",hairStyle:"none",height:.95,build:.9}},
  {id:"bent",n:"بنت شعرها مفرود",ch:{skin:"#f2cdb0",bodyType:"woman",face:"E",hairColor:"#3a2418",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.6,hairStyle:"long",shirt:"#b06a76",pants:"#39405a",height:.93,build:.86}},
  {id:"tifl",n:"طفل",ch:{skin:"#eec39c",bodyType:"child",face:"A",top:"shirt",bottom:"trousers",sleeve:.55,shirt:"#e0a33c",pants:"#3a4a6a",height:.72,build:.95}}
 ];
 const ACTS=[["idle","واقف"],["walk","ماشي"],["sit","قاعد"],["talk","بيتكلم"],["wave","بيحيّي"],["point","بيشاور"]];

 function rigParams(preset,act){return {w:1280,h:720,dur:6,
  char:Object.assign({eye:"#2a2320",outline:1,face:"auto"},preset.ch),
  dir:{auto:1,yaw:-24},
  seq:[{t:0,dur:6,act:act||"idle",x0:0,x1:0,yaw0:-24,yaw1:-24}],
  scene:{env:"room",time:"day",weather:"clear",props:[]},
  cam:{yaw:-10,pitch:8,dist:520,fov:42,tx:0,tz:0,ty:110}};}

 /* ---------- تسجيل أداة الريج 2D في الاستوديو ---------- */
 function regTool(){
  if(!window.RIG2D||!window.STC||STC.get("rig2d"))return;
  STC.reg({id:"rig2d",name:"شخصية 2D",cat:"شخصيات",icon:"☺",lib:"RIG2D",
   desc:"شخصية مرسومة بعظام: مشي، قعدة، كلام، ليب سينك عربي. المعاينة والتصدير من نفس المسار.",
   defaults(){return rigParams(R2[0],"idle")},
   size(){return {w:1280,h:720}},
   render(cv,p,t){try{RIG2D.render(cv,p||{},Math.max(0,t||0))}catch(e){}},
   ui(host,ctx){
    const p=ctx.get();
    host.innerHTML='<label class="ds-lab">الشخصية</label><select class="ds-in" id="r2who">'+
     R2.map(r=>'<option value="'+r.id+'"'+(p.char&&p.char.shirt===r.ch.shirt?" selected":"")+'>'+r.n+'</option>').join("")+
     '</select><label class="ds-lab" style="margin-top:6px">الحركة</label><select class="ds-in" id="r2act">'+
     ACTS.map(a=>'<option value="'+a[0]+'">'+a[1]+'</option>').join("")+'</select>';
    host.querySelector("#r2who").onchange=e=>{const r=R2.find(x=>x.id===e.target.value);if(r){const np=rigParams(r,"idle");ctx.set(np)}};
    host.querySelector("#r2act").onchange=e=>{const np=ctx.get();np.seq=[{t:0,dur:np.dur||6,act:e.target.value,x0:0,x1:0,yaw0:-24,yaw1:-24}];ctx.set(np)};
   }});
 }

 /* ---------- المصغرات ---------- */
 const TH=180;
 function thumbRig(preset){
  const cv=document.createElement("canvas");cv.width=TH;cv.height=TH;
  try{
   const p=rigParams(preset,"idle");
   p.w=TH;p.h=TH;p.cam=Object.assign({},p.cam,{dist:400,fov:40,tx:0,ty:120,yaw:-14,pitch:6});
   RIG2D.render(cv,p,0.2);
  }catch(e){}
  return cv;
 }
 function thumbTool(id,params){
  const cv=document.createElement("canvas");cv.width=TH;cv.height=TH;
  /* أدوات الـ3D بتحتاج تحميل مجسم: أول رندر بيرسم «بيحمّل…»، فبنعيد الرندر على نفس
     الكانفس ونفس المقاس بعد شوية — نفس المقاس معناه مفيش إعادة بناء، فالمجسم بيظهر. */
  const draw=()=>{try{
   const tool=STC.get(id);
   if(tool&&tool.render){
    /* بنرندر بمقاس الأداة الطبيعي وبعدين نصغّر للمصغرة — الرندر بمقاس 180 كان بيخلّي
       بعض الأدوات تفضل على شاشة التحميل. */
    const P=Object.assign({},tool.defaults?tool.defaults():{},params);
    const gw=Math.max(64,Math.min(1080,P.w||TH)),gh=Math.max(64,Math.round(gw*((P.h||TH)/(P.w||TH))));
    const gl=document.createElement("canvas");gl.width=gw;gl.height=gh;
    tool.render(gl,Object.assign({},P,{w:gw,h:gh}),0.6,{});
    const g=cv.getContext("2d");g.clearRect(0,0,TH,TH);g.drawImage(gl,0,0,TH,TH);}
  }catch(e){}};
  draw();let n=0;const iv=setInterval(()=>{draw();if(++n>14)clearInterval(iv)},700);
  return cv;
 }

 /* ---------- الجاليري ---------- */
 let OV=null;
 function build(){
  if(OV)return OV;
  OV=document.createElement("div");OV.id="chgOv";
  OV.style.cssText="position:fixed;inset:0;z-index:900;background:#0a0e18ee;display:none;flex-direction:column;direction:rtl;font-family:inherit";
  OV.innerHTML='<div style="display:flex;align-items:center;gap:8px;padding:12px 12px;margin-top:46px;border-bottom:1px solid #ffffff1f">'+
   '<b style="font-size:15px;color:#e8eeff">الشخصيات</b><span id="chgCnt" style="font-size:11px;color:#8fa0bd"></span><span style="flex:1"></span>'+
   '<button id="chgX" style="width:34px;height:34px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:18px;cursor:pointer">×</button></div>'+
   '<div style="display:flex;align-items:center;gap:6px;padding:8px 12px 0">'+
   '<button id="chgPrev" style="width:36px;height:36px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:16px;cursor:pointer">›</button>'+
   '<button id="chgNext" style="width:36px;height:36px;border-radius:10px;border:1px solid #ffffff26;background:#141a2a;color:#cfe;font-size:16px;cursor:pointer">‹</button>'+
   '<span style="font-size:11px;color:#8fa0bd">اسحب أو استخدم الأسهم — دوس على الشخصية تنزل في المشهد</span></div>'+
   '<div id="chgGrid" style="display:flex;gap:10px;overflow-x:auto;padding:12px;scroll-behavior:smooth"></div>';
  document.body.appendChild(OV);
  OV.querySelector("#chgX").onclick=close;
  OV.querySelector("#chgPrev").onclick=()=>{OV.querySelector("#chgGrid").scrollLeft-=TH+10};
  OV.querySelector("#chgNext").onclick=()=>{OV.querySelector("#chgGrid").scrollLeft+=TH+10};
  return OV;
 }
 function cards(){
  const out=[];
  if(window.RIG2D)for(const r of R2)out.push({n:r.n,sub:"2D مرسوم",cv:thumbRig(r),tool:"rig2d",params:rigParams(r,"idle")});
  const t3=window.STC&&STC.get("char3d");
 if(t3&&!t3.stub)for(const [who,l] of [["man","راجل 3D"],["woman","ست 3D"],["teen","مراهق 3D"]])
   out.push({n:l,sub:"3D glTF",cv:thumbTool("char3d",{who:who,act:"walk"}),tool:"char3d",params:{who:who,act:"walk"}});
  return out;
 }
 function paint(){
  const ov=build(),g=ov.querySelector("#chgGrid");
  g.innerHTML="";
  const list=cards();
  ov.querySelector("#chgCnt").textContent=list.length+" شخصية";
  list.forEach(c=>{
   const d=document.createElement("div");
   d.style.cssText="flex:0 0 "+TH+"px;cursor:pointer;text-align:center";
   c.cv.style.cssText="width:"+TH+"px;height:"+TH+"px;border-radius:14px;background:#111726;border:1px solid #ffffff1f;display:block";
   const nm=document.createElement("div");nm.textContent=c.n;
   nm.style.cssText="font-size:12px;color:#dfe8f7;margin-top:6px";
   const sb=document.createElement("div");sb.textContent=c.sub;
   sb.style.cssText="font-size:10px;color:#7f8ea8";
   d.appendChild(c.cv);d.appendChild(nm);d.appendChild(sb);
   d.onclick=()=>{add(c);close()};
   g.appendChild(d);
  });
  /* مصغرات 3D بتبدأ «بيحمّل…» لحد ما المجسم يخلص — بنعيد الرسم لما يجهز
     بدل ما الجاليري يفضل فاضي قدام المستخدم. */
  return list.length;
 }
 function add(c){
  try{
   if(window.STC&&STCLIP&&STCLIP.addToTimeline){STCLIP.addToTimeline({tool:c.tool,params:c.params,dur:6});return}
  }catch(e){}
  try{toast&&toast("مقدرتش أضيف الشخصية")}catch(e){}
 }
 function open(){const ov=build();ov.style.display="flex";paint();
  /* لو الأداة لسه stub (ملفها ما اتحمّلش) بنحمّلها ونعيد الرسم لما تخلص —
     قبل كده كان الجاليري بيفضل على «جاري الرسم…» للأبد. */
  try{
   const t=STC.get&&STC.get("char3d");
   if(!t||t.stub){
    const reload=()=>{if(OV&&OV.style.display!=="none")paint()};
    if(window.STU&&STU.loadTool)STU.loadTool("char3d").then(reload).catch(()=>{});
    let n=0;const iv=setInterval(()=>{n++;const tt=STC.get&&STC.get("char3d");if((tt&&!tt.stub)||n>20){clearInterval(iv);reload()}},500);
   }
  }catch(e){} }
 function close(){if(OV)OV.style.display="none"}

 function button(){
  if(document.getElementById("chgBtn"))return;
  const b=document.createElement("button");b.id="chgBtn";b.textContent="الشخصيات";
  /* الزرار مكانه في شريط الأدوات جنب «جودة المعاينة» — كان قبل كده position:fixed فوق
     التايم لاين (bottom:96px) فكان عايم على التراكات ويغطيها. */
  const host=document.getElementById("bQ");
  b.style.cssText="height:30px;padding:0 12px;border-radius:9px;border:1px solid #a78bfa66;background:#241a3a;color:#e6dcff;font-weight:800;font-size:12px;cursor:pointer;margin-inline-start:6px;flex:0 0 auto";
  if(host&&host.parentNode){host.parentNode.insertBefore(b,host.nextSibling)}
  else{b.style.cssText+="position:fixed;right:12px;top:56px;z-index:41";document.body.appendChild(b)}
  b.onclick=open;
 }
 function boot(){regTool();button();}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
 setTimeout(boot,1200);setTimeout(boot,3000);
 window.CHG={open,close,add,paint,rigParams,R2,ACTS,boot};
})();
