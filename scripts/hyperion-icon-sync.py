#!/usr/bin/env python3
"""
Goshawk Hyperion — Missing App, KDE System Settings (KCM) & Tray Icon Generator

Scans:
  1. All installed .desktop applications (system, local, Flatpak, Snap, Wine/Mockingbird)
  2. All KDE Plasma 6 System Settings (KCM) modules (kcmshell6 --list, kpackage/kcms,
     kservices6, plus a comprehensive catalog of Plasma 6 preferences-* icons)
  3. Live running Plasma 6 System Tray icons (StatusNotifierWatcher D-Bus)

Generates authentic Goshawk Hyperion 22nd-century aerospace icons (45° chamfered
dark-carbon titanium alloy, corner L-bracket reticles, Solar Fusion Amber #FFB020
& Cryo-Ion #7CE8FF luminous vector glyphs) for every missing icon, installs them
into scalable/apps, preferences/32, scalable/categories, and status/22, and
refreshes KDE Plasma 6 icon caches automatically.

Usage:
  goshawk-hyperion-sync                          # Scan & generate all missing app, settings & tray icons
  goshawk-hyperion-sync --list-missing           # Dry-run report without writing files
  goshawk-hyperion-sync --force                  # Regenerate all previously auto-generated icons
  goshawk-hyperion-sync --settings-only          # Only scan/generate KDE System Settings icons
  goshawk-hyperion-sync --apps-only              # Only scan/generate application icons
  goshawk-hyperion-sync --add NAME [--label TXT] [--category CAT]
                                                 # Manually create a Hyperion icon for any icon name
  goshawk-hyperion-sync --theme-dir DIR          # Override Goshawk-Hyperion theme directory
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import pwd
import re
import shutil
import subprocess
import sys
import xml.sax.saxutils as saxutils
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

AUTO_MARKER = "<!-- goshawk-hyperion-auto -->"
LEGACY_PRISM_MARKER = "<!-- goshawk-prism-auto -->"
OVERRIDE_MARKER = "# GoshawkHyperionOriginalIcon="
GENERIC_ICON_STEMS = {
    "icon",
    "app",
    "appicon",
    "app-icon",
    "application",
    "logo",
    "default",
    "main",
    "launcher",
    "desktop",
    "pixmap",
    "shortcut",
    "program",
    "game",
}


def get_real_user() -> Tuple[str, int, int, Path]:
    """Return (username, uid, gid, home_dir) of the real desktop user even when run via sudo."""
    sudo_user = os.environ.get("SUDO_USER", "").strip()
    if sudo_user and sudo_user != "root":
        try:
            pw = pwd.getpwnam(sudo_user)
            return pw.pw_name, pw.pw_uid, pw.pw_gid, Path(pw.pw_dir)
        except KeyError:
            pass
    uid = os.getuid()
    try:
        pw = pwd.getpwuid(uid)
        return pw.pw_name, pw.pw_uid, pw.pw_gid, Path(pw.pw_dir)
    except KeyError:
        return os.environ.get("USER", "root"), uid, os.getgid(), Path.home()


def get_desktop_search_dirs(real_home: Path) -> List[Path]:
    dirs = [
        Path("/usr/share/applications"),
        Path("/usr/local/share/applications"),
        real_home / ".local/share/applications",
        Path("/var/lib/flatpak/exports/share/applications"),
        real_home / ".local/share/flatpak/exports/share/applications",
        Path("/var/lib/snapd/desktop/applications"),
        real_home / "Desktop",
        Path("/etc/xdg/autostart"),
        real_home / ".config/autostart",
    ]
    # Deduplicate while preserving order
    seen: Set[str] = set()
    out: List[Path] = []
    for d in dirs:
        s = str(d)
        if s not in seen:
            seen.add(s)
            out.append(d)
    return out


def get_kcm_search_dirs(real_home: Path) -> List[Path]:
    return [
        Path("/usr/share/kservices6"),
        Path("/usr/share/kservices5"),
        Path("/usr/share/kpackage/kcms"),
        Path("/usr/local/share/kpackage/kcms"),
        real_home / ".local/share/kpackage/kcms",
    ]

# Strict same-app packaging ID -> handcrafted canonical icon symlink
EXACT_HANDCRAFTED_RULES: List[Tuple[str, str]] = [
    (r"\b(firefox|firefox-esr|firefox-developer-edition)\b", "firefox"),
    (r"\b(brave|brave-browser|brave-desktop)\b", "brave-browser"),
    (r"\b(google-chrome|google-chrome-stable)\b", "google-chrome"),
    (r"\b(aegis|aegis-browser|goshawk-aegis)\b", "aegis"),
    (r"\b(dolphin|org\.kde\.dolphin)\b", "dolphin"),
    (r"\b(konsole|org\.kde\.konsole)\b", "konsole"),
    (r"\b(systemsettings|org\.kde\.systemsettings)\b", "systemsettings"),
    (r"\b(steam|steam-native)\b", "steam"),
    (r"\b(lutris)\b", "lutris"),
    (r"\b(nvidia-settings)\b", "nvidia-settings"),
    (r"\b(vscode|visual-studio-code|code-oss)\b", "code"),
    (r"\b(discord|discord-canary|discord-ptb)\b", "discord"),
    (r"\b(spotify|spotify-client)\b", "spotify"),
    (r"\b(vlc|org\.videolan\.vlc)\b", "vlc"),
    (r"\b(obs-studio|obsproject)\b", "obs-studio"),
    (r"\b(telegram|telegram-desktop)\b", "telegram"),
    (r"\b(blender|org\.blender\.blender)\b", "blender"),
    (r"\b(discover|org\.kde\.discover)\b", "discover"),
    (r"\b(plasma-systemmonitor|org\.kde\.plasma-systemmonitor)\b", "plasma-systemmonitor"),
    (r"\b(mockingbird|mockingbird-windows-start)\b", "mockingbird"),
    (r"\b(kate|kwrite|org\.kde\.kate|org\.kde\.kwrite)\b", "kate"),
    (r"\b(spectacle|org\.kde\.spectacle)\b", "spectacle"),
    (r"\b(kcalc|org\.kde\.kcalc)\b", "accessories-calculator"),
    (r"\b(thunderbird|org\.mozilla\.thunderbird)\b", "thunderbird"),
    (r"\b(ark|org\.kde\.ark)\b", "ark"),
    (r"\b(gwenview|org\.kde\.gwenview)\b", "gwenview"),
    (r"\b(gimp|org\.gimp\.gimp|krita|org\.kde\.krita)\b", "gimp"),
    (r"\b(obsidian|md\.obsidian\.obsidian)\b", "obsidian"),
    (r"\b(bitwarden|com\.bitwarden\.desktop)\b", "bitwarden"),
    (r"\b(lyrebird|goshawk-lyrebird)\b", "lyrebird"),
    (r"\b(libreoffice-writer|libreoffice-startcenter)\b", "libreoffice-writer"),
    (r"\b(libreoffice-calc)\b", "libreoffice-calc"),
    (r"\b(libreoffice-impress)\b", "libreoffice-impress"),
    (r"\b(kingfisher|goshawk-office)\b", "kingfisher"),
    (r"\b(okular|org\.kde\.okular)\b", "okular"),
    (r"\b(kinfocenter|org\.kde\.kinfocenter)\b", "kinfocenter"),
    (r"\b(kdeconnect|org\.kde\.kdeconnect)\b", "kdeconnect"),
    (r"\b(timeshift|timeshift-gtk)\b", "timeshift"),
    (r"\b(plasma-firewall)\b", "plasma-firewall"),
    (r"\b(merlin|goshawk-assistant)\b", "merlin"),
    (r"\b(condor|goshawk-condor|goshawk-store)\b", "condor"),
    (r"\b(vulture|goshawk-vulture|goshawk-cleaner)\b", "vulture"),
    (r"\b(partitionmanager|org\.kde\.partitionmanager|gparted)\b", "partitionmanager"),
    (r"\b(kwalletmanager|org\.kde\.kwalletmanager)\b", "kwalletmanager"),
]

# Built-in KDE Plasma 6 System Settings (KCM) icon catalog: (icon_name, label, glyph_kind)
PLASMA6_SETTINGS_CATALOG: List[Tuple[str, str, str]] = [
    ("preferences-desktop-theme-global", "Global Theme", "theme"),
    ("preferences-desktop-theme", "Plasma Style", "theme"),
    ("preferences-desktop-theme-applications", "Application Style", "theme"),
    ("preferences-desktop-theme-windowdecorations", "Window Decorations", "windows"),
    ("preferences-desktop-color", "Colors", "palette"),
    ("preferences-desktop-font", "Fonts", "font"),
    ("preferences-desktop-icons", "Icons", "grid"),
    ("preferences-desktop-cursors", "Cursors", "cursor"),
    ("preferences-desktop-wallpaper", "Wallpaper", "image"),
    ("preferences-desktop-plasma", "Plasma Style", "theme"),
    ("preferences-desktop-plasma-theme", "Plasma Theme", "theme"),
    ("preferences-desktop-splash", "Splash Screen", "rocket"),
    ("preferences-desktop-launch-feedback", "Launch Feedback", "rocket"),
    ("preferences-desktop-effects", "Desktop Effects", "sparkles"),
    ("preferences-desktop-display", "Display & Monitor", "display"),
    ("preferences-desktop-display-color", "Color Profile", "palette"),
    ("preferences-desktop-display-nightcolor", "Night Light", "nightlight"),
    ("preferences-desktop-display-randr", "Display Configuration", "display"),
    ("preferences-desktop-sound", "Sound", "audio"),
    ("preferences-desktop-notification", "Notifications", "bell"),
    ("preferences-desktop-notification-bell", "System Bell", "bell"),
    ("preferences-desktop-accessibility", "Accessibility", "accessibility"),
    ("preferences-desktop-locale", "Region & Language", "globe"),
    ("preferences-desktop-keyboard", "Keyboard", "keyboard"),
    ("preferences-desktop-keyboard-shortcuts", "Shortcuts", "shortcuts"),
    ("preferences-desktop-mouse", "Mouse", "mouse"),
    ("preferences-desktop-touchpad", "Touchpad", "touchpad"),
    ("preferences-desktop-gestures-touch", "Touchscreen", "touchpad"),
    ("preferences-desktop-gestures-screenedges", "Screen Edges", "windows"),
    ("preferences-desktop-gaming", "Game Controller", "gamepad"),
    ("preferences-desktop-tablet", "Drawing Tablet", "tablet"),
    ("preferences-desktop-virtual-desktops", "Virtual Desktops", "desktops"),
    ("preferences-desktop-activities", "Activities", "desktops"),
    ("preferences-desktop-screensaver", "Screen Locking", "lock"),
    ("preferences-desktop-user", "User Profile", "user"),
    ("preferences-desktop-user-password", "Password", "key"),
    ("preferences-desktop-default-applications", "Default Applications", "grid"),
    ("preferences-desktop-filetype-association", "File Associations", "file"),
    ("preferences-desktop-baloo", "File Search", "search"),
    ("preferences-desktop-search", "Plasma Search", "search"),
    ("preferences-desktop-text-to-speech", "Text to Speech", "audio"),
    ("preferences-desktop-emoticons", "Emoji", "sparkles"),
    ("preferences-desktop-cryptography", "Cryptography", "shield"),
    ("preferences-desktop-online-accounts", "Online Accounts", "cloud"),
    ("preferences-desktop-feedback", "User Feedback", "telemetry"),
    ("preferences-system-windows", "Window Management", "windows"),
    ("preferences-system-windows-actions", "Window Actions", "windows"),
    ("preferences-system-windows-move", "Window Behavior", "windows"),
    ("preferences-system-windows-effect-blur", "Blur Effect", "sparkles"),
    ("preferences-system-windows-effect-presentwindows", "Overview Effect", "desktops"),
    ("preferences-system-windows-script-test", "KWin Scripts", "code"),
    ("preferences-system-window-rules", "Window Rules", "windows"),
    ("preferences-system-session-services", "Background Services", "gear"),
    ("preferences-system-startup", "Autostart", "rocket"),
    ("preferences-system-login", "Login Screen (SDDM)", "lock"),
    ("preferences-system-power-management", "Power Management", "power"),
    ("preferences-system-network", "Network Connections", "network"),
    ("preferences-system-network-proxy", "Proxy", "globe"),
    ("preferences-system-network-share", "Windows Shares", "network"),
    ("preferences-system-network-sharing", "Network Sharing", "network"),
    ("preferences-system-network-wakeonlan", "Wake on LAN", "power"),
    ("preferences-system-firewall", "Firewall", "shield"),
    ("preferences-security-firewall", "Firewall", "shield"),
    ("preferences-system-bluetooth", "Bluetooth", "bluetooth"),
    ("preferences-system-bluetooth-activated", "Bluetooth", "bluetooth"),
    ("preferences-system-time", "Date & Time", "clock"),
    ("preferences-system-search", "Search", "search"),
    ("preferences-system-backup", "Backups", "drive"),
    ("preferences-system-users", "Users", "user"),
    ("preferences-system-privacy", "Privacy & Permissions", "shield"),
    ("preferences-system-telemetry", "Telemetry", "telemetry"),
    ("preferences-system-splash", "Boot Splash", "rocket"),
    ("preferences-system-updates", "Software Updates", "update"),
    ("preferences-system-services", "Systemd Services", "gear"),
    ("preferences-system-performance", "Performance", "telemetry"),
    ("preferences-system-linux", "System Information", "info"),
    ("preferences-kde-connect", "KDE Connect", "phone"),
    ("preferences-kwallet", "KDE Wallet", "key"),
    ("preferences-web-browser-adblock", "Web Shortcuts", "globe"),
    ("preferences-web-browser-cache", "Browser Cache", "globe"),
    ("preferences-web-browser-cookies", "Cookies", "shield"),
    ("preferences-web-browser-identification", "Browser ID", "globe"),
    ("preferences-web-browser-shortcuts", "Web Shortcuts", "shortcuts"),
    ("preferences-web-browser-ssl", "SSL Certificates", "shield"),
    ("preferences-other", "Other Settings", "gear"),
    ("preferences-plugin", "Plugins", "puzzle"),
    ("preferences-activities", "Activities", "desktops"),
    ("preferences-color", "Color Management", "palette"),
    ("preferences-devices-printer", "Printers", "printer"),
    ("preferences-devices-scanner", "Scanners", "printer"),
    ("preferences-devices-thunderbolt", "Thunderbolt", "power"),
    ("preferences-devices-camera", "Cameras", "camera"),
    ("preferences-devices-drive-harddisk", "Disks & Storage", "drive"),
    ("input-gamepad", "Game Controller", "gamepad"),
    ("input-tablet", "Graphics Tablet", "tablet"),
    ("thunderbolt", "Thunderbolt", "power"),
    ("wayland", "Wayland", "display"),
    ("xorg", "X11", "display"),
    ("kwin", "Window Manager", "windows"),
    ("plasma", "Plasma", "theme"),
    ("flatpak-discover", "Flatpak Permissions", "shield"),
    ("system-software-update", "Software Update", "update"),
    ("system-users", "Users", "user"),
    ("help-about", "About This System", "info"),
    ("security-high", "Security", "shield"),
    ("dialog-password", "Passwords & Keys", "key"),
    ("clock", "Date & Time", "clock"),
    ("preferences-desktop-peripherals", "Input & Output", "keyboard"),
    ("preferences-system", "System", "gear"),
]


def hyperion_defs(uid: str) -> str:
    return f"""<defs>
  <linearGradient id="{uid}-bg" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#172030"/>
    <stop offset="52%" stop-color="#0D131F"/>
    <stop offset="100%" stop-color="#070A10"/>
  </linearGradient>
  <linearGradient id="{uid}-amber" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#FFD478"/>
    <stop offset="52%" stop-color="#FFB020"/>
    <stop offset="100%" stop-color="#FF6A00"/>
  </linearGradient>
  <linearGradient id="{uid}-cryo" x1="0%" y1="100%" x2="100%" y2="0%">
    <stop offset="0%" stop-color="#38BDF8"/>
    <stop offset="55%" stop-color="#7CE8FF"/>
    <stop offset="100%" stop-color="#E6F9FF"/>
  </linearGradient>
  <linearGradient id="{uid}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#FFB020" stop-opacity="0.92"/>
    <stop offset="50%" stop-color="#3E547A" stop-opacity="0.72"/>
    <stop offset="100%" stop-color="#7CE8FF" stop-opacity="0.88"/>
  </linearGradient>
