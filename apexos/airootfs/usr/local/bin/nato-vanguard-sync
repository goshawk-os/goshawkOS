#!/usr/bin/env python3
"""
NATO Vanguard — Live System App, KCM & Tray Scanner & Tactical Icon Generator

Scans:
  1. All installed .desktop applications (system, user, Flatpak, Snap, Wine, Steam, autostart)
  2. All KDE Plasma 6 System Settings (KCM) modules
  3. Live running Plasma 6 System Tray icons (StatusNotifierWatcher D-Bus)

For any missing icon in Nato-Vanguard:
  - Symlinks exact same-app packaging IDs to handcrafted NATO Vanguard icons when present
  - Otherwise generates a crisp, immediately recognizable NATO Vanguard tactical SVG
    (chamfered NATO slate-navy chassis, high-contrast recessed well, recognizable app-category
    artwork + clear stencil callsign badge)
  - Generates matching 22px tray icons for live StatusNotifierItem tray apps
  - Automatically refreshes gtk-update-icon-cache, icon-cache.kcache, and kbuildsycoca6

Usage:
  nato-vanguard-sync                  # Scan & generate icons for all missing apps
  nato-vanguard-sync --list-missing   # Dry-run: report missing icons without writing files
  nato-vanguard-sync --force          # Regenerate all previously auto-generated icons
  nato-vanguard-sync --quiet          # Compact summary output (used by Sync app launcher)
  nato-vanguard-sync --theme-dir DIR  # Override Nato-Vanguard target directory
"""

from __future__ import annotations

import argparse
import hashlib
import os
import pwd
import re
import shutil
import subprocess
import xml.sax.saxutils as saxutils
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

AUTO_MARKER = "<!-- nato-vanguard-auto -->"
LEGACY_AUTO_MARKER = "<!-- british-vanguard-auto -->"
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


# Strict same-app packaging ID -> handcrafted NATO Vanguard canonical icon symlink
EXACT_HANDCRAFTED_RULES: List[Tuple[str, str]] = [
    (r"\b(firefox|firefox-esr|firefox-developer-edition)\b", "firefox"),
    (r"\b(brave|brave-browser|brave-desktop)\b", "brave-browser"),
    (r"\b(google-chrome|google-chrome-stable)\b", "google-chrome"),
    (r"\b(aegis|aegis-browser|goshawk-aegis)\b", "aegis"),
    (r"\b(dolphin|org\.kde\.dolphin)\b", "dolphin"),
    (r"\b(konsole|org\.kde\.konsole)\b", "konsole"),
    (r"\b(systemsettings|org\.kde\.systemsettings)\b", "systemsettings"),
    (r"\b(goshawk-settings|apexos-control-centre)\b", "systemsettings"),
    (r"\b(steam|steam-native)\b", "steam"),
    (r"\b(lutris)\b", "lutris"),
    (r"\b(nvidia-settings)\b", "nvidia-settings"),
    (r"\b(vscode|visual-studio-code|code-oss)\b", "code"),
    (r"\b(discord|discord-canary|discord-ptb)\b", "discord"),
    (r"\b(spotify|spotify-client)\b", "spotify"),
    (r"\b(vlc|org\.videolan\.vlc)\b", "vlc"),
    (r"\b(raven|goshawk-raven)\b", "raven"),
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
    (r"\b(condor|goshawk-condor|goshawk-store)\b", "condor"),
    (r"\b(lyrebird|goshawk-lyrebird)\b", "lyrebird"),
    (r"\b(merlin|merlin-assistant)\b", "merlin-assistant"),
]

