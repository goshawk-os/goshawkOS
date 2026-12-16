import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck,
  HardDrive,
  RefreshCw,
  Terminal,
  Usb,
} from 'lucide-react';
import type { GoshawkPageId, GoshawkReleaseInfo } from './types';
import { downloadVerifiedAegisWindowsZip } from '../../utils/downloadAegisWindows';
import { downloadVerifiedRavenLinuxTarGz } from '../../utils/downloadRavenLinux';
import { downloadVerifiedTarGz } from '../../utils/downloadVerifiedArchive';

interface GoshawkDownloadPageProps {
  releaseInfo: GoshawkReleaseInfo;
  onNavigate: (page: GoshawkPageId) => void;
}

type PrismIconTab = 'apps' | 'places' | 'devices' | 'mimetypes' | 'status';

const PRISM_ICON_CATALOG: Record<PrismIconTab, Array<{ file: string; label: string }>> = {
  apps: [
    { file: 'nvidia-settings.svg', label: 'GPU / NVIDIA' },
    { file: 'input-gaming.svg', label: 'Gaming' },
    { file: 'steam.svg', label: 'Steam' },
    { file: 'dolphin.svg', label: 'Dolphin' },
    { file: 'konsole.svg', label: 'Konsole' },
    { file: 'systemsettings.svg', label: 'Settings' },
    { file: 'firefox.svg', label: 'Firefox' },
    { file: 'aegis.svg', label: 'Aegis' },
    { file: 'google-chrome.svg', label: 'Chrome' },
    { file: 'lyrebird.svg', label: 'Lyrebird' },
    { file: 'code.svg', label: 'VS Code' },
    { file: 'discord.svg', label: 'Discord' },
    { file: 'spotify.svg', label: 'Spotify' },
    { file: 'raven.svg', label: 'Raven' },
    { file: 'obs-studio.svg', label: 'OBS Studio' },
    { file: 'telegram.svg', label: 'Telegram' },
    { file: 'blender.svg', label: 'Blender' },
    { file: 'mockingbird.svg', label: 'Mockingbird' },
    { file: 'discover.svg', label: 'Discover' },
    { file: 'plasma-systemmonitor.svg', label: 'Sys Monitor' },
    { file: 'obsidian.svg', label: 'Obsidian' },
    { file: 'bitwarden.svg', label: 'Bitwarden' },
    { file: 'gimp.svg', label: 'GIMP / Krita' },
    { file: 'goshawk-logo.svg', label: 'Goshawk' },
  ],
  places: [
    { file: 'folder.svg', label: 'Folder' },
    { file: 'user-home.svg', label: 'Home' },
    { file: 'folder-downloads.svg', label: 'Downloads' },
    { file: 'folder-documents.svg', label: 'Documents' },
    { file: 'folder-pictures.svg', label: 'Pictures' },
    { file: 'folder-music.svg', label: 'Music' },
    { file: 'folder-videos.svg', label: 'Videos' },
    { file: 'folder-games.svg', label: 'Games' },
    { file: 'folder-development.svg', label: 'Code' },
    { file: 'user-desktop.svg', label: 'Desktop' },
    { file: 'user-trash.svg', label: 'Trash' },
    { file: 'user-trash-full.svg', label: 'Trash Full' },
  ],
  devices: [
    { file: 'drive-harddisk.svg', label: 'Hard Drive' },
    { file: 'drive-harddisk-solidstate.svg', label: 'NVMe SSD' },
    { file: 'drive-harddisk-root.svg', label: 'System Drive' },
    { file: 'drive-removable-media.svg', label: 'USB Drive' },
    { file: 'drive-optical.svg', label: 'Optical Disc' },
    { file: 'drive-partition.svg', label: 'Partition' },
    { file: 'media-flash-sd-mmc.svg', label: 'SD Card' },
    { file: 'network-server.svg', label: 'Network NAS' },
    { file: 'computer.svg', label: 'Computer' },
    { file: 'cpu.svg', label: 'Processor' },
    { file: 'video-display.svg', label: 'Display' },
    { file: 'input-keyboard.svg', label: 'Keyboard' },
    { file: 'input-mouse.svg', label: 'Mouse' },
    { file: 'input-touchpad.svg', label: 'Touchpad' },
    { file: 'camera-web.svg', label: 'Webcam' },
    { file: 'audio-headphones.svg', label: 'Headphones' },
    { file: 'audio-speakers.svg', label: 'Speakers' },
    { file: 'audio-input-microphone.svg', label: 'Microphone' },
    { file: 'battery.svg', label: 'Battery' },
    { file: 'network-wired.svg', label: 'Ethernet' },
    { file: 'network-wireless.svg', label: 'Wi-Fi' },
    { file: 'phone.svg', label: 'Phone' },
    { file: 'tablet.svg', label: 'Tablet' },
    { file: 'printer.svg', label: 'Printer' },
  ],
  mimetypes: [
    { file: 'application-pdf.svg', label: 'PDF' },
    { file: 'text-plain.svg', label: 'Text' },
    { file: 'text-markdown.svg', label: 'Markdown' },
    { file: 'application-msword.svg', label: 'Word Doc' },
    { file: 'application-vnd.ms-excel.svg', label: 'Spreadsheet' },
    { file: 'application-vnd.ms-powerpoint.svg', label: 'Slides' },
    { file: 'image-x-generic.svg', label: 'Image' },
    { file: 'video-x-generic.svg', label: 'Video' },
    { file: 'audio-x-generic.svg', label: 'Audio' },
    { file: 'application-x-archive.svg', label: 'Archive' },
    { file: 'application-x-cd-image.svg', label: 'ISO Image' },
    { file: 'application-x-ms-dos-executable.svg', label: 'Windows EXE' },
    { file: 'application-x-executable.svg', label: 'Linux App' },
    { file: 'application-x-desktop.svg', label: 'Launcher' },
    { file: 'text-x-script.svg', label: 'Shell Script' },
    { file: 'text-x-python.svg', label: 'Python' },
    { file: 'application-javascript.svg', label: 'JS / TS' },
    { file: 'text-html.svg', label: 'HTML / Code' },
    { file: 'application-json.svg', label: 'JSON / Config' },
    { file: 'application-vnd.sqlite3.svg', label: 'Database' },
    { file: 'application-x-pem-key.svg', label: 'Key / Cert' },
    { file: 'font-x-generic.svg', label: 'Font' },
    { file: 'application-x-bittorrent.svg', label: 'Torrent' },
    { file: 'application-x-blender.svg', label: '3D Model' },
  ],
  status: [
    { file: 'audio-volume-high.svg', label: 'Volume' },
    { file: 'audio-volume-muted.svg', label: 'Muted' },
    { file: 'microphone-sensitivity-high.svg', label: 'Microphone' },
    { file: 'network-wireless-connected-100.svg', label: 'Wi-Fi' },
    { file: 'network-wired-activated.svg', label: 'Ethernet' },
    { file: 'network-vpn.svg', label: 'VPN' },
    { file: 'battery-full.svg', label: 'Battery' },
    { file: 'battery-charging.svg', label: 'Charging' },
    { file: 'brightness-high.svg', label: 'Brightness' },
    { file: 'preferences-system-bluetooth.svg', label: 'Bluetooth' },
    { file: 'notifications.svg', label: 'Notifications' },
    { file: 'klipper.svg', label: 'Clipboard' },
    { file: 'device-notifier.svg', label: 'USB Devices' },
    { file: 'update-high.svg', label: 'Updates' },
    { file: 'media-playback-playing.svg', label: 'Media' },
    { file: 'plasmavault.svg', label: 'Vault' },
    { file: 'kdeconnect-tray.svg', label: 'KDE Connect' },
    { file: 'input-keyboard.svg', label: 'Keyboard' },
    { file: 'mockingbird-tray.svg', label: 'Mockingbird' },
    { file: 'steam_tray_mono.svg', label: 'Steam Tray' },
    { file: 'discord-tray.svg', label: 'Discord Tray' },
    { file: 'obs-tray.svg', label: 'OBS Tray' },
    { file: 'weather-clear.svg', label: 'Weather' },
    { file: 'system-shutdown.svg', label: 'Power' },
  ],
};

