import os
d=os.path.dirname(os.path.abspath(__file__));o=os.path.join(d,"dist");os.makedirs(o,exist_ok=True)
def rd(p): return open(p,encoding="utf-8").read()
def wr(p,s): open(p,"w",encoding="utf-8",newline="").write(s)
# رفع رقم النسخة عند النشر: python3 build.py --bump
import sys as _sys,json as _json
if "--bump" in _sys.argv or "--deploy" in _sys.argv:
    _vp=d+"/version.json";_v=_json.loads(rd(_vp))
    _n=str(_v.get("version","0.0.0")).split(".")
    while len(_n)<3:_n.append("0")
    _n[-1]=str(int(_n[-1])+1)
    _v["version"]=".".join(_n)
    wr(_vp,_json.dumps(_v,ensure_ascii=False,indent=2))
    print("version ->",_v["version"])
# نسخة تطبيق ويندوز (electron/package.json) لازم تساوي version.json — غير كده الـSetup بيطلع باسم قديم
_ep=d+"/electron/package.json"
if os.path.exists(_ep):
    _ej=_json.loads(rd(_ep))
    _vv=_json.loads(rd(d+"/version.json"))["version"]
    if _ej.get("version")!=_vv:
        if "--bump" in _sys.argv or "--deploy" in _sys.argv:
            _ej["version"]=_vv
            wr(_ep,_json.dumps(_ej,ensure_ascii=False,indent=2)+"\n")
            print("electron/package.json ->",_vv)
        else:
            raise SystemExit("build failed: electron/package.json "+str(_ej.get("version"))+" != version.json "+_vv)
h=rd(d+"/index.html")
import re as _re
_TOOLFILES=[];_MANIFEST=[]
_SKIP={"st-core.js","st-fxlib.js","st-export.js","st-alpha.js","st-sound.js","st-tsc.js"}
_SRCLIST=[]
for _m0 in _re.finditer(r'<script src="(st-[^"]+\.js)"></script>',h):
    if _m0.group(1) not in _SRCLIST:_SRCLIST.append(_m0.group(1))
for _f in _SRCLIST:
    if _f in _SKIP:continue
    try:_s=rd(f"{d}/{_f}")
    except Exception:continue
    _m=_re.search(r'(?:const|let|var)\s+ID\s*=\s*"([^"]+)"',_s)
    _r=_re.search(r'STC\.reg\(\{\s*id:\s*(ID|"[^"]+")\s*,\s*name:\s*"([^"]*)"\s*,\s*cat:\s*"([^"]*)"',_s)
    _t=_re.search(r'id:\s*"([^"]+)"\s*,\s*(?:lib:[^,]+,\s*)?(?:libSrc:[^,]+,\s*)?name:\s*"([^"]*)"\s*,\s*cat:\s*"([^"]*)"',_s)
    if _r and _m:
        _tid=_m.group(1) if _r.group(1)=="ID" else _r.group(1).strip('"')
        _MANIFEST.append({"id":_tid,"file":_f,"name":_r.group(2),"cat":_r.group(3)})
    elif _t:
        _MANIFEST.append({"id":_t.group(1),"file":_f,"name":_t.group(2),"cat":_t.group(3)})
    else:
        continue
    _TOOLFILES.append(_f)
print("tools in manifest:",len(_MANIFEST))
for _extra in ("shell2.html","tl2.js","i18n.js","tl2_prev.jpg","kf2.js","shell2_tools.js","toolclip.js","toolman.js","play.js","bus.js","st-bgcut.js"):
    try:
        wr(f"{o}/{_extra}",rd(f"{d}/{_extra}"))
    except Exception as _e:
        print("skip",_extra,_e)
