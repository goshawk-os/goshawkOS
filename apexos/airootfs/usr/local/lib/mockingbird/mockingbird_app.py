#!/usr/bin/env python3
"""Mockingbird — Parallels-Inspired Virtualization & Windows Coherence Studio for Goshawk OS.

Native PyQt6 desktop application for running Windows 11/10 (in full desktop or seamless
Coherence RemoteApp mode) and Linux distributions side-by-side on Goshawk OS.
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from typing import Optional
from urllib.parse import unquote, urlparse

# Ensure sibling vm_engine.py is importable regardless of cwd
APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from PyQt6.QtCore import QEvent, QPoint, QRectF, Qt, QThread, QTimer, pyqtSignal
from PyQt6.QtGui import (
    QAction,
    QColor,
    QCursor,
    QDragEnterEvent,
    QDropEvent,
    QIcon,
    QPainter,
    QPainterPath,
    QPalette,
    QPixmap,
)
from PyQt6.QtWidgets import (
    QApplication,
    QCheckBox,
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFileDialog,
    QFormLayout,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMenu,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QStackedWidget,
    QSystemTrayIcon,
    QVBoxLayout,
    QWidget,
)

import vm_engine as engine


APP_NAME = "Mockingbird"
APP_VERSION = "1.1.0"

COHERENCE_QUICK_APPS = [
    ("File Explorer", "C:\\Windows\\explorer.exe", "", "Windows Explorer"),
    ("Settings", "C:\\Windows\\explorer.exe", "ms-settings:", "Windows Settings"),
    ("PowerShell", "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "", "PowerShell"),
    ("Control Panel", "C:\\Windows\\System32\\control.exe", "", "Control Panel"),
    ("Task Manager", "C:\\Windows\\System32\\taskmgr.exe", "", "Task Manager"),
    ("Notepad", "C:\\Windows\\System32\\notepad.exe", "", "Notepad"),
]


def normalize_cli_path(raw: str) -> str:
    text = raw.strip()
    if not text:
        return ""
    if text.startswith("file://"):
        parsed = urlparse(text)
        return unquote(parsed.path)
    return text


def send_to_existing_instance(file_path: str = "", action: str = "") -> bool:
    """If Mockingbird is already running, forward the request over Unix IPC and return True."""
    sock_path = engine.IPC_SOCKET_PATH
    if not sock_path.exists():
        return False
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(2.0)
            client.connect(str(sock_path))
            token = os.environ.get("XDG_ACTIVATION_TOKEN") or os.environ.get("DESKTOP_STARTUP_ID") or ""
            if action:
                payload = {"action": action, "path": file_path, "token": token}
            elif file_path:
                payload = {"action": "open_file", "path": file_path, "token": token}
            else:
                payload = {"action": "raise", "token": token}
            client.sendall((json.dumps(payload) + "\n").encode("utf-8"))
            try:
                client.recv(128)
            except OSError:
                pass
            return True
    except OSError:
        # Stale socket left over from an unclean exit
        try:
            sock_path.unlink()
        except OSError:
            pass
        return False


class SingleInstanceServer(QThread):
    open_file_requested = pyqtSignal(str)
    raise_requested = pyqtSignal(str)
    windows_start_requested = pyqtSignal(str)
    widget_action_requested = pyqtSignal(dict)

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self._stop = False
        self._server_sock: Optional[socket.socket] = None

    def run(self) -> None:
        sock_path = engine.IPC_SOCKET_PATH
        sock_path.parent.mkdir(parents=True, exist_ok=True)
        if sock_path.exists():
            try:
                sock_path.unlink()
            except OSError:
                pass

        try:
            srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            srv.bind(str(sock_path))
            os.chmod(sock_path, 0o600)
            srv.listen(8)
            srv.settimeout(0.6)
            self._server_sock = srv
        except OSError:
            return

        while not self._stop:
            try:
                conn, _ = srv.accept()
            except socket.timeout:
                continue
            except OSError:
                break

            with conn:
                try:
                    conn.settimeout(2.0)
                    raw = conn.recv(65536).decode("utf-8", errors="ignore").strip()
                    if raw:
                        msg = json.loads(raw.splitlines()[0])
                        action = msg.get("action")
                        path_val = str(msg.get("path", "")).strip()
                        token = str(msg.get("token", "")).strip()
                        if action == "open_file" and path_val:
                            self.open_file_requested.emit(path_val)
                        elif action == "toggle_windows_start":
                            self.windows_start_requested.emit(token)
                        elif action in (
                            "launch_quick",
                            "launch_app",
                            "sync_apps",
                            "open_desktop",
                            "run_file",
                            "enter_coherence",
                            "exit_coherence",
                            "start_vm",
                            "pause_vm",
                            "resume_vm",
                            "shutdown_vm",
                        ):
                            self.widget_action_requested.emit(msg)
                        else:
                            self.raise_requested.emit(token)
                    conn.sendall(b"ok\n")
                except Exception:
                    pass

        try:
            srv.close()
        except OSError:
            pass
        try:
            if sock_path.exists():
                sock_path.unlink()
        except OSError:
            pass

    def stop(self) -> None:
        self._stop = True
        if self._server_sock is not None:
            try:
                self._server_sock.close()
            except OSError:
                pass


class CoherenceLaunchWorker(QThread):
    status_changed = pyqtSignal(str)
    succeeded = pyqtSignal(str)
    failed = pyqtSignal(str)

    def __init__(
        self,
        vm: engine.VMProfile,
        file_path: Optional[Path] = None,
        program: str = "",
        args: str = "",
        title: str = "",
        start_app: Optional[dict] = None,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.file_path = file_path
        self.program = program
        self.args = args
        self.title = title
        self.start_app = start_app
        self._cancelled = False

    def cancel(self) -> None:
        self._cancelled = True

    def run(self) -> None:
        try:
            ready = engine.wait_for_windows_coherence_ready(
                self.vm,
                timeout_sec=120,
                progress_cb=lambda msg: self.status_changed.emit(msg),
                cancel_check=lambda: self._cancelled,
            )
            if self._cancelled:
                self.failed.emit("Launch cancelled.")
                return
            if not ready:
                self.failed.emit(
                    f"Timed out waiting for Windows Coherence RDP in '{self.vm.name}' (port {self.vm.rdp_port}). "
                    "Open the VM desktop to finish Windows sign-in or apply Enable-Mockingbird-Coherence.reg."
                )
                return

            if self.file_path is not None:
                self.status_changed.emit(f"Launching '{self.file_path.name}' in {self.vm.name} Coherence mode…")
                engine.launch_windows_file_in_coherence(self.vm, self.file_path)
                self.succeeded.emit(f"Launched '{self.file_path.name}' in {self.vm.name} (Coherence mode).")
            elif self.start_app is not None:
                label = str(self.start_app.get("name") or "Windows App")
                self.status_changed.emit(f"Launching {label} in {self.vm.name} Coherence mode…")
                engine.launch_windows_start_app(self.vm, self.start_app)
                self.succeeded.emit(f"Launched {label} in {self.vm.name} (Coherence mode).")
            else:
                label = self.title or Path(self.program).name
                self.status_changed.emit(f"Launching {label} in {self.vm.name} Coherence mode…")
                engine.launch_windows_program_coherence(self.vm, self.program, self.args, self.title)
                self.succeeded.emit(f"Launched {label} in {self.vm.name} (Coherence mode).")
        except Exception as exc:
            self.failed.emit(str(exc))


class SyncWindowsAppsWorker(QThread):
    status_changed = pyqtSignal(str)
    synced = pyqtSignal(str, list)
    failed = pyqtSignal(str)

    def __init__(self, vm: engine.VMProfile, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.vm = vm

    def run(self) -> None:
        try:
            ready = engine.wait_for_windows_coherence_ready(
                self.vm,
                timeout_sec=120,
                progress_cb=lambda msg: self.status_changed.emit(msg),
            )
            if not ready:
                self.failed.emit(
                    f"Could not reach Windows Coherence RDP in '{self.vm.name}' to sync Start Menu apps."
                )
                return
            self.status_changed.emit(f"Scanning Windows Start Menu shortcuts in '{self.vm.name}'…")
            apps = engine.sync_windows_start_menu_apps(self.vm)
            self.synced.emit(self.vm.id, apps)
        except Exception as exc:
            self.failed.emit(str(exc))


class ShutdownVMWorker(QThread):
    finished_result = pyqtSignal(str, str, bool, str)

    def __init__(self, vm: engine.VMProfile, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.vm = vm

    def run(self) -> None:
        try:
            ok = engine.shutdown_vm(self.vm)
            stopped = not engine.is_vm_running(self.vm)
            if ok and not stopped:
                for _ in range(30):
                    if not engine.is_vm_running(self.vm):
                        stopped = True
                        break
                    time.sleep(0.5)
            self.finished_result.emit(self.vm.id, self.vm.name, stopped, "")
        except Exception as exc:
            self.finished_result.emit(self.vm.id, self.vm.name, False, str(exc))


class StartVMWorker(QThread):
    status_changed = pyqtSignal(str)
    succeeded = pyqtSignal()
    failed = pyqtSignal(str)

    def __init__(
        self,
        vm: engine.VMProfile,
        headless: bool = False,
        attach_iso: bool = True,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.headless = headless
        self.attach_iso = attach_iso
        self._spice_requested = False

    def request_spice(self) -> None:
        self._spice_requested = True

    def run(self) -> None:
        try:
            if not self.headless and engine.should_boot_into_rdp_desktop(self.vm):
                self.status_changed.emit(f"Starting '{self.vm.name}' and waiting for seamless Windows Desktop…")
                engine.start_vm(self.vm, headless=True, attach_iso=self.attach_iso)
                boot_t0 = time.monotonic()
                ready = engine.wait_for_windows_coherence_ready(
                    self.vm,
                    timeout_sec=120,
                    progress_cb=lambda _msg: self.status_changed.emit(
                        f"Waiting for seamless Windows Desktop in '{self.vm.name}'… "
                        f"({int(time.monotonic() - boot_t0)}s — click Open SPICE Console for BIOS/recovery)"
                    ),
                    cancel_check=lambda: self._spice_requested,
                )
                if self._spice_requested or not ready:
                    engine.open_desktop_window(self.vm, force_spice=True, _allow_autostart=False)
                else:
                    engine.open_desktop_window(self.vm, force_spice=False, _allow_autostart=False)
                self.succeeded.emit()
                return

            engine.start_vm(self.vm, headless=self.headless, attach_iso=self.attach_iso)
            self.succeeded.emit()
        except Exception as exc:
            self.failed.emit(str(exc))


class OpenDesktopWorker(QThread):
    succeeded = pyqtSignal()
    failed = pyqtSignal(str)

    def __init__(
        self,
        vm: engine.VMProfile,
        fullscreen: Optional[bool] = None,
        force_spice: bool = False,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.fullscreen = fullscreen
        self.force_spice = force_spice

    def run(self) -> None:
        try:
            engine.open_desktop_window(self.vm, fullscreen=self.fullscreen, force_spice=self.force_spice)
            self.succeeded.emit()
        except Exception as exc:
            self.failed.emit(str(exc))


class PrepareGuestToolsWorker(QThread):
    status_changed = pyqtSignal(str)
    finished_ok = pyqtSignal(str, bool, bool)  # iso_path, hot_inserted, has_virtio
    failed = pyqtSignal(str)

    def __init__(
        self,
        vm: Optional[engine.VMProfile] = None,
        download_virtio: bool = True,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.download_virtio = download_virtio

    def run(self) -> None:
        try:
            virtio_ok = engine.get_cached_virtio_guest_tools() is not None
            if self.download_virtio and not virtio_ok:
                self.status_changed.emit(
                    "Downloading Fedora VirtIO Guest Tools (SPICE clipboard + VirtIO-GPU drivers)…"
                )

                def _on_prog(dl: int, total: int) -> None:
                    dl_mb = dl / (1024 * 1024)
                    if total > 0:
                        tot_mb = total / (1024 * 1024)
                        pct = int((dl * 100) / total)
                        self.status_changed.emit(
                            f"Downloading VirtIO Guest Tools… {dl_mb:.1f} / {tot_mb:.1f} MB ({pct}%)"
                        )
                    else:
                        self.status_changed.emit(f"Downloading VirtIO Guest Tools… {dl_mb:.1f} MB")

                try:
                    engine.download_virtio_guest_tools(progress_cb=_on_prog)
                    virtio_ok = True
                except Exception as exc:
                    # Non-fatal: still build the CD with auto-download fallback inside Setup-Mockingbird-Windows.bat
                    self.status_changed.emit(f"VirtIO cache skipped ({exc}); building setup CD…")

            self.status_changed.emit("Building MOCKINGBIRD Windows Guest Tools & GPU CD image…")
            iso_path = engine.build_guest_tools_iso(include_virtio_download=False, force_rebuild=True)
            hot_inserted = False
            if self.vm is not None and engine.is_vm_running(self.vm):
                self.status_changed.emit(f"Inserting MOCKINGBIRD CD into '{self.vm.name}'…")
                hot_inserted = engine.insert_guest_tools_cd(self.vm, iso_path)
            self.finished_ok.emit(str(iso_path), hot_inserted, virtio_ok)
        except Exception as exc:
            self.failed.emit(str(exc))


class VfioConfigWorker(QThread):
    finished_result = pyqtSignal(bool, str)

    def __init__(
        self,
        enable: bool,
        gpu: Optional[dict] = None,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.enable = enable
        self.gpu = gpu

    def run(self) -> None:
        if self.enable and self.gpu is not None:
            ok, msg = engine.configure_vfio_passthrough(self.gpu)
        else:
            ok, msg = engine.disable_vfio_passthrough()
        self.finished_result.emit(ok, msg)


class WindowsCredentialsDialog(QDialog):
    """Prompt cleanly for Windows Username & Password (or offer Guest Tools CD without a password)."""

    def __init__(
        self,
        vm: engine.VMProfile,
        purpose: str = "Coherence & GPU Setup",
        allow_cd_fallback: bool = True,
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.use_cd_instead = False
        self.setWindowTitle(f"Windows Sign-In — {vm.name}")
        self.setMinimumWidth(460)

        lay = QVBoxLayout(self)
        lay.setSpacing(12)

        intro = QLabel(
            f"Enter the Windows account Username and Password for <b>{vm.name}</b> so Mockingbird can run "
            f"{purpose} automatically without manual copy/paste."
        )
        intro.setWordWrap(True)
        lay.addWidget(intro)

        hint = QLabel(
            "Tip: Windows requires an actual Account Password (not only a Windows Hello PIN) for automatic "
            "Coherence login. If you haven't enabled Remote Desktop yet, click 'Use Guest Tools CD Instead' below."
        )
        hint.setWordWrap(True)
        hint.setStyleSheet("color: #6B7280; font-size: 12px;")
        lay.addWidget(hint)

        form = QFormLayout()
        form.setSpacing(8)
        self.user_edit = QLineEdit(vm.rdp_user or "Windows")
        self.user_edit.setPlaceholderText("Your Windows username (run 'whoami' if unsure)")
        self.pass_edit = QLineEdit(vm.rdp_password or "")
        self.pass_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.pass_edit.setPlaceholderText("Your Windows account password")
        form.addRow("Windows Username:", self.user_edit)
        form.addRow("Windows Password:", self.pass_edit)
        lay.addLayout(form)

        btn_row = QHBoxLayout()
        if allow_cd_fallback:
            cd_btn = QPushButton("Use Guest Tools CD Instead (No Password)")
            cd_btn.clicked.connect(self._choose_cd)
            btn_row.addWidget(cd_btn)
        btn_row.addStretch(1)
        cancel_btn = QPushButton("Cancel")
        cancel_btn.clicked.connect(self.reject)
        save_btn = QPushButton("Save && Continue")
        save_btn.setObjectName("primaryBtn")
        save_btn.setDefault(True)
        save_btn.clicked.connect(self._save_and_accept)
        btn_row.addWidget(cancel_btn)
        btn_row.addWidget(save_btn)
        lay.addLayout(btn_row)

    def _choose_cd(self) -> None:
        self.use_cd_instead = True
        self.accept()

    def _save_and_accept(self) -> None:
        user = self.user_edit.text().strip()
        pwd = self.pass_edit.text()
        if not user or not pwd:
            QMessageBox.warning(
                self,
                "Password Required",
                "Enter both your Windows Username and Password, or click 'Use Guest Tools CD Instead'.",
            )
            return
        self.vm.rdp_user = user
        self.vm.rdp_password = pwd
        engine.save_vm(self.vm)
        self.accept()


def build_monotone_tray_icon(is_dark: bool) -> QIcon:
    """Create a crisp monotone Mockingbird icon matching KDE Plasma's symbolic tray icons."""
    # Prefer system/user symbolic theme icon so Plasma's StatusNotifierItem recolors it natively
    if QIcon.hasThemeIcon("mockingbird-symbolic"):
        themed = QIcon.fromTheme("mockingbird-symbolic")
        if not themed.isNull():
            return themed

    # Fallback: render the twin Coherence bars + soaring Mockingbird silhouette cleanly in monochrome
    fg = QColor("#EFF0F1") if is_dark else QColor("#232629")
    icon = QIcon()
    for sz in (22, 32, 48):
        pm = QPixmap(sz, sz)
        pm.fill(Qt.GlobalColor.transparent)
        p = QPainter(pm)
        p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        scale = sz / 22.0
        p.scale(scale, scale)
        p.setPen(Qt.PenStyle.NoPen)

        # Twin Coherence bars
        p.setBrush(fg)
        p.drawRoundedRect(QRectF(2.5, 4.0, 2.4, 14.0), 1.2, 1.2)
        fg_soft = QColor(fg)
        fg_soft.setAlphaF(0.72)
        p.setBrush(fg_soft)
        p.drawRoundedRect(QRectF(6.4, 4.0, 2.4, 14.0), 1.2, 1.2)

        # Soaring Mockingbird upper wing
        p.setBrush(fg)
        wing = QPainterPath()
        wing.moveTo(5.4, 14.9)
        wing.cubicTo(8.4, 9.0, 13.0, 5.6, 19.6, 6.4)
        wing.cubicTo(17.3, 8.8, 16.4, 10.6, 16.0, 12.9)
        wing.cubicTo(13.5, 14.0, 10.0, 15.0, 5.4, 14.9)
        wing.closeSubpath()
        p.drawPath(wing)

        # Lower accent feather
        fg_mid = QColor(fg)
        fg_mid.setAlphaF(0.84)
        p.setBrush(fg_mid)
        tail = QPainterPath()
        tail.moveTo(9.6, 17.0)
        tail.cubicTo(12.7, 15.1, 15.8, 14.8, 19.3, 15.9)
        tail.cubicTo(16.7, 17.9, 12.8, 18.5, 9.6, 17.0)
        tail.closeSubpath()
        p.drawPath(tail)

        p.end()
        icon.addPixmap(pm)
    return icon


