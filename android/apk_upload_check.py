import json, sys
want = int(sys.argv[1]) if len(sys.argv) > 1 else 0
try:
    d = json.load(open("/tmp/local_apk_upload.json"))
except Exception as e:
    print("upload response unreadable:", e)
    sys.exit(1)
ok = bool(d.get("id")) and d.get("size") == want
print("uploaded:", d.get("name"), d.get("size"), d.get("state"), d.get("browser_download_url") or d.get("message"))
sys.exit(0 if ok else 1)
