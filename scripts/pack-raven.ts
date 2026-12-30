import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

export function packRaven(rootDir: string): void {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const binPath = path.resolve(airootfs, 'usr/local/bin/raven');
  const libDir = path.resolve(airootfs, 'usr/local/lib/raven');
  const desktopPath = path.resolve(airootfs, 'usr/share/applications/raven.desktop');
  const iconPath = path.resolve(airootfs, 'usr/share/pixmaps/raven.svg');
  const goshawkIconPath = path.resolve(airootfs, 'usr/share/icons/Goshawk/scalable/apps/raven.svg');
  const alpineIconPath = path.resolve(airootfs, 'usr/share/icons/Alpine-Sur/scalable/apps/raven.svg');
  const prismIconPath = path.resolve(rootDir, 'public/goshawk-prism-preview/apps/raven.svg');
  const hyperionIconPath = path.resolve(rootDir, 'public/goshawk-hyperion-preview/apps/raven.svg');

  if (!fs.existsSync(binPath) || !fs.existsSync(libDir)) {
    console.warn('  ! Skipping raven.tar.gz: Raven source files missing.');
    return;
  }

  const stageRoot = path.resolve(rootDir, '.tmp-raven-pack');
  const stagePkg = path.resolve(stageRoot, 'raven');
  const outPath = path.resolve(rootDir, 'public', 'raven.tar.gz');

  const installScript = `#!/usr/bin/env bash
# ==============================================================================
# Raven Media Player — Standalone Linux Installer (Arch, CachyOS, Ubuntu, Fedora)
# Installs Raven (/usr/local/bin/raven + libmpv/PyQt6 UI + theme-matched icons)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

echo "==> 1/3 Checking runtime dependencies (mpv + Python PyQt6)..."
if command -v pacman >/dev/null 2>&1; then
  sudo pacman -S --needed --noconfirm mpv python python-pyqt6 || true
elif command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -qq && sudo apt-get install -y libmpv2 mpv python3 python3-pyqt6 || sudo apt-get install -y libmpv1 mpv python3 python3-pyqt6 || true
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y mpv mpv-libs python3 python3-pyqt6 || true
fi

echo "==> 2/3 Installing Raven Media Player & Goshawk Theme Icons..."
sudo install -d -m 755 /usr/local/lib/raven
sudo cp -af "\${SCRIPT_DIR}/lib/raven/." /usr/local/lib/raven/
sudo python3 -m compileall -q /usr/local/lib/raven || true
sudo install -Dm755 "\${SCRIPT_DIR}/bin/raven" /usr/local/bin/raven
sudo install -Dm644 "\${SCRIPT_DIR}/share/applications/raven.desktop" /usr/share/applications/raven.desktop
sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven.svg" /usr/share/pixmaps/raven.svg
sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven.svg" /usr/share/icons/hicolor/scalable/apps/raven.svg

# Theme-matched icons across all installed Goshawk OS icon themes
if [[ -d /usr/share/icons/Goshawk/scalable/apps && -f "\${SCRIPT_DIR}/share/icons/raven-goshawk.svg" ]]; then
  sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-goshawk.svg" /usr/share/icons/Goshawk/scalable/apps/raven.svg
  command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
fi

for alpine_dir in /usr/share/icons/Alpine-Sur "\${HOME}/.local/share/icons/Alpine-Sur"; do
  if [[ -d "\${alpine_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/share/icons/raven-alpine.svg" ]]; then
    if [[ "\${alpine_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-alpine.svg" "\${alpine_dir}/scalable/apps/raven.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${alpine_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-alpine.svg" "\${alpine_dir}/scalable/apps/raven.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${alpine_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

TARGET_USER="\${SUDO_USER:-\$(id -un)}"
TARGET_HOME="\$(getent passwd "\${TARGET_USER}" | cut -d: -f6 || echo "\${HOME}")"

for prism_dir in /usr/share/icons/Goshawk-Prism "\${TARGET_HOME}/.local/share/icons/Goshawk-Prism"; do
  if [[ -d "\${prism_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/share/icons/raven-prism.svg" ]]; then
    if [[ "\${prism_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-prism.svg" "\${prism_dir}/scalable/apps/raven.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${prism_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-prism.svg" "\${prism_dir}/scalable/apps/raven.svg"
      chown "\${TARGET_USER}:" "\${prism_dir}/scalable/apps/raven.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${prism_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

for hyp_dir in /usr/share/icons/Goshawk-Hyperion "\${TARGET_HOME}/.local/share/icons/Goshawk-Hyperion"; do
  if [[ -d "\${hyp_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/share/icons/raven-hyperion.svg" ]]; then
    if [[ "\${hyp_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-hyperion.svg" "\${hyp_dir}/scalable/apps/raven.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${hyp_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/share/icons/raven-hyperion.svg" "\${hyp_dir}/scalable/apps/raven.svg"
      chown "\${TARGET_USER}:" "\${hyp_dir}/scalable/apps/raven.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${hyp_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

# Remove any stale user-level raven icon override so the active Goshawk theme icon takes effect immediately
rm -f "\${TARGET_HOME}/.local/share/icons/Goshawk/scalable/apps/raven.svg" "\${TARGET_HOME}/.cache/icon-cache.kcache" 2>/dev/null || true

# Hide standalone mpv from menus/Open With and redirect CLI launches into Raven
mkdir -p "\${TARGET_HOME}/.local/share/applications"
cat > "\${TARGET_HOME}/.local/share/applications/mpv.desktop" <<'MPVEOF'
[Desktop Entry]
Type=Application
Name=mpv Media Player
Hidden=true
NoDisplay=true
MPVEOF
chown "\${TARGET_USER}:" "\${TARGET_HOME}/.local/share/applications/mpv.desktop" 2>/dev/null || true
if [[ -f /usr/share/applications/mpv.desktop ]]; then
  sudo sed -i '/^MimeType=/d; /^Hidden=/d; /^NoDisplay=/d' /usr/share/applications/mpv.desktop || true
  sudo sed -i '/^\[Desktop Entry\]/a Hidden=true\nNoDisplay=true' /usr/share/applications/mpv.desktop || true
fi
sudo tee /usr/local/bin/mpv >/dev/null <<'MPVWRAP'
#!/usr/bin/env bash
# Goshawk OS: mpv is an internal playback engine (libmpv) for Raven Media Player.
exec /usr/local/bin/raven "$@"
MPVWRAP
sudo chmod 755 /usr/local/bin/mpv

echo "==> 3/3 Refreshing desktop & icon caches..."
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${TARGET_HOME}/.local/share/applications" >/dev/null 2>&1 || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true

echo ""
echo "✓ Raven Media Player installed with theme-matched Goshawk icons!"
echo "  Launch 'Raven' from your application menu or run: raven /path/to/video.mkv"
echo ""
`;

  try {
    fs.rmSync(stageRoot, { recursive: true, force: true });
    fs.mkdirSync(path.resolve(stagePkg, 'bin'), { recursive: true });
    fs.mkdirSync(path.resolve(stagePkg, 'lib', 'raven'), { recursive: true });
    fs.mkdirSync(path.resolve(stagePkg, 'share', 'applications'), { recursive: true });
    fs.mkdirSync(path.resolve(stagePkg, 'share', 'icons'), { recursive: true });

    fs.copyFileSync(binPath, path.resolve(stagePkg, 'bin', 'raven'));
    fs.chmodSync(path.resolve(stagePkg, 'bin', 'raven'), 0o755);

    for (const f of fs.readdirSync(libDir)) {
      if (f.endsWith('.py')) {
        fs.copyFileSync(path.resolve(libDir, f), path.resolve(stagePkg, 'lib', 'raven', f));
      }
    }

    if (fs.existsSync(desktopPath)) {
      fs.copyFileSync(desktopPath, path.resolve(stagePkg, 'share', 'applications', 'raven.desktop'));
    }
    if (fs.existsSync(iconPath)) {
      fs.copyFileSync(iconPath, path.resolve(stagePkg, 'share', 'icons', 'raven.svg'));
    }
    if (fs.existsSync(goshawkIconPath)) {
      fs.copyFileSync(goshawkIconPath, path.resolve(stagePkg, 'share', 'icons', 'raven-goshawk.svg'));
    }
    if (fs.existsSync(alpineIconPath)) {
      fs.copyFileSync(alpineIconPath, path.resolve(stagePkg, 'share', 'icons', 'raven-alpine.svg'));
    }
    if (fs.existsSync(prismIconPath)) {
      fs.copyFileSync(prismIconPath, path.resolve(stagePkg, 'share', 'icons', 'raven-prism.svg'));
    }
    if (fs.existsSync(hyperionIconPath)) {
      fs.copyFileSync(hyperionIconPath, path.resolve(stagePkg, 'share', 'icons', 'raven-hyperion.svg'));
    }

    const installerOut = path.resolve(stagePkg, 'install-raven.sh');
    fs.writeFileSync(installerOut, installScript, 'utf8');
    fs.chmodSync(installerOut, 0o755);

    execFileSync('tar', ['-czf', outPath, '-C', stageRoot, 'raven'], { stdio: 'ignore' });
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/raven.tar.gz (${kb} KB)`);
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  packRaven(process.cwd());
}
