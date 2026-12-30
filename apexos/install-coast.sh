#!/usr/bin/env bash
# ==============================================================================
# Goshawk Coast (Dark & Light) — Standalone Live OS Test Installer
# Installs ONLY Goshawk Coast Dark/Light themes, Aurorae left circular window
# controls, Kvantum frosted Dolphin/Settings styles, 4K Coast wallpapers,
# Goshawk System Menu (org.goshawk.coastmenu), Goshawk App Grid (org.goshawk.launchpad),
# and the updated theme switcher — without touching your installed apps or GameMode.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AIROOTFS="${SCRIPT_DIR}/airootfs"
if [[ ! -d "${AIROOTFS}" && -d "${SCRIPT_DIR}/usr" ]]; then
  AIROOTFS="${SCRIPT_DIR}"
fi

if [[ ! -d "${AIROOTFS}/usr" ]]; then
  echo "Error: Could not locate Goshawk Coast files next to install-coast.sh." >&2
  exit 1
fi

VARIANT="${1:-coast-dark}"
case "${VARIANT}" in
  coast-dark|dark|macos|macos-dark)   VARIANT="coast-dark" ;;
  coast-light|light|macos-light)      VARIANT="coast-light" ;;
  *)                                  VARIANT="coast-dark" ;;
esac

echo "==> Installing Goshawk Coast Dark & Light, Goshawk System Menu & App Grid..."

sudo install -d \
  /usr/share/plasma/plasmoids \
  /usr/share/plasma/desktoptheme \
  /usr/share/plasma/look-and-feel \
  /usr/share/color-schemes \
  /usr/share/aurorae/themes \
  /usr/share/Kvantum \
  /usr/share/wallpapers \
  /usr/share/icons/Goshawk

# 1. Plasmoids: Goshawk System Menu (top-left), Active Window Title, App Grid & Dock Task Manager
for pid in org.goshawk.coastmenu org.goshawk.launchpad org.goshawk.windowtitle org.goshawk.docktasks; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/${pid}" ]]; then
    sudo rm -rf "/usr/share/plasma/plasmoids/${pid}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/${pid}" "/usr/share/plasma/plasmoids/${pid}"
  fi
done

# 2. Color Schemes
for cs in GoshawkCoastDark.colors GoshawkCoastLight.colors; do
  if [[ -f "${AIROOTFS}/usr/share/color-schemes/${cs}" ]]; then
    sudo install -m 644 "${AIROOTFS}/usr/share/color-schemes/${cs}" "/usr/share/color-schemes/${cs}"
  fi
done

# 3. Plasma Desktop Themes
for dt in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" ]]; then
    sudo rm -rf "/usr/share/plasma/desktoptheme/${dt}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" "/usr/share/plasma/desktoptheme/${dt}"
  fi
done

# 4. Global Themes (Look-and-Feel) & remove deprecated Goshawk Alt themes
sudo rm -rf \
  /usr/share/plasma/look-and-feel/org.apexos.alt-dark \
  /usr/share/plasma/look-and-feel/org.apexos.alt-light \
  /usr/share/wallpapers/ApexOSAltDark \
  /usr/share/wallpapers/ApexOSAltLight 2>/dev/null || true
for laf in org.apexos.coast-dark org.apexos.coast-light; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/look-and-feel/${laf}" ]]; then
    sudo rm -rf "/usr/share/plasma/look-and-feel/${laf}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/look-and-feel/${laf}" "/usr/share/plasma/look-and-feel/${laf}"
  fi
done

# 5. Aurorae Window Decorations (left coral/amber/emerald buttons + centered title)
for au in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/aurorae/themes/${au}" ]]; then
    sudo rm -rf "/usr/share/aurorae/themes/${au}"
    sudo cp -a "${AIROOTFS}/usr/share/aurorae/themes/${au}" "/usr/share/aurorae/themes/${au}"
  fi
done

# 6. Kvantum Qt6 App Skinning (full macOS Mojave-based frosted glass for Dolphin & Qt6 apps)
for kv in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/Kvantum/${kv}" ]]; then
    sudo rm -rf "/usr/share/Kvantum/${kv}"
    sudo cp -a "${AIROOTFS}/usr/share/Kvantum/${kv}" "/usr/share/Kvantum/${kv}"
  fi
done
if ! command -v kvantummanager >/dev/null 2>&1 && command -v pacman >/dev/null 2>&1; then
  echo "==> Installing Kvantum Qt6 theme engine..."
  sudo pacman -S --needed --noconfirm kvantum || true
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" /usr/local/bin/goshawk-build-coast-kvantum
  sudo /usr/local/bin/goshawk-build-coast-kvantum || true
fi

# 7. 4K Coastal Wallpapers & App Grid Icon
for wp in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/wallpapers/${wp}" ]]; then
    sudo rm -rf "/usr/share/wallpapers/${wp}"
    sudo cp -a "${AIROOTFS}/usr/share/wallpapers/${wp}" "/usr/share/wallpapers/${wp}"
  fi
