#!/bin/bash
# Manual round, batch A: items 1-4, one short video each.
# Real mouse and keyboard on the running window, real media.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":108"
OUT="/downloads/goby-native"
FR="/tmp/recA"
FF="/opt/instinct/media/bin/ffmpeg"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
rm -rf "$FR"; mkdir -p "$FR"
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x108.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manualA.log 2>&1 &
APID=$!
sleep 10

N=0
grab() {
  DISPLAY=$DISP xwd -root -silent > /tmp/f.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/f.xwd "$FR/f$(printf %03d $N).png" >/dev/null 2>&1
  N=$((N+1))
}
newtake() { N=0; rm -f "$FR"/f*.png; }
encode() {
  $FF -y -loglevel error -framerate 2 -i "$FR/f%03d.png" -vf "scale=1280:-2" -c:v libx264 \
      -pix_fmt yuv420p "$OUT/$1" 2>&1 | tail -1
  echo "$1: $(ls -l "$OUT/$1" | awk '{print $5}') bytes"
}

# ---- item 1: the preview toolbar, one control at a time -------------------
newtake
for x in 344 402 456 513 718; do
  DISPLAY=$DISP xdotool mousemove $x 93 sleep 0.15 click 1
  grab; sleep 0.3; grab
done
# zoom out, zoom in, fit, 1:1
for x in 793 850 906 962; do
  DISPLAY=$DISP xdotool mousemove $x 93 sleep 0.15 click 1
  grab; sleep 0.3
done
encode "291-item01-toolbar.mp4"

# ---- item 2: select on the picture, move, scale, rotate -------------------
newtake
DISPLAY=$DISP xdotool mousemove 400 600 sleep 0.15 click 1     # a clip on the timeline
grab; sleep 0.4
DISPLAY=$DISP xdotool mousemove 780 350 sleep 0.15 mousedown 1
for x in 800 830 860 890; do DISPLAY=$DISP xdotool mousemove $x 350 sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.3; grab
DISPLAY=$DISP xdotool mousemove 1190 583 sleep 0.15 mousedown 1   # corner handle
for d in 10 20 30; do DISPLAY=$DISP xdotool mousemove $((1190-d)) $((583-d)) sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.3; grab
encode "292-item02-selection.mp4"

# ---- item 3: crop, an edge from the picture ------------------------------
newtake
DISPLAY=$DISP xdotool mousemove 456 93 sleep 0.15 click 1     # the crop tool
grab; sleep 0.4
DISPLAY=$DISP xdotool mousemove 377 350 sleep 0.15 mousedown 1  # left edge
for x in 400 430 460 500; do DISPLAY=$DISP xdotool mousemove $x 350 sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.4; grab
DISPLAY=$DISP xdotool key ctrl+z; sleep 0.5; grab          # undo
encode "293-item03-crop.mp4"

# ---- item 4: corner pin, one corner at a time ----------------------------
newtake
DISPLAY=$DISP xdotool mousemove 513 93 sleep 0.15 click 1     # the corner pin tool
grab; sleep 0.4
DISPLAY=$DISP xdotool mousemove 377 123 sleep 0.15 mousedown 1  # top left corner
for d in 20 40 60 80; do DISPLAY=$DISP xdotool mousemove $((377+d)) $((123+d)) sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.4; grab
DISPLAY=$DISP xdotool mousemove 1190 583 sleep 0.15 mousedown 1 # bottom right corner
for d in 20 40 60; do DISPLAY=$DISP xdotool mousemove $((1190-d)) $((583-d)) sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.4; grab
encode "294-item04-cornerpin.mp4"

echo done
kill $APID 2>/dev/null
