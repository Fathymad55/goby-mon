#!/bin/bash
# Records the fade-shelf and group-mix stage as a frame sequence, then encodes
# it. The frames are paced to FPS by wall clock: capturing as fast as the loop
# can go made a 17 s file that only covered 10 s of the app.
set -u
cd /workspace/goby-native
DISP=:98
FF=/opt/instinct/media/bin/ffmpeg
OUT=/downloads/goby-native/stage-fade-group.mp4
FRAMES=/workspace/tmp/frames-fade
FPS=4
SECONDS_TO_RUN=18
export LD_LIBRARY_PATH=/workspace/goby-native/sysroot/usr/lib/x86_64-linux-gnu
export GOBY_FFMPEG=/opt/instinct/media/bin/ffmpeg

pkill -f "build/goby-native --media" >/dev/null 2>&1
pkill -f "Xvfb $DISP" >/dev/null 2>&1
rm -rf "$FRAMES"; mkdir -p "$FRAMES"
sleep 1
Xvfb $DISP -screen 0 1280x800x24 >/tmp/xvfb-rec.log 2>&1 &
XVFB=$!
sleep 2
DISPLAY=$DISP GOBY_SCRIPT=1 GOBY_TRACE=1 ./build/goby-native --media media/opening.mp4 media/second.mp4 --demo-m7 >/tmp/app-rec.log 2>&1 &
APP=$!
sleep 2

start=$(date +%s%N)
total=$((SECONDS_TO_RUN * FPS))
i=0
while [ $i -lt $total ]; do
  now=$(date +%s%N)
  elapsed_ms=$(( (now - start) / 1000000 ))
  target_ms=$(( i * 1000 / FPS ))
  if [ "$elapsed_ms" -lt "$target_ms" ]; then
    sleep 0.02
    continue
  fi
  DISPLAY=$DISP xwd -root -silent > /tmp/frame.xwd 2>/dev/null
  python3 tools/xwd2png.py /tmp/frame.xwd "$FRAMES/f$(printf %04d $i).png" >/dev/null 2>&1
  i=$((i + 1))
done
kill $APP 2>/dev/null
sleep 1
kill $XVFB 2>/dev/null

$FF -y -hide_banner -loglevel error -framerate $FPS -i "$FRAMES/f%04d.png" \
  -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p "$OUT"
ls -l "$OUT"
$FF -hide_banner -i "$OUT" 2>&1 | grep -E "Duration|Stream"
ls "$FRAMES" | wc -l
md5sum "$FRAMES"/f0008.png "$FRAMES"/f0030.png "$FRAMES"/f0055.png "$FRAMES"/f0080.png "$FRAMES"/f0110.png 2>/dev/null | awk '{print $1}'
