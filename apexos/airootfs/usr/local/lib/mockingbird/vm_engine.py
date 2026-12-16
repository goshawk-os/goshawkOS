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

import json
import os
import pwd
import re
import shutil
import socket
import struct
import subprocess
import threading
import time
import urllib.request
import uuid
from dataclasses import asdict, dataclass, field, fields
from pathlib import Path
from typing import Callable, Optional


DATA_DIR = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "mockingbird"
VMS_DIR = DATA_DIR / "vms"
GUEST_TOOLS_DIR = DATA_DIR / "guest_tools"
GUEST_TOOLS_ISO = DATA_DIR / "mockingbird-tools.iso"
VIRTIO_GUEST_TOOLS_URL = (
    "https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/stable-virtio/virtio-win-guest-tools.exe"
)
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
    rdp_port: int = 13389
    ssh_port: int = 12222
    spice_port: int = 15900
    rdp_user: str = "Windows"
    rdp_password: str = ""
    shared_folder: str = field(default_factory=lambda: str(Path.home()))
    created_at: str = ""
    use_virtio: bool = False
    redirect_printers: bool = True
    redirect_microphone: bool = True
    redirect_usb_drives: bool = True
    display_resolution: str = "auto"
    display_scale: str = "auto"
    fullscreen_desktop: bool = True
    gpu_mode: str = "vga"  # "vga" | "virtio-gpu" | "qxl-legacy" | "vfio"
    vfio_pci_addr: str = ""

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


def _read_pci_hex_id(dev: Path) -> str:
    try:
        v = (dev / "vendor").read_text(encoding="utf-8", errors="ignore").strip().lower().removeprefix("0x")
        d = (dev / "device").read_text(encoding="utf-8", errors="ignore").strip().lower().removeprefix("0x")
        if re.fullmatch(r"[0-9a-f]{4}", v) and re.fullmatch(r"[0-9a-f]{4}", d):
            return f"{v}:{d}"
    except OSError:
        pass
    return ""


def detect_host_gpus() -> list[dict]:
    """Discover host PCI VGA / 3D GPUs and report IOMMU isolation + vfio-pci passthrough readiness."""
    pci_root = Path("/sys/bus/pci/devices")
    if not pci_root.is_dir():
        return []

    lspci_names: dict[str, str] = {}
    lspci_bin = shutil.which("lspci")
    if lspci_bin:
        try:
            res = subprocess.run([lspci_bin, "-D", "-nn"], capture_output=True, text=True, timeout=2.0)
            if res.returncode == 0:
                for line in res.stdout.splitlines():
                    parts = line.split(" ", 1)
                    if len(parts) == 2:
                        lspci_names[parts[0].strip()] = parts[1].strip()
        except Exception:
            pass

    gpus: list[dict] = []
    for dev in sorted(pci_root.iterdir()):
        class_file = dev / "class"
        if not class_file.is_file():
            continue
        try:
            cls_val = class_file.read_text(encoding="utf-8", errors="ignore").strip().lower()
        except OSError:
            continue
        # 0x0300xx = VGA compatible controller, 0x0302xx = 3D controller
        if not (cls_val.startswith("0x0300") or cls_val.startswith("0x0302")):
            continue
        addr = dev.name
        slot_prefix = addr.rsplit(".", 1)[0] + "." if "." in addr else addr
        pci_id = _read_pci_hex_id(dev)
        is_boot_vga = False
        boot_vga_file = dev / "boot_vga"
        if boot_vga_file.is_file():
            try:
                is_boot_vga = boot_vga_file.read_text(encoding="utf-8", errors="ignore").strip() == "1"
            except OSError:
                is_boot_vga = False

        driver = ""
        drv_link = dev / "driver"
        if drv_link.is_symlink():
            try:
                driver = drv_link.resolve().name
            except OSError:
                driver = ""

        iommu_group = ""
        iommu_group_devices: list[str] = []
        iommu_link = dev / "iommu_group"
        if iommu_link.is_symlink():
            try:
                grp_dir = iommu_link.resolve()
                iommu_group = grp_dir.name
                devs_dir = grp_dir / "devices"
                if devs_dir.is_dir():
                    iommu_group_devices = sorted(p.name for p in devs_dir.iterdir())
            except OSError:
                iommu_group = ""

        iommu_isolated = bool(iommu_group_devices) and all(
            d.startswith(slot_prefix) for d in iommu_group_devices
        )

        # Check companion HDMI/DP audio function (.1) on the same PCI slot
        audio_addr = ""
        audio_addr_any = ""
        audio_pci_id = ""
        if addr.endswith(".0"):
            cand_audio = pci_root / f"{addr[:-1]}1"
            if cand_audio.is_dir():
                audio_addr_any = cand_audio.name
                audio_pci_id = _read_pci_hex_id(cand_audio)
                a_drv = cand_audio / "driver"
                if a_drv.is_symlink():
                    try:
                        if a_drv.resolve().name == "vfio-pci":
                            audio_addr = cand_audio.name
                    except OSError:
                        pass

        all_pci_ids: list[str] = []
        if pci_id:
            all_pci_ids.append(pci_id)
        for d_name in iommu_group_devices:
            if d_name == addr:
                continue
            cid = _read_pci_hex_id(pci_root / d_name)
            if cid and cid not in all_pci_ids:
                all_pci_ids.append(cid)
        if audio_pci_id and audio_pci_id not in all_pci_ids:
            all_pci_ids.append(audio_pci_id)

        desc = lspci_names.get(addr, addr)
        gpus.append(
            {
                "addr": addr,
                "label": desc,
                "pci_id": pci_id,
                "all_pci_ids": all_pci_ids,
                "is_boot_vga": is_boot_vga,
                "driver": driver or "unbound",
                "vfio_ready": driver == "vfio-pci",
                "iommu_group": iommu_group,
                "iommu_group_devices": iommu_group_devices,
                "iommu_isolated": iommu_isolated,
                "audio_addr": audio_addr,
                "audio_addr_any": audio_addr_any,
                "audio_pci_id": audio_pci_id,
            }
        )
    return gpus


def is_vfio_passthrough_configured() -> bool:
    """Return True if Mockingbird's boot-time VFIO passthrough config is currently installed."""
    return Path("/etc/modprobe.d/mockingbird-vfio.conf").is_file()


def configure_vfio_passthrough(gpu: dict) -> tuple[bool, str]:
    """Configure persistent, 1-click reversible VFIO GPU passthrough for a secondary isolated GPU."""
    pci_ids = [
        str(pid).strip().lower()
        for pid in (gpu.get("all_pci_ids") or [])
        if re.fullmatch(r"[0-9a-f]{4}:[0-9a-f]{4}", str(pid).strip().lower())
    ]
    if not pci_ids:
        return False, "Could not determine valid PCI IDs for the selected GPU."
    if gpu.get("is_boot_vga"):
        return False, "Refusing to bind your primary Linux display GPU to vfio-pci."
    if not gpu.get("iommu_group"):
        return False, "IOMMU is not active on this system. Enable Intel VT-d / AMD-Vi in BIOS first."

    pkexec_bin = shutil.which("pkexec")
    if not pkexec_bin:
        return False, "pkexec (Polkit) is required to configure VFIO GPU passthrough."

    username = pwd.getpwuid(os.getuid()).pw_name
    if not re.fullmatch(r"[a-zA-Z0-9._-]+", username):
        return False, f"Invalid username for KVM group assignment: {username}"

    ids_csv = ",".join(pci_ids)
    script_body = f"""#!/usr/bin/env bash
set -euo pipefail

install -d /etc/modprobe.d /etc/modules-load.d /etc/udev/rules.d /etc/security/limits.d /etc/mkinitcpio.conf.d

cat > /etc/modprobe.d/mockingbird-vfio.conf <<'EOF'
# Managed by Mockingbird VFIO GPU Passthrough
options vfio-pci ids={ids_csv}
softdep nvidia pre: vfio-pci
softdep nvidia_drm pre: vfio-pci
softdep nvidia_modeset pre: vfio-pci
softdep nvidia_uvm pre: vfio-pci
softdep nouveau pre: vfio-pci
softdep amdgpu pre: vfio-pci
softdep radeon pre: vfio-pci
softdep snd_hda_intel pre: vfio-pci
EOF

cat > /etc/modules-load.d/mockingbird-vfio.conf <<'EOF'
vfio
vfio_iommu_type1
vfio_pci
EOF

cat > /etc/udev/rules.d/99-mockingbird-vfio.rules <<'EOF'
SUBSYSTEM=="vfio", GROUP="kvm", MODE="0660"
EOF

cat > /etc/security/limits.d/99-mockingbird-vfio.conf <<'EOF'
@kvm soft memlock unlimited
@kvm hard memlock unlimited
EOF

cat > /etc/mkinitcpio.conf.d/mockingbird-vfio.conf <<'EOF'
# Managed by Mockingbird — load vfio_pci before nvidia/amdgpu in initramfs
MODULES=(vfio_pci vfio vfio_iommu_type1 "${{MODULES[@]}}")
EOF

usermod -aG kvm "{username}" || true
udevadm control --reload-rules >/dev/null 2>&1 || true
udevadm trigger >/dev/null 2>&1 || true

if command -v mkinitcpio >/dev/null 2>&1; then
  mkinitcpio -P
fi
"""

    tmp_script = Path("/tmp") / f"mockingbird-vfio-enable-{os.getpid()}.sh"
    try:
        tmp_script.write_text(script_body, encoding="utf-8")
        os.chmod(tmp_script, 0o755)
        res = subprocess.run([pkexec_bin, "bash", str(tmp_script)], capture_output=True, text=True, timeout=300)
        if res.returncode == 0:
            return (
                True,
                f"VFIO GPU Passthrough configured for PCI IDs ({ids_csv}) and initramfs updated.\n\n"
                "Reboot Goshawk OS once so the secondary GPU binds cleanly to vfio-pci, then start your Windows 11 VM "
                "and install the official NVIDIA/AMD driver inside Windows.",
            )
        detail = (res.stderr or res.stdout or f"Exit code {res.returncode}").strip()
        if res.returncode in (126, 127):
            return False, "Authentication cancelled."
        return False, detail[-700:]
    except Exception as exc:
        return False, str(exc)
    finally:
        tmp_script.unlink(missing_ok=True)


def disable_vfio_passthrough() -> tuple[bool, str]:
    """Remove Mockingbird's VFIO GPU passthrough files and restore the GPU to Linux."""
    pkexec_bin = shutil.which("pkexec")
    if not pkexec_bin:
        return False, "pkexec (Polkit) is required to restore the GPU to Linux."

    script_body = """#!/usr/bin/env bash
set -euo pipefail

rm -f \
  /etc/modprobe.d/mockingbird-vfio.conf \
  /etc/modules-load.d/mockingbird-vfio.conf \
  /etc/udev/rules.d/99-mockingbird-vfio.rules \
  /etc/security/limits.d/99-mockingbird-vfio.conf \
  /etc/mkinitcpio.conf.d/mockingbird-vfio.conf

udevadm control --reload-rules >/dev/null 2>&1 || true
udevadm trigger >/dev/null 2>&1 || true

if command -v mkinitcpio >/dev/null 2>&1; then
  mkinitcpio -P
fi
"""

    tmp_script = Path("/tmp") / f"mockingbird-vfio-disable-{os.getpid()}.sh"
    try:
        tmp_script.write_text(script_body, encoding="utf-8")
        os.chmod(tmp_script, 0o755)
        res = subprocess.run([pkexec_bin, "bash", str(tmp_script)], capture_output=True, text=True, timeout=300)
        if res.returncode == 0:
            return (
                True,
                "VFIO GPU Passthrough removed and initramfs rebuilt.\n\n"
                "Reboot Goshawk OS once to return the GPU to Linux.",
            )
        detail = (res.stderr or res.stdout or f"Exit code {res.returncode}").strip()
        if res.returncode in (126, 127):
            return False, "Authentication cancelled."
        return False, detail[-700:]
    except Exception as exc:
        return False, str(exc)
    finally:
        tmp_script.unlink(missing_ok=True)


_QEMU_DEVICE_CACHE: dict[str, str] = {}


def _qemu_supports_device(qemu_bin: Optional[str], device_name: str) -> bool:
    if not qemu_bin:
        return False
    if qemu_bin not in _QEMU_DEVICE_CACHE:
        try:
            res = subprocess.run(
                [qemu_bin, "-device", "help"],
                capture_output=True,
                text=True,
                timeout=3.0,
            )
            _QEMU_DEVICE_CACHE[qemu_bin] = (res.stdout or "") + "\n" + (res.stderr or "")
        except Exception:
            _QEMU_DEVICE_CACHE[qemu_bin] = ""
    return f'name "{device_name}"' in _QEMU_DEVICE_CACHE[qemu_bin]


