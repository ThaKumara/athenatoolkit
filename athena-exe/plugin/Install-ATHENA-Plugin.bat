@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Install ATHENA plugin for ZBrush

rem --- ask for administrator rights (Program Files is write-protected) ---
net session >nul 2>&1
if not %errorlevel%==0 (
  echo Asking Windows for permission...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

set "SRC=%~dp0"
set "DLL=%SRC%athena_launcher.dll"
if not exist "%DLL%" set "DLL=%SRC%dll\athena_launcher.dll"
if not exist "%SRC%athena.zsc" ( echo ERROR: athena.zsc not found next to this file. & goto :end )
if not exist "%SRC%athena.txt" ( echo ERROR: athena.txt not found next to this file. & goto :end )
if not exist "%DLL%" ( echo ERROR: athena_launcher.dll not found. & goto :end )

rem --- shared inbox used by the plugin and ATHENA ---
if not exist "%PUBLIC%\ATHENA\inbox" mkdir "%PUBLIC%\ATHENA\inbox"

set FOUND=0
for %%B in ("%ProgramFiles%" "%ProgramW6432%" "%ProgramFiles(x86)%") do (
  for /d %%D in ("%%~B\Maxon ZBrush*" "%%~B\Pixologic\ZBrush*" "%%~B\Maxon\ZBrush*" "%%~B\ZBrush*") do (
    if exist "%%~D\ZStartup\ZPlugs64\" call :install "%%~D\ZStartup\ZPlugs64"
  )
)

if %FOUND%==0 (
  echo.
  echo ZBrush was not found automatically.
  echo Drag your ZPlugs64 folder into this window and press Enter.
  echo   Example: C:\Program Files\Maxon ZBrush 2025\ZStartup\ZPlugs64
  set "MAN="
  set /p "MAN=Folder: "
  set "MAN=!MAN:"=!"
  if defined MAN if exist "!MAN!\" call :install "!MAN!"
)
if %FOUND%==0 ( echo. & echo Nothing was installed. ) else ( echo. & echo Done. Restart ZBrush, then open ZPlugin ^> Athena. )
goto :end

:install
set "T=%~1"
echo Installing into: %T%
if not exist "%T%\AthenaData" mkdir "%T%\AthenaData"
copy /y "%SRC%athena.zsc" "%T%\athena.zsc" >nul || goto :fail
copy /y "%SRC%athena.txt" "%T%\athena.txt" >nul || goto :fail
copy /y "%DLL%" "%T%\AthenaData\athena_launcher.dll" >nul || goto :fail
set FOUND=1
echo   OK: athena.zsc, athena.txt, AthenaData\athena_launcher.dll
exit /b 0
:fail
echo   FAILED to copy into %T%
exit /b 1

:end
echo.
pause
endlocal
