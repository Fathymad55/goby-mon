/* ==========================================================
   narr17.js — التعليق الصوتي (محور: التعليق والتوليد الصوتي)
   1) تسجيل تعليق مباشر من المايك ويدخل كليب صوت على التايم لاين
      عند نفس مكان المؤشر، بمدة التسجيل الحقيقية، وبموجة حقيقية.
   2) توليد صوت من نص عربي مصري وإدخاله كليب صوت.
      مسارات قابلة للتبديل من نفس اللوحة:
        - مترجم جوجل: مجاني، بدون مفتاح ولا حساب (بيشتغل في تطبيق ويندوز)
        - Gemini TTS: بمفتاح المستخدم المجاني (نفس أصوات نُطق، ومنها Charon)
        - سيرفر محلي: أي /v1/audio/speech على الجهاز (أوفلاين)
   3) الكليب الصوتي بيتزامن مع الكابشن: كل جملة بتاخد كليب نص بنفس
      بدايتها ومدتها، والكلمات بتتوزّع على مدة الجملة الحقيقية.
   مفيش أي تعديل على ملفات محاور تانية — الملف ده بيتحمّل بعد b9.
   ========================================================== */
(function(){
"use strict";
if(window.NARR17)return; window.NARR17=1;

/* ================= إعدادات ================= */
var LSK="goby.narr17";
var DEF={mode:"rec",prov:"gtts",gkey:"",gvoice:"Charon",
 gstyle:"اقرأ بالعامية المصرية بنبرة وثائقية واضحة، من غير مبالغة",
 glang:"ar",lurl:"http://127.0.0.1:3901",lvoice:"M1",lmodel:"tts",
 mic:"",ns:true,ec:true,agc:false,norm:true,play:true,cd:3,cap:true,duck:false,duckLvl:0.35,
 review:false,where:"cursor"};
var ST=load();
function load(){var o={};try{o=JSON.parse(localStorage.getItem(LSK)||"{}")||{}}catch(e){o={}}
 var r={},k;for(k in DEF)r[k]=(o[k]===undefined?DEF[k]:o[k]);return r}
function save(){try{localStorage.setItem(LSK,JSON.stringify(ST))}catch(e){}}
var GAP=0.18;                    /* سكتة قصيرة بين جمل التوليد */

/* ================= أدوات صغيرة ================= */
/* البحث جوّه لوحة التعليق الأول: موديول تاني (noise.js) بيستخدم نفس الـid
   (#nrBox و#nrGo) جوّه المفتّش، فـdocument.querySelector كان بيرجّع زرّ «نقّي الصوت»
   بدل زرّ التسجيل بعد أول تسجيل — فالزر ما كانش بيتغيّر لـ«وقّف التسجيل»
   والعدّاد ما كانش بيتحدّث. البحث من جوّه OV بيخلّينا نكلّم عناصرنا إحنا. */
function $(s,r){var sc=r||OV;if(sc&&sc.querySelector){var e=sc.querySelector(s);if(e)return e}return document.querySelector(s)}
function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function nf(x,d){d=d==null?1:d;x=isFinite(x)?x:0;return x.toFixed(d)}
function tfmt(s){s=Math.max(0,s||0);var m=Math.floor(s/60),r=s-m*60;return (m<10?"0":"")+m+":"+(r<10?"0":"")+r.toFixed(1)}
function say(m){try{if(typeof toast==="function")toast(m)}catch(e){}}
function ctx(){try{return (typeof ac==="function")?ac():null}catch(e){return null}}
function clock(){var d=new Date();function p(n){return (n<10?"0":"")+n}
 return p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds())}
function stamp(){var d=new Date();function p(n){return (n<10?"0":"")+n}
 return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"-"+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())}
function ensureGlobals(){
 var miss=[];
 ["S","addClip","buildTL","insp","req"].forEach(function(k){if(typeof window[k]==="undefined")miss.push(k)});
 return miss;
}

/* ================= AudioBuffer: دمج + تطبيع ================= */
function toAB(d){
 if(!d)return null;
 if(d instanceof ArrayBuffer)return d;
 if(d.buffer instanceof ArrayBuffer)return d.buffer.slice(d.byteOffset||0,(d.byteOffset||0)+(d.byteLength||d.length));
 if(typeof d==="string"){
  var b=atob(d),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;
 }
 return null;
}
async function decodeBytes(d){
 var ab=toAB(d); if(!ab)throw new Error("الرد مفيهوش صوت");
 var a=ctx(); if(!a)throw new Error("الصوت مش جاهز — دوس على الواجهة الأول");
 return await a.decodeAudioData(ab);
}
function concatBufs(bufs,gap){
 var a=ctx();
 if(!bufs.length)return null;
 if(bufs.length===1)return bufs[0];
 var sr=a.sampleRate,chs=1,i,c;
 for(i=0;i<bufs.length;i++)chs=Math.max(chs,bufs[i].numberOfChannels);
 var gapN=Math.round(sr*(gap==null?GAP:gap));
 var n=0; for(i=0;i<bufs.length;i++){n+=bufs[i].length; if(i<bufs.length-1)n+=gapN}
 var out=a.createBuffer(chs,n,sr);
 for(c=0;c<chs;c++){
  var dst=out.getChannelData(c),p=0;
  for(i=0;i<bufs.length;i++){
   var b=bufs[i], src=b.getChannelData(Math.min(c,b.numberOfChannels-1));
   dst.set(src,p); p+=b.length; if(i<bufs.length-1)p+=gapN;
  }
 }
 return out;
}
/* تطبيع الجهارة: بيرفع التسجيل الضعيف لقمة -3 dB من غير ما يكبّر الصمت */
function normalize(buf,targetDb){
 var pk=0,c,i,d;
 for(c=0;c<buf.numberOfChannels;c++){d=buf.getChannelData(c);for(i=0;i<d.length;i++){var v=d[i]<0?-d[i]:d[i];if(v>pk)pk=v}}
 if(pk<1e-4)return 0;
 var g=Math.pow(10,(targetDb==null?-3:targetDb)/20)/pk;
 if(g>0.05&&g<20){for(c=0;c<buf.numberOfChannels;c++){d=buf.getChannelData(c);for(i=0;i<d.length;i++)d[i]*=g}return g}
 return 0;
}
function peakOf(buf){
 var pk=0,c,i;
 for(c=0;c<buf.numberOfChannels;c++){var d=buf.getChannelData(c);for(i=0;i<d.length;i++){var v=d[i]<0?-d[i]:d[i];if(v>pk)pk=v}}
 return pk;
}

/* ================= تقسيم النص على الجمل ================= */
function chunkText(text,max){
 max=max||180;
 var sents=String(text||"").replace(/\r/g,"").split(/(?<=[.!?؟۔…\n])\s*/);
 var out=[],cur="";
 function push(){var t=cur.trim();if(t)out.push(t);cur=""}
 for(var si=0;si<sents.length;si++){
  var s=String(sents[si]||"").replace(/\s+/g," ").trim();
  if(!s)continue;
  while(s.length>max){
   var cut=s.lastIndexOf("،",max);
   if(cut<max*0.4)cut=s.lastIndexOf(",",max);
   if(cut<max*0.4)cut=s.lastIndexOf(" ",max);
   if(cut<max*0.3)cut=max;
   out.push(s.slice(0,cut+1).trim()); s=s.slice(cut+1).trim();
  }
  if((cur?cur+" ":"").length+s.length>max)push();
  cur=(cur?cur+" ":"")+s;
 }
 push();
 return out;
}

/* ================= مسارات التوليد (قابلة للتبديل) ================= */
/* ---------- Gemini TTS: الطلب مطابق لتوثيق Gemini 3.8 TTS الحالي ----------
   POST https://generativelanguage.googleapis.com/v1beta/interactions
   {model, input:[{type:"user_input",content:[{type:"text",text,
     annotations:[{type:"speech_metadata",style}]}]}],
    response_format:{type:"audio",mime_type:"audio/wav",sample_rate:24000},
    generation_config:{speech_config:[{voice}]}}
   الصوت الراجع base64 في steps[].content[].data (وفيه احتياطي لـoutput_audio وcandidates).
   طالبين WAV صريح بدل ما نعتمد على الافتراضي، عشان لو الافتراضي اتغيّر لـPCM خام الصوت يفضل بيتفك. */