</defs>"""


def hyperion_chassis(uid: str, accent: str = "amber") -> str:
    a_url = f"url(#{uid}-{accent})"
    b_url = f"url(#{uid}-{'cryo' if accent == 'amber' else 'amber'})"
    return f"""  <!-- Chamfered 45° carbon-titanium chassis -->
  <path d="M 28 10 L 100 10 L 118 28 L 118 100 L 100 118 L 28 118 L 10 100 L 10 28 Z" fill="url(#{uid}-bg)" stroke="url(#{uid}-rim)" stroke-width="2.2"/>
  <path d="M 31 15 L 97 15 L 113 31 L 113 97 L 97 113 L 31 113 L 15 97 L 15 31 Z" fill="none" stroke="#7CE8FF" stroke-opacity="0.14" stroke-width="1"/>
  <!-- Aerospace L-bracket corner reticles -->
  <path d="M 16 42 L 16 28 L 28 16 L 42 16" fill="none" stroke="{a_url}" stroke-width="2.4" stroke-linecap="square"/>
  <path d="M 112 86 L 112 100 L 100 112 L 86 112" fill="none" stroke="{b_url}" stroke-width="2.4" stroke-linecap="square"/>
  <rect x="48" y="13" width="32" height="2.4" fill="{a_url}" fill-opacity="0.85"/>"""


def glyph_svg(kind: str, uid: str) -> str:
    a = f"url(#{uid}-amber)"
    c = f"url(#{uid}-cryo)"

    if kind == "display":
        return f"""
  <path d="M 30 34 L 98 34 L 104 40 L 104 78 L 98 84 L 30 84 L 24 78 L 24 40 Z" fill="#09101B" stroke="{c}" stroke-width="2.6"/>
  <path d="M 34 44 L 68 44 M 34 54 L 86 54 M 34 64 L 58 64" stroke="{a}" stroke-width="2.6" stroke-linecap="square"/>
  <circle cx="88" cy="68" r="7" fill="none" stroke="{a}" stroke-width="2.2"/>
  <path d="M 54 84 L 54 96 M 74 84 L 74 96 M 42 96 L 86 96" stroke="{c}" stroke-width="3" stroke-linecap="square"/>"""

    if kind == "nightlight":
        return f"""
  <path d="M 74 30 A 32 32 0 1 0 98 78 A 24 24 0 1 1 74 30 Z" fill="{a}" fill-opacity="0.22" stroke="{a}" stroke-width="2.8"/>
  <path d="M 86 38 L 94 38 M 90 34 L 90 42 M 78 54 L 84 54 M 81 51 L 81 57" stroke="{c}" stroke-width="2.2" stroke-linecap="square"/>"""

    if kind == "theme":
        return f"""
  <polygon points="64,26 98,46 98,82 64,102 30,82 30,46" fill="#0A111D" stroke="{c}" stroke-width="2.4"/>
  <polygon points="64,38 86,51 86,77 64,90 42,77 42,51" fill="{a}" fill-opacity="0.18" stroke="{a}" stroke-width="2.4"/>
  <circle cx="64" cy="64" r="9" fill="{a}"/>"""

    if kind == "palette":
        return f"""
  <path d="M 64 28 C 86 28 100 43 100 62 C 100 73 92 78 82 78 L 76 78 C 72 78 70 81 70 85 C 70 92 65 98 56 98 C 39 98 28 84 28 64 C 28 43 43 28 64 28 Z" fill="#0B1320" stroke="{c}" stroke-width="2.6"/>
  <circle cx="46" cy="56" r="5" fill="{a}"/>
  <circle cx="60" cy="44" r="5" fill="{c}"/>
  <circle cx="78" cy="48" r="5" fill="#FF4766"/>
  <circle cx="84" cy="64" r="4.5" fill="#2EE6A6"/>"""

    if kind == "font":
        return f"""
  <path d="M 34 92 L 56 34 L 66 34 L 88 92 M 43 72 L 79 72" fill="none" stroke="{a}" stroke-width="4.2" stroke-linecap="square" stroke-linejoin="miter"/>
  <path d="M 78 46 L 98 46 M 88 46 L 88 86" fill="none" stroke="{c}" stroke-width="3" stroke-linecap="square"/>"""

    if kind == "cursor":
        return f"""
  <path d="M 42 28 L 42 92 L 58 76 L 70 98 L 79 93 L 67 71 L 90 71 Z" fill="{a}" fill-opacity="0.22" stroke="{a}" stroke-width="2.8" stroke-linejoin="miter"/>
  <path d="M 48 40 L 76 66" stroke="{c}" stroke-width="2" stroke-opacity="0.8"/>"""

    if kind == "image":
        return f"""
  <path d="M 28 34 L 100 34 L 100 94 L 28 94 Z" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <path d="M 32 86 L 54 58 L 70 74 L 82 62 L 96 86 Z" fill="{a}" fill-opacity="0.28" stroke="{a}" stroke-width="2.4"/>
  <circle cx="80" cy="48" r="6" fill="{a}"/>"""

    if kind == "audio":
        return f"""
  <path d="M 30 52 L 48 52 L 68 34 L 68 94 L 48 76 L 30 76 Z" fill="{c}" fill-opacity="0.2" stroke="{c}" stroke-width="2.6"/>
  <path d="M 78 48 C 88 56 88 72 78 80 M 87 38 C 102 52 102 76 87 90" fill="none" stroke="{a}" stroke-width="3" stroke-linecap="square"/>"""

    if kind == "bell":
        return f"""
  <path d="M 64 28 C 48 28 40 40 40 58 L 32 82 L 96 82 L 88 58 C 88 40 80 28 64 28 Z" fill="{a}" fill-opacity="0.20" stroke="{a}" stroke-width="2.8"/>
  <path d="M 54 88 A 10 10 0 0 0 74 88" fill="none" stroke="{c}" stroke-width="3"/>
  <circle cx="64" cy="24" r="3.5" fill="{c}"/>"""

    if kind == "windows":
        return f"""
  <path d="M 26 32 L 88 32 L 94 38 L 94 78 L 26 78 Z" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="26" y="32" width="68" height="12" fill="{a}" fill-opacity="0.35"/>
  <path d="M 42 52 L 102 52 L 102 96 L 42 96 Z" fill="#0D1728" stroke="{a}" stroke-width="2.6"/>
  <rect x="42" y="52" width="60" height="10" fill="{a}" fill-opacity="0.65"/>"""

    if kind == "desktops":
        return f"""
  <rect x="26" y="32" width="34" height="28" fill="{a}" fill-opacity="0.28" stroke="{a}" stroke-width="2.4"/>
  <rect x="68" y="32" width="34" height="28" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="26" y="68" width="34" height="28" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="68" y="68" width="34" height="28" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>"""

    if kind == "keyboard":
        return f"""
  <path d="M 24 44 L 104 44 L 104 86 L 24 86 Z" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <path d="M 34 56 L 44 56 M 52 56 L 62 56 M 70 56 L 80 56 M 88 56 L 94 56 M 34 66 L 48 66 M 56 66 L 70 66 M 78 66 L 94 66" stroke="{c}" stroke-width="3.2" stroke-linecap="square"/>
  <path d="M 42 76 L 86 76" stroke="{a}" stroke-width="3.4" stroke-linecap="square"/>"""

    if kind == "shortcuts":
        return f"""
  <rect x="26" y="36" width="32" height="32" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="70" y="60" width="32" height="32" fill="{a}" fill-opacity="0.22" stroke="{a}" stroke-width="2.6"/>
  <path d="M 58 52 L 70 52 L 70 60" fill="none" stroke="{a}" stroke-width="2.4"/>
  <circle cx="42" cy="52" r="4" fill="{c}"/>
  <circle cx="86" cy="76" r="4" fill="{a}"/>"""

    if kind == "mouse":
        return f"""
  <path d="M 64 26 C 80 26 88 36 88 54 L 88 74 C 88 90 78 100 64 100 C 50 100 40 90 40 74 L 40 54 C 40 36 48 26 64 26 Z" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <line x1="64" y1="26" x2="64" y2="56" stroke="{c}" stroke-width="2"/>
  <line x1="40" y1="56" x2="88" y2="56" stroke="{c}" stroke-width="2"/>
  <rect x="61" y="36" width="6" height="14" rx="2" fill="{a}"/>"""

    if kind == "touchpad":
        return f"""
  <path d="M 28 32 L 100 32 L 100 96 L 28 96 Z" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <line x1="28" y1="76" x2="100" y2="76" stroke="{c}" stroke-width="2"/>
  <line x1="64" y1="76" x2="64" y2="96" stroke="{c}" stroke-width="2"/>
  <circle cx="64" cy="54" r="10" fill="none" stroke="{a}" stroke-width="2.4"/>
  <circle cx="64" cy="54" r="3.5" fill="{a}"/>"""

    if kind == "gamepad":
        return f"""
  <path d="M 36 46 L 92 46 L 102 74 C 104 82 96 88 88 84 L 76 74 L 52 74 L 40 84 C 32 88 24 82 26 74 Z" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <path d="M 40 60 L 52 60 M 46 54 L 46 66" stroke="{a}" stroke-width="2.8"/>
  <circle cx="80" cy="56" r="3.2" fill="{a}"/>
  <circle cx="88" cy="63" r="3.2" fill="{c}"/>"""

    if kind == "tablet":
        return f"""
  <rect x="24" y="34" width="80" height="60" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <path d="M 48 78 L 88 38 L 94 44 L 54 84 L 44 86 Z" fill="{a}" fill-opacity="0.3" stroke="{a}" stroke-width="2.2"/>"""

    if kind == "power":
        return f"""
  <polygon points="70,24 38,68 62,68 56,104 90,58 66,58" fill="{a}" fill-opacity="0.28" stroke="{a}" stroke-width="2.8" stroke-linejoin="miter"/>"""

    if kind == "network":
        return f"""
  <path d="M 28 52 C 48 34 80 34 100 52" fill="none" stroke="{c}" stroke-width="3.2" stroke-linecap="square"/>
  <path d="M 40 66 C 54 54 74 54 88 66" fill="none" stroke="{a}" stroke-width="3.2" stroke-linecap="square"/>
  <path d="M 52 78 C 59 72 69 72 76 78" fill="none" stroke="{c}" stroke-width="3.2" stroke-linecap="square"/>
  <circle cx="64" cy="90" r="6" fill="{a}"/>"""

    if kind == "bluetooth":
        return f"""
  <path d="M 44 46 L 84 82 L 64 100 L 64 28 L 84 46 L 44 82" fill="none" stroke="{c}" stroke-width="3.4" stroke-linejoin="miter"/>
  <circle cx="88" cy="64" r="4" fill="{a}"/>"""

    if kind == "shield":
        return f"""
  <path d="M 64 24 L 96 36 L 92 70 C 89 86 78 96 64 104 C 50 96 39 86 36 70 L 32 36 Z" fill="{a}" fill-opacity="0.16" stroke="{a}" stroke-width="2.8"/>
  <path d="M 50 64 L 60 74 L 80 50" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="square"/>"""

    if kind == "lock":
        return f"""
  <path d="M 46 56 L 46 44 C 46 34 54 28 64 28 C 74 28 82 34 82 44 L 82 56" fill="none" stroke="{c}" stroke-width="3.2"/>
  <path d="M 36 56 L 92 56 L 92 96 L 36 96 Z" fill="#0B1322" stroke="{a}" stroke-width="2.8"/>
  <circle cx="64" cy="73" r="5" fill="{a}"/>
  <line x1="64" y1="78" x2="64" y2="87" stroke="{a}" stroke-width="3"/>"""

    if kind == "key":
        return f"""
  <circle cx="46" cy="64" r="14" fill="#0A1220" stroke="{a}" stroke-width="3"/>
  <path d="M 60 64 L 98 64 M 82 64 L 82 76 M 94 64 L 94 74" fill="none" stroke="{c}" stroke-width="3.2" stroke-linecap="square"/>"""

    if kind == "user":
        return f"""
  <circle cx="64" cy="46" r="15" fill="{a}" fill-opacity="0.22" stroke="{a}" stroke-width="2.8"/>
  <path d="M 34 96 C 34 78 46 68 64 68 C 82 68 94 78 94 96" fill="#0A1220" stroke="{c}" stroke-width="2.8"/>"""

    if kind == "globe":
        return f"""
  <circle cx="64" cy="64" r="34" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <ellipse cx="64" cy="64" rx="16" ry="34" fill="none" stroke="{a}" stroke-width="2.2"/>
  <line x1="30" y1="64" x2="98" y2="64" stroke="{c}" stroke-width="2.2"/>
  <line x1="36" y1="46" x2="92" y2="46" stroke="{c}" stroke-width="1.6" stroke-opacity="0.7"/>
  <line x1="36" y1="82" x2="92" y2="82" stroke="{c}" stroke-width="1.6" stroke-opacity="0.7"/>"""

    if kind == "clock":
        return f"""
  <circle cx="64" cy="64" r="34" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <path d="M 64 64 L 64 42 M 64 64 L 82 72" stroke="{a}" stroke-width="3.2" stroke-linecap="square"/>
  <circle cx="64" cy="64" r="4" fill="{a}"/>"""

    if kind == "search":
        return f"""
  <circle cx="56" cy="56" r="22" fill="#09101C" stroke="{c}" stroke-width="3"/>
  <circle cx="56" cy="56" r="11" fill="none" stroke="{a}" stroke-width="1.8" stroke-dasharray="4 3"/>
  <line x1="72" y1="72" x2="96" y2="96" stroke="{a}" stroke-width="4.4" stroke-linecap="square"/>"""

    if kind == "update":
        return f"""
  <path d="M 92 58 A 28 28 0 1 0 88 82" fill="none" stroke="{c}" stroke-width="3.2"/>
  <path d="M 80 46 L 94 58 L 96 42" fill="none" stroke="{a}" stroke-width="3.2" stroke-linecap="square"/>
  <path d="M 64 48 L 64 78 M 54 66 L 64 78 L 74 66" fill="none" stroke="{a}" stroke-width="2.8" stroke-linecap="square"/>"""

    if kind == "rocket":
        return f"""
  <path d="M 64 24 C 76 34 80 54 78 76 L 50 76 C 48 54 52 34 64 24 Z" fill="{a}" fill-opacity="0.22" stroke="{a}" stroke-width="2.6"/>
  <path d="M 50 64 L 36 80 L 50 78 M 78 64 L 92 80 L 78 78" fill="none" stroke="{c}" stroke-width="2.4"/>
  <circle cx="64" cy="52" r="6" fill="{c}"/>
  <path d="M 58 84 L 64 100 L 70 84" fill="none" stroke="{a}" stroke-width="2.6"/>"""

    if kind == "sparkles":
        return f"""
  <path d="M 64 26 L 70 54 L 98 60 L 70 66 L 64 94 L 58 66 L 30 60 L 58 54 Z" fill="{a}" fill-opacity="0.28" stroke="{a}" stroke-width="2.4"/>
  <path d="M 90 30 L 93 38 L 101 41 L 93 44 L 90 52 L 87 44 L 79 41 L 87 38 Z" fill="{c}"/>"""

    if kind == "accessibility":
        return f"""
  <circle cx="64" cy="36" r="7" fill="{a}"/>
  <path d="M 34 50 L 94 50 M 64 50 L 64 72 M 64 72 L 48 96 M 64 72 L 80 96" fill="none" stroke="{c}" stroke-width="3.2" stroke-linecap="square"/>"""

    if kind == "printer":
        return f"""
  <rect x="40" y="28" width="48" height="20" fill="#0B1322" stroke="{c}" stroke-width="2.2"/>
  <rect x="26" y="48" width="76" height="32" fill="#0F182A" stroke="{a}" stroke-width="2.6"/>
  <rect x="40" y="70" width="48" height="26" fill="#09101C" stroke="{c}" stroke-width="2.2"/>
  <circle cx="88" cy="58" r="3" fill="{c}"/>"""

    if kind == "camera":
        return f"""
  <path d="M 26 44 L 44 44 L 50 34 L 78 34 L 84 44 L 102 44 L 102 90 L 26 90 Z" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <circle cx="64" cy="66" r="15" fill="{a}" fill-opacity="0.2" stroke="{a}" stroke-width="2.6"/>
  <circle cx="64" cy="66" r="6" fill="{c}"/>"""

    if kind == "drive":
        return f"""
  <path d="M 30 34 L 98 34 L 98 94 L 30 94 Z" fill="#09101C" stroke="{c}" stroke-width="2.6"/>
  <line x1="30" y1="74" x2="98" y2="74" stroke="{a}" stroke-width="2.2"/>
  <circle cx="44" cy="84" r="3.5" fill="{a}"/>
  <line x1="58" y1="84" x2="86" y2="84" stroke="{c}" stroke-width="2.6"/>"""

    if kind == "phone":
        return f"""
  <rect x="42" y="26" width="44" height="76" rx="4" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <rect x="48" y="36" width="32" height="50" fill="{a}" fill-opacity="0.14" stroke="{a}" stroke-width="1.6"/>
  <line x1="58" y1="94" x2="70" y2="94" stroke="{a}" stroke-width="2.6"/>"""

    if kind == "cloud":
        return f"""
  <path d="M 38 82 L 90 82 C 98 82 102 76 102 68 C 102 60 96 54 88 54 C 86 40 74 32 60 34 C 48 36 40 44 38 56 C 30 58 26 64 26 70 C 26 78 31 82 38 82 Z" fill="{c}" fill-opacity="0.16" stroke="{c}" stroke-width="2.6"/>
  <path d="M 54 68 L 64 58 L 74 68 M 64 58 L 64 78" fill="none" stroke="{a}" stroke-width="2.6"/>"""

    if kind == "file":
        return f"""
  <path d="M 36 26 L 76 26 L 94 44 L 94 100 L 36 100 Z" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <path d="M 76 26 L 76 44 L 94 44" fill="none" stroke="{a}" stroke-width="2.4"/>
  <path d="M 48 60 L 82 60 M 48 72 L 82 72 M 48 84 L 70 84" stroke="{a}" stroke-width="2.6"/>"""

    if kind == "code":
        return f"""
  <path d="M 48 44 L 28 64 L 48 84 M 80 44 L 100 64 L 80 84" fill="none" stroke="{c}" stroke-width="3.4" stroke-linecap="square"/>
  <line x1="70" y1="38" x2="58" y2="90" stroke="{a}" stroke-width="3.2"/>"""

    if kind == "telemetry":
        return f"""
  <path d="M 26 72 L 44 72 L 54 42 L 66 86 L 78 56 L 86 72 L 102 72" fill="none" stroke="{a}" stroke-width="3.2" stroke-linejoin="miter"/>
  <rect x="26" y="30" width="76" height="68" fill="none" stroke="{c}" stroke-opacity="0.45" stroke-width="1.8"/>"""

    if kind == "info":
        return f"""
  <polygon points="64,26 98,46 98,82 64,102 30,82 30,46" fill="#0A1220" stroke="{c}" stroke-width="2.6"/>
  <circle cx="64" cy="46" r="4.5" fill="{a}"/>
  <line x1="64" y1="58" x2="64" y2="86" stroke="{a}" stroke-width="4.2" stroke-linecap="square"/>"""

    if kind == "grid":
        return f"""
  <rect x="30" y="30" width="28" height="28" fill="{a}" fill-opacity="0.25" stroke="{a}" stroke-width="2.4"/>
  <rect x="70" y="30" width="28" height="28" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="30" y="70" width="28" height="28" fill="#0A1220" stroke="{c}" stroke-width="2.4"/>
  <rect x="70" y="70" width="28" height="28" fill="{a}" fill-opacity="0.25" stroke="{a}" stroke-width="2.4"/>"""

    if kind == "puzzle":
        return f"""
  <path d="M 36 36 L 56 36 A 8 8 0 0 1 72 36 L 92 36 L 92 56 A 8 8 0 0 1 92 72 L 92 92 L 36 92 Z" fill="{a}" fill-opacity="0.2" stroke="{a}" stroke-width="2.6"/>
  <circle cx="64" cy="64" r="7" fill="{c}"/>"""

    # Default "gear" / system telemetry core
    return f"""
  <circle cx="64" cy="64" r="24" fill="#0A1220" stroke="{c}" stroke-width="3.2" stroke-dasharray="10 6"/>
  <circle cx="64" cy="64" r="14" fill="{a}" fill-opacity="0.24" stroke="{a}" stroke-width="2.8"/>
  <circle cx="64" cy="64" r="5" fill="{a}"/>"""


def derive_monogram(app_name: str, icon_name: str) -> str:
    clean = re.sub(r"\([^)]*\)", "", app_name or "").strip()
    if not clean:
        clean = icon_name.split(".")[-1].replace("-", " ").replace("_", " ")
    words = [w for w in re.split(r"[^A-Za-z0-9]+", clean) if w]
    if not words:
        return "GH"
    if len(words) == 1:
        w = words[0]
        caps = [c for c in w[1:] if c.isupper()]
        if caps:
            return (w[0].upper() + caps[0])[:2]
        return w[:2].upper()
    return (words[0][0] + words[1][0]).upper()


def guess_settings_glyph(icon_name: str, label: str) -> str:
    blob = f"{icon_name} {label}".lower()
    checks = [
        (("night", "redshift", "gamma"), "nightlight"),
        (("display", "monitor", "screen", "randr", "kscreen", "wayland", "xorg"), "display"),
        (("color", "palette"), "palette"),
        (("font", "typeface"), "font"),
        (("cursor", "pointer"), "cursor"),
        (("wallpaper", "background", "photo", "image"), "image"),
        (("sound", "audio", "volume", "pulse", "pipewire", "speech"), "audio"),
        (("notif", "bell", "alert"), "bell"),
        (("firewall", "security", "privacy", "crypto", "ssl", "cookie", "flatpak", "shield"), "shield"),
        (("lock", "screensaver", "login", "sddm"), "lock"),
        (("password", "wallet", "key", "auth"), "key"),
        (("power", "battery", "energy", "thunderbolt", "wake"), "power"),
        (("bluetooth",), "bluetooth"),
        (("network", "wifi", "wireless", "wired", "lan", "share", "vpn"), "network"),
        (("keyboard", "typing", "input-keyboard"), "keyboard"),
        (("shortcut", "hotkey", "accel"), "shortcuts"),
        (("mouse",), "mouse"),
        (("touchpad", "touch", "gesture"), "touchpad"),
        (("game", "controller", "joystick"), "gamepad"),
        (("tablet", "wacom", "stylus"), "tablet"),
        (("window", "kwin", "decoration", "edge"), "windows"),
        (("desktop", "activit", "workspace", "overview"), "desktops"),
        (("time", "clock", "date", "calendar"), "clock"),
        (("search", "baloo", "find"), "search"),
        (("user", "account", "people"), "user"),
        (("locale", "region", "language", "proxy", "web", "browser", "globe"), "globe"),
        (("update", "upgrade", "refresh"), "update"),
        (("startup", "autostart", "splash", "launch"), "rocket"),
        (("effect", "blur", "emoji", "emoticon"), "sparkles"),
        (("accessib",), "accessibility"),
        (("printer", "print", "scanner", "scan"), "printer"),
        (("camera", "webcam"), "camera"),
        (("drive", "disk", "storage", "backup", "mount"), "drive"),
        (("phone", "connect", "mobile"), "phone"),
        (("cloud", "online", "sync"), "cloud"),
        (("file", "mime", "assoc"), "file"),
        (("script", "code", "dev"), "code"),
        (("telemetry", "feedback", "perf", "monitor", "energy"), "telemetry"),
        (("info", "about", "linux", "help"), "info"),
        (("icon", "default", "app"), "grid"),
        (("plugin", "addon", "extension"), "puzzle"),
        (("theme", "plasma", "style", "look"), "theme"),
    ]
    for keys, kind in checks:
        if any(k in blob for k in keys):
            return kind
    return "gear"


def classify_app_category(categories: str, name: str, icon: str, comment: str) -> str:
    blob = f"{categories} {name} {icon} {comment}".lower()
    if any(k in blob for k in ("game", "emulator", "arcade", "strategy", "shooter", "rpg", "steam")):
        return "game"
    if any(k in blob for k in ("audiovideo", "music", "audio", "sound", "midi", "mixer", "podcast")):
        return "audio"
    if any(k in blob for k in ("video", "movie", "cinema", "stream", "player", "screenrecord")):
        return "video"
    if any(k in blob for k in ("graphics", "photo", "image", "draw", "paint", "3d", "vector", "design")):
        return "graphics"
    if any(k in blob for k in ("development", "ide", "programming", "debugger", "git", "code", "terminal", "shell")):
        return "dev"
    if any(k in blob for k in ("chat", "instantmessaging", "mail", "email", "message", "social", "voip")):
        return "chat"
    if any(k in blob for k in ("security", "vpn", "firewall", "password", "encrypt", "vault", "shield")):
        return "security"
    if any(k in blob for k in ("network", "webbrowser", "internet", "browser", "remote", "cloud", "ssh")):
        return "network"
    if any(k in blob for k in ("office", "wordprocessor", "spreadsheet", "document", "pdf", "notes", "finance")):
        return "office"
    if any(k in blob for k in ("hardware", "disk", "drive", "usb", "gpu", "cpu", "sensor", "printer")):
        return "hardware"
    if any(k in blob for k in ("system", "settings", "preferences", "monitor", "package", "admin", "config")):
        return "system"
    return "utility"


def generate_hyperion_settings_svg(icon_name: str, label: str, glyph_kind: Optional[str] = None) -> str:
    uid = "hs" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    kind = glyph_kind or guess_settings_glyph(icon_name, label)
    accent = "amber" if kind in ("theme", "power", "shield", "lock", "bell", "rocket", "sparkles", "update", "telemetry") else "cryo"
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
{hyperion_defs(uid)}
{hyperion_chassis(uid, accent)}
{glyph_svg(kind, uid)}
</svg>
"""


