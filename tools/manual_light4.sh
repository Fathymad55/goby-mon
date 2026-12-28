#!/bin/bash
# Manual round, step 4: the light's colour swatches, by mouse.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":99"
OUT="/downloads/goby-native"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1920x1080x24 >/tmp/x99.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual4.log 2>&1 &
APID=$!
sleep 10

shot() { DISPLAY=$DISP xwd -root -silent > /tmp/shot.xwd 2>/dev/null; python3 tools/xwd2png.py /tmp/shot.xwd "$OUT/$1" >/dev/null; }

# light on
DISPLAY=$DISP xdotool mousemove 718 93 sleep 0.2 click 1
sleep 1.0
# sun to the right and up
DISPLAY=$DISP xdotool mousemove 785 284 sleep 0.2 mousedown 1 sleep 0.2
for x in 830 880 930 980 1030; do DISPLAY=$DISP xdotool mousemove $x $((284 - (x - 785) / 4)) sleep 0.08; done
DISPLAY=$DISP xdotool mouseup 1
sleep 0.6
shot 278-light-warm.png
# pink swatch
DISPLAY=$DISP xdotool mousemove 1482 240 sleep 0.2 click 1
sleep 0.9
shot 279-light-pink.png
# blue swatch
DISPLAY=$DISP xdotool mousemove 1452 240 sleep 0.2 click 1
sleep 0.9
shot 280-light-blue.png

echo "done"
kill $APID 2>/dev/null
