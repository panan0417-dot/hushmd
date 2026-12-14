@echo off
rem MDView - optional local server (enables direct file write-back and directory preview)
rem Using a server is NOT required: just double-click index.html.
setlocal
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Python not found. You can still double-click index.html to use MDView.
  pause
  exit /b 1
)
start "" /b python -m http.server 8765 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8765/index.html"
echo MDView is serving on http://127.0.0.1:8765   (close this window to stop)
pause