var GEM={url:"https://generativelanguage.googleapis.com/v1beta/interactions",model:"gemini-3.8-flash-tts"};
function gemApiErr(j){
 try{var o=Array.isArray(j)?j[0]:j;return (o&&o.error&&o.error.message)||null}catch(e){return null}
}
function gemAudio(j){
 try{
  var steps=j.steps||[],i,k,cs,c;
  for(i=0;i<steps.length;i++){
   cs=steps[i].content||[];
   for(k=0;k<cs.length;k++){
    c=cs[k];
    if(c&&c.data&&(c.type==="audio"||/audio/i.test(String(c.type||c.mime_type||""))))return c.data;
    if(c&&c.data&&typeof c.data==="string"&&c.data.length>200)return c.data;
   }
  }
  if(j.output_audio&&j.output_audio.data)return j.output_audio.data;
  var cand=j.candidates||[];
  for(i=0;i<cand.length;i++){
   var ps=(cand[i].content&&cand[i].content.parts)||[];
   for(k=0;k<ps.length;k++){
    if(ps[k].inlineData&&ps[k].inlineData.data)return ps[k].inlineData.data;
    if(ps[k].inline_data&&ps[k].inline_data.data)return ps[k].inline_data.data;
   }
  }
 }catch(e){}
 return null;
}
async function geminiOne(text,o){
 var key=String(ST.gkey||"").trim();
 if(!key){var e1=new Error("KEY_MISSING");e1.nokey=1;throw e1}
 var body={
  model:GEM.model,
  input:[{type:"user_input",content:[{type:"text",text:text,
   annotations:(o&&o.style)?[{type:"speech_metadata",style:o.style}]:[]}]}],
  response_format:{type:"audio",mime_type:"audio/wav",sample_rate:24000},
  generation_config:{speech_config:[{voice:(o&&o.voice)||ST.gvoice||"Charon"}]}
 };
 var r;
 try{
  r=await fetch(GEM.url,{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify(body)});
 }catch(err){throw new Error("NET:"+String((err&&err.message)||err))}
 var raw="";try{raw=await r.text()}catch(e){}
 var j=null;try{j=JSON.parse(raw)}catch(e){}
 if(!r.ok){var em=gemApiErr(j)||("HTTP "+r.status);var e2=new Error(em);e2.status=r.status;e2.gem=1;throw e2}
 var d=gemAudio(j);
 if(!d)throw new Error("الرد مفيهوش صوت");
 return await decodeBytes(d);
}
function gemErr(e){
 var m=String((e&&e.message)||e);
 if(e&&e.nokey)return "المفتاح ناقص: مسار Gemini محتاج مفتاح مجاني من AI Studio — اطلبه من aistudio.google.com/apikey، الصقه في خانة «المفتاح» واضغط حفظ. ولو مش عايز مفتاح خالص: «مترجم جوجل» و«soundoftext» شغالين مجانًا بدون مفتاح في تطبيق ويندوز.";
 if(/API key not valid|API_KEY_INVALID|API key expired|API key not/i.test(m))return "المفتاح مش مقبول عند جوجل ("+m+"). اتأكد إنه مفتاح Gemini API من AI Studio وإنه متفعّل، أو اطلب مفتاح جديد.";
 if(/quota|RESOURCE_EXHAUSTED|429|rate limit|exceeded/i.test(m))return "خلصت الحصة المجانية للمفتاح ده أو ضربت حد المعدل ("+m+"). استنى شوية، أو بدّل على مسار مجاني بدون مفتاح.";
 if(/PERMISSION_DENIED|403|not authorized|disabled/i.test(m))return "المفتاح مش مسموح له بالخدمة دي ("+m+"). اتأكد إن Gemini TTS متاح لحسابك في AI Studio.";
 if(/NOT_FOUND|404|not found/i.test(m))return "الموديل مش متاح للمفتاح ده ("+m+"). جرّب مفتاح تاني أو مسار مجاني.";
 if(/^NET:/.test(m))return "مفيش اتصال بجوجل — مسار Gemini بيولّد على السحابة فمحتاج نت.";
 if(/مفيش صوت/.test(m))return "جوجل رجّع رد من غير صوت. جرّب نص أقصر أو صوت تاني.";
 return m;
}
var PROV={
 gtts:{id:"gtts",name:"مترجم جوجل — مجاني بدون مفتاح",max:170,
  note:"مجاني بالكامل: مفيش مفتاح ولا حساب ولا تسجيل. بيشتغل جوّه تطبيق ويندوز لأن الصفحة لوحدها ممنوع عليها تقرا الصوت من الخدمة دي.",
  ready:function(){return !!(window.montageNative&&window.montageNative.narrSay)},
  why:function(){return "في المتصفح مفيش مسار مجاني بدون مفتاح (الخدمة بتمنع الصفحة تقرا الرد). افتح البرنامج على ويندوز، أو استخدم Gemini بمفتاحك المجاني، أو سيرفر صوت محلي."},
  one:async function(text,o){
   var r=await window.montageNative.narrSay({text:text,lang:o.lang||"ar",speed:o.rate||1});
   if(!r||!r.ok)throw new Error((r&&r.err)||"مفيش رد من خدمة الصوت");
   /* المسار المباشر لو اترفض، الـmain بيجرّب soundoftext لوحده — بنقول للمستخدم
      عشان ميفتكرش إن الصوت طالع من نفس الخدمة اللي اختارها. */
   GENVIA=(r.via&&r.via!=="gtts")?String(r.via):"";
   return await decodeBytes(r.data);
  }},
 sot:{id:"sot",name:"soundoftext — مجاني بدون مفتاح (خدمة خارجية)",max:170,
  note:"خدمة مجانية بدون مفتاح ولا حساب، ومستقلة عن جوجل. النص بيروح لسيرفر soundoftext ويرجع ملف mp3. بتشتغل جوّه تطبيق ويندوز.",
  ready:function(){return !!(window.montageNative&&window.montageNative.narrSot)},
  why:function(){return "المتصفح بيمنع الصفحة تقرا الملف الصوتي من سيرفر الخدمة (CORS). افتح تطبيق ويندوز، أو استخدم Gemini بمفتاحك، أو سيرفر محلي."},
  one:async function(text,o){
   var r=await window.montageNative.narrSot({text:text,voice:"ar-AE"});
   if(!r||!r.ok)throw new Error((r&&r.err)||"مفيش رد من soundoftext");
   return await decodeBytes(r.data);
  }},
 gemini:{id:"gemini",name:"Gemini TTS — مفتاحك المجاني",max:1200,
  note:"أعلى جودة وأقرب للعامية المصرية، وفيه صوت Charon اللي اعتمدته للتعليق. المفتاح بيتحفظ على جهازك بس ومش بيتبعت لحد غير جوجل.",
  ready:function(){return !!String(ST.gkey||"").trim()},
  why:function(){return "المفتاح ناقص — اطلبه مجانًا من aistudio.google.com/apikey والصقه في خانة «المفتاح» واضغط حفظ. أو استخدم مسار مجاني بدون مفتاح."},
  one:async function(text,o){
   try{return await geminiOne(text,o)}
   catch(e){throw new Error(gemErr(e))}
  }},
 local:{id:"local",name:"سيرفر محلي — أوفلاين",max:400,
  note:"أي سيرفر صوت على جهازك أو شبكتك بيفهم /v1/audio/speech (Supertonic أو أي موديل محلي). مفيش نت ومفيش مفتاح.",
  ready:function(){return !!String(ST.lurl||"").trim()},
  why:function(){return "اكتب عنوان السيرفر الأول، مثال http://127.0.0.1:3901"},
  one:async function(text,o){
   var base=String(ST.lurl||"").replace(/\/+$/,"");
   var body={model:ST.lmodel||"tts",input:text,voice:o.voice||ST.lvoice||undefined,
    response_format:"wav",language:"arz",speed:o.rate||1};
   var r;
   try{r=await fetch(base+"/v1/audio/speech",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})}
   catch(e){throw new Error("مش قادر أوصل للسيرفر على "+base+" — اتأكد إنه شغال")}
   if(!r.ok){var t="";try{t=await r.text()}catch(e){}
    throw new Error("السيرفر رد "+r.status+(t?(" — "+String(t).slice(0,120)):"")+". اتأكد إنه بيدعم /v1/audio/speech وبيرجّع WAV.")}
   return await decodeBytes(await r.arrayBuffer());
  }}
};
function provOrder(){return ["gtts","sot","gemini","local"]}
function curProv(){return PROV[ST.prov]||PROV.gtts}

/* ================= التوليد ================= */
var GEN={busy:false,cache:null,last:null};
var GENVIA="";   /* لو الـmain سقّط على مسار تاني (soundoftext) بنقولها في رسالة الإدخال */
function cacheKey(text){return [ST.prov,ST.gvoice,ST.gstyle,ST.lurl,ST.lvoice,text].join("\u0001")}
async function synth(text,onStep){
 var p=curProv();
 if(!p.ready())throw new Error(p.why());
 var chunks=chunkText(text,p.max);
 if(!chunks.length)throw new Error("مفيش نص يتقرا");
 var parts=[],at=0,i;
 for(i=0;i<chunks.length;i++){
  if(onStep)onStep("بيولّد "+(i+1)+" من "+chunks.length+" …",i/chunks.length);
  var buf=await p.one(chunks[i],{voice:ST.gvoice,style:ST.gstyle,lang:ST.glang,rate:1});
  if(!buf||!buf.length)throw new Error("الصوت رجع فاضي");
  parts.push({text:chunks[i],buf:buf,at:at,dur:buf.duration});
  at+=buf.duration+GAP;
 }
 if(onStep)onStep("بيدمج "+parts.length+" جملة…",0.97);
 var whole=concatBufs(parts.map(function(x){return x.buf}),GAP);
 /* قمة الصوت: بعض الخدمات (والسيرفرات المحلية) بترجّع قمة 1.0 يعني قص عند الحد.
    بنخفّض الجهارة لـ-1.5 dB عشان الكليب ميدخلش التصدير مشوّه. */
 var pk=peakOf(whole),gain=0;
 if(pk>=0.95)gain=normalize(whole,-1.5);
 return {buf:whole,parts:parts,text:text,prov:ST.prov,dur:whole.duration,gain:gain,peak:pk};
}

