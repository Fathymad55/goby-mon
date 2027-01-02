#!/bin/bash
# Builds the heavy test media for the goby-mon 8-10 min project test.
#
# الهدف من الميديا دي: حجم كبير + عدد مسارات كبير، مش جودة صورة.
# فالإنكودينج ultrafast وبِت ريت عالي — اللي بيهمنا إن الملفات تقيلة والتصدير
# يتعب، مش إن الصورة حلوة. التوليد لازم يخلص في دقايق قليلة على رانر بنواتين.
set -e
M="$(dirname "$0")/media"
mkdir -p "$M"
cd "$M"

# مدة كل فيديو (ثانية). ٤٥ هي الافتراضي دلوقتي: التوليد لازم يخلص في ٥ دقايق على رانر
# بنواتين، والتايم لاين في bench.mjs بيكرر المقاطع عشان يفضل ٩ دقايق برضه.
SEG="${SEG_SECS:-45}"
BR="${SEG_BITRATE:-6M}"
NIMG="${IMG_COUNT:-15}"

echo "[gen] $SEG ثانية × ٦ فيديو 1080p30 · $BR · ultrafast (بدون drawtext — كان هو اللي بيبطّأ)"
for i in 1 2 3 4 5 6; do
  if [ ! -f "v$i.mp4" ]; then
    ffmpeg -y -hide_banner -loglevel error \
      -f lavfi -i "testsrc2=size=1920x1080:rate=30:duration=$SEG" \
      -f lavfi -i "sine=frequency=$((200 + i * 40)):duration=$SEG:sample_rate=44100" \
      -vf "drawbox=x='mod(t*180,1700)':y=200:w=220:h=220:color=white@0.55:t=fill" \
      -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -g 60 \
      -b:v "$BR" -maxrate "$BR" -bufsize 12M \
      -c:a aac -b:a 128k -shortest "v$i.mp4"
  fi
  ls -l "v$i.mp4"
done

echo "[gen] $NIMG صورة 1920x1080"
for i in $(seq 1 "$NIMG"); do
  if [ ! -f "img$i.png" ]; then
    ffmpeg -y -hide_banner -loglevel error -f lavfi \
      -i "color=c=0x$(printf '%02x%02x%02x' $((i*13%256)) $((i*29%256)) $((i*47%256))):size=1920x1080:duration=1" \
      -frames:v 1 "img$i.png"
  fi
done
ls img*.png | wc -l

echo "[gen] أصوات: موسيقى 540ث + تعليق 300ث + مؤثر 15ث"
[ -f music.mp3 ] || ffmpeg -y -hide_banner -loglevel error -f lavfi -i "sine=frequency=110:duration=540:sample_rate=44100" -c:a libmp3lame -b:a 128k music.mp3
[ -f voice.mp3 ] || ffmpeg -y -hide_banner -loglevel error -f lavfi -i "sine=frequency=330:duration=300:sample_rate=44100" -c:a libmp3lame -b:a 128k voice.mp3
[ -f sting.mp3 ] || ffmpeg -y -hide_banner -loglevel error -f lavfi -i "sine=frequency=880:duration=15:sample_rate=44100" -c:a libmp3lame -b:a 128k sting.mp3
ls -l *.mp3

du -sh .
echo "[gen] خلص"