def generate_hyperion_app_svg(icon_name: str, app_name: str, category: str) -> str:
    uid = "ha" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    mono = saxutils.escape(derive_monogram(app_name, icon_name))

    cat_accent = {
        "game": "amber",
        "security": "amber",
        "system": "amber",
        "hardware": "amber",
        "dev": "cryo",
        "network": "cryo",
        "audio": "amber",
        "video": "amber",
        "graphics": "cryo",
        "chat": "cryo",
        "office": "cryo",
        "utility": "cryo",
    }.get(category, "amber")

    inner_map = {
        "game": f'<path d="M 32 34 L 64 22 L 96 34 M 38 98 L 64 106 L 90 98" fill="none" stroke="url(#{uid}-amber)" stroke-width="2.2"/>',
        "dev": f'<path d="M 30 52 L 22 64 L 30 76 M 98 52 L 106 64 L 98 76" fill="none" stroke="url(#{uid}-cryo)" stroke-width="2.6"/>',
        "security": f'<path d="M 64 24 L 96 36 L 92 78 L 64 102 L 36 78 L 32 36 Z" fill="url(#{uid}-amber)" fill-opacity="0.10" stroke="url(#{uid}-amber)" stroke-width="2"/>',
        "audio": f'<circle cx="64" cy="64" r="36" fill="none" stroke="url(#{uid}-amber)" stroke-opacity="0.55" stroke-width="2" stroke-dasharray="14 6"/>',
        "video": f'<path d="M 28 32 L 100 32 M 28 96 L 100 96" stroke="url(#{uid}-amber)" stroke-width="2.2"/>',
        "network": f'<circle cx="64" cy="64" r="36" fill="none" stroke="url(#{uid}-cryo)" stroke-opacity="0.5" stroke-width="2"/>',
        "system": f'<polygon points="64,24 98,44 98,84 64,104 30,84 30,44" fill="none" stroke="url(#{uid}-amber)" stroke-opacity="0.55" stroke-width="2"/>',
    }
    motif = inner_map.get(
        category,
        f'<path d="M 34 32 L 94 32 M 34 96 L 94 96" stroke="url(#{uid}-cryo)" stroke-opacity="0.45" stroke-width="1.8"/>',
    )

    text_grad = f"url(#{uid}-{cat_accent})"
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
{hyperion_defs(uid)}
{hyperion_chassis(uid, cat_accent)}
  {motif}
  <text x="64" y="76" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, Liberation Sans, sans-serif" font-size="34" font-weight="800" letter-spacing="1.5" fill="none" stroke="{text_grad}" stroke-width="5" stroke-opacity="0.22">{mono}</text>
  <text x="64" y="76" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, Liberation Sans, sans-serif" font-size="34" font-weight="800" letter-spacing="1.5" fill="{text_grad}">{mono}</text>
