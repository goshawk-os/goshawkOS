import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { buildTrayStatusIcons, TRAY_STATUS_ALIASES } from './prism-tray-icons.ts';
import {
  buildExtraDeviceIcons,
  EXTRA_DEVICE_ALIASES,
  buildMimeTypeIcons,
  MIMETYPE_ALIASES,
} from './prism-extra-icons.ts';
import { buildSystemSettingsIcons, SYSTEM_SETTINGS_ALIASES } from './prism-settings-icons.ts';

const THEME_NAME = 'Goshawk-Prism';

/**
 * Shared SVG <defs> implementing the Goshawk Prism frosted translucent glass +
 * electric blue-to-emerald neon rim aesthetic with ZERO background tiles.
 * Uses pure-vector layered strokes for neon glow so QtSvg (KDE Plasma 6 / Dolphin)
 * and all web browsers render identical luminous bloom at any size.
 */
function sharedDefs(idPrefix: string): string {
  return `<defs>
  <linearGradient id="${idPrefix}-neon" x1="8%" y1="92%" x2="92%" y2="8%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="48%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-neon-h" x1="0%" y1="50%" x2="100%" y2="50%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="52%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-neon-v" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#34FBA8"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#1E82FF"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-glass" x1="12%" y1="6%" x2="88%" y2="94%">
    <stop offset="0%" stop-color="#D6EEFF" stop-opacity="0.54"/>
    <stop offset="35%" stop-color="#7EA6C8" stop-opacity="0.34"/>
    <stop offset="72%" stop-color="#35526E" stop-opacity="0.46"/>
    <stop offset="100%" stop-color="#16283B" stop-opacity="0.68"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-glass-deep" x1="10%" y1="8%" x2="90%" y2="92%">
    <stop offset="0%" stop-color="#8AB4D8" stop-opacity="0.48"/>
    <stop offset="50%" stop-color="#314B66" stop-opacity="0.62"/>
    <stop offset="100%" stop-color="#0F1E2E" stop-opacity="0.82"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-glass-bevel" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#EBF8FF" stop-opacity="0.92"/>
    <stop offset="42%" stop-color="#88C6EE" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="#22D3EE" stop-opacity="0.65"/>
  </linearGradient>
  <linearGradient id="${idPrefix}-sheen" x1="0%" y1="0%" x2="65%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.48"/>
    <stop offset="45%" stop-color="#C2E9FF" stop-opacity="0.14"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="${idPrefix}-ambient" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#00DCFF" stop-opacity="0.24"/>
    <stop offset="55%" stop-color="#1E82FF" stop-opacity="0.09"/>
    <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
  </radialGradient>
</defs>`;
}

/** Render a path/shape with triple-layer QtSvg-safe neon blue-to-mint glow */
function neonPath(d: string, idPrefix: string, w = 2.6, grad: 'neon' | 'neon-h' | 'neon-v' = 'neon', fill = 'none'): string {
  const g = `url(#${idPrefix}-${grad})`;
  const outer = (w * 3.8).toFixed(1);
  const mid = (w * 2.1).toFixed(1);
  const core = Math.max(0.85, w * 0.36).toFixed(2);
  return [
    `<path d="${d}" fill="${fill}" stroke="${g}" stroke-width="${outer}" stroke-opacity="0.15" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${mid}" stroke-opacity="0.34" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="#E4FFFF" stroke-width="${core}" stroke-opacity="0.88" stroke-linecap="round" stroke-linejoin="round"/>`,
  ].join('\n  ');
}

function neonCircle(cx: number, cy: number, r: number, idPrefix: string, w = 2.6, fill = 'none'): string {
  const g = `url(#${idPrefix}-neon)`;
  const outer = (w * 3.8).toFixed(1);
  const mid = (w * 2.1).toFixed(1);
  const core = Math.max(0.85, w * 0.36).toFixed(2);
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${g}" stroke-width="${outer}" stroke-opacity="0.15"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${mid}" stroke-opacity="0.34"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E4FFFF" stroke-width="${core}" stroke-opacity="0.88"/>`,
  ].join('\n  ');
}

function wrapSvg(idPrefix: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
${sharedDefs(idPrefix)}
  ${body}
</svg>
`;
}

/** Shared translucent frosted-glass folder shell with glowing neon top ridge + optional center glyph */
function makeFolderSvg(id: string, glyph = ''): string {
  const backShell = `M 14 34 C 14 26 20 22 28 22 L 49 22 C 54 22 57 25 60 29 L 65 35 L 104 35 C 111 35 116 40 116 47 L 116 96 C 116 103 111 108 104 108 L 24 108 C 18 108 14 103 14 96 Z`;
  const innerSheet = `M 23 39 L 105 39 C 107 39 109 41 109 43 L 109 50 L 19 50 L 19 43 C 19 41 21 39 23 39 Z`;
  const frontFlap = `M 12 52 C 12 46 17 42 23 42 L 105 42 C 112 42 117 47 116 54 L 112 100 C 111 106 106 110 100 110 L 24 110 C 18 110 13 106 12 100 Z`;
  const neonLip = `M 17 45 L 111 45`;
  const frontOutline = `M 16 46 C 17 43 20 42 23 42 L 105 42 C 112 42 117 47 116 54 L 112 100 C 111 106 106 110 100 110 L 24 110 C 18 110 13 106 12 100 L 12 52 C 12 49 14 47 16 46 Z`;
  const tabNeon = `M 22 24 L 48 24 C 52 24 55 26 58 30 L 63 36 L 105 36`;
  const sheen = `M 16 47 L 108 47 L 106 67 C 80 58 46 62 15 73 Z`;

  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="114" rx="44" ry="6" fill="#040B14" fill-opacity="0.34"/>
  <!-- Frosted glass back plate -->
  <path d="${backShell}" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="1.8"/>
  <!-- Glowing tab ridge -->
  ${neonPath(tabNeon, id, 2.0, 'neon-h')}
  <!-- Translucent inner glass document card -->
  <path d="${innerSheet}" fill="#D6F4FF" fill-opacity="0.22" stroke="#9BE8FF" stroke-opacity="0.45" stroke-width="1.2"/>
  <!-- Frosted front flap -->
  <path d="${frontFlap}" fill="url(#${id}-glass)" stroke="url(#${id}-glass-bevel)" stroke-width="1.6"/>
  <path d="${sheen}" fill="url(#${id}-sheen)"/>
  <!-- Neon rim along front edge -->
  ${neonPath(frontOutline, id, 2.1, 'neon')}
  ${neonPath(neonLip, id, 2.2, 'neon-h')}
  ${glyph}
  `
  );
}

/** Shared translucent frosted-glass 3D drive slab (inspired by the screenshot's frosted GPU shroud + neon fins) */
function makeDriveSvg(id: string, variant: 'hdd' | 'ssd' | 'system' | 'usb' | 'optical' | 'network'): string {
  if (variant === 'usb') {
    return wrapSvg(
      id,
      `
    <ellipse cx="64" cy="116" rx="28" ry="5" fill="#040B14" fill-opacity="0.35"/>
    <!-- Exposed metallic translucent USB plug -->
    <path d="M 46 16 L 82 16 L 82 42 L 46 42 Z" fill="url(#${id}-glass)" stroke="url(#${id}-glass-bevel)" stroke-width="1.8"/>
    <rect x="53" y="23" width="7" height="9" rx="1.5" fill="#0B1929" fill-opacity="0.7" stroke="#6CE8FF" stroke-opacity="0.7"/>
    <rect x="68" y="23" width="7" height="9" rx="1.5" fill="#0B1929" fill-opacity="0.7" stroke="#6CE8FF" stroke-opacity="0.7"/>
    <!-- Frosted translucent polycarbonate USB body -->
    <path d="M 35 42 L 93 42 C 97 42 100 45 100 49 L 100 94 C 100 105 91 113 80 113 L 48 113 C 37 113 28 105 28 94 L 28 49 C 28 45 31 42 35 42 Z" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="1.9"/>
    <path d="M 33 46 L 95 46 L 95 68 C 75 62 52 64 33 74 Z" fill="url(#${id}-sheen)"/>
    <!-- Neon perimeter & internal cooling ribs -->
    ${neonPath('M 35 42 L 93 42 C 97 42 100 45 100 49 L 100 94 C 100 105 91 113 80 113 L 48 113 C 37 113 28 105 28 94 L 28 49 C 28 45 31 42 35 42 Z', id, 2.3)}
    ${neonPath('M 64 56 L 64 96 M 64 56 L 58 63 M 64 56 L 70 63 M 64 82 L 52 74 L 52 67 M 64 76 L 76 68 L 76 63', id, 2.2, 'neon-v')}
    ${neonCircle(52, 65, 3, id, 1.8)}
    ${neonCircle(76, 61, 3, id, 1.8)}
    ${neonCircle(64, 98, 4, id, 1.8)}
    `
    );
  }

  if (variant === 'optical') {
    return wrapSvg(
      id,
      `
    <ellipse cx="64" cy="116" rx="40" ry="5.5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="64" r="48" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="2"/>
    <path d="M 64 16 A 48 48 0 0 1 112 64 L 82 64 A 18 18 0 0 0 64 46 Z" fill="url(#${id}-sheen)"/>
    <path d="M 16 64 A 48 48 0 0 0 64 112 L 64 82 A 18 18 0 0 1 46 64 Z" fill="url(#${id}-neon)" fill-opacity="0.22"/>
    ${neonCircle(64, 64, 48, id, 2.5)}
    ${neonCircle(64, 64, 18, id, 2.1)}
    <circle cx="64" cy="64" r="9" fill="#0A1624" fill-opacity="0.6" stroke="url(#${id}-glass-bevel)" stroke-width="1.3"/>
    ${neonPath('M 30 42 A 40 40 0 0 1 86 30', id, 1.8, 'neon-h')}
    `
    );
  }

  if (variant === 'ssd') {
    // Sleek angled frosted glass NVMe M.2 blade with luminous heatsink fins (matching screenshot GPU vibe!)
    return wrapSvg(
      id,
      `
    <ellipse cx="64" cy="114" rx="46" ry="6" fill="#040B14" fill-opacity="0.34"/>
    <!-- Angled M.2 frosted blade body -->
    <g transform="rotate(-14 64 64)">
      <!-- Gold/neon M.2 connector fingers on left -->
      <path d="M 11 52 L 24 52 L 24 76 L 11 76 L 11 68 L 17 68 L 17 61 L 11 61 Z" fill="url(#${id}-glass)" stroke="url(#${id}-neon)" stroke-width="1.8"/>
      <!-- Thick translucent frosted heatsink shroud -->
      <rect x="22" y="38" width="92" height="52" rx="9" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="2"/>
      <path d="M 25 41 L 111 41 L 111 59 C 82 54 50 56 25 64 Z" fill="url(#${id}-sheen)"/>
      <!-- Luminous cooling fins across the frosted blade -->
      ${neonPath('M 35 48 L 35 80 M 45 48 L 45 80 M 55 48 L 55 80 M 65 48 L 65 80 M 75 48 L 75 80 M 85 48 L 85 80 M 95 48 L 95 80', id, 2.3, 'neon-h')}
      <!-- Frosted perimeter glow -->
      ${neonPath('M 31 38 L 105 38 C 110 38 114 42 114 47 L 114 81 C 114 86 110 90 105 90 L 31 90 C 26 90 22 86 22 81 L 22 47 C 22 42 26 38 31 38 Z', id, 2.2, 'neon')}
    </g>
    `
    );
  }

  if (variant === 'network') {
    // Stacked translucent frosted NAS / Cloud server blades with glowing blue→mint link bars
    return wrapSvg(
      id,
      `
    <ellipse cx="64" cy="116" rx="44" ry="5.5" fill="#040B14" fill-opacity="0.34"/>
    <!-- Top glass server blade -->
    <rect x="18" y="20" width="92" height="32" rx="8" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="1.8"/>
    <path d="M 22 23 L 106 23 L 106 34 C 78 30 48 31 22 36 Z" fill="url(#${id}-sheen)"/>
    ${neonPath('M 26 20 L 102 20 C 106 20 110 24 110 28 L 110 44 C 110 48 106 52 102 52 L 26 52 C 22 52 18 48 18 44 L 18 28 C 18 24 22 20 26 20 Z', id, 2.0)}
    ${neonPath('M 30 36 L 70 36', id, 2.4, 'neon-h')}
    ${neonCircle(94, 36, 4.5, id, 2.0)}
    <!-- Bottom glass server blade -->
    <rect x="18" y="60" width="92" height="32" rx="8" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="1.8"/>
    <path d="M 22 63 L 106 63 L 106 74 C 78 70 48 71 22 76 Z" fill="url(#${id}-sheen)"/>
    ${neonPath('M 26 60 L 102 60 C 106 60 110 64 110 68 L 110 84 C 110 88 106 92 102 92 L 26 92 C 22 92 18 88 18 84 L 18 68 C 18 64 22 60 26 60 Z', id, 2.0)}
    ${neonPath('M 30 76 L 70 76', id, 2.4, 'neon-h')}
    ${neonCircle(94, 76, 4.5, id, 2.0)}
    <!-- Network bus stem -->
    ${neonPath('M 64 92 L 64 108 M 34 108 L 94 108', id, 2.4, 'neon-h')}
    ${neonCircle(64, 108, 4.5, id, 2.0)}
    `
    );
  }

  // HDD & System Drive: Isometric-beveled frosted translucent glass enclosure with neon cooling louvers
  const centerAccent =
    variant === 'system'
      ? neonPath('M 64 36 L 82 52 L 64 68 L 46 52 Z M 64 44 L 73 52 L 64 60 L 55 52 Z', id, 2.3)
      : neonPath('M 34 42 L 94 42 M 34 52 L 94 52 M 34 62 L 94 62', id, 2.4, 'neon-h');

  return wrapSvg(
    id,
    `
  <ellipse cx="64" cy="115" rx="46" ry="6" fill="#040B14" fill-opacity="0.34"/>
  <!-- Upper translucent glass deck -->
  <path d="M 28 24 L 100 24 C 106 24 110 28 112 34 L 117 78 C 118 85 113 91 106 91 L 22 91 C 15 91 10 85 11 78 L 16 34 C 18 28 22 24 28 24 Z" fill="url(#${id}-glass)" stroke="url(#${id}-glass-bevel)" stroke-width="1.8"/>
  <path d="M 28 27 L 100 27 L 108 54 C 78 48 48 50 20 58 Z" fill="url(#${id}-sheen)"/>
  <!-- Thick frosted glass front bezel -->
  <rect x="11" y="76" width="106" height="28" rx="9" fill="url(#${id}-glass-deep)" stroke="url(#${id}-glass-bevel)" stroke-width="1.9"/>
  ${centerAccent}
  <!-- Neon chassis outline + front LED slot -->
  ${neonPath('M 20 76 L 108 76 C 113 76 117 80 117 85 L 117 95 C 117 100 113 104 108 104 L 20 104 C 15 104 11 100 11 95 L 11 85 C 11 80 15 76 20 76 Z', id, 2.2)}
  ${neonPath('M 24 90 L 72 90', id, 2.6, 'neon-h')}
  ${neonCircle(98, 90, 4.5, id, 2.2)}
  `
  );
}

/**
 * Handcrafted popular app icons — ZERO background squares!
 * Each icon renders its authentic recognizable 3D frosted translucent glass silhouette
 * rimmed with electric-blue → cyan → emerald-mint neon lines.
 */
