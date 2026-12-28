#!/bin/bash
# The export dialog, with its presets and the length it will write.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
Xvfb :92 -screen 0 1280x800x24 >/tmp/x92.log 2>&1 &
X=$!
sleep 2
DISPLAY=:92 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-chroma --export-dialog >/tmp/exp.log 2>&1 &
A=$!
sleep 4
DISPLAY=:92 xwd -root -silent > /tmp/exp.xwd 2>/dev/null
python3 tools/xwd2png.py /tmp/exp.xwd /downloads/goby-native/146-export-dialog.png >/dev/null 2>&1
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/146-export-dialog.png
