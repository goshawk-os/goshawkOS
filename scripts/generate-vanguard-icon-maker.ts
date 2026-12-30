import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PYTHON_BACKEND = `#!/usr/bin/env python3
"""
NATO Vanguard Icon Studio — Native Linux / KDE Plasma 6 Missing Icon Maker
Zero-dependency Python 3 local server + desktop app launcher.

Scans all installed .desktop applications, Flatpaks, Snaps, and KDE System Settings
modules on your PC, detects every icon missing from the Nato-Vanguard icon theme,
lets you craft or convert icons visually, and installs them directly into KDE Plasma 6.
"""

from __future__ import annotations

import argparse
import base64
import http.server
import json
import mimetypes
import os
import re
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

APP_NAME = "NATO Vanguard Icon Studio"
AUTO_MARKER = "<!-- nato-vanguard-auto -->"
CUSTOM_MARKER = "<!-- NATO Vanguard Custom Tactical Icon"


def resolve_base_dir() -> Path:
    candidates = [
        Path.home() / ".local/share/nato-vanguard-icon-studio",
        Path("/usr/local/share/nato-vanguard-icon-studio"),
        Path(__file__).resolve().parent,
    ]
    for c in candidates:
        if (c / "ui.html").is_file():
            return c
    return Path(__file__).resolve().parent


BASE_DIR = resolve_base_dir()


def locate_theme_dir(override: Optional[str] = None) -> Path:
    if override:
        return Path(override).expanduser().resolve()
    local_dir = Path.home() / ".local/share/icons/Nato-Vanguard"
    sys_dir = Path("/usr/share/icons/Nato-Vanguard")
    if local_dir.is_dir():
        return local_dir
    if sys_dir.is_dir() and os.access(sys_dir, os.W_OK):
        return sys_dir
    if sys_dir.is_dir():
        # Prefer user-writable overlay directory if system dir is read-only
        return local_dir
    return local_dir


def ensure_theme_skeleton(theme_dir: Path) -> None:
    for sub in ("scalable/apps", "scalable/places", "scalable/devices", "scalable/mimetypes", "preferences/32", "status/22"):
        (theme_dir / sub).mkdir(parents=True, exist_ok=True)
    idx = theme_dir / "index.theme"
    if not idx.exists():
        idx.write_text(
            """[Icon Theme]
Name=Nato-Vanguard
Comment=NATO Vanguard Recognizable Tactical Icon Theme for KDE Plasma 6
Inherits=breeze-dark,breeze,hicolor
Directories=scalable/apps,scalable/places,scalable/devices,scalable/mimetypes,preferences/32,status/22

[scalable/apps]
Size=128
MinSize=16
MaxSize=512
Context=Applications
Type=Scalable

[scalable/places]
Size=128
MinSize=16
MaxSize=512
Context=Places
Type=Scalable

[scalable/devices]
Size=128
MinSize=16
MaxSize=512
Context=Devices
Type=Scalable

[scalable/mimetypes]
Size=128
MinSize=16
MaxSize=512
Context=MimeTypes
Type=Scalable

[preferences/32]
Size=32
MinSize=16
MaxSize=128
Context=Categories
Type=Scalable

[status/22]
Size=22
MinSize=16
MaxSize=64
Context=Status
Type=Scalable
""",
            encoding="utf-8",
        )


def sanitize_icon_key(name: str) -> str:
    clean = re.sub(r"\\.(svg|png|xpm|ico)$", "", name.strip(), flags=re.I)
    return re.sub(r"[^A-Za-z0-9._+-]+", "-", clean).strip("-.")


def get_desktop_dirs() -> List[Path]:
    home = Path.home()
    dirs = [
        Path("/usr/share/applications"),
        Path("/usr/local/share/applications"),
        home / ".local/share/applications",
        Path("/var/lib/flatpak/exports/share/applications"),
        home / ".local/share/flatpak/exports/share/applications",
        Path("/var/lib/snapd/desktop/applications"),
    ]
    return [d for d in dirs if d.is_dir()]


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
        k, v = line.split("=", 1)
        k = k.strip()
        if "[" in k:
            continue
        if k not in data:
            data[k] = v.strip()
    if data.get("Type", "Application") != "Application":
        return None
    if data.get("Hidden", "").lower() == "true" or data.get("NoDisplay", "").lower() == "true":
        return None
    if not data.get("Icon") or not data.get("Name"):
        return None
    return data


def find_existing_icon_file(theme_dirs: List[Path], icon_key: str, category: str) -> Tuple[Optional[Path], str]:
    subpaths = [category, "scalable/apps", "preferences/32", "scalable/places", "scalable/devices"]
    for tdir in theme_dirs:
        for sub in subpaths:
            for ext in (".svg", ".png"):
                p = tdir / sub / f"{icon_key}{ext}"
                if p.exists() or p.is_symlink():
                    try:
                        content = p.read_text(encoding="utf-8", errors="ignore") if p.suffix == ".svg" else ""
                    except OSError:
                        content = ""
                    if CUSTOM_MARKER in content:
                        return p, "custom"
                    if AUTO_MARKER in content:
                        return p, "auto"
                    return p, "themed"
    return None, "missing"


def find_system_fallback_icon(raw_icon: str, icon_key: str) -> Optional[Path]:
    if "/" in raw_icon:
        p = Path(raw_icon)
        if p.is_file():
            return p
    search_roots = [
        Path.home() / ".local/share/icons/hicolor",
        Path("/usr/share/icons/hicolor"),
        Path("/var/lib/flatpak/exports/share/icons/hicolor"),
        Path.home() / ".local/share/flatpak/exports/share/icons/hicolor",
        Path("/usr/share/pixmaps"),
        Path("/usr/share/icons/breeze-dark"),
        Path("/usr/share/icons/breeze"),
    ]
    sizes = ["scalable/apps", "128x128/apps", "256x256/apps", "64x64/apps", "48x48/apps", "apps/48", "apps/32", ""]
    for root in search_roots:
        if not root.is_dir():
            continue
        for sub in sizes:
            base = root / sub if sub else root
            for ext in (".svg", ".png", ".webp"):
                cand = base / f"{icon_key}{ext}"
                if cand.is_file():
                    return cand
    return None


def scan_system_apps(theme_dir: Path) -> Dict[str, Any]:
    check_dirs = [theme_dir]
    sys_vanguard = Path("/usr/share/icons/Nato-Vanguard")
    if sys_vanguard.is_dir() and sys_vanguard != theme_dir:
        check_dirs.append(sys_vanguard)

    seen_keys: Set[str] = set()
    items: List[Dict[str, Any]] = []

    for d in get_desktop_dirs():
        for df in sorted(d.glob("*.desktop")):
            info = parse_desktop_file(df)
            if not info:
                continue
            raw_icon = info.get("Icon", "").strip()
            if "/" in raw_icon:
                icon_key = sanitize_icon_key(df.stem)
                is_hardcoded_path = True
            else:
                icon_key = sanitize_icon_key(raw_icon)
                is_hardcoded_path = False

            if not icon_key or icon_key.lower() in seen_keys:
                continue
            seen_keys.add(icon_key.lower())

            category = "scalable/apps"
            existing_path, status = find_existing_icon_file(check_dirs, icon_key, category)
            fallback = find_system_fallback_icon(raw_icon, icon_key) if status == "missing" else None

            items.append({
                "iconName": icon_key,
                "displayName": info.get("Name", icon_key),
                "category": category,
                "status": status,
                "desktopFile": str(df),
                "rawIcon": raw_icon,
                "isHardcodedPath": is_hardcoded_path,
                "hasFallback": fallback is not None,
                "fallbackPath": str(fallback) if fallback else "",
                "existingPath": str(existing_path) if existing_path else "",
            })

    # Sort: missing first, then auto, then custom, then themed
    order = {"missing": 0, "auto": 1, "custom": 2, "themed": 3}
    items.sort(key=lambda x: (order.get(x["status"], 9), x["displayName"].lower()))

    counts = {
        "total": len(items),
        "missing": sum(1 for i in items if i["status"] == "missing"),
        "auto": sum(1 for i in items if i["status"] == "auto"),
        "custom": sum(1 for i in items if i["status"] == "custom"),
        "themed": sum(1 for i in items if i["status"] == "themed"),
    }
    return {
        "themeDir": str(theme_dir),
        "counts": counts,
        "items": items,
    }


def refresh_kde_caches(theme_dir: Path) -> None:
    if shutil.which("gtk-update-icon-cache"):
        subprocess.run(
            ["gtk-update-icon-cache", "-f", "-t", str(theme_dir)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    kcache = Path.home() / ".cache/icon-cache.kcache"
    try:
        if kcache.exists():
            kcache.unlink()
    except OSError:
        pass
    if shutil.which("kbuildsycoca6"):
        subprocess.run(
            ["kbuildsycoca6", "--noincremental"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


def install_svg_icon(theme_dir: Path, icon_name: str, category: str, svg: str, desktop_file: str = "") -> Path:
    ensure_theme_skeleton(theme_dir)
    safe_cat = category if category in (
        "scalable/apps", "scalable/places", "scalable/devices",
        "scalable/mimetypes", "preferences/32", "status/22"
    ) else "scalable/apps"
    safe_name = sanitize_icon_key(icon_name)
    if not safe_name:
        raise ValueError("Invalid icon name")
    target = theme_dir / safe_cat / f"{safe_name}.svg"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(svg, encoding="utf-8")

    # If the desktop file hardcoded an absolute Icon=/path/to/icon.png, create a clean local override
    if desktop_file:
        src = Path(desktop_file)
        if src.is_file():
            try:
                content = src.read_text(encoding="utf-8", errors="ignore")
                if re.search(r"^Icon\\s*=\\s*/", content, flags=re.M):
                    local_apps = Path.home() / ".local/share/applications"
                    local_apps.mkdir(parents=True, exist_ok=True)
                    patched = re.sub(r"^Icon\\s*=.*$", f"Icon={safe_name}", content, count=1, flags=re.M)
                    (local_apps / src.name).write_text(patched, encoding="utf-8")
            except OSError:
                pass
    return target


def make_handler(theme_dir: Path):
    class StudioHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def send_json(self, payload: Any, status: int = 200) -> None:
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            if parsed.path in ("/", "/index.html"):
                html_path = BASE_DIR / "ui.html"
                data = html_path.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

            if parsed.path == "/api/scan":
                self.send_json(scan_system_apps(theme_dir))
                return

            if parsed.path == "/api/icon-file":
                qs = urllib.parse.parse_qs(parsed.query)
                raw_path = (qs.get("path") or [""])[0]
                if not raw_path:
                    self.send_response(404)
                    self.end_headers()
                    return
                p = Path(raw_path).resolve()
                allowed = (
                    str(p).startswith("/usr/share/")
                    or str(p).startswith("/var/lib/flatpak/")
                    or str(p).startswith(str(Path.home()))
                    or str(p).startswith("/opt/")
                )
                if not allowed or not p.is_file() or p.suffix.lower() not in (".svg", ".png", ".webp", ".xpm", ".ico"):
                    self.send_response(404)
                    self.end_headers()
                    return
                mime, _ = mimetypes.guess_type(str(p))
                raw = p.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", mime or "application/octet-stream")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
                return

            if parsed.path == "/api/fallback-dataurl":
                qs = urllib.parse.parse_qs(parsed.query)
                raw_path = (qs.get("path") or [""])[0]
                p = Path(raw_path).resolve() if raw_path else None
                if not p or not p.is_file() or p.suffix.lower() not in (".svg", ".png", ".webp"):
                    self.send_json({"error": "Icon file not found"}, 404)
                    return
                mime = "image/svg+xml" if p.suffix.lower() == ".svg" else ("image/webp" if p.suffix.lower() == ".webp" else "image/png")
                b64 = base64.b64encode(p.read_bytes()).decode("ascii")
                self.send_json({"dataUrl": f"data:{mime};base64,{b64}"})
                return

            self.send_response(404)
            self.end_headers()

        def do_POST(self) -> None:
            parsed = urllib.parse.urlparse(self.path)
            length = int(self.headers.get("Content-Length") or "0")
            body = self.rfile.read(length) if length > 0 else b"{}"
            try:
                payload = json.loads(body.decode("utf-8"))
            except Exception:
                self.send_json({"error": "Invalid JSON"}, 400)
                return

            if parsed.path == "/api/install-icon":
                try:
                    target = install_svg_icon(
                        theme_dir,
                        str(payload.get("iconName") or ""),
                        str(payload.get("category") or "scalable/apps"),
                        str(payload.get("svg") or ""),
                        str(payload.get("desktopFile") or ""),
                    )
                    refresh_kde_caches(theme_dir)
                    self.send_json({"ok": True, "installedPath": str(target)})
                except Exception as exc:
                    self.send_json({"error": str(exc)}, 400)
                return

            if parsed.path == "/api/batch-install":
                items = payload.get("items") or []
                installed: List[str] = []
                for it in items:
                    try:
                        p = install_svg_icon(
                            theme_dir,
                            str(it.get("iconName") or ""),
                            str(it.get("category") or "scalable/apps"),
                            str(it.get("svg") or ""),
                            str(it.get("desktopFile") or ""),
                        )
                        installed.append(str(p))
                    except Exception:
                        continue
                refresh_kde_caches(theme_dir)
                self.send_json({"ok": True, "count": len(installed), "installed": installed})
                return

            if parsed.path == "/api/refresh-cache":
                refresh_kde_caches(theme_dir)
                self.send_json({"ok": True})
                return

            self.send_json({"error": "Not found"}, 404)

    return StudioHandler


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def open_app_window(url: str) -> None:
    time.sleep(0.35)
    for browser in ("aegis", "chromium", "chromium-browser", "brave", "google-chrome", "vivaldi"):
        exe = shutil.which(browser)
        if exe:
            try:
                subprocess.Popen(
                    [exe, f"--app={url}", "--window-size=1360,860"],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                return
            except OSError:
                continue
    webbrowser.open(url)


def main() -> int:
    parser = argparse.ArgumentParser(description=APP_NAME)
    parser.add_argument("--theme-dir", default=None, help="Override Nato-Vanguard icon theme path")
    parser.add_argument("--port", type=int, default=0, help="Local HTTP port")
    parser.add_argument("--no-browser", action="store_true", help="Do not auto-open browser window")
    args = parser.parse_args()

    theme_dir = locate_theme_dir(args.theme_dir)
    ensure_theme_skeleton(theme_dir)
    port = args.port or find_free_port()
    url = f"http://127.0.0.1:{port}/"

    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", port), make_handler(theme_dir))
    print(f"[{APP_NAME}] Serving on {url} (theme: {theme_dir})", flush=True)

    if not args.no_browser:
        threading.Thread(target=open_app_window, args=(url,), daemon=True).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
`;

