@echo off
setlocal
set "AEGIS_HOME=%LOCALAPPDATA%\AegisBrowser"
if not exist "%AEGIS_HOME%\aegis-launcher.ps1" set "AEGIS_HOME=%~dp0.."

if "%~1"=="--diagnostics" goto :cli
if "%~1"=="--privacy-check" goto :cli
if "%~1"=="--version" goto :cli

wscript.exe //B //NoLogo "%AEGIS_HOME%\Aegis.vbs" %*
exit /b 0

:cli
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%AEGIS_HOME%\aegis-launcher.ps1" %*
exit /b %ERRORLEVEL%
