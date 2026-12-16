import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

function buildInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Mockingbird — Zero-sudo user installer (or run with --system for /usr/local)
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

refresh_running_mockingbird() {
  # Stop any stale Mockingbird UI / tray process & stale FreeRDP display clients so the new
  # display engine takes effect immediately (NEVER stops running QEMU/KVM virtual machines).
  local target_user="\${1:-}"
  if [[ -n "\${target_user}" ]]; then
    pkill -u "\${target_user}" -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    pkill -u "\${target_user}" -f 'freerdp.*/wm-class:mockingbird-windows-app' >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6; do
      pgrep -u "\${target_user}" -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || break
      sleep 0.2
    done
    pkill -9 -u "\${target_user}" -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    local target_uid
    target_uid="$(id -u "\${target_user}" 2>/dev/null || true)"
    if [[ -n "\${target_uid}" ]]; then
      rm -f "/run/user/\${target_uid}/mockingbird-\${target_uid}.sock" "/tmp/mockingbird-\${target_uid}.sock" 2>/dev/null || true
    fi
  else
    pkill -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    pkill -f 'freerdp.*/wm-class:mockingbird-windows-app' >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6; do
      pgrep -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || break
      sleep 0.2
    done
    pkill -9 -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    rm -f "/run/user/$(id -u)/mockingbird-$(id -u).sock" "/tmp/mockingbird-$(id -u).sock" 2>/dev/null || true
  fi
}

reposition_dock_widget() {
  # If org.goshawk.windowsstart is already on the panel, move it immediately to the right
  # of Goshawk's Dock Task Manager widget (instead of to the right of the clock).
  local target_user="\${1:-}"
  local lib_dir="\${2:-/usr/local/lib/mockingbird}"
  local py_cmd="import sys; sys.path.insert(0, '\${lib_dir}'); import vm_engine; vm_engine.reposition_dock_windows_start_widget(reload_if_moved=True)"
  if [[ -n "\${target_user}" ]]; then
    local target_uid target_home
    target_uid="$(id -u "\${target_user}" 2>/dev/null || true)"
    target_home="$(getent passwd "\${target_user}" | cut -d: -f6 || true)"
    if [[ -n "\${target_uid}" && -n "\${target_home}" && -S "/run/user/\${target_uid}/bus" ]]; then
      sudo -u "\${target_user}" env HOME="\${target_home}" XDG_CONFIG_HOME="\${target_home}/.config" XDG_RUNTIME_DIR="/run/user/\${target_uid}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${target_uid}/bus" python3 -B -c "\${py_cmd}" >/dev/null 2>&1 || true
    fi
  else
    python3 -B -c "\${py_cmd}" >/dev/null 2>&1 || true
  fi
}

