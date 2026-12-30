// ===== السيكوينسات المتداخلة (Nested sequences) =====
// تحدد كليبات وتجمعها في سيكوينس واحد بيظهر كليب واحد في التايم لاين،
// وتدخل جواه تعدّل براحتك، وأي تعديل بيظهر بره فورًا. السيكوينس بيتحفظ مع المشروع.
// كود أصلي، مفيش مكتبات.
(function(){
 if(window.NEST)return;
 const CV=document.createElement("canvas");
 let depth=0;
 const chain=[];   // سلسلة السيكوينسات اللي بتترندر دلوقتي (لمنع الدواير)
 const list=()=>{if(!Array.isArray(S.seqs))S.seqs=[];return S.seqs};
 const byId=id=>list().find(s=>s.id===id);
 const path=()=>{if(!Array.isArray(S.seqPath))S.seqPath=[];return S.seqPath};
 const stack=[];   // سياق التايم لاين الخارجي وقت الدخول

 function paint(ctx,c,t,w,h,P,lt){
  const sq=byId(c.seqId);if(!sq||depth>=6||chain.indexOf(sq.id)>=0)return;
  const off=(P&&P.in)||0,inner=lt-off;
  if(inner<0||inner>=sq.dur)return;
  const sc=Math.min(1,CS||1);
  const cw=Math.max(2,Math.round(w*sc)),chh=Math.max(2,Math.round(h*sc));
  if(CV.width!==cw||CV.height!==chh){CV.width=cw;CV.height=chh}
  const g=CV.getContext("2d");g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cw,chh);
  const save={c:S.clips,tr:S.tracks,d:S.dur,ck:S.camK};
  S.clips=sq.clips;S.tracks=sq.tracks;S.dur=sq.dur;S.camK=sq.camK||[];
  depth++;chain.push(sq.id);
  try{draw(g,inner,w,h,sc,{})}catch(e){}
  chain.pop();depth--;
  S.clips=save.c;S.tracks=save.tr;S.dur=save.d;S.camK=save.ck;
  const k=(P&&P.fit==="contain"?Math.min:Math.max)(w/cw,h/chh);
  ctx.drawImage(CV,w/2-cw*k/2,h/2-chh*k/2,cw*k,chh*k);
 }

 const clone=o=>JSON.parse(JSON.stringify(o));
 function stripMedia(c){const o=clone(c);delete o.el;delete o.buf;delete o.rb;delete o.abuf;delete o.srcFile;delete o._nrDone;o.mediaName=o.mediaName||c.name;return o}
 const endOf=cl=>cl.reduce((m,c)=>Math.max(m,c.start+c.dur),0);

 function make(){
  const sel=mselList();if(!sel.length)return toast("حدد كليب أو أكتر الأول");
  const t0=Math.min(...sel.map(c=>c.start));
  const name="سيكوينس "+(list().length+1);
  const sq={id:"sq"+(S.uid++),name,dur:0,clips:sel.map(c=>{const o=stripMedia(c);o.start=+(o.start-t0).toFixed(3);return o}),tracks:clone(S.tracks),camK:[]};
  sq.dur=+endOf(sq.clips).toFixed(3);
  const ids=new Set(sel.map(c=>c.id));
  const track=Math.min(...sel.map(c=>c.track));
  S.clips=S.clips.filter(c=>!ids.has(c.id));
  const nid=S.uid++;
  S.clips.push({id:nid,type:"seq",track,seqId:sq.id,start:+t0.toFixed(3),dur:sq.dur,name,p:{fit:"cover",op:1}});
  list().push(sq);
  S.sel=nid;S.msel=[nid];S.dur=Math.max(S.dur,endOf(S.clips));
  snap();buildTL();insp();req();S.dirty=true;
  toast("اتعمل «"+name+"» — دوس عليه دبل كليك تدخل جواه");
  return sq.id;
 }

 function enter(id){
  const sq=byId(id);if(!sq)return toast("السيكوينس مش موجود");
  if(path().includes(id))return toast("مش ممكن سيكوينس يدخل جواه");
  path().push(id);
  stack.push({clips:S.clips,tracks:S.tracks,dur:S.dur,camK:S.camK,t:S.t});
  S.clips=sq.clips;S.tracks=sq.tracks;S.dur=sq.dur;S.camK=sq.camK||[];
  S.seqCur=id;S.sel=null;S.msel=[];S.t=0;S.playing=false;
  buildTL();insp();req();crumb();toast("داخل «"+sq.name+"» — ارجع بالسهم");
 }

 function leave(){
  if(!path().length)return;
  const id=path().pop();
  const sq=byId(id);
  if(sq){
   sq.clips=S.clips;sq.tracks=S.tracks;sq.camK=S.camK||[];
   sq.dur=+endOf(S.clips).toFixed(3);
   // كل كليب سيكوينس في المستوى الأعلى بياخد المدة الجديدة
   const syncIn=arr=>arr.forEach(c=>{if(c.type==="seq"&&c.seqId===id)c.dur=sq.dur});
   syncIn(S.clips);
   list().forEach(s=>syncIn(s.clips));
  }
  S.seqCur=path().length?path()[path().length-1]:null;
  const ctx=stack.pop()||{clips:S.clips,tracks:S.tracks,dur:S.dur,camK:S.camK,t:0};
  S.clips=ctx.clips;S.tracks=ctx.tracks;S.dur=ctx.dur;S.camK=ctx.camK;
  S.sel=null;S.msel=[];S.t=Math.min(ctx.t||0,S.dur);buildTL();insp();req();crumb();
 }

 function explode(){
  const c=sel();if(!c||c.type!=="seq")return toast("اختار كليب سيكوينس");
  const sq=byId(c.seqId);if(!sq)return;
  snap();
  const at=c.start,tr=c.track;
  S.clips=S.clips.filter(x=>x.id!==c.id);
  sq.clips.forEach(x=>{const o=clone(x);o.id=S.uid++;o.start=+(at+o.start).toFixed(3);o.track=tr;S.clips.push(o)});
  S.dur=Math.max(S.dur,endOf(S.clips));
  S.sel=null;S.msel=[];buildTL();insp();req();S.dirty=true;toast("اتفك السيكوينس على التايم لاين");
 }

 function fix(){
  // بعد فتح مشروع: نرجّع ربط الميديا جوه كل سيكوينس
  list().forEach(s=>{const save={c:S.clips,tr:S.tracks,d:S.dur,ck:S.camK};
   S.clips=s.clips;S.tracks=s.tracks;S.dur=s.dur;
   try{if(typeof relink==="function")relink()}catch(e){}
   s.clips=S.clips;S.clips=save.c;S.tracks=save.tr;S.dur=save.d;S.camK=save.ck});
 }

 // ---- واجهة ----
 function crumb(){
  let el=document.getElementById("nestCrumb");
  const nb=document.getElementById("nestBtn");if(nb)nb.style.display=path().length?"none":"";
  if(!path().length){if(el)el.remove();return}
  if(!el){el=document.createElement("div");el.id="nestCrumb";
   el.style.cssText="position:static;display:flex;gap:6px;align-items:center;font:700 11px/1 Cairo,sans-serif;color:#fff;background:#0007;border:1px solid #ffffff33;border-radius:8px;padding:3px 6px";
   const bar=document.getElementById("tlbar");if(bar)bar.appendChild(el);else document.body.appendChild(el)}
  const sq=byId(S.seqCur);
  el.innerHTML="";
  const b=document.createElement("button");b.type="button";b.textContent="↩ بره";b.style.cssText="font:700 11px/1 Cairo,sans-serif;color:#0b0d16;background:#6c8cff;border:0;border-radius:6px;padding:4px 7px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();leave()};
  const s=document.createElement("span");s.textContent="داخل: "+(sq?sq.name:"سيكوينس");
  el.append(b,s);
 }
 function btn(){
  const bar=document.getElementById("tlbar");if(!bar||document.getElementById("nestBtn"))return;
  const b=document.createElement("button");b.id="nestBtn";b.type="button";b.textContent="⧉ سيكوينس";
  b.title="اجمع الكليبات المحددة في سيكوينس متداخل (دبل كليك على كليب السيكوينس تدخل جواه)";
  /* مكانه في شريط أدوات التايم لاين، مش فوق أزرار التشغيل */
  /* جوّه المعاينة بس على الحرف الجانبي في نص الارتفاع — بعيد عن أزرار التشغيل اللي تحت */
  b.style.cssText="position:absolute;top:50%;right:6px;transform:translateY(-50%);z-index:9;display:inline-flex;align-items:center;justify-content:center;min-width:78px;height:22px;box-sizing:border-box;white-space:nowrap;font:700 11px/1 Cairo,sans-serif;color:#fff;background:#0009;border:1px solid #ffffff33;border-radius:8px;padding:0 8px;cursor:pointer";
  b.onclick=ev=>{ev.stopPropagation();make()};
  const stage=document.getElementById("stage");
  if(stage)stage.appendChild(b);else bar.appendChild(b);
 }
 function init(){
  btn();
  // دبل كليك على كليب سيكوينس = ادخل جواه
  addEventListener("dblclick",e=>{
   const lane=e.target&&e.target.closest&&e.target.closest(".clip,[data-id]");
   if(!lane)return;
   const id=+(lane.dataset.id||lane.dataset.cid||0);
   const c=S.clips.find(x=>x.id===id);
   if(c&&c.type==="seq"){e.preventDefault();enter(c.seqId)}
  },true);
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){const c=sel();if(!c||c.type!=="seq")return;const el=document.getElementById("insp");if(!el)return;
   const sq=byId(c.seqId);
   el.insertAdjacentHTML("beforeend","<h3 style='margin-top:14px'>⧉ سيكوينس</h3><div class='row'><b style='flex:1'>"+(sq?sq.name:"مفقود")+"</b></div><div class='row'><button id='nstOpen'>افتح جواه</button><button id='nstEx'>فك على التايم لاين</button></div><div class='row'><label>نقطة البداية جوه السيكوينس (ث)</label><input id='nstIn' type='number' step='0.1' min='0' value='"+(c.p.in||0)+"'></div>");
   const o=document.getElementById("nstOpen"),x=document.getElementById("nstEx"),i=document.getElementById("nstIn");
   if(o)o.onclick=()=>enter(c.seqId);
   if(x)x.onclick=()=>explode();
   if(i)i.onchange=()=>{snap();c.p.in=Math.max(0,Math.min(sq?sq.dur:c.dur,+i.value||0));req();buildTL();S.dirty=true};
  });
  addEventListener("keydown",e=>{const t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
   if(e.key==="Escape"&&path().length){e.preventDefault();leave()}},true);
 }
 if(document.readyState==="loading")addEventListener("DOMContentLoaded",()=>setTimeout(init,200));else setTimeout(init,200);
 setTimeout(init,1200);
 window.NEST={paint,make,enter,leave,explode,fix,get path(){return path()},list,byId};
})();