</svg>
"""


def generate_hyperion_tray_svg(icon_name: str, title: str) -> str:
    uid = "ht" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    mono = saxutils.escape(derive_monogram(title, icon_name))
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22">
  <path d="M 6 2 L 18 2 L 22 6 L 22 18 L 18 22 L 6 22 L 2 18 L 2 6 Z" fill="#0D131F" stroke="#FFB020" stroke-width="1.5"/>
  <text x="12" y="15.3" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="8.2" font-weight="800" fill="#7CE8FF">{mono}</text>
</svg>
"""


def parse_desktop_file(path: Path, allow_settings: bool = False) -> Optional[Dict[str, str]]:
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return None
    in_main = False
    data: Dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("[") and line.endswith("]"):
            in_main = line == "[Desktop Entry]"
            continue
        if not in_main or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        if "[" in key:
            continue
        if key not in data:
            data[key] = val.strip()
    if not data.get("Icon"):
        return None
    entry_type = data.get("Type", "Application")
    is_kcm = (
        path.stem.startswith("kcm_")
        or "X-KDE-System-Settings-Parent-Category" in data
        or "KCModule" in data.get("X-KDE-ServiceTypes", "")
    )
    if is_kcm:
        if allow_settings:
            data["_is_kcm"] = "1"
            return data
        return None
    if entry_type != "Application":
        return None
    if data.get("Hidden", "").lower() == "true":
        return None
    return data


