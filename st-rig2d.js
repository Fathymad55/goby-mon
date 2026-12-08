/* ==========================================================
   st-rig2d.js — شخصية 2D بعظام حقيقية (هيكل + IK + فيزياء)
   ========================================================== */
(function(){
const ID="rig2d", TAU=Math.PI*2, RAD=Math.PI/180;
const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
const lerp=(a,b,k)=>a+(b-a)*k;
const sm=k=>{k=clamp(k,0,1);return k*k*(3-2*k)};
const V=(x,y,z)=>({x:x||0,y:y||0,z:z||0});
const vadd=(a,b)=>V(a.x+b.x,a.y+b.y,a.z+b.z);
const vsub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z);
const vmul=(a,k)=>V(a.x*k,a.y*k,a.z*k);
const vdot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const vlen=a=>Math.sqrt(a.x*a.x+a.y*a.y+a.z*a.z);
const vnorm=a=>{const l=vlen(a)||1;return vmul(a,1/l)};
const vlerp=(a,b,k)=>V(lerp(a.x,b.x,k),lerp(a.y,b.y,k),lerp(a.z,b.z,k));
const vcross=(a,b)=>V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
function toW(l,yaw){const s=Math.sin(yaw),c=Math.cos(yaw);return V(l.x*s+l.z*c, l.y, l.x*c-l.z*s)}
function dirW(yaw){return V(Math.sin(yaw),0,Math.cos(yaw))}
function rightW(yaw){return V(Math.cos(yaw),0,-Math.sin(yaw))}

function hex2(c){
 if(Array.isArray(c))return c.slice(0,3);
 c=String(c||"#888");
 const mm=c.match(/^rgba?\(([^)]+)\)/);
 if(mm){const q=mm[1].split(",").map(x=>parseFloat(x)||0);return [q[0],q[1],q[2]];}
 c=c.replace("#","");
 if(c.length===3)c=c.split("").map(x=>x+x).join("");
 const n=parseInt(c.slice(0,6),16); if(isNaN(n))return [136,136,136];
 return [(n>>16)&255,(n>>8)&255,n&255];
}
function rgb(a){return "rgb("+clamp(Math.round(a[0]),0,255)+","+clamp(Math.round(a[1]),0,255)+","+clamp(Math.round(a[2]),0,255)+")"}
function mixC(a,b,k){const A=hex2(a),B=hex2(b);return rgb([lerp(A[0],B[0],k),lerp(A[1],B[1],k),lerp(A[2],B[2],k)])}
function shadeC(c,k,warm){const a=hex2(c),w=warm||0;return rgb([a[0]*k+w*26,a[1]*k+w*6,a[2]*k-w*18])}
function alpha(c,a){const A=hex2(c);return "rgba("+A[0]+","+A[1]+","+A[2]+","+a+")"}

const FACES={
 A:{skullW:1.00,jawW:1.00,jawL:1.00,chinW:1.00,soft:0,eyeGap:1.00,eyeSize:1.00,browW:1.00,browLen:1.00,noseW:1.00,mouthW:1.00,age:0},
 B:{skullW:0.94,jawW:0.92,jawL:1.09,chinW:0.93,soft:0,eyeGap:0.94,eyeSize:0.96,browW:0.88,browLen:0.94,noseW:0.90,mouthW:0.95,age:0},
 C:{skullW:1.06,jawW:1.08,jawL:0.91,chinW:1.12,soft:0,eyeGap:1.06,eyeSize:0.97,browW:1.40,browLen:1.06,noseW:1.14,mouthW:1.05,age:0},
 D:{skullW:1.02,jawW:1.00,jawL:1.03,chinW:1.02,soft:0,eyeGap:1.02,eyeSize:0.91,browW:1.15,browLen:1.04,noseW:1.20,mouthW:1.02,age:1},
 E:{skullW:0.94,jawW:0.86,jawL:0.94,chinW:0.80,soft:1,eyeGap:0.96,eyeSize:1.16,browW:0.58,browLen:0.80,noseW:0.80,mouthW:0.90,eyeShape:1,age:0},
 F:{skullW:1.01,jawW:0.92,jawL:0.90,chinW:0.86,soft:1,eyeGap:1.08,eyeSize:1.02,browW:0.70,browLen:0.90,noseW:1.02,mouthW:1.06,eyeShape:2,age:0},
 G:{skullW:1.06,jawW:0.89,jawL:0.85,chinW:0.80,soft:1,eyeGap:1.08,eyeSize:1.12,browW:0.50,browLen:0.82,noseW:0.86,mouthW:1.02,eyeShape:1,age:0},
 H:{skullW:0.96,jawW:0.99,jawL:1.01,chinW:0.95,soft:.4,eyeGap:0.96,eyeSize:0.92,browW:0.88,browLen:1.04,noseW:1.12,mouthW:0.92,eyeShape:2,age:0},
 I:{skullW:1.00,jawW:0.93,jawL:1.05,chinW:0.87,soft:1,eyeGap:1.02,eyeSize:1.00,browW:0.60,browLen:0.92,noseW:0.95,mouthW:1.05,eyeShape:1,age:1}};
const BASE_M={hipH:112,spine:32,chest:30,neck:13.4,headR:15.2,shoulder:22.6,upper:42,fore:38,hand:10.5,
 hipHalf:9.45,thigh:54,shin:50,ankle:9,footLen:31,eyeX:18,eyeY:-1};
/* نسب الشخصية = باراميتر. heads = طول الشخصية بالرؤوس (7.16 = الوضع الحالي، 3.15 = رسمة v5).
   كل المقاسات الخطية بتتدرّج من قيمة واحدة، والراس بتفضل زي ما هي فالنتيجة كارتون بأرجل أقصر. */
const HEADS_DEF=7.16, HEAD_REL=["eyeX","eyeY"];
function rigM(ch){
 const heads=(ch&&ch.heads)?+ch.heads:HEADS_DEF;
 const nonHead=BASE_M.hipH+BASE_M.spine+BASE_M.chest+BASE_M.neck;
 const s=(BASE_M.headR*2*(heads-1))/nonHead;
 const out={};
 for(const k in BASE_M) out[k]=(HEAD_REL.indexOf(k)>=0||k==="headR")?BASE_M[k]:BASE_M[k]*s;
 out.heads=heads; out.headScale=s;
 return out;
}
let M=rigM({});
let T_NOW=0;

function capPath(g,a,b,ra,rb){
 const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
 const nx=-dy/L,ny=dx/L,ux=dx/L,uy=dy/L;
 g.beginPath();
 g.moveTo(a.x+nx*ra,a.y+ny*ra);
 g.lineTo(b.x+nx*rb,b.y+ny*rb);
 g.quadraticCurveTo(b.x+ux*rb*1.35,b.y+uy*rb*1.35,b.x-nx*rb,b.y-ny*rb);
 g.lineTo(a.x-nx*ra,a.y-ny*ra);
 g.quadraticCurveTo(a.x-ux*ra*1.35,a.y-uy*ra*1.35,a.x+nx*ra,a.y+ny*ra);
 g.closePath();
}
function cap(g,a,b,ra,rb,fill,light,stroke,lw){
 capPath(g,a,b,ra,rb);
 if(light){
  const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1;
  const nx=-dy/L,ny=dx/L;
  const gr=g.createLinearGradient(a.x+nx*ra*.8+light.x*ra*.55,a.y+ny*ra*.8+light.y*ra*.55,a.x-nx*ra*.9,a.y-ny*ra*.9);
  gr.addColorStop(0,shadeC(fill,1.2));gr.addColorStop(.5,fill);gr.addColorStop(1,shadeC(fill,.6));
  g.fillStyle=gr;
 } else g.fillStyle=fill;
 g.fill();
 if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1.2;g.stroke()}
}

let FLATV=0;
function limbSil(g,cam,pts,rads,fill,L,stroke,lw,flat){
 const P=pts.map((p,i)=>{const q=cam.proj(p);return {x:q.x,y:q.y,r:Math.max(.8,rads[i]*q.s),vis:q.vis}});
 for(const q of P)if(!q.vis)return;
 const n=P.length, seg=[];
 for(let i=0;i<n-1;i++){
  const dx=P[i+1].x-P[i].x, dy=P[i+1].y-P[i].y, d=Math.hypot(dx,dy)||1;
  seg.push({nx:-dy/d, ny:dx/d, ux:dx/d, uy:dy/d});
 }
 const left=[], right=[];
 for(let i=0;i<n;i++){
  let nx,ny;
  if(i===0){nx=seg[0].nx;ny=seg[0].ny}
  else if(i===n-1){nx=seg[n-2].nx;ny=seg[n-2].ny}
  else{
   let ax=seg[i-1].nx+seg[i].nx, ay=seg[i-1].ny+seg[i].ny;
   const al=Math.hypot(ax,ay)||1; ax/=al; ay/=al;
   const c=ax*seg[i].nx+ay*seg[i].ny;
   const kk=1/Math.max(.58,c);
   nx=ax*kk; ny=ay*kk;
  }
  left.push({x:P[i].x+nx*P[i].r, y:P[i].y+ny*P[i].r});
  right.push({x:P[i].x-nx*P[i].r, y:P[i].y-ny*P[i].r});
 }
 g.beginPath();
 g.moveTo(left[0].x,left[0].y);
 for(let i=1;i<n;i++)g.lineTo(left[i].x,left[i].y);
 g.quadraticCurveTo(P[n-1].x+seg[n-2].ux*P[n-1].r*1.25,P[n-1].y+seg[n-2].uy*P[n-1].r*1.25,right[n-1].x,right[n-1].y);
 for(let i=n-2;i>=0;i--)g.lineTo(right[i].x,right[i].y);
 g.quadraticCurveTo(P[0].x-seg[0].ux*P[0].r*1.1,P[0].y-seg[0].uy*P[0].r*1.1,left[0].x,left[0].y);
 g.closePath();
 if(stroke==="__path")return;
 const mid=Math.floor(n/2), rr=Math.max(2,P[mid].r), lx=(L&&L.x)||-.7, ly=(L&&L.y)||-.7;
 if(FLATV){ g.fillStyle=fill; g.fill(); }
 else{
  const gr=g.createLinearGradient(P[mid].x+lx*rr,P[mid].y+ly*rr,P[mid].x-lx*rr*1.15,P[mid].y-ly*rr*1.15);
  if(flat){gr.addColorStop(0,shadeC(fill,1.06));gr.addColorStop(.5,fill);gr.addColorStop(1,shadeC(fill,.88))}
  else{gr.addColorStop(0,shadeC(fill,1.2));gr.addColorStop(.48,fill);gr.addColorStop(1,shadeC(fill,.62))}
  g.fillStyle=gr;g.fill();
 }
 if(stroke){g.strokeStyle=stroke;g.lineWidth=(lw||1)*(FLATV?1.9:1);g.stroke()}
}

function ik2(root,target,a,b,pole){
 let d=vsub(target,root), dist=vlen(d);
 const maxL=a+b-0.6, minL=Math.abs(a-b)+0.6;
 const dd=clamp(dist,minL,maxL);
 const dir=dist>0.001?vmul(d,1/dist):V(0,-1,0);
 let perp=vsub(pole,vmul(dir,vdot(pole,dir)));
 if(vlen(perp)<0.001){perp=vsub(V(0,0,1),vmul(dir,vdot(V(0,0,1),dir)))}
 perp=vnorm(perp);
 const cosA=clamp((a*a+dd*dd-b*b)/(2*a*dd),-1,1), sinA=Math.sqrt(Math.max(0,1-cosA*cosA));
 const mid=vadd(root,vadd(vmul(dir,a*cosA),vmul(perp,a*sinA)));
 const end=vadd(root,vmul(dir,dd));
 return {mid:mid,end:end};
}

const VIS={A:{w:1,o:1},E:{w:1.15,o:.62},I:{w:1.05,o:.5},O:{w:.72,o:.95},U:{w:.5,o:.7},M:{w:.62,o:.03},F:{w:.8,o:.24},N:{w:.72,o:.3},L:{w:.85,o:.45},S:{w:.9,o:.28}};
function arClass(ch){
 if(ch==="ا"||ch==="أ"||ch==="إ"||ch==="آ")return ["A",.12];
 if(ch==="و")return ["U",.11];
 if(ch==="ي"||ch==="ى")return ["I",.11];
 if(ch==="م"||ch==="ب")return ["M",.075];
 if(ch==="ف")return ["F",.08];
 if(ch==="ل"||ch==="ر"||ch==="ن")return ["L",.07];
 if("سصزثذشجطتدظضقك".indexOf(ch)>=0)return ["S",.07];
 if("عحخغهءئؤ".indexOf(ch)>=0)return ["A",.085];
 return ["N",.06];
}
function normAr(s){
 return String(s||"").replace(/[\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0670]/g,"")
  .replace(/[\u060C\u061B\u061F.,!?…:؛]/g,"،").replace(/\s+/g," ").trim();
}
function visemeTrack(text,rate){
 const s=normAr(text),out=[];let t=0;const r=clamp(rate||1,.5,2);let i=0;
 while(i<s.length){
  const ch=s[i];
  if(ch==="،"||ch===" "){t+=(ch==="،"?.24:.06)/r;i++;continue}
  if(/[\u0621-\u064A]/.test(ch)){
   const c=arClass(ch);let d=c[1]/r;
   if((ch==="ا"||ch==="و"||ch==="ي"||ch==="ى")&&i>0&&/[\u0621-\u064A]/.test(s[i-1]))d*=1.55;
   out.push({t0:t,t1:t+d,v:c[0],o:VIS[c[0]]?VIS[c[0]].o:.3});
   t+=d;i++;continue;
  }
  t+=.05;i++;
 }
 out.push({t0:t,t1:t+.12,v:"M",o:.03});
 return {list:out,dur:t};
}
function mouthAtTrack(track,localT){
 if(!track||!track.list||!track.list.length)return {v:"M",o:0,talk:false};
 if(localT<0||localT>track.dur)return {v:"M",o:0,talk:false};
 const L=track.list;let lo=0,hi=L.length-1,idx=-1;
 while(lo<=hi){const m=(lo+hi)>>1;if(L[m].t1<localT)lo=m+1;else{idx=m;hi=m-1}}
 const e=L[idx];if(!e)return {v:"M",o:0,talk:false};
 const k=clamp((localT-e.t0)/Math.max(.001,e.t1-e.t0),0,1);
 const env=Math.sin(Math.PI*k)*.32+.68;
 return {v:e.v,o:(e.o||0)*env,talk:true};
}
function mouthFromEnv(env,localT){
 if(!env||!env.length)return null;
 if(localT<0)return {v:"M",o:0,talk:false};
 let a=0,lo=0,mid=0,hi=0;
 for(let i=0;i<env.length;i++){const e=env[i];if(e.t<=localT){a=e.a||0;lo=e.lo||0;mid=e.mid||0;hi=e.hi||0}else break}
 if(a<.045)return {v:"M",o:0,talk:false};
 let v="A";
 if(lo>mid*1.25&&lo>hi*1.1)v="O";
 else if(hi>mid*1.15&&hi>lo*1.1)v="E";
 return {v:v,o:clamp(a*1.6,0,1),talk:true};
}
function analyzeBuffer(buf){
 const ch=buf.numberOfChannels>1?(buf.getChannelData(0).length>buf.getChannelData(1).length?buf.getChannelData(0):buf.getChannelData(1)):buf.getChannelData(0);
 const sr=buf.sampleRate, hop=Math.max(1,Math.round(sr/60)), out=[];
 let lp1=0,lp2=0,hp=0,prev=0;
 for(let i=0;i<ch.length;i+=hop){
  let sum=0,n=0,lo=0,hi=0;
  for(let j=i;j<Math.min(ch.length,i+hop);j++){
   const s=ch[j];sum+=s*s;n++;
   lp1+=(s-lp1)*0.02; lp2+=(lp1-lp2)*0.06;  // low band
   const h=s-prev; prev=s; hp+=(h-hp)*0.5;   // high band
   lo+=lp2*lp2; hi+=hp*hp;
  }
  const a=Math.sqrt(sum/Math.max(1,n));
  out.push({t:i/sr,a:Math.min(1,a*3.2),lo:Math.sqrt(lo/Math.max(1,n))*8,mid:Math.min(1,a*2),hi:Math.sqrt(hi/Math.max(1,n))*6});
 }
 return out;
}

/* ---------- الحركة: مقاطع (مشي/لف/كلام/إشارة…) ---------- */
const EXPRS={
 auto:null,
 neutral:{eye:1,brow:0,mouthCurve:.2,mouthW:1,mouthH:1,teeth:.45},
 talk:{eye:.95,brow:.14,mouthCurve:.28,wide:1.0,open:.34,mouthW:1,mouthH:1,teeth:.5},
 smile:{eye:.96,brow:.35,mouthCurve:.75,blush:.25,squint:.16,tilt:.08,cheek:.55,wide:1.07,open:.32,mouthW:1.05,mouthH:1,teeth:.55},
 laugh:{eye:.22,brow:.55,mouthCurve:.95,blush:.45,squint:.5,cheek:.85,wide:1.14,open:.45,mouthW:1.08,mouthH:1.15,teeth:.6,tongue:1},
 sad:{eye:.82,brow:-.6,mouthCurve:-.7,tilt:-.55,cheek:-.3,wide:.92,squint:.12,mouthW:.92,mouthH:.85,teeth:0},
 angry:{eye:.86,brow:-.85,mouthCurve:-.45,tilt:.7,cheek:-.35,wide:1.02,squint:.34,mouthW:1,mouthH:1,teeth:.45},
 surprise:{eye:1.25,brow:.8,mouthCurve:.05,tilt:.15,wide:.9,open:.32,mouthW:.6,mouthH:1.6,teeth:0},
 think:{eye:.76,brow:.42,mouthCurve:.05,tilt:.3,wide:.95,mouthW:.95,mouthH:.9,teeth:0},
 cry:{eye:.7,brow:-.75,mouthCurve:-.62,tilt:-.5,cheek:-.25,wide:1.00,squint:.32,tears:1,blush:.2,mouthW:.88,mouthH:.9,teeth:0},
 hurt:{eye:.45,brow:-.9,mouthCurve:-.5,tilt:.5,cheek:-.4,wide:.86,squint:.55,open:.3,mouthW:.85,mouthH:.9,teeth:0},
 shy:{eye:.6,brow:.3,mouthCurve:.55,blush:.65,squint:.3,cheek:.4,mouthW:.9,mouthH:.85,teeth:.35}};
const LOOKS={
 f_hijab:{skin:"#dcae86",bodyType:"woman",face:"F",hairColor:"#241a16",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.62,hijab:1,hijabColor:"#5b6684",shirt:"#7d93b4",pants:"#2b3350",hairStyle:"none"},
 f_hair:{skin:"#f2cdb0",bodyType:"woman",face:"E",hairColor:"#3a2418",lip:"#a8595a",top:"shirt",bottom:"trousers",sleeve:.6,hairStyle:"long",shirt:"#b06a76",pants:"#39405a"},
 f_abaya:{face:"G",hairColor:"#241a16",bodyType:"woman",top:"shirt",bottom:"trousers",sleeve:.85,hijab:1,hijabColor:"#5b6684",shirt:"#6f7f63",pants:"#2a2f3c",hairStyle:"none"},
 f_dress:{face:"G",hairColor:"#241a16",bodyType:"woman",top:"sweater",bottom:"skirt",sleeve:.55,pants:"#4a3a52",shirt:"#8d4a63"},
 f_openabaya:{face:"H",hairColor:"#1d1512",bodyType:"woman",top:"sweater",bottom:"trousers",sleeve:.80,pants:"#2a3040",shirt:"#8e3a3a",hijab:1,hijabColor:"#3d4256",hairStyle:"none"},
 f_lace:{face:"I",hairColor:"#2a1c15",bodyType:"woman",top:"sweater",bottom:"trousers",sleeve:.75,pants:"#1f4a3a",shirt:"#d8c9a8",hijab:1,hijabColor:"#5a4f66",hairStyle:"none"},
 m_bisht:{skin:"#d9a273",bodyType:"man",face:"C",top:"shirt",bottom:"trousers",sleeve:.6,shirt:"#b8a06e",pants:"#3a3f52",beard:1},
 m_casual:{skin:"#e8b98f",bodyType:"man",face:"A",top:"shirt",bottom:"trousers",sleeve:.55,shirt:"#4a7ec4",pants:"#333a4d"},
 m_suit:{skin:"#f0c9a8",bodyType:"man",face:"B",top:"jacket",bottom:"trousers",sleeve:.85,shirt:"#22293d",shirt2:"#f2f4f8",pants:"#22293d"},
 m_galabeya:{skin:"#e3bb98",bodyType:"man",face:"D",brow:"#8d8983",top:"shirt",bottom:"trousers",sleeve:.55,shirt:"#4a7a6a",pants:"#33384a",beard:1}
};
const ACTS={bend:"انحناء",fall:"وقوع",idle:"وقوف",walk:"مشي",run:"جري",turn:"لف",talk:"كلام",wave:"تلويح",point:"إشارة",shrug:"استغراب",think:"تفكير",jump:"نط",sit:"قعدة",explain:"شرح بإيدين",drink:"شرب",puff:"شفط",hit:"خبطة"};
function resolveSeq(p,t){
 const seq=(p.seq&&p.seq.length)?p.seq:[{t:0,dur:999,act:"idle"}];
 let x=0,z=0,yaw=0,cur=seq[0];
 for(let i=0;i<seq.length;i++){
  const s=seq[i];
  const x1=(s.x1!=null)?s.x1:((s.x0!=null)?s.x0:x);
  const z1=(s.z1!=null)?s.z1:((s.z0!=null)?s.z0:z);
  const yaw1=(s.yaw1!=null)?s.yaw1:((s.yaw0!=null)?s.yaw0:yaw);
  if(t>=s.t+s.dur){x=x1;z=z1;yaw=yaw1;continue}
  if(t<s.t){break}
  const x0=(s.x0!=null)?s.x0:x, z0=(s.z0!=null)?s.z0:z, yaw0=(s.yaw0!=null)?s.yaw0:yaw;
  const u=clamp((t-s.t)/Math.max(.001,s.dur),0,1);
  const mode=s.ease||"smooth";
  const e=mode==="lin"?u:mode==="in"?u*u:mode==="out"?1-(1-u)*(1-u)
   :mode==="back"?(1+2.4*Math.pow(u-1,3)+1.4*Math.pow(u-1,2)):sm(u);
  const dx=x1-x0, dyaw=yaw1-yaw0, sg=(dx!==0?Math.sign(dx):(dyaw!==0?Math.sign(dyaw):0));
  const anticAmt=(s.antic===false||mode==="lin")?0:(s.antic==null?1:clamp(s.antic,0,2));
  const ant=anticAmt*Math.sin(Math.PI*clamp(u/.24,0,1));
  const antBack=Math.min(Math.abs(dx)*.14,11)*ant;
  let settle=0,settleAge=null;
  if(i>0){
   const pv=seq[i-1], age=t-s.t;
   if(age<1.2){
    const px1=(pv.x1!=null)?pv.x1:((pv.x0!=null)?pv.x0:0), px0=(pv.x0!=null)?pv.x0:px1;
    const amp=clamp(Math.abs(px1-px0)/140,0,1)+clamp(Math.abs(((pv.yaw1!=null?pv.yaw1:0)-(pv.yaw0!=null?pv.yaw0:0)))/120,0,.6);
    settle=amp*Math.exp(-5.2*age)*Math.sin(age*16.5); settleAge=age;
   }
  }
  return {x:lerp(x0,x1,e)-sg*antBack,z:lerp(z0,z1,e),yaw:lerp(yaw0,yaw1,e),act:s.act||"idle",
   phase:t-s.t,dur:s.dur,u:u,seg:s,x0:x0,x1:x1,yaw0:yaw0,yaw1:yaw1,
   ant:ant,settle:settle,settleAge:settleAge,easeMode:mode,
   v:Math.abs(x1-x0)/Math.max(.05,s.dur)};
 }
 return {x:x,z:z,yaw:yaw,act:(cur.act||"idle"),phase:t-cur.t,dur:cur.dur,u:1,seg:cur,x0:x,x1:x,yaw0:yaw,yaw1:yaw,v:0};
}
function gaitFoot(ph,S,lift){
 ph=((ph%1)+1)%1;
 const sf=.62;
 if(ph<sf){const u=ph/sf;return {x:S*.5-S*u,lift:0}}
 const u=(ph-sf)/(1-sf);
 return {x:-S*.5+S*sm(u),lift:Math.sin(Math.PI*u)*lift};
}

function buildPose(p,t){
 T_NOW=t||0;
 M=rigM(p&&p.char);
 const chU=M.hipH+M.spine+M.chest+M.neck+2*M.headR, hS=chU/217.8;
 // ارتفاع القعدة من الكرسي اللي في المشهد، ومقاسه بيتدرّج مع طول الشخصية
 if(p&&p.char&&p.scene&&p.scene.props){
  const SEAT={chair:48,sofa:44,bench:46};
  let best=null;
  for(const q of p.scene.props){ if(SEAT[q.type]!=null){best=q;break} }
  if(best)p.char.seatY=SEAT[best.type]*(best.s||1)*hS;
 }
 if(p.char&&p.char.look&&LOOKS[p.char.look])p=Object.assign({},p,{char:Object.assign({},p.char,LOOKS[p.char.look])});
 const S=resolveSeq(p,t);
 const S2=resolveSeq(p,Math.max(0,t-.085)), S3=resolveSeq(p,Math.max(0,t-.17));
 const BT=({man:{h:1,bd:1,head:1,sh:1,hip:1,bust:0,belly:.5},woman:{h:.95,bd:.88,head:1.02,sh:.9,hip:1.12,bust:1,belly:0,nails:1,lips:"#b8384f",makeup:1},child:{h:.72,bd:.94,head:1.32,sh:.84,hip:.94,bust:0,belly:.7}})[(p.char&&p.char.bodyType)||"man"]||{h:1,bd:1,head:1,sh:1,hip:1,bust:0,belly:.5};
 const h=clamp((p.char.height||1)*BT.h,.5,1.6), bd=clamp((p.char.build||1)*BT.bd,.6,1.5);
 const yawDeg=(p.dir&&(p.dir.auto===0||p.dir.auto===false))?(p.dir.yaw||0):S.yaw;
 const yaw=yawDeg*RAD, act=S.act, ph=S.phase;
 const legA=(M.thigh+M.shin)*h, hipH=M.hipH*h;
 const shY=(hipH+M.spine*h+M.chest*h);
 const expr=Object.assign({brow:0,eye:1,mouthCurve:.25},S.seg&&S.seg.expr||{});
 let bob=0,sway=0,lean=0,bodyY=0,chestYaw=0,headNod=0,headYawRel=0,headTilt=0,talkAmt=0;
 let fL={x:0,y:M.ankle*h,z:-M.hipHalf*h}, fR={x:0,y:M.ankle*h,z:M.hipHalf*h};
 let hL={x:5,y:hipH*.80,z:-M.shoulder*h*.80*bd}, hR={x:5,y:hipH*.80,z:M.shoulder*h*.80*bd};
 let footDirL=0,footDirR=0;
 const T=t;

 if(act==="walk"||act==="run"){
  const run=act==="run";
  const v=Math.max(28,S.v*(run?1.9:1));
  const stride=clamp(v*(run?.62:.66),.52*legA,.78*legA);
  const Tc=stride/Math.max(20,v);
  const phi=(ph/Math.max(.08,Tc))%1;
  const gL=gaitFoot(phi,stride,(run?.2:.13)*legA);
  const gR=gaitFoot(phi+.5,stride,(run?.2:.13)*legA);
  fL.x=gL.x;fL.y=M.ankle*h+gL.lift;
  fR.x=gR.x;fR.y=M.ankle*h+gR.lift;
  bob=-Math.cos(TAU*2*phi)*(run?1.8:1.1)*h;
  /* الرجل لازم تكون أطول من المسافة اللي بتخطيها: الحوض ينزل شوية
     عشان الرجل تتحرك لقدام وورا من غير ما الـIK يقص الخطوة */
  bodyY=-legA*(run?.035:.040);
  sway=Math.sin(TAU*phi)*(run?.8:1.3)*h;
  lean=(run?.16:.055)*h;
  chestYaw=Math.sin(TAU*phi)*(run?9:5)*RAD;
  headNod=Math.sin(TAU*2*phi)*(run?2.6:1.4)*RAD;
  const sw=(run?.95:.92);
  hL.x=-gL.x*sw; hR.x=-gR.x*sw;
  hL.y=hipH*.74+(run?.5:.14)*legA*.3; hR.y=hipH*.74+(run?.5:.14)*legA*.3;
  /* من قدام، تأرجح الإيد لقدام وورا مش بيبان (بعمق الصورة)،
     فالإيد بتتحرك جنب برضه في عكس الرجل عشان الحركة تبان */
  const armOut=Math.sin(TAU*phi)*(run?11:9)*h;
  hL.y+=-gL.x*.09; hR.y+=-gR.x*.09;   /* الإيد اللي بتروح قدام بترتفع شوية */

  hL.z=-M.shoulder*h*1.26*bd+armOut; hR.z=M.shoulder*h*1.26*bd-armOut;
  if(run){hL.x+=8;hR.x+=8;hL.y=hipH*.88;hR.y=hipH*.88}
 }
 if(act==="turn"){
  const u=S.u, k=Math.sin(u*Math.PI);
  bob=-1.2*h*k; sway=Math.sin(u*TAU)*2*h; lean=.02;
  const lift=Math.sin(u*Math.PI*2)*3.5*h;
  fL.y=M.ankle*h+Math.max(0,Math.sin(u*Math.PI*2))*4*h;
  fR.y=M.ankle*h+Math.max(0,-Math.sin(u*Math.PI*2))*4*h;
  hL.x=6*k;hR.x=-4*k;hL.y=hipH*.78;hR.y=hipH*.78;
  headYawRel=(S.yaw1-S.yaw0)*RAD*.25*Math.sin(u*Math.PI);
 }
 if(act==="talk"||act==="explain"){
  talkAmt=1;
  const g=(T*1.9)%TAU, g2=(T*1.35+1.1)%TAU;
  bob=Math.sin(T*1.6)*.5*h; sway=Math.sin(T*.7)*1.1*h; lean=.02+Math.sin(T*1.1)*.012;
  chestYaw=Math.sin(T*.9)*3.2*RAD; headNod=Math.sin(T*2.3)*2.2*RAD; headYawRel=Math.sin(T*.55)*7*RAD;
  headTilt=Math.sin(T*.8)*2.4*RAD;
  if(act==="explain"){
   const up1=Math.max(0,Math.sin(T*1.05)), up2=Math.max(0,Math.sin(T*1.05+2.1));
   hL={x:17+Math.sin(g)*5,y:hipH+16+up1*26+Math.cos(g)*3,z:-M.shoulder*h*.9};
   hR={x:19+Math.sin(g2)*5,y:hipH+16+up2*26+Math.cos(g2)*3,z:M.shoulder*h*.9};
  } else {
   const t1=Math.max(0,Math.sin(T*1.3)), t2=Math.max(0,Math.sin(T*1.3+2.4));
   hL={x:15+Math.sin(g)*4,y:hipH+12+t1*18+Math.cos(g)*3,z:-M.shoulder*h*.85};
   hR={x:16+Math.sin(g2+2)*4,y:hipH+12+t2*18+Math.cos(g2)*3,z:M.shoulder*h*.85};
  }
  expr.brow=expr.brow||.15;
 }
 if(act==="wave"){
  const u=clamp(S.u,0,1), w=Math.sin(T*11);
  const up=sm(Math.min(1,u*2.2));
  hR={x:14+up*6,y:lerp(hipH*.74,shY+16*h,up),z:M.shoulder*h*.85+up*4*h+w*2*h};
  hR.x+=w*3*h;
  hL={x:2,y:hipH*.74,z:-M.shoulder*h*.92*bd};
  headTilt=-3*RAD; expr.mouthCurve=.6; expr.eye=.95;
  sway=1*h;
 }
 if(act==="point"){
  const u=sm(clamp(S.u,0,1));
  hR={x:lerp(hipH*.0,38*h,u),y:lerp(hipH*.74,shY-4*h,u),z:M.shoulder*h*.5};
  hL={x:2,y:hipH*.74,z:-M.shoulder*h*.92*bd};
  chestYaw=-6*RAD*u; headYawRel=6*RAD*u;
 }
 if(act==="shrug"){
  const u=Math.sin(clamp(S.u,0,1)*Math.PI);
  hL={x:14,y:hipH+12+u*4,z:-M.shoulder*h*1.15};
  hR={x:14,y:hipH+12+u*4,z:M.shoulder*h*1.15};
  expr.brow=.7;expr.mouthCurve=-.2;headTilt=4*RAD;bob=-u*1.2*h;
 }
 if(act==="think"){
  hR={x:8,y:shY-6*h,z:M.shoulder*h*.5};
  hR.x+=Math.sin(T*1.2)*1.2;
  hL={x:2,y:hipH*.74,z:-M.shoulder*h*.92*bd};
  headTilt=5*RAD; headNod=-4*RAD; expr.brow=.35;
 }
 if(act==="jump"){
  const u=clamp(S.u,0,1);
  const air=Math.sin(Math.PI*Math.min(1,u*1.15));
  bodyY=air*42*h; bob=0;
  fL={x:6,y:M.ankle*h+air*30*h,z:-M.hipHalf*h}; fR={x:-2,y:M.ankle*h+air*26*h,z:M.hipHalf*h};
  hL={x:8,y:hipH*.9+air*10,z:-M.shoulder*h*.9}; hR={x:8,y:hipH*.9+air*10,z:M.shoulder*h*.9};
  lean=-.06*air;
 }
 if(act==="hit"){
  lean=-.16; bob=-3*h; chestYaw=-10*RAD; headNod=8*RAD;
  hL={x:6,y:shY-6*h,z:-M.shoulder*h*.9*bd}; hR={x:2,y:shY-10*h,z:M.shoulder*h*.9*bd};
 }
 if(act==="drink"){
  hR={x:14,y:shY+5,z:M.shoulder*h*.30}; hL={x:5,y:hipH*.8,z:-M.shoulder*h*.8*bd};
  headNod=-6*RAD;
 }
 if(act==="puff"){
  hR={x:12,y:shY+1,z:M.shoulder*h*.40}; hL={x:5,y:hipH*.8,z:-M.shoulder*h*.8*bd};
  headNod=-3*RAD;
 }
 if(act==="sit"){
  bob=(p.char&&p.char.seatY!=null?p.char.seatY-hipH:-hipH*.42); lean=-.05;
  fL={x:34*h,y:M.ankle*h,z:-M.hipHalf*h}; fR={x:34*h,y:M.ankle*h,z:M.hipHalf*h};
  hL={x:20,y:hipH*.62,z:-M.shoulder*h*.7}; hR={x:20,y:hipH*.62,z:M.shoulder*h*.7};
 }
 if(act==="bend"){
  const u=clamp(S.u,0,1), k=Math.sin(Math.PI*Math.min(1,u*1.1));
  lean+=1.10*k; bob-=M.spine*h*.26*k; headNod+=.34*k;
  hL={x:10+16*k,y:hipH*.52-6*k,z:-M.shoulder*h*.92}; hR={x:10+16*k,y:hipH*.52-6*k,z:M.shoulder*h*.92};
  fL.x+=3*k; fR.x+=3*k;
 }
 if(act==="fall"){
  const u=clamp(S.u,0,1), k=sm(Math.min(1,u*1.3));
  lean+=1.42*k; bob-=hipH*.50*k; headNod+=.30*k; chestYaw+=-6*RAD*k;
  hL={x:26*k,y:hipH*.52,z:-M.shoulder*h*1.05}; hR={x:26*k,y:hipH*.52,z:M.shoulder*h*1.05};
  fL={x:20*k,y:M.ankle*h,z:-M.hipHalf*h}; fR={x:12*k,y:M.ankle*h,z:M.hipHalf*h};
 }
 if(act==="idle"){
  bob=Math.sin(T*1.25)*.55*h; sway=Math.sin(T*.55)*.9*h;
  headNod=Math.sin(T*.9)*1.6*RAD; headYawRel=Math.sin(T*.33)*6*RAD;
  hL.x=2+Math.sin(T*1.1)*1.2; hR.x=2-Math.sin(T*1.05)*1.2;
  hL.y=hipH*.74+Math.sin(T*1.2)*.6; hR.y=hipH*.74-Math.sin(T*1.15)*.6;
 }

 /* تراكب الحركة: الصدر يتأخر عن الحوض، والرأس أكثر، والأيدين أكثر */
 const chestLag=clamp((S2.yaw-S.yaw)*RAD*.55,-.32,.32);
 const headLag=clamp((S3.yaw-S2.yaw)*RAD*.85,-.42,.42);
 chestYaw+=chestLag; headYawRel+=headLag;
 if(S.settle){bob+=S.settle*1.7*h; lean+=S.settle*.022;
  chestYaw+=S.settle*2.8*RAD; headYawRel-=S.settle*3.6*RAD; headNod+=S.settle*1.6*RAD;}
 if(S.seg&&S.seg.headTurn!=null)headYawRel=S.seg.headTurn*RAD;   // زاوية الراس من الكيفريم
 const trail=clamp(S.v*.030,0,6.5)*h*(act==="walk"||act==="run"?1:.5);
 hL.x-=trail; hR.x-=trail;

 const root=V(S.x,0,S.z);
 const W=l=>vadd(root,toW(l,yaw));
 const dirUp=toW(V(Math.sin(lean),Math.cos(lean),0),yaw);
 const hip=W(V(0,hipH+bob+bodyY,sway*.35));
 const chest=W(V(Math.sin(lean)*(M.spine*h),hipH+bob+bodyY+M.spine*h*Math.cos(lean),sway));
 const neckP=W(V(Math.sin(lean*1.15)*(M.spine+M.chest)*h,hipH+bob+bodyY+(M.spine+M.chest)*h*Math.cos(lean),sway*.8));
 const headC=vadd(neckP,vadd(vmul(dirUp,M.neck*h*BT.head+M.headR*h*BT.head*1.06),vmul(rightW(yaw),Math.sin(chestYaw)*2)));
 const headR=M.headR*h*BT.head;
 let F=dirW(yaw+headYawRel);
 F=vnorm(vadd(vmul(F,Math.cos(headNod)),V(0,-Math.sin(headNod),0)));
 let UP=vnorm(vcross(vcross(F,V(0,1,0)),F));
 UP=vnorm(vadd(vmul(UP,Math.cos(headTilt)),vmul(vcross(F,UP),Math.sin(headTilt))));
 const RIGHT=vnorm(vcross(UP,F));

 const shL=vadd(neckP,vadd(vadd(vmul(rightW(yaw),-M.shoulder*h*bd*BT.sh),vmul(F,.6)),V(0,-M.chest*h*.10,0)));
 const shR=vadd(neckP,vadd(vadd(vmul(rightW(yaw),M.shoulder*h*bd*BT.sh),vmul(F,.6)),V(0,-M.chest*h*.10,0)));
 const poleA=vnorm(vadd(vmul(F,-1),vmul(rightW(yaw),.45)));
 const aL=ik2(shL,W(hL),M.upper*h,M.fore*h,vadd(vmul(F,-.95),vmul(rightW(yaw),-.55)));
 const aR=ik2(shR,W(hR),M.upper*h,M.fore*h,vadd(vmul(F,-.95),vmul(rightW(yaw),.55)));
 const hipL=vadd(hip,vadd(vmul(rightW(yaw),-M.hipHalf*h*bd*BT.hip),vmul(F,Math.sin(chestYaw)*1.5)));
 const hipR=vadd(hip,vadd(vmul(rightW(yaw),M.hipHalf*h*bd*BT.hip),vmul(F,Math.sin(chestYaw)*1.5)));
 const kL=ik2(hipL,W(fL),M.thigh*h,M.shin*h,vadd(vmul(F,1),vmul(rightW(yaw),-.18)));
 const kR=ik2(hipR,W(fR),M.thigh*h,M.shin*h,vadd(vmul(F,1),vmul(rightW(yaw),.18)));
 const ankL=kL.end, ankR=kR.end;
 const toeDirL=vnorm(vadd(vmul(dirW(yaw+footDirL),1),V(0,0,0)));
 const toeL=vadd(ankL,vmul(toeDirL,M.footLen*h*.62));
 const toeR=vadd(ankR,vmul(vnorm(dirW(yaw+footDirR)),M.footLen*h*.62));

 const fx=(p.char&&p.char.face)||"auto";
 if(EXPRS[fx])Object.assign(expr,EXPRS[fx]);
 return {S:S,yaw:yaw,root:root,hip:hip,chest:chest,neck:neckP,headC:headC,headR:headR,
  headF:headFwd_(F,yaw),headUp:UP,headRight:RIGHT,
  shL:shL,shR:shR,elL:aL.mid,elR:aR.mid,haL:aL.end,haR:aR.end,
  hipL:hipL,hipR:hipR,knL:kL.mid,knR:kR.mid,ankL:ankL,ankR:ankR,toeL:toeL,toeR:toeR,
  expr:expr,lean:lean,talkAmt:talkAmt,headNod:headNod,headYawRel:headYawRel,
  hipH:hipH,legA:legA,armA:(M.upper+M.fore)*h,h:h,bd:bd,shY:shY,BT:BT,
  cloth:clothSim(p,t,h),settle:S.settle||0,act:act};
}
function headFwd_(F,yaw){return F}

