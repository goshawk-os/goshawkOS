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
import collections
import configparser
import ctypes
import fcntl
import glob
import hashlib
import json
import mimetypes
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
import xml.etree.ElementTree as ET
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
GOLDEN_PREFIX_DIR = BASE_DIR / "golden"
SANDBOXES_DIR = BASE_DIR / "sandboxes"
SNAPSHOTS_DIR = BASE_DIR / "snapshots"
CACHE_DIR = XDG_CACHE_HOME / "goshawk-winapps"
DXVK_CACHE_DIR = CACHE_DIR / "dxvk"
VKD3D_CACHE_DIR = CACHE_DIR / "vkd3d"
CRASH_LOGS_DIR = CACHE_DIR / "logs"
RUNTIME_LAYERS_DIR = BASE_DIR / "layers"
USER_DATA_DIR = BASE_DIR / "user_data"
HOST_SHIM_DIR = BASE_DIR / "bin"

LOCK_FILE = BASE_DIR / ".warmup.lock"
REGISTRY_FILE = BASE_DIR / "installed_apps.json"
SETTINGS_FILE = BASE_DIR / "settings.json"
RECIPES_FILE = BASE_DIR / "app_recipes.json"

APPS_DIR = XDG_DATA_HOME / "applications"
WINE_APPS_DIR = APPS_DIR / "wine"
ICONS_DIR = XDG_DATA_HOME / "icons" / "hicolor" / "256x256" / "apps"
KWIN_RULES_FILE = XDG_CONFIG_HOME / "kwinrulesrc"

WEBVIEW2_BOOTSTRAPPER_URL = "https://go.microsoft.com/fwlink/p/?LinkId=2124703"

# Selectable Windows version profiles for HKLM\...\CurrentVersion
WINDOWS_VERSION_PROFILES: Dict[str, Dict[str, Any]] = {
    "win11": {
        "ProductName": "Microsoft Windows 11 Pro",
        "CurrentBuild": "22631",
        "CurrentVersion": "6.3",
        "Major": 10,
        "Minor": 0,
        "DisplayVersion": "23H2",
    },
    "win11-24h2": {
        "ProductName": "Microsoft Windows 11 Pro",
        "CurrentBuild": "26100",
        "CurrentVersion": "6.3",
        "Major": 10,
        "Minor": 0,
        "DisplayVersion": "24H2",
    },
    "win10": {
        "ProductName": "Microsoft Windows 10 Pro",
        "CurrentBuild": "19045",
        "CurrentVersion": "6.3",
        "Major": 10,
        "Minor": 0,
        "DisplayVersion": "22H2",
    },
    "win81": {
        "ProductName": "Microsoft Windows 8.1 Pro",
        "CurrentBuild": "9600",
        "CurrentVersion": "6.3",
        "Major": 6,
        "Minor": 3,
        "DisplayVersion": "",
    },
    "win7": {
        "ProductName": "Microsoft Windows 7 Professional",
        "CurrentBuild": "7601",
        "CurrentVersion": "6.1",
        "Major": 6,
        "Minor": 1,
        "DisplayVersion": "",
    },
}

# Kernel-level driver/anti-cheat/DRM suites that generally need Mockingbird Windows VM
KERNEL_DRIVER_IMPORTS = {
    "ntoskrnl.exe",
    "hal.dll",
    "fltmgr.sys",
    "wdfldr.sys",
    "ndis.sys",
    "netio.sys",
    "ksecdd.sys",
    "cng.sys",
    "ci.dll",
}

KNOWN_VM_REQUIRED_HINTS: Tuple[Tuple[str, str], ...] = (
    ("easyanticheat", "Uses kernel-mode Easy Anti-Cheat driver"),
    ("battleye", "Uses kernel-mode BattlEye driver"),
    ("vgk.sys", "Uses kernel-mode Vanguard anti-cheat driver"),
    ("vanguard", "Uses kernel-mode Vanguard anti-cheat driver"),
    ("office365", "Microsoft 365 Click-to-Run requires native Windows services"),
    ("officesetup", "Microsoft 365 / Office installer requires native Windows services"),
    ("creativecloud", "Adobe Creative Cloud requires native Windows IPC & licensing services"),
    ("photoshop", "Modern Adobe Photoshop relies on Windows services not reliably supported in Wine"),
    ("premiere", "Adobe Premiere Pro relies on Windows services & hardware codecs"),
    ("aftereffects", "Adobe After Effects relies on Windows services & GPU plugins"),
    ("autocad", "AutoCAD relies on Windows licensing & DirectX services"),
    ("solidworks", "SOLIDWORKS requires native Windows COM/DCOM & kernel licensing"),
    ("revit", "Autodesk Revit requires native Windows services"),
)

# Extensions / URI schemes never exported from Wine HKCR into Linux XDG desktop files
BLOCKED_URI_SCHEMES = {
    "http", "https", "file", "ftp", "ftps", "sftp", "javascript", "vbscript",
    "data", "about", "shell", "cmd", "res", "mk", "its", "mhtml", "ws", "wss",
    "chrome", "edge", "view-source", "blob", "filesystem", "search-ms", "ms-settings",
    "ms-windows-store", "ms-appinstaller", "ms-screensketch", "ms-photos",
}
BLOCKED_FILE_EXTS = {
    ".exe", ".com", ".bat", ".cmd", ".msi", ".msp", ".msu", ".dll", ".sys",
    ".drv", ".ocx", ".scr", ".reg", ".lnk", ".pif", ".vbs", ".vbe", ".js",
    ".jse", ".wsf", ".wsh", ".ps1", ".hta", ".cpl", ".inf", ".scf", ".url",
    ".appref-ms", ".application", ".gadget",
}
EXTRA_EXT_MIMES = {
    ".psd": "image/vnd.adobe.photoshop",
    ".psb": "image/vnd.adobe.photoshop",
    ".ai": "application/postscript",
    ".dwg": "image/vnd.dwg",
    ".dxf": "image/vnd.dxf",
    ".step": "model/step",
    ".stp": "model/step",
    ".iges": "model/iges",
    ".igs": "model/iges",
    ".xcf": "image/x-xcf",
    ".pdn": "image/x-paintnet",
    ".clip": "application/x-clip-studio",
    ".kra": "application/x-krita",
    ".kdbx": "application/x-keepass2",
    ".fig": "application/x-figma",
    ".indd": "application/x-indesign",
    ".prproj": "application/x-premiere-project",
    ".aep": "application/x-after-effects",
    ".blend": "application/x-blender",
    ".flp": "application/x-fl-studio",
    ".als": "application/x-ableton-live",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".pub": "application/x-mspublisher",
    ".vsdx": "application/vnd.ms-visio.drawing.main+xml",
    ".accdb": "application/x-msaccess",
    ".msg": "application/vnd.ms-outlook",
}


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

def _build_runner_entry(kind: str, wine_p: Path, label: str = "") -> Dict[str, Any]:
    bin_dir = wine_p.parent
    wineserver = bin_dir / "wineserver"
    wineboot = bin_dir / "wineboot"
    winepath = bin_dir / "winepath"
    if kind == "wine":
        ws = shutil.which("wineserver") or str(wineserver)
        wb = shutil.which("wineboot") or str(wineboot)
        wp = shutil.which("winepath") or str(winepath)
    else:
        ws = str(wineserver) if wineserver.is_file() else ""
        wb = str(wineboot) if wineboot.is_file() else ""
        wp = str(winepath) if winepath.is_file() else ""
    return {
        "kind": kind,
        "label": label or kind,
        "wine": str(wine_p),
        "wineserver": ws if ws and os.path.exists(ws) else "",
        "wineboot": wb if wb and os.path.exists(wb) else "",
        "winepath": wp if wp and os.path.exists(wp) else "",
        "extra_path": str(bin_dir),
    }


def list_available_runners() -> List[Dict[str, Any]]:
    """Discover all usable Windows compatibility runners (system Wine, GE-Proton, Proton, Bottles)."""
    runners: List[Dict[str, Any]] = []
    seen_bins: Set[str] = set()

    wine_bin = shutil.which("wine") or shutil.which("wine64")
    if wine_bin:
        rp = str(Path(wine_bin).resolve())
        seen_bins.add(rp)
        runners.append(_build_runner_entry("wine", Path(wine_bin), "System Wine"))

    proton_roots = [
        Path.home() / ".steam" / "root" / "compatibilitytools.d",
        Path.home() / ".local" / "share" / "Steam" / "compatibilitytools.d",
        Path("/usr/share/steam/compatibilitytools.d"),
        Path.home() / ".local" / "share" / "Steam" / "steamapps" / "common",
        Path.home() / ".steam" / "steam" / "steamapps" / "common",
    ]
    for root in proton_roots:
        if not root.is_dir():
            continue
        for sub in sorted(root.iterdir(), reverse=True):
            if not sub.is_dir():
                continue
            for rel in ("files/bin/wine64", "files/bin/wine", "dist/bin/wine64", "dist/bin/wine"):
                cand = sub / rel
                if cand.is_file() and os.access(cand, os.X_OK):
                    rp = str(cand.resolve())
                    if rp not in seen_bins:
                        seen_bins.add(rp)
                        sub_low = sub.name.lower()
                        kind = "ge-proton" if ("ge-proton" in sub_low or "proton-ge" in sub_low) else "proton"
                        runners.append(_build_runner_entry(kind, cand, sub.name))
                    break

    bottles_runners = Path.home() / ".var" / "app" / "com.usebottles.bottles" / "data" / "bottles" / "runners"
    if bottles_runners.is_dir():
        for sub in sorted(bottles_runners.iterdir(), reverse=True):
            for rel in ("bin/wine64", "bin/wine"):
                cand = sub / rel
                if cand.is_file() and os.access(cand, os.X_OK):
                    rp = str(cand.resolve())
                    if rp not in seen_bins:
                        seen_bins.add(rp)
                        runners.append(_build_runner_entry("bottles-runner", cand, sub.name))
                    break

    return runners


def detect_runner(prefer_kind: str = "auto", prefer_gaming_or_dx: bool = False) -> Dict[str, Any]:
    """
    Locate the best installed Windows compatibility runtime.
    Supports explicit per-app/CLI overrides ('wine', 'ge-proton', 'proton', 'bottles-runner')
    and prefers GE-Proton/Proton automatically for DirectX/WebView2/game-like workloads.
    """
    runners = list_available_runners()
    if not runners:
        return {
            "kind": "none",
            "label": "none",
            "wine": "",
            "wineserver": "",
            "wineboot": "",
            "winepath": "",
            "extra_path": "",
        }

    pref = (prefer_kind or "auto").strip().lower()
    if pref == "bottles":
        pref = "bottles-runner"
    if pref != "auto":
        for r in runners:
            if r["kind"] == pref or pref in str(r.get("label", "")).lower():
                return r
        if pref == "proton":
            for r in runners:
                if r["kind"] in ("ge-proton", "proton"):
                    return r

    if prefer_gaming_or_dx:
        for want in ("ge-proton", "proton", "wine", "bottles-runner"):
            for r in runners:
                if r["kind"] == want:
                    return r

    for want in ("wine", "ge-proton", "proton", "bottles-runner"):
        for r in runners:
            if r["kind"] == want:
                return r
    return runners[0]


def runner_supports_wayland(runner: Dict[str, Any]) -> bool:
    """Return True if the selected Wine/Proton build ships native winewayland.drv."""
    wine_bin = runner.get("wine", "")
    if not wine_bin:
        return False
    base = Path(wine_bin).resolve().parent.parent
    patterns = (
        base / "lib" / "wine" / "x86_64-unix" / "winewayland.so",
        base / "lib64" / "wine" / "x86_64-unix" / "winewayland.so",
        base / "lib" / "wine" / "x86_64-windows" / "winewayland.drv",
        Path("/usr/lib/wine/x86_64-unix/winewayland.so"),
        Path("/usr/lib64/wine/x86_64-unix/winewayland.so"),
    )
    return any(p.is_file() for p in patterns)


def should_use_wayland_driver(runner: Dict[str, Any], app_override: Optional[str] = None) -> bool:
    """Decide whether to activate Wine's native Wayland driver for crisp fractional/mixed DPI."""
    if not os.environ.get("WAYLAND_DISPLAY"):
        return False
    if not runner_supports_wayland(runner):
        return False
    mode = str(app_override or load_settings().get("wayland_mode") or "auto").strip().lower()
    if mode in ("off", "false", "0", "x11"):
        return False
    if mode in ("on", "true", "1", "wayland"):
        return True
    # Auto mode: activate on fractional or multi-monitor mixed-DPI Plasma 6 Wayland sessions
    # if the user explicitly opted into Wayland scaling or has scale != 1.0/2.0
    _mon_h, mon_scale = _get_primary_monitor_info()
    if mon_scale and abs(mon_scale - round(mon_scale)) > 0.05:
        return True
    return False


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


_GPU_CACHE: Optional[List[Dict[str, Any]]] = None


def detect_host_gpus() -> List[Dict[str, Any]]:
    """Detect Intel / AMD / NVIDIA GPUs from /sys/class/drm without spawning heavy tools."""
    global _GPU_CACHE
    if _GPU_CACHE is not None:
        return _GPU_CACHE
    gpus: List[Dict[str, Any]] = []
    drm_root = Path("/sys/class/drm")
    seen_slots: Set[str] = set()
    vendor_map = {"0x8086": "intel", "0x1002": "amd", "0x10de": "nvidia"}
    if drm_root.is_dir():
        for card in sorted(drm_root.glob("card[0-9]*")):
            dev_dir = card / "device"
            if not dev_dir.is_dir():
                continue
            try:
                slot = dev_dir.resolve().name
                if slot in seen_slots:
                    continue
                seen_slots.add(slot)
                vid = (dev_dir / "vendor").read_text(encoding="utf-8").strip().lower()
                did = (dev_dir / "device").read_text(encoding="utf-8").strip().lower()
                vendor = vendor_map.get(vid, vid)
                boot_vga = False
                bv_path = dev_dir / "boot_vga"
                if bv_path.is_file():
                    boot_vga = bv_path.read_text(encoding="utf-8").strip() == "1"
                is_discrete = vendor == "nvidia" or (vendor == "amd" and not boot_vga and len(seen_slots) > 0)
                gpus.append({
                    "card": card.name,
                    "slot": slot,
                    "vendor": vendor,
                    "vendor_id": vid,
                    "device_id": did,
                    "boot_vga": boot_vga,
                    "discrete": is_discrete,
                })
            except OSError:
                continue
    # If there's only one GPU, mark it as primary (not hybrid offload)
    if len(gpus) == 1:
        gpus[0]["discrete"] = gpus[0]["vendor"] == "nvidia"
    _GPU_CACHE = gpus
    return gpus


