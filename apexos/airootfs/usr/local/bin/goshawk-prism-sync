#!/usr/bin/env python3
"""
Goshawk Prism — Live System App Scanner & Transparent Frosted-Glass Neon Icon Generator

Scans all installed .desktop applications on this Linux machine (system, user,
Flatpak, Snap, AUR, KDE Plasma 6, Steam, and Mockingbird Windows apps), detects
every app missing a Goshawk-Prism icon, and generates a matching transparent
frosted-glass + electric blue-to-emerald neon SVG icon (zero backgrounds!) for
each one, then refreshes the KDE Plasma 6 icon cache.

Usage:
  goshawk-prism-sync                  # Scan & generate icons for all missing apps
  goshawk-prism-sync --list-missing   # Dry-run: list missing apps without writing files
  goshawk-prism-sync --force          # Regenerate previously auto-generated icons
  goshawk-prism-sync --theme-dir DIR  # Override Goshawk-Prism target directory
"""

from __future__ import annotations

import argparse
import hashlib
import os
import re
import shutil
import subprocess
import sys
import xml.sax.saxutils as saxutils
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

AUTO_MARKER = "<!-- goshawk-prism-auto -->"

DESKTOP_SEARCH_DIRS = [
    Path("/usr/share/applications"),
    Path("/usr/local/share/applications"),
    Path.home() / ".local/share/applications",
    Path("/var/lib/flatpak/exports/share/applications"),
    Path.home() / ".local/share/flatpak/exports/share/applications",
    Path("/var/lib/snapd/desktop/applications"),
]

