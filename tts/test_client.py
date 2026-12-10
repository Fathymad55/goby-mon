import json, time, urllib.request
BASE="http://127.0.0.1:3900"
def post(payload):
    data=json.dumps(payload).encode()
    req=urllib.request.Request(BASE+"/tts", data=data, headers={"Content-Type":"application/json"})
    t=time.time()
    with urllib.request.urlopen(req, timeout=110) as r:
        body=r.read(); hdr=dict(r.headers)
    return body, hdr, time.time()-t
h=json.load(urllib.request.urlopen(BASE+"/health", timeout=10))
print("HEALTH", json.dumps(h, ensure_ascii=False)[:300], flush=True)
sentence="أهلاً بيك في جوبي مون. الكلام ده بيتولد على جهازك، من غير إنترنت ومن غير مفتاح."
for v in ["M1","M3","F1","F3"]:
    body,hdr,wall=post({"text":sentence,"voice":v,"lang":"ar"})
    open(f"/downloads/supertonic-test/service-{v}.wav","wb").write(body)
    print(f"{v}: {len(body)/1024:.0f}KB wall={wall:.2f}s gen={hdr.get('X-Gen-Seconds')} audio={hdr.get('X-Audio-Seconds')} rtf={hdr.get('X-RTF')}", flush=True)
long_text=(sentence+" ")*4
body,hdr,wall=post({"text":long_text,"voice":"M1","lang":"ar"})
open("/downloads/supertonic-test/service-long.wav","wb").write(body)
print("long:", len(long_text), "chars wall", round(wall,2), "gen", hdr.get('X-Gen-Seconds'), "audio", hdr.get('X-Audio-Seconds'), "rtf", hdr.get('X-RTF'), flush=True)
