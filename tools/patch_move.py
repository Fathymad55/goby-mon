p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

start = s.index('namespace {\n\n// Where the three envelope strips sit inside a clip.')
end = s.index('void App::drawClipEnvelopes(Painter& p, const Clip& c, int x0, int y0, int cw, int ch) {')
block = s[start:end]
s = s[:start] + s[end:]

anchor = 'void App::handleEvent(const InputEvent& ev) {'
assert anchor in s
s = s.replace(anchor, block + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
