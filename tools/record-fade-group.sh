#!/bin/bash
# Records the chart stage as a frame sequence (the media ffmpeg here has no
# x11grab), then encodes it. Full app size, playback close to real time.
set -u
cd /workspace/goby-native
DISP=:98
FF=/opt/instinct/media/bin/ffmpeg
OUT=/downloads/goby-native/stage-fade-group.mp4
SHOTDIR=/downloads/goby-native
FRAMES=/workspace/tmp/frames-fade
FPS=4
SECONDS_TO_RUN=17
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg

pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
rm -rf "$FRAMES"; mkdir -p "$FRAMES"
sleep 1
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-rec.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP GOBY_SCRIPT=1 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app-rec.log 2>&1 &
APP=$!
sleep 2

i=0
end=$((SECONDS_TO_RUN * FPS))
while [ $i -lt $end ]; do
  DISPLAY=$DISP xwd -root -silent > /tmp/frame.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/frame.xwd "$FRAMES/f$(printf %04d $i).png" >/dev/null 2>&1
  i=$((i + 1))
  sleep 0.05
done
kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null

$FF -y -hide_banner -loglevel error -framerate $FPS -i "$FRAMES/f%04d.png" \
  -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p "$OUT"
ls -l "$OUT"
$FF -hide_banner -i "$OUT" 2>&1 | grep -E "Duration|Stream"
ls "$FRAMES" | wc -l
