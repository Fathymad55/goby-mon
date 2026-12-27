#!/bin/bash
# One still of the style proposal over the real window.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :88 -screen 0 1280x800x24 >/tmp/x88.log 2>&1 &
X=$!
sleep 2
DISPLAY=:88 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m8 --style-sample >/tmp/a88.log 2>&1 &
A=$!
sleep 5
DISPLAY=:88 xwd -root -silent > /tmp/style.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/style.xwd /downloads/goby-native/120-style-proposal.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/120-style-proposal.png