export const GoshawkDownloadPage: React.FC<GoshawkDownloadPageProps> = ({
  releaseInfo,
  onNavigate,
}) => {
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedUpdateCmd, setCopiedUpdateCmd] = useState(false);
  const [copiedMbCmd, setCopiedMbCmd] = useState(false);
  const [copiedPrismCmd, setCopiedPrismCmd] = useState(false);
  const [copiedPrismThemeCmd, setCopiedPrismThemeCmd] = useState(false);
  const [prismTab, setPrismTab] = useState<PrismIconTab>('apps');
  const [copiedWinexecCmd, setCopiedWinexecCmd] = useState(false);
  const [copiedAegisCmd, setCopiedAegisCmd] = useState(false);
  const [copiedRavenCmd, setCopiedRavenCmd] = useState(false);
  const [downloadingRaven, setDownloadingRaven] = useState(false);
  const [ravenErr, setRavenErr] = useState('');
  const [downloadingAegisWin, setDownloadingAegisWin] = useState(false);
  const [aegisWinErr, setAegisWinErr] = useState('');
  const [downloadingArchive, setDownloadingArchive] = useState<string | null>(null);
  const [archiveErrs, setArchiveErrs] = useState<Record<string, string>>({});
  const [aegisPlatform, setAegisPlatform] = useState<'linux' | 'windows'>(() =>
    typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent || '')
      ? 'windows'
      : 'linux'
  );
  const installCmd = 'curl -fsSL https://goshawk-os.com/install-goshawk | bash';
  const mockingbirdInstallCmd = 'curl -fsSL https://goshawk-os.com/install-mockingbird | sudo bash';
  const isPreviewHost =
    typeof window !== 'undefined' &&
    /\.(run\.app|googleusercontent\.com)$/i.test(window.location?.hostname || '');
  const winexecInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-winexec.tar.gz && bash ./goshawk-winexec/install-winexec.sh'
    : 'curl -fsSL https://goshawk-os.com/install-winexec | bash';
  const updateCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-update-pack.tar.gz && bash ./goshawk-update-pack/update-goshawk.sh'
    : 'curl -fsSL https://goshawk-os.com/update-goshawk | bash';
  const ravenInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/raven.tar.gz && bash ./raven/install-raven.sh'
    : 'curl -fsSL https://goshawk-os.com/install-raven | bash';
  const aegisLinuxInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/aegis-browser.tar.gz && bash ./aegis-browser/install.sh'
    : 'curl -fsSL https://goshawk-os.com/download/aegis-browser.tar.gz | tar -xz && bash ./aegis-browser/install.sh';
  const aegisWindowsInstallCmd = isPreviewHost
    ? 'Expand-Archive "$env:USERPROFILE\\Downloads\\aegis-browser-windows.zip" "$env:TEMP\\aegis-win" -Force; & "$env:TEMP\\aegis-win\\aegis-browser-windows\\install.ps1"'
    : '$z="$env:TEMP\\aegis-win.zip"; iwr "https://goshawk-os.com/download/aegis-browser-windows.zip" -OutFile $z; Expand-Archive $z "$env:TEMP\\aegis-win" -Force; & "$env:TEMP\\aegis-win\\aegis-browser-windows\\install.ps1"';
  const aegisInstallCmd =
    aegisPlatform === 'windows' ? aegisWindowsInstallCmd : aegisLinuxInstallCmd;
  const aegisDownloadHref =
    aegisPlatform === 'windows'
      ? '/download/aegis-browser-windows.zip?v=3'
      : '/download/aegis-browser.tar.gz';
  const aegisDownloadFile =
    aegisPlatform === 'windows' ? 'aegis-browser-windows.zip' : 'aegis-browser.tar.gz';

  const handleVerifiedTarGzClick =
    (archiveFilename: string) => async (e: React.MouseEvent<HTMLAnchorElement>) => {
      e.preventDefault();
      if (downloadingArchive) return;
      setArchiveErrs((prev) => ({ ...prev, [archiveFilename]: '' }));
      setDownloadingArchive(archiveFilename);
      try {
        const result = await downloadVerifiedTarGz(archiveFilename);
        if (!result.ok && result.error) {
          setArchiveErrs((prev) => ({ ...prev, [archiveFilename]: result.error || 'Download failed.' }));
        }
      } finally {
        setDownloadingArchive(null);
      }
    };

  const handleAegisDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (aegisPlatform !== 'windows') {
      if (downloadingArchive) return;
      setAegisWinErr('');
      setDownloadingArchive('aegis-browser.tar.gz');
      try {
        const result = await downloadVerifiedTarGz('aegis-browser.tar.gz');
        if (!result.ok && result.error) {
          setAegisWinErr(result.error);
        }
      } finally {
        setDownloadingArchive(null);
      }
      return;
    }
    if (downloadingAegisWin) return;
    setAegisWinErr('');
    setDownloadingAegisWin(true);
    try {
      const result = await downloadVerifiedAegisWindowsZip();
      if (!result.ok && result.error) {
        setAegisWinErr(result.error);
      }
    } finally {
      setDownloadingAegisWin(false);
    }
  };

  const handleRavenDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (downloadingRaven) return;
    setRavenErr('');
    setDownloadingRaven(true);
    try {
      const result = await downloadVerifiedRavenLinuxTarGz();
      if (!result.ok && result.error) {
        setRavenErr(result.error);
      }
    } finally {
      setDownloadingRaven(false);
    }
  };

  const prismInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-prism-icons.tar.gz && bash goshawk-prism-icons/install-goshawk-prism-icons.sh'
    : 'curl -fsSL https://goshawk-os.com/download/goshawk-prism-icons.tar.gz | tar -xz && bash goshawk-prism-icons/install-goshawk-prism-icons.sh';
  const prismThemeInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-prism-theme.tar.gz && sudo bash goshawk-prism-theme/install-goshawk-prism-theme.sh --system'
    : 'curl -fsSL https://goshawk-os.com/download/goshawk-prism-theme.tar.gz | tar -xz && sudo bash goshawk-prism-theme/install-goshawk-prism-theme.sh --system';

  const copyCommand = () => {
    navigator.clipboard?.writeText(installCmd).catch(() => {});
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 2200);
  };

  const copyUpdateCommand = () => {
    navigator.clipboard?.writeText(updateCmd).catch(() => {});
    setCopiedUpdateCmd(true);
    window.setTimeout(() => setCopiedUpdateCmd(false), 2200);
  };

  const copyMockingbirdCommand = () => {
    navigator.clipboard?.writeText(mockingbirdInstallCmd).catch(() => {});
    setCopiedMbCmd(true);
    window.setTimeout(() => setCopiedMbCmd(false), 2200);
  };

  const copyWinexecCommand = () => {
    navigator.clipboard?.writeText(winexecInstallCmd).catch(() => {});
    setCopiedWinexecCmd(true);
    window.setTimeout(() => setCopiedWinexecCmd(false), 2200);
  };

  const copyPrismCommand = () => {
    navigator.clipboard?.writeText(prismInstallCmd).catch(() => {});
    setCopiedPrismCmd(true);
    window.setTimeout(() => setCopiedPrismCmd(false), 2200);
  };

  const copyAegisCommand = () => {
    navigator.clipboard?.writeText(aegisInstallCmd).catch(() => {});
    setCopiedAegisCmd(true);
    window.setTimeout(() => setCopiedAegisCmd(false), 2200);
  };

  const copyRavenCommand = () => {
    navigator.clipboard?.writeText(ravenInstallCmd).catch(() => {});
    setCopiedRavenCmd(true);
    window.setTimeout(() => setCopiedRavenCmd(false), 2200);
  };

  const copyPrismThemeCommand = () => {
    navigator.clipboard?.writeText(prismThemeInstallCmd).catch(() => {});
    setCopiedPrismThemeCmd(true);
    window.setTimeout(() => setCopiedPrismThemeCmd(false), 2200);
  };

  return (
    <div className="max-w-5xl mx-auto px-5 sm:px-8 py-14 space-y-10">
      <div className="space-y-3">
        <p className="text-[13px] font-semibold text-[#38BDF8]">
          Goshawk OS {releaseInfo.version} ({releaseInfo.codename})
        </p>
        <h1 className="text-[34px] sm:text-[42px] font-extrabold tracking-[-0.02em] text-white">
          Download Goshawk OS
        </h1>
        <p className="text-[15px] text-slate-300 max-w-2xl leading-relaxed">
          Free for desktop and laptop PCs. Boot the Live USB to test everything safely before
          installing, or install directly alongside Windows.
        </p>
      </div>

      {releaseInfo.pauseState?.paused && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-[15px] font-bold text-amber-200">{releaseInfo.pauseState.title}</h2>
            <p className="text-[13px] text-amber-100/90">{releaseInfo.pauseState.message}</p>
            <p className="text-[12px] text-amber-300/80">
              Estimated return: {releaseInfo.pauseState.estimatedReturn}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-2xl border border-white/[0.12] bg-[#0F141E] p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-[20px] font-bold text-white">Full Bootable ISO Image</h2>
            <p className="text-[13px] text-slate-400">
              {releaseInfo.isoFilename} · {releaseInfo.architecture}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">Desktop</div>
              <div className="font-semibold text-white mt-0.5">{releaseInfo.desktop}</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3">
              <div className="text-[11px] text-slate-400">Kernel Stack</div>
              <div className="font-semibold text-white mt-0.5">{releaseInfo.kernel}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={releaseInfo.r2IsoUrl}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[14px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Direct Download ISO</span>
            </a>
            <a
              href={releaseInfo.r2TorrentUrl}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-200 text-[14px] font-medium"
            >
              <span>Download Torrent</span>
            </a>
            <a
              href={releaseInfo.r2Sha256Url}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-slate-300 text-[14px] font-medium"
            >
              <FileCheck className="w-4 h-4" />
              <span>SHA256</span>
            </a>
          </div>

          <div className="text-[12px] text-slate-400">
            Mirror: <span className="text-slate-200">{releaseInfo.r2MirrorHost}</span> · Live USB
            login: <code className="text-sky-300">apex</code> / <code className="text-sky-300">apex</code>
          </div>
        </div>

        <div className="md:col-span-5 rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Usb className="w-5 h-5 text-[#38BDF8]" />
            <h2 className="text-[17px] font-bold text-white">Minimum PC Requirements</h2>
          </div>
          <ul className="space-y-2.5 text-[13px] text-slate-300">
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>64-bit Intel or AMD processor (x86-64-v3 recommended)</span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>4 GB RAM minimum (8 GB+ recommended for gaming)</span>
            </li>
            <li className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-slate-400 shrink-0" />
              <span>30 GB free disk space + 8 GB USB stick</span>
            </li>
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('install')}
            className="w-full py-2.5 rounded-xl border border-white/[0.14] hover:bg-white/[0.06] text-white text-[13px] font-semibold cursor-pointer"
          >
            Open Step-by-Step USB Setup Guide
          </button>
        </div>
      </div>

      {/* Aegis Browser — Clean, Fast, Zero-Telemetry Neon Chromium Browser */}
      <div className="rounded-xl border border-[#00F0FF]/35 bg-[#060911] p-6 space-y-5 shadow-[0_0_48px_rgba(0,240,255,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/aegis.svg"
              alt="Aegis Browser"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[20px] font-bold tracking-tight text-white">
                Aegis Browser — Zero-Telemetry Neon Chromium
              </h2>
              <p className="text-[13px] text-[#9AB2CC] mt-0.5">
                Ungoogled / Hardened Chromium · 166 native C++ tracker rules · 35 URL tracking parameters stripped · Sec-GPC &amp; fingerprint guard · 1-click Compatibility Mode · Neon Obsidian theme
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-lg bg-[#0B111E] border border-white/[0.1] p-1">
              <button
                type="button"
                onClick={() => {
                  setAegisPlatform('linux');
                  setCopiedAegisCmd(false);
                }}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  aegisPlatform === 'linux'
                    ? 'bg-[#00E5FF] text-[#05080F]'
                    : 'text-[#9AB2CC] hover:text-white'
                }`}
              >
                Linux
              </button>
              <button
                type="button"
                onClick={() => {
                  setAegisPlatform('windows');
                  setCopiedAegisCmd(false);
                }}
                className={`px-3 py-1.5 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  aegisPlatform === 'windows'
                    ? 'bg-[#00E5FF] text-[#05080F]'
                    : 'text-[#9AB2CC] hover:text-white'
                }`}
              >
                Windows 10/11
              </button>
            </div>
            <a
              href="/aegis"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/18 text-[#C8F8FF] text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              <span>Open Live Preview</span>
            </a>
            <a
              href={aegisDownloadHref}
              download={aegisDownloadFile}
              onClick={handleAegisDownloadClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00E5FF] hover:bg-[#3BF0FF] text-[#05080F] text-[13px] font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {aegisPlatform === 'windows'
                  ? downloadingAegisWin
                    ? 'Preparing ZIP…'
                    : 'Download for Windows (.zip)'
                  : downloadingArchive === 'aegis-browser.tar.gz'
                    ? 'Preparing archive…'
                    : 'Download for Linux (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>

        {aegisWinErr && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {aegisWinErr}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
          <div className="rounded-lg bg-[#0B111E] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Zero Telemetry</div>
            <div className="text-[#8AA4C2] text-[11.5px]">
              {aegisPlatform === 'windows'
                ? 'HKCU policy lock · no Admin UAC needed'
                : 'No UMA, pings, sync, or Privacy Sandbox'}
            </div>
          </div>
          <div className="rounded-lg bg-[#0B111E] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Native C++ Shield</div>
            <div className="text-[#8AA4C2] text-[11.5px]">MV3 DNR blocking + clean URL params</div>
          </div>
          <div className="rounded-lg bg-[#0B111E] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Full Compatibility</div>
            <div className="text-[#8AA4C2] text-[11.5px]">WebRTC &amp; OAuth safe + 1-click site bypass</div>
          </div>
          <div className="rounded-lg bg-[#0B111E] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">
              {aegisPlatform === 'windows' ? 'Windows Native Setup' : 'Neon Obsidian UI'}
            </div>
            <div className="text-[#8AA4C2] text-[11.5px]">
              {aegisPlatform === 'windows'
                ? 'Auto Ungoogled Chromium, ICO & Default Apps'
                : 'Native dark chrome + instant local New Tab'}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {aegisPlatform === 'windows' && (
            <p className="text-[12px] text-[#9AB2CC]">
              Extract <code className="text-white font-mono">aegis-browser-windows.zip</code> and double-click{' '}
              <code className="text-[#00F0FF] font-mono">Install-Aegis.bat</code>, or run in PowerShell:
            </p>
          )}
          <div className="flex items-center justify-between gap-3 rounded-lg bg-[#04070D] border border-[#00F0FF]/25 px-4 py-3 font-mono text-[12px] text-[#00F0FF] overflow-x-auto">
            <code className="whitespace-nowrap">{aegisInstallCmd}</code>
            <button
              type="button"
              onClick={copyAegisCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedAegisCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAegisCmd ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Raven Media Player — Universal Obsidian-Glass Media Player (Preinstalled Default) */}
      <div className="rounded-xl border border-[#8B5CF6]/35 bg-[#08070F] p-6 space-y-5 shadow-[0_0_48px_rgba(139,92,246,0.09)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/raven.svg"
              alt="Raven Media Player"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[20px] font-bold tracking-tight text-white">
                Raven Media Player — Universal Obsidian-Glass Player
              </h2>
              <p className="text-[13px] text-[#B8C4DC] mt-0.5">
                Preinstalled default player in Goshawk OS · Powered by libmpv &amp; FFmpeg · MKV, MP4, HEVC, AV1, FLAC, Opus, HLS &amp; RTSP · 10-band Audio EQ · Chapter scrub bar · Picture controls
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/raven"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#8B5CF6]/45 bg-[#8B5CF6]/12 hover:bg-[#8B5CF6]/20 text-[#DDD6FE] text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              <span>Open Live Preview</span>
            </a>
            <a
              href="/download/raven.tar.gz"
              download="raven.tar.gz"
              onClick={handleRavenDownloadClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] hover:brightness-110 text-[#050609] text-[13px] font-bold transition-all whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingRaven ? 'Preparing archive…' : 'Download for Linux (.tar.gz)'}</span>
            </a>
          </div>
        </div>

        {ravenErr && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {ravenErr}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
          <div className="rounded-lg bg-[#0E0D18] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Every Format</div>
            <div className="text-[#9AA8C4] text-[11.5px]">
              MKV, MP4, AVI, WebM, HEVC, AV1, FLAC, DTS &amp; streams
            </div>
          </div>
          <div className="rounded-lg bg-[#0E0D18] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Hardware GPU Decode</div>
            <div className="text-[#9AA8C4] text-[11.5px]">
              VA-API, NVDEC &amp; 10-bit HDR tone mapping
            </div>
          </div>
          <div className="rounded-lg bg-[#0E0D18] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">10-Band EQ &amp; Subtitles</div>
            <div className="text-[#9AA8C4] text-[11.5px]">
              FFmpeg presets, live audio visualizer &amp; ±0.1s sync
            </div>
          </div>
          <div className="rounded-lg bg-[#0E0D18] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Theme-Matched &amp; Embedded</div>
            <div className="text-[#9AA8C4] text-[11.5px]">
              Embedded OpenGL video, Goshawk/Coast/Prism icons &amp; hidden mpv engine
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#05050B] border border-[#8B5CF6]/25 px-4 py-3 font-mono text-[12px] text-[#C4B5FD] overflow-x-auto">
          <code className="whitespace-nowrap">{ravenInstallCmd}</code>
          <button
            type="button"
            onClick={copyRavenCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedRavenCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedRavenCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Seamless Windows App Runner — Double-Click .exe / .msi Installer Integration */}
      <div className="rounded-2xl border border-sky-400/30 bg-[#0B1220] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/goshawk-prism-preview/mimetypes/application-x-ms-dos-executable.svg"
              alt="Seamless Windows App Runner"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[20px] font-bold tracking-tight text-white">
                Seamless Windows App Runner — Double-Click .exe &amp; .msi Apps
              </h2>
              <p className="text-[13px] text-slate-400 mt-0.5">
                Included preinstalled in Goshawk OS · Powers Condor&apos;s 46-app Windows Store · Per-app isolated sandboxes · Auto VC++ 2022, .NET 4.8, WebView2 &amp; Corefonts
              </p>
            </div>
          </div>

          <a
            href="/download/goshawk-winexec.tar.gz"
            download="goshawk-winexec.tar.gz"
            onClick={handleVerifiedTarGzClick('goshawk-winexec.tar.gz')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingArchive === 'goshawk-winexec.tar.gz'
                ? 'Preparing archive…'
                : 'Download Runner (.tar.gz)'}
            </span>
          </a>
        </div>

        {archiveErrs['goshawk-winexec.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['goshawk-winexec.tar.gz']}
          </p>
        )}

        <p className="text-[13.5px] text-slate-300 leading-relaxed">
          Powers both one-click Windows installs inside <strong className="text-white">Condor&apos;s Windows App Store</strong> and
          direct double-clicking of <code className="text-sky-300">.exe</code> and{' '}
          <code className="text-sky-300">.msi</code> installers in Dolphin (such as Notepad++,
          foobar2000, Mp3tag, 7-Zip, IrfanView, or Paint.NET). Runs quietly with zero Wine or
          Bottles dialogs, supports per-app isolated sandboxes, prepares VC++ 2022, .NET 4.8,
          WebView2, and Windows fonts automatically, and lets you right-click any portable{' '}
          <code className="text-sky-300">.exe</code> to pin it straight to All Apps.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
          <div className="rounded-lg bg-[#0F182A] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Condor Store &amp; .exe</div>
            <div className="text-slate-400 text-[11.5px]">
              One-click Winget installs or double-click any .exe/.msi in Dolphin
            </div>
          </div>
          <div className="rounded-lg bg-[#0F182A] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Isolated Sandboxes</div>
            <div className="text-slate-400 text-[11.5px]">
              Per-app prefixes keep complex apps clean and conflict-free
            </div>
          </div>
          <div className="rounded-lg bg-[#0F182A] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Auto Runtimes &amp; DXVK</div>
            <div className="text-slate-400 text-[11.5px]">
              VC++ 2022, .NET 4.8, WebView2, Corefonts &amp; Vulkan ready
            </div>
          </div>
          <div className="rounded-lg bg-[#0F182A] border border-white/[0.08] px-3.5 py-2.5">
            <div className="font-semibold text-white">Mockingbird Fallback</div>
            <div className="text-slate-400 text-[11.5px]">
              Right-click any installer to open in a Windows 11 Coherence VM
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-sky-400/25 px-4 py-3 font-mono text-[12.5px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{winexecInstallCmd}</code>
          <button
            type="button"
            onClick={copyWinexecCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedWinexecCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedWinexecCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Goshawk Prism — Complete Frosted Neon KDE Plasma 6 Global Theme */}
      <div className="rounded-2xl border border-cyan-400/30 bg-[#0B121D] p-6 space-y-5 shadow-[0_0_40px_rgba(0,219,255,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/goshawk-prism-preview/apps/goshawk-logo.svg"
              alt="Goshawk Prism Global Theme"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[19px] font-bold text-[#E8FBFF]">
                Goshawk Prism Global Theme — Frosted Neon Suite (The Works)
              </h2>
              <p className="text-[13px] text-cyan-200/75">
                Keeps the Goshawk Dark layout · Neon Window Borders · Frosted Glass Kvantum &amp; Search Boxes · Luminous Text &amp; Clock · SDDM Login Screen · Animated Splash · 4K Wallpaper · Full Prism Icon Pack
              </p>
            </div>
          </div>
          <a
            href="/download/goshawk-prism-theme.tar.gz"
            download="goshawk-prism-theme.tar.gz"
            onClick={handleVerifiedTarGzClick('goshawk-prism-theme.tar.gz')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1E82FF] via-[#00DBFF] to-[#34FBA8] hover:brightness-110 text-[#05101B] text-[13px] font-bold transition-all"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingArchive === 'goshawk-prism-theme.tar.gz'
                ? 'Preparing archive…'
                : 'Download Full Global Theme (.tar.gz)'}
            </span>
          </a>
        </div>

        {archiveErrs['goshawk-prism-theme.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['goshawk-prism-theme.tar.gz']}
          </p>
        )}

        {/* Live visual preview of the Frosted Neon desktop, window border, search box & taskbar */}
        <div className="relative rounded-xl overflow-hidden border border-cyan-400/25 bg-[#070E18] aspect-[16/7.5] min-h-[210px]">
          <img
            src="/goshawk-prism-preview/prism-wallpaper.jpg"
            alt="Goshawk Prism 4K Wallpaper"
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060C15]/80 via-transparent to-transparent" />

          {/* Simulated Frosted Neon Window + Search Box */}
          <div className="absolute inset-x-4 sm:inset-x-10 top-4 sm:top-6 bottom-14 rounded-xl border border-cyan-300/45 bg-[#0A1624]/75 backdrop-blur-md shadow-[0_0_26px_rgba(0,219,255,0.22)] flex flex-col overflow-hidden">
            <div className="h-8 px-3 border-b border-cyan-400/25 bg-gradient-to-r from-[#1E82FF]/15 via-[#00DBFF]/10 to-[#34FBA8]/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img src="/goshawk-prism-preview/apps/dolphin.svg" alt="" className="w-4 h-4" />
                <span className="text-[11px] font-semibold text-[#E8FBFF]">Goshawk Prism — Frosted Neon Window &amp; Search</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-[#34FBA8]/80 bg-[#34FBA8]/25" />
                <span className="w-2.5 h-2.5 rounded-full border border-[#00DBFF]/80 bg-[#00DBFF]/25" />
                <span className="w-2.5 h-2.5 rounded-full border border-[#FF5C8A]/80 bg-[#FF5C8A]/25" />
              </div>
            </div>
            <div className="p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 flex-1">
              <div className="w-full sm:max-w-xs rounded-lg border border-cyan-300/55 bg-[#06111D]/85 px-3 py-1.5 text-[11.5px] text-[#E4F9FF] shadow-[0_0_14px_rgba(0,219,255,0.2)] flex items-center justify-between">
                <span className="text-cyan-200/75">Search apps, files &amp; devices...</span>
                <span className="text-[10px] font-mono text-[#34FBA8]">Ctrl+K</span>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <img src="/goshawk-prism-preview/devices/cpu.svg" alt="" className="w-8 h-8" />
                <img src="/goshawk-prism-preview/devices/drive-harddisk-solidstate.svg" alt="" className="w-8 h-8" />
                <img src="/goshawk-prism-preview/mimetypes/application-pdf.svg" alt="" className="w-8 h-8" />
                <img src="/goshawk-prism-preview/mimetypes/application-x-ms-dos-executable.svg" alt="" className="w-8 h-8" />
              </div>
            </div>
          </div>

          {/* Simulated Goshawk Dark-layout Frosted Neon Bottom Taskbar */}
          <div className="absolute inset-x-0 bottom-0 h-10 bg-[#07111D]/80 backdrop-blur-md border-t border-cyan-400/35 px-4 flex items-center justify-between">
            <div className="w-12" />
            <div className="flex items-center gap-3">
              <img src="/goshawk-prism-preview/apps/goshawk-logo.svg" alt="" className="w-6 h-6" />
              <img src="/goshawk-prism-preview/apps/dolphin.svg" alt="" className="w-5 h-5" />
              <img src="/goshawk-prism-preview/apps/firefox.svg" alt="" className="w-5 h-5" />
              <img src="/goshawk-prism-preview/apps/konsole.svg" alt="" className="w-5 h-5" />
              <img src="/goshawk-prism-preview/apps/mockingbird.svg" alt="" className="w-5 h-5" />
              <img src="/goshawk-prism-preview/apps/steam.svg" alt="" className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2.5">
              <img src="/goshawk-prism-preview/status/network-wireless-connected-100.svg" alt="" className="w-4 h-4" />
              <img src="/goshawk-prism-preview/status/audio-volume-high.svg" alt="" className="w-4 h-4" />
              <img src="/goshawk-prism-preview/status/battery-full.svg" alt="" className="w-4 h-4" />
              <span className="text-[11px] font-semibold text-[#E8FBFF] tracking-wide">14:28</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
          <div className="rounded-xl bg-[#07101B] border border-cyan-400/20 px-3 py-2">
            <div className="font-semibold text-[#E8FBFF]">Aurorae Borders</div>
            <div className="text-slate-400 text-[11px]">Glowing neon frame + buttons</div>
          </div>
          <div className="rounded-xl bg-[#07101B] border border-cyan-400/20 px-3 py-2">
            <div className="font-semibold text-[#E8FBFF]">Kvantum &amp; Plasma</div>
            <div className="text-slate-400 text-[11px]">Frosted glass + search boxes</div>
          </div>
          <div className="rounded-xl bg-[#07101B] border border-cyan-400/20 px-3 py-2">
            <div className="font-semibold text-[#E8FBFF]">SDDM Login &amp; Splash</div>
            <div className="text-slate-400 text-[11px]">Neon clock, logo &amp; boot glow</div>
          </div>
          <div className="rounded-xl bg-[#07101B] border border-cyan-400/20 px-3 py-2">
            <div className="font-semibold text-[#E8FBFF]">Goshawk Dark Layout</div>
            <div className="text-slate-400 text-[11px]">Preserves your dock &amp; panels</div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#060A11] border border-cyan-400/25 px-4 py-3 font-mono text-[12.5px] text-cyan-300 overflow-x-auto">
          <code className="whitespace-nowrap">{prismThemeInstallCmd}</code>
          <button
            type="button"
            onClick={copyPrismThemeCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedPrismThemeCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPrismThemeCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Goshawk Prism — Transparent Frosted-Glass & Neon Icon Pack */}
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0D141F] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/goshawk-prism-preview/apps/nvidia-settings.svg"
              alt="Goshawk Prism Icons"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Goshawk Prism Icon Pack — Transparent Frosted Glass &amp; Neon
              </h2>
              <p className="text-[13px] text-slate-400">
                153 handcrafted icons (Apps, Folders, Devices, File Types &amp; System Tray) · 1,020+ aliases · Built-in missing-app &amp; tray scanner · Zero backgrounds
              </p>
            </div>
          </div>
          <a
            href="/download/goshawk-prism-icons.tar.gz"
            download="goshawk-prism-icons.tar.gz"
            onClick={handleVerifiedTarGzClick('goshawk-prism-icons.tar.gz')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1E82FF] via-[#00C2FF] to-[#1DE9A6] hover:brightness-110 text-[#07111B] text-[13px] font-bold transition-all"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingArchive === 'goshawk-prism-icons.tar.gz'
                ? 'Preparing archive…'
                : 'Download Icons Only (.tar.gz)'}
            </span>
          </a>
        </div>

        {archiveErrs['goshawk-prism-icons.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['goshawk-prism-icons.tar.gz']}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['apps', 'Popular Apps'],
                ['places', 'Folders & Places'],
                ['devices', 'Drives & Devices'],
                ['mimetypes', 'File Types'],
                ['status', 'System Tray'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPrismTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer ${
                  prismTab === id
                    ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-slate-400">
            Pure transparent SVG silhouettes · Frosted crystal + blue-to-mint rim glow
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-y-5 gap-x-3 py-2">
          {PRISM_ICON_CATALOG[prismTab].map((item) => (
            <div
              key={`${prismTab}-${item.file}`}
              className="flex flex-col items-center gap-2 group"
            >
              <img
                src={`/goshawk-prism-preview/${prismTab}/${item.file}`}
                alt={item.label}
                loading="lazy"
                className="w-14 h-14 object-contain transition-transform duration-200 group-hover:scale-110"
              />
              <span className="text-[11px] text-slate-400 group-hover:text-slate-200 text-center leading-tight">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[12.5px] text-cyan-300 overflow-x-auto">
          <code className="whitespace-nowrap">{prismInstallCmd}</code>
          <button
            type="button"
            onClick={copyPrismCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedPrismCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPrismCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Safe 1-Command In-Place Updater for Existing Goshawk OS Installs */}
      <div className="rounded-2xl border border-emerald-400/25 bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="text-[18px] font-bold text-white">
              Already Running Goshawk OS? Update to the Latest Build In-Place
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/condor.tar.gz"
              download="condor.tar.gz"
              onClick={handleVerifiedTarGzClick('condor.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-200 text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'condor.tar.gz'
                  ? 'Preparing Condor…'
                  : 'Download Condor (.tar.gz)'}
              </span>
            </a>
            <a
              href={
                isPreviewHost ? '/download/goshawk-update-pack.tar.gz' : '/download/goshawk-update.sh'
              }
              download={isPreviewHost ? 'goshawk-update-pack.tar.gz' : 'goshawk-update.sh'}
              onClick={
                isPreviewHost
                  ? handleVerifiedTarGzClick('goshawk-update-pack.tar.gz')
                  : undefined
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05080F] text-[13px] font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {isPreviewHost
                  ? downloadingArchive === 'goshawk-update-pack.tar.gz'
                    ? 'Preparing archive…'
                    : 'Download Updater Pack (.tar.gz)'
                  : 'Download Updater Script (.sh)'}
              </span>
            </a>
          </div>
        </div>
        {(archiveErrs['goshawk-update-pack.tar.gz'] || archiveErrs['condor.tar.gz']) && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['goshawk-update-pack.tar.gz'] || archiveErrs['condor.tar.gz']}
          </p>
        )}
        <p className="text-[14px] text-slate-300 leading-relaxed">
          Safely updates your system packages, Flatpaks, Aegis Browser, Raven Media Player, Goshawk
          apps, Global Themes (including Coast thumbnails &amp; Prism), and Goshawk-Prism icons —{' '}
          <strong className="text-white">
            without losing any personal files, installed apps, desktop layout, or settings
          </strong>
          .{' '}
          {isPreviewHost
            ? 'Click Download Updater Pack above, then run this command in Konsole:'
            : 'Run this command in Konsole (also installs goshawk-update for future updates):'}
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-emerald-300 overflow-x-auto">
          <code className="whitespace-nowrap">{updateCmd}</code>
          <button
            type="button"
            onClick={copyUpdateCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedUpdateCmd ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedUpdateCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Existing Arch/CachyOS Overlay Installer */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Terminal className="w-5 h-5 text-[#38BDF8]" />
          <h2 className="text-[18px] font-bold text-white">
            Already on Arch Linux or CachyOS? Install the Goshawk Desktop &amp; Apps
          </h2>
        </div>
        <p className="text-[14px] text-slate-400">
          Pull the latest Goshawk themes, wallpapers, Aegis Browser, Raven Media Player,
          Mockingbird, Condor, Vulture, Merlin Assistant, and Lyrebird directly onto an existing
          Arch-based KDE Plasma 6 system:
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{installCmd}</code>
          <button
            type="button"
            onClick={copyCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Standalone Mockingbird VM Studio for Linux / KDE Plasma 6 */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/goshawk-preview/icons/mockingbird.svg"
              alt="Mockingbird VM Studio"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Mockingbird VM Studio — Windows Coherence &amp; Native Start Menu (Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                KVM/QEMU Windows 11 &amp; Linux VMs · Seamless Coherence windows · Plasma 6 Windows Start Menu dock widget · Tray mode
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/mockingbird.tar.gz"
              download="mockingbird.tar.gz"
              onClick={handleVerifiedTarGzClick('mockingbird.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'mockingbird.tar.gz'
                  ? 'Preparing archive…'
                  : 'Download for Linux (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>
        {archiveErrs['mockingbird.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['mockingbird.tar.gz']}
          </p>
        )}
        <p className="text-[12.5px] text-slate-400 leading-relaxed">
          Included preinstalled in Goshawk OS, or install standalone on any Linux KDE Plasma 6
          desktop. Run Windows 11 programs directly alongside native Linux apps with Coherence mode,
          pin or unpin synced Windows apps in the native{' '}
          <strong className="text-slate-200">Windows Start Menu (Mockingbird)</strong> dock widget,
          swap cleanly between Full Desktop and Coherence without sign-in prompts, and open{' '}
          <code className="text-sky-300">.exe</code> / <code className="text-sky-300">.msi</code>{' '}
          installers automatically.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{mockingbirdInstallCmd}</code>
          <button
            type="button"
            onClick={copyMockingbirdCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedMbCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMbCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