/* ---------- فيزياء: شعر/طرح/أكمام ---------- */
function hairAnchors(P){
 const back=vmul(P.headF,-1), up=P.headUp;
 return [
  {a:vadd(P.headC,vadd(vmul(back,P.headR*.92),vmul(up,P.headR*.55))),n:3,len:P.headR*.95},
  {a:vadd(P.headC,vadd(vmul(back,P.headR*.95),vmul(up,P.headR*.1))),n:3,len:P.headR*.8}
 ];
}
function simulateHair(p,t){
 const chains=hairAnchors(buildPose(p,t));
 const dt=1/90, steps=54;
 const nodes=chains.map(c=>{const arr=[];for(let i=0;i<c.n;i++)arr.push({p:vadd(c.a,vmul(V(0,-1,0),(i+1)*c.len)),v:V(0,0,0)});return arr});
 const anchors=chains.map(c=>c.a);
 let prevA=anchors.slice();
 for(let s=0;s<steps;s++){
  const tt=t-(steps-s)*dt;
  const P2=buildPose(p,Math.max(0,tt));
  const ch2=hairAnchors(P2);
  const k=clamp(p.phys==null?.7:p.phys,0,1.6);
  for(let ci=0;ci<nodes.length;ci++){
   const A=ch2[ci].a, chain=nodes[ci], len=chains[ci].len;
   const anchorV=vmul(vsub(A,prevA[ci]),1/dt);
   prevA[ci]=A;
   let parent=A;
   for(let i=0;i<chain.length;i++){
    const nd=chain[i];
    const rest=vadd(parent,V(0,-len,0));
    const kk=(.12+.06*k)*(1-i*.12);
    const force=vadd(vmul(vsub(rest,nd.p),kk*60),vmul(nd.v,-3.2));
    const inertia=vmul(vsub(anchorV,nd.v),.35*k);
    nd.v=vadd(nd.v,vadd(vmul(force,dt),vmul(inertia,dt*3)));
    nd.v.y-=9.8*dt*.9*(1.0+.2*k);
    nd.p=vadd(nd.p,vmul(nd.v,dt));
    // طول ثابت
    const d=vsub(nd.p,parent), L=vlen(d)||1;
    nd.p=vadd(parent,vmul(d,len/L));
    parent=nd.p;
   }
  }
 }
 return nodes;
}

/* ---------- قماش: محاكاة ذيل الهدوم (ثانوي + استقرار) ---------- */
function clothSim(p,t,h){
 const N=9, dt=1/60, T0=Math.max(0,t-1.7);
 const st=[]; for(let i=0;i<N;i++)st.push({x:0,z:0,y:0,vx:0,vz:0,vy:0});
 let pvx=0,pvz=0,pvy=0;
 const steps=Math.max(1,Math.round((t-T0)/dt));
 const K=92, C=10.5, KY=120, CY=12;
 for(let s2=0;s2<=steps;s2++){
  const tt=T0+s2*dt;
  const A=resolveSeq(p,tt-.05), B=resolveSeq(p,tt+.05);
  const vx=(B.x-A.x)/.1, vz=(B.z-A.z)/.1;
  const act=B.act||"idle";
  const yy=act==="run"?Math.sin(tt*4.6)*1.9*h:act==="walk"?Math.sin(tt*3.1)*1.15*h
   :act==="jump"?Math.max(0,Math.sin(tt*3.3))*4.5*h:act==="hit"?-Math.max(0,Math.sin(tt*9))*1.6*h:0;
  const ax=clamp((vx-pvx)/dt,-2500,2500), az=clamp((vz-pvz)/dt,-2500,2500), ay=clamp((yy-pvy)/dt,-2500,2500);
  const sp2=vx*vx+vz*vz;
  for(let i=0;i<N;i++){
   const a=-Math.PI*.5+Math.PI*(i/(N-1));           // تفريق النقاط حوالين الجسم
   const gain=.55+.45*Math.cos(a);
   let tx=clamp(-ax*.013*gain,-13,13), tz=clamp(-az*.013*gain,-13,13);
   let ty=clamp(-ay*.010*gain-.0013*sp2,-9,7);
   /* المشي في نفس المكان: القماش بيتحرك من الرجل نفسها، مش من انتقال الجسم */
   if(B.act==="walk"||B.act==="run"){
    /* ذيل القماش بيتأرجح مع تبديل الرجلين، والفيزياء بتخليه يتأخر خطوة ورا الرجل */
    const legA=(M.thigh+M.shin)*h, run2=B.act==="run";
    const vv=Math.max(28,Math.hypot(vx,vz)*(run2?1.9:1));
    const stride=clamp(vv*(run2?.78:.8),.75*legA,1.25*legA);
    const Tc=stride/vv, phi=(tt/Math.max(.08,Tc))%1;
    const g2=Math.sin(TAU*phi)*(run2?.95:.72);
    const sl=Math.sin(a);
    tx+=(sl<0?g2:-g2)*4;
    ty+=Math.abs(g2)*2.6;
   }
   const o=st[i];
   o.vx+=(K*(tx-o.x)-C*o.vx)*dt; o.x+=o.vx*dt;
   o.vz+=(K*(tz-o.z)-C*o.vz)*dt; o.z+=o.vz*dt;
   o.vy+=(KY*(ty-o.y)-CY*o.vy)*dt; o.y+=o.vy*dt;
  }
  pvx=vx;pvz=vz;pvy=yy;
 }
 return {hem:st.map(o=>({x:o.x,y:o.y,z:o.z})),phase:t,speed:Math.hypot(pvx,pvz)};
}

/* ---------- الكاميرا والإسقاط ---------- */
function evalKeys(keys,t,defs){
 if(!keys||!keys.length)return null;
 const ks=keys.slice().sort((a,b)=>a.t-b.t);
 if(t<=ks[0].t)return Object.assign({},ks[0]);
 if(t>=ks[ks.length-1].t)return Object.assign({},ks[ks.length-1]);
 let i=0;while(i<ks.length-1&&ks[i+1].t<t)i++;
 const a=ks[i],b=ks[i+1],u=clamp((t-a.t)/Math.max(.001,b.t-a.t),0,1),e=(a.e==="lin")?u:sm(u);
 const o={};
 (defs||[]).forEach(k=>{
  const hasA=(a[k]!=null),hasB=(b[k]!=null);
  if(!hasA&&!hasB)return;
  const av=hasA?a[k]:b[k], bv=hasB?b[k]:a[k];
  o[k]=lerp(av,bv,e);
 });
 return o;
}
function makeCam(p,W,H,t,P){
 const c=p.cam||{};
 const kf=evalKeys(c.keys,t,["yaw","pitch","dist","tx","tz","ty"]);
 const cyaw=((kf&&kf.yaw!=null?kf.yaw:(c.yaw||0)))*RAD;
 const cpitch=((kf&&kf.pitch!=null?kf.pitch:(c.pitch||7)))*RAD;
 const dist=((kf&&kf.dist!=null)?kf.dist:(c.dist||520));
 let tx=(kf&&kf.tx!=null)?kf.tx:(c.tx||0), tz=(kf&&kf.tz!=null)?kf.tz:(c.tz||0), ty=(kf&&kf.ty!=null)?kf.ty:(c.ty||78);
 // الكاميرا بتتقاس على طول الشخصية الفعلي فالقالب بيشيلها كاملة على أي نسب
 const chUnits=M.hipH+M.spine+M.chest+M.neck+2*M.headR, hScale=chUnits/217.8;
 const distFit=dist*hScale; ty=ty*hScale;
 if(c.follow&&P){tx=P.root.x*.75+tx;tz=P.root.z*.75+tz;ty=chUnits*.54}
 const target=V(tx,ty,tz);
 const fov=clamp((c.fov||42)*RAD,.25,1.4);
 const focal=Math.min(W,H*1.15)/(2*Math.tan(fov/2));
 const dir=V(Math.sin(cyaw)*Math.cos(cpitch),Math.sin(cpitch),Math.cos(cyaw)*Math.cos(cpitch));
 const pos=vadd(target,vmul(dir,distFit));
 const fwd=vmul(dir,-1);
 const right=vnorm(vcross(V(0,1,0),dir));
 const up=vnorm(vcross(dir,right));
 const NEAR=8;
 return {pos:pos,target:target,fwd:fwd,right:right,up:up,focal:focal,W:W,H:H,dir:dir,near:NEAR,
  view:function(pt){const d=vsub(pt,pos);return {x:vdot(d,right),y:vdot(d,up),z:vdot(d,fwd)}},
  toScreen:function(v){const sc=focal/Math.max(.5,v.z);return {x:W/2+v.x*sc, y:H/2-v.y*sc, z:v.z, s:sc, vis:v.z>NEAR}},
  proj:function(pt){const d=vsub(pt,pos), z=vdot(d,fwd);
   const sc=focal/Math.max(.5,z);
   return {x:W/2+vdot(d,right)*sc, y:H/2-vdot(d,up)*sc, z:z, s:sc, vis:z>NEAR};},
  lightScreen:function(L){const a=this.proj(this.target),b=this.proj(vadd(this.target,vmul(L,60)));const dx=b.x-a.x,dy=b.y-a.y;const l=Math.hypot(dx,dy)||1;return {x:dx/l,y:dy/l}}};
}
function clipNear(vs,near){
 const out=[];
 for(let i=0;i<vs.length;i++){
  const a=vs[i],b=vs[(i+1)%vs.length];
  const ain=a.z>=near, bin=b.z>=near;
  if(ain)out.push(a);
  if(ain!==bin){const k=(near-a.z)/(b.z-a.z);out.push({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),z:near})}
 }
 return out;
}
function poly(g,cam,pts,fill,stroke,lw){
 const vs=clipNear(pts.map(p=>cam.view(p)),cam.near||8);
 if(vs.length<3)return false;
 const ps=vs.map(v=>cam.toScreen(v));
 g.beginPath();g.moveTo(ps[0].x,ps[0].y);
 for(let i=1;i<ps.length;i++)g.lineTo(ps[i].x,ps[i].y);
 g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=lw||1;g.stroke()}
 return true;
}
function box3(g,cam,o,L){
 const c=o.c,s=o.s,yaw=(o.yaw||0)*RAD;
 const hx=s.x/2,hy=s.y/2,hz=s.z/2;
 const cs=Math.cos(yaw),sn=Math.sin(yaw);
 const R=(x,y,z)=>V(c.x+x*cs-z*sn,c.y+y,c.z+x*sn+z*cs);
 const pts=[];
 for(let i=0;i<8;i++){
  const sx=(i&1)?1:-1, sy=(i&2)?1:-1, sz=(i&4)?1:-1;
  pts.push(R(sx*hx,sy*hy,sz*hz));
 }
 const proj=pts.map(p=>cam.proj(p));
 const faces=[
  {i:[1,3,7,5],n:R(hx*2,0,0)},
  {i:[0,4,6,2],n:R(-hx*2,0,0)},
  {i:[2,6,7,3],n:R(0,hy*2,0)},
  {i:[0,1,5,4],n:R(0,-hy*2,0)},
  {i:[4,5,7,6],n:R(0,0,hz*2)},
  {i:[0,2,3,1],n:R(0,0,-hz*2)}
 ];
 const list=faces.map(f=>{
  const nrm=vnorm(vsub(f.n,c));
  const z=f.i.reduce((a,k)=>a+proj[k].z,0)/4;
  return {f:f,n:nrm,z:z};
 }).sort((a,b)=>b.z-a.z);
 const amb=o.amb==null?.42:o.amb, inten=o.inten==null?1:o.inten;
 for(const it of list){
  const sh=Math.max(0,vdot(it.n,L));
  const k=amb+sh*inten*.95;
  const col=o.face?o.face(it.n):(o.color||"#888");
  const fv=clipNear(it.f.i.map(k2=>cam.view(pts[k2])),cam.near||8);
  if(fv.length<3)continue;
  const fp=fv.map(v=>cam.toScreen(v));
  g.beginPath();
  g.moveTo(fp[0].x,fp[0].y);
  for(let j=1;j<fp.length;j++)g.lineTo(fp[j].x,fp[j].y);
  g.closePath();
  g.fillStyle=shadeC(col,clamp(k,.18,1.5));
  g.fill();
  if(o.line){g.strokeStyle=o.line;g.lineWidth=o.lw||1;g.stroke()}
 }
}
function cylT(g,cam,a,b,ra,rb,color,L,line){
 const pa=cam.proj(a),pb=cam.proj(b);
 if(!pa.vis||!pb.vis)return;
 cap(g,pa,pb,Math.max(.6,ra*pa.s),Math.max(.6,rb*pb.s),color,L,line,1);
}
function cyl(g,cam,a,b,r,color,L,line){
 const pa=cam.proj(a),pb=cam.proj(b);
 if(!pa.vis||!pb.vis)return;
 cap(g,pa,pb,Math.max(.6,r*pa.s),Math.max(.6,r*pb.s),color,L,line,1);
}
function ball(g,cam,c,r,color,L,line){
 const p=cam.proj(c);if(!p.vis)return;
 const R=Math.max(.8,r*p.s);
 const gr=g.createRadialGradient(p.x-L.x*R*.45,p.y-L.y*R*.45,R*.05,p.x,p.y,R*1.02);
 gr.addColorStop(0,shadeC(color,1.22));gr.addColorStop(.6,color);gr.addColorStop(1,shadeC(color,.6));
 g.beginPath();g.arc(p.x,p.y,R,0,TAU);g.fillStyle=gr;g.fill();
 if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke()}
}

const HX=1.0;   /* الراس: العرض 0.79 من الطول */   /* عرض الراس بالنسبة لطوله: الراس البنى اطول من ما هو عريض */
function headPath(g,cam,P,sc){
 const p=cam.proj(P.headC);if(!p.vis)return null;
 const R=Math.max(.8,P.headR*p.s)*(sc||1);
 /* [نص العرض, y, ركن حاد]  صدغ أضيق من الوجنة، ركن فك ظاهر، دقن عريض مستوي */
 /* نسب من طول الراس: الوجنة الاوسع عند 45%, ركن الفك عند 72% بعرض 0.85 من الوجنة, الدقن 100% */
 const N=[[0,-1.000,1],[.300,-.950,0],[.500,-.860,0],[.630,-.700,0],[.700,-.500,0],
          [.735,-.300,0],[.775,-.117,0],[.762,.100,0],[.720,.250,1],[.659,.413,1],
          [.560,.580,1],[.430,.720,1],[.300,.868,1],[.170,.948,1],[.075,.962,1],[0,.964,1]];
 const jawOpen=P.mouth?clamp((P.mouth.o||0)*0.055,0,0.055):0;
 const all=N.concat(N.slice(1,N.length-1).reverse().map(q=>[-q[0],q[1],q[2]])).map(q=>{
  const F=P.face||{}; let x=q[0]*(F.skullW==null?1:F.skullW), y=q[1], c=q[2];
  const jw=F.jawW==null?1:F.jawW, jl=F.jawL==null?1:F.jawL, cw=F.chinW==null?1:F.chinW;
  if(y>0.15){ const t=Math.min(1,(y-0.15)/0.85); x*=1+(jw-1)*t; y=0.15+(y-0.15)*jl*(1+jawOpen*t);
   if(t>0.55)x*=1+(cw-1)*((t-0.55)/0.45); if(F.soft)c=0; }
  return [x,y,c];
 });
 const X=v=>p.x+v*HX*R, Y=v=>p.y+v*R;
 g.beginPath();
 g.moveTo(X(all[0][0]),Y(all[0][1]));
 for(let i=1;i<all.length;i++){
  const q=all[i];
  if(q[2]===1){g.lineTo(X(q[0]),Y(q[1]));}
  else{
   const nx2=all[(i+1)%all.length];
   g.quadraticCurveTo(X(q[0]),Y(q[1]),(X(q[0])+X(nx2[0]))/2,(Y(q[1])+Y(nx2[1]))/2);
  }
 }
 g.closePath();
 return {x:p.x,y:p.y,R:R};
}
function torsoMap(cam,P,ch){
 const hc=cam.proj(P.headC), cc=cam.proj(P.chest); if(!hc.vis||!cc.vis)return null;
 const k=(2*P.headR*hc.s*(ch.headScale||1.14))/437, cx=515.5;
 // خط الكتف في الرسمة (٤٩٦) بيتثبت على نقطة الصدر في الهيكل
 return p=>[cc.x+(p[0]-cx)*k, cc.y+(p[1]-496)*k];
}
function drawTorsoV5(g,cam,P,ch){
 const B=window.BODY2; if(!B||!B.torso)return;
 const map=torsoMap(cam,P,ch); if(!map)return;
 const ink=ch.flat?"#141414":"#241a12";
 const shirt=ch.shirt||"#748cb2";
 const polys=[B.torso];
 for(const pl of polys){
  g.beginPath();
  for(let i=0;i<pl.length;i++){const q=map(pl[i]); if(i)g.lineTo(q[0],q[1]); else g.moveTo(q[0],q[1]);}
  g.closePath();
  g.fillStyle=shirt;g.fill('evenodd');
  g.strokeStyle=ink;g.lineWidth=2.2*STYLE_OF(ch).lw;g.lineJoin="round";g.stroke();
 }
}
// نسب الجسم: الرسمة المتتبعة طلعت مستطيل من الكتف للهدب (٢٩٠ عرض ثابت) — بنعمل وسط وحوض
(function(){
 const B=window.BODY2; if(!B||!B.torso||B._prop)return;
 const CX=540;
 const k=y=>{
  if(y<=540) return 1.0;
  if(y<=665) return 1.0-(y-540)/125*0.30;
  if(y<=800) return 0.70+((y-665)/135)*0.18;
  return 0.88-(y-800)/90*0.06;
 };
 B.torso=B.torso.map(pl=>pl.map(p=>[CX+(p[0]-CX)*k(p[1]),p[1]]));
 B._prop=1;
})();
// الرقبة في الرسمة الأصلية بتبان صندوق أبيض تحت القك — بنضيّقها لعمود رقبة حقيقي
(function(){
 const H=window.HEAD; if(!H||!H.white||H._neckFix)return;
 H.white[1]=[];   // عمود الرقبة بتاع الرسمة بيتشال، الرقبة بقت من drawNeckV5
 H._neckFix=1;
})();
// ستايلات الرسم: طبقة على نفس الهيكل من غير أي تغيير في العظام
const STYLES={
 v5:  {ink:null,      lw:1.0, eye:"traced"},
 hose:{ink:"#141414", lw:2.4, eye:"pie", glove:1},
 feat:{ink:"#2a1f16", lw:1.55,eye:"full"},
 hb:  {ink:"#000000", lw:1.9, eye:"dot"}
};
const STYLE_OF=ch=>STYLES[ch.style]||(ch.head2d?STYLES.hb:STYLES.v5);
function drawGlove(wr,dir3,side,curl,scale,ink){
 const pw=cam.proj(wr); if(!pw.vis)return;
 const pf=cam.proj(vadd(wr,vmul(dir3,8)));
 let dx=pf.x-pw.x, dy=pf.y-pw.y; const dl=Math.hypot(dx,dy)||1; dx/=dl; dy/=dl;
 const px=-dy, py=dx, S=Math.max(1.4,scale*pw.s);
 const palmL=S*1.30, palmW=S*1.10, ang=Math.atan2(dy,dx);
 const cx=pw.x+dx*palmL*0.55, cy=pw.y+dy*palmL*0.55;
 const white="#fdfdfb", lw1=Math.max(1.5,S*0.13), lw2=Math.max(1.3,S*0.11);
 g.save(); g.lineJoin="round"; g.lineCap="round";
 for(let i=-1;i<=1;i++){
  const fx=cx+dx*palmL*0.66+px*(i*palmW*0.50), fy=cy+dy*palmL*0.66+py*(i*palmW*0.50);
  g.beginPath(); g.ellipse(fx,fy,palmW*0.33,palmL*0.34,ang,0,Math.PI*2);
  g.fillStyle=white; g.fill(); g.strokeStyle=ink; g.lineWidth=lw2; g.stroke();
 }
 const sgn=(side==="L")?1:-1;
 const tx=cx-px*sgn*palmW*0.95, ty=cy-py*sgn*palmW*0.95;
 g.beginPath(); g.ellipse(tx,ty,palmW*0.29,palmL*0.33,ang+0.55,0,Math.PI*2);
 g.fillStyle=white; g.fill(); g.strokeStyle=ink; g.lineWidth=lw2; g.stroke();
 g.beginPath(); g.ellipse(cx,cy,palmW,palmL,ang,0,Math.PI*2);
 g.fillStyle=white; g.fill(); g.strokeStyle=ink; g.lineWidth=lw1; g.stroke();
 const wx=pw.x-dx*palmL*0.18, wy=pw.y-dy*palmL*0.18;
 g.beginPath(); g.moveTo(wx+px*palmW*0.92,wy+py*palmW*0.92); g.lineTo(wx-px*palmW*0.92,wy-py*palmW*0.92);
 g.strokeStyle=ink; g.lineWidth=lw1; g.stroke();
 g.restore();
}
function drawNeckV5(g,cam,P,ch){
 // رقبة مشدودة بين الياقة والقك، عشان متبانش صندوق أبيض تحت الراس
 const ink=ch.flat?"#141414":"#241a12", skin=ch.skin||"#f2efe8";
 const up=P.headUp||V(0,1,0), R=P.headR;
 const top=vadd(P.headC,vmul(up,-R*0.55));
 const bot=vadd(P.neck||P.chest,vmul(up,M.chest*(P.h||1)*0.02));
 const wT=R*0.13, wB=R*0.19;
 const rr=vmul(P.headRight||V(1,0,0),1);
 const a=cam.proj(vadd(top,vmul(rr,-wT))), b=cam.proj(vadd(top,vmul(rr,wT)));
 const c=cam.proj(vadd(bot,vmul(rr,wB))), d=cam.proj(vadd(bot,vmul(rr,-wB)));
 if(!(a.vis&&b.vis&&c.vis&&d.vis))return;
 g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y); g.lineTo(c.x,c.y); g.lineTo(d.x,d.y); g.closePath();
 const ng=g.createLinearGradient((a.x+b.x)/2,a.y,(c.x+d.x)/2,c.y);
 ng.addColorStop(0,shadeC(skin,.55)); ng.addColorStop(.6,shadeC(skin,.86)); ng.addColorStop(1,skin);
 g.fillStyle=ng; g.fill();
 // الجانبين بس من غير خط تحت، عشان الرقبة تدوب في الياقة
 g.strokeStyle=ink; g.lineWidth=2.0*STYLE_OF(ch).lw; g.lineCap="round";
 g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(d.x,d.y); g.moveTo(b.x,b.y); g.lineTo(c.x,c.y); g.stroke();
 // الياقة: قوس مقوّس بلون الكنزة، عشان الرقبة متخلصش بخط أفقي مقطوع
 const cw=wB*1.55;
 const c2=cam.proj(vadd(bot,vmul(rr,-cw))), d2=cam.proj(vadd(bot,vmul(rr,cw)));
 if(c2.vis&&d2.vis){
  const mx=(c2.x+d2.x)/2, my=(c2.y+d2.y)/2, bul=Math.hypot(d2.x-c2.x,d2.y-c2.y)*0.42;
  g.beginPath(); g.moveTo(c2.x,c2.y); g.quadraticCurveTo(mx,my+bul,d2.x,d2.y);
  g.lineTo(d2.x,d2.y+bul*3.2); g.quadraticCurveTo(mx,my+bul*3.4,c2.x,c2.y+bul*3.2); g.closePath();
  g.fillStyle=ch.shirt||"#748cb2"; g.fill();
  g.beginPath(); g.moveTo(c2.x,c2.y); g.quadraticCurveTo(mx,my+bul,d2.x,d2.y);
  g.strokeStyle=ink; g.lineWidth=2.0; g.stroke();
 }
}
function drawSleevesV5(g,cam,P,ch){
 // كمّ على عظمة العضد: من الكتف للمرفق، عريض عند الكتف وبيضيق عند الكوع
 const ink=ch.flat?"#141414":"#241a12", shirt=ch.shirt||"#748cb2";
 for(const sd of [-1,1]){
  const sh=sd<0?P.shL:P.shR, el=sd<0?P.elL:P.elR;
  const a=cam.proj(sh), b=cam.proj(el); if(!a.vis||!b.vis)continue;
  const rUp=M.upper*(P.h||1)*0.105, wA=rUp*1.32*a.s, wB=rUp*1.16*b.s;
  const dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
  g.beginPath();
  g.moveTo(a.x+nx*wA,a.y+ny*wA); g.lineTo(b.x+nx*wB,b.y+ny*wB);
  g.lineTo(b.x-nx*wB,b.y-ny*wB); g.lineTo(a.x-nx*wA,a.y-ny*wA); g.closePath();
  g.fillStyle=shirt; g.fill(); g.strokeStyle=ink; g.lineWidth=2.2; g.lineJoin="round"; g.stroke();
 }
}
/* راس من الجنب: نفس نسب الوش الأمامي — عين بيضة كبيرة، فم عريض، دقن قصير مدور،
   غرة وديل في السيلويت. الكارت مستوي على محور الراس الأمامي فبيلف مع الراس. */
