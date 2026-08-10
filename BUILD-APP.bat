@echo off
setlocal
title Galley - Build development APK
cd /d "%~dp0"

echo ============================================================
echo   GALLEY - build your OWN app (a development APK)
echo   Location: %CD%
echo ============================================================
echo This makes an installable Android app that does NOT need Expo Go,
echo built in Expo's cloud. No Android Studio needed.
echo.

if not exist "app.json" (
  echo  STOP: Run this from inside the Galley project folder
  echo  ^(the one with app.json^), usually  C:\Users\%USERNAME%\Galley
  echo.
  pause
  exit /b 1
)
where node >nul 2>nul
if %errorlevel% neq 0 ( echo Node.js missing - run SETUP-AND-RUN.bat first. ^& pause ^& exit /b 1 )

echo You need a FREE Expo account for the cloud build.
echo If you do NOT have one yet:
echo    1^) Open  https://expo.dev/signup  in your browser
echo    2^) Create a free account and confirm your email
echo    3^) Come back here
echo.
echo Press any key once your Expo account is ready...
pause >nul

echo.
echo [0/4] Making sure the project is installed (first run only)...
if not exist "node_modules\expo" ( call npm install --legacy-peer-deps )

echo [1/4] Adding the development client to the project...
call npx expo install expo-dev-client expo-camera

echo.
echo [2/4] Logging in to Expo - type your account email, then your password...
call npx eas-cli@latest login
if %errorlevel% neq 0 ( echo. ^& echo Login failed. Re-run and recheck your email/password. ^& pause ^& exit /b 1 )

echo.
echo [3/4] Building the Android APK in Expo's cloud...
echo   This takes about 10-20 minutes. Watch the progress here.
echo   If it asks you anything, answer like this:
echo     - "Create an EAS project?"            type  y  then Enter
echo     - "Generate a new Android Keystore?"  choose  Yes
echo.
set EAS_NO_VCS=1
call npx eas-cli@latest build --profile development --platform android
if %errorlevel% neq 0 ( echo. ^& echo Build failed or was cancelled - copy the red text to Claude. ^& pause ^& exit /b 1 )

echo.
echo ============================================================
echo  [4/4] DONE. Scroll up: EAS printed a LINK and a QR code.
echo  On your phone, open that link or scan that QR to INSTALL the
echo  Galley app. Allow "install unknown apps" if your phone asks.
echo.
echo  After it is installed, run  RUN-DEVBUILD.bat  here, then open
echo  Galley on your phone - it connects to your PC automatically.
echo ============================================================
echo.
pause
