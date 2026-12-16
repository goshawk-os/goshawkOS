# ==============================================================================
# Aegis Browser for Windows 10 / 11 (x64)
# Zero-Telemetry, Hardened Chromium Launcher
# ==============================================================================
param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$UserArgs
)

$ErrorActionPreference = 'Stop'
$AegisVersion = '2.1.1'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BaseDir = $ScriptDir
if (-not (Test-Path (Join-Path $BaseDir 'extensions\aegis-shield\manifest.json'))) {
    $LocalBase = Join-Path $env:LOCALAPPDATA 'AegisBrowser'
    if (Test-Path (Join-Path $LocalBase 'extensions\aegis-shield\manifest.json')) {
        $BaseDir = $LocalBase
    }
}

$ProfileDir = Join-Path $env:LOCALAPPDATA 'AegisBrowser\profile'
$CacheDir   = Join-Path $env:LOCALAPPDATA 'AegisBrowser\cache'
$ShieldExt  = Join-Path $BaseDir 'extensions\aegis-shield'
$ThemeExt   = Join-Path $BaseDir 'extensions\aegis-neon-theme'

function Find-ChromiumEngine {
    # Check dedicated portable engine and WinGet Ungoogled Chromium packages before Chrome fallback
    $preferredRoots = @(
        (Join-Path $env:LOCALAPPDATA 'AegisBrowser\engine'),
        (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages')
    )
    foreach ($root in $preferredRoots) {
        if ($root -and (Test-Path -LiteralPath $root)) {
            $searchDirs = if ($root -like '*WinGet*') {
                Get-ChildItem -Path $root -Directory -Filter '*ungoogled-chromium*' -ErrorAction SilentlyContinue
            } else {
                @(Get-Item -LiteralPath $root -ErrorAction SilentlyContinue)
            }
            foreach ($d in $searchDirs) {
                $found = Get-ChildItem -Path $d.FullName -Filter 'chrome.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($found) {
                    return $found.FullName
                }
            }
        }
    }

    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'Chromium\Application\chrome.exe'),
        (Join-Path $env:ProgramFiles 'Chromium\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Chromium\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Programs\ungoogled-chromium\chrome.exe'),
        (Join-Path $env:ProgramFiles 'ungoogled-chromium\chrome.exe'),
        (Join-Path $env:USERPROFILE 'scoop\apps\ungoogled-chromium\current\chrome.exe'),
        (Join-Path $env:USERPROFILE 'scoop\apps\chromium\current\chrome.exe'),
        (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
        (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
    )

    foreach ($p in $candidates) {
        if ($p -and (Test-Path -LiteralPath $p)) {
            return $p
        }
    }

    # Fallback: Windows App Paths registry for Chromium / Chrome
    foreach ($regPath in @(
        'HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe',
        'HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe'
    )) {
        try {
            $val = (Get-ItemProperty -Path $regPath -ErrorAction Stop).'(default)'
            if ($val -and (Test-Path -LiteralPath $val)) {
                return $val
            }
        } catch {}
    }

    return $null
}

$EngineBin = Find-ChromiumEngine

# Diagnostics & version modes
$firstArg = if ($UserArgs -and $UserArgs.Count -gt 0) { $UserArgs[0] } else { '' }

if ($firstArg -eq '--diagnostics' -or $firstArg -eq '--privacy-check') {
    $policyKey = 'HKCU:\Software\Policies\Chromium'
    $policyActive = Test-Path $policyKey
    Write-Host "Aegis Browser v$AegisVersion (Windows) - Privacy & Zero-Telemetry Diagnostics" -ForegroundColor Cyan
    Write-Host "  Chromium Engine:   $(if ($EngineBin) { $EngineBin } else { 'NOT FOUND (re-run Install-Aegis.bat)' })"
    Write-Host "  Profile Isolation: $ProfileDir"
    Write-Host "  Aegis Shield MV3:  $(if (Test-Path (Join-Path $ShieldExt 'manifest.json')) { "Loaded ($ShieldExt)" } else { 'Missing' })"
    Write-Host "  Neon Theme Ext:    $(if (Test-Path (Join-Path $ThemeExt 'manifest.json')) { "Loaded ($ThemeExt)" } else { 'Missing' })"
    Write-Host "  Registry Policy:   $(if ($policyActive) { 'Active (HKCU\Software\Policies\Chromium)' } else { 'Profile-level enforcement' })"
    Write-Host "  Telemetry Pings:   DISABLED (--disable-background-networking, --disable-component-update, --disable-domain-reliability, --no-pings, --disable-breakpad)"
    Write-Host "  Privacy Sandbox:   DISABLED (TopicsAPI, Fledge, AttributionReporting, OptimizationHints)"
    Write-Host "  WebRTC Leak Guard: disable_non_proxied_udp (Meet/Discord/Zoom compatible)"
    Write-Host "  3rd-Party Cookies: Blocked by default; per-site Shield toggle available"
    exit 0
}