function buildAppIcons(): Record<string, string> {
  const apps: Record<string, string> = {};

  // 1. Dolphin / Files (frosted glass dual-pane floating folder-file icon)
  apps['dolphin'] = makeFolderSvg(
    'dolphin',
    neonPath('M 42 74 L 86 74 M 42 86 L 74 86', 'dolphin', 2.4, 'neon-h')
  );

  // 2. Konsole / Terminal (floating frosted glass terminal window — angled bezel, no background card)
  apps['konsole'] = wrapSvg(
    'konsole',
    `
    <ellipse cx="64" cy="112" rx="46" ry="6" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 16 28 C 16 21 22 16 29 16 L 99 16 C 106 16 112 21 112 28 L 112 92 C 112 99 106 104 99 104 L 29 104 C 22 104 16 99 16 92 Z" fill="url(#konsole-glass-deep)" stroke="url(#konsole-glass-bevel)" stroke-width="1.9"/>
    <path d="M 20 20 L 108 20 L 108 42 C 78 36 46 38 20 46 Z" fill="url(#konsole-sheen)"/>
    <line x1="18" y1="36" x2="110" y2="36" stroke="#9CEBFF" stroke-opacity="0.45" stroke-width="1.4"/>
    ${neonPath('M 29 16 L 99 16 C 106 16 112 21 112 28 L 112 92 C 112 99 106 104 99 104 L 29 104 C 22 104 16 99 16 92 L 16 28 C 16 21 22 16 29 16 Z', 'konsole', 2.2)}
    ${neonPath('M 34 55 L 54 70 L 34 85', 'konsole', 3.4)}
    ${neonPath('M 62 85 L 90 85', 'konsole', 3.4, 'neon-h')}
    `
  );

  // 3. System Settings (precision translucent glass mechanical gear with neon core)
  apps['systemsettings'] = wrapSvg(
    'settings',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.32"/>
    <path d="M 55 12 L 73 12 L 77 25 C 81 26 85 28 89 31 L 101 25 L 113 37 L 107 49 C 110 53 112 57 113 61 L 122 65 L 122 81 L 113 85 C 112 89 110 93 107 97 L 113 109 L 101 121 L 89 115 C 85 118 81 120 77 121 L 73 134 L 55 134 L 51 121 C 47 120 43 118 39 115 L 27 121 L 15 109 L 21 97 C 18 93 16 89 15 85 L 6 81 L 6 65 L 15 61 C 16 57 18 53 21 49 L 15 37 L 27 25 L 39 31 C 43 28 47 26 51 25 Z" transform="translate(0 -9) scale(0.98) translate(1.3 0)" fill="url(#settings-glass-deep)" stroke="url(#settings-glass-bevel)" stroke-width="1.8"/>
    <g transform="translate(0 -9) scale(0.98) translate(1.3 0)">
      ${neonPath('M 55 12 L 73 12 L 77 25 C 81 26 85 28 89 31 L 101 25 L 113 37 L 107 49 C 110 53 112 57 113 61 L 122 65 L 122 81 L 113 85 C 112 89 110 93 107 97 L 113 109 L 101 121 L 89 115 C 85 118 81 120 77 121 L 73 134 L 55 134 L 51 121 C 47 120 43 118 39 115 L 27 121 L 15 109 L 21 97 C 18 93 16 89 15 85 L 6 81 L 6 65 L 15 61 C 16 57 18 53 21 49 L 15 37 L 27 25 L 39 31 C 43 28 47 26 51 25 Z', 'settings', 2.2)}
    </g>
    <circle cx="64" cy="64" r="24" fill="#0B1826" fill-opacity="0.62" stroke="url(#settings-glass-bevel)" stroke-width="1.5"/>
    ${neonCircle(64, 64, 19, 'settings', 2.8)}
    `
  );

  // 4. Firefox (frosted crystal globe embraced by a luminous neon orbital fox tail)
  apps['firefox'] = wrapSvg(
    'firefox',
    `
    <circle cx="64" cy="64" r="46" fill="url(#firefox-glass-deep)" stroke="url(#firefox-glass-bevel)" stroke-width="1.8"/>
    <path d="M 30 34 A 46 46 0 0 1 98 34 C 82 48 48 52 24 48 Z" fill="url(#firefox-sheen)"/>
    ${neonPath('M 94 26 C 110 42 114 70 100 92 C 84 114 50 116 30 98 C 12 80 14 48 34 30 C 44 20 58 16 70 18 C 56 26 48 38 50 52 C 52 66 64 74 76 70 C 86 67 92 56 88 45 C 85 37 78 33 72 34', 'firefox', 3.0)}
    ${neonCircle(64, 64, 24, 'firefox', 2.2)}
    `
  );

  // 5. Brave Browser (faceted frosted crystal shield-lion silhouette with electric neon geometry)
  apps['brave-browser'] = wrapSvg(
    'brave',
    `
    <path d="M 32 20 L 96 20 L 110 42 L 98 90 L 64 114 L 30 90 L 18 42 Z" fill="url(#brave-glass-deep)" stroke="url(#brave-glass-bevel)" stroke-width="1.9"/>
    <path d="M 32 22 L 96 22 L 106 44 L 64 56 L 22 44 Z" fill="url(#brave-sheen)"/>
    ${neonPath('M 32 20 L 96 20 L 110 42 L 98 90 L 64 114 L 30 90 L 18 42 Z', 'brave', 2.4)}
    ${neonPath('M 38 42 L 54 50 L 44 64 L 64 78 L 84 64 L 74 50 L 90 42 M 56 88 L 64 96 L 72 88', 'brave', 2.4)}
    `
  );

  // 6. Chrome / Chromium (translucent frosted crystal orb with 3 glowing radial iris blades)
  apps['google-chrome'] = wrapSvg(
    'chrome',
    `
    <circle cx="64" cy="64" r="48" fill="url(#chrome-glass-deep)" stroke="url(#chrome-glass-bevel)" stroke-width="1.9"/>
    <path d="M 24 38 A 48 48 0 0 1 104 38 L 78 52 A 18 18 0 0 0 50 52 Z" fill="url(#chrome-sheen)"/>
    ${neonCircle(64, 64, 48, 'chrome', 2.5)}
    ${neonPath('M 64 43 L 109 43 M 46 74 L 24 36 M 82 74 L 59 111', 'chrome', 2.4)}
    <circle cx="64" cy="64" r="19" fill="url(#chrome-glass)" stroke="url(#chrome-glass-bevel)" stroke-width="1.5"/>
    ${neonCircle(64, 64, 17, 'chrome', 2.6)}
    `
  );

  // 7. Aegis Browser (sleek frosted crystal kite shield with luminous glowing A-crest)
  apps['aegis'] = wrapSvg(
    'aegis',
    `
    <path d="M 64 12 L 108 30 L 104 72 C 102 94 84 109 64 117 C 44 109 26 94 24 72 L 20 30 Z" fill="url(#aegis-glass-deep)" stroke="url(#aegis-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 16 L 104 32 L 101 58 C 78 50 48 52 25 60 L 24 32 Z" fill="url(#aegis-sheen)"/>
    ${neonPath('M 64 12 L 108 30 L 104 72 C 102 94 84 109 64 117 C 44 109 26 94 24 72 L 20 30 Z', 'aegis', 2.4)}
    ${neonPath('M 44 84 L 64 36 L 84 84 M 51 69 L 77 69', 'aegis', 3.0)}
    `
  );

  // 8. Steam (translucent frosted crystal medallion with iconic glowing neon piston linkage)
  apps['steam'] = wrapSvg(
    'steam',
    `
    <circle cx="64" cy="64" r="48" fill="url(#steam-glass-deep)" stroke="url(#steam-glass-bevel)" stroke-width="1.9"/>
    <path d="M 24 40 A 48 48 0 0 1 104 40 C 78 54 46 56 20 48 Z" fill="url(#steam-sheen)"/>
    ${neonCircle(64, 64, 48, 'steam', 2.4)}
    ${neonPath('M 18 72 L 49 85 L 74 58', 'steam', 3.2)}
    ${neonCircle(79, 50, 14, 'steam', 2.8)}
    ${neonCircle(79, 50, 6.5, 'steam', 2.0)}
    ${neonCircle(49, 85, 11, 'steam', 2.6)}
    `
  );

  // 9. Gaming / Gamepad / Lutris / Heroic (DIRECT homage to the glowing neon controller in the user's screenshot!)
  const gamepadBody = `M 38 38 C 48 38 54 42 64 42 C 74 42 80 38 90 38 C 104 38 113 50 116 68 C 118 82 114 96 104 98 C 95 99 88 90 82 82 L 46 82 C 40 90 33 99 24 98 C 14 96 10 82 12 68 C 15 50 24 38 38 38 Z`;
  apps['input-gaming'] = wrapSvg(
    'gamepad',
    `
    <ellipse cx="64" cy="108" rx="46" ry="5.5" fill="#040B14" fill-opacity="0.34"/>
    <path d="${gamepadBody}" fill="url(#gamepad-glass-deep)" stroke="url(#gamepad-glass-bevel)" stroke-width="1.8"/>
    <path d="M 24 52 C 30 42 40 40 50 42 L 88 42 C 98 40 106 46 110 58 C 82 54 48 56 20 62 Z" fill="url(#gamepad-sheen)"/>
    ${neonPath(gamepadBody, 'gamepad', 2.8, 'neon-h')}
    <!-- D-pad & glowing ABXY dots -->
    ${neonPath('M 37 54 L 37 70 M 29 62 L 45 62', 'gamepad', 2.6)}
    ${neonCircle(88, 55, 3.2, 'gamepad', 2.0)}
    ${neonCircle(96, 63, 3.2, 'gamepad', 2.0)}
    ${neonCircle(80, 63, 3.2, 'gamepad', 2.0)}
    ${neonCircle(88, 71, 3.2, 'gamepad', 2.0)}
    `
  );

  // 10. NVIDIA / GPU / Hardware (DIRECT homage to the frosted 3D GPU with glowing neon heatsink ribs in the screenshot!!)
  apps['nvidia-settings'] = wrapSvg(
    'gpu',
    `
    <ellipse cx="64" cy="112" rx="48" ry="6" fill="#040B14" fill-opacity="0.35"/>
    <g transform="rotate(-24 64 64)">
      <!-- PCIe rear I/O bracket -->
      <path d="M 10 40 L 18 40 L 18 92 L 10 92 L 10 82 L 14 82 L 14 50 L 10 50 Z" fill="url(#gpu-glass)" stroke="url(#gpu-glass-bevel)" stroke-width="1.6"/>
      <!-- Frosted translucent GPU shroud -->
      <rect x="18" y="34" width="96" height="54" rx="10" fill="url(#gpu-glass-deep)" stroke="url(#gpu-glass-bevel)" stroke-width="2"/>
      <path d="M 22 37 L 110 37 L 110 55 C 80 50 48 52 22 60 Z" fill="url(#gpu-sheen)"/>
      <!-- PCIe gold/neon fingers along bottom edge -->
      ${neonPath('M 36 88 L 36 96 L 86 96 L 86 88', 'gpu', 2.1, 'neon-h')}
      <!-- Dual glowing neon fan/heatsink louver cutouts -->
      ${neonPath('M 34 45 L 34 77 M 41 43 L 41 79 M 48 43 L 48 79 M 55 45 L 55 77', 'gpu', 2.3, 'neon-h')}
      ${neonPath('M 73 45 L 73 77 M 80 43 L 80 79 M 87 43 L 87 79 M 94 45 L 94 77', 'gpu', 2.3, 'neon-h')}
      <!-- Shroud frosted neon rim -->
      ${neonPath('M 28 34 L 104 34 C 110 34 114 38 114 44 L 114 78 C 114 84 110 88 104 88 L 28 88 C 22 88 18 84 18 78 L 18 44 C 18 38 22 34 28 34 Z', 'gpu', 2.1)}
    </g>
    `
  );

  // 11. VS Code (iconic folded floating ribbon in frosted crystal + neon edges)
  apps['code'] = wrapSvg(
    'vscode',
    `
    <path d="M 92 14 L 112 24 L 112 104 L 92 114 L 38 64 Z" fill="url(#vscode-glass-deep)" stroke="url(#vscode-glass-bevel)" stroke-width="1.8"/>
    <path d="M 22 44 L 34 34 L 92 84 L 92 114 L 22 84 Z" fill="url(#vscode-glass)" stroke="url(#vscode-glass-bevel)" stroke-width="1.6"/>
    ${neonPath('M 92 14 L 112 24 L 112 104 L 92 114 L 22 48 L 34 36 L 92 84 M 92 14 L 22 80 L 34 92 L 92 44', 'vscode', 2.6)}
    `
  );

  // 12. Discord (floating translucent frosted visor-bot silhouette with neon glow)
  const discordPath = `M 38 30 C 50 26 78 26 90 30 L 95 36 C 106 48 112 68 112 88 C 102 96 90 100 79 102 L 73 91 C 67 93 61 93 55 91 L 49 102 C 38 100 26 96 16 88 C 16 68 22 48 33 36 Z`;
  apps['discord'] = wrapSvg(
    'discord',
    `
    <path d="${discordPath}" fill="url(#discord-glass-deep)" stroke="url(#discord-glass-bevel)" stroke-width="1.8"/>
    <path d="M 34 36 C 50 30 78 30 94 36 L 102 58 C 78 52 50 52 26 58 Z" fill="url(#discord-sheen)"/>
    ${neonPath(discordPath, 'discord', 2.5)}
    ${neonCircle(47, 68, 7.5, 'discord', 2.4)}
    ${neonCircle(81, 68, 7.5, 'discord', 2.4)}
    `
  );

  // 13. Spotify (frosted translucent crystal disc with 3 luminous neon acoustic wave arcs)
  apps['spotify'] = wrapSvg(
    'spotify',
    `
    <circle cx="64" cy="64" r="48" fill="url(#spotify-glass-deep)" stroke="url(#spotify-glass-bevel)" stroke-width="1.9"/>
    <path d="M 26 38 A 48 48 0 0 1 102 38 C 78 52 50 54 22 48 Z" fill="url(#spotify-sheen)"/>
    ${neonCircle(64, 64, 48, 'spotify', 2.4)}
    ${neonPath('M 34 50 C 52 43 78 45 96 56 M 38 66 C 54 60 76 62 90 71 M 43 81 C 56 77 73 79 84 86', 'spotify', 3.4, 'neon-h')}
    `
  );

  // 14. VLC (floating translucent glass traffic cone with luminous neon reflective bands)
  apps['vlc'] = wrapSvg(
    'vlc',
    `
    <ellipse cx="64" cy="112" rx="44" ry="7" fill="#040B14" fill-opacity="0.35"/>
    <!-- Base plate -->
    <path d="M 20 98 L 32 86 L 96 86 L 108 98 C 111 102 108 108 102 108 L 26 108 C 20 108 17 102 20 98 Z" fill="url(#vlc-glass-deep)" stroke="url(#vlc-glass-bevel)" stroke-width="1.8"/>
    <!-- Frosted glass cone -->
    <path d="M 55 18 C 58 14 70 14 73 18 L 94 94 L 34 94 Z" fill="url(#vlc-glass)" stroke="url(#vlc-glass-bevel)" stroke-width="1.8"/>
    ${neonPath('M 55 18 C 58 14 70 14 73 18 L 94 94 L 108 102 C 110 105 108 108 102 108 L 26 108 C 20 108 18 105 20 102 L 34 94 Z', 'vlc', 2.3)}
    ${neonPath('M 48 44 Q 64 50 80 44 M 40 70 Q 64 78 88 70', 'vlc', 3.0, 'neon-h')}
    `
  );

  // 15. OBS Studio (floating translucent crystal aperture ring with 3 neon shutter blades)
  apps['obs-studio'] = wrapSvg(
    'obs',
    `
    <circle cx="64" cy="64" r="48" fill="url(#obs-glass-deep)" stroke="url(#obs-glass-bevel)" stroke-width="1.8"/>
    ${neonCircle(64, 64, 48, 'obs', 2.4)}
    ${neonPath('M 64 26 C 48 26 42 42 52 54 C 58 61 68 58 72 50 C 78 38 76 26 64 26 Z', 'obs', 2.4)}
    ${neonPath('M 32 82 C 40 96 56 94 62 79 C 65 70 57 63 48 64 C 35 66 26 72 32 82 Z', 'obs', 2.4)}
    ${neonPath('M 96 82 C 102 72 93 66 80 64 C 71 63 63 70 66 79 C 72 94 88 96 96 82 Z', 'obs', 2.4)}
    `
  );

  // 16. Telegram (floating origami frosted glass paper plane with glowing flight trail)
  apps['telegram'] = wrapSvg(
    'telegram',
    `
    <path d="M 14 62 L 112 22 L 95 106 L 62 82 L 48 96 L 47 72 Z" fill="url(#telegram-glass-deep)" stroke="url(#telegram-glass-bevel)" stroke-width="1.9"/>
    <path d="M 14 62 L 112 22 L 47 72 Z" fill="url(#telegram-sheen)"/>
    ${neonPath('M 14 62 L 112 22 L 95 106 L 62 82 L 48 96 L 47 72 Z M 112 22 L 47 72', 'telegram', 2.4)}
    `
  );

  // 17. Blender (translucent glass 3D viewport eye with 3 glowing radial arms)
  apps['blender'] = wrapSvg(
    'blender',
    `
    <circle cx="72" cy="70" r="34" fill="url(#blender-glass-deep)" stroke="url(#blender-glass-bevel)" stroke-width="1.8"/>
    ${neonPath('M 46 30 L 82 42 M 22 60 L 46 60 M 28 96 L 52 78', 'blender', 3.2)}
    ${neonCircle(72, 70, 32, 'blender', 2.6)}
    ${neonCircle(72, 70, 14, 'blender', 2.6)}
    `
  );

  // 18. Discover / Software Store (frosted glass shopping tote with glowing crystal handle & spark)
  apps['discover'] = wrapSvg(
    'discover',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 24 40 L 104 40 L 110 104 C 111 109 107 113 102 113 L 26 113 C 21 113 17 109 18 104 Z" fill="url(#discover-glass-deep)" stroke="url(#discover-glass-bevel)" stroke-width="1.9"/>
    <path d="M 26 43 L 102 43 L 104 66 C 78 58 48 60 24 68 Z" fill="url(#discover-sheen)"/>
    ${neonPath('M 44 40 L 44 30 C 44 19 53 13 64 13 C 75 13 84 19 84 30 L 84 40', 'discover', 2.8)}
    ${neonPath('M 24 40 L 104 40 L 110 104 C 111 109 107 113 102 113 L 26 113 C 21 113 17 109 18 104 Z', 'discover', 2.3)}
    ${neonPath('M 64 60 L 64 94 M 50 80 L 64 94 L 78 80', 'discover', 3.0)}
    `
  );

  // 19. System Monitor (frosted glass telemetry display with electric blue→mint pulse wave)
  apps['plasma-systemmonitor'] = wrapSvg(
    'sysmon',
    `
    <path d="M 16 26 C 16 20 21 16 27 16 L 101 16 C 107 16 112 20 112 26 L 112 94 C 112 100 107 104 101 104 L 27 104 C 21 104 16 100 16 94 Z" fill="url(#sysmon-glass-deep)" stroke="url(#sysmon-glass-bevel)" stroke-width="1.8"/>
    <path d="M 20 20 L 108 20 L 108 46 C 78 40 48 42 20 50 Z" fill="url(#sysmon-sheen)"/>
    ${neonPath('M 27 16 L 101 16 C 107 16 112 20 112 26 L 112 94 C 112 100 107 104 101 104 L 27 104 C 21 104 16 100 16 94 L 16 26 C 16 20 21 16 27 16 Z', 'sysmon', 2.2)}
    ${neonPath('M 22 66 L 40 66 L 50 38 L 62 84 L 74 52 L 84 66 L 106 66', 'sysmon', 3.2, 'neon-h')}
    `
  );

  // 20. Mockingbird VM Studio (frosted translucent wing/window pane with glowing neon portal)
  apps['mockingbird'] = wrapSvg(
    'mockingbird',
    `
    <path d="M 16 32 L 60 22 L 60 60 L 16 60 Z M 66 20 L 112 12 L 112 60 L 66 60 Z M 16 66 L 60 66 L 60 104 L 16 94 Z M 66 66 L 112 66 L 112 114 L 66 106 Z" fill="url(#mockingbird-glass-deep)" stroke="url(#mockingbird-glass-bevel)" stroke-width="1.6"/>
    ${neonPath('M 16 32 L 60 22 L 60 60 L 16 60 Z M 66 20 L 112 12 L 112 60 L 66 60 Z M 16 66 L 60 66 L 60 104 L 16 94 Z M 66 66 L 112 66 L 112 114 L 66 106 Z', 'mockingbird', 2.3)}
    `
  );

  // 21. Kate / Text Editor (floating frosted document page with glowing neon stylus)
  apps['kate'] = wrapSvg(
    'kate',
    `
    <path d="M 26 14 L 76 14 L 102 40 L 102 112 L 26 112 Z" fill="url(#kate-glass-deep)" stroke="url(#kate-glass-bevel)" stroke-width="1.8"/>
    <path d="M 76 14 L 76 40 L 102 40 Z" fill="#BCEEFF" fill-opacity="0.34"/>
    ${neonPath('M 26 14 L 76 14 L 102 40 L 102 112 L 26 112 Z', 'kate', 2.3)}
    ${neonPath('M 40 52 L 86 52 M 40 68 L 86 68 M 40 84 L 70 84', 'kate', 2.6, 'neon-h')}
    `
  );

  // 22. Spectacle / Screenshot (frosted translucent camera body with glowing neon lens ring)
  apps['spectacle'] = wrapSvg(
    'spectacle',
    `
    <path d="M 24 34 L 44 34 L 52 22 L 76 22 L 84 34 L 104 34 C 110 34 114 38 114 44 L 114 96 C 114 102 110 106 104 106 L 24 106 C 18 106 14 102 14 96 L 14 44 C 14 38 18 34 24 34 Z" fill="url(#spectacle-glass-deep)" stroke="url(#spectacle-glass-bevel)" stroke-width="1.9"/>
    <path d="M 20 38 L 108 38 L 108 58 C 80 52 48 54 20 62 Z" fill="url(#spectacle-sheen)"/>
    ${neonPath('M 24 34 L 44 34 L 52 22 L 76 22 L 84 34 L 104 34 C 110 34 114 38 114 44 L 114 96 C 114 102 110 106 104 106 L 24 106 C 18 106 14 102 14 96 L 14 44 C 14 38 18 34 24 34 Z', 'spectacle', 2.2)}
    ${neonCircle(64, 70, 21, 'spectacle', 2.6)}
    ${neonCircle(64, 70, 9, 'spectacle', 2.0)}
    `
  );

  // 23. Calculator (frosted glass keypad slab with glowing neon display & operators)
  apps['kcalc'] = wrapSvg(
    'kcalc',
    `
    <rect x="24" y="14" width="80" height="100" rx="14" fill="url(#kcalc-glass-deep)" stroke="url(#kcalc-glass-bevel)" stroke-width="1.9"/>
    <rect x="34" y="24" width="60" height="24" rx="6" fill="#0A1A2B" fill-opacity="0.65" stroke="url(#kcalc-neon-h)" stroke-width="1.8"/>
    ${neonPath('M 38 14 L 90 14 C 98 14 104 20 104 28 L 104 100 C 104 108 98 114 90 114 L 38 114 C 30 114 24 108 24 100 L 24 28 C 24 20 30 14 38 14 Z', 'kcalc', 2.2)}
    ${neonPath('M 42 64 L 54 64 M 48 58 L 48 70 M 74 64 L 86 64 M 43 90 L 53 90 M 74 86 L 86 86 M 74 94 L 86 94', 'kcalc', 2.6)}
    `
  );

  // 24. Mail / Thunderbird (floating frosted glass envelope with glowing seal crease)
  apps['thunderbird'] = wrapSvg(
    'mail',
    `
    <rect x="14" y="26" width="100" height="76" rx="12" fill="url(#mail-glass-deep)" stroke="url(#mail-glass-bevel)" stroke-width="1.9"/>
    <path d="M 18 30 L 110 30 L 64 68 Z" fill="url(#mail-sheen)"/>
    ${neonPath('M 26 26 L 102 26 C 109 26 114 31 114 38 L 114 90 C 114 97 109 102 102 102 L 26 102 C 19 102 14 97 14 90 L 14 38 C 14 31 19 26 26 26 Z', 'mail', 2.3)}
    ${neonPath('M 18 32 L 64 69 L 110 32', 'mail', 2.6, 'neon-h')}
    `
  );

  // 25. Ark / Archive (frosted glass cube box with glowing zipper teeth)
  apps['ark'] = wrapSvg(
    'ark',
    `
    <path d="M 64 14 L 110 38 L 110 90 L 64 114 L 18 90 L 18 38 Z" fill="url(#ark-glass-deep)" stroke="url(#ark-glass-bevel)" stroke-width="1.8"/>
    <path d="M 64 16 L 108 38 L 64 60 L 20 38 Z" fill="url(#ark-sheen)"/>
    ${neonPath('M 64 14 L 110 38 L 110 90 L 64 114 L 18 90 L 18 38 Z M 18 38 L 64 62 L 110 38 M 64 62 L 64 114', 'ark', 2.3)}
    `
  );

  // 26. Gwenview / Image Viewer (frosted crystal frameless photo prism with glowing horizon)
  apps['gwenview'] = wrapSvg(
    'gwenview',
    `
    <rect x="16" y="22" width="96" height="84" rx="12" fill="url(#gwenview-glass-deep)" stroke="url(#gwenview-glass-bevel)" stroke-width="1.9"/>
    <path d="M 20 26 L 108 26 L 108 52 C 78 46 48 48 20 56 Z" fill="url(#gwenview-sheen)"/>
    ${neonPath('M 28 22 L 100 22 C 107 22 112 27 112 34 L 112 94 C 112 101 107 106 100 106 L 28 106 C 21 106 16 101 16 94 L 16 34 C 16 27 21 22 28 22 Z', 'gwenview', 2.2)}
    ${neonPath('M 22 92 L 50 60 L 68 78 L 84 56 L 106 92', 'gwenview', 2.6, 'neon-h')}
    ${neonCircle(42, 44, 7.5, 'gwenview', 2.2)}
    `
  );

  // 27. GIMP / Krita / Creative Brush (frosted glass artist palette with glowing paint wells & brush)
  apps['gimp'] = wrapSvg(
    'gimp',
    `
    <path d="M 64 16 C 94 16 114 36 114 62 C 114 78 102 84 92 84 C 84 84 80 88 82 96 C 84 104 76 112 64 112 C 34 112 14 90 14 64 C 14 36 36 16 64 16 Z" fill="url(#gimp-glass-deep)" stroke="url(#gimp-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 64 16 C 94 16 114 36 114 62 C 114 78 102 84 92 84 C 84 84 80 88 82 96 C 84 104 76 112 64 112 C 34 112 14 90 14 64 C 14 36 36 16 64 16 Z', 'gimp', 2.4)}
    ${neonCircle(44, 46, 6.5, 'gimp', 2.2)}
    ${neonCircle(68, 36, 6.5, 'gimp', 2.2)}
    ${neonCircle(90, 50, 6.5, 'gimp', 2.2)}
    ${neonCircle(38, 72, 6.5, 'gimp', 2.2)}
    `
  );

  // 28. Kdenlive / Video Editor (frosted glass filmstrip clapper with glowing playhead)
  apps['kdenlive'] = wrapSvg(
    'kdenlive',
    `
    <rect x="16" y="24" width="96" height="80" rx="12" fill="url(#kdenlive-glass-deep)" stroke="url(#kdenlive-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 28 24 L 100 24 C 107 24 112 29 112 36 L 112 92 C 112 99 107 104 100 104 L 28 104 C 21 104 16 99 16 92 L 16 36 C 16 29 21 24 28 24 Z', 'kdenlive', 2.2)}
    ${neonPath('M 52 46 L 84 64 L 52 82 Z', 'kdenlive', 2.8)}
    ${neonPath('M 30 34 L 30 94 M 98 34 L 98 94', 'kdenlive', 2.0, 'neon-v')}
    `
  );

  // 29. Obsidian (faceted translucent crystal gemstone with luminous neon edges)
  apps['obsidian'] = wrapSvg(
    'obsidian',
    `
    <path d="M 70 12 L 104 42 L 94 102 L 58 116 L 26 84 L 36 32 Z" fill="url(#obsidian-glass-deep)" stroke="url(#obsidian-glass-bevel)" stroke-width="1.9"/>
    <path d="M 70 14 L 102 42 L 62 56 L 38 34 Z" fill="url(#obsidian-sheen)"/>
    ${neonPath('M 70 12 L 104 42 L 94 102 L 58 116 L 26 84 L 36 32 Z M 70 12 L 62 56 L 94 102 M 36 32 L 62 56 L 58 116', 'obsidian', 2.3)}
    `
  );

  // 30. Bitwarden / KeePassXC / Vault (frosted crystal padlock with glowing keyhole)
  apps['bitwarden'] = wrapSvg(
    'vault',
    `
    <rect x="26" y="54" width="76" height="58" rx="12" fill="url(#vault-glass-deep)" stroke="url(#vault-glass-bevel)" stroke-width="1.9"/>
    <path d="M 30 58 L 98 58 L 98 76 C 74 70 50 72 30 78 Z" fill="url(#vault-sheen)"/>
    ${neonPath('M 42 54 L 42 36 C 42 22 52 14 64 14 C 76 14 86 22 86 36 L 86 54', 'vault', 2.8)}
    ${neonPath('M 38 54 L 90 54 C 97 54 102 59 102 66 L 102 100 C 102 107 97 112 90 112 L 38 112 C 31 112 26 107 26 100 L 26 66 C 26 59 31 54 38 54 Z', 'vault', 2.3)}
    ${neonCircle(64, 78, 7, 'vault', 2.2)}
    ${neonPath('M 64 85 L 64 96', 'vault', 2.6)}
    `
  );

  // 31. qBittorrent / Torrent (frosted crystal orb with glowing twin download arrows)
  apps['qbittorrent'] = wrapSvg(
    'torrent',
    `
    <circle cx="64" cy="64" r="48" fill="url(#torrent-glass-deep)" stroke="url(#torrent-glass-bevel)" stroke-width="1.9"/>
    ${neonCircle(64, 64, 48, 'torrent', 2.4)}
    ${neonPath('M 48 40 L 48 86 M 36 74 L 48 86 L 60 74 M 80 88 L 80 42 M 68 54 L 80 42 L 92 54', 'torrent', 2.8)}
    `
  );

  // 32. Audacity / Audio / Lyrebird (frosted glass headphones with luminous waveform)
  apps['audacity'] = wrapSvg(
    'audio',
    `
    <rect x="16" y="64" width="22" height="40" rx="10" fill="url(#audio-glass-deep)" stroke="url(#audio-glass-bevel)" stroke-width="1.8"/>
    <rect x="90" y="64" width="22" height="40" rx="10" fill="url(#audio-glass-deep)" stroke="url(#audio-glass-bevel)" stroke-width="1.8"/>
    ${neonPath('M 24 68 L 24 58 C 24 34 42 18 64 18 C 86 18 104 34 104 58 L 104 68', 'audio', 3.0, 'neon-h')}
    ${neonPath('M 26 64 L 28 64 C 34 64 38 68 38 74 L 38 94 C 38 100 34 104 28 104 L 26 104 C 20 104 16 100 16 94 L 16 74 C 16 68 20 64 26 64 Z', 'audio', 2.2)}
    ${neonPath('M 100 64 L 102 64 C 108 64 112 68 112 74 L 112 94 C 112 100 108 104 102 104 L 100 104 C 94 104 90 100 90 94 L 90 74 C 90 68 94 64 100 64 Z', 'audio', 2.2)}
    ${neonPath('M 48 84 L 54 70 L 62 94 L 70 64 L 78 84', 'audio', 2.5, 'neon-h')}
    `
  );

  // 33. LibreOffice / Goshawk Office (frosted document stack with glowing corner prism)
  apps['libreoffice-writer'] = wrapSvg(
    'office',
    `
    <path d="M 24 14 L 76 14 L 104 42 L 104 112 L 24 112 Z" fill="url(#office-glass-deep)" stroke="url(#office-glass-bevel)" stroke-width="1.9"/>
    <path d="M 80 14 L 104 14 L 104 38 Z" fill="url(#office-glass)" stroke="url(#office-neon)" stroke-width="1.8"/>
    ${neonPath('M 24 14 L 76 14 L 104 42 L 104 112 L 24 112 Z', 'office', 2.3)}
    ${neonPath('M 38 56 L 90 56 M 38 70 L 90 70 M 38 84 L 76 84', 'office', 2.6, 'neon-h')}
    `
  );

  // 34. Docker / Containers (frosted glass container blocks with glowing neon hull)
  apps['docker'] = wrapSvg(
    'docker',
    `
    <path d="M 16 68 L 102 68 C 110 68 114 60 116 54 C 108 52 102 55 98 60 L 16 60 C 16 86 34 104 62 104 C 86 104 102 90 108 72" fill="url(#docker-glass-deep)" stroke="url(#docker-glass-bevel)" stroke-width="1.8"/>
    ${neonPath('M 16 64 L 96 64 C 102 56 109 53 116 55 C 112 78 94 104 60 104 C 32 104 16 88 16 64 Z', 'docker', 2.3)}
    ${neonPath('M 32 46 L 44 46 L 44 58 L 32 58 Z M 48 46 L 60 46 L 60 58 L 48 58 Z M 64 46 L 76 46 L 76 58 L 64 58 Z M 48 30 L 60 30 L 60 42 L 48 42 Z M 64 30 L 76 30 L 76 42 L 64 42 Z', 'docker', 2.0)}
    `
  );

  // 35. Goshawk Assistant / Merlin AI (frosted faceted star-orb with glowing electric core)
  apps['goshawk-assistant'] = wrapSvg(
    'merlin',
    `
    <path d="M 64 12 L 78 48 L 116 64 L 78 80 L 64 116 L 50 80 L 12 64 L 50 48 Z" fill="url(#merlin-glass-deep)" stroke="url(#merlin-glass-bevel)" stroke-width="1.8"/>
    <path d="M 64 16 L 76 48 L 64 64 L 52 48 Z" fill="url(#merlin-sheen)"/>
    ${neonPath('M 64 12 L 78 48 L 116 64 L 78 80 L 64 116 L 50 80 L 12 64 L 50 48 Z', 'merlin', 2.4)}
    ${neonCircle(64, 64, 11, 'merlin', 2.2)}
    `
  );

  // 35b. Condor — Goshawk OS App Store (frosted glass storefront bag with soaring condor-wing neon emblem, zero background)
  apps['condor'] = wrapSvg(
    'condor',
    `
    <!-- Floating frosted crystal app-store bag silhouette -->
    <path d="M 26 44 L 102 44 L 111 106 Q 112 115 102 115 L 26 115 Q 16 115 17 106 Z" fill="url(#condor-glass-deep)" stroke="url(#condor-glass-bevel)" stroke-width="1.9"/>
    <path d="M 28 46 L 100 46 L 104 72 C 78 64 50 66 22 76 Z" fill="url(#condor-sheen)"/>
    <!-- Arched crystal handle -->
    ${neonPath('M 44 44 C 44 16 84 16 84 44', 'condor', 2.6)}
    <!-- Glowing perimeter of app-store bag -->
    ${neonPath('M 26 44 L 102 44 L 111 106 Q 112 115 102 115 L 26 115 Q 16 115 17 106 Z', 'condor', 2.4)}
    <!-- Soaring Condor wing-crest + gem inside storefront -->
    <path d="M 34 74 L 54 66 L 64 82 L 74 66 L 94 74 L 64 100 Z" fill="url(#condor-glass)" stroke="url(#condor-glass-bevel)" stroke-width="1.4"/>
    ${neonPath('M 34 74 L 54 66 L 64 82 L 74 66 L 94 74 L 64 100 Z', 'condor', 2.2)}
    ${neonPath('M 64 54 L 70 61 L 64 68 L 58 61 Z', 'condor', 1.9)}
    `
  );

  // 36. Goshawk Cleaner (frosted crystal prism broom/sparkle)
  apps['goshawk-cleaner'] = wrapSvg(
    'cleaner',
    `
    <path d="M 88 16 L 98 26 L 66 58 L 56 48 Z" fill="url(#cleaner-glass)" stroke="url(#cleaner-glass-bevel)" stroke-width="1.6"/>
    <path d="M 48 46 L 72 70 L 42 108 L 18 84 Z" fill="url(#cleaner-glass-deep)" stroke="url(#cleaner-glass-bevel)" stroke-width="1.8"/>
    ${neonPath('M 88 16 L 98 26 L 66 58 L 56 48 Z M 48 46 L 72 70 L 42 108 L 18 84 Z', 'cleaner', 2.3)}
    ${neonPath('M 98 76 L 102 86 L 112 90 L 102 94 L 98 104 L 94 94 L 84 90 L 94 86 Z', 'cleaner', 1.8)}
    `
  );

  // 37. Nextcloud / Cloud Sync (frosted glass translucent cloud with glowing orbital rings)
  apps['nextcloud'] = wrapSvg(
    'cloud',
    `
    <path d="M 34 94 C 21 94 12 85 12 72 C 12 61 20 52 31 50 C 35 34 49 24 65 24 C 84 24 98 37 100 54 C 110 56 116 65 116 75 C 116 86 107 94 95 94 Z" fill="url(#cloud-glass-deep)" stroke="url(#cloud-glass-bevel)" stroke-width="1.9"/>
    <path d="M 36 52 C 40 36 54 28 68 28 C 82 28 94 38 96 54 C 74 50 52 52 30 62 Z" fill="url(#cloud-sheen)"/>
    ${neonPath('M 34 94 C 21 94 12 85 12 72 C 12 61 20 52 31 50 C 35 34 49 24 65 24 C 84 24 98 37 100 54 C 110 56 116 65 116 75 C 116 86 107 94 95 94 Z', 'cloud', 2.4)}
    ${neonCircle(64, 67, 13, 'cloud', 2.2)}
    ${neonCircle(41, 69, 7.5, 'cloud', 1.9)}
    ${neonCircle(87, 69, 7.5, 'cloud', 1.9)}
    `
  );

  // 38. Kestrel / Goshawk OS Emblem (sleek, fierce hovering Kestrel falcon matching start-button-emblem.png in frosted glass + electric blue→cyan→emerald neon, zero background)
  const buildNeonKestrelSvg = (uid: string) =>
    wrapSvg(
      uid,
      `
    <!-- Left raised wing sweeping high-left with 6 sharp fanned pinion feathers -->
    <path d="M 42 63 C 23 60 11 49 6 33 L 12 42 L 6 12 L 15 35 L 14 14 L 22 36 L 23 20 L 29 39 L 32 28 L 35 44 L 41 36 L 43 49 L 51 50 L 45 59 Z" fill="url(#${uid}-glass-deep)" stroke="url(#${uid}-glass-bevel)" stroke-width="1.25" stroke-linejoin="round"/>
    ${neonPath('M 42 63 C 23 60 11 49 6 33 L 12 42 L 6 12 L 15 35 L 14 14 L 22 36 L 23 20 L 29 39 L 32 28 L 35 44 L 41 36 L 43 49 L 51 50 L 45 59 Z', uid, 1.85, 'neon-v')}
    ${neonPath('M 15 43 C 23 50 32 54 43 56', uid, 1.35, 'neon-h')}

    <!-- Right soaring wing sweeping dramatically upper-right with long razor-sharp primary feathers -->
    <path d="M 52 57 C 59 42 67 31 82 23 L 114 8 L 93 26 L 122 14 L 97 34 L 118 27 L 95 44 L 112 41 L 91 54 L 103 55 L 84 64 L 92 68 L 72 72 Z" fill="url(#${uid}-glass-deep)" stroke="url(#${uid}-glass-bevel)" stroke-width="1.35" stroke-linejoin="round"/>
    <path d="M 56 54 C 65 40 76 29 97 18 L 83 45 L 65 60 Z" fill="url(#${uid}-sheen)"/>
    ${neonPath('M 52 57 C 59 42 67 31 82 23 L 114 8 L 93 26 L 122 14 L 97 34 L 118 27 L 95 44 L 112 41 L 91 54 L 103 55 L 84 64 L 92 68 L 72 72 Z', uid, 1.95, 'neon')}
    ${neonPath('M 61 52 C 70 43 81 36 93 29 M 66 59 C 75 52 84 47 93 43', uid, 1.3, 'neon-h')}

    <!-- Sleek fanned & barred tail sweeping down-right -->
    <path d="M 73 75 L 116 92 L 113 98 L 92 91 L 115 103 L 109 109 L 89 98 L 106 112 L 99 116 L 84 102 L 92 115 L 84 115 L 75 94 Z" fill="url(#${uid}-glass)" stroke="url(#${uid}-glass-bevel)" stroke-width="1.25" stroke-linejoin="round"/>
    ${neonPath('M 73 75 L 116 92 L 113 98 L 92 91 L 115 103 L 109 109 L 89 98 L 106 112 L 99 116 L 84 102 L 92 115 L 84 115 L 75 94 Z', uid, 1.75, 'neon')}
    ${neonPath('M 88 86 L 83 96 M 98 92 L 92 103', uid, 1.2, 'neon-v')}

    <!-- Streamlined hovering falcon head, arched neck & sculpted breast -->
    <path d="M 22 93 C 19 85 22 76 31 70 C 40 63 49 58 60 58 C 70 59 77 67 79 77 L 72 82 L 77 92 L 66 95 L 71 102 L 58 95 C 49 91 41 91 31 96 L 28 93 Z" fill="url(#${uid}-glass-deep)" stroke="url(#${uid}-glass-bevel)" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M 26 78 C 33 68 46 61 62 62 C 53 71 42 78 29 84 Z" fill="url(#${uid}-sheen)"/>
    ${neonPath('M 22 93 C 19 85 22 76 31 70 C 40 63 49 58 60 58 C 70 59 77 67 79 77 L 72 82 L 77 92 L 66 95 L 71 102 L 58 95 C 49 91 41 91 31 96 L 28 93 Z', uid, 2.05, 'neon')}

    <!-- Sharp hooked falcon beak -->
    <path d="M 22 93 C 19 96 20 101 25 102 C 25 99 27 96 29 94 Z" fill="url(#${uid}-glass)" stroke="url(#${uid}-neon)" stroke-width="1.7" stroke-linejoin="round"/>
    ${neonPath('M 22 93 C 19 96 20 101 25 102 C 25 99 27 96 29 94', uid, 1.8, 'neon-v')}

    <!-- Fierce angled kestrel brow & luminous eye -->
    ${neonPath('M 25 83 L 34 80 L 31 86 Z', uid, 1.65, 'neon-h')}
    <circle cx="29.5" cy="83.5" r="1.5" fill="#FFFFFF" fill-opacity="0.96"/>
    ${neonPath('M 33 88 L 37 83 L 41 87', uid, 1.35, 'neon-v')}

    <!-- Agile poised raptor talons reaching down-left -->
    ${neonPath('M 48 96 L 43 105 L 37 109 M 43 105 L 43 113 M 43 105 L 49 111 M 58 97 L 54 108 L 47 113 M 54 108 L 55 119 M 54 108 L 62 115 M 54 108 L 65 109', uid, 1.85, 'neon-h')}

    <!-- Sleek kestrel chest plumage markings -->
    ${neonPath('M 49 77 L 55 78 M 57 81 L 63 83 M 47 84 L 53 86 M 59 88 L 65 89', uid, 1.35, 'neon-h')}
    `
    );

  apps['goshawk-logo'] = buildNeonKestrelSvg('goshawk');
  apps['kestrel'] = buildNeonKestrelSvg('kestrel');

  // 38b. Goshawk App Grid / Launchpad Widget (floating 3x3 frosted-glass tiles with electric blue-to-emerald neon outlines, zero background)
  const appGridTilePath = (x: number, y: number, s = 24, r = 6) =>
    `M ${x + r} ${y} L ${x + s - r} ${y} Q ${x + s} ${y} ${x + s} ${y + r} L ${x + s} ${y + s - r} Q ${x + s} ${y + s} ${x + s - r} ${y + s} L ${x + r} ${y + s} Q ${x} ${y + s} ${x} ${y + s - r} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} Z`;
  const appGridCoords = [16, 52, 88];
  const appGridTiles: string[] = [];
  for (const gy of appGridCoords) {
    for (const gx of appGridCoords) {
      const isCenter = gx === 52 && gy === 52;
      const d = appGridTilePath(gx, gy, 24, 6);
      const fillUrl = isCenter ? 'url(#appgrid-glass)' : 'url(#appgrid-glass-deep)';
      const grad: 'neon' | 'neon-h' | 'neon-v' =
        gx === 16 ? 'neon-v' : gx === 88 ? 'neon-h' : 'neon';
      appGridTiles.push(
        `<path d="${d}" fill="${fillUrl}" stroke="url(#appgrid-glass-bevel)" stroke-width="1.3"/>`,
        `<rect x="${gx + 2.5}" y="${gy + 2.5}" width="19" height="8.5" rx="3.5" fill="url(#appgrid-sheen)"/>`,
        neonPath(d, 'appgrid', isCenter ? 2.6 : 2.1, grad)
      );
    }
  }
  apps['goshawk-app-grid'] = wrapSvg(
    'appgrid',
    `
    <circle cx="64" cy="64" r="54" fill="url(#appgrid-ambient)"/>
    ${appGridTiles.join('\n    ')}
    ${neonCircle(64, 64, 3.4, 'appgrid', 2.0, '#E8FFFF')}
    `
  );

  // 39. Info Center (frosted translucent crystal orb with glowing neon 'i')
  apps['kinfocenter'] = wrapSvg(
    'kinfo',
    `
    <circle cx="64" cy="64" r="48" fill="url(#kinfo-glass-deep)" stroke="url(#kinfo-glass-bevel)" stroke-width="1.9"/>
    <path d="M 24 44 C 36 22 92 22 104 44 C 82 36 46 38 24 48 Z" fill="url(#kinfo-sheen)"/>
    ${neonCircle(64, 64, 48, 'kinfo', 2.4)}
    ${neonCircle(64, 38, 4.5, 'kinfo', 2.4)}
    ${neonPath('M 64 54 L 64 90 M 54 90 L 74 90', 'kinfo', 3.4, 'neon-v')}
    `
  );

  // 40. KDE Connect / Phone Sync (frosted glass smartphone with glowing sync arcs)
  apps['kdeconnect'] = wrapSvg(
    'kdec',
    `
    <rect x="34" y="14" width="60" height="100" rx="12" fill="url(#kdec-glass-deep)" stroke="url(#kdec-glass-bevel)" stroke-width="1.9"/>
    <path d="M 38 18 L 90 18 L 90 48 C 72 42 54 44 38 52 Z" fill="url(#kdec-sheen)"/>
    ${neonPath('M 46 14 L 82 14 C 89 14 94 19 94 26 L 94 102 C 94 109 89 114 82 114 L 46 114 C 39 114 34 109 34 102 L 34 26 C 34 19 39 14 46 14 Z', 'kdec', 2.2)}
    ${neonPath('M 54 98 L 74 98 M 50 56 C 58 48 70 48 78 56 M 56 66 C 61 61 67 61 72 66', 'kdec', 2.4, 'neon-h')}
    ${neonCircle(64, 76, 3.5, 'kdec', 2.2)}
    `
  );

  // 41. Timeshift / System Snapshots (frosted crystal dial with glowing rewind arc)
  apps['timeshift'] = wrapSvg(
    'tshift',
    `
    <circle cx="64" cy="64" r="46" fill="url(#tshift-glass-deep)" stroke="url(#tshift-glass-bevel)" stroke-width="1.9"/>
    <path d="M 26 44 C 38 24 90 24 102 44 C 80 36 48 38 26 48 Z" fill="url(#tshift-sheen)"/>
    ${neonPath('M 24 44 C 33 24 56 14 78 20 C 102 27 116 53 108 78 C 100 102 74 116 50 108 C 32 102 20 86 18 68', 'tshift', 2.5)}
    ${neonPath('M 14 34 L 22 48 L 36 42 M 64 38 L 64 66 L 84 76', 'tshift', 2.8, 'neon-h')}
    `
  );

  // 42. Skanpage / Document Scanner (frosted glass document with glowing neon scan laser)
  apps['skanpage'] = wrapSvg(
    'skan',
    `
    <path d="M 26 16 L 102 16 L 102 112 L 26 112 Z" fill="url(#skan-glass-deep)" stroke="url(#skan-glass-bevel)" stroke-width="1.8"/>
    <path d="M 30 20 L 98 20 L 98 50 C 74 44 52 46 30 54 Z" fill="url(#skan-sheen)"/>
    ${neonPath('M 26 16 L 102 16 L 102 112 L 26 112 Z', 'skan', 2.1)}
    ${neonPath('M 14 64 L 114 64', 'skan', 3.4, 'neon-h')}
    ${neonPath('M 40 36 L 88 36 M 40 48 L 76 48 M 40 82 L 88 82 M 40 94 L 72 94', 'skan', 2.0, 'neon-h')}
    `
  );

  // 43. ProtonUp-Qt / Compatibility Tools (frosted translucent atom orbits with glowing core)
  apps['protonup-qt'] = wrapSvg(
    'proton',
    `
    <ellipse cx="64" cy="64" rx="50" ry="22" transform="rotate(-32 64 64)" fill="url(#proton-glass-deep)" stroke="url(#proton-glass-bevel)" stroke-width="1.4"/>
    <ellipse cx="64" cy="64" rx="50" ry="22" transform="rotate(32 64 64)" fill="url(#proton-glass-deep)" stroke="url(#proton-glass-bevel)" stroke-width="1.4"/>
    <g transform="rotate(-32 64 64)">${neonPath('M 14 64 A 50 22 0 1 0 114 64 A 50 22 0 1 0 14 64', 'proton', 2.1)}</g>
    <g transform="rotate(32 64 64)">${neonPath('M 14 64 A 50 22 0 1 0 114 64 A 50 22 0 1 0 14 64', 'proton', 2.1)}</g>
    ${neonCircle(64, 64, 10, 'proton', 2.6)}
    `
  );

  // 44. Kvantum Theme Manager (frosted 3D faceted crystal prism diamond)
  apps['kvantummanager'] = wrapSvg(
    'kvantum',
    `
    <path d="M 32 22 L 96 22 L 116 50 L 64 114 L 12 50 Z" fill="url(#kvantum-glass-deep)" stroke="url(#kvantum-glass-bevel)" stroke-width="1.9"/>
    <path d="M 34 24 L 94 24 L 110 48 L 64 58 L 18 48 Z" fill="url(#kvantum-sheen)"/>
    ${neonPath('M 32 22 L 96 22 L 116 50 L 64 114 L 12 50 Z M 12 50 L 116 50 M 32 22 L 48 50 L 64 114 L 80 50 L 96 22', 'kvantum', 2.1)}
    `
  );

  // 45. BlueDevil / Bluetooth (frosted translucent crystal pill with glowing Bluetooth rune)
  apps['bluedevil'] = wrapSvg(
    'blue',
    `
    <path d="M 64 12 C 88 12 104 28 104 64 C 104 100 88 116 64 116 C 40 116 24 100 24 64 C 24 28 40 12 64 12 Z" fill="url(#blue-glass-deep)" stroke="url(#blue-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 64 12 C 88 12 104 28 104 64 C 104 100 88 116 64 116 C 40 116 24 100 24 64 C 24 28 40 12 64 12 Z', 'blue', 2.2)}
    ${neonPath('M 46 46 L 82 80 L 64 98 L 64 30 L 82 48 L 46 82', 'blue', 3.0)}
    `
  );

  // 46. Plasma Firewall (frosted crystal shield with glowing neon barrier grid)
  apps['plasma-firewall'] = wrapSvg(
    'fwall',
    `
    <path d="M 64 12 L 108 28 L 102 72 C 98 94 84 108 64 116 C 44 108 30 94 26 72 L 20 28 Z" fill="url(#fwall-glass-deep)" stroke="url(#fwall-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 64 12 L 108 28 L 102 72 C 98 94 84 108 64 116 C 44 108 30 94 26 72 L 20 28 Z', 'fwall', 2.4)}
    ${neonPath('M 30 50 L 98 50 M 34 72 L 94 72 M 64 24 L 64 104', 'fwall', 2.2, 'neon-h')}
    `
  );

  // 47. Okular / PDF Reader (frosted translucent open book with glowing bookmark)
  apps['okular'] = wrapSvg(
    'okular',
    `
    <path d="M 14 26 C 32 22 50 24 64 34 C 78 24 96 22 114 26 L 114 98 C 96 94 78 96 64 106 C 50 96 32 94 14 98 Z" fill="url(#okular-glass-deep)" stroke="url(#okular-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 14 26 C 32 22 50 24 64 34 C 78 24 96 22 114 26 L 114 98 C 96 94 78 96 64 106 C 50 96 32 94 14 98 Z M 64 34 L 64 106', 'okular', 2.3)}
    ${neonPath('M 28 46 L 52 50 M 28 62 L 52 66 M 28 78 L 50 82 M 76 50 L 100 46 M 76 66 L 100 62', 'okular', 2.0, 'neon-h')}
    `
  );

  // 48. KMenuEdit / Menu Editor (frosted crystal list card with glowing sliders)
  apps['kmenuedit'] = wrapSvg(
    'kmenu',
    `
    <rect x="16" y="18" width="96" height="92" rx="14" fill="url(#kmenu-glass-deep)" stroke="url(#kmenu-glass-bevel)" stroke-width="1.9"/>
    <path d="M 20 22 L 108 22 L 108 48 C 78 42 48 44 20 52 Z" fill="url(#kmenu-sheen)"/>
    ${neonPath('M 30 18 L 98 18 C 106 18 112 24 112 32 L 112 96 C 112 104 106 110 98 110 L 30 110 C 22 110 16 104 16 96 L 16 32 C 16 24 22 18 30 18 Z', 'kmenu', 2.2)}
    ${neonPath('M 34 44 L 94 44 M 34 64 L 94 64 M 34 84 L 82 84', 'kmenu', 2.8, 'neon-h')}
    `
  );

  // 49. Lyrebird Audio Studio (signature glowing neon sound-feather crest + live waveform — distinct from Audacity)
  apps['lyrebird'] = wrapSvg(
    'lyre',
    `
    <circle cx="64" cy="64" r="52" fill="url(#lyre-ambient)"/>
    <path d="M 26 98 C 18 72 24 40 44 20 C 38 42 40 62 50 74 C 50 50 56 26 64 12 C 72 26 78 50 78 74 C 88 62 90 42 84 20 C 104 40 110 72 102 98 C 90 108 78 112 64 112 C 50 112 38 108 26 98 Z" fill="url(#lyre-glass-deep)" stroke="url(#lyre-glass-bevel)" stroke-width="1.8"/>
    <path d="M 30 48 C 46 34 82 34 98 48 C 78 46 50 48 30 56 Z" fill="url(#lyre-sheen)"/>
    ${neonPath('M 30 102 C 18 76 22 42 42 20 C 34 46 38 72 52 84 M 98 102 C 110 76 106 42 86 20 C 94 46 90 72 76 84', 'lyre', 2.6)}
    ${neonPath('M 64 18 L 64 98 M 50 54 L 50 86 M 78 54 L 78 86 M 38 104 Q 64 116 90 104', 'lyre', 2.5, 'neon-h')}
    ${neonCircle(42, 20, 4, 'lyre', 2.0, '#E8FFFF')}
    ${neonCircle(86, 20, 4, 'lyre', 2.0, '#E8FFFF')}
    `
  );

  // 50. mpv Media Player (frosted circular cinema disc with glowing neon play ring — distinct from VLC)
  apps['mpv'] = wrapSvg(
    'mpv',
    `
    <circle cx="64" cy="64" r="48" fill="url(#mpv-glass-deep)" stroke="url(#mpv-glass-bevel)" stroke-width="1.9"/>
    <path d="M 24 44 C 36 20 92 20 104 44 C 82 36 46 38 24 48 Z" fill="url(#mpv-sheen)"/>
    ${neonCircle(64, 64, 48, 'mpv', 2.3)}
    ${neonCircle(64, 64, 34, 'mpv', 1.8)}
    ${neonPath('M 54 46 L 84 64 L 54 82 Z', 'mpv', 2.9)}
    `
  );

  // 51. Haruna Video Player (frosted widescreen filmstrip frame with twin film notches — distinct from VLC & mpv)
  apps['haruna'] = wrapSvg(
    'haruna',
    `
    <rect x="14" y="22" width="100" height="84" rx="14" fill="url(#haruna-glass-deep)" stroke="url(#haruna-glass-bevel)" stroke-width="1.9"/>
    <path d="M 18 26 L 110 26 L 110 50 C 80 44 48 46 18 54 Z" fill="url(#haruna-sheen)"/>
    ${neonPath('M 28 22 L 100 22 C 108 22 114 28 114 36 L 114 92 C 114 100 108 106 100 106 L 28 106 C 20 106 14 100 14 92 L 14 36 C 14 28 20 22 28 22 Z', 'haruna', 2.2)}
    ${neonPath('M 34 22 L 34 106 M 94 22 L 94 106 M 16 44 L 32 44 M 16 64 L 32 64 M 16 84 L 32 84 M 96 44 L 112 44 M 96 64 L 112 64 M 96 84 L 112 84', 'haruna', 2.0, 'neon-v')}
    ${neonPath('M 54 48 L 80 64 L 54 80 Z', 'haruna', 2.8)}
    `
  );

  // 52. Kodi Media Center (faceted frosted crystal diamond with glowing K-play split — distinct from VLC)
  apps['kodi'] = wrapSvg(
    'kodi',
    `
    <path d="M 64 12 L 116 64 L 64 116 L 12 64 Z" fill="url(#kodi-glass-deep)" stroke="url(#kodi-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 16 L 108 60 L 64 56 L 20 60 Z" fill="url(#kodi-sheen)"/>
    ${neonPath('M 64 12 L 116 64 L 64 116 L 12 64 Z', 'kodi', 2.4)}
    ${neonPath('M 42 42 L 42 86 M 42 64 L 78 36 M 56 54 L 84 84', 'kodi', 3.0, 'neon-h')}
    `
  );

  // 53. Stremio / Streaming Player (frosted cinema octagon with double neon forward chevrons)
  apps['stremio'] = wrapSvg(
    'stremio',
    `
    <path d="M 36 16 L 92 16 L 112 36 L 112 92 L 92 112 L 36 112 L 16 92 L 16 36 Z" fill="url(#stremio-glass-deep)" stroke="url(#stremio-glass-bevel)" stroke-width="1.9"/>
    <path d="M 38 20 L 90 20 L 108 38 L 108 54 C 78 46 48 48 20 56 L 20 38 Z" fill="url(#stremio-sheen)"/>
    ${neonPath('M 36 16 L 92 16 L 112 36 L 112 92 L 92 112 L 36 112 L 16 92 L 16 36 Z', 'stremio', 2.2)}
    ${neonPath('M 44 44 L 66 64 L 44 84 M 66 44 L 88 64 L 66 84', 'stremio', 3.2, 'neon-h')}
    `
  );

  // 54. VirtualBox (frosted 3D isometric VM hypervisor cube with glowing pulse trace — distinct from Mockingbird)
  apps['virtualbox'] = wrapSvg(
    'vbox',
    `
    <path d="M 64 12 L 112 38 L 112 90 L 64 116 L 16 90 L 16 38 Z" fill="url(#vbox-glass-deep)" stroke="url(#vbox-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 14 L 108 38 L 64 62 L 20 38 Z" fill="url(#vbox-sheen)"/>
    ${neonPath('M 64 12 L 112 38 L 112 90 L 64 116 L 16 90 L 16 38 Z M 16 38 L 64 64 L 112 38 M 64 64 L 64 116', 'vbox', 2.2)}
    ${neonPath('M 28 74 L 40 74 L 48 92 L 58 60 L 68 84 L 78 66 L 86 78 L 100 78', 'vbox', 2.6, 'neon-h')}
    `
  );

  // 55. Virt-Manager / QEMU / Boxes (frosted dual-layer stacked virtual display frames — distinct from Mockingbird)
  apps['virt-manager'] = wrapSvg(
    'virtm',
    `
    <rect x="26" y="16" width="86" height="62" rx="10" fill="url(#virtm-glass-deep)" stroke="url(#virtm-glass-bevel)" stroke-width="1.8"/>
    <rect x="14" y="42" width="86" height="62" rx="10" fill="url(#virtm-glass)" stroke="url(#virtm-glass-bevel)" stroke-width="1.9"/>
    <path d="M 18 46 L 96 46 L 96 66 C 72 60 44 62 18 70 Z" fill="url(#virtm-sheen)"/>
    ${neonPath('M 36 16 L 102 16 C 108 16 112 20 112 26 L 112 68 C 112 74 108 78 102 78 L 100 78', 'virtm', 2.0)}
    ${neonPath('M 24 42 L 90 42 C 96 42 100 46 100 52 L 100 94 C 100 100 96 104 90 104 L 24 104 C 18 104 14 100 14 94 L 14 52 C 14 46 18 42 24 42 Z', 'virtm', 2.3)}
    ${neonPath('M 34 62 L 46 84 L 58 62 M 66 84 L 66 62 L 76 76 L 86 62 L 86 84', 'virtm', 2.4, 'neon-h')}
    `
  );

  // 56. Wine / Winecfg (frosted crystal goblet with luminous neon fluid meniscus — distinct from Mockingbird)
  apps['wine'] = wrapSvg(
    'wine',
    `
    <path d="M 36 16 L 92 16 L 88 54 C 86 72 76 80 64 80 C 52 80 42 72 40 54 Z" fill="url(#wine-glass-deep)" stroke="url(#wine-glass-bevel)" stroke-width="1.9"/>
    <path d="M 40 46 C 52 40 76 52 88 46 L 86 58 C 84 70 75 78 64 78 C 53 78 44 70 42 58 Z" fill="url(#wine-glass)"/>
    ${neonPath('M 36 16 L 92 16 L 88 54 C 86 72 76 80 64 80 C 52 80 42 72 40 54 Z', 'wine', 2.3)}
    ${neonPath('M 42 46 C 54 40 74 52 86 46 M 64 80 L 64 110 M 44 110 L 84 110', 'wine', 2.6, 'neon-h')}
    `
  );

  // 57. Goshawk Settings / Control Centre (frosted neon triple-slider control deck — distinct from KDE System Settings gear)
  apps['goshawk-settings'] = wrapSvg(
    'gset',
    `
    <rect x="14" y="18" width="100" height="92" rx="18" fill="url(#gset-glass-deep)" stroke="url(#gset-glass-bevel)" stroke-width="1.9"/>
    <path d="M 18 22 L 110 22 L 110 48 C 80 42 48 44 18 52 Z" fill="url(#gset-sheen)"/>
    ${neonPath('M 32 18 L 96 18 C 106 18 114 26 114 36 L 114 92 C 114 102 106 110 96 110 L 32 110 C 22 110 14 102 14 92 L 14 36 C 14 26 22 18 32 18 Z', 'gset', 2.2)}
    ${neonPath('M 30 42 L 98 42 M 30 64 L 98 64 M 30 86 L 98 86', 'gset', 2.3, 'neon-h')}
    ${neonCircle(48, 42, 7.5, 'gset', 2.4, '#0B1B2E')}
    ${neonCircle(80, 64, 7.5, 'gset', 2.4, '#0B1B2E')}
    ${neonCircle(54, 86, 7.5, 'gset', 2.4, '#0B1B2E')}
    `
  );

  // 58. CachyOS / System Welcome & Tweaks (frosted hexagonal tuning compass — distinct from System Settings)
  apps['cachyos-hello'] = wrapSvg(
    'chello',
    `
    <path d="M 64 12 L 110 38 L 110 90 L 64 116 L 18 90 L 18 38 Z" fill="url(#chello-glass-deep)" stroke="url(#chello-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 16 L 106 40 L 106 58 C 78 50 50 52 22 60 L 22 40 Z" fill="url(#chello-sheen)"/>
    ${neonPath('M 64 12 L 110 38 L 110 90 L 64 116 L 18 90 L 18 38 Z', 'chello', 2.3)}
    ${neonPath('M 64 34 L 78 64 L 64 94 L 50 64 Z M 42 64 L 86 64', 'chello', 2.5, 'neon-h')}
    `
  );

  // 59. Kingfisher / Goshawk Office (frosted sleek folded document + luminous wing nib — distinct from LibreOffice)
  apps['kingfisher'] = wrapSvg(
    'kfish',
    `
    <path d="M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z" fill="url(#kfish-glass-deep)" stroke="url(#kfish-glass-bevel)" stroke-width="1.9"/>
    <path d="M 28 18 L 80 18 L 100 38 L 100 56 C 74 48 48 50 28 58 Z" fill="url(#kfish-sheen)"/>
    ${neonPath('M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z M 82 14 L 82 36 L 104 36', 'kfish', 2.2)}
    ${neonPath('M 38 82 C 48 58 68 48 92 48 C 78 60 72 72 68 88 C 60 80 50 80 38 82 Z', 'kfish', 2.4, 'neon-h')}
    `
  );

  // 60. LibreOffice Calc (frosted document with glowing neon spreadsheet grid & bars — distinct from Writer)
  apps['libreoffice-calc'] = wrapSvg(
    'localc',
    `
    <path d="M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z" fill="url(#localc-glass-deep)" stroke="url(#localc-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z M 82 14 L 82 36 L 104 36', 'localc', 2.2)}
    ${neonPath('M 38 54 L 90 54 L 90 98 L 38 98 Z M 38 70 L 90 70 M 38 84 L 90 84 M 56 54 L 56 98 M 74 54 L 74 98', 'localc', 2.0, 'neon-h')}
    `
  );

  // 61. LibreOffice Impress (frosted presentation board with glowing pie & slide lines — distinct from Writer)
  apps['libreoffice-impress'] = wrapSvg(
    'loimp',
    `
    <rect x="14" y="20" width="100" height="72" rx="12" fill="url(#loimp-glass-deep)" stroke="url(#loimp-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 26 20 L 102 20 C 109 20 114 25 114 32 L 114 80 C 114 87 109 92 102 92 L 26 92 C 19 92 14 87 14 80 L 14 32 C 14 25 19 20 26 20 Z', 'loimp', 2.2)}
    ${neonPath('M 64 92 L 64 112 M 44 112 L 84 112 M 66 44 L 98 44 M 66 58 L 94 58 M 66 72 L 88 72', 'loimp', 2.3, 'neon-h')}
    ${neonCircle(44, 56, 14, 'loimp', 2.2)}
    `
  );

  // 62. LibreOffice Draw (frosted vector canvas with glowing triangle & circle — distinct from Writer)
  apps['libreoffice-draw'] = wrapSvg(
    'lodraw',
    `
    <path d="M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z" fill="url(#lodraw-glass-deep)" stroke="url(#lodraw-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 24 14 L 82 14 L 104 36 L 104 114 L 24 114 Z M 82 14 L 82 36 L 104 36', 'lodraw', 2.2)}
    ${neonCircle(52, 62, 13, 'lodraw', 2.2)}
    ${neonPath('M 62 96 L 78 66 L 94 96 Z', 'lodraw', 2.3, 'neon-h')}
    `
  );

  // 63. Krita Digital Painting (frosted artist palette orb with glowing brush stroke — distinct from GIMP)
  apps['krita'] = wrapSvg(
    'krita',
    `
    <circle cx="64" cy="64" r="46" fill="url(#krita-glass-deep)" stroke="url(#krita-glass-bevel)" stroke-width="1.9"/>
    <path d="M 24 44 C 38 22 90 22 104 44 C 82 36 46 38 24 48 Z" fill="url(#krita-sheen)"/>
    ${neonCircle(64, 64, 46, 'krita', 2.2)}
    ${neonPath('M 24 24 L 68 68 C 76 76 80 86 72 94 C 64 102 52 94 52 84 C 52 78 58 72 64 72', 'krita', 2.8)}
    ${neonCircle(86, 42, 6, 'krita', 2.0)}
    `
  );

  // 64. Inkscape Vector Studio (frosted faceted ink mountain peak with bezier node — distinct from GIMP)
  apps['inkscape'] = wrapSvg(
    'inksc',
    `
    <path d="M 64 14 L 114 82 L 94 98 L 80 90 L 64 110 L 48 90 L 34 98 L 14 82 Z" fill="url(#inksc-glass-deep)" stroke="url(#inksc-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 18 L 86 48 L 72 44 L 64 56 L 56 44 L 42 48 Z" fill="url(#inksc-sheen)"/>
    ${neonPath('M 64 14 L 114 82 L 94 98 L 80 90 L 64 110 L 48 90 L 34 98 L 14 82 Z', 'inksc', 2.3)}
    ${neonPath('M 44 50 L 56 42 L 64 54 L 72 42 L 84 50', 'inksc', 2.4, 'neon-h')}
    `
  );

  // 65. Pavucontrol / Volume Mixer (frosted vertical audio fader console — distinct from Audacity)
  apps['pavucontrol'] = wrapSvg(
    'pavu',
    `
    <rect x="16" y="18" width="96" height="92" rx="16" fill="url(#pavu-glass-deep)" stroke="url(#pavu-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 32 18 L 96 18 C 105 18 112 25 112 34 L 112 94 C 112 103 105 110 96 110 L 32 110 C 23 110 16 103 16 94 L 16 34 C 16 25 23 18 32 18 Z', 'pavu', 2.1)}
    ${neonPath('M 40 34 L 40 94 M 64 34 L 64 94 M 88 34 L 88 94', 'pavu', 2.3, 'neon-v')}
    ${neonPath('M 32 52 L 48 52 M 56 74 L 72 74 M 80 46 L 96 46', 'pavu', 3.4, 'neon-h')}
    `
  );

  // 66. EasyEffects DSP (frosted glass EQ frequency curve — distinct from Audacity)
  apps['easyeffects'] = wrapSvg(
    'eeff',
    `
    <rect x="14" y="22" width="100" height="84" rx="16" fill="url(#eeff-glass-deep)" stroke="url(#eeff-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 30 22 L 98 22 C 107 22 114 29 114 38 L 114 90 C 114 99 107 106 98 106 L 30 106 C 21 106 14 99 14 90 L 14 38 C 14 29 21 22 30 22 Z', 'eeff', 2.1)}
    ${neonPath('M 24 72 C 38 72 42 40 56 40 C 70 40 72 86 86 86 C 96 86 100 60 106 60', 'eeff', 3.0, 'neon-h')}
    ${neonCircle(56, 40, 4.5, 'eeff', 2.0, '#E8FFFF')}
    ${neonCircle(86, 86, 4.5, 'eeff', 2.0, '#E8FFFF')}
    `
  );

  // 67. Lutris Game Manager (frosted neon arcade joystick on crystal base — distinct from generic gamepad)
  apps['lutris'] = wrapSvg(
    'lutris',
    `
    <path d="M 18 82 L 40 66 L 88 66 L 110 82 L 104 106 L 24 106 Z" fill="url(#lutris-glass-deep)" stroke="url(#lutris-glass-bevel)" stroke-width="1.9"/>
    ${neonPath('M 18 82 L 40 66 L 88 66 L 110 82 L 104 106 L 24 106 Z M 22 86 L 106 86', 'lutris', 2.2)}
    ${neonPath('M 64 36 L 64 78', 'lutris', 3.4, 'neon-v')}
    ${neonCircle(64, 28, 14, 'lutris', 2.6, 'url(#lutris-glass)')}
    ${neonCircle(88, 76, 4.5, 'lutris', 2.0)}
    `
  );

  // 68. Heroic Games Launcher (frosted neon knight shield & twin sword chevron)
  apps['heroic'] = wrapSvg(
    'heroic',
    `
    <path d="M 64 12 L 108 30 L 98 84 L 64 116 L 30 84 L 20 30 Z" fill="url(#heroic-glass-deep)" stroke="url(#heroic-glass-bevel)" stroke-width="1.9"/>
    <path d="M 64 16 L 102 32 L 96 54 C 74 48 54 50 28 56 L 26 32 Z" fill="url(#heroic-sheen)"/>
    ${neonPath('M 64 12 L 108 30 L 98 84 L 64 116 L 30 84 L 20 30 Z', 'heroic', 2.3)}
    ${neonPath('M 48 42 L 48 84 M 80 42 L 80 84 M 48 64 L 80 64 M 64 30 L 64 96', 'heroic', 2.6, 'neon-h')}
    `
  );

  // 69. Global Menu Widget (floating frosted neon 3-bar application menu with luminous top highlight)
  apps['application-menu'] = wrapSvg(
    'appmenu',
    `
    <circle cx="64" cy="64" r="50" fill="url(#appmenu-ambient)"/>
    <rect x="16" y="24" width="96" height="18" rx="9" fill="url(#appmenu-glass)" stroke="url(#appmenu-glass-bevel)" stroke-width="1.4"/>
    <rect x="16" y="55" width="96" height="18" rx="9" fill="url(#appmenu-glass-deep)" stroke="url(#appmenu-glass-bevel)" stroke-width="1.4"/>
    <rect x="16" y="86" width="74" height="18" rx="9" fill="url(#appmenu-glass-deep)" stroke="url(#appmenu-glass-bevel)" stroke-width="1.4"/>
    ${neonPath('M 25 24 L 103 24 C 108 24 112 28 112 33 C 112 38 108 42 103 42 L 25 42 C 20 42 16 38 16 33 C 16 28 20 24 25 24 Z', 'appmenu', 2.4, 'neon-h')}
    ${neonPath('M 25 55 L 103 55 C 108 55 112 59 112 64 C 112 69 108 73 103 73 L 25 73 C 20 73 16 69 16 64 C 16 59 20 55 25 55 Z', 'appmenu', 2.3, 'neon-h')}
    ${neonPath('M 25 86 L 81 86 C 86 86 90 90 90 95 C 90 100 86 104 81 104 L 25 104 C 20 104 16 100 16 95 C 16 90 20 86 25 86 Z', 'appmenu', 2.3, 'neon-h')}
    ${neonCircle(104, 95, 6, 'appmenu', 2.2, '#E8FFFF')}
    `
  );

  // 70. Goshawk Active App Title Widget (floating frosted neon window header bar with glowing active indicator)
  apps['goshawk-active-app'] = wrapSvg(
    'actapp',
    `
    <circle cx="64" cy="64" r="50" fill="url(#actapp-ambient)"/>
    <rect x="12" y="26" width="104" height="76" rx="14" fill="url(#actapp-glass-deep)" stroke="url(#actapp-glass-bevel)" stroke-width="1.8"/>
    <path d="M 16 30 L 112 30 L 112 52 L 16 52 Z" fill="url(#actapp-glass)"/>
    ${neonPath('M 26 26 L 102 26 C 110 26 116 32 116 40 L 116 88 C 116 96 110 102 102 102 L 26 102 C 18 102 12 96 12 88 L 12 40 C 12 32 18 26 26 26 Z', 'actapp', 2.3)}
    ${neonPath('M 14 52 L 114 52 M 28 39 L 74 39', 'actapp', 2.6, 'neon-h')}
    ${neonCircle(90, 39, 3.6, 'actapp', 1.9, '#E8FFFF')}
    ${neonCircle(102, 39, 3.6, 'actapp', 1.9)}
    ${neonPath('M 30 70 L 82 70 M 30 84 L 62 84', 'actapp', 2.2, 'neon-h')}
    `
  );

  return apps;
}

