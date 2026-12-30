# ==============================================================================
# Aegis Browser for Windows 10 / 11 (x64) - Automated Installer
# Zero-Telemetry Private Web Browser with Native MV3 Shield & Neon Obsidian Theme
# ==============================================================================
param(
    [switch]$NoLaunch,
    [switch]$SkipEngineInstall
)

$ErrorActionPreference = 'Stop'
$AegisVersion = '2.2.0'
$SourceDir    = Split-Path -Parent $MyInvocation.MyCommand.Path
$InstallDir   = Join-Path $env:LOCALAPPDATA 'AegisBrowser'
$BinDir       = Join-Path $InstallDir 'bin'
$EngineDir    = Join-Path $InstallDir 'engine'

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Write-Step([string]$Msg) {
    Write-Host ""
    Write-Host "==> $Msg" -ForegroundColor Cyan
}

function Write-Ok([string]$Msg) {
    Write-Host "    [OK] $Msg" -ForegroundColor Green
}

function Write-Warn([string]$Msg) {
    Write-Host "    [!] $Msg" -ForegroundColor Yellow
}

function Find-PreferredChromium {
    if (Test-Path -LiteralPath $EngineDir) {
        $nested = Get-ChildItem -Path $EngineDir -Filter 'chrome.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($nested) { return $nested.FullName }
    }
    $wingetPkgs = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    if (Test-Path -LiteralPath $wingetPkgs) {
        foreach ($d in (Get-ChildItem -Path $wingetPkgs -Directory -Filter '*ungoogled-chromium*' -ErrorAction SilentlyContinue)) {
            $nested = Get-ChildItem -Path $d.FullName -Filter 'chrome.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($nested) { return $nested.FullName }
        }
    }
    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Chromium\Application\chrome.exe'),
        (Join-Path $env:ProgramFiles 'Chromium\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Chromium\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\ungoogled-chromium\chrome.exe'),
        (Join-Path $env:ProgramFiles 'ungoogled-chromium\chrome.exe'),
        (Join-Path $env:USERPROFILE 'scoop\apps\ungoogled-chromium\current\chrome.exe'),
        (Join-Path $env:USERPROFILE 'scoop\apps\chromium\current\chrome.exe')
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    return $null
}

