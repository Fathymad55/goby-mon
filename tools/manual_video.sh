#!/bin/bash
# A short recording of a manual round: the frames are grabbed from the real
# window while the mouse does the work, then put together into one video.
set -u
cd /workspace/goby-native
export GOBY_SYSROOT=/workspace/goby-native/sysroot
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg
DISP=":107"
OUT="/downloads/goby-native"
FRAMES="/tmp/rec"
FF="/opt/instinct/media/bin/ffmpeg"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
rm -rf "$FRAMES"; mkdir -p "$FRAMES"
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x107.log 2>&1 &
sleep 2
DISPLAY=$DISP ./build/goby-native --media media/real-light-clean.mp4 media/real-medium-fabric.mp4 --size 1600 900 >/tmp/manual8.log 2>&1 &
APID=$!
sleep 10

N=0
grab() {
  DISPLAY=$DISP xwd -root -silent > /tmp/f.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/f.xwd "$FRAMES/f$(printf %03d $N).png" >/dev/null 2>&1
  N=$((N+1))
}

# 1) the light on
DISPLAY=$DISP xdotool mousemove 718 93 sleep 0.15 click 1
for i in 1 2 3 4; do grab; sleep 0.25; done
# 2) drag the sun
DISPLAY=$DISP xdotool mousemove 785 284 sleep 0.15 mousedown 1
for x in 830 880 930 980 1030; do
  DISPLAY=$DISP xdotool mousemove $x $((284 - (x - 785) / 4)) sleep 0.05
  grab
done
DISPLAY=$DISP xdotool mouseup 1
for i in 1 2; do grab; sleep 0.2; done
# 3) the intensity slider
DISPLAY=$DISP xdotool mousemove 1380 141 sleep 0.15 mousedown 1
for x in 1400 1420 1440 1455; do DISPLAY=$DISP xdotool mousemove $x 141 sleep 0.05; grab; done
DISPLAY=$DISP xdotool mouseup 1
for i in 1 2; do grab; sleep 0.2; done
# 4) a colour swatch
DISPLAY=$DISP xdotool mousemove 1482 240 sleep 0.15 click 1
for i in 1 2 3; do grab; sleep 0.25; done

echo "frames: $N"
$FF -y -loglevel error -framerate 4 -i "$FRAMES/f%03d.png" -vf "scale=1280:-2" -c:v libx264 -pix_fmt yuv420p "$OUT/290-light-manual.mp4" 2>&1 | tail -2
ls -l "$OUT/290-light-manual.mp4"
kill $APID 2>/dev/null
