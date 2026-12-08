(function(){
  const R=window.REF;
  function drawPolys(g,polys,fill,S,ox,oy){
    if(!polys||!polys.length) return;
    g.beginPath();
    for(const p of polys){
      g.moveTo(ox+p[0][0]*S, oy+p[0][1]*S);
      for(let i=1;i<p.length;i++) g.lineTo(ox+p[i][0]*S, oy+p[i][1]*S);
      g.closePath();
    }
    g.fillStyle=fill; g.fill('evenodd');
  }
  window.REFDRAW=function(g,opt){
    opt=opt||{};
    const S=opt.scale||0.85, ox=opt.x||0, oy=opt.y||0, P=R.plate;
    drawPolys(g,R.blue ,opt.top ||'#7088b0',S,ox,oy);
    drawPolys(g,R.white,'#f8f8f8',S,ox,oy);
    drawPolys(g,R.hair ,opt.hair||'#33261a',S,ox,oy);
    drawPolys(g,R.ink  ,'#0d0b0a',S,ox,oy);
    g.save();
    g.beginPath(); g.ellipse(ox+P.cx*S,oy+P.cy*S,P.rx*S,P.ry*S,0,0,Math.PI*2);
    g.fillStyle='#f7f3ea'; g.fill(); g.lineWidth=2*S; g.strokeStyle='#cdc5b8'; g.stroke();
    g.restore();
    if(opt.food&&opt.food.complete&&opt.food.naturalWidth){
      g.save();
      g.beginPath(); g.ellipse(ox+P.cx*S,oy+P.cy*S,P.rx*S*0.965,P.ry*S*0.95,0,0,Math.PI*2); g.clip();
      g.drawImage(opt.food, ox+(P.cx-P.rx*0.96)*S, oy+(P.cy-P.ry*0.94)*S, P.rx*1.92*S, P.ry*1.88*S);
      g.restore();
    }
    drawPolys(g,R.handWhite,'#f8f8f8',S,ox,oy);
    drawPolys(g,R.handDark ,'#0d0b0a',S,ox,oy);
    return {scale:S,x:ox,y:oy};
  };
})();
