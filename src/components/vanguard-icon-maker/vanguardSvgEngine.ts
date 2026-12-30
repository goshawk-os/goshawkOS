/**
 * NATO Vanguard — QtSvg-Safe Icon Generator Engine
 *
 * Produces authentic NATO Vanguard tactical SVGs matching the exact
 * visual DNA of the Nato-Vanguard KDE Plasma 6 icon pack:
 *  - Armored naval-slate / MTP / Woodland / Desert / Night Ops chassis
 *  - NATO Royal Blue (#2E80D8), Tactical Brass (#D4A843), Allied Crimson (#C83244),
 *    Khaki Sand (#D8C99B), Field Emerald (#4F8A5B)
 *  - Pure QtSvg-safe geometry (no CSS filters or unsupported SVG feColorMatrix)
 */

export type VanguardChassisShape = 'plate' | 'shield' | 'roundel' | 'folder';
export type VanguardCamoPattern = 'mtp' | 'dpm' | 'desert' | 'night' | 'none';
export type VanguardAccentKey = 'brass' | 'crimson' | 'rafblue' | 'khaki' | 'emerald';
export type VanguardEmblemFinish = 'brass' | 'khaki' | 'steel' | 'crimson' | 'rafblue';
export type VanguardArtworkMode = 'emblem' | 'monogram' | 'upload';
export type VanguardUploadStyle = 'original' | 'brass' | 'khaki' | 'stencil';
export type VanguardKdeCategory =
  | 'scalable/apps'
  | 'scalable/places'
  | 'scalable/devices'
  | 'scalable/mimetypes'
  | 'preferences/32'
  | 'status/22';

export interface VanguardIconConfig {
  id: string;
  iconName: string; // e.g. "heroic", "org.kde.krita", "folder-projects"
  displayName: string; // e.g. "Heroic Games Launcher"
  category: VanguardKdeCategory;
  shape: VanguardChassisShape;
  camo: VanguardCamoPattern;
  camoOpacity: number; // 0..100
  accent: VanguardAccentKey;
  rivets: boolean;
  broadArrow: boolean;
  sheen: boolean;
  mode: VanguardArtworkMode;
  emblemId: string;
  emblemFinish: VanguardEmblemFinish;
  monogram: string;
  monogramSize: number; // 24..46
  rankBars: boolean;
  uploadDataUrl: string | null;
  uploadTintedUrl: string | null;
  uploadStyle: VanguardUploadStyle;
  artworkScale: number; // 60..135
  artworkOffsetY: number; // -16..16
  subLabel: string; // optional short 0-5 char stencil tag e.g. "MOD", "VPN"
}

export interface VanguardEmblemDef {
  id: string;
  name: string;
  group: 'military' | 'apps' | 'system';
  keywords: string[];
  render: (primary: string, secondary: string) => string;
}

export interface MissingAppPreset {
  iconName: string;
  displayName: string;
  category: VanguardKdeCategory;
  group: string;
  shape?: VanguardChassisShape;
  accent?: VanguardAccentKey;
  emblemId: string;
  emblemFinish?: VanguardEmblemFinish;
  subLabel?: string;
}

export const ACCENT_PALETTE: Record<
  VanguardAccentKey,
  { label: string; hex: string; light: string; dark: string }
> = {
  brass: { label: 'Tactical Brass', hex: '#D4A843', light: '#F6E098', dark: '#87661D' },
  crimson: { label: 'Allied Crimson', hex: '#C83244', light: '#F06A7A', dark: '#741623' },
  rafblue: { label: 'NATO Royal Blue', hex: '#2E80D8', light: '#7AB6F5', dark: '#004990' },
  khaki: { label: 'Khaki Sand', hex: '#D8C99B', light: '#F4EED9', dark: '#8C7D55' },
  emerald: { label: 'Field Olive', hex: '#548C5E', light: '#8DC496', dark: '#27472D' },
};

export const FINISH_PALETTE: Record<
  VanguardEmblemFinish,
  { label: string; gradSuffix: string; previewHex: string }
> = {
  brass: { label: 'Tactical Brass', gradSuffix: 'brass', previewHex: '#D4A843' },
  khaki: { label: 'Khaki Sand', gradSuffix: 'khaki', previewHex: '#D8C99B' },
  steel: { label: 'Gunmetal Steel', gradSuffix: 'steel', previewHex: '#9AA596' },
  crimson: { label: 'Allied Crimson', gradSuffix: 'crimson', previewHex: '#D13B4E' },
  rafblue: { label: 'NATO Blue', gradSuffix: 'rafblue', previewHex: '#2E80D8' },
};

export const CAMO_SCHEMES: Record<
  VanguardCamoPattern,
  { label: string; base: [string, string, string]; patches: [string, string, string, string, string] }
> = {
  mtp: {
    label: 'Classic MTP',
    base: ['#2D3A27', '#1C2418', '#10150E'],
    patches: ['#465539', '#5B4932', '#52432D', '#8B7E5A', '#131910'],
  },
  dpm: {
    label: 'Woodland DPM',
    base: ['#253621', '#182415', '#0D140C'],
    patches: ['#3D5832', '#5A3F25', '#766A43', '#2B3E24', '#0C100B'],
  },
  desert: {
    label: 'Desert Tan',
    base: ['#4C4330', '#332C1F', '#1E1A12'],
    patches: ['#7A6B4D', '#5F4C32', '#9D8C67', '#6E5E42', '#262016'],
  },
  night: {
    label: 'NATO Naval',
    base: ['#13243B', '#0D1726', '#080E18'],
    patches: ['#1D3659', '#162944', '#2A4B78', '#0F1C2F', '#060A12'],
  },
  none: {
    label: 'Solid Olive Drab',
    base: ['#34422C', '#242E1F', '#182014'],
    patches: ['#34422C', '#34422C', '#34422C', '#34422C', '#34422C'],
  },
};

export const KDE_CATEGORY_OPTIONS: Array<{
  value: VanguardKdeCategory;
  label: string;
  short: string;
}> = [
  { value: 'scalable/apps', label: 'Applications (scalable/apps)', short: 'Apps' },
  { value: 'scalable/places', label: 'Folders & Places (scalable/places)', short: 'Places' },
  { value: 'scalable/devices', label: 'Devices & Drives (scalable/devices)', short: 'Devices' },
  { value: 'scalable/mimetypes', label: 'File Types (scalable/mimetypes)', short: 'Files' },
  { value: 'preferences/32', label: 'KDE System Settings (preferences/32)', short: 'Settings' },
  { value: 'status/22', label: 'Tray & Status (status/22)', short: 'Status' },
];

