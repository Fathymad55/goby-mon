/* st-vect2d.js - flat vector cast renderer.
   One source of truth: a character parameter object. This file is the flat-vector
   renderer; a capsule renderer reads the same parameters (see st-rig2d.js for the
   turning body). Design space: character height = 1000 units, y grows downward. */
const VEC=(function(){
  const OUT=4.2;               // outline width: his line is thin, ~1.2% of head width
  const INK="#12100f";
  function deep(a,b){const o={};for(const k in a)o[k]=a[k];for(const k in b)o[k]=b[k];return o}

  /* ---- defaults: proportions that produce the reference look (head = 30% of height) ---- */
  const BASE={
    id:"base", name:"", sex:"f",
    H:1000,
    headR:162,                 // face radius, measured: his face is 390 px wide
    headSquash:1.40,           // his head is a tall oval: 545 px tall over 390 wide
    jaw:1.0,                   // 1 = reference width, >1 wider jaw
    neckW:83, neckL:58,
    shoulderW:237,             // half width at the shoulder line: his top is 570 px across
    chestW:230, waistW:150, hipW:175,
    torsoTop:292, hipY:620,    // where the shoulders and hips sit
    upperArm:120, foreArm:175, armW:46,
    thigh:200, shin:170, legW:62, footW:70, footL:26,
    handR:38,
    eyeR:40, eyeDX:79, eyeDY:-14, browDY:-112, noseDY:25, mouthDY:76,
    skinTone:"#ffffff", handTone:"#ffffff", top:"#5b86c4", bottom:"#f0e6d2", shoes:"#efe9dd",
    hair:"#2e2622", hairStyle:"ponytail", topStyle:"tee", bottomStyle:"trousers",
    prop:null
  };
  const SEX={
    f:{jaw:1.0, shoulderW:154, chestW:230, waistW:150, hipW:175, armW:46, legW:62},
    m:{jaw:1.08, shoulderW:172, chestW:168, waistW:112, hipW:110, armW:52, legW:68},
    k:{jaw:1.02, shoulderW:190, chestW:178, waistW:150, hipW:168, armW:50, legW:68,
       headR:172, torsoTop:352, hipY:548, upperArm:110, foreArm:104, thigh:196, shin:170}
  };
  function make(p){
    let q=deep(BASE,p||{});
    if(p&&p.sex&&SEX[p.sex])q=deep(q,SEX[p.sex]);
    return q;
  }

  function plateGeom(q){
    const rx=q.headR*2.10, ry=rx*0.30;   // plate 2.1 head widths, measured off his frame
    const cx=0, cy=q.hipY-q.thigh*0.04;
    return {cx,cy,rx,ry,
            rimL:{x:cx-rx*0.76,y:cy+ry*0.10}, rimR:{x:cx+rx*0.76,y:cy+ry*0.10}};
  }
  /* ---- skeleton: every joint in design space, so limbs bend where they should ---- */
  function skeleton(q,pose){
    pose=pose||{};
    const ax=pose.arm||0, ay=pose.armY||0, ex=pose.elbow||0, ey=pose.elbowY||0;
    const lx=pose.leg||0, ly=pose.legY||0, kx=pose.knee||0, ky=pose.kneeY||0;
    const lean=pose.lean||0, turn=pose.turn||0;
    const headC={x:0,y:q.headR+6+lean*0.5};
    const neck={x:0,y:q.torsoTop-q.neckL*0.5+lean};
    const shL={x:-q.shoulderW*Math.cos(turn*0.5),y:q.torsoTop+lean};
    const shR={x: q.shoulderW*Math.cos(turn*0.5),y:q.torsoTop+lean};
    const hipC={x:0,y:q.hipY+lean*1.2};
    const hipL={x:-q.hipW*0.55,y:q.hipY+lean*1.2};
    const hipR={x: q.hipW*0.55,y:q.hipY+lean*1.2};
    function ik2(root,target,l1,l2,pole){
      const dx=target.x-root.x, dy=target.y-root.y;
      const d=Math.max(1e-3,Math.min(Math.hypot(dx,dy),l1+l2-0.5));
      const a=(l1*l1-l2*l2+d*d)/(2*d);
      const h=Math.sqrt(Math.max(0,l1*l1-a*a));
      const ux=dx/(Math.hypot(dx,dy)||1), uy=dy/(Math.hypot(dx,dy)||1);
      return {x:root.x+ux*a-uy*h*pole, y:root.y+uy*a+ux*h*pole};
    }
    function chain(root,a1,a2,l1,l2,side){
      const e={x:root.x+Math.sin(a1)*l1*side,y:root.y+Math.cos(a1)*l1};
      const w={x:e.x+Math.sin(a2)*l2*side,y:e.y+Math.cos(a2)*l2};
      return {end:e,tip:w};
    }
    let aL,aR;
    if(pose.hold){
      const P=plateGeom(q);
      const tL={x:P.rimL.x,y:P.rimL.y}, tR={x:P.rimR.x,y:P.rimR.y};
      aL={end:ik2(shL,tL,q.upperArm,q.foreArm, 1),tip:tL};
      aR={end:ik2(shR,tR,q.upperArm,q.foreArm,-1),tip:tR};
    }else{
      aL=chain(shL, ax, ax+ex, q.upperArm, q.foreArm,-1);
      aR=chain(shR,-ax,-ax-ex, q.upperArm, q.foreArm, 1);
    }
    const lL=chain(hipL, lx, lx+kx, q.thigh, q.shin,-1);
    const lR=chain(hipR,-lx,-lx-kx, q.thigh, q.shin, 1);
    return {headC,neck,shL,shR,hipC,hipL,hipR,
            elbowL:aL.end,wristL:aL.tip,elbowR:aR.end,wristR:aR.tip,
            kneeL:lL.end,ankleL:lL.tip,kneeR:lR.end,ankleR:lR.tip};
  }

  /* ---- path helpers ---- */
  function strokePath(g,lw){g.lineWidth=lw||OUT;g.strokeStyle=INK;g.lineJoin="round";g.lineCap="round";g.stroke()}
  function fillStroke(g,fill,lw){g.fillStyle=fill;g.fill();strokePath(g,lw)}
  function capsule(g,a,b,ra,rb){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
    const nx=-uy,ny=ux;
    g.beginPath();
    g.moveTo(a.x+nx*ra,a.y+ny*ra);
    g.lineTo(b.x+nx*rb,b.y+ny*rb);
    g.arc(b.x,b.y,rb,Math.atan2(ny,nx),Math.atan2(-ny,-nx),false);
    g.lineTo(a.x-nx*ra,a.y-ny*ra);
    g.arc(a.x,a.y,ra,Math.atan2(-ny,-nx),Math.atan2(ny,nx),false);
    g.closePath();
  }
  function circle(g,x,y,r){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.closePath()}
  function ellipse(g,x,y,rx,ry,rot){g.beginPath();g.ellipse(x,y,rx,ry,rot||0,0,Math.PI*2);g.closePath()}

  /* ---- layers ---- */
  function hairBack(g,q,s){
    const c=s.headC,r=q.headR,ry=r*q.headSquash;
    if(q.hairStyle==="ponytail"){
      g.beginPath();
      g.moveTo(c.x-r*0.92,c.y-ry*0.35);
      g.bezierCurveTo(c.x-r*1.9,c.y+ry*0.15,c.x-r*1.75,c.y+ry*1.5,c.x-r*1.0,c.y+ry*1.95);
      g.bezierCurveTo(c.x-r*0.55,c.y+ry*1.2,c.x-r*0.6,c.y+ry*0.5,c.x-r*0.5,c.y-ry*0.1);
      g.closePath(); fillStroke(g,q.hair);
    }
    if(q.hairStyle==="long"){
      g.beginPath();
      g.moveTo(c.x-r,c.y-ry*0.2);
      g.bezierCurveTo(c.x-r*1.35,c.y+ry*0.9,c.x-r*1.2,c.y+ry*1.7,c.x-r*0.85,c.y+ry*2.1);
      g.lineTo(c.x+r*0.85,c.y+ry*2.1);
      g.bezierCurveTo(c.x+r*1.2,c.y+ry*1.7,c.x+r*1.35,c.y+ry*0.9,c.x+r,c.y-ry*0.2);
      g.closePath(); fillStroke(g,q.hair);
    }
  }
  function hairFront(g,q,s){
    const c=s.headC,r=q.headR,ry=r*q.headSquash;
    g.beginPath();
    if(q.hairStyle==="bald"){
      g.moveTo(c.x-r*0.98,c.y-ry*0.1);
      g.bezierCurveTo(c.x-r*0.8,c.y-ry*0.62,c.x+r*0.8,c.y-ry*0.62,c.x+r*0.98,c.y-ry*0.1);
      g.bezierCurveTo(c.x+r*0.55,c.y-ry*0.34,c.x-r*0.55,c.y-ry*0.34,c.x-r*0.98,c.y-ry*0.1);
      g.closePath(); fillStroke(g,q.hair);
    }else if(q.hairStyle==="hijab"){
      g.moveTo(c.x-r*1.06,c.y+ry*0.15);
      g.bezierCurveTo(c.x-r*1.12,c.y-ry*1.12,c.x+r*1.12,c.y-ry*1.12,c.x+r*1.06,c.y+ry*0.15);
      g.bezierCurveTo(c.x+r*1.0,c.y+ry*1.1,c.x+r*0.55,c.y+ry*1.35,c.x+r*0.2,c.y+ry*1.32);
      g.lineTo(c.x-r*0.2,c.y+ry*1.32);
      g.bezierCurveTo(c.x-r*0.55,c.y+ry*1.35,c.x-r*1.0,c.y+ry*1.1,c.x-r*1.06,c.y+ry*0.15);
      g.closePath(); fillStroke(g,q.hair);
    }else{
      // crown: outer edge is the head circle itself, so there is no gap
      g.beginPath();
      // follow the head ellipse, not a circle: his head is a tall oval
      g.ellipse(c.x,c.y,r*1.0,ry*1.0,0,Math.PI,Math.PI*2,false);
      // his hairline is high: a big white forehead, hair dipping only at the temples
      g.quadraticCurveTo(c.x+r*0.62,c.y-ry*0.60,c.x+r*0.26,c.y-ry*0.84);
      g.quadraticCurveTo(c.x+r*0.02,c.y-ry*0.99,c.x-r*0.26,c.y-ry*0.86);
      g.quadraticCurveTo(c.x-r*0.60,c.y-ry*0.70,c.x-r*0.86,c.y-ry*0.46);
      g.quadraticCurveTo(c.x-r*0.96,c.y-ry*0.34,c.x-r*1.0,c.y-ry*0.22);
      g.closePath(); fillStroke(g,q.hair);
      if(q.hairStyle==="short"||q.hairStyle==="beard"){
        for(const sx of [-1,1]){
          g.beginPath();
          g.moveTo(c.x+sx*r*0.94,c.y-ry*0.1);
          g.lineTo(c.x+sx*r*0.94,c.y+ry*0.35);
          g.lineTo(c.x+sx*r*0.78,c.y+ry*0.35);
          g.lineTo(c.x+sx*r*0.78,c.y-ry*0.1);
          g.closePath(); fillStroke(g,q.hair);
        }
      }
    }
  }
  function grouped(g,colour,parts,lw){
    for(const f of parts){ g.save(); f(g,true,lw||OUT); g.restore(); }
    for(const f of parts){ g.save(); f(g,false,lw||OUT); g.restore(); }
  }
  function torsoPath(q,s,colour){ return function(g,strokeOnly,lw){
    const L=s.shL,R=s.shR, wy=q.hipY-q.thigh*0.26;
    g.beginPath();
    g.moveTo(L.x,L.y);
    g.lineTo(-q.shoulderW*1.01,q.torsoTop+(q.hipY-q.torsoTop)*0.30);
    g.lineTo(-q.waistW*0.94,wy);
    g.lineTo(-q.hipW*0.94,q.hipY+8);
    g.lineTo(q.hipW*0.94,q.hipY+8);
    g.lineTo(q.waistW*0.94,wy);
    g.lineTo(q.shoulderW*1.01,q.torsoTop+(q.hipY-q.torsoTop)*0.30);
    g.lineTo(R.x,R.y);
    g.quadraticCurveTo(0,R.y+q.neckL*0.10,L.x,L.y);
    g.closePath();
    if(strokeOnly){ g.lineWidth=lw*2; g.strokeStyle=INK; g.lineJoin="round"; g.lineCap="round"; g.stroke(); }
    else { g.fillStyle=colour; g.fill(); g.lineWidth=lw*2; g.strokeStyle=colour; g.lineJoin="round"; g.lineCap="round"; g.stroke(); }
  }};
  /* a limb segment as one thick round-capped line: ink pass is the same line fattened,
     fill pass is the line at its own width, so the joint between two segments merges
     with a single continuous outline and no ring. */
  function segPart(a,b,r,colour){ return function(g,strokeOnly,lw){
    g.beginPath(); g.moveTo(a.x,a.y); g.lineTo(b.x,b.y);
    g.lineCap="round"; g.lineJoin="round";
    if(strokeOnly){ g.lineWidth=2*r+2*lw; g.strokeStyle=INK; g.stroke(); }
    else { g.lineWidth=2*r; g.strokeStyle=colour; g.stroke(); }
  }}

  function topGroup(g,q,s){
    grouped(g,q.top,[torsoPath(q,s,q.top),
      segPart(s.shL,s.elbowL,q.armW/2,q.top), segPart(s.elbowL,s.wristL,q.armW/2*0.94,q.top),
      segPart(s.shR,s.elbowR,q.armW/2,q.top), segPart(s.elbowR,s.wristR,q.armW/2*0.94,q.top),
      discPart(s.shL,q.armW*0.62,q.top), discPart(s.shR,q.armW*0.62,q.top)],OUT);
  }
  function armGroup(g,q,s){
    grouped(g,q.top,[segPart(s.shL,s.elbowL,q.armW/2,q.top),
                     segPart(s.elbowL,s.wristL,q.armW/2*0.94,q.top),
                     segPart(s.shR,s.elbowR,q.armW/2,q.top),
                     segPart(s.elbowR,s.wristR,q.armW/2*0.94,q.top)],OUT);
  }
  function discPart(c,r,colour){ return function(g,strokeOnly,lw){
    g.beginPath(); g.arc(c.x,c.y,r,0,Math.PI*2);
    if(strokeOnly){ g.lineWidth=lw*2; g.strokeStyle=INK; g.stroke(); }
    else { g.fillStyle=colour; g.fill(); }
  }}
  function legs(g,q,s){
    const parts=[];
    for(const [hip,knee,ankle] of [[s.hipL,s.kneeL,s.ankleL],[s.hipR,s.kneeR,s.ankleR]]){
      parts.push(segPart(hip,knee,q.legW/2,q.bottom));
      parts.push(segPart(knee,ankle,q.legW/2*0.9,q.bottom));
    }
    grouped(g,q.bottom,parts,OUT);
    for(const [knee,ankle] of [[s.kneeL,s.ankleL],[s.kneeR,s.ankleR]]){
      g.beginPath();
      g.moveTo(ankle.x-q.legW*0.50,ankle.y-q.footL*0.2);
      g.lineTo(ankle.x+q.legW*0.50,ankle.y-q.footL*0.2);
      g.lineTo(ankle.x+q.legW*0.60,ankle.y+q.footL);
      g.lineTo(ankle.x-q.legW*0.60,ankle.y+q.footL);
      g.closePath(); fillStroke(g,q.shoes);
    }
  }
  /* the prop defines the grip: plate width comes from the shoulders, hands go on the rim */
  function prop(g,q,s){
    if(!q.prop) return null;
    if(q.prop.type==="photo"){
      const P=plateGeom(q,s);
      // ceramic plate under the photo, so the rim reads as a plate and not a wire hoop
      ellipse(g,P.cx,P.cy+P.ry*0.07,P.rx*1.005,P.ry*1.02); g.fillStyle="rgba(55,45,38,0.15)"; g.fill();
      ellipse(g,P.cx,P.cy,P.rx,P.ry); g.fillStyle="#f7f2e8"; g.fill();
      g.lineWidth=2.5; g.strokeStyle="#d9d1c5"; g.stroke();
      if(q.prop.img&&q.prop.img.complete&&q.prop.img.naturalWidth){
        g.save();
        ellipse(g,P.cx,P.cy,P.rx*0.86,P.ry*0.82); g.clip();
        g.drawImage(q.prop.img,P.cx-P.rx*0.86,P.cy-P.ry*0.82,P.rx*1.72,P.ry*1.64);
        g.restore();
      } else { ellipse(g,P.cx,P.cy,P.rx,P.ry); g.fillStyle="#e9dcc6"; g.fill(); }
      ellipse(g,P.cx,P.cy,P.rx,P.ry); g.lineWidth=3; g.strokeStyle="#d8d0c4"; g.stroke();
      return P;
    }
    if(q.prop.type==="plate"){
      const P=plateGeom(q);
      ellipse(g,P.cx,P.cy,P.rx,P.ry); fillStroke(g,"#e9dcc6");
      ellipse(g,P.cx,P.cy-P.ry*0.05,P.rx*0.84,P.ry*0.76); g.fillStyle="#f4ecdd"; g.fill();
      const n=q.prop.items||5;
      for(let i=0;i<n;i++){
        const t=(i/(n-1)-0.5)*1.5;
        const bw=P.rx*0.21, bh=P.ry*0.62;
        const bx=P.cx+t*P.rx*0.44, by=P.cy-P.ry*0.30-Math.abs(t)*8;
        g.beginPath();
        if(g.roundRect) g.roundRect(bx-bw/2,by-bh/2,bw,bh,bw*0.22); else g.rect(bx-bw/2,by-bh/2,bw,bh);
        g.fillStyle="#3f2517"; g.fill(); g.lineWidth=5; g.strokeStyle=INK; g.stroke();
      }
      return P;
    }
    return null;
  }
  function hands(g,q,s,P){
    const pts=[s.wristL,s.wristR];
    const R=q.handR, lw=OUT;
    pts.forEach((p,i)=>{
      const inward=(i===0? 1:-1);
      // his hand: a white mitten, thumb up, two crease lines. No separated fingers.
      g.beginPath(); g.ellipse(p.x,p.y,R*0.95,R*1.08,0,0,Math.PI*2);
      fillStroke(g,q.handTone,lw);
      // thumb: short capsule, up and slightly in
      g.beginPath();
      g.moveTo(p.x-inward*R*0.30,p.y-R*0.24);
      g.lineTo(p.x-inward*R*0.22,p.y-R*0.92);
      g.lineWidth=2*R*0.30+2*lw; g.strokeStyle=q.ink; g.lineCap="round"; g.stroke();
      g.lineWidth=2*R*0.30; g.strokeStyle=q.handTone; g.stroke();
      // two short creases near the inner edge, where the fingers fold
      g.strokeStyle=q.ink; g.lineWidth=lw*0.8;
      for(let k=0;k<2;k++){
        const cy=p.y+R*(0.02+k*0.40);
        g.beginPath();
        g.moveTo(p.x+inward*R*0.05,cy+R*0.10);
        g.quadraticCurveTo(p.x+inward*R*0.40,cy+R*0.04,p.x+inward*R*0.66,cy-R*0.10);
        g.stroke();
      }
    });
  }
  function head(g,q,s){
    const c=s.headC;
    // neck
    g.beginPath();
    g.rect(c.x-q.neckW/2,c.y+q.headR*q.headSquash-10,q.neckW,q.neckL+22);
    fillStroke(g,q.handTone);
    ellipse(g,c.x,c.y,q.headR*q.jaw,q.headR*q.headSquash);
    fillStroke(g,q.skinTone);
  }
  function face(g,q,s,expr){
    const c=s.headC,r=q.headR;
    expr=expr||"smile";
    const ink=INK;
    g.fillStyle=ink; g.strokeStyle=ink; g.lineCap="round"; g.lineJoin="round";
    // eyes
    for(const sx of [-1,1]){
      const ex=c.x+sx*q.eyeDX, ey=c.y+q.eyeDY, erx=q.eyeR*1.14, ery=q.eyeR*1.34;
      // his eye: big white oval with a black pupil, not a solid dot
      ellipse(g,ex,ey,erx,ery); fillStroke(g,"#ffffff",4.6);
      circle(g,ex+sx*1.0,ey+q.eyeR*0.06,q.eyeR*0.66); g.fillStyle=ink; g.fill();
      // lashes, sitting on the oval's upper edge
      for(let i=0;i<3;i++){
        const a=-1.42+i*0.40;
        g.lineWidth=6;
        g.beginPath();
        g.moveTo(ex+Math.cos(a)*erx*sx*0.98,ey+Math.sin(a)*ery*0.98);
        g.lineTo(ex+Math.cos(a)*erx*sx*1.34,ey+Math.sin(a)*ery*1.34);
        g.stroke();
      }
      // brow
      g.lineWidth=10; g.lineCap="round";
      g.beginPath();
      g.moveTo(c.x+sx*(q.eyeDX-q.eyeR*0.95),c.y+q.browDY+6);
      g.quadraticCurveTo(c.x+sx*q.eyeDX,c.y+q.browDY-14,c.x+sx*(q.eyeDX+q.eyeR*0.90),c.y+q.browDY+4);
      g.stroke();
    }
    // nose
    g.lineWidth=6;
    g.beginPath();
    g.moveTo(c.x+3,c.y+q.noseDY-10);
    g.quadraticCurveTo(c.x+10,c.y+q.noseDY+6,c.x-2,c.y+q.noseDY+7);
    g.stroke();
    // mouth
    g.lineWidth=6;
    const my=c.y+q.mouthDY;
    if(expr==="smile"||expr==="happy"){
      g.beginPath();
      g.moveTo(c.x-60,my-6);
      g.quadraticCurveTo(c.x,my+ (expr==="happy"?40:32),c.x+60,my-6);
      g.stroke();
    }else if(expr==="neutral"){
      g.beginPath(); g.moveTo(c.x-30,my+6); g.quadraticCurveTo(c.x,my+2,c.x+30,my+6); g.stroke();
    }else if(expr==="open"||expr==="talk"){
      ellipse(g,c.x,my+10,26,20); g.fillStyle=ink; g.fill();
    }else if(expr==="sad"){
      g.beginPath(); g.moveTo(c.x-32,my+16); g.quadraticCurveTo(c.x,my-8,c.x+32,my+16); g.stroke();
    }
  }
  function draw(g,q,pose,expr,scale){
    const s=skeleton(q,pose);
    g.save();
    if(scale) g.scale(scale,scale);
    hairBack(g,q,s);
    legs(g,q,s);
    topGroup(g,q,s);
    head(g,q,s);
    hairFront(g,q,s);
    face(g,q,s,expr);
    const P=prop(g,q,s);
    hands(g,q,s,P);
    g.restore();
    return s;
  }
  /* arms forward, both hands in front: the reference pose for holding a prop */
  const HOLD={hold:true,leg:0.05,knee:0.0};
  const STAND={arm:0.06,elbow:0.02,leg:0.04,knee:0.02};
  return {make,BASE,SEX,skeleton,draw,HOLD,STAND,OUT,INK};
})();
if(typeof module!=="undefined") module.exports=VEC;