for f in ("vendor/anime.min.js","vendor/tween.min.js","vendor/kute.min.js","vendor/lottie.min.js","vendor/lame.min.js","vendor/webm-muxer.js","vendor/wbicons.js","icons.js","ds.js","wb.js","vendor/opentype.min.js","vendor/gsap.min.js","anim.js","camera.js","quran.js","effects.js","sbdesign.js","sbprefabs.js","sbscenes.js","char2d.js","avatar2d.js","uilayout.js","sbfig3d.js","scenebuild.js","gltrans.js","mp4muxer.js","expsess.js","app.js","modload.js","mods.js","a12.js","audiofx.js","mg.js","mp.js","cv.js","presets.js","st-core.js","animimg.js","toolmedia.js","studio.js","tlgest.js","st-carousel3d.js","st-charts.js","st-datanews.js","st-datacmp.js","st-datachips.js","st-fxlib.js","st-motion.js","st-objects3d.js","st-map.js","geo-ne.js","st-geo.js","st-social.js","st-socialsim.js","st-alpha.js","st-sound.js","st-export.js","st-tsc.js","uxclose.js","st-stickman.js","st-card.js","st-handwrite.js","cardpresets.js","world.js","alley.js","alley_parallax.js","alley_scene.js","st-world.js","st-rig2d.js","st-templates.js","st-styles.js","st-svg.js","st-prewarm.js","st-char3d.js","st-toon2d.js","render-queue.js","chime.js","keyhelp.js","lumakey.js","ckey.js","efx.js","marq.js","hdrc.js","split.js","tlbars.js","drag.js","fxmenu.js","nav.js","trans2.js","trans3.js","trans4.js","sect.js","fxall.js","lib.js","qmode.js","audio-panel.js","grade.js","scopes.js","fxchain.js","gradeassist.js","subjectmask.js","amask.js","ffimp.js","stock.js","proxy.js","pvzoom.js","mb.js","projinfo.js","pstore.js","tpl-spec.js","tpl-camera.js","tpl-board.js","tpl-text.js","tpl-store.js","tpl-ui.js","vmask.js","cam3d.js","cam3presets.js","worklog.js","depthstack.js","expguard.js","expres.js","physx.js","cards.js","card3d.js","settings.js","perf.js","errlog.js","fxpack.js","fxpackui.js","p2d.js","st-particles.js","edit2.js","edit3.js","edit4.js","edit5.js","edit6.js","edit7.js","edit8.js","draw.js","edit9.js","viz.js","edit10.js","kfx.js","matte.js","mpath.js","kcurve.js","assx.js","sizeest.js","lutx.js","scenedet.js","autocut.js","beats.js","noise.js","remux.js","freeze.js","groups.js","safeareas.js","nested.js","parent.js","volband.js","afxcopy.js","speedpanel.js","fxpick.js","hslsec.js","tonemap.js","codeanim.js","voice.js","cpp3d-fx.js","cpp3d-fx2.js","st-cpp3d.js","allnav.js"):
    _op=f"{o}/{f}";os.makedirs(os.path.dirname(_op),exist_ok=True)
    wr(_op,rd(f"{d}/{f}"))
    if f in _TOOLFILES:
        h=h.replace(f'<script src="{f}"></script>','')
    else:
        h=h.replace(f'<script src="{f}"></script>',f'<script defer src="{f}"></script>')
# ملفات ثنائية (wasm/model) — نسخ مباشر بدون قراءة نصية
import shutil as _sh
for _b in ("vendor/mp/wasm/vision_wasm_internal.wasm","vendor/mp/wasm/vision_wasm_internal.js"):
    try:
        _dst=f"{o}/{_b}";os.makedirs(os.path.dirname(_dst),exist_ok=True)
        _sh.copyfile(f"{d}/{_b}",_dst);print("bin",_b)
    except Exception as _e:
        print("skip-bin",_b,_e)
wr(o+"/toolman.js","window.TOOLMAN="+_json.dumps(_MANIFEST,ensure_ascii=False)+";\n")
h=h.replace('<script defer src="studio.js"></script>','<script defer src="toolman.js"></script>\n<script defer src="studio.js"></script>')
if 'toolman.js' not in h:
    h=h.replace('</body>','<script src="toolman.js"></script>\n</body>')
wr(o+"/index.html",h)
sw=rd(d+"/sw.js").replace('"app.js","effects.js",','')
wr(o+"/sw.js",sw)
import shutil
try:
    shutil.copyfile(d+"/vendor/mediabunny.min.mjs",o+"/vendor/mediabunny.min.mjs")
except Exception as _e:
    print("mediabunny copy skipped:",_e)
# mediapipe (wasm 15 ميجا + الموديلات) مش بيتحط في البناء: بيتحمّل من https://goby-app.pages.dev/mp/ أول استخدام
# opencv.js (١٠ ميجا) مش بيتحط في البناء: بيتحمّل من https://goby-app.pages.dev/cv/ أول استخدام
import glob
# خطوط وأعلام وأيقونات محزومة محليًا (مفيش أي تحميل من النت وقت التشغيل)
for _d in ("vendor/fonts","vendor/flags","vendor/sicons"):
    _src=os.path.join(d,_d); _dst=os.path.join(o,_d)
    if os.path.isdir(_src):
        os.makedirs(_dst,exist_ok=True)
        for _f in os.listdir(_src):
            _p=os.path.join(_src,_f)
            if os.path.isfile(_p): shutil.copyfile(_p,os.path.join(_dst,_f))
os.makedirs(o+"/vendor/ffmpeg",exist_ok=True)
for _f in os.listdir(d+"/vendor/ffmpeg"):
    if os.path.isfile(d+"/vendor/ffmpeg/"+_f): shutil.copyfile(d+"/vendor/ffmpeg/"+_f,o+"/vendor/ffmpeg/"+_f)
