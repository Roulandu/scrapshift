@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24, then run Start-Server.cmd again.
  pause
  exit /b 1
)
node server.cjs
pause
