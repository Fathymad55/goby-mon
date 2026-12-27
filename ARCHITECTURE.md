# goby native — architecture (milestone 1)

A native C++ editor. No web engine, no HTML, no embedded browser: the app owns
its window, its drawing and its playback.

## Layers

```
src/
  core/       Timeline model. Pure data and rules: tracks, clips, snapping,
              playhead. No UI, no media, no OS. Unit-testable on its own.
  media/      Decoding and audio output. FFmpeg runs as a child process and
              streams raw frames (rgb24) and PCM (s16le) over a pipe; a ring of
              frames is held in memory and handed to the UI on demand.
  ui/         Painter (software framebuffer + FreeType text) and App (layout,
              input, playback state, drawing).
  platform/   Window backend. X11 today; Win32 is the next backend with the same
              four calls: create, poll, present, destroy.
  main.cpp    Event loop and CLI (--media, --size, --play, --dump, --selftest).
```

Dependencies point one way: `platform` and `ui` know about `core` and `media`;
`core` knows about nothing. That is what makes the model testable and the
backends swappable.

## Timeline model vs playback

The model is the truth about *what the project is*: clip start, duration, source
in-point, track. It never holds pixels or a decoder.

Playback is a projection of the model at a time `t`:

- the wall clock (`steady_clock`) is the master clock; `t = playFrom + elapsed`
- the topmost video clip covering `t` decides which file is decoded
- that clip's `inPoint + (t - clip.start)` is the source offset handed to FFmpeg
- when the playhead crosses into another clip, the decoder is restarted at the
  new offset (v1); a decoder pool per source is the next step so cuts are instant

Rendering (the preview) only reads the latest decoded frame. Export will use the
same mapping, but pull frames deterministically instead of following a clock, so
preview and export share one definition of "what is on screen at time t".

## Where FFmpeg sits

FFmpeg is a process, not a linked library, at this stage:

- video: `ffmpeg -ss <t> -i <file> -an -vf scale=W:H -r 30 -f rawvideo -pix_fmt rgb24 -`
- audio: `ffmpeg -ss <t> -i <file> -vn -f s16le -ar 48000 -ac 2 -`
- peaks: `ffmpeg -i <file> -vn -ac 1 -ar 8000 -f s16le -` for the audio lane

Spawned with `fork/exec`, never through a shell, so a file name can never be
read as a command. This keeps the build dependency-free and gives Windows the
same code path with `ffmpeg.exe` shipped beside the app.

The upgrade path is to link libavformat/libavcodec directly once random-access
seeking and frame-accurate scrubbing need it; the `media/` interface is narrow
enough that only that folder changes.

## Audio

`AudioOut` writes interleaved S16 to ALSA. On a machine with no sound device it
falls back to a paced null sink, so the pipeline still runs at real time and the
app never blocks. The audio lane draws real peaks decoded from the file, not
decoration.

## Rendering

Everything is drawn by our own painter into a 32-bit framebuffer: rects, rounded
rects, lines, scaled video frames, FreeType glyphs with a per-(codepoint, size,
weight) cache. The window backend blits that buffer with `XPutImage`. No GPU,
no widget toolkit.

Text goes through `ui/TextShaper`: FriBidi decides the paragraph direction, the
line is split into script runs, each run is shaped by HarfBuzz against the face
that owns it (Noto Kufi Arabic for Arabic, DejaVu for Latin and digits), and the
runs are placed in visual order - reversed for an RTL paragraph, with each
Arabic run's glyphs already in visual order from HarfBuzz. Glyph ids come from
HarfBuzz, so joining and letter forms are the font's own.

Simplification to know about: runs are split by script, not by full Unicode
bidi embedding levels, so nested bidi (Arabic inside Latin inside Arabic, or
bidirectional overrides) is not handled yet. Every UI string here is a single
line of Arabic with Latin names or numbers inside it, which this covers.

## Export path (planned)

`Export` walks the model at a fixed frame rate, asks `media/` for the frame at
each `t`, composites it, and pipes raw frames to an FFmpeg encoder process
(`-f rawvideo` in, H.264 out). Same composition code as the preview, so what is
exported is what was seen.

## Windows

Built and packaged: `dist/win` (zip), cross-compiled with MinGW-w64.

- UI: `WindowWin32` (CreateWindowEx, SetDIBitsToDevice from the same 32-bit
  framebuffer). The painter and app code are unchanged.
- Text: FreeType 2.13.2 built for Windows as a static library.
- Decode: `ffmpeg.exe` ships beside the binary. It is a minimal build from
  source (LGPL): h264/hevc/aac/mp3/pcm decoders, mov/matroska/wav/mp3
  demuxers, scale/aresample filters, rawvideo/wav/mp4 muxers, 3.1 MB.
- Audio: waveOut; falls back to the paced null sink when there is no device.
- Link: `-static` so no MinGW runtime DLLs are required.
- Binaries: `goby-native.exe` (GUI subsystem) and `goby-native-test.exe`
  (console, for `--selftest`).

Verified: PE is a 64-bit GUI executable importing only KERNEL32/USER32/GDI32/
WINMM/msvcrt; the identical FFmpeg configuration built for Linux passes all 12
selftest checks against real media. Not verified: the Win32 window, blit,
waveOut and process spawn have never been executed - no Windows and no working
Wine in this sandbox. That is the open item before this build can be called
tested.

## Platform seam

`platform/Window.h`, `Process.h`, `Audio.h`, `Paths.h` are the only places that
know an OS exists. Linux implements them with X11, fork/exec, ALSA and
/proc/self/exe; Windows with Win32, CreateProcess, waveOut and
GetModuleFileName. `media/` and `ui/` contain no platform code, which is why the
same 1,700 lines pass the same tests on both.
