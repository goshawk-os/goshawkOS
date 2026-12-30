@echo off
setlocal
title Aegis Browser — Windows Installer
echo.
echo ==============================================================================
echo   Aegis Browser for Windows 10 / 11
echo   Clean, Crisp, Fast, Zero-Telemetry Private Web Browser
echo ==============================================================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" (
    echo.
    echo Installation encountered an error ^(code %EXIT_CODE%^).
    pause
)
exit /b %EXIT_CODE%
