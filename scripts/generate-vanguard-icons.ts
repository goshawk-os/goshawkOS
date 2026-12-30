import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

export const VANGUARD_ICON_THEME_NAME = 'Nato-Vanguard';

/**
 * NATO Vanguard — Allied Tactical Icon Pack for KDE Plasma 6
 *
 * Design Philosophy:
 *  - Every icon has IMMEDIATELY RECOGNIZABLE, REAL APP-RELEVANT IMAGERY in bold,
 *    high-contrast color so users can spot any application at a glance (22px–128px).
 *  - Unified NATO Vanguard camo armor chassis: chamfered woodland olive-drab plate,
 *    tactical sage, coyote tan & brushed brass metallic bevel, warm deep-moss inner
 *    well for crisp figure-ground contrast, and micro NATO 4-point compass pip.
 *  - Pure QtSvg-safe vector geometry (no CSS filters or unsupported SVG filters).
 */

function sharedDefs(id: string): string {
  return `<defs>
  <linearGradient id="${id}-chassis" x1="8%" y1="6%" x2="92%" y2="94%">
    <stop offset="0%" stop-color="#445538"/>
    <stop offset="50%" stop-color="#2D3A25"/>
    <stop offset="100%" stop-color="#1E2718"/>
  </linearGradient>
  <linearGradient id="${id}-well" x1="15%" y1="10%" x2="85%" y2="92%">
    <stop offset="0%" stop-color="#25311F"/>
    <stop offset="100%" stop-color="#182014"/>
  </linearGradient>
  <linearGradient id="${id}-nato" x1="10%" y1="8%" x2="90%" y2="92%">
    <stop offset="0%" stop-color="#586E43"/>
    <stop offset="52%" stop-color="#3B4D2D"/>
    <stop offset="100%" stop-color="#25321C"/>
  </linearGradient>
  <linearGradient id="${id}-brass" x1="8%" y1="6%" x2="92%" y2="94%">
    <stop offset="0%" stop-color="#FCE7A2"/>
    <stop offset="48%" stop-color="#D4AE54"/>
    <stop offset="100%" stop-color="#8A681D"/>
  </linearGradient>
  <linearGradient id="${id}-steel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#E8E4D4"/>
    <stop offset="55%" stop-color="#A6A891"/>
    <stop offset="100%" stop-color="#5B614C"/>
  </linearGradient>
  <linearGradient id="${id}-crimson" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#F55B6C"/>
    <stop offset="55%" stop-color="#D12D42"/>
    <stop offset="100%" stop-color="#821524"/>
  </linearGradient>
  <linearGradient id="${id}-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#7EE08A"/>
    <stop offset="55%" stop-color="#39A652"/>
    <stop offset="100%" stop-color="#1D5C2C"/>
  </linearGradient>
  <linearGradient id="${id}-orange" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#FFB84D"/>
    <stop offset="52%" stop-color="#E67A28"/>
    <stop offset="100%" stop-color="#A64312"/>
  </linearGradient>
  <linearGradient id="${id}-sky" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#6DD5FF"/>
    <stop offset="55%" stop-color="#2B94D9"/>
    <stop offset="100%" stop-color="#15578A"/>
  </linearGradient>
  <linearGradient id="${id}-purple" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#A892FF"/>
    <stop offset="55%" stop-color="#6B56D6"/>
    <stop offset="100%" stop-color="#3C2B8C"/>
  </linearGradient>
  <linearGradient id="${id}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#E8CA74" stop-opacity="0.94"/>
    <stop offset="50%" stop-color="#7D8E5D" stop-opacity="0.9"/>
    <stop offset="100%" stop-color="#9C8044" stop-opacity="0.92"/>
  </linearGradient>
  <linearGradient id="${id}-sheen" x1="0%" y1="0%" x2="55%" y2="100%">
    <stop offset="0%" stop-color="#FFF9E0" stop-opacity="0.14"/>
    <stop offset="45%" stop-color="#DCE4C0" stop-opacity="0.04"/>
    <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
  </linearGradient>
</defs>`;
}

function wrapSvg(id: string, body: string, size = 128): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
${sharedDefs(id)}
  ${body}
</svg>
`;
}

/** Tiny 4-pointed NATO star watermark for bottom chassis trim */
function natoStarPip(cx: number, cy: number, r = 5.5, color = '#D4AE54'): string {
  const ir = r * 0.32;
  return `<polygon points="${cx},${cy - r} ${cx + ir},${cy - ir} ${cx + r},${cy} ${cx + ir},${cy + ir} ${cx},${cy + r} ${cx - ir},${cy + ir} ${cx - r},${cy} ${cx - ir},${cy - ir}" fill="${color}" fill-opacity="0.88"/>`;
}

type AccentTone = 'nato' | 'brass' | 'crimson' | 'emerald' | 'orange' | 'sky' | 'purple';

const ACCENT_STRIPE_COLORS: Record<AccentTone, string> = {
  nato: '#8EA369',
  brass: '#D4AE54',
  crimson: '#D95454',
  emerald: '#5AC46E',
  orange: '#EB8838',
  sky: '#7AB08C',
  purple: '#9E88D4',
};

/**
 * Signature NATO Vanguard Camo Armor Chassis:
 * Chamfered woodland olive-drab plate + subtle camo patches + deep moss inner well for crisp app iconography.
 */
function natoChassis(
  id: string,
  artwork: string,
  opts: {
    shape?: 'plate' | 'shield' | 'roundel';
    accent?: AccentTone;
    wellBg?: string;
    pip?: boolean;
  } = {}
): string {
  const shape = opts.shape ?? 'plate';
  const accent = opts.accent ?? 'nato';
  const stripeHex = ACCENT_STRIPE_COLORS[accent];
  const wellFill = opts.wellBg ?? `url(#${id}-well)`;
  const showPip = opts.pip ?? true;

  if (shape === 'shield') {
    const outer = 'M 64 9 L 111 23 L 107 72 C 104 93 87 109 64 119 C 41 109 24 93 21 72 L 17 23 Z';
    const inner = 'M 64 16 L 103 28 L 99 71 C 96 88 83 102 64 111 C 45 102 32 88 29 71 L 25 28 Z';
    return wrapSvg(
      id,
      `
  <ellipse cx="64" cy="122" rx="35" ry="4" fill="#000000" fill-opacity="0.4"/>
  <path d="${outer}" fill="url(#${id}-chassis)" stroke="url(#${id}-rim)" stroke-width="2.4"/>
  <path d="${inner}" fill="${wellFill}" stroke="${stripeHex}" stroke-width="1.5" stroke-opacity="0.78"/>
  <path d="${outer}" fill="url(#${id}-sheen)"/>
  ${artwork}
  ${showPip ? natoStarPip(64, 106, 4.6, '#D4AE54') : ''}
`
    );
  }

  if (shape === 'roundel') {
    return wrapSvg(
      id,
      `
  <ellipse cx="64" cy="121" rx="40" ry="4.5" fill="#000000" fill-opacity="0.4"/>
  <circle cx="64" cy="63" r="53" fill="url(#${id}-chassis)" stroke="url(#${id}-rim)" stroke-width="2.5"/>
  <circle cx="64" cy="63" r="45.5" fill="${wellFill}" stroke="${stripeHex}" stroke-width="1.6" stroke-opacity="0.78"/>
  <path d="M 16 52 A 50 50 0 0 1 112 52 L 112 36 A 52 52 0 0 0 16 36 Z" fill="url(#${id}-sheen)"/>
  ${artwork}
`
    );
  }

  // Standard NATO Tactical Woodland Camo Chamfered Plate with clean recessed icon well
  const outer = 'M 22 10 L 106 10 L 118 22 L 118 106 L 106 118 L 22 118 L 10 106 L 10 22 Z';
  const well = 'M 26 19 L 102 19 L 109 26 L 109 100 L 102 107 L 26 107 L 19 100 L 19 26 Z';
  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="122" rx="43" ry="4.2" fill="#000000" fill-opacity="0.4"/>
  <path d="${outer}" fill="url(#${id}-chassis)" stroke="url(#${id}-rim)" stroke-width="2.2"/>
  <!-- Subtle coyote-tan & moss camo edge facets on outer bezel -->
  <polygon points="10,44 20,38 20,66 10,74" fill="#6B5836" fill-opacity="0.42"/>
  <polygon points="108,58 118,50 118,86 108,82" fill="#52663B" fill-opacity="0.45"/>
  <rect x="44" y="12.2" width="40" height="3.2" rx="1.2" fill="${stripeHex}"/>
  <path d="${well}" fill="${wellFill}" stroke="#60734C" stroke-opacity="0.72" stroke-width="1.2"/>
  <path d="M 22 11 L 106 11 L 117 22 L 117 48 L 11 64 L 11 22 Z" fill="url(#${id}-sheen)"/>
  <circle cx="19" cy="19" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="109" cy="19" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="19" cy="109" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  <circle cx="109" cy="109" r="2" fill="#6B5836" stroke="#F0D584" stroke-width="0.7"/>
  ${artwork}
  ${showPip ? natoStarPip(64, 112.5, 4.2, '#D4AE54') : ''}
`
  );
}

/** NATO Vanguard Camo Folder chassis (woodland olive drab & coyote-tan folder with brass tab) */
function makeNatoFolderSvg(id: string, emblem = '', accentHex = '#8EA369'): string {
  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="116" rx="46" ry="4.5" fill="#000000" fill-opacity="0.4"/>
  <!-- Folder back tab (Coyote / Khaki Olive) -->
  <path d="M 14 32 L 22 22 L 54 22 L 63 32 L 106 32 L 114 40 L 114 96 L 106 106 L 22 106 L 14 96 Z"
        fill="#4E5C3A" stroke="url(#${id}-rim)" stroke-width="2"/>
  <path d="M 23 25 L 52 25 L 60 33" fill="none" stroke="#E8CA74" stroke-width="2.2" stroke-linecap="round"/>
  <!-- Document edge peek -->
  <rect x="24" y="34" width="80" height="8" rx="1.5" fill="#EBE5CE" fill-opacity="0.9"/>
  <!-- Front woodland camo folder leaf -->
  <path d="M 12 45 L 20 38 L 108 38 L 116 45 L 114 102 L 105 111 L 23 111 L 14 102 Z"
        fill="url(#${id}-chassis)" stroke="url(#${id}-rim)" stroke-width="2.2"/>
  <rect x="18" y="40.5" width="92" height="3.2" rx="1.2" fill="${accentHex}"/>
  <path d="M 20 49 L 108 49 L 106 99 L 100 104 L 28 104 L 22 99 Z" fill="#222D1C" stroke="#5A6C48" stroke-width="1"/>
  <!-- Subtle woodland camo tones on folder leaf -->
  <path d="M 22 66 Q 42 54 58 68 T 94 62 L 106 74 L 104 99 L 82 103 Q 68 84 44 96 L 24 98 Z" fill="#3B4B2E" fill-opacity="0.34"/>
  <path d="M 56 51 Q 78 58 92 50 L 106 52 L 106 68 Q 84 74 68 62 Z" fill="#6B5836" fill-opacity="0.28"/>
  <path d="M 13 46 L 115 46 L 114 68 L 13 78 Z" fill="url(#${id}-sheen)"/>
  ${emblem}
  ${natoStarPip(101, 98, 4.2, '#D4AE54')}
`
  );
}

