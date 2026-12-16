import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const THEME_NAME = 'Goshawk-Hyperion';

/**
 * Goshawk Hyperion — 22nd-Century Aerospace Quantum-HUD Icon Pack
 * Visual DNA:
 *  - Chamfered 45° octagonal dark-carbon titanium alloy chassis (no soft pills)
 *  - Micro L-bracket HUD targeting reticles in Solar Fusion Amber (#FFB020)
 *  - Dual-energy luminous vector glyphs: Solar Amber (#FFD166 -> #FF6A00) + Cryo Ion (#E6F9FF -> #5AD8FF)
 *  - Pure QtSvg-safe layered strokes (zero CSS filters, zero blur filters that break QtSvg)
 */
function sharedDefs(id: string): string {
  return `<defs>
  <linearGradient id="${id}-amber" x1="8%" y1="92%" x2="92%" y2="8%">
    <stop offset="0%" stop-color="#FF5E00"/>
    <stop offset="52%" stop-color="#FFB020"/>
    <stop offset="100%" stop-color="#FFE49E"/>
  </linearGradient>
  <linearGradient id="${id}-amber-h" x1="0%" y1="50%" x2="100%" y2="50%">
    <stop offset="0%" stop-color="#FF6A00"/>
    <stop offset="55%" stop-color="#FFB020"/>
    <stop offset="100%" stop-color="#FFE8A8"/>
  </linearGradient>
  <linearGradient id="${id}-ion" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#F0FBFF"/>
    <stop offset="48%" stop-color="#7CE8FF"/>
    <stop offset="100%" stop-color="#2A8CFF"/>
  </linearGradient>
  <linearGradient id="${id}-hull" x1="12%" y1="6%" x2="88%" y2="94%">
    <stop offset="0%" stop-color="#1E273A" stop-opacity="0.95"/>
    <stop offset="46%" stop-color="#101522" stop-opacity="0.96"/>
    <stop offset="100%" stop-color="#07090F" stop-opacity="0.98"/>
  </linearGradient>
  <linearGradient id="${id}-hull-light" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#2B3952" stop-opacity="0.9"/>
    <stop offset="50%" stop-color="#141C2B" stop-opacity="0.92"/>
    <stop offset="100%" stop-color="#090D16" stop-opacity="0.96"/>
  </linearGradient>
  <linearGradient id="${id}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#C6E4FF" stop-opacity="0.72"/>
    <stop offset="45%" stop-color="#4B6284" stop-opacity="0.52"/>
    <stop offset="100%" stop-color="#FFB020" stop-opacity="0.82"/>
  </linearGradient>
  <linearGradient id="${id}-sheen" x1="0%" y1="0%" x2="60%" y2="100%">
    <stop offset="0%" stop-color="#D8EEFF" stop-opacity="0.22"/>
    <stop offset="50%" stop-color="#7CE8FF" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="${id}-core-glow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FFB020" stop-opacity="0.22"/>
    <stop offset="60%" stop-color="#FF6A00" stop-opacity="0.06"/>
    <stop offset="100%" stop-color="#FF6A00" stop-opacity="0"/>
  </radialGradient>
</defs>`;
}

/** QtSvg-safe triple-layer luminous vector stroke */
function glowPath(
  d: string,
  id: string,
  w = 2.6,
  tone: 'amber' | 'amber-h' | 'ion' = 'amber',
  fill = 'none'
): string {
  const g = `url(#${id}-${tone})`;
  const coreColor = tone === 'ion' ? '#F2FDFF' : '#FFF4D4';
  const outer = (w * 3.6).toFixed(1);
  const mid = (w * 2.0).toFixed(1);
  const core = Math.max(0.85, w * 0.34).toFixed(2);
  return [
    `<path d="${d}" fill="${fill}" stroke="${g}" stroke-width="${outer}" stroke-opacity="0.14" stroke-linecap="square" stroke-linejoin="miter"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${mid}" stroke-opacity="0.32" stroke-linecap="square" stroke-linejoin="miter"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98" stroke-linecap="square" stroke-linejoin="miter"/>`,
    `<path d="${d}" fill="none" stroke="${coreColor}" stroke-width="${core}" stroke-opacity="0.86" stroke-linecap="square" stroke-linejoin="miter"/>`,
  ].join('\n  ');
}

function glowCircle(
  cx: number,
  cy: number,
  r: number,
  id: string,
  w = 2.4,
  tone: 'amber' | 'ion' = 'amber',
  fill = 'none'
): string {
  const g = `url(#${id}-${tone})`;
  const coreColor = tone === 'ion' ? '#F2FDFF' : '#FFF4D4';
  const outer = (w * 3.6).toFixed(1);
  const mid = (w * 2.0).toFixed(1);
  const core = Math.max(0.8, w * 0.34).toFixed(2);
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${g}" stroke-width="${outer}" stroke-opacity="0.14"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${mid}" stroke-opacity="0.32"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${coreColor}" stroke-width="${core}" stroke-opacity="0.84"/>`,
  ].join('\n  ');
}

function wrapSvg(id: string, body: string, size = 128): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
${sharedDefs(id)}
  ${body}
</svg>
`;
}

/**
 * Signature Hyperion Chamfered Octagonal Hardware Chassis
 * 45° precision cut corners, subtle blueprint crosshair grid, glowing corner lock ticks
 */
function octChassis(
  id: string,
  glyph: string,
  accentCorner: 'amber' | 'ion' = 'amber',
  shape: 'oct' | 'hex' | 'diamond' = 'oct'
): string {
  const octOuter = 'M 28 12 L 100 12 L 116 28 L 116 100 L 100 116 L 28 116 L 12 100 L 12 28 Z';
  const octInner = 'M 32 18 L 96 18 L 110 32 L 110 96 L 96 110 L 32 110 L 18 96 L 18 32 Z';
  const octSheen = 'M 28 14 L 100 14 L 114 28 L 114 52 L 14 70 L 14 28 Z';
  const hexOuter = 'M 64 10 L 112 37 L 112 91 L 64 118 L 16 91 L 16 37 Z';
  const hexInner = 'M 64 17 L 105 41 L 105 87 L 64 111 L 23 87 L 23 41 Z';
  const hexSheen = 'M 64 12 L 110 38 L 110 56 L 18 72 L 18 38 Z';
  const diaOuter = 'M 64 10 L 118 64 L 64 118 L 10 64 Z';
  const diaInner = 'M 64 19 L 109 64 L 64 109 L 19 64 Z';
  const diaSheen = 'M 64 12 L 114 62 L 18 68 Z';

  const outerPath = shape === 'hex' ? hexOuter : shape === 'diamond' ? diaOuter : octOuter;
  const innerPath = shape === 'hex' ? hexInner : shape === 'diamond' ? diaInner : octInner;
  const sheenPath = shape === 'hex' ? hexSheen : shape === 'diamond' ? diaSheen : octSheen;
  const tickColor = accentCorner === 'amber' ? '#FFB020' : '#7CE8FF';

  const ticks =
    shape === 'oct'
      ? `
  <path d="M 28 12 L 42 12 M 12 28 L 12 42" fill="none" stroke="${tickColor}" stroke-width="2.4" stroke-opacity="0.95"/>
  <path d="M 100 116 L 86 116 M 116 100 L 116 86" fill="none" stroke="${tickColor}" stroke-width="2.4" stroke-opacity="0.95"/>
  <path d="M 86 12 L 100 12 L 116 28 L 116 42" fill="none" stroke="#7CE8FF" stroke-width="1.3" stroke-opacity="0.55"/>
  <path d="M 12 86 L 12 100 L 28 116 L 42 116" fill="none" stroke="#7CE8FF" stroke-width="1.3" stroke-opacity="0.55"/>`
      : shape === 'hex'
        ? `
  <path d="M 52 17 L 64 10 L 76 17" fill="none" stroke="${tickColor}" stroke-width="2.4" stroke-opacity="0.95"/>
  <path d="M 52 111 L 64 118 L 76 111" fill="none" stroke="${tickColor}" stroke-width="2.4" stroke-opacity="0.95"/>`
        : `
  <path d="M 54 20 L 64 10 L 74 20 M 54 108 L 64 118 L 74 108" fill="none" stroke="${tickColor}" stroke-width="2.4" stroke-opacity="0.95"/>`;

  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="121" rx="40" ry="4.5" fill="#000000" fill-opacity="0.45"/>
  <path d="${outerPath}" fill="url(#${id}-hull)" stroke="url(#${id}-rim)" stroke-width="1.8"/>
  <circle cx="64" cy="64" r="42" fill="url(#${id}-core-glow)"/>
  <path d="${sheenPath}" fill="url(#${id}-sheen)"/>
  <path d="${innerPath}" fill="none" stroke="#7CE8FF" stroke-width="0.9" stroke-opacity="0.22"/>
  <path d="M 24 64 L 30 64 M 98 64 L 104 64 M 64 24 L 64 30 M 64 98 L 64 104" fill="none" stroke="#7CE8FF" stroke-width="1.1" stroke-opacity="0.3"/>
  ${ticks}
  ${glyph}
  `
  );
}

/** Chamfered aerospace tactical data-vault folder */
function makeFolderSvg(id: string, glyph = '', accent: 'amber' | 'ion' = 'amber'): string {
  const back = 'M 14 34 L 22 24 L 54 24 L 62 34 L 106 34 L 114 42 L 114 98 L 106 106 L 22 106 L 14 98 Z';
  const front = 'M 12 48 L 20 40 L 108 40 L 116 48 L 114 102 L 104 112 L 24 112 L 14 102 Z';
  const sheen = 'M 20 42 L 108 42 L 114 48 L 113 68 L 14 78 L 14 48 Z';
  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="117" rx="44" ry="4.5" fill="#000000" fill-opacity="0.44"/>
  <path d="${back}" fill="url(#${id}-hull-light)" stroke="url(#${id}-rim)" stroke-width="1.6"/>
  ${glowPath('M 23 26 L 53 26 L 61 36 L 105 36', id, 2.0, accent === 'amber' ? 'amber-h' : 'ion')}
  <rect x="22" y="37" width="84" height="5" fill="#7CE8FF" fill-opacity="0.16"/>
  <path d="${front}" fill="url(#${id}-hull)" stroke="url(#${id}-rim)" stroke-width="1.7"/>
  <path d="${sheen}" fill="url(#${id}-sheen)"/>
  ${glowPath('M 18 42 L 110 42', id, 2.2, accent === 'amber' ? 'amber-h' : 'ion')}
  <path d="M 24 112 L 40 112 M 88 112 L 104 112" fill="none" stroke="#FFB020" stroke-width="2.2" stroke-opacity="0.9"/>
  <path d="M 24 52 L 30 52 M 98 52 L 104 52" fill="none" stroke="#7CE8FF" stroke-width="1.2" stroke-opacity="0.4"/>
  ${glyph}
  `
  );
}

/** Chamfered data-shard mimetype file icon */
function makeMimeSvg(id: string, glyph: string, badge: string, tone: 'amber' | 'ion' = 'amber'): string {
  const slab = 'M 24 12 L 82 12 L 104 34 L 104 108 L 94 116 L 34 116 L 24 108 Z';
  const fold = 'M 82 12 L 82 34 L 104 34 Z';
  const sheen = 'M 26 14 L 80 14 L 102 36 L 102 58 L 26 70 Z';
  const badgeColor = tone === 'amber' ? '#FFB020' : '#7CE8FF';
  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="120" rx="34" ry="4" fill="#000000" fill-opacity="0.42"/>
  <path d="${slab}" fill="url(#${id}-hull)" stroke="url(#${id}-rim)" stroke-width="1.8"/>
  <path d="${sheen}" fill="url(#${id}-sheen)"/>
  <path d="${fold}" fill="#1E2B42" stroke="${badgeColor}" stroke-width="1.5"/>
  ${glowPath('M 24 22 L 24 12 L 42 12', id, 2.1, tone)}
  <path d="M 88 116 L 94 116 L 104 108 L 104 98" fill="none" stroke="${badgeColor}" stroke-width="2.2" stroke-opacity="0.9"/>
  ${glyph}
  <rect x="34" y="89" width="60" height="17" fill="#06090F" fill-opacity="0.88" stroke="${badgeColor}" stroke-opacity="0.65" stroke-width="1.2"/>
  <text x="64" y="101.5" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1.2" fill="${badgeColor}">${badge}</text>
  `
  );
}