function drawHeadSide(g,cam,P,ch,L){
 const HD=window.HEAD; if(!HD||!HD.white)return;
 const hc=cam.proj(P.headC); if(!hc.vis)return;
 const k3=(2*P.headR*(ch.headScale||1.14))/437, cx=515.5, cy=218.5;
 const UP=P.headUp||V(0,1,0);
 const RF0=P.headF||V(0,0,1);
 const cr0=cam.right||V(1,0,0), dtF=Math.abs(vdot(RF0,cr0));
 const wgt=clamp((0.62-dtF)/0.62,0,1)*0.85;
 const RF=wgt>0.001?vnorm(vadd(vmul(RF0,1-wgt),vmul(vmul(cr0,vdot(RF0,cr0)>=0?1:-1),wgt))):RF0;
 const SX=1.12, SY=0.95;   // نفس نسب الأمامية: الوش أوسع وأقصر من الجنب
 const map=p=>{const u=(p[0]-cx)*k3*SX, v=-(p[1]-cy)*k3*SY;
  const q=cam.proj(vadd(P.headC,vadd(vmul(RF,u),vmul(UP,v)))); return [q.x,q.y];};
 const k=k3*hc.s, ST=STYLE_OF(ch), ink=ST.ink||(ch.flat?"#141414":"#241a12");
 const ex=P.expr||{}, ea=clamp(ch.exprAmt==null?1:ch.exprAmt,0,1.6);
 const br=clamp((ex.brow||0)*ea,-1.2,1.2), mc=clamp((ex.mouthCurve==null?.25:ex.mouthCurve)*ea,-1,1);
 const eo=clamp((ex.eye==null?1:ex.eye)*(1-0),0.05,1.5);
 const wd=clamp(1+(((ex.wide==null?1:ex.wide)-1)*ea),0.75,1.35);
 const opM=clamp(Math.max((P.mouth&&P.mouth.o)||0,0.10+0.55*Math.max(0,mc-0.25)),0,1);
 const skin=ch.skin||"#f2efe8", hairC=ch.hair||"#3a2418";
 const path=(pl,fill,lw)=>{g.beginPath();for(let i2=0;i2<pl.length;i2++){const q=map(pl[i2]);if(i2)g.lineTo(q[0],q[1]);else g.moveTo(q[0],q[1]);}g.closePath();
  if(fill){g.fillStyle=fill;g.fill();}g.strokeStyle=ink;g.lineWidth=Math.max(1,k*lw*ST.lw);g.lineJoin="round";g.lineCap="round";g.stroke();};
 // الشعر الأول: كتلة الجمجمة + الديل الطويل زي الأمامية
 path([[414,204],[408,144],[450,96],[510,70],[566,80],[600,124],[572,150],[522,142],[478,176],[452,224],[446,286],[452,330],[412,322]],hairC,3.4);
 path([[446,236],[414,252],[388,296],[372,352],[366,404],[394,398],[418,352],[438,296]],shadeC(hairC,.94),3.2);
 path([[450,234],[432,246],[434,268],[454,260]],shadeC(hairC,1.35),2.4);
 // رقبة بعرض في المنظر الجانبي (الرقبة الرسمية رفيعة من الجنب)
 // رقبة: عمود عريض مدفون تحت الدقن، من غير خط أفقي تحت (بيدخل في القميص)
 g.beginPath();{const q0=map([470,266]),q1=map([570,276]),q2=map([566,452]),q3=map([474,452]);
  g.moveTo(q0[0],q0[1]);g.lineTo(q1[0],q1[1]);g.lineTo(q2[0],q2[1]);g.lineTo(q3[0],q3[1]);g.closePath();}
 g.fillStyle=shadeC(skin,.97);g.fill();
 {const a1=map([470,266]),a2=map([474,440]),b1=map([570,276]),b2=map([566,440]);
  g.strokeStyle=ink;g.lineWidth=Math.max(1,k*3.0*ST.lw);g.lineCap="round";
  g.beginPath();g.moveTo(a1[0],a1[1]);g.lineTo(a2[0],a2[1]);g.stroke();
  g.beginPath();g.moveTo(b1[0],b1[1]);g.lineTo(b2[0],b2[1]);g.stroke();}
 // الوش: جبهة، قصبة، مناخير قصيرة، شفة، دقن قصير مدور
 path([[540,96],[598,126],[620,158],[626,190],[618,206],[642,236],[660,246],[664,254],[642,260],[630,266],[636,276],[628,284],[634,296],[626,314],[606,330],[574,340],[540,342],[506,334],[484,318],[468,298],[452,274],[446,222],[456,162],[486,114],[512,96]],skin,3.4);
 // ظل تحت الدقن مقصوص على الرقبة: بيفصل الدقن ويعمل زاوية الفك
 {g.save();
  const n0=map([470,266]),n1=map([570,276]),n2=map([566,452]),n3=map([474,452]);
  g.beginPath();g.moveTo(n0[0],n0[1]);g.lineTo(n1[0],n1[1]);g.lineTo(n2[0],n2[1]);g.lineTo(n3[0],n3[1]);g.closePath();g.clip();
  const s1=map([486,314]),s2=map([534,330]),s3=map([572,314]),s4=map([566,398]),s5=map([490,398]);
  g.beginPath();g.moveTo(s1[0],s1[1]);g.quadraticCurveTo(s2[0],s2[1],s3[0],s3[1]);g.lineTo(s4[0],s4[1]);g.lineTo(s5[0],s5[1]);g.closePath();
  g.fillStyle=shadeC(skin,.80);g.globalAlpha=.5;g.fill();g.globalAlpha=1;
  g.restore();
  const j1=map([488,318]),j2=map([532,332]),j3=map([570,316]);
  g.beginPath();g.moveTo(j1[0],j1[1]);g.quadraticCurveTo(j2[0],j2[1],j3[0],j3[1]);
  g.strokeStyle=ink;g.lineWidth=Math.max(1.2,k*2.8*ST.lw);g.lineCap="round";g.stroke();}
 // غرة على الجبهة
 path([[524,98],[572,94],[604,120],[582,128],[540,120],[516,112]],hairC,3.0);
 // ودن
 path([[462,244],[478,238],[482,258],[476,280],[462,284],[454,264]],shadeC(skin,.97),2.2);
 {
  const e1=map([466,264]), e2=map([474,266]), e3=map([470,284]);
  g.beginPath();g.moveTo(e1[0],e1[1]);g.quadraticCurveTo(e2[0],e2[1],e3[0],e3[1]);
  g.strokeStyle=ink;g.lineWidth=Math.max(1,k*2.6*ST.lw);g.lineCap="round";g.stroke();
 }
 // عين: بيضة كبيرة بنفس حجم عين الأمامية، مقصوصة بالمنظر الجانبي
 {
  const ex0=586, ey=212-br*7;
  const erx=40*Math.min(1,0.88+eo*0.15), ery=36*Math.min(1.06,0.82+eo*0.26);
  const ctr=map([ex0,ey]), rr=erx*k, rr2=ery*k;
  if(ctr&&isFinite(ctr[0])){
   g.beginPath();g.ellipse(ctr[0],ctr[1],rr,rr2,0,0,TAU);
   g.fillStyle="#ffffff";g.fill();
   g.strokeStyle=ink;g.lineWidth=Math.max(1.8,k*5*ST.lw);g.stroke();
   // البؤبؤ ناحية قدام + لمعة
   const pc2=map([ex0+erx*0.35,ey+ery*0.02]);
   if(pc2&&isFinite(pc2[0])){
    const pr3=Math.max(2.4,k*21*Math.min(1.15,eo));
    g.save();g.beginPath();g.ellipse(ctr[0],ctr[1],rr,rr2,0,0,TAU);g.clip();
    g.beginPath();g.arc(pc2[0],pc2[1],pr3,0,TAU);g.fillStyle=ink;g.fill();
    g.beginPath();g.arc(pc2[0]-pr3*0.42,pc2[1]-pr3*0.42,pr3*0.42,0,TAU);g.fillStyle="#ffffff";g.fill();
    // الجفن: قوس بيتنزّل مع قفل العين
    const lid=lerp(-ery*1.05,ery*0.55,1-Math.min(1,eo));
    g.beginPath();g.moveTo(ctr[0]-rr,ctr[1]);
    g.quadraticCurveTo(ctr[0],ctr[1]+lid*k*1.0,ctr[0]+rr,ctr[1]);
    g.strokeStyle=ink;g.lineWidth=Math.max(1.8,k*6.0*ST.lw);g.stroke();
    g.restore();
   }
  }
  // حاجب تقيل فوق العين
  const b1=map([ex0-erx*1.15,ey-ery-8-br*9]), b2=map([ex0+erx*0.15,ey-ery-16-br*12]), b3=map([ex0+erx*0.95,ey-ery-4-br*7]);
  g.beginPath();g.moveTo(b1[0],b1[1]);g.quadraticCurveTo(b2[0],b2[1],b3[0],b3[1]);
  g.strokeStyle=ink;g.lineWidth=Math.max(2.4,k*8*ST.lw);g.lineCap="round";g.stroke();
 }
 // فم بعرض فم الأمامية
 {
  const my=292-mc*5, mw=70*wd;
  const a=map([634,my-mc*2]), b=map([634-mw*0.9,my-mc*6]);
  const cTop=map([634-mw*0.42,my+mc*6-opM*10]), cBot=map([634-mw*0.42,my+mc*6+opM*26]);
  g.beginPath();g.moveTo(a[0],a[1]);g.quadraticCurveTo(cTop[0],cTop[1],b[0],b[1]);g.quadraticCurveTo(cBot[0],cBot[1],a[0],a[1]);g.closePath();
  if(opM>0.14){g.fillStyle="#5a2b25";g.fill();}
  g.strokeStyle=ink;g.lineWidth=Math.max(2,k*5.5*ST.lw);g.lineJoin="round";g.stroke();
 }
 // فتحة منخير
 {
  const n1=map([642,254]), n2=map([630,258]);
  g.beginPath();g.moveTo(n1[0],n1[1]);g.quadraticCurveTo((n1[0]+n2[0])/2,n1[1]+k*4,n2[0],n2[1]);
  g.strokeStyle=ink;g.lineWidth=Math.max(1.4,k*3.4*ST.lw);g.lineCap="round";g.stroke();
 }
}
function drawHeadV5(g,cam,P,ch,L){
 const HD=window.HEAD; if(!HD||!HD.white)return;
 const hc=cam.proj(P.headC); if(!hc.vis)return;
 const k3=(2*P.headR*(ch.headScale||1.14))/437, cx=515.5, cy=218.5;
 const k=k3*hc.s;
 const RG0=P.headRight||V(1,0,0), UP=P.headUp||V(0,1,0);
 // الوش كارت مسطح: لو الراس بقت حرف ناحية الكاميرا الوش بيختفي — بنقرّب مستوى الوش للكاميرا
 const cr0=cam.right||V(1,0,0), dt0=Math.abs(vdot(RG0,cr0));
 const wgt=clamp((0.62-dt0)/0.62,0,1)*0.85*(1-(ch._sideMix||0));
 const RG=wgt>0.001?vnorm(vadd(vmul(RG0,1-wgt),vmul(vmul(cr0,vdot(RG0,cr0)>=0?1:-1),wgt))):RG0;
 // الوش بيترسم على مستوى الراس في 3D، فاللفة والميل بيلفّوا مع الراس
 const map=p=>{
  const u=(p[0]-cx)*k3, v=-(p[1]-cy)*k3;
  const q=cam.proj(vadd(P.headC,vadd(vmul(RG,u),vmul(UP,v))));
  return [q.x,q.y];
 };
 const ST=STYLE_OF(ch), ink=ST.ink||(ch.flat?"#141414":"#241a12");
 const wgH=wgt*0.45;
 const RGh=wgH>0.001?vnorm(vadd(vmul(RG0,1-wgH),vmul(vmul(cr0,vdot(RG0,cr0)>=0?1:-1),wgH))):RG0;
 const mapH=p=>{const u=(p[0]-cx)*k3, v=-(p[1]-cy)*k3;
  const q=cam.proj(vadd(P.headC,vadd(vmul(RGh,u),vmul(UP,v)))); return [q.x,q.y];};
 const paint=(polys,fill,lwm,doFill,mf)=>{
  if(!polys)return;
  for(const pl of polys){
   g.beginPath();
   const M2=mf||map;
   for(let i=0;i<pl.length;i++){const q=M2(pl[i]); if(i)g.lineTo(q[0],q[1]); else g.moveTo(q[0],q[1]);}
   g.closePath();
   if(doFill!==false){g.fillStyle=fill||ink;g.fill('evenodd');}
   g.strokeStyle=ink;g.lineWidth=Math.max(1,k*lwm*ST.lw);g.lineJoin="round";g.stroke();
  }
 };
 paint(HD.white,ch.skin||"#f2efe8",3.4);
 paint(HD.hair,ch.hair||"#322218",3.4,true,mapH);
 paint(HD.tie,ch.tieColor||"#848565",2.2);
 const FILLI={6:1,7:1};
 // التعبير: الحواجب والجفون بتتحرك على نفس الرسمة المسطحة
 const ex=P.expr||{};
 const ea=clamp(ch.exprAmt==null?1:ch.exprAmt,0,1.6);
 const tN=T_NOW||0, bph=tN%3.4, blink=bph<0.15?Math.sin(bph/0.15*Math.PI):0;
 const gx=Math.sin(tN*0.62)*9, gy=Math.sin(tN*1.07)*4.5;
 const fEye=clamp((ex.eye==null?1:ex.eye)*(1-blink*0.94),0.05,1.6);
 const fBrow=(ex.brow||0)*ea, fSquint=(ex.squint||0)*ea, fTilt=(ex.tilt||0)*ea;
 const EYE={2:[615,236],3:[615,236],6:[615,236],4:[438,260],5:[438,260],7:[438,260]};
 const BROWC={0:[598,153,1],1:[433,181,-1]};
 const xf=(i,p)=>{
  let x=p[0], y=p[1];
  const c=EYE[i];
  if(c){ const f=clamp(0.25+0.75*fEye-fSquint*0.45,0.05,1.7); y=c[1]+(y-c[1])*f; }
  if(i===6||i===7){ x+=gx; y+=gy; }   // حركة العين
  const bc=BROWC[i];
  if(bc){
   y-=fBrow*16;
   // الزعل بيرفع طرف الحاجب لجوه، الغضب بينزّله
   if(fBrow<0){
    const inward=Math.sign(cx-bc[0])||1;
    const kIn=(x-bc[0])*inward>0?1:0.22;
    y-=Math.abs(fBrow)*11*kIn;
   }
   const th=-fTilt*0.72*bc[2], dx=x-bc[0], dy=y-bc[1];
   x=bc[0]+dx*Math.cos(th)-dy*Math.sin(th);
   y=bc[1]+dx*Math.sin(th)+dy*Math.cos(th);
  }
  return [x,y];
 };
 if(ST.eye==="traced"&&HD.ink)for(let i=0;i<HD.ink.length;i++){
  if(i>=11)continue;   // ponytail slivers, not part of the face
  if(ST.eye!=="traced"&&i>=2&&i<=7)continue;   // العيون بتترسم بالستايل
  if(i===10)continue;  // الفم بيتحرك مع الصوت، مش جزء من الرسم الثابت
  const pl=HD.ink[i];
  g.beginPath();
  for(let j=0;j<pl.length;j++){const q=map(xf(i,pl[j])); if(j)g.lineTo(q[0],q[1]); else g.moveTo(q[0],q[1]);}
  g.closePath();
  if(FILLI[i]){g.fillStyle=ink;g.fill();}
  g.strokeStyle=ink;g.lineWidth=Math.max(1,k*(i===9?2.0:2.6)*ST.lw);g.lineJoin="round";g.lineCap="round";g.stroke();
 }
 if(ST.eye!=="traced"){
  // ===== وش هانا-باربيرا: ملامح كبيرة بتاخد مساحة الراس =====
  {
   const eo=clamp((ex.eye==null?1:ex.eye)*(1-blink*0.95),0.05,1.5);
   const br=clamp((ex.brow||0)*ea,-1.2,1.2);
   const sq=clamp((ex.squint||0)*ea,0,1.2);
   const tl=clamp((ex.tilt||0)*ea,-1.2,1.2);
   const mc=clamp((ex.mouthCurve==null?.25:ex.mouthCurve)*ea,-1,1);
   const wd=clamp(1+(((ex.wide==null?1:ex.wide)-1)*ea),0.75,1.35);
   const opM=clamp(Math.max((P.mouth&&P.mouth.o)||0,0.10+0.55*Math.max(0,mc-0.25)),0,1);
   const sadB=(br<0&&tl<=0), angB=(br<0&&tl>0);
   const lwB=Math.max(2.2,k*7.5*ST.lw), lwL=Math.max(1.8,k*4.4*ST.lw);
   const CX=515.5, CY=218.5;
   const eX=78*wd, eY=CY+16, eRX=62*wd, eRY=56;
   for(const sd of [-1,1]){
    const c=map([CX+sd*eX,eY]), rx=eRX*k, ry=eRY*k;
    const lid0=clamp(1-eo+sq*0.40,0,1);
    if(lid0>0.86){
     // عين مقفولة: قوس واحد بس، من غير بياض ولا بؤبؤ
     const bow=ry*(mc>0.1?0.62:0.30);
     g.beginPath(); g.moveTo(c[0]-rx,c[1]+ry*0.10);
     g.quadraticCurveTo(c[0],c[1]+ry*0.10-bow*2,c[0]+rx,c[1]+ry*0.10);
     g.strokeStyle=ink; g.lineWidth=lwL*1.25; g.lineCap="round"; g.stroke();
     if(ex.tears){
      const tcx=c[0]+sd*rx*0.58, tY=c[1]+ry*0.95, tR=Math.max(2.5,k*11);
      g.beginPath(); g.moveTo(tcx,tY-tR*1.65);
      g.quadraticCurveTo(tcx+tR*1.05,tY+tR*0.05,tcx,tY+tR*0.80);
      g.quadraticCurveTo(tcx-tR*1.05,tY+tR*0.05,tcx,tY-tR*1.65);
      g.closePath(); g.fillStyle="#bfe6f7"; g.fill();
      g.strokeStyle=ink; g.lineWidth=Math.max(1.2,k*3.0*ST.lw); g.stroke();
     }
     continue;
    }
    g.beginPath(); g.ellipse(c[0],c[1],rx,ry,0,0,Math.PI*2); g.fillStyle="#ffffff"; g.fill();
    const pr=Math.min(rx,ry)*0.46*clamp(1.28-0.46*eo,0.40,1.06);
    const px2=c[0]+Math.sin(tN*0.75+sd*1.3)*rx*0.11+tl*0,
          py2=c[1]+Math.cos(tN*0.95)*ry*0.09+Math.max(0,-mc)*ry*0.10;
    g.beginPath(); g.ellipse(px2,py2,pr,pr*1.06,0,0,Math.PI*2); g.fillStyle=ink; g.fill();
    g.beginPath(); g.arc(px2-pr*0.34,py2-pr*0.42,pr*0.30,0,Math.PI*2); g.fillStyle="#ffffff"; g.fill();
    const lid=clamp(1-eo+sq*0.40,0,1);
    if(lid>0.05){
     // جفن منحني: قوس بينزل على العين، مش شرطة أفقية
     const lidY=c[1]-ry+2*ry*lid, sag=ry*0.34*lid;
     const lf=x=>lidY+sag*(1-Math.pow((x-c[0])/rx,2));
     g.save();
     g.beginPath(); g.ellipse(c[0],c[1],rx,ry,0,0,Math.PI*2); g.clip();
     g.beginPath(); g.moveTo(c[0]-rx-1,c[1]-ry-1); g.lineTo(c[0]+rx+1,c[1]-ry-1);
     for(let i=24;i>=0;i--){const xx=c[0]-rx+(2*rx)*i/24; g.lineTo(xx,lf(xx));}
     g.closePath(); g.fillStyle=ch.skin||"#ffd9b0"; g.fill();
     g.beginPath();
     for(let i=0;i<=24;i++){const xx=c[0]-rx+(2*rx)*i/24; i?g.lineTo(xx,lf(xx)):g.moveTo(xx,lf(xx));}
     g.strokeStyle=ink; g.lineWidth=lwL; g.lineCap="round"; g.stroke();
     g.restore();
    }
    g.beginPath(); g.ellipse(c[0],c[1],rx,ry,0,0,Math.PI*2);
    g.strokeStyle=ink; g.lineWidth=lwL; g.stroke();
    if(ex.tears){
     const tt=Math.max(0,Math.sin(tN*1.7+sd));
     const tcx=c[0]+sd*rx*0.58, tY=c[1]+ry*(0.85+tt*0.50), tR=Math.max(2.5,k*11);
     g.beginPath(); g.moveTo(tcx,tY-tR*1.65);
     g.quadraticCurveTo(tcx+tR*1.05,tY+tR*0.05,tcx,tY+tR*0.80);
     g.quadraticCurveTo(tcx-tR*1.05,tY+tR*0.05,tcx,tY-tR*1.65);
     g.closePath(); g.fillStyle="#bfe6f7"; g.fill();
     g.strokeStyle=ink; g.lineWidth=Math.max(1.2,k*3.0*ST.lw); g.stroke();
    }
   }
   // حواجب مخروطية: رفيعة من ناحية النن وتخين من برة، والزاوية هي اللي شايلة التعبير
   for(const sd of [-1,1]){
    const by=CY-56, inner=CX+sd*22, outer=CX+sd*142, yb=by-br*30;
    const A=Math.abs(br)*46;
    const inY=yb+(sadB?-A:0)+(angB?A:0);
    const outY=yb+(sadB?A*0.55:0)+(angB?-A*0.30:0)+tl*18;
    const midX=(inner+outer)/2, midY=(inY+outY)/2-(10+12*Math.max(0,br));
    const Q0=map([inner,inY]), Q1=map([midX,midY]), Q2=map([outer,outY]);
    const N=10, tIn=Math.max(1.4,k*2.4), tOut=Math.max(2.2,k*8.8), cur=[];
    for(let i=0;i<=N;i++){const u=i/N,w0=(1-u)*(1-u),w1=2*(1-u)*u,w2=u*u;
     cur.push([w0*Q0[0]+w1*Q1[0]+w2*Q2[0], w0*Q0[1]+w1*Q1[1]+w2*Q2[1]]);}
    const eTop=[], eBot=[];
    for(let i=0;i<=N;i++){
     const th=(tIn*(1-i/N)+tOut*(i/N))*0.5;
     const a2=cur[Math.max(0,i-1)], b2=cur[Math.min(N,i+1)];
     let tx=b2[0]-a2[0], ty=b2[1]-a2[1]; const l2=Math.hypot(tx,ty)||1; tx/=l2; ty/=l2;
     eTop.push([cur[i][0]-ty*th, cur[i][1]+tx*th]);
     eBot.push([cur[i][0]+ty*th, cur[i][1]-tx*th]);
    }
    g.beginPath(); g.moveTo(eTop[0][0],eTop[0][1]);
    for(let i=1;i<=N;i++)g.lineTo(eTop[i][0],eTop[i][1]);
    for(let i=N;i>=0;i--)g.lineTo(eBot[i][0],eBot[i][1]);
    g.closePath(); g.fillStyle=ink; g.fill();
    g.strokeStyle=ink; g.lineWidth=Math.max(1,k*1.2*ST.lw); g.lineJoin="round"; g.stroke();
   }
   // نن
   {
    const n1=map([CX,CY+78]), n2=map([CX-12,CY+96]);
    g.beginPath(); g.moveTo(n1[0],n1[1]);
    g.quadraticCurveTo(n1[0]-k*16,n1[1]+k*8,n2[0],n2[1]);
    g.strokeStyle=ink; g.lineWidth=lwL; g.lineCap="round"; g.stroke();
   }
   // فم: بيغيّر شكله مع الصوت والتعبير — خط مقفول، فتحة بسنّة، فتحة كبيرة بلسان
   {
    const mW=clamp(ex.mouthW==null?1:ex.mouthW,0.4,1.7), mH=clamp(ex.mouthH==null?1:ex.mouthH,0.4,2.0);
    const teethK=clamp(ex.teeth==null?0.5:ex.teeth,0,1), tongueK=clamp(ex.tongue||0,0,1);
    const my=CY+132, halfW=76*wd*mW*(1+0.10*Math.max(0,mc));
    const cornerY=my-mc*30, cyC=my+mc*22;
    const aT=map([CX-halfW,cornerY]), bT=map([CX+halfW,cornerY]);
    if(opM<0.12){
     const cT=map([CX,cyC+7]);
     g.beginPath(); g.moveTo(aT[0],aT[1]); g.quadraticCurveTo(cT[0],cT[1],bT[0],bT[1]);
     g.strokeStyle=ink; g.lineWidth=Math.max(2,k*4.6*ST.lw); g.lineCap="round"; g.stroke();
     if(mc>0.15){
      for(const s2 of [aT,bT]){
       const dir=(s2===aT?-1:1);
       g.beginPath(); g.moveTo(s2[0],s2[1]); g.lineTo(s2[0]+dir*k*8, s2[1]-k*10);
       g.strokeStyle=ink; g.lineWidth=Math.max(1.6,k*3.0*ST.lw); g.lineCap="round"; g.stroke();
      }
     }
    } else {
     const cTop=map([CX,cyC-opM*18*mH]), cBot=map([CX,cyC+opM*62*mH]);
     const pathM=()=>{g.beginPath(); g.moveTo(aT[0],aT[1]); g.quadraticCurveTo(cTop[0],cTop[1],bT[0],bT[1]);
      g.quadraticCurveTo(cBot[0],cBot[1],aT[0],aT[1]); g.closePath();};
     pathM(); g.fillStyle="#4a2320"; g.fill();
     g.save(); pathM(); g.clip();
     // سنّة: شريط أبيض على الحرف العلوي جوه الفم
     if(teethK>0.15){
      const th2=Math.max(0.8,k*opM*11*teethK);
      g.beginPath(); g.moveTo(aT[0],aT[1]); g.quadraticCurveTo(cTop[0],cTop[1],bT[0],bT[1]);
      g.strokeStyle="#fff6ee"; g.lineWidth=th2*2; g.lineCap="butt"; g.stroke();
     }
     if(opM>0.45&&tongueK>0.15){
      const tg=map([CX,cyC+opM*50*mH]);
      g.beginPath(); g.ellipse(tg[0],tg[1],k*halfW*0.50,k*opM*18,0,0,Math.PI*2);
      g.fillStyle="#b6554f"; g.fill();
     }
     g.restore();
     pathM(); g.strokeStyle=ink; g.lineWidth=Math.max(2,k*5.0*ST.lw); g.lineJoin="round"; g.stroke();
     g.beginPath(); g.moveTo(aT[0],aT[1]); g.quadraticCurveTo(cTop[0],cTop[1],bT[0],bT[1]);
     g.strokeStyle=ink; g.lineWidth=Math.max(1.4,k*2.4*ST.lw); g.lineCap="round"; g.stroke();
    }
   }
   // خدود: رفعة الوجنة والبلاش
   {
    const ck=clamp((ex.cheek||0)*ea,-1,1), bl=clamp((ex.blush||0)*ea,0,1);
    if(Math.abs(ck)>0.02||bl>0.02){
     for(const sd of [-1,1]){
      const q=map([CX+sd*100,CY+96-ck*10]);
      const rx2=k*32*(1+0.10*Math.abs(ck)), ry2=k*19;
      if(bl>0.02){g.beginPath(); g.ellipse(q[0],q[1],rx2,ry2,0,0,Math.PI*2);
       g.fillStyle=alpha("#e8735f",0.28*bl); g.fill();}
      if(ck>0.05){g.beginPath(); g.ellipse(q[0],q[1]-k*7,rx2*0.9,ry2*0.65,0,0,Math.PI*2);
       g.fillStyle=alpha(shadeC(ch.skin||"#ffd9b0",.82),0.30*ck); g.fill();}
     }
    }
   }
  }
 }
 if(ST.eye==="traced"){
 // الفم: نفس مكان الفم في الرسمة، بيتفتح مع الصوت
 {
  const op=clamp((P.mouth&&P.mouth.o)||0,0,1);
  const mc=clamp((ex.mouthCurve==null?.25:ex.mouthCurve)*ea,-1,1), mw=clamp(1+((ex.wide==null?1:ex.wide)-1)*ea,.7,1.3);
  const pt=(x,y)=>map([542+(x-542)*mw, y]);
  const a=pt(486,338-mc*16), b=pt(542,352+op*40+mc*10), c=pt(598,338-mc*16), d=pt(542,344+op*3);
  g.beginPath(); g.moveTo(a[0],a[1]); g.quadraticCurveTo(b[0],b[1],c[0],c[1]); g.quadraticCurveTo(d[0],d[1],a[0],a[1]); g.closePath();
  if(op>0.08){ g.fillStyle="#412621"; g.fill(); }
  g.strokeStyle=ink; g.lineWidth=Math.max(1,k*2.6*ST.lw); g.lineJoin="round"; g.stroke();
 }
 }
 // دموع لما التعبير فيه عياط
 if(ST.eye==="traced"&&ex.tears){
  for(const c of [[612,300],[440,322]]){
   const q=map([c[0],c[1]]), r=Math.max(1.2,k*13);
   g.beginPath(); g.moveTo(q[0],q[1]-r*1.5);
   g.quadraticCurveTo(q[0]+r,q[1]+r*.2,q[0],q[1]+r*1.3);
   g.quadraticCurveTo(q[0]-r,q[1]+r*.2,q[0],q[1]-r*1.5);
   g.closePath(); g.fillStyle="#8fb8d8"; g.fill();
   g.strokeStyle=ink; g.lineWidth=Math.max(.8,k*1.4); g.stroke();
  }
 }
}
function headShape(g,cam,P,fill,L){
 if(!headPath(g,cam,P,1))return;
 const p=cam.proj(P.headC);
 const R=Math.max(.8,P.headR*p.s);
 const gr=g.createRadialGradient(p.x-L.x*R*.45,p.y-L.y*R*.45,R*.05,p.x,p.y,R*1.02);
 gr.addColorStop(0,shadeC(fill,1.20));gr.addColorStop(.55,fill);gr.addColorStop(1,shadeC(fill,.62));
 g.fillStyle=gr;g.fill();
 g.strokeStyle=alpha(shadeC(fill,.4),.6);g.lineWidth=1;g.stroke();
 /* نعومة الوجنة وخط الفك: تظليل جوه الشكل نفسه، من غير حدود */
 g.save();g.clip();
 const cg=g.createRadialGradient(p.x-R*.30,p.y+R*.34,R*.02,p.x-R*.30,p.y+R*.34,R*.78);
 cg.addColorStop(0,alpha(shadeC(fill,.72),.10));cg.addColorStop(1,alpha(shadeC(fill,.66),0));
 g.fillStyle=cg;g.fillRect(p.x-R*1.2,p.y-R*1.2,R*2.4,R*2.4);
 const tg=g.createRadialGradient(p.x+R*.42,p.y-R*.30,R*.02,p.x+R*.42,p.y-R*.30,R*.72);
 tg.addColorStop(0,alpha(shadeC(fill,.78),.07));tg.addColorStop(1,alpha(shadeC(fill,.70),0));
 g.fillStyle=tg;g.fillRect(p.x-R*1.2,p.y-R*1.2,R*2.4,R*2.4);
 g.restore();
}

