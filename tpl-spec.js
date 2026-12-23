/* tpl-spec.js — قوالب السلاسل: كل الأرقام في مكان واحد
   ==================================================================
   كل قالC (سلسلة) = مواصفة: المسارات، افتراضيات الكليب، ستايل النص والكابشن،
   الانتقالات والمؤثرات، إعدادات التصدير، كارت النهاية، حركات الكاميرا، وقواعد تقسيم النص.

   الرقم بيتحسب من الكانفس (layoutFor) مش مكتوب مرتين: نفس القالب على 9:16 و16:9 و1:1
   و4:5 و4:3 بيطلع لوحة ونصوص وكاميرا بمقاساتها الصح، من غير قص.

   القالب نفسه مشروع عادي في نفس مخزن pstore (نفس ser()) + علامة tpl + رقم نسخة.
   لو النسخة اتغيرت، القالب بيتعاد بناؤه من هنا (tpl:...) — مشاريع المستخدم (p:) عمرها ما بتتلمس.
   ================================================================== */
(function(){
 if(window.TPLSPEC)return;

 const VERSION=1;
 /* الخط: Cairo Black مدمج في التطبيق نفسه (assets/fonts/Cairo-Variable.ttf، وزن 200–900، رخصة OFL)
    — مفيش أي تحميل من الشبكة، فبيرندر نفسه في الإلكترون وفي المتصفح. */
 const FONT={family:"Cairo Black",weight:900,file:"assets/fonts/Cairo-Variable.ttf",license:"SIL OFL 1.1"};

 const RATIOS=[
  {id:"9x16",w:1080,h:1920,name:"9:16 رأسية",note:"ريلز / شورتس / تيك توك — الأساسية",primary:true},
  {id:"16x9",w:1920,h:1080,name:"16:9 أفقية",note:"يوتيوب طويل + نسخة المراجعة"},
  {id:"1x1", w:1080,h:1080,name:"1:1 مربع",note:"فيد / إنستجرام"},
  {id:"4x5", w:1080,h:1350,name:"4:5 طولية",note:"بوست إنستجرام"},
  {id:"4x3", w:1440,h:1080,name:"4:3",note:"عرض/أرشيف"}
 ];
 const RATIO_BY_ID={};RATIOS.forEach(r=>RATIO_BY_ID[r.id]=r);
 function ratioOf(r){
  if(!r)return RATIO_BY_ID["9x16"];
  if(typeof r==="string"){
   if(RATIO_BY_ID[r])return RATIO_BY_ID[r];
   const m=/^(\d+)[x:](\d+)$/.exec(r);
   if(m)return {id:r,w:+m[1],h:+m[2],name:m[1]+":"+m[2],note:"مقاس مخصص"};
   return RATIO_BY_ID["9x16"];
  }
  const w=Math.max(16,Math.round(+r.w||1080)),h=Math.max(16,Math.round(+r.h||1920));
  return {id:w+"x"+h,w:w,h:h,name:w+"×"+h,note:"مقاس مخصص"};
 }

 /* ================== السلاسل الثلاثة ================== */
 /* الأرقام كلها نسب من الكانفس (U = الضلع الأقصر) عشان أي مقاس يطلع سليم. */
 const SERIES={
  reel:{
   id:"reel",name:"كاركترات وأحداث — ريلز",short:"كاركترات",
   look:"لوح ورق، برنتس أرشيف، شريط ممزق، كروت لافتة مدبوسة، تاج تاريخ، كارت نهاية باللوجو، تعليق صوتي بمستوى 5%، بدون موسيقى",
   /* ترتيب المسارات = ترتيب الرسم: اللي تحت في القايمة بيترسم الأول (ورا)،
      فالورق ورا البرنتس والشرايط فوقهم. */
   tracks:[
    {k:"fx",n:"مؤثرات",role:"fx"},
    {k:"text",n:"كابشن",role:"text"},
    {k:"shape",n:"شرايط ولافتات",role:"tape"},
    {k:"media",n:"برنتس",role:"media"},
    {k:"shape",n:"ورق ودبابيس",role:"paper"},
    {k:"bg",n:"لوح الورق",role:"bg"},
    {k:"audio",n:"تعليق صوتي",role:"audio"}
   ],
   clip:{
    media:{fit:"cover",kb:false,vol:0},
    text:{font:FONT.family,size:.052,col:"#151515"},
    audio:{vol:.05},
    print:{slot:3.2}
   },
   board:{
    paper:"#e9e2d2",paperEdge:"#d8cfbb",mat:"#f4f1ea",ink:"#151515",
    tape:"rgba(228,214,178,.86)",tapeEdge:"rgba(180,165,130,.55)",
    pin:"#c62828",printAR:1.25,printW:.40,gapX:.045,gapY:.042,margin:.055,
    tilt:1.6,matPad:.018,shadow:.55
   },
   caption:{size:.046,col:"#1b1b1b",sheet:"#f4f1ea",y:.787,tilt:-1.2,pad:.026,minWords:3,maxWords:3,mode:"line",karaoke:false,highlight:"#ffd166"},
   transitions:{in:"fade",out:"none",dur:.35},
   export:{fps:30,codec:"h264",vbr:"high"},
   endCard:{kind:"logo",text:"GOBY MON",dur:2.4,bg:"#0e0f14",col:"#ffffff"},
   camera:["travel","push","pull","pan","still"],
   split:{minWords:3,maxWords:3,mode:"line",bySentence:true}
  },
  whatif:{
   id:"whatif",name:"ماذا لو — مشاهد فيكتور",short:"ماذا لو",
   look:"مشاهد فيكتور مسطحة، كاميرا متحركة ببارالاكس، عنوان فصل أصفر بكبسولة سودا، ورقة كابشن، عدّاد، كارت نهاية كريمي",
   tracks:[
    {k:"fx",n:"مؤثرات",role:"fx"},
    {k:"text",n:"كابشن",role:"text"},
    {k:"text",n:"عنوان الفصل",role:"chapter"},
    {k:"shape",n:"شرايط وعناوين",role:"tape"},
    {k:"media",n:"مشاهد",role:"media"},
    {k:"shape",n:"عناصر المشهد",role:"paper"},
    {k:"bg",n:"خلفية",role:"bg"},
    {k:"audio",n:"تعليق صوتي",role:"audio"}
   ],
   clip:{
    media:{fit:"cover",kb:false,vol:0},
    text:{font:FONT.family,size:.05,col:"#151515"},
    audio:{vol:.06}
   },
   board:{
    paper:"#f7f3e8",paperEdge:"#e6dfcd",mat:"#ffffff",ink:"#141414",
    tape:"rgba(255,214,102,.9)",tapeEdge:"rgba(196,154,40,.5)",
    pin:"#111111",printAR:1.4,printW:.44,gapX:.05,gapY:.045,margin:.06,
    tilt:0,matPad:.012,shadow:.35
   },
   caption:{size:.044,col:"#141414",sheet:"#fffdf6",y:.787,tilt:0,pad:.024,minWords:4,maxWords:6,mode:"line",karaoke:false,highlight:"#ffd166"},
   chapter:{bg:"#ffd23f",ink:"#111111",pill:"#111111",pillInk:"#ffd23f",size:.062,y:.34},
   counter:{size:.036,y:.088,box:"#111111",col:"#ffd23f"},
   transitions:{in:"slide",out:"fade",dur:.3},
   export:{fps:30,codec:"h264",vbr:"high"},
   endCard:{kind:"cream",text:"ماذا لو",dur:2.6,bg:"#f7f0df",col:"#151515"},
   camera:["push","pan","tilt"],
   split:{minWords:4,maxWords:6,mode:"line",bySentence:true}
  },
  songs:{
   id:"songs",name:"أغاني — كاريوكي",short:"أغاني",
   look:"كاميرا مقفولة، مشهد لكل مقطع كلمات، سطر كابشن كامل بتظليل كاريوكي، كارت نهاية كريمي بالوردمارك",
   tracks:[
    {k:"fx",n:"مؤثرات",role:"fx"},
    {k:"text",n:"كلمات",role:"text"},
    {k:"shape",n:"شرايط",role:"tape"},
    {k:"media",n:"مشاهد",role:"media"},
    {k:"shape",n:"عناصر",role:"paper"},
    {k:"bg",n:"خلفية",role:"bg"},
    {k:"audio",n:"الصوت",role:"audio"}
   ],
   clip:{
    media:{fit:"cover",kb:false,vol:0},
    text:{font:FONT.family,size:.05,col:"#ffffff"},
    audio:{vol:1}
   },
   board:{
    paper:"#101319",paperEdge:"#1b2030",mat:"#0c0f15",ink:"#ffffff",
    tape:"rgba(255,255,255,.18)",tapeEdge:"rgba(255,255,255,.28)",
    pin:"#ffd166",printAR:1.0,printW:.62,gapX:.04,gapY:.04,margin:.05,
    tilt:0,matPad:.01,shadow:.3
   },
   caption:{size:.052,col:"#ffffff",sheet:"",y:.787,tilt:0,pad:.02,minWords:3,maxWords:5,mode:"line",karaoke:true,highlight:"#ffd166"},
   transitions:{in:"none",out:"none",dur:.2},
   export:{fps:30,codec:"h264",vbr:"high"},
   endCard:{kind:"cream",text:"GOBY MON",dur:2.2,bg:"#f4ecd8",col:"#151515"},
   camera:["locked"],
   split:{minWords:3,maxWords:5,mode:"line",bySentence:false}
  }
 };
 const ORDER=["reel","whatif","songs"];

 /* ================== المقاس بيتحسب من الكانفس ================== */
 function layoutFor(ratio,seriesId){
  const R=ratioOf(ratio),S=SERIES[seriesId]||SERIES.reel,B=S.board;
  const W=R.w,H=R.h,U=Math.min(W,H);
  const margin=+(B.margin*W).toFixed(1);
  const gapX=+(B.gapX*W).toFixed(1);
  const gapY=+(B.gapY*H).toFixed(1);
  const capY=+(S.caption.y*H).toFixed(1);
  const capSize=Math.round(S.caption.size*U);
  const capPad=Math.round(S.caption.pad*U);
  const capBand=capSize*1.35+capPad*2;
  /* البرنت بيبدأ من 40% من العرض؛ ولو مش داخل في المساحة فوق الكابشن (كادر عريض)
     بيتصغّر على الطول المتاح، فالكابشن ما بيتغطاش والكولومات بتزيد. */
  const top=margin;
  const bottom=Math.max(top+Math.round(H*.12),capY-capBand-gapY*.5);
  const availH=Math.max(40,bottom-top);
  let printW=Math.round(B.printW*W);
  let printH=Math.round(printW*B.printAR);
  if(printH>availH){printH=Math.round(availH);printW=Math.round(printH/B.printAR)}
  const cols=Math.max(1,Math.floor((W-2*margin+gapX)/(printW+gapX)));
  const rows=Math.max(1,Math.floor((availH+gapY)/(printH+gapY)));
  /* مشهد كامل = كولوم × صف. الزيادة بتكمل صفوف تحت (اللوح بيطول والكاميرا بتنزل عليه) */
  const slot=+(S.clip.print?S.clip.print.slot:3.2);
  const safe={x:+(W*.06).toFixed(1),y:+(H*.06).toFixed(1)};
  return {
   ratio:R.id,w:W,h:H,unit:U,series:S.id,
   margin:margin,gapX:gapX,gapY:gapY,
   printW:printW,printH:printH,cols:cols,rows:rows,perScreen:cols*rows,
   boardTop:top,boardLeft:margin,
   capY:capY,capSize:capSize,capPad:capPad,capBand:capBand,
   capMaxW:Math.round(W*.86),
   safe:safe,
   /* مسافة النزول المقاسة: 1800px على 1080×1920 = 0.9375 من الطول */
   travel:Math.round(H*.9375),
   travelPerScreen:Math.round(rows*(printH+gapY)),
   slot:slot,
   export:{w:W,h:H,fps:(S.export.fps||30),codec:S.export.codec||"h264"},
   rowStep:printH+gapY,colStep:printW+gapX
  };
 }

 /* ================== تقسيم النص: القاعدة الوحيدة للثلاثة ================== */
 function words(txt){return String(txt||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean)}
 function splitText(text,seriesId){
  const S=SERIES[seriesId]||SERIES.reel,sp=S.split;
  const min=Math.max(1,sp.minWords||3),max=Math.max(min,sp.maxWords||min);
  const out=[];
  String(text||"").replace(/\r/g,"").split(/\n+/).forEach(par=>{
   const ws=words(par);if(!ws.length)return;
   let cur=[];
   const flush=()=>{if(cur.length){out.push(cur.join(" "));cur=[]}};
   for(const w of ws){
    cur.push(w);
    const hardEnd=/[.!?؟…]$/.test(w);
    const softEnd=sp.bySentence&&/[،,؛:;]$/.test(w);
    if(cur.length>=max||hardEnd||(softEnd&&cur.length>=min))flush();
   }
   flush();
  });
  /* سطر أقصر من الحد الأدنى بيلتحم باللي قبله (إلا لو كان سطر لوحده) */
  for(let i=out.length-1;i>0;i--){
   if(words(out[i]).length<min&&words(out[i-1]).length+words(out[i]).length<=max){
    out[i-1]=out[i-1]+" "+out[i];out.splice(i,1);
   }
  }
  return out;
}

 function exportPreset(ratio){
  const R=ratioOf(ratio);
  return {w:R.w,h:R.h,fps:30,codec:"h264",vbr:"high",name:R.w+"×"+R.h+" · 30fps"};
 }

 /* ================== الترحيل ================== */
 /* القوالب بتتغير مع التطبيق؛ اللي بيتغير هو tpl:<...> بس. مشاريع المستخدم (p:، sty:) بتفضل زي ما هي. */
 function isTemplate(rec){return !!(rec&&typeof rec.id==="string"&&rec.id.indexOf("tpl:")===0)}
 function isStyle(rec){return !!(rec&&typeof rec.id==="string"&&rec.id.indexOf("sty:")===0)}
 function isUser(rec){return !!(rec&&typeof rec.id==="string"&&rec.id.indexOf("p:")===0)}
 function stale(rec){return isTemplate(rec)&&(+rec.tplv||0)!==VERSION}

 window.TPLSPEC={
  VERSION:VERSION,FONT:FONT,RATIOS:RATIOS,RATIO_BY_ID:RATIO_BY_ID,ratioOf:ratioOf,
  SERIES:SERIES,ORDER:ORDER,series:id=>SERIES[id]||null,
  layoutFor:layoutFor,splitText:splitText,words:words,exportPreset:exportPreset,
  isTemplate:isTemplate,isStyle:isStyle,isUser:isUser,stale:stale
 };
})();