function buildPlaceIcons(): Record<string, string> {
  return {
    folder: makeFolderSvg('fld'),
    'user-home': makeFolderSvg(
      'fld-home',
      neonPath('M 46 76 L 64 60 L 82 76 M 52 74 L 52 94 L 76 94 L 76 74', 'fld-home', 2.4)
    ),
    'folder-downloads': makeFolderSvg(
      'fld-dl',
      neonPath('M 64 58 L 64 92 M 50 78 L 64 92 L 78 78', 'fld-dl', 2.8)
    ),
    'folder-documents': makeFolderSvg(
      'fld-doc',
      neonPath('M 46 64 L 82 64 M 46 76 L 82 76 M 46 88 L 68 88', 'fld-doc', 2.6, 'neon-h')
    ),
    'folder-pictures': makeFolderSvg(
      'fld-pic',
      `${neonPath('M 42 92 L 56 72 L 66 84 L 76 68 L 88 92', 'fld-pic', 2.4, 'neon-h')}\n  ${neonCircle(52, 62, 4.5, 'fld-pic', 1.9)}`
    ),
    'folder-music': makeFolderSvg(
      'fld-mus',
      `${neonPath('M 56 88 L 56 62 L 78 58 L 78 84', 'fld-mus', 2.4)}\n  ${neonCircle(51, 88, 5, 'fld-mus', 2.1)}\n  ${neonCircle(73, 84, 5, 'fld-mus', 2.1)}`
    ),
    'folder-videos': makeFolderSvg(
      'fld-vid',
      neonPath('M 54 61 L 80 76 L 54 91 Z', 'fld-vid', 2.6)
    ),
    'folder-games': makeFolderSvg(
      'fld-gam',
      neonPath('M 46 66 C 52 66 56 68 64 68 C 72 68 76 66 82 66 C 89 66 93 74 92 84 C 91 90 86 92 82 88 L 77 82 L 51 82 L 46 88 C 42 92 37 90 36 84 C 35 74 39 66 46 66 Z', 'fld-gam', 2.2)
    ),
    'folder-development': makeFolderSvg(
      'fld-dev',
      neonPath('M 52 65 L 40 76 L 52 87 M 76 65 L 88 76 L 76 87 M 68 62 L 60 90', 'fld-dev', 2.4)
    ),
    'user-desktop': wrapSvg(
      'desktop',
      `
      <ellipse cx="64" cy="114" rx="34" ry="5" fill="#040B14" fill-opacity="0.34"/>
      <rect x="14" y="20" width="100" height="68" rx="10" fill="url(#desktop-glass-deep)" stroke="url(#desktop-glass-bevel)" stroke-width="1.9"/>
      <path d="M 18 24 L 110 24 L 110 48 C 80 42 48 44 18 52 Z" fill="url(#desktop-sheen)"/>
      ${neonPath('M 24 20 L 104 20 C 110 20 114 24 114 30 L 114 78 C 114 84 110 88 104 88 L 24 88 C 18 88 14 84 14 78 L 14 30 C 14 24 18 20 24 20 Z', 'desktop', 2.3)}
      ${neonPath('M 64 88 L 64 106 M 42 106 L 86 106', 'desktop', 2.8, 'neon-h')}
      `
    ),
    'user-trash': wrapSvg(
      'trash',
      `
      <ellipse cx="64" cy="116" rx="34" ry="5" fill="#040B14" fill-opacity="0.34"/>
      <path d="M 28 34 L 100 34 L 92 106 C 91 111 87 114 82 114 L 46 114 C 41 114 37 111 36 106 Z" fill="url(#trash-glass-deep)" stroke="url(#trash-glass-bevel)" stroke-width="1.9"/>
      <path d="M 20 26 L 108 26 L 106 34 L 22 34 Z" fill="url(#trash-glass)" stroke="url(#trash-glass-bevel)" stroke-width="1.7"/>
      ${neonPath('M 48 26 L 52 16 L 76 16 L 80 26 M 20 28 L 108 28 M 28 34 L 36 106 C 37 111 41 114 46 114 L 82 114 C 87 114 91 111 92 106 L 100 34', 'trash', 2.2)}
      ${neonPath('M 48 48 L 50 98 M 64 48 L 64 98 M 80 48 L 78 98', 'trash', 2.2, 'neon-v')}
      `
    ),
    'user-trash-full': wrapSvg(
      'trashfull',
      `
      <ellipse cx="64" cy="116" rx="34" ry="5" fill="#040B14" fill-opacity="0.34"/>
      <path d="M 28 36 L 100 36 L 92 106 C 91 111 87 114 82 114 L 46 114 C 41 114 37 111 36 106 Z" fill="url(#trashfull-glass-deep)" stroke="url(#trashfull-glass-bevel)" stroke-width="1.9"/>
      <path d="M 36 36 L 50 20 L 66 28 L 80 18 L 92 36 Z" fill="url(#trashfull-glass)" stroke="url(#trashfull-neon-h)" stroke-width="2"/>
      ${neonPath('M 22 34 L 106 34 M 28 36 L 36 106 C 37 111 41 114 46 114 L 82 114 C 87 114 91 111 92 106 L 100 36', 'trashfull', 2.3)}
      ${neonPath('M 48 50 L 50 98 M 64 50 L 64 98 M 80 50 L 78 98', 'trashfull', 2.4, 'neon-v')}
      `
    ),
  };
}