/** Crisp 22px aerospace HUD tray/status icon */
function makeStatusSvg(id: string, body: string): string {
  return wrapSvg(id, body, 64);
}

/** Build all unique handcrafted Application icons */
function buildAppIcons(): Record<string, string> {
  const apps: Record<string, string> = {};

  // 1. Goshawk Hyperion Emblem (Orbital Ring + Angular Telemetry Hawk)
  apps['goshawk-logo'] = wrapSvg(
    'ghlogo',
    `
  <circle cx="64" cy="64" r="52" fill="url(#ghlogo-core-glow)"/>
  ${glowCircle(64, 64, 48, 'ghlogo', 2.2, 'ion')}
  <path d="M 64 8 L 64 18 M 64 110 L 64 120 M 8 64 L 18 64 M 110 64 L 120 64" fill="none" stroke="#FFB020" stroke-width="2.4"/>
  ${glowPath('M 26 78 L 46 42 L 64 56 L 82 34 L 102 68 L 76 62 L 64 90 L 52 62 Z', 'ghlogo', 2.8, 'amber', '#141B29')}
  ${glowPath('M 48 54 L 64 42 L 80 54', 'ghlogo', 2.0, 'ion')}
  <circle cx="64" cy="58" r="4" fill="#FFF4D4"/>
  `
  );

  // 2. Goshawk App Grid (9 precision chamfered diamond nodes in orbital reticle)
  apps['goshawk-app-grid'] = octChassis(
    'ghgrid',
    `
  ${glowPath('M 38 38 L 48 38 L 48 48 L 38 48 Z M 59 38 L 69 38 L 69 48 L 59 48 Z M 80 38 L 90 38 L 90 48 L 80 48 Z', 'ghgrid', 2.2, 'amber', '#1B2333')}
  ${glowPath('M 38 59 L 48 59 L 48 69 L 38 69 Z M 80 59 L 90 59 L 90 69 L 80 69 Z', 'ghgrid', 2.2, 'ion', '#101C2C')}
  ${glowPath('M 64 55 L 73 64 L 64 73 L 55 64 Z', 'ghgrid', 2.5, 'amber', '#2A1D0B')}
  ${glowPath('M 38 80 L 48 80 L 48 90 L 38 90 Z M 59 80 L 69 80 L 69 90 L 59 90 Z M 80 80 L 90 80 L 90 90 L 80 90 Z', 'ghgrid', 2.2, 'amber', '#1B2333')}
  `,
    'amber',
    'oct'
  );

  // 3. Application Menu
  apps['application-menu'] = octChassis(
    'appmenu',
    `
  ${glowPath('M 34 44 L 94 44', 'appmenu', 3.0, 'amber')}
  ${glowPath('M 34 64 L 84 64', 'appmenu', 3.0, 'ion')}
  ${glowPath('M 34 84 L 94 84', 'appmenu', 3.0, 'amber')}
  `,
    'ion'
  );

  // 4. Dolphin File Manager (Tactical Storage Vault Matrix)
  apps['dolphin'] = octChassis(
    'dolphin',
    `
  ${glowPath('M 30 44 L 38 36 L 58 36 L 64 44 L 98 44 L 98 92 L 30 92 Z', 'dolphin', 2.6, 'amber', '#131A28')}
  ${glowPath('M 30 56 L 98 56', 'dolphin', 2.0, 'ion')}
  ${glowPath('M 42 70 L 62 70 M 42 80 L 86 80', 'dolphin', 2.0, 'ion')}
  <rect x="74" y="66" width="12" height="8" fill="#FFB020" fill-opacity="0.85"/>
  `,
    'amber'
  );

  // 5. Konsole Terminal (Command Deck Prompt)
  apps['konsole'] = octChassis(
    'konsole',
    `
  ${glowPath('M 28 34 L 100 34 L 100 94 L 28 94 Z', 'konsole', 1.8, 'ion', '#060A12')}
  ${glowPath('M 38 52 L 54 64 L 38 76', 'konsole', 3.2, 'amber')}
  ${glowPath('M 60 76 L 86 76', 'konsole', 3.2, 'ion')}
  <path d="M 28 42 L 100 42" stroke="#7CE8FF" stroke-opacity="0.35" stroke-width="1.2"/>
  `,
    'ion'
  );

  // 6. System Settings (Precision Calibration Gyroscope)
  apps['systemsettings'] = octChassis(
    'settings',
    `
  ${glowCircle(64, 64, 30, 'settings', 2.2, 'ion')}
  ${glowCircle(64, 64, 15, 'settings', 2.8, 'amber', '#171C28')}
  ${glowPath('M 64 26 L 64 38 M 64 90 L 64 102 M 26 64 L 38 64 M 90 64 L 102 64', 'settings', 2.8, 'amber')}
  ${glowPath('M 38 38 L 46 46 M 82 82 L 90 90 M 90 38 L 82 46 M 46 82 L 38 90', 'settings', 2.2, 'ion')}
  <circle cx="64" cy="64" r="4.5" fill="#FFF4D4"/>
  `,
    'amber',
    'hex'
  );

  // 7. Brave Browser (Angular Geometric Lion Shield)
  apps['brave-browser'] = octChassis(
    'brave',
    `
  ${glowPath('M 42 32 L 86 32 L 94 52 L 86 82 L 64 98 L 42 82 L 34 52 Z', 'brave', 2.8, 'amber', '#1E1510')}
  ${glowPath('M 48 48 L 64 56 L 80 48 M 52 68 L 64 78 L 76 68 M 64 56 L 64 78', 'brave', 2.4, 'ion')}
  `,
    'amber'
  );

  // 8. Firefox (Orbital Solar Flare Vortex)
  apps['firefox'] = octChassis(
    'firefox',
    `
  ${glowCircle(64, 64, 24, 'firefox', 2.4, 'ion', '#0D1E34')}
  ${glowPath('M 84 42 C 98 58 92 88 66 94 C 42 98 26 78 32 54 C 36 38 50 30 62 32 C 50 40 48 54 58 60', 'firefox', 3.0, 'amber')}
  ${glowPath('M 64 32 L 76 42 L 66 48', 'firefox', 2.4, 'amber')}
  `,
    'amber'
  );

  // 9. Chrome (Tri-Sector Orbital Aperture)
  apps['google-chrome'] = octChassis(
    'chrome',
    `
  ${glowCircle(64, 64, 32, 'chrome', 2.4, 'ion')}
  ${glowCircle(64, 64, 13, 'chrome', 2.8, 'amber', '#132238')}
  ${glowPath('M 64 51 L 92 51 M 53 71 L 38 92 M 75 71 L 58 96', 'chrome', 2.4, 'amber')}
  `,
    'ion'
  );

  // 10. Condor App Store (Hexagonal Package Orbital Drop)
  apps['condor'] = octChassis(
    'condor',
    `
  ${glowPath('M 64 28 L 94 45 L 94 83 L 64 100 L 34 83 L 34 45 Z', 'condor', 2.6, 'amber', '#161C2A')}
  ${glowPath('M 34 45 L 64 62 L 94 45 M 64 62 L 64 100', 'condor', 2.2, 'ion')}
  ${glowPath('M 52 38 L 76 52', 'condor', 2.4, 'amber')}
  `,
    'amber',
    'hex'
  );

  // 11. Mockingbird VM Studio (Dual Stacked Holographic Hypervisor Layers)
  apps['mockingbird'] = octChassis(
    'mockingbird',
    `
  ${glowPath('M 64 28 L 98 46 L 64 64 L 30 46 Z', 'mockingbird', 2.6, 'amber', '#1D1A14')}
  ${glowPath('M 30 64 L 64 82 L 98 64', 'mockingbird', 2.4, 'ion')}
  ${glowPath('M 30 80 L 64 98 L 98 80', 'mockingbird', 2.4, 'amber')}
  `,
    'amber'
  );

  // 12. Merlin Assistant (Quantum Neural Core Star)
  apps['merlin'] = octChassis(
    'merlin',
    `
  ${glowCircle(64, 64, 30, 'merlin', 1.8, 'ion')}
  ${glowPath('M 64 26 L 73 55 L 102 64 L 73 73 L 64 102 L 55 73 L 26 64 L 55 55 Z', 'merlin', 2.6, 'amber', '#1A1820')}
  <circle cx="64" cy="64" r="5" fill="#FFF4D4"/>
  `,
    'ion',
    'diamond'
  );

  // 13. Vulture Cleaner (Precision Plasma Purge Sweep)
  apps['vulture'] = octChassis(
    'vulture',
    `
  ${glowPath('M 34 36 L 64 94 L 94 36 L 78 36 L 64 66 L 50 36 Z', 'vulture', 2.8, 'amber', '#161A26')}
  ${glowPath('M 34 86 L 52 86 M 76 86 L 94 86', 'vulture', 2.2, 'ion')}
  `,
    'amber'
  );

  // 14. Lyrebird Audio/Voice Studio (Telemetry Waveform Equalizer)
  apps['lyrebird'] = octChassis(
    'lyrebird',
    `
  ${glowPath('M 32 64 L 32 54 L 32 74 M 44 64 L 44 42 L 44 86 M 56 64 L 56 32 L 56 96 M 68 64 L 68 46 L 68 82 M 80 64 L 80 36 L 80 92 M 92 64 L 92 52 L 92 76', 'lyrebird', 3.0, 'amber')}
  ${glowPath('M 26 64 L 102 64', 'lyrebird', 1.5, 'ion')}
  `,
    'ion'
  );

  // 15. Kingfisher Office Suite (Precision Document Prism)
  apps['kingfisher'] = octChassis(
    'kingfisher',
    `
  ${glowPath('M 36 28 L 78 28 L 92 42 L 92 100 L 36 100 Z', 'kingfisher', 2.4, 'ion', '#101928')}
  ${glowPath('M 46 52 L 82 52 M 46 66 L 82 66 M 46 80 L 68 80', 'kingfisher', 2.6, 'amber')}
  `,
    'amber'
  );

  // 16. Steam (Precision Mechanical Piston Link)
  apps['steam'] = octChassis(
    'steam',
    `
  ${glowCircle(78, 48, 16, 'steam', 2.6, 'amber', '#161C28')}
  ${glowCircle(78, 48, 6, 'steam', 2.0, 'ion')}
  ${glowCircle(46, 82, 12, 'steam', 2.4, 'ion', '#101826')}
  ${glowPath('M 66 58 L 54 72 M 26 68 L 46 82', 'steam', 3.2, 'amber')}
  `,
    'amber'
  );

  // 17. Gaming / Gamepad (Tactical Flight Controller)
  apps['input-gaming'] = octChassis(
    'gaming',
    `
  ${glowPath('M 28 56 L 38 44 L 90 44 L 100 56 L 94 86 L 78 86 L 72 74 L 56 74 L 50 86 L 34 86 Z', 'gaming', 2.6, 'amber', '#141B29')}
  ${glowPath('M 40 60 L 52 60 M 46 54 L 46 66', 'gaming', 2.4, 'ion')}
  <circle cx="80" cy="56" r="3.5" fill="#FFB020"/>
  <circle cx="88" cy="64" r="3.5" fill="#7CE8FF"/>
  `,
    'amber'
  );

  // 18. NVIDIA / GPU (Quantum Compute Blade)
  apps['nvidia-settings'] = octChassis(
    'nvidia',
    `
  ${glowPath('M 24 44 L 104 44 L 104 84 L 24 84 Z', 'nvidia', 2.4, 'ion', '#0D1622')}
  ${glowCircle(46, 64, 13, 'nvidia', 2.4, 'amber')}
  ${glowCircle(82, 64, 13, 'nvidia', 2.4, 'amber')}
  ${glowPath('M 36 88 L 92 88', 'nvidia', 2.2, 'ion')}
  `,
    'amber'
  );

  // 19. VS Code (Angular Split Telemetry Ribbon)
  apps['code'] = octChassis(
    'vscode',
    `
  ${glowPath('M 84 28 L 96 34 L 96 94 L 84 100 L 34 52 L 42 44 L 84 74 Z', 'vscode', 2.5, 'ion', '#101C2E')}
  ${glowPath('M 84 28 L 34 76 L 42 84 L 84 54', 'vscode', 2.6, 'amber')}
  `,
    'ion'
  );

  // 20. Discord (Angular Tactical Comms Visor)
  apps['discord'] = octChassis(
    'discord',
    `
  ${glowPath('M 34 42 L 48 36 L 80 36 L 94 42 L 98 84 L 82 92 L 74 82 L 54 82 L 46 92 L 30 84 Z', 'discord', 2.6, 'ion', '#131B2E')}
  ${glowCircle(51, 62, 6, 'discord', 2.4, 'amber')}
  ${glowCircle(77, 62, 6, 'discord', 2.4, 'amber')}
  `,
    'ion'
  );

  // 21. Spotify (Acoustic Radar Arcs)
  apps['spotify'] = octChassis(
    'spotify',
    `
  ${glowCircle(64, 64, 34, 'spotify', 2.2, 'amber', '#141B26')}
  ${glowPath('M 42 52 C 56 46 74 47 88 55', 'spotify', 2.8, 'ion')}
  ${glowPath('M 46 65 C 58 60 72 61 83 68', 'spotify', 2.6, 'amber')}
  ${glowPath('M 50 77 C 60 73 70 74 79 79', 'spotify', 2.4, 'ion')}
  `,
    'amber'
  );

  // 22. VLC Media Player (Geometric Beacon Cone)
  apps['vlc'] = octChassis(
    'vlc',
    `
  ${glowPath('M 58 28 L 70 28 L 86 88 L 42 88 Z', 'vlc', 2.8, 'amber', '#1D1812')}
  ${glowPath('M 52 50 L 76 50 M 46 70 L 82 70', 'vlc', 2.6, 'ion')}
  ${glowPath('M 32 88 L 96 88 L 100 96 L 28 96 Z', 'vlc', 2.2, 'amber')}
  `,
    'amber'
  );

  // 23. OBS Studio (Tri-Blade Optical Shutter)
  apps['obs-studio'] = octChassis(
    'obs',
    `
  ${glowCircle(64, 64, 32, 'obs', 2.4, 'ion', '#0D1320')}
  ${glowCircle(64, 48, 11, 'obs', 2.4, 'amber')}
  ${glowCircle(50, 72, 11, 'obs', 2.4, 'amber')}
  ${glowCircle(78, 72, 11, 'obs', 2.4, 'amber')}
  `,
    'ion'
  );

  // 24. Telegram (Machined Supersonic Dart)
  apps['telegram'] = octChassis(
    'telegram',
    `
  ${glowPath('M 98 32 L 26 60 L 52 70 L 84 46 L 62 76 L 86 94 Z', 'telegram', 2.6, 'ion', '#111C2D')}
  ${glowPath('M 52 70 L 56 90 L 66 78', 'telegram', 2.2, 'amber')}
  `,
    'ion'
  );

  // 25. Blender (3D Axis Orbital Gyro)
  apps['blender'] = octChassis(
    'blender',
    `
  ${glowCircle(68, 68, 22, 'blender', 2.6, 'amber', '#181A24')}
  ${glowCircle(68, 68, 9, 'blender', 2.4, 'ion')}
  ${glowPath('M 30 68 L 50 56 M 44 38 L 62 48 M 36 90 L 52 76', 'blender', 2.8, 'amber')}
  `,
    'amber'
  );

  // 26. GIMP / Krita (Precision Vector Stylus)
  apps['gimp'] = octChassis(
    'gimp',
    `
  ${glowPath('M 34 94 L 46 68 L 84 30 L 98 44 L 60 82 Z', 'gimp', 2.6, 'amber', '#171C28')}
  ${glowPath('M 74 40 L 88 54 M 34 94 L 54 94', 'gimp', 2.4, 'ion')}
  `,
    'amber'
  );

  // 27. Obsidian (Faceted Quantum Crystal)
  apps['obsidian'] = octChassis(
    'obsidian',
    `
  ${glowPath('M 64 24 L 94 46 L 84 96 L 56 102 L 34 72 L 42 40 Z', 'obsidian', 2.6, 'ion', '#13192A')}
  ${glowPath('M 64 24 L 62 66 L 84 96 M 62 66 L 34 72 M 62 66 L 94 46', 'obsidian', 2.2, 'amber')}
  `,
    'ion',
    'hex'
  );

  // 28. Bitwarden (Vault Key Shield)
  apps['bitwarden'] = octChassis(
    'bitwarden',
    `
  ${glowPath('M 36 30 L 92 30 L 92 66 L 64 98 L 36 66 Z', 'bitwarden', 2.6, 'ion', '#101827')}
  ${glowPath('M 64 30 L 64 98', 'bitwarden', 2.6, 'amber')}
  <path d="M 64 34 L 88 34 L 88 64 L 64 92 Z" fill="#FFB020" fill-opacity="0.16"/>
  `,
    'ion'
  );

  // 29. Kate Text Editor (Telemetry Code Sheet)
  apps['kate'] = octChassis(
    'kate',
    `
  ${glowPath('M 34 30 L 94 30 L 94 98 L 34 98 Z', 'kate', 2.0, 'ion', '#0E1522')}
  ${glowPath('M 44 46 L 76 46 M 44 60 L 84 60 M 44 74 L 68 74', 'kate', 2.4, 'amber')}
  ${glowPath('M 74 70 L 86 82', 'kate', 3.0, 'ion')}
  `,
    'amber'
  );

  // 30. Discover Software Center (Orbital Download Beacon)
  apps['discover'] = octChassis(
    'discover',
    `
  ${glowPath('M 34 44 L 94 44 L 90 96 L 38 96 Z', 'discover', 2.4, 'ion', '#111A2A')}
  ${glowPath('M 50 44 L 50 32 L 78 32 L 78 44', 'discover', 2.4, 'amber')}
  ${glowPath('M 64 56 L 64 82 M 52 70 L 64 82 L 76 70', 'discover', 2.6, 'amber')}
  `,
    'amber'
  );

  // 31. Plasma System Monitor (Telemetry Pulse Oscilloscope)
  apps['plasma-systemmonitor'] = octChassis(
    'sysmon',
    `
  ${glowPath('M 26 36 L 102 36 L 102 92 L 26 92 Z', 'sysmon', 2.0, 'ion', '#080D16')}
  ${glowPath('M 28 68 L 46 68 L 54 46 L 64 84 L 74 54 L 82 68 L 100 68', 'sysmon', 2.8, 'amber')}
  `,
    'amber'
  );

  // 32. Thunderbird Mail (Subspace Comms Envelope)
  apps['thunderbird'] = octChassis(
    'mail',
    `
  ${glowPath('M 28 40 L 100 40 L 100 88 L 28 88 Z', 'mail', 2.4, 'ion', '#101827')}
  ${glowPath('M 28 42 L 64 68 L 100 42', 'mail', 2.6, 'amber')}
  `,
    'ion'
  );

  // 33. Calculator (Precision Matrix Keypad)
  apps['accessories-calculator'] = octChassis(
    'calc',
    `
  ${glowPath('M 34 28 L 94 28 L 94 46 L 34 46 Z', 'calc', 2.2, 'ion', '#0B1522')}
  ${glowPath('M 36 58 L 50 58 M 43 51 L 43 65', 'calc', 2.4, 'amber')}
  ${glowPath('M 76 58 L 90 58', 'calc', 2.4, 'ion')}
  ${glowPath('M 37 78 L 49 90 M 49 78 L 37 90', 'calc', 2.4, 'ion')}
  ${glowPath('M 76 80 L 90 80 M 76 88 L 90 88', 'calc', 2.4, 'amber')}
  `,
    'ion'
  );

  // 34. Ark Archive Manager (Compressed Containment Cube)
  apps['ark'] = octChassis(
    'ark',
    `
  ${glowPath('M 36 30 L 92 30 L 92 98 L 36 98 Z', 'ark', 2.4, 'amber', '#141B28')}
  ${glowPath('M 64 30 L 64 98', 'ark', 2.2, 'ion')}
  ${glowPath('M 54 44 L 74 44 M 54 58 L 74 58 M 54 72 L 74 72', 'ark', 2.6, 'amber')}
  `,
    'amber'
  );

  // 35. Spectacle Screenshot (Optical Targeting Frame)
  apps['spectacle'] = octChassis(
    'spectacle',
    `
  ${glowPath('M 30 46 L 30 32 L 46 32 M 82 32 L 98 32 L 98 46 M 98 82 L 98 96 L 82 96 M 46 96 L 30 96 L 30 82', 'spectacle', 2.8, 'amber')}
  ${glowCircle(64, 64, 16, 'spectacle', 2.4, 'ion')}
  <circle cx="64" cy="64" r="4" fill="#FFB020"/>
  `,
    'amber'
  );

  // 36. Gwenview Image Viewer (Holographic Landscape Aperture)
  apps['gwenview'] = octChassis(
    'gwenview',
    `
  ${glowPath('M 28 34 L 100 34 L 100 94 L 28 94 Z', 'gwenview', 2.2, 'ion', '#0E1624')}
  ${glowPath('M 32 86 L 54 58 L 70 76 L 82 64 L 96 86', 'gwenview', 2.6, 'amber')}
  ${glowCircle(80, 48, 6, 'gwenview', 2.2, 'amber')}
  `,
    'ion'
  );

  // 37. Okular Document Viewer (Optical Scan Lens)
  apps['okular'] = octChassis(
    'okular',
    `
  ${glowPath('M 34 26 L 94 26 L 94 102 L 34 102 Z', 'okular', 2.2, 'ion', '#101826')}
  ${glowCircle(64, 60, 16, 'okular', 2.6, 'amber')}
  ${glowPath('M 76 72 L 90 86', 'okular', 3.0, 'amber')}
  `,
    'amber'
  );

  // 38. Firewall / Security Shield
  apps['plasma-firewall'] = octChassis(
    'firewall',
    `
  ${glowPath('M 64 24 L 96 38 L 92 74 L 64 102 L 36 74 L 32 38 Z', 'firewall', 2.8, 'amber', '#1C1414')}
  ${glowPath('M 48 64 L 60 76 L 82 48', 'firewall', 2.8, 'ion')}
  `,
    'amber',
    'hex'
  );

  // 39. KDE Connect (Quantum Device Sync Link)
  apps['kdeconnect'] = octChassis(
    'kdeconnect',
    `
  ${glowPath('M 44 26 L 84 26 L 84 102 L 44 102 Z', 'kdeconnect', 2.4, 'ion', '#0F1826')}
  ${glowPath('M 54 56 L 74 56 M 66 48 L 74 56 L 66 64', 'kdeconnect', 2.4, 'amber')}
  ${glowPath('M 74 72 L 54 72 M 62 64 L 54 72 L 62 80', 'kdeconnect', 2.4, 'ion')}
  `,
    'ion'
  );

  // 40. KInfoCenter (Diagnostic Telemetry Node)
  apps['kinfocenter'] = octChassis(
    'kinfocenter',
    `
  ${glowCircle(64, 64, 32, 'kinfocenter', 2.2, 'ion')}
  ${glowPath('M 64 56 L 64 84', 'kinfocenter', 3.6, 'amber')}
  <circle cx="64" cy="43" r="4.2" fill="#FFF4D4"/>
  `,
    'ion'
  );

  // 41. LibreOffice Writer / Calc / Impress
  apps['libreoffice-writer'] = octChassis(
    'lowriter',
    `
  ${glowPath('M 36 28 L 76 28 L 92 44 L 92 100 L 36 100 Z', 'lowriter', 2.4, 'ion', '#101A2C')}
  ${glowPath('M 46 54 L 82 54 M 46 66 L 82 66 M 46 78 L 70 78', 'lowriter', 2.4, 'amber')}
  `,
    'ion'
  );
  apps['libreoffice-calc'] = octChassis(
    'localc',
    `
  ${glowPath('M 34 32 L 94 32 L 94 96 L 34 96 Z', 'localc', 2.2, 'ion', '#0E1924')}
  ${glowPath('M 34 52 L 94 52 M 34 74 L 94 74 M 54 32 L 54 96 M 74 32 L 74 96', 'localc', 2.0, 'amber')}
  `,
    'amber'
  );
  apps['libreoffice-impress'] = octChassis(
    'loimpress',
    `
  ${glowPath('M 28 34 L 100 34 L 100 84 L 28 84 Z', 'loimpress', 2.4, 'amber', '#1A1612')}
  ${glowPath('M 54 84 L 46 98 M 74 84 L 82 98 M 42 68 L 56 54 L 68 64 L 84 48', 'loimpress', 2.4, 'ion')}
  `,
    'amber'
  );

  // 42. Lutris / Heroic / Partition Manager / Timeshift / KWallet
  apps['lutris'] = octChassis(
    'lutris',
    `
  ${glowPath('M 34 42 L 64 26 L 94 42 L 94 86 L 64 102 L 34 86 Z', 'lutris', 2.4, 'amber', '#181822')}
  ${glowPath('M 50 48 L 50 80 L 78 80', 'lutris', 3.4, 'ion')}
  `,
    'amber',
    'hex'
  );
  apps['partitionmanager'] = octChassis(
    'partmgr',
    `
  ${glowCircle(64, 64, 32, 'partmgr', 2.4, 'ion', '#101826')}
  ${glowPath('M 64 64 L 64 32 M 64 64 L 92 78 M 64 64 L 40 84', 'partmgr', 2.6, 'amber')}
  `,
    'amber'
  );
  apps['timeshift'] = octChassis(
    'timeshift',
    `
  ${glowCircle(64, 64, 30, 'timeshift', 2.4, 'amber')}
  ${glowPath('M 64 42 L 64 64 L 82 74', 'timeshift', 2.8, 'ion')}
  ${glowPath('M 32 48 L 40 34 L 48 46', 'timeshift', 2.2, 'amber')}
  `,
    'amber'
  );
  apps['kwalletmanager'] = octChassis(
    'kwallet',
    `
  ${glowPath('M 30 42 L 98 42 L 98 90 L 30 90 Z', 'kwallet', 2.4, 'amber', '#141B28')}
  ${glowPath('M 74 58 L 98 58 L 98 74 L 74 74 Z', 'kwallet', 2.4, 'ion', '#0D1522')}
  <circle cx="84" cy="66" r="3.5" fill="#FFB020"/>
  `,
    'amber'
  );

  return apps;
}

