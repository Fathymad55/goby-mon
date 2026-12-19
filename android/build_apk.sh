#!/usr/bin/env bash
# Builds the Goby mon Android APK from the deployed web build (docs/).
# Toolchain: any Android build-tools + platform jar + JDK 17. No Gradle needed.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$HERE/build"

# ---- toolchain -------------------------------------------------------------
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "${JAVA_HOME}/bin/javac" ]; then
  for c in "$HOME"/sdk/jdk-* /usr/lib/jvm/*; do
    [ -x "$c/bin/javac" ] && { JAVA_HOME="$c"; break; }
  done
fi
export JAVA_HOME
export PATH="$JAVA_HOME/bin:$PATH"

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/sdk}}"
BT="${BUILD_TOOLS:-}"
if [ -z "$BT" ]; then
  if [ -d "$HOME/sdk/bt/android-14" ]; then BT="$HOME/sdk/bt/android-14"
  else BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"; fi
fi
AJAR="${ANDROID_JAR:-}"
if [ -z "$AJAR" ]; then
  if [ -f "$HOME/sdk/plat/android-34/android.jar" ]; then AJAR="$HOME/sdk/plat/android-34/android.jar"
  else AJAR="$(ls -d "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1)"; fi
fi
for f in "$BT/aapt2" "$BT/d8" "$BT/zipalign" "$BT/apksigner" "$AJAR" "$JAVA_HOME/bin/javac"; do
  [ -e "$f" ] || { echo "missing toolchain piece: $f" >&2; exit 2; }
done

# ---- version ---------------------------------------------------------------
VNAME="$(python3 -c "import json;print(json.load(open('$ROOT/version.json'))['version'])")"
VCODE="$(python3 - "$VNAME" <<'PY'
import sys
p=[int(x) for x in sys.argv[1].split('.')]
while len(p)<3: p.append(0)
print(p[0]*1000000+p[1]*1000+p[2])
PY
)"
echo "version $VNAME (code $VCODE)"

# ---- keystore --------------------------------------------------------------
KS="${GOBY_KS:-$HOME/keys/goby-mon.jks}"
KSPASS="${GOBY_KS_PASS:-}"
if [ -z "$KSPASS" ] && [ -f "$HOME/keys/goby-mon.pass" ]; then KSPASS="$(cat "$HOME/keys/goby-mon.pass")"; fi
[ -f "$KS" ] || { echo "missing keystore: $KS" >&2; exit 2; }
[ -n "$KSPASS" ] || { echo "missing keystore password (GOBY_KS_PASS)" >&2; exit 2; }
KSALIAS="${GOBY_KS_ALIAS:-gobymon}"

# ---- stage assets ----------------------------------------------------------
rm -rf "$OUT"
mkdir -p "$OUT/classes" "$OUT/dex" "$HERE/assets"
rm -rf "$HERE/assets/web"
if [ ! -f "$ROOT/docs/index.html" ]; then echo "docs/index.html missing - run: python3 build.py" >&2; exit 2; fi
cp -r "$ROOT/docs" "$HERE/assets/web"
rm -f "$HERE/assets/web/android.json"
# الموديل الكبير للتفريغ (249 ميجا) مش بيتحط في الـAPK — بيخلي التطبيق تقيل؛
# موجود في نسخة الويب والكمبيوتر لحد ما يتأكد إن الموبايل شايله.
rm -rf "$HERE/assets/web/vendor/asr/whisper-small"
rm -rf "$HERE/assets/inject"
cp -r "$HERE/inject" "$HERE/assets/inject"
mkdir -p "$HERE/res/drawable-nodpi"
cp "$ROOT/icon-512.png" "$HERE/res/drawable-nodpi/ic_launcher.png"

sed -e "s/__VCODE__/$VCODE/" -e "s/__VNAME__/$VNAME/" "$HERE/AndroidManifest.xml" > "$OUT/AndroidManifest.xml"

# ---- resources + assets ----------------------------------------------------
"$BT/aapt2" compile --dir "$HERE/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$AJAR" \
  --manifest "$OUT/AndroidManifest.xml" -A "$HERE/assets" "$OUT/res.zip"

# ---- java -> dex -----------------------------------------------------------
find "$HERE/src" -name '*.java' > "$OUT/srcs.txt"
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJAR" -classpath "$AJAR" \
  -d "$OUT/classes" @"$OUT/srcs.txt" 2>&1 | grep -v 'bootstrap class path\|source value 8\|target value 8\|deprecat\|system modules' || true
[ -f "$OUT/classes/com/eftekasat/gobymon/MainActivity.class" ] || { echo "javac produced nothing" >&2; exit 3; }
find "$OUT/classes" -name '*.class' > "$OUT/classlist.txt"
"$BT/d8" --min-api 24 --lib "$AJAR" --output "$OUT/dex" $(cat "$OUT/classlist.txt")
[ -f "$OUT/dex/classes.dex" ] || { echo "d8 produced no dex" >&2; exit 3; }

# ---- package, align, sign --------------------------------------------------
python3 - "$OUT/base.apk" "$OUT/dex/classes.dex" <<'PY'
import sys, zipfile, shutil
apk, dex = sys.argv[1], sys.argv[2]
tmp = apk + ".tmp"
shutil.move(apk, tmp)
with zipfile.ZipFile(tmp) as zin, zipfile.ZipFile(apk, "w", zipfile.ZIP_DEFLATED) as zout:
    for it in zin.infolist():
        zout.writestr(it, zin.read(it.filename))
    zout.write(dex, "classes.dex", zipfile.ZIP_DEFLATED)
import os
os.remove(tmp)
print("packaged", apk)
PY
"$BT/zipalign" -f -p 4 "$OUT/base.apk" "$OUT/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias "$KSALIAS" \
  --ks-pass "pass:$KSPASS" --key-pass "pass:$KSPASS" \
  --v1-signing-enabled true --v2-signing-enabled true --min-sdk-version 24 \
  --out "$OUT/Goby-mon.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT/Goby-mon.apk"

# ---- publish metadata ------------------------------------------------------
python3 - "$OUT/Goby-mon.apk" "$VNAME" "$ROOT" "$VCODE" <<'PY'
import sys, json, hashlib, os
apk, ver, root, vcode = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
h = hashlib.sha256(open(apk, "rb").read()).hexdigest()
size = os.path.getsize(apk)
tag = "v" + ver
meta = {
    "apkVersion": ver,
    "versionCode": vcode,
    "url": "https://github.com/Fathymad55/goby-mon/releases/download/%s/Goby-mon.apk" % tag,
    "stable": "https://github.com/Fathymad55/goby-mon/releases/latest/download/Goby-mon.apk",
    "sha256": h,
    "bytes": size,
    "built": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
for d in (os.path.join(root, "docs"), os.path.join(root, "dist")):
    if os.path.isdir(d):
        with open(os.path.join(d, "android.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
        print("wrote", os.path.join(d, "android.json"))
print(json.dumps(meta, ensure_ascii=False, indent=2))
PY
ls -la "$OUT/Goby-mon.apk"
