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

REM ===== 3. Prepare project (Expo controls all versions) =====
echo [1/5] Preparing project...
node -e "const f=require('fs');const j=JSON.parse(f.readFileSync('package.json'));j.main='expo-router/entry';j.dependencies={expo:'56'};j.devDependencies={tsx:'^4.19.0'};f.writeFileSync('package.json',JSON.stringify(j,null,2));"

REM ===== 4. Clean any half-finished install =====
if exist node_modules rmdir /S /Q node_modules
if exist package-lock.json del /Q package-lock.json
if exist ".expo" rmdir /S /Q ".expo"

echo [2/5] Installing Expo - takes a few minutes, lots of text is normal...
call npm install --legacy-peer-deps
if %errorlevel% neq 0 ( echo. & echo npm install failed - copy the red text above to Claude. & pause & exit /b 1 )

echo [3/5] Adding the app libraries at SDK-correct versions...
call npx expo install expo-router expo-constants expo-linking expo-status-bar expo-sqlite expo-haptics expo-camera react-native-reanimated react-native-worklets react-native-safe-area-context react-native-screens react react-native typescript @types/react

echo [4/5] Final version alignment...
call npx expo install --fix

echo [5/5] Verifying...
if not exist "node_modules\expo-router" ( echo. & echo Something is still missing - copy everything above to Claude. & pause & exit /b 1 )

echo.
echo ============================================================
echo  SUCCESS. Starting the app - scan the QR with Expo Go.
echo  Phone + PC on the SAME Wi-Fi.
echo  iPhone: open Camera, point at QR, tap the banner.
echo  Android: open Expo Go, tap "Scan QR code".
echo  Stop later with Ctrl + C.
echo ============================================================
echo.
call npx expo start
pause