function buildDeviceIcons(): Record<string, string> {
  return {
    'drive-harddisk': makeDriveSvg('drv-hdd', 'hdd'),
    'drive-harddisk-solidstate': makeDriveSvg('drv-ssd', 'ssd'),
    'drive-harddisk-root': makeDriveSvg('drv-sys', 'system'),
    'drive-removable-media': makeDriveSvg('drv-usb', 'usb'),
    'drive-optical': makeDriveSvg('drv-opt', 'optical'),
    'network-server': makeDriveSvg('drv-net', 'network'),
    computer: wrapSvg(
      'comp',
      `
      <ellipse cx="64" cy="114" rx="46" ry="5" fill="#040B14" fill-opacity="0.34"/>
      <rect x="10" y="24" width="68" height="58" rx="9" fill="url(#comp-glass-deep)" stroke="url(#comp-glass-bevel)" stroke-width="1.8"/>
      <path d="M 14 28 L 74 28 L 74 48 C 54 43 32 45 14 52 Z" fill="url(#comp-sheen)"/>
      <rect x="84" y="18" width="34" height="88" rx="8" fill="url(#comp-glass-deep)" stroke="url(#comp-glass-bevel)" stroke-width="1.8"/>
      <path d="M 88 22 L 114 22 L 114 48 C 105 44 96 45 88 50 Z" fill="url(#comp-sheen)"/>
      ${neonPath('M 19 24 L 69 24 C 74 24 78 28 78 33 L 78 73 C 78 78 74 82 69 82 L 19 82 C 14 82 10 78 10 73 L 10 33 C 10 28 14 24 19 24 Z', 'comp', 2.1)}
      ${neonPath('M 44 82 L 44 102 M 26 102 L 62 102', 'comp', 2.4, 'neon-h')}
      ${neonPath('M 92 18 L 110 18 C 114 18 118 22 118 26 L 118 98 C 118 102 114 106 110 106 L 92 106 C 88 106 84 102 84 98 L 84 26 C 84 22 88 18 92 18 Z', 'comp', 2.1)}
      ${neonPath('M 92 32 L 110 32 M 92 42 L 110 42 M 92 52 L 110 52', 'comp', 2.0, 'neon-h')}
      ${neonCircle(101, 90, 4.5, 'comp', 2.0)}
      `
    ),
    'audio-headphones': buildAppIcons()['audacity'],
    'video-display': wrapSvg(
      'vdisp',
      `
      <rect x="12" y="20" width="104" height="68" rx="10" fill="url(#vdisp-glass-deep)" stroke="url(#vdisp-glass-bevel)" stroke-width="1.9"/>
      ${neonPath('M 22 20 L 106 20 C 112 20 116 24 116 30 L 116 78 C 116 84 112 88 106 88 L 22 88 C 16 88 12 84 12 78 L 12 30 C 12 24 16 20 22 20 Z', 'vdisp', 2.4)}
      ${neonPath('M 42 106 L 86 106 M 64 88 L 64 106', 'vdisp', 2.6, 'neon-h')}
      `
    ),
    printer: wrapSvg(
      'prn',
      `
      <rect x="34" y="16" width="60" height="28" rx="4" fill="url(#prn-glass)" stroke="url(#prn-glass-bevel)" stroke-width="1.6"/>
      <rect x="16" y="42" width="96" height="44" rx="10" fill="url(#prn-glass-deep)" stroke="url(#prn-glass-bevel)" stroke-width="1.9"/>
      <rect x="34" y="72" width="60" height="38" rx="5" fill="url(#prn-glass)" stroke="url(#prn-glass-bevel)" stroke-width="1.6"/>
      ${neonPath('M 26 42 L 102 42 C 108 42 112 46 112 52 L 112 76 C 112 82 108 86 102 86 L 94 86 M 34 86 L 26 86 C 20 86 16 82 16 76 L 16 52 C 16 46 20 42 26 42 Z', 'prn', 2.2)}
      ${neonPath('M 34 72 L 94 72 L 94 110 L 34 110 Z M 44 86 L 84 86 M 44 96 L 74 96', 'prn', 2.0)}
      ${neonCircle(96, 56, 4, 'prn', 1.8)}
      `
    ),
  };
}