def sanitize_icon_key(name: str) -> str:
    clean = re.sub(r"\.(svg|png|xpm|ico)$", "", name.strip(), flags=re.I)
    clean = re.sub(r"[^A-Za-z0-9._+-]+", "-", clean).strip("-.")
    return clean


def derive_icon_key(raw_icon: str, desktop_file: Path) -> Tuple[str, bool]:
    """Return (icon_key, is_absolute_path)."""
    raw = raw_icon.strip()
    is_abs = raw.startswith("/") or (raw.startswith("~") and "/" in raw)
    if "/" in raw:
        stem = sanitize_icon_key(Path(raw).stem)
        if not stem or stem.lower() in GENERIC_ICON_STEMS:
            stem = sanitize_icon_key(f"hyperion-{desktop_file.stem}")
        return stem, is_abs
    return sanitize_icon_key(raw), False


def ensure_desktop_icon_override(
    desktop_file: Path,
    raw_icon: str,
    icon_key: str,
    real_home: Path,
    real_uid: int,
    real_gid: int,
    dry_run: bool = False,
) -> bool:
    """Redirect a hardcoded absolute Icon=/path/to/file.png to themed Icon=<icon_key> safely."""
    try:
        content = desktop_file.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return False

    user_apps_dir = real_home / ".local/share/applications"
    in_user_space = False
    try:
        desktop_file.resolve().relative_to(real_home.resolve())
        in_user_space = True
    except ValueError:
        in_user_space = False

    target_file = desktop_file if in_user_space else (user_apps_dir / desktop_file.name)

    # If a user override already exists and its Icon= is already non-absolute (themed), leave it untouched
    if not in_user_space and target_file.is_file():
        existing_txt = target_file.read_text(encoding="utf-8", errors="ignore")
        m_existing = re.search(r"(?m)^Icon\s*=\s*(.+?)\s*$", existing_txt)
        if m_existing and not m_existing.group(1).startswith(("/", "~")):
            return False

    new_lines: List[str] = []
    in_main = False
    replaced = False
    has_marker = OVERRIDE_MARKER in content
    for line in content.splitlines():
        stripped = line.strip()
        if stripped.startswith("[") and stripped.endswith("]"):
            in_main = stripped == "[Desktop Entry]"
            new_lines.append(line)
            continue
        if in_main and not replaced and re.match(r"^Icon\s*=", stripped):
            if not has_marker:
                new_lines.append(f"{OVERRIDE_MARKER}{raw_icon}")
                has_marker = True
            new_lines.append(f"Icon={icon_key}")
            replaced = True
            continue
        new_lines.append(line)

    if not replaced:
        return False

    if dry_run:
        return True

    target_file.parent.mkdir(parents=True, exist_ok=True)
    target_file.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    if os.geteuid() == 0 and real_uid != 0:
        try:
            os.chown(target_file.parent, real_uid, real_gid)
            os.chown(target_file, real_uid, real_gid)
        except OSError:
            pass
    return True