const NATIVE_UI_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>NATO Vanguard Icon Studio</title>
  <style>
    :root {
      --bg: #0B121D;
      --panel: #101A29;
      --panel-alt: #080E17;
      --border: #22344D;
      --brass: #D4A843;
      --brass-hi: #E8C466;
      --text: #EAF1FA;
      --muted: #8FA3BC;
      --crimson: #C83244;
      --raf: #2E80D8;
      --green: #548C5E;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif;
      font-size: 13px;
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    header {
      height: 54px;
      border-bottom: 1px solid var(--border);
      background: #111610;
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-shrink: 0;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15px; color: #F4EEDB; }
    .meta { color: var(--muted); font-size: 12px; font-family: monospace; }
    .actions { display: flex; align-items: center; gap: 8px; }
    button {
      font: inherit;
      cursor: pointer;
      border-radius: 7px;
      border: 1px solid var(--border);
      background: #182015;
      color: var(--text);
      padding: 7px 13px;
      font-weight: 600;
      white-space: nowrap;
    }
    button:hover { border-color: #4A5A42; background: #202B1C; }
    button.primary { background: var(--brass); color: #11160F; border-color: var(--brass); }
    button.primary:hover { background: var(--brass-hi); }
    button.subtle { background: transparent; border-color: transparent; color: var(--muted); }
    button.subtle:hover { color: var(--text); background: #182015; }
    .layout {
      flex: 1;
      display: grid;
      grid-template-columns: 310px 1fr 340px;
      min-height: 0;
    }
    .col {
      display: flex;
      flex-direction: column;
      min-height: 0;
      border-right: 1px solid var(--border);
      background: var(--panel);
    }
    .col:last-child { border-right: none; }
    .col-head {
      padding: 12px 14px;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    input[type="text"], select {
      width: 100%;
      background: var(--panel-alt);
      border: 1px solid var(--border);
      color: var(--text);
      border-radius: 6px;
      padding: 7px 9px;
      font: inherit;
    }
    input[type="text"]:focus, select:focus { outline: none; border-color: var(--brass); }
    .tabs { display: flex; gap: 4px; background: var(--panel-alt); padding: 3px; border-radius: 7px; border: 1px solid var(--border); }
    .tab { flex: 1; text-align: center; padding: 5px 6px; font-size: 12px; border: none; background: transparent; color: var(--muted); border-radius: 5px; }
    .tab.active { background: #232E1F; color: #F4EEDB; }
    .app-list { flex: 1; overflow-y: auto; }
    .app-item {
      width: 100%;
      text-align: left;
      background: transparent;
      border: none;
      border-bottom: 1px solid #1C2419;
      border-radius: 0;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .app-item:hover { background: #182016; }
    .app-item.active { background: #202B1C; }
    .app-item img { width: 28px; height: 28px; object-fit: contain; flex-shrink: 0; }
    .app-title { font-weight: 600; color: #F3EDD9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .app-sub { font-size: 11px; color: var(--muted); font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .status-missing { color: #F06A7A; font-size: 11px; font-weight: 600; }
    .status-auto { color: #E6C365; font-size: 11px; font-weight: 600; }
    .status-custom, .status-themed { color: #7CC287; font-size: 11px; font-weight: 600; }
    .stage-col { background: var(--bg); }
    .stage {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 18px;
      padding: 24px;
      background: radial-gradient(circle at 50% 42%, #1B2417 0%, #0D110C 72%);
    }
    .stage-preview { width: 230px; height: 230px; filter: drop-shadow(0 16px 28px rgba(0,0,0,0.65)); }
    .sizes { display: flex; align-items: flex-end; gap: 18px; padding: 14px 20px; border-top: 1px solid var(--border); background: var(--panel); justify-content: center; }
    .sz { display: flex; flex-direction: column; align-items: center; gap: 5px; font-size: 11px; color: var(--muted); font-family: monospace; }
    .stage-actions { padding: 12px 18px; border-top: 1px solid var(--border); background: #111610; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .inspector { overflow-y: auto; }
    .sec { padding: 14px 16px; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px; }
    .sec h3 { margin: 0; font-size: 13px; color: #F4EEDB; }
    label.lbl { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--muted); }
    .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
    .grid5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
    .chip { padding: 6px 4px; font-size: 11.5px; text-align: center; background: var(--panel-alt); }
    .chip.active { background: #24301F; border-color: var(--brass); color: #F4EEDB; }
    .emblem-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; max-height: 195px; overflow-y: auto; }
    .emb-btn { padding: 6px 4px; display: flex; flex-direction: column; align-items: center; gap: 3px; background: var(--panel-alt); font-size: 10px; color: var(--muted); }
    .emb-btn.active { background: #24301F; border-color: var(--brass); color: #F4EEDB; }
    .emb-btn img { width: 28px; height: 28px; }
    .checks { display: flex; gap: 14px; flex-wrap: wrap; font-size: 12px; color: #D8C99B; }
    .toast {
      position: fixed; bottom: 16px; right: 16px; padding: 10px 14px;
      border-radius: 8px; background: #161E14; border: 1px solid var(--brass);
      color: #F4EEDB; font-weight: 600; display: none; z-index: 99;
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <span>NATO Vanguard Icon Studio</span>
      <span class="meta" id="themePath">Scanning...</span>
    </div>
    <div class="actions">
      <button type="button" id="btnRescan">Rescan PC</button>
      <button type="button" id="btnBatchAll">Auto-Fill All Missing</button>
      <button type="button" class="primary" id="btnInstall">Install to NATO Vanguard</button>
    </div>
  </header>

  <div class="layout">
    <aside class="col">
      <div class="col-head">
        <div class="row">
          <strong id="countsText">Installed Apps</strong>
          <button type="button" class="subtle" id="btnNewBlank">+ Custom</button>
        </div>
        <input type="text" id="appSearch" placeholder="Search missing apps or Flatpak IDs..."/>
        <div class="tabs">
          <button type="button" class="tab active" data-filter="missing">Missing</button>
          <button type="button" class="tab" data-filter="auto">Auto</button>
          <button type="button" class="tab" data-filter="all">All</button>
        </div>
      </div>
      <div class="app-list" id="appList"></div>
    </aside>

    <section class="col stage-col">
      <div class="col-head">
        <div class="row">
          <div>
            <div class="app-title" id="stageTitle">Select a missing app</div>
            <div class="app-sub" id="stageFile">scalable/apps/custom-icon.svg</div>
          </div>
          <button type="button" id="btnWrapFallback" style="display:none;">Wrap App's Current Icon</button>
        </div>
      </div>
      <div class="stage">
        <img id="stageImg" class="stage-preview" alt="Preview"/>
      </div>
      <div class="sizes" id="sizeStrip"></div>
      <div class="stage-actions">
        <button type="button" class="primary" id="btnInstallBottom">Save Directly to NATO Vanguard</button>
        <button type="button" id="btnDownloadSvg">Download .svg</button>
        <button type="button" id="btnRefreshCache">Refresh Plasma Cache</button>
      </div>
    </section>

    <aside class="col inspector">
      <div class="sec">
        <h3>1. Target Icon</h3>
        <label class="lbl">Icon Filename (XDG key)
          <input type="text" id="inIconName"/>
        </label>
        <label class="lbl">App Name
          <input type="text" id="inDisplayName"/>
        </label>
        <label class="lbl">Theme Directory
          <select id="inCategory">
            <option value="scalable/apps">scalable/apps (Applications)</option>
            <option value="scalable/places">scalable/places (Folders)</option>
            <option value="scalable/devices">scalable/devices (Devices)</option>
            <option value="scalable/mimetypes">scalable/mimetypes (Files)</option>
            <option value="preferences/32">preferences/32 (KDE Settings)</option>
            <option value="status/22">status/22 (Tray Status)</option>
          </select>
        </label>
      </div>

      <div class="sec">
        <h3>2. Armored Chassis &amp; Camo</h3>
        <div class="grid4" id="shapeRow">
          <button type="button" class="chip active" data-shape="plate">Plate</button>
          <button type="button" class="chip" data-shape="shield">Shield</button>
          <button type="button" class="chip" data-shape="roundel">Roundel</button>
          <button type="button" class="chip" data-shape="folder">Folder</button>
        </div>
        <div class="grid5" id="camoRow">
          <button type="button" class="chip active" data-camo="mtp">MTP</button>
          <button type="button" class="chip" data-camo="dpm">DPM</button>
          <button type="button" class="chip" data-camo="desert">Tan</button>
          <button type="button" class="chip" data-camo="night">Night</button>
          <button type="button" class="chip" data-camo="none">Solid</button>
        </div>
        <div class="grid5" id="accentRow">
          <button type="button" class="chip active" data-accent="brass">Brass</button>
          <button type="button" class="chip" data-accent="crimson">Crimson</button>
          <button type="button" class="chip" data-accent="rafblue">RAF</button>
          <button type="button" class="chip" data-accent="khaki">Khaki</button>
          <button type="button" class="chip" data-accent="emerald">Olive</button>
        </div>
        <div class="checks">
          <label><input type="checkbox" id="chkRivets" checked/> Rivets</label>
          <label><input type="checkbox" id="chkArrow" checked/> Broad Arrow</label>
        </div>
      </div>

      <div class="sec">
        <h3>3. Center Insignia</h3>
        <div class="tabs" id="modeTabs">
          <button type="button" class="tab active" data-mode="emblem">Emblem</button>
          <button type="button" class="tab" data-mode="monogram">Monogram</button>
          <button type="button" class="tab" data-mode="upload">Icon Image</button>
        </div>

        <div id="paneEmblem">
          <div class="emblem-grid" id="emblemGrid"></div>
        </div>
        <div id="paneMonogram" style="display:none;">
          <label class="lbl">Callsign (1–4 chars)
            <input type="text" id="inMonogram" maxlength="4" value="BV"/>
          </label>
        </div>
        <div id="paneUpload" style="display:none;">
          <input type="file" id="inFile" accept="image/png,image/svg+xml,image/webp"/>
          <div class="grid4" id="tintRow" style="margin-top:8px;">
            <button type="button" class="chip active" data-tint="brass">Brass</button>
            <button type="button" class="chip" data-tint="khaki">Khaki</button>
            <button type="button" class="chip" data-tint="stencil">Stencil</button>
            <button type="button" class="chip" data-tint="original">Color</button>
          </div>
        </div>

        <label class="lbl">Optional Stencil Tag (0–5 chars)
          <input type="text" id="inSubLabel" maxlength="5" placeholder="Blank = Broad Arrow ↑"/>
        </label>
      </div>
    </aside>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const ACCENTS = {
      brass: { hex: '#D4A843', light: '#F6E098', dark: '#87661D' },
      crimson: { hex: '#C83244', light: '#F06A7A', dark: '#741623' },
      rafblue: { hex: '#3D6FA8', light: '#75A5DB', dark: '#183254' },
      khaki: { hex: '#D8C99B', light: '#F4EED9', dark: '#8C7D55' },
      emerald: { hex: '#548C5E', light: '#8DC496', dark: '#27472D' },
    };
    const CAMOS = {
      mtp: { base: ['#2D3A27','#1C2418','#10150E'], p: ['#465539','#5B4932','#52432D','#8B7E5A','#131910'] },
      dpm: { base: ['#253621','#182415','#0D140C'], p: ['#3D5832','#5A3F25','#766A43','#2B3E24','#0C100B'] },
      desert: { base: ['#4C4330','#332C1F','#1E1A12'], p: ['#7A6B4D','#5F4C32','#9D8C67','#6E5E42','#262016'] },
      night: { base: ['#222723','#151916','#0B0D0C'], p: ['#333C35','#2A2F2C','#464F44','#1B201C','#070908'] },
      none: { base: ['#283323','#192116','#0E130D'], p: ['#283323','#283323','#283323','#283323','#283323'] },
    };
    const EMBLEMS = [
      { id: 'sa80', name: 'SA80 Rifle', kw: ['game','steam','heroic','lutris','fps'], svg: (p,s) => '<path d="M 24 66 L 34 55 L 88 55 L 92 59 L 106 59 L 106 64 L 92 64 L 84 71 L 60 71 L 56 84 L 46 84 L 49 71 L 34 71 L 30 78 L 24 78 Z" fill="#182015" stroke="'+p+'" stroke-width="2.4"/><rect x="46" y="45" width="26" height="8" fill="#232D1E" stroke="'+s+'" stroke-width="2"/><path d="M 65 71 L 71 88 L 62 88 L 57 71 Z" fill="'+p+'" fill-opacity="0.85"/>' },
      { id: 'dagger', name: 'Commando', kw: ['bottle','wine','proton','dagger'], svg: (p,s) => '<path d="M 64 24 L 71 62 L 64 70 L 57 62 Z" fill="'+s+'"/><rect x="44" y="66" width="40" height="6" fill="'+p+'"/><path d="M 59 72 L 69 72 L 67 96 L 61 96 Z" fill="#232D1E" stroke="'+p+'" stroke-width="2"/><circle cx="64" cy="99" r="3.5" fill="'+p+'"/>' },
      { id: 'crown', name: 'Crown', kw: ['admin','root','royal'], svg: (p,s) => '<path d="M 30 78 L 26 48 L 44 60 L 64 36 L 84 60 L 102 48 L 98 78 Z" fill="#1B2317" stroke="'+p+'" stroke-width="2.8"/><rect x="30" y="78" width="68" height="10" fill="'+p+'"/><circle cx="64" cy="32" r="4" fill="'+s+'"/>' },
      { id: 'roundel', name: 'RAF Roundel', kw: ['browser','web','firefox','chrome','brave','zen','vivaldi'], svg: (p,s) => '<circle cx="64" cy="64" r="34" fill="#264978" stroke="'+p+'" stroke-width="2.6"/><circle cx="64" cy="64" r="22" fill="'+s+'"/><circle cx="64" cy="64" r="11" fill="#C83244"/>' },
      { id: 'union', name: 'Union Shield', kw: ['vpn','mullvad','guard','firewall','security'], svg: (p,s) => '<path d="M 64 26 L 96 36 L 93 68 C 91 84 79 94 64 102 C 49 94 37 84 35 68 L 32 36 Z" fill="#1B2E4B" stroke="'+p+'" stroke-width="2.6"/><line x1="64" y1="28" x2="64" y2="100" stroke="'+s+'" stroke-width="8"/><line x1="34" y1="62" x2="94" y2="62" stroke="'+s+'" stroke-width="8"/><line x1="64" y1="28" x2="64" y2="100" stroke="#C83244" stroke-width="4"/><line x1="34" y1="62" x2="94" y2="62" stroke="#C83244" stroke-width="4"/>' },
      { id: 'chevrons', name: 'Chevrons', kw: ['update','protonup','boost','rank'], svg: (p,s) => '<path d="M 32 42 L 64 62 L 96 42 M 32 76 L 64 96 L 96 76" fill="none" stroke="'+p+'" stroke-width="6.5"/><path d="M 32 59 L 64 79 L 96 59" fill="none" stroke="'+s+'" stroke-width="6.5"/>' },
      { id: 'radar', name: 'Radar', kw: ['monitor','btop','htop','stacer','stats','net'], svg: (p,s) => '<circle cx="64" cy="64" r="34" fill="#10170E" stroke="'+p+'" stroke-width="2.6"/><circle cx="64" cy="64" r="20" fill="none" stroke="'+s+'" stroke-opacity="0.5"/><path d="M 64 64 L 88 41 A 33 33 0 0 1 97 64 Z" fill="'+p+'" fill-opacity="0.34"/><line x1="64" y1="64" x2="88" y2="41" stroke="'+p+'" stroke-width="2.6"/>' },
      { id: 'radio', name: 'Bowman', kw: ['discord','vesktop','radio','voice','chat','signal','slack'], svg: (p,s) => '<line x1="48" y1="24" x2="48" y2="44" stroke="'+s+'" stroke-width="3"/><rect x="40" y="42" width="48" height="54" rx="4" fill="#171E14" stroke="'+p+'" stroke-width="2.6"/><rect x="47" y="49" width="34" height="16" fill="#23321F" stroke="'+s+'" stroke-width="1.5"/><line x1="48" y1="75" x2="80" y2="75" stroke="'+s+'" stroke-width="2.4"/><line x1="48" y1="84" x2="80" y2="84" stroke="'+s+'" stroke-width="2.4"/>' },
      { id: 'terminal', name: 'Terminal', kw: ['term','konsole','alacritty','kitty','shell','bash'], svg: (p,s) => '<rect x="26" y="34" width="76" height="60" rx="3" fill="#10150E" stroke="'+p+'" stroke-width="2.6"/><path d="M 38 56 L 52 66 L 38 76" fill="none" stroke="'+p+'" stroke-width="3.8"/><line x1="58" y1="76" x2="84" y2="76" stroke="'+s+'" stroke-width="3.8"/>' },
      { id: 'code', name: 'Code', kw: ['code','ide','git','dev','postman','editor'], svg: (p,s) => '<path d="M 48 42 L 28 64 L 48 86 M 80 42 L 100 64 L 80 86" fill="none" stroke="'+p+'" stroke-width="4.5"/><line x1="70" y1="36" x2="58" y2="92" stroke="'+s+'" stroke-width="3.8"/>' },
      { id: 'gamepad', name: 'Gamepad', kw: ['retro','emu','controller','play','prism'], svg: (p,s) => '<path d="M 36 48 L 92 48 C 100 48 104 58 102 74 C 100 84 92 86 86 78 L 78 70 L 50 70 L 42 78 C 36 86 28 84 26 74 C 24 58 28 48 36 48 Z" fill="#182015" stroke="'+p+'" stroke-width="2.6"/><path d="M 44 55 L 44 67 M 38 61 L 50 61" stroke="'+s+'" stroke-width="3"/><circle cx="84" cy="60" r="3.5" fill="'+p+'"/>' },
      { id: 'music', name: 'Audio', kw: ['music','audio','audacity','cider','spotify','sound'], svg: (p,s) => '<path d="M 52 82 L 52 38 L 88 32 L 88 74" fill="none" stroke="'+p+'" stroke-width="3.6"/><ellipse cx="44" cy="84" rx="10" ry="7.5" fill="'+p+'"/><ellipse cx="80" cy="76" rx="10" ry="7.5" fill="'+s+'"/>' },
      { id: 'video', name: 'Video', kw: ['video','kdenlive','vlc','mpv','jellyfin','plex','obs'], svg: (p,s) => '<rect x="26" y="38" width="76" height="52" rx="3" fill="#161D13" stroke="'+p+'" stroke-width="2.6"/><polygon points="55,50 55,78 80,64" fill="'+p+'"/>' },
      { id: 'lock', name: 'Padlock', kw: ['pass','1password','keepass','bitwarden','vault','lock'], svg: (p,s) => '<path d="M 46 56 L 46 44 C 46 34 54 28 64 28 C 74 28 82 34 82 44 L 82 56" fill="none" stroke="'+s+'" stroke-width="3.6"/><rect x="36" y="56" width="56" height="40" fill="#151C13" stroke="'+p+'" stroke-width="2.8"/><circle cx="64" cy="75" r="5" fill="'+p+'"/>' },
      { id: 'cube', name: '3D / CAD', kw: ['3d','blender','godot','freecad','unity','cad'], svg: (p,s) => '<polygon points="64,28 96,46 96,82 64,100 32,82 32,46" fill="#161D13" stroke="'+p+'" stroke-width="2.6"/><polyline points="32,46 64,64 96,46" fill="none" stroke="'+s+'" stroke-width="2.6"/><line x1="64" y1="64" x2="64" y2="100" stroke="'+s+'" stroke-width="2.6"/>' },
      { id: 'gear', name: 'Gear', kw: ['setting','config','tool','pref','flatseal','system'], svg: (p,s) => '<circle cx="64" cy="64" r="25" fill="#161D13" stroke="'+s+'" stroke-width="4" stroke-dasharray="10 6"/><circle cx="64" cy="64" r="14" fill="#232D1E" stroke="'+p+'" stroke-width="2.8"/><circle cx="64" cy="64" r="5" fill="'+p+'"/>' },
    ];

    let scanData = { themeDir: '', counts: { total: 0, missing: 0 }, items: [] };
    let filterMode = 'missing';
    let selectedApp = null;
    let state = {
      iconName: 'custom-vanguard-icon',
      displayName: 'Custom App',
      category: 'scalable/apps',
      shape: 'plate',
      camo: 'mtp',
      accent: 'brass',
      rivets: true,
      broadArrow: true,
      mode: 'emblem',
      emblemId: 'sa80',
      monogram: 'BV',
      subLabel: '',
      uploadRaw: null,
      uploadTinted: null,
      tint: 'brass',
      desktopFile: '',
    };

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(window.__t);
      window.__t = setTimeout(() => { el.style.display = 'none'; }, 2600);
    }

    function deriveMono(name, key) {
      const clean = (name || key || 'BV').replace(/\\([^)]*\\)/g, '').trim();
      const words = clean.split(/[^A-Za-z0-9]+/).filter(Boolean);
      if (!words.length) return 'BV';
      if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
      return (words[0][0] + words[1][0]).toUpperCase();
    }

    function esc(s) {
      return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function buildSvg(cfg) {
      const uid = 'bv' + (cfg.iconName || 'icon').replace(/[^a-zA-Z0-9]/g,'').slice(0,10);
      const ac = ACCENTS[cfg.accent] || ACCENTS.brass;
      const cm = CAMOS[cfg.camo] || CAMOS.mtp;
      const camoSvg = cfg.camo === 'none' ? '' :
        '<path d="M 18 28 C 28 18 46 20 52 30 C 56 38 42 48 30 46 C 20 44 14 36 18 28 Z" fill="'+cm.p[0]+'" fill-opacity="0.44"/>' +
        '<path d="M 70 18 C 86 16 106 24 108 38 C 108 48 92 50 80 42 C 68 35 62 20 70 18 Z" fill="'+cm.p[1]+'" fill-opacity="0.40"/>' +
        '<path d="M 22 72 C 36 62 56 68 58 82 C 60 94 42 106 28 102 C 18 98 14 80 22 72 Z" fill="'+cm.p[2]+'" fill-opacity="0.40"/>' +
        '<path d="M 74 74 C 88 66 108 72 110 88 C 110 100 94 108 78 104 C 66 100 66 80 74 74 Z" fill="'+cm.p[0]+'" fill-opacity="0.44"/>' +
        '<path d="M 48 48 C 62 42 78 46 82 58 C 84 68 68 74 54 68 C 44 64 42 52 48 48 Z" fill="'+cm.p[3]+'" fill-opacity="0.30"/>';

      const arrow = (cfg.broadArrow && !cfg.subLabel) ? '<path d="M 64 99.5 L 64 107.5 M 59.5 104.5 L 64 99.5 L 68.5 104.5" fill="none" stroke="'+ac.hex+'" stroke-width="1.3" stroke-opacity="0.8"/>' : '';
      let clip = '', chassis = '';
      if (cfg.shape === 'shield') {
        const d = 'M 64 10 L 110 24 L 106 72 C 103 92 86 108 64 118 C 42 108 25 92 22 72 L 18 24 Z';
        clip = '<path d="'+d+'"/>';
        chassis = '<path d="'+d+'" fill="url(#'+uid+'-b)" stroke="url(#'+uid+'-r)" stroke-width="2.4"/><g clip-path="url(#'+uid+'-c)">'+camoSvg+'</g>'+arrow;
      } else if (cfg.shape === 'roundel') {
        clip = '<circle cx="64" cy="64" r="51"/>';
        chassis = '<circle cx="64" cy="64" r="52" fill="url(#'+uid+'-b)" stroke="url(#'+uid+'-r)" stroke-width="2.4"/><g clip-path="url(#'+uid+'-c)">'+camoSvg+'</g><circle cx="64" cy="64" r="46" fill="none" stroke="'+ac.hex+'" stroke-width="1.3" stroke-opacity="0.7"/>'+arrow;
      } else if (cfg.shape === 'folder') {
        const back = 'M 14 34 L 22 23 L 55 23 L 64 34 L 106 34 L 114 42 L 114 98 L 106 107 L 22 107 L 14 98 Z';
        const front = 'M 12 46 L 20 38 L 108 38 L 116 46 L 114 102 L 105 112 L 23 112 L 14 102 Z';
        clip = '<path d="'+front+'"/>';
        chassis = '<path d="'+back+'" fill="'+cm.base[0]+'" stroke="url(#'+uid+'-r)" stroke-width="1.8"/><path d="'+front+'" fill="url(#'+uid+'-b)" stroke="url(#'+uid+'-r)" stroke-width="2.1"/><g clip-path="url(#'+uid+'-c)">'+camoSvg+'</g><rect x="16" y="40" width="96" height="2.4" fill="'+ac.hex+'"/>'+arrow;
      } else {
        const d = 'M 24 12 L 104 12 L 116 24 L 116 104 L 104 116 L 24 116 L 12 104 L 12 24 Z';
        clip = '<path d="'+d+'"/>';
        const riv = cfg.rivets ? '<circle cx="24" cy="24" r="2.2" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/><circle cx="104" cy="24" r="2.2" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/><circle cx="24" cy="104" r="2.2" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/><circle cx="104" cy="104" r="2.2" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/>' : '';
        chassis = '<ellipse cx="64" cy="121" rx="42" ry="4.5" fill="#000" fill-opacity="0.45"/><path d="'+d+'" fill="url(#'+uid+'-b)" stroke="url(#'+uid+'-r)" stroke-width="2.1"/><g clip-path="url(#'+uid+'-c)">'+camoSvg+'</g>'+riv+'<rect x="46" y="13.5" width="36" height="2.4" fill="'+ac.hex+'"/>'+arrow;
      }

      let art = '';
      if (cfg.mode === 'monogram') {
        art = '<path d="M 32 36 L 96 36 M 32 92 L 96 92" stroke="url(#'+uid+'-br)" stroke-opacity="0.55" stroke-width="2"/><text x="64" y="76" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="34" font-weight="800" fill="url(#'+uid+'-kh)" stroke="#0E130D" stroke-width="1.3">'+esc((cfg.monogram || 'BV').toUpperCase())+'</text>';
      } else if (cfg.mode === 'upload' && (cfg.uploadTinted || cfg.uploadRaw)) {
        const href = cfg.tint === 'original' ? cfg.uploadRaw : (cfg.uploadTinted || cfg.uploadRaw);
        art = '<rect x="30" y="30" width="68" height="68" rx="8" fill="#10150E" fill-opacity="0.5" stroke="'+ac.hex+'" stroke-opacity="0.45"/><image href="'+href+'" x="34" y="34" width="60" height="60" preserveAspectRatio="xMidYMid meet"/>';
      } else {
        const emb = EMBLEMS.find(e => e.id === cfg.emblemId) || EMBLEMS[0];
        art = emb.svg('url(#'+uid+'-br)', 'url(#'+uid+'-kh)');
      }

      const tag = (cfg.subLabel || '').trim().toUpperCase().slice(0,5);
      const tagSvg = tag ? '<rect x="40" y="96" width="48" height="13" rx="2" fill="#0F140E" stroke="'+ac.hex+'" stroke-width="1"/><text x="64" y="105.5" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="'+ac.light+'">'+esc(tag)+'</text>' : '';

      return '<?xml version="1.0" encoding="UTF-8"?>\\n<!-- NATO Vanguard Custom Tactical Icon ('+esc(cfg.iconName)+') -->\\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128"><defs><clipPath id="'+uid+'-c">'+clip+'</clipPath><linearGradient id="'+uid+'-b" x1="10%" y1="6%" x2="90%" y2="94%"><stop offset="0%" stop-color="'+cm.base[0]+'"/><stop offset="50%" stop-color="'+cm.base[1]+'"/><stop offset="100%" stop-color="'+cm.base[2]+'"/></linearGradient><linearGradient id="'+uid+'-br" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F6E098"/><stop offset="50%" stop-color="#D4A843"/><stop offset="100%" stop-color="#87661D"/></linearGradient><linearGradient id="'+uid+'-kh" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#F2EBD5"/><stop offset="55%" stop-color="#CFC092"/><stop offset="100%" stop-color="#94845B"/></linearGradient><linearGradient id="'+uid+'-r" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="'+ac.light+'"/><stop offset="50%" stop-color="#2E80D8"/><stop offset="100%" stop-color="'+ac.dark+'"/></linearGradient></defs>'+chassis+art+tagSvg+'</svg>';
    }

    function tintDataUrl(rawUrl, style) {
      if (style === 'original' || !rawUrl) return Promise.resolve(rawUrl);
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = 128; c.height = 128;
          const ctx = c.getContext('2d');
          const r = Math.min(120 / img.width, 120 / img.height);
          ctx.drawImage(img, (128 - img.width*r)/2, (128 - img.height*r)/2, img.width*r, img.height*r);
          const id = ctx.getImageData(0, 0, 128, 128), d = id.data;
          const ramp = style === 'khaki' ? [[56,51,37],[207,192,146],[244,238,217]] : [[48,36,12],[212,168,67],[248,228,160]];
          for (let i=0; i<d.length; i+=4) {
            if (d[i+3] < 10) continue;
            let lum = (0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2]) / 255;
            lum = style === 'stencil' ? (lum > 0.42 ? 0.92 : 0.18) : Math.max(0, Math.min(1, (lum - 0.12)*1.28));
            const t = lum < 0.5 ? lum*2 : (lum-0.5)*2;
            const f = lum < 0.5 ? ramp[0] : ramp[1], to = lum < 0.5 ? ramp[1] : ramp[2];
            d[i] = f[0] + (to[0]-f[0])*t; d[i+1] = f[1] + (to[1]-f[1])*t; d[i+2] = f[2] + (to[2]-f[2])*t;
          }
          ctx.putImageData(id, 0, 0);
          resolve(c.toDataURL('image/png'));
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      });
    }

    function autoConfigForApp(app) {
      const blob = (app.iconName + ' ' + app.displayName).toLowerCase();
      let emb = EMBLEMS.find(e => e.kw.some(k => blob.includes(k)));
      return {
        ...state,
        iconName: app.iconName,
        displayName: app.displayName,
        category: app.category || 'scalable/apps',
        desktopFile: app.desktopFile || '',
        mode: emb ? 'emblem' : 'monogram',
        emblemId: emb ? emb.id : 'sa80',
        monogram: deriveMono(app.displayName, app.iconName),
        subLabel: '',
        uploadRaw: null,
        uploadTinted: null,
      };
    }

    function renderStage() {
      const svg = buildSvg(state);
      const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      document.getElementById('stageImg').src = uri;
      document.getElementById('stageTitle').textContent = state.displayName || state.iconName;
      document.getElementById('stageFile').textContent = state.category + '/' + state.iconName + '.svg';
      document.getElementById('sizeStrip').innerHTML = [96, 64, 48, 32, 22].map(sz =>
        '<div class="sz"><img src="'+uri+'" width="'+sz+'" height="'+sz+'"/><span>'+sz+'px</span></div>'
      ).join('');
    }

    function syncInputs() {
      document.getElementById('inIconName').value = state.iconName;
      document.getElementById('inDisplayName').value = state.displayName;
      document.getElementById('inCategory').value = state.category;
      document.getElementById('inMonogram').value = state.monogram;
      document.getElementById('inSubLabel').value = state.subLabel;
      document.getElementById('chkRivets').checked = state.rivets;
      document.getElementById('chkArrow').checked = state.broadArrow;
      document.querySelectorAll('#modeTabs .tab').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
      document.getElementById('paneEmblem').style.display = state.mode === 'emblem' ? 'block' : 'none';
      document.getElementById('paneMonogram').style.display = state.mode === 'monogram' ? 'block' : 'none';
      document.getElementById('paneUpload').style.display = state.mode === 'upload' ? 'block' : 'none';
      document.querySelectorAll('#emblemGrid .emb-btn').forEach(b => b.classList.toggle('active', b.dataset.id === state.emblemId));
      renderStage();
    }

    function renderAppList() {
      const q = document.getElementById('appSearch').value.trim().toLowerCase();
      const list = (scanData.items || []).filter(it => {
        if (filterMode === 'missing' && it.status !== 'missing') return false;
        if (filterMode === 'auto' && it.status !== 'auto') return false;
        if (q && !it.displayName.toLowerCase().includes(q) && !it.iconName.toLowerCase().includes(q)) return false;
        return true;
      });
      const el = document.getElementById('appList');
      if (!list.length) {
        el.innerHTML = '<div style="padding:20px;color:#98A08B;text-align:center;">No matching apps in this view.</div>';
        return;
      }
      el.innerHTML = list.map((it, idx) => {
        const active = selectedApp && selectedApp.iconName === it.iconName ? ' active' : '';
        const imgPath = it.existingPath || it.fallbackPath;
        const imgTag = imgPath ? '<img src="/api/icon-file?path='+encodeURIComponent(imgPath)+'" alt=""/>' : '<div style="width:28px;height:28px;border:1px solid #33402D;border-radius:4px;flex-shrink:0;"></div>';
        return '<button type="button" class="app-item'+active+'" data-idx="'+idx+'">'+imgTag+'<div style="min-width:0;flex:1;"><div class="app-title">'+esc(it.displayName)+'</div><div class="app-sub">'+esc(it.iconName)+'</div></div><span class="status-'+it.status+'">'+it.status+'</span></button>';
      }).join('');
      el.querySelectorAll('.app-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const app = list[Number(btn.dataset.idx)];
          selectedApp = app;
          state = autoConfigForApp(app);
          document.getElementById('btnWrapFallback').style.display = app.fallbackPath ? 'inline-block' : 'none';
          syncInputs();
          renderAppList();
        });
      });
    }

    async function rescan() {
      const r = await fetch('/api/scan');
      scanData = await r.json();
      document.getElementById('themePath').textContent = scanData.themeDir;
      document.getElementById('countsText').textContent = scanData.counts.missing + ' Missing · ' + scanData.counts.total + ' Apps';
      renderAppList();
      if (!selectedApp && scanData.items.length) {
        selectedApp = scanData.items[0];
        state = autoConfigForApp(selectedApp);
        document.getElementById('btnWrapFallback').style.display = selectedApp.fallbackPath ? 'inline-block' : 'none';
        syncInputs();
      }
    }

    async function installCurrent() {
      const r = await fetch('/api/install-icon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          iconName: state.iconName,
          category: state.category,
          svg: buildSvg(state),
          desktopFile: state.desktopFile,
        }),
      });
      const res = await r.json();
      if (res.ok) {
        toast('Installed ' + state.iconName + '.svg & refreshed KDE Plasma cache');
        await rescan();
      } else {
        toast('Error: ' + (res.error || 'Failed to install'));
      }
    }

    // Init Emblem Grid
    const eg = document.getElementById('emblemGrid');
    eg.innerHTML = EMBLEMS.map(e => {
      const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">'+e.svg('#D4A843','#D8C99B')+'</svg>');
      return '<button type="button" class="emb-btn" data-id="'+e.id+'"><img src="'+src+'"/><span>'+e.name+'</span></button>';
    }).join('');
    eg.querySelectorAll('.emb-btn').forEach(b => b.addEventListener('click', () => { state.emblemId = b.dataset.id; syncInputs(); }));

    document.getElementById('btnRescan').addEventListener('click', rescan);
    document.getElementById('btnInstall').addEventListener('click', installCurrent);
    document.getElementById('btnInstallBottom').addEventListener('click', installCurrent);
    document.getElementById('btnRefreshCache').addEventListener('click', async () => {
      await fetch('/api/refresh-cache', { method: 'POST' });
      toast('Refreshed KDE Plasma 6 icon cache');
    });
    document.getElementById('btnDownloadSvg').addEventListener('click', () => {
      const blob = new Blob([buildSvg(state)], { type: 'image/svg+xml' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = state.iconName + '.svg'; a.click();
    });
    document.getElementById('btnBatchAll').addEventListener('click', async () => {
      const missing = (scanData.items || []).filter(i => i.status === 'missing');
      if (!missing.length) { toast('No missing icons detected!'); return; }
      const items = missing.map(app => {
        const cfg = autoConfigForApp(app);
        return { iconName: cfg.iconName, category: cfg.category, desktopFile: cfg.desktopFile, svg: buildSvg(cfg) };
      });
      const r = await fetch('/api/batch-install', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items }) });
      const res = await r.json();
      toast('Generated & installed ' + (res.count || 0) + ' missing NATO Vanguard icons!');
      await rescan();
    });
    document.getElementById('btnWrapFallback').addEventListener('click', async () => {
      if (!selectedApp || !selectedApp.fallbackPath) return;
      const r = await fetch('/api/fallback-dataurl?path=' + encodeURIComponent(selectedApp.fallbackPath));
      const d = await r.json();
      if (d.dataUrl) {
        state.mode = 'upload';
        state.uploadRaw = d.dataUrl;
        state.uploadTinted = await tintDataUrl(d.dataUrl, state.tint);
        syncInputs();
        toast('Wrapped app icon inside NATO Vanguard plate');
      }
    });
    document.getElementById('btnNewBlank').addEventListener('click', () => {
      selectedApp = null;
      state = { ...state, iconName: 'my-custom-icon', displayName: 'Custom App', desktopFile: '', mode: 'monogram', monogram: 'CA' };
      document.getElementById('btnWrapFallback').style.display = 'none';
      syncInputs();
    });

    document.getElementById('appSearch').addEventListener('input', renderAppList);
    document.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
      filterMode = b.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(x => x.classList.toggle('active', x === b));
      renderAppList();
    }));
    document.getElementById('inIconName').addEventListener('input', e => { state.iconName = e.target.value; renderStage(); });
    document.getElementById('inDisplayName').addEventListener('input', e => { state.displayName = e.target.value; renderStage(); });
    document.getElementById('inCategory').addEventListener('change', e => { state.category = e.target.value; renderStage(); });
    document.getElementById('inMonogram').addEventListener('input', e => { state.monogram = e.target.value; renderStage(); });
    document.getElementById('inSubLabel').addEventListener('input', e => { state.subLabel = e.target.value; renderStage(); });
    document.getElementById('chkRivets').addEventListener('change', e => { state.rivets = e.target.checked; renderStage(); });
    document.getElementById('chkArrow').addEventListener('change', e => { state.broadArrow = e.target.checked; renderStage(); });
    document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => {
      state.shape = b.dataset.shape;
      document.querySelectorAll('[data-shape]').forEach(x => x.classList.toggle('active', x === b));
      renderStage();
    }));
    document.querySelectorAll('[data-camo]').forEach(b => b.addEventListener('click', () => {
      state.camo = b.dataset.camo;
      document.querySelectorAll('[data-camo]').forEach(x => x.classList.toggle('active', x === b));
      renderStage();
    }));
    document.querySelectorAll('[data-accent]').forEach(b => b.addEventListener('click', () => {
      state.accent = b.dataset.accent;
      document.querySelectorAll('[data-accent]').forEach(x => x.classList.toggle('active', x === b));
      renderStage();
    }));
    document.querySelectorAll('#modeTabs .tab').forEach(b => b.addEventListener('click', () => { state.mode = b.dataset.mode; syncInputs(); }));
    document.querySelectorAll('[data-tint]').forEach(b => b.addEventListener('click', async () => {
      state.tint = b.dataset.tint;
      document.querySelectorAll('[data-tint]').forEach(x => x.classList.toggle('active', x === b));
      if (state.uploadRaw) state.uploadTinted = await tintDataUrl(state.uploadRaw, state.tint);
      renderStage();
    }));
    document.getElementById('inFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = async () => {
        state.mode = 'upload';
        state.uploadRaw = fr.result;
        state.uploadTinted = await tintDataUrl(fr.result, state.tint);
        syncInputs();
      };
      fr.readAsDataURL(f);
    });

    syncInputs();
    rescan();
  </script>
