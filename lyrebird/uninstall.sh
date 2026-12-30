#!/usr/bin/env bash
set -euo pipefail
echo "==> Uninstalling Lyrebird Music Library & Player..."
pkill -f '/usr/local/bin/lyrebird' >/dev/null 2>&1 || true
sudo rm -rf /usr/local/share/lyrebird /usr/local/bin/lyrebird /usr/share/applications/lyrebird.desktop
sudo rm -f /usr/share/pixmaps/lyrebird.svg /usr/share/pixmaps/lyrebird.png   /usr/share/icons/hicolor/scalable/apps/lyrebird.svg   /usr/share/icons/hicolor/256x256/apps/lyrebird.png
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
echo "✓ Lyrebird uninstalled (your music library database in ~/.local/share/lyrebird was preserved)."