def restore_desktop_icon_overrides(real_home: Path) -> int:
    """Restore any .desktop files previously redirected by goshawk-hyperion-sync."""
    restored = 0
    for base in (real_home / ".local/share/applications", real_home / "Desktop"):
        if not base.is_dir():
            continue
        for df in sorted(base.rglob("*.desktop")):
            try:
                text = df.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            m = re.search(rf"(?m)^{re.escape(OVERRIDE_MARKER)}(.+)$", text)
            if not m:
                continue
            orig_icon = m.group(1).strip()
            # If a matching system .desktop exists, removing the user override restores cleanly
            sys_match = Path("/usr/share/applications") / df.name
            if df.parent == (real_home / ".local/share/applications") and sys_match.is_file():
                try:
                    df.unlink()
                    restored += 1
                    continue
                except OSError:
                    pass
            out_lines: List[str] = []
            in_main = False
            icon_restored = False
            for line in text.splitlines():
                stripped = line.strip()
                if stripped.startswith(OVERRIDE_MARKER):
                    continue
                if stripped.startswith("[") and stripped.endswith("]"):
                    in_main = stripped == "[Desktop Entry]"
                    out_lines.append(line)
                    continue
                if in_main and not icon_restored and re.match(r"^Icon\s*=", stripped):
                    out_lines.append(f"Icon={orig_icon}")
                    icon_restored = True
                    continue
                out_lines.append(line)
            df.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
            restored += 1
    return restored


def discover_system_settings_icons(real_home: Path) -> Dict[str, Tuple[str, Optional[str]]]:
    """Discover KDE Plasma 6 System Settings (KCM) icon names from live system + built-in catalog."""
    discovered: Dict[str, Tuple[str, Optional[str]]] = {}

    # 1. Built-in Plasma 6 System Settings catalog
    for icon_name, label, glyph_kind in PLASMA6_SETTINGS_CATALOG:
        discovered[icon_name] = (label, glyph_kind)

    # 2. Scan kcm_*.desktop files in application & kservices6 dirs
    for d in get_desktop_search_dirs(real_home) + get_kcm_search_dirs(real_home):
        if not d.is_dir():
            continue
        for desktop_file in sorted(d.rglob("*.desktop")):
            info = parse_desktop_file(desktop_file, allow_settings=True)
            if not info or info.get("_is_kcm") != "1":
                continue
            raw_icon = info["Icon"].strip()
            if "/" in raw_icon:
                raw_icon = Path(raw_icon).stem
            icon_key = sanitize_icon_key(raw_icon)
            if icon_key and icon_key not in discovered:
                discovered[icon_key] = (info.get("Name", desktop_file.stem), None)

    # 3. Scan Plasma 6 KPackage KCM metadata.json files (/usr/share/kpackage/kcms/*/metadata.json)
    for base in (Path("/usr/share/kpackage/kcms"), Path("/usr/local/share/kpackage/kcms"), real_home / ".local/share/kpackage/kcms"):
        if not base.is_dir():
            continue
        for meta_file in sorted(base.glob("*/metadata.json")):
            try:
                obj = json.loads(meta_file.read_text(encoding="utf-8", errors="ignore"))
            except Exception:
                continue
            kp = obj.get("KPlugin", {}) if isinstance(obj, dict) else {}
            icon_val = str(kp.get("Icon", "")).strip()
            name_val = str(kp.get("Name", meta_file.parent.name)).strip()
            if icon_val and "/" not in icon_val:
                icon_key = sanitize_icon_key(icon_val)
                if icon_key and icon_key not in discovered:
                    discovered[icon_key] = (name_val, None)

    # 4. Scan Qt6 KCM plugin metadata via kcmshell6 --list
    kcmshell = shutil.which("kcmshell6") or shutil.which("kcmshell5")
    if kcmshell:
        try:
            res = subprocess.run([kcmshell, "--list"], capture_output=True, text=True, timeout=3, check=False)
            for line in res.stdout.splitlines():
                m = re.match(r"^\s*(kcm_[a-zA-Z0-9_-]+)\s+-\s+(.+)$", line)
                if m:
                    kcm_id, desc = m.group(1), m.group(2).strip()
                    if kcm_id not in discovered:
                        discovered[kcm_id] = (desc, None)
        except Exception:
            pass

    return discovered


def build_user_cmd(cmd: List[str], real_user: str, real_uid: int, real_home: Path) -> List[str]:
    if os.geteuid() == 0 and real_user and real_user != "root":
        return [
            "sudo",
            "-u",
            real_user,
            "env",
            f"HOME={real_home}",
            f"XDG_RUNTIME_DIR=/run/user/{real_uid}",
            f"DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/{real_uid}/bus",
            *cmd,
        ]
    return cmd


