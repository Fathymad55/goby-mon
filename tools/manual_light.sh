#!/bin/bash
# A manual round on the real app: real mouse and keyboard on the running window,
# real media, captured as frames. Nothing here calls into the program's own test
# hooks: it is the same input a person gives.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":96"
OUT="/downloads/goby-native"

# A clean display for this round.
for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1920x1080x24 >/tmp/x96.log 2>&1 &
XPID=$!
sleep 2

DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual1.log 2>&1 &
APID=$!
sleep 10

shot() { DISPLAY=$DISP xwd -root -silent > /tmp/shot.xwd 2>/dev/null; python3 tools/xwd2png.py /tmp/shot.xwd "$OUT/$1"; }

shot 270-manual-start.png

# Find the app window and where it is, so clicks land in window coordinates.
WID=$(DISPLAY=$DISP xdotool search --onlyvisible --class goby-native 2>/dev/null | head -1)
if [ -z "$WID" ]; then
  WID=$(DISPLAY=$DISP xdotool search --onlyvisible --name "goby" 2>/dev/null | head -1)
fi
echo "window: ${WID:-none}"
DISPLAY=$DISP xdotool search --onlyvisible --name "" getwindowgeometry %@ 2>/dev/null | head -12

echo "app pid $APID, xvfb pid $XPID"
echo "$WID" > /tmp/manual-wid.txt
