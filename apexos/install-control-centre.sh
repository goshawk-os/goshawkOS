#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS — Full Desktop, Themes, Icons & Built-in Apps Installer
# Restores native CachyOS / KDE Plasma System Settings, removes legacy
# Control Centre, MyDesktop Club, WPS Office & Proton VPN, and installs the
# Goshawk App Launcher, 4 Global Themes (Dark, Light, Coast Dark, Coast Light),
# Condor, Merlin Assistant, Vulture, Lyrebird,
# frosted-glass Kvantum / Aurorae / Konsole themes, uniform icons, and 4K wallpapers.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AIROOTFS="${SCRIPT_DIR}/airootfs"

UPDATE_MODE="${GOSHAWK_UPDATE_MODE:-0}"

echo "==> 1. Cleaning Deprecated System Assets..."
pkill -f '/usr/local/lib/apexos-control-centre/control_centre.py' >/dev/null 2>&1 || true
systemctl --user disable --now apexos-wallpaper-sync.timer >/dev/null 2>&1 || true
systemctl --user disable --now apexos-wallpaper-sync.service >/dev/null 2>&1 || true
sudo rm -rf \
  /usr/local/lib/apexos-control-centre \
  /usr/local/lib/apexos-12-settings \
  /usr/local/bin/apexos-control-centre \
  /usr/local/bin/goshawk-control-centre \
  /usr/local/bin/apexos-welcome \
  /usr/local/bin/goshawk-welcome \
  /usr/local/bin/apexos-updater \
  /usr/local/bin/goshawk-updater \
  /usr/local/bin/apexos-hide-replaced-menus \
  /usr/local/bin/mydesktop-club-app \
  /usr/local/bin/apexos-wallpaper-sync \
  /usr/local/bin/goshawk-wallpaper-sync \
  /etc/pacman.d/hooks/90-apexos-hide-replaced.hook \
  /etc/systemd/user/apexos-wallpaper-sync.timer \
  /etc/systemd/user/apexos-wallpaper-sync.service \
  /etc/systemd/user/timers.target.wants/apexos-wallpaper-sync.timer \
  /usr/share/applications/apexos-welcome.desktop \
  /usr/share/applications/apexos-updater.desktop \
  /usr/share/applications/mydesktop-club.desktop \
  /usr/share/applications/apexos-next-wallpaper.desktop \
  /usr/local/bin/kingfisher \
  /usr/local/bin/swift-writer \
  /usr/local/bin/gannet-sheets \
  /usr/local/bin/goshawk-writer \
  /usr/local/bin/goshawk-sheets \
  /usr/local/bin/goshawk-office \
  /usr/local/share/kingfisher \
  /usr/local/share/goshawk-office \
  /usr/share/applications/kingfisher.desktop \
  /usr/share/applications/goshawk-writer.desktop \
  /usr/share/applications/goshawk-sheets.desktop \
  /usr/share/pixmaps/kingfisher.svg \
  /usr/share/pixmaps/kingfisher.png \
  /usr/share/pixmaps/goshawk-writer.svg \
  /usr/share/pixmaps/goshawk-writer.png \
  /usr/share/pixmaps/goshawk-sheets.svg \
  /usr/share/pixmaps/goshawk-sheets.png \
  /usr/share/icons/hicolor/scalable/apps/kingfisher.svg \
  /usr/share/icons/hicolor/scalable/apps/goshawk-writer.svg \
  /usr/share/icons/hicolor/scalable/apps/goshawk-sheets.svg \
  /usr/share/icons/hicolor/256x256/apps/kingfisher.png \
  /usr/share/icons/hicolor/256x256/apps/goshawk-writer.png \
  /usr/share/icons/hicolor/256x256/apps/goshawk-sheets.png \
  /usr/share/plasma/look-and-feel/org.goshawk.hyperion \
  /usr/share/plasma/desktoptheme/GoshawkHyperion \
  /usr/share/color-schemes/GoshawkHyperion.colors \
  /usr/share/aurorae/themes/GoshawkHyperion \
  /usr/share/Kvantum/GoshawkHyperion \
  /usr/share/wallpapers/GoshawkHyperion
if [[ "${UPDATE_MODE}" != "1" ]]; then
  rm -f \
    "${HOME}/.config/autostart/apexos-welcome.desktop" \
    "${HOME}/Desktop/apexos-welcome.desktop" \
    "${HOME}/Desktop/mydesktop-club.desktop" \
    "${HOME}/.local/share/applications/apexos-welcome.desktop" \
    "${HOME}/.local/share/applications/mydesktop-club.desktop" \
    "${HOME}/.local/share/applications/apexos-next-wallpaper.desktop" || true
fi

