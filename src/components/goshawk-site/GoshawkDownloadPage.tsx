import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCheck,
  Globe,
  HardDrive,
  Monitor,
  RefreshCw,
  Search,
  Terminal,
  Usb,
  Wand2,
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

type PrismCursorTab = 'all' | 'core' | 'actions' | 'resize' | 'creative';

interface PrismCursorPreviewItem {
  name: string;
  label: string;
  category: Exclude<PrismCursorTab, 'all'>;
  hotX32: number;
  hotY32: number;
  animated?: boolean;
}

const PRISM_CURSOR_CATALOG: PrismCursorPreviewItem[] = [
  { name: 'default', label: 'Default Pointer', category: 'core', hotX32: 5, hotY32: 3 },
  { name: 'pointer', label: 'Link / Hand', category: 'core', hotX32: 11, hotY32: 3 },
  { name: 'text', label: 'Text I-Beam', category: 'core', hotX32: 16, hotY32: 16 },
  { name: 'vertical-text', label: 'Vertical Text', category: 'core', hotX32: 16, hotY32: 16 },
  { name: 'wait', label: 'Busy Spinner', category: 'core', hotX32: 16, hotY32: 16, animated: true },
  { name: 'progress', label: 'Background Busy', category: 'core', hotX32: 5, hotY32: 3, animated: true },
  { name: 'right_ptr', label: 'Right Arrow', category: 'core', hotX32: 27, hotY32: 3 },
  { name: 'help', label: 'Help / Info', category: 'actions', hotX32: 5, hotY32: 3 },
  { name: 'context-menu', label: 'Context Menu', category: 'actions', hotX32: 5, hotY32: 3 },
  { name: 'copy', label: 'Copy / Duplicate', category: 'actions', hotX32: 5, hotY32: 3 },
  { name: 'alias', label: 'Shortcut / Link', category: 'actions', hotX32: 5, hotY32: 3 },
  { name: 'no-drop', label: 'No Drop', category: 'actions', hotX32: 5, hotY32: 3 },
  { name: 'not-allowed', label: 'Not Allowed', category: 'actions', hotX32: 16, hotY32: 16 },
  { name: 'grab', label: 'Open Hand', category: 'actions', hotX32: 16, hotY32: 16 },
  { name: 'grabbing', label: 'Closed Hand', category: 'actions', hotX32: 16, hotY32: 16 },
  { name: 'move', label: 'Move / Scroll', category: 'actions', hotX32: 16, hotY32: 16 },
  { name: 'ns-resize', label: 'Vertical Resize', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'ew-resize', label: 'Horizontal Resize', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'nwse-resize', label: 'Diagonal ↖↘', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'nesw-resize', label: 'Diagonal ↗↙', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'col-resize', label: 'Column Split', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'row-resize', label: 'Row Split', category: 'resize', hotX32: 16, hotY32: 16 },
  { name: 'crosshair', label: 'Crosshair', category: 'creative', hotX32: 16, hotY32: 16 },
  { name: 'cell', label: 'Cell Select', category: 'creative', hotX32: 16, hotY32: 16 },
  { name: 'zoom-in', label: 'Zoom In', category: 'creative', hotX32: 13, hotY32: 13 },
  { name: 'zoom-out', label: 'Zoom Out', category: 'creative', hotX32: 13, hotY32: 13 },
  { name: 'pencil', label: 'Neon Stylus', category: 'creative', hotX32: 5, hotY32: 27 },
  { name: 'color-picker', label: 'Color Picker', category: 'creative', hotX32: 5, hotY32: 27 },
];

const PRISM_CURSOR_TEST_ZONES: Array<{
  name: string;
  label: string;
  hint: string;
  hotX32: number;
  hotY32: number;
}> = [
  { name: 'default', label: 'Default', hint: 'Standard pointer', hotX32: 5, hotY32: 3 },
  { name: 'pointer', label: 'Clickable Link', hint: 'Hover buttons', hotX32: 11, hotY32: 3 },
  { name: 'text', label: 'Text Input', hint: 'Select & type', hotX32: 16, hotY32: 16 },
  { name: 'wait', label: 'Busy Wait', hint: '16-frame orbit', hotX32: 16, hotY32: 16 },
  { name: 'progress', label: 'Progress', hint: 'Arrow + orbit', hotX32: 5, hotY32: 3 },
  { name: 'move', label: 'Move / Pan', hint: '4-way compass', hotX32: 16, hotY32: 16 },
  { name: 'ew-resize', label: 'Resize Edge', hint: 'Window splits', hotX32: 16, hotY32: 16 },
  { name: 'crosshair', label: 'Crosshair', hint: 'Pixel precision', hotX32: 16, hotY32: 16 },
  { name: 'zoom-in', label: 'Zoom In', hint: 'Canvas zoom', hotX32: 13, hotY32: 13 },
  { name: 'not-allowed', label: 'Blocked', hint: 'Crimson neon', hotX32: 16, hotY32: 16 },
];

interface NatoCountryWallpaper {
  slug: string;
  name: string;
  code: string;
  joined: number;
  camoName: string;
  rifleName: string;
  knifeName: string;
  compassName: string;
  bespokeRender?: boolean;
  kdeId: string;
  previewUrl: string;
}

const VANGUARD_ICON_CATALOG: Record<PrismIconTab, Array<{ file: string; label: string }>> = {
  apps: [
    { file: 'nato-vanguard-logo.svg', label: 'NATO Compass' },
    { file: 'steam.svg', label: 'Steam' },
    { file: 'input-gaming.svg', label: 'Gaming' },
    { file: 'lutris.svg', label: 'Lutris' },
    { file: 'dolphin.svg', label: 'Dolphin Files' },
    { file: 'konsole.svg', label: 'Konsole' },
    { file: 'firefox.svg', label: 'Firefox' },
    { file: 'aegis.svg', label: 'Aegis Browser' },
    { file: 'systemsettings.svg', label: 'Settings' },
    { file: 'plasma-systemmonitor.svg', label: 'Sys Monitor' },
    { file: 'discover.svg', label: 'Discover' },
    { file: 'bitwarden.svg', label: 'Bitwarden' },
    { file: 'plasma-firewall.svg', label: 'Firewall' },
    { file: 'discord.svg', label: 'Discord' },
    { file: 'code.svg', label: 'VS Code' },
    { file: 'spotify.svg', label: 'Spotify' },
    { file: 'mockingbird.svg', label: 'Mockingbird' },
    { file: 'gimp.svg', label: 'GIMP' },
    { file: 'obsidian.svg', label: 'Obsidian' },
    { file: 'obs-studio.svg', label: 'OBS Studio' },
    { file: 'nvidia-settings.svg', label: 'NVIDIA GPU' },
    { file: 'raven.svg', label: 'Raven Media' },
    { file: 'thunderbird.svg', label: 'Thunderbird' },
    { file: 'application-menu.svg', label: 'App Launcher' },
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
    { file: 'folder-development.svg', label: 'Code / Dev' },
    { file: 'user-desktop.svg', label: 'Desktop' },
    { file: 'user-trash.svg', label: 'Trash' },
    { file: 'user-trash-full.svg', label: 'Trash Full' },
  ],
  devices: [
    { file: 'drive-harddisk.svg', label: 'Hard Drive' },
    { file: 'drive-harddisk-solidstate.svg', label: 'NVMe SSD' },
    { file: 'drive-removable-media.svg', label: 'USB Drive' },
    { file: 'media-flash-sd-mmc.svg', label: 'SD Card' },
    { file: 'network-server.svg', label: 'Server' },
    { file: 'computer.svg', label: 'Computer' },
    { file: 'cpu.svg', label: 'CPU' },
    { file: 'video-display.svg', label: 'Display' },
    { file: 'input-keyboard.svg', label: 'Keyboard' },
    { file: 'input-mouse.svg', label: 'Mouse' },
    { file: 'audio-headphones.svg', label: 'Headphones' },
    { file: 'battery.svg', label: 'Battery' },
  ],
  mimetypes: [
    { file: 'application-pdf.svg', label: 'PDF Document' },
    { file: 'text-plain.svg', label: 'Plain Text' },
    { file: 'text-markdown.svg', label: 'Markdown' },
    { file: 'application-msword.svg', label: 'Word Doc' },
    { file: 'application-vnd.ms-excel.svg', label: 'Spreadsheet' },
    { file: 'image-x-generic.svg', label: 'Image File' },
    { file: 'video-x-generic.svg', label: 'Video File' },
    { file: 'application-x-archive.svg', label: 'Archive ZIP' },
    { file: 'application-x-cd-image.svg', label: 'ISO Image' },
    { file: 'application-x-ms-dos-executable.svg', label: 'Windows EXE' },
    { file: 'text-x-script.svg', label: 'Shell Script' },
    { file: 'application-x-pem-key.svg', label: 'Security Key' },
  ],
  status: [
    { file: 'network-wireless-connected-100.svg', label: 'Wi-Fi' },
    { file: 'network-wired-activated.svg', label: 'Ethernet' },
    { file: 'network-vpn.svg', label: 'VPN' },
    { file: 'audio-volume-high.svg', label: 'Volume' },
    { file: 'audio-volume-muted.svg', label: 'Muted' },
    { file: 'battery-full.svg', label: 'Battery Full' },
    { file: 'battery-charging.svg', label: 'Charging' },
    { file: 'preferences-system-bluetooth.svg', label: 'Bluetooth' },
    { file: 'notifications.svg', label: 'Notifications' },
    { file: 'update-high.svg', label: 'Updates' },
    { file: 'plasmavault.svg', label: 'Vault' },
    { file: 'system-shutdown.svg', label: 'Power' },
  ],
};

const WIN7_ICON_CATALOG: Record<PrismIconTab, Array<{ file: string; label: string }>> = {
  apps: [
    { file: 'windows7-start-orb.svg', label: 'Start Orb' },
    { file: 'internet-web-browser.svg', label: 'Internet' },
    { file: 'system-file-manager.svg', label: 'Explorer' },
    { file: 'preferences-system.svg', label: 'Control Panel' },
    { file: 'utilities-terminal.svg', label: 'Command' },
    { file: 'multimedia-player.svg', label: 'Media Player' },
    { file: 'audio-player.svg', label: 'Music' },
    { file: 'system-software-install.svg', label: 'Software' },
    { file: 'accessories-text-editor.svg', label: 'Notepad' },
    { file: 'accessories-calculator.svg', label: 'Calculator' },
    { file: 'applications-graphics.svg', label: 'Paint' },
    { file: 'applications-games.svg', label: 'Games' },
    { file: 'utilities-system-monitor.svg', label: 'Task Mgr' },
    { file: 'internet-mail.svg', label: 'Mail' },
    { file: 'image-viewer.svg', label: 'Photo Viewer' },
    { file: 'security-high.svg', label: 'Defender' },
    { file: 'libreoffice-writer.svg', label: 'WordPad' },
    { file: 'code.svg', label: 'Code IDE' },
    { file: 'help-browser.svg', label: 'Help' },
    { file: 'merlin-assistant.svg', label: 'Merlin' },
  ],
  places: [
    { file: 'folder.svg', label: 'Folder' },
    { file: 'user-home.svg', label: 'Home' },
    { file: 'folder-documents.svg', label: 'Documents' },
    { file: 'folder-downloads.svg', label: 'Downloads' },
    { file: 'folder-pictures.svg', label: 'Pictures' },
    { file: 'folder-music.svg', label: 'Music' },
    { file: 'folder-videos.svg', label: 'Videos' },
    { file: 'folder-games.svg', label: 'Games' },
    { file: 'user-desktop.svg', label: 'Desktop' },
    { file: 'user-trash.svg', label: 'Recycle Bin' },
    { file: 'user-trash-full.svg', label: 'Bin Full' },
  ],
  devices: [
    { file: 'computer.svg', label: 'Computer' },
    { file: 'drive-harddisk-system.svg', label: 'Local Disk C:' },
    { file: 'drive-harddisk.svg', label: 'Hard Drive' },
    { file: 'drive-removable-media.svg', label: 'USB Drive' },
    { file: 'network-workgroup.svg', label: 'Network' },
    { file: 'printer.svg', label: 'Printer' },
    { file: 'audio-speakers.svg', label: 'Speakers' },
  ],
  mimetypes: [
    { file: 'text-x-generic.svg', label: 'Document' },
    { file: 'application-pdf.svg', label: 'PDF File' },
    { file: 'image-x-generic.svg', label: 'Image' },
    { file: 'audio-x-generic.svg', label: 'Audio' },
    { file: 'video-x-generic.svg', label: 'Video' },
    { file: 'application-x-archive.svg', label: 'ZIP Archive' },
  ],
  status: [
    { file: 'action-center-flag.svg', label: 'Action Center' },
    { file: 'network-wireless-connected-100.svg', label: 'Wi-Fi Bars' },
    { file: 'network-wired.svg', label: 'Ethernet' },
    { file: 'audio-volume-high.svg', label: 'Volume' },
    { file: 'audio-volume-muted.svg', label: 'Muted' },
    { file: 'battery-full.svg', label: 'Battery' },
    { file: 'bluetooth-active.svg', label: 'Bluetooth' },
  ],
};