def _select_gpu_env(env: Dict[str, str], gpu_pref: str = "auto", prefer_dgpu: bool = False) -> str:
    """Apply hybrid GPU offload, NVAPI/DLSS, and VKD3D flags. Returns chosen mode label."""
    gpus = detect_host_gpus()
    pref = str(gpu_pref or load_settings().get("gpu_mode") or "auto").strip().lower()
    has_nvidia = any(g["vendor"] == "nvidia" for g in gpus)
    is_hybrid = len(gpus) > 1
    use_dgpu = False
    if pref == "dgpu" and is_hybrid:
        use_dgpu = True
    elif pref == "igpu" and is_hybrid:
        env["DRI_PRIME"] = "0"
        return "igpu"
    elif pref == "auto" and is_hybrid and prefer_dgpu:
        use_dgpu = True

    if has_nvidia and (use_dgpu or not is_hybrid):
        env.setdefault("PROTON_ENABLE_NVAPI", "1")
        env.setdefault("DXVK_ENABLE_NVAPI", "1")
    if use_dgpu:
        if has_nvidia:
            env["__NV_PRIME_RENDER_OFFLOAD"] = "1"
            env["__GLX_VENDOR_LIBRARY_NAME"] = "nvidia"
            env["__VK_LAYER_NV_optimus"] = "NVIDIA_only"
            return "dgpu-nvidia"
        env["DRI_PRIME"] = "1"
        return "dgpu-prime"
    return "default"


def _ensure_host_open_shim() -> Path:
    """Create a tiny helper script Wine's WineBrowser can invoke for URL/folder handoff back to Linux."""
    HOST_SHIM_DIR.mkdir(parents=True, exist_ok=True)
    shim = HOST_SHIM_DIR / "open-on-host"
    script = (
        "#!/usr/bin/env bash\n"
        "exec python3 /usr/local/lib/goshawk-winexec/winexec.py --host-open \"$@\"\n"
    )
    try:
        if not shim.is_file() or shim.read_text(encoding="utf-8", errors="ignore") != script:
            shim.write_text(script, encoding="utf-8")
            os.chmod(shim, 0o755)
    except OSError:
        pass
    return shim