PLASMA6_SETTINGS_CATALOG: List[Tuple[str, str, str]] = [
    ("preferences-desktop-theme-global", "Global Theme", "theme"),
    ("preferences-desktop-theme", "Plasma Style", "theme"),
    ("preferences-desktop-theme-applications", "Application Style", "theme"),
    ("preferences-desktop-theme-windowdecorations", "Window Decorations", "display"),
    ("preferences-desktop-color", "Colors", "graphics"),
    ("preferences-desktop-font", "Fonts", "office"),
    ("preferences-desktop-icons", "Icons", "theme"),
    ("preferences-desktop-cursors", "Cursors", "theme"),
    ("preferences-desktop-wallpaper", "Wallpaper", "display"),
    ("preferences-desktop-plasma", "Plasma Style", "theme"),
    ("preferences-desktop-plasma-theme", "Plasma Theme", "theme"),
    ("preferences-desktop-splash", "Splash Screen", "theme"),
    ("preferences-desktop-launch-feedback", "Launch Feedback", "theme"),
    ("preferences-desktop-effects", "Desktop Effects", "theme"),
    ("preferences-desktop-display", "Display & Monitor", "display"),
    ("preferences-desktop-display-color", "Color Profile", "display"),
    ("preferences-desktop-display-nightcolor", "Night Light", "display"),
    ("preferences-desktop-display-randr", "Display Configuration", "display"),
    ("preferences-desktop-sound", "Sound", "audio"),
    ("preferences-desktop-notification", "Notifications", "comms"),
    ("preferences-desktop-notification-bell", "System Bell", "audio"),
    ("preferences-desktop-accessibility", "Accessibility", "gear"),
    ("preferences-desktop-locale", "Region & Language", "web"),
    ("preferences-desktop-keyboard", "Keyboard", "dev"),
    ("preferences-desktop-keyboard-shortcuts", "Shortcuts", "dev"),
    ("preferences-desktop-mouse", "Mouse", "gear"),
    ("preferences-desktop-touchpad", "Touchpad", "gear"),
    ("preferences-desktop-gestures-touch", "Touchscreen", "gear"),
    ("preferences-desktop-gestures-screenedges", "Screen Edges", "display"),
    ("preferences-desktop-gaming", "Game Controller", "game"),
    ("preferences-desktop-tablet", "Drawing Tablet", "graphics"),
    ("preferences-desktop-virtual-desktops", "Virtual Desktops", "display"),
    ("preferences-desktop-activities", "Activities", "display"),
    ("preferences-desktop-screensaver", "Screen Locking", "lock"),
    ("preferences-desktop-user", "User Profile", "shield"),
    ("preferences-desktop-user-password", "Password", "lock"),
    ("preferences-desktop-default-applications", "Default Applications", "gear"),
    ("preferences-desktop-filetype-association", "File Associations", "office"),
    ("preferences-desktop-baloo", "File Search", "radar"),
    ("preferences-desktop-search", "Plasma Search", "radar"),
    ("preferences-desktop-cryptography", "Cryptography", "shield"),
    ("preferences-desktop-online-accounts", "Online Accounts", "web"),
    ("preferences-system-windows", "Window Management", "display"),
    ("preferences-system-windows-actions", "Window Actions", "display"),
    ("preferences-system-windows-move", "Window Behavior", "display"),
    ("preferences-system-windows-effect-blur", "Blur Effect", "theme"),
    ("preferences-system-windows-effect-presentwindows", "Overview Effect", "display"),
    ("preferences-system-window-rules", "Window Rules", "display"),
    ("preferences-system-session-services", "Background Services", "gear"),
    ("preferences-system-startup", "Autostart", "power"),
    ("preferences-system-login", "Login Screen (SDDM)", "lock"),
    ("preferences-system-power-management", "Power Management", "power"),
    ("preferences-system-network", "Network Connections", "network"),
    ("preferences-system-network-proxy", "Proxy", "web"),
    ("preferences-system-network-share", "Windows Shares", "network"),
    ("preferences-system-firewall", "Firewall", "shield"),
    ("preferences-security-firewall", "Firewall", "shield"),
    ("preferences-system-bluetooth", "Bluetooth", "network"),
    ("preferences-system-time", "Date & Time", "clock"),
    ("preferences-system-search", "Search", "radar"),
    ("preferences-system-backup", "Backups", "gear"),
    ("preferences-system-users", "Users", "shield"),
    ("preferences-system-privacy", "Privacy & Permissions", "shield"),
    ("preferences-system-updates", "Software Updates", "power"),
    ("preferences-system-services", "Systemd Services", "gear"),
    ("preferences-system-performance", "Performance", "radar"),
    ("preferences-system-linux", "System Information", "gear"),
    ("preferences-kde-connect", "KDE Connect", "comms"),
    ("preferences-kwallet", "KDE Wallet", "lock"),
    ("preferences-other", "Other Settings", "gear"),
    ("preferences-plugin", "Plugins", "gear"),
    ("preferences-devices-printer", "Printers", "office"),
    ("preferences-devices-camera", "Cameras", "video"),
    ("preferences-devices-drive-harddisk", "Disks & Storage", "gear"),
    ("system-software-update", "Software Update", "power"),
    ("system-users", "Users", "shield"),
    ("help-about", "About This System", "shield"),
    ("security-high", "Security", "shield"),
    ("dialog-password", "Passwords & Keys", "lock"),
    ("clock", "Date & Time", "clock"),
    ("preferences-system", "System", "gear"),
]


