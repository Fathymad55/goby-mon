#!/bin/bash
# Manual round, batch C: items 9-11 and 13, best effort with real clicks.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":110"
OUT="/downloads/goby-native"
FR="/tmp/recC"
FF="/opt/instinct/media/bin/ffmpeg"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
rm -rf "$FR"; mkdir -p "$FR"
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x110.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manualC.log 2>&1 &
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

# select a clip first
DISPLAY=$DISP xdotool mousemove 400 600 sleep 0.2 click 1
sleep 0.6

# ---- item 9: the inspector's dropdowns ----------------------------------
newtake
for y in 150 210 270; do
  DISPLAY=$DISP xdotool mousemove 1450 $y sleep 0.15 click 1
  grab; sleep 0.5; grab
  DISPLAY=$DISP xdotool key Escape; sleep 0.3
done
encode "299-item09-dropdowns.mp4"

# ---- item 10: the clip's lines, a keyframe and undo ---------------------
newtake
DISPLAY=$DISP xdotool mousemove 500 608 sleep 0.15 click 1
grab; sleep 0.4; grab
DISPLAY=$DISP xdotool mousemove 500 608 sleep 0.15 mousedown 1
for dy in -6 -12 -18; do DISPLAY=$DISP xdotool mousemove 500 $((608+dy)) sleep 0.08; grab; done
DISPLAY=$DISP xdotool mouseup 1; sleep 0.4; grab
DISPLAY=$DISP xdotool key ctrl+z; sleep 0.5; grab
encode "300-item10-lines.mp4"

# ---- item 11: the speed row and keep pitch ------------------------------
newtake
DISPLAY=$DISP xdotool mousemove 1400 300 sleep 0.2
for i in $(seq 1 10); do DISPLAY=$DISP xdotool click 5; sleep 0.05; done
grab; sleep 0.4
# the keep-pitch row sits under the speed: click it where it lands
for y in 470 500 530; do
  DISPLAY=$DISP xdotool mousemove 1450 $y sleep 0.15 click 1
  grab; sleep 0.4
done
encode "301-item11-speed.mp4"

# ---- item 13: save the project -----------------------------------------
newtake
DISPLAY=$DISP xdotool mousemove 700 400 sleep 0.15 key ctrl+s
grab; sleep 0.6; grab; sleep 0.6; grab
encode "302-item13-save.mp4"

echo done
kill $APID 2>/dev/null
