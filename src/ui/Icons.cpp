#include "ui/Icons.h"

#include "ui/Painter.h"

#include <algorithm>
#include <cmath>

namespace goby {
namespace {

// Everything is authored on a 16x16 grid and scaled to the requested size, so an
// icon never depends on a font or an image file.
struct Pen {
    Painter& p;
    int ox, oy;
    double s;      // pixels per grid unit
    uint32_t c;

    int X(double v) const { return ox + (int)std::lround(v * s); }
    int Y(double v) const { return oy + (int)std::lround(v * s); }

    void line(double x0, double y0, double x1, double y1) const {
        int steps = (int)std::max(1.0, std::max(std::fabs(x1 - x0), std::fabs(y1 - y0)) * s * 1.6);
        int t = std::max(1, (int)std::lround(s));
        for (int i = 0; i <= steps; ++i) {
            double f = (double)i / steps;
            int px = X(x0 + (x1 - x0) * f), py = Y(y0 + (y1 - y0) * f);
            p.fillRect(px - t / 2, py - t / 2, t, t, c);
        }
    }
    void box(double x, double y, double w, double h) const {
        line(x, y, x + w, y);
        line(x + w, y, x + w, y + h);
        line(x + w, y + h, x, y + h);
        line(x, y + h, x, y);
    }
    void disc(double cx, double cy, double r, bool filled = true) const {
        int ri = (int)std::lround(r * s);
        if (filled) {
            p.fillEllipse(X(cx), Y(cy), ri, ri, c);
        } else {
            for (int a = 0; a < 360; a += 8) {
                double rad = a * 3.14159265358979 / 180.0;
                p.fillRect(X(cx + std::cos(rad) * r), Y(cy + std::sin(rad) * r),
                           std::max(1, (int)std::lround(s)), std::max(1, (int)std::lround(s)), c);
            }
        }
    }
    void tri(double x0, double y0, double x1, double y1, double x2, double y2) const {
        p.fillTriangle(X(x0), Y(y0), X(x1), Y(y1), X(x2), Y(y2), c);
    }
};

} // namespace

void drawIcon(Painter& p, Icon id, int x, int y, int size, uint32_t color) {
    Pen g{p, x, y, (double)size / 16.0, color};
    switch (id) {
        case Icon::Select:      // cursor arrow
            g.tri(4, 2, 4, 12, 12, 8);
            g.line(4, 8, 7, 13);
            break;
        case Icon::Razor:       // blade over a cut line
            g.box(3, 2, 5, 6);
            g.line(2, 12, 14, 12);
            g.line(11, 3, 11, 10);
            break;
        case Icon::Text:
            g.line(3, 3, 13, 3);
            g.line(8, 3, 8, 13);
            g.line(6, 13, 10, 13);
            break;
        case Icon::Hand:
            g.box(5, 6, 6, 7);
            g.line(5, 6, 5, 2);
            g.line(7, 6, 7, 2);
            g.line(9, 6, 9, 3);
            g.line(11, 6, 11, 4);
            break;
        case Icon::Lock:
            g.box(3, 7, 10, 7);
            g.line(5, 7, 5, 5);
            g.line(11, 7, 11, 5);
            g.line(5, 5, 11, 5);
            break;
        case Icon::Unlock:
            g.box(3, 7, 10, 7);
            g.line(11, 7, 11, 4);
            g.line(11, 4, 8, 4);
            break;
        case Icon::Eye:         // almond outline with a pupil
            g.disc(8, 8, 5.2, false);
            g.disc(8, 8, 2.0);
            break;
        case Icon::EyeOff:
            g.disc(8, 8, 5.2, false);
            g.line(2, 13, 14, 3);
            break;
        case Icon::Speaker:
            g.box(2, 6, 3, 4);
            g.tri(5, 6, 9, 3, 9, 13);
            g.tri(5, 10, 9, 3, 9, 13);
            g.line(11, 6, 13, 10);
            g.line(13, 6, 11, 10);
            break;
        case Icon::SpeakerOff:
            g.box(2, 6, 3, 4);
            g.tri(5, 6, 9, 3, 9, 13);
            g.tri(5, 10, 9, 3, 9, 13);
            break;
        case Icon::Headphones:
            g.line(3, 10, 3, 7);
            g.line(3, 7, 8, 3);
            g.line(8, 3, 13, 7);
            g.line(13, 7, 13, 10);
            g.box(2, 9, 3, 5);
            g.box(11, 9, 3, 5);
            break;
        case Icon::Mic:
            g.box(6, 2, 4, 8);
            g.line(3, 8, 3, 10);
            g.line(13, 8, 13, 10);
            g.line(3, 10, 13, 10);
            g.line(8, 10, 8, 14);
            break;
        case Icon::Fx:          // three sliders
            g.line(2, 4, 14, 4);
            g.line(2, 8, 14, 8);
            g.line(2, 12, 14, 12);
            g.disc(6, 4, 1.4);
            g.disc(11, 8, 1.4);
            g.disc(5, 12, 1.4);
            break;
        case Icon::Keyframe:
            g.line(8, 2, 14, 8);
            g.line(14, 8, 8, 14);
            g.line(8, 14, 2, 8);
            g.line(2, 8, 8, 2);
            break;
        case Icon::Freeze:      // snowflake
            for (int a = 0; a < 3; ++a) {
                double rad = a * 3.14159265358979 / 3.0;
                g.line(8 - std::cos(rad) * 6, 8 - std::sin(rad) * 6, 8 + std::cos(rad) * 6,
                       8 + std::sin(rad) * 6);
            }
            break;
        case Icon::Speed:       // gauge
            g.line(3, 12, 3, 8);
            g.line(3, 8, 8, 3);
            g.line(8, 3, 13, 8);
            g.line(13, 8, 13, 12);
            g.line(8, 11, 11, 6);
            break;
        case Icon::Chain:
            g.disc(5, 8, 3, false);
            g.disc(11, 8, 3, false);
            break;
        case Icon::Play:
            g.tri(5, 3, 5, 13, 13, 8);
            break;
        case Icon::SkipStart:
            // A bar and a triangle pointing at it: back to the first frame.
            g.box(4, 3, 2, 10);
            g.tri(13, 3, 13, 13, 7, 8);
            break;
        case Icon::StepBack:
            g.box(3, 5, 1, 6);
            g.tri(12, 4, 12, 12, 7, 8);
            break;
        case Icon::StepForward:
            g.box(12, 5, 1, 6);
            g.tri(4, 4, 4, 12, 9, 8);
            break;
        case Icon::Pause:
            g.box(4, 3, 3, 10);
            g.box(9, 3, 3, 10);
            break;
        case Icon::Scissors:
            g.line(3, 3, 11, 11);
            g.line(13, 3, 5, 11);
            g.disc(4, 12, 2, false);
            g.disc(12, 12, 2, false);
            break;
        case Icon::Copy:
            g.box(3, 3, 8, 8);
            g.box(6, 6, 8, 8);
            break;
        case Icon::Trash:
            g.line(3, 5, 13, 5);
            g.box(5, 5, 6, 9);
            g.line(6, 2, 10, 2);
            break;
        case Icon::Magnet:
            g.line(3, 3, 3, 11);
            g.line(13, 3, 13, 11);
            g.line(3, 11, 13, 11);
            g.line(5, 3, 5, 9);
            g.line(11, 3, 11, 9);
            break;
        case Icon::ZoomIn:
            g.disc(7, 7, 4, false);
            g.line(10, 10, 14, 14);
            g.line(5, 7, 9, 7);
            g.line(7, 5, 7, 9);
            break;
        case Icon::ZoomOut:
            g.disc(7, 7, 4, false);
            g.line(10, 10, 14, 14);
            g.line(5, 7, 9, 7);
            break;
        case Icon::Fit:
            g.line(2, 6, 2, 2);
            g.line(2, 2, 6, 2);
            g.line(14, 6, 14, 2);
            g.line(14, 2, 10, 2);
            g.line(2, 10, 2, 14);
            g.line(2, 14, 6, 14);
            g.line(14, 10, 14, 14);
            g.line(14, 14, 10, 14);
            break;
        case Icon::Plus:
            g.line(8, 3, 8, 13);
            g.line(3, 8, 13, 8);
            break;
        case Icon::Minus:
            g.line(3, 8, 13, 8);
            break;
        case Icon::ChevronDown:
            g.line(4, 6, 8, 10);
            g.line(8, 10, 12, 6);
            break;
        case Icon::Settings:
            g.disc(8, 8, 2.2, false);
            g.disc(8, 8, 6, false);
            break;
        case Icon::Folder:
            g.line(2, 5, 7, 5);
            g.line(7, 5, 8, 7);
            g.box(2, 5, 12, 8);
            break;
        case Icon::Image:
            g.box(2, 3, 12, 10);
            g.disc(6, 7, 1.4);
            g.line(3, 12, 7, 8);
            g.line(7, 8, 13, 12);
            break;
        case Icon::Waveform:
            g.line(2, 8, 3, 8);
            g.line(5, 4, 5, 12);
            g.line(7, 2, 7, 14);
            g.line(9, 5, 9, 11);
            g.line(11, 3, 11, 13);
            g.line(13, 7, 13, 9);
            break;
        // Item kinds. Each one is the object itself, not a letter: a strip of
        // film, a wave, a letter, a picture, a rising bar.
        case Icon::ItemVideo:
            g.box(2, 4, 12, 8);
            g.line(5, 4, 5, 12);
            g.line(11, 4, 11, 12);
            g.line(2, 8, 14, 8);
            break;
        case Icon::ItemAudio:
            g.line(3, 8, 4, 8);
            g.line(6, 4, 6, 12);
            g.line(8, 2, 8, 14);
            g.line(10, 5, 10, 11);
            g.line(12, 7, 12, 9);
            break;
        case Icon::ItemText:
            g.line(3, 3, 13, 3);
            g.line(8, 3, 8, 13);
            g.line(6, 13, 10, 13);
            break;
        case Icon::ItemImage:
            g.box(2, 4, 12, 9);
            g.disc(5, 7, 1.3);
            g.line(3, 12, 7, 8);
            g.line(7, 8, 10, 11);
            g.line(10, 11, 12, 9);
            break;
        case Icon::ItemChart:
            g.line(2, 13, 14, 13);
            g.line(4, 13, 4, 9);
            g.line(7, 13, 7, 5);
            g.line(10, 13, 10, 7);
            g.line(13, 13, 13, 3);
            break;
        // Sections. A simple shape each, so the eye learns them once.
        case Icon::SecMedia:
            g.box(2, 3, 12, 10);
            g.line(2, 6, 14, 6);
            g.line(6, 3, 6, 13);
            break;
        case Icon::SecPreview:
            g.box(1, 4, 14, 8);
            g.tri(6, 6, 6, 10, 10, 8);
            break;
        case Icon::SecTimeline:
            g.line(1, 5, 15, 5);
            g.line(1, 9, 15, 9);
            g.line(1, 12, 15, 12);
            g.line(4, 3, 4, 13);
            break;
        case Icon::SecInspector:
            g.box(3, 2, 10, 12);
            g.line(5, 5, 11, 5);
            g.line(5, 8, 11, 8);
            g.line(5, 11, 9, 11);
            break;
        case Icon::SecTools:
            g.line(4, 3, 11, 10);
            g.line(11, 3, 4, 10);
            g.line(2, 13, 6, 13);
            break;
        case Icon::SecExport:
            g.line(8, 2, 8, 9);
            g.line(5, 6, 8, 2);
            g.line(11, 6, 8, 2);
            g.line(3, 11, 13, 11);
            g.line(3, 11, 3, 14);
            g.line(13, 11, 13, 14);
            g.line(3, 14, 13, 14);
            break;
        // The mask and the pen.
        case Icon::Mask:
            g.box(2, 3, 12, 10);
            g.disc(8, 8, 3.2, false);
            break;
        case Icon::Pen:
            g.line(3, 13, 11, 4);
            g.line(11, 4, 13, 3);
            g.line(3, 13, 5, 12);
            g.line(5, 12, 4, 11);
            break;
        case Icon::Help:
            g.disc(8, 8, 6, false);
            g.line(6, 6, 8, 4);
            g.line(8, 4, 10, 6);
            g.line(10, 6, 8, 9);
            g.line(8, 9, 8, 10);
            g.disc(8, 11.5, 0.8);
            break;
        case Icon::Undo:
            g.line(4, 8, 12, 8);
            g.line(4, 8, 7, 5);
            g.line(4, 8, 7, 11);
            g.line(12, 8, 12, 12);
            break;
        case Icon::Redo:
        case Icon::RedoArrow:
            g.line(4, 8, 12, 8);
            g.line(12, 8, 9, 5);
            g.line(12, 8, 9, 11);
            g.line(4, 8, 4, 12);
            break;
        case Icon::Save:
            g.box(3, 3, 10, 10);
            g.line(6, 3, 6, 7);
            g.line(6, 7, 10, 7);
            g.line(5, 13, 11, 13);
            break;
        default:
            break;
    }
}

} // namespace goby
