goby native 0.2.0 - Windows build
=================================

Run: double-click goby-native.exe

Nothing to install. The folder is self-contained: the program, FFmpeg for
decoding, and the fonts it draws with.

Keys
  Space          play / pause
  Left / Right   step 0.1s (hold Shift for 1s)
  Home           go to the start
  Delete         remove the selected clip
  Escape         quit

Mouse
  drag a clip    move it on the timeline (snaps to clip edges and the playhead)
  drag the ruler scrub
  -  /  +        zoom the timeline

What this build is
  A native C++ program: its own window, its own renderer, no browser engine.
  Milestone 1: video and audio playback from real files, and a draggable
  timeline. Not the full editor yet, and the interface is in English - Arabic
  text needs the shaping work that comes next.

  FFmpeg is bundled under the LGPL; see FFMPEG-LICENSE-LGPL.txt.
  goby-native-test.exe is the same program built as a console tool for
  diagnostics: run it with --media <a.mp4> <b.mp4> --selftest to get a pass/fail
  report.