if ($firstArg -eq '--version') {
    Write-Host "Aegis Browser $AegisVersion (Windows; Chromium Engine: $(if ($EngineBin) { $EngineBin } else { 'missing' }))"
    exit 0
}

if (-not $EngineBin) {
    $msg = "Aegis Browser could not find its Chromium engine.`n`nPlease run Install-Aegis.bat to install Ungoogled Chromium automatically."
    try {
        Add-Type -AssemblyName PresentationFramework -ErrorAction Stop
        [System.Windows.MessageBox]::Show($msg, 'Aegis Browser', 'OK', 'Error') | Out-Null
    } catch {
        Write-Error $msg
    }
    exit 1
}

# Ensure isolated profile and cache directories exist
$DefaultProfile = Join-Path $ProfileDir 'Default'
New-Item -ItemType Directory -Path $DefaultProfile -Force | Out-Null
New-Item -ItemType Directory -Path $CacheDir -Force | Out-Null
$AegisIcoSrc = Join-Path $BaseDir 'assets\aegis.ico'
if (Test-Path -LiteralPath $AegisIcoSrc) {
    Copy-Item -LiteralPath $AegisIcoSrc -Destination (Join-Path $DefaultProfile 'Google Profile.ico') -Force -ErrorAction SilentlyContinue
}

# Helper: deep-set nested keys on a PowerShell hashtable/PSObject
function Set-NestedValue {
    param([hashtable]$Root, [string[]]$PathKeys, $Value)
    $cur = $Root
    for ($i = 0; $i -lt ($PathKeys.Count - 1); $i++) {
        $k = $PathKeys[$i]
        if (-not $cur.ContainsKey($k) -or -not ($cur[$k] -is [hashtable])) {
            $cur[$k] = @{}
        }
        $cur = $cur[$k]
    }
    $cur[$PathKeys[$PathKeys.Count - 1]] = $Value
}

function ConvertTo-HashtableRecursive {
    param($Obj)
    if ($null -eq $Obj) { return @{} }
    if ($Obj -is [hashtable]) { return $Obj }
    if ($Obj -is [System.Collections.IDictionary]) {
        $ht = @{}
        foreach ($k in $Obj.Keys) { $ht[$k] = ConvertTo-HashtableRecursive $Obj[$k] }
        return $ht
    }
    if ($Obj -is [System.Management.Automation.PSCustomObject]) {
        $ht = @{}
        foreach ($prop in $Obj.PSObject.Properties) {
            $ht[$prop.Name] = ConvertTo-HashtableRecursive $prop.Value
        }
        return $ht
    }
    if ($Obj -is [System.Collections.IEnumerable] -and -not ($Obj -is [string])) {
        $arr = @()
        foreach ($item in $Obj) { $arr += ,(ConvertTo-HashtableRecursive $item) }
        return $arr
    }
    return $Obj
}

function Read-JsonHashtable {
    param([string]$FilePath)
    if (Test-Path -LiteralPath $FilePath) {
        try {
            $raw = Get-Content -LiteralPath $FilePath -Raw -Encoding UTF8 -ErrorAction Stop
            if ($raw.Trim().Length -gt 0) {
                $parsed = $raw | ConvertFrom-Json -ErrorAction Stop
                $ht = ConvertTo-HashtableRecursive $parsed
                if ($ht -is [hashtable]) { return $ht }
            }
        } catch {}
    }
    return @{}
}