</body>
</html>
`;

const STUDIO_ICON_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <linearGradient id="bg" x1="10%" y1="6%" x2="90%" y2="94%">
    <stop offset="0%" stop-color="#192C44"/>
    <stop offset="50%" stop-color="#101C2C"/>
    <stop offset="100%" stop-color="#09101A"/>
  </linearGradient>
  <linearGradient id="br" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#F6E098"/>
    <stop offset="50%" stop-color="#D4A843"/>
    <stop offset="100%" stop-color="#87661D"/>
  </linearGradient>
  <linearGradient id="nb" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#5EA8F2"/>
    <stop offset="55%" stop-color="#004990"/>
    <stop offset="100%" stop-color="#002D5E"/>
  </linearGradient>
</defs>
  <path d="M 24 12 L 104 12 L 116 24 L 116 104 L 104 116 L 24 116 L 12 104 L 12 24 Z" fill="url(#bg)" stroke="url(#br)" stroke-width="2.4"/>
  <rect x="44" y="13.5" width="40" height="3" fill="#2E80D8"/>
  <path d="M 86 30 L 98 42 L 58 82 L 46 70 Z" fill="url(#nb)" stroke="url(#br)" stroke-width="2.6"/>
  <path d="M 46 70 C 37 73 33 82 32 95 C 45 94 54 89 58 82 Z" fill="#EAF2FC" stroke="#0C1420" stroke-width="1.4"/>
  <polygon points="94,86 96.5,91.5 102,94 96.5,96.5 94,102 91.5,96.5 86,94 91.5,91.5" fill="#D4A843"/>
</svg>
`;

