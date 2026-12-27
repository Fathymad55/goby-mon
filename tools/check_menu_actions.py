import re
src = open('/workspace/goby-native/src/ui/App.cpp', encoding='utf-8').read()
start = src.index('void App::runAction(int action) {')
end = src.index('\nvoid App::', start + 10)
body = src[start:end]
handled = set(re.findall(r'case (Act\w+)\s*:', body)) | set(re.findall(r'action == (Act\w+)', body))
menus = re.findall(r'\{T\(Str::(\w+)\), (Act\w+), (?:true|false)\}', src)
print('menu items found:', len(menus))
for label, a in menus:
    if a == 'ActNone':
        print('INERT  ', label)
    else:
        print(('WORKS  ' if a in handled else 'DEAD   '), label, a)