function buildPlaceIcons(): Record<string, string> {
  return {
    folder: makeFolderSvg('fld', glowPath('M 48 76 L 80 76', 'fld', 2.2, 'ion')),
    'user-home': makeFolderSvg(
      'fhome',
      glowPath('M 46 78 L 64 62 L 82 78 M 52 76 L 52 94 L 76 94 L 76 76', 'fhome', 2.4, 'amber')
    ),
    'folder-downloads': makeFolderSvg(
      'fdown',
      glowPath('M 64 60 L 64 90 M 52 78 L 64 90 L 76 78 M 48 96 L 80 96', 'fdown', 2.5, 'ion'),
      'ion'
    ),
    'folder-documents': makeFolderSvg(
      'fdoc',
      glowPath('M 48 64 L 80 64 M 48 76 L 80 76 M 48 88 L 68 88', 'fdoc', 2.4, 'amber')
    ),
    'folder-pictures': makeFolderSvg(
      'fpic',
      glowPath('M 44 92 L 58 72 L 68 84 L 76 74 L 86 92', 'fpic', 2.4, 'ion') +
        glowCircle(76, 62, 4, 'fpic', 2.0, 'amber')
    ),
    'folder-music': makeFolderSvg(
      'fmus',
      glowPath('M 54 90 L 54 64 L 80 58 L 80 84', 'fmus', 2.5, 'amber') +
        glowCircle(50, 90, 4.5, 'fmus', 2.0, 'ion') +
        glowCircle(76, 84, 4.5, 'fmus', 2.0, 'ion')
    ),
    'folder-videos': makeFolderSvg(
      'fvid',
      glowPath('M 54 62 L 80 76 L 54 90 Z', 'fvid', 2.6, 'amber', '#1B1A16')
    ),
    'folder-games': makeFolderSvg(
      'fgam',
      glowPath('M 46 76 L 58 76 M 52 70 L 52 82', 'fgam', 2.4, 'ion') +
        '<circle cx="74" cy="72" r="3.5" fill="#FFB020"/><circle cx="82" cy="80" r="3.5" fill="#7CE8FF"/>'
    ),
    'folder-development': makeFolderSvg(
      'fdev',
      glowPath('M 52 64 L 40 76 L 52 88 M 76 64 L 88 76 L 76 88 M 68 60 L 60 92', 'fdev', 2.4, 'ion'),
      'ion'
    ),
    'user-desktop': octChassis(
      'udesk',
      `
    ${glowPath('M 26 32 L 102 32 L 102 84 L 26 84 Z', 'udesk', 2.4, 'ion', '#0B1220')}
    ${glowPath('M 46 96 L 82 96 M 64 84 L 64 96', 'udesk', 2.6, 'amber')}
    ${glowPath('M 36 74 L 92 74', 'udesk', 2.2, 'amber')}
    `,
      'ion'
    ),
    'user-trash': octChassis(
      'utrash',
      `
    ${glowPath('M 36 42 L 92 42 M 52 32 L 76 32 L 78 42 L 50 42 Z', 'utrash', 2.4, 'ion')}
    ${glowPath('M 42 42 L 46 96 L 82 96 L 86 42', 'utrash', 2.4, 'amber', '#121824')}
    ${glowPath('M 56 54 L 56 84 M 72 54 L 72 84', 'utrash', 2.0, 'ion')}
    `,
      'ion'
    ),
    'user-trash-full': octChassis(
      'utrashf',
      `
    ${glowPath('M 36 42 L 92 42 M 52 30 L 76 30 L 78 42 L 50 42 Z', 'utrashf', 2.6, 'amber')}
    ${glowPath('M 42 42 L 46 96 L 82 96 L 86 42', 'utrashf', 2.6, 'amber', '#231610')}
    ${glowPath('M 52 54 L 76 54 M 54 68 L 74 68 M 56 82 L 72 82', 'utrashf', 2.4, 'amber')}
    `,
      'amber'
    ),
  };
}