const INSTALL_SH = `#!/usr/bin/env bash
# NATO Vanguard Icon Studio — Standalone Linux / KDE Plasma 6 Installer
# Zero root required by default (pass --system for /usr/local)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

if [[ "\${1:-}" == "--system" ]]; then
  BIN_DIR="/usr/local/bin"
  SHARE_DIR="/usr/local/share/nato-vanguard-icon-studio"
  APPS_DIR="/usr/share/applications"
  ICON_DIR="/usr/share/icons/hicolor/scalable/apps"
else
  BIN_DIR="\${HOME}/.local/bin"
  SHARE_DIR="\${HOME}/.local/share/nato-vanguard-icon-studio"
  APPS_DIR="\${HOME}/.local/share/applications"
  ICON_DIR="\${HOME}/.local/share/icons/hicolor/scalable/apps"
fi

mkdir -p "$BIN_DIR" "$SHARE_DIR" "$APPS_DIR" "$ICON_DIR"

install -m 0755 "$SCRIPT_DIR/vanguard-icon-studio.py" "$BIN_DIR/vanguard-icon-studio"
install -m 0644 "$SCRIPT_DIR/ui.html" "$SHARE_DIR/ui.html"
install -m 0644 "$SCRIPT_DIR/nato-vanguard-icon-studio.svg" "$ICON_DIR/nato-vanguard-icon-studio.svg"

# Also copy icon into Nato-Vanguard if present
for NV_DIR in "\${HOME}/.local/share/icons/Nato-Vanguard" "/usr/share/icons/Nato-Vanguard"; do
  if [[ -d "$NV_DIR" && -w "$NV_DIR" ]]; then
    mkdir -p "$NV_DIR/scalable/apps"
    install -m 0644 "$SCRIPT_DIR/nato-vanguard-icon-studio.svg" "$NV_DIR/scalable/apps/nato-vanguard-icon-studio.svg"
  fi
done

cat > "$APPS_DIR/nato-vanguard-icon-studio.desktop" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=NATO Vanguard Icon Studio
GenericName=Missing Icon Maker
Comment=Scan and create missing NATO Vanguard recognizable tactical icons for KDE Plasma 6
Exec=$BIN_DIR/vanguard-icon-studio
Icon=nato-vanguard-icon-studio
Terminal=false
Categories=Graphics;Utility;Settings;KDE;
Keywords=icon;theme;nato;vanguard;plasma;svg;
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo ""
echo "[NATO Vanguard Icon Studio] Installed successfully!"
echo "  Launcher: Application Menu -> Graphics / Utilities -> NATO Vanguard Icon Studio"
echo "  Terminal: $BIN_DIR/vanguard-icon-studio"
echo ""
`;

