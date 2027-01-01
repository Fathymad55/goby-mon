/* سحب حرف الكليب بيطوّل/يقصّر الكليب مهما كان نوعه ومهما كان اللي فوق الحرف.
   شارة المؤثرات (fxb) والكانفس كانوا قاعدين فوق المقبض، فالسحب من الحرف كان
   بيحرّك الكليب بدل ما يغيّر مدته. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8985,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8985/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));
await page.evaluate(()=>{
 const cv=document.createElement('canvas');cv.width=64;cv.height=36;
 const sp=[
  {type:'text',track:'text',text:'نص',start:2,dur:4,p:{size:60,col:'#fff',x:.5,y:.5}},
  {type:'shape',track:'shape',kind:'rect',start:6,dur:3,p:{col:'#6c8cff',w:.3,h:.3,x:.5,y:.5}},
  {type:'media',track:'media',el:cv,name:'صورة',start:12,dur:3,p:{fit:'cover',vol:1}},
  {type:'bg',track:'bg',kind:Object.keys(window.BG||{})[0]||'grad',start:18,dur:4,p:{}},
  {type:'audio',track:'audio',name:'صوت',synth:'tone',start:24,dur:3,p:{vol:.5}},
 ];
 window.__ids=sp.map(x=>window.addClip(x,false).id);
 buildTL();req();insp();
});
await s(1200);
const info=await page.evaluate(()=>({
  clips:[...document.querySelectorAll('.clip')].map(el=>{const r=el.getBoundingClientRect();
   const at=(x)=>{const h=document.elementFromPoint(x,r.top+r.height/2);return h?(h.tagName+'.'+(h.className||'')):null};
   return {id:+el.dataset.id,cls:el.className,w:Math.round(r.width),left:Math.round(r.left),right:Math.round(r.right),top:Math.round(r.top),h:Math.round(r.height),
    hitL:at(r.left+4),hitR:at(r.right-4)};})
}));
console.log('   الحرف الأيسر غالبًا فوقه:',JSON.stringify(info.clips.map(c=>c.hitL)));
for(const c of info.clips){
  /* نزحّ التايم لاين لحد ما الكليب يبان كله في الشاشة قبل السحب */
  const g=await page.evaluate((id)=>{
   const sc=document.getElementById('scroll');
   for(let k=0;k<3;k++){const el=document.querySelector('.clip[data-id="'+id+'"]');const r=el.getBoundingClientRect();
    const scR=sc.getBoundingClientRect();
    if(r.left<scR.left+8)sc.scrollLeft-=Math.min(400,(scR.left+8)-r.left);
    else if(r.right>scR.right-8)sc.scrollLeft+=Math.min(400,r.right-(scR.right-8));}
   const el=document.querySelector('.clip[data-id="'+id+'"]');const r=el.getBoundingClientRect();
   return {lx:r.left+4,rx:r.right-4,y:r.top+r.height/2,w:r.width,inView:r.left>4&&r.right<innerWidth-4};
  },c.id);
  if(g.w<40||!g.inView){console.log('   (متخطّي: عرض '+Math.round(g.w)+'px، ظاهر='+g.inView+')');continue}
  const before=await page.evaluate((id)=>{const x=S.clips.find(k=>k.id===id);return {start:+x.start.toFixed(2),dur:+x.dur.toFixed(2)}},c.id);
  await page.mouse.move(g.rx,g.y);await page.mouse.down();await s(60);
  await page.mouse.move(g.rx+70,g.y,{steps:10});await s(150);await page.mouse.up();await s(350);
  const afterR=await page.evaluate((id)=>{const x=S.clips.find(k=>k.id===id);return {start:+x.start.toFixed(2),dur:+x.dur.toFixed(2)}},c.id);
  ok('حرف النهاية بيمدّ الكليب: '+c.cls,afterR.dur>before.dur+0.2&&Math.abs(afterR.start-before.start)<0.02,{before,afterR});
  const before2=afterR;
  if(before2.start<0.05){console.log('   (متخطّي حرف البداية: الكليب على الصفر)');continue}
  await page.mouse.move(g.lx,g.y);await page.mouse.down();await s(60);
  await page.mouse.move(g.lx-50,g.y,{steps:10});await s(150);await page.mouse.up();await s(350);
  const afterL=await page.evaluate((id)=>{const x=S.clips.find(k=>k.id===id);return {start:+x.start.toFixed(2),dur:+x.dur.toFixed(2)}},c.id);
  const endBefore=+(before2.start+before2.dur).toFixed(2),endAfter=+(afterL.start+afterL.dur).toFixed(2);
  ok('حرف البداية بيمدّ الكليب (قص من الأول مش تحريك): '+c.cls,
   afterL.dur>before2.dur+0.2&&Math.abs(endAfter-endBefore)<0.06,{before2,afterL,endBefore,endAfter});
}
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