def nato_defs(uid: str, accent_hex: str = "#8EA369") -> str:
    return f"""<defs>
  <linearGradient id="{uid}-bg" x1="8%" y1="6%" x2="92%" y2="94%">
    <stop offset="0%" stop-color="#445538"/>
    <stop offset="50%" stop-color="#2D3A25"/>
    <stop offset="100%" stop-color="#1E2718"/>
  </linearGradient>
  <linearGradient id="{uid}-well" x1="15%" y1="10%" x2="85%" y2="92%">
    <stop offset="0%" stop-color="#25311F"/>
    <stop offset="100%" stop-color="#182014"/>
  </linearGradient>
  <linearGradient id="{uid}-brass" x1="8%" y1="6%" x2="92%" y2="94%">
    <stop offset="0%" stop-color="#FCE7A2"/>
    <stop offset="50%" stop-color="#D4AE54"/>
    <stop offset="100%" stop-color="#8A681D"/>
  </linearGradient>
  <linearGradient id="{uid}-steel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#E8E4D4"/>
    <stop offset="55%" stop-color="#A6A891"/>
    <stop offset="100%" stop-color="#5B614C"/>
  </linearGradient>
  <linearGradient id="{uid}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#E8CA74" stop-opacity="0.92"/>
    <stop offset="50%" stop-color="{accent_hex}" stop-opacity="0.88"/>
    <stop offset="100%" stop-color="#9C8044" stop-opacity="0.9"/>
  </linearGradient>
</defs>"""


def nato_chassis(uid: str, shape: str = "plate", accent_hex: str = "#8EA369") -> str:
    if shape == "shield":
        outer = "M 64 9 L 111 23 L 107 72 C 104 93 87 109 64 119 C 41 109 24 93 21 72 L 17 23 Z"
        inner = "M 64 16 L 103 28 L 99 71 C 96 88 83 102 64 111 C 45 102 32 88 29 71 L 25 28 Z"
        return f"""  <ellipse cx="64" cy="122" rx="35" ry="4" fill="#000000" fill-opacity="0.4"/>
  <path d="{outer}" fill="url(#{uid}-bg)" stroke="url(#{uid}-rim)" stroke-width="2.4"/>
  <path d="{inner}" fill="url(#{uid}-well)" stroke="{accent_hex}" stroke-width="1.5" stroke-opacity="0.78"/>"""

    outer = "M 22 10 L 106 10 L 118 22 L 118 106 L 106 118 L 22 118 L 10 106 L 10 22 Z"
    well = "M 26 19 L 102 19 L 109 26 L 109 100 L 102 107 L 26 107 L 19 100 L 19 26 Z"
    return f"""  <ellipse cx="64" cy="122" rx="43" ry="4.2" fill="#000000" fill-opacity="0.4"/>
  <path d="{outer}" fill="url(#{uid}-bg)" stroke="url(#{uid}-rim)" stroke-width="2.2"/>
  <rect x="44" y="12.2" width="40" height="3.2" rx="1.2" fill="{accent_hex}"/>
  <path d="{well}" fill="url(#{uid}-well)" stroke="#60734C" stroke-opacity="0.72" stroke-width="1.2"/>
  <circle cx="19" cy="19" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="109" cy="19" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="19" cy="109" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="109" cy="109" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>"""