def check_host_capabilities() -> dict[str, dict]:
    kvm_ok = Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK)
    qemu_bin = shutil.which("qemu-system-x86_64")
    qemu_img = shutil.which("qemu-img")
    ovmf_code, _ = find_ovmf_files()
    swtpm_bin = shutil.which("swtpm")
    freerdp_bin = find_freerdp_bin()
    viewer_bin = find_spice_viewer_bin()
    usbredir_ok = _qemu_supports_device(qemu_bin, "usb-redir")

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
        "usbredir": {
            "ok": usbredir_ok,
            "label": "USB 3.0 Drive Passthrough",
            "detail": "SPICE usb-redir ready (File → USB device selection)"
            if usbredir_ok
            else "Missing qemu-hw-usb-redirect / usbredir (click Install Virtualization Stack)",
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
            'PKGS="qemu-desktop qemu-hw-usb-redirect usbredir edk2-ovmf swtpm freerdp virt-viewer"\n'
            'pacman -Sy --noconfirm\n'
            'if pacman -S --needed --noconfirm $PKGS; then\n'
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
        ]
    if shutil.which("apt-get"):
        return [
            "pkexec",
            "apt-get",
            "install",
            "-y",
            "qemu-system-x86",
            "qemu-utils",
            "ovmf",
            "swtpm",
            "freerdp3-x11",
            "virt-viewer",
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

    # Copy per-VM UEFI NVRAM (use Microsoft Secure Boot keys for Windows 11)
    if vm.uefi:
        _, ovmf_vars = find_ovmf_files(prefer_secboot=(os_type == "windows"))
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


def is_rdp_port_open(vm: VMProfile, timeout: float = 0.8) -> bool:
    """Return True only when Windows TermService is genuinely answering RDP on the guest.

    QEMU SLIRP `hostfwd` accepts TCP connections on 127.0.0.1 immediately during UEFI/boot
    before Windows is running, then drops the socket on first write/read. Sending a 19-byte
    RDP X.224 Connection Request and verifying the 0x03 0x00 TPKT reply distinguishes a real
    listening Windows RDP service from an unbooted or shutting-down VM.
    """
    probe_timeout = max(0.3, float(timeout))
    # Standard MS-RDPBCGR X.224 Connection Request (TPKT + X.224 CR + RDP_NEG_REQ SSL|HYBRID)
    x224_req = b"\x03\x00\x00\x13\x0e\xe0\x00\x00\x00\x00\x00\x01\x00\x08\x00\x03\x00\x00\x00"
    try:
        with socket.create_connection(("127.0.0.1", vm.rdp_port), timeout=probe_timeout) as sock:
            sock.settimeout(probe_timeout)
            sock.sendall(x224_req)
            resp = sock.recv(19)
            return len(resp) >= 4 and resp[0] == 0x03 and resp[1] == 0x00
    except OSError:
        return False


is_rdp_ready = is_rdp_port_open


def _is_spice_port_open(vm: VMProfile, timeout: float = 0.4) -> bool:
    """Return True when QEMU's local SPICE TCP server is listening on 127.0.0.1."""
    try:
        with socket.create_connection(("127.0.0.1", vm.spice_port), timeout=max(0.2, float(timeout))):
            return True
    except OSError:
        return False


def _detect_running_qemu_spice_uri(vm: VMProfile) -> str:
    """Inspect the running QEMU process command line to find its exact live SPICE URI."""
    pid = _read_pid(vm.pid_file)
    if pid is None:
        return ""
    try:
        raw = Path(f"/proc/{pid}/cmdline").read_bytes()
        argv = [part.decode("utf-8", errors="ignore") for part in raw.split(b"\x00") if part]
    except OSError:
        return ""
    for i, arg in enumerate(argv):
        if arg == "-spice" and i + 1 < len(argv):
            spec = argv[i + 1]
            # Check Unix socket mode first (legacy VMs booted before TCP SPICE switch)
            if "unix=on" in spec or "unix" in spec.split(","):
                m_addr = re.search(r"(?:^|,)addr=([^,]+)", spec)
                if m_addr and Path(m_addr.group(1)).exists():
                    return f"spice+unix://{m_addr.group(1)}"
            m_port = re.search(r"(?:^|,)port=(\d+)", spec)
            if m_port:
                m_addr = re.search(r"(?:^|,)addr=([^,]+)", spec)
                host = m_addr.group(1) if m_addr else "127.0.0.1"
                return f"spice://{host}:{m_port.group(1)}"
    return ""


def _x11_gtk_env() -> Optional[dict[str, str]]:
    """Force XWayland (GDK_BACKEND=x11) on Wayland desktops so GTK3 SPICE/QEMU windows always map cleanly."""
    if not os.environ.get("WAYLAND_DISPLAY"):
        return None
    display = os.environ.get("DISPLAY", "").strip()
    if not display:
        x11_dir = Path("/tmp/.X11-unix")
        if x11_dir.is_dir():
            for sock in sorted(x11_dir.iterdir()):
                if sock.name.startswith("X") and sock.name[1:].isdigit():
                    display = f":{sock.name[1:]}"
                    break
    if not display:
        return None
    env = dict(os.environ)
    env["DISPLAY"] = display
    env["GDK_BACKEND"] = "x11"
    return env


def _stop_swtpm(vm: VMProfile) -> None:
    pid = _read_pid(vm.tpm_pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass
        deadline = time.monotonic() + 1.0
        while time.monotonic() < deadline and Path(f"/proc/{pid}").exists():
            time.sleep(0.06)
        if Path(f"/proc/{pid}").exists():
            try:
                os.kill(pid, 9)
            except OSError:
                pass
            time.sleep(0.1)
    for stale in (vm.tpm_pid_file, vm.tpm_socket):
        if stale.exists():
            try:
                stale.unlink()
            except OSError:
                pass


def _start_swtpm(vm: VMProfile) -> None:
    swtpm_bin = shutil.which("swtpm")
    if not swtpm_bin:
        return
    # Always restart a fresh swtpm daemon so QEMU never connects to a dying/stale TPM socket
    _stop_swtpm(vm)
    vm.tpm_dir.mkdir(parents=True, exist_ok=True)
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
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(30):
        if vm.tpm_socket.exists() and _read_pid(vm.tpm_pid_file) is not None:
            break
        time.sleep(0.1)


def start_vm(vm: VMProfile, headless: bool = False, attach_iso: bool = True) -> None:
    if is_vm_running(vm):
        return

    qemu_bin = shutil.which("qemu-system-x86_64")
    if not qemu_bin:
        raise VMError("qemu-system-x86_64 not found. Install the virtualization stack in Host & Settings.")

    if not vm.disk_path.is_file():
        raise VMError(f"Virtual disk missing: {vm.disk_path}")

    for stale in (vm.pid_file, vm.qmp_socket, vm.spice_socket):
        if stale.exists():
            try:
                stale.unlink()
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

    gpu_mode = str(getattr(vm, "gpu_mode", "qxl") or "qxl").strip().lower()
    vfio_addr = str(getattr(vm, "vfio_pci_addr", "") or "").strip()
    vfio_active = False
    vfio_audio_addr = ""
    if vm.os_type == "windows" and gpu_mode == "vfio" and vfio_addr:
        matched_gpu = next((g for g in detect_host_gpus() if g["addr"] == vfio_addr and g["vfio_ready"]), None)
        if matched_gpu is not None:
            vfio_active = True
            vfio_audio_addr = str(matched_gpu.get("audio_addr") or "")

    if kvm_ok and vm.os_type == "windows":
        cpu_arg = (
            "host,hv_relaxed,hv_vapic,hv_spinlocks=0x1fff,hv_time,"
            "hv_vpindex,hv_runtime,hv_synic,hv_stimer,hv_reset,"
            "hv_tlbflush,hv_ipi,hv_vendor_id=GoshawkVM"
            + (",kvm=off" if vfio_active else "")
        )
    else:
        cpu_arg = "host" if kvm_ok else "max"

    use_virtio_devices = (vm.os_type != "windows") or bool(vm.use_virtio)
    disk_opts = "cache=writeback,aio=threads,discard=unmap,detect-zeroes=unmap"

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
        "virtio-rng-pci",
        "-device",
        "virtio-balloon-pci",
        "-audiodev",
        "pa,id=snd0",
        "-device",
        "ich9-intel-hda",
        "-device",
        "hda-duplex,audiodev=snd0",
        "-netdev",
        f"user,id=net0,hostfwd=tcp:127.0.0.1:{vm.rdp_port}-:3389,hostfwd=tcp:127.0.0.1:{vm.ssh_port}-:22",
        "-device",
        "virtio-net-pci,netdev=net0,romfile=" if use_virtio_devices else "e1000e,netdev=net0,romfile=",
    ]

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

    # Auto-attach Mockingbird Windows Guest Tools & GPU Setup CD-ROM on SATA ide.4
    # (never blocks boot on network; bundles VirtIO Guest Tools automatically if already cached)
    tools_cd_args: list[str] = []
    if vm.os_type == "windows":
        try:
            tools_iso = build_guest_tools_iso(include_virtio_download=False)
            if tools_iso.is_file():
                tools_cd_args = [
                    "-drive",
                    f"file={tools_iso},format=raw,id=mbtools,if=none,media=cdrom,readonly=on,file.locking=off",
                    "-device",
                    "ide-cd,drive=mbtools,id=mbtools-dev,bus=ide.4",
                ]
        except Exception:
            tools_cd_args = []

    # Display & GPU:
    #   - Windows Standard VGA + EDID (default): 64MB Bochs/VESA GOP framebuffer at 1920x1080+
    #     Eliminates the QEMU 9/10 + OVMF + Windows 11 QXL bootmgfw.efi freeze & display deadlock
    #     while working natively with SPICE, USB 3.0 passthrough, and headless Coherence reattach.
    #   - Windows VirtIO-GPU: VirtIO-VGA for VirtIO guest driver setups
    #   - Windows Legacy QXL: optional qxl-vga if explicitly selected
    #   - Windows VFIO Passthrough: attaches real host PCI GPU (+ HDMI audio) behind a dedicated PCIe root port
    if vm.os_type == "windows":
        qxl_res = _parse_custom_resolution(getattr(vm, "display_resolution", "auto"))
        if qxl_res is not None:
            qxl_w = max(1280, min(3840, qxl_res[0]))
            qxl_h = max(720, min(2160, qxl_res[1]))
        else:
            qxl_w, qxl_h = 1920, 1080
        std_vga_dev = f"VGA,edid=on,vgamem_mb=64,xres={qxl_w},yres={qxl_h}"
        if vfio_active:
            vfio_group = str(matched_gpu.get("iommu_group") or "") if matched_gpu else ""
            if vfio_group:
                vfio_dev = Path(f"/dev/vfio/{vfio_group}")
                if vfio_dev.exists() and not os.access(vfio_dev, os.R_OK | os.W_OK):
                    raise VMError(
                        f"Permission denied on {vfio_dev}.\n\n"
                        "Re-run 'Enable VFIO Passthrough' in VM Settings (or log out/reboot after joining the kvm group) "
                        "so Mockingbird can access the physical GPU."
                    )
            cmd.extend(
                [
                    "-vga",
                    "none",
                    "-device",
                    std_vga_dev,
                    "-device",
                    "pcie-root-port,id=pcie.vfio,slot=1,chassis=1",
                    "-device",
                    f"vfio-pci,host={vfio_addr},bus=pcie.vfio,addr=0x0,multifunction=on",
                ]
            )
            if vfio_audio_addr:
                cmd.extend(["-device", f"vfio-pci,host={vfio_audio_addr},bus=pcie.vfio,addr=0x0.1"])
        elif gpu_mode == "virtio-gpu":
            cmd.extend(
                [
                    "-vga",
                    "none",
                    "-device",
                    f"virtio-vga,xres={qxl_w},yres={qxl_h},max_outputs=1",
                ]
            )
        elif gpu_mode == "qxl-legacy":
            cmd.extend(
                [
                    "-vga",
                    "none",
                    "-device",
                    f"qxl-vga,ram_size=134217728,vram_size=134217728,vgamem_mb=64,xres={qxl_w},yres={qxl_h}",
                ]
            )
        else:
            cmd.extend(
                [
                    "-vga",
                    "none",
                    "-device",
                    std_vga_dev,
                ]
            )
    else:
        cmd.extend(["-vga", "virtio"])

    cmd.extend(
        [
            "-spice",
            f"port={vm.spice_port},addr=127.0.0.1,disable-ticketing=on",
            "-device",
            "virtio-serial-pci",
            "-chardev",
            "spicevmc,id=vdagent,name=vdagent",
            "-device",
            "virtserialport,chardev=vdagent,name=com.redhat.spice.0",
        ]
    )

    # SPICE USB 3.0 passthrough channels (enables File -> USB device selection in remote-viewer
    # so flash drives, external HDDs, and USB devices attach directly to Windows 11).
    base_usb_args = [
        "-device",
        "qemu-xhci,id=xhci",
        "-device",
        "usb-tablet",
    ]
    usb_redir_args: list[str] = []
    if getattr(vm, "redirect_usb_drives", True) and _qemu_supports_device(qemu_bin, "usb-redir"):
        usb_redir_args.extend(
            [
                "-device",
                "qemu-xhci,id=xhci,p2=8,p3=8",
                "-device",
                "usb-tablet,bus=xhci.0",
            ]
        )
        for idx in (1, 2, 3):
            usb_redir_args.extend(
                [
                    "-chardev",
                    f"spicevmc,id=usbredirchar{idx},name=usbredir",
                    "-device",
                    f"usb-redir,chardev=usbredirchar{idx},id=usbredir{idx},bus=xhci.0",
                ]
            )

    use_gtk_display = False
    display_args: list[str] = []
    if headless:
        display_args.extend(["-display", "none"])
    else:
        # Use SPICE viewer if installed, otherwise QEMU native GTK window
        if find_spice_viewer_bin():
            display_args.extend(["-display", "none"])
        else:
            display_args.extend(["-display", "gtk,gl=off,show-cursor=on"])
            use_gtk_display = True

    log_file = vm.vm_dir / "qemu.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    need_spice = (not headless) and bool(find_spice_viewer_bin())

    # Try with Guest Tools CD + SPICE USB 3.0 redirection first, falling back progressively so boot never breaks
    cmd_attempts: list[list[str]] = []
    if tools_cd_args and usb_redir_args:
        cmd_attempts.append(cmd + tools_cd_args + usb_redir_args + display_args)
    if tools_cd_args:
        cmd_attempts.append(cmd + tools_cd_args + base_usb_args + display_args)
    if usb_redir_args:
        cmd_attempts.append(cmd + usb_redir_args + display_args)
    cmd_attempts.append(cmd + base_usb_args + display_args)

    last_err = ""
    started = False
    for attempt_idx, attempt_cmd in enumerate(cmd_attempts):
        if attempt_idx > 0:
            for stale in (vm.pid_file, vm.qmp_socket, vm.spice_socket):
                if stale.exists():
                    try:
                        stale.unlink()
                    except OSError:
                        pass
            if vm.tpm2:
                _start_swtpm(vm)

        log_offset = log_file.stat().st_size if log_file.is_file() else 0
        with open(log_file, "ab") as lf:
            lf.write(f"\n# Mockingbird QEMU start ({time.strftime('%Y-%m-%d %H:%M:%S')})\n".encode("utf-8"))
            lf.flush()
            proc = subprocess.Popen(
                attempt_cmd,
                stdin=subprocess.DEVNULL,
                stdout=lf,
                stderr=lf,
                env=_x11_gtk_env() if use_gtk_display else None,
                start_new_session=True,
            )

        deadline = time.monotonic() + 6.0
        while time.monotonic() < deadline:
            if proc.poll() is not None:
                break
            if is_vm_running(vm) and (not need_spice or _is_spice_port_open(vm, timeout=0.25)):
                # Confirm QEMU does not exit right after binding SPICE
                time.sleep(0.3)
                break
            time.sleep(0.12)

        if proc.poll() is None and is_vm_running(vm):
            started = True
            break

        try:
            last_err = log_file.read_bytes()[log_offset:].decode("utf-8", errors="ignore").strip()[-800:].strip()
        except Exception:
            last_err = ""

    if not started:
        _stop_swtpm(vm)
        raise VMError(
            f"VM '{vm.name}' failed to start.\n\n{last_err}"
            if last_err
            else f"VM '{vm.name}' exited immediately."
        )

    # Fresh Windows ISOs display "Press any key to boot from CD or DVD..." for only ~4s
    # before OVMF times out to an empty disk. Start the key-press thread BEFORE opening
    # the viewer so Windows Setup always catches the prompt on first boot.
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

    if need_spice:
        open_desktop_window(vm, force_spice=True, _allow_autostart=False)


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


def insert_guest_tools_cd(vm: VMProfile, iso_path: Path) -> bool:
    """Hot-insert or refresh mockingbird-tools.iso in a running VM's mbtools CD drive via QMP."""
    if not is_vm_running(vm) or not iso_path.is_file():
        return False
    for args in (
        {"id": "mbtools-dev", "filename": str(iso_path), "format": "raw"},
        {"device": "mbtools", "filename": str(iso_path), "format": "raw"},
    ):
        resp = _qmp_execute(vm, "blockdev-change-medium", args, timeout=3.0)
        if resp and "return" in resp:
            return True
    resp = _qmp_execute(
        vm,
        "change",
        {"device": "mbtools", "target": str(iso_path), "arg": "raw"},
        timeout=3.0,
    )
    return bool(resp and "return" in resp)


def _terminate_pid_gracefully(pid: int, timeout: float = 1.2) -> None:
    try:
        os.kill(pid, 15)
    except OSError:
        return
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline and Path(f"/proc/{pid}").exists():
        time.sleep(0.08)
    if Path(f"/proc/{pid}").exists():
        try:
            os.kill(pid, 9)
        except OSError:
            pass
        time.sleep(0.15)


def _disconnect_vm_display_clients_detailed(
    vm: VMProfile,
    *,
    spice: bool = True,
    rdp: bool = False,
    rdp_full_only: bool = False,
    signal_stop: bool = True,
) -> tuple[int, int]:
    """Gracefully close local SPICE / FreeRDP client windows attached to this VM.

    Returns (spice_closed_count, rdp_closed_count).
    Closing a FreeRDP client disconnects (does NOT sign out) the Windows session so
    switching between Full Desktop and Coherence Mode hands over the exact same
    Windows user session without triggering 'Another user is already logged in'.
    """
    if rdp:
        # Clear local Coherence markers; optionally signal h.js to stop (skip when
        # handing off directly to Full Desktop so RemoteApp does not initiate logoff).
        _signal_coherence_host_stop(vm, write_stop_file=signal_stop)

    live_spice = _detect_running_qemu_spice_uri(vm)
    spice_markers = tuple(
        m for m in (f"spice://127.0.0.1:{vm.spice_port}", f"spice+unix://{vm.spice_socket}", live_spice) if m
    )
    rdp_marker = f"/v:127.0.0.1:{vm.rdp_port}"
    my_pid = os.getpid()
    spice_pids: list[int] = []
    rdp_pids: list[int] = []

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

            if spice and ("remote-viewer" in exe or "spicy" in exe) and any(m in joined for m in spice_markers):
                spice_pids.append(pid)
                continue

            if (rdp or rdp_full_only) and "freerdp" in exe and rdp_marker in joined:
                is_remote_app = any(arg.startswith("/app:") for arg in argv)
                if rdp or (rdp_full_only and not is_remote_app):
                    rdp_pids.append(pid)
    except OSError:
        pass

    matched_pids = spice_pids + rdp_pids
    for pid in matched_pids:
        try:
            os.kill(pid, 15)
        except OSError:
            pass

    if matched_pids:
        deadline = time.monotonic() + 1.5
        while time.monotonic() < deadline:
            alive = [pid for pid in matched_pids if Path(f"/proc/{pid}").exists()]
            if not alive:
                break
            time.sleep(0.08)
        # Force-kill any stubborn display client still holding the RDP/SPICE session
        still_alive = [pid for pid in matched_pids if Path(f"/proc/{pid}").exists()]
        for pid in still_alive:
            try:
                os.kill(pid, 9)
            except OSError:
                pass
        if still_alive:
            time.sleep(0.15)
        # Give Windows Terminal Services enough time to cleanly mark the RDP session
        # Disconnected so the next FreeRDP view reattaches without SESSION_BUSY_OPTIONS.
        time.sleep(1.8 if rdp_pids else 0.3)

    return (len(spice_pids), len(rdp_pids))


def disconnect_vm_display_clients(
    vm: VMProfile,
    *,
    spice: bool = True,
    rdp: bool = False,
    rdp_full_only: bool = False,
    signal_stop: bool = True,
) -> int:
    spice_closed, rdp_closed = _disconnect_vm_display_clients_detailed(
        vm,
        spice=spice,
        rdp=rdp,
        rdp_full_only=rdp_full_only,
        signal_stop=signal_stop,
    )
    return spice_closed + rdp_closed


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
        or "auth-pkg-list" in lower_log
        or "avc444" in lower_log
        or "openh264" in lower_log
        or "rdpgfx" in lower_log
    )