/** NATO Vanguard Dossier / File Mimetype Icon */
function makeDossierMimeSvg(id: string, glyph: string, badge: string, badgeColor: string): string {
  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="120" rx="35" ry="4" fill="#000000" fill-opacity="0.4"/>
  <path d="M 24 12 L 80 12 L 104 36 L 104 108 L 96 116 L 32 116 L 24 108 Z"
        fill="url(#${id}-chassis)" stroke="url(#${id}-rim)" stroke-width="2.2"/>
  <path d="M 80 12 L 80 36 L 104 36 Z" fill="#5D5134" stroke="url(#${id}-brass)" stroke-width="1.6"/>
  <rect x="25" y="13.5" width="53" height="3.2" fill="${badgeColor}"/>
  <rect x="31" y="41" width="66" height="45" rx="3" fill="#202A1B" stroke="#5A6C48" stroke-width="1"/>
  ${glyph}
  <rect x="31" y="90" width="66" height="19" rx="3" fill="${badgeColor}"/>
  <text x="64" y="103.5" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="12.5" font-weight="800" letter-spacing="1.1" fill="#FFFFFF">${badge}</text>
`
  );
}

/** Crisp 22px (64x64 viewBox) System Tray Status Icon */
function makeStatusSvg(id: string, glyph: string): string {
  return wrapSvg(id, glyph, 64);
}

/**
 * Build ALL Canonical NATO Vanguard Application Icons —
 * Every single icon displays unmistakable, real app-relevant artwork!
 */
function buildAppIcons(): Record<string, string> {
  const apps: Record<string, string> = {};

  // 1. NATO Vanguard Flagship Emblem (Tactical Woodland Olive & Brass NATO Compass Rose)
  apps['nato-vanguard-logo'] = natoChassis(
    'nvlogo',
    `
    <circle cx="64" cy="63" r="42" fill="url(#nvlogo-nato)" stroke="url(#nvlogo-brass)" stroke-width="2.4"/>
    <circle cx="64" cy="63" r="22" fill="none" stroke="#EFEAD6" stroke-width="2.6"/>
    <!-- 4 cardinal coordinate rays -->
    <line x1="64" y1="25" x2="64" y2="34" stroke="#EFEAD6" stroke-width="2.8" stroke-linecap="square"/>
    <line x1="64" y1="92" x2="64" y2="101" stroke="#EFEAD6" stroke-width="2.8" stroke-linecap="square"/>
    <line x1="26" y1="63" x2="35" y2="63" stroke="#EFEAD6" stroke-width="2.8" stroke-linecap="square"/>
    <line x1="93" y1="63" x2="102" y2="63" stroke="#EFEAD6" stroke-width="2.8" stroke-linecap="square"/>
    <!-- 4-pointed faceted NATO star -->
    <polygon points="64,33 70.5,56.5 64,63" fill="#F5EED8"/>
    <polygon points="64,33 57.5,56.5 64,63" fill="#D4AE54"/>
    <polygon points="64,93 57.5,69.5 64,63" fill="#F5EED8"/>
    <polygon points="64,93 70.5,69.5 64,63" fill="#D4AE54"/>
    <polygon points="94,63 70.5,69.5 64,63" fill="#F5EED8"/>
    <polygon points="94,63 70.5,56.5 64,63" fill="#D4AE54"/>
    <polygon points="34,63 57.5,56.5 64,63" fill="#F5EED8"/>
    <polygon points="34,63 57.5,69.5 64,63" fill="#D4AE54"/>
    <polygon points="64,33 70.5,56.5 94,63 70.5,69.5 64,93 57.5,69.5 34,63 57.5,56.5" fill="none" stroke="#EFEAD6" stroke-width="1.2"/>
    `,
    { shape: 'roundel', accent: 'brass', pip: false }
  );

  // Backwards-compatible canonical preview name
  apps['british-vanguard-logo'] = apps['nato-vanguard-logo'];

  // 2. NATO Vanguard Icon Sync
  apps['nato-vanguard-sync'] = natoChassis(
    'nvsync',
    `
    <circle cx="64" cy="63" r="32" fill="url(#nvsync-nato)" fill-opacity="0.55" stroke="#8EA369" stroke-width="1.8"/>
    <!-- Twin refresh arrows -->
    <path d="M 38 56 A 27 27 0 0 1 88 49" fill="none" stroke="url(#nvsync-brass)" stroke-width="5.2" stroke-linecap="round"/>
    <polygon points="92,40 93,56 79,51" fill="#F2D98D"/>
    <path d="M 90 70 A 27 27 0 0 1 40 77" fill="none" stroke="#A8C977" stroke-width="5.2" stroke-linecap="round"/>
    <polygon points="36,86 35,70 49,75" fill="#C2DD96"/>
    <!-- Center NATO 4-point star -->
    <polygon points="64,47 68,59 80,63 68,67 64,79 60,67 48,63 60,59" fill="#F5EED8"/>
    `,
    { accent: 'brass' }
  );

  // 3. Application Launcher Menu (Crisp 3x3 App Grid)
  apps['application-menu'] = natoChassis(
    'appmenu',
    `
    <rect x="33" y="32" width="16" height="16" rx="3" fill="url(#appmenu-sky)"/>
    <rect x="56" y="32" width="16" height="16" rx="3" fill="url(#appmenu-brass)"/>
    <rect x="79" y="32" width="16" height="16" rx="3" fill="url(#appmenu-sky)"/>
    <rect x="33" y="55" width="16" height="16" rx="3" fill="url(#appmenu-brass)"/>
    <rect x="56" y="55" width="16" height="16" rx="3" fill="#FFFFFF"/>
    <rect x="79" y="55" width="16" height="16" rx="3" fill="url(#appmenu-brass)"/>
    <rect x="33" y="78" width="16" height="16" rx="3" fill="url(#appmenu-sky)"/>
    <rect x="56" y="78" width="16" height="16" rx="3" fill="url(#appmenu-brass)"/>
    <rect x="79" y="78" width="16" height="16" rx="3" fill="url(#appmenu-sky)"/>
    `,
    { accent: 'nato' }
  );

  // 4. Dolphin / File Manager — Unmistakable Blue Tactical Folder with Crisp White Papers
  apps['dolphin'] = natoChassis(
    'dolp',
    `
    <!-- Back folder tab -->
    <path d="M 27 42 L 34 32 L 58 32 L 65 42 L 97 42 L 101 48 L 101 90 L 27 90 Z" fill="#1E5EA8" stroke="#7CC0FF" stroke-width="1.6"/>
    <!-- Crisp white document sheets sticking out -->
    <rect x="35" y="38" width="58" height="22" rx="2" fill="#F0F6FC"/>
    <line x1="43" y1="45" x2="78" y2="45" stroke="#8CA8C8" stroke-width="2.4"/>
    <!-- Front bright NATO-blue folder flap -->
    <path d="M 25 51 L 103 51 L 99 93 C 99 95 97 96 95 96 L 33 96 C 31 96 29 95 29 93 Z" fill="url(#dolp-sky)" stroke="#B8E4FF" stroke-width="1.8"/>
    <rect x="48" y="66" width="32" height="12" rx="3" fill="#0B2E59" fill-opacity="0.65" stroke="#D6EEFF" stroke-width="1.5"/>
    <line x1="56" y1="72" x2="72" y2="72" stroke="#FCE7A2" stroke-width="2.6" stroke-linecap="round"/>
    `,
    { accent: 'sky' }
  );

  // 5. Konsole / Terminal — Unmistakable Terminal Window with Bright Green >_ Prompt
  apps['konsole'] = natoChassis(
    'kons',
    `
    <rect x="26" y="31" width="76" height="64" rx="5" fill="#091119" stroke="url(#kons-steel)" stroke-width="2.4"/>
    <!-- Window titlebar -->
    <path d="M 26 36 C 26 33 28 31 31 31 L 97 31 C 100 31 102 33 102 36 L 102 44 L 26 44 Z" fill="#203247"/>
    <circle cx="35" cy="37.5" r="2.6" fill="#F55B6C"/>
    <circle cx="44" cy="37.5" r="2.6" fill="#F6C84C"/>
    <circle cx="53" cy="37.5" r="2.6" fill="#4CE083"/>
    <!-- Bold >_ prompt -->
    <path d="M 38 57 L 54 68 L 38 79" fill="none" stroke="#5CE08C" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="60" y1="79" x2="86" y2="79" stroke="#FCE7A2" stroke-width="5.2" stroke-linecap="round"/>
    `,
    { accent: 'emerald' }
  );

  // 6. System Settings — Unmistakable Mechanical Gear & Control Sliders
  apps['systemsettings'] = natoChassis(
    'sysset',
    `
    <!-- Detailed 8-tooth metallic gear -->
    <g transform="translate(64 63)">
      <path d="M -8 -35 L 8 -35 L 11 -25 A 26 26 0 0 1 19 -21 L 28 -26 L 35 -14 L 27 -7 A 26 26 0 0 1 27 7 L 35 14 L 28 26 L 19 21 A 26 26 0 0 1 11 25 L 8 35 L -8 35 L -11 25 A 26 26 0 0 1 -19 21 L -28 26 L -35 14 L -27 7 A 26 26 0 0 1 -27 -7 L -35 -14 L -28 -26 L -19 -21 A 26 26 0 0 1 -11 -25 Z"
            fill="url(#sysset-steel)" stroke="#0B111A" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="0" cy="0" r="16" fill="#101B29" stroke="url(#sysset-brass)" stroke-width="3.2"/>
      <circle cx="0" cy="0" r="7" fill="url(#sysset-sky)"/>
    </g>
    `,
    { accent: 'brass' }
  );

  // 7. Firefox — Unmistakable Fiery Orange Fox Wrapping Around a Deep Blue Earth Globe
  apps['firefox'] = natoChassis(
    'ffox',
    `
    <!-- Blue-violet Earth globe -->
    <circle cx="64" cy="65" r="24" fill="url(#ffox-nato)" stroke="#5CA8FF" stroke-width="1.6"/>
    <path d="M 48 56 C 55 52 63 54 66 60 C 69 66 60 72 54 71 C 48 70 44 62 48 56 Z" fill="#3B8CE8" fill-opacity="0.55"/>
    <path d="M 70 67 C 76 64 83 68 82 75 C 80 81 71 83 67 78 C 64 74 66 69 70 67 Z" fill="#3B8CE8" fill-opacity="0.5"/>
    <!-- Fiery orange-gold fox sweeping around the globe -->
    <path d="M 75 30 C 93 36 102 53 98 72 C 94 90 77 101 58 99 C 38 97 26 81 27 61 C 28 48 36 37 47 32 C 42 42 42 52 46 60 C 41 64 41 75 49 82 C 58 90 73 89 81 80 C 89 70 88 53 77 46 C 72 43 65 44 62 47 C 66 39 71 34 75 30 Z"
          fill="url(#ffox-orange)" stroke="#FFE082" stroke-width="1.3"/>
    <!-- Fox head & ear + flame tail highlight -->
    <path d="M 47 32 L 54 44 L 66 43 L 58 51 L 47 50 L 42 41 Z" fill="#FFBE42"/>
    <path d="M 75 30 C 85 37 92 48 92 61 C 88 51 82 43 72 39 Z" fill="#FFD966" fill-opacity="0.85"/>
    `,
    { accent: 'orange' }
  );

  // 8. Google Chrome — Unmistakable 4-Color Wheel with Blue Center Orb
  apps['google-chrome'] = natoChassis(
    'gchr',
    `
    <!-- Outer segmented ring -->
    <path d="M 64 29 A 34 34 0 0 1 94 47 L 64 47 Z" fill="#E6404E"/>
    <path d="M 64 29 A 34 34 0 0 0 34 47 L 49 72 L 64 47 Z" fill="#E6404E"/>
    <path d="M 94 47 A 34 34 0 0 1 64 97 L 79 72 L 64 47 Z" fill="#F5C33B"/>
    <path d="M 34 47 A 34 34 0 0 0 64 97 L 79 72 L 49 72 Z" fill="#2EB864"/>
    <!-- Clean center orb -->
    <circle cx="64" cy="63" r="17" fill="#FFFFFF"/>
    <circle cx="64" cy="63" r="13" fill="url(#gchr-sky)"/>
    <circle cx="64" cy="63" r="34" fill="none" stroke="#E8CA74" stroke-width="1.8"/>
    `,
    { accent: 'sky' }
  );

  // 9. Brave Browser — Unmistakable Geometric Orange-Gold Roaring Lion Shield
  apps['brave-browser'] = natoChassis(
    'brave',
    `
    <!-- Lion mane shield -->
    <path d="M 40 31 L 50 38 L 64 34 L 78 38 L 88 31 L 96 48 L 91 74 L 64 96 L 37 74 L 32 48 Z"
          fill="url(#brave-orange)" stroke="#FFE29A" stroke-width="1.8" stroke-linejoin="round"/>
    <!-- White geometric lion face -->
    <path d="M 46 46 L 64 41 L 82 46 L 78 65 L 64 81 L 50 65 Z" fill="#FFF7E6"/>
    <!-- Eyes & fierce brow -->
    <polygon points="51,54 61,57 54,60" fill="#D94514"/>
    <polygon points="77,54 67,57 74,60" fill="#D94514"/>
    <!-- Nose & muzzle -->
    <polygon points="64,63 70,69 64,74 58,69" fill="#E8651A"/>
    <path d="M 55 77 L 64 84 L 73 77" fill="none" stroke="#C7380E" stroke-width="2.4" stroke-linecap="round"/>
    `,
    { accent: 'orange' }
  );

  // 10. Aegis Browser — Unmistakable Armored Blue/Gold Globe Shield with Hawk Wing
  apps['aegis'] = natoChassis(
    'aegis',
    `
    <path d="M 64 25 L 96 36 L 92 71 C 89 85 78 95 64 102 C 50 95 39 85 36 71 L 32 36 Z"
          fill="url(#aegis-nato)" stroke="url(#aegis-brass)" stroke-width="2.6"/>
    <!-- Globe latitude/longitude -->
    <circle cx="64" cy="61" r="19" fill="none" stroke="#7CC8FF" stroke-width="2"/>
    <ellipse cx="64" cy="61" rx="9" ry="19" fill="none" stroke="#7CC8FF" stroke-width="1.6"/>
    <line x1="45" y1="61" x2="83" y2="61" stroke="#7CC8FF" stroke-width="1.6"/>
    <!-- Bright gold hawk/chevron swoop -->
    <path d="M 44 69 L 64 47 L 84 69 L 74 69 L 64 58 L 54 69 Z" fill="#FCE7A2"/>
    `,
    { shape: 'shield', accent: 'sky' }
  );

  // 11. Steam — Unmistakable Classic Steam Mechanical Crank & Piston Emblem
  apps['steam'] = natoChassis(
    'steam',
    `
    <circle cx="64" cy="63" r="35" fill="url(#steam-nato)" stroke="#7CC0FF" stroke-width="2"/>
    <!-- Upper-right large circular hub -->
    <circle cx="77" cy="50" r="14" fill="none" stroke="#FFFFFF" stroke-width="4.2"/>
    <circle cx="77" cy="50" r="7" fill="#FFFFFF"/>
    <!-- Connecting piston arm -->
    <path d="M 68 58 L 51 73 L 57 81 L 78 64 Z" fill="#FFFFFF"/>
    <!-- Lower-left pivot wheel -->
    <circle cx="51" cy="77" r="10.5" fill="#0A284F" stroke="#FFFFFF" stroke-width="3.6"/>
    <circle cx="51" cy="77" r="4.8" fill="#FFFFFF"/>
    <!-- Left rod extending off rim -->
    <line x1="29" y1="66" x2="48" y2="75" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>
    `,
    { accent: 'nato' }
  );

  // 12. Gaming / Input Gaming — Unmistakable Modern Twin-Stick Game Controller
  apps['input-gaming'] = natoChassis(
    'igame',
    `
    <!-- Gamepad body -->
    <path d="M 39 45 L 89 45 C 99 45 104 56 102 74 C 101 85 93 88 86 80 L 78 72 L 50 72 L 42 80 C 35 88 27 85 26 74 C 24 56 29 45 39 45 Z"
          fill="#1E2E42" stroke="url(#igame-steel)" stroke-width="2.4"/>
    <!-- D-Pad -->
    <path d="M 43 52 L 43 66 M 36 59 L 50 59" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round"/>
    <!-- Colored ABXY Buttons -->
    <circle cx="85" cy="53" r="3.4" fill="#F6C84C"/>
    <circle cx="92" cy="59" r="3.4" fill="#F55B6C"/>
    <circle cx="85" cy="65" r="3.4" fill="#4CE083"/>
    <circle cx="78" cy="59" r="3.4" fill="#55B8FF"/>
    <!-- Center twin thumbsticks -->
    <circle cx="56" cy="67" r="4.5" fill="#0B111A" stroke="#D4A843" stroke-width="2"/>
    <circle cx="72" cy="67" r="4.5" fill="#0B111A" stroke="#D4A843" stroke-width="2"/>
    `,
    { accent: 'crimson' }
  );

  // 13. Lutris — Unmistakable Golden Arcade Joystick & Play Crest
  apps['lutris'] = natoChassis(
    'lutr',
    `
    <!-- Arcade joystick base -->
    <rect x="30" y="70" width="68" height="22" rx="5" fill="#1E2F44" stroke="url(#lutr-brass)" stroke-width="2.4"/>
    <circle cx="44" cy="81" r="4.5" fill="#F55B6C"/>
    <circle cx="57" cy="81" r="4.5" fill="#4CE083"/>
    <!-- Chrome shaft & bright golden-orange ball top -->
    <line x1="76" y1="70" x2="76" y2="47" stroke="url(#lutr-steel)" stroke-width="6" stroke-linecap="round"/>
    <circle cx="76" cy="40" r="13" fill="url(#lutr-orange)" stroke="#FFE8A3" stroke-width="2"/>
    <circle cx="71.5" cy="36" r="3.5" fill="#FFFFFF" fill-opacity="0.65"/>
    `,
    { accent: 'orange' }
  );

  // 14. NVIDIA / GPU Settings — Unmistakable Bright Lime-Green GPU Fan & Spiral Eye
  apps['nvidia-settings'] = natoChassis(
    'nvgpu',
    `
    <!-- Graphics card shroud -->
    <rect x="25" y="38" width="78" height="50" rx="5" fill="#131F18" stroke="#76B900" stroke-width="2.6"/>
    <!-- Dual GPU cooling fans -->
    <circle cx="48" cy="63" r="16" fill="#0A120D" stroke="#76B900" stroke-width="2.2"/>
    <path d="M 48 49 C 54 54 53 60 48 63 M 62 63 C 57 69 51 68 48 63 M 48 77 C 42 72 43 66 48 63 M 34 63 C 39 57 45 58 48 63" stroke="#9BF00B" stroke-width="2.8" fill="none"/>
    <circle cx="48" cy="63" r="4.2" fill="#76B900"/>
    <circle cx="80" cy="63" r="16" fill="#0A120D" stroke="#76B900" stroke-width="2.2"/>
    <path d="M 80 49 C 86 54 85 60 80 63 M 94 63 C 89 69 83 68 80 63 M 80 77 C 74 72 75 66 80 63 M 66 63 C 71 57 77 58 80 63" stroke="#9BF00B" stroke-width="2.8" fill="none"/>
    <circle cx="80" cy="63" r="4.2" fill="#76B900"/>
    <!-- PCIe gold connector -->
    <rect x="34" y="88" width="44" height="5" fill="#D4A843"/>
    `,
    { accent: 'emerald' }
  );

  // 15. VS Code — Unmistakable Cobalt-Blue Infinity Code Ribbon
  apps['code'] = natoChassis(
    'vsc',
    `
    <!-- Back ribbon fold -->
    <polygon points="31,47 41,41 87,82 77,92" fill="#1464B8"/>
    <polygon points="31,79 41,85 87,44 77,34" fill="#1F88E5"/>
    <!-- Right vertical spine -->
    <polygon points="77,32 97,41 97,85 77,94" fill="url(#vsc-sky)" stroke="#BAE6FF" stroke-width="1.4" stroke-linejoin="round"/>
    <!-- Crisp inner chevron cutout -->
    <polygon points="77,49 62,63 77,77" fill="#0B131E"/>
    `,
    { accent: 'sky' }
  );

  // 16. Discord — Unmistakable Blurple Game-Chat Mascot Inside Chat Bubble
  apps['discord'] = natoChassis(
    'disc',
    `
    <!-- Chat bubble backdrop -->
    <path d="M 30 35 L 98 35 C 102 35 104 38 104 42 L 104 79 C 104 83 102 86 98 86 L 78 86 L 64 98 L 56 86 L 30 86 C 26 86 24 83 24 79 L 24 42 C 24 38 26 35 30 35 Z"
          fill="url(#disc-purple)" stroke="#C9BFFF" stroke-width="1.8"/>
    <!-- Iconic friendly game-chat visor silhouette -->
    <path d="M 46 49 C 52 46 57 46 58 49 L 70 49 C 71 46 76 46 82 49 C 87 56 89 65 87 74 C 81 78 75 78 72 75 L 70 72 C 66 73 62 73 58 72 L 56 75 C 53 78 47 78 41 74 C 39 65 41 56 46 49 Z"
          fill="#FFFFFF"/>
    <circle cx="55" cy="62" r="4.5" fill="#5865F2"/>
    <circle cx="73" cy="62" r="4.5" fill="#5865F2"/>
    `,
    { accent: 'purple' }
  );

  // 17. Telegram — Unmistakable Sky-Blue Circle with Crisp Folded Paper Plane
  apps['telegram'] = natoChassis(
    'tele',
    `
    <circle cx="64" cy="63" r="35" fill="url(#tele-sky)" stroke="#BCE6FF" stroke-width="2"/>
    <!-- Crisp white paper airplane -->
    <polygon points="86,44 37,63 53,69 78,51 59,72 58,84 67,75 79,83" fill="#FFFFFF" stroke="#0F5599" stroke-width="1" stroke-linejoin="round"/>
    <polygon points="53,69 58,84 59,72" fill="#CBEAFF"/>
    `,
    { accent: 'sky' }
  );

  // 18. Spotify — Unmistakable Bright Green Disc with 3 Curved Sound Waves
  apps['spotify'] = natoChassis(
    'spot',
    `
    <circle cx="64" cy="63" r="35" fill="url(#spot-emerald)" stroke="#A6F5C4" stroke-width="2"/>
    <path d="M 41 52 C 56 46 74 47 88 55" fill="none" stroke="#09150E" stroke-width="5.6" stroke-linecap="round"/>
    <path d="M 45 64 C 58 59 73 60 84 67" fill="none" stroke="#09150E" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M 49 75 C 59 72 71 73 80 78" fill="none" stroke="#09150E" stroke-width="4.2" stroke-linecap="round"/>
    `,
    { accent: 'emerald' }
  );

  // 19. Lyrebird — Music Player (Headphones + Soundwave Equalizer)
  apps['lyrebird'] = natoChassis(
    'lyre',
    `
    <path d="M 35 67 A 29 29 0 0 1 93 67" fill="none" stroke="url(#lyre-brass)" stroke-width="5.5" stroke-linecap="round"/>
    <rect x="27" y="61" width="13" height="25" rx="5" fill="url(#lyre-sky)" stroke="#FFFFFF" stroke-width="1.6"/>
    <rect x="88" y="61" width="13" height="25" rx="5" fill="url(#lyre-sky)" stroke="#FFFFFF" stroke-width="1.6"/>
    <!-- Equalizer bars -->
    <rect x="49" y="64" width="6" height="18" rx="2" fill="#5CE08C"/>
    <rect x="61" y="53" width="6" height="29" rx="2" fill="#FCE7A2"/>
    <rect x="73" y="60" width="6" height="22" rx="2" fill="#55B8FF"/>
    `,
    { accent: 'brass' }
  );

  // 20. Raven Media Player — Unmistakable Cinema Filmstrip & Bright Play Triangle
  apps['raven'] = natoChassis(
    'ravn',
    `
    <rect x="26" y="34" width="76" height="58" rx="6" fill="#172436" stroke="url(#ravn-crimson)" stroke-width="2.6"/>
    <!-- Film sprocket holes -->
    <rect x="31" y="40" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <rect x="31" y="59" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <rect x="31" y="78" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <rect x="91" y="40" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <rect x="91" y="59" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <rect x="91" y="78" width="6" height="8" rx="1" fill="#E6ECF5"/>
    <!-- Bright play button -->
    <circle cx="64" cy="63" r="20" fill="url(#ravn-crimson)"/>
    <polygon points="58,52 77,63 58,74" fill="#FFFFFF"/>
    `,
    { accent: 'crimson' }
  );

  // 21. VLC — Unmistakable Orange & White Striped Traffic Cone
  apps['vlc'] = natoChassis(
    'vlc',
    `
    <!-- Cone base -->
    <path d="M 32 82 L 96 82 L 100 94 L 28 94 Z" fill="url(#vlc-orange)" stroke="#FFE09A" stroke-width="1.6" stroke-linejoin="round"/>
    <!-- Cone body -->
    <polygon points="57,30 71,30 88,84 40,84" fill="url(#vlc-orange)" stroke="#FFE09A" stroke-width="1.6" stroke-linejoin="round"/>
    <!-- Iconic crisp white reflective bands -->
    <polygon points="52.5,46 75.5,46 79,57 49,57" fill="#FFFFFF"/>
    <polygon points="45.5,67 82.5,67 86,77 42,77" fill="#FFFFFF"/>
    `,
    { accent: 'orange' }
  );

  // 22. OBS Studio — Unmistakable 3-Blade Swirl Aperture Shutter
  apps['obs-studio'] = natoChassis(
    'obs',
    `
    <circle cx="64" cy="63" r="34" fill="#0B0F17" stroke="#DCE6F5" stroke-width="2.4"/>
    <!-- 3 swirling white shutter blades -->
    <path d="M 64 33 C 76 34 84 43 82 54 C 75 49 65 49 58 55 C 52 46 55 34 64 33 Z" fill="#F0F5FC"/>
    <path d="M 90 77 C 83 88 71 91 62 85 C 70 81 74 72 72 63 C 83 62 93 69 90 77 Z" fill="#F0F5FC"/>
    <path d="M 38 77 C 33 66 37 54 47 49 C 47 58 53 66 62 69 C 56 79 44 84 38 77 Z" fill="#F0F5FC"/>
    <circle cx="64" cy="63" r="6" fill="#E64559"/>
    `,
    { accent: 'crimson' }
  );

  // 23. Blender — Unmistakable Orange 3-Prong Ring with Blue Viewport Center
  apps['blender'] = natoChassis(
    'blnd',
    `
    <!-- 3 orange prongs -->
    <line x1="34" y1="63" x2="52" y2="63" stroke="#F58529" stroke-width="8" stroke-linecap="round"/>
    <line x1="40" y1="45" x2="58" y2="54" stroke="#F58529" stroke-width="8" stroke-linecap="round"/>
    <line x1="40" y1="82" x2="56" y2="71" stroke="#F58529" stroke-width="8" stroke-linecap="round"/>
    <!-- Orange circular rim -->
    <circle cx="69" cy="64" r="24" fill="url(#blnd-orange)"/>
    <circle cx="69" cy="64" r="15" fill="#FFFFFF"/>
    <circle cx="69" cy="64" r="9.5" fill="url(#blnd-sky)"/>
    `,
    { accent: 'orange' }
  );

  // 24. GIMP / Image Editor — Unmistakable Artist Paint Palette & Diagonal Paintbrush
  apps['gimp'] = natoChassis(
    'gimp',
    `
    <!-- Artist wooden/brass palette -->
    <path d="M 62 32 C 83 32 97 46 97 64 C 97 75 88 80 79 79 C 72 78 69 83 71 89 C 73 94 67 96 60 96 C 39 96 27 81 27 64 C 27 45 43 32 62 32 Z"
          fill="#E8D8B5" stroke="url(#gimp-brass)" stroke-width="2.2"/>
    <!-- Thumb hole -->
    <circle cx="77" cy="67" r="6.5" fill="#0C131E"/>
    <!-- Colorful paint dabs -->
    <circle cx="44" cy="54" r="5.5" fill="#E64559"/>
    <circle cx="58" cy="44" r="5.5" fill="#F5C33B"/>
    <circle cx="74" cy="46" r="5.5" fill="#35C970"/>
    <circle cx="43" cy="70" r="5.5" fill="#2E80D8"/>
    <!-- Paintbrush across corner -->
    <path d="M 60 72 L 94 38 L 99 43 L 65 77 Z" fill="#5A3921" stroke="#FCE7A2" stroke-width="1.2"/>
    <path d="M 60 72 L 50 86 L 65 77 Z" fill="#2E80D8"/>
    `,
    { accent: 'brass' }
  );

  // 25. Obsidian — Unmistakable Glowing Faceted Amethyst Crystal Gem
  apps['obsidian'] = natoChassis(
    'obsd',
    `
    <polygon points="64,27 91,48 83,86 58,97 37,78 41,45" fill="url(#obsd-purple)" stroke="#DFD4FF" stroke-width="2" stroke-linejoin="round"/>
    <polygon points="64,27 91,48 67,58 41,45" fill="#C4B5FD" fill-opacity="0.72"/>
    <polygon points="67,58 91,48 83,86 58,97" fill="#5B3FD6" fill-opacity="0.72"/>
    <polygon points="41,45 67,58 58,97 37,78" fill="#7C5FF2" fill-opacity="0.82"/>
    `,
    { accent: 'purple' }
  );

  // 26. Kate / Text Editor — Unmistakable Lined Notepad with Golden Writing Pen
  apps['kate'] = natoChassis(
    'kate',
    `
    <!-- Crisp lined document page -->
    <rect x="31" y="29" width="56" height="68" rx="4" fill="#F2F6FC" stroke="#8CA6C8" stroke-width="2"/>
    <line x1="41" y1="44" x2="77" y2="44" stroke="#2B5B94" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="41" y1="56" x2="77" y2="56" stroke="#6884A8" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="41" y1="68" x2="71" y2="68" stroke="#6884A8" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="41" y1="80" x2="62" y2="80" stroke="#6884A8" stroke-width="2.8" stroke-linecap="round"/>
    <!-- Angled golden fountain pen -->
    <path d="M 65 73 L 94 44 L 102 52 L 73 81 L 61 85 Z" fill="url(#kate-brass)" stroke="#111924" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="61,85 65,73 73,81" fill="#1C2C42"/>
    `,
    { accent: 'sky' }
  );

  // 27. Bitwarden — Unmistakable Royal Blue Vertical Split Shield with White Keyhole
  apps['bitwarden'] = natoChassis(
    'bitw',
    `
    <path d="M 64 26 L 94 36 L 91 69 C 89 83 78 93 64 100 C 50 93 39 83 37 69 L 34 36 Z"
          fill="#175DDC" stroke="#DCEEFF" stroke-width="2.4"/>
    <!-- Left white half -->
    <path d="M 64 28 L 36 37 L 39 68 C 41 81 51 90 64 97 Z" fill="#FFFFFF"/>
    <!-- Center padlock keyhole -->
    <circle cx="64" cy="58" r="8" fill="#0B1E3D"/>
    <polygon points="60,64 68,64 70,80 58,80" fill="#0B1E3D"/>
    `,
    { shape: 'shield', accent: 'sky' }
  );

  // 28. Plasma Firewall — Unmistakable Red Brick Wall Behind a Guarding Shield
  apps['plasma-firewall'] = natoChassis(
    'fwll',
    `
    <!-- Masonry brick wall -->
    <rect x="27" y="34" width="74" height="58" rx="4" fill="#9E2534" stroke="#F6B8C0" stroke-width="2"/>
    <line x1="27" y1="49" x2="101" y2="49" stroke="#162130" stroke-width="2.4"/>
    <line x1="27" y1="64" x2="101" y2="64" stroke="#162130" stroke-width="2.4"/>
    <line x1="27" y1="79" x2="101" y2="79" stroke="#162130" stroke-width="2.4"/>
    <line x1="52" y1="34" x2="52" y2="49" stroke="#162130" stroke-width="2.4"/>
    <line x1="76" y1="34" x2="76" y2="49" stroke="#162130" stroke-width="2.4"/>
    <line x1="40" y1="49" x2="40" y2="64" stroke="#162130" stroke-width="2.4"/>
    <line x1="64" y1="49" x2="64" y2="64" stroke="#162130" stroke-width="2.4"/>
    <line x1="88" y1="49" x2="88" y2="64" stroke="#162130" stroke-width="2.4"/>
    <line x1="52" y1="64" x2="52" y2="79" stroke="#162130" stroke-width="2.4"/>
    <line x1="76" y1="64" x2="76" y2="79" stroke="#162130" stroke-width="2.4"/>
    <!-- Guarding NATO Brass & Blue Shield -->
    <path d="M 64 41 L 85 48 L 83 70 C 81 80 73 87 64 92 C 55 87 47 80 45 70 L 43 48 Z"
          fill="url(#fwll-nato)" stroke="url(#fwll-brass)" stroke-width="2.8"/>
    <path d="M 55 66 L 62 73 L 75 58" fill="none" stroke="#5CE08C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    { accent: 'crimson' }
  );

  // 29. Plasma System Monitor — Unmistakable Live Heartbeat Waveform + CPU Bars
  apps['plasma-systemmonitor'] = natoChassis(
    'sysm',
    `
    <rect x="26" y="31" width="76" height="62" rx="5" fill="#08131B" stroke="url(#sysm-steel)" stroke-width="2.2"/>
    <!-- Subtle grid lines -->
    <line x1="28" y1="48" x2="100" y2="48" stroke="#1E3852" stroke-width="1"/>
    <line x1="28" y1="65" x2="100" y2="65" stroke="#1E3852" stroke-width="1"/>
    <line x1="28" y1="81" x2="100" y2="81" stroke="#1E3852" stroke-width="1"/>
    <!-- Live emerald ECG/CPU line -->
    <polyline points="29,68 44,68 51,42 59,82 67,52 74,68 99,68"
              fill="none" stroke="#4CE083" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Small resource bars top-right -->
    <rect x="82" y="37" width="4" height="10" rx="1" fill="#55B8FF"/>
    <rect x="88" y="39" width="4" height="8" rx="1" fill="#F6C84C"/>
    <rect x="94" y="35" width="4" height="12" rx="1" fill="#F55B6C"/>
    `,
    { accent: 'emerald' }
  );

  // 30. Discover / Software Center — Unmistakable Shopping Bag with App Package & Download Arrow
  apps['discover'] = natoChassis(
    'discov',
    `
    <!-- Shopping bag handles -->
    <path d="M 48 44 L 48 37 C 48 29 55 25 64 25 C 73 25 80 29 80 37 L 80 44"
          fill="none" stroke="url(#discov-brass)" stroke-width="4.2" stroke-linecap="round"/>
    <!-- Bright blue software store bag -->
    <path d="M 32 44 L 96 44 L 99 91 C 99 94 96 96 93 96 L 35 96 C 32 96 29 94 29 91 Z"
          fill="url(#discov-sky)" stroke="#C6ECFF" stroke-width="2"/>
    <!-- Crisp white download arrow in circle -->
    <circle cx="64" cy="70" r="16" fill="#0B2E59" fill-opacity="0.45"/>
    <path d="M 64 59 L 64 78 M 55 70 L 64 79 L 73 70" fill="none" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    `,
    { accent: 'sky' }
  );

  // 31. Condor Software Store — Shopping Bag + Gold Wing Badge
  apps['condor'] = natoChassis(
    'condor',
    `
    <path d="M 48 44 L 48 37 C 48 29 55 25 64 25 C 73 25 80 29 80 37 L 80 44"
          fill="none" stroke="#DCEEFF" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M 32 44 L 96 44 L 99 91 C 99 94 96 96 93 96 L 35 96 C 32 96 29 94 29 91 Z"
          fill="url(#condor-nato)" stroke="url(#condor-brass)" stroke-width="2.2"/>
    <!-- Gold package box + arrow -->
    <polygon points="64,53 81,62 64,71 47,62" fill="#FCE7A2"/>
    <polygon points="47,62 64,71 64,87 47,78" fill="#D4A843"/>
    <polygon points="81,62 64,71 64,87 81,78" fill="#A67C22"/>
    `,
    { accent: 'brass' }
  );

  // 32. Mockingbird (Windows VM) — Unmistakable Bright 4-Pane Windows Desktop Monitor
  apps['mockingbird'] = natoChassis(
    'mock',
    `
    <!-- Monitor bezel -->
    <rect x="26" y="30" width="76" height="52" rx="5" fill="#0B192C" stroke="url(#mock-steel)" stroke-width="2.4"/>
    <!-- Monitor stand -->
    <path d="M 55 82 L 52 93 L 76 93 L 73 82 Z" fill="url(#mock-steel)"/>
    <rect x="44" y="92" width="40" height="4.5" rx="2" fill="#DCE6F5"/>
    <!-- Classic 4-pane Windows logo inside screen -->
    <rect x="44" y="39" width="18" height="16" rx="1.5" fill="#38BDF8"/>
    <rect x="66" y="39" width="18" height="16" rx="1.5" fill="#60A5FA"/>
    <rect x="44" y="59" width="18" height="16" rx="1.5" fill="#2563EB"/>
    <rect x="66" y="59" width="18" height="16" rx="1.5" fill="#38BDF8"/>
    `,
    { accent: 'sky' }
  );

  // 33. Spectacle / Screenshot — Unmistakable DSLR Camera with Glass Lens & Flash
  apps['spectacle'] = natoChassis(
    'spec',
    `
    <!-- Camera body -->
    <path d="M 27 48 L 43 48 L 49 36 L 79 36 L 85 48 L 101 48 L 101 89 C 101 92 99 94 96 94 L 32 94 C 29 94 27 92 27 89 Z"
          fill="#24354A" stroke="url(#spec-steel)" stroke-width="2.2" stroke-linejoin="round"/>
    <!-- Camera glass lens -->
    <circle cx="64" cy="69" r="19" fill="#0A111A" stroke="url(#spec-brass)" stroke-width="3"/>
    <circle cx="64" cy="69" r="12" fill="url(#spec-sky)"/>
    <circle cx="59" cy="64" r="4" fill="#FFFFFF" fill-opacity="0.72"/>
    <!-- Red shutter button & flash -->
    <rect x="33" y="42" width="10" height="4.5" rx="1.5" fill="#F55B6C"/>
    <circle cx="91" cy="56" r="3.5" fill="#FCE7A2"/>
    `,
    { accent: 'brass' }
  );

  // 34. Gwenview / Image Viewer — Unmistakable Framed Mountain & Sun Photo
  apps['gwenview'] = natoChassis(
    'gwen',
    `
    <!-- Photo frame -->
    <rect x="26" y="33" width="76" height="60" rx="5" fill="#F2F6FC" stroke="url(#gwen-brass)" stroke-width="2.2"/>
    <!-- Sky background -->
    <rect x="32" y="39" width="64" height="44" rx="2" fill="url(#gwen-sky)"/>
    <!-- Bright sun -->
    <circle cx="80" cy="51" r="7" fill="#FFE066"/>
    <!-- Layered mountains -->
    <polygon points="32,83 52,55 70,83" fill="#1E5631"/>
    <polygon points="54,83 74,58 96,83" fill="#2B7A4B"/>
    <polygon points="47,62 52,55 57,62 52,60" fill="#FFFFFF"/>
    `,
    { accent: 'sky' }
  );

  // 35. Thunderbird / Email — Unmistakable Crisp White Mail Envelope with Blue Wing Seal
  apps['thunderbird'] = natoChassis(
    'thun',
    `
    <!-- Crisp envelope -->
    <rect x="26" y="38" width="76" height="52" rx="5" fill="#F2F6FC" stroke="url(#thun-sky)" stroke-width="2.4"/>
    <!-- Flap crease -->
    <polyline points="27,40 64,68 101,40" fill="none" stroke="#1E68C4" stroke-width="3.6" stroke-linejoin="round"/>
    <line x1="27" y1="88" x2="51" y2="63" stroke="#9AB5D6" stroke-width="2.2"/>
    <line x1="101" y1="88" x2="77" y2="63" stroke="#9AB5D6" stroke-width="2.2"/>
    <!-- NATO Blue wax seal -->
    <circle cx="64" cy="66" r="9.5" fill="url(#thun-nato)" stroke="#FCE7A2" stroke-width="2"/>
    <text x="64" y="70" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">@</text>
    `,
    { accent: 'sky' }
  );

  // 36. Ark / File Archiver — Unmistakable Zipped Parcel Box with Metallic Zipper
  apps['ark'] = natoChassis(
    'ark',
    `
    <!-- Parcel box -->
    <rect x="29" y="32" width="70" height="64" rx="5" fill="#9A723A" stroke="#F6E098" stroke-width="2.2"/>
    <rect x="29" y="32" width="70" height="16" rx="4" fill="#B88B4A"/>
    <!-- Bold vertical zipper track -->
    <rect x="57" y="32" width="14" height="64" fill="#182230"/>
    <path d="M 60 36 L 64 36 M 64 42 L 68 42 M 60 48 L 64 48 M 64 54 L 68 54 M 60 60 L 64 60 M 64 66 L 68 66 M 60 72 L 64 72 M 64 78 L 68 78 M 60 84 L 64 84"
          stroke="#E8EFF8" stroke-width="3"/>
    <!-- Zipper pull tab -->
    <rect x="58" y="54" width="12" height="17" rx="3" fill="url(#ark-brass)" stroke="#101822" stroke-width="1.5"/>
    <circle cx="64" cy="65" r="2.2" fill="#101822"/>
    `,
    { accent: 'brass' }
  );

  // 37. Calculator — Unmistakable Calculator with LCD & + − × ÷ Keypad
  apps['accessories-calculator'] = natoChassis(
    'calc',
    `
    <rect x="33" y="27" width="62" height="74" rx="6" fill="#203044" stroke="url(#calc-steel)" stroke-width="2.2"/>
    <!-- Green-tinted LCD screen -->
    <rect x="40" y="34" width="48" height="17" rx="2.5" fill="#BFE6C8" stroke="#122117" stroke-width="1.4"/>
    <text x="83" y="47" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="12" font-weight="800" fill="#102918">123</text>
    <!-- 2x2 Clear operator keys -->
    <rect x="40" y="57" width="21" height="16" rx="3" fill="#324760"/>
    <text x="50.5" y="69.5" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="800" fill="#FFFFFF">+</text>
    <rect x="67" y="57" width="21" height="16" rx="3" fill="#324760"/>
    <text x="77.5" y="69" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">−</text>
    <rect x="40" y="78" width="21" height="16" rx="3" fill="#324760"/>
    <text x="50.5" y="90" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="800" fill="#FFFFFF">×</text>
    <rect x="67" y="78" width="21" height="16" rx="3" fill="url(#calc-orange)"/>
    <text x="77.5" y="90.5" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="800" fill="#FFFFFF">=</text>
    `,
    { accent: 'brass' }
  );

  // 38. LibreOffice Writer — Unmistakable Blue Document Page with Clear Text Lines
  apps['libreoffice-writer'] = natoChassis(
    'lowr',
    `
    <path d="M 34 27 L 76 27 L 94 45 L 94 97 L 34 97 Z" fill="#F2F6FC" stroke="#2474D4" stroke-width="2.4"/>
    <polygon points="76,27 76,45 94,45" fill="#2474D4"/>
    <rect x="34" y="27" width="42" height="16" fill="#2474D4"/>
    <text x="43" y="39" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">DOC</text>
    <line x1="43" y1="56" x2="84" y2="56" stroke="#1E5291" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="43" y1="67" x2="84" y2="67" stroke="#5A7BA6" stroke-width="3" stroke-linecap="round"/>
    <line x1="43" y1="78" x2="84" y2="78" stroke="#5A7BA6" stroke-width="3" stroke-linecap="round"/>
    <line x1="43" y1="88" x2="68" y2="88" stroke="#5A7BA6" stroke-width="3" stroke-linecap="round"/>
    `,
    { accent: 'sky' }
  );

  // 39. LibreOffice Calc — Unmistakable Green Spreadsheet Grid
  apps['libreoffice-calc'] = natoChassis(
    'loca',
    `
    <path d="M 34 27 L 76 27 L 94 45 L 94 97 L 34 97 Z" fill="#F2FBF5" stroke="#22A858" stroke-width="2.4"/>
    <polygon points="76,27 76,45 94,45" fill="#22A858"/>
    <rect x="34" y="27" width="42" height="16" fill="#22A858"/>
    <text x="44" y="39" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">XLS</text>
    <!-- Crisp spreadsheet cells -->
    <rect x="42" y="52" width="44" height="36" fill="none" stroke="#1C7A42" stroke-width="2.2"/>
    <line x1="42" y1="64" x2="86" y2="64" stroke="#1C7A42" stroke-width="2"/>
    <line x1="42" y1="76" x2="86" y2="76" stroke="#1C7A42" stroke-width="2"/>
    <line x1="57" y1="52" x2="57" y2="88" stroke="#1C7A42" stroke-width="2"/>
    <line x1="72" y1="52" x2="72" y2="88" stroke="#1C7A42" stroke-width="2"/>
    <rect x="43" y="53" width="13" height="10" fill="#5CE08C" fill-opacity="0.55"/>
    `,
    { accent: 'emerald' }
  );

  // 40. LibreOffice Impress — Unmistakable Orange Presentation Slide & Chart
  apps['libreoffice-impress'] = natoChassis(
    'loim',
    `
    <path d="M 34 27 L 76 27 L 94 45 L 94 97 L 34 97 Z" fill="#FFF8F2" stroke="#E8651A" stroke-width="2.4"/>
    <polygon points="76,27 76,45 94,45" fill="#E8651A"/>
    <rect x="34" y="27" width="42" height="16" fill="#E8651A"/>
    <text x="44" y="39" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">PPT</text>
    <!-- Pie chart + bullets -->
    <circle cx="55" cy="70" r="13" fill="#F58529"/>
    <path d="M 55 70 L 55 57 A 13 13 0 0 1 67 74 Z" fill="#FCE7A2"/>
    <line x1="73" y1="62" x2="86" y2="62" stroke="#B84B14" stroke-width="3" stroke-linecap="round"/>
    <line x1="73" y1="72" x2="86" y2="72" stroke="#B84B14" stroke-width="3" stroke-linecap="round"/>
    <line x1="73" y1="82" x2="83" y2="82" stroke="#B84B14" stroke-width="3" stroke-linecap="round"/>
    `,
    { accent: 'orange' }
  );

  // 41. Okular / PDF Viewer — Unmistakable Crimson PDF Document with Magnifying Glass
  apps['okular'] = natoChassis(
    'okul',
    `
    <path d="M 33 27 L 75 27 L 91 43 L 91 95 L 33 95 Z" fill="#F8F9FB" stroke="#D12D42" stroke-width="2.4"/>
    <rect x="33" y="27" width="42" height="16" fill="#D12D42"/>
    <text x="43" y="39" font-family="DejaVu Sans, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF">PDF</text>
    <line x1="42" y1="54" x2="78" y2="54" stroke="#6B7E96" stroke-width="3"/>
    <line x1="42" y1="65" x2="68" y2="65" stroke="#6B7E96" stroke-width="3"/>
    <line x1="42" y1="76" x2="60" y2="76" stroke="#6B7E96" stroke-width="3"/>
    <!-- Magnifying glass -->
    <circle cx="76" cy="74" r="13" fill="#DCEEFF" fill-opacity="0.88" stroke="#004990" stroke-width="3.6"/>
    <line x1="85" y1="84" x2="96" y2="95" stroke="url(#okul-brass)" stroke-width="5.2" stroke-linecap="round"/>
    `,
    { accent: 'crimson' }
  );

  // 42. KInfoCenter — Unmistakable NATO Blue Circle with Crisp Information "i"
  apps['kinfocenter'] = natoChassis(
    'kinfo',
    `
    <circle cx="64" cy="63" r="34" fill="url(#kinfo-nato)" stroke="url(#kinfo-brass)" stroke-width="2.4"/>
    <circle cx="64" cy="44" r="5.5" fill="#FFFFFF"/>
    <rect x="59" y="55" width="10" height="29" rx="4" fill="#FFFFFF"/>
    `,
    { accent: 'nato' }
  );

  // 43. KDE Connect — Unmistakable Smartphone + Wireless Sync Arcs
  apps['kdeconnect'] = natoChassis(
    'kdec',
    `
    <!-- Smartphone -->
    <rect x="38" y="29" width="42" height="68" rx="6" fill="#18273A" stroke="url(#kdec-steel)" stroke-width="2.6"/>
    <rect x="43" y="38" width="32" height="47" rx="2" fill="url(#kdec-sky)"/>
    <circle cx="59" cy="91" r="2.6" fill="#DCE6F5"/>
    <!-- Glowing wireless signal arcs -->
    <path d="M 85 45 C 93 52 93 64 85 71" fill="none" stroke="#5CE08C" stroke-width="4" stroke-linecap="round"/>
    <path d="M 93 38 C 104 49 104 67 93 78" fill="none" stroke="#FCE7A2" stroke-width="4" stroke-linecap="round"/>
    `,
    { accent: 'emerald' }
  );

  // 44. Timeshift — Unmistakable Clock Dial with Bold Rewind Arrow
  apps['timeshift'] = natoChassis(
    'tshf',
    `
    <path d="M 35 55 A 30 30 0 1 1 40 81" fill="none" stroke="url(#tshf-crimson)" stroke-width="5.5" stroke-linecap="round"/>
    <polygon points="27,54 44,58 36,41" fill="#F55B6C"/>
    <!-- Clock hands -->
    <circle cx="64" cy="63" r="19" fill="#0F1B2B" stroke="url(#tshf-brass)" stroke-width="2"/>
    <line x1="64" y1="63" x2="64" y2="49" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round"/>
    <line x1="64" y1="63" x2="75" y2="70" stroke="#FCE7A2" stroke-width="3.6" stroke-linecap="round"/>
    <circle cx="64" cy="63" r="3.5" fill="#F55B6C"/>
    `,
    { accent: 'crimson' }
  );

  // 45. Partition Manager — Unmistakable Hard Disk Split into Colored Partitions
  apps['partitionmanager'] = natoChassis(
    'partm',
    `
    <circle cx="64" cy="63" r="33" fill="#1D2F45" stroke="url(#partm-steel)" stroke-width="2.6"/>
    <!-- Colored disk partition slices -->
    <path d="M 64 63 L 64 32 A 31 31 0 0 1 94 71 Z" fill="#2496E6"/>
    <path d="M 64 63 L 94 71 A 31 31 0 0 1 51 91 Z" fill="#35C970"/>
    <path d="M 64 63 L 51 91 A 31 31 0 0 1 64 32 Z" fill="#F58529"/>
    <circle cx="64" cy="63" r="10" fill="#0E1724" stroke="#E2EAF4" stroke-width="2.4"/>
    <circle cx="64" cy="63" r="3.5" fill="#D4A843"/>
    `,
    { accent: 'sky' }
  );

  // 46. KWalletManager — Unmistakable Leather/Brass Wallet with Golden Key
  apps['kwalletmanager'] = natoChassis(
    'kwal',
    `
    <!-- Folding wallet -->
    <rect x="27" y="40" width="74" height="50" rx="6" fill="#6D4B28" stroke="#F6E098" stroke-width="2.2"/>
    <rect x="68" y="55" width="35" height="20" rx="4" fill="#4D3319" stroke="#D4A843" stroke-width="2"/>
    <circle cx="78" cy="65" r="4" fill="#FCE7A2"/>
    <!-- Protruding golden key -->
    <circle cx="48" cy="34" r="9" fill="none" stroke="url(#kwal-brass)" stroke-width="3.6"/>
    <line x1="57" y1="34" x2="84" y2="34" stroke="url(#kwal-brass)" stroke-width="3.8" stroke-linecap="round"/>
    `,
    { accent: 'brass' }
  );

  // 47. Merlin Assistant — Bright Cyan/Gold Sparkle Star & Orbital Badge
  apps['merlin-assistant'] = natoChassis(
    'merl',
    `
    <circle cx="64" cy="63" r="32" fill="url(#merl-nato)" fill-opacity="0.45" stroke="#55B8FF" stroke-width="1.8"/>
    <ellipse cx="64" cy="63" rx="34" ry="13" transform="rotate(-25 64 63)" fill="none" stroke="#FCE7A2" stroke-width="2.4"/>
    <!-- Bright AI 4-point sparkle -->
    <path d="M 64 33 C 66 53 74 61 94 63 C 74 65 66 73 64 93 C 62 73 54 65 34 63 C 54 61 62 53 64 33 Z"
          fill="#6DD5FF" stroke="#FFFFFF" stroke-width="1.6"/>
    `,
    { accent: 'sky' }
  );

  return apps;
}