done
if [[ -f "${AIROOTFS}/usr/share/icons/Goshawk/launchpad-grid.svg" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/icons/Goshawk/launchpad-grid.svg" /usr/share/icons/Goshawk/launchpad-grid.svg
fi
if [[ -f "${AIROOTFS}/usr/share/icons/Goshawk/start-button-emblem.png" && ! -f /usr/share/icons/Goshawk/start-button-emblem.png ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/icons/Goshawk/start-button-emblem.png" /usr/share/icons/Goshawk/start-button-emblem.png
fi
if [[ -d "${AIROOTFS}/usr/share/icons/Goshawk/scalable/apps" ]]; then
  sudo install -d /usr/share/icons/Goshawk/scalable/apps
  sudo cp -af "${AIROOTFS}/usr/share/icons/Goshawk/scalable/apps/." /usr/share/icons/Goshawk/scalable/apps/
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
  fi
fi

# 7b. Alpine Sur Symbol-Only Icon Pack (default icon theme for Coast Dark & Coast Light)
sudo rm -rf \
  /usr/share/icons/GoshawkCoast-WhiteSur \
  /usr/share/icons/GoshawkCoast-WhiteSur-dark \
  /usr/share/applications/goshawk-coast-light-sync.desktop \
  /usr/share/applications/goshawk-coast-dark-sync.desktop
if [[ -d "${AIROOTFS}/usr/share/icons/Alpine-Sur" ]]; then
  sudo rm -rf /usr/share/icons/Alpine-Sur
  sudo cp -a "${AIROOTFS}/usr/share/icons/Alpine-Sur" /usr/share/icons/Alpine-Sur
  sudo chmod -R a+rX /usr/share/icons/Alpine-Sur
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Alpine-Sur >/dev/null 2>&1 || true
  fi
fi

# Ensure Goshawk built-in app .desktop entries use theme icon names (not hardcoded pixmaps) so Alpine Sur icons apply cleanly
for pair in "lyrebird.desktop:lyrebird" "condor.desktop:condor" "merlin-assistant.desktop:merlin-assistant" "vulture.desktop:vulture"; do
  d_name="${pair%%:*}"
  i_name="${pair##*:}"
  if [[ -f "/usr/share/applications/${d_name}" ]]; then
    sudo sed -i "0,/^Icon=.*/s|^Icon=.*|Icon=${i_name}|" "/usr/share/applications/${d_name}" || true
  fi
  if [[ -f "${HOME}/.local/share/applications/${d_name}" ]]; then
    sed -i "0,/^Icon=.*/s|^Icon=.*|Icon=${i_name}|" "${HOME}/.local/share/applications/${d_name}" || true
  fi
done

# 8. Native Coast Apps: Goshawk Settings (Dolphin is the default file manager across all themes)
sudo rm -rf /usr/local/lib/goshawk-finder /usr/local/bin/goshawk-finder /usr/local/bin/goshawk-filemanager1 /usr/share/applications/goshawk-finder.desktop
rm -f "${HOME}/.local/share/dbus-1/services/org.freedesktop.FileManager1.service" 2>/dev/null || true
pkill -f '/usr/local/bin/goshawk-filemanager1' >/dev/null 2>&1 || true
command -v xdg-mime >/dev/null 2>&1 && xdg-mime default org.kde.dolphin.desktop inode/directory >/dev/null 2>&1 || true

sudo install -d /usr/local/lib/goshawk-settings /usr/share/applications
if [[ -d "${AIROOTFS}/usr/local/lib/goshawk-settings" ]]; then
  sudo cp -af "${AIROOTFS}/usr/local/lib/goshawk-settings/." /usr/local/lib/goshawk-settings/
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-settings" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-settings" /usr/local/bin/goshawk-settings
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-icon-sync" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-icon-sync" /usr/local/bin/goshawk-icon-sync
fi
if [[ -f "${AIROOTFS}/usr/local/bin/alpine-sur-sync" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/alpine-sur-sync" /usr/local/bin/alpine-sur-sync
fi
for dfile in goshawk-settings.desktop goshawk-icons-sync.desktop alpine-sur-sync.desktop; do
  if [[ -f "${AIROOTFS}/usr/share/applications/${dfile}" ]]; then
    sudo install -Dm644 "${AIROOTFS}/usr/share/applications/${dfile}" "/usr/share/applications/${dfile}"
  fi
done
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi

# 9. Updated Theme & Layout Switchers
if [[ -f "${AIROOTFS}/usr/local/bin/apexos-theme-switch" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-theme-switch" /usr/local/bin/apexos-theme-switch
  sudo ln -sf /usr/local/bin/apexos-theme-switch /usr/local/bin/goshawk-theme-switch
fi
if [[ -f "${AIROOTFS}/usr/local/bin/apexos-layout-switcher" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-layout-switcher" /usr/local/bin/apexos-layout-switcher
  sudo ln -sf /usr/local/bin/apexos-layout-switcher /usr/local/bin/goshawk-layout-switcher
fi

# 9. Refresh Plasma SVG & QML bytecode caches and apply Coast layout
rm -rf "${HOME}/.cache/plasmashell/qmlcache" "${HOME}/.cache/qmlcache" 2>/dev/null || true
rm -f "${HOME}/.cache/plasma_theme_"*.kcache "${HOME}/.cache/plasma-svgelements-"* 2>/dev/null || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  echo "==> Applying ${VARIANT}..."
  /usr/local/bin/apexos-theme-switch "${VARIANT}" --reset-layout
fi

echo ""
echo "✓ Goshawk Coast installed and applied!"
echo "  Switch anytime:"
echo "    goshawk-theme-switch coast-dark   # Goshawk Coast Dark"
echo "    goshawk-theme-switch coast-light  # Goshawk Coast Light"
echo "    goshawk-theme-switch dark         # Back to Goshawk Dark"
echo "    goshawk-theme-switch light        # Back to Goshawk Light"