/* ---------- رسم الشخصية ---------- */
function drawChar(g,cam,P,ch,p,t,hairChains,L,ls){
 M=rigM(ch);
 if(ch.look&&LOOKS[ch.look])ch=Object.assign({},ch,LOOKS[ch.look]);
 P.face=FACES[ch.face||'A']||FACES.A;
 const BT=P.BT||{};
 const F=P.headF;
 FLATV=ch.flat?1:0;
 const h=P.h,bd=P.bd, skin=ch.skin||"#e8b98f", shirt=ch.shirt||"#3f6fd8", pants=ch.pants||"#2a2f45",
  shoes=ch.shoes||"#1a1a22", hairC=ch.hair||"#241a17", line=shadeC(skin,.35);
 const OUT=ch.outline===0?null:(ch.flat?alpha("#141414",.88):alpha(shadeC(shirt,.25),.55));
 const items=[];
 const push=(z,fn)=>items.push({z:z,f:fn});
 const dep=pt=>{const q=cam.proj(pt);return q.vis?q.z:0};
 const rThigh=M.thigh*h*.148*bd, rShin=M.shin*h*.109*bd, rUp=M.upper*h*.105*bd, rFore=M.fore*h*.090*bd;
 const sleeve=clamp(ch.sleeve==null?.55:ch.sleeve,0,1);
 const wd=ch.top||"sweater", botS=ch.bottom||"trousers", hatS=ch.hat||"none";
 const inner=ch.shirt2||"#eef1f7";
 const sleeveLen=({sweater:sleeve,shirt:clamp(sleeve,.55,.7),jacket:clamp(sleeve,.78,.9),hoodie:.92,vest:0})[wd];
 const cov=(botS==="shorts")?.5:((botS==="skirt"||botS==="dress"||botS==="abaya")?0:1);

 function leg(hip,knee,ank,toe){
  push(dep(vlerp(hip,ank,.5))+(cov<=0.02?10:0),()=>{
   const skinL=alpha(line,.3);
   const calf=vlerp(knee,ank,.34), thg=vlerp(hip,knee,.28);
   limbSil(g,cam,[hip,thg,knee,calf,ank],[rThigh*1.02,rThigh*1.08,rThigh*.84,rShin*.9,rShin*.58],skin,L,skinL,1);
   const hem0=cov>=1?ank:vlerp(knee,ank,clamp(cov,0,1));
   const noTrousers=cov<=0.02;
   const clh=(P.cloth&&P.cloth.hem)?P.cloth.hem[4]:null;
   const hem=clh?vadd(hem0,V(clh.x*.34,clh.y*.34,clh.z*.34)):hem0;
   if(!noTrousers)limbSil(g,cam,[hip,thg,knee,calf,hem],[rThigh*1.14,rThigh*1.2,rThigh*.92,rShin*.98,rShin*.66],pants,L,OUT,STYLE_OF(ch).lw);
   if(cov>=1){
    crease(g,cam,knee,calf,rShin,.16,1.2,shadeC(pants,.60),.55,1.3);
    crease(g,cam,knee,calf,rShin,.26,-1.0,shadeC(pants,1.20),.35,1.1);
    crease(g,cam,calf,hem,rShin,.55,1.0,shadeC(pants,.62),.45,1.2);
    fabric(g,cam,hip,hem,rThigh*.8,pants,7);
    const hA=cam.proj(hem), hB=cam.proj(calf);
    if(hA.vis&&hB.vis){
     const ax=Math.atan2(hA.y-hB.y,hA.x-hB.x);
     g.beginPath();g.ellipse(hA.x,hA.y,Math.max(1,rShin*.66*hA.s),Math.max(.8,rShin*.20*hA.s),ax,0.35,Math.PI-0.35);
     g.strokeStyle=alpha(shadeC(pants,.55),.65);g.lineWidth=1.2;g.stroke();
    }
   }
   const wr=(P.cloth&&P.cloth.hem)?P.cloth.hem[2]:null;
   if(wr&&cov>=1){
    const w1=cam.proj(vadd(vlerp(knee,hem,.35),V(wr.x*.5,0,wr.z*.5))), w2=cam.proj(vadd(vlerp(knee,hem,.85),V(wr.x*.9,wr.y*.6,wr.z*.9)));
    if(w1.vis&&w2.vis){g.beginPath();g.moveTo(w1.x-w1.s*rShin*.35,w1.y);g.quadraticCurveTo(w1.x+w1.s*rShin*.2,(w1.y+w2.y)/2,w2.x-w2.s*rShin*.2,w2.y);
     g.strokeStyle=alpha(shadeC(pants,.62),.5);g.lineWidth=1.2;g.stroke();}
   }
   const gl=vadd(hip,vadd(vmul(F,-1),vmul(rightW(P.yaw),0)));
   const gp=vadd(vadd(hip,vadd(vmul(F,-M.hipHalf*h*.52),V(0,-M.hipHalf*h*.5,0))),vmul(rightW(P.yaw),0));
   ball(g,cam,gp,rThigh*.72,pants,L,null);
   ball(g,cam,ank,rShin*.62,shoes,L,alpha(shadeC(shoes,.4),.6));
   const a1=cam.proj(ank),a2=cam.proj(toe);
   if(a1.vis&&a2.vis){
    const bare=(ch.shoes==="bare"||ch.feet==="bare");
    const fcol=bare?skin:shoes, fout=bare?alpha(line,.32):alpha(shadeC(shoes,.35),.55);
    drawFoot(a1,a2,rShin*a1.s,bare,fcol,fout);
   }
  });
 }
 leg(P.hipL,P.knL,P.ankL,P.toeL);
 leg(P.hipR,P.knR,P.ankR,P.toeR);


 if(cov>=1||botS==="shorts")push(dep(P.hip)-1.5,()=>{
  /* حوض واحد متصل: من الخصر لوسط الفخذين، من غير خطوط فواصل */
  const rw=rightW(P.yaw);
  const ycol=(botS==="abaya"||botS==="dress"||botS==="skirt"||cov>=1)?pants:skin;
  const waistP=vadd(P.hip,V(0,M.hipH*h*.12,0));
  const wl=vadd(waistP,vmul(rw,-M.hipHalf*h*.96*bd)), wr2=vadd(waistP,vmul(rw,M.hipHalf*h*.96*bd));
  const hl=vadd(vadd(P.hipL,vmul(rw,-rThigh*1.22)),V(0,M.hipH*h*.06,0));
  const hr=vadd(vadd(P.hipR,vmul(rw,rThigh*1.22)),V(0,M.hipH*h*.06,0));
  const tl=vadd(vlerp(P.hipL,P.knL,.30),vmul(rw,-rThigh*1.02));
  const tr=vadd(vlerp(P.hipR,P.knR,.30),vmul(rw,rThigh*1.02));
  const il=vadd(vlerp(P.hipL,P.knL,.16),vmul(rw,rThigh*.72));
  const ir=vadd(vlerp(P.hipR,P.knR,.16),vmul(rw,-rThigh*.72));
  const cr=vadd(vlerp(P.hipL,P.hipR,.5),V(0,-M.hipH*h*.09,0));
  const Q=[wl,hl,tl,il,cr,ir,tr,hr,wr2].map(q=>cam.proj(q));
  if(Q.every(q=>q.vis)){
   g.beginPath();
   g.moveTo(Q[0].x,Q[0].y);
   g.quadraticCurveTo(Q[1].x,Q[1].y,Q[2].x,Q[2].y);
   g.quadraticCurveTo(Q[3].x,Q[3].y,Q[4].x,Q[4].y);
   g.quadraticCurveTo(Q[5].x,Q[5].y,Q[6].x,Q[6].y);
   g.quadraticCurveTo(Q[7].x,Q[7].y,Q[8].x,Q[8].y);
   g.quadraticCurveTo((Q[8].x+Q[0].x)/2,(Q[8].y+Q[0].y)/2-2,Q[0].x,Q[0].y);
   g.closePath();
   const gr=g.createLinearGradient(Q[8].x,Q[8].y,Q[4].x,Q[4].y);
   gr.addColorStop(0,shadeC(ycol,1.10));gr.addColorStop(.45,ycol);gr.addColorStop(1,shadeC(ycol,.88));
   g.fillStyle=gr;g.fill();
   g.strokeStyle=alpha(shadeC(ycol,.62),.4);g.lineWidth=1.2;
   g.beginPath();g.moveTo(Q[0].x,Q[0].y);g.quadraticCurveTo(Q[1].x,Q[1].y,Q[2].x,Q[2].y);g.stroke();
   g.beginPath();g.moveTo(Q[8].x,Q[8].y);g.quadraticCurveTo(Q[7].x,Q[7].y,Q[6].x,Q[6].y);g.stroke();
  }
  // خط الخصر ناعم من غير فاصل
  const nz=cam.proj(waistP);
  if(nz.vis){
   const rg2=g.createRadialGradient(nz.x,nz.y,M.hipHalf*h*.10*nz.s,nz.x,nz.y,M.hipHalf*h*1.0*bd*nz.s);
   rg2.addColorStop(0,alpha(shadeC(ycol,1.12),.20));rg2.addColorStop(1,alpha(shadeC(ycol,1.12),0));
   g.beginPath();g.ellipse(nz.x,nz.y,M.hipHalf*h*1.0*bd*nz.s,M.hipHalf*h*.30*bd*nz.s,0,0,TAU);
   g.fillStyle=rg2;g.fill();
  }
 });
 if(ch.outer){
  const skZ0=Math.min(dep(P.hip),dep(vlerp(P.hipL,P.ankL,.45)),dep(vlerp(P.hipR,P.ankR,.45)))-7.0;
  push(skZ0,()=>{
   const outerC=ch.outer, trimC=ch.trim||shadeC(outerC,1.55);
   const rw=rightW(P.yaw), fw=P.headF;
   const hemY=M.ankle*h*.74;
   const hemC=V(P.hip.x,hemY,P.hip.z);
   const hemR=M.hipHalf*h*2.06*bd;
   const CL=(P.cloth&&P.cloth.hem)?P.cloth.hem:null;
   const neckF=vadd(vadd(P.neck,vmul(fw,M.hipHalf*h*.30)),V(0,-M.chest*h*.10,0));
   [-1,1].forEach(sd=>{
    const shP=sd<0?P.shL:P.shR;
    const shOut=vadd(shP,vadd(vmul(rw,sd*M.shoulder*h*.44*bd),V(0,M.chest*h*.02,0)));
    const sideHem=vadd(hemC,vadd(vmul(rw,sd*hemR),vmul(fw,hemR*.06)));
    const cl=CL?CL[sd<0?2:6]:{x:0,y:0,z:0};
    const sideH2=vadd(sideHem,V(cl.x*.6,cl.y*.5,cl.z*.6));
    const frontHem=vadd(hemC,vadd(vadd(vmul(fw,hemR*.30),vmul(rw,sd*hemR*.30)),V(cl.x*.4,cl.y*.5,cl.z*.4)));
    const neckS=vadd(neckF,vmul(rw,sd*M.hipHalf*h*.10*bd));
    const A=cam.proj(shOut), B=cam.proj(sideH2), C=cam.proj(frontHem), D=cam.proj(neckS);
    if(!(A.vis&&B.vis&&C.vis&&D.vis))return;
    g.beginPath();
    g.moveTo(A.x,A.y);
    g.quadraticCurveTo((A.x+B.x)/2+sd*3,(A.y+B.y)/2,B.x,B.y);
    g.quadraticCurveTo((B.x+C.x)/2,(B.y+C.y)/2,C.x,C.y);
    g.quadraticCurveTo((C.x+D.x)/2+sd*2,(C.y+D.y)/2,D.x,D.y);
    g.quadraticCurveTo((D.x+A.x)/2,(D.y+A.y)/2,A.x,A.y);
    g.closePath();
    const og=g.createLinearGradient(A.x,A.y,B.x,B.y);
    og.addColorStop(0,shadeC(outerC,1.16));og.addColorStop(.55,outerC);og.addColorStop(1,shadeC(outerC,.72));
    g.fillStyle=og;g.fill();
    if(OUT){g.strokeStyle=alpha(shadeC(outerC,.35),.6);g.lineWidth=1.2;g.stroke();}
    g.beginPath();g.moveTo(D.x,D.y);g.quadraticCurveTo((C.x+D.x)/2+sd*2,(C.y+D.y)/2,C.x,C.y);
    g.strokeStyle=trimC;g.lineWidth=Math.max(1.8,2.4*Math.min(1.4,D.s));g.stroke();
    g.beginPath();g.moveTo(D.x,D.y);g.quadraticCurveTo((C.x+D.x)/2+sd*2,(C.y+D.y)/2,C.x,C.y);
    g.strokeStyle=alpha(shadeC(trimC,.55),.55);g.lineWidth=Math.max(.8,1.1*D.s*.4);g.stroke();
    if(ch.lace){
     const Kx=(C.x+D.x)/2+sd*2, Ky=(C.y+D.y)/2, nl=16;
     for(let i=0;i<=nl;i++){
      const u=i/nl, iu=1-u;
      const lx=iu*iu*D.x+2*iu*u*Kx+u*u*C.x, ly=iu*iu*D.y+2*iu*u*Ky+u*u*C.y;
      const lr=Math.max(1.1,2.0*Math.min(1.5,D.s));
      g.beginPath();g.arc(lx+sd*lr*.55,ly,lr,0,TAU);
      g.fillStyle=trimC;g.fill();
      g.strokeStyle=alpha(shadeC(trimC,.55),.5);g.lineWidth=.7;g.stroke();
     }
    }
    for(let k=0;k<2;k++){
     const u=.28+k*.34;
     const p1=cam.proj(vlerp(shOut,neckF,u*.35)), p2=cam.proj(vlerp(sideH2,frontHem,u));
     if(p1.vis&&p2.vis){
      g.beginPath();g.moveTo(p1.x,p1.y);
      g.quadraticCurveTo((p1.x+p2.x)/2+sd*(3+k*2),(p1.y+p2.y)/2,p2.x,p2.y);
      g.strokeStyle=alpha(shadeC(outerC,.66),.4);g.lineWidth=1.3;g.stroke();
     }
    }
   });
  });
 }
 if(botS==="skirt"||botS==="dress"||botS==="abaya"){
  const skZ=Math.min(dep(P.hip),dep(vlerp(P.hipL,P.ankL,.45)),dep(vlerp(P.hipR,P.ankR,.45)))+1.0;
  /* ظهر القماش: نفس المقاطع (خصر/حوض/ركبة/ذيل) بس على النص الخلفي،
     في الجارمنت تلف حوالين الجسم وتفضل شغالة من أي زاوية */
  push(skZ+14,()=>{
   const rw=rightW(P.yaw), fw=P.headF;
   const isSkirt=botS==="skirt", isAbaya=botS==="abaya";
   const up=vadd(P.hip,V(0,M.hipH*h*(isSkirt?.16:.34),0));
   const kn=vlerp(P.knL,P.knR,.5);
   const hemY=M.ankle*h*(isAbaya?.97:.80);
   const hemC=isSkirt?vlerp(P.hip,kn,.98):V(P.hip.x,hemY,P.hip.z);
   const hemR=M.hipHalf*h*(isSkirt?1.86:(isAbaya?1.98:1.80))*bd;
   const CL=(P.cloth&&P.cloth.hem)?P.cloth.hem:null;
   const latB=p=>vdot(p,rw);
   const easeB=rThigh*1.30, hipCB=vlerp(P.hipL,P.hipR,.5);
   const hipLatB=Math.max(Math.abs(latB(P.hipL)-latB(hipCB)),Math.abs(latB(P.hipR)-latB(hipCB)))+easeB;
   const kneeLatB=Math.max(Math.abs(latB(P.knL)-latB(kn)),Math.abs(latB(P.knR)-latB(kn)))+rThigh*1.06;
   const waistLatB=Math.max(M.hipHalf*h*1.02*bd,hipLatB*.66);
   const NB=9, WB=[],HB=[],KB=[],RB=[];
   for(let i=0;i<NB;i++){
    const a=(Math.PI*.5-.21)+(Math.PI+.42)*(i/(NB-1)), wx=Math.sin(a), wz=Math.cos(a);
    const cl=CL?CL[Math.min(8,NB-1-i)]:{x:0,y:0,z:0};
    WB.push(vadd(up,vadd(vmul(rw,wx*waistLatB),vmul(fw,wz*M.hipHalf*h*.50*bd))));
    HB.push(vadd(hipCB,vadd(vmul(rw,wx*hipLatB),vmul(fw,wz*easeB*1.15))));
    const knSideB=wx>0?P.knR:P.knL;
    const knBB=vlerp(kn,knSideB,Math.max(0,-wz)*.45);
    KB.push(vadd(knBB,vadd(vmul(rw,wx*kneeLatB),vmul(fw,wz*(wz<0?Math.max(kneeLatB*.68,Math.max(vdot(P.knL,fw),vdot(P.knR,fw))-vdot(kn,fw)+rThigh*1.15):kneeLatB*.68)))));
    const offB=vadd(vmul(rw,wx*hemR),vmul(fw,wz*(wz<0?Math.max(hemR*.62,(-Math.min(vdot(P.ankL,fw),vdot(P.ankR,fw))+vdot(hemC,fw))*.85+4):hemR*.62)));
    RB.push(vadd(vadd(hemC,offB),V(cl.x,cl.y*.85,cl.z)));
   }
   const spB=WB.map(q=>cam.proj(q)).concat(HB.map(q=>cam.proj(q))).concat(KB.map(q=>cam.proj(q))).concat(RB.map(q=>cam.proj(q)));
   if(!spB.every(q=>q.vis))return;
   const A=i=>spB[i], B2=i=>spB[NB+i], C2=i=>spB[2*NB+i], D2=i=>spB[3*NB+i];
   const segB=(X,i,Y,j)=>{const a=X(i),b=Y(j);g.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2,b.x,b.y);};
   g.beginPath();g.moveTo(A(0).x,A(0).y);
   segB(A,0,B2,0);segB(B2,0,C2,0);segB(C2,0,D2,0);
   for(let i=1;i<NB;i++)segB(D2,i-1,D2,i);
   segB(D2,NB-1,C2,NB-1);segB(C2,NB-1,B2,NB-1);segB(B2,NB-1,A,NB-1);
   g.quadraticCurveTo((A(NB-1).x+A(0).x)/2,(A(NB-1).y+A(0).y)/2-2,A(0).x,A(0).y);
   g.closePath();
   const sgB=g.createLinearGradient(A(4).x,A(4).y,D2(4).x,D2(4).y);
   sgB.addColorStop(0,shadeC(pants,1.02));sgB.addColorStop(.55,shadeC(pants,.93));sgB.addColorStop(1,shadeC(pants,.82));
   g.fillStyle=sgB;g.fill();
   if(OUT){g.strokeStyle=alpha(shadeC(pants,.35),.45);g.lineWidth=1.2;g.stroke();}
  });
  push(skZ,()=>{
   const rw=rightW(P.yaw), fw=P.headF;
   const isSkirt=botS==="skirt", isAbaya=botS==="abaya";
   const up=vadd(P.hip,V(0,M.hipH*h*(isSkirt?.16:.34),0));
   const kn=vlerp(P.knL,P.knR,.5);
   const hemY=M.ankle*h*(isAbaya?.97:.80);
   const hemC=isSkirt?vlerp(P.hip,kn,.98):V(P.hip.x,hemY,P.hip.z);
   const hemR=M.hipHalf*h*(isSkirt?1.86:(isAbaya?1.98:1.80))*bd;
   const CL=(P.cloth&&P.cloth.hem)?P.cloth.hem:null;
   const ring=[];
   /* المشي: الرجل الأمامية ترفع طرف الذيل من ناحيتها وتدفعه لقدام،
      فالخطوة تبان من غير ما القماش يقصر */
   const walking=(P.act==="walk"||P.act==="run");
   const spanRef=Math.max(20,(M.thigh+M.shin)*h*.42);
   const dx=P.ankR.z-P.ankL.z;   /* الخطوة في محور التقدم (z) مش الجنب */
   const leadDir=dx>=0?1:-1, la=clamp(Math.abs(dx)/spanRef,0,1);
   const hemFwdEarly=Math.max(hemR*.62,(Math.max(vdot(P.ankL,fw),vdot(P.ankR,fw))-vdot(hemC,fw))*.85+4);
   for(let i=0;i<9;i++){
    const a=(-Math.PI*.5-.21)+(Math.PI+.42)*(i/8), sx=Math.sin(a), cz=Math.cos(a);
    const off=vadd(vmul(rw,sx*hemR),vmul(fw,cz*(cz>0?hemFwdEarly:hemR*.62)));
    const cl=CL?CL[Math.min(8,i)]:{x:0,y:0,z:0};
    const yk=cz>0?.45:1;
    let lift=0, push=0;
    if(walking){
     const front=Math.max(0,cz);
     const lead=clamp(.5+.5*sx*leadDir,0,1);
     const sideFade=1-Math.abs(sx);            /* الذيل عند الجناب يفضل على الأرض */
     /* قوس ناعم: بيتفتح في النص وبيقل تدريجياً للجناب — من غير زاوية مكسورة */
     const arc=(.35+.65*front)*(.40+.60*sideFade);
     lift=arc*(6+la*30)*(.35+.65*lead);
     push=arc*la*10*lead;
    }
    ring.push(vadd(vadd(vadd(hemC,off),vmul(fw,push)),V(cl.x,cl.y*.85*yk+lift,cl.z)));
   }
   /* مقطع القماش: أربع حلقات (الخصر، الحوض، الركبة، الذيل).
      مقاس الحوض والركبة مشتق من مفاصل الرجل نفسها + سمك الفخذ،
      فالرجل جوه القماش في أي لقطة ومش جنبه */
   const lat=p=>vdot(p,rw);
   const ease=rThigh*1.30;
   const hipC=vlerp(P.hipL,P.hipR,.5);
   const hipLat=Math.max(Math.abs(lat(P.hipL)-lat(hipC)),Math.abs(lat(P.hipR)-lat(hipC)))+ease;
   const kneeLat=Math.max(Math.abs(lat(P.knL)-lat(kn)),Math.abs(lat(P.knR)-lat(kn)))+rThigh*1.06;
   const waistLat=Math.max(M.hipHalf*h*1.02*bd,hipLat*.66);
   const kneeR=kneeLat;
   /* القماش لازم يوسع قدام بقدر الركبة والمشي، وإلا الرجل تخرق القماش من الجنب */
   const kzF=Math.max(vdot(P.knL,fw),vdot(P.knR,fw))-vdot(kn,fw);
   const azF=Math.max(vdot(P.ankL,fw),vdot(P.ankR,fw))-vdot(hemC,fw);
   const kneeFwd=Math.max(kneeLat*.68,kzF+rThigh*1.15);
   const hemFwd=Math.max(hemR*.62,azF*.85+4);
   const waistRing=[],hipRing=[],kneeRing=[];
   for(let i=0;i<9;i++){
    const a=(-Math.PI*.5-.21)+(Math.PI+.42)*(i/8), wx=Math.sin(a), wz=Math.cos(a);
    waistRing.push(vadd(up,vadd(vmul(rw,wx*waistLat),vmul(fw,wz*M.hipHalf*h*.50*bd))));
    hipRing.push(vadd(hipC,vadd(vmul(rw,wx*hipLat),vmul(fw,wz*ease*1.15))));
    /* القماش بيلف على الركبة اللي في النص: الرجل الأمامية بتدفع القماش لقدام */
    const knSide=wx>0?P.knR:P.knL;
    const knB=vlerp(kn,knSide,clamp(wz,0,1)*.55);
    kneeRing.push(vadd(knB,vadd(vmul(rw,wx*kneeLat),vmul(fw,wz*(wz>0?kneeFwd:kneeLat*.68)))));
   }
   const sp=waistRing.map(q=>cam.proj(q)).concat(hipRing.map(q=>cam.proj(q))).concat(kneeRing.map(q=>cam.proj(q))).concat(ring.map(q=>cam.proj(q)));
   const nC=9;
   if(sp.every(q=>q.vis)){
    const W=i=>sp[i], HP=i=>sp[nC+i], K=i=>sp[2*nC+i], H=i=>sp[3*nC+i];
    const seg=(A,i,B,j)=>{const a=A(i),b=B(j);g.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2,b.x,b.y);};
    g.beginPath();
    g.moveTo(W(0).x,W(0).y);
    seg(W,0,HP,0); seg(HP,0,K,0); seg(K,0,H,0);
    for(let i=1;i<nC;i++)seg(H,i-1,H,i);
    seg(H,nC-1,K,nC-1); seg(K,nC-1,HP,nC-1); seg(HP,nC-1,W,nC-1);
    g.quadraticCurveTo((W(nC-1).x+W(0).x)/2,(W(nC-1).y+W(0).y)/2-2,W(0).x,W(0).y);
    g.closePath();
    const sg=g.createLinearGradient(W(0).x,W(0).y,H(4).x,H(4).y);
    sg.addColorStop(0,shadeC(pants,1.10));sg.addColorStop(.55,pants);sg.addColorStop(1,shadeC(pants,.86));
    g.fillStyle=sg;g.fill();
    if(OUT){g.strokeStyle=OUT;g.lineWidth=1.2;g.stroke();}
    /* خط الركبة: القماش بيلف على الرجل، فالركبة بتبان كبروز هادي مع طية تحتها */
    for(let i=1;i<nC-1;i++){
     const a=K(i-1),b=K(i);
     g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+1.2,b.x,b.y);
     g.strokeStyle=alpha(shadeC(pants,.72),.34);g.lineWidth=1.2;g.stroke();
    }
    [P.knL,P.knR].forEach(kn=>{
     const kp=cam.proj(vadd(kn,vmul(fw,kneeR*.5)));
     if(!kp.vis)return;
     const pr=Math.max(3,kneeR*kp.s*.52);
     const pg=g.createRadialGradient(kp.x,kp.y,pr*.15,kp.x,kp.y,pr);
     pg.addColorStop(0,alpha(shadeC(pants,1.16),.20));pg.addColorStop(1,alpha(shadeC(pants,1.16),0));
     g.beginPath();g.ellipse(kp.x,kp.y,pr*.9,pr*1.25,0,0,TAU);g.fillStyle=pg;g.fill();
     const fold=cam.proj(vadd(vadd(kn,vmul(fw,kneeR*.42)),V(0,-kneeR*.45,0)));
     if(fold.vis){
      g.beginPath();g.moveTo(kp.x-pr*.5,kp.y+pr*.2);
      g.quadraticCurveTo(kp.x-pr*.2,kp.y+pr*1.1,fold.x-pr*.4,fold.y);
      g.strokeStyle=alpha(shadeC(pants,.70),.30);g.lineWidth=1.1;g.stroke();
     }
    });
   }
   // فتحة القماش الأمامية: بتبان كخيط غامق بيتفتح مع الخطوة
   if(walking&&la>.04){
    const pA=cam.proj(vadd(vlerp(P.hip,P.chest,-.02),vmul(fw,hemR*.08)));
    const pB=cam.proj(vadd(hemC,vmul(fw,hemR*.08)));
    if(pA.vis&&pB.vis){
     g.beginPath();g.moveTo(pA.x,pA.y);
     g.quadraticCurveTo((pA.x+pB.x)/2+la*5,(pA.y+pB.y)/2,pB.x,pB.y);
     g.strokeStyle=alpha(shadeC(pants,.40),.25+.45*la);g.lineWidth=Math.max(1.2,la*7*pA.s);g.stroke();
    }
   }
   // طيات رأسية نازلة من الخصر للذيل + فتحة أمامية بأزرار + رقبة + تطريز
   const ph=(P.cloth?P.cloth.phase:0);
   const isLong=(botS==="abaya"||botS==="dress");
   if(isLong){
    for(let fi2=0;fi2<5;fi2++){
     const a0=-.62+fi2*.31;
     const top=vadd(up,vadd(vmul(rw,Math.sin(a0)*M.hipHalf*h*.92*bd),vmul(fw,Math.cos(a0)*M.hipHalf*h*.40)));
     const bot=vadd(ring[1+fi2],V(Math.sin(ph*1.6+fi2)*1.2,0,0));
     const t1=cam.proj(top), b1=cam.proj(bot);
     if(t1.vis&&b1.vis){
      g.beginPath();g.moveTo(t1.x,t1.y);
      g.quadraticCurveTo((t1.x+b1.x)/2+Math.sin(ph*1.2+fi2)*4,(t1.y+b1.y)/2,b1.x,b1.y);
      g.strokeStyle=alpha(shadeC(pants,.66),.45);g.lineWidth=1.4;g.stroke();
      g.beginPath();g.moveTo(t1.x+1.6,t1.y);
      g.quadraticCurveTo((t1.x+b1.x)/2+2.4+Math.sin(ph*1.2+fi2)*4,(t1.y+b1.y)/2,b1.x+1.6,b1.y);
      g.strokeStyle=alpha(shadeC(pants,1.22),.30);g.lineWidth=1.1;g.stroke();
     }
    }
    // فتحة أمامية
    const pTop=cam.proj(vadd(up,vmul(fw,M.hipHalf*h*.42))), pBot=cam.proj(vadd(ring[4],vmul(fw,1)));
    if(pTop.vis&&pBot.vis){
     const w2=Math.max(1.6,M.hipHalf*h*.05*pTop.s);
     g.beginPath();g.moveTo(pTop.x-w2,pTop.y);g.lineTo(pBot.x-w2*1.6,pBot.y);g.strokeStyle=alpha(shadeC(pants,.55),.55);g.lineWidth=1.2;g.stroke();
     g.beginPath();g.moveTo(pTop.x+w2,pTop.y);g.lineTo(pBot.x+w2*1.6,pBot.y);g.stroke();
     for(let bi2=1;bi2<=4;bi2++){
      const u2=bi2/5;
      g.beginPath();g.arc(pTop.x+(pBot.x-pTop.x)*u2,pTop.y+(pBot.y-pTop.y)*u2,Math.max(1,w2*.8),0,TAU);
      g.fillStyle=shadeC(pants,1.45);g.fill();
      g.strokeStyle=alpha(shadeC(pants,.45),.8);g.lineWidth=.8;g.stroke();
     }
    }
    // رقبة واقفة
    const nk=cam.proj(vadd(P.neck,V(0,-M.chest*h*.02,0)));
    if(nk.vis){
     const nw=Math.max(2,M.shoulder*h*.155*nk.s), nh=Math.max(1.2,M.shoulder*h*.072*nk.s);
     /* فتحة رقبة صغيرة بشكلها عند قاعدة الرقبة، والقفلة تحتها — مش بيضة على الصدر */
     g.beginPath();
     g.moveTo(nk.x-nw,nk.y-nh*.15);
     g.quadraticCurveTo(nk.x-nw*.55,nk.y+nh*1.45,nk.x,nk.y+nh*1.85);
     g.quadraticCurveTo(nk.x+nw*.55,nk.y+nh*1.45,nk.x+nw,nk.y-nh*.15);
     g.quadraticCurveTo(nk.x,nk.y-nh*.35,nk.x-nw,nk.y-nh*.15);
     g.closePath();
     g.fillStyle=shadeC(pants,.42);g.fill();
     g.strokeStyle=alpha(shadeC(pants,.55),.55);g.lineWidth=Math.max(1,nw*.09);g.stroke();
     g.beginPath();g.moveTo(nk.x,nk.y+nh*1.85);g.lineTo(nk.x,nk.y+nh*3.0);
     g.strokeStyle=alpha(shadeC(pants,.6),.45);g.lineWidth=Math.max(1,nw*.09);g.stroke();
    }
    // تطريز على الصدر
    if(ch.embroidery){
     const ec=cam.proj(vadd(vlerp(P.hip,P.chest,.72),vmul(fw,M.hipHalf*h*.30)));
     if(ec.vis){
      const ew=M.shoulder*h*.62*ec.s, eh=M.chest*h*.34*ec.s;
      g.save();
      g.beginPath();g.rect(ec.x-ew,ec.y-eh*.7,ew*2,eh*1.4);g.clip();
      for(let r2=0;r2<7;r2++){
       const yy=ec.y-eh*.7+r2*eh*.24;
       g.beginPath();g.moveTo(ec.x-ew,yy);g.lineTo(ec.x+ew,yy);
       g.strokeStyle="rgba(206,170,86,.85)";g.lineWidth=1.1;g.stroke();
       for(let sx2=-ew;sx2<ew;sx2+=Math.max(3,ew*.18)){
        g.beginPath();g.moveTo(ec.x+sx2,yy-1.6);g.lineTo(ec.x+sx2+1.6,yy+1.6);
        g.strokeStyle="rgba(232,206,140,.9)";g.lineWidth=.9;g.stroke();
       }
      }
      g.restore();
      g.beginPath();g.rect(ec.x-ew,ec.y-eh*.7,ew*2,eh*1.4);
      g.strokeStyle="rgba(198,160,74,.9)";g.lineWidth=1.2;g.stroke();
     }
    }
   }
   for(let w=0;w<3;w++){
    const a0=-.55+w*.55+Math.sin(ph*2.1+w*1.3)*.10;
    const p1=cam.proj(vadd(up,vadd(vmul(rw,Math.sin(a0)*M.hipHalf*h*.9*bd),vmul(fw,Math.cos(a0)*M.hipHalf*h*.35))));
    const p2=cam.proj(vadd(ring[2+w*2],V(Math.sin(ph*2.6+w)*1.4,0,0)));
    if(p1.vis&&p2.vis){g.beginPath();g.moveTo(p1.x,p1.y);
     g.quadraticCurveTo((p1.x+p2.x)/2+Math.sin(ph*1.7+w)*3,(p1.y+p2.y)/2,p2.x,p2.y);
     g.strokeStyle=alpha(shadeC(pants,.6),.45);g.lineWidth=1.2;g.stroke();}
   }
  });
 }
 push(dep(vlerp(P.chest,P.neck,.4)),()=>{
  const a=cam.proj(vlerp(P.hip,P.chest,.55)), b=cam.proj(P.neck);
  if(a.vis&&b.vis){
   const tcol=shirt;
   const aw=cam.proj(vlerp(P.hip,P.chest,.8)), a0=cam.proj(P.hip);
   const bst=BT.bust>0;
   const loose=(botS==="abaya"||botS==="dress");
   const low=vlerp(P.hip,P.chest,loose?-.20:.02);
   const v5b=!!ch.head2d;
   const fac=loose
    ? [.86,.86,.84,.80,.74,1.0]
    : (v5b
       ? (bst?[.92,.76,.74,.96,.92,.70]:[.90,.74,.72,.95,.92,.70])   // v5: وسط أضيق وحوض أوضح
       : (bst?[.86,.80,.84,.94,.90,.70]:[.82,.78,.80,.95,.92,.72]));
   const trArr=fac.map(f=>M.shoulder*h*f*bd);
   limbSil(g,cam,[low,vlerp(P.hip,P.chest,.30),vlerp(P.hip,P.chest,.52),vlerp(P.hip,P.chest,.72),vlerp(P.hip,P.chest,.90),P.neck],trArr,tcol,loose?null:L,loose?null:OUT,1.2,loose);
   if(!loose){
    crease(g,cam,vlerp(P.hip,P.chest,.16),vlerp(P.hip,P.chest,.24),M.hipHalf*h*1.02*bd,.5,1.6,shadeC(tcol,.62),.45,1.3);
    crease(g,cam,vlerp(P.hip,P.chest,.30),vlerp(P.hip,P.chest,.38),M.hipHalf*h*.98*bd,.5,-1.4,shadeC(tcol,1.18),.28,1.1);
   }
   fabric(g,cam,low,P.neck,M.hipHalf*h*.9*bd,tcol,9);
   if(BT.bust>0&&!(botS==="abaya"||botS==="dress")){
    const ub=cam.proj(vadd(vlerp(P.hip,P.chest,.60),vmul(F,M.hipHalf*h*.30)));
    if(ub.vis){
     const rx=M.shoulder*h*.62*ub.s, ry=M.shoulder*h*.20*ub.s;
     const cg=g.createRadialGradient(ub.x,ub.y,ry*.1,ub.x,ub.y,rx);
     cg.addColorStop(0,alpha(shadeC(tcol,.70),.26));cg.addColorStop(.7,alpha(shadeC(tcol,.80),.10));cg.addColorStop(1,alpha(shadeC(tcol,.80),0));
     g.beginPath();g.ellipse(ub.x,ub.y,rx,ry,0,0,TAU);g.fillStyle=cg;g.fill();
    }
   }
   if(wd==="jacket"){
    const rw2=rightW(P.yaw);
    const neckV=vadd(P.neck,V(0,-M.chest*h*.16,0));
    const vPoint=vadd(vlerp(P.hip,P.chest,.62),vmul(F,M.hipHalf*h*.34));
    {const nL=vadd(P.neck,vadd(vmul(rw2,-M.shoulder*h*.20*bd),V(0,-M.chest*h*.16,0)));
     const nR=vadd(P.neck,vadd(vmul(rw2,M.shoulder*h*.20*bd),V(0,-M.chest*h*.16,0)));
     const Q3=[nL,nR,vPoint].map(q=>cam.proj(q));
     if(Q3.every(q=>q.vis)){g.beginPath();g.moveTo(Q3[0].x,Q3[0].y);g.lineTo(Q3[1].x,Q3[1].y);g.lineTo(Q3[2].x,Q3[2].y);g.closePath();
      g.fillStyle=inner;g.fill();}}
    const hemL=vadd(vlerp(P.hip,P.chest,-.10),vmul(rw2,-M.hipHalf*h*1.02*bd));
    const hemR=vadd(vlerp(P.hip,P.chest,-.10),vmul(rw2,M.hipHalf*h*1.02*bd));
    const midHem=vadd(vlerp(P.hip,P.chest,-.06),vmul(F,M.hipHalf*h*.30));
    [-1,1].forEach(sd=>{
     const shP=sd<0?P.shL:P.shR;
     const shoulderOut=vadd(shP,vmul(rw2,sd*M.shoulder*h*.30*bd));
     const neckS=vadd(neckV,vmul(rw2,sd*M.shoulder*h*.20*bd));
     const hemS=sd<0?hemL:hemR;
     const P4=[shoulderOut,neckS,vPoint,midHem,hemS].map(q=>cam.proj(q));
     if(P4.every(q=>q.vis)){
      g.beginPath();g.moveTo(P4[0].x,P4[0].y);
      g.quadraticCurveTo((P4[0].x+P4[1].x)/2,(P4[0].y+P4[1].y)/2,P4[1].x,P4[1].y);
      g.lineTo(P4[2].x,P4[2].y);
      g.quadraticCurveTo((P4[2].x+P4[3].x)/2,(P4[2].y+P4[3].y)/2,P4[3].x,P4[3].y);
      g.lineTo(P4[4].x,P4[4].y);
      g.quadraticCurveTo((P4[4].x+P4[0].x)/2+sd*6,(P4[4].y+P4[0].y)/2,P4[0].x,P4[0].y);
      g.closePath();
      const jg=g.createLinearGradient(P4[0].x,P4[0].y,P4[4].x,P4[4].y);
      jg.addColorStop(0,shadeC(shirt,1.10));jg.addColorStop(1,shadeC(shirt,.92));
      g.fillStyle=jg;g.fill();
      if(OUT){g.strokeStyle=OUT;g.lineWidth=1.2;g.stroke();}
      // ياقة البدلة
      const lap=vadd(neckS,vadd(vmul(rw2,sd*M.shoulder*h*.10*bd),V(0,-M.chest*h*.30,0)));
      const lp1=cam.proj(neckS), lp2=cam.proj(lap), lp3=cam.proj(vadd(vPoint,vmul(rw2,sd*M.shoulder*h*.06)));
      if(lp1.vis&&lp2.vis&&lp3.vis){
       g.beginPath();g.moveTo(lp1.x,lp1.y);g.lineTo(lp2.x,lp2.y);g.lineTo(lp3.x,lp3.y);g.closePath();
       g.fillStyle=shadeC(shirt,1.22);g.fill();
       if(OUT){g.strokeStyle=alpha(OUT,.8);g.lineWidth=1;g.stroke();}
      }
     }
    });
   }
   if(wd==="shirt"){
    const nc=cam.proj(P.neck);
    if(nc.vis){const cw=Math.max(1,M.shoulder*h*.175*nc.s),chh=Math.max(1,M.shoulder*h*.125*nc.s);
     /* قبة القميص: طرقتين مايلين بره، بينهم فتحة V، مش مثلثين لازقين في النص */
     [-1,1].forEach(sd=>{
      g.beginPath();
      g.moveTo(nc.x+sd*cw*.22,nc.y-chh*.45);
      g.lineTo(nc.x+sd*cw,nc.y+chh*.30);
      g.quadraticCurveTo(nc.x+sd*cw*.62,nc.y+chh*1.25,nc.x+sd*cw*.10,nc.y+chh*1.05);
      g.closePath();
      g.fillStyle=shadeC(shirt,sd<0?.94:.88);g.fill();
      g.strokeStyle=alpha(shadeC(shirt,.62),.20);g.lineWidth=Math.max(1,cw*.10);g.stroke();
     });}
    for(let bi=1;bi<=4;bi++){const q=cam.proj(vlerp(a,b,.18+bi*.16));
     if(q.vis){g.beginPath();g.arc(q.x,q.y,Math.max(1,q.s*1.05),0,TAU);g.fillStyle=shadeC(shirt,.55);g.fill();}}
   }
   if(wd==="hoodie"){
    ball(g,cam,vadd(P.neck,vadd(vmul(P.headF,-M.headR*h*.62),V(0,-M.chest*h*.1,0))),M.headR*h*.66,shadeC(shirt,.86),L,OUT);
   }

   const c1=cam.proj(P.neck);
   const sL=cam.proj(P.shL), sR=cam.proj(P.shR);
   /* خط الكتف بقى جزء من شكل الجسم نفسه: مفيش رقعة مستطيلة */
  }
 });
 push(dep(P.neck)-1,()=>{
  /* عمود الرقبة: من قاعدة الرقبة لفك الرأس، بعرض طبيعي وطوله ظاهر بين الكتف والذقن */
  const a=cam.proj(vadd(P.neck,V(0,-M.chest*h*.06,0)));
  const b=cam.proj(vadd(P.neck,vmul(P.headUp,(M.neck*h+M.headR*h*.86)*BT.head*(BT.makeup?.88:1))));
  if(a.vis&&b.vis){
   const rb=Math.max(1.4,M.shoulder*h*.232*bd*a.s), rt=Math.max(1.1,M.shoulder*h*.182*bd*b.s);
   const dx=b.x-a.x, dy=b.y-a.y, dl=Math.hypot(dx,dy)||1;
   const nx=-dy/dl, ny=dx/dl, ux=dx/dl, uy=dy/dl;
   /* الرقبة مضايقة: أعرض عند الكتف وأضيق تحت الفك، وقمتها مستخبية ورا الراس */
   g.beginPath();
   g.moveTo(a.x+nx*rb,a.y+ny*rb);
   g.quadraticCurveTo(a.x+nx*rb*1.02+ux*dl*.5,a.y+ny*rb*1.02+uy*dl*.5,b.x+nx*rt,b.y+ny*rt);
   g.lineTo(b.x-nx*rt,b.y-ny*rt);
   g.quadraticCurveTo(a.x-nx*rb*1.02+ux*dl*.5,a.y-ny*rb*1.02+uy*dl*.5,a.x-nx*rb,a.y-ny*rb);
   g.lineTo(a.x-nx*rb+ux*rb*2.0,a.y-ny*rb+uy*rb*2.0);
   g.lineTo(a.x+nx*rb+ux*rb*2.0,a.y+ny*rb+uy*rb*2.0);
   g.closePath();
   g.fillStyle=shadeC(skin,.93);g.fill();
   /* تظليل ناعم على جنب واحد بدل خطوط في النص */
   g.beginPath();
   g.moveTo(b.x+nx*rt*.86,b.y+ny*rt*.86);
   g.quadraticCurveTo(a.x+nx*rb*.80+ux*dl*.45,a.y+ny*rb*.80+uy*dl*.45,a.x+nx*rb*.52,a.y+ny*rb*.52);
   g.strokeStyle=alpha(shadeC(skin,.62),.09);g.lineWidth=Math.max(2,rt*.55);g.lineCap="round";g.stroke();
   /* ظل تحت الذقن على الرقبة: يوصل الراس بالرقبة من غير حد */
   const sg=g.createRadialGradient(b.x,b.y+rt*.2,rt*.1,b.x,b.y+rt*.2,rt*2.1);
   sg.addColorStop(0,alpha(shadeC(skin,.48),.40));sg.addColorStop(.55,alpha(shadeC(skin,.58),.15));sg.addColorStop(1,alpha(shadeC(skin,.58),0));
   g.fillStyle=sg;g.fillRect(b.x-rt*2.4,b.y-rt*1.2,rt*4.8,rt*4.2);
   /* الرقبة بتدخل في القميص من غير خط ياقة مرسوم: الظل الناعم تحتها كفاية */

  }
 });
 function rr(g,x,y,w,h,r){
 const rr2=Math.min(r,Math.abs(w)/2,Math.abs(h)/2);
 g.beginPath();
 g.moveTo(x+rr2,y);
 g.lineTo(x+w-rr2,y);g.quadraticCurveTo(x+w,y,x+w,y+rr2);
 g.lineTo(x+w,y+h-rr2);g.quadraticCurveTo(x+w,y+h,x+w-rr2,y+h);
 g.lineTo(x+rr2,y+h);g.quadraticCurveTo(x,y+h,x,y+h-rr2);
 g.lineTo(x,y+rr2);g.quadraticCurveTo(x,y,x+rr2,y);
 g.closePath();
}
function crease(g,cam,a,b,r,u,sag,col,al,w){
 const pa=cam.proj(a), pb=cam.proj(b);
 if(!pa.vis||!pb.vis)return;
 const x=pa.x+(pb.x-pa.x)*u, y=pa.y+(pb.y-pa.y)*u;
 const dx=pb.x-pa.x, dy=pb.y-pa.y, d=Math.hypot(dx,dy)||1;
 const nx=-dy/d, ny=dx/d, ux=dx/d, uy=dy/d;
 const rr=Math.max(1.2,r*pa.s*.88);
 g.beginPath();g.moveTo(x-nx*rr,y-ny*rr);g.quadraticCurveTo(x+ux*sag*pa.s,y+uy*sag*pa.s,x+nx*rr,y+ny*rr);
 g.strokeStyle=alpha(col,al);g.lineWidth=w||1.1;g.stroke();
}
function fabric(g,cam,a,b,r,fill,n){
 const pa=cam.proj(a), pb=cam.proj(b);
 if(!pa.vis||!pb.vis)return;
 const dx=pb.x-pa.x, dy=pb.y-pa.y, d=Math.hypot(dx,dy)||1;
 const nx=-dy/d, ny=dx/d, ux=dx/d, uy=dy/d;
 for(let i=0;i<n;i++){
  const t=(i+.5)/n, off=(i%2?1:-1)*r*pa.s*.18;
  const x=pa.x+dx*t+nx*off, y=pa.y+dy*t+ny*off;
  g.beginPath();g.moveTo(x-ux*r*pa.s*.5,y-uy*r*pa.s*.5);g.lineTo(x+ux*r*pa.s*.5,y+uy*r*pa.s*.5);
  g.strokeStyle=alpha(i%2?shadeC(fill,1.14):shadeC(fill,.80),.16);g.lineWidth=1;g.stroke();
 }
}
function drawFoot(p1,p2,r,bare,col,outline){
 const dx=p2.x-p1.x, dy=p2.y-p1.y, L=Math.hypot(dx,dy)||1;
 const ux=dx/L, uy=dy/L, nx=-uy, ny=ux, W=Math.max(2.2,r*1.12);
 const at=(u,v)=>[p1.x+ux*u+nx*v, p1.y+uy*u+ny*v];
 g.beginPath();
 let q=at(-W*.35,-W*.80); g.moveTo(q[0],q[1]);
 g.quadraticCurveTo(p1.x+ux*L*.05+nx*-W*.95,p1.y+uy*L*.05+ny*-W*.95,...at(L*.30,-W*1.02));
 g.quadraticCurveTo(p2.x+nx*-W*.95,p2.y+ny*-W*.95,...at(L*.98,-W*.88));
 g.quadraticCurveTo(p2.x+ux*W*.62+nx*-W*.5,p2.y+uy*W*.62+ny*-W*.5,...at(L*1.16,0));
 g.quadraticCurveTo(p2.x+ux*W*.62+nx*W*.5,p2.y+uy*W*.62+ny*W*.5,...at(L*.98,W*.88));
 g.quadraticCurveTo(p1.x+ux*L*.05+nx*W*.95,p1.y+uy*L*.05+ny*W*.95,...at(L*.30,W*1.02));
 g.quadraticCurveTo(p1.x+nx*W*.85,p1.y+ny*W*.85,...at(-W*.35,W*.80));
 g.quadraticCurveTo(p1.x-ux*W*.55,p1.y-uy*W*.55,...at(-W*.85,0));
 g.closePath();
 const fg=g.createLinearGradient(p1.x,p1.y-W*.6,p1.x,p1.y+W*.9);
 fg.addColorStop(0,shadeC(col,1.12));fg.addColorStop(.55,col);fg.addColorStop(1,shadeC(col,.78));
 g.fillStyle=fg;g.fill();
 if(outline){g.strokeStyle=outline;g.lineWidth=1;g.stroke();}
 if(!bare){
  const ang=Math.atan2(uy,ux);
  const cx=p1.x+ux*L*.46, cy=p1.y+uy*L*.46;
  const halfL=Math.max(6,L*.62), halfW=Math.max(3,W*.82);
  g.save();
  g.translate(cx,cy);g.rotate(ang);
  // النعل: سماكة وحرف
  rr(g,-halfL,halfW*.10,halfL*2,halfW*.52,halfW*.22);
  g.fillStyle=shadeC(col,.26);g.fill();
  g.strokeStyle=alpha(shadeC(col,.10),.8);g.lineWidth=1;g.stroke();
  // الكعب
  rr(g,-halfL,halfW*.28,halfL*.52,halfW*.44,halfW*.10);
  g.fillStyle=shadeC(col,.14);g.fill();
  // وش الجزمة
  rr(g,-halfL*.97,-halfW*.58,halfL*1.92,halfW*1.06,halfW*.44);
  const ug=g.createLinearGradient(0,-halfW*.6,0,halfW*.5);
  ug.addColorStop(0,shadeC(col,1.22));ug.addColorStop(.55,col);ug.addColorStop(1,shadeC(col,.74));
  g.fillStyle=ug;g.fill();
  if(outline){g.strokeStyle=outline;g.lineWidth=1;g.stroke();}
  // كاب المقدمة
  g.beginPath();g.arc(halfL*.52,0,halfW*.52,-1.15,1.15);
  g.strokeStyle=alpha(shadeC(col,.55),.8);g.lineWidth=1.2;g.stroke();
  // فتحة الرقبة
  g.beginPath();g.ellipse(-halfL*.50,-halfW*.22,halfW*.44,halfW*.22,0,0,TAU);
  g.fillStyle=shadeC(col,.30);g.fill();
  g.strokeStyle=alpha(shadeC(col,.62),.7);g.lineWidth=1;g.stroke();
  // رباط
  for(let i=0;i<3;i++){
   const x0=-halfL*.16+i*halfW*.30;
   g.beginPath();g.moveTo(x0,-halfW*.52);g.lineTo(x0+halfW*.16,halfW*.05);
   g.strokeStyle=alpha(shadeC(col,1.5),.9);g.lineWidth=1.1;g.stroke();
  }
  // لمعة خفيفة
  g.beginPath();g.ellipse(halfL*.18,-halfW*.30,halfL*.34,halfW*.13,0,0,TAU);
  g.fillStyle=alpha(shadeC(col,1.5),.25);g.fill();
  g.restore();
  return;
 }
 const tw=[.34,.29,.24,.20,.16];
 for(let i=0;i<5;i++){
  const t=(i-2)/2, off=t*W*.74, rr=W*tw[i];
  const bx=p2.x+ux*rr*.30+nx*off, by=p2.y+uy*rr*.30+ny*off;
  g.beginPath();g.ellipse(bx,by,rr*1.15,rr*.95,Math.atan2(uy,ux),0,TAU);
  g.fillStyle=shadeC(col,i===0?1.06:.99);g.fill();
  if(outline){g.strokeStyle=outline;g.lineWidth=.8;g.stroke();}
  if(BT.nails){g.beginPath();g.ellipse(bx+ux*rr*.45,by+uy*rr*.45,rr*.55,rr*.45,Math.atan2(uy,ux),0,TAU);
   g.fillStyle="rgba(250,244,238,.9)";g.fill();}
 }
}
function drawHand(wr,dir3,side,curl,scale,skin,line){
  const pw=cam.proj(wr); if(!pw.vis)return null;
  const pf=cam.proj(vadd(wr,vmul(dir3,8)));
  let dx=pf.x-pw.x, dy=pf.y-pw.y; const dl=Math.hypot(dx,dy)||1; dx/=dl; dy/=dl;
  const px=-dy, py=dx;
  const S=Math.max(1.2,scale*pw.s);
  const H=S*2.6, palmL=H*.55, palmW=S*1.9, knuck=palmL*.90, fingerL=H*.45;
  const fw=palmW*.125, gap=palmW*.020;
  g.save();g.lineJoin="round";g.lineCap="round";
  /* الكف: الكتلة الأساسية */
  const palmPath=()=>{
   g.beginPath();
   g.moveTo(pw.x-px*palmW*.46,pw.y-py*palmW*.46);
   g.quadraticCurveTo(pw.x+dx*palmL*.48-px*palmW*.52,pw.y+dy*palmL*.48-py*palmW*.52,pw.x+dx*knuck-px*palmW*.50,pw.y+dy*knuck-py*palmW*.50);
   g.quadraticCurveTo(pw.x+dx*knuck+px*palmW*.50,pw.y+dy*knuck+py*palmW*.50,pw.x+px*palmW*.46,pw.y+py*palmW*.46);
   g.quadraticCurveTo(pw.x-dx*palmW*.10,pw.y-dy*palmW*.10,pw.x-px*palmW*.46,pw.y-py*palmW*.46);
   g.closePath();
  };
  palmPath();
  const pg=g.createLinearGradient(pw.x-px*S*.8,pw.y-py*S*.8,pw.x+px*S*.9,pw.y+py*S*.9);
  pg.addColorStop(0,shadeC(skin,1.12));pg.addColorStop(.55,skin);pg.addColorStop(1,shadeC(skin,.82));
  g.fillStyle=pg;g.fill();
  if(line){g.strokeStyle=line;g.lineWidth=1.1;g.stroke();}
  /* الصوابع: عرضها تُمن الكف، لازقة في بعضها، وطولة ٤٥٪ من اليد */
  const FL=[.86,.99,.95,.78];
  const base=[],segs=[];
  for(let fi=0;fi<4;fi++){
   const off=(fi-1.5)*(fw+gap);
   const bx=pw.x+dx*knuck+px*off, by=pw.y+dy*knuck+py*off;
   base.push({bx,by,ang:Math.atan2(dy,dx)+(fi-1.5)*.055});
   segs.push([fingerL*FL[fi]*.42,fingerL*FL[fi]*.34,fingerL*FL[fi]*.24]);
  }
  const joint=base.map(b=>({x:b.bx,y:b.by,ang:b.ang}));
  const path=[];
  for(let k=0;k<3;k++){
   for(let fi=0;fi<4;fi++){
    const st=joint[fi];
    const nx=Math.cos(st.ang), ny=Math.sin(st.ang);
    const ex=st.x+nx*segs[fi][k], ey=st.y+ny*segs[fi][k];
    path.push({x1:st.x,y1:st.y,x2:ex,y2:ey,w:fw*(1-k*.07)});
    st.x=ex;st.y=ey;st.ang+=curl*(k===0?.45:.85)+.045;
   }
  }
  if(line){path.forEach(q=>{g.beginPath();g.moveTo(q.x1,q.y1);g.lineTo(q.x2,q.y2);g.strokeStyle=line;g.lineWidth=Math.max(2,q.w+1.7);g.stroke();});}
  path.forEach((q,k)=>{g.beginPath();g.moveTo(q.x1,q.y1);g.lineTo(q.x2,q.y2);
   g.strokeStyle=k<4?shadeC(skin,1.03):skin;g.lineWidth=Math.max(1.6,q.w);g.stroke();});
  /* فواصل رفيعة بين الصوابع */
  for(let fi=0;fi<3;fi++){
   const a=joint[fi],b=joint[fi+1];
   g.beginPath();g.moveTo((a.x+b.x)/2,(a.y+b.y)/2);
   g.lineTo((a.x+b.x)/2-dx*S*.9,(a.y+b.y)/2-dy*S*.9);
   g.strokeStyle=alpha(shadeC(skin,.60),.22);g.lineWidth=Math.max(1,fw*.16);g.stroke();
  }
  /* الإبهام */
  {
   let bx=pw.x+px*palmW*.40+dx*palmL*.20, by=pw.y+py*palmW*.40+dy*palmL*.20;
   let ang=Math.atan2(dy,dx)-.85;
   const segsT=[S*.52,S*.44];
   const pts=[];
   for(let k=0;k<2;k++){
    const nx=Math.cos(ang), ny=Math.sin(ang);
    const ex=bx+nx*segsT[k], ey=by+ny*segsT[k];
    pts.push({x1:bx,y1:by,x2:ex,y2:ey,w:fw*1.12});
    bx=ex;by=ey;ang+=curl*.8+.10;
   }
   if(line){pts.forEach(q=>{g.beginPath();g.moveTo(q.x1,q.y1);g.lineTo(q.x2,q.y2);g.strokeStyle=line;g.lineWidth=Math.max(2,q.w+1.7);g.stroke();});}
   pts.forEach(q=>{g.beginPath();g.moveTo(q.x1,q.y1);g.lineTo(q.x2,q.y2);g.strokeStyle=shadeC(skin,.99);g.lineWidth=Math.max(1.6,q.w);g.stroke();});
  }
  g.restore();
  return {tip:{x:joint[1].x,y:joint[1].y}};
 }
 function drawHold(tip,dir,type){
  if(!type||type==="none")return;
  const up=V(0,1,0), fw=P.headF;
  const at=(k,u,f)=>vadd(tip,vadd(vmul(up,u),vmul(fw,f||0)));
  const col=type==="glass"?"#dceaf3":type==="cigarette"?"#f3f1ec":type==="vape"?"#333a48":type==="phone"?"#1b2230":type==="shisha"?"#8a5a2b":type==="food"?"#d9a86a":"#cfd8e2";
  if(type==="glass"){
   g.save();g.globalAlpha=.9;
   limbSil(g,cam,[at(0,1),at(0,14)],[4.6,5.2],col,L,alpha(line,.35),1);
   g.globalAlpha=1;
   limbSil(g,cam,[at(0,1.6),at(0,9.5)],[4.0,4.6],"#7fc3e8",null,null,0);
   const rim=cam.proj(at(0,14));
   if(rim.vis){g.beginPath();g.ellipse(rim.x,rim.y,5.2*rim.s,1.9*rim.s,0,0,TAU);g.fillStyle="rgba(255,255,255,.75)";g.fill();}
   g.restore();
  } else if(type==="cigarette"){
   limbSil(g,cam,[at(0,.5),at(0,8)],[1.2,1.1],col,L,alpha(line,.3),1);
   const em=cam.proj(at(0,8.6));
   if(em.vis){g.beginPath();g.arc(em.x,em.y,1.5*em.s,0,TAU);g.fillStyle="#e2603a";g.fill();}
  } else if(type==="vape"){
   limbSil(g,cam,[at(0,1),at(0,9)],[2.4,2.2],col,L,alpha(line,.4),1);
   const lt=cam.proj(at(0,9.4));
   if(lt.vis){g.beginPath();g.arc(lt.x,lt.y,1.3*lt.s,0,TAU);g.fillStyle="#6fd2ff";g.fill();}
  } else if(type==="phone"){
   limbSil(g,cam,[at(0,1),at(0,10)],[3.4,3.1],col,L,alpha(line,.4),1);
   const sc=cam.proj(at(0,6.4,.9));
   if(sc.vis){g.beginPath();g.ellipse(sc.x,sc.y,2.3*sc.s,4.2*sc.s,0,0,TAU);g.fillStyle="rgba(150,200,255,.85)";g.fill();}
  } else if(type==="food"){
   ball(g,cam,at(0,3.4),4.2,col,L,alpha(line,.35));
   ball(g,cam,at(0,6.2),2.6,shadeC(col,.9),L,null);
  } else if(type==="shisha"){
   limbSil(g,cam,[at(0,1),at(0,6)],[1.8,2.4],"#4a3a2c",L,alpha(line,.4),1);
   ball(g,cam,at(0,6.6),2.6,"#c8a24a",L,alpha(line,.4));
  }
 }
 function arm(sh,el,ha,side){
  push(dep(vlerp(sh,ha,.5))-2.2,()=>{
   const midEl=vlerp(sh,el,sleeveLen), sl=alpha(line,.35);
   const hd=vnorm(vsub(ha,el)), tip=vadd(ha,vmul(hd,rFore*.85));
   const armR=[rUp*1.42,rUp*.92,rUp*.72];   // wider deltoid so the sleeve merges into the torso
   const v5=!!ch.head2d, inkC=ch.flat?"#141414":"#241a12";
   if(v5){
    // دراع أنبوبة بعرض ثابت من الكتف للرسغ: نفس لون الكنزة، والفاصل خط كونتور بس
    const shIn=vlerp(sh,el,-0.20), wr=vlerp(el,ha,.90), rT=rUp*1.12;
    const pts=[shIn,el,wr].map(q=>cam.proj(q));
    if(pts.every(q=>q.vis)){
     const rads=pts.map(q=>rT*q.s), rad=(rads[0]+rads[1]+rads[2])/3;
     // أنبوبة بعرض ثابت: كل قطعة مستطيل، والوصلات دايرية — الخطوط الأول وبعدين التعبئة بتخفي الداخلي
     const segs=[];
     for(let i=0;i<pts.length-1;i++){
      const a=pts[i], b=pts[i+1], dx=b.x-a.x, dy=b.y-a.y, L2=Math.hypot(dx,dy)||1;
      segs.push({a,b,nx:-dy/L2,ny:dx/L2});
     }
     const quads=segs.map((q,i)=>{const r0=rads[i],r1=rads[i+1];
      return [[q.a.x+q.nx*r0,q.a.y+q.ny*r0],[q.b.x+q.nx*r1,q.b.y+q.ny*r1],
              [q.b.x-q.nx*r1,q.b.y-q.ny*r1],[q.a.x-q.nx*r0,q.a.y-q.ny*r0]];});
     const circles=pts.map((q,i)=>[q.x,q.y,rads[i]]);
     g.strokeStyle=inkC; g.lineWidth=2.2*STYLE_OF(ch).lw; g.lineJoin="round";
     for(let ci=1;ci<circles.length;ci++){const c=circles[ci]; g.beginPath(); g.arc(c[0],c[1],c[2],0,Math.PI*2); g.stroke(); }
     for(const q of quads){ g.beginPath(); g.moveTo(q[0][0],q[0][1]); for(let i=1;i<4;i++)g.lineTo(q[i][0],q[i][1]); g.closePath(); g.stroke(); }
     g.fillStyle=shirt;
     for(const c of circles){ g.beginPath(); g.arc(c[0],c[1],c[2],0,Math.PI*2); g.fill(); }
     for(const q of quads){ g.beginPath(); g.moveTo(q[0][0],q[0][1]); for(let i=1;i<4;i++)g.lineTo(q[i][0],q[i][1]); g.closePath(); g.fill(); }
     // حدود الأنبوبة الخارجية: الجانبين الطويلين بس

     // كمّايه على الرسغ
     const cw=pts[2], ce=pts[1];
     const ax=Math.atan2(cw.y-ce.y,cw.x-ce.x);
     g.beginPath(); g.ellipse(cw.x,cw.y,Math.max(1,rad),Math.max(.8,rad*.34),ax,0.2,Math.PI-0.2);
     g.strokeStyle=inkC; g.lineWidth=1.9; g.stroke();
    }
   } else {
    limbSil(g,cam,[sh,el,ha],armR,skin,L,sl,1);
   }
   const gripAmt=(ch.hold&&ch.hold.type&&((ch.hold.hand||"R")===side))?1:clamp(ch.grip==null?.34:ch.grip,0,1);
   if(v5&&STYLE_OF(ch).glove) drawGlove(ha,hd,side,gripAmt,rUp*2.0,inkC);
   else drawHand(ha,hd,side,gripAmt,v5?rUp*1.95:armR[2]*1.18,skin,sl);
   if(!v5&&sleeveLen>0.02){
    const clS=(P.cloth&&P.cloth.hem)?P.cloth.hem[side==="L"?0:8]:null;
    const cEnd=vlerp(sh,el,Math.min(1,sleeveLen+.07));
    const cEnd2=clS?vadd(cEnd,V(clS.x*.42,clS.y*.3,clS.z*.42)):cEnd;
    const fl=clamp(ch.flare||0,0,1);
    const sleeveR2=rUp*(.88+fl*.95);
    const pce=cam.proj(cEnd2), psh2=cam.proj(sh);
    if(pce.vis&&psh2.vis){
     g.save();
     limbSil(g,cam,[sh,el,ha],armR,skin,L,"__path",1);
     g.clip();
     const top=Math.min(pce.y,psh2.y)-rUp*psh2.s*2.4;
     g.fillStyle=shirt;
     g.fillRect(Math.min(pce.x,psh2.x)-rUp*psh2.s*3,top,Math.abs(pce.x-psh2.x)+rUp*psh2.s*6,Math.abs(pce.y-top));
     const hg=g.createLinearGradient(0,pce.y-rUp*pce.s*.55,0,pce.y+rUp*pce.s*.55);
     hg.addColorStop(0,alpha(shadeC(shirt,.72),0));hg.addColorStop(1,alpha(shadeC(shirt,.62),.34));
     g.fillStyle=hg;g.fillRect(Math.min(pce.x,psh2.x)-rUp*psh2.s*3,pce.y-rUp*pce.s*.55,Math.abs(pce.x-psh2.x)+rUp*psh2.s*6,rUp*pce.s*1.1);
     g.restore();
    }
    if(ch.outer){
     const wEnd=vadd(ha,vmul(hd,rFore*.06));
     const oR2=rUp*(1.24+fl*1.15);
     limbSil(g,cam,[vlerp(sh,el,-.62),el,wEnd],[rUp*1.62,rUp*(1.05+fl*.45),oR2],ch.outer,L,alpha(shadeC(ch.outer,.32),.62),1.2);
     if(ch.trim){
      const oc=cam.proj(wEnd), os=cam.proj(vlerp(sh,el,-.62));
      if(oc.vis&&os.vis){
       const oax=Math.atan2(oc.y-os.y,oc.x-os.x);
       g.beginPath();g.ellipse(oc.x,oc.y,Math.max(1.2,oR2*oc.s),Math.max(1,oR2*.30*oc.s),oax,0.30,Math.PI-0.30);
       g.strokeStyle=ch.trim;g.lineWidth=Math.max(1.6,2.2*Math.min(1.4,oc.s));g.stroke();
      }
     }
    }
    if(sleeveLen>0.9){
     crease(g,cam,el,ha,rFore,.05,1.1,shadeC(shirt,.58),.55,1.3);
     crease(g,cam,el,ha,rFore,.13,-1.0,shadeC(shirt,1.22),.30,1.1);
    }
    crease(g,cam,vlerp(sh,el,.06),vlerp(sh,el,.22),rUp,.5,1.4,shadeC(shirt,.62),.45,1.2);
    fabric(g,cam,vlerp(sh,el,-.1),cEnd2,rUp*.8,shirt,5);
    const cE=cam.proj(cEnd2), cS=cam.proj(vlerp(sh,el,-.26));
    if(cE.vis&&cS.vis){
     const ax=Math.atan2(cE.y-cS.y,cE.x-cS.x);
     g.beginPath();g.ellipse(cE.x,cE.y,Math.max(1,sleeveR2*cE.s),Math.max(.8,rUp*.26*cE.s),ax,0.35,Math.PI-0.35);
     g.strokeStyle=alpha(shadeC(shirt,.52),.7);g.lineWidth=1.3;g.stroke();
    }
   }
   const holdSide=(ch.hold&&ch.hold.hand)||"R";
   if(ch.hold&&ch.hold.type&&holdSide===side)drawHold(vadd(ha,vmul(hd,rFore*.62)),hd,ch.hold.type);
  });
 }
 arm(P.shL,P.elL,P.haL,"L");
 arm(P.shR,P.elR,P.haR,"R");

 if(hairChains&&hairChains.length){
  hairChains.forEach(chain=>{
   const mid=chain[Math.floor(chain.length/2)];
   push(dep(mid.p),()=>{
    let prev=vadd(P.headC,vmul(P.headF,-P.headR*.6));
    for(let j=0;j<chain.length;j++){
     const nd=chain[j];
     cyl(g,cam,prev,nd.p,P.headR*(.42-.09*j),hairC,L,null);
     prev=nd.p;
    }
   });
  });
 }

 push(dep(P.chest)+0.5,()=>{
  if(ch.head2d&&window.BODY2){drawTorsoV5(g,cam,P,ch);drawSleevesV5(g,cam,P,ch);}
 });
 push(dep(P.headC)-2,()=>{
  if(ch.head2d&&window.HEAD){
  drawNeckV5(g,cam,P,ch);
  const crH=cam.right||V(1,0,0), RGH=P.headRight||V(1,0,0);
  const dtH=Math.abs(vdot(RGH,crH));
  const sm=clamp((0.44-dtH)/0.05,0,1);   // فرق كام فريم حوالين 65 درجة
  ch._sideMix=sm;
  if(sm<0.999){ g.save(); g.globalAlpha=1-sm; drawHeadV5(g,cam,P,ch,L); g.restore(); }
  if(sm>0.001){ g.save(); g.globalAlpha=sm; drawHeadSide(g,cam,P,ch,L); g.restore(); }
  ch._sideMix=0;
  return;
 }
  headShape(g,cam,P,skin,L);
  if((ch.hairStyle||"short")!=="none"&&!ch.hijab)drawHair(g,cam,P,ch,L);
  drawHat(g,cam,P,ch,L);
  if(ch.hijab)drawHijab(g,cam,P,ch,L,false);
  g.save();
  {const hp=headPath(g,cam,P,1.0);if(hp)g.clip();}
  drawFace(g,cam,P,ch,L,t);
  g.restore();
  if(ch.hijab)drawHijab(g,cam,P,ch,L,true);
 });
 items.sort((a,b)=>b.z-a.z);
 for(const it of items){try{it.f()}catch(e){try{window.__rigerr=String(e&&e.stack||e)}catch(x){}}}
}

