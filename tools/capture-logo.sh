#!/bin/bash
# The logo candidates on their own, before anything is applied.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :90 -screen 0 1280x800x24 >/tmp/x90.log 2>&1 &
X=$!
sleep 2
DISPLAY=:90 ./build/goby-native --media media/opening.mp4 media/second.mp4 --logo-sample >/tmp/logo.log 2>&1 &
A=$!
sleep 4
DISPLAY=:90 xwd -root -silent > /tmp/logo.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/logo.xwd /downloads/goby-native/140-logo-sample.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/140-logo-sample.png