# Strict same-app packaging ID -> handcrafted canonical icon symlink
# (Unrelated apps are NEVER aliased onto another app's icon — they get their own unique Prism icon!)
EXACT_HANDCRAFTED_RULES: List[Tuple[str, str]] = [
    (r"\b(firefox|firefox-esr|firefox-developer-edition)\b", "firefox"),
    (r"\b(brave|brave-browser|brave-desktop)\b", "brave-browser"),
    (r"\b(google-chrome|google-chrome-stable)\b", "google-chrome"),
    (r"\b(aegis|aegis-browser|goshawk-aegis)\b", "aegis"),
    (r"\b(dolphin|org\.kde\.dolphin)\b", "dolphin"),
    (r"\b(konsole|org\.kde\.konsole)\b", "konsole"),
    (r"\b(systemsettings|org\.kde\.systemsettings)\b", "systemsettings"),
    (r"\b(goshawk-settings|apexos-control-centre)\b", "goshawk-settings"),
    (r"\b(cachyos-hello|cachyos-settings)\b", "cachyos-hello"),
    (r"\b(steam|steam-native)\b", "steam"),
    (r"\b(lutris)\b", "lutris"),
    (r"\b(heroic|heroic-games-launcher)\b", "heroic"),
    (r"\b(nvidia-settings)\b", "nvidia-settings"),
    (r"\b(protonup|pupgui)\b", "protonup-qt"),
    (r"\b(vscode|visual-studio-code|code-oss)\b", "code"),
    (r"\b(discord|discord-canary|discord-ptb)\b", "discord"),
    (r"\b(spotify|spotify-client)\b", "spotify"),
    (r"\b(vlc|org\.videolan\.vlc)\b", "vlc"),
    (r"\b(mpv|celluloid)\b", "mpv"),
    (r"\b(haruna|org\.kde\.haruna)\b", "haruna"),
    (r"\b(kodi|tv\.kodi\.kodi)\b", "kodi"),
    (r"\b(stremio)\b", "stremio"),
    (r"\b(obs-studio|obsproject)\b", "obs-studio"),
    (r"\b(telegram|telegram-desktop)\b", "telegram"),
    (r"\b(blender|org\.blender\.blender)\b", "blender"),
    (r"\b(discover|org\.kde\.discover)\b", "discover"),
    (r"\b(plasma-systemmonitor|org\.kde\.plasma-systemmonitor)\b", "plasma-systemmonitor"),
    (r"\b(mockingbird|mockingbird-windows-start)\b", "mockingbird"),
    (r"\b(virtualbox|virtualbox-ose)\b", "virtualbox"),
    (r"\b(virt-manager|gnome-boxes)\b", "virt-manager"),
    (r"\b(wine|winecfg)\b", "wine"),
    (r"\b(kate|kwrite|org\.kde\.kate|org\.kde\.kwrite)\b", "kate"),
    (r"\b(spectacle|org\.kde\.spectacle)\b", "spectacle"),
    (r"\b(kcalc|org\.kde\.kcalc)\b", "kcalc"),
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
    (r"\b(lyrebird|goshawk-lyrebird)\b", "lyrebird"),
    (r"\b(pavucontrol|pavucontrol-qt)\b", "pavucontrol"),
    (r"\b(easyeffects)\b", "easyeffects"),
    (r"\b(libreoffice-writer|libreoffice-startcenter)\b", "libreoffice-writer"),
    (r"\b(libreoffice-calc)\b", "libreoffice-calc"),
    (r"\b(libreoffice-impress)\b", "libreoffice-impress"),
    (r"\b(libreoffice-draw|libreoffice-base)\b", "libreoffice-draw"),
    (r"\b(kingfisher|goshawk-office)\b", "kingfisher"),
    (r"\b(okular|org\.kde\.okular)\b", "okular"),
    (r"\b(docker-desktop)\b", "docker"),
    (r"\b(nextcloud|com\.nextcloud\.desktopclient)\b", "nextcloud"),
    (r"\b(kinfocenter|org\.kde\.kinfocenter)\b", "kinfocenter"),
    (r"\b(kdeconnect|org\.kde\.kdeconnect)\b", "kdeconnect"),
    (r"\b(timeshift|timeshift-gtk)\b", "timeshift"),
    (r"\b(skanpage|org\.kde\.skanpage)\b", "skanpage"),
    (r"\b(kvantum|kvantummanager)\b", "kvantummanager"),
    (r"\b(bluedevil)\b", "bluedevil"),
    (r"\b(plasma-firewall|aegis-firewall)\b", "plasma-firewall"),
    (r"\b(kmenuedit|org\.kde\.kmenuedit)\b", "kmenuedit"),
    (r"\b(merlin|goshawk-assistant)\b", "goshawk-assistant"),
    (r"\b(condor|goshawk-condor|goshawk-store)\b", "condor"),
    (r"\b(vulture|goshawk-vulture|goshawk-cleaner)\b", "goshawk-cleaner"),
]


def neon_defs(uid: str) -> str:
    return f"""<defs>
  <linearGradient id="{uid}-neon" x1="8%" y1="90%" x2="94%" y2="10%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="{uid}-neon-h" x1="0%" y1="50%" x2="100%" y2="50%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="{uid}-glass" x1="12%" y1="6%" x2="88%" y2="96%">
    <stop offset="0%" stop-color="#D2EBFF" stop-opacity="0.46"/>
    <stop offset="34%" stop-color="#6B98BD" stop-opacity="0.28"/>
    <stop offset="72%" stop-color="#284460" stop-opacity="0.26"/>
    <stop offset="100%" stop-color="#112132" stop-opacity="0.44"/>
  </linearGradient>
  <linearGradient id="{uid}-bevel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65"/>
    <stop offset="45%" stop-color="#76D5FF" stop-opacity="0.24"/>
    <stop offset="100%" stop-color="#34FBA8" stop-opacity="0.38"/>
  </linearGradient>
  <linearGradient id="{uid}-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.36"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0"/>
  </linearGradient>
</defs>"""