def _launch_freerdp_full_desktop(vm: VMProfile, freerdp: str, fullscreen: bool = True) -> None:
    log_path = vm.vm_dir / "desktop_rdp.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    extra = [f"/t:Mockingbird — {vm.name}"]

    # Prefer NLA/CredSSP (force_tls=False) first whenever a password is set so Windows
    # authenticates before creating a logon session and silently reattaches the existing
    # user session without prompting "Another user is signed in".
    has_pw = bool((vm.rdp_password or "").strip())
    attempts = (
        [
            (False, True),
            (True, True),
            (False, False),
            (True, False),
        ]
        if has_pw
        else [
            (True, True),
            (False, True),
            (True, False),
            (False, False),
        ]
    )
    last_err = ""
    for idx, (force_tls, enhanced) in enumerate(attempts):
        cmd = (
            _base_freerdp_cmd(
                vm,
                freerdp,
                remote_app=False,
                force_tls=force_tls,
                enhanced=enhanced,
                fullscreen=(fullscreen and enhanced),
            )
            + extra
        )
        log_handle = open(log_path, "wb")
        try:
            log_handle.write((f"# Mockingbird FreeRDP Full Desktop: {_format_redacted_cmd(cmd)}\n").encode("utf-8"))
            log_handle.flush()
            proc = subprocess.Popen(
                cmd,
                stdin=subprocess.DEVNULL,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        # A live Full Desktop RDP window must stay running; exiting immediately (even with rc == 0)
        # means the session was dropped or rejected before displaying a window.
        rc = None
        for _ in range(13):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.2)

        if rc is None:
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
        if idx < len(attempts) - 1:
            time.sleep(0.3)
            continue
        raise VMError(last_err)
    if last_err:
        raise VMError(last_err)


def _launch_spice_viewer(vm: VMProfile, viewer: str, use_fullscreen: bool) -> bool:
    """Spawn SPICE viewer (remote-viewer / spicy) and confirm it stays alive.

    On KDE Plasma 6 Wayland, GTK3 remote-viewer with native Wayland + --full-screen
    frequently stays alive without mapping a visible window. Preferring XWayland
    (GDK_BACKEND=x11) in windowed mode over local TCP spice://127.0.0.1:<port>
    guarantees a visible, centered VM display window on first launch.
    """
    log_path = vm.vm_dir / "spice.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    ts = time.strftime("%Y-%m-%d %H:%M:%S")

    # Resolve SPICE URI: inspect the running QEMU process first so we always match
    # the exact live SPICE endpoint (TCP port or legacy Unix socket).
    live_uri = _detect_running_qemu_spice_uri(vm)
    spice_uri = ""
    deadline = time.monotonic() + 4.0
    while time.monotonic() < deadline and is_vm_running(vm):
        if live_uri.startswith("spice+unix://"):
            sock_p = Path(live_uri[len("spice+unix://"):])
            if sock_p.exists():
                spice_uri = live_uri
                break
        elif live_uri.startswith("spice://"):
            m = re.match(r"^spice://([^:]+):(\d+)$", live_uri)
            if m:
                try:
                    with socket.create_connection((m.group(1), int(m.group(2))), timeout=0.25):
                        spice_uri = live_uri
                        break
                except OSError:
                    pass
        if _is_spice_port_open(vm, timeout=0.25):
            spice_uri = f"spice://127.0.0.1:{vm.spice_port}"
            break
        if vm.spice_socket.exists():
            spice_uri = f"spice+unix://{vm.spice_socket}"
            break
        time.sleep(0.12)

    if not spice_uri:
        try:
            log_path.write_text(
                f"# Mockingbird SPICE ({ts}): could not reach SPICE endpoint "
                f"(live_uri={live_uri or 'none'}, port={vm.spice_port}, sock={vm.spice_socket.exists()}, running={is_vm_running(vm)})\n",
                encoding="utf-8",
            )
        except OSError:
            pass
        return False

    x11_env = _x11_gtk_env()
    # Collect available SPICE viewers (primary first, secondary as fallback)
    viewers: list[str] = [viewer]
    for alt_name in ("remote-viewer", "spicy"):
        alt_bin = shutil.which(alt_name)
        if alt_bin and alt_bin not in viewers:
            viewers.append(alt_bin)

    attempts: list[tuple[list[str], Optional[dict[str, str]]]] = []
    for vbin in viewers:
        vname = Path(vbin).name
        if vname == "remote-viewer":
            windowed = [vbin, "--title", f"Mockingbird — {vm.name}", spice_uri]
            if x11_env is not None:
                attempts.append((windowed, x11_env))
            attempts.append((windowed, None))
        elif vname == "spicy":
            cmd = [vbin, f"--uri={spice_uri}"]
            if x11_env is not None:
                attempts.append((cmd, x11_env))
            attempts.append((cmd, None))

    for args, env_override in attempts:
        log_handle = open(log_path, "wb")
        try:
            backend = (env_override or {}).get("GDK_BACKEND", "default")
            log_handle.write(
                (f"# Mockingbird SPICE viewer ({ts}, GDK_BACKEND={backend}): {' '.join(args)}\n").encode("utf-8")
            )
            log_handle.flush()
            proc = subprocess.Popen(
                args,
                stdin=subprocess.DEVNULL,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                env=env_override,
                start_new_session=True,
            )
        finally:
            log_handle.close()
        rc = None
        for _ in range(10):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.15)
        if rc is None:
            return True
    return False


def should_boot_into_rdp_desktop(vm: VMProfile) -> bool:
    """Return True when an already-installed Windows VM should boot directly into FreeRDP Full Desktop.

    Booting straight into FreeRDP Full Desktop avoids creating a separate SPICE Console session
    (which can belong to a different account or trigger Windows's 'Another user is signed in'
    approval dialog when later switching to Coherence Mode).
    """
    if vm.os_type != "windows" or not vm.coherence_enabled:
        return False
    if not find_freerdp_bin():
        return False
    if not ((vm.rdp_user or "").strip() and (vm.rdp_password or "").strip()):
        return False
    try:
        if not vm.disk_path.is_file() or vm.disk_path.stat().st_size < 100 * 1024 * 1024:
            return False
    except OSError:
        return False
    return True


def open_desktop_window(
    vm: VMProfile,
    fullscreen: Optional[bool] = None,
    force_spice: bool = False,
    _allow_autostart: bool = True,
) -> None:
    use_fullscreen = bool(getattr(vm, "fullscreen_desktop", True)) if fullscreen is None else bool(fullscreen)

    if not is_vm_running(vm):
        if _allow_autostart:
            start_vm(vm, headless=False)
            return
        raise VMError(f"VM '{vm.name}' is not running.")

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.35)

    viewer = find_spice_viewer_bin()
    freerdp = find_freerdp_bin()
    was_coherence_live = is_coherence_host_alive(vm)

    # For Windows VMs with RDP ready, prefer FreeRDP Full Desktop so Desktop View and
    # Coherence Mode share the EXACT SAME Windows RDP session (zero Lock Screen, zero
    # "Another user is signed in" popup, zero re-login loop when switching back and forth).
    # Automatically falls back to SPICE when force_spice=True (boot/BIOS/Recovery/Linux)
    # or if RDP is not configured / refuses connection.
    can_try_rdp = (
        not force_spice
        and vm.os_type == "windows"
        and bool(freerdp)
        and is_rdp_port_open(vm, timeout=1.0)
        and (
            was_coherence_live
            or (bool((vm.rdp_user or "").strip()) and bool((vm.rdp_password or "").strip()))
        )
    )
    if can_try_rdp and freerdp:
        if was_coherence_live:
            # Ensure Windows desktop shell (explorer.exe) is alive before disconnecting
            # Coherence RemoteApp so Full Desktop opens straight to the taskbar & apps.
            _send_coherence_command(vm, {"type": "desktop"}, wait_ack_sec=1.5)
        disconnect_vm_display_clients(vm, spice=True, rdp=True, signal_stop=False)
        try:
            _launch_freerdp_full_desktop(vm, freerdp, fullscreen=use_fullscreen)
            return
        except VMError:
            # Fall back smoothly to SPICE console if FreeRDP Full Desktop fails
            # (e.g., wrong/changed password, Windows Home, or NLA policy issue).
            if not viewer:
                raise

    # Direct SPICE VM monitor (used for Linux VMs, Windows boot/setup/recovery, force_spice,
    # or whenever Windows Remote Desktop isn't available yet).
    if viewer:
        if is_coherence_host_alive(vm):
            _send_coherence_command(vm, {"type": "desktop"}, wait_ack_sec=1.2)
        disconnect_vm_display_clients(vm, spice=True, rdp=True, signal_stop=False)
        if _launch_spice_viewer(vm, viewer, use_fullscreen):
            return

    if not viewer:
        raise VMError(
            f"Could not open desktop for '{vm.name}': no SPICE viewer (virt-viewer / remote-viewer) "
            "is installed and Windows Remote Desktop is not responding.\n\n"
            "Install virt-viewer in Host & Settings."
        )
    spice_tail = ""
    qemu_tail = ""
    try:
        spice_tail = (vm.vm_dir / "spice.log").read_text(encoding="utf-8", errors="ignore").strip()[-500:].strip()
    except Exception:
        pass
    try:
        qemu_tail = (vm.vm_dir / "qemu.log").read_text(encoding="utf-8", errors="ignore").strip()[-500:].strip()
    except Exception:
        pass
    parts = [f"Could not open desktop window for '{vm.name}' via SPICE ({viewer})."]
    if spice_tail:
        parts.append(f"SPICE log:\n{spice_tail}")
    if qemu_tail:
        parts.append(f"QEMU log:\n{qemu_tail}")
    raise VMError("\n\n".join(parts))