function drawHijab(g,cam,P,ch,L,under){
 const c=cam.proj(P.headC); if(!c.vis)return;
 const R=P.headR*c.s, col=ch.hijabColor||"#2f3a52", dark=shadeC(col,.72), lite=shadeC(col,1.16);
 g.save();
 if(!under){
  /* الطرحة: إطار بيحيط بالوش كله وبيوصل للكتف — الفتحة نفس شكل الوش، مش دايرة حواليه */
  g.beginPath();
  g.moveTo(c.x-R*1.16,c.y+R*.08);
  g.bezierCurveTo(c.x-R*1.20,c.y-R*.92,c.x-R*.66,c.y-R*1.24,c.x,c.y-R*1.24);
  g.bezierCurveTo(c.x+R*.66,c.y-R*1.24,c.x+R*1.20,c.y-R*.92,c.x+R*1.16,c.y+R*.08);
  g.bezierCurveTo(c.x+R*1.26,c.y+R*1.05,c.x+R*1.40,c.y+R*1.50,c.x+R*1.46,c.y+R*1.90);
  g.quadraticCurveTo(c.x,c.y+R*2.12,c.x-R*1.46,c.y+R*1.90);
  g.bezierCurveTo(c.x-R*1.40,c.y+R*1.50,c.x-R*1.26,c.y+R*1.05,c.x-R*1.16,c.y+R*.08);
  g.closePath();
  g.moveTo(c.x,c.y-R*1.044);
  g.bezierCurveTo(c.x+R*.594,c.y-R*1.044,c.x+R*.882,c.y-R*.396,c.x+R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x+R*.846,c.y+R*.468,c.x+R*.45,c.y+R*.81,c.x,c.y+R*.846);
  g.bezierCurveTo(c.x-R*.45,c.y+R*.81,c.x-R*.846,c.y+R*.468,c.x-R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x-R*.882,c.y-R*.396,c.x-R*.594,c.y-R*1.044,c.x,c.y-R*1.044);
  g.closePath();
  const rg=g.createLinearGradient(c.x-R,c.y-R,c.x+R,c.y+R);
  rg.addColorStop(0,lite);rg.addColorStop(.5,col);rg.addColorStop(1,dark);
  g.fillStyle=rg;g.fill("evenodd");
  g.strokeStyle=alpha(shadeC(col,.55),.85);g.lineWidth=1;
  g.beginPath();
  g.moveTo(c.x,c.y-R*1.044);
  g.bezierCurveTo(c.x+R*.594,c.y-R*1.044,c.x+R*.882,c.y-R*.396,c.x+R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x+R*.846,c.y+R*.468,c.x+R*.45,c.y+R*.81,c.x,c.y+R*.846);
  g.bezierCurveTo(c.x-R*.45,c.y+R*.81,c.x-R*.846,c.y+R*.468,c.x-R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x-R*.882,c.y-R*.396,c.x-R*.594,c.y-R*1.044,c.x,c.y-R*1.044);
  g.stroke();
  /* تلات طيات خفيفة في القماش على الكتف */
  [-1,0,1].forEach((sd,i)=>{
   const x0=c.x+sd*R*.378, y0=c.y+R*.945, y1=c.y+R*1.71;
   g.beginPath();g.moveTo(x0,y0);
   g.quadraticCurveTo(x0+sd*R*.09,y0+R*.405,x0+sd*R*.144,y1);
   g.strokeStyle=alpha(shadeC(col,.62),.35);g.lineWidth=Math.max(1,R*.027);g.stroke();
  });
 }
 if(under){
  /* شعر بسيط عند حرف القماش: شريط ناعم على الجبهة، وخصلات قصيرة عند الصُدغين بس.
     الوش نفسه (الجبهة الوسطى والخدود والفك) فاضي تماماً. */
  /* لون شعر داكن مضمون — لو اللوك مش حاطط لون شعر داكن بنستخدم بني غامق */
  const hcx=String(ch.hairColor||"");
  const hc=(/^#(0|1|2|3)/i.test(hcx)||/^#(4[0-9a-f]|5[0-5])/i.test(hcx.slice(0,3)))?hcx:"#241a16";
  g.save();
  g.beginPath();
  g.moveTo(c.x,c.y-R*1.044);
  g.bezierCurveTo(c.x+R*.594,c.y-R*1.044,c.x+R*.882,c.y-R*.396,c.x+R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x+R*.846,c.y+R*.468,c.x+R*.45,c.y+R*.81,c.x,c.y+R*.846);
  g.bezierCurveTo(c.x-R*.45,c.y+R*.81,c.x-R*.846,c.y+R*.468,c.x-R*.864,c.y+R*.036);
  g.bezierCurveTo(c.x-R*.882,c.y-R*.396,c.x-R*.594,c.y-R*1.044,c.x,c.y-R*1.044);
  g.closePath();
  g.clip();
  g.lineJoin="round";g.lineCap="round";
  g.strokeStyle=alpha(hc,.62);g.lineWidth=Math.max(1,R*.085);
  g.beginPath();
  g.moveTo(c.x-R*.94,c.y-R*.30);
  g.bezierCurveTo(c.x-R*.90,c.y-R*.88,c.x-R*.44,c.y-R*1.13,c.x,c.y-R*1.13);
  g.bezierCurveTo(c.x+R*.44,c.y-R*1.13,c.x+R*.90,c.y-R*.88,c.x+R*.94,c.y-R*.30);
  g.stroke();
  [-1,1].forEach(sd=>{
   for(let j=0;j<3;j++){
    const ax=sd*(.90-j*.055), ay=-.46+j*.10;
    const bx=c.x+ax*R, by=c.y+ay*R;
    g.beginPath();g.moveTo(bx,by);
    g.quadraticCurveTo(bx+sd*R*.03,by+R*.10,bx+sd*R*.07,by+R*(.20+j*.03));
    g.lineWidth=Math.max(.8,R*.036);g.strokeStyle=alpha(hc,.68);g.stroke();
   }
  });
  g.restore();
 }
 g.restore();
}
function drawHat(g,cam,P,ch,L){
 const hat=ch.hat||"none"; if(hat==="none")return;
 const C=P.headC,R=P.headR;
 const pc=cam.proj(vadd(C,vmul(P.headUp,R*.5))); if(!pc.vis)return;
 const Rpx=R*pc.s, col=ch.hatColor||ch.shirt||"#c2452f";
 g.beginPath();g.ellipse(pc.x,pc.y,Rpx*1.05,Rpx*.92,0,Math.PI,TAU);g.fillStyle=col;g.fill();
 g.strokeStyle=alpha(shadeC(col,.4),.7);g.lineWidth=Math.max(1,R*.05*pc.s);g.stroke();
 if(hat==="beanie"){
  g.fillStyle=col;g.fillRect(pc.x-Rpx*1.05,pc.y-Rpx*.06,Rpx*2.1,Rpx*.3);
  g.fillStyle=shadeC(col,.78);g.fillRect(pc.x-Rpx*1.05,pc.y+Rpx*.2,Rpx*2.1,Rpx*.12);
 } else {
  const fw=cam.proj(vadd(C,vmul(P.headF,R*1.1)));
  let dx=fw.x-pc.x, dy=fw.y-pc.y; const dl=Math.hypot(dx,dy)||1;
  g.beginPath();g.ellipse(pc.x+dx/dl*Rpx*.62,pc.y+dy/dl*Rpx*.3+Rpx*.06,Rpx*.9,Rpx*.3,Math.atan2(dy,dx),0,TAU);
  g.fillStyle=shadeC(col,.82);g.fill();
 }
}
function drawFace(g,cam,P,ch,L,tt){
 const BT=P.BT||{};
 const FC=P.face||{}, fEyeGap=FC.eyeGap||1, fEyeSize=FC.eyeSize||1, fBrowW=FC.browW||1,
  fBrowLen=FC.browLen||1, fNoseW=FC.noseW||1, fMouthW=FC.mouthW||1, fAge=FC.age||0;
 const C=P.headC,R=P.headR,F=P.headF,UP=P.headUp,RG=P.headRight,ex=P.expr||{};
 function surf(az,el,rr){
  const a=az*RAD,e=el*RAD;
  const n=vnorm(vadd(vadd(vmul(F,Math.cos(a)*Math.cos(e)),vmul(RG,Math.sin(a)*Math.cos(e)*HX)),vmul(UP,Math.sin(e))));
  const pt=vadd(C,vmul(n,R*(rr||1)));
  const view=vnorm(vsub(cam.pos,pt));
  const vis=vdot(n,view);
  const pr=cam.proj(pt);
  return {p:pt,n:n,vis:vis,x:pr.x,y:pr.y,s:pr.s};
 }
 const open=clamp(ex.eye==null?1:ex.eye,0,1.3);
 const brow=clamp(ex.brow||0,-1,1);
 const curve=clamp(ex.mouthCurve==null?.25:ex.mouthCurve,-1,1);
 const dark=shadeC(ch.skin||"#e8b98f",.35);
 const tilt=clamp(ex.tilt||0,-1,1), squint=clamp(ex.squint||0,0,1), cheekF=clamp(ex.cheek||0,-1,1);
 const wide=clamp(ex.wide==null?1:ex.wide,.8,1.3), tears=clamp(ex.tears||0,0,1), openX=clamp(ex.open||0,0,1);
 const TT=(tt||0);
 [-1,1].forEach(sd=>{
  const br=surf(sd*M.eyeX*fEyeGap,25.5,1.0);
  if(br.vis>.1){
   const bw2=R*.205*br.s;
   const brg=g.createRadialGradient(br.x,br.y+bw2*.35,R*.02,br.x,br.y+bw2*.35,bw2);
   brg.addColorStop(0,alpha(shadeC(ch.skin,.66),.13));brg.addColorStop(1,alpha(shadeC(ch.skin,.66),0));
   g.beginPath();g.ellipse(br.x,br.y+bw2*.35,bw2,bw2*.55,0,0,TAU);g.fillStyle=brg;g.fill();
  }
 });
 [-1,1].forEach(sd=>{
  const e=surf(sd*M.eyeX*fEyeGap,M.eyeY,1.0);
  if(e.vis>.05){
   const ew=R*.20*e.s;
   g.save();
   g.beginPath();g.rect(e.x-ew*1.6,e.y-ew*1.6,ew*3.2,ew*1.9);g.clip();
   const rg=g.createRadialGradient(e.x,e.y-ew*.62,ew*.08,e.x,e.y-ew*.62,ew*1.15);
   rg.addColorStop(0,alpha(shadeC(ch.skin,.72),.26));rg.addColorStop(.65,alpha(shadeC(ch.skin,.80),.10));rg.addColorStop(1,alpha(shadeC(ch.skin,.80),0));
   g.beginPath();g.ellipse(e.x,e.y-ew*.62,ew*1.15,ew*1.0,0,0,TAU);g.fillStyle=rg;g.fill();
   g.restore();
  }
 });
 [-1,1].forEach(sd=>{
  const e=surf(sd*M.eyeX*fEyeGap,M.eyeY,1.0);
  if(e.vis<=.015)return;
  const k=Math.max(.42,e.vis);
  const male=!BT.makeup;
  const fem=BT.makeup?1:.80;
  const esh=FC.eyeShape||0;
  const ew=R*.194*e.s*k*fem*fEyeSize*(esh===1?1.12:1), eh=R*.064*e.s*Math.max(.06,open)*(fem*.97)*fEyeSize*(BT.makeup?1.10:1)*(esh===2?1.22:(esh===1?0.88:1));
  const almond=()=>{
   g.beginPath();
   g.moveTo(e.x-ew,e.y+eh*.12);
   g.quadraticCurveTo(e.x-ew*.30,e.y-eh*1.18,e.x+ew*.96,e.y-eh*.42);
   g.quadraticCurveTo(e.x+ew*.28,e.y+eh*(.92-Math.max(0,curve)*.34),e.x-ew,e.y+eh*(.12-Math.max(0,curve)*.08));
   g.closePath();
  };
  const closedEye=open<.32;
  if(!closedEye){almond();g.fillStyle="#f4efe9";g.fill();}
  if(!closedEye&&open>.12){
   const ix=e.x+sd*ew*.04, iy=e.y-eh*.24;
   g.save();almond();g.clip();
   g.beginPath();g.arc(ix,iy,R*.070*e.s*k,0,TAU);g.fillStyle=ch.eye||"#4a3327";g.fill();
   g.beginPath();g.arc(ix,iy,R*.094*e.s*k,0,TAU);
   const irg=g.createRadialGradient(ix,iy,R*.03*e.s,ix,iy,R*.098*e.s);
   irg.addColorStop(0,alpha(shadeC(ch.eye||"#4a3327",.55),.85));irg.addColorStop(1,alpha(shadeC(ch.eye||"#4a3327",1.15),0));
   g.fillStyle=irg;g.fill();
   g.restore();
   g.beginPath();g.arc(ix,iy,R*.026*e.s*k,0,TAU);g.fillStyle="#120e0c";g.fill();
   g.beginPath();g.arc(ix-R*.026*e.s,iy-R*.030*e.s,R*.016*e.s*k,0,TAU);g.fillStyle="rgba(255,255,255,.92)";g.fill();
   if(tears>.05){
    g.beginPath();g.ellipse(ix+ew*.34,iy+eh*.34,ew*.32,eh*.3,0,0,TAU);g.fillStyle="rgba(188,226,248,.72)";g.fill();
    g.beginPath();g.ellipse(ix+ew*.44,iy+eh*.2,ew*.09,eh*.12,0,0,TAU);g.fillStyle="rgba(255,255,255,.95)";g.fill();
   }
  }
  g.save();g.beginPath();g.ellipse(e.x,e.y,ew,eh,0,0,TAU);g.clip();
  g.beginPath();g.ellipse(e.x,e.y-eh*1.02,ew*1.22,eh*.90,0,0,TAU);g.fillStyle="rgba(120,78,54,.065)";g.fill();
  if(squint>.03){g.beginPath();g.rect(e.x-ew*1.3,e.y-eh*1.4,ew*2.6,eh*2*squint*.6);g.fillStyle=shadeC(ch.skin,.98);g.fill();}
  g.restore();
  if(BT.makeup){
   g.save();g.beginPath();g.ellipse(e.x,e.y,ew,eh,0,0,TAU);g.clip();
   g.beginPath();g.ellipse(e.x,e.y-eh*.62,ew*1.08,eh*.75,0,0,TAU);
   g.fillStyle="rgba(120,62,86,.12)";g.fill();
   g.restore();
  }
  if(closedEye){
   /* عين مقفولة من الضحك: قوس لفوق، مش خط نايم */
   g.beginPath();g.moveTo(e.x-ew,e.y+eh*.10);
   g.quadraticCurveTo(e.x,e.y-ew*.30,e.x+ew,e.y-eh*.10);
   g.strokeStyle=alpha(shadeC(dark,.72),.86);g.lineWidth=Math.max(1.2,R*(BT.makeup?.034:.016)*e.s);g.lineCap="round";g.stroke();
   g.beginPath();g.moveTo(e.x-ew*.90,e.y+eh*.55);
   g.quadraticCurveTo(e.x,e.y-ew*.06+eh*.9,e.x+ew*.90,e.y+eh*.55);
   g.strokeStyle=alpha(shadeC(ch.skin,.66),.30);g.lineWidth=Math.max(1,R*.016*e.s);g.lineCap="round";g.stroke();
  } else {
  g.beginPath();g.moveTo(e.x-ew,e.y+eh*.12);
  g.quadraticCurveTo(e.x-ew*.30,e.y-eh*1.42,e.x+ew*.96,e.y-eh*.46);
  g.strokeStyle=alpha(shadeC(dark,.75),.78);g.lineWidth=Math.max(1,R*(BT.makeup?.030:.0125)*e.s);g.lineCap="round";g.stroke();
  }
  if(BT.makeup){g.beginPath();g.moveTo(e.x+ew*.90,e.y-eh*.48);
  g.quadraticCurveTo(e.x+ew*1.24,e.y-eh*.72,e.x+ew*1.42,e.y-eh*.42);
  g.strokeStyle=alpha(shadeC(dark,.8),.9);g.lineWidth=Math.max(1.1,R*.038*e.s);g.lineCap="round";g.stroke();}
  if(BT.makeup&&!closedEye)for(let li=0;li<4;li++){
   const aa=Math.PI*(.20+li*.20), px=e.x+Math.cos(aa)*ew*.96, py=e.y-Math.sin(aa)*eh*1.05;
   const ox=Math.cos(aa)*ew*.07+sd*ew*.02, oy=-eh*.62;
   g.beginPath();g.moveTo(px,py);g.lineTo(px+ox,py+oy);
   g.strokeStyle=alpha(dark,.72);g.lineWidth=Math.max(1,R*.015*e.s);g.stroke();
  }
  if(!closedEye){g.beginPath();g.ellipse(e.x,e.y+eh*.02,ew,eh*(.92-Math.max(0,curve)*.34),0,.12,Math.PI-.12);g.strokeStyle=alpha(dark,.11);g.lineWidth=Math.max(1,R*.020*e.s);g.stroke();}
  /* تجويف الجفن العلوي */
  g.beginPath();g.moveTo(e.x-ew*.86,e.y-eh*.30);
  g.quadraticCurveTo(e.x-ew*.18,e.y-eh*1.46,e.x+ew*.86,e.y-eh*.66);
  g.strokeStyle=alpha(shadeC(ch.skin,.62),.22);g.lineWidth=Math.max(1,R*.018*e.s);g.lineCap="round";g.stroke();
  const by=e.y-eh-R*.045*e.s*k, bw=ew*1.18*fBrowLen;
  const base=e.y-eh-R*.070*e.s*k;
  const lift=-brow*R*.105*e.s;
  const slope=tilt*R*.115*e.s;
  const yA=base+lift+((sd<0)?0:-slope);
  const yB=base+lift+((sd<0)?slope:0);
  const bcx=e.x, bcy=by-R*.055*e.s*(1-Math.abs(brow)*.4)+brow*R*.1*e.s+tilt*R*.02*e.s;
  const bcol=ch.brow||shadeC(ch.hair||"#241a17",1.06);
  /* حواجب: خط رفيع مدبب، تخين من ناحية النص وبيخفي من بره، من غير شكل مليان */
  const uin=(sd<0)?0:1;
  const tmax=R*(BT.makeup?.052:.040)*e.s*fBrowW;
  const B=(u)=>{const iu=1-u;return {x:iu*iu*(e.x-bw)+2*iu*u*bcx+u*u*(e.x+bw), y:iu*iu*yA+2*iu*u*bcy+u*u*yB};};
  const up2=[],dn2=[],NS=16;
  for(let i=0;i<=NS;i++){
   const u=i/NS, q0=B(Math.max(0,u-.02)), q1=B(Math.min(1,u+.02));
   let tx=q1.x-q0.x, ty=q1.y-q0.y; const tl=Math.hypot(tx,ty)||1; tx/=tl;ty/=tl;
   const nx3=-ty, ny3=tx;
   const hh=tmax*.5*(.10+.90*Math.pow(1-Math.abs(u-uin),.75));
   const q=B(u);
   up2.push([q.x+nx3*hh,q.y+ny3*hh]);dn2.push([q.x-nx3*hh,q.y-ny3*hh]);
  }
  g.beginPath();g.moveTo(up2[0][0],up2[0][1]);
  for(let i=1;i<up2.length;i++)g.lineTo(up2[i][0],up2[i][1]);
  for(let i=dn2.length-1;i>=0;i--)g.lineTo(dn2[i][0],dn2[i][1]);
  g.closePath();g.fillStyle=bcol;g.fill();
 });
 if(Math.abs(cheekF)>.06)[-1,1].forEach(sd=>{
  const c=surf(sd*40,-15,1.0);
  if(c.vis<=.1)return;
  g.beginPath();g.ellipse(c.x,c.y-cheekF*R*.05*c.s,R*.21*c.s,R*.125*c.s,0,0,TAU);
  g.fillStyle=cheekF>0?"rgba(224,120,120,.15)":"rgba(122,82,60,.13)";g.fill();
 });
 if(tears>.05)[-1,1].forEach(sd=>{
  const e=surf(sd*M.eyeX*fEyeGap,M.eyeY,1.0);
  if(e.vis<=.1)return;
  /* مسار الدمعة من طرف العين على الخد، ثابت عشان اللقطة الواحدة تبان بكاء */
  g.beginPath();
  g.moveTo(e.x+sd*R*.070*e.s,e.y+R*.015*e.s);
  g.quadraticCurveTo(e.x+sd*R*.098*e.s,e.y+R*.11*e.s,e.x+sd*R*.086*e.s,e.y+R*.21*e.s);
  g.strokeStyle="rgba(176,220,245,.34)";g.lineWidth=Math.max(1,R*.030*e.s);g.lineCap="round";g.stroke();
  for(let d=0;d<2;d++){
   const ph=((TT*.5+d*.5+(sd>0?.28:0))%1);
   const cy=e.y+R*.10*e.s+ph*R*.92*e.s, cx=e.x+sd*R*.072*e.s+Math.sin(ph*6.1)*R*.018*e.s;
   const rr=R*.05*e.s*(1-ph*.3);
   g.beginPath();g.ellipse(cx,cy,rr*.8,rr*1.3,0,0,TAU);g.fillStyle="rgba(176,220,245,.8)";g.fill();
   g.beginPath();g.ellipse(cx-rr*.24,cy-rr*.4,rr*.3,rr*.45,0,0,TAU);g.fillStyle="rgba(255,255,255,.92)";g.fill();
  }
 });
 const blush=clamp(ex.blush||0,0,1);
 if(blush>0)[-1,1].forEach(sd=>{
  const c=surf(sd*64,-14,1.0);
  if(c.vis>.1){g.beginPath();g.ellipse(c.x,c.y,R*.18*c.s,R*.11*c.s,0,0,TAU);g.fillStyle="rgba(232,112,120,"+(.42*blush).toFixed(3)+")";g.fill();}
 });
 const nz=surf(0,-12,1.02);
 if(nz.vis>.03){
  const ns=nz.s*fNoseW, tipY=nz.y+R*.140*nz.s;
  /* الأنف: قصبة ضيقة من بين الحواجب، وبتوسع عند الجناحين بس، كله ظل مش لمعة */
  const bTop=surf(0,6,1.0);
  if(bTop.vis>.1){
   const bg2=g.createLinearGradient(bTop.x-R*.13*ns,0,bTop.x+R*.13*ns,0);
   bg2.addColorStop(0,alpha(shadeC(ch.skin,.92),.04));
   bg2.addColorStop(.30,alpha(shadeC(ch.skin,.84),.12));
   bg2.addColorStop(.68,alpha(shadeC(ch.skin,.62),.28));
   bg2.addColorStop(1,alpha(shadeC(ch.skin,.54),.40));
   g.beginPath();
   g.moveTo(bTop.x-R*.010*ns,bTop.y);
   g.quadraticCurveTo(nz.x-R*.048*ns,nz.y-R*.01*ns,nz.x-R*.070*ns,tipY-R*.008*ns);
   g.quadraticCurveTo(nz.x-R*.112*ns,tipY+R*.020*ns,nz.x-R*.148*ns,tipY+R*.010*ns);
   g.quadraticCurveTo(nz.x,tipY+R*.046*ns,nz.x+R*.148*ns,tipY+R*.010*ns);
   g.quadraticCurveTo(nz.x+R*.112*ns,tipY+R*.020*ns,nz.x+R*.070*ns,tipY-R*.008*ns);
   g.quadraticCurveTo(nz.x+R*.048*ns,nz.y-R*.01*ns,bTop.x+R*.010*ns,bTop.y);
   g.closePath();g.fillStyle=bg2;g.fill();
  }
  /* ظل تحت الطرف */
  const tg2=g.createRadialGradient(nz.x,tipY-R*.028*ns,R*.006,nz.x,tipY-R*.028*ns,R*.070*ns);
  tg2.addColorStop(0,alpha(shadeC(ch.skin,.56),.22));tg2.addColorStop(.65,alpha(shadeC(ch.skin,.66),.10));tg2.addColorStop(1,alpha(shadeC(ch.skin,.72),0));
  g.beginPath();g.ellipse(nz.x,tipY-R*.030*ns,R*.064*ns,R*.042*ns,0,0,TAU);g.fillStyle=tg2;g.fill();
  /* الجناحين: ظل مستدير ملزوق في القصبة + حرف مقوس */
  [-1,1].forEach(sd=>{
   const wx=nz.x+sd*R*.150*ns, wy=tipY+R*.008*ns;
   const wg=g.createRadialGradient(wx,wy,R*.004,wx,wy,R*.078*ns);
   wg.addColorStop(0,alpha(shadeC(ch.skin,.58),.34));
   wg.addColorStop(.55,alpha(shadeC(ch.skin,.70),.12));
   wg.addColorStop(1,alpha(shadeC(ch.skin,.72),0));
   g.beginPath();g.ellipse(wx,wy,R*.076*ns,R*.060*ns,0,0,TAU);g.fillStyle=wg;g.fill();
   g.beginPath();
   g.moveTo(wx+sd*R*.024*ns,wy-R*.030*ns);
   g.quadraticCurveTo(wx+sd*R*.040*ns,wy-R*.006*ns,wx+sd*R*.010*ns,wy+R*.010*ns);
   g.strokeStyle=alpha(shadeC(ch.skin,.52),.16);
   g.lineWidth=Math.max(1,R*.012*ns);g.lineCap="round";g.stroke();
  });
  /* خرم الأنف: خط رفيع مقوس جوه الجناح */
  [-1,1].forEach(sd=>{
   const wx=nz.x+sd*R*.098*ns;
   g.beginPath();
   g.moveTo(wx-sd*R*.010*ns,tipY-R*.016*ns);
   g.quadraticCurveTo(wx+sd*R*.018*ns,tipY+R*.000*ns,wx-sd*R*.004*ns,tipY+R*.013*ns);
   g.strokeStyle=alpha(shadeC(ch.skin,.32),.72);
   g.lineWidth=Math.max(1,R*.014*ns);g.lineCap="round";g.stroke();
  });
  /* ظل قاعدة الأنف فوق الشفا */
  const ug=g.createRadialGradient(nz.x,tipY+R*.030*ns,R*.008,nz.x,tipY+R*.030*ns,R*.088*ns);
  ug.addColorStop(0,alpha(shadeC(ch.skin,.56),.14));ug.addColorStop(1,alpha(shadeC(ch.skin,.56),0));
  g.beginPath();g.ellipse(nz.x,tipY+R*.034*ns,R*.086*ns,R*.038*ns,0,0,TAU);g.fillStyle=ug;g.fill();
 }
 if(fAge){
  [[-1,surf(-34,-14,1.0)],[1,surf(34,-14,1.0)]].forEach(([sd,q])=>{
   if(q.vis<.1)return;
   const hg=g.createRadialGradient(q.x,q.y,R*.01,q.x,q.y,R*.16*q.s);
   hg.addColorStop(0,alpha(shadeC(ch.skin,.62),.22));hg.addColorStop(1,alpha(shadeC(ch.skin,.62),0));
   g.beginPath();g.ellipse(q.x,q.y+R*.04*q.s,R*.11*q.s,R*.15*q.s,0,0,TAU);g.fillStyle=hg;g.fill();
  });
  [[-1,surf(-27,-31,1.0)],[1,surf(27,-31,1.0)]].forEach(([sd,q])=>{
   if(q.vis<.1)return;
   g.beginPath();g.moveTo(q.x+sd*R*.015*q.s,q.y-R*.015*q.s);
   g.quadraticCurveTo(q.x+sd*R*.060*q.s,q.y+R*.020*q.s,q.x+sd*R*.048*q.s,q.y+R*.060*q.s);
   g.strokeStyle=alpha(shadeC(ch.skin,.62),.34);g.lineWidth=Math.max(1,R*.013*q.s);g.lineCap="round";g.stroke();
  });
  const fh=surf(0,33,1.0);
  if(fh.vis>.1){g.beginPath();g.moveTo(fh.x-R*.105*fh.s,fh.y);g.quadraticCurveTo(fh.x,fh.y-R*.022*fh.s,fh.x+R*.105*fh.s,fh.y);
   g.strokeStyle=alpha(shadeC(ch.skin,.66),.20);g.lineWidth=Math.max(1,R*.012*fh.s);g.stroke();}
 }
 const m=surf(0,-34.7,1.0);
 if(m.vis>.03){
  const mo=P.mouth||{v:"M",o:0};
  const vw=(VIS[mo.v]?VIS[mo.v].w:1)*(1+curve*.20);
  const mw=R*.217*m.s*Math.max(.3,m.vis)*vw*wide*fMouthW;
  const mh=R*(.025+.40*Math.max(clamp(mo.o,0,1),openX))*m.s*Math.max(.3,m.vis);
  const cx=m.x, cy=m.y;
  g.beginPath();g.ellipse(cx,cy,mw,mh,0,0,TAU);
  if(mh<=R*.05*m.s){
   const lipCol=ch.lip||BT.lips||mixC(ch.skin,"#9c4f4a",.34);
   const lh=Math.max(R*.052*m.s,R*.10*m.s*(BT.lips?1.12:.82));
   const cLift=curve*R*.062*m.s;
   if(!BT.lips){
    /* راجل: خط فم رفيع بس، من غير لون شفايف ومن غير حد غامق */
    g.beginPath();g.moveTo(cx-mw,cy-R*.004*m.s);
    g.quadraticCurveTo(cx,cy+curve*R*.050*m.s,cx+mw,cy-R*.004*m.s);
    g.strokeStyle=alpha(shadeC(ch.skin,.42),.60);
    g.lineWidth=Math.max(1,R*.019*m.s);g.lineCap="round";g.stroke();
    const msh=g.createRadialGradient(cx,cy+R*.052*m.s,R*.004,cx,cy+R*.052*m.s,mw*.95);
    msh.addColorStop(0,alpha(shadeC(ch.skin,.58),.24));msh.addColorStop(1,alpha(shadeC(ch.skin,.58),0));
    g.beginPath();g.ellipse(cx,cy+R*.050*m.s,mw*.88,R*.040*m.s,0,0,TAU);g.fillStyle=msh;g.fill();
   } else {
    g.beginPath();
    g.moveTo(cx-mw,cy-lh*.10-cLift);
    g.quadraticCurveTo(cx-mw*.52,cy-lh*.86+cLift*.35,cx-mw*.16,cy-lh*.70+cLift*.55);
    g.quadraticCurveTo(cx,cy-lh*.52+cLift*.45,cx+mw*.16,cy-lh*.70+cLift*.55);
    g.quadraticCurveTo(cx+mw*.52,cy-lh*.86+cLift*.35,cx+mw,cy-lh*.10-cLift);
    g.quadraticCurveTo(cx+mw*.46,cy+lh*1.15-cLift*.45,cx,cy+lh*1.22-cLift*.60);
    g.quadraticCurveTo(cx-mw*.46,cy+lh*1.15-cLift*.45,cx-mw,cy-lh*.10-cLift);
    g.closePath();
    g.fillStyle=alpha(lipCol,.88);g.fill();
    g.beginPath();g.moveTo(cx-mw,cy-lh*.10-cLift);
    g.quadraticCurveTo(cx,cy+lh*.28+curve*R*.045*m.s,cx+mw,cy-lh*.10-cLift);
    g.strokeStyle=alpha(shadeC(lipCol,.34),.95);g.lineWidth=Math.max(1.3,R*.034*m.s);g.lineCap="round";g.stroke();
   }
   if(BT.lips){g.beginPath();g.ellipse(cx,cy+lh*.78,mw*.30,lh*.24,0,0,TAU);
    g.fillStyle="rgba(255,246,240,.16)";g.fill();}
   else {g.beginPath();g.ellipse(cx,cy+lh*.30,mw*.46,lh*.20,0,0,TAU);
    g.fillStyle=alpha(shadeC(ch.skin,1.08),.16);g.fill();}
   if(BT.lips){
    g.beginPath();g.moveTo(cx-mw*.86,cy+lh*.30);
    g.quadraticCurveTo(cx,cy+lh*1.55,cx+mw*.86,cy+lh*.30);
    g.strokeStyle=alpha(shadeC(ch.skin,.62),.18);g.lineWidth=Math.max(1,R*.018*m.s);g.stroke();
   }
  } else {
   /* فم مفتوح حقيقى: شفة فوق وشفة تحت ليهم حد، وفتحة بينهم بسنان وجوف غامق */
   const lipT=R*.072*m.s, omw=mw*(1.04+Math.max(0,curve)*.16);
   const lc=ch.lip||(BT.makeup?mixC(ch.skin,"#9c4f4a",.42):mixC(ch.skin,"#a9605a",.18));
   const lcUp=shadeC(lc,.88), lcDn=shadeC(lc,1.05);
   g.beginPath();
   g.moveTo(cx-omw,cy-mh*.10);
   g.quadraticCurveTo(cx-omw*.58,cy-mh*.95-lipT,cx-omw*.10,cy-mh*.80-lipT*.55);
   g.quadraticCurveTo(cx,cy-mh*.66-lipT*.30,cx+omw*.10,cy-mh*.80-lipT*.55);
   g.quadraticCurveTo(cx+omw*.58,cy-mh*.95-lipT,cx+omw,cy-mh*.10);
   g.quadraticCurveTo(cx+omw*.50,cy-mh*.30,cx,cy-mh*.34);
   g.quadraticCurveTo(cx-omw*.50,cy-mh*.30,cx-omw,cy-mh*.10);
   g.closePath();g.fillStyle=lcUp;g.fill();
   g.beginPath();
   g.moveTo(cx-omw,cy+mh*.08);
   g.quadraticCurveTo(cx,cy,cx+omw,cy+mh*.08);
   g.quadraticCurveTo(cx+omw*.66,cy+mh*1.0+lipT*.9,cx,cy+mh*1.0+lipT*1.05);
   g.quadraticCurveTo(cx-omw*.66,cy+mh*1.0+lipT*.9,cx-omw,cy+mh*.08);
   g.closePath();g.fillStyle=lcDn;g.fill();
   const opath=()=>{g.beginPath();g.moveTo(cx-omw*.94,cy+mh*.02);
    g.quadraticCurveTo(cx,cy-mh*.34,cx+omw*.94,cy+mh*.02);
    g.quadraticCurveTo(cx,cy+mh*1.04,cx-omw*.94,cy+mh*.02);g.closePath();};
   opath();
   const og=g.createLinearGradient(cx,cy-mh*.5,cx,cy+mh);
   og.addColorStop(0,"#2c0a0f");og.addColorStop(1,"#6d2029");
   g.fillStyle=og;g.fill();
   g.save();opath();g.clip();
   g.beginPath();g.rect(cx-omw,cy-mh*.34,omw*2,mh*.46);g.fillStyle="rgba(250,247,242,.96)";g.fill();
   g.beginPath();g.rect(cx-omw,cy-mh*.34+mh*.46,omw*2,mh*.035);g.fillStyle="rgba(70,20,26,.55)";g.fill();
   g.beginPath();g.ellipse(cx,cy+mh*1.06,omw*.30,mh*.20,0,0,TAU);g.fillStyle="rgba(140,68,76,.55)";g.fill();
   g.restore();
   g.beginPath();
   g.moveTo(cx-omw,cy-mh*.10);
   g.quadraticCurveTo(cx,cy-mh*.02,cx+omw,cy-mh*.10);
   g.strokeStyle=alpha(shadeC(lc,.50),.92);g.lineWidth=Math.max(1,R*.019*m.s);g.lineCap="round";g.stroke();
  } if(0){
   g.beginPath();g.moveTo(cx-mw,cy-mh*.2);
   g.quadraticCurveTo(cx,cy+mh*.6+curve*R*.06*m.s,cx+mw,cy-mh*.2);
   g.strokeStyle="#8d3b45";g.lineWidth=Math.max(1.2,R*.05*m.s);g.lineCap="round";g.stroke();
  }
 }
 if(ch.beard){
  const hc=ch.hair||"#241a17";
  /* الدقن: كتلة واحدة من فوق خط الفك لحد الذقن، حدها العلوي منحنى تحت الفم
     وبيطلع لجنب الودن، فالشفتين والودنة والوجنة فوقها فاضيين */
  const q=(az,el,rr)=>surf(az,el,rr||.995);
  const A=q(-57,-16,1.075), B=q(-48,-38,1.075), C=q(-23,-52,1.07), D=q(0,-57,1.07), E=q(23,-52,1.07), F=q(48,-38,1.075), G=q(57,-16,1.075);
  const H=q(36,-26,1.0), L1=q(18,-38,1.0), I=q(0,-42,1.0), L2=q(-18,-38,1.0), J=q(-36,-26,1.0);
  const all=[A,B,C,D,E,F,G,H,L1,I,L2,J];
  if(D.vis>-.05&&all.filter(p2=>p2.vis>0).length>=6){
   g.save();
   headPath(g,cam,P,1.14);g.clip();
   g.beginPath();
   g.moveTo(A.x,A.y);
   g.quadraticCurveTo(B.x,B.y,C.x,C.y);
   g.quadraticCurveTo(D.x,D.y,E.x,E.y);
   g.quadraticCurveTo(F.x,F.y,G.x,G.y);
   g.quadraticCurveTo(G.x+(H.x-G.x)*.55,G.y+(H.y-G.y)*.45,H.x,H.y);
   g.quadraticCurveTo((H.x+L1.x)/2,(H.y+L1.y)/2,L1.x,L1.y);
   g.quadraticCurveTo((L1.x+I.x)/2,(L1.y+I.y)/2-.03*R,I.x,I.y);
   g.quadraticCurveTo((L2.x+I.x)/2,(L2.y+I.y)/2-.03*R,L2.x,L2.y);
   g.quadraticCurveTo((J.x+L2.x)/2,(J.y+L2.y)/2,J.x,J.y);
   g.quadraticCurveTo(A.x+(J.x-A.x)*.55,A.y+(J.y-A.y)*.45,A.x,A.y);
   g.closePath();
   const bg=g.createLinearGradient(A.x,A.y,D.x,D.y);
   bg.addColorStop(0,alpha(shadeC(hc,1.30),.86));
   bg.addColorStop(.55,shadeC(hc,1.02));
   bg.addColorStop(1,shadeC(hc,.86));
   g.fillStyle=bg;g.fill();
   /* حد علوي ناعم: شعر خفيف بدل قصّة حادة */
   g.beginPath();
   g.moveTo(G.x,G.y);
   g.quadraticCurveTo(G.x+(H.x-G.x)*.55,G.y+(H.y-G.y)*.45,H.x,H.y);
   g.quadraticCurveTo((H.x+L1.x)/2,(H.y+L1.y)/2,L1.x,L1.y);
   g.quadraticCurveTo((L1.x+I.x)/2,(L1.y+I.y)/2-.03*R,I.x,I.y);
   g.quadraticCurveTo((L2.x+I.x)/2,(L2.y+I.y)/2-.03*R,L2.x,L2.y);
   g.quadraticCurveTo((J.x+L2.x)/2,(J.y+L2.y)/2,J.x,J.y);
   g.quadraticCurveTo(A.x+(J.x-A.x)*.55,A.y+(J.y-A.y)*.45,A.x,A.y);
   g.strokeStyle=alpha(shadeC(hc,1.55),.22);
   g.lineWidth=Math.max(2,R*.085*I.s);g.lineCap="round";g.stroke();
   /* حرف الشعر: خصلات قصيرة بتكسر الحد، فمش حتة مليانة ملزوقة */
   const edge=[G,H,L1,I,L2,J];
   for(let k=0;k<26;k++){
    const t=k/25, seg=Math.min(edge.length-2,Math.floor(t*(edge.length-1))), u=t*(edge.length-1)-seg;
    const p0=edge[seg], p1=edge[seg+1];
    const ex=p0.x+(p1.x-p0.x)*u, ey=p0.y+(p1.y-p0.y)*u;
    const len=R*(.022+.040*((k*7)%5)/4)*I.s, jx=(((k*13)%7)-3)*R*.006*I.s;
    g.beginPath();g.moveTo(ex,ey);
    g.lineTo(ex+jx,ey-len);
    g.strokeStyle=alpha(shadeC(hc,(k%3===0)?1.35:.72),(k%3===0)?.52:.34);
    g.lineWidth=Math.max(.7,R*(.008+.004*(k%2))*I.s);g.lineCap="round";g.stroke();
   }
   /* خصلات على الكتلة */
   for(let k=1;k<6;k++){
    const u=k/6;
    const t1={x:G.x+(H.x-G.x)*u,y:G.y+(H.y-G.y)*u}, t2={x:D.x+(F.x-D.x)*u*.9,y:D.y+(F.y-D.y)*u*.55};
    g.beginPath();g.moveTo(t1.x,t1.y);
    g.quadraticCurveTo((t1.x+t2.x)/2+R*.02*I.s,(t1.y+t2.y)/2,t2.x,t2.y);
    g.strokeStyle=alpha(shadeC(hc,.58),.20);g.lineWidth=Math.max(.6,R*.008);g.stroke();
    const s1={x:A.x+(J.x-A.x)*u,y:A.y+(J.y-A.y)*u}, s2={x:D.x+(C.x-D.x)*u*.9,y:D.y+(C.y-D.y)*u*.55};
    g.beginPath();g.moveTo(s1.x,s1.y);
    g.quadraticCurveTo((s1.x+s2.x)/2-R*.02*I.s,(s1.y+s2.y)/2,s2.x,s2.y);
    g.stroke();
   }
   g.restore();
  }
  /* شنب رفيع فوق الشفة */
  const mL=q(-15,-30.5), mR=q(15,-30.5), mM=q(0,-28), mB=q(0,-33.5);
  if(mL.vis>.1&&mR.vis>.1){
   g.beginPath();g.moveTo(mL.x,mL.y);
   g.quadraticCurveTo(mM.x,mM.y+R*.03*mM.s,mR.x,mR.y);
   g.quadraticCurveTo(mB.x,mB.y,mL.x,mL.y);
   g.closePath();g.fillStyle=alpha(shadeC(hc,1.20),.92);g.fill();
  }
 }
 if(ch.glasses){
  [-1,1].forEach(sd=>{
   const e=surf(sd*M.eyeX,3,1.0);
   if(e.vis<=.06)return;
   const rr=R*.34*e.s*Math.max(.25,e.vis);
   g.beginPath();g.arc(e.x,e.y,rr,0,TAU);g.strokeStyle="#20242e";g.lineWidth=Math.max(1.3,R*.045*e.s);g.stroke();
   g.beginPath();g.arc(e.x,e.y,rr,0,TAU);g.fillStyle="rgba(180,210,255,.18)";g.fill();
  });
  const mid=surf(0,3,1.0);
  if(mid.vis>.1){g.beginPath();g.moveTo(mid.x-R*.1*mid.s,mid.y);g.lineTo(mid.x+R*.1*mid.s,mid.y);g.strokeStyle="#20242e";g.lineWidth=Math.max(1.2,R*.04*mid.s);g.stroke()}
 }
}

function hairFringe(g,bc,Rpx,hang,down){
 /* خط الشعر: قوس واحد ناعم، صدغ مرتجع لفوق شوية وقمة خفيفة في النص */
 const pts=[[-1.32,.06],[-1.06,-.155],[-.78,-.285],[-.44,-.350],[0,-.372],
            [.44,-.350],[.78,-.285],[1.06,-.155],[1.32,.06]];
 g.beginPath();
 g.moveTo(bc.x+pts[0][0]*Rpx,bc.y+pts[0][1]*Rpx);
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i];
  g.quadraticCurveTo(bc.x+(a[0]+b[0])/2*Rpx,bc.y+(a[1]+b[1])/2*Rpx,bc.x+b[0]*Rpx,bc.y+b[1]*Rpx);
 }
 if(down){
  const last=pts[pts.length-1], first=pts[0];
  g.lineTo(bc.x+last[0]*Rpx,bc.y+Rpx*(down>0?1.7:-1.7));
  g.lineTo(bc.x+first[0]*Rpx,bc.y+Rpx*(down>0?1.7:-1.7));
  g.closePath();
 }
}
function drawHair(g,cam,P,ch,L){
 const C=P.headC,R=P.headR,F=P.headF,hairC=ch.hair||"#241a17",style=ch.hairStyle||"short";
 const pc=cam.proj(C); if(!pc.vis)return;
 const Rpx=R*pc.s;
 const view=vnorm(vsub(cam.pos,C));
 const dotF=vdot(F,view);
 const cf=R*Math.cos(66*RAD);
 const bc=cam.proj(vadd(C,vmul(F,cf)));
 const fp=cam.proj(vadd(C,vmul(F,R*1.8)));
 const ang=Math.atan2(fp.y-pc.y,fp.x-pc.x);
 const rp=cam.proj(vadd(C,vmul(P.headRight,R*.9)));
 const hang=Math.atan2(rp.y-pc.y,rp.x-pc.x);
 const skin=ch.skin||"#e3b08a";
 g.save();
 /* كل حاجة محصورة جوه شكل الراس، والشعر متضغوط أفقيا زي الراس بالظبط */
 headPath(g,cam,P,1.06);g.clip();
 g.translate(pc.x,0);g.scale(HX,1);g.translate(-pc.x,0);
 const gr=g.createLinearGradient(pc.x-Rpx*.7,pc.y-Rpx*.7,pc.x+Rpx*.8,pc.y+Rpx*.8);
 gr.addColorStop(0,shadeC(hairC,1.3));gr.addColorStop(.45,hairC);gr.addColorStop(1,shadeC(hairC,.55));
 g.fillStyle=gr;g.fillRect(pc.x-Rpx*1.4,pc.y-Rpx*1.4,Rpx*2.8,Rpx*2.8);
 /* خصلات */
 for(let i=0;i<30;i++){
  const t=i/29, a0=Math.PI*(.10+t*.80), r0=Rpx*.2;
  const sx=pc.x+Math.cos(a0)*r0*1.5, sy=pc.y-Rpx*.5+Math.sin(a0)*r0*.6;
  const ex=pc.x+Math.cos(a0)*Rpx*1.05, ey=pc.y-Rpx*.5+Math.sin(a0)*Rpx*1.08;
  const cx=(sx+ex)/2+Math.cos(a0+1.1)*Rpx*.12, cy=(sy+ey)/2+Rpx*.05;
  g.beginPath();g.moveTo(sx,sy);g.quadraticCurveTo(cx,cy,ex,ey);
  g.strokeStyle=(i%3===0?shadeC(hairC,1.5):(i%3===1?shadeC(hairC,.7):shadeC(hairC,1.12)));
  g.lineWidth=Math.max(1,Rpx*(i%3===0?.032:.022));
  g.globalAlpha=.55;g.stroke();
 }
 g.globalAlpha=1;
 /* الوش: جلد بيتصبغ تحت خط الشعر بس، فالحد بين الشعر والجلد هو الخط نفسه */
 if(dotF>-0.15){
  const upp=cam.proj(vadd(C,vmul(P.headUp,R*.9)));
  const hang=Math.atan2(upp.x-pc.x,pc.y-upp.y);
  const rPerp=Rpx*1.30, rAlong=Math.max(Rpx*.60,Rpx*1.10*Math.abs(dotF));
  /* جلد الوش على كامل الراس */
  g.beginPath();g.ellipse(bc.x,bc.y+Rpx*.12,rAlong,rPerp,ang,0,TAU);
  const cheek=cam.proj(vadd(C,vadd(vmul(F,R*.2),vmul(P.headUp,-R*.22))));
  g.ellipse(cheek.x,cheek.y+Rpx*.06,Math.max(Rpx*.34,Rpx*.60*Math.abs(dotF)),Rpx*.52,ang,0,TAU);
  const sg=g.createRadialGradient(bc.x-rAlong*.35,bc.y-rPerp*.4,rPerp*.1,bc.x,bc.y,rPerp*1.25);
  sg.addColorStop(0,shadeC(skin,1.12));sg.addColorStop(.62,skin);sg.addColorStop(1,shadeC(skin,.82));
  g.fillStyle=sg;g.fill();
  /* الشعر فوق خط الشعر: شكل مقفول، مفيش قص */
  const hb={x:pc.x,y:pc.y};
  g.save();
  g.translate(hb.x,hb.y);g.rotate(hang);g.translate(-hb.x,-hb.y);
  hairFringe(g,hb,Rpx,hang,-1);
  g.fillStyle=shadeC(hairC,.98);g.fill();
  g.restore();
 }
 if(style==="long"||style==="bun"){
  /* شعر طويل: كتلة ليها حجم، نازلة حوالين الراس ولحد الكتف، والوش فاضى قدامها */
  g.save();
  [-1,1].forEach(sd=>{
   g.beginPath();
   g.moveTo(pc.x+sd*Rpx*.30,pc.y-Rpx*1.02);
   g.bezierCurveTo(pc.x+sd*Rpx*1.28,pc.y-Rpx*1.02,pc.x+sd*Rpx*1.44,pc.y-Rpx*.30,pc.x+sd*Rpx*1.34,pc.y+Rpx*.34);
   g.bezierCurveTo(pc.x+sd*Rpx*1.26,pc.y+Rpx*.96,pc.x+sd*Rpx*1.20,pc.y+Rpx*1.70,pc.x+sd*Rpx*1.04,pc.y+Rpx*2.35);
   g.quadraticCurveTo(pc.x+sd*Rpx*.86,pc.y+Rpx*2.55,pc.x+sd*Rpx*.62,pc.y+Rpx*2.30);
   g.bezierCurveTo(pc.x+sd*Rpx*.74,pc.y+Rpx*1.60,pc.x+sd*Rpx*.76,pc.y+Rpx*.90,pc.x+sd*Rpx*.70,pc.y+Rpx*.20);
   g.bezierCurveTo(pc.x+sd*Rpx*.66,pc.y-Rpx*.30,pc.x+sd*Rpx*.52,pc.y-Rpx*.70,pc.x+sd*Rpx*.30,pc.y-Rpx*1.02);
   g.closePath();
   const lg=g.createLinearGradient(pc.x+sd*Rpx*.4,pc.y-Rpx,pc.x+sd*Rpx*1.5,pc.y+Rpx*2.2);
   lg.addColorStop(0,shadeC(hairC,1.18));lg.addColorStop(.45,hairC);lg.addColorStop(1,shadeC(hairC,.60));
   g.fillStyle=lg;g.fill();
   for(let i=0;i<5;i++){
    const u=.16+i*.16;
    g.beginPath();
    g.moveTo(pc.x+sd*Rpx*(.52+u*.30),pc.y-Rpx*.85);
    g.quadraticCurveTo(pc.x+sd*Rpx*(1.05+u*.34),pc.y+Rpx*.40,pc.x+sd*Rpx*(.80+u*.32),pc.y+Rpx*(1.60+u*.30));
    g.strokeStyle=alpha(i%2?shadeC(hairC,1.45):shadeC(hairC,.72),.35);
    g.lineWidth=Math.max(1,Rpx*.030);g.stroke();
   }
  });
  g.restore();
  /* فرق في النص: خط رفيع من قمة الراس لخط الشعر */
  g.beginPath();
  g.moveTo(pc.x+Rpx*.05,pc.y-Rpx*1.02);
  g.quadraticCurveTo(pc.x-Rpx*.10,pc.y-Rpx*.62,pc.x-Rpx*.16,pc.y-Rpx*.30);
  g.strokeStyle=alpha(shadeC(hairC,.55),.55);g.lineWidth=Math.max(1,Rpx*.030);g.lineCap="round";g.stroke();
 }
 g.restore();
 if(style==="bun"){
  const bx=pc.x+(pc.x-fp.x)*.35, by=pc.y+(pc.y-fp.y)*.35-Rpx*.8;
  g.beginPath();g.arc(bx,by,Rpx*.3,0,TAU);g.fillStyle=shadeC(hairC,1.05);g.fill();
 }
}

