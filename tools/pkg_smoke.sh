#!/bin/bash
# Does the packaged program actually start? Real window, real screenshot.
set -u
export WINEPREFIX=/workspace/vendor/wineprefix
export WINEDEBUG=-all
WINE=/workspace/vendor/wine-10.0-amd64/bin/wine64
DISP=":113"
PKG=/downloads/GobyMon-win
for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x113.log 2>&1 &
sleep 2
cd "$PKG"
DISPLAY=$DISP "$WINE" goby-native.exe --media demo/media/real-light-clean.mp4 demo/media/opening.mp4 --size 1600 900 >/tmp/pkg.log 2>&1 &
sleep 18
DISPLAY=$DISP xwd -root -silent > /tmp/pkg.xwd 2>/dev/null
python3 /workspace/goby-native/tools/xwd2png.py /tmp/pkg.xwd /downloads/goby-native/310-package-run.png
echo "log:"; tail -3 /tmp/pkg.log
ls -l /downloads/goby-native/310-package-run.png
