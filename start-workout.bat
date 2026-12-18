@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\next\dist\bin\next" (
  echo Install dependencies first: npm.cmd install
  pause
  exit /b 1
)
where npm.cmd >nul 2>nul
if errorlevel 1 set "PATH=%ProgramFiles%\nodejs;%PATH%"
call npm.cmd run dev -- --hostname 0.0.0.0
if errorlevel 1 pause
