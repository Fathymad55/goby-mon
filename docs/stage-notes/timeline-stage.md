# Stage: timeline, tools, icons — manual test note

Recorded: `stage-timeline.mp4` (28 s, 1280x800, captured at ~2 fps and played at
5 fps, so the pace is faster than the real interaction).

## What I did, in order

1. Started the real app with `media/opening.mp4` and `media/second.mp4` (colour
   bars with audio) on the demo project: three video tracks, six audio tracks,
   a callout, a group, markers.
2. Scrubbed the playhead to 2 s, then 6 s. The preview followed, the ruler
   readout moved, the timecode badge stayed inside the ruler.
3. Selected the first video clip on V1. The row highlighted and the properties
   panel filled with sliders.
4. Picked the razor from the tool strip (it highlights), then cut at the
   playhead. The clip split in two; both halves kept their own waveform and
   badges; the tool went back to the arrow.
5. Jumped to 9 s, muted A1 and unmuted it. The waveform and the mix dropped out
   and came back; the M switch lit.
6. Opened the studio tab and the first tool module (infographic chart). Its panel
   drew over the lower preview; the panel's memory was allocated only at that
   moment.
7. Hit Fit. The zoom went to 128% and the whole 16 s project fitted the lanes.
8. Closed the tool. Its buffers were released.

## What I saw that was right

- No label, badge or number overlapped another at either zoom level.
- The cut honoured the magnet and the tool returned to select by itself.
- Muting was audible in the preview and visibly removed the waveform.
- The tool panel appeared without a restart, and closing it freed the memory
  (0 → 633,780 → 0 bytes, asserted in the test suite as well).

## What looked wrong or awkward (not fixed yet)

- The chart tool is a **placeholder**: plain blue bars, A–E labels. The user is
  right. It needs the real chart spec (types, colours, palettes, data editing,
  Arabic labels, animation) before it can be called a tool.
- The icons are legible but a few read weakly at 14 px: the speaker and the
  headphone look similar at that size, and the "fit" glyph is busy.
- The name strip inside a clip is still darker than it should be on audio rows,
  so the waveform's upper area looks empty at a glance.
- The tool panel covers the lower half of the preview while open; Camtasia keeps
  the picture fully visible. This needs moving to a docked panel.