def neon_path(d: str, uid: str, w: float = 2.4, grad: str = "neon") -> str:
    g = f"url(#{uid}-{grad})"
    return "\n  ".join([
        f'<path d="{d}" fill="none" stroke="{g}" stroke-width="{w * 3.6:.2f}" stroke-opacity="0.14" stroke-linecap="round" stroke-linejoin="round"/>',
        f'<path d="{d}" fill="none" stroke="{g}" stroke-width="{w * 2.0:.2f}" stroke-opacity="0.32" stroke-linecap="round" stroke-linejoin="round"/>',
        f'<path d="{d}" fill="none" stroke="{g}" stroke-width="{w:.2f}" stroke-opacity="0.98" stroke-linecap="round" stroke-linejoin="round"/>',
        f'<path d="{d}" fill="none" stroke="#E4FFFF" stroke-width="{max(0.75, w * 0.34):.2f}" stroke-opacity="0.72" stroke-linecap="round" stroke-linejoin="round"/>',
    ])


def neon_monogram(text: str, uid: str, cy: int = 74, size: int = 32) -> str:
    safe = saxutils.escape(text)
    g = f"url(#{uid}-neon-h)"
    common = (
        f'x="64" y="{cy}" text-anchor="middle" '
        f'font-family="DejaVu Sans, Noto Sans, Liberation Sans, sans-serif" '
        f'font-size="{size}" font-weight="800" letter-spacing="1"'
    )
    return "\n  ".join([
        f'<text {common} fill="none" stroke="{g}" stroke-width="6.5" stroke-opacity="0.18" stroke-linejoin="round">{safe}</text>',
        f'<text {common} fill="none" stroke="{g}" stroke-width="3.0" stroke-opacity="0.45" stroke-linejoin="round">{safe}</text>',
        f'<text {common} fill="{g}" fill-opacity="0.98">{safe}</text>',
        f'<text {common} fill="#ECFFFF" fill-opacity="0.48">{safe}</text>',
    ])


def derive_monogram(app_name: str, icon_name: str) -> str:
    clean = re.sub(r"\([^)]*\)", "", app_name or "").strip()
    if not clean:
        clean = icon_name.split(".")[-1].replace("-", " ").replace("_", " ")
    words = [w for w in re.split(r"[^A-Za-z0-9]+", clean) if w]
    if not words:
        return "GP"
    if len(words) == 1:
        w = words[0]
        # Prefer CamelCase capitals if present (e.g. LibreOffice -> LO, ProtonUp -> PU)
        caps = [c for c in w[1:] if c.isupper()]
        if caps:
            return (w[0].upper() + caps[0])[:2]
        return w[:2].upper()
    return (words[0][0] + words[1][0]).upper()


def classify_category(categories: str, name: str, icon: str, comment: str) -> str:
    blob = f"{categories} {name} {icon} {comment}".lower()
    if any(k in blob for k in ("game", "emulator", "arcade", "strategy", "shooter", "rpg", "steam")):
        return "game"
    if any(k in blob for k in ("audiovideo", "music", "audio", "sound", "midi", "mixer", "podcast", "radio")):
        return "audio"
    if any(k in blob for k in ("video", "movie", "cinema", "tv", "stream", "player", "screenrecord")):
        return "video"
    if any(k in blob for k in ("graphics", "photo", "image", "draw", "paint", "3d", "vector", "design", "color")):
        return "graphics"
    if any(k in blob for k in ("development", "ide", "programming", "debugger", "compiler", "git", "code", "terminal", "shell", "database")):
        return "dev"
    if any(k in blob for k in ("chat", "instantmessaging", "irc", "matrix", "mail", "email", "message", "social", "voip")):
        return "chat"
    if any(k in blob for k in ("security", "vpn", "firewall", "password", "encrypt", "auth", "privacy", "vault", "shield")):
        return "security"
    if any(k in blob for k in ("network", "webbrowser", "internet", "browser", "remote", "transfer", "sync", "cloud", "ftp", "ssh")):
        return "network"
    if any(k in blob for k in ("office", "wordprocessor", "spreadsheet", "presentation", "document", "pdf", "texteditor", "notes", "calendar", "finance")):
        return "office"
    if any(k in blob for k in ("hardware", "disk", "drive", "usb", "gpu", "cpu", "sensor", "fan", "rgb", "printer", "scanner", "device")):
        return "hardware"
    if any(k in blob for k in ("windows", "wine", "proton", "virtual", "vm", "box", "emulator")):
        return "windows"
    if any(k in blob for k in ("science", "math", "education", "chemistry", "physics", "astronomy", "geography")):
        return "science"
    if any(k in blob for k in ("system", "settings", "preferences", "monitor", "package", "admin", "tweaks", "config")):
        return "system"
    return "utility"


