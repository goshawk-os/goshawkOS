#!/usr/bin/env python3
"""
Alpine Sur — Live System App, KDE System Settings (KCM) & All-White System Tray Icon Sync

Fresh WhiteSur-inspired macOS squircle icon generator for KDE Plasma 6.
STRICT SYMBOL-ONLY POLICY: Never renders any letters, text, or monograms —
every generated app, setting, and system tray icon uses a crisp, relevant vector symbol.

Scans:
  1. All installed .desktop applications (system, user, Flatpak, Snap, Steam, Wine, autostart)
  2. All KDE Plasma 6 System Settings (KCM) modules (preferences/32)
  3. Live running Plasma 6 System Tray apps (StatusNotifierWatcher D-Bus -> pure #FFFFFF icons)

Usage:
  alpine-sur-sync                  # Scan & generate icons for all missing apps, KCMs & tray
  alpine-sur-sync --list-missing   # Dry-run report without writing files
  alpine-sur-sync --force          # Regenerate previously auto-generated icons
  alpine-sur-sync --quiet          # Compact summary output (used by desktop launcher)
  alpine-sur-sync --theme-dir DIR  # Override Alpine-Sur target directory
"""

from __future__ import annotations

import argparse
import hashlib
import os
import pwd
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

AUTO_MARKER = "<!-- alpine-sur-auto -->"
GENERIC_ICON_STEMS = {
    "icon", "app", "appicon", "app-icon", "application", "logo", "default",
    "main", "launcher", "desktop", "pixmap", "shortcut", "program", "game",
}


def get_real_user() -> Tuple[str, int, int, Path]:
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
    seen: Set[str] = set()
    out: List[Path] = []
    for d in dirs:
        s = str(d)
        if s not in seen:
            seen.add(s)
            out.append(d)
    return out


# Strict same-app packaging ID -> handcrafted canonical Alpine-Sur icon symlink
EXACT_HANDCRAFTED_RULES: List[Tuple[str, str]] = [
    (r"\b(firefox|firefox-esr|firefox-developer-edition)\b", "firefox"),
    (r"\b(brave|brave-browser|brave-desktop)\b", "brave-browser"),
    (r"\b(google-chrome|google-chrome-stable|chromium|chromium-browser)\b", "google-chrome"),
    (r"\b(aegis|aegis-browser|goshawk-aegis)\b", "aegis"),
    (r"\b(dolphin|org\.kde\.dolphin)\b", "dolphin"),
    (r"\b(konsole|org\.kde\.konsole)\b", "konsole"),
    (r"\b(systemsettings|org\.kde\.systemsettings)\b", "systemsettings"),
    (r"\b(goshawk-settings|apexos-control-centre)\b", "systemsettings"),
    (r"\b(steam|steam-native)\b", "steam"),
    (r"\b(lutris)\b", "lutris"),
    (r"\b(heroic|heroic-games-launcher|com\.heroicgameslauncher\.hgl)\b", "heroic"),
    (r"\b(nvidia-settings)\b", "nvidia-settings"),
    (r"\b(vscode|visual-studio-code|code-oss|com\.visualstudio\.code)\b", "code"),
    (r"\b(discord|discord-canary|discord-ptb|com\.discordapp\.discord)\b", "discord"),
    (r"\b(spotify|spotify-client|com\.spotify\.client)\b", "spotify"),
    (r"\b(vlc|org\.videolan\.vlc)\b", "vlc"),
    (r"\b(raven|goshawk-raven)\b", "raven"),
    (r"\b(obs-studio|obsproject|com\.obsproject\.studio)\b", "obs-studio"),
    (r"\b(telegram|telegram-desktop|org\.telegram\.desktop)\b", "telegram"),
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
    (r"\b(gimp|org\.gimp\.gimp)\b", "gimp"),
    (r"\b(krita|org\.kde\.krita)\b", "krita"),
    (r"\b(inkscape|org\.inkscape\.inkscape)\b", "inkscape"),
    (r"\b(kdenlive|org\.kde\.kdenlive)\b", "kdenlive"),
    (r"\b(obsidian|md\.obsidian\.obsidian)\b", "obsidian"),
    (r"\b(bitwarden|com\.bitwarden\.desktop)\b", "bitwarden"),
    (r"\b(qbittorrent|org\.qbittorrent\.qbittorrent)\b", "qbittorrent"),
    (r"\b(audacity|org\.audacityteam\.audacity)\b", "audacity"),
    (r"\b(libreoffice-writer|libreoffice-startcenter)\b", "libreoffice-writer"),
    (r"\b(libreoffice-calc)\b", "libreoffice-calc"),
    (r"\b(libreoffice-impress)\b", "libreoffice-impress"),
    (r"\b(okular|org\.kde\.okular)\b", "okular"),
    (r"\b(kinfocenter|org\.kde\.kinfocenter)\b", "kinfocenter"),
    (r"\b(kdeconnect|org\.kde\.kdeconnect)\b", "kdeconnect"),
    (r"\b(timeshift|timeshift-gtk)\b", "timeshift"),
    (r"\b(plasma-firewall)\b", "plasma-firewall"),
    (r"\b(partitionmanager|org\.kde\.partitionmanager|gparted)\b", "partitionmanager"),
    (r"\b(kwalletmanager|org\.kde\.kwalletmanager)\b", "kwalletmanager"),
    (r"\b(condor|goshawk-condor|goshawk-store)\b", "discover"),
    (r"\b(lyrebird|goshawk-lyrebird)\b", "spotify"),
]

# WhiteSur gradient palettes: (top_color, mid_color, bottom_color, symbol_color)
PALETTES: Dict[str, Tuple[str, str, str, str]] = {
    "sky":      ("#56CCF2", "#2F80ED", "#1B55C8", "#FFFFFF"),
    "cobalt":   ("#5B8CFF", "#315CF5", "#1C35B0", "#FFFFFF"),
    "indigo":   ("#8B7BFF", "#5B4CE8", "#3B28B5", "#FFFFFF"),
    "violet":   ("#C26BFF", "#8E3DF0", "#5D1EB8", "#FFFFFF"),
    "coral":    ("#FF7B72", "#F24455", "#C41E3A", "#FFFFFF"),
    "sunset":   ("#FFB347", "#FF7034", "#D93D1A", "#FFFFFF"),
    "amber":    ("#FFD452", "#F59E0B", "#C76B00", "#FFFFFF"),
    "emerald":  ("#5AE29B", "#1FC472", "#0D8A4B", "#FFFFFF"),
    "teal":     ("#4CE3D9", "#14B5B0", "#0A7C80", "#FFFFFF"),
    "graphite": ("#636D7E", "#3B4352", "#1F242E", "#FFFFFF"),
    "obsidian": ("#454D5C", "#252A34", "#12151C", "#FFFFFF"),
    "pearl":    ("#FFFFFF", "#EEF2F8", "#D7DFEC", "#1E293B"),
}