def discover_live_tray_icons(real_user: str, real_uid: int, real_home: Path) -> List[Tuple[str, str]]:
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return []
    try:
        res = subprocess.run(
            build_user_cmd(
                [
                    qdbus,
                    "org.kde.StatusNotifierWatcher",
                    "/StatusNotifierWatcher",
                    "org.freedesktop.DBus.Properties.Get",
                    "org.kde.StatusNotifierWatcher",
                    "RegisteredStatusNotifierItems",
                ],
                real_user,
                real_uid,
                real_home,
            ),
            capture_output=True,
            text=True,
            timeout=2.5,
            check=False,
        )
    except Exception:
        return []
    if res.returncode != 0 or not res.stdout.strip():
        return []

    found: List[Tuple[str, str]] = []
    seen: Set[str] = set()
    for raw in res.stdout.splitlines():
        item = raw.strip()
        if not item or "/" not in item:
            continue
        service, obj_path = item.split("/", 1)
        obj_path = "/" + obj_path
        try:
            icon_res = subprocess.run(
                build_user_cmd(
                    [qdbus, service, obj_path, "org.freedesktop.DBus.Properties.Get", "org.kde.StatusNotifierItem", "IconName"],
                    real_user,
                    real_uid,
                    real_home,
                ),
                capture_output=True,
                text=True,
                timeout=1.5,
                check=False,
            )
            title_res = subprocess.run(
                build_user_cmd(
                    [qdbus, service, obj_path, "org.freedesktop.DBus.Properties.Get", "org.kde.StatusNotifierItem", "Title"],
                    real_user,
                    real_uid,
                    real_home,
                ),
                capture_output=True,
                text=True,
                timeout=1.5,
                check=False,
            )
        except Exception:
            continue
        icon_name = icon_res.stdout.strip()
        title = title_res.stdout.strip() or icon_name
        if not icon_name or "/" in icon_name:
            continue
        icon_name = sanitize_icon_key(icon_name)
        if icon_name and icon_name not in seen:
            seen.add(icon_name)
            found.append((title, icon_name))
    return found


def collect_existing_icons(theme_dir: Path) -> Tuple[Set[str], Dict[str, Path], Dict[str, Path]]:
    """Return (exact_names, lower_to_path, canonical_paths)."""
    exact_names: Set[str] = set()
    lower_to_path: Dict[str, Path] = {}
    canonical_paths: Dict[str, Path] = {}
    search_dirs = [
        theme_dir / "scalable/apps",
        theme_dir / "preferences/32",
        theme_dir / "scalable/categories",
        theme_dir / "scalable/places",
        theme_dir / "scalable/devices",
        theme_dir / "scalable/mimetypes",
        theme_dir / "status/22",
        theme_dir / "actions/22",
    ]
    for d in search_dirs:
        if not d.is_dir():
            continue
        for entry in d.iterdir():
            if entry.suffix.lower() != ".svg":
                continue
            stem = entry.stem
            exact_names.add(stem)
            lower_to_path.setdefault(stem.lower(), entry)
            if not entry.is_symlink() and stem not in canonical_paths:
                canonical_paths[stem] = entry
    return exact_names, lower_to_path, canonical_paths


def is_auto_generated(svg_path: Path) -> bool:
    if svg_path.is_symlink() or not svg_path.is_file():
        return False
    try:
        head = svg_path.read_text(encoding="utf-8", errors="ignore")[:256]
        return AUTO_MARKER in head or LEGACY_PRISM_MARKER in head
    except OSError:
        return False


def find_theme_dir(override: Optional[str], real_home: Path) -> Path:
    if override:
        return Path(override).expanduser().resolve()
    user_dir = real_home / ".local/share/icons/Goshawk-Hyperion"
    if user_dir.is_dir():
        return user_dir
    sys_dir = Path("/usr/share/icons/Goshawk-Hyperion")
    if sys_dir.is_dir():
        if os.access(sys_dir, os.W_OK):
            return sys_dir
        user_dir.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(sys_dir, user_dir, symlinks=True, dirs_exist_ok=True)
        return user_dir
    raise SystemExit(
        "Goshawk-Hyperion icon theme not found in ~/.local/share/icons or /usr/share/icons.\n"
        "Install Goshawk Hyperion first."
    )


def match_handcrafted(icon_key: str, app_name: str, canonical: Dict[str, Path]) -> Optional[str]:
    probe = f"{icon_key} {app_name}".lower()
    for pattern, target in EXACT_HANDCRAFTED_RULES:
        if target in canonical and re.search(pattern, probe):
            return target
    return None


def safe_symlink(link_path: Path, target_path: Path) -> bool:
    rel_target = os.path.relpath(target_path, link_path.parent)
    try:
        if link_path.exists() or link_path.is_symlink():
            link_path.unlink()
        link_path.symlink_to(rel_target)
        return True
    except OSError:
        try:
            shutil.copyfile(target_path, link_path)
            return True
        except OSError:
            return False


