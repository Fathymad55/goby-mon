/* «كتم» في منيو الصوت كان بيقفل المنيو وما بيعملش حاجة: أوامر الفرع بتترسم في
   body مش جوه #cm، فمستمع الـpointerdown العام كان بيقفل القائمة قبل ما الـclick
   يوصل لزرار الفرع. الاختبار بيدوس كليك حقيقي بالماوس على الزرار. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8982,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8982/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
const s=ms=>new Promise(r=>setTimeout(r,ms));

await page.evaluate(()=>{
 const a=ac();const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate);const d=buf.getChannelData(0);
 for(let i=0;i<d.length;i++)d[i]=Math.sin(2*Math.PI*330*i/a.sampleRate)*.3;
 S.dur=20;
 window.__id=addClip({type:'audio',track:'audio',buf,name:'نغمة',dur:2,p:{vol:.5}},false).id;
 buildTL();req();insp();
});
await s(800);

async function clickMute(){
 const r=await page.evaluate(()=>{const el=document.querySelector('.clip[data-id="'+window.__id+'"]');const q=el.getBoundingClientRect();
  return {x:Math.round(q.left+q.width/2),y:Math.round(q.top+q.height/2)}});
 await page.mouse.click(r.x,r.y,{button:'right'});
 await s(500);
 const sub=await page.evaluate(()=>{const b=[...document.querySelectorAll('#cm button.cmHasSub')].find(x=>/الصوت/.test(x.textContent||''));
  if(!b)return null;b.dispatchEvent(new MouseEvent('mouseenter',{bubbles:true}));const q=b.getBoundingClientRect();
  return {x:Math.round(q.left+q.width/2),y:Math.round(q.top+q.height/2)}});
 await s(400);
 const btn=await page.evaluate(()=>{const f=[...document.querySelectorAll('.cmFly')].filter(x=>x.style.display!=='none')[0];
  if(!f)return null;const b=[...f.querySelectorAll('button')].find(x=>/كتم/.test(x.textContent||''));
  if(!b)return null;const q=b.getBoundingClientRect();return {x:Math.round(q.left+q.width/2),y:Math.round(q.top+q.height/2)}});
 if(!btn)return {err:'no mute button',sub};
 await page.mouse.move(btn.x,btn.y);await s(120);
 await page.mouse.click(btn.x,btn.y);await s(600);
 return page.evaluate(()=>{const c=S.clips.find(x=>x.id===window.__id);
  return {mute:!!c.p.mute,vol:c.p.vol,toast:(document.getElementById('toast')||{}).textContent||''}});
}
const on=await clickMute();
console.log('   أول ضغطة:',JSON.stringify(on));
ok('«كتم» بيسجّل mute على الكليب',on.mute===true,on);
ok('التوست بيقول إن العنصر مكتوم',/مكتوم/.test(on.toast||''),on);
ok('مستوى الصوت ما اتغيّرش',on.vol===0.5,on);
const off=await clickMute();
console.log('   تاني ضغطة:',JSON.stringify(off));
ok('الضغطة التانية بترجّع الصوت',off.mute===false,off);
const sched=await page.evaluate(async()=>{
 const s2=ms=>new Promise(r=>setTimeout(r,ms));
 const c=S.clips.find(x=>x.id===window.__id);c.p.mute=true;
 S.t=0;play();await s2(400);const n=srcs.length;pause();
 c.p.mute=false;S.t=0;play();await s2(400);const n2=srcs.length;pause();
 return {muted:n,unmuted:n2};
});
console.log('   مصادر الصوت في التشغيل:',JSON.stringify(sched));
ok('الكليب المكتوم مش بيتشغّل في المعاينة',sched.muted===0,sched);
ok('لما نشيل الكتم بيرجع يتشغّل',sched.unmuted>0,sched);
const badge=await page.evaluate(async()=>{
 const s2=ms=>new Promise(r=>setTimeout(r,ms));
 const has=()=>{const el=document.querySelector('.clip[data-id="'+window.__id+'"]');return !!el&&/مكتوم/.test(el.textContent||'')};
 const c=S.clips.find(x=>x.id===window.__id);
 c.p.mute=true;buildTL();await s2(300);const on=has();
 c.p.mute=false;buildTL();await s2(300);const off=has();
 return {on,off};
});
console.log('   شارة الكتم على الكليب:',JSON.stringify(badge));
ok('شارة «مكتوم» بتظهر على الكليب',badge.on===true,badge);
ok('الشارة بتختفي لما الكتم يتشال',badge.off===false,badge);
ok('مفيش أخطاء صفحة',errs.length===0,errs.slice(0,3));
console.log('\n'+pass+' ناجح، '+fail+' فاشل');
await b.close();srv.close();
process.exit(fail?1:0);
