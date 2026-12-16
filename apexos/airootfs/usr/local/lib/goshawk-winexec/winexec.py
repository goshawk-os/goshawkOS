#!/usr/bin/env python3
"""
Goshawk Seamless Windows App Engine (goshawk-winexec)

Runs Windows .exe and .msi installers silently inside a pre-warmed Wine/Proton
compatibility layer with zero Wine/Bottles UI, zero Mono/Gecko dialogs, automatic
missing-runtime detection (.NET 4.8, Visual C++ 2022, GDI+, DirectX, WebView2),
1080p HiDPI scaling, Goshawk Dark/Light theme sync, Linux file passing (%F),
optional isolated 64-bit/32-bit sandboxes, real uninstallation, and automatic
"All Apps" + KDE KWin dock icon integration.
"""

from __future__ import annotations

import argparse
import configparser
import ctypes
import fcntl
import glob
import hashlib
import json
import os
import re
import shlex
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple


# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------

XDG_DATA_HOME = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local" / "share"))
XDG_CONFIG_HOME = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
XDG_CACHE_HOME = Path(os.environ.get("XDG_CACHE_HOME") or (Path.home() / ".cache"))

BASE_DIR = XDG_DATA_HOME / "goshawk-winapps"
PREFIX_DIR = BASE_DIR / "prefix"
SANDBOXES_DIR = BASE_DIR / "sandboxes"
CACHE_DIR = XDG_CACHE_HOME / "goshawk-winapps"
DXVK_CACHE_DIR = CACHE_DIR / "dxvk"

LOCK_FILE = BASE_DIR / ".warmup.lock"
REGISTRY_FILE = BASE_DIR / "installed_apps.json"
SETTINGS_FILE = BASE_DIR / "settings.json"

APPS_DIR = XDG_DATA_HOME / "applications"
WINE_APPS_DIR = APPS_DIR / "wine"
ICONS_DIR = XDG_DATA_HOME / "icons" / "hicolor" / "256x256" / "apps"
KWIN_RULES_FILE = XDG_CONFIG_HOME / "kwinrulesrc"

WEBVIEW2_BOOTSTRAPPER_URL = "https://go.microsoft.com/fwlink/p/?LinkId=2124703"

# Shortcut titles to hide from All Apps so menus stay spotless
CLUTTER_PATTERNS = (
    "uninstall",
    "uninstaller",
    "remove ",
    "readme",
    "read me",
    "license",
    "licence",
    "changelog",
    "release notes",
    "what's new",
    "whats new",
    "website",
    "web site",
    "visit ",
    "homepage",
    "home page",
    "documentation",
    "manual",
    "help",
    "user guide",
    "getting started",
    "check for update",
    "updater",
    "bug report",
    "feedback",
    "register ",
    "buy ",
    "order ",
    "donate",
    "command prompt",
    "safe mode",
)

# Keyword -> XDG Category mapping so installed Windows apps land in the right category
CATEGORY_HINTS: List[Tuple[Tuple[str, ...], str]] = [
    (("photoshop", "gimp", "paint", "draw", "inkscape", "krita", "affinity", "blender", "cad", "photo", "image", "illustrator"), "Graphics;"),
    (("vlc", "mpv", "player", "music", "audio", "foobar", "winamp", "audacity", "video", "obs", "handbrake", "media", "spotify"), "AudioVideo;"),
    (("word", "excel", "powerpoint", "office", "writer", "calc", "pdf", "acrobat", "foxit", "libreoffice", "notion", "obsidian", "onenote"), "Office;"),
    (("code", "studio", "notepad", "sublime", "git", "python", "putty", "winscp", "terminal", "ide", "postman", "hex", "debug"), "Development;"),
    (("browser", "chrome", "firefox", "edge", "brave", "opera", "discord", "slack", "telegram", "zoom", "teams", "mail", "torrent", "ftp", "vpn"), "Network;"),
    (("game", "steam", "epic", "gog", "minecraft", "emulator", "retro", "mod", "launcher"), "Game;"),
]

# Known apps whose installers require Microsoft .NET Framework 4.8 (beyond Wine Mono)
KNOWN_DOTNET48_HINTS = (
    "musicbee",
    "paint.net",
    "paintdotnet",
    "sharex",
    "modorganizer",
    "vortex",
    "fiddler",
    "linqpad",
    "keepass",
    "dnspy",
    "heidisql",
    "mp3tag",
    "exact audio copy",
    "eac-",
)


# ---------------------------------------------------------------------------
# Engine Discovery (System Wine / Proton / GE-Proton / Bottles Runner)
# ---------------------------------------------------------------------------

def detect_runner() -> Dict[str, Any]:
    """
    Locate the best installed Windows compatibility runtime.
    Priority:
      1. System wine / wine64 (fastest desktop app launch, native winemenubuilder, lowest overhead)
      2. Proton / GE-Proton bundled wine64 binary (from Steam compatibilitytools or steamapps)
      3. Bottles Flatpak bundled runner
    """
    wine_bin = shutil.which("wine") or shutil.which("wine64")
    if wine_bin:
        wine_dir = str(Path(wine_bin).resolve().parent)
        wineserver = shutil.which("wineserver") or str(Path(wine_dir) / "wineserver")
        wineboot = shutil.which("wineboot") or str(Path(wine_dir) / "wineboot")
        winepath = shutil.which("winepath") or str(Path(wine_dir) / "winepath")
        return {
            "kind": "wine",
            "wine": wine_bin,
            "wineserver": wineserver if os.path.exists(wineserver) else "",
            "wineboot": wineboot if os.path.exists(wineboot) else "",
            "winepath": winepath if os.path.exists(winepath) else "",
            "extra_path": wine_dir,
        }

    proton_roots = [
        Path.home() / ".steam" / "root" / "compatibilitytools.d",
        Path.home() / ".local" / "share" / "Steam" / "compatibilitytools.d",
        Path("/usr/share/steam/compatibilitytools.d"),
        Path.home() / ".local" / "share" / "Steam" / "steamapps" / "common",
        Path.home() / ".steam" / "steam" / "steamapps" / "common",
    ]
    proton_candidates: List[Path] = []
    for root in proton_roots:
        if not root.is_dir():
            continue
        for sub in sorted(root.iterdir(), reverse=True):
            for rel in ("files/bin/wine64", "files/bin/wine", "dist/bin/wine64", "dist/bin/wine"):
                cand = sub / rel
                if cand.is_file() and os.access(cand, os.X_OK):
                    proton_candidates.append(cand)
                    break

    if proton_candidates:
        wine_p = proton_candidates[0]
        bin_dir = wine_p.parent
        return {
            "kind": "proton",
            "wine": str(wine_p),
            "wineserver": str(bin_dir / "wineserver") if (bin_dir / "wineserver").is_file() else "",
            "wineboot": str(bin_dir / "wineboot") if (bin_dir / "wineboot").is_file() else "",
            "winepath": str(bin_dir / "winepath") if (bin_dir / "winepath").is_file() else "",
            "extra_path": str(bin_dir),
        }

    bottles_runners = Path.home() / ".var" / "app" / "com.usebottles.bottles" / "data" / "bottles" / "runners"
    if bottles_runners.is_dir():
        for sub in sorted(bottles_runners.iterdir(), reverse=True):
            for rel in ("bin/wine64", "bin/wine"):
                cand = sub / rel
                if cand.is_file() and os.access(cand, os.X_OK):
                    bin_dir = cand.parent
                    return {
                        "kind": "bottles-runner",
                        "wine": str(cand),
                        "wineserver": str(bin_dir / "wineserver") if (bin_dir / "wineserver").is_file() else "",
                        "wineboot": str(bin_dir / "wineboot") if (bin_dir / "wineboot").is_file() else "",
                        "winepath": str(bin_dir / "winepath") if (bin_dir / "winepath").is_file() else "",
                        "extra_path": str(bin_dir),
                    }

    return {"kind": "none", "wine": "", "wineserver": "", "wineboot": "", "winepath": "", "extra_path": ""}


def _has_real_dotnet4(prefix: Path = PREFIX_DIR) -> bool:
    for fw in ("Framework", "Framework64"):
        mscorlib = prefix / "drive_c" / "windows" / "Microsoft.NET" / fw / "v4.0.30319" / "mscorlib.dll"
        if mscorlib.is_file():
            try:
                # Microsoft's real mscorlib.dll is ~4-5 MB; Wine Mono stubs are tiny
                if mscorlib.stat().st_size > 1_000_000:
                    return True
            except OSError:
                pass
    return False


def _has_system_mono(prefix: Path = PREFIX_DIR) -> bool:
    if _has_real_dotnet4(prefix):
        return True
    for p in ("/usr/share/wine/mono", "/usr/local/share/wine/mono"):
        if os.path.isdir(p) and any(Path(p).iterdir()):
            return True
    return False


def _has_system_gecko() -> bool:
    for p in ("/usr/share/wine/gecko", "/usr/local/share/wine/gecko"):
        if os.path.isdir(p) and any(Path(p).iterdir()):
            return True
    return False


def _prefix_arch(prefix: Path, default_arch: str = "win64") -> str:
    marker = prefix / ".goshawk_prefix_meta.json"
    if marker.is_file():
        try:
            data = json.loads(marker.read_text(encoding="utf-8"))
            arch = str(data.get("arch") or "").strip().lower()
            if arch in ("win32", "win64"):
                return arch
        except Exception:
            pass
    if (prefix / "drive_c" / "Program Files (x86)").is_dir():
        return "win64"
    if (prefix / "drive_c").is_dir():
        return "win32"
    return default_arch if default_arch in ("win32", "win64") else "win64"


def build_wine_env(
    runner: Dict[str, Any],
    headless: bool = False,
    prefix: Path = PREFIX_DIR,
    arch: Optional[str] = None,
    allow_downloads: bool = False,
) -> Dict[str, str]:
    env = os.environ.copy()
    resolved_arch = arch if arch in ("win32", "win64") else _prefix_arch(prefix, "win64")
    env["WINEPREFIX"] = str(prefix)
    env["WINEARCH"] = resolved_arch
    env["WINEDEBUG"] = "-all"

    # Low-latency synchronization (NTSYNC on Goshawk/CachyOS kernel, with Fsync/Esync fallbacks)
    env.setdefault("WINEESYNC", "1")
    env.setdefault("WINEFSYNC", "1")
    if os.path.exists("/dev/ntsync"):
        env.setdefault("WINE_NTSYNC", "1")
        env.setdefault("PROTON_USE_NTSYNC", "1")

    # Keep DXVK shader caches neatly organized in ~/.cache/goshawk-winapps/dxvk
    try:
        DXVK_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        env.setdefault("DXVK_STATE_CACHE_PATH", str(DXVK_CACHE_DIR))
        env.setdefault("DXVK_LOG_LEVEL", "none")
    except OSError:
        pass

    # Suppress Mono/Gecko popup download dialogs completely when not preinstalled on system
    overrides: List[str] = []
    if not allow_downloads:
        if headless or not _has_system_mono(prefix):
            overrides.append("mscoree=d")
        if headless or not _has_system_gecko():
            overrides.append("mshtml=d")
    if headless:
        overrides.append("winemenubuilder.exe=d")
    if overrides:
        existing = env.get("WINEDLLOVERRIDES", "")
        joined = ";".join(overrides)
        env["WINEDLLOVERRIDES"] = f"{existing};{joined}" if existing else joined

    if runner.get("extra_path"):
        env["PATH"] = f"{runner['extra_path']}:{env.get('PATH', '')}"

    if headless:
        env.pop("DISPLAY", None)
        env.pop("WAYLAND_DISPLAY", None)
    return env