# Seed zero-telemetry preferences (never overwrites user bookmarks, passwords, or tabs)
try {
    $PrefsPath = Join-Path $DefaultProfile 'Preferences'
    $StatePath = Join-Path $ProfileDir 'Local State'

    # Compute file:/// URL to Aegis Neon Obsidian Home Page (identical to Linux New Tab)
    $AegisHomePath = Join-Path $ShieldExt 'newtab.html'
    $AegisHomeUrl = 'file:///' + (($AegisHomePath -replace '\\', '/') -replace ' ', '%20')

    $prefs = Read-JsonHashtable $PrefsPath
    $settings = @(
        ,@(@('enable_do_not_track'), $true)
        ,@(@('profile', 'cookie_controls_mode'), 1)
        ,@(@('profile', 'default_content_setting_values', 'notifications'), 2)
        ,@(@('profile', 'default_content_setting_values', 'geolocation'), 2)
        ,@(@('profile', 'default_content_setting_values', 'sensors'), 2)
        ,@(@('safebrowsing', 'enabled'), $false)
        ,@(@('safebrowsing', 'scout_reporting_enabled'), $false)
        ,@(@('search', 'suggest_enabled'), $false)
        ,@(@('alternate_error_pages', 'enabled'), $false)
        ,@(@('net', 'network_prediction_options'), 2)
        ,@(@('spellcheck', 'use_spelling_service'), $false)
        ,@(@('translate', 'enabled'), $false)
        ,@(@('autofill', 'credit_card_enabled'), $false)
        ,@(@('payments', 'can_make_payment_enabled'), $false)
        ,@(@('privacy_sandbox', 'm1', 'topics_enabled'), $false)
        ,@(@('privacy_sandbox', 'm1', 'fledge_enabled'), $false)
        ,@(@('privacy_sandbox', 'm1', 'ad_measurement_enabled'), $false)
        ,@(@('webrtc', 'ip_handling_policy'), 'disable_non_proxied_udp')
        ,@(@('browser', 'has_seen_welcome_page'), $true)
        ,@(@('browser', 'show_home_button'), $true)
        ,@(@('browser', 'theme', 'color_scheme2'), 2)
        ,@(@('browser', 'custom_chrome_frame'), $true)
        ,@(@('bookmark_bar', 'show_on_all_tabs'), $false)
        ,@(@('https_only_mode_enabled'), $false)
        ,@(@('homepage'), $AegisHomeUrl)
        ,@(@('homepage_is_newtabpage'), $false)
        ,@(@('session', 'restore_on_startup'), 4)
        ,@(@('session', 'startup_urls'), @($AegisHomeUrl))
    )
    foreach ($entry in $settings) {
        Set-NestedValue -Root $prefs -PathKeys $entry[0] -Value $entry[1]
    }

    if (-not $prefs.ContainsKey('default_search_provider_data')) {
        $prefs['default_search_provider_data'] = @{
            template_url_data = @{
                short_name           = 'DuckDuckGo'
                keyword              = 'ddg'
                url                  = 'https://duckduckgo.com/?q={searchTerms}'
                favicon_url          = 'https://duckduckgo.com/favicon.ico'
                safe_for_autoreplace = $true
                is_active            = 1
            }
        }
    }

    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($PrefsPath, ($prefs | ConvertTo-Json -Depth 12), $utf8NoBom)

    $state = Read-JsonHashtable $StatePath
    Set-NestedValue -Root $state -PathKeys @('user_experience_metrics', 'reporting_enabled') -Value $false
    Set-NestedValue -Root $state -PathKeys @('hardware_acceleration_mode', 'enabled') -Value $true
    Set-NestedValue -Root $state -PathKeys @('browser', 'enabled_labs_experiments') -Value @()
    [System.IO.File]::WriteAllText($StatePath, ($state | ConvertTo-Json -Depth 12), $utf8NoBom)
} catch {
    # Non-fatal: continue launch even if Preferences is locked by an existing Aegis window
}