/* ---------- المشهد: سما وأرض وملحقات ---------- */
const TIMES={
 day:{sky:["#4f9fe0","#bfe0f6","#eaf5fd"],light:"#fff6e8",amb:.52,inten:1,night:0},
 sunset:{sky:["#253158","#8f5f7e","#ffb072"],light:"#ffd3a8",amb:.44,inten:.85,night:.22},
 night:{sky:["#03060f","#0d1730","#1b2a4c"],light:"#8fb2ff",amb:.3,inten:.5,night:1},
 dawn:{sky:["#4a5b93","#a98fb0","#ffd9b8"],light:"#ffe2c6",amb:.46,inten:.8,night:.35}
};
const WEATHERS={clear:"صافي",rain:"مطر",snow:"تلج",fog:"ضباب",wind:"رياح"};
const ENVS={street:"شارع",room:"أوضة",office:"مكتب",studio:"استوديو",park:"حديقة",
 hospital:"مستشفى",police:"قسم شرطة",pitch:"ملعب كورة",cinema:"سينما",sea:"بحر",beach:"شط",ocean:"محيط"};

function lightDir(p){
 const az=(p.light&&p.light.azimuth!=null?p.light.azimuth:140)*RAD;
 const el=(p.light&&p.light.elevation!=null?p.light.elevation:42)*RAD;
 return vnorm(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)));
}
function drawSky(g,W,H,time,weather){
 const T=TIMES[time]||TIMES.day;
 const gr=g.createLinearGradient(0,0,0,H*.52);
 gr.addColorStop(0,T.sky[0]);gr.addColorStop(.72,T.sky[2]||T.sky[1]);gr.addColorStop(1,T.sky[1]);
 g.fillStyle=gr;g.fillRect(0,0,W,H);
 if(T.night>0){
  let s=12345;
  const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
  for(let i=0;i<70;i++){
   const x=rnd()*W,y=rnd()*H*.55,r=rnd()*1.5+.4;
   g.globalAlpha=(.35+rnd()*.6)*T.night;
   g.fillStyle="#dfe8ff";g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  }
  g.globalAlpha=1;
  g.beginPath();g.arc(W*.76,H*.2,26,0,TAU);g.fillStyle="#e8eeff";g.fill();
  g.beginPath();g.arc(W*.76+13,H*.2-7,24,0,TAU);g.fillStyle=T.sky[0];g.fill();
 } else {
  const sx=W*.74, sy=H*.34;
  const rg=g.createRadialGradient(sx,sy,4,sx,sy,190);
  rg.addColorStop(0,"rgba(255,246,214,.95)");rg.addColorStop(.25,"rgba(255,238,190,.55)");rg.addColorStop(1,"rgba(255,238,190,0)");
  g.fillStyle=rg;g.beginPath();g.arc(sx,sy,190,0,TAU);g.fill();
  g.beginPath();g.arc(sx,sy,26,0,TAU);g.fillStyle="#fff8dc";g.fill();
 }
 if(weather==="fog"){g.fillStyle="rgba(214,222,232,.35)";g.fillRect(0,0,W,H*.7)}
}

