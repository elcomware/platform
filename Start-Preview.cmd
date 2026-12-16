@echo off
setlocal
cd /d "%~dp0prototype" || exit /b 1
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24, then reopen this file.
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  echo The site has not been built. In the prototype folder run npm ci and then npm run build.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:4328/concepts/ in your browser to compare all three designs.
echo Open http://127.0.0.1:4328/ for the homepage. Press Ctrl+C to stop.
node scripts\test-server.mjs
if errorlevel 1 pause