# ffmpeg core (٣٢ ميجا wasm) مش بيتحط في البناء: بيتحمّل من unpkg/jsdelivr (نفس الملف بالبايت) وبيتكاش سنة كاملة
for _f in ("afxworker.js",):
    shutil.copyfile(d+"/"+_f,o+"/"+_f)
for _g in glob.glob(d+"/*.png")+glob.glob(d+"/*.ico")+glob.glob(d+"/*.jpg"):
    shutil.copyfile(_g,o+"/"+os.path.basename(_g))
os.makedirs(o+"/assets/icons",exist_ok=True)
# fxpack مش بيتحط في البناء: بيتحمّل من https://goby-app.pages.dev/ أول استخدام وبيتخزن في المتصفح (وفّر ١٦٧ ميجا من المثبّت)
for _sub in ("icons","tex512","packs","tex","plates","sfx","music","particles","models3d","paper","cpp3d"):
    _sd=d+"/assets/"+_sub
    if os.path.isdir(_sd):
        for _root,_dirs,_fs in os.walk(_sd):
            _rel=os.path.relpath(_root,_sd);_dst=os.path.join(o,"assets",_sub) if _rel=="." else os.path.join(o,"assets",_sub,_rel)
            os.makedirs(_dst,exist_ok=True)
            for _f in _fs: shutil.copyfile(os.path.join(_root,_f),os.path.join(_dst,_f))
os.makedirs(o+"/assets/fonts",exist_ok=True)
if os.path.isdir(d+"/assets/fonts"):
    for _f in os.listdir(d+"/assets/fonts"): shutil.copyfile(d+"/assets/fonts/"+_f,o+"/assets/fonts/"+_f)
if os.path.exists(d+"/assets/CREDITS-assets.md"): shutil.copyfile(d+"/assets/CREDITS-assets.md",o+"/assets/CREDITS-assets.md")
os.makedirs(o+"/sound",exist_ok=True)
if os.path.isdir(d+"/sound"):
    for _root,_dirs,_fs in os.walk(d+"/sound"):
        _rel=os.path.relpath(_root,d+"/sound")
        _dst=o+"/sound" if _rel=="." else os.path.join(o,"sound",_rel)
        os.makedirs(_dst,exist_ok=True)
        for _f in _fs: shutil.copyfile(os.path.join(_root,_f),os.path.join(_dst,_f))
# المشاريع التجريبية (أزرار «ساخر/وثائقي/سريع»): كانت موجودة في docs/ بس، فالتشغيل من
# جذر المستودع وفي نسخة dist كان بيرجّع 404 ويفتح مشروع فاضي. بقت جزء من البناء.
os.makedirs(o+"/demo",exist_ok=True)
if os.path.isdir(d+"/demo"):
    for _f in os.listdir(d+"/demo"):
        if _f.endswith(".gobyproj"): shutil.copyfile(d+"/demo/"+_f,o+"/demo/"+_f)
    print("demo projects:",len([f for f in os.listdir(o+"/demo") if f.endswith(".gobyproj")]))
os.makedirs(o+"/vendor/three",exist_ok=True)
for _f in os.listdir(d+"/vendor/three"):
    shutil.copyfile(d+"/vendor/three/"+_f,o+"/vendor/three/"+_f)
for _d in ("three3","models","asr"):
    _src=d+"/vendor/"+_d
    if not os.path.isdir(_src): continue
    for _root,_dirs,_fs in os.walk(_src):
        _rel=os.path.relpath(_root,_src)
        _dst=os.path.join(o,"vendor",_d) if _rel=="." else os.path.join(o,"vendor",_d,_rel)
        os.makedirs(_dst,exist_ok=True)
        for _f in _fs:
            if _d=="asr" and _f in ("ort-wasm-simd-threaded.jsep.wasm","transformers.min.js"): continue
            shutil.copyfile(os.path.join(_root,_f),os.path.join(_dst,_f))
# كتالوجات الخامات (محلي + قائمة الكتالوجات البعيدة)
try:
    os.makedirs(o+"/stock",exist_ok=True)
    for _f in ("catalog.json","sources.json"):
        if os.path.exists(d+"/stock/"+_f): shutil.copyfile(d+"/stock/"+_f,o+"/stock/"+_f)
except Exception as _e:
    print("stock copy skipped:",_e)
for f in ("version.json","manifest.json","_headers","TERMS.md"): wr(f"{o}/{f}",rd(f"{d}/{f}"))
if os.path.exists(d+"/rig3d-human.html"): shutil.copyfile(d+"/rig3d-human.html",o+"/rig3d-human.html")
print(os.listdir(o))

# حزمة الشخصية 2D: أصول بتتحمّل من الموقع مرة واحدة وتتخزن على الجهاز (مش جوّه الـAPK)
if os.path.isdir(d+"/assets/char"):
    import shutil as _shc
    _shc.copytree(d+"/assets/char",o+"/assets/char",dirs_exist_ok=True)