def generate_prism_svg(icon_name: str, app_name: str, category: str) -> str:
    uid = "gp" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    mono = derive_monogram(app_name, icon_name)

    if category == "game":
        # Sculpted frosted translucent diamond crest with glowing game wings (zero background)
        shape = "M 64 10 L 114 44 L 98 106 L 64 118 L 30 106 L 14 44 Z"
        sheen = "M 64 14 L 108 44 L 64 58 L 20 44 Z"
        accent = neon_path("M 42 36 L 64 24 L 86 36", uid, 1.9, "neon-h")
        text_y, text_sz = 82, 31
    elif category == "audio":
        # Sculpted frosted acoustic crystal disc + soundwave arcs
        shape = "M 64 12 C 93 12 116 35 116 64 C 116 93 93 116 64 116 C 35 116 12 93 12 64 C 12 35 35 12 64 12 Z"
        sheen = "M 22 44 C 34 18 94 18 106 44 C 82 36 46 38 22 48 Z"
        accent = neon_path("M 36 36 C 52 26 76 26 92 36 M 40 94 C 54 102 74 102 88 94", uid, 1.9, "neon-h")
        text_y, text_sz = 76, 30
    elif category == "video":
        # Sculpted frosted cinema bevelled octagon
        shape = "M 36 16 L 92 16 L 114 38 L 114 90 L 92 112 L 36 112 L 14 90 L 14 38 Z"
        sheen = "M 38 20 L 90 20 L 108 38 L 108 54 C 78 46 48 48 20 56 L 20 38 Z"
        accent = neon_path("M 26 42 L 26 86 M 102 42 L 102 86", uid, 2.0)
        text_y, text_sz = 76, 30
    elif category == "graphics":
        # Faceted translucent crystal gemstone
        shape = "M 64 10 L 108 34 L 114 78 L 64 118 L 14 78 L 20 34 Z"
        sheen = "M 64 14 L 104 36 L 64 56 L 24 36 Z"
        accent = neon_path("M 20 34 L 64 52 L 108 34", uid, 1.7, "neon-h")
        text_y, text_sz = 84, 30
    elif category == "dev":
        # Sculpted frosted code hexagon with glowing angle brackets
        shape = "M 64 12 L 112 38 L 112 90 L 64 116 L 16 90 L 16 38 Z"
        sheen = "M 64 16 L 108 40 L 108 56 C 80 48 48 50 20 58 L 20 40 Z"
        accent = neon_path("M 32 54 L 24 64 L 32 74 M 96 54 L 104 64 L 96 74", uid, 2.1, "neon-h")
        text_y, text_sz = 75, 29
    elif category == "chat":
        # Floating frosted speech bubble silhouette
        shape = "M 28 20 L 100 20 C 109 20 116 27 116 36 L 116 80 C 116 89 109 96 100 96 L 54 96 L 28 114 L 34 96 L 28 96 C 19 96 12 89 12 80 L 12 36 C 12 27 19 20 28 20 Z"
        sheen = "M 28 24 L 100 24 C 106 24 110 28 110 34 L 110 50 C 80 44 48 46 18 54 L 18 34 C 18 28 22 24 28 24 Z"
        accent = ""
        text_y, text_sz = 70, 30
    elif category == "security":
        # Sculpted frosted crystal shield
        shape = "M 64 10 L 110 28 L 104 72 C 100 94 84 109 64 118 C 44 109 28 94 24 72 L 18 28 Z"
        sheen = "M 64 14 L 104 30 L 100 54 C 76 46 52 48 28 56 L 24 30 Z"
        accent = neon_path("M 64 20 L 98 33", uid, 1.5, "neon-h")
        text_y, text_sz = 78, 30
    elif category == "network":
        # Sculpted frosted glass globe with orbital meridian arc
        shape = "M 64 14 C 92 14 114 36 114 64 C 114 92 92 114 64 114 C 36 114 14 92 14 64 C 14 36 36 14 64 14 Z"
        sheen = "M 22 46 C 34 20 94 20 106 46 C 82 38 46 40 22 50 Z"
        accent = neon_path("M 18 48 C 46 32 82 32 110 48 M 18 82 C 46 96 82 96 110 82", uid, 1.8, "neon-h")
        text_y, text_sz = 75, 29
    elif category == "office":
        # Floating frosted folded crystal page
        shape = "M 24 12 L 80 12 L 104 36 L 104 114 L 24 114 Z"
        sheen = "M 28 16 L 78 16 L 78 38 L 100 38 L 100 52 C 74 46 50 48 28 54 Z"
        accent = neon_path("M 80 12 L 80 36 L 104 36 M 38 96 L 90 96", uid, 2.0, "neon-h")
        text_y, text_sz = 78, 30
    elif category == "hardware":
        # Sculpted frosted hardware cooling module with glowing blue->mint fins
        shape = "M 20 22 L 108 22 C 113 22 116 26 116 31 L 116 97 C 116 102 113 106 108 106 L 20 106 C 15 106 12 102 12 97 L 12 31 C 12 26 15 22 20 22 Z"
        sheen = "M 16 26 L 112 26 L 112 48 C 82 42 46 44 16 52 Z"
        accent = neon_path("M 26 32 L 102 32 M 26 96 L 102 96", uid, 2.2, "neon-h")
        text_y, text_sz = 76, 30
    elif category == "windows":
        # Sculpted frosted chamfered portal crystal
        shape = "M 18 24 L 110 14 L 110 114 L 18 104 Z"
        sheen = "M 22 28 L 106 19 L 106 50 C 78 46 50 48 22 56 Z"
        accent = neon_path("M 64 21 L 64 38 M 64 90 L 64 107", uid, 1.9)
        text_y, text_sz = 76, 30
    elif category == "science":
        # Sculpted frosted orbital prism
        shape = "M 64 12 L 112 64 L 64 116 L 16 64 Z"
        sheen = "M 64 16 L 106 62 L 64 56 L 22 62 Z"
        accent = neon_path("M 22 44 C 46 28 82 28 106 44", uid, 1.8, "neon-h")
        text_y, text_sz = 76, 28
    elif category == "system":
        # Sculpted frosted precision chamfered octagon-gear slab
        shape = "M 42 14 L 86 14 L 114 42 L 114 86 L 86 114 L 42 114 L 14 86 L 14 42 Z"
        sheen = "M 44 18 L 84 18 L 108 42 L 108 54 C 80 46 48 48 20 56 L 20 42 Z"
        accent = neon_path("M 48 26 L 80 26 M 48 102 L 80 102", uid, 2.0, "neon-h")
        text_y, text_sz = 76, 30
    else:
        # Utility: sleek frosted crystal hexagon
        shape = "M 38 14 L 90 14 L 116 64 L 90 114 L 38 114 L 12 64 Z"
        sheen = "M 40 18 L 88 18 L 110 60 C 82 48 46 50 18 60 Z"
        accent = neon_path("M 44 26 L 84 26", uid, 1.8, "neon-h")
        text_y, text_sz = 76, 30

    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
{neon_defs(uid)}
  <ellipse cx="64" cy="120" rx="34" ry="4.5" fill="#040B14" fill-opacity="0.32"/>
  <path d="{shape}" fill="url(#{uid}-glass)" stroke="url(#{uid}-bevel)" stroke-width="1.8"/>
  <path d="{sheen}" fill="url(#{uid}-sheen)"/>
  {neon_path(shape, uid, 2.3)}
  {accent}
  {neon_monogram(mono, uid, cy=text_y, size=text_sz)}
