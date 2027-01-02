#!/bin/bash
# Builds the heavy test media for the goby-mon 8-10 min project test.
set -e
M="$(dirname "$0")/media"
mkdir -p "$M"
cd "$M"

echo "[gen] master video 540s 1080p30 CBR 4Mbit"
if [ ! -f master.mp4 ]; then
  ffmpeg -y -hide_banner -loglevel error \
    -f lavfi -i "testsrc2=size=1920x1080:rate=30:duration=540" \
    -f lavfi -i "sine=frequency=220:duration=540:sample_rate=44100" \
    -vf "drawbox=x='mod(t*180,1700)':y=200:w=220:h=220:color=white@0.55:t=fill,drawtext=text='Goby heavy test %{pts\\:hms}':fontcolor=white:fontsize=64:x=60:y=60:box=1:boxcolor=black@0.45:boxborderw=14" \
    -c:v libx264 -preset ultrafast -pix_fmt yuv420p -g 60 -b:v 4M -minrate 4M -maxrate 4M -bufsize 8M \
    -x264-params nal-hrd=cbr:force-cfr=1 -c:a aac -b:a 128k -shortest master.mp4
fi
ls -l master.mp4

echo "[gen] split into 6 x 90s segments"
for i in 0 1 2 3 4 5; do
  if [ ! -f "v$((i+1)).mp4" ]; then
    ss=$((i*90))
    ffmpeg -y -hide_banner -loglevel error -ss $ss -t 90 -i master.mp4 -c copy -avoid_negative_ts make_zero "v$((i+1)).mp4"
  fi
done
rm -f master.mp4
ls -l v*.mp4

echo "[gen] 15 images 1920x1080"
for i in $(seq 1 15); do
  f="img$i.png"
  if [ ! -f "$f" ]; then
    ffmpeg -y -hide_banner -loglevel error -f lavfi \
      -i "color=c=0x$(printf '%02x%02x%02x' $((20+i*13)) $((60+i*7)) $((140-i*6))):s=1920x1080" \
      -vf "drawbox=x=0:y=0:w=1920:h=1080:color=black@0:t=fill,drawtext=text='صورة $i / image $i':fontcolor=white:fontsize=110:x=(w-text_w)/2:y=(h-text_h)/2,noise=alls=8:allf=t" \
      -frames:v 1 "$f"
  fi
done
ls -l img*.png | tail -2

echo "[gen] audio: music 540s, voice 300s, sting 15s"
if [ ! -f music.mp3 ]; then
  ffmpeg -y -hide_banner -loglevel error -f lavfi \
    -i "sine=frequency=196:duration=540:sample_rate=44100" -af "volume=0.35,tremolo=f=0.4:d=0.6" -c:a libmp3lame -b:a 192k music.mp3
fi
if [ ! -f voice.mp3 ]; then
  ffmpeg -y -hide_banner -loglevel error -f lavfi \
    -i "sine=frequency=330:duration=300:sample_rate=44100" -af "volume=0.25,tremolo=f=3:d=0.9" -c:a libmp3lame -b:a 192k voice.mp3
fi
if [ ! -f sting.mp3 ]; then
  ffmpeg -y -hide_banner -loglevel error -f lavfi \
    -i "sine=frequency=880:duration=15:sample_rate=44100" -af "volume=0.3" -c:a libmp3lame -b:a 192k sting.mp3
fi
ls -l *.mp3

echo "[gen] TOTAL"
du -sh "$M"
du -ch "$M"/* | tail -1
