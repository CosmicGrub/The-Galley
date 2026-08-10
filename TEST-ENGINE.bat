@echo off
cd /d "%~dp0"
title Galley - Test the engine
echo Running 56 checks on the core logic. No phone needed.
echo (First run downloads a small helper - that's normal.)
echo.
call npx --yes tsx test/engine.test.ts
echo.
pause
