import os,re
d=os.path.dirname(os.path.abspath(__file__));o=os.path.join(d,"dist");os.makedirs(o,exist_ok=True)
h=open(d+"/index.html").read()
for f in ("vendor/anime.min.js","vendor/tween.min.js","vendor/kute.min.js","vendor/lottie.min.js","vendor/gsap.min.js","anim.js","camera.js","quran.js","effects.js","gltrans.js","mp4muxer.js","app.js"):
    js=open(f"{d}/{f}").read().replace("</script>","<\\/script>")
    h=h.replace(f'<script src="{f}"></script>',"<script>\n"+js+"\n</script>")
open(o+"/index.html","w").write(h)
sw=open(d+"/sw.js").read().replace('"app.js","effects.js",','')
open(o+"/sw.js","w").write(sw)
for f in ("version.json","manifest.json","_headers"):open(f"{o}/{f}","w").write(open(f"{d}/{f}").read())
print(os.listdir(o))
