#!/usr/bin/env python3
"""Lightweight CLI bridge for the org.goshawk.windowsstart Plasma 6 widget.

Runs without importing PyQt6 (~25ms startup) so the native Plasma widget can query
Windows VM state & synced apps instantaneously and delegate launches/actions to
Mockingbird over Unix IPC (with direct vm_engine fallback if Mockingbird is closed).
"""

from __future__ import annotations

import base64
import json
import os
import socket
import subprocess
import sys
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

import vm_engine as engine


def _send_ipc(payload: dict, timeout: float = 2.0) -> bool:
    sock_path = engine.IPC_SOCKET_PATH
    if not sock_path.exists():
        return False
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(timeout)
            client.connect(str(sock_path))
            token = os.environ.get("XDG_ACTIVATION_TOKEN") or os.environ.get("DESKTOP_STARTUP_ID") or ""
            if token and "token" not in payload:
                payload = dict(payload, token=token)
            client.sendall((json.dumps(payload) + "\n").encode("utf-8"))
            try:
                client.recv(128)
            except OSError:
                pass
            return True
    except OSError:
        return False


def _launch_mockingbird_bg(*args: str) -> None:
    mb_bin = engine._mockingbird_exec_path()
    try:
        subprocess.Popen(
            [mb_bin, *args],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
    except Exception:
        pass


def cmd_status() -> int:
    settings = engine.load_settings()
    vm = engine.get_default_windows_vm(settings)
    pinned_desktop = engine.get_pinned_windows_apps_state()
    if vm is None:
        out = {
            "has_vm": False,
            "vm_id": "",
            "vm_name": "Windows",
            "running": False,
            "paused": False,
            "rdp_ready": False,
            "bridge_live": False,
            "coherence_only": False,
            "apps": [],
            "pinned_desktop": pinned_desktop,
        }
        print(json.dumps(out))
        return 0

    running = engine.is_vm_running(vm)
    paused = running and engine.is_vm_paused(vm)
    rdp_ready = running and not paused and engine.is_rdp_port_open(vm, timeout=0.18)
    bridge_live = rdp_ready and engine.is_coherence_host_alive(vm)
    apps = engine.load_cached_windows_apps(vm)
    out = {
        "has_vm": True,
        "vm_id": vm.id,
        "vm_name": vm.name,
        "running": running,
        "paused": paused,
        "rdp_ready": rdp_ready,
        "bridge_live": bridge_live,
        "coherence_only": bool(
            getattr(vm, "coherence_only", False) or getattr(vm, "stripped_app_engine", False)
        ),
        "apps": apps,
        "pinned_desktop": pinned_desktop,
    }
    print(json.dumps(out))
    return 0


def cmd_launch_quick(b64_payload: str) -> int:
    try:
        data = json.loads(base64.b64decode(b64_payload).decode("utf-8"))
    except Exception:
        return 1
    program = str(data.get("program") or "")
    args = str(data.get("args") or "")
    title = str(data.get("title") or "Windows App")

    if _send_ipc({"action": "launch_quick", "program": program, "args": args, "title": title}):
        return 0

    settings = engine.load_settings()
    vm = engine.get_default_windows_vm(settings)
    if vm is None:
        _launch_mockingbird_bg()
        return 0

    if engine.is_vm_running(vm) and engine.is_rdp_port_open(vm, timeout=0.25):
        engine.launch_windows_program_coherence(vm, program=program, args=args, title=title)
        return 0

    # Boot VM and let Mockingbird handle auto-wait & Coherence launch cleanly
    _launch_mockingbird_bg("--minimized", "--launch-quick", b64_payload)
    return 0


def cmd_launch_app(b64_payload: str) -> int:
    try:
        app = json.loads(base64.b64decode(b64_payload).decode("utf-8"))
    except Exception:
        return 1

    if _send_ipc({"action": "launch_app", "app": app}):
        return 0

    settings = engine.load_settings()
    vm = engine.get_default_windows_vm(settings)
    if vm is None:
        _launch_mockingbird_bg()
        return 0

    if engine.is_vm_running(vm) and engine.is_rdp_port_open(vm, timeout=0.25):
        engine.launch_windows_start_app(vm, app)
        return 0

    _launch_mockingbird_bg("--minimized", "--launch-app", b64_payload)
    return 0


def cmd_launch_pinned(slug: str) -> int:
    """Launch a persistently pinned Windows app (works even when Mockingbird is closed and VM is stopped)."""
    entry = engine.load_pinned_winapp_entry(slug)
    if not entry:
        _launch_mockingbird_bg()
        return 1
    kind = str(entry.get("kind") or "app")
    payload = entry.get("payload")
    if not isinstance(payload, dict):
        return 1
    b64 = base64.b64encode(json.dumps(payload).encode("utf-8")).decode("ascii")
    if kind == "quick":
        return cmd_launch_quick(b64)
    return cmd_launch_app(b64)


def cmd_pin_desktop(target: str, pin: bool, b64_payload: str) -> int:
    """Pin or unpin a Windows app on Goshawk's Dock Task Manager and/or App Launcher."""
    try:
        req = json.loads(base64.b64decode(b64_payload).decode("utf-8"))
    except Exception:
        return 1
    name = str(req.get("name") or "").strip()
    kind = str(req.get("kind") or "app").strip()
    payload = req.get("payload")
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except Exception:
            payload = {}
    if not name or not isinstance(payload, dict):
        return 1
    settings = engine.load_settings()
    vm = engine.get_default_windows_vm(settings)
    res = engine.pin_windows_app_to_desktop(
        vm=vm,
        name=name,
        kind=kind,
        payload=payload,
        target=target,
        pin=pin,
    )
    print(json.dumps(res))
    return 0


def cmd_pin_running_dock(b64_payload: str) -> int:
    """Identify a currently running Coherence Windows app from Goshawk Dock and pin a permanent shortcut (never xfreerdp3)."""
    window_title = ""
    child_titles: list[str] = []
    try:
        req = json.loads(base64.b64decode(b64_payload).decode("utf-8"))
        if isinstance(req, dict):
            window_title = str(req.get("title") or "").strip()
            raw_children = req.get("children")
            if isinstance(raw_children, list):
                child_titles = [str(x).strip() for x in raw_children if str(x).strip()]
    except Exception:
        window_title = ""
    settings = engine.load_settings()
    vm = engine.get_default_windows_vm(settings)
    res = engine.pin_running_windows_app_to_dock(vm, window_title=window_title, child_titles=child_titles)
    print(json.dumps(res))
    return 0 if res.get("ok") else 1


def cmd_action(action: str) -> int:
    if action == "open-mockingbird":
        if not _send_ipc({"action": "raise"}):
            _launch_mockingbird_bg()
        return 0

    if action == "run-file":
        if not _send_ipc({"action": "run_file"}):
            _launch_mockingbird_bg("--run-file")
        return 0

    if action == "sync":
        if _send_ipc({"action": "sync_apps"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and engine.is_vm_running(vm) and engine.is_rdp_port_open(vm, timeout=0.25):
            engine.sync_windows_start_menu_apps(vm)
        else:
            _launch_mockingbird_bg()
        return 0

    if action == "desktop":
        if _send_ipc({"action": "open_desktop", "fullscreen": True}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is None:
            _launch_mockingbird_bg()
            return 0
        engine.open_desktop_window(vm, fullscreen=True)
        return 0

    if action == "exit-coherence":
        if _send_ipc({"action": "exit_coherence"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and engine.is_vm_running(vm):
            engine.open_desktop_window(vm, fullscreen=True)
        return 0

    if action == "start-vm":
        if _send_ipc({"action": "start_vm"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and not engine.is_vm_running(vm):
            if getattr(vm, "coherence_only", False):
                _launch_mockingbird_bg("--minimized", "--warm-coherence")
            else:
                engine.start_vm(vm, headless=True)
        return 0

    if action == "pause-vm":
        if _send_ipc({"action": "pause_vm"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and engine.is_vm_running(vm):
            engine.pause_vm(vm)
        return 0

    if action == "resume-vm":
        if _send_ipc({"action": "resume_vm"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and engine.is_vm_running(vm):
            engine.resume_vm(vm)
        return 0

    if action == "shutdown-vm":
        if _send_ipc({"action": "shutdown_vm"}):
            return 0
        settings = engine.load_settings()
        vm = engine.get_default_windows_vm(settings)
        if vm is not None and engine.is_vm_running(vm):
            engine.shutdown_vm(vm)
        return 0

    return 1


def main() -> int:
    if len(sys.argv) < 2:
        return cmd_status()
    sub = sys.argv[1]
    if sub == "status":
        return cmd_status()
    if sub == "launch-quick" and len(sys.argv) >= 3:
        return cmd_launch_quick(sys.argv[2])
    if sub == "launch-app" and len(sys.argv) >= 3:
        return cmd_launch_app(sys.argv[2])
    if sub == "launch-pinned" and len(sys.argv) >= 3:
        return cmd_launch_pinned(sys.argv[2])
    if sub == "pin-dock" and len(sys.argv) >= 3:
        return cmd_pin_desktop("dock", True, sys.argv[2])
    if sub == "unpin-dock" and len(sys.argv) >= 3:
        return cmd_pin_desktop("dock", False, sys.argv[2])
    if sub == "pin-launcher" and len(sys.argv) >= 3:
        return cmd_pin_desktop("launcher", True, sys.argv[2])
    if sub == "unpin-launcher" and len(sys.argv) >= 3:
        return cmd_pin_desktop("launcher", False, sys.argv[2])
    if sub == "pin-running-dock" and len(sys.argv) >= 3:
        return cmd_pin_running_dock(sys.argv[2])
    if sub == "cleanup-freerdp-pins":
        engine.cleanup_broken_freerdp_dock_launchers()
        return 0
    return cmd_action(sub)


if __name__ == "__main__":
    raise SystemExit(main())