export const VANGUARD_EMBLEMS: VanguardEmblemDef[] = [
  // NATO & Allied Military Insignia
  {
    id: 'nato-star',
    name: 'NATO Compass',
    group: 'military',
    keywords: ['nato', 'otan', 'alliance', 'compass', 'star', 'launcher', 'command', 'hq'],
    render: (p, s) => `
      <g>
        <circle cx="64" cy="64" r="31" fill="#354529" fill-opacity="0.86" stroke="${p}" stroke-width="2.4"/>
        <line x1="64" y1="22" x2="64" y2="34" stroke="${s}" stroke-width="2.2"/>
        <line x1="64" y1="94" x2="64" y2="106" stroke="${s}" stroke-width="2.2"/>
        <line x1="22" y1="64" x2="34" y2="64" stroke="${s}" stroke-width="2.2"/>
        <line x1="94" y1="64" x2="106" y2="64" stroke="${s}" stroke-width="2.2"/>
        <polygon points="64,26 70,58 64,64" fill="${s}"/>
        <polygon points="64,26 58,58 64,64" fill="${p}"/>
        <polygon points="102,64 70,70 64,64" fill="${s}"/>
        <polygon points="102,64 70,58 64,64" fill="${p}"/>
        <polygon points="64,102 58,70 64,64" fill="${s}"/>
        <polygon points="64,102 70,70 64,64" fill="${p}"/>
        <polygon points="26,64 58,58 64,64" fill="${s}"/>
        <polygon points="26,64 58,70 64,64" fill="${p}"/>
        <circle cx="64" cy="64" r="3" fill="#1C2418"/>
      </g>`,
  },
  {
    id: 'sa80-rifle',
    name: 'Bullpup Rifle',
    group: 'military',
    keywords: ['game', 'steam', 'heroic', 'lutris', 'shooter', 'fps', 'weapon', 'rifle', 'arma'],
    render: (p, s) => `
      <g stroke-linejoin="miter" stroke-linecap="square">
        <path d="M 24 66 L 34 55 L 88 55 L 92 59 L 106 59 L 106 64 L 92 64 L 84 71 L 60 71 L 56 84 L 46 84 L 49 71 L 34 71 L 30 78 L 24 78 Z" fill="#182015" stroke="${p}" stroke-width="2.4"/>
        <rect x="46" y="45" width="26" height="8" rx="1" fill="#232D1E" stroke="${s}" stroke-width="2"/>
        <path d="M 65 71 L 71 88 L 62 88 L 57 71 Z" fill="${p}" fill-opacity="0.82" stroke="#10150E" stroke-width="1.2"/>
        <line x1="76" y1="59" x2="90" y2="59" stroke="${s}" stroke-width="2"/>
      </g>`,
  },
  {
    id: 'commando-dagger',
    name: 'Commando Dagger',
    group: 'military',
    keywords: ['dagger', 'knife', 'commando', 'sas', 'bottles', 'proton', 'wine', 'gaming'],
    render: (p, s) => `
      <g>
        <path d="M 64 24 L 71 62 L 64 70 L 57 62 Z" fill="${s}" stroke="#121810" stroke-width="1.4"/>
        <line x1="64" y1="26" x2="64" y2="68" stroke="#182015" stroke-width="1.4"/>
        <rect x="44" y="66" width="40" height="6" rx="1.5" fill="${p}" stroke="#121810" stroke-width="1.3"/>
        <path d="M 59 72 L 69 72 L 67 96 L 61 96 Z" fill="#232D1E" stroke="${p}" stroke-width="2"/>
        <line x1="59" y1="78" x2="69" y2="78" stroke="${p}" stroke-width="1.4"/>
        <line x1="60" y1="84" x2="68" y2="84" stroke="${p}" stroke-width="1.4"/>
        <line x1="60" y1="90" x2="68" y2="90" stroke="${p}" stroke-width="1.4"/>
        <circle cx="64" cy="99" r="3.5" fill="${p}"/>
      </g>`,
  },
  {
    id: 'winged-dagger',
    name: 'Winged Dagger',
    group: 'military',
    keywords: ['sas', 'wing', 'special', 'launcher', 'prism', 'flight', 'pilot'],
    render: (p, s) => `
      <g>
        <path d="M 58 62 C 42 56 30 48 24 38 C 34 42 44 44 56 48 M 57 68 C 43 66 32 60 27 52 C 36 55 46 56 57 58 M 58 74 C 46 74 37 70 33 64" fill="none" stroke="${p}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 70 62 C 86 56 98 48 104 38 C 94 42 84 44 72 48 M 71 68 C 85 66 96 60 101 52 C 92 55 82 56 71 58 M 70 74 C 82 74 91 70 95 64" fill="none" stroke="${p}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M 64 26 L 69 64 L 64 70 L 59 64 Z" fill="${s}" stroke="#121710" stroke-width="1.2"/>
        <rect x="50" y="68" width="28" height="4.5" rx="1" fill="${p}"/>
        <rect x="61" y="72.5" width="6" height="22" rx="1.5" fill="${p}"/>
      </g>`,
  },
  {
    id: 'crossed-rifles',
    name: 'Crossed Rifles',
    group: 'military',
    keywords: ['infantry', 'army', 'retroarch', 'combat', 'strategy', 'war'],
    render: (p, s) => `
      <g stroke-linecap="square">
        <path d="M 32 90 L 94 34 M 40 76 L 54 64 L 60 70 L 46 82 Z" fill="none" stroke="${p}" stroke-width="4.2"/>
        <path d="M 96 90 L 34 34 M 88 76 L 74 64 L 68 70 L 82 82 Z" fill="none" stroke="${s}" stroke-width="4.2"/>
        <circle cx="64" cy="61" r="7" fill="#182015" stroke="${p}" stroke-width="2.4"/>
        <circle cx="64" cy="61" r="2.5" fill="${p}"/>
      </g>`,
  },
  {
    id: 'british-crown',
    name: 'Tudor Crown',
    group: 'military',
    keywords: ['crown', 'king', 'royal', 'admin', 'root', 'sudo', 'authority', 'official'],
    render: (p, s) => `
      <g>
        <path d="M 30 78 L 26 48 L 44 60 L 64 36 L 84 60 L 102 48 L 98 78 Z" fill="#1B2317" stroke="${p}" stroke-width="2.8" stroke-linejoin="miter"/>
        <rect x="30" y="78" width="68" height="10" rx="2" fill="${p}" stroke="#141B12" stroke-width="1.4"/>
        <circle cx="64" cy="32" r="4" fill="${s}"/>
        <circle cx="26" cy="44" r="3.2" fill="${p}"/>
        <circle cx="102" cy="44" r="3.2" fill="${p}"/>
        <circle cx="48" cy="83" r="2.2" fill="#141B12"/>
        <circle cx="64" cy="83" r="2.2" fill="#C83244"/>
        <circle cx="80" cy="83" r="2.2" fill="#141B12"/>
      </g>`,
  },
  {
    id: 'raf-roundel',
    name: 'RAF Roundel',
    group: 'military',
    keywords: ['raf', 'air', 'browser', 'web', 'net', 'firefox', 'chrome', 'brave', 'vivaldi', 'zen'],
    render: (p, s) => `
      <g>
        <circle cx="64" cy="64" r="34" fill="#264978" stroke="${p}" stroke-width="2.6"/>
        <circle cx="64" cy="64" r="22" fill="${s}"/>
        <circle cx="64" cy="64" r="11" fill="#C83244"/>
        <line x1="64" y1="26" x2="64" y2="34" stroke="${p}" stroke-width="2"/>
        <line x1="64" y1="94" x2="64" y2="102" stroke="${p}" stroke-width="2"/>
        <line x1="26" y1="64" x2="34" y2="64" stroke="${p}" stroke-width="2"/>
        <line x1="94" y1="64" x2="102" y2="64" stroke="${p}" stroke-width="2"/>
      </g>`,
  },
  {
    id: 'union-shield',
    name: 'Union Shield',
    group: 'military',
    keywords: ['uk', 'british', 'union', 'flag', 'vpn', 'mullvad', 'guard', 'firewall'],
    render: (p, s) => `
      <g>
        <path d="M 64 26 L 96 36 L 93 68 C 91 84 79 94 64 102 C 49 94 37 84 35 68 L 32 36 Z" fill="#1B2E4B" stroke="${p}" stroke-width="2.6"/>
        <line x1="36" y1="40" x2="90" y2="86" stroke="${s}" stroke-width="5"/>
        <line x1="92" y1="40" x2="38" y2="86" stroke="${s}" stroke-width="5"/>
        <line x1="36" y1="40" x2="90" y2="86" stroke="#C83244" stroke-width="2.2"/>
        <line x1="92" y1="40" x2="38" y2="86" stroke="#C83244" stroke-width="2.2"/>
        <line x1="64" y1="28" x2="64" y2="100" stroke="${s}" stroke-width="9"/>
        <line x1="34" y1="62" x2="94" y2="62" stroke="${s}" stroke-width="9"/>
        <line x1="64" y1="28" x2="64" y2="100" stroke="#C83244" stroke-width="4.5"/>
        <line x1="34" y1="62" x2="94" y2="62" stroke="#C83244" stroke-width="4.5"/>
        <path d="M 64 26 L 96 36 L 93 68 C 91 84 79 94 64 102 C 49 94 37 84 35 68 L 32 36 Z" fill="none" stroke="${p}" stroke-width="2.6"/>
      </g>`,
  },
  {
    id: 'rank-chevrons',
    name: 'Sergeant Chevrons',
    group: 'military',
    keywords: ['rank', 'chevron', 'upgrade', 'update', 'protonup', 'boost', 'level'],
    render: (p, s) => `
      <g fill="none" stroke-linecap="square" stroke-linejoin="miter">
        <path d="M 32 42 L 64 62 L 96 42" stroke="${p}" stroke-width="6.5"/>
        <path d="M 32 59 L 64 79 L 96 59" stroke="${s}" stroke-width="6.5"/>
        <path d="M 32 76 L 64 96 L 96 76" stroke="${p}" stroke-width="6.5"/>
      </g>`,
  },
  {
    id: 'field-compass',
    name: 'Field Compass',
    group: 'military',
    keywords: ['compass', 'map', 'gps', 'nav', 'explore', 'discover', 'atlas', 'earth'],
    render: (p, s) => `
      <g>
        <circle cx="64" cy="64" r="33" fill="#131911" stroke="${p}" stroke-width="2.8"/>
        <circle cx="64" cy="64" r="26" fill="none" stroke="${s}" stroke-width="1" stroke-dasharray="3 4"/>
        <polygon points="64,34 72,64 64,58 56,64" fill="#C83244"/>
        <polygon points="64,94 72,64 64,70 56,64" fill="${s}"/>
        <circle cx="64" cy="64" r="4" fill="${p}"/>
      </g>`,
  },
  {
    id: 'radar-scope',
    name: 'Radar Scope',
    group: 'military',
    keywords: ['monitor', 'btop', 'htop', 'stacer', 'scan', 'radar', 'telemetry', 'stats', 'network'],
    render: (p, s) => `
      <g>
        <circle cx="64" cy="64" r="34" fill="#10170E" stroke="${p}" stroke-width="2.6"/>
        <circle cx="64" cy="64" r="22" fill="none" stroke="${s}" stroke-opacity="0.55" stroke-width="1.3"/>
        <circle cx="64" cy="64" r="11" fill="none" stroke="${s}" stroke-opacity="0.55" stroke-width="1.3"/>
        <line x1="30" y1="64" x2="98" y2="64" stroke="${s}" stroke-opacity="0.4" stroke-width="1.2"/>
        <line x1="64" y1="30" x2="64" y2="98" stroke="${s}" stroke-opacity="0.4" stroke-width="1.2"/>
        <path d="M 64 64 L 88 41 A 33 33 0 0 1 97 64 Z" fill="${p}" fill-opacity="0.34"/>
        <line x1="64" y1="64" x2="88" y2="41" stroke="${p}" stroke-width="2.6"/>
        <circle cx="78" cy="52" r="3.2" fill="#E8CA74"/>
        <circle cx="52" cy="76" r="2.4" fill="#C83244"/>
      </g>`,
  },
  {
    id: 'bowman-radio',
    name: 'Bowman Comms',
    group: 'military',
    keywords: ['radio', 'comms', 'discord', 'vesktop', 'teamspeak', 'mumble', 'voice', 'podcast'],
    render: (p, s) => `
      <g>
        <line x1="48" y1="24" x2="48" y2="44" stroke="${s}" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="48" cy="23" r="3" fill="${p}"/>
        <rect x="40" y="42" width="48" height="54" rx="4" fill="#171E14" stroke="${p}" stroke-width="2.6"/>
        <rect x="47" y="49" width="34" height="16" rx="2" fill="#23321F" stroke="${s}" stroke-width="1.5"/>
        <line x1="51" y1="57" x2="77" y2="57" stroke="${p}" stroke-width="2"/>
        <line x1="48" y1="74" x2="80" y2="74" stroke="${s}" stroke-width="2.2"/>
        <line x1="48" y1="81" x2="80" y2="81" stroke="${s}" stroke-width="2.2"/>
        <line x1="48" y1="88" x2="80" y2="88" stroke="${s}" stroke-width="2.2"/>
      </g>`,
  },
  {
    id: 'ammo-crate',
    name: 'Ordnance Crate',
    group: 'military',
    keywords: ['archive', 'zip', 'tar', 'flatseal', 'package', 'store', 'backup', 'crate', 'box'],
    render: (p, s) => `
      <g>
        <rect x="26" y="40" width="76" height="52" rx="2" fill="#182015" stroke="${p}" stroke-width="2.6"/>
        <rect x="23" y="34" width="82" height="10" rx="1.5" fill="#232D1E" stroke="${p}" stroke-width="2.2"/>
        <rect x="38" y="34" width="8" height="16" fill="${p}"/>
        <rect x="82" y="34" width="8" height="16" fill="${p}"/>
        <line x1="36" y1="62" x2="92" y2="62" stroke="${s}" stroke-width="2" stroke-opacity="0.7"/>
        <line x1="46" y1="72" x2="82" y2="72" stroke="${s}" stroke-width="2" stroke-opacity="0.7"/>
        <path d="M 64 52 L 64 84 M 56 62 L 64 52 L 72 62" fill="none" stroke="${p}" stroke-width="2.4"/>
      </g>`,
  },
  {
    id: 'tank-challenger',
    name: 'Challenger Armour',
    group: 'military',
    keywords: ['tank', 'armour', 'armor', 'vm', 'qemu', 'virtualbox', 'docker', 'container', 'heavy'],
    render: (p, s) => `
      <g>
        <path d="M 46 54 L 54 44 L 76 44 L 82 54 Z" fill="#232D1E" stroke="${p}" stroke-width="2.4"/>
        <line x1="78" y1="49" x2="104" y2="45" stroke="${s}" stroke-width="4" stroke-linecap="square"/>
        <path d="M 26 68 L 36 56 L 92 56 L 102 68 Z" fill="#182015" stroke="${p}" stroke-width="2.4"/>
        <rect x="28" y="68" width="72" height="18" rx="9" fill="#131911" stroke="${s}" stroke-width="2.6"/>
        <circle cx="40" cy="77" r="4" fill="${p}"/>
        <circle cx="56" cy="77" r="4" fill="${p}"/>
        <circle cx="72" cy="77" r="4" fill="${p}"/>
        <circle cx="88" cy="77" r="4" fill="${p}"/>
      </g>`,
  },
  {
    id: 'typhoon-jet',
    name: 'Typhoon Fighter',
    group: 'military',
    keywords: ['jet', 'plane', 'fast', 'speed', 'transfer', 'filezilla', 'ftp', 'sync', 'telegram'],
    render: (p, s) => `
      <g>
        <path d="M 64 24 L 70 46 L 98 76 L 98 84 L 70 76 L 68 92 L 78 98 L 78 102 L 64 98 L 50 102 L 50 98 L 60 92 L 58 76 L 30 84 L 30 76 L 58 46 Z" fill="#182015" stroke="${p}" stroke-width="2.5" stroke-linejoin="miter"/>
        <line x1="64" y1="30" x2="64" y2="94" stroke="${s}" stroke-width="2"/>
      </g>`,
  },
  {
    id: 'royal-navy-anchor',
    name: 'Royal Navy Anchor',
    group: 'military',
    keywords: ['navy', 'anchor', 'docker', 'port', 'harbor', 'qbittorrent', 'torrent', 'transmission'],
    render: (p, s) => `
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="64" cy="34" r="7" stroke="${p}" stroke-width="3"/>
        <line x1="64" y1="41" x2="64" y2="94" stroke="${p}" stroke-width="3.6"/>
        <line x1="48" y1="50" x2="80" y2="50" stroke="${s}" stroke-width="3.4"/>
        <path d="M 34 72 C 36 88 49 96 64 96 C 79 96 92 88 94 72" stroke="${p}" stroke-width="3.8"/>
        <path d="M 29 76 L 34 68 L 41 74 M 99 76 L 94 68 L 87 74" stroke="${s}" stroke-width="3"/>
      </g>`,
  },

  // Everyday App & Creative Emblems
  {
    id: 'terminal-ops',
    name: 'Tactical Terminal',
    group: 'apps',
    keywords: ['terminal', 'shell', 'bash', 'zsh', 'alacritty', 'kitty', 'wezterm', 'konsole', 'cli'],
    render: (p, s) => `
      <g>
        <rect x="26" y="34" width="76" height="60" rx="3" fill="#10150E" stroke="${p}" stroke-width="2.6"/>
        <line x1="26" y1="46" x2="102" y2="46" stroke="${p}" stroke-width="1.8"/>
        <path d="M 38 58 L 52 68 L 38 78" fill="none" stroke="${p}" stroke-width="3.8" stroke-linecap="square"/>
        <line x1="58" y1="78" x2="84" y2="78" stroke="${s}" stroke-width="3.8" stroke-linecap="square"/>
      </g>`,
  },
  {
    id: 'code-brackets',
    name: 'Code Brackets',
    group: 'apps',
    keywords: ['code', 'ide', 'dev', 'vscode', 'zed', 'cursor', 'neovim', 'jetbrains', 'git', 'github', 'postman'],
    render: (p, s) => `
      <g fill="none" stroke-linecap="square" stroke-linejoin="miter">
        <path d="M 48 42 L 28 64 L 48 86" stroke="${p}" stroke-width="4.5"/>
        <path d="M 80 42 L 100 64 L 80 86" stroke="${p}" stroke-width="4.5"/>
        <line x1="70" y1="36" x2="58" y2="92" stroke="${s}" stroke-width="3.8"/>
      </g>`,
  },
  {
    id: 'gamepad-ops',
    name: 'Field Controller',
    group: 'apps',
    keywords: ['controller', 'gamepad', 'play', 'emulator', 'dolphin-emu', 'pcsx2', 'rpcs3', 'ryujinx', 'citra'],
    render: (p, s) => `
      <g>
        <path d="M 36 48 L 92 48 C 100 48 104 58 102 74 C 100 84 92 86 86 78 L 78 70 L 50 70 L 42 78 C 36 86 28 84 26 74 C 24 58 28 48 36 48 Z" fill="#182015" stroke="${p}" stroke-width="2.6"/>
        <path d="M 44 55 L 44 67 M 38 61 L 50 61" stroke="${s}" stroke-width="3"/>
        <circle cx="80" cy="57" r="3" fill="${p}"/>
        <circle cx="88" cy="63" r="3" fill="#C83244"/>
      </g>`,
  },
  {
    id: 'music-audio',
    name: 'Audio / Music',
    group: 'apps',
    keywords: ['music', 'audio', 'audacity', 'cider', 'spotify', 'tidal', 'ardour', 'fl', 'sound', 'rhythmbox'],
    render: (p, s) => `
      <g>
        <path d="M 52 82 L 52 38 L 88 32 L 88 74" fill="none" stroke="${p}" stroke-width="3.6" stroke-linejoin="miter"/>
        <line x1="52" y1="48" x2="88" y2="42" stroke="${s}" stroke-width="2.6"/>
        <ellipse cx="44" cy="84" rx="10" ry="7.5" fill="${p}"/>
        <ellipse cx="80" cy="76" rx="10" ry="7.5" fill="${s}"/>
      </g>`,
  },
  {
    id: 'video-cinema',
    name: 'Video / Film',
    group: 'apps',
    keywords: ['video', 'kdenlive', 'davinci', 'jellyfin', 'plex', 'mpv', 'vlc', 'obs', 'handbrake', 'stremio'],
    render: (p, s) => `
      <g>
        <rect x="26" y="38" width="76" height="52" rx="3" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <polygon points="55,50 55,78 80,64" fill="${p}"/>
        <line x1="34" y1="38" x2="34" y2="90" stroke="${s}" stroke-width="2" stroke-dasharray="5 4"/>
        <line x1="94" y1="38" x2="94" y2="90" stroke="${s}" stroke-width="2" stroke-dasharray="5 4"/>
      </g>`,
  },
  {
    id: 'camera-recon',
    name: 'Recon Lens',
    group: 'apps',
    keywords: ['photo', 'camera', 'darktable', 'rawtherapee', 'digikam', 'screenshot', 'flameshot', 'spectacle'],
    render: (p, s) => `
      <g>
        <path d="M 26 48 L 42 48 L 48 38 L 80 38 L 86 48 L 102 48 L 102 88 L 26 88 Z" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <circle cx="64" cy="67" r="15" fill="#10150E" stroke="${s}" stroke-width="2.8"/>
        <circle cx="64" cy="67" r="7" fill="${p}"/>
        <rect x="88" y="54" width="6" height="4" fill="#C83244"/>
      </g>`,
  },
  {
    id: 'brush-design',
    name: 'Vector & Paint',
    group: 'apps',
    keywords: ['inkscape', 'krita', 'gimp', 'figma', 'paint', 'draw', 'design', 'art', 'color'],
    render: (p, s) => `
      <g>
        <path d="M 88 30 L 98 40 L 58 80 L 48 70 Z" fill="#1B2317" stroke="${p}" stroke-width="2.6"/>
        <path d="M 48 70 C 38 72 34 80 32 94 C 46 92 54 88 58 80 Z" fill="${s}" stroke="#121710" stroke-width="1.5"/>
        <line x1="76" y1="42" x2="86" y2="52" stroke="${p}" stroke-width="2.4"/>
      </g>`,
  },
  {
    id: 'cube-3d',
    name: '3D / CAD Engine',
    group: 'apps',
    keywords: ['3d', 'blender', 'freecad', 'kicad', 'godot', 'unity', 'unreal', 'cad', 'slicer', 'prusa', 'orca'],
    render: (p, s) => `
      <g stroke-linejoin="miter">
        <polygon points="64,28 96,46 96,82 64,100 32,82 32,46" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <polyline points="32,46 64,64 96,46" fill="none" stroke="${s}" stroke-width="2.6"/>
        <line x1="64" y1="64" x2="64" y2="100" stroke="${s}" stroke-width="2.6"/>
      </g>`,
  },
  {
    id: 'chat-signal',
    name: 'Encrypted Comms',
    group: 'apps',
    keywords: ['chat', 'signal', 'whatsapp', 'slack', 'element', 'matrix', 'zoom', 'teams', 'skype', 'message'],
    render: (p, s) => `
      <g>
        <path d="M 28 38 L 100 38 L 100 78 L 62 78 L 44 94 L 44 78 L 28 78 Z" fill="#161D13" stroke="${p}" stroke-width="2.6" stroke-linejoin="miter"/>
        <line x1="42" y1="53" x2="86" y2="53" stroke="${s}" stroke-width="3"/>
        <line x1="42" y1="64" x2="72" y2="64" stroke="${p}" stroke-width="3"/>
      </g>`,
  },
  {
    id: 'mail-dispatch',
    name: 'MOD Dispatch',
    group: 'apps',
    keywords: ['mail', 'email', 'thunderbird', 'protonmail', 'geary', 'evolution', 'betterbird', 'inbox'],
    render: (p, s) => `
      <g>
        <rect x="26" y="40" width="76" height="50" rx="2" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <polyline points="26,42 64,70 102,42" fill="none" stroke="${s}" stroke-width="2.8"/>
        <line x1="26" y1="88" x2="50" y2="64" stroke="${p}" stroke-opacity="0.7" stroke-width="2"/>
        <line x1="102" y1="88" x2="78" y2="64" stroke="${p}" stroke-opacity="0.7" stroke-width="2"/>
      </g>`,
  },
  {
    id: 'dossier-doc',
    name: 'MOD Dossier',
    group: 'apps',
    keywords: ['doc', 'pdf', 'note', 'obsidian', 'logseq', 'notion', 'calibre', 'zotero', 'anki', 'book', 'writer'],
    render: (p, s) => `
      <g>
        <path d="M 38 28 L 76 28 L 92 44 L 92 98 L 38 98 Z" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <polyline points="76,28 76,44 92,44" fill="none" stroke="${p}" stroke-width="2.4"/>
        <line x1="48" y1="54" x2="80" y2="54" stroke="${s}" stroke-width="2.6"/>
        <line x1="48" y1="66" x2="80" y2="66" stroke="${s}" stroke-width="2.6"/>
        <line x1="48" y1="78" x2="68" y2="78" stroke="${p}" stroke-width="2.6"/>
      </g>`,
  },
  {
    id: 'folder-intel',
    name: 'Intel Folder',
    group: 'apps',
    keywords: ['folder', 'files', 'dir', 'project', 'manager', 'nemo', 'thunar', 'nautilus'],
    render: (p, s) => `
      <g>
        <path d="M 24 44 L 32 34 L 56 34 L 64 44 L 104 44 L 104 90 L 24 90 Z" fill="#182015" stroke="${p}" stroke-width="2.6"/>
        <line x1="26" y1="54" x2="102" y2="54" stroke="${s}" stroke-width="2.2"/>
        <rect x="46" y="64" width="36" height="12" rx="1.5" fill="none" stroke="${p}" stroke-width="2"/>
      </g>`,
  },
  {
    id: 'database-vault',
    name: 'Data Vault',
    group: 'apps',
    keywords: ['db', 'database', 'dbeaver', 'postgres', 'sql', 'sqlite', 'redis', 'mongo', 'server'],
    render: (p, s) => `
      <g>
        <ellipse cx="64" cy="38" rx="28" ry="10" fill="#1D2619" stroke="${p}" stroke-width="2.5"/>
        <path d="M 36 38 L 36 86 C 36 92 49 96 64 96 C 79 96 92 92 92 86 L 92 38" fill="#141B12" stroke="${p}" stroke-width="2.5"/>
        <path d="M 36 54 C 36 60 49 64 64 64 C 79 64 92 60 92 54" fill="none" stroke="${s}" stroke-width="2.2"/>
        <path d="M 36 70 C 36 76 49 80 64 80 C 79 80 92 76 92 70" fill="none" stroke="${s}" stroke-width="2.2"/>
      </g>`,
  },
  {
    id: 'cloud-uplink',
    name: 'Cloud Uplink',
    group: 'apps',
    keywords: ['cloud', 'nextcloud', 'dropbox', 'drive', 'onedrive', 'mega', 'syncthing', 'rclone'],
    render: (p, s) => `
      <g>
        <path d="M 38 82 L 90 82 C 98 82 104 75 104 67 C 104 59 98 53 90 53 C 88 41 78 34 66 34 C 54 34 45 42 43 53 C 33 54 26 60 26 68 C 26 76 31 82 38 82 Z" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <path d="M 64 74 L 64 52 M 55 61 L 64 52 L 73 61" fill="none" stroke="${s}" stroke-width="3" stroke-linecap="square"/>
      </g>`,
  },

  // System, Security & Hardware
  {
    id: 'vault-lock',
    name: 'Cipher Padlock',
    group: 'system',
    keywords: ['password', '1password', 'keepass', 'bitwarden', 'vault', 'lock', 'gpg', 'kleopatra', 'auth'],
    render: (p, s) => `
      <g>
        <path d="M 46 56 L 46 44 C 46 34 54 28 64 28 C 74 28 82 34 82 44 L 82 56" fill="none" stroke="${s}" stroke-width="3.6"/>
        <rect x="36" y="56" width="56" height="40" rx="2" fill="#151C13" stroke="${p}" stroke-width="2.8"/>
        <circle cx="64" cy="73" r="5" fill="${p}"/>
        <line x1="64" y1="78" x2="64" y2="88" stroke="${p}" stroke-width="3.2"/>
      </g>`,
  },
  {
    id: 'cipher-key',
    name: 'Master Key',
    group: 'system',
    keywords: ['key', 'ssh', 'wallet', 'token', 'yubikey', 'authenticator', 'crypto'],
    render: (p, s) => `
      <g>
        <circle cx="46" cy="64" r="15" fill="#161D13" stroke="${p}" stroke-width="3.2"/>
        <circle cx="46" cy="64" r="5" fill="${s}"/>
        <path d="M 61 64 L 98 64 M 84 64 L 84 76 M 94 64 L 94 74" fill="none" stroke="${p}" stroke-width="3.6" stroke-linecap="square"/>
      </g>`,
  },
  {
    id: 'shield-ops',
    name: 'MOD Security',
    group: 'system',
    keywords: ['security', 'antivirus', 'clam', 'firewall', 'wireguard', 'nord', 'protonvpn', 'privacy', 'tor'],
    render: (p, s) => `
      <g>
        <path d="M 64 26 L 96 37 L 92 70 C 89 85 78 95 64 102 C 50 95 39 85 36 70 L 32 37 Z" fill="#182015" stroke="${p}" stroke-width="2.8"/>
        <path d="M 50 64 L 60 74 L 80 50" fill="none" stroke="${s}" stroke-width="4" stroke-linecap="square"/>
      </g>`,
  },
  {
    id: 'gear-ordnance',
    name: 'Ordnance Gear',
    group: 'system',
    keywords: ['settings', 'config', 'preferences', 'tweak', 'tool', 'utility', 'system', 'remmina', 'driver'],
    render: (p, s) => `
      <g>
        <circle cx="64" cy="64" r="25" fill="#161D13" stroke="${s}" stroke-width="4" stroke-dasharray="10 6"/>
        <circle cx="64" cy="64" r="15" fill="#232D1E" stroke="${p}" stroke-width="2.8"/>
        <circle cx="64" cy="64" r="5.5" fill="${p}"/>
      </g>`,
  },
  {
    id: 'globe-theatre',
    name: 'Global Ops',
    group: 'system',
    keywords: ['globe', 'internet', 'world', 'translate', 'locale', 'proxy', 'remote', 'anydesk', 'rustdesk'],
    render: (p, s) => `
      <g fill="none">
        <circle cx="64" cy="64" r="32" fill="#141B12" stroke="${p}" stroke-width="2.8"/>
        <ellipse cx="64" cy="64" rx="15" ry="32" stroke="${s}" stroke-width="2"/>
        <line x1="32" y1="64" x2="96" y2="64" stroke="${s}" stroke-width="2"/>
        <path d="M 38 48 Q 64 54 90 48" stroke="${p}" stroke-width="1.8"/>
        <path d="M 38 80 Q 64 74 90 80" stroke="${p}" stroke-width="1.8"/>
      </g>`,
  },
  {
    id: 'drive-hardware',
    name: 'Field Storage',
    group: 'system',
    keywords: ['drive', 'disk', 'ssd', 'usb', 'partition', 'balena', 'etcher', 'ventoy', 'iso', 'burn'],
    render: (p, s) => `
      <g>
        <rect x="28" y="34" width="72" height="60" rx="3" fill="#161D13" stroke="${p}" stroke-width="2.6"/>
        <circle cx="64" cy="57" r="14" fill="#10150E" stroke="${s}" stroke-width="2.4"/>
        <circle cx="64" cy="57" r="4" fill="${p}"/>
        <line x1="38" y1="82" x2="74" y2="82" stroke="${p}" stroke-width="3"/>
        <circle cx="88" cy="82" r="3.5" fill="#548C5E"/>
      </g>`,
  },
  {
    id: 'power-bolt',
    name: 'High Voltage',
    group: 'system',
    keywords: ['power', 'battery', 'energy', 'overclock', 'corectrl', 'lact', 'fan', 'gpu', 'cpu', 'fast'],
    render: (p, s) => `
      <g>
        <polygon points="70,26 38,68 62,68 56,102 90,58 66,58" fill="#232011" stroke="${p}" stroke-width="2.8" stroke-linejoin="miter"/>
        <polygon points="67,34 45,64 63,64 60,92 83,61 65,61" fill="${s}" fill-opacity="0.24"/>
      </g>`,
  },
];

