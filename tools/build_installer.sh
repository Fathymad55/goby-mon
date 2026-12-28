#!/bin/bash
# Build GobyMon-Setup.exe: payload -> object -> link with mingw.
set -eu
HERE=/workspace/goby-native/tools/installer
MINGW=/workspace/mingw64/usr/bin
cd "$HERE"
python3 mkpayload.py /downloads/GobyMon-win "$HERE/payload.bin" | tail -2
"$MINGW/x86_64-w64-mingw32-objcopy" -I binary -O pe-x86-64 -B i386:x86-64 \
    payload.bin payload.o
cat > setup.manifest <<'EOF'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <assemblyIdentity version="1.0.0.0" processorArchitecture="amd64" name="GobyMonSetup" type="win32"/>
  <description>Goby Mon setup</description>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">
    <security><requestedPrivileges>
      <requestedExecutionLevel level="requireAdministrator" uiAccess="false"/>
    </requestedPrivileges></security>
  </trustInfo>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true</dpiAware>
    </windowsSettings>
  </application>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>
    </application>
  </compatibility>
</assembly>
EOF
"$MINGW/x86_64-w64-mingw32-windres" setup.rc -O coff -o manifest.o
"$MINGW/x86_64-w64-mingw32-gcc" -O2 -municode -mwindows \
    -o /downloads/GobyMon-Setup.exe installer.c manifest.o payload.o \
    -lole32 -luuid -lshell32 -lshlwapi -ladvapi32
ls -lh /downloads/GobyMon-Setup.exe