def handle_host_open(raw_target: str, prefix: Path = PREFIX_DIR) -> int:
    """Reverse bridge: safely open http/https/mailto URLs in Aegis/default browser and Z:\\ paths in Dolphin."""
    item = str(raw_target or "").strip().strip('"')
    if not item:
        return 1
    low = item.lower()
    # Allow only safe web/mail schemes back to Linux desktop
    if low.startswith(("https://", "http://", "mailto:")):
        opener = shutil.which("xdg-open") or shutil.which("aegis")
        if opener:
            subprocess.Popen([opener, item], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return 0
        return 1
    # Translate Windows paths (Z:\..., file:///Z:/..., or C:\...) back to Linux paths
    if low.startswith("file:///"):
        item = urllib.parse.unquote(item[8:]).replace("/", "\\")
    resolved_linux: Optional[Path] = None
    if re.match(r"^[zZ]:[\\/]", item):
        cand = Path("/" + item[2:].lstrip("\\/").replace("\\", "/"))
        if cand.exists():
            resolved_linux = cand.resolve()
    else:
        resolved_linux = resolve_windows_path_in_prefix(item, prefix=prefix)
    if resolved_linux and resolved_linux.exists():
        # Open containing directory in Dolphin/default handler (never execute arbitrary host binaries!)
        folder = resolved_linux if resolved_linux.is_dir() else resolved_linux.parent
        opener = shutil.which("xdg-open")
        if opener:
            subprocess.Popen([opener, str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return 0
    return 1


def _build_reverse_bridge_reg() -> str:
    """Wire Wine's native WineBrowser to hand links and mailto URIs straight back to Linux."""
    shim = _ensure_host_open_shim()
    cmd_path = str(shim).replace("\\", "\\\\") if shim.is_file() else "xdg-open"
    return (
        "[HKEY_CURRENT_USER\\Software\\Wine\\WineBrowser]\n"
        f'"Browsers"="{cmd_path},xdg-open"\n'
        f'"Mailers"="{cmd_path},xdg-open"\n'
    )


def build_wine_env(
    runner: Dict[str, Any],
    headless: bool = False,
    prefix: Path = PREFIX_DIR,
    arch: Optional[str] = None,
    allow_downloads: bool = False,
    debug_capture: bool = False,
    allow_mscoree: bool = False,
    allow_mshtml: bool = False,
    use_wayland: bool = False,
    gpu_mode: str = "auto",
    prefer_dgpu: bool = False,
) -> Dict[str, str]:
    env = os.environ.copy()
    resolved_arch = arch if arch in ("win32", "win64") else _prefix_arch(prefix, "win64")
    env["WINEPREFIX"] = str(prefix)
    env["WINEARCH"] = resolved_arch

    if debug_capture:
        # Low-overhead error channels so crash triage sees missing DLLs, SEH faults,
        # .NET bootstrap failures, and DX/Vulkan diagnostics without flooding logs.
        env["WINEDEBUG"] = "-all,err+module,err+loaddll,err+seh,err+winediag,err+dotnet,err+vulkan,err+waylanddrv"
    else:
        env["WINEDEBUG"] = "-all"

    # Low-latency synchronization (NTSYNC on Goshawk/CachyOS kernel, with Fsync/Esync fallbacks)
    env.setdefault("WINEESYNC", "1")
    env.setdefault("WINEFSYNC", "1")
    if os.path.exists("/dev/ntsync"):
        env.setdefault("WINE_NTSYNC", "1")
        env.setdefault("PROTON_USE_NTSYNC", "1")

    # Keep DXVK (DX9/10/11) and VKD3D-Proton (DX12) shader caches neatly organized
    try:
        DXVK_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        VKD3D_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        env.setdefault("DXVK_STATE_CACHE_PATH", str(DXVK_CACHE_DIR))
        env.setdefault("DXVK_LOG_LEVEL", "none" if not debug_capture else "error")
        env.setdefault("VKD3D_SHADER_CACHE_PATH", str(VKD3D_CACHE_DIR))
        env.setdefault("VKD3D_DEBUG", "none" if not debug_capture else "err")
    except OSError:
        pass

    if not headless:
        _select_gpu_env(env, gpu_pref=gpu_mode, prefer_dgpu=prefer_dgpu)

    # Only disable mscoree/mshtml during headless bootstrap or when genuinely unavailable
    # and not explicitly unblocked by interactive installers / .NET checks.
    overrides: List[str] = []
    if headless:
        overrides.extend(["mscoree=d", "mshtml=d", "winemenubuilder.exe=d"])
    elif not allow_downloads:
        if not allow_mscoree and not _has_system_mono(prefix):
            overrides.append("mscoree=d")
        if not allow_mshtml and not _has_system_gecko():
            overrides.append("mshtml=d")
    if overrides:
        existing = env.get("WINEDLLOVERRIDES", "")
        joined = ";".join(dict.fromkeys(overrides))
        env["WINEDLLOVERRIDES"] = f"{existing};{joined}" if existing else joined

    if runner.get("extra_path"):
        env["PATH"] = f"{runner['extra_path']}:{env.get('PATH', '')}"

    if headless:
        env.pop("DISPLAY", None)
        env.pop("WAYLAND_DISPLAY", None)
    elif use_wayland and os.environ.get("WAYLAND_DISPLAY"):
        # Enable winewayland.drv cleanly; preserve X11 fallback inside registry driver order
        env.setdefault("WINEDLLOVERRIDES", env.get("WINEDLLOVERRIDES", ""))
        if not env["WINEDLLOVERRIDES"]:
            env.pop("WINEDLLOVERRIDES", None)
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


def _parse_kde_rgb(val: str) -> Optional[str]:
    """Convert KDE 'r,g,b' string into Windows Control Panel 'r g b' format."""
    parts = [p.strip() for p in str(val or "").split(",")]
    if len(parts) < 3:
        return None
    try:
        r, g, b = (max(0, min(255, int(parts[i]))) for i in range(3))
        return f"{r} {g} {b}"
    except ValueError:
        return None


def _read_active_kde_palette() -> Dict[str, str]:
    """Read key RGB tokens from the active KDE ColorScheme (.colors or kdeglobals)."""
    cfg_dir = XDG_CONFIG_HOME
    kdeglobals = cfg_dir / "kdeglobals"
    scheme_name = ""
    if kdeglobals.is_file():
        cp = configparser.RawConfigParser(interpolation=None)
        cp.optionxform = str
        try:
            cp.read(kdeglobals, encoding="utf-8")
            scheme_name = cp.get("General", "ColorScheme", fallback="").strip()
        except Exception:
            pass

    sources: List[Path] = []
    if scheme_name:
        sources.extend([
            XDG_DATA_HOME / "color-schemes" / f"{scheme_name}.colors",
            Path("/usr/share/color-schemes") / f"{scheme_name}.colors",
        ])
    if kdeglobals.is_file():
        sources.append(kdeglobals)

    out: Dict[str, str] = {}
    for src in sources:
        if not src.is_file():
            continue
        cp = configparser.RawConfigParser(interpolation=None)
        cp.optionxform = str
        try:
            cp.read(src, encoding="utf-8")
        except Exception:
            continue
        mapping = {
            "Window": ("Colors:Window", "BackgroundNormal"),
            "WindowText": ("Colors:Window", "ForegroundNormal"),
            "GrayText": ("Colors:Window", "ForegroundInactive"),
            "ButtonFace": ("Colors:Button", "BackgroundNormal"),
            "ButtonText": ("Colors:Button", "ForegroundNormal"),
            "ButtonLight": ("Colors:Button", "BackgroundAlternate"),
            "Hilight": ("Colors:Selection", "BackgroundNormal"),
            "HilightText": ("Colors:Selection", "ForegroundNormal"),
            "HotTrackingColor": ("Colors:Selection", "DecorationHover"),
            "InfoWindow": ("Colors:Tooltip", "BackgroundNormal"),
            "InfoText": ("Colors:Tooltip", "ForegroundNormal"),
            "ActiveTitle": ("WM", "activeBackground"),
            "TitleText": ("WM", "activeForeground"),
            "InactiveTitle": ("WM", "inactiveBackground"),
            "InactiveTitleText": ("WM", "inactiveForeground"),
            "ActiveBorder": ("WM", "frame"),
            "InactiveBorder": ("WM", "inactiveFrame"),
            "Menu": ("Colors:View", "BackgroundNormal"),
            "MenuText": ("Colors:View", "ForegroundNormal"),
            "MenuBar": ("Colors:Header", "BackgroundNormal"),
        }
        for win_key, (sec, key) in mapping.items():
            if win_key in out:
                continue
            rgb = _parse_kde_rgb(cp.get(sec, key, fallback=""))
            if rgb:
                out[win_key] = rgb
        if out.get("Window") and out.get("Hilight"):
            break
    if out.get("Hilight") and "MenuHilight" not in out:
        out["MenuHilight"] = out["Hilight"]
    return out


def _build_theme_registry_block(mode: str) -> str:
    """Return Windows Personalize + Control Panel\\Colors synced to the active Goshawk KDE theme."""
    if mode == "light":
        defaults = {
            "ActiveBorder": "212 216 224",
            "ActiveTitle": "235 238 243",
            "AppWorkSpace": "240 242 246",
            "Background": "244 246 249",
            "ButtonAlternateFace": "236 239 244",
            "ButtonDkShadow": "160 168 180",
            "ButtonFace": "236 239 244",
            "ButtonHilight": "255 255 255",
            "ButtonLight": "245 247 250",
            "ButtonShadow": "195 202 212",
            "ButtonText": "24 27 34",
            "GradientActiveTitle": "235 238 243",
            "GradientInactiveTitle": "242 244 248",
            "GrayText": "128 136 148",
            "Hilight": "14 132 233",
            "HilightText": "255 255 255",
            "HotTrackingColor": "14 132 233",
            "InactiveBorder": "224 228 235",
            "InactiveTitle": "242 244 248",
            "InactiveTitleText": "96 104 118",
            "InfoText": "24 27 34",
            "InfoWindow": "255 255 255",
            "Menu": "246 248 251",
            "MenuBar": "242 244 248",
            "MenuHilight": "14 132 233",
            "MenuText": "24 27 34",
            "Scrollbar": "226 230 236",
            "TitleText": "24 27 34",
            "Window": "255 255 255",
            "WindowFrame": "208 214 222",
            "WindowText": "24 27 34",
        }
        light_dw = 1
    else:
        defaults = {
            "ActiveBorder": "45 50 64",
            "ActiveTitle": "24 27 36",
            "AppWorkSpace": "22 25 33",
            "Background": "18 20 28",
            "ButtonAlternateFace": "38 42 54",
            "ButtonDkShadow": "14 16 22",
            "ButtonFace": "36 40 52",
            "ButtonHilight": "62 68 86",
            "ButtonLight": "48 53 68",
            "ButtonShadow": "20 23 30",
            "ButtonText": "234 240 248",
            "GradientActiveTitle": "28 32 42",
            "GradientInactiveTitle": "22 25 33",
            "GrayText": "122 132 150",
            "Hilight": "32 132 232",
            "HilightText": "255 255 255",
            "HotTrackingColor": "56 189 248",
            "InactiveBorder": "34 38 48",
            "InactiveTitle": "22 25 33",
            "InactiveTitleText": "148 158 176",
            "InfoText": "234 240 248",
            "InfoWindow": "30 34 44",
            "Menu": "30 34 44",
            "MenuBar": "26 29 38",
            "MenuHilight": "32 132 232",
            "MenuText": "234 240 248",
            "Scrollbar": "32 36 46",
            "TitleText": "240 244 250",
            "Window": "24 27 35",
            "WindowFrame": "48 54 68",
            "WindowText": "234 240 248",
        }
        light_dw = 0

    live = _read_active_kde_palette()
    # Only merge live KDE tokens when their luminance matches the requested light/dark mode
    if live.get("Window"):
        try:
            lum = sum(int(x) for x in live["Window"].split()) / 3.0
            if (mode == "light" and lum >= 140) or (mode != "light" and lum < 140):
                defaults.update(live)
                if live.get("ActiveTitle"):
                    defaults["GradientActiveTitle"] = live["ActiveTitle"]
                if live.get("InactiveTitle"):
                    defaults["GradientInactiveTitle"] = live["InactiveTitle"]
                if live.get("Window"):
                    defaults["AppWorkSpace"] = live["Window"]
        except ValueError:
            pass

    lines = [
        "[HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize]",
        f'"AppsUseLightTheme"=dword:{light_dw:08x}',
        f'"SystemUsesLightTheme"=dword:{light_dw:08x}',
        "",
        "[HKEY_CURRENT_USER\\Control Panel\\Colors]",
    ]
    for k in sorted(defaults.keys()):
        lines.append(f'"{k}"="{defaults[k]}"')
    return "\n".join(lines) + "\n"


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


def _is_prefix_busy(prefix: Path) -> bool:
    """Return True if any active Linux process is currently running inside the given WINEPREFIX."""
    try:
        target = str(prefix.resolve())
    except OSError:
        target = str(prefix)
    my_pid = os.getpid()
    try:
        for entry in os.listdir("/proc"):
            if not entry.isdigit():
                continue
            pid = int(entry)
            if pid == my_pid:
                continue
            try:
                env_bytes = Path(f"/proc/{pid}/environ").read_bytes()
                if f"WINEPREFIX={target}\x00".encode("utf-8") in env_bytes:
                    comm = Path(f"/proc/{pid}/comm").read_text(encoding="utf-8", errors="ignore").strip().lower()
                    if comm in ("wineserver", "wineboot.exe", "services.exe", "explorer.exe", "rpcss.exe", "plugplay.exe", "svchost.exe", "winedevice.exe"):
                        continue
                    if ".exe" in comm or comm in ("wine", "wine64", "wine-preloader", "wine64-preloader"):
                        return True
            except OSError:
                continue
    except OSError:
        pass
    return False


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


def _is_btrfs_path(path: Path) -> bool:
    """Detect whether path resides on a Btrfs filesystem (enables instant CoW reflink snapshots)."""
    check = path
    while not check.exists() and check != check.parent:
        check = check.parent
    try:
        out = subprocess.check_output(
            ["stat", "-f", "-c", "%T", str(check)],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=2,
        ).strip().lower()
        return out == "btrfs"
    except Exception:
        return False


def _prefix_snapshot_dir(prefix: Path, snap_name: str) -> Path:
    safe_prefix = re.sub(r"[^a-z0-9._-]+", "-", prefix.name.lower()).strip("-") or "prefix"
    safe_snap = re.sub(r"[^a-z0-9._-]+", "-", snap_name.lower()).strip("-") or "snap"
    return SNAPSHOTS_DIR / safe_prefix / safe_snap


def list_prefix_snapshots(prefix: Path = PREFIX_DIR) -> List[Dict[str, Any]]:
    safe_prefix = re.sub(r"[^a-z0-9._-]+", "-", prefix.name.lower()).strip("-") or "prefix"
    root = SNAPSHOTS_DIR / safe_prefix
    if not root.is_dir():
        return []
    snaps: List[Dict[str, Any]] = []
    for sub in sorted(root.iterdir(), key=lambda p: p.stat().st_mtime if p.exists() else 0, reverse=True):
        if not sub.is_dir() or not (sub / "drive_c").is_dir():
            continue
        meta_file = sub / ".goshawk_snapshot.json"
        meta: Dict[str, Any] = {}
        if meta_file.is_file():
            try:
                meta = json.loads(meta_file.read_text(encoding="utf-8"))
            except Exception:
                meta = {}
        snaps.append(
            {
                "name": sub.name,
                "path": str(sub),
                "ts": meta.get("ts", int(sub.stat().st_mtime)),
                "reason": meta.get("reason", "manual"),
                "btrfs_reflink": bool(meta.get("btrfs_reflink", False)),
            }
        )
    return snaps


def snapshot_prefix_reflink(
    prefix: Path = PREFIX_DIR,
    snap_name: str = "pre-install",
    reason: str = "auto",
    max_keep: int = 4,
    require_btrfs: bool = True,
) -> Optional[Path]:
    """Create a near-instant Btrfs reflink snapshot of a Wine prefix (zero extra space on unchanged blocks)."""
    if not (prefix / "drive_c").is_dir():
        return None
    on_btrfs = _is_btrfs_path(prefix) and _is_btrfs_path(BASE_DIR)
    if require_btrfs and not on_btrfs:
        return None

    dest = _prefix_snapshot_dir(prefix, snap_name)
    tmp_dest = dest.with_name(f".{dest.name}.tmp-{os.getpid()}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    if tmp_dest.exists():
        shutil.rmtree(tmp_dest, ignore_errors=True)
    if dest.exists():
        shutil.rmtree(dest, ignore_errors=True)

    reflink_flag = "--reflink=always" if on_btrfs else "--reflink=auto"
    res = subprocess.run(
        ["cp", "-a", reflink_flag, str(prefix), str(tmp_dest)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=60,
        check=False,
    )
    if res.returncode != 0:
        shutil.rmtree(tmp_dest, ignore_errors=True)
        return None

    try:
        (tmp_dest / ".goshawk_snapshot.json").write_text(
            json.dumps(
                {
                    "name": dest.name,
                    "source": str(prefix),
                    "reason": reason,
                    "btrfs_reflink": on_btrfs,
                    "ts": int(time.time()),
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        os.replace(tmp_dest, dest)
    except OSError:
        shutil.rmtree(tmp_dest, ignore_errors=True)
        return None

    # Prune oldest automatic snapshots beyond max_keep
    if max_keep > 0:
        auto_snaps = [s for s in list_prefix_snapshots(prefix) if s.get("reason") != "manual"]
        for old in auto_snaps[max_keep:]:
            shutil.rmtree(Path(old["path"]), ignore_errors=True)
    return dest


def restore_prefix_snapshot(prefix: Path = PREFIX_DIR, snap_name: str = "") -> Tuple[bool, str]:
    """Roll back a Wine prefix from a saved snapshot safely."""
    snaps = list_prefix_snapshots(prefix)
    if not snaps:
        return False, f"No snapshots found for {prefix.name}."
    chosen = None
    if snap_name:
        for s in snaps:
            if s["name"] == snap_name:
                chosen = s
                break
    else:
        chosen = snaps[0]
    if not chosen:
        return False, f"Snapshot '{snap_name}' not found for {prefix.name}."

    snap_path = Path(chosen["path"])
    if not (snap_path / "drive_c").is_dir():
        return False, f"Snapshot '{chosen['name']}' is incomplete."

    runner = detect_runner()
    if runner["kind"] != "none":
        _restart_wineserver(runner, build_wine_env(runner, headless=True, prefix=prefix))

    backup_old = prefix.with_name(f".{prefix.name}.rollback-old-{os.getpid()}")
    tmp_new = prefix.with_name(f".{prefix.name}.rollback-new-{os.getpid()}")
    if tmp_new.exists():
        shutil.rmtree(tmp_new, ignore_errors=True)

    reflink_flag = "--reflink=auto"
    res = subprocess.run(
        ["cp", "-a", reflink_flag, str(snap_path), str(tmp_new)],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=60,
        check=False,
    )
    if res.returncode != 0:
        shutil.rmtree(tmp_new, ignore_errors=True)
        return False, "Failed to clone snapshot back into prefix."

    try:
        (tmp_new / ".goshawk_snapshot.json").unlink(missing_ok=True)
        if prefix.exists():
            os.replace(prefix, backup_old)
        os.replace(tmp_new, prefix)
        if backup_old.exists():
            shutil.rmtree(backup_old, ignore_errors=True)
        # Re-attach rollback-safe host/sandbox user data links after snapshot restore
        ensure_rollback_safe_user_data(prefix)
        return True, f"Restored {prefix.name} to snapshot '{chosen['name']}'."
    except OSError as exc:
        if backup_old.exists() and not prefix.exists():
            try:
                os.replace(backup_old, prefix)
            except OSError:
                pass
        shutil.rmtree(tmp_new, ignore_errors=True)
        return False, str(exc)


def _build_winver_registry_block(win_ver: str) -> str:
    prof = WINDOWS_VERSION_PROFILES.get(win_ver, WINDOWS_VERSION_PROFILES["win11"])
    disp_line = f'"DisplayVersion"="{prof["DisplayVersion"]}"\n' if prof.get("DisplayVersion") else ""
    return (
        "[HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows NT\\CurrentVersion]\n"
        f'"ProductName"="{prof["ProductName"]}"\n'
        f'"CurrentVersion"="{prof["CurrentVersion"]}"\n'
        f'"CurrentBuild"="{prof["CurrentBuild"]}"\n'
        f'"CurrentBuildNumber"="{prof["CurrentBuild"]}"\n'
        f'"CurrentMajorVersionNumber"=dword:{int(prof["Major"]):08x}\n'
        f'"CurrentMinorVersionNumber"=dword:{int(prof["Minor"]):08x}\n'
        f"{disp_line}"
        '"CSDVersion"=""\n'
    )


def sync_display_and_theme(
    runner: Dict[str, Any],
    env: Optional[Dict[str, str]] = None,
    prefix: Path = PREFIX_DIR,
    force: bool = False,
    theme_override: Optional[str] = None,
    win_ver: Optional[str] = None,
    use_wayland: Optional[bool] = None,
    dpi_mode: Optional[str] = None,
    allow_restart_wineserver: bool = False,
) -> Tuple[int, str]:
    """
    Keep the Wine prefix's DPI, Windows version profile, Graphics driver (Wayland/X11),
    font metric substitutions, and Goshawk Dark/Light theme synced on every launch.
    NEVER kills other running Windows apps in the same prefix unless explicitly requested.
    """
    if not runner.get("wine") or not (prefix / "drive_c").is_dir():
        return (96, "dark")

    settings = load_settings()
    target_dpi = detect_desktop_dpi()
    target_theme = theme_override if theme_override in ("dark", "light") else detect_desktop_theme_mode()
    target_winver = str(win_ver or settings.get("win_version") or "win11").strip().lower()
    if target_winver not in WINDOWS_VERSION_PROFILES:
        target_winver = "win11"
    target_wayland = should_use_wayland_driver(runner) if use_wayland is None else bool(use_wayland)
    target_dpi_mode = str(dpi_mode or settings.get("dpi_mode") or "auto").strip().lower()
    win8_scaling = 1 if (target_dpi_mode == "system" or (target_dpi_mode == "auto" and target_dpi >= 120)) else 0

    vdesk = str(settings.get("virtual_desktop") or "").strip()
    if vdesk and not re.fullmatch(r"\d{3,5}x\d{3,5}", vdesk):
        vdesk = ""

    state_file = prefix / ".goshawk_visual_state.json"
    active_scheme = ""
    kg = XDG_CONFIG_HOME / "kdeglobals"
    if kg.is_file():
        cp = configparser.RawConfigParser(interpolation=None)
        cp.optionxform = str
        try:
            cp.read(kg, encoding="utf-8")
            active_scheme = cp.get("General", "ColorScheme", fallback="").strip()
        except Exception:
            pass

    desired_state = {
        "dpi": target_dpi,
        "theme": target_theme,
        "color_scheme": active_scheme,
        "virtual_desktop": vdesk,
        "win_ver": target_winver,
        "wayland": target_wayland,
        "win8_scaling": win8_scaling,
        "reverse_bridge": 1,
        "v": 5,
    }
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

    gfx_driver = "wayland,x11" if target_wayland else "x11,wayland" if runner_supports_wayland(runner) else "x11"
    drivers_reg = (
        "[HKEY_CURRENT_USER\\Software\\Wine\\Drivers]\n"
        f'"Graphics"="{gfx_driver}"\n'
    )

    reg_content = f"""Windows Registry Editor Version 5.00

{_build_winver_registry_block(target_winver)}
[HKEY_CURRENT_USER\\Control Panel\\Desktop]
"FontSmoothing"="2"
"FontSmoothingType"=dword:00000002
"FontSmoothingGamma"=dword:00000578
"FontSmoothingOrientation"=dword:00000001
"LogPixels"=dword:{target_dpi:08x}
"Win8DpiScaling"=dword:{win8_scaling:08x}
"DpiScalingVer"=dword:00001018

[HKEY_CURRENT_USER\\Control Panel\\Desktop\\WindowMetrics]
"AppliedDPI"=dword:{target_dpi:08x}

[HKEY_LOCAL_MACHINE\\System\\CurrentControlSet\\Hardware Profiles\\Current\\Software\\Fonts]
"LogPixels"=dword:{target_dpi:08x}

{drivers_reg}
{_build_reverse_bridge_reg()}
{_build_theme_registry_block(target_theme)}
{FONT_REPLACEMENTS_REG}
{explorer_reg}
"""
    _apply_reg_text(runner, reg_env, reg_content)
    # Only restart wineserver if explicitly requested OR no user Windows app is running in this prefix
    if allow_restart_wineserver or not _is_prefix_busy(prefix):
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


_LAYER_ORDER = ("dotnet48", "webview2", "vcrun2022", "clean")
_USER_DATA_FOLDERS = ("Documents", "Downloads", "Pictures", "Music", "Videos", "Desktop")


def _prefix_user_profile_dir(prefix: Path) -> Optional[Path]:
    users_root = prefix / "drive_c" / "users"
    if not users_root.is_dir():
        return None
    me = os.environ.get("USER") or Path.home().name
    cand = users_root / me
    if cand.is_dir():
        return cand
    for child in sorted(users_root.iterdir()):
        if child.is_dir() and child.name.lower() not in ("public", "default", "all users"):
            return child
    return None


def ensure_rollback_safe_user_data(prefix: Path = PREFIX_DIR) -> List[str]:
    """
    Symlink Windows profile folders outside the prefix so Btrfs snapshot rollbacks
    never revert user documents or app saves. Default prefix links to Linux XDG home;
    isolated sandboxes link to ~/.local/share/goshawk-winapps/user_data/<sandbox>/.
    """
    prof = _prefix_user_profile_dir(prefix)
    if not prof:
        return []
    is_default = False
    try:
        is_default = prefix.resolve() == PREFIX_DIR.resolve()
    except OSError:
        pass
    linked: List[str] = []
    for folder in _USER_DATA_FOLDERS:
        dest = (Path.home() / folder) if is_default else (USER_DATA_DIR / prefix.name / folder)
        src = prof / folder
        try:
            dest.mkdir(parents=True, exist_ok=True)
            if src.is_symlink():
                if src.resolve() == dest.resolve():
                    linked.append(folder)
                    continue
                src.unlink(missing_ok=True)
            elif src.is_dir():
                # Safely migrate any existing files before replacing folder with symlink
                for item in list(src.iterdir()):
                    target_item = dest / item.name
                    if not target_item.exists():
                        shutil.move(str(item), str(target_item))
                # Only remove if emptied so we never discard conflicting user files
                if not any(src.iterdir()):
                    src.rmdir()
                else:
                    continue
            src.symlink_to(dest, target_is_directory=True)
            linked.append(folder)
        except OSError:
            continue
    return linked


def list_runtime_layers() -> List[Dict[str, Any]]:
    """Return all cached typed Btrfs runtime base layers."""
    if not RUNTIME_LAYERS_DIR.is_dir():
        return []
    out: List[Dict[str, Any]] = []
    for child in sorted(RUNTIME_LAYERS_DIR.iterdir()):
        meta = child / ".goshawk_layer.json"
        if child.is_dir() and meta.is_file():
            try:
                info = json.loads(meta.read_text(encoding="utf-8"))
                info["path"] = str(child)
                out.append(info)
            except Exception:
                continue
    return out


def promote_prefix_to_layer(
    prefix: Path,
    arch: str = "win64",
    layer_name: str = "clean",
    runtimes: Optional[List[str]] = None,
) -> Optional[Path]:
    """Save a clean runtime-ready prefix as a reusable typed Btrfs reflink layer."""
    if not _is_btrfs_path(prefix) or not (prefix / "drive_c").is_dir():
        return None
    clean_name = slugify(layer_name)
    if not clean_name:
        return None
    dest = RUNTIME_LAYERS_DIR / f"{arch}-{clean_name}"
    tmp_dest = RUNTIME_LAYERS_DIR / f".{arch}-{clean_name}.tmp-{os.getpid()}"
    try:
        RUNTIME_LAYERS_DIR.mkdir(parents=True, exist_ok=True)
        if tmp_dest.exists():
            shutil.rmtree(tmp_dest, ignore_errors=True)
        res = subprocess.run(
            ["cp", "-a", "--reflink=always", str(prefix), str(tmp_dest)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=45,
            check=False,
        )
        if res.returncode != 0:
            shutil.rmtree(tmp_dest, ignore_errors=True)
            return None
        (tmp_dest / ".goshawk_layer.json").write_text(
            json.dumps(
                {
                    "arch": arch,
                    "layer": clean_name,
                    "runtimes": sorted(set(runtimes or [])),
                    "created_at": int(time.time()),
                },
                indent=2,
            ),
            encoding="utf-8",
        )
        if dest.exists():
            shutil.rmtree(dest, ignore_errors=True)
        os.replace(tmp_dest, dest)
        return dest
    except OSError:
        shutil.rmtree(tmp_dest, ignore_errors=True)
        return None


def _pick_best_runtime_layer(arch: str, desired_runtimes: Optional[List[str]] = None) -> Optional[Path]:
    """Choose the closest matching Btrfs reflink base layer for a new isolated sandbox."""
    want = set(r.lower() for r in (desired_runtimes or []))
    candidates = [
        l for l in list_runtime_layers()
        if str(l.get("arch") or "win64") == arch and (Path(l["path"]) / "drive_c").is_dir()
    ]
    if candidates:
        best_score = -1
        best_path: Optional[Path] = None
        for item in candidates:
            have = set(str(r).lower() for r in (item.get("runtimes") or []))
            overlap = len(want & have)
            # Small bonus if layer strictly covers everything requested without bloat
            cover_bonus = 2 if (want and want.issubset(have)) else 0
            clean_bonus = 1 if (not want and item.get("layer") == "clean") else 0
            score = overlap * 10 + cover_bonus + clean_bonus
            if score > best_score:
                best_score = score
                best_path = Path(item["path"])
        if best_path is not None and (best_score > 0 or not want):
            return best_path
    golden_src = GOLDEN_PREFIX_DIR / arch
    if (golden_src / ".goshawk_prefix_meta.json").is_file() and (golden_src / "drive_c").is_dir():
        return golden_src
    return None


def ensure_prefix_ready(
    runner: Dict[str, Any],
    prefix: Path = PREFIX_DIR,
    arch: str = "win64",
    force: bool = False,
    desired_runtimes: Optional[List[str]] = None,
) -> bool:
    """
    Pre-warm a hidden Windows compatibility prefix completely silently (zero UI dialogs).
    On Btrfs, isolated sandboxes clone instantaneously from the best matching typed runtime layer
    (or golden clean base prefix) via reflink, and user folders stay linked outside rollbacks.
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

            # Fast path: on Btrfs, clone an isolated sandbox from best matching typed layer or golden base
            is_isolated = False
            try:
                is_isolated = (
                    prefix.resolve() != PREFIX_DIR.resolve()
                    and prefix.resolve() != (GOLDEN_PREFIX_DIR / arch).resolve()
                    and not prefix.resolve().is_relative_to(RUNTIME_LAYERS_DIR.resolve())
                )
            except OSError:
                pass
            golden_src = GOLDEN_PREFIX_DIR / arch
            layer_src = _pick_best_runtime_layer(arch, desired_runtimes) if is_isolated else None
            if (
                not force
                and is_isolated
                and _is_btrfs_path(prefix)
                and layer_src is not None
                and (layer_src / "drive_c").is_dir()
            ):
                tmp_clone = prefix.with_name(f".{prefix.name}.clone-{os.getpid()}")
                if tmp_clone.exists():
                    shutil.rmtree(tmp_clone, ignore_errors=True)
                cp_res = subprocess.run(
                    ["cp", "-a", "--reflink=always", str(layer_src), str(tmp_clone)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=30,
                    check=False,
                )
                if cp_res.returncode == 0 and (tmp_clone / "drive_c").is_dir():
                    (tmp_clone / ".goshawk_layer.json").unlink(missing_ok=True)
                    if prefix.exists():
                        shutil.rmtree(prefix, ignore_errors=True)
                    os.replace(tmp_clone, prefix)
                    ensure_rollback_safe_user_data(prefix)
                    sync_display_and_theme(runner, prefix=prefix, force=True)
                    return True
                shutil.rmtree(tmp_clone, ignore_errors=True)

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

            win_ver = str(load_settings().get("win_version") or "win11").strip().lower()
            base_reg = f"""Windows Registry Editor Version 5.00

{_build_winver_registry_block(win_ver)}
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

            dpi, theme = sync_display_and_theme(runner, env=env, prefix=prefix, force=True, win_ver=win_ver)
            ensure_rollback_safe_user_data(prefix)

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
                        "version": 4,
                        "runner": runner["kind"],
                        "arch": arch,
                        "dpi": dpi,
                        "theme": theme,
                        "win_ver": win_ver,
                        "ts": int(time.time()),
                    },
                    indent=2,
                ),
                encoding="utf-8",
            )

            # Save a clean golden reflink copy AND typed 'clean' layer on Btrfs
            if not is_isolated and _is_btrfs_path(prefix) and not (golden_src / ".goshawk_prefix_meta.json").is_file():
                try:
                    golden_src.parent.mkdir(parents=True, exist_ok=True)
                    tmp_g = golden_src.with_name(f".{arch}.tmp-{os.getpid()}")
                    if tmp_g.exists():
                        shutil.rmtree(tmp_g, ignore_errors=True)
                    g_res = subprocess.run(
                        ["cp", "-a", "--reflink=always", str(prefix), str(tmp_g)],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=30,
                        check=False,
                    )
                    if g_res.returncode == 0:
                        os.replace(tmp_g, golden_src)
                        promote_prefix_to_layer(golden_src, arch=arch, layer_name="clean", runtimes=[])
                    else:
                        shutil.rmtree(tmp_g, ignore_errors=True)
                except OSError:
                    pass
            return True
        finally:
            fcntl.flock(lf.fileno(), fcntl.LOCK_UN)


# ---------------------------------------------------------------------------
# PE Binary Scanner & Automatic Missing-Runtime Installer
# ---------------------------------------------------------------------------

def _rva_to_file_offset(rva: int, sections: List[Tuple[int, int, int, int]]) -> Optional[int]:
    """Translate a PE Relative Virtual Address (RVA) to a raw file offset using section headers."""
    for va, vsize, raw_off, raw_size in sections:
        span = max(vsize, raw_size)
        if va <= rva < va + span:
            off = raw_off + (rva - va)
            return off if off >= 0 else None
    return None


def _parse_pe_tables(file_path: Path) -> Dict[str, Any]:
    """
    Pure-Python PE32 / PE32+ parser extracting:
      - arch ('win32' | 'win64' | 'unknown')
      - is_clr (bool, Data Directory #14)
      - imported_dlls (Data Directory #1 Import Table)
      - delay_imports (Data Directory #13 Delay-Load Import Table)
      - manifest_xml (RT_MANIFEST type 24 from Resource Directory #2)
      - require_admin (from manifest requestedExecutionLevel)
      - subsystem (GUI=2, CUI=3, Native=1)
    """
    out: Dict[str, Any] = {
        "arch": "unknown",
        "is_clr": False,
        "imported_dlls": [],
        "delay_imports": [],
        "manifest_xml": "",
        "require_admin": False,
        "subsystem": 0,
    }
    try:
        file_size = file_path.stat().st_size
        with file_path.open("rb") as fh:
            mz = fh.read(min(file_size, 4096))
            if len(mz) < 0x40 or mz[:2] != b"MZ":
                return out
            pe_off = struct.unpack_from("<I", mz, 0x3C)[0]
            if pe_off + 24 > file_size:
                return out
            fh.seek(pe_off)
            coff = fh.read(24)
            if len(coff) < 24 or coff[:4] != b"PE\x00\x00":
                return out

            machine = struct.unpack_from("<H", coff, 4)[0]
            num_sections = struct.unpack_from("<H", coff, 6)[0]
            opt_size = struct.unpack_from("<H", coff, 20)[0]
            if machine == 0x014C:
                out["arch"] = "win32"
            elif machine == 0x8664:
                out["arch"] = "win64"

            opt = fh.read(min(opt_size, 512))
            if len(opt) < 28:
                return out
            opt_magic = struct.unpack_from("<H", opt, 0)[0]
            is_pe32_plus = opt_magic == 0x20B
            if len(opt) >= 70:
                out["subsystem"] = struct.unpack_from("<H", opt, 68)[0]

            dd_off = 112 if is_pe32_plus else 96 if opt_magic == 0x10B else 0
            data_dirs: List[Tuple[int, int]] = []
            if dd_off and dd_off < len(opt):
                num_rva = struct.unpack_from("<I", opt, dd_off - 4)[0]
                for i in range(min(num_rva, 16)):
                    pos = dd_off + i * 8
                    if pos + 8 <= len(opt):
                        data_dirs.append(struct.unpack_from("<II", opt, pos))
                    else:
                        break

            # CLR Runtime Header (#14)
            if len(data_dirs) > 14 and data_dirs[14][0] != 0 and data_dirs[14][1] > 0:
                out["is_clr"] = True

            # Read section headers (up to 64 sections)
            sec_table_off = pe_off + 24 + opt_size
            fh.seek(sec_table_off)
            sec_raw = fh.read(min(num_sections, 64) * 40)
            sections: List[Tuple[int, int, int, int]] = []
            for i in range(len(sec_raw) // 40):
                base = i * 40
                vsize, va, raw_size, raw_off = struct.unpack_from("<IIII", sec_raw, base + 8)
                sections.append((va, vsize, raw_off, raw_size))

            def _read_cstr_at(file_off: int, limit: int = 128) -> str:
                if file_off < 0 or file_off >= file_size:
                    return ""
                fh.seek(file_off)
                chunk = fh.read(min(limit, file_size - file_off))
                nul = chunk.find(b"\x00")
                if nul != -1:
                    chunk = chunk[:nul]
                try:
                    return chunk.decode("ascii", errors="ignore").strip().lower()
                except Exception:
                    return ""

            # Import Directory Table (#1)
            imported: List[str] = []
            if len(data_dirs) > 1 and data_dirs[1][0] != 0:
                imp_off = _rva_to_file_offset(data_dirs[1][0], sections)
                if imp_off is not None and imp_off < file_size:
                    fh.seek(imp_off)
                    imp_data = fh.read(min(max(data_dirs[1][1], 4096), 65536, file_size - imp_off))
                    for i in range(len(imp_data) // 20):
                        orig_thunk, _ts, _fwd, name_rva, first_thunk = struct.unpack_from("<IIIII", imp_data, i * 20)
                        if orig_thunk == 0 and name_rva == 0 and first_thunk == 0:
                            break
                        name_off = _rva_to_file_offset(name_rva, sections)
                        if name_off is not None:
                            dll_name = _read_cstr_at(name_off)
                            if dll_name and (dll_name.endswith(".dll") or dll_name.endswith(".sys") or dll_name.endswith(".exe")):
                                if dll_name not in imported:
                                    imported.append(dll_name)
            out["imported_dlls"] = imported

            # Delay-Load Import Directory (#13)
            delay_imported: List[str] = []
            if len(data_dirs) > 13 and data_dirs[13][0] != 0:
                d_off = _rva_to_file_offset(data_dirs[13][0], sections)
                if d_off is not None and d_off < file_size:
                    fh.seek(d_off)
                    d_data = fh.read(min(max(data_dirs[13][1], 2048), 32768, file_size - d_off))
                    for i in range(len(d_data) // 32):
                        attrs, dll_name_rva, _mod_h, _iat, _int, _biat, _uiat, _ts = struct.unpack_from("<IIIIIIII", d_data, i * 32)
                        if dll_name_rva == 0:
                            break
                        if attrs & 1:
                            name_off = _rva_to_file_offset(dll_name_rva, sections)
                            if name_off is not None:
                                dll_name = _read_cstr_at(name_off)
                                if dll_name and dll_name not in delay_imported:
                                    delay_imported.append(dll_name)
            out["delay_imports"] = delay_imported

            # Resource Directory (#2) -> RT_MANIFEST (Type 24)
            if len(data_dirs) > 2 and data_dirs[2][0] != 0:
                rsrc_rva = data_dirs[2][0]
                rsrc_off = _rva_to_file_offset(rsrc_rva, sections)
                if rsrc_off is not None and rsrc_off + 16 < file_size:
                    def _find_manifest(dir_off: int, depth: int) -> Optional[Tuple[int, int]]:
                        if depth > 3 or dir_off + 16 > file_size:
                            return None
                        fh.seek(dir_off)
                        hdr = fh.read(16)
                        if len(hdr) < 16:
                            return None
                        n_named = struct.unpack_from("<H", hdr, 12)[0]
                        n_id = struct.unpack_from("<H", hdr, 14)[0]
                        total = min(n_named + n_id, 128)
                        entries = fh.read(total * 8)
                        for idx in range(len(entries) // 8):
                            name_or_id, offset_to_data = struct.unpack_from("<II", entries, idx * 8)
                            if depth == 0 and name_or_id != 24:  # RT_MANIFEST = 24
                                continue
                            is_dir = bool(offset_to_data & 0x80000000)
                            rel = offset_to_data & 0x7FFFFFFF
                            if is_dir:
                                hit = _find_manifest(rsrc_off + rel, depth + 1)
                                if hit:
                                    return hit
                            else:
                                data_entry_off = rsrc_off + rel
                                if data_entry_off + 8 <= file_size:
                                    fh.seek(data_entry_off)
                                    de = fh.read(8)
                                    if len(de) == 8:
                                        return struct.unpack_from("<II", de, 0)
                        return None

                    hit = _find_manifest(rsrc_off, 0)
                    if hit:
                        m_rva, m_size = hit
                        m_off = _rva_to_file_offset(m_rva, sections)
                        if m_off is not None and 0 < m_size <= 65536 and m_off + m_size <= file_size:
                            fh.seek(m_off)
                            m_bytes = fh.read(m_size)
                            xml_text = m_bytes.decode("utf-8", errors="ignore").strip("\x00 \r\n\t")
                            out["manifest_xml"] = xml_text
                            low_xml = xml_text.lower()
                            if "requireadministrator" in low_xml:
                                out["require_admin"] = True
    except Exception:
        pass
    return out


def inspect_pe_requirements(file_path: Path) -> Dict[str, Any]:
    """
    Accurate PE inspection combining real Import Table / Delay-Load / Manifest XML parsing
    with fast installer-stub heuristics to detect architecture, required runtimes,
    installer packager, DirectX/gaming profile, and Mockingbird VM escalation signals.
    """
    result: Dict[str, Any] = {
        "arch": "unknown",
        "is_clr": False,
        "runtimes": [],
        "imported_dlls": [],
        "delay_imports": [],
        "packager": "",
        "require_admin": False,
        "require_vm": False,
        "vm_reason": "",
        "dx_or_gaming": False,
    }
    if not file_path.is_file():
        return result

    ext = file_path.suffix.lower()
    low_name = file_path.name.lower()
    needed: Set[str] = set()

    if ext == ".exe":
        pe = _parse_pe_tables(file_path)
        result["arch"] = pe["arch"]
        result["is_clr"] = pe["is_clr"]
        result["imported_dlls"] = pe["imported_dlls"]
        result["delay_imports"] = pe["delay_imports"]
        result["require_admin"] = pe["require_admin"]

    try:
        file_size = file_path.stat().st_size
        with file_path.open("rb") as fh:
            head = fh.read(min(file_size, 2_500_000))
            tail = b""
            if file_size > 2_500_000:
                fh.seek(max(0, file_size - 512_000))
                tail = fh.read(512_000)
        blob_low = (head + tail).lower()
    except OSError:
        blob_low = b""

    all_dlls: Set[str] = set(result["imported_dlls"]) | set(result["delay_imports"])
    is_installer_stub = False

    # Identify common installer packagers & frameworks
    if b"nullsoftinst" in blob_low or b"nsis" in blob_low[:200000]:
        result["packager"] = "nsis"
        is_installer_stub = True
    elif b"inno setup" in blob_low:
        result["packager"] = "inno"
        is_installer_stub = True
    elif b"installshield" in blob_low:
        result["packager"] = "installshield"
        is_installer_stub = True
    elif ext == ".msi" or b"wix toolset" in blob_low:
        result["packager"] = "msi"
        is_installer_stub = True
    elif b"pyi-windows-manifest" in blob_low or b"_mei" in blob_low:
        result["packager"] = "pyinstaller"
    elif b"electron" in blob_low and (b"ffmpeg.dll" in all_dlls or b"libegl.dll" in all_dlls or b"asar" in blob_low):
        result["packager"] = "electron"

    # High-confidence checks from actual PE Import & Delay-Load Tables first
    vc_dlls = {"vcruntime140.dll", "vcruntime140_1.dll", "msvcp140.dll", "concrt140.dll", "mfc140u.dll", "vcomp140.dll"}
    if all_dlls & vc_dlls:
        needed.add("vcrun2022")
    if "gdiplus.dll" in all_dlls:
        needed.add("gdiplus")
    if "d3dcompiler_47.dll" in all_dlls:
        needed.add("d3dcompiler_47")
    if "webview2loader.dll" in all_dlls:
        needed.add("webview2")
    if "mscoree.dll" in all_dlls or result["is_clr"]:
        result["is_clr"] = True

    dx_dlls = {"d3d9.dll", "d3d10.dll", "d3d11.dll", "d3d12.dll", "dxgi.dll", "vulkan-1.dll", "xinput1_3.dll", "xinput1_4.dll"}
    if all_dlls & dx_dlls:
        result["dx_or_gaming"] = True

    # Kernel driver imports or known VM-required suites
    if all_dlls & KERNEL_DRIVER_IMPORTS or pe_has_native_subsystem(file_path):
        result["require_vm"] = True
        drv = sorted(all_dlls & KERNEL_DRIVER_IMPORTS)
        result["vm_reason"] = f"Imports Windows kernel driver module ({', '.join(drv[:2])})" if drv else "Uses Windows Native kernel subsystem"
    else:
        for pat, reason in KNOWN_VM_REQUIRED_HINTS:
            if pat in low_name or (len(pat) >= 7 and pat.encode("ascii") in blob_low):
                # Avoid false positives on small unrelated tools mentioning office/adobe strings in URLs
                if pat in low_name or pat in ("easyanticheat", "battleye", "vgk.sys"):
                    result["require_vm"] = True
                    result["vm_reason"] = reason
                    break

    # Installer-stub / body-hint fallback when PE tables are only the bootstrap stub
    if is_installer_stub or not all_dlls:
        if any(tok in blob_low for tok in (b"vcruntime140.dll", b"vcruntime140_1.dll", b"msvcp140.dll", b"vcredist")):
            needed.add("vcrun2022")
        if b"gdiplus.dll" in blob_low:
            needed.add("gdiplus")
        if b"d3dcompiler_47.dll" in blob_low:
            needed.add("d3dcompiler_47")
        if any(tok in blob_low for tok in (b"webview2loader.dll", b"microsoftedgewebview2", b"embeddedbrowserwebview")):
            needed.add("webview2")

    # Detect Microsoft .NET Framework 4.8 requirement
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


def pe_has_native_subsystem(file_path: Path) -> bool:
    if file_path.suffix.lower() != ".exe":
        return False
    try:
        with file_path.open("rb") as fh:
            mz = fh.read(0x80)
            if len(mz) < 0x40 or mz[:2] != b"MZ":
                return False
            pe_off = struct.unpack_from("<I", mz, 0x3C)[0]
            fh.seek(pe_off + 24 + 68)
            raw = fh.read(2)
            if len(raw) == 2:
                return struct.unpack_from("<H", raw, 0)[0] == 1  # IMAGE_SUBSYSTEM_NATIVE
    except Exception:
        pass
    return False


def _load_runtime_records(prefix: Path) -> Dict[str, Any]:
    marker_file = prefix / ".goshawk_runtimes.json"
    if marker_file.is_file():
        try:
            parsed = json.loads(marker_file.read_text(encoding="utf-8"))
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass
    return {}


def _is_runtime_installed(prefix: Path, runtime_id: str) -> bool:
    sys32 = prefix / "drive_c" / "windows" / "system32"
    syswow = prefix / "drive_c" / "windows" / "syswow64"
    recorded = _load_runtime_records(prefix)
    entry = recorded.get(runtime_id)

    # Backwards-compatible check: NEVER treat legacy "attempted" or "failed" as installed!
    if entry == "installed" or (isinstance(entry, dict) and entry.get("status") == "installed"):
        # Verify key files still exist before trusting marker blindly
        if runtime_id == "dotnet48":
            return _has_real_dotnet4(prefix)
        if runtime_id == "vcrun2022":
            return (sys32 / "vcruntime140.dll").is_file() or (syswow / "vcruntime140.dll").is_file()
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


def _should_retry_runtime(prefix: Path, runtime_id: str, force: bool = False) -> bool:
    """Allow retrying previously failed runtimes with bounded backoff (fixes permanent 'attempted' lockout)."""
    if force:
        return True
    entry = _load_runtime_records(prefix).get(runtime_id)
    if not isinstance(entry, dict):
        # Legacy string "attempted" is ALWAYS eligible for retry now
        return True
    if entry.get("status") == "installed":
        return False
    attempts = int(entry.get("attempts", 0))
    last_ts = float(entry.get("last_attempt", 0))
    # Backoff only after 3 consecutive failures within 10 minutes
    if attempts >= 3 and (time.time() - last_ts) < 600:
        return False
    return True


def _record_runtime_state(prefix: Path, runtime_id: str, status: str, error: str = "") -> None:
    marker_file = prefix / ".goshawk_runtimes.json"
    data = _load_runtime_records(prefix)
    prev = data.get(runtime_id)
    prev_attempts = int(prev.get("attempts", 0)) if isinstance(prev, dict) else 0
    if status == "installed":
        data[runtime_id] = {
            "status": "installed",
            "attempts": prev_attempts + 1,
            "last_attempt": int(time.time()),
        }
    else:
        data[runtime_id] = {
            "status": "failed",
            "attempts": prev_attempts + 1,
            "last_attempt": int(time.time()),
            "error": error[:200],
        }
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
        _record_runtime_state(prefix, "webview2", "failed", "curl or wine unavailable")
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
            _record_runtime_state(prefix, "webview2", "failed", f"download failed (rc={proc.returncode})")
            return False

    env = build_wine_env(runner, headless=False, prefix=prefix, allow_downloads=True, allow_mscoree=True, allow_mshtml=True)
    proc = subprocess.run(
        [runner["wine"], str(setup_exe), "/silent", "/install"],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=240,
        check=False,
    )
    ok = proc.returncode == 0 or _is_runtime_installed(prefix, "webview2")
    _record_runtime_state(prefix, "webview2", "installed" if ok else "failed", "" if ok else f"installer rc={proc.returncode}")
    return ok


def install_runtime_components(
    runner: Dict[str, Any],
    components: List[str],
    prefix: Path = PREFIX_DIR,
    show_ui: bool = True,
) -> bool:
    """Install one or more Windows runtime components with automatic Btrfs pre-install snapshot."""
    if not components:
        return True

    # On Btrfs, snapshot the prefix before mutating it with winetricks / dotnet48
    if not _is_prefix_busy(prefix):
        snapshot_prefix_reflink(prefix, snap_name="pre-runtime", reason="auto-runtime", max_keep=4)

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
                env = build_wine_env(runner, headless=False, prefix=prefix, allow_downloads=True, allow_mscoree=True, allow_mshtml=True)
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
                            stderr=subprocess.PIPE,
                            text=True,
                            timeout=timeout_sec,
                            check=False,
                        )
                        if proc.returncode == 0:
                            _record_runtime_state(prefix, verb, "installed")
                        else:
                            err_tail = (proc.stderr or "")[-180:].strip()
                            _record_runtime_state(prefix, verb, "failed", err_tail or f"rc={proc.returncode}")
                            all_ok = False
                    except Exception as exc:
                        _record_runtime_state(prefix, verb, "failed", str(exc))
                        all_ok = False
            else:
                all_ok = False

        if "webview2" in components:
            if show_ui:
                popup.update("Installing Microsoft Edge WebView2 Runtime (one-time setup)...")
            if not install_webview2_runtime(runner, prefix=prefix):
                all_ok = False

        # Re-apply Windows version + DPI + Dark/Light theme after runtime installs (dotnet48 can reset winver/DPI)
        sync_display_and_theme(runner, prefix=prefix, force=True)
        # Cache newly installed heavy runtime layers on Btrfs when prefix has no user apps yet
        if all_ok and _is_btrfs_path(prefix):
            try:
                is_layer_prefix = prefix.resolve().is_relative_to(RUNTIME_LAYERS_DIR.resolve())
            except OSError:
                is_layer_prefix = False
            if not is_layer_prefix:
                installed_keys = [k for k in ("dotnet48", "webview2", "vcrun2022") if _is_runtime_installed(prefix, k)]
                p_arch = _prefix_arch(prefix, "win64")
                for layer_key in _LAYER_ORDER:
                    if layer_key in installed_keys and not (RUNTIME_LAYERS_DIR / f"{p_arch}-{layer_key}" / ".goshawk_layer.json").is_file():
                        promote_prefix_to_layer(prefix, arch=p_arch, layer_name=layer_key, runtimes=installed_keys)
                        break
    finally:
        if show_ui:
            popup.close()

    return all_ok


def ensure_detected_runtimes(
    runner: Dict[str, Any],
    target_path: Path,
    prefix: Path = PREFIX_DIR,
    force_retry: bool = False,
    show_ui: bool = True,
) -> List[str]:
    """Scan target .exe/.msi and silently install any missing required runtimes (retrying past failures)."""
    settings = load_settings()
    if settings.get("auto_runtimes") is False:
        return []
    if not shutil.which("winetricks"):
        return []

    info = inspect_pe_requirements(target_path)
    missing = [
        r for r in info.get("runtimes", [])
        if not _is_runtime_installed(prefix, r) and _should_retry_runtime(prefix, r, force=force_retry)
    ]
    if not missing:
        return []

    # If dotnet48 is needed, include xmllite + corefonts so WinForms/WPF apps render crisply
    if "dotnet48" in missing:
        for extra in ("gdiplus", "xmllite", "corefonts"):
            if extra not in missing and not _is_runtime_installed(prefix, extra) and _should_retry_runtime(prefix, extra, force=force_retry):
                missing.append(extra)

    install_runtime_components(runner, missing, prefix=prefix, show_ui=show_ui)
    return missing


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
        extra_classes = [
            str(c).strip().lower()
            for c in (info.get("extra_wm_classes") or [])
            if str(c).strip()
        ]
        all_classes = list(dict.fromkeys([c for c in [wm_class, *extra_classes] if c]))
        if not all_classes:
            continue
        app_label = str(info.get("name") or all_classes[0]).strip()
        for idx, cls in enumerate(all_classes):
            rid = desktop_stem if idx == 0 else f"{desktop_stem}-alt{idx}"
            desired[rid] = {
                "Description": f"Goshawk Windows App Icon ({app_label})",
                "desktopfile": desktop_stem,
                "desktopfilerule": "2",
                "wmclass": cls,
                "wmclasscomplete": "false" if idx > 0 else "true",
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


def _ext_to_mime(ext: str) -> str:
    ext_low = ext.lower()
    if ext_low in BLOCKED_FILE_EXTS or not re.fullmatch(r"\.[a-z0-9]{1,12}", ext_low):
        return ""
    if ext_low in EXTRA_EXT_MIMES:
        return EXTRA_EXT_MIMES[ext_low]
    guessed, _enc = mimetypes.guess_type(f"sample{ext_low}")
    return guessed or ""


def _parse_registry_shell_associations(prefix: Path) -> Tuple[Dict[str, Set[str]], Dict[str, Set[str]]]:
    """
    Parse Wine prefix system.reg / user.reg for safe HKCR file extensions and custom URI schemes.
    Returns (exe_name_lower -> set of mime types, exe_name_lower -> set of x-scheme-handler/*).
    """
    ext_mimes: Dict[str, Set[str]] = {}
    uri_handlers: Dict[str, Set[str]] = {}
    ext_to_progid: Dict[str, str] = {}
    progid_to_exe: Dict[str, str] = {}
    scheme_to_exe: Dict[str, str] = {}

    def _extract_exe(raw_cmd: str) -> str:
        cmd = raw_cmd.replace("\\\\", "\\").replace('\\"', '"')
        m = re.search(r"([A-Za-z0-9 _\-.()]+\.exe)\b", cmd, re.IGNORECASE)
        return m.group(1).strip().lower() if m else ""

    for reg_file in (prefix / "system.reg", prefix / "user.reg"):
        if not reg_file.is_file():
            continue
        try:
            text = reg_file.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for blk in re.split(r"(?m)^\[", text):
            hdr_end = blk.find("]")
            if hdr_end == -1:
                continue
            hdr = blk[:hdr_end].lower()
            if "software\\\\classes\\\\" not in hdr:
                continue
            sub = hdr.split("software\\\\classes\\\\", 1)[1].split(" ", 1)[0]
            # Extension -> ProgID mapping
            if sub.startswith(".") and "\\\\" not in sub:
                m_def = re.search(r'@="((?:\\.|[^"\\])*)"', blk)
                if m_def:
                    ext_to_progid[sub] = m_def.group(1).strip().lower()
            # ProgID or URI scheme shell\open\command
            if sub.endswith("\\\\shell\\\\open\\\\command"):
                owner = sub[: -len("\\\\shell\\\\open\\\\command")]
                m_def = re.search(r'@="((?:\\.|[^"\\])*)"', blk)
                if not m_def:
                    continue
                exe_name = _extract_exe(m_def.group(1))
                if not exe_name:
                    continue
                progid_to_exe[owner] = exe_name
                if re.fullmatch(r"[a-z][a-z0-9+\-.]{1,31}", owner) and owner not in BLOCKED_URI_SCHEMES:
                    scheme_to_exe[owner] = exe_name
            elif "\\\\" not in sub and '"url protocol"=' in blk.lower():
                if sub not in scheme_to_exe and sub not in BLOCKED_URI_SCHEMES:
                    scheme_to_exe.setdefault(sub, "")

    for ext, progid in ext_to_progid.items():
        exe_name = progid_to_exe.get(progid)
        if not exe_name:
            continue
        mime = _ext_to_mime(ext)
        if mime:
            ext_mimes.setdefault(exe_name, set()).add(mime)

    for scheme, exe_name in scheme_to_exe.items():
        if exe_name and scheme not in BLOCKED_URI_SCHEMES:
            uri_handlers.setdefault(exe_name, set()).add(f"x-scheme-handler/{scheme}")

    return ext_mimes, uri_handlers


def _derive_extra_wm_classes(target_exe: Path, app_name: str) -> List[str]:
    """Guess secondary WM_CLASS values emitted by Electron/launcher/multi-process Windows apps."""
    extras: List[str] = []
    stem = target_exe.stem.lower()
    if stem and stem not in extras:
        extras.append(stem)
    clean_app = re.sub(r"[^a-z0-9]+", "", app_name.lower())
    if clean_app and len(clean_app) >= 3 and clean_app != stem:
        extras.append(clean_app)
    return extras


def sync_all_apps(notify_new: bool = True, post_install_scan: bool = False) -> List[Dict[str, Any]]:
    """
    Scan all active prefixes (shared + isolated sandboxes), create clean All Apps .desktop
    launchers with StartupWMClass, %F Linux file passing, exported HKCR file & URI MimeTypes,
    high-resolution extracted icons, KWin dock rules, and clutter cleanup.
    """
    APPS_DIR.mkdir(parents=True, exist_ok=True)
    reg = load_registry()
    newly_added: List[Dict[str, Any]] = []
    active_slugs: Set[str] = set()
    runner_for_postscan: Optional[Dict[str, Any]] = None

    for prefix in all_active_prefixes():
        is_isolated = prefix.resolve() != PREFIX_DIR.resolve()
        arch = _prefix_arch(prefix, "win64")
        ext_mimes_map, uri_handlers_map = _parse_registry_shell_associations(prefix)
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
            extra_wm_classes = _derive_extra_wm_classes(resolved_target, app_name)
            categories = guess_categories(app_name)

            # Export HKCR file associations + URI scheme handlers (never hijacks defaults; enables "Open With...")
            exe_key = resolved_target.name.lower()
            mime_list = sorted(ext_mimes_map.get(exe_key, set()) | uri_handlers_map.get(exe_key, set()))
            mime_line = f"MimeType={';'.join(mime_list)};\n" if mime_list else ""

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
                f"{mime_line}"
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
                "extra_wm_classes": extra_wm_classes,
                "mime_types": mime_list,
                "kind": "isolated" if is_isolated else "installed",
                "prefix": str(prefix),
                "arch": arch,
                "isolated": is_isolated,
            }
            reg[slug] = entry
            if is_new:
                newly_added.append(entry)
                # Post-install PE scan on the REAL installed .exe (catches deps hidden inside NSIS/Inno payloads!)
                if post_install_scan and resolved_target.suffix.lower() == ".exe":
                    if runner_for_postscan is None:
                        runner_for_postscan = detect_runner()
                    if runner_for_postscan["kind"] != "none":
                        ensure_detected_runtimes(runner_for_postscan, resolved_target, prefix=prefix, show_ui=True)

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
        "extra_wm_classes": _derive_extra_wm_classes(resolved, app_name),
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
# Real Windows Uninstaller (Exact / Token-Scored Matching)
# ---------------------------------------------------------------------------

def _tokenize_app_name(text: str) -> Set[str]:
    cleaned = re.sub(r"\b(x64|x86|64-bit|32-bit|version|v?\d+(?:\.\d+)*)\b", " ", text.lower())
    return {tok for tok in re.split(r"[^a-z0-9]+", cleaned) if len(tok) >= 2}


def _find_uninstall_command(prefix: Path, app_name: str, target_exe: Optional[Path]) -> Optional[str]:
    """Search the Wine prefix registry and install folder using strict exact/token-scored matching."""
    name_low = re.sub(r"\s+", " ", app_name.lower().strip())
    name_tokens = _tokenize_app_name(name_low)
    target_parent_low = str(target_exe.parent.name).lower() if target_exe and target_exe.parent else ""
    best_score = 0.0
    best_cmd: Optional[str] = None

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
            disp = re.sub(r"\s+", " ", m_disp.group(1).strip().lower())
            m_quiet = re.search(r'"QuietUninstallString"="((?:\\.|[^"\\])*)"', blk)
            m_unins = re.search(r'"UninstallString"="((?:\\.|[^"\\])*)"', blk)
            raw_cmd = (m_quiet or m_unins).group(1) if (m_quiet or m_unins) else ""
            if not raw_cmd:
                continue

            cmd_clean = raw_cmd.replace("\\\\", "\\").replace('\\"', '"')
            score = 0.0
            if disp == name_low:
                score = 1.0
            elif name_tokens:
                disp_tokens = _tokenize_app_name(disp)
                if disp_tokens:
                    overlap = len(name_tokens & disp_tokens)
                    union = len(name_tokens | disp_tokens)
                    jaccard = overlap / union if union else 0.0
                    # Penalize partial mismatch like "App" vs "App Pro Helper"
                    if disp_tokens == name_tokens:
                        score = 0.95
                    elif jaccard >= 0.72:
                        score = jaccard
            # Boost strongly if uninstall command points into the exact same install folder
            if target_parent_low and len(target_parent_low) >= 3 and target_parent_low in cmd_clean.lower():
                score = min(1.0, score + 0.35)

            if score >= 0.72 and score > best_score:
                best_score = score
                best_cmd = cmd_clean

    if best_cmd:
        return best_cmd

    # Fallback: check for Inno Setup / NSIS unins*.exe inside the app's exact install folder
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


def load_recipes() -> Dict[str, Any]:
    if RECIPES_FILE.is_file():
        try:
            data = json.loads(RECIPES_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    return {}


def save_recipes(data: Dict[str, Any]) -> None:
    try:
        BASE_DIR.mkdir(parents=True, exist_ok=True)
        tmp = RECIPES_FILE.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
        os.replace(tmp, RECIPES_FILE)
    except OSError:
        pass


def recipe_key_for_file(file_path: Path) -> str:
    return file_path.name.lower().strip()


def get_app_recipe(file_path: Path) -> Dict[str, Any]:
    recipes = load_recipes()
    entry = recipes.get(recipe_key_for_file(file_path))
    return dict(entry) if isinstance(entry, dict) else {}


def update_app_recipe(file_path: Path, updates: Dict[str, Any]) -> None:
    recipes = load_recipes()
    key = recipe_key_for_file(file_path)
    cur = recipes.get(key) if isinstance(recipes.get(key), dict) else {}
    cur.update(updates)
    cur["updated_ts"] = int(time.time())
    recipes[key] = cur
    save_recipes(recipes)


def find_ready_mockingbird_vm() -> Optional[Dict[str, Any]]:
    """Detect whether a usable Windows VM exists in Mockingbird for seamless escalation."""
    vms_dir = XDG_DATA_HOME / "mockingbird" / "vms"
    if not vms_dir.is_dir():
        return None
    for entry in sorted(vms_dir.iterdir()):
        meta = entry / "vm.json"
        disk = entry / "disk.qcow2"
        if not entry.is_dir() or not meta.is_file() or not disk.is_file():
            continue
        try:
            data = json.loads(meta.read_text(encoding="utf-8"))
            if str(data.get("os_type", "")).lower() == "windows":
                # Consider installed if virtual disk grew past 1 GB (fresh empty qcow2 is <1 MB)
                if disk.stat().st_size >= 1024 * 1024 * 1024:
                    return data
        except Exception:
            continue
    return None


def escalate_to_mockingbird(target: Path, reason: str = "", interactive: bool = True) -> bool:
    """Offer or hand off a Windows file directly to Mockingbird Coherence VM."""
    mb_bin = shutil.which("mockingbird") or (
        "/usr/local/bin/mockingbird" if os.path.isfile("/usr/local/bin/mockingbird") else ""
    )
    if not mb_bin:
        return False

    vm = find_ready_mockingbird_vm()
    if not vm:
        if interactive and shutil.which("notify-send"):
            notify_user(
                "Windows VM Recommended",
                f"{target.name}: {reason or 'This app needs native Windows.'} Open Mockingbird to set up a Windows VM.",
            )
        return False

    should_launch = True
    if interactive and (os.environ.get("DISPLAY") or os.environ.get("WAYLAND_DISPLAY")) and shutil.which("kdialog"):
        msg = (
            f"{target.name} may run much better inside your Mockingbird Windows VM ({vm.get('name', 'Windows')}).\n\n"
            f"Reason: {reason or 'Detected Wine incompatibility.'}\n\n"
            "Open it seamlessly in Mockingbird Coherence now?"
        )
        res = subprocess.run(
            ["kdialog", "--title", "Goshawk Windows Compatibility", "--yesno", msg],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        should_launch = res.returncode == 0

    if not should_launch:
        return False

    subprocess.Popen(
        [mb_bin, str(target.resolve())],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
    )
    update_app_recipe(target, {"route": "vm", "vm_reason": reason or "escalated after Wine error"})
    return True


def should_suggest_xwayland(target_path: Optional[Path], pe_info: Optional[Dict[str, Any]] = None) -> bool:
    """
    Flag apps known to hit sharp edges under winewayland.drv (tray-heavy shells,
    embedded Chromium/WebView2 popups, OLE drag-and-drop/installer hosts) so they
    default cleanly to XWayland unless the user explicitly forces Wayland.
    """
    info = pe_info or {}
    if info.get("packager") in ("electron",):
        return True
    name_low = target_path.name.lower() if target_path else ""
    if any(k in name_low for k in ("webview", "cef", "edgeupdate", "teams", "slack", "discord", "obsidian", "dropbox", "onedrive")):
        return True
    imports = set(str(d).lower() for d in (info.get("imported_dlls") or []))
    if "webview2loader.dll" in imports or ("ole32.dll" in imports and "shdocvw.dll" in imports):
        return True
    return False


def diagnose_wine_failure(log_text: str, target_path: Optional[Path] = None) -> Dict[str, Any]:
    """
    Parse Wine error output captured in our ring buffer and return structured diagnosis:
      - missing_runtimes: List[str] to auto-install
      - missing_dlls: List[str]
      - unblock_mscoree: bool
      - unblock_mshtml: bool
      - wayland_issue: bool
      - suggest_vm: bool
      - reason: str
    """
    low = (log_text or "").lower()
    missing_dlls: List[str] = []
    missing_runtimes: Set[str] = set()
    unblock_mscoree = False
    unblock_mshtml = False
    wayland_issue = False
    suggest_vm = False
    reasons: List[str] = []

    for m in re.finditer(r"import_dll\s+loading file\s+l?\"?([a-z0-9_.\-]+\.dll)\"?", low):
        dll = m.group(1)
        if dll not in missing_dlls:
            missing_dlls.append(dll)
    for m in re.finditer(r"failed to load module\s+\"?([a-z0-9_.\-]+\.dll)\"?", low):
        dll = m.group(1)
        if dll not in missing_dlls:
            missing_dlls.append(dll)

    for dll in missing_dlls:
        if any(k in dll for k in ("vcruntime140", "msvcp140", "concrt140", "mfc140", "vcomp140")):
            missing_runtimes.add("vcrun2022")
        elif "gdiplus" in dll:
            missing_runtimes.add("gdiplus")
        elif "d3dcompiler_47" in dll:
            missing_runtimes.add("d3dcompiler_47")
        elif "webview2" in dll:
            missing_runtimes.add("webview2")
        elif "mscoree" in dll:
            unblock_mscoree = True
            missing_runtimes.add("dotnet48")
        elif "mshtml" in dll:
            unblock_mshtml = True

    if "mscoree" in low and ("not found" in low or "disabled" in low or "failed" in low):
        unblock_mscoree = True
        missing_runtimes.add("dotnet48")
        reasons.append("Needs .NET runtime (mscoree)")
    if "mshtml" in low and ("not found" in low or "disabled" in low):
        unblock_mshtml = True
        reasons.append("Needs embedded HTML engine (mshtml/Gecko)")
    if any(k in low for k in ("err:waylanddrv", "wayland_surface", "xdg_wm_base", "wl_display", "winewayland")):
        wayland_issue = True
        reasons.append("Wayland driver (winewayland.drv) incompatibility — retrying on XWayland")
    if any(k in low for k in ("vcruntime140", "msvcp140")):
        missing_runtimes.add("vcrun2022")
    if "webview2" in low and ("not found" in low or "missing" in low or "failed" in low):
        missing_runtimes.add("webview2")
    if any(k in low for k in ("ntoskrnl", "fltmgr", "wdfldr", "driver initialization failed", "easyanticheat", "battleye")):
        suggest_vm = True
        reasons.append("Requires kernel-mode Windows driver support")
    if "unhandled page fault" in low and not missing_runtimes and not unblock_mscoree:
        suggest_vm = True
        reasons.append("Unhandled Windows crash (page fault)")

    if missing_runtimes and not reasons:
        reasons.append(f"Missing Windows runtime(s): {', '.join(sorted(missing_runtimes))}")
    elif missing_dlls and not reasons:
        reasons.append(f"Missing DLL(s): {', '.join(missing_dlls[:3])}")

    return {
        "missing_runtimes": sorted(missing_runtimes),
        "missing_dlls": missing_dlls[:8],
        "unblock_mscoree": unblock_mscoree,
        "unblock_mshtml": unblock_mshtml,
        "wayland_issue": wayland_issue,
        "suggest_vm": suggest_vm,
        "reason": "; ".join(reasons),
    }


def _save_crash_log(target: Path, lines: collections.deque) -> Optional[Path]:
    try:
        CRASH_LOGS_DIR.mkdir(parents=True, exist_ok=True)
        log_file = CRASH_LOGS_DIR / f"{slugify(target.name)}.log"
        log_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return log_file
    except OSError:
        return None


def _run_wine_with_ring_log(
    cmd: List[str],
    cwd: str,
    env: Dict[str, str],
    max_lines: int = 240,
) -> Tuple[int, collections.deque]:
    """Run Wine while keeping a bounded in-memory ring buffer of error lines (zero runaway log bloat)."""
    ring: collections.deque = collections.deque(maxlen=max_lines)
    proc = subprocess.Popen(
        cmd,
        cwd=cwd,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
        text=True,
        errors="replace",
    )

    def _drain() -> None:
        if not proc.stderr:
            return
        try:
            for line in proc.stderr:
                s = line.strip()
                if s:
                    ring.append(s[:500])
        except Exception:
            pass

    reader = threading.Thread(target=_drain, daemon=True)
    reader.start()
    rc = proc.wait()
    reader.join(timeout=2.0)
    return rc, ring


def run_windows_file(
    target: Path,
    extra_args: Optional[List[str]] = None,
    prefix: Path = PREFIX_DIR,
    arch: str = "win64",
    auto_runtime: bool = True,
    runner_override: str = "auto",
    win_ver_override: Optional[str] = None,
    wayland_override: Optional[str] = None,
    gpu_override: Optional[str] = None,
    allow_remediation: bool = True,
) -> int:
    if not target.is_file():
        sys.stderr.write(f"goshawk-winexec: file not found: {target}\n")
        return 1

    resolved = target.resolve()
    ext = resolved.suffix.lower()
    scan_target: Optional[Path] = resolved
    if ext == ".lnk":
        parsed_lnk = parse_lnk(resolved)
        scan_target = resolve_windows_path_in_prefix(parsed_lnk.get("target_win", ""), prefix=prefix)

    # Load learned per-app recipe (if any) and PE inspection data
    recipe = get_app_recipe(scan_target or resolved)
    pe_info = inspect_pe_requirements(scan_target) if (scan_target and scan_target.is_file() and scan_target.suffix.lower() in (".exe", ".msi")) else {}

    eff_runner_pref = runner_override if runner_override != "auto" else str(recipe.get("runner") or "auto")
    eff_winver = win_ver_override or recipe.get("win_version")
    eff_gpu = gpu_override or str(recipe.get("gpu") or "auto")
    prefer_dx = bool(pe_info.get("dx_or_gaming"))

    # Per-app Wayland watchdog: honor explicit override/recipe, else fall back to XWayland for known quirks
    eff_wayland = wayland_override or recipe.get("wayland")
    if not eff_wayland and should_suggest_xwayland(scan_target or resolved, pe_info):
        eff_wayland = "off"

    runner = detect_runner(prefer_kind=eff_runner_pref, prefer_gaming_or_dx=prefer_dx)
    if runner["kind"] == "none":
        if pe_info.get("require_vm") and find_ready_mockingbird_vm():
            if escalate_to_mockingbird(resolved, reason=str(pe_info.get("vm_reason") or "Wine not installed")):
                return 0
        notify_user(
            "Windows Compatibility Layer Needed",
            "Install Wine once via: sudo pacman -S wine wine-mono wine-gecko winetricks cabextract icoutils",
        )
        return 127

    # Auto-select architecture for brand new isolated sandboxes based on real PE header
    if pe_info.get("arch") in ("win32", "win64") and not (prefix / "drive_c").is_dir():
        arch = pe_info["arch"]

    if not ensure_prefix_ready(runner, prefix=prefix, arch=arch, desired_runtimes=pe_info.get("runtimes")):
        notify_user(
            "Could not initialize Windows layer",
            "Please check that Wine is installed properly.",
        )
        return 1

    use_wayland = should_use_wayland_driver(runner, app_override=eff_wayland)
    allow_mscoree = bool(pe_info.get("is_clr") or recipe.get("allow_mscoree"))
    allow_mshtml = bool(recipe.get("allow_mshtml"))

    # Snapshot prefix on Btrfs before running installers (.msi or NSIS/Inno/setup exes)
    looks_like_installer = (
        ext == ".msi"
        or bool(pe_info.get("packager") in ("nsis", "inno", "installshield", "msi"))
        or any(k in resolved.name.lower() for k in ("setup", "install", "redist"))
    )
    if looks_like_installer and not _is_prefix_busy(prefix):
        snapshot_prefix_reflink(prefix, snap_name=f"pre-{slugify(resolved.stem)[:24]}", reason="auto-install", max_keep=4)

    env = build_wine_env(
        runner,
        headless=False,
        prefix=prefix,
        arch=arch,
        debug_capture=True,
        allow_mscoree=allow_mscoree,
        allow_mshtml=allow_mshtml,
        use_wayland=use_wayland,
        gpu_mode=eff_gpu,
        prefer_dgpu=prefer_dx,
    )
    sync_display_and_theme(
        runner,
        env=env,
        prefix=prefix,
        win_ver=eff_winver,
        use_wayland=use_wayland,
    )
    wine_bin = runner["wine"]

    # Auto-detect & install missing Windows runtimes (.NET 4.8, VC++ 2022, GDI+, WebView2)
    if auto_runtime and scan_target and scan_target.is_file() and scan_target.suffix.lower() in (".exe", ".msi"):
        installed_now = ensure_detected_runtimes(runner, scan_target, prefix=prefix)
        if installed_now:
            # Rebuild env in case real .NET 4.8 was just installed
            env = build_wine_env(
                runner,
                headless=False,
                prefix=prefix,
                arch=arch,
                debug_capture=True,
                allow_mscoree=allow_mscoree or _has_real_dotnet4(prefix),
                allow_mshtml=allow_mshtml,
                use_wayland=use_wayland,
                gpu_mode=eff_gpu,
                prefer_dgpu=prefer_dx,
            )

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

    # Optionally wrap DirectX/gaming apps with GameMode when installed
    gamemode_bin = shutil.which("gamemoderun")
    if prefer_dx and gamemode_bin and not looks_like_installer:
        cmd = [gamemode_bin, *cmd]

    stop_watch = threading.Event()

    def _watch_start_menu() -> None:
        known = set(find_prefix_start_menu_lnks(prefix))
        while not stop_watch.is_set():
            stop_watch.wait(2.5)
            current = set(find_prefix_start_menu_lnks(prefix))
            if current != known:
                known = current
                sync_all_apps(notify_new=True, post_install_scan=False)

    watcher = threading.Thread(target=_watch_start_menu, daemon=True)
    watcher.start()

    sync_kwin_window_rules(load_registry())
    start_ts = time.time()

    try:
        rc, log_ring = _run_wine_with_ring_log(cmd, cwd=cwd, env=env)
        time.sleep(1.2)
    finally:
        stop_watch.set()
        # Post-install PE re-scan runs on newly discovered installed .exe files!
        sync_all_apps(notify_new=True, post_install_scan=True)

    elapsed = time.time() - start_ts
    if rc != 0 and log_ring:
        log_text = "\n".join(log_ring)
        log_file = _save_crash_log(resolved, log_ring)
        diag = diagnose_wine_failure(log_text, target_path=scan_target or resolved)

        # Self-heal ONCE if app exited quickly with a diagnosable missing runtime, blocked DLL, or Wayland quirk
        if allow_remediation and elapsed < 45:
            need_retry = False
            recipe_updates: Dict[str, Any] = {}
            if diag.get("wayland_issue") and use_wayland and wayland_override != "on":
                recipe_updates["wayland"] = "off"
                need_retry = True
                notify_user(
                    f"Switching {resolved.name} to XWayland",
                    "Detected a winewayland.drv issue; retrying in XWayland mode and remembering it.",
                )
            if diag["missing_runtimes"] and auto_runtime:
                notify_user(
                    f"Repairing {resolved.name}",
                    f"Detected missing Windows component(s): {', '.join(diag['missing_runtimes'])}. Installing & retrying…",
                )
                install_runtime_components(runner, diag["missing_runtimes"], prefix=prefix, show_ui=True)
                need_retry = True
            if diag["unblock_mscoree"] and not allow_mscoree:
                recipe_updates["allow_mscoree"] = True
                need_retry = True
            if diag["unblock_mshtml"] and not allow_mshtml:
                recipe_updates["allow_mshtml"] = True
                need_retry = True
            if recipe_updates:
                update_app_recipe(scan_target or resolved, recipe_updates)

            if need_retry:
                return run_windows_file(
                    target,
                    extra_args=extra_args,
                    prefix=prefix,
                    arch=arch,
                    auto_runtime=auto_runtime,
                    runner_override=runner_override,
                    win_ver_override=win_ver_override,
                    wayland_override=recipe_updates.get("wayland", wayland_override),
                    gpu_override=gpu_override,
                    allow_remediation=False,
                )

            if diag["suggest_vm"] and elapsed < 20:
                reason = diag["reason"] or f"Exited with code {rc}"
                if escalate_to_mockingbird(resolved, reason=reason, interactive=True):
                    return 0

        if log_file and rc not in (0, 1):
            notify_user(
                f"{resolved.name} exited unexpectedly",
                f"{diag['reason'] or f'Exit code {rc}'}. Diagnostics saved to {log_file.name}",
            )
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
    parser.add_argument("--sync", action="store_true", help="Scan installed Windows apps, shell associations, and refresh All Apps icons")
    parser.add_argument("--launch-lnk", dest="launch_lnk", help="Launch an installed Windows .lnk shortcut silently")
    parser.add_argument("--add-portable", dest="add_portable", help="Pin a portable .exe directly into All Apps")
    parser.add_argument("--prefix", dest="prefix_path", help="Use a specific Wine prefix directory")
    parser.add_argument("--isolated", action="store_true", help="Run this .exe/.msi inside its own isolated sandbox prefix")
    parser.add_argument("--arch", choices=("win64", "win32"), default="win64", help="Prefix architecture for isolated sandboxes (default: win64)")
    parser.add_argument("--runner", choices=("auto", "wine", "proton", "ge-proton", "bottles"), default="auto", help="Override compatibility runner")
    parser.add_argument("--winver", choices=tuple(WINDOWS_VERSION_PROFILES.keys()), help="Set Windows version identity profile")
    parser.add_argument("--wayland", choices=("auto", "on", "off"), help="Control native Wine Wayland driver (winewayland.drv)")
    parser.add_argument("--gpu", choices=("auto", "igpu", "dgpu"), help="GPU selection mode for hybrid laptops")
    parser.add_argument("--layers", action="store_true", help="List cached typed Btrfs runtime layers")
    parser.add_argument("--build-layer", dest="build_layer", choices=("vcrun2022", "dotnet48", "webview2"), help="Build a typed Btrfs runtime base layer")
    parser.add_argument("--host-open", dest="host_open", help="Reverse bridge: open a URL or Z:\\ folder path on Linux host")
    parser.add_argument("--no-auto-runtime", action="store_true", help="Skip automatic missing-runtime installation for this launch")
    parser.add_argument("--list", action="store_true", help="List all seamless Windows apps registered in All Apps")
    parser.add_argument("--list-json", action="store_true", help="List all registered Windows apps as JSON (used by Condor)")
    parser.add_argument("--list-runners", action="store_true", help="List detected Wine / Proton / GE-Proton runners")
    parser.add_argument("--uninstall", dest="uninstall_slug", help="Uninstall a registered Windows app by slug")
    parser.add_argument("--inspect", dest="inspect_file", help="Inspect a Windows .exe/.msi using real PE Import/Delay-Load/Manifest parsing")
    parser.add_argument("--diagnose", dest="diagnose_file", help="Show the latest crash-log diagnosis for a Windows app")
    parser.add_argument("--snapshot", dest="snapshot_name", nargs="?", const="manual", help="Create a Btrfs reflink snapshot of the active prefix")
    parser.add_argument("--rollback", dest="rollback_name", nargs="?", const="", help="Restore a saved Btrfs reflink snapshot of the active prefix")
    parser.add_argument("--list-snapshots", action="store_true", help="List saved prefix snapshots")
    parser.add_argument("--install-dotnet48", action="store_true", help="Install Microsoft .NET Framework 4.8, GDI+, and core Windows fonts")
    parser.add_argument("--install-vcrun", action="store_true", help="Install Microsoft Visual C++ 2015-2022 Redistributable")
    parser.add_argument("--install-webview2", action="store_true", help="Install Microsoft Edge WebView2 Runtime")
    parser.add_argument("--install-corefonts", action="store_true", help="Install Microsoft Core Fonts")
    parser.add_argument("--install-runtimes", action="store_true", help="Install full Windows runtime pack (VC++ 2022, GDI+, DirectX, Core Fonts, .NET 4.8, WebView2)")
    parser.add_argument("--sync-theme", dest="sync_theme", nargs="?", const="auto", help="Sync Wine colors & dark/light mode with Goshawk theme (auto|dark|light)")
    parser.add_argument("--set-1080p", action="store_true", help="Configure Windows apps to open at 1080p-scaled proportions on HiDPI/4K displays (default)")
    parser.add_argument("--set-dpi", dest="set_dpi", type=int, help="Set a custom Windows DPI (96..240) or 0 for automatic 1080p scaling")
    parser.add_argument("--virtual-desktop", dest="virtual_desktop", help="Lock Windows apps inside a fixed virtual desktop (e.g. 1920x1080) or 'off'")
    parser.add_argument("--display-info", action="store_true", help="Show detected monitor/X11 resolution, Wayland driver, theme mode, and active Windows DPI scaling")

    args = parser.parse_args()

    # Resolve active prefix
    target_prefix = Path(args.prefix_path).expanduser().resolve() if args.prefix_path else PREFIX_DIR
    target_arch = args.arch
    if args.isolated and not args.prefix_path:
        seed_name = Path(args.file or args.add_portable or "sandbox").stem
        target_prefix = SANDBOXES_DIR / slugify(f"{seed_name}-{target_arch}")

    if args.host_open:
        return handle_host_open(args.host_open, prefix=target_prefix)

    if args.layers:
        print(json.dumps(list_runtime_layers(), indent=2))
        return 0

    if args.build_layer:
        runner = detect_runner(prefer_kind=args.runner)
        if runner["kind"] == "none":
            sys.stderr.write("goshawk-winexec: Wine runtime not found.\n")
            return 127
        if not _is_btrfs_path(BASE_DIR):
            sys.stderr.write("goshawk-winexec: typed runtime layers require Btrfs reflinks.\n")
            return 1
        layer_dir = RUNTIME_LAYERS_DIR / f"{target_arch}-{args.build_layer}"
        ensure_prefix_ready(runner, prefix=layer_dir, arch=target_arch)
        verbs = ["gdiplus", "xmllite", "corefonts", "dotnet48"] if args.build_layer == "dotnet48" else [args.build_layer]
        ok = install_runtime_components(runner, verbs, prefix=layer_dir, show_ui=False)
        if ok:
            promote_prefix_to_layer(layer_dir, arch=target_arch, layer_name=args.build_layer, runtimes=verbs)
            print(f"Built typed Btrfs runtime layer: {target_arch}-{args.build_layer}")
            return 0
        sys.stderr.write(f"goshawk-winexec: failed to build layer {target_arch}-{args.build_layer}.\n")
        return 1

    if args.list_runners:
        print(json.dumps(list_available_runners(), indent=2))
        return 0

    if args.inspect_file:
        info = inspect_pe_requirements(Path(args.inspect_file))
        print(json.dumps(info, indent=2))
        return 0

    if args.diagnose_file:
        log_file = CRASH_LOGS_DIR / f"{slugify(Path(args.diagnose_file).name)}.log"
        if not log_file.is_file():
            print(json.dumps({"ok": False, "message": "No crash log recorded for this app yet."}, indent=2))
            return 1
        text = log_file.read_text(encoding="utf-8", errors="ignore")
        diag = diagnose_wine_failure(text, Path(args.diagnose_file))
        diag["log_file"] = str(log_file)
        print(json.dumps(diag, indent=2))
        return 0

    if args.list_snapshots:
        print(json.dumps(list_prefix_snapshots(target_prefix), indent=2))
        return 0

    if args.snapshot_name is not None:
        snap = snapshot_prefix_reflink(
            target_prefix,
            snap_name=args.snapshot_name,
            reason="manual",
            require_btrfs=False,
        )
        if not snap:
            sys.stderr.write("goshawk-winexec: could not create prefix snapshot.\n")
            return 1
        print(f"Created snapshot: {snap}")
        return 0

    if args.rollback_name is not None:
        ok, msg = restore_prefix_snapshot(target_prefix, snap_name=args.rollback_name)
        print(msg)
        return 0 if ok else 1

    if args.display_info:
        x11_size = _get_x11_display_size()
        mon_h, mon_scale = _get_primary_monitor_info()
        settings = load_settings()
        dpi = detect_desktop_dpi()
        theme = detect_desktop_theme_mode()
        runner = detect_runner(prefer_kind=args.runner)
        print(f"X11/XWayland size:  {f'{x11_size[0]}x{x11_size[1]}' if x11_size else 'unavailable'}")
        print(f"Primary monitor:    {f'{mon_h}p (scale {mon_scale}x)' if mon_h else 'unavailable'}")
        print(f"Resolution mode:    {settings.get('resolution_mode', '1080p')}")
        print(f"Active Windows DPI: {dpi} ({int(round(dpi / 96.0 * 100))}%)")
        print(f"Windows theme mode: {theme}")
        print(f"Windows version:    {settings.get('win_version', 'win11')}")
        print(f"Wayland driver:     {'active' if should_use_wayland_driver(runner) else 'inactive'} (supported: {runner_supports_wayland(runner)})")
        print(f"Virtual desktop:    {settings.get('virtual_desktop') or 'off (seamless windows)'}")
        print(f"Btrfs reflinks:     {'available' if _is_btrfs_path(BASE_DIR) else 'unavailable'}")
        print(f"Runtime layers:     {len(list_runtime_layers())} cached")
        gpus = detect_host_gpus()
        gpu_summary = ", ".join(f"{g['vendor']}{' (dGPU)' if g['discrete'] else ''}" for g in gpus) or "unknown"
        print(f"Host GPUs:          {gpu_summary} (mode: {settings.get('gpu_mode', 'auto')})")
        print(f"NTSYNC kernel dev:  {'available' if os.path.exists('/dev/ntsync') else 'not present (using Fsync/Esync)'}")
        print(f"GameMode wrapper:   {'available' if shutil.which('gamemoderun') else 'not installed'}")
        return 0

    if args.gpu and not args.file and not args.launch_lnk:
        settings = load_settings()
        settings["gpu_mode"] = args.gpu
        save_settings(settings)
        print(f"Saved GPU selection mode: {args.gpu}")
        if not args.wayland and not args.winver:
            return 0

    if args.wayland and not args.file and not args.launch_lnk:
        settings = load_settings()
        settings["wayland_mode"] = args.wayland
        save_settings(settings)
        print(f"Saved Wayland driver mode: {args.wayland}")
        if not args.winver:
            return 0

    if args.winver and not args.file and not args.launch_lnk:
        settings = load_settings()
        settings["win_version"] = args.winver
        save_settings(settings)
        runner = detect_runner(prefer_kind=args.runner)
        if runner["kind"] != "none":
            for pref in all_active_prefixes():
                sync_display_and_theme(runner, prefix=pref, force=True, win_ver=args.winver)
        print(f"Saved Windows version profile: {args.winver}")
        return 0

    if args.sync_theme is not None:
        mode = args.sync_theme.strip().lower()
        override = mode if mode in ("dark", "light") else None
        runner = detect_runner(prefer_kind=args.runner)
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
        runner = detect_runner(prefer_kind=args.runner)
        if runner["kind"] != "none":
            for pref in all_active_prefixes():
                applied_dpi, _ = sync_display_and_theme(runner, prefix=pref, force=True)
                print(f"Applied Windows scaling to {pref.name}: {applied_dpi} DPI ({int(round(applied_dpi / 96.0 * 100))}%), virtual desktop: {settings.get('virtual_desktop') or 'off'}")
        else:
            print("Saved Windows display settings (will apply automatically on next Windows app launch).")
        return 0

    if args.install_dotnet48 or args.install_vcrun or args.install_webview2 or args.install_corefonts or args.install_runtimes:
        runner = detect_runner(prefer_kind=args.runner)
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
        runner = detect_runner(prefer_kind=args.runner)
        if runner["kind"] == "none":
            return 0
        ok = ensure_prefix_ready(runner, prefix=target_prefix, arch=target_arch)
        if ok:
            sync_display_and_theme(runner, prefix=target_prefix, force=True, win_ver=args.winver)
            sync_all_apps(notify_new=False, post_install_scan=False)
        return 0 if ok else 1

    if args.sync:
        sync_all_apps(notify_new=False, post_install_scan=False)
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
            runner_override=args.runner,
            win_ver_override=args.winver,
            wayland_override=args.wayland,
            gpu_override=args.gpu,
        )

    if args.file:
        return run_windows_file(
            Path(args.file),
            extra_args=args.extra_args,
            prefix=target_prefix,
            arch=target_arch,
            auto_runtime=not args.no_auto_runtime,
            runner_override=args.runner,
            win_ver_override=args.winver,
            wayland_override=args.wayland,
            gpu_override=args.gpu,
        )

    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
