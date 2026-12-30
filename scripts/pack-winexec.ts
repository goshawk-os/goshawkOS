import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

/**
 * Packages Goshawk Seamless Windows .exe/.msi Runner into a standalone Linux
 * tarball (`public/goshawk-winexec.tar.gz`) with a 1-command installer that
 * configures Wine/Proton silently, wires .exe/.msi MIME defaults, and pre-warms
 * the hidden compatibility prefix so double-clicking any .exe feels like Windows.
 */
export function packWinexec(rootDir: string = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const libSrc = path.resolve(airootfs, 'usr', 'local', 'lib', 'goshawk-winexec', 'winexec.py');
  const binWinexec = path.resolve(airootfs, 'usr', 'local', 'bin', 'goshawk-winexec');
  const binWincheck = path.resolve(airootfs, 'usr', 'local', 'bin', 'goshawk-wincheck');
  const binHelper = path.resolve(airootfs, 'usr', 'local', 'bin', 'apexos-exe-helper');
  const desktopApp = path.resolve(airootfs, 'usr', 'share', 'applications', 'apexos-exe-helper.desktop');
  const autostartWarmup = path.resolve(airootfs, 'etc', 'xdg', 'autostart', 'goshawk-winexec-warmup.desktop');
  const serviceMenu = path.resolve(airootfs, 'usr', 'share', 'kio', 'servicemenus', 'goshawk-winexec.desktop');

  if (!fs.existsSync(libSrc)) {
    throw new Error(`goshawk-winexec source not found at ${libSrc}`);
  }

  const stageRoot = path.resolve(rootDir, '.tmp-winexec-pack');
  const pkgDir = path.resolve(stageRoot, 'goshawk-winexec');
  const outTar = path.resolve(rootDir, 'public', 'goshawk-winexec.tar.gz');

  try {
    fs.rmSync(stageRoot, { recursive: true, force: true });
    fs.mkdirSync(path.resolve(pkgDir, 'lib'), { recursive: true });
    fs.mkdirSync(path.resolve(pkgDir, 'bin'), { recursive: true });
    fs.mkdirSync(path.resolve(pkgDir, 'share'), { recursive: true });

    fs.copyFileSync(libSrc, path.resolve(pkgDir, 'lib', 'winexec.py'));
    if (fs.existsSync(binWinexec)) fs.copyFileSync(binWinexec, path.resolve(pkgDir, 'bin', 'goshawk-winexec'));
    if (fs.existsSync(binWincheck)) fs.copyFileSync(binWincheck, path.resolve(pkgDir, 'bin', 'goshawk-wincheck'));
    if (fs.existsSync(binHelper)) fs.copyFileSync(binHelper, path.resolve(pkgDir, 'bin', 'apexos-exe-helper'));
    if (fs.existsSync(desktopApp)) fs.copyFileSync(desktopApp, path.resolve(pkgDir, 'share', 'apexos-exe-helper.desktop'));
    if (fs.existsSync(autostartWarmup)) fs.copyFileSync(autostartWarmup, path.resolve(pkgDir, 'share', 'goshawk-winexec-warmup.desktop'));
    if (fs.existsSync(serviceMenu)) fs.copyFileSync(serviceMenu, path.resolve(pkgDir, 'share', 'goshawk-winexec.desktop'));

    const installScript = `#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

echo "================================================================"
echo "  Goshawk Seamless Windows .exe / .msi Runner"
echo "  Double-click any .exe -> installs silently -> icon in All Apps"
echo "================================================================"

echo "==> Checking Wine compatibility runtime, winetricks, and icon extractor..."
if command -v pacman >/dev/null 2>&1; then
  if ! command -v wine >/dev/null 2>&1 && ! command -v wine64 >/dev/null 2>&1; then
    sudo pacman -S --needed --noconfirm wine wine-mono wine-gecko winetricks cabextract icoutils vkd3d lib32-vkd3d lib32-libcups samba || true
  else
    sudo pacman -S --needed --noconfirm wine-mono wine-gecko winetricks cabextract icoutils vkd3d lib32-vkd3d lib32-libcups samba || true
  fi
elif command -v apt-get >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y wine winetricks cabextract icoutils || true
elif command -v dnf >/dev/null 2>&1; then
  sudo dnf install -y wine winetricks cabextract icoutils || true
else
  echo "  ! Please make sure 'wine', 'winetricks', 'cabextract', and 'icoutils' are installed."
fi

echo "==> Installing Goshawk Seamless .exe Runner..."
sudo install -d -m 755 /usr/local/lib/goshawk-winexec /usr/share/kio/servicemenus
sudo install -m 755 "\${SCRIPT_DIR}/lib/winexec.py" /usr/local/lib/goshawk-winexec/winexec.py
sudo python3 -m compileall -q /usr/local/lib/goshawk-winexec || true

sudo install -Dm755 "\${SCRIPT_DIR}/bin/goshawk-winexec" /usr/local/bin/goshawk-winexec
if [[ -f "\${SCRIPT_DIR}/bin/goshawk-wincheck" ]]; then
  sudo install -Dm755 "\${SCRIPT_DIR}/bin/goshawk-wincheck" /usr/local/bin/goshawk-wincheck
fi
sudo install -Dm755 "\${SCRIPT_DIR}/bin/apexos-exe-helper" /usr/local/bin/apexos-exe-helper
sudo install -Dm644 "\${SCRIPT_DIR}/share/apexos-exe-helper.desktop" /usr/share/applications/apexos-exe-helper.desktop
sudo install -Dm644 "\${SCRIPT_DIR}/share/goshawk-winexec-warmup.desktop" /etc/xdg/autostart/goshawk-winexec-warmup.desktop
sudo install -Dm644 "\${SCRIPT_DIR}/share/goshawk-winexec.desktop" /usr/share/kio/servicemenus/goshawk-winexec.desktop

echo "==> Setting Goshawk Seamless Runner as exclusive default for .exe and .msi files..."
# Remove competing MimeType= claims from mockingbird.desktop (Mockingbird stays available via right-click menu)
for mb_desk in /usr/share/applications/mockingbird.desktop "\${HOME}/.local/share/applications/mockingbird.desktop"; do
  if [[ -f "\${mb_desk}" ]] && grep -q '^MimeType=' "\${mb_desk}"; then
    if [[ "\${mb_desk}" == /usr/* ]]; then
      sudo sed -i '/^MimeType=/d' "\${mb_desk}" || true
    else
      sed -i '/^MimeType=/d' "\${mb_desk}" || true
    fi
  fi
done

python3 - <<'PY'
import configparser, json, os
from pathlib import Path

# 1. Turn off Mockingbird's automatic .exe takeover if Mockingbird is installed
mb_cfg = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "mockingbird" / "settings.json"
if mb_cfg.is_file():
    try:
        data = json.loads(mb_cfg.read_text(encoding="utf-8"))
        if isinstance(data, dict) and data.get("default_for_windows_files"):
            data["default_for_windows_files"] = False
            mb_cfg.write_text(json.dumps(data, indent=2), encoding="utf-8")
            print("  * Disabled Mockingbird default .exe takeover")
    except Exception:
        pass

# 2. Force apexos-exe-helper.desktop (goshawk-winexec) as default & remove mockingbird.desktop across ALL KDE/XDG mimeapps files
mimes = [
    "application/x-ms-dos-executable",
    "application/x-msdownload",
    "application/x-msi",
    "application/vnd.microsoft.portable-executable",
    "application/x-dosexec",
    "application/x-ms-ne-executable",
]
cfg_home = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
data_home = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
targets = [
    cfg_home / "mimeapps.list",
    cfg_home / "kde-mimeapps.list",
    data_home / "applications" / "mimeapps.list",
]
for path in targets:
    path.parent.mkdir(parents=True, exist_ok=True)
    cp = configparser.RawConfigParser(interpolation=None)
    cp.optionxform = str
    if path.is_file():
        try:
            cp.read(path, encoding="utf-8")
        except Exception:
            pass
    for sec in ("Default Applications", "Added Associations", "Removed Associations"):
        if not cp.has_section(sec):
            cp.add_section(sec)
    for m in mimes:
        cp.set("Default Applications", m, "apexos-exe-helper.desktop")
        added = [x.strip() for x in cp.get("Added Associations", m, fallback="").split(";") if x.strip()]
        cleaned_added = ["apexos-exe-helper.desktop"] + [
            x for x in added if x not in ("apexos-exe-helper.desktop", "mockingbird.desktop")
        ]
        cp.set("Added Associations", m, ";".join(cleaned_added) + ";")
        removed = [x.strip() for x in cp.get("Removed Associations", m, fallback="").split(";") if x.strip()]
        if "mockingbird.desktop" not in removed:
            removed.append("mockingbird.desktop")
        removed = [x for x in removed if x != "apexos-exe-helper.desktop"]
        cp.set("Removed Associations", m, ";".join(removed) + ";")
    with open(path, "w", encoding="utf-8") as f:
        cp.write(f, space_around_delimiters=False)
PY

if command -v xdg-mime >/dev/null 2>&1; then
  xdg-mime default apexos-exe-helper.desktop \\
    application/x-ms-dos-executable \\
    application/x-msdownload \\
    application/x-msi \\
    application/vnd.microsoft.portable-executable \\
    application/x-dosexec \\
    application/x-ms-ne-executable || true
fi

if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications 2>/dev/null || true
  update-desktop-database "\${HOME}/.local/share/applications" 2>/dev/null || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Pre-warming silent Windows compatibility layer (one-time, ~10 seconds)..."
/usr/local/bin/goshawk-winexec --warmup || true

echo ""
echo "All set! Double-click any .exe or .msi file and it will open seamlessly"
echo "with zero Wine/Bottles popups and automatically place its icon in All Apps."
echo ""
echo "Tip: Right-click any portable .exe in Dolphin -> 'Windows App Options -> Add Portable App to All Apps'."
echo ""
`;

    const installPath = path.resolve(pkgDir, 'install-winexec.sh');
    fs.writeFileSync(installPath, installScript, 'utf8');
    fs.chmodSync(installPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', stageRoot, 'goshawk-winexec'], { stdio: 'ignore' });

    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/goshawk-winexec.tar.gz (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  packWinexec();
}
