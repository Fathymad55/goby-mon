# Goby mon — Android APK

Wrapper shell that runs the **same web build** the site serves, offline, with phone file saving and an in-app update path.

## Build

```bash
python3 build.py          # refresh dist/ if you changed web sources
bash android/build_apk.sh # -> android/build/Goby-mon.apk (+ docs/android.json)
```

Needs: JDK 17, Android `build-tools` (aapt2, d8, zipalign, apksigner) and one `platforms/android-*/android.jar`.
No Gradle. The script finds them under `$ANDROID_HOME`, or `$HOME/sdk/{bt,plat}` here.

Signing key: `$GOBY_KS` (default `$HOME/keys/goby-mon.jks`, alias `gobymon`) and `$GOBY_KS_PASS`.
The key is backed up in the owner's Google Drive folder "Goby mon APK signing key".
**Every future APK must be signed with that same key**, otherwise Android refuses to install it over the existing app.

## What the shell does

- Serves `docs/` from a loopback HTTP server on a **fixed port (8731)** so `localStorage` and `IndexedDB` keep the same origin across launches, which keeps the user's projects.
- `sw.js` is deliberately 404'd: a cached service worker would serve stale files after an update.
- Exposes `window.AndroidApp` with the contract `app.js` already uses: `beginSave` / `appendChunk` / `finishSave`, `pickFontFolder`, `loadSavedFonts`.
- Injects `inject/update.js`, which also routes every `<a download>` blob export (PNG, SRT, presets, frames zip, studio exports) through the same save bridge.
- Checks `https://fathymad55.github.io/goby-mon/android.json` on launch. If `apkVersion` is newer than the installed `versionName`, it shows a bar; the button downloads the APK and opens the system installer.

## Versioning

`versionName` comes from `version.json` (web version) and `versionCode` is derived from it (`0.99.85` -> `99085`), so it only ever goes up.
Publish `Goby-mon.apk` as an asset on the matching `v<version>` release: `releases/latest/download/Goby-mon.apk` then always points at the newest one.
`.github/workflows/build-android.yml` does this on `v*` tags, but it stays dormant until the `GOBY_KEYSTORE_B64` and `GOBY_KEYSTORE_PASS` repo secrets exist.