# ---------------------------------------------------------------------------
# Settings, 1080p HiDPI Scaling & Goshawk Dark/Light Theme Sync
# ---------------------------------------------------------------------------

def load_settings() -> Dict[str, Any]:
    if SETTINGS_FILE.is_file():
        try:
            data = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


def save_settings(data: Dict[str, Any]) -> None:
    BASE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = SETTINGS_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    os.replace(tmp, SETTINGS_FILE)


def _get_x11_display_size() -> Optional[Tuple[int, int]]:
    """Query the exact X11/XWayland screen size that Wine's winex11 driver sees."""
    if not os.environ.get("DISPLAY"):
        return None
    try:
        x11 = ctypes.CDLL("libX11.so.6")
        x11.XOpenDisplay.argtypes = [ctypes.c_char_p]
        x11.XOpenDisplay.restype = ctypes.c_void_p
        x11.XDefaultScreen.argtypes = [ctypes.c_void_p]
        x11.XDefaultScreen.restype = ctypes.c_int
        x11.XDisplayWidth.argtypes = [ctypes.c_void_p, ctypes.c_int]
        x11.XDisplayWidth.restype = ctypes.c_int
        x11.XDisplayHeight.argtypes = [ctypes.c_void_p, ctypes.c_int]
        x11.XDisplayHeight.restype = ctypes.c_int
        x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
        x11.XCloseDisplay.restype = ctypes.c_int

        dpy = x11.XOpenDisplay(None)
        if dpy:
            try:
                scr = x11.XDefaultScreen(dpy)
                w = int(x11.XDisplayWidth(dpy, scr))
                h = int(x11.XDisplayHeight(dpy, scr))
                if w >= 640 and h >= 480:
                    return (w, h)
            finally:
                x11.XCloseDisplay(dpy)
    except Exception:
        pass

    if shutil.which("xrandr"):
        try:
            out = subprocess.check_output(
                ["xrandr", "--current"],
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=3,
            )
            m = re.search(r"current\s+(\d+)\s*x\s*(\d+)", out)
            if m:
                return (int(m.group(1)), int(m.group(2)))
        except Exception:
            pass
    return None


def _get_primary_monitor_info() -> Tuple[Optional[int], Optional[float]]:
    """Read primary monitor physical height and KDE Plasma 6 scale factor."""
    if shutil.which("kscreen-doctor"):
        try:
            raw = subprocess.check_output(
                ["kscreen-doctor", "-o"],
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=4,
            )
            clean = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", raw)
            outputs = re.split(r"(?m)^Output:\s+", clean)[1:]
            best_h: Optional[int] = None
            best_scale: Optional[float] = None
            best_prio = 999
            for blk in outputs:
                if "disabled" in blk.lower() and "enabled" not in blk.lower():
                    continue
                m_mode = re.search(r"(\d{3,5})x(\d{3,5})@[0-9.]+\*", blk)
                if not m_mode:
                    continue
                h = int(m_mode.group(2))
                m_scale = re.search(r"Scale:\s*([0-9.]+)", blk)
                sc = float(m_scale.group(1)) if m_scale else 1.0
                m_prio = re.search(r"priority\s+(\d+)", blk)
                prio = int(m_prio.group(1)) if m_prio else 50
                if prio < best_prio or best_h is None:
                    best_prio = prio
                    best_h = h
                    best_scale = sc
            if best_h:
                return (best_h, best_scale)
        except Exception:
            pass

    kwin_out = XDG_CONFIG_HOME / "kwinoutputconfig.json"
    if kwin_out.is_file():
        try:
            data = json.loads(kwin_out.read_text(encoding="utf-8", errors="ignore"))
            if isinstance(data, list):
                best_h = None
                best_scale = None
                for section in data:
                    if isinstance(section, dict) and section.get("name") == "outputs":
                        for item in section.get("data", []):
                            if not isinstance(item, dict):
                                continue
                            mode = item.get("mode")
                            if isinstance(mode, dict) and mode.get("height"):
                                h = int(mode["height"])
                                sc = float(item.get("scale", 1.0))
                                if best_h is None or h > best_h:
                                    best_h = h
                                    best_scale = sc
                if best_h:
                    return (best_h, best_scale)
        except Exception:
            pass

    return (None, None)


def _snap_windows_dpi(raw_dpi: float) -> int:
    dpi = int(round(raw_dpi))
    for std in (96, 120, 128, 144, 168, 192, 216, 240):
        if abs(dpi - std) <= 4:
            dpi = std
            break
    return max(96, min(240, dpi))


def detect_desktop_dpi() -> int:
    """
    Compute the ideal Windows LogPixels DPI so Windows apps always open at comfortable
    1080p proportions (e.g. 192 DPI when X11 is 2160p, 128 DPI when X11 is 1440p, 96 DPI
    when X11 is 1080p) regardless of KDE Plasma's display or XWayland scaling mode.
    """
    settings = load_settings()
    custom_dpi = settings.get("custom_dpi")
    if isinstance(custom_dpi, int) and 96 <= custom_dpi <= 240:
        return custom_dpi

    mode = str(settings.get("resolution_mode") or "1080p").lower()
    x11_size = _get_x11_display_size()
    mon_h, mon_scale = _get_primary_monitor_info()

    if x11_size and x11_size[1] <= 1152:
        return 96

    effective_h: Optional[int] = None
    if x11_size:
        x11_h = x11_size[1]
        if mon_h and mon_h >= 720:
            effective_h = x11_h if x11_h < int(mon_h * 0.92) else mon_h
        else:
            effective_h = x11_h
    elif mon_h:
        effective_h = mon_h

    if mode == "native":
        scale = mon_scale if (mon_scale and 0.75 <= mon_scale <= 3.0) else 1.0
        return _snap_windows_dpi(96.0 * scale)

    if effective_h and effective_h > 1152:
        return _snap_windows_dpi(96.0 * (effective_h / 1080.0))

    scale = 1.0
    for var in ("QT_SCALE_FACTOR", "GDK_SCALE"):
        raw = os.environ.get(var, "").strip()
        try:
            val = float(raw)
            if 0.75 <= val <= 3.0:
                scale = max(scale, val)
        except ValueError:
            pass

    kdeglobals = XDG_CONFIG_HOME / "kdeglobals"
    if kdeglobals.is_file():
        try:
            text = kdeglobals.read_text(encoding="utf-8", errors="ignore")
            m = re.search(r"^\s*ScaleFactor\s*=\s*([0-9.]+)", text, re.MULTILINE)
            if m:
                val = float(m.group(1))
                if 0.75 <= val <= 3.0:
                    scale = max(scale, val)
        except OSError:
            pass

    return _snap_windows_dpi(96.0 * scale)


def detect_desktop_theme_mode() -> str:
    """Detect whether the active Goshawk OS / KDE Plasma desktop theme is 'dark' or 'light'."""
    settings = load_settings()
    override = str(settings.get("theme_mode") or "").strip().lower()
    if override in ("dark", "light"):
        return override

    kdeglobals = XDG_CONFIG_HOME / "kdeglobals"
    if kdeglobals.is_file():
        try:
            text = kdeglobals.read_text(encoding="utf-8", errors="ignore")
            for key in ("ColorScheme", "LookAndFeelPackage"):
                m = re.search(rf"^\s*{key}\s*=\s*(.+)$", text, re.MULTILINE)
                if m:
                    val = m.group(1).strip().lower()
                    if "light" in val or "dove" in val:
                        return "light"
                    if "dark" in val or "prism" in val or "obsidian" in val:
                        return "dark"
        except OSError:
            pass
    return "dark"


def _build_theme_registry_block(mode: str) -> str:
    """Return Windows Personalize + Control Panel\\Colors registry block matching Goshawk Dark or Light."""
    if mode == "light":
        return """[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize]
"AppsUseLightTheme"=dword:00000001
"SystemUsesLightTheme"=dword:00000001

[HKEY_CURRENT_USER\\Control Panel\\Colors]
"ActiveBorder"="212 216 224"
"ActiveTitle"="235 238 243"
"AppWorkSpace"="240 242 246"
"Background"="244 246 249"
"ButtonAlternateFace"="236 239 244"
"ButtonDkShadow"="160 168 180"
"ButtonFace"="236 239 244"
"ButtonHilight"="255 255 255"
"ButtonLight"="245 247 250"
"ButtonShadow"="195 202 212"
"ButtonText"="24 27 34"
"GradientActiveTitle"="235 238 243"
"GradientInactiveTitle"="242 244 248"
"GrayText"="128 136 148"
"Hilight"="14 132 233"
"HilightText"="255 255 255"
"HotTrackingColor"="14 132 233"
"InactiveBorder"="224 228 235"
"InactiveTitle"="242 244 248"
"InactiveTitleText"="96 104 118"
"InfoText"="24 27 34"
"InfoWindow"="255 255 255"
"Menu"="246 248 251"
"MenuBar"="242 244 248"
"MenuHilight"="14 132 233"
"MenuText"="24 27 34"
"Scrollbar"="226 230 236"
"TitleText"="24 27 34"
"Window"="255 255 255"
"WindowFrame"="208 214 222"
"WindowText"="24 27 34"
"""
    return """[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize]
"AppsUseLightTheme"=dword:00000000
"SystemUsesLightTheme"=dword:00000000

[HKEY_CURRENT_USER\\Control Panel\\Colors]
"ActiveBorder"="45 50 64"
"ActiveTitle"="24 27 36"
"AppWorkSpace"="22 25 33"
"Background"="18 20 28"
"ButtonAlternateFace"="38 42 54"
"ButtonDkShadow"="14 16 22"
"ButtonFace"="36 40 52"
"ButtonHilight"="62 68 86"
"ButtonLight"="48 53 68"
"ButtonShadow"="20 23 30"
"ButtonText"="234 240 248"
"GradientActiveTitle"="28 32 42"
"GradientInactiveTitle"="22 25 33"
"GrayText"="122 132 150"
"Hilight"="32 132 232"
"HilightText"="255 255 255"
"HotTrackingColor"="56 189 248"
"InactiveBorder"="34 38 48"
"InactiveTitle"="22 25 33"
"InactiveTitleText"="148 158 176"
"InfoText"="234 240 248"
"InfoWindow"="30 34 44"
"Menu"="30 34 44"
"MenuBar"="26 29 38"
"MenuHilight"="32 132 232"
"MenuText"="234 240 248"
"Scrollbar"="32 36 46"
"TitleText"="240 244 250"
"Window"="24 27 35"
"WindowFrame"="48 54 68"
"WindowText"="234 240 248"
"""


FONT_REPLACEMENTS_REG = """[HKEY_CURRENT_USER\\Software\\Wine\\Fonts\\Replacements]
"Segoe UI"="Noto Sans"
"Segoe UI Variable"="Noto Sans"
"Segoe UI Semibold"="Noto Sans"
"MS Shell Dlg"="Noto Sans"
"MS Shell Dlg 2"="Noto Sans"
"Tahoma"="Noto Sans"
"Verdana"="Noto Sans"
"Arial"="Liberation Sans"
"Helvetica"="Liberation Sans"
"Times New Roman"="Liberation Serif"
"Courier New"="Liberation Mono"
"Calibri"="Carlito"
"Cambria"="Caladea"
"Consolas"="JetBrains Mono"
"Lucida Console"="JetBrains Mono"
"""