function Find-AnyChromiumFallback {
    $fallbacks = @(
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
    )
    foreach ($c in $fallbacks) {
        if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    return $null
}

function Install-UngoogledChromium {
    # Method 1 (Preferred): Self-contained portable Aegis Web Engine x64 in %LOCALAPPDATA%\AegisBrowser\engine\
    Write-Host "    Downloading dedicated Aegis Web Engine (Windows x64)..." -ForegroundColor Gray
    try {
        $apiUrl = 'https://api.github.com/repos/ungoogled-software/ungoogled-chromium-windows/releases/latest'
        $headers = @{ 'User-Agent' = "AegisBrowser-Installer/$AegisVersion" }
        $release = Invoke-RestMethod -Uri $apiUrl -Headers $headers -TimeoutSec 30
        $asset = $release.assets | Where-Object {
            $_.name -match 'windows_x64\.zip$' -or ($_.name -match 'x64.*\.zip$' -and $_.name -notmatch 'installer')
        } | Select-Object -First 1

        if ($asset) {
            $tmpZip = Join-Path $env:TEMP ("aegis-engine-" + [guid]::NewGuid().ToString('N') + ".zip")
            $tmpExtract = Join-Path $env:TEMP ("aegis-engine-extract-" + [guid]::NewGuid().ToString('N'))
            try {
                Write-Host "    Fetching engine archive ($([math]::Round($asset.size / 1MB, 1)) MB)..." -ForegroundColor Gray
                Invoke-WebRequest -Uri $asset.browser_download_url -OutFile $tmpZip -Headers $headers -UseBasicParsing

                Write-Host "    Extracting Aegis engine into $EngineDir..." -ForegroundColor Gray
                Expand-Archive -Path $tmpZip -DestinationPath $tmpExtract -Force

                $chromeExe = Get-ChildItem -Path $tmpExtract -Filter 'chrome.exe' -Recurse | Select-Object -First 1
                if ($chromeExe) {
                    if (Test-Path -LiteralPath $EngineDir) {
                        Remove-Item -LiteralPath $EngineDir -Recurse -Force
                    }
                    New-Item -ItemType Directory -Path $EngineDir -Force | Out-Null
                    Copy-Item -Path (Join-Path $chromeExe.DirectoryName '*') -Destination $EngineDir -Recurse -Force

                    $installedExe = Join-Path $EngineDir 'chrome.exe'
                    Write-Ok "Dedicated Aegis Web Engine installed to $installedExe"
                    return $installedExe
                }
            } finally {
                Remove-Item -LiteralPath $tmpZip -Force -ErrorAction SilentlyContinue
                Remove-Item -LiteralPath $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {
        Write-Warn "Direct engine download skipped ($($_.Exception.Message)); trying winget..."
    }

    # Method 2: Windows Package Manager (winget)
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if ($winget) {
        Write-Host "    Installing Aegis Web Engine via winget..." -ForegroundColor Gray
        $proc = Start-Process -FilePath $winget.Source `
            -ArgumentList 'install', '--id', 'eloston.ungoogled-chromium', '--exact', '--source', 'winget', '--accept-package-agreements', '--accept-source-agreements', '--silent' `
            -Wait -PassThru -NoNewWindow
        if ($proc.ExitCode -eq 0 -or $proc.ExitCode -eq -1978335189) {
            $found = Find-PreferredChromium
            if ($found) {
                Write-Ok "Aegis Web Engine installed via winget ($found)"
                return $found
            }
        }
    }

    throw "Could not download Aegis Web Engine via GitHub Releases or winget."
}

function Apply-ChromiumPolicyRegistry {
    param([string]$PolicyFile, [string]$RegRoot)

    if (-not (Test-Path -LiteralPath $PolicyFile)) { return }
    $policyObj = Get-Content -LiteralPath $PolicyFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if (-not (Test-Path -LiteralPath $RegRoot)) {
        New-Item -Path $RegRoot -Force | Out-Null
    }

    foreach ($prop in $policyObj.PSObject.Properties) {
        $name = $prop.Name
        $val  = $prop.Value
        if ($val -is [bool]) {
            New-ItemProperty -Path $RegRoot -Name $name -PropertyType DWord -Value ([int]$val) -Force | Out-Null
        } elseif ($val -is [int] -or $val -is [long] -or $val -is [double]) {
            New-ItemProperty -Path $RegRoot -Name $name -PropertyType DWord -Value ([int]$val) -Force | Out-Null
        } elseif ($val -is [string]) {
            New-ItemProperty -Path $RegRoot -Name $name -PropertyType String -Value $val -Force | Out-Null
        }
    }
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  AEGIS BROWSER v$AegisVersion - Windows 10 / 11 Installer" -ForegroundColor Cyan
Write-Host "  Zero Telemetry | Native MV3 Shield | Neon Obsidian Theme" -ForegroundColor DarkCyan
Write-Host "============================================================" -ForegroundColor Cyan

# 1. Install runtime files into %LOCALAPPDATA%\AegisBrowser
Write-Step "Installing Aegis Browser runtime to $InstallDir"
New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
New-Item -ItemType Directory -Path $BinDir -Force | Out-Null

foreach ($file in @('aegis-launcher.ps1', 'aegis-taskbar.ps1', 'aegis-rebrand-locales.ps1', 'Aegis.vbs', 'uninstall.ps1', 'Uninstall-Aegis.bat', 'README-Windows.txt')) {
    $src = Join-Path $SourceDir $file
    if (Test-Path -LiteralPath $src) {
        Copy-Item -LiteralPath $src -Destination (Join-Path $InstallDir $file) -Force
    }
}

$cmdSrc = Join-Path $SourceDir 'bin\aegis.cmd'
if (Test-Path -LiteralPath $cmdSrc) {
    Copy-Item -LiteralPath $cmdSrc -Destination (Join-Path $BinDir 'aegis.cmd') -Force
}

foreach ($dir in @('assets', 'extensions', 'policies')) {
    $srcDir = Join-Path $SourceDir $dir
    $dstDir = Join-Path $InstallDir $dir
    if (Test-Path -LiteralPath $srcDir) {
        if (Test-Path -LiteralPath $dstDir) {
            Remove-Item -LiteralPath $dstDir -Recurse -Force
        }
        Copy-Item -Path $srcDir -Destination $dstDir -Recurse -Force
    }
}
Write-Ok "Aegis launcher, MV3 Shield, Neon Obsidian theme, and icon installed"

# 2. Ensure Aegis web engine is present
Write-Step "Checking Aegis Web Engine"
$engineBin = Find-PreferredChromium
if ($engineBin) {
    Write-Ok "Using existing Aegis Web Engine: $engineBin"
} elseif (-not $SkipEngineInstall) {
    try {
        $engineBin = Install-UngoogledChromium
    } catch {
        Write-Warn "Automatic Aegis Web Engine download failed: $($_.Exception.Message)"
        $fallback = Find-AnyChromiumFallback
        if ($fallback) {
            $engineBin = $fallback
            Write-Warn "Falling back to system web engine with Aegis zero-telemetry isolation: $engineBin"
        } else {
            Write-Host ""
            Write-Host "ERROR: No Aegis Web Engine could be installed automatically." -ForegroundColor Red
            Write-Host "Please connect to the internet and re-run Install-Aegis.bat." -ForegroundColor Yellow
            exit 1
        }
    }
} else {
    $engineBin = Find-AnyChromiumFallback
    if ($engineBin) {
        Write-Ok "Using existing Aegis Web Engine: $engineBin"
    }
}

# 2b. Rebrand in-browser UI locale packs so window titles, menus, Settings, and prompts show Aegis
if ($engineBin) {
    $rebrandScript = Join-Path $InstallDir 'aegis-rebrand-locales.ps1'
    $engineRoot = Split-Path -Parent $engineBin
    $localeCandidates = @(
        (Join-Path $engineRoot 'locales')
    )
    Get-ChildItem -LiteralPath $engineRoot -Directory -ErrorAction SilentlyContinue | ForEach-Object {
        $subLoc = Join-Path $_.FullName 'locales'
        if (Test-Path -LiteralPath $subLoc) { $localeCandidates += $subLoc }
    }
    if (Test-Path -LiteralPath $rebrandScript) {
        Write-Step "Applying Aegis Browser UI branding to engine locales"
        foreach ($locDir in ($localeCandidates | Select-Object -Unique)) {
            if (Test-Path -LiteralPath $locDir) {
                try {
                    & $rebrandScript -LocalesDir $locDir
                } catch {}
            }
        }
    }
}

# 3. Apply Zero-Telemetry Policies & Aegis Home/New-Tab Page in HKCU (no Admin UAC required)
Write-Step "Enforcing Zero-Telemetry Policies & Aegis Neon Home Page"
$policyJson = Join-Path $InstallDir 'policies\aegis-zero-telemetry.json'
$homeHtmlPath = Join-Path $InstallDir 'extensions\aegis-shield\newtab.html'
$homeUrl = 'file:///' + (($homeHtmlPath -replace '\\', '/') -replace ' ', '%20')

function Apply-AegisHomePagePolicies {
    param([string]$RegRoot, [string]$Url)
    New-ItemProperty -Path $RegRoot -Name 'NewTabPageLocation' -PropertyType String -Value $Url -Force | Out-Null
    New-ItemProperty -Path $RegRoot -Name 'HomepageLocation' -PropertyType String -Value $Url -Force | Out-Null
    New-ItemProperty -Path $RegRoot -Name 'HomepageIsNewTabPage' -PropertyType DWord -Value 0 -Force | Out-Null
    New-ItemProperty -Path $RegRoot -Name 'ShowHomeButton' -PropertyType DWord -Value 1 -Force | Out-Null
    New-ItemProperty -Path $RegRoot -Name 'RestoreOnStartup' -PropertyType DWord -Value 4 -Force | Out-Null
    $startupUrlsKey = Join-Path $RegRoot 'RestoreOnStartupURLs'
    if (-not (Test-Path -LiteralPath $startupUrlsKey)) {
        New-Item -Path $startupUrlsKey -Force | Out-Null
    }
    New-ItemProperty -Path $startupUrlsKey -Name '1' -PropertyType String -Value $Url -Force | Out-Null
}

Apply-ChromiumPolicyRegistry -PolicyFile $policyJson -RegRoot 'HKCU:\Software\Policies\Chromium'
Apply-AegisHomePagePolicies -RegRoot 'HKCU:\Software\Policies\Chromium' -Url $homeUrl
Write-Ok "Applied Aegis zero-telemetry policies & Neon Home/New-Tab page"

# Mirror to HKLM only if already running elevated
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
)
if ($isAdmin) {
    try {
        Apply-ChromiumPolicyRegistry -PolicyFile $policyJson -RegRoot 'HKLM:\Software\Policies\Chromium'
        Apply-AegisHomePagePolicies -RegRoot 'HKLM:\Software\Policies\Chromium' -Url $homeUrl
        Write-Ok "Also mirrored Aegis zero-telemetry policies machine-wide"
    } catch {}
}

# 4. Register Aegis Browser for Windows Default Apps & Add/Remove Programs (HKCU)
Write-Step "Registering Aegis Browser with Windows Shell & Default Apps"
$vbsPath  = Join-Path $InstallDir 'Aegis.vbs'
$iconPath = Join-Path $InstallDir 'assets\aegis.ico'
$launchCmd = "wscript.exe //B //NoLogo `"$vbsPath`""
$openUrlCmd = "wscript.exe //B //NoLogo `"$vbsPath`" `"%1`""

# ProgID: AegisHTML
$progIdRoot = 'HKCU:\Software\Classes\AegisHTML'
New-Item -Path "$progIdRoot\DefaultIcon" -Force | Out-Null
New-Item -Path "$progIdRoot\Application" -Force | Out-Null
New-Item -Path "$progIdRoot\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path $progIdRoot -Name '(default)' -Value 'Aegis HTML Document'
Set-ItemProperty -Path $progIdRoot -Name 'AppUserModelId' -Value 'GoshawkOS.AegisBrowser'
Set-ItemProperty -Path "$progIdRoot\DefaultIcon" -Name '(default)' -Value "$iconPath,0"
Set-ItemProperty -Path "$progIdRoot\Application" -Name 'ApplicationName' -Value 'Aegis Browser'
Set-ItemProperty -Path "$progIdRoot\Application" -Name 'ApplicationDescription' -Value 'Zero-Telemetry, Privacy-Hardened Browser for Windows & Goshawk OS'
Set-ItemProperty -Path "$progIdRoot\Application" -Name 'ApplicationIcon' -Value "$iconPath,0"
Set-ItemProperty -Path "$progIdRoot\shell\open\command" -Name '(default)' -Value $openUrlCmd

# StartMenuInternet browser registration
$smiRoot = 'HKCU:\Software\Clients\StartMenuInternet\AegisBrowser'
New-Item -Path "$smiRoot\Capabilities\FileAssociations" -Force | Out-Null
New-Item -Path "$smiRoot\Capabilities\Startmenu" -Force | Out-Null
New-Item -Path "$smiRoot\Capabilities\URLAssociations" -Force | Out-Null
New-Item -Path "$smiRoot\DefaultIcon" -Force | Out-Null
New-Item -Path "$smiRoot\InstallInfo" -Force | Out-Null
New-Item -Path "$smiRoot\shell\open\command" -Force | Out-Null

Set-ItemProperty -Path $smiRoot -Name '(default)' -Value 'Aegis Browser'
Set-ItemProperty -Path "$smiRoot\Capabilities" -Name 'ApplicationName' -Value 'Aegis Browser'
Set-ItemProperty -Path "$smiRoot\Capabilities" -Name 'ApplicationDescription' -Value 'Zero-Telemetry, Privacy-Hardened Web Browser with Native MV3 Shield'
Set-ItemProperty -Path "$smiRoot\Capabilities" -Name 'ApplicationIcon' -Value "$iconPath,0"
Set-ItemProperty -Path "$smiRoot\Capabilities\Startmenu" -Name 'StartMenuInternet' -Value 'AegisBrowser'

foreach ($ext in @('.htm', '.html', '.shtml', '.xht', '.xhtml', '.webp', '.svg')) {
    Set-ItemProperty -Path "$smiRoot\Capabilities\FileAssociations" -Name $ext -Value 'AegisHTML'
}
foreach ($proto in @('http', 'https', 'ftp')) {
    Set-ItemProperty -Path "$smiRoot\Capabilities\URLAssociations" -Name $proto -Value 'AegisHTML'
}

Set-ItemProperty -Path "$smiRoot\DefaultIcon" -Name '(default)' -Value "$iconPath,0"
Set-ItemProperty -Path "$smiRoot\shell\open\command" -Name '(default)' -Value $launchCmd
New-ItemProperty -Path "$smiRoot\InstallInfo" -Name 'IconsVisible' -PropertyType DWord -Value 1 -Force | Out-Null

# RegisteredApplications entry (makes Aegis appear in Windows Default Apps)
$regApps = 'HKCU:\Software\RegisteredApplications'
if (-not (Test-Path -LiteralPath $regApps)) { New-Item -Path $regApps -Force | Out-Null }
Set-ItemProperty -Path $regApps -Name 'AegisBrowser' -Value 'Software\Clients\StartMenuInternet\AegisBrowser\Capabilities'

# Add/Remove Programs (Settings -> Apps -> Installed Apps)
$uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AegisBrowser'
New-Item -Path $uninstallKey -Force | Out-Null
Set-ItemProperty -Path $uninstallKey -Name 'DisplayName' -Value 'Aegis Browser'
Set-ItemProperty -Path $uninstallKey -Name 'DisplayVersion' -Value $AegisVersion
Set-ItemProperty -Path $uninstallKey -Name 'Publisher' -Value 'Goshawk OS Project'
Set-ItemProperty -Path $uninstallKey -Name 'DisplayIcon' -Value "$iconPath,0"
Set-ItemProperty -Path $uninstallKey -Name 'InstallLocation' -Value $InstallDir
Set-ItemProperty -Path $uninstallKey -Name 'UninstallString' -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $InstallDir 'uninstall.ps1')`""
New-ItemProperty -Path $uninstallKey -Name 'NoModify' -PropertyType DWord -Value 1 -Force | Out-Null
New-ItemProperty -Path $uninstallKey -Name 'NoRepair' -PropertyType DWord -Value 1 -Force | Out-Null

Write-Ok "Registered in Windows Default Apps & Installed Apps"

# 5. Create Start Menu & Desktop Shortcuts with native aegis.ico + AppUserModelID
Write-Step "Creating Start Menu & Desktop shortcuts"
$wsh = New-Object -ComObject WScript.Shell
$startMenuDir = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$desktopDir   = [Environment]::GetFolderPath('Desktop')

$taskbarHelperPath = Join-Path $InstallDir 'aegis-taskbar.ps1'
if (Test-Path -LiteralPath $taskbarHelperPath) {
    try { . $taskbarHelperPath } catch {}
}

function New-AegisShortcut {
    param([string]$ShortcutPath, [string]$Arguments, [string]$Description)
    $lnk = $wsh.CreateShortcut($ShortcutPath)
    $lnk.TargetPath = "$env:SystemRoot\System32\wscript.exe"
    $lnk.Arguments = $Arguments
    $lnk.WorkingDirectory = $InstallDir
    $lnk.IconLocation = "$iconPath,0"
    $lnk.Description = $Description
    $lnk.Save()
    if (([System.Management.Automation.PSTypeName]'AegisWin32Taskbar').Type) {
        [AegisWin32Taskbar]::SetShortcutAppUserModelId($ShortcutPath, 'GoshawkOS.AegisBrowser') | Out-Null
    }
}

New-AegisShortcut `
    -ShortcutPath (Join-Path $startMenuDir 'Aegis Browser.lnk') `
    -Arguments "//B //NoLogo `"$vbsPath`"" `
    -Description 'Aegis Browser — Zero-Telemetry Private Web Browser'

New-AegisShortcut `
    -ShortcutPath (Join-Path $startMenuDir 'Aegis Browser (Private).lnk') `
    -Arguments "//B //NoLogo `"$vbsPath`" --private" `
    -Description 'Aegis Browser — Private Zero-Trace Window'

if (Test-Path -LiteralPath $desktopDir) {
    New-AegisShortcut `
        -ShortcutPath (Join-Path $desktopDir 'Aegis Browser.lnk') `
        -Arguments "//B //NoLogo `"$vbsPath`"" `
        -Description 'Aegis Browser — Zero-Telemetry Private Web Browser'
}
Write-Ok "Created Desktop and Start Menu shortcuts with native Aegis icon & Taskbar AppUserModelID"

# 6. Add %LOCALAPPDATA%\AegisBrowser\bin to User PATH
Write-Step "Adding 'aegis' command to User PATH"
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$segments = if ($userPath) { $userPath.Split(';') | Where-Object { $_ -ne '' } } else { @() }
$alreadyInPath = $false
foreach ($seg in $segments) {
    if ($seg.TrimEnd('\') -ieq $BinDir.TrimEnd('\')) {
        $alreadyInPath = $true
        break
    }
}
if (-not $alreadyInPath) {
    $newPath = if ($userPath) { "$userPath;$BinDir" } else { $BinDir }
    [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
    $env:Path = "$env:Path;$BinDir"
    Write-Ok "Added $BinDir to User PATH (run 'aegis --diagnostics' in any new terminal)"
} else {
    Write-Ok "$BinDir is already in User PATH"
}

# Refresh Windows Shell icon cache silently
try {
    if (Test-Path "$env:SystemRoot\System32\ie4uinit.exe") {
        Start-Process -FilePath "$env:SystemRoot\System32\ie4uinit.exe" -ArgumentList '-show' -WindowStyle Hidden -ErrorAction SilentlyContinue
    }
} catch {}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  Aegis Browser v$AegisVersion installed successfully!" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host "  - Launch from Start Menu, Desktop, or type 'aegis' in Terminal"
Write-Host "  - Verify privacy stack:  aegis --diagnostics"
Write-Host "  - Default browser:       Windows Settings -> Apps -> Default apps -> Aegis Browser"
Write-Host ""

if (-not $NoLaunch) {
    Write-Host "Launching Aegis Browser..." -ForegroundColor Cyan
    Start-Process -FilePath "$env:SystemRoot\System32\wscript.exe" -ArgumentList "//B //NoLogo `"$vbsPath`""
}
