# Stage: the chart tool, rebuilt properly

Recording: `/downloads/goby-native/stage-chart.mp4` — 1280×800, 33 s, the app at
full size: the chart tool opens, its type changes (columns → bars → pie → donut →
columns), the chart lands on the timeline as a clip, and the timeline plays it
back over the footage.

Screenshots: `90-chart-columns.png`, `91-chart-pie.png`, `92-chart-donut.png`,
`93-chart-inserted.png`, `94-chart-playing.png` in `/downloads/goby-native/`.

## What landed

- **A chart is project data, not a picture.** `src/core/Chart.{h,cpp}`: the rows,
  the colours, the timing and the animation are saved with the project
  (`chart` and `chartrow` lines) and drawn from scratch on every frame.
- **One renderer.** The tool panel, the program monitor and the exporter all call
  `drawChart()`. There is no second implementation to drift.
- **Seven types:** columns, horizontal bars, pie, donut, line, area, big number.
- **Six palettes** (Eftekasat, cool, mono, neon, earth, pastel), each with a colour
  per element, and any row can be given its own colour instead.
- **Editable data:** add, remove, set a value, set a label, move a row, sort.
- **Arabic right-to-left order:** the first row is on the right, and horizontal
  bars put their label column on the right.
- **Transparent or filled background**, with its own colour and opacity. Filled is
  the default, because a chart has to be readable over footage.
- **Seconds on screen:** in, hold, out, with an ease, and four entrances (grow,
  rise, fade, wipe).
- **A real panel:** type buttons, palette swatches, background/grid/order toggles,
  in/hold/out steppers, the selected row with its value, add/delete/sort/insert.
  Clicks go through recorded rects, keys 1–7 pick the type, Tab and the arrows move
  between rows, Return inserts.
- **The clip type:** `ClipType::Chart` on any video track, with the clip's
  position, scale and opacity applying to it like any other layer, through the
  same layer-compositing path text uses.

## Tests

95 checks on Linux and 95 on Windows (Wine), **0 failed** on both.

The new checks: palette colour and per-row override · compact values (62 / 1.2k /
3.4M) · in/hold/out timing and a real ease · a column's painted height against its
value (248 px vs 62 px for 100 vs 25) · the entrance growing a bar (84 px → 248 px)
· right-to-left order · pie slices summing to 2π and a donut keeping its hole open
· area filling under the line where a line does not · transparent vs filled
background · editing the data · a chart clip rendering in the program monitor and
stopping at its end · a chart drawing over footage on the same track · the data
surviving a save and a reopen · the tool's panel drawing, a click reaching the
control under the pointer, the keyboard reaching the tool, and the tool handing
the timeline a chart.

## Three real bugs found while building it

1. **A tool held a pointer to a dead context.** `App::runAction` built the
   `ToolContext` as a local; the tool stored `&ctx` and called through it later,
   so inserting a chart jumped to a garbage address. The context now belongs to the
   app (`App::toolCtx_`) and outlives every tool. This is the interference the user
   warned about: two features sharing state one of them did not own.
2. **Timeline badges pointed at a dead local.** `snprintf` into a stack buffer and
   the badge kept the pointer; AddressSanitizer caught the use-after-scope. The
   badge now owns its text.
3. **A waveform reference was invalidated mid-draw.** `waveFor()` returned a
   reference into an `unordered_map` that another clip's entry could rehash. It is a
   `std::map` now, whose references stay valid. Both crashes reproduced under
   AddressSanitizer and are gone in a 34-second scripted run with no report.

## What is still broken

- **Mixed Arabic and Latin in the title render in the wrong order:** "افتعكاسات
  2026" comes out as "2026افتعكاسات". The bidi run for a trailing number is not
  handled in the chart title; the caption text path has the same class of issue.
- **The panel's preview is small.** The chart is drawn in an 86-pixel-tall box
  inside the panel, so the panel is a working preview, not a judging preview.
  It needs a full-size preview toggle.
- **No colour wheel for a row yet.** The model and the renderer support a per-row
  colour; the panel cannot pick one, only the palette can.
- **Labels are not typed in.** A row's label can be set through the API and is
  edited by keyboard only; there is no text field in the panel.
- **No axis numbers or leader lines.** The grid is drawn but not labelled, and pie
  slices have a legend rather than leader lines to their labels.
- **Hard edges.** Shapes are drawn without anti-aliasing: crisp at full size,
  slightly jagged when the chart box is small.
- **No thumbnail on the timeline clip.** A chart clip shows its name and colour,
  not a picture of the chart.
- The other 23 studio tools are still to port; this was the first one, and it is
  now a real tool rather than a placeholder.