def _apply_reg_text(runner: Dict[str, Any], env: Dict[str, str], reg_text: str) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".reg", delete=False, encoding="utf-8") as tf:
        tf.write(reg_text)
        reg_path = tf.name
    try:
        subprocess.run(
            [runner["wine"], "regedit", "/S", reg_path],
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=25,
            check=False,
        )
    finally:
        try:
            os.unlink(reg_path)
        except OSError:
            pass


def _restart_wineserver(runner: Dict[str, Any], env: Dict[str, str]) -> None:
    if runner.get("wineserver"):
        subprocess.run(
            [runner["wineserver"], "-k"],
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=10,
            check=False,
        )


def sync_display_and_theme(
    runner: Dict[str, Any],
    env: Optional[Dict[str, str]] = None,
    prefix: Path = PREFIX_DIR,
    force: bool = False,
    theme_override: Optional[str] = None,
) -> Tuple[int, str]:
    """
    Keep the Wine prefix's 1080p LogPixels DPI, optional virtual desktop, font metric
    substitutions, and Goshawk Dark/Light theme synced on every launch.
    Cached per prefix in .goshawk_visual_state.json for <2ms overhead when unchanged.
    """
    if not runner.get("wine") or not (prefix / "drive_c").is_dir():
        return (96, "dark")

    settings = load_settings()
    target_dpi = detect_desktop_dpi()
    target_theme = theme_override if theme_override in ("dark", "light") else detect_desktop_theme_mode()
    vdesk = str(settings.get("virtual_desktop") or "").strip()
    if vdesk and not re.fullmatch(r"\d{3,5}x\d{3,5}", vdesk):
        vdesk = ""

    state_file = prefix / ".goshawk_visual_state.json"
    desired_state = {"dpi": target_dpi, "theme": target_theme, "virtual_desktop": vdesk, "v": 2}
    if not force and state_file.is_file():
        try:
            prev = json.loads(state_file.read_text(encoding="utf-8"))
            if isinstance(prev, dict) and prev == desired_state:
                return (target_dpi, target_theme)
        except Exception:
            pass

    reg_env = env if env is not None else build_wine_env(runner, headless=True, prefix=prefix)
    if vdesk:
        explorer_reg = (
            "[HKEY_CURRENT_USER\\Software\\Wine\\Explorer]\n"
            '"Desktop"="Default"\n\n'
            "[HKEY_CURRENT_USER\\Software\\Wine\\Explorer\\Desktops]\n"
            f'"Default"="{vdesk}"\n'
        )
    else:
        explorer_reg = (
            "[HKEY_CURRENT_USER\\Software\\Wine\\Explorer]\n"
            '"Desktop"=-\n'
        )

    reg_content = f"""Windows Registry Editor Version 5.00

[HKEY_CURRENT_USER\\Control Panel\\Desktop]
"FontSmoothing"="2"
"FontSmoothingType"=dword:00000002
"FontSmoothingGamma"=dword:00000578
"FontSmoothingOrientation"=dword:00000001
"LogPixels"=dword:{target_dpi:08x}
"Win8DpiScaling"=dword:00000001
"DpiScalingVer"=dword:00001018

[HKEY_CURRENT_USER\\Control Panel\\Desktop\\WindowMetrics]
"AppliedDPI"=dword:{target_dpi:08x}

[HKEY_LOCAL_MACHINE\\System\\CurrentControlSet\\Hardware Profiles\\Current\\Software\\Fonts]
"LogPixels"=dword:{target_dpi:08x}

{_build_theme_registry_block(target_theme)}
{FONT_REPLACEMENTS_REG}
{explorer_reg}
"""
    _apply_reg_text(runner, reg_env, reg_content)
    # Restart wineserver so background explorer.exe picks up new DPI/colors cleanly
    _restart_wineserver(runner, reg_env)

    try:
        tmp_state = state_file.with_suffix(".json.tmp")
        tmp_state.write_text(json.dumps(desired_state), encoding="utf-8")
        os.replace(tmp_state, state_file)
    except OSError:
        pass

    return (target_dpi, target_theme)


def _deploy_system_dxvk_and_vkd3d(env: Dict[str, str], prefix: Path = PREFIX_DIR) -> None:
    """Silently wire system DXVK (D3D9/10/11) and VKD3D (D3D12) DLLs when available."""
    setup_dxvk = shutil.which("setup_dxvk")
    if setup_dxvk:
        try:
            subprocess.run(
                [setup_dxvk, "install", "--symlink"],
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=30,
                check=False,
            )
        except Exception:
            pass
    else:
        for dxvk_root in (Path("/usr/share/dxvk"), Path("/usr/lib/dxvk")):
            x64 = dxvk_root / "x64"
            x32 = dxvk_root / "x32"
            if x64.is_dir():
                sys32 = prefix / "drive_c" / "windows" / "system32"
                syswow = prefix / "drive_c" / "windows" / "syswow64"
                is_64 = syswow.is_dir()
                for dll in ("d3d9.dll", "d3d10core.dll", "d3d11.dll", "dxgi.dll"):
                    if is_64:
                        if (x64 / dll).is_file() and sys32.is_dir():
                            try:
                                shutil.copy2(x64 / dll, sys32 / dll)
                            except OSError:
                                pass
                        if (x32 / dll).is_file():
                            try:
                                shutil.copy2(x32 / dll, syswow / dll)
                            except OSError:
                                pass
                    elif (x32 / dll).is_file() and sys32.is_dir():
                        try:
                            shutil.copy2(x32 / dll, sys32 / dll)
                        except OSError:
                            pass
                break

    setup_vkd3d = shutil.which("setup_vkd3d_proton")
    if setup_vkd3d:
        try:
            subprocess.run(
                [setup_vkd3d, "install", "--symlink"],
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=30,
                check=False,
            )
        except Exception:
            pass


def ensure_prefix_ready(
    runner: Dict[str, Any],
    prefix: Path = PREFIX_DIR,
    arch: str = "win64",
    force: bool = False,
) -> bool:
    """
    Pre-warm a hidden Windows compatibility prefix completely silently (zero UI dialogs).
    """
    if not runner.get("wine"):
        return False

    BASE_DIR.mkdir(parents=True, exist_ok=True)
    prefix.parent.mkdir(parents=True, exist_ok=True)
    meta_file = prefix / ".goshawk_prefix_meta.json"
    if meta_file.is_file() and (prefix / "drive_c").is_dir() and not force:
        return True

    lock_path = prefix.parent / f".{prefix.name}.lock"
    with open(lock_path, "w", encoding="utf-8") as lf:
        fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
        try:
            if meta_file.is_file() and (prefix / "drive_c").is_dir() and not force:
                return True

            env = build_wine_env(runner, headless=True, prefix=prefix, arch=arch)
            wine_bin = runner["wine"]
            wineboot = runner.get("wineboot")

            init_cmd = [wineboot, "--init"] if wineboot else [wine_bin, "wineboot", "--init"]
            subprocess.run(
                init_cmd,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=90,
                check=False,
            )

            if runner.get("wineserver"):
                subprocess.run(
                    [runner["wineserver"], "-w"],
                    env=env,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=30,
                    check=False,
                )

            if not (prefix / "drive_c").is_dir():
                return False

            # Apply Windows 11 version identity + DLL overrides + DirectWrite/audio/graphics defaults
            base_reg = f"""Windows Registry Editor Version 5.00

[HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion]
"ProductName"="Microsoft Windows 11 Pro"
"CurrentBuild"="22631"
"CurrentBuildNumber"="22631"
"CSDVersion"=""

[HKEY_CURRENT_USER\\Software\\Wine\\DllOverrides]
"d3d9"="native,builtin"
"d3d10core"="native,builtin"
"d3d11"="native,builtin"
"d3d12"="native,builtin"
"d3d12core"="native,builtin"
"dxgi"="native,builtin"

[HKEY_CURRENT_USER\\Software\\Wine\\Direct3D]
"VideoPciDeviceID"=-
"renderer"="vulkan"
"""
            _apply_reg_text(runner, env, base_reg)
            _deploy_system_dxvk_and_vkd3d(env, prefix=prefix)

            # Silently install system Wine Mono & Gecko MSIs if installed by pacman (zero popup)
            msi_patterns = ["/usr/share/wine/mono/*.msi"]
            if arch == "win64":
                msi_patterns.append("/usr/share/wine/gecko/*x86_64*.msi")
            msi_patterns.append("/usr/share/wine/gecko/*x86.msi")
            for msi_glob in msi_patterns:
                for msi_path in sorted(glob.glob(msi_glob)):
                    subprocess.run(
                        [wine_bin, "msiexec", "/i", msi_path, "/qn"],
                        env=env,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=60,
                        check=False,
                    )

            dpi, theme = sync_display_and_theme(runner, env=env, prefix=prefix, force=True)

            if runner.get("wineserver"):
                subprocess.run(
                    [runner["wineserver"], "-w"],
                    env=env,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=20,
                    check=False,
                )

            meta_file.write_text(
                json.dumps(
                    {
                        "version": 2,
                        "runner": runner["kind"],
                        "arch": arch,
                        "dpi": dpi,
                        "theme": theme,
                        "ts": int(time.time()),
                    },
                    indent=2,
                ),
                encoding="utf-8",
            )
            return True
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


# ---------------------------------------------------------------------------
# PE Binary Scanner & Automatic Missing-Runtime Installer
# ---------------------------------------------------------------------------