/* ================= إدخال الكليب على التايم لاين ================= */
function insertAudio(res,at){
 var name="تعليق "+clock();
 try{S.media=S.media||[];S.media.push({name:name,kind:"audio",buf:res.buf,dur:res.buf.duration})}catch(e){}
 var clip=addClip({type:"audio",track:"audio",start:Math.max(0,at||0),dur:res.buf.duration,name:name,buf:res.buf,p:{vol:1}});
 try{if(typeof revealClip==="function")revealClip(clip)}catch(e){}
 return clip;
}
function sentSplit(t){
 var out=String(t||"").split(/(?<=[.!?؟۔…])\s+/).map(function(x){return x.trim()}).filter(Boolean);
 if(!out.length)out=[String(t||"").trim()].filter(Boolean);
 return out;
}
function addCaps(res,at){
 var n=0,i,j;
 for(i=0;i<res.parts.length;i++){
  var p=res.parts[i],ss=sentSplit(p.text),tot=0,off=0;
  for(j=0;j<ss.length;j++)tot+=Math.max(4,ss[j].length);
  for(j=0;j<ss.length;j++){
   var d=(j===ss.length-1)?Math.max(0.45,p.dur-off):Math.max(0.45,p.dur*Math.max(4,ss[j].length)/tot);
   var words=null;
   try{if(typeof capWords==="function")words=capWords(ss[j],d)}catch(e){}
   var c={type:"text",track:"text",text:ss[j],start:Math.max(0,at||0)+p.at+off,dur:d,
    p:{size:64,pill:"#000a",y:0.85,cm:"line",anim:"fadeUp",animD:0.22}};
   if(words&&words.length){c.words=words;c.cap=true}
   addClip(c,false);n++;off+=d;
  }
 }
 return n;
}
function duckUnder(clip,lvl){
 var a=clip.start,b=clip.start+clip.dur,n=0;
 (S.clips||[]).forEach(function(c){
  if(c===clip||c.type!=="audio")return;
  var s=c.start,e=c.start+c.dur;
  if(e<=a||s>=b)return;
  c.p=c.p||{};
  var v=(c.p.vol==null?0.5:c.p.vol);
  if(v>lvl){c.p.vol=lvl;n++}
 });
 return n;
}

/* ================= مزامنة الكابشن مع الصوت ================= */
function refit(c){
 try{
  if(typeof capWords==="function"){
   var w=capWords(c.text,c.dur);
   if(w&&w.length){c.words=w;c.cap=true;c.p=c.p||{};if(!c.p.cm)c.p.cm="line"}
  }
 }catch(e){}
}
function syncCaps(){
 var clips=S.clips||[],sel=null,i;
 for(i=0;i<clips.length;i++)if(String(clips[i].id)===String(S.sel))sel=clips[i];
 var aud=(sel&&sel.type==="audio")?sel:null;
 if(!aud){for(i=0;i<clips.length;i++){var c=clips[i];
  if(c.type==="audio"&&S.t>=c.start-1e-6&&S.t<c.start+c.dur){if(!aud||c.dur<aud.dur)aud=c}}}
 if(!aud)return {ok:false,msg:"اختار كليب صوت الأول، أو حط المؤشر فوق كليب صوت"};
 var texts=[];
 for(i=0;i<clips.length;i++){var t=clips[i];
  if(t.type!=="text")continue;
  if(t.start<aud.start+aud.dur-1e-3&&t.start+t.dur>aud.start+1e-3)texts.push(t)}
 if(!texts.length)return {ok:false,msg:"مفيش كابشن متداخل مع الكليب ده"};
 texts.sort(function(a,b){return a.start-b.start});
 try{if(typeof snap==="function")snap()}catch(e){}
 if(texts.length===1){
  texts[0].start=aud.start;texts[0].dur=aud.dur;refit(texts[0]);
 }else{
  var t0=texts[0].start,end=texts[texts.length-1].start+texts[texts.length-1].dur;
  var span=Math.max(0.001,end-t0),k=aud.dur/span;
  texts.forEach(function(c){c.start=aud.start+(c.start-t0)*k;c.dur=Math.max(0.4,c.dur*k);refit(c)});
 }
 try{buildTL();insp();req()}catch(e){}
 return {ok:true,msg:"اتزامن "+texts.length+" كابشن مع الصوت ("+nf(aud.dur,1)+"ث)",n:texts.length};
}

/* ================= التسجيل المباشر من المايك ================= */
var R={on:false,stream:null,mr:null,chunks:[],t0:0,start:0,an:null,raf:0,played:false,levels:[],mime:"",node:null,
 endAt:0,cancel:false,scene:"",rev:null,retryCtx:null};
/* المشهد اللي التعليق هيتسجل عليه: الكليب المحدد، وإلا الكليب اللي تحت المؤشر */
function sceneTarget(){
 var c=null,k;
 try{if(S.sel!=null&&typeof clipById==="function")c=clipById(S.sel)}catch(e){}
 if(!c||c.type==="audio"){
  c=null;
  try{var t=+S.t||0,list=S.clips||[];
   for(k=0;k<list.length;k++){var x=list[k];if(!x||x.type==="audio")continue;
    if(t>=x.start-.001&&t<=x.start+(x.dur||0)+.001){c=x;break}}
  }catch(e){}
 }
 if(!c)return null;
 return {clip:c,start:Math.max(0,+c.start||0),end:Math.max(0,(+c.start||0)+(+c.dur||0)),name:c.name||"مشهد"};
}
function sceneLabel(){
 var t=sceneTarget();
 if(!t)return "مفيش مشهد محدد — حدد كليب في التايم لاين أو حط المؤشر عليه";
 return t.name+" · "+tfmt(t.start)+" → "+tfmt(t.end)+" ("+nf(t.end-t.start,1)+"ث)";
}
function stopStream(){
 try{if(R.node)R.node.disconnect()}catch(e){}
 try{if(R.stream)R.stream.getTracks().forEach(function(t){t.stop()})}catch(e){}
 R.stream=null;R.node=null;R.an=null;
}
async function micList(){
 try{var ds=await navigator.mediaDevices.enumerateDevices();
  return ds.filter(function(d){return d.kind==="audioinput"})}catch(e){return []}
}
async function paintMics(){
 var s=$("#nrMic");if(!s)return;
 var list=await micList(),h='<option value="">المايك الافتراضي</option>',i;
 for(i=0;i<list.length;i++){
  var d=list[i],lbl=d.label||("مايك "+(i+1));
  h+='<option value="'+esc(d.deviceId)+'"'+(d.deviceId===ST.mic?" selected":"")+'>'+esc(lbl)+'</option>';
 }
 s.innerHTML=h;
}
function paintGo(on){
 var b=$("#nrGo");if(!b)return;
 b.textContent=on?"■ وقّف التسجيل":"● ابدأ التسجيل";
 b.classList.toggle("on",!!on);
}
function paintMeter(db,pk){
 var bar=$("#nrLvl"),tx=$("#nrDb");
 var pct=Math.max(0,Math.min(100,(db+60)/60*100));
 var col=(db>-2?"#e0564a":(db>-10?"#e6b23c":"#3ecf8e"));
 if(bar){
  bar.style.width=pct.toFixed(1)+"%";
  bar.style.background=(db>-2?"#e0564a":(db>-10?"#e6b23c":"var(--ac,#3ecf8e)"));
 }
 if(tx)tx.textContent=(db<=-59.5?"-∞":nf(db,0))+" dB";
 /* نفس المؤشر في الشريط العائم (اللي بيبان وقت التسجيل والمشروع شغال) */
 var fb=$("#nrFLvl");
 if(fb){fb.style.width=pct.toFixed(1)+"%";fb.style.background=col}
 var fd=$("#nrFDb");
 if(fd)fd.textContent=(db<=-59.5?"-∞":nf(db,0))+" dB";
}
function paintWave(){
 var cv=$("#nrWave");if(!cv)return;
 var g=cv.getContext("2d"),W=cv.width,H=cv.height;
 g.clearRect(0,0,W,H);
 g.fillStyle="#0f1114";g.fillRect(0,0,W,H);
 var lv=R.levels,n=lv.length;if(!n)return;
 var bw=W/240,mid=H/2;
 g.fillStyle="#3ecf8e";
 for(var i=0;i<n;i++){
  var v=Math.min(1,lv[i]*1.6),h=Math.max(1,v*(H-6));
  g.fillRect(i*bw,mid-h/2,Math.max(1,bw-0.6),h);
 }
 g.strokeStyle="#ffffff18";g.beginPath();g.moveTo(0,mid);g.lineTo(W,mid);g.stroke();
}
function meterLoop(){
 if(!R.on||!R.an)return;
 var an=R.an,buf=new Float32Array(an.fftSize);
 function frame(){
  if(!R.on){return}
  try{an.getFloatTimeDomainData(buf)}catch(e){}
  var sum=0,pk=0,i;
  for(i=0;i<buf.length;i++){var v=buf[i];sum+=v*v;var av=v<0?-v:v;if(av>pk)pk=av}
  var rms=Math.sqrt(sum/buf.length),db=20*Math.log10(Math.max(1e-6,rms));
  R.levels.push(pk);if(R.levels.length>240)R.levels.shift();
  paintMeter(db,pk);paintWave();
  var secs=(performance.now()-R.t0)/1000;
  var tt=$("#nrTimer");if(tt)tt.textContent=tfmt(secs);
  var ft=$("#nrFTimer");if(ft)ft.textContent=tfmt(secs);
  /* تسجيل مربوط بمشهد: بيقف لوحده عند آخر المشهد */
  if(R.endAt>0){
   var cur=R.start+secs;
   try{if(S.playing&&+S.t>0)cur=+S.t}catch(e){}
   if(cur>=R.endAt-0.02){stopRec();return}
  }
  R.raf=requestAnimationFrame(frame);
 }
 frame();
}
function msg(t,where){
 var m=$(where||"#nrMsg");if(m)m.textContent=t||"";
}
/* ================= العدّاد ٣-٢-١ =================
   عدّاد حقيقي على المعاينة نفسها (مش رسالة في اللوحة): ٣ → ٢ → ١، وبعده
   التسجيل بيبدأ والمشروع بيلعب. العدّاد بيقعد على مستطيل المعاينة بالظبط،
   واللوحة بتختفي في الوقت ده عشان المستخدم يشوف الفريم اللي هيتكلم عليه. */
