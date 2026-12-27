#!/bin/bash
# Captures the chart tool's colour wheel, its full-size preview and the chart
# clip on the timeline, in one run of the app.
set -u
cd /workspace/goby-native
DISP=:94
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
sleep 1
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-shots.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP GOBY_SCRIPT=1 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m6 >/tmp/app-shots.log 2>&1 &
APP=$!
shot() { DISPLAY=$DISP xwd -root -silent > /tmp/q.xwd; python3 tools/xwd2png.py /tmp/q.xwd "$1" >/dev/null; }

sleep 8
DISPLAY=$DISP xdotool mousemove 310 394 click 1     # the selected row's colour swatch
sleep 1
shot /downloads/goby-native/98-chart-colour.png
DISPLAY=$DISP xdotool mousemove 310 394 click 1     # close the wheel
sleep 1
DISPLAY=$DISP xdotool mousemove 268 208 click 1     # full-size
sleep 1
shot /downloads/goby-native/99-chart-fullsize.png
DISPLAY=$DISP xdotool mousemove 924 84 click 1      # back
sleep 1
sleep 9
shot /downloads/goby-native/100-chart-clip.png

kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null
ls -l /downloads/goby-native/98-chart-colour.png /downloads/goby-native/99-chart-fullsize.png /downloads/goby-native/100-chart-clip.png
