(()=>{const c="goby.ds.v2",d={bg:"#17181c",p1:"#1e1f23",p2:"#26272c",ln:"#34363c",ac:"#4f8cff",ac2:"#3f6ac4",tx:"#e7e8ea",mu:"#8b8e96",ok:"#3fb98f",bad:"#ef4444",warn:"#e8b64c",pri:"#2fa963",card1:"#232428",card2:"#1d1e22",cardLn:"#ffffff14",clipVid:"#3d7fd6",clipImg:"#3d7fd6",clipAud:"#2e9e6a",clipSht:"#4f9e8d",clipTxt:"#a63a4e",clipShp:"#4f9e8d",clipBg:"#3d7fd6",clipFx:"#5a6072",rS:6,rM:9,rL:11,rXL:12,sp:8,icW:2,icS:18,icCap:"round"},l={bg:"\u062E\u0644\u0641\u064A\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642",p1:"\u0633\u0637\u062D 1",p2:"\u0633\u0637\u062D 2",ln:"\u0627\u0644\u062D\u062F\u0648\u062F",ac:"\u0627\u0644\u0627\u062E\u062A\u064A\u0627\u0631 (\u0623\u0632\u0631\u0642)",ac2:"\u0627\u0644\u0644\u0648\u0646 \u0627\u0644\u062B\u0627\u0646\u064A",pri:"\u0627\u0644\u0632\u0631 \u0627\u0644\u0623\u0633\u0627\u0633\u064A (\u0623\u062E\u0636\u0631)",tx:"\u0627\u0644\u0646\u0635",mu:"\u0627\u0644\u0646\u0635 \u0627\u0644\u062E\u0627\u0641\u062A",ok:"\u0646\u062C\u0627\u062D",bad:"\u062E\u0637\u0623",warn:"\u062A\u062D\u0630\u064A\u0631",card1:"\u0643\u0627\u0631\u062A \u0641\u0627\u062A\u062D",card2:"\u0643\u0627\u0631\u062A \u063A\u0627\u0645\u0642",cardLn:"\u062D\u062F \u0627\u0644\u0643\u0627\u0631\u062A",clipVid:"\u0643\u0644\u064A\u0628 \u0641\u064A\u062F\u064A\u0648",clipImg:"\u0643\u0644\u064A\u0628 \u0635\u0648\u0631\u0629",clipAud:"\u0643\u0644\u064A\u0628 \u0635\u0648\u062A \u0637\u0648\u064A\u0644",clipSht:"\u0643\u0644\u064A\u0628 \u0642\u0635\u064A\u0631 (<20\u062B)",clipTxt:"\u0643\u0644\u064A\u0628 \u0646\u0635",clipShp:"\u0643\u0644\u064A\u0628 \u0634\u0643\u0644",clipBg:"\u0643\u0644\u064A\u0628 \u062E\u0644\u0641\u064A\u0629",clipFx:"\u0643\u0644\u064A\u0628 \u0645\u0624\u062B\u0631"},b={rS:["\u0646\u0635\u0641 \u0642\u0637\u0631 \u0635\u063A\u064A\u0631",0,24],rM:["\u0646\u0635\u0641 \u0642\u0637\u0631 \u0645\u062A\u0648\u0633\u0637",0,30],rL:["\u0646\u0635\u0641 \u0642\u0637\u0631 \u0643\u0628\u064A\u0631",0,40],rXL:["\u0646\u0635\u0641 \u0642\u0637\u0631 \u0627\u0644\u0643\u0631\u0648\u062A",0,48],sp:["\u0648\u062D\u062F\u0629 \u0627\u0644\u0645\u0633\u0627\u0641\u0627\u062A",2,20],icW:["\u0633\u064F\u0645\u0643 \u062E\u0637 \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0627\u062A",1,4],icS:["\u0645\u0642\u0627\u0633 \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0629",12,32]},i={t:{...d},load(){try{const r=JSON.parse(localStorage.getItem(c)||"{}");for(const a in d)r[a]!==void 0&&(this.t[a]=r[a])}catch{}},save(){try{localStorage.setItem(c,JSON.stringify(this.t))}catch{}},reset(){this.t={...d},this.save(),this.apply()},get(r){return this.t[r]},css(){const r=this.t;return`
:root{--bg:${r.bg};--p1:${r.p1};--p2:${r.p2};--ln:${r.ln};--ac:${r.ac};--ac2:${r.ac2};--tx:${r.tx};--mu:${r.mu};
 --ds-ok:${r.ok};--ds-bad:${r.bad};--ds-warn:${r.warn};--ds-pri:${r.pri};--ds-card1:${r.card1};--ds-card2:${r.card2};--ds-cardLn:${r.cardLn};
 --ds-r-s:${r.rS}px;--ds-r-m:${r.rM}px;--ds-r-l:${r.rL}px;--ds-r-xl:${r.rXL}px;--ds-sp:${r.sp}px;
 --ds-ic-w:${r.icW};--ds-ic-s:${r.icS}px;--ds-cap:${r.icCap};--ds-clip-vid:${r.clipVid};--ds-clip-img:${r.clipImg};--ds-clip-aud:${r.clipAud};--ds-clip-sht:${r.clipSht};--ds-clip-txt:${r.clipTxt};--ds-clip-shp:${r.clipShp};--ds-clip-bg:${r.clipBg};--ds-clip-fx:${r.clipFx}}
.ds-panel{grid-column:1/-1;padding:var(--ds-sp);display:flex;flex-direction:column;gap:var(--ds-sp);direction:rtl}
.ds-card{position:relative;background:linear-gradient(160deg,var(--ds-card1),var(--ds-card2));border:1px solid var(--ds-cardLn);border-radius:var(--ds-r-xl);padding:calc(var(--ds-sp)*1.4);margin:0 0 calc(var(--ds-sp)*1.2);box-shadow:0 14px 30px #000a,inset 0 1px 0 #ffffff26,inset 0 -6px 14px #0006;direction:rtl}
.ds-hd{display:flex;align-items:center;gap:var(--ds-sp);margin:0 0 calc(var(--ds-sp)*.9)}
.ds-hd b{font-size:14px;color:var(--tx)}
.ds-ic{width:26px;height:26px;flex:none;border-radius:calc(var(--ds-r-m) - 2px);display:grid;place-items:center;background:linear-gradient(160deg,var(--ac),var(--ac2));color:#fff;font-size:14px;box-shadow:0 4px 10px #0008,inset 0 1px 0 #ffffff55}
.ds-badge{margin-inline-start:auto;font-size:10.5px;color:var(--mu);background:#0006;border:1px solid var(--ds-cardLn);border-radius:calc(var(--ds-r-s) + 3px);padding:2px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52%;flex:none}
.ds-lab{display:block;font-size:11px;color:var(--mu);margin:calc(var(--ds-sp)*.8) 0 calc(var(--ds-sp)*.3)}
.ds-in{width:100%;background:var(--bg);color:var(--tx);border:1px solid var(--ln);border-radius:var(--ds-r-m);padding:7px 10px;box-shadow:inset 0 2px 7px #000a;font-size:12.5px;font-family:inherit}
.ds-card textarea.ds-in{line-height:1.8;min-height:72px;resize:vertical}
.ds-row{display:flex;gap:var(--ds-sp);align-items:flex-end}
.ds-row>*{flex:1;min-width:0}
.ds-col{display:flex;flex-direction:column;gap:calc(var(--ds-sp)*.6)}
.ds-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 12px;border-radius:var(--ds-r-l);border:1px solid var(--ds-cardLn);background:linear-gradient(160deg,var(--p2),var(--p1));color:var(--tx);font-weight:800;font-size:13.5px;box-shadow:0 5px 0 #0b0d18,0 8px 14px #0008;cursor:pointer;transition:transform .1s,box-shadow .1s;flex:1}
.ds-btn:active{transform:translateY(3px);box-shadow:0 2px 0 #0b0d18}
.ds-btn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border:0}
.ds-btn.gh{background:transparent;box-shadow:none;border:1px solid var(--ln);font-weight:700}
.ds-note{font-size:11px;color:var(--mu);line-height:1.75;margin:calc(var(--ds-sp)*.8) 0 0}
.ds-chk{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--tx);margin:calc(var(--ds-sp)*.5) 0}
.ds-chk input[type=checkbox]{width:auto;margin:0}
.ds-slv{font-size:11px;font-weight:700;color:var(--ds-ok);background:#0b2a1c;border:1px solid #16a34a44;border-radius:var(--ds-r-s);padding:0 7px;margin-inline-start:6px}
.ds-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:var(--ds-sp)}
.ds-swatch{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10px;color:var(--mu);text-align:center}
.ds-swatch input[type=color]{width:100%;height:34px;padding:0;border:2px solid var(--ds-cardLn);border-radius:var(--ds-r-m);background:none;cursor:pointer;overflow:hidden}
.ds-sect{margin:calc(var(--ds-sp)*1.4) 0 calc(var(--ds-sp)*.4);font-size:11px;color:var(--mu);display:flex;align-items:center;gap:8px}
.ds-sect:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--ds-cardLn),transparent)}
.ds-scene{display:flex;gap:6px;align-items:center;background:var(--p2);border:1px solid var(--ln);border-radius:var(--ds-r-m);padding:6px}
.ds-scene canvas{flex:0 0 44px;width:44px;height:44px;background:#fff;border-radius:var(--ds-r-s)}
.ds-scene textarea{flex:1;min-height:44px;height:44px;resize:none;font-size:11.5px;padding:5px 7px;border-radius:var(--ds-r-s);background:var(--bg);color:var(--tx);border:1px solid var(--ln)}
.ds-scene input[type=number]{width:54px;flex:0 0 54px;padding:4px;border-radius:var(--ds-r-s);background:var(--bg);color:var(--tx);border:1px solid var(--ln);font-size:11px}
.ds-scene button{padding:5px 8px;border-radius:var(--ds-r-s);border:1px solid var(--ln);background:var(--p1);color:var(--tx);font-size:10.5px;cursor:pointer;flex:0 0 auto;box-shadow:none}
.tcard,.txcard{background:linear-gradient(160deg,var(--ds-card1),var(--ds-card2))!important;border:1px solid var(--ds-cardLn)!important;border-radius:var(--ds-r-xl)!important}
.tcard h3,.txcard h3{color:var(--tx)!important;font-size:14px!important}
.tcard textarea,.tcard select,.tcard input:not([type=range]):not([type=color]),.txcard textarea,.txcard select{border-radius:var(--ds-r-m)!important;border-color:var(--ln)!important;background:var(--bg)!important}
#insp input,#insp select,#insp textarea{border-radius:var(--ds-r-m)}
svg[stroke="currentColor"],svg[stroke="currentColor"] *{stroke-width:var(--ds-ic-w);stroke-linecap:var(--ds-cap)}
/* ===== PRO THEME \u2014 \u0623\u0633\u0637\u062D \u0631\u0645\u0627\u062F\u064A\u0629 \u0645\u062D\u0627\u064A\u062F\u0629\u060C \u0641\u0627\u0635\u0644 \u0631\u0641\u064A\u0639\u060C \u0623\u0643\u0633\u0646\u062A \u0648\u0627\u062D\u062F \u0644\u0644\u0623\u0632\u0631\u0627\u0631 \u0627\u0644\u0623\u0633\u0627\u0633\u064A\u0629 \u0648\u0627\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0646\u0634\u0637\u0629 ===== */
#top,#lib,#insp,#tl,#ruler,#names,#tabs button,button,.ds-card,.ds-btn,.ds-seg,.ds-chart{box-shadow:none!important;background-image:none!important}
button{background:var(--p2)!important;border:1px solid var(--ln)!important;border-radius:7px!important;font-weight:600!important}
button:hover{border-color:#4a4b52!important;background:#282a2e!important}
button.on,button.pri{background:var(--ac)!important;border-color:var(--ac)!important;color:#12121a!important}
#tabs button{background:transparent!important;border:1px solid transparent!important;border-radius:8px!important}
#tabs button:hover{background:#232428!important;border-color:var(--ln)!important}
#tabs button.on{background:#2a2b30!important;border-color:var(--ac)!important;color:var(--tx)!important}
#tabs button.on .ic{color:var(--ac)}
.ds-card{background:var(--p1)!important;border:1px solid var(--ln)!important;border-radius:10px!important}
.ds-ic{background:#2a2b30!important;color:var(--ac)!important;border:1px solid var(--ln)!important;box-shadow:none!important}
.ds-btn{background:var(--p2)!important;border:1px solid var(--ln)!important;border-radius:8px!important;box-shadow:none!important;font-weight:700!important}
.ds-btn.pri{background:var(--ac)!important;border-color:var(--ac)!important;color:#12121a!important}
.ds-btn.gh{background:transparent!important;border:1px solid var(--ln)!important}
.ds-seg{background:var(--bg)!important;border:1px solid var(--ln)!important}
.ds-seg button{background:transparent!important;border:0!important;color:var(--mu)!important}
.ds-seg button.on{background:var(--ac)!important;color:#12121a!important}
input,select,textarea,.ds-in{background:#17181b!important;border:1px solid var(--ln)!important;box-shadow:none!important;border-radius:7px!important}
input[type=checkbox]{box-shadow:none!important}
.clip{box-shadow:none!important;border:1px solid #00000055!important;text-shadow:none!important}
.lane{background:repeating-linear-gradient(0deg,#191a1d,#191a1d 27px,#1d1e22 27px,#1d1e22 28px)!important}
#app{grid-template-rows:42px 1fr 288px!important;grid-template-columns:64px 1fr 238px!important}
#insp,#lib,#top{background:var(--p1)!important}
#insp{border-inline-start:1px solid var(--ln)!important}
#tl{border-top:1px solid var(--ln)!important}
.ds-hd b,.ds-lab{letter-spacing:0}
/* \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0639\u0644\u0648\u064A \u0648\u0634\u0631\u0627\u064A\u0637 \u0627\u0644\u0623\u062F\u0648\u0627\u062A: \u0623\u064A\u0642\u0648\u0646\u0627\u062A \u0645\u0633\u0637\u0651\u062D\u0629 \u0631\u0645\u0627\u062F\u064A\u0629\u060C \u0648\u0627\u0644\u0623\u0643\u0633\u0646\u062A \u0644\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0646\u0634\u0637\u0629 \u0628\u0633 */
#top button,#tabs button,#tlbar button,#ctl button,#mvTog{background:transparent!important;border:1px solid transparent!important;box-shadow:none!important}
#top button:hover,#tlbar button:hover,#ctl button:hover,#tabs button:hover{background:#232428!important;border-color:var(--ln)!important}
#top svg.ic>g[filter],#tabs svg.ic>g[filter],#tlbar svg.ic>g[filter],#ctl svg.ic>g[filter],#mvTog svg.ic>g[filter]{display:none!important}
#top svg.ic path,#tabs svg.ic path,#tlbar svg.ic path,#ctl svg.ic path,#mvTog svg.ic path{fill:currentColor!important;opacity:1!important;stroke:none!important}
#top svg.ic,#tlbar svg.ic,#ctl svg.ic,#mvTog svg.ic{color:#c2c5cd!important}
#tabs svg.ic{color:#9ea1a9!important}
#tabs button.on{background:#2a2b30!important;border-color:var(--ac)!important}
#tabs button.on svg.ic{color:var(--ac)!important}
#tabs button{position:relative}
#tabs button.on:after{content:"";position:absolute;inset-inline-start:-1px;top:22%;bottom:22%;width:2px;background:var(--ac);border-radius:2px}
#top{border-bottom:1px solid var(--ln)!important}
.ds-hd b,.ds-lab{letter-spacing:0}
/* \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0639\u0644\u0648\u064A \u0648\u0634\u0631\u0627\u064A\u0637 \u0627\u0644\u0623\u062F\u0648\u0627\u062A: \u0623\u0633\u0637\u062D \u0645\u062D\u0627\u064A\u062F\u0629 \u0648\u0623\u064A\u0642\u0648\u0646\u0627\u062A \u0631\u0645\u0627\u062F\u064A\u0629\u060C \u0648\u0627\u0644\u0623\u0643\u0633\u0646\u062A \u0644\u0644\u062D\u0627\u0644\u0629 \u0627\u0644\u0646\u0634\u0637\u0629 \u0628\u0633 */
#top button,#tabs button,#tlbar button,#ctl button,#mvTog{background:transparent!important;border:1px solid transparent!important;box-shadow:none!important}
#top button:hover,#tlbar button:hover,#ctl button:hover{background:#232428!important;border-color:var(--ln)!important}
#tabs button:hover{background:#232428!important;border-color:var(--ln)!important}
#top button .ic stop,#tabs button .ic stop,#tlbar button .ic stop,#ctl button .ic stop,#mvTog .ic stop{stop-color:#b9bcc6!important;stop-opacity:1!important}
#top button .ic,#tabs button .ic,#tlbar button .ic,#ctl button .ic,#mvTog .ic{filter:none}
#tabs button.on{background:#2a2b30!important;border-color:var(--ac)!important}
#tabs button.on .ic stop{stop-color:var(--ac)!important}
#tabs button.on:after{content:"";position:absolute;inset-inline-start:-1px;top:20%;bottom:20%;width:2px;background:var(--ac);border-radius:2px}
#tabs button{position:relative}
#top{border-bottom:1px solid var(--ln)!important}



/* ---- \u0639\u0646\u0627\u0635\u0631 \u0627\u0644\u062A\u062D\u0643\u0645 \u0627\u0644\u0645\u0648\u062D\u0651\u062F\u0629: \u0645\u0646 \u063A\u064A\u0631 \u0623\u064A \u0634\u0643\u0644 \u0627\u0641\u062A\u0631\u0627\u0636\u064A \u0645\u0646 \u0627\u0644\u0645\u062A\u0635\u0641\u062D ---- */
select{-webkit-appearance:none;appearance:none;cursor:pointer;
 background-image:url("data:image/svg+xml;charset=utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238a90ad' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
 background-repeat:no-repeat;background-position:left 9px center;background-size:13px;
 padding-inline-start:10px;padding-inline-end:28px!important;
 border-radius:var(--ds-r-m)!important;box-shadow:inset 0 2px 7px #000a,0 1px 0 #ffffff14!important}
select:hover{border-color:var(--ac)!important}
select option{background:var(--p1);color:var(--tx)}
input[type=color]{-webkit-appearance:none;appearance:none;border:0;background:none;padding:0;width:100%;height:34px;cursor:pointer;border-radius:var(--ds-r-m);box-shadow:0 5px 12px #0008}
input[type=color]::-webkit-color-swatch-wrapper{padding:0;border-radius:var(--ds-r-m)}
input[type=color]::-webkit-color-swatch{border:2px solid #ffffff3d;border-radius:var(--ds-r-m);box-shadow:inset 0 -5px 10px #0007,inset 0 2px 3px #ffffff44}
input[type=color]::-moz-color-swatch{border:2px solid #ffffff3d;border-radius:var(--ds-r-m);box-shadow:inset 0 -5px 10px #0007}
input[type=checkbox]{-webkit-appearance:none;appearance:none;width:19px;height:19px;flex:none;border-radius:6px;cursor:pointer;position:relative;
 background:linear-gradient(160deg,var(--p2),var(--p1));border:1px solid var(--ln);box-shadow:inset 0 2px 5px #000a,0 1px 0 #ffffff14}
input[type=checkbox]:checked{background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 3px 7px #0008,inset 0 1px 0 #ffffff77}
input[type=checkbox]:checked:after{content:"";position:absolute;left:5.5px;top:2px;width:5px;height:10px;border:solid #0b0d16;border-width:0 2.5px 2.5px 0;transform:rotate(45deg)}
.ds-acts{display:grid;grid-template-columns:1fr;gap:8px;margin-top:12px}
.ds-acts .ds-btn{width:100%}
.ds-seg{display:flex;gap:4px;background:var(--bg);border:1px solid var(--ln);border-radius:var(--ds-r-m);padding:4px;box-shadow:inset 0 2px 8px #000b}
.ds-seg button{flex:1;border:0;background:transparent;color:var(--mu);font:inherit;font-weight:800;font-size:12px;padding:7px 6px;border-radius:calc(var(--ds-r-m) - 3px);cursor:pointer;transition:transform .1s,box-shadow .1s}
.ds-seg button.on{background:linear-gradient(160deg,var(--ac),var(--ac2));color:#0b0d16;box-shadow:0 3px 0 #0b0d18,0 6px 12px #0009,inset 0 1px 0 #ffffff77}
.ds-seg button:active{transform:translateY(1px)}
.ds-btn{position:relative;overflow:hidden;letter-spacing:0}
.ds-btn.pri{background:linear-gradient(180deg,#ffc2dd 0%,var(--ac2) 45%,#c9437f 100%);color:#1a0b13;border:0;
 box-shadow:0 4px 0 #a3325f,0 9px 16px #000a,inset 0 2px 0 #ffffffa6,inset 0 -6px 12px #0000002e;text-shadow:0 1px 0 #ffffff5c}
.ds-btn.pri:before{content:"";position:absolute;inset:2px 6px auto 6px;height:38%;border-radius:999px;background:linear-gradient(180deg,#ffffff8c,#ffffff14);pointer-events:none}
.ds-btn.pri:active{transform:translateY(3px);box-shadow:0 1px 0 #a3325f,0 3px 8px #000a,inset 0 2px 0 #ffffffa6}
.ds-btn.gh:hover{border-color:var(--ac)}
.ds-chip{display:inline-flex;align-items:center;gap:7px;padding:7px 11px;border-radius:var(--ds-r-l);border:1px solid var(--ln);background:linear-gradient(160deg,var(--p2),var(--p1));color:var(--tx);font-weight:700;font-size:12px;cursor:pointer;box-shadow:0 4px 10px #0007,inset 0 1px 0 #ffffff1f}

/* ---- \u0623\u0644\u0648\u0627\u0646 \u0643\u0644\u064A\u0628\u0627\u062A \u0627\u0644\u062A\u0627\u064A\u0645 \u0644\u0627\u064A\u0646 \u0645\u0646 \u0627\u0644\u062A\u0648\u0643\u0646\u0632 ---- */
:root{--cl-vid:var(--ds-clip-vid);--cl-img:var(--ds-clip-img);--cl-aud:var(--ds-clip-aud);--cl-sht:var(--ds-clip-sht);
 --cl-txt:var(--ds-clip-txt);--cl-shp:var(--ds-clip-shp);--cl-bg:var(--ds-clip-bg);--cl-fx:var(--ds-clip-fx)}
.t-video{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-vid) 70%,#fff) 0%,var(--cl-vid) 52%,color-mix(in srgb,var(--cl-vid) 66%,#000) 100%)}
.t-image{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-img) 70%,#fff) 0%,var(--cl-img) 52%,color-mix(in srgb,var(--cl-img) 66%,#000) 100%)}
.t-audio{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-aud) 70%,#fff) 0%,var(--cl-aud) 52%,color-mix(in srgb,var(--cl-aud) 66%,#000) 100%)}
.t-short{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-sht) 70%,#fff) 0%,var(--cl-sht) 52%,color-mix(in srgb,var(--cl-sht) 66%,#000) 100%)}
.t-text{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-txt) 70%,#fff) 0%,var(--cl-txt) 52%,color-mix(in srgb,var(--cl-txt) 66%,#000) 100%)}
.t-shape{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-shp) 70%,#fff) 0%,var(--cl-shp) 52%,color-mix(in srgb,var(--cl-shp) 66%,#000) 100%)}
.t-bg{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-bg) 70%,#fff) 0%,var(--cl-bg) 52%,color-mix(in srgb,var(--cl-bg) 66%,#000) 100%)}
.t-fx{background:linear-gradient(180deg,color-mix(in srgb,var(--cl-fx) 70%,#fff) 0%,var(--cl-fx) 52%,color-mix(in srgb,var(--cl-fx) 66%,#000) 100%)}
.clip.rep{filter:saturate(.86) brightness(1.13)}
.clip.rep:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
 background:repeating-linear-gradient(135deg,#ffffff1f 0 6px,transparent 6px 14px)}
.clip.sel{outline:2px solid #fff!important;box-shadow:0 0 0 3px #7c9cffcc,0 8px 18px #000b!important}

/* ---- \u0635\u0646\u062F\u0648\u0642 \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0633\u0631\u064A\u0639\u0629 (\u0632\u0648\u0648\u0645/\u0634\u0641\u0627\u0641\u064A\u0629) ---- */
#qc .qchd{display:flex;align-items:center;gap:8px;font-size:11px;color:#a9b7d4;cursor:grab;user-select:none;padding-bottom:2px;border-bottom:1px solid #ffffff14}
#qc .qchd b{color:#e8eaf6;font-size:11.5px}
#qc .qcgrip{letter-spacing:2px;color:#7c86a8}
#qc .qchint{margin-inline-start:auto;font-size:9.5px;color:#6f7898;max-width:96px;line-height:1.3;text-align:left}
#qc .qcrow{display:grid;grid-template-columns:1fr auto;grid-template-areas:"l v" "s s";gap:2px 8px;align-items:center}
#qc .qcl{grid-area:l;color:#8a90ad}
#qc .qcv{grid-area:v;color:#3fd9b4;font-weight:700}
#qc input[type=range]{grid-area:s;width:118px;margin:2px 0 0}
#qc .qcrs{position:absolute;bottom:3px;left:3px;width:15px;height:15px;border-radius:5px;cursor:nwse-resize;
 background:linear-gradient(135deg,transparent 40%,#ffffff66);border:1px solid #ffffff33}
#qc[data-pinned="1"] .qchd{cursor:grab}
#logo3d{animation:dsBob 5s ease-in-out infinite}
@keyframes dsBob{0%,100%{transform:translateY(0) rotate(-1.6deg) scale(1)}50%{transform:translateY(-2px) rotate(1.6deg) scale(1.03)}}
#brand{cursor:pointer;transition:filter .2s,transform .2s}
#brand:hover{filter:brightness(1.12);transform:scale(1.02)}
@media (prefers-reduced-motion:reduce){#logo3d{animation:none}}



/* ================= LAYERS PANEL ================= */
#names .lrow{display:flex!important;flex-direction:row!important;justify-content:flex-start!important;align-items:center;gap:2px;padding:0 3px 0 2px;position:relative;border-bottom:1px solid #ffffff0d;overflow:hidden}
#names .lrow.hid{opacity:.45}
#names .lrow.solo{box-shadow:inset 2px 0 0 var(--ac)}
#names .lrow.muted .lnm{opacity:.5}
#names .lrow.lock .lnm{color:var(--warn)}
#names .lrow .lb{width:20px;height:20px;padding:0;flex:none;display:grid;place-items:center;background:transparent;border:0;color:var(--mu);border-radius:5px;cursor:pointer}
#names .lrow .lb:hover{background:var(--p2);color:var(--tx)}
#names .lrow .lnm{flex:1;min-width:52px;font-size:11px;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-inline-start:3px;cursor:text}
#names .lrow .lth{width:46px;height:26px;flex:none;border-radius:4px;background:#000;border:1px solid var(--ln);display:block}
#names .lrow .lcnt{flex:none;font-size:10px;color:var(--mu);background:var(--p2);border-radius:7px;padding:0 5px;line-height:15px;min-width:16px;text-align:center;font-variant-numeric:tabular-nums}
#names .lrow .lmore{width:18px;flex:none;display:grid;place-items:center;color:var(--mu);cursor:pointer;border-radius:5px}
#names .lrow .lmore:hover{background:var(--p2);color:var(--tx)}
#names .lrow .xt{opacity:.5}
#layPop .ds-card{border:1px solid var(--ln)}

/* ================= DS SCROLLBARS \u2014 \u0634\u0643\u0644 \u0648\u0627\u062D\u062F \u0644\u0643\u0644 \u0627\u0644\u0633\u0643\u0631\u0648\u0644 \u0641\u064A \u0627\u0644\u062A\u0637\u0628\u064A\u0642 ================= */
*{scrollbar-width:thin;scrollbar-color:#3a3b42 transparent}
*::-webkit-scrollbar{width:10px;height:10px;background:transparent}
*::-webkit-scrollbar-track{background:transparent;border-radius:99px}
*::-webkit-scrollbar-thumb{background-color:#3a3b42;border-radius:99px;border:2px solid transparent;background-clip:content-box;min-height:36px;min-width:36px}
*::-webkit-scrollbar-thumb:hover{background-color:#5b5d68;background-clip:content-box}
*::-webkit-scrollbar-thumb:active{background-color:var(--ac);background-clip:content-box}
*::-webkit-scrollbar-corner{background:transparent}
#insp::-webkit-scrollbar,#lib::-webkit-scrollbar,#scroll::-webkit-scrollbar,#names::-webkit-scrollbar{width:10px;height:10px}

/* ================= DS CONTROLS v3 \u2014 \u0643\u0646\u062A\u0631\u0648\u0644 \u0648\u0627\u062D\u062F \u0644\u0643\u0644 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 ================= */
input[type=range]{-webkit-appearance:none;appearance:none;height:20px;background:transparent;cursor:pointer;padding:0;margin:3px 0;direction:ltr}
#insp input[type=range],.ds-card input[type=range],#exp input[type=range]{width:100%}
input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:99px;border:1px solid var(--ln);
 background:linear-gradient(90deg,var(--ac) 0%,var(--ac) var(--fill,50%),var(--p2) var(--fill,50%),var(--p2) 100%);
 box-shadow:inset 0 1px 2px #000a}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;
 background:var(--tx);border:2px solid var(--bg);box-shadow:0 1px 3px #000a;transition:transform .1s,background .1s}
input[type=range]:hover::-webkit-slider-thumb{transform:scale(1.1)}
input[type=range]:active::-webkit-slider-thumb{background:var(--ac);transform:scale(1.16)}
input[type=range]::-moz-range-track{height:6px;border-radius:99px;background:var(--p2);border:1px solid var(--ln)}
input[type=range]::-moz-range-progress{height:6px;border-radius:99px;background:var(--ac)}
input[type=range]::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:var(--tx);border:2px solid var(--bg)}
#gLooks{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:6px}
#gLooks .ds-btn{width:100%;padding:6px 4px;font-size:11px;flex:none}
input[type=range]:focus{outline:none}
input[type=range]:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px color-mix(in srgb,var(--ac) 40%,transparent)}
#insp input[type=number],#insp input[type=text],#insp select,#insp textarea,
.ds-card input[type=number],.ds-card input[type=text],.ds-card select,.ds-card textarea,
#audMix input[type=number],#audMix input[type=text],#audMix select,
#stPanel input[type=number],#stPanel input[type=text],#stPanel select,
#exp input[type=number],#exp input[type=text],#exp select,
#cm input[type=number],#cm input[type=text],#cm select{
 height:30px;padding:0 9px;width:100%;background:var(--bg)!important;color:var(--tx)!important;
 border:1px solid var(--ln)!important;border-radius:var(--ds-r-m)!important;font:inherit;font-size:12.5px!important;
 box-shadow:inset 0 1px 3px #0008!important;font-variant-numeric:tabular-nums}
#insp textarea,.ds-card textarea,#cm textarea{height:auto;min-height:64px;padding:7px 9px;line-height:1.7}
#insp input[type=number]:focus,#insp input[type=text]:focus,#insp select:focus,.ds-card input:focus,.ds-card select:focus,
#exp input:focus,#exp select:focus,#cm input:focus{border-color:var(--ac)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--ac) 22%,transparent)!important}
#insp input[type=color],.ds-card input[type=color],#exp input[type=color]{height:30px;width:100%;padding:2px;background:var(--bg);border:1px solid var(--ln);border-radius:var(--ds-r-m);cursor:pointer}
#insp input[type=checkbox],.ds-card input[type=checkbox],#exp input[type=checkbox]{accent-color:var(--ac);width:15px;height:15px;vertical-align:-2px}
#insp label{display:flex;align-items:center;gap:6px;margin:9px 0 3px;color:var(--mu);font-size:11px;font-weight:600;line-height:1.5}
#insp h3{margin:2px 0 10px;font-size:12.5px;font-weight:800;color:var(--tx);letter-spacing:.2px}
#insp .row{gap:8px}
#insp .row>*{flex:1;min-width:0}
#insp button,.ds-card button,#exp button{background:var(--p2);color:var(--tx);border:1px solid var(--ln);border-radius:8px;font:inherit;font-size:12px;font-weight:700;padding:7px 10px;cursor:pointer}
#insp button:hover,.ds-card button:hover{background:var(--p1);border-color:color-mix(in srgb,var(--ac) 45%,var(--ln))}
.ds-lab{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--mu);margin:calc(var(--ds-sp)*.8) 0 calc(var(--ds-sp)*.3);font-weight:600}
.ds-slv{white-space:nowrap;font-size:10.5px;font-weight:800;color:var(--tx);background:var(--bg);border:1px solid var(--ln);border-radius:6px;
 padding:1px 7px;margin-inline-start:auto;min-width:40px;text-align:center;direction:ltr;font-variant-numeric:tabular-nums;
 box-shadow:inset 0 1px 2px #0008;flex:none}
@media(max-width:820px){
 #app{grid-template-rows:42px 36vh minmax(0,1fr)!important;grid-template-columns:minmax(0,1fr) 100px!important;grid-template-areas:"top top" "prev lib" "main main"!important}
 #prev{min-width:0!important;overflow:hidden}
 #lib{width:100px!important;min-width:0!important}
 #cv{max-width:100%!important;max-height:100%!important}
 #tlwrap{min-width:0}
 #names{width:120px!important}
 #insp{display:none!important;position:fixed!important;inset:auto 0 0 0!important;max-height:46vh!important;z-index:30!important;border-top:1px solid var(--ac)!important;box-shadow:0 -14px 40px #000c!important}
 #insp.show{display:block!important}
 #mvTog{display:flex!important;z-index:60!important;right:8px!important;left:auto!important;bottom:8px!important;background:linear-gradient(135deg,#ffd166,#ff7ab6)!important;color:#1a1020!important;font-size:13px!important;position:fixed!important;padding:9px 16px!important;border-radius:20px!important;border:0!important;font-weight:800!important;box-shadow:0 6px 18px #000a!important}
 #top{overflow-x:auto!important;gap:6px}
 #top .ib span{display:none}
 #tlbar{max-height:min(52vh,240px);overflow:auto}
}

`},apply(){let r=document.getElementById("dsCss");r||(r=document.createElement("style"),r.id="dsCss",document.head.appendChild(r)),r.textContent=this.css(),document.documentElement.dataset.ds="v1"},card(r){const a=r.body||"";return`<div class="ds-card"${r.id?' id="'+r.id+'"':""}>${r.title?`<div class="ds-hd">${r.ic?`<span class="ds-ic">${r.ic}</span>`:""}<b>${r.title}</b>${r.badge?`<span class="ds-badge">${r.badge}</span>`:""}</div>`:""}${r.sub?`<p class="ds-note" style="margin-top:0">${r.sub}</p>`:""}${a}</div>`},open(){let r=document.getElementById("dsEd");if(r){r.remove();return}r=document.createElement("div"),r.id="dsEd",r.style.cssText="position:fixed;inset:0;z-index:320;background:#000a;backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px";const a=Object.keys(l).map(t=>`<label class="ds-swatch"><input type="color" data-ck="${t}" value="${this.t[t]}"><span>${l[t]}</span></label>`).join(""),n=Object.keys(b).map(t=>{const[p,g,u]=b[t];return`<label class="ds-lab">${p}<span class="ds-slv" id="v_${t}">${this.t[t]}</span></label><input type="range" data-sk="${t}" min="${g}" max="${u}" step="${t==="icW"?.25:1}" value="${this.t[t]}">`}).join("");r.innerHTML=`<div class="ds-card" style="max-width:640px;width:100%;max-height:88vh;overflow:auto">
   <div class="ds-hd"><span class="ds-ic">${IG("palette",14)}</span><b>\u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u0635\u0645\u064A\u0645 \u0627\u0644\u0645\u0648\u062D\u0651\u062F</b><span class="ds-badge">\u0628\u064A\u062A\u0637\u0628\u0651\u0642 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0644\u0648\u062D\u0627\u062A</span></div>
   <p class="ds-note" style="margin-top:0">\u0623\u064A \u062A\u063A\u064A\u064A\u0631 \u0647\u0646\u0627 \u0628\u064A\u062A\u062D\u0641\u0638 \u0648\u0628\u064A\u062A\u0637\u0628\u0651\u0642 \u0639\u0644\u0649 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0643\u0644\u0647 \u0641\u0648\u0631\u064B\u0627: \u0627\u0644\u0628\u0627\u0631\u0627\u062A\u060C \u0627\u0644\u0623\u0632\u0631\u0627\u0631\u060C \u0627\u0644\u062D\u0642\u0648\u0644\u060C \u0627\u0644\u0643\u0631\u0648\u062A\u060C \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0627\u062A\u060C \u0648\u0644\u0648\u062D\u0629 \u0627\u0644\u0633\u0628\u0648\u0631\u0629 \u0648\u0627\u0644\u0642\u0631\u0622\u0646.</p>
   <div class="ds-sect">\u0627\u0644\u0623\u0644\u0648\u0627\u0646</div><div class="ds-grid">${a}</div>
   <div class="ds-sect">\u0627\u0644\u062D\u0648\u0627\u0641 \u0648\u0627\u0644\u0645\u0633\u0627\u0641\u0627\u062A \u0648\u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0627\u062A</div>${n}
   <label class="ds-lab">\u0623\u0637\u0631\u0627\u0641 \u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0627\u062A</label>
   <select class="ds-in" id="dsCap"><option value="round"${this.t.icCap==="round"?" selected":""}>\u0645\u062F\u0648\u0651\u0631\u0629</option><option value="butt"${this.t.icCap==="butt"?" selected":""}>\u0645\u0633\u062A\u0642\u064A\u0645\u0629</option><option value="square"${this.t.icCap==="square"?" selected":""}>\u0645\u0631\u0628\u0639\u0629</option></select>
   <div class="ds-row" style="margin-top:14px"><button class="ds-btn gh" id="dsReset">\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0636\u0628\u0637</button><button class="ds-btn" id="dsCopy">\u0646\u0633\u062E \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A</button><button class="ds-btn pri" id="dsClose">\u062A\u0645</button></div>
   <label class="ds-chk" style="margin-top:10px"><input type="checkbox" id="dsPill"> \u0625\u0638\u0647\u0627\u0631 \u0645\u0624\u0634\u0631 \u0627\u0644\u0623\u062F\u0627\u0621 (\u0644\u0644\u0645\u0637\u0648\u0651\u0631)</label>
   <p class="ds-note">\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0645\u062A\u062D\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u062F\u0647 \u0644\u0648\u062D\u062F\u0647. \u0645\u0624\u0634\u0631 \u0627\u0644\u0623\u062F\u0627\u0621 \u0645\u062E\u0641\u064A \u0627\u0641\u062A\u0631\u0627\u0636\u064A\u064B\u0627 \u2014 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0628\u064A\u062A\u0643\u064A\u0651\u0641 \u0644\u0648\u062D\u062F\u0647 \u0628\u062F\u0648\u0646 \u0623\u064A \u0631\u0633\u0627\u0626\u0644.</p></div>`,document.body.appendChild(r);const o=()=>{this.save(),this.apply()};r.querySelectorAll("[data-ck]").forEach(t=>t.oninput=()=>{this.t[t.dataset.ck]=t.value,o()}),r.querySelectorAll("[data-sk]").forEach(t=>t.oninput=()=>{this.t[t.dataset.sk]=+t.value;const p=r.querySelector("#v_"+t.dataset.sk);p&&(p.textContent=t.value),o()});const e=r.querySelector("#dsPill");e&&(e.checked=!!(window.MODS&&MODS.pillOn),e.onchange=()=>{window.MODS&&MODS.togglePill()}),r.querySelector("#dsCap").onchange=t=>{this.t.icCap=t.target.value,o()},r.querySelector("#dsReset").onclick=()=>{this.reset(),r.remove(),this.open()},r.querySelector("#dsCopy").onclick=()=>{try{navigator.clipboard.writeText(JSON.stringify(this.t,null,1)),toast("\u0627\u062A\u0646\u0633\u062E")}catch{toast("\u0645\u0634 \u0642\u0627\u062F\u0631 \u0623\u0646\u0633\u062E")}},r.querySelector("#dsClose").onclick=()=>r.remove(),r.onclick=t=>{t.target===r&&r.remove()}},dock(){const r=document.querySelector("#top");if(!r||document.getElementById("bDS"))return;const a=document.createElement("button");a.id="bDS",a.className="ib",a.dataset.tip="\u0646\u0638\u0627\u0645 \u0627\u0644\u062A\u0635\u0645\u064A\u0645: \u0623\u0644\u0648\u0627\u0646 \u0648\u062D\u0648\u0627\u0641 \u0648\u0623\u064A\u0642\u0648\u0646\u0627\u062A \u0645\u0631\u0643\u0632\u064A\u0629",a.dataset.sc="",a.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18h1.5a2.5 2.5 0 0 0 0-5H13a2 2 0 0 1 0-4h4a4 4 0 0 0 0-8h-5z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16.5" cy="10.5" r="1"/></svg>',a.onclick=()=>i.open();const n=document.getElementById("bExp");n&&n.parentNode?n.parentNode.insertBefore(a,n):r.appendChild(a);const o=()=>{try{const e=a.getBoundingClientRect();(!e.width||!e.height)&&(document.querySelector("#top")||document.body).appendChild(a),a.style.flex="0 0 auto"}catch{}};o(),setTimeout(o,0),setTimeout(o,600),setTimeout(o,2e3)}};i.load();i.apply();function s(){i.dock()}s();setTimeout(s,400);setTimeout(s,1600);window.DS=i;try{var x=globalThis.__MODS||(globalThis.__MODS={}),m=x["ds.js"]||(x["ds.js"]={});Object.defineProperties(m,{DS:{get:function(){return i},enumerable:!0}})}catch{}})();