CATEGORY_PALETTE: Dict[str, str] = {
    "browser": "sky",
    "terminal": "obsidian",
    "code": "cobalt",
    "git": "sunset",
    "database": "indigo",
    "game": "violet",
    "launcher": "cobalt",
    "music": "coral",
    "audio": "sunset",
    "video": "coral",
    "camera": "graphite",
    "photo": "teal",
    "graphics": "violet",
    "3d": "amber",
    "chat": "emerald",
    "mail": "sky",
    "notes": "amber",
    "spreadsheet": "emerald",
    "presentation": "sunset",
    "document": "cobalt",
    "pdf": "coral",
    "archive": "amber",
    "calculator": "obsidian",
    "calendar": "coral",
    "clock": "obsidian",
    "maps": "emerald",
    "weather": "sky",
    "cloud": "sky",
    "download": "teal",
    "security": "emerald",
    "lock": "graphite",
    "key": "amber",
    "network": "sky",
    "bluetooth": "cobalt",
    "display": "indigo",
    "nightlight": "amber",
    "sound": "coral",
    "notifications": "coral",
    "accessibility": "cobalt",
    "keyboard": "graphite",
    "mouse": "graphite",
    "touchpad": "graphite",
    "windows": "sky",
    "desktops": "indigo",
    "theme": "violet",
    "palette": "coral",
    "font": "graphite",
    "cursor": "obsidian",
    "wallpaper": "teal",
    "splash": "indigo",
    "power": "emerald",
    "battery": "emerald",
    "backup": "teal",
    "update": "sky",
    "monitor": "obsidian",
    "disk": "graphite",
    "printer": "graphite",
    "phone": "teal",
    "user": "sky",
    "search": "cobalt",
    "store": "sky",
    "vm": "indigo",
    "settings": "graphite",
    "info": "cobalt",
    "plugin": "violet",
    "general": "cobalt",
}

PLASMA6_SETTINGS_CATALOG: List[Tuple[str, str]] = [
    ("preferences-desktop-theme-global", "theme"),
    ("preferences-desktop-theme", "theme"),
    ("preferences-desktop-theme-applications", "windows"),
    ("preferences-desktop-theme-windowdecorations", "windows"),
    ("preferences-desktop-color", "palette"),
    ("preferences-desktop-font", "font"),
    ("preferences-desktop-icons", "theme"),
    ("preferences-desktop-cursors", "cursor"),
    ("preferences-desktop-wallpaper", "wallpaper"),
    ("preferences-desktop-plasma", "theme"),
    ("preferences-desktop-plasma-theme", "theme"),
    ("preferences-desktop-splash", "splash"),
    ("preferences-desktop-launch-feedback", "splash"),
    ("preferences-desktop-effects", "theme"),
    ("preferences-desktop-display", "display"),
    ("preferences-desktop-display-color", "palette"),
    ("preferences-desktop-display-nightcolor", "nightlight"),
    ("preferences-desktop-display-randr", "display"),
    ("preferences-desktop-sound", "sound"),
    ("preferences-desktop-notification", "notifications"),
    ("preferences-desktop-notification-bell", "notifications"),
    ("preferences-desktop-accessibility", "accessibility"),
    ("preferences-desktop-locale", "browser"),
    ("preferences-desktop-keyboard", "keyboard"),
    ("preferences-desktop-keyboard-shortcuts", "keyboard"),
    ("preferences-desktop-mouse", "mouse"),
    ("preferences-desktop-touchpad", "touchpad"),
    ("preferences-desktop-gestures-touch", "touchpad"),
    ("preferences-desktop-gestures-screenedges", "windows"),
    ("preferences-desktop-gaming", "game"),
    ("preferences-desktop-tablet", "graphics"),
    ("preferences-desktop-virtual-desktops", "desktops"),
    ("preferences-desktop-activities", "desktops"),
    ("preferences-desktop-screensaver", "lock"),
    ("preferences-desktop-user", "user"),
    ("preferences-desktop-user-password", "key"),
    ("preferences-desktop-default-applications", "launcher"),
    ("preferences-desktop-filetype-association", "document"),
    ("preferences-desktop-baloo", "search"),
    ("preferences-desktop-search", "search"),
    ("preferences-desktop-cryptography", "security"),
    ("preferences-desktop-online-accounts", "cloud"),
    ("preferences-system-windows", "windows"),
    ("preferences-system-windows-actions", "windows"),
    ("preferences-system-windows-move", "windows"),
    ("preferences-system-windows-effect-blur", "theme"),
    ("preferences-system-windows-effect-presentwindows", "desktops"),
    ("preferences-system-window-rules", "windows"),
    ("preferences-system-session-services", "settings"),
    ("preferences-system-startup", "power"),
    ("preferences-system-login", "lock"),
    ("preferences-system-power-management", "battery"),
    ("preferences-system-network", "network"),
    ("preferences-system-network-proxy", "browser"),
    ("preferences-system-network-share", "cloud"),
    ("preferences-system-firewall", "security"),
    ("preferences-security-firewall", "security"),
    ("preferences-system-bluetooth", "bluetooth"),
    ("preferences-system-time", "clock"),
    ("preferences-system-search", "search"),
    ("preferences-system-backup", "backup"),
    ("preferences-system-users", "user"),
    ("preferences-system-privacy", "security"),
    ("preferences-system-updates", "update"),
    ("preferences-system-services", "settings"),
    ("preferences-system-performance", "monitor"),
    ("preferences-system-linux", "info"),
    ("preferences-kde-connect", "phone"),
    ("preferences-kwallet", "key"),
    ("preferences-other", "settings"),
    ("preferences-plugin", "plugin"),
    ("preferences-devices-printer", "printer"),
    ("preferences-devices-camera", "camera"),
    ("preferences-devices-drive-harddisk", "disk"),
    ("system-software-update", "update"),
    ("system-users", "user"),
    ("help-about", "info"),
    ("security-high", "security"),
    ("dialog-password", "key"),
    ("clock", "clock"),
    ("preferences-system", "settings"),
]