const WIN7_START_PINNED_DEMO = [
  { name: 'Internet Browser', subtitle: 'Web Browser', icon: 'internet-web-browser.svg' },
  { name: 'Windows Explorer', subtitle: 'Dolphin File Manager', icon: 'system-file-manager.svg' },
  { name: 'Control Panel', subtitle: 'KDE System Settings', icon: 'preferences-system.svg' },
  { name: 'Windows Media Player', subtitle: 'Audio & Video', icon: 'multimedia-player.svg' },
  { name: 'Command Prompt', subtitle: 'Konsole Terminal', icon: 'utilities-terminal.svg' },
  { name: 'Calculator', subtitle: 'Accessories', icon: 'accessories-calculator.svg' },
  { name: 'Notepad', subtitle: 'Text Editor', icon: 'accessories-text-editor.svg' },
  { name: 'Paint', subtitle: 'Graphics Editor', icon: 'applications-graphics.svg' },
];

const WIN7_START_ALL_DEMO = [
  ...WIN7_START_PINNED_DEMO,
  { name: 'Software Center', subtitle: 'Discover Packages', icon: 'system-software-install.svg' },
  { name: 'Task Manager', subtitle: 'System Monitor', icon: 'utilities-system-monitor.svg' },
  { name: 'Windows Photo Viewer', subtitle: 'Image Viewer', icon: 'image-viewer.svg' },
  { name: 'Windows Mail', subtitle: 'Email Client', icon: 'internet-mail.svg' },
  { name: 'Games Explorer', subtitle: 'Gaming Library', icon: 'applications-games.svg' },
  { name: 'WordPad', subtitle: 'Office Writer', icon: 'libreoffice-writer.svg' },
  { name: 'Code Editor', subtitle: 'Developer Studio', icon: 'code.svg' },
  { name: 'Security Center', subtitle: 'Firewall & Shield', icon: 'security-high.svg' },
];

type AlpineSurIconTab = 'apps' | 'places' | 'preferences' | 'status' | 'devices' | 'mimetypes';

