#!/bin/bash
# Builds the heavy test media for the goby-mon CI export test.
#
# المشكلة اللي الملف ده بيحلها: توليد الميديا على رانر ويندوز كان بياخد أكتر من
# ٨ دقايق، لأن كل ملف كان بيتولّد في نداء ffmpeg منفصل — وده بيدفع تكلفة تشغيل
# ffmpeg.exe (١٣٩ ميجا) من الأول كل مرة، فوق تكلفة الإنكودينج نفسه.
# دلوقتي: الفيديوهات كلها في نداء واحد (split)، والصوت كله في نداء واحد،
# والصور بتتكتب من Node من غير ffmpeg خالص. الإجمالي نداءين.
set -e
# ffmpeg على ويندوز في CI بيعمل بلوك على stdin لو مفيش طرفية (بيستنى زرار).
# -nostdin + قفل stdin على /dev/null بيمنعوا التعليق ده.
exec </dev/null
M="$(dirname "$0")/media"
mkdir -p "$M"
cd "$M"

SEG="${SEG_SECS:-45}"        # مدة كل فيديو مصدر
BR="${SEG_BITRATE:-6M}"      # بِت ريت عالي: الميديا تبقى تقيلة
NV="${VID_COUNT:-3}"         # عدد الفيديوهات
NIMG="${IMG_COUNT:-15}"
SZ="${SEG_SIZE:-1280x720}"   # التصدير نفسه ١٠٨٠؛ دي بكسلات المصدر بس
# مسار ffmpeg: على الرانر بنمرر المسار الكامل للـexe (شيم sh على ويندوز بيعمل تعليق).
FF="${FFMPEG:-ffmpeg}"

T0=$(date +%s)
el(){ echo $(( $(date +%s) - T0 )); }
say(){ echo "::warning title=GEN-STAGE::$1"; }
echo "[gen] $NV فيديو × $SEGث $SZ · $BR · ultrafast · $NIMG صورة"

# ---------- الفيديوهات: إنكود واحد + نسخ ----------
# كل نداء/إنكود على الرانر بيكل وقت حقيقي، والمحتوى نفسه مش اللي بنقيسه —
# اللي بنقيسه التصدير. فبنعمل ماستر واحد وبننسخه بأسماء مختلفة.
need=0
for i in $(seq 1 "$NV"); do [ -f "v$i.mp4" ] || need=1; done
if [ "$need" = 1 ]; then
  if [ ! -f master.mp4 ]; then
    "$FF" -nostdin -y -hide_banner -loglevel error \
      -f lavfi -i "testsrc2=size=$SZ:rate=30:duration=$SEG" \
      -f lavfi -i "sine=frequency=260:duration=$SEG:sample_rate=44100" \
      -vf "drawbox=x='mod(t*160,800)':y=140:w=220:h=220:color=white@0.55:t=fill" \
      -c:v libx264 -preset ultrafast -tune zerolatency -pix_fmt yuv420p -g 60 \
      -b:v "$BR" -maxrate "$BR" -bufsize 12M \
      -c:a aac -b:a 128k -shortest master.mp4
    say "ماستر الفيديو (${SEG}ث) خلص في $(el)ث"
  fi
  for i in $(seq 1 "$NV"); do [ -f "v$i.mp4" ] || cp master.mp4 "v$i.mp4"; done
  say "الفيديوهات ($NV) جاهزة في $(el)ث"
  ls -l v*.mp4
else
  say "الفيديوهات موجودة — اتخطت"
fi

# ---------- الصور: من Node، من غير ffmpeg ----------
if [ "$(ls img*.png 2>/dev/null | wc -l)" -lt "$NIMG" ]; then
  node - "$NIMG" <<'JS'
const fs=require('fs'), zlib=require('zlib');
const N=+process.argv[2]||15, W=1920, H=1080;
function crc32(buf){let crc=0xffffffff;for(let n=0;n<buf.length;n++){let c=(crc^buf[n])&0xff;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crc=(crc>>>8)^c;}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const t=Buffer.from(type,'ascii');const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([len,t,data,crc]);}
const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(W,0); ihdr.writeUInt32BE(H,4); ihdr[8]=8; ihdr[9]=2;
const sig=Buffer.from([137,80,78,71,13,10,26,10]);
for(let i=1;i<=N;i++){
  const r=(i*37)%200, g=(i*61)%200, b=(i*97)%200;
  const raw=Buffer.alloc((W*3+1)*H);
  for(let y=0;y<H;y++){const off=y*(W*3+1); raw[off]=0;
    const gy=(g+y*40/H)|0;
    for(let x=0;x<W;x++){const p=off+1+x*3; raw[p]=Math.min(255,r+((x*50/W)|0)); raw[p+1]=Math.min(255,gy); raw[p+2]=b;}}
  const png=Buffer.concat([sig, chunk('IHDR',ihdr), chunk('IDAT', zlib.deflateSync(raw,{level:1})), chunk('IEND',Buffer.alloc(0))]);
  fs.writeFileSync('img'+i+'.png', png);
}
JS
  say "الصور ($NIMG) خلصت في $(el)ث"
fi
ls img*.png | wc -l

# ---------- الصوت: نداء واحد بتلات مخرجات ----------
if [ ! -f music.mp3 ] || [ ! -f voice.mp3 ] || [ ! -f sting.mp3 ]; then
  MS="${MUSIC_SECS:-540}"; VS="${VOICE_SECS:-300}"; SS="${STING_SECS:-15}"
  "$FF" -nostdin -y -hide_banner -loglevel error \
    -f lavfi -i "sine=frequency=110:duration=$MS:sample_rate=44100" \
    -f lavfi -i "sine=frequency=330:duration=$VS:sample_rate=44100" \
    -f lavfi -i "sine=frequency=880:duration=$SS:sample_rate=44100" \
    -map 0:a -c:a libmp3lame -b:a 128k music.mp3 \
    -map 1:a -c:a libmp3lame -b:a 128k voice.mp3 \
    -map 2:a -c:a libmp3lame -b:a 128k sting.mp3
  say "الصوت خلص في $(el)ث"
fi
ls -l *.mp3

du -sh .
echo "GEN_TIMES: total=$(el)s"
echo "::warning title=GEN-TIME::التوليد كله $(el)ث"
echo "[gen] خلص في $(el)ث"
