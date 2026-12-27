# Stage: Arabic and Latin in the same line, drawn in the right order

Before: `96-bidi-before.png` (the properties header read «2026افتعكاسات»).
After: `97-bidi-after-header.png` (the same header reads «افتكاسات 2026»).
The whole app after: `95-bidi-after.png`.

## The cause

`TextShaper::shape` asked FriBidi for the paragraph direction and the embedding
levels, then **never used the levels**. It cut the line into "Arabic" and
"not Arabic" runs by codepoint and laid them out in logical order, reversing only
the Arabic run itself. So the space between an Arabic word and a following number
stayed in the Latin run, which put it at the far left of the line, and the number
ended up glued to the wrong side of the word.

The second cause, found while fixing the first: the parens in a label like
«البداية (ث)» were drawn as empty boxes, because they sat inside an Arabic run and
the Arabic face has no glyph for them.

## The fix

- The runs now come from the bidirectional algorithm: runs of equal embedding
  level, walked in FriBidi's own visual order, with each run's direction taken
  from its level (odd = right to left), not from "is it Arabic".
- Neutral characters (spaces, punctuation) take the class of the word they sit
  next to, so a space no longer splits an Arabic sentence into pieces or strands
  itself at the edge of the line.
- Per-character face fallback: a character the chosen face cannot draw is shaped
  with the other face instead of showing a box. A parenthesis inside an Arabic run
  now comes from the Latin face.
- Mirroring is left to HarfBuzz, which applies the font's own right-to-left
  mirroring; doing it in the shaper as well swapped the brackets back.

Every drawn string goes through this one shaper: panel headers, the properties
list, the menu bar, the toolbar, the timeline, dialogs, the status bar, captions,
text clips, chart titles and labels, and file names shown in the UI. There is no
second text path to fix.

## Tests

101 checks on Linux and 101 on Windows, 0 failed. Six are new and each one fails
if the fix is taken out:

- «افتكاسات 2026»: the number sits left of the word and the space stays with the
  word, not at the edge of the line.
- «62% نمو»: the percentage stays with its number, and the number reads first on
  the right, as a right-to-left line reads.
- «المشروع goby-final.mp4 جاهز»: the Latin file name keeps its own left-to-right
  order and its letters are not reversed.
- A Latin line stays left to right and an Arabic line stays right to left.
- «اسم (note) هنا»: the brackets hug the Latin word from both sides.
- The shaped line is wider than its digits alone, so the whole line is drawn.

## What is still broken

- **Numerals in a left-to-right line inside an Arabic app** are drawn in Latin
  order, which is correct, but a line that is *only* digits and punctuation takes
  the app's right-to-left paragraph direction: "1.00" in a field is fine, "12:30"
  is fine, but a bare "1 - 2" can still come out reversed. Text fields that hold
  only numbers need an explicit left-to-right paragraph direction.
- **Font fallback covers the two bundled faces only.** A character neither face
  has still shows a box; the font library block adds more faces and a real
  fallback chain.
- **Line wrapping** is per line, not per paragraph: a long caption that wraps is
  shaped line by line, so a bracket opened on one line and closed on the next is
  not paired.
- The chart list from the previous block is still open: full-size preview in the
  panel, a colour wheel per row, typing a row's name, axis numbers, anti-aliasing,
  and a thumbnail on the chart clip.