var CDT=null;
function cdUI(){
 if(CDT&&CDT.parentNode)return CDT;
 CDT=el("div");CDT.id="nrCd";
 CDT.innerHTML='<div id="nrCdBox"><div id="nrCdNum">3</div>'
  +'<div id="nrCdSub">استعد…</div><button id="nrCdX" type="button">✕ إلغاء</button></div>';
 document.body.appendChild(CDT);
 var x=CDT.querySelector("#nrCdX");
 if(x)x.onclick=function(e){e.preventDefault();R.cdCancel=true};
 return CDT;
}
function cdPlace(){
 var pv=document.getElementById("cv")||document.getElementById("prev");
 if(!pv||!pv.getBoundingClientRect)return;
 var r=pv.getBoundingClientRect();
 if(!r.width||!r.height)return;
 var b=cdUI();
 b.style.left=Math.round(r.left)+"px";b.style.top=Math.round(r.top)+"px";
 b.style.width=Math.round(r.width)+"px";b.style.height=Math.round(r.height)+"px";
}
function countdown(n){
 return new Promise(function(res){
  var box=cdUI(),num=box.querySelector("#nrCdNum"),sub=box.querySelector("#nrCdSub");
  R.cdCancel=false;R.cdOn=true;
  cdPlace();
  box.classList.add("on");
  if(OV)OV.classList.add("nrCd");
  function end(ok){
   box.classList.remove("on");
   R.cdOn=false;
   if(OV)OV.classList.remove("nrCd");
   res(ok);
  }
  function step(k){
   if(R.cdCancel)return end(false);
   if(k<=0){if(sub)sub.textContent="سجّل!";return setTimeout(function(){end(true)},260)}
   if(num){
    num.textContent=k;
    num.classList.remove("nrCdTick");void num.offsetWidth;num.classList.add("nrCdTick");
   }
   if(sub)sub.textContent=(k===1?"سجّل دلوقتي…":"استعد… اتكلم بعد العدّ");
   setTimeout(function(){step(k-1)},1000);
  }
  step(n);
 });
}

async function startRec(){
 if(R.on)return;
 var miss=ensureGlobals();
 if(miss.length)return msg("المحرر مش جاهز لسه ("+miss.join("، ")+")");
 var tgt=null;
 if(ST.where==="scene"){
  tgt=sceneTarget();
  if(!tgt)return msg("مفيش مشهد محدد — حدد كليب في التايم لاين أو حط المؤشر عليه الأول");
 }
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return msg("المتصفح ده مش بيدعم المايك");
 try{
  msg("بيطلب إذن المايك…");
  var cons={audio:{echoCancellation:!!ST.ec,noiseSuppression:!!ST.ns,autoGainControl:!!ST.agc}};
  if(ST.mic)cons.audio.deviceId={exact:ST.mic};
  var stream=await navigator.mediaDevices.getUserMedia(cons);
  R.stream=stream;
  var a=ctx();
  if(a&&a.state==="suspended"){try{await a.resume()}catch(e){}}
  var src=a.createMediaStreamSource(stream),an=a.createAnalyser();
  an.fftSize=1024;an.smoothingTimeConstant=0.6;
  src.connect(an);R.node=src;R.an=an;R.levels=[];
  paintMics();
  var mime="",cands=["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"];
  for(var i=0;i<cands.length;i++){
   try{if(window.MediaRecorder&&MediaRecorder.isTypeSupported(cands[i])){mime=cands[i];break}}catch(e){}
  }
  R.chunks=[];R.mime=mime||"audio/webm";
  R.mr=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
  R.mr.ondataavailable=function(e){if(e.data&&e.data.size)R.chunks.push(e.data)};
  R.mr.onstop=finishRec;
  var rc=R.retryCtx;
  R.start=tgt?tgt.start:(rc?rc.start:Math.max(0,S.t||0));
  R.endAt=tgt?tgt.end:(rc?rc.endAt:0);
  R.scene=tgt?tgt.name:(rc?rc.scene:"");
  R.retryCtx=null;
  R.cancel=false;
  /* بنوقف على نقطة البداية قبل العدّ: الفريم اللي هتتكلم عليه باين من أول لحظة،
     والمؤشر بيرجع لنفس المكان اللي التسجيل هينزل عليه بالظبط. */
  try{seek(R.start)}catch(e){try{S.t=R.start}catch(e2){}}
  var cd=+ST.cd||0;
  if(cd>0){
   var okCd=await countdown(cd);
   if(!okCd){stopStream();paintGo(false);msg("اتلغى قبل ما يبدأ — مفيش تسجيل ومفيش كليب");return}
  }
  R.t0=performance.now();
  R.mr.start(250);
  R.on=true;paintGo(true);
  if(OV)OV.classList.add("nrRec");            /* لوحة مصغّرة: المعاينة تفضل باينة */
  var fa=$("#nrFAt");
  if(fa)fa.textContent=tgt?("على "+tgt.name+" · "+tfmt(tgt.start)+"→"+tfmt(tgt.end)):"";
  if(ST.play){try{if(typeof play==="function"){play();R.played=true}}catch(e){}}
  msg(tgt?("بيسجّل على المشهد «"+tgt.name+"» — بيقف لوحده عند "+tfmt(tgt.end)):"بيسجّل… اتكلم عادي. المؤشر بيتحرك لو «شغّل المشروع» مفعّل.");
  meterLoop();
 }catch(e){
  var m=String((e&&e.message)||e);
  var t=/NotAllowed|Permission|denied/i.test(m)?"إذن المايك مرفوض. اسمح للموقع/البرنامج بالمايك من إعدادات النظام.":m;
  if(/NotFound|Requested device/i.test(m))t="مفيش مايك بالاسم ده — اختار مايك تاني من القائمة.";
  if(/NotReadable|TrackStart/i.test(m))t="المايك مشغول في برنامج تاني — اقفله وجرب.";
  msg("مش قادر أبدأ: "+t);
  stopStream();
 }
}
function stopRec(){
 if(!R.on)return;
 R.on=false;
 try{cancelAnimationFrame(R.raf)}catch(e){}
 try{if(R.mr&&R.mr.state!=="inactive")R.mr.stop()}catch(e){}
 if(R.played){try{if(typeof pause==="function")pause()}catch(e){}R.played=false}
 if(OV)OV.classList.remove("nrRec");
 paintGo(false);
 msg("بيجهّز الكليب…");
}
/* إلغاء: نفس إيقاف التسجيل بس من غير ما يدخل كليب على التايم لاين */
function cancelRec(){
 if(!R.on){try{if(OV)OV.classList.remove("nrRec")}catch(e){}return}
 R.cancel=true;
 stopRec();
 msg("بيتم إلغاء التسجيل…");
}
async function finishRec(){
 try{
  var blob=new Blob(R.chunks,{type:R.mime||"audio/webm"});
  R.chunks=[];
  stopStream();
  if(R.cancel){                                    /* إلغاء: مفيش كليب */
   R.cancel=false;R.endAt=0;R.scene="";
   paintMeter(-100,0);
   try{if(OV)OV.classList.remove("nrRec")}catch(e){}
   msg("اتلغى التسجيل — مفيش كليب على التايم لاين");
   say("اتلغى التسجيل");
   return;
  }
  if(!blob.size)throw new Error("مفيش صوت اتسجّل — اتأكد إن المايك شغال");
  var buf=await decodeBytes(await blob.arrayBuffer());
  if(!buf||!buf.duration||buf.duration<0.15)throw new Error("التسجيل قصير جدًا");
  var g=ST.norm?normalize(buf,-3):0;
  var ctxR={start:R.start,endAt:R.endAt,scene:R.scene,gain:g};
  R.endAt=0;R.scene="";
  paintMeter(-100,0);
  /* الكليب بينزل على مسار الصوت على طول عند مكان المؤشر — زي كمتازيا.
     «راجع قبل ما ينزل» اختياري (مقفول افتراضيًا) للي عايز يسمع الأول. */
  if(ST.review)openReview(buf,ctxR,blob);
  else commitDirect(buf,ctxR);
 }catch(e){
  msg("فشل: "+String((e&&e.message)||e));
  R.endAt=0;R.scene="";
  try{if(OV)OV.classList.remove("nrRec")}catch(_){}
 }
}

/* ================= مراجعة التسجيل قبل الاستخدام ================= */
var REV=null,revUrl="",revTimer=0,revBuf=null,revCtx=null;
var REV_MAX_MS=5*60*1000;   /* سقف: لو المودال فتح ونسي، القطعة بتتحرر من الذاكرة بعد 5 دقايق */

function revFree(){
 try{clearTimeout(revTimer)}catch(e){}
 revTimer=0;
 if(revUrl){try{URL.revokeObjectURL(revUrl)}catch(e){}revUrl=""}
 revBuf=null;revCtx=null;
}
function revHide(){ if(REV)REV.style.display="none"; }

