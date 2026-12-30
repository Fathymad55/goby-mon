// ===== تصدير ASS (Advanced SubStation Alpha) =====
// بيصدّر نصوص المشروع كملف .ass بستايل واحد + مواضع مخصصة للكليب اللي مش في
// المكان الافتراضي. كود أصلي بتاعنا.
(function(){
 if(window.ASSX)return;

 const clean=t=>String(t||"").replace(/<[^>]*>/g," ").replace(/[\u200b\u200e\u200f]/g,"").replace(/\s+/g," ").trim();
 function assTime(t){
  t=Math.max(0,+t||0);
  const h=Math.floor(t/3600),m=Math.floor((t%3600)/60),s=Math.floor(t%60);
  let cs=Math.round((t-Math.floor(t))*100);
  if(cs>99)cs=99;
  return h+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+"."+String(cs).padStart(2,"0");
 }
 function assColor(hex,a){
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||""));
  if(!m)return null;
  const v=m[1];
  const r=v.slice(0,2),g=v.slice(2,4),b=v.slice(4,6);
  // في ASS: 00 = معتم تمامًا، FF = شفاف تمامًا — فالشفافية = (1 - العتامة)
  const al=Math.round((1-Math.max(0,Math.min(1,a===undefined?1:a)))*255).toString(16).padStart(2,"0");
  return "&H"+al+b+g+r; // ASS: &HAABBGGRR
 }
 function wrapLine(t,n){
  const w=t.split(" ");if(t.length<=n||w.length<2)return t;
  let a="",b="";
  for(const x of w){if((a+" "+x).trim().length<=n)a=(a+" "+x).trim();else b=(b+" "+x).trim()}
  return b?a+"\\N"+b:a;
 }
 function srcClips(){
  let cs=[];
  try{if(window.capClips)cs=capClips()||[]}catch(e){cs=[]}
  if(!cs.length)cs=(S.clips||[]).filter(c=>c.type==="text");
  return cs;
 }
 function build(opt){
  opt=opt||{};
  const W=Math.round(S.w||1080),H=Math.round(S.h||1920);
  const cs=srcClips();
  const pr=(window.srtPrefs&&srtPrefs())||{};
  const wrap=Math.max(10,+(opt.wrap||pr.wrap||42)),off=+(opt.offset!==undefined?opt.offset:(pr.offset||0));
  const rows=cs.map(c=>({s:Math.max(0,c.start+off),e:Math.max(0,c.start+c.dur+off),t:clean(c.text),c}))
   .filter(r=>r.t&&(r.e-r.s)>0.05).sort((a,b)=>a.s-b.s);
  for(let i=0;i<rows.length-1;i++){if(rows[i].e>rows[i+1].s)rows[i].e=Math.max(rows[i].s+0.08,rows[i+1].s-0.01)}
  const first=rows[0]&&rows[0].c;
  const sizePx=Math.round((first&&first.p&&first.p.size?Math.max(.01,first.p.size):.05)*H);
  const col=(first&&assColor(first.p&&first.p.col,1))||"&H00FFFFFF";
  const font=(first&&first.p&&first.p.font)||"Arial";
  const lines=[];
  lines.push("[Script Info]");
  lines.push("; Goby mon — تصدير ASS");
  lines.push("Title: Goby mon subtitles");
  lines.push("ScriptType: v4.00+");
  lines.push("WrapStyle: 2");
  lines.push("ScaledBorderAndShadow: yes");
  lines.push("PlayResX: "+W);
  lines.push("PlayResY: "+H);
  lines.push("");
  lines.push("[V4+ Styles]");
  lines.push("Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding");
  lines.push(["Style: Default",font,sizePx,col,"&H00FFFFFF","&H00000000","&H80000000",0,0,0,0,100,100,0,0,1,Math.max(1,Math.round(sizePx*.06)),0,2,Math.round(W*.06),Math.round(W*.06),Math.round(H*.06),1].join(","));
  lines.push("");
  lines.push("[Events]");
  lines.push("Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text");
  for(const r of rows){
   const P=r.c&&r.c.p||{};
   const tags=[];
   const x=P.x===undefined?.5:P.x,y=P.y===undefined?.5:P.y;
   if(Math.abs(x-.5)>0.02||Math.abs(y-.5)>0.02)tags.push("\\an5\\pos("+Math.round(x*W)+","+Math.round(y*H)+")");
   if(P.sc&&Math.abs(P.sc-1)>0.02)tags.push("\\fscx"+Math.round(P.sc*100)+"\\fscy"+Math.round(P.sc*100));
   if(P.col){const c2=assColor(P.col,1);if(c2)tags.push("\\c"+c2)}
   if(P.fi)tags.push("\\fad("+Math.round(P.fi*1000)+",0)");
   else if(P.fo)tags.push("\\fad(0,"+Math.round(P.fo*1000)+")");
   const txt=(tags.length?"{"+tags.join("")+"}":"")+wrapLine(r.t,wrap);
   lines.push(["Dialogue: 0",assTime(r.s),assTime(r.e),"Default","",0,0,0,"",txt].join(","));
  }
  return {text:lines.join("\n")+"\n",count:rows.length,wrap,offset:off,W,H,sizePx};
 }

 function exportNow(){
  const r=build();
  if(!r.count)return toast("مفيش نصوص للتصدير");
  const nm=((typeof cur!=="undefined"&&cur&&cur.name)?cur.name:"montage").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60)||"montage";
  const u=URL.createObjectURL(new Blob([r.text],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=u;a.download=nm+".ass";a.click();
  setTimeout(()=>URL.revokeObjectURL(u),2000);
  toast("اتصدّر ASS: "+r.count+" سطر · "+r.sizePx+"px");
  return r;
 }

 // ---- زرار في المفتش ----
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#assBox"))return;
  const c=sel();
  const texts=(S.clips||[]).filter(x=>x.type==="text").length;
  if(!texts)return;
  let h='<h3 style="margin-top:14px">⬇ تصدير نصوص</h3>';
  h+=`<div class="ds-note">${texts} نص في المشروع — ASS بيحفظ الستايل والمواضع، SRT بيحفظ التوقيت بس.</div>`;
  h+='<div class="row" style="margin-top:6px"><button id="assGo">ASS</button><button id="srtGo">SRT</button></div>';
  el.insertAdjacentHTML("beforeend",h);
  const a=document.getElementById("assGo");
  if(a)a.onclick=()=>{try{exportNow()}catch(e){toast("التصدير فشل: "+e.message)}};
  const s=document.getElementById("srtGo");
  if(s)s.onclick=()=>{try{if(window.SRTX&&SRTX.exportNow)SRTX.exportNow()}catch(e){toast("التصدير فشل: "+e.message)}};
 });

 window.ASSX={build,exportNow,assTime,assColor};
})();
