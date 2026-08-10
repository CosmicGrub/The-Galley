@echo off
cd /d "%~dp0"
title Galley - Run (development build)
echo Starting the dev server for your installed Galley app.
echo Open Galley on your phone (same Wi-Fi) - it connects automatically,
echo or scan the QR below from inside the app.
echo Stop later with Ctrl + C.
echo.
call npx expo start --dev-client
pause