function revUI(){
 if(REV)return REV;
 if(!document.getElementById("nrRevCss")){
  var st=el("style");st.id="nrRevCss";
  st.textContent=
   "#nrRev{position:fixed;inset:0;z-index:1300;background:#000b;display:none;align-items:center;justify-content:center;padding:16px;direction:rtl}"
  +"#nrRevBox{width:min(560px,100%);background:#1d2024;border:1px solid #333940;border-radius:16px;padding:14px 16px;color:#e9ecef;font-size:13px}"
  +"#nrRevH{display:flex;align-items:center;gap:10px;margin-bottom:6px}"
  +"#nrRevH b{font-size:15px}"
  +"#nrRevDur{margin-inline-start:auto;font:700 13px ui-monospace,monospace;color:#9aa2ac}"
  +"#nrRevWave{width:100%;height:80px;border-radius:10px;border:1px solid #333940;display:block}"
  +"#nrRevAt{color:#9aa2ac;font-size:12px;margin:8px 0 2px;line-height:1.6}"
  +"#nrRevBtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}"
  +"#nrRevBtns button{border-radius:10px;padding:9px 14px;font:700 13px Cairo,sans-serif;cursor:pointer;background:#262a2f;border:1px solid #333940;color:#e9ecef}"
  +"#nrRevCommit{background:#3ecf8e!important;border-color:#3ecf8e!important;color:#062018!important}"
  +"#nrRevHint{color:#9aa2ac;font-size:11.5px;margin-top:8px}";
  document.head.appendChild(st);
 }
 REV=el("div");REV.id="nrRev";
 REV.innerHTML='<div id="nrRevBox">'
  +'<div id="nrRevH"><b>🎧 راجع التسجيل</b><span id="nrRevDur"></span></div>'
  +'<canvas id="nrRevWave" width="1040" height="160"></canvas>'
  +'<audio id="nrRevAudio" controls preload="auto" style="width:100%;margin:10px 0 2px"></audio>'
  +'<div id="nrRevAt"></div>'
  +'<div id="nrRevBtns"><button id="nrRevCommit">حطّها على التايم لاين</button><button id="nrRevRetry">سجّل تاني</button><button id="nrRevCancel">إلغاء</button></div>'
  +'<div id="nrRevHint">مفيش حاجة بتتحط على التايم لاين غير لما تدوس «حطّها على التايم لاين» · Esc = إلغاء</div>'
  +'</div>';
 document.body.appendChild(REV);
 REV.querySelector("#nrRevCommit").onclick=commitReview;
 REV.querySelector("#nrRevRetry").onclick=retryReview;
 REV.querySelector("#nrRevCancel").onclick=cancelReview;
 return REV;
}

function revWave(buf){
 var cv=REV.querySelector("#nrRevWave");if(!cv||!buf)return;
 var w=cv.width,h=cv.height,g=cv.getContext("2d");
 g.fillStyle="#0f1114";g.fillRect(0,0,w,h);
 var d=buf.getChannelData(0),step=Math.max(1,Math.floor(d.length/w)),mid=h/2;
 g.fillStyle="#3ecf8e";
 for(var x=0;x<w;x++){
  var pk=0;
  for(var i=0;i<step;i++){var v=d[x*step+i];if(v===undefined)break;var a=v<0?-v:v;if(a>pk)pk=a}
  var bh=Math.max(1,pk*mid*.95);
  g.fillRect(x,mid-bh,1,bh*2);
 }
}

function openReview(buf,ctxR,blob){
 revFree();
 revBuf=buf;revCtx=ctxR;
 revUI();
 var dur=buf?buf.duration:0;
 var at=$("#nrRevAt");
 if(at){
  var sc=ctxR.scene?(" · المشهد «"+ctxR.scene+"»"):"";
  var g=ctxR.gain?(" · الجهارة اتظبطت \u200E"+nf(20*Math.log10(ctxR.gain),1)+" dB\u200E"):"";
  at.textContent="هيتحط على مسار الصوت عند "+tfmt(ctxR.start)+sc+g;
 }
 var d=$("#nrRevDur");if(d)d.textContent=tfmt(dur);
 try{
  if(blob&&blob.size){revUrl=URL.createObjectURL(blob);var au=$("#nrRevAudio");if(au){au.src=revUrl;try{au.load()}catch(e){}}}
 }catch(e){}
 revWave(buf);
 REV.style.display="flex";
 msg("سجّلت "+nf(dur,1)+" ثانية — اسمعها وقرر.");
 revTimer=setTimeout(function(){
  if(!revBuf)return;
  revFree();revHide();
  msg("المراجعة فضلت مفتوحة 5 دقايق — التسجيل اتمسح من الذاكرة ومحدش اتحط على التايم لاين.");
 },REV_MAX_MS);
}

/* الإدخال المباشر: الكليب على التايم لاين من غير أي خطوة زيادة */
function commitDirect(buf,ctxR){
 var name="تعليق "+clock(),clip=null;
 try{S.media=S.media||[];S.media.push({name:name,kind:"audio",buf:buf,dur:buf.duration})}catch(e){}
 clip=addClip({type:"audio",track:"audio",start:ctxR.start,dur:buf.duration,name:name,buf:buf,p:{vol:1}});
 try{if(clip&&clip.id!=null)S.sel=clip.id}catch(e){}
 try{if(typeof revealClip==="function")revealClip(clip)}catch(e){}
 try{buildTL();insp();req()}catch(e){}
 var sc=ctxR.scene?(" على المشهد «"+ctxR.scene+"»"):"";
 var extra=ctxR.gain?(" · ظبطنا الجهارة "+nf(20*Math.log10(ctxR.gain),1)+" dB"):"";
 msg("تم ✓ "+nf(buf.duration,1)+" ثانية على مسار الصوت عند "+tfmt(ctxR.start)+sc+extra+" — Ctrl+Z للتراجع");
 say("التعليق نزل على التايم لاين ("+nf(buf.duration,1)+"ث)");
 return clip;
}

function commitReview(){
 if(!revBuf||!revCtx)return;
 var buf=revBuf,ctxR=revCtx,name="تعليق "+clock(),clip=null;
 try{S.media=S.media||[];S.media.push({name:name,kind:"audio",buf:buf,dur:buf.duration})}catch(e){}
 clip=addClip({type:"audio",track:"audio",start:ctxR.start,dur:buf.duration,name:name,buf:buf,p:{vol:1}});
 try{if(typeof revealClip==="function")revealClip(clip)}catch(e){}
 try{buildTL();insp();req()}catch(e){}
 var extra=ctxR.gain?(" — الجهارة اتظبطت "+nf(20*Math.log10(ctxR.gain),1)+" dB"):"";
 var sc=ctxR.scene?(" على المشهد «"+ctxR.scene+"»"):"";
 msg("تم ✓ "+nf(buf.duration,1)+" ثانية على مسار الصوت عند "+tfmt(ctxR.start)+sc+extra);
 say("التعليق دخل التايم لاين ("+nf(buf.duration,1)+"ث)");
 revFree();revHide();
}

function retryReview(){
 if(!revCtx)return;
 var c=revCtx;
 revFree();revHide();
 R.retryCtx={start:c.start,endAt:c.endAt,scene:c.scene};
 msg("بنسجّل تاني على نفس النقطة ("+tfmt(c.start)+")…");
 try{startRec()}catch(e){msg("مش قادر أبدأ: "+String((e&&e.message)||e))}
}

function cancelReview(){
 revFree();revHide();
 msg("اتلغى التسجيل — مفيش كليب على التايم لاين");
 say("اتلغى التسجيل");
}

