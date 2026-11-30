@echo off
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
echo Start VOICEVOX first, then press any key. (Not needed if you only delete audio.)
pause >nul
py -3 voice_sync.py
if errorlevel 1 python voice_sync.py
echo.
echo Done. Press any key to close.
pause >nul
