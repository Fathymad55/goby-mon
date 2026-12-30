/* ==========================================================
   depthstack.js — تقسيم صورة واحدة لطبقات عمق بضغطة
   الأصل بيقعد في النص، وكل نسخة بتاخد عمق مختلف بنفس المقاس على الشاشة
   (بالإسقاط)، فالكاميرا لما تتحرك بتطلع بارالاكس حقيقي بين الطبقات.
   المستخدم بعد كده بيقص كل طبقة بالماسك اللي عايزه.
   ========================================================== */
(function(){
 if(window.DSTK)return;
 const LBL="قسّم لطبقات عمق";
 function cur(){try{return (typeof sel==="function")?sel():null}catch(e){return null}}
 function split(n,spread,drift){
  const c=cur();
  if(!c)return toast("اختار العنصر الأول (صورة أو فيديو)");
  if(c.type!=="media")return toast("التقسيم بيشتغل على صورة أو فيديو");
  n=Math.max(2,Math.min(8,n|0||3));spread=Math.max(200,Math.min(4000,spread|0||1400));drift=Math.max(-200,Math.min(200,+drift||0));
  snap();
  const base=JSON.parse(JSON.stringify(c.p||{}));
  const step=n>1?spread/(n-1):0, made=[];
  for(let i=0;i<n;i++){
   const z=Math.round(spread/2-i*step);
   const sp=drift?Math.round(drift*(z/(spread/2))):0;
   if(i===0){c.p=Object.assign({},base,{d3:true,z3:z,dspd:sp});made.push(c);continue}
   const at=Math.max(0,S.tracks.findIndex(t=>t.id===c.track));
   const tr={id:S.tid++,k:"media",n:"طبقة عمق "+(i+1)};
   S.tracks.splice(at,0,tr);
   const cp=Object.assign({},c,{id:S.uid++,track:tr.id,p:Object.assign({},base,{d3:true,z3:z,dspd:sp})});
   if(c.kf)cp.kf=JSON.parse(JSON.stringify(c.kf));
   S.clips.push(cp);made.push(cp);
  }
  S.cam3=Object.assign({},(S.cam3||{}),{on:true,proj:1});
  S.sel=made[0].id;
  buildTL();insp();req();
  toast(n+" طبقة عمق من "+Math.round(spread/2)+" لـ −"+Math.round(spread/2)+" — الإسقاط اشتغل، حرّك الكاميرا");
  return made;
 }
 window.DSTK={split:split,layers:()=>S.clips.filter(c=>c.p&&c.p.d3&&c.type==="media")};
 /* زرار في لوحة الخصائص جنب «نسخة فوق الأصل» */
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  try{
   const el=document.getElementById("insp");if(!el||el.querySelector("#dsBtn"))return;
   const c=cur();if(!c||c.type!=="media")return;
   el.insertAdjacentHTML("beforeend",'<div style="margin-top:8px;display:flex;gap:6px;align-items:center;direction:rtl"><button id="dsBtn" style="flex:1;border-radius:14px">'+LBL+'</button><select id="dsN" style="width:70px;padding:4px"><option value="2">طبقتين</option><option value="3" selected>٣ طبقات</option><option value="4">٤ طبقات</option><option value="5">٥ طبقات</option><option value="6">٦ طبقات</option></select></div><div style="margin-top:6px;display:flex;gap:6px;align-items:center;direction:rtl"><span style="font-size:11px;color:#8b9bb8">سرعة كل طبقة (القريبة بتتحرك أكتر)</span><select id="dsSpd" style="flex:1;padding:4px"><option value="0" selected>ثابتة (زي الكاميرا بس)</option><option value="12">خفيفة</option><option value="25">متوسطة</option><option value="50">قوية</option></select></div>');
   document.getElementById("dsBtn").onclick=()=>{const s=document.getElementById("dsN"),v=document.getElementById("dsSpd");split(s?+s.value:3,1400,v?+v.value:0)};
  }catch(e){}
 });
})();