</svg>
"""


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
    if data.get("Type", "Application") != "Application":
        return None
    if data.get("NoDisplay", "").lower() == "true" or data.get("Hidden", "").lower() == "true":
        return None
    if not data.get("Icon"):
        return None
    return data


def collect_existing_icons(theme_dir: Path) -> Tuple[Set[str], Dict[str, Path]]:
    names: Set[str] = set()
    canonical_paths: Dict[str, Path] = {}
    search_dirs = [
        theme_dir / "preferences/32",
        theme_dir / "scalable/apps",
        theme_dir / "scalable/places",
        theme_dir / "scalable/devices",
        theme_dir / "scalable/mimetypes",
        theme_dir / "status/22",
        theme_dir / "actions/22",
        theme_dir / "scalable/status",
        theme_dir / "scalable/actions",
    ]
    for d in search_dirs:
        if not d.is_dir():
            continue
        for entry in d.iterdir():
            if entry.suffix.lower() != ".svg":
                continue
            stem = entry.stem
            names.add(stem)
            names.add(stem.lower())
            if not entry.is_symlink() and stem not in canonical_paths:
                canonical_paths[stem] = entry
    return names, canonical_paths


def generate_tray_svg(icon_name: str, app_title: str) -> str:
    """Generate a crisp 22px-tuned transparent frosted-glass + neon system tray SVG."""
    uid = "gt" + hashlib.md5(icon_name.encode("utf-8")).hexdigest()[:8]
    mono = derive_monogram(app_title, icon_name)
    safe = saxutils.escape(mono)
    shape = "M 7 2.5 L 17 2.5 L 21.5 12 L 17 21.5 L 7 21.5 L 2.5 12 Z"
    return f"""<?xml version="1.0" encoding="UTF-8"?>
{AUTO_MARKER}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22">
<defs>
  <linearGradient id="{uid}-n" x1="8%" y1="92%" x2="92%" y2="8%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="{uid}-g" x1="12%" y1="8%" x2="88%" y2="92%">
    <stop offset="0%" stop-color="#CBEBFF" stop-opacity="0.48"/>
    <stop offset="55%" stop-color="#3C6384" stop-opacity="0.44"/>
    <stop offset="100%" stop-color="#112233" stop-opacity="0.70"/>
  </linearGradient>
