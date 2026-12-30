/* sbprefabs.js — مكوّنات جاهزة (prefabs) على طبقة التصميم SBD.
   كل مكوّن دالة بترجّع عناصر (items) بإحداثيات نسبية، فبيتحط ويتظبط ويتكرر من الوصف
   بدل كود ثابت لكل مشهد. نفس المكوّن بيشتغل في المعاينة والتصدير والـAPK. */
window.SBPRE=(()=>{
 const D=window.SBD;
 const bars=(n,fn)=>{const a=[];for(let i=0;i<n;i++)a.push(fn(i,n));return a};

 /* مشربية: إطار خشب + شبكة مخروطة + نقط نحاس + عتب */
 D.def("mashrabiya",p=>{
  const {x,y,w,h}=p,col=p.col||"#8a5a2e",dark=p.dark||"#4a2e16",stud=p.stud||"#c8a26a";
  const it=[
   {t:"rect",x:x,y:y,w:w,h:h,fill:dark},
   {t:"rect",x:x+w*.03,y:y+h*.03,w:w*.94,h:h*.94,fill:col}
  ];
  bars(p.cols||6,i=>{const bx=x+w*.05+(w*.9)*(i/((p.cols||6)-1));it.push({t:"line",pts:[[bx,y+h*.05],[bx,y+h*.95]],stroke:dark,sw:.0016})});
  bars(p.rows||8,i=>{const by=y+h*.05+(h*.9)*(i/((p.rows||8)-1));it.push({t:"line",pts:[[x+w*.05,by],[x+w*.95,by]],stroke:dark,sw:.0016})});
  if(p.studs!==false)bars(9,i=>{const bx=x+w*(.12+ (i%3)*.28),by=y+h*(.22+Math.floor(i/3)*.28);
   it.push({t:"circ",x:bx,y:by,r:Math.min(w,h)*.012,fill:stud})});
  it.push({t:"rect",x:x-w*.03,y:y+h,w:w*1.06,h:h*.05,fill:"#9a8b78"});
  return it;
 });

 /* شيش: ضلفتين بحواكش مفتوحة */
 D.def("shish",p=>{
  const {x,y,w,h}=p,col=p.col||"#4a3524",slat=p.slat||"#7e5e3c";
  const it=[{t:"rect",x:x,y:y,w:w,h:h,fill:"#2a1c12"},
   {t:"rect",x:x+w*.02,y:y+h*.02,w:w*.46,h:h*.96,fill:col},
   {t:"rect",x:x+w*.52,y:y+h*.02,w:w*.46,h:h*.96,fill:col}];
  bars(9,i=>{const by=y+h*.06+(h*.88)*(i/8);
   it.push({t:"line",pts:[[x+w*.04,by],[x+w*.46,by]],stroke:slat,sw:.0018});
   it.push({t:"line",pts:[[x+w*.54,by],[x+w*.96,by]],stroke:slat,sw:.0018})});
  it.push({t:"line",pts:[[x+w*.5,y+h*.02],[x+w*.5,y+h*.98]],stroke:"#1a1109",sw:.0026});
  return it;
 });

 /* شباك: إطار + زجاج بتدرّج + ستارة اختيارية */
 D.def("window",p=>{
  const {x,y,w,h}=p,fr=p.frame||"#3a2a1e";
  const it=[{t:"rect",x:x,y:y,w:w,h:h,fill:fr},
   {t:"rect",x:x+w*.06,y:y+h*.06,w:w*.88,h:h*.88,fill:{grad:"lin",x0:x,y0:y,x1:x,y1:y+h,
    stops:[[0,"#2a3340"],[.55,"#46596e"],[1,"#1b2129"]]}}];
  if(p.curtain){it.push({t:"rect",x:x+w*.08,y:y+h*.08,w:w*.26,h:h*.84,fill:"rgba(214,168,138,.62)"});
   it.push({t:"rect",x:x+w*.66,y:y+h*.08,w:w*.26,h:h*.84,fill:"rgba(150,58,48,.5)"})}
  if(p.bars!==false)bars(3,i=>{const by=y+h*.06+(h*.88)*((i+1)/4);
   it.push({t:"line",pts:[[x+w*.06,by],[x+w*.94,by]],stroke:"rgba(18,14,12,.55)",sw:.0014})});
  return it;
 });

 /* بلكونة: بلاطة + درابزين + غسيل */
 D.def("balcony",p=>{
  const {x,y,w,h}=p;
  const it=[{t:"rect",x:x,y:y,w:w,h:h*.18,fill:"#8a7a68"},
   {t:"rect",x:x,y:y+h*.18,w:w,h:h*.06,fill:"#5b4f45"}];
  bars(8,i=>{const bx=x+w*(i/7);it.push({t:"line",pts:[[bx,y+h*.02],[bx,y-h*.5]],stroke:"#241c16",sw:.0022})});
  it.push({t:"line",pts:[[x,y-h*.5],[x+w,y-h*.5]],stroke:"#2e241c",sw:.0042});
  it.push({t:"line",pts:[[x,y+h*.02],[x+w,y+h*.02]],stroke:"#2e241c",sw:.0042});
  const cols=["#d8e4f0","#e8c8b8","#c8d8c0"];
  bars(3,i=>{const bx=x+w*(.2+i*.3);it.push({t:"rect",x:bx,y:y-h*.46,w:w*.13,h:h*.4,fill:cols[i]});
   it.push({t:"rect",x:bx,y:y-h*.46,w:w*.035,h:h*.4,fill:"rgba(0,0,0,.12)"})});
  return it;
 });

 /* محل: فتحة مضاءة + قضبان + مظلة + باند لافتة فوق الفتحة (مش عليها) */
 D.def("shop",p=>{
  const {x,y,w,h}=p,txt=p.txt||"بقالة الحاج سيد",bg=p.bg||"#c9a83c",fg=p.fg||"#241a10";
  const it=[{t:"rect",x:x,y:y,w:w,h:h,fill:"#241c18"},
   {t:"rect",x:x+w*.04,y:y+h*.04,w:w*.92,h:h*.9,fill:{grad:"lin",x0:x,y0:y,x1:x,y1:y+h,
    stops:[[0,"#ffd89a"],[1,"#7a4c22"]]}}];
  bars(3,i=>{const by=y+h*(.24+i*.22);it.push({t:"line",pts:[[x+w*.08,by],[x+w*.92,by]],stroke:"rgba(80,44,16,.55)",sw:.002})});
  bars(5,i=>{const bx=x+w*(.06+i*.22);it.push({t:"line",pts:[[bx,y+h*.04],[bx,y+h*.94]],stroke:"rgba(26,18,14,.7)",sw:.0026})});
  /* مظلة */
  it.push({t:"poly",pts:[[x,y+h*.02],[x+w,y+h*.02],[x+w*1.04,y-h*.16],[x-w*.04,y-h*.16]],fill:p.awn||"#b8452f"});
  bars(5,i=>{const bx=x+w*(i/4);it.push({t:"line",pts:[[bx,y+h*.02],[bx+(bx<x+w/2?w*.04:-w*.04),y-h*.16]],stroke:"rgba(255,255,255,.16)",sw:.001})});
  /* باند اللافتة */
  it.push({t:"rect",x:x,y:y-h*.34,w:w,h:h*.3,fill:bg});
  it.push({t:"rect",x:x,y:y-h*.34,w:w,h:h*.05,fill:"rgba(0,0,0,.22)"});
  it.push({t:"text",s:txt,x:x+w*.5,y:y-h*.19,size:h*.14,fill:fg,font:"CairoSB"});
  return it;
 });

 /* موبيليا ونبات */
 D.def("chair",p=>{const {x,y,w,h}=p,col=p.col||"#8a5a3a";
  return [{t:"rect",x:x,y:y-h*.45,w:w,h:h*.1,fill:col},
   {t:"rect",x:x+w*.05,y:y-h*.45,w:w*.12,h:h*.45,fill:col},
   {t:"rect",x:x+w*.83,y:y-h*.45,w:w*.12,h:h*.45,fill:col},
   {t:"rect",x:x,y:y-h*.05,w:w,h:h*.05,fill:col},
   {t:"line",pts:[[x+w*.1,y],[x+w*.1,y+h*.42]],stroke:col,sw:.006},
   {t:"line",pts:[[x+w*.9,y],[x+w*.9,y+h*.42]],stroke:col,sw:.006}]});
 D.def("table",p=>{const {x,y,w,h}=p,col=p.col||"#9a7048";
  return [{t:"rect",x:x,y:y-h*.06,w:w,h:h*.08,fill:col},
   {t:"line",pts:[[x+w*.14,y],[x+w*.1,y+h*.5]],stroke:col,sw:.007},
   {t:"line",pts:[[x+w*.86,y],[x+w*.9,y+h*.5]],stroke:col,sw:.007}]});
 D.def("plant",p=>{const {x,y,w,h}=p;
  return [{t:"poly",pts:[[x+w*.2,y],[x+w*.8,y],[x+w*.68,y-h*.42],[x+w*.32,y-h*.42]],fill:"#a05a3a"},
   {t:"rect",x:x+w*.26,y:y-h*.5,w:w*.48,h:h*.1,fill:"#8a4a2e"},
   {t:"circ",x:x+w*.5,y:y-h*.72,r:w*.34,fill:"#2f6b3a"},
   {t:"circ",x:x+w*.32,y:y-h*.86,r:w*.24,fill:"#3f8a4a"},
   {t:"circ",x:x+w*.68,y:y-h*.88,r:w*.22,fill:"#4a9a55"}]});
 D.def("crate",p=>{const {x,y,w,h}=p,col=p.col||"#8a6a44";
  return [{t:"rect",x:x,y:y-h,w:w,h:h,fill:col},
   {t:"rect",x:x,y:y-h,w:w,h:h*.12,fill:"rgba(0,0,0,.22)"},
   {t:"line",pts:[[x+w*.1,y-h*.9],[x+w*.1,y-h*.1]],stroke:"rgba(0,0,0,.28)",sw:.004},
   {t:"line",pts:[[x+w*.9,y-h*.9],[x+w*.9,y-h*.1]],stroke:"rgba(0,0,0,.28)",sw:.004}]});

 /* لوحة تعريف للمكوّنات — بتترسم من نفس الـprefabs */
 function sheet(W,H){
  const sc=D.newScene(W,H);
  sc.add({t:"rect",x:0,y:0,w:1,h:1,fill:{grad:"lin",x0:0,y0:0,x1:0,y1:1,stops:[[0,"#10151f"],[1,"#1a2130"]]}});
  sc.add({t:"text",s:"مكوّنات جاهزة (prefabs) على طبقة التصميم",x:.5,y:.04,size:.024,fill:"#9fb0d0"});
  const put=(name,props,label,ly)=>{
   D.make(name,props).forEach(it=>sc.add(it));
   sc.add({t:"text",s:label,x:props.x+props.w*.5,y:ly,size:.015,fill:"#7fd0a8"});
  };
  put("mashrabiya",{x:.06,y:.10,w:.26,h:.16,cols:6,rows:8},"مشربية",.285);
  put("mashrabiya",{x:.38,y:.10,w:.26,h:.16,cols:4,rows:6,stud:false},"مشربية بدون نقط",.285);
  put("shish",{x:.70,y:.10,w:.24,h:.16},"شيش",.285);
  put("window",{x:.06,y:.36,w:.26,h:.14,curtain:true},"شباك بستارة",.525);
  put("window",{x:.38,y:.36,w:.26,h:.14},"شباك",.525);
  put("balcony",{x:.70,y:.44,w:.26,h:.05},"بلكونة",.525);
  put("shop",{x:.06,y:.66,w:.34,h:.14,txt:"بقالة الحاج سيد",bg:"#c9a83c",fg:"#241a10"},"محل + لافتة فوق الفتحة",.60);
  put("shop",{x:.48,y:.66,w:.34,h:.14,txt:"صيدلية النور",bg:"#2f7a48",fg:"#f4f8f2",awn:"#2f6b5a"},"محل ٢",.60);
  put("chair",{x:.10,y:.86,w:.09,h:.05},"كرسي",.93);
  put("table",{x:.26,y:.86,w:.13,h:.05},"ترابيزة",.93);
  put("plant",{x:.46,y:.86,w:.10,h:.06},"نبات",.93);
  put("crate",{x:.62,y:.86,w:.09,h:.06},"قفص",.93);
  sc.add({t:"text",s:"نفس المكوّن بيتحط بأي مقاس ومكان من الوصف — مش كود ثابت لكل مشهد",x:.5,y:.965,size:.013,fill:"#5f6a80"});
  return sc;
 }
 /* تسجيل كل مكوّن ككليب كود في التايم لاين، فبيترسم في المعاينة والتصدير */
 let REG=false;
 function regDRAW(){
  if(REG||!window.DRAW||!DRAW.register)return false;
  REG=true;
  try{
   Object.keys(D.prefabs).forEach(name=>{
    DRAW.register("sbpf_"+name,name,"مشهد",(ctx,w,h,lt,pp)=>{
     const px=(pp.x==null?.3:pp.x)*w, py=(pp.y==null?.5:pp.y)*h;
     const ww=Math.max(4,(pp.w==null?.3:pp.w)*w), hh=Math.max(4,(pp.h==null?.2:pp.h)*h);
     const sk=pp.sk||0;                       /* ميل مستوى الحيطة: y = sk*x */
     ctx.save();
     ctx.globalAlpha=(pp.op==null?1:pp.op);
     ctx.translate(px,py);
     if(sk)ctx.transform(1,sk,0,1,0,0);
     const items=D.make(name,{x:0,y:0,w:1,h:1,op:1});
     D.scene(ctx,{w:ww,h:hh,items:items},ww,hh);
     ctx.restore();
    },{x:.3,y:.5,w:.3,h:.2,op:1,sk:0});
   });
  }catch(e){}
  return true;
 }
 regDRAW();
 if(!REG){try{window.addEventListener("load",regDRAW);setTimeout(regDRAW,0);setTimeout(regDRAW,900)}catch(e){}}
 return {sheet,make:D.make,def:D.def,list:Object.keys(D.prefabs),regDRAW};
})();
