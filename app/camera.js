/* ================= SCENE CAMERA (stage 1) ================= */
const CAM=(()=>{
 /* وضع الكاميرا: «لكل كليب» افتراضيًا، و«للمشروع» للمشاريع القديمة اللي فيها كيفريمات كاميرا.
    التعديل بيروح للكليب المحدد، والقرار وقت الرسم مابيعتمدش على التحديد (عشان ما يتسرّبش). */
 const clipMode=()=>{try{const m=S.camMode;if(m)return m==="clip";return !((S.camK&&S.camK.length)||(S.camK3&&S.camK3.length))}catch(e){return true}};
 /* التعديل بيروح للكليب المحدد في كل الأوضاع — حتى في مشروع قديم فيه كاميرا للمشروع،
    عشان تعديل كليب ما يغيّرش كاميرا المشروع من غير ما تطلب ده صريح. من غير تحديد = كاميرا المشروع. */
 const tgt=()=>{try{const c=(typeof sel==="function")?sel():null;return (c&&c.type!=="audio")?c:null}catch(e){return null}};
 const K=()=>{const c=tgt();if(c)return c.camK||(c.camK=[]);return S.camK||(S.camK=[])};
 const cur=()=>{const c=tgt();if(c)return c.cam||(c.cam={x:S.w/2,y:S.h/2,z:1,rot:0});return S.cam||(S.cam={x:S.w/2,y:S.h/2,z:1,rot:0})};
 const ease=u=>u*u*(3-2*u);
 /* نفس منطق الكيفريمات: الكاميرا بتعدّي على المفتاح الأوسط بسرعة متصلة (هيرميت
    بمشتق مركزي)، وتخفيف لطيف عند أول مفتاح وآخره. مفتاحين = نفس النعومة القديمة بالظبط. */
 function camSlope(s,j,key,dflt){const n=s.length;if(n<3||j<=0||j>=n-1)return 0;
  const dt=s[j+1].t-s[j-1].t;if(!(dt>1e-6))return 0;
  const v0=(s[j-1][key]===undefined?dflt:+s[j-1][key]),v1=(s[j+1][key]===undefined?dflt:+s[j+1][key]);
  const d0=(s[j][key]===undefined?dflt:+s[j][key])-v0, d1=v1-(s[j][key]===undefined?dflt:+s[j][key]);
  if(d0*d1<=0)return 0;
  let m=(v1-v0)/dt;
  const lim=3*Math.min(Math.abs(d0)/Math.max(1e-6,s[j].t-s[j-1].t),Math.abs(d1)/Math.max(1e-6,s[j+1].t-s[j].t));
  if(Math.abs(m)>lim)m=(m<0?-lim:lim);
  return m}
 function at(t,k){
  k=k||S.camK||[];if(!k.length)return null;
  const s=k.slice().sort((a,b)=>a.t-b.t);
  if(t<=s[0].t)return Object.assign({},s[0]);
  const L=s[s.length-1];if(t>=L.t)return Object.assign({},L);
  for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1];
   if(t>=a.t&&t<=b.t){
    const dt=Math.max(1e-6,b.t-a.t),u=Math.max(0,Math.min(1,(t-a.t)/dt)),u2=u*u,u3=u2*u;
    const h00=2*u3-3*u2+1,h10=u3-2*u2+u,h01=-2*u3+3*u2,h11=u3-u2;
    const ch=(key,dflt)=>{const av=(a[key]===undefined?dflt:+a[key]),bv=(b[key]===undefined?dflt:+b[key]);
     const m0=(i===0)?0:camSlope(s,i,key,dflt),m1=(i===s.length-2)?0:camSlope(s,i+1,key,dflt);
     return h00*av+h10*dt*m0+h01*bv+h11*dt*m1};
    return{t,x:ch("x",S.w/2),y:ch("y",S.h/2),z:ch("z",1),rot:ch("rot",0)}}}
  return Object.assign({},L);
 }
 function kfAdd(){const c=cur();K().push({t:+(S.t||0).toFixed(3),x:c.x,y:c.y,z:c.z,rot:c.rot});K().sort((a,b)=>a.t-b.t);toast("كيفريم كاميرا عند "+S.t.toFixed(2)+" ث");ui()}
 function kfDel(){const k=K();let bi=-1,bd=9;for(let i=0;i<k.length;i++){const d=Math.abs(k[i].t-S.t);if(d<bd){bd=d;bi=i}}if(bi<0||bd>.35)return toast("مفيش كيفريم قريب من المؤشر");k.splice(bi,1);ui();toast("اتشال الكيفريم")}
 function reset(){const c=tgt();if(c){c.camK=[];c.cam={x:S.w/2,y:S.h/2,z:1,rot:0}}else{S.camK=[];S.cam={x:S.w/2,y:S.h/2,z:1,rot:0}}ui();req();toast("الكاميرا اتظبطت")}
 /* نسخ إعدادات الكاميرا لكليب تاني = نسخة مستقلة */
 function copyTo(dst){if(!dst)return false;const src=tgt();const k=(src?(src.camK||[]):(S.camK||[])).map(x=>Object.assign({},x));
  const cm=Object.assign({},(src?(src.cam||{}):(S.cam||{})));dst.camK=k;dst.cam=cm;return true}
 function applyProject(){const c=tgt();if(!c)return;S.camK=(c.camK||[]).map(x=>Object.assign({},x));S.cam=Object.assign({},c.cam||{});S.camMode="project";ui();req();toast("الكاميرا بقت للمشروع كله")}
 function useClip(){S.camMode="clip";ui();req();toast("الكاميرا بقت للكليب المحدد")}
 let mode=false;
 function setMode(v){mode=v;ui();toast(v?"وضع الكاميرا: اسحب = تحريك، عجلة = زوم":"وضع التحرير العادي")}
 function ui(){const p=document.getElementById("camP");if(!p)return;const c=cur();
  p.innerHTML='<div style="display:flex;align-items:center;gap:6px"><b style="font-size:12px;color:#fff">الكاميرا</b><span style="flex:1"></span><span style="font-size:10px;color:#8b9bb8">'+K().length+' كيفريم</span></div>'+
   '<div style="display:flex;gap:6px;margin-top:6px"><button id="cmMode" style="flex:1;padding:6px;border-radius:9px;border:1px solid '+(mode?"#4ade80":"#ffffff22")+';background:'+(mode?"#0b2a1c":"#0f1420")+';color:#dbe4f7;font-size:11px;cursor:pointer">'+(mode?"وضع الكاميرا: شغّال":"وضع الكاميرا")+'</button>'+
   '<button id="cmKf" style="flex:1;padding:6px;border-radius:9px;border:1px solid #38bdf8;background:#07222e;color:#bfe9ff;font-size:11px;cursor:pointer">+ كيفريم</button></div>'+
   '<div style="display:flex;gap:6px;margin-top:6px"><button id="cmClip" style="flex:1;padding:5px;border-radius:9px;border:1px solid '+(clipMode()?"#4ade80":"#ffffff22")+';background:'+(clipMode()?"#0b2a1c":"#0f1420")+';color:#dbe4f7;font-size:10.5px;cursor:pointer">كاميرا الكليب</button><button id="cmProj" style="flex:1;padding:5px;border-radius:9px;border:1px solid '+(!clipMode()?"#f59e0b":"#ffffff22")+';background:'+(!clipMode()?"#2a1c07":"#0f1420")+';color:#dbe4f7;font-size:10.5px;cursor:pointer">طبّق على المشروع كله</button></div>'+
   '<div style="display:flex;gap:6px;margin-top:6px"><button id="cmDel" style="flex:1;padding:5px;border-radius:9px;border:1px solid #ffffff22;background:#0f1420;color:#cbd6ea;font-size:11px;cursor:pointer">حذف كيفريم</button><button id="cmRst" style="flex:1;padding:5px;border-radius:9px;border:1px solid #ffffff22;background:#0f1420;color:#cbd6ea;font-size:11px;cursor:pointer">إعادة ضبط</button></div>'+
   '<div style="font-size:10px;color:#8b9bb8;margin-top:5px;direction:ltr">x '+Math.round(c.x)+' · y '+Math.round(c.y)+' · zoom '+c.z.toFixed(2)+'× · rot '+Math.round(c.rot*180/Math.PI)+'°</div>';
  const g=id=>document.getElementById(id);
  if(g("cmMode"))g("cmMode").onclick=()=>setMode(!mode);
  if(g("cmKf"))g("cmKf").onclick=kfAdd;
  if(g("cmDel"))g("cmDel").onclick=kfDel;
  if(g("cmRst"))g("cmRst").onclick=reset;
  if(g("cmClip"))g("cmClip").onclick=()=>useClip();
  if(g("cmProj"))g("cmProj").onclick=()=>applyProject();
 }
 function mount(){if(document.getElementById("camP"))return;const p=document.createElement("div");p.id="camP";
  p.style.cssText="position:fixed;left:8px;bottom:56px;z-index:40;width:212px;padding:8px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl";
  document.body.appendChild(p);
  const b=document.createElement("button");b.id="bCam";b.textContent="CAM";b.title="الكاميرا";b.style.cssText="height:30px;min-width:44px;padding:0 10px;border-radius:9px;border:1px solid #ffffff26;background:linear-gradient(160deg,#3a4170,#232850);color:#fff;font-size:11px;font-weight:800;cursor:pointer;margin-inline-start:6px;flex:0 0 auto";
  b.onclick=()=>{p.style.display=p.style.display==="none"?"":"none";ui()};
  /* شريط الأدوات بدل العوم فوق التايم لاين */
  {const host=document.getElementById("bQ");if(host&&host.parentNode)host.parentNode.insertBefore(b,host.nextSibling);else document.body.appendChild(b)}
  p.style.display="none";ui();
  // camera interaction on the preview canvas
  cv.addEventListener("pointerdown",e=>{
   if(!mode)return;
   e.stopImmediatePropagation();e.preventDefault();
   const r=cv.getBoundingClientRect(),sx=e.clientX,sy=e.clientY,c=cur(),x0=c.x,y0=c.y;
   const mv=ev=>{const k=(S.w/r.width)/c.z;c.x=x0-(ev.clientX-sx)*k;c.y=y0-(ev.clientY-sy)*k;req();ui()};
   const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up)};
   addEventListener("pointermove",mv);addEventListener("pointerup",up);
  },true);
  cv.addEventListener("wheel",e=>{
   if(!mode)return;e.preventDefault();
   const c=cur();c.z=Math.max(.2,Math.min(8,c.z*(e.deltaY>0?.92:1.08)));req();ui();
  },{passive:false,capture:true});
 }
 return {at,cur,kfAdd,kfDel,reset,setMode,ui,mount,copyTo,applyProject,useClip,clipMode,isMode:()=>mode};
})();
window.CAM=CAM;
/* mount بيلزمه S (بيقرأ مقاس الفريم). لو app.js لسه ما اشتغلش (بيتحمّل defer)
   كان بيرمي ReferenceError: S is not defined — فبنعيد المحاولة بهدوء. */
setTimeout(function(){try{CAM.mount()}catch(e){setTimeout(function(){try{CAM.mount()}catch(_){}} ,1200)}},500);