def symbol_svg(kind: str, fg: str) -> str:
    """Pure vector symbols on 128x128 viewBox — strictly zero letters or text elements."""
    if kind == "browser":
        return f"""
  <circle cx="64" cy="64" r="32" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <ellipse cx="64" cy="64" rx="15" ry="32" fill="none" stroke="{fg}" stroke-width="4.5"/>
  <line x1="33" y1="53" x2="95" y2="53" stroke="{fg}" stroke-width="4.2"/>
  <line x1="33" y1="75" x2="95" y2="75" stroke="{fg}" stroke-width="4.2"/>"""
    if kind == "terminal":
        return f"""
  <path d="M 35 46 L 55 62 L 35 78" fill="none" stroke="{fg}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="62" y1="80" x2="93" y2="80" stroke="{fg}" stroke-width="7.5" stroke-linecap="round"/>"""
    if kind == "code":
        return f"""
  <path d="M 48 44 L 29 64 L 48 84" fill="none" stroke="{fg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 80 44 L 99 64 L 80 84" fill="none" stroke="{fg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="71" y1="38" x2="57" y2="90" stroke="{fg}" stroke-width="6" stroke-linecap="round" stroke-opacity="0.82"/>"""
    if kind == "git":
        return f"""
  <circle cx="46" cy="40" r="9" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="46" cy="88" r="9" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="84" cy="54" r="9" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <line x1="46" y1="49" x2="46" y2="79" stroke="{fg}" stroke-width="5.5"/>
  <path d="M 46 79 C 46 66 84 72 84 63" fill="none" stroke="{fg}" stroke-width="5.5"/>"""
    if kind == "database":
        return f"""
  <ellipse cx="64" cy="40" rx="28" ry="11" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <path d="M 36 40 L 36 86 C 36 92 48 97 64 97 C 80 97 92 92 92 86 L 92 40" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <path d="M 36 63 C 36 69 48 74 64 74 C 80 74 92 69 92 63" fill="none" stroke="{fg}" stroke-width="5"/>"""
    if kind == "game":
        return f"""
  <path d="M 36 48 L 92 48 C 101 48 106 60 103 77 C 101 87 92 90 85 81 L 78 73 L 50 73 L 43 81 C 36 90 27 87 25 77 C 22 60 27 48 36 48 Z" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M 44 55 L 44 69 M 37 62 L 51 62" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="84" cy="58" r="3.6" fill="{fg}"/>
  <circle cx="77" cy="65" r="3.6" fill="{fg}"/>
  <circle cx="91" cy="65" r="3.6" fill="{fg}"/>"""
    if kind == "launcher":
        return f"""
  <rect x="33" y="33" width="26" height="26" rx="7" fill="{fg}"/>
  <rect x="69" y="33" width="26" height="26" rx="7" fill="{fg}" fill-opacity="0.72"/>
  <rect x="33" y="69" width="26" height="26" rx="7" fill="{fg}" fill-opacity="0.72"/>
  <rect x="69" y="69" width="26" height="26" rx="7" fill="{fg}"/>"""
    if kind == "music":
        return f"""
  <path d="M 52 84 L 52 38 L 88 31 L 88 75" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
  <ellipse cx="43" cy="86" rx="11" ry="8.5" fill="{fg}"/>
  <ellipse cx="79" cy="78" rx="11" ry="8.5" fill="{fg}"/>"""
    if kind in ("audio", "sound"):
        return f"""
  <path d="M 32 52 L 48 52 L 68 35 L 68 93 L 48 76 L 32 76 Z" fill="{fg}" stroke="{fg}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M 79 49 C 88 56 88 72 79 79" fill="none" stroke="{fg}" stroke-width="5.8" stroke-linecap="round"/>
  <path d="M 88 39 C 102 52 102 76 88 89" fill="none" stroke="{fg}" stroke-width="5.8" stroke-linecap="round" stroke-opacity="0.78"/>"""
    if kind == "video":
        return f"""
  <rect x="27" y="37" width="74" height="54" rx="12" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.5"/>
  <polygon points="55,50 55,78 81,64" fill="{fg}"/>"""
    if kind == "camera":
        return f"""
  <path d="M 28 48 C 28 43 32 40 37 40 L 47 40 L 53 32 L 75 32 L 81 40 L 91 40 C 96 40 100 43 100 48 L 100 86 C 100 91 96 95 91 95 L 37 95 C 32 95 28 91 28 86 Z" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.2" stroke-linejoin="round"/>
  <circle cx="64" cy="67" r="15" fill="none" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="64" cy="67" r="5" fill="{fg}"/>"""
    if kind in ("photo", "wallpaper"):
        return f"""
  <rect x="27" y="34" width="74" height="60" rx="11" fill="{fg}" fill-opacity="0.18" stroke="{fg}" stroke-width="5.2"/>
  <circle cx="46" cy="52" r="6.5" fill="{fg}"/>
  <path d="M 33 87 L 55 62 L 70 76 L 81 65 L 95 87 Z" fill="{fg}" stroke-linejoin="round"/>"""
    if kind == "graphics":
        return f"""
  <path d="M 86 30 L 98 42 L 58 82 L 46 70 Z" fill="{fg}"/>
  <path d="M 46 70 C 37 73 32 82 31 96 C 45 95 54 90 58 82 Z" fill="{fg}" fill-opacity="0.78"/>"""
    if kind == "3d":
        return f"""
  <polygon points="64,28 96,46 96,82 64,100 32,82 32,46" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <polyline points="32,46 64,64 96,46" fill="none" stroke="{fg}" stroke-width="5"/>
  <line x1="64" y1="64" x2="64" y2="100" stroke="{fg}" stroke-width="5"/>"""
    if kind == "chat":
        return f"""
  <path d="M 30 40 C 30 34 35 30 42 30 L 86 30 C 93 30 98 34 98 40 L 98 73 C 98 79 93 84 86 84 L 54 84 L 35 98 L 38 84 C 33 83 30 78 30 73 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <circle cx="50" cy="57" r="4.5" fill="{fg}"/>
  <circle cx="64" cy="57" r="4.5" fill="{fg}"/>
  <circle cx="78" cy="57" r="4.5" fill="{fg}"/>"""
    if kind == "mail":
        return f"""
  <rect x="26" y="38" width="76" height="52" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.5"/>
  <polyline points="30,43 64,68 98,43" fill="none" stroke="{fg}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "notes":
        return f"""
  <rect x="33" y="28" width="62" height="72" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <line x1="45" y1="48" x2="83" y2="48" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>
  <line x1="45" y1="64" x2="83" y2="64" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>
  <line x1="45" y1="80" x2="69" y2="80" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>"""
    if kind == "spreadsheet":
        return f"""
  <rect x="28" y="32" width="72" height="64" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <line x1="28" y1="53" x2="100" y2="53" stroke="{fg}" stroke-width="4.5"/>
  <line x1="28" y1="74" x2="100" y2="74" stroke="{fg}" stroke-width="4.5"/>
  <line x1="54" y1="32" x2="54" y2="96" stroke="{fg}" stroke-width="4.5"/>"""
    if kind == "presentation":
        return f"""
  <rect x="26" y="32" width="76" height="52" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <rect x="40" y="60" width="10" height="16" rx="2" fill="{fg}"/>
  <rect x="59" y="50" width="10" height="26" rx="2" fill="{fg}"/>
  <rect x="78" y="42" width="10" height="34" rx="2" fill="{fg}"/>
  <line x1="64" y1="84" x2="64" y2="97" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>"""
    if kind in ("document", "pdf"):
        return f"""
  <path d="M 38 26 L 73 26 L 90 43 L 90 100 L 38 100 Z" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.2" stroke-linejoin="round"/>
  <polyline points="73,26 73,43 90,43" fill="none" stroke="{fg}" stroke-width="4.8" stroke-linejoin="round"/>
  <line x1="49" y1="59" x2="79" y2="59" stroke="{fg}" stroke-width="4.8" stroke-linecap="round"/>
  <line x1="49" y1="73" x2="79" y2="73" stroke="{fg}" stroke-width="4.8" stroke-linecap="round"/>
  <line x1="49" y1="87" x2="68" y2="87" stroke="{fg}" stroke-width="4.8" stroke-linecap="round"/>"""
    if kind == "archive":
        return f"""
  <rect x="30" y="32" width="68" height="64" rx="11" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.2"/>
  <line x1="30" y1="53" x2="98" y2="53" stroke="{fg}" stroke-width="5"/>
  <rect x="55" y="47" width="18" height="12" rx="3" fill="{fg}"/>"""
    if kind == "calculator":
        return f"""
  <rect x="36" y="30" width="56" height="18" rx="5" fill="{fg}" fill-opacity="0.32" stroke="{fg}" stroke-width="4"/>
  <circle cx="44" cy="64" r="6" fill="{fg}"/>
  <circle cx="64" cy="64" r="6" fill="{fg}"/>
  <circle cx="84" cy="64" r="6" fill="{fg}" fill-opacity="0.72"/>
  <circle cx="44" cy="84" r="6" fill="{fg}"/>
  <circle cx="64" cy="84" r="6" fill="{fg}"/>
  <circle cx="84" cy="84" r="6" fill="{fg}" fill-opacity="0.72"/>"""
    if kind == "calendar":
        return f"""
  <rect x="29" y="36" width="70" height="60" rx="11" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <line x1="29" y1="54" x2="99" y2="54" stroke="{fg}" stroke-width="5"/>
  <line x1="47" y1="27" x2="47" y2="41" stroke="{fg}" stroke-width="5.5" stroke-linecap="round"/>
  <line x1="81" y1="27" x2="81" y2="41" stroke="{fg}" stroke-width="5.5" stroke-linecap="round"/>
  <circle cx="48" cy="68" r="4.5" fill="{fg}"/>
  <circle cx="64" cy="68" r="4.5" fill="{fg}"/>
  <circle cx="80" cy="68" r="4.5" fill="{fg}"/>
  <circle cx="48" cy="82" r="4.5" fill="{fg}"/>
  <circle cx="64" cy="82" r="4.5" fill="{fg}"/>"""
    if kind == "clock":
        return f"""
  <circle cx="64" cy="64" r="33" fill="{fg}" fill-opacity="0.18" stroke="{fg}" stroke-width="5.5"/>
  <path d="M 64 42 L 64 64 L 82 74" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="64" cy="64" r="4.5" fill="{fg}"/>"""
    if kind == "maps":
        return f"""
  <path d="M 64 28 C 48 28 38 39 38 54 C 38 72 64 98 64 98 C 64 98 90 72 90 54 C 90 39 80 28 64 28 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="64" cy="54" r="10" fill="{fg}"/>"""
    if kind == "weather":
        return f"""
  <circle cx="77" cy="48" r="14" fill="{fg}" fill-opacity="0.88"/>
  <path d="M 38 86 L 84 86 C 93 86 99 80 99 72 C 99 65 94 59 86 58 C 84 48 75 41 64 41 C 52 41 43 50 42 61 C 34 62 29 68 29 75 C 29 81 33 86 38 86 Z" fill="{fg}"/>"""
    if kind == "cloud":
        return f"""
  <path d="M 38 84 L 88 84 C 96 84 102 78 102 70 C 102 62 96 56 88 56 C 86 44 76 36 64 36 C 51 36 41 45 39 58 C 31 59 26 65 26 72 C 26 79 31 84 38 84 Z" fill="{fg}" fill-opacity="0.26" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>"""
    if kind == "download":
        return f"""
  <path d="M 64 30 L 64 78 M 44 60 L 64 80 L 84 60" fill="none" stroke="{fg}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="34" y1="94" x2="94" y2="94" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>"""
    if kind == "security":
        return f"""
  <path d="M 64 26 L 94 37 L 91 66 C 89 83 78 93 64 101 C 50 93 39 83 37 66 L 34 37 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M 51 64 L 60 73 L 79 52" fill="none" stroke="{fg}" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "lock":
        return f"""
  <path d="M 46 56 L 46 44 C 46 34 54 27 64 27 C 74 27 82 34 82 44 L 82 56" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <rect x="35" y="56" width="58" height="42" rx="10" fill="{fg}" fill-opacity="0.25" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="64" cy="74" r="5.5" fill="{fg}"/>
  <line x1="64" y1="79" x2="64" y2="88" stroke="{fg}" stroke-width="5" stroke-linecap="round"/>"""
    if kind == "key":
        return f"""
  <circle cx="48" cy="54" r="15" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.8"/>
  <path d="M 60 65 L 92 94 M 78 81 L 87 72 M 86 89 L 95 80" fill="none" stroke="{fg}" stroke-width="6.2" stroke-linecap="round"/>"""
    if kind == "network":
        return f"""
  <path d="M 28 52 C 48 34 80 34 100 52" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M 40 66 C 54 54 74 54 88 66" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <path d="M 52 79 C 59 73 69 73 76 79" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <circle cx="64" cy="92" r="6.5" fill="{fg}"/>"""
    if kind == "bluetooth":
        return f"""
  <polyline points="46,46 82,78 64,96 64,32 82,50 46,82" fill="none" stroke="{fg}" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "display":
        return f"""
  <rect x="26" y="33" width="76" height="50" rx="9" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.5"/>
  <line x1="64" y1="83" x2="64" y2="95" stroke="{fg}" stroke-width="6" stroke-linecap="round"/>
  <line x1="44" y1="96" x2="84" y2="96" stroke="{fg}" stroke-width="6" stroke-linecap="round"/>"""
    if kind == "nightlight":
        return f"""
  <path d="M 79 34 C 60 36 47 52 50 71 C 53 86 68 96 84 93 C 64 100 41 88 36 67 C 31 46 47 26 69 27 C 73 27 76 30 79 34 Z" fill="{fg}"/>"""
    if kind == "notifications":
        return f"""
  <path d="M 64 28 C 50 28 41 38 41 52 L 41 72 L 33 82 L 95 82 L 87 72 L 87 52 C 87 38 78 28 64 28 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M 55 86 C 57 93 71 93 73 86" fill="none" stroke="{fg}" stroke-width="5.5" stroke-linecap="round"/>"""
    if kind == "accessibility":
        return f"""
  <circle cx="64" cy="36" r="8" fill="{fg}"/>
  <path d="M 36 52 L 92 52 M 64 52 L 64 74 M 64 74 L 48 96 M 64 74 L 80 96" fill="none" stroke="{fg}" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "keyboard":
        return f"""
  <rect x="25" y="40" width="78" height="48" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <rect x="35" y="51" width="9" height="8" rx="2" fill="{fg}"/>
  <rect x="49" y="51" width="9" height="8" rx="2" fill="{fg}"/>
  <rect x="63" y="51" width="9" height="8" rx="2" fill="{fg}"/>
  <rect x="77" y="51" width="16" height="8" rx="2" fill="{fg}"/>
  <rect x="43" y="68" width="42" height="8" rx="3" fill="{fg}"/>"""
    if kind == "mouse":
        return f"""
  <rect x="44" y="29" width="40" height="70" rx="20" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.5"/>
  <line x1="64" y1="42" x2="64" y2="57" stroke="{fg}" stroke-width="6" stroke-linecap="round"/>"""
    if kind == "touchpad":
        return f"""
  <rect x="27" y="34" width="74" height="60" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <line x1="27" y1="74" x2="101" y2="74" stroke="{fg}" stroke-width="4.5"/>
  <line x1="64" y1="74" x2="64" y2="94" stroke="{fg}" stroke-width="4.5"/>"""
    if kind == "windows":
        return f"""
  <rect x="27" y="34" width="74" height="60" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <line x1="27" y1="51" x2="101" y2="51" stroke="{fg}" stroke-width="4.5"/>
  <circle cx="38" cy="42.5" r="3" fill="{fg}"/>
  <circle cx="48" cy="42.5" r="3" fill="{fg}"/>
  <circle cx="58" cy="42.5" r="3" fill="{fg}"/>"""
    if kind == "desktops":
        return f"""
  <rect x="26" y="34" width="33" height="26" rx="6" fill="{fg}"/>
  <rect x="69" y="34" width="33" height="26" rx="6" fill="{fg}" fill-opacity="0.58"/>
  <rect x="26" y="68" width="33" height="26" rx="6" fill="{fg}" fill-opacity="0.58"/>
  <rect x="69" y="68" width="33" height="26" rx="6" fill="{fg}" fill-opacity="0.82"/>"""
    if kind == "theme":
        return f"""
  <circle cx="64" cy="48" r="21" fill="{fg}" fill-opacity="0.82"/>
  <circle cx="49" cy="74" r="21" fill="{fg}" fill-opacity="0.55"/>
  <circle cx="79" cy="74" r="21" fill="{fg}" fill-opacity="0.38"/>"""
    if kind == "palette":
        return f"""
  <path d="M 64 29 C 44 29 29 44 29 63 C 29 82 44 96 63 96 C 70 96 74 91 74 86 C 74 82 71 79 71 76 C 71 73 74 70 78 70 L 85 70 C 93 70 99 64 99 56 C 99 40 83 29 64 29 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.2"/>
  <circle cx="46" cy="56" r="5" fill="{fg}"/>
  <circle cx="58" cy="44" r="5" fill="{fg}"/>
  <circle cx="75" cy="45" r="5" fill="{fg}"/>
  <circle cx="84" cy="56" r="5" fill="{fg}"/>"""
    if kind == "font":
        # Pure typographic nib / ruler geometry (zero letters!)
        return f"""
  <path d="M 64 28 L 88 94 L 64 80 L 40 94 Z" fill="{fg}" fill-opacity="0.25" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <line x1="64" y1="28" x2="64" y2="62" stroke="{fg}" stroke-width="4.5"/>
  <circle cx="64" cy="64" r="5" fill="{fg}"/>"""
    if kind == "cursor":
        return f"""
  <polygon points="40,29 40,95 57,78 70,99 81,93 68,72 91,72" fill="{fg}" stroke="{fg}" stroke-width="3" stroke-linejoin="round"/>"""
    if kind == "splash":
        return f"""
  <path d="M 64 26 L 73 53 L 101 64 L 73 75 L 64 102 L 55 75 L 27 64 L 55 53 Z" fill="{fg}"/>"""
    if kind in ("power", "battery"):
        return f"""
  <polygon points="70,25 40,67 62,67 56,103 88,58 66,58" fill="{fg}"/>"""
    if kind == "backup":
        return f"""
  <path d="M 38 64 A 26 26 0 1 1 46 83" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <polyline points="29,56 38,67 50,58" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 64 49 L 64 64 L 75 71" fill="none" stroke="{fg}" stroke-width="5.5" stroke-linecap="round"/>"""
    if kind == "update":
        return f"""
  <path d="M 41 53 A 26 26 0 0 1 88 49" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <polyline points="88,35 89,50 74,49" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 87 75 A 26 26 0 0 1 40 79" fill="none" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>
  <polyline points="40,93 39,78 54,79" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "monitor":
        return f"""
  <rect x="26" y="34" width="76" height="60" rx="10" fill="{fg}" fill-opacity="0.18" stroke="{fg}" stroke-width="5"/>
  <polyline points="32,70 47,70 55,48 66,81 75,58 83,70 96,70" fill="none" stroke="{fg}" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "disk":
        return f"""
  <rect x="33" y="28" width="62" height="72" rx="10" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <circle cx="64" cy="56" r="15" fill="none" stroke="{fg}" stroke-width="5"/>
  <circle cx="64" cy="56" r="4.5" fill="{fg}"/>
  <line x1="46" y1="84" x2="82" y2="84" stroke="{fg}" stroke-width="5.5" stroke-linecap="round"/>"""
    if kind == "printer":
        return f"""
  <rect x="42" y="28" width="44" height="20" rx="4" fill="{fg}" fill-opacity="0.72"/>
  <rect x="27" y="46" width="74" height="32" rx="9" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.2"/>
  <rect x="42" y="68" width="44" height="28" rx="4" fill="{fg}"/>"""
    if kind == "phone":
        return f"""
  <rect x="42" y="26" width="44" height="76" rx="10" fill="{fg}" fill-opacity="0.22" stroke="{fg}" stroke-width="5.5"/>
  <line x1="56" y1="35" x2="72" y2="35" stroke="{fg}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="64" cy="91" r="3.8" fill="{fg}"/>"""
    if kind == "user":
        return f"""
  <circle cx="64" cy="46" r="15" fill="{fg}"/>
  <path d="M 35 94 C 35 76 48 67 64 67 C 80 67 93 76 93 94" fill="{fg}" fill-opacity="0.88"/>"""
    if kind == "search":
        return f"""
  <circle cx="57" cy="57" r="22" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="6.5"/>
  <line x1="74" y1="74" x2="95" y2="95" stroke="{fg}" stroke-width="7.5" stroke-linecap="round"/>"""
    if kind == "store":
        return f"""
  <path d="M 32 46 L 96 46 L 92 94 C 91 98 88 100 84 100 L 44 100 C 40 100 37 98 36 94 Z" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <path d="M 48 46 L 48 39 C 48 30 55 25 64 25 C 73 25 80 30 80 39 L 80 46" fill="none" stroke="{fg}" stroke-width="5.8" stroke-linecap="round"/>"""
    if kind == "vm":
        return f"""
  <rect x="28" y="34" width="46" height="40" rx="8" fill="{fg}" fill-opacity="0.24" stroke="{fg}" stroke-width="5"/>
  <rect x="54" y="54" width="46" height="40" rx="8" fill="{fg}" fill-opacity="0.34" stroke="{fg}" stroke-width="5"/>"""
    if kind == "info":
        return f"""
  <circle cx="64" cy="64" r="32" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.5"/>
  <circle cx="64" cy="47" r="4.8" fill="{fg}"/>
  <line x1="64" y1="59" x2="64" y2="83" stroke="{fg}" stroke-width="6.5" stroke-linecap="round"/>"""
    if kind == "plugin":
        return f"""
  <path d="M 38 44 L 54 44 C 54 36 74 36 74 44 L 86 44 L 86 58 C 95 58 95 76 86 76 L 86 90 L 38 90 Z" fill="{fg}" fill-opacity="0.25" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>"""
    if kind == "settings":
        return f"""
  <circle cx="64" cy="64" r="24" fill="none" stroke="{fg}" stroke-width="9" stroke-dasharray="10 8.85"/>
  <circle cx="64" cy="64" r="14" fill="{fg}" fill-opacity="0.2" stroke="{fg}" stroke-width="5.2"/>
  <circle cx="64" cy="64" r="5" fill="{fg}"/>"""
    # General clean app prism symbol (zero letters!)
    return f"""
  <polygon points="64,28 96,64 64,100 32,64" fill="{fg}" fill-opacity="0.26" stroke="{fg}" stroke-width="5.5" stroke-linejoin="round"/>
  <circle cx="64" cy="64" r="12" fill="{fg}"/>"""