def category_accent_and_shape(cat: str) -> Tuple[str, str]:
    if cat in ("security", "shield", "lock"):
        return "#8EA369", "shield"
    if cat in ("web", "comms", "network", "display"):
        return "#96B374", "plate"
    if cat in ("video", "game"):
        return "#D95454", "plate"
    if cat in ("audio", "radar", "dev"):
        return "#5AC46E", "plate"
    return "#D4AE54", "plate"


def glyph_svg(kind: str, uid: str) -> str:
    b = f"url(#{uid}-brass)"
    st = f"url(#{uid}-steel)"
    if kind == "game":
        # Clear modern game controller
        return f"""
  <path d="M 38 45 L 90 45 C 99 45 103 55 101 72 C 100 82 92 85 86 78 L 78 70 L 50 70 L 42 78 C 36 85 28 82 27 72 C 25 55 29 45 38 45 Z" fill="#1E2F45" stroke="{st}" stroke-width="2.4"/>
  <path d="M 43 52 L 43 65 M 37 58.5 L 49 58.5" stroke="#FFFFFF" stroke-width="3.8" stroke-linecap="round"/>
  <circle cx="84" cy="54" r="3.2" fill="#F6C84C"/>
  <circle cx="90" cy="60" r="3.2" fill="#F55B6C"/>
  <circle cx="84" cy="66" r="3.2" fill="#4CE083"/>
  <circle cx="78" cy="60" r="3.2" fill="#55B8FF"/>"""
    if kind == "audio":
        return f"""
  <path d="M 31 50 L 47 50 L 66 34 L 66 86 L 47 70 L 31 70 Z" fill="#2496E6" stroke="#DCEEFF" stroke-width="2"/>
  <path d="M 76 46 C 85 54 85 66 76 74 M 85 37 C 98 49 98 71 85 83" fill="none" stroke="#4CE083" stroke-width="3.6" stroke-linecap="round"/>"""
    if kind == "video":
        return f"""
  <rect x="28" y="36" width="72" height="50" rx="5" fill="#192A40" stroke="#E64559" stroke-width="2.6"/>
  <circle cx="64" cy="61" r="18" fill="#D12D42"/>
  <polygon points="58,52 75,61 58,70" fill="#FFFFFF"/>"""
    if kind == "graphics":
        return f"""
  <path d="M 85 31 L 95 41 L 58 78 L 48 68 Z" fill="#D4A843" stroke="#FFFFFF" stroke-width="1.6"/>
  <path d="M 48 68 C 39 70 35 77 33 89 C 45 88 53 84 58 78 Z" fill="#3AB4F2" stroke="#FFFFFF" stroke-width="1.4"/>"""
    if kind == "dev":
        return f"""
  <rect x="27" y="34" width="74" height="54" rx="5" fill="#091119" stroke="{st}" stroke-width="2.4"/>
  <path d="M 39 52 L 53 62 L 39 72" fill="none" stroke="#4CE083" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="60" y1="72" x2="86" y2="72" stroke="#FCE7A2" stroke-width="4.2" stroke-linecap="round"/>"""
    if kind == "comms":
        return f"""
  <path d="M 30 37 L 98 37 C 101 37 103 39 103 42 L 103 75 C 103 78 101 80 98 80 L 62 80 L 45 94 L 45 80 L 30 80 C 27 80 25 78 25 75 L 25 42 C 25 39 27 37 30 37 Z" fill="#2496E6" stroke="#DCEEFF" stroke-width="2"/>
  <line x1="40" y1="53" x2="88" y2="53" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/>
  <line x1="40" y1="65" x2="72" y2="65" stroke="#FCE7A2" stroke-width="3.6" stroke-linecap="round"/>"""
    if kind == "web":
        return f"""
  <circle cx="64" cy="60" r="30" fill="#004990" stroke="#7CC8FF" stroke-width="2.4"/>
  <ellipse cx="64" cy="60" rx="14" ry="30" fill="none" stroke="#7CC8FF" stroke-width="2"/>
  <line x1="34" y1="60" x2="94" y2="60" stroke="#7CC8FF" stroke-width="2"/>
  <path d="M 40 45 Q 64 52 88 45 M 40 75 Q 64 68 88 75" fill="none" stroke="#FCE7A2" stroke-width="1.8"/>"""
    if kind == "office":
        return f"""
  <path d="M 38 28 L 75 28 L 90 43 L 90 90 L 38 90 Z" fill="#F2F6FC" stroke="#2474D4" stroke-width="2.2"/>
  <polygon points="75,28 75,43 90,43" fill="#2474D4"/>
  <line x1="48" y1="54" x2="80" y2="54" stroke="#2474D4" stroke-width="3.2" stroke-linecap="round"/>
  <line x1="48" y1="66" x2="80" y2="66" stroke="#6884A8" stroke-width="2.8" stroke-linecap="round"/>
  <line x1="48" y1="78" x2="68" y2="78" stroke="#6884A8" stroke-width="2.8" stroke-linecap="round"/>"""
    if kind == "radar":
        return f"""
  <rect x="27" y="34" width="74" height="54" rx="5" fill="#08131B" stroke="{st}" stroke-width="2.2"/>
  <polyline points="31,66 45,66 52,44 60,78 68,52 75,66 97,66" fill="none" stroke="#4CE083" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "display":
        return f"""
  <rect x="26" y="33" width="76" height="46" rx="4" fill="#10243C" stroke="{st}" stroke-width="2.4"/>
  <rect x="32" y="39" width="64" height="34" rx="2" fill="#2496E6" fill-opacity="0.45"/>
  <path d="M 54 79 L 54 90 M 74 79 L 74 90 M 42 90 L 86 90" stroke="#FCE7A2" stroke-width="3.2" stroke-linecap="round"/>"""
    if kind in ("shield", "security"):
        return f"""
  <path d="M 64 26 L 93 36 L 89 67 C 86 81 76 90 64 97 C 52 90 42 81 39 67 L 35 36 Z" fill="#3E522E" stroke="{b}" stroke-width="2.6"/>
  <path d="M 52 62 L 60 70 L 77 52" fill="none" stroke="#7EE08A" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>"""
    if kind == "lock":
        return f"""
  <path d="M 48 54 L 48 43 C 48 34 55 28 64 28 C 73 28 80 34 80 43 L 80 54" fill="none" stroke="{st}" stroke-width="4" stroke-linecap="round"/>
  <rect x="38" y="54" width="52" height="36" rx="4" fill="#3E522E" stroke="{b}" stroke-width="2.6"/>
  <circle cx="64" cy="70" r="5" fill="#FCE7A2"/>
  <line x1="64" y1="74" x2="64" y2="83" stroke="#FCE7A2" stroke-width="3.2"/>"""
    if kind == "network":
        return f"""
  <path d="M 30 50 C 48 34 80 34 98 50" fill="none" stroke="#A8C977" stroke-width="4" stroke-linecap="round"/>
  <path d="M 41 63 C 54 52 74 52 87 63" fill="none" stroke="#FCE7A2" stroke-width="4" stroke-linecap="round"/>
  <path d="M 52 75 C 59 69 69 69 76 75" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
  <circle cx="64" cy="86" r="5.5" fill="#7EE08A"/>"""
    if kind == "clock":
        return f"""
  <circle cx="64" cy="60" r="29" fill="#2A3722" stroke="{b}" stroke-width="2.6"/>
  <path d="M 64 60 L 64 41 M 64 60 L 79 68" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/>
  <circle cx="64" cy="60" r="4" fill="#F55B6C"/>"""
    if kind == "power":
        return f"""
  <polygon points="70,26 40,64 62,64 56,94 88,55 66,55" fill="#FCE7A2" stroke="#D4AE54" stroke-width="2.2" stroke-linejoin="round"/>"""
    if kind == "theme":
        return f"""
  <circle cx="64" cy="60" r="28" fill="#3E522E" stroke="{b}" stroke-width="2.4"/>
  <circle cx="52" cy="52" r="6" fill="#F55B6C"/>
  <circle cx="76" cy="52" r="6" fill="#FCE7A2"/>
  <circle cx="52" cy="70" r="6" fill="#7EE08A"/>
  <circle cx="76" cy="70" r="6" fill="#6DD5FF"/>"""
    return f"""
  <circle cx="64" cy="60" r="23" fill="#35442B" stroke="{st}" stroke-width="5" stroke-dasharray="9 6"/>
  <circle cx="64" cy="60" r="13" fill="#1D2619" stroke="{b}" stroke-width="3"/>
  <circle cx="64" cy="60" r="5" fill="#A8C977"/>"""


def derive_monogram(app_name: str, icon_name: str) -> str:
    clean = re.sub(r"\([^)]*\)", "", app_name or "").strip()
    if not clean:
        clean = icon_name.split(".")[-1].replace("-", " ").replace("_", " ")
    words = [w for w in re.split(r"[^A-Za-z0-9]+", clean) if w]
    if not words:
        return "NV"
    if len(words) == 1:
        w = words[0]
        caps = [c for c in w[1:] if c.isupper()]
        if caps:
            return (w[0].upper() + caps[0])[:2]
        return w[:2].upper()
    return (words[0][0] + words[1][0]).upper()


def classify_app_category(categories: str, name: str, icon: str, comment: str) -> str:
    blob = f"{categories} {name} {icon} {comment}".lower()
    if any(k in blob for k in ("game", "emulator", "arcade", "strategy", "shooter", "rpg", "steam", "heroic", "bottle", "proton", "retro", "minecraft", "prism")):
        return "game"
    if any(k in blob for k in ("vpn", "security", "firewall", "password", "keepass", "1password", "bitwarden", "gpg", "vault", "privacy", "antivirus")):
        return "security"
    if any(k in blob for k in ("audiovideo", "music", "audio", "sound", "midi", "mixer", "podcast", "audacity", "cider", "tidal")):
        return "audio"
    if any(k in blob for k in ("video", "movie", "cinema", "tv", "stream", "player", "kdenlive", "jellyfin", "plex", "obs", "handbrake")):
        return "video"
    if any(k in blob for k in ("graphics", "photo", "image", "draw", "paint", "3d", "vector", "design", "inkscape", "krita", "darktable", "cad")):
        return "graphics"
    if any(k in blob for k in ("development", "ide", "programming", "debugger", "compiler", "git", "code", "terminal", "shell", "database", "sql", "docker", "postman")):
        return "dev"
    if any(k in blob for k in ("chat", "instantmessaging", "irc", "matrix", "mail", "email", "message", "social", "voip", "signal", "slack", "zoom", "vesktop", "whatsapp")):
        return "comms"
    if any(k in blob for k in ("browser", "webbrowser", "internet", "network", "torrent", "ftp", "cloud", "nextcloud", "sync")):
        return "web"
    if any(k in blob for k in ("monitor", "btop", "htop", "telemetry", "sensor", "radar", "stacer", "benchmark")):
        return "radar"
    if any(k in blob for k in ("office", "document", "texteditor", "spreadsheet", "presentation", "pdf", "note", "book", "calibre", "zotero", "anki")):
        return "office"
    return "utility"


def generate_vanguard_settings_svg(icon_name: str, label: str, glyph_kind: str) -> str:
    uid = "nv" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    accent_hex, shape = category_accent_and_shape(glyph_kind)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
{nato_defs(uid, accent_hex)}
{nato_chassis(uid, shape, accent_hex)}
{glyph_svg(glyph_kind, uid)}
  <polygon points="64,108 65.4,111.1 68.5,112.5 65.4,113.9 64,117 62.6,113.9 59.5,112.5 62.6,111.1" fill="#D4A843" fill-opacity="0.88"/>
</svg>
"""


