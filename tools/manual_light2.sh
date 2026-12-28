#!/bin/bash
# A manual round on the real app with the mouse: turn the light on with its own
# button, then drag the sun across the picture. Real window, real events.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":97"
OUT="/downloads/goby-native"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1920x1080x24 >/tmp/x97.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual2.log 2>&1 &
APID=$!
sleep 10

shot() { DISPLAY=$DISP xwd -root -silent > /tmp/shot.xwd 2>/dev/null; python3 tools/xwd2png.py /tmp/shot.xwd "$OUT/$1" >/dev/null; }

shot 271-light-off.png

# 1) press the light button on the canvas toolbar (its own chip, by hand)
DISPLAY=$DISP xdotool mousemove 718 93 sleep 0.2 click 1
sleep 1.2
shot 272-light-on.png

# 2) drag the sun from where it starts to the upper right
DISPLAY=$DISP xdotool mousemove 785 284 sleep 0.2 mousedown 1 sleep 0.2
for x in 820 860 900 950 1000 1040; do
  DISPLAY=$DISP xdotool mousemove $x $((284 - (x - 785) / 5)) sleep 0.08
done
DISPLAY=$DISP xdotool mouseup 1
sleep 1.0
shot 273-light-dragged.png

echo "done; app pid $APID"
kill $APID 2>/dev/null
