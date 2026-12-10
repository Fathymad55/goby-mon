@echo off
setlocal
cd /d "%~dp0"
if exist .venv\Scripts\activate.bat call .venv\Scripts\activate.bat
python server.py --host 127.0.0.1 --port 3901 %*
pause
