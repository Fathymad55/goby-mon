#!/usr/bin/env bash
# android/local_apk.sh — build, sign and publish the Android APK for the newest v* release.
# Runs on this machine (no GitHub secrets, no Gradle): aapt2 + javac + d8 + zipalign + apksigner.
# Usage: bash android/local_apk.sh [--tag vX.Y.Z] [--force] [--dry-run] [--asset-name NAME]
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
REPO="Fathymad55/goby-mon"
EXPECTED_SHA256="0e68617e2b9293e63a6569cc73fa92f903f7ccf5c84ccce610caf0defa1c9758"
EXPECTED_DISPLAY="0E:68:61:7E:2B:92:93:E6:3A:65:69:CC:73:FA:92:F9:03:F7:CC:F5:C8:4C:CC:E6:10:CA:F0:DE:FA:1C:97:58"
SDK="$HOME/sdk"
ASSET="Goby-mon.apk"
TAG=""; FORCE=0; DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --tag) TAG="$2"; shift 2;;
    --force) FORCE=1; shift;;
    --dry-run) DRY=1; shift;;
    --asset-name) ASSET="$2"; shift 2;;
    *) echo "unknown arg: $1" >&2; exit 2;;
  esac
done

TOKEN="$(cat "$HOME"/.vault/github-token-goby-mon-pat-*/password | tr -d '\n')"
API="https://api.github.com/repos/$REPO"
auth=(-H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json")

api() { curl -sS "${auth[@]}" "$@"; }

# 1. which tag
if [ -z "$TAG" ]; then
  # newest v* tag; the release object itself appears a few minutes later
  TAG="$(api "$API/tags?per_page=100" | python3 -c 'import sys,json,re
vs=[t["name"] for t in json.load(sys.stdin) if re.match(r"^v[0-9]+[.][0-9]+[.][0-9]+$", t["name"])]
vs.sort(key=lambda v:[int(x) for x in v[1:].split(".")])
print(vs[-1] if vs else "")')"
fi
[ -n "$TAG" ] || { echo "no release found"; exit 0; }
# the Windows job creates the release a few minutes after the tag is pushed: wait for it
REL_ID=""; REL_JSON=""
for i in $(seq 1 30); do
  REL_JSON="$(api "$API/releases/tags/$TAG")"
  REL_ID="$(printf '%s' "$REL_JSON" | python3 -c 'import sys,json
try:
  d=json.load(sys.stdin); print(d.get("id",""))
except Exception: print("")')"
  [ -n "$REL_ID" ] && break
  echo "release $TAG not there yet ($i/30) - waiting 30s"
  sleep 30
done
[ -n "$REL_ID" ] || { echo "release $TAG never appeared"; exit 2; }
HAVE="$(printf '%s' "$REL_JSON" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(1 if any(a["name"]=="'"$ASSET"'" for a in d.get("assets",[])) else 0)')"
echo "tag $TAG (release $REL_ID) asset $ASSET present=$HAVE"
if [ "$HAVE" = "1" ] && [ "$FORCE" = "0" ] && [ "$ASSET" = "Goby-mon.apk" ]; then
  echo "already published - nothing to do"; exit 0
fi

# 2. toolchain (cached in ~/sdk; re-downloaded only if missing)
BT="$SDK/bt/android-14"
AJAR="$(ls -d "$SDK"/platforms/android-*/android.jar 2>/dev/null | sort -V | tail -1 || true)"
JDK="$(ls -d "$SDK"/jdk-* 2>/dev/null | sort -V | tail -1 || true)"
if [ -z "$JDK" ]; then
  echo "fetching JDK 17"
  curl -sL -o /tmp/jdk17.tar.gz "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse"
  mkdir -p "$SDK"; tar -xzf /tmp/jdk17.tar.gz -C "$SDK"; mv "$SDK"/jdk-17* "$SDK/jdk-17"; JDK="$SDK/jdk-17"
fi
if [ ! -x "$BT/apksigner" ]; then
  echo "fetching build-tools r34"
  mkdir -p "$SDK/bt"; curl -sL -o /tmp/bt34.zip https://dl.google.com/android/repository/build-tools_r34-linux.zip
  rm -rf /tmp/bt34 "$BT"; mkdir -p /tmp/bt34; unzip -q -o /tmp/bt34.zip -d /tmp/bt34; cp -r /tmp/bt34/*/ "$BT"
fi
if [ -z "$AJAR" ]; then
  echo "fetching platform android-35"
  mkdir -p "$SDK/platforms/android-35"; curl -sL -o /tmp/plat35.zip https://dl.google.com/android/repository/platform-35_r01.zip
  rm -rf /tmp/plat35; mkdir -p /tmp/plat35; unzip -q -o /tmp/plat35.zip -d /tmp/plat35
  cp "$(find /tmp/plat35 -name android.jar | head -1)" "$SDK/platforms/android-35/android.jar"
  AJAR="$SDK/platforms/android-35/android.jar"
fi
echo "toolchain: $BT | $AJAR | $JDK"
[ "$DRY" = "1" ] && { echo "dry run - stopping before build"; exit 0; }

# 3. build + sign (the repo's own script needs the keystore under ~/keys)
mkdir -p "$HOME/keys"
[ -f "$HOME/keys/goby-mon.jks" ] || { echo "missing ~/keys/goby-mon.jks" >&2; exit 2; }
[ -f "$HOME/keys/goby-mon.pass" ] || { echo "missing ~/keys/goby-mon.pass" >&2; exit 2; }
# the keystore itself must be the shipped one: check before spending a build on it
KSFP="$("$JDK/bin/keytool" -list -v -keystore "$HOME/keys/goby-mon.jks" -storepass "$(cat "$HOME/keys/goby-mon.pass")" 2>/dev/null | grep -m1 'SHA256:' | awk '{print $2}' || true)"
KSHEX="$(printf '%s' "$KSFP" | tr -d ':' | tr 'A-F' 'a-f')"
if [ "$KSHEX" != "$EXPECTED_SHA256" ]; then
  echo "KEYSTORE MISMATCH: keystore certificate is '$KSFP', expected $EXPECTED_DISPLAY - refusing to build or publish" >&2
  exit 5
fi
echo "keystore certificate ok: $KSFP"
git -C "$ROOT" fetch -q origin "+refs/tags/$TAG:refs/tags/$TAG" 2>/dev/null || true
# build from a throwaway worktree at the tag, so the main checkout is never touched
WT="${TMPDIR:-/tmp}/goby-apk-build"
git -C "$ROOT" worktree prune 2>/dev/null || true
rm -rf "$WT"
git -C "$ROOT" worktree add -f "$WT" "$TAG" >/dev/null 2>&1 || { echo "cannot check out $TAG" >&2; exit 3; }
trap 'git -C "$ROOT" worktree remove --force "$WT" >/dev/null 2>&1 || true' EXIT
ANDROID_HOME="$SDK" JAVA_HOME="$JDK" bash "$WT/android/build_apk.sh" > /tmp/local_apk_build.log 2>&1 || { tail -20 /tmp/local_apk_build.log >&2; exit 3; }

APK="$WT/android/build/Goby-mon.apk"
[ -f "$APK" ] || { echo "build produced no APK" >&2; exit 3; }

# 4. signature must match the shipped fingerprint before anything is published
"$BT/apksigner" verify --print-certs "$APK" > /tmp/local_apk_certs.txt 2>&1
GOT="$(grep -m1 'certificate SHA-256 digest' /tmp/local_apk_certs.txt | awk '{print $NF}')"
if [ "$GOT" != "$EXPECTED_SHA256" ]; then
  echo "SIGNATURE MISMATCH: got $GOT expected $EXPECTED_SHA256 - not publishing" >&2; exit 4
fi
SHA="$(sha256sum "$APK" | cut -d' ' -f1)"; BYTES="$(stat -c%s "$APK")"
mkdir -p /tmp/keep-apk && cp "$APK" "/tmp/keep-apk/Goby-mon-$TAG.apk" && echo "kept /tmp/keep-apk/Goby-mon-$TAG.apk"
if [ "${SKIP_UPLOAD:-0}" = "1" ]; then echo "SKIP_UPLOAD: $TAG $BYTES $SHA"; exit 0; fi
echo "signed ok: $BYTES bytes sha256 $SHA cert $EXPECTED_DISPLAY"

# 5. publish as a release asset
UP_OK=0
for try in 1 2; do
  curl -sS -X POST "${auth[@]}" -H "Content-Type: application/vnd.android.package-archive" \
    --data-binary "@$APK" "https://uploads.github.com/repos/$REPO/releases/$REL_ID/assets?name=$ASSET" \
    -o /tmp/local_apk_upload.json || true
  if python3 "$ROOT/android/apk_upload_check.py" "$BYTES"; then UP_OK=1; break; fi
  echo "upload attempt $try failed, retrying" >&2
  sleep 5
done
if [ "$UP_OK" != "1" ]; then
  echo "UPLOAD FAILED: asset not published - keeping the previous android.json" >&2
  exit 5
fi

# 6. publish the update metadata the app reads
git -C "$ROOT" checkout -q main 2>/dev/null || true
python3 - "$ROOT" "$TAG" "$SHA" "$BYTES" <<'PY'
import json, sys, os, datetime
root, tag, sha, size = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
ver = tag.lstrip("v")
p = [int(x) for x in ver.split(".")]
while len(p) < 3: p.append(0)
meta = {"apkVersion": ver, "versionCode": p[0]*1000000+p[1]*1000+p[2],
        "url": "https://github.com/Fathymad55/goby-mon/releases/download/%s/Goby-mon.apk" % tag,
        "stable": "https://github.com/Fathymad55/goby-mon/releases/latest/download/Goby-mon.apk",
        "sha256": sha, "bytes": size,
        "built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
for d in ("docs", "dist"):
    t = os.path.join(root, d)
    if os.path.isdir(t):
        json.dump(meta, open(os.path.join(t, "android.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("metadata:", meta["apkVersion"], meta["bytes"], meta["sha256"][:12])
PY
cp "$ROOT/docs/android.json" "$ROOT/dist/android.json" 2>/dev/null || true
git -C "$ROOT" add docs/android.json dist/android.json 2>/dev/null || true
if ! git -C "$ROOT" diff --cached --quiet; then
  git -C "$ROOT" -c user.name="goby-signer" -c user.email="signer@localhost" commit -q -m "android: signed $TAG APK published ($BYTES bytes, sha256 ${SHA:0:12})"
  git -C "$ROOT" push "https://x-access-token:$TOKEN@github.com/$REPO" main >/dev/null 2>&1 && echo "metadata pushed"
fi
echo "DONE $TAG"
