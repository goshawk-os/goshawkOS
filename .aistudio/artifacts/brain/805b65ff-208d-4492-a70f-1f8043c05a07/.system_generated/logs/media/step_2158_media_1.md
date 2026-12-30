Assumptions: this is a current Arch-based x86_64 profile; the requested Windows-migration helper is supplied as a small, opt-in data-copy tool and does not attempt to import Windows system files. Arch package availability and archiso hook details can vary over time.

```bash
# profiledef.sh
#!/usr/bin/env bash
iso_name="nexora"
iso_label="NEXORA_$(date +%Y%m)"
iso_publisher="Nexora Project <https://github.com/nexora-linux>"
iso_application="Nexora Linux Live/Install Environment"
iso_version="$(date +%Y.%m.%d)"
install_dir="nexora"
buildmodes=('iso')
bootmodes=('uefi.grub')
arch="x86_64"
pacman_conf="pacman.conf"
airootfs_image_type="squashfs"
airootfs_image_tool_options=('-comp' 'xz' '-Xbcj' 'x86' '-b' '1M')
file_permissions=(
  ["/usr/local/bin/nexora-gpu-setup"]="0:0:755"
  ["/usr/local/bin/nexora-windows-migration"]="0:0:755"
  ["/etc/sddm.conf.d/10-nexora.conf"]="0:0:644"
  ["/etc/skel/.config/plasma-org.kde.plasma.desktop-appletsrc"]="0:0:644"
  ["/etc/skel/.config/kwinrc"]="0:0:644"
)
```

```text
# packages.x86_64
# KDE Plasma is a package group; archiso installs group members from the sync databases.
# Keep the group name here for profile readability; install its packages via the explicit list below.
plasma
plasma-wayland-session
sddm
nvidia-dkms
nvidia-utils
nvidia-open
mesa
vulkan-radeon
vulkan-tools
linux-firmware
zram-generator
wine
lutris
protonup-qt
firefox
konsole
dolphin
xorg-server
xorg-xwayland
networkmanager
sudo
git
base
linux
linux-headers
grub
efibootmgr
os-prober
plymouth
```

```ini
# airootfs/etc/systemd/zram-generator.conf
[zram0]
zram-size = min(ram / 2, 8192)
compression-algorithm = zstd
swap-priority = 100
```

```ini
# airootfs/etc/sddm.conf.d/10-nexora.conf
[Theme]
Current=breeze
CursorTheme=Breeze_Snow

[General]
DisplayServer=wayland
GreeterEnvironment=QT_WAYLAND_SHELL_INTEGRATION=layer-shell

[Users]
MinimumUid=1000
MaximumUid=60000
```

```ini
# airootfs/etc/skel/.config/kwinrc
[Windows]
Placement=Centered
BorderlessMaximizedWindows=true
```

```ini
# airootfs/etc/skel/.config/plasma-org.kde.plasma.desktop-appletsrc
[ActionPlugins][0]
MiddleButton;NoModifier=org.kde.paste
RightButton;NoModifier=org.kde.contextmenu

[Containments][1]
activityId=
formfactor=2
immutability=1
lastScreen=0
location=4
plugin=org.kde.panel
wallpaperplugin=org.kde.image

[Containments][1][Applets][2]
immutability=1
plugin=org.kde.plasma.kickoff

[Containments][1][Applets][2][Configuration]
PreloadWeight=100
PopupHeight=600
PopupWidth=700

[Containments][1][Applets][3]
immutability=1
plugin=org.kde.plasma.icontasks

[Containments][1][Applets][3][Configuration]
Launchers=applications:org.kde.dolphin.desktop,applications:org.kde.konsole.desktop,applications:firefox.desktop

[Containments][1][Applets][4]
immutability=1
plugin=org.kde.plasma.marginsseparator

[Containments][1][Applets][5]
immutability=1
plugin=org.kde.plasma.systemtray

[Containments][1][Applets][6]
immutability=1
plugin=org.kde.plasma.digitalclock

[Containments][1][General]
AppletOrder=2;3;4;5;6

[Containments][1][Wallpaper][org.kde.image][General]
FillMode=2
Image=そこで
```

```text
# airootfs/etc/skel/.config/kdeglobals
[General]
ColorScheme=Breeze
Name=Nexora
TerminalApplication=konsole
TerminalService=org.kde.konsole.desktop

[ KDE ]
LookAndFeelPackage=org.kde.breeze.desktop
```

```ini
# airootfs/etc/sddm.conf.d/20-nexora-theme.conf
[Theme]
CursorSize=24
Font= Noto Sans,10,-1,5,50,0,0,0,0,0
ThemeDir=/usr/share/sddm/themes
```

```bash
# airootfs/usr/local/bin/nexora-gpu-setup
#!/usr/bin/env bash
set -Eeuo pipefail

# Installs a GPU driver stack based on PCI vendor IDs. Run as root after networking
# and package repositories are configured. This intentionally does not remove drivers.
if [[ ${EUID} -ne 0 ]]; then
  echo "Run with sudo or as root." >&2
  exit 1
fi

if ! command -v pacman >/dev/null 2>&1; then
  echo "pacman is unavailable; this script is intended for Nexora/Arch." >&2
  exit 1
fi

mapfile -t vendors < <(lspci -nn 2>/dev/null | sed -nE 's/.*\[([0-9a-fA-F]{4}):[0-9a-fA-F]{4}\].*/\1/p' | tr '[:upper:]' '[:lower:]' | sort -u)

has_vendor() {
  printf '%s\n' "${vendors[@]}" | grep -Fxq "$1"
}

packages=(mesa vulkan-tools)

if has_vendor 10de; then
  # nvidia-open supports supported Turing-and-newer GPUs; nvidia-dkms is included
  # for compatibility with older NVIDIA hardware on the standard Arch kernel.
  packages+=(nvidia-dkms nvidia-utils nvidia-open)
fi

if has_vendor 1002; then
  packages+=(vulkan-radeon)
fi

if has_vendor 8086; then
  packages+=(vulkan-intel)
fi

printf 'Detected PCI vendors: %s\n' "${vendors[*]:-none}"
printf 'Installing: %s\n' "${packages[*]}"
pacman -Syu --needed --noconfirm "${packages[@]}"

echo "GPU driver setup complete. Reboot if a kernel module was installed."
```

