const fs=require("fs"),path=require("path");
/* المصدر: dist (البناء القديم python) أو أي فولدر تاني زي docs (اللي بيخدمه الموقع).
   node sync.js docs   -> بينسخ docs/ جوّه electron/app قبل electron-builder. */
const arg=process.argv[2]||"dist";
const src=path.isAbsolute(arg)?arg:path.join(__dirname,"..",arg);
const dst=process.env.GOBY_APP_DST?path.resolve(process.env.GOBY_APP_DST):path.join(__dirname,"app");
if(!fs.existsSync(src)){console.log("no "+arg+" - using existing app/ folder");process.exit(0)}
/* بينسخ dist كله: السكربتات والأصول زي assets/char مع بعض.
   قبل كده كان بينسخ index.html وsw.js وصور الأيقونات وvendor بس،
   فباكدج ويندوز كان بيطلع من غير سكربتات التطبيق ومن غير الأصول. */
fs.rmSync(dst,{recursive:true,force:true});fs.mkdirSync(dst,{recursive:true});
let n=0;
function copyTree(from,to){
  const st=fs.statSync(from);
  if(st.isDirectory()){
    fs.mkdirSync(to,{recursive:true});
    for(const f of fs.readdirSync(from))copyTree(path.join(from,f),path.join(to,f));
  }else{
    fs.mkdirSync(path.dirname(to),{recursive:true});
    fs.copyFileSync(from,to);n++;
  }
}
copyTree(src,dst);
console.log("copied",n,"files from",arg,"to",dst);