function main() {
  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'nv-icon-maker-'));
  const pkgDir = path.join(staging, 'nato-vanguard-icon-maker');
  fs.mkdirSync(pkgDir, { recursive: true });

  fs.writeFileSync(path.join(pkgDir, 'vanguard-icon-studio.py'), PYTHON_BACKEND, { mode: 0o755 });
  fs.writeFileSync(path.join(pkgDir, 'ui.html'), NATIVE_UI_HTML, { mode: 0o644 });
  fs.writeFileSync(path.join(pkgDir, 'nato-vanguard-icon-studio.svg'), STUDIO_ICON_SVG, { mode: 0o644 });
  fs.writeFileSync(path.join(pkgDir, 'install-vanguard-icon-studio.sh'), INSTALL_SH, { mode: 0o755 });

  // Also check syntax of generated Python & Bash right during build
  execFileSync('python3', ['-B', '-m', 'py_compile', path.join(pkgDir, 'vanguard-icon-studio.py')]);
  execFileSync('bash', ['-n', path.join(pkgDir, 'install-vanguard-icon-studio.sh')]);

  const outDir = path.join(ROOT, 'public');
  fs.mkdirSync(outDir, { recursive: true });
  const outTar = path.join(outDir, 'nato-vanguard-icon-maker.tar.gz');

  execFileSync('tar', ['-czf', outTar, '-C', staging, 'nato-vanguard-icon-maker']);
  fs.rmSync(staging, { recursive: true, force: true });

  const stats = fs.statSync(outTar);
  console.log(`Built ${outTar} (${(stats.size / 1024).toFixed(1)} KB)`);
}

main();
