@echo off
REM Dubbelklik dit bestand om de trendtracker lokaal te openen.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is niet geinstalleerd. Zie README.md, stap "Lokaal openen".
  pause
  exit /b 1
)
if not exist node_modules (
  echo Eerste keer: onderdelen installeren, dit duurt een minuutje...
  call npm install
)
echo De site opent zo in je browser. Sluit dit venster om te stoppen.
call npm run dev