function buildDeviceIcons(): Record<string, string> {
  const d: Record<string, string> = {};
  d['drive-harddisk'] = octChassis(
    'dhdd',
    `${glowPath('M 30 36 L 98 36 L 98 92 L 30 92 Z', 'dhdd', 2.2, 'ion', '#0D1522')}${glowPath('M 38 78 L 90 78', 'dhdd', 2.4, 'amber')}<circle cx="84" cy="52" r="5" fill="#FFB020"/>`
  );
  d['drive-harddisk-solidstate'] = octChassis(
    'dssd',
    `${glowPath('M 26 42 L 102 42 L 102 86 L 26 86 Z', 'dssd', 2.4, 'amber', '#141B28')}${glowPath('M 36 56 L 62 56 L 62 72 L 36 72 Z M 72 56 L 92 56 M 72 68 L 92 68', 'dssd', 2.2, 'ion')}`
  );
  d['drive-harddisk-root'] = octChassis(
    'droot',
    `${glowPath('M 30 34 L 98 34 L 98 94 L 30 94 Z', 'droot', 2.4, 'amber', '#161B26')}${glowPath('M 50 78 L 64 48 L 78 78 M 56 68 L 72 68', 'droot', 2.4, 'ion')}`
  );
  d['drive-removable-media'] = octChassis(
    'dusb',
    `${glowPath('M 48 26 L 80 26 L 80 46 L 48 46 Z', 'dusb', 2.2, 'ion')}${glowPath('M 38 46 L 90 46 L 90 98 L 38 98 Z', 'dusb', 2.4, 'amber', '#141B28')}${glowPath('M 64 58 L 64 86 M 56 66 L 64 58 L 72 66', 'dusb', 2.2, 'ion')}`
  );
  d['drive-optical'] = octChassis(
    'dopt',
    `${glowCircle(64, 64, 32, 'dopt', 2.4, 'ion')}${glowCircle(64, 64, 11, 'dopt', 2.6, 'amber')}`
  );
  d['drive-partition'] = octChassis(
    'dpart',
    `${glowCircle(64, 64, 30, 'dpart', 2.4, 'amber')}${glowPath('M 64 34 L 64 64 L 90 78', 'dpart', 2.4, 'ion')}`
  );
  d['media-flash-sd-mmc'] = octChassis(
    'dsd',
    `${glowPath('M 42 26 L 76 26 L 90 40 L 90 100 L 42 100 Z', 'dsd', 2.4, 'amber', '#121926')}${glowPath('M 52 38 L 52 52 M 62 38 L 62 52 M 72 38 L 72 52', 'dsd', 2.4, 'ion')}`
  );
  d['network-server'] = octChassis(
    'dnas',
    `${glowPath('M 30 32 L 98 32 L 98 52 L 30 52 Z M 30 60 L 98 60 L 98 80 L 30 80 Z', 'dnas', 2.2, 'ion', '#101826')}${glowPath('M 64 80 L 64 96 M 44 96 L 84 96', 'dnas', 2.4, 'amber')}`
  );
  d['computer'] = octChassis(
    'dcomp',
    `${glowPath('M 26 30 L 102 30 L 102 80 L 26 80 Z', 'dcomp', 2.4, 'amber', '#0D1524')}${glowPath('M 48 96 L 80 96 M 64 80 L 64 96', 'dcomp', 2.4, 'ion')}`
  );
  d['cpu'] = octChassis(
    'dcpu',
    `${glowPath('M 40 40 L 88 40 L 88 88 L 40 88 Z', 'dcpu', 2.6, 'amber', '#161C28')}${glowPath('M 52 52 L 76 52 L 76 76 L 52 76 Z', 'dcpu', 2.2, 'ion')}${glowPath('M 50 28 L 50 40 M 64 28 L 64 40 M 78 28 L 78 40 M 50 88 L 50 100 M 64 88 L 64 100 M 78 88 L 78 100 M 28 50 L 40 50 M 28 64 L 40 64 M 28 78 L 40 78 M 88 50 L 100 50 M 88 64 L 100 64 M 88 78 L 100 78', 'dcpu', 2.0, 'ion')}`
  );
  d['video-display'] = octChassis(
    'ddisp',
    `${glowPath('M 24 32 L 104 32 L 104 82 L 24 82 Z', 'ddisp', 2.4, 'ion', '#0B1320')}${glowPath('M 44 96 L 84 96 M 64 82 L 64 96', 'ddisp', 2.4, 'amber')}`
  );
  d['input-keyboard'] = octChassis(
    'dkbd',
    `${glowPath('M 24 44 L 104 44 L 104 86 L 24 86 Z', 'dkbd', 2.4, 'ion', '#101826')}${glowPath('M 34 56 L 44 56 M 52 56 L 62 56 M 70 56 L 80 56 M 88 56 L 96 56 M 44 74 L 84 74', 'dkbd', 2.6, 'amber')}`
  );
  d['input-mouse'] = octChassis(
    'dmse',
    `${glowPath('M 44 36 L 54 26 L 74 26 L 84 36 L 84 90 L 74 100 L 54 100 L 44 90 Z', 'dmse', 2.4, 'ion', '#121A28')}${glowPath('M 64 38 L 64 56', 'dmse', 3.0, 'amber')}`
  );
  d['input-touchpad'] = octChassis(
    'dtpd',
    `${glowPath('M 28 34 L 100 34 L 100 94 L 28 94 Z', 'dtpd', 2.4, 'ion', '#101826')}${glowPath('M 28 76 L 100 76 M 64 76 L 64 94', 'dtpd', 2.4, 'amber')}`
  );
  d['camera-web'] = octChassis(
    'dcam',
    `${glowCircle(64, 58, 24, 'dcam', 2.4, 'ion', '#101826')}${glowCircle(64, 58, 10, 'dcam', 2.6, 'amber')}${glowPath('M 44 96 L 84 96 M 64 82 L 64 96', 'dcam', 2.4, 'ion')}`
  );
  d['audio-headphones'] = octChassis(
    'dhph',
    `${glowPath('M 32 68 L 32 54 L 46 34 L 82 34 L 96 54 L 96 68', 'dhph', 2.6, 'ion')}${glowPath('M 28 66 L 42 66 L 42 92 L 28 92 Z M 86 66 L 100 66 L 100 92 L 86 92 Z', 'dhph', 2.6, 'amber', '#181A24')}`
  );
  d['audio-speakers'] = octChassis(
    'dspk',
    `${glowPath('M 38 26 L 90 26 L 90 102 L 38 102 Z', 'dspk', 2.2, 'ion', '#101826')}${glowCircle(64, 46, 8, 'dspk', 2.2, 'ion')}${glowCircle(64, 76, 15, 'dspk', 2.6, 'amber')}`
  );
  d['audio-input-microphone'] = octChassis(
    'dmic',
    `${glowPath('M 52 28 L 76 28 L 76 66 L 52 66 Z', 'dmic', 2.6, 'amber', '#161C28')}${glowPath('M 40 58 L 40 72 L 54 84 L 74 84 L 88 72 L 88 58 M 64 84 L 64 98 M 48 98 L 80 98', 'dmic', 2.4, 'ion')}`
  );
  d['battery'] = octChassis(
    'dbat',
    `${glowPath('M 42 34 L 86 34 L 86 100 L 42 100 Z M 54 24 L 74 24 L 74 34 L 54 34 Z', 'dbat', 2.4, 'ion', '#101826')}${glowPath('M 52 50 L 76 50 M 52 66 L 76 66 M 52 82 L 76 82', 'dbat', 3.0, 'amber')}`
  );
  d['network-wired'] = octChassis(
    'deth',
    `${glowPath('M 34 36 L 94 36 L 94 84 L 74 84 L 74 96 L 54 96 L 54 84 L 34 84 Z', 'deth', 2.4, 'ion', '#101826')}${glowPath('M 48 48 L 48 64 M 64 48 L 64 64 M 80 48 L 80 64', 'deth', 2.6, 'amber')}`
  );
  d['network-wireless'] = octChassis(
    'dwifi',
    `${glowPath('M 30 52 C 48 36 80 36 98 52', 'dwifi', 2.6, 'ion')}${glowPath('M 42 66 C 54 56 74 56 86 66', 'dwifi', 2.6, 'amber')}${glowCircle(64, 84, 6, 'dwifi', 2.6, 'amber')}`
  );
  d['phone'] = octChassis(
    'dphn',
    `${glowPath('M 44 24 L 84 24 L 84 104 L 44 104 Z', 'dphn', 2.4, 'ion', '#101826')}${glowPath('M 56 92 L 72 92', 'dphn', 2.6, 'amber')}`
  );
  d['tablet'] = octChassis(
    'dtab',
    `${glowPath('M 32 24 L 96 24 L 96 104 L 32 104 Z', 'dtab', 2.4, 'ion', '#101826')}${glowPath('M 56 92 L 72 92', 'dtab', 2.6, 'amber')}`
  );
  d['printer'] = octChassis(
    'dprn',
    `${glowPath('M 42 28 L 86 28 L 86 48 L 42 48 Z M 28 48 L 100 48 L 100 84 L 28 84 Z', 'dprn', 2.4, 'ion', '#101826')}${glowPath('M 44 74 L 84 74 L 84 100 L 44 100 Z', 'dprn', 2.4, 'amber', '#141B28')}`
  );
  return d;
}