function groundQuad(g,cam,col,y){
 const zs=-6000,xs=9000;
 return poly(g,cam,[V(-xs,y,zs),V(xs,y,zs),V(xs,y,6000),V(-xs,y,6000)],col);
}
function groundQuad2(g,cam,col,z0,z1){
 return poly(g,cam,[V(-9000,0,z0),V(9000,0,z0),V(9000,0,z1),V(-9000,0,z1)],col);
}

function waterScene(g,cam,p,t,L,T,ch,sand){
 const W=cam.W,H=cam.H;
 const sky=g.createLinearGradient(0,0,0,H*.62);
 sky.addColorStop(0,"#8fc3e6");sky.addColorStop(.62,"#dceff8");sky.addColorStop(1,"#f3e9d2");
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 const sun=cam.proj(V(-900,700,-3200));
 if(sun.vis){const rg=g.createRadialGradient(sun.x,sun.y,2,sun.x,sun.y,140);
  rg.addColorStop(0,"rgba(255,246,214,.95)");rg.addColorStop(1,"rgba(255,246,214,0)");
  g.fillStyle=rg;g.beginPath();g.arc(sun.x,sun.y,140,0,TAU);g.fill();}
 poly(g,cam,[V(-4000,0,-4000),V(4000,0,-4000),V(4000,0,1400),V(-4000,0,1400)],"#2b7ea6");
 for(let i=0;i<7;i++){
  const z=-3600+i*700, w=3800-i*120;
  poly(g,cam,[V(-w,0,z),V(w,0,z),V(w,0,z+160),V(-w,0,z+160)],i%2?"#3b93bb":"#3590b8");
 }
 if(sand){
  poly(g,cam,[V(-4000,0,1400),V(4000,0,1400),V(4000,0,2600),V(-4000,0,2600)],"#e6d3a4");
  poly(g,cam,[V(-4000,0,1380),V(4000,0,1380),V(4000,0,1500),V(-4000,0,1500)],"#f0e3c2");
  [[-320,1500],[220,1620],[-140,1780]].forEach(o=>{
   const sh=cam.proj(V(o[0],0,o[1]));
   if(sh.vis){g.beginPath();g.ellipse(sh.x,sh.y,7*sh.s,3*sh.s,0,0,TAU);g.fillStyle="rgba(190,160,120,.8)";g.fill();}
  });
  const um=cam.proj(V(360,0,1620));
  if(um.vis){
   poly(g,cam,[V(360,0,1620),V(364,0,1620),V(364,150,1620),V(360,150,1620)],"#8a6a45");
   poly(g,cam,[V(280,150,1620),V(440,150,1620),V(400,196,1620),V(320,196,1620)],"#e05a4a");
   poly(g,cam,[V(280,150,1620),V(440,150,1620),V(420,168,1620),V(300,168,1620)],"#f2f2f2");
  }
 }
}
const ENVX={
 sea:function(g,cam,p,t,L,T,ch){waterScene(g,cam,p,t,L,T,ch,false);
  poly(g,cam,[V(-500,0,900),V(500,0,900),V(500,0,-900),V(-500,0,-900)],"#a97f52");
  for(let i=0;i<12;i++){const z=-860+i*150;poly(g,cam,[V(-500,0,z),V(500,0,z),V(500,0,z+10),V(-500,0,z+10)],"#8e6a43");}
  poly(g,cam,[V(-500,0,900),V(-490,0,900),V(-490,0,-900),V(-500,0,-900)],"#7d5c39");
  poly(g,cam,[V(490,0,900),V(500,0,900),V(500,0,-900),V(490,0,-900)],"#7d5c39");},
 beach:function(g,cam,p,t,L,T,ch){waterScene(g,cam,p,t,L,T,ch,true);
  poly(g,cam,[V(-1400,0,900),V(1400,0,900),V(1400,0,-700),V(-1400,0,-700)],"#e6d3a4");},
 ocean:function(g,cam,p,t,L,T,ch){waterScene(g,cam,p,t,L,T,ch,false)},
 hospital:function(g,cam,p,t,L,T,ch){
  const W=cam.W,H=cam.H;g.fillStyle="#d7e4e0";g.fillRect(0,0,W,H);
  groundQuad(g,cam,"#c3d0cd",0);
  poly(g,cam,[V(-700,0,-700),V(700,0,-700),V(700,520,-700),V(-700,520,-700)],"#e6efec");
  poly(g,cam,[V(-700,0,-700),V(-700,0,900),V(-700,520,900),V(-700,520,-700)],"#cfdcd8");
  poly(g,cam,[V(-700,240,-694),V(-120,240,-694),V(-120,300,-694),V(-700,300,-694)],"#bfe3d6");
  poly(g,cam,[V(-460,250,-690),V(-440,250,-690),V(-440,290,-690),V(-460,290,-690)],"#3f9d7a");
  poly(g,cam,[V(-410,255,-690),V(-390,255,-690),V(-390,285,-690),V(-410,285,-690)],"#3f9d7a");
  poly(g,cam,[V(120,0,-500),V(560,0,-500),V(560,90,-500),V(120,90,-500)],"#9fb0b8");
  poly(g,cam,[V(120,90,-500),V(560,90,-500),V(560,130,-500),V(120,130,-500)],"#f2f6f8");
  poly(g,cam,[V(150,130,-520),V(210,130,-520),V(210,160,-520),V(150,160,-520)],"#ffffff");
  poly(g,cam,[V(600,0,-380),V(606,0,-380),V(606,190,-380),V(600,190,-380)],"#8a949a");
  poly(g,cam,[V(586,150,-380),V(620,150,-380),V(620,200,-380),V(586,200,-380)],"rgba(180,220,240,.85)");
  poly(g,cam,[V(-680,0,-300),V(-560,0,-300),V(-560,300,-300),V(-680,300,-300)],"#bcd6cf");
 },
 police:function(g,cam,p,t,L,T,ch){
  const W=cam.W,H=cam.H;g.fillStyle="#c9cfd9";g.fillRect(0,0,W,H);
  groundQuad(g,cam,"#9aa2ad",0);
  poly(g,cam,[V(-700,0,-700),V(700,0,-700),V(700,520,-700),V(-700,520,-700)],"#dde2ea");
  poly(g,cam,[V(-700,0,-700),V(-700,0,900),V(-700,520,900),V(-700,520,-700)],"#c2c8d3");
  for(let i=0;i<7;i++){const x=-620+i*58;
   poly(g,cam,[V(x,200,-694),V(x+7,200,-694),V(x+7,470,-694),V(x,470,-694)],"#8d96a3");}
  poly(g,cam,[V(-200,300,-690),V(120,300,-690),V(120,470,-690),V(-200,470,-690)],"#e8e2cf");
  poly(g,cam,[V(-160,320,-686),V(-40,320,-686),V(-40,420,-686),V(-160,420,-686)],"#ffffff");
  poly(g,cam,[V(0,330,-686),V(90,330,-686),V(90,400,-686),V(0,400,-686)],"#ffffff");
  poly(g,cam,[V(180,0,-460),V(600,0,-460),V(600,110,-460),V(180,110,-460)],"#8a6a45");
  poly(g,cam,[V(180,110,-460),V(600,110,-460),V(600,124,-460),V(180,124,-460)],"#a9825a");
  poly(g,cam,[V(260,124,-480),V(380,124,-480),V(380,230,-480),V(260,230,-480)],"#20242c");
  poly(g,cam,[V(268,132,-478),V(372,132,-478),V(372,222,-478),V(268,222,-478)],"#5b7fa8");
  poly(g,cam,[V(620,240,-690),V(690,240,-690),V(690,320,-690),V(620,320,-690)],"#c0392b");
  poly(g,cam,[V(620,280,-690),V(690,280,-690),V(690,320,-690),V(620,320,-690)],"#1b1b1b");
 },
 pitch:function(g,cam,p,t,L,T,ch){
  const W=cam.W,H=cam.H;
  const sky=g.createLinearGradient(0,0,0,H*.55);
  sky.addColorStop(0,"#7fb6dd");sky.addColorStop(1,"#d6ebf7");
  g.fillStyle=sky;g.fillRect(0,0,W,H);
  for(let i=0;i<10;i++){
   const z=-3200+i*420;
   poly(g,cam,[V(-3600,0,z),V(3600,0,z),V(3600,0,z+420),V(-3600,0,z+420)],i%2?"#2f7a3a":"#358540");
  }
  poly(g,cam,[V(-260,0,-300),V(260,0,-300),V(260,0,-240),V(-260,0,-240)],"rgba(255,255,255,.85)");
  poly(g,cam,[V(-260,0,-300),V(-240,0,-300),V(-240,0,900),V(-260,0,900)],"rgba(255,255,255,.8)");
  poly(g,cam,[V(240,0,-300),V(260,0,-300),V(260,0,900),V(240,0,900)],"rgba(255,255,255,.8)");
  poly(g,cam,[V(-90,0,-300),V(90,0,-300),V(90,0,-292),V(-90,0,-292)],"rgba(255,255,255,.75)");
  const g1=cam.proj(V(-150,0,-300)), g2=cam.proj(V(150,0,-300));
  if(g1.vis&&g2.vis){g.beginPath();g.moveTo(g1.x,g1.y);g.lineTo(g1.x,g1.y-70*g1.s);g.lineTo(g2.x,g2.y-70*g2.s);g.lineTo(g2.x,g2.y);
   g.strokeStyle="#f4f6f8";g.lineWidth=Math.max(2,3*g1.s);g.stroke();}
  for(let i=0;i<26;i++){
   const x=-1500+i*120, c=["#e8e2d8","#d8b04a","#c0392b","#3f6fd8"][i%4];
   poly(g,cam,[V(x,120,-1900),V(x+70,120,-1900),V(x+70,150,-1900),V(x,150,-1900)],c);
   poly(g,cam,[V(x,90,-1900),V(x+70,90,-1900),V(x+70,120,-1900),V(x,120,-1900)],shadeC(c,.7));
  }
  poly(g,cam,[V(-1500,150,-1900),V(1500,150,-1900),V(1500,175,-1900),V(-1500,175,-1900)],"#8d96a3");
  [[-900,-2600],[900,-2600]].forEach(o=>{
   poly(g,cam,[V(o[0],0,o[1]),V(o[0]+16,0,o[1]),V(o[0]+16,700,o[1]),V(o[0],700,o[1])],"#6d7684");
   poly(g,cam,[V(o[0]-60,700,o[1]),V(o[0]+76,700,o[1]),V(o[0]+76,740,o[1]),V(o[0]-60,740,o[1])],"#e9edf2");
  });
 },
 cinema:function(g,cam,p,t,L,T,ch){
  const W=cam.W,H=cam.H;
  g.fillStyle="#0d0f16";g.fillRect(0,0,W,H);
  groundQuad(g,cam,"#171a24",0);
  poly(g,cam,[V(-900,0,-900),V(900,0,-900),V(900,600,-900),V(-900,600,-900)],"#191d29");
  poly(g,cam,[V(-620,180,-894),V(620,180,-894),V(620,520,-894),V(-620,520,-894)],"#0a0c12");
  const scr=g.createLinearGradient(0,0,0,H);
  scr.addColorStop(0,"#7fa8d8");scr.addColorStop(1,"#3d5a86");
  poly(g,cam,[V(-600,190,-890),V(600,190,-890),V(600,510,-890),V(-600,510,-890)],scr);
  for(let r=0;r<3;r++){
   const z=-160+r*300, y=0;
   for(let i=0;i<7;i++){
    const x=-620+i*200;
    poly(g,cam,[V(x,y+30,z),V(x+150,y+30,z),V(x+150,y+95,z),V(x,y+95,z)],"#2a1f26");
    poly(g,cam,[V(x,y+95,z),V(x+150,y+95,z),V(x+150,y+120,z),V(x,y+120,z)],"#3a2b33");
   }
  }
  poly(g,cam,[V(-900,0,-120),V(-880,0,-120),V(-880,0,900),V(-900,0,900)],"rgba(255,190,120,.35)");
  poly(g,cam,[V(880,0,-120),V(900,0,-120),V(900,0,900),V(880,0,900)],"rgba(255,190,120,.35)");
 }
};

function drawEnv(g,cam,p,t,L,T,env,ch){
 const W=cam.W,H=cam.H;
 if(ENVX[env]){ENVX[env](g,cam,p,t,L,T,ch);return;}
 if(env==="studio"){
  const gr=g.createLinearGradient(0,H*.35,0,H);
  gr.addColorStop(0,"#2a2f42");gr.addColorStop(1,"#12151f");
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  poly(g,cam,[V(-3000,0,-4000),V(3000,0,-4000),V(3000,0,4000),V(-3000,0,4000)],"#1b2030");
  poly(g,cam,[V(-3000,0,-4000),V(3000,0,-4000),V(3000,120,-4000),V(-3000,120,-4000)],"#232a3d");
  return;
 }
 if(env==="room"||env==="office"){
  const wall=env==="room"?"#d9cbb6":"#c9d3de";
  const floor=env==="room"?"#8d6446":"#7d8794";
  g.fillStyle=shadeC(wall,.75);g.fillRect(0,0,W,H);
  groundQuad(g,cam,floor,0);
  // حيطة خلفية + جانب
  poly(g,cam,[V(-700,0,-700),V(700,0,-700),V(700,520,-700),V(-700,520,-700)],shadeC(wall,1.02));
  poly(g,cam,[V(-700,0,-700),V(-700,0,900),V(-700,520,900),V(-700,520,-700)],shadeC(wall,.78));
  // نافذة بإضاءة
  poly(g,cam,[V(180,180,-694),V(560,180,-694),V(560,420,-694),V(180,420,-694)],"#cfe6f7");
  poly(g,cam,[V(180,180,-694),V(560,180,-694),V(560,420,-694),V(180,420,-694)],null,"#8b7a63",5);
  poly(g,cam,[V(366,180,-694),V(374,180,-694),V(374,420,-694),V(366,420,-694)],"#8b7a63");
  // سجادة
  poly(g,cam,[V(-260,1,-160),V(300,1,-160),V(300,1,300),V(-260,1,300)],alpha("#b1543f",.55));
  return;
 }
 if(env==="park"){
  g.fillStyle=shadeC(T.sky[1],.9);g.fillRect(0,0,W,H);
  groundQuad(g,cam,"#6f9c4e",0);
  return;
 }
 // شارع
 g.fillStyle=shadeC(T.sky[1],.98);g.fillRect(0,0,W,H);
 groundQuad(g,cam,"#a4aab1",0);
 for(let i=-6;i<=8;i++){
  const zz=i*150;
  poly(g,cam,[V(-4000,0.8,zz),V(4000,0.8,zz),V(4000,0.8,zz+4),V(-4000,0.8,zz+4)],"rgba(0,0,0,.05)");
 }
 for(let i=-8;i<=8;i++){
  const xx=i*300;
  poly(g,cam,[V(xx,0.8,-240),V(xx+4,0.8,-240),V(xx+4,0.8,3000),V(xx,0.8,3000)],"rgba(0,0,0,.05)");
 }
 poly(g,cam,[V(-4000,0.6,-260),V(4000,0.6,-260),V(4000,0.6,-1700),V(-4000,0.6,-1700)],"#3d4149");
 poly(g,cam,[V(-4000,0,-262),V(4000,0,-262),V(4000,0,-240),V(-4000,0,-240)],"#c8ccd2");
 poly(g,cam,[V(-4000,0,-1718),V(4000,0,-1718),V(4000,0,-1696),V(-4000,0,-1696)],"#c8ccd2");
 groundQuad2(g,cam,"#9aa1a8",-1718,-2600);
 box3(g,cam,{c:V(0,6,-250),s:V(8000,12,22),yaw:0,color:"#d4d8dd",amb:T.amb,inten:T.inten},L);
 for(let i=-9;i<10;i++){
  const x=-40+i*260;
  poly(g,cam,[V(x,1.2,-980),V(x+120,1.2,-980),V(x+120,1.2,-940),V(x,1.2,-940)],"#e8e3cf");
 }
 const bl=[[-720,-2050,340,620,"#7c8291"],[-260,-2150,360,700,"#727a89"],[240,-2020,330,560,"#868d9a"],[720,-2100,380,660,"#767e8c"]];
 bl.forEach((b,i)=>{
  box3(g,cam,{c:V(b[0],b[3]/2,b[1]),s:V(b[2],b[3],240),yaw:0,color:b[4],amb:T.amb,inten:T.inten},L);
  for(let wy=0;wy<5;wy++)for(let wx=0;wx<3;wx++){
   const on=((i*7+wy*3+wx)%5===0)?1:0;
   const col=on?"#ffe9a8":(T.night>0?"#22304a":"#c3d2e2");
   const x0=b[0]-b[2]*.32+wx*b[2]*.32, y0=90+wy*b[3]*.15, zf=b[1]+121;
   poly(g,cam,[V(x0,y0,zf),V(x0+b[2]*.17,y0,zf),V(x0+b[2]*.17,y0+b[3]*.1,zf),V(x0,y0+b[3]*.1,zf)],col);
  }
 });
}
/* ---------- ملحقات ---------- */
const PROPS={
 table:{name:"ترابيزة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  box3(g,cam,{c:vadd(c,V(0,74*s,0)),s:V(150*s,8*s,90*s),yaw:st.yaw,color:pr.color||"#a9744f",amb:T.amb,inten:T.inten,line:alpha("#000",.18)},L);
  [[-64,-36],[64,-36],[-64,36],[64,36]].forEach(o=>{
   const a=vadd(c,V(o[0]*s,0,o[1]*s)),b=vadd(a,V(0,72*s,0));
   cyl(g,cam,a,b,5*s,shadeC(pr.color||"#a9744f",.8),L);
  });
 }},
 chair:{name:"كرسي",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z),col=pr.color||"#5a6b7d";
  box3(g,cam,{c:vadd(c,V(0,45*s,0)),s:V(44*s,6*s,44*s),yaw:st.yaw,color:col,amb:T.amb,inten:T.inten},L);
  box3(g,cam,{c:vadd(c,V(-19*s,70*s,0)),s:V(6*s,44*s,44*s),yaw:st.yaw,color:col,amb:T.amb,inten:T.inten},L);
  [[-18,-18],[18,-18],[-18,18],[18,18]].forEach(o=>cyl(g,cam,vadd(c,V(o[0]*s,0,o[1]*s)),vadd(c,V(o[0]*s,44*s,o[1]*s)),3.2*s,shadeC(col,.75),L));
 }},
 sofa:{name:"كنبة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z),col=pr.color||"#7a4a52";
  box3(g,cam,{c:vadd(c,V(0,36*s,0)),s:V(190*s,42*s,80*s),yaw:st.yaw,color:col,amb:T.amb,inten:T.inten},L);
  box3(g,cam,{c:vadd(c,V(-80*s,66*s,0)),s:V(30*s,60*s,80*s),yaw:st.yaw,color:shadeC(col,.9),amb:T.amb,inten:T.inten},L);
 }},
 car:{name:"عربية",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z),col=pr.color||"#c0392b";
  box3(g,cam,{c:vadd(c,V(0,44*s,0)),s:V(210*s,44*s,92*s),yaw:st.yaw,color:col,amb:T.amb,inten:T.inten},L);
  box3(g,cam,{c:vadd(c,V(-6*s,80*s,0)),s:V(108*s,34*s,84*s),yaw:st.yaw,color:shadeC(col,1.05),amb:T.amb,inten:T.inten},L);
  box3(g,cam,{c:vadd(c,V(-6*s,82*s,0)),s:V(96*s,26*s,86*s),yaw:st.yaw,color:"#9fd3ee",amb:.6,inten:.6},L);
  const yw=st.yaw*RAD,cs=Math.cos(yw),sn=Math.sin(yw);
  [[-64,-46],[64,-46],[-64,46],[64,46]].forEach(o=>{
   const wp=vadd(c,V(o[0]*s*cs,20*s,o[0]*s*sn+o[1]*s));
   ball(g,cam,wp,17*s,"#1b1e26",L);
  });
  const hl=vadd(c,V(105*s*cs,48*s,105*s*sn));
  ball(g,cam,hl,7*s,"#ffe9a8",L);
 }},
 tree:{name:"شجرة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  cyl(g,cam,c,vadd(c,V(0,150*s,0)),13*s,"#6b4a2f",L);
  [[0,205,0,58],[42,180,18,42],[-40,178,-14,44],[8,160,34,40]].forEach(b=>{
   ball(g,cam,vadd(c,V(b[0]*s,b[1]*s,b[2]*s)),b[3]*s,pr.color||"#3f7a3a",L);
  });
 }},
 lamp:{name:"أباجورة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  cyl(g,cam,c,vadd(c,V(0,150*s,0)),4*s,"#3a3f4a",L);
  poly(g,cam,[V(c.x-34*s,150*s,c.z),V(c.x+34*s,150*s,c.z),V(c.x+20*s,205*s,c.z),V(c.x-20*s,205*s,c.z)],pr.color||"#f0e2b8");
  const p=cam.proj(vadd(c,V(0,178*s,0)));
  if(p.vis){const rg=g.createRadialGradient(p.x,p.y,2,p.x,p.y,90*p.s);rg.addColorStop(0,"rgba(255,226,150,.55)");rg.addColorStop(1,"rgba(255,226,150,0)");g.fillStyle=rg;g.beginPath();g.arc(p.x,p.y,90*p.s,0,TAU);g.fill()}
 }},
 streetlamp:{name:"عمود نور",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  cyl(g,cam,c,vadd(c,V(0,300*s,0)),5*s,"#4a505c",L);
  cyl(g,cam,vadd(c,V(0,300*s,0)),vadd(c,V(50*s,300*s,0)),4*s,"#4a505c",L);
  box3(g,cam,{c:vadd(c,V(56*s,296*s,0)),s:V(30*s,10*s,18*s),yaw:0,color:"#ffe9b0",amb:1.4,inten:0},L);
  const p=cam.proj(vadd(c,V(56*s,292*s,0)));
  if(p.vis){const rg=g.createRadialGradient(p.x,p.y,2,p.x,p.y,150*p.s);rg.addColorStop(0,"rgba(255,232,160,.5)");rg.addColorStop(1,"rgba(255,232,160,0)");g.fillStyle=rg;g.beginPath();g.arc(p.x,p.y,150*p.s,0,TAU);g.fill()}
 }},
 door:{name:"باب",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  box3(g,cam,{c:vadd(c,V(0,110*s,0)),s:V(96*s,220*s,14*s),yaw:st.yaw,color:pr.color||"#8a5b3a",amb:T.amb,inten:T.inten,line:alpha("#000",.2)},L);
 }},
 window:{name:"شباك",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  box3(g,cam,{c:vadd(c,V(0,170*s,0)),s:V(120*s,140*s,8*s),yaw:st.yaw,color:"#cfe6f7",amb:1.3,inten:.2},L);
 }},
 box:{name:"صندوق",draw(g,cam,st,pr,L,T){
  const s=st.s;
  box3(g,cam,{c:vadd(V(st.x,0,st.z),V(0,34*s,0)),s:V(68*s,68*s,68*s),yaw:st.yaw,color:pr.color||"#b98a52",amb:T.amb,inten:T.inten,line:alpha("#000",.2)},L);
 }},
 plant:{name:"نبتة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  cyl(g,cam,c,vadd(c,V(0,40*s,0)),18*s,"#a05a3c",L);
  [[0,78,0,26],[16,66,8,18],[-14,64,-8,17]].forEach(b=>ball(g,cam,vadd(c,V(b[0]*s,b[1]*s,b[2]*s)),b[3]*s,pr.color||"#3f7a3a",L));
 }},
 bench:{name:"دكة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z),col=pr.color||"#8a6a4a";
  box3(g,cam,{c:vadd(c,V(0,44*s,0)),s:V(150*s,8*s,44*s),yaw:st.yaw,color:col,amb:T.amb,inten:T.inten},L);
  [[-64],[64]].forEach(o=>box3(g,cam,{c:vadd(c,V(o[0]*s,22*s,0)),s:V(8*s,44*s,40*s),yaw:st.yaw,color:shadeC(col,.8),amb:T.amb,inten:T.inten},L));
 }},
 sign:{name:"لوحة",draw(g,cam,st,pr,L,T){
  const s=st.s,c=V(st.x,0,st.z);
  cyl(g,cam,c,vadd(c,V(0,120*s,0)),4*s,"#5a606b",L);
  box3(g,cam,{c:vadd(c,V(0,140*s,0)),s:V(110*s,60*s,8*s),yaw:st.yaw,color:pr.color||"#2f6fbf",amb:T.amb,inten:T.inten},L);
 }}
};
function propState(pr,t){
 if(pr.keys&&pr.keys.length){
  const k=evalKeys(pr.keys,t,["x","z","yaw","s"]);
  return {x:k.x,z:k.z,yaw:k.yaw,s:(k.s==null?(pr.s==null?1:pr.s):k.s)};
 }
 return {x:pr.x||0,z:pr.z||0,yaw:pr.yaw||0,s:(pr.s==null?1:pr.s)};
}

