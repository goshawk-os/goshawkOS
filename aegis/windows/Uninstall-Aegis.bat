@echo off
setlocal
title Aegis Browser — Windows Uninstaller
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1" %*
pause
exit /b %ERRORLEVEL%