def send_acpi_shutdown(vm: VMProfile) -> bool:
    resp = _qmp_execute(vm, "system_powerdown", timeout=3.0)
    return bool(resp and "return" in resp)


def shutdown_vm(vm: VMProfile) -> bool:
    """Gracefully shut down a running VM and return True only if shutdown genuinely started.

    Windows 10/11 ignores virtual ACPI power buttons at the Lock Screen or while an RDP /
    Coherence session is active, so for Windows VMs with RDP reachable we trigger a real
    guest OS shutdown (`shutdown.exe /s /t 0 /f` + WMI fallback) AND verify either the VM
    exits or Windows RDP closes.
    """
    if not is_vm_running(vm):
        return True

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.35)

    # Step 1: If a Coherence Session Host is already connected, tell it to shut down Windows
    if vm.os_type == "windows" and is_coherence_host_alive(vm):
        if _send_coherence_command(vm, {"type": "shutdown"}, wait_ack_sec=2.5):
            send_acpi_shutdown(vm)
            for _ in range(12):
                if not is_vm_running(vm):
                    return True
                if not is_rdp_port_open(vm, timeout=0.45):
                    return True
                time.sleep(0.35)

    # Step 2: Send ACPI powerdown via QMP and give unlocked console guests 1.5s to react
    acpi_ok = send_acpi_shutdown(vm)
    for _ in range(5):
        if not is_vm_running(vm):
            return True
        time.sleep(0.3)

    # Step 3: For Windows VMs where RDP is still up, run shutdown.exe directly via RemoteApp
    if vm.os_type == "windows" and is_vm_running(vm) and is_rdp_port_open(vm, timeout=1.2):
        freerdp = find_freerdp_bin()
        if freerdp:
            try:
                disconnect_vm_display_clients(vm, spice=True, rdp=True)
                _spawn_freerdp_remoteapp(
                    vm,
                    freerdp,
                    program="C:\\Windows\\System32\\shutdown.exe",
                    args="/s /t 0 /f",
                    title="Shutting Down Windows",
                )
                for _ in range(12):
                    if not is_vm_running(vm):
                        return True
                    if not is_rdp_port_open(vm, timeout=0.45):
                        return True
                    time.sleep(0.4)
            except Exception:
                pass
            # Once RDP has disconnected, send ACPI powerdown one more time
            send_acpi_shutdown(vm)
            for _ in range(5):
                if not is_vm_running(vm):
                    return True
                if not is_rdp_port_open(vm, timeout=0.45):
                    return True
                time.sleep(0.35)
        # RDP is STILL open and VM is STILL running -> Windows ignored graceful shutdown
        return False

    if not is_vm_running(vm):
        return True
    if vm.os_type == "windows":
        # Windows is running with RDP down (e.g. Lock Screen/BIOS/stuck); give ACPI 2.5s then report honestly
        for _ in range(7):
            if not is_vm_running(vm):
                return True
            time.sleep(0.35)
        return False
    return acpi_ok


