/* ==========================================================
   Goby mon — PRO MOTION GRAPHICS & 3D STUDIO
   st-core.js — النواة المشتركة: سجل الأدوات، المشاريع، الكي فريمز،
   جسر الرسم داخل التايم لاين، وجسر التصدير.
   ========================================================== */
const STC={
 key:"goby.studio.v1", tools:{}, order:[],
 reg(def){this.tools[def.id]=def;this.order.push(def.id);return def},
 get(id){return this.tools[id]||null},
 manifest(){return (window.TOOLMAN||[])},
 list(){
  const out=[],seen=new Set();
  for(const e of this.manifest()){const t=this.tools[e.id];
   out.push(t||{id:e.id,name:e.name,cat:e.cat||"أدوات",desc:"",icon:"◆",stub:1,file:e.file});seen.add(e.id)}
  for(const id of this.order){const t=this.tools[id];if(t&&!seen.has(id))out.push(t)}
  return out.filter(Boolean)},
 drop(id){try{delete this.tools[id]}catch(e){}this.order=this.order.filter(x=>x!==id)},
 read(k,d){try{const v=JSON.parse(localStorage.getItem(this.key+"."+k)||"null");return v==null?d:v}catch(e){return d}},
 write(k,v){try{localStorage.setItem(this.key+"."+k,JSON.stringify(v))}catch(e){}},
 favs(){return this.read("fav",[])},
 isFav(id){return this.favs().indexOf(id)>=0},
 setFav(id,on){const f=this.favs().filter(x=>x!==id);if(on)f.unshift(id);this.write("fav",f)},
 recent(){return this.read("recent",[])},
 pushRecent(id){const r=this.recent().filter(x=>x!==id);r.unshift(id);this.write("recent",r.slice(0,8))},
 projects(){return this.read("projects",[])},
 saveProject(p){const all=this.projects();const i=all.findIndex(x=>x.id===p.id);p.ts=Date.now();
  if(i<0)all.unshift(p);else all[i]=p;this.write("projects",all.slice(0,40));return p},
 delProject(id){this.write("projects",this.projects().filter(x=>x.id!==id))},
 newId(){try{if(typeof S!=="undefined"&&S&&typeof S.uid==="number")return S.uid++}catch(e){}
  return Date.now()},
 clamp(v,a,b){return Math.max(a,Math.min(b,v))},
 ease(k,t){const E={lin:t=>t,smooth:t=>t*t*(3-2*t),in:t=>t*t*t,out:t=>1-Math.pow(1-t,3),back:t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)}};
  return (E[k]||E.lin)(STC.clamp(t,0,1))}
};