def refresh_caches(theme_dir: Path, real_user: str, real_uid: int, real_home: Path) -> None:
    cache_dirs = [real_home / ".cache"]
    if Path.home() != real_home:
        cache_dirs.append(Path.home() / ".cache")
    for cache_dir in cache_dirs:
        if not cache_dir.is_dir():
            continue
        for pattern in ("icon-cache.kcache", "plasma_theme_*.kcache", "ksycoca6_*"):
            for cache_file in cache_dir.glob(pattern):
                try:
                    cache_file.unlink()
                except OSError:
                    pass
    if shutil.which("gtk-update-icon-cache"):
        subprocess.run(
            ["gtk-update-icon-cache", "-f", "-t", str(theme_dir)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    if shutil.which("kbuildsycoca6"):
        subprocess.run(
            build_user_cmd(["kbuildsycoca6", "--noincremental"], real_user, real_uid, real_home),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    # Trigger live Plasma 6 icon refresh so open panels, dock & Start Menu update immediately
    if Path(f"/run/user/{real_uid}/bus").exists():
        for pci in ("/usr/lib/plasma-changeicons", "/usr/lib64/libexec/plasma-changeicons", "/usr/libexec/plasma-changeicons"):
            if os.access(pci, os.X_OK):
                subprocess.run(
                    build_user_cmd([pci, theme_dir.name], real_user, real_uid, real_home),
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    check=False,
                )
                break


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Scan installed apps, KDE System Settings (KCM) modules & tray items and generate missing Goshawk Hyperion icons."
    )
    parser.add_argument("--list-missing", action="store_true", help="Report missing icons without writing files")
    parser.add_argument("--force", action="store_true", help="Regenerate previously auto-generated icons")
    parser.add_argument("--apps-only", action="store_true", help="Only scan/generate application icons")
    parser.add_argument("--settings-only", action="store_true", help="Only scan/generate KDE System Settings icons")
    parser.add_argument("--no-desktop-overrides", action="store_true", help="Do not create ~/.local/share/applications overrides for hardcoded Icon=/... paths")
    parser.add_argument("--restore-desktop-icons", action="store_true", help="Restore any .desktop files whose hardcoded Icon=/... paths were redirected")
    parser.add_argument("--add", metavar="ICON_NAME", help="Manually generate a custom Hyperion icon for ICON_NAME")
    parser.add_argument("--label", default="", help="Display name/label used with --add")
    parser.add_argument("--category", default="auto", help="Category/glyph used with --add (auto, system, game, dev, display, audio, network, shield, ...)")
    parser.add_argument("--theme-dir", default=None, help="Path to Goshawk-Hyperion icon theme directory")
    parser.add_argument("--quiet", action="store_true", help="Compact summary output")
    args = parser.parse_args()

    real_user, real_uid, real_gid, real_home = get_real_user()

    if args.restore_desktop_icons:
        count = restore_desktop_icon_overrides(real_home)
        print(f"Restored {count} .desktop file(s) in {real_home}.")
        return 0

    theme_dir = find_theme_dir(args.theme_dir, real_home)
    apps_dir = theme_dir / "scalable/apps"
    prefs_dir = theme_dir / "preferences/32"
    cats_dir = theme_dir / "scalable/categories"
    tray_dir = theme_dir / "status/22"
    for d in (apps_dir, prefs_dir, cats_dir, tray_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Direct single-icon manual creation mode: goshawk-hyperion-sync --add my-icon --label "My App"
    if args.add:
        key = sanitize_icon_key(args.add)
        label = args.label.strip() or key
        if key.startswith(("preferences-", "kcm_", "kcm-")) or args.category in ("settings", "system"):
            glyph = None if args.category in ("auto", "settings", "system") else args.category
            svg = generate_hyperion_settings_svg(key, label, glyph)
            (prefs_dir / f"{key}.svg").write_text(svg, encoding="utf-8")
            (cats_dir / f"{key}.svg").write_text(svg, encoding="utf-8")
            (apps_dir / f"{key}.svg").write_text(svg, encoding="utf-8")
            print(f"Created Goshawk Hyperion System Settings icon: {key}.svg")
        else:
            cat = classify_app_category("", label, key, "") if args.category == "auto" else args.category
            svg = generate_hyperion_app_svg(key, label, cat)
            (apps_dir / f"{key}.svg").write_text(svg, encoding="utf-8")
            print(f"Created Goshawk Hyperion app icon: {key}.svg [{cat}]")
        refresh_caches(theme_dir, real_user, real_uid, real_home)
        return 0

    existing_exact, lower_to_path, canonical_paths = collect_existing_icons(theme_dir)
    matched_symlinks: List[Tuple[str, str, str]] = []
    generated_apps: List[Tuple[str, str, str]] = []
    redirected_desktops: List[Tuple[str, str, str]] = []
    alias_links = 0
    generated_settings: List[Tuple[str, str, str]] = []
    generated_tray: List[Tuple[str, str]] = []
    scanned_apps = 0
    already_covered = 0

    # 1. Scan Applications recursively across system, user, Flatpak, Snap, Desktop & Autostart
    if not args.settings_only:
        seen_icons: Dict[str, Dict[str, object]] = {}
        for d in get_desktop_search_dirs(real_home):
            if not d.is_dir():
                continue
            for desktop_file in sorted(d.rglob("*.desktop")):
                info = parse_desktop_file(desktop_file, allow_settings=False)
                if not info:
                    continue
                scanned_apps += 1
                raw_icon = info["Icon"].strip()
                app_name = info.get("Name", desktop_file.stem)
                icon_key, is_abs = derive_icon_key(raw_icon, desktop_file)
                if not icon_key:
                    continue

                if is_abs and not args.no_desktop_overrides:
                    changed = ensure_desktop_icon_override(
                        desktop_file,
                        raw_icon,
                        icon_key,
                        real_home,
                        real_uid,
                        real_gid,
                        dry_run=args.list_missing,
                    )
                    if changed:
                        redirected_desktops.append((app_name, raw_icon, icon_key))

                wm_class = sanitize_icon_key(info.get("StartupWMClass", ""))
                stem_alias = sanitize_icon_key(desktop_file.stem)
                extra_aliases: Set[str] = set()
                for candidate in (stem_alias, stem_alias.lower(), wm_class, wm_class.lower()):
                    if candidate and candidate != icon_key and len(candidate) >= 2:
                        extra_aliases.add(candidate)

                if icon_key not in seen_icons:
                    seen_icons[icon_key] = {
                        "name": app_name,
                        "categories": info.get("Categories", ""),
                        "keywords": info.get("Keywords", ""),
                        "comment": info.get("Comment", ""),
                        "aliases": extra_aliases,
                    }
                else:
                    seen_icons[icon_key]["aliases"].update(extra_aliases)  # type: ignore[union-attr]

        for icon_key, meta in sorted(seen_icons.items(), key=lambda kv: str(kv[1]["name"]).lower()):
            out_path = apps_dir / f"{icon_key}.svg"
            app_name = str(meta["name"])
            exact_exists = icon_key in existing_exact
            resolved_path: Optional[Path] = None

            if exact_exists and not (args.force and is_auto_generated(out_path)):
                already_covered += 1
                resolved_path = out_path if out_path.exists() or out_path.is_symlink() else lower_to_path.get(icon_key.lower())
            elif not exact_exists and icon_key.lower() in lower_to_path:
                # Exact-case symlink for case-sensitive Linux filesystems (e.g. Discord.svg -> discord.svg)
                src_path = lower_to_path[icon_key.lower()]
                matched_symlinks.append((app_name, icon_key, src_path.stem))
                if not args.list_missing:
                    safe_symlink(out_path, src_path)
                existing_exact.add(icon_key)
                resolved_path = out_path
            else:
                handcrafted = match_handcrafted(icon_key, app_name, canonical_paths)
                if handcrafted:
                    matched_symlinks.append((app_name, icon_key, handcrafted))
                    if not args.list_missing:
                        safe_symlink(out_path, canonical_paths[handcrafted])
                    existing_exact.add(icon_key)
                    lower_to_path.setdefault(icon_key.lower(), out_path)
                    resolved_path = out_path
                else:
                    cat = classify_app_category(
                        str(meta["categories"]),
                        app_name,
                        icon_key,
                        f"{meta['keywords']} {meta['comment']}",
                    )
                    generated_apps.append((app_name, icon_key, cat))
                    if not args.list_missing:
                        svg = generate_hyperion_app_svg(icon_key, app_name, cat)
                        out_path.write_text(svg, encoding="utf-8")
                    existing_exact.add(icon_key)
                    lower_to_path.setdefault(icon_key.lower(), out_path)
                    resolved_path = out_path

            # Ensure StartupWMClass and desktop-ID aliases resolve to the Hyperion icon in the dock/taskbar
            if resolved_path is not None:
                for alias in sorted(meta["aliases"]):  # type: ignore[arg-type]
                    if alias in existing_exact:
                        continue
                    alias_path = apps_dir / f"{alias}.svg"
                    if not alias_path.exists() and not alias_path.is_symlink():
                        if not args.list_missing:
                            safe_symlink(alias_path, resolved_path)
                        existing_exact.add(alias)
                        alias_links += 1

    # 2. Scan KDE Plasma 6 System Settings (KCM) modules
    settings_scanned = 0
    if not args.apps_only:
        kcm_icons = discover_system_settings_icons(real_home)
        settings_scanned = len(kcm_icons)
        for icon_key, (label, explicit_glyph) in sorted(kcm_icons.items()):
            pref_path = prefs_dir / f"{icon_key}.svg"
            cat_path = cats_dir / f"{icon_key}.svg"
            has_icon = icon_key in existing_exact
            if has_icon and not (args.force and is_auto_generated(pref_path)):
                continue
            glyph = explicit_glyph or guess_settings_glyph(icon_key, label)
            generated_settings.append((label, icon_key, glyph))
            if not args.list_missing:
                svg = generate_hyperion_settings_svg(icon_key, label, glyph)
                pref_path.write_text(svg, encoding="utf-8")
                cat_path.write_text(svg, encoding="utf-8")
                app_mirror = apps_dir / f"{icon_key}.svg"
                if not app_mirror.exists() and not app_mirror.is_symlink():
                    app_mirror.write_text(svg, encoding="utf-8")
            existing_exact.add(icon_key)

    # 3. Scan live Plasma 6 System Tray icons
    if not args.settings_only:
        for tray_title, tray_icon in discover_live_tray_icons(real_user, real_uid, real_home):
            tray_path = tray_dir / f"{tray_icon}.svg"
            has_tray = tray_icon in existing_exact
            if has_tray and not (args.force and is_auto_generated(tray_path)):
                continue
            generated_tray.append((tray_title, tray_icon))
            if not args.list_missing:
                svg = generate_hyperion_tray_svg(tray_icon, tray_title)
                tray_path.write_text(svg, encoding="utf-8")

    changed_any = bool(matched_symlinks or generated_apps or redirected_desktops or alias_links or generated_settings or generated_tray)
    if not args.list_missing and changed_any:
        refresh_caches(theme_dir, real_user, real_uid, real_home)

    print(f"Goshawk Hyperion Icon Sync ({theme_dir})")
    print(f"  Desktop user:               {real_user} ({real_home})")
    print(f"  Apps scanned:               {scanned_apps}")
    print(f"  System Settings scanned:    {settings_scanned}")
    print(f"  Already had Hyperion icons: {already_covered}")
    if args.list_missing:
        print(f"  Missing apps (match):       {len(matched_symlinks)}")
        print(f"  Missing apps (generate):    {len(generated_apps)}")
        print(f"  Hardcoded Icon=/... paths:  {len(redirected_desktops)}")
        print(f"  Dock/WMClass aliases:       {alias_links}")
        print(f"  Missing settings icons:     {len(generated_settings)}")
        if generated_tray:
            print(f"  Missing tray icons:         {len(generated_tray)}")
    else:
        print(f"  Linked handcrafted icons:   {len(matched_symlinks)}")
        print(f"  Generated app icons:        {len(generated_apps)}")
        print(f"  Redirected Icon=/... apps:  {len(redirected_desktops)}")
        print(f"  Dock/WMClass aliases:       {alias_links}")
        print(f"  Generated settings icons:   {len(generated_settings)}")
        if generated_tray:
            print(f"  Generated tray icons:       {len(generated_tray)}")

    if not args.quiet:
        if redirected_desktops:
            verb = "Would redirect" if args.list_missing else "Redirected"
            print(f"\n{verb} hardcoded Icon=/... launchers to Goshawk Hyperion:")
            for app_name, raw_icon, key in redirected_desktops[:30]:
                print(f"  -> {app_name}: {raw_icon}  ==>  {key}.svg")
            if len(redirected_desktops) > 30:
                print(f"  ... and {len(redirected_desktops) - 30} more")
        if generated_apps:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} Hyperion app icons:")
            for app_name, key, cat in generated_apps[:40]:
                print(f"  + {app_name} ({key}.svg) [{cat}]")
            if len(generated_apps) > 40:
                print(f"  ... and {len(generated_apps) - 40} more")
        if generated_settings:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} Hyperion System Settings icons:")
            for label, key, glyph in generated_settings[:40]:
                print(f"  + {label} ({key}.svg) [{glyph}]")
            if len(generated_settings) > 40:
                print(f"  ... and {len(generated_settings) - 40} more")

    if not args.list_missing and changed_any:
        print("\nIcon cache refreshed for " + real_user + "! If a pinned dock icon still shows an old cached PNG, log out and back in once.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
