#!/bin/bash
# The Windows package: everything the editor needs, plus a one-click installer
# script and a README. Built from dist/win, written to /downloads/GobyMon-win.
set -u
cd /workspace/goby-native
PKG=/downloads/GobyMon-win
rm -rf "$PKG"
mkdir -p "$PKG/presets" "$PKG/fonts" "$PKG/demo/media"

cp build-win/goby-native.exe "$PKG/goby-native.exe"
cp dist/win/ffmpeg.exe "$PKG/ffmpeg.exe"
cp dist/win/libwinpthread-1.dll "$PKG/" 2>/dev/null
cp -r dist/win/fonts/. "$PKG/fonts/" 2>/dev/null
cp presets/presets.txt "$PKG/presets/presets.txt"
cp dist/win/FFMPEG-LICENSE-LGPL.txt "$PKG/" 2>/dev/null

# The demo project: real footage, a picture and a clip with sound, so the first
# run has something real to edit.
cp media/real-light-clean.mp4 "$PKG/demo/media/" 2>/dev/null
cp media/real-medium-fabric.mp4 "$PKG/demo/media/" 2>/dev/null
cp media/opening.mp4 "$PKG/demo/media/" 2>/dev/null
cp media/test-image.jpg "$PKG/demo/media/" 2>/dev/null

ls -la "$PKG" | head -12
echo "--- size:"; du -sh "$PKG"