function buildMimeIcons(): Record<string, string> {
  return {
    'application-pdf': makeMimeSvg('mpdf', glowPath('M 42 46 L 86 46 M 42 60 L 76 60 M 42 74 L 64 74', 'mpdf', 2.6, 'amber'), 'PDF', 'amber'),
    'text-plain': makeMimeSvg('mtxt', glowPath('M 40 44 L 88 44 M 40 58 L 88 58 M 40 72 L 74 72', 'mtxt', 2.2, 'ion'), 'TXT', 'ion'),
    'text-markdown': makeMimeSvg('mmd', glowPath('M 40 72 L 40 44 L 54 60 L 68 44 L 68 72 M 82 44 L 82 72 M 75 64 L 82 72 L 89 64', 'mmd', 2.4, 'ion'), 'MD', 'ion'),
    'application-msword': makeMimeSvg('mdoc', glowPath('M 38 44 L 46 74 L 58 52 L 70 74 L 78 44', 'mdoc', 2.6, 'ion'), 'DOC', 'ion'),
    'application-vnd.ms-excel': makeMimeSvg('mxls', glowPath('M 40 42 L 88 42 L 88 76 L 40 76 Z M 40 59 L 88 59 M 64 42 L 64 76', 'mxls', 2.2, 'amber'), 'XLS', 'amber'),
    'application-vnd.ms-powerpoint': makeMimeSvg('mppt', glowPath('M 42 42 L 86 42 L 86 74 L 42 74 Z M 50 64 L 62 52 L 70 60 L 80 48', 'mppt', 2.4, 'amber'), 'PPT', 'amber'),
    'image-x-generic': makeMimeSvg('mimg', glowPath('M 38 74 L 54 52 L 66 66 L 76 56 L 90 74', 'mimg', 2.4, 'ion') + glowCircle(76, 44, 4, 'mimg', 2.0, 'amber'), 'IMG', 'ion'),
    'video-x-generic': makeMimeSvg('mvid', glowPath('M 52 40 L 82 58 L 52 76 Z', 'mvid', 2.6, 'amber'), 'VID', 'amber'),
    'audio-x-generic': makeMimeSvg('maud', glowPath('M 42 58 L 42 48 M 52 68 L 52 38 M 64 74 L 64 34 M 76 66 L 76 42 M 86 58 L 86 48', 'maud', 2.6, 'amber'), 'AUD', 'amber'),
    'application-x-archive': makeMimeSvg('mzip', glowPath('M 64 36 L 64 78 M 54 46 L 74 46 M 54 58 L 74 58 M 54 70 L 74 70', 'mzip', 2.6, 'amber'), 'ZIP', 'amber'),
    'application-x-cd-image': makeMimeSvg('miso', glowCircle(64, 56, 18, 'miso', 2.4, 'ion') + glowCircle(64, 56, 6, 'miso', 2.4, 'amber'), 'ISO', 'ion'),
    'application-x-ms-dos-executable': makeMimeSvg('mexe', glowPath('M 42 40 L 60 40 L 60 56 L 42 56 Z M 68 40 L 86 40 L 86 56 L 68 56 Z M 42 62 L 60 62 L 60 78 L 42 78 Z M 68 62 L 86 62 L 86 78 L 68 78 Z', 'mexe', 2.2, 'amber'), 'EXE', 'amber'),
    'application-x-executable': makeMimeSvg('mbin', glowPath('M 44 44 L 60 58 L 44 72 M 64 72 L 84 72', 'mbin', 2.6, 'ion'), 'BIN', 'ion'),
    'application-x-desktop': makeMimeSvg('mdsk', glowPath('M 64 36 L 84 58 L 64 78 L 44 58 Z', 'mdsk', 2.6, 'amber'), 'APP', 'amber'),
    'text-x-script': makeMimeSvg('msh', glowPath('M 42 44 L 58 58 L 42 72 M 64 72 L 84 72', 'msh', 2.6, 'amber'), 'SH', 'amber'),
    'text-x-python': makeMimeSvg('mpy', glowPath('M 46 52 L 46 40 L 72 40 L 72 58 L 56 58 L 56 76 L 82 76 L 82 64', 'mpy', 2.6, 'amber'), 'PY', 'amber'),
    'application-javascript': makeMimeSvg('mjs', glowPath('M 50 42 L 40 58 L 50 74 M 78 42 L 88 58 L 78 74 M 68 40 L 60 76', 'mjs', 2.4, 'amber'), 'JS', 'amber'),
    'text-html': makeMimeSvg('mhtm', glowPath('M 50 44 L 38 58 L 50 72 M 78 44 L 90 58 L 78 72', 'mhtm', 2.6, 'ion'), 'HTML', 'ion'),
    'application-json': makeMimeSvg('mjsn', glowPath('M 50 40 L 42 48 L 42 54 L 36 58 L 42 62 L 42 68 L 50 76 M 78 40 L 86 48 L 86 54 L 92 58 L 86 62 L 86 68 L 78 76', 'mjsn', 2.4, 'amber'), 'JSON', 'amber'),
    'application-vnd.sqlite3': makeMimeSvg('mdb', glowPath('M 42 44 C 42 38 86 38 86 44 L 86 72 C 86 78 42 78 42 72 Z M 42 58 C 42 64 86 64 86 58', 'mdb', 2.4, 'ion'), 'SQL', 'ion'),
    'application-x-pem-key': makeMimeSvg('mkey', glowCircle(52, 56, 10, 'mkey', 2.4, 'amber') + glowPath('M 62 56 L 88 56 M 78 56 L 78 66 M 86 56 L 86 64', 'mkey', 2.4, 'amber'), 'KEY', 'amber'),
    'font-x-generic': makeMimeSvg('mfnt', glowPath('M 44 74 L 64 38 L 84 74 M 52 62 L 76 62', 'mfnt', 2.6, 'ion'), 'FONT', 'ion'),
    'application-x-bittorrent': makeMimeSvg('mtor', glowPath('M 64 38 L 64 74 M 50 60 L 64 74 L 78 60', 'mtor', 2.6, 'amber'), 'TOR', 'amber'),
    'application-x-blender': makeMimeSvg('m3d', glowPath('M 64 36 L 86 48 L 86 70 L 64 80 L 42 70 L 42 48 Z M 42 48 L 64 60 L 86 48 M 64 60 L 64 80', 'm3d', 2.2, 'amber'), '3D', 'amber'),
  };
}

