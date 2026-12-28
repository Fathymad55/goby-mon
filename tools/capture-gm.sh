#!/bin/bash
# One still of the header after the rename, so the name is seen where people read it.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :89 -screen 0 1280x800x24 >/tmp/x89.log 2>&1 &
X=$!
sleep 2
GOBY_SCRIPT=1 DISPLAY=:89 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-chroma >/tmp/gm.log 2>&1 &
A=$!
sleep 5
DISPLAY=:89 xwd -root -silent > /tmp/gm.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/gm.xwd /downloads/goby-native/139-gm-header.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/139-gm-header.png