/* ================= الواجهة ================= */
var OV=null;
function css(){
 if($("#nrCss"))return;
 var s=el("style");s.id="nrCss";
 s.textContent=[
 "#nrOv{position:fixed;inset:0;z-index:1200;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl}",
 "#nrOv.nrHide{display:none}",
 "#nrBox{width:min(760px,100%);max-height:calc(100dvh - 32px);overflow:auto;background:var(--p1,#1d2024);border:1px solid var(--ln,#333940);border-radius:16px;box-shadow:0 26px 80px #000c;color:var(--tx,#e9ecef);font:13px/1.7 Cairo,Tajawal,system-ui,sans-serif;box-sizing:border-box}",
 "#nrBox *{box-sizing:border-box}",
 "#nrHead{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--ln,#333940);position:sticky;top:0;background:var(--p1,#1d2024);z-index:2}",
 "#nrHead b{font-size:15px}#nrHead .nrSp{flex:1}",
 "#nrX{width:30px;height:30px;border-radius:9px;background:var(--p2,#262a2f);border:1px solid var(--ln,#333940);color:var(--tx);cursor:pointer;font-size:15px;line-height:1}",
 "#nrSeg{display:flex;gap:6px;padding:10px 16px 0}",
 "#nrSeg button{flex:1;padding:8px 10px;border-radius:10px;background:var(--p2,#262a2f);border:1px solid var(--ln,#333940);color:var(--mu,#9aa2ac);cursor:pointer;font-weight:700}",
 "#nrSeg button.on{background:var(--ac,#3ecf8e);border-color:var(--ac,#3ecf8e);color:#062018}",
 ".nrSec{padding:12px 16px 16px;display:block}.nrSec.nrOff{display:none}",
 ".nrRow{display:flex;align-items:center;gap:8px;margin:8px 0;flex-wrap:wrap}",
 ".nrRow>label{min-width:96px;color:var(--mu,#9aa2ac);font-size:12px}",
 ".nrRow select,.nrRow input[type=text],.nrRow input[type=password]{background:var(--p2,#262a2f);border:1px solid var(--ln,#333940);color:var(--tx,#e9ecef);border-radius:9px;padding:6px 8px;font:inherit;min-width:0;flex:1}",
 ".nrRow button{background:var(--p2,#262a2f);border:1px solid var(--ln,#333940);color:var(--tx,#e9ecef);border-radius:9px;padding:7px 12px;cursor:pointer;font:inherit;font-weight:700}",
 ".nrRow button:hover{border-color:var(--ac,#3ecf8e)}",
 "button.nrPri{background:var(--ac,#3ecf8e);border-color:var(--ac,#3ecf8e);color:#062018}",
 "button.nrPri:hover{filter:brightness(1.06)}",
 "button.nrPri.on{background:#e0564a;border-color:#e0564a;color:#fff}",
 "#nrGo{min-width:170px}",
 ".nrChk{display:flex;gap:16px;flex-wrap:wrap;margin:6px 0}",
 ".nrChk label{display:flex;align-items:center;gap:6px;color:var(--mu,#9aa2ac);font-size:12px;cursor:pointer}",
 "#nrMeter{height:12px;border-radius:99px;background:#0f1114;border:1px solid var(--ln,#333940);overflow:hidden;flex:1;min-width:180px}",
 "#nrLvl{display:block;height:100%;width:0;background:var(--ac,#3ecf8e);transition:width .06s linear}",
 "#nrWave{width:100%;height:64px;border-radius:10px;border:1px solid var(--ln,#333940);display:block;margin:8px 0}",
 "#nrTimer{font:700 15px ui-monospace,monospace;color:var(--tx,#e9ecef);min-width:76px;text-align:center}",
 ".nrMsg{min-height:20px;color:var(--mu,#9aa2ac);font-size:12px;white-space:pre-wrap;margin-top:6px}",
 ".nrNote{font-size:11.5px;color:var(--mu,#9aa2ac);background:#ffffff08;border:1px solid var(--ln,#333940);border-radius:9px;padding:7px 10px;margin:6px 0;line-height:1.6}",
 ".nrNote.bad{color:#ffb4a8;border-color:#e0564a66}",
 "#nrTxt{width:100%;min-height:96px;resize:vertical;background:var(--p2,#262a2f);border:1px solid var(--ln,#333940);color:var(--tx,#e9ecef);border-radius:10px;padding:8px;font:inherit}",
 ".nrHr{height:1px;background:var(--ln,#333940);margin:12px 0}",
 ".nrHd{font-size:12px;font-weight:800;color:var(--tx,#e9ecef);margin:2px 0 4px}",
 "#nrSyncRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
/* الشريط العائم وقت التسجيل: اللوحة بتتصغّر عشان المعاينة تفضل باينة والمستخدم يتكلم على الصورة */
"#nrCd{position:fixed;z-index:1250;display:none;align-items:center;justify-content:center;direction:rtl;pointer-events:none}",
"#nrCd.on{display:flex}",
"#nrCdBox{display:flex;flex-direction:column;align-items:center;gap:12px;pointer-events:auto}",
"#nrCdNum{position:relative;font:900 132px/1 Cairo,Tajawal,system-ui,sans-serif;color:#fff;letter-spacing:-3px;text-shadow:0 12px 48px #000e,0 0 3px #000}",
"#nrCdNum.nrCdTick{animation:nrCdPop .92s cubic-bezier(.2,.8,.2,1) both}",
"@keyframes nrCdPop{0%{transform:scale(1.6);opacity:0}20%{transform:scale(1);opacity:1}100%{transform:scale(.88);opacity:.6}}",
"#nrCdSub{font:700 14px Cairo,sans-serif;color:#e9ecef;background:#14171bee;border:1px solid #3a4149;border-radius:99px;padding:6px 16px}",
"#nrCdX{background:#262a2f;border:1px solid #3a4149;color:#e9ecef;border-radius:10px;padding:7px 14px;cursor:pointer;font:700 13px Cairo,sans-serif}",
"#nrOv.nrCd{background:transparent;pointer-events:none}",
"#nrOv.nrCd #nrBox{display:none}",
"#nrFloat{display:none}",
"#nrOv.nrRec{background:transparent;pointer-events:none;align-items:flex-end;justify-content:center;padding:0 0 16px}",
"#nrOv.nrRec #nrBox{display:none}",
"#nrOv.nrRec #nrFloat{display:flex;pointer-events:auto;align-items:center;gap:10px;background:#14171bee;border:1px solid #3a4149;border-radius:14px;padding:8px 12px;box-shadow:0 12px 34px #000b;color:#e9ecef;font:13px/1.4 Cairo,Tajawal,system-ui,sans-serif;direction:rtl;max-width:min(720px,96vw);flex-wrap:wrap;justify-content:center}",
"#nrFloat .nrFDot{width:10px;height:10px;border-radius:50%;background:#e0564a;animation:nrBlink 1.1s infinite}",
"@keyframes nrBlink{50%{opacity:.25}}",
"#nrFTimer{font:700 15px ui-monospace,monospace;min-width:68px;text-align:center}",
"#nrFMeter{width:150px;height:10px;border-radius:99px;background:#0f1114;border:1px solid #333940;overflow:hidden}",
"#nrFLvl{display:block;height:100%;width:0;background:#3ecf8e;transition:width .06s linear}",
"#nrFDb{font:700 11.5px ui-monospace,monospace;color:#9aa2ac;min-width:56px;text-align:center}",
"#nrFAt{font-size:11.5px;color:#9aa2ac}",
"#nrFStop,#nrFCancel{background:#262a2f;border:1px solid #333940;color:#e9ecef;border-radius:9px;padding:6px 12px;cursor:pointer;font:inherit;font-weight:700}",
"#nrFStop{background:#e0564a;border-color:#e0564a;color:#fff}",
"#nrFStop:hover{filter:brightness(1.06)}#nrFCancel:hover{border-color:#e0564a}",
 ".nrTag{font:700 10.5px Cairo,sans-serif;border-radius:6px;padding:2px 6px;background:#ffffff12;color:var(--mu,#9aa2ac)}"
 ].join("");
 document.head.appendChild(s);
}
var GVOICES=[["Charon","Informative"],["Zephyr","Bright"],["Puck","Upbeat"],["Kore","Firm"],["Fenrir","Excitable"],["Leda","Youthful"],["Orus","Firm"],["Aoede","Breezy"],["Callirrhoe","Easy-going"],["Autonoe","Bright"],["Enceladus","Breathy"],["Iapetus","Clear"],["Umbriel","Easy-going"],["Algieba","Smooth"],["Despina","Smooth"],["Erinome","Clear"],["Algenib","Gravelly"],["Rasalgethi","Informative"],["Laomedeia","Upbeat"],["Achernar","Soft"],["Alnilam","Firm"],["Schedar","Even"],["Gacrux","Mature"],["Pulcherrima","Forward"],["Achird","Friendly"],["Zubenelgenubi","Casual"],["Vindemiatrix","Gentle"],["Sadachbia","Lively"],["Sadaltager","Knowledgeable"],["Sulafat","Warm"]];
function voiceOptions(){
 var list=(window.GV&&window.GV.length?window.GV:GVOICES),h="",i;
 for(i=0;i<list.length;i++){
  var v=list[i];
  h+='<option value="'+esc(v[0])+'"'+(v[0]===ST.gvoice?" selected":"")+'>'+esc(v[0])+" — "+esc(v[1])+"</option>";
 }
 return h;
}
function buildUI(){
 css();
 OV=el("div");OV.id="nrOv";OV.className="nrHide";
 OV.innerHTML=
 '<div id="nrBox">'
 +'<div id="nrHead"><b>🎙 التعليق الصوتي</b><span class="nrTag" id="nrAt"></span><span class="nrSp"></span><button id="nrX" title="قفل (Esc)">✕</button></div>'
 +'<div id="nrSeg"><button data-m="rec" class="on">تسجيل من المايك</button><button data-m="gen">توليد من نص</button></div>'

 +'<div class="nrSec" id="nrRec">'
 +'<div class="nrRow"><label>المايك</label><select id="nrMic"></select><button id="nrMicR">تحديث</button></div>'
 +'<div class="nrChk">'
 +'<label><input type="checkbox" id="nrNS"'+(ST.ns?" checked":"")+'> تقليل الضوضاء</label>'
 +'<label><input type="checkbox" id="nrEC"'+(ST.ec?" checked":"")+'> إلغاء الصدى</label>'
 +'<label><input type="checkbox" id="nrAG"'+(ST.agc?" checked":"")+'> تحكم تلقائي</label>'
 +'<label><input type="checkbox" id="nrNorm"'+(ST.norm?" checked":"")+'> ظبط الجهارة</label>'
 +'<label><input type="checkbox" id="nrRev"'+(ST.review?" checked":"")+'> راجع قبل ما ينزل</label>'
 +'</div>'
 +'<div class="nrRow"><label>قبل التسجيل</label>'
 +'<select id="nrCD"><option value="0"'+(+ST.cd===0?" selected":"")+'>من غير عدّ</option><option value="3"'+(+ST.cd===3?" selected":"")+'>3 ثواني</option><option value="5"'+(+ST.cd===5?" selected":"")+'>5 ثواني</option></select>'
 +'<label style="min-width:auto"><input type="checkbox" id="nrPlay"'+(ST.play?" checked":"")+'> شغّل المشروع وأنا بسجّل</label></div>'
 +'<div class="nrRow"><label>مكان التسجيل</label>'
+'<select id="nrWhere"><option value="cursor"'+(ST.where!=="scene"?" selected":"")+'>عند مكان المؤشر</option><option value="scene"'+(ST.where==="scene"?" selected":"")+'>على المشهد المحدد</option></select></div>'
+'<div class="nrNote" id="nrSceneInfo" style="margin:2px 0 6px"></div>'
+'<div class="nrRow"><label>المستوى</label><div id="nrMeter"><i id="nrLvl"></i></div><b id="nrDb" dir="ltr" style="min-width:64px;text-align:center">-∞ dB</b></div>'
 +'<canvas id="nrWave" width="720" height="64"></canvas>'
 +'<div class="nrRow"><button id="nrGo" class="nrPri">● ابدأ التسجيل</button><span id="nrTimer">00:00.0</span>'
 +'<span style="color:var(--mu,#9aa2ac);font-size:11.5px">بيتحط على مسار الصوت عند مكان المؤشر</span></div>'
 +'<div class="nrMsg" id="nrMsg"></div>'
 +'</div>'

 +'<div class="nrSec nrOff" id="nrGen">'
 +'<div class="nrRow"><label>الخدمة</label><select id="nrProv"></select></div>'
 +'<div class="nrNote" id="nrNote"></div>'
 +'<div class="nrRow" id="nrGemRow" style="display:none"><label>الصوت</label><select id="nrVoice"></select></div>'
 +'<div class="nrRow" id="nrStyleRow" style="display:none"><label>الأسلوب</label><input type="text" id="nrStyle"></div>'
 +'<div class="nrRow" id="nrKeyRow" style="display:none"><label>المفتاح</label><input type="password" id="nrKey" placeholder="الصق مفتاح Gemini هنا">'
 +'<button id="nrKeyS">حفظ</button><button id="nrKeyT">اختبار المفتاح</button><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:#7fd8b0;font-size:12px">اطلب مفتاح مجاني</a></div>'
 +'<div class="nrRow" id="nrLocRow" style="display:none"><label>عنوان السيرفر</label><input type="text" id="nrUrl"><label style="min-width:auto">الصوت</label><input type="text" id="nrLv" style="max-width:110px"><button id="nrTest">اختبار</button><button id="nrBoot">شغّل الخدمة المدمجة</button></div>'
 +'<div class="nrRow" id="nrGtRow" style="display:none"><label>اللغة</label><select id="nrLang"><option value="ar">عربي</option><option value="en">English</option></select></div>'
 +'<div class="nrHd">النص</div>'
 +'<textarea id="nrTxt" placeholder="اكتب أو الصق التعليق بالعامية المصرية. بيتقسّم تلقائي عند نهاية كل جملة، وكل جملة بتاخد توقيتها الحقيقي."></textarea>'
 +'<div class="nrChk"><label><input type="checkbox" id="nrCap"'+(ST.cap?" checked":"")+'> كابشن متزامن مع الصوت (جملة جملة)</label>'
 +'<label><input type="checkbox" id="nrDuck"'+(ST.duck?" checked":"")+'> وطّي الصوت اللي تحته</label></div>'
 +'<div class="nrRow"><button id="nrPrev">سماع</button><button id="nrIns" class="nrPri">ولّد وحط على التايم لاين</button></div>'
 +'<div class="nrMsg" id="nrGMsg"></div>'
 +'</div>'

 +'<div class="nrHr"></div>'
 +'<div id="nrSyncRow"><b class="nrHd" style="margin:0">مزامنة</b>'
 +'<button id="nrSync">زامن الكابشن مع الصوت المحدد</button>'
 +'<span style="color:var(--mu,#9aa2ac);font-size:11.5px">اختار كليب الصوت (أو حط المؤشر فوقه) — الكابشن اللي فوقه هياخد بدايته ومدته</span></div>'
 +'</div>'
 +'<div id="nrFloat" dir="rtl"><i class="nrFDot"></i><b id="nrFTimer">00:00.0</b>'
 +'<div id="nrFMeter"><i id="nrFLvl"></i></div><b id="nrFDb">-∞ dB</b>'
 +'<button id="nrFStop" type="button">■ وقّف</button><button id="nrFCancel" type="button">✕ إلغاء</button>'
 +'<span id="nrFAt"></span></div>';
 document.body.appendChild(OV);
 wireUI();
}

