# Goshawk OS — PC & Gaming Linux Distribution

**Goshawk OS** ([goshawk-os.com](https://goshawk-os.com)) is an Arch Linux distribution built on an **x86-64-v3** optimized performance stack, tuned specifically for **NVIDIA & AMD GPUs**, **KDE Plasma 6 (Wayland)**, **seamless Windows app installation**, and out-of-the-box **Steam + Proton** gaming.

---

## What’s Included Out of the Box

### Seamless Windows Apps (`goshawk-winexec`)
- **Double-Click `.exe` / `.msi` Support:** Double-click supported Windows installers directly in Dolphin — runs silently in a pre-warmed compatibility layer with zero manual setup.
- **Automatic All Apps & Dock Icons:** Automatically creates clean **All Apps** launchers with extracted high-resolution icons and KDE KWin window rules so custom and **Goshawk-Prism** icons stay consistent in the dock.
- **Automatic 1080p HiDPI Scaling:** Automatically scales Windows apps to comfortable 1080p proportions on 4K and 1440p displays (`--set-1080p`, `--set-dpi`, `--virtual-desktop`, `--install-dotnet48`, `--install-runtimes`).

### Performance & Gaming Engine
- **Kernel:** BORE low-latency gaming kernel + `sched_ext`
- **CPU Scheduler:** `scx-scheds` (`scx_lavd` gaming scheduler enabled automatically) + `ananicy-cpp` with automated game priority rules
- **NVIDIA Stack:** NVIDIA Open Kernel Modules, `nvidia-utils`, `lib32-nvidia-utils`, `nvidia-settings`, `libva-nvidia-driver`, Wayland DRM KMS (`modeset=1`, `fbdev=1`), 10 GB shader cache, VRAM suspend preservation, and Resizable BAR
- **Windows Gaming / Proton:**
  - `steam`, Proton runtime stack, `protonup-qt`, `gamescope`, `gamemode`, `mangohud`, `goverlay`, `lutris`, `winetricks`
  - Kernel tweaks: **NTSYNC** enabled at boot, `vm.max_map_count=2147483642`, `kernel.split_lock_mitigate=0`, `1048576` file descriptors for Esync/Fsync, **ZRAM (`zstd`)**, and **BBR + CAKE** networking
  - Built-in Steam wrapper: set any Steam game’s Launch Options to:
    ```bash
    goshawk-game-launch %command%
    ```

### Desktop, Installer & Preinstalled Software
- **Graphical Installer:** Branded **Calamares** installer (**Install Goshawk OS** on the live desktop) with Btrfs `zstd:1` / ext4 / xfs partitioning, automatic **`Goshawk OS`** drive labeling, and automatic NVIDIA initramfs + `systemd-boot` setup
- **Desktop Environment:** KDE Plasma 6 (Wayland) + SDDM + **Goshawk OS** Plymouth boot splash, **5 Global Themes** (**Goshawk Dark**, **Goshawk Light** Soft Dove, **Goshawk Coast Dark**, **Goshawk Coast Light**, and **Goshawk Prism** with the full **Goshawk-Prism** neon icon pack), **Goshawk Dock Task Manager**, **Goshawk App Grid**, 4K wallpapers, and **Dolphin** with live image and video thumbnail previews enabled by default
- **Software Suite:**
  - **Aegis Browser** *(Zero-Telemetry Chromium + Aegis Shield)*
  - **Raven Media Player** *(Universal `libmpv` Media Player)*
  - **Condor** *(App Manager, Uninstaller & Drag-and-Drop AppImage Integrator)*
  - **Merlin Assistant** *(System Helper with Live USB Boot Rescue)*
  - **Vulture** *(PC Cleaner & Cache Sweep)*
  - **Lyrebird** *(Local Music Library & Audio Player)*
  - **Mockingbird** *(Optional KVM/QEMU VM Studio)*
  - **Native KDE System Settings, Discover (with Flathub), Dolphin, Spectacle, Kate & Okular**

---

## Option 1: Build Automatically on GitHub Actions

1. Push this repository to GitHub with Actions enabled (`.github/workflows/build-iso.yml`).
2. Open the **Actions** tab → select **Build Goshawk OS ISO** → click **Run workflow**.
3. Download your finished `GoshawkOS` ISO (or `.part*` files + `rejoin-iso.sh` / `rejoin-iso.bat`) straight from the **Releases** tab.

---

## Option 2: Build the Bootable ISO Locally (On Arch Linux)

```bash
sudo pacman -S archiso base-devel git curl
chmod +x build-iso.sh
./build-iso.sh
```
Your bootable ISO will be generated in `out/GoshawkOS-YYYY.MM.DD-x86_64.iso`.

---

## Safe In-Place Updates
Run `goshawk-update` (or `bash update-goshawk.sh`) on any installed Goshawk OS PC to update packages, native apps, themes, and icons while preserving all personal files, installed apps, and settings.

## Live Session Credentials
- **Username:** `apex` (auto-logs into KDE Plasma 6 Wayland)
- **Password:** `apex` (passwordless `sudo` enabled in live session)
- **Installer:** Double-click **Install Goshawk OS** on the desktop to launch the Calamares graphical installer.
