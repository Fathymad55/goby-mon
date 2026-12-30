@echo off
chcp 65001 >nul
title Goby mon - قياس الأداء
cd /d "%~dp0"
set "APP="
if exist "Goby mon.exe" set "APP=Goby mon.exe"
if not defined APP if exist "dist\win-unpacked\Goby mon.exe" set "APP=dist\win-unpacked\Goby mon.exe"
if not defined APP if exist "..\Goby mon.exe" set "APP=..\Goby mon.exe"
if not defined APP (
  echo.
  echo   مش لاقي ملف البرنامج "Goby mon.exe" جنب السكربت ده.
  echo   حط السكربت في نفس فولدر البرنامج وجرّب تاني.
  echo.
  pause
  exit /b 1
)
echo.
echo   بيفتح البرنامج في وضع القياس... استنى لحد ما تظهر لوحة الأرقام،
echo   وبعدها الملف بيتحفظ لوحده على الديسكتوب (goby-perf-*.txt).
echo.
start "" "%APP%" --perfbench
exit /b 0
