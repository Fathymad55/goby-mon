#!/bin/bash
# Manual round, batch B: items 5-8.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":109"
OUT="/downloads/goby-native"
FR="/tmp/recB"
FF="/opt/instinct/media/bin/ffmpeg"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
rm -rf "$FR"; mkdir -p "$FR"
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x109.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manualB.log 2>&1 &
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

# ---- item 5: guides and snapping, and Shift turning it off ---------------
newtake
DISPLAY=$DISP xdotool mousemove 400 600 sleep 0.15 click 1     # select a clip
grab; sleep 0.3
DISPLAY=$DISP xdotool mousemove 700 350 sleep 0.15 mousedown 1 # drag the layer to the centre
for x in 720 740 760 772 778; do DISPLAY=$DISP xdotool mousemove $x 350 sleep 0.08; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.3; grab
DISPLAY=$DISP xdotool keydown shift; sleep 0.1
DISPLAY=$DISP xdotool mousemove 780 350 sleep 0.1 mousedown 1
for x in 800 830 860; do DISPLAY=$DISP xdotool mousemove $x 350 sleep 0.08; grab; done
DISPLAY=$DISP xdotool mouseup 1 keyup shift; sleep 0.3; grab
encode "295-item05-guides.mp4"

# ---- item 6: the canvas options, one by one ------------------------------
newtake
DISPLAY=$DISP xdotool mousemove 614 93 sleep 0.15 click 1      # the canvas options chip
grab; sleep 0.5; grab
# the list hangs under the chip: rows at 132,156,180,204,228 in the panel
for y in 132 156 180 204 228; do
  DISPLAY=$DISP xdotool mousemove 614 $y sleep 0.1 click 1
  grab; sleep 0.25
  DISPLAY=$DISP xdotool mousemove 614 93 sleep 0.1 click 1     # reopen for the next one
  sleep 0.25; grab
done
encode "296-item06-canvas-options.mp4"

# ---- item 7: full screen with F, back with Esc ---------------------------
newtake
DISPLAY=$DISP xdotool mousemove 700 400 sleep 0.15 key f
grab; sleep 0.4; grab; sleep 0.4; grab
DISPLAY=$DISP xdotool key Escape
grab; sleep 0.4; grab
encode "297-item07-fullscreen.mp4"

# ---- item 8: scrolling the inspector -------------------------------------
newtake
DISPLAY=$DISP xdotool mousemove 1400 300 sleep 0.15
for i in 1 2 3 4 5 6; do DISPLAY=$DISP xdotool click 5; grab; sleep 0.15; done
for i in 1 2 3; do DISPLAY=$DISP xdotool click 4; grab; sleep 0.15; done
encode "298-item08-inspector-scroll.mp4"

echo done
kill $APID 2>/dev/null
