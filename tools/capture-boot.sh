#!/bin/bash
# Starts the app on its own X display and takes one screenshot, so a capture
# step can be checked before a recording is made.
# usage: capture-boot.sh <display> <out.png> [extra app args...]
set -u
DISP="${1:-:96}"
OUT="${2:-/tmp/shot.png}"
shift 2 || true
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
sleep 1
Xvfb "$DISP" -screen 0 1280x800x24 >/tmp/xvfb-capture.log 2>&1 &
sleep 2
DISPLAY="$DISP" ./build/goby-native --media media/opening.mp4 media/second.mp4 "$@" >/tmp/app-capture.log 2>&1 &
sleep 3
DISPLAY="$DISP" xwd -root -silent > /tmp/q.xwd
python3 tools/xwd2png.py /tmp/q.xwd "$OUT" >/dev/null
ls -l "$OUT"
tail -3 /tmp/app-capture.log
