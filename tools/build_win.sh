#!/bin/bash
# The Windows build, one slice at a time: each run advances the build as far as
# it can and the next run carries on from there.
set -u
cd /workspace/goby-native
export GOBY_FREETYPE_WIN=/workspace/vendor/ft-win
export GOBY_HB_WIN=/workspace/vendor/hb-win
export GOBY_FB_WIN=/workspace/vendor/fb-win
export PATH=/workspace/mingw64/usr/bin:$PATH
cd build-win
cmake --build . -j8 2>&1 | grep -E "error|Error|Built target|Building" | tail -8
