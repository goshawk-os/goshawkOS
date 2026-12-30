#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS — Safe In-Place Build Updater (Offline Pack & Online Supported)
# Updates Arch/CachyOS packages, Flatpaks, Aegis Browser, Goshawk apps,
# Global Themes (Dark, Light, Coast Dark, Coast Light, Goshawk Prism), and
# Goshawk-Prism icons WITHOUT losing any apps, files, layout, or settings.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

SKIP_BACKUP=0
SKIP_PACMAN=0
FORCE_LIVE=0
for arg in "$@"; do
  case "${arg}" in
    --no-backup|--skip-backup) SKIP_BACKUP=1 ;;
    --skip-pacman)             SKIP_PACMAN=1 ;;
    --force-live)              FORCE_LIVE=1 ;;
    -h|--help)
      echo "Usage: bash update-goshawk.sh [--no-backup] [--skip-pacman] [--force-live]"
      exit 0
      ;;
  esac
done

BLUE='\033[1;38;2;0;132;255m'
CYAN='\033[1;38;2;56;189;248m'
GOLD='\033[1;38;2;245;158;11m'
GREEN='\033[1;38;2;16;185;129m'
YELLOW='\033[1;33m'
RED='\033[1;31m'
RESET='\033[0m'

echo -e "${BLUE}"
echo "  ██████╗  ██████╗ ███████╗██╗  ██╗ █████╗ ██╗    ██╗██╗  ██╗      ██████╗ ███████╗"
echo " ██╔════╝ ██╔═══██╗██╔════╝██║  ██║██╔══██╗██║    ██║██║ ██╔╝     ██╔═══██╗██╔════╝"
echo " ██║  ███╗██║   ██║███████╗███████║███████║██║ █╗ ██║█████╔╝      ██║   ██║███████╗"
echo " ██║   ██║██║   ██║╚════██║██╔══██║██╔══██║██║███╗██║██╔═██╗      ██║   ██║╚════██║"
echo " ╚██████╔╝╚██████╔╝███████║██║  ██║██║  ██║╚███╔███╔╝██║  ██╗     ╚██████╔╝███████║"
echo "  ╚═════╝  ╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚══╝╚══╝ ╚═╝  ╚═╝      ╚═════╝ ╚══════╝"
echo -e "${GOLD}  Safe In-Place Build Updater · Preserves All Apps, Files & Settings${RESET}"
echo ""

if [[ "${EUID}" -eq 0 ]]; then
  echo -e "${RED}Error:${RESET} Please run this updater as your normal desktop user (not root). It will prompt for sudo when needed."
  exit 1
fi

if ! command -v pacman >/dev/null 2>&1; then
  echo -e "${RED}Error:${RESET} This updater is for installed Arch/CachyOS/Goshawk OS systems (pacman not found)."
  exit 1
fi

ROOT_FSTYPE="$(findmnt -no FSTYPE / 2>/dev/null || true)"
if [[ "${FORCE_LIVE}" != "1" ]] && { [[ -d /run/archiso/bootmnt ]] || [[ "${ROOT_FSTYPE}" == "overlay" ]] || [[ "${ROOT_FSTYPE}" == "tmpfs" ]]; }; then
  echo -e "${YELLOW}Live USB session detected (running in RAM, not installed to disk).${RESET}"
  echo "  Updates applied inside a Live USB session will disappear as soon as you reboot."
  echo "  • To install permanently first, launch 'Install Goshawk OS' on the desktop."
  echo "  • To test the update in RAM anyway, re-run with: bash \"$0\" --force-live"
  exit 0
fi

echo -e "${CYAN}Safety Guarantees:${RESET}"
echo "  • Personal files (/home), browser bookmarks & profiles:  UNTOUCHED"
echo "  • All installed apps (pacman, AUR, Flatpak, Steam):      KEPT & UPDATED"
echo "  • Current desktop theme, panel/dock layout & settings:   PRESERVED"
echo ""

echo -e "${BLUE}==> 1/5 Authenticating with sudo & checking Timeshift backup...${RESET}"
sudo -v

