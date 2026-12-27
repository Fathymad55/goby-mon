#!/bin/bash
# Same shape as the recorder, but it also says whether the app was still alive
# at each second, so a frozen frame is not mistaken for a frozen app.
set -u
cd /workspace/goby-native
DISP=:94
SHOTDIR=/downloads/goby-native
FRAMES=/workspace/tmp/frames-probe
FPS=4
SECONDS_TO_RUN=17
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg

pkill -f "Xvfb $DISP" >/dev/null 2>&1
rm -rf "$FRAMES"; mkdir -p "$FRAMES"
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-probe.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP GOBY_SCRIPT=1 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app-probe.log 2>&1 &
APP=$!
sleep 2

i=0
end=$((SECONDS_TO_RUN * FPS))
lastSec=-1
while [ $i -lt $end ]; do
  DISPLAY=$DISP xwd -root -silent > /tmp/frame.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/frame.xwd "$FRAMES/f$(printf %04d $i).png" >/dev/null 2>&1
  sec=$((i / FPS))
  if [ "$sec" != "$lastSec" ]; then
    lastSec=$sec
    if kill -0 $APP 2>/dev/null; then echo "sec $sec: alive"; else echo "sec $sec: GONE"; fi
  fi
  i=$((i + 1))
  sleep 0.05
done
kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null
md5sum "$FRAMES"/f00{16,24,32,40,48,56,64}.png 2>/dev/null | awk '{print $1}' | uniq -c