</defs>
  <path d="{shape}" fill="url(#{uid}-g)"/>
  <path d="{shape}" fill="none" stroke="url(#{uid}-n)" stroke-width="3.4" stroke-opacity="0.18" stroke-linejoin="round"/>
  <path d="{shape}" fill="none" stroke="url(#{uid}-n)" stroke-width="1.45" stroke-opacity="0.98" stroke-linejoin="round"/>
  <path d="{shape}" fill="none" stroke="#E8FFFF" stroke-width="0.48" stroke-opacity="0.82" stroke-linejoin="round"/>
  <text x="12" y="15.2" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="8.2" font-weight="800" fill="url(#{uid}-n)">{safe}</text>
  <text x="12" y="15.2" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="8.2" font-weight="800" fill="#ECFFFF" fill-opacity="0.45">{safe}</text>
</svg>
"""


def discover_live_tray_icons() -> List[Tuple[str, str]]:
    """Query KDE Plasma 6 StatusNotifierWatcher over session D-Bus for active tray icon names."""
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return []
    try:
        res = subprocess.run(
            [
                qdbus,
                "org.kde.StatusNotifierWatcher",
                "/StatusNotifierWatcher",
                "org.freedesktop.DBus.Properties.Get",
                "org.kde.StatusNotifierWatcher",
                "RegisteredStatusNotifierItems",
            ],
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
                [
                    qdbus,
                    service,
                    obj_path,
                    "org.freedesktop.DBus.Properties.Get",
                    "org.kde.StatusNotifierItem",
                    "IconName",
                ],
                capture_output=True,
                text=True,
                timeout=1.5,
                check=False,
            )
            title_res = subprocess.run(
                [
                    qdbus,
                    service,
                    obj_path,
                    "org.freedesktop.DBus.Properties.Get",
                    "org.kde.StatusNotifierItem",
                    "Title",
                ],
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
        icon_name = re.sub(r"\.(svg|png|xpm|ico)$", "", icon_name, flags=re.I)
        if icon_name and icon_name not in seen:
            seen.add(icon_name)
            found.append((title, icon_name))
    return found


def is_auto_generated(svg_path: Path) -> bool:
    if svg_path.is_symlink() or not svg_path.is_file():
        return False
    try:
        head = svg_path.read_text(encoding="utf-8", errors="ignore")[:256]
        return AUTO_MARKER in head
    except OSError:
        return False


def find_theme_dir(override: Optional[str]) -> Path:
    if override:
        return Path(override).expanduser().resolve()
    xdg = Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local/share"))
    user_dir = xdg / "icons/Goshawk-Prism"
    if user_dir.is_dir():
        return user_dir
    sys_dir = Path("/usr/share/icons/Goshawk-Prism")
    if sys_dir.is_dir():
        # Copy system theme into user dir if not writable so we never need sudo
        if os.access(sys_dir, os.W_OK):
            return sys_dir
        user_dir.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(sys_dir, user_dir, symlinks=True, dirs_exist_ok=True)
        return user_dir
    raise SystemExit(
        "Goshawk-Prism icon theme not found in ~/.local/share/icons or /usr/share/icons.\n"
        "Run install-goshawk-prism-icons.sh first."
    )


def match_handcrafted(icon_key: str, app_name: str, canonical: Dict[str, Path]) -> Optional[str]:
    probe = f"{icon_key} {app_name}".lower()
    for pattern, target in EXACT_HANDCRAFTED_RULES:
        if target in canonical and re.search(pattern, probe):
            return target
    return None


def refresh_caches(theme_dir: Path) -> None:
    cache_dir = Path.home() / ".cache"
    for pattern in ("icon-cache.kcache", "plasma_theme_*.kcache"):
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
            ["kbuildsycoca6", "--noincremental"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Scan installed apps & active system tray items and generate missing Goshawk Prism transparent icons."
    )
    parser.add_argument("--list-missing", action="store_true", help="Report missing icons without writing files")
    parser.add_argument("--force", action="store_true", help="Regenerate previously auto-generated Prism icons")
    parser.add_argument("--theme-dir", default=None, help="Path to Goshawk-Prism icon theme directory")
    parser.add_argument("--quiet", action="store_true", help="Compact summary output")
    args = parser.parse_args()

    theme_dir = find_theme_dir(args.theme_dir)
    apps_dir = theme_dir / "scalable/apps"
    tray_dir = theme_dir / "status/22"
    tray_scalable_dir = theme_dir / "scalable/status"
    apps_dir.mkdir(parents=True, exist_ok=True)
    tray_dir.mkdir(parents=True, exist_ok=True)
    tray_scalable_dir.mkdir(parents=True, exist_ok=True)

    existing_names, canonical_paths = collect_existing_icons(theme_dir)

    seen_icons: Dict[str, Dict[str, str]] = {}
    absolute_icons: List[Tuple[str, str]] = []
    scanned_apps = 0

    for d in DESKTOP_SEARCH_DIRS:
        if not d.is_dir():
            continue
        for desktop_file in sorted(d.glob("*.desktop")):
            info = parse_desktop_file(desktop_file)
            if not info:
                continue
            scanned_apps += 1
            raw_icon = info["Icon"].strip()
            app_name = info.get("Name", desktop_file.stem)
            if "/" in raw_icon:
                # Track basename in case Plasma resolves themed fallback, and report absolute path
                stem = Path(raw_icon).stem
                absolute_icons.append((app_name, raw_icon))
                icon_key = stem
            else:
                icon_key = re.sub(r"\.(svg|png|xpm|ico)$", "", raw_icon, flags=re.I)

            if not icon_key or icon_key in seen_icons:
                continue
            seen_icons[icon_key] = {
                "name": app_name,
                "categories": info.get("Categories", ""),
                "keywords": info.get("Keywords", ""),
                "comment": info.get("Comment", ""),
            }

    already_covered = 0
    matched_symlinks: List[Tuple[str, str, str]] = []
    generated_custom: List[Tuple[str, str, str]] = []
    generated_tray: List[Tuple[str, str]] = []

    for icon_key, meta in sorted(seen_icons.items(), key=lambda kv: kv[1]["name"].lower()):
        out_path = apps_dir / f"{icon_key}.svg"
        has_icon = icon_key in existing_names or icon_key.lower() in existing_names
        if has_icon and not (args.force and is_auto_generated(out_path)):
            already_covered += 1
            continue

        handcrafted = match_handcrafted(icon_key, meta["name"], canonical_paths)
        if handcrafted:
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

        cat = classify_category(
            meta["categories"], meta["name"], icon_key, f"{meta['keywords']} {meta['comment']}"
        )
        generated_custom.append((meta["name"], icon_key, cat))
        if not args.list_missing:
            svg = generate_prism_svg(icon_key, meta["name"], cat)
            out_path.write_text(svg, encoding="utf-8")

    # Also scan live running Plasma 6 System Tray apps (StatusNotifierItem)
    for tray_title, tray_icon in discover_live_tray_icons():
        tray_path = tray_dir / f"{tray_icon}.svg"
        has_tray = tray_icon in existing_names or tray_icon.lower() in existing_names
        if has_tray and not (args.force and is_auto_generated(tray_path)):
            continue
        generated_tray.append((tray_title, tray_icon))
        if not args.list_missing:
            svg = generate_tray_svg(tray_icon, tray_title)
            tray_path.write_text(svg, encoding="utf-8")
            (tray_scalable_dir / f"{tray_icon}.svg").write_text(svg, encoding="utf-8")

    if not args.list_missing and (matched_symlinks or generated_custom or generated_tray):
        refresh_caches(theme_dir)

    print(f"Goshawk Prism System Scan ({theme_dir})")
    print(f"  Apps scanned:             {scanned_apps} ({len(seen_icons)} unique icon names)")
    print(f"  Already had Prism icons:  {already_covered}")
    if args.list_missing:
        print(f"  Missing (matched style):  {len(matched_symlinks)}")
        print(f"  Missing (custom Prism):   {len(generated_custom)}")
        if generated_tray:
            print(f"  Missing system tray:      {len(generated_tray)}")
    else:
        print(f"  Linked to handcrafted:    {len(matched_symlinks)}")
        print(f"  Generated custom Prism:   {len(generated_custom)}")
        if generated_tray:
            print(f"  Generated system tray:    {len(generated_tray)}")

    if not args.quiet:
        if matched_symlinks:
            print("\nLinked to handcrafted Prism icons:")
            for app_name, key, target in matched_symlinks:
                print(f"  + {app_name} ({key}) -> {target}.svg")
        if generated_custom:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} transparent frosted-glass Prism icons:")
            for app_name, key, cat in generated_custom:
                print(f"  + {app_name} ({key}.svg) [{cat}]")
        if generated_tray:
            verb = "Would generate" if args.list_missing else "Generated"
            print(f"\n{verb} 22px system tray Prism icons:")
            for title, key in generated_tray:
                print(f"  + {title} ({key}.svg) [tray]")

    if absolute_icons and not args.quiet:
        print(
            f"\nNote: {len(absolute_icons)} app(s) hardcode an absolute icon path in their .desktop file "
            "(matching basenames were still added to Goshawk-Prism)."
        )

    if not args.list_missing and (matched_symlinks or generated_custom or generated_tray):
        print("\nIcon cache refreshed! Log out/in or run 'kquitapp6 plasmashell && kstart plasmashell' if any tray icon still shows a cached pixmap.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