/** Build NATO Vanguard Folders & Places (Clear, Recognizable Symbols on NATO Tactical Folders) */
function buildPlaceIcons(): Record<string, string> {
  const places: Record<string, string> = {};
  places['folder'] = makeNatoFolderSvg('fld');
  places['user-home'] = makeNatoFolderSvg(
    'fhome',
    `<path d="M 45 77 L 64 59 L 83 77 M 51 75 L 51 95 L 77 95 L 77 75" fill="none" stroke="#FCE7A2" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
     <rect x="60" y="83" width="8" height="12" fill="#8EA369"/>`,
    '#8EA369'
  );
  places['folder-downloads'] = makeNatoFolderSvg(
    'fdown',
    `<path d="M 64 57 L 64 88 M 51 76 L 64 89 L 77 76" fill="none" stroke="#7EE08A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
     <line x1="48" y1="95" x2="80" y2="95" stroke="#FCE7A2" stroke-width="3.4" stroke-linecap="round"/>`,
    '#5AC46E'
  );
  places['folder-documents'] = makeNatoFolderSvg(
    'fdoc',
    `<rect x="48" y="57" width="32" height="39" rx="2.5" fill="#F2EEDB" stroke="#8C7448" stroke-width="2"/>
     <path d="M 55 68 L 73 68 M 55 76 L 73 76 M 55 84 L 67 84" stroke="#3D4C2F" stroke-width="2.6" stroke-linecap="round"/>`,
    '#D4AE54'
  );
  places['folder-pictures'] = makeNatoFolderSvg(
    'fpic',
    `<rect x="42" y="59" width="44" height="34" rx="3" fill="#5D7D54" stroke="#FCE7A2" stroke-width="2"/>
     <path d="M 45 91 L 57 74 L 66 84 L 74 73 L 83 91 Z" fill="#2A4224"/>
     <circle cx="75" cy="68" r="3.8" fill="#FFE066"/>`,
    '#D4AE54'
  );
  places['folder-music'] = makeNatoFolderSvg(
    'fmus',
    `<path d="M 54 89 L 54 62 L 79 58 L 79 84" fill="none" stroke="#FCE7A2" stroke-width="3.2" stroke-linecap="round"/>
     <circle cx="49" cy="89" r="5.5" fill="#7EE08A"/>
     <circle cx="74" cy="84" r="5.5" fill="#7EE08A"/>`,
    '#5AC46E'
  );
  places['folder-videos'] = makeNatoFolderSvg(
    'fvid',
    `<circle cx="64" cy="76" r="17" fill="#D12D42" stroke="#FCE7A2" stroke-width="2"/>
     <polygon points="59,67 76,76 59,85" fill="#FFFFFF"/>`,
    '#D95454'
  );
  places['folder-games'] = makeNatoFolderSvg(
    'fgam',
    `<path d="M 48 67 L 80 67 C 85 67 88 73 86 83 C 85 88 81 89 77 85 L 72 80 L 56 80 L 51 85 C 47 89 43 88 42 83 C 40 73 43 67 48 67 Z" fill="#3A4A30" stroke="#FCE7A2" stroke-width="2"/>
     <path d="M 52 71 L 52 78 M 48.5 74.5 L 55.5 74.5" stroke="#FFFFFF" stroke-width="2.4"/>
     <circle cx="75" cy="73" r="2.2" fill="#F55B6C"/>
     <circle cx="79" cy="76" r="2.2" fill="#7EE08A"/>`,
    '#D95454'
  );
  places['folder-development'] = makeNatoFolderSvg(
    'fdev',
    `<path d="M 53 66 L 42 76 L 53 86 M 75 66 L 86 76 L 75 86 M 67 62 L 61 90" fill="none" stroke="#A8C977" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    '#8EA369'
  );
  places['user-desktop'] = makeNatoFolderSvg(
    'fdesk',
    `<rect x="42" y="59" width="44" height="30" rx="2.5" fill="#2E3D26" stroke="#FCE7A2" stroke-width="2.2"/>
     <line x1="42" y1="82" x2="86" y2="82" stroke="#D4AE54" stroke-width="2.4"/>
     <line x1="56" y1="94" x2="72" y2="94" stroke="#FCE7A2" stroke-width="3" stroke-linecap="round"/>`,
    '#8C7448'
  );
  places['user-trash'] = natoChassis(
    'trash',
    `
    <path d="M 38 42 L 90 42 L 84 96 L 44 96 Z" fill="#1B2A3D" stroke="url(#trash-steel)" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="34" y="32" width="60" height="9" rx="2.5" fill="url(#trash-steel)"/>
    <rect x="55" y="26" width="18" height="6" rx="2" fill="url(#trash-brass)"/>
    <path d="M 52 53 L 54 85 M 64 53 L 64 85 M 76 53 L 74 85" stroke="#8FA8C8" stroke-width="3" stroke-linecap="round"/>
    `,
    { accent: 'nato' }
  );
  places['user-trash-full'] = natoChassis(
    'trashf',
    `
    <!-- Crumpled papers sticking out -->
    <polygon points="44,41 53,27 65,36 74,26 84,41" fill="#E8F0FA" stroke="#9EB4D0" stroke-width="1.5"/>
    <path d="M 38 43 L 90 43 L 84 96 L 44 96 Z" fill="#3B1A22" stroke="url(#trashf-crimson)" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="34" y="34" width="60" height="8" rx="2.5" fill="url(#trashf-crimson)"/>
    <path d="M 52 54 L 54 85 M 64 54 L 64 85 M 76 54 L 74 85" stroke="#FCE7A2" stroke-width="3" stroke-linecap="round"/>
    `,
    { accent: 'crimson' }
  );
  return places;
}

/** Build Realistic, High-Contrast Hardware & Device Icons */
function buildDeviceIcons(): Record<string, string> {
  const devices: Record<string, string> = {};
  const dev = (id: string, body: string, accent: AccentTone = 'nato') =>
    natoChassis(id, body, { accent });

  devices['drive-harddisk'] = dev(
    'dhdd',
    `<rect x="30" y="33" width="68" height="62" rx="5" fill="#1F2F42" stroke="url(#dhdd-steel)" stroke-width="2.4"/>
     <circle cx="64" cy="54" r="14" fill="#101B29" stroke="#8FA8C8" stroke-width="2"/>
     <circle cx="64" cy="54" r="4.5" fill="#D4A843"/>
     <line x1="30" y1="76" x2="98" y2="76" stroke="#8FA8C8" stroke-width="2"/>
     <circle cx="43" cy="85" r="3.6" fill="#4CE083"/>
     <line x1="56" y1="85" x2="86" y2="85" stroke="#D4A843" stroke-width="3" stroke-linecap="round"/>`
  );
  devices['drive-harddisk-solidstate'] = dev(
    'dssd',
    `<rect x="31" y="30" width="66" height="68" rx="5" fill="#18283B" stroke="url(#dssd-brass)" stroke-width="2.4"/>
     <rect x="43" y="42" width="42" height="32" rx="3" fill="#0C1622" stroke="#55B8FF" stroke-width="1.8"/>
     <text x="64" y="62.5" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="13" font-weight="800" fill="#FCE7A2">NVMe</text>
     <path d="M 45 86 L 83 86" stroke="#D4A843" stroke-width="4.5" stroke-dasharray="6 4"/>`,
    'brass'
  );
  devices['drive-harddisk-root'] = devices['drive-harddisk'];
  devices['drive-removable-media'] = dev(
    'dusb',
    `<rect x="45" y="48" width="38" height="48" rx="5" fill="url(#dusb-nato)" stroke="#FCE7A2" stroke-width="2"/>
     <rect x="52" y="28" width="24" height="20" rx="2" fill="url(#dusb-steel)" stroke="#0C141E" stroke-width="1.5"/>
     <rect x="56" y="34" width="5" height="6" fill="#101822"/>
     <rect x="67" y="34" width="5" height="6" fill="#101822"/>
     <circle cx="64" cy="72" r="5" fill="#4CE083"/>`,
    'sky'
  );
  devices['drive-optical'] = dev(
    'dopt',
    `<circle cx="64" cy="63" r="32" fill="url(#dopt-steel)" stroke="#FFFFFF" stroke-width="2"/>
     <path d="M 64 63 L 88 43 A 32 32 0 0 1 94 74 Z" fill="#6DD5FF" fill-opacity="0.45"/>
     <circle cx="64" cy="63" r="10" fill="#0B121C" stroke="#D4A843" stroke-width="2.2"/>`
  );
  devices['drive-partition'] = dev(
    'dpart',
    `<circle cx="64" cy="63" r="30" fill="#1E3046" stroke="#DCE6F5" stroke-width="2.4"/>
     <path d="M 64 63 L 64 33 A 30 30 0 0 1 91 76 Z" fill="#3AB4F2"/>
     <path d="M 64 63 L 91 76 A 30 30 0 0 1 45 86 Z" fill="#35C970"/>`
  );
  devices['media-flash-sd-mmc'] = dev(
    'dsd',
    `<path d="M 39 28 L 76 28 L 89 41 L 89 96 L 39 96 Z" fill="#1C2C42" stroke="url(#dsd-brass)" stroke-width="2.4"/>
     <path d="M 48 35 L 48 48 M 56 35 L 56 48 M 64 35 L 64 48 M 72 35 L 72 48" stroke="#FCE7A2" stroke-width="3.4"/>
     <rect x="46" y="58" width="36" height="28" rx="2" fill="#2496E6"/>
     <text x="64" y="77" text-anchor="middle" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="800" fill="#FFFFFF">SD</text>`,
    'brass'
  );
  devices['network-server'] = dev(
    'dnas',
    `<rect x="29" y="30" width="70" height="19" rx="3" fill="#1E2F45" stroke="#8FA8C8" stroke-width="2"/>
     <rect x="29" y="54" width="70" height="19" rx="3" fill="#1E2F45" stroke="#8FA8C8" stroke-width="2"/>
     <rect x="29" y="78" width="70" height="19" rx="3" fill="#1E2F45" stroke="#8FA8C8" stroke-width="2"/>
     <circle cx="41" cy="39.5" r="3.2" fill="#4CE083"/>
     <circle cx="41" cy="63.5" r="3.2" fill="#4CE083"/>
     <circle cx="41" cy="87.5" r="3.2" fill="#FCE7A2"/>
     <line x1="56" y1="39.5" x2="88" y2="39.5" stroke="#6DD5FF" stroke-width="2.6"/>
     <line x1="56" y1="63.5" x2="88" y2="63.5" stroke="#6DD5FF" stroke-width="2.6"/>
     <line x1="56" y1="87.5" x2="88" y2="87.5" stroke="#6DD5FF" stroke-width="2.6"/>`
  );
  devices['computer'] = dev(
    'dcomp',
    `<rect x="28" y="32" width="72" height="48" rx="4" fill="#0F2238" stroke="url(#dcomp-steel)" stroke-width="2.4"/>
     <rect x="33" y="37" width="62" height="38" rx="2" fill="url(#dcomp-nato)"/>
     <path d="M 22 86 L 106 86 L 98 94 L 30 94 Z" fill="url(#dcomp-steel)"/>`
  );
  devices['cpu'] = dev(
    'dcpu',
    `<rect x="38" y="37" width="52" height="52" rx="4" fill="#1E2E42" stroke="url(#dcpu-brass)" stroke-width="2.4"/>
     <rect x="49" y="48" width="30" height="30" rx="2" fill="url(#dcpu-nato)" stroke="#FCE7A2" stroke-width="1.8"/>
     <text x="64" y="67.5" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="11" font-weight="800" fill="#FFFFFF">CPU</text>
     <path d="M 48 25 L 48 37 M 64 25 L 64 37 M 80 25 L 80 37 M 48 89 L 48 101 M 64 89 L 64 101 M 80 89 L 80 101 M 26 47 L 38 47 M 26 63 L 38 63 M 26 79 L 38 79 M 90 47 L 102 47 M 90 63 L 102 63 M 90 79 L 102 79" stroke="#D4A843" stroke-width="3"/>`,
    'brass'
  );
  devices['video-display'] = dev(
    'ddisp',
    `<rect x="26" y="32" width="76" height="49" rx="4" fill="#10243C" stroke="url(#ddisp-steel)" stroke-width="2.4"/>
     <rect x="31" y="37" width="66" height="39" rx="2" fill="url(#ddisp-sky)" fill-opacity="0.35"/>
     <path d="M 54 81 L 52 93 L 76 93 L 74 81 Z" fill="url(#ddisp-steel)"/>
     <line x1="42" y1="94" x2="86" y2="94" stroke="#FCE7A2" stroke-width="3.4" stroke-linecap="round"/>`
  );
  devices['input-keyboard'] = dev(
    'dkb',
    `<rect x="24" y="41" width="80" height="44" rx="5" fill="#1D2E42" stroke="url(#dkb-steel)" stroke-width="2.4"/>
     <path d="M 33 53 L 43 53 M 51 53 L 61 53 M 69 53 L 79 53 M 87 53 L 95 53 M 33 63 L 47 63 M 55 63 L 69 63 M 77 63 L 95 63" stroke="#DCE8F8" stroke-width="3.6" stroke-linecap="round"/>
     <line x1="42" y1="75" x2="86" y2="75" stroke="#FCE7A2" stroke-width="3.8" stroke-linecap="round"/>`
  );
  devices['input-mouse'] = dev(
    'dmou',
    `<path d="M 64 28 C 79 28 86 38 86 54 L 86 73 C 86 89 77 97 64 97 C 51 97 42 89 42 73 L 42 54 C 42 38 49 28 64 28 Z" fill="#1E2F45" stroke="url(#dmou-steel)" stroke-width="2.4"/>
     <line x1="64" y1="28" x2="64" y2="54" stroke="#8FA8C8" stroke-width="2"/>
     <rect x="61" y="37" width="6" height="12" rx="3" fill="#55B8FF"/>`
  );
  devices['input-touchpad'] = dev(
    'dtpad',
    `<rect x="28" y="32" width="72" height="62" rx="5" fill="#1D2E42" stroke="url(#dtpad-steel)" stroke-width="2.4"/>
     <line x1="28" y1="76" x2="100" y2="76" stroke="#8FA8C8" stroke-width="2"/>
     <line x1="64" y1="76" x2="64" y2="94" stroke="#8FA8C8" stroke-width="2"/>`
  );
  devices['camera-web'] = dev(
    'dcam',
    `<circle cx="64" cy="57" r="24" fill="#1F3046" stroke="url(#dcam-steel)" stroke-width="2.4"/>
     <circle cx="64" cy="57" r="12" fill="url(#dcam-sky)" stroke="#FCE7A2" stroke-width="2"/>
     <circle cx="60" cy="53" r="3.5" fill="#FFFFFF" fill-opacity="0.7"/>
     <path d="M 44 91 L 84 91" stroke="#FCE7A2" stroke-width="4.5" stroke-linecap="round"/>`
  );
  devices['audio-headphones'] = dev(
    'dhp',
    `<path d="M 34 67 A 30 30 0 0 1 94 67" fill="none" stroke="url(#dhp-steel)" stroke-width="5" stroke-linecap="round"/>
     <rect x="26" y="61" width="13" height="25" rx="4" fill="url(#dhp-nato)" stroke="#FCE7A2" stroke-width="2"/>
     <rect x="89" y="61" width="13" height="25" rx="4" fill="url(#dhp-nato)" stroke="#FCE7A2" stroke-width="2"/>`
  );
  devices['audio-speakers'] = dev(
    'dspk',
    `<rect x="38" y="28" width="52" height="70" rx="5" fill="#1D2E42" stroke="url(#dspk-steel)" stroke-width="2.4"/>
     <circle cx="64" cy="46" r="8" fill="#0B131E" stroke="#6DD5FF" stroke-width="2.2"/>
     <circle cx="64" cy="75" r="14" fill="#0B131E" stroke="url(#dspk-brass)" stroke-width="2.6"/>
     <circle cx="64" cy="75" r="5" fill="#FCE7A2"/>`
  );
  devices['audio-input-microphone'] = dev(
    'dmic',
    `<rect x="52" y="27" width="24" height="40" rx="12" fill="url(#dmic-steel)" stroke="#FCE7A2" stroke-width="2"/>
     <path d="M 40 57 A 24 24 0 0 0 88 57 M 64 81 L 64 95 M 48 95 L 80 95" fill="none" stroke="#DCE8F8" stroke-width="3.2" stroke-linecap="round"/>`
  );
  devices['battery'] = dev(
    'dbat',
    `<rect x="29" y="43" width="60" height="40" rx="5" fill="#19283B" stroke="url(#dbat-steel)" stroke-width="2.4"/>
     <rect x="89" y="54" width="9" height="18" rx="2" fill="#FCE7A2"/>
     <rect x="36" y="50" width="44" height="26" rx="2" fill="url(#dbat-emerald)"/>`,
    'emerald'
  );
  devices['network-wired'] = dev(
    'deth',
    `<rect x="34" y="33" width="60" height="44" rx="4" fill="#1E2F45" stroke="url(#deth-steel)" stroke-width="2.4"/>
     <path d="M 48 43 L 48 61 M 64 43 L 64 61 M 80 43 L 80 61" stroke="#FCE7A2" stroke-width="3.2"/>
     <path d="M 52 77 L 52 93 L 76 93 L 76 77" fill="none" stroke="#55B8FF" stroke-width="3.4"/>`
  );
  devices['network-wireless'] = dev(
    'dwifi',
    `<path d="M 28 51 C 48 33 80 33 100 51" fill="none" stroke="#6DD5FF" stroke-width="4.2" stroke-linecap="round"/>
     <path d="M 40 65 C 54 53 74 53 88 65" fill="none" stroke="#FCE7A2" stroke-width="4.2" stroke-linecap="round"/>
     <circle cx="64" cy="85" r="6.5" fill="#4CE083"/>`
  );
  devices['phone'] = dev(
    'dphn',
    `<rect x="44" y="26" width="40" height="74" rx="6" fill="#1E2E42" stroke="url(#dphn-steel)" stroke-width="2.4"/>
     <rect x="49" y="35" width="30" height="50" rx="2" fill="url(#dphn-sky)"/>
     <circle cx="64" cy="92" r="2.6" fill="#FCE7A2"/>`
  );
  devices['tablet'] = dev(
    'dtab',
    `<rect x="28" y="34" width="72" height="58" rx="6" fill="#1E2E42" stroke="url(#dtab-steel)" stroke-width="2.4"/>
     <rect x="35" y="40" width="58" height="46" rx="2" fill="url(#dtab-nato)"/>`
  );
  devices['printer'] = dev(
    'dprt',
    `<rect x="42" y="28" width="44" height="20" rx="2" fill="#EBF2FA" stroke="#8FA8C8" stroke-width="1.8"/>
     <rect x="28" y="47" width="72" height="32" rx="4" fill="#21334A" stroke="url(#dprt-steel)" stroke-width="2.4"/>
     <rect x="42" y="69" width="44" height="26" rx="2" fill="#F2F6FC" stroke="#8FA8C8" stroke-width="1.8"/>
     <circle cx="88" cy="56" r="3" fill="#4CE083"/>`
  );

  return devices;
}

/** Build NATO Vanguard Dossier Mimetype Icons */
function buildMimetypeIcons(): Record<string, string> {
  const mimes: Record<string, string> = {};
  const specs: Array<[string, string, string, string]> = [
    ['application-pdf', 'PDF', '#D12D42', '<path d="M 42 52 L 86 52 M 42 64 L 86 64 M 42 76 L 68 76" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>'],
    ['text-plain', 'TXT', '#2E80D8', '<path d="M 42 52 L 86 52 M 42 64 L 86 64 M 42 76 L 74 76" stroke="#B8D8F8" stroke-width="3" stroke-linecap="round"/>'],
    ['text-markdown', 'MD', '#3A6EA5', '<path d="M 40 75 L 40 51 L 52 65 L 64 51 L 64 75 M 78 51 L 78 75 M 71 67 L 78 75 L 85 67" fill="none" stroke="#FCE7A2" stroke-width="3" stroke-linecap="round"/>'],
    ['application-msword', 'DOC', '#2474D4', '<path d="M 42 52 L 86 52 M 42 64 L 86 64 M 42 76 L 72 76" stroke="#7CC8FF" stroke-width="3.2" stroke-linecap="round"/>'],
    ['application-vnd.ms-excel', 'XLS', '#22A858', '<rect x="42" y="48" width="44" height="30" fill="none" stroke="#5CE08C" stroke-width="2.4"/><path d="M 42 63 L 86 63 M 64 48 L 64 78" stroke="#5CE08C" stroke-width="2"/>'],
    ['application-vnd.ms-powerpoint', 'PPT', '#E8651A', '<rect x="40" y="48" width="48" height="30" fill="none" stroke="#FFB84D" stroke-width="2.4"/><path d="M 48 70 L 58 58 L 68 65 L 80 53" fill="none" stroke="#F58529" stroke-width="3"/>'],
    ['image-x-generic', 'IMG', '#2496E6', '<rect x="40" y="48" width="48" height="30" fill="#183A5E" stroke="#7CC8FF" stroke-width="2"/><path d="M 44 76 L 56 59 L 66 69 L 74 61 L 84 76 Z" fill="#4CE083"/><circle cx="76" cy="56" r="3" fill="#FFE066"/>'],
    ['video-x-generic', 'VID', '#D12D42', '<circle cx="64" cy="63" r="15" fill="#D12D42"/><polygon points="59,55 74,63 59,71" fill="#FFFFFF"/>'],
    ['audio-x-generic', 'AUD', '#22A858', '<path d="M 52 75 L 52 51 L 76 47 L 76 71" fill="none" stroke="#FCE7A2" stroke-width="3"/><circle cx="48" cy="75" r="4.5" fill="#5CE08C"/><circle cx="72" cy="71" r="4.5" fill="#5CE08C"/>'],
    ['application-x-archive', 'ZIP', '#B88928', '<rect x="44" y="47" width="40" height="32" fill="#28384D" stroke="#FCE7A2" stroke-width="2"/><line x1="64" y1="47" x2="64" y2="79" stroke="#FCE7A2" stroke-width="3.5" stroke-dasharray="4 3"/>'],
    ['application-x-cd-image', 'ISO', '#2E80D8', '<circle cx="64" cy="63" r="16" fill="#263B54" stroke="#7CC8FF" stroke-width="2.4"/><circle cx="64" cy="63" r="5" fill="#0B131E" stroke="#FCE7A2" stroke-width="1.8"/>'],
    ['application-x-ms-dos-executable', 'EXE', '#2496E6', '<rect x="45" y="48" width="17" height="14" fill="#38BDF8"/><rect x="66" y="48" width="17" height="14" fill="#60A5FA"/><rect x="45" y="65" width="17" height="14" fill="#2563EB"/><rect x="66" y="65" width="17" height="14" fill="#38BDF8"/>'],
    ['application-x-executable', 'BIN', '#22A858', '<circle cx="64" cy="63" r="14" fill="none" stroke="#5CE08C" stroke-width="3.4" stroke-dasharray="6 4"/><circle cx="64" cy="63" r="5.5" fill="#FCE7A2"/>'],
    ['application-x-desktop', 'APP', '#2E80D8', '<polygon points="64,46 82,63 64,80 46,63" fill="#2496E6" stroke="#FCE7A2" stroke-width="2"/>'],
    ['text-x-script', 'SH', '#22A858', '<path d="M 44 53 L 56 63 L 44 73 M 60 73 L 80 73" fill="none" stroke="#5CE08C" stroke-width="3.4" stroke-linecap="round"/>'],
    ['text-x-python', 'PY', '#3776AB', '<circle cx="57" cy="58" r="8" fill="#3776AB"/><circle cx="71" cy="68" r="8" fill="#FFD43B"/>'],
    ['application-javascript', 'JS', '#C99A1C', '<path d="M 52 51 L 40 63 L 52 75 M 76 51 L 88 63 L 76 75" fill="none" stroke="#FCE7A2" stroke-width="3.4" stroke-linecap="round"/>'],
    ['text-html', 'HTML', '#E8651A', '<path d="M 48 51 L 38 63 L 48 75 M 80 51 L 90 63 L 80 75 M 68 49 L 60 77" fill="none" stroke="#FFB84D" stroke-width="3" stroke-linecap="round"/>'],
    ['application-json', 'JSON', '#B88928', '<text x="64" y="71" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-size="24" font-weight="800" fill="#FCE7A2">{ }</text>'],
    ['application-vnd.sqlite3', 'SQL', '#2E80D8', '<ellipse cx="64" cy="52" rx="18" ry="6" fill="#2496E6" stroke="#DCEEFF" stroke-width="2"/><path d="M 46 52 L 46 74 A 18 6 0 0 0 82 74 L 82 52" fill="none" stroke="#7CC8FF" stroke-width="2.2"/>'],
    ['application-x-pem-key', 'KEY', '#D12D42', '<circle cx="52" cy="63" r="9" fill="none" stroke="#FCE7A2" stroke-width="3"/><path d="M 61 63 L 84 63 M 76 63 L 76 71 M 82 63 L 82 69" stroke="#FCE7A2" stroke-width="3"/>'],
    ['font-x-generic', 'FONT', '#4B6584', '<text x="64" y="73" text-anchor="middle" font-family="serif" font-size="30" font-weight="700" fill="#FFFFFF">Aa</text>'],
    ['application-x-bittorrent', 'TOR', '#22A858', '<path d="M 64 48 L 64 77 M 52 65 L 64 77 L 76 65" fill="none" stroke="#5CE08C" stroke-width="3.6" stroke-linecap="round"/>'],
    ['application-x-blender', '3D', '#E8651A', '<polygon points="64,46 82,56 82,74 64,84 46,74 46,56" fill="none" stroke="#FFB84D" stroke-width="2.6"/>'],
  ];

  for (const [name, badge, color, glyph] of specs) {
    const uid = 'm' + name.replace(/[^a-z0-9]/gi, '').slice(0, 8);
    mimes[name] = makeDossierMimeSvg(uid, glyph, badge, color);
  }
  return mimes;
}

/** Build Crisp NATO HUD System Tray / Status Icons */
function buildStatusIcons(): Record<string, string> {
  const status: Record<string, string> = {};
  status['audio-volume-high'] = makeStatusSvg(
    'svh',
    `<path d="M 10 24 L 22 24 L 36 12 L 36 52 L 22 40 L 10 40 Z" fill="#DCE8F8"/>
     <path d="M 43 22 C 50 28 50 36 43 42 M 50 15 C 60 24 60 40 50 49" fill="none" stroke="#6DD5FF" stroke-width="3.8" stroke-linecap="round"/>`
  );
  status['audio-volume-muted'] = makeStatusSvg(
    'svm',
    `<path d="M 10 24 L 22 24 L 36 12 L 36 52 L 22 40 L 10 40 Z" fill="#7D8FA8"/>
     <path d="M 44 24 L 56 40 M 56 24 L 44 40" stroke="#F55B6C" stroke-width="4.2" stroke-linecap="round"/>`
  );
  status['microphone-sensitivity-high'] = makeStatusSvg(
    'smic',
    `<rect x="24" y="10" width="16" height="28" rx="8" fill="#6DD5FF"/>
     <path d="M 16 32 A 16 16 0 0 0 48 32 M 32 48 L 32 56 M 22 56 L 42 56" fill="none" stroke="#FCE7A2" stroke-width="3.6" stroke-linecap="round"/>`
  );
  status['network-wireless-connected-100'] = makeStatusSvg(
    'swifi',
    `<path d="M 8 24 C 22 10 42 10 56 24" fill="none" stroke="#6DD5FF" stroke-width="4.2" stroke-linecap="round"/>
     <path d="M 16 34 C 25 25 39 25 48 34" fill="none" stroke="#DCE8F8" stroke-width="4.2" stroke-linecap="round"/>
     <path d="M 24 44 C 29 39 35 39 40 44" fill="none" stroke="#FCE7A2" stroke-width="4.2" stroke-linecap="round"/>
     <circle cx="32" cy="52" r="4.5" fill="#4CE083"/>`
  );
  status['network-wired-activated'] = makeStatusSvg(
    'seth',
    `<rect x="10" y="12" width="44" height="30" rx="4" fill="#2B3824" stroke="#A8C977" stroke-width="3.5"/>
     <path d="M 22 20 L 22 32 M 32 20 L 32 32 M 42 20 L 42 32 M 24 42 L 24 54 L 40 54 L 40 42" fill="none" stroke="#F2D98D" stroke-width="3.5"/>`
  );
  status['network-vpn'] = makeStatusSvg(
    'svpn',
    `<path d="M 32 8 L 54 16 L 50 40 C 48 50 40 56 32 59 C 24 56 16 50 14 40 L 10 16 Z" fill="#3B4D2F" stroke="#F2D98D" stroke-width="3.4"/>
     <path d="M 24 34 L 30 40 L 42 26" fill="none" stroke="#62E088" stroke-width="4.2" stroke-linecap="round"/>`
  );
  status['battery-full'] = makeStatusSvg(
    'sbat',
    `<rect x="8" y="18" width="44" height="28" rx="4" fill="#253020" stroke="#EFEAD6" stroke-width="3.4"/>
     <rect x="52" y="25" width="6" height="14" rx="1.5" fill="#EFEAD6"/>
     <rect x="14" y="24" width="32" height="16" rx="2" fill="#62E088"/>`
  );
  status['battery-charging'] = makeStatusSvg(
    'sbatc',
    `<rect x="8" y="18" width="44" height="28" rx="4" fill="#253020" stroke="#EFEAD6" stroke-width="3.4"/>
     <rect x="52" y="25" width="6" height="14" rx="1.5" fill="#EFEAD6"/>
     <polygon points="34,20 22,34 30,34 26,44 38,30 30,30" fill="#F2D98D"/>`
  );
  status['brightness-high'] = makeStatusSvg(
    'sbri',
    `<circle cx="32" cy="32" r="11" fill="#F2D98D"/>
     <path d="M 32 6 L 32 14 M 32 50 L 32 58 M 6 32 L 14 32 M 50 32 L 58 32 M 14 14 L 20 20 M 44 44 L 50 50 M 50 14 L 44 20 M 20 44 L 14 50" stroke="#EFEAD6" stroke-width="3.5" stroke-linecap="round"/>`
  );
  status['preferences-system-bluetooth'] = makeStatusSvg(
    'sbt',
    `<path d="M 20 20 L 44 44 L 32 56 L 32 8 L 44 20 L 20 44" fill="none" stroke="#A8C977" stroke-width="4.2" stroke-linejoin="round" stroke-linecap="round"/>`
  );
  status['notifications'] = makeStatusSvg(
    'snot',
    `<path d="M 32 10 C 20 10 16 20 16 32 L 10 46 L 54 46 L 48 32 C 48 20 44 10 32 10 Z" fill="#324129" stroke="#F2D98D" stroke-width="3.5"/>
     <path d="M 25 50 A 7 7 0 0 0 39 50" fill="none" stroke="#EFEAD6" stroke-width="3.5"/>`
  );
  status['klipper'] = makeStatusSvg(
    'sklip',
    `<rect x="14" y="14" width="36" height="44" rx="4" fill="#2B3824" stroke="#EFEAD6" stroke-width="3.2"/>
     <rect x="22" y="8" width="20" height="8" rx="2" fill="#D4AE54"/>
     <path d="M 22 28 L 42 28 M 22 38 L 42 38 M 22 48 L 34 48" stroke="#A8C977" stroke-width="3.2" stroke-linecap="round"/>`
  );
  status['device-notifier'] = makeStatusSvg(
    'sdev',
    `<rect x="20" y="24" width="24" height="30" rx="3" fill="#4B5D38" stroke="#F2D98D" stroke-width="3.2"/>
     <rect x="24" y="10" width="16" height="14" fill="#EFEAD6"/>`
  );
  status['update-high'] = makeStatusSvg(
    'supd',
    `<circle cx="32" cy="32" r="22" fill="#2B3824" stroke="#A8C977" stroke-width="3.4"/>
     <path d="M 32 44 L 32 20 M 22 30 L 32 20 L 42 30" fill="none" stroke="#FCE7A2" stroke-width="4.2" stroke-linecap="round"/>`
  );
  status['media-playback-playing'] = makeStatusSvg(
    'smed',
    `<circle cx="32" cy="32" r="22" fill="#2B3824" stroke="#D4AE54" stroke-width="3.2"/>
     <polygon points="26,20 46,32 26,44" fill="#FCE7A2"/>`
  );
  status['plasmavault'] = makeStatusSvg(
    'svlt',
    `<path d="M 20 28 L 20 20 C 20 12 44 12 44 20 L 44 28" fill="none" stroke="#EFEAD6" stroke-width="3.8"/>
     <rect x="14" y="28" width="36" height="28" rx="3" fill="#4A5E37" stroke="#FCE7A2" stroke-width="3.4"/>
     <circle cx="32" cy="42" r="4" fill="#FCE7A2"/>`
  );
  status['kdeconnect-tray'] = makeStatusSvg(
    'skct',
    `<rect x="18" y="8" width="28" height="48" rx="5" fill="#2B3824" stroke="#A8C977" stroke-width="3.4"/>
     <circle cx="32" cy="48" r="3" fill="#FCE7A2"/>`
  );
  status['input-keyboard'] = makeStatusSvg(
    'skb',
    `<rect x="8" y="18" width="48" height="28" rx="4" fill="#2B3824" stroke="#EFEAD6" stroke-width="3.2"/>
     <path d="M 16 28 L 48 28 M 20 38 L 44 38" stroke="#D4AE54" stroke-width="3.5" stroke-linecap="round"/>`
  );
  status['mockingbird-tray'] = makeStatusSvg(
    'smbt',
    `<rect x="10" y="12" width="20" height="18" rx="2" fill="#38BDF8"/>
     <rect x="34" y="12" width="20" height="18" rx="2" fill="#60A5FA"/>
     <rect x="10" y="34" width="20" height="18" rx="2" fill="#2563EB"/>
     <rect x="34" y="34" width="20" height="18" rx="2" fill="#38BDF8"/>`
  );
  status['steam_tray_mono'] = makeStatusSvg(
    'sstm',
    `<circle cx="32" cy="32" r="22" fill="#38492C" stroke="#EFEAD6" stroke-width="3"/>
     <circle cx="39" cy="25" r="7" fill="none" stroke="#FFFFFF" stroke-width="3.2"/>
     <line x1="17" y1="36" x2="33" y2="31" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round"/>`
  );
  status['discord-tray'] = makeStatusSvg(
    'sdsc',
    `<rect x="12" y="16" width="40" height="32" rx="8" fill="#5865F2" stroke="#EFEAD6" stroke-width="2.5"/>
     <circle cx="25" cy="32" r="4" fill="#FFFFFF"/>
     <circle cx="39" cy="32" r="4" fill="#FFFFFF"/>`
  );
  status['obs-tray'] = makeStatusSvg(
    'sobs',
    `<circle cx="32" cy="32" r="22" fill="#2B3824" stroke="#EFEAD6" stroke-width="3.2"/>
     <circle cx="32" cy="32" r="9" fill="#F55B6C"/>`
  );
  status['weather-clear'] = status['brightness-high'];
  status['system-shutdown'] = makeStatusSvg(
    'spwr',
    `<path d="M 20 18 A 20 20 0 1 0 44 18" fill="none" stroke="#F55B6C" stroke-width="4.6" stroke-linecap="round"/>
     <line x1="32" y1="8" x2="32" y2="30" stroke="#FCE7A2" stroke-width="4.6" stroke-linecap="round"/>`
  );

  return status;
}