echo "==> 2. Installing Launchers, Theme Switcher, Icon Normalizer & Goshawk Utilities..."
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-do-update" /usr/local/bin/apexos-do-update
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-theme-switch" /usr/local/bin/apexos-theme-switch
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-align" /usr/local/bin/apexos-align
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-normalize-icons" /usr/local/bin/apexos-normalize-icons
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-layout-switcher" /usr/local/bin/apexos-layout-switcher
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-firstboot" /usr/local/bin/apexos-firstboot
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-exe-helper" /usr/local/bin/apexos-exe-helper
if [[ -d "${AIROOTFS}/usr/local/lib/goshawk-winexec" ]]; then
  sudo install -d -m 755 /usr/local/lib/goshawk-winexec
  sudo cp -af "${AIROOTFS}/usr/local/lib/goshawk-winexec/." /usr/local/lib/goshawk-winexec/
  sudo chmod 755 /usr/local/lib/goshawk-winexec/winexec.py 2>/dev/null || true
  sudo python3 -m compileall -q /usr/local/lib/goshawk-winexec || true
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-winexec" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-winexec" /usr/local/bin/goshawk-winexec
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-wincheck" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-wincheck" /usr/local/bin/goshawk-wincheck
fi
if [[ -f "${AIROOTFS}/etc/xdg/autostart/goshawk-winexec-warmup.desktop" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/xdg/autostart/goshawk-winexec-warmup.desktop" /etc/xdg/autostart/goshawk-winexec-warmup.desktop
fi
if [[ -f "${AIROOTFS}/usr/share/kio/servicemenus/goshawk-winexec.desktop" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/kio/servicemenus/goshawk-winexec.desktop" /usr/share/kio/servicemenus/goshawk-winexec.desktop
fi
if [[ -f "${AIROOTFS}/usr/local/bin/apexos-game-launch" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-game-launch" /usr/local/bin/apexos-game-launch
fi
if [[ -d "${AIROOTFS}/usr/local/lib/vulture/goshawk_cleaner" ]]; then
  sudo rm -rf /usr/local/lib/vulture /usr/local/lib/goshawk-cleaner /usr/share/applications/goshawk-cleaner.desktop /usr/share/polkit-1/actions/org.goshawkos.cleaner.policy
  sudo install -d -m 755 /usr/local/lib/vulture/goshawk_cleaner
  sudo install -m 644 "${AIROOTFS}/usr/local/lib/vulture/goshawk_cleaner/"*.py /usr/local/lib/vulture/goshawk_cleaner/
  sudo python3 -m compileall -q /usr/local/lib/vulture || true
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/vulture" /usr/local/bin/vulture
  sudo ln -sf /usr/local/bin/vulture /usr/local/bin/goshawk-cleaner
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/vulture-helper" /usr/local/bin/vulture-helper
fi
for suite_app in merlin-assistant lyrebird condor aegis; do
  if [[ -d "${AIROOTFS}/usr/local/share/${suite_app}" && -f "${AIROOTFS}/usr/local/bin/${suite_app}" ]]; then
    sudo rm -rf "/usr/local/share/${suite_app}"
    sudo cp -a "${AIROOTFS}/usr/local/share/${suite_app}" "/usr/local/share/${suite_app}"
    sudo install -Dm755 "${AIROOTFS}/usr/local/bin/${suite_app}" "/usr/local/bin/${suite_app}"
  fi
done
if [[ -d "${AIROOTFS}/usr/local/lib/raven" ]]; then
  sudo install -d -m 755 /usr/local/lib/raven
  sudo cp -af "${AIROOTFS}/usr/local/lib/raven/." /usr/local/lib/raven/
  sudo python3 -m compileall -q /usr/local/lib/raven || true
fi
if [[ -f "${AIROOTFS}/usr/local/bin/raven" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/raven" /usr/local/bin/raven
fi
# Actively remove deprecated Kestrel Firewall from existing Goshawk OS installations
pkill -f '/usr/local/lib/kestrel/kestrel_app.py' >/dev/null 2>&1 || true
sudo systemctl disable --now kestreld.service >/dev/null 2>&1 || true
sudo rm -rf \
  /etc/systemd/system/kestreld.service \
  /etc/xdg/autostart/kestrel-tray.desktop \
  /usr/share/applications/kestrel.desktop \
  /usr/local/bin/kestrel \
  /usr/local/bin/kestreld \
  /usr/local/lib/kestrel \
  /etc/kestrel \
  /usr/share/pixmaps/kestrel.svg \
  /usr/share/icons/hicolor/scalable/status/kestrel-symbolic.svg \
  /usr/share/icons/hicolor/scalable/apps/kestrel.svg || true
sudo systemctl daemon-reload >/dev/null 2>&1 || true
if command -v nft >/dev/null 2>&1; then
  sudo nft delete table inet kestrel >/dev/null 2>&1 || true
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-prism-sync" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-prism-sync" /usr/local/bin/goshawk-prism-sync
  PS_USER="${SUDO_USER:-$(id -un)}"
  PS_HOME="$(getent passwd "${PS_USER}" 2>/dev/null | cut -d: -f6 || echo "${HOME}")"
  PS_GROUP="$(id -gn "${PS_USER}" 2>/dev/null || echo "${PS_USER}")"
  if [[ -n "${PS_HOME}" && -f "${PS_HOME}/.local/bin/goshawk-prism-sync" ]]; then
    sudo install -o "${PS_USER}" -g "${PS_GROUP}" -m 755 /usr/local/bin/goshawk-prism-sync "${PS_HOME}/.local/bin/goshawk-prism-sync" 2>/dev/null || true
  fi
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-icon-sync" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-icon-sync" /usr/local/bin/goshawk-icon-sync
  IS_USER="${SUDO_USER:-$(id -un)}"
  IS_HOME="$(getent passwd "${IS_USER}" 2>/dev/null | cut -d: -f6 || echo "${HOME}")"
  IS_GROUP="$(id -gn "${IS_USER}" 2>/dev/null || echo "${IS_USER}")"
  if [[ -n "${IS_HOME}" && -f "${IS_HOME}/.local/bin/goshawk-icon-sync" ]]; then
    sudo install -o "${IS_USER}" -g "${IS_GROUP}" -m 755 /usr/local/bin/goshawk-icon-sync "${IS_HOME}/.local/bin/goshawk-icon-sync" 2>/dev/null || true
  fi
fi
if [[ -f "${AIROOTFS}/usr/local/bin/alpine-sur-sync" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/alpine-sur-sync" /usr/local/bin/alpine-sur-sync
  AS_USER="${SUDO_USER:-$(id -un)}"
  AS_HOME="$(getent passwd "${AS_USER}" 2>/dev/null | cut -d: -f6 || echo "${HOME}")"
  AS_GROUP="$(id -gn "${AS_USER}" 2>/dev/null || echo "${AS_USER}")"
  if [[ -n "${AS_HOME}" && -f "${AS_HOME}/.local/bin/alpine-sur-sync" ]]; then
    sudo install -o "${AS_USER}" -g "${AS_GROUP}" -m 755 /usr/local/bin/alpine-sur-sync "${AS_HOME}/.local/bin/alpine-sur-sync" 2>/dev/null || true
  fi
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-update" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-update" /usr/local/bin/goshawk-update
fi
if [[ -f "${AIROOTFS}/etc/chromium/policies/managed/aegis-zero-telemetry.json" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/chromium/policies/managed/aegis-zero-telemetry.json" /etc/chromium/policies/managed/aegis-zero-telemetry.json
fi
if [[ -f "${AIROOTFS}/usr/local/bin/condor-helper" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/condor-helper" /usr/local/bin/condor-helper
fi
if [[ -f "${AIROOTFS}/usr/local/bin/condor-askpass" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/condor-askpass" /usr/local/bin/condor-askpass
fi
if [[ -f "${AIROOTFS}/etc/gamemode.ini" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/gamemode.ini" /etc/gamemode.ini
fi
if command -v python3 >/dev/null 2>&1; then
  for pydir in \
    /usr/local/lib/vulture \
    /usr/local/lib/raven \
    /usr/local/lib/goshawk-settings \
    /usr/local/lib/mockingbird \
    /usr/local/lib/goshawk-winexec \
    /usr/local/share/condor/backend \
    /usr/local/share/merlin-assistant/backend \
    /usr/local/share/lyrebird/backend; do
    [[ -d "${pydir}" ]] && sudo python3 -m compileall -q "${pydir}" >/dev/null 2>&1 || true
  done
fi
if [[ -x /usr/local/bin/merlin-assistant ]]; then
  sudo rm -rf /usr/local/share/goshawk-assistant /usr/share/applications/goshawk-assistant.desktop
  sudo ln -sf /usr/local/bin/merlin-assistant /usr/local/bin/goshawk-assistant
fi

# Create convenient goshawk-* CLI symlinks alongside backward-compatible apexos-* commands
for cmd in do-update theme-switch align normalize-icons layout-switcher exe-helper game-launch; do
  if [[ -x "/usr/local/bin/apexos-${cmd}" ]]; then
    sudo ln -sf "/usr/local/bin/apexos-${cmd}" "/usr/local/bin/goshawk-${cmd}"
  fi
done

# Remove any legacy ApexOS 12 / prototype side-project binaries & themes
sudo rm -rf \
  /usr/local/bin/apexos-12-settings \
  /usr/local/bin/apexos-12-switch \
  /usr/local/bin/apexos-12-align \
  /usr/local/bin/apexos-12-normalize-icons \
  /usr/share/plasma/plasmoids/org.apexos.12.startmenu \
  /usr/share/plasma/desktoptheme/ApexOS12Dark \
  /usr/share/plasma/desktoptheme/ApexOS12Light \
  /usr/share/plasma/look-and-feel/org.apexos.12-dark \
  /usr/share/plasma/look-and-feel/org.apexos.12-light \
  /usr/share/plasma/look-and-feel/org.apexos.alt-dark \
  /usr/share/plasma/look-and-feel/org.apexos.alt-light \
  /usr/share/color-schemes/ApexOS12Dark.colors \
  /usr/share/color-schemes/ApexOS12Light.colors \
  /usr/share/aurorae/themes/ApexOS12Dark \
  /usr/share/aurorae/themes/ApexOS12Light \
  /usr/share/konsole/ApexOS12Dark.profile \
  /usr/share/konsole/ApexOS12Dark.colorscheme \
  /usr/share/konsole/ApexOS12Light.profile \
  /usr/share/konsole/ApexOS12Light.colorscheme \
  /usr/share/wallpapers/ApexOS12Dark \
  /usr/share/wallpapers/ApexOS12Light \
  /usr/share/wallpapers/ApexOSAltDark \
  /usr/share/wallpapers/ApexOSAltLight \
  /usr/share/wallpapers/ApexOS \
  /usr/share/icons/Goshawk-12 \
  /usr/share/icons/Goshawk-Squircle \
  /usr/share/Kvantum/ApexOS12Dark \
  /usr/share/Kvantum/ApexOS12Light \
  /usr/share/pixmaps/apexos-launcher-white.png \
  /usr/share/pixmaps/apexos-launcher-white.svg
rm -rf \
  "${HOME}/.local/share/icons/Goshawk-Squircle" \
  "${HOME}/.icons/ApexOS-Squircle" \
  "${HOME}/.local/share/icons/Goshawk-12" \
  "${HOME}/.local/share/applications/apexos-welcome.desktop" || true

echo "==> 3. Installing Goshawk App Launcher, Global Themes, Rounded Styles, Aurorae, Konsole & 4K Wallpapers..."
sudo install -d \
  /usr/share/plasma/plasmoids \
  /usr/share/plasma/desktoptheme \
  /usr/share/plasma/look-and-feel \
  /usr/share/color-schemes \
  /usr/share/aurorae/themes \
  /usr/share/konsole \
  /usr/share/wallpapers \
  /usr/share/icons

# App Launcher, Goshawk System Menu (Coast top bar), Goshawk App Grid (Launchpad) & Dock Task Manager plasmoids
sudo rm -rf /usr/share/plasma/plasmoids/org.apexos.startmenu
sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.apexos.startmenu" /usr/share/plasma/plasmoids/
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.coastmenu" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.coastmenu
  sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.coastmenu" /usr/share/plasma/plasmoids/
fi
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.launchpad" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.launchpad
  sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.launchpad" /usr/share/plasma/plasmoids/
fi
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.docktasks" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.docktasks
  sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.docktasks" /usr/share/plasma/plasmoids/
fi
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowtitle" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.windowtitle
  sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowtitle" /usr/share/plasma/plasmoids/
fi
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowsstart" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.windowsstart
  sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowsstart" /usr/share/plasma/plasmoids/
fi

# Color Schemes
for cs in ApexOSDark.colors ApexOSLight.colors GoshawkCoastDark.colors GoshawkCoastLight.colors GoshawkPrism.colors; do
  if [[ -f "${AIROOTFS}/usr/share/color-schemes/${cs}" ]]; then
    sudo install -m 644 "${AIROOTFS}/usr/share/color-schemes/${cs}" /usr/share/color-schemes/
  fi
done

# Rounded Frosted-Glass Plasma Styles
for dt in ApexOSDark ApexOSLight GoshawkCoastDark GoshawkCoastLight GoshawkPrism; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" ]]; then
    sudo rm -rf "/usr/share/plasma/desktoptheme/${dt}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" "/usr/share/plasma/desktoptheme/${dt}"
  fi
done

# Global Themes (Dark, Light, Coast Dark, Coast Light, Goshawk Prism)
for theme_id in org.apexos.dark org.apexos.light org.apexos.coast-dark org.apexos.coast-light org.goshawk.prism; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/look-and-feel/${theme_id}" ]]; then
    sudo rm -rf "/usr/share/plasma/look-and-feel/${theme_id}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/look-and-feel/${theme_id}" "/usr/share/plasma/look-and-feel/${theme_id}"
  fi
done

# Gap-free Aurorae Window Decorations
for au in ApexOSDark ApexOSLight GoshawkCoastDark GoshawkCoastLight GoshawkPrism; do
  if [[ -d "${AIROOTFS}/usr/share/aurorae/themes/${au}" ]]; then
    sudo rm -rf "/usr/share/aurorae/themes/${au}"
    sudo cp -a "${AIROOTFS}/usr/share/aurorae/themes/${au}" "/usr/share/aurorae/themes/${au}"
  fi
done

# Goshawk Coast & Prism Kvantum Themes (Dolphin & System Settings translucent glass skinning)
sudo install -d /usr/share/Kvantum
for kv in GoshawkCoastDark GoshawkCoastLight GoshawkPrism; do
  if [[ -d "${AIROOTFS}/usr/share/Kvantum/${kv}" ]]; then
    sudo rm -rf "/usr/share/Kvantum/${kv}"
    sudo cp -a "${AIROOTFS}/usr/share/Kvantum/${kv}" "/usr/share/Kvantum/${kv}"
  fi
done

# Frosted-Glass Konsole Profiles & Color Schemes
sudo install -m 644 "${AIROOTFS}/usr/share/konsole/"* /usr/share/konsole/

# 4K Bloom, Coast & Prism Wallpapers
for wp in ApexOSDark ApexOSLight GoshawkCoastDark GoshawkCoastLight GoshawkPrism; do
  if [[ -d "${AIROOTFS}/usr/share/wallpapers/${wp}" ]]; then
    sudo rm -rf "/usr/share/wallpapers/${wp}"
    sudo cp -a "${AIROOTFS}/usr/share/wallpapers/${wp}" "/usr/share/wallpapers/${wp}"
  fi
done

# Kvantum Frosted-Glass Blur Engine (Dolphin & Qt6 apps)
if ! command -v kvantummanager >/dev/null 2>&1 && command -v pacman >/dev/null 2>&1; then
  echo "    Installing Kvantum Qt6 blur theme engine..."
  sudo pacman -S --needed --noconfirm kvantum || true
fi
if [[ -d /usr/share/Kvantum ]] && command -v python3 >/dev/null 2>&1; then
  sudo python3 - <<'PY' || true
import configparser, pathlib, re, shutil
import xml.etree.ElementTree as ET

root = pathlib.Path("/usr/share/Kvantum")
specs = [
    (
        "ApexOSDark",
        ["KvGnomeDark", "KvArcDark", "KvMojave", "KvFlat", "KvDefault"],
        26,
        "#18191c",
        {
            "window.color": "#18191c",
            "inactive.window.color": "#18191c",
            "base.color": "#1c1d20",
            "inactive.base.color": "#1c1d20",
            "alt.base.color": "#222428",
            "button.color": "#2b2c30",
            "highlight.color": "#0078d4",
            "inactive.highlight.color": "#2b4b6b",
            "text.color": "#ffffff",
            "window.text.color": "#ffffff",
            "button.text.color": "#ffffff",
            "highlight.text.color": "#ffffff",
        },
    ),
    (
        "ApexOSLight",
        ["KvGnome", "KvArc", "KvMojaveLight", "KvFlatLight", "KvDefault"],
        26,
        "#c6c4be",
        {
            "window.color": "#c6c4be",
            "inactive.window.color": "#bebcb6",
            "base.color": "#d2d0ca",
            "inactive.base.color": "#cccac4",
            "alt.base.color": "#cac8c2",
            "button.color": "#dad8d2",
            "highlight.color": "#2b506e",
            "inactive.highlight.color": "#aec0cf",
            "text.color": "#181a1e",
            "inactive.text.color": "#3e4249",
            "window.text.color": "#181a1e",
            "inactive.window.text.color": "#3e4249",
            "button.text.color": "#181a1e",
            "disabled.text.color": "#585c64",
            "highlight.text.color": "#f2f1ee",
        },
    ),
]

def patch_window_svg(svg_path: pathlib.Path, win_hex: str) -> None:
    try:
        raw = svg_path.read_text(encoding="utf-8")
        for prefix, uri in re.findall(r'xmlns(?::([a-zA-Z0-9_-]+))?="([^"]+)"', raw):
            ET.register_namespace(prefix, uri)
        tree = ET.parse(svg_path)
        svg_root = tree.getroot()
        target_ids = {"window-normal", "window-normal-inactive", "window-active", "window-inactive"}
        changed = False
        for el in svg_root.iter():
            if el.attrib.get("id") in target_ids:
                for node in [el] + list(el.iter()):
                    tag = node.tag.split("}")[-1]
                    if tag in ("rect", "path", "polygon"):
                        style = node.attrib.get("style", "")
                        if style:
                            style = re.sub(r"fill:[^;]+;?", "", style)
                            style = re.sub(r"fill-opacity:[^;]+;?", "", style)
                            style = re.sub(r"(?<![a-zA-Z-])opacity:[^;]+;?", "", style)
                            style = style.rstrip(";")
                            node.attrib["style"] = (style + ";" if style else "") + f"fill:{win_hex};fill-opacity:1;opacity:1"
                        else:
                            node.attrib["fill"] = win_hex
                            node.attrib["fill-opacity"] = "1"
                            node.attrib["opacity"] = "1"
                        changed = True
        if changed:
            tree.write(svg_path, encoding="utf-8", xml_declaration=True)
    except Exception:
        pass

for target_name, candidates, opacity_drop, win_hex, palette in specs:
    src_dir = None
    src_name = ""
    for cand in candidates:
        d = root / cand
        if (d / f"{cand}.svg").is_file() and (d / f"{cand}.kvconfig").is_file():
            src_dir = d
            src_name = cand
            break
    if src_dir is None:
        continue
    dst_dir = root / target_name
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst_svg = dst_dir / f"{target_name}.svg"
    shutil.copyfile(src_dir / f"{src_name}.svg", dst_svg)
    patch_window_svg(dst_svg, win_hex)

    cfg = configparser.ConfigParser(interpolation=None)
    cfg.optionxform = str
    cfg.read(src_dir / f"{src_name}.kvconfig", encoding="utf-8")

    if cfg.has_section("General"):
        cfg.remove_section("General")
    if not cfg.has_section("%General"):
        cfg.add_section("%General")
    cfg.set("%General", "composite", "true")
    cfg.set("%General", "translucent_windows", "true")
    cfg.set("%General", "blurring", "true")
    cfg.set("%General", "popup_blurring", "true")
    cfg.set("%General", "reduce_window_opacity", str(opacity_drop))
    cfg.set("%General", "reduce_menu_opacity", "14")
    cfg.set("%General", "opaque", "kscreenlocker,kwin,plasmashell")
    cfg.set("%General", "animate_states", "false")
    cfg.set("%General", "no_window_pattern", "true")
    cfg.set("%General", "toolbar_interior_spacing", "0")
    cfg.set("%General", "merge_menubar_with_toolbar", "true")
    cfg.set("%General", "layout_margin", "3")

    if not cfg.has_section("GeneralColors"):
        cfg.add_section("GeneralColors")
    for k, v in palette.items():
        cfg.set("GeneralColors", k, v)

    if target_name == "ApexOSLight":
        for sec in cfg.sections():
            if sec in ("%General", "GeneralColors", "Hacks", "MenuItem", "HeaderSection"):
                continue
            for opt in ("text.normal.color", "text.focus.color", "text.press.color", "text.toggle.color"):
                if cfg.has_option(sec, opt):
                    val = cfg.get(sec, opt).strip().lower()
                    if val in ("white", "#fff", "#ffffff") or val.startswith("#f") or val.startswith("#e") or val.startswith("#d"):
                        cfg.set(sec, opt, "#1c1e22")

    if not cfg.has_section("Window"):
        cfg.add_section("Window")
    cfg.set("Window", "interior", "true")
    cfg.set("Window", "frame", "false")
    for side in ("top", "bottom", "left", "right"):
        cfg.set("Window", f"frame.{side}", "0")

    for sec in ("Toolbar", "MenuBar", "Dock", "DockTitle"):
        if not cfg.has_section(sec):
            cfg.add_section(sec)
        cfg.set(sec, "frame", "false")
        cfg.set(sec, "interior", "false")
        for side in ("top", "bottom", "left", "right"):
            cfg.set(sec, f"frame.{side}", "0")
        cfg.set(sec, "frame.expansion", "0")

    if not cfg.has_section("Hacks"):
        cfg.add_section("Hacks")
    cfg.set("Hacks", "transparent_dolphin_view", "false")
    cfg.set("Hacks", "blur_translucent", "true")
    cfg.set("Hacks", "blur_only_active_window", "false")
    cfg.set("Hacks", "transparent_ktitle_label", "true")
    cfg.set("Hacks", "transparent_menutitle", "true")
    cfg.set("Hacks", "respect_darkness", "true")

    with (dst_dir / f"{target_name}.kvconfig").open("w", encoding="utf-8") as fh:
        cfg.write(fh, space_around_delimiters=False)
PY
  if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" ]]; then
    sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" /usr/local/bin/goshawk-build-coast-kvantum
    sudo /usr/local/bin/goshawk-build-coast-kvantum || true
  fi
fi

echo "==> 4. Installing Goshawk OS Identity, Icon Theme, Logos, Polkit Policy & Desktop Entries..."
# System identity (/etc/os-release & KDE About Distro)
if [[ -f "${AIROOTFS}/etc/os-release" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/os-release" /etc/os-release
fi
if [[ -f "${AIROOTFS}/etc/xdg/kcm-about-distrorc" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/xdg/kcm-about-distrorc" /etc/xdg/kcm-about-distrorc
fi

# Goshawk OS logos (pixmaps + hicolor + Plymouth boot splash)
sudo rm -f \
  /usr/share/pixmaps/apexos-welcome-icon.svg \
  /usr/share/icons/hicolor/scalable/apps/apexos-launcher-white.svg \
  /usr/share/icons/hicolor/scalable/apps/apexos-welcome-icon.svg || true
for px in apexos-logo.png apexos-welcome-icon.png aegis.svg aegis.png raven.svg condor.svg condor.png vulture.svg vulture.png merlin-assistant.svg merlin-assistant.png lyrebird.svg lyrebird.png; do
  if [[ -f "${AIROOTFS}/usr/share/pixmaps/${px}" ]]; then
    sudo install -Dm644 "${AIROOTFS}/usr/share/pixmaps/${px}" "/usr/share/pixmaps/${px}"
  fi
done
if [[ -f "${AIROOTFS}/usr/share/plymouth/themes/apexos/splash.png" && -d /usr/share/plymouth/themes/apexos ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/plymouth/themes/apexos/splash.png" /usr/share/plymouth/themes/apexos/splash.png
fi
if [[ -d "${AIROOTFS}/usr/share/icons/hicolor" ]]; then
  sudo cp -af "${AIROOTFS}/usr/share/icons/hicolor/." /usr/share/icons/hicolor/
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
  fi
fi

# Uniform Goshawk OS Icon Theme (includes colored squircle start-button.png & falcon emblem)
if [[ -d "${AIROOTFS}/usr/share/icons/Goshawk" ]]; then
  sudo rm -rf /usr/share/icons/Goshawk
  sudo cp -a "${AIROOTFS}/usr/share/icons/Goshawk" /usr/share/icons/Goshawk
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
  fi
fi

# Goshawk Prism Neon Icon Pack & Integrated Prism Pointer Theme
if [[ -d "${AIROOTFS}/usr/share/icons/Goshawk-Prism" ]]; then
  sudo rm -rf /usr/share/icons/Goshawk-Prism
  sudo cp -a "${AIROOTFS}/usr/share/icons/Goshawk-Prism" /usr/share/icons/Goshawk-Prism
  sudo chmod -R a+rX /usr/share/icons/Goshawk-Prism
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk-Prism >/dev/null 2>&1 || true
  fi
fi
if [[ -d "${AIROOTFS}/usr/share/icons/Goshawk-Prism-Cursors" ]]; then
  sudo rm -rf /usr/share/icons/Goshawk-Prism-Cursors
  sudo cp -a "${AIROOTFS}/usr/share/icons/Goshawk-Prism-Cursors" /usr/share/icons/Goshawk-Prism-Cursors
  sudo chmod -R a+rX /usr/share/icons/Goshawk-Prism-Cursors
  # Remove any stale user-local shadowing copy or legacy ~/.icons/default fallback for Prism cursors
  for _prism_def in "${HOME}/.icons/default" "${HOME}/.local/share/icons/default"; do
    if [[ -f "${_prism_def}/index.theme" ]] && grep -q "Goshawk-Prism-Cursors" "${_prism_def}/index.theme" 2>/dev/null; then
      rm -rf "${_prism_def}"
    fi
  done
  rm -rf "${HOME}/.icons/Goshawk-Prism-Cursors" "${HOME}/.local/share/icons/Goshawk-Prism-Cursors"
fi

# Alpine Sur Symbol-Only Icon Pack (replaces removed Goshawk Coast / WhiteSur icons)
sudo rm -rf \
  /usr/share/icons/GoshawkCoast-WhiteSur \
  /usr/share/icons/GoshawkCoast-WhiteSur-dark \
  /usr/share/applications/goshawk-coast-light-sync.desktop \
  /usr/share/applications/goshawk-coast-dark-sync.desktop
rm -rf \
  "${HOME}/.local/share/icons/GoshawkCoast-WhiteSur" \
  "${HOME}/.local/share/icons/GoshawkCoast-WhiteSur-dark" \
  "${HOME}/.local/share/applications/goshawk-coast-light-sync.desktop" \
  "${HOME}/.local/share/applications/goshawk-coast-dark-sync.desktop" || true

if [[ -d "${AIROOTFS}/usr/share/icons/Alpine-Sur" ]]; then
  sudo rm -rf /usr/share/icons/Alpine-Sur
  sudo cp -a "${AIROOTFS}/usr/share/icons/Alpine-Sur" /usr/share/icons/Alpine-Sur
  sudo chmod -R a+rX /usr/share/icons/Alpine-Sur
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Alpine-Sur >/dev/null 2>&1 || true
  fi
fi

sudo install -Dm644 "${AIROOTFS}/usr/share/polkit-1/actions/org.apexos.updater.policy" /usr/share/polkit-1/actions/org.apexos.updater.policy
sudo install -Dm644 "${AIROOTFS}/usr/share/applications/apexos-exe-helper.desktop" /usr/share/applications/apexos-exe-helper.desktop
if [[ "${UPDATE_MODE}" != "1" ]]; then
  # Remove any legacy Goshawk Finder install and ensure Dolphin is default file manager
  sudo rm -rf /usr/local/lib/goshawk-finder /usr/local/bin/goshawk-finder /usr/local/bin/goshawk-filemanager1 /usr/share/applications/goshawk-finder.desktop
  rm -f "${HOME}/.local/share/dbus-1/services/org.freedesktop.FileManager1.service" 2>/dev/null || true
  pkill -f '/usr/local/bin/goshawk-filemanager1' >/dev/null 2>&1 || true
  command -v xdg-mime >/dev/null 2>&1 && xdg-mime default org.kde.dolphin.desktop inode/directory >/dev/null 2>&1 || true
fi

for dfile in aegis-browser.desktop raven.desktop condor.desktop vulture.desktop merlin-assistant.desktop lyrebird.desktop goshawk-settings.desktop mockingbird.desktop mockingbird-windows-start.desktop goshawk-prism-sync.desktop goshawk-icons-sync.desktop alpine-sur-sync.desktop goshawk-recovery.desktop; do
  if [[ -f "${AIROOTFS}/usr/share/applications/${dfile}" ]]; then
    sudo install -Dm644 "${AIROOTFS}/usr/share/applications/${dfile}" "/usr/share/applications/${dfile}"
  fi
done
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-recovery" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-recovery" /usr/local/bin/goshawk-recovery
fi
if [[ -f "${AIROOTFS}/etc/pacman.d/hooks/95-goshawk-boot-sync.hook" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/pacman.d/hooks/95-goshawk-boot-sync.hook" /etc/pacman.d/hooks/95-goshawk-boot-sync.hook
fi
# Remove obsolete Goshawk Windows Mode files and flooded launcher entries (preserving user .qcow2 disks)
pkill -f 'goshawk-winmode/winmode_app.py' >/dev/null 2>&1 || true
pkill -f 'goshawk-winmode/winapp_handler.py' >/dev/null 2>&1 || true
sudo rm -rf /usr/local/lib/goshawk-winmode /usr/local/bin/goshawk-winmode /usr/local/bin/goshawk-winapp-handler \
  /usr/share/applications/goshawk-winmode*.desktop /usr/share/applications/goshawk-winapp-handler.desktop 2>/dev/null || true
MB_USER="${SUDO_USER:-$(id -un)}"
MB_HOME="$(getent passwd "${MB_USER}" 2>/dev/null | cut -d: -f6 || echo "${HOME}")"
if [[ -n "${MB_HOME}" ]]; then
  rm -rf "${MB_HOME}/.local/lib/goshawk-winmode" "${MB_HOME}/.local/bin/goshawk-winmode" "${MB_HOME}/.local/bin/goshawk-winapp-handler" \
    "${MB_HOME}/.local/share/applications"/goshawk-winmode*.desktop "${MB_HOME}/.local/share/applications"/goshawk-winapp-*.desktop \
    "${MB_HOME}/.config/autostart"/goshawk-winmode*.desktop 2>/dev/null || true
fi

if [[ -d "${AIROOTFS}/usr/local/lib/mockingbird" ]]; then
  sudo install -d /usr/local/lib/mockingbird
  sudo cp -af "${AIROOTFS}/usr/local/lib/mockingbird/." /usr/local/lib/mockingbird/
  sudo chmod 755 /usr/local/lib/mockingbird/*.py 2>/dev/null || true
  sudo rm -rf /usr/local/lib/mockingbird/__pycache__
fi
for mbbin in mockingbird mockingbird-windows-start; do
  if [[ -f "${AIROOTFS}/usr/local/bin/${mbbin}" ]]; then
    sudo install -Dm755 "${AIROOTFS}/usr/local/bin/${mbbin}" "/usr/local/bin/${mbbin}"
  fi
done
if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowsstart" ]]; then
  sudo rm -rf /usr/share/plasma/plasmoids/org.goshawk.windowsstart
  sudo install -d /usr/share/plasma/plasmoids/org.goshawk.windowsstart
  sudo cp -af "${AIROOTFS}/usr/share/plasma/plasmoids/org.goshawk.windowsstart/." /usr/share/plasma/plasmoids/org.goshawk.windowsstart/
fi
if [[ -d "${AIROOTFS}/usr/local/lib/goshawk-settings" ]]; then
  sudo install -d /usr/local/lib/goshawk-settings
  sudo cp -af "${AIROOTFS}/usr/local/lib/goshawk-settings/." /usr/local/lib/goshawk-settings/
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-settings" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-settings" /usr/local/bin/goshawk-settings
fi

# Install stability-safe Goshawk OS performance drop-ins (kernel, GPU, audio limits, DNS cache, journald cap, makepkg)
if [[ -f "${AIROOTFS}/etc/sysctl.d/99-apexos-gaming.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/sysctl.d/99-apexos-gaming.conf" /etc/sysctl.d/99-apexos-gaming.conf
  sudo sysctl --system >/dev/null 2>&1 || true
fi
if [[ -f "${AIROOTFS}/etc/modprobe.d/nvidia-apexos.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/modprobe.d/nvidia-apexos.conf" /etc/modprobe.d/nvidia-apexos.conf
fi
if [[ -f "${AIROOTFS}/etc/security/limits.d/99-apexos-gamemode.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/security/limits.d/99-apexos-gamemode.conf" /etc/security/limits.d/99-apexos-gamemode.conf
fi
if [[ -f "${AIROOTFS}/etc/systemd/journald.conf.d/00-goshawk.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/systemd/journald.conf.d/00-goshawk.conf" /etc/systemd/journald.conf.d/00-goshawk.conf
fi
if [[ -f "${AIROOTFS}/etc/makepkg.conf.d/goshawk-perf.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/makepkg.conf.d/goshawk-perf.conf" /etc/makepkg.conf.d/goshawk-perf.conf
fi
if [[ -f "${AIROOTFS}/etc/systemd/resolved.conf.d/10-goshawk-cache.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/systemd/resolved.conf.d/10-goshawk-cache.conf" /etc/systemd/resolved.conf.d/10-goshawk-cache.conf
fi
if [[ -f "${AIROOTFS}/etc/NetworkManager/conf.d/10-goshawk-dns.conf" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/NetworkManager/conf.d/10-goshawk-dns.conf" /etc/NetworkManager/conf.d/10-goshawk-dns.conf
fi
if command -v systemctl >/dev/null 2>&1; then
  sudo systemctl enable --now systemd-resolved.service >/dev/null 2>&1 || true
  sudo systemctl reload-or-restart NetworkManager.service >/dev/null 2>&1 || true
  sudo systemctl disable --now NetworkManager-wait-online.service >/dev/null 2>&1 || true
  sudo systemctl mask NetworkManager-wait-online.service >/dev/null 2>&1 || true
fi
if [[ -f "${AIROOTFS}/usr/share/polkit-1/actions/org.goshawkos.vulture.policy" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/polkit-1/actions/org.goshawkos.vulture.policy" /usr/share/polkit-1/actions/org.goshawkos.vulture.policy
fi
if [[ -f "${AIROOTFS}/usr/share/polkit-1/actions/org.goshawkos.condor.policy" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/polkit-1/actions/org.goshawkos.condor.policy" /usr/share/polkit-1/actions/org.goshawkos.condor.policy
fi

# Install coloured Goshawk OS Fastfetch logo & config (system-wide + current user)
if [[ -f "${AIROOTFS}/usr/share/apexos/fastfetch-logo.txt" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/apexos/fastfetch-logo.txt" /usr/share/apexos/fastfetch-logo.txt
fi
if [[ -f "${AIROOTFS}/etc/skel/.config/fastfetch/config.jsonc" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/skel/.config/fastfetch/config.jsonc" /etc/skel/.config/fastfetch/config.jsonc
  sudo install -Dm644 "${AIROOTFS}/etc/skel/.config/fastfetch/config.jsonc" /etc/xdg/fastfetch/config.jsonc
  if [[ "${UPDATE_MODE}" != "1" || ! -f "${HOME}/.config/fastfetch/config.jsonc" ]]; then
    install -Dm644 "${AIROOTFS}/etc/skel/.config/fastfetch/config.jsonc" "${HOME}/.config/fastfetch/config.jsonc"
  fi
fi

echo "==> 5. Refreshing System Settings Entries & Core Dependencies..."
for visible_app in systemsettings.desktop org.kde.systemsettings.desktop org.kde.discover.desktop org.kde.kinfocenter.desktop timeshift-gtk.desktop gufw.desktop; do
  sudo rm -f "/usr/local/share/applications/${visible_app}"
  if [[ "${UPDATE_MODE}" != "1" ]]; then
    rm -f "${HOME}/.local/share/applications/${visible_app}" || true
  fi
  if [[ -f "/usr/share/applications/${visible_app}" ]]; then
    sudo sed -i '/^NoDisplay=true$/d' "/usr/share/applications/${visible_app}" || true
  fi
done
# Ensure internal KDE URL handlers & legacy aliases stay hidden so Discover & System Settings never appear twice in All Apps
for internal_alias in org.kde.discover.urlhandler.desktop kdesystemsettings.desktop; do
  if [[ -f "/usr/share/applications/${internal_alias}" ]] && ! grep -qi '^NoDisplay=true' "/usr/share/applications/${internal_alias}"; then
    sudo sed -i '/^\[Desktop Entry\]/a NoDisplay=true' "/usr/share/applications/${internal_alias}" || true
  fi
done

if [[ "${GOSHAWK_SKIP_PACMAN:-0}" != "1" ]] && command -v pacman >/dev/null 2>&1; then
  sudo pacman -S --needed --noconfirm \
    systemsettings \
    kinfocenter \
    sddm-kcm \
    print-manager \
    plasma-firewall \
    discover \
    flatpak-kcm \
    papirus-icon-theme \
    kio-extras \
    kdegraphics-thumbnailers \
    kimageformats \
    qt6-imageformats \
    ffmpegthumbs \
    wine-mono \
    wine-gecko \
    winetricks \
    cabextract \
    icoutils \
    vkd3d \
    lib32-vkd3d \
    lib32-libcups \
    samba \
    mpv \
    paru \
    base-devel || true
fi

# Enable live image & media thumbnail previews in Dolphin (system skel + current user)
if [[ -f "${AIROOTFS}/etc/skel/.config/dolphinrc" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/skel/.config/dolphinrc" /etc/skel/.config/dolphinrc
fi
if [[ -f "${AIROOTFS}/etc/skel/.local/share/dolphin/view_properties/global/.directory" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/skel/.local/share/dolphin/view_properties/global/.directory" /etc/skel/.local/share/dolphin/view_properties/global/.directory
fi
KWC_DOLPHIN="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
if [[ -n "${KWC_DOLPHIN}" ]]; then
  "${KWC_DOLPHIN}" --file dolphinrc --group General --key GlobalViewProps true || true
  "${KWC_DOLPHIN}" --file dolphinrc --group IconsMode --key PreviewSize 96 || true
  "${KWC_DOLPHIN}" --file dolphinrc --group DetailsMode --key PreviewSize 32 || true
  "${KWC_DOLPHIN}" --file dolphinrc --group CompactMode --key PreviewSize 32 || true
  "${KWC_DOLPHIN}" --file dolphinrc --group PreviewSettings --key Plugins "appimagethumbnail,audiothumbnail,blenderthumbnail,comicbookthumbnail,cursorthumbnail,directorythumbnail,djvuthumbnail,ebookthumbnail,exrthumbnail,ffmpegthumbs,fontthumbnail,imagethumbnail,jpegthumbnail,kraorathumbnail,opendocumentthumbnail,pdfthumbnail,rawthumbnail,svgthumbnail,windowsexethumbnail,windowsimagethumbnail" || true
  mkdir -p "${HOME}/.local/share/dolphin/view_properties/global"
  "${KWC_DOLPHIN}" --file "${HOME}/.local/share/dolphin/view_properties/global/.directory" --group Dolphin --key PreviewsShown true || true
  "${KWC_DOLPHIN}" --file "${HOME}/.local/share/dolphin/view_properties/global/.directory" --group Dolphin --key Version 4 || true
  if [[ -d "${HOME}/.local/share/dolphin/view_properties/local" ]]; then
    find "${HOME}/.local/share/dolphin/view_properties/local" -name '.directory' -type f -exec sed -i 's/^PreviewsShown=false$/PreviewsShown=true/' {} + 2>/dev/null || true
  fi
fi

if [[ "${UPDATE_MODE}" != "1" ]]; then
  # Rebind Super+I (Meta+I) to native KDE System Settings
  KWC="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
  if [[ -n "${KWC}" ]]; then
    "${KWC}" --file kglobalshortcutsrc --group "services" --group "apexos-welcome.desktop" --key "_launch" --delete || true
    "${KWC}" --file kglobalshortcutsrc --group "services" --group "systemsettings.desktop" --key "_launch" "Meta+I" || true
  fi

  # Remove deprecated WPS Office & Proton VPN packages on fresh overlay migration
  if command -v pacman >/dev/null 2>&1; then
    REMOVE_PKGS=()
    for pkg in wps-office ttf-wps-fonts libtiff5 proton-vpn-gtk-app; do
      if pacman -Qi "${pkg}" >/dev/null 2>&1; then
        REMOVE_PKGS+=("${pkg}")
      fi
    done
    if (( ${#REMOVE_PKGS[@]} > 0 )); then
      echo "    Removing deprecated packages: ${REMOVE_PKGS[*]}..."
      sudo pacman -Rns --noconfirm "${REMOVE_PKGS[@]}" || true
    fi
  fi

  # Remove stale entries from Plasma Kickoff's cached favorites database
  KACT_DB="${HOME}/.local/share/kactivitymanagerd/resources/database"
  if [[ -f "${KACT_DB}" ]] && command -v python3 >/dev/null 2>&1; then
    python3 -c "
import sqlite3
c = sqlite3.connect('${KACT_DB}')
for bad in ('apexos-welcome.desktop', 'apexos-updater.desktop', 'wps-office-wps.desktop', 'proton.vpn.app.gtk.desktop', 'mydesktop-club.desktop', 'apexos-next-wallpaper.desktop', 'kingfisher.desktop', 'goshawk-writer.desktop', 'goshawk-sheets.desktop'):
    c.execute(\"DELETE FROM ResourceLink WHERE targettedResource LIKE ?\", (f'%{bad}%',))
c.commit()
c.close()
" >/dev/null 2>&1 || true
  fi
fi

echo "==> 6. Refreshing Desktop Cache & Applying Goshawk OS Theme..."
# Hide underlying Chromium & mpv engines from menus, Open With & standalone CLI (always open Aegis / Raven)
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-hide-engines" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-hide-engines" /usr/local/bin/goshawk-hide-engines
fi
if [[ -f "${AIROOTFS}/etc/pacman.d/hooks/goshawk-hide-engines.hook" ]]; then
  sudo install -Dm644 "${AIROOTFS}/etc/pacman.d/hooks/goshawk-hide-engines.hook" /etc/pacman.d/hooks/goshawk-hide-engines.hook
fi
if [[ -x /usr/local/bin/goshawk-hide-engines ]]; then
  sudo /usr/local/bin/goshawk-hide-engines || true
fi

mkdir -p "${HOME}/.local/share/applications"
cat > "${HOME}/.local/share/applications/chromium.desktop" <<'HIDEEOF'
[Desktop Entry]
Type=Application
Name=Chromium
Hidden=true
NoDisplay=true
HIDEEOF
cat > "${HOME}/.local/share/applications/mpv.desktop" <<'HIDEEOF'
[Desktop Entry]
Type=Application
Name=mpv Media Player
Hidden=true
NoDisplay=true
HIDEEOF

rm -f \
  "${HOME}/.local/share/applications/aegis-browser.desktop" \
  "${HOME}/.local/share/icons/Goshawk/scalable/apps/aegis.svg" \
  "${HOME}/.local/share/icons/Goshawk/scalable/apps/aegis-browser.svg" \
  "${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true

# 2) Ensure KWin Window Rule maps Chromium's Wayland app_id cleanly to aegis-browser.desktop
if command -v python3 >/dev/null 2>&1; then
  python3 - "${HOME}/.config/kwinrulesrc" <<'PY' || true
import configparser, sys
from pathlib import Path

cfg_path = Path(sys.argv[1])
rule_id = "aegis-browser-wayland-icon-rule"

class CaseConfigParser(configparser.RawConfigParser):
    def optionxform(self, optionstr):
        return optionstr

cp = CaseConfigParser(interpolation=None)
if cfg_path.is_file():
    try:
        cp.read(cfg_path, encoding="utf-8")
    except Exception:
        pass

if not cp.has_section("General"):
    cp.add_section("General")

rules = [r.strip() for r in cp.get("General", "rules", fallback="").split(",") if r.strip()]
if rule_id not in rules:
    rules.append(rule_id)
cp.set("General", "rules", ",".join(rules))
cp.set("General", "count", str(len(rules)))

if not cp.has_section(rule_id):
    cp.add_section(rule_id)
cp.set(rule_id, "Description", "Aegis Browser Dock & Task Manager Icon")
cp.set(rule_id, "desktopfile", "aegis-browser")
cp.set(rule_id, "desktopfilerule", "2")
cp.set(rule_id, "wmclass", "chromium")
cp.set(rule_id, "wmclasscomplete", "false")
cp.set(rule_id, "wmclassmatch", "2")
if cp.has_option(rule_id, "types"):
    cp.remove_option(rule_id, "types")

cfg_path.parent.mkdir(parents=True, exist_ok=True)
with cfg_path.open("w", encoding="utf-8") as fh:
    cp.write(fh, space_around_delimiters=False)
PY
fi

if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications || true
  [[ -d /usr/local/share/applications ]] && sudo update-desktop-database /usr/local/share/applications || true
  [[ -d "${HOME}/.local/share/applications" ]] && update-desktop-database "${HOME}/.local/share/applications" || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi
if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  if command -v dbus-send >/dev/null 2>&1; then
    dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure >/dev/null 2>&1 || true
  elif command -v busctl >/dev/null 2>&1; then
    busctl --user call org.kde.KWin /KWin org.kde.KWin reconfigure >/dev/null 2>&1 || true
  elif command -v qdbus6 >/dev/null 2>&1; then
    qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
  fi
fi

if [[ "${GOSHAWK_SKIP_THEME_APPLY:-0}" != "1" && -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  CUR_MODE="dark"
  if command -v kreadconfig6 >/dev/null 2>&1; then
    CUR_LAF="$(kreadconfig6 --file kdeglobals --group KDE --key LookAndFeelPackage --default '')"
    case "${CUR_LAF}" in
      org.apexos.light|org.apexos.12-light) CUR_MODE="light" ;;
      org.apexos.coast-dark)                CUR_MODE="coast-dark" ;;
      org.apexos.coast-light)               CUR_MODE="coast-light" ;;
      org.goshawk.prism)                    CUR_MODE="prism" ;;
      *)                                    CUR_MODE="dark" ;;
    esac
  fi
  if [[ "${CUR_MODE}" != "prism" ]]; then
    /usr/local/bin/apexos-theme-switch "${CUR_MODE}" --reset-layout || true
  fi
fi

echo ""
echo "✓ Goshawk OS desktop updated!"
echo "  Quick commands:"
echo "    condor                             # Open Condor App Manager & Uninstaller"
echo "    systemsettings                     # Open native System Settings (or press Super+I)"
echo "    goshawk-theme-switch dark          # Goshawk Dark"
echo "    goshawk-theme-switch light         # Goshawk Light (Soft Dove)"
echo "    goshawk-theme-switch coast-dark    # Goshawk Coast Dark (macOS-style + System Menu + App Grid)"
echo "    goshawk-theme-switch coast-light   # Goshawk Coast Light (macOS-style + System Menu + App Grid)"
echo "    goshawk-theme-switch center|left   # Align taskbar App Launcher"
