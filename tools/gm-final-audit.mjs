/* مراجعة نهائية لكل تاب: كنترولات موجودة ومربوطة (addEventListener كمان)، نص متقص
   (غير ellipsis) أو خارج الصندوق عند أضيق عرض، وتراكب، وتجميع الأسماء للمراجعة. */
import path from 'path'; import http from 'http'; import fs from 'fs';
import { sendFile } from './serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const OUT='/tmp/gm-final'; fs.mkdirSync(OUT,{recursive:true});
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8994,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,180)));
await page.evaluateOnNewDocument(()=>{
 const AE=EventTarget.prototype.addEventListener;
 const KEYS={click:1,input:1,change:1,pointerdown:1,dragstart:1,keydown:1,submit:1};
 EventTarget.prototype.addEventListener=function(t,f,o){
  try{if(KEYS[t]&&this&&this.nodeType===1){this.__L=(this.__L||0)+1}}catch(e){}
  return AE.apply(this,arguments)};
});
await page.goto('http://127.0.0.1:8994/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,2600));
const tabs=await page.evaluate(()=>[...document.querySelectorAll('#tabs [data-t]')].map(b=>[b.dataset.t,b.textContent.trim()]));
const audit=async(t,width)=>await page.evaluate(async(t,width)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const btn=[...document.querySelectorAll('#tabs [data-t]')].find(b=>b.dataset.t===t);
 if(!btn)return {err:'no tab'};
 btn.click();await s(950);
 const grid=document.getElementById('grid');
 grid.style.width=width?width+'px':'';grid.style.maxWidth=width?width+'px':'';
 await s(220);
 const gr=grid.getBoundingClientRect();
 const tiles=[...grid.querySelectorAll('.it')].filter(d=>{const r=d.getBoundingClientRect();return r.width>2&&r.height>2});
 const res={tab:t,width:width||'def',gridW:Math.round(gr.width),tiles:tiles.length,
  dead:[],hardClip:[],outBox:[],ellipsis:0,overlap:0,labels:[],ctrls:0,deadCtrls:[]};
 for(const d of tiles){
  const wired=!!(d.onclick||d.ondragstart||d.__L||d.querySelector('button,input,select,a[href],[onclick]'));
  const lbl=(d.dataset.key||d.textContent||'').trim().replace(/\s+/g,' ');
  if(lbl)res.labels.push(lbl);
  if(!wired)res.dead.push(lbl.slice(0,40));
 }
 for(const n of grid.querySelectorAll('*')){
  const cs=getComputedStyle(n);if(cs.display==='none')continue;
  if(n.closest('select')||n.ownerSVGElement||n.children.length)continue;
  const tx=(n.textContent||'').trim();if(!tx)continue;
  const r=n.getBoundingClientRect();if(r.width<1||r.height<1)continue;
  if(!n.offsetParent&&cs.position!=='fixed')continue;
  if(cs.textOverflow==='ellipsis'&&cs.overflow!=='visible'){if(n.scrollWidth>n.clientWidth+1)res.ellipsis++;continue}
  if(n.scrollWidth>n.clientWidth+1)res.hardClip.push({t:tx.slice(0,26),sw:n.scrollWidth,cw:n.clientWidth,
    w:(()=>{let p=n,o=[];for(let i=0;i<2&&p&&p!==grid;i++,p=p.parentElement)o.push(p.tagName+(p.id?'#'+p.id:'')+(p.className&&p.className.toString()?'.'+p.className.toString().split(' ')[0]:''));return o.join('<')})()});
  if(r.left<gr.left-0.5||r.right>gr.right+0.5)res.outBox.push({t:tx.slice(0,26),L:Math.round(r.left-gr.left),R:Math.round(gr.right-r.right)});
 }
 const rects=tiles.map(d=>d.getBoundingClientRect());
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b2=rects[j];
  if(a.left<b2.right-1&&b2.left<a.right-1&&a.top<b2.bottom-1&&b2.top<a.bottom-1)res.overlap++}
 const ctrls=[...grid.querySelectorAll('button,input,select,textarea')].filter(n=>{const r=n.getBoundingClientRect();return r.width>2&&r.height>2&&getComputedStyle(n).display!=='none'});
 res.ctrls=ctrls.length;
 for(const n of ctrls){
  if(n.tagName!=='BUTTON')continue;
  const ok=!!(n.onclick||n.__L||n.closest('a[href]')||n.type==='submit'||n.closest('label'));
  if(!ok)res.deadCtrls.push((n.textContent||n.id||'?').trim().slice(0,26));
 }
 return res;
},t,width);
const out=[];
for(const [t,l] of tabs){
 const a=await audit(t,null);a.name=l;out.push(a);
 const n=await audit(t,200);out.push(n);
 const S=(k)=>a[k].length+n[k].length;
 console.log([t,l,'tiles='+a.tiles,'dead='+S('dead'),'hardClip='+S('hardClip'),'outBox='+S('outBox'),'ell='+(a.ellipsis+n.ellipsis),'ovl='+(a.overlap+n.overlap),'deadCtrl='+S('deadCtrls'),'ctrls='+a.ctrls].join(' | '));
}
fs.writeFileSync(OUT+'/audit2.json',JSON.stringify({tabs:out,errs},null,1));
console.log('ERR',JSON.stringify(errs.slice(0,3)));
await b.close();srv.close();
