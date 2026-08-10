@echo off
cd /d "%~dp0"
title Galley - Run
echo Starting Galley. Scan the QR with Expo Go (phone + PC on same Wi-Fi).
echo Stop later with Ctrl + C.
echo.
call npx expo start
pause