# كل ملف <script src> محلي في index.html أو shell2.html لازم يتحط في dist.
# لو موجود في الجذر ننسخه، ولو مش موجود في الاتنين البناء يفشل بدل ما النقص يظهر في الـasar.
import re as _re2
_copied=[];_miss=[]
for _h in ("index.html","shell2.html"):
    try: _ht=open(os.path.join(d,_h),encoding="utf-8").read()
    except Exception: continue
    for _src in _re2.findall(r'<script[^>]+src="([^"]+)"',_ht):
        if _src.startswith(("http","//","data:")): continue
        _clean=_src.split("?")[0]
        _dstf=os.path.join(o,_clean); _srcf=os.path.join(d,_clean)
        if os.path.exists(_dstf) and os.path.getmtime(_dstf)>=os.path.getmtime(_srcf): continue
        if os.path.exists(_srcf):
            os.makedirs(os.path.dirname(_dstf),exist_ok=True); wr(_dstf,rd(_srcf)); _copied.append(_clean)
        else: _miss.append(_h+" -> "+_src)
if _copied: print("script copies into dist:",len(_copied),sorted(set(_copied)))
if _miss:
    print("MISSING FROM DIST (referenced by html, not found at root either):")
    for _m in _miss: print("  ",_m)
    raise SystemExit("build failed: files referenced by html are missing")
print("script check ok: every local script in index.html/shell2.html is in dist")
# كل مجلد أصول بتستخدمه موديولات الواجهة لازم يوصل للـ dist بنفس عدد الملفات
for _sub in ("plates","sfx"):
    _sd=d+"/assets/"+_sub
    if os.path.isdir(_sd):
        _want=len([f for f in os.listdir(_sd) if os.path.isfile(os.path.join(_sd,f))])
        _dd=o+"/assets/"+_sub
        _got=len([f for f in os.listdir(_dd) if os.path.isfile(os.path.join(_dd,f))]) if os.path.isdir(_dd) else 0
        if _got!=_want:
            print("ASSET MISMATCH:",_sub,"want",_want,"got",_got)
            raise SystemExit("build failed: assets/"+_sub+" is not fully copied into dist")
        print("assets check ok:",_sub,_got,"files")

# خدمة الصوت المحلية: ملفات السيرفر بتتنسخ جنب بايثون المرفق (بيتجهّز في الـCI)
import shutil as _sh
_ts=os.path.join("electron","tts-service")
os.makedirs(_ts,exist_ok=True)
for _f in ("server.py","requirements.txt","LICENSE-model.txt","README.md","start.bat","setup.bat"):
    _sh.copyfile(os.path.join("tts",_f),os.path.join(_ts,_f))
os.makedirs(os.path.join("electron","tts-python"),exist_ok=True)
_ph=os.path.join("electron","tts-python","README.txt")
if not os.path.exists(_ph): open(_ph,"w").write("Embedded Python for the local TTS sidecar is installed here by CI.\n")

# ختم النسخة اللي الكود اتبني منها جوّه app.js — البرنامج بيعرضها ويقارنها بـversion.json
try:
    _bv=_json.loads(rd(d+"/version.json"))["version"]
    _ap=os.path.join(o,"app.js");_src=rd(_ap)
    if not _src.startswith("window.BUILD_VERSION="):
        wr(_ap,'window.BUILD_VERSION="'+_bv+'";\n'+_src)
    print("build version stamped:",_bv)
except Exception as _e:
    raise SystemExit("build failed: cannot stamp BUILD_VERSION: "+str(_e))
# النشر: bump + بناء + نسخ على docs (Pages بيخدم من docs/ مش من الجذر)
if "--deploy" in _sys.argv:
    import shutil as _sh
    _dd=d+"/docs";os.makedirs(_dd,exist_ok=True)
    for _f in sorted(os.listdir(o)):
        _sp=os.path.join(o,_f);_dp=os.path.join(_dd,_f)
        if os.path.isdir(_sp): _sh.copytree(_sp,_dp,dirs_exist_ok=True)
        else: _sh.copyfile(_sp,_dp)
    print("docs synced from dist — ready to push")
    # تطبيق ويندوز بيحزم electron/app — لازم يبقى نفس البناء اللايف مش نسخة قديمة
    _ea=d+"/electron/app";os.makedirs(_ea,exist_ok=True)
    for _f in sorted(os.listdir(o)):
        _sp=os.path.join(o,_f);_dp=os.path.join(_ea,_f)
        if os.path.isdir(_sp): _sh.copytree(_sp,_dp,dirs_exist_ok=True)
        else: _sh.copyfile(_sp,_dp)
    print("electron/app synced from dist")
