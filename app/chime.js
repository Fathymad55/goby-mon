/* chime.js — تنبيه صوتي هادي لما شغلة طويلة تخلص (تصدير، تحويل ffmpeg، استيراد تقيل، طابور الرندر).
   الصوت متولّد بالكامل بـ Web Audio (مفيش ملف صوت ولا مادة محمية). النجاح نغمتين رايقتين طالعتين،
   والفشل نغمة واحدة واطية نازلة، فمستحيل تتلخبط مع النجاح. الإعدادات: تشغيل/إيقاف + مستوى، متخزنة في إعدادات التطبيق.
   مش بيشتغل لو التبويب في الخلفية أو المتصفح مانع الصوت، والإشعار جوه التطبيق بيظهر زي ما هو. */
(function(){
 const K_ON="montage_chime",K_VOL="montage_chime_vol";
 const on=()=>localStorage.getItem(K_ON)!=="0";
 const vol=()=>{const v=parseFloat(localStorage.getItem(K_VOL));return isFinite(v)?Math.max(0,Math.min(1,v)):.35};
 let ctx=null,last=0;const C={played:0,skipped:0,lastKind:""};
 function tone(a,f,t0,dur,type,peak){const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t0);
  g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(peak,t0+.02);g.gain.exponentialRampToValueAtTime(.0001,t0+dur);
  o.connect(g);g.connect(a.destination);o.start(t0);o.stop(t0+dur+.05)}
 async function play(kind,force){
  if(!force&&!on())return false;
  if(document.hidden&&!force){C.skipped++;return false}
  const now=Date.now();if(!force&&now-last<900)return false;last=now;
  try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return false;ctx=ctx||new A();
   if(ctx.state==="suspended"){try{await ctx.resume()}catch(e){}}
   if(ctx.state!=="running"){C.skipped++;return false} // المتصفح مانع الصوت: نسكت والإشعار جوه التطبيق كفاية
   const t=ctx.currentTime+.02,p=.05+vol()*.25; // بيبدأ هادي جدا، وأعلى قيمة معتدلة
   if(kind==="fail"){tone(ctx,196,t,.55,"triangle",p*.9);tone(ctx,147,t+.18,.7,"triangle",p*.8)}
   else{tone(ctx,784,t,.5,"sine",p);tone(ctx,1047,t+.14,.8,"sine",p*.85)}
   C.played++;C.lastKind=kind;return true}catch(e){return false}}
 C.ok=()=>play("ok");C.fail=()=>play("fail");C.test=k=>play(k||"ok",true);C.on=on;C.vol=vol;
 C.set=(o,v)=>{if(o!=null)localStorage.setItem(K_ON,o?"1":"0");if(v!=null)localStorage.setItem(K_VOL,String(v))};
 const wrapAsync=(name,okFn)=>{try{const f=window[name];if(typeof f!=="function"||f.__ch)return;
  const w=async function(){const t0=performance.now();try{const r=await f.apply(this,arguments);if(okFn?okFn(performance.now()-t0,r):true)C.ok();return r}catch(e){C.fail();throw e}};w.__ch=1;window[name]=w;
  try{(0,eval)(name+"=window."+name)}catch(e){}}catch(e){console.error("chime wrap",name,e)}};
 // التصدير (فيديو وصوت)
 ["fastExport","exportWav","exportMp3","exportM4a"].forEach(n=>wrapAsync(n));
 // طابور الرندر: نغمة واحدة لما الطابور كله يخلص (نجاح لو مفيش خطأ، وإلا نغمة الفشل)
 try{if(window.RQ&&RQ.run&&!RQ.run.__ch){const r0=RQ.run;RQ.run=async function(){const had=RQ.jobs.filter(j=>j.state==="queued").length;await r0.apply(this,arguments);
  if(had){const bad=RQ.jobs.some(j=>j.state==="error");bad?C.fail():C.ok()}};RQ.run.__ch=1}}catch(e){}
 // تحويل ffmpeg: بس لو خد أكتر من ثانيتين (الصغير مش محتاج تنبيه)
 try{if(window.FFIMP&&FFIMP.transcode&&!FFIMP.transcode.__ch){const t0f=FFIMP.transcode;FFIMP.transcode=async function(){const s=performance.now();try{const r=await t0f.apply(this,arguments);if(performance.now()-s>2000)C.ok();return r}catch(e){if(performance.now()-s>2000)C.fail();throw e}};FFIMP.transcode.__ch=1}}catch(e){}
 // استيراد تقيل (أكتر من 4 ثواني)
 try{if(typeof importFiles==="function"&&!importFiles.__ch){const i0=importFiles;const w=async function(files){const s=performance.now(),n0=S.media.length;await i0.apply(this,arguments);if(performance.now()-s>4000&&S.media.length>n0)C.ok()};w.__ch=1;importFiles=w;window.importFiles=w}}catch(e){}
 // كارت الإعدادات في خصائص المشروع (لما مفيش عنصر متحدد)
 function ui(){if(typeof insp!=="function"||insp.__ch)return;(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){let c=null;try{c=sel()}catch(e){}if(c)return;const el=document.querySelector("#insp");if(!el||el.querySelector("#chOn"))return;
   const body=`<label class="ds-lab"><input type="checkbox" id="chOn" ${on()?"checked":""}> نغمة لما التصدير والشغلات الطويلة تخلص</label>
    <label class="ds-lab">المستوى <b id="chVv">${Math.round(vol()*100)}%</b></label><input type="range" id="chV" min="0" max="1" step="0.05" value="${vol()}">
    <div class="ds-acts"><button class="ds-btn" id="chT">جرّب النجاح</button><button class="ds-btn" id="chF">جرّب الفشل</button></div>
    <p class="ds-note">النغمة بتتولّد في التطبيق (من غير ملف صوت). مبتشتغلش والتبويب في الخلفية، والفشل ليه نغمة واطية مختلفة.</p>`;
   el.insertAdjacentHTML("beforeend",DS.card({title:"تنبيه صوتي",body}));
   el.querySelector("#chOn").onchange=e=>C.set(e.target.checked,null);
   el.querySelector("#chV").oninput=e=>{C.set(null,+e.target.value);el.querySelector("#chVv").textContent=Math.round(+e.target.value*100)+"%"};
   el.querySelector("#chV").onchange=()=>C.test("ok");
   el.querySelector("#chT").onclick=()=>C.test("ok");el.querySelector("#chF").onclick=()=>C.test("fail")});
  insp.__ch=1;window.insp=insp}
 try{ui()}catch(e){console.error("chime ui",e)}
 window.CHIME=C;
 addEventListener("load",()=>{try{MODS.register("chime",{label:"تنبيه صوتي"})}catch(e){}});
})();
