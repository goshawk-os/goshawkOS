import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

export const ALPINE_SUR_THEME_NAME = 'Alpine-Sur';

/**
 * Alpine Sur — Fresh WhiteSur-Inspired Symbol-Only KDE Plasma 6 Icon Pack
 * Design Rules:
 *  - Signature macOS Big Sur / WhiteSur continuous squircle (rx=26 on 128x128)
 *  - Luminous multi-stop gradients, soft specular top glass highlight, subtle 1px inner bevel
 *  - STRICT ZERO LETTERS: 0 <text> elements across every app, folder, device, mimetype, setting & tray icon
 *  - ALL-WHITE System Tray icons (#FFFFFF) in status/22, panel/22 & status/symbolic
 *  - Complete 80+ KDE Plasma 6 System Settings (KCM) icon set in preferences/32
 *  - Pure QtSvg-safe vector geometry (no CSS filters or unsupported SVG filters)
 */

interface SquirclePalette {
  c1: string;
  c2: string;
  c3: string;
  rimOpacity?: number;
  glossOpacity?: number;
}

const PAL: Record<string, SquirclePalette> = {
  sky:      { c1: '#5AD2FF', c2: '#2B84F6', c3: '#1453C6' },
  cobalt:   { c1: '#6495FF', c2: '#3361F2', c3: '#1B36A8' },
  indigo:   { c1: '#9183FF', c2: '#5B4BE8', c3: '#3724AD' },
  violet:   { c1: '#C874FF', c2: '#8F3CF0', c3: '#591BB5' },
  magenta:  { c1: '#FF70C2', c2: '#E1308F', c3: '#9E145D' },
  coral:    { c1: '#FF8078', c2: '#F14355', c3: '#BF1D38' },
  sunset:   { c1: '#FFB954', c2: '#FF7333', c3: '#D63D16' },
  amber:    { c1: '#FFDC62', c2: '#F59E0B', c3: '#C46800' },
  emerald:  { c1: '#5EE8A2', c2: '#1EC472', c3: '#0C8749' },
  teal:     { c1: '#52E8DF', c2: '#14B7B2', c3: '#0A7B80' },
  navy:     { c1: '#3C547A', c2: '#1F3150', c3: '#0F1A2E' },
  graphite: { c1: '#6D788A', c2: '#424B5C', c3: '#222834' },
  obsidian: { c1: '#495264', c2: '#262C38', c3: '#12151C' },
  pearl:    { c1: '#FFFFFF', c2: '#F0F4FA', c3: '#D8E1EE', rimOpacity: 0.72, glossOpacity: 0.5 },
  kraft:    { c1: '#F3C88B', c2: '#D89B52', c3: '#A86E2B' },
};

function squircleSvg(id: string, palKey: keyof typeof PAL, innerGlyph: string): string {
  const p = PAL[palKey] ?? PAL.sky;
  const gloss = p.glossOpacity ?? 0.34;
  const rim = p.rimOpacity ?? 0.30;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <linearGradient id="${id}-bg" x1="16%" y1="4%" x2="84%" y2="96%">
    <stop offset="0%" stop-color="${p.c1}"/>
    <stop offset="52%" stop-color="${p.c2}"/>
    <stop offset="100%" stop-color="${p.c3}"/>
  </linearGradient>
  <linearGradient id="${id}-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${gloss}"/>
    <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
</defs>
  <ellipse cx="64" cy="119" rx="44" ry="5" fill="#000000" fill-opacity="0.26"/>
  <rect x="10" y="10" width="108" height="108" rx="26" ry="26" fill="url(#${id}-bg)"/>
  <path d="M 36 11 L 92 11 C 106 11 117 22 117 36 L 117 53 C 92 62 36 62 11 53 L 11 36 C 11 22 22 11 36 11 Z" fill="url(#${id}-gloss)"/>
  <rect x="11" y="11" width="106" height="106" rx="25" ry="25" fill="none" stroke="#FFFFFF" stroke-opacity="${rim}" stroke-width="1.5"/>
  ${innerGlyph}
</svg>
`;
}

/** Authentic WhiteSur Soft-Beveled macOS Folder with pure embossed symbol (zero letters) */
function makeFolderSvg(
  id: string,
  symbol: string,
  colors: { backTop: string; backBot: string; frontTop: string; frontMid: string; frontBot: string; sym: string } = {
    backTop: '#69C0FF',
    backBot: '#2E86F5',
    frontTop: '#7FD1FF',
    frontMid: '#43A3FF',
    frontBot: '#1E73E8',
    sym: '#10499E',
  }
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <linearGradient id="${id}-bk" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="${colors.backTop}"/>
    <stop offset="100%" stop-color="${colors.backBot}"/>
  </linearGradient>
  <linearGradient id="${id}-fr" x1="10%" y1="0%" x2="90%" y2="100%">
    <stop offset="0%" stop-color="${colors.frontTop}"/>
    <stop offset="50%" stop-color="${colors.frontMid}"/>
    <stop offset="100%" stop-color="${colors.frontBot}"/>
  </linearGradient>
  <linearGradient id="${id}-gl" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.38"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
</defs>
  <ellipse cx="64" cy="113" rx="48" ry="5" fill="#000000" fill-opacity="0.22"/>
  <path d="M 14 34 C 14 25 20 20 29 20 L 49 20 C 55 20 59 24 63 29 L 67 33 L 101 33 C 109 33 114 39 114 47 L 114 96 C 114 104 108 109 100 109 L 28 109 C 20 109 14 104 14 96 Z" fill="url(#${id}-bk)"/>
  <rect x="20" y="36" width="88" height="9" rx="4.5" fill="#FFFFFF" fill-opacity="0.58"/>
  <path d="M 10 50 C 10 43 16 38 23 38 L 105 38 C 112 38 118 43 118 50 L 115 99 C 114 106 108 111 101 111 L 27 111 C 20 111 14 106 13 99 Z" fill="url(#${id}-fr)"/>
  <path d="M 23 39 L 105 39 C 111 39 116 44 116 50 L 115 62 C 88 68 40 68 13 62 L 12 50 C 12 44 17 39 23 39 Z" fill="url(#${id}-gl)"/>
  <line x1="20" y1="40" x2="108" y2="40" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round"/>
  <g fill="${colors.sym}" stroke="${colors.sym}" fill-opacity="0.72" stroke-opacity="0.76">
    ${symbol}
  </g>
</svg>
`;
}

/** Glossy WhiteSur Paper Sheet Mimetype (zero text/letters, pure symbol) */
function makeMimeSvg(id: string, topColor: string, botColor: string, glyph: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
<defs>
  <linearGradient id="${id}-pg" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF"/>
    <stop offset="100%" stop-color="#E4ECF7"/>
  </linearGradient>
  <linearGradient id="${id}-hd" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="${topColor}"/>
    <stop offset="100%" stop-color="${botColor}"/>
  </linearGradient>
</defs>
  <ellipse cx="64" cy="118" rx="38" ry="4.5" fill="#000000" fill-opacity="0.24"/>
  <path d="M 30 12 L 76 12 L 104 40 L 104 106 C 104 111 100 115 95 115 L 33 115 C 28 115 24 111 24 106 L 24 21 C 24 16 28 12 30 12 Z" fill="url(#${id}-pg)" stroke="#CBD5E1" stroke-width="1.5"/>
  <path d="M 76 12 L 76 34 C 76 37 79 40 82 40 L 104 40 Z" fill="url(#${id}-hd)" fill-opacity="0.85"/>
  <rect x="24" y="96" width="80" height="19" rx="0" fill="url(#${id}-hd)" fill-opacity="0.16"/>
  <rect x="24" y="108" width="80" height="7" rx="3.5" fill="url(#${id}-hd)"/>
  <g fill="url(#${id}-hd)" stroke="url(#${id}-hd)">
    ${glyph}
  </g>
</svg>
`;
}

/** All-White 22x22 System Tray Icon (#FFFFFF strictly, zero letters) */
function makeWhiteTraySvg(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="22" height="22">
  ${body}
</svg>
`;
}

