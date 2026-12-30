#!/usr/bin/env bash
# ==============================================================================
# Aegis Browser — Standalone Installer for Goshawk OS & Linux
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKIP_POLICY=0
for arg in "$@"; do
  [[ "${arg}" == "--no-system-policy" ]] && SKIP_POLICY=1
done

echo "==> Installing Aegis Browser (Zero-Telemetry + Neon Obsidian Shield)..."

# Ensure the underlying web engine is installed
if ! command -v ungoogled-chromium >/dev/null 2>&1 && ! command -v chromium >/dev/null 2>&1 && ! command -v chromium-browser >/dev/null 2>&1; then
  echo "==> Installing Aegis web engine..."
  if command -v pacman >/dev/null 2>&1; then
    if ! sudo pacman -S --needed --noconfirm chromium; then
      echo "==> Clearing cached engine package and refreshing pacman keyrings..."
      sudo rm -f /var/cache/pacman/pkg/chromium-*.pkg.tar.*
      if pacman -Qi cachyos-keyring >/dev/null 2>&1; then
        sudo pacman -Sy --noconfirm archlinux-keyring cachyos-keyring || true
      else
        sudo pacman -Sy --noconfirm archlinux-keyring || true
      fi
      sudo pacman -S --needed --noconfirm chromium || sudo pacman -S --needed --noconfirm extra/chromium
    fi
  elif command -v dnf >/dev/null 2>&1; then
    sudo dnf install -y chromium
  elif command -v zypper >/dev/null 2>&1; then
    sudo zypper --non-interactive install chromium
  elif command -v apt-get >/dev/null 2>&1; then
    sudo apt-get update && sudo apt-get install -y chromium || sudo apt-get install -y chromium-browser
  else
    echo "Please install 'chromium' or 'ungoogled-chromium' using your package manager, then run 'aegis'." >&2
  fi
fi

# Install runtime files
sudo rm -rf /usr/local/share/aegis
sudo install -d -m 755 /usr/local/share/aegis/extensions /usr/local/share/aegis/policies /usr/local/share/aegis/assets
sudo cp -r "${SCRIPT_DIR}/extensions/." /usr/local/share/aegis/extensions/
sudo cp -r "${SCRIPT_DIR}/policies/." /usr/local/share/aegis/policies/
sudo cp -r "${SCRIPT_DIR}/assets/." /usr/local/share/aegis/assets/
sudo chmod -R a+rX /usr/local/share/aegis

# Install launcher binary & in-browser UI locale rebrander
sudo install -Dm755 "${SCRIPT_DIR}/bin/aegis" /usr/local/bin/aegis
if [[ -f "${SCRIPT_DIR}/bin/aegis-rebrand-locales" ]]; then
  sudo install -Dm755 "${SCRIPT_DIR}/bin/aegis-rebrand-locales" /usr/local/bin/aegis-rebrand-locales
  if command -v python3 >/dev/null 2>&1; then
    sudo /usr/local/bin/aegis-rebrand-locales || true
  fi
  # Keep Aegis UI branding intact automatically after engine updates on Arch/CachyOS/Goshawk OS
  if command -v pacman >/dev/null 2>&1; then
    sudo install -d -m 755 /etc/pacman.d/hooks
    sudo tee /etc/pacman.d/hooks/99-aegis-rebrand-locales.hook >/dev/null <<'HOOK'
[Trigger]
Operation = Install
Operation = Upgrade
Type = Package
Target = chromium
Target = ungoogled-chromium

[Action]
Description = Applying Aegis Browser UI branding to web engine locales...
When = PostTransaction
Exec = /usr/local/bin/aegis-rebrand-locales
HOOK
  fi
fi

# Install zero-telemetry managed policy (optional skip via --no-system-policy)
if [[ "${SKIP_POLICY}" -eq 0 ]]; then
  sudo install -d -m 755 /etc/chromium/policies/managed
  sudo install -Dm644 "${SCRIPT_DIR}/policies/aegis-zero-telemetry.json" /etc/chromium/policies/managed/aegis-zero-telemetry.json
fi

# Install Neon Aegis icon across hicolor, pixmaps, and all installed Goshawk icon themes
sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis.svg" /usr/share/pixmaps/aegis.svg
sudo ln -sf aegis.svg /usr/share/pixmaps/aegis-browser.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis.svg" /usr/share/icons/hicolor/scalable/apps/aegis.svg
sudo ln -sf aegis.svg /usr/share/icons/hicolor/scalable/apps/aegis-browser.svg

