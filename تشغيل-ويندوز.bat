@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Goby mon
set PY=
where py >nul 2>nul && set PY=py
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY goto nopy
del /q "%~dp0port.tmp" >nul 2>nul
%PY% -c "import socket;s=socket.socket();s.bind(('127.0.0.1',0));open('port.tmp','w').write(str(s.getsockname()[1]));s.close()"
if not exist "%~dp0port.tmp" goto nopy
set /p PORT=<"%~dp0port.tmp"
del /q "%~dp0port.tmp" >nul 2>nul
echo.
echo   Goby mon شغال على: http://127.0.0.1:%PORT%/index.html
echo   سيب الشاشة دي مفتوحة وانت بتستخدم البرنامج. لما تقفلها البرنامج بيقف.
echo.
start "" "http://127.0.0.1:%PORT%/index.html"
%PY% -m http.server %PORT% --bind 127.0.0.1 --directory "%~dp0app"
goto end
:nopy
echo.
echo   مفيش Python على الجهاز، وهو محتاج Python 3 عشان يشغل البرنامج في المتصفح.
echo.
echo   1) نزّل Python من: https://www.python.org/downloads/
echo   2) وقت التثبيت علّم على: Add python.exe to PATH
echo   3) شغّل الملف ده تاني.
echo.
pause
:end
endlocal
