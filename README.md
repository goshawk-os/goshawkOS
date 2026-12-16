<div align="center">
  <img src="public/goshawk-site-logo.png" alt="Goshawk OS" width="220" />
  <h1>Goshawk OS</h1>
  <p><strong>Fast, modern PC &amp; gaming Linux operating system — built for clarity, speed, and zero friction.</strong></p>

  <p>
    <a href="https://goshawk-os.com"><img src="https://img.shields.io/badge/Website-goshawk--os.com-0ea5e9?style=for-the-badge" alt="Website" /></a>
    <img src="https://img.shields.io/badge/Base-Arch%20Linux%20(x86--64--v3)-1793d1?style=for-the-badge&logo=archlinux&logoColor=white" alt="Arch Linux x86-64-v3" />
    <img src="https://img.shields.io/badge/Desktop-KDE%20Plasma%206%20Wayland-1d99f3?style=for-the-badge&logo=kde&logoColor=white" alt="KDE Plasma 6" />
    <img src="https://img.shields.io/badge/GPU-NVIDIA%20%2B%20Steam%20Proton-76b900?style=for-the-badge&logo=nvidia&logoColor=white" alt="NVIDIA + Proton" />
  </p>

  <img src="public/goshawk-og-cover.jpg" alt="Goshawk OS Desktop" width="100%" />
</div>

---

## Overview