if [[ -f "${SCRIPT_DIR}/assets/aegis.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis.png" /usr/share/pixmaps/aegis.png
  sudo ln -sf aegis.png /usr/share/pixmaps/aegis-browser.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis.png" /usr/share/icons/hicolor/256x256/apps/aegis.png
  sudo ln -sf aegis.png /usr/share/icons/hicolor/256x256/apps/aegis-browser.png
fi

for sz in 16 32 48 128; do
  if [[ -f "${SCRIPT_DIR}/extensions/aegis-shield/icons/aegis-${sz}.png" ]]; then
    sudo install -Dm644 "${SCRIPT_DIR}/extensions/aegis-shield/icons/aegis-${sz}.png" "/usr/share/icons/hicolor/${sz}x${sz}/apps/aegis.png"
    sudo ln -sf aegis.png "/usr/share/icons/hicolor/${sz}x${sz}/apps/aegis-browser.png"
  fi
done

# Install theme-matched Aegis icons:
# - Default Goshawk theme -> Goshawk circular cobalt icon (aegis-goshawk.svg)
# - Goshawk Coast themes  -> WhiteSur squircle icon (aegis-coast.svg)
# - Hyperion / Prism / hicolor -> Neon Obsidian shield icon (aegis.svg + PNGs)
if [[ -d /usr/share/icons/Goshawk/scalable/apps && -f "${SCRIPT_DIR}/assets/aegis-goshawk.svg" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis-goshawk.svg" /usr/share/icons/Goshawk/scalable/apps/aegis.svg
  sudo ln -sf aegis.svg /usr/share/icons/Goshawk/scalable/apps/aegis-browser.svg
  command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
fi

for coast_dir in \
  /usr/share/icons/GoshawkCoast-WhiteSur \
  /usr/share/icons/GoshawkCoast-WhiteSur-dark; do
  if [[ -d "${coast_dir}/scalable/apps" && -f "${SCRIPT_DIR}/assets/aegis-coast.svg" ]]; then
    sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis-coast.svg" "${coast_dir}/scalable/apps/aegis.svg"
    sudo ln -sf aegis.svg "${coast_dir}/scalable/apps/aegis-browser.svg"
    command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "${coast_dir}" >/dev/null 2>&1 || true
  fi
done

for neon_dir in \
  /usr/share/icons/Goshawk-Hyperion \
  /usr/share/icons/Goshawk-Prism; do
  if [[ -d "${neon_dir}/scalable/apps" ]]; then
    sudo install -Dm644 "${SCRIPT_DIR}/assets/aegis.svg" "${neon_dir}/scalable/apps/aegis.svg"
    sudo ln -sf aegis.svg "${neon_dir}/scalable/apps/aegis-browser.svg"
    command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "${neon_dir}" >/dev/null 2>&1 || true
  fi
done

# Install desktop launcher
sudo install -Dm644 "${SCRIPT_DIR}/desktop/aegis-browser.desktop" /usr/share/applications/aegis-browser.desktop

command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true

# Flush user KDE icon & menu cache and register KWin Window Rule for Wayland dock icon (handles sudo cleanly)
TARGET_USER="${SUDO_USER:-$(id -un)}"
TARGET_UID="$(id -u "${TARGET_USER}" 2>/dev/null || id -u)"
TARGET_HOME="$(getent passwd "${TARGET_USER}" | cut -d: -f6 || echo "${HOME}")"
TARGET_BUS="unix:path=/run/user/${TARGET_UID}/bus"

# On KDE Plasma (Wayland & X11), register a KWin Window Rule forcing desktopfile=aegis-browser
# so Plasma's dock/taskbar always groups Aegis under the pinned Neon Aegis Shield icon.
if command -v python3 >/dev/null 2>&1 && [[ -d "${TARGET_HOME}/.config" ]] && { [[ "${XDG_CURRENT_DESKTOP:-}" == *KDE* ]] || command -v kwin_wayland >/dev/null 2>&1 || command -v kwin_x11 >/dev/null 2>&1; }; then
  python3 - "${TARGET_HOME}/.config/kwinrulesrc" <<'PY' || true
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

existing_rules = [r.strip() for r in cp.get("General", "rules", fallback="").split(",") if r.strip()]
if rule_id not in existing_rules:
    existing_rules.append(rule_id)

cp.set("General", "rules", ",".join(existing_rules))
cp.set("General", "count", str(len(existing_rules)))

if not cp.has_section(rule_id):
    cp.add_section(rule_id)

cp.set(rule_id, "Description", "Aegis Browser Dock & Task Manager Icon")
cp.set(rule_id, "desktopfile", "aegis-browser")
cp.set(rule_id, "desktopfilerule", "2")
cp.set(rule_id, "wmclass", ".*(chromium|aegis-browser).*")
cp.set(rule_id, "wmclasscomplete", "false")
cp.set(rule_id, "wmclassmatch", "3")
if cp.has_option(rule_id, "types"):
    cp.remove_option(rule_id, "types")

cfg_path.parent.mkdir(parents=True, exist_ok=True)
with cfg_path.open("w", encoding="utf-8") as fh:
    cp.write(fh, space_around_delimiters=False)
PY
  chown "${TARGET_USER}:" "${TARGET_HOME}/.config/kwinrulesrc" 2>/dev/null || true
fi

# Also install Neon icon into user-level Hyperion/Prism themes if installed in ~/.local/share/icons
for user_neon_dir in \
  "${TARGET_HOME}/.local/share/icons/Goshawk-Hyperion" \
  "${TARGET_HOME}/.local/share/icons/Goshawk-Prism"; do
  if [[ -d "${user_neon_dir}/scalable/apps" ]]; then
    install -Dm644 "${SCRIPT_DIR}/assets/aegis.svg" "${user_neon_dir}/scalable/apps/aegis.svg"
    ln -sf aegis.svg "${user_neon_dir}/scalable/apps/aegis-browser.svg"
    chown -h "${TARGET_USER}:" "${user_neon_dir}/scalable/apps/aegis.svg" "${user_neon_dir}/scalable/apps/aegis-browser.svg" 2>/dev/null || true
    command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${user_neon_dir}" >/dev/null 2>&1 || true
  fi
done

# Hide underlying Chromium launchers from menus/taskbars so docks never match Aegis to Chromium
mkdir -p "${TARGET_HOME}/.local/share/applications"
for hidden_desk in chromium.desktop chromium-browser.desktop ungoogled-chromium.desktop; do
  if [[ "${hidden_desk}" == "chromium.desktop" ]] || [[ -f "/usr/share/applications/${hidden_desk}" ]]; then
    cat > "${TARGET_HOME}/.local/share/applications/${hidden_desk}" <<'HIDEEOF'
[Desktop Entry]
Type=Application
Name=Chromium
Hidden=true
NoDisplay=true
HIDEEOF
    chown "${TARGET_USER}:" "${TARGET_HOME}/.local/share/applications/${hidden_desk}" 2>/dev/null || true
  fi
done
for sys_desk in /usr/share/applications/chromium.desktop /usr/share/applications/chromium-browser.desktop; do
  if [[ -f "${sys_desk}" ]]; then
    sudo sed -i '/^MimeType=/d; /^Hidden=/d; /^NoDisplay=/d' "${sys_desk}" || true
    sudo sed -i '/^\[Desktop Entry\]/a Hidden=true\nNoDisplay=true' "${sys_desk}" || true
  fi
done
sudo tee /usr/local/bin/chromium >/dev/null <<'CHRWRAP'
#!/usr/bin/env bash
# Goshawk OS: Chromium is an internal engine for Aegis Browser.
exec /usr/local/bin/aegis "$@"
CHRWRAP
sudo chmod 755 /usr/local/bin/chromium
sudo ln -sf /usr/local/bin/chromium /usr/local/bin/chromium-browser

rm -f \
  "${TARGET_HOME}/.local/share/applications/aegis-browser.desktop" \
  "${TARGET_HOME}/.local/share/icons/Goshawk/scalable/apps/aegis.svg" \
  "${TARGET_HOME}/.local/share/icons/Goshawk/scalable/apps/aegis-browser.svg" 2>/dev/null || true

rm -f "${TARGET_HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  if [[ -n "${SUDO_USER:-}" ]]; then
    sudo -u "${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="${TARGET_BUS}" kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  else
    kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
fi

# Reconfigure KWin live so the dock icon rule applies immediately without logging out.
# Uses dbus-send / busctl first since qdbus6 (qt6-tools) is not always installed on Arch/CachyOS.
reload_kwin() {
  if command -v dbus-send >/dev/null 2>&1; then
    dbus-send --session --type=method_call --dest=org.kde.KWin /KWin org.kde.KWin.reconfigure >/dev/null 2>&1 && return 0
  fi
  if command -v busctl >/dev/null 2>&1; then
    busctl --user call org.kde.KWin /KWin org.kde.KWin reconfigure >/dev/null 2>&1 && return 0
  fi
  for qdbus_bin in qdbus6 qdbus-qt6 qdbus; do
    if command -v "${qdbus_bin}" >/dev/null 2>&1; then
      "${qdbus_bin}" org.kde.KWin /KWin reconfigure >/dev/null 2>&1 && return 0
    fi
  done
  return 1
}

if [[ -n "${SUDO_USER:-}" ]]; then
  if sudo -u "${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="${TARGET_BUS}" XDG_RUNTIME_DIR="/run/user/${TARGET_UID}" bash -c "$(declare -f reload_kwin); reload_kwin"; then
    echo "==> KDE Plasma KWin reloaded with Aegis Browser dock icon rule."
  fi
else
  if reload_kwin; then
    echo "==> KDE Plasma KWin reloaded with Aegis Browser dock icon rule."
  fi
fi

echo ""
echo "==> Aegis Browser is installed!"
echo "    Launch from Start Menu (Internet -> Aegis Browser) or run: aegis"
echo "    Verify zero-telemetry status anytime with: aegis --diagnostics"
