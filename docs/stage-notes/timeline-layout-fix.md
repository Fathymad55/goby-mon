# Stage: timeline layout fix - why the timeline looked strange

Date: 28 Dec 2026. Before: `221-full-plain.png`. After: `240-full-1920.png`
(timeline crop `241-timeline-1920.png`).

## The cause

`App::drawTransport` set a clip for its own band (`p.setClip(0, transportTop,
width, transportH)`) and never cleared it. `Painter::text` and `drawIcon` drop
anything outside the active clip, while `fillRect` does not. The transport row
is drawn before the timeline, so **every text and icon inside the timeline was
silently discarded**: no track names, no ruler numbers, no clip labels. The
rectangles stayed, which is exactly why the timeline looked like an empty grid.

Fix: `p.clearClip()` at the top of `drawTimeline`, plus a regression check that
fails if it is removed (verified by removing it: the check reported
`video1 0, audio1 0, ruler 0, zoom 0`).

## What changed in the layout

1. Track head: one name pill per row, `Video 1` / `Video 2` / `Audio 1`,
   numbered within its own kind, with the kind icon, lock, eye, mute and solo
   beside it. The old two-letter badge is gone: one label per row.
2. Track height 54 px by default, still draggable between 40 and 160.
3. Ruler: numbers at every second while a second is at least 40 px wide, minor
   ticks every second, both clipped to the ruler's left of the zoom cluster.
4. The zoom cluster owns the right 178 px of the ruler and paints its own plate,
   so no number runs under it (checked in the suite).
5. The timeline is as tall as its tracks (`rows x trackH + ruler + scrollbar`),
   capped at 62% of the window and never under 150 px. No empty slab under the
   last track.
6. A 12 px horizontal scrollbar strip sits under the last lane and is always
   drawn.
7. Clip labels and the `fx` badge are clamped to the visible lane, so a clip
   running past the right edge cannot put its text outside the panel (this was a
   real fault the layout audit found once text started rendering again).

## Still open on the timeline (from the user's six points)

- Panel ratios: the library and the inspector are still fixed at 248 / 268 px.
  They need min/max and to follow the window; the timeline already takes the
  rest.
- Track resize has no visible grip: the drag zone works but nothing says so.

## Tests

165 checks, 0 failed (`--selftest`, 1280x800 and 1920x1080 offscreen draws).
New: the timeline draws its track names and ruler numbers; the timeline hugs its
tracks; no ruler number runs under the zoom control.
