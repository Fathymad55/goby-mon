#!/bin/bash
# The Windows build under wine: the same suite, on the real .exe, run from the
# repo root so the media paths resolve.
set -u
cd /workspace/goby-native
export WINEPREFIX=/workspace/vendor/wineprefix
export WINEDEBUG=-all
WINE=/workspace/vendor/wine-10.0-amd64/bin/wine64
timeout 200 "$WINE" dist/win/goby-native-test.exe --media media/opening.mp4 media/second.mp4 --selftest > /tmp/wintest.log 2>&1
echo "exit=$?"
grep -cE "^PASS" /tmp/wintest.log
grep -E "^FAIL|checks failed" /tmp/wintest.log | head -5