export const MISSING_APP_PRESETS: MissingAppPreset[] = [
  { iconName: 'com.heroicgameslauncher.hgl', displayName: 'Heroic Games', category: 'scalable/apps', group: 'Gaming', emblemId: 'sa80-rifle', accent: 'brass', subLabel: 'HGL' },
  { iconName: 'com.usebottles.bottles', displayName: 'Bottles', category: 'scalable/apps', group: 'Gaming', emblemId: 'commando-dagger', accent: 'brass', subLabel: 'WINE' },
  { iconName: 'org.prismlauncher.PrismLauncher', displayName: 'Prism Launcher', category: 'scalable/apps', group: 'Gaming', emblemId: 'cube-3d', accent: 'emerald', subLabel: 'MC' },
  { iconName: 'net.davidotek.pupgui2', displayName: 'ProtonUp-Qt', category: 'scalable/apps', group: 'Gaming', emblemId: 'rank-chevrons', accent: 'crimson', subLabel: 'PRO' },
  { iconName: 'org.libretro.RetroArch', displayName: 'RetroArch', category: 'scalable/apps', group: 'Gaming', emblemId: 'gamepad-ops', accent: 'brass', subLabel: 'RETRO' },
  { iconName: 'signal-desktop', displayName: 'Signal', category: 'scalable/apps', group: 'Comms', emblemId: 'chat-signal', accent: 'rafblue', subLabel: 'SIG' },
  { iconName: 'dev.vencord.Vesktop', displayName: 'Vesktop', category: 'scalable/apps', group: 'Comms', emblemId: 'bowman-radio', accent: 'rafblue', subLabel: 'VSK' },
  { iconName: 'slack', displayName: 'Slack', category: 'scalable/apps', group: 'Comms', emblemId: 'chat-signal', accent: 'brass', subLabel: 'SLK' },
  { iconName: 'Zoom', displayName: 'Zoom', category: 'scalable/apps', group: 'Comms', emblemId: 'camera-recon', accent: 'rafblue', subLabel: 'ZOOM' },
  { iconName: 'mullvad-vpn', displayName: 'Mullvad VPN', category: 'scalable/apps', group: 'Security', shape: 'shield', emblemId: 'union-shield', accent: 'brass', subLabel: 'VPN' },
  { iconName: '1password', displayName: '1Password', category: 'scalable/apps', group: 'Security', shape: 'shield', emblemId: 'vault-lock', accent: 'rafblue', subLabel: '1PW' },
  { iconName: 'org.keepassxc.KeePassXC', displayName: 'KeePassXC', category: 'scalable/apps', group: 'Security', shape: 'shield', emblemId: 'cipher-key', accent: 'emerald', subLabel: 'KPX' },
  { iconName: 'com.github.tchx84.Flatseal', displayName: 'Flatseal', category: 'scalable/apps', group: 'System', emblemId: 'ammo-crate', accent: 'brass', subLabel: 'SEAL' },
  { iconName: 'org.kde.kdenlive', displayName: 'Kdenlive', category: 'scalable/apps', group: 'Creative', emblemId: 'video-cinema', accent: 'crimson', subLabel: 'EDIT' },
  { iconName: 'org.inkscape.Inkscape', displayName: 'Inkscape', category: 'scalable/apps', group: 'Creative', emblemId: 'brush-design', accent: 'khaki', subLabel: 'SVG' },
  { iconName: 'audacity', displayName: 'Audacity', category: 'scalable/apps', group: 'Creative', emblemId: 'music-audio', accent: 'brass', subLabel: 'AUD' },
  { iconName: 'com.github.iwalton3.jellyfin-media-player', displayName: 'Jellyfin', category: 'scalable/apps', group: 'Media', emblemId: 'video-cinema', accent: 'rafblue', subLabel: 'JLY' },
  { iconName: 'sh.cider.Cider', displayName: 'Cider Music', category: 'scalable/apps', group: 'Media', emblemId: 'music-audio', accent: 'crimson', subLabel: 'MUS' },
  { iconName: 'org.qbittorrent.qBittorrent', displayName: 'qBittorrent', category: 'scalable/apps', group: 'Network', emblemId: 'royal-navy-anchor', accent: 'rafblue', subLabel: 'QBT' },
  { iconName: 'filezilla', displayName: 'FileZilla', category: 'scalable/apps', group: 'Network', emblemId: 'typhoon-jet', accent: 'crimson', subLabel: 'FTP' },
  { iconName: 'org.remmina.Remmina', displayName: 'Remmina RDP', category: 'scalable/apps', group: 'Network', emblemId: 'globe-theatre', accent: 'emerald', subLabel: 'RDP' },
  { iconName: 'com.getpostman.Postman', displayName: 'Postman', category: 'scalable/apps', group: 'Dev', emblemId: 'code-brackets', accent: 'brass', subLabel: 'API' },
  { iconName: 'io.dbeaver.DBeaverCommunity', displayName: 'DBeaver', category: 'scalable/apps', group: 'Dev', emblemId: 'database-vault', accent: 'khaki', subLabel: 'SQL' },
  { iconName: 'org.godotengine.Godot', displayName: 'Godot Engine', category: 'scalable/apps', group: 'Dev', emblemId: 'cube-3d', accent: 'rafblue', subLabel: 'GDT' },
  { iconName: 'org.freecad.FreeCAD', displayName: 'FreeCAD', category: 'scalable/apps', group: 'Dev', emblemId: 'cube-3d', accent: 'crimson', subLabel: 'CAD' },
  { iconName: 'btop', displayName: 'btop++ Monitor', category: 'scalable/apps', group: 'System', emblemId: 'radar-scope', accent: 'emerald', subLabel: 'TOP' },
  { iconName: 'io.github.ilya_zlobintsev.LACT', displayName: 'LACT GPU', category: 'scalable/apps', group: 'System', emblemId: 'power-bolt', accent: 'crimson', subLabel: 'GPU' },
  { iconName: 'balena-etcher', displayName: 'Balena Etcher', category: 'scalable/apps', group: 'System', emblemId: 'drive-hardware', accent: 'brass', subLabel: 'ISO' },
  { iconName: 'calibre-gui', displayName: 'Calibre', category: 'scalable/apps', group: 'Office', emblemId: 'dossier-doc', accent: 'khaki', subLabel: 'LIB' },
  { iconName: 'folder-projects', displayName: 'Projects Folder', category: 'scalable/places', group: 'Places', shape: 'folder', emblemId: 'code-brackets', accent: 'brass' },
  { iconName: 'preferences-system-vpn', displayName: 'VPN Settings', category: 'preferences/32', group: 'Settings', shape: 'plate', emblemId: 'shield-ops', accent: 'rafblue' },
  { iconName: 'nextcloud', displayName: 'Nextcloud', category: 'scalable/apps', group: 'Network', emblemId: 'cloud-uplink', accent: 'rafblue', subLabel: 'CLD' },
];

