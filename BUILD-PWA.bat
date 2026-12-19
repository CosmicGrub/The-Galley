@echo off
setlocal
title Galley - Build and open the PWA (Windows desktop app)
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 ( echo Node.js missing - run SETUP-AND-RUN.bat first. & pause & exit /b 1 )
if not exist "node_modules\expo" ( call npm ci )

echo [1/2] Building the offline web app into dist\ ...
set EXPO_PUBLIC_GALLEY_PLUS_PREVIEW=1
call npm run build:web
if %errorlevel% neq 0 ( echo Build failed - copy the red text to Claude. & pause & exit /b 1 )

echo.
echo [2/2] Serving it on http://localhost:8080
echo   Open that in Edge or Chrome, then click the "Install Galley" icon
echo   in the address bar. Galley then opens like a normal Windows app,
echo   works offline, and keeps its own Start menu entry.
echo   Keep this window open while you use it the first time.
start "" http://localhost:8080
call npm run serve:web