function buildStatusIcons(): Record<string, string> {
  return {
    'audio-volume-high': makeStatusSvg('svol', `${glowPath('M 12 24 L 24 24 L 38 14 L 38 50 L 24 40 L 12 40 Z', 'svol', 2.6, 'ion', '#111A28')}${glowPath('M 46 22 C 52 28 52 36 46 42 M 52 14 C 60 24 60 40 52 50', 'svol', 2.4, 'amber')}`),
    'audio-volume-muted': makeStatusSvg('smut', `${glowPath('M 12 24 L 24 24 L 38 14 L 38 50 L 24 40 L 12 40 Z', 'smut', 2.6, 'ion', '#111A28')}${glowPath('M 44 24 L 56 40 M 56 24 L 44 40', 'smut', 2.8, 'amber')}`),
    'microphone-sensitivity-high': makeStatusSvg('smic', `${glowPath('M 24 12 L 40 12 L 40 34 L 24 34 Z', 'smic', 2.6, 'amber', '#141B28')}${glowPath('M 16 28 L 16 38 L 26 46 L 38 46 L 48 38 L 48 28 M 32 46 L 32 56 M 22 56 L 42 56', 'smic', 2.4, 'ion')}`),
    'network-wireless-connected-100': makeStatusSvg('swifi', `${glowPath('M 10 24 C 22 12 42 12 54 24', 'swifi', 2.8, 'ion')}${glowPath('M 18 35 C 26 27 38 27 46 35', 'swifi', 2.8, 'amber')}${glowCircle(32, 48, 5, 'swifi', 2.6, 'amber')}`),
    'network-wired-activated': makeStatusSvg('seth', `${glowPath('M 14 16 L 50 16 L 50 44 L 38 44 L 38 52 L 26 52 L 26 44 L 14 44 Z', 'seth', 2.6, 'ion', '#101826')}${glowPath('M 24 24 L 24 34 M 32 24 L 32 34 M 40 24 L 40 34', 'seth', 2.6, 'amber')}`),
    'network-vpn': makeStatusSvg('svpn', `${glowPath('M 32 10 L 52 18 L 50 38 L 32 54 L 14 38 L 12 18 Z', 'svpn', 2.6, 'amber', '#141A26')}${glowPath('M 24 32 L 30 38 L 42 24', 'svpn', 2.6, 'ion')}`),
    'battery-full': makeStatusSvg('sbat', `${glowPath('M 10 20 L 50 20 L 50 44 L 10 44 Z M 50 27 L 56 27 L 56 37 L 50 37 Z', 'sbat', 2.4, 'ion', '#101826')}${glowPath('M 18 26 L 18 38 M 28 26 L 28 38 M 38 26 L 38 38', 'sbat', 3.0, 'amber')}`),
    'battery-charging': makeStatusSvg('schg', `${glowPath('M 10 20 L 50 20 L 50 44 L 10 44 Z M 50 27 L 56 27 L 56 37 L 50 37 Z', 'schg', 2.4, 'ion', '#101826')}${glowPath('M 34 22 L 24 33 L 32 33 L 28 42 L 38 31 L 30 31 Z', 'schg', 2.4, 'amber')}`),
    'brightness-high': makeStatusSvg('sbri', `${glowCircle(32, 32, 11, 'sbri', 2.6, 'amber')}${glowPath('M 32 8 L 32 15 M 32 49 L 32 56 M 8 32 L 15 32 M 49 32 L 56 32 M 15 15 L 20 20 M 44 44 L 49 49 M 49 15 L 44 20 M 20 44 L 15 49', 'sbri', 2.4, 'ion')}`),
    'preferences-system-bluetooth': makeStatusSvg('sbt', glowPath('M 22 20 L 42 42 L 32 52 L 32 12 L 42 22 L 22 44', 'sbt', 2.8, 'ion')),
    notifications: makeStatusSvg('snot', `${glowPath('M 32 12 L 44 22 L 48 44 L 16 44 L 20 22 Z', 'snot', 2.6, 'amber', '#141B28')}${glowPath('M 26 50 L 38 50', 'snot', 2.8, 'ion')}`),
    'notifications-disabled': makeStatusSvg('snod', `${glowPath('M 32 12 L 44 22 L 48 44 L 16 44 L 20 22 Z', 'snod', 2.2, 'ion')}${glowPath('M 12 12 L 52 52', 'snod', 2.8, 'amber')}`),
    klipper: makeStatusSvg('sklp', `${glowPath('M 16 14 L 48 14 L 48 54 L 16 54 Z M 24 10 L 40 10 L 40 18 L 24 18 Z', 'sklp', 2.4, 'ion', '#101826')}${glowPath('M 24 28 L 40 28 M 24 38 L 36 38', 'sklp', 2.4, 'amber')}`),
    'device-notifier': makeStatusSvg('sdev', `${glowPath('M 22 10 L 42 10 L 42 24 L 22 24 Z M 16 24 L 48 24 L 48 54 L 16 54 Z', 'sdev', 2.4, 'amber', '#121824')}${glowPath('M 32 32 L 32 46', 'sdev', 2.4, 'ion')}`),
    'update-high': makeStatusSvg('supd', `${glowCircle(32, 32, 22, 'supd', 2.4, 'ion')}${glowPath('M 32 44 L 32 20 M 22 30 L 32 20 L 42 30', 'supd', 2.8, 'amber')}`),
    'media-playback-playing': makeStatusSvg('smed', glowPath('M 20 14 L 50 32 L 20 50 Z', 'smed', 2.8, 'amber', '#1A1812')),
    plasmavault: makeStatusSvg('svlt', `${glowPath('M 16 28 L 48 28 L 48 54 L 16 54 Z', 'svlt', 2.6, 'amber', '#141B28')}${glowPath('M 22 28 L 22 18 L 32 12 L 42 18 L 42 28', 'svlt', 2.6, 'ion')}`),
    'kdeconnect-tray': makeStatusSvg('skdc', `${glowPath('M 20 10 L 44 10 L 44 54 L 20 54 Z', 'skdc', 2.6, 'ion', '#101826')}${glowPath('M 26 44 L 38 44', 'skdc', 2.6, 'amber')}`),
    'input-keyboard': makeStatusSvg('skbd', `${glowPath('M 10 20 L 54 20 L 54 46 L 10 46 Z', 'skbd', 2.4, 'ion', '#101826')}${glowPath('M 18 30 L 46 30 M 22 38 L 42 38', 'skbd', 2.4, 'amber')}`),
    'mockingbird-tray': makeStatusSvg('smbt', `${glowPath('M 32 12 L 54 24 L 32 36 L 10 24 Z', 'smbt', 2.6, 'amber', '#181820')}${glowPath('M 10 38 L 32 50 L 54 38', 'smbt', 2.6, 'ion')}`),
    steam_tray_mono: makeStatusSvg('sstm', `${glowCircle(40, 24, 9, 'sstm', 2.6, 'amber')}${glowCircle(22, 42, 7, 'sstm', 2.4, 'ion')}${glowPath('M 34 30 L 26 38', 'sstm', 2.8, 'amber')}`),
    'discord-tray': makeStatusSvg('sdsc', `${glowPath('M 14 18 L 50 18 L 54 46 L 42 52 L 36 44 L 28 44 L 22 52 L 10 46 Z', 'sdsc', 2.4, 'ion', '#121A28')}<circle cx="24" cy="32" r="3.5" fill="#FFB020"/><circle cx="40" cy="32" r="3.5" fill="#FFB020"/>`),
    'obs-tray': makeStatusSvg('sobs', `${glowCircle(32, 32, 20, 'sobs', 2.4, 'ion')}${glowCircle(32, 32, 8, 'sobs', 2.6, 'amber')}`),
    'weather-clear': makeStatusSvg('swth', `${glowCircle(32, 32, 12, 'swth', 2.6, 'amber')}${glowPath('M 32 10 L 32 16 M 32 48 L 32 54 M 10 32 L 16 32 M 48 32 L 54 32', 'swth', 2.4, 'amber')}`),
    'system-shutdown': makeStatusSvg('spwr', `${glowPath('M 32 10 L 32 30', 'spwr', 3.0, 'amber')}${glowPath('M 20 18 C 12 24 12 40 20 48 C 28 54 36 54 44 48 C 52 40 52 24 44 18', 'spwr', 2.8, 'amber')}`),
    configure: makeStatusSvg('scfg', `${glowCircle(32, 32, 16, 'scfg', 2.4, 'ion')}${glowCircle(32, 32, 6, 'scfg', 2.6, 'amber')}`),
    'arrow-up': makeStatusSvg('saup', glowPath('M 16 40 L 32 22 L 48 40', 'saup', 3.0, 'amber')),
    'arrow-down': makeStatusSvg('sadn', glowPath('M 16 24 L 32 42 L 48 24', 'sadn', 3.0, 'ion')),
  };
}

function buildSettingsIcons(apps: Record<string, string>, devices: Record<string, string>): Record<string, string> {
  return {
    'preferences-desktop-theme-global': apps['goshawk-logo'],
    'preferences-desktop-color': octChassis('scol', `${glowCircle(50, 56, 14, 'scol', 2.4, 'amber')}${glowCircle(76, 56, 14, 'scol', 2.4, 'ion')}${glowCircle(64, 78, 14, 'scol', 2.4, 'amber')}`),
    'preferences-desktop-icons': apps['goshawk-app-grid'],
    'preferences-desktop-font': octChassis('sfnt', glowPath('M 38 90 L 64 34 L 90 90 M 48 72 L 80 72', 'sfnt', 3.0, 'amber')),
    'preferences-desktop-wallpaper': apps['gwenview'],
    'preferences-desktop-display': devices['video-display'],
    'preferences-desktop-sound': devices['audio-speakers'],
    'preferences-system-network': devices['network-wireless'],
    'preferences-system-bluetooth': octChassis('sblt', glowPath('M 48 44 L 80 76 L 64 94 L 64 34 L 80 50 L 48 82', 'sblt', 2.8, 'ion')),
    'preferences-system-power-management': devices['battery'],
    'preferences-system-users': octChassis('susr', `${glowCircle(64, 48, 14, 'susr', 2.6, 'amber')}${glowPath('M 36 94 L 44 74 L 84 74 L 92 94', 'susr', 2.6, 'ion')}`),
    'preferences-security-firewall': apps['plasma-firewall'],
    'preferences-desktop-keyboard': devices['input-keyboard'],
    'preferences-desktop-mouse': devices['input-mouse'],
    'preferences-desktop-touchpad': devices['input-touchpad'],
    'preferences-desktop-gaming': apps['input-gaming'],
    'preferences-desktop-notification': octChassis('sntf', `${glowPath('M 64 28 L 84 46 L 92 84 L 36 84 L 44 46 Z', 'sntf', 2.6, 'amber', '#141B28')}${glowPath('M 54 94 L 74 94', 'sntf', 2.8, 'ion')}`),
    'preferences-system-windows': octChassis('swin', `${glowPath('M 28 32 L 100 32 L 100 96 L 28 96 Z', 'swin', 2.4, 'ion', '#0E1524')}${glowPath('M 28 46 L 100 46', 'swin', 2.6, 'amber')}`),
    'preferences-system-time': apps['timeshift'],
    'system-software-update': apps['discover'],
  };
}