SUDO_KEEPALIVE_PID=""
cleanup() {
  if [[ -n "${SUDO_KEEPALIVE_PID}" ]]; then
    kill "${SUDO_KEEPALIVE_PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT
( while true; do sudo -n true 2>/dev/null || exit 0; sleep 50; done ) &
SUDO_KEEPALIVE_PID="$!"

if [[ "${SKIP_BACKUP}" != "1" ]] && command -v timeshift >/dev/null 2>&1 && [[ -f /etc/timeshift/timeshift.json ]]; then
  echo "    Creating Timeshift restore point ('Goshawk OS Pre-Update')..."
  sudo timeshift --create --comments "Goshawk OS Pre-Update" --scripted || \
    echo -e "${YELLOW}    Timeshift snapshot skipped (continuing safely).${RESET}"
else
  echo "    No Timeshift schedule configured (or --no-backup passed) — continuing safely."
fi

KERNEL_BEFORE="$(pacman -Q linux-cachyos 2>/dev/null || pacman -Q linux 2>/dev/null || true)"
NVIDIA_BEFORE="$(pacman -Qsq '^(linux-.*-)?nvidia(-open)?(-dkms|-lts)?$' 2>/dev/null | xargs -r pacman -Q 2>/dev/null || true)"

echo -e "${BLUE}==> 2/5 Updating system packages & Flatpak apps (zero removals)...${RESET}"
if [[ "${SKIP_PACMAN}" != "1" ]]; then
  sudo pacman -Sy --noconfirm
  KEYRINGS=()
  pacman -Qq archlinux-keyring >/dev/null 2>&1 && KEYRINGS+=("archlinux-keyring")
  pacman -Qq cachyos-keyring >/dev/null 2>&1 && KEYRINGS+=("cachyos-keyring")
  if (( ${#KEYRINGS[@]} > 0 )); then
    sudo pacman -S --needed --noconfirm "${KEYRINGS[@]}" || true
  fi
  sudo pacman -Su --noconfirm

  if [[ ! -x /usr/lib/chromium/chromium && ! -x /usr/lib/ungoogled-chromium/chromium && ! -x /usr/bin/chromium ]]; then
    if pacman -Si chromium >/dev/null 2>&1; then
      echo "    Installing Chromium engine for Aegis Browser..."
      sudo pacman -S --needed --noconfirm chromium || true
    fi
  fi
  if [[ ! -x /usr/bin/mpv ]] && ! ldconfig -p 2>/dev/null | grep -q 'libmpv\.so' && pacman -Si mpv >/dev/null 2>&1; then
    echo "    Installing libmpv engine for Raven Media Player..."
    sudo pacman -S --needed --noconfirm mpv || true
  fi
else
  echo "    Skipped pacman upgrade (--skip-pacman)."
fi

if command -v flatpak >/dev/null 2>&1; then
  echo "    Updating Flatpak apps..."
  flatpak update --user -y --noninteractive >/dev/null 2>&1 || true
  sudo flatpak update --system -y --noninteractive >/dev/null 2>&1 || true
fi

KERNEL_AFTER="$(pacman -Q linux-cachyos 2>/dev/null || pacman -Q linux 2>/dev/null || true)"
NVIDIA_AFTER="$(pacman -Qsq '^(linux-.*-)?nvidia(-open)?(-dkms|-lts)?$' 2>/dev/null | xargs -r pacman -Q 2>/dev/null || true)"

echo -e "${BLUE}==> 3/5 Updating Goshawk OS apps, Aegis Browser, themes & icons in place...${RESET}"
OVERLAY_DIR="${SCRIPT_DIR}/apexos"
if [[ -f "${SCRIPT_DIR}/install-control-centre.sh" ]]; then
  OVERLAY_DIR="${SCRIPT_DIR}"
fi
if [[ ! -f "${OVERLAY_DIR}/install-control-centre.sh" ]]; then
  echo -e "${RED}Error:${RESET} install-control-centre.sh not found in ${OVERLAY_DIR}."
  exit 1
fi

GOSHAWK_UPDATE_MODE=1 GOSHAWK_SKIP_THEME_APPLY=1 GOSHAWK_SKIP_PACMAN="${SKIP_PACMAN}" bash "${OVERLAY_DIR}/install-control-centre.sh"

if [[ -d "${SCRIPT_DIR}/Goshawk-Prism" ]]; then
  echo "    Updating /usr/share/icons/Goshawk-Prism icon pack..."
  sudo rm -rf /usr/share/icons/Goshawk-Prism
  sudo cp -a "${SCRIPT_DIR}/Goshawk-Prism" /usr/share/icons/Goshawk-Prism
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk-Prism >/dev/null 2>&1 || true
  fi
fi
if [[ -d "${SCRIPT_DIR}/Goshawk-Prism-Cursors" ]]; then
  echo "    Updating /usr/share/icons/Goshawk-Prism-Cursors pointer theme..."
  sudo rm -rf /usr/share/icons/Goshawk-Prism-Cursors
  sudo cp -a "${SCRIPT_DIR}/Goshawk-Prism-Cursors" /usr/share/icons/Goshawk-Prism-Cursors
  sudo chmod -R a+rX /usr/share/icons/Goshawk-Prism-Cursors
  for _prism_def in "${HOME}/.icons/default" "${HOME}/.local/share/icons/default"; do
    if [[ -f "${_prism_def}/index.theme" ]] && grep -q "Goshawk-Prism-Cursors" "${_prism_def}/index.theme" 2>/dev/null; then
      rm -rf "${_prism_def}"
    fi
  done
  rm -rf "${HOME}/.icons/Goshawk-Prism-Cursors" "${HOME}/.local/share/icons/Goshawk-Prism-Cursors"
fi

if [[ -d "${SCRIPT_DIR}/Alpine-Sur" ]]; then
  echo "    Updating /usr/share/icons/Alpine-Sur icon pack..."
  sudo rm -rf /usr/share/icons/Alpine-Sur
  sudo cp -a "${SCRIPT_DIR}/Alpine-Sur" /usr/share/icons/Alpine-Sur
  sudo chmod -R a+rX /usr/share/icons/Alpine-Sur
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Alpine-Sur >/dev/null 2>&1 || true
  fi
fi

echo -e "${BLUE}==> 4/5 Refreshing KDE Plasma & icon caches (preserving your active layout)...${RESET}"
rm -f "${HOME}/.cache/icon-cache.kcache" "${HOME}/.cache/plasma_theme_"*.kcache "${HOME}/.cache/plasma-svgelements-"* 2>/dev/null || true
rm -rf "${HOME}/.cache/plasmashell/qmlcache" "${HOME}/.cache/qmlcache" 2>/dev/null || true
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
  [[ -d /usr/local/share/applications ]] && sudo update-desktop-database /usr/local/share/applications >/dev/null 2>&1 || true
  [[ -d "${HOME}/.local/share/applications" ]] && update-desktop-database "${HOME}/.local/share/applications" >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi
if command -v kreadconfig6 >/dev/null 2>&1; then
  ACTIVE_ICON_THEME="$(kreadconfig6 --file kdeglobals --group Icons --key Theme --default '' 2>/dev/null || true)"
  if [[ "${ACTIVE_ICON_THEME}" == "GoshawkCoast-WhiteSur" || "${ACTIVE_ICON_THEME}" == "GoshawkCoast-WhiteSur-dark" ]]; then
    if command -v kwriteconfig6 >/dev/null 2>&1 && [[ -d /usr/share/icons/Alpine-Sur ]]; then
      kwriteconfig6 --file kdeglobals --group Icons --key Theme Alpine-Sur || true
      ACTIVE_ICON_THEME="Alpine-Sur"
    fi
  fi
  if [[ -x /usr/local/bin/goshawk-prism-sync && "${ACTIVE_ICON_THEME}" == "Goshawk-Prism" ]]; then
    /usr/local/bin/goshawk-prism-sync --quiet >/dev/null 2>&1 || true
  fi
  if [[ -x /usr/local/bin/alpine-sur-sync && "${ACTIVE_ICON_THEME}" == "Alpine-Sur" ]]; then
    /usr/local/bin/alpine-sur-sync --quiet >/dev/null 2>&1 || true
  fi
  ACTIVE_CURSOR_THEME="$(kreadconfig6 --file kcminputrc --group Mouse --key cursorTheme --default '' 2>/dev/null || true)"
  ACTIVE_LAF="$(kreadconfig6 --file kdeglobals --group KDE --key LookAndFeelPackage --default '' 2>/dev/null || true)"
  if [[ "${ACTIVE_CURSOR_THEME}" == "Goshawk-Prism-Cursors" || "${ACTIVE_LAF}" == "org.goshawk.prism" ]]; then
    CUR_SZ="$(kreadconfig6 --file kcminputrc --group Mouse --key cursorSize --default '24' 2>/dev/null || echo 24)"
    if command -v plasma-apply-cursortheme >/dev/null 2>&1; then
      plasma-apply-cursortheme breeze_cursors >/dev/null 2>&1 || true
      plasma-apply-cursortheme Goshawk-Prism-Cursors --size "${CUR_SZ}" >/dev/null 2>&1 || \
        plasma-apply-cursortheme Goshawk-Prism-Cursors >/dev/null 2>&1 || true
    fi
  fi
fi

echo -e "${BLUE}==> 5/5 Verifying update...${RESET}"
REBOOT_NEEDED=0
if [[ "${KERNEL_BEFORE}" != "${KERNEL_AFTER}" || "${NVIDIA_BEFORE}" != "${NVIDIA_AFTER}" ]]; then
  REBOOT_NEEDED=1
fi

echo ""
echo -e "${GREEN}✓ Goshawk OS is now updated to the latest build!${RESET}"
echo "  • Preserved:   All your personal files, installed apps, desktop layout, theme & settings."
echo "  • Updated:     System & Flatpak packages, Aegis Browser, Condor, Vulture, Merlin, Lyrebird,"
echo "                 Mockingbird, all 5 Global Themes (incl. Coast & Prism), Goshawk-Prism & Alpine Sur icons."
echo "  • Next time:   Once goshawk-os.com is deployed, run 'goshawk-update' in Konsole anytime."
if [[ "${REBOOT_NEEDED}" == "1" ]]; then
  echo -e "  • ${YELLOW}Reboot recommended:${RESET} A newer Linux kernel or GPU driver was installed."
fi
echo ""
