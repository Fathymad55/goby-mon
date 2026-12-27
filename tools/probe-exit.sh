#!/bin/bash
# Runs the demo for 20 s with tracing on, then reports the app's own exit
# status: a zombie would answer kill -0, so only wait tells the truth.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
export GOBY_SCRIPT=1
export GOBY_TRACE=1
rm -f /tmp/app-trace.log
Xvfb :93 -screen 0 1280x800x24 >/tmp/xvfb93.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=:93 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app-trace.log 2>&1 &
APP=$!
sleep 20
if kill -0 $APP 2>/dev/null; then echo "still running"; else echo "process gone before 20 s"; fi
wait $APP
echo "app exit status: $?"
kill $XVFB 2>/dev/null
awk '{print $2, $4}' /tmp/app-trace.log | uniq -f1 | tail -12