```bash
# airootfs/usr/local/bin/nexora-windows-migration
#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage:
  nexora-windows-migration list
  nexora-windows-migration copy SOURCE_MOUNTPOINT DESTINATION_DIRECTORY

Lists mounted Windows volumes, or copies common personal-data folders from a
mounted Windows user profile into a destination directory. It does not import
Windows applications, registry settings, credentials, or system files.
EOF
}

if [[ $# -lt 1 ]]; then
  usage >&2
  exit 2
fi

case "$1" in
  list)
    lsblk -o NAME,FSTYPE,LABEL,SIZE,MOUNTPOINTS
    ;;
  copy)
    if [[ $# -ne 3 ]]; then
      usage >&2
      exit 2
    fi

    source_root="${2%/}"
    destination="${3%/}"

    if [[ ! -d "$source_root" ]]; then
      echo "Source mount point does not exist: $source_root" >&2
      exit 1
    fi

    if [[ ! -d "$destination" ]]; then
      echo "Destination directory does not exist: $destination" >&2
      exit 1
    fi

    profile=""
    for candidate in "$source_root"/Users/* "$source_root"/user/*; do
      [[ -d "$candidate" ]] || continue
      [[ -d "$candidate/Desktop" || -d "$candidate/Documents" || -d "$candidate/Downloads" ]] || continue
      profile="$candidate"
      break
    done

    if [[ -z "$profile" ]]; then
      echo "Could not find a Windows user profile under $source_root/Users or $source_root/user." >&2
      exit 1
    fi

    mkdir -p "$destination"/{Desktop,Documents,Downloads,Pictures,Music,Videos}
    for folder in Desktop Documents Downloads Pictures Music Videos; do
      if [[ -d "$profile/$folder" ]]; then
        rsync -aH --info=progress2 "$profile/$folder/" "$destination/$folder/"
      fi
    done

    printf 'Copied personal folders from %s to %s\n' "$profile" "$destination"
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac
```

```ini
# pacman.conf
[options]
HoldPkg     = pacman glibc
Architecture = auto
Color
ParallelDownloads = 5
CheckSpace
SigLevel    = Required DatabaseOptional
LocalFileSigLevel = Optional

[core]
Include = /etc/pacman.d/mirrorlist

[extra]
Include = /etc/pacman.d/mirrorlist

[multilib]
Include = /etc/pacman.d/mirrorlist
```

```cfg
# efiboot/loader/entries/nexora.conf
title   Nexora Linux
linux   /%INSTALL_DIR%/vmlinuz-linux
initrd  /%INSTALL_DIR%/initramfs-linux.img
options archisobasedir=%INSTALL_DIR% archisosearchuuid=%UUID% quiet splash
```

```cfg
# efiboot/grub/grub.cfg
set default=0
set timeout=5
set timeout_style=menu

insmod all_video
insmod gfxterm
insmod png
insmod part_gpt
insmod fat
insmod iso9660

set gfxmode=auto
set gfxpayload=keep
terminal_output gfxterm

if [ -f ($root)/boot/grub/themes/nexora/theme.txt ]; then
  set theme=($root)/boot/grub/themes/nexora/theme.txt
fi

menuentry "Nexora Linux (x86_64, UEFI)" {
  search --no-floppy --set=root --label NEXORA_*
  linux /%INSTALL_DIR%/vmlinuz-linux archisobasedir=%INSTALL_DIR% archisosearchuuid=%UUID% quiet splash
  initrd /%INSTALL_DIR%/initramfs-linux.img
}

menuentry "Nexora Linux (fallback initramfs)" {
  search --no-floppy --set=root --label NEXORA_*
  linux /%INSTALL_DIR%/vmlinuz-linux archisobasedir=%INSTALL_DIR% archisosearchuuid=%UUID% quiet splash
  initrd /%INSTALL_DIR%/initramfs-linux-fallback.img
}
```

```text
# efiboot/grub/themes/nexora/theme.txt
title-text: "Nexora"
desktop-image: "background.png"
desktop-color: "#101820"
title-color: "#e8f1f5"
title-font: "DejaVu Sans Bold 24"
message-color: "#c5d1d8"
message-font: "DejaVu Sans 12"
terminal-box: "terminal_box_*.png"
terminal-font: "DejaVu Sans Mono 12"
terminal-left: "10%"
terminal-top: "20%"
terminal-width: "80%"
terminal-height: "60%"
+ boot_menu {
  left = 20%
  top = 30%
  width = 60%
  height = 45%
  item_font = "DejaVu Sans 14"
  item_color = "#c5d1d8"
  selected_item_color = "#ffffff"
  item_height = 36
  item_padding = 8
  item_spacing = 4
}
```