def generate_whitesur_svg(icon_name: str, kind: str) -> str:
    uid = "as" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    pal_key = CATEGORY_PALETTE.get(kind, "cobalt")
    if kind == "general":
        # Deterministically choose a harmonious macOS palette for general apps
        pool = ("sky", "cobalt", "indigo", "violet", "coral", "sunset", "emerald", "teal")
        pal_key = pool[int(hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:4], 16) % len(pool)]
    c1, c2, c3, fg = PALETTES[pal_key]
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <linearGradient id="{uid}-bg" x1="18%" y1="4%" x2="82%" y2="96%">
    <stop offset="0%" stop-color="{c1}"/>
    <stop offset="52%" stop-color="{c2}"/>
    <stop offset="100%" stop-color="{c3}"/>
  </linearGradient>
  <linearGradient id="{uid}-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.34"/>
    <stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
</defs>
  <ellipse cx="64" cy="118" rx="44" ry="5.5" fill="#000000" fill-opacity="0.28"/>
  <rect x="10" y="10" width="108" height="108" rx="26" ry="26" fill="url(#{uid}-bg)"/>
  <path d="M 36 11 L 92 11 C 106 11 117 22 117 36 L 117 54 C 92 63 36 63 11 54 L 11 36 C 11 22 22 11 36 11 Z" fill="url(#{uid}-gloss)"/>
  <rect x="11" y="11" width="106" height="106" rx="25" ry="25" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1.5"/>
{symbol_svg(kind, fg)}
</svg>
"""


def generate_white_tray_svg(icon_name: str, kind: str) -> str:
    """All-white 22x22 symbolic system tray icon — strictly #FFFFFF and zero letters."""
    if kind in ("network", "browser"):
        body = '<path d="M 3 8.5 C 7.5 4.5 14.5 4.5 19 8.5 M 5.8 11.8 C 8.8 9.2 13.2 9.2 16.2 11.8 M 8.5 15 C 10 13.6 12 13.6 13.5 15" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/><circle cx="11" cy="17.8" r="1.5" fill="#FFFFFF"/>'
    elif kind in ("audio", "sound", "music"):
        body = '<path d="M 3.5 8.5 L 7 8.5 L 11.5 4.5 L 11.5 17.5 L 7 13.5 L 3.5 13.5 Z" fill="#FFFFFF"/><path d="M 14.5 8 C 16.5 9.6 16.5 12.4 14.5 14 M 17 5.8 C 19.8 8.6 19.8 13.4 17 16.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>'
    elif kind in ("chat", "mail", "notifications"):
        body = '<path d="M 4 5.5 C 4 4.4 4.9 3.5 6 3.5 L 16 3.5 C 17.1 3.5 18 4.4 18 5.5 L 18 13 C 18 14.1 17.1 15 16 15 L 9.5 15 L 5.5 18.5 L 6.2 15 C 4.9 14.8 4 13.9 4 13 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><circle cx="8.2" cy="9.2" r="1" fill="#FFFFFF"/><circle cx="11" cy="9.2" r="1" fill="#FFFFFF"/><circle cx="13.8" cy="9.2" r="1" fill="#FFFFFF"/>'
    elif kind in ("security", "lock", "key"):
        body = '<path d="M 11 3 L 17.5 5.4 L 16.8 11.8 C 16.4 15.2 14 17.5 11 19 C 8 17.5 5.6 15.2 5.2 11.8 L 4.5 5.4 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/><path d="M 8.2 11.2 L 10.2 13.2 L 14.2 8.8" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    elif kind in ("cloud", "backup", "download", "update"):
        body = '<path d="M 6.2 16.5 L 16.2 16.5 C 18 16.5 19.2 15.2 19.2 13.5 C 19.2 11.9 18 10.7 16.3 10.6 C 15.9 7.9 13.6 6 10.9 6 C 8.1 6 5.9 8.1 5.7 10.9 C 4.1 11.1 3 12.4 3 13.9 C 3 15.4 4.4 16.5 6.2 16.5 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/>'
    elif kind in ("game", "launcher"):
        body = '<path d="M 6 7.5 L 16 7.5 C 18 7.5 19 10 18.4 13.8 C 18 15.8 16.3 16.4 14.8 14.6 L 13.5 13 L 8.5 13 L 7.2 14.6 C 5.7 16.4 4 15.8 3.6 13.8 C 3 10 4 7.5 6 7.5 Z" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round"/><circle cx="14.8" cy="10.2" r="1" fill="#FFFFFF"/><path d="M 7.5 9.2 L 7.5 11.8 M 6.2 10.5 L 8.8 10.5" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round"/>'
    elif kind in ("video", "camera"):
        body = '<rect x="3.5" y="5.5" width="15" height="11" rx="2.4" fill="none" stroke="#FFFFFF" stroke-width="1.7"/><polygon points="9.2,8.2 9.2,13.8 14.2,11" fill="#FFFFFF"/>'
    elif kind in ("power", "battery"):
        body = '<polygon points="12.2,3 6.2,11.6 10.6,11.6 9.5,19 15.8,10.2 11.4,10.2" fill="#FFFFFF"/>'
    else:
        body = '<circle cx="11" cy="11" r="6.8" fill="none" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="11" cy="11" r="2.4" fill="#FFFFFF"/>'
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="22" height="22">
  {body}
