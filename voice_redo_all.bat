@echo off
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
echo Start VOICEVOX first, then press any key.
echo This remakes ALL audio from the current text.
pause >nul
py -3 voice_sync.py --force --yes --jobs=10 --syn=10
if errorlevel 1 python voice_sync.py --force --yes --jobs=10 --syn=10
echo.
echo Done. Press any key to close.
pause >nul
