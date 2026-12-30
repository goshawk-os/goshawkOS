"""Mockingbird — Parallels-Inspired KVM/QEMU + Windows Coherence Engine for Goshawk OS.

Pure Python 3 standard library backend (zero pip dependencies).
Handles:
  - Host virtualization capability detection (KVM, QEMU, OVMF UEFI, swtpm TPM 2.0, FreeRDP, SPICE)
  - Creating & managing Windows 11/10 and Linux VMs (qcow2 disks, OVMF NVRAM, TPM 2.0)
  - Launching VMs with KVM acceleration, SPICE desktop display, shared folders, QMP ACPI shutdown,
    and automatic loopback RDP/SSH port forwarding
  - Windows Coherence (FreeRDP RemoteApp) to run individual Windows .exe/.msi/.bat/files seamlessly
    as native-feeling windows on the Goshawk OS desktop with Linux Home/Root drive mapping
  - XDG default MIME association for Windows files (only active when a Windows VM is installed)
"""

from __future__ import annotations

import hashlib
import json
import os
import pwd
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import uuid
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path
from typing import Callable, Optional


DATA_DIR = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "mockingbird"
VMS_DIR = DATA_DIR / "vms"
CONFIG_DIR = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "mockingbird"
SETTINGS_FILE = CONFIG_DIR / "settings.json"
IPC_SOCKET_PATH = Path(os.environ.get("XDG_RUNTIME_DIR") or "/tmp") / f"mockingbird-{os.getuid()}.sock"

WINDOWS_MIME_TYPES = [
    "application/x-ms-dos-executable",
    "application/x-dosexec",
    "application/x-ms-ne-executable",
    "application/x-msdownload",
    "application/vnd.microsoft.portable-executable",
    "application/x-msi",
    "application/x-bat",
    "application/x-ms-shortcut",
]

WINDOWS_FILE_EXTENSIONS = {
    ".exe",
    ".msi",
    ".bat",
    ".cmd",
    ".lnk",
    ".ps1",
    ".msc",
    ".scr",
}

OS_PRESETS: dict[str, dict] = {
    "windows11": {
        "label": "Windows 11 (Coherence Ready)",
        "os_type": "windows",
        "ram_mb": 8192,
        "cpus": 4,
        "disk_gb": 64,
        "uefi": True,
        "tpm2": True,
        "coherence": True,
    },
    "windows10": {
        "label": "Windows 10 (Coherence Ready)",
        "os_type": "windows",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 60,
        "uefi": True,
        "tpm2": False,
        "coherence": True,
    },
    "ubuntu": {
        "label": "Ubuntu Linux",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "fedora": {
        "label": "Fedora Workstation",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "arch": {
        "label": "Arch / Goshawk OS",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "linux_other": {
        "label": "Other Linux Distro",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 2,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
}


@dataclass
class MockingbirdSettings:
    default_windows_vm_id: str = ""
    default_for_windows_files: bool = False
    auto_boot_vm_on_file_open: bool = True
    prefer_coherence_mode: bool = True
    hide_to_tray_note_shown: bool = False
    minimize_to_tray: bool = True
    show_windows_start_on_dock: bool = True
    pin_windows_start_permanently: bool = False
    auto_start_unseen_on_login: bool = False


@dataclass
class VMProfile:
    id: str
    name: str
    preset: str = "windows11"
    os_type: str = "windows"  # "windows" | "linux"
    iso_path: str = ""
    disk_gb: int = 64
    ram_mb: int = 8192
    cpus: int = 4
    uefi: bool = True
    tpm2: bool = True
    coherence_enabled: bool = True
    coherence_only: bool = False
    stripped_app_engine: bool = False
    rdp_port: int = 13389
    ssh_port: int = 12222
    spice_port: int = 15900
    rdp_user: str = "Windows"
    rdp_password: str = ""
    shared_folder: str = field(default_factory=lambda: str(Path.home()))
    created_at: str = ""
    use_virtio: bool = False
    net_model: str = "auto"  # "auto" | "virtio" | "e1000e"
    redirect_printers: bool = True
    redirect_microphone: bool = True
    redirect_usb_drives: bool = True
    display_resolution: str = "auto"
    display_scale: str = "auto"
    fullscreen_desktop: bool = True
    disk_io_mode: str = "auto"       # "auto" | "io_uring" | "threads"
    audio_backend: str = "auto"      # "auto" | "pipewire" | "pa"
    graphics_mode: str = "auto"      # "auto" | "qxl" | "virtio-gpu" | "virtio-gl"
    use_virtiofs: bool = True

    @property
    def vm_dir(self) -> Path:
        return VMS_DIR / self.id

    @property
    def disk_path(self) -> Path:
        return self.vm_dir / "disk.qcow2"

    @property
    def ovmf_vars_path(self) -> Path:
        return self.vm_dir / "OVMF_VARS.fd"

    @property
    def pid_file(self) -> Path:
        return self.vm_dir / "qemu.pid"

    @property
    def qmp_socket(self) -> Path:
        return self.vm_dir / "qmp.sock"

    @property
    def spice_socket(self) -> Path:
        return self.vm_dir / "spice.sock"

    @property
    def tpm_dir(self) -> Path:
        return self.vm_dir / "tpm"

    @property
    def tpm_socket(self) -> Path:
        return self.tpm_dir / "swtpm-sock"

    @property
    def tpm_pid_file(self) -> Path:
        return self.tpm_dir / "swtpm.pid"

    @property
    def coherence_ipc_dir(self) -> Path:
        return self.vm_dir / "coherence_ipc"

    @property
    def passt_socket(self) -> Path:
        return self.vm_dir / "passt.sock"

    @property
    def passt_pid_file(self) -> Path:
        return self.vm_dir / "passt.pid"

    @property
    def virtiofs_socket(self) -> Path:
        return self.vm_dir / "virtiofs.sock"

    @property
    def virtiofs_pid_file(self) -> Path:
        return self.vm_dir / "virtiofs.pid"


class VMError(RuntimeError):
    pass


# ---------------------------------------------------------------------------
# Settings & VM Persistence
# ---------------------------------------------------------------------------

def load_settings() -> MockingbirdSettings:
    if SETTINGS_FILE.is_file():
        try:
            raw = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            return MockingbirdSettings(
                default_windows_vm_id=str(raw.get("default_windows_vm_id", "")),
                default_for_windows_files=bool(raw.get("default_for_windows_files", False)),
                auto_boot_vm_on_file_open=bool(raw.get("auto_boot_vm_on_file_open", True)),
                prefer_coherence_mode=bool(raw.get("prefer_coherence_mode", True)),
                hide_to_tray_note_shown=bool(raw.get("hide_to_tray_note_shown", False)),
                minimize_to_tray=bool(raw.get("minimize_to_tray", True)),
                show_windows_start_on_dock=bool(raw.get("show_windows_start_on_dock", True)),
                pin_windows_start_permanently=bool(raw.get("pin_windows_start_permanently", False)),
                auto_start_unseen_on_login=bool(raw.get("auto_start_unseen_on_login", False)),
            )
        except Exception:
            pass
    return MockingbirdSettings()


def save_settings(settings: MockingbirdSettings) -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(asdict(settings), indent=2) + "\n", encoding="utf-8")


def list_vms() -> list[VMProfile]:
    VMS_DIR.mkdir(parents=True, exist_ok=True)
    valid_keys = {f.name for f in fields(VMProfile)}
    vms: list[VMProfile] = []
    for entry in sorted(VMS_DIR.iterdir()):
        meta = entry / "vm.json"
        if entry.is_dir() and meta.is_file():
            try:
                data = json.loads(meta.read_text(encoding="utf-8"))
                filtered = {k: v for k, v in data.items() if k in valid_keys}
                vms.append(VMProfile(**filtered))
            except Exception:
                continue
    return vms


def save_vm(vm: VMProfile) -> None:
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    meta = vm.vm_dir / "vm.json"
    meta.write_text(json.dumps(asdict(vm), indent=2) + "\n", encoding="utf-8")
    os.chmod(meta, 0o600)


def find_vm(vm_id: str) -> Optional[VMProfile]:
    for vm in list_vms():
        if vm.id == vm_id:
            return vm
    return None


def get_windows_vms() -> list[VMProfile]:
    return [v for v in list_vms() if v.os_type == "windows"]


def get_default_windows_vm(settings: Optional[MockingbirdSettings] = None) -> Optional[VMProfile]:
    s = settings or load_settings()
    win_vms = get_windows_vms()
    if not win_vms:
        return None
    if s.default_windows_vm_id:
        for vm in win_vms:
            if vm.id == s.default_windows_vm_id:
                return vm
    return win_vms[0]


def _next_free_ports(existing: list[VMProfile]) -> tuple[int, int, int]:
    used_rdp = {v.rdp_port for v in existing}
    used_ssh = {v.ssh_port for v in existing}
    used_spice = {v.spice_port for v in existing}
    rdp = 13389
    while rdp in used_rdp:
        rdp += 1
    ssh = 12222
    while ssh in used_ssh:
        ssh += 1
    spice = 15900
    while spice in used_spice:
        spice += 1
    return rdp, ssh, spice


# ---------------------------------------------------------------------------
# Host Capabilities & OVMF / FreeRDP Detection
# ---------------------------------------------------------------------------

def find_ovmf_files(prefer_secboot: bool = False) -> tuple[Optional[Path], Optional[Path]]:
    secboot_pairs = [
        # Arch Linux / CachyOS / Goshawk OS (edk2-ovmf)
        (Path("/usr/share/edk2/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.ms.4m.fd")),
        (Path("/usr/share/edk2/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.ms.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.4m.fd")),
        # Fedora
        (Path("/usr/share/edk2/ovmf/OVMF_CODE.secboot.fd"), Path("/usr/share/edk2/ovmf/OVMF_VARS.secboot.fd")),
        # Debian / Ubuntu
        (Path("/usr/share/OVMF/OVMF_CODE_4M.ms.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.ms.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE_4M.secboot.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.ms.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE.secboot.fd"), Path("/usr/share/OVMF/OVMF_VARS.ms.fd")),
    ]
    standard_pairs = [
        (Path("/usr/share/edk2/x64/OVMF_CODE.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2/x64/OVMF_CODE.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE_4M.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE.fd"), Path("/usr/share/OVMF/OVMF_VARS.fd")),
    ]
    pairs = (secboot_pairs + standard_pairs) if prefer_secboot else (standard_pairs + secboot_pairs)
    for code, vars_f in pairs:
        if code.is_file() and vars_f.is_file():
            return code, vars_f
    return None, None


def find_freerdp_bin() -> Optional[str]:
    for name in ("xfreerdp3", "xfreerdp", "wlfreerdp"):
        found = shutil.which(name)
        if found:
            return found
    return None


def find_spice_viewer_bin() -> Optional[str]:
    for name in ("remote-viewer", "spicy"):
        found = shutil.which(name)
        if found:
            return found
    return None


_CAP_PROBE_CACHE: dict[str, bool] = {}


def find_virtiofsd_bin() -> Optional[str]:
    found = shutil.which("virtiofsd")
    if found:
        return found
    for cand in ("/usr/lib/virtiofsd", "/usr/libexec/virtiofsd", "/usr/lib/qemu/virtiofsd"):
        if os.path.isfile(cand) and os.access(cand, os.X_OK):
            return cand
    return None


def _supports_pipewire_audiodev() -> bool:
    if "pipewire" in _CAP_PROBE_CACHE:
        return _CAP_PROBE_CACHE["pipewire"]
    qemu_bin = shutil.which("qemu-system-x86_64")
    ok = False
    if qemu_bin:
        try:
            out = subprocess.check_output(
                [qemu_bin, "-audiodev", "help"],
                stderr=subprocess.STDOUT,
                text=True,
                timeout=3,
            )
            ok = "pipewire" in out.lower()
        except Exception:
            ok = False
    _CAP_PROBE_CACHE["pipewire"] = ok
    return ok


def _supports_io_uring() -> bool:
    if "io_uring" in _CAP_PROBE_CACHE:
        return _CAP_PROBE_CACHE["io_uring"]
    ok = False
    try:
        rel = os.uname().release.split(".", 2)
        major, minor = int(rel[0]), int(re.match(r"\d+", rel[1]).group(0))  # type: ignore[union-attr]
        if (major, minor) >= (5, 10):
            qemu_bin = shutil.which("qemu-system-x86_64")
            if qemu_bin:
                # Confirm QEMU binary links io_uring or advertises aio=io_uring
                out = subprocess.check_output(
                    [qemu_bin, "-h"],
                    stderr=subprocess.STDOUT,
                    text=True,
                    timeout=3,
                )
                ok = "io_uring" in out.lower() or Path("/usr/lib/liburing.so.2").exists() or Path("/usr/lib64/liburing.so.2").exists()
    except Exception:
        ok = False
    _CAP_PROBE_CACHE["io_uring"] = ok
    return ok


def _supports_virtio_gl() -> bool:
    return any(Path("/dev/dri").glob("renderD*")) if Path("/dev/dri").is_dir() else False


def check_host_capabilities() -> dict[str, dict]:
    kvm_ok = Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK)
    qemu_bin = shutil.which("qemu-system-x86_64")
    qemu_img = shutil.which("qemu-img")
    ovmf_code, _ = find_ovmf_files()
    swtpm_bin = shutil.which("swtpm")
    freerdp_bin = find_freerdp_bin()
    viewer_bin = find_spice_viewer_bin()
    passt_bin = shutil.which("passt")
    virtiofsd_bin = find_virtiofsd_bin()
    pw_audio = _supports_pipewire_audiodev()
    io_uring_ok = _supports_io_uring()
    iso_extractor, iso_writer = find_iso_builder_tools()

    return {
        "kvm": {
            "ok": kvm_ok,
            "label": "Hardware Acceleration (KVM)",
            "detail": "/dev/kvm ready" if kvm_ok else "Enable Intel VT-x / AMD-V in BIOS or add user to kvm group",
        },
        "qemu": {
            "ok": bool(qemu_bin and qemu_img),
            "label": "QEMU Virtualization Engine",
            "detail": qemu_bin or "Missing qemu-desktop / qemu-system-x86_64",
        },
        "ovmf": {
            "ok": bool(ovmf_code),
            "label": "UEFI Firmware (EDK2 OVMF)",
            "detail": str(ovmf_code) if ovmf_code else "Missing edk2-ovmf package",
        },
        "swtpm": {
            "ok": bool(swtpm_bin),
            "label": "TPM 2.0 Emulator (Windows 11)",
            "detail": swtpm_bin or "Missing swtpm package (needed for Windows 11)",
        },
        "freerdp": {
            "ok": bool(freerdp_bin),
            "label": "Coherence Engine (FreeRDP)",
            "detail": freerdp_bin or "Missing freerdp (xfreerdp3 / xfreerdp) for seamless Windows windows",
        },
        "viewer": {
            "ok": bool(viewer_bin),
            "label": "High-Speed SPICE Display",
            "detail": viewer_bin or "Optional: install virt-viewer for dynamic resize & clipboard",
        },
        "passt": {
            "ok": bool(passt_bin),
            "label": "High-Speed VM Network (passt)",
            "detail": passt_bin or "Recommended: install passt for 10x faster Windows internet (replaces slow QEMU slirp)",
        },
        "virtiofsd": {
            "ok": bool(virtiofsd_bin),
            "label": "Near-Native Shared Folders (virtiofsd)",
            "detail": virtiofsd_bin or "Optional: install virtiofsd for ultra-fast shared project folders (falls back to RDPDR)",
        },
        "pipewire_audio": {
            "ok": pw_audio,
            "label": "Native PipeWire VM Audio",
            "detail": "Direct PipeWire audiodev ready" if pw_audio else "Falling back to PulseAudio backend",
        },
        "io_uring": {
            "ok": io_uring_ok,
            "label": "High-Speed Storage I/O (io_uring)",
            "detail": "Kernel io_uring async disk I/O enabled" if io_uring_ok else "Using aio=threads fallback",
        },
        "iso_builder": {
            "ok": bool(iso_extractor and iso_writer),
            "label": "Stripped Windows ISO Builder (xorriso)",
            "detail": f"{iso_writer} + {iso_extractor}" if (iso_extractor and iso_writer) else "Missing xorriso (libisoburn) or 7z/udisksctl for building stripped Windows 11 ISOs",
        },
    }


def get_install_deps_command() -> list[str]:
    if shutil.which("pacman"):
        # Self-healing Arch/CachyOS installer: syncs databases first, and if a
        # stale keyring or corrupted cached package causes an invalid PGP
        # signature error (e.g. CachyOS <admin@cachyos.org> on libvirt),
        # refreshes archlinux/cachyos keyrings, clears broken cache entries,
        # and retries automatically under the same single pkexec prompt.
        script = (
            'set -e\n'
            'PKGS="qemu-desktop edk2-ovmf swtpm freerdp virt-viewer libisoburn 7zip"\n'
            'pacman -Sy --noconfirm\n'
            'if pacman -S --needed --noconfirm $PKGS; then\n'
            '  pacman -S --needed --noconfirm passt || true\n'
            '  exit 0\n'
            'fi\n'
            'echo "[Mockingbird] Initial install failed — refreshing keyrings and clearing corrupted cache..."\n'
            'command -v timedatectl >/dev/null 2>&1 && timedatectl set-ntp true >/dev/null 2>&1 || true\n'
            'rm -f /var/cache/pacman/pkg/*libvirt*.pkg.tar* '
            '/var/cache/pacman/pkg/*qemu*.pkg.tar* '
            '/var/cache/pacman/pkg/*virt-viewer*.pkg.tar* '
            '/var/cache/pacman/pkg/*freerdp*.pkg.tar* '
            '/var/cache/pacman/pkg/*swtpm*.pkg.tar* '
            '/var/cache/pacman/pkg/*ovmf*.pkg.tar*\n'
            'pacman-key --init >/dev/null 2>&1 || true\n'
            'pacman-key --populate archlinux >/dev/null 2>&1 || true\n'
            'if [ -f /usr/share/pacman/keyrings/cachyos.gpg ]; then\n'
            '  pacman-key --populate cachyos >/dev/null 2>&1 || true\n'
            'fi\n'
            'KEYRINGS="archlinux-keyring"\n'
            'pacman -Si cachyos-keyring >/dev/null 2>&1 && KEYRINGS="$KEYRINGS cachyos-keyring"\n'
            'pacman -Sy --needed --noconfirm $KEYRINGS || true\n'
            'pacman-key --populate archlinux >/dev/null 2>&1 || true\n'
            '[ -f /usr/share/pacman/keyrings/cachyos.gpg ] && pacman-key --populate cachyos >/dev/null 2>&1 || true\n'
            'pacman -S --needed --noconfirm $PKGS\n'
            'pacman -S --needed --noconfirm passt || true\n'
        )
        return ["pkexec", "bash", "-c", script]
    if shutil.which("dnf"):
        return [
            "pkexec",
            "dnf",
            "install",
            "-y",
            "qemu-kvm",
            "edk2-ovmf",
            "swtpm",
            "freerdp",
            "virt-viewer",
            "xorriso",
            "p7zip",
            "passt",
        ]
    if shutil.which("apt-get"):
        return [
            "pkexec",
            "bash",
            "-c",
            "apt-get update && apt-get install -y qemu-system-x86 qemu-utils ovmf swtpm freerdp3-x11 virt-viewer xorriso 7zip && (apt-get install -y passt || true)",
        ]
    return []


# ---------------------------------------------------------------------------
# VM Creation & Lifecycle
# ---------------------------------------------------------------------------

def create_vm(
    name: str,
    preset: str,
    iso_path: str,
    disk_gb: int,
    ram_mb: int,
    cpus: int,
    uefi: bool,
    tpm2: bool,
    coherence_enabled: bool,
    rdp_user: str = "Windows",
    rdp_password: str = "",
    shared_folder: str = "",
) -> VMProfile:
    qemu_img = shutil.which("qemu-img")
    if not qemu_img:
        raise VMError("qemu-img is not installed. Click 'Install Virtualization Stack' in Host & Settings first.")

    preset_info = OS_PRESETS.get(preset, OS_PRESETS["linux_other"])
    os_type = preset_info["os_type"]
    existing = list_vms()
    rdp_port, ssh_port, spice_port = _next_free_ports(existing)

    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "vm"
    vm_id = f"{slug}-{uuid.uuid4().hex[:6]}"
    vm = VMProfile(
        id=vm_id,
        name=name.strip() or preset_info["label"],
        preset=preset,
        os_type=os_type,
        iso_path=iso_path.strip(),
        disk_gb=max(10, int(disk_gb)),
        ram_mb=max(1024, int(ram_mb)),
        cpus=max(1, int(cpus)),
        uefi=bool(uefi),
        tpm2=bool(tpm2),
        coherence_enabled=bool(coherence_enabled and os_type == "windows"),
        rdp_port=rdp_port,
        ssh_port=ssh_port,
        spice_port=spice_port,
        rdp_user=rdp_user.strip() or "Windows",
        rdp_password=rdp_password,
        shared_folder=shared_folder.strip() or str(Path.home()),
        created_at=time.strftime("%Y-%m-%d %H:%M"),
    )
    vm.vm_dir.mkdir(parents=True, exist_ok=True)

    # Create thin-provisioned qcow2 disk image
    res = subprocess.run(
        [qemu_img, "create", "-f", "qcow2", str(vm.disk_path), f"{vm.disk_gb}G"],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        shutil.rmtree(vm.vm_dir, ignore_errors=True)
        raise VMError(f"Failed to create virtual disk: {res.stderr.strip() or res.stdout.strip()}")

    # Copy per-VM UEFI NVRAM
    if vm.uefi:
        _, ovmf_vars = find_ovmf_files()
        if ovmf_vars and ovmf_vars.is_file():
            shutil.copyfile(ovmf_vars, vm.ovmf_vars_path)

    save_vm(vm)

    # If this is the first Windows VM, record it as the default Windows VM
    if vm.os_type == "windows":
        settings = load_settings()
        if not settings.default_windows_vm_id:
            settings.default_windows_vm_id = vm.id
            save_settings(settings)

    return vm


def delete_vm(vm: VMProfile) -> None:
    if is_vm_running(vm):
        force_stop_vm(vm)
        time.sleep(0.6)
    shutil.rmtree(vm.vm_dir, ignore_errors=True)

    # If no Windows VMs remain, restore default Linux .exe handler automatically
    if not get_windows_vms():
        settings = load_settings()
        settings.default_windows_vm_id = ""
        if settings.default_for_windows_files:
            settings.default_for_windows_files = False
            set_default_windows_file_handler(False)
        save_settings(settings)


def _read_pid(pid_file: Path) -> Optional[int]:
    if not pid_file.is_file():
        return None
    try:
        pid = int(pid_file.read_text(encoding="utf-8").strip())
        os.kill(pid, 0)
        return pid
    except Exception:
        return None


def is_vm_running(vm: VMProfile) -> bool:
    return _read_pid(vm.pid_file) is not None


_RDP_X224_CR = bytes([
    0x03, 0x00, 0x00, 0x13,  # TPKT v3, length 19
    0x0E, 0xE0,              # X.224 Connection Request (CR)
    0x00, 0x00, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x08, 0x00,  # RDP_NEG_REQ (len 8)
    0x03, 0x00, 0x00, 0x00,  # PROTOCOL_SSL | PROTOCOL_HYBRID
])


def probe_rdp_x224(vm: VMProfile, timeout: float = 0.8) -> tuple[bool, str]:
    """Send a real RDP X.224 Connection Request to verify Windows TermService responds (avoids QEMU SLIRP false positives)."""
    try:
        with socket.create_connection(("127.0.0.1", vm.rdp_port), timeout=timeout) as sock:
            sock.settimeout(timeout)
            sock.sendall(_RDP_X224_CR)
            resp = sock.recv(64)
            if not resp:
                return False, "eof (guest port 3389 closed/booting)"
            if len(resp) >= 6 and resp[0] == 0x03 and resp[1] == 0x00 and resp[5] == 0xD0:
                if len(resp) >= 19 and resp[11] == 0x02:
                    proto = int.from_bytes(resp[15:19], "little")
                    return True, f"ok (proto=0x{proto:x})"
                if len(resp) >= 19 and resp[11] == 0x03:
                    code = int.from_bytes(resp[15:19], "little")
                    return True, f"ok (neg_fail=0x{code:x})"
                return True, "ok"
            return False, f"unexpected reply ({resp[:8].hex()})"
    except socket.timeout:
        return False, "timeout (guest port 3389 not answering)"
    except OSError as exc:
        return False, f"error ({exc})"


def is_rdp_port_open(vm: VMProfile, timeout: float = 0.8) -> bool:
    if is_coherence_host_alive(vm):
        return True
    ok, _ = probe_rdp_x224(vm, timeout=timeout)
    return ok


def _start_swtpm(vm: VMProfile) -> None:
    swtpm_bin = shutil.which("swtpm")
    if not swtpm_bin:
        return
    if _read_pid(vm.tpm_pid_file) is not None:
        return
    vm.tpm_dir.mkdir(parents=True, exist_ok=True)
    if vm.tpm_socket.exists():
        try:
            vm.tpm_socket.unlink()
        except OSError:
            pass
    subprocess.Popen(
        [
            swtpm_bin,
            "socket",
            "--tpmstate",
            f"dir={vm.tpm_dir}",
            "--ctrl",
            f"type=unixio,path={vm.tpm_socket}",
            "--tpm2",
            "--pid",
            f"file={vm.tpm_pid_file}",
            "--daemon",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(25):
        if vm.tpm_socket.exists():
            break
        time.sleep(0.1)


def _stop_swtpm(vm: VMProfile) -> None:
    pid = _read_pid(vm.tpm_pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass


def _stop_passt(vm: VMProfile) -> None:
    pid = _read_pid(vm.passt_pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass
    for p in (vm.passt_socket, vm.passt_pid_file):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass


def _stop_virtiofsd(vm: VMProfile) -> None:
    pid = _read_pid(vm.virtiofs_pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass
    for p in (vm.virtiofs_socket, vm.virtiofs_pid_file):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass


def _start_virtiofsd(vm: VMProfile) -> bool:
    """Start virtiofsd for near-native shared folder I/O when installed & enabled."""
    vfs_bin = find_virtiofsd_bin()
    if not vfs_bin or not getattr(vm, "use_virtiofs", True):
        return False
    shared = Path(vm.shared_folder) if vm.shared_folder else Path.home()
    if not shared.is_dir():
        return False

    _stop_virtiofsd(vm)
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    log_path = vm.vm_dir / "virtiofsd.log"
    cmd = [
        vfs_bin,
        f"--socket-path={vm.virtiofs_socket}",
        f"--shared-dir={shared}",
        "--cache=auto",
        "--sandbox=none",
    ]
    try:
        with open(log_path, "wb") as lf:
            proc = subprocess.Popen(
                cmd,
                stdout=lf,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            vm.virtiofs_pid_file.write_text(str(proc.pid), encoding="utf-8")
    except OSError:
        return False

    for _ in range(25):
        if vm.virtiofs_socket.exists():
            return True
        if proc.poll() is not None and not vm.virtiofs_socket.exists():
            break
        time.sleep(0.08)
    if vm.virtiofs_socket.exists():
        return True
    _stop_virtiofsd(vm)
    return False


def maybe_auto_promote_virtio(vm: VMProfile) -> bool:
    """Safely promote Windows VM boot disk to VirtIO-SCSI once vioscsi driver binding is verified."""
    if vm.os_type != "windows" or vm.use_virtio:
        return False
    marker = vm.vm_dir / ".virtio_verified"
    if marker.is_file():
        vm.use_virtio = True
        save_vm(vm)
        return True
    return False


def _start_passt(vm: VMProfile) -> bool:
    """Start a high-speed user-mode passt daemon for this VM if passt is installed."""
    passt_bin = shutil.which("passt")
    if not passt_bin:
        return False
    _stop_passt(vm)
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    log_path = vm.vm_dir / "passt.log"
    cmd = [
        passt_bin,
        "--one-off",
        "-4",
        "--socket",
        str(vm.passt_socket),
        "--pid",
        str(vm.passt_pid_file),
        "--tcp-ports",
        f"127.0.0.1/{vm.rdp_port}:3389,127.0.0.1/{vm.ssh_port}:22",
        "--udp-ports",
        "none",
    ]
    try:
        with open(log_path, "wb") as lf:
            proc = subprocess.Popen(
                cmd,
                stdout=lf,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
    except OSError:
        return False
    for _ in range(25):
        if vm.passt_socket.exists():
            return True
        if proc.poll() is not None and not vm.passt_socket.exists():
            break
        time.sleep(0.1)
    if vm.passt_socket.exists():
        return True
    _stop_passt(vm)
    return False


def start_vm(
    vm: VMProfile,
    headless: bool = False,
    attach_iso: bool = True,
    force_desktop: bool = False,
) -> None:
    if is_vm_running(vm):
        return

    # In Coherence-Only (Unseen App Engine) mode, always run completely headless with no desktop window
    # unless Maintenance Desktop was explicitly requested or the disk is brand new (<100 MB, OS install).
    if (
        vm.os_type == "windows"
        and getattr(vm, "coherence_only", False)
        and not force_desktop
        and vm.disk_path.is_file()
        and vm.disk_path.stat().st_size >= 100 * 1024 * 1024
    ):
        headless = True
        attach_iso = False

    qemu_bin = shutil.which("qemu-system-x86_64")
    if not qemu_bin:
        raise VMError("qemu-system-x86_64 not found. Install the virtualization stack in Host & Settings.")

    if not vm.disk_path.is_file():
        raise VMError(f"Virtual disk missing: {vm.disk_path}")

    for sock in (vm.qmp_socket, vm.spice_socket):
        if sock.exists():
            try:
                sock.unlink()
            except OSError:
                pass

    kvm_ok = Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK)
    ovmf_code: Optional[Path] = None
    ovmf_vars: Optional[Path] = None
    using_secboot = False
    if vm.uefi:
        ovmf_code, ovmf_vars = find_ovmf_files(prefer_secboot=(vm.os_type == "windows"))
        if ovmf_code:
            fname = ovmf_code.name.lower()
            using_secboot = "secboot" in fname or ".ms." in fname or "_ms." in fname

    machine_arg = f"type=q35,{'smm=on,' if using_secboot else ''}accel={'kvm' if kvm_ok else 'tcg'}"

    if kvm_ok and vm.os_type == "windows":
        cpu_arg = (
            "host,host-cache-info=on,hv_relaxed,hv_vapic,hv_spinlocks=0x1fff,hv_time,"
            "hv_vpindex,hv_runtime,hv_synic,hv_stimer,hv_stimer_direct,hv_reset,"
            "hv_frequencies,hv_tlbflush,hv_ipi,hv_reenlightenment,"
            "hv_vendor_id=GoshawkVM"
        )
    else:
        cpu_arg = "host" if kvm_ok else "max"

    maybe_auto_promote_virtio(vm)
    use_virtio_devices = (vm.os_type != "windows") or bool(vm.use_virtio)
    net_pref = str(getattr(vm, "net_model", "auto") or "auto").lower()
    if net_pref == "virtio":
        use_virtio_nic = True
    elif net_pref == "e1000e":
        use_virtio_nic = False
    else:
        use_virtio_nic = use_virtio_devices

    using_passt = _start_passt(vm)
    if using_passt:
        netdev_arg = f"stream,id=net0,server=off,addr.type=unix,addr.path={vm.passt_socket}"
    else:
        netdev_arg = (
            f"user,id=net0,ipv6=off,net=10.0.2.0/24,dhcpstart=10.0.2.15,"
            f"hostfwd=tcp:127.0.0.1:{vm.rdp_port}-:3389,hostfwd=tcp:127.0.0.1:{vm.ssh_port}-:22"
        )

    if use_virtio_nic:
        if using_passt:
            nic_arg = "virtio-net-pci,netdev=net0,romfile="
        else:
            # Disable guest checksum/GSO/TSO offloads when paired with legacy SLIRP to prevent packet drops/stalls
            nic_arg = (
                "virtio-net-pci,netdev=net0,romfile=,"
                "csum=off,gso=off,guest_tso4=off,guest_tso6=off,guest_ecn=off,guest_ufo=off"
            )
    else:
        nic_arg = "e1000e,netdev=net0,romfile="

    # High-speed async storage I/O: io_uring on Goshawk/CachyOS kernel with threads fallback
    io_pref = str(getattr(vm, "disk_io_mode", "auto") or "auto").lower()
    aio_mode = "io_uring" if (io_pref == "io_uring" or (io_pref == "auto" and _supports_io_uring())) else "threads"
    disk_opts = f"cache=writeback,aio={aio_mode},discard=unmap,detect-zeroes=unmap,l2-cache-size=16M"

    # Native PipeWire audio on Goshawk OS with PulseAudio fallback
    audio_pref = str(getattr(vm, "audio_backend", "auto") or "auto").lower()
    audio_driver = "pipewire" if (audio_pref == "pipewire" or (audio_pref == "auto" and _supports_pipewire_audiodev())) else "pa"

    # Optional near-native shared folder transport via virtiofsd (gracefully keeps RDPDR fallback)
    using_virtiofs = _start_virtiofsd(vm)

    cmd: list[str] = [
        qemu_bin,
        "-name",
        f"Mockingbird - {vm.name}",
        "-machine",
        machine_arg,
        "-cpu",
        cpu_arg,
        "-smp",
        f"cpus={vm.cpus},cores={vm.cpus},threads=1",
        "-m",
        f"{vm.ram_mb}M",
        "-pidfile",
        str(vm.pid_file),
        "-qmp",
        f"unix:{vm.qmp_socket},server=on,wait=off",
        "-device",
        "qemu-xhci,id=xhci",
        "-device",
        "usb-tablet",
        "-device",
        "virtio-rng-pci",
        "-device",
        "virtio-balloon-pci",
        "-audiodev",
        f"{audio_driver},id=snd0",
        "-device",
        "ich9-intel-hda",
        "-device",
        "hda-duplex,audiodev=snd0",
        "-netdev",
        netdev_arg,
        "-device",
        nic_arg,
    ]

    if using_virtiofs:
        cmd.extend(
            [
                "-object",
                f"memory-backend-memfd,id=mem,size={vm.ram_mb}M,share=on",
                "-numa",
                "node,memdev=mem",
                "-chardev",
                f"socket,id=charfs0,path={vm.virtiofs_socket}",
                "-device",
                "vhost-user-fs-pci,queue-size=1024,chardev=charfs0,tag=LinuxHome",
            ]
        )

    if vm.os_type == "windows":
        cmd.extend(
            [
                "-rtc",
                "base=localtime,clock=host,driftfix=slew",
                "-global",
                "kvm-pit.lost_tick_policy=discard",
            ]
        )

    if use_virtio_devices:
        cmd.extend(
            [
                "-object",
                "iothread,id=io0",
                "-device",
                "virtio-scsi-pci,id=scsi0,iothread=io0",
                "-drive",
                f"file={vm.disk_path},format=qcow2,if=none,id=hd0,{disk_opts}",
                "-device",
                "scsi-hd,drive=hd0,bus=scsi0.0",
            ]
        )
    else:
        if vm.os_type == "windows":
            # Always attach an idle virtio-scsi-pci HBA alongside the SATA/IDE boot disk so Windows
            # Plug & Play binds vioscsi.sys as BOOT_START (Start=0) before we safely switch the boot disk.
            cmd.extend(
                [
                    "-object",
                    "iothread,id=io0",
                    "-device",
                    "virtio-scsi-pci,id=scsi0,iothread=io0",
                ]
            )
        cmd.extend(
            [
                "-drive",
                f"file={vm.disk_path},format=qcow2,if=ide,index=0,media=disk,{disk_opts}",
            ]
        )

    # UEFI OVMF firmware (with Secure Boot + SMM for Windows 11 when available)
    if vm.uefi and ovmf_code:
        need_vars_copy = (
            ovmf_vars is not None
            and ovmf_vars.is_file()
            and (
                not vm.ovmf_vars_path.is_file()
                or vm.ovmf_vars_path.stat().st_size != ovmf_vars.stat().st_size
            )
        )
        if need_vars_copy and ovmf_vars is not None:
            shutil.copyfile(ovmf_vars, vm.ovmf_vars_path)
        if using_secboot:
            cmd.extend(["-global", "driver=cfi.pflash01,property=secure,value=on"])
        cmd.extend(
            [
                "-drive",
                f"if=pflash,format=raw,readonly=on,file={ovmf_code}",
                "-drive",
                f"if=pflash,format=raw,file={vm.ovmf_vars_path}",
            ]
        )

    # TPM 2.0 for Windows 11
    if vm.tpm2:
        _start_swtpm(vm)
        if vm.tpm_socket.exists():
            cmd.extend(
                [
                    "-chardev",
                    f"socket,id=chrtpm,path={vm.tpm_socket}",
                    "-tpmdev",
                    "emulator,id=tpm0,chardev=chrtpm",
                    "-device",
                    "tpm-tis,tpmdev=tpm0",
                ]
            )

    # Attach installer ISO if configured & present
    if attach_iso and vm.iso_path and Path(vm.iso_path).is_file():
        cmd.extend(["-cdrom", vm.iso_path])

    # Display: selectable graphics profile (qxl | virtio-gpu | virtio-gl | auto)
    gfx_pref = str(getattr(vm, "graphics_mode", "auto") or "auto").lower()
    use_spice_gl = False
    qxl_res = _parse_custom_resolution(getattr(vm, "display_resolution", "auto"))
    gfx_w = max(1280, min(3840, qxl_res[0])) if qxl_res is not None else 1920
    gfx_h = max(720, min(2160, qxl_res[1])) if qxl_res is not None else 1080

    if gfx_pref == "virtio-gl" and _supports_virtio_gl():
        cmd.extend(["-vga", "none", "-device", f"virtio-vga-gl,xres={gfx_w},yres={gfx_h}"])
        use_spice_gl = True
    elif gfx_pref == "virtio-gpu" or (gfx_pref == "auto" and vm.os_type != "windows"):
        cmd.extend(["-vga", "none", "-device", f"virtio-vga,edid=on,xres={gfx_w},yres={gfx_h}"])
    elif vm.os_type == "windows":
        cmd.extend(
            [
                "-vga",
                "none",
                "-device",
                f"qxl-vga,ram_size=134217728,vram_size=134217728,vgamem_mb=64,xres={gfx_w},yres={gfx_h}",
            ]
        )
    else:
        cmd.extend(["-vga", "virtio"])

    spice_arg = f"unix=on,addr={vm.spice_socket},disable-ticketing=on"
    if use_spice_gl:
        spice_arg += ",gl=on"
    cmd.extend(
        [
            "-spice",
            spice_arg,
            "-device",
            "virtio-serial-pci",
            "-chardev",
            "spicevmc,id=vdagent,name=vdagent",
            "-device",
            "virtserialport,chardev=vdagent,name=com.redhat.spice.0",
        ]
    )

    if headless:
        cmd.extend(["-display", "egl-headless" if use_spice_gl else "none"])
    else:
        # Use SPICE viewer if installed, otherwise QEMU native GTK window
        if find_spice_viewer_bin():
            cmd.extend(["-display", "egl-headless" if use_spice_gl else "none"])
        else:
            cmd.extend(["-display", f"gtk,gl={'on' if use_spice_gl else 'off'},show-cursor=on"])

    log_file = vm.vm_dir / "qemu.log"
    with open(log_file, "ab") as lf:
        subprocess.Popen(
            cmd,
            stdout=lf,
            stderr=lf,
            start_new_session=True,
        )

    # Wait briefly to confirm QEMU stayed up
    for _ in range(25):
        if is_vm_running(vm):
            break
        time.sleep(0.12)

    if not is_vm_running(vm):
        if using_passt:
            _stop_passt(vm)
        if using_virtiofs:
            _stop_virtiofsd(vm)
        err_tail = ""
        try:
            err_tail = log_file.read_text(encoding="utf-8", errors="ignore")[-400:].strip()
        except Exception:
            pass
        raise VMError(f"VM '{vm.name}' exited immediately.\n{err_tail}")

    if not headless and find_spice_viewer_bin():
        open_desktop_window(vm)

    # Fresh Windows ISOs display "Press any key to boot from CD or DVD..." for only ~4s
    # before OVMF times out to an empty disk. Auto-send Space via QMP on fresh disks (<100 MB)
    # so Windows Setup boots automatically without requiring frantic clicking in the viewer.
    if (
        attach_iso
        and vm.os_type == "windows"
        and vm.iso_path
        and Path(vm.iso_path).is_file()
        and vm.disk_path.is_file()
        and vm.disk_path.stat().st_size < 100 * 1024 * 1024
    ):
        threading.Thread(
            target=_auto_press_windows_iso_key,
            args=(vm,),
            daemon=True,
        ).start()


def _auto_press_windows_iso_key(vm: VMProfile) -> None:
    """Send Space keystrokes via QMP during early UEFI boot to catch Windows ISO prompt."""
    deadline = time.time() + 10.0
    while time.time() < deadline and not vm.qmp_socket.exists():
        time.sleep(0.15)
    if not vm.qmp_socket.exists():
        return
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(2.0)
            s.connect(str(vm.qmp_socket))
            s.recv(4096)
            s.sendall(b'{"execute":"qmp_capabilities"}\n')
            s.recv(4096)
            for delay in (1.2, 0.8, 0.8, 0.8, 0.9, 1.0):
                time.sleep(delay)
                if not is_vm_running(vm):
                    break
                s.sendall(
                    b'{"execute":"send-key","arguments":{"keys":[{"type":"qcode","data":"spc"}]}}\n'
                )
                try:
                    s.recv(4096)
                except socket.timeout:
                    pass
    except Exception:
        pass


def _qmp_execute(
    vm: VMProfile,
    command: str,
    arguments: Optional[dict] = None,
    timeout: float = 2.5,
) -> Optional[dict]:
    """Execute a single QMP command against the VM's Unix QMP socket and return its response."""
    if not vm.qmp_socket.exists():
        return None
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(timeout)
            s.connect(str(vm.qmp_socket))
            reader = s.makefile("r", encoding="utf-8", errors="ignore")
            reader.readline()  # QMP greeting
            s.sendall(b'{"execute":"qmp_capabilities"}\n')
            reader.readline()  # capabilities ack
            payload: dict = {"execute": command}
            if arguments is not None:
                payload["arguments"] = arguments
            s.sendall((json.dumps(payload) + "\n").encode("utf-8"))
            deadline = time.monotonic() + timeout
            while time.monotonic() < deadline:
                line = reader.readline()
                if not line:
                    break
                try:
                    msg = json.loads(line)
                except Exception:
                    continue
                if isinstance(msg, dict) and ("return" in msg or "error" in msg):
                    return msg
    except Exception:
        return None
    return None


def is_vm_paused(vm: VMProfile) -> bool:
    """Return True if the VM is running in QEMU but currently paused (CPU halted, 0% CPU)."""
    if not is_vm_running(vm):
        return False
    resp = _qmp_execute(vm, "query-status", timeout=0.6)
    if not resp or "return" not in resp:
        return False
    ret = resp["return"]
    if isinstance(ret, dict):
        if ret.get("running") is False:
            return True
        return str(ret.get("status", "")).lower() in ("paused", "suspended")
    return False


def pause_vm(vm: VMProfile) -> bool:
    """Freeze the running VM instantly via QMP (0% host CPU while keeping RAM state intact)."""
    if not is_vm_running(vm):
        return False
    resp = _qmp_execute(vm, "stop", timeout=2.5)
    return bool(resp and "return" in resp)


def resume_vm(vm: VMProfile) -> bool:
    """Resume a paused VM instantly via QMP."""
    if not is_vm_running(vm):
        return False
    resp = _qmp_execute(vm, "cont", timeout=2.5)
    return bool(resp and "return" in resp)


def disconnect_vm_display_clients(
    vm: VMProfile,
    *,
    spice: bool = True,
    rdp: bool = False,
    rdp_full_only: bool = False,
) -> int:
    """Gracefully close local SPICE / FreeRDP client windows attached to this VM.

    Closing a FreeRDP client disconnects (does NOT sign out) the Windows session so
    switching between Full Desktop and Coherence Mode hands over the exact same
    Windows user session without triggering 'Another user is already logged in'.
    """
    if rdp:
        # Signal any active Windows Coherence Session Host to exit cleanly
        _signal_coherence_host_stop(vm)

    spice_marker = f"spice+unix://{vm.spice_socket}"
    rdp_marker = f"/v:127.0.0.1:{vm.rdp_port}"
    my_pid = os.getpid()
    matched_pids: list[int] = []

    try:
        for entry in os.listdir("/proc"):
            if not entry.isdigit():
                continue
            pid = int(entry)
            if pid == my_pid:
                continue
            try:
                raw = Path(f"/proc/{pid}/cmdline").read_bytes()
            except OSError:
                continue
            if not raw:
                continue
            argv = [part.decode("utf-8", errors="ignore") for part in raw.split(b"\x00") if part]
            if not argv:
                continue
            exe = Path(argv[0]).name.lower()
            joined = " ".join(argv)

            if spice and ("remote-viewer" in exe or "spicy" in exe) and spice_marker in joined:
                matched_pids.append(pid)
                continue

            if (rdp or rdp_full_only) and "freerdp" in exe and rdp_marker in joined:
                is_remote_app = any(arg.startswith("/app:") for arg in argv)
                if rdp or (rdp_full_only and not is_remote_app):
                    matched_pids.append(pid)
    except OSError:
        pass

    for pid in matched_pids:
        try:
            os.kill(pid, 15)
        except OSError:
            pass

    if matched_pids:
        deadline = time.monotonic() + 0.85
        while time.monotonic() < deadline:
            alive = False
            for pid in matched_pids:
                if Path(f"/proc/{pid}").exists():
                    alive = True
                    break
            if not alive:
                break
            time.sleep(0.08)
        # Brief pause so Windows Terminal Services marks the RDP session disconnected cleanly
        time.sleep(0.25)

    return len(matched_pids)


def _is_freerdp_nla_retry(lower_log: str) -> bool:
    return (
        "hybrid_required" in lower_log
        or "credssp" in lower_log
        or "security_nego" in lower_log
        or "nla" in lower_log
    )


def _is_freerdp_flag_retry(lower_log: str) -> bool:
    return (
        "invalid option" in lower_log
        or "unknown option" in lower_log
        or "command line" in lower_log
        or "failed to parse" in lower_log
        or "error parsing" in lower_log
        or "freerdp_client_settings_parse" in lower_log
    )


def _launch_freerdp_full_desktop(vm: VMProfile, freerdp: str, fullscreen: bool = True) -> None:
    log_path = vm.vm_dir / "desktop_rdp.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    extra = [f"/t:Mockingbird — {vm.name}"]

    attempts = [
        (True, True),
        (False, True),
        (True, False),
        (False, False),
    ]
    last_err = ""
    for idx, (force_tls, enhanced) in enumerate(attempts):
        cmd = (
            _base_freerdp_cmd(
                vm,
                freerdp,
                remote_app=False,
                force_tls=force_tls,
                enhanced=enhanced,
                fullscreen=fullscreen,
            )
            + extra
        )
        log_handle = open(log_path, "wb")
        try:
            log_handle.write((f"# Mockingbird FreeRDP Full Desktop: {_format_redacted_cmd(cmd)}\n").encode("utf-8"))
            log_handle.flush()
            proc = subprocess.Popen(
                cmd,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        rc = None
        for _ in range(15):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.2)

        if rc is None or rc == 0:
            return

        log_text = ""
        try:
            log_text = log_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            pass
        lower = log_text.lower()
        last_err = _format_freerdp_error(log_text, rc)

        if enhanced and _is_freerdp_flag_retry(lower):
            continue
        if force_tls and _is_freerdp_nla_retry(lower):
            continue
        if enhanced and idx < 2:
            continue
        raise VMError(last_err)
    if last_err:
        raise VMError(last_err)


def open_desktop_window(
    vm: VMProfile,
    fullscreen: Optional[bool] = None,
    force_spice: bool = False,
) -> None:
    use_fullscreen = bool(getattr(vm, "fullscreen_desktop", True)) if fullscreen is None else bool(fullscreen)

    if not is_vm_running(vm):
        start_vm(vm, headless=False, force_desktop=True)
        return

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.3)

    # For Coherence-ready Windows VMs, prefer FreeRDP Full Desktop so switching between
    # Full Screen / Full Desktop and Coherence Mode reuses the exact same RDP session
    # with zero 'Another user is already logged in' warning and zero Lock Screen.
    freerdp = find_freerdp_bin()
    if (
        not force_spice
        and vm.os_type == "windows"
        and vm.coherence_enabled
        and freerdp
        and is_rdp_port_open(vm, timeout=0.35)
    ):
        disconnect_vm_display_clients(vm, spice=True, rdp=True)
        _launch_freerdp_full_desktop(vm, freerdp, fullscreen=use_fullscreen)
        return

    viewer = find_spice_viewer_bin()
    if viewer and vm.spice_socket.exists():
        if Path(viewer).name == "remote-viewer":
            args = [viewer, "--title", f"Mockingbird — {vm.name}"]
            if use_fullscreen:
                args.append("--full-screen")
            args.append(f"spice+unix://{vm.spice_socket}")
            subprocess.Popen(
                args,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            return
        if Path(viewer).name == "spicy":
            subprocess.Popen(
                [viewer, f"--uri=spice+unix://{vm.spice_socket}"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            return

    # Fallback: open full-desktop RDP window for Windows VMs if FreeRDP is installed
    if vm.os_type == "windows" and freerdp and is_rdp_port_open(vm):
        disconnect_vm_display_clients(vm, spice=True, rdp=True)
        _launch_freerdp_full_desktop(vm, freerdp, fullscreen=use_fullscreen)


def send_acpi_shutdown(vm: VMProfile) -> bool:
    resp = _qmp_execute(vm, "system_powerdown", timeout=3.0)
    return bool(resp and "return" in resp)


def shutdown_vm(vm: VMProfile) -> bool:
    """Gracefully shut down a running VM.

    Windows 10/11 ignores virtual ACPI power buttons at the Lock Screen or while an RDP /
    Coherence session is active, so for Windows VMs with RDP reachable we also trigger a
    real guest OS shutdown (`shutdown.exe /s /t 0 /f`) via the active Coherence Session Host
    or a one-shot Coherence RemoteApp command.
    """
    if not is_vm_running(vm):
        return True

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.3)

    # Fast path: if a Coherence Session Host is already connected, tell it to shut down Windows immediately
    if vm.os_type == "windows" and is_coherence_host_alive(vm):
        if _send_coherence_command(vm, {"type": "shutdown"}, wait_ack_sec=2.0):
            return True

    acpi_ok = send_acpi_shutdown(vm)

    if vm.os_type == "windows" and is_rdp_port_open(vm, timeout=0.35):
        freerdp = find_freerdp_bin()
        if freerdp:
            # Give ACPI 1.5s first in case an unlocked console handles it immediately
            for _ in range(5):
                if not is_vm_running(vm):
                    return True
                time.sleep(0.3)
            try:
                disconnect_vm_display_clients(vm, spice=True, rdp=True)
                _spawn_freerdp_remoteapp(
                    vm,
                    freerdp,
                    program="C:\\Windows\\System32\\conhost.exe",
                    args="--headless shutdown.exe /s /t 0 /f",
                    title="Shutting Down Windows",
                )
                return True
            except Exception:
                pass

    return acpi_ok


def force_stop_vm(vm: VMProfile) -> None:
    disconnect_vm_display_clients(vm, spice=True, rdp=True)
    pid = _read_pid(vm.pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
            time.sleep(0.5)
            os.kill(pid, 9)
        except OSError:
            pass
    _stop_swtpm(vm)
    _stop_passt(vm)
    _stop_virtiofsd(vm)


# ---------------------------------------------------------------------------
# Windows Coherence (FreeRDP RemoteApp) & Linux-to-Windows Path Translation
# ---------------------------------------------------------------------------

_SCOPED_SHARES: dict[str, Path] = {}


def _set_scoped_share(vm: VMProfile, directory: Path) -> Optional[Path]:
    """Register a narrow non-$HOME parent directory for Coherence RemoteApp (never exposes '/')."""
    try:
        resolved = directory.expanduser().resolve()
        if not resolved.is_dir() or resolved == Path("/"):
            return None
        _SCOPED_SHARES[vm.id] = resolved
        try:
            (vm.vm_dir / "scoped_share.txt").write_text(str(resolved), encoding="utf-8")
        except OSError:
            pass
        return resolved
    except OSError:
        return None


def _get_scoped_share(vm: VMProfile) -> Optional[Path]:
    p = _SCOPED_SHARES.get(vm.id)
    if p is None:
        txt = vm.vm_dir / "scoped_share.txt"
        if txt.is_file():
            try:
                cand = Path(txt.read_text(encoding="utf-8").strip()).resolve()
                if cand.is_dir() and cand != Path("/"):
                    p = cand
                    _SCOPED_SHARES[vm.id] = p
            except OSError:
                return None
    if p is not None and p.is_dir() and p != Path("/"):
        return p
    return None


def linux_path_to_tsclient(path: Path, vm: Optional[VMProfile] = None) -> str:
    """Translate a Linux file path into a FreeRDP redirected drive path visible inside Windows."""
    resolved = path.expanduser().resolve()
    home = Path.home().resolve()
    try:
        rel = resolved.relative_to(home)
        win_rel = str(rel).replace("/", "\\")
        return f"\\\\tsclient\\LinuxHome\\{win_rel}"
    except ValueError:
        if vm is not None:
            parent = resolved if resolved.is_dir() else resolved.parent
            scoped = _set_scoped_share(vm, parent)
            if scoped is not None:
                if resolved == scoped:
                    return "\\\\tsclient\\ScopedFile"
                rel = resolved.relative_to(scoped)
                return f"\\\\tsclient\\ScopedFile\\{str(rel).replace('/', chr(92))}"
        # Fallback for callers without a VM context (still refuses exposing '/')
        return f"\\\\tsclient\\ScopedFile\\{resolved.name}"


_COHERENCE_LOCK = threading.Lock()


_ANSI_RE = re.compile(r"\x1b\[[0-9;]*[a-zA-Z]")


def _format_redacted_cmd(cmd: list[str]) -> str:
    redacted = ["/p:***" if arg.startswith("/p:") else arg for arg in cmd]
    return " ".join(redacted)


def _detect_host_display_metrics() -> tuple[int, int, float]:
    """Detect effective (width, height, scale) for X11/XWayland FreeRDP on KDE Plasma 6 or X11.

    On KDE Plasma 6 Wayland, XWayland may run in either:
      - 'Apply scaling themselves' (default): xrandr reports physical pixels (e.g. 3840x2160) while
        kscreen-doctor reports Scale: 1.5/2.0 -> pass physical w/h + matching Windows RDP DPI scale.
      - 'Scaled by the system': xrandr reports logical pixels (e.g. 2560x1440) and KWin already scales
        X11 clients -> pass logical w/h with 1.0x scale to avoid double-scaling.
    """
    ks_w, ks_h, ks_scale = 0, 0, 1.0

    # 1. KDE Plasma 6 authoritative output state via kscreen-doctor -o
    kscreen = shutil.which("kscreen-doctor")
    if kscreen:
        try:
            res = subprocess.run([kscreen, "-o"], capture_output=True, text=True, timeout=1.5)
            if res.returncode == 0 and res.stdout:
                clean = _ANSI_RE.sub("", res.stdout)
                for block in re.split(r"(?m)^Output:\s*", clean):
                    if "enabled" not in block.lower():
                        continue
                    gm = re.search(r"Geometry:\s*-?\d+,-?\d+\s+(\d+)x(\d+)", block)
                    sm = re.search(r"Scale:\s*([0-9]+(?:\.[0-9]+)?)", block)
                    if gm:
                        w, h = int(gm.group(1)), int(gm.group(2))
                        sc = float(sm.group(1)) if sm else 1.0
                        if w * h > ks_w * ks_h:
                            ks_w, ks_h, ks_scale = w, h, sc
        except Exception:
            pass

    cfg_dir = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))

    # 2. Fallback: ~/.config/kwinoutputconfig.json
    kwin_outputs = cfg_dir / "kwinoutputconfig.json"
    if ks_w == 0 and kwin_outputs.is_file():
        try:
            entries = json.loads(kwin_outputs.read_text(encoding="utf-8", errors="ignore"))
            if isinstance(entries, list):
                for block in entries:
                    if isinstance(block, dict) and block.get("name") == "outputs":
                        for out in block.get("data") or []:
                            if not isinstance(out, dict):
                                continue
                            sc = float(out.get("scale") or 1.0)
                            mode = out.get("mode") if isinstance(out.get("mode"), dict) else {}
                            pw = int(mode.get("width") or 0)
                            ph = int(mode.get("height") or 0)
                            if pw > 0 and ph > 0:
                                lw = int(round(pw / max(1.0, sc)))
                                lh = int(round(ph / max(1.0, sc)))
                                if lw * lh > ks_w * ks_h:
                                    ks_w, ks_h, ks_scale = lw, lh, sc
        except Exception:
            pass

    # 3. Query xrandr --current for the exact X11/XWayland coordinate space xfreerdp3 sees
    x11_w, x11_h = 0, 0
    xrandr = shutil.which("xrandr")
    if xrandr:
        try:
            res = subprocess.run([xrandr, "--current"], capture_output=True, text=True, timeout=1.5)
            if res.returncode == 0 and res.stdout:
                # Prefer primary/connected active monitor resolution (not multi-monitor bounding box)
                for m in re.finditer(r"\bconnected\b[^\n]*?\b(\d{3,4})x(\d{3,4})\+\d+\+\d+", res.stdout):
                    mw, mh = int(m.group(1)), int(m.group(2))
                    if mw * mh > x11_w * x11_h:
                        x11_w, x11_h = mw, mh
                if x11_w == 0:
                    m = re.search(r"current\s+(\d+)\s*x\s*(\d+)", res.stdout)
                    if m:
                        x11_w, x11_h = int(m.group(1)), int(m.group(2))
        except Exception:
            pass

    # Also inspect env / kdeglobals for scale if not yet > 1.05
    if ks_scale <= 1.05:
        for env_key in ("QT_SCALE_FACTOR", "GDK_SCALE"):
            raw = os.environ.get(env_key, "").strip()
            if raw:
                try:
                    val = float(raw)
                    if val > ks_scale:
                        ks_scale = val
                except ValueError:
                    pass
    if ks_scale <= 1.05:
        kdeglobals = cfg_dir / "kdeglobals"
        if kdeglobals.is_file():
            try:
                in_kscreen = False
                for line in kdeglobals.read_text(encoding="utf-8", errors="ignore").splitlines():
                    st = line.strip()
                    if st.startswith("["):
                        in_kscreen = st.lower() == "[kscreen]"
                    elif in_kscreen and st.lower().startswith("scalefactor="):
                        val = float(st.split("=", 1)[1].strip())
                        if val > ks_scale:
                            ks_scale = val
            except Exception:
                pass

    # Reconcile XWayland pixel space vs KWin logical geometry
    if x11_w >= 1024 and x11_h >= 640:
        best_w, best_h = x11_w, x11_h
        if ks_w >= 1024 and ks_scale > 1.05:
            # If X11 width is near physical pixels (significantly larger than logical ks_w),
            # XWayland is unscaled -> tell Windows to apply ks_scale via RDP DPI scaling.
            # Otherwise KWin is already scaling XWayland -> keep Windows at 1.0 to avoid double scaling.
            best_scale = ks_scale if (x11_w >= int(ks_w * 1.15)) else 1.0
        else:
            best_scale = ks_scale
    elif ks_w >= 1024 and ks_h >= 640:
        best_w, best_h, best_scale = ks_w, ks_h, ks_scale
    else:
        best_w, best_h, best_scale = 1920, 1080, ks_scale

    best_w = max(1280, best_w - (best_w % 2))
    best_h = max(720, best_h - (best_h % 2))
    return best_w, best_h, best_scale


def _parse_custom_resolution(spec: str) -> Optional[tuple[int, int]]:
    m = re.match(r"^\s*(\d{3,4})\s*[xX]\s*(\d{3,4})\s*$", str(spec or ""))
    if not m:
        return None
    w = max(800, min(7680, int(m.group(1))))
    h = max(600, min(4320, int(m.group(2))))
    return (w - (w % 2), h - (h % 2))


def _resolve_freerdp_scales(vm: VMProfile, detected_scale: float) -> Optional[tuple[int, int]]:
    """Return (desktop_scale_pct, device_scale_pct) for Windows 10/11 RDP DPI scaling.

    - /scale-desktop:<100..500> scales Win32 desktop & system DPI in Windows 10/11.
    - /scale-device:<100|140|180> scales UWP/WinUI apps such as Windows Settings.
    """
    pref = str(getattr(vm, "display_scale", "auto") or "auto").strip().lower()
    desktop_pct: int
    if pref == "100":
        return None
    elif pref.isdigit():
        desktop_pct = max(100, min(300, int(pref)))
        if desktop_pct <= 100:
            return None
    else:
        # Auto mode: snap detected scale to standard Windows 25% DPI increments
        if detected_scale < 1.15:
            return None
        desktop_pct = max(125, min(250, int(round((detected_scale * 100.0) / 25.0) * 25)))

    # FreeRDP /scale-device strictly accepts 100, 140, or 180
    if desktop_pct >= 165:
        device_pct = 180
    elif desktop_pct >= 125:
        device_pct = 140
    else:
        device_pct = 100
    return (desktop_pct, device_pct)


def _current_linux_username() -> str:
    try:
        return pwd.getpwuid(os.getuid()).pw_name
    except Exception:
        return os.environ.get("USER") or Path.home().name


def _unescape_mount_path(raw: str) -> str:
    return (
        raw.replace("\\040", " ")
        .replace("\\011", "\t")
        .replace("\\012", "\n")
        .replace("\\134", "\\")
    )


def _is_usb_or_removable_block_dev(dev_path: str) -> bool:
    """Return True if a /dev/... block device is connected over USB or marked removable."""
    if not dev_path.startswith("/dev/"):
        return False
    try:
        real_dev = os.path.realpath(dev_path)
        name = Path(real_dev).name
        sys_entry = Path("/sys/class/block") / name
        if not sys_entry.exists():
            return False
        sys_real = os.path.realpath(str(sys_entry))
        if "/usb" in sys_real.lower():
            return True
        rem = sys_entry / "removable"
        if rem.is_file() and rem.read_text(encoding="utf-8", errors="ignore").strip() == "1":
            return True
        parent_rem = Path(sys_real).parent / "removable"
        if parent_rem.is_file() and parent_rem.read_text(encoding="utf-8", errors="ignore").strip() == "1":
            return True
    except OSError:
        pass
    return False


def discover_mounted_usb_drives() -> list[tuple[str, Path]]:
    """Discover currently mounted removable/USB drives on Goshawk Linux.

    Checks:
      1. KDE/udisks2 standard mount roots (/run/media/<user>, /media/<user>)
      2. /proc/mounts for any mounted USB/removable block device (regardless of mount path)
         or any real filesystem mounted under /run/media, /media, or /mnt.
    Returns a list of (freerdp_safe_share_name, real_mount_path).
    """
    user = _current_linux_username()
    skip_fs = {
        "autofs",
        "tmpfs",
        "devtmpfs",
        "proc",
        "sysfs",
        "cgroup",
        "cgroup2",
        "overlay",
        "squashfs",
        "fuse.portal",
        "fuse.gvfsd-fuse",
    }
    reserved_names = {"linuxhome", "linuxroot", "usbdrives", "mockingbirdipc", "hotplug", "home"}

    found_paths: list[Path] = []
    seen_resolved: set[str] = set()

    def _add_candidate(p: Path) -> None:
        try:
            if not p.is_dir():
                return
            key = os.path.realpath(str(p))
            if key in seen_resolved or key in ("/", "/boot", "/boot/efi", "/efi", "/home", "/run/media", "/media", "/mnt"):
                return
            seen_resolved.add(key)
            found_paths.append(p)
        except OSError:
            pass

    # 1. Primary KDE/udisks2 mount directories for the active user
    for root in (Path("/run/media") / user, Path("/media") / user):
        if root.is_dir():
            try:
                for child in sorted(root.iterdir(), key=lambda x: x.name.lower()):
                    if child.is_dir() and not child.name.startswith("."):
                        _add_candidate(child)
            except OSError:
                pass

    # 2. Inspect /proc/mounts for any mounted USB/removable block device or media/mnt mount
    try:
        mounts_text = Path("/proc/mounts").read_text(encoding="utf-8", errors="ignore")
        for line in mounts_text.splitlines():
            parts = line.split()
            if len(parts) < 3:
                continue
            dev_str = _unescape_mount_path(parts[0])
            mp_str = _unescape_mount_path(parts[1])
            fstype = parts[2].lower()
            if fstype in skip_fs:
                continue
            is_media_path = (
                mp_str.startswith(f"/run/media/{user}/")
                or mp_str.startswith(f"/media/{user}/")
                or mp_str.startswith("/media/")
                or mp_str.startswith("/mnt/")
            )
            if is_media_path or _is_usb_or_removable_block_dev(dev_str):
                mp = Path(mp_str)
                if mp in (Path("/media") / user, Path("/run/media") / user):
                    continue
                _add_candidate(mp)
    except OSError:
        pass

    results: list[tuple[str, Path]] = []
    used_names: dict[str, int] = {}
    for mp in found_paths:
        # FreeRDP /drive:<name>,<path> uses ',' as delimiter and works best with clean share names
        clean = re.sub(r"[^A-Za-z0-9._-]+", "_", mp.name).strip("._-") or "USB_Drive"
        if clean.lower() in reserved_names:
            clean = f"USB_{clean}"
        count = used_names.get(clean.lower(), 0) + 1
        used_names[clean.lower()] = count
        label = clean if count == 1 else f"{clean}_{count}"
        results.append((label, mp))
    return results


def resolve_usb_media_root() -> Optional[Path]:
    """Return the real Linux mount root where KDE/udisks2 mounts USB drives (no symlinks)."""
    user = _current_linux_username()
    for candidate in (
        Path("/run/media") / user,
        Path("/media") / user,
        Path("/run/media"),
        Path("/media"),
    ):
        try:
            if candidate.is_dir():
                return candidate
        except OSError:
            pass
    return None


def _base_freerdp_cmd(
    vm: VMProfile,
    freerdp_bin: str,
    remote_app: bool = False,
    force_tls: bool = True,
    enhanced: bool = True,
    fullscreen: bool = False,
    force_nla: bool = False,
) -> list[str]:
    home_dir = vm.shared_folder if vm.shared_folder and Path(vm.shared_folder).is_dir() else str(Path.home())
    mon_w, mon_h, mon_scale = _detect_host_display_metrics()
    custom_res = _parse_custom_resolution(getattr(vm, "display_resolution", "auto"))

    cmd = [
        freerdp_bin,
        f"/v:127.0.0.1:{vm.rdp_port}",
        f"/u:{vm.rdp_user}",
        "/cert:ignore",
        "+clipboard",
        "/sound",
        f"/drive:LinuxHome,{home_dir}",
        "/wm-class:mockingbird-windows-app",
    ]
    if remote_app:
        # Security: NEVER expose the entire host root filesystem ('/') into Windows!
        # Only mount the single scoped parent directory when launching a file outside $HOME.
        scoped_dir = _get_scoped_share(vm)
        if scoped_dir is not None:
            cmd.append(f"/drive:ScopedFile,{scoped_dir}")
    if getattr(vm, "redirect_usb_drives", True):
        # Share each currently mounted USB drive directly by its real mount path (no symlinks,
        # which FreeRDP 3 blocks when they point outside a shared root directory).
        for share_name, mount_path in discover_mounted_usb_drives():
            cmd.append(f"/drive:{share_name},{mount_path}")
        media_root = resolve_usb_media_root()
        if media_root is not None:
            cmd.append(f"/drive:USBDrives,{media_root}")
    if remote_app:
        (vm.coherence_ipc_dir / "inbox").mkdir(parents=True, exist_ok=True)
        cmd.append(f"/drive:MockingbirdIPC,{vm.coherence_ipc_dir}")
        # Always pass explicit full monitor (or custom) dimensions for Coherence RemoteApp.
        # Avoid /workarea and /dynamic-resolution with /app: because KDE Wayland/XWayland
        # can misreport _NET_WORKAREA or reject the combination and shrink apps to 1024x768.
        target_w, target_h = custom_res if custom_res is not None else (mon_w, mon_h)
        cmd.extend([f"/w:{target_w}", f"/h:{target_h}"])
    else:
        cmd.append("/floatbar:sticky:off,default:visible,show:fullscreen")
        if fullscreen:
            cmd.append("/f")
            if custom_res is not None:
                cmd.extend([f"/w:{custom_res[0]}", f"/h:{custom_res[1]}", "+smart-sizing"])
            else:
                cmd.extend([f"/w:{mon_w}", f"/h:{mon_h}", "/dynamic-resolution"])
        else:
            if custom_res is not None:
                cmd.extend([f"/w:{custom_res[0]}", f"/h:{custom_res[1]}"])
            else:
                win_w = max(1280, min(mon_w, int(mon_w * 0.90)))
                win_h = max(760, min(mon_h, int(mon_h * 0.88)))
                win_w -= win_w % 2
                win_h -= win_h % 2
                cmd.extend([f"/w:{win_w}", f"/h:{win_h}", "/dynamic-resolution"])

    scales = _resolve_freerdp_scales(vm, mon_scale)
    if enhanced:
        cmd.extend(
            [
                "/gfx",
                "/network:lan",
                "+fonts",
                "-aero",
                "-menu-anims",
                "-window-drag",
                "-wallpaper",
                "+auto-reconnect",
                "/auto-reconnect-max-retries:3",
                "/log-level:INFO",
            ]
        )
        if getattr(vm, "redirect_usb_drives", True):
            # Native FreeRDP dynamic hotplug redirection for USB drives plugged in while Windows is open
            cmd.append("/drive:hotplug,*")
        if vm.redirect_microphone:
            cmd.append("/microphone")
        if vm.redirect_printers:
            cmd.append("/printer")
        if scales is not None:
            desktop_pct, device_pct = scales
            cmd.extend([f"/scale-desktop:{desktop_pct}", f"/scale-device:{device_pct}"])
    elif scales is not None:
        # Even in compatibility fallback mode, preserve DPI scaling so UWP apps never shrink
        cmd.append(f"/scale:{scales[1]}")

    if "\\" not in vm.rdp_user:
        cmd.append("/d:.")
    if force_nla:
        cmd.append("/sec:nla")
    elif force_tls:
        cmd.append("/sec:tls")
    if vm.rdp_password:
        cmd.append(f"/p:{vm.rdp_password}")
    return cmd


def wait_for_windows_coherence_ready(
    vm: VMProfile,
    timeout_sec: int = 120,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> bool:
    """Ensure the Windows VM is running (unpausing if paused) and its RDP/Coherence port is open."""
    if not is_vm_running(vm):
        if progress_cb:
            progress_cb(f"Starting '{vm.name}' in Coherence mode…")
        start_vm(vm, headless=True, attach_iso=False)
    elif is_vm_paused(vm):
        if progress_cb:
            progress_cb(f"Resuming '{vm.name}'…")
        resume_vm(vm)
        time.sleep(0.35)

    deadline = time.monotonic() + timeout_sec
    attempt = 0
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            return False
        if not is_vm_running(vm):
            raise VMError(f"Windows VM '{vm.name}' stopped while booting.")
        if is_rdp_port_open(vm, timeout=1.2):
            # Give Windows Winlogon/RemoteApp session service 3s to finish starting after cold boot
            if attempt > 0:
                if progress_cb:
                    progress_cb(f"Windows Remote Desktop answered — waiting for sign-in session…")
                time.sleep(3.0)
            return True
        attempt += 1
        if progress_cb:
            elapsed = int(timeout_sec - max(0.0, deadline - time.monotonic()))
            progress_cb(f"Waiting for Windows Remote Desktop service in '{vm.name}'… ({elapsed}s)")
        time.sleep(1.5)
    return False


def _format_freerdp_error(log_text: str, exit_code: int) -> str:
    lower = log_text.lower()
    if "logon_failure" in lower or "authentication_failed" in lower or "status_logon_failure" in lower or "errconnect_logon_failure" in lower:
        return (
            "Windows rejected the Coherence sign-in credentials.\n\n"
            "Open VM Settings in Mockingbird and verify your exact Windows Username "
            "(run 'whoami' inside Windows) and Windows Account Password (not PIN), "
            "or uncheck Network Level Authentication under Windows Settings → System → Remote Desktop."
        )
    if "password_must_change" in lower or "account_restriction" in lower:
        return (
            "Windows requires a password set on your account for Remote Desktop / Coherence.\n"
            "Set a Windows password in Settings → Accounts → Sign-in options → Password, then save it in VM Settings."
        )
    if "errconnect_connect_failed" in lower or "connection refused" in lower:
        return (
            "Could not connect to Windows Remote Desktop.\n"
            "Make sure Remote Desktop is turned ON inside Windows (Settings → System → Remote Desktop) "
            "and Windows has finished booting."
        )
    tail = "\n".join(ln for ln in log_text.strip().splitlines()[-8:] if ln.strip())
    return f"FreeRDP exited (code {exit_code}).\n\n{tail}" if tail else f"FreeRDP exited immediately (code {exit_code})."


def _spawn_freerdp_remoteapp(
    vm: VMProfile,
    freerdp: str,
    program: str,
    args: str = "",
    title: str = "",
    prefer_nla: bool = False,
    compat_only: bool = False,
) -> int:
    """Spawn FreeRDP RemoteApp with automatic TLS/NLA and compatibility fallback. Returns child PID."""
    parts = [f"program:{program}"]
    if args:
        parts.append(f"cmd:{args}")
    if title:
        clean_title = title.replace(",", " ").replace('"', "").strip()
        if clean_title:
            parts.append(f"name:{clean_title}")
    app_spec = "/app:" + ",".join(parts)

    log_path = vm.vm_dir / "coherence.log"
    wlog_path = vm.vm_dir / "coherence_wlog.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)

    if prefer_nla:
        attempts = [
            (False, True, True),
            (False, False, True),
        ]
    elif compat_only:
        attempts = [
            (True, False, False),
            (False, False, False),
        ]
    else:
        attempts = [
            (True, True, False),
            (False, True, False),
            (True, False, False),
            (False, False, False),
        ]

    child_env = os.environ.copy()
    child_env["WLOG_APPENDER"] = "file"
    child_env["WLOG_FILEAPPENDER_OUTPUT_FILE_PATH"] = str(vm.vm_dir)
    child_env["WLOG_FILEAPPENDER_OUTPUT_FILE_NAME"] = wlog_path.name
    child_env["WLOG_LEVEL"] = "INFO"
    child_env["WLOG_FILTER"] = (
        "com.freerdp.channels.rail:DEBUG,"
        "com.freerdp.channels.rdpdr:DEBUG,"
        "com.freerdp.core.connection:DEBUG,"
        "com.freerdp.core.nego:DEBUG,"
        "com.freerdp.core.nla:DEBUG"
    )

    last_err = ""
    for idx, (force_tls, enhanced, force_nla) in enumerate(attempts):
        cmd = _base_freerdp_cmd(
            vm,
            freerdp,
            remote_app=True,
            force_tls=force_tls,
            enhanced=enhanced,
            force_nla=force_nla,
        ) + [app_spec]
        try:
            wlog_path.unlink(missing_ok=True)
        except OSError:
            pass
        log_handle = open(log_path, "wb")
        try:
            log_handle.write((f"# Mockingbird FreeRDP Coherence: {_format_redacted_cmd(cmd)}\n").encode("utf-8"))
            log_handle.flush()
            proc = subprocess.Popen(
                cmd,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                env=child_env,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        rc = None
        for _ in range(18):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.2)

        if rc is None or rc == 0:
            return proc.pid

        log_parts: list[str] = []
        for p in (wlog_path, log_path):
            try:
                if p.is_file():
                    txt = p.read_text(encoding="utf-8", errors="ignore").strip()
                    if txt:
                        log_parts.append(txt)
            except Exception:
                pass
        log_text = "\n".join(log_parts)
        lower = log_text.lower()
        last_err = _format_freerdp_error(log_text, rc)

        if enhanced and _is_freerdp_flag_retry(lower):
            continue
        if force_tls and _is_freerdp_nla_retry(lower):
            continue
        if enhanced and idx < len(attempts) - 1:
            continue
        raise VMError(last_err)
    raise VMError(last_err or "Could not start FreeRDP Coherence session.")


def _signal_coherence_host_stop(vm: VMProfile) -> None:
    ipc = vm.coherence_ipc_dir
    try:
        if ipc.is_dir():
            (ipc / "stop").write_text("stop\n", encoding="utf-8")
            sid_file = ipc / "session.id"
            if sid_file.is_file():
                try:
                    sid = sid_file.read_text(encoding="utf-8", errors="ignore").strip()
                    if sid:
                        (ipc / f"stop_{sid}").write_text("stop\n", encoding="utf-8")
                except OSError:
                    pass
            for name in ("ready", "host.pid", "session.id"):
                p = ipc / name
                if p.exists():
                    try:
                        p.unlink()
                    except OSError:
                        pass
    except OSError:
        pass


def _is_coherence_host_proc_alive(vm: VMProfile) -> bool:
    pid_file = vm.coherence_ipc_dir / "host.pid"
    if not pid_file.is_file():
        return False
    try:
        pid = int(pid_file.read_text(encoding="utf-8").strip())
        cmdline = Path(f"/proc/{pid}/cmdline").read_bytes()
        text = cmdline.decode("utf-8", errors="ignore")
        return ("freerdp" in text.lower()) and (f"/v:127.0.0.1:{vm.rdp_port}" in text)
    except Exception:
        return False


COHERENCE_HOST_VERSION = "2026-12-21-r7"


def _coherence_session_inbox(vm: VMProfile) -> Path:
    ipc = vm.coherence_ipc_dir
    sid_file = ipc / "session.id"
    if sid_file.is_file():
        try:
            sid = sid_file.read_text(encoding="utf-8", errors="ignore").strip()
            if sid:
                return ipc / f"inbox_{sid}"
        except OSError:
            pass
    return ipc / "inbox"


def is_coherence_host_alive(vm: VMProfile) -> bool:
    """Return True when the persistent multi-app Coherence Session Host is connected, ready, and current."""
    if not _is_coherence_host_proc_alive(vm):
        return False
    ipc = vm.coherence_ipc_dir
    ready_file = ipc / "ready"
    sid_file = ipc / "session.id"
    if not (ready_file.is_file() and sid_file.is_file()):
        return False
    try:
        sid = sid_file.read_text(encoding="utf-8", errors="ignore").strip()
        ready = ready_file.read_text(encoding="utf-8", errors="ignore").strip()
        return ready == f"{sid}:{COHERENCE_HOST_VERSION}"
    except OSError:
        return False


def _send_coherence_command(vm: VMProfile, payload: dict, wait_ack_sec: float = 2.5) -> bool:
    """Drop an atomic JSON command into the live Coherence Session Host inbox and wait for pickup."""
    inbox = _coherence_session_inbox(vm)
    inbox.mkdir(parents=True, exist_ok=True)
    cmd_id = uuid.uuid4().hex[:12]
    tmp_file = inbox / f"{cmd_id}.tmp"
    json_file = inbox / f"{cmd_id}.json"
    try:
        tmp_file.write_text(json.dumps(payload), encoding="utf-8")
        os.replace(tmp_file, json_file)
    except OSError:
        try:
            tmp_file.unlink(missing_ok=True)
        except OSError:
            pass
        return False

    deadline = time.monotonic() + wait_ack_sec
    while time.monotonic() < deadline:
        if not json_file.exists():
            return True
        if not _is_coherence_host_proc_alive(vm):
            break
        time.sleep(0.08)

    # Timed out — clean up unconsumed file so caller can seamlessly respawn host
    try:
        json_file.unlink(missing_ok=True)
    except OSError:
        pass
    return False


def _build_coherence_host_ps(session_id: str) -> str:
    """Build the persistent Windows PowerShell Coherence Session Bridge script (saved to host.ps1).

    Stored at \\\\tsclient\\MockingbirdIPC\\host.ps1 and loaded via a tiny bootstrapper
    so the RDP RemoteApp (TS_RAIL_ORDER_EXEC) command line stays well under Windows' protocol limit.
    """
    sid = session_id.replace("'", "''")
    ver = COHERENCE_HOST_VERSION.replace("'", "''")
    return "\r\n".join(
        [
            "$ErrorActionPreference = 'SilentlyContinue'",
            "try { Set-Location -LiteralPath $env:USERPROFILE } catch {}",
            f"$sid = '{sid}'",
            f"$readyToken = '{sid}:{ver}'",
            "$ipc = '\\\\tsclient\\MockingbirdIPC'",
            "$inbox = Join-Path $ipc ('inbox_' + $sid)",
            "$ready = Join-Path $ipc 'ready'",
            "$sidFile = Join-Path $ipc 'session.id'",
            "$stop = Join-Path $ipc ('stop_' + $sid)",
            "$legacyStop = Join-Path $ipc 'stop'",
            "$script:pendingScripts = New-Object System.Collections.ArrayList",
            "for ($i = 0; $i -lt 60 -and -not (Test-Path -LiteralPath $ipc); $i++) { Start-Sleep -Milliseconds 250 }",
            "if (-not (Test-Path -LiteralPath $ipc)) { exit 2 }",
            "if (-not (Test-Path -LiteralPath $inbox)) { New-Item -ItemType Directory -Path $inbox -Force | Out-Null }",
            "# Terminate any legacy pre-r3 host.ps1 zombie still looping in this RDP session",
            "try { [System.IO.File]::WriteAllText($legacyStop, 'upgrade', [System.Text.UTF8Encoding]::new($false)) } catch { }",
            "",
            "$script:mbWinLoaded = $false",
            "function Ensure-MbWin {",
            "  if ($script:mbWinLoaded) { return }",
            "  $script:mbWinLoaded = $true",
            "  Add-Type -TypeDefinition @'",
            "using System;",
            "using System.Text;",
            "using System.Runtime.InteropServices;",
            "public class MbWin {",
            "  public delegate bool EnumProc(IntPtr h, IntPtr l);",
            "  [DllImport(\"user32.dll\")] public static extern bool EnumWindows(EnumProc p, IntPtr l);",
            "  [DllImport(\"user32.dll\")] public static extern bool IsWindowVisible(IntPtr h);",
            "  [DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);",
            "  [DllImport(\"user32.dll\", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);",
            "  [DllImport(\"user32.dll\")] public static extern bool GetWindowRect(IntPtr h, out RECT r);",
            "  [DllImport(\"user32.dll\")] public static extern bool ShowWindow(IntPtr h, int cmd);",
            "  [DllImport(\"user32.dll\")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int ht, uint f);",
            "  [DllImport(\"user32.dll\")] public static extern int GetSystemMetrics(int idx);",
            "  public struct RECT { public int L; public int T; public int R; public int B; }",
            "  public static bool EnsureSettingsSize() {",
            "    bool resized = false;",
            "    int sw = Math.Max(1280, GetSystemMetrics(0));",
            "    int sh = Math.Max(720, GetSystemMetrics(1));",
            "    int tw = Math.Min((int)(sw * 0.72), 1240);",
            "    int th = Math.Min((int)(sh * 0.78), 860);",
            "    int tx = Math.Max(40, (sw - tw) / 2);",
            "    int ty = Math.Max(32, (sh - th) / 2);",
            "    EnumWindows((h, l) => {",
            "      if (!IsWindowVisible(h)) return true;",
            "      var cls = new StringBuilder(64); GetClassName(h, cls, 64);",
            "      if (!cls.ToString().Equals(\"ApplicationFrameWindow\", StringComparison.OrdinalIgnoreCase)) return true;",
            "      var ttl = new StringBuilder(128); GetWindowText(h, ttl, 128);",
            "      if (ttl.ToString().IndexOf(\"Settings\", StringComparison.OrdinalIgnoreCase) < 0) return true;",
            "      RECT rc; if (!GetWindowRect(h, out rc)) return true;",
            "      int cw = rc.R - rc.L; int ch = rc.B - rc.T;",
            "      if (cw > 50 && ch > 50 && (cw < 980 || ch < 680)) {",
            "        ShowWindow(h, 9);",
            "        SetWindowPos(h, IntPtr.Zero, tx, ty, tw, th, 0x0044);",
            "        resized = true;",
            "      }",
            "      return true;",
            "    }, IntPtr.Zero);",
            "    return resized;",
            "  }",
            "}",
            "'@ -ErrorAction SilentlyContinue",
            "}",
            "",
            "$script:settingsGuard = 0",
            "function Invoke-MbCmd($c) {",
            "  try {",
            "    $t = [string]$c.type",
            "    if ($t -eq 'launch') {",
            "      if ($c.lnk) {",
            "        Start-Process -FilePath ([string]$c.lnk)",
            "        if (([string]$c.lnk) -like '*Settings*') { Ensure-MbWin; $script:settingsGuard = 28 }",
            "      } elseif ($c.program) {",
            "        $p = @{ FilePath = [string]$c.program }",
            "        if ($c.args) { $p['ArgumentList'] = [string]$c.args }",
            "        if ($c.workdir) { $p['WorkingDirectory'] = [string]$c.workdir }",
            "        Start-Process @p",
            "        if (([string]$c.args) -like '*ms-settings*') { Ensure-MbWin; $script:settingsGuard = 28 }",
            "      }",
            "    } elseif ($t -eq 'launch_file') {",
            "      $src = [string]$c.win_path",
            "      for ($w = 0; $w -lt 30 -and -not (Test-Path -LiteralPath $src); $w++) { Start-Sleep -Milliseconds 200 }",
            "      if (-not (Test-Path -LiteralPath $src)) { return }",
            "      $wd = $env:USERPROFILE",
            "      if ($c.stage_locally) {",
            "        $stageBase = if ($env:PUBLIC -and (Test-Path -LiteralPath $env:PUBLIC)) { Join-Path $env:PUBLIC 'Mockingbird' } else { Join-Path $env:TEMP 'Mockingbird' }",
            "        $dir = Join-Path $stageBase ([guid]::NewGuid().ToString('N').Substring(0,8))",
            "        New-Item -ItemType Directory -Path $dir -Force | Out-Null",
            "        $dst = Join-Path $dir ([string]$c.name)",
            "        Copy-Item -LiteralPath $src -Destination $dst -Force",
            "        Unblock-File -LiteralPath $dst -ErrorAction SilentlyContinue",
            "        $fp = $dst",
            "        $wd = $dir",
            "      } else {",
            "        $fp = $src",
            "        if ($fp -notlike '\\\\*') { $wd = Split-Path -Path $fp -Parent }",
            "      }",
            "      $ext = ([string]$c.ext).ToLowerInvariant()",
            "      if ($ext -eq '.msi') { Start-Process msiexec.exe -ArgumentList ('/i \"' + $fp + '\"') -WorkingDirectory $wd }",
            "      elseif ($ext -eq '.bat' -or $ext -eq '.cmd') { Start-Process cmd.exe -ArgumentList ('/k \"' + $fp + '\"') -WorkingDirectory $wd }",
            "      else { Start-Process -FilePath $fp -WorkingDirectory $wd }",
            "    } elseif ($t -eq 'sync_apps') {",
            "      $outFile = [string]$c.out_path",
            "      $ws = New-Object -ComObject WScript.Shell",
            "      $roots = @((Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'), (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'), (Join-Path $env:USERPROFILE 'Desktop'))",
            "      $skipRe = '(?i)(uninstall|remove |readme|release notes|help$|manual|documentation|license|website|visit |repair|modify|updater|changelog)'",
            "      $seen = @{}; $items = New-Object System.Collections.ArrayList",
            "      foreach ($r in $roots) {",
            "        if (-not (Test-Path -LiteralPath $r)) { continue }",
            "        Get-ChildItem -LiteralPath $r -Filter '*.lnk' -Recurse -File | ForEach-Object {",
            "          $nm = [System.IO.Path]::GetFileNameWithoutExtension($_.Name).Trim()",
            "          if (-not $nm -or $nm -match $skipRe) { return }",
            "          $k = $nm.ToLowerInvariant(); if ($seen.ContainsKey($k)) { return }",
            "          $sc = $ws.CreateShortcut($_.FullName)",
            "          $cat = 'Apps'",
            "          if ($_.DirectoryName.Length -gt $r.Length) { $rel = $_.DirectoryName.Substring($r.Length).TrimStart('\\'); if ($rel) { $cat = ($rel -split '\\\\')[0] } }",
            "          $seen[$k] = $true",
            "          [void]$items.Add([PSCustomObject]@{ name = $nm; target = [string]$sc.TargetPath; args = [string]$sc.Arguments; workdir = [string]$sc.WorkingDirectory; lnk = $_.FullName; category = $cat })",
            "        }",
            "      }",
            "      $sorted = @($items | Sort-Object -Property name)",
            "      $json = ConvertTo-Json -InputObject $sorted -Depth 4",
            "      [System.IO.File]::WriteAllText($outFile, $json, [System.Text.UTF8Encoding]::new($false))",
            "    } elseif ($t -eq 'noop') {",
            "      # Silent warm-up: keeps persistent Coherence bridge live with zero visible windows",
            "    } elseif ($t -eq 'run_script') {",
            "      $sp = [string]$c.script_path",
            "      $remoteRes = [string]$c.result_path",
            "      $remoteStatus = [string]$c.status_path",
            "      if ($remoteStatus) { try { [System.IO.File]::WriteAllText($remoteStatus, 'Windows bridge received command — preparing Administrator PowerShell…', [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "      if ($sp -and (Test-Path -LiteralPath $sp)) {",
            "        $localDir = Join-Path $env:TEMP 'Mockingbird'",
            "        New-Item -ItemType Directory -Path $localDir -Force | Out-Null",
            "        $jobTag = [guid]::NewGuid().ToString('N').Substring(0,8)",
            "        $localScript = Join-Path $localDir ($jobTag + '_' + [System.IO.Path]::GetFileName($sp))",
            "        $localResult = Join-Path $localDir ($jobTag + '_result.out')",
            "        $localStatus = Join-Path $localDir ($jobTag + '_status.txt')",
            "        $localRunner = Join-Path $localDir ($jobTag + '_runner.ps1')",
            "        Copy-Item -LiteralPath $sp -Destination $localScript -Force",
            "        Unblock-File -LiteralPath $localScript -ErrorAction SilentlyContinue",
            "        $escScript = $localScript.Replace(\"'\", \"''\")",
            "        $escRes = $localResult.Replace(\"'\", \"''\")",
            "        $escStat = $localStatus.Replace(\"'\", \"''\")",
            "        $runnerLines = @(",
            "          \"`$ErrorActionPreference = 'SilentlyContinue'\",",
            "          \"`$env:MB_RESULT_FILE = '$escRes'\",",
            "          \"`$env:MB_STATUS_FILE = '$escStat'\",",
            "          \"try { [System.IO.File]::WriteAllText('$escStat', 'Elevated PowerShell running inside Windows…', [System.Text.UTF8Encoding]::new(`$false)) } catch {}\",",
            "          \"try { & '$escScript' } catch { [System.IO.File]::WriteAllText('$escRes', (ConvertTo-Json @{ ok = `$false; error = [string]`$_.Exception.Message } -Compress), [System.Text.UTF8Encoding]::new(`$false)) }\"",
            "        )",
            "        [System.IO.File]::WriteAllText($localRunner, ($runnerLines -join \"`r`n\"), [System.Text.UTF8Encoding]::new($false))",
            "        $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)",
            "        $uacConsent = 5",
            "        try { $uacObj = Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System' -Name 'ConsentPromptBehaviorAdmin' -ErrorAction SilentlyContinue; if ($null -ne $uacObj -and $null -ne $uacObj.ConsentPromptBehaviorAdmin) { $uacConsent = [int]$uacObj.ConsentPromptBehaviorAdmin } } catch {}",
            "        $psArgs = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"' + $localRunner + '\"'",
            "        $proc = $null",
            "        $launchErr = ''",
            "        try {",
            "          if ($isAdmin) {",
            "            if ($remoteStatus) { try { [System.IO.File]::WriteAllText($remoteStatus, 'Launching Administrator PowerShell…', [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "            $proc = Start-Process powershell.exe -ArgumentList $psArgs -WindowStyle Hidden -PassThru -ErrorAction Stop",
            "          } elseif ($uacConsent -eq 0) {",
            "            if ($remoteStatus) { try { [System.IO.File]::WriteAllText($remoteStatus, 'Elevating PowerShell (UAC auto-approve active)…', [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "            $proc = Start-Process powershell.exe -Verb RunAs -ArgumentList $psArgs -WindowStyle Hidden -PassThru -ErrorAction Stop",
            "          } else {",
            "            if ($remoteStatus) { try { [System.IO.File]::WriteAllText($remoteStatus, 'Windows UAC prompt requested — accept Yes (use Left Arrow + Enter if mouse is blocked)…', [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "            $proc = Start-Process powershell.exe -Verb RunAs -ArgumentList $psArgs -PassThru -ErrorAction Stop",
            "          }",
            "        } catch {",
            "          $launchErr = [string]$_.Exception.Message",
            "        }",
            "        if ($proc) {",
            "          if ($remoteStatus) { try { [System.IO.File]::WriteAllText($remoteStatus, ('Administrator script started (PID ' + $proc.Id + ') — running…'), [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "          if ($remoteRes) {",
            "            [void]$script:pendingScripts.Add([PSCustomObject]@{",
            "              proc = $proc",
            "              localResult = $localResult",
            "              remoteResult = $remoteRes",
            "              localStatus = $localStatus",
            "              remoteStatus = $remoteStatus",
            "              lastStatus = ''",
            "              startedAt = [DateTime]::UtcNow",
            "            })",
            "          }",
            "        } elseif ($remoteRes) {",
            "          $errMsg = if ($launchErr) { 'Elevation failed or cancelled: ' + $launchErr } else { 'Failed to start elevated PowerShell.' }",
            "          $errJson = ConvertTo-Json -InputObject @{ ok = $false; error = $errMsg } -Compress",
            "          [System.IO.File]::WriteAllText($remoteRes, $errJson, [System.Text.UTF8Encoding]::new($false))",
            "        }",
            "      } elseif ($remoteRes) {",
            "        $errJson = ConvertTo-Json -InputObject @{ ok = $false; error = ('Script not found: ' + $sp) } -Compress",
            "        [System.IO.File]::WriteAllText($remoteRes, $errJson, [System.Text.UTF8Encoding]::new($false))",
            "      }",
            "    } elseif ($t -eq 'extract_icon') {",
            "      $outPng = [string]$c.out_png",
            "      $icoTarget = [string]$c.target",
            "      $icoLnk = [string]$c.lnk",
            "      if ($outPng) {",
            "        try {",
            "          Add-Type -AssemblyName System.Drawing",
            "          $icoPath = if ($icoTarget) { [Environment]::ExpandEnvironmentVariables($icoTarget).Trim('\"') } else { '' }",
            "          if ($icoPath -and -not (Test-Path -LiteralPath $icoPath) -and ($icoPath -notlike '*\\*')) {",
            "            $cmdObj = Get-Command $icoPath -ErrorAction SilentlyContinue | Select-Object -First 1",
            "            if ($cmdObj -and $cmdObj.Source -and (Test-Path -LiteralPath $cmdObj.Source)) { $icoPath = [string]$cmdObj.Source }",
            "            elseif (Test-Path -LiteralPath (Join-Path $env:WINDIR ('System32\\' + $icoPath))) { $icoPath = Join-Path $env:WINDIR ('System32\\' + $icoPath) }",
            "            elseif (Test-Path -LiteralPath (Join-Path $env:WINDIR $icoPath)) { $icoPath = Join-Path $env:WINDIR $icoPath }",
            "          }",
            "          if ((-not $icoPath -or -not (Test-Path -LiteralPath $icoPath)) -and $icoLnk -and (Test-Path -LiteralPath $icoLnk)) {",
            "            $wsI = New-Object -ComObject WScript.Shell",
            "            $scI = $wsI.CreateShortcut($icoLnk)",
            "            $loc = [string]$scI.IconLocation",
            "            if ($loc) {",
            "              $cand = [Environment]::ExpandEnvironmentVariables(($loc -split ',')[0].Trim().Trim('\"'))",
            "              if ($cand -and (Test-Path -LiteralPath $cand)) { $icoPath = $cand }",
            "            }",
            "            if ((-not $icoPath -or -not (Test-Path -LiteralPath $icoPath)) -and $scI.TargetPath) {",
            "              $cand2 = [Environment]::ExpandEnvironmentVariables(([string]$scI.TargetPath).Trim('\"'))",
            "              if ($cand2 -and (Test-Path -LiteralPath $cand2)) { $icoPath = $cand2 }",
            "            }",
            "          }",
            "          if ($icoPath -and (Test-Path -LiteralPath $icoPath)) {",
            "            $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($icoPath)",
            "            if ($ico) {",
            "              $bmp = $ico.ToBitmap()",
            "              $bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)",
            "              $bmp.Dispose(); $ico.Dispose()",
            "            }",
            "          }",
            "        } catch { }",
            "      }",
            "    } elseif ($t -eq 'identify_window') {",
            "      $outJson = [string]$c.out_json",
            "      $outPng = [string]$c.out_png",
            "      $wantTitle = ([string]$c.title).Trim()",
            "      if ($outJson) {",
            "        try {",
            "          $procs = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle })",
            "          $picked = $null",
            "          if ($wantTitle) {",
            "            $picked = $procs | Where-Object { $_.MainWindowTitle -eq $wantTitle } | Select-Object -First 1",
            "            if (-not $picked) { $picked = $procs | Where-Object { $_.MainWindowTitle -like ('*' + $wantTitle + '*') -or $wantTitle -like ('*' + $_.MainWindowTitle + '*') } | Select-Object -First 1 }",
            "          }",
            "          if (-not $picked -and $procs.Count -gt 0) { $picked = $procs | Select-Object -First 1 }",
            "          $res = @{ found = $false; name = ''; exe = ''; title = ''; has_icon = $false }",
            "          if ($picked) {",
            "            $exe = ''",
            "            try { $exe = [string]$picked.MainModule.FileName } catch { }",
            "            if (-not $exe) {",
            "              try { $cim = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $picked.Id); if ($cim -and $cim.ExecutablePath) { $exe = [string]$cim.ExecutablePath } } catch { }",
            "            }",
            "            $friendly = ''",
            "            if ($exe -and (Test-Path -LiteralPath $exe)) {",
            "              try { $vi = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($exe); if ($vi.FileDescription) { $friendly = $vi.FileDescription.Trim() } elseif ($vi.ProductName) { $friendly = $vi.ProductName.Trim() } } catch { }",
            "            }",
            "            if (-not $friendly) { $friendly = [string]$picked.ProcessName }",
            "            $hasIco = $false",
            "            if ($outPng -and $exe -and (Test-Path -LiteralPath $exe)) {",
            "              try {",
            "                Add-Type -AssemblyName System.Drawing",
            "                $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($exe)",
            "                if ($ico) {",
            "                  $bmp = $ico.ToBitmap()",
            "                  $bmp.Save($outPng, [System.Drawing.Imaging.ImageFormat]::Png)",
            "                  $bmp.Dispose(); $ico.Dispose(); $hasIco = $true",
            "                }",
            "              } catch { }",
            "            }",
            "            $res = @{ found = $true; name = $friendly; exe = $exe; title = [string]$picked.MainWindowTitle; proc = [string]$picked.ProcessName; has_icon = $hasIco }",
            "          }",
            "          [System.IO.File]::WriteAllText($outJson, (ConvertTo-Json -InputObject $res -Depth 3), [System.Text.UTF8Encoding]::new($false))",
            "        } catch { }",
            "      }",
            "    } elseif ($t -eq 'shutdown') {",
            "      Start-Process conhost.exe -ArgumentList '--headless shutdown.exe /s /t 0 /f' -WindowStyle Hidden",
            "      exit 0",
            "    }",
            "  } catch { }",
            "}",
            "",
            "[System.IO.File]::WriteAllText($ready, $readyToken, [System.Text.UTF8Encoding]::new($false))",
            "$script:drivesMapped = $false",
            "",
            "$missing = 0",
            "while ($true) {",
            "  if (-not (Test-Path -LiteralPath $ipc)) {",
            "    $missing++; if ($missing -ge 20) { break }; Start-Sleep -Milliseconds 150; continue",
            "  }",
            "  $missing = 0",
            "  if (Test-Path -LiteralPath $stop) { Remove-Item -LiteralPath $stop -Force -ErrorAction SilentlyContinue; break }",
            "  if (Test-Path -LiteralPath $sidFile) {",
            "    try { if ([System.IO.File]::ReadAllText($sidFile, [System.Text.UTF8Encoding]::new($false)).Trim() -ne $sid) { break } } catch {}",
            "  }",
            "  $files = Get-ChildItem -LiteralPath $inbox -Filter '*.json' -File | Sort-Object Name",
            "  foreach ($f in $files) {",
            "    try {",
            "      $raw = [System.IO.File]::ReadAllText($f.FullName, [System.Text.UTF8Encoding]::new($false))",
            "      Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue",
            "      if ($raw) { $obj = ConvertFrom-Json $raw; Invoke-MbCmd $obj }",
            "    } catch { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue }",
            "  }",
            "  if ($script:pendingScripts.Count -gt 0) {",
            "    $stillPending = New-Object System.Collections.ArrayList",
            "    foreach ($job in $script:pendingScripts) {",
            "      try {",
            "        if ($job.remoteStatus -and (Test-Path -LiteralPath $job.localStatus)) {",
            "          $stTxt = [System.IO.File]::ReadAllText($job.localStatus, [System.Text.UTF8Encoding]::new($false)).Trim()",
            "          if ($stTxt -and $stTxt -ne $job.lastStatus) {",
            "            $job.lastStatus = $stTxt",
            "            [System.IO.File]::WriteAllText($job.remoteStatus, $stTxt, [System.Text.UTF8Encoding]::new($false))",
            "          }",
            "        }",
            "        if (Test-Path -LiteralPath $job.localResult) {",
            "          $resTxt = [System.IO.File]::ReadAllText($job.localResult, [System.Text.UTF8Encoding]::new($false))",
            "          if ($resTxt) {",
            "            [System.IO.File]::WriteAllText($job.remoteResult, $resTxt, [System.Text.UTF8Encoding]::new($false))",
            "            continue",
            "          }",
            "        }",
            "        if ($job.proc.HasExited) {",
            "          if (Test-Path -LiteralPath $job.localResult) {",
            "            $resTxt = [System.IO.File]::ReadAllText($job.localResult, [System.Text.UTF8Encoding]::new($false))",
            "            [System.IO.File]::WriteAllText($job.remoteResult, $resTxt, [System.Text.UTF8Encoding]::new($false))",
            "          } else {",
            "            $exitJson = ConvertTo-Json -InputObject @{ ok = $false; error = ('Elevated script exited (code ' + $job.proc.ExitCode + ') without writing a result.') } -Compress",
            "            [System.IO.File]::WriteAllText($job.remoteResult, $exitJson, [System.Text.UTF8Encoding]::new($false))",
            "          }",
            "          continue",
            "        }",
            "      } catch { }",
            "      [void]$stillPending.Add($job)",
            "    }",
            "    $script:pendingScripts = $stillPending",
            "  }",
            "  if (-not $script:drivesMapped) {",
            "    $script:drivesMapped = $true",
            "    try {",
            "      $net = New-Object -ComObject WScript.Network",
            "      if (-not (Test-Path 'Z:\\') -and (Test-Path '\\\\tsclient\\LinuxHome')) { $net.MapNetworkDrive('Z:', '\\\\tsclient\\LinuxHome', $false) }",
            "      if (-not (Test-Path 'U:\\') -and (Test-Path '\\\\tsclient\\USBDrives')) { $net.MapNetworkDrive('U:', '\\\\tsclient\\USBDrives', $false) }",
            "    } catch { }",
            "    try {",
            "      $outDir = Join-Path $ipc ('outbox_' + $sid)",
            "      if (-not (Test-Path -LiteralPath $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }",
            "      $vfsSvc = Get-Service -Name 'VirtioFsSvc' -ErrorAction SilentlyContinue",
            "      $vfsOk = [bool]($vfsSvc -and $vfsSvc.Status -eq 'Running')",
            "      $evPath = Join-Path $outDir ('0000_virtiofs_' + [guid]::NewGuid().ToString('N').Substring(0,8) + '.json')",
            "      $evJson = ConvertTo-Json -InputObject @{ type = 'virtiofs_status'; active = $vfsOk; installed = [bool]($vfsSvc -ne $null) } -Compress",
            "      [System.IO.File]::WriteAllText($evPath, $evJson, [System.Text.UTF8Encoding]::new($false))",
            "    } catch { }",
            "  }",
            "  if ($script:settingsGuard -gt 0) {",
            "    $script:settingsGuard--",
            "    try { [void][MbWin]::EnsureSettingsSize() } catch { }",
            "  }",
            "  Start-Sleep -Milliseconds 150",
            "}",
            "",
        ]
    )


def _handle_coherence_outbox_event(vm: VMProfile, event: dict) -> None:
    """Safely execute reverse Windows -> Linux Coherence events (URL, folder, toast, virtiofs status)."""
    ev_type = str(event.get("type") or "").strip().lower()
    if ev_type == "open_url":
        url = str(event.get("url") or "").strip()
        if url.lower().startswith(("https://", "http://")):
            opener = shutil.which("xdg-open") or shutil.which("aegis")
            if opener:
                try:
                    subprocess.Popen([opener, url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
                except OSError:
                    pass
    elif ev_type == "open_folder":
        raw_path = str(event.get("path") or "").strip()
        if not raw_path:
            return
        home = Path.home().resolve()
        scoped = _get_scoped_share(vm)
        target: Optional[Path] = None
        if raw_path.lower().startswith("z:\\") or raw_path.lower().startswith("z:/"):
            cand = (home / raw_path[3:].lstrip("\\/").replace("\\", "/")).resolve()
            if cand.is_relative_to(home) and cand.exists():
                target = cand
        elif raw_path.lower().startswith("\\\\tsclient\\linuxhome\\"):
            cand = (home / raw_path[21:].replace("\\", "/")).resolve()
            if cand.is_relative_to(home) and cand.exists():
                target = cand
        elif scoped and raw_path.lower().startswith("\\\\tsclient\\scopedfile\\"):
            cand = (scoped / raw_path[22:].replace("\\", "/")).resolve()
            if cand.is_relative_to(scoped) and cand.exists():
                target = cand
        if target is not None:
            folder = target if target.is_dir() else target.parent
            opener = shutil.which("xdg-open")
            if opener:
                try:
                    subprocess.Popen([opener, str(folder)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
                except OSError:
                    pass
    elif ev_type == "notify":
        title = str(event.get("title") or "Windows").strip()[:120]
        body = str(event.get("body") or "").strip()[:300]
        if body and shutil.which("notify-send"):
            try:
                subprocess.Popen(
                    ["notify-send", "-a", f"Mockingbird ({vm.name})", title, body],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            except OSError:
                pass
    elif ev_type == "virtiofs_status":
        marker = vm.vm_dir / ".virtiofs_verified"
        try:
            marker.write_text(
                json.dumps(
                    {
                        "active": bool(event.get("active")),
                        "installed": bool(event.get("installed")),
                        "ts": int(time.time()),
                    }
                ),
                encoding="utf-8",
            )
        except OSError:
            pass


def _start_coherence_outbox_watcher(vm: VMProfile, sid: str) -> None:
    """Background daemon polling outbox_<sid>/ for reverse Windows -> Linux events."""
    outbox = vm.coherence_ipc_dir / f"outbox_{sid}"
    sid_file = vm.coherence_ipc_dir / "session.id"
    outbox.mkdir(parents=True, exist_ok=True)

    def _poll() -> None:
        while True:
            try:
                if not sid_file.is_file():
                    break
                cur_sid = sid_file.read_text(encoding="utf-8").strip()
                if cur_sid != sid:
                    break
                if outbox.is_dir():
                    for f in sorted(outbox.glob("*.json")):
                        try:
                            raw = f.read_text(encoding="utf-8", errors="ignore")
                            f.unlink(missing_ok=True)
                            if raw:
                                obj = json.loads(raw)
                                if isinstance(obj, dict):
                                    _handle_coherence_outbox_event(vm, obj)
                        except Exception:
                            try:
                                f.unlink(missing_ok=True)
                            except OSError:
                                pass
            except Exception:
                break
            time.sleep(0.35)

    threading.Thread(target=_poll, daemon=True, name=f"mb-outbox-{vm.id[:8]}").start()


def _dispatch_via_coherence_bridge(
    vm: VMProfile,
    payload: dict,
    title: str = "Mockingbird Coherence",
    use_conhost: bool = True,
    force_respawn: bool = False,
    prefer_nla: bool = False,
    compat_only: bool = False,
) -> None:
    """Deliver a command into the VM's persistent multi-app Coherence Session Host (spawning one if needed)."""
    import base64

    freerdp = find_freerdp_bin()
    if not freerdp:
        raise VMError("FreeRDP (xfreerdp3 / xfreerdp) is required for Windows Coherence Mode. Install it in Host & Settings.")

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.35)

    with _COHERENCE_LOCK:
        if not force_respawn:
            # 1. Fast path: live Coherence Session Host already running -> <150ms launch!
            if is_coherence_host_alive(vm):
                if _send_coherence_command(vm, payload, wait_ack_sec=2.5):
                    return

            # 2. If host was just launched by another thread, wait briefly for its ready handshake
            if _is_coherence_host_proc_alive(vm):
                deadline = time.monotonic() + 6.0
                while time.monotonic() < deadline and _is_coherence_host_proc_alive(vm):
                    if is_coherence_host_alive(vm):
                        if _send_coherence_command(vm, payload, wait_ack_sec=2.5):
                            return
                        break
                    time.sleep(0.15)

        # 3. Ask any live older host.ps1 to exit cleanly before disconnecting FreeRDP
        if _is_coherence_host_proc_alive(vm):
            _signal_coherence_host_stop(vm)
            time.sleep(0.45)

        # Cleanly disconnect any stale Full-Desktop or dead Coherence client and start fresh Session Host
        disconnect_vm_display_clients(vm, spice=True, rdp=True)

        ipc = vm.coherence_ipc_dir
        ipc.mkdir(parents=True, exist_ok=True)
        for stale in ("stop", "ready", "host.pid", "session.id", "host.ps1.err", "host_error.txt"):
            try:
                (ipc / stale).unlink(missing_ok=True)
            except OSError:
                pass
        for stale_stop in ipc.glob("stop_*"):
            try:
                stale_stop.unlink(missing_ok=True)
            except OSError:
                pass
        for old_inbox in ipc.glob("inbox_*"):
            try:
                shutil.rmtree(old_inbox, ignore_errors=True)
            except OSError:
                pass
        for old_outbox in ipc.glob("outbox_*"):
            try:
                shutil.rmtree(old_outbox, ignore_errors=True)
            except OSError:
                pass

        sid = uuid.uuid4().hex
        # Session-scoped inbox/outbox guarantees no legacy zombie host.ps1 can steal commands!
        inbox = ipc / f"inbox_{sid}"
        inbox.mkdir(parents=True, exist_ok=True)
        outbox = ipc / f"outbox_{sid}"
        outbox.mkdir(parents=True, exist_ok=True)

        # Pre-queue the initial command in inbox_<sid>/ BEFORE FreeRDP connects so Windows launches it immediately on ready!
        init_cmd = inbox / f"0000_{uuid.uuid4().hex[:8]}.json"
        init_cmd.write_text(json.dumps(payload), encoding="utf-8")

        (ipc / "session.id").write_text(sid, encoding="utf-8")
        # Write full bridge script to \\tsclient\MockingbirdIPC\host.ps1 so the RemoteApp
        # command line stays under 500 chars and never hits Windows' TS_RAIL_ORDER_EXEC limit!
        (ipc / "host.ps1").write_text(_build_coherence_host_ps(sid), encoding="utf-8")

        bootstrap_ps = (
            "$p='\\\\tsclient\\MockingbirdIPC\\host.ps1';"
            "for($i=0;$i -lt 120 -and !(Test-Path $p);$i++){sleep -m 250};"
            "try{iex([IO.File]::ReadAllText($p))}catch{\"$_\"|sc \"$p.err\"}"
        )
        encoded = base64.b64encode(bootstrap_ps.encode("utf-16-le")).decode("ascii")

        if use_conhost:
            # Launch via conhost.exe --headless (a windowless GUI host that bypasses Windows
            # Terminal delegation) so PowerShell NEVER pops up or flashes on the Linux desktop.
            pid = _spawn_freerdp_remoteapp(
                vm,
                freerdp,
                program="C:\\Windows\\System32\\conhost.exe",
                args=f"--headless powershell.exe -NoP -EP Bypass -W Hidden -Enc {encoded}",
                title=title or "Mockingbird Coherence",
                prefer_nla=prefer_nla,
                compat_only=compat_only,
            )
        else:
            # Direct PowerShell RemoteApp fallback (used if Windows ignores headless conhost.exe)
            pid = _spawn_freerdp_remoteapp(
                vm,
                freerdp,
                program="C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
                args=f"-NoP -EP Bypass -W Hidden -Enc {encoded}",
                title=title or "Mockingbird Coherence",
                prefer_nla=prefer_nla,
                compat_only=compat_only,
            )
        (ipc / "host.pid").write_text(str(pid), encoding="utf-8")
        _start_coherence_outbox_watcher(vm, sid)


def _record_last_coherence_launch(vm: VMProfile, name: str, kind: str, payload: dict) -> None:
    """Save a small breadcrumb of the latest Coherence app launch so Dock Pin-to-Dock can identify it accurately."""
    try:
        vm.coherence_ipc_dir.mkdir(parents=True, exist_ok=True)
        (vm.coherence_ipc_dir / "last_launch.json").write_text(
            json.dumps({"name": name, "kind": kind, "payload": payload, "ts": time.time()}),
            encoding="utf-8",
        )
    except OSError:
        pass


def launch_windows_program_coherence(vm: VMProfile, program: str, args: str = "", title: str = "") -> None:
    app_title = title or Path(program).name
    _record_last_coherence_launch(
        vm,
        name=app_title,
        kind="quick",
        payload={"program": program, "args": args, "title": app_title},
    )
    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "launch",
            "program": program,
            "args": args,
            "workdir": "",
            "lnk": "",
        },
        title=app_title,
    )


def launch_windows_file_in_coherence(vm: VMProfile, local_file: Path) -> None:
    """Launch any Windows .exe, .msi, .bat, .cmd, .lnk, or document seamlessly via Coherence."""
    win_path = linux_path_to_tsclient(local_file, vm=vm)
    ext = local_file.suffix.lower()

    # Stage installers locally onto Windows NTFS so UAC, SYSTEM installer services (e.g. Office 365
    # Click-to-Run), and msiexec never fail trying to read from a \\tsclient UNC network share.
    stage_locally = ext == ".msi"
    if ext == ".exe":
        low_name = local_file.name.lower()
        parent_low = local_file.parent.name.lower()
        looks_like_installer = any(
            tok in low_name
            for tok in ("setup", "install", "office", "bootstrap", "downloader", "websetup", "redist", "update")
        )
        in_common_drop_dir = parent_low in ("downloads", "desktop", "tmp", "temp")
        if looks_like_installer or in_common_drop_dir:
            stage_locally = True
        else:
            try:
                has_sibling_dll = any(
                    sibling.suffix.lower() == ".dll"
                    for sibling in local_file.parent.iterdir()
                    if sibling.is_file()
                )
                stage_locally = not has_sibling_dll
            except Exception:
                stage_locally = True

    # Automatically take a rolling safety snapshot before installing Windows software (non-blocking if stopped/supported)
    if stage_locally and not is_vm_running(vm):
        try:
            ensure_safety_snapshot(vm, reason="auto-pre-install")
        except Exception:
            pass

    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "launch_file",
            "win_path": win_path,
            "stage_locally": stage_locally,
            "name": local_file.name,
            "ext": ext,
        },
        title=local_file.name,
    )


def write_coherence_setup_reg(dest_dir: Optional[Path] = None) -> Path:
    """Generate a 1-click Windows .reg file enabling RemoteApp Coherence & 60 FPS Graphics Pipeline inside Windows."""
    target_dir = dest_dir or Path.home()
    out_file = target_dir / "Enable-Mockingbird-Coherence.reg"
    content = (
        "Windows Registry Editor Version 5.00\r\n"
        "\r\n"
        "; Mockingbird Coherence Mode — Enables seamless RemoteApp windows on Goshawk OS\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList]\r\n"
        '"fDisabledAllowList"=dword:00000001\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server]\r\n"
        '"fDenyTSConnections"=dword:00000000\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp]\r\n"
        '"UserAuthentication"=dword:00000000\r\n'
        "\r\n"
        "; Allow UAC installer prompts to render & accept mouse clicks inside RemoteApp windows & share redirected drives\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System]\r\n"
        '"PromptOnSecureDesktop"=dword:00000000\r\n'
        '"EnableUIADesktopToggle"=dword:00000001\r\n'
        '"EnableLinkedConnections"=dword:00000001\r\n'
        "\r\n"
        "; Enable smooth 60 FPS RDP Graphics Pipeline / AVC444 encoding for Coherence windows\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services]\r\n"
        '"AVC444ModePreferred"=dword:00000001\r\n'
        '"AVCHardwareEncodePreferred"=dword:00000001\r\n'
        '"bEnumerateHWBeforeSW"=dword:00000001\r\n'
        '"GraphicsProfile"=dword:00000002\r\n'
        '"fEnableVirtualizedGraphics"=dword:00000001\r\n'
    )
    out_file.write_text(content, encoding="utf-8")
    return out_file


# ---------------------------------------------------------------------------
# Default XDG File Handler Registration (for Windows .exe / .msi / .bat / .lnk)
# ---------------------------------------------------------------------------

def is_mockingbird_default_for_windows_files() -> bool:
    xdg_mime = shutil.which("xdg-mime")
    if xdg_mime:
        try:
            res = subprocess.run(
                [xdg_mime, "query", "default", "application/x-ms-dos-executable"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if res.returncode == 0 and res.stdout.strip() == "mockingbird.desktop":
                return True
        except Exception:
            pass
    mimeapps = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "mimeapps.list"
    if mimeapps.is_file():
        text = mimeapps.read_text(encoding="utf-8", errors="ignore")
        return "application/x-ms-dos-executable=mockingbird.desktop" in text
    return False


def set_default_windows_file_handler(enable: bool) -> tuple[bool, str]:
    """Register or unregister mockingbird.desktop as default handler for Windows files."""
    if enable and not get_windows_vms():
        return False, "Install or add at least one Windows VM in Mockingbird before setting it as the default Windows file handler."

    target_desktop = "mockingbird.desktop" if enable else "apexos-exe-helper.desktop"
    xdg_mime = shutil.which("xdg-mime")

    if xdg_mime:
        for mime in WINDOWS_MIME_TYPES:
            subprocess.run([xdg_mime, "default", target_desktop, mime], capture_output=True)

    # Ensure both [Default Applications] and [Added Associations] list target_desktop first
    # (KDE Plasma 6 / Dolphin checks ~/.config/mimeapps.list and legacy ~/.local/share/applications/mimeapps.list)
    other_desktop = "apexos-exe-helper.desktop" if enable else "mockingbird.desktop"
    cfg_dir = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
    cfg_dir.mkdir(parents=True, exist_ok=True)
    mimeapps_targets = [cfg_dir / "mimeapps.list"]
    legacy_mimeapps = (
        Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
        / "applications"
        / "mimeapps.list"
    )
    if legacy_mimeapps.is_file():
        mimeapps_targets.append(legacy_mimeapps)

    for mimeapps in mimeapps_targets:
        lines = mimeapps.read_text(encoding="utf-8", errors="ignore").splitlines() if mimeapps.is_file() else []
        out_lines: list[str] = []
        section = ""
        seen_defaults: set[str] = set()
        seen_added: set[str] = set()
        for ln in lines:
            stripped = ln.strip()
            if stripped.startswith("[") and stripped.endswith("]"):
                if section == "[Default Applications]":
                    for m in WINDOWS_MIME_TYPES:
                        if m not in seen_defaults:
                            out_lines.append(f"{m}={target_desktop}")
                elif section == "[Added Associations]":
                    for m in WINDOWS_MIME_TYPES:
                        if m not in seen_added:
                            out_lines.append(f"{m}={target_desktop};{other_desktop};")
                section = stripped
                out_lines.append(ln)
                continue
            matched = next((m for m in WINDOWS_MIME_TYPES if stripped.startswith(f"{m}=")), None)
            if matched and section == "[Default Applications]":
                if matched not in seen_defaults:
                    out_lines.append(f"{matched}={target_desktop}")
                    seen_defaults.add(matched)
                continue
            if matched and section == "[Added Associations]":
                if matched not in seen_added:
                    out_lines.append(f"{matched}={target_desktop};{other_desktop};")
                    seen_added.add(matched)
                continue
            out_lines.append(ln)
        if section == "[Default Applications]":
            for m in WINDOWS_MIME_TYPES:
                if m not in seen_defaults:
                    out_lines.append(f"{m}={target_desktop}")
        elif section == "[Added Associations]":
            for m in WINDOWS_MIME_TYPES:
                if m not in seen_added:
                    out_lines.append(f"{m}={target_desktop};{other_desktop};")
        if not seen_defaults and "[Default Applications]" not in [l.strip() for l in out_lines]:
            out_lines.append("")
            out_lines.append("[Default Applications]")
            for m in WINDOWS_MIME_TYPES:
                out_lines.append(f"{m}={target_desktop}")
        mimeapps.write_text("\n".join(out_lines).rstrip() + "\n", encoding="utf-8")

    # Refresh KDE Plasma 6 service cache immediately
    for tool in ("kbuildsycoca6", "update-desktop-database"):
        tbin = shutil.which(tool)
        if tbin:
            if tool == "update-desktop-database":
                app_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
                if app_dir.is_dir():
                    subprocess.run([tbin, str(app_dir)], capture_output=True)
            else:
                subprocess.run([tbin, "--noincremental"], capture_output=True)

    settings = load_settings()
    settings.default_for_windows_files = enable
    save_settings(settings)

    if enable:
        return True, "Mockingbird is now the default app for Windows files (.exe, .msi, .bat, .cmd, .lnk)."
    return True, "Restored Goshawk OS Windows App Helper as the default handler for Windows files."


# ---------------------------------------------------------------------------
# Monotone Symbolic Tray Icon & Coherence Windows Start Menu Dock Integration
# ---------------------------------------------------------------------------

WINDOWS_START_DESKTOP_ID = "mockingbird-windows-start.desktop"
WINDOWS_START_LAUNCHER_URL = f"applications:{WINDOWS_START_DESKTOP_ID}"

MOCKINGBIRD_SYMBOLIC_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
  <defs>
    <style id="current-color-scheme" type="text/css">
      .ColorScheme-Text { color:#eff0f1; }
    </style>
  </defs>
  <!-- Twin Parallels-inspired Coherence bars (monotone) -->
  <rect x="2.5" y="4" width="2.4" height="14" rx="1.2" fill="currentColor" class="ColorScheme-Text"/>
  <rect x="6.4" y="4" width="2.4" height="14" rx="1.2" fill="currentColor" class="ColorScheme-Text" fill-opacity="0.72"/>
  <!-- Stylized soaring Mockingbird silhouette (monotone) -->
  <path d="M 5.4 14.9 C 8.4 9.0 13.0 5.6 19.6 6.4 C 17.3 8.8 16.4 10.6 16.0 12.9 C 13.5 14.0 10.0 15.0 5.4 14.9 Z" fill="currentColor" class="ColorScheme-Text"/>
  <path d="M 9.6 17.0 C 12.7 15.1 15.8 14.8 19.3 15.9 C 16.7 17.9 12.8 18.5 9.6 17.0 Z" fill="currentColor" class="ColorScheme-Text" fill-opacity="0.82"/>
</svg>
"""

WINDOWS_START_ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="winBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="winPaneA" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#60A5FA"/>
      <stop offset="100%" stop-color="#38BDF8"/>
    </linearGradient>
    <linearGradient id="winPaneB" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0EA5E9"/>
    </linearGradient>
    <linearGradient id="winPaneC" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
    <linearGradient id="winRim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect x="4" y="5.5" width="56" height="56" rx="13" ry="13" fill="#000000" fill-opacity="0.24"/>
  <rect x="4" y="4" width="56" height="56" rx="13" ry="13" fill="url(#winBg)"/>
  <rect x="15" y="15" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneA)"/>
  <rect x="33.5" y="15" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneB)"/>
  <rect x="15" y="33.5" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneB)"/>
  <rect x="33.5" y="33.5" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneC)"/>
  <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" ry="12.5" fill="none" stroke="url(#winRim)" stroke-width="1"/>
</svg>
"""


def _mockingbird_exec_path() -> str:
    for candidate in (
        "/usr/local/bin/mockingbird",
        str(Path.home() / ".local/bin/mockingbird"),
    ):
        if Path(candidate).is_file():
            return candidate
    return shutil.which("mockingbird") or "/usr/local/bin/mockingbird"


def _windows_start_exec_path() -> str:
    for candidate in (
        "/usr/local/bin/mockingbird-windows-start",
        str(Path.home() / ".local/bin/mockingbird-windows-start"),
    ):
        if Path(candidate).is_file():
            return candidate
    # Create user wrapper if only main mockingbird exists
    local_bin = Path.home() / ".local/bin"
    local_bin.mkdir(parents=True, exist_ok=True)
    wrapper = local_bin / "mockingbird-windows-start"
    mb_exec = _mockingbird_exec_path()
    wrapper.write_text(
        f"#!/usr/bin/env bash\nexec \"{mb_exec}\" --windows-start \"$@\"\n",
        encoding="utf-8",
    )
    os.chmod(wrapper, 0o755)
    return str(wrapper)


def ensure_windows_start_desktop_entry() -> Path:
    """Ensure the Windows Start Menu .desktop launcher and icons exist in XDG user paths."""
    data_home = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
    apps_dir = data_home / "applications"
    apps_dir.mkdir(parents=True, exist_ok=True)

    # Ensure both icons exist in user hicolor theme so existing installs work immediately
    win_icon_path = data_home / "icons/hicolor/scalable/apps/mockingbird-windows-start.svg"
    sym_icon_path = data_home / "icons/hicolor/scalable/status/mockingbird-symbolic.svg"
    changed = False
    for target_path, svg_data in (
        (win_icon_path, WINDOWS_START_ICON_SVG),
        (sym_icon_path, MOCKINGBIRD_SYMBOLIC_SVG),
    ):
        if not target_path.is_file():
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_text(svg_data, encoding="utf-8")
            changed = True

    exec_bin = _windows_start_exec_path()
    desktop_path = apps_dir / WINDOWS_START_DESKTOP_ID
    desktop_content = (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Windows Start Menu\n"
        "GenericName=Windows Apps (Mockingbird Coherence)\n"
        "Comment=Browse and launch Windows Start Menu apps seamlessly from the Goshawk dock\n"
        f"Exec={exec_bin}\n"
        "Icon=mockingbird-windows-start\n"
        "Terminal=false\n"
        "NoDisplay=false\n"
        "Categories=System;Utility;\n"
        "Keywords=windows;start;menu;mockingbird;coherence;apps;\n"
        "StartupNotify=false\n"
        "StartupWMClass=mockingbird-windows-start\n"
    )
    if not desktop_path.is_file() or desktop_path.read_text(encoding="utf-8", errors="ignore") != desktop_content:
        desktop_path.write_text(desktop_content, encoding="utf-8")
        changed = True

    if changed:
        kbuild = shutil.which("kbuildsycoca6") or shutil.which("kbuildsycoca5")
        if kbuild:
            try:
                subprocess.run(
                    [kbuild],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=6,
                )
            except Exception:
                pass
    return desktop_path


WINDOWS_START_PLASMOID_ID = "org.goshawk.windowsstart"


def _patch_plasma_appletsrc_order(panel_id: int, win_id: int, task_id: int) -> bool:
    """Safely update AppletOrder in plasma-org.kde.plasma.desktop-appletsrc so win_id is right after task_id."""
    cfg_dir = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
    rc_path = cfg_dir / "plasma-org.kde.plasma.desktop-appletsrc"
    if not rc_path.is_file():
        return False
    try:
        lines = rc_path.read_text(encoding="utf-8", errors="ignore").splitlines(keepends=True)
    except OSError:
        return False

    target_header = f"[Containments][{panel_id}][General]"
    in_section = False
    section_idx = -1
    order_line_idx = -1
    for i, ln in enumerate(lines):
        st = ln.strip()
        if st.startswith("[") and st.endswith("]"):
            in_section = st == target_header
            if in_section:
                section_idx = i
        elif in_section and st.startswith("AppletOrder="):
            order_line_idx = i
            break

    if section_idx < 0:
        return False

    win_s, task_s = str(win_id), str(task_id)
    if order_line_idx >= 0:
        raw = lines[order_line_idx].split("=", 1)[1].strip()
        order = [tok for tok in raw.split(";") if tok]
    else:
        order = []

    if task_s not in order:
        return False

    new_order = [tok for tok in order if tok != win_s]
    t_idx = new_order.index(task_s)
    new_order.insert(t_idx + 1, win_s)
    if new_order == order:
        return False

    new_line = f"AppletOrder={';'.join(new_order)}\n"
    if order_line_idx >= 0:
        lines[order_line_idx] = new_line
    else:
        lines.insert(section_idx + 1, new_line)

    tmp = rc_path.with_suffix(".mockingbird.tmp")
    tmp.write_text("".join(lines), encoding="utf-8")
    os.replace(tmp, rc_path)
    return True


def _reload_plasmashell_safely() -> None:
    """Restart Plasma 6 shell cleanly so updated panel AppletOrder and QML widgets take effect immediately."""
    systemctl = shutil.which("systemctl")
    if systemctl:
        try:
            r = subprocess.run(
                [systemctl, "--user", "restart", "plasma-plasmashell.service"],
                capture_output=True,
                text=True,
                timeout=12,
            )
            if r.returncode == 0:
                return
        except Exception:
            pass
    kquit = shutil.which("kquitapp6") or shutil.which("kquitapp5")
    pshell = shutil.which("plasmashell")
    if kquit and pshell:
        try:
            subprocess.run([kquit, "plasmashell"], capture_output=True, timeout=5)
            time.sleep(0.5)
            subprocess.Popen(
                [pshell, "--replace"],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                close_fds=True,
                start_new_session=True,
            )
        except Exception:
            pass


def _run_plasma_windows_start_script(want_pin: Optional[bool], reload_if_moved: bool = False) -> bool:
    """Add, reposition, or remove org.goshawk.windowsstart on Goshawk's dock panel.

    When present/added, places org.goshawk.windowsstart immediately to the right of
    Goshawk's Dock Task Manager (org.goshawk.docktasks / icontasks / taskmanager),
    not to the right of the clock.
    Never touches org.goshawk.docktasks or its pinned launchers list.
    """
    ensure_windows_start_desktop_entry()
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return False

    mode_str = "add" if want_pin is True else ("remove" if want_pin is False else "reposition")

    def _eval_js(script: str) -> tuple[bool, str]:
        try:
            res = subprocess.run(
                [
                    qdbus,
                    "org.kde.plasmashell",
                    "/PlasmaShell",
                    "org.kde.PlasmaShell.evaluateScript",
                    script,
                ],
                capture_output=True,
                text=True,
                timeout=6,
            )
            return res.returncode == 0, (res.stdout or "").strip()
        except Exception:
            return False, ""

    # Step 1: Ensure widget exists/removed and find (panelId, winId, taskId, alreadyRightAfterTasks)
    step1_js = (
        f"var PLASMOID = {json.dumps(WINDOWS_START_PLASMOID_ID)};\n"
        f"var MODE = {json.dumps(mode_str)};\n"
        "var allPanels = panels();\n"
        "var dockPanel = null;\n"
        "var taskWidget = null;\n"
        "var existing = [];\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  var ids = p.widgetIds;\n"
        "  for (var j = 0; j < ids.length; ++j) {\n"
        "    var w = p.widgetById(ids[j]);\n"
        "    if (!w) continue;\n"
        "    if (w.type === PLASMOID) {\n"
        "      existing.push({ panel: p, widget: w });\n"
        "    }\n"
        "    if (w.type === 'org.goshawk.docktasks') {\n"
        "      dockPanel = p;\n"
        "      taskWidget = w;\n"
        "    } else if (!dockPanel && (w.type === 'org.kde.plasma.icontasks' || w.type === 'org.kde.plasma.taskmanager')) {\n"
        "      dockPanel = p;\n"
        "      taskWidget = w;\n"
        "    }\n"
        "  }\n"
        "}\n"
        "if (MODE === 'remove') {\n"
        "  for (var k = 0; k < existing.length; ++k) {\n"
        "    existing[k].widget.remove();\n"
        "  }\n"
        "  print(JSON.stringify({ action: 'removed' }));\n"
        "} else if (MODE === 'add' || (MODE === 'reposition' && existing.length > 0)) {\n"
        "  var target = dockPanel || (allPanels.length > 0 ? allPanels[0] : null);\n"
        "  if (target) {\n"
        "    var activeWidget = null;\n"
        "    var addedNow = false;\n"
        "    for (var e = 0; e < existing.length; ++e) {\n"
        "      if (!activeWidget && existing[e].panel.id === target.id) {\n"
        "        activeWidget = existing[e].widget;\n"
        "      } else {\n"
        "        existing[e].widget.remove();\n"
        "      }\n"
        "    }\n"
        "    if (!activeWidget) {\n"
        "      activeWidget = target.addWidget(PLASMOID);\n"
        "      addedNow = true;\n"
        "    }\n"
        "    if (taskWidget && typeof activeWidget.index === 'number' && typeof taskWidget.index === 'number') {\n"
        "      activeWidget.index = taskWidget.index + 1;\n"
        "    }\n"
        "    target.currentConfigGroup = ['General'];\n"
        "    var raw = String(target.readConfig('AppletOrder') || '');\n"
        "    print(JSON.stringify({\n"
        "      action: 'placed',\n"
        "      panelId: target.id,\n"
        "      winId: activeWidget.id,\n"
        "      taskId: taskWidget ? taskWidget.id : -1,\n"
        "      addedNow: addedNow,\n"
        "      appletOrder: raw\n"
        "    }));\n"
        "  }\n"
        "}\n"
    )
    ok, out = _eval_js(step1_js)
    if not ok:
        return False
    if want_pin is False or not out:
        return True

    info = {}
    for line in reversed(out.splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                info = json.loads(line)
                break
            except Exception:
                pass

    panel_id = int(info.get("panelId", -1))
    win_id = int(info.get("winId", -1))
    task_id = int(info.get("taskId", -1))
    if panel_id < 0 or win_id < 0 or task_id < 0:
        return True

    # Let Plasma's async QML onAppletAdded flush AppletOrder first if widget was just added
    if info.get("addedNow"):
        time.sleep(0.45)

    # Step 2: Re-read AppletOrder AFTER onAppletAdded and place win_id strictly after task_id
    step2_js = (
        f"var PANEL_ID = {panel_id};\n"
        f"var WIN_ID = {win_id};\n"
        f"var TASK_ID = {task_id};\n"
        "var allPanels = panels();\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  if (p.id !== PANEL_ID) continue;\n"
        "  var winW = p.widgetById(WIN_ID);\n"
        "  var taskW = p.widgetById(TASK_ID);\n"
        "  if (winW && taskW && typeof winW.index === 'number' && typeof taskW.index === 'number') {\n"
        "    winW.index = taskW.index + 1;\n"
        "  }\n"
        "  p.currentConfigGroup = ['General'];\n"
        "  var raw = String(p.readConfig('AppletOrder') || '');\n"
        "  var order = raw ? raw.split(';').filter(function(x) { return x.length > 0; }) : [];\n"
        "  var wids = p.widgetIds;\n"
        "  for (var n = 0; n < wids.length; ++n) {\n"
        "    var s = String(wids[n]);\n"
        "    if (order.indexOf(s) < 0) order.push(s);\n"
        "  }\n"
        "  var winStr = String(WIN_ID);\n"
        "  var taskStr = String(TASK_ID);\n"
        "  var prevPos = order.indexOf(winStr);\n"
        "  var prevTask = order.indexOf(taskStr);\n"
        "  var alreadyCorrect = (prevTask >= 0 && prevPos === prevTask + 1);\n"
        "  var nextOrder = order.filter(function(x) { return x !== winStr; });\n"
        "  var tIdx = nextOrder.indexOf(taskStr);\n"
        "  if (tIdx >= 0) { nextOrder.splice(tIdx + 1, 0, winStr); } else { nextOrder.push(winStr); }\n"
        "  p.writeConfig('AppletOrder', nextOrder.join(';'));\n"
        "  if (typeof p.reloadConfig === 'function') { p.reloadConfig(); }\n"
        "  print(JSON.stringify({ moved: !alreadyCorrect, order: nextOrder.join(';') }));\n"
        "  break;\n"
        "}\n"
    )
    ok2, out2 = _eval_js(step2_js)
    moved = True
    if ok2 and out2:
        for line in reversed(out2.splitlines()):
            line = line.strip()
            if line.startswith("{") and line.endswith("}"):
                try:
                    moved = bool(json.loads(line).get("moved", True))
                    break
                except Exception:
                    pass

    # On Plasma 6, org.kde.panel's GridLayout only re-reads AppletOrder on containment startup.
    # When reload_if_moved=True (or right after a fresh add), stop plasmashell briefly, ensure
    # plasma-org.kde.plasma.desktop-appletsrc has win_id right after task_id, and restart plasmashell.
    if (reload_if_moved or info.get("addedNow")) and moved:
        systemctl = shutil.which("systemctl")
        kquit = shutil.which("kquitapp6") or shutil.which("kquitapp5")
        if systemctl:
            try:
                subprocess.run([systemctl, "--user", "stop", "plasma-plasmashell.service"], capture_output=True, timeout=8)
                time.sleep(0.4)
                _patch_plasma_appletsrc_order(panel_id, win_id, task_id)
                subprocess.run([systemctl, "--user", "start", "plasma-plasmashell.service"], capture_output=True, timeout=10)
                return True
            except Exception:
                pass
        if kquit:
            try:
                subprocess.run([kquit, "plasmashell"], capture_output=True, timeout=5)
                time.sleep(0.5)
                _patch_plasma_appletsrc_order(panel_id, win_id, task_id)
                _reload_plasmashell_safely()
            except Exception:
                pass
    return True


def set_dock_windows_start_pinned(pinned: bool) -> bool:
    """Safely add (positioned right of dock task manager) or remove org.goshawk.windowsstart."""
    return _run_plasma_windows_start_script(want_pin=bool(pinned), reload_if_moved=False)


def reposition_dock_windows_start_widget(reload_if_moved: bool = True) -> bool:
    """If org.goshawk.windowsstart is already on a panel, move it immediately right of the dock task manager."""
    return _run_plasma_windows_start_script(want_pin=None, reload_if_moved=reload_if_moved)


def apply_mockingbird_plasma_refresh() -> bool:
    """Cleanly stop plasmashell, scrub any broken xfreerdp3 dock launchers on disk, and restart plasmashell so updated QML loads."""
    try:
        reposition_dock_windows_start_widget(reload_if_moved=False)
    except Exception:
        pass
    try:
        cleanup_broken_freerdp_dock_launchers()
    except Exception:
        pass

    systemctl = shutil.which("systemctl")
    if systemctl:
        try:
            r = subprocess.run(
                [systemctl, "--user", "stop", "plasma-plasmashell.service"],
                capture_output=True,
                timeout=8,
            )
            if r.returncode == 0:
                time.sleep(0.45)
                _patch_plasma_appletsrc_clean_freerdp()
                subprocess.run(
                    [systemctl, "--user", "start", "plasma-plasmashell.service"],
                    capture_output=True,
                    timeout=10,
                )
                return True
        except Exception:
            pass

    kquit = shutil.which("kquitapp6") or shutil.which("kquitapp5")
    if kquit:
        try:
            subprocess.run([kquit, "plasmashell"], capture_output=True, timeout=5)
            time.sleep(0.55)
            _patch_plasma_appletsrc_clean_freerdp()
            _reload_plasmashell_safely()
            return True
        except Exception:
            pass

    _patch_plasma_appletsrc_clean_freerdp()
    _reload_plasmashell_safely()
    return True


def vm_windows_apps_path(vm: VMProfile) -> Path:
    return vm.vm_dir / "windows_apps.json"


def load_cached_windows_apps(vm: VMProfile) -> list[dict]:
    path = vm_windows_apps_path(vm)
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        if isinstance(data, list):
            items = [item for item in data if isinstance(item, dict) and item.get("name")]
            if getattr(vm, "coherence_only", False) or getattr(vm, "stripped_app_engine", False):
                return [item for item in items if not _is_windows_system_clutter_app(item)]
            return items
    except Exception:
        pass
    return []


_COHERENCE_ONLY_CLUTTER_RE = re.compile(
    r"(?i)^("
    r"control panel|windows settings|settings|windows tools|administrative tools|"
    r"windows administrative tools|windows powershell.*|powershell.*|command prompt|cmd|terminal|"
    r"task manager|task scheduler|registry editor|regedit|event viewer|"
    r"services|component services|computer management|disk cleanup|"
    r"defragment.*|windows security|windows defender.*|security health.*|system information|"
    r"system configuration|resource monitor|performance monitor|odbc data sources.*|"
    r"iscsi initiator|recovery drive|steps recorder|character map|"
    r"on-screen keyboard|narrator|magnifier|live captions|voice access|"
    r"windows speech recognition|accessibility|ease of access.*|"
    r"quick assist|remote desktop connection|windows backup|windows fax.*|"
    r"windows media player.*|wordpad|notepad|snipping tool|get started|get help|tips|"
    r"feedback hub|cortana|copilot|microsoft store|xbox.*|gaming.*|solitaire.*|"
    r"onedrive|people|maps|weather|news|clock|alarms.*|camera|voice recorder|"
    r"sound recorder|clipchamp|dev home|sticky notes|phone link|your phone|"
    r"family|power automate|mixed reality.*|print management|hyper-v.*|"
    r"windows memory diagnostic|local security policy|themes|personalization|run"
    r")$"
)


def _is_windows_system_clutter_app(app: dict) -> bool:
    name = str(app.get("name") or "").strip()
    cat = str(app.get("category") or "").strip().lower()
    if not name:
        return True
    if _COHERENCE_ONLY_CLUTTER_RE.match(name):
        return True
    if cat in (
        "windows administrative tools",
        "administrative tools",
        "windows tools",
        "windows system",
        "windows accessories",
        "windows ease of access",
        "accessibility",
        "system tools",
        "windows powershell",
        "maintenance",
    ):
        # Allow File Explorer / Paint / Calculator if present, hide all system/tool clutter
        if name.lower() not in ("file explorer", "paint", "calculator"):
            return True
    return False


def sync_windows_start_menu_apps(vm: VMProfile, timeout_sec: int = 35) -> list[dict]:
    """Query the Windows VM's Start Menu shortcuts over Coherence and cache them locally."""
    freerdp = find_freerdp_bin()
    if not freerdp:
        raise VMError("FreeRDP is required to sync Windows Start Menu apps.")

    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    out_path = vm_windows_apps_path(vm)
    prev_mtime = out_path.stat().st_mtime if out_path.is_file() else 0.0
    win_out_path = linux_path_to_tsclient(out_path)

    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "sync_apps",
            "out_path": win_out_path,
        },
        title="Syncing Windows Start Menu",
    )

    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        if out_path.is_file():
            try:
                st = out_path.stat()
                if st.st_mtime > prev_mtime and st.st_size >= 2:
                    apps = load_cached_windows_apps(vm)
                    if apps or st.st_size <= 8:
                        return apps
            except OSError:
                pass
        time.sleep(0.25)

    return load_cached_windows_apps(vm)


def launch_windows_start_app(vm: VMProfile, app: dict) -> None:
    """Launch a synced Windows Start Menu app entry seamlessly via the multi-app Coherence Bridge."""
    name = str(app.get("name") or "Windows App")
    target = str(app.get("target") or "").strip()
    args = str(app.get("args") or "").strip()
    workdir = str(app.get("workdir") or "").strip()
    lnk = str(app.get("lnk") or "").strip()

    if not lnk and not target:
        raise VMError(f"Windows app '{name}' does not have a launch target.")

    _record_last_coherence_launch(vm, name=name, kind="app", payload=dict(app))
    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "launch",
            "program": target,
            "args": args,
            "workdir": workdir,
            "lnk": lnk,
        },
        title=name,
    )


def warm_coherence_session(
    vm: VMProfile,
    timeout_sec: int = 120,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> bool:
    """Start Windows completely unseen (headless) and pre-warm the persistent Coherence Bridge (<150ms app launches)."""
    ready = wait_for_windows_coherence_ready(
        vm,
        timeout_sec=timeout_sec,
        progress_cb=progress_cb,
        cancel_check=cancel_check,
    )
    if not ready:
        return False
    if progress_cb:
        progress_cb(f"Warming unseen Coherence App Engine for '{vm.name}'…")
    _dispatch_via_coherence_bridge(vm, {"type": "noop"}, title="Mockingbird App Engine")
    # Wait briefly for host.ps1 ready handshake so the bridge is hot and instant
    deadline = time.monotonic() + 25.0
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            return False
        if is_coherence_host_alive(vm):
            return True
        time.sleep(0.25)
    return is_rdp_port_open(vm, timeout=0.5)


# ---------------------------------------------------------------------------
# Unseen Login Autostart (~/.config/autostart/mockingbird-unseen.desktop)
# ---------------------------------------------------------------------------

AUTOSTART_UNSEEN_DESKTOP = Path.home() / ".config" / "autostart" / "mockingbird-unseen.desktop"


def set_unseen_autostart_enabled(enabled: bool) -> None:
    if not enabled:
        try:
            AUTOSTART_UNSEEN_DESKTOP.unlink(missing_ok=True)
        except OSError:
            pass
        return
    AUTOSTART_UNSEEN_DESKTOP.parent.mkdir(parents=True, exist_ok=True)
    mb_bin = _mockingbird_exec_path()
    content = (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Mockingbird Unseen Windows App Engine\n"
        "Comment=Silently start Windows Coherence App Engine in the background at login\n"
        f"Exec={mb_bin} --minimized --warm-coherence\n"
        "Icon=mockingbird\n"
        "Terminal=false\n"
        "X-GNOME-Autostart-enabled=true\n"
        "X-KDE-autostart-after=panel\n"
    )
    AUTOSTART_UNSEEN_DESKTOP.write_text(content, encoding="utf-8")


# ---------------------------------------------------------------------------
# qcow2 Safety Snapshots (Offline via qemu-img + Live QMP fallback)
# ---------------------------------------------------------------------------

def list_vm_snapshots(vm: VMProfile) -> list[str]:
    if not vm.disk_path.is_file():
        return []
    qimg = shutil.which("qemu-img")
    if not qimg:
        return []
    try:
        res = subprocess.run(
            [qimg, "snapshot", "-l", str(vm.disk_path)],
            capture_output=True,
            text=True,
            timeout=10,
        )
        if res.returncode != 0:
            return []
        names: list[str] = []
        for line in res.stdout.splitlines()[2:]:
            parts = line.split()
            if len(parts) >= 2 and parts[0].isdigit():
                names.append(parts[1])
        return names
    except Exception:
        return []


def has_vm_snapshot(vm: VMProfile, snap_name: str) -> bool:
    return snap_name in list_vm_snapshots(vm)


def create_vm_snapshot(vm: VMProfile, snap_name: str) -> tuple[bool, str]:
    """Create a qcow2 safety snapshot (offline via qemu-img if stopped, or live via QMP savevm)."""
    if not vm.disk_path.is_file():
        return False, "Virtual disk not found."
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "-", snap_name).strip("-") or "backup"
    if not is_vm_running(vm):
        qimg = shutil.which("qemu-img")
        if not qimg:
            return False, "qemu-img not found."
        try:
            # Replace existing snapshot of same name cleanly
            if safe_name in list_vm_snapshots(vm):
                subprocess.run(
                    [qimg, "snapshot", "-d", safe_name, str(vm.disk_path)],
                    capture_output=True,
                    text=True,
                    timeout=20,
                )
            res = subprocess.run(
                [qimg, "snapshot", "-c", safe_name, str(vm.disk_path)],
                capture_output=True,
                text=True,
                timeout=30,
            )
            if res.returncode == 0:
                return True, f"Created offline snapshot '{safe_name}'."
            return False, (res.stderr or res.stdout or "qemu-img snapshot failed").strip()
        except Exception as exc:
            return False, str(exc)

    # VM is running: attempt live QMP human-monitor-command savevm
    resp = _qmp_execute(
        vm,
        "human-monitor-command",
        {"command-line": f"savevm {safe_name}"},
        timeout=30.0,
    )
    if resp and "return" in resp:
        out = str(resp.get("return") or "").strip()
        if not out or "error" not in out.lower():
            return True, f"Created live snapshot '{safe_name}'."
        return False, out
    return False, "Live snapshot unavailable while VM is running with UEFI pflash (shut down VM first for an offline snapshot)."


def restore_vm_snapshot(vm: VMProfile, snap_name: str) -> tuple[bool, str]:
    """Restore a qcow2 snapshot (shuts down or stops VM first if running)."""
    if not vm.disk_path.is_file():
        return False, "Virtual disk not found."
    qimg = shutil.which("qemu-img")
    if not qimg:
        return False, "qemu-img not found."
    if is_vm_running(vm):
        disconnect_vm_display_clients(vm, spice=True, rdp=True)
        force_stop_vm(vm)
        for _ in range(25):
            if not is_vm_running(vm):
                break
            time.sleep(0.15)
    try:
        res = subprocess.run(
            [qimg, "snapshot", "-a", snap_name, str(vm.disk_path)],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if res.returncode == 0:
            if snap_name == "pre-app-engine-strip":
                vm.stripped_app_engine = False
                save_vm(vm)
            return True, f"Restored VM '{vm.name}' to snapshot '{snap_name}'."
        return False, (res.stderr or res.stdout or "Failed to restore snapshot.").strip()
    except Exception as exc:
        return False, str(exc)


def ensure_safety_snapshot(
    vm: VMProfile,
    reason: str = "auto-pre-install",
    min_interval_sec: int = 3600,
    max_auto: int = 3,
) -> tuple[bool, str]:
    """Create a rolling automatic qcow2 snapshot before major installs/updates and prune old ones."""
    if not vm.disk_path.is_file():
        return False, "Virtual disk not found."
    stamp_file = vm.vm_dir / ".last_auto_snapshot"
    try:
        if stamp_file.is_file() and (time.time() - float(stamp_file.read_text(encoding="utf-8").strip())) < min_interval_sec:
            return False, "Recent automatic snapshot already exists."
    except Exception:
        pass

    safe_reason = re.sub(r"[^A-Za-z0-9._-]+", "-", reason).strip("-") or "auto"
    snap_name = f"auto-{safe_reason}-{time.strftime('%Y%m%d-%H%M')}"
    ok, msg = create_vm_snapshot(vm, snap_name)
    if ok:
        try:
            stamp_file.write_text(str(time.time()), encoding="utf-8")
        except OSError:
            pass
        # Keep only the newest max_auto automatic snapshots
        qimg = shutil.which("qemu-img")
        if qimg and not is_vm_running(vm):
            auto_snaps = sorted([s for s in list_vm_snapshots(vm) if s.startswith("auto-")])
            for old in auto_snaps[:-max_auto]:
                subprocess.run(
                    [qimg, "snapshot", "-d", old, str(vm.disk_path)],
                    capture_output=True,
                    text=True,
                    timeout=15,
                )
    return ok, msg


# ---------------------------------------------------------------------------
# Strip Windows to Minimal App-Only Engine (Keeps Internet + \\tsclient + Clipboard)
# ---------------------------------------------------------------------------

def build_strip_windows_app_engine_ps(
    result_win_path: str,
    keep_spooler: bool = True,
) -> str:
    """Build an elevated PowerShell optimizer that deep-strips Windows 11 down to a minimal App Engine.

    Removes Windows Security UI/Defender overhead, Control Panel clutter, UAC prompts (via safe
    silent elevation with EnableLUA=1 preserved), Microsoft Store, Themes & Personalization,
    Notepad, Snipping Tool, Sticky Notes, Get Started, Accessibility tools, Windows Backup,
    Windows Tools, Gaming settings, Widgets, Copilot, telemetry, Windows Update churn, Search
    indexing, animations, and unneeded network discovery/SMB services, while keeping ONLY what
    Windows apps need:
      - Core Win32 / .NET / VC++ / WebView2 / Windows Installer (msiserver) / SSL certs (CryptSvc)
      - Minimal internet networking (Dhcp, Dnscache, NlaSvc, nsi)
      - RDP RemoteApp Coherence + file sharing (\\tsclient via UmRdpService) + copy & paste (rdpclip)
      - Audio (Audiosrv)
    """
    spooler_essential = ",'Spooler'" if keep_spooler else ""
    spooler_disable = "" if keep_spooler else "'Spooler','PrintNotify','PrintWorkflowUserSvc',"
    return "\r\n".join(
        [
            "$ErrorActionPreference = 'SilentlyContinue'",
            f"$resultFile = if ($env:MB_RESULT_FILE) {{ $env:MB_RESULT_FILE }} else {{ '{result_win_path}' }}",
            "$statusFile = $env:MB_STATUS_FILE",
            "function Write-Status($msg) {",
            "  if ($statusFile) { try { [System.IO.File]::WriteAllText($statusFile, $msg, [System.Text.UTF8Encoding]::new($false)) } catch {} }",
            "}",
            "$report = [ordered]@{",
            "  ok = $true",
            "  services_disabled = 0",
            "  apps_removed = 0",
            "  capabilities_removed = 0",
            "  shortcuts_removed = 0",
            "  tweaks_applied = 0",
            "  defender_note = ''",
            "  reboot_recommended = $true",
            "  steps = New-Object System.Collections.ArrayList",
            "}",
            "function Add-Step($msg) { [void]$report.steps.Add($msg); Write-Status $msg }",
            "Write-Status 'Step 1/10: Locking essential App Engine services & consolidating svchost…'",
            "",
            "# 1. Lock & start essential App Engine, Internet, Audio, RDP Coherence, File Sharing & Clipboard services",
            f"$essentialServices = @('TermService','UmRdpService','SessionEnv','Dhcp','Dnscache','nsi','NlaSvc','Netman','netprofm','Wcmsvc','EventLog','BFE','MpsSvc','Ndu','iphlpsvc','LanmanWorkstation','Audiosrv','AudioEndpointBuilder','msiserver','CryptSvc','PlugPlay','RpcSs','DcomLaunch','ProfSvc','UserManager','StateRepository','CoreMessagingRegistrar','Themes','hidserv','cbdhsvc'{spooler_essential})",
            "$networkManualServices = @('WdNisDrv','NcbService','dot3svc','NcdAutoSetup','WinHttpAutoProxySvc','BITS','lmhosts','IKEEXT','PolicyAgent','NetSetupSvc','DusmSvc')",
            "$protectedSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)",
            "foreach ($p in ($essentialServices + $networkManualServices + @('SamSs','LSM','BrokerInfrastructure','Power','SystemEventsBroker','Winmgmt','Schedule','KeyIso','Appinfo','FontCache','TextInputManagementService','DispBrokerDesktopSvc','VaultSvc','StorSvc','seclogon','DevQueryBroker','WSearch','WarpJITSvc','AppReadiness'))) { [void]$protectedSet.Add($p) }",
            "foreach ($svc in $essentialServices) {",
            "  try {",
            "    Set-Service -Name $svc -StartupType Automatic -ErrorAction SilentlyContinue",
            "    $regEss = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\' + $svc",
            "    if (Test-Path $regEss) { Set-ItemProperty -Path $regEss -Name 'Start' -Type DWord -Value 2 -ErrorAction SilentlyContinue }",
            "    Start-Service -Name $svc -ErrorAction SilentlyContinue",
            "  } catch {}",
            "}",
            "foreach ($nsvc in $networkManualServices) {",
            "  try {",
            "    $regNet = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\' + $nsvc",
            "    if (Test-Path $regNet) { Set-ItemProperty -Path $regNet -Name 'Start' -Type DWord -Value 3 -ErrorAction SilentlyContinue }",
            "    Set-Service -Name $nsvc -StartupType Manual -ErrorAction SilentlyContinue",
            "  } catch {}",
            "}",
            "try {",
            "  $tcp6 = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip6\\Parameters'",
            "  New-Item -Path $tcp6 -Force | Out-Null",
            "  Set-ItemProperty -Path $tcp6 -Name 'DisabledComponents' -Type DWord -Value 32 -ErrorAction SilentlyContinue",
            "  Start-Process netsh.exe -ArgumentList 'winhttp reset proxy' -WindowStyle Hidden -Wait",
            "  Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' } | ForEach-Object {",
            "    try { Set-DnsClientServerAddress -InterfaceIndex $_.ifIndex -ServerAddresses @('1.1.1.1','8.8.8.8') -ErrorAction SilentlyContinue } catch {}",
            "  }",
            "  Start-Process ipconfig.exe -ArgumentList '/flushdns' -WindowStyle Hidden -Wait",
            "} catch {}",
            "# Consolidate split svchost.exe processes (Windows 11 splits every service on >=4 GB RAM; 64 GB threshold cuts ~45-55 processes)",
            "try {",
            "  Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control' -Name 'SvcHostSplitThresholdInKB' -Type DWord -Value 67108864 -ErrorAction SilentlyContinue",
            "  $report.tweaks_applied += 1",
            "} catch {}",
            "Add-Step 'Locked essential Internet, RDP Coherence, Audio & App-Engine services & consolidated svchost hosts'",
            "Write-Status 'Step 2/10: Disabling VBS & Memory Integrity…'",
            "",
            "# 2. Disable VBS / Memory Integrity (major KVM virtualization speed boost)",
            "try {",
            "  $dg = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard'",
            "  New-Item -Path $dg -Force | Out-Null",
            "  Set-ItemProperty -Path $dg -Name 'EnableVirtualizationBasedSecurity' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $dg -Name 'RequirePlatformSecurityFeatures' -Type DWord -Value 0",
            "  $hvci = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity'",
            "  New-Item -Path $hvci -Force | Out-Null",
            "  Set-ItemProperty -Path $hvci -Name 'Enabled' -Type DWord -Value 0",
            "  Start-Process bcdedit.exe -ArgumentList '/set hypervisorlaunchtype off' -WindowStyle Hidden -Wait",
            "  $report.tweaks_applied += 1",
            "  Add-Step 'Disabled VBS & Memory Integrity (major KVM speedup)'",
            "} catch {}",
            "",
            "# 3. Strip Windows Security, Defender real-time scanning, SecurityHealth tray & SmartScreen",
            "try {",
            "  $defPolicy = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender'",
            "  New-Item -Path $defPolicy -Force | Out-Null",
            "  Set-ItemProperty -Path $defPolicy -Name 'DisableAntiSpyware' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $defPolicy -Name 'DisableAntiVirus' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $defPolicy -Name 'DisableRoutinelyTakingAction' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $defPolicy -Name 'ServiceKeepAlive' -Type DWord -Value 0",
            "  $rtPolicy = Join-Path $defPolicy 'Real-Time Protection'",
            "  New-Item -Path $rtPolicy -Force | Out-Null",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableRealtimeMonitoring' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableBehaviorMonitoring' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableOnAccessProtection' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableScanOnRealtimeEnable' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableIOAVProtection' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rtPolicy -Name 'DisableScriptScanning' -Type DWord -Value 1",
            "  $spynet = Join-Path $defPolicy 'Spynet'",
            "  New-Item -Path $spynet -Force | Out-Null",
            "  Set-ItemProperty -Path $spynet -Name 'SpynetReporting' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $spynet -Name 'SubmitSamplesConsent' -Type DWord -Value 2",
            "  Set-MpPreference -DisableRealtimeMonitoring $true -DisableBehaviorMonitoring $true -DisableIOAVProtection $true -DisableScriptScanning $true -MAPSReporting 0 -SubmitSamplesConsent 2 -ErrorAction Stop",
            "  $report.defender_note = 'Windows Security, Defender real-time scanning & SmartScreen stripped.'",
            "  $report.tweaks_applied += 1",
            "} catch {",
            "  $report.defender_note = 'Windows Security & Defender policies applied (if Tamper Protection is on, toggle it off once for full Defender disable).'",
            "}",
            "try {",
            "  $ss1 = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Explorer'",
            "  Set-ItemProperty -Path $ss1 -Name 'SmartScreenEnabled' -Value 'Off'",
            "  $ss2 = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System'",
            "  New-Item -Path $ss2 -Force | Out-Null",
            "  Set-ItemProperty -Path $ss2 -Name 'EnableSmartScreen' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $ss2 -Name 'ShellSmartScreenLevel' -Value 'Off'",
            "  $secBase = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows Defender Security Center'",
            "  $secNotif = Join-Path $secBase 'Notifications'",
            "  New-Item -Path $secNotif -Force | Out-Null",
            "  Set-ItemProperty -Path $secNotif -Name 'DisableEnhancedNotifications' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $secNotif -Name 'DisableNotifications' -Type DWord -Value 1",
            "  $secTray = Join-Path $secBase 'Systray'",
            "  New-Item -Path $secTray -Force | Out-Null",
            "  Set-ItemProperty -Path $secTray -Name 'HideSystray' -Type DWord -Value 1",
            "  foreach ($secArea in @('Virus and threat protection','Account protection','Firewall and network protection','App and browser protection','Device security','Device performance and health','Family options')) {",
            "    $areaKey = Join-Path $secBase $secArea",
            "    New-Item -Path $areaKey -Force | Out-Null",
            "    Set-ItemProperty -Path $areaKey -Name 'UILockdown' -Type DWord -Value 1",
            "  }",
            "  Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run' -Name 'SecurityHealth' -ErrorAction SilentlyContinue",
            "  try { Add-MpPreference -ExclusionPath 'C:\\','D:\\','\\\\tsclient' -ErrorAction SilentlyContinue } catch {}",
            "  Stop-Process -Name SecurityHealthSystray,SecHealthUI -Force -ErrorAction SilentlyContinue",
            "  Add-Step $report.defender_note",
            "} catch {}",
            "",
            "# 4. Disable unneeded background, security, Store, backup, gaming, update, telemetry, VM-irrelevant hardware & per-user services",
            "#    (Protected set guarantees Internet, RDP Coherence, \\\\tsclient file sharing, clipboard, audio, printing & app runtimes stay intact)",
            "$disableServices = @(",
            "  'SysMain','DiagTrack','dmwappushservice','WerSvc','DiagSvc','TroubleshootingSvc',",
            "  'wuauserv','UsoSvc','WaaSMedicSvc','DoSvc',",
            "  'SecurityHealthService','wscsvc','Sense','WdNisSvc','WinDefend','MDCoreSvc','webthreatdefsvc',",
            "  'InstallService','PushToInstall','LicenseManager','ClipSVC','wlidsvc',",
            "  'SDRSVC','fhsvc','wbengine','CscService','workfolderssvc',",
            "  'bthserv','BTAGService','lfsvc','WbioSrvc','MapsBroker','RetailDemo','WalletService','PhoneSvc','Fax',",
            "  'XblAuthManager','XblGameSave','XboxGipSvc','XboxNetApiSvc','GameInputSvc',",
            "  'wisvc','PcaSvc','DPS','WdiServiceHost','WdiSystemHost','TrkWks','TabletInputService',",
            "  'WpcMonSvc','icssvc','SEMgrSvc','RemoteRegistry','WMPNetworkSvc','WpnService',",
            "  'edgeupdate','edgeupdatem','MicrosoftEdgeElevationService',",
            f"  {spooler_disable}",
            "  'SSDPSRV','upnphost','FDResPub','fdPHost','LanmanServer','lltdsvc','SharedAccess','Browser',",
            "  'WlanSvc','WwanSvc','SCardSvr','ScDeviceEnum','SCPolicySvc','SensorDataService','SensorService','SensrSvc',",
            "  'ShellHWDetection','SmsRouter','stisvc','WiaRpc','WPDBusEnum','FrameServer','FrameServerMonitor',",
            "  'DisplayEnhancementService','RmSvc','WFDSConMgrSvc','wcncsvc','autotimesvc','tzautoupdate',",
            "  'CDPSvc','InventorySvc','wercplsupport','Wecsvc','PerfHost','pla','GraphicsPerfSvc','uhssvc',",
            "  'DmEnrollmentSvc','AssignedAccessManagerSvc','EntAppSvc','UevAgentService',",
            "  'hvhost','vmicguestinterface','vmicheartbeat','vmickvpexchange','vmicrdv','vmicshutdown','vmictimesync','vmicvmsession','vmicvss',",
            "  'IpxlatCfgSvc','RasAuto','RasMan','RemoteAccess','SstpSvc',",
            "  'NcaSvc','Netlogon','NetTcpPortSharing','p2pimsvc','p2psvc','PNRPAutoReg','PNRPsvc','PeerDistSvc',",
            "  'QWAVE','SNMPTrap','TapiSrv','WebClient','WinRM','BDESVC','defragsvc','TieringEngineService',",
            "  'MSiSCSI','MSDTC','KtmRm','MixedRealityOpenXRSvc','SharedRealitySvc','spectrum','VacSvc',",
            "  'NaturalAuthentication','MsKeyboardFilter','AppVClient','CertPropSvc','Eaphost','EFS',",
            "  'shpamsvc','smphost','SshdBroker','W32Time',",
            "  'AxInstSV','BthAvctpSvc','dcsvc','DeviceAssociationService','DialogBlockingService',",
            "  'diagnosticshub.standardcollector.service','DsSvc','McpManagementService',",
            "  'NgcSvc','NgcCtnrSvc','perceptionsimulation','RpcLocator','SgrmBroker','wlpasvc','WManSvc','wmiApSrv','WSAIFabricSvc'",
            ")",
            "# Per-user template services (disables both template key AND active *_xxxxxx session instances; preserves cbdhsvc clipboard)",
            "$perUserDisableTemplates = @(",
            "  'AarSvc','BcastDVRUserService','BluetoothUserService','CaptureService','CDPUserSvc',",
            "  'CloudBackupRestoreSvc','ConsentUxUserSvc','CredentialEnrollmentManagerUserSvc',",
            "  'DeviceAssociationBrokerSvc','DevicePickerUserSvc','DevicesFlowUserSvc','LxpSvc',",
            "  'MessagingService','NPSMSvc','OneSyncSvc','PenService','PimIndexMaintenanceSvc',",
            "  'UnistoreSvc','UserDataSvc','webthreatdefusersvc','WpnUserService'",
            ")",
            "Write-Status 'Step 4/10: Disabling unneeded system, AI Fabric, Hyper-V, wireless, telemetry & per-user services…'",
            "$disableSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)",
            "foreach ($svc in $disableServices) { if ($svc -and -not $protectedSet.Contains($svc)) { [void]$disableSet.Add($svc) } }",
            "$perUserRe = '(?i)^(' + (($perUserDisableTemplates | ForEach-Object { [regex]::Escape($_) }) -join '|') + ')(_[0-9a-f]+)?$'",
            "$allSvcKeys = Get-ChildItem -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Services' -ErrorAction SilentlyContinue",
            "foreach ($sk in $allSvcKeys) {",
            "  $sn = $sk.PSChildName",
            "  if ($protectedSet.Contains($sn)) { continue }",
            "  if ($disableSet.Contains($sn) -or ($sn -match $perUserRe)) {",
            "    try {",
            "      Set-ItemProperty -Path $sk.PSPath -Name 'Start' -Type DWord -Value 4 -ErrorAction SilentlyContinue",
            "      Start-Process sc.exe -ArgumentList ('stop \"' + $sn + '\"') -WindowStyle Hidden",
            "      $report.services_disabled += 1",
            "    } catch {}",
            "  }",
            "}",
            "# Disable Bing/Web Search (prevents Start Menu typing lag), Application PreLaunch & telemetry (keeping local WSearch + SearchHost working!)",
            "try {",
            "  Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy' -Name 'LetAppsRunInBackground' -ErrorAction SilentlyContinue",
            "  Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -ErrorAction SilentlyContinue",
            "  $srchCu = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search'",
            "  New-Item -Path $srchCu -Force | Out-Null",
            "  Set-ItemProperty -Path $srchCu -Name 'BackgroundAppGlobalToggle' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $srchCu -Name 'BingSearchEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $srchCu -Name 'CortanaConsent' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $srchCu -Name 'SearchboxTaskbarMode' -Type DWord -Value 0",
            "  $srchSet = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings'",
            "  New-Item -Path $srchSet -Force | Out-Null",
            "  Set-ItemProperty -Path $srchSet -Name 'IsDynamicSearchBoxEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $srchSet -Name 'IsDeviceSearchHistoryEnabled' -Type DWord -Value 0",
            "  foreach ($epKey in @('HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer','HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Explorer')) {",
            "    New-Item -Path $epKey -Force | Out-Null",
            "    Set-ItemProperty -Path $epKey -Name 'DisableSearchBoxSuggestions' -Type DWord -Value 1",
            "  }",
            "  $tabTip = 'HKCU:\\Software\\Microsoft\\TabletTip\\1.7'",
            "  New-Item -Path $tabTip -Force | Out-Null",
            "  Set-ItemProperty -Path $tabTip -Name 'EnableDesktopModeAutoInvoke' -Type DWord -Value 0",
            "  $wsPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Search'",
            "  New-Item -Path $wsPol -Force | Out-Null",
            "  Set-ItemProperty -Path $wsPol -Name 'AllowCortana' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $wsPol -Name 'DisableWebSearch' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $wsPol -Name 'ConnectedSearchUseWeb' -Type DWord -Value 0",
            "  $dcPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection'",
            "  New-Item -Path $dcPol -Force | Out-Null",
            "  Set-ItemProperty -Path $dcPol -Name 'AllowTelemetry' -Type DWord -Value 0",
            "  Disable-MMAgent -ApplicationPreLaunch -ErrorAction SilentlyContinue",
            "  Start-Process fsutil.exe -ArgumentList 'behavior set disablelastaccess 1' -WindowStyle Hidden -Wait",
            "  foreach ($bp in @('Widgets','WidgetService','PhoneExperienceHost','CrossDeviceService','CrossDeviceResume','OneDrive','GameBarPresenceWriter','smartscreen','AggregatorHost','TabTip')) {",
            "    Stop-Process -Name $bp -Force -ErrorAction SilentlyContinue",
            "  }",
            "} catch {}",
            "# Turn off Windows Firewall inside the NAT-isolated VM (Linux host firewall still protects your PC)",
            "try { Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled False -ErrorAction SilentlyContinue; $report.tweaks_applied += 1 } catch {}",
            "Add-Step ('Disabled ' + $report.services_disabled + ' unneeded system & per-user services, background UWP apps & telemetry')",
            "",
            "# 5. Deep-remove UWP bloatware, Microsoft Store, Notepad, Snipping Tool, Sticky Notes, Get Started, Accessibility & Backup",
            "#    (Preserves VCLibs, .NET, UI.Xaml, WebView2, WindowsAppRuntime, DesktopAppInstaller & core Shell dialogs)",
            "Write-Status 'Step 5/10: Removing Microsoft Store, Widgets, Notepad, Snipping Tool, Sticky Notes, Get Started & bloatware…'",
            "$bloatPatterns = @(",
            "  '*WindowsStore*','*StorePurchaseApp*','*WindowsNotepad*','*ScreenSketch*','*WindowsBackup*',",
            "  '*SecHealthUI*','*NarratorQuickStart*','*PeopleExperienceHost*','*ECApp*','*ParentalControls*','*BioEnrollment*',",
            "  '*Copilot*','*WindowsWebExperiencePack*','*WebExperience*','*WidgetsPlatformRuntime*','*StartExperiencesApp*',",
            "  '*Microsoft.549981C3F5F10*','*OneDriveSync*','*BingWeather*','*BingNews*','*BingFinance*','*BingSports*','*BingSearch*',",
            "  '*MicrosoftSolitaireCollection*','*Xbox*','*GamingApp*','*GamingServices*',",
            "  '*WindowsFeedbackHub*','*GetHelp*','*Getstarted*','*Clipchamp*','*Todos*',",
            "  '*MicrosoftTeams*','*MSTeams*','*People*','*WindowsMaps*','*windowscommunicationsapps*',",
            "  '*OutlookForWindows*','*Windows.Photos*','*WindowsCamera*','*WindowsSoundRecorder*','*SoundRecorder*',",
            "  '*QuickAssist*','*ZuneMusic*','*ZuneVideo*','*WindowsAlarms*','*MicrosoftOfficeHub*',",
            "  '*SkypeApp*','*MicrosoftStickyNotes*','*DevHome*','*YourPhone*','*PhoneLink*','*CrossDevice*',",
            "  '*PowerAutomateDesktop*','*MicrosoftCorporationII.MicrosoftFamily*','*MixedReality*','*3DViewer*','*Print3D*','*Paint3D*'",
            ")",
            "$keepRe = '(?i)(VCLibs|NET\\.Native|UI\\.Xaml|WinAppRuntime|WebView2|DesktopAppInstaller|WindowsAppRuntime|CredDialogHost|ShellExperienceHost|StartMenuExperienceHost|Client\\.CBS|AccountsControl|AAD\\.BrokerPlugin)'",
            "# Single-pass query (50x faster than calling Get-AppxProvisionedPackage per pattern)",
            "$allAppx = @(Get-AppxPackage -AllUsers)",
            "foreach ($pkg in $allAppx) {",
            "  if ($pkg.Name -match $keepRe) { continue }",
            "  foreach ($pat in $bloatPatterns) {",
            "    if ($pkg.Name -like $pat) {",
            "      try { Remove-AppxPackage -Package $pkg.PackageFullName -AllUsers -ErrorAction SilentlyContinue; $report.apps_removed += 1 } catch {}",
            "      break",
            "    }",
            "  }",
            "}",
            "$allProv = @(Get-AppxProvisionedPackage -Online)",
            "foreach ($prov in $allProv) {",
            "  if ($prov.DisplayName -match $keepRe) { continue }",
            "  foreach ($pat in $bloatPatterns) {",
            "    if ($prov.DisplayName -like $pat) {",
            "      try { Remove-AppxProvisionedPackage -Online -PackageName $prov.PackageName -ErrorAction SilentlyContinue | Out-Null } catch {}",
            "      break",
            "    }",
            "  }",
            "}",
            "# Remove Windows Backup feature package if present",
            "Write-Status 'Step 5/10: Removing Windows Backup & legacy optional capabilities…'",
            "try {",
            "  Get-WindowsPackage -Online | Where-Object { $_.PackageName -like '*WindowsBackup*' -and $_.PackageState -eq 'Installed' } | ForEach-Object {",
            "    try { Remove-WindowsPackage -Online -PackageName $_.PackageName -NoRestart -ErrorAction SilentlyContinue | Out-Null; $report.capabilities_removed += 1 } catch {}",
            "  }",
            "} catch {}",
            "# Remove optional Windows Capabilities (Notepad, WordPad, Steps Recorder, Quick Assist, IE, Media Player, Fax/Scan, Braille, Hello Face, MathRecognizer, OneSync)",
            "$capPatterns = @(",
            "  'Microsoft.Windows.Notepad*','Microsoft.Windows.WordPad*','App.StepsRecorder*','App.Support.QuickAssist*',",
            "  'Browser.InternetExplorer*','Hello.Face*','MathRecognizer*','Media.WindowsMediaPlayer*',",
            "  'OneCoreUAP.OneSync*','Print.Fax.Scan*','Accessibility.Braille*'",
            ")",
            "try {",
            "  $installedCaps = @(Get-WindowsCapability -Online | Where-Object { $_.State -eq 'Installed' })",
            "  foreach ($cap in $installedCaps) {",
            "    foreach ($cpat in $capPatterns) {",
            "      if ($cap.Name -like $cpat) {",
            "        Write-Status ('Step 5/10: Removing capability ' + ($cap.Name -split '~')[0] + '…')",
            "        try { Remove-WindowsCapability -Online -Name $cap.Name -ErrorAction SilentlyContinue | Out-Null; $report.capabilities_removed += 1 } catch {}",
            "        break",
            "      }",
            "    }",
            "  }",
            "} catch {}",
            "# Disable unused Windows Optional Features (Recall, WorkFolders, XPS, Legacy Media Player, IE)",
            "try {",
            "  foreach ($feat in @('Recall','WorkFolders-Client','Printing-XPSServices-Features','MediaPlayback','Internet-Explorer-Optional-amd64')) {",
            "    $fObj = Get-WindowsOptionalFeature -Online -FeatureName $feat -ErrorAction SilentlyContinue",
            "    if ($fObj -and $fObj.State -eq 'Enabled') {",
            "      try { Disable-WindowsOptionalFeature -Online -FeatureName $feat -NoRestart -ErrorAction SilentlyContinue | Out-Null; $report.capabilities_removed += 1 } catch {}",
            "    }",
            "  }",
            "} catch {}",
            "# Uninstall OneDrive & strip bloat Startup Run entries (bounded 15s wait so it never stalls)",
            "try {",
            "  Stop-Process -Name OneDrive -Force -ErrorAction SilentlyContinue",
            "  foreach ($od in @(\"$env:SystemRoot\\SysWOW64\\OneDriveSetup.exe\", \"$env:SystemRoot\\System32\\OneDriveSetup.exe\")) {",
            "    if (Test-Path $od) { $odp = Start-Process $od -ArgumentList '/uninstall' -WindowStyle Hidden -PassThru; if ($odp) { [void]$odp.WaitForExit(15000) } }",
            "  }",
            "  foreach ($runKey in @('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run','HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run')) {",
            "    if (Test-Path $runKey) {",
            "      $props = (Get-ItemProperty -Path $runKey -ErrorAction SilentlyContinue).PSObject.Properties",
            "      foreach ($p in $props) {",
            "        if ($p.Name -match '(?i)^(OneDrive|MicrosoftEdgeAutoLaunch|msedge|Teams|SecurityHealth|WebHelper)') {",
            "          Remove-ItemProperty -Path $runKey -Name $p.Name -ErrorAction SilentlyContinue",
            "        }",
            "      }",
            "    }",
            "  }",
            "} catch {}",
            "Add-Step ('Removed ' + $report.apps_removed + ' UWP apps (Store, Notepad, Snipping Tool, Sticky Notes, Get Started, Security, Xbox) & ' + $report.capabilities_removed + ' Windows capabilities')",
            "Write-Status 'Step 6/10: Stripping Control Panel, Themes, Personalization, Gaming, Accessibility & Backup policies…'",
            "",
            "# 6. Strip Settings pages (Personalization, Themes, Gaming, Accessibility, Security, Backup, Update, Accounts, Privacy),",
            "#    Control Panel clutter, Store, Snipping Tool, Backup, Gaming & Accessibility policies",
            "try {",
            "  # Restrict Settings app to minimal App Engine pages only (hides Personalization, Themes, Gaming, Accessibility, Security, Backup, Update, Accounts, Privacy)",
            "  $expPol = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer'",
            "  New-Item -Path $expPol -Force | Out-Null",
            "  Set-ItemProperty -Path $expPol -Name 'SettingsPageVisibility' -Value 'showonly:appsfeatures;defaultapps;display;sound;printers;network-status;network-ethernet'",
            "  Set-ItemProperty -Path $expPol -Name 'NoThemesTab' -Type DWord -Value 1",
            "  # Hide Control Panel desktop icon & block unneeded Control Panel applets (keeps ms-settings:appsfeatures working)",
            "  $hideIco = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\HideDesktopIcons\\NewStartPanel'",
            "  New-Item -Path $hideIco -Force | Out-Null",
            "  Set-ItemProperty -Path $hideIco -Name '{5399E694-6CE5-4D6C-8FCE-1D8870FDCBA0}' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $expPol -Name 'DisallowCpl' -Type DWord -Value 1",
            "  $disCpl = Join-Path $expPol 'DisallowCpl'",
            "  New-Item -Path $disCpl -Force | Out-Null",
            "  $cplIdx = 1",
            "  foreach ($cplName in @('Microsoft.ActionCenter','Microsoft.BackupAndRestoreCenter','Microsoft.BitLockerDriveEncryption','Microsoft.CredentialManager','Microsoft.EaseOfAccessCenter','Microsoft.FileHistory','Microsoft.GameControllers','Microsoft.Personalization','Microsoft.Recovery','Microsoft.SpeechRecognition','Microsoft.SyncCenter','Microsoft.System','Microsoft.Troubleshooting','Microsoft.UserAccounts','Microsoft.WindowsDefender','Microsoft.WindowsFirewall','Microsoft.WorkFolders','Microsoft.AdministrativeTools')) {",
            "    Set-ItemProperty -Path $disCpl -Name ([string]$cplIdx) -Value $cplName",
            "    $cplIdx += 1",
            "  }",
            "  # Block Microsoft Store & consumer app re-installation",
            "  $storePol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\WindowsStore'",
            "  New-Item -Path $storePol -Force | Out-Null",
            "  Set-ItemProperty -Path $storePol -Name 'RemoveWindowsStore' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $storePol -Name 'AutoDownload' -Type DWord -Value 2",
            "  $ccPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\CloudContent'",
            "  New-Item -Path $ccPol -Force | Out-Null",
            "  Set-ItemProperty -Path $ccPol -Name 'DisableWindowsConsumerFeatures' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $ccPol -Name 'DisableSoftLanding' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $ccPol -Name 'DisableCloudOptimizedContent' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $ccPol -Name 'DisableWindowsSpotlightFeatures' -Type DWord -Value 1",
            "  # Disable legacy Snipping Tool",
            "  $tabPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\TabletPC'",
            "  New-Item -Path $tabPol -Force | Out-Null",
            "  Set-ItemProperty -Path $tabPol -Name 'DisableSnippingTool' -Type DWord -Value 1",
            "  # Disable Themes, Personalization, Lock Screen & Wallpaper UI",
            "  $persPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization'",
            "  New-Item -Path $persPol -Force | Out-Null",
            "  Set-ItemProperty -Path $persPol -Name 'NoLockScreen' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $persPol -Name 'NoLockScreenSlideshow' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $persPol -Name 'NoChangingLockScreen' -Type DWord -Value 1",
            "  $sysPol = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'",
            "  New-Item -Path $sysPol -Force | Out-Null",
            "  Set-ItemProperty -Path $sysPol -Name 'NoDispAppearancePage' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $sysPol -Name 'NoDispBackgroundPage' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $sysPol -Name 'NoDispScrSavPage' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $sysPol -Name 'NoColorChoice' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $sysPol -Name 'NoVisualStyleChoice' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $sysPol -Name 'NoSizeChoice' -Type DWord -Value 1",
            "  # Disable Windows Backup, Setting Sync & File History",
            "  $syncPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\SettingSync'",
            "  New-Item -Path $syncPol -Force | Out-Null",
            "  Set-ItemProperty -Path $syncPol -Name 'DisableSettingSync' -Type DWord -Value 2",
            "  Set-ItemProperty -Path $syncPol -Name 'DisableSettingSyncUserOverride' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $syncPol -Name 'DisableBackup' -Type DWord -Value 1",
            "  $fhPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\FileHistory'",
            "  New-Item -Path $fhPol -Force | Out-Null",
            "  Set-ItemProperty -Path $fhPol -Name 'Disabled' -Type DWord -Value 1",
            "  # Disable Gaming Settings, Game Bar, Game DVR & Game Mode",
            "  $gdvrPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR'",
            "  New-Item -Path $gdvrPol -Force | Out-Null",
            "  Set-ItemProperty -Path $gdvrPol -Name 'AllowGameDVR' -Type DWord -Value 0",
            "  $gcs = 'HKCU:\\System\\GameConfigStore'",
            "  New-Item -Path $gcs -Force | Out-Null",
            "  Set-ItemProperty -Path $gcs -Name 'GameDVR_Enabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $gcs -Name 'GameDVR_FSEBehaviorMode' -Type DWord -Value 2",
            "  $gdvrCu = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR'",
            "  New-Item -Path $gdvrCu -Force | Out-Null",
            "  Set-ItemProperty -Path $gdvrCu -Name 'AppCaptureEnabled' -Type DWord -Value 0",
            "  $gbar = 'HKCU:\\Software\\Microsoft\\GameBar'",
            "  New-Item -Path $gbar -Force | Out-Null",
            "  Set-ItemProperty -Path $gbar -Name 'UseNexusForGameBarEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $gbar -Name 'AllowAutoGameMode' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $gbar -Name 'AutoGameModeEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $gbar -Name 'ShowStartupPanel' -Type DWord -Value 0",
            "  # Disable Accessibility hotkey popups (StickyKeys, FilterKeys, ToggleKeys, HighContrast)",
            "  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Accessibility\\StickyKeys' -Name 'Flags' -Value '506'",
            "  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Accessibility\\Keyboard Response' -Name 'Flags' -Value '122'",
            "  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Accessibility\\ToggleKeys' -Name 'Flags' -Value '58'",
            "  Set-ItemProperty -Path 'HKCU:\\Control Panel\\Accessibility\\HighContrast' -Name 'Flags' -Value '4194'",
            "  $report.tweaks_applied += 1",
            "  Add-Step 'Stripped Control Panel, Store, Themes, Personalization, Gaming, Accessibility & Windows Backup policies'",
            "} catch {}",
            "",
            "# 7. Strip desktop animations, shadows, transparency, wallpaper, Widgets, Copilot, Tips & Edge background boost",
            "try {",
            "  $ve = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects'",
            "  New-Item -Path $ve -Force | Out-Null",
            "  Set-ItemProperty -Path $ve -Name 'VisualFXSetting' -Type DWord -Value 2",
            "  $adv = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'",
            "  Set-ItemProperty -Path $adv -Name 'TaskbarAnimations' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'ListviewAlphaSelect' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'ListviewShadow' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'TaskbarDa' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'ShowCopilotButton' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'Start_IrisRecommendations' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'Start_AccountNotifications' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'Start_TrackDocs' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $adv -Name 'Start_TrackProgs' -Type DWord -Value 0",
            "  $pers = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'",
            "  New-Item -Path $pers -Force | Out-Null",
            "  Set-ItemProperty -Path $pers -Name 'EnableTransparency' -Type DWord -Value 0",
            "  $desk = 'HKCU:\\Control Panel\\Desktop'",
            "  Set-ItemProperty -Path $desk -Name 'DragFullWindows' -Value '0'",
            "  Set-ItemProperty -Path $desk -Name 'FontSmoothing' -Value '2'",
            "  Set-ItemProperty -Path $desk -Name 'Wallpaper' -Value ''",
            "  Set-ItemProperty -Path $desk -Name 'MenuShowDelay' -Value '0'",
            "  $wm = 'HKCU:\\Control Panel\\Desktop\\WindowMetrics'",
            "  Set-ItemProperty -Path $wm -Name 'MinAnimate' -Value '0'",
            "  $cdm = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager'",
            "  New-Item -Path $cdm -Force | Out-Null",
            "  foreach ($k in @('SubscribedContent-338388Enabled','SubscribedContent-338389Enabled','SubscribedContent-338393Enabled','SubscribedContent-353694Enabled','SubscribedContent-353696Enabled','SystemPaneSuggestionsEnabled','SoftLandingEnabled','SilentInstalledAppsEnabled','RotatingLockScreenEnabled','ContentDeliveryAllowed','OemPreInstalledAppsEnabled','PreInstalledAppsEnabled','PreInstalledAppsEverEnabled')) {",
            "    Set-ItemProperty -Path $cdm -Name $k -Type DWord -Value 0",
            "  }",
            "  $dsh = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Dsh'",
            "  New-Item -Path $dsh -Force | Out-Null",
            "  Set-ItemProperty -Path $dsh -Name 'AllowNewsAndInterests' -Type DWord -Value 0",
            "  $cop = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot'",
            "  New-Item -Path $cop -Force | Out-Null",
            "  Set-ItemProperty -Path $cop -Name 'TurnOffWindowsCopilot' -Type DWord -Value 1",
            "  $edge = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge'",
            "  New-Item -Path $edge -Force | Out-Null",
            "  Set-ItemProperty -Path $edge -Name 'StartupBoostEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $edge -Name 'BackgroundModeEnabled' -Type DWord -Value 0",
            "  $edgePre = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge\\Main'",
            "  New-Item -Path $edgePre -Force | Out-Null",
            "  Set-ItemProperty -Path $edgePre -Name 'AllowPrelaunch' -Type DWord -Value 0",
            "  $edgeTab = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\MicrosoftEdge\\TabPreloader'",
            "  New-Item -Path $edgeTab -Force | Out-Null",
            "  Set-ItemProperty -Path $edgeTab -Name 'AllowTabPreloading' -Type DWord -Value 0",
            "  $report.tweaks_applied += 1",
            "  Add-Step 'Stripped desktop wallpaper, animations, transparency, Widgets, Copilot, Welcome Tips & Edge background tasks'",
            "} catch {}",
            "",
            "# 8. Optimize RemoteApp Coherence, silence UAC prompts completely (keeping EnableLUA=1 for Win11 apps) & power plan",
            "try {",
            "  $ts = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server'",
            "  Set-ItemProperty -Path $ts -Name 'fDenyTSConnections' -Type DWord -Value 0",
            "  $tsAllow = 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList'",
            "  New-Item -Path $tsAllow -Force | Out-Null",
            "  Set-ItemProperty -Path $tsAllow -Name 'fDisabledAllowList' -Type DWord -Value 1",
            "  $tsPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services'",
            "  New-Item -Path $tsPol -Force | Out-Null",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableCdm' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableClip' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableWallpaper' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableFullWindowDrag' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableMenuAnims' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'fAllowUnlistedRemotePrograms' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'MaxCompressionLevel' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $tsPol -Name 'AVC444ModePreferred' -Type DWord -Value 0",
            "  $rdpTcp = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp'",
            "  if (Test-Path $rdpTcp) { Set-ItemProperty -Path $rdpTcp -Name 'DWMFRAMEINTERVAL' -Type DWord -Value 15 }",
            "  $uac = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'",
            "  New-Item -Path $uac -Force | Out-Null",
            "  Set-ItemProperty -Path $uac -Name 'PromptOnSecureDesktop' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $uac -Name 'EnableUIADesktopToggle' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $uac -Name 'EnableLinkedConnections' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $uac -Name 'ConsentPromptBehaviorAdmin' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $uac -Name 'ConsentPromptBehaviorUser' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $uac -Name 'EnableInstallerDetection' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $uac -Name 'ValidateAdminCodeSignatures' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $uac -Name 'FilterAdministratorToken' -Type DWord -Value 0",
            "  Start-Process powercfg.exe -ArgumentList '/h off' -WindowStyle Hidden -Wait",
            "  Start-Process powercfg.exe -ArgumentList '/setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c' -WindowStyle Hidden -Wait",
            "  Start-Process powercfg.exe -ArgumentList '/change standby-timeout-ac 0' -WindowStyle Hidden -Wait",
            "  Start-Process powercfg.exe -ArgumentList '/change monitor-timeout-ac 0' -WindowStyle Hidden -Wait",
            "  $report.tweaks_applied += 1",
            "  Add-Step 'Silenced UAC prompts (Win11-safe), tuned RemoteApp Coherence & High Performance power'",
            "} catch {}",
            "",
            "# 9. Clean Windows Tools, Control Panel, Accessibility, Security, Backup, Notepad, Snipping Tool & clutter from Start Menu",
            "try {",
            "  $smRoots = @((Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'), (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'))",
            "  $clutterDirs = @('Accessibility','Windows Ease of Access','Administrative Tools','Windows Administrative Tools','Windows Tools','Maintenance')",
            "  $clutterLnkRe = '(?i)^(control panel|windows tools|windows security|windows defender.*|windows backup|get started|microsoft store|notepad|snipping tool|sticky notes|steps recorder|character map|narrator|magnifier|on-screen keyboard|live captions|voice access|windows speech recognition|quick assist|wordpad|windows media player.*|task scheduler|event viewer|services|registry editor|performance monitor|resource monitor|system information|system configuration|disk cleanup|defragment.*|recovery drive|component services|computer management|odbc data sources.*|iscsi initiator|local security policy|windows memory diagnostic|print management|remote desktop connection|windows fax.*|tips|get help|feedback hub|xbox.*|solitaire.*|onedrive)$'",
            "  foreach ($smRoot in $smRoots) {",
            "    if (-not (Test-Path -LiteralPath $smRoot)) { continue }",
            "    foreach ($cDir in $clutterDirs) {",
            "      $dp = Join-Path $smRoot $cDir",
            "      if (Test-Path -LiteralPath $dp) {",
            "        try { Remove-Item -LiteralPath $dp -Recurse -Force -ErrorAction SilentlyContinue; $report.shortcuts_removed += 1 } catch {}",
            "      }",
            "    }",
            "    Get-ChildItem -LiteralPath $smRoot -Filter '*.lnk' -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object {",
            "      $bn = [System.IO.Path]::GetFileNameWithoutExtension($_.Name).Trim()",
            "      if ($bn -match $clutterLnkRe) {",
            "        try { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue; $report.shortcuts_removed += 1 } catch {}",
            "      }",
            "    }",
            "    Get-ChildItem -LiteralPath $smRoot -Directory -ErrorAction SilentlyContinue | ForEach-Object {",
            "      if (-not (Get-ChildItem -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue)) {",
            "        try { Remove-Item -LiteralPath $_.FullName -Force -ErrorAction SilentlyContinue } catch {}",
            "      }",
            "    }",
            "  }",
            "  # Disable telemetry, feedback, maintenance, update, Defender & background scheduled tasks",
            "  foreach ($taskPath in @('\\Microsoft\\Windows\\Application Experience\\','\\Microsoft\\Windows\\Autochk\\','\\Microsoft\\Windows\\Chkdsk\\','\\Microsoft\\Windows\\CloudExperienceHost\\','\\Microsoft\\Windows\\Customer Experience Improvement Program\\','\\Microsoft\\Windows\\Data Integrity Scan\\','\\Microsoft\\Windows\\Defrag\\','\\Microsoft\\Windows\\Diagnosis\\','\\Microsoft\\Windows\\DiskDiagnostic\\','\\Microsoft\\Windows\\ExploitGuard\\','\\Microsoft\\Windows\\Feedback\\Siuf\\','\\Microsoft\\Windows\\FileHistory\\','\\Microsoft\\Windows\\Flighting\\','\\Microsoft\\Windows\\InstallService\\','\\Microsoft\\Windows\\Maintenance\\','\\Microsoft\\Windows\\Maps\\','\\Microsoft\\Windows\\MemoryDiagnostic\\','\\Microsoft\\Windows\\Mobile Broadband Accounts\\','\\Microsoft\\Windows\\NetTrace\\','\\Microsoft\\Windows\\PI\\','\\Microsoft\\Windows\\Power Efficiency Diagnostics\\','\\Microsoft\\Windows\\PushToInstall\\','\\Microsoft\\Windows\\RetailDemo\\','\\Microsoft\\Windows\\Shell\\','\\Microsoft\\Windows\\Speech\\','\\Microsoft\\Windows\\Subscription\\','\\Microsoft\\Windows\\UpdateOrchestrator\\','\\Microsoft\\Windows\\WaaSMedic\\','\\Microsoft\\Windows\\Windows Defender\\','\\Microsoft\\Windows\\Windows Error Reporting\\','\\Microsoft\\Windows\\WindowsBackup\\','\\Microsoft\\Windows\\WindowsUpdate\\')) {",
            "    Get-ScheduledTask -TaskPath $taskPath -ErrorAction SilentlyContinue | ForEach-Object {",
            "      try { Disable-ScheduledTask -InputObject $_ -ErrorAction SilentlyContinue | Out-Null } catch {}",
            "    }",
            "  }",
            "  Get-ScheduledTask -TaskName 'MicrosoftEdgeUpdate*' -ErrorAction SilentlyContinue | ForEach-Object {",
            "    try { Disable-ScheduledTask -InputObject $_ -ErrorAction SilentlyContinue | Out-Null } catch {}",
            "  }",
            "  Add-Step ('Removed ' + $report.shortcuts_removed + ' Windows Tools, Control Panel, Accessibility & clutter Start Menu entries')",
            "} catch {}",
            "",
            "# 10. Clear Windows Update & temp caches to reclaim disk space (preserving Mockingbird job folder)",
            "try {",
            "  Remove-Item -Path 'C:\\Windows\\SoftwareDistribution\\Download\\*' -Recurse -Force -ErrorAction SilentlyContinue",
            "  Get-ChildItem -LiteralPath $env:TEMP -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'Mockingbird' } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue",
            "  Add-Step 'Cleared Windows Update & temporary caches'",
            "} catch {}",
            "",
            "$resParent = Split-Path -Path $resultFile -Parent",
            "if ($resParent -and -not (Test-Path -LiteralPath $resParent)) { New-Item -ItemType Directory -Path $resParent -Force | Out-Null }",
            "$json = ConvertTo-Json -InputObject $report -Depth 4",
            "[System.IO.File]::WriteAllText($resultFile, $json, [System.Text.UTF8Encoding]::new($false))",
            "",
        ]
    )


def write_strip_windows_app_engine_script(vm: VMProfile) -> Path:
    """Write Strip-Windows-AppEngine.ps1 into the VM's IPC folder and a copy in the shared Linux folder."""
    vm.coherence_ipc_dir.mkdir(parents=True, exist_ok=True)
    result_path = vm.coherence_ipc_dir / "strip_appengine_result.json"
    result_win = "\\\\tsclient\\MockingbirdIPC\\strip_appengine_result.json"
    script_text = build_strip_windows_app_engine_ps(
        result_win_path=result_win,
        keep_spooler=bool(getattr(vm, "redirect_printers", True)),
    )
    ipc_script = vm.coherence_ipc_dir / "strip_appengine.ps1"
    ipc_script.write_text(script_text, encoding="utf-8")

    # Also save a convenient standalone copy in shared folder in case user wants to inspect or run manually
    shared_dir = Path(vm.shared_folder or str(Path.home()))
    if shared_dir.is_dir():
        try:
            (shared_dir / "Strip-Windows-AppEngine.ps1").write_text(script_text, encoding="utf-8")
        except OSError:
            pass
    try:
        result_path.unlink(missing_ok=True)
    except OSError:
        pass
    return ipc_script


def _coherence_bridge_diagnostic(vm: VMProfile) -> str:
    """Return concise FreeRDP + X.224 + IPC diagnostics when the Windows Coherence bridge fails to handshake."""
    ipc = vm.coherence_ipc_dir
    proc_up = _is_coherence_host_proc_alive(vm)
    x224_ok, x224_info = probe_rdp_x224(vm, timeout=1.5)
    ready_val = ""
    sid_val = ""
    try:
        if (ipc / "ready").is_file():
            ready_val = (ipc / "ready").read_text(encoding="utf-8", errors="ignore").strip()
        if (ipc / "session.id").is_file():
            sid_val = (ipc / "session.id").read_text(encoding="utf-8", errors="ignore").strip()
    except OSError:
        pass
    log_lines: list[str] = []
    raw_lines: list[str] = []
    for log_p in (vm.vm_dir / "coherence_wlog.log", vm.vm_dir / "coherence.log"):
        if log_p.is_file():
            try:
                raw_lines.extend(
                    ln for ln in log_p.read_text(encoding="utf-8", errors="ignore").splitlines() if ln.strip()
                )
            except OSError:
                pass
    if raw_lines:
        filtered = [
            ln for ln in raw_lines
            if "warn_credential_args" not in ln
            and "load_map_from_xkbfile" not in ln
            and not ln.startswith("# Mockingbird")
        ]
        interesting = [
            ln for ln in filtered
            if any(k in ln.lower() for k in ("rail", "rdpdr", "drive", "error", "exec", "connect", "logon", "disc", "nla", "tls", "nego", "state", "mockingbird", "fail"))
        ]
        log_lines = interesting[-18:] if interesting else (filtered[-18:] if filtered else raw_lines[-10:])
    summary = (
        f"Bridge state: xfreerdp={'running' if proc_up else 'stopped'}, "
        f"rdp_x224={x224_info}, "
        f"ready={'yes (' + ready_val + ')' if ready_val else 'none'}, "
        f"expected_sid={sid_val[:8] or 'none'}"
    )
    if log_lines:
        return summary + "\n\nCoherence log:\n" + "\n".join(log_lines)
    return summary


def strip_windows_to_app_engine(
    vm: VMProfile,
    take_snapshot: bool = True,
    timeout_sec: int = 420,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> dict:
    """Safely deep-strip Windows inside the VM down to a minimal App-Only Engine over Coherence."""
    snap_ok = False
    snap_msg = ""
    if take_snapshot:
        if has_vm_snapshot(vm, "pre-app-engine-strip"):
            snap_ok = True
            snap_msg = "Kept existing safety snapshot 'pre-app-engine-strip'."
        else:
            if progress_cb:
                progress_cb("Creating safety snapshot 'pre-app-engine-strip'…")
            snap_ok, snap_msg = create_vm_snapshot(vm, "pre-app-engine-strip")

    if cancel_check and cancel_check():
        raise VMError("Cancelled.")

    if progress_cb:
        progress_cb("Connecting to unseen Coherence App Engine…")
    ready = wait_for_windows_coherence_ready(
        vm,
        timeout_sec=120,
        progress_cb=progress_cb,
        cancel_check=cancel_check,
    )
    if not ready:
        raise VMError(
            "Timed out waiting for Windows Coherence. Make sure Windows boots and Remote Desktop is enabled."
        )

    write_strip_windows_app_engine_script(vm)
    result_path = vm.coherence_ipc_dir / "strip_appengine_result.json"
    status_path = vm.coherence_ipc_dir / "strip_appengine_status.txt"
    host_err_path = vm.coherence_ipc_dir / "host.ps1.err"
    for p in (status_path, host_err_path):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass

    strip_payload = {
        "type": "run_script",
        "script_path": "\\\\tsclient\\MockingbirdIPC\\strip_appengine.ps1",
        "result_path": "\\\\tsclient\\MockingbirdIPC\\strip_appengine_result.json",
        "status_path": "\\\\tsclient\\MockingbirdIPC\\strip_appengine_status.txt",
    }

    if progress_cb:
        progress_cb("Connecting to Windows Coherence bridge…")
    _dispatch_via_coherence_bridge(vm, strip_payload, title="Strip Windows to App Engine")

    last_status = "Waiting for Windows Coherence bridge handshake…"
    bridge_connected = False
    fallback_stage = 0
    start_ts = time.monotonic()
    deadline = start_ts + timeout_sec
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            raise VMError("Cancelled.")
        if host_err_path.is_file() and host_err_path.stat().st_size > 0:
            err_txt = host_err_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
            raise VMError(f"Windows Coherence bridge error:\n\n{err_txt[:600]}")
        if not bridge_connected and is_coherence_host_alive(vm):
            bridge_connected = True
            if not status_path.is_file():
                last_status = "Coherence bridge connected — starting Windows strip script…"
                if progress_cb:
                    progress_cb(last_status)
        if not bridge_connected and fallback_stage == 0 and (time.monotonic() - start_ts) > 14.0:
            fallback_stage = 1
            last_status = "Retrying Coherence bridge with NLA + direct PowerShell RemoteApp…"
            if progress_cb:
                progress_cb(last_status)
            try:
                _dispatch_via_coherence_bridge(
                    vm,
                    strip_payload,
                    title="Strip Windows to App Engine",
                    use_conhost=False,
                    force_respawn=True,
                    prefer_nla=True,
                )
            except VMError as nla_err:
                # Immediately surface explicit credential errors; otherwise fall straight through to compat stage
                if "rejected the coherence sign-in credentials" in str(nla_err).lower() or "requires a password" in str(nla_err).lower():
                    raise
                fallback_stage = 2
                last_status = "NLA unavailable — retrying with compatibility RemoteApp mode…"
                if progress_cb:
                    progress_cb(last_status)
                _dispatch_via_coherence_bridge(
                    vm,
                    strip_payload,
                    title="Strip Windows to App Engine",
                    use_conhost=False,
                    force_respawn=True,
                    compat_only=True,
                )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage == 1 and (time.monotonic() - start_ts) > 16.0:
            fallback_stage = 2
            last_status = "Retrying Coherence bridge in compatibility RemoteApp mode (no /gfx)…"
            if progress_cb:
                progress_cb(last_status)
            _dispatch_via_coherence_bridge(
                vm,
                strip_payload,
                title="Strip Windows to App Engine",
                use_conhost=False,
                force_respawn=True,
                compat_only=True,
            )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage >= 2 and (time.monotonic() - start_ts) > 18.0:
            diag = _coherence_bridge_diagnostic(vm)
            raise VMError(
                "Windows Coherence bridge did not respond (headless, NLA, and compatibility RemoteApp attempts timed out).\n\n"
                "Make sure Windows is signed in (not on the Lock Screen), Remote Desktop is enabled, "
                "and no full-desktop session is holding the RDP shell.\n\n"
                + diag
            )
        if status_path.is_file():
            try:
                st_txt = status_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
                if st_txt and st_txt != last_status:
                    last_status = st_txt
                    if progress_cb:
                        progress_cb(st_txt)
                    # Extend idle deadline while Windows is actively making step-by-step progress
                    deadline = max(deadline, time.monotonic() + 180)
            except OSError:
                pass
        if result_path.is_file() and result_path.stat().st_size > 10:
            try:
                raw = result_path.read_text(encoding="utf-8-sig", errors="ignore")
                data = json.loads(raw)
                if isinstance(data, dict):
                    if data.get("ok") is False:
                        raise VMError(str(data.get("error") or "Strip script failed inside Windows."))
                    vm.stripped_app_engine = True
                    vm.coherence_only = True
                    save_vm(vm)
                    try:
                        if progress_cb:
                            progress_cb("Refreshing Windows Start Menu app list…")
                        sync_windows_start_menu_apps(vm, timeout_sec=15)
                    except Exception:
                        pass
                    data["snapshot_created"] = snap_ok
                    data["snapshot_note"] = snap_msg
                    return data
            except VMError:
                raise
            except Exception:
                pass
        time.sleep(0.35)

    raise VMError(
        f"Timed out waiting for Windows to finish stripping (last status: {last_status}).\n\n"
        "If an Administrator UAC prompt appeared or was blocked on Secure Desktop, press Left Arrow + Enter "
        "or run \\\\tsclient\\LinuxHome\\Strip-Windows-AppEngine.ps1 as Administrator inside Maintenance Desktop."
    )


def configure_windows_uac_for_coherence(
    vm: VMProfile,
    auto_approve: bool = True,
    timeout_sec: int = 90,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> str:
    """Fix Windows UAC behavior for Coherence RemoteApp (disable Secure Desktop mouse blocking and optionally auto-approve)."""
    if progress_cb:
        progress_cb("Connecting to Windows Coherence…")
    ready = wait_for_windows_coherence_ready(
        vm,
        timeout_sec=120,
        progress_cb=progress_cb,
        cancel_check=cancel_check,
    )
    if not ready:
        raise VMError("Timed out waiting for Windows Coherence. Make sure Windows is booted with Remote Desktop enabled.")

    vm.coherence_ipc_dir.mkdir(parents=True, exist_ok=True)
    result_path = vm.coherence_ipc_dir / "uac_fix_result.txt"
    status_path = vm.coherence_ipc_dir / "uac_fix_status.txt"
    host_err_path = vm.coherence_ipc_dir / "host.ps1.err"
    for p in (result_path, status_path, host_err_path):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass

    consent_val = 0 if auto_approve else 5
    user_consent_val = 0 if auto_approve else 3
    installer_det = 0 if auto_approve else 1
    res_win = "\\\\tsclient\\MockingbirdIPC\\uac_fix_result.txt"
    ps_text = "\r\n".join(
        [
            "$ErrorActionPreference = 'SilentlyContinue'",
            f"$outFile = if ($env:MB_RESULT_FILE) {{ $env:MB_RESULT_FILE }} else {{ '{res_win}' }}",
            "$uac = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'",
            "New-Item -Path $uac -Force | Out-Null",
            "Set-ItemProperty -Path $uac -Name 'PromptOnSecureDesktop' -Type DWord -Value 0",
            "Set-ItemProperty -Path $uac -Name 'EnableUIADesktopToggle' -Type DWord -Value 1",
            "Set-ItemProperty -Path $uac -Name 'EnableLinkedConnections' -Type DWord -Value 1",
            f"Set-ItemProperty -Path $uac -Name 'ConsentPromptBehaviorAdmin' -Type DWord -Value {consent_val}",
            f"Set-ItemProperty -Path $uac -Name 'ConsentPromptBehaviorUser' -Type DWord -Value {user_consent_val}",
            f"Set-ItemProperty -Path $uac -Name 'EnableInstallerDetection' -Type DWord -Value {installer_det}",
            "[System.IO.File]::WriteAllText($outFile, 'OK', [System.Text.UTF8Encoding]::new($false))",
            "",
        ]
    )
    (vm.coherence_ipc_dir / "uac_coherence_fix.ps1").write_text(ps_text, encoding="utf-8")

    shared_dir = Path(vm.shared_folder or str(Path.home()))
    if shared_dir.is_dir():
        try:
            (shared_dir / "Fix-Windows-UAC.ps1").write_text(ps_text, encoding="utf-8")
        except OSError:
            pass

    uac_payload = {
        "type": "run_script",
        "script_path": "\\\\tsclient\\MockingbirdIPC\\uac_coherence_fix.ps1",
        "result_path": "\\\\tsclient\\MockingbirdIPC\\uac_fix_result.txt",
        "status_path": "\\\\tsclient\\MockingbirdIPC\\uac_fix_status.txt",
    }

    if progress_cb:
        progress_cb("Connecting to Windows Coherence bridge…")
    _dispatch_via_coherence_bridge(vm, uac_payload, title="Fix Windows UAC for Coherence")

    last_status = "Waiting for Windows Coherence bridge handshake…"
    bridge_connected = False
    fallback_stage = 0
    start_ts = time.monotonic()
    deadline = start_ts + timeout_sec
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            raise VMError("Cancelled.")
        if host_err_path.is_file() and host_err_path.stat().st_size > 0:
            err_txt = host_err_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
            raise VMError(f"Windows Coherence bridge error:\n\n{err_txt[:600]}")
        if not bridge_connected and is_coherence_host_alive(vm):
            bridge_connected = True
            if not status_path.is_file():
                last_status = "Coherence bridge connected — applying UAC settings…"
                if progress_cb:
                    progress_cb(last_status)
        if not bridge_connected and fallback_stage == 0 and (time.monotonic() - start_ts) > 14.0:
            fallback_stage = 1
            last_status = "Retrying Coherence bridge with NLA + direct PowerShell RemoteApp…"
            if progress_cb:
                progress_cb(last_status)
            try:
                _dispatch_via_coherence_bridge(
                    vm,
                    uac_payload,
                    title="Fix Windows UAC for Coherence",
                    use_conhost=False,
                    force_respawn=True,
                    prefer_nla=True,
                )
            except VMError as nla_err:
                if "rejected the coherence sign-in credentials" in str(nla_err).lower() or "requires a password" in str(nla_err).lower():
                    raise
                fallback_stage = 2
                last_status = "NLA unavailable — retrying with compatibility RemoteApp mode…"
                if progress_cb:
                    progress_cb(last_status)
                _dispatch_via_coherence_bridge(
                    vm,
                    uac_payload,
                    title="Fix Windows UAC for Coherence",
                    use_conhost=False,
                    force_respawn=True,
                    compat_only=True,
                )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage == 1 and (time.monotonic() - start_ts) > 16.0:
            fallback_stage = 2
            last_status = "Retrying Coherence bridge in compatibility RemoteApp mode (no /gfx)…"
            if progress_cb:
                progress_cb(last_status)
            _dispatch_via_coherence_bridge(
                vm,
                uac_payload,
                title="Fix Windows UAC for Coherence",
                use_conhost=False,
                force_respawn=True,
                compat_only=True,
            )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage >= 2 and (time.monotonic() - start_ts) > 18.0:
            diag = _coherence_bridge_diagnostic(vm)
            raise VMError(
                "Windows Coherence bridge did not respond (headless, NLA, and compatibility RemoteApp attempts timed out).\n\n"
                "Make sure Windows is signed in (not on the Lock Screen), Remote Desktop is enabled, "
                "and no full-desktop session is holding the RDP shell.\n\n"
                + diag
            )
        if status_path.is_file():
            try:
                st_txt = status_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
                if st_txt and st_txt != last_status:
                    last_status = st_txt
                    if progress_cb:
                        progress_cb(st_txt)
            except OSError:
                pass
        if result_path.is_file() and result_path.stat().st_size > 0:
            raw = result_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
            if raw.startswith("{"):
                try:
                    err_obj = json.loads(raw)
                    if isinstance(err_obj, dict) and err_obj.get("ok") is False:
                        raise VMError(str(err_obj.get("error") or "UAC fix failed inside Windows."))
                except VMError:
                    raise
                except Exception:
                    pass
            if auto_approve:
                return (
                    "UAC is now set to auto-approve administrator apps in Coherence mode "
                    "(with Secure Desktop disabled and Windows 11 app support preserved)."
                )
            return (
                "Windows Secure Desktop has been disabled for UAC prompts so Yes/No buttons "
                "now accept mouse clicks in Coherence mode."
            )
        time.sleep(0.35)

    raise VMError(
        f"Timed out waiting for the UAC fix to finish (last status: {last_status}).\n\n"
        "If a UAC prompt appeared, accept it once with the keyboard (Left Arrow, Enter) — "
        "or open Maintenance Desktop and run \\\\tsclient\\LinuxHome\\Fix-Windows-UAC.ps1 as Administrator."
    )


VIRTIO_MSI_URLS = [
    "https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/stable-virtio/virtio-win-gt-x64.msi",
    "https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/latest-virtio/virtio-win-gt-x64.msi",
]


def _ensure_virtio_net_msi_cached(progress_cb: Optional[Callable[[str], None]] = None) -> Optional[Path]:
    """Download and cache the official Red Hat VirtIO Windows driver MSI on the Linux host."""
    cache_dir = DATA_DIR / "cache"
    cache_dir.mkdir(parents=True, exist_ok=True)
    msi_path = cache_dir / "virtio-win-gt-x64.msi"
    if msi_path.is_file() and msi_path.stat().st_size > 1_000_000:
        try:
            with open(msi_path, "rb") as fh:
                if fh.read(4) == b"\xd0\xcf\x11\xe0":
                    return msi_path
        except OSError:
            pass

    for url in VIRTIO_MSI_URLS:
        tmp_path = cache_dir / f".virtio-win-gt-x64.{os.getpid()}.tmp"
        try:
            if progress_cb:
                progress_cb("Downloading official Red Hat VirtIO 10 Gbps network driver on Linux host…")
            req = urllib.request.Request(url, headers={"User-Agent": "Mockingbird/1.0"})
            with urllib.request.urlopen(req, timeout=35) as resp, open(tmp_path, "wb") as out:
                while True:
                    chunk = resp.read(256 * 1024)
                    if not chunk:
                        break
                    out.write(chunk)
            if tmp_path.stat().st_size > 1_000_000:
                with open(tmp_path, "rb") as fh:
                    if fh.read(4) == b"\xd0\xcf\x11\xe0":
                        tmp_path.replace(msi_path)
                        return msi_path
        except Exception:
            pass
        finally:
            try:
                tmp_path.unlink(missing_ok=True)
            except OSError:
                pass
    return None


def fix_windows_internet_in_coherence(
    vm: VMProfile,
    timeout_sec: int = 180,
    install_virtio_nic: bool = True,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> dict:
    """Repair Windows 11 internet speed/connectivity, optionally stage VirtIO 10 Gbps NetKVM driver, and run live throughput diagnostics."""
    vm.coherence_ipc_dir.mkdir(parents=True, exist_ok=True)
    virtio_msi_ipc = vm.coherence_ipc_dir / "virtio-win-gt-x64.msi"
    has_virtio_msi = False
    if install_virtio_nic and vm.os_type == "windows":
        cached_msi = _ensure_virtio_net_msi_cached(progress_cb=progress_cb)
        if cached_msi is not None and cached_msi.is_file():
            try:
                shutil.copyfile(cached_msi, virtio_msi_ipc)
                has_virtio_msi = True
            except OSError:
                has_virtio_msi = False

    if progress_cb:
        progress_cb("Connecting to Windows Coherence…")
    ready = wait_for_windows_coherence_ready(
        vm,
        timeout_sec=120,
        progress_cb=progress_cb,
        cancel_check=cancel_check,
    )
    if not ready:
        raise VMError("Timed out waiting for Windows Coherence. Make sure Windows is booted with Remote Desktop enabled.")

    result_path = vm.coherence_ipc_dir / "net_fix_result.json"
    status_path = vm.coherence_ipc_dir / "net_fix_status.txt"
    host_err_path = vm.coherence_ipc_dir / "host.ps1.err"
    for p in (result_path, status_path, host_err_path):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass

    res_win = "\\\\tsclient\\MockingbirdIPC\\net_fix_result.json"
    msi_win = "\\\\tsclient\\MockingbirdIPC\\virtio-win-gt-x64.msi" if has_virtio_msi else ""
    ps_text = "\r\n".join(
        [
            "$ErrorActionPreference = 'SilentlyContinue'",
            f"$outFile = if ($env:MB_RESULT_FILE) {{ $env:MB_RESULT_FILE }} else {{ '{res_win}' }}",
            "$statusFile = $env:MB_STATUS_FILE",
            f"$virtioMsiSrc = '{msi_win}'",
            "function Write-NetStatus($m) { if ($statusFile) { try { [System.IO.File]::WriteAllText($statusFile, $m, [System.Text.UTF8Encoding]::new($false)) } catch {} } }",
            "$rep = [ordered]@{ ok = $true; adapter = ''; nic_desc = ''; gpu_desc = ''; vbs_status = 'Unknown'; wsearch_status = 'Unknown'; warpjit_status = 'Unknown'; disk_bus = ''; top_cpu = ''; ipv4 = ''; gateway = ''; dns = ''; ncsi = ''; tcp_direct_ok = $false; dns_ok = $false; https_ok = $false; https_error = ''; speed_mbps = -1; speed_bytes = 0; speed_error = ''; virtio_driver_ready = $false; virtio_installed_now = $false; virtio_error = ''; qxl_driver_ready = $false; vioscsi_driver_ready = $false; vioscsi_pnp_active = $false; stopped_services = @(); actions = @(); reboot_needed = $false }",
            "function Add-Act($m) { $rep.actions += $m; Write-NetStatus $m }",
            "",
            "Write-NetStatus 'Step 1/5: Restoring Start Menu Search (WSearch), WARP UI JIT renderer (WarpJITSvc), UdkUserSvc & networking…'",
            "$autoSvcs = @('nsi','Dhcp','Dnscache','NlaSvc','Netman','netprofm','Wcmsvc','BFE','MpsSvc','Ndu','iphlpsvc','LanmanWorkstation','CryptSvc','WSearch')",
            "$manSvcs = @('WdNisDrv','NcbService','dot3svc','NcdAutoSetup','WinHttpAutoProxySvc','BITS','lmhosts','IKEEXT','PolicyAgent','NetSetupSvc','DusmSvc','msiserver','UdkUserSvc','WarpJITSvc','AppReadiness')",
            "foreach ($s in $autoSvcs) {",
            "  $rk = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\' + $s",
            "  if (Test-Path $rk) { Set-ItemProperty -Path $rk -Name 'Start' -Type DWord -Value 2 -ErrorAction SilentlyContinue }",
            "  Set-Service -Name $s -StartupType Automatic -ErrorAction SilentlyContinue",
            "  Start-Service -Name $s -ErrorAction SilentlyContinue",
            "}",
            "try { Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\WSearch' -Name 'DelayedAutostart' -Type DWord -Value 1 -ErrorAction SilentlyContinue } catch {}",
            "foreach ($s in $manSvcs) {",
            "  $rk = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\' + $s",
            "  if (Test-Path $rk) { Set-ItemProperty -Path $rk -Name 'Start' -Type DWord -Value 3 -ErrorAction SilentlyContinue }",
            "  Set-Service -Name $s -StartupType Manual -ErrorAction SilentlyContinue",
            "}",
            "# Restore per-user UdkUserSvc_* instances (disabling it causes Start Menu / XAML shell freezes)",
            "Get-ChildItem -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Services' -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like 'UdkUserSvc*' } | ForEach-Object {",
            "  try {",
            "    Set-ItemProperty -Path $_.PSPath -Name 'Start' -Type DWord -Value 3 -ErrorAction SilentlyContinue",
            "    Start-Service -Name $_.PSChildName -ErrorAction SilentlyContinue",
            "  } catch {}",
            "}",
            "foreach ($s in @('WinHttpAutoProxySvc','BITS','NcbService','msiserver','WarpJITSvc','WSearch')) { Start-Service -Name $s -ErrorAction SilentlyContinue }",
            "try {",
            "  $wsObj = Get-Service -Name 'WSearch' -ErrorAction SilentlyContinue",
            "  if ($wsObj) { $rep.wsearch_status = [string]$wsObj.Status }",
            "  $wjObj = Get-Service -Name 'WarpJITSvc' -ErrorAction SilentlyContinue",
            "  if ($wjObj) { $rep.warpjit_status = [string]$wjObj.Status + ' (' + [string]$wjObj.StartType + ')' }",
            "} catch {}",
            "try {",
            "  $dg = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard'",
            "  New-Item -Path $dg -Force | Out-Null",
            "  Set-ItemProperty -Path $dg -Name 'EnableVirtualizationBasedSecurity' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $dg -Name 'RequirePlatformSecurityFeatures' -Type DWord -Value 0",
            "  $hvci = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard\\Scenarios\\HypervisorEnforcedCodeIntegrity'",
            "  New-Item -Path $hvci -Force | Out-Null",
            "  Set-ItemProperty -Path $hvci -Name 'Enabled' -Type DWord -Value 0",
            "  Start-Process bcdedit.exe -ArgumentList '/set hypervisorlaunchtype off' -WindowStyle Hidden -Wait",
            "  $dgCim = Get-CimInstance -ClassName Win32_DeviceGuard -Namespace root\\Microsoft\\Windows\\DeviceGuard -ErrorAction SilentlyContinue",
            "  if ($dgCim) {",
            "    $vbsCode = [int]$dgCim.VirtualizationBasedSecurityStatus",
            "    $rep.vbs_status = if ($vbsCode -eq 2) { 'Running (slows VM 5x — reboot to disable)' } elseif ($vbsCode -eq 1) { 'Enabled (not running)' } else { 'Off (fast)' }",
            "    if ($vbsCode -eq 2) { $rep.reboot_needed = $true }",
            "  }",
            "} catch {}",
            "Add-Act 'Restored WSearch (Start Menu), WarpJITSvc (UI GPU JIT), UdkUserSvc & enforced VBS/HVCI off'",
            "",
            "Write-NetStatus 'Step 2/5: Installing VirtIO 10 Gbps NIC, VirtIO-SCSI Disk, QXL WDDM 2D GPU & RNG drivers…'",
            "$hasNetKvm = $false",
            "$hasQxl = $false",
            "$hasVioScsi = $false",
            "try {",
            "  $drvOut = (& pnputil.exe /enum-drivers 2>$null) -join \"`n\"",
            "  if ($drvOut -match 'netkvm\\.inf') { $hasNetKvm = $true }",
            "  if ($drvOut -match 'qxldod\\.inf|qxl\\.inf') { $hasQxl = $true }",
            "  if ($drvOut -match 'vioscsi\\.inf') { $hasVioScsi = $true }",
            "} catch {}",
            "if ((-not $hasNetKvm -or -not $hasQxl -or -not $hasVioScsi) -and $virtioMsiSrc -and (Test-Path -LiteralPath $virtioMsiSrc)) {",
            "  try {",
            "    $pubDir = 'C:\\Users\\Public\\Mockingbird'",
            "    New-Item -ItemType Directory -Path $pubDir -Force | Out-Null",
            "    $localMsi = Join-Path $pubDir 'virtio-win-gt-x64.msi'",
            "    Copy-Item -LiteralPath $virtioMsiSrc -Destination $localMsi -Force",
            "    # Read exact driver Feature IDs from the MSI database (avoids exit-2711 on version differences & skips all guest-agent services)",
            "    $msiFeats = @()",
            "    try {",
            "      $wi = New-Object -ComObject WindowsInstaller.Installer",
            "      $db = $wi.GetType().InvokeMember('OpenDatabase', 'InvokeMethod', $null, $wi, @($localMsi, 0))",
            "      $vw = $db.GetType().InvokeMember('OpenView', 'InvokeMethod', $null, $db, @('SELECT Feature FROM Feature'))",
            "      [void]$vw.GetType().InvokeMember('Execute', 'InvokeMethod', $null, $vw, $null)",
            "      while ($true) {",
            "        $rec = $vw.GetType().InvokeMember('Fetch', 'InvokeMethod', $null, $vw, $null)",
            "        if ($null -eq $rec) { break }",
            "        $fn = [string]$rec.GetType().InvokeMember('StringData', 'GetProperty', $null, $rec, @(1))",
            "        if ($fn) { $msiFeats += $fn }",
            "      }",
            "      [void]$vw.GetType().InvokeMember('Close', 'InvokeMethod', $null, $vw, $null)",
            "    } catch {}",
            "    $wantedFeats = @()",
            "    if ($msiFeats.Count -gt 0) {",
            "      foreach ($f in $msiFeats) {",
            "        if ($f -match '(?i)(agent|qemu|spice|balloon|gpudo|viogpu|fwcfg|pvpanic|virtiofs|viofs|sriov|ivshmem)') { continue }",
            "        if ($f -match '(?i)(network|netkvm|vioscsi|viostor|qxldod|qxl|viorng|rng)') { $wantedFeats += $f }",
            "      }",
            "    }",
            "    if ($wantedFeats.Count -gt 0) {",
            "      $featArg = ($wantedFeats | Select-Object -Unique) -join ','",
            "      Write-NetStatus ('Step 2/5: Installing Red Hat VirtIO drivers (' + $featArg + ')…')",
            "      $mp = Start-Process msiexec.exe -ArgumentList ('/i \"' + $localMsi + '\" /qn /norestart ADDLOCAL=' + $featArg) -WindowStyle Hidden -Wait -PassThru",
            "      if ($mp.ExitCode -ne 0 -and $mp.ExitCode -ne 3010) { $rep.virtio_error = 'msiexec exit ' + [string]$mp.ExitCode }",
            "    } else {",
            "      foreach ($fbFeat in @('FE_network_driver','FE_vioscsi_driver','FE_qxldod_driver','FE_qxl_driver','FE_viorng_driver')) {",
            "        $null = Start-Process msiexec.exe -ArgumentList ('/i \"' + $localMsi + '\" /qn /norestart ADDLOCAL=' + $fbFeat) -WindowStyle Hidden -Wait -PassThru",
            "      }",
            "    }",
            "    $drvOut2 = (& pnputil.exe /enum-drivers 2>$null) -join \"`n\"",
            "    if ($drvOut2 -match 'netkvm\\.inf') { if (-not $hasNetKvm) { $rep.virtio_installed_now = $true }; $hasNetKvm = $true }",
            "    if ($drvOut2 -match 'qxldod\\.inf|qxl\\.inf') { if (-not $hasQxl) { $rep.reboot_needed = $true }; $hasQxl = $true }",
            "    if ($drvOut2 -match 'vioscsi\\.inf') { $hasVioScsi = $true }",
            "  } catch {",
            "    $rep.virtio_error = [string]$_.Exception.Message",
            "  }",
            "}",
            "# Ensure vioscsi is marked BOOT_START (Start=0) whenever installed, and check if it is live-bound to the PCI HBA",
            "$vioscsiActive = $false",
            "try {",
            "  $vKey = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\vioscsi'",
            "  if (Test-Path $vKey) {",
            "    Set-ItemProperty -Path $vKey -Name 'Start' -Type DWord -Value 0 -ErrorAction SilentlyContinue",
            "    Remove-Item -Path (Join-Path $vKey 'StartOverride') -Recurse -Force -ErrorAction SilentlyContinue",
            "  }",
            "  $scsiDev = Get-PnpDevice -ErrorAction SilentlyContinue | Where-Object { ($_.InstanceId -like '*VEN_1AF4&DEV_1004*' -or $_.InstanceId -like '*VEN_1AF4&DEV_1048*') -and $_.Status -eq 'OK' } | Select-Object -First 1",
            "  if ($scsiDev -and (Test-Path 'C:\\Windows\\System32\\drivers\\vioscsi.sys') -and (Test-Path $vKey)) {",
            "    $vioscsiActive = $true",
            "  }",
            "} catch {}",
            "$rep.virtio_driver_ready = $hasNetKvm",
            "$rep.qxl_driver_ready = $hasQxl",
            "$rep.vioscsi_driver_ready = $hasVioScsi",
            "$rep.vioscsi_pnp_active = $vioscsiActive",
            "try {",
            "  $gpu = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Select-Object -First 1",
            "  if ($gpu) { $rep.gpu_desc = [string]$gpu.Name }",
            "  $diskObj = Get-CimInstance Win32_DiskDrive -ErrorAction SilentlyContinue | Select-Object -First 1",
            "  if ($diskObj) { $rep.disk_bus = [string]$diskObj.Model + ' (' + [string]$diskObj.InterfaceType + ')' }",
            "} catch {}",
            "",
            "Write-NetStatus 'Step 3/5: Fixing Start Menu blank search, disabling heavy DWM shaders, 60 FPS RDP & NIC tuning…'",
            "try {",
            "  # Unblock UWP background search host (fixing blank Start Menu with infinite scrolling bar) while keeping Bing/Web search OFF",
            "  Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\AppPrivacy' -Name 'LetAppsRunInBackground' -ErrorAction SilentlyContinue",
            "  Remove-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications' -Name 'GlobalUserDisabled' -ErrorAction SilentlyContinue",
            "  foreach ($epKey in @('HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer','HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Explorer')) {",
            "    New-Item -Path $epKey -Force | Out-Null",
            "    Set-ItemProperty -Path $epKey -Name 'DisableSearchBoxSuggestions' -Type DWord -Value 1",
            "  }",
            "  $srchCu = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search'",
            "  New-Item -Path $srchCu -Force | Out-Null",
            "  Set-ItemProperty -Path $srchCu -Name 'BackgroundAppGlobalToggle' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $srchCu -Name 'BingSearchEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $srchCu -Name 'CortanaConsent' -Type DWord -Value 0",
            "  $srchSet = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\SearchSettings'",
            "  New-Item -Path $srchSet -Force | Out-Null",
            "  Set-ItemProperty -Path $srchSet -Name 'IsDynamicSearchBoxEnabled' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $srchSet -Name 'IsDeviceSearchHistoryEnabled' -Type DWord -Value 0",
            "  $wsPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Search'",
            "  New-Item -Path $wsPol -Force | Out-Null",
            "  Set-ItemProperty -Path $wsPol -Name 'DisableWebSearch' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $wsPol -Name 'ConnectedSearchUseWeb' -Type DWord -Value 0",
            "  $adv = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'",
            "  if (Test-Path $adv) {",
            "    Set-ItemProperty -Path $adv -Name 'TaskbarAnimations' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'ListviewAlphaSelect' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'ListviewShadow' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'Start_IrisRecommendations' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'Start_AccountNotifications' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'Start_TrackDocs' -Type DWord -Value 0",
            "    Set-ItemProperty -Path $adv -Name 'Start_TrackProgs' -Type DWord -Value 0",
            "  }",
            "  # Actually turn off heavy DWM/WARP fade, slide, shadow & acrylic shaders (VisualFXSetting=2 alone does not flip UserPreferencesMask)",
            "  $pers = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'",
            "  New-Item -Path $pers -Force | Out-Null",
            "  Set-ItemProperty -Path $pers -Name 'EnableTransparency' -Type DWord -Value 0",
            "  $ve = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects'",
            "  New-Item -Path $ve -Force | Out-Null",
            "  Set-ItemProperty -Path $ve -Name 'VisualFXSetting' -Type DWord -Value 2",
            "  $desk = 'HKCU:\\Control Panel\\Desktop'",
            "  Set-ItemProperty -Path $desk -Name 'UserPreferencesMask' -Type Binary -Value ([byte[]](0x90,0x12,0x03,0x80,0x10,0x00,0x00,0x00))",
            "  Set-ItemProperty -Path $desk -Name 'DragFullWindows' -Value '0'",
            "  Set-ItemProperty -Path $desk -Name 'MenuShowDelay' -Value '0'",
            "  $wm = 'HKCU:\\Control Panel\\Desktop\\WindowMetrics'",
            "  if (Test-Path $wm) { Set-ItemProperty -Path $wm -Name 'MinAnimate' -Value '0' }",
            "  $dwmCu = 'HKCU:\\Software\\Microsoft\\Windows\\DWM'",
            "  New-Item -Path $dwmCu -Force | Out-Null",
            "  Set-ItemProperty -Path $dwmCu -Name 'EnableAeroPeek' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $dwmCu -Name 'AlwaysHibernateThumbnails' -Type DWord -Value 0",
            "  $sysPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\System'",
            "  New-Item -Path $sysPol -Force | Out-Null",
            "  Set-ItemProperty -Path $sysPol -Name 'DisableAcrylicBackgroundOnLogon' -Type DWord -Value 1",
            "  # Foreground UI responsiveness boost (short variable quanta prioritizing active desktop apps)",
            "  Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\PriorityControl' -Name 'Win32PrioritySeparation' -Type DWord -Value 38 -ErrorAction SilentlyContinue",
            "  # Unlock 60 FPS RDP Desktop, disable Continuous Network Detect throttling & heavy software compression",
            "  $tsPol = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services'",
            "  New-Item -Path $tsPol -Force | Out-Null",
            "  Set-ItemProperty -Path $tsPol -Name 'MaxCompressionLevel' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $tsPol -Name 'AVC444ModePreferred' -Type DWord -Value 0",
            "  Set-ItemProperty -Path $tsPol -Name 'SelectNetworkDetect' -Type DWord -Value 3",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableWallpaper' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableMenuAnims' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $tsPol -Name 'fDisableFullWindowDrag' -Type DWord -Value 1",
            "  $rdpTcp = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp'",
            "  if (Test-Path $rdpTcp) { Set-ItemProperty -Path $rdpTcp -Name 'DWMFRAMEINTERVAL' -Type DWord -Value 15 }",
            "  Start-Process powercfg.exe -ArgumentList '/setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c' -WindowStyle Hidden -Wait",
            "  # Re-register Start Menu / Search shell package and restart SearchHost & StartMenuExperienceHost so local search works immediately",
            "  Get-AppxPackage -AllUsers 'MicrosoftWindows.Client.CBS' -ErrorAction SilentlyContinue | ForEach-Object {",
            "    $m = Join-Path $_.InstallLocation 'AppXManifest.xml'",
            "    if (Test-Path $m) { try { Add-AppxPackage -DisableDevelopmentMode -Register $m -ErrorAction SilentlyContinue } catch {} }",
            "  }",
            "  foreach ($shProc in @('SearchHost','StartMenuExperienceHost')) { Stop-Process -Name $shProc -Force -ErrorAction SilentlyContinue }",
            "  # Network stack & IPv4/NCSI/TCP tuning",
            "  $tcp6 = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip6\\Parameters'",
            "  New-Item -Path $tcp6 -Force | Out-Null",
            "  Set-ItemProperty -Path $tcp6 -Name 'DisabledComponents' -Type DWord -Value 32",
            "  $ncsiKey = 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\NlaSvc\\Parameters\\Internet'",
            "  New-Item -Path $ncsiKey -Force | Out-Null",
            "  Set-ItemProperty -Path $ncsiKey -Name 'EnableActiveProbing' -Type DWord -Value 1",
            "  Remove-ItemProperty -Path 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\NetworkConnectivityStatusIndicator' -Name 'NoActiveProbe' -ErrorAction SilentlyContinue",
            "  Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name 'ProxyEnable' -Type DWord -Value 0 -ErrorAction SilentlyContinue",
            "  Start-Process netsh.exe -ArgumentList 'winhttp reset proxy' -WindowStyle Hidden -Wait",
            "  Start-Process netsh.exe -ArgumentList 'int tcp set global autotuninglevel=normal' -WindowStyle Hidden -Wait",
            "  Start-Process netsh.exe -ArgumentList 'int tcp set global rsc=disabled' -WindowStyle Hidden -Wait",
            "  Start-Process netsh.exe -ArgumentList 'int tcp set global ecncapability=disabled' -WindowStyle Hidden -Wait",
            "  Start-Process netsh.exe -ArgumentList 'int tcp set global rss=enabled' -WindowStyle Hidden -Wait",
            "  Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled False -ErrorAction SilentlyContinue",
            "} catch {}",
            "$upAdapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'Up' })",
            "foreach ($ad in $upAdapters) {",
            "  $rep.adapter = [string]$ad.Name",
            "  $rep.nic_desc = [string]$ad.InterfaceDescription",
            "  try { Set-DnsClientServerAddress -InterfaceIndex $ad.ifIndex -ServerAddresses @('1.1.1.1','8.8.8.8') -ErrorAction SilentlyContinue } catch {}",
            "  try { Disable-NetAdapterChecksumOffload -Name $ad.Name -NoRestart -Confirm:$false -ErrorAction SilentlyContinue } catch {}",
            "  try { Disable-NetAdapterLso -Name $ad.Name -NoRestart -Confirm:$false -ErrorAction SilentlyContinue } catch {}",
            "  try { Disable-NetAdapterRsc -Name $ad.Name -NoRestart -Confirm:$false -ErrorAction SilentlyContinue } catch {}",
            "  try { Disable-NetAdapterPowerManagement -Name $ad.Name -NoRestart -Confirm:$false -ErrorAction SilentlyContinue } catch {}",
            "  foreach ($rkName in @('*InterruptModeration','*IPChecksumOffloadIPv4','*TCPChecksumOffloadIPv4','*UDPChecksumOffloadIPv4','*TCPChecksumOffloadIPv6','*UDPChecksumOffloadIPv6','*LsoV2IPv4','*LsoV2IPv6','*RscIPv4','*RscIPv6','*EEE','*FlowControl','*PMNSOffload','*PMARPOffload')) {",
            "    try { Set-NetAdapterAdvancedProperty -Name $ad.Name -RegistryKeyword $rkName -RegistryValue 0 -NoRestart -ErrorAction SilentlyContinue } catch {}",
            "  }",
            "}",
            "Start-Process ipconfig.exe -ArgumentList '/flushdns' -WindowStyle Hidden -Wait",
            "try {",
            "  $topP = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -ne 'Idle' -and $_.ProcessName -ne 'System' } | Sort-Object CPU -Descending | Select-Object -First 3)",
            "  if ($topP.Count -gt 0) { $rep.top_cpu = ($topP | ForEach-Object { $_.ProcessName + ' (' + [math]::Round($_.WorkingSet64/1MB,0) + ' MB)' }) -join ', ' }",
            "} catch {}",
            "Add-Act 'Fixed Start Menu blank search, disabled DWM shaders, unlocked 60 FPS RDP & tuned NIC/TCP'",
            "",
            "Write-NetStatus 'Step 4/5: Checking IPv4 lease, gateway & Windows NCSI status…'",
            "$ipCfg = Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4Address } | Select-Object -First 1",
            "if ($ipCfg) {",
            "  $rep.ipv4 = [string]($ipCfg.IPv4Address[0].IPAddress)",
            "  if ($ipCfg.IPv4DefaultGateway) { $rep.gateway = [string]($ipCfg.IPv4DefaultGateway[0].NextHop) }",
            "  $dnsList = @($ipCfg.DNSServer | Where-Object { $_.AddressFamily -eq 2 } | ForEach-Object { $_.ServerAddresses })",
            "  $rep.dns = ($dnsList -join ', ')",
            "}",
            "if (-not $rep.ipv4 -or $rep.ipv4.StartsWith('169.254.') -or -not $rep.gateway) {",
            "  Start-Process ipconfig.exe -ArgumentList '/release' -WindowStyle Hidden -Wait",
            "  Start-Process ipconfig.exe -ArgumentList '/renew' -WindowStyle Hidden -Wait",
            "  Start-Sleep -Seconds 2",
            "  $ipCfg = Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4Address } | Select-Object -First 1",
            "  if ($ipCfg) {",
            "    $rep.ipv4 = [string]($ipCfg.IPv4Address[0].IPAddress)",
            "    if ($ipCfg.IPv4DefaultGateway) { $rep.gateway = [string]($ipCfg.IPv4DefaultGateway[0].NextHop) }",
            "  }",
            "}",
            "try {",
            "  $prof = Get-NetConnectionProfile -ErrorAction SilentlyContinue | Select-Object -First 1",
            "  if ($prof) { $rep.ncsi = [string]$prof.IPv4Connectivity }",
            "} catch {}",
            "",
            "Write-NetStatus 'Step 5/5: Running live TCP, DNS, HTTP & 1 MB download speed test…'",
            "try {",
            "  $tcp = New-Object System.Net.Sockets.TcpClient",
            "  $iar = $tcp.BeginConnect('1.1.1.1', 443, $null, $null)",
            "  if ($iar.AsyncWaitHandle.WaitOne(5000, $false) -and $tcp.Connected) { $rep.tcp_direct_ok = $true }",
            "  $tcp.Close()",
            "} catch {}",
            "try {",
            "  $addrs = [System.Net.Dns]::GetHostAddresses('officecdn.microsoft.com')",
            "  if ($addrs -and $addrs.Length -gt 0) { $rep.dns_ok = $true }",
            "} catch {}",
            "try {",
            "  [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12",
            "  $req = [System.Net.HttpWebRequest]::Create('http://www.msftconnecttest.com/connecttest.txt')",
            "  $req.Timeout = 7000; $req.ReadWriteTimeout = 7000",
            "  $resp = $req.GetResponse()",
            "  if ($resp) { $rep.https_ok = $true; $resp.Close() }",
            "} catch {",
            "  $rep.https_error = [string]$_.Exception.Message",
            "}",
            "if ($rep.https_ok) {",
            "  try {",
            "    $sw = [System.Diagnostics.Stopwatch]::StartNew()",
            "    $sreq = [System.Net.HttpWebRequest]::Create('https://speed.cloudflare.com/__down?bytes=1000000')",
            "    $sreq.Timeout = 10000; $sreq.ReadWriteTimeout = 10000",
            "    $sresp = $sreq.GetResponse()",
            "    $st = $sresp.GetResponseStream()",
            "    $buf = New-Object byte[] 65536",
            "    $tot = 0L",
            "    while ($sw.ElapsedMilliseconds -lt 10000) {",
            "      $n = $st.Read($buf, 0, $buf.Length)",
            "      if ($n -le 0) { break }",
            "      $tot += $n",
            "    }",
            "    $sw.Stop(); $st.Close(); $sresp.Close()",
            "    $rep.speed_bytes = $tot",
            "    if ($tot -gt 0 -and $sw.Elapsed.TotalSeconds -gt 0) {",
            "      $rep.speed_mbps = [math]::Round((($tot * 8.0) / 1000000.0) / $sw.Elapsed.TotalSeconds, 2)",
            "    }",
            "  } catch {",
            "    $rep.speed_error = [string]$_.Exception.Message",
            "  }",
            "}",
            "if (-not $rep.https_ok) {",
            "  try {",
            "    Start-Process netsh.exe -ArgumentList 'winsock reset' -WindowStyle Hidden -Wait",
            "    Start-Process netsh.exe -ArgumentList 'int ip reset' -WindowStyle Hidden -Wait",
            "    $rep.reboot_needed = $true",
            "    Add-Act 'Reset Winsock & TCP/IP stack (reboot required to take effect)'",
            "  } catch {}",
            "}",
            "foreach ($chk in @('nsi','Dhcp','Dnscache','NlaSvc','Wcmsvc','BFE','MpsSvc','WinHttpAutoProxySvc','BITS')) {",
            "  $so = Get-Service -Name $chk -ErrorAction SilentlyContinue",
            "  if ($so -and $so.Status -ne 'Running') { $rep.stopped_services += ($chk + ':' + $so.Status) }",
            "}",
            "$resParent = Split-Path -Path $outFile -Parent",
            "if ($resParent -and -not (Test-Path -LiteralPath $resParent)) { New-Item -ItemType Directory -Path $resParent -Force | Out-Null }",
            "[System.IO.File]::WriteAllText($outFile, (ConvertTo-Json -InputObject $rep -Depth 4), [System.Text.UTF8Encoding]::new($false))",
            "",
        ]
    )
    (vm.coherence_ipc_dir / "fix_internet.ps1").write_text(ps_text, encoding="utf-8")

    payload = {
        "type": "run_script",
        "script_path": "\\\\tsclient\\MockingbirdIPC\\fix_internet.ps1",
        "result_path": "\\\\tsclient\\MockingbirdIPC\\net_fix_result.json",
        "status_path": "\\\\tsclient\\MockingbirdIPC\\net_fix_status.txt",
    }

    if progress_cb:
        progress_cb("Connecting to Windows Coherence bridge…")
    _dispatch_via_coherence_bridge(vm, payload, title="Fix Windows Internet")

    last_status = "Waiting for Windows Coherence bridge handshake…"
    bridge_connected = False
    fallback_stage = 0
    start_ts = time.monotonic()
    deadline = start_ts + timeout_sec
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            raise VMError("Cancelled.")
        if host_err_path.is_file() and host_err_path.stat().st_size > 0:
            err_txt = host_err_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
            raise VMError(f"Windows Coherence bridge error:\n\n{err_txt[:600]}")
        if not bridge_connected and is_coherence_host_alive(vm):
            bridge_connected = True
            if not status_path.is_file():
                last_status = "Coherence bridge connected — repairing Windows network stack…"
                if progress_cb:
                    progress_cb(last_status)
        if not bridge_connected and fallback_stage == 0 and (time.monotonic() - start_ts) > 14.0:
            fallback_stage = 1
            last_status = "Retrying Coherence bridge with NLA…"
            if progress_cb:
                progress_cb(last_status)
            try:
                _dispatch_via_coherence_bridge(
                    vm, payload, title="Fix Windows Internet", use_conhost=False, force_respawn=True, prefer_nla=True
                )
            except VMError as nla_err:
                if "rejected the coherence sign-in credentials" in str(nla_err).lower() or "requires a password" in str(nla_err).lower():
                    raise
                fallback_stage = 2
                _dispatch_via_coherence_bridge(
                    vm, payload, title="Fix Windows Internet", use_conhost=False, force_respawn=True, compat_only=True
                )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage == 1 and (time.monotonic() - start_ts) > 16.0:
            fallback_stage = 2
            _dispatch_via_coherence_bridge(
                vm, payload, title="Fix Windows Internet", use_conhost=False, force_respawn=True, compat_only=True
            )
            start_ts = time.monotonic()
            continue
        if not bridge_connected and fallback_stage >= 2 and (time.monotonic() - start_ts) > 18.0:
            raise VMError("Windows Coherence bridge did not respond.\n\n" + _coherence_bridge_diagnostic(vm))
        if status_path.is_file():
            try:
                st_txt = status_path.read_text(encoding="utf-8-sig", errors="ignore").strip()
                if st_txt and st_txt != last_status:
                    last_status = st_txt
                    if progress_cb:
                        progress_cb(st_txt)
            except OSError:
                pass
        if result_path.is_file() and result_path.stat().st_size > 10:
            try:
                data = json.loads(result_path.read_text(encoding="utf-8-sig", errors="ignore"))
                if isinstance(data, dict):
                    if data.get("ok") is False:
                        raise VMError(str(data.get("error") or "Internet repair script failed inside Windows."))
                    # Clean up staged MSI from IPC directory now that Windows finished with it
                    try:
                        virtio_msi_ipc.unlink(missing_ok=True)
                    except OSError:
                        pass
                    data["host_backend"] = "passt" if vm.passt_socket.exists() else "slirp"
                    data["passt_installed"] = bool(shutil.which("passt"))
                    data["kvm_active"] = bool(Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK))
                    data["vm_cpus"] = vm.cpus
                    data["vm_ram_mb"] = vm.ram_mb
                    data["vm_use_virtio"] = bool(vm.use_virtio)
                    switched = False
                    switched_disk = False
                    vm_dirty = False
                    if (
                        install_virtio_nic
                        and data.get("virtio_driver_ready")
                        and getattr(vm, "net_model", "auto") != "virtio"
                    ):
                        vm.net_model = "virtio"
                        vm_dirty = True
                        switched = True
                        data["reboot_needed"] = True
                    if (
                        install_virtio_nic
                        and data.get("vioscsi_pnp_active")
                        and not bool(vm.use_virtio)
                    ):
                        # Only flip boot disk to VirtIO-SCSI once vioscsi.sys is verified live & BOOT_START
                        vm.use_virtio = True
                        vm_dirty = True
                        switched_disk = True
                        data["vm_use_virtio"] = True
                        data["reboot_needed"] = True
                    elif (
                        install_virtio_nic
                        and data.get("vioscsi_driver_ready")
                        and not bool(vm.use_virtio)
                    ):
                        # vioscsi.inf is staged in DriverStore; rebooting attaches the virtio-scsi-pci HBA
                        data["vioscsi_staged_needs_reboot"] = True
                        data["reboot_needed"] = True
                    if vm_dirty:
                        save_vm(vm)
                    data["switched_to_virtio"] = switched
                    data["switched_disk_to_virtio"] = switched_disk
                    # If current speed is still slow (< 5 Mbps), prompt a VM reboot so NIC offload/VirtIO/passt changes take effect
                    try:
                        sp = float(data.get("speed_mbps", -1))
                        if 0 <= sp < 5.0:
                            data["reboot_needed"] = True
                    except (TypeError, ValueError):
                        pass
                    return data
            except VMError:
                raise
            except Exception:
                pass
        time.sleep(0.35)

    raise VMError(f"Timed out waiting for Windows internet repair (last status: {last_status}).")


# ---------------------------------------------------------------------------
# Persistent Windows App Shortcuts — Pin to Goshawk Dock & App Launcher
# (Icons & launchers persist permanently even when Mockingbird is NOT running)
# ---------------------------------------------------------------------------

def pinned_winapps_dir() -> Path:
    d = DATA_DIR / "pinned_apps"
    d.mkdir(parents=True, exist_ok=True)
    return d


def pinned_winapps_icons_dir() -> Path:
    d = pinned_winapps_dir() / "icons"
    d.mkdir(parents=True, exist_ok=True)
    return d


def winapp_slug(name: str) -> str:
    raw = (name or "windows-app").strip().lower()
    clean = re.sub(r"[^a-z0-9]+", "-", raw).strip("-")
    base = (clean[:40] or "windows-app")
    digest = hashlib.sha1(raw.encode("utf-8", errors="ignore")).hexdigest()[:6]
    return f"{base}-{digest}"


def winapp_desktop_id(slug: str) -> str:
    return f"mockingbird-winapp-{slug}.desktop"


def _winapp_accent_pair(name: str) -> tuple[str, str]:
    palettes = [
        ("#2563EB", "#1D4ED8"),
        ("#0EA5E9", "#0284C7"),
        ("#059669", "#047857"),
        ("#7C3AED", "#6D28D9"),
        ("#EA580C", "#C2410C"),
        ("#DC2626", "#B91C1C"),
        ("#0891B2", "#0E7490"),
        ("#4F46E5", "#4338CA"),
    ]
    h = 0
    for ch in (name or "W"):
        h = (h * 31 + ord(ch)) % 997
    return palettes[h % len(palettes)]


def _generate_winapp_fallback_svg(name: str, slug: str) -> Path:
    """Create a crisp standalone SVG icon with app monogram + subtle 4-color Windows badge."""
    out_path = pinned_winapps_icons_dir() / f"{slug}.svg"
    c1, c2 = _winapp_accent_pair(name)
    words = [w for w in re.split(r"[\s\-_]+", (name or "W").strip()) if w]
    if len(words) >= 2:
        mono = (words[0][0] + words[1][0]).upper()
    elif words:
        mono = words[0][:2].upper()
    else:
        mono = "W"
    mono = (
        mono.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\n'
        '  <defs>\n'
        f'    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">'
        f'<stop offset="0%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/></linearGradient>\n'
        '    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">'
        '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.35"/>'
        '<stop offset="100%" stop-color="#000000" stop-opacity="0.22"/></linearGradient>\n'
        '  </defs>\n'
        '  <rect x="4" y="5.5" width="56" height="56" rx="13" fill="#000000" fill-opacity="0.24"/>\n'
        '  <rect x="4" y="4" width="56" height="56" rx="13" fill="url(#bg)"/>\n'
        f'  <text x="32" y="39" text-anchor="middle" font-family="Inter, Noto Sans, sans-serif" '
        f'font-size="22" font-weight="700" fill="#FFFFFF">{mono}</text>\n'
        '  <rect x="40" y="40" width="18" height="18" rx="5" fill="#0F172A" fill-opacity="0.92"/>\n'
        '  <rect x="43" y="43" width="5.2" height="5.2" rx="1" fill="#FF6336"/>\n'
        '  <rect x="49.8" y="43" width="5.2" height="5.2" rx="1" fill="#96D600"/>\n'
        '  <rect x="43" y="49.8" width="5.2" height="5.2" rx="1" fill="#1AB8FF"/>\n'
        '  <rect x="49.8" y="49.8" width="5.2" height="5.2" rx="1" fill="#FFCC1A"/>\n'
        '  <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" fill="none" stroke="url(#rim)" stroke-width="1"/>\n'
        '</svg>\n'
    )
    out_path.write_text(svg, encoding="utf-8")
    return out_path


def try_extract_windows_app_icon(
    vm: Optional[VMProfile],
    slug: str,
    kind: str,
    payload: dict,
    timeout_sec: float = 1.6,
) -> Optional[Path]:
    """If the Windows Coherence bridge is live, extract the app's real Windows icon to a local PNG."""
    out_png = pinned_winapps_icons_dir() / f"{slug}.png"
    if out_png.is_file() and out_png.stat().st_size > 100:
        return out_png
    if vm is None or not is_coherence_host_alive(vm):
        return None

    target = ""
    lnk = ""
    if kind == "quick":
        target = str(payload.get("program") or "")
    else:
        target = str(payload.get("target") or "")
        lnk = str(payload.get("lnk") or "")
    if not target and not lnk:
        return None

    ipc_png = vm.coherence_ipc_dir / f"icon_{slug}.png"
    try:
        ipc_png.unlink(missing_ok=True)
    except OSError:
        pass

    sent = _send_coherence_command(
        vm,
        {
            "type": "extract_icon",
            "target": target,
            "lnk": lnk,
            "out_png": f"\\\\tsclient\\MockingbirdIPC\\icon_{slug}.png",
        },
        wait_ack_sec=1.2,
    )
    if not sent:
        return None

    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        if ipc_png.is_file() and ipc_png.stat().st_size > 100:
            try:
                shutil.copy2(ipc_png, out_png)
                ipc_png.unlink(missing_ok=True)
                return out_png
            except OSError:
                return None
        time.sleep(0.08)
    return None


def _refresh_desktop_caches_quiet() -> None:
    apps_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
    upd = shutil.which("update-desktop-database")
    if upd:
        try:
            subprocess.run(
                [upd, str(apps_dir)],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=4,
            )
        except Exception:
            pass
    kbs = shutil.which("kbuildsycoca6") or shutil.which("kbuildsycoca5")
    if kbs:
        try:
            subprocess.run(
                [kbs, "--noincremental"],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=8,
            )
        except Exception:
            pass


def _sync_icon_to_hicolor(icon_path_str: str, slug: str) -> None:
    """Mirror a pinned Windows app icon into ~/.local/share/icons/hicolor so theme-based lookups also find it."""
    if not icon_path_str:
        return
    src = Path(icon_path_str)
    if not src.is_file():
        return
    xdg_data = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
    icon_stem = f"mockingbird-winapp-{slug}"
    try:
        if src.suffix.lower() == ".png":
            dst_dir = xdg_data / "icons/hicolor/64x64/apps"
            dst_dir.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst_dir / f"{icon_stem}.png")
        elif src.suffix.lower() == ".svg":
            dst_dir = xdg_data / "icons/hicolor/scalable/apps"
            dst_dir.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst_dir / f"{icon_stem}.svg")
    except OSError:
        pass


def _write_winapp_desktop_entry(entry: dict) -> Path:
    apps_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
    apps_dir.mkdir(parents=True, exist_ok=True)
    slug = str(entry["slug"])
    name = str(entry["name"]).replace("\n", " ").strip()
    desktop_id = winapp_desktop_id(slug)
    desktop_path = apps_dir / desktop_id

    helper_path = Path(__file__).resolve().parent / "winstart_helper.py"
    icon_path = str(entry.get("icon_path") or "mockingbird-windows-start")
    _sync_icon_to_hicolor(icon_path, slug)
    in_launcher = bool(entry.get("in_launcher", False))

    lines = [
        "[Desktop Entry]",
        "Type=Application",
        f"Name={name}",
        "Comment=Windows application via Mockingbird Coherence",
        f'Exec=python3 "{helper_path}" launch-pinned {slug}',
        f"Icon={icon_path}",
        "Terminal=false",
        f"NoDisplay={'false' if in_launcher else 'true'}",
        "Categories=Utility;Application;",
        f"Keywords=Windows;Mockingbird;Coherence;{name};",
        "StartupNotify=true",
        "X-Mockingbird-WinApp=true",
    ]
    desktop_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return desktop_path


def _extract_desktop_id_from_launcher_token(token: str) -> str:
    it = token.strip()
    if not it:
        return ""
    if "?" in it:
        it = it.split("?", 1)[0]
    if it.startswith("applications:"):
        it = it[len("applications:"):]
    elif it.startswith("file://"):
        it = Path(it[len("file://"):]).name
    elif "/" in it:
        it = Path(it).name
    return it if it.endswith(".desktop") else ""


def _is_broken_freerdp_launcher_token(token: str) -> bool:
    lo = token.strip().lower()
    if not lo or "mockingbird-winapp-" in lo:
        return False
    return ("freerdp" in lo) or ("mockingbird-windows-app" in lo)


def _read_live_dock_launchers_fast() -> set[str]:
    """Read pinned launcher desktop IDs from Plasma's appletsrc (fast, no D-Bus call)."""
    cfg = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "plasma-org.kde.plasma.desktop-appletsrc"
    found: set[str] = set()
    if not cfg.is_file():
        return found
    try:
        for line in cfg.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("launchers="):
                raw = line.split("=", 1)[1]
                for item in raw.split(","):
                    did = _extract_desktop_id_from_launcher_token(item)
                    if did:
                        found.add(did)
    except OSError:
        pass
    return found


def _patch_plasma_appletsrc_clean_freerdp() -> bool:
    """Directly scrub any broken xfreerdp3/wlfreerdp/mockingbird-windows-app tokens from launchers= in appletsrc."""
    cfg = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "plasma-org.kde.plasma.desktop-appletsrc"
    if not cfg.is_file():
        return False
    try:
        lines = cfg.read_text(encoding="utf-8", errors="ignore").splitlines(keepends=True)
    except OSError:
        return False

    changed = False
    new_lines: list[str] = []
    for line in lines:
        if line.startswith("launchers="):
            ending = "\n" if line.endswith("\n") else ""
            raw = line[len("launchers="):].strip()
            parts = [p.strip() for p in raw.split(",") if p.strip()]
            cleaned = [p for p in parts if not _is_broken_freerdp_launcher_token(p)]
            if len(cleaned) != len(parts):
                changed = True
                new_lines.append(f"launchers={','.join(cleaned)}{ending}")
                continue
        new_lines.append(line)

    if not changed:
        return False
    try:
        tmp = cfg.with_suffix(".mockingbird.clean.tmp")
        tmp.write_text("".join(new_lines), encoding="utf-8")
        os.replace(tmp, cfg)
        return True
    except OSError:
        return False


def cleanup_broken_freerdp_dock_launchers() -> bool:
    """Remove any broken bare-binary xfreerdp/wlfreerdp dock launchers (which show as blank icons when closed)."""
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return False
    js = (
        "var changed = false;\n"
        "var allPanels = panels();\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  var ids = p.widgetIds;\n"
        "  for (var j = 0; j < ids.length; ++j) {\n"
        "    var w = p.widgetById(ids[j]);\n"
        "    if (!w) continue;\n"
        "    if (w.type === 'org.goshawk.docktasks' || w.type === 'org.kde.plasma.icontasks' || w.type === 'org.kde.plasma.taskmanager') {\n"
        "      w.currentConfigGroup = ['General'];\n"
        "      var raw = w.readConfig('launchers', []);\n"
        "      var list = Array.isArray(raw)\n"
        "        ? raw.map(function(s) { return String(s || '').trim(); }).filter(function(s) { return s.length > 0; })\n"
        "        : String(raw || '').split(',').map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; });\n"
        "      var cleaned = list.filter(function(s) {\n"
        "        var lo = s.toLowerCase();\n"
        "        if (lo.indexOf('mockingbird-winapp-') !== -1) return true;\n"
        "        if (lo.indexOf('freerdp') !== -1 || lo.indexOf('mockingbird-windows-app') !== -1) return false;\n"
        "        return true;\n"
        "      });\n"
        "      if (cleaned.length !== list.length) {\n"
        "        w.writeConfig('launchers', cleaned);\n"
        "        if (typeof w.reloadConfig === 'function') { w.reloadConfig(); }\n"
        "        changed = true;\n"
        "      }\n"
        "    }\n"
        "  }\n"
        "}\n"
        "print(changed ? 'CLEANED' : 'UNCHANGED');\n"
    )
    try:
        res = subprocess.run(
            [qdbus, "org.kde.plasmashell", "/PlasmaShell", "org.kde.PlasmaShell.evaluateScript", js],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=6,
        )
        return res.returncode == 0
    except Exception:
        return False


def _set_dock_task_launcher_pinned(desktop_id: str, pin: bool, desktop_uri: str = "") -> bool:
    """Pin or unpin a Windows app .desktop shortcut on Goshawk's Dock Task Manager (persists across reboots & when Mockingbird is closed)."""
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return False

    app_entry = f"applications:{desktop_id}"
    preferred_entry = desktop_uri or app_entry
    js = (
        f"var ENTRY = {json.dumps(preferred_entry)};\n"
        f"var APP_ENTRY = {json.dumps(app_entry)};\n"
        f"var ID = {json.dumps(desktop_id)};\n"
        f"var WANT = {'true' if pin else 'false'};\n"
        "var changed = false;\n"
        "var allPanels = panels();\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  var ids = p.widgetIds;\n"
        "  for (var j = 0; j < ids.length; ++j) {\n"
        "    var w = p.widgetById(ids[j]);\n"
        "    if (!w) continue;\n"
        "    if (w.type === 'org.goshawk.docktasks' || w.type === 'org.kde.plasma.icontasks' || w.type === 'org.kde.plasma.taskmanager') {\n"
        "      w.currentConfigGroup = ['General'];\n"
        "      var raw = w.readConfig('launchers', []);\n"
        "      var list = Array.isArray(raw)\n"
        "        ? raw.map(function(s) { return String(s || '').trim(); }).filter(function(s) { return s.length > 0; })\n"
        "        : String(raw || '').split(',').map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; });\n"
        "      var filtered = list.filter(function(s) {\n"
        "        var base = s.split('?')[0];\n"
        "        if (base === ENTRY || base === APP_ENTRY || base === ID || base.slice(-ID.length - 1) === '/' + ID) return false;\n"
        "        var lo = s.toLowerCase();\n"
        "        if (lo.indexOf('mockingbird-winapp-') === -1 && (lo.indexOf('freerdp') !== -1 || lo.indexOf('mockingbird-windows-app') !== -1)) return false;\n"
        "        return true;\n"
        "      });\n"
        "      if (WANT) { filtered.push(ENTRY); }\n"
        "      if (filtered.join(',') !== list.join(',')) {\n"
        "        w.writeConfig('launchers', filtered);\n"
        "        if (typeof w.reloadConfig === 'function') { w.reloadConfig(); }\n"
        "        changed = true;\n"
        "      }\n"
        "    }\n"
        "  }\n"
        "}\n"
        "print(changed ? 'OK' : 'UNCHANGED');\n"
    )
    try:
        res = subprocess.run(
            [qdbus, "org.kde.plasmashell", "/PlasmaShell", "org.kde.PlasmaShell.evaluateScript", js],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=6,
        )
        return res.returncode == 0
    except Exception:
        return False


def _set_app_launcher_favorite_pinned(desktop_id: str, pin: bool) -> bool:
    """Pin or unpin applications:<desktop_id> in Goshawk App Launcher's Pinned favorites."""
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return False

    entry = f"applications:{desktop_id}"
    ok_any = False

    # 1. Standard KDE KActivities favorites (used by org.apexos.startmenu when shared favorites are active)
    method = "LinkResourceToActivity" if pin else "UnlinkResourceFromActivity"
    try:
        r = subprocess.run(
            [
                qdbus,
                "org.kde.ActivityManager",
                "/ActivityManager/Resources/Linking",
                f"org.kde.ActivityManager.ResourcesLinking.{method}",
                "org.kde.plasma.favorites.applications",
                entry,
                ":global",
            ],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=5,
        )
        if r.returncode == 0:
            ok_any = True
    except Exception:
        pass

    # 2. Also update fallback favorites list on org.apexos.startmenu / kickoff widgets
    js = (
        f"var ID = {json.dumps(desktop_id)};\n"
        f"var ENTRY = {json.dumps(entry)};\n"
        f"var WANT = {'true' if pin else 'false'};\n"
        "var allPanels = panels();\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  var ids = p.widgetIds;\n"
        "  for (var j = 0; j < ids.length; ++j) {\n"
        "    var w = p.widgetById(ids[j]);\n"
        "    if (!w) continue;\n"
        "    if (w.type === 'org.apexos.startmenu' || w.type === 'org.kde.plasma.kickoff' || w.type === 'org.kde.plasma.kicker') {\n"
        "      w.currentConfigGroup = ['General'];\n"
        "      var raw = String(w.readConfig('favorites', '') || '');\n"
        "      if (!raw && !WANT) continue;\n"
        "      var list = raw ? raw.split(',').map(function(s) { return s.trim(); }).filter(function(s) { return s.length > 0; }) : [];\n"
        "      var filtered = list.filter(function(s) { return s !== ID && s !== ENTRY; });\n"
        "      if (WANT) { filtered.push(ID); }\n"
        "      w.writeConfig('favorites', filtered.join(','));\n"
        "      if (typeof w.reloadConfig === 'function') { w.reloadConfig(); }\n"
        "    }\n"
        "  }\n"
        "}\n"
    )
    try:
        r2 = subprocess.run(
            [qdbus, "org.kde.plasmashell", "/PlasmaShell", "org.kde.PlasmaShell.evaluateScript", js],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=6,
        )
        if r2.returncode == 0:
            ok_any = True
    except Exception:
        pass

    return ok_any


def load_pinned_winapp_entry(slug: str) -> Optional[dict]:
    path = pinned_winapps_dir() / f"{slug}.json"
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def get_pinned_windows_apps_state() -> dict[str, dict]:
    """Return map keyed by app name -> {slug, desktop_id, in_dock, in_launcher, icon_path}."""
    live_dock = _read_live_dock_launchers_fast()
    apps_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
    state: dict[str, dict] = {}
    for mf in pinned_winapps_dir().glob("*.json"):
        try:
            data = json.loads(mf.read_text(encoding="utf-8", errors="ignore"))
            if not isinstance(data, dict) or not data.get("name"):
                continue
            slug = str(data.get("slug") or mf.stem)
            did = winapp_desktop_id(slug)
            desktop_exists = (apps_dir / did).is_file()
            in_dock = bool(data.get("in_dock", False)) and (did in live_dock or desktop_exists)
            if did in live_dock and desktop_exists:
                in_dock = True
            in_launcher = bool(data.get("in_launcher", False)) and desktop_exists
            if in_dock or in_launcher:
                state[str(data["name"])] = {
                    "slug": slug,
                    "desktop_id": did,
                    "in_dock": in_dock,
                    "in_launcher": in_launcher,
                    "icon_path": str(data.get("icon_path") or ""),
                }
        except Exception:
            continue
    return state


def pin_windows_app_to_desktop(
    vm: Optional[VMProfile],
    name: str,
    kind: str,
    payload: dict,
    target: str,
    pin: bool,
) -> dict:
    """Create/update/remove a persistent native .desktop launcher for a Windows app and pin/unpin it on Goshawk Dock and/or App Launcher.

    target: 'dock', 'launcher', or 'both'.
    Icons and shortcuts persist permanently even when Mockingbird is closed and across reboots.
    """
    slug = winapp_slug(name)
    did = winapp_desktop_id(slug)
    mf_path = pinned_winapps_dir() / f"{slug}.json"
    apps_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
    desktop_path = apps_dir / did

    existing = load_pinned_winapp_entry(slug) or {}
    live_dock = _read_live_dock_launchers_fast()
    in_dock = bool(existing.get("in_dock", False)) or (did in live_dock and desktop_path.is_file())
    in_launcher = bool(existing.get("in_launcher", False)) and desktop_path.is_file()

    if target in ("dock", "both"):
        in_dock = bool(pin)
    if target in ("launcher", "both"):
        in_launcher = bool(pin)

    if not in_dock and not in_launcher:
        _set_dock_task_launcher_pinned(did, False)
        _set_app_launcher_favorite_pinned(did, False)
        try:
            desktop_path.unlink(missing_ok=True)
        except OSError:
            pass
        try:
            mf_path.unlink(missing_ok=True)
        except OSError:
            pass
        _refresh_desktop_caches_quiet()
        return {"slug": slug, "desktop_id": did, "in_dock": False, "in_launcher": False}

    # Ensure we have the best available icon (real Windows PNG if bridge is live, crisp SVG fallback always)
    fallback_svg = _generate_winapp_fallback_svg(name, slug)
    extracted_png = try_extract_windows_app_icon(vm, slug, kind, payload, timeout_sec=1.6)
    existing_icon = str(existing.get("icon_path") or "")
    if extracted_png and extracted_png.is_file():
        icon_path = str(extracted_png)
    elif existing_icon and Path(existing_icon).is_file():
        icon_path = existing_icon
    else:
        icon_path = str(fallback_svg)

    desktop_uri = desktop_path.as_uri()
    entry = {
        "slug": slug,
        "name": name,
        "kind": kind,
        "vm_id": vm.id if vm is not None else str(existing.get("vm_id") or ""),
        "payload": payload,
        "desktop_id": did,
        "launcher_url": desktop_uri,
        "icon_path": icon_path,
        "in_dock": in_dock,
        "in_launcher": in_launcher,
    }
    mf_path.write_text(json.dumps(entry, indent=2), encoding="utf-8")
    _write_winapp_desktop_entry(entry)
    _refresh_desktop_caches_quiet()

    if target in ("dock", "both"):
        _set_dock_task_launcher_pinned(did, in_dock, desktop_uri=desktop_uri)
    if target in ("launcher", "both"):
        _set_app_launcher_favorite_pinned(did, in_launcher)

    return entry


_BUILTIN_QUICK_WINAPPS: list[tuple[str, str, str, tuple[str, ...]]] = [
    ("File Explorer", "explorer.exe", "", ("file explorer", "explorer", "this pc", "quick access")),
    ("Notepad", "notepad.exe", "", ("notepad",)),
    ("Calculator", "calc.exe", "", ("calculator", "calc")),
    ("Paint", "mspaint.exe", "", ("paint", "mspaint")),
    ("Task Manager", "taskmgr.exe", "", ("task manager", "taskmgr")),
    ("Command Prompt", "cmd.exe", "", ("command prompt", "cmd.exe")),
    ("PowerShell", "powershell.exe", "", ("powershell", "windows powershell")),
    ("WordPad", "write.exe", "", ("wordpad",)),
    ("Snipping Tool", "SnippingTool.exe", "", ("snipping tool",)),
    ("Settings", "explorer.exe", "ms-settings:", ("settings",)),
    ("Control Panel", "control.exe", "", ("control panel",)),
]


def _query_running_windows_app_via_bridge(
    vm: Optional[VMProfile],
    window_title: str,
    timeout_sec: float = 2.0,
) -> Optional[dict]:
    """Ask the live Coherence Session Host to identify the running Windows app & extract its icon."""
    if vm is None or not is_coherence_host_alive(vm):
        return None
    req_id = uuid.uuid4().hex[:10]
    out_json = vm.coherence_ipc_dir / f"ident_{req_id}.json"
    out_png = vm.coherence_ipc_dir / f"ident_{req_id}.png"
    for p in (out_json, out_png):
        try:
            p.unlink(missing_ok=True)
        except OSError:
            pass

    sent = _send_coherence_command(
        vm,
        {
            "type": "identify_window",
            "title": window_title,
            "out_json": f"\\\\tsclient\\MockingbirdIPC\\ident_{req_id}.json",
            "out_png": f"\\\\tsclient\\MockingbirdIPC\\ident_{req_id}.png",
        },
        wait_ack_sec=1.2,
    )
    if not sent:
        return None

    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        if out_json.is_file() and out_json.stat().st_size > 2:
            try:
                data = json.loads(out_json.read_text(encoding="utf-8", errors="ignore"))
                out_json.unlink(missing_ok=True)
                if isinstance(data, dict) and data.get("found"):
                    if out_png.is_file() and out_png.stat().st_size > 100:
                        data["local_png"] = str(out_png)
                    return data
                return None
            except Exception:
                return None
        time.sleep(0.08)
    return None


def pin_running_windows_app_to_dock(
    vm: Optional[VMProfile],
    window_title: str = "",
    child_titles: Optional[list[str]] = None,
) -> dict:
    """Identify a running Coherence Windows app from its dock window title and pin a permanent native shortcut (never xfreerdp3)."""
    cleanup_broken_freerdp_dock_launchers()

    titles_to_check = [t.strip() for t in ([window_title] + list(child_titles or [])) if isinstance(t, str) and t.strip()]
    primary_title = titles_to_check[0] if titles_to_check else ""
    synced_apps = load_cached_windows_apps(vm) if vm is not None else []

    # 1. Ask the live Windows Coherence bridge for the exact running process + executable + real Windows icon
    live = _query_running_windows_app_via_bridge(vm, primary_title)
    live_exe = str((live or {}).get("exe") or "").strip()
    live_name = str((live or {}).get("name") or "").strip()
    live_png = str((live or {}).get("local_png") or "").strip()

    chosen_name = ""
    chosen_kind = "app"
    chosen_payload: dict = {}

    # 2. Try matching live_exe against synced Windows Start Menu shortcuts first (gives cleanest name + .lnk + workdir)
    if live_exe and synced_apps:
        exe_low = live_exe.lower()
        exe_base = Path(live_exe.replace("\\", "/")).name.lower()
        for app in synced_apps:
            t = str(app.get("target") or "").strip()
            if t and (t.lower() == exe_low or Path(t.replace("\\", "/")).name.lower() == exe_base):
                chosen_name = str(app.get("name") or live_name or Path(exe_base).stem)
                chosen_kind = "app"
                chosen_payload = dict(app)
                break

    # 3. Try matching window title against synced Windows Start Menu apps
    if not chosen_name and titles_to_check and synced_apps:
        for cand_title in titles_to_check:
            tl = cand_title.lower()
            for app in synced_apps:
                an = str(app.get("name") or "").strip()
                if an and len(an) >= 3 and an.lower() in tl:
                    chosen_name = an
                    chosen_kind = "app"
                    chosen_payload = dict(app)
                    break
            if chosen_name:
                break

    # 4. If live Windows query returned an executable (even for apps not in Start Menu), use it directly!
    if not chosen_name and live_exe:
        exe_stem = Path(live_exe.replace("\\", "/")).stem
        chosen_name = live_name or exe_stem or "Windows App"
        if chosen_name.lower() in ("applicationframehost", "explorer", "conhost"):
            chosen_name = ""
        else:
            chosen_kind = "app"
            chosen_payload = {
                "name": chosen_name,
                "target": live_exe,
                "args": "",
                "workdir": str(Path(live_exe.replace("\\", "/")).parent).replace("/", "\\"),
                "lnk": "",
            }

    # 5. Match built-in Windows quick apps by title (e.g. Notepad, Calculator, Paint, File Explorer, Settings)
    if not chosen_name and titles_to_check:
        for cand_title in titles_to_check:
            tl = cand_title.lower()
            for q_name, q_prog, q_args, needles in _BUILTIN_QUICK_WINAPPS:
                if any(n in tl for n in needles):
                    chosen_name = q_name
                    chosen_kind = "quick"
                    chosen_payload = {"program": q_prog, "args": q_args, "title": q_name}
                    break
            if chosen_name:
                break

    # 6. Fallback to the last launched Coherence app breadcrumb (handles UWP/Store apps like Calculator/Photos)
    if not chosen_name and vm is not None:
        last_file = vm.coherence_ipc_dir / "last_launch.json"
        if last_file.is_file():
            try:
                last = json.loads(last_file.read_text(encoding="utf-8", errors="ignore"))
                if isinstance(last, dict) and last.get("name") and isinstance(last.get("payload"), dict):
                    chosen_name = str(last["name"])
                    chosen_kind = str(last.get("kind") or "app")
                    chosen_payload = dict(last["payload"])
            except Exception:
                pass

    if not chosen_name:
        return {"ok": False, "error": "Could not identify running Windows application"}

    # Pre-seed the extracted real Windows PNG icon before pin_windows_app_to_desktop so it's used immediately
    slug = winapp_slug(chosen_name)
    if live_png and Path(live_png).is_file():
        try:
            shutil.copy2(live_png, pinned_winapps_icons_dir() / f"{slug}.png")
        except OSError:
            pass
        try:
            Path(live_png).unlink(missing_ok=True)
        except OSError:
            pass

    entry = pin_windows_app_to_desktop(
        vm=vm,
        name=chosen_name,
        kind=chosen_kind,
        payload=chosen_payload,
        target="dock",
        pin=True,
    )
    entry["ok"] = True
    return entry


# ---------------------------------------------------------------------------
# Stripped Windows 11 App-Engine ISO Builder (Unattended UEFI/BIOS ISO)
# ---------------------------------------------------------------------------

def _find_iso_case_insensitive(root: Path, rel_path: str) -> Optional[str]:
    """Locate a path inside an extracted ISO case-insensitively and return its POSIX relative path."""
    parts = [p for p in rel_path.replace("\\", "/").split("/") if p]
    cur = root
    resolved: list[str] = []
    for part in parts:
        if not cur.is_dir():
            return None
        match = None
        target = part.lower()
        try:
            for child in cur.iterdir():
                if child.name.lower() == target:
                    match = child
                    break
        except OSError:
            return None
        if match is None:
            return None
        resolved.append(match.name)
        cur = match
    return "/".join(resolved) if cur.exists() else None


def build_windows_autounattend_xml(
    username: str = "Windows",
    password: str = "",
    edition: str = "Windows 11 Pro",
    product_key: str = "",
    locale: str = "en-US",
    computer_name: str = "MOCKINGBIRD-WIN",
) -> str:
    """Build a clean, zero-touch Windows 11 autounattend.xml pre-configured for Mockingbird Coherence."""
    import xml.etree.ElementTree as ET

    ns_unattend = "urn:schemas-microsoft-com:unattend"
    ns_wcm = "http://schemas.microsoft.com/WMIConfig/2002/State"
    ET.register_namespace("", ns_unattend)
    ET.register_namespace("wcm", ns_wcm)

    def _el(parent: ET.Element, tag: str, text: Optional[str] = None, attrib: Optional[dict] = None) -> ET.Element:
        node = ET.SubElement(parent, f"{{{ns_unattend}}}{tag}", attrib or {})
        if text is not None:
            node.text = text
        return node

    def _comp(settings_el: ET.Element, name: str) -> ET.Element:
        return _el(
            settings_el,
            "component",
            attrib={
                "name": name,
                "processorArchitecture": "amd64",
                "publicKeyToken": "31bf3856ad364e35",
                "language": "neutral",
                "versionScope": "nonSxS",
            },
        )

    def _add_sync_cmd(parent: ET.Element, order: int, desc: str, cmd_line: str) -> None:
        item = _el(parent, "RunSynchronousCommand", attrib={f"{{{ns_wcm}}}action": "add"})
        _el(item, "Order", str(order))
        _el(item, "Description", desc)
        _el(item, "Path", cmd_line)

    clean_user = (username or "Windows").strip() or "Windows"
    clean_comp = re.sub(r"[^A-Za-z0-9-]", "", (computer_name or "MOCKINGBIRD-WIN").strip())[:15] or "MOCKINGBIRD-WIN"
    clean_locale = locale if locale in ("en-US", "en-GB") else "en-US"
    input_locale = "0809:00000809" if clean_locale == "en-GB" else "0409:00000409"

    root = ET.Element(f"{{{ns_unattend}}}unattend")

    # ---- Pass 1: windowsPE ----
    pe = _el(root, "settings", attrib={"pass": "windowsPE"})

    intl_pe = _comp(pe, "Microsoft-Windows-International-Core-WinPE")
    ui_el = _el(intl_pe, "SetupUILanguage")
    _el(ui_el, "UILanguage", clean_locale)
    _el(intl_pe, "InputLocale", input_locale)
    _el(intl_pe, "SystemLocale", clean_locale)
    _el(intl_pe, "UILanguage", clean_locale)
    _el(intl_pe, "UserLocale", clean_locale)

    setup = _comp(pe, "Microsoft-Windows-Setup")
    pe_sync = _el(setup, "RunSynchronous")
    lab_key = r"HKLM\SYSTEM\Setup\LabConfig"
    for idx, flag in enumerate(
        ("BypassTPMCheck", "BypassSecureBootCheck", "BypassRAMCheck", "BypassCPUCheck", "BypassStorageCheck"),
        start=1,
    ):
        _add_sync_cmd(
            pe_sync,
            idx,
            f"Configure {flag}",
            f'reg.exe add "{lab_key}" /v {flag} /t REG_DWORD /d 1 /f',
        )

    # UEFI GPT partition layout on Disk 0
    disk_cfg = _el(setup, "DiskConfiguration")
    disk = _el(disk_cfg, "Disk", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(disk, "DiskID", "0")
    _el(disk, "WillWipeDisk", "true")
    create_parts = _el(disk, "CreatePartitions")

    p1 = _el(create_parts, "CreatePartition", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(p1, "Order", "1")
    _el(p1, "Type", "EFI")
    _el(p1, "Size", "300")

    p2 = _el(create_parts, "CreatePartition", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(p2, "Order", "2")
    _el(p2, "Type", "MSR")
    _el(p2, "Size", "16")

    p3 = _el(create_parts, "CreatePartition", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(p3, "Order", "3")
    _el(p3, "Type", "Primary")
    _el(p3, "Extend", "true")

    mod_parts = _el(disk, "ModifyPartitions")
    m1 = _el(mod_parts, "ModifyPartition", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(m1, "Order", "1")
    _el(m1, "PartitionID", "1")
    _el(m1, "Format", "FAT32")
    _el(m1, "Label", "System")

    m2 = _el(mod_parts, "ModifyPartition", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(m2, "Order", "2")
    _el(m2, "PartitionID", "3")
    _el(m2, "Format", "NTFS")
    _el(m2, "Label", "Windows")
    _el(m2, "Letter", "C")

    img_inst = _el(setup, "ImageInstall")
    os_img = _el(img_inst, "OSImage")
    if edition and edition.strip():
        inst_from = _el(os_img, "InstallFrom")
        meta = _el(inst_from, "MetaData", attrib={f"{{{ns_wcm}}}action": "add"})
        _el(meta, "Key", "/IMAGE/NAME")
        _el(meta, "Value", edition.strip())
    inst_to = _el(os_img, "InstallTo")
    _el(inst_to, "DiskID", "0")
    _el(inst_to, "PartitionID", "3")
    _el(os_img, "WillShowUI", "OnError")

    user_data = _el(setup, "UserData")
    _el(user_data, "AcceptEula", "true")
    _el(user_data, "FullName", clean_user)
    _el(user_data, "Organization", "Mockingbird App Engine")
    pk = _el(user_data, "ProductKey")
    if product_key and product_key.strip():
        _el(pk, "Key", product_key.strip())
    _el(pk, "WillShowUI", "OnError")

    # ---- Pass 2: specialize ----
    spec = _el(root, "settings", attrib={"pass": "specialize"})
    shell_spec = _comp(spec, "Microsoft-Windows-Shell-Setup")
    _el(shell_spec, "ComputerName", clean_comp)

    dep_spec = _comp(spec, "Microsoft-Windows-Deployment")
    spec_sync = _el(dep_spec, "RunSynchronous")
    spec_cmds = [
        ("Bypass OOBE online requirement", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\OOBE" /v BypassNRO /t REG_DWORD /d 1 /f'),
        ("Enable Remote Desktop", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Control\Terminal Server" /v fDenyTSConnections /t REG_DWORD /d 0 /f'),
        ("Allow TLS and NLA RDP auth", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Control\Terminal Server\WinStations\RDP-Tcp" /v UserAuthentication /t REG_DWORD /d 0 /f'),
        ("Enable Coherence RemoteApp allowlist bypass", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Terminal Server\TSAppAllowList" /v fDisabledAllowList /t REG_DWORD /d 1 /f'),
        ("Allow unlisted RemoteApp programs", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services" /v fAllowUnlistedRemotePrograms /t REG_DWORD /d 1 /f'),
        ("Enable tsclient drive sharing", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services" /v fDisableCdm /t REG_DWORD /d 0 /f'),
        ("Enable clipboard sharing", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services" /v fDisableClip /t REG_DWORD /d 0 /f'),
        ("Enable 60fps AVC444 pipeline", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows NT\Terminal Services" /v AVC444ModePreferred /t REG_DWORD /d 1 /f'),
        ("Disable UAC Secure Desktop", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v PromptOnSecureDesktop /t REG_DWORD /d 0 /f'),
        ("Enable UAC mouse toggle", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v EnableUIADesktopToggle /t REG_DWORD /d 1 /f'),
        ("Share redirected drives with elevated apps", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v EnableLinkedConnections /t REG_DWORD /d 1 /f'),
        ("Auto-approve admin elevation", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v ConsentPromptBehaviorAdmin /t REG_DWORD /d 0 /f'),
        ("Auto-approve user elevation", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v ConsentPromptBehaviorUser /t REG_DWORD /d 0 /f'),
        ("Disable UAC installer heuristics", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System" /v EnableInstallerDetection /t REG_DWORD /d 0 /f'),
        ("Enable Remote Desktop firewall rule", 'netsh.exe advfirewall firewall set rule group="remote desktop" new enable=Yes'),
        ("Consolidate svchost processes", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Control" /v SvcHostSplitThresholdInKB /t REG_DWORD /d 67108864 /f'),
        ("Disable background UWP apps", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows\AppPrivacy" /v LetAppsRunInBackground /t REG_DWORD /d 2 /f'),
        ("Disable VBS during specialize", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Control\DeviceGuard" /v EnableVirtualizationBasedSecurity /t REG_DWORD /d 0 /f'),
        ("Disable Defender antispyware early", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows Defender" /v DisableAntiSpyware /t REG_DWORD /d 1 /f'),
        ("Disable Defender realtime early", r'reg.exe add "HKLM\SOFTWARE\Policies\Microsoft\Windows Defender\Real-Time Protection" /v DisableRealtimeMonitoring /t REG_DWORD /d 1 /f'),
        ("Disable Defender TamperProtection early", r'reg.exe add "HKLM\SOFTWARE\Microsoft\Windows Defender\Features" /v TamperProtection /t REG_DWORD /d 0 /f'),
        ("Disable WinDefend service early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WinDefend" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable MDCoreSvc service early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\MDCoreSvc" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable WdNisSvc service early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WdNisSvc" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable WdFilter early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WdFilter" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable WdBoot early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WdBoot" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable SecurityHealthService early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\SecurityHealthService" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable wscsvc early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\wscsvc" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable webthreatdefsvc early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\webthreatdefsvc" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable SgrmBroker early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\SgrmBroker" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable SysMain early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\SysMain" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable WSearch early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WSearch" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable DiagTrack early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\DiagTrack" /v Start /t REG_DWORD /d 4 /f'),
        ("Disable WSAIFabricSvc early", r'reg.exe add "HKLM\SYSTEM\CurrentControlSet\Services\WSAIFabricSvc" /v Start /t REG_DWORD /d 4 /f'),
        ("Lock TermService automatic", "sc.exe config TermService start= auto"),
        ("Lock UmRdpService automatic", "sc.exe config UmRdpService start= auto"),
        ("Lock Dhcp automatic", "sc.exe config Dhcp start= auto"),
        ("Lock nsi automatic", "sc.exe config nsi start= auto"),
    ]
    for idx, (desc, cmd_line) in enumerate(spec_cmds, start=1):
        _add_sync_cmd(spec_sync, idx, desc, cmd_line)

    # ---- Pass 3: oobeSystem ----
    oobe_pass = _el(root, "settings", attrib={"pass": "oobeSystem"})
    intl_oobe = _comp(oobe_pass, "Microsoft-Windows-International-Core")
    _el(intl_oobe, "InputLocale", input_locale)
    _el(intl_oobe, "SystemLocale", clean_locale)
    _el(intl_oobe, "UILanguage", clean_locale)
    _el(intl_oobe, "UserLocale", clean_locale)

    shell_oobe = _comp(oobe_pass, "Microsoft-Windows-Shell-Setup")
    oobe = _el(shell_oobe, "OOBE")
    _el(oobe, "HideEULAPage", "true")
    _el(oobe, "HideLocalAccountScreen", "true")
    _el(oobe, "HideOEMRegistrationScreen", "true")
    _el(oobe, "HideOnlineAccountScreens", "true")
    _el(oobe, "HideWirelessSetupInOOBE", "true")
    _el(oobe, "ProtectYourPC", "3")

    ua = _el(shell_oobe, "UserAccounts")
    las = _el(ua, "LocalAccounts")
    la = _el(las, "LocalAccount", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(la, "Name", clean_user)
    _el(la, "DisplayName", clean_user)
    _el(la, "Group", "Administrators")
    la_pw = _el(la, "Password")
    _el(la_pw, "Value", password or "")
    _el(la_pw, "PlainText", "true")

    autologon = _el(shell_oobe, "AutoLogon")
    _el(autologon, "Enabled", "true")
    _el(autologon, "Username", clean_user)
    _el(autologon, "LogonCount", "9999999")
    al_pw = _el(autologon, "Password")
    _el(al_pw, "Value", password or "")
    _el(al_pw, "PlainText", "true")

    flc = _el(shell_oobe, "FirstLogonCommands")
    cmd1 = _el(flc, "SynchronousCommand", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(cmd1, "Order", "1")
    _el(cmd1, "Description", "Apply Mockingbird App-Engine strip and user tweaks")
    _el(
        cmd1,
        "CommandLine",
        r'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File C:\Windows\Setup\Scripts\Strip-AppEngine.ps1',
    )
    cmd2 = _el(flc, "SynchronousCommand", attrib={f"{{{ns_wcm}}}action": "add"})
    _el(cmd2, "Order", "2")
    _el(cmd2, "Description", "Reboot once so disabled services and consolidated svchost take full effect")
    _el(
        cmd2,
        "CommandLine",
        'shutdown.exe /r /t 5 /c "Mockingbird App-Engine optimization complete - rebooting"',
    )

    try:
        ET.indent(root, space="  ")
    except Exception:
        pass
    xml_body = ET.tostring(root, encoding="unicode", xml_declaration=True)
    return xml_body + "\n"


def _build_setup_complete_cmd() -> str:
    """Build sources/$OEM$/$$/Setup/Scripts/SetupComplete.cmd executed as SYSTEM at the end of Windows Setup."""
    return "\r\n".join(
        [
            "@echo off",
            "rem Mockingbird Windows 11 App-Engine SetupComplete",
            'reg.exe add "HKLM\\SYSTEM\\CurrentControlSet\\Control" /v SvcHostSplitThresholdInKB /t REG_DWORD /d 67108864 /f >nul 2>&1',
            "sc.exe config nsi start= auto >nul 2>&1",
            "sc.exe config Dhcp start= auto >nul 2>&1",
            "sc.exe config Dnscache start= auto >nul 2>&1",
            "sc.exe config NlaSvc start= auto >nul 2>&1",
            "sc.exe config TermService start= auto >nul 2>&1",
            "sc.exe config UmRdpService start= auto >nul 2>&1",
            "sc.exe config Audiosrv start= auto >nul 2>&1",
            "net.exe start nsi >nul 2>&1",
            "net.exe start Dhcp >nul 2>&1",
            "net.exe start TermService >nul 2>&1",
            "net.exe start UmRdpService >nul 2>&1",
            'netsh.exe advfirewall firewall set rule group="remote desktop" new enable=Yes >nul 2>&1',
            "netsh.exe advfirewall set allprofiles state off >nul 2>&1",
            r'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\Windows\Setup\Scripts\Strip-AppEngine.ps1" >nul 2>&1',
            "exit /b 0",
            "",
        ]
    )


def find_iso_builder_tools() -> tuple[Optional[str], Optional[str]]:
    """Return (udf_reader_bin, iso_writer_bin) for building stripped Windows 11 ISOs.

    Note: Official Microsoft Windows 11 ISOs use UDF (not ISO9660 — bsdtar only sees README.TXT).
    We require a UDF-capable reader: udisksctl (kernel UDF loop mount, zero-copy) or 7z/7zz.
    """
    reader = shutil.which("udisksctl") or shutil.which("7z") or shutil.which("7zz")
    writer = shutil.which("xorriso") or shutil.which("mkisofs") or shutil.which("genisoimage")
    return reader, writer


def _mount_iso_via_udisks(source_iso: Path) -> tuple[Optional[str], Optional[Path], bool]:
    """Attach and mount a Windows UDF ISO read-only via udisksctl (no root prompt).

    Returns (loop_dev, mount_dir, we_mounted_it) or (None, None, False) if unavailable.
    """
    udisks = shutil.which("udisksctl")
    if not udisks:
        return None, None, False

    def _find_mountpoint(dev: str) -> Optional[Path]:
        try:
            with open("/proc/mounts", "r", encoding="utf-8", errors="ignore") as f:
                for line in f:
                    parts = line.split()
                    if len(parts) >= 2 and parts[0] == dev:
                        # /proc/mounts escapes spaces as \040
                        mp = Path(parts[1].replace("\\040", " "))
                        if mp.is_dir():
                            return mp
        except OSError:
            pass
        return None

    res = subprocess.run(
        [udisks, "loop-setup", "--no-user-interaction", "-r", "-f", str(source_iso)],
        capture_output=True,
        text=True,
        timeout=20,
    )
    if res.returncode != 0:
        return None, None, False

    m = re.search(r"(/dev/loop\d+)", (res.stdout or "") + "\n" + (res.stderr or ""))
    if not m:
        return None, None, False
    loop_dev = m.group(1)

    # Give desktop automounters (e.g. KDE Solid) a tiny window in case they mount it automatically
    time.sleep(0.25)
    existing_mp = _find_mountpoint(loop_dev)
    if existing_mp is not None:
        return loop_dev, existing_mp, False

    for extra_args in (["-t", "udf"], []):
        mres = subprocess.run(
            [udisks, "mount", "--no-user-interaction", *extra_args, "-b", loop_dev],
            capture_output=True,
            text=True,
            timeout=20,
        )
        if mres.returncode == 0:
            mp = _find_mountpoint(loop_dev)
            if mp is None:
                mm = re.search(r"at\s+(.+?)\.?\s*$", (mres.stdout or "").strip())
                if mm:
                    cand = Path(mm.group(1).strip())
                    if cand.is_dir():
                        mp = cand
            if mp is not None:
                return loop_dev, mp, True
        else:
            # Handle race where automounter mounted it between check and mount call
            existing_mp = _find_mountpoint(loop_dev)
            if existing_mp is not None:
                return loop_dev, existing_mp, False

    # Failed to mount — tear down loop device cleanly
    subprocess.run(
        [udisks, "loop-delete", "--no-user-interaction", "-b", loop_dev],
        capture_output=True,
        timeout=15,
    )
    return None, None, False


def _unmount_iso_via_udisks(loop_dev: Optional[str], we_mounted: bool) -> None:
    udisks = shutil.which("udisksctl")
    if not udisks or not loop_dev:
        return
    try:
        subprocess.run(
            [udisks, "unmount", "--no-user-interaction", "-b", loop_dev],
            capture_output=True,
            timeout=15,
        )
    except Exception:
        pass
    try:
        subprocess.run(
            [udisks, "loop-delete", "--no-user-interaction", "-b", loop_dev],
            capture_output=True,
            timeout=15,
        )
    except Exception:
        pass


def build_stripped_windows_iso(
    source_iso: Path,
    output_iso: Path,
    username: str = "Windows",
    password: str = "",
    edition: str = "Windows 11 Pro",
    product_key: str = "",
    locale: str = "en-US",
    keep_spooler: bool = True,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> Path:
    """Build a standalone, zero-touch, pre-stripped Coherence-ready Windows 11 App-Engine ISO."""
    source_iso = Path(source_iso).expanduser().resolve()
    output_iso = Path(output_iso).expanduser().resolve()

    if not source_iso.is_file():
        raise VMError(f"Source Windows 11 ISO not found:\n{source_iso}")
    if source_iso == output_iso:
        raise VMError("Output ISO path must be different from the source Windows 11 ISO.")

    reader, writer = find_iso_builder_tools()
    if not reader:
        raise VMError(
            "No UDF ISO reader found (need 'udisksctl' or '7z'). "
            "Install '7zip' via Host & Settings → Install Missing Virtualization Stack."
        )
    if not writer:
        raise VMError(
            "ISO builder tool 'xorriso' is not installed.\n\n"
            "Click 'Install Missing Virtualization Stack' in Host & Settings (or run: sudo pacman -S libisoburn)."
        )

    output_iso.parent.mkdir(parents=True, exist_ok=True)
    src_size = source_iso.stat().st_size
    sevenz_bin = shutil.which("7z") or shutil.which("7zz")

    work_dir = output_iso.parent / f".mockingbird_iso_work_{uuid.uuid4().hex[:8]}"
    work_dir.mkdir(parents=True, exist_ok=True)
    tmp_out = output_iso.parent / f".{output_iso.name}.tmp"
    loop_dev: Optional[str] = None
    we_mounted = False

    def _run_cancellable(cmd: list[str], step_label: str) -> None:
        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            errors="ignore",
        )
        tail_lines: list[str] = []
        assert proc.stdout is not None
        import selectors
        sel = selectors.DefaultSelector()
        sel.register(proc.stdout, selectors.EVENT_READ)
        try:
            while True:
                if cancel_check and cancel_check():
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                    raise VMError("ISO build cancelled.")
                events = sel.select(timeout=0.35)
                if events:
                    line = proc.stdout.readline()
                    if line:
                        s = line.strip()
                        if s:
                            tail_lines.append(s)
                            if len(tail_lines) > 20:
                                tail_lines.pop(0)
                            if progress_cb and ("%" in s or "UPDATE" in s or "Extracting" in s):
                                progress_cb(f"{step_label} ({s[-60:]})")
                if proc.poll() is not None:
                    rest = proc.stdout.read()
                    if rest:
                        for ln in rest.splitlines():
                            if ln.strip():
                                tail_lines.append(ln.strip())
                    break
        finally:
            sel.close()
        if proc.returncode != 0:
            err_tail = "\n".join(tail_lines[-8:])
            raise VMError(f"{step_label} failed (exit {proc.returncode}).\n\n{err_tail}")

    try:
        # Step 1: Access the UDF contents of the official Windows 11 ISO.
        # Prefer zero-copy kernel UDF mount via udisksctl (half the disk space & 3x faster),
        # falling back to 7z UDF extraction if udisksctl is unavailable.
        source_tree: Optional[Path] = None
        use_overlay_merge = False

        if progress_cb:
            progress_cb("Step 1/3: Mounting Windows 11 ISO (UDF)…")
        loop_dev, mnt_dir, we_mounted = _mount_iso_via_udisks(source_iso)
        if mnt_dir is not None:
            has_wim_mnt = bool(
                _find_iso_case_insensitive(mnt_dir, "sources/install.wim")
                or _find_iso_case_insensitive(mnt_dir, "sources/install.esd")
                or _find_iso_case_insensitive(mnt_dir, "sources/install.swm")
            )
            if has_wim_mnt:
                source_tree = mnt_dir
                use_overlay_merge = True
            else:
                _unmount_iso_via_udisks(loop_dev, we_mounted)
                loop_dev, mnt_dir, we_mounted = None, None, False

        if source_tree is None:
            if not sevenz_bin:
                raise VMError(
                    "Could not mount the Windows 11 UDF ISO via udisksctl, and '7z' is not installed.\n\n"
                    "Click 'Install Missing Virtualization Stack' in Host & Settings (installs 7zip + xorriso) and try again."
                )
            usage = shutil.disk_usage(output_iso.parent)
            needed_bytes = int(src_size * 2.15) + 256 * 1024 * 1024
            if usage.free < needed_bytes:
                raise VMError(
                    f"Not enough free disk space in {output_iso.parent}.\n"
                    f"Need ~{needed_bytes / (1024 ** 3):.1f} GB free (only {usage.free / (1024 ** 3):.1f} GB available)."
                )
            if progress_cb:
                progress_cb("Step 1/3: Extracting Windows 11 ISO (UDF via 7z)…")
            extracted_dir = work_dir / "extracted"
            extracted_dir.mkdir(parents=True, exist_ok=True)
            _run_cancellable([sevenz_bin, "x", "-y", f"-o{extracted_dir}", str(source_iso)], "Extracting Windows 11 ISO")
            for root_p, _dirs, files in os.walk(extracted_dir):
                try:
                    os.chmod(root_p, 0o755)
                except OSError:
                    pass
                for fn in files:
                    try:
                        os.chmod(os.path.join(root_p, fn), 0o644)
                    except OSError:
                        pass
            source_tree = extracted_dir
            use_overlay_merge = False
        else:
            usage = shutil.disk_usage(output_iso.parent)
            needed_bytes = int(src_size * 1.15) + 256 * 1024 * 1024
            if usage.free < needed_bytes:
                raise VMError(
                    f"Not enough free disk space in {output_iso.parent}.\n"
                    f"Need ~{needed_bytes / (1024 ** 3):.1f} GB free (only {usage.free / (1024 ** 3):.1f} GB available)."
                )

        if cancel_check and cancel_check():
            raise VMError("ISO build cancelled.")

        has_wim = bool(
            _find_iso_case_insensitive(source_tree, "sources/install.wim")
            or _find_iso_case_insensitive(source_tree, "sources/install.esd")
            or _find_iso_case_insensitive(source_tree, "sources/install.swm")
        )
        if not has_wim:
            raise VMError(
                "The selected ISO does not appear to be a valid Windows 11 installer ISO "
                "(missing sources/install.wim or sources/install.esd)."
            )

        if progress_cb:
            progress_cb("Step 2/3: Preparing autounattend.xml & App-Engine strip scripts…")

        # Determine where to place our injected files (overlay dir for zero-copy mount, or directly in extracted tree)
        inject_root = (work_dir / "overlay") if use_overlay_merge else source_tree
        inject_root.mkdir(parents=True, exist_ok=True)

        # If merging onto an already-customized ISO that already has autounattend.xml, fall back to copying/extracting
        if use_overlay_merge and _find_iso_case_insensitive(source_tree, "autounattend.xml"):
            use_overlay_merge = False
            copied_dir = work_dir / "extracted"
            if progress_cb:
                progress_cb("Step 2/3: Copying ISO tree to replace existing autounattend.xml…")
            shutil.copytree(source_tree, copied_dir)
            for root_p, _dirs, files in os.walk(copied_dir):
                try:
                    os.chmod(root_p, 0o755)
                except OSError:
                    pass
                for fn in files:
                    try:
                        os.chmod(os.path.join(root_p, fn), 0o644)
                    except OSError:
                        pass
            old_unattend = _find_iso_case_insensitive(copied_dir, "autounattend.xml")
            if old_unattend:
                (copied_dir / old_unattend).unlink(missing_ok=True)
            source_tree = copied_dir
            inject_root = copied_dir

        autounattend_xml = build_windows_autounattend_xml(
            username=username,
            password=password,
            edition=edition,
            product_key=product_key,
            locale=locale,
        )
        (inject_root / "autounattend.xml").write_text(autounattend_xml, encoding="utf-8")

        sources_rel = _find_iso_case_insensitive(source_tree, "sources") or "sources"
        scripts_dir = inject_root / sources_rel / "$OEM$" / "$$" / "Setup" / "Scripts"
        scripts_dir.mkdir(parents=True, exist_ok=True)
        (scripts_dir / "SetupComplete.cmd").write_text(_build_setup_complete_cmd(), encoding="utf-8")
        strip_ps = build_strip_windows_app_engine_ps(
            result_win_path=r"C:\Windows\Setup\Scripts\strip_result.json",
            keep_spooler=keep_spooler,
        )
        (scripts_dir / "Strip-AppEngine.ps1").write_text(strip_ps, encoding="utf-8")

        # Locate BIOS and UEFI boot images (preferring efisys_noprompt.bin for zero-touch boot)
        bios_boot = _find_iso_case_insensitive(source_tree, "boot/etfsboot.com")
        efi_boot = (
            _find_iso_case_insensitive(source_tree, "efi/microsoft/boot/efisys_noprompt.bin")
            or _find_iso_case_insensitive(source_tree, "efi/microsoft/boot/efisys.bin")
        )
        if not efi_boot and not bios_boot:
            raise VMError("Could not locate UEFI or BIOS boot images inside the Windows 11 ISO.")

        if progress_cb:
            progress_cb("Step 3/3: Building bootable stripped Windows 11 ISO…")

        if tmp_out.exists():
            tmp_out.unlink(missing_ok=True)

        writer_name = Path(writer).name.lower()
        build_cmd: list[str] = [writer]
        if writer_name == "xorriso":
            build_cmd.extend(
                [
                    "-as", "mkisofs",
                    "-iso-level", "4",
                    "-rock",
                    "-joliet",
                    "-joliet-long",
                    "-untranslated-filenames",
                    "-disable-deep-relocation",
                    "-V", "WIN11_APPENGINE",
                    "-o", str(tmp_out),
                ]
            )
        else:
            build_cmd.extend(
                [
                    "-iso-level", "4",
                    "-udf",
                    "-allow-limited-size",
                    "-V", "WIN11_APPENGINE",
                    "-o", str(tmp_out),
                ]
            )
        if bios_boot:
            build_cmd.extend(
                [
                    "-b", bios_boot,
                    "-no-emul-boot",
                    "-boot-load-size", "8",
                ]
            )
            if efi_boot:
                build_cmd.extend(
                    [
                        "-eltorito-alt-boot",
                        "-eltorito-platform", "efi",
                        "-b", efi_boot,
                        "-no-emul-boot",
                    ]
                )
        elif efi_boot:
            build_cmd.extend(
                [
                    "-eltorito-platform", "efi",
                    "-b", efi_boot,
                    "-no-emul-boot",
                ]
            )
        build_cmd.append(str(source_tree))
        if use_overlay_merge:
            build_cmd.append(str(inject_root))

        _run_cancellable(build_cmd, "Building stripped Windows 11 ISO")

        if not tmp_out.is_file() or tmp_out.stat().st_size < 100 * 1024 * 1024:
            raise VMError("ISO build finished but output ISO is missing or unexpectedly small.")

        os.replace(tmp_out, output_iso)
        return output_iso
    finally:
        _unmount_iso_via_udisks(loop_dev, we_mounted)
        try:
            if tmp_out.exists():
                tmp_out.unlink(missing_ok=True)
        except OSError:
            pass
        shutil.rmtree(work_dir, ignore_errors=True)


# ---------------------------------------------------------------------------
# Offline Windows Registry (regf) In-Place DWORD Patcher & Defender Stripper
# ---------------------------------------------------------------------------
# Windows 11 protects Defender & Security services (WinDefend, MDCoreSvc,
# WdFilter, WdBoot, WdNisSvc, SecurityHealthService, wscsvc, SgrmBroker) with
# Protected Process Light (PPL) + kernel minifilter Tamper Protection while
# Windows is booted. Patching existing REG_DWORD values in-place on the VM's
# offline qcow2 disk bypasses Tamper Protection cleanly without resizing or
# repacking any registry hive structures.

_HBIN_BASE = 0x1000
_OFFLINE_DEFENDER_DISABLE_SERVICES = (
    "WinDefend",
    "MDCoreSvc",
    "WdNisSvc",
    "WdFilter",
    "WdBoot",
    "Sense",
    "SecurityHealthService",
    "wscsvc",
    "webthreatdefsvc",
    "webthreatdefusersvc",
    "SgrmBroker",
    "WaaSMedicSvc",
    "UsoSvc",
    "wuauserv",
    "DoSvc",
    "WSAIFabricSvc",
)
_OFFLINE_DEFENDER_DISABLE_PREFIXES = (
    "webthreatdefusersvc_",
    "wpnuserservice_",
    "onesyncsvc_",
)
_OFFLINE_ESSENTIAL_LOCK_SERVICES = (
    "TermService",
    "UmRdpService",
    "SessionEnv",
    "Dhcp",
    "Dnscache",
    "nsi",
    "NlaSvc",
    "Netman",
    "netprofm",
    "Wcmsvc",
    "BFE",
    "MpsSvc",
    "Ndu",
    "iphlpsvc",
    "LanmanWorkstation",
    "CryptSvc",
    "Audiosrv",
    "AudioEndpointBuilder",
)
_OFFLINE_NETWORK_MANUAL_SERVICES = (
    "WdNisDrv",
    "NcbService",
    "dot3svc",
    "NcdAutoSetup",
    "WinHttpAutoProxySvc",
    "BITS",
    "lmhosts",
    "IKEEXT",
    "PolicyAgent",
    "NetSetupSvc",
    "DusmSvc",
)


def _regf_checksum(data: bytearray | bytes) -> int:
    csum = 0
    for off in range(0, 0x1FC, 4):
        csum ^= struct.unpack_from("<I", data, off)[0]
    if csum == 0xFFFFFFFF:
        return 0xFFFFFFFE
    if csum == 0:
        return 1
    return csum


def _regf_nk_name(data: bytearray, rel_off: int) -> Optional[str]:
    cell_off = _HBIN_BASE + rel_off
    if cell_off < _HBIN_BASE or cell_off + 0x54 > len(data):
        return None
    cell_size = struct.unpack_from("<i", data, cell_off)[0]
    if cell_size >= 0:
        return None
    node = cell_off + 4
    if data[node : node + 2] != b"nk":
        return None
    flags = struct.unpack_from("<H", data, node + 2)[0]
    name_len = struct.unpack_from("<H", data, node + 0x48)[0]
    end = node + 0x4C + name_len
    if end > len(data):
        return None
    raw = bytes(data[node + 0x4C : end])
    try:
        return raw.decode("latin-1") if (flags & 0x0020) else raw.decode("utf-16-le")
    except UnicodeDecodeError:
        return None


def _regf_iter_subkeys(data: bytearray, nk_rel_off: int) -> list[tuple[str, int]]:
    cell_off = _HBIN_BASE + nk_rel_off
    if cell_off < _HBIN_BASE or cell_off + 0x54 > len(data):
        return []
    node = cell_off + 4
    if data[node : node + 2] != b"nk":
        return []
    sub_count = struct.unpack_from("<I", data, node + 0x14)[0]
    sub_list_rel = struct.unpack_from("<I", data, node + 0x1C)[0]
    if sub_count == 0 or sub_list_rel == 0xFFFFFFFF:
        return []

    out: list[tuple[str, int]] = []

    def _walk_list(list_rel: int, depth: int = 0) -> None:
        if depth > 4 or list_rel == 0xFFFFFFFF:
            return
        l_cell = _HBIN_BASE + list_rel
        if l_cell < _HBIN_BASE or l_cell + 8 > len(data):
            return
        l_size = struct.unpack_from("<i", data, l_cell)[0]
        if l_size >= 0:
            return
        l_node = l_cell + 4
        sig = bytes(data[l_node : l_node + 2])
        count = struct.unpack_from("<H", data, l_node + 2)[0]
        if sig in (b"lf", b"lh"):
            pos = l_node + 4
            for _ in range(count):
                if pos + 8 > len(data):
                    break
                k_rel = struct.unpack_from("<I", data, pos)[0]
                pos += 8
                name = _regf_nk_name(data, k_rel)
                if name is not None:
                    out.append((name, k_rel))
        elif sig == b"li":
            pos = l_node + 4
            for _ in range(count):
                if pos + 4 > len(data):
                    break
                k_rel = struct.unpack_from("<I", data, pos)[0]
                pos += 4
                name = _regf_nk_name(data, k_rel)
                if name is not None:
                    out.append((name, k_rel))
        elif sig == b"ri":
            pos = l_node + 4
            for _ in range(count):
                if pos + 4 > len(data):
                    break
                sub_rel = struct.unpack_from("<I", data, pos)[0]
                pos += 4
                _walk_list(sub_rel, depth + 1)

    _walk_list(sub_list_rel)
    return out


def _regf_find_key(data: bytearray, root_rel: int, path_parts: list[str]) -> Optional[int]:
    cur = root_rel
    for part in path_parts:
        target = part.lower()
        nxt: Optional[int] = None
        for name, k_rel in _regf_iter_subkeys(data, cur):
            if name.lower() == target:
                nxt = k_rel
                break
        if nxt is None:
            return None
        cur = nxt
    return cur


def _regf_patch_dword(data: bytearray, nk_rel: int, value_name: str, new_value: int) -> tuple[bool, Optional[int]]:
    """Patch an existing REG_DWORD value inside nk_rel in-place.

    Returns (changed, previous_value) or (False, None) if value was not found.
    """
    cell_off = _HBIN_BASE + nk_rel
    if cell_off < _HBIN_BASE or cell_off + 0x54 > len(data):
        return False, None
    node = cell_off + 4
    if data[node : node + 2] != b"nk":
        return False, None
    val_count = struct.unpack_from("<I", data, node + 0x24)[0]
    val_list_rel = struct.unpack_from("<I", data, node + 0x28)[0]
    if val_count == 0 or val_list_rel == 0xFFFFFFFF:
        return False, None
    vl_cell = _HBIN_BASE + val_list_rel
    if vl_cell < _HBIN_BASE or vl_cell + 4 + val_count * 4 > len(data):
        return False, None

    target = value_name.lower()
    new_u32 = int(new_value) & 0xFFFFFFFF
    for idx in range(val_count):
        vk_rel = struct.unpack_from("<I", data, vl_cell + 4 + idx * 4)[0]
        vk_cell = _HBIN_BASE + vk_rel
        if vk_cell < _HBIN_BASE or vk_cell + 24 > len(data):
            continue
        if struct.unpack_from("<i", data, vk_cell)[0] >= 0:
            continue
        vk = vk_cell + 4
        if data[vk : vk + 2] != b"vk":
            continue
        v_name_len = struct.unpack_from("<H", data, vk + 2)[0]
        v_data_len = struct.unpack_from("<I", data, vk + 4)[0]
        v_data_off = struct.unpack_from("<I", data, vk + 8)[0]
        v_data_type = struct.unpack_from("<I", data, vk + 12)[0]
        v_flags = struct.unpack_from("<H", data, vk + 16)[0]
        if vk + 20 + v_name_len > len(data):
            continue
        raw_name = bytes(data[vk + 20 : vk + 20 + v_name_len])
        try:
            name = raw_name.decode("latin-1") if (v_flags & 0x0001) else raw_name.decode("utf-16-le")
        except UnicodeDecodeError:
            continue
        if name.lower() != target:
            continue
        if v_data_type != 4:  # REG_DWORD
            return False, None
        if v_data_len & 0x80000000:
            prev = v_data_off
            if prev == new_u32:
                return False, prev
            struct.pack_into("<I", data, vk + 8, new_u32)
            return True, prev
        if (v_data_len & 0x7FFFFFFF) == 4 and v_data_off != 0xFFFFFFFF:
            d_cell = _HBIN_BASE + v_data_off
            if d_cell >= _HBIN_BASE and d_cell + 8 <= len(data):
                prev = struct.unpack_from("<I", data, d_cell + 4)[0]
                if prev == new_u32:
                    return False, prev
                struct.pack_into("<I", data, d_cell + 4, new_u32)
                return True, prev
        return False, None
    return False, None


def patch_windows_hive_dwords(
    hive_path: Path,
    updates: list[tuple[list[str], str, int]],
    prefix_updates: Optional[list[tuple[list[str], tuple[str, ...], str, int]]] = None,
) -> dict:
    """Safely patch existing REG_DWORD values in-place inside a Windows regf registry hive.

    Validates hive magic, clean sequence numbers (seq1 == seq2), and header XOR checksum
    before touching any bytes, then updates seq1/seq2 + header checksum and replaces atomically.
    """
    raw = hive_path.read_bytes()
    if len(raw) < 0x2000 or raw[0:4] != b"regf":
        raise VMError(f"Not a valid Windows registry hive: {hive_path.name}")
    seq1, seq2 = struct.unpack_from("<II", raw, 0x04)
    if seq1 != seq2:
        raise VMError(
            f"Windows hive '{hive_path.name}' has unflushed transaction logs (seq {seq1} != {seq2}). "
            "Boot Windows and shut it down cleanly (Start → Shut down) before stripping Defender offline."
        )
    stored_csum = struct.unpack_from("<I", raw, 0x1FC)[0]
    calc_csum = _regf_checksum(raw)
    if stored_csum != calc_csum:
        raise VMError(f"Windows hive '{hive_path.name}' failed header checksum verification; aborting safely.")

    root_rel = struct.unpack_from("<I", raw, 0x24)[0]
    data = bytearray(raw)
    changed: list[str] = []
    already_set: list[str] = []
    not_found: list[str] = []

    for key_path, val_name, new_val in updates:
        nk = _regf_find_key(data, root_rel, key_path)
        label = "\\".join(key_path) + f"\\{val_name}"
        if nk is None:
            not_found.append(label)
            continue
        did_change, prev = _regf_patch_dword(data, nk, val_name, new_val)
        if did_change:
            changed.append(f"{label} ({prev}->{new_val})")
        elif prev is not None:
            already_set.append(label)
        else:
            not_found.append(label)

    for parent_path, prefixes, val_name, new_val in (prefix_updates or []):
        parent_nk = _regf_find_key(data, root_rel, parent_path)
        if parent_nk is None:
            continue
        low_prefixes = tuple(p.lower() for p in prefixes)
        for sub_name, sub_nk in _regf_iter_subkeys(data, parent_nk):
            if sub_name.lower().startswith(low_prefixes):
                label = "\\".join(parent_path + [sub_name]) + f"\\{val_name}"
                did_change, prev = _regf_patch_dword(data, sub_nk, val_name, new_val)
                if did_change:
                    changed.append(f"{label} ({prev}->{new_val})")
                elif prev is not None:
                    already_set.append(label)

    if changed:
        new_seq = (seq1 + 1) & 0xFFFFFFFF
        struct.pack_into("<II", data, 0x04, new_seq, new_seq)
        struct.pack_into("<I", data, 0x1FC, _regf_checksum(data))
        tmp_path = hive_path.with_name(f".{hive_path.name}.mockingbird.tmp")
        with open(tmp_path, "wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_path, hive_path)

    return {
        "hive": hive_path.name,
        "changed": changed,
        "already_set": already_set,
        "not_found": not_found,
    }


def _find_case_insensitive_path(base: Path, rel_parts: list[str]) -> Optional[Path]:
    cur = base
    for part in rel_parts:
        target = part.lower()
        found: Optional[Path] = None
        try:
            for entry in cur.iterdir():
                if entry.name.lower() == target:
                    found = entry
                    break
        except OSError:
            return None
        if found is None:
            return None
        cur = found
    return cur


def _patch_mounted_windows_defender_offline(win_mount: Path) -> dict:
    """Patch SYSTEM and SOFTWARE hives on a mounted Windows C:\\ partition to disable Defender & Security."""
    system_hive = _find_case_insensitive_path(win_mount, ["Windows", "System32", "config", "SYSTEM"])
    software_hive = _find_case_insensitive_path(win_mount, ["Windows", "System32", "config", "SOFTWARE"])
    if system_hive is None or not system_hive.is_file():
        raise VMError("Could not locate Windows\\System32\\config\\SYSTEM on the VM disk.")

    raw_sys = system_hive.read_bytes()
    if len(raw_sys) < 0x2000 or raw_sys[0:4] != b"regf":
        raise VMError("Invalid SYSTEM registry hive.")
    root_rel = struct.unpack_from("<I", raw_sys, 0x24)[0]
    control_sets = [
        name
        for name, _rel in _regf_iter_subkeys(bytearray(raw_sys), root_rel)
        if name.lower().startswith("controlset")
    ]
    if not control_sets:
        control_sets = ["ControlSet001"]

    sys_updates: list[tuple[list[str], str, int]] = []
    sys_prefix_updates: list[tuple[list[str], tuple[str, ...], str, int]] = []
    for cs in control_sets:
        for svc in _OFFLINE_DEFENDER_DISABLE_SERVICES:
            sys_updates.append(([cs, "Services", svc], "Start", 4))
        for ess in _OFFLINE_ESSENTIAL_LOCK_SERVICES:
            sys_updates.append(([cs, "Services", ess], "Start", 2))
        for nsvc in _OFFLINE_NETWORK_MANUAL_SERVICES:
            sys_updates.append(([cs, "Services", nsvc], "Start", 3))
        sys_updates.append(([cs, "Control"], "SvcHostSplitThresholdInKB", 67108864))
        sys_updates.append(([cs, "Control", "DeviceGuard"], "EnableVirtualizationBasedSecurity", 0))
        sys_prefix_updates.append(([cs, "Services"], _OFFLINE_DEFENDER_DISABLE_PREFIXES, "Start", 4))

    sys_res = patch_windows_hive_dwords(system_hive, sys_updates, sys_prefix_updates)

    sw_res = {"hive": "SOFTWARE", "changed": [], "already_set": [], "not_found": []}
    if software_hive is not None and software_hive.is_file():
        sw_updates = [
            (["Microsoft", "Windows Defender", "Features"], "TamperProtection", 0),
            (["Microsoft", "Windows Defender", "Features"], "TamperProtectionSource", 0),
            (["Microsoft", "Windows Defender"], "DisableAntiSpyware", 1),
            (["Microsoft", "Windows Defender"], "DisableAntiVirus", 1),
            (["Policies", "Microsoft", "Windows Defender"], "DisableAntiSpyware", 1),
            (["Policies", "Microsoft", "Windows Defender"], "DisableAntiVirus", 1),
            (["Policies", "Microsoft", "Windows Defender", "Real-Time Protection"], "DisableRealtimeMonitoring", 1),
            (["Policies", "Microsoft", "Windows Defender", "Real-Time Protection"], "DisableBehaviorMonitoring", 1),
            (["Policies", "Microsoft", "Windows Defender", "Real-Time Protection"], "DisableOnAccessProtection", 1),
            (["Policies", "Microsoft", "Windows Defender", "Real-Time Protection"], "DisableIOAVProtection", 1),
            (["Policies", "Microsoft", "Windows Defender", "Real-Time Protection"], "DisableScriptScanning", 1),
        ]
        sw_res = patch_windows_hive_dwords(software_hive, sw_updates)

    return {
        "ok": True,
        "control_sets": control_sets,
        "system": sys_res,
        "software": sw_res,
        "changed_count": len(sys_res["changed"]) + len(sw_res["changed"]),
        "already_disabled_count": len(sys_res["already_set"]) + len(sw_res["already_set"]),
    }


def _offline_strip_defender_root_main(disk_path_str: str) -> int:
    """Root helper invoked via pkexec to mount a stopped qcow2 disk, patch Defender hives, and unmount cleanly."""
    disk_path = Path(disk_path_str).resolve()
    if not disk_path.is_file() or disk_path.suffix.lower() != ".qcow2":
        print(json.dumps({"ok": False, "error": f"Invalid qcow2 disk path: {disk_path}"}))
        return 1

    qemu_nbd = shutil.which("qemu-nbd")
    if not qemu_nbd:
        print(json.dumps({"ok": False, "error": "qemu-nbd was not found on this system."}))
        return 1

    if not Path("/dev/nbd0").exists():
        subprocess.run(["modprobe", "nbd", "max_part=16"], capture_output=True, text=True)

    nbd_dev: Optional[str] = None
    for idx in range(16):
        dev = f"/dev/nbd{idx}"
        if not Path(dev).exists():
            continue
        pid_file = Path(f"/sys/block/nbd{idx}/pid")
        size_file = Path(f"/sys/block/nbd{idx}/size")
        try:
            in_use = pid_file.exists() or (size_file.exists() and int(size_file.read_text().strip() or "0") > 0)
        except Exception:
            in_use = True
        if not in_use:
            nbd_dev = dev
            break

    if not nbd_dev:
        print(json.dumps({"ok": False, "error": "No free /dev/nbd device available."}))
        return 1

    mount_dir = Path(tempfile.mkdtemp(prefix="mb-offline-win-"))
    mounted = False
    connected = False
    try:
        conn = subprocess.run(
            [qemu_nbd, f"--connect={nbd_dev}", str(disk_path)],
            capture_output=True,
            text=True,
            timeout=20,
        )
        if conn.returncode != 0:
            raise VMError(f"qemu-nbd failed: {(conn.stderr or conn.stdout).strip()}")
        connected = True

        subprocess.run(["partprobe", nbd_dev], capture_output=True, text=True)
        subprocess.run(["udevadm", "settle"], capture_output=True, text=True)

        parts: list[Path] = []
        deadline = time.time() + 5.0
        while time.time() < deadline:
            parts = sorted(Path("/dev").glob(f"{Path(nbd_dev).name}p*"))
            if parts:
                break
            time.sleep(0.25)

        if not parts:
            raise VMError("No partitions were detected inside the VM disk.")

        def _part_size(p: Path) -> int:
            try:
                return int(Path(f"/sys/class/block/{p.name}/size").read_text().strip() or "0")
            except Exception:
                return 0

        parts.sort(key=_part_size, reverse=True)

        win_part: Optional[Path] = None
        for p in parts:
            ro_ok = False
            for mcmd in (
                ["mount", "-t", "ntfs3", "-o", "ro", str(p), str(mount_dir)],
                ["mount", "-t", "ntfs-3g", "-o", "ro", str(p), str(mount_dir)],
                ["mount", "-o", "ro", str(p), str(mount_dir)],
            ):
                r = subprocess.run(mcmd, capture_output=True, text=True)
                if r.returncode == 0:
                    ro_ok = True
                    break
            if not ro_ok:
                continue
            try:
                if _find_case_insensitive_path(mount_dir, ["Windows", "System32", "config", "SYSTEM"]) is not None:
                    win_part = p
            finally:
                subprocess.run(["umount", str(mount_dir)], capture_output=True, text=True)
            if win_part is not None:
                break

        if win_part is None:
            raise VMError("Could not locate a Windows NTFS partition containing Windows\\System32\\config\\SYSTEM.")

        rw_err = ""
        for mcmd in (
            ["mount", "-t", "ntfs3", "-o", "rw", str(win_part), str(mount_dir)],
            ["mount", "-t", "ntfs-3g", "-o", "rw", str(win_part), str(mount_dir)],
        ):
            r = subprocess.run(mcmd, capture_output=True, text=True)
            if r.returncode == 0:
                mounted = True
                break
            rw_err = (r.stderr or r.stdout or "").strip()
        if not mounted:
            raise VMError(
                "Could not mount the Windows NTFS partition read-write. "
                "Make sure Windows was shut down cleanly (not hibernated or force-stopped).\n"
                f"Detail: {rw_err}"
            )

        report = _patch_mounted_windows_defender_offline(mount_dir)
        os.sync()
        print(json.dumps(report))
        return 0
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}))
        return 1
    finally:
        if mounted:
            subprocess.run(["umount", str(mount_dir)], capture_output=True, text=True)
        if connected and nbd_dev:
            subprocess.run([qemu_nbd, "--disconnect", nbd_dev], capture_output=True, text=True)
        try:
            mount_dir.rmdir()
        except OSError:
            pass


def strip_windows_defender_offline(
    vm: VMProfile,
    take_snapshot: bool = True,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> dict:
    """Disable Windows Defender, Antimalware, WdFilter & Security services offline on the VM's qcow2 disk.

    Bypasses Windows 11 Tamper Protection / Protected Process Light cleanly by:
      1. Gracefully shutting down the VM (if running) so NTFS & registry hives are clean
      2. Creating a 'pre-defender-strip' qcow2 safety snapshot (if not already present)
      3. Mounting the stopped qcow2 disk via pkexec + qemu-nbd and patching SYSTEM/SOFTWARE hives in-place
    """
    if not vm.disk_path.is_file():
        raise VMError("Windows VM disk was not found.")
    if not shutil.which("qemu-nbd"):
        raise VMError("qemu-nbd is required (install QEMU in Host & Settings).")
    pkexec = shutil.which("pkexec")
    if not pkexec:
        raise VMError("pkexec (polkit) is required to temporarily mount the VM disk offline.")

    if is_vm_running(vm):
        if progress_cb:
            progress_cb("Step 1/3: Gracefully shutting down Windows VM for clean offline disk access…")
        shutdown_vm(vm)
        deadline = time.time() + 45.0
        while is_vm_running(vm) and time.time() < deadline:
            if cancel_check and cancel_check():
                raise VMError("Cancelled.")
            time.sleep(0.5)
        if is_vm_running(vm):
            raise VMError(
                "Windows did not shut down within 45 seconds. "
                "Please shut down Windows cleanly via Start → Shut down, then run Strip Defender Offline again."
            )
        time.sleep(0.8)

    if cancel_check and cancel_check():
        raise VMError("Cancelled.")

    if take_snapshot and not has_vm_snapshot(vm, "pre-defender-strip"):
        if progress_cb:
            progress_cb("Step 2/3: Creating 'pre-defender-strip' safety snapshot…")
        ok_snap, snap_msg = create_vm_snapshot(vm, "pre-defender-strip")
        if not ok_snap:
            raise VMError(f"Could not create safety snapshot before offline Defender strip: {snap_msg}")

    if cancel_check and cancel_check():
        raise VMError("Cancelled.")

    if progress_cb:
        progress_cb("Step 3/3: Waiting for administrator authentication to strip Defender offline…")

    helper_script = str(Path(__file__).resolve())
    res = subprocess.run(
        [pkexec, sys.executable, helper_script, "--offline-strip-defender", str(vm.disk_path)],
        capture_output=True,
        text=True,
        timeout=120,
    )
    out = (res.stdout or "").strip()
    err = (res.stderr or "").strip()

    parsed: Optional[dict] = None
    for line in reversed(out.splitlines()):
        line = line.strip()
        if line.startswith("{") and line.endswith("}"):
            try:
                parsed = json.loads(line)
                break
            except json.JSONDecodeError:
                pass

    if res.returncode == 126 or res.returncode == 127:
        raise VMError("Administrator authentication was cancelled.")
    if parsed and not parsed.get("ok"):
        raise VMError(parsed.get("error") or "Offline Defender strip failed.")
    if res.returncode != 0 or not parsed:
        raise VMError(f"Offline Defender strip failed (exit {res.returncode}).\n{err or out}")

    return parsed


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--offline-strip-defender":
        raise SystemExit(_offline_strip_defender_root_main(sys.argv[2]))







