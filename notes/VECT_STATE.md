# Vector character state (traced build)

## Method that works (use this, not parametric shapes)
Trace his own artwork (downloads/image-3a8816a1.jpg, 1080x1350) into vector polygons:
1. Per-region flood fill (scipy.ndimage.binary_propagation) from seed pixels, within a colour band of the seed colour.
   Seeds used: face (400,320); neck (520,460); hands (180,800),(900,800); sweater (560,620),(400,600),(700,600);
   hair (280,300),(500,60),(740,300) tol 14; body below plate (500,1140) tol 16.
2. clean(): binary_closing + drop small components + binary_fill_holes per region (fills JPEG gaps, kills bleed).
3. smooth(): gaussian_filter 1.6 > 0.5 before tracing (removes jagged self-intersecting contours).
4. Ink = (max channel < 50) & dilate(char colours, 13px), excluding y>=1100 (caption band, drawn as real text);
   keep ink components 120..14000 px. clean(fill=False) and trace WITH holes (eyes, outlines are rings).
5. Moore-neighbour contour trace + RDP eps 1.5 -> JSON polygons; render with evenodd fills in canvas.
6. Plate: ellipse fitted to the brownies blob bbox (cx,cy,rx+22,ry+16); brownies photo cropped to the blob bbox
   (data/plate_food.png) and drawn clipped to the food polygon.
7. base layer = fill_holes(white|blue|hair) drawn first in ink colour so seams between regions read as ink lines.
8. Caption: real RTL text, Noto Sans Arabic 900, ~104px, white fill, black stroke ~20, baseline y=1268.

## Files
- trace/layers.js  window.REF = {base,tan,white,blue,hair,food,ink,plate,foodbox}
- ref2.html        renderer, ?sc=0.889 fills the 960x1200 canvas like his frame
- data/plate_food.png  brownies crop
- /tmp/shot.mjs    CDPPORT=port node shot.mjs url out t w h ; chrome at /usr/bin/google-chrome

## Fixed so far (main's 6:35:42 defects)
sweater hole, dark wedge behind left arm, grey/white bleed on hair/chin/cheek, solid plate + lower body, heavier caption,
plus face ink outline, separate eye whites/pupils/lashes/brows, mitten hands with creases.

## Still wrong (as of side_by_side_14.png)
1. Hair right side is a rectangular slab with a hard vertical edge; should taper to a point at the shoulder.
   Cause: hair grow seed (740,300) leaks into the dark warm background (within tol 14 of (50,34,19)).
2. Hair crown too thin, dark spur above the head.
3. Neck narrower than his; sweater shoulders/sleeves narrower and straighter than his.
4. Plate narrower than his; brownies sit edge to edge instead of inside a visible cream rim.
5. My ink weight slightly heavier than his.
6. Caption sits lower / slightly lighter than his.

## Not parameterised
One pose, one view (front). No body types, no garment sets, no three-quarter or side view yet.
