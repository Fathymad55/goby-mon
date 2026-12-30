// ===== كشف النبض (Beat detection) → علامات على التايم لاين =====
// بيحسب غلاف الطاقة كل 10ms، بيشتق «تدفق» (flux) = الزيادة الموجبة، وبيعتبر
// أي قمة أعلى من متوسط محلي × عتبة = نبضة. الـBPM من وسيط المسافات بين النبضات.
// كود أصلي بتاعنا، من غير أي مكتبة.
(function(){
 if(window.BEATS)return;

 function envelope(buf){
  const d=buf.getChannelData(0),sr=buf.sampleRate||48000,hop=Math.round(sr*.01);
  const n=Math.max(1,Math.floor(d.length/hop));
  const e=new Float32Array(n);
  for(let i=0;i<n;i++){
   let s=0;
   for(let j=0;j<hop;j+=4){const v=d[i*hop+j];s+=v*v}
   e[i]=Math.sqrt(s/(hop/4));
  }
  return {e,rate:sr/hop};
 }

 function detect(buf,opt){
  opt=opt||{};
  const sens=Math.max(0,Math.min(100,opt.sens===undefined?50:opt.sens));
  const k=2.6-sens*0.012;               // 2.6 (حساس قليل) → 1.4 (حساس عالي)
  const {e,rate}=envelope(buf);
  const flux=new Float32Array(e.length);
  for(let i=1;i<e.length;i++)flux[i]=Math.max(0,e[i]-e[i-1]);
  const w=Math.max(3,Math.round(rate*.3));
  const onsets=[];
  let peak=0;for(let i=0;i<e.length;i++)if(e[i]>peak)peak=e[i];
  const floor=Math.max(.01,peak*.12);
  for(let i=1;i<e.length;i++){
   let sum=0,c=0,esum=0;
   for(let j=Math.max(0,i-w);j<Math.min(e.length,i+w);j++){sum+=flux[j];esum+=e[j];c++}
   const mean=sum/Math.max(1,c),emean=esum/Math.max(1,c);
   // لازم يكون فيه قفزة طاقة محلية فعلية (مش بس تدفق عالي زي الضوضاء المستمرة)
   if(flux[i]>mean*k&&flux[i]>.008&&e[i]>floor&&e[i]>emean*1.12){
    const t=i/rate;
    if(!onsets.length||t-onsets[onsets.length-1]>(opt.minGap||.12))onsets.push(t);
   }
  }
  let bpm=0;
  if(onsets.length>3){
   const iv=[];
   for(let i=1;i<onsets.length;i++)iv.push(onsets[i]-onsets[i-1]);
   iv.sort((a,b)=>a-b);
   const med=iv[Math.floor(iv.length/2)];
   if(med>.2&&med<1.2)bpm=Math.round(60/med);
  }
  return {onsets,bpm,count:onsets.length,peak};
 }

 function bufFor(c){
  if(!c)return null;
  if(c.type==="audio")return (window.bufferOf?bufferOf(c):c.buf)||null;
  return c.abuf||c.buf||null;
 }

 function apply(c,opt){
  const buf=bufFor(c);
  if(!buf)return {err:"مفيش صوت في العنصر ده"};
  const r=detect(buf,opt);
  if(!r.count)return {err:"ملقاش نبضات — جرّب حساسية أعلى"};
  if(!window.EDIT4||!EDIT4.add)return {err:"نظام العلامات مش متاح"};
  const inOff=c.p&&c.p.in||0;
  let added=0;
  for(const t of r.onsets){
   const tl=c.start+(t-inOff);
   if(tl<0||tl>c.start+c.dur)continue;
   EDIT4.add(tl,"نبضة");
   added++;
  }
  return {added,bpm:r.bpm,count:r.count};
 }

 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const el=document.getElementById("insp");if(!el||el.querySelector("#btBox"))return;
  const c=sel();
  if(!c||(c.type!=="audio"&&c.type!=="media"))return;
  if(!bufFor(c))return;
  el.insertAdjacentHTML("beforeend",'<div id="btBox"><h3 style="margin-top:14px">'+IG('drum',14)+' كشف النبض</h3><div class="ds-note">بيحلّل صوت العنصر ويحط علامة على كل نبضة (تقدر تنقلها أو تحذفها زي أي علامة).</div><label>الحساسية</label><input type="range" id="btSens" min="0" max="100" step="5" value="50"><div class="row" style="margin-top:6px"><button id="btGo">حط علامات على النبضات</button></div><div id="btOut" class="ds-note" style="margin-top:6px"></div></div>');
  const go=document.getElementById("btGo");
  if(go)go.onclick=()=>{
   const out=document.getElementById("btOut");
   try{
    const r=apply(c,{sens:+document.getElementById("btSens").value});
    out.textContent=r.err?r.err:("اتحطت "+r.added+" علامة"+(r.bpm?(" · الإيقاع ~"+r.bpm+" BPM"):"")+" (من "+r.count+" نبضة)");
   }catch(e){out.textContent="فشل: "+e.message}
  };
 });

 window.BEATS={detect,apply,bufFor};
})();
