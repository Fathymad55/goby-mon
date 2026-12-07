const fs=require("fs"),path=require("path");
const src=path.join(__dirname,"..","dist"),dst=path.join(__dirname,"app");
if(!fs.existsSync(src)){console.log("no ../dist - using existing app/ folder");process.exit(0)}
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
console.log("copied",n,"files to electron/app");
