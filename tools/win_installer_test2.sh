#!/bin/bash
# Round 2: generous waits, poll for install completion.
set -u
export WINEPREFIX=/workspace/vendor/wineprefix
export WINEDEBUG=-all
WINE=/workspace/vendor/wine-10.0-amd64/bin/wine64
DISP=":118"
SETUP=/downloads/GobyMon-Setup.exe
UP="$WINEPREFIX/drive_c/users/$(whoami)/AppData"
INST="$UP/Local/GobyMon"

for p in $(pgrep -f "Xvfb $DISP" 2>/dev/null); do kill "$p" 2>/dev/null; done
sleep 1
Xvfb "$DISP" -screen 0 1600x900x24 >/tmp/x118.log 2>&1 &
sleep 2
rm -rf "$INST"

DISPLAY=$DISP "$WINE" "$SETUP" >/tmp/setup2.log 2>&1 &
for i in $(seq 1 30); do
  [ -f "$INST/goby-native.exe" ] && [ -f "$INST/uninstall.exe" ] && break
  sleep 2
done
echo "waited $((i*2))s"
echo "-- files:"; find "$INST" -type f 2>/dev/null | sed "s|$INST|  <inst>|" | sort
echo "-- desktop lnk:"; ls "$WINEPREFIX/drive_c/users/$(whoami)/Desktop" 2>/dev/null | grep -i goby
echo "-- start menu lnk:"; find "$WINEPREFIX/drive_c/users/$(whoami)/Start Menu" -iname "*goby*" 2>/dev/null | sed 's|.*Start Menu|  <sm>|'
echo "-- registry:"; DISPLAY=$DISP "$WINE" reg query 'HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\GobyMon' 2>&1 | tr -d '\r' | head -12
DISPLAY=$DISP xwd -root -silent > /tmp/s3.xwd 2>/dev/null
python3 /workspace/goby-native/tools/xwd2png.py /tmp/s3.xwd /downloads/goby-native/311-setup-done.png 2>/dev/null
pkill -f "GobyMon-Setup.exe" 2>/dev/null
sleep 1
echo "-- setup log:"; tail -3 /tmp/setup2.log