const APP_ALIASES: Record<string, string[]> = {
  'nato-vanguard-logo': [
    'distributor-logo',
    'start-here',
    'start-here-kde',
    'start-here-kde-plasma',
    'nix-snowflake',
    'nato-logo',
  ],
  'nato-vanguard-sync': ['british-vanguard-sync'],
  'application-menu': ['view-app-grid-symbolic', 'applications-other', 'applications-all'],
  dolphin: ['org.kde.dolphin', 'system-file-manager', 'file-manager', 'nautilus', 'thunar', 'nemo'],
  konsole: ['org.kde.konsole', 'utilities-terminal', 'terminal', 'alacritty', 'kitty', 'wezterm', 'foot'],
  systemsettings: ['org.kde.systemsettings', 'preferences-system', 'gnome-control-center', 'settings'],
  firefox: ['firefox-esr', 'org.mozilla.firefox', 'web-browser', 'internet-web-browser'],
  'google-chrome': ['chromium', 'chromium-browser', 'vivaldi', 'microsoft-edge'],
  'brave-browser': ['brave', 'brave-desktop'],
  aegis: ['aegis-browser', 'goshawk-aegis'],
  steam: ['steam-native', 'com.valvesoftware.Steam', 'steam_icon_0'],
  'input-gaming': ['applications-games', 'heroic', 'bottles', 'retroarch'],
  lutris: ['net.lutris.Lutris'],
  'nvidia-settings': ['gpu-viewer', 'corectrl', 'lact'],
  code: ['visual-studio-code', 'code-oss', 'com.visualstudio.code', 'vscodium', 'sublime-text'],
  discord: ['com.discordapp.Discord', 'vesktop', 'armcord', 'webcord'],
  telegram: ['org.telegram.desktop', 'telegram-desktop', 'signal-desktop', 'element'],
  spotify: ['com.spotify.Client', 'spotify-client', 'rhythmbox', 'elisa', 'audacious'],
  lyrebird: ['goshawk-lyrebird'],
  raven: ['goshawk-raven', 'mpv', 'io.mpv.Mpv', 'haruna', 'celluloid'],
  vlc: ['org.videolan.VLC', 'multimedia-video-player'],
  'obs-studio': ['com.obsproject.Studio', 'obs'],
  blender: ['org.blender.Blender'],
  gimp: ['org.gimp.GIMP', 'krita', 'org.kde.krita', 'inkscape', 'org.inkscape.Inkscape'],
  obsidian: ['md.obsidian.Obsidian', 'logseq', 'joplin'],
  kate: ['org.kde.kate', 'org.kde.kwrite', 'kwrite', 'accessories-text-editor'],
  bitwarden: ['com.bitwarden.desktop', 'keepassxc', 'org.keepassxc.KeePassXC'],
  'plasma-firewall': ['gufw', 'firewall-config', 'security-high'],
  'plasma-systemmonitor': ['org.kde.plasma-systemmonitor', 'ksysguard', 'utilities-system-monitor', 'btop', 'htop'],
  discover: ['org.kde.discover', 'system-software-install', 'pamac-manager', 'octopi'],
  condor: ['goshawk-condor', 'goshawk-store'],
  mockingbird: ['virt-manager', 'virtualbox', 'vmware-workstation', 'mockingbird-windows-start'],
  spectacle: ['org.kde.spectacle', 'flameshot', 'accessories-screenshot'],
  gwenview: ['org.kde.gwenview', 'eog', 'loupe', 'image-viewer'],
  thunderbird: ['org.mozilla.Thunderbird', 'internet-mail', 'kmail'],
  ark: ['org.kde.ark', 'file-roller', 'utilities-file-archiver'],
  'accessories-calculator': ['org.kde.kcalc', 'kcalc', 'gnome-calculator'],
  'libreoffice-writer': ['libreoffice-startcenter', 'org.libreoffice.LibreOffice.writer'],
  'libreoffice-calc': ['org.libreoffice.LibreOffice.calc'],
  'libreoffice-impress': ['org.libreoffice.LibreOffice.impress'],
  okular: ['org.kde.okular', 'evince', 'document-viewer'],
  kinfocenter: ['org.kde.kinfocenter', 'hwinfo'],
  kdeconnect: ['org.kde.kdeconnect', 'kdeconnect-app'],
  timeshift: ['timeshift-gtk', 'btrfs-assistant'],
  partitionmanager: ['org.kde.partitionmanager', 'gparted'],
  kwalletmanager: ['org.kde.kwalletmanager'],
  'merlin-assistant': ['merlin'],
};

