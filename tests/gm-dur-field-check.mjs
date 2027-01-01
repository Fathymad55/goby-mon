/* لوحة الخصائص فيها شريط ثابت فوق كل حاجة: البداية والمدة لكل نوع عنصر،
   والمدة تتكتب ثواني أو دقايق:ثواني (1:30) وكمان ÷2 و×2. قبل كده الحقول
   دي كانت مدفونة على عمق ٢٨٦٠px جوه لوحة طولها ١٢٩٣٥px. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8986,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8986/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));

const made=await page.evaluate(()=>{
 const cv=document.createElement('canvas');cv.width=64;cv.height=36;
 const sp={
  text:{type:'text',track:'text',text:'نص',start:0,dur:4,p:{size:60,col:'#fff',x:.5,y:.5}},
  shape:{type:'shape',track:'shape',kind:'rect',start:0,dur:3,p:{col:'#6c8cff',w:.3,h:.3,x:.5,y:.5}},
  media:{type:'media',track:'media',el:cv,name:'صورة',start:0,dur:3,p:{fit:'cover',vol:1}},
  audio:{type:'audio',track:'audio',name:'صوت',synth:'tone',start:0,dur:3,p:{vol:.5}},
  bg:{type:'bg',track:'bg',kind:Object.keys(window.BG||{})[0]||'grad',start:0,dur:4,p:{}},
  fx:{type:'fx',track:'fx',kind:Object.keys(window.OVER||{})[0]||'grain',start:0,dur:3,p:{}},
 };
 const ids={};for(const k in sp)ids[k]=window.addClip(sp[k],false).id;
 buildTL();req();insp();return ids;
});
await s(900);

const card=async(id)=>{
 return await page.evaluate(async(id)=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  S.sel=id;S.msel=[id];buildTL();insp();await s(450);
  /* الشريط في شريط أدوات التايم لاين، مش جوّه لوحة الخصائص: اللوحة بتتبدّل بين
     موديولات (لوحة النص بتركب فوقها بـposition:fixed وبتغطيها كلها). */
  const c=document.getElementById('tlBasicBar');
  if(!c)return {err:'no #tlBasicBar'};
  const cr=c.getBoundingClientRect();
  const mid=document.elementFromPoint(cr.left+cr.width/2,cr.top+cr.height/2);
  const ir=document.getElementById('insp').getBoundingClientRect();
  return {visible:getComputedStyle(c).display!=='none'&&cr.height>4,
   inside:cr.top>=0&&cr.bottom<=innerHeight,
   first:!!(mid&&c.contains(mid)),
   y:Math.round(cr.top),panelH:Math.round(ir.height),
   dur:c.querySelector('#tlbDur')?c.querySelector('#tlbDur').value:null,
   ms:c.querySelector('#tlbMS')?c.querySelector('#tlbMS').value:null,
   start:c.querySelector('#tlbStart')?c.querySelector('#tlbStart').value:null};
 },id);
};
for(const k of ['text','shape','media','audio','bg','fx']){
  const c=await card(made[k]);
  ok('شريط العنصر ظاهر وبيتضغط عليه: '+k,c.visible&&c.inside&&c.first,c);
}

/* المدة بالدقايق والثواني */
const setMs=await page.evaluate(async(id)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 S.sel=id;S.msel=[id];buildTL();insp();await s(400);
 const m=document.querySelector('#tlbMS');if(!m)return {err:'no field'};
 m.value='1:30';m.dispatchEvent(new Event('change',{bubbles:true}));await s(500);
 const c=S.clips.find(x=>x.id===id);
 const el=document.querySelector('.clip[data-id="'+id+'"]');
 return {dur:+c.dur.toFixed(2),clipWidth:el?Math.round(el.getBoundingClientRect().width):null,field:document.querySelector('#tlbMS')?document.querySelector('#tlbMS').value:null};
},made.text);
ok('كتابة 1:30 في المدة بتحوّلها ٩٠ ثانية',Math.abs(setMs.dur-90)<0.01,setMs);

const setSec=await page.evaluate(async(id)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const d=document.querySelector('#tlbDur');if(!d)return {err:'no field'};
 d.value='7';d.dispatchEvent(new Event('change',{bubbles:true}));await s(500);
 const c=S.clips.find(x=>x.id===id);
 return {dur:+c.dur.toFixed(2),ms:document.querySelector('#tlbMS')?document.querySelector('#tlbMS').value:null};
},made.text);
ok('كتابة 7 في خانة الثواني بتخلي المدة ٧',Math.abs(setSec.dur-7)<0.01,setSec);
ok('الخانتين متزامنين (7 = 0:07)',setSec.ms==='0:07',setSec);

const dbl=await page.evaluate(async(id)=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const btn=document.querySelector('#tlbDbl');if(!btn)return {err:'no button'};
 btn.click();await s(500);
 const c=S.clips.find(x=>x.id===id);return {dur:+c.dur.toFixed(2)};
},made.text);
ok('زر ×2 بيضاعف المدة',Math.abs(dbl.dur-14)<0.01,dbl);

ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
