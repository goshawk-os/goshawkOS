# ==============================================================================
# Aegis Browser for Windows 10 / 11 - Clean Uninstaller
# ==============================================================================
param(
    [switch]$KeepProfile,
    [switch]$Force
)

$ErrorActionPreference = 'SilentlyContinue'
$InstallDir = Join-Path $env:LOCALAPPDATA 'AegisBrowser'
$BinDir     = Join-Path $InstallDir 'bin'
$ProfileDir = Join-Path $InstallDir 'profile'

Write-Host ""
Write-Host "============================================================" -ForegroundColor Yellow
Write-Host "  AEGIS BROWSER - Windows Uninstaller" -ForegroundColor Yellow
Write-Host "============================================================" -ForegroundColor Yellow

# 1. Stop any running portable Aegis Chromium engine processes
$enginePrefix = Join-Path $InstallDir 'engine'
Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" | ForEach-Object {
    if ($_.ExecutablePath -and $_.ExecutablePath.StartsWith($enginePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Process -Id $_.ProcessId -Force
    }
}

# 2. Remove shortcuts
$startMenuDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$desktopDir   = [Environment]::GetFolderPath('Desktop')
foreach ($lnk in @(
    (Join-Path $startMenuDir 'Aegis Browser.lnk'),
    (Join-Path $startMenuDir 'Aegis Browser (Private).lnk'),
    (Join-Path $desktopDir 'Aegis Browser.lnk')
)) {
    if (Test-Path -LiteralPath $lnk) {
        Remove-Item -LiteralPath $lnk -Force
    }
}
Write-Host "  [OK] Removed Desktop and Start Menu shortcuts" -ForegroundColor Green

# 3. Remove Windows Default Apps & Add/Remove Programs registrations
Remove-Item -Path 'HKCU:\Software\Clients\StartMenuInternet\AegisBrowser' -Recurse -Force
Remove-Item -Path 'HKCU:\Software\Classes\AegisHTML' -Recurse -Force
Remove-Item -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AegisBrowser' -Recurse -Force
Remove-ItemProperty -Path 'HKCU:\Software\RegisteredApplications' -Name 'AegisBrowser' -Force
Write-Host "  [OK] Removed Windows Shell & Default Apps registrations" -ForegroundColor Green

# 4. Remove Aegis zero-telemetry & home page policy keys from HKCU\Software\Policies\Chromium
$policyJson = Join-Path $InstallDir 'policies\aegis-zero-telemetry.json'
$regPolicy  = 'HKCU:\Software\Policies\Chromium'
if (Test-Path -LiteralPath $regPolicy) {
    try {
        if (Test-Path -LiteralPath $policyJson) {
            $policyObj = Get-Content -LiteralPath $policyJson -Raw -Encoding UTF8 | ConvertFrom-Json
            foreach ($prop in $policyObj.PSObject.Properties) {
                Remove-ItemProperty -Path $regPolicy -Name $prop.Name -Force
            }
        }
        foreach ($extraKey in @('NewTabPageLocation', 'HomepageLocation', 'HomepageIsNewTabPage', 'ShowHomeButton', 'RestoreOnStartup')) {
            Remove-ItemProperty -Path $regPolicy -Name $extraKey -Force
        }
        Remove-Item -Path (Join-Path $regPolicy 'RestoreOnStartupURLs') -Recurse -Force
        $remaining = (Get-Item -Path $regPolicy).Property
        $subKeys   = Get-ChildItem -Path $regPolicy -ErrorAction SilentlyContinue
        if ((-not $remaining -or $remaining.Count -eq 0) -and (-not $subKeys -or $subKeys.Count -eq 0)) {
            Remove-Item -Path $regPolicy -Force
        }
    } catch {}
}
Write-Host "  [OK] Cleaned Aegis zero-telemetry policies" -ForegroundColor Green

# 5. Remove bin directory from User PATH
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if ($userPath) {
    $filtered = $userPath.Split(';') | Where-Object {
        $_ -ne '' -and ($_.TrimEnd('\') -ine $BinDir.TrimEnd('\'))
    }
    [Environment]::SetEnvironmentVariable('Path', ($filtered -join ';'), 'User')
}
Write-Host "  [OK] Removed Aegis from User PATH" -ForegroundColor Green

# 6. Remove runtime files (optionally keeping user bookmarks/profile)
$removeProfile = -not $KeepProfile
if (-not $KeepProfile -and -not $Force -and (Test-Path -LiteralPath $ProfileDir)) {
    $answer = Read-Host "  Also delete your saved Aegis profile (bookmarks, history, settings)? [y/N]"
    if ($answer -notmatch '^[Yy]') {
        $removeProfile = $false
    }
}

if (Test-Path -LiteralPath $InstallDir) {
    if ($removeProfile) {
        Remove-Item -LiteralPath $InstallDir -Recurse -Force
        Write-Host "  [OK] Removed $InstallDir (including profile)" -ForegroundColor Green
    } else {
        Get-ChildItem -LiteralPath $InstallDir | Where-Object { $_.Name -ne 'profile' } | ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force
        }
        Write-Host "  [OK] Removed Aegis runtime (preserved profile at $ProfileDir)" -ForegroundColor Green
    }
}

Write-Host ""
Write-Host "Aegis Browser has been uninstalled." -ForegroundColor Cyan
Write-Host ""