/* ---------- ظل + طقس ---------- */
function shadow(g,cam,c,r,op){
 const p=cam.proj(V(c.x,1.2,c.z));
 if(!p.vis)return;
 const R=r*p.s;
 const rg=g.createRadialGradient(p.x,p.y,1,p.x,p.y,R);
 rg.addColorStop(0,"rgba(0,0,0,"+(op||.34)+")");rg.addColorStop(1,"rgba(0,0,0,0)");
 g.fillStyle=rg;g.beginPath();g.ellipse(p.x,p.y,R,R*.42,0,0,TAU);g.fill();
}
function drawWeather(g,W,H,w,t,windX){
 if(w==="rain"){
  g.strokeStyle="rgba(190,215,240,.55)";g.lineWidth=1.4;
  let s=99;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
  for(let i=0;i<160;i++){
   const x0=rnd()*W, y0=((rnd()*H+t*(620+rnd()*260))%H);
   g.beginPath();g.moveTo(x0+windX,y0);g.lineTo(x0+windX-3,y0+16);g.stroke();
  }
 } else if(w==="snow"){
  let s=77;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
  for(let i=0;i<120;i++){
   const x0=(rnd()*W+t*(26+rnd()*40)+windX*2)%W, y0=(rnd()*H+t*(38+rnd()*46))%H;
   g.fillStyle="rgba(255,255,255,.85)";g.beginPath();g.arc(x0,y0,1.4+rnd()*2.2,0,TAU);g.fill();
  }
 } else if(w==="fog"){
  const gr=g.createLinearGradient(0,H*.2,0,H);
  gr.addColorStop(0,"rgba(226,232,240,0)");gr.addColorStop(1,"rgba(226,232,240,.55)");
  g.fillStyle=gr;g.fillRect(0,0,W,H);
 }
}
function drawBubble(g,cam,P,text,W,H){
 if(!text)return;
 const fs=Math.round(Math.max(15,Math.min(24,W/56)));
 g.save();
 g.font="600 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";
 g.direction="rtl";g.textAlign="center";g.textBaseline="middle";
 const maxW=Math.min(W*.76,980);
 const words=String(text).split(" ");const lines=[];let cur="";
 for(const w of words){const tt=cur?cur+" "+w:w;if(g.measureText(tt).width>maxW&&cur){lines.push(cur);cur=w}else cur=tt}
 if(cur)lines.push(cur);
 const lh=Math.round(fs*1.5);
 const bw=Math.min(maxW+56,Math.max.apply(null,lines.map(l=>g.measureText(l).width))+56);
 const bh=lines.length*lh+26;
 const bx=W/2, by=H-bh-24;
 const r=15;
 g.beginPath();
 g.moveTo(bx-bw/2+r,by);g.arcTo(bx+bw/2,by,bx+bw/2,by+bh,r);g.arcTo(bx+bw/2,by+bh,bx-bw/2,by+bh,r);g.arcTo(bx-bw/2,by+bh,bx-bw/2,by,r);g.arcTo(bx-bw/2,by,bx+bw/2,by,r);g.closePath();
 g.fillStyle="rgba(10,14,22,.74)";g.fill();
 g.strokeStyle="rgba(255,255,255,.16)";g.lineWidth=1.5;g.stroke();
 g.fillStyle="#f3f6fc";
 lines.forEach((l,i)=>g.fillText(l,bx,by+13+lh*(i+.5)));
 g.restore();
}

function drawSayBubble(g,cam,P,text,W,H){
 if(!text)return;
 const fs=Math.round(Math.max(14,Math.min(22,W/64)));
 g.save();
 g.font="600 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";
 g.direction="rtl";g.textAlign="center";g.textBaseline="middle";
 const maxW=Math.min(W*.40,480);
 const words=String(text).split(" ");const lines=[];let cur="";
 for(const w of words){const tt=cur?cur+" "+w:w;if(g.measureText(tt).width>maxW&&cur){lines.push(cur);cur=w}else cur=tt}
 if(cur)lines.push(cur);
 const lh=Math.round(fs*1.42);
 const bw=Math.min(maxW+40,Math.max.apply(null,lines.map(l=>g.measureText(l).width))+40);
 const bh=lines.length*lh+20;
 const hp=cam.proj(vadd(P.headC,vmul(P.headUp,P.headR*1.05)));
 let cx=clamp(hp.x,bw/2+10,W-bw/2-10), cy=clamp(hp.y-bh*.5-20,bh/2+10,H-bh/2-10);
 const bx=cx-bw/2, by=cy-bh/2, r=13;
 g.beginPath();g.moveTo(cx-9,cy+bh/2-3);g.lineTo(clamp(hp.x,cx-40,cx+40),hp.y+2);g.lineTo(cx+9,cy+bh/2-3);g.closePath();
 g.fillStyle="rgba(12,16,26,.90)";g.fill();
 g.beginPath();
 g.moveTo(bx+r,by);g.arcTo(bx+bw,by,bx+bw,by+bh,r);g.arcTo(bx+bw,by+bh,bx,by+bh,r);g.arcTo(bx,by+bh,bx,by,r);g.arcTo(bx,by,bx+bw,by,r);g.closePath();
 g.fillStyle="rgba(12,16,26,.90)";g.fill();
 g.strokeStyle="rgba(255,255,255,.22)";g.lineWidth=1.5;g.stroke();
 g.fillStyle="#f5f8fd";
 lines.forEach((l,i)=>g.fillText(l,cx,by+10+lh*(i+.5)));
 g.restore();
}

/* ---------- الافتراضي: الديمو ---------- */
const DEMO_TEXT="أهلاً يا فتحي! أنا أول شخصية في الاستوديو: عظام، وحركة فيزيائية، ولف ٣٦٠ درجة، وفم بيتحرك مع الكلام.";
function castDef(){
 return [{char:{skin:"#d8a179",hair:"#3a2418",hairStyle:"bun",shirt:"#c2456e",pants:"#2b2740",shoes:"#15161c",
   eye:"#2f2320",height:1,build:1,sleeve:.55,glasses:0,beard:0,outline:1,
   top:"shirt",bottom:"trousers",hat:"none",face:"smile",bodyType:"woman"},
  dir:{auto:1,yaw:-55},
  seq:[{t:0,dur:1.3,act:"idle",x0:130,x1:130,yaw0:-55,yaw1:-55},
       {t:1.3,dur:2.9,act:"explain",x0:130,x1:130,yaw0:-55,yaw1:-55},
       {t:4.2,dur:20,act:"idle",x0:130,x1:130,yaw0:-55,yaw1:-55}],
  say:{text:"أهلاً! أنا الشخصية التانية في المشهد.",t0:1.1,rate:1,bubble:1}}];
}
function DEF(){
 const vt=visemeTrack(DEMO_TEXT,1);
 const t0=5.4, dur=Math.round((t0+vt.dur+1.3)*10)/10;
 return {
  w:1280,h:720,dur:dur,
  char:{flat:0,skin:"#e3b08a",hair:"#1f1713",hairStyle:"short",shirt:"#3d6fd6",pants:"#262c40",shoes:"#15161c",
   eye:"#2a2320",height:1,build:1,sleeve:.55,glasses:0,beard:0,outline:1,
   top:"sweater",bottom:"trousers",hat:"none",face:"auto",bodyType:"man"},
  dir:{auto:1,yaw:0},
  seq:[
   {t:0,dur:2.6,act:"walk",x0:-300,x1:-40,yaw0:90,yaw1:90},
   {t:2.6,dur:1.15,act:"turn",x0:-40,x1:-40,yaw0:90,yaw1:0},
   {t:3.75,dur:1.0,act:"wave",x0:-40,x1:-40,yaw0:0,yaw1:0},
   {t:4.75,dur:Math.round((dur-4.75)*10)/10,act:"explain",x0:-40,x1:-40,yaw0:0,yaw1:0}
  ],
  say:{text:DEMO_TEXT,t0:t0,rate:1,bubble:1,env:null},
  scene:{env:"street",time:"sunset",weather:"clear",props:[
   {type:"streetlamp",x:170,z:-150,yaw:0,s:1},
   {type:"bench",x:-330,z:-140,yaw:14,s:1},
   {type:"tree",x:360,z:-190,yaw:0,s:1},
   {type:"sign",x:-420,z:-180,yaw:-8,s:1,color:"#2f6fbf"},
   {type:"car",x:1200,z:-980,yaw:-90,s:1,color:"#c0392b",keys:[
    {t:0,x:1400,z:-980,yaw:-90},{t:6.0,x:200,z:-980,yaw:-90},{t:9.0,x:-500,z:-1040,yaw:-74},{t:15,x:-1400,z:-1180,yaw:-58}]}
  ]},
  cam:{yaw:18,pitch:9,dist:800,fov:42,follow:0,tx:-40,tz:-40,ty:95,keys:[
   {t:0,yaw:24,pitch:8,dist:840},{t:4.8,yaw:-12,pitch:7,dist:790},{t:9,yaw:36,pitch:6,dist:820},{t:13.5,yaw:12,pitch:9,dist:800}]},
  light:{azimuth:142,elevation:40,inten:1},
  phys:.7,mouth:1,dialog:1
 };
}

/* ---------- الرسم النهائي ---------- */
const VT_CACHE=new Map();
const SFXAR={footstep:"خطوة",impact:"خبطة",glass:"إزاز",rain:"مطر",thunder:"رعد",wind:"هوا",traffic:"عربيات",horn:"كلاكس",crowd:"زحمة",sea:"بحر",engine:"موتور"};
function pickSfx(input,kind){
 const f=input.files&&input.files[0]; if(!f)return;
 const fr=new FileReader();
 fr.onload=function(){
  const pp=window.__rigP; if(!pp)return;
  pp.sfx=pp.sfx||{}; pp.sfx[kind]=fr.result;
  pp.sfxName=pp.sfxName||{}; pp.sfxName[kind]=f.name;
  try{if(window.STU&&STU.save)STU.save()}catch(e){}
  try{if(window.STU&&STU.paint)STU.paint()}catch(e){}
 };
 fr.readAsDataURL(f);
}
function clearSfx(kind){
 const pp=window.__rigP; if(!pp)return;
 if(pp.sfx)delete pp.sfx[kind];
 if(pp.sfxName)delete pp.sfxName[kind];
 try{if(window.STU&&STU.save)STU.save()}catch(e){}
 try{if(window.STU&&STU.paint)STU.paint()}catch(e){}
}
function footstepTrack(p){
 const out=[]; const h=clamp((p.char&&p.char.height)||1,.5,1.6);
 const legA=(M.thigh+M.shin)*h;
 const seq=(p.seq&&p.seq.length)?p.seq:[];
 for(let i=0;i<seq.length;i++){
  const s=seq[i], act=s.act||"idle";
  if(act!=="walk"&&act!=="run")continue;
  const run=act==="run";
  const x0=(s.x0!=null?s.x0:0), x1=(s.x1!=null?s.x1:x0);
  const v=Math.max(28,Math.abs(x1-x0)/Math.max(.05,s.dur)*(run?1.9:1));
  const stride=clamp(v*(run?.78:.8),.75*legA,1.25*legA);
  const Tc=stride/Math.max(20,v);
  const step=Tc/2;
  for(let k=0;;k++){
   const tt=s.t+k*step;
   if(tt>s.t+s.dur+.001)break;
   out.push({t:Math.round(tt*1000)/1000,kind:"footstep",side:(k%2?"R":"L")});
  }
 }
 const hits=(p.hits||[]).concat(p.say&&p.say.hits||[]);
 for(const hit of hits)out.push({t:Math.round((hit.t||0)*1000)/1000,kind:hit.kind||"impact",x:hit.x,z:hit.z});
 out.sort((a,b)=>a.t-b.t);
 const sfx=p.sfx||{};
 out.forEach(e=>{e.asset=sfx[e.kind]||null});
 return out;
}
function soundEvents(p){return footstepTrack(p)}
function ambientTrack(p){
 const sc=(p.scene||{}), w=sc.weather||"clear", env=sc.env||"street", time=sc.time||"day";
 const props=(sc.props||[]).map(x=>x.type);
 const out=[], add=(kind,gain,why)=>out.push({kind:kind,gain:gain,why:why});
 if(w==="rain"){add("rain",.50,"weather:rain");add("thunder",.34,"weather:rain")}
 if(w==="snow")add("wind",.30,"weather:snow");
 if(w==="wind")add("wind",.42,"weather:wind");
 if(w==="fog")add("wind",.18,"weather:fog");
 if(env==="sea"||env==="beach"||env==="ocean")add("sea",.46,"env:"+env);
 if(env==="forest")add("wind",.24,"env:forest");
 if(env==="street"||env==="city"||props.includes("car"))add("traffic",time==="night"?.16:.30,"street traffic");
 if(props.includes("horn"))add("horn",.26,"prop:horn");
 if(props.includes("crowd")||env==="pitch"||env==="restaurant")add("crowd",.34,"crowd present");
 if(props.includes("boat"))add("engine",.28,"prop:boat");
 return out;
}
function mixPlan(p){
 const amb=ambientTrack(p);
 const speak=[];
 if(p.say&&p.say.text)speak.push({t:p.say.t0||0,dur:(visemeTrack(p.say.text,p.say.rate||1).dur||2)});
 const castList=(p.cast&&p.cast.length)?p.cast:(p.dialog?castDef():[]);
 castList.forEach(c=>{if(c.say&&c.say.text)speak.push({t:c.say.t0||0,dur:(visemeTrack(c.say.text,c.say.rate||1).dur||2)})});
 return {voiceGain:1,
  ambient:amb.map(a=>({kind:a.kind,gain:a.gain,duckTo:Math.round(a.gain*.32*1000)/1000,why:a.why})),
  effects:{gain:.7,duckTo:.22},
  speech:speak,
  assets:(p.sfx||{}),
  sounds:footstepTrack(p)};
}
function mouthFor(p,t){
 const say=p.say||{};
 const local=t-(say.t0||0);
 if(say.env&&say.env.length){const m=mouthFromEnv(say.env,local);if(m)return m}
 if(!say.text)return {v:"M",o:0,talk:false};
 const key=say.text+"|"+(say.rate||1);
 let vt=VT_CACHE.get(key);
 if(!vt){vt=visemeTrack(say.text,say.rate||1);VT_CACHE.set(key,vt);if(VT_CACHE.size>24)VT_CACHE.delete(VT_CACHE.keys().next().value)}
 return mouthAtTrack(vt,local);
}
function render(cv,p,t,opts){
 try{window.__rigP=p}catch(e){}
 const g=cv.getContext("2d");
 const W=cv.width,H=cv.height;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
 p=p||{};p.char=p.char||{};p.scene=p.scene||{};p.cam=p.cam||{};p.light=p.light||{};
 const time=p.scene.time||"day", env=p.scene.env||"street", weather=p.scene.weather||"clear";
 const T=TIMES[time]||TIMES.day;
 const L=lightDir(p);
 let castSrc=[];
 if(p.cast&&p.cast.length)castSrc=p.cast; else if(p.dialog)castSrc=castDef();
 const actors=[{char:p.char,seq:p.seq||[],say:p.say||{},dir:p.dir||{},phys:p.phys}]
  .concat(castSrc.map(c=>({char:Object.assign({},p.char,c.char||{}),seq:c.seq||[],say:c.say||{},
   dir:c.dir||{auto:1,yaw:0},phys:(c.phys!=null?c.phys:p.phys)})));
 const P=buildPose(p,t);
 const cam=makeCam(p,W,H,t,P);
 const ls=cam.lightScreen(L);
 drawSky(g,W,H,time,weather);
 drawEnv(g,cam,p,t,L,T,env,p.char);
 const ENVSTREET=(env==="street"||env==="park");
 const props=(p.scene.props||[]).filter(pr=>ENVSTREET||["streetlamp","bench","sign","tree","car"].indexOf(pr.type)<0||pr.always);
 const chD=cam.proj(P.hip).z;
 const pScale=(M.hipH+M.spine+M.chest+M.neck+2*M.headR)/217.8;
 const plist=props.map(pr=>{const st=propState(pr,t); st.s=(st.s||1)*pScale;return {pr:pr,st:st,d:cam.proj(V(st.x,0,st.z)).z}}).sort((a,b)=>b.d-a.d);
 const drawProp=o=>{
  const fn=PROPS[o.pr.type]; if(!fn)return;
  shadow(g,cam,V(o.st.x,0,o.st.z),40*(o.st.s||1),.22*(T.inten||1)+.05);
  try{fn.draw(g,cam,o.st,o.pr,L,T)}catch(e){}
 };
 const actorsPose=actors.map((a,i)=>{
  const Pa=(i===0)?P:buildPose(a,t);
  Pa.mouth=mouthFor(a,t);
  const hs=a.char.hairStyle||"short";
  const hair=(hs==="long"||hs==="bun")?simulateHair(a,t):null;
  return {a:a,P:Pa,hair:hair,d:cam.proj(Pa.hip).z};
 }).sort((x,y)=>y.d-x.d);
 const items=[];
 plist.forEach(o=>items.push({d:o.d,fn:()=>drawProp(o)}));
 actorsPose.forEach(ap=>items.push({d:ap.d,fn:()=>{
  shadow(g,cam,V(ap.P.root.x,0,ap.P.root.z),ap.P.headR*3.1,.26*(T.inten||1)+.05);
  shadow(g,cam,V(ap.P.ankL.x,0,ap.P.ankL.z),ap.P.headR*.8,.22*(T.inten||1)+.05);
  shadow(g,cam,V(ap.P.ankR.x,0,ap.P.ankR.z),ap.P.headR*.8,.22*(T.inten||1)+.05);
  drawChar(g,cam,ap.P,ap.a.char,ap.a,t,ap.hair,L,ls);
 }}));
 items.sort((x,y)=>y.d-x.d);
 items.forEach(it=>it.fn());
 drawWeather(g,W,H,weather,t,0);
 const vg=g.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,H*.95);
 vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,.28)");
 g.fillStyle=vg;g.fillRect(0,0,W,H);
 if(actors.length>1){
  actorsPose.forEach(ap=>{const sp=ap.a.say;
   if(!sp||!sp.text||sp.bubble===0)return;
   const local=t-(sp.t0||0); if(local<0)return;
   const vt=visemeTrack(sp.text,sp.rate||1);
   if(local>vt.dur+.45)return;
   drawSayBubble(g,cam,ap.P,sp.text,W,H);});
 } else if(p.say&&p.say.bubble)drawBubble(g,cam,P,p.say.text,W,H);
 return {mouth:P.mouth};
}

/* ---------- واجهة الإعدادات ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function setPath(o,path,v){
 const ks=String(path).split(".");let cur=o;
 for(let i=0;i<ks.length-1;i++){
  const k=/^\d+$/.test(ks[i])?+ks[i]:ks[i];
  if(cur[k]==null)cur[k]=/^\d+$/.test(ks[i+1])?[]:{};
  cur=cur[k];
 }
 const last=/^\d+$/.test(ks[ks.length-1])?+ks[ks.length-1]:ks[ks.length-1];
 cur[last]=v;
}
function ui(host,ctx){
 const P=()=>ctx.get();
 const opts=(o,sel)=>Object.keys(o).map(k=>`<option value="${esc(k)}" ${String(sel)===k?"selected":""}>${esc(o[k])}</option>`).join("");
 const row=(path,lbl,val,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${path}">${val}</span></label><input type="range" data-path="${path}" min="${mn}" max="${mx}" step="${st}" value="${val}">`;
 const col=(path,lbl,val)=>`<label class="ds-lab">${lbl}</label><input type="color" data-path="${path}" value="${esc(val)}" style="width:100%;height:30px;padding:2px">`;
 const num=(path,lbl,val,st)=>`<label class="ds-lab">${lbl}</label><input class="ds-in" type="number" data-path="${path}" step="${st||1}" value="${val}">`;
 const chk=(path,lbl,val)=>`<label style="display:flex;gap:6px;align-items:center;margin:6px 0"><input type="checkbox" data-path="${path}" ${val?"checked":""}> ${lbl}</label>`;

 function build(){
  const p=P();
  const seq=(p.seq||[]).map((s,i)=>`<div class="ds-card" style="padding:6px;margin:4px 0;border:1px solid #ffffff1a;border-radius:8px">
   <div class="ds-row"><select class="ds-in" data-path="seq.${i}.act">${opts(ACTS,s.act)}</select>
    <input class="ds-in" type="number" step="0.1" data-path="seq.${i}.dur" value="${s.dur}" title="المدة">
    <button class="ds-btn" data-del-seq="${i}" style="flex:none">✕</button></div>
   <div class="ds-row">${num(`seq.${i}.x0`,"من x",s.x0==null?0:s.x0,.5)}${num(`seq.${i}.x1`,"إلى x",s.x1==null?(s.x0||0):s.x1,.5)}</div>
   <div class="ds-row">${num(`seq.${i}.yaw0`,"اتجاه من°",s.yaw0==null?0:s.yaw0,1)}${num(`seq.${i}.yaw1`,"اتجاه إلى°",s.yaw1==null?(s.yaw0||0):s.yaw1,1)}</div>
  </div>`).join("");
  const props=(p.scene.props||[]).map((pr,i)=>`<div class="ds-card" style="padding:6px;margin:4px 0;border:1px solid #ffffff1a;border-radius:8px">
   <div class="ds-row"><select class="ds-in" data-path="scene.props.${i}.type">${opts(Object.fromEntries(Object.keys(PROPS).map(k=>[k,PROPS[k].name])),pr.type)}</select>
    <button class="ds-btn" data-del-prop="${i}" style="flex:none">✕</button></div>
   <div class="ds-row">${num(`scene.props.${i}.x`,"x",pr.x||0,5)}${num(`scene.props.${i}.z`,"z",pr.z||0,5)}</div>
   <div class="ds-row">${num(`scene.props.${i}.yaw`,"اتجاه°",pr.yaw||0,1)}${num(`scene.props.${i}.s`,"حجم",pr.s==null?1:pr.s,.05)}</div>
   <details ${pr.keys&&pr.keys.length?"open":""}><summary>حركة الملحق (اتجاه السير)</summary>
    ${(pr.keys||[]).map((k,j)=>`<div class="ds-row">${num(`scene.props.${i}.keys.${j}.t`,"ث",k.t,.1)}${num(`scene.props.${i}.keys.${j}.x`,"x",k.x||0,5)}${num(`scene.props.${i}.keys.${j}.z`,"z",k.z||0,5)}${num(`scene.props.${i}.keys.${j}.yaw`,"°",k.yaw||0,1)}<button class="ds-btn" data-del-key="${i}:${j}" style="flex:none">✕</button></div>`).join("")}
    <button class="ds-btn" data-add-key="${i}">+ مفتاح حركة</button></details>
  </div>`).join("");
  const cams=(p.cam.keys||[]).map((k,j)=>`<div class="ds-row">${num(`cam.keys.${j}.t`,"ث",k.t,.1)}${num(`cam.keys.${j}.yaw`,"لف°",k.yaw||0,1)}${num(`cam.keys.${j}.pitch`,"ميل°",k.pitch||0,1)}${num(`cam.keys.${j}.dist`,"بعد",k.dist||500,10)}<button class="ds-btn" data-del-cam="${j}" style="flex:none">✕</button></div>`).join("");

  host.innerHTML=`
  <details open><summary><b>🧍 الشخصية والمظهر</b></summary>
   ${col("char.skin","لون البشرة",p.char.skin)}${col("char.hair","الشعر",p.char.hair)}
   <label class="ds-lab">قصة الشعر</label><select class="ds-in" data-path="char.hairStyle">${opts({short:"قصير",bun:"كعكة",long:"طويل",none:"بدون"},p.char.hairStyle)}</select>
   ${col("char.shirt","القميص",p.char.shirt)}${col("char.pants","البنطلون",p.char.pants)}${col("char.shoes","الجزمة",p.char.shoes)}
   ${row("char.height","الطول",p.char.height,.8,1.2,.01)}${row("char.build","الجسم",p.char.build,.8,1.25,.01)}${row("char.sleeve","طول الكم",p.char.sleeve,0,1,.05)}
   <label class="ds-lab">نوع الجسم</label><select class="ds-in" data-path="char.bodyType">{opts({man:"شاب",woman:"بنت",child:"طفل"},p.char.bodyType)}</select>
   <label class="ds-lab">الهدوم (فوق)</label><select class="ds-in" data-path="char.top">${opts({sweater:"بلوفر",shirt:"قميص بأزرار",jacket:"جاكيت مفتوح",hoodie:"هودي",vest:"بدون أكمام"},p.char.top)}</select>
   <label class="ds-lab">تحت</label><select class="ds-in" data-path="char.bottom">${opts({trousers:"بنطلون",shorts:"شورت",skirt:"جيبة"},p.char.bottom)}</select>
   <label class="ds-lab">على الدماغ</label><select class="ds-in" data-path="char.hat">${opts({none:"بدون",cap:"كاب",beanie:"طاقية"},p.char.hat)}</select>
   <label class="ds-lab">تعبير الوش</label><select class="ds-in" data-path="char.face">${opts({auto:"تلقائي مع الحركة",neutral:"عادي",smile:"مبتسم",laugh:"ضحك",sad:"زعلان",cry:"بكاء",hurt:"متألم",angry:"متضايق",surprise:"مندهش",think:"بيفكر",shy:"مكسوف"},p.char.face)}</select><label class="ds-lab">الشخصية ماسكة إيه</label><select class="ds-in" data-path="char.hold.type">${opts({none:"لا شيء",glass:"كوب مية",cigarette:"سيجارة",vape:"فيب",shisha:"شيشة",phone:"موبايل",food:"أكل"},(p.char.hold&&p.char.hold.type)||"none")}</select>
<label class="ds-lab">أصوات من جهازك (اختياري)</label>
${Object.keys(SFXAR).map(k=>`<div style="display:flex;gap:6px;align-items:center;margin:3px 0">
<span style="flex:0 0 70px;font-size:11px">${SFXAR[k]}</span>
<input type="file" accept="audio/*" style="flex:1;font-size:10px;min-width:0" onchange="RIG2D.pickSfx(this,'${k}')">
<button type="button" onclick="RIG2D.clearSfx('${k}')" title="مسح">✕</button>
<span style="font-size:10px;opacity:.65;max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(p.sfxName&&p.sfxName[k])||""}</span>
</div>`).join("")}
   ${chk("char.glasses","نضارة",p.char.glasses)}${chk("char.beard","دقن",p.char.beard)}
  </details>
  <details><summary><b>🧭 الاتجاه الحر (لف 360°)</b></summary>
   ${chk("dir.auto","الاتجاه جاي من الحركة (المقاطع)",p.dir.auto)}
   ${row("dir.yaw","اتجاه الشخصية°",p.dir.yaw,0,360,1)}
   <p class="ds-note">اقفل الاختيار اللي فوق وحرّك السلايدر: الشخصية بتلف لأي اتجاه — والرسم بيتغيّر مع الدوران (مش صورة مقلوبة).</p>
  </details>
  <details><summary><b>🎬 الحركة (مقاطع)</b></summary>
   ${seq}
   <button class="ds-btn" data-add-seq="1">+ مقطع حركة</button>
  </details>
  <details open><summary><b>🎤 الكلام والفم</b></summary>
   <textarea class="ds-in" rows="3" data-path="say.text">${esc(p.say.text)}</textarea>
   <div class="ds-row">${num("say.t0","بداية الكلام (ث)",p.say.t0,.1)}${num("say.rate","سرعة الكلام",p.say.rate||1,.05)}</div>
   ${chk("say.bubble","فقاعة كلام",p.say.bubble)}${chk("dialog","محادثة بين شخصيتين",p.dialog)}
   <div class="ds-acts"><button class="ds-btn" data-audio="1">🔊 حلّل ملف صوت (دقة أعلى)</button>${typeof ttsOne==="function"?'<button class="ds-btn" data-tts="1">🗣️ ولّد صوت Gemini وزامن الفم</button>':""}</div>
   <p class="ds-note">${p.say.env?"الفم بيتحرك من مظروف الصوت الحقيقي.":"من غير صوت: الفم بيتحرك من فيزيمات النص العربي (تقديري)."}</p>
   <input type="file" accept="audio/*" id="r2audio" style="display:none">
  </details>
  <details><summary><b>🌍 المشهد والملحقات</b></summary>
   <label class="ds-lab">البيئة</label><select class="ds-in" data-path="scene.env">${opts(ENVS,p.scene.env)}</select>
   <label class="ds-lab">الوقت</label><select class="ds-in" data-path="scene.time">${opts({day:"نهار",sunset:"غروب",night:"ليل",dawn:"فجر"},p.scene.time)}</select>
   <label class="ds-lab">الطقس</label><select class="ds-in" data-path="scene.weather">${opts(WEATHERS,p.scene.weather)}</select>
   ${props}
   <button class="ds-btn" data-add-prop="1">+ ملحق للمشهد</button>
  </details>
  <details><summary><b>🎥 الكاميرا</b></summary>
   ${row("cam.yaw","لف الكاميرا°",p.cam.yaw,-180,180,1)}${row("cam.pitch","الميل°",p.cam.pitch,-20,45,1)}
   ${row("cam.dist","البعد",p.cam.dist,150,1600,10)}${row("cam.fov","زاوية العدسة",p.cam.fov,18,80,1)}
   ${chk("cam.follow","الكاميرا تتبع الشخصية",p.cam.follow)}
   <details ${cams?"open":""}><summary>كي فريمز الكاميرا (لفة كاملة)</summary>${cams}<button class="ds-btn" data-add-cam="1">+ كي فريم</button></details>
  </details>
  <details><summary><b>💡 الإضاءة والفيزياء</b></summary>
   ${row("light.azimuth","اتجاه الشمس°",p.light.azimuth,0,360,1)}${row("light.elevation","ارتفاع الشمس°",p.light.elevation,5,85,1)}
   ${row("phys","قوة الفيزياء (شعر وارتخاء)",p.phys,0,1.5,.05)}
  </details>`;
 }
 build();

 const refresh=()=>{build();wire()};
 function wire(){
  host.querySelectorAll("[data-path]").forEach(el=>{
   const h=()=>{
    let v=el.type==="checkbox"?el.checked:(el.type==="number"||el.type==="range")?+el.value:el.value;
    const p=JSON.parse(JSON.stringify(P()));
    setPath(p,el.dataset.path,v);
    const sv=host.querySelector('[data-v="'+el.dataset.path+'"]');
    if(sv)sv.textContent=v;
    ctx.set(p);
   };
   el.oninput=h;el.onchange=h;
  });
  host.querySelectorAll("[data-add-seq]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));const last=p.seq[p.seq.length-1]||{t:0,dur:2};
   p.seq.push({t:+(last.t+last.dur).toFixed(2),dur:2,act:"talk",x0:last.x1==null?last.x0:last.x1,x1:last.x1==null?last.x0:last.x1,yaw0:last.yaw1==null?0:last.yaw1,yaw1:last.yaw1==null?0:last.yaw1});
   ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-del-seq]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));p.seq.splice(+b.dataset.delSeq,1);ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-add-prop]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));
   p.scene.props=p.scene.props||[];
   p.scene.props.push({type:"chair",x:120,z:-40,yaw:0,s:1});
   ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-del-prop]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));p.scene.props.splice(+b.dataset.delProp,1);ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-add-key]").forEach(b=>b.onclick=()=>{
   const i=+b.dataset.addKey;const p=JSON.parse(JSON.stringify(P()));
   const pr=p.scene.props[i];pr.keys=pr.keys||[];
   const last=pr.keys[pr.keys.length-1]||{t:0,x:pr.x||0,z:pr.z||0,yaw:pr.yaw||0};
   pr.keys.push({t:+(last.t+2).toFixed(1),x:last.x,z:last.z,yaw:last.yaw});
   ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-del-key]").forEach(b=>b.onclick=()=>{
   const i=+b.dataset.delKey.split(":")[0],j=+b.dataset.delKey.split(":")[1];
   const p=JSON.parse(JSON.stringify(P()));p.scene.props[i].keys.splice(j,1);ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-add-cam]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));p.cam.keys=p.cam.keys||[];
   const last=p.cam.keys[p.cam.keys.length-1]||{t:0,yaw:0,pitch:8,dist:520};
   p.cam.keys.push({t:+(last.t+3).toFixed(1),yaw:last.yaw,pitch:last.pitch,dist:last.dist});
   ctx.set(p);refresh();
  });
  host.querySelectorAll("[data-del-cam]").forEach(b=>b.onclick=()=>{
   const p=JSON.parse(JSON.stringify(P()));p.cam.keys.splice(+b.dataset.delCam,1);ctx.set(p);refresh();
  });
  const aud=host.querySelector("#r2audio");
  const ab=host.querySelector("[data-audio]");
  if(ab&&aud){
   ab.onclick=()=>aud.click();
   aud.onchange=async()=>{
    const f=aud.files&&aud.files[0];if(!f)return;
    try{
     const abuf=await f.arrayBuffer();
     const AC=window.AudioContext||window.webkitAudioContext;
     const buf=await new AC().decodeAudioData(abuf);
     const env=analyzeBuffer(buf);
     const p=JSON.parse(JSON.stringify(P()));
     p.say.env=env;p.say.t0=0;p.say.rate=1;
     p.dur=Math.max(p.dur||10,buf.duration+1);
     ctx.set(p);
     if(window.STU)STU.dur=p.dur;
     refresh();
     if(typeof toast==="function")toast("اتظبط الفم على الصوت ("+buf.duration.toFixed(1)+" ث)");
    }catch(e){if(typeof alert==="function")alert("مقدرتش أقرأ الملف: "+(e&&e.message||e))}
   };
  }
  const tb=host.querySelector("[data-tts]");
  if(tb&&typeof ttsOne==="function"){
   tb.onclick=async()=>{
    const txt=P().say.text;if(!txt)return;
    const key=localStorage.getItem("montage_gk");
    if(!key){if(typeof alert==="function")alert("حط مفتاح Gemini المحلي الأول (إعدادات التعليق الصوتي)");return}
    const old=tb.textContent;tb.disabled=true;tb.textContent="بيولّد…";
    try{
     const vEl=document.getElementById("ttV"),sEl=document.getElementById("ttS");
     const buf=await ttsOne(txt,vEl?vEl.value:"Kore",sEl?sEl.value.trim():"",key);
     const env=analyzeBuffer(buf);
     const p=JSON.parse(JSON.stringify(P()));
     p.say.env=env;p.say.t0=0;
     p.dur=Math.max(p.dur||10,buf.duration+1);
     ctx.set(p);if(window.STU)STU.dur=p.dur;refresh();
     if(typeof toast==="function")toast("الصوت اتولّد والفم اتزامن");
    }catch(e){if(typeof alert==="function")alert("فشل توليد الصوت: "+(e&&e.message||e));tb.disabled=false;tb.textContent=old}
   };
  }
 }
 wire();
}

STC.reg({id:ID,name:"شخصية بعظام (ريج 2D)",cat:"شخصيات",icon:"🧍",
 desc:"شخصية مرسومة بالكود بعظام و IK وفيزياء، بتلف 360° بحرية، فم بيتحرك مع الكلام العربي، مشهد بملحقات اتجاهها حر وكاميرا مدار",
 help:"حرّك الاتجاه الحر لتدوير الشخصية لأي زاوية. المقاطع بتحدد المشي واللف والتلويح والكلام. الفم من فيزيمات النص العربي أو من مظروف صوت حقيقي (ملف أو Gemini). الملحقات بتتحرك بمفاتيح (اتجاه السير).",
 defaults:()=>JSON.parse(JSON.stringify(DEF())),
 size:p=>({w:(p&&p.w)||1280,h:(p&&p.h)||720}),
 render:render,ui:ui,destroy(){}});
try{window.RIG2D={render:render,buildPose:buildPose,visemeTrack:visemeTrack,analyzeBuffer:analyzeBuffer,footstepTrack:footstepTrack,soundEvents:soundEvents,pickSfx:pickSfx,clearSfx:clearSfx,ambientTrack:ambientTrack,mixPlan:mixPlan,mouthFor:mouthFor,DEF:DEF,PROPS:PROPS,ENVS:ENVS,ACTS:ACTS,resolveSeq:resolveSeq}}catch(e){}
})();
