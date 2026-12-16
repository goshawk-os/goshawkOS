export type SimTheme = 'dark' | 'light' | 'coast-dark' | 'coast-light' | 'prism';

export type WinId =
  | 'control-centre'
  | 'condor'
  | 'dolphin'
  | 'aegis'
  | 'steam'
  | 'wps'
  | 'vlc'
  | 'konsole'
  | 'exe-helper';

export type CCPageId =
  | 'home'
  | 'themes'
  | 'wallpapers'
  | 'taskbar'
  | 'display'
  | 'audio'
  | 'network'
  | 'apps'
  | 'region'
  | 'about';

export type AppsSubTab = 'featured' | 'windows' | 'search' | 'dropbox' | 'installed';

export type DolphinFolder = 'home' | 'downloads' | 'applications' | 'documents';

export type AegisPageId = 'goshawk' | 'flathub' | 'protondb' | 'docs';

export type AllAppsMode = 'alphabetical' | 'categories';

export type StartIconStyle = 'tile' | 'emblem' | 'grid' | 'minimal';

export type TrayPopup = 'network' | 'volume' | 'clock' | null;

export interface WinGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
  minimized: boolean;
  maximized: boolean;
  snap: 'left' | 'right' | null;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  baseTheme: SimTheme;
  taskbarAlign: 'center' | 'left';
  accentHex: string;
  wallpaperUrl: string;
  wallpaperTitle: string;
}

export interface AppCatalogMeta {
  id: string;
  name: string;
  source: string;
  category: string;
  desc: string;
  icon: string;
}

const COAST_ICON_OVERRIDES: Record<string, string> = {
  '/goshawk-preview/icons/aegis.svg': '/goshawk-preview/icons/aegis-coast.svg',
  '/goshawk-preview/icons/raven.svg': '/goshawk-preview/icons/raven-coast.svg',
};

const PRISM_ICON_OVERRIDES: Record<string, string> = {
  '/goshawk-preview/icons/dolphin.svg': '/goshawk-prism-preview/apps/dolphin.svg',
  '/goshawk-preview/icons/aegis.svg': '/goshawk-prism-preview/apps/aegis.svg',
  '/goshawk-preview/icons/condor.svg': '/goshawk-prism-preview/apps/condor.svg',
  '/goshawk-preview/icons/systemsettings.svg': '/goshawk-prism-preview/apps/systemsettings.svg',
  '/goshawk-preview/icons/steam.svg': '/goshawk-prism-preview/apps/steam.svg',
  '/goshawk-preview/icons/raven.svg': '/goshawk-prism-preview/apps/raven.svg',
  '/goshawk-preview/icons/konsole.svg': '/goshawk-prism-preview/apps/konsole.svg',
  '/goshawk-preview/icons/okular.svg': '/goshawk-prism-preview/apps/kate.svg',
  '/goshawk-preview/icons/obsidian.svg': '/goshawk-prism-preview/apps/obsidian.svg',
  '/goshawk-preview/icons/launchpad-grid.svg': '/goshawk-prism-preview/apps/goshawk-app-grid.svg',
};

export function resolveSimIcon(defaultIcon: string, themeOrPrism: SimTheme | boolean): string {
  if (themeOrPrism === true || themeOrPrism === 'prism') return PRISM_ICON_OVERRIDES[defaultIcon] ?? defaultIcon;
  if (themeOrPrism === 'coast-dark' || themeOrPrism === 'coast-light') {
    return COAST_ICON_OVERRIDES[defaultIcon] ?? defaultIcon;
  }
  return defaultIcon;
}

export const START_ICON_MAP: Record<StartIconStyle, { label: string; src: string }> = {
  tile: { label: 'Goshawk Emblem', src: '/goshawk-preview/goshawk-launcher-button.png?v=2' },
  emblem: { label: 'Goshawk Crest', src: '/goshawk-preview/start-button-emblem.svg' },
  grid: { label: 'App Grid', src: '/goshawk-preview/start-button-grid.svg' },
  minimal: { label: 'Minimal Mark', src: '/goshawk-preview/start-button.svg' },
};

export const DARK_LIGHT_TASKBAR_APPS: Array<{ id: WinId; label: string; icon: string }> = [
  { id: 'dolphin', label: 'Files (Dolphin)', icon: '/goshawk-preview/icons/dolphin.svg' },
  { id: 'aegis', label: 'Aegis Browser', icon: '/goshawk-preview/icons/aegis.svg' },
  { id: 'condor', label: 'Condor App Store', icon: '/goshawk-preview/icons/condor.svg' },
  { id: 'control-centre', label: 'System Settings', icon: '/goshawk-preview/icons/systemsettings.svg' },
  { id: 'steam', label: 'Steam Gaming', icon: '/goshawk-preview/icons/steam.svg' },
  { id: 'vlc', label: 'Raven Media Player', icon: '/goshawk-preview/icons/raven.svg' },
  { id: 'konsole', label: 'Konsole Terminal', icon: '/goshawk-preview/icons/konsole.svg' },
];