const APP_ALIASES: Record<string, string[]> = {
  'goshawk-logo': ['kestrel', 'goshawk', 'start-here-kde', 'start-here', 'distributor-logo', 'distributor-logo-archlinux', 'goshawk-hyperion'],
  'goshawk-app-grid': ['goshawk-launchpad', 'launchpad-grid', 'view-app-grid', 'view-app-grid-symbolic', 'app-launcher'],
  'application-menu': ['open-menu', 'open-menu-symbolic', 'show-menu', 'application-menu-symbolic'],
  dolphin: ['org.kde.dolphin', 'system-file-manager', 'file-manager', 'nemo', 'thunar', 'nautilus', 'pcmanfm'],
  konsole: ['org.kde.konsole', 'utilities-terminal', 'terminal', 'alacritty', 'kitty', 'wezterm', 'foot', 'gnome-terminal'],
  systemsettings: ['preferences-system', 'org.kde.systemsettings', 'goshawk-settings', 'apexos-control-centre', 'settings'],
  'brave-browser': ['brave', 'brave-desktop', 'com.brave.Browser'],
  firefox: ['firefox-esr', 'firefox-developer-edition', 'org.mozilla.firefox', 'librewolf', 'zen-browser', 'waterfox', 'internet-web-browser'],
  'google-chrome': ['chromium', 'chromium-browser', 'vivaldi', 'opera', 'microsoft-edge', 'com.google.Chrome'],
  condor: ['goshawk-condor', 'org.goshawk.condor'],
  mockingbird: ['goshawk-mockingbird', 'org.goshawk.mockingbird', 'virt-manager', 'virtualbox', 'qemu'],
  merlin: ['goshawk-assistant', 'merlin-assistant', 'org.goshawk.merlin'],
  vulture: ['goshawk-vulture', 'goshawk-cleaner', 'org.goshawk.vulture', 'bleachbit'],
  lyrebird: ['goshawk-lyrebird', 'org.goshawk.lyrebird', 'audacity', 'easyeffects'],
  kingfisher: ['goshawk-office', 'goshawk-kingfisher', 'org.goshawk.kingfisher'],
  steam: ['steam-launcher', 'com.valvesoftware.Steam', 'steam-native'],
  'input-gaming': ['applications-games', 'heroic', 'com.heroicgameslauncher.hgl', 'prismlauncher', 'bottles', 'retroarch'],
  'nvidia-settings': ['nvidia', 'lact', 'corectrl', 'nvtop', 'mangohud'],
  code: ['visual-studio-code', 'vscode', 'vscodium', 'codium', 'com.visualstudio.code', 'zed', 'cursor', 'sublime-text'],
  discord: ['com.discordapp.Discord', 'vesktop', 'webcord', 'armcord', 'element-desktop', 'slack'],
  spotify: ['spotify-client', 'com.spotify.Client', 'elisa', 'strawberry', 'rhythmbox', 'amberol'],
  vlc: ['org.videolan.VLC', 'mpv', 'haruna', 'celluloid', 'smplayer', 'kodi'],
  'obs-studio': ['com.obsproject.Studio', 'obs', 'kdenlive', 'simplescreenrecorder'],
  telegram: ['org.telegram.desktop', 'telegram-desktop', 'signal-desktop', 'whatsapp-for-linux'],
  blender: ['org.blender.Blender', 'freecad', 'godot'],
  gimp: ['org.gimp.GIMP', 'krita', 'org.kde.krita', 'inkscape', 'darktable'],
  obsidian: ['md.obsidian.Obsidian', 'logseq', 'joplin', 'notion'],
  bitwarden: ['com.bitwarden.desktop', 'keepassxc', '1password'],
  kate: ['org.kde.kate', 'org.kde.kwrite', 'kwrite', 'accessories-text-editor', 'gedit'],
  discover: ['org.kde.discover', 'plasma-discover', 'pamac-manager', 'octopi', 'system-software-install'],
  'plasma-systemmonitor': ['org.kde.plasma-systemmonitor', 'utilities-system-monitor', 'ksysguard', 'btop', 'htop', 'mission-center'],
  thunderbird: ['org.mozilla.Thunderbird', 'internet-mail', 'kmail', 'geary', 'betterbird'],
  'accessories-calculator': ['org.kde.kcalc', 'kcalc', 'qalculate-qt', 'gnome-calculator'],
  ark: ['org.kde.ark', 'utilities-file-archiver', 'file-roller', 'peazip'],
  spectacle: ['org.kde.spectacle', 'flameshot', 'accessories-screenshot'],
  gwenview: ['org.kde.gwenview', 'org.gnome.Loupe', 'eog', 'nomacs'],
  okular: ['org.kde.okular', 'evince', 'zathura', 'document-viewer'],
  'plasma-firewall': ['org.kde.plasma.firewall', 'gufw', 'firewall-config'],
  kdeconnect: ['org.kde.kdeconnect', 'kdeconnect-indicator'],
  kinfocenter: ['org.kde.kinfocenter', 'hwinfo'],
  'libreoffice-writer': ['libreoffice-startcenter', 'onlyoffice-desktopeditors'],
  'libreoffice-calc': ['org.libreoffice.LibreOffice.calc'],
  'libreoffice-impress': ['org.libreoffice.LibreOffice.impress'],
  lutris: ['net.lutris.Lutris', 'wine', 'protontricks'],
  partitionmanager: ['org.kde.partitionmanager', 'gparted', 'gnome-disks'],
  timeshift: ['btrfs-assistant', 'snapper-gui', 'deja-dup'],
  kwalletmanager: ['org.kde.kwalletmanager', 'seahorse'],
};

const PLACE_ALIASES: Record<string, string[]> = {
  folder: ['inode-directory', 'folder-open', 'folder-blue', 'folder-cyan', 'folder-grey', 'folder-root', 'folder-templates', 'folder-publicshare'],
  'user-home': ['folder-home', 'go-home'],
  'folder-downloads': ['folder-download'],
  'folder-documents': ['folder-txt', 'folder-text'],
  'folder-pictures': ['folder-images', 'folder-image'],
  'folder-music': ['folder-sound', 'folder-audio'],
  'folder-videos': ['folder-video', 'folder-movies'],
  'folder-games': ['folder-steam'],
  'folder-development': ['folder-code', 'folder-git', 'folder-projects'],
  'user-desktop': ['desktop', 'folder-desktop'],
  'user-trash': ['trash-empty', 'emptytrash'],
  'user-trash-full': ['trash-full', 'user-trash-full-symbolic'],
};

const DEVICE_ALIASES: Record<string, string[]> = {
  'drive-harddisk': ['drive-harddisk-ieee1394', 'drive-harddisk-scsi', 'harddrive'],
  'drive-harddisk-solidstate': ['drive-harddisk-nvme', 'drive-ssd'],
  'drive-harddisk-root': ['drive-harddisk-system'],
  'drive-removable-media': ['drive-removable-media-usb', 'drive-removable-media-usb-pendrive', 'media-removable'],
  'drive-optical': ['media-optical', 'media-optical-dvd', 'media-optical-blu-ray'],
  'network-server': ['network-workgroup', 'folder-network', 'folder-remote'],
  computer: ['computer-laptop', 'user-computer'],
  'video-display': ['video-television', 'monitor'],
  'audio-headphones': ['audio-headset'],
  'audio-speakers': ['audio-card'],
  'network-wired': ['network-wired-symbolic'],
  'network-wireless': ['network-wireless-symbolic'],
  phone: ['smartphone', 'pda'],
  printer: ['printer-network', 'printer-laser'],
};

const MIMETYPE_ALIASES: Record<string, string[]> = {
  'application-pdf': ['x-office-document-pdf'],
  'text-plain': ['text-x-generic', 'text-x-readme', 'text-x-log', 'text-x-changelog'],
  'text-markdown': ['text-x-markdown'],
  'application-msword': ['application-vnd.openxmlformats-officedocument.wordprocessingml.document', 'application-vnd.oasis.opendocument.text', 'x-office-document'],
  'application-vnd.ms-excel': ['application-vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application-vnd.oasis.opendocument.spreadsheet', 'x-office-spreadsheet', 'text-csv'],
  'application-vnd.ms-powerpoint': ['application-vnd.openxmlformats-officedocument.presentationml.presentation', 'application-vnd.oasis.opendocument.presentation', 'x-office-presentation'],
  'image-x-generic': ['image-png', 'image-jpeg', 'image-webp', 'image-svg+xml', 'image-gif'],
  'video-x-generic': ['video-mp4', 'video-x-matroska', 'video-webm', 'video-quicktime'],
  'audio-x-generic': ['audio-mpeg', 'audio-flac', 'audio-x-wav', 'audio-ogg'],
  'application-x-archive': ['application-zip', 'application-x-tar', 'application-x-compressed-tar', 'application-gzip', 'application-x-7z-compressed', 'application-x-rar', 'application-zstd'],
  'application-x-cd-image': ['application-x-raw-disk-image'],
  'application-x-ms-dos-executable': ['application-x-msi', 'application-vnd.microsoft.portable-executable'],
  'application-x-executable': ['application-x-sharedlib', 'application-vnd.appimage'],
  'text-x-script': ['application-x-shellscript'],
  'text-x-python': ['text-x-python3'],
  'application-javascript': ['text-javascript', 'application-typescript', 'text-x-typescript'],
  'text-html': ['text-css', 'application-xml', 'text-xml'],
  'application-json': ['application-x-yaml', 'text-x-toml', 'text-x-cmake'],
  'application-vnd.sqlite3': ['application-sql', 'text-x-sql'],
  'application-x-pem-key': ['application-pgp-keys', 'application-x-x509-ca-cert'],
  'font-x-generic': ['font-ttf', 'font-otf', 'font-woff'],
};

const STATUS_ALIASES: Record<string, string[]> = {
  'audio-volume-high': ['audio-volume-high-symbolic', 'audio-volume-medium', 'audio-volume-medium-symbolic', 'audio-volume-low', 'audio-volume-low-symbolic'],
  'audio-volume-muted': ['audio-volume-muted-symbolic', 'audio-volume-muted-blocking'],
  'microphone-sensitivity-high': ['microphone-sensitivity-high-symbolic', 'microphone-sensitivity-medium', 'microphone-sensitivity-muted', 'audio-input-microphone-symbolic'],
  'network-wireless-connected-100': ['network-wireless-connected-75', 'network-wireless-connected-50', 'network-wireless-connected-25', 'network-wireless-signal-excellent', 'network-wireless-signal-good', 'network-wireless-signal-ok', 'network-wireless-acquiring'],
  'network-wired-activated': ['network-wired-available', 'network-wired-acquiring', 'network-wired-disconnected'],
  'network-vpn': ['network-vpn-symbolic', 'network-vpn-acquiring'],
  'battery-full': ['battery-100', 'battery-090', 'battery-080', 'battery-060', 'battery-040', 'battery-020', 'battery-good', 'battery-low'],
  'battery-charging': ['battery-100-charging', 'battery-080-charging', 'battery-060-charging', 'battery-040-charging', 'battery-full-charging'],
  'brightness-high': ['brightness-low', 'display-brightness-symbolic', 'redshift-status-on', 'redshift-status-off'],
  'preferences-system-bluetooth': ['network-bluetooth', 'network-bluetooth-activated', 'network-bluetooth-inactive', 'bluetooth-active', 'bluetooth-disabled'],
  notifications: ['notification-active', 'notification-inactive', 'notification-unread'],
  'notifications-disabled': ['notification-disabled'],
  klipper: ['klipper-symbolic', 'edit-paste'],
  'device-notifier': ['device-notifier-symbolic'],
  'update-high': ['update-none', 'update-low', 'update-medium', 'discover-update'],
  'media-playback-playing': ['media-playback-paused', 'media-playback-stopped'],
  plasmavault: ['plasmavault_error'],
  'system-shutdown': ['system-shutdown-symbolic', 'system-reboot', 'system-log-out'],
};

