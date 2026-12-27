#!/bin/bash
# Two stills: a menu open (icons on every row) and the header with its menu icons.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :87 -screen 0 1280x800x24 >/tmp/x87.log 2>&1 &
X=$!
sleep 2
DISPLAY=:87 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m8 --open-menu 4 >/tmp/a87.log 2>&1 &
A=$!
sleep 4
DISPLAY=:87 xwd -root -silent > /tmp/menu.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/menu.xwd /downloads/goby-native/126-menu-icons.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/126-menu-icons.png
