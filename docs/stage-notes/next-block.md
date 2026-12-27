# Next block: the fixes he asked for, with what I already found

Order as he asked: the bidi first, as an app-wide fix, then the chart list.

## 1. Bidi: the cause is already located

`TextShaper::shape` (`src/ui/TextShaper.cpp:63-90`) asks FriBidi for the paragraph
direction and the embedding levels, then **never uses the levels**. It splits the
line into Arabic and non-Arabic runs and lays the runs out in *logical* order,
reversing only the Arabic runs themselves.

That is why «افتكاسات 2026» draws as «2026افتكاسات»: in a right-to-left paragraph
the Latin/digit run has to be placed on the left, which means the run order is
reversed for an RTL paragraph, not just the glyphs inside the Arabic run.

The fix, in one place:

- keep the levels from `fribidi_get_par_embedding_levels`;
- reorder the runs by level for display (`fribidi_reorder_line`, or the standard
  "highest level first" pass over the run list), so run order is visual;
- take each run's direction from its level parity (odd = RTL), not from "is it
  Arabic": a run of Latin inside an RTL paragraph keeps LTR glyphs but sits in a
  visual position decided by the levels;
- apply FriBidi mirroring for brackets and punctuation (`fribidi_get_mirror_char`),
  and set the HarfBuzz buffer direction per run from the level;
- numbers keep their own LTR order inside the run (already true), and a trailing
  `%` in «62% نمو» must stay attached to the number on its left, which the levels
  already encode.

Tests to add, each of which fails today: «افتكاسات 2026» · «62% نمو» · a caption
mixing an Arabic sentence with a Latin file name · a fully Latin line in an
Arabic-app paragraph · an Arabic line with a bracketed Latin word. Test the
*visual* order of runs, not only that something was drawn: compare the run order
the shaper produces against the expected order.

Then the chart title and labels inherit the fix, because they go through the same
shaper. Nothing in the chart needs its own bidi code.

## 2. The rest of the list

- **Full-size preview in the tool panel.** The panel gives the chart an 86-pixel
  box; it needs a toggle that shows the chart at the size it will be on the frame
  (the preview area itself), with the controls below it.
- **A colour wheel per row**, the same control the rest of the app uses (one
  colour control, never a second one), sitting next to the palettes.
- **Typing a row's name** in the panel: a real text field with the caret, the same
  one the slider's typed entry uses.
- **Axis numbers and value labels** where the type calls for them: numbers on the
  grid for columns and bars, values on the line's points, percentages in the pie's
  legend (already there), and the big number's label.
- **Anti-aliasing on every drawn edge.** The chart's shapes are filled with hard
  edges; they need coverage-based edges (4x vertical sampling per pixel is enough
  and stays cheap), so the chart does not look jagged next to video.
- **A thumbnail on the chart clip** in the timeline: render the chart once into a
  small buffer at insert time and cache it against the clip id, the way a video
  clip's filmstrip is cached.

## State at the end of the last run

95/95 on Linux and 95/95 on Windows, 0 failed. Tag `chart-verified`, commit
`fa12e12`, tree clean apart from the Windows build directory. No push.