// Strict same-app Freedesktop / KDE Plasma 6 / Flatpak symlink aliases
// (Different apps never reuse another app's icon — each distinct app gets its own dedicated icon or custom Prism glyph!)
const APP_ALIASES: Record<string, string[]> = {
  dolphin: ['org.kde.dolphin', 'system-file-manager'],
  konsole: ['org.kde.konsole', 'utilities-terminal'],
  systemsettings: ['org.kde.systemsettings', 'preferences-system'],
  'goshawk-settings': ['apexos-control-centre', 'goshawk-control-centre', 'gnome-control-center', 'xfce4-settings'],
  'cachyos-hello': ['cachyos-settings', 'cachyos-welcome'],
  firefox: ['org.mozilla.firefox', 'firefox-esr', 'firefox-developer-edition'],
  'brave-browser': ['brave', 'brave-desktop', 'com.brave.Browser'],
  'google-chrome': ['chrome', 'google-chrome-stable', 'com.google.Chrome'],
  aegis: ['aegis-browser', 'goshawk-aegis', 'org.goshawk.aegis'],
  steam: ['com.valvesoftware.Steam', 'steam-native', 'steam_icon_0'],
  'input-gaming': ['applications-games', 'gamepad'],
  lutris: ['net.lutris.Lutris'],
  heroic: ['heroic-games-launcher', 'com.heroicgameslauncher.hgl'],
  'nvidia-settings': ['nvidia'],
  code: ['visual-studio-code', 'com.visualstudio.code', 'code-oss'],
  discord: ['com.discordapp.Discord', 'discord-canary', 'discord-ptb'],
  spotify: ['spotify-client', 'com.spotify.Client'],
  vlc: ['org.videolan.VLC'],
  mpv: ['io.mpv.Mpv', 'celluloid', 'io.github.celluloid_player.Celluloid'],
  haruna: ['org.kde.haruna'],
  kodi: ['tv.kodi.Kodi'],
  stremio: ['com.stremio.Stremio'],
  'obs-studio': ['obs', 'com.obsproject.Studio'],
  telegram: ['telegram-desktop', 'org.telegram.desktop'],
  blender: ['org.blender.Blender'],
  discover: ['org.kde.discover', 'plasmadiscover'],
  'plasma-systemmonitor': ['org.kde.plasma-systemmonitor', 'utilities-system-monitor', 'ksysguard'],
  mockingbird: ['mockingbird-windows-start', 'org.goshawk.mockingbird'],
  virtualbox: ['virtualbox-ose', 'oracle-virtualbox'],
  'virt-manager': ['org.gnome.Boxes', 'qemu'],
  wine: ['winecfg', 'wine-winecfg', 'wine-uninstaller'],
  kate: ['org.kde.kate', 'kwrite', 'org.kde.kwrite'],
  spectacle: ['org.kde.spectacle', 'accessories-screenshot'],
  kcalc: ['org.kde.kcalc', 'accessories-calculator'],
  thunderbird: ['org.mozilla.Thunderbird'],
  ark: ['org.kde.ark', 'utilities-file-archiver'],
  gwenview: ['org.kde.gwenview', 'image-viewer'],
  gimp: ['org.gimp.GIMP'],
  krita: ['org.kde.krita'],
  inkscape: ['org.inkscape.Inkscape'],
  kdenlive: ['org.kde.kdenlive'],
  obsidian: ['md.obsidian.Obsidian'],
  bitwarden: ['com.bitwarden.desktop'],
  qbittorrent: ['org.qbittorrent.qBittorrent'],
  audacity: ['org.audacityteam.Audacity'],
  lyrebird: ['goshawk-lyrebird', 'org.goshawk.lyrebird'],
  pavucontrol: ['pavucontrol-qt', 'multimedia-volume-control'],
  easyeffects: ['com.github.wwmm.easyeffects'],
  'libreoffice-writer': ['libreoffice-startcenter'],
  'libreoffice-calc': ['libreoffice-math'],
  'libreoffice-impress': [],
  'libreoffice-draw': ['libreoffice-base'],
  kingfisher: ['goshawk-office', 'org.goshawk.kingfisher'],
  docker: ['docker-desktop'],
  'goshawk-assistant': ['merlin', 'merlin-assistant', 'org.goshawk.merlin', 'com.goshawkos.merlin'],
  condor: ['goshawk-condor', 'org.goshawk.condor', 'com.goshawkos.condor', 'goshawk-store', 'condor-store'],
  'goshawk-cleaner': ['vulture', 'goshawk-vulture', 'org.goshawk.vulture'],
  nextcloud: ['com.nextcloud.desktopclient.nextcloud'],
  'goshawk-logo': ['apexos-logo', 'distributor-logo', 'calamares', 'install-apexos', 'gannet'],
  kestrel: ['kestrel-launcher', 'kestrel-logo', 'goshawk-kestrel', 'goshawk-launcher', 'goshawk-start', 'start-here', 'start-here-kde', 'start-here-kde-symbolic', 'start-here-symbolic'],
  'goshawk-app-grid': ['launchpad-grid', 'org.goshawk.launchpad', 'goshawk-launchpad', 'goshawk-appgrid', 'view-app-grid-symbolic', 'view-app-grid', 'application-grid'],
  'application-menu': ['open-menu', 'open-menu-symbolic', 'show-menu', 'application-menu-symbolic', 'org.kde.plasma.appmenu'],
  'goshawk-active-app': ['org.goshawk.windowtitle', 'goshawk-windowtitle'],
  kinfocenter: ['org.kde.kinfocenter'],
  kdeconnect: ['org.kde.kdeconnect', 'kdeconnect-indicator', 'org.kde.kdeconnect.app'],
  timeshift: ['timeshift-gtk'],
  skanpage: ['org.kde.skanpage'],
  'protonup-qt': ['net.davidotek.pupgui2'],
  kvantummanager: ['kvantum'],
  bluedevil: ['preferences-system-bluetooth'],
  'plasma-firewall': ['preferences-security-firewall', 'aegis-firewall'],
  okular: ['org.kde.okular'],
  kmenuedit: ['org.kde.kmenuedit'],
};

