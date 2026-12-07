/* scenebuild.js — مشهد من وصف: المستخدم بيكتب وصف بالعربي، والأداة تفهم أقرب مشهد وتبنيه طبقات على التايم لاين.
   مفيش صور ولا فيديو من النت: كل حاجة طبقات مرسومة (خلفيات + أشكال) + أصوات حقيقية موجودة في المشروع.
   الأصوات بتتسجل في sound/manifest.json مع المصدر والترخيص، وبتتحط بس لو فيه تسجيل حقيقي للمشهد. */
const SB=(()=>{
 /* ---------- خلفيات المشاهد (بتتضاف على BG الموجود في effects.js) ---------- */
 const R=Math.random;
 const rndS=(i)=>{const x=Math.sin(i*127.1)*43758.5453;return x-Math.floor(x)};
 const g2=(c,w,h,a,b)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(0,0,w,h)};
 const disc=(c,x,y,r,col,glow)=>{if(glow){const g=c.createRadialGradient(x,y,r*.2,x,y,r*glow);g.addColorStop(0,col);g.addColorStop(.35,col+"88");g.addColorStop(1,col+"00");c.fillStyle=g;c.beginPath();c.arc(x,y,r*glow,0,7);c.fill()}c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
 const ridge=(c,w,h,base,amp,seed,col)=>{c.fillStyle=col;c.beginPath();c.moveTo(0,h);for(let x=0;x<=w;x+=w/48){const y=base+Math.sin(x/w*3.1+seed)*amp*.5+Math.sin(x/w*7.7+seed*2.3)*amp*.25;c.lineTo(x,y)}c.lineTo(w,h);c.closePath();c.fill()};

 const SCENES={
  sea:{name:"بحر وغروب",bg:["بحر وغروب",(c,w,h,t,p)=>{
    g2(c,w,h,"#2a1b4e","#ff9a5a");const sy=h*.52;
    disc(c,w*.5,sy,w*.11,"#ffd9a0",3.2);
    c.fillStyle="#1b1230";c.fillRect(0,sy,w,h-sy);
    for(let i=0;i<9;i++){const y=sy+(h-sy)*(i/9)*(1+t*.02);c.fillStyle="rgba(255,200,140,"+(.22-i*.02)+")";const bw=w*(.16-i*.012);c.fillRect(w*.5-bw/2+(i%2?w*.02:-w*.02),y,bw,Math.max(1,h*.004))}
    for(let i=0;i<16;i++){const x=rndS(i)*w,y=sy+((t*w*.05+rndS(i+7)*h)%(h-sy));c.fillStyle="rgba(255,255,255,.10)";c.fillRect(x,y,w*.03,1.5)}
    ridge(c,w,h,h*.99,h*.02,1.2,"#0d0a18")}],
   accents:[{kind:"star",col:"#fff2c8",x:.2,y:.18,w:.012,h:.012,float:1},{kind:"star",col:"#fff2c8",x:.78,y:.12,w:.01,h:.01,float:1}],
   sounds:[],cam:{z:1.14}},

  desert:{name:"صحراء",bg:["صحراء",(c,w,h,t,p)=>{
    g2(c,w,h,"#f2b06a","#8a4b2a");disc(c,w*.72,h*.3,w*.09,"#fff0c0",3.4);
    ridge(c,w,h,h*.62,h*.05,2.1,"#d99a55");ridge(c,w,h,h*.72,h*.06,4.4,"#b97b3f");ridge(c,w,h,h*.84,h*.05,6.7,"#8d5729");
    for(let i=0;i<120;i++){c.fillStyle="rgba(255,240,200,.10)";c.fillRect(rndS(i)*w,(h*.62+rndS(i+3)*h*.38),2,2)}}],
   accents:[],sounds:[],cam:{z:1.1}},

  mountains:{name:"جبال",bg:["جبال",(c,w,h,t,p)=>{
    g2(c,w,h,"#0e1a2e","#5b7fa8");disc(c,w*.2,h*.22,w*.06,"#eaf4ff",3);
    ridge(c,w,h,h*.5,h*.1,1.7,"#33465e");ridge(c,w,h,h*.62,h*.12,3.3,"#22303f");
    c.fillStyle="#e8f4ff";for(let i=0;i<7;i++){const x=w*(.1+i*.12);c.beginPath();c.moveTo(x,h*.5-2);c.lineTo(x+w*.03,h*.5+h*.05);c.lineTo(x-w*.03,h*.5+h*.05);c.closePath();c.fill()}
    ridge(c,w,h,h*.78,h*.09,5.1,"#16202b")}],
   accents:[],sounds:[],cam:{z:1.12}},

  citynight:{name:"مدينة بالليل",bg:["مدينة بالليل",(c,w,h,t,p)=>{
    g2(c,w,h,"#05060f","#1b2440");for(let i=0;i<90;i++){c.fillStyle="rgba(255,255,255,"+(.25+rndS(i)*.5)+")";c.fillRect(rndS(i+1)*w,rndS(i+2)*h*.5,1.6,1.6)}
    disc(c,w*.82,h*.16,w*.035,"#dfe9ff",2.6);
    const n=9;for(let i=0;i<n;i++){const bw=w/n*.92,bx=i*w/n,by=h*.42+rndS(i)*h*.12;c.fillStyle="#0b1020";c.fillRect(bx,by,bw,h-by);
      for(let r=0;r<12;r++)for(let k=0;k<3;k++){if(rndS(i*40+r*3+k)>.55){c.fillStyle="rgba(255,214,140,"+(.35+rndS(i+r+k)*.5)+")";c.fillRect(bx+bw*.15+k*bw*.28,by+h*.03+r*h*.05,bw*.16,h*.02)}}}
    c.fillStyle="#05060f";c.fillRect(0,h*.94,w,h*.06)}],
   accents:[],sounds:["traffic.ogg","tuktuk_pass.ogg"],cam:{z:1.1}},

  street:{name:"حارة مصرية",bg:["حارة مصرية",(c,w,h,t,p)=>{
    g2(c,w,h,"#3a2a4e","#c98a5a");
    disc(c,w*.5,h*.2,w*.05,"#ffe1a8",2.6);
    c.fillStyle="#2a1f2e";c.beginPath();c.moveTo(0,0);c.lineTo(w*.28,0);c.lineTo(w*.36,h);c.lineTo(0,h);c.closePath();c.fill();
    c.fillStyle="#241a28";c.beginPath();c.moveTo(w,h);c.lineTo(w*.74,0);c.lineTo(w*.62,0);c.lineTo(w*.66,h);c.closePath();c.fill();
    for(let i=0;i<5;i++){const y=h*(.28+i*.13);c.fillStyle="rgba(255,200,140,.18)";c.fillRect(w*.06,y,w*.14,h*.02)}
    for(let i=0;i<3;i++){const x=w*(.34+i*.11),y=h*(.3+i*.06);c.strokeStyle="#0f0b14";c.lineWidth=2;c.beginPath();c.moveTo(x,h*.16);c.lineTo(x,y);c.stroke();
      c.fillStyle="rgba(255,214,140,.85)";c.beginPath();c.arc(x,y+h*.02,w*.012,0,7);c.fill();
      const g=c.createRadialGradient(x,y+h*.02,1,x,y+h*.02,w*.09);g.addColorStop(0,"rgba(255,214,140,.35)");g.addColorStop(1,"rgba(255,214,140,0)");c.fillStyle=g;c.beginPath();c.arc(x,y+h*.02,w*.09,0,7);c.fill()}
    c.fillStyle="#1b1420";c.fillRect(w*.3,h*.9,w*.42,h*.1)}],
   accents:[],sounds:["crowd_shouting.ogg","traffic.ogg","door_set.ogg"],cam:{z:1.08}},

  forest:{name:"غابة",bg:["غابة",(c,w,h,t,p)=>{
    g2(c,w,h,"#0d2a1e","#4b7a4a");
    for(let i=0;i<7;i++){const x=w*(i/6),bw=w*.03+rndS(i)*w*.03;c.fillStyle=i%2?"#12241a":"#0c1a13";c.fillRect(x-bw/2,0,bw,h)}
    c.fillStyle="rgba(20,60,40,.55)";for(let i=0;i<12;i++){const x=rndS(i)*w,y=rndS(i+5)*h*.5;c.beginPath();c.arc(x,y,w*.09,0,7);c.fill()}
    ridge(c,w,h,h*.88,h*.05,2.4,"#0a1710")}],
   accents:[],sounds:[],cam:{z:1.12}},

  rain:{name:"مطر",bg:["مطر",(c,w,h,t,p)=>{
    g2(c,w,h,"#1a2230","#4a5568");
    c.strokeStyle="rgba(190,215,255,.35)";c.lineWidth=1.2;
    for(let i=0;i<160;i++){const x=rndS(i)*w,y=((rndS(i+9)*h+t*h*.9)%h);c.beginPath();c.moveTo(x,y);c.lineTo(x-w*.006,y+h*.05);c.stroke()}
    c.fillStyle="rgba(10,14,20,.9)";c.fillRect(0,h*.9,w,h*.1);
    for(let i=0;i<24;i++){c.fillStyle="rgba(200,225,255,.18)";c.beginPath();c.ellipse(rndS(i+2)*w,h*.93+rndS(i+4)*h*.05,w*.03,3,0,0,7);c.fill()}}],
   accents:[],sounds:[],cam:{z:1.06}},

  stars:{name:"سما نجوم",bg:["سما نجوم",(c,w,h,t,p)=>{
    g2(c,w,h,"#03040c","#122040");
    for(let i=0;i<260;i++){const s=rndS(i);c.fillStyle="rgba(255,255,255,"+(.25+s*.75)+")";c.fillRect(rndS(i+1)*w,rndS(i+2)*h*.86,s>0.9?2.4:1.4,s>0.9?2.4:1.4)}
    const g=c.createLinearGradient(0,h*.2,w,h*.7);g.addColorStop(0,"rgba(140,170,255,0)");g.addColorStop(.5,"rgba(160,190,255,.10)");g.addColorStop(1,"rgba(140,170,255,0)");c.fillStyle=g;c.fillRect(0,0,w,h);
    ridge(c,w,h,h*.88,h*.04,3.3,"#05070f")}],
   accents:[],sounds:[],cam:{z:1.1}},

  campfire:{name:"نار ومخيم",bg:["نار ومخيم",(c,w,h,t,p)=>{
    g2(c,w,h,"#08060c","#241826");
    for(let i=0;i<120;i++){c.fillStyle="rgba(255,255,255,.5)";c.fillRect(rndS(i)*w,rndS(i+3)*h*.5,1.4,1.4)}
    const fx=w*.5,fy=h*.78;
    const g=c.createRadialGradient(fx,fy,1,fx,fy,w*.5);g.addColorStop(0,"rgba(255,170,60,.55)");g.addColorStop(.4,"rgba(255,120,40,.18)");g.addColorStop(1,"rgba(255,120,40,0)");c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<5;i++){const hh=h*(.09+Math.sin(t*6+i)*.012);c.fillStyle=i%2?"#ffb347":"#ff7a2e";c.beginPath();c.moveTo(fx-w*.03+i*w*.015,fy);c.quadraticCurveTo(fx-w*.02+i*w*.012,fy-hh*.6,fx+i*w*.004,fy-hh);c.quadraticCurveTo(fx+w*.02+i*w*.008,fy-hh*.5,fx+w*.025+i*w*.012,fy);c.closePath();c.fill()}
    for(let i=0;i<18;i++){const a=(t*.6+i*.7)%6.28;c.fillStyle="rgba(255,190,90,.7)";c.fillRect(fx+Math.sin(a)*w*.06*(1+i%3),fy-h*(.1+(i%5)*.05),2,2)}
    c.fillStyle="#0a070c";c.fillRect(0,h*.92,w,h*.08)}],
   accents:[],sounds:[],cam:{z:1.06}},

  cafe:{name:"قهوة",bg:["قهوة",(c,w,h,t,p)=>{
    g2(c,w,h,"#2b1d16","#6b4426");
    for(let i=0;i<4;i++){c.fillStyle="rgba(255,214,150,.10)";c.beginPath();c.arc(w*(.2+i*.2),h*.18,w*.07,0,7);c.fill()}
    c.fillStyle="rgba(20,12,8,.85)";c.fillRect(0,h*.62,w,h*.38);
    for(let i=0;i<3;i++){const x=w*(.22+i*.28);c.fillStyle="#1a1008";c.beginPath();c.ellipse(x,h*.66,w*.1,h*.02,0,0,7);c.fill();
      c.fillStyle="#f3e2c8";c.fillRect(x-w*.012,h*.58,w*.024,h*.08)}
    const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,"rgba(255,200,120,.16)");g.addColorStop(1,"rgba(255,200,120,0)");c.fillStyle=g;c.fillRect(0,0,w,h)}],
   accents:[],sounds:["cutlery.ogg","crowd_shouting.ogg"],cam:{z:1.08}}
 };
 Object.assign(BG,Object.fromEntries(Object.entries(SCENES).map(([k,v])=>[k,v.bg])));

 /* ---------- الفهم: كلمات عربي + مصري ---------- */
 const LEX={
  sea:["بحر","البحر","موج","أمواج","شاطئ","شط","ساحل","غروب على البحر","مركب","مراكب","صياد","بحرية","مياه","بحرنا"],
  desert:["صحراء","رمال","رمل","كثبان","سينا","واحة","جمل","جمال","بيداء","رمضاء"],
  mountains:["جبل","جبال","قمم","مرتفعات","وادي","هضبة","ثلج على الجبل"],
  citynight:["مدينة","القاهرة","شارع كبير","ناطحات","سيتي","مدينة بالليل","أضواء المدينة","زحمة عربيات","عمارات","سكاي لاين"],
  street:["حارة","شارع","زقاق","حوش","ميدان","سوق","بازار","قهوة بلدي","حارة مصرية","شارع مصري","عربيات","تكاتك","توك توك","باب","ناس في الشارع"],
  forest:["غابة","شجر","أشجار","خشب","أدغال","حديقة كبيرة","نخيل","واحة شجر"],
  rain:["مطر","شتا","شتي","مطرة","برق","رعد","مزاج الشتا","يوم مطير","شتاء"],
  stars:["نجوم","سما","سماء","ليل","نجمة","مجره","فضاء","قمر","ليلة صافية","سما نجوم"],
  campfire:["نار","نار المخيم","لهب","حطب","مخيم","رحلة","برية","شواية","نار هادية"],
  cafe:["قهوة","كافيه","مقهى","أهوة","شاي","كوباية","ترابيزة","فطار","مطعم صغير","جلسة"]
 };
 const clean=s=>String(s||"").toLowerCase().replace(/[إأآا]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[ًٌٍَُِّْـ]/g,"").replace(/[^\u0600-\u06FF\w\s]/g," ");
 function parse(text){
  const s=clean(text);const score={};
  for(const k in LEX)for(const w of LEX[k]){const ww=clean(w);if(!ww)continue;
   const hits=s.split(/\s+/).filter(t=>t===ww).length;
   const sub=s.includes(ww)?1:0;
   score[k]=(score[k]||0)+hits*3+sub}
  let best=null,bv=0;for(const k in score)if(score[k]>bv){bv=score[k];best=k}
  return {id:best&&bv>0?best:"street",score:bv,matched:best!=null&&bv>0};
 }

 /* ---------- البناء ---------- */
 let last=null;
 function clearBuilt(){
  if(!last)return;S.clips=S.clips.filter(c=>!(c._sb&&c._sb===last));last=null;
  try{buildTL()}catch(e){}
 }
 async function bufFor(file){
  try{const r=await fetch("sound/"+file);const ab=await r.arrayBuffer();return await ac().decodeAudioData(ab)}catch(e){return null}
 }
 async function build(text,forceId){
  const p=parse(text);const id=forceId||p.id;const sc=SCENES[id];if(!sc)return null;
  clearBuilt();const tag="sb"+Date.now();
  const dur=Math.max(6,Math.min(20,(S.defDur||6)+2));
  snap&&snap();
  const bg=addClip({type:"bg",track:"bg",kind:id,pal:0,start:0,dur,p:{}},false);bg._sb=tag;
  (sc.accents||[]).forEach(a=>{const c=addClip({type:"shape",track:"shape",kind:a.kind,start:0,dur,p:{col:a.col,x:a.x,y:a.y,w:a.w,h:a.h,soft:true,float:!!a.float,op:.9}},false);c._sb=tag});
  /* حركة كاميرا: زوم هادي داخل المشهد */
  S.camK=[{t:0,x:S.w/2,y:S.h/2,z:1,rot:0},{t:dur,x:S.w/2,y:S.h/2,z:(sc.cam&&sc.cam.z)||1.1,rot:0}];
  S.cam=S.cam||{x:S.w/2,y:S.h/2,z:1,rot:0};
  S.dur=Math.max(S.dur||0,dur);
  for(const f of (sc.sounds||[])){
   const b=await bufFor(f);if(!b)continue;
   const c=addClip({type:"audio",track:"audio",buf:b,name:f.replace(/\.ogg$/,""),start:0,dur:Math.min(b.duration,dur),p:{vol:.35,loop:1}},false);c._sb=tag}
  last=tag;buildTL();S.sel=bg.id;insp&&insp();req();
  return {id,name:sc.name,matched:p.matched,score:p.score,dur,sounds:(sc.sounds||[])};
 }
 function scenes(){return Object.keys(SCENES).map(k=>({id:k,name:SCENES[k].name,sounds:SCENES[k].sounds}))}

 /* ---------- الواجهة ---------- */
 let P=null,box=null;
 function ui(){
  if(!document.getElementById("sbBtn")){
   const b=document.createElement("button");b.id="sbBtn";b.textContent="مشهد من وصف";
   b.style.cssText="position:fixed;right:12px;bottom:56px;z-index:41;height:34px;padding:0 12px;border-radius:11px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-weight:700;font-size:12px;cursor:pointer";
   b.onclick=open;document.body.appendChild(b)}
  if(!P){
   P=document.createElement("div");P.id="sbPanel";
   P.style.cssText="position:fixed;inset:auto 8px 8px 8px;z-index:60;max-height:78vh;overflow:auto;padding:12px;border-radius:16px;background:linear-gradient(160deg,#1d2440,#111726);border:1px solid #ffffff22;box-shadow:0 12px 30px #000a;direction:rtl;display:none;font-family:inherit";
   P.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:14px">مشهد من وصف</b><button id="sbX" style="background:#0000;border:0;color:#9fb;font-size:20px;cursor:pointer">×</button></div>'+
    '<textarea id="sbTxt" rows="3" placeholder="اكتب وصف المشهد… مثال: غروب على البحر مع موج هادي" style="width:100%;border-radius:12px;border:1px solid #ffffff22;background:#0d1220;color:#e8eeff;padding:10px;font-size:14px;direction:rtl"></textarea>'+
    '<button id="sbGo" style="margin-top:8px;width:100%;height:40px;border-radius:12px;border:0;background:linear-gradient(90deg,#6c8cff,#a78bfa);color:#fff;font-weight:800;font-size:14px;cursor:pointer">ابنِ المشهد</button>'+
    '<div id="sbSay" style="margin-top:10px;font-size:13px;color:#cbd6ea"></div>'+
    '<div id="sbChips" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"></div>'+
    '<div style="margin-top:8px;font-size:11px;color:#8fa0bd">طبقات مرسومة + أصوات حقيقية من مكتبة المشروع. مفيش صور ولا فيديو من النت.</div>';
   document.body.appendChild(P);
   P.querySelector("#sbX").onclick=()=>{P.style.display="none"};
   P.querySelector("#sbGo").onclick=async()=>{const t=P.querySelector("#sbTxt").value;await run(t)};
  }
  const chips=P.querySelector("#sbChips");chips.innerHTML="";
  for(const s of scenes()){const c=document.createElement("button");c.textContent=s.name;
   c.style.cssText="padding:6px 10px;border-radius:999px;border:1px solid #ffffff26;background:#0f1526;color:#cfe;font-size:12px;cursor:pointer";
   c.onclick=async()=>{await run(P.querySelector("#sbTxt").value||s.name,s.id)};
   chips.appendChild(c)}
 }
 function open(){ui();P.style.display="block";setTimeout(()=>P.querySelector("#sbTxt").focus(),50)}
 async function run(text,forceId){
  ui();const r=await build(text,forceId);if(!r)return toast&&toast("مقدرتش أبني المشهد");
  P.querySelector("#sbSay").innerHTML="<b>فهمت:</b> "+r.name+" — "+(r.matched?"من كلامك":"مفيش كلمة عرفتها، دي أقرب بداية")+
   "<br><span style='color:#8fa0bd;font-size:11px'>مدة "+r.dur+" ث · أصوات: "+(r.sounds.length?r.sounds.join("، "):"مفيش تسجيل حقيقي للمشهد ده")+" · دوس على أي مشهد تحت تبدّله</span>";
  toast&&toast("اتبنى مشهد: "+r.name);
 }
 try{if(typeof inspHook==="function"){}}catch(e){}
 return{parse,build,scenes,open,ui,SCENES,LEX};
})();
window.SB=SB;