function paintProv(){
 var p=curProv(),sel=$("#nrProv");
 if(sel){
  var h="",i;
  for(i=0;i<provOrder().length;i++){
   var q=PROV[provOrder()[i]];
   h+='<option value="'+q.id+'"'+(q.id===ST.prov?" selected":"")+'>'+esc(q.name)+(q.ready()?" ✓":"")+'</option>';
  }
  sel.innerHTML=h;
 }
 var note=$("#nrNote");
 if(note){
  note.textContent=p.note+(p.ready()?"":"\n\n⚠️ "+p.why());
  note.className="nrNote"+(p.ready()?"":" bad");
 }
 show("#nrGemRow",p.id==="gemini");show("#nrStyleRow",p.id==="gemini");
 show("#nrKeyRow",p.id==="gemini");show("#nrLocRow",p.id==="local");
 show("#nrGtRow",p.id==="gtts");
 var v=$("#nrVoice");if(v)v.innerHTML=voiceOptions();
 var st=$("#nrStyle");if(st)st.value=ST.gstyle;
 var u=$("#nrUrl");if(u)u.value=ST.lurl;
 var lv=$("#nrLv");if(lv)lv.value=ST.lvoice;
 var lg=$("#nrLang");if(lg)lg.value=ST.glang;
}
function show(sel,on){var e=$(sel);if(e)e.style.display=on?"":"none"}
function paintAt(){
 var e=$("#nrAt");if(e){
  try{e.textContent=ST.where==="scene"?"على المشهد المحدد":"هيتحط عند "+tfmt(S.t||0)}catch(err){e.textContent=""}
 }
 var si=$("#nrSceneInfo");
 if(si){
  if(ST.where==="scene"){si.textContent=sceneLabel();si.className="nrNote"+(sceneTarget()?"":" bad")}
  else{si.textContent="التسجيل بيتحط عند مكان المؤشر، ولو «شغّل المشروع» مفعّل بيتكلم على الصورة وهي شغالة.";si.className="nrNote"}
 }
}
function mode(m){
 ST.mode=m;save();
 var a=$("#nrSeg"),i;
 if(a){var bs=a.querySelectorAll("button");for(i=0;i<bs.length;i++)bs[i].classList.toggle("on",bs[i].dataset.m===m)}
 $("#nrRec").classList.toggle("nrOff",m!=="rec");
 $("#nrGen").classList.toggle("nrOff",m!=="gen");
 paintAt();
}
function busyUI(on,btn){
 var ins=$("#nrIns"),prev=$("#nrPrev"),go=$("#nrGo");
 if(btn){btn.disabled=!!on}
 if(ins)ins.disabled=!!on;
 if(prev)prev.disabled=!!on;
 if(go)go.disabled=!!on;
}
async function doSynth(stepMsg){
 var txt=String($("#nrTxt").value||"").trim();
 if(!txt)throw new Error("اكتب النص الأول");
 var key=cacheKey(txt);
 if(GEN.cache&&GEN.cache.key===key)return GEN.cache.res;
 var r=await synth(txt,function(m){msg(m,"#nrGMsg")});
 GEN.cache={key:key,res:r};
 return r;
}
var prevSrc=null;
function previewBuf(buf){
 try{if(prevSrc){prevSrc.stop();prevSrc=null}}catch(e){}
 var a=ctx();if(!a)return;
 var s=a.createBufferSource(),g=a.createGain();
 s.buffer=buf;g.gain.value=1;s.connect(g);g.connect(a.destination);s.start();
 prevSrc=s;
 s.onended=function(){if(prevSrc===s)prevSrc=null};
}
async function onPreview(){
 if(GEN.busy)return;
 GEN.busy=true;busyUI(true);
 try{
  var r=await doSynth();
  msg("بيشتغل… "+nf(r.dur,1)+" ثانية","#nrGMsg");
  previewBuf(r.buf);
 }catch(e){msg("فشل: "+String((e&&e.message)||e),"#nrGMsg")}
 GEN.busy=false;busyUI(false);
}
async function onInsert(){
 if(GEN.busy)return;
 var miss=ensureGlobals();
 if(miss.length)return msg("المحرر مش جاهز لسه ("+miss.join("، ")+")","#nrGMsg");
 GEN.busy=true;busyUI(true);
 try{
  var at=Math.max(0,S.t||0);
  var r=await doSynth();
  var clip=insertAudio(r,at);
  var n=0;
  if($("#nrCap").checked)n=addCaps(r,at);
  var dk=0;
  if($("#nrDuck").checked)dk=duckUnder(clip,ST.duckLvl);
  try{buildTL();insp();req()}catch(e){}
  var m="تم ✓ كليب صوت "+nf(r.dur,1)+"ث عند "+tfmt(at);
  if(GENVIA){m+=" — الصوت اتولّد من soundoftext (مترجم جوجل رفض الطلب)";GENVIA=""}
  if(r.gain)m+=" (قصّت الجهارة "+nf(20*Math.log10(r.gain),1)+" dB — كانت هتطلع مشوّهة)";
  if(n)m+=" + "+n+" كابشن متزامن";
  if(dk)m+=" — وطّينا "+dk+" مقطع صوت تحته";
  msg(m,"#nrGMsg");
  say("التعليق اتضاف على التايم لاين ("+nf(r.dur,1)+"ث)");
 }catch(e){msg("فشل: "+String((e&&e.message)||e),"#nrGMsg")}
 GEN.busy=false;busyUI(false);
 paintAt();
}
async function onBoot(){
 var t=window.montageNative&&window.montageNative.tts;
 if(!t)return msg("مفيش خدمة صوت مدمجة في النسخة دي — شغّل السيرفر بنفسك وحط عنوانه فوق","#nrGMsg");
 msg("بيشغّل خدمة الصوت… أول مرة بتنزّل الموديل مرة واحدة، بعدها أوفلاين","#nrGMsg");
 try{await t.start()}catch(e){}
 var base=String(ST.lurl||"http://127.0.0.1:3901").replace(/\/+$/,""),i,st2;
 for(i=0;i<40;i++){
  await new Promise(function(r){setTimeout(r,1500)});
  st2=null;try{st2=await t.status()}catch(e){}
  if(st2&&st2.state==="failed")return msg("الخدمة وقفت: "+((st2.detail||"")+" "+(st2.log||"")).trim(),"#nrGMsg");
  try{var h=await fetch(base+"/health",{cache:"no-store"});if(h.ok)return msg("الخدمة شغالة ✓ اضغط «اختبار» أو ولّد على طول","#nrGMsg")}catch(e){}
  if(st2&&st2.log)msg("بيشغّل… "+st2.log,"#nrGMsg");
 }
 msg("الخدمة لسه بتحمّل — استنى شوية وبعدين اضغط «اختبار»","#nrGMsg");
}
async function onKeyTest(){
 var k=String($("#nrKey").value||"").trim()||ST.gkey;
 if(!k)return msg("الصق المفتاح الأول (أو احفظه) وبعدين اختبره","#nrGMsg");
 msg("بيسأل جوجل…","#nrGMsg");
 try{
  var r=await fetch("https://generativelanguage.googleapis.com/v1beta/models?key="+encodeURIComponent(k),{cache:"no-store"});
  var j=null;try{j=await r.json()}catch(e){}
  if(r.ok){
   var n=(j&&j.models)?j.models.length:0;
   msg("المفتاح شغال ✓"+(n?(" وبيشوف "+n+" موديل"):""),"#nrGMsg");
   ST.gkey=k;save();paintProv();
  }else{
   var m2=(j&&j.error&&j.error.message)||("HTTP "+r.status);
   msg("المفتاح مش مقبول: "+m2,"#nrGMsg");
  }
 }catch(e){
  msg("مش قادر أوصل لجوجل — اتأكد من الإنترنت","#nrGMsg");
 }
}
async function onTest(){
 var base=String($("#nrUrl").value||"").replace(/\/+$/,"");
 if(!base)return msg("اكتب عنوان السيرفر","#nrGMsg");
 msg("بيسأل السيرفر…","#nrGMsg");
 try{
  var r=await fetch(base+"/health",{cache:"no-store"});
  if(r.ok){var j={};try{j=await r.json()}catch(e){}
   msg("السيرفر رد ✓ "+(j.engine||j.model||j.name||""),"#nrGMsg");
  }else msg("السيرفر موجود بس /health رد "+r.status,"#nrGMsg");
 }catch(e){
  msg("مش قادر أوصل للسيرفر. اتأكد إنه شغال على "+base+" وإنه بيسمح للصفحة (CORS).","#nrGMsg");
 }
}
function wireUI(){
 var i;
 $("#nrX").onclick=close;
 OV.addEventListener("click",function(e){if(e.target===OV)close()});
 var seg=$("#nrSeg").querySelectorAll("button");
 for(i=0;i<seg.length;i++)seg[i].onclick=function(){mode(this.dataset.m)};

 $("#nrGo").onclick=function(){R.on?stopRec():startRec()};
 $("#nrWhere").onchange=function(){ST.where=this.value;save();paintAt();msg("")};
 $("#nrFStop").onclick=stopRec;
 $("#nrFCancel").onclick=cancelRec;
 $("#nrMicR").onclick=function(){paintMics();msg("اتحدّثت قائمة الأمايك")};
 $("#nrMic").onchange=function(){ST.mic=this.value;save()};
 $("#nrNS").onchange=function(){ST.ns=this.checked;save()};
 $("#nrEC").onchange=function(){ST.ec=this.checked;save()};
 $("#nrAG").onchange=function(){ST.agc=this.checked;save()};
 $("#nrNorm").onchange=function(){ST.norm=this.checked;save()};
 $("#nrRev").onchange=function(){ST.review=this.checked;save()};
 $("#nrCD").onchange=function(){ST.cd=+this.value;save()};
 $("#nrPlay").onchange=function(){ST.play=this.checked;save()};

 $("#nrProv").onchange=function(){ST.prov=this.value;save();GEN.cache=null;paintProv()};
 $("#nrVoice").onchange=function(){ST.gvoice=this.value;save();GEN.cache=null};
 $("#nrStyle").onchange=function(){ST.gstyle=this.value;save();GEN.cache=null};
 $("#nrLang").onchange=function(){ST.glang=this.value;save();GEN.cache=null};
 $("#nrUrl").onchange=function(){ST.lurl=this.value.trim();save();GEN.cache=null};
 $("#nrLv").onchange=function(){ST.lvoice=this.value.trim();save();GEN.cache=null};
 $("#nrKeyS").onclick=function(){
  var k=String($("#nrKey").value||"").trim();
  if(!k)return msg("الصق المفتاح الأول","#nrGMsg");
  ST.gkey=k;save();$("#nrKey").value="";GEN.cache=null;paintProv();
  msg("اتحفظ المفتاح على جهازك بس ✓","#nrGMsg");
 };
 $("#nrTest").onclick=onTest;
 $("#nrBoot").onclick=onBoot;
 $("#nrKeyT").onclick=onKeyTest;
 $("#nrPrev").onclick=onPreview;
 $("#nrIns").onclick=onInsert;
 $("#nrCap").onchange=function(){ST.cap=this.checked;save()};
 $("#nrDuck").onchange=function(){ST.duck=this.checked;save()};
 $("#nrSync").onclick=function(){
  var r=syncCaps();
  var m=$("#nrGMsg");
  if(m)m.textContent=r.msg;
  if(r.ok)say(r.msg);
 };
 document.addEventListener("keydown",function(e){
  if(e.key==="Escape"&&REV&&REV.style.display!=="none"){e.preventDefault();e.stopPropagation();cancelReview();return}
  if(e.key==="Escape"&&OV&&!OV.classList.contains("nrHide")){close();}
 },true);
}
var atTimer=0;
/* اللوحة بتتبني مرة واحدة، فلو الإعدادات اتغيّرت من مكان تاني (أو اتحدّثت في نسخة
   جديدة) لازم عناصرها تتزامن مع ST عند كل فتح — وإلا الخانة بتقول حاجة والبرنامج بيعمل حاجة. */