export const ALT_DOCK_APPS: Array<{ id: WinId; label: string; icon: string }> = [
  { id: 'dolphin', label: 'Files', icon: '/goshawk-preview/icons/dolphin.svg' },
  { id: 'aegis', label: 'Aegis', icon: '/goshawk-preview/icons/aegis.svg' },
  { id: 'condor', label: 'Condor', icon: '/goshawk-preview/icons/condor.svg' },
  { id: 'steam', label: 'Steam', icon: '/goshawk-preview/icons/steam.svg' },
  { id: 'wps', label: 'Kate Editor', icon: '/goshawk-preview/icons/okular.svg' },
  { id: 'vlc', label: 'Raven', icon: '/goshawk-preview/icons/raven.svg' },
  { id: 'control-centre', label: 'System Settings', icon: '/goshawk-preview/icons/systemsettings.svg' },
  { id: 'konsole', label: 'Konsole', icon: '/goshawk-preview/icons/konsole.svg' },
];

export const APP_CATALOG: AppCatalogMeta[] = [
  {
    id: 'heroic',
    name: 'Heroic Games Launcher',
    source: 'Flathub',
    category: 'Gaming',
    desc: 'Play Epic Games, GOG, and Amazon Prime games with Proton.',
    icon: '/goshawk-preview/icons/steam.svg',
  },
  {
    id: 'lutris',
    name: 'Lutris',
    source: 'CachyOS Repo',
    category: 'Gaming',
    desc: 'Open gaming platform for Battle.net, EA App, and retro titles.',
    icon: '/goshawk-preview/icons/steam.svg',
  },
  {
    id: 'gimp',
    name: 'GIMP Photo Editor',
    source: 'Flathub',
    category: 'Graphics',
    desc: 'Powerful free alternative to Adobe Photoshop for photo editing.',
    icon: '/goshawk-preview/icons/condor.svg',
  },
  {
    id: 'krita',
    name: 'Krita Studio',
    source: 'Flathub',
    category: 'Graphics',
    desc: 'Digital painting, illustration, and layer-based creative studio.',
    icon: '/goshawk-preview/icons/condor.svg',
  },
  {
    id: 'obs',
    name: 'OBS Studio',
    source: 'CachyOS Repo',
    category: 'Media',
    desc: 'Screen recording and hardware-accelerated NVENC streaming.',
    icon: '/goshawk-preview/icons/vlc.svg',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Notes',
    source: 'Flathub',
    category: 'Productivity',
    desc: 'Local-first markdown knowledge base and personal wiki.',
    icon: '/goshawk-preview/icons/obsidian.svg',
  },
  {
    id: 'discord',
    name: 'Discord',
    source: 'Flathub',
    category: 'Communication',
    desc: 'Voice, video, and community chat with Wayland screen sharing.',
    icon: '/goshawk-preview/icons/condor.svg',
  },
];

export const STEAM_GAMES = [
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    proton: 'Proton Experimental · Platinum',
    fps: '138 FPS (1440p DLSS Quality)',
    size: '74.2 GB',
    hours: '64.5 hrs',
  },
  {
    id: 'baldursgate3',
    title: "Baldur's Gate 3",
    proton: 'Vulkan Native · Platinum',
    fps: '144 FPS (VRR Locked)',
    size: '122.0 GB',
    hours: '118.2 hrs',
  },
  {
    id: 'eldenring',
    title: 'ELDEN RING',
    proton: 'Proton 9.0 · Gold',
    fps: '60 FPS (Frame-Paced)',
    size: '66.8 GB',
    hours: '91.0 hrs',
  },
  {
    id: 'hades2',
    title: 'Hades II',
    proton: 'Proton Experimental · Platinum',
    fps: '240 FPS (Zero Stutter)',
    size: '9.4 GB',
    hours: '28.4 hrs',
  },
];

export const VLC_TRACKS = [
  { title: 'Goshawk Horizon (4K Ambient Mix)', duration: '04:18' },
  { title: 'Nordic Glass — Synthwave Session', duration: '03:52' },
  { title: 'Wayland Midnight Drive (FLAC)', duration: '05:06' },
];

export const FASTFETCH_SPECS = [
  { key: 'OS', val: 'Goshawk OS 1.0 (x86_64-v3)' },
  { key: 'Kernel', val: 'linux-cachyos BORE + scx_lavd' },
  { key: 'DE', val: 'KDE Plasma 6 (Wayland)' },
  { key: 'Theme', val: 'Goshawk Frosted Glass' },
  { key: 'GPU', val: 'NVIDIA RTX 4080 (Open KMS + NTSync)' },
  { key: 'CPU', val: 'AMD Ryzen 7 9800X3D (16 threads)' },
  { key: 'Memory', val: '2.1 GiB / 32.0 GiB (ZRAM zstd)' },
];
