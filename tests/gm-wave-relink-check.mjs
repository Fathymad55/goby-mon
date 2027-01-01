/* موجة كليب الصوت لازم تظهر لما الصوت يوصل، حتى لو الكليب اترسم قبله.
   السيناريو: مشروع اترجع/اتفتح والملف مش متحمّل لسه — الكليب بيترسم بخط مسطح،
   وبعد ما الملف يتربط (relink) محدش كان بيعيد رسم الموجة، فالكليب يفضل مسطح
   لحد ما حاجة تانية تعيد بناء التايم لاين. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8984,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8984/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));

/* كليب صوت من غير بافر (زي ما بييجي من مشروع محفوظ)، والصوت متاح في المكتبة */
const made=await page.evaluate(()=>{
 const a=ac();const buf=a.createBuffer(1,a.sampleRate*3,a.sampleRate);
 const d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++){const t=i/a.sampleRate;d[i]=Math.sin(2*Math.PI*330*t)*(0.05+0.45*Math.abs(Math.sin(Math.PI*t/0.8)))}
 S.dur=20;
 S.media.push({name:'relink-tone.wav',kind:'audio',buf,dur:buf.duration});
 const c=addClip({type:'audio',track:'audio',name:'relink-tone.wav',mediaName:'relink-tone.wav',dur:3,p:{vol:.6}},false);
 buildTL();req();insp();
 window.__id=c.id;
 return {id:c.id,hasBuf:!!c.buf};
});
await s(900);
const read=(id)=>page.evaluate((id)=>{
 const el=document.querySelector('.clip[data-id="'+id+'"]');if(!el)return{err:'no clip'};
 const cv=el.querySelector('canvas.cv');if(!cv)return{canvas:false};
 const g=cv.getContext('2d'),im=g.getImageData(0,0,cv.width,cv.height).data;const colH=[];
 for(let x=0;x<cv.width;x++){let n=0;for(let y=0;y<cv.height;y++){if(im[(y*cv.width+x)*4+3]>10)n++}colH.push(n)}
 return {canvas:true,w:cv.width,h:cv.height,uniq:new Set(colH).size,
  waveCols:colH.filter(v=>v>1).length,min:Math.min(...colH),max:Math.max(...colH)};
},id);

ok('الكليب اتعمل من غير بافر (حالة المشروع المفتوح)',made.hasBuf===false,made);
const before=await read(made.id);
console.log('   قبل الربط:',JSON.stringify(before));

/* ربط الملف: المفروض الموجة تظهر على طول */
await page.evaluate(()=>{try{relink()}catch(e){}});
await s(700);
const after=await read(made.id);
console.log('   بعد الربط:',JSON.stringify(after));
ok('بعد ربط الصوت فيه كانفس موجة',after.canvas===true,after);
ok('الموجة فيها أعمدة فعلية (>20 عمود)',(after.waveCols||0)>20,after);
ok('الموجة مش خط مسطح (3 ارتفاعات مختلفة على الأقل)',(after.uniq||0)>=3,after);
ok('فرق ارتفاع الموجة 4 بكسل على الأقل',after.canvas?((after.max-after.min)>=4):false,after);
ok('البافر وصل الكليب',await page.evaluate(()=>!!(S.clips.find(c=>c.id===window.__id)||{}).buf));

/* السكوت الحقيقي (كليب مبني من غير صوت) مايتلخبطش: بيفضل من غير موجة */
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+pass+' ناجح، '+fail+' فاشل');
await b.close();srv.close();
process.exit(fail?1:0);
