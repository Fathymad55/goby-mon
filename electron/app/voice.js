/* ==========================================================
   voice.js — تبويب «تعليق صوتي» (Gemini TTS بمفتاح المستخدم)
   مسار واحد بس: نص → صوت جوجل → كليب على مسار الصوت.
   مفيش محرك محلي ولا كلون صوت ولا أوزان على الجهاز.
   المفتاح بيتحفظ على جهاز المستخدم في localStorage ومابيتصدّرش في المشروع.
   ========================================================== */
(function(){
 if(window.VOICE)return;
 const SK="goby.voice.settings";
 const DEF={voice:"",style:"اقرأ بالعامية المصرية بنبرة وثائقية واضحة",duck:true,duckLevel:0.3};
 const load=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(SK)||"{}"))}catch(e){return Object.assign({},DEF)}};
 const save=s=>{try{localStorage.setItem(SK,JSON.stringify(s))}catch(e){}};
 const KEYK="montage_gk";

 /* ---------- WAV: ترميز 16-bit PCM من AudioBuffer ---------- */
 function toWav(buf){
  const ch=buf.numberOfChannels,n=buf.length,sr=buf.sampleRate;
  const data=new DataView(new ArrayBuffer(44+n*2));
  const ws=(o,t)=>{for(let i=0;i<t.length;i++)data.setUint8(o+i,t.charCodeAt(i))};
  ws(0,"RIFF");data.setUint32(4,36+n*2,true);ws(8,"WAVE");ws(12,"fmt ");
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,1,true);
  data.setUint32(24,sr,true);data.setUint32(28,sr*2,true);data.setUint16(32,2,true);data.setUint16(34,16,true);
  ws(36,"data");data.setUint32(40,n*2,true);
  const c0=buf.getChannelData(0),c1=ch>1?buf.getChannelData(1):null;
  for(let i=0;i<n;i++){const v=((c0[i]+(c1?c1[i]:0))/2)*32767;data.setInt16(44+i*2,Math.max(-32768,Math.min(32767,v)),true)}
  return new Uint8Array(data.buffer);
 }

 /* ---------- وطّي الصوت الأصلي تحت الصوت الجديد ---------- */
 function duckUnder(clip,level){
  const a=clip.start,b=clip.start+clip.dur;let n=0;
  for(const c of S.clips){
   if(c===clip||c.type!=="audio")continue;
   const s2=c.start,e2=c.start+c.dur;
   if(e2<=a||s2>=b)continue;
   c.p=c.p||{};c.p.vol=Math.min(c.p.vol??1,level);n++;
  }
  return n;
 }

 /* ---------- رسائل الخطأ بلغة مفهومة ---------- */
 function why(e,key){
  const m=String(e&&e.message||e);
  if(!key)return "محتاج مفتاح Gemini الأول — اطلبه مجانًا من اللينك فوق والصقه وحفظه.";
  if(/API key not valid|API_KEY_INVALID|400/.test(m))return "المفتاح مش مقبول عند جوجل. اتأكد إنه مفتاح Gemini API من AI Studio وإنه متفعّل.";
  if(/quota|RESOURCE_EXHAUSTED|429/i.test(m))return "خلصت حصة اليوم المجانية لمفتاحك. جرب تاني بعد ما الحصة تتجدد (بتتجدد منتصف الليل بتوقيت المحيط الهادي).";
  if(/Failed to fetch|NetworkError|network/i.test(m))return "مفيش اتصال بالإنترنت — توليد الصوت بيتم عند جوجل فمحتاج نت.";
  if(/الرد مفيهوش صوت/.test(m))return "جوجل رجّع رد بدون صوت. جرّب نص أقصر أو صوت تاني.";
  return m;
 }

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof buildGrid!=="function"||buildGrid.__voice)return;
  const _bg=buildGrid;
  buildGrid=function(){
   _bg();
   if(tab!=="tts")return;
   const g=document.querySelector("#grid");if(!g)return;
   const s=load(),hasKey=!!localStorage.getItem(KEYK);
   g.innerHTML="";
   const d=document.createElement("div");d.className="it";d.style.gridColumn="1/-1";
   d.innerHTML=`<div style="padding:10px;line-height:1.8;font-size:12px;cursor:default">
 <b>1) مفتاحك (Gemini API key)</b>
 <div style="color:var(--mu);font-size:11px">بيتحفظ على جهازك بس (localStorage)، مش بيتبعت لحد غير جوجل. الحالة: <span id="vvKeySt">${hasKey?"محفوظ ✓":"مش محفوظ"}</span></div>
 <input id="ttK" type="password" autocomplete="off" placeholder="الصق المفتاح هنا" style="width:100%">
 <div class="row"><button id="ttKs">حفظ</button><button id="ttKd">مسح المفتاح</button><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="padding:6px;color:#9db4ff">اطلب مفتاح مجاني (حسابك)</a></div>
 <b>2) الصوت</b><select id="ttV" style="width:100%">${((typeof GV!=="undefined"&&GV)||[]).map(x=>`<option value="${x[0]}"${s.voice===x[0]?" selected":""}>${x[0]} (${x[1]})${x[0]==="Charon"?" - نفس صوت طارق في نُطق":""}</option>`).join("")}</select>
 <b>3) الأسلوب</b><input id="ttS" value="${s.style.replace(/"/g,"&quot;")}" style="width:100%">
 <b>النص</b><textarea id="ttT" rows="6" style="width:100%" placeholder="اكتب أو الصق النص (بيتقسم تلقائيا عند نهاية الجمل)"></textarea>
 <div style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="vvDuck" ${s.duck?"checked":""} style="width:auto"><span>وطّي الصوت الأصلي تحت الصوت الجديد</span><input id="vvLvl" type="range" min="0" max="1" step="0.05" value="${s.duckLevel}" style="flex:1"><b id="vvLvlV">${Math.round(s.duckLevel*100)}%</b></div>
 <button id="ttG" style="width:100%">ولّد وحط على التايم لاين</button>
 <div id="vvSt" style="color:var(--mu);font-size:11px;min-height:18px;margin-top:6px"></div>
 <p style="color:var(--mu);font-size:11px;margin-top:6px">بيولّد بصوت جوجل على السحابة — مفيش أي موديل على جهازك، وبيشتغل على أي جهاز ضعيف. الطبقة المجانية: الحصة اليومية محدودة، وجودل مسموح لها تستخدم نصك وصوتك لتحسين منتجاتها في الطبقة دي. مفيش استنساخ صوت في المسار ده.</p>
 </div>`;
   g.appendChild(d);
   const el=id=>d.querySelector("#"+id);
   const st=t=>{el("vvSt").textContent=t||""};
   const persist=()=>{const cur=load();cur.voice=el("ttV").value;cur.style=el("ttS").value;cur.duck=el("vvDuck").checked;cur.duckLevel=+el("vvLvl").value;save(cur);return cur};
   el("ttV").onchange=persist;el("ttS").onchange=persist;el("vvDuck").onchange=persist;
   el("vvLvl").oninput=()=>{el("vvLvlV").textContent=Math.round(+el("vvLvl").value*100)+"%";persist()};
   el("ttKs").onclick=()=>{const k=el("ttK").value.trim();
    if(!k)return st("الصق المفتاح الأول في الخانة فوق.");
    localStorage.setItem(KEYK,k);el("ttK").value="";el("vvKeySt").textContent="محفوظ ✓";
    st("اتحفظ المفتاح على جهازك بس.");toast("اتحفظ المفتاح على جهازك")};
   el("ttKd").onclick=()=>{localStorage.removeItem(KEYK);el("vvKeySt").textContent="مش محفوظ";st("اتمسح المفتاح من جهازك.");toast("اتمسح المفتاح")};
   el("ttG").onclick=()=>generate(el,st);
  };
  buildGrid.__voice=1;window.buildGrid=buildGrid;
 }

 /* ---------- التوليد ---------- */
 async function generate(el,st){
  const txt=(el("ttT").value||"").trim();
  if(!txt)return st("اكتب النص الأول في خانة النص.");
  const key=localStorage.getItem(KEYK);
  if(!key)return st(why(new Error("nokey"),null));
  const b=el("ttG"),old=b.textContent;
  b.disabled=true;
  try{
   const v=el("ttV").value,style=el("ttS").value.trim(),parts=ttsSplit(txt),bufs=[];
   for(let i=0;i<parts.length;i++){
    b.textContent="بيولّد "+(i+1)+"/"+parts.length+" …";
    st("بيولّد عند جوجل…");
    bufs.push(await ttsOne(parts[i],v,style,key));
   }
   const buf=ttsConcat(bufs),name="تعليق "+v;
   const clip=addClip({type:"audio",track:"audio",buf,name,dur:buf.duration,p:{vol:1}});
   let msg="اتضاف على مسار الصوت ("+buf.duration.toFixed(1)+" ث)";
   if(el("vvDuck").checked){const n=duckUnder(clip,+el("vvLvl").value);req();if(n)msg+=" — وطّينا "+n+" مقطع صوت تحته"}
   st("تم ✓ "+(clip.dur||buf.duration).toFixed(1)+" ث على التايم لاين");
   toast(msg);
  }catch(e){
   const m=why(e,key);
   st("فشل: "+m);
  }
  b.disabled=false;b.textContent=old;
 }

 try{ui()}catch(e){console.error("voice ui",e)}
 window.VOICE={load,save,toWav,duckUnder,generate,DEF};
 try{addEventListener("load",()=>{try{MODS.register("voice",{label:"تعليق صوتي"})}catch(e){}})}catch(e){}
})();