**Goshawk OS** ([goshawk-os.com](https://goshawk-os.com)) is a desktop and gaming Linux distribution built on an **x86-64-v3** performance stack, tuned out of the box for **KDE Plasma 6 (Wayland)**, **NVIDIA & AMD GPUs**, **Steam + Proton**, **seamless Windows app installation**, and everyday productivity.

This repository contains both the **Goshawk OS build system & native application suite** (`apexos/`) and the official **goshawk-os.com** web portal, downloads hub, and community forum.

---

## Key Highlights

### Seamless Windows Apps (Zero-Friction `.exe` & `.msi` Support)
- **Double-Click to Install:** Double-click any supported Windows `.exe` or `.msi` installer directly in Dolphin — no terminal commands, manual Wine configuration, or VM setup required.
- **Automatic All Apps Integration:** Installed Windows apps automatically appear in your **All Apps** menu with high-resolution extracted icons and KDE KWin window rules so custom and **Goshawk-Prism** icons stay consistent in the dock while running.
- **HiDPI / 1080p Scaling Built In:** Automatically scales Windows apps cleanly to comfortable 1080p proportions on 4K and 1440p monitors, with CLI options (`--set-1080p`, `--set-dpi`, `--virtual-desktop`, `--install-dotnet48`, `--install-runtimes`).

### Performance & Gaming Engine
- **Low-Latency Kernel & Scheduler:** BORE gaming kernel with `sched_ext` (`scx_lavd` enabled automatically) and `ananicy-cpp` process priority rules.
- **Ready-to-Play NVIDIA Stack:** NVIDIA Open Kernel Modules, `libva-nvidia-driver`, Wayland DRM KMS (`modeset=1`, `fbdev=1`), 10 GB shader cache, VRAM suspend preservation, and Resizable BAR support.
- **Steam & Proton Gaming:** Preinstalled `steam`, Proton runtime stack, `protonup-qt`, `gamescope`, `gamemode`, `mangohud`, `goverlay`, `lutris`, and `winetricks`. Includes **NTSYNC**, ZRAM (`zstd`), BBR + CAKE networking, and the built-in `goshawk-game-launch %command%` Steam wrapper.

### Desktop Experience & Five Global Themes
- **Five Built-In Global Themes:** **Goshawk Dark**, **Goshawk Light (Soft Dove)**, **Goshawk Coast Dark**, **Goshawk Coast Light** (macOS-style top Global Menu bar, Goshawk System Menu, floating dock, and full-screen App Grid), and **Goshawk Prism** (neon-accented glass with the full **Goshawk-Prism** icon pack and automatic icon sync).
- **Polished Dolphin File Manager:** Configured with live image and video thumbnail previews enabled out of the box (`kio-extras`, `kdegraphics-thumbnailers`, `kimageformats`, `qt6-imageformats`, and `ffmpegthumbs`) plus a one-click **Previews** toggle on the toolbar.
- **Branded Calamares Graphical Installer:** One-click desktop installer supporting Btrfs (`zstd:1`), ext4, and XFS with automatic NVIDIA initramfs and `systemd-boot` setup.
- **Safe In-Place Updates:** Keep your system, native apps, themes, and icons up to date via `goshawk-update` or `update-goshawk.sh` without touching your personal files, installed apps, or desktop layout.

---

## Built-In Application Suite

| Application | Purpose |
| :--- | :--- |
| **Seamless Windows Runner** | Pre-warmed `.exe` / `.msi` installer and launcher (`goshawk-winexec`) with automatic All Apps shortcuts, KWin dock icon matching, and HiDPI 1080p scaling. |
| **Aegis Browser** | Fast, zero-telemetry Chromium browser preconfigured with **Aegis Shield** privacy protections. |
| **Raven Media Player** | Native `libmpv`-powered universal media player supporting MKV, MP4, HEVC, AV1, FLAC, and streams. |
| **Condor** | App manager, clean uninstaller, and drag-and-drop `.AppImage` desktop integrator. |
| **Vulture** | System cleaner, cache sweeper, and disk health utility. |
| **Merlin Assistant** | System helper with Live USB Boot Rescue diagnostics. |
| **Lyrebird** | Fast local music library and audio player. |
| **Mockingbird** | Optional native KVM/QEMU Virtual Machine studio for running full Windows or Linux VMs when needed. |
| **Native KDE Plasma Tools** | Full KDE System Settings (`Super+I`), Discover Software Center (with Flathub), Dolphin, Spectacle, Kate, and Okular. |

---

## Repository Structure

```text
.
├── .github/workflows/       # Automated ArchISO build & Cloudflare R2 release upload workflows
├── apexos/                  # ArchISO profile, Calamares branding, themes, native apps & updaters
│   ├── airootfs/            # Live & installed filesystem overlay (winexec, Aegis, Raven, Vulture, themes)
│   ├── build-iso.sh         # Local Arch Linux ISO builder
│   ├── update-goshawk.sh    # Safe in-place system & desktop updater
│   └── packages.x86_64      # Full OS package manifest
├── src/                     # goshawk-os.com React + TypeScript + Tailwind frontend
├── server/ & server.ts      # Express API, SQLite database & SEO server
├── scripts/                 # Release & component tarball packaging scripts
├── aegis/                   # Aegis Browser source & policies
├── condor-app/              # Condor App Manager source
├── goshawk-assistant-app/   # Merlin Assistant source
├── lyrebird-app/            # Lyrebird Music Player source
└── public/                  # Static site assets & packaged OS component tarballs
```

---

## Building the Goshawk OS ISO

### Option 1: Build Automatically with GitHub Actions
1. Open the **Actions** tab in this repository.
2. Select **Build Goshawk OS ISO** and click **Run workflow**.
3. Once finished, download the ISO (or split `.part*` files + `rejoin-iso.sh` / `rejoin-iso.bat`) from the **Releases** tab.

### Option 2: Build Locally on Arch Linux
```bash
sudo pacman -S archiso base-devel git curl
cd apexos
chmod +x build-iso.sh
./build-iso.sh
```
The finished bootable image is written to `apexos/out/GoshawkOS-YYYY.MM.DD-x86_64.iso`.

### Live Session Credentials
- **Username:** `apex` (auto-logs into KDE Plasma 6 Wayland)
- **Password:** `apex` (passwordless `sudo` enabled in the live environment)

---

## Updating an Existing Goshawk OS Install

```bash
goshawk-update
```
Or from a downloaded release pack:
```bash
bash update-goshawk.sh
```
Preserves all `/home` files, installed pacman/AUR/Flatpak/Steam/Windows apps, and your active desktop theme and layout.

---

## Running the `goshawk-os.com` Website Locally

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:3000)
npm run dev

# Build for production
npm run build
npm start
```

Copy `.env.example` to `.env` and configure your environment variables (`SITE_URL`, R2 storage keys, SMTP, and admin credentials) before deploying to production.

---

<div align="center">
  <p>Built for <a href="https://goshawk-os.com"><strong>goshawk-os.com</strong></a></p>
</div>