class CoherenceToggleSwitch(QPushButton):
    """Clean pill-track On/Off switch for toggling Windows Coherence mode."""

    def __init__(self, checked: bool = False, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.setCheckable(True)
        self.setChecked(checked)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setFixedHeight(32)
        self._refresh_label()
        self.toggled.connect(lambda _c: self._refresh_label())

    def _refresh_label(self) -> None:
        state_txt = "ON" if self.isChecked() else "OFF"
        self.setText(f"Coherence: {state_txt}")
        if self.isChecked():
            self.setStyleSheet(
                "QPushButton {"
                " background-color: #10B981; color: #FFFFFF; border: 1px solid #059669;"
                " border-radius: 16px; padding: 4px 14px; font-weight: 600; font-size: 12px;"
                "}"
                "QPushButton:hover { background-color: #059669; }"
            )
        else:
            self.setStyleSheet(
                "QPushButton {"
                " background-color: rgba(148, 163, 184, 0.16); color: palette(text);"
                " border: 1px solid rgba(148, 163, 184, 0.38);"
                " border-radius: 16px; padding: 4px 14px; font-weight: 600; font-size: 12px;"
                "}"
                "QPushButton:hover { background-color: rgba(148, 163, 184, 0.28); }"
            )


class WindowsStartMenuPopup(QFrame):
    """Parallels-style searchable Windows Start Menu popup triggered from Goshawk's dock."""

    launch_quick_requested = pyqtSignal(str, str, str)
    launch_app_requested = pyqtSignal(dict)
    run_file_requested = pyqtSignal()
    sync_apps_requested = pyqtSignal()
    open_desktop_requested = pyqtSignal()
    open_mockingbird_requested = pyqtSignal()
    enter_coherence_requested = pyqtSignal()
    exit_coherence_requested = pyqtSignal()
    shutdown_vm_requested = pyqtSignal()

    def __init__(self, is_dark: bool, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self._is_dark = is_dark
        self._apps: list[dict] = []
        self._vm_name = "Windows"
        self._vm_running = False
        self._rdp_ready = False
        self._coherence_active = False
        self._syncing = False
        self._shown_at = 0.0
        self._was_activated = False

        self.setObjectName("winStartPopup")
        self.setWindowTitle("Windows Start Menu")
        win_icon = QIcon.fromTheme("mockingbird-windows-start")
        if win_icon.isNull():
            for icon_cand in (
                Path("/usr/share/icons/Goshawk/scalable/apps/mockingbird-windows-start.svg"),
                Path("/usr/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg"),
                Path.home() / ".local/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg",
            ):
                if icon_cand.is_file():
                    win_icon = QIcon(str(icon_cand))
                    break
        if not win_icon.isNull():
            self.setWindowIcon(win_icon)

        # Use a real frameless top-level window instead of Qt.WindowType.Popup:
        # Wayland's xdg_shell rejects parentless xdg_popup surfaces when the parent
        # app is minimized to tray or unfocused.
        self.setWindowFlags(
            Qt.WindowType.Window
            | Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, False)
        self.setFixedSize(440, 560)
        self._build_ui()
        self._apply_style()

    def _build_ui(self) -> None:
        lay = QVBoxLayout(self)
        lay.setContentsMargins(16, 14, 16, 14)
        lay.setSpacing(10)

        # Header row: Windows icon + title + sync + close button
        hdr = QHBoxLayout()
        hdr.setSpacing(8)
        title_col = QVBoxLayout()
        title_col.setSpacing(1)
        self.title_lbl = QLabel("Windows Start Menu")
        self.title_lbl.setObjectName("wsTitle")
        self.status_lbl = QLabel("Checking Windows VM…")
        self.status_lbl.setObjectName("wsMuted")
        title_col.addWidget(self.title_lbl)
        title_col.addWidget(self.status_lbl)
        hdr.addLayout(title_col, 1)

        self.sync_btn = QPushButton("Sync Apps")
        self.sync_btn.setObjectName("wsSmallBtn")
        self.sync_btn.clicked.connect(self.sync_apps_requested.emit)
        hdr.addWidget(self.sync_btn)

        close_btn = QPushButton("✕")
        close_btn.setObjectName("wsSmallBtn")
        close_btn.setFixedSize(30, 30)
        close_btn.setToolTip("Close Start Menu (Esc)")
        close_btn.clicked.connect(self.hide)
        hdr.addWidget(close_btn)
        lay.addLayout(hdr)

        # Search input
        self.search_edit = QLineEdit()
        self.search_edit.setObjectName("wsSearch")
        self.search_edit.setPlaceholderText("Search Windows apps…")
        self.search_edit.setClearButtonEnabled(True)
        self.search_edit.textChanged.connect(self._rebuild_app_list)
        self.search_edit.returnPressed.connect(self._launch_first_matching)
        lay.addWidget(self.search_edit)

        # Pinned Windows quick apps
        pinned_lbl = QLabel("Pinned Windows Tools")
        pinned_lbl.setObjectName("wsSection")
        lay.addWidget(pinned_lbl)

        grid = QGridLayout()
        grid.setSpacing(6)
        quick_items = COHERENCE_QUICK_APPS[:5]
        for idx, (label, prog, args, title) in enumerate(quick_items):
            btn = QPushButton(label)
            btn.setObjectName("wsQuickBtn")
            btn.setMinimumHeight(32)
            btn.clicked.connect(
                lambda _c=False, p=prog, a=args, t=title: self._emit_and_close(
                    lambda: self.launch_quick_requested.emit(p, a, t)
                )
            )
            grid.addWidget(btn, idx // 3, idx % 3)

        run_exe_btn = QPushButton("Run .exe…")
        run_exe_btn.setObjectName("wsQuickBtn")
        run_exe_btn.setMinimumHeight(32)
        run_exe_btn.clicked.connect(lambda: self._emit_and_close(self.run_file_requested.emit))
        grid.addWidget(run_exe_btn, 1, 2)
        lay.addLayout(grid)

        # All Windows Apps list
        apps_hdr = QHBoxLayout()
        self.apps_section_lbl = QLabel("All Windows Apps")
        self.apps_section_lbl.setObjectName("wsSection")
        apps_hdr.addWidget(self.apps_section_lbl, 1)
        lay.addLayout(apps_hdr)

        self.apps_list = QListWidget()
        self.apps_list.setObjectName("wsAppsList")
        self.apps_list.setSpacing(2)
        self.apps_list.itemActivated.connect(self._on_app_activated)
        self.apps_list.itemClicked.connect(self._on_app_activated)
        lay.addWidget(self.apps_list, 1)

        # Footer controls
        sep = QFrame()
        sep.setFrameShape(QFrame.Shape.HLine)
        sep.setObjectName("wsSep")
        lay.addWidget(sep)

        footer = QHBoxLayout()
        footer.setSpacing(6)

        btn_mb = QPushButton("Mockingbird")
        btn_mb.setObjectName("wsFooterBtn")
        btn_mb.clicked.connect(lambda: self._emit_and_close(self.open_mockingbird_requested.emit))
        footer.addWidget(btn_mb)

        btn_desk = QPushButton("Full Desktop")
        btn_desk.setObjectName("wsFooterBtn")
        btn_desk.clicked.connect(lambda: self._emit_and_close(self.open_desktop_requested.emit))
        footer.addWidget(btn_desk)

        self.coherence_switch = CoherenceToggleSwitch(checked=False)
        self.coherence_switch.setToolTip("Turn Windows Coherence mode On or Off")
        self.coherence_switch.clicked.connect(self._on_coherence_switch_clicked)
        footer.addWidget(self.coherence_switch)

        self.shutdown_btn = QPushButton("Shut Down")
        self.shutdown_btn.setObjectName("wsDangerBtn")
        self.shutdown_btn.clicked.connect(lambda: self._emit_and_close(self.shutdown_vm_requested.emit))
        footer.addWidget(self.shutdown_btn)

        lay.addLayout(footer)

    def _apply_style(self) -> None:
        if self._is_dark:
            bg = "#141824"
            border = "#2D364A"
            surface = "#1D2333"
            hover = "#273046"
            text = "#F3F4F6"
            muted = "#94A3B8"
            accent = "#2563EB"
        else:
            bg = "#F8FAFC"
            border = "#CBD5E1"
            surface = "#FFFFFF"
            hover = "#E2E8F0"
            text = "#0F172A"
            muted = "#475569"
            accent = "#2563EB"

        self.setStyleSheet(
            f"""
            QFrame#winStartPopup {{
                background-color: {bg};
                border: 1px solid {border};
                border-radius: 14px;
            }}
            QLabel#wsTitle {{
                font-size: 15px;
                font-weight: 700;
                color: {text};
            }}
            QLabel#wsMuted {{
                font-size: 11px;
                color: {muted};
            }}
            QLabel#wsSection {{
                font-size: 11px;
                font-weight: 700;
                color: {muted};
                text-transform: uppercase;
            }}
            QLineEdit#wsSearch {{
                background-color: {surface};
                color: {text};
                border: 1px solid {border};
                border-radius: 9px;
                padding: 8px 12px;
                font-size: 13px;
            }}
            QLineEdit#wsSearch:focus {{
                border-color: {accent};
            }}
            QPushButton#wsQuickBtn, QPushButton#wsSmallBtn, QPushButton#wsFooterBtn {{
                background-color: {surface};
                color: {text};
                border: 1px solid {border};
                border-radius: 8px;
                padding: 5px 10px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton#wsQuickBtn:hover, QPushButton#wsSmallBtn:hover, QPushButton#wsFooterBtn:hover {{
                background-color: {hover};
            }}
            QPushButton#wsDangerBtn {{
                background-color: #DC2626;
                color: #FFFFFF;
                border: 1px solid #B91C1C;
                border-radius: 8px;
                padding: 5px 10px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton#wsDangerBtn:hover {{
                background-color: #B91C1C;
            }}
            QListWidget#wsAppsList {{
                background-color: {surface};
                color: {text};
                border: 1px solid {border};
                border-radius: 10px;
                padding: 4px;
                outline: none;
                font-size: 13px;
            }}
            QListWidget#wsAppsList::item {{
                padding: 8px 10px;
                border-radius: 7px;
            }}
            QListWidget#wsAppsList::item:hover {{
                background-color: {hover};
            }}
            QListWidget#wsAppsList::item:selected {{
                background-color: {accent};
                color: #FFFFFF;
            }}
            QFrame#wsSep {{
                color: {border};
                background-color: {border};
                max-height: 1px;
            }}
            """
        )

    def _emit_and_close(self, fn) -> None:
        self.hide()
        fn()

    def _on_coherence_switch_clicked(self, checked: bool) -> None:
        if checked:
            self._emit_and_close(self.enter_coherence_requested.emit)
        else:
            self._emit_and_close(self.exit_coherence_requested.emit)

    def set_state(
        self,
        vm_name: str,
        running: bool,
        rdp_ready: bool,
        apps: list[dict],
        syncing: bool = False,
        coherence_active: bool = False,
    ) -> None:
        self._vm_name = vm_name
        self._vm_running = running
        self._rdp_ready = rdp_ready
        self._coherence_active = coherence_active
        self._apps = list(apps)
        self._syncing = syncing

        self.title_lbl.setText(f"{vm_name} — Start Menu")
        if syncing:
            self.status_lbl.setText("Syncing Windows Start Menu apps…")
        elif coherence_active:
            self.status_lbl.setText("● Coherence Active · Windows apps float natively on Goshawk OS")
        elif rdp_ready:
            self.status_lbl.setText("● Coherence Ready · Switch Coherence ON or click any app")
        elif running:
            self.status_lbl.setText("● VM Running · Waiting for Windows Coherence")
        else:
            self.status_lbl.setText("○ VM Stopped · Switch Coherence ON or click an app to boot")

        self.coherence_switch.blockSignals(True)
        self.coherence_switch.setChecked(coherence_active)
        self.coherence_switch.blockSignals(False)
        self.sync_btn.setEnabled(not syncing)
        self.sync_btn.setText("Syncing…" if syncing else "Sync Apps")
        self.shutdown_btn.setVisible(running)
        self._rebuild_app_list()

    def _rebuild_app_list(self) -> None:
        query = self.search_edit.text().strip().lower()
        self.apps_list.clear()

        if not self._apps:
            hint = (
                "Syncing Windows Start Menu shortcuts…"
                if self._syncing
                else "No synced Windows apps yet — click 'Sync Apps' above to pull your Windows Start Menu."
            )
            placeholder = QListWidgetItem(hint)
            placeholder.setFlags(Qt.ItemFlag.NoItemFlags)
            self.apps_list.addItem(placeholder)
            self.apps_section_lbl.setText("All Windows Apps (0)")
            return

        matched = [
            app
            for app in self._apps
            if not query
            or query in str(app.get("name", "")).lower()
            or query in str(app.get("category", "")).lower()
        ]
        self.apps_section_lbl.setText(f"All Windows Apps ({len(matched)})")

        if not matched:
            empty = QListWidgetItem(f"No Windows apps matching '{self.search_edit.text().strip()}'")
            empty.setFlags(Qt.ItemFlag.NoItemFlags)
            self.apps_list.addItem(empty)
            return

        for app in matched:
            name = str(app.get("name", "Windows App"))
            cat = str(app.get("category", "")).strip()
            label = f"{name}   ·   {cat}" if cat and cat.lower() != "apps" else name
            item = QListWidgetItem(label)
            item.setData(Qt.ItemDataRole.UserRole, app)
            self.apps_list.addItem(item)

    def _on_app_activated(self, item: QListWidgetItem) -> None:
        app = item.data(Qt.ItemDataRole.UserRole)
        if isinstance(app, dict):
            self._emit_and_close(lambda: self.launch_app_requested.emit(app))

    def _launch_first_matching(self) -> None:
        for i in range(self.apps_list.count()):
            item = self.apps_list.item(i)
            app = item.data(Qt.ItemDataRole.UserRole) if item is not None else None
            if isinstance(app, dict):
                self._emit_and_close(lambda a=app: self.launch_app_requested.emit(a))
                return

    def show_near_dock(self, activation_token: str = "") -> None:
        if isinstance(activation_token, str) and activation_token:
            os.environ["XDG_ACTIVATION_TOKEN"] = activation_token

        cursor_pos = QCursor.pos()
        screen = QApplication.screenAt(cursor_pos) or QApplication.primaryScreen()
        if screen is not None:
            avail = screen.availableGeometry()
            # Position cleanly above the bottom dock near cursor X (clamped inside screen on X11)
            x = cursor_pos.x() - self.width() // 2
            x = max(avail.left() + 12, min(x, avail.right() - self.width() - 12))
            y = avail.bottom() - self.height() - 12
            if y < avail.top() + 12:
                y = avail.top() + 12
            self.move(QPoint(x, y))

        self._shown_at = time.monotonic()
        self._was_activated = False
        self.search_edit.clear()
        self.show()
        self.raise_()
        self.activateWindow()
        wh = self.windowHandle()
        if wh is not None:
            wh.requestActivate()
        self.search_edit.setFocus()

    def changeEvent(self, event) -> None:
        if event.type() == QEvent.Type.WindowActivate:
            self._was_activated = True
        elif event.type() == QEvent.Type.WindowDeactivate:
            if self._was_activated and (time.monotonic() - self._shown_at) > 0.25:
                self.hide()
        super().changeEvent(event)

    def mousePressEvent(self, event) -> None:
        if event.button() == Qt.MouseButton.LeftButton and event.position().y() <= 56:
            wh = self.windowHandle()
            if wh is not None and wh.startSystemMove():
                event.accept()
                return
        super().mousePressEvent(event)

    def keyPressEvent(self, event) -> None:
        if event.key() == Qt.Key.Key_Escape:
            self.hide()
            return
        super().keyPressEvent(event)


class CreateVMWorker(QThread):
    finished_ok = pyqtSignal(object)
    failed = pyqtSignal(str)

    def __init__(self, kwargs: dict, start_after: bool = False, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.kwargs = kwargs
        self.start_after = start_after

    def run(self) -> None:
        try:
            vm = engine.create_vm(**self.kwargs)
            if self.start_after:
                engine.start_vm(vm, headless=False, attach_iso=True)
            self.finished_ok.emit(vm)
        except Exception as exc:
            self.failed.emit(str(exc))


class InstallDepsWorker(QThread):
    finished_result = pyqtSignal(bool, str)

    def __init__(self, cmd: list[str], parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.cmd = cmd

    def run(self) -> None:
        try:
            res = subprocess.run(self.cmd, capture_output=True, text=True)
            if res.returncode == 0:
                self.finished_result.emit(True, "Virtualization stack installed successfully.")
            else:
                detail = (res.stderr or res.stdout or f"Exit code {res.returncode}").strip()
                self.finished_result.emit(False, detail[-600:])
        except Exception as exc:
            self.finished_result.emit(False, str(exc))


class VMSettingsDialog(QDialog):
    def __init__(self, vm: engine.VMProfile, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.vm = vm
        self.setWindowTitle(f"VM Settings — {vm.name}")
        self.setMinimumWidth(520)

        layout = QVBoxLayout(self)
        form = QFormLayout()
        form.setSpacing(10)

        self.name_edit = QLineEdit(vm.name)
        form.addRow("VM Name:", self.name_edit)

        self.ram_spin = QSpinBox()
        self.ram_spin.setRange(1024, 131072)
        self.ram_spin.setSingleStep(1024)
        self.ram_spin.setSuffix(" MB")
        self.ram_spin.setValue(vm.ram_mb)
        form.addRow("Memory (RAM):", self.ram_spin)

        self.cpu_spin = QSpinBox()
        self.cpu_spin.setRange(1, max(2, os.cpu_count() or 16))
        self.cpu_spin.setValue(vm.cpus)
        form.addRow("CPU Cores:", self.cpu_spin)

        iso_row = QHBoxLayout()
        self.iso_edit = QLineEdit(vm.iso_path)
        self.iso_edit.setPlaceholderText("No ISO attached")
        iso_browse = QPushButton("Browse…")
        iso_browse.clicked.connect(self._browse_iso)
        iso_eject = QPushButton("Eject")
        iso_eject.clicked.connect(lambda: self.iso_edit.setText(""))
        iso_row.addWidget(self.iso_edit, 1)
        iso_row.addWidget(iso_browse)
        iso_row.addWidget(iso_eject)
        form.addRow("Installer ISO:", iso_row)

        self.uefi_cb = QCheckBox("UEFI Boot (EDK2 OVMF)")
        self.uefi_cb.setChecked(vm.uefi)
        form.addRow("Firmware:", self.uefi_cb)

        self.tpm_cb = QCheckBox("TPM 2.0 Module (Windows 11)")
        self.tpm_cb.setChecked(vm.tpm2)
        form.addRow("Security:", self.tpm_cb)

        self.shared_edit = QLineEdit(vm.shared_folder or str(Path.home()))
        shared_row = QHBoxLayout()
        shared_btn = QPushButton("Choose…")
        shared_btn.clicked.connect(self._browse_shared)
        shared_row.addWidget(self.shared_edit, 1)
        shared_row.addWidget(shared_btn)
        form.addRow("Shared Folder:", shared_row)

        self.rdp_user_edit = QLineEdit(vm.rdp_user)
        self.rdp_pass_edit = QLineEdit(vm.rdp_password)
        self.rdp_pass_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.rdp_pass_edit.setPlaceholderText("Windows account password for Coherence login")

        self.virtio_cb = QCheckBox("High-Speed VirtIO Disk & Network (requires VirtIO guest drivers)")
        self.virtio_cb.setChecked(bool(getattr(vm, "use_virtio", False)))
        self.virtio_cb.setToolTip(
            "Enables VirtIO-SCSI + iothread disk and 10 Gbps VirtIO networking.\n"
            "Only enable after installing Fedora VirtIO Windows guest drivers inside Windows.\n"
            "If Windows fails to boot, uncheck this box to restore instant compatibility."
        )
        self.printers_cb = QCheckBox("Redirect Goshawk Linux Printers into Windows")
        self.printers_cb.setChecked(bool(getattr(vm, "redirect_printers", True)))
        self.mic_cb = QCheckBox("Redirect Microphone into Windows (Two-Way Audio)")
        self.mic_cb.setChecked(bool(getattr(vm, "redirect_microphone", True)))
        self.usb_cb = QCheckBox("Share USB Drives into Windows (USBDrives / U:)")
        self.usb_cb.setChecked(bool(getattr(vm, "redirect_usb_drives", True)))
        self.usb_cb.setToolTip(
            "Automatically exposes mounted Goshawk USB drives inside Windows File Explorer\n"
            "as 'USBDrives' (and U:\\ in Coherence Mode)."
        )

        self.fullscreen_cb = QCheckBox("Open Full Desktop in Full Screen (Ctrl+Alt+Enter to toggle)")
        self.fullscreen_cb.setChecked(bool(getattr(vm, "fullscreen_desktop", True)))

        self.res_combo = QComboBox()
        res_options = [
            ("Auto — Match Monitor & Dynamic Resize", "auto"),
            ("1920×1080 (Full HD)", "1920x1080"),
            ("2560×1440 (QHD)", "2560x1440"),
            ("3840×2160 (4K UHD)", "3840x2160"),
            ("1600×900 (HD+)", "1600x900"),
            ("1366×768 (Compact)", "1366x768"),
        ]
        cur_res = str(getattr(vm, "display_resolution", "auto") or "auto")
        for label, val in res_options:
            self.res_combo.addItem(label, val)
        res_idx = self.res_combo.findData(cur_res)
        self.res_combo.setCurrentIndex(res_idx if res_idx >= 0 else 0)

        self.scale_combo = QComboBox()
        scale_options = [
            ("Auto — Match Goshawk Display Scale", "auto"),
            ("100% (Standard)", "100"),
            ("125% (Comfortable)", "125"),
            ("150% (HiDPI / QHD)", "150"),
            ("175% (Large HiDPI)", "175"),
            ("200% (4K HiDPI)", "200"),
        ]
        cur_scale = str(getattr(vm, "display_scale", "auto") or "auto")
        # Map legacy 140/180 saved values gracefully to standard Windows DPI steps
        if cur_scale == "140":
            cur_scale = "150"
        elif cur_scale == "180":
            cur_scale = "175"
        for label, val in scale_options:
            self.scale_combo.addItem(label, val)
        sc_idx = self.scale_combo.findData(cur_scale)
        self.scale_combo.setCurrentIndex(sc_idx if sc_idx >= 0 else 0)

        disp_note = QLabel(
            "Windows always greys out Display Resolution inside Remote Desktop / Coherence sessions — "
            "change your resolution and Windows UI scale here instead, and Mockingbird applies it immediately."
        )
        disp_note.setWordWrap(True)
        disp_note.setStyleSheet("color: #6B7280; font-size: 11px;")

        self.gpu_combo = QComboBox()
        self.gpu_combo.addItem("Standard VGA + EDID (64 MB — Best Windows 11 Compatibility)", ("vga", ""))
        self.gpu_combo.addItem("VirtIO-GPU (256 MB — Requires VirtIO Drivers)", ("virtio-gpu", ""))
        self.gpu_combo.addItem("Legacy QXL (SPICE — Optional)", ("qxl-legacy", ""))
        host_gpus = engine.detect_host_gpus()
        vfio_ready_gpus = [g for g in host_gpus if g.get("vfio_ready")]
        isolated_secondary_gpus = [
            g for g in host_gpus if not g.get("vfio_ready") and not g.get("is_boot_vga") and g.get("iommu_isolated")
        ]
        self._vfio_candidate_gpu: Optional[dict] = isolated_secondary_gpus[0] if isolated_secondary_gpus else None
        self._vfio_configured = engine.is_vfio_passthrough_configured()

        for g in vfio_ready_gpus:
            addr = str(g.get("addr") or "")
            raw_label = str(g.get("label") or addr)
            short_label = raw_label[:58] + ("…" if len(raw_label) > 58 else "")
            self.gpu_combo.addItem(f"Physical GPU Passthrough (VFIO): {short_label}", ("vfio", addr))

        cur_gpu_mode = str(getattr(vm, "gpu_mode", "vga") or "vga").strip().lower()
        if cur_gpu_mode == "qxl":
            cur_gpu_mode = "vga"
        cur_vfio_addr = str(getattr(vm, "vfio_pci_addr", "") or "").strip()
        target_gpu_data = (cur_gpu_mode, cur_vfio_addr if cur_gpu_mode == "vfio" else "")
        gpu_idx = self.gpu_combo.findData(target_gpu_data)
        if gpu_idx < 0 and cur_gpu_mode == "vfio" and cur_vfio_addr:
            self.gpu_combo.addItem(
                f"Physical GPU Passthrough (VFIO): {cur_vfio_addr} (activates after reboot)",
                ("vfio", cur_vfio_addr),
            )
            gpu_idx = self.gpu_combo.count() - 1
        self.gpu_combo.setCurrentIndex(gpu_idx if gpu_idx >= 0 else 0)

        if vfio_ready_gpus:
            gpu_hint = (
                "Physical GPU bound to vfio-pci — select it above for full native DirectX 12 / OpenGL / Vulkan / CUDA "
                "acceleration inside Windows 11 (install NVIDIA/AMD drivers inside Windows)."
            )
        elif self._vfio_configured:
            gpu_hint = (
                "VFIO GPU Passthrough is configured — reboot Goshawk OS once so your secondary GPU binds to vfio-pci "
                "and activates automatically for Windows 11."
            )
        elif self._vfio_candidate_gpu is not None:
            cand_name = str(self._vfio_candidate_gpu.get("label") or self._vfio_candidate_gpu.get("addr"))
            gpu_hint = (
                f"Cleanly isolated secondary GPU detected ({cand_name}). Click 'Enable Physical GPU Passthrough (VFIO)' "
                "below to dedicate it to Windows 11 while Goshawk OS keeps running on your integrated GPU."
            )
        elif len(host_gpus) >= 2:
            gpu_hint = (
                "Secondary GPU detected, but IOMMU isolation is not active yet. Enable Intel VT-d / AMD-Vi in BIOS "
                "for physical GPU passthrough."
            )
        else:
            gpu_hint = (
                "Single-GPU host: full hardware GPU passthrough requires a secondary GPU. Use 'GPU & Tools' for "
                "WDDM 60 FPS desktop smoothness and software OpenGL/Vulkan compatibility."
            )
        self.gpu_note = QLabel(gpu_hint)
        self.gpu_note.setWordWrap(True)
        self.gpu_note.setStyleSheet("color: #6B7280; font-size: 11px;")

        gpu_pack_inline_btn = QPushButton("GPU & Tools…")
        gpu_pack_inline_btn.setToolTip(
            "Installs VirtIO/SPICE Clipboard, WDDM 60 FPS RDP graphics, and Microsoft's OpenGL/Vulkan Pack inside Windows."
        )
        gpu_pack_inline_btn.clicked.connect(self._run_gpu_pack_from_settings)
        gpu_row = QHBoxLayout()
        gpu_row.addWidget(self.gpu_combo, 1)
        gpu_row.addWidget(gpu_pack_inline_btn)

        self.vfio_action_row = QHBoxLayout()
        self.vfio_enable_btn: Optional[QPushButton] = None
        self.vfio_restore_btn: Optional[QPushButton] = None
        if self._vfio_candidate_gpu is not None and not self._vfio_configured:
            self.vfio_enable_btn = QPushButton("Enable Physical GPU Passthrough (VFIO)…")
            self.vfio_enable_btn.setObjectName("primaryBtn")
            self.vfio_enable_btn.clicked.connect(self._enable_vfio_passthrough)
            self.vfio_action_row.addWidget(self.vfio_enable_btn)
        if vfio_ready_gpus or self._vfio_configured:
            self.vfio_restore_btn = QPushButton("Restore GPU to Linux…")
            self.vfio_restore_btn.clicked.connect(self._disable_vfio_passthrough)
            self.vfio_action_row.addWidget(self.vfio_restore_btn)
        self.vfio_action_row.addStretch(1)

        if vm.os_type == "windows":
            user_note = QLabel(
                "Must match the exact Windows account signed into the VM (run 'whoami' inside Windows). "
                "Using a different account causes Windows to prompt 'Another user is signed in' when switching modes."
            )
            user_note.setWordWrap(True)
            user_note.setStyleSheet("color: #6B7280; font-size: 11.5px;")
            form.addRow("Windows User:", self.rdp_user_edit)
            form.addRow("Windows Password:", self.rdp_pass_edit)
            form.addRow("", user_note)
            form.addRow("Display Mode:", self.fullscreen_cb)
            form.addRow("Windows Resolution:", self.res_combo)
            form.addRow("Windows UI Scale:", self.scale_combo)
            form.addRow("", disp_note)
            form.addRow("Graphics / GPU:", gpu_row)
            if self.vfio_enable_btn is not None or self.vfio_restore_btn is not None:
                form.addRow("", self.vfio_action_row)
            form.addRow("", self.gpu_note)
            form.addRow("Performance:", self.virtio_cb)
            form.addRow("Coherence Devices:", self.printers_cb)
            form.addRow("", self.mic_cb)
            form.addRow("", self.usb_cb)

        ports_label = QLabel(f"Loopback RDP: 127.0.0.1:{vm.rdp_port}   ·   SSH: 127.0.0.1:{vm.ssh_port}")
        ports_label.setStyleSheet("color: #6B7280; font-size: 12px;")
        form.addRow("Host Ports:", ports_label)

        layout.addLayout(form)

        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Save | QDialogButtonBox.StandardButton.Cancel
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        layout.addWidget(buttons)

    def _enable_vfio_passthrough(self) -> None:
        gpu = self._vfio_candidate_gpu
        if gpu is None:
            return
        gpu_label = str(gpu.get("label") or gpu.get("addr"))
        ids_str = ", ".join(gpu.get("all_pci_ids") or [])
        reply = QMessageBox.question(
            self,
            "Enable Physical GPU Passthrough (VFIO)",
            f"Dedicate this physical GPU to '{self.vm.name}'?\n\n"
            f"• GPU: {gpu_label}\n"
            f"• PCI IDs: {ids_str}\n\n"
            "Goshawk OS will continue running on your integrated GPU, and Windows 11 will get full native hardware "
            "GPU acceleration after one reboot.\n\n"
            "You can click 'Restore GPU to Linux' anytime to switch it back.",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.Yes,
        )
        if reply != QMessageBox.StandardButton.Yes:
            return
        if self.vfio_enable_btn is not None:
            self.vfio_enable_btn.setEnabled(False)
            self.vfio_enable_btn.setText("Configuring VFIO & Rebuilding Initramfs…")
        self.gpu_note.setText("Writing VFIO configuration and updating initramfs (enter your admin password if prompted)…")
        self._vfio_worker = VfioConfigWorker(enable=True, gpu=gpu, parent=self)
        self._vfio_worker.finished_result.connect(lambda ok, msg, g=gpu: self._on_vfio_enable_done(ok, msg, g))
        self._vfio_worker.start()

    def _on_vfio_enable_done(self, ok: bool, msg: str, gpu: dict) -> None:
        self._vfio_worker = None
        if ok:
            addr = str(gpu.get("addr") or "")
            self.vm.gpu_mode = "vfio"
            self.vm.vfio_pci_addr = addr
            engine.save_vm(self.vm)
            target_data = ("vfio", addr)
            idx = self.gpu_combo.findData(target_data)
            if idx < 0:
                short_label = str(gpu.get("label") or addr)[:54]
                self.gpu_combo.addItem(f"Physical GPU Passthrough (VFIO): {short_label} (after reboot)", target_data)
                idx = self.gpu_combo.count() - 1
            self.gpu_combo.setCurrentIndex(idx)
            if self.vfio_enable_btn is not None:
                self.vfio_enable_btn.setText("VFIO Enabled (Reboot Required)")
            self.gpu_note.setText("VFIO configured! Reboot Goshawk OS once, then start Windows 11 and install the NVIDIA/AMD driver.")
            QMessageBox.information(self, "Physical GPU Passthrough Ready", msg)
        else:
            if self.vfio_enable_btn is not None:
                self.vfio_enable_btn.setEnabled(True)
                self.vfio_enable_btn.setText("Enable Physical GPU Passthrough (VFIO)…")
            self.gpu_note.setText(f"VFIO setup failed: {msg}")
            QMessageBox.warning(self, "VFIO Setup", msg)

    def _disable_vfio_passthrough(self) -> None:
        reply = QMessageBox.question(
            self,
            "Restore GPU to Linux",
            "Remove Mockingbird's VFIO GPU Passthrough configuration and return the dedicated GPU to Goshawk OS?\n\n"
            "Your Windows VM will switch back to Standard VGA + EDID cleanly.",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.Yes,
        )
        if reply != QMessageBox.StandardButton.Yes:
            return
        if self.vfio_restore_btn is not None:
            self.vfio_restore_btn.setEnabled(False)
            self.vfio_restore_btn.setText("Restoring GPU to Linux…")
        self.gpu_note.setText("Removing VFIO configuration and rebuilding initramfs…")
        self._vfio_worker = VfioConfigWorker(enable=False, parent=self)
        self._vfio_worker.finished_result.connect(self._on_vfio_disable_done)
        self._vfio_worker.start()

    def _on_vfio_disable_done(self, ok: bool, msg: str) -> None:
        self._vfio_worker = None
        if ok:
            self.vm.gpu_mode = "vga"
            self.vm.vfio_pci_addr = ""
            engine.save_vm(self.vm)
            self.gpu_combo.setCurrentIndex(0)
            if self.vfio_restore_btn is not None:
                self.vfio_restore_btn.setText("Restored (Reboot Required)")
            self.gpu_note.setText("VFIO removed. Reboot Goshawk OS once to use the GPU in Linux again.")
            QMessageBox.information(self, "GPU Restored to Linux", msg)
        else:
            if self.vfio_restore_btn is not None:
                self.vfio_restore_btn.setEnabled(True)
                self.vfio_restore_btn.setText("Restore GPU to Linux…")
            self.gpu_note.setText(f"Restore failed: {msg}")
            QMessageBox.warning(self, "Restore GPU", msg)

    def _browse_iso(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self, "Select OS Installer ISO", str(Path.home()), "ISO Disk Images (*.iso *.img);;All Files (*)"
        )
        if path:
            self.iso_edit.setText(path)

    def _browse_shared(self) -> None:
        folder = QFileDialog.getExistingDirectory(self, "Select Shared Linux Folder", self.shared_edit.text() or str(Path.home()))
        if folder:
            self.shared_edit.setText(folder)

    def _run_gpu_pack_from_settings(self) -> None:
        # Persist any username/password typed in the dialog before running GPU & Tools setup
        if self.vm.os_type == "windows":
            self.vm.rdp_user = self.rdp_user_edit.text().strip() or "Windows"
            self.vm.rdp_password = self.rdp_pass_edit.text()
            engine.save_vm(self.vm)
        parent_win = self.parent()
        if parent_win is not None and hasattr(parent_win, "_setup_windows_gpu_and_tools"):
            self.accept()
            parent_win._setup_windows_gpu_and_tools(self.vm)
            return
        if engine.is_vm_running(self.vm) and engine.is_rdp_port_open(self.vm, timeout=0.45) and self.vm.rdp_password:
            try:
                engine.run_windows_gpu_pack_install(self.vm)
                QMessageBox.information(
                    self,
                    "Windows GPU Acceleration Setup Launched",
                    f"Launched the GPU Acceleration & Guest Tools setup inside '{self.vm.name}'.\n\n"
                    "Accept the Windows administrator prompt if shown, then restart Windows once so all drivers load.",
                )
            except Exception as exc:
                QMessageBox.warning(self, "GPU Setup Error", str(exc))
            return
        try:
            iso_path = engine.build_guest_tools_iso(include_virtio_download=False)
            QMessageBox.information(
                self,
                "Mockingbird Guest Tools CD Ready",
                f"Prepared the MOCKINGBIRD Guest Tools & GPU CD ({iso_path.name}).\n\n"
                "Open File Explorer inside Windows → open the MOCKINGBIRD CD drive → double-click "
                "Setup-Mockingbird-Windows.bat to install Clipboard, VirtIO-GPU, Coherence, and the GPU Pack in one click.",
            )
        except Exception as exc:
            QMessageBox.critical(self, "Error", str(exc))

    def apply_to_vm(self) -> engine.VMProfile:
        self.vm.name = self.name_edit.text().strip() or self.vm.name
        self.vm.ram_mb = self.ram_spin.value()
        self.vm.cpus = self.cpu_spin.value()
        self.vm.iso_path = self.iso_edit.text().strip()
        self.vm.uefi = self.uefi_cb.isChecked()
        self.vm.tpm2 = self.tpm_cb.isChecked()
        self.vm.shared_folder = self.shared_edit.text().strip() or str(Path.home())
        if self.vm.os_type == "windows":
            self.vm.rdp_user = self.rdp_user_edit.text().strip() or "Windows"
            self.vm.rdp_password = self.rdp_pass_edit.text()
            self.vm.fullscreen_desktop = self.fullscreen_cb.isChecked()
            self.vm.display_resolution = str(self.res_combo.currentData() or "auto")
            self.vm.display_scale = str(self.scale_combo.currentData() or "auto")
            gpu_sel = self.gpu_combo.currentData()
            if isinstance(gpu_sel, tuple) and len(gpu_sel) == 2:
                self.vm.gpu_mode = str(gpu_sel[0] or "vga")
                self.vm.vfio_pci_addr = str(gpu_sel[1] or "")
            else:
                self.vm.gpu_mode = "vga"
                self.vm.vfio_pci_addr = ""
            self.vm.use_virtio = self.virtio_cb.isChecked()
            self.vm.redirect_printers = self.printers_cb.isChecked()
            self.vm.redirect_microphone = self.mic_cb.isChecked()
            self.vm.redirect_usb_drives = self.usb_cb.isChecked()
        engine.save_vm(self.vm)
        return self.vm


class MockingbirdWindow(QMainWindow):
    def __init__(
        self,
        initial_file: str = "",
        open_windows_start: bool = False,
        start_minimized: bool = False,
    ) -> None:
        super().__init__()
        self.settings = engine.load_settings()
        self.launch_worker: Optional[CoherenceLaunchWorker] = None
        self.sync_worker: Optional[SyncWindowsAppsWorker] = None
        self.create_worker: Optional[CreateVMWorker] = None
        self.deps_worker: Optional[InstallDepsWorker] = None
        self._active_launch_vm: Optional[engine.VMProfile] = None
        self._suppress_default_toggle = False
        self._is_dark = self._detect_dark_palette()
        self._quitting = False
        self._coherence_mode_active = False
        self._dock_start_pinned: Optional[bool] = None
        self._auto_synced_vm_ids: set[str] = set()
        self._last_vm_cards_sig: Optional[tuple] = None
        self.tray_icon: Optional[QSystemTrayIcon] = None

        try:
            engine.ensure_windows_start_desktop_entry()
        except Exception:
            pass

        self.setWindowTitle("Mockingbird")
        self.resize(1080, 720)
        self.setMinimumSize(860, 580)
        self.setAcceptDrops(True)
        self._load_app_icon()

        self._build_menus()
        self._build_ui()
        self._apply_theme_styles()
        self._setup_windows_start_popup()
        self._setup_tray_icon()

        # Start single-instance Unix IPC listener so future double-clicks & dock Start Menu hand off cleanly
        self.ipc_server = SingleInstanceServer(self)
        self.ipc_server.open_file_requested.connect(self._on_ipc_open_file)
        self.ipc_server.raise_requested.connect(self._bring_to_front)
        self.ipc_server.windows_start_requested.connect(self._toggle_windows_start_menu)
        self.ipc_server.widget_action_requested.connect(self._on_widget_ipc_action)
        self.ipc_server.start()

        # Poll VM running states every 3 seconds (only rebuilds cards when state changes)
        self.poll_timer = QTimer(self)
        self.poll_timer.setInterval(3000)
        self.poll_timer.timeout.connect(lambda: self._refresh_all(from_timer=True))
        self.poll_timer.start()

        self._refresh_all(from_timer=False)

        # If Mockingbird was launched by double-clicking a Windows .exe / .msi / file or via Plasma widget
        if initial_file:
            QTimer.singleShot(180, lambda: self._handle_open_windows_file(initial_file))
        elif open_windows_start:
            QTimer.singleShot(150, self._open_windows_start_menu)
        elif start_minimized and self.tray_icon is not None:
            QTimer.singleShot(50, self.hide)

    def _detect_dark_palette(self) -> bool:
        pal = QApplication.palette()
        bg = pal.color(QPalette.ColorRole.Window)
        return bg.lightness() < 128

    def _load_app_icon(self) -> None:
        candidates = [
            APP_DIR / "mockingbird.svg",
            Path("/usr/share/icons/Goshawk/scalable/apps/mockingbird.svg"),
            Path("/usr/share/icons/hicolor/scalable/apps/mockingbird.svg"),
            Path.home() / ".local/share/icons/hicolor/scalable/apps/mockingbird.svg",
        ]
        for p in candidates:
            if p.is_file():
                self.setWindowIcon(QIcon(str(p)))
                return
        self.setWindowIcon(QIcon.fromTheme("mockingbird"))

    # ------------------------------------------------------------------
    # Global Menu (Goshawk Coast & Desktop Menu Bar Compatibility)
    # ------------------------------------------------------------------

    def _build_menus(self) -> None:
        mb = self.menuBar()

        file_menu = mb.addMenu("&File")
        act_new = QAction("&New Virtual Machine…", self)
        act_new.setShortcut("Ctrl+N")
        act_new.triggered.connect(lambda: self._switch_page(2))
        file_menu.addAction(act_new)

        act_run_exe = QAction("&Open Windows File in Coherence…", self)
        act_run_exe.setShortcut("Ctrl+O")
        act_run_exe.triggered.connect(self._pick_and_run_windows_file)
        file_menu.addAction(act_run_exe)

        file_menu.addSeparator()
        act_tray = QAction("&Minimize to System Tray", self)
        act_tray.triggered.connect(self._hide_to_tray)
        file_menu.addAction(act_tray)

        act_quit = QAction("&Quit Mockingbird", self)
        act_quit.setShortcut("Ctrl+Q")
        act_quit.triggered.connect(self._quit_application)
        file_menu.addAction(act_quit)

        machine_menu = mb.addMenu("&Machine")
        act_refresh = QAction("&Refresh Virtual Machines", self)
        act_refresh.setShortcut("F5")
        act_refresh.triggered.connect(self._refresh_all)
        machine_menu.addAction(act_refresh)

        win_menu = mb.addMenu("&Windows")
        act_start_menu = QAction("Open Windows &Start Menu", self)
        act_start_menu.setShortcut("Ctrl+Shift+S")
        act_start_menu.triggered.connect(self._open_windows_start_menu)
        win_menu.addAction(act_start_menu)

        act_sync_apps = QAction("S&ync Windows Start Menu Apps", self)
        act_sync_apps.triggered.connect(self._sync_default_windows_apps)
        win_menu.addAction(act_sync_apps)

        win_menu.addSeparator()
        act_coherence = QAction("&Coherence && Default File Handler", self)
        act_coherence.triggered.connect(lambda: self._switch_page(1))
        win_menu.addAction(act_coherence)

        act_gpu_pack = QAction("Windows &GPU && Guest Tools Setup…", self)
        act_gpu_pack.triggered.connect(self._install_windows_gpu_pack)
        win_menu.addAction(act_gpu_pack)

        act_tools_cd = QAction("Prepare &Guest Tools CD (VirtIO + GPU Pack)…", self)
        act_tools_cd.triggered.connect(lambda: self._prepare_guest_tools_cd())
        win_menu.addAction(act_tools_cd)

        act_reg = QAction("&Generate Coherence Setup (.reg)…", self)
        act_reg.triggered.connect(self._generate_coherence_reg)
        win_menu.addAction(act_reg)

        act_spice = QAction("Open Raw &SPICE Console (BIOS / Recovery)", self)
        act_spice.triggered.connect(self._open_default_spice_console)
        win_menu.addAction(act_spice)

        help_menu = mb.addMenu("&Help")
        act_host = QAction("&Host Virtualization Check", self)
        act_host.triggered.connect(lambda: self._switch_page(3))
        help_menu.addAction(act_host)

        act_about = QAction("&About Mockingbird", self)
        act_about.triggered.connect(self._show_about)
        help_menu.addAction(act_about)

    # ------------------------------------------------------------------
    # Main Layout & Sidebar
    # ------------------------------------------------------------------

    def _build_ui(self) -> None:
        root = QWidget()
        self.setCentralWidget(root)
        outer = QHBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # Left Sidebar
        sidebar = QFrame()
        sidebar.setObjectName("sidebar")
        sidebar.setFixedWidth(232)
        sb_layout = QVBoxLayout(sidebar)
        sb_layout.setContentsMargins(14, 18, 14, 14)
        sb_layout.setSpacing(10)

        brand_title = QLabel("Mockingbird")
        brand_title.setObjectName("brandTitle")
        brand_sub = QLabel("Windows Coherence & VMs")
        brand_sub.setObjectName("brandSub")
        sb_layout.addWidget(brand_title)
        sb_layout.addWidget(brand_sub)
        sb_layout.addSpacing(8)

        self.nav_list = QListWidget()
        self.nav_list.setObjectName("navList")
        self.nav_list.setSpacing(4)
        for label in [
            "Control Center",
            "Windows Coherence",
            "+ New Virtual Machine",
            "Host & Settings",
        ]:
            item = QListWidgetItem(label)
            self.nav_list.addItem(item)
        self.nav_list.setCurrentRow(0)
        self.nav_list.currentRowChanged.connect(self._switch_page)
        sb_layout.addWidget(self.nav_list, 1)

        # Sidebar bottom status badge
        self.sidebar_status = QLabel("")
        self.sidebar_status.setObjectName("sidebarStatus")
        self.sidebar_status.setWordWrap(True)
        sb_layout.addWidget(self.sidebar_status)

        outer.addWidget(sidebar)

        # Right content area (Active Launch Banner + Stacked Pages)
        right_container = QWidget()
        right_layout = QVBoxLayout(right_container)
        right_layout.setContentsMargins(24, 18, 24, 18)
        right_layout.setSpacing(14)

        # Active Coherence Launch Banner (hidden unless launching a Windows file/app)
        self.launch_banner = QFrame()
        self.launch_banner.setObjectName("launchBanner")
        self.launch_banner.setVisible(False)
        lb_layout = QVBoxLayout(self.launch_banner)
        lb_layout.setContentsMargins(16, 12, 16, 12)
        lb_layout.setSpacing(8)

        lb_top = QHBoxLayout()
        self.launch_title = QLabel("Opening Windows Application…")
        self.launch_title.setObjectName("launchTitle")
        self.launch_open_desktop_btn = QPushButton("Open VM Desktop")
        self.launch_open_desktop_btn.clicked.connect(self._open_active_launch_vm_desktop)
        self.launch_cancel_btn = QPushButton("Cancel")
        self.launch_cancel_btn.clicked.connect(self._cancel_launch)
        lb_top.addWidget(self.launch_title, 1)
        lb_top.addWidget(self.launch_open_desktop_btn)
        lb_top.addWidget(self.launch_cancel_btn)
        lb_layout.addLayout(lb_top)

        self.launch_detail = QLabel("")
        self.launch_detail.setObjectName("mutedText")
        self.launch_detail.setWordWrap(True)
        lb_layout.addWidget(self.launch_detail)

        self.launch_progress = QProgressBar()
        self.launch_progress.setRange(0, 0)
        self.launch_progress.setFixedHeight(6)
        self.launch_progress.setTextVisible(False)
        lb_layout.addWidget(self.launch_progress)

        right_layout.addWidget(self.launch_banner)

        # Stacked Pages
        self.stack = QStackedWidget()
        self.stack.addWidget(self._build_control_center_page())
        self.stack.addWidget(self._build_coherence_page())
        self.stack.addWidget(self._build_new_vm_page())
        self.stack.addWidget(self._build_host_settings_page())
        right_layout.addWidget(self.stack, 1)

        outer.addWidget(right_container, 1)

    # ------------------------------------------------------------------
    # Page 0: Control Center
    # ------------------------------------------------------------------

    def _build_control_center_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(14)

        header = QHBoxLayout()
        title_box = QVBoxLayout()
        title_box.setSpacing(2)
        h_title = QLabel("Control Center")
        h_title.setObjectName("pageTitle")
        self.cc_summary = QLabel("Manage Windows and Linux virtual machines.")
        self.cc_summary.setObjectName("mutedText")
        title_box.addWidget(h_title)
        title_box.addWidget(self.cc_summary)
        header.addLayout(title_box, 1)

        btn_run_win = QPushButton("Run .exe / .msi…")
        btn_run_win.clicked.connect(self._pick_and_run_windows_file)
        btn_new = QPushButton("+ New Virtual Machine")
        btn_new.setObjectName("primaryBtn")
        btn_new.clicked.connect(lambda: self._switch_page(2))
        header.addWidget(btn_run_win)
        header.addWidget(btn_new)
        layout.addLayout(header)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.vm_list_host = QWidget()
        self.vm_list_layout = QVBoxLayout(self.vm_list_host)
        self.vm_list_layout.setContentsMargins(0, 0, 4, 0)
        self.vm_list_layout.setSpacing(12)
        self.vm_list_layout.addStretch(1)
        scroll.setWidget(self.vm_list_host)
        layout.addWidget(scroll, 1)

        return page

    # ------------------------------------------------------------------
    # Page 1: Windows Coherence & Default Windows File Handler
    # ------------------------------------------------------------------

    def _build_coherence_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(16)

        h_title = QLabel("Windows Coherence & File Associations")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Run Windows .exe, .msi, and apps as seamless native windows on Goshawk OS. "
            "Double-clicking any Windows file opens Mockingbird automatically if closed, boots Windows, and launches the app."
        )
        h_sub.setObjectName("mutedText")
        h_sub.setWordWrap(True)
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        # Card 1: Default Windows File Handler
        default_card = QFrame()
        default_card.setObjectName("card")
        dc_layout = QVBoxLayout(default_card)
        dc_layout.setContentsMargins(18, 16, 18, 16)
        dc_layout.setSpacing(10)

        dc_title = QLabel("Default App for Windows Files")
        dc_title.setObjectName("cardTitle")
        dc_layout.addWidget(dc_title)

        self.default_handler_cb = QCheckBox(
            "Use Mockingbird as the default app to open Windows files (.exe, .msi, .bat, .cmd, .lnk)"
        )
        self.default_handler_cb.toggled.connect(self._on_default_handler_toggled)
        dc_layout.addWidget(self.default_handler_cb)

        self.default_handler_note = QLabel("")
        self.default_handler_note.setObjectName("mutedText")
        self.default_handler_note.setWordWrap(True)
        dc_layout.addWidget(self.default_handler_note)

        vm_select_row = QHBoxLayout()
        vm_select_row.addWidget(QLabel("Default Windows VM:"))
        self.default_win_combo = QComboBox()
        self.default_win_combo.setMinimumWidth(240)
        self.default_win_combo.currentIndexChanged.connect(self._on_default_win_vm_changed)
        vm_select_row.addWidget(self.default_win_combo)
        vm_select_row.addStretch(1)
        dc_layout.addLayout(vm_select_row)

        self.auto_boot_cb = QCheckBox(
            "Automatically open Mockingbird and boot Windows in Coherence mode when double-clicking a Windows file"
        )
        self.auto_boot_cb.setChecked(self.settings.auto_boot_vm_on_file_open)
        self.auto_boot_cb.toggled.connect(self._on_auto_boot_toggled)
        dc_layout.addWidget(self.auto_boot_cb)

        layout.addWidget(default_card)

        # Card 1b: Windows Start Menu on Goshawk Dock (Parallels-style Coherence integration)
        dock_card = QFrame()
        dock_card.setObjectName("card")
        dk_layout = QVBoxLayout(dock_card)
        dk_layout.setContentsMargins(18, 16, 18, 16)
        dk_layout.setSpacing(10)

        dk_title = QLabel("Windows Start Menu on Goshawk Dock")
        dk_title.setObjectName("cardTitle")
        dk_layout.addWidget(dk_title)

        dk_sub = QLabel(
            "Automatically adds a Windows Start Menu icon to Goshawk's dock / task manager while Coherence mode is active, "
            "letting you search and launch installed Windows apps directly from the dock."
        )
        dk_sub.setObjectName("mutedText")
        dk_sub.setWordWrap(True)
        dk_layout.addWidget(dk_sub)

        self.dock_start_cb = QCheckBox(
            "Show Windows Start Menu icon on Goshawk's dock / task manager in Coherence mode"
        )
        self.dock_start_cb.setChecked(self.settings.show_windows_start_on_dock)
        self.dock_start_cb.toggled.connect(self._on_dock_start_toggled)
        dk_layout.addWidget(self.dock_start_cb)

        self.dock_pin_perm_cb = QCheckBox(
            "Keep Windows Start Menu icon permanently pinned on the dock (even when Windows is stopped)"
        )
        self.dock_pin_perm_cb.setChecked(self.settings.pin_windows_start_permanently)
        self.dock_pin_perm_cb.toggled.connect(self._on_dock_pin_perm_toggled)
        dk_layout.addWidget(self.dock_pin_perm_cb)

        dk_btn_row = QHBoxLayout()
        self.btn_open_win_start = QPushButton("Open Windows Start Menu")
        self.btn_open_win_start.setObjectName("primaryBtn")
        self.btn_open_win_start.clicked.connect(self._open_windows_start_menu)
        self.btn_sync_win_apps = QPushButton("Sync Windows Apps")
        self.btn_sync_win_apps.clicked.connect(self._sync_default_windows_apps)
        self.win_apps_count_lbl = QLabel("")
        self.win_apps_count_lbl.setObjectName("mutedText")
        dk_btn_row.addWidget(self.btn_open_win_start)
        dk_btn_row.addWidget(self.btn_sync_win_apps)
        dk_btn_row.addSpacing(8)
        dk_btn_row.addWidget(self.win_apps_count_lbl, 1)
        dk_layout.addLayout(dk_btn_row)

        layout.addWidget(dock_card)

        # Card 2: Drop / Launch a Windows File
        drop_card = QFrame()
        drop_card.setObjectName("card")
        dr_layout = QHBoxLayout(drop_card)
        dr_layout.setContentsMargins(18, 16, 18, 16)
        dr_layout.setSpacing(14)

        dr_text = QVBoxLayout()
        dr_title = QLabel("Launch a Windows Program (.exe / .msi / .bat)")
        dr_title.setObjectName("cardTitle")
        dr_sub = QLabel(
            "Drag and drop any Windows executable anywhere onto this window, or choose a file to run it seamlessly via Coherence."
        )
        dr_sub.setObjectName("mutedText")
        dr_sub.setWordWrap(True)
        dr_text.addWidget(dr_title)
        dr_text.addWidget(dr_sub)
        dr_layout.addLayout(dr_text, 1)

        choose_btn = QPushButton("Choose Windows File…")
        choose_btn.setObjectName("primaryBtn")
        choose_btn.clicked.connect(self._pick_and_run_windows_file)
        dr_layout.addWidget(choose_btn)
        layout.addWidget(drop_card)

        # Card 3: Quick Coherence Apps
        quick_card = QFrame()
        quick_card.setObjectName("card")
        q_layout = QVBoxLayout(quick_card)
        q_layout.setContentsMargins(18, 16, 18, 16)
        q_layout.setSpacing(10)

        q_title = QLabel("Quick Launch Built-in Windows Apps")
        q_title.setObjectName("cardTitle")
        q_layout.addWidget(q_title)

        grid = QGridLayout()
        grid.setSpacing(10)
        self.quick_app_buttons: list[QPushButton] = []
        for idx, (label, prog, args, title) in enumerate(COHERENCE_QUICK_APPS):
            btn = QPushButton(label)
            btn.setMinimumHeight(38)
            btn.clicked.connect(
                lambda _checked=False, p=prog, a=args, t=title: self._launch_coherence_program(p, a, t)
            )
            grid.addWidget(btn, idx // 3, idx % 3)
            self.quick_app_buttons.append(btn)
        q_layout.addLayout(grid)
        layout.addWidget(quick_card)

        # Card 4: One-Click Windows Guest Tools, Clipboard & GPU Setup
        setup_card = QFrame()
        setup_card.setObjectName("card")
        s_layout = QVBoxLayout(setup_card)
        s_layout.setContentsMargins(18, 16, 18, 16)
        s_layout.setSpacing(8)

        s_title = QLabel("One-Click Windows Guest Tools, Clipboard & GPU Setup")
        s_title.setObjectName("cardTitle")
        s_info = QLabel(
            "Mockingbird automatically mounts a virtual MOCKINGBIRD CD drive inside every Windows VM containing "
            "Setup-Mockingbird-Windows.bat — a single installer that configures Coherence, Copy & Paste (SPICE/VirtIO), "
            "VirtIO-GPU drivers, WDDM 60 FPS RDP graphics, and Microsoft's OpenCL/OpenGL/Vulkan Compatibility Pack "
            "with zero manual browser downloads or copy/pasting.\n\n"
            "Click 'Setup Windows GPU & Tools' below to run it automatically (or prepare & insert the MOCKINGBIRD CD with VirtIO drivers bundled)."
        )
        s_info.setObjectName("mutedText")
        s_info.setWordWrap(True)
        s_layout.addWidget(s_title)
        s_layout.addWidget(s_info)

        s_btn_row = QHBoxLayout()
        gpu_pack_btn = QPushButton("Setup Windows GPU & Guest Tools")
        gpu_pack_btn.setObjectName("primaryBtn")
        gpu_pack_btn.clicked.connect(self._install_windows_gpu_pack)
        s_btn_row.addWidget(gpu_pack_btn)

        tools_cd_btn = QPushButton("Prepare / Insert Guest Tools CD")
        tools_cd_btn.clicked.connect(lambda: self._prepare_guest_tools_cd())
        s_btn_row.addWidget(tools_cd_btn)

        gen_reg_btn = QPushButton("Save Scripts to Home…")
        gen_reg_btn.clicked.connect(self._generate_coherence_reg)
        s_btn_row.addWidget(gen_reg_btn)

        s_btn_row.addStretch(1)
        s_layout.addLayout(s_btn_row)
        layout.addWidget(setup_card)

        layout.addStretch(1)
        scroll.setWidget(page)
        return scroll

    # ------------------------------------------------------------------
    # Page 2: + New Virtual Machine Wizard
    # ------------------------------------------------------------------

    def _build_new_vm_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(14)

        h_title = QLabel("Create a New Virtual Machine")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Install Windows 11/10 with Coherence Mode or any Linux distribution using KVM hardware acceleration."
        )
        h_sub.setObjectName("mutedText")
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        card = QFrame()
        card.setObjectName("card")
        form = QFormLayout(card)
        form.setContentsMargins(20, 18, 20, 18)
        form.setSpacing(12)

        self.new_preset_combo = QComboBox()
        for key, info in engine.OS_PRESETS.items():
            self.new_preset_combo.addItem(info["label"], key)
        self.new_preset_combo.currentIndexChanged.connect(self._on_preset_changed)
        form.addRow("Operating System:", self.new_preset_combo)

        self.new_name_edit = QLineEdit("Windows 11")
        form.addRow("VM Name:", self.new_name_edit)

        iso_row = QHBoxLayout()
        self.new_iso_edit = QLineEdit()
        self.new_iso_edit.setPlaceholderText("Select Windows or Linux installer .iso (optional — can attach later)")
        iso_btn = QPushButton("Browse ISO…")
        iso_btn.clicked.connect(self._browse_new_iso)
        iso_row.addWidget(self.new_iso_edit, 1)
        iso_row.addWidget(iso_btn)
        form.addRow("Installer ISO:", iso_row)

        hw_row = QHBoxLayout()
        self.new_ram_spin = QSpinBox()
        self.new_ram_spin.setRange(1024, 131072)
        self.new_ram_spin.setSingleStep(1024)
        self.new_ram_spin.setSuffix(" MB RAM")
        self.new_ram_spin.setValue(8192)

        self.new_cpu_spin = QSpinBox()
        self.new_cpu_spin.setRange(1, max(2, os.cpu_count() or 16))
        self.new_cpu_spin.setSuffix(" vCPUs")
        self.new_cpu_spin.setValue(4)

        self.new_disk_spin = QSpinBox()
        self.new_disk_spin.setRange(16, 2000)
        self.new_disk_spin.setSingleStep(8)
        self.new_disk_spin.setSuffix(" GB Disk")
        self.new_disk_spin.setValue(64)

        hw_row.addWidget(self.new_ram_spin)
        hw_row.addWidget(self.new_cpu_spin)
        hw_row.addWidget(self.new_disk_spin)
        form.addRow("Resources:", hw_row)

        flags_row = QHBoxLayout()
        self.new_uefi_cb = QCheckBox("UEFI Boot (OVMF)")
        self.new_uefi_cb.setChecked(True)
        self.new_tpm_cb = QCheckBox("TPM 2.0 (Windows 11)")
        self.new_tpm_cb.setChecked(True)
        self.new_coherence_cb = QCheckBox("Enable Windows Coherence")
        self.new_coherence_cb.setChecked(True)
        flags_row.addWidget(self.new_uefi_cb)
        flags_row.addWidget(self.new_tpm_cb)
        flags_row.addWidget(self.new_coherence_cb)
        flags_row.addStretch(1)
        form.addRow("Features:", flags_row)

        self.new_rdp_user_edit = QLineEdit("Windows")
        self.new_rdp_pass_edit = QLineEdit()
        self.new_rdp_pass_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.new_rdp_pass_edit.setPlaceholderText("Optional — you can also set this after installing Windows")
        self.new_rdp_user_label = QLabel("Windows User:")
        self.new_rdp_pass_label = QLabel("Windows Password:")
        form.addRow(self.new_rdp_user_label, self.new_rdp_user_edit)
        form.addRow(self.new_rdp_pass_label, self.new_rdp_pass_edit)

        self.new_set_default_cb = QCheckBox(
            "Set Mockingbird as the default app for Windows files (.exe, .msi, .bat, .cmd, .lnk) once created"
        )
        self.new_set_default_cb.setChecked(True)
        form.addRow("", self.new_set_default_cb)

        layout.addWidget(card)

        btn_row = QHBoxLayout()
        self.create_status_label = QLabel("")
        self.create_status_label.setObjectName("mutedText")
        btn_row.addWidget(self.create_status_label, 1)

        self.btn_create_only = QPushButton("Create VM")
        self.btn_create_only.clicked.connect(lambda: self._create_new_vm(start_after=False))
        self.btn_create_start = QPushButton("Create && Start VM")
        self.btn_create_start.setObjectName("primaryBtn")
        self.btn_create_start.clicked.connect(lambda: self._create_new_vm(start_after=True))
        btn_row.addWidget(self.btn_create_only)
        btn_row.addWidget(self.btn_create_start)
        layout.addLayout(btn_row)

        layout.addStretch(1)
        scroll.setWidget(page)
        self._on_preset_changed(0)
        return scroll

    # ------------------------------------------------------------------
    # Page 3: Host & Settings
    # ------------------------------------------------------------------

    def _build_host_settings_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(14)

        h_title = QLabel("Host Virtualization & Settings")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Mockingbird uses native Linux KVM/QEMU, EDK2 OVMF UEFI, swtpm TPM 2.0, SPICE, and FreeRDP for near-native speed."
        )
        h_sub.setObjectName("mutedText")
        h_sub.setWordWrap(True)
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        tray_card = QFrame()
        tray_card.setObjectName("card")
        tr_layout = QVBoxLayout(tray_card)
        tr_layout.setContentsMargins(18, 16, 18, 16)
        tr_layout.setSpacing(10)

        tr_title = QLabel("Desktop & System Tray")
        tr_title.setObjectName("cardTitle")
        tr_layout.addWidget(tr_title)

        self.minimize_to_tray_cb = QCheckBox(
            "Minimize and close Mockingbird to the system tray (matching monotone taskbar icon)"
        )
        self.minimize_to_tray_cb.setChecked(self.settings.minimize_to_tray)
        self.minimize_to_tray_cb.toggled.connect(self._on_minimize_to_tray_toggled)
        tr_layout.addWidget(self.minimize_to_tray_cb)

        tr_note = QLabel(
            "When enabled, minimizing or closing Mockingbird keeps it quietly in the system tray so Coherence mode "
            "and the Windows Start Menu stay instant. Use right-click → Quit Mockingbird (or Ctrl+Q) to exit completely."
        )
        tr_note.setObjectName("mutedText")
        tr_note.setWordWrap(True)
        tr_layout.addWidget(tr_note)
        layout.addWidget(tray_card)

        caps_card = QFrame()
        caps_card.setObjectName("card")
        cc_layout = QVBoxLayout(caps_card)
        cc_layout.setContentsMargins(18, 16, 18, 16)
        cc_layout.setSpacing(10)

        cc_header = QHBoxLayout()
        cc_title = QLabel("Host Capability Checklist")
        cc_title.setObjectName("cardTitle")
        cc_header.addWidget(cc_title, 1)

        btn_recheck = QPushButton("Re-check")
        btn_recheck.clicked.connect(self._refresh_host_caps)
        self.btn_install_deps = QPushButton("Install Missing Virtualization Stack")
        self.btn_install_deps.setObjectName("primaryBtn")
        self.btn_install_deps.clicked.connect(self._install_missing_deps)
        cc_header.addWidget(btn_recheck)
        cc_header.addWidget(self.btn_install_deps)
        cc_layout.addLayout(cc_header)

        self.caps_grid = QGridLayout()
        self.caps_grid.setSpacing(8)
        cc_layout.addLayout(self.caps_grid)

        self.deps_status = QLabel("")
        self.deps_status.setObjectName("mutedText")
        self.deps_status.setWordWrap(True)
        cc_layout.addWidget(self.deps_status)

        layout.addWidget(caps_card)

        paths_card = QFrame()
        paths_card.setObjectName("card")
        p_layout = QFormLayout(paths_card)
        p_layout.setContentsMargins(18, 16, 18, 16)
        p_layout.setSpacing(8)
        p_layout.addRow("VM Storage Directory:", QLabel(str(engine.VMS_DIR)))
        p_layout.addRow("Settings File:", QLabel(str(engine.SETTINGS_FILE)))
        p_layout.addRow("Single-Instance Socket:", QLabel(str(engine.IPC_SOCKET_PATH)))
        layout.addWidget(paths_card)

        layout.addStretch(1)
        scroll.setWidget(page)
        return scroll

    # ------------------------------------------------------------------
    # Theme Styling (Adaptive Light / Dark Goshawk Aesthetic)
    # ------------------------------------------------------------------

    def _apply_theme_styles(self) -> None:
        if self._is_dark:
            bg_sidebar = "#151821"
            border = "#282E3D"
            card_bg = "#1B202C"
            banner_bg = "#172542"
            banner_border = "#2563EB"
            text_main = "#F3F4F6"
            text_muted = "#9CA3AF"
            nav_sel = "#2563EB"
            btn_bg = "#252B3B"
            btn_hover = "#31394E"
        else:
            bg_sidebar = "#F3F5F9"
            border = "#D8DFE9"
            card_bg = "#FFFFFF"
            banner_bg = "#EFF6FF"
            banner_border = "#2563EB"
            text_main = "#111827"
            text_muted = "#4B5563"
            nav_sel = "#2563EB"
            btn_bg = "#EDF1F7"
            btn_hover = "#E1E8F2"

        self.setStyleSheet(
            f"""
            QFrame#sidebar {{
                background-color: {bg_sidebar};
                border-right: 1px solid {border};
            }}
            QLabel#brandTitle {{
                font-size: 20px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#brandSub {{
                font-size: 12px;
                color: {text_muted};
            }}
            QLabel#sidebarStatus {{
                font-size: 11px;
                color: {text_muted};
                padding: 8px;
                border-radius: 8px;
                background-color: {card_bg};
                border: 1px solid {border};
            }}
            QListWidget#navList {{
                background: transparent;
                border: none;
                outline: none;
                font-size: 13px;
                font-weight: 600;
            }}
            QListWidget#navList::item {{
                padding: 10px 12px;
                border-radius: 8px;
                color: {text_main};
            }}
            QListWidget#navList::item:selected {{
                background-color: {nav_sel};
                color: #FFFFFF;
            }}
            QLabel#pageTitle {{
                font-size: 22px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#cardTitle {{
                font-size: 15px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#mutedText {{
                font-size: 12px;
                color: {text_muted};
            }}
            QFrame#card {{
                background-color: {card_bg};
                border: 1px solid {border};
                border-radius: 12px;
            }}
            QFrame#launchBanner {{
                background-color: {banner_bg};
                border: 1px solid {banner_border};
                border-radius: 12px;
            }}
            QLabel#launchTitle {{
                font-size: 14px;
                font-weight: 700;
                color: {text_main};
            }}
            QPushButton {{
                background-color: {btn_bg};
                color: {text_main};
                border: 1px solid {border};
                border-radius: 8px;
                padding: 6px 14px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background-color: {btn_hover};
            }}
            QPushButton:disabled {{
                opacity: 0.5;
            }}
            QPushButton#primaryBtn {{
                background-color: #2563EB;
                color: #FFFFFF;
                border: 1px solid #1D4ED8;
            }}
            QPushButton#primaryBtn:hover {{
                background-color: #1D4ED8;
            }}
            QPushButton#dangerBtn {{
                background-color: #DC2626;
                color: #FFFFFF;
                border: 1px solid #B91C1C;
            }}
            QPushButton#dangerBtn:hover {{
                background-color: #B91C1C;
            }}
            """
        )

    # ------------------------------------------------------------------
    # Navigation, Drag-and-Drop & Single-Instance Signals
    # ------------------------------------------------------------------

    def _switch_page(self, idx: int) -> None:
        if 0 <= idx < self.stack.count():
            self.stack.setCurrentIndex(idx)
            if self.nav_list.currentRow() != idx:
                self.nav_list.setCurrentRow(idx)
            if idx == 3:
                self._refresh_host_caps()

    def _bring_to_front(self, activation_token: str = "") -> None:
        if isinstance(activation_token, str) and activation_token:
            os.environ["XDG_ACTIVATION_TOKEN"] = activation_token
        self.showNormal()
        self.raise_()
        self.activateWindow()
        wh = self.windowHandle()
        if wh is not None:
            wh.requestActivate()

    def _on_ipc_open_file(self, raw_path: str) -> None:
        self._bring_to_front()
        self._handle_open_windows_file(raw_path)

    def _on_widget_ipc_action(self, msg: dict) -> None:
        action = str(msg.get("action") or "")
        token = str(msg.get("token") or "")
        if action == "launch_quick":
            self._launch_coherence_program(
                str(msg.get("program") or ""),
                str(msg.get("args") or ""),
                str(msg.get("title") or "Windows App"),
            )
        elif action == "launch_app":
            app_obj = msg.get("app")
            if isinstance(app_obj, dict):
                self._launch_synced_windows_app(app_obj)
        elif action == "sync_apps":
            vm = engine.get_default_windows_vm(self.settings)
            if vm is not None:
                self._sync_windows_apps(vm, silent=False)
        elif action == "open_desktop":
            self._open_default_windows_desktop(fullscreen=bool(msg.get("fullscreen", True)))
        elif action == "run_file":
            self._bring_to_front(token)
            self._pick_and_run_windows_file()
        elif action == "enter_coherence":
            self._enter_default_coherence_mode()
        elif action == "exit_coherence":
            self._exit_coherence_mode()
        elif action == "start_vm":
            vm = engine.get_default_windows_vm(self.settings)
            if vm is not None and not engine.is_vm_running(vm):
                try:
                    engine.start_vm(vm, headless=True)
                except Exception as exc:
                    QMessageBox.warning(self, "Start Windows VM", str(exc))
                self._refresh_all()
        elif action == "pause_vm":
            vm = engine.get_default_windows_vm(self.settings)
            if vm is not None and engine.is_vm_running(vm):
                engine.pause_vm(vm)
                self._refresh_all()
        elif action == "resume_vm":
            vm = engine.get_default_windows_vm(self.settings)
            if vm is not None and engine.is_vm_running(vm):
                engine.resume_vm(vm)
                self._refresh_all()
        elif action == "shutdown_vm":
            self._shutdown_default_windows_vm()

    def dragEnterEvent(self, event: QDragEnterEvent) -> None:
        if event.mimeData().hasUrls():
            event.acceptProposedAction()

    def dropEvent(self, event: QDropEvent) -> None:
        urls = event.mimeData().urls()
        if not urls:
            return
        local_path = urls[0].toLocalFile()
        if local_path:
            self._handle_open_windows_file(local_path)

    # ------------------------------------------------------------------
    # Refresh Control Center, Coherence Settings & Host Caps
    # ------------------------------------------------------------------

    def _refresh_all(self, from_timer: bool = False) -> None:
        self.settings = engine.load_settings()
        vms = engine.list_vms()
        win_vms = [v for v in vms if v.os_type == "windows"]

        # Probe each VM's live state once per refresh cycle to avoid UI stutter
        vm_states: dict[str, tuple[bool, bool, bool, bool]] = {}
        for v in vms:
            running = engine.is_vm_running(v)
            paused = running and engine.is_vm_paused(v)
            rdp_ready = running and not paused and v.os_type == "windows" and engine.is_rdp_port_open(v, timeout=0.22)
            bridge_live = rdp_ready and engine.is_coherence_host_alive(v)
            vm_states[v.id] = (running, paused, rdp_ready, bridge_live)

        running_count = sum(1 for v in vms if vm_states[v.id][0])

        # Sidebar status
        is_default = engine.is_mockingbird_default_for_windows_files()
        if win_vms:
            default_line = (
                "Default .exe handler: Mockingbird"
                if is_default
                else "Default .exe handler: Goshawk Helper"
            )
        else:
            default_line = "No Windows VM installed yet"
        self.sidebar_status.setText(
            f"{len(vms)} VM{'s' if len(vms) != 1 else ''} · {running_count} running\n{default_line}"
        )

        # Rebuild Control Center VM cards ONLY when VM list, metadata, or live state changed
        # (prevents the 3-second poll timer from destroying buttons mid-click!)
        self.cc_summary.setText(
            f"{len(vms)} virtual machine{'s' if len(vms) != 1 else ''} configured · {running_count} running"
        )
        cards_sig = tuple(
            (
                v.id,
                v.name,
                v.os_type,
                v.ram_mb,
                v.cpus,
                v.disk_gb,
                v.uefi,
                v.tpm2,
                bool(getattr(v, "use_virtio", False)),
                v.iso_path,
                self.settings.default_windows_vm_id == v.id,
                vm_states[v.id],
            )
            for v in vms
        )
        if not from_timer or cards_sig != self._last_vm_cards_sig:
            self._last_vm_cards_sig = cards_sig
            while self.vm_list_layout.count() > 0:
                item = self.vm_list_layout.takeAt(0)
                widget = item.widget()
                if widget is not None:
                    widget.deleteLater()

            if not vms:
                self.vm_list_layout.addWidget(self._build_empty_vm_card())
            else:
                for vm in vms:
                    self.vm_list_layout.addWidget(self._build_vm_card(vm, vm_states[vm.id]))
            self.vm_list_layout.addStretch(1)

        # Update Coherence page controls
        self._refresh_coherence_controls(win_vms, is_default)
        self._sync_coherence_and_dock_state(win_vms, vm_states)
        self._refresh_tray_menu()
        if not from_timer or self.stack.currentIndex() == 3:
            self._refresh_host_caps()

    def _build_empty_vm_card(self) -> QFrame:
        card = QFrame()
        card.setObjectName("card")
        lay = QVBoxLayout(card)
        lay.setContentsMargins(28, 32, 28, 32)
        lay.setSpacing(12)
        lay.setAlignment(Qt.AlignmentFlag.AlignCenter)

        t = QLabel("No Virtual Machines Yet")
        t.setObjectName("cardTitle")
        t.setAlignment(Qt.AlignmentFlag.AlignCenter)

        d = QLabel(
            "Create a Windows 11/10 VM to run Windows apps in Coherence Mode (and open .exe files directly), "
            "or spin up Ubuntu, Fedora, or Arch Linux alongside Goshawk OS."
        )
        d.setObjectName("mutedText")
        d.setWordWrap(True)
        d.setAlignment(Qt.AlignmentFlag.AlignCenter)

        btns = QHBoxLayout()
        btns.setAlignment(Qt.AlignmentFlag.AlignCenter)
        b_win = QPushButton("Install Windows 11 (Coherence)")
        b_win.setObjectName("primaryBtn")
        b_win.clicked.connect(lambda: self._open_new_vm_preset("windows11"))
        b_lin = QPushButton("Install Linux Distro")
        b_lin.clicked.connect(lambda: self._open_new_vm_preset("ubuntu"))
        btns.addWidget(b_win)
        btns.addWidget(b_lin)

        lay.addWidget(t)
        lay.addWidget(d)
        lay.addSpacing(4)
        lay.addLayout(btns)
        return card

    def _open_new_vm_preset(self, preset_key: str) -> None:
        idx = self.new_preset_combo.findData(preset_key)
        if idx >= 0:
            self.new_preset_combo.setCurrentIndex(idx)
        self._switch_page(2)

    def _build_vm_card(
        self,
        vm: engine.VMProfile,
        state: Optional[tuple[bool, bool, bool, bool]] = None,
    ) -> QFrame:
        if state is not None:
            running, paused, rdp_ready, bridge_live = state
        else:
            running = engine.is_vm_running(vm)
            paused = running and engine.is_vm_paused(vm)
            rdp_ready = running and not paused and vm.os_type == "windows" and engine.is_rdp_port_open(vm, timeout=0.25)
            bridge_live = rdp_ready and engine.is_coherence_host_alive(vm)

        card = QFrame()
        card.setObjectName("card")
        lay = QVBoxLayout(card)
        lay.setContentsMargins(18, 14, 18, 14)
        lay.setSpacing(10)

        top = QHBoxLayout()
        badge = QLabel("WINDOWS" if vm.os_type == "windows" else "LINUX")
        badge_color = "#2563EB" if vm.os_type == "windows" else "#059669"
        badge.setStyleSheet(
            f"background-color: {badge_color}; color: #FFFFFF; font-size: 10px; font-weight: 700; "
            "padding: 3px 8px; border-radius: 5px;"
        )
        top.addWidget(badge)

        name_lbl = QLabel(vm.name)
        name_lbl.setObjectName("cardTitle")
        top.addWidget(name_lbl)

        if paused:
            status_text = "⏸ Paused (0% CPU)"
            status_color = "#F59E0B"
        elif bridge_live:
            status_text = "● Running · Coherence Active"
            status_color = "#10B981"
        elif rdp_ready:
            status_text = "● Running · Coherence Ready"
            status_color = "#10B981"
        elif running:
            status_text = "● Running"
            status_color = "#10B981"
        else:
            status_text = "○ Stopped"
            status_color = "#6B7280"

        st_lbl = QLabel(status_text)
        st_lbl.setStyleSheet(f"color: {status_color}; font-size: 12px; font-weight: 600;")
        top.addSpacing(8)
        top.addWidget(st_lbl)
        top.addStretch(1)

        if vm.os_type == "windows" and self.settings.default_windows_vm_id == vm.id:
            def_lbl = QLabel("Default Windows VM")
            def_lbl.setStyleSheet("color: #2563EB; font-size: 11px; font-weight: 600;")
            top.addWidget(def_lbl)

        lay.addLayout(top)

        ram_gb = vm.ram_mb / 1024.0
        ram_str = f"{ram_gb:.0f} GB" if ram_gb.is_integer() else f"{ram_gb:.1f} GB"
        spec_parts = [f"{ram_str} RAM", f"{vm.cpus} vCPU", f"{vm.disk_gb} GB Disk"]
        if vm.uefi:
            spec_parts.append("UEFI")
        if vm.tpm2:
            spec_parts.append("TPM 2.0")
        if vm.os_type != "windows" or getattr(vm, "use_virtio", False):
            spec_parts.append("VirtIO")
        if vm.iso_path:
            spec_parts.append(f"ISO: {Path(vm.iso_path).name}")
        specs_lbl = QLabel(" · ".join(spec_parts))
        specs_lbl.setObjectName("mutedText")
        lay.addWidget(specs_lbl)

        actions = QHBoxLayout()
        if not running:
            b_start = QPushButton("Start Desktop")
            b_start.setObjectName("primaryBtn")
            b_start.clicked.connect(lambda _c=False, v=vm: self._start_vm_desktop(v))
            actions.addWidget(b_start)

            if vm.os_type == "windows":
                coh_sw = CoherenceToggleSwitch(checked=False)
                coh_sw.setToolTip("Switch Windows Coherence mode ON to run Windows apps directly on your Linux desktop")
                coh_sw.clicked.connect(
                    lambda checked, v=vm: self._on_vm_coherence_switch(v, checked)
                )
                actions.addWidget(coh_sw)

                b_gpu = QPushButton("GPU & Tools")
                b_gpu.setToolTip(
                    "Install VirtIO/SPICE Clipboard, Coherence, WDDM GPU & Microsoft OpenGL/Vulkan Pack"
                )
                b_gpu.clicked.connect(lambda _c=False, v=vm: self._setup_windows_gpu_and_tools(v))
                actions.addWidget(b_gpu)
        else:
            b_open = QPushButton("Open Desktop")
            b_open.setObjectName("primaryBtn")
            b_open.clicked.connect(lambda _c=False, v=vm: self._open_vm_desktop(v))
            actions.addWidget(b_open)

            if vm.os_type == "windows":
                coh_sw = CoherenceToggleSwitch(checked=bridge_live)
                coh_sw.setToolTip(
                    "Switch Coherence ON to float Windows apps on Linux, or OFF to return cleanly to Full Desktop"
                )
                coh_sw.clicked.connect(
                    lambda checked, v=vm: self._on_vm_coherence_switch(v, checked)
                )
                actions.addWidget(coh_sw)

                b_start_menu = QPushButton("Start Menu")
                b_start_menu.clicked.connect(lambda _c=False, v=vm: self._open_windows_start_menu(v))
                actions.addWidget(b_start_menu)

                b_gpu = QPushButton("GPU & Tools")
                b_gpu.setToolTip(
                    "Install VirtIO/SPICE Clipboard, Coherence, WDDM GPU & Microsoft OpenGL/Vulkan Pack"
                )
                b_gpu.clicked.connect(lambda _c=False, v=vm: self._setup_windows_gpu_and_tools(v))
                actions.addWidget(b_gpu)

            b_pause = QPushButton("Resume" if paused else "Pause")
            b_pause.setToolTip(
                "Resume VM execution immediately" if paused else "Freeze VM at 0% CPU while keeping RAM state intact"
            )
            b_pause.clicked.connect(lambda _c=False, v=vm: self._toggle_pause_vm(v))
            actions.addWidget(b_pause)

            b_acpi = QPushButton("Shut Down")
            b_acpi.clicked.connect(lambda _c=False, v=vm: self._shutdown_vm(v))
            actions.addWidget(b_acpi)

            b_kill = QPushButton("Force Stop")
            b_kill.setObjectName("dangerBtn")
            b_kill.clicked.connect(lambda _c=False, v=vm: self._force_stop_vm(v))
            actions.addWidget(b_kill)

        actions.addStretch(1)

        b_cfg = QPushButton("Settings")
        b_cfg.clicked.connect(lambda _c=False, v=vm: self._edit_vm_settings(v))
        actions.addWidget(b_cfg)

        b_del = QPushButton("Delete")
        b_del.clicked.connect(lambda _c=False, v=vm: self._delete_vm(v))
        actions.addWidget(b_del)

        lay.addLayout(actions)
        return card

    def _refresh_coherence_controls(self, win_vms: list[engine.VMProfile], is_default: bool) -> None:
        self._suppress_default_toggle = True
        try:
            has_win = len(win_vms) > 0
            self.default_handler_cb.setEnabled(has_win)
            self.default_handler_cb.setChecked(has_win and is_default)
            self.default_win_combo.setEnabled(has_win)
            self.auto_boot_cb.setEnabled(has_win)
            self.dock_start_cb.setEnabled(has_win)
            self.dock_start_cb.setChecked(self.settings.show_windows_start_on_dock)
            self.dock_pin_perm_cb.setEnabled(has_win)
            self.dock_pin_perm_cb.setChecked(self.settings.pin_windows_start_permanently)
            self.btn_open_win_start.setEnabled(has_win)
            is_syncing = self.sync_worker is not None and self.sync_worker.isRunning()
            self.btn_sync_win_apps.setEnabled(has_win and not is_syncing)
            self.btn_sync_win_apps.setText("Syncing…" if is_syncing else "Sync Windows Apps")
            default_vm = engine.get_default_windows_vm(self.settings)
            if default_vm is not None:
                cached_apps = engine.load_cached_windows_apps(default_vm)
                self.win_apps_count_lbl.setText(
                    f"{len(cached_apps)} Windows app{'s' if len(cached_apps) != 1 else ''} synced"
                    if cached_apps
                    else "Not synced yet — syncs automatically when Coherence connects"
                )
            else:
                self.win_apps_count_lbl.setText("")
            for b in self.quick_app_buttons:
                b.setEnabled(has_win)

            if has_win:
                if is_default:
                    self.default_handler_note.setText(
                        "Active: Double-clicking .exe, .msi, .bat, .cmd, or .lnk files opens Mockingbird automatically "
                        "(even if closed), boots your default Windows VM, and launches the app in Coherence mode."
                    )
                else:
                    self.default_handler_note.setText(
                        "Inactive: Windows files currently open with Goshawk OS Windows App Helper. "
                        "Check the box above to make Mockingbird the default Windows file handler."
                    )
            else:
                self.default_handler_note.setText(
                    "Install a Windows 11 or Windows 10 VM first to enable Mockingbird as the default app for Windows files."
                )

            current_id = self.settings.default_windows_vm_id
            self.default_win_combo.blockSignals(True)
            self.default_win_combo.clear()
            selected_idx = 0
            for idx, vm in enumerate(win_vms):
                self.default_win_combo.addItem(vm.name, vm.id)
                if vm.id == current_id:
                    selected_idx = idx
            if win_vms:
                self.default_win_combo.setCurrentIndex(selected_idx)
            self.default_win_combo.blockSignals(False)
        finally:
            self._suppress_default_toggle = False

    def _refresh_host_caps(self) -> None:
        caps = engine.check_host_capabilities()
        while self.caps_grid.count() > 0:
            item = self.caps_grid.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()

        missing_any = False
        for row, (_key, info) in enumerate(caps.items()):
            ok = bool(info["ok"])
            if not ok and _key != "kvm":
                missing_any = True
            icon_lbl = QLabel("✓ Ready" if ok else "✕ Missing")
            icon_lbl.setStyleSheet(
                f"color: {'#10B981' if ok else '#F59E0B'}; font-weight: 700; min-width: 78px;"
            )
            name_lbl = QLabel(info["label"])
            name_lbl.setStyleSheet("font-weight: 600;")
            det_lbl = QLabel(info["detail"])
            det_lbl.setObjectName("mutedText")
            det_lbl.setWordWrap(True)

            self.caps_grid.addWidget(icon_lbl, row, 0)
            self.caps_grid.addWidget(name_lbl, row, 1)
            self.caps_grid.addWidget(det_lbl, row, 2)
        self.caps_grid.setColumnStretch(2, 1)
        self.btn_install_deps.setEnabled(missing_any and bool(engine.get_install_deps_command()))

    # ------------------------------------------------------------------
    # VM Actions
    # ------------------------------------------------------------------

    def _start_vm_desktop(self, vm: engine.VMProfile) -> None:
        existing = getattr(self, "_start_worker", None)
        if existing is not None and existing.isRunning():
            return
        print(f"[Mockingbird {time.strftime('%H:%M:%S')}] Start Desktop: {vm.id}", file=sys.stderr, flush=True)
        self._active_launch_vm = vm
        self.launch_title.setText(f"Starting '{vm.name}'")
        self.launch_detail.setText("Booting virtual machine and opening desktop display…")
        self.launch_progress.setRange(0, 0)
        self.launch_open_desktop_btn.setText(
            "Open SPICE Console" if engine.should_boot_into_rdp_desktop(vm) else "Open VM Desktop"
        )
        self.launch_open_desktop_btn.setVisible(engine.should_boot_into_rdp_desktop(vm))
        self.launch_cancel_btn.setVisible(False)
        self.launch_banner.setVisible(True)

        worker = StartVMWorker(vm, headless=False, attach_iso=True, parent=self)
        worker.status_changed.connect(self.launch_detail.setText)
        worker.succeeded.connect(self._on_start_vm_ok)
        worker.failed.connect(self._on_start_vm_fail)
        self._start_worker = worker
        worker.start()

    def _on_start_vm_ok(self) -> None:
        self._start_worker = None
        self.launch_open_desktop_btn.setText("Open VM Desktop")
        self.launch_open_desktop_btn.setVisible(True)
        self.launch_banner.setVisible(False)
        self._refresh_all()

    def _on_start_vm_fail(self, err: str) -> None:
        self._start_worker = None
        self.launch_open_desktop_btn.setText("Open VM Desktop")
        self.launch_open_desktop_btn.setVisible(True)
        self.launch_banner.setVisible(False)
        self._refresh_all()
        self._bring_to_front()
        QMessageBox.critical(self, "Could Not Start VM", err)

    def _open_vm_desktop(
        self,
        vm: engine.VMProfile,
        fullscreen: Optional[bool] = None,
        force_spice: bool = False,
    ) -> None:
        existing = getattr(self, "_desktop_worker", None)
        if existing is not None and existing.isRunning():
            self.launch_banner.setVisible(True)
            return
        print(
            f"[Mockingbird {time.strftime('%H:%M:%S')}] Open Desktop: {vm.id} (force_spice={force_spice})",
            file=sys.stderr,
            flush=True,
        )
        self.launch_title.setText(
            f"Opening '{vm.name}' SPICE Console" if force_spice else f"Opening '{vm.name}' Desktop"
        )
        self.launch_detail.setText("Connecting to desktop display…")
        self.launch_progress.setRange(0, 0)
        self.launch_open_desktop_btn.setVisible(False)
        self.launch_cancel_btn.setVisible(False)
        self.launch_banner.setVisible(True)

        worker = OpenDesktopWorker(vm, fullscreen=fullscreen, force_spice=force_spice, parent=self)
        worker.succeeded.connect(self._on_open_desktop_ok)
        worker.failed.connect(self._on_open_desktop_fail)
        self._desktop_worker = worker
        worker.start()

    def _on_open_desktop_ok(self) -> None:
        self._desktop_worker = None
        self.launch_open_desktop_btn.setVisible(True)
        self.launch_banner.setVisible(False)
        self._refresh_all()

    def _on_open_desktop_fail(self, err: str) -> None:
        self._desktop_worker = None
        self.launch_open_desktop_btn.setVisible(True)
        self.launch_banner.setVisible(False)
        self._refresh_all()
        self._bring_to_front()
        QMessageBox.critical(self, "Could Not Open VM Desktop", err)

    def _open_default_spice_console(self) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            QMessageBox.information(self, "No Windows VM", "Create a Windows VM first.")
            return
        if not engine.is_vm_running(vm):
            self._start_vm_desktop(vm)
            return
        self._open_vm_desktop(vm, force_spice=True)

    def _toggle_pause_vm(self, vm: engine.VMProfile) -> None:
        if not engine.is_vm_running(vm):
            self._refresh_all()
            return
        if engine.is_vm_paused(vm):
            ok = engine.resume_vm(vm)
            if not ok:
                QMessageBox.warning(self, "Resume VM", f"Could not resume '{vm.name}' via QMP.")
        else:
            ok = engine.pause_vm(vm)
            if not ok:
                QMessageBox.warning(self, "Pause VM", f"Could not pause '{vm.name}' via QMP.")
        self._refresh_all()

    def _shutdown_vm(self, vm: engine.VMProfile) -> None:
        if not engine.is_vm_running(vm):
            self._refresh_all()
            return
        existing = getattr(self, "_shutdown_worker", None)
        if existing is not None and existing.isRunning():
            return
        self.launch_title.setText(f"Shutting Down '{vm.name}'")
        self.launch_detail.setText("Sending graceful shutdown command to guest OS…")
        self.launch_progress.setRange(0, 0)
        self.launch_cancel_btn.setVisible(False)
        self.launch_banner.setVisible(True)
        if self.tray_icon is not None:
            self.tray_icon.showMessage(
                f"Shutting down {vm.name}",
                "Sending graceful shutdown command to guest OS…",
                QSystemTrayIcon.MessageIcon.Information,
                2500,
            )
        worker = ShutdownVMWorker(vm, parent=self)
        worker.finished_result.connect(self._on_shutdown_finished)
        self._shutdown_worker = worker
        worker.start()

    def _on_shutdown_finished(self, vm_id: str, vm_name: str, stopped: bool, err: str) -> None:
        self.launch_banner.setVisible(False)
        self._refresh_all()
        if not stopped:
            vm = engine.find_vm(vm_id)
            if vm is not None and engine.is_vm_running(vm):
                self._bring_to_front()
                detail = err or (
                    f"'{vm_name}' did not finish shutting down cleanly (Windows may be waiting at a Lock Screen, "
                    "an unsaved app dialog, or an update).\n\nForce power off the virtual machine now?"
                )
                reply = QMessageBox.question(
                    self,
                    "Shut Down VM",
                    detail,
                    QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                    QMessageBox.StandardButton.Yes,
                )
                if reply == QMessageBox.StandardButton.Yes:
                    engine.force_stop_vm(vm)
                    QTimer.singleShot(500, self._refresh_all)

    def _force_stop_vm(self, vm: engine.VMProfile) -> None:
        reply = QMessageBox.question(
            self,
            "Force Stop Virtual Machine",
            f"Force power off '{vm.name}'? Unsaved work inside the VM may be lost.",
        )
        if reply == QMessageBox.StandardButton.Yes:
            engine.force_stop_vm(vm)
            QTimer.singleShot(500, self._refresh_all)

    def _edit_vm_settings(self, vm: engine.VMProfile) -> None:
        old_display_sig = (
            getattr(vm, "display_resolution", "auto"),
            getattr(vm, "display_scale", "auto"),
            bool(getattr(vm, "fullscreen_desktop", True)),
            bool(getattr(vm, "redirect_printers", True)),
            bool(getattr(vm, "redirect_microphone", True)),
            bool(getattr(vm, "redirect_usb_drives", True)),
        )
        dlg = VMSettingsDialog(vm, self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            updated = dlg.apply_to_vm()
            new_display_sig = (
                getattr(updated, "display_resolution", "auto"),
                getattr(updated, "display_scale", "auto"),
                bool(getattr(updated, "fullscreen_desktop", True)),
                bool(getattr(updated, "redirect_printers", True)),
                bool(getattr(updated, "redirect_microphone", True)),
                bool(getattr(updated, "redirect_usb_drives", True)),
            )
            if new_display_sig != old_display_sig and engine.is_vm_running(updated):
                closed = engine.disconnect_vm_display_clients(updated, spice=False, rdp=True)
                if closed and self.tray_icon is not None:
                    self.tray_icon.showMessage(
                        f"Display settings updated for {updated.name}",
                        "Reopen any Windows app or Full Desktop to apply your new resolution & UI scale immediately.",
                        QSystemTrayIcon.MessageIcon.Information,
                        3500,
                    )
            self._refresh_all()

    def _delete_vm(self, vm: engine.VMProfile) -> None:
        reply = QMessageBox.warning(
            self,
            "Delete Virtual Machine",
            f"Permanently delete '{vm.name}' and its virtual disk ({vm.disk_path})?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.Cancel,
        )
        if reply == QMessageBox.StandardButton.Yes:
            engine.delete_vm(vm)
            self._refresh_all()

    # ------------------------------------------------------------------
    # Default Handler & Coherence Launch Flow
    # ------------------------------------------------------------------

    def _on_default_handler_toggled(self, checked: bool) -> None:
        if self._suppress_default_toggle:
            return
        ok, msg = engine.set_default_windows_file_handler(checked)
        if not ok:
            QMessageBox.warning(self, "Default Windows File Handler", msg)
        self._refresh_all()

    def _on_default_win_vm_changed(self, _index: int) -> None:
        vm_id = self.default_win_combo.currentData()
        if vm_id:
            self.settings.default_windows_vm_id = str(vm_id)
            engine.save_settings(self.settings)
            self._refresh_all()

    def _on_auto_boot_toggled(self, checked: bool) -> None:
        self.settings.auto_boot_vm_on_file_open = bool(checked)
        engine.save_settings(self.settings)

    def _pick_and_run_windows_file(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Select Windows File to Open in Coherence Mode",
            str(Path.home()),
            "Windows Files (*.exe *.msi *.bat *.cmd *.lnk);;All Files (*)",
        )
        if path:
            self._handle_open_windows_file(path)

    def _handle_open_windows_file(self, raw_path: str) -> None:
        norm = normalize_cli_path(raw_path)
        if not norm:
            return
        file_path = Path(norm)
        if not file_path.exists():
            QMessageBox.warning(self, "File Not Found", f"Could not find Windows file:\n{file_path}")
            return

        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            box = QMessageBox(self)
            box.setWindowTitle("No Windows VM Installed in Mockingbird")
            box.setIcon(QMessageBox.Icon.Information)
            box.setText(f"Cannot open '{file_path.name}' in Coherence mode because no Windows VM is installed yet.")
            box.setInformativeText(
                "Create a Windows 11/10 VM in Mockingbird, or open this file with Goshawk OS Windows App Helper."
            )
            btn_create = box.addButton("Install Windows VM in Mockingbird", QMessageBox.ButtonRole.AcceptRole)
            helper_bin = shutil.which("apexos-exe-helper") or (
                "/usr/local/bin/apexos-exe-helper" if Path("/usr/local/bin/apexos-exe-helper").is_file() else ""
            )
            btn_helper = (
                box.addButton("Open with Goshawk Windows App Helper", QMessageBox.ButtonRole.ActionRole)
                if helper_bin
                else None
            )
            box.addButton("Cancel", QMessageBox.ButtonRole.RejectRole)
            box.exec()

            clicked = box.clickedButton()
            if clicked == btn_create:
                self._open_new_vm_preset("windows11")
            elif btn_helper is not None and clicked == btn_helper:
                subprocess.Popen(
                    [helper_bin, str(file_path)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    start_new_session=True,
                )
            return

        if not engine.find_freerdp_bin():
            QMessageBox.warning(
                self,
                "FreeRDP Required for Coherence",
                "FreeRDP (xfreerdp3 / xfreerdp) is not installed yet. "
                "Open 'Host & Settings' and click 'Install Missing Virtualization Stack' first.",
            )
            self._switch_page(3)
            return

        if not engine.is_vm_running(vm) and not self.settings.auto_boot_vm_on_file_open:
            reply = QMessageBox.question(
                self,
                "Start Windows VM?",
                f"'{vm.name}' is currently stopped.\nStart '{vm.name}' in Coherence mode to open '{file_path.name}'?",
            )
            if reply != QMessageBox.StandardButton.Yes:
                return

        self._start_coherence_worker(vm, file_path=file_path)

    def _launch_coherence_program(self, program: str, args: str, title: str) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            QMessageBox.information(self, "No Windows VM", "Install a Windows VM first.")
            self._open_new_vm_preset("windows11")
            return
        if not engine.find_freerdp_bin():
            QMessageBox.warning(
                self,
                "FreeRDP Required",
                "Install FreeRDP in Host & Settings to use Windows Coherence Mode.",
            )
            self._switch_page(3)
            return
        self._start_coherence_worker(vm, program=program, args=args, title=title)

    def _start_coherence_worker(
        self,
        vm: engine.VMProfile,
        file_path: Optional[Path] = None,
        program: str = "",
        args: str = "",
        title: str = "",
        start_app: Optional[dict] = None,
    ) -> None:
        if vm.os_type == "windows" and not (vm.rdp_password or "").strip():
            dlg = WindowsCredentialsDialog(
                vm,
                purpose="Windows Coherence",
                allow_cd_fallback=True,
                parent=self,
            )
            if dlg.exec() != QDialog.DialogCode.Accepted:
                return
            if dlg.use_cd_instead:
                self._prepare_guest_tools_cd(vm)
                return

        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
            self.launch_worker.wait(1000)

        self._active_launch_vm = vm
        self._coherence_mode_active = True
        self._update_dock_start_pin()

        if file_path is not None:
            target_name = file_path.name
        elif start_app is not None:
            target_name = str(start_app.get("name") or "Windows App")
        else:
            target_name = title or Path(program).name

        self.launch_title.setText(f"Opening {target_name} in {vm.name} (Coherence Mode)")
        self.launch_detail.setText("Preparing Windows Coherence session…")
        self.launch_progress.setRange(0, 0)
        self.launch_cancel_btn.setVisible(True)
        self.launch_banner.setVisible(True)

        worker = CoherenceLaunchWorker(
            vm,
            file_path=file_path,
            program=program,
            args=args,
            title=title,
            start_app=start_app,
            parent=self,
        )
        worker.status_changed.connect(self.launch_detail.setText)
        worker.succeeded.connect(self._on_coherence_launch_ok)
        worker.failed.connect(self._on_coherence_launch_fail)
        self.launch_worker = worker
        worker.start()

    def _on_coherence_launch_ok(self, msg: str) -> None:
        self._coherence_mode_active = True
        self._update_dock_start_pin()
        self.launch_detail.setText(msg)
        self.launch_progress.setRange(0, 100)
        self.launch_progress.setValue(100)
        self.launch_cancel_btn.setVisible(False)
        self._refresh_all()
        if (
            self._active_launch_vm is not None
            and self._active_launch_vm.id not in self._auto_synced_vm_ids
            and not engine.load_cached_windows_apps(self._active_launch_vm)
        ):
            self._auto_synced_vm_ids.add(self._active_launch_vm.id)
            QTimer.singleShot(1500, lambda v=self._active_launch_vm: self._sync_windows_apps(v, silent=True))
        QTimer.singleShot(5000, lambda: self.launch_banner.setVisible(False))

    def _on_coherence_launch_fail(self, err: str) -> None:
        self._coherence_mode_active = False
        self._update_dock_start_pin(force=True)
        self._refresh_tray_menu()
        self.launch_detail.setText(err)
        self.launch_progress.setRange(0, 100)
        self.launch_progress.setValue(0)
        self.launch_cancel_btn.setVisible(False)
        self._refresh_all()
        if err != "Launch cancelled.":
            QMessageBox.warning(self, "Windows Coherence", err)

    def _cancel_launch(self) -> None:
        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
        self.launch_banner.setVisible(False)

    def _open_active_launch_vm_desktop(self) -> None:
        start_w = getattr(self, "_start_worker", None)
        if start_w is not None and start_w.isRunning():
            start_w.request_spice()
            self.launch_detail.setText("Opening raw SPICE Console…")
            return
        if self._active_launch_vm is not None:
            self._open_vm_desktop(self._active_launch_vm)

    def _generate_coherence_reg(self) -> None:
        try:
            out_bat = engine.write_coherence_setup_bat()
            out_reg = engine.write_coherence_setup_reg()
            out_gpu = engine.write_gpu_accel_setup_script()
            QMessageBox.information(
                self,
                "Coherence & GPU Setup Files Generated",
                f"Created in your Linux Home folder:\n"
                f"• {out_bat}\n• {out_reg}\n• {out_gpu}\n\n"
                "Inside your Windows 11 VM:\n"
                "1. Turn ON Settings → System → Remote Desktop (requires Windows 11 Pro/Enterprise + an Account Password, not only a PIN).\n"
                "2. Enter that exact Windows Username & Password in Mockingbird VM Settings, then click Open Desktop.\n"
                "3. Double-click \\\\tsclient\\LinuxHome\\Enable-Mockingbird-Coherence.bat to enable seamless RemoteApp & WDDM GPU graphics.",
            )
        except Exception as exc:
            QMessageBox.critical(self, "Error", str(exc))

    def _install_windows_gpu_pack(self) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            QMessageBox.information(
                self,
                "No Windows VM Found",
                "Create or select a Windows virtual machine first before setting up Windows GPU & Guest Tools.",
            )
            return
        self._setup_windows_gpu_and_tools(vm)

    def _setup_windows_gpu_and_tools(self, vm: engine.VMProfile) -> None:
        """Unified 1-click GPU & Guest Tools setup: uses Coherence if ready, otherwise prepares & inserts the MOCKINGBIRD CD."""
        if engine.is_vm_running(vm) and engine.is_rdp_port_open(vm, timeout=0.45):
            if not (vm.rdp_password or "").strip():
                dlg = WindowsCredentialsDialog(
                    vm,
                    purpose="Windows GPU & Guest Tools Setup",
                    allow_cd_fallback=True,
                    parent=self,
                )
                if dlg.exec() != QDialog.DialogCode.Accepted:
                    return
                if dlg.use_cd_instead:
                    self._prepare_guest_tools_cd(vm)
                    return
            try:
                engine.run_windows_gpu_pack_install(vm)
                QMessageBox.information(
                    self,
                    "Windows GPU & Guest Tools Setup Launched",
                    f"Launched the automated GPU & Guest Tools installer inside '{vm.name}'.\n\n"
                    "Accept the Windows administrator prompt if shown. It enables WDDM 60 FPS graphics, "
                    "installs VirtIO/SPICE Guest Tools (copy/paste & VirtIO-GPU), and installs Microsoft's "
                    "OpenCL, OpenGL, and Vulkan Compatibility Pack.\n\n"
                    "Restart Windows once when it finishes so every driver loads cleanly.",
                )
                return
            except Exception as exc:
                reply = QMessageBox.question(
                    self,
                    "Automatic Login Failed — Use Guest Tools CD?",
                    f"{exc}\n\n"
                    "Would you like Mockingbird to prepare and insert the MOCKINGBIRD Guest Tools CD instead "
                    "(no password or copy/paste needed)?",
                    QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                    QMessageBox.StandardButton.Yes,
                )
                if reply == QMessageBox.StandardButton.Yes:
                    self._prepare_guest_tools_cd(vm)
                return

        # VM is stopped or Remote Desktop isn't enabled yet: prepare & insert the all-in-one MOCKINGBIRD CD!
        self._prepare_guest_tools_cd(vm)

    def _prepare_guest_tools_cd(self, vm: Optional[engine.VMProfile] = None) -> None:
        existing = getattr(self, "_tools_worker", None)
        if existing is not None and existing.isRunning():
            self.launch_banner.setVisible(True)
            return
        target_vm = vm or engine.get_default_windows_vm(self.settings)
        self._tools_target_vm = target_vm
        self.launch_title.setText("Preparing MOCKINGBIRD Guest Tools & GPU CD")
        self.launch_detail.setText("Checking VirtIO Guest Tools cache and building CD image…")
        self.launch_progress.setRange(0, 0)
        self.launch_cancel_btn.setVisible(False)
        self.launch_banner.setVisible(True)

        worker = PrepareGuestToolsWorker(vm=target_vm, download_virtio=True, parent=self)
        worker.status_changed.connect(self.launch_detail.setText)
        worker.finished_ok.connect(self._on_guest_tools_cd_ready)
        worker.failed.connect(self._on_guest_tools_cd_failed)
        self._tools_worker = worker
        worker.start()

    def _on_guest_tools_cd_ready(self, iso_path: str, hot_inserted: bool, has_virtio: bool) -> None:
        self._tools_worker = None
        self.launch_banner.setVisible(False)
        vm = getattr(self, "_tools_target_vm", None)
        vm_name = vm.name if vm is not None else "your Windows VM"
        virtio_note = (
            "VirtIO Guest Tools (SPICE Clipboard + VirtIO-GPU) are bundled directly on the CD."
            if has_virtio
            else "Setup-Mockingbird-Windows.bat will automatically download VirtIO Guest Tools inside Windows."
        )
        if hot_inserted:
            where_note = (
                f"Inserted the MOCKINGBIRD CD directly into '{vm_name}'.\n\n"
                "Inside Windows:\n"
                "1. Open File Explorer → click the MOCKINGBIRD CD drive (D: or E:).\n"
                "2. Double-click Setup-Mockingbird-Windows.bat and click Yes.\n\n"
            )
        elif vm is not None and engine.is_vm_running(vm):
            where_note = (
                f"The MOCKINGBIRD CD is ready ({Path(iso_path).name}). Because '{vm_name}' was started before "
                "this update, restart the VM once so the MOCKINGBIRD CD drive appears automatically in File Explorer.\n\n"
                "Then open the MOCKINGBIRD CD drive and double-click Setup-Mockingbird-Windows.bat.\n\n"
            )
        else:
            where_note = (
                f"The MOCKINGBIRD CD is ready and will mount automatically next time you start '{vm_name}'.\n\n"
                "Once Windows boots:\n"
                "1. Open File Explorer → click the MOCKINGBIRD CD drive (D: or E:).\n"
                "2. Double-click Setup-Mockingbird-Windows.bat and click Yes.\n\n"
            )
        QMessageBox.information(
            self,
            "MOCKINGBIRD Guest Tools & GPU CD Ready",
            where_note
            + virtio_note
            + "\n\nThat single click installs Copy & Paste, Coherence Mode, VirtIO-GPU drivers, "
            "WDDM 60 FPS graphics, and Microsoft's OpenCL/OpenGL/Vulkan Compatibility Pack.",
        )

    def _on_guest_tools_cd_failed(self, err: str) -> None:
        self._tools_worker = None
        self.launch_banner.setVisible(False)
        QMessageBox.critical(self, "Could Not Prepare Guest Tools CD", err)

    # ------------------------------------------------------------------
    # New VM Wizard Handlers
    # ------------------------------------------------------------------

    def _on_preset_changed(self, _index: int) -> None:
        key = self.new_preset_combo.currentData()
        info = engine.OS_PRESETS.get(str(key), engine.OS_PRESETS["linux_other"])
        is_win = info["os_type"] == "windows"

        default_names = {
            "windows11": "Windows 11",
            "windows10": "Windows 10",
            "ubuntu": "Ubuntu Linux",
            "fedora": "Fedora Workstation",
            "arch": "Arch / Goshawk OS",
            "linux_other": "Linux VM",
        }
        self.new_name_edit.setText(default_names.get(str(key), info["label"]))
        self.new_ram_spin.setValue(int(info["ram_mb"]))
        self.new_cpu_spin.setValue(int(info["cpus"]))
        self.new_disk_spin.setValue(int(info["disk_gb"]))
        self.new_uefi_cb.setChecked(bool(info["uefi"]))
        self.new_tpm_cb.setChecked(bool(info["tpm2"]))
        self.new_coherence_cb.setChecked(bool(info["coherence"]))
        self.new_coherence_cb.setVisible(is_win)
        self.new_rdp_user_label.setVisible(is_win)
        self.new_rdp_user_edit.setVisible(is_win)
        self.new_rdp_pass_label.setVisible(is_win)
        self.new_rdp_pass_edit.setVisible(is_win)
        self.new_set_default_cb.setVisible(is_win)

    def _browse_new_iso(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Select OS Installer ISO",
            str(Path.home()),
            "ISO Disk Images (*.iso *.img);;All Files (*)",
        )
        if path:
            self.new_iso_edit.setText(path)

    def _create_new_vm(self, start_after: bool) -> None:
        preset_key = str(self.new_preset_combo.currentData() or "linux_other")
        is_win = engine.OS_PRESETS.get(preset_key, {}).get("os_type") == "windows"
        want_default_handler = is_win and self.new_set_default_cb.isChecked()

        kwargs = {
            "name": self.new_name_edit.text().strip() or "Virtual Machine",
            "preset": preset_key,
            "iso_path": self.new_iso_edit.text().strip(),
            "disk_gb": self.new_disk_spin.value(),
            "ram_mb": self.new_ram_spin.value(),
            "cpus": self.new_cpu_spin.value(),
            "uefi": self.new_uefi_cb.isChecked(),
            "tpm2": self.new_tpm_cb.isChecked(),
            "coherence_enabled": self.new_coherence_cb.isChecked(),
            "rdp_user": self.new_rdp_user_edit.text().strip() or "Windows",
            "rdp_password": self.new_rdp_pass_edit.text(),
        }

        self.btn_create_only.setEnabled(False)
        self.btn_create_start.setEnabled(False)
        self.create_status_label.setText("Creating virtual disk & firmware…")

        worker = CreateVMWorker(kwargs, start_after=start_after, parent=self)
        worker.finished_ok.connect(lambda vm: self._on_vm_created(vm, want_default_handler))
        worker.failed.connect(self._on_vm_create_failed)
        self.create_worker = worker
        worker.start()

    def _on_vm_created(self, vm: engine.VMProfile, want_default_handler: bool) -> None:
        self.btn_create_only.setEnabled(True)
        self.btn_create_start.setEnabled(True)
        self.create_status_label.setText(f"Created '{vm.name}'.")

        if want_default_handler:
            engine.set_default_windows_file_handler(True)

        self._refresh_all()
        self._switch_page(0)

    def _on_vm_create_failed(self, err: str) -> None:
        self.btn_create_only.setEnabled(True)
        self.btn_create_start.setEnabled(True)
        self.create_status_label.setText("")
        QMessageBox.critical(self, "Could Not Create VM", err)

    # ------------------------------------------------------------------
    # Host Dependency Installer & About
    # ------------------------------------------------------------------

    def _install_missing_deps(self) -> None:
        cmd = engine.get_install_deps_command()
        if not cmd:
            QMessageBox.information(
                self,
                "Install Virtualization Packages",
                "Install qemu-desktop, edk2-ovmf, swtpm, freerdp, and virt-viewer using your system package manager.",
            )
            return
        self.btn_install_deps.setEnabled(False)
        self.deps_status.setText("Installing virtualization stack (enter your administrator password if prompted)…")
        worker = InstallDepsWorker(cmd, parent=self)
        worker.finished_result.connect(self._on_deps_installed)
        self.deps_worker = worker
        worker.start()

    def _on_deps_installed(self, ok: bool, msg: str) -> None:
        self.deps_status.setText(msg)
        self._refresh_host_caps()
        if not ok:
            QMessageBox.warning(self, "Package Installation", msg)

    def _show_about(self) -> None:
        QMessageBox.about(
            self,
            f"About {APP_NAME}",
            f"<b>{APP_NAME} {APP_VERSION}</b><br><br>"
            "Parallels-inspired KVM/QEMU Virtualization & Windows Coherence Studio for Goshawk OS.<br>"
            "Run Windows 11/10 seamlessly side-by-side with Linux distros, and open Windows .exe/.msi files "
            "directly from your Goshawk desktop.",
        )

    # ------------------------------------------------------------------
    # System Tray (Monotone Icon), Minimize-to-Tray & Coherence Dock Start Menu
    # ------------------------------------------------------------------

    def _setup_windows_start_popup(self) -> None:
        self.win_start_popup = WindowsStartMenuPopup(self._is_dark, parent=None)
        self.win_start_popup.launch_quick_requested.connect(self._launch_coherence_program)
        self.win_start_popup.launch_app_requested.connect(self._launch_synced_windows_app)
        self.win_start_popup.run_file_requested.connect(self._pick_and_run_windows_file)
        self.win_start_popup.sync_apps_requested.connect(self._sync_default_windows_apps)
        self.win_start_popup.open_desktop_requested.connect(self._open_default_windows_desktop)
        self.win_start_popup.open_mockingbird_requested.connect(self._bring_to_front)
        self.win_start_popup.enter_coherence_requested.connect(self._enter_default_coherence_mode)
        self.win_start_popup.exit_coherence_requested.connect(self._exit_coherence_mode)
        self.win_start_popup.shutdown_vm_requested.connect(self._shutdown_default_windows_vm)

    def _setup_tray_icon(self) -> None:
        if not QSystemTrayIcon.isSystemTrayAvailable():
            self.tray_icon = None
            return
        tray = QSystemTrayIcon(build_monotone_tray_icon(self._is_dark), self)
        tray.setToolTip("Mockingbird — Windows Coherence & VMs")
        tray.activated.connect(self._on_tray_activated)
        self.tray_menu = QMenu()
        tray.setContextMenu(self.tray_menu)
        self.tray_icon = tray
        self._refresh_tray_menu()
        tray.show()

    def _refresh_tray_menu(self) -> None:
        if self.tray_icon is None:
            return
        self.tray_menu.clear()
        win_vm = engine.get_default_windows_vm(self.settings)

        act_toggle = QAction(
            "Hide Mockingbird" if self.isVisible() else "Show Mockingbird",
            self.tray_menu,
        )
        act_toggle.triggered.connect(self._toggle_tray_visibility)
        self.tray_menu.addAction(act_toggle)

        if win_vm is not None:
            act_ws = QAction(f"Windows Start Menu ({win_vm.name})", self.tray_menu)
            act_ws.triggered.connect(lambda: self._open_windows_start_menu(win_vm))
            self.tray_menu.addAction(act_ws)

            self.tray_menu.addSeparator()
            if self._coherence_mode_active:
                act_exit_coh = QAction("Exit Coherence Mode (Hide Dock Start Menu)", self.tray_menu)
                act_exit_coh.triggered.connect(self._exit_coherence_mode)
                self.tray_menu.addAction(act_exit_coh)
            else:
                act_enter_coh = QAction("Enter Coherence Mode (Show Dock Start Menu)", self.tray_menu)
                act_enter_coh.triggered.connect(lambda: self._enter_coherence_mode(win_vm))
                self.tray_menu.addAction(act_enter_coh)

            act_desk = QAction(f"Open {win_vm.name} Desktop", self.tray_menu)
            act_desk.triggered.connect(lambda: self._open_vm_desktop(win_vm))
            self.tray_menu.addAction(act_desk)

            act_exe = QAction("Run Windows File (.exe / .msi)…", self.tray_menu)
            act_exe.triggered.connect(self._pick_and_run_windows_file)
            self.tray_menu.addAction(act_exe)

            act_sync = QAction("Sync Windows Start Menu Apps", self.tray_menu)
            act_sync.triggered.connect(lambda: self._sync_windows_apps(win_vm, silent=False))
            self.tray_menu.addAction(act_sync)

            if engine.is_vm_running(win_vm):
                is_paused = engine.is_vm_paused(win_vm)
                act_pause = QAction(
                    f"Resume {win_vm.name}" if is_paused else f"Pause {win_vm.name} (0% CPU)",
                    self.tray_menu,
                )
                act_pause.triggered.connect(lambda: self._toggle_pause_vm(win_vm))
                self.tray_menu.addAction(act_pause)

        self.tray_menu.addSeparator()
        act_quit = QAction("Quit Mockingbird", self.tray_menu)
        act_quit.triggered.connect(self._quit_application)
        self.tray_menu.addAction(act_quit)

    def _on_tray_activated(self, reason: QSystemTrayIcon.ActivationReason) -> None:
        if reason in (
            QSystemTrayIcon.ActivationReason.Trigger,
            QSystemTrayIcon.ActivationReason.DoubleClick,
        ):
            self._toggle_tray_visibility()

    def _toggle_tray_visibility(self) -> None:
        if self.isVisible() and not self.isMinimized():
            self._hide_to_tray(show_notice=False)
        else:
            self._bring_to_front()
        self._refresh_tray_menu()

    def _hide_to_tray(self, show_notice: bool = True) -> None:
        if self.tray_icon is None:
            self.showMinimized()
            return
        self.hide()
        self._refresh_tray_menu()
        if show_notice and not self.settings.hide_to_tray_note_shown:
            self.settings.hide_to_tray_note_shown = True
            engine.save_settings(self.settings)
            self.tray_icon.showMessage(
                "Mockingbird minimized to system tray",
                "Coherence mode and the Windows Start Menu stay active in the background. Right-click the tray icon to quit.",
                QSystemTrayIcon.MessageIcon.Information,
                4000,
            )

    def _on_minimize_to_tray_toggled(self, checked: bool) -> None:
        self.settings.minimize_to_tray = bool(checked)
        engine.save_settings(self.settings)

    def _on_dock_start_toggled(self, checked: bool) -> None:
        if self._suppress_default_toggle:
            return
        self.settings.show_windows_start_on_dock = bool(checked)
        engine.save_settings(self.settings)
        self._update_dock_start_pin(force=True)

    def _on_dock_pin_perm_toggled(self, checked: bool) -> None:
        if self._suppress_default_toggle:
            return
        self.settings.pin_windows_start_permanently = bool(checked)
        engine.save_settings(self.settings)
        self._update_dock_start_pin(force=True)

    def _sync_coherence_and_dock_state(
        self,
        win_vms: list[engine.VMProfile],
        vm_states: Optional[dict[str, tuple[bool, bool, bool, bool]]] = None,
    ) -> None:
        running_win = [
            v for v in win_vms
            if (vm_states[v.id][0] if vm_states and v.id in vm_states else engine.is_vm_running(v))
        ]
        if not running_win:
            self._coherence_mode_active = False
        else:
            for v in running_win:
                bridge_live = (
                    vm_states[v.id][3]
                    if vm_states and v.id in vm_states
                    else engine.is_coherence_host_alive(v)
                )
                if v.coherence_enabled and bridge_live:
                    self._coherence_mode_active = True
                    if v.id not in self._auto_synced_vm_ids and not engine.load_cached_windows_apps(v):
                        self._auto_synced_vm_ids.add(v.id)
                        QTimer.singleShot(800, lambda vm_obj=v: self._sync_windows_apps(vm_obj, silent=True))
                    break
        self._update_dock_start_pin()

    def _update_dock_start_pin(self, force: bool = False) -> None:
        has_win = bool(engine.get_windows_vms())
        should_pin = has_win and (
            self.settings.pin_windows_start_permanently
            or (self.settings.show_windows_start_on_dock and self._coherence_mode_active)
        )
        # Never touch the user's dock on initial startup if we aren't trying to pin anything
        if not force and self._dock_start_pinned is None and not should_pin:
            self._dock_start_pinned = False
            return
        if not force and should_pin == self._dock_start_pinned:
            return
        self._dock_start_pinned = should_pin
        engine.set_dock_windows_start_pinned(should_pin)

    def _on_vm_coherence_switch(self, vm: engine.VMProfile, enabled: bool) -> None:
        if enabled:
            self._enter_coherence_mode(vm)
        else:
            self._exit_coherence_mode(vm)

    def _enter_default_coherence_mode(self) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is not None:
            self._enter_coherence_mode(vm)
        else:
            self._bring_to_front()

    def _enter_coherence_mode(self, vm: engine.VMProfile) -> None:
        self._coherence_mode_active = True
        self._update_dock_start_pin(force=True)
        self._refresh_tray_menu()
        self._start_coherence_worker(
            vm,
            program="C:\\Windows\\explorer.exe",
            title="Windows Explorer",
        )

    def _exit_coherence_mode(self, target_vm: Optional[engine.VMProfile] = None) -> None:
        self._coherence_mode_active = False
        self.win_start_popup.hide()
        self._update_dock_start_pin(force=True)
        self._refresh_tray_menu()
        vm = target_vm if isinstance(target_vm, engine.VMProfile) else engine.get_default_windows_vm(self.settings)
        if vm is not None and engine.is_vm_running(vm):
            self._open_vm_desktop(vm)
        self._refresh_all()

    def _toggle_windows_start_menu(self, activation_token: str = "") -> None:
        if self.win_start_popup.isVisible():
            self.win_start_popup.hide()
        else:
            self._open_windows_start_menu(activation_token=activation_token)

    def _open_windows_start_menu(
        self,
        vm: Optional[engine.VMProfile] = None,
        activation_token: str = "",
    ) -> None:
        token = activation_token if isinstance(activation_token, str) else ""
        target_vm = vm if isinstance(vm, engine.VMProfile) else engine.get_default_windows_vm(self.settings)
        if target_vm is None:
            self._bring_to_front(token)
            QMessageBox.information(
                self,
                "No Windows VM Installed",
                "Create a Windows 11 or Windows 10 VM in Mockingbird first to use the Windows Start Menu.",
            )
            self._open_new_vm_preset("windows11")
            return

        running = engine.is_vm_running(target_vm)
        rdp_ready = running and engine.is_rdp_port_open(target_vm, timeout=0.25)
        coherence_active = bool(rdp_ready and engine.is_coherence_host_alive(target_vm))
        apps = engine.load_cached_windows_apps(target_vm)
        syncing = self.sync_worker is not None and self.sync_worker.isRunning()
        self.win_start_popup.set_state(
            target_vm.name,
            running,
            rdp_ready,
            apps,
            syncing=syncing,
            coherence_active=coherence_active,
        )
        self.win_start_popup.show_near_dock(activation_token=activation_token)

        # Only auto-sync in the background if a Coherence session is already active
        # (never open an unsolicited RDP login while the user is in Full Desktop SPICE mode)
        if rdp_ready and engine.is_coherence_host_alive(target_vm) and not apps and not syncing:
            self._sync_windows_apps(target_vm, silent=True)

    def _sync_default_windows_apps(self) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            QMessageBox.information(self, "No Windows VM", "Create a Windows VM first to sync its Start Menu apps.")
            return
        self._sync_windows_apps(vm, silent=False)

    def _sync_windows_apps(self, vm: engine.VMProfile, silent: bool = False) -> None:
        if self.sync_worker is not None and self.sync_worker.isRunning():
            return
        if silent and not engine.is_coherence_host_alive(vm):
            return
        if not engine.find_freerdp_bin():
            if not silent:
                QMessageBox.warning(
                    self,
                    "FreeRDP Required",
                    "Install FreeRDP in Host & Settings to sync Windows Start Menu apps.",
                )
            return
        self._sync_silent = silent
        worker = SyncWindowsAppsWorker(vm, parent=self)
        worker.synced.connect(self._on_windows_apps_synced)
        worker.failed.connect(self._on_windows_apps_sync_failed)
        self.sync_worker = worker
        worker.start()

        if self.win_start_popup.isVisible():
            running = engine.is_vm_running(vm)
            rdp_ready = running and engine.is_rdp_port_open(vm, timeout=0.2)
            self.win_start_popup.set_state(
                vm.name, running, rdp_ready, engine.load_cached_windows_apps(vm), syncing=True
            )
        self._refresh_coherence_controls(engine.get_windows_vms(), engine.is_mockingbird_default_for_windows_files())

    def _on_windows_apps_synced(self, vm_id: str, apps: list) -> None:
        vm = engine.find_vm(vm_id) or engine.get_default_windows_vm(self.settings)
        if vm is not None and self.win_start_popup.isVisible():
            running = engine.is_vm_running(vm)
            rdp_ready = running and engine.is_rdp_port_open(vm, timeout=0.2)
            self.win_start_popup.set_state(vm.name, running, rdp_ready, apps, syncing=False)
        self._refresh_all()
        if not getattr(self, "_sync_silent", True) and self.tray_icon is not None:
            self.tray_icon.showMessage(
                "Windows Start Menu Synced",
                f"Found {len(apps)} Windows apps ready to launch from Goshawk's dock.",
                QSystemTrayIcon.MessageIcon.Information,
                3500,
            )

    def _on_windows_apps_sync_failed(self, err: str) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is not None and self.win_start_popup.isVisible():
            running = engine.is_vm_running(vm)
            rdp_ready = running and engine.is_rdp_port_open(vm, timeout=0.2)
            self.win_start_popup.set_state(
                vm.name, running, rdp_ready, engine.load_cached_windows_apps(vm), syncing=False
            )
        self._refresh_all()
        if not getattr(self, "_sync_silent", True):
            QMessageBox.warning(self, "Windows Start Menu Sync", err)

    def _launch_synced_windows_app(self, app: dict) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            return
        if not engine.find_freerdp_bin():
            self._bring_to_front()
            QMessageBox.warning(
                self,
                "FreeRDP Required",
                "Install FreeRDP in Host & Settings to launch Windows apps in Coherence Mode.",
            )
            return
        self._start_coherence_worker(vm, start_app=app)

    def _open_default_windows_desktop(self, fullscreen: Optional[bool] = True) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is not None:
            self._open_vm_desktop(vm, fullscreen=fullscreen)

    def _shutdown_default_windows_vm(self) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is not None:
            self._shutdown_vm(vm)

    def changeEvent(self, event) -> None:
        if (
            event.type() == QEvent.Type.WindowStateChange
            and self.isMinimized()
            and self.settings.minimize_to_tray
            and self.tray_icon is not None
            and not self._quitting
        ):
            QTimer.singleShot(0, lambda: self._hide_to_tray(show_notice=True))
        super().changeEvent(event)

    def _quit_application(self) -> None:
        self._quitting = True
        self.win_start_popup.hide()
        if not self.settings.pin_windows_start_permanently:
            self._coherence_mode_active = False
            self._update_dock_start_pin(force=True)
        self.poll_timer.stop()
        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
            self.launch_worker.wait(500)
        if self.sync_worker is not None and self.sync_worker.isRunning():
            self.sync_worker.wait(500)
        self.ipc_server.stop()
        self.ipc_server.wait(800)
        if self.tray_icon is not None:
            self.tray_icon.hide()
        QApplication.quit()

    def closeEvent(self, event) -> None:
        if not self._quitting and self.settings.minimize_to_tray and self.tray_icon is not None:
            event.ignore()
            self._hide_to_tray(show_notice=True)
            return
        self._quit_application()
        super().closeEvent(event)


def main() -> int:
    import base64

    initial_file = ""
    open_windows_start = False
    start_minimized = False
    initial_widget_msg: Optional[dict] = None

    args = sys.argv[1:]
    idx = 0
    while idx < len(args):
        arg = args[idx]
        if arg == "--windows-start":
            open_windows_start = True
        elif arg in ("--minimized", "--tray"):
            start_minimized = True
        elif arg == "--run-file":
            initial_widget_msg = {"action": "run_file"}
        elif arg == "--launch-quick" and idx + 1 < len(args):
            idx += 1
            try:
                data = json.loads(base64.b64decode(args[idx]).decode("utf-8"))
                initial_widget_msg = {
                    "action": "launch_quick",
                    "program": data.get("program", ""),
                    "args": data.get("args", ""),
                    "title": data.get("title", "Windows App"),
                }
            except Exception:
                pass
        elif arg == "--launch-app" and idx + 1 < len(args):
            idx += 1
            try:
                app_data = json.loads(base64.b64decode(args[idx]).decode("utf-8"))
                initial_widget_msg = {"action": "launch_app", "app": app_data}
            except Exception:
                pass
        elif not arg.startswith("-") and not initial_file:
            initial_file = normalize_cli_path(arg)
        idx += 1

    # If Mockingbird is already open, hand the request to the running instance immediately
    if open_windows_start:
        if send_to_existing_instance(action="toggle_windows_start"):
            return 0
    elif initial_widget_msg is None and send_to_existing_instance(initial_file):
        return 0

    app = QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    app.setApplicationDisplayName(APP_NAME)
    app.setDesktopFileName("mockingbird")
    if QSystemTrayIcon.isSystemTrayAvailable():
        app.setQuitOnLastWindowClosed(False)

    win = MockingbirdWindow(
        initial_file=initial_file,
        open_windows_start=open_windows_start,
        start_minimized=start_minimized,
    )
    if initial_widget_msg is not None:
        QTimer.singleShot(250, lambda m=initial_widget_msg: win._on_widget_ipc_action(m))
    if not (open_windows_start or start_minimized) or win.tray_icon is None:
        win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
