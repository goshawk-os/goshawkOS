import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

/**
 * Packages Lyrebird Music Library & Player into `public/lyrebird.tar.gz`
 * as a standalone cross-distro Linux installer (Arch, CachyOS, Ubuntu, Debian,
 * Linux Mint, Fedora, openSUSE).
 */
export function packLyrebird(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const binPath = path.resolve(airootfs, 'usr/local/bin/lyrebird');
  const shareDir = path.resolve(airootfs, 'usr/local/share/lyrebird');
  const desktopPath = path.resolve(airootfs, 'usr/share/applications/lyrebird.desktop');
  const svgIconPath = path.resolve(airootfs, 'usr/share/pixmaps/lyrebird.svg');
  const pngIconPath = path.resolve(airootfs, 'usr/share/pixmaps/lyrebird.png');
  const goshawkIconPath = path.resolve(airootfs, 'usr/share/icons/Goshawk/scalable/apps/lyrebird.svg');
  const prismIconPath = path.resolve(rootDir, 'public/goshawk-prism-preview/apps/lyrebird.svg');
  const hyperionIconPath = path.resolve(rootDir, 'public/goshawk-hyperion-preview/apps/lyrebird.svg');
  const outTar = path.resolve(rootDir, 'public', 'lyrebird.tar.gz');

  if (!fs.existsSync(binPath) || !fs.existsSync(path.join(shareDir, 'web', 'index.html'))) {
    throw new Error('Lyrebird pack missing required files in apexos/airootfs.');
  }

  // Keep preview icon synced for download cards
  const previewIcon = path.resolve(rootDir, 'public/goshawk-preview/icons/lyrebird.svg');
  if (fs.existsSync(svgIconPath)) {
    fs.mkdirSync(path.dirname(previewIcon), { recursive: true });
    fs.copyFileSync(svgIconPath, previewIcon);
  }

  const installScript = `#!/usr/bin/env bash
# ==============================================================================
# Lyrebird — Standalone Linux Installer (Arch, CachyOS, Ubuntu, Mint, Fedora, openSUSE)
# Installs Lyrebird Music Library & Audiophile Player (/usr/local/bin/lyrebird)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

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
  for p in \
    /usr/lib/ungoogled-chromium/chromium \
    /usr/lib64/ungoogled-chromium/chromium \
    /usr/lib/chromium/chromium \
    /usr/lib64/chromium/chromium \
    /usr/lib64/chromium-browser/chromium-browser \
    /usr/lib/chromium-browser/chromium-browser \
    /opt/brave.com/brave/brave \
    /usr/lib/brave-browser/brave \
    /opt/google/chrome/chrome; do
    [[ -x "\${p}" ]] && return 0
  done
  for b in brave brave-browser ungoogled-chromium chromium chromium-browser google-chrome google-chrome-stable vivaldi microsoft-edge; do
    command -v "\${b}" >/dev/null 2>&1 && return 0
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

if [[ ! -f "\${SCRIPT_DIR}/web/index.html" ]]; then
  echo "Error: Lyrebird web bundle missing in \${SCRIPT_DIR}/web/." >&2
  exit 1
fi

echo "==> 2/3 Installing Lyrebird Music Library & Player..."
TARGET_USER="\${SUDO_USER:-\$(id -un)}"
TARGET_UID="\$(id -u "\${TARGET_USER}" 2>/dev/null || id -u)"
TARGET_HOME="\$(getent passwd "\${TARGET_USER}" | cut -d: -f6 || echo "\${HOME}")"
TARGET_BUS="unix:path=/run/user/\${TARGET_UID}/bus"

# Cleanly stop any previously running Lyrebird server or window so upgrades start fresh
pkill -f '/usr/local/bin/lyrebird' >/dev/null 2>&1 || true
pkill -f '/\\.local/share/lyrebird/profile' >/dev/null 2>&1 || true
rm -f "\${TARGET_HOME}/.local/share/lyrebird/server.json" >/dev/null 2>&1 || true

sudo rm -rf /usr/local/share/lyrebird
sudo install -d -m 755 /usr/local/share/lyrebird/web /usr/local/share/lyrebird/backend
sudo cp -r "\${SCRIPT_DIR}/web/." /usr/local/share/lyrebird/web/
sudo cp -r "\${SCRIPT_DIR}/backend/." /usr/local/share/lyrebird/backend/
sudo chmod -R a+rX /usr/local/share/lyrebird

sudo install -Dm755 "\${SCRIPT_DIR}/bin/lyrebird" /usr/local/bin/lyrebird
sudo install -Dm644 "\${SCRIPT_DIR}/desktop/lyrebird.desktop" /usr/share/applications/lyrebird.desktop

sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/pixmaps/lyrebird.svg
sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird.svg" /usr/share/icons/hicolor/scalable/apps/lyrebird.svg
if [[ -f "\${SCRIPT_DIR}/assets/lyrebird.png" ]]; then
  sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/pixmaps/lyrebird.png
  sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird.png" /usr/share/icons/hicolor/256x256/apps/lyrebird.png
fi

# Install theme-matched icons if Goshawk icon themes exist
for theme_dir in /usr/share/icons/Goshawk /usr/share/icons/GoshawkCoast-WhiteSur /usr/share/icons/GoshawkCoast-WhiteSur-dark; do
  if [[ -d "\${theme_dir}/scalable/apps" ]]; then
    src_icon="\${SCRIPT_DIR}/assets/lyrebird-goshawk.svg"
    [[ -f "\${src_icon}" ]] || src_icon="\${SCRIPT_DIR}/assets/lyrebird.svg"
    sudo install -Dm644 "\${src_icon}" "\${theme_dir}/scalable/apps/lyrebird.svg"
    if [[ "\${theme_dir}" == "/usr/share/icons/Goshawk" ]]; then
      sudo install -Dm644 "\${src_icon}" "\${theme_dir}/scalable/apps/goshawk-lyrebird.svg"
    fi
    command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${theme_dir}" >/dev/null 2>&1 || true
  fi
done

for prism_dir in /usr/share/icons/Goshawk-Prism "\${TARGET_HOME}/.local/share/icons/Goshawk-Prism"; do
  if [[ -d "\${prism_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/assets/lyrebird-prism.svg" ]]; then
    if [[ "\${prism_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird-prism.svg" "\${prism_dir}/scalable/apps/lyrebird.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${prism_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird-prism.svg" "\${prism_dir}/scalable/apps/lyrebird.svg"
      chown "\${TARGET_USER}:" "\${prism_dir}/scalable/apps/lyrebird.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${prism_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

for hyp_dir in /usr/share/icons/Goshawk-Hyperion "\${TARGET_HOME}/.local/share/icons/Goshawk-Hyperion"; do
  if [[ -d "\${hyp_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" ]]; then
    if [[ "\${hyp_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" "\${hyp_dir}/scalable/apps/lyrebird.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${hyp_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/assets/lyrebird-hyperion.svg" "\${hyp_dir}/scalable/apps/lyrebird.svg"
      chown "\${TARGET_USER}:" "\${hyp_dir}/scalable/apps/lyrebird.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${hyp_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

echo "==> 3/3 Refreshing desktop & icon caches..."
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
rm -f "\${TARGET_HOME}/.cache/icon-cache.kcache" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  if [[ -n "\${SUDO_USER:-}" ]]; then
    sudo -u "\${SUDO_USER}" DBUS_SESSION_BUS_ADDRESS="\${TARGET_BUS}" kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  else
    kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
fi

echo ""
echo "✓ Lyrebird Music Library & Player installed!"
echo "  Launch from your Application Menu (Multimedia -> Lyrebird) or run: lyrebird"
echo ""
`;

  const uninstallScript = `#!/usr/bin/env bash
set -euo pipefail
echo "==> Uninstalling Lyrebird Music Library & Player..."
pkill -f '/usr/local/bin/lyrebird' >/dev/null 2>&1 || true
sudo rm -rf /usr/local/share/lyrebird /usr/local/bin/lyrebird /usr/share/applications/lyrebird.desktop
sudo rm -f /usr/share/pixmaps/lyrebird.svg /usr/share/pixmaps/lyrebird.png \
  /usr/share/icons/hicolor/scalable/apps/lyrebird.svg \
  /usr/share/icons/hicolor/256x256/apps/lyrebird.png
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
echo "✓ Lyrebird uninstalled (your music library database in ~/.local/share/lyrebird was preserved)."
`;

  const stageRoot = path.resolve(rootDir, '.tmp-lyrebird-pack');
  const stagePkg = path.resolve(stageRoot, 'lyrebird');

  try {
    fs.rmSync(stageRoot, { recursive: true, force: true });
    fs.mkdirSync(path.join(stagePkg, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(stagePkg, 'desktop'), { recursive: true });
    fs.mkdirSync(path.join(stagePkg, 'assets'), { recursive: true });

    fs.cpSync(path.join(shareDir, 'web'), path.join(stagePkg, 'web'), { recursive: true });
    fs.cpSync(path.join(shareDir, 'backend'), path.join(stagePkg, 'backend'), {
      recursive: true,
      filter: (src) => !src.includes('__pycache__') && !src.endsWith('.pyc'),
    });

    fs.copyFileSync(binPath, path.join(stagePkg, 'bin', 'lyrebird'));
    fs.chmodSync(path.join(stagePkg, 'bin', 'lyrebird'), 0o755);

    if (fs.existsSync(desktopPath)) {
      fs.copyFileSync(desktopPath, path.join(stagePkg, 'desktop', 'lyrebird.desktop'));
    }
    if (fs.existsSync(svgIconPath)) {
      fs.copyFileSync(svgIconPath, path.join(stagePkg, 'assets', 'lyrebird.svg'));
    }
    if (fs.existsSync(pngIconPath)) {
      fs.copyFileSync(pngIconPath, path.join(stagePkg, 'assets', 'lyrebird.png'));
    }
    if (fs.existsSync(goshawkIconPath)) {
      fs.copyFileSync(goshawkIconPath, path.join(stagePkg, 'assets', 'lyrebird-goshawk.svg'));
    }
    if (fs.existsSync(prismIconPath)) {
      fs.copyFileSync(prismIconPath, path.join(stagePkg, 'assets', 'lyrebird-prism.svg'));
    }
    if (fs.existsSync(hyperionIconPath)) {
      fs.copyFileSync(hyperionIconPath, path.join(stagePkg, 'assets', 'lyrebird-hyperion.svg'));
    }

    for (const scriptName of ['install-lyrebird.sh', 'install.sh']) {
      const p = path.join(stagePkg, scriptName);
      fs.writeFileSync(p, installScript, 'utf8');
      fs.chmodSync(p, 0o755);
    }
    const uninstallOut = path.join(stagePkg, 'uninstall.sh');
    fs.writeFileSync(uninstallOut, uninstallScript, 'utf8');
    fs.chmodSync(uninstallOut, 0o755);

    // Keep local lyrebird/ source directory synced as well
    const localDir = path.resolve(rootDir, 'lyrebird');
    if (fs.existsSync(localDir)) {
      fs.copyFileSync(binPath, path.join(localDir, 'bin', 'lyrebird'));
      fs.chmodSync(path.join(localDir, 'bin', 'lyrebird'), 0o755);
      fs.writeFileSync(path.join(localDir, 'install.sh'), installScript, 'utf8');
      fs.chmodSync(path.join(localDir, 'install.sh'), 0o755);
      fs.writeFileSync(path.join(localDir, 'uninstall.sh'), uninstallScript, 'utf8');
      fs.chmodSync(path.join(localDir, 'uninstall.sh'), 0o755);
    }

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', stageRoot, 'lyrebird'], { stdio: 'ignore' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/lyrebird.tar.gz (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packLyrebird();
  process.exit(0);
}