def generate_vanguard_app_svg(icon_name: str, app_name: str, category: str) -> str:
    uid = "na" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    mono = saxutils.escape(derive_monogram(app_name, icon_name))
    accent_hex, shape = category_accent_and_shape(category)

    if category == "utility":
        body = f"""
  <circle cx="64" cy="63" r="30" fill="#4A5E37" fill-opacity="0.45" stroke="{accent_hex}" stroke-width="1.8"/>
  <text x="64" y="74" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, Liberation Sans, sans-serif" font-size="33" font-weight="800" letter-spacing="1.5" fill="#F4EFE0">{mono}</text>"""
    else:
        body = f"""
  <g transform="translate(64 56) scale(0.86) translate(-64 -60)">
    {glyph_svg(category, uid)}
  </g>
  <rect x="42" y="92" width="44" height="14" rx="3" fill="#1D2619" fill-opacity="0.95" stroke="{accent_hex}" stroke-width="1.2"/>
  <text x="64" y="102.5" text-anchor="middle" font-family="DejaVu Sans Mono, Liberation Mono, monospace" font-size="9.5" font-weight="700" letter-spacing="1.2" fill="#F4EFE0">{mono}</text>"""

    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
{nato_defs(uid, accent_hex)}
{nato_chassis(uid, shape, accent_hex)}
{body}
</svg>
"""


def generate_vanguard_tray_svg(icon_name: str, title: str) -> str:
    mono = saxutils.escape(derive_monogram(title, icon_name))
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="22" height="22">
  <path d="M 5 2 L 17 2 L 20 5 L 20 17 L 17 20 L 5 20 L 2 17 L 2 5 Z" fill="#0F1C2E" stroke="#6DD5FF" stroke-width="1.4"/>
  <text x="11" y="14.5" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="8.2" font-weight="800" fill="#F4F8FD">{mono}</text>
</svg>
"""