const SETTINGS_ALIASES: Record<string, string[]> = {
  'preferences-desktop-theme-global': ['preferences-desktop-theme', 'preferences-desktop-plasma', 'kcm-lookandfeel'],
  'preferences-desktop-color': ['kcm-colors', 'preferences-desktop-theme-windowdecorations'],
  'preferences-desktop-icons': ['kcm-icons'],
  'preferences-desktop-font': ['kcm-fonts'],
  'preferences-desktop-wallpaper': ['kcm-wallpaper'],
  'preferences-desktop-display': ['kscreen', 'kcm-kscreen'],
  'preferences-desktop-sound': ['audio-volume-high', 'kcm-pulseaudio'],
  'preferences-system-network': ['kcm-networkmanagement'],
  'preferences-system-bluetooth': ['kcm-bluetooth'],
  'preferences-system-power-management': ['kcm-powerdevil'],
  'preferences-system-users': ['kcm-users'],
  'preferences-security-firewall': ['kcm-firewall'],
  'preferences-desktop-keyboard': ['kcm-keyboard'],
  'preferences-desktop-mouse': ['kcm-mouse'],
  'preferences-desktop-touchpad': ['kcm-touchpad'],
  'preferences-desktop-gaming': ['kcm-gamecontroller'],
  'preferences-desktop-notification': ['kcm-notifications'],
  'preferences-system-windows': ['kcm-kwinoptions', 'kcm-kwindecoration'],
  'preferences-system-time': ['kcm-clock'],
  'system-software-update': ['kcm-updates'],
};

function writeCategoryAt(
  dir: string,
  icons: Record<string, string>,
  aliases: Record<string, string[]>
): { canonical: number; total: number } {
  fs.mkdirSync(dir, { recursive: true });
  let canonical = 0;
  let total = 0;
  for (const [name, svg] of Object.entries(icons)) {
    const file = path.join(dir, `${name}.svg`);
    fs.writeFileSync(file, svg, 'utf8');
    canonical++;
    total++;
    for (const alias of aliases[name] || []) {
      const target = path.join(dir, `${alias}.svg`);
      if (!fs.existsSync(target) && !icons[alias]) {
        try {
          fs.symlinkSync(`${name}.svg`, target);
          total++;
        } catch {
          // ignore duplicate alias
        }
      }
    }
  }
  return { canonical, total };
}

function buildIndexTheme(): string {
  return `[Icon Theme]
Name=Goshawk Hyperion
Comment=Futuristic 22nd-century aerospace quantum-HUD icon pack with chamfered carbon-titanium alloy & solar amber/cryo-ion luminous telemetry glyphs
Inherits=breeze-dark,Papirus-Dark,hicolor
Example=folder
FollowsColorScheme=false

Directories=scalable/apps,scalable/places,scalable/devices,scalable/mimetypes,scalable/categories,preferences/32,status/22,actions/22

[scalable/apps]
Context=Applications
Size=128
MinSize=16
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

[preferences/32]
Context=Applications
Size=32
MinSize=16
MaxSize=512
Type=Scalable

[status/22]
Context=Status
Size=22
MinSize=16
MaxSize=512
Type=Scalable

[actions/22]
Context=Actions
Size=22
MinSize=16
MaxSize=512
Type=Scalable
`;
}

function buildIconsInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_MODE=0
for arg in "\$@"; do
  [[ "\${arg}" == "--system" ]] && SYSTEM_MODE=1
done

if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  DEST="/usr/share/icons/${THEME_NAME}"
  \${SUDO} rm -rf "\${DEST}"
  \${SUDO} mkdir -p /usr/share/icons /usr/local/bin
  \${SUDO} cp -a "\${SCRIPT_DIR}/${THEME_NAME}" "\${DEST}"
  # Clear any stale user-local icon pack that would shadow /usr/share/icons/${THEME_NAME}
  if [[ -n "\${SUDO_USER:-}" ]]; then
    U_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || true)"
    [[ -n "\${U_HOME}" ]] && rm -rf "\${U_HOME}/.local/share/icons/${THEME_NAME}" 2>/dev/null || true
  else
    rm -rf "\${HOME}/.local/share/icons/${THEME_NAME}" 2>/dev/null || true
  fi
  if [[ -f "\${SCRIPT_DIR}/hyperion-icon-sync.py" ]]; then
    \${SUDO} install -m 0755 "\${SCRIPT_DIR}/hyperion-icon-sync.py" /usr/local/bin/goshawk-hyperion-sync
    if command -v python3 >/dev/null 2>&1; then
      \${SUDO} /usr/local/bin/goshawk-hyperion-sync --force --theme-dir "\${DEST}" || true
    fi
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "\${DEST}" >/dev/null 2>&1 || true
else
  DEST="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/${THEME_NAME}"
  rm -rf "\${DEST}"
  mkdir -p "\$(dirname "\${DEST}")" "\${HOME}/.local/bin"
  cp -a "\${SCRIPT_DIR}/${THEME_NAME}" "\${DEST}"
  if [[ -f "\${SCRIPT_DIR}/hyperion-icon-sync.py" ]]; then
    install -m 0755 "\${SCRIPT_DIR}/hyperion-icon-sync.py" "\${HOME}/.local/bin/goshawk-hyperion-sync"
    if command -v python3 >/dev/null 2>&1; then
      "\${HOME}/.local/bin/goshawk-hyperion-sync" --force --theme-dir "\${DEST}" || true
    fi
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${DEST}" >/dev/null 2>&1 || true
fi

for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
  if [[ -x "\${pci}" ]]; then
    "\${pci}" "${THEME_NAME}" >/dev/null 2>&1 && break || true
  fi
done
KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
[[ -n "\${KWRITE}" ]] && "\${KWRITE}" --file kdeglobals --group Icons --key Theme "${THEME_NAME}" || true
rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! Goshawk Hyperion Icon Pack & goshawk-hyperion-sync tool are installed and active."
`;
}

export function generateAndPackHyperionIcons(rootDir = process.cwd()): {
  themeDir: string;
  tarPath: string;
  canonicalCount: number;
  totalCount: number;
} {
  const themeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-hyperion-icons-src-'));
  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildIndexTheme(), 'utf8');

  const appIcons = buildAppIcons();
  const placeIcons = buildPlaceIcons();
  const deviceIcons = buildDeviceIcons();
  const mimeIcons = buildMimeIcons();
  const statusIcons = buildStatusIcons();
  const settingsIcons = buildSettingsIcons(appIcons, deviceIcons);

  const appStats = writeCategoryAt(path.join(themeDir, 'scalable', 'apps'), appIcons, APP_ALIASES);
  const placeStats = writeCategoryAt(path.join(themeDir, 'scalable', 'places'), placeIcons, PLACE_ALIASES);
  const deviceStats = writeCategoryAt(path.join(themeDir, 'scalable', 'devices'), deviceIcons, DEVICE_ALIASES);
  const mimeStats = writeCategoryAt(path.join(themeDir, 'scalable', 'mimetypes'), mimeIcons, MIMETYPE_ALIASES);
  const settingsStats = writeCategoryAt(path.join(themeDir, 'preferences', '32'), settingsIcons, SETTINGS_ALIASES);
  writeCategoryAt(path.join(themeDir, 'scalable', 'categories'), settingsIcons, SETTINGS_ALIASES);
  const statusStats = writeCategoryAt(path.join(themeDir, 'status', '22'), statusIcons, STATUS_ALIASES);

  const actionKeys = [
    'arrow-up',
    'arrow-down',
    'configure',
    'system-shutdown',
    'klipper',
    'device-notifier',
    'media-playback-playing',
    'plasmavault',
    'notifications',
    'notifications-disabled',
    'preferences-system-bluetooth',
    'brightness-high',
  ];
  const actionIcons: Record<string, string> = {};
  const actionAliases: Record<string, string[]> = {};
  for (const k of actionKeys) {
    if (statusIcons[k]) {
      actionIcons[k] = statusIcons[k];
      actionAliases[k] = STATUS_ALIASES[k] || [];
    }
  }
  actionIcons['application-menu'] = appIcons['application-menu'];
  actionAliases['application-menu'] = APP_ALIASES['application-menu'];
  writeCategoryAt(path.join(themeDir, 'actions', '22'), actionIcons, actionAliases);

  fs.writeFileSync(path.join(themeDir, 'start-button.svg'), appIcons['goshawk-logo'], 'utf8');
  fs.writeFileSync(path.join(themeDir, 'start-button-emblem.svg'), appIcons['goshawk-logo'], 'utf8');
  fs.writeFileSync(path.join(themeDir, 'launchpad-grid.svg'), appIcons['goshawk-app-grid'], 'utf8');

  // Write canonical SVGs for live website preview
  const previewDir = path.resolve(rootDir, 'public', 'goshawk-hyperion-preview');
  fs.rmSync(previewDir, { recursive: true, force: true });
  for (const [sub, map] of [
    ['apps', appIcons],
    ['places', placeIcons],
    ['devices', deviceIcons],
    ['mimetypes', mimeIcons],
    ['preferences', settingsIcons],
    ['status', statusIcons],
  ] as const) {
    const outSub = path.join(previewDir, sub);
    fs.mkdirSync(outSub, { recursive: true });
    for (const [name, svg] of Object.entries(map)) {
      fs.writeFileSync(path.join(outSub, `${name}.svg`), svg, 'utf8');
    }
  }

  const canonicalCount =
    appStats.canonical +
    placeStats.canonical +
    deviceStats.canonical +
    mimeStats.canonical +
    settingsStats.canonical +
    statusStats.canonical;
  const totalCount =
    appStats.total +
    placeStats.total +
    deviceStats.total +
    mimeStats.total +
    settingsStats.total +
    statusStats.total;

  // Pack standalone icons archive into public/goshawk-hyperion-icons.tar.gz
  const outTar = path.resolve(rootDir, 'public', 'goshawk-hyperion-icons.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-hyperion-icons-pack-'));
  const pkgRoot = path.join(tmpRoot, 'goshawk-hyperion-icons');
  try {
    fs.mkdirSync(pkgRoot, { recursive: true });
    execFileSync('cp', ['-a', themeDir, path.join(pkgRoot, THEME_NAME)], { stdio: 'pipe' });
    const syncSrc = path.resolve(rootDir, 'scripts', 'hyperion-icon-sync.py');
    if (fs.existsSync(syncSrc)) {
      fs.copyFileSync(syncSrc, path.join(pkgRoot, 'hyperion-icon-sync.py'));
      fs.chmodSync(path.join(pkgRoot, 'hyperion-icon-sync.py'), 0o755);
    }
    const instPath = path.join(pkgRoot, 'install-goshawk-hyperion-icons.sh');
    fs.writeFileSync(instPath, buildIconsInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);
    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'goshawk-hyperion-icons'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(
      `[HyperionIcons] Generated ${canonicalCount} handcrafted icons (${totalCount} total with aliases) -> ${outTar} (${kb} KB)`
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  return { themeDir, tarPath: outTar, canonicalCount, totalCount };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  generateAndPackHyperionIcons();
  process.exit(0);
}
