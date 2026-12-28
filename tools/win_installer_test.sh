#!/bin/bash
# Install GobyMon-Setup.exe under wine, prove files + shortcut + registry,
# launch the installed app, then uninstall and prove removal.
set -u
export WINEPREFIX=/workspace/vendor/wineprefix
export WINEDEBUG=-all
WINE=/workspace/vendor/wine-10.0-amd64/bin/wine64
DISP=":117"
SETUP=/downloads/GobyMon-Setup.exe
SHOT=/downloads/goby-native
UP="$WINEPREFIX/drive_c/users/$(whoami)/AppData"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x117.log 2>&1 &
sleep 2

rm -rf "$UP/Local/GobyMon"
echo "== run setup =="
DISPLAY=$DISP "$WINE" "$SETUP" >/tmp/setup.log 2>&1 &
sleep 25
echo "-- installed files:"; find "$UP/Local/GobyMon" -type f 2>/dev/null | sed "s|$UP/Local/GobyMon|  <inst>|" | sort
echo "-- desktop:"; find "$WINEPREFIX/drive_c/users/$(whoami)/Desktop" -name "*.lnk" 2>/dev/null | sed 's|.*/||'
echo "-- start menu:"; find "$WINEPREFIX/drive_c/users/$(whoami)/Start Menu" -name "*.lnk" 2>/dev/null | sed 's|.*/||'
echo "-- registry:"; DISPLAY=$DISP "$WINE" reg query 'HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\GobyMon' 2>/dev/null | tr -d '\r'
echo "-- setup log:"; tail -3 /tmp/setup.log

echo "== screenshot of whatever is on screen (message box / launched app) =="
DISPLAY=$DISP xdotool search --name "Goby" 2>/dev/null | head -3
DISPLAY=$DISP xwd -root -silent > /tmp/s1.xwd 2>/dev/null
python3 /workspace/goby-native/tools/xwd2png.py /tmp/s1.xwd "$SHOT/311-setup-done.png" 2>/dev/null

echo "== launch installed exe by hand =="
pkill -f "goby-native.exe" 2>/dev/null
sleep 1
cd "$UP/Local/GobyMon" && DISPLAY=$DISP "$WINE" goby-native.exe --media demo/media/real-light-clean.mp4 demo/media/opening.mp4 --size 1600 900 >/tmp/instapp.log 2>&1 &
sleep 20
DISPLAY=$DISP xwd -root -silent > /tmp/s2.xwd 2>/dev/null
python3 /workspace/goby-native/tools/xwd2png.py /tmp/s2.xwd "$SHOT/312-installed-run.png" 2>/dev/null
pkill -f "goby-native.exe" 2>/dev/null
sleep 2

echo "== uninstall =="
DISPLAY=$DISP "$WINE" "$UP/Local/GobyMon/uninstall.exe" /uninstall >/tmp/uninst.log 2>&1 &
sleep 15
echo "-- install dir after uninstall:"; ls "$UP/Local/GobyMon" 2>&1 | head -5
echo "-- registry after uninstall:"; DISPLAY=$DISP "$WINE" reg query 'HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\GobyMon' 2>&1 | tr -d '\r' | head -3
echo "-- desktop after uninstall:"; find "$WINEPREFIX/drive_c/users/$(whoami)/Desktop" -name "Goby Mon.lnk" 2>/dev/null | wc -l
for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
