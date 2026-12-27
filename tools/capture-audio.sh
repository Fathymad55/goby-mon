#!/bin/bash
set -u
cd /workspace/goby-native
DISP=:93
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
sleep 1
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-audio.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m6 >/tmp/app-audio.log 2>&1 &
APP=$!
sleep 3
DISPLAY=$DISP xdotool mousemove 400 583 click 1
sleep 1
DISPLAY=$DISP xwd -root -silent > /tmp/q.xwd
python3 tools/xwd2png.py /tmp/q.xwd /downloads/goby-native/101-audio-strips.png >/dev/null
kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null
ls -l /downloads/goby-native/101-audio-strips.png