</svg>
"""


def classify_symbol(categories: str, name: str, icon: str, comment: str) -> str:
    blob = f"{categories} {name} {icon} {comment}".lower()
    checks = [
        (("browser", "firefox", "chrome", "brave", "vivaldi", "edge", "zen", "opera", "webbrowser", "librewolf"), "browser"),
        (("terminal", "konsole", "alacritty", "kitty", "wezterm", "shell", "bash", "zsh", "tmux", "ghostty"), "terminal"),
        (("git", "github", "gitlab", "gitkraken", "lazygit"), "git"),
        (("database", "sql", "dbeaver", "postgres", "mysql", "sqlite", "mongo", "redis"), "database"),
        (("development", "ide", "code", "vscode", "jetbrains", "neovim", "vim", "compiler", "debugger", "postman", "insomnia"), "code"),
        (("game", "steam", "heroic", "lutris", "bottles", "proton", "retro", "emulator", "minecraft", "prism", "arcade", "rpg", "shooter"), "game"),
        (("music", "spotify", "tidal", "cider", "rhythmbox", "clementine", "strawberry", "audacious", "lyrebird"), "music"),
        (("audio", "sound", "volume", "mixer", "audacity", "ardour", "easyeffects", "pavucontrol", "podcast", "radio"), "audio"),
        (("video", "vlc", "mpv", "kdenlive", "obs", "jellyfin", "plex", "kodi", "stremio", "handbrake", "cinema", "movie", "haruna"), "video"),
        (("camera", "webcam", "cheese", "kamoso", "shotwell"), "camera"),
        (("photo", "gwenview", "digikam", "darktable", "rawtherapee", "gallery", "imageviewer"), "photo"),
        (("blender", "freecad", "cad", "kicad", "godot", "unity", "3d"), "3d"),
        (("graphics", "gimp", "krita", "inkscape", "paint", "draw", "vector", "design", "color"), "graphics"),
        (("mail", "email", "thunderbird", "geary", "kmail", "evolution", "protonmail"), "mail"),
        (("chat", "discord", "vesktop", "telegram", "signal", "slack", "whatsapp", "element", "matrix", "zoom", "teams", "irc", "voip", "messaging"), "chat"),
        (("spreadsheet", "calc", "excel", "sheets", "gannet"), "spreadsheet"),
        (("presentation", "impress", "powerpoint", "slides"), "presentation"),
        (("pdf", "okular", "evince", "zathura", "acrobat"), "pdf"),
        (("note", "obsidian", "joplin", "logseq", "notion", "anki", "zotero", "calibre", "book"), "notes"),
        (("office", "writer", "word", "document", "texteditor", "kate", "kwrite", "swift"), "document"),
        (("archive", "ark", "zip", "tar", "compress", "peazip"), "archive"),
        (("calc", "calculator", "kcalc", "qalculate"), "calculator"),
        (("calendar", "korganizer", "schedule"), "calendar"),
        (("clock", "time", "alarm", "timer", "stopwatch"), "clock"),
        (("map", "gps", "navigation", "marble", "osm"), "maps"),
        (("weather", "forecast"), "weather"),
        (("torrent", "qbittorrent", "transmission", "deluge", "download", "aria2", "jdownloader", "ftp", "filezilla"), "download"),
        (("cloud", "nextcloud", "dropbox", "onedrive", "syncthing", "rclone", "drive"), "cloud"),
        (("password", "bitwarden", "keepass", "1password", "kwallet", "vault", "pass"), "key"),
        (("vpn", "mullvad", "wireguard", "openvpn", "firewall", "security", "privacy", "antivirus", "gpg", "kleopatra"), "security"),
        (("lock", "screensaver", "sddm", "login"), "lock"),
        (("bluetooth", "bluedevil"), "bluetooth"),
        (("wifi", "wireless", "network", "remmina", "vnc", "rdp", "ssh"), "network"),
        (("monitor", "btop", "htop", "stacer", "systemmonitor", "missioncenter", "benchmark", "nvtop"), "monitor"),
        (("backup", "timeshift", "borg", "vorta", "deja-dup", "restic"), "backup"),
        (("disk", "partition", "gparted", "drive", "usb", "balena", "etcher", "ventoy"), "disk"),
        (("printer", "cups", "scanner", "skanpage"), "printer"),
        (("phone", "kdeconnect", "mobile", "android", "scrcpy"), "phone"),
        (("discover", "store", "condor", "flatpak", "flatseal", "pamac", "octopi", "package", "software"), "store"),
        (("update", "upgrade"), "update"),
        (("virtual", "vmware", "virtualbox", "qemu", "kvm", "virt-manager", "mockingbird", "boxes", "docker", "podman"), "vm"),
        (("display", "screen", "randr", "spectacle", "screenshot"), "display"),
        (("setting", "config", "preferences", "kvantum", "tweak", "nvidia"), "settings"),
    ]
    for keys, sym in checks:
        if any(k in blob for k in keys):
            return sym
    return "general"


def is_auto_generated(path: Path) -> bool:
    if not path.is_file() or path.is_symlink():
        return False
    try:
        return AUTO_MARKER in path.read_text(encoding="utf-8", errors="ignore")[:400]
    except OSError:
        return False


def parse_desktop_file(path: Path) -> Optional[Dict[str, str]]:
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
    if data.get("Type", "Application") != "Application":
        return None
    if data.get("Hidden", "").lower() == "true":
        return None
    return data


def sanitize_icon_key(name: str) -> str:
    clean = re.sub(r"\.(svg|png|xpm|ico)$", "", name.strip(), flags=re.I)
    return re.sub(r"[^A-Za-z0-9._+-]+", "-", clean).strip("-.")


def locate_theme_dir(override: Optional[str], real_home: Path) -> Optional[Path]:
    if override:
        return Path(override).expanduser().resolve()
    candidates = [
        real_home / ".local/share/icons/Alpine-Sur",
        Path("/usr/share/icons/Alpine-Sur"),
    ]
    for c in candidates:
        if c.is_dir() and os.access(c, os.W_OK):
            return c
    for c in candidates:
        if c.is_dir():
            return c
    return None


def collect_existing_icons(theme_dir: Path) -> Tuple[Set[str], Dict[str, Path]]:
    existing: Set[str] = set()
    canonical: Dict[str, Path] = {}
    for sub in ("scalable/apps", "scalable/places", "scalable/devices", "scalable/mimetypes", "preferences/32", "status/22", "panel/22"):
        d = theme_dir / sub
        if not d.is_dir():
            continue
        for p in d.iterdir():
            if p.suffix.lower() not in (".svg", ".png"):
                continue
            stem = p.stem
            existing.add(stem)
            existing.add(stem.lower())
            if sub == "scalable/apps" and not p.is_symlink() and not is_auto_generated(p):
                canonical[stem] = p
                canonical[stem.lower()] = p
    return existing, canonical


def match_handcrafted(icon_key: str, app_name: str, canonical: Dict[str, Path]) -> Optional[str]:
    blob = f"{icon_key} {app_name}".lower()
    for pat, target in EXACT_HANDCRAFTED_RULES:
        if re.search(pat, blob, flags=re.I) and target in canonical:
            return target
    return None


def discover_live_tray_icons() -> List[Tuple[str, str]]:
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return []
    try:
        res = subprocess.run(
            [qdbus, "org.kde.StatusNotifierWatcher", "/StatusNotifierWatcher", "org.kde.StatusNotifierWatcher.RegisteredStatusNotifierItems"],
            capture_output=True, text=True, timeout=2, check=False,
        )
        if res.returncode != 0 or not res.stdout.strip():
            return []
        found: List[Tuple[str, str]] = []
        seen: Set[str] = set()
        for line in res.stdout.splitlines():
            item = line.strip()
            if "/" not in item:
                continue
            service, obj_path = item.split("/", 1)
            obj_path = "/" + obj_path
            icon_res = subprocess.run(
                [qdbus, service, obj_path, "org.kde.StatusNotifierItem.IconName"],
                capture_output=True, text=True, timeout=1, check=False,
            )
            title_res = subprocess.run(
                [qdbus, service, obj_path, "org.kde.StatusNotifierItem.Title"],
                capture_output=True, text=True, timeout=1, check=False,
            )
            raw_icon = icon_res.stdout.strip()
            if not raw_icon or "/" in raw_icon:
                continue
            key = sanitize_icon_key(raw_icon)
            if not key or key.lower() in seen or key.lower() in GENERIC_ICON_STEMS:
                continue
            seen.add(key.lower())
            found.append((title_res.stdout.strip() or key, key))
        return found
    except Exception:
        return []


def refresh_caches(theme_dir: Path, real_home: Path) -> None:
    if shutil.which("gtk-update-icon-cache"):
        subprocess.run(
            ["gtk-update-icon-cache", "-f", "-t", str(theme_dir)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
        )
    kcache = real_home / ".cache/icon-cache.kcache"
    try:
        if kcache.exists():
            kcache.unlink()
    except OSError:
        pass
    if shutil.which("kbuildsycoca6"):
        subprocess.run(
            ["kbuildsycoca6", "--noincremental"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
        )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Scan installed apps, KDE System Settings & live tray icons and create missing symbol-only Alpine Sur icons."
    )
    parser.add_argument("--list-missing", action="store_true", help="Report missing icons without writing files")
    parser.add_argument("--force", action="store_true", help="Regenerate previously auto-generated icons")
    parser.add_argument("--quiet", action="store_true", help="Compact summary output")
    parser.add_argument("--theme-dir", default=None, help="Override Alpine-Sur theme directory")
    args = parser.parse_args()

    _user, _uid, _gid, real_home = get_real_user()
    theme_dir = locate_theme_dir(args.theme_dir, real_home)
    if theme_dir is None:
        raise SystemExit("Alpine-Sur icon theme not found in ~/.local/share/icons or /usr/share/icons.")

    if not args.list_missing and not os.access(theme_dir, os.W_OK):
        fallback_dir = real_home / ".local/share/icons/Alpine-Sur"
        if not fallback_dir.exists():
            shutil.copytree(theme_dir, fallback_dir, symlinks=True)
        theme_dir = fallback_dir

    apps_dir = theme_dir / "scalable/apps"
    prefs_dir = theme_dir / "preferences/32"
    tray_dir = theme_dir / "status/22"
    panel_dir = theme_dir / "panel/22"
    if not args.list_missing:
        apps_dir.mkdir(parents=True, exist_ok=True)
        prefs_dir.mkdir(parents=True, exist_ok=True)
        tray_dir.mkdir(parents=True, exist_ok=True)
        panel_dir.mkdir(parents=True, exist_ok=True)

    existing_names, canonical_paths = collect_existing_icons(theme_dir)

    # 1. KDE Plasma 6 System Settings (KCM) icons
    generated_kcm = 0
    for icon_name, sym_kind in PLASMA6_SETTINGS_CATALOG:
        target = prefs_dir / f"{icon_name}.svg"
        if target.exists() and not (args.force and is_auto_generated(target)):
            continue
        if not args.list_missing:
            target.write_text(generate_whitesur_svg(icon_name, sym_kind), encoding="utf-8")
        generated_kcm += 1

    # 2. Installed .desktop apps
    scanned_apps = 0
    seen_icons: Dict[str, Dict[str, str]] = {}

    for d in get_desktop_search_dirs(real_home):
        if not d.is_dir():
            continue
        for df in sorted(d.glob("*.desktop")):
            info = parse_desktop_file(df)
            if not info:
                continue
            scanned_apps += 1
            raw_icon = info["Icon"].strip()
            app_name = info.get("Name", df.stem)
            if "/" in raw_icon:
                key = sanitize_icon_key(Path(raw_icon).stem)
            else:
                key = sanitize_icon_key(raw_icon)
            if not key or key.lower() in GENERIC_ICON_STEMS or key in seen_icons:
                continue
            seen_icons[key] = {
                "name": app_name,
                "categories": info.get("Categories", ""),
                "keywords": info.get("Keywords", ""),
                "comment": info.get("Comment", ""),
            }

    already_covered = 0
    matched_symlinks: List[Tuple[str, str, str]] = []
    generated_custom: List[Tuple[str, str, str]] = []

    for icon_key, meta in sorted(seen_icons.items(), key=lambda kv: kv[1]["name"].lower()):
        out_path = apps_dir / f"{icon_key}.svg"
        has_icon = icon_key in existing_names or icon_key.lower() in existing_names
        if has_icon and not (args.force and is_auto_generated(out_path)):
            already_covered += 1
            continue

        handcrafted = match_handcrafted(icon_key, meta["name"], canonical_paths)
        if handcrafted and handcrafted != icon_key:
            matched_symlinks.append((meta["name"], icon_key, handcrafted))
            if not args.list_missing:
                target_path = canonical_paths[handcrafted]
                rel_target = os.path.relpath(target_path, apps_dir)
                try:
                    if out_path.exists() or out_path.is_symlink():
                        out_path.unlink()
                    out_path.symlink_to(rel_target)
                except OSError:
                    shutil.copyfile(target_path, out_path)
            continue

        sym = classify_symbol(
            meta["categories"], meta["name"], icon_key, f"{meta['keywords']} {meta['comment']}"
        )
        generated_custom.append((meta["name"], icon_key, sym))
        if not args.list_missing:
            out_path.write_text(generate_whitesur_svg(icon_key, sym), encoding="utf-8")

    # 3. Live Plasma 6 System Tray icons (strictly all-white pure symbols)
    generated_tray: List[Tuple[str, str]] = []
    for tray_title, tray_icon in discover_live_tray_icons():
        tray_path = tray_dir / f"{tray_icon}.svg"
        has_tray = tray_icon in existing_names or tray_icon.lower() in existing_names
        if has_tray and not (args.force and is_auto_generated(tray_path)):
            continue
        sym = classify_symbol("", tray_title, tray_icon, "")
        generated_tray.append((tray_title, tray_icon))
        if not args.list_missing:
            svg = generate_white_tray_svg(tray_icon, sym)
            tray_path.write_text(svg, encoding="utf-8")
            (panel_dir / f"{tray_icon}.svg").write_text(svg, encoding="utf-8")

    created_total = len(matched_symlinks) + len(generated_custom) + len(generated_tray) + generated_kcm
    if not args.list_missing and created_total > 0:
        refresh_caches(theme_dir, real_home)

    print(f"Alpine Sur Icon Sync ({theme_dir})")
    print(f"  Apps scanned:         {scanned_apps} ({len(seen_icons)} unique icon names)")
    print(f"  Already covered:      {already_covered}")
    if args.list_missing:
        print(f"  Missing (matched):    {len(matched_symlinks)}")
        print(f"  Missing (symbols):    {len(generated_custom)}")
        if generated_tray:
            print(f"  Missing white tray:   {len(generated_tray)}")
    else:
        print(f"  Linked handcrafted:   {len(matched_symlinks)}")
        print(f"  Generated symbols:    {len(generated_custom) + generated_kcm}")
        if generated_tray:
            print(f"  Generated white tray: {len(generated_tray)}")

    if not args.quiet:
        if matched_symlinks:
            print("\nLinked to handcrafted Alpine Sur icons:")
            for app_name, key, target in matched_symlinks:
                print(f"  + {app_name} ({key}) -> {target}.svg")
        if generated_custom:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} symbol-only Alpine Sur icons:")
            for app_name, key, sym in generated_custom:
                print(f"  + {app_name} ({key}.svg) [{sym}]")
        if generated_tray:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} all-white 22px system tray icons:")
            for title, key in generated_tray:
                print(f"  + {title} ({key}.svg) [white-tray]")

    if not args.list_missing:
        if created_total > 0:
            print(f"Created {created_total} symbol-only Alpine Sur icon(s) and refreshed KDE icon cache.")
        else:
            print("All installed apps already have Alpine Sur icons.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
