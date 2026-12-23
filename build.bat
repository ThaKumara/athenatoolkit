@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js first: https://nodejs.org & pause & exit /b 1)
call npm install
call npm run dist
echo.
echo Done! Your app: dist\ATHENA.exe
pause