def force_stop_vm(vm: VMProfile) -> None:
    disconnect_vm_display_clients(vm, spice=True, rdp=True)
    pid = _read_pid(vm.pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass
        # Give QEMU up to 1.5s to flush qcow2 disk state cleanly before SIGKILL
        deadline = time.monotonic() + 1.5
        while time.monotonic() < deadline and Path(f"/proc/{pid}").exists():
            time.sleep(0.08)
        if Path(f"/proc/{pid}").exists():
            try:
                os.kill(pid, 9)
            except OSError:
                pass
            time.sleep(0.15)
    for stale in (vm.pid_file, vm.qmp_socket, vm.spice_socket):
        if stale.exists():
            try:
                stale.unlink()
            except OSError:
                pass
    _stop_swtpm(vm)


# ---------------------------------------------------------------------------
# Windows Coherence (FreeRDP RemoteApp) & Linux-to-Windows Path Translation
# ---------------------------------------------------------------------------

def linux_path_to_tsclient(path: Path) -> str:
    """Translate a Linux file path into a FreeRDP redirected drive path visible inside Windows."""
    resolved = path.expanduser().resolve()
    home = Path.home().resolve()
    try:
        rel = resolved.relative_to(home)
        win_rel = str(rel).replace("/", "\\")
        return f"\\\\tsclient\\LinuxHome\\{win_rel}"
    except ValueError:
        win_abs = str(resolved).lstrip("/").replace("/", "\\")
        return f"\\\\tsclient\\LinuxRoot\\{win_abs}"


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
        "/drive:LinuxRoot,/",
        "/wm-class:mockingbird-windows-app",
    ]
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
        if enhanced:
            cmd.append("/floatbar:sticky:off,default:visible,show:fullscreen")
        if fullscreen:
            cmd.append("/f")
            if custom_res is not None:
                cmd.extend([f"/w:{custom_res[0]}", f"/h:{custom_res[1]}"])
                if enhanced:
                    cmd.append("+smart-sizing")
            else:
                cmd.extend([f"/w:{mon_w}", f"/h:{mon_h}"])
                if enhanced:
                    cmd.append("/dynamic-resolution")
        else:
            if custom_res is not None:
                cmd.extend([f"/w:{custom_res[0]}", f"/h:{custom_res[1]}"])
            else:
                win_w = max(1280, min(mon_w, int(mon_w * 0.90)))
                win_h = max(760, min(mon_h, int(mon_h * 0.88)))
                win_w -= win_w % 2
                win_h -= win_h % 2
                cmd.extend([f"/w:{win_w}", f"/h:{win_h}"])
                if enhanced:
                    cmd.append("/dynamic-resolution")

    scales = _resolve_freerdp_scales(vm, mon_scale)
    if enhanced:
        cmd.extend(
            [
                "/gfx",
                "/network:lan",
                "+fonts",
                "+aero",
                "+window-drag",
                "+auto-reconnect",
                "/auto-reconnect-max-retries:3",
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

    # Do NOT pass `/d:.` — in FreeRDP 3 it triggers Kerberos realm retries against ATHENA.MIT.EDU.
    # For local Windows accounts on FreeRDP 3, disable Kerberos directly so CredSSP uses clean NTLM.
    if (
        enhanced
        and "\\" not in vm.rdp_user
        and "@" not in vm.rdp_user
        and "freerdp3" in Path(freerdp_bin).name.lower()
    ):
        cmd.append("/auth-pkg-list:!kerberos")
    if force_tls:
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
        if is_rdp_port_open(vm, timeout=0.9):
            # Give Windows Terminal Services & Winlogon 2.5s once port opens on a cold boot
            if attempt > 1:
                time.sleep(2.5)
            return True
        attempt += 1
        if progress_cb:
            elapsed = int(timeout_sec - max(0.0, deadline - time.monotonic()))
            progress_cb(f"Waiting for Windows Coherence session in '{vm.name}'… ({elapsed}s)")
        time.sleep(1.2)
    return False


class CoherenceSessionBumpError(VMError):
    """Raised when Windows Winlogon returns LOGON_MSG_BUMP_OPTIONS (active session contention)."""


def _format_bump_error(vm: VMProfile) -> str:
    return (
        "Windows refused to switch to Coherence because an active Console session is currently signed in "
        "and requires interactive approval.\n\n"
        "How to clear this once and for all:\n"
        f"1. Reboot '{vm.name}' (or open SPICE Console and click Start → Account → Sign out) — "
        "Mockingbird will then boot Windows straight into seamless RDP Desktop so Desktop ↔ Coherence switches "
        "never trigger an approval dialog.\n"
        f"2. If it persists after reboot, open VM Settings and verify Windows User ('{vm.rdp_user}') matches "
        "the exact output of 'whoami' inside Windows (for Microsoft Accounts, use your full email address)."
    )


def _preempt_console_session_via_rdp(vm: VMProfile, freerdp: str) -> str:
    """Convert an active same-user Windows SPICE Console session into a Disconnected RDP session.

    On Windows 11 Pro, connecting RemoteApp (/app:) directly while a local SPICE Console session is
    Active triggers LOGON_MSG_BUMP_OPTIONS ('Another user is signed in' + waiting for approval loop).
    A brief non-/app: Full-Desktop RDP connection with matching credentials silently takes over the
    same-user Console session (locking Console without prompting), after which disconnecting leaves
    the session cleanly Disconnected so Coherence (/app:) reattaches with zero prompts.

    Returns:
      - 'ok': Console session was taken over and cleanly disconnected.
      - 'bump': Windows still reported LOGON_MSG_BUMP_OPTIONS (likely a different account on Console).
      - 'failed': Could not complete handoff.
    """
    if not ((vm.rdp_user or "").strip() and (vm.rdp_password or "").strip()):
        return "failed"

    log_path = vm.vm_dir / "preempt_rdp.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    use_no_krb = (
        "\\" not in vm.rdp_user
        and "@" not in vm.rdp_user
        and "freerdp3" in Path(freerdp).name.lower()
    )
    flag_variants = [True, False] if use_no_krb else [False]

    for no_krb in flag_variants:
        cmd = [
            freerdp,
            f"/v:127.0.0.1:{vm.rdp_port}",
            f"/u:{vm.rdp_user}",
            "/cert:ignore",
            "/w:640",
            "/h:480",
            f"/t:Mockingbird — Switching {vm.name} to Coherence",
        ]
        if no_krb:
            cmd.append("/auth-pkg-list:!kerberos")
        cmd.append(f"/p:{vm.rdp_password}")

        log_handle = open(log_path, "wb")
        try:
            log_handle.write((f"# Mockingbird Console->RDP Handoff: {_format_redacted_cmd(cmd)}\n").encode("utf-8"))
            log_handle.flush()
            proc = subprocess.Popen(
                cmd,
                stdin=subprocess.DEVNULL,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        deadline = time.monotonic() + 12.0
        retry_flags = False
        try:
            while time.monotonic() < deadline:
                time.sleep(0.18)
                try:
                    lower = log_path.read_text(encoding="utf-8", errors="ignore").lower()
                except OSError:
                    lower = ""
                if "logon_msg_bump_options" in lower:
                    _terminate_pid_gracefully(proc.pid, timeout=1.0)
                    return "bump"
                if "logon info v2" in lower or ("errorinfo: false" in lower and "logonid:" in lower):
                    # Console session is now attached to RDP -> pause briefly, then cleanly disconnect it.
                    time.sleep(0.6)
                    _terminate_pid_gracefully(proc.pid, timeout=1.5)
                    time.sleep(1.8)
                    return "ok"
                if proc.poll() is not None:
                    if no_krb and _is_freerdp_flag_retry(lower):
                        retry_flags = True
                        break
                    return "failed"
        finally:
            if proc.poll() is None:
                _terminate_pid_gracefully(proc.pid, timeout=1.0)
        if not retry_flags:
            return "failed"
    return "failed"


def _format_freerdp_error(log_text: str, exit_code: int) -> str:
    lower = log_text.lower()
    if "logon_msg_bump_options" in lower:
        return (
            "Windows reported an active Console session that requires approval (LOGON_MSG_BUMP_OPTIONS).\n\n"
            "Reboot the Windows VM once (or Sign Out of the SPICE Console) so Mockingbird boots straight into "
            "seamless RDP Desktop, and confirm VM Settings → Windows User matches 'whoami' inside Windows."
        )
    if (
        "nla_client_setup_identity" in lower
        or "errconnect_connect_cancelled" in lower
        or "nla begin failed" in lower
    ):
        return (
            "Windows Remote Desktop / Coherence requires your Windows Username and Account Password.\n\n"
            "1. In Mockingbird → Control Center, click 'Settings' on your Windows VM.\n"
            "2. Enter your exact Windows Username (not the default 'Windows' — check with 'whoami' inside Windows) "
            "and your Windows Account Password (not PIN).\n"
            "3. Click Save, then try again."
        )
    if "logon_failure" in lower or "authentication_failed" in lower or "status_logon_failure" in lower or "errconnect_logon_failure" in lower:
        return (
            "Windows rejected the Coherence sign-in credentials.\n\n"
            "Open VM Settings in Mockingbird and verify your exact Windows Username "
            "(run 'whoami' inside Windows) and Windows Account Password (not PIN), "
            "or run Enable-Mockingbird-Coherence.bat from the Mockingbird USB drive inside Windows."
        )
    if "password_must_change" in lower or "account_restriction" in lower:
        return (
            "Windows requires a password set on your account for Remote Desktop / Coherence.\n"
            "Set a Windows password in Settings → Accounts → Sign-in options → Password, then save it in VM Settings."
        )
    if "errconnect_connect_failed" in lower or "connection refused" in lower or "errconnect_tls_connect_failed" in lower:
        return (
            "Could not connect to Windows Remote Desktop (port 3389).\n\n"
            "Inside your Windows 11 VM, turn ON Settings → System → Remote Desktop, "
            "or run \\\\tsclient\\LinuxHome\\Enable-Mockingbird-Coherence.bat as Administrator."
        )
    if (
        exit_code == 0
        or "remoteapp" in lower
        or "tsappallowlist" in lower
        or "rail" in lower
        or "errinfo_rpc_initiated_disconnect" in lower
        or "errinfo_access_denied" in lower
    ):
        return (
            "Windows closed the Coherence RemoteApp session immediately.\n\n"
            "On a fresh Windows 11 VM, enable Remote Desktop & RemoteApp once:\n"
            "1. Open Windows Settings → System → Remote Desktop and turn Remote Desktop ON.\n"
            "2. Run \\\\tsclient\\LinuxHome\\Enable-Mockingbird-Coherence.bat (or Enable-Mockingbird-Coherence.reg) inside Windows.\n"
            "3. Confirm your exact Windows Username & Account Password (not PIN) in Mockingbird VM Settings.\n"
            "4. Note: Windows 11 Pro / Enterprise is required for Remote Desktop & Coherence (Windows 11 Home omits RDP Server)."
        )
    tail = "\n".join(ln for ln in log_text.strip().splitlines()[-8:] if ln.strip())
    return f"FreeRDP exited (code {exit_code}).\n\n{tail}" if tail else f"FreeRDP exited immediately (code {exit_code})."


def _spawn_freerdp_remoteapp(
    vm: VMProfile,
    freerdp: str,
    program: str,
    args: str = "",
    title: str = "",
    require_alive: bool = False,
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
    vm.vm_dir.mkdir(parents=True, exist_ok=True)

    # Prefer NLA/CredSSP (force_tls=False) first whenever a password is set so Windows
    # authenticates before logon UI and silently reattaches the existing user session
    # without triggering "Another user is signed in".
    has_pw = bool((vm.rdp_password or "").strip())
    attempts = (
        [
            (False, True),
            (True, True),
            (False, False),
            (True, False),
        ]
        if has_pw
        else [
            (True, True),
            (False, True),
            (True, False),
            (False, False),
        ]
    )
    last_err = ""
    for idx, (force_tls, enhanced) in enumerate(attempts):
        cmd = _base_freerdp_cmd(vm, freerdp, remote_app=True, force_tls=force_tls, enhanced=enhanced) + [app_spec]
        log_handle = open(log_path, "wb")
        try:
            log_handle.write((f"# Mockingbird FreeRDP Coherence: {_format_redacted_cmd(cmd)}\n").encode("utf-8"))
            log_handle.flush()
            proc = subprocess.Popen(
                cmd,
                stdin=subprocess.DEVNULL,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        rc = None
        for step in range(18):
            rc = proc.poll()
            if rc is not None:
                break
            if step >= 2:
                try:
                    live_log = log_path.read_text(encoding="utf-8", errors="ignore").lower()
                except OSError:
                    live_log = ""
                if "logon_msg_bump_options" in live_log:
                    _terminate_pid_gracefully(proc.pid, timeout=1.0)
                    raise CoherenceSessionBumpError(_format_bump_error(vm))
            time.sleep(0.2)

        if rc is None or (not require_alive and rc == 0):
            return proc.pid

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
        if idx < len(attempts) - 1:
            time.sleep(0.25)
            continue
        raise VMError(last_err)
    raise VMError(last_err or "Could not start FreeRDP Coherence session.")


def _signal_coherence_host_stop(vm: VMProfile, write_stop_file: bool = True) -> None:
    ipc = vm.coherence_ipc_dir
    try:
        if ipc.is_dir():
            if write_stop_file:
                (ipc / "stop").write_text("stop\n", encoding="utf-8")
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


def is_coherence_host_alive(vm: VMProfile) -> bool:
    """Return True when the persistent multi-app Coherence Session Host is connected and ready."""
    if not _is_coherence_host_proc_alive(vm):
        return False
    ipc = vm.coherence_ipc_dir
    ready_file = ipc / "ready"
    sid_file = ipc / "session.id"
    if not (ready_file.is_file() and sid_file.is_file()):
        return False
    try:
        return ready_file.read_text(encoding="utf-8-sig", errors="ignore").strip() == sid_file.read_text(
            encoding="utf-8-sig", errors="ignore"
        ).strip()
    except OSError:
        return False


def _send_coherence_command(vm: VMProfile, payload: dict, wait_ack_sec: float = 2.5) -> bool:
    """Drop an atomic JSON command into the live Coherence Session Host inbox and wait for pickup."""
    inbox = vm.coherence_ipc_dir / "inbox"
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


def _build_coherence_host_js(session_id: str) -> str:
    """Build the persistent Windows Coherence Session Bridge in pure JScript (saved to h.js).

    Executed by C:\\Windows\\System32\\wscript.exe (pure IMAGE_SUBSYSTEM_WINDOWS_GUI):
      - NEVER launches powershell.exe, conhost.exe, or Windows Terminal (wt.exe).
      - Creates ZERO console or top-level windows, so FreeRDP RAIL immediately displays
        and focuses the launched Windows app without any window blocking it.
      - Uses native Windows COM APIs (Shell.Application, WScript.Shell, WScript.Network,
        Scripting.FileSystemObject, ADODB.Stream) built into Windows 10 & Windows 11.
    """
    sid_js = session_id.replace("\\", "\\\\").replace('"', '\\"')
    return "\r\n".join(
        [
            'var SID = "' + sid_js + '";',
            'var IPC = "\\\\\\\\tsclient\\\\MockingbirdIPC";',
            'var INBOX = IPC + "\\\\inbox";',
            'var READY = IPC + "\\\\ready";',
            'var STOP_FILE = IPC + "\\\\stop";',
            "",
            'var fso = WScript.CreateObject("Scripting.FileSystemObject");',
            'var ws = WScript.CreateObject("WScript.Shell");',
            'var sa = WScript.CreateObject("Shell.Application");',
            'var wn = WScript.CreateObject("WScript.Network");',
            "",
            "function ensureDir(dirPath) {",
            "  if (!dirPath || fso.FolderExists(dirPath)) return;",
            "  var parent = fso.GetParentFolderName(dirPath);",
            "  if (parent && parent !== dirPath && !fso.FolderExists(parent)) ensureDir(parent);",
            "  try { fso.CreateFolder(dirPath); } catch (e) {}",
            "}",
            "",
            "function readUtf8(filePath) {",
            "  try {",
            '    var st = WScript.CreateObject("ADODB.Stream");',
            "    st.Type = 2;",
            '    st.Charset = "utf-8";',
            "    st.Open();",
            "    st.LoadFromFile(filePath);",
            "    var txt = st.ReadText(-1);",
            "    st.Close();",
            '    if (txt && txt.charCodeAt(0) === 0xFEFF) txt = txt.slice(1);',
            "    return txt;",
            "  } catch (e) {",
            "    try {",
            "      var tf = fso.OpenTextFile(filePath, 1, false);",
            "      var data = tf.AtEndOfStream ? '' : tf.ReadAll();",
            "      tf.Close();",
            "      return data;",
            "    } catch (e2) { return ''; }",
            "  }",
            "}",
            "",
            "function writeUtf8(filePath, text) {",
            "  try {",
            '    var st = WScript.CreateObject("ADODB.Stream");',
            "    st.Type = 2;",
            '    st.Charset = "utf-8";',
            "    st.Open();",
            "    st.WriteText(text);",
            "    st.Position = 0;",
            "    st.Type = 1;",
            "    if (st.Size >= 3) {",
            "      st.Position = 3;",
            '      var bin = WScript.CreateObject("ADODB.Stream");',
            "      bin.Type = 1;",
            "      bin.Open();",
            "      st.CopyTo(bin);",
            "      bin.SaveToFile(filePath, 2);",
            "      bin.Close();",
            "    } else {",
            "      st.SaveToFile(filePath, 2);",
            "    }",
            "    st.Close();",
            "    return;",
            "  } catch (e) {}",
            "  try {",
            "    var tf = fso.CreateTextFile(filePath, true, false);",
            "    tf.Write(text);",
            "    tf.Close();",
            "  } catch (e2) {}",
            "}",
            "",
            "function jsonStr(v) {",
            "  var s = String(v == null ? '' : v);",
            '  var out = \'"\';',
            "  for (var i = 0; i < s.length; i++) {",
            "    var ch = s.charAt(i);",
            "    var code = s.charCodeAt(i);",
            '    if (ch === \'\\\\\') out += \'\\\\\\\\\';',
            '    else if (ch === \'"\') out += \'\\\\"\';',
            '    else if (ch === \'\\r\') out += \'\\\\r\';',
            '    else if (ch === \'\\n\') out += \'\\\\n\';',
            '    else if (ch === \'\\t\') out += \'\\\\t\';',
            "    else if (code < 32) { var hx = code.toString(16); while (hx.length < 4) hx = '0' + hx; out += '\\\\u' + hx; }",
            "    else out += ch;",
            "  }",
            '  return out + \'"\';',
            "}",
            "",
            "function unblockFile(filePath) {",
            '  try { if (fso.FileExists(filePath + ":Zone.Identifier")) fso.DeleteFile(filePath + ":Zone.Identifier", true); } catch (e) {}',
            "}",
            "",
            "function syncStartApps(outFile) {",
            "  if (!outFile) return;",
            "  var roots = [",
            '    ws.ExpandEnvironmentStrings("%ProgramData%") + "\\\\Microsoft\\\\Windows\\\\Start Menu\\\\Programs",',
            '    ws.ExpandEnvironmentStrings("%APPDATA%") + "\\\\Microsoft\\\\Windows\\\\Start Menu\\\\Programs",',
            '    ws.ExpandEnvironmentStrings("%USERPROFILE%") + "\\\\Desktop"',
            "  ];",
            "  var skipRe = /(uninstall|remove |readme|release notes|help$|manual|documentation|license|website|visit |repair|modify|updater|changelog)/i;",
            "  var seen = {};",
            "  var items = [];",
            "  function walk(dirPath, rootLen) {",
            "    var folder;",
            "    try { folder = fso.GetFolder(dirPath); } catch (e) { return; }",
            "    try {",
            "      var fe = new Enumerator(folder.Files);",
            "      for (; !fe.atEnd(); fe.moveNext()) {",
            "        var fl = fe.item();",
            "        var fname = String(fl.Name || '');",
            "        if (fname.length < 5 || fname.slice(-4).toLowerCase() !== '.lnk') continue;",
            "        var nm = fname.slice(0, -4).replace(/^\\s+|\\s+$/g, '');",
            "        if (!nm || skipRe.test(nm)) continue;",
            "        var key = nm.toLowerCase();",
            "        if (seen[key]) continue;",
            "        try {",
            "          var sc = ws.CreateShortcut(fl.Path);",
            "          var cat = 'Apps';",
            "          if (dirPath.length > rootLen) {",
            "            var rel = dirPath.slice(rootLen).replace(/^\\\\+/, '');",
            "            if (rel) cat = rel.split('\\\\')[0];",
            "          }",
            "          seen[key] = true;",
            "          items.push({",
            "            name: nm,",
            "            target: String(sc.TargetPath || ''),",
            "            args: String(sc.Arguments || ''),",
            "            workdir: String(sc.WorkingDirectory || ''),",
            "            lnk: String(fl.Path || ''),",
            "            category: cat",
            "          });",
            "        } catch (eSc) {}",
            "      }",
            "    } catch (eFiles) {}",
            "    try {",
            "      var se = new Enumerator(folder.SubFolders);",
            "      for (; !se.atEnd(); se.moveNext()) {",
            "        walk(se.item().Path, rootLen);",
            "      }",
            "    } catch (eSubs) {}",
            "  }",
            "  for (var r = 0; r < roots.length; r++) {",
            "    if (fso.FolderExists(roots[r])) walk(roots[r], roots[r].length);",
            "  }",
            "  items.sort(function (a, b) {",
            "    var an = a.name.toLowerCase(), bn = b.name.toLowerCase();",
            "    return an < bn ? -1 : (an > bn ? 1 : 0);",
            "  });",
            "  var parts = [];",
            "  for (var k = 0; k < items.length; k++) {",
            "    var it = items[k];",
            '    parts.push(\'{"name":\' + jsonStr(it.name) + \',"target":\' + jsonStr(it.target) + \',"args":\' + jsonStr(it.args) + \',"workdir":\' + jsonStr(it.workdir) + \',"lnk":\' + jsonStr(it.lnk) + \',"category":\' + jsonStr(it.category) + \'}\');',
            "  }",
            '  writeUtf8(outFile, "[" + parts.join(",") + "]");',
            "}",
            "",
            "function handleCmd(c) {",
            "  if (!c || !c.type) return;",
            "  var t = String(c.type);",
            "  try {",
            '    if (t === "launch") {',
            "      if (c.lnk) {",
            '        sa.ShellExecute(String(c.lnk), "", "", "open", 1);',
            "      } else if (c.program) {",
            '        sa.ShellExecute(String(c.program), String(c.args || ""), String(c.workdir || ""), "open", 1);',
            "      }",
            '    } else if (t === "launch_file") {',
            "      var src = String(c.win_path || '');",
            "      for (var w = 0; w < 30 && !fso.FileExists(src); w++) WScript.Sleep(200);",
            "      if (!fso.FileExists(src)) return;",
            "      var fp = src;",
            "      if (c.stage_locally) {",
            '        var stamp = String(new Date().getTime()) + "_" + String(Math.floor(Math.random() * 100000));',
            '        var stageDir = ws.ExpandEnvironmentStrings("%TEMP%") + "\\\\Mockingbird\\\\" + stamp;',
            "        ensureDir(stageDir);",
            '        var dst = stageDir + "\\\\" + String(c.name || "app.exe");',
            "        fso.CopyFile(src, dst, true);",
            "        unblockFile(dst);",
            "        fp = dst;",
            "      }",
            "      var ext = String(c.ext || '').toLowerCase();",
            '      if (ext === ".msi") {',
            '        sa.ShellExecute("msiexec.exe", \'/i "\' + fp + \'"\', "", "open", 1);',
            '      } else if (ext === ".bat" || ext === ".cmd") {',
            '        sa.ShellExecute("cmd.exe", \'/k "\' + fp + \'"\', "", "open", 1);',
            "      } else {",
            '        sa.ShellExecute(fp, "", "", "open", 1);',
            "      }",
            '    } else if (t === "install_gpu_pack") {',
            "      var sp = String(c.script_path || '');",
            "      if (sp && fso.FileExists(sp)) {",
            '        var localScript = ws.ExpandEnvironmentStrings("%TEMP%") + "\\\\Enable-Mockingbird-GPU-Acceleration.ps1";',
            "        fso.CopyFile(sp, localScript, true);",
            "        unblockFile(localScript);",
            '        sa.ShellExecute("powershell.exe", \'-NoProfile -ExecutionPolicy Bypass -File "\' + localScript + \'"\', "", "runas", 1);',
            "      }",
            '    } else if (t === "sync_apps") {',
            "      syncStartApps(String(c.out_path || ''));",
            '    } else if (t === "desktop") {',
            "      var hasExp = false;",
            "      try {",
            '        var wmiE = GetObject("winmgmts:\\\\\\\\.\\\\root\\\\cimv2");',
            '        var exps = wmiE.ExecQuery("SELECT ProcessId FROM Win32_Process WHERE Name=\'explorer.exe\'");',
            "        var ee = new Enumerator(exps);",
            "        if (!ee.atEnd()) hasExp = true;",
            "      } catch (eChk) {}",
            "      if (!hasExp) {",
            '        try { ws.Run("C:\\\\Windows\\\\explorer.exe", 1, false); } catch (eExp) {}',
            "        WScript.Sleep(500);",
            "      }",
            '    } else if (t === "shutdown") {',
            '      var rc = -1;',
            '      try { rc = ws.Run("C:\\\\Windows\\\\System32\\\\shutdown.exe /s /t 0 /f", 0, true); } catch (eSd) {}',
            '      if (rc !== 0) {',
            '        try {',
            '          var wmi = GetObject("winmgmts:{impersonationLevel=impersonate,(Shutdown)}!\\\\\\\\.\\\\root\\\\cimv2");',
            '          var osEnum = new Enumerator(wmi.ExecQuery("SELECT * FROM Win32_OperatingSystem"));',
            '          for (; !osEnum.atEnd(); osEnum.moveNext()) { osEnum.item().Win32Shutdown(5); }',
            '        } catch (eWmi) {}',
            '      }',
            "      WScript.Sleep(1500);",
            "      WScript.Quit(0);",
            "    }",
            "  } catch (eCmd) {}",
            "}",
            "",
            "function drainInbox() {",
            "  var folder;",
            "  try { folder = fso.GetFolder(INBOX); } catch (e) { return; }",
            "  var list = [];",
            "  try {",
            "    var fe = new Enumerator(folder.Files);",
            "    for (; !fe.atEnd(); fe.moveNext()) {",
            "      var fl = fe.item();",
            "      var nm = String(fl.Name || '');",
            "      if (nm.length > 5 && nm.slice(-5).toLowerCase() === '.json') list.push(fl.Path);",
            "    }",
            "  } catch (e2) { return; }",
            "  list.sort();",
            "  for (var i = 0; i < list.length; i++) {",
            "    var p = list[i];",
            "    try {",
            "      var raw = readUtf8(p);",
            "      try { fso.DeleteFile(p, true); } catch (eDel) {}",
            "      if (raw) {",
            '        var obj = eval("(" + raw + ")");',
            "        handleCmd(obj);",
            "      }",
            "    } catch (eParse) {",
            "      try { fso.DeleteFile(p, true); } catch (eDel2) {}",
            "    }",
            "  }",
            "}",
            "",
            "for (var waitI = 0; waitI < 60 && !fso.FolderExists(IPC); waitI++) WScript.Sleep(250);",
            "if (!fso.FolderExists(IPC)) WScript.Quit(2);",
            "ensureDir(INBOX);",
            "writeUtf8(READY, SID);",
            "",
            "// Launch any pre-queued initial app immediately before mapping shared drives",
            "drainInbox();",
            "",
            'try { if (!fso.DriveExists("Z") && fso.FolderExists("\\\\\\\\tsclient\\\\LinuxHome")) wn.MapNetworkDrive("Z:", "\\\\\\\\tsclient\\\\LinuxHome", false); } catch (eZ) {}',
            'try { if (!fso.DriveExists("U") && fso.FolderExists("\\\\\\\\tsclient\\\\USBDrives")) wn.MapNetworkDrive("U:", "\\\\\\\\tsclient\\\\USBDrives", false); } catch (eU) {}',
            "",
            "var missing = 0;",
            "while (true) {",
            "  if (!fso.FolderExists(IPC)) {",
            "    missing++;",
            "    if (missing >= 20) break;",
            "    WScript.Sleep(150);",
            "    continue;",
            "  }",
            "  missing = 0;",
            "  if (fso.FileExists(STOP_FILE)) {",
            "    try { fso.DeleteFile(STOP_FILE, true); } catch (eStop) {}",
            "    break;",
            "  }",
            "  drainInbox();",
            "  WScript.Sleep(150);",
            "}",
            "",
        ]
    )


def _dispatch_via_coherence_bridge(vm: VMProfile, payload: dict, title: str = "Mockingbird Coherence") -> None:
    """Deliver a command into the VM's persistent multi-app Coherence Session Host (spawning one if needed)."""
    freerdp = find_freerdp_bin()
    if not freerdp:
        raise VMError("FreeRDP (xfreerdp3 / xfreerdp) is required for Windows Coherence Mode. Install it in Host & Settings.")

    if is_vm_paused(vm):
        resume_vm(vm)
        time.sleep(0.35)

    with _COHERENCE_LOCK:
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

        # 3. Cleanly disconnect any stale Full-Desktop or dead Coherence client and start fresh Session Host
        spice_closed, _rdp_closed = _disconnect_vm_display_clients_detailed(
            vm, spice=True, rdp=True, signal_stop=False
        )

        # If the user was just in SPICE Console, proactively convert that active Console session
        # into a Disconnected RDP session so Windows never emits LOGON_MSG_BUMP_OPTIONS.
        did_preempt = False
        if spice_closed > 0 and (vm.rdp_password or "").strip():
            did_preempt = True
            preempt_res = _preempt_console_session_via_rdp(vm, freerdp)
            if preempt_res == "bump":
                raise CoherenceSessionBumpError(_format_bump_error(vm))

        ipc = vm.coherence_ipc_dir
        inbox = ipc / "inbox"
        inbox.mkdir(parents=True, exist_ok=True)
        for stale in ("stop", "ready", "host.pid", "session.id", "h.ps1", "host.ps1"):
            try:
                (ipc / stale).unlink(missing_ok=True)
            except OSError:
                pass
        for leftover in inbox.glob("*"):
            try:
                leftover.unlink(missing_ok=True)
            except OSError:
                pass

        # Pre-queue the initial command in inbox/ BEFORE FreeRDP connects so Windows launches it immediately on ready!
        init_cmd = inbox / f"0000_{uuid.uuid4().hex[:8]}.json"
        init_cmd.write_text(json.dumps(payload, ensure_ascii=True), encoding="utf-8")

        sid = uuid.uuid4().hex
        (ipc / "session.id").write_text(sid, encoding="utf-8")
        (ipc / "h.js").write_text(_build_coherence_host_js(sid), encoding="utf-8")

        # Launch via Windows Script Host GUI binary (wscript.exe):
        # ZERO PowerShell, ZERO conhost.exe, ZERO Windows Terminal, ZERO hidden-window races!
        # Retry once if \\tsclient drive redirection took an extra moment on cold first logon,
        # or if an unseen active SPICE Console session triggered LOGON_MSG_BUMP_OPTIONS.
        log_path = vm.vm_dir / "coherence.log"
        last_bridge_err: Optional[Exception] = None
        for attempt in range(3):
            try:
                pid = _spawn_freerdp_remoteapp(
                    vm,
                    freerdp,
                    program="C:\\Windows\\System32\\wscript.exe",
                    args="//B //Nologo //E:JScript \\\\tsclient\\MockingbirdIPC\\h.js",
                    title=title or "Mockingbird Coherence",
                    require_alive=True,
                )
            except CoherenceSessionBumpError as bump_exc:
                if not did_preempt and (vm.rdp_password or "").strip():
                    did_preempt = True
                    preempt_res = _preempt_console_session_via_rdp(vm, freerdp)
                    if preempt_res == "ok":
                        if not init_cmd.exists():
                            init_cmd.write_text(json.dumps(payload, ensure_ascii=True), encoding="utf-8")
                        continue
                raise bump_exc
            except Exception as exc:
                last_bridge_err = exc
                if attempt == 0:
                    time.sleep(0.8)
                    continue
                break

            (ipc / "host.pid").write_text(str(pid), encoding="utf-8")

            # Confirm the silent JScript bridge connected and wrote `ready` (and watch for BUMP_OPTIONS)
            bounced = False
            ready_deadline = time.monotonic() + 5.0
            while time.monotonic() < ready_deadline:
                if is_coherence_host_alive(vm):
                    return
                if not _is_coherence_host_proc_alive(vm):
                    break
                try:
                    live_log = log_path.read_text(encoding="utf-8", errors="ignore").lower()
                except OSError:
                    live_log = ""
                if "logon_msg_bump_options" in live_log:
                    _terminate_pid_gracefully(pid, timeout=1.0)
                    _signal_coherence_host_stop(vm, write_stop_file=False)
                    bounced = True
                    break
                time.sleep(0.15)

            if bounced:
                if not did_preempt and (vm.rdp_password or "").strip():
                    did_preempt = True
                    preempt_res = _preempt_console_session_via_rdp(vm, freerdp)
                    if preempt_res == "ok":
                        if not init_cmd.exists():
                            init_cmd.write_text(json.dumps(payload, ensure_ascii=True), encoding="utf-8")
                        continue
                raise CoherenceSessionBumpError(_format_bump_error(vm))

            if _is_coherence_host_proc_alive(vm):
                return
            if attempt == 0:
                if not init_cmd.exists():
                    init_cmd.write_text(json.dumps(payload, ensure_ascii=True), encoding="utf-8")
                time.sleep(0.9)
            else:
                break

        # Automatic direct RemoteApp fallback (no wscript.exe / \\tsclient dependency) for program launches
        if payload.get("type") == "launch" and payload.get("program"):
            disconnect_vm_display_clients(vm, spice=True, rdp=True, signal_stop=False)
            _spawn_freerdp_remoteapp(
                vm,
                freerdp,
                program=str(payload["program"]),
                args=str(payload.get("args") or ""),
                title=title or Path(str(payload["program"])).name,
                require_alive=True,
            )
            return

        if last_bridge_err is not None:
            raise last_bridge_err
        raise VMError(
            "Windows Coherence session did not stay open.\n\n"
            "Open the Windows Desktop, open This PC → Mockingbird USB drive, and double-click "
            "Enable-Mockingbird-Coherence.bat, then verify your Windows Username & Password in VM Settings."
        )


def launch_windows_program_coherence(vm: VMProfile, program: str, args: str = "", title: str = "") -> None:
    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "launch",
            "program": program,
            "args": args,
            "workdir": "",
            "lnk": "",
        },
        title=title or Path(program).name,
    )


def launch_windows_file_in_coherence(vm: VMProfile, local_file: Path) -> None:
    """Launch any Windows .exe, .msi, .bat, .cmd, .lnk, or document seamlessly via Coherence."""
    win_path = linux_path_to_tsclient(local_file)
    ext = local_file.suffix.lower()

    # Check if this is a standalone installer (.msi, or an .exe with no sibling .dll files
    # in the same Linux directory, e.g. ~/Downloads/MusicBeeSetup.exe). Staging standalone
    # installers into Windows %TEMP%\Mockingbird avoids UAC / msiexec failures on \\tsclient UNC shares.
    stage_locally = ext == ".msi"
    if ext == ".exe":
        try:
            has_sibling_dll = any(
                sibling.suffix.lower() == ".dll"
                for sibling in local_file.parent.iterdir()
                if sibling.is_file()
            )
            stage_locally = not has_sibling_dll
        except Exception:
            stage_locally = True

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
    """Generate 1-click Windows .reg + GPU Acceleration PowerShell setup files in Linux Home."""
    target_dir = dest_dir or Path.home()
    out_file = target_dir / "Enable-Mockingbird-Coherence.reg"
    content = (
        "Windows Registry Editor Version 5.00\r\n"
        "\r\n"
        "; Mockingbird Coherence Mode — Enables seamless RemoteApp windows & WDDM GPU graphics on Goshawk OS\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList]\r\n"
        '"fDisabledAllowList"=dword:00000001\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server]\r\n"
        '"fDenyTSConnections"=dword:00000000\r\n'
        '"fSingleSessionPerUser"=dword:00000001\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp]\r\n"
        '"UserAuthentication"=dword:00000000\r\n'
        '"fEnableWddmDriver"=dword:00000001\r\n'
        '"ColorDepth"=dword:00000005\r\n'
        "\r\n"
        "; Allow UAC installer prompts to render visibly inside RemoteApp windows, share redirected drives,\r\n"
        "; and disable Windows 11 background auto-sign-on (ARSO) so no stale Console session fights RDP\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System]\r\n"
        '"PromptOnSecureDesktop"=dword:00000000\r\n'
        '"EnableLinkedConnections"=dword:00000001\r\n'
        '"DisableAutomaticRestartSignOn"=dword:00000001\r\n'
        "\r\n"
        "; Enable WDDM 60 FPS RDP Graphics Pipeline, Hardware GPU Enumeration & seamless single-session handoff\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services]\r\n"
        '"fSingleSessionPerUser"=dword:00000001\r\n'
        '"fResetBroken"=dword:00000000\r\n'
        '"MaxDisconnectionTime"=dword:00000000\r\n'
        '"MaxIdleTime"=dword:00000000\r\n'
        '"fEnableWddmDriver"=dword:00000001\r\n'
        '"UseHardwareGraphicsAdapters"=dword:00000001\r\n'
        '"AVC444ModePreferred"=dword:00000001\r\n'
        '"AVCHardwareEncodePreferred"=dword:00000001\r\n'
        '"bEnumerateHWBeforeSW"=dword:00000001\r\n'
        '"GraphicsProfile"=dword:00000002\r\n'
        '"fEnableVirtualizedGraphics"=dword:00000001\r\n'
        '"ColorDepth"=dword:00000005\r\n'
    )
    out_file.write_text(content, encoding="utf-8")
    return out_file


def write_coherence_setup_bat(dest_dir: Optional[Path] = None) -> Path:
    """Generate a 1-click auto-elevating Windows .bat installer for Coherence Mode, Firewall & TermService."""
    target_dir = dest_dir or Path.home()
    out_file = target_dir / "Enable-Mockingbird-Coherence.bat"
    bat_content = "\r\n".join(
        [
            "@echo off",
            "title Mockingbird Windows Coherence Setup",
            "net session >nul 2>&1",
            "if %errorlevel% neq 0 (",
            "  echo Requesting Administrator privileges...",
            '  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"',
            "  exit /b",
            ")",
            "echo =====================================================",
            "echo   Mockingbird Coherence & GPU Acceleration Setup",
            "echo =====================================================",
            "echo.",
            'if exist "%~dp0Enable-Mockingbird-Coherence.reg" (',
            '  reg import "%~dp0Enable-Mockingbird-Coherence.reg"',
            ") else (",
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList" /v fDisabledAllowList /t REG_DWORD /d 1 /f',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fDenyTSConnections /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fSingleSessionPerUser /t REG_DWORD /d 1 /f',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp" /v UserAuthentication /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v fSingleSessionPerUser /t REG_DWORD /d 1 /f',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v fResetBroken /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v MaxDisconnectionTime /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v MaxIdleTime /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v PromptOnSecureDesktop /t REG_DWORD /d 0 /f',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v EnableLinkedConnections /t REG_DWORD /d 1 /f',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v DisableAutomaticRestartSignOn /t REG_DWORD /d 1 /f',
            ")",
            "echo [1/3] Enabling Windows Firewall Remote Desktop rule...",
            'netsh advfirewall firewall set rule group="remote desktop" new enable=Yes >nul 2>&1',
            'netsh advfirewall firewall add rule name="Mockingbird Coherence RDP" dir=in action=allow protocol=TCP localport=3389 >nul 2>&1',
            "echo [2/3] Starting Remote Desktop Services (TermService)...",
            "sc config TermService start= auto >nul 2>&1",
            "net start TermService >nul 2>&1",
            "echo [3/3] Checking Windows Username & Edition...",
            "for /f \"tokens=*\" %%U in ('whoami') do set MB_USER=%%U",
            "echo.",
            "echo -----------------------------------------------------",
            "echo   DONE! Coherence Mode is now enabled in Windows.",
            "echo   Your exact Windows Username is: %USERNAME%",
            "echo   (Full account: %MB_USER%)",
            "echo.",
            "echo   IMPORTANT: Enter THIS exact Windows account + Password",
            "echo   in Mockingbird -> VM Settings (do NOT use a second",
            "echo   Windows user account, or Windows will prompt 'Another",
            "echo   user is signed in' when switching modes).",
            "echo -----------------------------------------------------",
            "echo.",
            "pause",
            "",
        ]
    )
    out_file.write_text(bat_content, encoding="utf-8")
    return out_file


def write_all_in_one_windows_setup_bat(dest_dir: Optional[Path] = None) -> Path:
    """Generate a single-click Windows installer for Coherence, VirtIO/SPICE Clipboard, and GPU Acceleration."""
    target_dir = dest_dir or GUEST_TOOLS_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    out_file = target_dir / "Setup-Mockingbird-Windows.bat"
    bat_content = "\r\n".join(
        [
            "@echo off",
            "setlocal EnableExtensions",
            "title Mockingbird All-in-One Windows Setup",
            "net session >nul 2>&1",
            "if %errorlevel% neq 0 (",
            "  echo Requesting Administrator privileges...",
            '  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"',
            "  exit /b",
            ")",
            "echo =============================================================",
            "echo   Mockingbird All-in-One Windows Guest Tools ^& GPU Setup",
            "echo =============================================================",
            "echo.",
            "echo [1/4] Enabling Coherence Mode, Remote Desktop ^& WDDM 60 FPS GPU policies...",
            'if exist "%~dp0Enable-Mockingbird-Coherence.reg" (',
            '  reg import "%~dp0Enable-Mockingbird-Coherence.reg" >nul 2>&1',
            ") else (",
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList" /v fDisabledAllowList /t REG_DWORD /d 1 /f >nul 2>&1',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fDenyTSConnections /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server" /v fSingleSessionPerUser /t REG_DWORD /d 1 /f >nul 2>&1',
            '  reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp" /v UserAuthentication /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v fSingleSessionPerUser /t REG_DWORD /d 1 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v fResetBroken /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v MaxDisconnectionTime /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services" /v MaxIdleTime /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v PromptOnSecureDesktop /t REG_DWORD /d 0 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v EnableLinkedConnections /t REG_DWORD /d 1 /f >nul 2>&1',
            '  reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v DisableAutomaticRestartSignOn /t REG_DWORD /d 1 /f >nul 2>&1',
            ")",
            "echo [2/4] Opening Windows Firewall for Coherence RDP ^& starting TermService...",
            'netsh advfirewall firewall set rule group="remote desktop" new enable=Yes >nul 2>&1',
            'netsh advfirewall firewall add rule name="Mockingbird Coherence RDP" dir=in action=allow protocol=TCP localport=3389 >nul 2>&1',
            "sc config TermService start= auto >nul 2>&1",
            "net start TermService >nul 2>&1",
            "",
            "echo [3/4] Installing VirtIO Guest Tools (SPICE Clipboard, VirtIO-GPU ^& Drivers)...",
            'set "VIRTIO_EXE=%~dp0virtio-win-guest-tools.exe"',
            'if not exist "%VIRTIO_EXE%" (',
            '  set "VIRTIO_EXE=%TEMP%\\virtio-win-guest-tools.exe"',
            '  if not exist "%TEMP%\\virtio-win-guest-tools.exe" (',
            "    echo       Downloading virtio-win-guest-tools.exe from Fedora...",
            '    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri \'https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/stable-virtio/virtio-win-guest-tools.exe\' -OutFile \'%TEMP%\\virtio-win-guest-tools.exe\'"',
            "  )",
            ")",
            'if exist "%VIRTIO_EXE%" (',
            "  echo       Running VirtIO Guest Tools installer (please wait ~1 minute)...",
            '  "%VIRTIO_EXE%" /install /passive /norestart',
            ") else (",
            "  echo       Could not download virtio-win-guest-tools.exe (check internet connection).",
            ")",
            "",
            "echo [4/4] Applying WDDM GPU Policies ^& Microsoft OpenGL/OpenCL/Vulkan Pack...",
            'if exist "%~dp0Enable-Mockingbird-GPU-Acceleration.ps1" (',
            '  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Enable-Mockingbird-GPU-Acceleration.ps1" -SkipVirtio',
            ") else (",
            "  winget install --id 9NQPSL29BFFF --source msstore --accept-package-agreements --accept-source-agreements --silent",
            ")",
            "",
            "for /f \"tokens=*\" %%U in ('whoami') do set MB_USER=%%U",
            "echo.",
            "echo =============================================================",
            "echo   ALL DONE! Mockingbird Guest Tools ^& GPU Pack are installed.",
            "echo.",
            "echo   Your exact Windows Username: %USERNAME%",
            "echo   (Full account: %MB_USER%)",
            "echo.",
            "echo   1. Copy ^& Paste, VirtIO-GPU, WDDM 60 FPS RDP, and the",
            "echo      OpenCL/OpenGL/Vulkan Pack are now configured.",
            "echo   2. Restart Windows once so all GPU ^& clipboard drivers load.",
            "echo =============================================================",
            "echo.",
            'set /p DO_REBOOT="Restart Windows now? (Y/N): "',
            'if /I "%DO_REBOOT%"=="Y" shutdown /r /t 3',
            "pause",
            "",
        ]
    )
    out_file.write_text(bat_content, encoding="utf-8")
    return out_file


def prepare_guest_tools_dir() -> Path:
    """Populate the clean flat guest tools folder baked into mockingbird-tools.iso."""
    tools_dir = GUEST_TOOLS_DIR
    tools_dir.mkdir(parents=True, exist_ok=True)
    write_coherence_setup_reg(tools_dir)
    write_coherence_setup_bat(tools_dir)
    write_gpu_accel_setup_script(tools_dir)
    write_all_in_one_windows_setup_bat(tools_dir)
    return tools_dir


def get_cached_virtio_guest_tools() -> Optional[Path]:
    """Return cached virtio-win-guest-tools.exe if already downloaded and valid."""
    p = GUEST_TOOLS_DIR / "virtio-win-guest-tools.exe"
    try:
        if p.is_file() and p.stat().st_size > 10 * 1024 * 1024:
            return p
    except OSError:
        pass
    return None


def download_virtio_guest_tools(
    progress_cb: Optional[Callable[[int, int], None]] = None,
    force: bool = False,
) -> Path:
    """Download official Fedora virtio-win-guest-tools.exe into GUEST_TOOLS_DIR (cached)."""
    GUEST_TOOLS_DIR.mkdir(parents=True, exist_ok=True)
    cached = get_cached_virtio_guest_tools()
    if cached is not None and not force:
        if progress_cb:
            sz = cached.stat().st_size
            progress_cb(sz, sz)
        return cached

    dest = GUEST_TOOLS_DIR / "virtio-win-guest-tools.exe"
    tmp = GUEST_TOOLS_DIR / "virtio-win-guest-tools.exe.tmp"
    req = urllib.request.Request(
        VIRTIO_GUEST_TOOLS_URL,
        headers={"User-Agent": "Mockingbird/1.1 (Goshawk OS)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            total = int(resp.headers.get("Content-Length") or 0)
            downloaded = 0
            with open(tmp, "wb") as out:
                while True:
                    chunk = resp.read(256 * 1024)
                    if not chunk:
                        break
                    out.write(chunk)
                    downloaded += len(chunk)
                    if progress_cb:
                        progress_cb(downloaded, total)
        if tmp.stat().st_size < 10 * 1024 * 1024:
            tmp.unlink(missing_ok=True)
            raise VMError("Downloaded virtio-win-guest-tools.exe was incomplete.")
        os.replace(tmp, dest)
        return dest
    except Exception as exc:
        tmp.unlink(missing_ok=True)
        raise VMError(f"Could not download VirtIO Guest Tools: {exc}") from exc


def _iso_both_u16(val: int) -> bytes:
    return struct.pack("<H", val) + struct.pack(">H", val)


def _iso_both_u32(val: int) -> bytes:
    return struct.pack("<I", val) + struct.pack(">I", val)


def _iso_dir_record(
    extent_lba: int,
    data_len: int,
    flags: int,
    file_id: bytes,
    now_t: time.struct_time,
) -> bytes:
    rec_len = 33 + len(file_id)
    if rec_len % 2 == 1:
        rec_len += 1
    date_bytes = bytes(
        [
            max(0, min(255, now_t.tm_year - 1900)),
            now_t.tm_mon,
            now_t.tm_mday,
            now_t.tm_hour,
            now_t.tm_min,
            now_t.tm_sec,
            0,
        ]
    )
    rec = bytearray()
    rec.append(rec_len)
    rec.append(0)  # extended attribute record length
    rec.extend(_iso_both_u32(extent_lba))
    rec.extend(_iso_both_u32(data_len))
    rec.extend(date_bytes)
    rec.append(flags)
    rec.append(0)  # file unit size
    rec.append(0)  # interleave gap size
    rec.extend(_iso_both_u16(1))  # volume sequence number
    rec.append(len(file_id))
    rec.extend(file_id)
    if len(rec) < rec_len:
        rec.append(0)
    return bytes(rec)


def _pack_iso_directory(records: list[bytes]) -> bytes:
    """Pack ISO-9660 directory records without crossing 2048-byte sector boundaries."""
    sector = 2048
    buf = bytearray()
    for rec in records:
        rem = sector - (len(buf) % sector)
        if len(rec) > rem and (len(buf) % sector) != 0:
            buf.extend(b"\x00" * rem)
        buf.extend(rec)
    if not buf or len(buf) % sector != 0:
        pad = sector - (len(buf) % sector)
        buf.extend(b"\x00" * pad)
    return bytes(buf)


def _build_iso9660_joliet(
    entries: list[tuple[str, str, Path]],
    out_iso: Path,
    volume_id: str = "MOCKINGBIRD",
) -> Path:
    """Pure-Python ISO-9660 + Joliet Level 3 builder (zero external tools required).

    entries: list of (iso83_name, joliet_long_name, source_path)
    Streams file payloads directly from disk in 1 MB chunks so large installers use minimal RAM.
    """
    sector = 2048
    now_t = time.gmtime()
    dec_time = time.strftime("%Y%m%d%H%M%S00", now_t).encode("ascii") + b"\x00"

    valid_entries: list[tuple[str, str, Path, int]] = []
    for iso_name, long_name, path in entries:
        if path.is_file():
            valid_entries.append((iso_name.upper(), long_name, path, path.stat().st_size))

    # Fixed layout:
    # 0..15: System area (zeros)
    # 16: Primary Volume Descriptor
    # 17: Supplementary Volume Descriptor (Joliet UCS-2 Level 3)
    # 18: Volume Descriptor Set Terminator
    # 19: Primary L-Path Table
    # 20: Primary M-Path Table
    # 21: Joliet L-Path Table
    # 22: Joliet M-Path Table
    # 23..: Primary Root Directory, then Joliet Root Directory, then file extents
    pvd_lpath_lba = 19
    pvd_mpath_lba = 20
    jol_lpath_lba = 21
    jol_mpath_lba = 22
    pvd_root_lba = 23

    # First pass to measure Primary & Joliet root directory sector counts
    dummy_pvd_recs = [
        _iso_dir_record(pvd_root_lba, sector, 0x02, b"\x00", now_t),
        _iso_dir_record(pvd_root_lba, sector, 0x02, b"\x01", now_t),
    ]
    for iso_name, _long_name, _path, size in sorted(valid_entries, key=lambda x: x[0]):
        dummy_pvd_recs.append(_iso_dir_record(0, size, 0x00, f"{iso_name};1".encode("ascii"), now_t))
    pvd_root_len = len(_pack_iso_directory(dummy_pvd_recs))
    pvd_root_sectors = pvd_root_len // sector

    jol_root_lba = pvd_root_lba + pvd_root_sectors
    dummy_jol_recs = [
        _iso_dir_record(jol_root_lba, sector, 0x02, b"\x00", now_t),
        _iso_dir_record(jol_root_lba, sector, 0x02, b"\x01", now_t),
    ]
    for _iso_name, long_name, _path, size in sorted(valid_entries, key=lambda x: x[1].encode("utf-16-be")):
        dummy_jol_recs.append(_iso_dir_record(0, size, 0x00, f"{long_name};1".encode("utf-16-be"), now_t))
    jol_root_len = len(_pack_iso_directory(dummy_jol_recs))
    jol_root_sectors = jol_root_len // sector

    # Assign LBA extents to every file
    next_lba = jol_root_lba + jol_root_sectors
    file_lbas: dict[Path, int] = {}
    for _iso_name, _long_name, path, size in valid_entries:
        file_lbas[path] = next_lba
        sectors_needed = max(1, (size + sector - 1) // sector)
        next_lba += sectors_needed
    total_sectors = next_lba

    # Final Primary & Joliet root directory payloads
    pvd_recs = [
        _iso_dir_record(pvd_root_lba, pvd_root_len, 0x02, b"\x00", now_t),
        _iso_dir_record(pvd_root_lba, pvd_root_len, 0x02, b"\x01", now_t),
    ]
    for iso_name, _long_name, path, size in sorted(valid_entries, key=lambda x: x[0]):
        pvd_recs.append(_iso_dir_record(file_lbas[path], size, 0x00, f"{iso_name};1".encode("ascii"), now_t))
    pvd_root_bytes = _pack_iso_directory(pvd_recs)

    jol_recs = [
        _iso_dir_record(jol_root_lba, jol_root_len, 0x02, b"\x00", now_t),
        _iso_dir_record(jol_root_lba, jol_root_len, 0x02, b"\x01", now_t),
    ]
    for _iso_name, long_name, path, size in sorted(valid_entries, key=lambda x: x[1].encode("utf-16-be")):
        jol_recs.append(
            _iso_dir_record(file_lbas[path], size, 0x00, f"{long_name};1".encode("utf-16-be"), now_t)
        )
    jol_root_bytes = _pack_iso_directory(jol_recs)

    # Path tables (single root entry = 10 bytes each: len(1), ext_attr(1), lba(4), parent(2), id(1), pad(1))
    pvd_lpath = struct.pack("<BBIH", 1, 0, pvd_root_lba, 1) + b"\x00\x00"
    pvd_mpath = struct.pack(">BBIH", 1, 0, pvd_root_lba, 1) + b"\x00\x00"
    jol_lpath = struct.pack("<BBIH", 1, 0, jol_root_lba, 1) + b"\x00\x00"
    jol_mpath = struct.pack(">BBIH", 1, 0, jol_root_lba, 1) + b"\x00\x00"

    def _make_vd(is_joliet: bool) -> bytes:
        vd = bytearray(sector)
        vd[0] = 2 if is_joliet else 1
        vd[1:6] = b"CD001"
        vd[6] = 1
        if is_joliet:
            sys_id = ("LINUX".encode("utf-16-be") + b"\x00 " * 16)[:32]
            vol_id = (volume_id[:16].encode("utf-16-be") + b"\x00 " * 16)[:32]
            vd[8:40] = sys_id
            vd[40:72] = vol_id
            vd[88:91] = b"%/E"  # Joliet UCS-2 Level 3 escape sequence
        else:
            vd[8:40] = "LINUX".ljust(32).encode("ascii")[:32]
            vd[40:72] = volume_id.upper().ljust(32).encode("ascii")[:32]
        vd[80:88] = _iso_both_u32(total_sectors)
        vd[120:124] = _iso_both_u16(1)
        vd[124:128] = _iso_both_u16(1)
        vd[128:132] = _iso_both_u16(sector)
        vd[132:140] = _iso_both_u32(10)
        vd[140:144] = struct.pack("<I", jol_lpath_lba if is_joliet else pvd_lpath_lba)
        vd[148:152] = struct.pack(">I", jol_mpath_lba if is_joliet else pvd_mpath_lba)
        root_rec = _iso_dir_record(
            jol_root_lba if is_joliet else pvd_root_lba,
            jol_root_len if is_joliet else pvd_root_len,
            0x02,
            b"\x00",
            now_t,
        )
        vd[156 : 156 + len(root_rec)] = root_rec
        space_pad = (b"\x00 " * 64) if is_joliet else (b" " * 128)
        vd[190:318] = space_pad[:128]
        vd[318:446] = space_pad[:128]
        vd[446:574] = space_pad[:128]
        vd[574:702] = space_pad[:128]
        vd[702:739] = space_pad[:37]
        vd[739:776] = space_pad[:37]
        vd[776:813] = space_pad[:37]
        vd[813:830] = dec_time
        vd[830:847] = dec_time
        vd[847:864] = b"0" * 16 + b"\x00"
        vd[864:881] = b"0" * 16 + b"\x00"
        vd[881] = 1
        return bytes(vd)

    pvd_bytes = _make_vd(is_joliet=False)
    svd_bytes = _make_vd(is_joliet=True)
    term_bytes = bytearray(sector)
    term_bytes[0] = 255
    term_bytes[1:6] = b"CD001"
    term_bytes[6] = 1

    out_iso.parent.mkdir(parents=True, exist_ok=True)
    tmp_iso = out_iso.with_suffix(".iso.tmp")
    try:
        with open(tmp_iso, "wb") as f:
            f.write(b"\x00" * (16 * sector))
            f.write(pvd_bytes)
            f.write(svd_bytes)
            f.write(bytes(term_bytes))
            for pt in (pvd_lpath, pvd_mpath, jol_lpath, jol_mpath):
                f.write(pt + b"\x00" * (sector - len(pt)))
            f.write(pvd_root_bytes)
            f.write(jol_root_bytes)
            for _iso_name, _long_name, path, size in valid_entries:
                written = 0
                with open(path, "rb") as src:
                    while True:
                        chunk = src.read(1024 * 1024)
                        if not chunk:
                            break
                        f.write(chunk)
                        written += len(chunk)
                rem = written % sector
                if written == 0:
                    f.write(b"\x00" * sector)
                elif rem:
                    f.write(b"\x00" * (sector - rem))
        os.replace(tmp_iso, out_iso)
        return out_iso
    except Exception:
        tmp_iso.unlink(missing_ok=True)
        raise


def build_guest_tools_iso(
    include_virtio_download: bool = False,
    progress_cb: Optional[Callable[[int, int], None]] = None,
    force_rebuild: bool = False,
) -> Path:
    """Build (or reuse up-to-date) mockingbird-tools.iso containing all Windows setup scripts + VirtIO Guest Tools."""
    tools_dir = prepare_guest_tools_dir()
    if include_virtio_download:
        download_virtio_guest_tools(progress_cb=progress_cb)

    entries: list[tuple[str, str, Path]] = [
        ("SETUP.BAT", "Setup-Mockingbird-Windows.bat", tools_dir / "Setup-Mockingbird-Windows.bat"),
        ("COHERENC.REG", "Enable-Mockingbird-Coherence.reg", tools_dir / "Enable-Mockingbird-Coherence.reg"),
        ("COHERENC.BAT", "Enable-Mockingbird-Coherence.bat", tools_dir / "Enable-Mockingbird-Coherence.bat"),
        ("GPUACCEL.PS1", "Enable-Mockingbird-GPU-Acceleration.ps1", tools_dir / "Enable-Mockingbird-GPU-Acceleration.ps1"),
    ]
    virtio_exe = get_cached_virtio_guest_tools()
    if virtio_exe is not None:
        entries.append(("VIRTIO.EXE", "virtio-win-guest-tools.exe", virtio_exe))

    # Avoid rewriting a large ISO on every boot if all inputs already match the existing ISO
    if not force_rebuild and GUEST_TOOLS_ISO.is_file():
        try:
            iso_sz = GUEST_TOOLS_ISO.stat().st_size
            expected_min = sum(p.stat().st_size for _, _, p in entries if p.is_file())
            if iso_sz >= expected_min and iso_sz < expected_min + 2 * 1024 * 1024:
                return GUEST_TOOLS_ISO
        except OSError:
            pass

    return _build_iso9660_joliet(entries, GUEST_TOOLS_ISO, volume_id="MOCKINGBIRD")


def write_gpu_accel_setup_script(dest_dir: Optional[Path] = None) -> Path:
    """Generate an in-Windows setup script enabling WDDM RDP GPU policy, VirtIO Guest Tools & OpenGL/Vulkan Pack."""
    target_dir = dest_dir or Path.home()
    out_file = target_dir / "Enable-Mockingbird-GPU-Acceleration.ps1"
    ps_content = "\r\n".join(
        [
            "param([switch]$SkipVirtio)",
            "# Mockingbird Windows GPU Acceleration, VirtIO Guest Tools & WDDM Coherence Setup",
            "$ErrorActionPreference = 'Continue'",
            "Write-Host '=== Mockingbird Windows GPU Acceleration & Guest Tools Setup ===' -ForegroundColor Cyan",
            "",
            "# 1. Enable WDDM Graphics Driver & Hardware GPU Enumeration for RDP / Coherence",
            "$tsPolicy = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows NT\\Terminal Services'",
            "New-Item -Path $tsPolicy -Force | Out-Null",
            "Set-ItemProperty -Path $tsPolicy -Name 'fSingleSessionPerUser' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'fResetBroken' -Type DWord -Value 0",
            "Set-ItemProperty -Path $tsPolicy -Name 'MaxDisconnectionTime' -Type DWord -Value 0",
            "Set-ItemProperty -Path $tsPolicy -Name 'MaxIdleTime' -Type DWord -Value 0",
            "Set-ItemProperty -Path $tsPolicy -Name 'fEnableWddmDriver' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'UseHardwareGraphicsAdapters' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'bEnumerateHWBeforeSW' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'AVC444ModePreferred' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'AVCHardwareEncodePreferred' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'GraphicsProfile' -Type DWord -Value 2",
            "Set-ItemProperty -Path $tsPolicy -Name 'fEnableVirtualizedGraphics' -Type DWord -Value 1",
            "Set-ItemProperty -Path $tsPolicy -Name 'ColorDepth' -Type DWord -Value 5",
            "",
            "$rdpTcp = 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp'",
            "if (Test-Path $rdpTcp) {",
            "  Set-ItemProperty -Path $rdpTcp -Name 'fEnableWddmDriver' -Type DWord -Value 1",
            "  Set-ItemProperty -Path $rdpTcp -Name 'ColorDepth' -Type DWord -Value 5",
            "}",
            "$sysPol = 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System'",
            "if (Test-Path $sysPol) {",
            "  Set-ItemProperty -Path $sysPol -Name 'DisableAutomaticRestartSignOn' -Type DWord -Value 1",
            "}",
            "Write-Host '[1/3] Enabled WDDM RDP Hardware Graphics & 32-bit AVC444 policies.' -ForegroundColor Green",
            "",
            "# 2. Install Fedora VirtIO Guest Tools (SPICE Clipboard + VirtIO-GPU + Drivers) if not yet installed",
            "if (-not $SkipVirtio) {",
            "  $hasSpice = (Get-Service 'spice-agent' -ErrorAction SilentlyContinue) -or (Get-Service 'vdservice' -ErrorAction SilentlyContinue)",
            "  if (-not $hasSpice) {",
            "    Write-Host '[2/3] Installing VirtIO Guest Tools (SPICE Clipboard & VirtIO-GPU)...' -ForegroundColor Cyan",
            "    $virtioExe = $null",
            "    foreach ($drv in @('D:', 'E:', 'F:', 'G:')) {",
            "      $cand = Join-Path $drv 'virtio-win-guest-tools.exe'",
            "      if (Test-Path $cand) { $virtioExe = $cand; break }",
            "    }",
            "    if (-not $virtioExe) {",
            "      $virtioExe = Join-Path $env:TEMP 'virtio-win-guest-tools.exe'",
            "      if (-not (Test-Path $virtioExe)) {",
            "        try {",
            "          [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12",
            "          Invoke-WebRequest -UseBasicParsing -Uri 'https://fedorapeople.org/groups/virt/virtio-win/direct-downloads/stable-virtio/virtio-win-guest-tools.exe' -OutFile $virtioExe",
            "        } catch { $virtioExe = $null }",
            "      }",
            "    }",
            "    if ($virtioExe -and (Test-Path $virtioExe)) {",
            "      Start-Process -FilePath $virtioExe -ArgumentList '/install /passive /norestart' -Wait",
            "      Write-Host '      VirtIO Guest Tools installed.' -ForegroundColor Green",
            "    }",
            "  } else {",
            "    Write-Host '[2/3] VirtIO / SPICE Guest Tools already installed.' -ForegroundColor Green",
            "  }",
            "} else {",
            "  Write-Host '[2/3] VirtIO Guest Tools handled by Setup-Mockingbird-Windows.bat.' -ForegroundColor Green",
            "}",
            "",
            "# 3. Install Microsoft OpenCL, OpenGL, and Vulkan Compatibility Pack (maps OpenGL 3.3+/OpenCL/Vulkan onto Direct3D 12)",
            "Write-Host '[3/3] Installing Microsoft OpenCL, OpenGL, and Vulkan Compatibility Pack...' -ForegroundColor Cyan",
            "if (Get-Command winget -ErrorAction SilentlyContinue) {",
            "  winget install --id 9NQPSL29BFFF --source msstore --accept-package-agreements --accept-source-agreements --silent",
            "} else {",
            "  Start-Process 'ms-windows-store://pdp/?ProductId=9NQPSL29BFFF'",
            "  Write-Host 'Opened Microsoft Store to install the OpenCL, OpenGL, and Vulkan Compatibility Pack.' -ForegroundColor Yellow",
            "}",
            "",
            "Write-Host ''",
            "Write-Host 'Done! Restart Windows inside Mockingbird once so WDDM GPU & clipboard drivers take full effect.' -ForegroundColor Green",
            "Start-Sleep -Seconds 4",
            "",
        ]
    )
    out_file.write_text(ps_content, encoding="utf-8")
    return out_file


def run_windows_gpu_pack_install(vm: VMProfile) -> Path:
    """Write the GPU acceleration helper script into the VM's IPC folder and execute it inside Windows."""
    ipc = vm.coherence_ipc_dir
    ipc.mkdir(parents=True, exist_ok=True)
    script_file = write_gpu_accel_setup_script(ipc)
    write_coherence_setup_reg()
    _dispatch_via_coherence_bridge(
        vm,
        {
            "type": "install_gpu_pack",
            "script_path": "\\\\tsclient\\MockingbirdIPC\\Enable-Mockingbird-GPU-Acceleration.ps1",
        },
        title="Mockingbird GPU Acceleration Setup",
    )
    return script_file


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
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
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


def vm_windows_apps_path(vm: VMProfile) -> Path:
    return vm.vm_dir / "windows_apps.json"


def load_cached_windows_apps(vm: VMProfile) -> list[dict]:
    path = vm_windows_apps_path(vm)
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig", errors="ignore"))
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict) and item.get("name")]
    except Exception:
        pass
    return []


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