const PLACE_ALIASES: Record<string, string[]> = {
  folder: ['inode-directory', 'folder-blue', 'folder-green', 'folder-grey', 'folder-open', 'document-open'],
  'user-home': ['folder-home', 'go-home'],
  'folder-downloads': ['folder-download'],
  'folder-documents': ['folder-txt', 'folder-text'],
  'folder-pictures': ['folder-images', 'folder-image'],
  'folder-music': ['folder-sound', 'folder-audio'],
  'folder-videos': ['folder-video', 'folder-movies'],
  'folder-development': ['folder-code', 'folder-git', 'folder-projects'],
  'user-desktop': ['desktop'],
  'user-trash': ['trash-empty', 'emptytrash'],
  'user-trash-full': ['trash-full', 'user-trash-full-symbolic'],
};

function buildIndexTheme(): string {
  return `[Icon Theme]
Name=NATO Vanguard
Comment=NATO Vanguard Allied Tactical Icon Theme for KDE Plasma 6 — Clear, Recognizable App Icons in Woodland Camo Olive, Coyote Tan & Brass Armor
Inherits=breeze-dark,breeze,hicolor
Example=folder
FollowsColorScheme=false
Directories=scalable/apps,scalable/places,scalable/devices,scalable/mimetypes,scalable/categories,preferences/32,status/22

[scalable/apps]
Size=128
MinSize=16
MaxSize=512
Context=Applications
Type=Scalable

[scalable/places]
Size=128
MinSize=16
MaxSize=512
Context=Places
Type=Scalable

[scalable/devices]
Size=128
MinSize=16
MaxSize=512
Context=Devices
Type=Scalable

[scalable/mimetypes]
Size=128
MinSize=16
MaxSize=512
Context=MimeTypes
Type=Scalable

[scalable/categories]
Size=128
MinSize=16
MaxSize=512
Context=Categories
Type=Scalable

[preferences/32]
Size=32
MinSize=16
MaxSize=128
Context=Categories
Type=Scalable

[status/22]
Size=22
MinSize=16
MaxSize=64
Context=Status
Type=Scalable
`;
}

