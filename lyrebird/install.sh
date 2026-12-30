#!/usr/bin/env bash
# ==============================================================================
# Lyrebird — Standalone Linux Installer (Arch, CachyOS, Ubuntu, Mint, Fedora, openSUSE)
# Installs Lyrebird Music Library & Audiophile Player (/usr/local/bin/lyrebird)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> 1/3 Checking runtime dependencies (Python 3, Mutagen audio tags, App window engine)..."
if ! command -v python3 >/dev/null 2>&1; then
  if command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --needed --noconfirm python
  elif command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update -qq && sudo apt-get install -y python3
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y python3
  elif command -v zypper >/dev/null 2>&1; then
    sudo zypper --non-interactive install python3
  else
    echo "Error: Python 3 is required to run Lyrebird." >&2
    exit 1
  fi
fi

if ! python3 -c "import mutagen" >/dev/null 2>&1; then
  echo "==> Installing Mutagen for fast FLAC/MP3/M4A/Opus tag reading & writing..."
  if command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --needed --noconfirm python-mutagen || true
  elif command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update -qq && sudo apt-get install -y python3-mutagen || true
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y python3-mutagen || true
  elif command -v zypper >/dev/null 2>&1; then
    sudo zypper --non-interactive install python3-mutagen || true
  fi
fi

# Ensure a Chromium-family desktop app shell is present for native chromeless window mode
has_app_browser() {
  for p in     /usr/lib/ungoogled-chromium/chromium     /usr/lib64/ungoogled-chromium/chromium     /usr/lib/chromium/chromium     /usr/lib64/chromium/chromium     /usr/lib64/chromium-browser/chromium-browser     /usr/lib/chromium-browser/chromium-browser     /opt/brave.com/brave/brave     /usr/lib/brave-browser/brave     /opt/google/chrome/chrome; do
    [[ -x "${p}" ]] && return 0
  done
  for b in brave brave-browser ungoogled-chromium chromium chromium-browser google-chrome google-chrome-stable vivaldi microsoft-edge; do
    command -v "${b}" >/dev/null 2>&1 && return 0
  done
  return 1
}

if ! has_app_browser; then
  echo "==> Installing Chromium engine for Lyrebird desktop window..."
  if command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --needed --noconfirm chromium || true
  elif command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update -qq && (sudo apt-get install -y chromium || sudo apt-get install -y chromium-browser) || true
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y chromium || true
  elif command -v zypper >/dev/null 2>&1; then
    sudo zypper --non-interactive install chromium || true
  fi
fi

if [[ ! -f "${SCRIPT_DIR}/web/index.html" ]]; then
  echo "Error: Lyrebird web bundle missing in ${SCRIPT_DIR}/web/." >&2
  exit 1
fi

echo "==> 2/3 Installing Lyrebird Music Library & Player..."
TARGET_USER="${SUDO_USER:-$(id -un)}"
TARGET_UID="$(id -u "${TARGET_USER}" 2>/dev/null || id -u)"
TARGET_HOME="$(getent passwd "${TARGET_USER}" | cut -d: -f6 || echo "${HOME}")"
TARGET_BUS="unix:path=/run/user/${TARGET_UID}/bus"

# Cleanly stop any previously running Lyrebird server or window so upgrades start fresh
pkill -f '/usr/local/bin/lyrebird' >/dev/null 2>&1 || true
pkill -f '/\.local/share/lyrebird/profile' >/dev/null 2>&1 || true
rm -f "${TARGET_HOME}/.local/share/lyrebird/server.json" >/dev/null 2>&1 || true

sudo rm -rf /usr/local/share/lyrebird
sudo install -d -m 755 /usr/local/share/lyrebird/web /usr/local/share/lyrebird/backend
sudo cp -r "${SCRIPT_DIR}/web/." /usr/local/share/lyrebird/web/
sudo cp -r "${SCRIPT_DIR}/backend/." /usr/local/share/lyrebird/backend/
sudo chmod -R a+rX /usr/local/share/lyrebird

sudo install -Dm755 "${SCRIPT_DIR}/bin/lyrebird" /usr/local/bin/lyrebird
sudo install -Dm644 "${SCRIPT_DIR}/desktop/lyrebird.desktop" /usr/share/applications/lyrebird.desktop

sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/pixmaps/lyrebird.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/icons/hicolor/scalable/apps/lyrebird.svg
if [[ -f "${SCRIPT_DIR}/assets/lyrebird.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/pixmaps/lyrebird.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/icons/hicolor/256x256/apps/lyrebird.png
fi

# Install theme-matched icons if Goshawk icon themes exist
for theme_dir in /usr/share/icons/Goshawk /usr/share/icons/GoshawkCoast-WhiteSur /usr/share/icons/GoshawkCoast-WhiteSur-dark; do
  if [[ -d "${theme_dir}/scalable/apps" ]]; then
    src_icon="${SCRIPT_DIR}/assets/lyrebird-goshawk.svg"
    [[ -f "${src_icon}" ]] || src_icon="${SCRIPT_DIR}/assets/lyrebird.svg"
    sudo install -Dm644 "${src_icon}" "${theme_dir}/scalable/apps/lyrebird.svg"
    if [[ "${theme_dir}" == "/usr/share/icons/Goshawk" ]]; then
      sudo install -Dm644 "${src_icon}" "${theme_dir}/scalable/apps/goshawk-lyrebird.svg"
    fi
    command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "${theme_dir}" >/dev/null 2>&1 || true
  fi
done

for prism_dir in /usr/share/icons/Goshawk-Prism "${TARGET_HOME}/.local/share/icons/Goshawk-Prism"; do
  if [[ -d "${prism_dir}/scalable/apps" && -f "${SCRIPT_DIR}/assets/lyrebird-prism.svg" ]]; then
    if [[ "${prism_dir}" == /usr/* ]]; then
      sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird-prism.svg" "${prism_dir}/scalable/apps/lyrebird.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "${prism_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "${SCRIPT_DIR}/assets/lyrebird-prism.svg" "${prism_dir}/scalable/apps/lyrebird.svg"
      chown "${TARGET_USER}:" "${prism_dir}/scalable/apps/lyrebird.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${prism_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

for hyp_dir in /usr/share/icons/Goshawk-Hyperion "${TARGET_HOME}/.local/share/icons/Goshawk-Hyperion"; do
  if [[ -d "${hyp_dir}/scalable/apps" && -f "${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" ]]; then
    if [[ "${hyp_dir}" == /usr/* ]]; then
      sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" "${hyp_dir}/scalable/apps/lyrebird.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "${hyp_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" "${hyp_dir}/scalable/apps/lyrebird.svg"
      chown "${TARGET_USER}:" "${hyp_dir}/scalable/apps/lyrebird.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${hyp_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

echo "==> 3/3 Refreshing desktop & icon caches..."
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
rm -f "${TARGET_HOME}/.cache/icon-cache.kcache" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  if [[ -n "${SUDO_USER:-}" ]]; then
    sudo -u "${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="${TARGET_BUS}" kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  else
    kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
fi

echo ""
echo "✓ Lyrebird Music Library & Player installed!"
echo "  Launch from your Application Menu (Multimedia -> Lyrebird) or run: lyrebird"
echo ""
