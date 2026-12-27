#!/bin/bash
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
export GOBY_SCRIPT=1
Xvfb :92 -screen 0 1280x800x24 >/tmp/xvfb92.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=:92 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app92.log 2>&1 &
APP=$!
sleep 14
DISPLAY=:92 xwd -root -silent > /tmp/a1.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/a1.xwd /downloads/goby-native/104-step4.png >/dev/null 2>&1
sleep 5
DISPLAY=:92 xwd -root -silent > /tmp/a2.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/a2.xwd /downloads/goby-native/105-step5.png >/dev/null 2>&1
kill $APP $XVFB 2>/dev/null
md5sum /downloads/goby-native/104-step4.png /downloads/goby-native/105-step5.png
