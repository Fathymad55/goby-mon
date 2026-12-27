#!/bin/bash
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
pkill -f "build/goby-native --media" >/dev/null 2>&1; pkill -f "Xvfb :97" >/dev/null 2>&1
sleep 1
Xvfb :97 -screen 0 1280x800x24 >/tmp/xvfb7.log 2>&1 &
sleep 2
DISPLAY=:97 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m6 >/tmp/app7.log 2>&1 &
sleep 3
DISPLAY=:97 xdotool mousemove 713 97 click 1
sleep 1
DISPLAY=:97 xwd -root -silent > /tmp/q2.xwd
python3 tools/xwd2png.py /tmp/q2.xwd /tmp/chart-1.png >/dev/null
ls -l /tmp/chart-1.png
