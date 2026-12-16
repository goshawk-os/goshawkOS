===============================================================================
AEGIS BROWSER FOR WINDOWS 10 / 11 (x64)
Zero-Telemetry, Privacy-Hardened Chromium with Native MV3 Shield
===============================================================================

QUICK INSTALL (No Administrator password required)
-------------------------------------------------------------------------------
1. Extract this entire ZIP archive to a temporary folder.
2. Double-click "Install-Aegis.bat".

What the installer does automatically:
  * Installs Aegis runtime, native MV3 Tracker Shield (167+ tracker domains),
    and Neon Obsidian theme into %LOCALAPPDATA%\AegisBrowser\
  * Automatically installs Ungoogled Chromium (via winget or portable GitHub
    release) if no Chromium engine is present on your PC
  * Applies full Zero-Telemetry Chromium policies to HKCU\Software\Policies\Chromium
  * Creates Desktop & Start Menu shortcuts with the native Aegis icon
  * Registers Aegis Browser in Windows Settings -> Apps -> Default Apps
  * Adds the "aegis" command to your user PATH

COMMAND-LINE USAGE (PowerShell / Windows Terminal / CMD)
-------------------------------------------------------------------------------
  aegis                 Launch Aegis Browser
  aegis --private       Launch an incognito Zero-Trace window
  aegis --diagnostics   Verify Chromium engine, MV3 Shield, and telemetry locks
  aegis --version       Print Aegis Browser version & engine path

SETTING AS DEFAULT BROWSER
-------------------------------------------------------------------------------
Open Windows Settings -> Apps -> Default apps -> search "Aegis Browser" ->
click "Set default".

UNINSTALL
-------------------------------------------------------------------------------
Double-click "Uninstall-Aegis.bat" (or remove "Aegis Browser" from Windows
Settings -> Apps -> Installed apps). You will be asked whether to keep or
delete your bookmarks/profile.
