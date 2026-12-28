#!/bin/bash
# Two stills of the colour key: the take as it arrives, and after the key and
# one hand-drawn clean-up region. Same window, same frame, so they compare.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
mkdir -p /downloads/goby-native
shot() {  # $1 = seconds to wait, $2 = output
  DISPLAY=:88 xwd -root -silent > /tmp/chroma.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/chroma.xwd "$2" >/dev/null 2>&1
}
Xvfb :88 -screen 0 1280x800x24 >/tmp/x88.log 2>&1 &
X=$!
sleep 2
GOBY_SCRIPT=1 DISPLAY=:88 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-chroma >/tmp/c88.log 2>&1 &
A=$!
sleep 4
shot 0 /downloads/goby-native/133-chroma-before.png
sleep 12
shot 0 /downloads/goby-native/134-chroma-after.png
kill $A $X 2>/dev/null
ls -l /downloads/goby-native/133-chroma-before.png /downloads/goby-native/134-chroma-after.png
