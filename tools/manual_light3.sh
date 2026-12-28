#!/bin/bash
# A manual round on the real app, with the mouse only: turn the light on with its
# own button, drag the sun, drag the intensity slider, pick a colour. Real window,
# real events, real media. Every step is captured.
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
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual3.log 2>&1 &
APID=$!
sleep 10

shot() { DISPLAY=$DISP xwd -root -silent > /tmp/shot.xwd 2>/dev/null; python3 tools/xwd2png.py /tmp/shot.xwd "$OUT/$1" >/dev/null; }

# 1) the light button on the canvas toolbar
DISPLAY=$DISP xdotool mousemove 718 93 sleep 0.2 click 1
sleep 1.2
shot 274-light-panel.png

# 2) drag the sun to the right and up
DISPLAY=$DISP xdotool mousemove 785 284 sleep 0.2 mousedown 1 sleep 0.2
for x in 830 880 930 980 1030; do
  DISPLAY=$DISP xdotool mousemove $x $((284 - (x - 785) / 4)) sleep 0.08
done
DISPLAY=$DISP xdotool mouseup 1
sleep 0.8
shot 275-light-dragged.png

# 3) drag the intensity slider in the inspector (right panel, its own row)
#    the row sits under the light section: find it by dragging inside the panel
DISPLAY=$DISP xdotool mousemove 1380 128 sleep 0.2 mousedown 1 sleep 0.2
for x in 1400 1420 1440 1455; do DISPLAY=$DISP xdotool mousemove $x 128 sleep 0.08; done
DISPLAY=$DISP xdotool mouseup 1
sleep 0.8
shot 276-intensity-dragged.png

# 4) a colour swatch
DISPLAY=$DISP xdotool mousemove 1250 205 sleep 0.2 click 1
sleep 0.8
shot 277-colour.png

echo "done; app pid $APID"
kill $APID 2>/dev/null
