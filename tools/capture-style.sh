#!/bin/bash
# Two stills: the old look and the new one, same demo, same moment.
set -u
cd /workspace/goby-native
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
shoot() {
  local out=$1; shift
  Xvfb :88 -screen 0 1280x800x24 >/tmp/x88.log 2>&1 &
  local X=$!
  sleep 2
  DISPLAY=:88 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m8 "$@" >/tmp/a88.log 2>&1 &
  local A=$!
  sleep 5
  DISPLAY=:88 xwd -root -silent > /tmp/style.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/style.xwd "$out" >/dev/null 2>&1
  kill $A $X 2>/dev/null
  sleep 1
}
shoot /downloads/goby-native/122-before.png --style-old
shoot /downloads/goby-native/123-after.png
ls -l /downloads/goby-native/122-before.png /downloads/goby-native/123-after.png
