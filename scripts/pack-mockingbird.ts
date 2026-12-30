import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const INSTALL_MOCKINGBIRD_SH = `#!/usr/bin/env bash
set -euo pipefail

# Mockingbird — Zero-sudo user installer (or run with --system for /usr/local)
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

REAL_USER="\${SUDO_USER:-\${USER:-$(id -un)}}"
REAL_HOME="$(getent passwd "$REAL_USER" 2>/dev/null | cut -d: -f6 || echo "\${HOME}")"
[[ -n "$REAL_HOME" ]] || REAL_HOME="\${HOME}"

cleanup_obsolete_winmode() {
  # Remove any leftover Goshawk Windows Mode files & flooded launcher entries (never touches .qcow2 disks!)
  pkill -f 'goshawk-winmode/winmode_app.py' >/dev/null 2>&1 || true
  pkill -f 'goshawk-winmode/winmode_engine.py --rail-bridge' >/dev/null 2>&1 || true
  pkill -f 'goshawk-winmode-rail' >/dev/null 2>&1 || true

  shopt -s nullglob
  local user_old=(
    "$REAL_HOME/.local/lib/goshawk-winmode"
    "$REAL_HOME/.local/lib/mockingbird/vm_manager.py"
    "$REAL_HOME/.local/bin/goshawk-winmode"
    "$REAL_HOME/.local/bin/goshawk-winapp-handler"
    "$REAL_HOME/.local/share/applications"/goshawk-winmode*.desktop
    "$REAL_HOME/.local/share/applications"/goshawk-winapp-*.desktop
    "$REAL_HOME/.config/autostart"/goshawk-winmode*.desktop
    "$REAL_HOME/.local/share/icons/hicolor"/*/apps/goshawk-winmode*
  )
  if [[ "\${#user_old[@]}" -gt 0 ]]; then
    rm -rf "\${user_old[@]}" 2>/dev/null || true
  fi

  local sys_old=(
    "/usr/local/lib/goshawk-winmode"
    "/usr/local/lib/mockingbird/vm_manager.py"
    "/usr/local/bin/goshawk-winmode"
    "/usr/local/bin/goshawk-winapp-handler"
    "/usr/share/applications"/goshawk-winmode*.desktop
    "/usr/share/applications"/goshawk-winapp-*.desktop
    "/etc/xdg/autostart"/goshawk-winmode*.desktop
    "/usr/share/icons/hicolor"/*/apps/goshawk-winmode*
  )
  local existing_sys=()
  local p
  for p in "\${sys_old[@]}"; do
    [[ -e "$p" || -L "$p" ]] && existing_sys+=("$p")
  done
  shopt -u nullglob

  if [[ "\${#existing_sys[@]}" -gt 0 ]]; then
    if [[ "\${EUID}" -eq 0 ]]; then
      rm -rf "\${existing_sys[@]}" 2>/dev/null || true
    elif command -v sudo >/dev/null 2>&1; then
      sudo rm -rf "\${existing_sys[@]}" </dev/null 2>/dev/null || true
    fi
  fi

  # Restore .exe/.msi default handler to Goshawk's apexos-exe-helper if present
  if command -v xdg-mime >/dev/null 2>&1 && [[ -f /usr/share/applications/apexos-exe-helper.desktop ]]; then
    local mime
    for mime in \
      application/x-ms-dos-executable \
      application/x-msdos-program \
      application/vnd.microsoft.portable-executable \
      application/x-msi \
      application/x-ms-installer \
      application/x-msdownload; do
      if [[ "\${EUID}" -eq 0 && "$REAL_USER" != "root" ]]; then
        su - "$REAL_USER" -c "xdg-mime default apexos-exe-helper.desktop $mime" </dev/null >/dev/null 2>&1 || true
      else
        xdg-mime default apexos-exe-helper.desktop "$mime" </dev/null >/dev/null 2>&1 || true
      fi
    done
  fi
}

refresh_running_mockingbird() {
  # Stop any stale Mockingbird UI / tray process & stale FreeRDP display clients so the new
  # display engine takes effect immediately (NEVER stops running QEMU/KVM virtual machines).
  local target_user="\${1:-}"
  if [[ -n "\${target_user}" ]]; then
    pkill -u "\${target_user}" -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    pkill -u "\${target_user}" -f 'freerdp.*/wm-class:mockingbird-windows-app' >/dev/null 2>&1 || true
  else
    pkill -f 'mockingbird/mockingbird_app.py' >/dev/null 2>&1 || true
    pkill -f 'freerdp.*/wm-class:mockingbird-windows-app' >/dev/null 2>&1 || true
  fi
}

resolve_desktop_user() {
  if [[ -n "\${SUDO_USER:-}" && "\${SUDO_USER}" != "root" ]]; then
    echo "\${SUDO_USER}"
    return 0
  fi
  if [[ -n "\${PKEXEC_UID:-}" && "\${PKEXEC_UID}" != "0" ]]; then
    local pu
    pu="$(getent passwd "\${PKEXEC_UID}" 2>/dev/null | cut -d: -f1 || true)"
    if [[ -n "\${pu}" && "\${pu}" != "root" ]]; then
      echo "\${pu}"
      return 0
    fi
  fi
  local bus_sock u
  for bus_sock in /run/user/*/bus; do
    [[ -S "\${bus_sock}" ]] || continue
    local uid_dir
    uid_dir="$(basename "$(dirname "\${bus_sock}")")"
    [[ "\${uid_dir}" =~ ^[0-9]+$ ]] || continue
    (( uid_dir >= 1000 )) || continue
    u="$(getent passwd "\${uid_dir}" 2>/dev/null | cut -d: -f1 || true)"
    if [[ -n "\${u}" && "\${u}" != "root" ]]; then
      echo "\${u}"
      return 0
    fi
  done
  echo ""
}

reposition_dock_widget() {
  # Cleanly reload Plasma shell (scrubbing any broken xfreerdp3 dock launchers on disk so updated QML loads immediately).
  local target_user="\${1:-}"
  local lib_dir="\${2:-/usr/local/lib/mockingbird}"
  local py_cmd="import sys; sys.path.insert(0, '\${lib_dir}'); import vm_engine; vm_engine.apply_mockingbird_plasma_refresh()"
  local to_bin=""
  command -v timeout >/dev/null 2>&1 && to_bin="timeout 25"
  if [[ -n "\${target_user}" ]]; then
    local target_uid target_home
    target_uid="$(id -u "\${target_user}" 2>/dev/null || true)"
    target_home="$(getent passwd "\${target_user}" | cut -d: -f6 || true)"
    if [[ -n "\${target_uid}" && -n "\${target_home}" && -S "/run/user/\${target_uid}/bus" ]]; then
      \${to_bin} sudo -u "\${target_user}" env HOME="\${target_home}" XDG_CONFIG_HOME="\${target_home}/.config" XDG_DATA_HOME="\${target_home}/.local/share" XDG_RUNTIME_DIR="/run/user/\${target_uid}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${target_uid}/bus" python3 -B -c "\${py_cmd}" </dev/null >/dev/null 2>&1 || true
    fi
  else
    \${to_bin} python3 -B -c "\${py_cmd}" </dev/null >/dev/null 2>&1 || true
  fi
}

cleanup_obsolete_winmode

if [[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  if [[ "\${EUID}" -ne 0 ]]; then
    SUDO="sudo"
  fi
  echo "==> Installing Mockingbird system-wide into /usr/local..."
  \${SUDO} install -d /usr/local/lib/mockingbird /usr/local/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps /usr/share/icons/hicolor/scalable/status /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/icons /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" /usr/local/lib/mockingbird/vm_engine.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" /usr/local/lib/mockingbird/mockingbird_app.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" /usr/local/lib/mockingbird/winstart_helper.py
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/local/lib/mockingbird/mockingbird.svg
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" /usr/local/bin/mockingbird
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird-windows-start" /usr/local/bin/mockingbird-windows-start
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird.desktop" /usr/share/applications/mockingbird.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" /usr/share/applications/mockingbird-windows-start.desktop
  \${SUDO} rm -f /usr/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" /usr/share/icons/hicolor/scalable/status/mockingbird-symbolic.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/metadata.json
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config/main.xml
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/icons/windows-start.svg" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/icons/windows-start.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui/main.qml
  if [[ -f "\${SCRIPT_DIR}/docktasks/contents/ui/main.qml" && -d /usr/share/plasma/plasmoids/org.goshawk.docktasks/contents/ui ]]; then
    \${SUDO} install -m 644 "\${SCRIPT_DIR}/docktasks/contents/ui/main.qml" /usr/share/plasma/plasmoids/org.goshawk.docktasks/contents/ui/main.qml
  fi
  for theme_root in /usr/share/icons/Goshawk* /usr/share/icons/*WhiteSur* /usr/share/icons/*AlpineSur* /usr/share/icons/*Prism* /usr/share/icons/*Vanguard* /usr/share/icons/*Hyperion*; do
    [[ -d "\${theme_root}" ]] || continue
    for sub in scalable/apps apps/scalable; do
      theme_dir="\${theme_root}/\${sub}"
      if [[ -d "\${theme_dir}" ]]; then
        \${SUDO} rm -f "\${theme_dir}/mockingbird-windows-start.svg"
        \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${theme_dir}/mockingbird-windows-start.svg"
        \${SUDO} rm -f "\${theme_dir}/mockingbird-symbolic.svg"
        \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${theme_dir}/mockingbird-symbolic.svg"
      fi
    done
    command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "\${theme_root}" </dev/null >/dev/null 2>&1 || true
  done
  # Remove any stale bytecode cache so Python loads the fresh engine immediately
  \${SUDO} rm -rf /usr/local/lib/mockingbird/__pycache__
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t /usr/share/icons/hicolor </dev/null >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications </dev/null >/dev/null 2>&1 || true
  DESKTOP_USER="$(resolve_desktop_user)"
  if [[ -n "\${DESKTOP_USER}" ]]; then
    USER_HOME="$(getent passwd "\${DESKTOP_USER}" | cut -d: -f6 || true)"
    if [[ -n "\${USER_HOME}" ]]; then
      rm -f "\${USER_HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
    fi
    if [[ -n "\${USER_HOME}" && -d "\${USER_HOME}/.local/lib/mockingbird" ]]; then
      # Keep any existing user-local shadow copy synchronized too
      su - "\${DESKTOP_USER}" -c "install -m 644 '\${SCRIPT_DIR}/lib/vm_engine.py' '\${USER_HOME}/.local/lib/mockingbird/vm_engine.py' && install -m 755 '\${SCRIPT_DIR}/lib/mockingbird_app.py' '\${USER_HOME}/.local/lib/mockingbird/mockingbird_app.py' && install -m 755 '\${SCRIPT_DIR}/lib/winstart_helper.py' '\${USER_HOME}/.local/lib/mockingbird/winstart_helper.py' && rm -rf '\${USER_HOME}/.local/lib/mockingbird/__pycache__'" </dev/null >/dev/null 2>&1 || true
    fi
    if [[ -n "\${USER_HOME}" && -d "\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.windowsstart" ]]; then
      su - "\${DESKTOP_USER}" -c "mkdir -p '\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.windowsstart/contents/icons' && install -m 644 '\${SCRIPT_DIR}/plasmoid/contents/icons/windows-start.svg' '\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.windowsstart/contents/icons/windows-start.svg' && install -m 644 '\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml' '\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui/main.qml'" </dev/null >/dev/null 2>&1 || true
    fi
    if [[ -n "\${USER_HOME}" && -f "\${SCRIPT_DIR}/docktasks/contents/ui/main.qml" && -d "\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.docktasks/contents/ui" ]]; then
      su - "\${DESKTOP_USER}" -c "install -m 644 '\${SCRIPT_DIR}/docktasks/contents/ui/main.qml' '\${USER_HOME}/.local/share/plasma/plasmoids/org.goshawk.docktasks/contents/ui/main.qml'" </dev/null >/dev/null 2>&1 || true
    fi
    if [[ -n "\${USER_HOME}" && -d "\${USER_HOME}/.local/share/applications" ]]; then
      su - "\${DESKTOP_USER}" -c "command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database '\${USER_HOME}/.local/share/applications'" </dev/null >/dev/null 2>&1 || true
    fi
    refresh_running_mockingbird "\${DESKTOP_USER}"
    reposition_dock_widget "\${DESKTOP_USER}" "/usr/local/lib/mockingbird"
    su - "\${DESKTOP_USER}" -c 'command -v kbuildsycoca6 >/dev/null 2>&1 && timeout 10 kbuildsycoca6 --noincremental' </dev/null >/dev/null 2>&1 || true
  else
    rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
    refresh_running_mockingbird ""
    reposition_dock_widget "" "/usr/local/lib/mockingbird"
    command -v kbuildsycoca6 >/dev/null 2>&1 && timeout 10 kbuildsycoca6 --noincremental </dev/null >/dev/null 2>&1 || true
  fi
  echo "Done! Mockingbird & native Windows Start Menu Plasma widget updated."
  echo "Any stale Mockingbird tray / Coherence display session was refreshed (running VMs were kept safe)."
  exit 0
fi

BIN_DIR="\${HOME}/.local/bin"
LIB_DIR="\${HOME}/.local/lib/mockingbird"
APP_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/scalable/apps"
STATUS_ICON_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/scalable/status"
PLASMOID_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/plasma/plasmoids/org.goshawk.windowsstart"

mkdir -p "\${BIN_DIR}" "\${LIB_DIR}" "\${APP_DIR}" "\${ICON_DIR}" "\${STATUS_ICON_DIR}" "\${PLASMOID_DIR}/contents/config" "\${PLASMOID_DIR}/contents/icons" "\${PLASMOID_DIR}/contents/ui"

install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" "\${LIB_DIR}/vm_engine.py"
install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" "\${LIB_DIR}/mockingbird_app.py"
install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" "\${LIB_DIR}/winstart_helper.py"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${LIB_DIR}/mockingbird.svg"
rm -rf "\${LIB_DIR}/__pycache__"

install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" "\${BIN_DIR}/mockingbird"
sed "s|/usr/local/bin/mockingbird|\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/bin/mockingbird-windows-start" > "\${BIN_DIR}/mockingbird-windows-start"
chmod 755 "\${BIN_DIR}/mockingbird-windows-start"

rm -f "\${ICON_DIR}/mockingbird-windows-start.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${ICON_DIR}/mockingbird.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${ICON_DIR}/mockingbird-windows-start.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${STATUS_ICON_DIR}/mockingbird-symbolic.svg"

for theme_root in "\${XDG_DATA_HOME:-$HOME/.local/share}/icons/"*; do
  [[ -d "\${theme_root}" ]] || continue
  for sub in scalable/apps apps/scalable; do
    theme_dir="\${theme_root}/\${sub}"
    if [[ -d "\${theme_dir}" ]]; then
      rm -f "\${theme_dir}/mockingbird-windows-start.svg"
      install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${theme_dir}/mockingbird-windows-start.svg"
    fi
  done
done

install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" "\${PLASMOID_DIR}/metadata.json"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" "\${PLASMOID_DIR}/contents/config/main.xml"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/icons/windows-start.svg" "\${PLASMOID_DIR}/contents/icons/windows-start.svg"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" "\${PLASMOID_DIR}/contents/ui/main.qml"
if [[ -f "\${SCRIPT_DIR}/docktasks/contents/ui/main.qml" && -d /usr/share/plasma/plasmoids/org.goshawk.docktasks ]]; then
  DOCKTASKS_USER_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/plasma/plasmoids/org.goshawk.docktasks"
  mkdir -p "\${DOCKTASKS_USER_DIR}"
  cp -rn /usr/share/plasma/plasmoids/org.goshawk.docktasks/. "\${DOCKTASKS_USER_DIR}/" 2>/dev/null || true
  mkdir -p "\${DOCKTASKS_USER_DIR}/contents/ui"
  install -m 644 "\${SCRIPT_DIR}/docktasks/contents/ui/main.qml" "\${DOCKTASKS_USER_DIR}/contents/ui/main.qml"
fi

sed "s|Exec=/usr/local/bin/mockingbird|Exec=\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/mockingbird.desktop" > "\${APP_DIR}/mockingbird.desktop"
sed "s|Exec=/usr/local/bin/mockingbird-windows-start|Exec=\${BIN_DIR}/mockingbird-windows-start|g" "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" > "\${APP_DIR}/mockingbird-windows-start.desktop"

rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${APP_DIR}" </dev/null >/dev/null 2>&1 || true
command -v kbuildsycoca6 >/dev/null 2>&1 && timeout 10 kbuildsycoca6 --noincremental </dev/null >/dev/null 2>&1 || true
refresh_running_mockingbird ""
reposition_dock_widget "" "\${LIB_DIR}"

echo ""
echo "Mockingbird & native Windows Start Menu Plasma widget updated!"
echo "Any stale Mockingbird tray / Coherence display session was refreshed (running VMs were kept safe)."
exit 0
`;

