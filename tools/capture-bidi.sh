#!/bin/bash
# Captures the properties panel header after the scripted insert, so the mixed
# Arabic/digit line can be checked in the running app.
set -u
cd /workspace/goby-native
DISP=:95
OUT=${1:-/downloads/goby-native/95-bidi-after.png}
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
sleep 1
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-bidi.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP GOBY_SCRIPT=1 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m6 >/tmp/app-bidi.log 2>&1 &
APP=$!
sleep 26
DISPLAY=$DISP xwd -root -silent > /tmp/q.xwd
python3 tools/xwd2png.py /tmp/q.xwd "$OUT" >/dev/null
kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null
ls -l "$OUT"
