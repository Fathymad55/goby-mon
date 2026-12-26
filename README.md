# goby native (C++ track)

A native editor, built in parallel with the installed Electron version of
goby-mon. Milestone 1: a window that opens, decodes and plays a real video file
with its audio, and a timeline whose clips drag.

## Build

```bash
export GOBY_SYSROOT=/workspace/goby-native/sysroot   # dev headers extracted locally
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j2
```

`GOBY_SYSROOT` is only needed in this sandbox, which has no root and no X11,
FreeType or ALSA development packages installed. The sysroot was built by
downloading the `-dev` .debs and unpacking them with `dpkg-deb -x`. On a normal
machine, drop the variable and install `libx11-dev libfreetype-dev libasound2-dev`.

## Run

```bash
./build/goby-native --media media/opening.mp4 media/second.mp4
```

Needs a display. Headless:

```bash
Xvfb :99 -screen 0 1280x800x24 &
DISPLAY=:99 ./build/goby-native --media media/opening.mp4 media/second.mp4
```

Keys: space play/pause, left/right step, shift+arrows one second, Home to zero,
Delete removes the selected clip, Escape quits. Drag a clip to move it, drag the
ruler to scrub, `-`/`+` in the transport bar to zoom.

## Tests

```bash
./build/goby-native --media media/opening.mp4 media/second.mp4 --selftest
```

12 checks over the model rules, the video decoder (30 real frames, correct
shape, frames change over time) and the audio pipeline (peaks from the file, PCM
delivered). Exits non-zero on any failure.

## Screenshots

```bash
DISPLAY=:99 xwd -root -silent > /tmp/s.xwd && python3 tools/xwd2png.py /tmp/s.xwd shot.png
```

## State

Working: window, software painting with FreeType text, video decode and
playback synced to a wall clock, audio decode to ALSA with a null fallback,
timeline model with snapping, clip drag, scrub, zoom, selection, inspector.

Not yet: Arabic shaping, multi-clip seamless playback, per-clip trimming,
transitions, export, the Win32 backend.
