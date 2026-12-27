// A chart is project data, not a picture of a chart: the rows, the colours, the
// timing and the animation are saved with the project and drawn from scratch on
// every frame. The tool panel, the program monitor and the exporter all call the
// same renderer, so what the panel shows is what the file contains.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace goby {

class Painter;

// A label too wide for its slot comes back as two lines instead of being cut.
std::vector<std::string> wrapLabel(Painter& p, const std::string& text, int px, int maxW);

class Painter;

enum class ChartType { Column = 0, Bar, Pie, Donut, Line, Area, BigNumber, Count };
enum class ChartEase { Linear = 0, EaseOut, EaseInOut, Count };
enum class ChartEntrance { Grow = 0, Rise, Fade, Wipe, Count };

struct ChartRow {
    std::string label;
    double value = 0.0;
    uint32_t color = 0;   // 0 = use the palette colour for this row
};

struct Chart {
    ChartType type = ChartType::Column;
    int palette = 0;
    std::vector<ChartRow> rows;
    std::string title;
    // Transparent or filled background, with its own opacity. A transparent
    // chart leaves whatever is under it showing through, including a donut's
    // hole.
    bool transparent = false;
    uint32_t background = 0xff11151a;
    int backgroundAlpha = 235;
    // Sizes are given at a 560-pixel-tall chart box and scale with the box.
    int labelPx = 24;
    int valuePx = 24;
    bool showValues = true;
    bool showGrid = true;
    bool rtl = true;          // Arabic order: the first row is on the right
    int decimals = 0;
    // The box the chart occupies on the frame, as fractions of the frame.
    double boxW = 0.74;
    double boxH = 0.54;
    // Seconds on screen: in, hold, out.
    double enterSeconds = 0.7;
    double holdSeconds = 2.4;
    double exitSeconds = 0.5;
    ChartEase ease = ChartEase::EaseOut;
    ChartEntrance entrance = ChartEntrance::Grow;
};

// Palettes: six sets of eight colours, each usable for both a dark and a light
// background. Colour 0 of a palette is its lead colour.
int paletteCount();
const char* paletteNameAr(int i);
const char* paletteNameEn(int i);
uint32_t paletteColor(int palette, int index);
// The colour a row is drawn in: its own when set, the palette's otherwise.
uint32_t rowColor(const Chart& c, int row);

// --- data editing (each returns true when it changed the chart) -------------
bool addRow(Chart& c, const std::string& label, double value);
bool removeRow(Chart& c, int index);
bool setValue(Chart& c, int index, double value);
bool setLabel(Chart& c, int index, const std::string& label);
bool setRowColor(Chart& c, int index, uint32_t color);
bool moveRow(Chart& c, int from, int to);
void sortRowsDescending(Chart& c);

double chartMaxValue(const Chart& c);
double chartTotalValue(const Chart& c);
// "62", "1.2k", "3.4M", "45%": compact, Latin digits, no trailing ".0".
std::string formatValue(double v, int decimals);

// --- timing -----------------------------------------------------------------
double chartSeconds(const Chart& c);
double easeProgress(ChartEase e, double p);
// 0 before the entrance starts, climbing to 1 when it is fully in.
double chartProgress(const Chart& c, double t);
// 0 outside the chart's life, 1 while it holds, fading over the exit.
double chartAlpha(const Chart& c, double t);
bool chartVisible(const Chart& c, double t);

// --- geometry ---------------------------------------------------------------
struct ChartSlice { double start = 0.0; double sweep = 0.0; };
std::vector<ChartSlice> pieSlices(const Chart& c);
// The rect a row's bar occupies, in the same coordinates the renderer uses.
struct ChartBar { int row = -1; int x = 0, y = 0, w = 0, h = 0; };
ChartBar chartBar(const Chart& c, int row, int x, int y, int w, int h);
// The row under a point, or -1.
int chartHitRow(const Chart& c, int x, int y, int w, int h, int px, int py);

// --- the one renderer -------------------------------------------------------
// t is the clip-local time in seconds. A Painter in layer mode (the compositor's
// scratch layer) receives the chart with its own alpha, so clip opacity and
// transitions apply to it like any other layer.
void drawChart(Painter& p, const Chart& c, int x, int y, int w, int h, double t);

// The demo chart a new chart clip starts with: the user's own numbers, so the
// first thing on screen is a real infographic and not five letters.
Chart demoChart();

} // namespace goby
