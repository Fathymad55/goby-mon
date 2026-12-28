#!/bin/bash
# The type scale on one full screen, with the new font pair.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :91 -screen 0 1280x800x24 >/tmp/x91.log 2>&1 &
X=$!
sleep 2
DISPLAY=:91 ./build/goby-native --media media/opening.mp4 media/second.mp4 --type-sample >/tmp/type.log 2>&1 &
A=$!
sleep 4
DISPLAY=:91 xwd -root -silent > /tmp/type.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/type.xwd /downloads/goby-native/141-type-sample.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/141-type-sample.png