const PLACE_ALIASES: Record<string, string[]> = {
  folder: ['inode-directory', 'folder-open', 'folder-blue', 'folder-cyan', 'folder-green', 'folder-templates', 'folder-publicshare', 'folder-saved-search', 'folder-recent', 'folder-favorites', 'folder-root'],
  'user-home': ['folder-home', 'go-home'],
  'folder-downloads': ['folder-download'],
  'folder-documents': ['folder-text', 'folder-txt'],
  'folder-pictures': ['folder-images', 'folder-image', 'folder-photos'],
  'folder-music': ['folder-sound', 'folder-audio'],
  'folder-videos': ['folder-video', 'folder-movies'],
  'folder-development': ['folder-code', 'folder-script', 'folder-git'],
  'user-desktop': ['folder-desktop', 'desktop'],
  'user-trash': ['trash-empty', 'emptytrash'],
  'user-trash-full': ['trash-full', 'fulltrash'],
};

const DEVICE_ALIASES: Record<string, string[]> = {
  'drive-harddisk': ['drive-harddisk-ieee1394', 'drive-harddisk-scsi', 'drive-harddisk-usb', 'gnome-disks', 'org.gnome.DiskUtility', 'gparted', 'partitionmanager', 'org.kde.partitionmanager'],
  'drive-harddisk-solidstate': ['drive-harddisk-nvme', 'media-memory'],
  'drive-harddisk-root': ['drive-harddisk-system', 'drive-harddisk-encrypted'],
  'drive-removable-media': ['drive-removable-media-usb', 'drive-removable-media-usb-pendrive', 'media-flash', 'media-flash-sd-mmc', 'media-flash-memory-stick', 'balena-etcher', 'etcher', 'ventoy', 'isoimagewriter', 'org.kde.isoimagewriter', 'popsicle'],
  'drive-optical': ['media-optical', 'media-optical-dvd', 'media-optical-blu-ray', 'media-optical-audio'],
  'network-server': ['folder-remote', 'folder-network', 'network-workgroup', 'drive-multidisk', 'folder-cloud'],
  computer: ['computer-laptop', 'system-computer'],
  'audio-headphones': ['audio-card', 'audio-speakers', 'audio-headset'],
  'video-display': ['preferences-desktop-display', 'preferences-desktop-display-randr', 'kscreen'],
  printer: ['printer-network', 'preferences-devices-printer', 'system-config-printer', 'cups'],
};

