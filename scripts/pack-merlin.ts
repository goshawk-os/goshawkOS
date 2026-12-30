import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

/**
 * Packages Merlin Assistant (Private AI OS Troubleshooter, Rescue & Local App Builder)
 * into `public/merlin.tar.gz` (and refreshes legacy `public/goshawk-assistant.tar.gz`)
 * as a standalone cross-distro Linux installer (Arch, CachyOS, Ubuntu, Debian,
 * Linux Mint, Fedora, openSUSE).
 */
export function packMerlin(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const binPath = path.resolve(airootfs, 'usr/local/bin/merlin-assistant');
  const shareDir = path.resolve(airootfs, 'usr/local/share/merlin-assistant');
  const desktopPath = path.resolve(airootfs, 'usr/share/applications/merlin-assistant.desktop');
  const svgIconPath = path.resolve(airootfs, 'usr/share/pixmaps/merlin-assistant.svg');
  const pngIconPath = path.resolve(airootfs, 'usr/share/pixmaps/merlin-assistant.png');
  const goshawkIconPath = path.resolve(airootfs, 'usr/share/icons/Goshawk/scalable/apps/merlin-assistant.svg');
  const alpineIconPath = path.resolve(airootfs, 'usr/share/icons/Alpine-Sur/scalable/apps/merlin-assistant.svg');
  const hyperionIconPath = path.resolve(rootDir, 'public/goshawk-hyperion-preview/apps/merlin.svg');
  const outTar = path.resolve(rootDir, 'public', 'merlin.tar.gz');
  const legacyTar = path.resolve(rootDir, 'public', 'goshawk-assistant.tar.gz');

  if (!fs.existsSync(binPath) || !fs.existsSync(path.join(shareDir, 'web', 'index.html'))) {
    throw new Error('Merlin pack missing required files in apexos/airootfs.');
  }

  // Keep preview icon synced for download cards
  const previewIcon = path.resolve(rootDir, 'public/goshawk-preview/icons/merlin-assistant.svg');
  if (fs.existsSync(svgIconPath)) {
    fs.mkdirSync(path.dirname(previewIcon), { recursive: true });
    fs.copyFileSync(svgIconPath, previewIcon);
  }

  const installScript = `#!/usr/bin/env bash
# ==============================================================================
# Merlin Assistant — Standalone Linux Installer (Arch, CachyOS, Ubuntu, Mint, Fedora, openSUSE)
# Installs Merlin Assistant (/usr/local/bin/merlin-assistant)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

echo "==> 1/3 Checking runtime dependencies (Python 3 & App window engine)..."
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
    echo "Error: Python 3 is required to run Merlin Assistant." >&2
    exit 1
  fi
fi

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
  echo "==> Installing Chromium engine for Merlin Assistant desktop window..."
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
  echo "Error: Merlin Assistant web bundle missing in \${SCRIPT_DIR}/web/." >&2
  exit 1
fi

echo "==> 2/3 Installing Merlin Assistant..."
TARGET_USER="\${SUDO_USER:-\$(id -un)}"
TARGET_UID="\$(id -u "\${TARGET_USER}" 2>/dev/null || id -u)"
TARGET_HOME="\$(getent passwd "\${TARGET_USER}" | cut -d: -f6 || echo "\${HOME}")"
TARGET_BUS="unix:path=/run/user/\${TARGET_UID}/bus"

# Cleanly stop any previously running Merlin/Goshawk Assistant server & clear stale UI cache
pkill -f '/usr/local/bin/merlin-assistant' >/dev/null 2>&1 || true
pkill -f '/usr/local/bin/goshawk-assistant' >/dev/null 2>&1 || true
rm -f "\${TARGET_HOME}/.local/share/merlin-assistant/server.json" "\${TARGET_HOME}/.local/share/goshawk-assistant/server.json" >/dev/null 2>&1 || true
rm -rf "\${TARGET_HOME}/.local/share/merlin-assistant/profile/Default/Cache" \
       "\${TARGET_HOME}/.local/share/merlin-assistant/profile/Default/Code Cache" \
       "\${TARGET_HOME}/.local/share/merlin-assistant/profile/Default/GPUCache" >/dev/null 2>&1 || true

sudo rm -rf /usr/local/share/merlin-assistant /usr/local/share/goshawk-assistant /usr/share/applications/goshawk-assistant.desktop
sudo install -d -m 755 /usr/local/share/merlin-assistant/web /usr/local/share/merlin-assistant/backend
sudo cp -r "\${SCRIPT_DIR}/web/." /usr/local/share/merlin-assistant/web/
sudo cp -r "\${SCRIPT_DIR}/backend/." /usr/local/share/merlin-assistant/backend/
sudo chmod -R a+rX /usr/local/share/merlin-assistant

sudo install -Dm755 "\${SCRIPT_DIR}/bin/merlin-assistant" /usr/local/bin/merlin-assistant
sudo ln -sf /usr/local/bin/merlin-assistant /usr/local/bin/goshawk-assistant
sudo ln -sf /usr/local/bin/merlin-assistant /usr/local/bin/merlin
sudo install -Dm644 "\${SCRIPT_DIR}/desktop/merlin-assistant.desktop" /usr/share/applications/merlin-assistant.desktop

sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-assistant.svg" /usr/share/pixmaps/merlin-assistant.svg
sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-assistant.svg" /usr/share/icons/hicolor/scalable/apps/merlin-assistant.svg
if [[ -f "\${SCRIPT_DIR}/assets/merlin-assistant.png" ]]; then
  sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-assistant.png" /usr/share/pixmaps/merlin-assistant.png
  sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-assistant.png" /usr/share/icons/hicolor/256x256/apps/merlin-assistant.png
fi

# Install theme-matched icons if Goshawk icon themes exist
if [[ -d /usr/share/icons/Goshawk/scalable/apps ]]; then
  src_icon="\${SCRIPT_DIR}/assets/merlin-goshawk.svg"
  [[ -f "\${src_icon}" ]] || src_icon="\${SCRIPT_DIR}/assets/merlin-assistant.svg"
  sudo install -Dm644 "\${src_icon}" /usr/share/icons/Goshawk/scalable/apps/merlin-assistant.svg
  sudo ln -sf merlin-assistant.svg /usr/share/icons/Goshawk/scalable/apps/merlin.svg
  command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
fi

for alpine_dir in /usr/share/icons/Alpine-Sur "\${TARGET_HOME}/.local/share/icons/Alpine-Sur"; do
  if [[ -d "\${alpine_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/assets/merlin-alpine.svg" ]]; then
    if [[ "\${alpine_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-alpine.svg" "\${alpine_dir}/scalable/apps/merlin-assistant.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${alpine_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/assets/merlin-alpine.svg" "\${alpine_dir}/scalable/apps/merlin-assistant.svg"
      chown "\${TARGET_USER}:" "\${alpine_dir}/scalable/apps/merlin-assistant.svg" 2>/dev/null || true
      command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${alpine_dir}" >/dev/null 2>&1 || true
    fi
  fi
done

for hyp_dir in /usr/share/icons/Goshawk-Hyperion "\${TARGET_HOME}/.local/share/icons/Goshawk-Hyperion"; do
  if [[ -d "\${hyp_dir}/scalable/apps" && -f "\${SCRIPT_DIR}/assets/merlin-hyperion.svg" ]]; then
    if [[ "\${hyp_dir}" == /usr/* ]]; then
      sudo install -Dm644 "\${SCRIPT_DIR}/assets/merlin-hyperion.svg" "\${hyp_dir}/scalable/apps/merlin-assistant.svg"
      sudo ln -sf merlin-assistant.svg "\${hyp_dir}/scalable/apps/merlin.svg"
      command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${hyp_dir}" >/dev/null 2>&1 || true
    else
      install -Dm644 "\${SCRIPT_DIR}/assets/merlin-hyperion.svg" "\${hyp_dir}/scalable/apps/merlin-assistant.svg"
      ln -sf merlin-assistant.svg "\${hyp_dir}/scalable/apps/merlin.svg"
      chown -h "\${TARGET_USER}:" "\${hyp_dir}/scalable/apps/merlin-assistant.svg" "\${hyp_dir}/scalable/apps/merlin.svg" 2>/dev/null || true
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
echo "✓ Merlin Assistant is installed!"
echo "  1. Configure a free local (Ollama) or cloud (Groq / OpenRouter / Gemini) provider:"
echo "     merlin-assistant --setup"
echo "  2. Launch from your Application Menu (System -> Merlin Assistant) or run:"
echo "     merlin-assistant"
echo ""
`;

  const uninstallScript = `#!/usr/bin/env bash
set -euo pipefail
echo "==> Uninstalling Merlin Assistant..."
pkill -f '/usr/local/bin/merlin-assistant' >/dev/null 2>&1 || true
sudo rm -rf /usr/local/share/merlin-assistant /usr/local/bin/merlin-assistant /usr/local/bin/goshawk-assistant /usr/local/bin/merlin \
  /usr/share/applications/merlin-assistant.desktop
sudo rm -f /usr/share/pixmaps/merlin-assistant.svg /usr/share/pixmaps/merlin-assistant.png \
  /usr/share/icons/hicolor/scalable/apps/merlin-assistant.svg \
  /usr/share/icons/hicolor/256x256/apps/merlin-assistant.png
command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
echo "✓ Merlin Assistant uninstalled (your local keys/chat history in ~/.config/merlin-assistant and ~/.local/share/merlin-assistant were preserved)."
`;

  const stageRoot = path.resolve(rootDir, '.tmp-merlin-pack');
  const stagePkg = path.resolve(stageRoot, 'merlin');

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

    fs.copyFileSync(binPath, path.join(stagePkg, 'bin', 'merlin-assistant'));
    fs.chmodSync(path.join(stagePkg, 'bin', 'merlin-assistant'), 0o755);

    if (fs.existsSync(desktopPath)) {
      fs.copyFileSync(desktopPath, path.join(stagePkg, 'desktop', 'merlin-assistant.desktop'));
    }
    if (fs.existsSync(svgIconPath)) {
      fs.copyFileSync(svgIconPath, path.join(stagePkg, 'assets', 'merlin-assistant.svg'));
    }
    if (fs.existsSync(pngIconPath)) {
      fs.copyFileSync(pngIconPath, path.join(stagePkg, 'assets', 'merlin-assistant.png'));
    }
    if (fs.existsSync(goshawkIconPath)) {
      fs.copyFileSync(goshawkIconPath, path.join(stagePkg, 'assets', 'merlin-goshawk.svg'));
    }
    if (fs.existsSync(alpineIconPath)) {
      fs.copyFileSync(alpineIconPath, path.join(stagePkg, 'assets', 'merlin-alpine.svg'));
    }
    if (fs.existsSync(hyperionIconPath)) {
      fs.copyFileSync(hyperionIconPath, path.join(stagePkg, 'assets', 'merlin-hyperion.svg'));
    }

    for (const scriptName of ['install-merlin.sh', 'install.sh']) {
      const p = path.join(stagePkg, scriptName);
      fs.writeFileSync(p, installScript, 'utf8');
      fs.chmodSync(p, 0o755);
    }
    const uninstallOut = path.join(stagePkg, 'uninstall.sh');
    fs.writeFileSync(uninstallOut, uninstallScript, 'utf8');
    fs.chmodSync(uninstallOut, 0o755);

    // Sync local goshawk-assistant/ launcher binary too
    const localDir = path.resolve(rootDir, 'goshawk-assistant');
    if (fs.existsSync(localDir)) {
      fs.copyFileSync(binPath, path.join(localDir, 'bin', 'goshawk-assistant'));
      fs.chmodSync(path.join(localDir, 'bin', 'goshawk-assistant'), 0o755);
    }

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', stageRoot, 'merlin'], { stdio: 'ignore' });
    fs.copyFileSync(outTar, legacyTar);
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/merlin.tar.gz & public/goshawk-assistant.tar.gz (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packMerlin();
  process.exit(0);
}
