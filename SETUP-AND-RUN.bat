@echo off
setlocal
title Galley - Setup and Run
cd /d "%~dp0"

REM ===== 1. Run from a clean, short, space-free path =====
set "DEST=%USERPROFILE%\Galley"
if /I not "%CD%"=="%DEST%" (
  echo ============================================================
  echo  Moving the project to a clean location:
  echo    %DEST%
  echo  ^(spaces or long/nested paths break npm on Windows^)
  echo ============================================================
  if not exist "%DEST%" mkdir "%DEST%"
  robocopy "%~dp0." "%DEST%" /E /XD node_modules .expo >nul
  echo Done. Reopening from the clean folder...
  start "" "%DEST%\SETUP-AND-RUN.bat"
  exit /b 0
)

echo ============================================================
echo   GALLEY - one-click setup and run
echo   Location: %CD%
echo ============================================================
echo.

REM ===== 2. Make sure Node.js is installed =====
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js is not installed. Installing it now with winget...
  echo Click Yes if Windows asks for permission.
  echo.
  winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
  echo.
  echo ------------------------------------------------------------
  echo  Node installed. CLOSE this window, then double-click
  echo  SETUP-AND-RUN.bat ONE more time to finish.
  echo ------------------------------------------------------------
  echo.
  pause
  exit /b 0
)

REM ===== 3. Install exactly what package-lock.json pins (never rewrites versions) =====
if exist ".expo" rmdir /S /Q ".expo"
call npm ci
if %errorlevel% neq 0 ( echo. & echo npm ci failed - copy the red text above to Claude. & pause & exit /b 1 )

if not exist "node_modules\expo-router" ( echo. & echo Something is still missing - copy everything above to Claude. & pause & exit /b 1 )

call npx expo start
pause
