#!/bin/bash
# A full 1920x1080 screenshot of the whole window, for the shape review.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :93 -screen 0 1920x1080x24 >/tmp/x93.log 2>&1 &
X=$!
sleep 2
GOBY_SCRIPT=1 DISPLAY=:93 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-chroma --size 1920 1080 >/tmp/full.log 2>&1 &
A=$!
sleep 12
DISPLAY=:93 xwd -root -silent > /tmp/full.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/full.xwd /downloads/goby-native/147-full-1920.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/147-full-1920.png
