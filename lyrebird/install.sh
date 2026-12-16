#!/usr/bin/env bash
# ==============================================================================
# Lyrebird — Standalone Music Library & Player Installer for Goshawk OS
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Installing Lyrebird Music Library & Player..."

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to run Lyrebird." >&2
  exit 1
fi

if [[ ! -f "${SCRIPT_DIR}/web/index.html" ]]; then
  echo "Lyrebird web bundle missing in ${SCRIPT_DIR}/web/." >&2
  exit 1
fi

if ! python3 -c "import mutagen" >/dev/null 2>&1; then
  if command -v pacman >/dev/null 2>&1; then
    echo "==> Installing python-mutagen for fast audio tag reading & writing..."
    sudo pacman -S --needed --noconfirm python-mutagen >/dev/null 2>&1 || true
  fi
fi

# Cleanly stop any previously running Lyrebird server or window so upgrades start fresh
pkill -f '/usr/local/bin/lyrebird' >/dev/null 2>&1 || true
pkill -f '/\.local/share/lyrebird/profile' >/dev/null 2>&1 || true
rm -f "${HOME}/.local/share/lyrebird/server.json" >/dev/null 2>&1 || true

sudo rm -rf /usr/local/share/lyrebird
sudo install -d -m 755 /usr/local/share/lyrebird/web /usr/local/share/lyrebird/backend
sudo cp -r "${SCRIPT_DIR}/web/." /usr/local/share/lyrebird/web/
sudo cp -r "${SCRIPT_DIR}/backend/." /usr/local/share/lyrebird/backend/

sudo install -Dm755 "${SCRIPT_DIR}/bin/lyrebird" /usr/local/bin/lyrebird
sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/pixmaps/lyrebird.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/icons/hicolor/scalable/apps/lyrebird.svg
if [[ -f "${SCRIPT_DIR}/assets/lyrebird.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/pixmaps/lyrebird.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/icons/hicolor/256x256/apps/lyrebird.png
fi

for theme_dir in \
  /usr/share/icons/Goshawk \
  /usr/share/icons/GoshawkCoast-WhiteSur \
  /usr/share/icons/GoshawkCoast-WhiteSur-dark; do
  if [[ -d "${theme_dir}" ]]; then
    sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" "${theme_dir}/scalable/apps/lyrebird.svg"
    if [[ "${theme_dir}" == "/usr/share/icons/Goshawk" ]]; then
      sudo install -Dm644 "${SCRIPT_DIR}/assets/lyrebird.svg" "${theme_dir}/scalable/apps/goshawk-lyrebird.svg"
    fi
    if command -v gtk-update-icon-cache >/dev/null 2>&1; then
      sudo gtk-update-icon-cache -f -t "${theme_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

sudo install -Dm644 "${SCRIPT_DIR}/desktop/lyrebird.desktop" /usr/share/applications/lyrebird.desktop

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
rm -f "${HOME}/.cache/icon-cache.kcache" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Lyrebird is installed! Open it from your Start menu (Multimedia -> Lyrebird) or run: lyrebird"
