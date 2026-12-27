p = 'src/core/Model.h'
s = open(p, encoding='utf-8').read()

s = s.replace('''    // Simple rectangular mask with feather, in frame fractions. w/h 0 = off.
    double maskX = 0.0, maskY = 0.0, maskW = 0.0, maskH = 0.0, maskFeather = 0.05;
};''', '''    // The old single rectangle. It is read only to bring an older project into
    // the mask below, which is now the one place a mask lives.
    double maskX = 0.0, maskY = 0.0, maskW = 0.0, maskH = 0.0, maskFeather = 0.05;
};

// What a mask is cut to. Polygon is the pen: its points are its shape.
enum class MaskShape { None = 0, Rect, Ellipse, Polygon };

// One point of a polygon mask, in frame fractions.
struct MaskPoint {
    double x = 0.0, y = 0.0;
};

// Where the mask sits at one moment of the clip. Between two of these the mask
// glides, so a mask can follow a face across the frame.
struct MaskKey {
    double t = 0.0;              // seconds into the clip
    double x = 0.5, y = 0.5;     // centre of the shape, frame fractions
    double scale = 1.0;
    double rotation = 0.0;       // degrees
};

// The mask on a clip: a shape, a feather, and the motion of the whole shape.
// One mask per clip, applied to whatever the clip draws (footage, text, chart).
struct Mask {
    MaskShape shape = MaskShape::None;
    double x = 0.25, y = 0.25, w = 0.5, h = 0.5;   // box for rect and ellipse
    std::vector<MaskPoint> points;                // polygon, frame fractions
    double feather = 0.02;                        // frame fractions
    bool invert = false;                          // keep the outside instead
    double opacity = 1.0;                         // how much the mask reveals
    std::vector<MaskKey> keys;                    // empty = the mask holds still
    bool active() const { return shape != MaskShape::None; }
};

// The mask's transform at `local` seconds into the clip: interpolated between
// its keys, or the shape's own centre when it has none.
MaskKey maskAt(const Mask& m, double local);

// How much of the frame at (x, y) the mask keeps, 0..1, with the feather and
// the invert taken into account. One function, used by the preview, the export
// and the tests.
double maskCoverage(const Mask& m, double x, double y, double local);''', 1)

s = s.replace('''    Grade grade;''', '''    Grade grade;
    // The clip's mask: shapes, pen points, feather and its own motion.
    Mask mask;''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok model.h')
