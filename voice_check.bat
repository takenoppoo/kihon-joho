@echo off
cd /d "%~dp0"
set PYTHONIOENCODING=utf-8
py -3 voice_sync.py --check
if errorlevel 1 python voice_sync.py --check
pause >nul
