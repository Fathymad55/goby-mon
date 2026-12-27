#!/bin/bash
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg GOBY_SCRIPT=1
Xvfb :89 -screen 0 1280x800x24 >/tmp/x89.log 2>&1 &
X=$!
sleep 2
DISPLAY=:89 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m8 >/tmp/a89.log 2>&1 &
A=$!
sleep 13
DISPLAY=:89 xwd -root -silent > /tmp/b1.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/b1.xwd /downloads/goby-native/117-probe-mask.png >/dev/null 2>&1
kill $A $X 2>/dev/null