/* ---------- جسر الرسم داخل التايم لاين الرئيسي ---------- */
const STCLIP={
 cache:new Map(),dbg:{calls:0,off:0,renders:0,err:[]},
 /* مكتبة الأداة (three.js لأدوات 3D مثلًا) لازم تكون محمّلة قبل الرسم. الأداة لما المكتبة
    مش موجودة بترسم رسالة «مش محمّل» ويفضل الكليب ناقص — وده اللي كان بيحصل مع أي مشروع
    محفوظ فيه كليب 3D بيتفتح على طول. بنحمّلها مرة واحدة وبنطلب رسمة تانية بعدها. */
 libs:{},
 ensureLib(tool){
  if(!tool||!tool.libSrc||!tool.lib)return true;
  try{if(window[tool.lib])return true}catch(e){return true}
  if(this.libs[tool.libSrc])return false;
  this.libs[tool.libSrc]=1;
  try{
   const s=document.createElement("script");
   s.src=tool.libSrc;
   s.onload=()=>{this.libs[tool.libSrc]=0;
   /* المعاينة بتترسم عند الطلب، فمجرّد تحميل المكتبة مش كفاية: بنطلب رسمة كذا مرة
      لحد ما الأداة تلاقي مكتبتها وتطلع الكليب بدل رسالة «مش محمّل» */
   let n=0;const iv=setInterval(()=>{n++;try{if(window.S)window.S.dirty=true;if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}if(n>7)clearInterval(iv)},450);};
   s.onerror=()=>{this.libs[tool.libSrc]=0};
   document.head.appendChild(s);
  }catch(e){this.libs[tool.libSrc]=0}
  return false;
 },
 off(c){
  const tool=STC.get(c.st&&c.st.tool);
  if(!tool||tool.stub){this.need(c.st&&c.st.tool);return null}
  if(!this.ensureLib(tool))return null;
  let size={w:1080,h:1080};try{size=tool.size?tool.size(c.st.params):size}catch(e){}
  /* دقة رسم الأداة: ١ في التصدير، وأقل منها أثناء التشغيل — الكارت بيتحسب بالحجم الكامل كل فريم
     وهو معروض في كادر أصغر منه بكتير. الرسم نفسه هو نفس الكود، بس على كانفس أصغر. */
  const k=Math.max(.2,Math.min(1,+this.pq||1));
  const rw=Math.max(2,Math.round(size.w*k)), rh=Math.max(2,Math.round(size.h*k));
  const key=c.id+"|"+rw+"x"+rh;
  let e=this.cache.get(key);
  if(!e){const cv=document.createElement("canvas");cv.width=rw;cv.height=rh;
   const gl=document.createElement("canvas");gl.width=rw;gl.height=rh;
   e={cv,gl,ok:false};this.cache.set(key,e)}
  return {tool,size,cv:e.cv,gl:e.gl,entry:e};
 },
 draw(ctx,c,t,w,h,px,py){
  this.dbg.calls++;
  const o=this.off(c);if(!o){this.dbg.off++;return}
  let local=Math.max(0,t-(c.start||0));
  if(c.st&&c.st.rev)local=Math.max(0,(c.dur||1)-local);
  try{
   let sp=c.st.params;
   if(c.kf){let any=false;const cp=Object.assign({},sp);
    for(const k in c.kf){if(k.indexOf("st.")!==0)continue;if(!c.kf[k]||!c.kf[k].length)continue;cp[k.slice(3)]=kfVal(c,k,local);any=true}
    if(any)sp=cp}
   o.tool.render(o.gl,sp,local,c.st);
   const g2=o.cv.getContext("2d");
   g2.clearRect(0,0,o.cv.width,o.cv.height);
   g2.drawImage(o.gl,0,0,o.cv.width,o.cv.height);
   o.entry.ok=true;this.dbg.renders++;
   try{const dd=g2.getImageData(0,0,Math.min(80,o.cv.width),Math.min(80,o.cv.height)).data;let n=0;
    for(let i=3;i<dd.length;i+=4)if(dd[i]>8)n++;this.dbg.px=n}catch(e){this.dbg.px="err:"+e.message}
  }catch(e){this.dbg.err.push(String(e&&e.message||e));if(!o.entry.ok)return}
  const dw=(c.p&&c.p.w?c.p.w:.6)*w, dh=dw*o.size.h/o.size.w;
  ctx.drawImage(o.cv,px-dw/2,py-dh/2,dw,dh);
 },
 need(id){
  if(!id)return;this._need=this._need||{};
  if(this._need[id])return;this._need[id]=1;
  if(window.STU&&STU.loadTool)STU.loadTool(id).then(ok=>{this._need[id]=0;if(ok){try{if(window.reqFull)window.reqFull();else if(window.req)window.req()}catch(e){}}});
 },
 free(id){for(const k of [...this.cache.keys()])if(k.startsWith(id+"|"))this.cache.delete(k)},
 addToTimeline(proj){
  if(typeof S==="undefined"||typeof buildTL!=="function")return null;
  const tool=STC.get(proj.tool);if(!tool)return null;
  const size=tool.size?tool.size(proj.params):{w:1080,h:1080};
  let tr=S.tracks.find(t=>t.studio);
  if(!tr){tr={id:"t"+Date.now().toString(36),k:"media",n:"استوديو",studio:true};S.tracks.unshift(tr)}
  try{if(typeof snap==="function")snap()}catch(e){}
  const dur=Math.max(.5,proj.dur||5);
  let wf=.6;
  try{const pj=(S.w&&S.h)?S.w/S.h:0,ta=size.w/size.h;if(pj&&Math.abs(ta/pj-1)<.06)wf=1}catch(e){}
  const c={id:STC.newId(),type:"studio",track:tr.id,start:Math.max(0,S.t||0),dur,
   p:{x:.5,y:.5,sc:1,op:1,w:wf},st:{tool:proj.tool,params:JSON.parse(JSON.stringify(proj.params)),w:size.w,h:size.h}};
  S.clips.push(c);S.dur=Math.max(S.dur||0,c.start+dur);S.sel=c.id;S.dirty=true;
  try{buildTL();insp();req();toast("اتضاف للتايم لاين — تقدر تحركه وتغيّر حجمه")}catch(e){}
  return c;
 }
};

try{window.STC=STC;window.STCLIP=STCLIP}catch(e){}

/* ---------- تصدير لقطة PNG من أي أداة ---------- */
function stDownload(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
async function stExportPNG(canvas,name){return new Promise(res=>{canvas.toBlob(b=>{if(b){stDownload(b,name||"studio.png")}res(!!b)},"image/png")})}
