#!/usr/bin/env bash
set -euo pipefail

echo "==> Removing Aegis Browser..."
if [[ -x /usr/local/bin/aegis-rebrand-locales ]] && command -v python3 >/dev/null 2>&1; then
  sudo /usr/local/bin/aegis-rebrand-locales --restore || true
fi
sudo rm -f /usr/local/bin/aegis-rebrand-locales /etc/pacman.d/hooks/99-aegis-rebrand-locales.hook
sudo rm -rf /usr/local/share/aegis
sudo rm -f /usr/local/bin/aegis
sudo rm -f /usr/share/applications/aegis-browser.desktop
sudo rm -f /etc/chromium/policies/managed/aegis-zero-telemetry.json
sudo rm -f /usr/share/pixmaps/aegis.svg /usr/share/pixmaps/aegis.png /usr/share/pixmaps/aegis-browser.svg /usr/share/pixmaps/aegis-browser.png
sudo rm -f /usr/share/icons/hicolor/scalable/apps/aegis.svg /usr/share/icons/hicolor/scalable/apps/aegis-browser.svg
for sz in 16 32 48 128 256; do
  sudo rm -f "/usr/share/icons/hicolor/${sz}x${sz}/apps/aegis.png" "/usr/share/icons/hicolor/${sz}x${sz}/apps/aegis-browser.png"
done

TARGET_USER="${SUDO_USER:-$(id -un)}"
TARGET_UID="$(id -u "${TARGET_USER}" 2>/dev/null || id -u)"
TARGET_HOME="$(getent passwd "${TARGET_USER}" | cut -d: -f6 || echo "${HOME}")"
TARGET_BUS="unix:path=/run/user/${TARGET_UID}/bus"

if grep -q "Aegis Browser" "${TARGET_HOME}/.local/share/applications/chromium.desktop" 2>/dev/null; then
  rm -f "${TARGET_HOME}/.local/share/applications/chromium.desktop"
fi

if command -v python3 >/dev/null 2>&1 && [[ -f "${TARGET_HOME}/.config/kwinrulesrc" ]]; then
  python3 - "${TARGET_HOME}/.config/kwinrulesrc" <<'PY' || true
import configparser, sys
from pathlib import Path

cfg_path = Path(sys.argv[1])
rule_id = "aegis-browser-wayland-icon-rule"

class CaseConfigParser(configparser.RawConfigParser):
    def optionxform(self, optionstr):
        return optionstr

cp = CaseConfigParser(interpolation=None)
cp.read(cfg_path, encoding="utf-8")
if cp.has_section(rule_id):
    cp.remove_section(rule_id)
if cp.has_section("General"):
    rules = [r.strip() for r in cp.get("General", "rules", fallback="").split(",") if r.strip() and r.strip() != rule_id]
    cp.set("General", "rules", ",".join(rules))
    cp.set("General", "count", str(len(rules)))
with cfg_path.open("w", encoding="utf-8") as fh:
    cp.write(fh, space_around_delimiters=False)
PY
  chown "${TARGET_USER}:" "${TARGET_HOME}/.config/kwinrulesrc" 2>/dev/null || true
  if [[ -n "${SUDO_USER:-}" ]]; then
    sudo -u "${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="${TARGET_BUS}" XDG_RUNTIME_DIR="/run/user/${TARGET_UID}" \
      dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure >/dev/null 2>&1 || \
    sudo -u "${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="${TARGET_BUS}" XDG_RUNTIME_DIR="/run/user/${TARGET_UID}" \
      busctl --user call org.kde.KWin /KWin org.kde.KWin reconfigure >/dev/null 2>&1 || true
  else
    dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure >/dev/null 2>&1 || \
    busctl --user call org.kde.KWin /KWin org.kde.KWin reconfigure >/dev/null 2>&1 || true
  fi
fi

command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true

echo "==> Aegis Browser removed. Your profile in ~/.config/aegis-browser was preserved (delete manually if desired)."