export function sanitizeIconFilename(raw: string): string {
  return raw
    .trim()
    .replace(/\.(svg|png|xpm|ico)$/i, '')
    .replace(/[^A-Za-z0-9._+-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '') || 'custom-vanguard-icon';
}

export function deriveMonogram(displayName: string, iconName: string): string {
  const clean = (displayName || '').replace(/\([^)]*\)/g, '').trim();
  const base = clean || iconName.split('.').pop()?.replace(/[-_]+/g, ' ') || 'BV';
  const words = base.split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (words.length === 0) return 'BV';
  if (words.length === 1) {
    const w = words[0];
    const upperInside = w.slice(1).match(/[A-Z]/);
    if (upperInside) return (w[0].toUpperCase() + upperInside[0]).slice(0, 2);
    return w.slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function createDefaultIconConfig(partial?: Partial<VanguardIconConfig>): VanguardIconConfig {
  const iconName = partial?.iconName ?? 'com.heroicgameslauncher.hgl';
  const displayName = partial?.displayName ?? 'Heroic Games';
  return {
    id: partial?.id ?? `bv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    iconName,
    displayName,
    category: partial?.category ?? 'scalable/apps',
    shape: partial?.shape ?? 'plate',
    camo: partial?.camo ?? 'mtp',
    camoOpacity: partial?.camoOpacity ?? 90,
    accent: partial?.accent ?? 'brass',
    rivets: partial?.rivets ?? true,
    broadArrow: partial?.broadArrow ?? true,
    sheen: partial?.sheen ?? true,
    mode: partial?.mode ?? 'emblem',
    emblemId: partial?.emblemId ?? 'sa80-rifle',
    emblemFinish: partial?.emblemFinish ?? 'brass',
    monogram: partial?.monogram ?? deriveMonogram(displayName, iconName),
    monogramSize: partial?.monogramSize ?? 34,
    rankBars: partial?.rankBars ?? true,
    uploadDataUrl: partial?.uploadDataUrl ?? null,
    uploadTintedUrl: partial?.uploadTintedUrl ?? null,
    uploadStyle: partial?.uploadStyle ?? 'brass',
    artworkScale: partial?.artworkScale ?? 100,
    artworkOffsetY: partial?.artworkOffsetY ?? 0,
    subLabel: partial?.subLabel ?? '',
  };
}

export function smartClassifyMissingIcon(rawLine: string): VanguardIconConfig {
  const cleaned = rawLine.trim().replace(/^[-*•\d.)\s]+/, '').trim();
  // Support "icon-name | Display Name" or "icon-name (Display Name)" or plain "icon-name"
  let iconName = cleaned;
  let displayName = '';

  const pipeMatch = cleaned.match(/^([^|]+)\|(.+)$/);
  const parenMatch = cleaned.match(/^([^\s(]+)\s*\(([^)]+)\)/);
  if (pipeMatch) {
    iconName = sanitizeIconFilename(pipeMatch[1]);
    displayName = pipeMatch[2].trim();
  } else if (parenMatch) {
    iconName = sanitizeIconFilename(parenMatch[1]);
    displayName = parenMatch[2].trim();
  } else {
    iconName = sanitizeIconFilename(cleaned.split(/\s+/)[0] || cleaned);
    const tail = iconName.split('.').pop() || iconName;
    displayName = tail
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  const blob = `${iconName} ${displayName}`.toLowerCase();

  let category: VanguardKdeCategory = 'scalable/apps';
  let shape: VanguardChassisShape = 'plate';
  if (blob.startsWith('folder-') || blob.includes('user-home') || blob.includes('user-trash')) {
    category = 'scalable/places';
    shape = 'folder';
  } else if (blob.startsWith('preferences-') || blob.startsWith('kcm_') || blob.includes('settings')) {
    category = 'preferences/32';
  } else if (blob.startsWith('application-') || blob.startsWith('text-') || blob.startsWith('inode-')) {
    category = 'scalable/mimetypes';
  } else if (blob.startsWith('drive-') || blob.startsWith('audio-card') || blob.startsWith('input-')) {
    category = 'scalable/devices';
  } else if (blob.includes('tray') || blob.includes('indicator') || blob.startsWith('network-wireless')) {
    category = 'status/22';
  }

  // Match emblem by keyword
  let matchedEmblem: VanguardEmblemDef | null = null;
  for (const emb of VANGUARD_EMBLEMS) {
    if (emb.keywords.some((kw) => blob.includes(kw))) {
      matchedEmblem = emb;
      break;
    }
  }

  let accent: VanguardAccentKey = 'brass';
  if (/(vpn|security|lock|password|shield|guard|firewall|1password)/.test(blob)) {
    shape = category === 'scalable/places' ? 'folder' : 'shield';
    accent = 'rafblue';
  } else if (/(video|music|kdenlive|obs|audio|youtube|vlc|cider|red)/.test(blob)) {
    accent = 'crimson';
  } else if (/(browser|firefox|chrome|brave|cloud|mail|signal|discord|net|web|telegram)/.test(blob)) {
    accent = 'rafblue';
  } else if (/(monitor|btop|terminal|keepass|green|emerald|minecraft|prism)/.test(blob)) {
    accent = 'emerald';
  }

  return createDefaultIconConfig({
    iconName,
    displayName,
    category,
    shape,
    accent,
    mode: matchedEmblem ? 'emblem' : 'monogram',
    emblemId: matchedEmblem ? matchedEmblem.id : 'sa80-rifle',
    monogram: deriveMonogram(displayName, iconName),
    subLabel: matchedEmblem ? deriveMonogram(displayName, iconName) : '',
  });
}

function renderCamoPatches(camo: VanguardCamoPattern, opacityPct: number, isFolder: boolean): string {
  if (camo === 'none' || opacityPct <= 0) return '';
  const scale = Math.max(0, Math.min(1, opacityPct / 100));
  const [c1, c2, c3, c4, c5] = CAMO_SCHEMES[camo].patches;
  const o1 = (0.46 * scale).toFixed(2);
  const o2 = (0.42 * scale).toFixed(2);
  const o3 = (0.32 * scale).toFixed(2);
  const o4 = (0.36 * scale).toFixed(2);

  if (isFolder) {
    return `
  <path d="M 18 54 C 30 46 48 50 52 62 C 55 72 38 78 24 72 C 16 68 14 58 18 54 Z" fill="${c1}" fill-opacity="${o1}"/>
  <path d="M 66 48 C 82 44 104 52 108 66 C 110 76 90 80 76 72 C 62 66 58 52 66 48 Z" fill="${c2}" fill-opacity="${o2}"/>
  <path d="M 24 84 C 40 76 62 82 64 96 C 65 104 44 108 28 104 C 18 100 16 90 24 84 Z" fill="${c3}" fill-opacity="${o2}"/>
  <path d="M 76 82 C 92 78 108 86 108 98 C 106 106 88 108 76 102 C 68 98 68 86 76 82 Z" fill="${c1}" fill-opacity="${o1}"/>
  <path d="M 46 66 C 58 60 76 64 78 76 C 80 86 62 90 50 84 C 42 80 40 70 46 66 Z" fill="${c4}" fill-opacity="${o3}"/>`;
  }

  return `
  <path d="M 18 28 C 28 18 46 20 52 30 C 56 38 42 48 30 46 C 20 44 14 36 18 28 Z" fill="${c1}" fill-opacity="${o1}"/>
  <path d="M 70 18 C 86 16 106 24 108 38 C 108 48 92 50 80 42 C 68 35 62 20 70 18 Z" fill="${c2}" fill-opacity="${o2}"/>
  <path d="M 22 72 C 36 62 56 68 58 82 C 60 94 42 106 28 102 C 18 98 14 80 22 72 Z" fill="${c3}" fill-opacity="${o2}"/>
  <path d="M 74 74 C 88 66 108 72 110 88 C 110 100 94 108 78 104 C 66 100 66 80 74 74 Z" fill="${c1}" fill-opacity="${o1}"/>
  <path d="M 48 48 C 62 42 78 46 82 58 C 84 68 68 74 54 68 C 44 64 42 52 48 48 Z" fill="${c4}" fill-opacity="${o3}"/>
  <path d="M 26 52 C 34 48 42 54 38 62 C 34 68 22 64 26 52 Z" fill="${c5}" fill-opacity="${o4}"/>
  <path d="M 88 52 C 98 48 108 56 104 66 C 100 72 84 64 88 52 Z" fill="${c5}" fill-opacity="${o4}"/>`;
}

function renderBroadArrow(cx: number, cy: number, scale = 0.72, color = '#D4A843'): string {
  const h = 10 * scale;
  const w = 6.5 * scale;
  return `<path d="M ${cx} ${(cy - h * 0.55).toFixed(1)} L ${cx} ${(cy + h * 0.55).toFixed(1)} M ${(cx - w).toFixed(1)} ${(cy + h * 0.12).toFixed(1)} L ${cx} ${(cy - h * 0.55).toFixed(1)} L ${(cx + w).toFixed(1)} ${(cy + h * 0.12).toFixed(1)}" fill="none" stroke="${color}" stroke-width="${(1.55 * scale).toFixed(2)}" stroke-opacity="0.78" stroke-linecap="square" stroke-linejoin="miter"/>`;
}

export function buildVanguardSvg(config: VanguardIconConfig, uidOverride?: string): string {
  const uid = uidOverride || `bv${sanitizeIconFilename(config.iconName).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'icon'}`;
  const camoScheme = CAMO_SCHEMES[config.camo];
  const accent = ACCENT_PALETTE[config.accent];
  const finish = FINISH_PALETTE[config.emblemFinish];

  const primaryUrl = `url(#${uid}-${finish.gradSuffix})`;
  const secondaryUrl =
    config.emblemFinish === 'khaki' ? `url(#${uid}-brass)` : `url(#${uid}-khaki)`;

  const clipPathId = `${uid}-clip`;
  let clipShape = '';
  let chassisMarkup = '';

  if (config.shape === 'shield') {
    const outer = 'M 64 10 L 110 24 L 106 72 C 103 92 86 108 64 118 C 42 108 25 92 22 72 L 18 24 Z';
    const inner = 'M 64 16 L 103 28 L 100 71 C 97 88 83 102 64 111 C 45 102 31 88 28 71 L 25 28 Z';
    clipShape = `<path d="${outer}"/>`;
    chassisMarkup = `
  <ellipse cx="64" cy="121" rx="36" ry="4" fill="#000000" fill-opacity="0.46"/>
  <path d="${outer}" fill="url(#${uid}-base)" stroke="url(#${uid}-rim)" stroke-width="2.4"/>
  <g clip-path="url(#${clipPathId})">
    ${renderCamoPatches(config.camo, config.camoOpacity * 0.85, false)}
    ${config.sheen ? `<path d="${outer}" fill="url(#${uid}-sheen)"/>` : ''}
  </g>
  <path d="${inner}" fill="none" stroke="${accent.hex}" stroke-width="1.35" stroke-opacity="0.72"/>
  ${
    config.rivets
      ? `<circle cx="30" cy="31" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="98" cy="31" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="64" cy="108" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>`
      : ''
  }
  ${config.broadArrow && !config.subLabel ? renderBroadArrow(64, 98, 0.72, accent.hex) : ''}`;
  } else if (config.shape === 'roundel') {
    clipShape = `<circle cx="64" cy="64" r="51"/>`;
    chassisMarkup = `
  <ellipse cx="64" cy="120" rx="40" ry="4.5" fill="#000000" fill-opacity="0.46"/>
  <circle cx="64" cy="64" r="52" fill="url(#${uid}-base)" stroke="url(#${uid}-rim)" stroke-width="2.4"/>
  <g clip-path="url(#${clipPathId})">
    ${renderCamoPatches(config.camo, config.camoOpacity * 0.85, false)}
    ${config.sheen ? `<circle cx="64" cy="64" r="51" fill="url(#${uid}-sheen)"/>` : ''}
  </g>
  <circle cx="64" cy="64" r="46" fill="none" stroke="${accent.hex}" stroke-width="1.4" stroke-opacity="0.72"/>
  ${
    config.rivets
      ? `<circle cx="64" cy="17" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="111" cy="64" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="64" cy="111" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="17" cy="64" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>`
      : ''
  }
  ${config.broadArrow && !config.subLabel ? renderBroadArrow(64, 102, 0.68, accent.hex) : ''}`;
  } else if (config.shape === 'folder') {
    const back = 'M 14 34 L 22 23 L 55 23 L 64 34 L 106 34 L 114 42 L 114 98 L 106 107 L 22 107 L 14 98 Z';
    const front = 'M 12 46 L 20 38 L 108 38 L 116 46 L 114 102 L 105 112 L 23 112 L 14 102 Z';
    clipShape = `<path d="${front}"/>`;
    chassisMarkup = `
  <ellipse cx="64" cy="117" rx="45" ry="4.5" fill="#000000" fill-opacity="0.46"/>
  <path d="${back}" fill="url(#${uid}-base-light)" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
  <path d="M 22 25 L 54 25 L 62 35 L 105 35" fill="none" stroke="${accent.hex}" stroke-width="2.2"/>
  <rect x="20" y="36" width="88" height="5" fill="#C5B386" fill-opacity="0.22"/>
  <path d="${front}" fill="url(#${uid}-base)" stroke="url(#${uid}-rim)" stroke-width="2.1"/>
  <g clip-path="url(#${clipPathId})">
    ${renderCamoPatches(config.camo, config.camoOpacity, true)}
    ${config.sheen ? `<path d="${front}" fill="url(#${uid}-sheen)"/>` : ''}
  </g>
  <rect x="16" y="40" width="96" height="2.4" fill="${accent.hex}" fill-opacity="0.92"/>
  <rect x="30" y="37" width="8" height="10" rx="1" fill="url(#${uid}-brass)" stroke="#121710" stroke-width="0.9"/>
  <rect x="90" y="37" width="8" height="10" rx="1" fill="url(#${uid}-brass)" stroke="#121710" stroke-width="0.9"/>
  ${
    config.rivets
      ? `<circle cx="23" cy="103" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>
  <circle cx="105" cy="103" r="2.1" fill="#6E541B" stroke="#F0D584" stroke-width="0.75"/>`
      : ''
  }
  ${config.broadArrow && !config.subLabel ? renderBroadArrow(64, 102, 0.68, accent.hex) : ''}`;
  } else {
    // Default signature beveled armored steel plate
    const outer = 'M 24 12 L 104 12 L 116 24 L 116 104 L 104 116 L 24 116 L 12 104 L 12 24 Z';
    const inner = 'M 27 17 L 101 17 L 111 27 L 111 101 L 101 111 L 27 111 L 17 101 L 17 27 Z';
    const sheen = 'M 24 13 L 104 13 L 115 24 L 115 52 L 13 68 L 13 24 Z';
    clipShape = `<path d="${outer}"/>`;
    chassisMarkup = `
  <ellipse cx="64" cy="121" rx="42" ry="4.5" fill="#000000" fill-opacity="0.46"/>
  <path d="${outer}" fill="url(#${uid}-base)" stroke="url(#${uid}-rim)" stroke-width="2.1"/>
  <g clip-path="url(#${clipPathId})">
    ${renderCamoPatches(config.camo, config.camoOpacity, false)}
    ${config.sheen ? `<path d="${sheen}" fill="url(#${uid}-sheen)"/>` : ''}
  </g>
  <path d="${inner}" fill="none" stroke="#C5B386" stroke-width="0.95" stroke-opacity="0.24"/>
  ${
    config.rivets
      ? `<circle cx="24" cy="24" r="2.3" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/>
  <circle cx="104" cy="24" r="2.3" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/>
  <circle cx="24" cy="104" r="2.3" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/>
  <circle cx="104" cy="104" r="2.3" fill="#6E541B" stroke="#F0D584" stroke-width="0.8"/>`
      : ''
  }
  <rect x="46" y="13.5" width="36" height="2.4" fill="${accent.hex}" fill-opacity="0.94"/>
  ${config.broadArrow && !config.subLabel ? renderBroadArrow(64, 104, 0.72, accent.hex) : ''}`;
  }

  // Center artwork layer
  const baseScale = (config.artworkScale / 100) * (config.shape === 'folder' ? 0.78 : 1);
  const folderOffsetY = config.shape === 'folder' ? 12 : 0;
  const subLabelShiftY = config.subLabel.trim() ? -4 : 0;
  const totalY = config.artworkOffsetY + folderOffsetY + subLabelShiftY;

  let artworkInner = '';
  if (config.mode === 'monogram') {
    const text = escapeXml((config.monogram || 'BV').toUpperCase().slice(0, 4));
    const fontSize = Math.max(20, Math.min(46, config.monogramSize));
    artworkInner = `
      ${
        config.rankBars
          ? `<path d="M 32 36 L 96 36 M 32 92 L 96 92" stroke="${primaryUrl}" stroke-opacity="0.58" stroke-width="2"/>
             <path d="M 46 31 L 82 31" stroke="${secondaryUrl}" stroke-opacity="0.7" stroke-width="1.6"/>`
          : ''
      }
      <text x="64" y="${64 + Math.round(fontSize * 0.34)}" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, Liberation Sans, sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="1.6" fill="${primaryUrl}" stroke="#0E130D" stroke-width="1.4">${text}</text>`;
  } else if (config.mode === 'upload' && (config.uploadTintedUrl || config.uploadDataUrl)) {
    const href = config.uploadStyle === 'original'
      ? (config.uploadDataUrl || config.uploadTintedUrl || '')
      : (config.uploadTintedUrl || config.uploadDataUrl || '');
    artworkInner = `
      <rect x="30" y="30" width="68" height="68" rx="8" fill="#10150E" fill-opacity="0.48" stroke="${accent.hex}" stroke-opacity="0.45" stroke-width="1.4"/>
      <image href="${href}" x="34" y="34" width="60" height="60" preserveAspectRatio="xMidYMid meet"/>`;
  } else {
    const emb = VANGUARD_EMBLEMS.find((e) => e.id === config.emblemId) || VANGUARD_EMBLEMS[0];
    artworkInner = emb.render(primaryUrl, secondaryUrl);
  }

  const subTag = config.subLabel.trim().toUpperCase().slice(0, 6);
  const subLabelMarkup = subTag
    ? `
  <rect x="40" y="96" width="48" height="13" rx="2" fill="#0F140E" fill-opacity="0.92" stroke="${accent.hex}" stroke-opacity="0.75" stroke-width="1"/>
  <text x="64" y="105.5" text-anchor="middle" font-family="DejaVu Sans Mono, JetBrains Mono, monospace" font-size="8.5" font-weight="700" letter-spacing="1.2" fill="${accent.light}">${escapeXml(subTag)}</text>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- NATO Vanguard Custom Tactical Icon (${escapeXml(config.iconName)}) -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <clipPath id="${clipPathId}">
    ${clipShape}
  </clipPath>
  <linearGradient id="${uid}-base" x1="12%" y1="6%" x2="88%" y2="94%">
    <stop offset="0%" stop-color="${camoScheme.base[0]}"/>
    <stop offset="48%" stop-color="${camoScheme.base[1]}"/>
    <stop offset="100%" stop-color="${camoScheme.base[2]}"/>
  </linearGradient>
  <linearGradient id="${uid}-base-light" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="${camoScheme.patches[0]}"/>
    <stop offset="55%" stop-color="${camoScheme.base[0]}"/>
    <stop offset="100%" stop-color="${camoScheme.base[2]}"/>
  </linearGradient>
  <linearGradient id="${uid}-brass" x1="8%" y1="6%" x2="92%" y2="94%">
    <stop offset="0%" stop-color="#F6E098"/>
    <stop offset="48%" stop-color="#D4A843"/>
    <stop offset="100%" stop-color="#87661D"/>
  </linearGradient>
  <linearGradient id="${uid}-khaki" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#F2EBD5"/>
    <stop offset="52%" stop-color="#CFC092"/>
    <stop offset="100%" stop-color="#94845B"/>
  </linearGradient>
  <linearGradient id="${uid}-steel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#C0C9BA"/>
    <stop offset="50%" stop-color="#768172"/>
    <stop offset="100%" stop-color="#373F35"/>
  </linearGradient>
  <linearGradient id="${uid}-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#E85A6C"/>
    <stop offset="55%" stop-color="#C83244"/>
    <stop offset="100%" stop-color="#741623"/>
  </linearGradient>
  <linearGradient id="${uid}-rafblue" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#6B9AD4"/>
    <stop offset="55%" stop-color="#315E96"/>
    <stop offset="100%" stop-color="#172E4F"/>
  </linearGradient>
  <linearGradient id="${uid}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="${accent.light}" stop-opacity="0.92"/>
    <stop offset="48%" stop-color="#58674C" stop-opacity="0.74"/>
    <stop offset="100%" stop-color="${accent.dark}" stop-opacity="0.9"/>
  </linearGradient>
  <linearGradient id="${uid}-sheen" x1="0%" y1="0%" x2="55%" y2="100%">
    <stop offset="0%" stop-color="#F6EBD0" stop-opacity="0.16"/>
    <stop offset="45%" stop-color="#C5B386" stop-opacity="0.04"/>
    <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
  </linearGradient>
</defs>
  ${chassisMarkup}
  <g transform="translate(64 ${(64 + totalY).toFixed(1)}) scale(${baseScale.toFixed(3)}) translate(-64 -64)">
    ${artworkInner}
  </g>
  ${subLabelMarkup}
</svg>
`;
}

/**
 * Recolor an uploaded PNG/SVG data URL onto an offscreen 128x128 canvas
 * into authentic MOD Brass, Khaki Sand, or High-Contrast Stencil tones
 * so the final SVG stays 100% QtSvg-compatible (no SVG filter tags).
 */
export function tintUploadedImageDataUrl(
  rawDataUrl: string,
  style: VanguardUploadStyle
): Promise<string> {
  if (style === 'original') return Promise.resolve(rawDataUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.clearRect(0, 0, size, size);
      const ratio = Math.min((size - 8) / img.width, (size - 8) / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

      const imageData = ctx.getImageData(0, 0, size, size);
      const d = imageData.data;

      // Duotone ramp: dark shadow -> midtone -> bright highlight
      const ramp =
        style === 'brass'
          ? { lo: [48, 36, 12], mid: [212, 168, 67], hi: [248, 228, 160] }
          : style === 'khaki'
            ? { lo: [56, 51, 37], mid: [207, 192, 146], hi: [244, 238, 217] }
            : { lo: [18, 24, 16], mid: [212, 168, 67], hi: [246, 224, 152] };

      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (a < 10) continue;
        let lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        if (style === 'stencil') {
          lum = lum > 0.42 ? 0.92 : 0.18;
        } else {
          // Boost contrast subtly so icons pop on dark olive plates
          lum = Math.max(0, Math.min(1, (lum - 0.12) * 1.28));
        }
        const t = lum < 0.5 ? lum * 2 : (lum - 0.5) * 2;
        const from = lum < 0.5 ? ramp.lo : ramp.mid;
        const to = lum < 0.5 ? ramp.mid : ramp.hi;
        d[i] = Math.round(from[0] + (to[0] - from[0]) * t);
        d[i + 1] = Math.round(from[1] + (to[1] - from[1]) * t);
        d[i + 2] = Math.round(from[2] + (to[2] - from[2]) * t);
      }
      ctx.putImageData(imageData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export function buildSingleIconInstallCommand(config: VanguardIconConfig, svg: string): string {
  const safeName = sanitizeIconFilename(config.iconName);
  const b64 = btoa(unescape(encodeURIComponent(svg)));
  return `T="$HOME/.local/share/icons/Nato-Vanguard"; [ -w /usr/share/icons/Nato-Vanguard ] && T="/usr/share/icons/Nato-Vanguard"; mkdir -p "$T/${config.category}" && printf '%s' '${b64}' | base64 -d > "$T/${config.category}/${safeName}.svg" && gtk-update-icon-cache -f -t "$T" 2>/dev/null || true; kbuildsycoca6 --noincremental 2>/dev/null || true; echo "Installed ${safeName}.svg into $T/${config.category}"`;
}

export function buildPackInstallerScript(items: VanguardIconConfig[]): string {
  const blocks = items
    .map((item) => {
      const safeName = sanitizeIconFilename(item.iconName);
      const svg = buildVanguardSvg(item);
      const b64 = btoa(unescape(encodeURIComponent(svg)));
      return `install_icon "${item.category}" "${safeName}" "${b64}"`;
    })
    .join('\n');

  return `#!/usr/bin/env bash
# NATO Vanguard Custom Icon Pack Installer (${items.length} icon${items.length === 1 ? '' : 's'})
# Generated by NATO Vanguard Icon Studio
set -euo pipefail

THEME_DIR="\${HOME}/.local/share/icons/Nato-Vanguard"
if [[ "\${1:-}" == "--system" ]]; then
  THEME_DIR="/usr/share/icons/Nato-Vanguard"
elif [[ ! -d "\$THEME_DIR" && -w "/usr/share/icons/Nato-Vanguard" ]]; then
  THEME_DIR="/usr/share/icons/Nato-Vanguard"
fi

echo "[Nato-Vanguard] Installing ${items.length} custom icon(s) into \$THEME_DIR ..."

install_icon() {
  local cat="\$1"
  local name="\$2"
  local b64="\$3"
  mkdir -p "\$THEME_DIR/\$cat"
  printf '%s' "\$b64" | base64 -d > "\$THEME_DIR/\$cat/\${name}.svg"
  echo "  + \$cat/\${name}.svg"
}

${blocks}

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "\$THEME_DIR" >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi
rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true

echo "[Nato-Vanguard] Done! Refresh Plasma or log out/in if an app icon is cached."
`;
}
