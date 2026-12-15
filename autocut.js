// ===== أوتو كات: نقطة واحدة =====
// زرار واحد على كليب الفيديو: كشف المشاهد + قص الصمت من صوت الكليب نفسه.
// وبيفضل فيه كل أداة لوحدها (قص الصمت للصوت، كشف المشاهد للفيديو).
// مش بيعيد كتابة أي منطق — بينادي silenceMap و SCENE الموجودين.
(function(){
 if(window.AUTOCUT)return;

 let lastMsg="";
 const say=t=>{lastMsg=t;const n=document.getElementById("acOut");if(n)n.textContent=t};
 const kindOf=c=>{
  if(!c)return null;
  if(c.type==="audio")return "audio";
  if(c.type==="media"){const el=c.el;if((el&&el.tagName==="VIDEO")||c.src)return "video";return "media"}
  return null;
 };

 async function autoCut(c,opt){
  opt=opt||{};
  const sens=opt.sens===undefined?50:opt.sens;
  const doSil=opt.silence!==false;
  const db=opt.db===undefined?-40:opt.db;
  const ms=opt.ms===undefined?0.4:opt.ms;
  const pad=(opt.pad===undefined?80:opt.pad)/1000;
  const inOff=c.p.in||0;

  // ١) كشف المشاهد
  let cuts=[];
  if(window.SCENE){
   const r=await SCENE.analyze(c,{sens,gradual:opt.gradual!==false,winSec:opt.winSec});
   cuts=r.cuts||[];
  }
  const bounds=[c.start].concat(cuts.filter(t=>t>c.start+.05&&t<c.start+c.dur-.05),[c.start+c.dur]);
  const segs=[];
  for(let i=0;i<bounds.length-1;i++){const s=bounds[i],e=bounds[i+1];if(e-s>.05)segs.push({start:s,dur:e-s,in:inOff+(s-c.start)})}

  // ٢) صوت الكليب نفسه
  let buf=null;
  if(c.type==="media"){
   try{buf=c.abuf||c._abuf0||(window.ensureMediaAudio?await ensureMediaAudio(c):null)}catch(e){buf=null}
  }

  // ٣) بناء المقاطع النهائية
  snap();
  const out=[];let cur=c.start,silentDropped=0;
  for(const sg of segs){
   let spans=[[sg.in,sg.in+sg.dur]];
   if(doSil&&buf&&window.silenceMap){
    try{
     const fake=Object.assign({},c,{buf:buf,p:Object.assign({},c.p,{in:0}),dur:buf.duration});
     const loud=silenceMap(fake,db,ms)||[];
     const cl=loud.map(([s,e])=>[Math.max(s,sg.in),Math.min(e,sg.in+sg.dur)]).filter(([s,e])=>e-s>.03);
     if(cl.length)spans=cl.map(([s,e])=>[Math.max(sg.in,s-pad),Math.min(sg.in+sg.dur,e+pad)]).filter(([s,e])=>e-s>.05);
     else {silentDropped++;spans=[]}
    }catch(e){}
   }
   for(const [s,e] of spans){
    const dur=e-s;if(dur<.05)continue;
    out.push(Object.assign({},c,{id:S.uid++,start:cur,dur:dur,p:Object.assign({},c.p,{in:s})}));
    cur+=dur;
   }
  }
  if(!out.length)return {cuts:cuts.length,clips:0,before:c.dur,after:0,silentDropped};

  S.clips=S.clips.filter(x=>x!==c).concat(out);
  S.sel=out[0].id;buildTL();insp();req();
  return {cuts:cuts.length,clips:out.length,before:c.dur,after:out.reduce((s,x)=>s+x.dur,0),silentDropped};
 }

 function acBuild(){
  const el=document.getElementById("insp");if(!el)return;
  const c=sel();
  const k=kindOf(c);
  // الكروت القديمة بتتشال — مصدر واحد لكل أداة
  const o1=el.querySelector("#acut");if(o1)o1.remove();
  const o2=el.querySelector("#scBox");if(o2)o2.remove();
  if(!k||el.querySelector("#acBox"))return;

  let h='<div id="acBox"><h3 style="margin-top:14px">'+IG('scissors',14)+' أوتو كات</h3>';
  if(k==="audio"){
   h+='<div class="ds-note">بيشيل الصمت من كليب الصوت ويلزق الكلام ورا بعضه.</div>';
   h+='<div class="row"><div><label>حد الصمت (dB)</label><input type="number" id="acDb" value="-40" min="-70" max="-15"></div><div><label>أقل مدة صمت (ث)</label><input type="number" id="acMs" value="0.4" step="0.1" min="0.1"></div><div><label>هامش قبل/بعد (مللي ث)</label><input type="number" id="acPad" value="80" step="10" min="0" max="2000"></div></div>';
   h+='<button id="acGo" style="width:100%;margin-top:8px">قص الصمت</button>';
   h+='<button id="acAll" style="width:100%;margin-top:6px">قص الصمت للتايم لاين كله</button>';
  }else if(k==="video"){
   h+='<div class="ds-note">بيقسّم الفيديو عند كل تغيير مشهد، وبعدها بيشيل الصمت من صوت الكليب نفسه ويلزق الكلام ورا بعضه.</div>';
   h+='<label>حساسية كشف المشاهد</label><input type="range" id="acSens" min="0" max="100" step="5" value="50">';
   h+='<label><input type="checkbox" id="acSil" checked style="width:auto"> شيل الصمت كمان (من صوت الفيديو)</label>';
   h+='<div class="row"><div><label>حد الصمت (dB)</label><input type="number" id="acDb" value="-40" min="-70" max="-15"></div><div><label>أقل مدة صمت (ث)</label><input type="number" id="acMs" value="0.4" step="0.1" min="0.1"></div><div><label>هامش قبل/بعد (مللي ث)</label><input type="number" id="acPad" value="80" step="10" min="0" max="2000"></div></div>';
   h+='<label><input type="checkbox" id="acGrad" checked style="width:auto"> كشف الانتقالات التدريجية (fade/dissolve)</label>';
   h+='<div class="row" style="margin-top:8px"><button id="acGo">أوتو كات</button><button id="acSc">كشف مشاهد بس</button></div>';
  }else{
   h+='<div class="ds-note">الأداة دي بتشتغل على كليب صوت (قص الصمت) أو كليب فيديو (كشف المشاهد + قص الصمت). العنصر المحدد مش واحد منهم.</div>';
  }
  h+=`<div id="acOut" class="ds-note" style="margin-top:6px">${lastMsg}</div></div>`;
  el.insertAdjacentHTML("beforeend",h);

  const val=id=>{const e=document.getElementById(id);return e?e.value:undefined};
  const chk=id=>{const e=document.getElementById(id);return e?e.checked:false};

  const go=document.getElementById("acGo");
  if(go)go.onclick=async()=>{
   if(k==="audio"){
    try{
     const before=S.clips.filter(x=>x.type==="audio").length;
     await autoSilence(c,+(val("acDb")||-40),+(val("acMs")||0.4),+(val("acPad")==null?80:+val("acPad")),false);
     const after=S.clips.filter(x=>x.type==="audio");
     if(after.length!==before)say("قص الصمت: "+after.length+" مقطع · المدة بقت "+after.reduce((s,x)=>s+x.dur,0).toFixed(2)+" ث");
    }catch(e){say("فشل: "+e.message)}
    return;
   }
   say("بيحلّل…");
   try{
    const r=await autoCut(c,{sens:+(val("acSens")||50),silence:chk("acSil"),db:+(val("acDb")||-40),ms:+(val("acMs")||0.4),pad:+(val("acPad")==null?80:+val("acPad")),gradual:chk("acGrad")});
    if(!r.clips)return say("مفيش حاجة اتقسمت — جرّب حساسية أعلى");
    say("أوتو كات: "+r.cuts+" قطع مشهد · "+r.clips+" مقطع · المدة "+(+r.before.toFixed(2))+" → "+(+r.after.toFixed(2))+" ث"+(r.silentDropped?(" · "+r.silentDropped+" مقطع صامت اتشال"):""));
   }catch(e){say("فشل: "+e.message)}
  };

  const allB=document.getElementById("acAll");
  if(allB)allB.onclick=async()=>{
   try{
    const keep=(S.clips||[]).filter(x=>x.type==="audio"||(x.type==="media"&&(x.abuf||x._abuf0))).length;
    if(!keep)return say("مفيش كليب صوت على التايم لاين");
    const before=(S.clips||[]).filter(x=>x.type==="audio").reduce((s,x)=>s+x.dur,0);
    await autoSilence(c,+(val("acDb")||-40),+(val("acMs")||0.4),(val("acPad")==null?80:+val("acPad")),true);
    const after=(S.clips||[]).filter(x=>x.type==="audio");
    say("التايم لاين كله: "+after.length+" مقطع · المدة "+before.toFixed(2)+" → "+after.reduce((s,x)=>s+x.dur,0).toFixed(2)+" ث");
   }catch(e){say("فشل: "+e.message)}
  };

  const sc=document.getElementById("acSc");
  if(sc)sc.onclick=async()=>{
   say("بيحلّل…");
   try{
    const r=await SCENE.run(c,{sens:+(val("acSens")||50),gradual:chk("acGrad")});
    say(r.cuts.length?("كشف مشاهد: "+r.cuts.length+" قطع — "+r.clips.length+" مقطع"):("مفيش قطع فوق الحساسية دي ("+r.samples+" عيّنة)"));
   }catch(e){say("فشل: "+e.message)}
  };
 }
 const _insp0=insp;
 window.insp=function(){_insp0();try{acBuild()}catch(e){}};
 try{const _h=document.getElementById("insp");if(_h)new MutationObserver(function(){try{acBuild()}catch(e){}}).observe(_h,{childList:true,subtree:true})}catch(e){}

 window.AUTOCUT={autoCut,kindOf};
})();
