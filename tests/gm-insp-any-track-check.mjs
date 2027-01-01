/* أي عنصر على أي مسار بيعرض إعداداته: العنصر اللي بيتحط على مسار مش بتاعه
   (نص على مسار مؤثرات، صوت على مسار فيديو، شكل على مسار صوت) بيلاقي شريط
   إعداده فوق اللوحة باسمه ونوعه والمسار اللي هو عليه والقيم الصح. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8987,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8987/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));
const made=await page.evaluate(()=>{
 const cv=document.createElement('canvas');cv.width=64;cv.height=36;
 const sp=[
  {type:'text',track:1,text:'نص على مسار المؤثرات',start:1,dur:5,p:{size:60,col:'#fff',x:.5,y:.5}},
  {type:'audio',track:4,name:'صوت على مسار الفيديو',synth:'tone',start:2,dur:6,p:{vol:.5}},
  {type:'shape',track:6,kind:'rect',start:3,dur:2.5,p:{col:'#6c8cff',w:.3,h:.3,x:.5,y:.5}},
  {type:'media',track:1,el:cv,name:'صورة على مسار المؤثرات',start:7,dur:4,p:{fit:'cover',vol:1}},
 ];
 return sp.map(x=>{const c=window.addClip(x,false);return {id:c.id,track:c.track,type:c.type}});
});
await s(900);
for(const m of made){
  const st=await page.evaluate(async(m)=>{
   const s=ms=>new Promise(r=>setTimeout(r,ms));
   S.sel=m.id;S.msel=[m.id];buildTL();insp();await s(450);
   const c=document.getElementById('tlBasicBar');
   const clip=S.clips.find(x=>x.id===m.id);
   const track=(S.tracks.find(t=>t.id===clip.track)||{}).n||'';
   if(!c)return {err:'no #tlBasicBar',clip:{type:clip.type,track:clip.track}};
   const cr=c.getBoundingClientRect();
   const mid=document.elementFromPoint(cr.left+cr.width/2,cr.top+cr.height/2);
   return {shown:getComputedStyle(c).display!=='none'&&!!(mid&&c.contains(mid)),
    head:c.querySelector('#tlbName')?c.querySelector('#tlbName').textContent.trim():'',
    dur:c.querySelector('#tlbDur')?+c.querySelector('#tlbDur').value:null,
    start:c.querySelector('#tlbStart')?+c.querySelector('#tlbStart').value:null,
    clip:{type:clip.type,track:clip.track,start:+clip.start.toFixed(2),dur:+clip.dur.toFixed(2)},track,
    label:(typeof label==='function'?label(clip):'')};
  },m);
  ok('عنصر '+m.type+' على مسار '+m.track+' بيعرض إعداداته',st.shown&&st.dur===st.clip.dur&&Math.abs(st.start-st.clip.start)<0.01,st);
  ok('الشريط بيعرض اسم العنصر ('+m.type+')',!!st.head&&st.head===st.label,{head:st.head,label:st.label});
}
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