const VANGUARD_SYNC_DESKTOP = `[Desktop Entry]
Type=Application
Name=Sync NATO Vanguard Icons
GenericName=NATO Vanguard Icon Synchroniser
Comment=Scan installed apps, Flatpaks & KDE tray icons and generate matching NATO Vanguard tactical icons
Exec=sh -c 'OUT="$((command -v nato-vanguard-sync || echo "$HOME/.local/bin/nato-vanguard-sync") 2>/dev/null)"; if [ -x "$OUT" ]; then MSG="$("$OUT" --quiet 2>&1)"; else MSG="nato-vanguard-sync not found"; fi; command -v notify-send >/dev/null 2>&1 && notify-send -i nato-vanguard-sync "NATO Vanguard Icon Sync" "$MSG" || echo "$MSG"'
Icon=nato-vanguard-sync
Terminal=false
Categories=Settings;System;Utility;
Keywords=icon;theme;nato;vanguard;sync;plasma;kde;
`;

function buildStandaloneSyncInstaller(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_MODE=0
[[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]] && SYSTEM_MODE=1

if [[ "\${SYSTEM_MODE}" -eq 1 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  echo "==> Installing Sync NATO Vanguard Icons system-wide..."
  \${SUDO} mkdir -p /usr/local/bin /usr/share/applications
  \${SUDO} install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" /usr/local/bin/nato-vanguard-sync
  \${SUDO} ln -sf /usr/local/bin/nato-vanguard-sync /usr/local/bin/british-vanguard-sync
  \${SUDO} install -m 0644 "\${SCRIPT_DIR}/nato-vanguard-sync.desktop" /usr/share/applications/nato-vanguard-sync.desktop
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
  if [[ -d /usr/share/icons/${VANGUARD_ICON_THEME_NAME} || -d "\${HOME}/.local/share/icons/${VANGUARD_ICON_THEME_NAME}" ]]; then
    command -v python3 >/dev/null 2>&1 && \${SUDO} /usr/local/bin/nato-vanguard-sync || true
  fi
else
  DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
  echo "==> Installing Sync NATO Vanguard Icons for current user..."
  mkdir -p "\${HOME}/.local/bin" "\${DATA_DIR}/applications"
  install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" "\${HOME}/.local/bin/nato-vanguard-sync"
  ln -sf "\${HOME}/.local/bin/nato-vanguard-sync" "\${HOME}/.local/bin/british-vanguard-sync"
  install -m 0644 "\${SCRIPT_DIR}/nato-vanguard-sync.desktop" "\${DATA_DIR}/applications/nato-vanguard-sync.desktop"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${DATA_DIR}/applications" >/dev/null 2>&1 || true
  if [[ -d "\${DATA_DIR}/icons/${VANGUARD_ICON_THEME_NAME}" || -d /usr/share/icons/${VANGUARD_ICON_THEME_NAME} ]]; then
    command -v python3 >/dev/null 2>&1 && "\${HOME}/.local/bin/nato-vanguard-sync" || true
  fi
fi

command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! Click 'Sync NATO Vanguard Icons' in your Application Menu anytime after installing new apps."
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
  TARGET="/usr/share/icons/${VANGUARD_ICON_THEME_NAME}"
  echo "==> Installing NATO Vanguard Icon Pack system-wide to \${TARGET}..."
  \${SUDO} mkdir -p /usr/share/icons /usr/local/bin /usr/share/applications
  \${SUDO} rm -rf "\${TARGET}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/${VANGUARD_ICON_THEME_NAME}" "\${TARGET}"
  \${SUDO} chmod -R a+rX "\${TARGET}"
  if [[ -f "\${SCRIPT_DIR}/vanguard-icon-sync.py" ]]; then
    \${SUDO} install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" /usr/local/bin/nato-vanguard-sync
    \${SUDO} ln -sf /usr/local/bin/nato-vanguard-sync /usr/local/bin/british-vanguard-sync
    \${SUDO} tee /usr/share/applications/nato-vanguard-sync.desktop >/dev/null <<'NVSYNC'
${VANGUARD_SYNC_DESKTOP}NVSYNC
    \${SUDO} chmod 644 /usr/share/applications/nato-vanguard-sync.desktop
    command -v python3 >/dev/null 2>&1 && \${SUDO} /usr/local/bin/nato-vanguard-sync --theme-dir "\${TARGET}" || true
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
else
  DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
  TARGET="\${DATA_DIR}/icons/${VANGUARD_ICON_THEME_NAME}"
  echo "==> Installing NATO Vanguard Icon Pack to \${TARGET}..."
  mkdir -p "\${DATA_DIR}/icons" "\${DATA_DIR}/applications" "\${HOME}/.local/bin"
  rm -rf "\${TARGET}"
  cp -a "\${SCRIPT_DIR}/${VANGUARD_ICON_THEME_NAME}" "\${TARGET}"
  if [[ -f "\${SCRIPT_DIR}/vanguard-icon-sync.py" ]]; then
    install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" "\${HOME}/.local/bin/nato-vanguard-sync"
    ln -sf "\${HOME}/.local/bin/nato-vanguard-sync" "\${HOME}/.local/bin/british-vanguard-sync"
    cat <<'NVSYNC' > "\${DATA_DIR}/applications/nato-vanguard-sync.desktop"
${VANGUARD_SYNC_DESKTOP}NVSYNC
    chmod 644 "\${DATA_DIR}/applications/nato-vanguard-sync.desktop"
    command -v python3 >/dev/null 2>&1 && "\${HOME}/.local/bin/nato-vanguard-sync" --theme-dir "\${TARGET}" || true
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${DATA_DIR}/applications" >/dev/null 2>&1 || true
fi

KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
  if [[ -x "\${pci}" ]]; then
    "\${pci}" "${VANGUARD_ICON_THEME_NAME}" >/dev/null 2>&1 && break || true
  fi
done
[[ -n "\${KWRITE}" ]] && "\${KWRITE}" --file kdeglobals --group Icons --key Theme "${VANGUARD_ICON_THEME_NAME}" || true
rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! NATO Vanguard icons & 'Sync NATO Vanguard Icons' app are active."
`;
}

export function generateAndPackVanguardIcons(rootDir = process.cwd()): {
  themeDir: string;
  archivePath: string;
  iconCount: number;
  aliasCount: number;
} {
  const themeDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'icons', VANGUARD_ICON_THEME_NAME);
  const legacyThemeDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'icons', 'British-Vanguard');
  const previewDir = path.resolve(rootDir, 'public', 'nato-vanguard-preview');

  fs.rmSync(themeDir, { recursive: true, force: true });
  fs.rmSync(legacyThemeDir, { recursive: true, force: true });

  for (const sub of [
    'scalable/apps',
    'scalable/places',
    'scalable/devices',
    'scalable/mimetypes',
    'scalable/categories',
    'preferences/32',
    'status/22',
  ]) {
    fs.mkdirSync(path.join(themeDir, sub), { recursive: true });
  }
  for (const cat of ['apps', 'places', 'devices', 'mimetypes', 'status']) {
    fs.mkdirSync(path.join(previewDir, cat), { recursive: true });
  }

  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildIndexTheme(), 'utf8');

  const apps = buildAppIcons();
  const places = buildPlaceIcons();
  const devices = buildDeviceIcons();
  const mimetypes = buildMimetypeIcons();
  const status = buildStatusIcons();

  let iconCount = 0;
  let aliasCount = 0;

  const writeSet = (
    set: Record<string, string>,
    relSub: string,
    previewSub: string,
    aliases?: Record<string, string[]>
  ) => {
    const dest = path.join(themeDir, relSub);
    const pDest = path.join(previewDir, previewSub);
    for (const [name, svg] of Object.entries(set)) {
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
  writeSet(status, 'status/22', 'status');

  // Top-level start-button convenience copy for LookAndFeel Splash & SDDM
  fs.writeFileSync(path.join(themeDir, 'start-button.svg'), apps['nato-vanguard-logo'], 'utf8');

  // Keep apexos/airootfs copy of nato-vanguard-sync binary + desktop entry in sync
  const syncSrc = path.resolve(rootDir, 'scripts', 'vanguard-icon-sync.py');
  if (fs.existsSync(syncSrc)) {
    const aiBinDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'local', 'bin');
    const aiAppsDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'applications');
    fs.mkdirSync(aiBinDir, { recursive: true });
    fs.mkdirSync(aiAppsDir, { recursive: true });
    fs.rmSync(path.join(aiBinDir, 'british-vanguard-sync'), { force: true });
    fs.rmSync(path.join(aiAppsDir, 'british-vanguard-sync.desktop'), { force: true });
    fs.copyFileSync(syncSrc, path.join(aiBinDir, 'nato-vanguard-sync'));
    fs.chmodSync(path.join(aiBinDir, 'nato-vanguard-sync'), 0o755);
    fs.writeFileSync(path.join(aiAppsDir, 'nato-vanguard-sync.desktop'), VANGUARD_SYNC_DESKTOP, { mode: 0o644 });
  }

  // Pack standalone nato-vanguard-icons.tar.gz
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nato-vanguard-icons-'));
  const stagePkg = path.join(stageRoot, 'nato-vanguard-icons');
  fs.mkdirSync(stagePkg, { recursive: true });
  execFileSync('cp', ['-a', themeDir, path.join(stagePkg, VANGUARD_ICON_THEME_NAME)]);
  if (fs.existsSync(syncSrc)) {
    fs.copyFileSync(syncSrc, path.join(stagePkg, 'vanguard-icon-sync.py'));
    fs.chmodSync(path.join(stagePkg, 'vanguard-icon-sync.py'), 0o755);
  }
  const instPath = path.join(stagePkg, 'install-nato-vanguard-icons.sh');
  fs.writeFileSync(instPath, buildStandaloneIconInstaller(), { mode: 0o755 });

  const archivePath = path.resolve(rootDir, 'public', 'nato-vanguard-icons.tar.gz');
  execFileSync('tar', ['-czf', archivePath, '-C', stageRoot, 'nato-vanguard-icons']);
  fs.rmSync(stageRoot, { recursive: true, force: true });

  // Also pack lightweight standalone nato-vanguard-sync.tar.gz ("Sync NATO Vanguard Icons" app)
  if (fs.existsSync(syncSrc)) {
    const syncStage = fs.mkdtempSync(path.join(os.tmpdir(), 'nato-vanguard-sync-'));
    const syncPkg = path.join(syncStage, 'nato-vanguard-sync');
    fs.mkdirSync(syncPkg, { recursive: true });
    fs.copyFileSync(syncSrc, path.join(syncPkg, 'vanguard-icon-sync.py'));
    fs.chmodSync(path.join(syncPkg, 'vanguard-icon-sync.py'), 0o755);
    fs.writeFileSync(path.join(syncPkg, 'nato-vanguard-sync.desktop'), VANGUARD_SYNC_DESKTOP, { mode: 0o644 });
    fs.writeFileSync(path.join(syncPkg, 'install-nato-vanguard-sync.sh'), buildStandaloneSyncInstaller(), { mode: 0o755 });
    const syncArchive = path.resolve(rootDir, 'public', 'nato-vanguard-sync.tar.gz');
    execFileSync('tar', ['-czf', syncArchive, '-C', syncStage, 'nato-vanguard-sync']);
    fs.rmSync(syncStage, { recursive: true, force: true });
    const syncKb = (fs.statSync(syncArchive).size / 1024).toFixed(1);
    console.log(`[NatoVanguardSync] Built Sync NATO Vanguard Icons app -> ${syncArchive} (${syncKb} KB)`);
  }

  const kb = (fs.statSync(archivePath).size / 1024).toFixed(1);
  console.log(
    `[NatoVanguardIcons] Built ${iconCount} handcrafted SVGs + ${aliasCount} aliases -> ${archivePath} (${kb} KB)`
  );
  return { themeDir, archivePath, iconCount, aliasCount };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateAndPackVanguardIcons(process.cwd());
}