const ALPINE_SUR_ICON_CATALOG: Record<AlpineSurIconTab, Array<{ file: string; label: string }>> = {
  apps: [
    { file: 'alpine-sur-logo.svg', label: 'Alpine Sur' },
    { file: 'alpine-sur-sync.svg', label: 'Sync Icons' },
    { file: 'dolphin.svg', label: 'Files' },
    { file: 'firefox.svg', label: 'Firefox' },
    { file: 'google-chrome.svg', label: 'Chrome' },
    { file: 'brave-browser.svg', label: 'Brave' },
    { file: 'aegis.svg', label: 'Aegis' },
    { file: 'konsole.svg', label: 'Terminal' },
    { file: 'systemsettings.svg', label: 'Settings' },
    { file: 'discover.svg', label: 'Software' },
    { file: 'code.svg', label: 'Code' },
    { file: 'kate.svg', label: 'Editor' },
    { file: 'steam.svg', label: 'Steam' },
    { file: 'input-gaming.svg', label: 'Gaming' },
    { file: 'lutris.svg', label: 'Lutris' },
    { file: 'heroic.svg', label: 'Heroic' },
    { file: 'spotify.svg', label: 'Spotify' },
    { file: 'vlc.svg', label: 'VLC' },
    { file: 'raven.svg', label: 'Media' },
    { file: 'obs-studio.svg', label: 'Broadcast' },
    { file: 'discord.svg', label: 'Chat' },
    { file: 'telegram.svg', label: 'Telegram' },
    { file: 'signal.svg', label: 'Signal' },
    { file: 'thunderbird.svg', label: 'Mail' },
    { file: 'blender.svg', label: '3D Studio' },
    { file: 'gimp.svg', label: 'Paint' },
    { file: 'krita.svg', label: 'Illustration' },
    { file: 'inkscape.svg', label: 'Vector' },
    { file: 'obsidian.svg', label: 'Notes' },
    { file: 'bitwarden.svg', label: 'Vault' },
    { file: 'accessories-calculator.svg', label: 'Calculator' },
    { file: 'plasma-systemmonitor.svg', label: 'Monitor' },
  ],
  places: [
    { file: 'folder.svg', label: 'Folder' },
    { file: 'folder-home.svg', label: 'Home' },
    { file: 'folder-download.svg', label: 'Downloads' },
    { file: 'folder-documents.svg', label: 'Documents' },
    { file: 'folder-pictures.svg', label: 'Pictures' },
    { file: 'folder-music.svg', label: 'Music' },
    { file: 'folder-videos.svg', label: 'Videos' },
    { file: 'folder-games.svg', label: 'Games' },
    { file: 'folder-code.svg', label: 'Code' },
    { file: 'folder-desktop.svg', label: 'Desktop' },
    { file: 'folder-cloud.svg', label: 'Cloud' },
    { file: 'folder-network.svg', label: 'Network' },
    { file: 'folder-locked.svg', label: 'Private' },
    { file: 'folder-important.svg', label: 'Starred' },
    { file: 'user-trash.svg', label: 'Trash' },
    { file: 'user-trash-full.svg', label: 'Trash Full' },
  ],
  preferences: [
    { file: 'preferences-desktop-theme-global.svg', label: 'Global Theme' },
    { file: 'preferences-desktop-theme.svg', label: 'Appearance' },
    { file: 'preferences-desktop-theme-applications.svg', label: 'App Style' },
    { file: 'preferences-desktop-theme-windowdecorations.svg', label: 'Decorations' },
    { file: 'preferences-desktop-color.svg', label: 'Colours' },
    { file: 'preferences-desktop-icons.svg', label: 'Icons' },
    { file: 'preferences-desktop-cursors.svg', label: 'Cursors' },
    { file: 'preferences-desktop-font.svg', label: 'Fonts' },
    { file: 'preferences-desktop-wallpaper.svg', label: 'Wallpaper' },
    { file: 'preferences-desktop-splash.svg', label: 'Splash' },
    { file: 'preferences-desktop-display.svg', label: 'Display' },
    { file: 'preferences-desktop-display-nightcolor.svg', label: 'Night Light' },
    { file: 'preferences-desktop-sound.svg', label: 'Sound' },
    { file: 'preferences-system-network.svg', label: 'Network' },
    { file: 'preferences-system-bluetooth.svg', label: 'Bluetooth' },
    { file: 'preferences-system-firewall.svg', label: 'Firewall' },
    { file: 'preferences-system-power-management.svg', label: 'Power' },
    { file: 'preferences-desktop-keyboard.svg', label: 'Keyboard' },
    { file: 'preferences-desktop-mouse.svg', label: 'Mouse' },
    { file: 'preferences-desktop-touchpad.svg', label: 'Touchpad' },
    { file: 'preferences-desktop-gaming.svg', label: 'Controllers' },
    { file: 'preferences-desktop-notification.svg', label: 'Notifications' },
    { file: 'preferences-desktop-virtual-desktops.svg', label: 'Desktops' },
    { file: 'preferences-desktop-effects.svg', label: 'Effects' },
    { file: 'preferences-system-users.svg', label: 'Users' },
    { file: 'preferences-system-time.svg', label: 'Date & Time' },
    { file: 'preferences-system-updates.svg', label: 'Updates' },
    { file: 'preferences-desktop-accessibility.svg', label: 'Accessibility' },
    { file: 'preferences-desktop-locale.svg', label: 'Region' },
    { file: 'preferences-kde-connect.svg', label: 'Phone Link' },
    { file: 'preferences-kwallet.svg', label: 'Wallet' },
    { file: 'help-about.svg', label: 'About' },
  ],
  status: [
    { file: 'network-wireless-connected-100.svg', label: 'Wi-Fi Full' },
    { file: 'network-wireless-connected-50.svg', label: 'Wi-Fi Mid' },
    { file: 'network-wired-activated.svg', label: 'Ethernet' },
    { file: 'network-vpn.svg', label: 'VPN' },
    { file: 'airplane-mode.svg', label: 'Airplane' },
    { file: 'bluetooth-active.svg', label: 'Bluetooth' },
    { file: 'audio-volume-high.svg', label: 'Volume High' },
    { file: 'audio-volume-medium.svg', label: 'Volume Mid' },
    { file: 'audio-volume-muted.svg', label: 'Muted' },
    { file: 'audio-input-microphone-high.svg', label: 'Mic Active' },
    { file: 'audio-input-microphone-muted.svg', label: 'Mic Muted' },
    { file: 'battery-full.svg', label: 'Battery Full' },
    { file: 'battery-charging.svg', label: 'Charging' },
    { file: 'battery-low.svg', label: 'Battery Low' },
    { file: 'display-brightness-high.svg', label: 'Brightness' },
    { file: 'redshift-status-on.svg', label: 'Night Light' },
    { file: 'notifications.svg', label: 'Alerts' },
    { file: 'notifications-disabled.svg', label: 'Do Not Disturb' },
    { file: 'klipper.svg', label: 'Clipboard' },
    { file: 'kdeconnect-tray.svg', label: 'Phone Sync' },
    { file: 'media-playback-playing.svg', label: 'Now Playing' },
    { file: 'update-high.svg', label: 'Updates' },
    { file: 'system-lock-screen.svg', label: 'Lock' },
    { file: 'system-shutdown.svg', label: 'Power' },
  ],
  devices: [
    { file: 'computer.svg', label: 'Desktop' },
    { file: 'computer-laptop.svg', label: 'Laptop' },
    { file: 'video-display.svg', label: 'Display' },
    { file: 'drive-harddisk.svg', label: 'Drive' },
    { file: 'drive-removable-media-usb.svg', label: 'USB Drive' },
    { file: 'media-optical.svg', label: 'Optical Disc' },
    { file: 'input-keyboard.svg', label: 'Keyboard' },
    { file: 'input-mouse.svg', label: 'Mouse' },
    { file: 'audio-headphones.svg', label: 'Headphones' },
    { file: 'audio-speakers.svg', label: 'Speakers' },
    { file: 'audio-input-microphone.svg', label: 'Microphone' },
    { file: 'camera-photo.svg', label: 'Camera' },
    { file: 'network-wireless.svg', label: 'Wi-Fi' },
    { file: 'network-wired.svg', label: 'Ethernet' },
    { file: 'battery.svg', label: 'Battery' },
    { file: 'phone.svg', label: 'Phone' },
    { file: 'printer.svg', label: 'Printer' },
  ],
  mimetypes: [
    { file: 'application-pdf.svg', label: 'Document' },
    { file: 'text-plain.svg', label: 'Text' },
    { file: 'application-msword.svg', label: 'Rich Doc' },
    { file: 'application-vnd.ms-excel.svg', label: 'Sheet' },
    { file: 'application-vnd.ms-powerpoint.svg', label: 'Slides' },
    { file: 'image-x-generic.svg', label: 'Image' },
    { file: 'video-x-generic.svg', label: 'Video' },
    { file: 'audio-x-generic.svg', label: 'Audio' },
    { file: 'application-x-archive.svg', label: 'Archive' },
    { file: 'application-x-cd-image.svg', label: 'Disc Image' },
    { file: 'application-x-executable.svg', label: 'Binary' },
    { file: 'text-x-script.svg', label: 'Script' },
    { file: 'text-html.svg', label: 'Web Markup' },
    { file: 'application-json.svg', label: 'Structured Data' },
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
  const [copiedPrismCursorsCmd, setCopiedPrismCursorsCmd] = useState(false);
  const [copiedVanguardThemeCmd, setCopiedVanguardThemeCmd] = useState(false);
  const [copiedVanguardIconsCmd, setCopiedVanguardIconsCmd] = useState(false);
  const [copiedVanguardSyncCmd, setCopiedVanguardSyncCmd] = useState(false);
  const [copiedAlpineIconsCmd, setCopiedAlpineIconsCmd] = useState(false);
  const [copiedAlpineSyncCmd, setCopiedAlpineSyncCmd] = useState(false);
  const [copiedWin7ThemeCmd, setCopiedWin7ThemeCmd] = useState(false);
  const [copiedWin7IconsCmd, setCopiedWin7IconsCmd] = useState(false);
  const [prismTab, setPrismTab] = useState<PrismIconTab>('apps');
  const [vanguardTab, setVanguardTab] = useState<PrismIconTab>('apps');
  const [win7Tab, setWin7Tab] = useState<PrismIconTab>('apps');
  const [alpineSurTab, setAlpineSurTab] = useState<AlpineSurIconTab>('apps');
  const [vanguardPreviewMode, setVanguardPreviewMode] = useState<'desktop' | 'sddm'>('desktop');
  const [natoWallpapers, setNatoWallpapers] = useState<NatoCountryWallpaper[]>([]);
  const [selectedNatoCountry, setSelectedNatoCountry] = useState<string>('flagship');
  const [natoCountryQuery, setNatoCountryQuery] = useState('');
  const [win7PreviewMode, setWin7PreviewMode] = useState<'desktop' | 'logon'>('desktop');
  const [win7StartMenuOpen, setWin7StartMenuOpen] = useState(true);
  const [win7StartView, setWin7StartView] = useState<'pinned' | 'all'>('pinned');
  const [win7SearchQuery, setWin7SearchQuery] = useState('');
  const [win7PowerFlyout, setWin7PowerFlyout] = useState(false);
  const [prismCursorTab, setPrismCursorTab] = useState<PrismCursorTab>('all');
  const [cursorPadSurface, setCursorPadSurface] = useState<'dark' | 'light'>('dark');
  const [activeCursorPreview, setActiveCursorPreview] = useState<string>('default');
  const [copiedWinexecCmd, setCopiedWinexecCmd] = useState(false);
  const [copiedAegisCmd, setCopiedAegisCmd] = useState(false);
  const [copiedRavenCmd, setCopiedRavenCmd] = useState(false);
  const [copiedLyrebirdCmd, setCopiedLyrebirdCmd] = useState(false);
  const [copiedMerlinCmd, setCopiedMerlinCmd] = useState(false);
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
  const isPreviewHost =
    typeof window !== 'undefined' &&
    /\.(run\.app|googleusercontent\.com)$/i.test(window.location?.hostname || '');
  const mockingbirdInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/mockingbird.tar.gz && sudo bash ./mockingbird/install-mockingbird.sh'
    : 'curl -fsSL https://goshawk-os.com/install-mockingbird | sudo bash';
  const winexecInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-winexec.tar.gz && bash ./goshawk-winexec/install-winexec.sh'
    : 'curl -fsSL https://goshawk-os.com/install-winexec | bash';
  const updateCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/goshawk-update-pack.tar.gz && bash ./goshawk-update-pack/update-goshawk.sh'
    : 'curl -fsSL https://goshawk-os.com/update-goshawk | bash';
  const ravenInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/raven.tar.gz && bash ./raven/install-raven.sh'
    : 'curl -fsSL https://goshawk-os.com/install-raven | bash';
  const lyrebirdInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/lyrebird.tar.gz && bash ./lyrebird/install-lyrebird.sh'
    : 'curl -fsSL https://goshawk-os.com/download/lyrebird.tar.gz | tar -xz && bash ./lyrebird/install-lyrebird.sh';
  const merlinInstallCmd = isPreviewHost
    ? 'tar -xf ~/Downloads/merlin.tar.gz && bash ./merlin/install-merlin.sh'
    : 'curl -fsSL https://goshawk-os.com/download/merlin.tar.gz | tar -xz && bash ./merlin/install-merlin.sh';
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
    ? 'f="$(ls -t ~/Downloads/goshawk-prism-theme*.tar.gz | head -n1)" && tar -xf "$f" && sudo bash goshawk-prism-theme/install-goshawk-prism-theme.sh --system'
    : 'curl -fsSL https://goshawk-os.com/download/goshawk-prism-theme.tar.gz | tar -xz && sudo bash goshawk-prism-theme/install-goshawk-prism-theme.sh --system';
  const prismCursorsInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/goshawk-prism-cursors*.tar.gz | head -n1)" && tar -xf "$f" && bash Goshawk-Prism-Cursors/install-goshawk-prism-cursors.sh'
    : 'curl -fsSL https://goshawk-os.com/download/goshawk-prism-cursors.tar.gz | tar -xz && bash Goshawk-Prism-Cursors/install-goshawk-prism-cursors.sh';
  useEffect(() => {
    let alive = true;
    fetch('/nato-vanguard-preview/wallpapers.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && Array.isArray(data.countries)) {
          setNatoWallpapers(data.countries as NatoCountryWallpaper[]);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const activeNatoCountry =
    selectedNatoCountry === 'flagship'
      ? null
      : natoWallpapers.find((c) => c.slug === selectedNatoCountry) ?? null;

  const filteredNatoCountries = natoCountryQuery.trim()
    ? natoWallpapers.filter((c) => {
        const q = natoCountryQuery.trim().toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q) ||
          c.camoName.toLowerCase().includes(q) ||
          c.rifleName.toLowerCase().includes(q) ||
          c.knifeName.toLowerCase().includes(q) ||
          c.compassName.toLowerCase().includes(q)
        );
      })
    : natoWallpapers;

  const vanguardThemeInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/nato-vanguard-theme*.tar.gz | head -n1)" && tar -xf "$f" && sudo bash nato-vanguard-theme/install-nato-vanguard.sh --system'
    : 'curl -fsSL https://goshawk-os.com/download/nato-vanguard-theme.tar.gz | tar -xz && sudo bash nato-vanguard-theme/install-nato-vanguard.sh --system';
  const vanguardIconsInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/nato-vanguard-icons*.tar.gz | head -n1)" && tar -xf "$f" && bash nato-vanguard-icons/install-nato-vanguard-icons.sh'
    : 'curl -fsSL https://goshawk-os.com/download/nato-vanguard-icons.tar.gz | tar -xz && bash nato-vanguard-icons/install-nato-vanguard-icons.sh';
  const vanguardSyncInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/nato-vanguard-sync*.tar.gz | head -n1)" && tar -xf "$f" && bash nato-vanguard-sync/install-nato-vanguard-sync.sh'
    : 'curl -fsSL https://goshawk-os.com/download/nato-vanguard-sync.tar.gz | tar -xz && bash nato-vanguard-sync/install-nato-vanguard-sync.sh';
  const alpineIconsInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/alpine-sur-icons*.tar.gz | head -n1)" && tar -xf "$f" && bash alpine-sur-icons/install-alpine-sur-icons.sh'
    : 'curl -fsSL https://goshawk-os.com/download/alpine-sur-icons.tar.gz | tar -xz && bash alpine-sur-icons/install-alpine-sur-icons.sh';
  const alpineSyncInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/alpine-sur-sync*.tar.gz | head -n1)" && tar -xf "$f" && bash alpine-sur-sync/install-alpine-sur-sync.sh'
    : 'curl -fsSL https://goshawk-os.com/download/alpine-sur-sync.tar.gz | tar -xz && bash alpine-sur-sync/install-alpine-sur-sync.sh';
  const win7ThemeInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/windows7-aero-theme*.tar.gz | head -n1)" && tar -xf "$f" && bash windows7-aero-theme/install-windows7-aero.sh'
    : 'curl -fsSL https://goshawk-os.com/download/windows7-aero-theme.tar.gz | tar -xz && bash windows7-aero-theme/install-windows7-aero.sh';
  const win7IconsInstallCmd = isPreviewHost
    ? 'f="$(ls -t ~/Downloads/windows7-aero-icons*.tar.gz | head -n1)" && tar -xf "$f" && bash windows7-aero-icons/install-windows7-aero-icons.sh'
    : 'curl -fsSL https://goshawk-os.com/download/windows7-aero-icons.tar.gz | tar -xz && bash windows7-aero-icons/install-windows7-aero-icons.sh';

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

  const copyLyrebirdCommand = () => {
    navigator.clipboard?.writeText(lyrebirdInstallCmd).catch(() => {});
    setCopiedLyrebirdCmd(true);
    window.setTimeout(() => setCopiedLyrebirdCmd(false), 2200);
  };

  const copyMerlinCommand = () => {
    navigator.clipboard?.writeText(merlinInstallCmd).catch(() => {});
    setCopiedMerlinCmd(true);
    window.setTimeout(() => setCopiedMerlinCmd(false), 2200);
  };

  const copyPrismThemeCommand = () => {
    navigator.clipboard?.writeText(prismThemeInstallCmd).catch(() => {});
    setCopiedPrismThemeCmd(true);
    window.setTimeout(() => setCopiedPrismThemeCmd(false), 2200);
  };

  const copyPrismCursorsCommand = () => {
    navigator.clipboard?.writeText(prismCursorsInstallCmd).catch(() => {});
    setCopiedPrismCursorsCmd(true);
    window.setTimeout(() => setCopiedPrismCursorsCmd(false), 2200);
  };

  const copyVanguardThemeCommand = () => {
    navigator.clipboard?.writeText(vanguardThemeInstallCmd).catch(() => {});
    setCopiedVanguardThemeCmd(true);
    window.setTimeout(() => setCopiedVanguardThemeCmd(false), 2200);
  };

  const copyVanguardIconsCommand = () => {
    navigator.clipboard?.writeText(vanguardIconsInstallCmd).catch(() => {});
    setCopiedVanguardIconsCmd(true);
    window.setTimeout(() => setCopiedVanguardIconsCmd(false), 2200);
  };

  const copyVanguardSyncCommand = () => {
    navigator.clipboard?.writeText(vanguardSyncInstallCmd).catch(() => {});
    setCopiedVanguardSyncCmd(true);
    window.setTimeout(() => setCopiedVanguardSyncCmd(false), 2200);
  };

  const copyAlpineIconsCommand = () => {
    navigator.clipboard?.writeText(alpineIconsInstallCmd).catch(() => {});
    setCopiedAlpineIconsCmd(true);
    window.setTimeout(() => setCopiedAlpineIconsCmd(false), 2200);
  };

  const copyAlpineSyncCommand = () => {
    navigator.clipboard?.writeText(alpineSyncInstallCmd).catch(() => {});
    setCopiedAlpineSyncCmd(true);
    window.setTimeout(() => setCopiedAlpineSyncCmd(false), 2200);
  };

  const copyWin7ThemeCommand = () => {
    navigator.clipboard?.writeText(win7ThemeInstallCmd).catch(() => {});
    setCopiedWin7ThemeCmd(true);
    window.setTimeout(() => setCopiedWin7ThemeCmd(false), 2200);
  };

  const copyWin7IconsCommand = () => {
    navigator.clipboard?.writeText(win7IconsInstallCmd).catch(() => {});
    setCopiedWin7IconsCmd(true);
    window.setTimeout(() => setCopiedWin7IconsCmd(false), 2200);
  };

  const visibleWin7StartApps = (
    win7SearchQuery.trim().length > 0 || win7StartView === 'all'
      ? WIN7_START_ALL_DEMO
      : WIN7_START_PINNED_DEMO
  ).filter((app) => {
    const q = win7SearchQuery.trim().toLowerCase();
    if (!q) return true;
    return app.name.toLowerCase().includes(q) || app.subtitle.toLowerCase().includes(q);
  });

  const visiblePrismCursors =
    prismCursorTab === 'all'
      ? PRISM_CURSOR_CATALOG
      : PRISM_CURSOR_CATALOG.filter((c) => c.category === prismCursorTab);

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

      {/* Aegis Browser — Clean, Fast, Zero-Telemetry Private Web Browser */}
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
                Aegis Browser — Zero-Telemetry Private Browser
              </h2>
              <p className="text-[13px] text-[#9AB2CC] mt-0.5">
                Hardened Aegis Core · 166 native C++ tracker rules · 35 URL tracking parameters stripped · Sec-GPC &amp; fingerprint guard · 1-click Compatibility Mode · Neon Obsidian theme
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
                ? 'Auto Aegis Engine, ICO & Default Apps'
                : 'Native dark frame + instant local New Tab'}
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
              Need full Windows 11? Open complex apps in Mockingbird VM Studio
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
                Keeps the Goshawk Dark layout · Neon Window Borders · Frosted Glass Kvantum &amp; Search Boxes · Luminous Text &amp; Clock · SDDM Login Screen · Animated Splash · 4K Wallpaper · Full Prism Icon Pack &amp; Neon Pointers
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

      {/* Goshawk Prism Neon Pointers — Multi-Size HiDPI Xcursor + Plasma 6 Scalable SVG Cursor Theme */}
      <div className="rounded-2xl border border-cyan-400/30 bg-[#0B1320] p-6 space-y-5 shadow-[0_0_36px_rgba(0,219,255,0.07)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/goshawk-prism-cursors-preview/default.svg?v=3"
              alt="Goshawk Prism Neon Pointers"
              className="w-11 h-11 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-[#E8FBFF]">
                Goshawk Prism Neon Pointers — HiDPI Cursor Theme
              </h2>
              <p className="text-[13px] text-slate-400">
                28 handcrafted frosted-obsidian &amp; electric cyan-to-mint pointers · 100+ X11/Wayland aliases · 24/32/36/48/64px HiDPI Xcursor + Plasma 6 scalable SVG · 16-frame animated spinners
              </p>
            </div>
          </div>
          <a
            href="/download/goshawk-prism-cursors.tar.gz"
            download="goshawk-prism-cursors.tar.gz"
            onClick={handleVerifiedTarGzClick('goshawk-prism-cursors.tar.gz')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1E82FF] via-[#00DBFF] to-[#34FBA8] hover:brightness-110 text-[#05101B] text-[13px] font-bold transition-all whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingArchive === 'goshawk-prism-cursors.tar.gz'
                ? 'Preparing archive…'
                : 'Download Neon Pointers (.tar.gz)'}
            </span>
          </a>
        </div>

        {archiveErrs['goshawk-prism-cursors.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['goshawk-prism-cursors.tar.gz']}
          </p>
        )}

        {/* Interactive Live Cursor Test Pad */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] text-slate-300">
              <span className="font-semibold text-[#E8FBFF]">Live Pointer Test Pad</span>
              <span className="text-slate-400"> · Hover any zone below to test the real neon pointer on your cursor</span>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#060C15] border border-white/[0.1]">
              <button
                type="button"
                onClick={() => setCursorPadSurface('dark')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  cursorPadSurface === 'dark'
                    ? 'bg-cyan-400/20 text-cyan-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Dark Surface
              </button>
              <button
                type="button"
                onClick={() => setCursorPadSurface('light')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  cursorPadSurface === 'light'
                    ? 'bg-white text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Light Surface
              </button>
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 transition-colors ${
              cursorPadSurface === 'dark'
                ? 'bg-[#070E18] border-cyan-400/25'
                : 'bg-[#F1F5F9] border-slate-300'
            }`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {PRISM_CURSOR_TEST_ZONES.map((zone) => {
                const isActive = activeCursorPreview === zone.name;
                return (
                  <div
                    key={zone.name}
                    onMouseEnter={() => setActiveCursorPreview(zone.name)}
                    style={{
                      cursor: `url("/goshawk-prism-cursors-preview/live-${zone.name}.svg?v=3") ${zone.hotX32} ${zone.hotY32}, auto`,
                    }}
                    className={`rounded-lg border px-3 py-3 transition-colors select-none ${
                      cursorPadSurface === 'dark'
                        ? isActive
                          ? 'bg-cyan-400/15 border-cyan-300/60 text-[#E8FBFF]'
                          : 'bg-[#0C1726] border-white/[0.08] text-slate-200 hover:border-cyan-400/45'
                        : isActive
                        ? 'bg-white border-sky-500 text-slate-900 shadow-sm'
                        : 'bg-white/80 border-slate-300 text-slate-800 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold truncate">{zone.label}</span>
                      <img
                        src={`/goshawk-prism-cursors-preview/${zone.name}.svg?v=3`}
                        alt=""
                        className="w-6 h-6 object-contain shrink-0 pointer-events-none"
                      />
                    </div>
                    <div
                      className={`text-[11px] mt-1 ${
                        cursorPadSurface === 'dark' ? 'text-slate-400' : 'text-slate-600'
                      }`}
                    >
                      {zone.hint}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full 28-Pointer Categorized Gallery (hover any tile to preview that cursor live) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All Pointers (28)'],
                ['core', 'Core & Navigation'],
                ['actions', 'Actions & Drag'],
                ['resize', 'Resize & Split'],
                ['creative', 'Creative Tools'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPrismCursorTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  prismCursorTab === id
                    ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/35'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-slate-400">
            Works on KDE Plasma 6, Wayland, X11, GNOME &amp; SDDM
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-7 gap-y-5 gap-x-3 py-2">
          {visiblePrismCursors.map((item) => (
            <div
              key={item.name}
              style={{
                cursor: `url("/goshawk-prism-cursors-preview/live-${item.name}.svg?v=3") ${item.hotX32} ${item.hotY32}, auto`,
              }}
              className="flex flex-col items-center gap-2 group py-1.5 rounded-lg hover:bg-white/[0.04] transition-colors"
            >
              <img
                src={`/goshawk-prism-cursors-preview/${item.name}.svg?v=3`}
                alt={item.label}
                loading="lazy"
                className="w-12 h-12 object-contain transition-transform duration-150 group-hover:scale-110 pointer-events-none"
              />
              <span className="text-[11px] text-slate-400 group-hover:text-slate-100 text-center leading-tight px-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[12.5px] text-cyan-300 overflow-x-auto">
          <code className="whitespace-nowrap">{prismCursorsInstallCmd}</code>
          <button
            type="button"
            onClick={copyPrismCursorsCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedPrismCursorsCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedPrismCursorsCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* NATO Vanguard — Allied Forces Military KDE Plasma 6 Global Theme, 32 Member Wallpapers & Recognizable Icon Pack */}
      <div className="rounded-2xl border border-[#7D8E5D]/50 bg-[#1F281B] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/nato-vanguard-preview/apps/nato-vanguard-logo.svg"
              alt="NATO Vanguard Compass Emblem"
              referrerPolicy="no-referrer"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[20px] font-bold tracking-tight text-[#F3EEDB]">
                NATO Vanguard — Allied KDE Plasma 6 Theme, 32 Member Wallpapers &amp; Icons
              </h2>
              <p className="text-[13px] text-[#C4CCA8] mt-0.5">
                Woodland Camo Olive, Coyote Tan &amp; Brass Desktop · 32 Realistic Camo NATO Wallpapers · Recognizable App Icons · NATO Goshawk App Launcher Logo · SDDM &amp; Splash
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/nato-vanguard-icons"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#7D8E5D]/55 bg-[#2B3724] hover:bg-[#36462E] text-[#EFEAD6] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-4 h-4 text-[#A8C977]" />
              <span>Icon Studio</span>
            </a>
            <a
              href="/download/nato-vanguard-icons.tar.gz"
              download="nato-vanguard-icons.tar.gz"
              onClick={handleVerifiedTarGzClick('nato-vanguard-icons.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AE54]/45 bg-[#2F3B27] hover:bg-[#3B4B31] text-[#F3EEDB] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-[#D4AE54]" />
              <span>
                {downloadingArchive === 'nato-vanguard-icons.tar.gz'
                  ? 'Preparing icons…'
                  : 'Icons Only (.tar.gz)'}
              </span>
            </a>
            <a
              href="/download/nato-vanguard-sync.tar.gz"
              download="nato-vanguard-sync.tar.gz"
              onClick={handleVerifiedTarGzClick('nato-vanguard-sync.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4AE54]/55 bg-[#34432C] hover:bg-[#425437] text-[#F3EEDB] text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4 text-[#D4AE54]" />
              <span>
                {downloadingArchive === 'nato-vanguard-sync.tar.gz'
                  ? 'Preparing sync app…'
                  : 'Sync Icons App (.tar.gz)'}
              </span>
            </a>
            <a
              href="/download/nato-vanguard-theme.tar.gz"
              download="nato-vanguard-theme.tar.gz"
              onClick={handleVerifiedTarGzClick('nato-vanguard-theme.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AE54] hover:bg-[#E6C770] text-[#182014] text-[13px] font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'nato-vanguard-theme.tar.gz'
                  ? 'Preparing theme…'
                  : 'Download Full Theme (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>

        {(archiveErrs['nato-vanguard-theme.tar.gz'] || archiveErrs['nato-vanguard-icons.tar.gz'] || archiveErrs['nato-vanguard-sync.tar.gz']) && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['nato-vanguard-theme.tar.gz'] || archiveErrs['nato-vanguard-icons.tar.gz'] || archiveErrs['nato-vanguard-sync.tar.gz']}
          </p>
        )}

        {/* Preview Switcher: Desktop (Flagship or any of 32 NATO Countries) vs SDDM Login Screen */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] text-[#C8D0B2]">
              <span className="font-semibold text-[#F3EEDB]">
                {vanguardPreviewMode === 'sddm'
                  ? 'SDDM Login & Splash'
                  : activeNatoCountry
                    ? `${activeNatoCountry.name} (${activeNatoCountry.code}) Wallpaper`
                    : 'NATO Alliance Flagship 4K Preview'}
              </span>
              <span className="text-[#A3AF8B]">
                {vanguardPreviewMode === 'sddm'
                  ? ' · Woodland camo olive & brass login greeter & compass splash screen'
                  : activeNatoCountry
                    ? ` · ${activeNatoCountry.camoName} · ${activeNatoCountry.rifleName} · ${activeNatoCountry.knifeName} · ${activeNatoCountry.compassName} (NATO ${activeNatoCountry.joined})`
                    : ' · Realistic camouflage flat-lay with NATO compass patch, service rifle, fighting knife & field compass'}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#182014] border border-[#667952]/50">
              <button
                type="button"
                onClick={() => setVanguardPreviewMode('desktop')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  vanguardPreviewMode === 'desktop'
                    ? 'bg-[#4E6437] text-[#FCFAF0]'
                    : 'text-[#B2BC9B] hover:text-[#F3EEDB]'
                }`}
              >
                Desktop &amp; Borders
              </button>
              <button
                type="button"
                onClick={() => setVanguardPreviewMode('sddm')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  vanguardPreviewMode === 'sddm'
                    ? 'bg-[#4E6437] text-[#FCFAF0]'
                    : 'text-[#B2BC9B] hover:text-[#F3EEDB]'
                }`}
              >
                SDDM Login &amp; Splash
              </button>
            </div>
          </div>

          <div className="relative rounded-xl overflow-hidden border border-[#7D8E5D]/55 bg-[#182014] aspect-[16/8] min-h-[220px]">
            <img
              src={
                vanguardPreviewMode === 'sddm'
                  ? '/nato-vanguard-preview/vanguard-sddm.jpg'
                  : activeNatoCountry
                    ? activeNatoCountry.previewUrl
                    : '/nato-vanguard-preview/vanguard-wallpaper.jpg'
              }
              alt={
                vanguardPreviewMode === 'sddm'
                  ? 'NATO Vanguard SDDM Login Screen Backdrop'
                  : activeNatoCountry
                    ? `${activeNatoCountry.name} NATO Vanguard Flag and Weapons Wallpaper`
                    : 'NATO Vanguard 4K Alliance Desktop Wallpaper'
              }
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#161E12]/75 via-transparent to-transparent" />

            {vanguardPreviewMode === 'desktop' ? (
              <>
                {/* Simulated Woodland Camo Olive, Coyote Tan & Brass Window */}
                <div className="absolute left-4 sm:left-7 top-4 sm:top-5 w-[76%] sm:w-[46%] bottom-14 rounded-sm border border-[#566848] bg-[#232D1F]/95 flex flex-col overflow-hidden">
                  <div className="h-8 px-3 border-b border-[#45553A] bg-[#2E3B27] flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src="/nato-vanguard-preview/apps/dolphin.svg" alt="" className="w-4 h-4 shrink-0" />
                      <span className="text-[11px] font-semibold text-[#EFEAD6] truncate">
                        Dolphin — NATO Vanguard Files
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-4 h-4 rounded-[2px] border border-[#6F805A] bg-[#34432C] inline-flex items-center justify-center text-[9px] text-[#EFEAD6]">−</span>
                      <span className="w-4 h-4 rounded-[2px] border border-[#B59449] bg-[#554726] inline-flex items-center justify-center text-[8px] text-[#F2D98D]">□</span>
                      <span className="w-4 h-4 rounded-[2px] border border-[#BE4942] bg-[#852B26] inline-flex items-center justify-center text-[9px] text-[#FCF8E8]">×</span>
                    </div>
                  </div>
                  <div className="p-3 sm:p-4 grid grid-cols-4 gap-2.5 items-center flex-1">
                    <div className="flex flex-col items-center gap-1">
                      <img src="/nato-vanguard-preview/places/folder-documents.svg" alt="" className="w-10 h-10" />
                      <span className="text-[10px] text-[#D8D3BC]">Documents</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <img src="/nato-vanguard-preview/places/folder-games.svg" alt="" className="w-10 h-10" />
                      <span className="text-[10px] text-[#D8D3BC]">Games</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <img src="/nato-vanguard-preview/mimetypes/application-pdf.svg" alt="" className="w-10 h-10" />
                      <span className="text-[10px] text-[#D8D3BC]">Briefing</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <img src="/nato-vanguard-preview/apps/konsole.svg" alt="" className="w-10 h-10" />
                      <span className="text-[10px] text-[#D8D3BC]">Konsole</span>
                    </div>
                  </div>
                </div>

                {/* Simulated NATO Vanguard Woodland Camo Bottom Panel with NATO Launcher Button */}
                <div className="absolute inset-x-0 bottom-0 h-10 bg-[#232D1F]/94 border-t border-[#8EA369]/65 px-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src="/nato-vanguard-preview/apps/nato-vanguard-logo.svg"
                      alt="NATO Goshawk App Launcher"
                      title="NATO logo in Goshawk App Launcher"
                      className="w-6 h-6"
                    />
                    <img src="/nato-vanguard-preview/apps/dolphin.svg" alt="" className="w-5 h-5" />
                    <img src="/nato-vanguard-preview/apps/firefox.svg" alt="" className="w-5 h-5" />
                    <img src="/nato-vanguard-preview/apps/konsole.svg" alt="" className="w-5 h-5" />
                    <img src="/nato-vanguard-preview/apps/steam.svg" alt="" className="w-5 h-5" />
                    <img src="/nato-vanguard-preview/apps/discord.svg" alt="" className="w-5 h-5" />
                    <img src="/nato-vanguard-preview/apps/code.svg" alt="" className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2.5">
                    <img src="/nato-vanguard-preview/status/network-wireless-connected-100.svg" alt="" className="w-4 h-4" />
                    <img src="/nato-vanguard-preview/status/audio-volume-high.svg" alt="" className="w-4 h-4" />
                    <img src="/nato-vanguard-preview/status/battery-full.svg" alt="" className="w-4 h-4" />
                    <span className="text-[11px] font-mono font-bold text-[#E6C770] tabular-nums">14:30</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
                <div className="text-[26px] sm:text-[34px] font-mono font-bold text-[#F3EEDB] tracking-widest tabular-nums">
                  14:30
                </div>
                <div className="mt-3 w-full max-w-[260px] rounded-sm border border-[#8EA369] bg-[#232D1F]/92 p-4 flex flex-col items-center gap-2.5">
                  <img src="/nato-vanguard-preview/apps/nato-vanguard-logo.svg" alt="" className="w-10 h-10" />
                  <div className="text-[10.5px] font-semibold tracking-[0.2em] text-[#D4AE54]">
                    NATO VANGUARD
                  </div>
                  <div className="w-full h-7 rounded-[2px] border border-[#5D6E4B] bg-[#1C2418] px-2.5 flex items-center text-[11px] text-[#A9B396]">
                    ••••••••••••
                  </div>
                  <div className="w-full py-1.5 rounded-[2px] bg-[#D4AE54] text-[#182014] text-center text-[11px] font-bold tracking-wider">
                    SIGN IN
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 32 NATO Member Country Flag & Weapons Wallpaper Picker */}
          {natoWallpapers.length > 0 && (
            <div className="rounded-xl border border-[#526342] bg-[#1A2216] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#A8C977] shrink-0" />
                  <span className="text-[13px] font-semibold text-[#F3EEDB]">
                    32 NATO Member Camouflage Wallpapers (Rifle, Knife, Compass &amp; Patch)
                  </span>
                  <span className="text-[11.5px] text-[#A3AF8B] hidden sm:inline">
                    — all 32 installed in KDE Wallpaper Settings
                  </span>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-[#98A682] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={natoCountryQuery}
                    onChange={(e) => setNatoCountryQuery(e.target.value)}
                    placeholder="Filter country, camo, rifle, knife…"
                    className="w-full pl-8 pr-3 py-1 rounded-lg bg-[#232D1F] border border-[#5D6E4B] focus:border-[#D4AE54] focus:outline-none text-[12px] text-[#F3EEDB] placeholder-[#8E9B79]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 max-h-[136px] overflow-y-auto pr-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNatoCountry('flagship');
                    setVanguardPreviewMode('desktop');
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    selectedNatoCountry === 'flagship' && vanguardPreviewMode === 'desktop'
                      ? 'bg-[#D4AE54] border-[#F0D68A] text-[#182014]'
                      : 'bg-[#253020] border-[#495A3C] text-[#D8D3BC] hover:border-[#8EA369]'
                  }`}
                >
                  NATO Alliance (4K)
                </button>
                {filteredNatoCountries.map((country) => {
                  const isActive =
                    selectedNatoCountry === country.slug && vanguardPreviewMode === 'desktop';
                  return (
                    <button
                      key={country.slug}
                      type="button"
                      onClick={() => {
                        setSelectedNatoCountry(country.slug);
                        setVanguardPreviewMode('desktop');
                      }}
                      title={`${country.name}: ${country.camoName} · ${country.rifleName} · ${country.knifeName} · ${country.compassName}`}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#4E6437] border-[#A4B876] text-[#FCFAF0] font-semibold'
                          : 'bg-[#253020] border-[#495A3C] text-[#C8D0B2] hover:text-[#F3EEDB] hover:border-[#8EA369]'
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-75 mr-1.5">{country.code}</span>
                      <span>{country.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Interactive NATO Vanguard Icon Pack Browser */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#455439] pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['apps', 'Recognizable Apps'],
                  ['places', 'Tactical Folders'],
                  ['devices', 'Hardware & Drives'],
                  ['mimetypes', 'File Types'],
                  ['status', 'System Tray'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVanguardTab(id)}
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    vanguardTab === id
                      ? 'bg-[#4E6437]/45 text-[#F3EEDB] border border-[#A4B876]/65'
                      : 'text-[#B2BC9B] hover:text-[#F3EEDB] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-[#B2BC9B]">
              Clear app silhouettes on woodland camo plates · 165+ KDE/XDG aliases · Includes NATO Launcher logo
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-y-5 gap-x-3 py-1">
            {VANGUARD_ICON_CATALOG[vanguardTab].map((item) => (
              <div
                key={`vanguard-${vanguardTab}-${item.file}`}
                className="flex flex-col items-center gap-2 group"
              >
                <img
                  src={`/nato-vanguard-preview/${vanguardTab}/${item.file}`}
                  alt={item.label}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-contain transition-transform duration-150 group-hover:scale-110"
                />
                <span className="text-[11px] text-[#C8D0B2] group-hover:text-[#F3EEDB] text-center leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Copyable Terminal Commands (Full Theme, Icons Only, Sync Utility) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#161D13] border border-[#D4AE54]/40 px-4 py-3 font-mono text-[12px] text-[#E6C770] overflow-x-auto">
            <code className="whitespace-nowrap">{vanguardThemeInstallCmd}</code>
            <button
              type="button"
              onClick={copyVanguardThemeCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3B27] hover:bg-[#3B4C32] text-[#F3EEDB] text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedVanguardThemeCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedVanguardThemeCmd ? 'Copied' : 'Copy Theme Cmd'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#161D13] border border-[#4E5E40] px-4 py-2.5 font-mono text-[12px] text-[#C8D0B2] overflow-x-auto">
            <code className="whitespace-nowrap">{vanguardIconsInstallCmd}</code>
            <button
              type="button"
              onClick={copyVanguardIconsCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3B27] hover:bg-[#3B4C32] text-[#F3EEDB] text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedVanguardIconsCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedVanguardIconsCmd ? 'Copied' : 'Copy Icons Cmd'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#161D13] border border-[#4E5E40] px-4 py-2.5 font-mono text-[12px] text-[#D8D3BC] overflow-x-auto">
            <code className="whitespace-nowrap">{vanguardSyncInstallCmd}</code>
            <button
              type="button"
              onClick={copyVanguardSyncCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2E3B27] hover:bg-[#3B4C32] text-[#F3EEDB] text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedVanguardSyncCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedVanguardSyncCmd ? 'Copied' : 'Copy Sync App Cmd'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Windows 7 Aero — Authentic Theme, 2-Column Start Menu & Glossy Icon Pack (Standalone Side Project) */}
      <div className="rounded-2xl border border-[#5EB8F5]/35 bg-gradient-to-br from-[#0A223D] via-[#0E2F52] to-[#081A30] p-6 sm:p-7 space-y-6 shadow-[0_24px_70px_-32px_rgba(34,158,240,0.45)]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <img
              src="/windows7-aero-preview/apps/windows7-start-orb.svg"
              alt="Windows 7 Aero Start Orb"
              referrerPolicy="no-referrer"
              className="w-13 h-13 shrink-0 drop-shadow-[0_6px_14px_rgba(24,184,232,0.45)]"
            />
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8AD8FF]">
                Side Project · KDE Plasma 6 · Standalone Bundle
              </p>
              <h2 className="text-[21px] font-bold text-white tracking-[-0.02em]">
                Windows 7 Aero — Complete Theme, Start Menu &amp; Icon Pack
              </h2>
              <p className="text-[13.5px] text-[#C8E4F8] leading-relaxed max-w-2xl">
                Faithful Windows 7 Aero Glass recreation for KDE Plasma 6: translucent sky-blue Aero titlebars with connected{' '}
                <span className="text-white font-semibold">_ □</span> and glowing crimson{' '}
                <span className="text-white font-semibold">×</span> buttons, a genuine 40px Aero Superbar, a custom{' '}
                <span className="text-white font-semibold">2-column Windows 7 Start Menu</span> plasmoid with glossy Start Orb, glossy 3D Windows 7 icons, Kvantum light Aero widgets, Harmony wallpapers, and SDDM Logon screen.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
            <a
              href="/download/windows7-aero-theme.tar.gz"
              download="windows7-aero-theme.tar.gz"
              onClick={handleVerifiedTarGzClick('windows7-aero-theme.tar.gz')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#64CEF8] via-[#279CE4] to-[#136CB8] hover:from-[#7CD9FF] hover:to-[#1B80D4] text-white font-bold text-[13px] transition-all shadow-lg shadow-[#1E92DA]/30 border border-[#9BE6FF]/50 whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>
                {downloadingArchive === 'windows7-aero-theme.tar.gz'
                  ? 'Downloading…'
                  : 'Download Full Theme + Start Menu'}
              </span>
            </a>
            <a
              href="/download/windows7-aero-icons.tar.gz"
              download="windows7-aero-icons.tar.gz"
              onClick={handleVerifiedTarGzClick('windows7-aero-icons.tar.gz')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-[#8AD8FF]/25 text-[#E8F6FF] font-semibold text-[12.5px] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#7CD9FF] shrink-0" />
              <span>
                {downloadingArchive === 'windows7-aero-icons.tar.gz'
                  ? 'Downloading…'
                  : 'Download Icons Only (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>

        {(archiveErrs['windows7-aero-theme.tar.gz'] || archiveErrs['windows7-aero-icons.tar.gz']) && (
          <p className="text-[12.5px] text-rose-300 bg-rose-500/10 border border-rose-400/30 rounded-lg px-3 py-2">
            {archiveErrs['windows7-aero-theme.tar.gz'] || archiveErrs['windows7-aero-icons.tar.gz']}
          </p>
        )}

        {/* Interactive Windows 7 Aero Live Desktop / Logon Preview */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#071526] border border-[#5EB8F5]/30 p-1">
              <button
                type="button"
                onClick={() => setWin7PreviewMode('desktop')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  win7PreviewMode === 'desktop'
                    ? 'bg-[#228AD4] text-white'
                    : 'text-[#A6D4F4] hover:text-white'
                }`}
              >
                Aero Desktop &amp; Start Menu
              </button>
              <button
                type="button"
                onClick={() => setWin7PreviewMode('logon')}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  win7PreviewMode === 'logon'
                    ? 'bg-[#228AD4] text-white'
                    : 'text-[#A6D4F4] hover:text-white'
                }`}
              >
                Windows 7 Logon Screen (SDDM)
              </button>
            </div>
            <span className="text-[12px] text-[#9BCBF0]">
              Interactive preview · Click the Start Orb, search apps, or toggle All Programs
            </span>
          </div>

          {win7PreviewMode === 'desktop' ? (
            <div className="relative rounded-xl overflow-hidden border border-[#72C8FA]/40 shadow-2xl h-[470px] sm:h-[500px] select-none bg-[#0C4D8C]">
              {/* Harmony Aero Wallpaper */}
              <img
                src="/windows7-aero-preview/win7-wallpaper.jpg"
                alt="Windows 7 Aero Harmony Desktop Wallpaper"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Classic Desktop Shortcuts (Top-Left) */}
              <div className="absolute top-3 left-3 flex flex-col gap-3 z-10">
                {[
                  { src: '/windows7-aero-preview/devices/computer.svg', label: 'Computer' },
                  { src: '/windows7-aero-preview/places/user-trash.svg', label: 'Recycle Bin' },
                ].map((sc) => (
                  <div
                    key={sc.label}
                    className="flex flex-col items-center gap-0.5 w-[64px] py-1 rounded hover:bg-[#82CCFF]/25 border border-transparent hover:border-white/40 cursor-pointer"
                  >
                    <img
                      src={sc.src}
                      alt={sc.label}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
                    />
                    <span className="text-[10.5px] text-white font-medium text-center leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {sc.label}
                    </span>
                  </div>
                ))}
              </div>

              {/* Authentic Windows 7 Aero Glass Computer Window (Right Background) */}
              <div className="hidden md:flex flex-col absolute top-6 right-5 w-[355px] h-[305px] rounded-[7px] border border-[#1B4A78]/85 shadow-[0_18px_45px_rgba(0,18,40,0.55)] overflow-hidden z-10 bg-gradient-to-b from-[#CCE8FC]/82 via-[#8CC4EE]/74 to-[#7EB8E6]/78 backdrop-blur-md">
                {/* Inner white glass bevel */}
                <div className="flex flex-col h-full border border-white/60 rounded-[6px] p-[6px] pt-0">
                  {/* Aero Glass Titlebar + Connected Win7 Caption Buttons */}
                  <div className="flex items-start justify-between h-[28px] px-1.5">
                    <div className="flex items-center gap-1.5 pt-1.5">
                      <img
                        src="/windows7-aero-preview/devices/computer.svg"
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-4 h-4"
                      />
                      <span className="text-[11.5px] font-medium text-[#0B1B2B] drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]">
                        Computer
                      </span>
                    </div>
                    {/* Iconic Connected Win7 _ □ × Caption Cluster */}
                    <div className="flex items-stretch h-[19px] rounded-b-[4px] overflow-hidden border border-t-0 border-[#285680]/75 shadow-[0_1px_3px_rgba(0,0,0,0.28)]">
                      <span className="w-[26px] flex items-center justify-center bg-gradient-to-b from-white/55 via-[#9ECDF0]/45 to-[#5C9ED4]/55 hover:from-[#EAF8FF] hover:to-[#3AA6F0] text-white text-[10px] font-bold border-r border-[#285680]/55">
                        –
                      </span>
                      <span className="w-[26px] flex items-center justify-center bg-gradient-to-b from-white/55 via-[#9ECDF0]/45 to-[#5C9ED4]/55 hover:from-[#EAF8FF] hover:to-[#3AA6F0] text-white text-[9px] font-bold border-r border-[#285680]/55">
                        □
                      </span>
                      <span className="w-[42px] flex items-center justify-center bg-gradient-to-b from-[#EE8E84] via-[#D84536] to-[#B62216] hover:from-[#FF9082] hover:to-[#E81C0E] text-white text-[11px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]">
                        ×
                      </span>
                    </div>
                  </div>

                  {/* Classic Explorer Address & Command Bar + White Content Pane */}
                  <div className="flex-1 rounded-[2px] border border-[#5B86AE] bg-white overflow-hidden flex flex-col">
                    <div className="h-[26px] bg-gradient-to-b from-[#EDF4FC] to-[#DCE8F6] border-b border-[#B8CBE0] px-2 flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded-full bg-gradient-to-b from-[#6CC4F8] to-[#1D74C6] text-white text-[9px] flex items-center justify-center font-bold">
                        ←
                      </span>
                      <div className="flex-1 h-[18px] bg-white border border-[#9EB4CA] rounded-[2px] px-1.5 flex items-center text-[10px] text-[#1A2B3C]">
                        ▸ Computer ▸ Local Disk (C:)
                      </div>
                    </div>
                    <div className="h-[22px] bg-gradient-to-b from-[#F5F9FE] to-[#E6EFF9] border-b border-[#CBD9E8] px-2.5 flex items-center gap-3 text-[10px] text-[#1E395B]">
                      <span>Organize</span>
                      <span>System properties</span>
                      <span>Uninstall</span>
                    </div>
                    <div className="p-3 space-y-2.5 bg-white flex-1">
                      <p className="text-[10px] font-semibold text-[#1E5694] border-b border-[#E3ECF5] pb-0.5">
                        Hard Disk Drives (2)
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="flex items-center gap-2 p-1.5 rounded bg-[#EAF4FD] border border-[#96C4EE]">
                          <img
                            src="/windows7-aero-preview/devices/drive-harddisk-system.svg"
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold text-[#111] truncate">
                              Local Disk (C:)
                            </p>
                            <div className="h-[7px] w-full rounded-[1px] bg-[#E6E6E6] border border-[#BCBCBC] overflow-hidden mt-0.5">
                              <div className="h-full w-[62%] bg-gradient-to-b from-[#8AF09A] via-[#26C43E] to-[#089E22]" />
                            </div>
                            <p className="text-[8.5px] text-[#5B6876] mt-0.5">181 GB free of 476 GB</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 p-1.5 rounded hover:bg-[#F1F8FE] border border-transparent">
                          <img
                            src="/windows7-aero-preview/devices/drive-harddisk.svg"
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold text-[#111] truncate">
                              Data Drive (D:)
                            </p>
                            <div className="h-[7px] w-full rounded-[1px] bg-[#E6E6E6] border border-[#BCBCBC] overflow-hidden mt-0.5">
                              <div className="h-full w-[34%] bg-gradient-to-b from-[#8AF09A] via-[#26C43E] to-[#089E22]" />
                            </div>
                            <p className="text-[8.5px] text-[#5B6876] mt-0.5">640 GB free of 1 TB</p>
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] font-semibold text-[#1E5694] border-b border-[#E3ECF5] pb-0.5 pt-1">
                        Libraries
                      </p>
                      <div className="flex items-center gap-4">
                        {[
                          { file: 'folder-documents.svg', name: 'Documents' },
                          { file: 'folder-pictures.svg', name: 'Pictures' },
                          { file: 'folder-music.svg', name: 'Music' },
                        ].map((f) => (
                          <div key={f.name} className="flex flex-col items-center gap-0.5">
                            <img
                              src={`/windows7-aero-preview/places/${f.file}`}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-7 h-7"
                            />
                            <span className="text-[9px] text-[#222]">{f.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* LIVE INTERACTIVE 2-COLUMN WINDOWS 7 AERO START MENU */}
              {win7StartMenuOpen && (
                <div className="absolute left-2 bottom-[42px] w-[358px] sm:w-[376px] z-30">
                  {/* Protruding Glass-Framed User Avatar Tile */}
                  <div className="absolute -top-5 right-[42px] w-[46px] h-[46px] rounded-[6px] p-[3px] bg-gradient-to-b from-white/90 via-[#B6E0FA]/80 to-[#5C96C6]/90 border border-[#0E2846]/80 shadow-[0_4px_12px_rgba(0,0,0,0.45)] z-40">
                    <div className="w-full h-full rounded-[3px] bg-gradient-to-b from-[#EAF7FF] to-[#74BCEB] border border-[#4D7BA2] flex items-center justify-center overflow-hidden">
                      <img
                        src="/windows7-aero-preview/places/user-home.svg"
                        alt="User"
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 object-contain"
                      />
                    </div>
                  </div>

                  {/* Outer Translucent Aero Glass Frame */}
                  <div className="rounded-t-[8px] rounded-br-[6px] rounded-bl-[4px] border border-[#0B223C]/90 bg-gradient-to-b from-[#234C76]/84 via-[#18385B]/86 to-[#0E233A]/92 backdrop-blur-md shadow-[0_18px_48px_rgba(0,10,25,0.72)] p-[7px]">
                    <div className="rounded-[5px] border border-white/40 p-[2px]">
                      <div className="grid grid-cols-[1fr_132px] gap-[7px]">
                        {/* Left Crisp White Programs Column */}
                        <div className="rounded-[4px] bg-white border border-[#2C4F72]/80 flex flex-col justify-between h-[372px] p-1.5 overflow-hidden">
                          <div className="space-y-0.5 overflow-y-auto pr-0.5 flex-1">
                            {visibleWin7StartApps.length > 0 ? (
                              visibleWin7StartApps.map((app) => (
                                <button
                                  key={app.name}
                                  type="button"
                                  onClick={() => setWin7StartMenuOpen(false)}
                                  className="w-full flex items-center gap-2 px-1.5 py-1 rounded-[3px] text-left border border-transparent hover:border-[#7DB5E8] hover:bg-gradient-to-b hover:from-[#F2F9FF] hover:to-[#C8E6FC] transition-colors cursor-pointer"
                                >
                                  <img
                                    src={`/windows7-aero-preview/apps/${app.icon}`}
                                    alt=""
                                    referrerPolicy="no-referrer"
                                    className="w-6 h-6 shrink-0"
                                  />
                                  <div className="min-w-0 leading-tight">
                                    <p className="text-[11px] font-medium text-[#111] truncate">
                                      {app.name}
                                    </p>
                                    <p className="text-[9.5px] text-[#63707E] truncate">
                                      {app.subtitle}
                                    </p>
                                  </div>
                                </button>
                              ))
                            ) : (
                              <p className="text-[11px] text-[#667382] text-center py-8">
                                No matching items found.
                              </p>
                            )}
                          </div>

                          <div className="pt-1 border-t border-[#DCE5EE] space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                setWin7SearchQuery('');
                                setWin7StartView((prev) => (prev === 'pinned' ? 'all' : 'pinned'));
                              }}
                              className="w-full flex items-center gap-1.5 px-2 py-1 rounded-[3px] text-[11px] font-medium text-[#111] hover:bg-gradient-to-b hover:from-[#F2F9FF] hover:to-[#C8E6FC] border border-transparent hover:border-[#7DB5E8] cursor-pointer"
                            >
                              <span className="text-[#1D62A6] font-bold">
                                {win7StartView === 'all' ? '◂' : '▸'}
                              </span>
                              <span>{win7StartView === 'all' ? 'Back' : 'All Programs'}</span>
                            </button>

                            {/* Classic Recessed Search Programs and Files Input */}
                            <div className="rounded-[2px] bg-[#EEF4FA] border border-[#B4C6D8] p-[2px]">
                              <div className="flex items-center bg-white border border-[#96A8BA] rounded-[2px] px-1.5 h-[22px]">
                                <input
                                  type="text"
                                  value={win7SearchQuery}
                                  onChange={(e) => setWin7SearchQuery(e.target.value)}
                                  placeholder="Search programs and files"
                                  className="w-full bg-transparent text-[10.5px] text-[#111] placeholder:text-[#6C7A88] placeholder:italic focus:outline-none"
                                />
                                {win7SearchQuery ? (
                                  <button
                                    type="button"
                                    onClick={() => setWin7SearchQuery('')}
                                    className="text-[10px] text-[#3B6B9B] hover:text-[#0E3660] cursor-pointer px-0.5"
                                  >
                                    ✕
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#3B6B9B]">⌕</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right Smoked Aero Glass Places + Split Shut Down Column */}
                        <div className="flex flex-col justify-between pt-7 pb-0.5 relative">
                          <div className="space-y-0.5">
                            {['User', 'Documents', 'Pictures', 'Music', 'Games'].map((place) => (
                              <button
                                key={place}
                                type="button"
                                onClick={() => setWin7StartMenuOpen(false)}
                                className="w-full text-left px-2 py-[4px] rounded-[3px] text-[11px] text-white hover:bg-[#7CC8FF]/30 border border-transparent hover:border-white/45 drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)] cursor-pointer truncate"
                              >
                                {place}
                              </button>
                            ))}
                            <div className="my-1 mx-1.5 h-[1px] bg-white/25" />
                            {['Computer', 'Control Panel', 'Devices and Printers', 'Default Programs', 'Help and Support'].map(
                              (place) => (
                                <button
                                  key={place}
                                  type="button"
                                  onClick={() => setWin7StartMenuOpen(false)}
                                  className="w-full text-left px-2 py-[4px] rounded-[3px] text-[11px] text-white hover:bg-[#7CC8FF]/30 border border-transparent hover:border-white/45 drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)] cursor-pointer truncate"
                                >
                                  {place}
                                </button>
                              )
                            )}
                          </div>

                          {/* Power Flyout Popup */}
                          {win7PowerFlyout && (
                            <div className="absolute right-0 bottom-8 w-[114px] rounded-[3px] bg-[#F5F7FA] border border-[#768899] shadow-xl p-1 z-40">
                              {['Switch user', 'Log off', 'Lock', 'Restart', 'Sleep'].map((act) => (
                                <button
                                  key={act}
                                  type="button"
                                  onClick={() => setWin7PowerFlyout(false)}
                                  className="w-full text-left px-2 py-1 rounded-[2px] text-[10.5px] text-[#111] hover:bg-[#D2E8FC] cursor-pointer"
                                >
                                  {act}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Authentic Split "Shut down | ▸" Glass Button */}
                          <div className="flex items-stretch h-[24px] rounded-[3px] border border-[#0A1E36]/85 bg-gradient-to-b from-[#98D4FA]/55 via-[#3B7BB4]/60 to-[#1A4A78]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setWin7StartMenuOpen(false)}
                              className="flex-1 text-[10.5px] font-medium text-white hover:bg-[#8CD4FF]/30 drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)] cursor-pointer"
                            >
                              Shut down
                            </button>
                            <span className="w-[1px] bg-white/45 my-[2px]" />
                            <button
                              type="button"
                              onClick={() => setWin7PowerFlyout((p) => !p)}
                              aria-label="Power options"
                              className="w-[20px] flex items-center justify-center text-[10px] text-white hover:bg-[#8CD4FF]/35 cursor-pointer"
                            >
                              ▸
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AUTHENTIC 40px FLUSH-BOTTOM WINDOWS 7 AERO GLASS SUPERBAR */}
              <div className="absolute inset-x-0 bottom-0 h-[40px] bg-gradient-to-b from-[#6AB8E8]/52 via-[#1A436C]/74 to-[#0B2038]/84 backdrop-blur-md border-t border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-between pl-1.5 pr-0 z-30">
                <div className="flex items-center gap-1.5 h-full">
                  {/* Clickable Glowing Windows 7 Start Orb */}
                  <button
                    type="button"
                    onClick={() => {
                      setWin7PowerFlyout(false);
                      setWin7StartMenuOpen((o) => !o);
                    }}
                    title="Click to toggle Windows 7 Start Menu"
                    className="relative -mt-0.5 w-[42px] h-[42px] flex items-center justify-center rounded-full cursor-pointer group focus:outline-none"
                  >
                    <img
                      src={
                        win7StartMenuOpen
                          ? '/windows7-aero-preview/apps/windows7-start-orb-hover.svg'
                          : '/windows7-aero-preview/apps/windows7-start-orb.svg'
                      }
                      alt="Start"
                      referrerPolicy="no-referrer"
                      className="w-[40px] h-[40px] object-contain transition-transform duration-150 group-hover:scale-105"
                    />
                  </button>

                  {/* Superbar Pinned Applications (Frosted Aero Tiles) */}
                  <div className="flex items-center gap-1 h-full py-[3px] pl-1">
                    {[
                      { icon: 'internet-web-browser.svg', active: false, label: 'Internet Browser' },
                      { icon: 'system-file-manager.svg', active: true, label: 'Windows Explorer' },
                      { icon: 'multimedia-player.svg', active: false, label: 'Media Player' },
                      { icon: 'utilities-terminal.svg', active: false, label: 'Command Prompt' },
                    ].map((tile) => (
                      <div
                        key={tile.label}
                        title={tile.label}
                        className={`w-[44px] h-full rounded-[3px] flex items-center justify-center transition-colors ${
                          tile.active
                            ? 'bg-gradient-to-b from-white/48 via-[#8CD2FA]/38 to-[#2F8ED8]/48 border border-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                            : 'hover:bg-white/22 border border-transparent hover:border-white/45'
                        }`}
                      >
                        <img
                          src={`/windows7-aero-preview/apps/${tile.icon}`}
                          alt={tile.label}
                          referrerPolicy="no-referrer"
                          className="w-[24px] h-[24px] object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right System Tray + 2-Line Clock + Aero Peek Show Desktop Sliver */}
                <div className="flex items-center h-full gap-2">
                  <div className="flex items-center gap-2 pr-1">
                    {[
                      'action-center-flag.svg',
                      'network-wireless-connected-100.svg',
                      'audio-volume-high.svg',
                      'battery-full.svg',
                    ].map((trayIcon) => (
                      <img
                        key={trayIcon}
                        src={`/windows7-aero-preview/status/${trayIcon}`}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 object-contain opacity-95"
                      />
                    ))}
                  </div>
                  <div className="flex flex-col items-center justify-center leading-[1.15] text-white text-[10.5px] font-medium px-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    <span>10:42</span>
                    <span>18/12/2026</span>
                  </div>
                  {/* Iconic Far-Right Aero Peek Show Desktop Glass Sliver */}
                  <button
                    type="button"
                    onClick={() => setWin7StartMenuOpen(false)}
                    title="Show desktop (Aero Peek)"
                    className="w-[14px] h-full border-l border-white/55 bg-gradient-to-b from-white/30 via-[#88CCF8]/18 to-[#123A64]/40 hover:bg-white/40 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Authentic Windows 7 Aero SDDM Logon Screen Preview */
            <div className="relative rounded-xl overflow-hidden border border-[#72C8FA]/40 shadow-2xl h-[470px] sm:h-[500px] select-none bg-[#0B4C8A]">
              <img
                src="/windows7-aero-preview/win7-logon.jpg"
                alt="Windows 7 Aero Logon Screen"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />

              <div className="absolute inset-0 flex flex-col items-center justify-center -mt-6 gap-3">
                {/* Centered Glass-Framed Avatar */}
                <div className="w-[106px] h-[106px] rounded-[10px] p-[7px] bg-gradient-to-b from-white/85 via-[#BCE4FC]/60 to-[#60A4D4]/75 border border-white/75 shadow-[0_14px_34px_rgba(0,22,48,0.45)]">
                  <div className="w-full h-full rounded-[5px] bg-gradient-to-b from-[#EFF9FF] to-[#74BCEB] border border-[#4D7EA6] flex items-center justify-center">
                    <img
                      src="/windows7-aero-preview/places/user-home.svg"
                      alt="User"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                </div>
                <p className="text-[20px] font-normal text-white drop-shadow-[0_2px_6px_rgba(0,25,55,0.7)]">
                  User
                </p>
                <div className="flex items-center gap-1.5">
                  <div className="w-[204px] h-[28px] rounded-[3px] bg-white border border-[#4D7FA8] px-2.5 flex items-center text-[12px] text-[#7A8896] shadow-inner">
                    Password
                  </div>
                  <span className="w-[28px] h-[28px] rounded-[4px] bg-gradient-to-b from-[#7CD4FA] via-[#2690D8] to-[#115C9C] border border-[#1E5888] text-white font-bold text-[14px] flex items-center justify-center shadow">
                    →
                  </span>
                </div>
              </div>

              {/* Bottom Center Windows 7 Aero Branding */}
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2.5">
                <div className="grid grid-cols-2 gap-[2px]">
                  <span className="w-2.5 h-2.5 rounded-[1.5px] bg-[#F14E23]" />
                  <span className="w-2.5 h-2.5 rounded-[1.5px] bg-[#7FBA00]" />
                  <span className="w-2.5 h-2.5 rounded-[1.5px] bg-[#00A4EF]" />
                  <span className="w-2.5 h-2.5 rounded-[1.5px] bg-[#FFB900]" />
                </div>
                <span className="text-[20px] font-light text-white tracking-tight drop-shadow-[0_2px_6px_rgba(0,24,52,0.75)]">
                  Windows 7 Aero
                </span>
              </div>

              {/* Bottom Right Crimson Power Button */}
              <div className="absolute bottom-6 right-6 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-[4px] border border-white/45 bg-[#0A2C4E]/45 text-white text-[11px]">
                  Restart
                </span>
                <span className="w-[34px] h-[26px] rounded-[4px] border border-[#7A1610] bg-gradient-to-b from-[#EE786A] via-[#CF2A1E] to-[#8E120A] text-white text-[13px] flex items-center justify-center shadow">
                  ⏻
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Windows 7 Aero Glossy Icon Pack Browser */}
        <div className="rounded-xl bg-[#07182B]/80 border border-[#5EB8F5]/25 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['apps', 'Apps'],
                  ['places', 'Folders'],
                  ['devices', 'Devices & Drives'],
                  ['mimetypes', 'Files'],
                  ['status', 'System Tray'],
                ] as Array<[PrismIconTab, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setWin7Tab(key)}
                  className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    win7Tab === key
                      ? 'bg-[#228AD4] text-white'
                      : 'text-[#A6D4F4] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-[#9BCBF0]">
              56 glossy Aero SVGs · 178+ KDE/XDG aliases · Authentic white tray icons
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-y-5 gap-x-3 py-1">
            {WIN7_ICON_CATALOG[win7Tab].map((item) => (
              <div
                key={`win7-${win7Tab}-${item.file}`}
                className="flex flex-col items-center gap-2 group"
              >
                <img
                  src={`/windows7-aero-preview/${win7Tab}/${item.file}`}
                  alt={item.label}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-13 h-13 object-contain transition-transform duration-150 group-hover:scale-110"
                />
                <span className="text-[11px] text-[#B8DCF8] group-hover:text-white text-center leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Copyable Konsole Install Commands (Full Theme & Icons Only) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#051220] border border-[#5EB8F5]/35 px-4 py-3 font-mono text-[12px] text-[#8CE0FF] overflow-x-auto">
            <code className="whitespace-nowrap">{win7ThemeInstallCmd}</code>
            <button
              type="button"
              onClick={copyWin7ThemeCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#164A7A] hover:bg-[#1E62A0] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedWin7ThemeCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWin7ThemeCmd ? 'Copied' : 'Copy Theme Cmd'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#051220] border border-[#5EB8F5]/20 px-4 py-2.5 font-mono text-[12px] text-[#B8DCF8] overflow-x-auto">
            <code className="whitespace-nowrap">{win7IconsInstallCmd}</code>
            <button
              type="button"
              onClick={copyWin7IconsCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedWin7IconsCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWin7IconsCmd ? 'Copied' : 'Copy Icons Cmd'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alpine Sur — Fresh WhiteSur-Inspired Symbol-Only Icon Pack & Sync App (Side Project) */}
      <div className="rounded-2xl border border-sky-400/25 bg-gradient-to-br from-[#0F172A] via-[#111C30] to-[#0B1220] p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <img
              src="/alpine-sur-preview/apps/alpine-sur-logo.svg"
              alt="Alpine Sur Icon Pack"
              className="w-12 h-12 shrink-0"
            />
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-300/90">
                Side Project · KDE Plasma 6 · Zero Letters
              </p>
              <h2 className="text-[20px] font-bold text-white tracking-[-0.02em]">
                Alpine Sur — Fresh WhiteSur-Inspired Symbol-Only Icon Pack
              </h2>
              <p className="text-[13.5px] text-slate-300 leading-relaxed max-w-2xl">
                Soft-gradient squircle icons inspired by WhiteSur using pure recognisable symbols with zero letters anywhere. Includes all-white monochrome system tray icons, complete KDE Plasma 6 System Settings modules, and the one-click <span className="text-white font-semibold">Sync Alpine Sur Icons</span> app to theme any extra installed apps or live tray icons.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
            <a
              href="/download/alpine-sur-icons.tar.gz"
              download="alpine-sur-icons.tar.gz"
              onClick={handleVerifiedTarGzClick('alpine-sur-icons.tar.gz')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[13px] transition-colors shadow-lg shadow-sky-500/20"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'alpine-sur-icons.tar.gz'
                  ? 'Downloading…'
                  : 'Download Icon Pack + Sync'}
              </span>
            </a>
            <a
              href="/download/alpine-sur-sync.tar.gz"
              download="alpine-sur-sync.tar.gz"
              onClick={handleVerifiedTarGzClick('alpine-sur-sync.tar.gz')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-semibold text-[12.5px] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-sky-300" />
              <span>
                {downloadingArchive === 'alpine-sur-sync.tar.gz'
                  ? 'Downloading…'
                  : 'Sync App Only (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>

        {(archiveErrs['alpine-sur-icons.tar.gz'] || archiveErrs['alpine-sur-sync.tar.gz']) && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-[12.5px] text-rose-200">
            {archiveErrs['alpine-sur-icons.tar.gz'] || archiveErrs['alpine-sur-sync.tar.gz']}
          </div>
        )}

        {/* Simulated macOS / Plasma 6 Top Bar & Dock Strip showcasing All-White Tray + Squircle Apps */}
        <div className="rounded-xl border border-white/10 bg-[#080E1A]/90 overflow-hidden">
          <div className="h-9 px-4 bg-black/55 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img src="/alpine-sur-preview/apps/alpine-sur-logo.svg" alt="" className="w-4 h-4" />
              <span className="text-[11.5px] font-semibold text-white/90">Plasma Panel</span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">All-White Monochrome Tray</span>
            </div>
            <div className="flex items-center gap-3">
              <img src="/alpine-sur-preview/status/kdeconnect-tray.svg" alt="Phone Sync" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/klipper.svg" alt="Clipboard" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/bluetooth-active.svg" alt="Bluetooth" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/network-wireless-connected-100.svg" alt="Wi-Fi" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/audio-volume-high.svg" alt="Volume" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/battery-full.svg" alt="Battery" className="w-4 h-4" />
              <img src="/alpine-sur-preview/status/notifications.svg" alt="Notifications" className="w-4 h-4" />
              <span className="text-[11.5px] font-mono font-semibold text-white/95 tabular-nums pl-1">09:41</span>
            </div>
          </div>
          <div className="px-4 py-3.5 flex items-center justify-center gap-3 sm:gap-4 overflow-x-auto bg-gradient-to-r from-sky-500/[0.06] via-indigo-500/[0.08] to-cyan-500/[0.06]">
            {[
              'dolphin.svg',
              'firefox.svg',
              'konsole.svg',
              'code.svg',
              'systemsettings.svg',
              'discover.svg',
              'steam.svg',
              'spotify.svg',
              'alpine-sur-sync.svg',
            ].map((iconFile) => (
              <img
                key={`alpine-dock-${iconFile}`}
                src={`/alpine-sur-preview/apps/${iconFile}`}
                alt=""
                className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 transition-transform duration-150 hover:-translate-y-1 hover:scale-110"
              />
            ))}
          </div>
        </div>

        {/* Interactive 6-Tab Alpine Sur Icon Browser */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['apps', 'Apps'],
                  ['places', 'Folders'],
                  ['preferences', 'System Settings'],
                  ['status', 'All-White Tray'],
                  ['devices', 'Devices'],
                  ['mimetypes', 'Files'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAlpineSurTab(id)}
                  className={`px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    alpineSurTab === id
                      ? 'bg-sky-500/20 text-white border border-sky-400/50'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[12px] text-slate-400">
              231 symbol-only SVGs · 203 aliases · 81 System Settings · 43 white tray icons
            </span>
          </div>

          <div
            className={`grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-y-5 gap-x-3 rounded-xl p-3 ${
              alpineSurTab === 'status' ? 'bg-[#070B14] border border-white/10 py-5' : 'py-1'
            }`}
          >
            {ALPINE_SUR_ICON_CATALOG[alpineSurTab].map((item) => (
              <div
                key={`alpine-${alpineSurTab}-${item.file}`}
                className="flex flex-col items-center gap-2 group"
              >
                <img
                  src={`/alpine-sur-preview/${alpineSurTab}/${item.file}`}
                  alt={item.label}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={`${
                    alpineSurTab === 'status' ? 'w-7 h-7 my-2' : 'w-13 h-13'
                  } object-contain transition-transform duration-150 group-hover:scale-110`}
                />
                <span className="text-[11px] text-slate-300 group-hover:text-white text-center leading-tight">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Copyable Terminal Commands */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070C16] border border-sky-400/25 px-4 py-3 font-mono text-[12px] text-sky-200 overflow-x-auto">
            <code className="whitespace-nowrap">{alpineIconsInstallCmd}</code>
            <button
              type="button"
              onClick={copyAlpineIconsCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedAlpineIconsCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAlpineIconsCmd ? 'Copied' : 'Copy Icon Pack Cmd'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070C16] border border-white/10 px-4 py-2.5 font-mono text-[12px] text-slate-300 overflow-x-auto">
            <code className="whitespace-nowrap">{alpineSyncInstallCmd}</code>
            <button
              type="button"
              onClick={copyAlpineSyncCommand}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
            >
              {copiedAlpineSyncCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAlpineSyncCmd ? 'Copied' : 'Copy Sync App Cmd'}</span>
            </button>
          </div>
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
          Mockingbird VM Studio, Condor, Vulture, Merlin Assistant, and Lyrebird directly onto an
          existing Arch-based KDE Plasma 6 system:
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

      {/* Standalone Mockingbird VM Studio & Native Windows Start Menu Widget (Linux) */}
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
                Mockingbird — KVM/QEMU Virtual Machine Studio (Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                Windows 11 TPM 2.0 + Secure Boot · SPICE display &amp; Coherence mode · Instant qcow2 snapshots · Native KDE Plasma Windows Start Menu widget
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/mockingbird.tar.gz"
              download="mockingbird.tar.gz"
              onClick={handleVerifiedTarGzClick('mockingbird.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#14B8A6] text-white text-[13px] font-semibold transition-colors"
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
          Run full Windows 11, Linux, or custom KVM/QEMU virtual machines on any Linux desktop
          (Arch, CachyOS, Debian, Ubuntu, Fedora) with hardware acceleration, SPICE graphics &amp;
          clipboard sharing, Coherence mode for individual Windows apps, and a native KDE Plasma
          Windows Start Menu widget. Automatically detects and preserves any existing VMs in{' '}
          <code className="text-teal-300">~/.local/share/mockingbird/vms</code>.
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

      {/* Standalone Lyrebird Music Library & Player for Linux */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/goshawk-preview/icons/lyrebird.svg"
              alt="Lyrebird Music Player"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Lyrebird — Audiophile Music Library &amp; Player (Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                FLAC / MP3 / Opus / M4A library manager · Built-in Mutagen tag editor &amp; artwork fetcher · Arch, Ubuntu, Mint, Fedora &amp; openSUSE
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/lyrebird.tar.gz"
              download="lyrebird.tar.gz"
              onClick={handleVerifiedTarGzClick('lyrebird.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'lyrebird.tar.gz'
                  ? 'Preparing archive…'
                  : 'Download for Linux (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>
        {archiveErrs['lyrebird.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['lyrebird.tar.gz']}
          </p>
        )}
        <p className="text-[12.5px] text-slate-400 leading-relaxed">
          Standalone Linux installer for Lyrebird. Automatically installs Python 3, Mutagen tag
          support, desktop menu entries, and icons on Arch/CachyOS, Ubuntu/Debian/Mint, Fedora, and
          openSUSE without affecting your music files.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{lyrebirdInstallCmd}</code>
          <button
            type="button"
            onClick={copyLyrebirdCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedLyrebirdCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLyrebirdCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Standalone Merlin Assistant for Linux */}
      <div className="rounded-2xl border border-white/[0.1] bg-[#0F141E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/goshawk-preview/icons/merlin-assistant.svg"
              alt="Merlin Assistant"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-[18px] font-bold text-white">
                Merlin Assistant — Private OS Troubleshooter, Rescue &amp; App Builder (Linux)
              </h2>
              <p className="text-[13px] text-slate-400">
                Local Ollama, Groq, OpenRouter &amp; Gemini · Live system diagnostics &amp; local app builder · Arch, Ubuntu, Mint, Fedora &amp; openSUSE
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/download/merlin.tar.gz"
              download="merlin.tar.gz"
              onClick={handleVerifiedTarGzClick('merlin.tar.gz')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0A84FF] hover:bg-[#2B96FF] text-white text-[13px] font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloadingArchive === 'merlin.tar.gz'
                  ? 'Preparing archive…'
                  : 'Download for Linux (.tar.gz)'}
              </span>
            </a>
          </div>
        </div>
        {archiveErrs['merlin.tar.gz'] && (
          <p className="text-[12.5px] text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-lg px-3.5 py-2">
            {archiveErrs['merlin.tar.gz']}
          </p>
        )}
        <p className="text-[12.5px] text-slate-400 leading-relaxed">
          Standalone Linux installer for Merlin Assistant. Works with 100% offline local Ollama
          models or your own API key (stored locally with <code className="text-sky-300">0600</code>{' '}
          permissions). Run <code className="text-sky-300">merlin-assistant --setup</code> after
          installing to pick your provider.
        </p>
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#070A0F] border border-white/[0.1] px-4 py-3 font-mono text-[13px] text-sky-300 overflow-x-auto">
          <code className="whitespace-nowrap">{merlinInstallCmd}</code>
          <button
            type="button"
            onClick={copyMerlinCommand}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-[12px] font-sans font-semibold shrink-0 cursor-pointer"
          >
            {copiedMerlinCmd ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMerlinCmd ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
