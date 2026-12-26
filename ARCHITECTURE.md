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

Text is UTF-8 aware at the codepoint level. Arabic shaping (HarfBuzz + bidi) is
the next milestone; until then the chrome is Latin so nothing renders wrong.

## Export path (planned)

`Export` walks the model at a fixed frame rate, asks `media/` for the frame at
each `t`, composites it, and pipes raw frames to an FFmpeg encoder process
(`-f rawvideo` in, H.264 out). Same composition code as the preview, so what is
exported is what was seen.

## Windows

- UI: a `Win32Window` backend (CreateWindowEx, WM_PAINT, BitBlt from a DIB) with
  the same interface as `X11Window`; the painter and app code do not change.
- Text: FreeType compiles on Windows; the font file ships with the app.
- Decode: `ffmpeg.exe` ships beside the binary; the argument list is identical.
- Build: MinGW-w64 cross-compilation from this sandbox is possible (the
  toolchain packages are downloadable), MSVC works from a normal machine.