function syncCtl(){
 var s2;
 s2=$("#nrCD");if(s2)s2.value=String(+ST.cd||0);
 s2=$("#nrWhere");if(s2)s2.value=(ST.where==="scene"?"scene":"cursor");
 ["nrPlay:play","nrNorm:norm","nrRev:review","nrNS:ns","nrEC:ec","nrAG:agc","nrCap:cap","nrDuck:duck"].forEach(function(pair){
  var a=pair.split(":"),e=$("#"+a[0]);
  if(e)e.checked=!!ST[a[1]];
 });
 s2=$("#nrMic");if(s2&&ST.mic!==undefined)s2.value=ST.mic||"";
}
function open(){
 if(!OV)buildUI();
 OV.classList.remove("nrHide");
 try{clearInterval(atTimer)}catch(e){}
 atTimer=setInterval(function(){if(OV&&!OV.classList.contains("nrHide"))paintAt();else clearInterval(atTimer)},500);
 mode(ST.mode||"rec");
 paintProv();paintMics();syncCtl();paintAt();paintWave();
 try{if(typeof pause==="function")pause()}catch(e){}
}
function close(){
 try{clearInterval(atTimer)}catch(e){}
 if(REV&&REV.style.display!=="none"){revFree();revHide();}
 if(R.cdOn)R.cdCancel=true;                 /* العدّاد بيتلغي لو اللوحة اتقفلت */
 if(R.on)stopRec();
 if(OV){OV.classList.remove("nrRec");OV.classList.remove("nrCd");OV.classList.add("nrHide")}
 if(CDT)CDT.classList.remove("on");
}

/* ================= أزرار الفتح في الواجهة ================= */
function micIcon(){
 return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4a2 2 0 0 1 2 2v6a2 2 0 0 1-4 0V6a2 2 0 0 1 2-2zM8 11a4 4 0 0 0 8 0M12 15v4M9 21h6"/></svg>';
}
function mount(){
 try{
  var bar=document.getElementById("uTopBar");
  if(bar&&!document.getElementById("bNarr")){
   var grp=bar.querySelector('.tb-g[data-g="إضافة"]')||bar;
   var b=document.createElement("button");
   b.id="bNarr";b.className="tb-b";b.type="button";
   b.innerHTML='<span class="tb-ic">'+micIcon()+'</span><span class="tb-lbl">تعليق صوتي</span>';
   b.title="تسجيل تعليق صوتي من المايك أو توليده من نص (Ctrl+Alt+R)";
   b.onclick=open;
   grp.appendChild(b);
  }
  var tl=document.getElementById("tlbar");
  if(tl&&!document.getElementById("bNarrTl")){
   var t=document.createElement("button");
   t.id="bNarrTl";t.type="button";
   /* الإيموجي في <span> لوحده: قاموس الترجمة بيطابق عقدة النص كاملة بعد trim،
      فـ«🎙 تعليق صوتي» عمرها ما هتتطابق مع مفتاح «تعليق صوتي». */
   t.innerHTML='<span aria-hidden="true">🎙</span> تعليق صوتي';
   t.title="تسجيل تعليق مباشر أو توليد صوت من نص";
   t.onclick=open;
   var anchor=document.getElementById("bAfx");
   if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(t,anchor.nextSibling);
   else tl.appendChild(t);
  }
  var tabs=document.getElementById("tabs");
  if(tabs&&!document.getElementById("tNarr")){
   var boxes=tabs.querySelectorAll(".tgb"),g=null,k;
   for(k=0;k<boxes.length;k++){if(boxes[k].querySelector('button[data-t="sfx"]')){g=boxes[k];break}}
   if(!g){for(k=0;k<boxes.length;k++){if(boxes[k].querySelector('button[data-t="af"]')){g=boxes[k];break}}}
   if(g){
    var tb=document.createElement("button");
    tb.id="tNarr";tb.type="button";tb.textContent="تعليق صوتي";
    tb.onclick=open;
    g.appendChild(tb);
   }
  }
 }catch(e){try{console.warn("narr mount",e)}catch(_){}}
}
try{
 if(typeof window.buildTabs==="function"){
  var _bt=window.buildTabs;
  window.buildTabs=function(){var r=_bt.apply(this,arguments);try{mount()}catch(e){}return r};
 }
}catch(e){}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);
setTimeout(mount,400);setTimeout(mount,1600);
addEventListener("keydown",function(e){
 if((e.ctrlKey||e.metaKey)&&e.altKey&&(e.key==="r"||e.key==="R")){e.preventDefault();open()}
});

window.NARR17={open:open,close:close,ST:ST,synth:synth,insert:insertAudio,addCaps:addCaps,
 syncCaps:syncCaps,chunkText:chunkText,concatBufs:concatBufs,PROV:PROV,
 rec:{start:startRec,stop:stopRec,state:function(){return {on:R.on,start:R.start}}},
 setProvider:function(id){if(PROV[id]){ST.prov=id;save();GEN.cache=null;try{paintProv()}catch(e){}}}};
})();
