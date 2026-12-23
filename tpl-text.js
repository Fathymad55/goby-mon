/* tpl-text.js — النص بيفصل نفسه
   ==================================================================
   مسارين، ونفس الناتج: كليبات كابشن عادية على التايم لاين، قابلة للتحريك باليد بعد كده.

   1) نص ملزوق أو مكتوب → بيتقسم سطور بقاعدة القالب (من tpl-spec: 3 كلمات للريل،
      سطر كامل 3–5 كلمات للأغاني، 4–6 لـ«ماذا لو») وكل سطر بيبقى كليب بكلمات موقّتة.
   2) ملف SRT → كليبات بنفس نقاط الدخول والخروج اللي في الملف، الستايل بيتطبق،
      والنص بيفضل زي ما هو مكتوب (مفيش تصحيح ولا إعادة صياغة).

   والاتنين بينتهوا في نفس الحاجة: c.cap + c.words + c.p بستايل القالب.
   تصدير SRT موجود كمان (SRTX في app.js) — هنا نسخة بتشتغل من غير حالة المحرر.
   ================================================================== */
(function(){
 if(window.TPLTEXT)return;

 const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
 function words(t){return String(t||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean)}

 /* أوزان الكلمات: نفس منطق capWords في app.js (كلمة أطول = وقت أطول) */
 function timedWords(text,dur){
  const ws=words(text);if(!ws.length)return[];
  const tot=ws.reduce((a,w)=>a+Math.max(2,w.length)+1,0),unit=dur/tot;
  let t=0;
  return ws.map(w=>{const d=Math.max(.12,(Math.max(2,w.length)+1)*unit);const o={s:w,t:+t.toFixed(3),d:+d.toFixed(3)};t+=d;return o});
}

 /* ستايل الكابشن من القالب — نفس الأرقام اللي في tpl-spec */
 function styleFor(seriesId,L){
  const S=window.TPLSPEC?TPLSPEC.series(seriesId):null;
  if(!S)return {font:"Cairo Black",size:56,col:"#fff",y:.787,cm:"line"};
  const C=S.caption;
  const p={font:"Cairo Black",size:(L&&L.capSize)||Math.round(C.size*1080),col:C.col,y:C.y,cm:C.mode||"line",
   anim:"fadeUp",animD:.2};
  if(C.sheet)p.pill=C.sheet;
  if(C.karaoke){p.karaoke=1;p.kcol=C.highlight||"#ffd166"}
  if(C.tilt)p.rot=C.tilt;
  return p;
}

 /* ---------- المسار 1: نص → كليبات ---------- */
 function splitToClips(text,seriesId,opt){
  const o=opt||{};
  const S=window.TPLSPEC?TPLSPEC.series(seriesId):null;
  const L=o.layout||(window.TPLSPEC?TPLSPEC.layoutFor(o.ratio||"9x16",seriesId):null);
  const lines=(window.TPLSPEC?TPLSPEC.splitText(text,seriesId):String(text||"").split(/\n+/)).filter(Boolean);
  const p=styleFor(seriesId,L);
  const perWord=+o.perWord||.42,minDur=+o.minDur||1.1;
  let t=+o.start||0;
  const clips=[];
  let uid=o.uid||1;
  lines.forEach(line=>{
   const ws=words(line);
   const dur=Math.max(minDur,+(ws.length*perWord).toFixed(2));
   clips.push({id:uid++,type:"text",track:"text",start:+t.toFixed(3),dur:dur,text:line,cap:true,
    words:timedWords(line,dur),p:Object.assign({},p),trIn:"none",trOut:"none",trD:.3,filt:"none"});
   t+=dur;
  });
  return {clips:clips,uid:uid,end:+t.toFixed(3),count:clips.length,style:p};
}

 /* ---------- المسار 2: SRT → كليبات (النص زي ما هو) ---------- */
 function parseSRT(txt){
  const re=/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)([^\n]*)\n([\s\S]*?)(?=\n\s*\n|\n\d+\s*\n|$)/g;
  const out=[];let m;
  const tm=(a,b,c,d)=>+a*3600+ +b*60+ +c+ +d/1000;
  while((m=re.exec(String(txt||"")))){
   const s=tm(m[1],m[2],m[3],m[4]),e=tm(m[5],m[6],m[7],m[8]);
   const body=m[10].replace(/\r/g,"").replace(/<[^>]*>/g,"").replace(/[ \t]+\n/g,"\n").trim();
   if(body&&e>s)out.push({s:s,e:e,text:body});
  }
  return out;
}
 function fromSRT(txt,seriesId,opt){
  const o=opt||{};
  const L=o.layout||(window.TPLSPEC?TPLSPEC.layoutFor(o.ratio||"9x16",seriesId):null);
  const p=styleFor(seriesId,L);
  const rows=parseSRT(txt);
  const off=+o.offset||0;
  let uid=o.uid||1;
  const clips=rows.map(r=>{
   const dur=+Math.max(.2,r.e-r.s).toFixed(3);
   return {id:uid++,type:"text",track:"text",start:+Math.max(0,r.s+off).toFixed(3),dur:dur,text:r.text,cap:true,
    words:timedWords(r.text.replace(/\n/g," "),dur),p:Object.assign({},p),trIn:"none",trOut:"none",trD:.3,filt:"none"};
  });
  return {clips:clips,uid:uid,count:clips.length,style:p,raw:rows.length};
}

 /* ---------- تصدير SRT ---------- */
 function fmtT(s){s=Math.max(0,s);const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sc=Math.floor(s%60),ms=Math.round((s%1)*1000);
 return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(sc).padStart(2,"0")+","+String(ms).padStart(3,"0")}
 function toSRT(clips){
  const cs=(clips||[]).filter(c=>c&&c.type==="text"&&(c.cap||c.text)).sort((a,b)=>a.start-b.start);
  let fixed=0;
  const rows=cs.map(c=>({s:Math.max(0,c.start),e:Math.max(0,c.start+c.dur),t:String(c.text||"").replace(/\s+/g," ").trim()}))
   .filter(r=>r.t&&r.e-r.s>.05);
  for(let i=0;i<rows.length-1;i++)if(rows[i].e>rows[i+1].s){rows[i].e=Math.max(rows[i].s+.08,rows[i+1].s-.01);fixed++}
  const text=rows.map((r,i)=>`${i+1}\n${fmtT(r.s)} --> ${fmtT(r.e)}\n${r.t}\n`).join("\n");
  return {text:text,count:rows.length,fixed:fixed};
}

 window.TPLTEXT={splitToClips:splitToClips,fromSRT:fromSRT,parseSRT:parseSRT,toSRT:toSRT,styleFor:styleFor,timedWords:timedWords};
})();