function buildIndexTheme(): string {
  return `[Icon Theme]
Name=Goshawk Prism
Comment=Frosted translucent glass & electric blue-to-emerald neon icon theme with transparent floating silhouettes, System Settings icons & system tray icons (no backgrounds)
Inherits=Goshawk,Papirus-Dark,breeze-dark,hicolor
Example=folder
FollowsColorScheme=false
Directories=preferences/32,status/22,actions/22,scalable/apps,scalable/places,scalable/devices,scalable/mimetypes

[preferences/32]
Size=32
MinSize=16
MaxSize=512
Context=Categories
Type=Scalable

[status/22]
Size=22
MinSize=16
MaxSize=512
Context=Status
Type=Scalable

[actions/22]
Size=22
MinSize=16
MaxSize=512
Context=Actions
Type=Scalable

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
`;
}

function buildInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Goshawk Prism — Frosted Glass & Neon Icon Theme Installer + Live Missing-App Scanner
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
THEME_DIR_NAME="${THEME_NAME}"
SKIP_SCAN=0
SYSTEM_MODE=0
for arg in "\$@"; do
  case "\${arg}" in
    --system) SYSTEM_MODE=1 ;;
    --no-scan) SKIP_SCAN=1 ;;
  esac
done

if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  TARGET="/usr/share/icons/\${THEME_DIR_NAME}"
  echo "==> Installing Goshawk Prism icons system-wide into \${TARGET}..."
  \${SUDO} rm -rf "\${TARGET}"
  \${SUDO} mkdir -p /usr/share/icons /usr/local/bin
  \${SUDO} cp -a "\${SCRIPT_DIR}/\${THEME_DIR_NAME}" "\${TARGET}"
  if [[ -f "\${SCRIPT_DIR}/prism-icon-sync.py" ]]; then
    \${SUDO} install -m 755 "\${SCRIPT_DIR}/prism-icon-sync.py" /usr/local/bin/goshawk-prism-sync
    \${SUDO} mkdir -p /usr/share/applications
    \${SUDO} tee /usr/share/applications/goshawk-prism-sync.desktop >/dev/null <<'PRISMDESK'