if [[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  if [[ "\${EUID}" -ne 0 ]]; then
    SUDO="sudo"
  fi
  echo "==> Installing Mockingbird system-wide into /usr/local..."
  \${SUDO} install -d /usr/local/lib/mockingbird /usr/local/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps /usr/share/icons/hicolor/scalable/status /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" /usr/local/lib/mockingbird/vm_engine.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" /usr/local/lib/mockingbird/mockingbird_app.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" /usr/local/lib/mockingbird/winstart_helper.py
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/local/lib/mockingbird/mockingbird.svg
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" /usr/local/bin/mockingbird
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird-windows-start" /usr/local/bin/mockingbird-windows-start
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird.desktop" /usr/share/applications/mockingbird.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" /usr/share/applications/mockingbird-windows-start.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" /usr/share/icons/hicolor/scalable/status/mockingbird-symbolic.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/metadata.json
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config/main.xml
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui/main.qml
  for theme_dir in /usr/share/icons/Goshawk/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur-dark/scalable/apps; do
    if [[ -d "\${theme_dir}" ]]; then
      \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${theme_dir}/mockingbird-windows-start.svg"
      \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${theme_dir}/mockingbird-symbolic.svg"
    fi
  done
  # Remove any stale bytecode cache so Python loads the fresh engine immediately
  \${SUDO} rm -rf /usr/local/lib/mockingbird/__pycache__
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
  command -v gtk-update-icon-cache >/dev/null 2>&1 && [[ -d /usr/share/icons/Goshawk ]] && \${SUDO} gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications || true
  if [[ -n "\${SUDO_USER:-}" ]]; then
    USER_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || true)"
    USER_GROUP="$(id -gn "\${SUDO_USER}" 2>/dev/null || echo "\${SUDO_USER}")"
    if [[ -n "\${USER_HOME}" && -d "\${USER_HOME}/.local/lib/mockingbird" ]]; then
      # Copy directly from /usr/local/lib/mockingbird with user ownership (avoids 0700 /tmp permission issues)
      \${SUDO} install -o "\${SUDO_USER}" -g "\${USER_GROUP}" -m 644 /usr/local/lib/mockingbird/vm_engine.py "\${USER_HOME}/.local/lib/mockingbird/vm_engine.py"
      \${SUDO} install -o "\${SUDO_USER}" -g "\${USER_GROUP}" -m 755 /usr/local/lib/mockingbird/mockingbird_app.py "\${USER_HOME}/.local/lib/mockingbird/mockingbird_app.py"
      \${SUDO} install -o "\${SUDO_USER}" -g "\${USER_GROUP}" -m 755 /usr/local/lib/mockingbird/winstart_helper.py "\${USER_HOME}/.local/lib/mockingbird/winstart_helper.py"
      \${SUDO} rm -rf "\${USER_HOME}/.local/lib/mockingbird/__pycache__"
    fi
    if [[ -n "\${USER_HOME}" && -f "\${USER_HOME}/.local/bin/mockingbird" ]]; then
      \${SUDO} install -o "\${SUDO_USER}" -g "\${USER_GROUP}" -m 755 /usr/local/bin/mockingbird "\${USER_HOME}/.local/bin/mockingbird"
    fi
    refresh_running_mockingbird "\${SUDO_USER}"
    reposition_dock_widget "\${SUDO_USER}" "/usr/local/lib/mockingbird"
    su - "\${SUDO_USER}" -c 'command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true' || true
  else
    refresh_running_mockingbird ""
    reposition_dock_widget "" "/usr/local/lib/mockingbird"
    command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
  echo "Done! Mockingbird & native Windows Start Menu Plasma widget updated."
  echo "Any stale Mockingbird tray / Coherence display session was refreshed (running VMs were kept safe)."
  exit 0
fi

BIN_DIR="\${HOME}/.local/bin"
LIB_DIR="\${HOME}/.local/lib/mockingbird"
APP_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/apps"
STATUS_ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/status"
PLASMOID_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/plasma/plasmoids/org.goshawk.windowsstart"

mkdir -p "\${BIN_DIR}" "\${LIB_DIR}" "\${APP_DIR}" "\${ICON_DIR}" "\${STATUS_ICON_DIR}" "\${PLASMOID_DIR}/contents/config" "\${PLASMOID_DIR}/contents/ui"
install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" "\${LIB_DIR}/vm_engine.py"
install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" "\${LIB_DIR}/mockingbird_app.py"
install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" "\${LIB_DIR}/winstart_helper.py"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${LIB_DIR}/mockingbird.svg"
rm -rf "\${LIB_DIR}/__pycache__"
install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" "\${BIN_DIR}/mockingbird"
sed "s|/usr/local/bin/mockingbird|\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/bin/mockingbird-windows-start" > "\${BIN_DIR}/mockingbird-windows-start"
chmod 755 "\${BIN_DIR}/mockingbird-windows-start"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${ICON_DIR}/mockingbird.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${ICON_DIR}/mockingbird-windows-start.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${STATUS_ICON_DIR}/mockingbird-symbolic.svg"
install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" "\${PLASMOID_DIR}/metadata.json"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" "\${PLASMOID_DIR}/contents/config/main.xml"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" "\${PLASMOID_DIR}/contents/ui/main.qml"

sed "s|Exec=/usr/local/bin/mockingbird|Exec=\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/mockingbird.desktop" > "\${APP_DIR}/mockingbird.desktop"
sed "s|Exec=/usr/local/bin/mockingbird-windows-start|Exec=\${BIN_DIR}/mockingbird-windows-start|g" "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" > "\${APP_DIR}/mockingbird-windows-start.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${APP_DIR}" || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
refresh_running_mockingbird ""
reposition_dock_widget "" "\${LIB_DIR}"

echo ""
echo "Mockingbird & native Windows Start Menu Plasma widget updated!"
echo "Any stale Mockingbird tray / Coherence display session was refreshed (running VMs were kept safe)."
`;
}

export function packMockingbird(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const outTar = path.resolve(rootDir, 'public', 'mockingbird.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mockingbird-pack-'));
  const pkgRoot = path.join(tmpRoot, 'mockingbird');

  try {
    fs.mkdirSync(path.join(pkgRoot, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'lib'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'icons'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'plasmoid/contents/config'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'plasmoid/contents/ui'), { recursive: true });

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/bin/mockingbird'),
      path.join(pkgRoot, 'bin/mockingbird')
    );
    fs.chmodSync(path.join(pkgRoot, 'bin/mockingbird'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/bin/mockingbird-windows-start'),
      path.join(pkgRoot, 'bin/mockingbird-windows-start')
    );
    fs.chmodSync(path.join(pkgRoot, 'bin/mockingbird-windows-start'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/vm_engine.py'),
      path.join(pkgRoot, 'lib/vm_engine.py')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/mockingbird_app.py'),
      path.join(pkgRoot, 'lib/mockingbird_app.py')
    );
    fs.chmodSync(path.join(pkgRoot, 'lib/mockingbird_app.py'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/winstart_helper.py'),
      path.join(pkgRoot, 'lib/winstart_helper.py')
    );
    fs.chmodSync(path.join(pkgRoot, 'lib/winstart_helper.py'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/mockingbird.desktop'),
      path.join(pkgRoot, 'mockingbird.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/mockingbird-windows-start.desktop'),
      path.join(pkgRoot, 'mockingbird-windows-start.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/mockingbird.svg'),
      path.join(pkgRoot, 'icons/mockingbird.svg')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/mockingbird-windows-start.svg'),
      path.join(pkgRoot, 'icons/mockingbird-windows-start.svg')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/hicolor/scalable/status/mockingbird-symbolic.svg'),
      path.join(pkgRoot, 'icons/mockingbird-symbolic.svg')
    );

    const plasmoidSrc = path.join(airootfs, 'usr/share/plasma/plasmoids/org.goshawk.windowsstart');
    fs.copyFileSync(
      path.join(plasmoidSrc, 'metadata.json'),
      path.join(pkgRoot, 'plasmoid/metadata.json')
    );
    fs.copyFileSync(
      path.join(plasmoidSrc, 'contents/config/main.xml'),
      path.join(pkgRoot, 'plasmoid/contents/config/main.xml')
    );
    fs.copyFileSync(
      path.join(plasmoidSrc, 'contents/ui/main.qml'),
      path.join(pkgRoot, 'plasmoid/contents/ui/main.qml')
    );

    const instPath = path.join(pkgRoot, 'install-mockingbird.sh');
    fs.writeFileSync(instPath, buildInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'mockingbird'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[PackMockingbird] Built ${outTar} (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packMockingbird();
  process.exit(0);
}
