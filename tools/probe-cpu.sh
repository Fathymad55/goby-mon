#!/bin/bash
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
export GOBY_SCRIPT=1
Xvfb :91 -screen 0 1280x800x24 >/tmp/xvfb91.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=:91 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app91.log 2>&1 &
APP=$!
sleep 24
A=$(awk '{print $14+$15}' /proc/$APP/stat)
sleep 3
B=$(awk '{print $14+$15}' /proc/$APP/stat)
echo "cpu ticks at 24s=$A at 27s=$B delta=$((B-A))"
kill $APP $XVFB 2>/dev/null
