/* scenebuild.js — مشهد من وصف: المستخدم بيكتب وصف بالعربي، والأداة تفهم أقرب مشهد وتبنيه طبقات على التايم لاين.
   مفيش صور ولا فيديو من النت: خلفيات مرسومة (sbscenes.js) + عناصر مرسومة + شخصيات عصا مرسومة + أصوات حقيقية من مكتبة المشروع. */
const SB=(()=>{
 const LIB=window.SBLIB||{BGS:{},PROPS:{}};
 Object.assign(BG,Object.fromEntries(Object.entries(LIB.BGS).map(([k,v])=>[k,v])));
 /* تسجيل العناصر في محرك الرسم بالكود: عنصر = كليب نوعه code، بيتحرك ويتكبّر ويتحذف زي أي طبقة */
 const PROPS=LIB.PROPS||{};
 let regged=false;
 function regProps(){
  if(regged||!window.DRAW||!DRAW.register)return;regged=true;
  for(const id in PROPS){const p=PROPS[id];
   try{DRAW.register(id,p.n,"prop",(x,w,h,t,P)=>p.fn(x,w*(P.x??.5),h*(P.y??.5),w*(P.sz||.3),t,P),{sz:.3})}catch(e){}}
 }

 /* ---------- الفهم: كلمات عربي + مصري ---------- */
 const LEX={
  sea:["بحر","البحر","موج","أمواج","شاطئ","شط","ساحل","مركب","مراكب","صياد","مياه","بحرية"],
  desert:["صحراء","رمال","رمل","كثبان","سينا","واحة","جمل","جمال","بيداء"],
  mountains:["جبل","جبال","قمم","مرتفعات","وادي","هضبة"],
  citynight:["مدينة","القاهرة","ناطحات","مدينة بالليل","أضواء المدينة","زحمة","عمارات"],
  street:["حارة","شارع","زقاق","حوش","ميدان","حارة مصرية","شارع مصري","تكاتك","توك توك","باب"],
  forest:["غابة","شجر","أشجار","أدغال","نخيل","خضرة"],
  rain:["مطر","شتا","شتي","مطرة","برق","رعد","شتاء","مطرية"],
  stars:["نجوم","سما","سماء","ليل","نجمة","مجره","فضاء","قمر","ليلة صافية"],
  campfire:["نار","لهب","حطب","مخيم","رحلة","برية","شواية"],
  cafe:["قهوة","كافيه","مقهى","أهوة","شاي","فطار","مطعم صغير","جلسة"],
  mtn_dawn:["فجر","شفق","جبال الفجر","صباحية","شروق","طلوع الشمس"],
  desert_night:["صحراء بالليل","ليل في الصحراء","نجوم الصحراء","سهرة صحرا"],
  river:["نهر","نيل","مياه جارية","ترعة","كورنيش"],
  beach:["بلكونة بحر","شاطئ رملي","بحر وشمس","مصيف","ساحل رملي","اجازة بحر"],
  farm:["مزرعة","حقل","زرع","أرض زراعية","فلاح","بقر","خضار","جرين"],
  snow:["تلج","ثلج","جليد","برد","جبل تلج","شتا تلج"],
  road:["طريق","شارع رئيسي","أوتوستراد","محور","طريق سريع","كوبري طويل"],
  market:["سوق","بازار","سوق شعبي","بسطة","خضار سوق"],
  bridge:["كوبري","جسر","كوبري النيل"],
  metro:["مترو","محطة","محطة مترو","قطار","رصيف"],
  petrol:["محطة بنزين","بنزين","وقود","غاز"],
  terrace:["تراس","تراس كافيه","قعدة برة","شارع قهاوي"],
  living:["صالون","أوضة قعدة","بيت","قعدة البيت","أنتريه"],
  kitchen:["مطبخ","طبخ","أكل","بوتاجاز","تلاجة"],
  bedroom:["أوضة نوم","غرفة نوم","سرير","نوم"],
  balcony:["بلكونة","شرفة","بلكونة البيت"],
  roof:["سطح","سطوح","سطح البيت"],
  office:["مكتب","أوفيس","شغل","شركة","اجتماع"],
  newsdesk:["استوديو","أخبار","ديسك","نشرة","برنامج","توك شو"],
  courtroom:["محكمة","قاضي","محاكمة","قاعة محكمة","مطرقة"],
  bank:["بنك","شباك","موظف بنك","صرافة","تحويل"],
  classroom:["فصل","مدرسة","سبورة","طلبة","حصة","جامعة"],
  gulf:["خليج","خليجي","دبي","الرياض","السعودية","الكويت","الإمارات","عمارة خليجية"],
  northafrica:["شمال أفريقيا","المغرب","تونس","الجزائر","أزقة زرقا","مدينة بيضا"],
  europe:["أوروبا","أوروبي","باريس","لندن","بيوت أوروبية","شارع أوروبي"],
  eastasia:["شرق آسيا","آسيوي","اليابان","الصين","معبد","فوانيس حمرا"],
  america:["أمريكا","أمريكي","نيويورك","شوارع أمريكا","نيون"],
  southasia:["جنوب آسيا","الهند","باكستان","سوق هندي","أزقة هندية"],
  africa:["أفريقيا","أفريقي","سافانا","أكاسيا","أدغال أفريقيا"],
  plains:["سهل","سهول","حقول","أرض مفتوحة","مراعي","جرين واسع"],
  hospital:["مستشفى","مستشفي","عيادة","طبيب","دكتور","تمريض","إسعاف","عمليات"],
  police:["قسم شرطة","شرطة","بوليس","نقطة شرطة","تحقيق"],
  parliament:["برلمان","مجلس النواب","مجلس الشعب","برلماني","جلسة برلمان"],
  stock:["بورصة","أسهم","تداول","سوق المال","مؤشر"],
  meeting:["اجتماع","قاعة اجتماعات","بورد","مجلس إدارة"],
  server:["سيرفر","سيرفرات","داتا سنتر","غرفة سيرفرات","شبكة"],
  airport:["مطار","مطار القاهرة","طيران","صالة سفر"],
  garage:["جراج","ورشة","ميكانيكا"],
  tunnel:["نفق","أنفاق","تحت الأرض"],
  square:["ميدان","ميدان التحرير","ساحة"],
  restaurant:["مطعم","عشاء","غداء"],
  kiosk:["كشك","كشك بيع","بوفيه"]
 };
 const PROPLX={palm:["نخلة","نخل","نخيل"],tree:["شجرة","شجر"],cactus:["صبار","صبّار"],bush:["شجيرة","خضرة"],rock:["حجر","صخرة","طوب"],
  boat:["مركب","فلوكة","قارب"],umbrella:["شمسية","مظلة شمس"],bench:["مقعد","بنش"],streetlamp:["عمود نور","نور شارع","لمبة شارع"],
  trafficlight:["إشارة","إشارة مرور"],car:["عربية","سيارة","عربيات"],bus:["أتوبيس","باص"],tuktuk:["توك توك","تكاتك"],
  stall:["بسطة","كشك"],crate:["صندوق","صناديق"],barrel:["برميل"],awning:["مظلة محل","مظلة"],
  table:["ترابيزة","طربيزة","طاولة"],chair:["كرسي","كراسي"],cup:["كوباية","كوب","فنجان"],sofa:["كنبة","كنب"],
  plant:["نبتة","زرعة"],tv:["تليفزيون","شاشة تليفزيون"],fridge:["تلاجة"],stove:["بوتاجاز"],bed:["سرير"],
  desk:["مكتب خشب","ديسك"],monitor:["شاشة","كمبيوتر"],mic:["ميكروفون","مايك"],gavel:["مطرقة"],counter:["شباك بنك","كاونتر"],
  blackboard:["سبورة"],sign:["لافتة","يافطة"],watertank:["خزان","خزان مياه"],dish:["دش","طبق دش"],minaret:["مأذنة","ماذنة"],
  dome:["قبة","جامع"],};
 const FIGLX={walk:["ماشي","بيمشي","يمشي","سايق","رايح","متمشي"],sit:["قاعد","جالس","يقعد","قعدة"],
  point:["بيشاور","يشاور","بيأشر","مشير"],wave:["بيحيي","يسلم","بيقول أهلا"],stand:["واقف","يقف","واقفين"]};
 const FIGWORD=["راجل","رجل","ست","امرأة","ستات","بنت","ولد","طفل","أطفال","شخص","أشخاص","ناس","حد","واحد","ماشي","قاعد","واقف","بيشاور"];
 const clean=s=>String(s||"").toLowerCase().replace(/[إأآا]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[ًٌٍَُِّْـ]/g,"").replace(/[^\u0600-\u06FF\w\s]/g," ");
 function hits(s,list){let n=0;const toks=s.split(/\s+/);for(const w of list){const ww=clean(w);if(!ww)continue;if(toks.indexOf(ww)>=0)n+=3;else if(s.indexOf(ww)>=0)n+=1}return n}
 function parse(text){
  const s=clean(text);const score={};
  for(const k in LEX)score[k]=hits(s,LEX[k]);
  let best=null,bv=0;for(const k in score)if(score[k]>bv){bv=score[k];best=k}
  const props=[];for(const id in PROPLX)if(hits(s,PROPLX[id])>0)props.push(id);
  let fig=null;for(const m in FIGLX)if(hits(s,FIGLX[m])>0){fig=m;break}
  const wantsFig=fig||hits(s,FIGWORD)>0;
  return {id:best&&bv>0?best:"street",score:bv,matched:best!=null&&bv>0,props,fig:wantsFig?(fig||"stand"):null};
 }

 /* ---------- البناء ---------- */
 let last=null,lastInfo=null;
 function clearBuilt(){
  if(!last)return;S.clips=S.clips.filter(c=>!(c._sb&&c._sb===last));last=null;try{buildTL()}catch(e){}
 }
 async function bufFor(file){try{const r=await fetch("sound/"+file);const ab=await r.arrayBuffer();return await ac().decodeAudioData(ab)}catch(e){return null}}
 /* مكوّنات الـprefab: كلمة في الوصف -> مكوّن + مكانه الافتراضي */
 const PREFMAP={
  mashrabiya:{w:["مشربية","مشربيات","مشربيه","مشربيه خشب"],sz:[.26,.2],mts:1.75},
  shish:{w:["شيش","ضلفة شيش","ضلفتين"],sz:[.22,.2],mts:1.65},
  window:{w:["شباك","شبابيك","نافذة","نوافذ"],sz:[.24,.18],mts:1.65},
  balcony:{w:["بلكونة","بلكونات","بلكونه"],sz:[.26,.06],mts:1.8},
  shop:{w:["محل","محلات","دكان","بقالة"],sz:[.34,.16],mts:2.8,yb:.18},
  chair:{w:["كرسي","كراسي","كرسي خشب"],sz:[.09,.05],y:.78},
  table:{w:["ترابيزة","طربيزة","ترابيزه"],sz:[.13,.05],y:.78},
  plant:{w:["نبات","نباتات","اصيص","أصيص"],sz:[.09,.06],y:.78},
  crate:{w:["قفص","اقفاص","صندوق","صناديق"],sz:[.09,.06],y:.78}
 };
 const LOOKS=(window.SBLOOKS||{SKIN:["#e8b98a"],HAIR:["#2a2018"],CLOTH:["#4a6fa8"],STYLES:["short"]});
 function lookFor(i){return {skin:LOOKS.SKIN[i%LOOKS.SKIN.length],hair:LOOKS.HAIR[(i*2+1)%LOOKS.HAIR.length],cloth:LOOKS.CLOTH[(i*3+2)%LOOKS.CLOTH.length],hs:LOOKS.STYLES[i%LOOKS.STYLES.length]}}
 async function build(text,forceId,opts){
  regProps();try{if(LIB.regDRAW)LIB.regDRAW()}catch(e){}try{if(window.SBFIG3D)SBFIG3D.reg()}catch(e){}
  const p=parse(text);const id=forceId||p.id;const sc=LIB.BGS[id];if(!sc)return null;
  clearBuilt();const tag="sb"+Date.now();
  const dur=Math.max(6,Math.min(20,(S.defDur||6)+2));
  try{snap&&snap()}catch(e){}
  const bg=addClip({type:"bg",track:"bg",kind:id,pal:0,start:0,dur,p:{}},false);bg._sb=tag;
  const putProps=(opts&&opts.props)||p.props;
  const madeProps=[];
  /* الكاميرا بتاعة المشهد (لو ليه عمق): كل عنصر بيتحط على الأرض عند عمق Z بالمتر،
     فمقاسه ومكانه بيتحسبوا بالإسقاط بدل أرقام ثابتة. */
  const cam=(LIB&&LIB.cam&&LIB.cam(id))||(window.SBLIB&&window.SBLIB.cam&&window.SBLIB.cam(id))||null;
  const mw=Math.min(S.w||1080,S.h||1920),mn=mw/(S.w||1080);
  const at=(Z,X)=>{ if(!cam)return {x:Math.max(.08,Math.min(.92,.5+(X||0)*.12)),y:.8,sz:.26};
   return {x:cam.cx+cam.f*(X||0)/Z, y:cam.cy+cam.f*cam.EH/Z, sz:(cam.f/Z)/mn}; };
  putProps.slice(0,5).forEach((pid,i,n)=>{
   const pr=PROPS[pid];if(!pr)return;
   const Z=6.2+((i*1.9)%6.0), X=(i%2?1:-1)*(1.34+((i%3)*.06));
   const pos=at(Z,X);
   const c=addClip({type:"code",gen:"sbp_"+pid,name:pr.n,track:"v2",start:0,dur,
    p:{x:Math.max(.04,Math.min(.96,pos.x)),y:Math.max(.2,Math.min(.96,pos.y)),sz:pos.sz*1.0,sc:1,op:1,flip:i%2===1}},false);
   c._sb=tag;madeProps.push(pr.n);
  });
  /* مكوّنات prefab من الوصف: بتتحط على الحيطة أو على الأرض بالإسقاط */
  const madePrefs=[];
  try{
   if(window.SBPRE&&window.SBPRE.regDRAW)SBPRE.regDRAW();
   const found=[];
   for(const k in PREFMAP){const m=PREFMAP[k];if(hits(text,m.w)>0||m.w.some(w=>text.indexOf(w)>=0))found.push(k)}
   const wallOnes=["mashrabiya","shish","window","balcony","shop"];
   /* خانات فاضية محسوبة من شبكة شبابيك المشهد نفسه:
      الحيطة الشمال شبابيكها Z 3.2+3.1k (+.35 لكل دور) — الفراغات 5.5-6.2 و8.3-9.3 و11.7-12.4
      الحيطة اليمين شبابيكها Z 3.9+3.6k (+.4 لكل دور) — الفراغات 6.4-7.4 و9.9-10.9
      الفراغ الرأسي: بين دور 0 (لحد 4.45) ودور 1 (من 5.6) على الشمال، وبين 5.35 و6.4 على اليمين. */
   const WSLOTS=[{X:-1.66,Z:5.05,Yb:2.0},{X:-1.66,Z:6.30,Yb:2.0},{X:-1.66,Z:7.60,Yb:2.0},{X:-1.66,Z:9.10,Yb:2.0}];
   /* المحل بيتحط على عمق أكبر عشان ما ينزلش لآخر الكادر، وقاعدته على الأرض */
   const SSHOPS=[{X:1.66,Z:10.4,Yb:.35},{X:-1.66,Z:14.2,Yb:.35}];
   let si=0;
   const FSLOTS=[{X:-1.36,Z:8.6},{X:1.36,Z:9.4},{X:-1.36,Z:10.2},{X:1.36,Z:11.0}];
   let wi=0,fi=0;
   const wallPick=found.filter(k=>wallOnes.indexOf(k)>=0).slice(0,3);
   const floorPick=found.filter(k=>wallOnes.indexOf(k)<0).slice(0,1);
   wallPick.concat(floorPick).forEach((k)=>{
    const m=PREFMAP[k],wall=wallOnes.indexOf(k)>=0;
    let pos,ww,hh,sk=0;
    if(wall&&cam){
     const sl=(k==="shop")?SSHOPS[si++%SSHOPS.length]:WSLOTS[wi++%WSLOTS.length];
     const halfM=(m.mts||1.1)/2, Z=sl.Z, X=sl.X, Yb=(m.yb!=null?m.yb:sl.Yb);
     const xN=cam.cx+cam.f*X/(Z-halfM), xF=cam.cx+cam.f*X/(Z+halfM);
     const yN=cam.cy-cam.f*(Yb-cam.EH)/(Z-halfM), yF=cam.cy-cam.f*(Yb-cam.EH)/(Z+halfM);
     ww=Math.abs(xF-xN);
     hh=ww*(m.sz[1]/m.sz[0]);
     sk=(yF-yN)/((xF-xN)||1e-6);
     if(sk>.6)sk=.6; if(sk<-.6)sk=-.6;
     const x0=Math.min(xN,xF), y0=(x0===xN?yN:yF);
     pos={x:x0,y:y0-hh};
    }else{
     const sl=FSLOTS[fi++%FSLOTS.length];
     pos=at(sl.Z,sl.X);
     const unit=cam?cam.f/sl.Z:.3;
     ww=unit*.62; hh=ww*(m.sz[1]/m.sz[0]);
     pos.y-=hh; pos.x-=ww*.5;
    }
   const c=addClip({type:"code",gen:"sbpf_"+k,name:"مكوّن "+k,track:"v2",start:0,dur,
     p:{x:pos.x,y:pos.y,w:ww,h:hh,op:1,sk:sk}},false);
    c._sb=tag;madePrefs.push(k);
   });
  }catch(e){}
  const figs=[];
  if(p.fig){
   const pos=at(4.6,0);
   const c=addClip({type:"code",gen:(window.SBFIG3D?"f3d_":"sbp_stick_")+p.fig,name:"شخصية",track:"v2",start:0,dur,
    p:Object.assign({x:pos.x,y:pos.y,sz:pos.sz*1.02,sc:1,op:1,z:4.6},lookFor(0))},false);
   c._sb=tag;figs.push(p.fig);
   try{if(window.SBFIG3D)SBFIG3D.preload("man")}catch(e){}
  }
  S.camK=[{t:0,x:S.w/2,y:S.h/2,z:1,rot:0},{t:dur,x:S.w/2,y:S.h/2,z:(sc&&sc[2])||1.1,rot:0}];
  S.cam=S.cam||{x:S.w/2,y:S.h/2,z:1,rot:0};
  S.dur=Math.max(S.dur||0,dur);
  const sounds=[];
  for(const f of (sc[3]||[])){try{const b=await bufFor(f);if(!b)continue;sounds.push(f.replace(/\.ogg$/,""));
   const c=addClip({type:"audio",track:"audio",buf:b,name:f.replace(/\.ogg$/,""),start:0,dur:Math.min(b.duration,dur),p:{vol:.35}},false);c._sb=tag}catch(e){}}
  last=tag;lastInfo={id,name:sc[0],matched:p.matched,score:p.score,dur,sounds,props:madeProps,fig:p.fig,prefabs:madePrefs};
  try{buildTL();S.sel=bg.id;insp&&insp();req()}catch(e){}
  return lastInfo;
 }
 function scenes(){return Object.keys(LIB.BGS).map(k=>({id:k,name:LIB.BGS[k][0],sounds:LIB.BGS[k][3]||[]}))}
 function props(){return Object.keys(PROPS).map(k=>({id:k,name:PROPS[k].n}))}

 /* ---------- الواجهة ---------- */
 let P=null;
 function ui(){
  if(!document.getElementById("sbBtn")){
   const b=document.createElement("button");b.id="sbBtn";b.textContent="مشهد من وصف";
   b.style.cssText="position:fixed;right:12px;bottom:56px;z-index:41;height:34px;padding:0 12px;border-radius:11px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-weight:700;font-size:12px;cursor:pointer";
   b.onclick=open;document.body.appendChild(b)}
  if(!P){
   P=document.createElement("div");P.id="sbPanel";
   P.style.cssText="position:fixed;inset:auto 8px 8px 8px;z-index:60;max-height:80vh;overflow:auto;padding:12px;border-radius:16px;background:linear-gradient(160deg,#1d2440,#111726);border:1px solid #ffffff22;box-shadow:0 12px 30px #000a;direction:rtl;display:none;font-family:inherit";
   P.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:14px">مشهد من وصف</b><button id="sbX" style="background:#0000;border:0;color:#9fb;font-size:20px;cursor:pointer">×</button></div>'+
    '<textarea id="sbTxt" rows="3" placeholder="اكتب وصف المشهد… مثال: راجل ماشي في حارة مصرية بالليل" style="width:100%;border-radius:12px;border:1px solid #ffffff22;background:#0d1220;color:#e8eeff;padding:10px;font-size:14px;direction:rtl"></textarea>'+
    '<button id="sbGo" style="margin-top:8px;width:100%;height:40px;border-radius:12px;border:0;background:linear-gradient(90deg,#6c8cff,#a78bfa);color:#fff;font-weight:800;font-size:14px;cursor:pointer">ابنِ المشهد</button>'+
    '<div id="sbSay" style="margin-top:10px;font-size:13px;color:#cbd6ea"></div>'+
    '<div id="sbChips" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"></div>'+
    '<div style="margin-top:10px;font-size:11px;color:#8fa0bd">عناصر تضيفها فوق المشهد</div><div id="sbProps" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px"></div>'+
    '<div style="margin-top:8px;font-size:11px;color:#8fa0bd">كل حاجة طبقات مرسومة + أصوات حقيقية من مكتبة المشروع. مفيش صور ولا فيديو من النت.</div>';
   document.body.appendChild(P);
   P.querySelector("#sbX").onclick=()=>{P.style.display="none"};
   P.querySelector("#sbGo").onclick=()=>run(P.querySelector("#sbTxt").value);
   const chips=P.querySelector("#sbChips");
   for(const s of scenes()){const c=document.createElement("button");c.textContent=s.name;
    c.style.cssText="padding:6px 10px;border-radius:999px;border:1px solid #ffffff26;background:#0f1526;color:#cfe;font-size:12px;cursor:pointer";
    c.onclick=()=>run(P.querySelector("#sbTxt").value||s.name,s.id);chips.appendChild(c)}
   const pb=P.querySelector("#sbProps");
   for(const pr of props()){const c=document.createElement("button");c.textContent="+ "+pr.name;
    c.style.cssText="padding:5px 9px;border-radius:999px;border:1px solid #ffffff22;background:#101a2c;color:#bcd;font-size:11px;cursor:pointer";
    c.onclick=()=>addProp(pr.id);pb.appendChild(c)}
   if(window.CHAR2D){const c=document.createElement("button");c.textContent="+ شخصية 2D (صور شفافة)";
    c.style.cssText="padding:5px 9px;border-radius:999px;border:1px solid #6c8cff66;background:#16203a;color:#cfe;font-size:11px;cursor:pointer";
    c.onclick=()=>addChar2D();pb.appendChild(c)}
  }
 }
 function open(){ui();P.style.display="block";setTimeout(()=>P.querySelector("#sbTxt").focus(),50)}
 function addProp(pid){
  regProps();const pr=PROPS[pid];if(!pr)return;
  const c=addClip({type:"code",gen:pid,name:pr.n,track:"v2",start:S.t||0,dur:Math.max(2,(S.defDur||5)),p:{x:.5,y:.74,sz:.24,sc:1,op:1}},true);
  try{buildTL();req();toast("اتضاف: "+pr.n)}catch(e){}
  return c;
 }
 function addFigure(mode){
  regProps();const m=mode||"walk";
  const c=addClip({type:"code",gen:"stick_"+m,name:"شخصية",track:"v2",start:S.t||0,dur:Math.max(2,(S.defDur||5)),p:Object.assign({x:.5,y:.86,sz:.3,sc:1,op:1},lookFor(Date.now()%6))},true);
  try{buildTL();req();toast("اتضافت شخصية")}catch(e){}
  return c;
 }
 /* شخصية 2D من حزمة الأصول: الطول بيتحسب من meta، والقدمين على خط الأرض */
 async function addChar2D(seq){
  if(!window.CHAR2D)return null;
  try{await CHAR2D.init()}catch(e){}
  const meta=CHAR2D.meta&&CHAR2D.meta();
  const c=addClip({type:"code",gen:"char2d",name:"شخصية 2D",track:"v2",start:S.t||0,dur:Math.max(2,(S.defDur||5)),
   p:{x:.5,y:.88,h:.28,seq:seq||"idle",fps:(meta&&meta.fps)||30,sc:1,op:1}},true);
  try{CHAR2D.preload(seq||"idle")}catch(e){}
  try{buildTL();req();toast(meta?"اتضافت شخصية 2D":"حزمة الشخصية مش موجودة — هتتحمّل لما تتوفر")}catch(e){}
  return c;
 }
 async function run(text,forceId,opts){
  ui();const r=await build(text,forceId,opts);if(!r)return toast&&toast("مقدرتش أبني المشهد");
  const bits=["<b>فهمت:</b> "+r.name+" — "+(r.matched?"من كلامك":"مفيش كلمة عرفتها، دي أقرب بداية")];
  if(r.props.length)bits.push("عناصر: "+r.props.join("، "));
  if(r.fig)bits.push("شخصية مرسومة: "+({walk:"ماشية",sit:"قاعدة",point:"بتشاور",wave:"بتحيّي",stand:"واقفة"}[r.fig]));
  if(!r.sounds.length)bits.push("مفيش تسجيل صوتي حقيقي للمشهد ده");
  P.querySelector("#sbSay").innerHTML=bits.join("<br>")+"<br><span style='color:#8fa0bd;font-size:11px'>مدة "+r.dur+" ث · دوس على أي مشهد تحت تبدّله</span>";
  toast&&toast("اتبنى مشهد: "+r.name);
 }
 return {parse,build,scenes,props,open,ui,addProp,addFigure,addChar2D,LEX,PROPLX,FIGLX,last:()=>lastInfo};
})();
window.SB=SB;
