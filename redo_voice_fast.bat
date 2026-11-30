@echo off
cd /d "%~dp0"
chcp 65001 >nul
set PYTHONIOENCODING=utf-8
echo Start VOICEVOX first (wait until its window is ready). Then press any key.
pause >nul
echo Remaking fixed/STEP audio FAST. A log is saved to voice_log.txt
py -3 gen_voice.py --redo --jobs=8 --syn=8 > voice_log.txt 2>&1
if errorlevel 1 python gen_voice.py --redo --jobs=8 --syn=8 > voice_log.txt 2>&1
type voice_log.txt
echo.
echo Finished. Upload the whole audio folder to GitHub.
pause >nul