function buildAppIcons(): Record<string, string> {
  return {
    // 1. Alpine Sur Brand / App Launcher Emblem (stylized alpine mountain peak + luminous sun orb)
    'alpine-sur-logo': squircleSvg(
      'aslogo',
      'sky',
      `
      <circle cx="84" cy="40" r="10" fill="#FFFFFF" fill-opacity="0.92"/>
      <path d="M 24 94 L 54 44 L 72 72 L 84 56 L 104 94 Z" fill="#FFFFFF" fill-opacity="0.94" stroke-linejoin="round"/>
      <path d="M 54 44 L 64 60 L 54 57 L 44 60 Z" fill="#2B84F6" fill-opacity="0.35"/>`
    ),
    // 2. Dolphin / File Manager (classic WhiteSur dual-tone smiling horizon)
    dolphin: squircleSvg(
      'dolphin',
      'sky',
      `
      <path d="M 64 10 L 92 10 C 106 10 118 22 118 36 L 118 92 C 118 106 106 118 92 118 L 64 118 C 56 96 58 76 66 64 C 58 48 56 28 64 10 Z" fill="#E8F4FF" fill-opacity="0.92"/>
      <circle cx="44" cy="52" r="5.5" fill="#FFFFFF"/>
      <circle cx="84" cy="52" r="5.5" fill="#1B55C8"/>
      <path d="M 38 76 C 48 90 80 90 90 76" fill="none" stroke="#1444A6" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M 38 75 C 48 88 80 88 90 75" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-opacity="0.6"/>`
    ),
    // 3. Firefox (vibrant flame-ring & cobalt globe)
    firefox: squircleSvg(
      'firefox',
      'indigo',
      `
      <circle cx="64" cy="64" r="32" fill="#2B6CF6"/>
      <path d="M 92 48 C 102 68 90 96 64 98 C 38 100 22 76 30 50 C 34 38 46 30 56 28 C 46 38 44 52 52 62 C 58 70 72 70 78 60 C 82 54 80 42 72 36 C 82 36 89 41 92 48 Z" fill="#FF7B2E"/>
      <path d="M 88 52 C 94 68 82 88 62 90 C 44 92 32 76 38 58 C 40 68 50 76 62 76 C 75 76 84 66 88 52 Z" fill="#FFD147"/>`
    ),
    // 4. Brave Browser (faceted lion shield)
    'brave-browser': squircleSvg(
      'brave',
      'sunset',
      `
      <path d="M 64 25 L 95 38 L 89 75 L 64 102 L 39 75 L 33 38 Z" fill="#FFFFFF"/>
      <path d="M 46 47 L 64 56 L 82 47 L 76 74 L 64 88 L 52 74 Z" fill="#FF6B2B"/>
      <polygon points="64,61 73,67 64,77 55,67" fill="#FFFFFF"/>`
    ),
    // 5. Chrome / Chromium (crisp geometric 3-arc wheel + blue core)
    'google-chrome': squircleSvg(
      'chrome',
      'pearl',
      `
      <circle cx="64" cy="64" r="36" fill="#F4B400"/>
      <path d="M 64 28 A 36 36 0 0 1 95 46 L 64 64 L 35 42 A 36 36 0 0 1 64 28 Z" fill="#EA4335"/>
      <path d="M 35 42 L 64 64 L 58 99 A 36 36 0 0 1 35 42 Z" fill="#34A853"/>
      <circle cx="64" cy="64" r="18" fill="#FFFFFF"/>
      <circle cx="64" cy="64" r="13.5" fill="#2B84F6"/>`
    ),
    // 6. Aegis Browser (luminous cobalt geometric shield + prism)
    aegis: squircleSvg(
      'aegis',
      'cobalt',
      `
      <path d="M 64 24 L 96 36 L 92 69 C 89 85 78 96 64 104 C 50 96 39 85 36 69 L 32 36 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/>
      <polygon points="64,38 82,76 64,68 46,76" fill="#FFFFFF"/>`
    ),
    // 7. Konsole / Terminal (glossy obsidian + crisp chevron prompt)
    konsole: squircleSvg(
      'konsole',
      'obsidian',
      `
      <rect x="24" y="28" width="80" height="72" rx="14" fill="#0B0E14" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
      <path d="M 38 49 L 58 63 L 38 77" fill="none" stroke="#5EE8A2" stroke-width="7.2" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="64" y1="78" x2="90" y2="78" stroke="#FFFFFF" stroke-width="7.2" stroke-linecap="round"/>`
    ),
    // 8. System Settings (sculpted precision metallic gear)
    systemsettings: squircleSvg(
      'syset',
      'graphite',
      `
      <circle cx="64" cy="64" r="34" fill="#FFFFFF" fill-opacity="0.14"/>
      <circle cx="64" cy="64" r="26" fill="none" stroke="#FFFFFF" stroke-width="10" stroke-dasharray="11 9.4"/>
      <circle cx="64" cy="64" r="16" fill="#2B3240" stroke="#FFFFFF" stroke-width="5"/>
      <circle cx="64" cy="64" r="6" fill="#FFFFFF"/>`
    ),
    // 9. Discover / App Store (vibrant azure bag & triangle compass)
    discover: squircleSvg(
      'discover',
      'sky',
      `
      <path d="M 34 48 L 94 48 L 90 95 C 89 99 86 101 82 101 L 46 101 C 42 101 39 99 38 95 Z" fill="#FFFFFF" fill-opacity="0.94"/>
      <path d="M 48 48 L 48 40 C 48 31 55 25 64 25 C 73 25 80 31 80 40 L 80 48" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>
      <polygon points="64,59 77,85 51,85" fill="#2B84F6"/>`
    ),
    // 10. Steam (deep navy crank piston linkage)
    steam: squircleSvg(
      'steam',
      'navy',
      `
      <circle cx="79" cy="48" r="18" fill="none" stroke="#FFFFFF" stroke-width="6.5"/>
      <circle cx="79" cy="48" r="7.5" fill="#FFFFFF"/>
      <circle cx="48" cy="82" r="13" fill="none" stroke="#FFFFFF" stroke-width="6"/>
      <circle cx="48" cy="82" r="5" fill="#FFFFFF"/>
      <line x1="65" y1="59" x2="55" y2="71" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
      <line x1="20" y1="68" x2="40" y2="79" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round"/>`
    ),
    // 11. Lutris (sunset-amber game controller & orbital ring)
    lutris: squircleSvg(
      'lutris',
      'sunset',
      `
      <circle cx="64" cy="64" r="33" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-opacity="0.45"/>
      <path d="M 38 50 L 90 50 C 98 50 102 60 99 75 C 97 84 89 86 83 78 L 76 70 L 52 70 L 45 78 C 39 86 31 84 29 75 C 26 60 30 50 38 50 Z" fill="#FFFFFF"/>
      <path d="M 45 56 L 45 66 M 40 61 L 50 61" stroke="#FF7333" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="83" cy="59" r="3" fill="#FF7333"/>
      <circle cx="77" cy="64" r="3" fill="#FF7333"/>`
    ),
    // 12. Heroic Games Launcher (cobalt winged shield)
    heroic: squircleSvg(
      'heroic',
      'cobalt',
      `
      <path d="M 64 25 L 95 39 L 88 77 L 64 102 L 40 77 L 33 39 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/>
      <polygon points="64,37 76,64 64,90 52,64" fill="#FFFFFF"/>`
    ),
    // 13. Input Gaming / Controller
    'input-gaming': squircleSvg(
      'gaming',
      'violet',
      `
      <path d="M 35 48 L 93 48 C 102 48 107 60 103 77 C 101 87 92 90 85 81 L 78 73 L 50 73 L 43 81 C 36 90 27 87 25 77 C 21 60 26 48 35 48 Z" fill="#FFFFFF"/>
      <path d="M 44 55 L 44 68 M 37.5 61.5 L 50.5 61.5" stroke="#8F3CF0" stroke-width="4.2" stroke-linecap="round"/>
      <circle cx="85" cy="58" r="3.4" fill="#8F3CF0"/>
      <circle cx="78" cy="65" r="3.4" fill="#8F3CF0"/>
      <circle cx="92" cy="65" r="3.4" fill="#8F3CF0"/>`
    ),
    // 14. VS Code (crisp folded infinity ribbon)
    code: squircleSvg(
      'vscode',
      'cobalt',
      `
      <path d="M 85 28 L 99 35 L 99 93 L 85 100 L 42 64 Z" fill="#FFFFFF"/>
      <path d="M 31 46 L 40 41 L 85 82 L 85 100 L 31 55 Z" fill="#BBD8FF"/>
      <path d="M 31 82 L 40 87 L 85 46 L 85 28 L 31 73 Z" fill="#E3F0FF"/>`
    ),
    // 15. Discord (indigo stylized headset / controller silhouette)
    discord: squircleSvg(
      'discord',
      'indigo',
      `
      <path d="M 44 40 C 54 37 74 37 84 40 C 93 48 97 64 95 82 C 88 88 79 91 72 91 L 68 83 C 65 84 63 84 60 83 L 56 91 C 49 91 40 88 33 82 C 31 64 35 48 44 40 Z" fill="#FFFFFF"/>
      <circle cx="52" cy="65" r="6.5" fill="#5B4BE8"/>
      <circle cx="76" cy="65" r="6.5" fill="#5B4BE8"/>`
    ),
    // 16. Telegram (sky paper airplane)
    telegram: squircleSvg(
      'telegram',
      'sky',
      `
      <path d="M 96 34 L 28 62 L 54 71 L 86 46 L 63 75 L 84 92 Z" fill="#FFFFFF" stroke-linejoin="round"/>
      <polygon points="54,71 58,91 66,77" fill="#CBE6FF"/>`
    ),
    // 17. Signal (cobalt speech bubble with dashed aura)
    signal: squircleSvg(
      'signal',
      'cobalt',
      `
      <circle cx="64" cy="64" r="36" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="10 7" stroke-opacity="0.72"/>
      <path d="M 38 62 C 38 47 50 37 64 37 C 78 37 90 47 90 62 C 90 77 78 87 64 87 C 59 87 54 85 50 83 L 38 88 L 41 75 C 39 71 38 67 38 62 Z" fill="#FFFFFF"/>`
    ),
    // 18. Spotify (emerald acoustic waves)
    spotify: squircleSvg(
      'spotify',
      'emerald',
      `
      <path d="M 34 49 C 54 42 78 44 96 54" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round"/>
      <path d="M 39 65 C 56 59 75 61 90 69" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-opacity="0.92"/>
      <path d="M 44 80 C 57 76 72 77 84 84" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-opacity="0.85"/>`
    ),
    // 19. VLC (sunset orange safety cone with white bands)
    vlc: squircleSvg(
      'vlc',
      'pearl',
      `
      <path d="M 28 96 L 36 82 L 92 82 L 100 96 C 101 99 98 102 94 102 L 34 102 C 30 102 27 99 28 96 Z" fill="#FF7333"/>
      <path d="M 56 26 C 58 22 70 22 72 26 L 88 86 L 40 86 Z" fill="#FF7333"/>
      <polygon points="51,46 77,46 81,58 47,58" fill="#FFFFFF"/>
      <polygon points="44,70 84,70 87,81 41,81" fill="#FFFFFF"/>`
    ),
    // 20. Raven Media Player (glossy obsidian cinema play waveform)
    raven: squircleSvg(
      'raven',
      'obsidian',
      `
      <circle cx="64" cy="64" r="34" fill="#2B84F6" fill-opacity="0.22" stroke="#5AD2FF" stroke-width="4.5"/>
      <polygon points="54,46 54,82 84,64" fill="#FFFFFF"/>`
    ),
    // 21. OBS Studio (obsidian triple-blade aperture)
    'obs-studio': squircleSvg(
      'obs',
      'obsidian',
      `
      <circle cx="64" cy="64" r="34" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-opacity="0.32"/>
      <path d="M 64 32 C 77 32 84 44 76 55 C 68 65 55 60 54 48 C 53 39 58 32 64 32 Z" fill="#FFFFFF"/>
      <path d="M 91 79 C 85 90 71 91 65 79 C 59 68 70 58 81 63 C 89 67 94 73 91 79 Z" fill="#FFFFFF"/>
      <path d="M 37 79 C 30 68 37 55 50 56 C 63 57 65 71 55 79 C 48 84 40 85 37 79 Z" fill="#FFFFFF"/>`
    ),
    // 22. Blender (orange 3-spoke iris & blue core)
    blender: squircleSvg(
      'blender',
      'pearl',
      `
      <circle cx="71" cy="69" r="26" fill="none" stroke="#FF7333" stroke-width="11"/>
      <line x1="30" y1="69" x2="54" y2="69" stroke="#FF7333" stroke-width="11" stroke-linecap="round"/>
      <line x1="42" y1="44" x2="64" y2="56" stroke="#FF7333" stroke-width="11" stroke-linecap="round"/>
      <line x1="39" y1="90" x2="56" y2="77" stroke="#FF7333" stroke-width="11" stroke-linecap="round"/>
      <circle cx="71" cy="69" r="11" fill="#2B84F6"/>`
    ),
    // 23. GIMP (violet artist palette & brush)
    gimp: squircleSvg(
      'gimp',
      'violet',
      `
      <path d="M 64 30 C 44 30 29 45 29 64 C 29 83 44 97 63 97 C 70 97 74 92 74 87 C 74 83 71 80 71 77 C 71 74 74 71 78 71 L 85 71 C 93 71 99 65 99 57 C 99 41 83 30 64 30 Z" fill="#FFFFFF" fill-opacity="0.92"/>
      <circle cx="47" cy="56" r="5.5" fill="#F14355"/>
      <circle cx="60" cy="44" r="5.5" fill="#F59E0B"/>
      <circle cx="77" cy="46" r="5.5" fill="#1EC472"/>
      <circle cx="84" cy="59" r="5.5" fill="#2B84F6"/>`
    ),
    // 24. Krita (magenta/sky color wheel & fine brush)
    krita: squircleSvg(
      'krita',
      'magenta',
      `
      <circle cx="64" cy="64" r="32" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5"/>
      <path d="M 86 30 L 98 42 L 58 82 L 46 70 Z" fill="#FFFFFF"/>
      <path d="M 46 70 C 37 73 32 82 31 96 C 45 95 54 90 58 82 Z" fill="#FFDC62"/>`
    ),
    // 25. Inkscape (obsidian ink mountain & vector bezier handle)
    inkscape: squircleSvg(
      'inkscape',
      'obsidian',
      `
      <path d="M 64 26 L 98 76 C 102 82 97 92 88 92 L 40 92 C 31 92 26 82 30 76 Z" fill="#FFFFFF"/>
      <path d="M 64 28 L 76 48 L 68 44 L 64 53 L 57 44 L 51 48 Z" fill="#262C38"/>`
    ),
    // 26. Kdenlive (indigo timeline & red playhead)
    kdenlive: squircleSvg(
      'kdenlive',
      'indigo',
      `
      <rect x="26" y="36" width="76" height="56" rx="10" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="4.5"/>
      <rect x="34" y="47" width="26" height="10" rx="3" fill="#5AD2FF"/>
      <rect x="44" y="63" width="38" height="10" rx="3" fill="#FFFFFF"/>
      <line x1="64" y1="28" x2="64" y2="98" stroke="#FF7070" stroke-width="5" stroke-linecap="round"/>
      <polygon points="56,28 72,28 64,39" fill="#FF7070"/>`
    ),
    // 27. Audacity (coral audio waveform + studio headphones)
    audacity: squircleSvg(
      'audacity',
      'coral',
      `
      <path d="M 32 68 C 32 46 46 31 64 31 C 82 31 96 46 96 68" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>
      <rect x="26" y="63" width="14" height="27" rx="7" fill="#FFFFFF"/>
      <rect x="88" y="63" width="14" height="27" rx="7" fill="#FFFFFF"/>
      <polyline points="44,72 52,55 60,82 68,52 76,78 84,68" fill="none" stroke="#FFDC62" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    // 28. Obsidian (violet faceted gemstone)
    obsidian: squircleSvg(
      'obsidian',
      'violet',
      `
      <polygon points="64,25 93,48 82,99 46,99 35,48" fill="#FFFFFF" fill-opacity="0.9"/>
      <polygon points="64,25 93,48 64,66" fill="#C874FF" fill-opacity="0.55"/>
      <polygon points="64,66 93,48 82,99" fill="#591BB5" fill-opacity="0.45"/>`
    ),
    // 29. Bitwarden (cobalt split security shield)
    bitwarden: squircleSvg(
      'bitwarden',
      'cobalt',
      `
      <path d="M 64 26 L 94 36 L 91 67 C 89 83 78 94 64 102 C 50 94 39 83 37 67 L 34 36 Z" fill="#FFFFFF"/>
      <path d="M 64 34 L 86 41 L 84 66 C 82 78 74 87 64 93 Z" fill="#3361F2"/>`
    ),
    // 30. Plasma System Monitor (obsidian live pulse telemetry)
    'plasma-systemmonitor': squircleSvg(
      'sysmon',
      'obsidian',
      `
      <rect x="24" y="34" width="80" height="60" rx="12" fill="#18202C" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="2.5"/>
      <polyline points="30,68 46,68 55,44 66,82 76,56 85,68 98,68" fill="none" stroke="#5EE8A2" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    // 31. Kate / Text Editor (pearl sheet + cobalt pen nib — zero letters)
    kate: squircleSvg(
      'kate',
      'pearl',
      `
      <line x1="32" y1="42" x2="72" y2="42" stroke="#94A3B8" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="32" y1="58" x2="64" y2="58" stroke="#94A3B8" stroke-width="5.5" stroke-linecap="round"/>
      <line x1="32" y1="74" x2="56" y2="74" stroke="#94A3B8" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M 88 32 L 100 44 L 66 78 L 52 82 L 56 68 Z" fill="#2B84F6"/>`
    ),
    // 32. Spectacle / Screenshot (teal viewfinder + aperture)
    spectacle: squircleSvg(
      'spectacle',
      'teal',
      `
      <path d="M 30 48 L 30 34 L 44 34 M 84 34 L 98 34 L 98 48 M 30 80 L 30 94 L 44 94 M 84 94 L 98 94 L 98 80" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="64" cy="64" r="18" fill="#FFFFFF" fill-opacity="0.25" stroke="#FFFFFF" stroke-width="5"/>
      <circle cx="64" cy="64" r="7" fill="#FFFFFF"/>`
    ),
    // 33. Calculator (obsidian tactile buttons with pure math symbols, zero letters)
    'accessories-calculator': squircleSvg(
      'calc',
      'obsidian',
      `
      <rect x="28" y="26" width="72" height="22" rx="7" fill="#FFFFFF" fill-opacity="0.16"/>
      <circle cx="42" cy="68" r="12" fill="#495264"/>
      <path d="M 36 68 L 48 68 M 42 62 L 42 74" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="86" cy="68" r="12" fill="#FF8C2E"/>
      <path d="M 80 68 L 92 68" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="42" cy="95" r="12" fill="#495264"/>
      <path d="M 37 90 L 47 100 M 47 90 L 37 100" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="86" cy="95" r="12" fill="#FF8C2E"/>
      <path d="M 80 92 L 92 92 M 80 98 L 92 98" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>`
    ),
    // 34. Thunderbird / Mail (sky envelope & stylized wing)
    thunderbird: squircleSvg(
      'mail',
      'sky',
      `
      <rect x="26" y="38" width="76" height="52" rx="11" fill="#FFFFFF" fill-opacity="0.95"/>
      <polyline points="29,43 64,69 99,43" fill="none" stroke="#2B84F6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    // 35. Ark / Archive Manager (warm kraft box + metallic zipper teeth)
    ark: squircleSvg(
      'ark',
      'kraft',
      `
      <rect x="57" y="10" width="14" height="108" fill="#FFFFFF" fill-opacity="0.28"/>
      <rect x="55" y="26" width="10" height="6" rx="2" fill="#FFFFFF"/>
      <rect x="63" y="36" width="10" height="6" rx="2" fill="#FFFFFF"/>
      <rect x="55" y="46" width="10" height="6" rx="2" fill="#FFFFFF"/>
      <rect x="63" y="56" width="10" height="6" rx="2" fill="#FFFFFF"/>
      <rect x="53" y="68" width="22" height="26" rx="7" fill="#FFFFFF"/>
      <circle cx="64" cy="84" r="4.5" fill="#A86E2B"/>`
    ),
    // 36. Gwenview / Photos (pearl squircle with vibrant sunset flower/landscape)
    gwenview: squircleSvg(
      'gwenview',
      'pearl',
      `
      <rect x="23" y="27" width="82" height="74" rx="15" fill="#5AD2FF"/>
      <circle cx="44" cy="47" r="9" fill="#FFDC62"/>
      <path d="M 23 86 L 52 56 L 72 75 L 84 62 L 105 86 L 105 89 C 105 96 99 101 92 101 L 36 101 C 29 101 23 96 23 89 Z" fill="#1EC472"/>`
    ),
    // 37. LibreOffice Writer (cobalt document lines — zero letters)
    'libreoffice-writer': squircleSvg(
      'lowriter',
      'cobalt',
      `
      <path d="M 38 26 L 73 26 L 90 43 L 90 100 L 38 100 Z" fill="#FFFFFF"/>
      <polyline points="73,26 73,43 90,43" fill="#BBD8FF"/>
      <line x1="48" y1="56" x2="80" y2="56" stroke="#3361F2" stroke-width="5.2" stroke-linecap="round"/>
      <line x1="48" y1="70" x2="80" y2="70" stroke="#3361F2" stroke-width="5.2" stroke-linecap="round"/>
      <line x1="48" y1="84" x2="68" y2="84" stroke="#3361F2" stroke-width="5.2" stroke-linecap="round"/>`
    ),
    // 38. LibreOffice Calc (emerald spreadsheet grid — zero letters)
    'libreoffice-calc': squircleSvg(
      'localc',
      'emerald',
      `
      <rect x="28" y="32" width="72" height="64" rx="11" fill="#FFFFFF"/>
      <line x1="28" y1="53" x2="100" y2="53" stroke="#1EC472" stroke-width="4.5"/>
      <line x1="28" y1="74" x2="100" y2="74" stroke="#1EC472" stroke-width="4.5"/>
      <line x1="54" y1="32" x2="54" y2="96" stroke="#1EC472" stroke-width="4.5"/>
      <rect x="61" y="60" width="8" height="28" rx="2" fill="#0C8749"/>
      <rect x="74" y="44" width="8" height="44" rx="2" fill="#1EC472"/>
      <rect x="86" y="52" width="8" height="36" rx="2" fill="#5EE8A2"/>`
    ),
    // 39. LibreOffice Impress (sunset presentation slide — zero letters)
    'libreoffice-impress': squircleSvg(
      'loimpress',
      'sunset',
      `
      <rect x="26" y="32" width="76" height="54" rx="11" fill="#FFFFFF"/>
      <circle cx="51" cy="59" r="14" fill="#FF7333"/>
      <path d="M 51 59 L 51 45 A 14 14 0 0 1 65 59 Z" fill="#FFDC62"/>
      <line x1="72" y1="51" x2="92" y2="51" stroke="#FF7333" stroke-width="5" stroke-linecap="round"/>
      <line x1="72" y1="63" x2="88" y2="63" stroke="#FF7333" stroke-width="5" stroke-linecap="round"/>
      <line x1="64" y1="86" x2="64" y2="99" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>`
    ),
    // 40. Okular / PDF Reader (coral folded bookmark sheet — zero letters)
    okular: squircleSvg(
      'okular',
      'coral',
      `
      <path d="M 38 26 L 73 26 L 90 43 L 90 100 L 38 100 Z" fill="#FFFFFF"/>
      <path d="M 52 26 L 68 26 L 68 62 L 60 54 L 52 62 Z" fill="#F14355"/>
      <line x1="49" y1="74" x2="79" y2="74" stroke="#F14355" stroke-width="5" stroke-linecap="round"/>
      <line x1="49" y1="86" x2="70" y2="86" stroke="#F14355" stroke-width="5" stroke-linecap="round"/>`
    ),
    // 41. qBittorrent (teal double download wave)
    qbittorrent: squircleSvg(
      'qbit',
      'teal',
      `
      <path d="M 64 28 L 64 78 M 44 60 L 64 80 L 84 60" fill="none" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 30 90 C 42 82 54 98 66 90 C 78 82 88 98 98 90" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>`
    ),
    // 42. NVIDIA / GPU Settings (emerald optical spiral)
    'nvidia-settings': squircleSvg(
      'nvidia',
      'emerald',
      `
      <path d="M 28 64 C 40 42 88 42 100 64 C 88 86 40 86 28 64 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.5"/>
      <circle cx="64" cy="64" r="14" fill="#FFFFFF"/>
      <circle cx="64" cy="64" r="6" fill="#0C8749"/>`
    ),
    // 43. Mockingbird VM Studio (indigo layered dual windows)
    mockingbird: squircleSvg(
      'mockingbird',
      'indigo',
      `
      <rect x="26" y="30" width="50" height="44" rx="10" fill="#FFFFFF" fill-opacity="0.55"/>
      <rect x="52" y="54" width="50" height="44" rx="10" fill="#FFFFFF"/>
      <circle cx="62" cy="64" r="3" fill="#5B4BE8"/>
      <circle cx="71" cy="64" r="3" fill="#5B4BE8"/>`
    ),
    // 44. KDE Connect (teal smartphone + wireless wave)
    kdeconnect: squircleSvg(
      'kdeconnect',
      'teal',
      `
      <rect x="42" y="25" width="44" height="78" rx="11" fill="#FFFFFF"/>
      <rect x="48" y="34" width="32" height="54" rx="5" fill="#14B7B2"/>
      <path d="M 55 59 C 60 54 68 54 73 59 M 59 65 C 62 62 66 62 69 65" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="64" cy="70" r="2.6" fill="#FFFFFF"/>`
    ),
    // 45. Timeshift / Backups (emerald rewind dial)
    timeshift: squircleSvg(
      'timeshift',
      'emerald',
      `
      <path d="M 36 64 A 28 28 0 1 1 46 86" fill="none" stroke="#FFFFFF" stroke-width="7.2" stroke-linecap="round"/>
      <polyline points="26,56 36,68 49,58" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 64 47 L 64 64 L 77 72" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>`
    ),
    // 46. Plasma Firewall (coral-red armored shield)
    'plasma-firewall': squircleSvg(
      'firewall',
      'coral',
      `
      <path d="M 64 25 L 95 36 L 91 68 C 88 85 77 95 64 103 C 51 95 40 85 37 68 L 33 36 Z" fill="#FFFFFF"/>
      <path d="M 64 45 C 74 56 76 70 64 82 C 52 70 54 56 64 45 Z" fill="#F14355"/>`
    ),
    // 47. Partition Manager (graphite platter with color slice)
    partitionmanager: squircleSvg(
      'partman',
      'graphite',
      `
      <circle cx="64" cy="64" r="34" fill="#FFFFFF" fill-opacity="0.92"/>
      <path d="M 64 64 L 64 30 A 34 34 0 0 1 98 64 Z" fill="#2B84F6"/>
      <path d="M 64 64 L 98 64 A 34 34 0 0 1 78 95 Z" fill="#1EC472"/>
      <circle cx="64" cy="64" r="10" fill="#222834"/>`
    ),
    // 48. KWallet Manager (amber brass key)
    kwalletmanager: squircleSvg(
      'kwallet',
      'amber',
      `
      <circle cx="48" cy="52" r="16" fill="none" stroke="#FFFFFF" stroke-width="7.5"/>
      <path d="M 60 64 L 92 94 M 78 81 L 88 71 M 86 89 L 96 79" fill="none" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>`
    ),
    // 49. KInfoCenter (cobalt info emblem)
    kinfocenter: squircleSvg(
      'kinfo',
      'cobalt',
      `
      <circle cx="64" cy="64" r="34" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.5"/>
      <circle cx="64" cy="45" r="5.5" fill="#FFFFFF"/>
      <line x1="64" y1="58" x2="64" y2="85" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>`
    ),
    // 50. Docker (sky cargo ship + stacked containers)
    docker: squircleSvg(
      'docker',
      'sky',
      `
      <rect x="34" y="54" width="11" height="10" rx="2" fill="#FFFFFF"/>
      <rect x="48" y="54" width="11" height="10" rx="2" fill="#FFFFFF"/>
      <rect x="62" y="54" width="11" height="10" rx="2" fill="#FFFFFF"/>
      <rect x="48" y="41" width="11" height="10" rx="2" fill="#FFFFFF"/>
      <rect x="62" y="41" width="11" height="10" rx="2" fill="#FFFFFF"/>
      <path d="M 27 68 L 93 68 C 91 84 78 94 58 94 C 40 94 28 84 27 68 Z" fill="#FFFFFF"/>`
    ),
    // 51. Nextcloud (sky triple-ring cloud)
    nextcloud: squircleSvg(
      'nextcloud',
      'sky',
      `
      <circle cx="38" cy="64" r="12" fill="none" stroke="#FFFFFF" stroke-width="7"/>
      <circle cx="90" cy="64" r="12" fill="none" stroke="#FFFFFF" stroke-width="7"/>
      <circle cx="64" cy="64" r="19" fill="none" stroke="#FFFFFF" stroke-width="7.5"/>`
    ),
    // 52. Sync Alpine Sur Icons App Icon (sky double orbital sync arrows)
    'alpine-sur-sync': squircleSvg(
      'assync',
      'teal',
      `
      <path d="M 40 53 A 27 27 0 0 1 89 49" fill="none" stroke="#FFFFFF" stroke-width="7.2" stroke-linecap="round"/>
      <polyline points="89,34 90,50 74,49" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 88 75 A 27 27 0 0 1 39 79" fill="none" stroke="#FFFFFF" stroke-width="7.2" stroke-linecap="round"/>
      <polyline points="39,94 38,78 54,79" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    // 53. Vulture PC Cleaner (mint sweeper broom + sparkle — zero letters)
    vulture: squircleSvg(
      'vulture',
      'mint',
      `
      <line x1="78" y1="30" x2="54" y2="62" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
      <path d="M 44 58 L 66 72 L 54 96 C 43 92 34 84 30 74 Z" fill="#FFFFFF" opacity="0.96"/>
      <line x1="46" y1="68" x2="39" y2="85" stroke="#0C8F55" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="56" y1="74" x2="48" y2="91" stroke="#0C8F55" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M 86 58 L 89 66 L 97 69 L 89 72 L 86 80 L 83 72 L 75 69 L 83 66 Z" fill="#FFFFFF"/>`
    ),
    // 54. Merlin Assistant (violet radiant four-point compass star + orbit — zero letters)
    'merlin-assistant': squircleSvg(
      'merlin',
      'violet',
      `
      <circle cx="64" cy="64" r="32" fill="none" stroke="#FFFFFF" stroke-width="4" opacity="0.45"/>
      <path d="M 64 28 L 72 56 L 100 64 L 72 72 L 64 100 L 56 72 L 28 64 L 56 56 Z" fill="#FFFFFF"/>
      <circle cx="88" cy="40" r="4.5" fill="#E9D5FF"/>`
    ),
  };
}

function buildPlaceIcons(): Record<string, string> {
  const tealFolder = {
    backTop: '#4BE8D8',
    backBot: '#11A8A3',
    frontTop: '#6AF2E6',
    frontMid: '#24CFC7',
    frontBot: '#0F9894',
    sym: '#095A58',
  };
  const violetFolder = {
    backTop: '#BA78FF',
    backBot: '#7B3AE6',
    frontTop: '#CFA0FF',
    frontMid: '#9B5BFF',
    frontBot: '#6B2BD9',
    sym: '#3D158A',
  };
  const coralFolder = {
    backTop: '#FF867E',
    backBot: '#E43F52',
    frontTop: '#FFA29B',
    frontMid: '#F55B6A',
    frontBot: '#CC283E',
    sym: '#7A1121',
  };
  const emeraldFolder = {
    backTop: '#66E8A6',
    backBot: '#18B366',
    frontTop: '#84F2BA',
    frontMid: '#31D684',
    frontBot: '#139A56',
    sym: '#095930',
  };

  return {
    folder: makeFolderSvg('fld', ''),
    'folder-open': makeFolderSvg(
      'fldopen',
      `<path d="M 42 74 L 86 74" fill="none" stroke-width="4.5" stroke-linecap="round"/>`
    ),
    'folder-home': makeFolderSvg(
      'fldhome',
      `<path d="M 64 56 L 44 73 L 50 73 L 50 92 L 78 92 L 78 73 L 84 73 Z" stroke-width="2" stroke-linejoin="round"/>`
    ),
    'folder-documents': makeFolderSvg(
      'flddoc',
      `<path d="M 50 56 L 70 56 L 78 64 L 78 93 L 50 93 Z" fill="none" stroke-width="3.6" stroke-linejoin="round"/>
       <line x1="56" y1="71" x2="72" y2="71" stroke-width="3.2" stroke-linecap="round"/>
       <line x1="56" y1="81" x2="72" y2="81" stroke-width="3.2" stroke-linecap="round"/>`
    ),
    'folder-download': makeFolderSvg(
      'flddl',
      `<path d="M 64 56 L 64 84 M 52 73 L 64 85 L 76 73" fill="none" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
       <line x1="48" y1="93" x2="80" y2="93" stroke-width="4.2" stroke-linecap="round"/>`,
      emeraldFolder
    ),
    'folder-music': makeFolderSvg(
      'fldmus',
      `<path d="M 57 86 L 57 60 L 77 56 L 77 81" fill="none" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
       <ellipse cx="52" cy="87" rx="6" ry="4.5"/>
       <ellipse cx="72" cy="82" rx="6" ry="4.5"/>`,
      coralFolder
    ),
    'folder-pictures': makeFolderSvg(
      'fldpic',
      `<rect x="44" y="58" width="40" height="32" rx="5" fill="none" stroke-width="3.5"/>
       <circle cx="55" cy="68" r="3.5"/>
       <path d="M 48 87 L 60 73 L 69 81 L 74 75 L 80 87 Z"/>`,
      tealFolder
    ),
    'folder-videos': makeFolderSvg(
      'fldvid',
      `<rect x="44" y="59" width="40" height="30" rx="6" fill="none" stroke-width="3.6"/>
       <polygon points="59,66 59,82 73,74"/>`,
      violetFolder
    ),
    'folder-games': makeFolderSvg(
      'fldgam',
      `<path d="M 48 63 L 80 63 C 85 63 88 70 86 80 C 85 86 80 88 76 83 L 72 78 L 56 78 L 52 83 C 48 88 43 86 42 80 C 40 70 43 63 48 63 Z" fill="none" stroke-width="3.5" stroke-linejoin="round"/>
       <circle cx="75" cy="71" r="2.2"/>
       <path d="M 53 68 L 53 74 M 50 71 L 56 71" stroke-width="2.8" stroke-linecap="round"/>`,
      violetFolder
    ),
    'folder-code': makeFolderSvg(
      'fldcode',
      `<path d="M 55 62 L 44 74 L 55 86 M 73 62 L 84 74 L 73 86" fill="none" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    'folder-desktop': makeFolderSvg(
      'flddesk',
      `<rect x="44" y="58" width="40" height="26" rx="4" fill="none" stroke-width="3.6"/>
       <line x1="56" y1="91" x2="72" y2="91" stroke-width="3.8" stroke-linecap="round"/>`
    ),
    'folder-cloud': makeFolderSvg(
      'fldcld',
      `<path d="M 49 86 L 79 86 C 84 86 88 82 88 77 C 88 72 84 68 79 68 C 77 61 71 57 64 57 C 56 57 50 62 49 69 C 44 70 41 74 41 78 C 41 83 44 86 49 86 Z" fill="none" stroke-width="3.6"/>`
    ),
    'folder-locked': makeFolderSvg(
      'fldlck',
      `<path d="M 56 71 L 56 65 C 56 60 60 56 64 56 C 68 56 72 60 72 65 L 72 71" fill="none" stroke-width="3.8"/>
       <rect x="50" y="71" width="28" height="20" rx="4" fill="none" stroke-width="3.6"/>`
    ),
    'folder-important': makeFolderSvg(
      'fldimp',
      `<polygon points="64,56 69,69 83,69 72,77 76,90 64,82 52,90 56,77 45,69 59,69"/>`
    ),
    'folder-network': makeFolderSvg(
      'fldnet',
      `<circle cx="64" cy="74" r="16" fill="none" stroke-width="3.4"/>
       <ellipse cx="64" cy="74" rx="7.5" ry="16" fill="none" stroke-width="2.8"/>
       <line x1="48" y1="74" x2="80" y2="74" stroke-width="2.8"/>`
    ),
    'folder-templates': makeFolderSvg(
      'fldtpl',
      `<rect x="48" y="58" width="32" height="32" rx="4" fill="none" stroke-width="3.4" stroke-dasharray="6 4"/>`
    ),
    'folder-publicshare': makeFolderSvg(
      'fldpub',
      `<circle cx="57" cy="67" r="6"/>
       <path d="M 46 89 C 46 80 51 76 57 76 C 63 76 68 80 68 89"/>
       <circle cx="75" cy="69" r="4.8"/>`
    ),
    'folder-recent': makeFolderSvg(
      'fldrec',
      `<circle cx="64" cy="74" r="16" fill="none" stroke-width="3.6"/>
       <path d="M 64 65 L 64 74 L 72 79" fill="none" stroke-width="3.6" stroke-linecap="round"/>`
    ),
    'user-trash': squircleSvg(
      'trash',
      'pearl',
      `
      <path d="M 42 40 L 86 40 L 81 97 C 80 101 77 104 72 104 L 56 104 C 51 104 48 101 47 97 Z" fill="#CBD5E1" stroke="#64748B" stroke-width="3.5" stroke-linejoin="round"/>
      <line x1="36" y1="38" x2="92" y2="38" stroke="#475569" stroke-width="6" stroke-linecap="round"/>
      <line x1="56" y1="53" x2="57" y2="91" stroke="#64748B" stroke-width="4" stroke-linecap="round"/>
      <line x1="64" y1="53" x2="64" y2="91" stroke="#64748B" stroke-width="4" stroke-linecap="round"/>
      <line x1="72" y1="53" x2="71" y2="91" stroke="#64748B" stroke-width="4" stroke-linecap="round"/>`
    ),
    'user-trash-full': squircleSvg(
      'trashfull',
      'pearl',
      `
      <path d="M 47 36 L 60 27 L 75 34 L 83 39 L 44 39 Z" fill="#94A3B8"/>
      <path d="M 42 41 L 86 41 L 81 97 C 80 101 77 104 72 104 L 56 104 C 51 104 48 101 47 97 Z" fill="#94A3B8" stroke="#475569" stroke-width="3.5" stroke-linejoin="round"/>
      <line x1="36" y1="40" x2="92" y2="40" stroke="#334155" stroke-width="6" stroke-linecap="round"/>
      <line x1="56" y1="54" x2="57" y2="91" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <line x1="64" y1="54" x2="64" y2="91" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <line x1="72" y1="54" x2="71" y2="91" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`
    ),
  };
}

function buildDeviceIcons(): Record<string, string> {
  return {
    computer: squircleSvg(
      'devpc',
      'graphite',
      `<rect x="24" y="30" width="80" height="52" rx="9" fill="#182232" stroke="#FFFFFF" stroke-width="5"/>
       <line x1="64" y1="82" x2="64" y2="96" stroke="#FFFFFF" stroke-width="6.5"/>
       <line x1="43" y1="97" x2="85" y2="97" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>`
    ),
    'computer-laptop': squircleSvg(
      'devlap',
      'graphite',
      `<rect x="29" y="34" width="70" height="46" rx="7" fill="#182232" stroke="#FFFFFF" stroke-width="5"/>
       <line x1="20" y1="88" x2="108" y2="88" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>`
    ),
    'video-display': squircleSvg(
      'devdisp',
      'indigo',
      `<rect x="24" y="32" width="80" height="52" rx="9" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/>
       <line x1="46" y1="95" x2="82" y2="95" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>`
    ),
    'drive-harddisk': squircleSvg(
      'devhdd',
      'pearl',
      `<rect x="31" y="25" width="66" height="78" rx="13" fill="#CBD5E1" stroke="#64748B" stroke-width="4"/>
       <circle cx="64" cy="56" r="18" fill="#FFFFFF" stroke="#475569" stroke-width="4.5"/>
       <circle cx="64" cy="56" r="5.5" fill="#475569"/>
       <circle cx="82" cy="89" r="4.5" fill="#1EC472"/>`
    ),
    'drive-removable-media-usb': squircleSvg(
      'devusb',
      'teal',
      `<rect x="48" y="26" width="32" height="22" rx="4" fill="#FFFFFF" fill-opacity="0.82"/>
       <rect x="42" y="46" width="44" height="54" rx="10" fill="#FFFFFF"/>
       <circle cx="64" cy="73" r="6" fill="#14B7B2"/>`
    ),
    'media-optical': squircleSvg(
      'devcd',
      'pearl',
      `<circle cx="64" cy="64" r="38" fill="#CBD5E1" stroke="#94A3B8" stroke-width="3"/>
       <path d="M 64 26 A 38 38 0 0 1 98 48 L 64 64 Z" fill="#5AD2FF" fill-opacity="0.55"/>
       <path d="M 64 102 A 38 38 0 0 1 30 80 L 64 64 Z" fill="#C874FF" fill-opacity="0.45"/>
       <circle cx="64" cy="64" r="13" fill="#FFFFFF" stroke="#64748B" stroke-width="3"/>`
    ),
    'audio-headphones': squircleSvg(
      'devhp',
      'coral',
      `<path d="M 32 68 C 32 45 46 31 64 31 C 82 31 96 45 96 68" fill="none" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>
       <rect x="26" y="64" width="15" height="29" rx="7.5" fill="#FFFFFF"/>
       <rect x="87" y="64" width="15" height="29" rx="7.5" fill="#FFFFFF"/>`
    ),
    'audio-speakers': squircleSvg(
      'devspk',
      'obsidian',
      `<rect x="37" y="25" width="54" height="78" rx="12" fill="#FFFFFF" fill-opacity="0.16" stroke="#FFFFFF" stroke-width="4.5"/>
       <circle cx="64" cy="44" r="7" fill="#FFFFFF"/>
       <circle cx="64" cy="76" r="16" fill="none" stroke="#FFFFFF" stroke-width="5.5"/>
       <circle cx="64" cy="76" r="5.5" fill="#FFFFFF"/>`
    ),
    'audio-input-microphone': squircleSvg(
      'devmic',
      'sunset',
      `<rect x="51" y="26" width="26" height="44" rx="13" fill="#FFFFFF"/>
       <path d="M 38 58 C 38 74 49 84 64 84 C 79 84 90 74 90 58" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>
       <line x1="64" y1="84" x2="64" y2="98" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>
       <line x1="48" y1="98" x2="80" y2="98" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>`
    ),
    'input-keyboard': squircleSvg(
      'devkb',
      'graphite',
      `<rect x="24" y="40" width="80" height="48" rx="10" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5"/>
       <rect x="34" y="51" width="10" height="8" rx="2" fill="#FFFFFF"/>
       <rect x="49" y="51" width="10" height="8" rx="2" fill="#FFFFFF"/>
       <rect x="64" y="51" width="10" height="8" rx="2" fill="#FFFFFF"/>
       <rect x="79" y="51" width="15" height="8" rx="2" fill="#FFFFFF"/>
       <rect x="42" y="68" width="44" height="8" rx="3" fill="#FFFFFF"/>`
    ),
    'input-mouse': squircleSvg(
      'devms',
      'pearl',
      `<rect x="43" y="27" width="42" height="74" rx="21" fill="#FFFFFF" stroke="#64748B" stroke-width="4.5"/>
       <line x1="64" y1="40" x2="64" y2="56" stroke="#2B84F6" stroke-width="6.5" stroke-linecap="round"/>`
    ),
    printer: squircleSvg(
      'devprn',
      'graphite',
      `<rect x="42" y="27" width="44" height="20" rx="4" fill="#FFFFFF" fill-opacity="0.78"/>
       <rect x="26" y="45" width="76" height="33" rx="9" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5"/>
       <rect x="42" y="67" width="44" height="29" rx="4" fill="#FFFFFF"/>`
    ),
    'camera-photo': squircleSvg(
      'devcam',
      'obsidian',
      `<path d="M 27 48 C 27 43 31 39 36 39 L 47 39 L 53 31 L 75 31 L 81 39 L 92 39 C 97 39 101 43 101 48 L 101 86 C 101 91 97 95 92 95 L 36 95 C 31 95 27 91 27 86 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5"/>
       <circle cx="64" cy="67" r="16" fill="none" stroke="#5AD2FF" stroke-width="5.5"/>
       <circle cx="64" cy="67" r="6" fill="#FFFFFF"/>`
    ),
    phone: squircleSvg(
      'devph',
      'sky',
      `<rect x="42" y="25" width="44" height="78" rx="11" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.5"/>
       <line x1="56" y1="35" x2="72" y2="35" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
       <circle cx="64" cy="91" r="4" fill="#FFFFFF"/>`
    ),
    'network-wireless': squircleSvg(
      'devwifi',
      'sky',
      `<path d="M 28 52 C 48 34 80 34 100 52" fill="none" stroke="#FFFFFF" stroke-width="6.8" stroke-linecap="round"/>
       <path d="M 40 66 C 54 54 74 54 88 66" fill="none" stroke="#FFFFFF" stroke-width="6.8" stroke-linecap="round"/>
       <path d="M 52 79 C 59 73 69 73 76 79" fill="none" stroke="#FFFFFF" stroke-width="6.8" stroke-linecap="round"/>
       <circle cx="64" cy="92" r="6.8" fill="#FFFFFF"/>`
    ),
    'network-wired': squircleSvg(
      'deveth',
      'cobalt',
      `<rect x="30" y="34" width="68" height="44" rx="9" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.2"/>
       <line x1="46" y1="34" x2="46" y2="50" stroke="#FFFFFF" stroke-width="4.5"/>
       <line x1="58" y1="34" x2="58" y2="50" stroke="#FFFFFF" stroke-width="4.5"/>
       <line x1="70" y1="34" x2="70" y2="50" stroke="#FFFFFF" stroke-width="4.5"/>
       <line x1="82" y1="34" x2="82" y2="50" stroke="#FFFFFF" stroke-width="4.5"/>
       <line x1="64" y1="78" x2="64" y2="98" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>`
    ),
    battery: squircleSvg(
      'devbat',
      'emerald',
      `<rect x="26" y="42" width="68" height="44" rx="10" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.5"/>
       <rect x="96" y="55" width="8" height="18" rx="3" fill="#FFFFFF"/>
       <rect x="34" y="50" width="44" height="28" rx="5" fill="#FFFFFF"/>`
    ),
  };
}

function buildMimetypeIcons(): Record<string, string> {
  return {
    'application-pdf': makeMimeSvg(
      'mpdf',
      '#FF6B6B',
      '#D6243C',
      `<path d="M 52 40 L 70 40 L 70 74 L 61 65 L 52 74 Z"/>
       <line x1="40" y1="84" x2="88" y2="84" stroke-width="5" stroke-linecap="round"/>`
    ),
    'text-plain': makeMimeSvg(
      'mtxt',
      '#6495FF',
      '#2B6CF6',
      `<line x1="40" y1="48" x2="84" y2="48" stroke-width="5.5" stroke-linecap="round"/>
       <line x1="40" y1="63" x2="84" y2="63" stroke-width="5.5" stroke-linecap="round"/>
       <line x1="40" y1="78" x2="68" y2="78" stroke-width="5.5" stroke-linecap="round"/>`
    ),
    'text-x-script': makeMimeSvg(
      'msh',
      '#5EE8A2',
      '#0F9E58',
      `<path d="M 42 52 L 58 64 L 42 76" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
       <line x1="63" y1="77" x2="84" y2="77" stroke-width="6" stroke-linecap="round"/>`
    ),
    'text-html': makeMimeSvg(
      'mhtml',
      '#FFB347',
      '#E65A1A',
      `<path d="M 52 50 L 38 64 L 52 78 M 76 50 L 90 64 L 76 78" fill="none" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/>
       <line x1="68" y1="47" x2="60" y2="81" stroke-width="5" stroke-linecap="round"/>`
    ),
    'application-json': makeMimeSvg(
      'mjson',
      '#9183FF',
      '#553FD9',
      `<path d="M 50 45 C 43 45 43 52 43 57 C 43 62 37 64 37 64 C 37 64 43 66 43 71 C 43 76 43 83 50 83" fill="none" stroke-width="5.2" stroke-linecap="round"/>
       <path d="M 78 45 C 85 45 85 52 85 57 C 85 62 91 64 91 64 C 91 64 85 66 85 71 C 85 76 85 83 78 83" fill="none" stroke-width="5.2" stroke-linecap="round"/>
       <circle cx="64" cy="64" r="5"/>`
    ),
    'application-x-archive': makeMimeSvg(
      'mzip',
      '#FFCA52',
      '#C97A10',
      `<rect x="57" y="42" width="14" height="8" rx="2"/>
       <rect x="57" y="55" width="14" height="8" rx="2"/>
       <rect x="53" y="68" width="22" height="20" rx="5"/>`
    ),
    'image-x-generic': makeMimeSvg(
      'mimg',
      '#52E8DF',
      '#0E9E9C',
      `<circle cx="50" cy="52" r="6"/>
       <path d="M 38 84 L 56 63 L 69 75 L 77 67 L 90 84 Z"/>`
    ),
    'audio-x-generic': makeMimeSvg(
      'maud',
      '#FF70C2',
      '#C7227A',
      `<path d="M 56 80 L 56 48 L 80 43 L 80 73" fill="none" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
       <ellipse cx="49" cy="81" rx="7.5" ry="5.5"/>
       <ellipse cx="73" cy="75" rx="7.5" ry="5.5"/>`
    ),
    'video-x-generic': makeMimeSvg(
      'mvid',
      '#C874FF',
      '#782CE0',
      `<circle cx="64" cy="64" r="22" fill="none" stroke-width="5"/>
       <polygon points="58,53 58,75 76,64"/>`
    ),
    'application-vnd.ms-excel': makeMimeSvg(
      'mxls',
      '#5EE8A2',
      '#0E914E',
      `<rect x="40" y="46" width="48" height="38" rx="5" fill="none" stroke-width="4.5"/>
       <line x1="40" y1="59" x2="88" y2="59" stroke-width="4"/>
       <line x1="40" y1="71" x2="88" y2="71" stroke-width="4"/>
       <line x1="58" y1="46" x2="58" y2="84" stroke-width="4"/>`
    ),
    'application-vnd.ms-powerpoint': makeMimeSvg(
      'mppt',
      '#FFB954',
      '#E0551B',
      `<rect x="44" y="64" width="9" height="19" rx="2"/>
       <rect x="59" y="54" width="9" height="29" rx="2"/>
       <rect x="74" y="45" width="9" height="38" rx="2"/>`
    ),
    'application-msword': makeMimeSvg(
      'mdoc',
      '#5AD2FF',
      '#1C64DB',
      `<line x1="40" y1="48" x2="84" y2="48" stroke-width="5.5" stroke-linecap="round"/>
       <line x1="40" y1="62" x2="84" y2="62" stroke-width="5.5" stroke-linecap="round"/>
       <line x1="40" y1="76" x2="74" y2="76" stroke-width="5.5" stroke-linecap="round"/>`
    ),
    'application-x-executable': makeMimeSvg(
      'mexe',
      '#6D788A',
      '#303846',
      `<circle cx="64" cy="64" r="17" fill="none" stroke-width="6.5" stroke-dasharray="7.5 6.2"/>
       <circle cx="64" cy="64" r="6"/>`
    ),
    'application-x-cd-image': makeMimeSvg(
      'miso',
      '#9183FF',
      '#4A38C2',
      `<circle cx="64" cy="64" r="22" fill="none" stroke-width="6"/>
       <circle cx="64" cy="64" r="6"/>`
    ),
  };
}

/** Complete 80+ KDE Plasma 6 System Settings (KCM) icons — pure symbols, zero letters */
function buildSystemSettingsIcons(): Record<string, string> {
  const mk = (id: string, pal: keyof typeof PAL, glyph: string) => squircleSvg(id, pal, glyph);

  const gTheme = `<circle cx="64" cy="48" r="21" fill="#FFFFFF" fill-opacity="0.88"/><circle cx="49" cy="75" r="21" fill="#FFFFFF" fill-opacity="0.58"/><circle cx="79" cy="75" r="21" fill="#FFFFFF" fill-opacity="0.36"/>`;
  const gWin = `<rect x="27" y="34" width="74" height="60" rx="10" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/><line x1="27" y1="51" x2="101" y2="51" stroke="#FFFFFF" stroke-width="4.5"/><circle cx="38" cy="42.5" r="3.2" fill="#FFFFFF"/><circle cx="48" cy="42.5" r="3.2" fill="#FFFFFF"/><circle cx="58" cy="42.5" r="3.2" fill="#FFFFFF"/>`;
  const gPalette = `<path d="M 64 29 C 44 29 29 44 29 63 C 29 82 44 96 63 96 C 70 96 74 91 74 86 C 74 82 71 79 71 76 C 71 73 74 70 78 70 L 85 70 C 93 70 99 64 99 56 C 99 40 83 29 64 29 Z" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.2"/><circle cx="46" cy="56" r="5" fill="#FFFFFF"/><circle cx="58" cy="44" r="5" fill="#FFFFFF"/><circle cx="75" cy="45" r="5" fill="#FFFFFF"/><circle cx="84" cy="56" r="5" fill="#FFFFFF"/>`;
  const gFont = `<path d="M 64 28 L 88 94 L 64 80 L 40 94 Z" fill="#FFFFFF" fill-opacity="0.25" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round"/><line x1="64" y1="28" x2="64" y2="62" stroke="#FFFFFF" stroke-width="4.5"/><circle cx="64" cy="64" r="5.5" fill="#FFFFFF"/>`;
  const gIcons = `<rect x="33" y="33" width="26" height="26" rx="7" fill="#FFFFFF"/><rect x="69" y="33" width="26" height="26" rx="7" fill="#FFFFFF" fill-opacity="0.72"/><rect x="33" y="69" width="26" height="26" rx="7" fill="#FFFFFF" fill-opacity="0.72"/><rect x="69" y="69" width="26" height="26" rx="7" fill="#FFFFFF"/>`;
  const gCursor = `<polygon points="41,28 41,96 58,79 71,100 82,94 69,73 92,73" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="3" stroke-linejoin="round"/>`;
  const gWall = `<rect x="27" y="34" width="74" height="60" rx="11" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="5.2"/><circle cx="46" cy="52" r="6.5" fill="#FFFFFF"/><path d="M 33 87 L 55 62 L 70 76 L 81 65 L 95 87 Z" fill="#FFFFFF"/>`;
  const gSplash = `<path d="M 64 25 L 74 53 L 102 64 L 74 75 L 64 103 L 54 75 L 26 64 L 54 53 Z" fill="#FFFFFF"/>`;
  const gDisplay = `<rect x="26" y="33" width="76" height="50" rx="9" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.5"/><line x1="64" y1="83" x2="64" y2="95" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/><line x1="44" y1="96" x2="84" y2="96" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>`;
  const gNight = `<path d="M 79 34 C 60 36 47 52 50 71 C 53 86 68 96 84 93 C 64 100 41 88 36 67 C 31 46 47 26 69 27 C 73 27 76 30 79 34 Z" fill="#FFFFFF"/>`;
  const gSound = `<path d="M 32 52 L 48 52 L 68 35 L 68 93 L 48 76 L 32 76 Z" fill="#FFFFFF"/><path d="M 79 49 C 88 56 88 72 79 79 M 88 39 C 102 52 102 76 88 89" fill="none" stroke="#FFFFFF" stroke-width="5.8" stroke-linecap="round"/>`;
  const gBell = `<path d="M 64 28 C 50 28 41 38 41 52 L 41 72 L 33 82 L 95 82 L 87 72 L 87 52 C 87 38 78 28 64 28 Z" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round"/><path d="M 55 86 C 57 93 71 93 73 86" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>`;
  const gAccess = `<circle cx="64" cy="36" r="8" fill="#FFFFFF"/><path d="M 36 52 L 92 52 M 64 52 L 64 74 M 64 74 L 48 96 M 64 74 L 80 96" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const gGlobe = `<circle cx="64" cy="64" r="32" fill="none" stroke="#FFFFFF" stroke-width="5.5"/><ellipse cx="64" cy="64" rx="15" ry="32" fill="none" stroke="#FFFFFF" stroke-width="4.5"/><line x1="33" y1="53" x2="95" y2="53" stroke="#FFFFFF" stroke-width="4.2"/><line x1="33" y1="75" x2="95" y2="75" stroke="#FFFFFF" stroke-width="4.2"/>`;
  const gKeyb = `<rect x="25" y="40" width="78" height="48" rx="10" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/><rect x="35" y="51" width="9" height="8" rx="2" fill="#FFFFFF"/><rect x="49" y="51" width="9" height="8" rx="2" fill="#FFFFFF"/><rect x="63" y="51" width="9" height="8" rx="2" fill="#FFFFFF"/><rect x="77" y="51" width="16" height="8" rx="2" fill="#FFFFFF"/><rect x="43" y="68" width="42" height="8" rx="3" fill="#FFFFFF"/>`;
  const gMouse = `<rect x="44" y="29" width="40" height="70" rx="20" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.5"/><line x1="64" y1="42" x2="64" y2="57" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/>`;
  const gTouch = `<rect x="27" y="34" width="74" height="60" rx="10" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/><line x1="27" y1="74" x2="101" y2="74" stroke="#FFFFFF" stroke-width="4.5"/><line x1="64" y1="74" x2="64" y2="94" stroke="#FFFFFF" stroke-width="4.5"/>`;
  const gDesk = `<rect x="26" y="34" width="33" height="26" rx="6" fill="#FFFFFF"/><rect x="69" y="34" width="33" height="26" rx="6" fill="#FFFFFF" fill-opacity="0.58"/><rect x="26" y="68" width="33" height="26" rx="6" fill="#FFFFFF" fill-opacity="0.58"/><rect x="69" y="68" width="33" height="26" rx="6" fill="#FFFFFF" fill-opacity="0.82"/>`;
  const gLock = `<path d="M 46 56 L 46 44 C 46 34 54 27 64 27 C 74 27 82 34 82 44 L 82 56" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><rect x="35" y="56" width="58" height="42" rx="10" fill="#FFFFFF" fill-opacity="0.25" stroke="#FFFFFF" stroke-width="5.5"/><circle cx="64" cy="74" r="5.5" fill="#FFFFFF"/><line x1="64" y1="79" x2="64" y2="88" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`;
  const gUser = `<circle cx="64" cy="46" r="15" fill="#FFFFFF"/><path d="M 35 94 C 35 76 48 67 64 67 C 80 67 93 76 93 94" fill="#FFFFFF" fill-opacity="0.88"/>`;
  const gKey = `<circle cx="48" cy="54" r="15" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.8"/><path d="M 60 65 L 92 94 M 78 81 L 87 72 M 86 89 L 95 80" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round"/>`;
  const gSearch = `<circle cx="57" cy="57" r="22" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="6.5"/><line x1="74" y1="74" x2="95" y2="95" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round"/>`;
  const gShield = `<path d="M 64 26 L 94 37 L 91 66 C 89 83 78 93 64 101 C 50 93 39 83 37 66 L 34 37 Z" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round"/><path d="M 51 64 L 60 73 L 79 52" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const gCloud = `<path d="M 38 84 L 88 84 C 96 84 102 78 102 70 C 102 62 96 56 88 56 C 86 44 76 36 64 36 C 51 36 41 45 39 58 C 31 59 26 65 26 72 C 26 79 31 84 38 84 Z" fill="#FFFFFF" fill-opacity="0.26" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round"/>`;
  const gPower = `<polygon points="70,25 40,67 62,67 56,103 88,58 66,58" fill="#FFFFFF"/>`;
  const gWifi = `<path d="M 28 52 C 48 34 80 34 100 52" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><path d="M 40 66 C 54 54 74 54 88 66" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><path d="M 52 79 C 59 73 69 73 76 79" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><circle cx="64" cy="92" r="6.5" fill="#FFFFFF"/>`;
  const gBt = `<polyline points="46,46 82,78 64,96 64,32 82,50 46,82" fill="none" stroke="#FFFFFF" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const gClock = `<circle cx="64" cy="64" r="33" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="5.5"/><path d="M 64 42 L 64 64 L 82 74" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="64" r="4.5" fill="#FFFFFF"/>`;
  const gUpdate = `<path d="M 41 53 A 26 26 0 0 1 88 49" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><polyline points="88,35 89,50 74,49" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 87 75 A 26 26 0 0 1 40 79" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><polyline points="40,93 39,78 54,79" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const gGear = `<circle cx="64" cy="64" r="24" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-dasharray="10 8.85"/><circle cx="64" cy="64" r="14" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/><circle cx="64" cy="64" r="5" fill="#FFFFFF"/>`;
  const gInfo = `<circle cx="64" cy="64" r="32" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.5"/><circle cx="64" cy="47" r="4.8" fill="#FFFFFF"/><line x1="64" y1="59" x2="64" y2="83" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/>`;
  const gMonitor = `<rect x="26" y="34" width="76" height="60" rx="10" fill="#FFFFFF" fill-opacity="0.18" stroke="#FFFFFF" stroke-width="5"/><polyline points="32,70 47,70 55,48 66,81 75,58 83,70 96,70" fill="none" stroke="#FFFFFF" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  const gDisk = `<rect x="33" y="28" width="62" height="72" rx="10" fill="#FFFFFF" fill-opacity="0.2" stroke="#FFFFFF" stroke-width="5.2"/><circle cx="64" cy="56" r="15" fill="none" stroke="#FFFFFF" stroke-width="5"/><circle cx="64" cy="56" r="4.5" fill="#FFFFFF"/><line x1="46" y1="84" x2="82" y2="84" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>`;
  const gBackup = `<path d="M 38 64 A 26 26 0 1 1 46 83" fill="none" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round"/><polyline points="29,56 38,67 50,58" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M 64 49 L 64 64 L 75 71" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>`;
  const gPlugin = `<path d="M 38 44 L 54 44 C 54 36 74 36 74 44 L 86 44 L 86 58 C 95 58 95 76 86 76 L 86 90 L 38 90 Z" fill="#FFFFFF" fill-opacity="0.25" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round"/>`;
  const gPrinter = `<rect x="42" y="28" width="44" height="20" rx="4" fill="#FFFFFF" fill-opacity="0.72"/><rect x="27" y="46" width="74" height="32" rx="9" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.2"/><rect x="42" y="68" width="44" height="28" rx="4" fill="#FFFFFF"/>`;
  const gCamera = `<path d="M 28 48 C 28 43 32 40 37 40 L 47 40 L 53 32 L 75 32 L 81 40 L 91 40 C 96 40 100 43 100 48 L 100 86 C 100 91 96 95 91 95 L 37 95 C 32 95 28 91 28 86 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.2"/><circle cx="64" cy="67" r="15" fill="none" stroke="#FFFFFF" stroke-width="5.5"/>`;
  const gPhone = `<rect x="42" y="26" width="44" height="76" rx="10" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.5"/><line x1="56" y1="35" x2="72" y2="35" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/><circle cx="64" cy="91" r="3.8" fill="#FFFFFF"/>`;
  const gGame = `<path d="M 36 48 L 92 48 C 101 48 106 60 103 77 C 101 87 92 90 85 81 L 78 73 L 50 73 L 43 81 C 36 90 27 87 25 77 C 22 60 27 48 36 48 Z" fill="#FFFFFF" fill-opacity="0.24" stroke="#FFFFFF" stroke-width="5.5"/><path d="M 44 55 L 44 69 M 37 62 L 51 62" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/><circle cx="84" cy="58" r="3.6" fill="#FFFFFF"/><circle cx="77" cy="65" r="3.6" fill="#FFFFFF"/>`;
  const gBrush = `<path d="M 86 30 L 98 42 L 58 82 L 46 70 Z" fill="#FFFFFF"/><path d="M 46 70 C 37 73 32 82 31 96 C 45 95 54 90 58 82 Z" fill="#FFFFFF" fill-opacity="0.78"/>`;
  const gDoc = `<path d="M 38 26 L 73 26 L 90 43 L 90 100 L 38 100 Z" fill="#FFFFFF" fill-opacity="0.22" stroke="#FFFFFF" stroke-width="5.2" stroke-linejoin="round"/><polyline points="73,26 73,43 90,43" fill="none" stroke="#FFFFFF" stroke-width="4.8"/><line x1="49" y1="59" x2="79" y2="59" stroke="#FFFFFF" stroke-width="4.8" stroke-linecap="round"/><line x1="49" y1="73" x2="79" y2="73" stroke="#FFFFFF" stroke-width="4.8" stroke-linecap="round"/>`;

  const entries: Array<[string, keyof typeof PAL, string]> = [
    ['preferences-desktop-theme-global', 'violet', gTheme],
    ['preferences-desktop-theme', 'violet', gTheme],
    ['preferences-desktop-theme-applications', 'sky', gWin],
    ['preferences-desktop-theme-windowdecorations', 'cobalt', gWin],
    ['preferences-desktop-color', 'coral', gPalette],
    ['preferences-desktop-font', 'graphite', gFont],
    ['preferences-desktop-icons', 'indigo', gIcons],
    ['preferences-desktop-cursors', 'obsidian', gCursor],
    ['preferences-desktop-wallpaper', 'teal', gWall],
    ['preferences-desktop-plasma', 'violet', gTheme],
    ['preferences-desktop-plasma-theme', 'violet', gTheme],
    ['preferences-desktop-splash', 'indigo', gSplash],
    ['preferences-desktop-launch-feedback', 'sky', gSplash],
    ['preferences-desktop-effects', 'magenta', gSplash],
    ['preferences-desktop-display', 'indigo', gDisplay],
    ['preferences-desktop-display-color', 'coral', gPalette],
    ['preferences-desktop-display-nightcolor', 'amber', gNight],
    ['preferences-desktop-display-randr', 'indigo', gDisplay],
    ['preferences-desktop-sound', 'coral', gSound],
    ['preferences-desktop-notification', 'sunset', gBell],
    ['preferences-desktop-notification-bell', 'amber', gBell],
    ['preferences-desktop-accessibility', 'cobalt', gAccess],
    ['preferences-desktop-locale', 'sky', gGlobe],
    ['preferences-desktop-keyboard', 'graphite', gKeyb],
    ['preferences-desktop-keyboard-shortcuts', 'cobalt', gKeyb],
    ['preferences-desktop-mouse', 'graphite', gMouse],
    ['preferences-desktop-touchpad', 'graphite', gTouch],
    ['preferences-desktop-gestures-touch', 'teal', gTouch],
    ['preferences-desktop-gestures-screenedges', 'sky', gWin],
    ['preferences-desktop-gaming', 'violet', gGame],
    ['preferences-desktop-tablet', 'magenta', gBrush],
    ['preferences-desktop-virtual-desktops', 'indigo', gDesk],
    ['preferences-desktop-activities', 'teal', gDesk],
    ['preferences-desktop-screensaver', 'obsidian', gLock],
    ['preferences-desktop-user', 'sky', gUser],
    ['preferences-desktop-user-password', 'amber', gKey],
    ['preferences-desktop-default-applications', 'cobalt', gIcons],
    ['preferences-desktop-filetype-association', 'sky', gDoc],
    ['preferences-desktop-baloo', 'cobalt', gSearch],
    ['preferences-desktop-search', 'cobalt', gSearch],
    ['preferences-desktop-cryptography', 'emerald', gShield],
    ['preferences-desktop-online-accounts', 'sky', gCloud],
    ['preferences-system-windows', 'sky', gWin],
    ['preferences-system-windows-actions', 'cobalt', gWin],
    ['preferences-system-windows-move', 'sky', gWin],
    ['preferences-system-windows-effect-blur', 'violet', gTheme],
    ['preferences-system-windows-effect-presentwindows', 'indigo', gDesk],
    ['preferences-system-window-rules', 'cobalt', gWin],
    ['preferences-system-session-services', 'graphite', gGear],
    ['preferences-system-startup', 'emerald', gPower],
    ['preferences-system-login', 'obsidian', gLock],
    ['preferences-system-power-management', 'emerald', gPower],
    ['preferences-system-network', 'sky', gWifi],
    ['preferences-system-network-proxy', 'cobalt', gGlobe],
    ['preferences-system-network-share', 'teal', gCloud],
    ['preferences-system-firewall', 'coral', gShield],
    ['preferences-security-firewall', 'coral', gShield],
    ['preferences-system-bluetooth', 'cobalt', gBt],
    ['preferences-system-time', 'obsidian', gClock],
    ['preferences-system-search', 'cobalt', gSearch],
    ['preferences-system-backup', 'teal', gBackup],
    ['preferences-system-users', 'sky', gUser],
    ['preferences-system-privacy', 'emerald', gShield],
    ['preferences-system-updates', 'sky', gUpdate],
    ['preferences-system-services', 'graphite', gGear],
    ['preferences-system-performance', 'obsidian', gMonitor],
    ['preferences-system-linux', 'cobalt', gInfo],
    ['preferences-kde-connect', 'teal', gPhone],
    ['preferences-kwallet', 'amber', gKey],
    ['preferences-other', 'graphite', gGear],
    ['preferences-plugin', 'violet', gPlugin],
    ['preferences-devices-printer', 'graphite', gPrinter],
    ['preferences-devices-camera', 'obsidian', gCamera],
    ['preferences-devices-drive-harddisk', 'graphite', gDisk],
    ['system-software-update', 'sky', gUpdate],
    ['system-users', 'sky', gUser],
    ['help-about', 'cobalt', gInfo],
    ['security-high', 'emerald', gShield],
    ['dialog-password', 'amber', gKey],
    ['clock', 'obsidian', gClock],
    ['preferences-system', 'graphite', gGear],
  ];

  const out: Record<string, string> = {};
  entries.forEach(([name, pal, glyph], i) => {
    out[name] = mk(`kcm${i}`, pal, glyph);
  });
  return out;
}

/** ALL-WHITE System Tray Icons (#FFFFFF monochrome, 22x22, zero letters) */
function buildWhiteStatusTrayIcons(): Record<string, string> {
  const wifi = (bars: number, off = false) =>
    makeWhiteTraySvg(`
      <path d="M 2.5 8 C 7.2 3.8 14.8 3.8 19.5 8" fill="none" stroke="#FFFFFF" stroke-opacity="${bars >= 4 ? '1' : '0.26'}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M 5.3 11.2 C 8.5 8.4 13.5 8.4 16.7 11.2" fill="none" stroke="#FFFFFF" stroke-opacity="${bars >= 3 ? '1' : '0.26'}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M 8.2 14.4 C 9.8 13 12.2 13 13.8 14.4" fill="none" stroke="#FFFFFF" stroke-opacity="${bars >= 2 ? '1' : '0.26'}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="11" cy="17.5" r="1.6" fill="#FFFFFF" fill-opacity="${bars >= 1 ? '1' : '0.3'}"/>
      ${off ? '<line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round"/>' : ''}
    `);

  const vol = (level: number) =>
    makeWhiteTraySvg(`
      <path d="M 2.5 8.5 L 6.2 8.5 L 10.8 4.5 L 10.8 17.5 L 6.2 13.5 L 2.5 13.5 Z" fill="#FFFFFF"/>
      ${
        level === 0
          ? '<path d="M 14 8.2 L 19.2 13.8 M 19.2 8.2 L 14 13.8" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>'
          : `
      <path d="M 13.5 8.2 C 15.2 9.7 15.2 12.3 13.5 13.8" fill="none" stroke="#FFFFFF" stroke-opacity="${level >= 1 ? '1' : '0.25'}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M 15.8 6 C 18.6 8.8 18.6 13.2 15.8 16" fill="none" stroke="#FFFFFF" stroke-opacity="${level >= 2 ? '1' : '0.25'}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M 18 4 C 21.4 7.8 21.4 14.2 18 18" fill="none" stroke="#FFFFFF" stroke-opacity="${level >= 3 ? '1' : '0.25'}" stroke-width="1.6" stroke-linecap="round"/>`
      }
    `);

  const bat = (pct: number, charging = false) => {
    const fillW = Math.max(0, Math.round((pct / 100) * 11));
    return makeWhiteTraySvg(`
      <rect x="2.5" y="6" width="15" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>
      <rect x="18.2" y="8.8" width="1.8" height="4.4" rx="0.8" fill="#FFFFFF"/>
      ${fillW > 0 ? `<rect x="4.5" y="8" width="${fillW}" height="6" rx="1" fill="#FFFFFF"/>` : ''}
      ${charging ? '<polygon points="11.2,4.5 7.5,11.5 10.3,11.5 9.6,17.5 13.8,10.2 10.9,10.2" fill="#FFFFFF" stroke="#000000" stroke-opacity="0.35" stroke-width="0.6"/>' : ''}
    `);
  };

  return {
    // Wi-Fi
    'network-wireless-connected-100': wifi(4),
    'network-wireless-connected-75': wifi(3),
    'network-wireless-connected-50': wifi(2),
    'network-wireless-connected-25': wifi(1),
    'network-wireless-connected-00': wifi(0),
    'network-wireless-signal-excellent': wifi(4),
    'network-wireless-signal-good': wifi(3),
    'network-wireless-signal-ok': wifi(2),
    'network-wireless-signal-low': wifi(1),
    'network-wireless-signal-none': wifi(0),
    'network-wireless-offline': wifi(0, true),
    'network-wireless-acquiring': wifi(2),

    // Wired & VPN
    'network-wired-activated': makeWhiteTraySvg(`
      <rect x="3.5" y="4.5" width="15" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <line x1="7" y1="4.5" x2="7" y2="8.5" stroke="#FFFFFF" stroke-width="1.5"/>
      <line x1="11" y1="4.5" x2="11" y2="8.5" stroke="#FFFFFF" stroke-width="1.5"/>
      <line x1="15" y1="4.5" x2="15" y2="8.5" stroke="#FFFFFF" stroke-width="1.5"/>
      <line x1="11" y1="14.5" x2="11" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),
    'network-wired-unavailable': makeWhiteTraySvg(`
      <rect x="3.5" y="4.5" width="15" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.7"/>
      <line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),
    'network-vpn': makeWhiteTraySvg(`
      <path d="M 11 3 L 17.5 5.4 L 16.8 11.8 C 16.4 15.2 14 17.5 11 19 C 8 17.5 5.6 15.2 5.2 11.8 L 4.5 5.4 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/>
      <rect x="8.3" y="10.2" width="5.4" height="4.4" rx="1" fill="#FFFFFF"/>
      <path d="M 9.3 10.2 L 9.3 8.8 C 9.3 7.8 10.1 7.2 11 7.2 C 11.9 7.2 12.7 7.8 12.7 8.8 L 12.7 10.2" fill="none" stroke="#FFFFFF" stroke-width="1.4"/>
    `),

    // Bluetooth
    'bluetooth-active': makeWhiteTraySvg(`
      <polyline points="7,7.2 15,14.5 11,18.5 11,3.5 15,7.5 7,14.8" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    'bluetooth-paired': makeWhiteTraySvg(`
      <polyline points="7,7.2 15,14.5 11,18.5 11,3.5 15,7.5 7,14.8" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="4.5" cy="11" r="1.2" fill="#FFFFFF"/>
      <circle cx="17.5" cy="11" r="1.2" fill="#FFFFFF"/>
    `),
    'bluetooth-disabled': makeWhiteTraySvg(`
      <polyline points="7,7.2 15,14.5 11,18.5 11,3.5 15,7.5 7,14.8" fill="none" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),

    // Volume & Microphone
    'audio-volume-high': vol(3),
    'audio-volume-medium': vol(2),
    'audio-volume-low': vol(1),
    'audio-volume-muted': vol(0),
    'audio-input-microphone-high': makeWhiteTraySvg(`
      <rect x="8.2" y="3.5" width="5.6" height="9" rx="2.8" fill="#FFFFFF"/>
      <path d="M 5.5 10.5 C 5.5 13.6 7.8 15.6 11 15.6 C 14.2 15.6 16.5 13.6 16.5 10.5" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="11" y1="15.6" x2="11" y2="18.8" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="8" y1="18.8" x2="14" y2="18.8" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
    `),
    'audio-input-microphone-muted': makeWhiteTraySvg(`
      <rect x="8.2" y="3.5" width="5.6" height="9" rx="2.8" fill="#FFFFFF" fill-opacity="0.4"/>
      <path d="M 5.5 10.5 C 5.5 13.6 7.8 15.6 11 15.6 C 14.2 15.6 16.5 13.6 16.5 10.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),

    // Battery
    'battery-full': bat(100),
    'battery-good': bat(75),
    'battery-low': bat(35),
    'battery-caution': bat(15),
    'battery-empty': bat(0),
    'battery-charging': bat(70, true),
    'battery-full-charging': bat(100, true),
    'battery-missing': makeWhiteTraySvg(`
      <rect x="2.5" y="6" width="15" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.6"/>
      <rect x="18.2" y="8.8" width="1.8" height="4.4" rx="0.8" fill="#FFFFFF" fill-opacity="0.45"/>
      <line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),

    // Plasma Tray Applets (Notifications, Clipboard, Brightness, Night Light, Updates, KDE Connect, Keyboard, Power, Media)
    notifications: makeWhiteTraySvg(`
      <path d="M 11 3.5 C 8 3.5 6 5.6 6 8.6 L 6 13 L 4.2 15.2 L 17.8 15.2 L 16 13 L 16 8.6 C 16 5.6 14 3.5 11 3.5 Z" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M 9.2 16.4 C 9.6 18.2 12.4 18.2 12.8 16.4" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>
    `),
    'notifications-disabled': makeWhiteTraySvg(`
      <path d="M 11 3.5 C 8 3.5 6 5.6 6 8.6 L 6 13 L 4.2 15.2 L 17.8 15.2 L 16 13 L 16 8.6 C 16 5.6 14 3.5 11 3.5 Z" fill="none" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="1.7" stroke-linejoin="round"/>
      <line x1="3.5" y1="3.5" x2="18.5" y2="18.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
    `),
    klipper: makeWhiteTraySvg(`
      <rect x="5" y="4.5" width="12" height="14.5" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <rect x="8" y="3" width="6" height="3" rx="1" fill="#FFFFFF"/>
      <line x1="7.8" y1="10" x2="14.2" y2="10" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="7.8" y1="13.5" x2="12.5" y2="13.5" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round"/>
    `),
    'display-brightness-high': makeWhiteTraySvg(`
      <circle cx="11" cy="11" r="4" fill="#FFFFFF"/>
      <path d="M 11 2.8 L 11 4.8 M 11 17.2 L 11 19.2 M 2.8 11 L 4.8 11 M 17.2 11 L 19.2 11 M 5.2 5.2 L 6.6 6.6 M 15.4 15.4 L 16.8 16.8 M 16.8 5.2 L 15.4 6.6 M 6.6 15.4 L 5.2 16.8" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
    `),
    'redshift-status-on': makeWhiteTraySvg(`
      <path d="M 14.5 4.2 C 10.4 4.6 7.8 8 8.4 12.1 C 9 15.4 12.2 17.5 15.6 16.8 C 11.4 18.4 6.4 15.8 5.3 11.4 C 4.2 6.8 7.6 2.8 12.2 3 C 13.1 3 13.9 3.5 14.5 4.2 Z" fill="#FFFFFF"/>
    `),
    'update-none': makeWhiteTraySvg(`
      <path d="M 5.6 8.5 A 6.2 6.2 0 0 1 16.6 7.6" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
      <polyline points="16.5,4.2 16.8,7.9 13.2,7.6" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 16.4 13.5 A 6.2 6.2 0 0 1 5.4 14.4" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>
      <polyline points="5.5,17.8 5.2,14.1 8.8,14.4" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    'update-high': makeWhiteTraySvg(`
      <path d="M 11 17.5 L 11 5.5 M 6.8 9.6 L 11 5.2 L 15.2 9.6" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="16.8" cy="5.2" r="2" fill="#FFFFFF"/>
    `),
    'kdeconnect-tray': makeWhiteTraySvg(`
      <rect x="6.5" y="3" width="9" height="16" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <circle cx="11" cy="16.2" r="1" fill="#FFFFFF"/>
    `),
    'input-keyboard-virtual': makeWhiteTraySvg(`
      <rect x="3" y="6" width="16" height="10" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>
      <circle cx="6.5" cy="9.2" r="1" fill="#FFFFFF"/>
      <circle cx="11" cy="9.2" r="1" fill="#FFFFFF"/>
      <circle cx="15.5" cy="9.2" r="1" fill="#FFFFFF"/>
      <line x1="7" y1="13" x2="15" y2="13" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/>
    `),
    'airplane-mode': makeWhiteTraySvg(`
      <path d="M 11 3 L 12.8 9 L 18.5 11.5 L 18.5 13.2 L 12.8 12.2 L 12.8 16.5 L 15.2 18 L 15.2 19.2 L 11 18.2 L 6.8 19.2 L 6.8 18 L 9.2 16.5 L 9.2 12.2 L 3.5 13.2 L 3.5 11.5 L 9.2 9 Z" fill="#FFFFFF"/>
    `),
    'system-lock-screen': makeWhiteTraySvg(`
      <path d="M 7.5 10 L 7.5 7.5 C 7.5 5.4 9 4 11 4 C 13 4 14.5 5.4 14.5 7.5 L 14.5 10" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <rect x="5.5" y="10" width="11" height="8.5" rx="2" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <circle cx="11" cy="14.2" r="1.3" fill="#FFFFFF"/>
    `),
    'system-shutdown': makeWhiteTraySvg(`
      <path d="M 7.2 6.2 A 6.5 6.5 0 1 0 14.8 6.2" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="11" y1="3.2" x2="11" y2="10.2" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round"/>
    `),
    'media-playback-playing': makeWhiteTraySvg(`
      <polygon points="7,5 7,17 17,11" fill="#FFFFFF"/>
    `),
    'media-playback-paused': makeWhiteTraySvg(`
      <rect x="6" y="5" width="3.5" height="12" rx="1" fill="#FFFFFF"/>
      <rect x="12.5" y="5" width="3.5" height="12" rx="1" fill="#FFFFFF"/>
    `),
    'media-record': makeWhiteTraySvg(`
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="#FFFFFF" stroke-width="1.7"/>
      <circle cx="11" cy="11" r="3.2" fill="#FFFFFF"/>
    `),
  };
}

const APP_ALIASES: Record<string, string[]> = {
  'alpine-sur-logo': ['start-here-kde', 'start-here-kde-plasma', 'start-here', 'distributor-logo'],
  dolphin: ['org.kde.dolphin', 'system-file-manager', 'nautilus', 'thunar', 'nemo'],
  konsole: ['org.kde.konsole', 'utilities-terminal', 'terminal', 'alacritty', 'kitty'],
  firefox: ['firefox-esr', 'firefox-developer-edition', 'org.mozilla.firefox', 'web-browser'],
  'brave-browser': ['brave', 'brave-desktop', 'com.brave.Browser'],
  'google-chrome': ['google-chrome-stable', 'chromium', 'chromium-browser'],
  aegis: ['aegis-browser', 'goshawk-aegis'],
  systemsettings: ['org.kde.systemsettings', 'preferences-system', 'goshawk-settings', 'apexos-control-centre'],
  discover: ['org.kde.discover', 'plasmadiscover', 'condor', 'goshawk-store', 'system-software-install'],
  steam: ['steam-native', 'com.valvesoftware.Steam'],
  lutris: ['net.lutris.Lutris'],
  heroic: ['com.heroicgameslauncher.hgl', 'heroic-games-launcher'],
  code: ['vscode', 'visual-studio-code', 'code-oss', 'com.visualstudio.code'],
  discord: ['com.discordapp.Discord', 'discord-canary', 'discord-ptb', 'vesktop'],
  telegram: ['telegram-desktop', 'org.telegram.desktop'],
  signal: ['signal-desktop', 'org.signal.Signal'],
  spotify: ['spotify-client', 'com.spotify.Client', 'lyrebird'],
  vlc: ['org.videolan.VLC'],
  raven: ['goshawk-raven', 'mpv', 'io.mpv.Mpv', 'org.kde.haruna'],
  'obs-studio': ['com.obsproject.Studio'],
  blender: ['org.blender.Blender'],
  gimp: ['org.gimp.GIMP'],
  krita: ['org.kde.krita'],
  inkscape: ['org.inkscape.Inkscape'],
  kdenlive: ['org.kde.kdenlive'],
  audacity: ['org.audacityteam.Audacity'],
  obsidian: ['md.obsidian.Obsidian'],
  bitwarden: ['com.bitwarden.desktop'],
  'plasma-systemmonitor': ['org.kde.plasma-systemmonitor', 'utilities-system-monitor', 'ksysguard'],
  kate: ['org.kde.kate', 'org.kde.kwrite', 'kwrite', 'accessories-text-editor'],
  spectacle: ['org.kde.spectacle', 'accessories-screenshot'],
  'accessories-calculator': ['kcalc', 'org.kde.kcalc'],
  thunderbird: ['org.mozilla.Thunderbird', 'internet-mail'],
  ark: ['org.kde.ark', 'utilities-file-archiver'],
  gwenview: ['org.kde.gwenview', 'image-viewer'],
  'libreoffice-writer': ['libreoffice-startcenter', 'kingfisher'],
  okular: ['org.kde.okular', 'evince'],
  qbittorrent: ['org.qbittorrent.qBittorrent'],
  kdeconnect: ['org.kde.kdeconnect', 'kdeconnect-indicator'],
  timeshift: ['timeshift-gtk'],
  partitionmanager: ['org.kde.partitionmanager', 'gparted'],
  kwalletmanager: ['org.kde.kwalletmanager'],
  kinfocenter: ['org.kde.kinfocenter'],
  mockingbird: ['mockingbird-windows-start', 'virt-manager', 'virtualbox'],
};

const PLACE_ALIASES: Record<string, string[]> = {
  folder: ['inode-directory', 'folder-blue'],
  'folder-home': ['user-home'],
  'folder-desktop': ['user-desktop'],
  'folder-download': ['folder-downloads'],
  'folder-pictures': ['folder-images'],
  'folder-code': ['folder-development', 'folder-git'],
};

const STATUS_ALIASES: Record<string, string[]> = {
  'bluetooth-active': [
    'preferences-system-bluetooth',
    'preferences-system-bluetooth-activated',
    'preferences-system-bluetooth-battery',
    'network-bluetooth',
    'network-bluetooth-activated',
    'bluetooth',
    'bluedevil',
  ],
  'bluetooth-disabled': [
    'preferences-system-bluetooth-inactive',
    'network-bluetooth-inactive',
    'bluetooth-disconnected',
    'bluetooth-offline',
  ],
  'bluetooth-paired': ['bluetooth-connected'],
  notifications: [
    'preferences-desktop-notification',
    'preferences-desktop-notification-bell',
    'notification-active',
    'notification-inactive',
  ],
  'notifications-disabled': ['notification-disabled'],
  'display-brightness-high': ['brightness-high', 'brightness-low', 'video-display-brightness'],
  'redshift-status-on': ['redshift-status-off', 'night-light', 'preferences-desktop-display-nightcolor'],
  klipper: ['clipboard'],
  'kdeconnect-tray': ['kdeconnect-indicator', 'kdeconnect'],
  'audio-volume-high': ['audio-volume-high-panel'],
  'audio-volume-medium': ['audio-volume-medium-panel'],
  'audio-volume-low': ['audio-volume-low-panel'],
  'audio-volume-muted': ['audio-volume-muted-panel', 'audio-volume-muted-blocking', 'audio-volume-muted-blocking-panel'],
  'audio-input-microphone-high': [
    'microphone-sensitivity-high',
    'microphone-sensitivity-medium',
    'microphone-sensitivity-low',
  ],
  'audio-input-microphone-muted': ['microphone-sensitivity-muted'],
  'battery-full': ['battery-100', 'battery-full-charged'],
  'battery-good': ['battery-080', 'battery-060'],
  'battery-low': ['battery-040', 'battery-020'],
  'battery-caution': ['battery-010'],
  'battery-empty': ['battery-000'],
  'battery-charging': ['battery-080-charging', 'battery-060-charging', 'battery-040-charging', 'battery-020-charging'],
  'battery-full-charging': ['battery-100-charging'],
  'update-high': ['update-medium', 'update-low', 'discover-updates'],
  'input-keyboard-virtual': ['input-keyboard-battery', 'input-keyboard-brightness'],
  'network-vpn': ['network-vpn-acquiring', 'network-vpn-locked'],
  'network-wired-activated': ['network-wired-available', 'network-wired-acquiring'],
  'network-wired-unavailable': ['network-wired-disconnected', 'network-wired-offline'],
  'network-wireless-connected-100': ['network-wireless-100', 'network-wireless-80'],
  'network-wireless-connected-75': ['network-wireless-60'],
  'network-wireless-connected-50': ['network-wireless-40'],
  'network-wireless-connected-25': ['network-wireless-20'],
  'network-wireless-connected-00': ['network-wireless-0'],
  'network-wireless-offline': ['network-wireless-disconnected', 'network-wireless-unavailable'],
  'system-lock-screen': ['plasmavault', 'plasmavault_error'],
};

const ALPINE_SYNC_DESKTOP = `[Desktop Entry]
Type=Application
Version=1.0
Name=Sync Alpine Sur Icons
GenericName=Alpine Sur Icon Generator
Comment=Scan installed apps and create missing symbol-only Alpine Sur icons
Exec=sh -c 'BIN="$HOME/.local/bin/alpine-sur-sync"; [ -x "$BIN" ] || BIN="/usr/local/bin/alpine-sur-sync"; OUT="$("$BIN" --quiet 2>&1)"; RC=$?; SUMMARY="$(echo "$OUT" | tail -n 3)"; if command -v notify-send >/dev/null 2>&1; then if [ "$RC" -eq 0 ]; then notify-send -i preferences-desktop-icons "Alpine Sur Icons Synced" "$SUMMARY"; else notify-send -u critical -i dialog-error "Alpine Sur Sync Failed" "$SUMMARY"; fi; fi'
Icon=preferences-desktop-icons
Terminal=false
Categories=Utility;Settings;
Keywords=alpine;sur;whitesur;macos;icons;sync;theme;missing;
StartupNotify=false
`;

function buildIndexTheme(): string {
  return `[Icon Theme]
Name=Alpine Sur
Comment=Fresh WhiteSur-inspired symbol-only icon theme with all-white system tray & KDE Plasma 6 System Settings icons
Inherits=breeze-dark,breeze,hicolor
Example=folder
Directories=status/22,panel/22,status/symbolic,preferences/32,scalable/apps,scalable/places,scalable/devices,scalable/mimetypes,scalable/categories

[status/22]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[panel/22]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[status/symbolic]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[preferences/32]
Context=Categories
Size=32
MinSize=28
MaxSize=256
Type=Scalable

[scalable/apps]
Context=Applications
Size=128
MinSize=28
MaxSize=512
Type=Scalable

[scalable/places]
Context=Places
Size=128
MinSize=16
MaxSize=512
Type=Scalable

[scalable/devices]
Context=Devices
Size=128
MinSize=16
MaxSize=512
Type=Scalable

[scalable/mimetypes]
Context=MimeTypes
Size=128
MinSize=16
MaxSize=512
Type=Scalable

[scalable/categories]
Context=Categories
Size=128
MinSize=16
MaxSize=512
Type=Scalable
`;
}

function buildStandaloneSyncInstaller(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Installs "Sync Alpine Sur Icons" into your KDE Application Menu & runs an initial scan
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_MODE=0
[[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]] && SYSTEM_MODE=1

if [[ "\${SYSTEM_MODE}" -eq 1 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  echo "==> Installing Sync Alpine Sur Icons system-wide..."
  \${SUDO} mkdir -p /usr/local/bin /usr/share/applications
  \${SUDO} install -m 0755 "\${SCRIPT_DIR}/alpine-sur-sync.py" /usr/local/bin/alpine-sur-sync
  \${SUDO} install -m 0644 "\${SCRIPT_DIR}/alpine-sur-sync.desktop" /usr/share/applications/alpine-sur-sync.desktop
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
  if [[ -d /usr/share/icons/${ALPINE_SUR_THEME_NAME} || -d "\${HOME}/.local/share/icons/${ALPINE_SUR_THEME_NAME}" ]]; then
    command -v python3 >/dev/null 2>&1 && \${SUDO} /usr/local/bin/alpine-sur-sync || true
  fi
else
  DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
  echo "==> Installing Sync Alpine Sur Icons for current user..."
  mkdir -p "\${HOME}/.local/bin" "\${DATA_DIR}/applications"
  install -m 0755 "\${SCRIPT_DIR}/alpine-sur-sync.py" "\${HOME}/.local/bin/alpine-sur-sync"
  install -m 0644 "\${SCRIPT_DIR}/alpine-sur-sync.desktop" "\${DATA_DIR}/applications/alpine-sur-sync.desktop"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${DATA_DIR}/applications" >/dev/null 2>&1 || true
  if [[ -d "\${DATA_DIR}/icons/${ALPINE_SUR_THEME_NAME}" || -d /usr/share/icons/${ALPINE_SUR_THEME_NAME} ]]; then
    command -v python3 >/dev/null 2>&1 && "\${HOME}/.local/bin/alpine-sur-sync" || true
  fi
fi

command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! Click 'Sync Alpine Sur Icons' in your Application Menu anytime after installing new apps."
`;
}

function buildStandaloneIconInstaller(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_MODE=0
[[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]] && SYSTEM_MODE=1

if [[ "\${SYSTEM_MODE}" -eq 1 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  TARGET="/usr/share/icons/${ALPINE_SUR_THEME_NAME}"
  echo "==> Installing Alpine Sur Icon Pack system-wide to \${TARGET}..."
  \${SUDO} mkdir -p /usr/share/icons /usr/local/bin /usr/share/applications
  \${SUDO} rm -rf "\${TARGET}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/${ALPINE_SUR_THEME_NAME}" "\${TARGET}"
  \${SUDO} chmod -R a+rX "\${TARGET}"
  if [[ -f "\${SCRIPT_DIR}/alpine-sur-sync.py" ]]; then
    \${SUDO} install -m 0755 "\${SCRIPT_DIR}/alpine-sur-sync.py" /usr/local/bin/alpine-sur-sync
    \${SUDO} tee /usr/share/applications/alpine-sur-sync.desktop >/dev/null <<'ASSYNC'
${ALPINE_SYNC_DESKTOP}ASSYNC
    \${SUDO} chmod 644 /usr/share/applications/alpine-sur-sync.desktop
    command -v python3 >/dev/null 2>&1 && \${SUDO} /usr/local/bin/alpine-sur-sync --theme-dir "\${TARGET}" || true
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
else
  DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
  TARGET="\${DATA_DIR}/icons/${ALPINE_SUR_THEME_NAME}"
  echo "==> Installing Alpine Sur Icon Pack to \${TARGET}..."
  mkdir -p "\${DATA_DIR}/icons" "\${DATA_DIR}/applications" "\${HOME}/.local/bin"
  rm -rf "\${TARGET}"
  cp -a "\${SCRIPT_DIR}/${ALPINE_SUR_THEME_NAME}" "\${TARGET}"
  if [[ -f "\${SCRIPT_DIR}/alpine-sur-sync.py" ]]; then
    install -m 0755 "\${SCRIPT_DIR}/alpine-sur-sync.py" "\${HOME}/.local/bin/alpine-sur-sync"
    cat <<'ASSYNC' > "\${DATA_DIR}/applications/alpine-sur-sync.desktop"
${ALPINE_SYNC_DESKTOP}ASSYNC
    chmod 644 "\${DATA_DIR}/applications/alpine-sur-sync.desktop"
    command -v python3 >/dev/null 2>&1 && "\${HOME}/.local/bin/alpine-sur-sync" --theme-dir "\${TARGET}" || true
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${DATA_DIR}/applications" >/dev/null 2>&1 || true
fi

KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
  if [[ -x "\${pci}" ]]; then
    "\${pci}" "${ALPINE_SUR_THEME_NAME}" >/dev/null 2>&1 && break || true
  fi
done
[[ -n "\${KWRITE}" ]] && "\${KWRITE}" --file kdeglobals --group Icons --key Theme "${ALPINE_SUR_THEME_NAME}" || true
rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! Alpine Sur icons & 'Sync Alpine Sur Icons' app are active."
`;
}

export function generateAndPackAlpineSurIcons(rootDir = process.cwd()): {
  themeDir: string;
  archivePath: string;
  syncArchivePath: string;
  iconCount: number;
  aliasCount: number;
} {
  const themeDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'icons', ALPINE_SUR_THEME_NAME);
  const previewDir = path.resolve(rootDir, 'public', 'alpine-sur-preview');

  fs.rmSync(themeDir, { recursive: true, force: true });
  fs.rmSync(previewDir, { recursive: true, force: true });

  for (const sub of [
    'scalable/apps',
    'scalable/places',
    'scalable/devices',
    'scalable/mimetypes',
    'scalable/categories',
    'preferences/32',
    'status/22',
    'panel/22',
    'status/symbolic',
  ]) {
    fs.mkdirSync(path.join(themeDir, sub), { recursive: true });
  }
  for (const cat of ['apps', 'places', 'devices', 'mimetypes', 'preferences', 'status']) {
    fs.mkdirSync(path.join(previewDir, cat), { recursive: true });
  }

  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildIndexTheme(), 'utf8');

  const apps = buildAppIcons();
  const places = buildPlaceIcons();
  const devices = buildDeviceIcons();
  const mimetypes = buildMimetypeIcons();
  const prefs = buildSystemSettingsIcons();
  const status = buildWhiteStatusTrayIcons();

  let iconCount = 0;
  let aliasCount = 0;

  const assertZeroText = (name: string, svg: string) => {
    if (/<text\b/i.test(svg)) {
      throw new Error(`Strict symbol-only violation: <text> found in ${name}.svg`);
    }
  };

  const writeSet = (
    set: Record<string, string>,
    relSub: string,
    previewSub: string,
    aliases?: Record<string, string[]>
  ) => {
    const dest = path.join(themeDir, relSub);
    const pDest = path.join(previewDir, previewSub);
    for (const [name, svg] of Object.entries(set)) {
      assertZeroText(name, svg);
      fs.writeFileSync(path.join(dest, `${name}.svg`), svg, 'utf8');
      fs.writeFileSync(path.join(pDest, `${name}.svg`), svg, 'utf8');
      iconCount++;
    }
    if (aliases) {
      for (const [canon, links] of Object.entries(aliases)) {
        if (!set[canon]) continue;
        for (const alias of links) {
          const linkPath = path.join(dest, `${alias}.svg`);
          if (!fs.existsSync(linkPath)) {
            fs.symlinkSync(`${canon}.svg`, linkPath);
            aliasCount++;
          }
        }
      }
    }
  };

  writeSet(apps, 'scalable/apps', 'apps', APP_ALIASES);
  writeSet(places, 'scalable/places', 'places', PLACE_ALIASES);
  writeSet(devices, 'scalable/devices', 'devices');
  writeSet(mimetypes, 'scalable/mimetypes', 'mimetypes');
  writeSet(prefs, 'preferences/32', 'preferences');
  writeSet(status, 'status/22', 'status', STATUS_ALIASES);

  // Mirror all-white tray icons & Plasma 6 tray aliases into panel/22 and status/symbolic (+ -symbolic.svg)
  for (const [name, svg] of Object.entries(status)) {
    fs.writeFileSync(path.join(themeDir, 'panel/22', `${name}.svg`), svg, 'utf8');
    fs.writeFileSync(path.join(themeDir, 'status/symbolic', `${name}-symbolic.svg`), svg, 'utf8');
    fs.writeFileSync(path.join(themeDir, 'status/symbolic', `${name}.svg`), svg, 'utf8');
    aliasCount += 2;
  }
  for (const [canon, links] of Object.entries(STATUS_ALIASES)) {
    if (!status[canon]) continue;
    for (const alias of links) {
      for (const dirName of ['panel/22', 'status/symbolic']) {
        const destDir = path.join(themeDir, dirName);
        const directLink = path.join(destDir, `${alias}.svg`);
        if (!fs.existsSync(directLink)) {
          fs.symlinkSync(`${canon}.svg`, directLink);
          aliasCount++;
        }
        if (dirName === 'status/symbolic') {
          const symLink = path.join(destDir, `${alias}-symbolic.svg`);
          if (!fs.existsSync(symLink)) {
            fs.symlinkSync(`${canon}-symbolic.svg`, symLink);
            aliasCount++;
          }
        }
      }
      const status22Sym = path.join(themeDir, 'status/22', `${alias}-symbolic.svg`);
      if (!fs.existsSync(status22Sym)) {
        fs.symlinkSync(`${canon}.svg`, status22Sym);
        aliasCount++;
      }
    }
  }

  // Sync apexos/airootfs copy of alpine-sur-sync + .desktop
  const syncSrc = path.resolve(rootDir, 'scripts', 'alpine-sur-sync.py');
  if (fs.existsSync(syncSrc)) {
    const aiBinDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'local', 'bin');
    const aiAppsDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'applications');
    fs.mkdirSync(aiBinDir, { recursive: true });
    fs.mkdirSync(aiAppsDir, { recursive: true });
    fs.copyFileSync(syncSrc, path.join(aiBinDir, 'alpine-sur-sync'));
    fs.chmodSync(path.join(aiBinDir, 'alpine-sur-sync'), 0o755);
    fs.writeFileSync(path.join(aiAppsDir, 'alpine-sur-sync.desktop'), ALPINE_SYNC_DESKTOP, { mode: 0o644 });
  }

  // Pack public/alpine-sur-icons.tar.gz
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'alpine-sur-icons-'));
  const stagePkg = path.join(stageRoot, 'alpine-sur-icons');
  fs.mkdirSync(stagePkg, { recursive: true });
  execFileSync('cp', ['-a', themeDir, path.join(stagePkg, ALPINE_SUR_THEME_NAME)]);
  if (fs.existsSync(syncSrc)) {
    fs.copyFileSync(syncSrc, path.join(stagePkg, 'alpine-sur-sync.py'));
    fs.chmodSync(path.join(stagePkg, 'alpine-sur-sync.py'), 0o755);
  }
  fs.writeFileSync(path.join(stagePkg, 'install-alpine-sur-icons.sh'), buildStandaloneIconInstaller(), { mode: 0o755 });

  const archivePath = path.resolve(rootDir, 'public', 'alpine-sur-icons.tar.gz');
  execFileSync('tar', ['-czf', archivePath, '-C', stageRoot, 'alpine-sur-icons']);
  fs.rmSync(stageRoot, { recursive: true, force: true });

  // Pack standalone public/alpine-sur-sync.tar.gz ("Sync Alpine Sur Icons" app)
  const syncStage = fs.mkdtempSync(path.join(os.tmpdir(), 'alpine-sur-sync-'));
  const syncPkg = path.join(syncStage, 'alpine-sur-sync');
  fs.mkdirSync(syncPkg, { recursive: true });
  fs.copyFileSync(syncSrc, path.join(syncPkg, 'alpine-sur-sync.py'));
  fs.chmodSync(path.join(syncPkg, 'alpine-sur-sync.py'), 0o755);
  fs.writeFileSync(path.join(syncPkg, 'alpine-sur-sync.desktop'), ALPINE_SYNC_DESKTOP, { mode: 0o644 });
  fs.writeFileSync(path.join(syncPkg, 'install-alpine-sur-sync.sh'), buildStandaloneSyncInstaller(), { mode: 0o755 });
  const syncArchivePath = path.resolve(rootDir, 'public', 'alpine-sur-sync.tar.gz');
  execFileSync('tar', ['-czf', syncArchivePath, '-C', syncStage, 'alpine-sur-sync']);
  fs.rmSync(syncStage, { recursive: true, force: true });

  console.log(
    `[AlpineSurIcons] Built ${iconCount} symbol-only SVGs + ${aliasCount} aliases -> ${archivePath} (${(fs.statSync(archivePath).size / 1024).toFixed(1)} KB)`
  );
  console.log(
    `[AlpineSurSync] Built Sync Alpine Sur Icons app -> ${syncArchivePath} (${(fs.statSync(syncArchivePath).size / 1024).toFixed(1)} KB)`
  );

  return { themeDir, archivePath, syncArchivePath, iconCount, aliasCount };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateAndPackAlpineSurIcons(process.cwd());
}
