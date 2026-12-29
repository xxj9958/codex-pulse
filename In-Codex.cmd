@echo off
cd /d "%~dp0skills\codex-pulse" || exit /b 1
echo Open http://127.0.0.1:46187 in the Codex browser.
node server.cjs
if errorlevel 1 pause