# Stage MV3 extensions into user-writable profile dir so Chromium DNR ruleset indexing succeeds cleanly
$UserExtRoot = Join-Path $ProfileDir 'aegis-extensions'
$StampFile   = Join-Path $UserExtRoot '.aegis-sync-stamp'
$shieldMtime = if (Test-Path (Join-Path $ShieldExt 'rules-trackers.json')) { (Get-Item (Join-Path $ShieldExt 'rules-trackers.json')).LastWriteTimeUtc.Ticks } else { 0 }
$themeMtime  = if (Test-Path (Join-Path $ThemeExt 'manifest.json')) { (Get-Item (Join-Path $ThemeExt 'manifest.json')).LastWriteTimeUtc.Ticks } else { 0 }
$SourceStamp = "${AegisVersion}:${shieldMtime}:${themeMtime}"
$CurrentStamp = if (Test-Path $StampFile) { (Get-Content -LiteralPath $StampFile -Raw -ErrorAction SilentlyContinue).Trim() } else { '' }

if (($CurrentStamp -ne $SourceStamp) -or -not (Test-Path (Join-Path $UserExtRoot 'aegis-shield\manifest.json'))) {
    if (Test-Path $UserExtRoot) {
        Remove-Item -LiteralPath $UserExtRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
    New-Item -ItemType Directory -Path $UserExtRoot -Force | Out-Null
    if (Test-Path $ShieldExt) {
        Copy-Item -Path $ShieldExt -Destination (Join-Path $UserExtRoot 'aegis-shield') -Recurse -Force
        Remove-Item -Path (Join-Path $UserExtRoot 'aegis-shield\_metadata') -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (Test-Path $ThemeExt) {
        Copy-Item -Path $ThemeExt -Destination (Join-Path $UserExtRoot 'aegis-neon-theme') -Recurse -Force
        Remove-Item -Path (Join-Path $UserExtRoot 'aegis-neon-theme\_metadata') -Recurse -Force -ErrorAction SilentlyContinue
    }
    Set-Content -LiteralPath $StampFile -Value $SourceStamp -Encoding ASCII
}

$ExtList = @()
if (Test-Path (Join-Path $UserExtRoot 'aegis-shield\manifest.json')) {
    $ExtList += (Join-Path $UserExtRoot 'aegis-shield')
}
if (Test-Path (Join-Path $UserExtRoot 'aegis-neon-theme\manifest.json')) {
    $ExtList += (Join-Path $UserExtRoot 'aegis-neon-theme')
}

# Build hardened zero-telemetry launch arguments
$Flags = [System.Collections.Generic.List[string]]::new()
$Flags.Add("--user-data-dir=$ProfileDir")
$Flags.Add("--disk-cache-dir=$CacheDir")
$Flags.Add('--no-first-run')
$Flags.Add('--no-default-browser-check')
$Flags.Add('--no-pings')
$Flags.Add('--disable-background-networking')
$Flags.Add('--disable-component-update')
$Flags.Add('--disable-domain-reliability')
$Flags.Add('--disable-breakpad')
$Flags.Add('--disable-crash-reporter')
$Flags.Add('--disable-client-side-phishing-detection')
$Flags.Add('--disable-sync')
$Flags.Add('--disable-default-apps')
$Flags.Add('--disable-speech-api')
$Flags.Add('--metrics-recording-only')
$Flags.Add('--force-dark-mode')
$Flags.Add('--enable-features=StrictOriginIsolation')
$Flags.Add('--disable-features=InterestFeedContentSuggestions,OptimizationHints,OptimizationGuideModelDownloading,MediaRouter,PrivacySandboxSettings4,TopicsAPI,Fledge,BrowsingTopics,AttributionReportingCrossAppWeb,Translate,LensOverlay,DisableLoadExtensionCommandLineSwitch')

if ($ExtList.Count -gt 0) {
    $Flags.Add("--load-extension=$($ExtList -join ',')")
}

$hasUserTarget = $false
$isPrivate = $false
if ($UserArgs) {
    foreach ($arg in $UserArgs) {
        if ($arg -eq '--private') {
            $Flags.Add('--incognito')
            $isPrivate = $true
        } elseif ($null -ne $arg -and $arg -ne '') {
            $Flags.Add($arg)
            if (-not $arg.StartsWith('-')) {
                $hasUserTarget = $true
            }
        }
    }
}

# Guarantee Aegis Home Page opens immediately on fresh launch when no URL was passed
$HomeHtmlFile = Join-Path $ShieldExt 'newtab.html'
if (-not $hasUserTarget -and -not $isPrivate -and (Test-Path -LiteralPath $HomeHtmlFile)) {
    $LaunchHomeUrl = 'file:///' + (($HomeHtmlFile -replace '\\', '/') -replace ' ', '%20')
    $Flags.Add($LaunchHomeUrl)
}

# Strip Google API environment variables before launching Chromium
Remove-Item Env:\GOOGLE_API_KEY -ErrorAction SilentlyContinue
Remove-Item Env:\GOOGLE_DEFAULT_CLIENT_ID -ErrorAction SilentlyContinue
Remove-Item Env:\GOOGLE_DEFAULT_CLIENT_SECRET -ErrorAction SilentlyContinue

# Quote arguments safely for Chromium on Windows (--flag="value with spaces")
$escapedArgs = ($Flags | ForEach-Object {
    if ($_ -match '^(--[^=]+)=(.*)$' -and $Matches[2] -match '[\s"]') {
        $Matches[1] + '="' + ($Matches[2] -replace '"', '\"') + '"'
    } elseif ($_ -match '[\s"]') {
        '"' + ($_ -replace '"', '\"') + '"'
    } else {
        $_
    }
}) -join ' '

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $EngineBin
$psi.Arguments = $escapedArgs
$psi.UseShellExecute = $false
$startedProc = [System.Diagnostics.Process]::Start($psi)

# Brand Aegis Chromium windows on the Windows Taskbar (aegis.ico + AppUserModelID + RelaunchCommand)
try {
    $taskbarHelper = Join-Path $BaseDir 'aegis-taskbar.ps1'
    $iconPath      = Join-Path $BaseDir 'assets\aegis.ico'
    $vbsPath       = Join-Path $BaseDir 'Aegis.vbs'
    if ((Test-Path -LiteralPath $taskbarHelper) -and (Test-Path -LiteralPath $iconPath)) {
        . $taskbarHelper
        if (([System.Management.Automation.PSTypeName]'AegisWin32Taskbar').Type) {
            $relaunchCmd = "wscript.exe //B //NoLogo `"$vbsPath`""
            $profileMatch = $ProfileDir.ToLowerInvariant()
            $brandedCount = 0

            # Poll up to ~8 seconds for the Chromium top-level window to appear, then re-stamp once to survive initial load
            for ($attempt = 0; $attempt -lt 45; $attempt++) {
                $pidList = [System.Collections.Generic.List[uint32]]::new()
                if ($startedProc -and -not $startedProc.HasExited) {
                    $pidList.Add([uint32]$startedProc.Id)
                }
                try {
                    Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" -ErrorAction SilentlyContinue | ForEach-Object {
                        if ($_.CommandLine -and $_.CommandLine.ToLowerInvariant().Contains($profileMatch)) {
                            $id = [uint32]$_.ProcessId
                            if (-not $pidList.Contains($id)) { $pidList.Add($id) }
                        }
                    }
                } catch {}

                if ($pidList.Count -gt 0) {
                    $hwnds = [AegisWin32Taskbar]::FindChromiumWindowsForPids($pidList.ToArray())
                    if ($hwnds -and $hwnds.Length -gt 0) {
                        foreach ($h in $hwnds) {
                            [AegisWin32Taskbar]::BrandWindow($h, 'GoshawkOS.AegisBrowser', 'Aegis Browser', $iconPath, $relaunchCmd) | Out-Null
                        }
                        $brandedCount++
                        if ($brandedCount -eq 1) {
                            Start-Sleep -Milliseconds 1200
                            foreach ($h in $hwnds) {
                                [AegisWin32Taskbar]::BrandWindow($h, 'GoshawkOS.AegisBrowser', 'Aegis Browser', $iconPath, $relaunchCmd) | Out-Null
                            }
                            break
                        }
                    }
                }
                Start-Sleep -Milliseconds 180
            }
        }
    }
} catch {
    # Non-fatal: browser is already running
}