def is_auto_generated(path: Path) -> bool:
    if not path.is_file() or path.is_symlink():
        return False
    try:
        head = path.read_text(encoding="utf-8", errors="ignore")[:400]
        return AUTO_MARKER in head or LEGACY_AUTO_MARKER in head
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
        real_home / ".local/share/icons/Nato-Vanguard",
        Path("/usr/share/icons/Nato-Vanguard"),
        real_home / ".local/share/icons/British-Vanguard",
        Path("/usr/share/icons/British-Vanguard"),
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
    for sub in ("scalable/apps", "scalable/places", "scalable/devices", "scalable/mimetypes", "preferences/32", "status/22"):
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
    """Query KDE Plasma 6 StatusNotifierWatcher over D-Bus for live running tray icons."""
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
        description="Scan installed apps, KDE System Settings & live tray icons and create missing NATO Vanguard icons."
    )
    parser.add_argument("--list-missing", action="store_true", help="Report missing icons without writing files")
    parser.add_argument("--force", action="store_true", help="Regenerate previously auto-generated icons")
    parser.add_argument("--quiet", action="store_true", help="Compact summary output")
    parser.add_argument("--theme-dir", default=None, help="Override Nato-Vanguard theme directory")
    args = parser.parse_args()

    _user, _uid, _gid, real_home = get_real_user()
    theme_dir = locate_theme_dir(args.theme_dir, real_home)
    if theme_dir is None:
        raise SystemExit("Nato-Vanguard icon theme not found in ~/.local/share/icons or /usr/share/icons.")

    if not args.list_missing and not os.access(theme_dir, os.W_OK):
        fallback_dir = real_home / ".local/share/icons/Nato-Vanguard"
        if not fallback_dir.exists():
            shutil.copytree(theme_dir, fallback_dir, symlinks=True)
        theme_dir = fallback_dir

    apps_dir = theme_dir / "scalable/apps"
    prefs_dir = theme_dir / "preferences/32"
    tray_dir = theme_dir / "status/22"
    if not args.list_missing:
        apps_dir.mkdir(parents=True, exist_ok=True)
        prefs_dir.mkdir(parents=True, exist_ok=True)
        tray_dir.mkdir(parents=True, exist_ok=True)

    existing_names, canonical_paths = collect_existing_icons(theme_dir)

    generated_kcm = 0
    for icon_name, label, glyph_kind in PLASMA6_SETTINGS_CATALOG:
        target = prefs_dir / f"{icon_name}.svg"
        if target.exists() and not (args.force and is_auto_generated(target)):
            continue
        if not args.list_missing:
            target.write_text(generate_vanguard_settings_svg(icon_name, label, glyph_kind), encoding="utf-8")
        generated_kcm += 1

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

        cat = classify_app_category(
            meta["categories"], meta["name"], icon_key, f"{meta['keywords']} {meta['comment']}"
        )
        generated_custom.append((meta["name"], icon_key, cat))
        if not args.list_missing:
            out_path.write_text(generate_vanguard_app_svg(icon_key, meta["name"], cat), encoding="utf-8")

    generated_tray: List[Tuple[str, str]] = []
    for tray_title, tray_icon in discover_live_tray_icons():
        tray_path = tray_dir / f"{tray_icon}.svg"
        has_tray = tray_icon in existing_names or tray_icon.lower() in existing_names
        if has_tray and not (args.force and is_auto_generated(tray_path)):
            continue
        generated_tray.append((tray_title, tray_icon))
        if not args.list_missing:
            tray_path.write_text(generate_vanguard_tray_svg(tray_icon, tray_title), encoding="utf-8")

    created_total = len(matched_symlinks) + len(generated_custom) + len(generated_tray) + generated_kcm
    if not args.list_missing and created_total > 0:
        refresh_caches(theme_dir, real_home)

    print(f"NATO Vanguard Icon Sync ({theme_dir})")
    print(f"  Apps scanned:         {scanned_apps} ({len(seen_icons)} unique icon names)")
    print(f"  Already covered:      {already_covered}")
    if args.list_missing:
        print(f"  Missing (matched):    {len(matched_symlinks)}")
        print(f"  Missing (generated):  {len(generated_custom)}")
        if generated_tray:
            print(f"  Missing tray icons:   {len(generated_tray)}")
    else:
        print(f"  Linked handcrafted:   {len(matched_symlinks)}")
        print(f"  Generated icons:      {len(generated_custom) + generated_kcm}")
        if generated_tray:
            print(f"  Generated tray icons: {len(generated_tray)}")

    if not args.quiet:
        if matched_symlinks:
            print("\nLinked to handcrafted NATO Vanguard icons:")
            for app_name, key, target in matched_symlinks:
                print(f"  + {app_name} ({key}) -> {target}.svg")
        if generated_custom:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} NATO Vanguard tactical icons:")
            for app_name, key, cat in generated_custom:
                print(f"  + {app_name} ({key}.svg) [{cat}]")
        if generated_tray:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} 22px NATO Vanguard tray icons:")
            for title, key in generated_tray:
                print(f"  + {title} ({key}.svg) [tray]")

    if not args.list_missing:
        if created_total > 0:
            print(f"Created {created_total} missing NATO Vanguard icon(s) and refreshed KDE icon cache.")
        else:
            print("All installed apps already have NATO Vanguard icons.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