[Desktop Entry]
Type=Application
Version=1.0
Name=Sync Prism Icons
GenericName=Prism Icon Generator
Comment=Scan installed apps and create missing Goshawk Prism icons
Exec=sh -c 'BIN="$HOME/.local/bin/goshawk-prism-sync"; [ -x "$BIN" ] || BIN="/usr/local/bin/goshawk-prism-sync"; OUT="$("$BIN" 2>&1)"; RC=$?; SUMMARY="$(echo "$OUT" | tail -n 3)"; if command -v notify-send >/dev/null 2>&1; then if [ "$RC" -eq 0 ]; then notify-send -i preferences-desktop-icons "Goshawk Prism Icons Synced" "$SUMMARY"; else notify-send -u critical -i dialog-error "Goshawk Prism Sync Failed" "$SUMMARY"; fi; fi'
Icon=preferences-desktop-icons
Terminal=false
Categories=Utility;Settings;
Keywords=prism;icons;sync;theme;goshawk;missing;
StartupNotify=false
PRISMDESK
    \${SUDO} chmod 644 /usr/share/applications/goshawk-prism-sync.desktop
    if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
      echo "==> Scanning this system for apps missing a Prism icon..."
      \${SUDO} python3 /usr/local/bin/goshawk-prism-sync --theme-dir "\${TARGET}" || true
    fi
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
  if [[ -n "\${SUDO_USER:-}" ]]; then
    USER_UID="$(id -u "\${SUDO_USER}" 2>/dev/null || true)"
    USER_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || true)"
    rm -f "\${USER_HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
    if [[ -n "\${USER_UID}" && -n "\${USER_HOME}" && -S "/run/user/\${USER_UID}/bus" ]]; then
      sudo -u "\${SUDO_USER}" env HOME="\${USER_HOME}" XDG_RUNTIME_DIR="/run/user/\${USER_UID}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${USER_UID}/bus" bash -c 'for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do [[ -x "$pci" ]] && "$pci" Goshawk-Prism >/dev/null 2>&1 && break || true; done; KW="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"; [[ -n "$KW" ]] && "$KW" --file kdeglobals --group Icons --key Theme Goshawk-Prism || true; command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true' || true
    fi
  else
    rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
    for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
      [[ -x "\${pci}" ]] && "\${pci}" Goshawk-Prism >/dev/null 2>&1 && break || true
    done
    KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
    [[ -n "\${KWRITE}" ]] && "\${KWRITE}" --file kdeglobals --group Icons --key Theme Goshawk-Prism || true
    command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
  echo "Done! 'Goshawk Prism' installed and synced. Re-run 'goshawk-prism-sync' or click 'Sync Prism Icons' in your App Menu anytime."
  exit 0
fi

TARGET="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/\${THEME_DIR_NAME}"
BIN_DIR="\${HOME}/.local/bin"
APP_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/applications"
echo "==> Installing Goshawk Prism icons into \${TARGET}..."
mkdir -p "$(dirname "\${TARGET}")" "\${BIN_DIR}" "\${APP_DIR}"
rm -rf "\${TARGET}"
cp -a "\${SCRIPT_DIR}/\${THEME_DIR_NAME}" "\${TARGET}"
if [[ -f "\${SCRIPT_DIR}/prism-icon-sync.py" ]]; then
  install -m 755 "\${SCRIPT_DIR}/prism-icon-sync.py" "\${BIN_DIR}/goshawk-prism-sync"
  cat <<'PRISMDESK' > "\${APP_DIR}/goshawk-prism-sync.desktop"
[Desktop Entry]
Type=Application
Version=1.0
Name=Sync Prism Icons
GenericName=Prism Icon Generator
Comment=Scan installed apps and create missing Goshawk Prism icons
Exec=sh -c 'BIN="$HOME/.local/bin/goshawk-prism-sync"; [ -x "$BIN" ] || BIN="/usr/local/bin/goshawk-prism-sync"; OUT="$("$BIN" 2>&1)"; RC=$?; SUMMARY="$(echo "$OUT" | tail -n 3)"; if command -v notify-send >/dev/null 2>&1; then if [ "$RC" -eq 0 ]; then notify-send -i preferences-desktop-icons "Goshawk Prism Icons Synced" "$SUMMARY"; else notify-send -u critical -i dialog-error "Goshawk Prism Sync Failed" "$SUMMARY"; fi; fi'
Icon=preferences-desktop-icons
Terminal=false
Categories=Utility;Settings;
Keywords=prism;icons;sync;theme;goshawk;missing;
StartupNotify=false
PRISMDESK
  chmod 644 "\${APP_DIR}/goshawk-prism-sync.desktop"
  if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
    echo "==> Scanning this system for apps missing a Prism icon..."
    python3 "\${BIN_DIR}/goshawk-prism-sync" --theme-dir "\${TARGET}" || true
  fi
fi
rm -f "\${HOME}/.cache/icon-cache.kcache" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${TARGET}" >/dev/null 2>&1 || true
for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
  [[ -x "\${pci}" ]] && "\${pci}" Goshawk-Prism >/dev/null 2>&1 && break || true
done
KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
[[ -n "\${KWRITE}" ]] && "\${KWRITE}" --file kdeglobals --group Icons --key Theme Goshawk-Prism || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "Done! 'Goshawk Prism' installed, synced with your apps, and activated."
echo "Tip: Click 'Sync Prism Icons' in your App Menu or run ~/.local/bin/goshawk-prism-sync anytime after installing new apps."
`;
}

function writeCategoryAt(
  dir: string,
  icons: Record<string, string>,
  aliases: Record<string, string[]>
): { canonical: number; total: number } {
  fs.mkdirSync(dir, { recursive: true });
  let canonical = 0;
  let total = 0;
  for (const [name, svg] of Object.entries(icons)) {
    fs.writeFileSync(path.join(dir, `${name}.svg`), svg, 'utf8');
    canonical++;
    total++;
    for (const alias of aliases[name] || []) {
      const linkPath = path.join(dir, `${alias}.svg`);
      try {
        if (fs.existsSync(linkPath) || fs.lstatSync(linkPath)) fs.unlinkSync(linkPath);
      } catch {}
      fs.symlinkSync(`${name}.svg`, linkPath);
      total++;
    }
  }
  return { canonical, total };
}

function writeCategory(
  baseDir: string,
  subdir: string,
  icons: Record<string, string>,
  aliases: Record<string, string[]>
): { canonical: number; total: number } {
  return writeCategoryAt(path.join(baseDir, 'scalable', subdir), icons, aliases);
}

export function generateAndPackPrismIcons(rootDir = process.cwd()): {
  themeDir: string;
  tarPath: string;
  canonicalCount: number;
  totalCount: number;
} {
  const themeDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share', 'icons', THEME_NAME);
  fs.rmSync(themeDir, { recursive: true, force: true });
  fs.mkdirSync(themeDir, { recursive: true });
  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildIndexTheme(), 'utf8');

  const appIcons = buildAppIcons();
  const placeIcons = buildPlaceIcons();
  const deviceIcons = { ...buildDeviceIcons(), ...buildExtraDeviceIcons() };
  const mergedDeviceAliases = { ...DEVICE_ALIASES, ...EXTRA_DEVICE_ALIASES };
  const mimeIcons = buildMimeTypeIcons();
  const trayIcons = buildTrayStatusIcons();
  const settingsIcons = buildSystemSettingsIcons();

  // Merge key hardware/app frosted neon icons into preferences context too so System Settings
  // resolves Display, Printers, Bluetooth, Firewall, Game Controller, Removable Storage, KDE Connect,
  // and About System directly from preferences/32 without ever falling back to Breeze.
  const combinedSettingsIcons: Record<string, string> = { ...settingsIcons };
  const combinedSettingsAliases: Record<string, string[]> = { ...SYSTEM_SETTINGS_ALIASES };
  const bridgeFromApps: Array<[string, string[]]> = [
    ['systemsettings', ['preferences-system', 'org.kde.systemsettings']],
    ['bluedevil', ['preferences-system-bluetooth', 'bluetooth', 'kcm-bluetooth']],
    ['plasma-firewall', ['preferences-security-firewall', 'security-high', 'kcm-firewall']],
    ['input-gaming', ['input-gamepad', 'preferences-desktop-gaming', 'joystick', 'kcm-gamecontroller']],
    ['kdeconnect', ['org.kde.kdeconnect', 'kdeconnect-indicator', 'kcm-kdeconnect']],
    ['kinfocenter', ['org.kde.kinfocenter']],
    ['discover', ['org.kde.discover']],
  ];
  for (const [k, extraAliases] of bridgeFromApps) {
    if (appIcons[k] && !combinedSettingsIcons[k]) {
      combinedSettingsIcons[k] = appIcons[k];
      combinedSettingsAliases[k] = extraAliases;
    }
  }
  const bridgeFromDevices: Array<[string, string[]]> = [
    ['video-display', ['preferences-desktop-display', 'preferences-desktop-display-randr', 'kscreen', 'kcm-kscreen']],
    ['printer', ['preferences-devices-printer', 'print-manager', 'system-config-printer', 'cups', 'kcm-printer-manager']],
    ['drive-removable-media', ['device-notifier', 'drive-harddisk', 'kcm-device-automounter']],
  ];
  for (const [k, extraAliases] of bridgeFromDevices) {
    if (deviceIcons[k] && !combinedSettingsIcons[k]) {
      combinedSettingsIcons[k] = deviceIcons[k];
      combinedSettingsAliases[k] = extraAliases;
    }
  }

  const appStats = writeCategory(themeDir, 'apps', appIcons, APP_ALIASES);
  const placeStats = writeCategory(themeDir, 'places', placeIcons, PLACE_ALIASES);
  const deviceStats = writeCategory(themeDir, 'devices', deviceIcons, mergedDeviceAliases);
  const mimeStats = writeCategory(themeDir, 'mimetypes', mimeIcons, MIMETYPE_ALIASES);

  // Write System Settings neon icons to preferences/32 (Type=Scalable, MinSize=16, MaxSize=512)
  // so KDE Plasma 6 System Settings & KInfoCenter resolve 100% of KCM icons without duplicate directory trees.
  const settingsStats = writeCategoryAt(
    path.join(themeDir, 'preferences', '32'),
    combinedSettingsIcons,
    combinedSettingsAliases
  );

  // Also place glowing transparent Goshawk Prism start-button & app-grid logos at the theme root for panels/docks/splash/SDDM
  if (appIcons['goshawk-logo']) {
    fs.writeFileSync(path.join(themeDir, 'start-button.svg'), appIcons['goshawk-logo'], 'utf8');
    fs.writeFileSync(path.join(themeDir, 'start-button-emblem.svg'), appIcons['goshawk-logo'], 'utf8');
  }
  if (appIcons['goshawk-app-grid']) {
    fs.writeFileSync(path.join(themeDir, 'launchpad-grid.svg'), appIcons['goshawk-app-grid'], 'utf8');
  }

  // Write System Tray & Status icons into status/22 and actions/22 (both Type=Scalable, 16-512px)
  // so KDE Plasma 6 prioritizes Goshawk-Prism ahead of breeze-dark/Papirus-Dark for all tray icons.
  const trayStats = writeCategoryAt(path.join(themeDir, 'status', '22'), trayIcons, TRAY_STATUS_ALIASES);
  const actionKeys = new Set([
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
  ]);
  const actionIcons: Record<string, string> = {};
  const actionAliases: Record<string, string[]> = {};
  for (const k of actionKeys) {
    if (trayIcons[k]) {
      actionIcons[k] = trayIcons[k];
      actionAliases[k] = TRAY_STATUS_ALIASES[k] || [];
    }
  }
  if (appIcons['application-menu']) {
    actionIcons['application-menu'] = appIcons['application-menu'];
    actionAliases['application-menu'] = ['open-menu', 'open-menu-symbolic', 'show-menu', 'application-menu-symbolic'];
  }
  writeCategoryAt(path.join(themeDir, 'actions', '22'), actionIcons, actionAliases);

  // Also write canonical SVGs to public/goshawk-prism-preview for live website preview
  const previewDir = path.resolve(rootDir, 'public', 'goshawk-prism-preview');
  fs.rmSync(previewDir, { recursive: true, force: true });
  for (const [sub, map] of [
    ['apps', appIcons],
    ['places', placeIcons],
    ['devices', deviceIcons],
    ['mimetypes', mimeIcons],
    ['preferences', settingsIcons],
    ['status', trayIcons],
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
    trayStats.canonical;
  const totalCount =
    appStats.total +
    placeStats.total +
    deviceStats.total +
    mimeStats.total +
    settingsStats.total +
    trayStats.total;

  // Pack standalone archive with 1-click installer into public/goshawk-prism-icons.tar.gz
  const outTar = path.resolve(rootDir, 'public', 'goshawk-prism-icons.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-prism-pack-'));
  const pkgRoot = path.join(tmpRoot, 'goshawk-prism-icons');
  try {
    fs.mkdirSync(pkgRoot, { recursive: true });
    execFileSync('cp', ['-a', themeDir, path.join(pkgRoot, THEME_NAME)], { stdio: 'pipe' });
    const syncSrc = path.resolve(rootDir, 'scripts', 'prism-icon-sync.py');
    if (fs.existsSync(syncSrc)) {
      const syncDest = path.join(pkgRoot, 'prism-icon-sync.py');
      fs.copyFileSync(syncSrc, syncDest);
      fs.chmodSync(syncDest, 0o755);
      // Also ship goshawk-prism-sync in the Goshawk OS ISO image
      const isoBinDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'local', 'bin');
      fs.mkdirSync(isoBinDir, { recursive: true });
      const isoBinDest = path.join(isoBinDir, 'goshawk-prism-sync');
      fs.copyFileSync(syncSrc, isoBinDest);
      fs.chmodSync(isoBinDest, 0o755);
    }
    const instPath = path.join(pkgRoot, 'install-goshawk-prism-icons.sh');
    fs.writeFileSync(instPath, buildInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'goshawk-prism-icons'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(
      `[PrismIcons] Generated ${canonicalCount} handcrafted icons (${totalCount} total with aliases) -> ${outTar} (${kb} KB)`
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
  generateAndPackPrismIcons();
  process.exit(0);
}