def inspect_pe_requirements(file_path: Path) -> Dict[str, Any]:
    """
    Fast (<15ms) pure-Python inspection of a Windows .exe or .msi to detect architecture
    (32-bit vs 64-bit) and required Windows runtimes (.NET 4.8, VC++ 2022, GDI+, DirectX, WebView2).
    """
    result: Dict[str, Any] = {
        "arch": "unknown",
        "is_clr": False,
        "runtimes": [],
    }
    if not file_path.is_file():
        return result

    ext = file_path.suffix.lower()
    low_name = file_path.name.lower()
    needed: Set[str] = set()

    try:
        file_size = file_path.stat().st_size
        # Read header + up to 2.5 MB of body/trailer for fast string & PE table inspection
        with file_path.open("rb") as fh:
            head = fh.read(min(file_size, 2_500_000))
            tail = b""
            if file_size > 2_500_000:
                fh.seek(max(0, file_size - 512_000))
                tail = fh.read(512_000)
        blob = head + tail
    except OSError:
        return result

    # 1. Parse PE header if executable
    if ext == ".exe" and len(head) >= 0x100 and head[:2] == b"MZ":
        try:
            pe_off = struct.unpack_from("<I", head, 0x3C)[0]
            if pe_off + 24 < len(head) and head[pe_off : pe_off + 4] == b"PE\x00\x00":
                machine = struct.unpack_from("<H", head, pe_off + 4)[0]
                if machine == 0x014C:
                    result["arch"] = "win32"
                elif machine == 0x8664:
                    result["arch"] = "win64"

                opt_off = pe_off + 24
                opt_magic = struct.unpack_from("<H", head, opt_off)[0]
                # Data Directory #14 is the CLR (.NET) Runtime Header
                dd_off = opt_off + (96 if opt_magic == 0x10B else 112 if opt_magic == 0x20B else 0)
                if dd_off and dd_off + 15 * 8 <= len(head):
                    clr_rva, clr_size = struct.unpack_from("<II", head, dd_off + 14 * 8)
                    if clr_rva != 0 and clr_size > 0:
                        result["is_clr"] = True
        except Exception:
            pass

    blob_low = blob.lower()

    # 2. Detect Visual C++ 2015-2022 runtime dependencies
    if any(
        tok in blob_low
        for tok in (
            b"vcruntime140.dll",
            b"vcruntime140_1.dll",
            b"msvcp140.dll",
            b"concrt140.dll",
            b"mfc140u.dll",
            b"vcomp140.dll",
        )
    ):
        needed.add("vcrun2022")

    # 3. Detect GDI+ dependency
    if b"gdiplus.dll" in blob_low:
        needed.add("gdiplus")

    # 4. Detect DirectX shader compiler dependency
    if b"d3dcompiler_47.dll" in blob_low:
        needed.add("d3dcompiler_47")

    # 5. Detect Microsoft Edge WebView2 dependency
    if any(
        tok in blob_low
        for tok in (
            b"webview2loader.dll",
            b"microsoftedgewebview2",
            b"embeddedbrowserwebview",
        )
    ):
        needed.add("webview2")

    # 6. Detect Microsoft .NET Framework 4.8 requirement
    if any(hint in low_name for hint in KNOWN_DOTNET48_HINTS):
        needed.add("dotnet48")
        needed.add("gdiplus")
    elif result["is_clr"] and any(
        tok in blob_low
        for tok in (
            b"v4.0.30319",
            b".netframework,version=v4.",
            b"system.windows.forms",
            b"presentationframework",
            b"wpfgfx",
        )
    ):
        needed.add("dotnet48")
        needed.add("gdiplus")
    elif ext in (".exe", ".msi") and any(
        tok in blob_low
        for tok in (
            b"netframework48",
            b"ndp48-",
            b"dot net framework 4.8",
            b".net framework 4.8",
            b".net framework 4.7",
        )
    ):
        needed.add("dotnet48")
        needed.add("gdiplus")

    order = ("vcrun2022", "gdiplus", "d3dcompiler_47", "dotnet48", "webview2")
    result["runtimes"] = [r for r in order if r in needed]
    return result


def _is_runtime_installed(prefix: Path, runtime_id: str) -> bool:
    sys32 = prefix / "drive_c" / "windows" / "system32"
    syswow = prefix / "drive_c" / "windows" / "syswow64"
    marker_file = prefix / ".goshawk_runtimes.json"
    recorded: Dict[str, Any] = {}
    if marker_file.is_file():
        try:
            recorded = json.loads(marker_file.read_text(encoding="utf-8"))
        except Exception:
            recorded = {}

    if recorded.get(runtime_id) in ("installed", "attempted"):
        return True

    if runtime_id == "dotnet48":
        return _has_real_dotnet4(prefix)
    if runtime_id == "vcrun2022":
        return (sys32 / "vcruntime140.dll").is_file() or (syswow / "vcruntime140.dll").is_file()
    if runtime_id == "gdiplus":
        gp = sys32 / "gdiplus.dll"
        try:
            return gp.is_file() and gp.stat().st_size > 1_000_000
        except OSError:
            return False
    if runtime_id == "d3dcompiler_47":
        return (sys32 / "d3dcompiler_47.dll").is_file() or (syswow / "d3dcompiler_47.dll").is_file()
    if runtime_id == "webview2":
        for pf in ("Program Files (x86)", "Program Files"):
            wv = prefix / "drive_c" / pf / "Microsoft" / "EdgeWebView" / "Application"
            if wv.is_dir() and any(wv.iterdir()):
                return True
        return False
    return False


def _record_runtime_state(prefix: Path, runtime_id: str, status: str) -> None:
    marker_file = prefix / ".goshawk_runtimes.json"
    data: Dict[str, Any] = {}
    if marker_file.is_file():
        try:
            parsed = json.loads(marker_file.read_text(encoding="utf-8"))
            if isinstance(parsed, dict):
                data = parsed
        except Exception:
            pass
    data[runtime_id] = status
    try:
        tmp = marker_file.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        os.replace(tmp, marker_file)
    except OSError:
        pass


class _ProgressPopup:
    """Clean native KDE progress dialog (via kdialog D-Bus) with notify-send fallback."""

    def __init__(self, title: str, message: str) -> None:
        self.title = title
        self.message = message
        self._dbus_ref: Optional[str] = None
        self._qdbus = shutil.which("qdbus6") or shutil.which("qdbus")

    def open(self) -> None:
        if os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY"):
            kdialog = shutil.which("kdialog")
            if kdialog and self._qdbus:
                try:
                    out = subprocess.check_output(
                        [kdialog, "--title", self.title, "--progressbar", self.message, "0"],
                        stderr=subprocess.DEVNULL,
                        text=True,
                        timeout=5,
                    ).strip()
                    if out:
                        self._dbus_ref = out
                        return
                except Exception:
                    pass
        notify_user(self.title, self.message)

    def update(self, message: str) -> None:
        if self._dbus_ref and self._qdbus:
            parts = self._dbus_ref.split()
            if len(parts) == 2:
                try:
                    subprocess.run(
                        [self._qdbus, parts[0], parts[1], "setLabelText", message],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=3,
                        check=False,
                    )
                except Exception:
                    pass

    def close(self) -> None:
        if self._dbus_ref and self._qdbus:
            parts = self._dbus_ref.split()
            if len(parts) == 2:
                try:
                    subprocess.run(
                        [self._qdbus, parts[0], parts[1], "close"],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=3,
                        check=False,
                    )
                except Exception:
                    pass
            self._dbus_ref = None


