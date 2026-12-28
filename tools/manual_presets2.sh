#!/bin/bash
# Manual round, step 2: apply the candle preset with a click.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":104"
OUT="/downloads/goby-native"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1920x1080x24 >/tmp/x104.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual6.log 2>&1 &
APID=$!
sleep 10

shot() { DISPLAY=$DISP xwd -root -silent > /tmp/shot.xwd 2>/dev/null; python3 tools/xwd2png.py /tmp/shot.xwd "$OUT/$1" >/dev/null; }

shot 282-before-preset.png
DISPLAY=$DISP xdotool mousemove 700 400 sleep 0.2 key p
sleep 1.0
# click the candle row (fourth in the light list)
DISPLAY=$DISP xdotool mousemove 1100 405 sleep 0.2 click 1
sleep 1.2
shot 283-after-candle.png
# and the studio one, to show a second look
DISPLAY=$DISP xdotool mousemove 700 400 sleep 0.2 key p
sleep 0.9
DISPLAY=$DISP xdotool mousemove 1100 435 sleep 0.2 click 1
sleep 1.2
shot 284-after-studio.png

echo done
kill $APID 2>/dev/null