export function packMockingbird(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const srcLibDir = path.resolve(airootfs, 'usr', 'local', 'lib', 'mockingbird');
  const srcBinDir = path.resolve(airootfs, 'usr', 'local', 'bin');
  const srcAppsDir = path.resolve(airootfs, 'usr', 'share', 'applications');
  const srcPlasmoidDir = path.resolve(
    airootfs,
    'usr',
    'share',
    'plasma',
    'plasmoids',
    'org.goshawk.windowsstart'
  );
  const srcDockTasksDir = path.resolve(
    airootfs,
    'usr',
    'share',
    'plasma',
    'plasmoids',
    'org.goshawk.docktasks'
  );
  const srcIconsApps = path.resolve(airootfs, 'usr', 'share', 'icons', 'hicolor', 'scalable', 'apps');
  const srcIconsStatus = path.resolve(airootfs, 'usr', 'share', 'icons', 'hicolor', 'scalable', 'status');

  const outTar = path.resolve(rootDir, 'public', 'mockingbird.tar.gz');
  const stageRoot = path.resolve(rootDir, '.tmp-mockingbird-pack');
  const stagePkg = path.resolve(stageRoot, 'mockingbird');

  const requiredChecks: Array<[string, string]> = [
    [path.resolve(srcLibDir, 'vm_engine.py'), path.resolve(stagePkg, 'lib', 'vm_engine.py')],
    [path.resolve(srcLibDir, 'mockingbird_app.py'), path.resolve(stagePkg, 'lib', 'mockingbird_app.py')],
    [path.resolve(srcLibDir, 'winstart_helper.py'), path.resolve(stagePkg, 'lib', 'winstart_helper.py')],
    [path.resolve(srcBinDir, 'mockingbird'), path.resolve(stagePkg, 'bin', 'mockingbird')],
    [path.resolve(srcBinDir, 'mockingbird-windows-start'), path.resolve(stagePkg, 'bin', 'mockingbird-windows-start')],
    [path.resolve(srcAppsDir, 'mockingbird.desktop'), path.resolve(stagePkg, 'mockingbird.desktop')],
    [path.resolve(srcAppsDir, 'mockingbird-windows-start.desktop'), path.resolve(stagePkg, 'mockingbird-windows-start.desktop')],
    [path.resolve(srcPlasmoidDir, 'metadata.json'), path.resolve(stagePkg, 'plasmoid', 'metadata.json')],
    [path.resolve(srcPlasmoidDir, 'contents', 'config', 'main.xml'), path.resolve(stagePkg, 'plasmoid', 'contents', 'config', 'main.xml')],
    [path.resolve(srcPlasmoidDir, 'contents', 'icons', 'windows-start.svg'), path.resolve(stagePkg, 'plasmoid', 'contents', 'icons', 'windows-start.svg')],
    [path.resolve(srcPlasmoidDir, 'contents', 'ui', 'main.qml'), path.resolve(stagePkg, 'plasmoid', 'contents', 'ui', 'main.qml')],
    [path.resolve(srcDockTasksDir, 'contents', 'ui', 'main.qml'), path.resolve(stagePkg, 'docktasks', 'contents', 'ui', 'main.qml')],
  ];

  for (const [src] of requiredChecks) {
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required Mockingbird source file: ${src}`);
    }
  }

  fs.rmSync(stageRoot, { recursive: true, force: true });
  fs.mkdirSync(path.resolve(stagePkg, 'bin'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'lib'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'icons'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'plasmoid', 'contents', 'config'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'plasmoid', 'contents', 'icons'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'plasmoid', 'contents', 'ui'), { recursive: true });
  fs.mkdirSync(path.resolve(stagePkg, 'docktasks', 'contents', 'ui'), { recursive: true });

  try {
    for (const [src, dst] of requiredChecks) {
      fs.copyFileSync(src, dst);
    }

    // Preserve executable bits on scripts & launchers
    for (const execFile of [
      path.resolve(stagePkg, 'bin', 'mockingbird'),
      path.resolve(stagePkg, 'bin', 'mockingbird-windows-start'),
      path.resolve(stagePkg, 'lib', 'mockingbird_app.py'),
      path.resolve(stagePkg, 'lib', 'winstart_helper.py'),
    ]) {
      fs.chmodSync(execFile, 0o755);
    }

    const iconSources: Array<[string, string]> = [
      [
        fs.existsSync(path.resolve(srcIconsApps, 'mockingbird.svg'))
          ? path.resolve(srcIconsApps, 'mockingbird.svg')
          : path.resolve(srcLibDir, 'mockingbird.svg'),
        path.resolve(stagePkg, 'icons', 'mockingbird.svg'),
      ],
      [
        path.resolve(srcIconsApps, 'mockingbird-windows-start.svg'),
        path.resolve(stagePkg, 'icons', 'mockingbird-windows-start.svg'),
      ],
      [
        path.resolve(srcIconsStatus, 'mockingbird-symbolic.svg'),
        path.resolve(stagePkg, 'icons', 'mockingbird-symbolic.svg'),
      ],
    ];
    for (const [src, dst] of iconSources) {
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, dst);
      }
    }

    const installScriptPath = path.resolve(stagePkg, 'install-mockingbird.sh');
    fs.writeFileSync(installScriptPath, INSTALL_MOCKINGBIRD_SH, { mode: 0o755 });

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', stageRoot, 'mockingbird'], {
      stdio: 'ignore',
    });

    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/mockingbird.tar.gz (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).startsWith('pack-mockingbird');

if (isDirectRun) {
  packMockingbird(process.cwd());
}