def install_webview2_runtime(runner: Dict[str, Any], prefix: Path = PREFIX_DIR) -> bool:
    """Download and silently install Microsoft Edge WebView2 Evergreen Runtime into prefix."""
    curl = shutil.which("curl")
    if not curl or not runner.get("wine"):
        return False

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    setup_exe = CACHE_DIR / "MicrosoftEdgeWebview2Setup.exe"
    if not setup_exe.is_file() or setup_exe.stat().st_size < 100_000:
        proc = subprocess.run(
            [curl, "-fsSL", "--max-time", "45", "-o", str(setup_exe), WEBVIEW2_BOOTSTRAPPER_URL],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if proc.returncode != 0 or not setup_exe.is_file():
            return False

    env = build_wine_env(runner, headless=False, prefix=prefix, allow_downloads=True)
    proc = subprocess.run(
        [runner["wine"], str(setup_exe), "/silent", "/install"],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=240,
        check=False,
    )
    ok = proc.returncode == 0 or _is_runtime_installed(prefix, "webview2")
    _record_runtime_state(prefix, "webview2", "installed" if ok else "attempted")
    return ok


def install_runtime_components(
    runner: Dict[str, Any],
    components: List[str],
    prefix: Path = PREFIX_DIR,
    show_ui: bool = True,
) -> bool:
    """Install one or more Windows runtime components (vcrun2022, gdiplus, d3dcompiler_47, corefonts, dotnet48, webview2)."""
    if not components:
        return True

    labels = {
        "vcrun2022": "Visual C++ 2015–2022",
        "gdiplus": "Windows GDI+",
        "d3dcompiler_47": "DirectX Shader Compiler",
        "corefonts": "Windows Core Fonts",
        "xmllite": "Windows XML Lite",
        "dotnet48": ".NET Framework 4.8",
        "webview2": "Microsoft Edge WebView2",
    }
    pretty = ", ".join(labels.get(c, c) for c in components)
    popup = _ProgressPopup(
        "Goshawk Windows Compatibility",
        f"Installing required Windows components ({pretty})...\nThis only happens once and your app will open automatically.",
    )
    if show_ui:
        popup.open()

    all_ok = True
    try:
        wt_verbs = [c for c in components if c != "webview2"]
        if wt_verbs:
            winetricks = shutil.which("winetricks")
            if winetricks:
                env = build_wine_env(runner, headless=False, prefix=prefix, allow_downloads=True)
                env.pop("WINEDLLOVERRIDES", None)
                for verb in wt_verbs:
                    if show_ui:
                        popup.update(f"Installing {labels.get(verb, verb)} (one-time setup)...")
                    timeout_sec = 420 if verb == "dotnet48" else 180
                    try:
                        proc = subprocess.run(
                            [winetricks, "-q", verb],
                            env=env,
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,
                            timeout=timeout_sec,
                            check=False,
                        )
                        if proc.returncode == 0:
                            _record_runtime_state(prefix, verb, "installed")
                        else:
                            _record_runtime_state(prefix, verb, "attempted")
                            all_ok = False
                    except Exception:
                        _record_runtime_state(prefix, verb, "attempted")
                        all_ok = False
            else:
                all_ok = False

        if "webview2" in components:
            if show_ui:
                popup.update("Installing Microsoft Edge WebView2 Runtime (one-time setup)...")
            if not install_webview2_runtime(runner, prefix=prefix):
                all_ok = False

        # Re-apply Windows 11 + DPI + Dark/Light theme after runtime installs (dotnet48 can reset winver/DPI)
        sync_display_and_theme(runner, prefix=prefix, force=True)
    finally:
        if show_ui:
            popup.close()

    return all_ok


def ensure_detected_runtimes(
    runner: Dict[str, Any],
    target_path: Path,
    prefix: Path = PREFIX_DIR,
) -> None:
    """Scan target .exe/.msi and silently install any missing required runtimes before launch."""
    settings = load_settings()
    if settings.get("auto_runtimes") is False:
        return
    if not shutil.which("winetricks"):
        return

    info = inspect_pe_requirements(target_path)
    missing = [r for r in info.get("runtimes", []) if not _is_runtime_installed(prefix, r)]
    if not missing:
        return

    # If dotnet48 is needed, include xmllite + corefonts so WinForms/WPF apps render crisply
    if "dotnet48" in missing:
        for extra in ("gdiplus", "xmllite", "corefonts"):
            if extra not in missing and not _is_runtime_installed(prefix, extra):
                missing.append(extra)

    install_runtime_components(runner, missing, prefix=prefix, show_ui=True)


# ---------------------------------------------------------------------------
# Pure-Python Windows .lnk (MS-SHLLINK) Parser
# ---------------------------------------------------------------------------

def _read_counted_string(data: bytes, offset: int, is_unicode: bool) -> Tuple[str, int]:
    if offset + 2 > len(data):
        return "", len(data)
    count = struct.unpack_from("<H", data, offset)[0]
    offset += 2
    byte_len = count * 2 if is_unicode else count
    end = min(len(data), offset + byte_len)
    raw = data[offset:end]
    text = raw.decode("utf-16-le", errors="ignore") if is_unicode else raw.decode("cp1252", errors="ignore")
    return text.rstrip("\x00"), end


def _read_cstr(data: bytes, offset: int) -> str:
    if offset < 0 or offset >= len(data):
        return ""
    end = data.find(b"\x00", offset)
    if end == -1:
        end = len(data)
    return data[offset:end].decode("cp1252", errors="ignore")


def _read_wstr(data: bytes, offset: int) -> str:
    if offset < 0 or offset + 2 > len(data):
        return ""
    pos = offset
    while pos + 1 < len(data):
        if data[pos] == 0 and data[pos + 1] == 0:
            break
        pos += 2
    return data[offset:pos].decode("utf-16-le", errors="ignore")


def parse_lnk(lnk_path: Path) -> Dict[str, str]:
    result = {"target_win": "", "arguments": "", "working_dir": "", "icon_location": "", "description": ""}
    try:
        data = lnk_path.read_bytes()
    except OSError:
        return result

    if len(data) < 76:
        return result
    header_size = struct.unpack_from("<I", data, 0)[0]
    if header_size != 0x4C:
        return result

    flags = struct.unpack_from("<I", data, 20)[0]
    has_idlist = bool(flags & 0x01)
    has_linkinfo = bool(flags & 0x02)
    has_name = bool(flags & 0x04)
    has_relpath = bool(flags & 0x08)
    has_workdir = bool(flags & 0x10)
    has_args = bool(flags & 0x20)
    has_icon = bool(flags & 0x40)
    is_unicode = bool(flags & 0x80)

    pos = 76

    if has_idlist:
        if pos + 2 > len(data):
            return result
        id_size = struct.unpack_from("<H", data, pos)[0]
        pos += 2 + id_size

    if has_linkinfo and pos + 4 <= len(data):
        li_start = pos
        li_size = struct.unpack_from("<I", data, li_start)[0]
        if li_size >= 28 and li_start + li_size <= len(data):
            li_hdr_size = struct.unpack_from("<I", data, li_start + 4)[0]
            li_flags = struct.unpack_from("<I", data, li_start + 8)[0]
            local_base_off = struct.unpack_from("<I", data, li_start + 16)[0]
            common_suffix_off = struct.unpack_from("<I", data, li_start + 24)[0]

            if li_flags & 0x01:
                base_path = ""
                suffix = ""
                if li_hdr_size >= 36 and li_start + 36 <= len(data):
                    uni_base_off = struct.unpack_from("<I", data, li_start + 28)[0]
                    uni_suffix_off = struct.unpack_from("<I", data, li_start + 32)[0]
                    if uni_base_off:
                        base_path = _read_wstr(data, li_start + uni_base_off)
                    if uni_suffix_off:
                        suffix = _read_wstr(data, li_start + uni_suffix_off)
                if not base_path and local_base_off:
                    base_path = _read_cstr(data, li_start + local_base_off)
                if not suffix and common_suffix_off:
                    suffix = _read_cstr(data, li_start + common_suffix_off)
                if base_path:
                    result["target_win"] = (base_path + suffix).strip()
        pos = li_start + max(li_size, 4)

    if has_name:
        result["description"], pos = _read_counted_string(data, pos, is_unicode)
    if has_relpath:
        rel_path, pos = _read_counted_string(data, pos, is_unicode)
        if not result["target_win"] and rel_path:
            result["target_win"] = rel_path
    if has_workdir:
        result["working_dir"], pos = _read_counted_string(data, pos, is_unicode)
    if has_args:
        result["arguments"], pos = _read_counted_string(data, pos, is_unicode)
    if has_icon:
        result["icon_location"], pos = _read_counted_string(data, pos, is_unicode)

    while pos + 8 <= len(data):
        blk_size = struct.unpack_from("<I", data, pos)[0]
        if blk_size < 4 or pos + blk_size > len(data):
            break
        blk_sig = struct.unpack_from("<I", data, pos + 4)[0]
        if blk_sig == 0xA0000001 and blk_size >= 788 and not result["target_win"]:
            uni_target = _read_wstr(data, pos + 268)
            ansi_target = _read_cstr(data, pos + 8)
            result["target_win"] = (uni_target or ansi_target).strip()
        elif blk_sig == 0xA0000007 and blk_size >= 788 and not result["icon_location"]:
            uni_ico = _read_wstr(data, pos + 268)
            ansi_ico = _read_cstr(data, pos + 8)
            result["icon_location"] = (uni_ico or ansi_ico).strip()
        pos += blk_size

    return result


def resolve_windows_path_in_prefix(win_path: str, prefix: Path = PREFIX_DIR) -> Optional[Path]:
    """Resolve a Windows path (C:\\..., %ProgramFiles%\\..., Z:\\...) case-insensitively inside prefix."""
    if not win_path:
        return None
    p = win_path.strip().strip('"')
    user_name = os.environ.get("USER") or Path.home().name
    env_map = {
        "%programfiles%": r"C:\Program Files",
        "%programfiles(x86)%": r"C:\Program Files (x86)",
        "%programdata%": r"C:\ProgramData",
        "%appdata%": rf"C:\users\{user_name}\AppData\Roaming",
        "%localappdata%": rf"C:\users\{user_name}\AppData\Local",
        "%userprofile%": rf"C:\users\{user_name}",
        "%windir%": r"C:\windows",
        "%systemroot%": r"C:\windows",
    }
    low = p.lower()
    for token, repl in env_map.items():
        if low.startswith(token):
            p = repl + p[len(token) :]
            break

    p_norm = p.replace("\\", "/")
    if len(p_norm) >= 2 and p_norm[1] == ":":
        drive = p_norm[0].lower()
        rest = p_norm[2:].lstrip("/")
        if drive == "z":
            root = Path("/")
        elif drive == "c":
            root = prefix / "drive_c"
        else:
            root = prefix / "dosdevices" / f"{drive}:"
    else:
        return None

    cur = root
    for part in [seg for seg in rest.split("/") if seg]:
        exact = cur / part
        if exact.exists():
            cur = exact
            continue
        matched = None
        try:
            pl = part.lower()
            for child in cur.iterdir():
                if child.name.lower() == pl:
                    matched = child
                    break
        except OSError:
            return None
        if matched is None:
            return None
        cur = matched
    return cur


# ---------------------------------------------------------------------------
# High-Resolution Icon Extraction (.exe / .ico -> 256px PNG)
# ---------------------------------------------------------------------------

def _extract_png_from_ico_bytes(ico_bytes: bytes) -> Optional[bytes]:
    if len(ico_bytes) < 6:
        return None
    reserved, img_type, count = struct.unpack_from("<HHH", ico_bytes, 0)
    if reserved != 0 or img_type != 1 or count == 0:
        return None

    best_png: Optional[bytes] = None
    best_area = -1
    for i in range(min(count, 32)):
        off = 6 + i * 16
        if off + 16 > len(ico_bytes):
            break
        w, h, _colors, _res, _planes, _bpp, size, img_off = struct.unpack_from("<BBBBHHII", ico_bytes, off)
        width = 256 if w == 0 else w
        height = 256 if h == 0 else h
        if img_off + size > len(ico_bytes):
            continue
        chunk = ico_bytes[img_off : img_off + size]
        if chunk.startswith(b"\x89PNG\r\n\x1a\n"):
            area = width * height
            if area > best_area:
                best_area = area
                best_png = chunk
    return best_png


def _convert_ico_with_tools(ico_path: Path, dest_png: Path) -> bool:
    if shutil.which("icotool"):
        with tempfile.TemporaryDirectory(prefix="goshawk-icotool-") as tmp:
            try:
                subprocess.run(
                    ["icotool", "-x", "-o", tmp, str(ico_path)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=10,
                    check=False,
                )
                pngs = list(Path(tmp).glob("*.png"))
                if pngs:
                    best = max(pngs, key=lambda p: p.stat().st_size)
                    shutil.copy2(best, dest_png)
                    return True
            except Exception:
                pass

    try:
        from PIL import Image  # type: ignore

        with Image.open(ico_path) as im:
            im.save(dest_png, format="PNG")
            return True
    except Exception:
        pass

    return False


def extract_icon_for_target(target_path: Path, slug: str, icon_hint: Optional[Path] = None) -> str:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    icon_name = f"goshawk-winapp-{slug}"
    dest_png = ICONS_DIR / f"{icon_name}.png"

    sources = [p for p in (icon_hint, target_path) if p and p.is_file()]
    for src in sources:
        ext = src.suffix.lower()
        if ext == ".png":
            try:
                shutil.copy2(src, dest_png)
                return icon_name
            except OSError:
                continue

        if ext == ".ico":
            try:
                png_data = _extract_png_from_ico_bytes(src.read_bytes())
                if png_data:
                    dest_png.write_bytes(png_data)
                    return icon_name
            except OSError:
                pass
            if _convert_ico_with_tools(src, dest_png):
                return icon_name

        if ext in (".exe", ".dll") and shutil.which("wrestool"):
            with tempfile.TemporaryDirectory(prefix="goshawk-ico-") as tmp:
                ico_out = Path(tmp) / "extracted.ico"
                try:
                    proc = subprocess.run(
                        ["wrestool", "-x", "-t", "14", str(src)],
                        stdout=subprocess.PIPE,
                        stderr=subprocess.DEVNULL,
                        timeout=10,
                        check=False,
                    )
                    if proc.returncode == 0 and proc.stdout:
                        png_data = _extract_png_from_ico_bytes(proc.stdout)
                        if png_data:
                            dest_png.write_bytes(png_data)
                            return icon_name
                        ico_out.write_bytes(proc.stdout)
                        if _convert_ico_with_tools(ico_out, dest_png):
                            return icon_name
                except Exception:
                    pass

    if dest_png.is_file():
        return icon_name
    return "application-x-ms-dos-executable"


# ---------------------------------------------------------------------------
# All Apps Desktop Shortcut Sync, KWin Rules & Clutter Cleanup
# ---------------------------------------------------------------------------

def slugify(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not s:
        s = "winapp"
    short_hash = hashlib.sha1(name.encode("utf-8")).hexdigest()[:6]
    return f"{s[:40]}-{short_hash}"


def is_clutter_shortcut(name: str, target_win: str) -> bool:
    low = name.lower().strip()
    tlow = target_win.lower().strip()
    if tlow.endswith((".chm", ".hlp", ".txt", ".html", ".htm", ".url", ".pdf")):
        return True
    if "unins" in Path(tlow.replace("\\", "/")).name:
        return True
    for pat in CLUTTER_PATTERNS:
        if pat in low:
            return True
    return False


def guess_categories(name: str) -> str:
    low = name.lower()
    for keywords, cats in CATEGORY_HINTS:
        if any(k in low for k in keywords):
            return f"{cats}Application;"
    return "Utility;Application;"


def escape_desktop_exec_arg(arg: str) -> str:
    escaped = (
        arg.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("$", "\\$")
        .replace("`", "\\`")
        .replace("%", "%%")
    )
    return f'"{escaped}"'


def all_active_prefixes() -> List[Path]:
    """Return the main shared prefix plus any isolated per-app sandbox prefixes."""
    prefixes: List[Path] = []
    if (PREFIX_DIR / "drive_c").is_dir():
        prefixes.append(PREFIX_DIR)
    if SANDBOXES_DIR.is_dir():
        for sub in sorted(SANDBOXES_DIR.iterdir()):
            if sub.is_dir() and (sub / "drive_c").is_dir():
                prefixes.append(sub)
    return prefixes


def find_prefix_start_menu_lnks(prefix: Path = PREFIX_DIR) -> List[Path]:
    drive_c = prefix / "drive_c"
    if not drive_c.is_dir():
        return []

    search_roots: List[Path] = [
        drive_c / "ProgramData" / "Microsoft" / "Windows" / "Start Menu" / "Programs",
    ]
    users_dir = drive_c / "users"
    if users_dir.is_dir():
        for udir in users_dir.iterdir():
            if udir.is_dir():
                sm = udir / "AppData" / "Roaming" / "Microsoft" / "Windows" / "Start Menu" / "Programs"
                if sm.is_dir():
                    search_roots.append(sm)
                sm_old = udir / "Start Menu" / "Programs"
                if sm_old.is_dir():
                    search_roots.append(sm_old)

    lnks: List[Path] = []
    seen: Set[Path] = set()
    for root in search_roots:
        if not root.is_dir():
            continue
        for p in root.rglob("*.lnk"):
            rp = p.resolve()
            if rp not in seen and rp.is_file():
                seen.add(rp)
                lnks.append(rp)
    return sorted(lnks)


def _read_existing_desktop_icon(desktop_file: Path) -> str:
    if not desktop_file.is_file():
        return ""
    try:
        for line in desktop_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("Icon="):
                val = line.split("=", 1)[1].strip()
                if val:
                    return val
    except OSError:
        pass
    return ""


def hide_raw_wine_duplicates() -> None:
    if not WINE_APPS_DIR.is_dir():
        return
    for df in WINE_APPS_DIR.rglob("*.desktop"):
        try:
            lines = df.read_text(encoding="utf-8", errors="ignore").splitlines()
            cleaned = [
                ln for ln in lines
                if not ln.startswith(("StartupWMClass=", "NoDisplay=", "Hidden="))
            ]
            if any(ln.strip() == "[Desktop Entry]" for ln in cleaned):
                cleaned.append("NoDisplay=true")
                cleaned.append("Hidden=true")
                df.write_text("\n".join(cleaned) + "\n", encoding="utf-8")
        except OSError:
            continue


def reconfigure_kwin() -> None:
    for cmd in (
        [
            "dbus-send",
            "--session",
            "--type=method_call",
            "--dest=org.kde.KWin",
            "/KWin",
            "org.kde.KWin.reconfigure",
        ],
        ["busctl", "--user", "call", "org.kde.KWin", "/KWin", "org.kde.KWin", "reconfigure"],
        ["qdbus6", "org.kde.KWin", "/KWin", "reconfigure"],
    ):
        if shutil.which(cmd[0]):
            try:
                subprocess.run(
                    cmd,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=5,
                    check=False,
                )
                return
            except Exception:
                continue


def sync_kwin_window_rules(reg: Dict[str, Any]) -> None:
    class _CaseConfigParser(configparser.RawConfigParser):
        def optionxform(self, optionstr: str) -> str:
            return optionstr

    desired: Dict[str, Dict[str, str]] = {}
    for slug, info in reg.items():
        desktop_raw = str(info.get("desktop", "")).strip()
        target_raw = str(info.get("target", "")).strip()
        if not desktop_raw:
            continue
        desktop_path = Path(desktop_raw)
        desktop_stem = desktop_path.stem
        if not desktop_stem.startswith("goshawk-winapp-") or not desktop_path.is_file():
            continue
        wm_class = str(info.get("wm_class") or (Path(target_raw).name if target_raw else "")).strip().lower()
        if not wm_class:
            continue
        app_label = str(info.get("name") or wm_class).strip()
        desired[desktop_stem] = {
            "Description": f"Goshawk Windows App Icon ({app_label})",
            "desktopfile": desktop_stem,
            "desktopfilerule": "2",
            "wmclass": wm_class,
            "wmclasscomplete": "true",
            "wmclassmatch": "2",
        }

    cp = _CaseConfigParser(interpolation=None)
    if KWIN_RULES_FILE.is_file():
        try:
            cp.read(KWIN_RULES_FILE, encoding="utf-8")
        except Exception:
            return

    if not cp.has_section("General"):
        cp.add_section("General")

    existing_rules = [
        r.strip()
        for r in cp.get("General", "rules", fallback="").split(",")
        if r.strip()
    ]
    changed = False

    kept_rules: List[str] = []
    for rid in existing_rules:
        if rid.startswith("goshawk-winapp-") and rid not in desired:
            if cp.has_section(rid):
                cp.remove_section(rid)
            changed = True
            continue
        if rid not in kept_rules:
            kept_rules.append(rid)

    for sec in list(cp.sections()):
        if sec.startswith("goshawk-winapp-") and sec not in desired:
            cp.remove_section(sec)
            changed = True

    for rid, fields in desired.items():
        if rid not in kept_rules:
            kept_rules.append(rid)
            changed = True
        if not cp.has_section(rid):
            cp.add_section(rid)
            changed = True
        for k, v in fields.items():
            if cp.get(rid, k, fallback=None) != v:
                cp.set(rid, k, v)
                changed = True

    new_rules_str = ",".join(kept_rules)
    new_count_str = str(len(kept_rules))
    if cp.get("General", "rules", fallback="") != new_rules_str:
        cp.set("General", "rules", new_rules_str)
        changed = True
    if cp.get("General", "count", fallback="") != new_count_str:
        cp.set("General", "count", new_count_str)
        changed = True

    if not changed:
        return

    try:
        KWIN_RULES_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = KWIN_RULES_FILE.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as fh:
            cp.write(fh, space_around_delimiters=False)
        os.replace(tmp, KWIN_RULES_FILE)
        reconfigure_kwin()
    except OSError:
        pass


def refresh_desktop_menu_caches() -> None:
    for cmd in (
        ["update-desktop-database", str(APPS_DIR)],
        ["kbuildsycoca6", "--noincremental"],
        ["kbuildsycoca5", "--noincremental"],
        ["gtk-update-icon-cache", "-f", "-t", str(XDG_DATA_HOME / "icons" / "hicolor")],
    ):
        if shutil.which(cmd[0]):
            try:
                subprocess.run(
                    cmd,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=10,
                    check=False,
                )
            except Exception:
                pass


def notify_user(title: str, body: str, icon: str = "application-x-ms-dos-executable") -> None:
    if shutil.which("notify-send"):
        try:
            subprocess.Popen(
                ["notify-send", "-a", "Goshawk OS", "-i", icon, title, body],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        except Exception:
            pass


def load_registry() -> Dict[str, Any]:
    if REGISTRY_FILE.is_file():
        try:
            data = json.loads(REGISTRY_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


def save_registry(reg: Dict[str, Any]) -> None:
    BASE_DIR.mkdir(parents=True, exist_ok=True)
    tmp = REGISTRY_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(reg, indent=2), encoding="utf-8")
    os.replace(tmp, REGISTRY_FILE)


def _dir_size_bytes(folder: Path, limit_files: int = 4000) -> int:
    if not folder.is_dir():
        return 0
    total = 0
    count = 0
    try:
        for root, _dirs, files in os.walk(folder):
            for f in files:
                count += 1
                if count > limit_files:
                    return total
                try:
                    total += (Path(root) / f).stat().st_size
                except OSError:
                    pass
    except OSError:
        pass
    return total


def estimate_app_size_bytes(info: Dict[str, Any]) -> int:
    prefix = Path(str(info.get("prefix") or PREFIX_DIR))
    if prefix != PREFIX_DIR and prefix.is_dir():
        return _dir_size_bytes(prefix)
    target = Path(str(info.get("target") or ""))
    if target.is_file():
        parent = target.parent
        # Avoid summing all of Program Files if an exe sits directly in a top-level folder
        if parent.name.lower() not in ("program files", "program files (x86)", "windows", "system32", "downloads", "desktop"):
            return _dir_size_bytes(parent)
        try:
            return target.stat().st_size
        except OSError:
            return 0
    return 0


def sync_all_apps(notify_new: bool = True) -> List[Dict[str, Any]]:
    """
    Scan all active prefixes (shared + isolated sandboxes), create clean All Apps .desktop
    launchers with StartupWMClass, %F Linux file passing, high-resolution extracted icons,
    custom icon preservation, KWin dock rules, and clutter cleanup.
    """
    APPS_DIR.mkdir(parents=True, exist_ok=True)
    reg = load_registry()
    newly_added: List[Dict[str, Any]] = []
    active_slugs: Set[str] = set()

    for prefix in all_active_prefixes():
        is_isolated = prefix.resolve() != PREFIX_DIR.resolve()
        arch = _prefix_arch(prefix, "win64")
        for lnk in find_prefix_start_menu_lnks(prefix):
            app_name = lnk.stem.strip()
            parsed = parse_lnk(lnk)
            target_win = parsed.get("target_win", "")
            if not target_win:
                continue
            if is_clutter_shortcut(app_name, target_win):
                continue

            resolved_target = resolve_windows_path_in_prefix(target_win, prefix=prefix)
            if not resolved_target or not resolved_target.is_file():
                continue
            if resolved_target.suffix.lower() not in (".exe", ".bat", ".cmd"):
                continue

            icon_hint = resolve_windows_path_in_prefix(parsed.get("icon_location", ""), prefix=prefix)
            slug_seed = f"{prefix.name}-{app_name}-{resolved_target.name}" if is_isolated else f"{app_name}-{resolved_target.name}"
            slug = slugify(slug_seed)
            active_slugs.add(slug)

            desktop_file = APPS_DIR / f"goshawk-winapp-{slug}.desktop"
            is_new = slug not in reg or not desktop_file.is_file()

            existing_icon = _read_existing_desktop_icon(desktop_file)
            extracted_icon = extract_icon_for_target(resolved_target, slug, icon_hint)
            icon_name = existing_icon or extracted_icon
            wm_class = resolved_target.name.lower()
            categories = guess_categories(app_name)

            prefix_arg = f"--prefix {escape_desktop_exec_arg(str(prefix))} " if is_isolated else ""
            exec_line = f"/usr/local/bin/goshawk-winexec {prefix_arg}--launch-lnk {escape_desktop_exec_arg(str(lnk))} -- %F"

            desktop_content = (
                "[Desktop Entry]\n"
                "Type=Application\n"
                f"Name={app_name}\n"
                f"Comment={parsed.get('description') or f'Run {app_name} seamlessly on Goshawk OS'}\n"
                f"Exec={exec_line}\n"
                f"Icon={icon_name}\n"
                "Terminal=false\n"
                "StartupNotify=true\n"
                f"StartupWMClass={wm_class}\n"
                f"Categories={categories}\n"
                "X-Goshawk-WinApp=true\n"
            )
            desktop_file.write_text(desktop_content, encoding="utf-8")
            os.chmod(desktop_file, 0o755)

            entry: Dict[str, Any] = {
                "slug": slug,
                "name": app_name,
                "lnk": str(lnk),
                "target": str(resolved_target),
                "desktop": str(desktop_file),
                "icon": icon_name,
                "wm_class": wm_class,
                "kind": "isolated" if is_isolated else "installed",
                "prefix": str(prefix),
                "arch": arch,
                "isolated": is_isolated,
            }
            reg[slug] = entry
            if is_new:
                newly_added.append(entry)

    # Remove stale launchers whose Windows .lnk was uninstalled (keep pinned portable apps)
    for slug, info in list(reg.items()):
        if info.get("kind") == "portable":
            continue
        if slug not in active_slugs:
            df = Path(str(info.get("desktop") or ""))
            if df.is_file():
                try:
                    df.unlink()
                except OSError:
                    pass
            reg.pop(slug, None)

    hide_raw_wine_duplicates()
    sync_kwin_window_rules(reg)
    save_registry(reg)
    refresh_desktop_menu_caches()

    if newly_added and shutil.which("goshawk-prism-sync"):
        try:
            subprocess.Popen(
                ["goshawk-prism-sync"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        except Exception:
            pass

    if notify_new and newly_added:
        if len(newly_added) == 1:
            app = newly_added[0]
            notify_user(
                f"{app['name']} installed",
                "Added to All Apps — click its icon to launch seamlessly.",
                icon=str(app["icon"]),
            )
        else:
            names = ", ".join(str(a["name"]) for a in newly_added[:3])
            notify_user(
                f"{len(newly_added)} Windows apps installed",
                f"Added {names} to All Apps.",
            )

    return newly_added


def pin_portable_exe(exe_path: Path, prefix: Path = PREFIX_DIR, arch: str = "win64") -> Dict[str, Any]:
    resolved = exe_path.resolve()
    app_name = re.sub(r"[_\-]+", " ", resolved.stem).strip()
    slug = slugify(f"portable-{resolved.name}")
    desktop_file = APPS_DIR / f"goshawk-winapp-{slug}.desktop"
    existing_icon = _read_existing_desktop_icon(desktop_file)
    icon_name = existing_icon or extract_icon_for_target(resolved, slug)
    wm_class = resolved.name.lower()
    is_isolated = prefix.resolve() != PREFIX_DIR.resolve()
    APPS_DIR.mkdir(parents=True, exist_ok=True)

    prefix_arg = f"--prefix {escape_desktop_exec_arg(str(prefix))} " if is_isolated else ""
    exec_line = f"/usr/local/bin/goshawk-winexec {prefix_arg}{escape_desktop_exec_arg(str(resolved))} -- %F"
    desktop_content = (
        "[Desktop Entry]\n"
        "Type=Application\n"
        f"Name={app_name}\n"
        f"Comment=Run {app_name} seamlessly on Goshawk OS\n"
        f"Exec={exec_line}\n"
        f"Icon={icon_name}\n"
        "Terminal=false\n"
        "StartupNotify=true\n"
        f"StartupWMClass={wm_class}\n"
        f"Categories={guess_categories(app_name)}\n"
        "X-Goshawk-WinApp=true\n"
    )
    desktop_file.write_text(desktop_content, encoding="utf-8")
    os.chmod(desktop_file, 0o755)

    reg = load_registry()
    entry: Dict[str, Any] = {
        "slug": slug,
        "name": app_name,
        "lnk": "",
        "target": str(resolved),
        "desktop": str(desktop_file),
        "icon": icon_name,
        "wm_class": wm_class,
        "kind": "portable",
        "prefix": str(prefix),
        "arch": arch,
        "isolated": is_isolated,
    }
    reg[slug] = entry
    sync_kwin_window_rules(reg)
    save_registry(reg)
    refresh_desktop_menu_caches()
    notify_user(f"{app_name} added to All Apps", "Launch it directly from your Application Menu.", icon=icon_name)
    return entry


# ---------------------------------------------------------------------------
# Real Windows Uninstaller
# ---------------------------------------------------------------------------

def _find_uninstall_command(prefix: Path, app_name: str, target_exe: Optional[Path]) -> Optional[str]:
    """Search the Wine prefix registry and install folder for the app's native Windows uninstaller."""
    name_low = app_name.lower().strip()
    for reg_file in (prefix / "system.reg", prefix / "user.reg"):
        if not reg_file.is_file():
            continue
        try:
            text = reg_file.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue

        blocks = re.split(r"(?m)^\[", text)
        for blk in blocks:
            hdr_end = blk.find("]")
            if hdr_end == -1:
                continue
            hdr = blk[:hdr_end]
            if "CurrentVersion\\\\Uninstall\\\\" not in hdr:
                continue
            m_disp = re.search(r'"DisplayName"="([^"]+)"', blk)
            if not m_disp:
                continue
            disp = m_disp.group(1).strip().lower()
            if name_low not in disp and disp not in name_low:
                continue
            m_quiet = re.search(r'"QuietUninstallString"="([^"]+)"', blk)
            m_unins = re.search(r'"UninstallString"="([^"]+)"', blk)
            raw_cmd = (m_quiet or m_unins).group(1) if (m_quiet or m_unins) else ""
            if raw_cmd:
                return raw_cmd.replace("\\\\", "\\").replace('\\"', '"')

    # Fallback: check for Inno Setup / NSIS unins*.exe inside the app's install folder
    if target_exe and target_exe.is_file():
        for cand in sorted(target_exe.parent.glob("unins*.exe")) + sorted(target_exe.parent.glob("Uninstall*.exe")):
            if cand.is_file():
                return str(cand)
    return None


def uninstall_windows_app(slug: str, run_native_uninstaller: bool = True) -> int:
    """Cleanly uninstall a registered Windows app (native uninstaller or sandbox purge + shortcut/KWin cleanup)."""
    reg = load_registry()
    info = reg.get(slug)
    if not info:
        sys.stderr.write(f"App not found: {slug}\n")
        return 1

    app_name = str(info.get("name") or slug)
    prefix = Path(str(info.get("prefix") or PREFIX_DIR))
    is_isolated = bool(info.get("isolated")) or (prefix.resolve() != PREFIX_DIR.resolve())
    target_path = Path(str(info.get("target") or "")) if info.get("target") else None

    # 1. If isolated sandbox, removing the sandbox cleanly uninstalls everything with zero leftovers
    if is_isolated and prefix.is_dir() and prefix.resolve().is_relative_to(SANDBOXES_DIR.resolve()):
        runner = detect_runner()
        if runner["kind"] != "none":
            _restart_wineserver(runner, build_wine_env(runner, headless=True, prefix=prefix))
        shutil.rmtree(prefix, ignore_errors=True)
        print(f"Removed isolated Windows sandbox for {app_name}.")
    elif run_native_uninstaller and info.get("kind") != "portable":
        unins_cmd = _find_uninstall_command(prefix, app_name, target_path)
        runner = detect_runner()
        if unins_cmd and runner["kind"] != "none":
            env = build_wine_env(runner, headless=False, prefix=prefix)
            print(f"Running uninstaller for {app_name}...")
            try:
                if os.path.isfile(unins_cmd):
                    win_u = to_windows_path(runner, env, Path(unins_cmd))
                    cmd = [runner["wine"], win_u]
                else:
                    cmd = [runner["wine"], "cmd", "/c", unins_cmd]
                subprocess.run(cmd, env=env, timeout=180, check=False)
            except Exception:
                pass

    # 2. Remove .desktop launcher, Start Menu .lnk, extracted icon, and KWin rule
    for key in ("desktop", "lnk"):
        raw_p = str(info.get(key) or "")
        if raw_p:
            p = Path(raw_p)
            if p.is_file():
                try:
                    p.unlink()
                except OSError:
                    pass

    extracted_png = ICONS_DIR / f"goshawk-winapp-{slug}.png"
    if extracted_png.is_file():
        try:
            extracted_png.unlink()
        except OSError:
            pass

    reg.pop(slug, None)
    sync_kwin_window_rules(reg)
    save_registry(reg)
    refresh_desktop_menu_caches()
    print(f"Removed {app_name} from All Apps.")
    return 0


# ---------------------------------------------------------------------------
# Seamless Execution (.exe / .msi / .lnk) & Linux File Argument Conversion
# ---------------------------------------------------------------------------

def to_windows_path(runner: Dict[str, Any], env: Dict[str, str], linux_path: Path) -> str:
    winepath = runner.get("winepath")
    if winepath and os.path.exists(winepath):
        try:
            out = subprocess.check_output(
                [winepath, "-w", str(linux_path)],
                env=env,
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=10,
            ).strip()
            if out:
                return out
        except Exception:
            pass
    return "Z:" + str(linux_path).replace("/", "\\")


def convert_extra_args_for_windows(
    runner: Dict[str, Any],
    env: Dict[str, str],
    extra_args: Optional[List[str]],
) -> List[str]:
    """Convert Linux file paths or file:// URIs passed via %F into Windows Z:\\... paths."""
    if not extra_args:
        return []
    converted: List[str] = []
    for arg in extra_args:
        if arg == "--":
            continue
        raw = arg
        if raw.startswith("file://"):
            parsed = urllib.parse.urlparse(raw)
            raw = urllib.parse.unquote(parsed.path)
        if raw.startswith("/") and os.path.exists(raw):
            converted.append(to_windows_path(runner, env, Path(raw).resolve()))
        else:
            converted.append(arg)
    return converted


def run_windows_file(
    target: Path,
    extra_args: Optional[List[str]] = None,
    prefix: Path = PREFIX_DIR,
    arch: str = "win64",
    auto_runtime: bool = True,
) -> int:
    if not target.is_file():
        sys.stderr.write(f"goshawk-winexec: file not found: {target}\n")
        return 1

    runner = detect_runner()
    if runner["kind"] == "none":
        notify_user(
            "Windows Compatibility Layer Needed",
            "Install Wine once via: sudo pacman -S wine wine-mono wine-gecko winetricks cabextract icoutils",
        )
        return 127

    if not ensure_prefix_ready(runner, prefix=prefix, arch=arch):
        notify_user(
            "Could not initialize Windows layer",
            "Please check that Wine is installed properly.",
        )
        return 1

    env = build_wine_env(runner, headless=False, prefix=prefix, arch=arch)
    sync_display_and_theme(runner, env=env, prefix=prefix)
    wine_bin = runner["wine"]
    resolved = target.resolve()
    ext = resolved.suffix.lower()

    # Auto-detect & install missing Windows runtimes (.NET 4.8, VC++ 2022, GDI+, WebView2)
    scan_target: Optional[Path] = resolved
    if ext == ".lnk":
        parsed_lnk = parse_lnk(resolved)
        scan_target = resolve_windows_path_in_prefix(parsed_lnk.get("target_win", ""), prefix=prefix)
    if auto_runtime and scan_target and scan_target.is_file() and scan_target.suffix.lower() in (".exe", ".msi"):
        ensure_detected_runtimes(runner, scan_target, prefix=prefix)
        # Rebuild env in case real .NET 4.8 was just installed (unblocks mscoree)
        env = build_wine_env(runner, headless=False, prefix=prefix, arch=arch)

    win_extra_args = convert_extra_args_for_windows(runner, env, extra_args)

    if ext == ".lnk":
        parsed = parse_lnk(resolved)
        target_exe = resolve_windows_path_in_prefix(parsed.get("target_win", ""), prefix=prefix)
        if not target_exe or not target_exe.is_file():
            cmd = [wine_bin, "start", "/unix", str(resolved), *win_extra_args]
            cwd = str(resolved.parent)
        else:
            win_target = to_windows_path(runner, env, target_exe)
            cmd = [wine_bin, win_target]
            if parsed.get("arguments"):
                try:
                    cmd.extend(shlex.split(parsed["arguments"], posix=False))
                except ValueError:
                    cmd.append(parsed["arguments"])
            cmd.extend(win_extra_args)
            work_dir = resolve_windows_path_in_prefix(parsed.get("working_dir", ""), prefix=prefix)
            cwd = str(work_dir if work_dir and work_dir.is_dir() else target_exe.parent)
    elif ext == ".msi":
        win_path = to_windows_path(runner, env, resolved)
        cmd = [wine_bin, "msiexec", "/i", win_path, *win_extra_args]
        cwd = str(resolved.parent)
    else:
        win_path = to_windows_path(runner, env, resolved)
        cmd = [wine_bin, win_path, *win_extra_args]
        cwd = str(resolved.parent)

    stop_watch = threading.Event()

    def _watch_start_menu() -> None:
        known = set(find_prefix_start_menu_lnks(prefix))
        while not stop_watch.is_set():
            stop_watch.wait(2.5)
            current = set(find_prefix_start_menu_lnks(prefix))
            if current != known:
                known = current
                sync_all_apps(notify_new=True)

    watcher = threading.Thread(target=_watch_start_menu, daemon=True)
    watcher.start()

    sync_kwin_window_rules(load_registry())

    try:
        proc = subprocess.Popen(
            cmd,
            cwd=cwd,
            env=env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        rc = proc.wait()
        time.sleep(1.5)
    finally:
        stop_watch.set()
        sync_all_apps(notify_new=True)

    return rc


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(
        prog="goshawk-winexec",
        description="Goshawk OS Seamless Windows .exe/.msi Runner & All Apps Integrator",
    )
    parser.add_argument("file", nargs="?", help="Path to a Windows .exe, .msi, or .lnk file")
    parser.add_argument("extra_args", nargs=argparse.REMAINDER, help="Optional arguments or Linux files passed to the Windows app")
    parser.add_argument("--warmup", action="store_true", help="Silently pre-warm the Windows compatibility prefix")
    parser.add_argument("--sync", action="store_true", help="Scan installed Windows apps and refresh All Apps icons")
    parser.add_argument("--launch-lnk", dest="launch_lnk", help="Launch an installed Windows .lnk shortcut silently")
    parser.add_argument("--add-portable", dest="add_portable", help="Pin a portable .exe directly into All Apps")
    parser.add_argument("--prefix", dest="prefix_path", help="Use a specific Wine prefix directory")
    parser.add_argument("--isolated", action="store_true", help="Run this .exe/.msi inside its own isolated sandbox prefix")
    parser.add_argument("--arch", choices=("win64", "win32"), default="win64", help="Prefix architecture for isolated sandboxes (default: win64)")
    parser.add_argument("--no-auto-runtime", action="store_true", help="Skip automatic missing-runtime installation for this launch")
    parser.add_argument("--list", action="store_true", help="List all seamless Windows apps registered in All Apps")
    parser.add_argument("--list-json", action="store_true", help="List all registered Windows apps as JSON (used by Condor)")
    parser.add_argument("--uninstall", dest="uninstall_slug", help="Uninstall a registered Windows app by slug")
    parser.add_argument("--inspect", dest="inspect_file", help="Inspect a Windows .exe/.msi for required runtimes & architecture")
    parser.add_argument("--install-dotnet48", action="store_true", help="Install Microsoft .NET Framework 4.8, GDI+, and core Windows fonts")
    parser.add_argument("--install-vcrun", action="store_true", help="Install Microsoft Visual C++ 2015-2022 Redistributable")
    parser.add_argument("--install-webview2", action="store_true", help="Install Microsoft Edge WebView2 Runtime")
    parser.add_argument("--install-corefonts", action="store_true", help="Install Microsoft Core Fonts")
    parser.add_argument("--install-runtimes", action="store_true", help="Install full Windows runtime pack (VC++ 2022, GDI+, DirectX, Core Fonts, .NET 4.8, WebView2)")
    parser.add_argument("--sync-theme", dest="sync_theme", nargs="?", const="auto", help="Sync Wine colors & dark/light mode with Goshawk theme (auto|dark|light)")
    parser.add_argument("--set-1080p", action="store_true", help="Configure Windows apps to open at 1080p-scaled proportions on HiDPI/4K displays (default)")
    parser.add_argument("--set-dpi", dest="set_dpi", type=int, help="Set a custom Windows DPI (96..240) or 0 for automatic 1080p scaling")
    parser.add_argument("--virtual-desktop", dest="virtual_desktop", help="Lock Windows apps inside a fixed virtual desktop (e.g. 1920x1080) or 'off'")
    parser.add_argument("--display-info", action="store_true", help="Show detected monitor/X11 resolution, theme mode, and active Windows DPI scaling")

    args = parser.parse_args()

    # Resolve active prefix
    target_prefix = Path(args.prefix_path).expanduser().resolve() if args.prefix_path else PREFIX_DIR
    target_arch = args.arch
    if args.isolated and not args.prefix_path:
        seed_name = Path(args.file or args.add_portable or "sandbox").stem
        target_prefix = SANDBOXES_DIR / slugify(f"{seed_name}-{target_arch}")

    if args.inspect_file:
        info = inspect_pe_requirements(Path(args.inspect_file))
        print(json.dumps(info, indent=2))
        return 0

    if args.display_info:
        x11_size = _get_x11_display_size()
        mon_h, mon_scale = _get_primary_monitor_info()
        settings = load_settings()
        dpi = detect_desktop_dpi()
        theme = detect_desktop_theme_mode()
        print(f"X11/XWayland size:  {f'{x11_size[0]}x{x11_size[1]}' if x11_size else 'unavailable'}")
        print(f"Primary monitor:    {f'{mon_h}p (scale {mon_scale}x)' if mon_h else 'unavailable'}")
        print(f"Resolution mode:    {settings.get('resolution_mode', '1080p')}")
        print(f"Active Windows DPI: {dpi} ({int(round(dpi / 96.0 * 100))}%)")
        print(f"Windows theme mode: {theme}")
        print(f"Virtual desktop:    {settings.get('virtual_desktop') or 'off (seamless windows)'}")
        print(f"NTSYNC kernel dev:  {'available' if os.path.exists('/dev/ntsync') else 'not present (using Fsync/Esync)'}")
        return 0

    if args.sync_theme is not None:
        mode = args.sync_theme.strip().lower()
        override = mode if mode in ("dark", "light") else None
        runner = detect_runner()
        if runner["kind"] != "none":
            for pref in all_active_prefixes():
                sync_display_and_theme(runner, prefix=pref, force=True, theme_override=override)
        return 0

    if args.set_1080p or args.set_dpi is not None or args.virtual_desktop is not None:
        settings = load_settings()
        if args.set_1080p:
            settings["resolution_mode"] = "1080p"
            settings.pop("custom_dpi", None)
        if args.set_dpi is not None:
            if args.set_dpi == 0:
                settings.pop("custom_dpi", None)
                settings["resolution_mode"] = "1080p"
            elif 96 <= args.set_dpi <= 240:
                settings["custom_dpi"] = args.set_dpi
            else:
                sys.stderr.write("goshawk-winexec: --set-dpi must be 0 (auto) or between 96 and 240.\n")
                return 1
        if args.virtual_desktop is not None:
            vd = args.virtual_desktop.strip().lower()
            if vd in ("off", "none", "disable", "0", ""):
                settings.pop("virtual_desktop", None)
            elif re.fullmatch(r"\d{3,5}x\d{3,5}", vd):
                settings["virtual_desktop"] = vd
            else:
                sys.stderr.write("goshawk-winexec: --virtual-desktop must be WxH (e.g. 1920x1080) or 'off'.\n")
                return 1
        save_settings(settings)
        runner = detect_runner()
        if runner["kind"] != "none":
            for pref in all_active_prefixes():
                applied_dpi, _ = sync_display_and_theme(runner, prefix=pref, force=True)
                print(f"Applied Windows scaling to {pref.name}: {applied_dpi} DPI ({int(round(applied_dpi / 96.0 * 100))}%), virtual desktop: {settings.get('virtual_desktop') or 'off'}")
        else:
            print("Saved Windows display settings (will apply automatically on next Windows app launch).")
        return 0

    if args.install_dotnet48 or args.install_vcrun or args.install_webview2 or args.install_corefonts or args.install_runtimes:
        runner = detect_runner()
        if runner["kind"] == "none":
            sys.stderr.write("goshawk-winexec: Wine runtime not found.\n")
            return 127
        ensure_prefix_ready(runner, prefix=target_prefix, arch=target_arch)
        components: List[str] = []
        if args.install_runtimes:
            components = ["vcrun2022", "gdiplus", "d3dcompiler_47", "corefonts", "xmllite", "dotnet48", "webview2"]
        else:
            if args.install_vcrun:
                components.append("vcrun2022")
            if args.install_corefonts:
                components.append("corefonts")
            if args.install_dotnet48:
                components.extend(["gdiplus", "xmllite", "corefonts", "dotnet48"])
            if args.install_webview2:
                components.append("webview2")
        deduped = list(dict.fromkeys(components))
        print(f"Installing Windows runtimes ({', '.join(deduped)}) into {target_prefix}...")
        ok = install_runtime_components(runner, deduped, prefix=target_prefix, show_ui=False)
        return 0 if ok else 1

    if args.warmup:
        runner = detect_runner()
        if runner["kind"] == "none":
            return 0
        ok = ensure_prefix_ready(runner, prefix=target_prefix, arch=target_arch)
        if ok:
            sync_display_and_theme(runner, prefix=target_prefix, force=True)
            sync_all_apps(notify_new=False)
        return 0 if ok else 1

    if args.sync:
        sync_all_apps(notify_new=False)
        return 0

    if args.list_json:
        reg = load_registry()
        items = []
        for slug, info in reg.items():
            row = dict(info)
            row["slug"] = slug
            row["size_bytes"] = estimate_app_size_bytes(info)
            items.append(row)
        print(json.dumps(items, indent=2))
        return 0

    if args.list:
        reg = load_registry()
        if not reg:
            print("No seamless Windows apps registered yet.")
            return 0
        for slug, info in reg.items():
            tag = f"[{info.get('kind', 'installed')}/{info.get('arch', 'win64')}]"
            print(f"{slug}\t{tag}\t{info.get('name', '')}\t{info.get('target', '')}")
        return 0

    if args.uninstall_slug:
        return uninstall_windows_app(args.uninstall_slug)

    if args.add_portable:
        p = Path(args.add_portable)
        if not p.is_file():
            sys.stderr.write(f"File not found: {p}\n")
            return 1
        pin_portable_exe(p, prefix=target_prefix, arch=target_arch)
        return 0

    if args.launch_lnk:
        lnk_path = Path(args.launch_lnk)
        # Auto-detect isolated sandbox prefix if launching a .lnk inside sandboxes/
        if not args.prefix_path:
            try:
                res = lnk_path.resolve()
                if SANDBOXES_DIR.is_dir() and res.is_relative_to(SANDBOXES_DIR.resolve()):
                    rel = res.relative_to(SANDBOXES_DIR.resolve())
                    if rel.parts:
                        target_prefix = SANDBOXES_DIR / rel.parts[0]
                        target_arch = _prefix_arch(target_prefix, "win64")
            except Exception:
                pass
        return run_windows_file(
            lnk_path,
            extra_args=args.extra_args,
            prefix=target_prefix,
            arch=target_arch,
            auto_runtime=not args.no_auto_runtime,
        )

    if args.file:
        return run_windows_file(
            Path(args.file),
            extra_args=args.extra_args,
            prefix=target_prefix,
            arch=target_arch,
            auto_runtime=not args.no_auto_runtime,
        )

    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
