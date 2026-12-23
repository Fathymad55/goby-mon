/* tpl-board.js — الميديا على لوح الورق: هو بيختار، القالب بيرتّب
   ==================================================================
   كل عنصر بيختار هو (صورة أو فيديو) بيتحول لبرنت مدبوس على اللوح:
     ورق (shape على مسار paper) → الصورة/الفيديو (media) → شريط لاصق (shape على مسار tape)
     → كارت لافتة (text)
   الفيديو بيبقى برنت شغال لأن كليب الميديا هو نفسه اللي بيتشغّل في المحرر
   (syncVideo في app.js)، مش صورة متجمدة.

   الترتيب = ترتيب اختياره. لو العناصر أكتر من اللي اللوح بياخده في شاشة،
   التكملة بتنزل صفوف تحت بنفس الكولومات، والكاميرا بتنزل عليهم.

   لو عنصر أطول من مدة مكانه، بنقول له بالرقم — مش بنقصّه في السكوت.

   المسارات بالـ role مش بالرقم: الورق لازم يترسم ورا البرنت، والشريط فوقه.
   ================================================================== */
(function(){
 if(window.TPLBOARD)return;

 const clamp=(v,a,b)=>v<a?a:(v>b?b:v);

 /* مكان كل برنت على اللوح — كولومات × صفوف، والزيادة صفوف تحت */
 function slots(L,n){
  const out=[];
  for(let i=0;i<n;i++){
   const col=i%L.cols,row=Math.floor(i/L.cols);
   out.push({
    i:i,col:col,row:row,
    x:L.boardLeft+L.printW/2+col*(L.printW+L.gapX),
    y:L.boardTop+L.printH/2+row*(L.printH+L.gapY+L.capSize*1.2)
   });
  }
  return out;
 }
 function boardHeight(L,n){
  const rows=Math.max(1,Math.ceil(n/Math.max(1,L.cols)));
  return L.boardTop+rows*(L.printH+L.gapY)+L.capBand;
 }

 /* مستطيل ورقي بلون الورق، بميل خفيف زي البرنت المدبوس */
 function paperClip(uid,L,B,x,y,w,h,rot,col,edge,role){
  return {id:uid,type:"shape",kind:"rect",track:role||"paper",start:0,dur:0,
   p:{x:+(x/L.w).toFixed(5),y:+(y/L.h).toFixed(5),w:+(w/L.w).toFixed(5),h:+(h/L.w).toFixed(5),
      col:col,soft:false,rot:rot||0,sh:B.shadow*.6},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:role==="bg"};
 }


 /* كانفس بمقاس البرنت: العنصر مقصوص cover جوّاه مرة واحدة.
    الفيديو بيترسم فيه من عنصر الفيديو الأصلي، فالبرنت بيبقى شغال مش صورة متجمدة.
    الكليب بيفضل شايل عنصر الفيديو نفسه (el)، وده اللي بيخلّي مسار التصدير
    يـseek الفيديو ويستنى الفريم الصح قبل الرسم — ونحن بنبدّل el بالكانفس وقت الرسم بس. */
 const MIRRORS={};
 function printCanvas(item,L){
  try{
   const el=item.el;if(!el)return null;
   const cv=document.createElement("canvas");
   cv.width=Math.max(2,Math.round(L.printW));cv.height=Math.max(2,Math.round(L.printH));
   const g=cv.getContext("2d");
   const paint=function(){
    const iw=el.videoWidth||el.naturalWidth||el.width||cv.width;
    const ih=el.videoHeight||el.naturalHeight||el.height||cv.height;
    if(!iw||!ih)return;
    const k=Math.max(cv.width/iw,cv.height/ih);
    const dw=iw*k,dh=ih*k;
    g.clearRect(0,0,cv.width,cv.height);
    try{g.drawImage(el,cv.width/2-dw/2,cv.height/2-dh/2,dw,dh)}catch(e){}
   };
   paint();cv.__paint=paint;cv.__src=el;
   return cv;
  }catch(e){return null}
 }
 function mirrorFor(c){
  if(!c||!c.el)return null;
  if(c.el.tagName==="CANVAS")return c.el;
  let m=MIRRORS[c.id];
  if(m&&m.__src===c.el)return m;
  m=printCanvas({el:c.el},{printW:(c.p&&c.p.pw)||480,printH:(c.p&&c.p.ph)||600});
  if(m)MIRRORS[c.id]=m;
  return m;
 }
 /* hook على مسار الرسم الوحيد (drawClip) — بيغطي المعاينة والتصدير لأن الاتنين بيمروا منه */
 if(!window.__tplPrintHook&&typeof drawClip==="function"){
  window.__tplPrintHook=1;
  const _dc=drawClip;
  window.drawClip=function(ctx,c,t,w,h,dt){
   try{
    if(c&&c.p&&c.p.print&&c.el){
     const m=mirrorFor(c);
     if(m){
      if(m.__src&&m.__src.tagName==="VIDEO"){
       if(!window.__EXPORTING&&typeof syncVideo==="function")syncVideo(m.__src,c,Math.max(0,t-c.start));
       m.__paint();
      }
      const orig=c.el;c.el=m;
      try{return _dc.call(this,ctx,c,t,w,h,dt)}finally{c.el=orig}
     }
    }
   }catch(e){}
   return _dc.apply(this,arguments);
  };
 }
 /* برنت واحد: ورقة + الميديا + شريط لاصق + كارت لافتة */
 function printClips(item,slot,L,B,uid,series){
  const out=[];
  const tilt=(slot.i%2?-1:1)*(B.tilt||0);
  const pad=Math.round(L.printW*B.matPad);
  const mw=L.printW+pad*2,mh=L.printH+pad*2;
  /* 1) ورقة البرنت — على مسار الورق اللي بيتـرسم ورا الميديا */
  out.push(paperClip(uid++,L,B,slot.x,slot.y,mw,mh,tilt,B.mat,B.paperEdge,"paper"));
  /* 2) الصورة أو الفيديو — مقصوص على مستطيل البرنت بالظبط.
     المحرك بيرسم الميديا مغطّية للكادر (cover) وبعدين بيضربها في p.sc،
     فبنحسب sc اللي بتخلي العنصر يغطّي مستطيل البرنت:
       k  = تغطية الكادر
       sc = أقصى تغطية للبرنت ÷ k
     والقص (cl/cr/ct/cb) بيقصّر البرنت على مستطيله. الفيديو بنفس الحساب، فبيشتغل مش صورة متجمدة. */
  const cx=slot.x/L.w,cy=slot.y/L.h;
  /* البرنت بيتعمل في كانفس بمقاس الورقة نفسه (قص cover مرة واحدة)، فالكليب بيتحرك مع اللوح
     من غير أي قص ثابت في الكادر — القص الثابت كان بيخلّي الصورة تطلع بره نفسها وقت الحركة. */
  const sc=1/Math.max(L.w/L.printW,L.h/L.printH);
  const media={
   id:uid++,type:"media",track:"media",name:item.name,mediaName:item.name,kind:item.kind,
   start:0,dur:0,
   p:{fit:"cover",x:+cx.toFixed(5),y:+cy.toFixed(5),sc:+sc.toFixed(6),vol:0,mute:1,
      print:1,pw:L.printW,ph:L.printH},
   trIn:"fade",trOut:"none",trD:.3,filt:"none"
  };
  if(item.el)media.el=item.el;
  out.push(media);
  /* 3) شريط لاصق فوق الورقة (نفس لون شريط مكتبة الكروت) */
  const tapeW=Math.round(mw*.42),tapeH=Math.max(6,Math.round(L.printH*.075));
  out.push(paperClip(uid++,L,B,slot.x-L.printW*.12,slot.y-mh/2+tapeH*.4,tapeW,tapeH,-9+tilt*.5,B.tape,B.tapeEdge,"tape"));
  /* 4) كارت اللافتة تحت البرنت: اسم العنصر (أو النص اللي يكتبه) */
  const labelY=slot.y+mh/2+L.capSize*.62;
  out.push({id:uid++,type:"text",track:"text",start:0,dur:0,
   text:item.label||item.name||"",
   p:{font:"Cairo Black",size:Math.round(L.unit*.028),col:B.ink,pill:B.mat,
      y:+(labelY/L.h).toFixed(5),x:+cx.toFixed(5),cm:"line",anim:"fadeUp",animD:.2,shb:.06},
   trIn:"none",trOut:"none",trD:.3,filt:"none"});   /* اللافتة بتتحرك مع اللوح مش مدبوسة في الكادر */
  return out;
 }

 /* اللوح نفسه: خلفية الورق + الشريط الممزق + تاج التاريخ + كارت النهاية + سطر كابشن */
 function scaffold(seriesId,ratioId,opt){
  const S=window.TPLSPEC?TPLSPEC.series(seriesId):null;
  const L=window.TPLSPEC?TPLSPEC.layoutFor(ratioId,seriesId):null;
  if(!S||!L)return null;
  const B=S.board,o=opt||{};
  let uid=o.uid||1;
  const dur=+(o.dur||8);
  /* المسارات بالـ role */
  const tracks=[],byRole={};
  S.tracks.forEach((t,i)=>{
   const id=i+1;
   tracks.push({id:id,k:t.k,n:t.n||t.k,op:1,blend:"normal",role:t.role||null});
   if(t.role&&byRole[t.role]==null)byRole[t.role]=id;
  });
  const T=r=>byRole[r]!=null?byRole[r]:tracks[0].id;
  const clips=[];

  /* خلفية اللوح */
  clips.push({id:uid++,type:"shape",kind:"rect",track:T("bg"),start:0,dur:dur,
   p:{x:.5,y:.5,w:1.02,h:+(L.h/L.w*1.02).toFixed(5),col:B.paper,soft:false},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});
  /* حافة اللوح */
  clips.push({id:uid++,type:"shape",kind:"rect",track:T("bg"),start:0,dur:dur,
   p:{x:.5,y:.5,w:1.02,h:+(L.h/L.w*.045).toFixed(5),col:B.paperEdge,soft:false,op:.5},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});

  /* الشريط الممزق: باند ورق بعرض الكادر، فوق منطقة البرنتس */
  const stripY=L.boardTop-Math.round(L.gapY*.55);
  clips.push({id:uid++,type:"shape",kind:"rect",track:T("tape"),start:0,dur:dur,
   p:{x:.5,y:+(stripY/L.h).toFixed(5),w:.94,h:+(Math.max(8,Math.round(L.unit*.014))/L.w).toFixed(5),
      col:B.tapeEdge,soft:false,rot:-.4},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});

  /* تاج التاريخ — مدبوس في الكادر */
  const d=new Date();
  const dTxt=String(d.getDate()).padStart(2,"0")+"."+String(d.getMonth()+1).padStart(2,"0")+"."+d.getFullYear();
  clips.push({id:uid++,type:"text",track:T("text"),start:0,dur:dur,text:dTxt,
   p:{font:"Cairo Black",size:Math.round(L.unit*.03),col:"#ffffff",pill:B.pin,
      x:.5,y:+(Math.max(L.safe.y,L.margin*.55)/L.h).toFixed(5),cm:"line"},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});

  /* كارت النهاية */
  const end=S.endCard;
  const eStart=Math.max(0,dur-end.dur);
  clips.push({id:uid++,type:"shape",kind:"rect",track:T("bg"),start:eStart,dur:end.dur,
   p:{x:.5,y:.5,w:1.02,h:+(L.h/L.w*1.02).toFixed(5),col:end.bg,soft:false},
   trIn:"fade",trOut:"none",trD:.4,filt:"none",pinFrame:true});
  clips.push({id:uid++,type:"text",track:T("text"),start:eStart,dur:end.dur,text:end.text,
   p:{font:"Cairo Black",size:Math.round(L.unit*(end.kind==="logo"?.13:.1)),col:end.col,
      x:.5,y:.5,cm:"line",anim:"pop",animD:.4},
   trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});

  /* سطر كابشن فاضي بستايل القالب — عشان يكتب فيه على طول */
  const C=S.caption;
  const capP={font:"Cairo Black",size:L.capSize,col:C.col,y:+(C.y).toFixed(4),cm:"line"};
  if(C.sheet)capP.pill=C.sheet;
  if(C.karaoke){capP.karaoke=1;capP.kcol=C.highlight}
  if(C.tilt)capP.rot=C.tilt;
  /* كليب الكابشن بيتعمل بس لو فيه نص. كليب فاضي كان بيرسم كبسولة ورق فاضية
     في نص الكادر على المقاسات اللي الكابشن فيها مش على نفس لون الورق. */
  if(o.captionSample&&String(o.captionSample).trim()){
   clips.push({id:uid++,type:"text",track:T("text"),start:0,dur:Math.min(dur,eStart||dur),
    text:String(o.captionSample),cap:false,p:capP,
    trIn:"none",trOut:"none",trD:.3,filt:"none",pinFrame:true});
  }

  return {w:L.w,h:L.h,dur:dur,tid:tracks.length+1,uid:uid,tracks:tracks,clips:clips,
   layout:L,series:S,byRole:byRole,roleOf:r=>T(r)};
 }

 /* وضع عناصر مختارة على اللوح. items: [{name,kind:"image"|"video",el,dur,label}] */
 function place(items,opt){
  const o=opt||{};
  const S=window.TPLSPEC?TPLSPEC.series(o.series):null;
  const L=o.layout||(window.TPLSPEC?TPLSPEC.layoutFor(o.ratio,o.series):null);
  if(!S||!L)return {clips:[],report:{error:"قالب غير معروف"}};
  const B=S.board;
  const list=(items||[]).filter(Boolean);
  const sl=slots(L,list.length);
  const slotDur=+o.slot||L.slot;
  const tooLong=[];
  let uid=o.uid||1;
  const clips=[];
  const roleTrack=o.trackFor||(r=>r);
  list.forEach((it,i)=>{
   const s=sl[i];
   const d=+it.dur||0;
   if(d>slotDur+1e-3)tooLong.push({name:it.name,need:+d.toFixed(2),slot:slotDur});
   const made=printClips(it,s,L,B,uid,S.id);
   uid+=made.length;
   /* مدة البرنت = مدة مكانه (الفيديو الأطول بيتقصّر للعرض بس — والتقرير بيقول) */
   const dur=Math.min(slotDur,d>0?Math.min(d,slotDur):slotDur);
   made.forEach(c=>{c.dur=+dur.toFixed(3);if(typeof c.track==="string")c.track=roleTrack(c.track)});
   clips.push.apply(clips,made);
  });
  const rows=Math.max(1,Math.ceil(list.length/Math.max(1,L.cols)));
  return {
   clips:clips,uid:uid,layout:L,
   report:{
    placed:list.length,cols:L.cols,rows:rows,perScreen:L.perScreen,
    screens:Math.max(1,Math.ceil(list.length/Math.max(1,L.perScreen))),
    overflow:Math.max(0,list.length-L.perScreen),
    tooLong:tooLong,
    boardHeight:boardHeight(L,Math.max(1,list.length))
   }
  };
 }

 /* ملخص عربي للتقرير — بيتعرض له زي ما هو */
 function reportText(r){
  if(!r)return "";
  const p=[];
  p.push(r.placed+" عنصر على "+r.cols+" كولوم ("+r.perScreen+" في الشاشة)");
  if(r.overflow)p.push(r.overflow+" زيادة نزلوا صفوف تحت — الكاميرا بتنزل عليهم");
  if(r.tooLong&&r.tooLong.length)p.push(r.tooLong.length+" عنصر أطول من مكانه: "+r.tooLong.map(x=>"«"+x.name+"» "+x.need+"ث في مكان "+x.slot+"ث").join("، "));
  return p.join(" · ");
 }

 window.TPLBOARD={slots:slots,boardHeight:boardHeight,scaffold:scaffold,place:place,reportText:reportText,printClips:printClips,paperClip:paperClip};
})();
