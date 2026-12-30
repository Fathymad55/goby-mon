/* Goby mon — أداة «المشهد»: عالم مرسوم بالكود (طريق، عربيات، سما، سحاب، مطر).
   المحرك في world.js. هنا الواجهة بس: نفس دالة الرسم في المعاينة والتصدير. */
(function(){
 if(window.STC&&STC.get&&STC.get("world"))return;
 const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const ASPECTS=[["9:16","طولي 9:16"],["16:9","عريض 16:9"],["1:1","مربع 1:1"]];
 const QUALS=[["light","خفيف"],["balanced","متوازن"],["high","عالي"]];
 /* أماكن جاهزة: كل مكان بيظبط الأرض والهضاب والشجر والأنوار والعربيات والساعة والكاميرا */
 const SCENES=[
  ["road","طريق زراعي",{ground:"grass",hillsType:"rock",hillsN:3,haze:.50,hour:17.4,trees:1,treesN:14,lamps:1,lampsN:7,cars:6,peds:1,pedsN:10,bikes:1,bikesN:4,curve:.06,sunSize:1,camY:0,camOrbit:18,rain:0}],
  ["desert","طريق صحراوي",{ground:"sand",hillsType:"sand",hillsN:4,haze:.78,hour:16.3,trees:0,treesN:0,lamps:0,lampsN:0,cars:3,peds:0,pedsN:0,bikes:0,bikesN:0,curve:.14,sunSize:1.30,camY:.6,camOrbit:22}],
  ["city","مدينة وميدان",{ground:"dirt",hillsType:"rock",hillsN:1,haze:.55,hour:19.4,trees:1,treesN:8,lamps:1,lampsN:16,cars:10,peds:1,pedsN:18,bikes:1,bikesN:6,curve:0,sunSize:1,camY:.4,camOrbit:16,rain:0}],
  ["mountain","طريق جبلي",{ground:"dirt",hillsType:"rock",hillsN:5,haze:.80,hour:17.2,trees:0,treesN:0,lamps:0,lampsN:0,cars:2,peds:0,pedsN:0,bikes:0,bikesN:0,curve:.34,sunSize:1.10,camY:1.2,camOrbit:24}],
  ["corniche","كورنيش بمية",{geo:"corniche",buildings:7,ground:"dirt",hillsType:"rock",hillsN:2,haze:.62,hour:18.1,trees:1,treesN:6,lamps:1,lampsN:9,cars:5,peds:1,pedsN:10,bikes:1,bikesN:2,curve:.04,sunSize:1.15,camY:.5,camX:-.35,camOrbit:18,rain:0}],
  ["show","مشهد عرض",{ground:"grass",hillsType:"rock",hillsN:4,haze:.45,hour:18.2,trees:1,treesN:26,lamps:1,lampsN:10,cars:4,peds:1,pedsN:8,bikes:1,bikesN:3,curve:.12,sunSize:1.35,camY:1.4,camOrbit:26,quality:"high",rain:0}]
 ];

 const TOOL={
  id:"world",lib:"THREE",libSrc:"vendor/three/three.min.js",name:"المشهد",cat:"مشاهد",icon:"◭",
  desc:"طريق بعربيات وشمس وقمر وسحاب ومطر، وسكة حديد بقطر وكباري — كل حاجة بتتحرك من الوقت، والتصدير نفس الفريم.",
  help:"المشهد بيترسم بالكود خطوة بخطوة: الطريق بمنظور حقيقي، والعربيات بتسارع وتهدية ناعمة من غير تصادم، والشمس أو القمر هو مصدر الضوء والظل، والسحاب كتل ناعمة مع ضباب بكثافة واتجاه، والمطر خطوط بشدة وزاوية ريح. كل الحركة دالة في الوقت مباشرة، فالمعاينة والتصدير بيطلعوا نفس الصورة بالظبط. إعداد الجودة «خفيف» بيقلل عدد الجزيئات بس، من غير ما يغيّر الشكل.",
  defaults(){
   const d=window.WORLD?Object.assign(WORLD.defaults(),{dur:8}):{dur:8};
   try{if(typeof S!=="undefined"&&S.w&&S.h)d.aspect=S.w>S.h*1.2?"16:9":(S.h>S.w*1.2?"9:16":"1:1")}catch(e){}
   return d},
  size(p){
   const a=(p&&p.aspect)||"9:16";
   if(a==="16:9")return {w:1920,h:1080};
   if(a==="1:1")return {w:1080,h:1080};
   return {w:720,h:1280};
  },
  render(cv,p,t,o){
   if(!window.WORLD)return;
   const g=cv.getContext("2d");
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   try{WORLD.render(g,p||{},Math.max(0,t||0),cv.width,cv.height)}
   catch(e){try{console.error("world render",e)}catch(_){}}
  },
  ui(host,ctx){
   const p=ctx.get();
   host.innerHTML=`
    <label class="ds-lab">المكان</label>
    <div class="ds-seg" id="wdScene">${SCENES.map(([v,n])=>`<button type="button" data-v="${v}" class="${(p.scene||"road")===v?"on":""}">${n}</button>`).join("")}</div>
    <p class="ds-note" style="margin:2px 0 0">كل مكان بيغيّر الأرض والهضاب والشجر والأنوار والعربيات وساعة اليوم ووضع الكاميرا مع بعض.</p>
    <label class="ds-lab" style="margin-top:8px">الشكل</label>
    <div class="ds-seg" id="wdAsp">${ASPECTS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.aspect||"9:16")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:8px">الجودة (بتحكم عدد الجزيئات بس)</label>
    <div class="ds-seg" id="wdQ">${QUALS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.quality||"light")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:10px">وقت اليوم (بالساعة)</label>
    <input class="ds-in" type="number" min="0" max="24" step="0.1" id="wdHour" value="${(+p.hour||17.4).toFixed(1)}">
    <p class="ds-note" style="margin:2px 0 0">6 الصبح شروق، 12 الضهر، 18 الغروب، 22 بالليل — والشمس/القمر بيتحركوا لوحدهم.</p>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">حجم الشمس<input class="ds-in" type="number" min="0.5" max="2" step="0.05" id="wdSunS" value="${(+p.sunSize||1).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">انحناء الطريق<input class="ds-in" type="number" min="-0.6" max="0.6" step="0.02" id="wdCurve" value="${(+p.curve||0).toFixed(2)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:10px">العربيات</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">العدد<input class="ds-in" type="number" min="0" max="14" step="1" id="wdCars" value="${Math.round(+p.cars||6)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">السرعة<input class="ds-in" type="number" min="0.3" max="2.5" step="0.05" id="wdSpeed" value="${(+p.speed||1).toFixed(2)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">دخان الشكمان<input class="ds-in" type="number" min="0" max="1.5" step="0.05" id="wdSmoke" value="${(+p.smoke||0).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">طول الدخان<input class="ds-in" type="number" min="0" max="2" step="0.05" id="wdSmokeL" value="${(+p.smokeLen||1).toFixed(2)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:10px">السحاب</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">الكثافة<input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdCd" value="${(+p.cloudDensity||0).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">الاتجاه (درجة)<input class="ds-in" type="number" min="0" max="360" step="5" id="wdCdir" value="${Math.round(+p.cloudDir||0)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">الحجم<input class="ds-in" type="number" min="0.4" max="2.5" step="0.05" id="wdCsz" value="${(+p.cloudSize||1).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">العمق<input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdCdepth" value="${(+p.cloudDepth||0).toFixed(2)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">عدد مجموعات السحاب<input class="ds-in" type="number" min="1" max="4" step="1" id="wdCloudsN" value="${Math.round(p.cloudsN==null?1:p.cloudsN)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:10px">المطر</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">الشدة<input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdRain" value="${(+p.rain||0).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">زاوية الريح<input class="ds-in" type="number" min="-45" max="45" step="1" id="wdRang" value="${Math.round(+p.rainAngle||0)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:6px">قوة الريح</label>
    <input class="ds-in" type="number" min="0" max="2" step="0.05" id="wdWind" value="${(+p.wind||1).toFixed(2)}">
    <label class="ds-lab" style="margin-top:10px">الكثافة والاتجاه لكل طبقة</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">اتجاه المرور (0 كلهم رايحين / 180 كلهم جايين)<input class="ds-in" type="number" min="0" max="360" step="5" id="wdCarsDir" value="${Math.round(+p.carsDir||0)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">عدد الشجر<input class="ds-in" type="number" min="0" max="80" step="1" id="wdTreesN" value="${Math.round(p.treesN==null?14:p.treesN)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">المسافة بينهم<input class="ds-in" type="number" min="4" max="60" step="1" id="wdTreesSp" value="${Math.round(p.treesSpacing==null?11:p.treesSpacing)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">اتجاه الشجر (درجة)<input class="ds-in" type="number" min="0" max="360" step="5" id="wdTreesDir" value="${Math.round(+p.treesDir||0)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">عمق الشجر<input class="ds-in" type="number" min="0" max="2" step="0.05" id="wdTreesDepth" value="${(+(p.treesDepth==null?1:p.treesDepth)).toFixed(2)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">عدد عواميد النور<input class="ds-in" type="number" min="0" max="40" step="1" id="wdLampsN" value="${Math.round(p.lampsN==null?7:p.lampsN)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">المسافة بينهم<input class="ds-in" type="number" min="8" max="80" step="1" id="wdLampsSp" value="${Math.round(p.lampsSpacing==null?26:p.lampsSpacing)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">اتجاه العواميد (درجة)<input class="ds-in" type="number" min="0" max="360" step="5" id="wdLampsDir" value="${Math.round(+p.lampsDir||0)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:10px">نوع المكان</label>
    <div class="ds-seg" id="wdGeo">
     <button type="button" data-v="road" class="${(p.geo||"road")==="road"?"on":""}">طريق</button>
     <button type="button" data-v="corniche" class="${p.geo==="corniche"?"on":""}">كورنيش بمية</button>
    </div>
    <label class="ds-lab" style="margin-top:8px">عدد العمارات (كورنيش)<input class="ds-in" type="number" min="0" max="12" step="1" id="wdBld" value="${Math.round(p.buildings==null?7:p.buildings)}"></label>
    <label class="ds-lab" style="margin-top:10px">الأرض والتلال</label>
    <div class="ds-seg" id="wdGnd">
     <button type="button" data-v="grass" class="${(p.ground||"grass")==="grass"?"on":""}">عشب</button>
     <button type="button" data-v="sand" class="${p.ground==="sand"?"on":""}">رمل</button>
     <button type="button" data-v="dirt" class="${p.ground==="dirt"?"on":""}">تراب</button>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">كثافة العشب<input class="ds-in" type="number" min="0" max="2" step="0.05" id="wdGrassD" value="${(+(p.grassDensity==null?1:p.grassDensity)).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">عدد طبقات التلال<input class="ds-in" type="number" min="0" max="4" step="1" id="wdHillsN" value="${Math.round(p.hillsN==null?3:p.hillsN)}"></label>
    </div>
    <div class="ds-seg" id="wdHillsT" style="margin-top:6px">
     <button type="button" data-v="rock" class="${(p.hillsType||"rock")==="rock"?"on":""}">صخر جاف</button>
     <button type="button" data-v="sand" class="${p.hillsType==="sand"?"on":""}">رمل</button>
     <button type="button" data-v="snow" class="${p.hillsType==="snow"?"on":""}">تلج</button>
    </div>
    <label class="ds-lab" style="margin-top:10px">الكاميرا</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">ارتفاع<input class="ds-in" type="number" min="-2" max="12" step="0.1" id="wdCamY" value="${(+(p.camY||0)).toFixed(1)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">يمين/شمال<input class="ds-in" type="number" min="-6" max="6" step="0.1" id="wdCamX" value="${(+(p.camX||0)).toFixed(1)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">قرب/بعد<input class="ds-in" type="number" min="-8" max="40" step="0.5" id="wdCamZ" value="${(+(p.camZ||0)).toFixed(1)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">مشي في العالم (م/ث)<input class="ds-in" type="number" min="-20" max="20" step="0.5" id="wdTravel" value="${(+(p.travel||0)).toFixed(1)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">دوران حول الهدف<input class="ds-in" type="number" min="-80" max="80" step="1" id="wdCamYaw" value="${Math.round(p.camYaw||0)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">ميل فوق/تحت<input class="ds-in" type="number" min="-40" max="40" step="1" id="wdCamPitch" value="${Math.round(p.camPitch||0)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">العدسة<input class="ds-in" type="number" min="0.45" max="2.2" step="0.05" id="wdCamFov" value="${(+(p.camFov||1)).toFixed(2)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;margin-top:6px"><button type="button" class="ds-btn" id="wdCamPeople" style="flex:1">كاميرا قريبة على الناس</button><button type="button" class="ds-btn" id="wdCamReset" style="flex:1">رجوع للكاميرا العادية</button></div>
    <label class="ds-lab" style="margin-top:4px">مسافة الهدف (نقطة الدوران على الطريق، بالمتر)<input class="ds-in" type="number" min="4" max="60" step="1" id="wdCamOrbit" value="${Math.round(+(p.camOrbit||18))}"></label>
    <label class="ds-lab" style="margin-top:10px">سكة حديد وقطر</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdRail" ${p.rail?"checked":""}><span>سكة حديد</span></label>
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdBridge" ${p.bridge?"checked":""}><span>كوبري فوق الطريق</span></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">ناحية السكة (0 يمين / 1 شمال)<input class="ds-in" type="number" min="0" max="1" step="1" id="wdRailSide" value="${Math.round(+p.railSide||0)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">بعدها عن الطريق (متر)<input class="ds-in" type="number" min="8" max="40" step="1" id="wdRailDist" value="${Math.round(p.railDist==null?12:p.railDist)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">عدد القطرات<input class="ds-in" type="number" min="0" max="3" step="1" id="wdTrains" value="${Math.round(p.trains==null?1:p.trains)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">عربات في القطر<input class="ds-in" type="number" min="1" max="8" step="1" id="wdTrainCars" value="${Math.round(p.trainCars==null?4:p.trainCars)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">سرعة القطر<input class="ds-in" type="number" min="0.2" max="3" step="0.05" id="wdTrainSpeed" value="${(+(p.trainSpeed==null?1:p.trainSpeed)).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">اتجاهه (0 رايح / 180 جاي)<input class="ds-in" type="number" min="0" max="180" step="180" id="wdTrainDir" value="${Math.round(+p.trainDir||0)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:4px">طول العربة (متر)<input class="ds-in" type="number" min="8" max="30" step="1" id="wdTrainLen" value="${Math.round(p.trainLen==null?18:p.trainLen)}"></label>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">عدد الكباري<input class="ds-in" type="number" min="1" max="3" step="1" id="wdBridgeN" value="${Math.round(p.bridgeN==null?1:p.bridgeN)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">أول كوبري عند (متر)<input class="ds-in" type="number" min="10" max="200" step="5" id="wdBridgeAt" value="${Math.round(p.bridgeAt==null?70:p.bridgeAt)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">المسافة بينهم (متر)<input class="ds-in" type="number" min="20" max="200" step="5" id="wdBridgeGap" value="${Math.round(p.bridgeGap==null?80:p.bridgeGap)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">ارتفاع الكوبري (متر)<input class="ds-in" type="number" min="3.5" max="12" step="0.5" id="wdBridgeH" value="${(+(p.bridgeH==null?5.5:p.bridgeH)).toFixed(1)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:4px">عرض الكوبري (متر)<input class="ds-in" type="number" min="14" max="60" step="1" id="wdBridgeSpan" value="${Math.round(p.bridgeSpan==null?26:p.bridgeSpan)}"></label>
    <label class="ds-lab" style="margin-top:10px">الشارع</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdPeds" ${p.peds?"checked":""}><span>مشاة</span></label>
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdBikes" ${p.bikes?"checked":""}><span>دراجات وموتوسيكلات</span></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">عدد المشاة<input class="ds-in" type="number" min="0" max="40" step="1" id="wdPedsN" value="${Math.round(p.pedsN==null?10:p.pedsN)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">تباعدهم<input class="ds-in" type="number" min="0.2" max="3" step="0.1" id="wdPedsDens" value="${(+(p.pedsDensity==null?1:p.pedsDensity)).toFixed(1)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">اتجاه المشاة<input class="ds-in" type="number" min="0" max="360" step="5" id="wdPedsDir" value="${Math.round(p.pedsDir||0)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">نسبة العابرين<input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdPedCross" value="${(+(p.pedCross==null?.35:p.pedCross)).toFixed(2)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">عدد الدراجات<input class="ds-in" type="number" min="0" max="20" step="1" id="wdBikesN" value="${Math.round(p.bikesN==null?4:p.bikesN)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">اتجاهها<input class="ds-in" type="number" min="0" max="360" step="5" id="wdBikesDir" value="${Math.round(p.bikesDir||0)}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:4px">
     <label class="ds-lab" style="margin:0;flex:1">نسبة الموتوسيكلات<input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdBikeMix" value="${(+(p.bikeMix==null?.5:p.bikeMix)).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">زحمة الشارع<input class="ds-in" type="number" min="0" max="3" step="0.1" id="wdBusy" value="${(+(p.streetBusy==null?1:p.streetBusy)).toFixed(1)}"></label>
    </div>
    <label class="ds-chk" style="margin-top:8px"><input type="checkbox" id="wdDebug" ${p.debug?"checked":""}><span>ديبج الأجسام (بيوري أجسام الكيانات وعدّ التراكبات)</span></label>
    <label class="ds-lab" style="margin-top:8px">العشوائية (القوانين شغالة حتى على الآخر)<input class="ds-in" type="range" min="0" max="1" step="0.05" id="wdChaos" value="${p.chaos||0}"></label>
    <label class="ds-chk" style="margin-top:8px"><input type="checkbox" id="wdAccident" ${p.accident?"checked":""}><span>حادثة: عربية تخبط مشاة، وبعدها إسعاف وشرطة (المرور العادي في حارة واحدة، ومفيش عبور تاني)</span></label>
    <label class="ds-f" style="margin-top:6px"><span>ثانية الحادثة</span><input type="number" id="wdAccAt" min="1.5" max="9" step="0.5" value="${p.accAt==null?3:p.accAt}"></label>
    <label class="ds-f" style="margin-top:6px"><span>سكون قبل الإسعاف (ثانية)</span><input type="number" id="wdAccWait" min="0" max="6" step="0.5" value="${p.accWait==null?1.5:p.accWait}"></label>
    <div class="ds-row" style="gap:6px;margin-top:6px"><button type="button" class="ds-btn" id="wdCamAcc" style="flex:1">كاميرا الحادثة</button></div>
    <label class="ds-lab" style="margin-top:10px">الجنبات</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdLamps" ${p.lamps?"checked":""}><span>عواميد نور</span></label>
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdTrees" ${p.trees?"checked":""}><span>شجر</span></label>
     <label class="ds-chk" style="margin:0;flex:1"><input type="checkbox" id="wdHills" ${p.hills?"checked":""}><span>تلال</span></label>
    </div>
    <label class="ds-lab" style="margin-top:6px">ضباب الأفق</label>
    <input class="ds-in" type="number" min="0" max="1" step="0.05" id="wdHaze" value="${(+p.haze||0).toFixed(2)}">
    <label class="ds-lab" style="margin-top:10px">المدة (ثانية)</label>
    <input class="ds-in" type="number" min="1" max="60" step="1" id="wdDur" value="${Math.round(+p.dur||8)}">
    <p class="ds-note">كل حاجة بتتحرك من الوقت مباشرة: نفس الثانية = نفس الفريم في المعاينة والتصدير.</p>`;

   const seg=(id,k)=>{const el=host.querySelector(id);if(!el)return;
    el.onclick=e=>{const b=e.target.closest("button");if(!b)return;
     el.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
     ctx.set({[k]:b.dataset.v},true)}};
   seg("#wdAsp","aspect");seg("#wdQ","quality");seg("#wdGnd","ground");seg("#wdHillsT","hillsType");seg("#wdGeo","geo");
   const sceneEl=host.querySelector("#wdScene");
   if(sceneEl)sceneEl.onclick=e=>{const b=e.target.closest("button");if(!b)return;
    const sc=SCENES.find(x=>x[0]===b.dataset.v);if(!sc)return;
    ctx.set(Object.assign({},sc[2],{scene:b.dataset.v}),true);
    try{TOOL.ui(host,ctx)}catch(err){}};
   const bind=(id,k,num)=>{const el=host.querySelector(id);if(!el)return;
    el.oninput=el.onchange=()=>{const v=el.type==="checkbox"?(el.checked?1:0):(num?(+el.value||0):el.value);ctx.set({[k]:v})}};
   bind("#wdHour","hour",1);bind("#wdSunS","sunSize",1);bind("#wdCurve","curve",1);
   bind("#wdCars","cars",1);bind("#wdSpeed","speed",1);bind("#wdSmoke","smoke",1);bind("#wdSmokeL","smokeLen",1);
   bind("#wdCd","cloudDensity",1);bind("#wdCdir","cloudDir",1);bind("#wdCsz","cloudSize",1);bind("#wdCdepth","cloudDepth",1);
   bind("#wdCloudsN","cloudsN",1);bind("#wdRain","rain",1);bind("#wdRang","rainAngle",1);bind("#wdWind","wind",1);
   bind("#wdCarsDir","carsDir",1);bind("#wdTreesN","treesN",1);bind("#wdTreesSp","treesSpacing",1);
   bind("#wdTreesDir","treesDir",1);bind("#wdTreesDepth","treesDepth",1);
   bind("#wdLampsN","lampsN",1);bind("#wdLampsSp","lampsSpacing",1);bind("#wdLampsDir","lampsDir",1);
   bind("#wdLamps","lamps");bind("#wdBld","buildings");bind("#wdTrees","trees");bind("#wdHills","hills");bind("#wdHaze","haze",1);bind("#wdDur","dur",1);
   bind("#wdPeds","peds");bind("#wdBikes","bikes");bind("#wdPedsN","pedsN",1);bind("#wdPedsDens","pedsDensity",1);
   bind("#wdPedsDir","pedsDir",1);bind("#wdPedCross","pedCross",1);bind("#wdBikesN","bikesN",1);
   bind("#wdBikesDir","bikesDir",1);bind("#wdBikeMix","bikeMix",1);bind("#wdBusy","streetBusy",1);
  bind("#wdDebug","debug",1);bind("#wdAccident","accident",1);bind("#wdChaos","chaos",1);bind("#wdAccAt","accAt",1);bind("#wdAccWait","accWait",1);
   bind("#wdCamY","camY",1);bind("#wdCamX","camX",1);bind("#wdCamZ","camZ",1);bind("#wdTravel","travel",1);
   bind("#wdCamYaw","camYaw",1);bind("#wdCamPitch","camPitch",1);bind("#wdCamFov","camFov",1);
   const camSet=(v)=>{for(const k in v){const id={camZ:"wdCamZ",camFov:"wdCamFov",camY:"wdCamY",camPitch:"wdCamPitch",camYaw:"wdCamYaw",camX:"wdCamX",pedsN:"wdPedsN",pedsDensity:"wdPedsDens"}[k];const el=document.getElementById(id);if(el){el.value=v[k];el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}}};
   const bp=document.getElementById("wdCamPeople");if(bp)bp.onclick=()=>camSet({camZ:-3,camFov:1.6,camY:0,camPitch:0,camYaw:22,camX:2.5,pedsN:30,pedsDensity:3});
   const ACCCAM={camZ:0,camFov:1.9,camY:0,camPitch:-12,camYaw:0,camX:0};
   const ba=document.getElementById("wdCamAcc");if(ba)ba.onclick=()=>camSet(ACCCAM);
   const ac=document.getElementById("wdAccident");if(ac)ac.addEventListener("change",()=>{if(ac.checked)camSet(ACCCAM)});
   const br=document.getElementById("wdCamReset");if(br)br.onclick=()=>camSet({camZ:0,camFov:1,camY:0,camPitch:0,camYaw:0,camX:0});
   bind("#wdCamOrbit","camOrbit",1);bind("#wdGrassD","grassDensity",1);bind("#wdHillsN","hillsN",1);
   bind("#wdRail","rail");bind("#wdRailSide","railSide",1);bind("#wdRailDist","railDist",1);
   bind("#wdTrains","trains",1);bind("#wdTrainCars","trainCars",1);bind("#wdTrainSpeed","trainSpeed",1);
   bind("#wdTrainDir","trainDir",1);bind("#wdTrainLen","trainLen",1);
   bind("#wdBridge","bridge");bind("#wdBridgeN","bridgeN",1);bind("#wdBridgeAt","bridgeAt",1);
   bind("#wdBridgeGap","bridgeGap",1);bind("#wdBridgeH","bridgeH",1);bind("#wdBridgeSpan","bridgeSpan",1);
  },
  init(p){try{camGestures(p)}catch(e){}},
  destroy(){try{const c=window.STU&&STU.cv;if(c){c.__wg=0;c.style.cursor=""}}catch(e){}}
 };

 /* ===== سحب بالماوس للدوران + عجلة الماوس للزوم على معاينة الأداة ===== */
 const num=(v,d)=>{const n=+v;return isFinite(n)?n:(d===undefined?0:d)};
 function syncCamInputs(p){
  const set=(id,v)=>{const el=document.getElementById(id);if(el&&document.activeElement!==el)el.value=v};
  set("wdCamYaw",Math.round(num(p.camYaw)));
  set("wdCamPitch",Math.round(num(p.camPitch)));
  set("wdCamFov",(num(p.camFov,1)).toFixed(2));
  set("wdCamX",(num(p.camX)).toFixed(1));
  set("wdCamOrbit",Math.round(num(p.camOrbit,18)));
 }
 function camGestures(p){
  const S=window.STU;const cv=S&&S.cv;if(!cv||cv.__wg)return;
  cv.__wg=1;cv.style.cursor="grab";cv.style.touchAction="none";
  try{cv.title="اسحب بالماوس للدوران، وعجلة الماوس للزوم"}catch(e){}
  let d=null;
  cv.addEventListener("pointerdown",e=>{
   if(e.button!==0)return;e.stopImmediatePropagation();e.preventDefault();
   d={x:e.clientX,y:e.clientY,yaw:num(p.camYaw),pitch:num(p.camPitch)};
   try{cv.setPointerCapture(e.pointerId)}catch(_){}
   cv.style.cursor="grabbing";try{if(S.playing)S.stop()}catch(_){}
  },true);
  cv.addEventListener("pointermove",e=>{
   if(!d)return;e.stopImmediatePropagation();
   const dx=e.clientX-d.x,dy=e.clientY-d.y;
   p.camYaw=Math.max(-80,Math.min(80,Math.round(d.yaw+dx*0.28)));
   p.camPitch=Math.max(-40,Math.min(40,Math.round(d.pitch-dy*0.16)));
   syncCamInputs(p);try{S.paint()}catch(_){}
  },true);
  const up=e=>{if(!d)return;d=null;cv.style.cursor="grab";
   try{if(S.saveDraft)S.saveDraft()}catch(_){}
   try{if(S.playing===false&&S.play)S.play()}catch(_){}};
  cv.addEventListener("pointerup",up,true);cv.addEventListener("pointercancel",up,true);
  cv.addEventListener("wheel",e=>{
   e.preventDefault();e.stopImmediatePropagation();
   const k=Math.exp(-e.deltaY*0.0014);
   p.camFov=Math.max(0.45,Math.min(2.2,+(num(p.camFov,1)*k).toFixed(3)));
   syncCamInputs(p);try{S.paint()}catch(_){}
  },{passive:false,capture:true});
 }
 try{STC.reg(TOOL)}catch(e){}
 window.WORLDTOOL=TOOL;
})();
