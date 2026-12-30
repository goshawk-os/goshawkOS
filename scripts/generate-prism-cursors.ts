import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

export const CURSOR_THEME_NAME = 'Goshawk-Prism-Cursors';
export const CURSOR_THEME_DISPLAY_NAME = 'Goshawk Prism';

const XCURSOR_SIZES = [24, 32, 36, 48, 64] as const;
const ANIM_FRAME_COUNT = 16;
const ANIM_FRAME_DELAY_MS = 55;

export interface CursorSpec {
  name: string;
  label: string;
  category: 'core' | 'actions' | 'resize' | 'creative';
  hotX: number; // on 64x64 coordinate grid
  hotY: number; // on 64x64 coordinate grid
  aliases: string[];
  animated?: boolean;
  renderFrame: (frameIndex: number, totalFrames: number) => string;
}

let clipSeq = 0;

function cursorDefs(): string {
  return `<defs>
  <linearGradient id="p-neon" gradientUnits="userSpaceOnUse" x1="8" y1="56" x2="56" y2="8">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="46%" stop-color="#00E5FF"/>
    <stop offset="100%" stop-color="#38FFB8"/>
  </linearGradient>
  <linearGradient id="p-neon-h" gradientUnits="userSpaceOnUse" x1="6" y1="32" x2="58" y2="32">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00E5FF"/>
    <stop offset="100%" stop-color="#38FFB8"/>
  </linearGradient>
  <linearGradient id="p-neon-v" gradientUnits="userSpaceOnUse" x1="32" y1="6" x2="32" y2="58">
    <stop offset="0%" stop-color="#38FFB8"/>
    <stop offset="50%" stop-color="#00E5FF"/>
    <stop offset="100%" stop-color="#1E82FF"/>
  </linearGradient>
  <linearGradient id="p-danger" gradientUnits="userSpaceOnUse" x1="10" y1="10" x2="54" y2="54">
    <stop offset="0%" stop-color="#FF6BA3"/>
    <stop offset="52%" stop-color="#FF2965"/>
    <stop offset="100%" stop-color="#FF9452"/>
  </linearGradient>
  <radialGradient id="p-blue-fill" cx="38%" cy="34%" r="68%">
    <stop offset="0%" stop-color="#103E82" stop-opacity="0.72"/>
    <stop offset="52%" stop-color="#081C40" stop-opacity="0.82"/>
    <stop offset="100%" stop-color="#040D20" stop-opacity="0.90"/>
  </radialGradient>
  <radialGradient id="p-danger-fill" cx="42%" cy="38%" r="66%">
    <stop offset="0%" stop-color="#78183C" stop-opacity="0.76"/>
    <stop offset="55%" stop-color="#360A1C" stop-opacity="0.86"/>
    <stop offset="100%" stop-color="#18050D" stop-opacity="0.92"/>
  </radialGradient>
  <linearGradient id="p-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#D8F4FF" stop-opacity="0.22"/>
    <stop offset="45%" stop-color="#1E82FF" stop-opacity="0.08"/>
    <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="p-orb" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#38FFB8" stop-opacity="0.78"/>
    <stop offset="48%" stop-color="#1E82FF" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
  </radialGradient>
  <filter id="p-glow" filterUnits="userSpaceOnUse" x="-16" y="-16" width="96" height="96">
    <feGaussianBlur stdDeviation="1.8"/>
  </filter>
  <filter id="p-inner-blur" filterUnits="userSpaceOnUse" x="-16" y="-16" width="96" height="96">
    <feGaussianBlur stdDeviation="3.2"/>
  </filter>
</defs>`;
}

function wrapCursorSvg(_id: string, body: string, sizePx = 64): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${sizePx}" height="${sizePx}">
${cursorDefs()}
${body}
</svg>
`;
}

/** Balanced dark obsidian glass + subtle electric-blue inner blur + crisp neon border */
function neonContour(
  d: string,
  _id: string,
  opts?: {
    fill?: string;
    grad?: 'neon' | 'neon-h' | 'neon-v' | 'danger';
    width?: number;
    coreColor?: string;
    closed?: boolean;
  }
): string {
  const isDanger = opts?.grad === 'danger';
  const isOpen = opts?.fill === 'none';
  const fill = opts?.fill ?? (isDanger ? 'url(#p-danger-fill)' : 'url(#p-blue-fill)');
  const grad = `url(#p-${opts?.grad ?? 'neon'})`;
  const rawW = opts?.width ?? 2.6;
  const w = Math.max(2.9, rawW * 1.18);
  const coreColor = opts?.coreColor ?? '#C4F6FF';
  const darkHalo = (w + 2.8).toFixed(2);
  const glowBlurW = (w * 1.65).toFixed(2);
  const coreW = Math.max(0.85, w * 0.28).toFixed(2);
  const join = 'round';
  const cap = 'round';

  const layers: string[] = [
    // 1. Crisp dark outer edge so neon border stays readable over bright white windows
    `<path d="${d}" fill="none" stroke="#020814" stroke-opacity="0.78" stroke-width="${darkHalo}" stroke-linejoin="${join}" stroke-linecap="${cap}"/>`,
    // 2. Soft Gaussian-blurred neon outer aura (restrained, non-blinding)
    `<path d="${d}" fill="none" stroke="${grad}" stroke-opacity="0.42" stroke-width="${glowBlurW}" stroke-linejoin="${join}" stroke-linecap="${cap}" filter="url(#p-glow)"/>`,
    // 3. Dark frosted obsidian-blue interior base fill
    `<path d="${d}" fill="${fill}" stroke="none"/>`,
  ];

  // 4. Clipped moody electric-blue inner blur softly radiating inside closed cursor bodies
  if (!isOpen) {
    const cid = `iclp-${++clipSeq}`;
    const innerColor = isDanger ? '#E0326D' : '#1E82FF';
    layers.push(
      `<clipPath id="${cid}"><path d="${d}"/></clipPath>`,
      `<g clip-path="url(#${cid})">`,
      `  <path d="${d}" fill="none" stroke="${innerColor}" stroke-opacity="0.72" stroke-width="7.8" stroke-linejoin="round" filter="url(#p-inner-blur)"/>`,
      `  <path d="${d}" fill="url(#p-sheen)"/>`,
      `</g>`
    );
  }

  // 5. Crisp medium-bold neon border + subtle ice-cyan glass-tube filament
  layers.push(
    `<path d="${d}" fill="none" stroke="${grad}" stroke-opacity="0.96" stroke-width="${w.toFixed(2)}" stroke-linejoin="${join}" stroke-linecap="${cap}"/>`,
    `<path d="${d}" fill="none" stroke="${coreColor}" stroke-opacity="0.54" stroke-width="${coreW}" stroke-linejoin="${join}" stroke-linecap="${cap}"/>`
  );

  return layers.join('\n  ');
}

function neonRingArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  sweepDeg: number,
  color: string,
  strokeW: number,
  opacity = 1
): string {
  const a0 = ((startDeg - 90) * Math.PI) / 180;
  const a1 = ((startDeg + sweepDeg - 90) * Math.PI) / 180;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  const large = sweepDeg > 180 ? 1 : 0;
  const d = `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  const boldW = strokeW * 1.05;
  return [
    `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${(opacity * 0.42).toFixed(2)}" stroke-width="${(boldW * 1.6).toFixed(2)}" stroke-linecap="round" filter="url(#p-glow)"/>`,
    `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${(opacity * 0.94).toFixed(2)}" stroke-width="${boldW.toFixed(2)}" stroke-linecap="round"/>`,
    `<path d="${d}" fill="none" stroke="#C4F6FF" stroke-opacity="${(opacity * 0.52).toFixed(2)}" stroke-width="${Math.max(0.85, boldW * 0.26).toFixed(2)}" stroke-linecap="round"/>`,
  ].join('\n  ');
}

/** Shared sculpted Goshawk Prism arrow silhouette with tip at (10, 6) */
function renderBaseArrow(id: string, mirrored = false): string {
  const arrowPath =
    'M 10 6 L 44.5 34.5 L 28.4 36.6 L 35.8 52.8 C 36.5 54.4 35.8 56.2 34.2 56.9 L 30.8 58.4 C 29.2 59.1 27.4 58.4 26.7 56.8 L 19.6 40.8 L 10 49.4 Z';
  const centerSpine = 'M 12.2 10.5 L 23.6 35.2';
  const tipSpark = '<circle cx="10.5" cy="6.7" r="1.4" fill="#C4F6FF" fill-opacity="0.85"/>';

  const inner = `
  ${neonContour(arrowPath, id, { width: 2.65 })}
  <path d="${centerSpine}" fill="none" stroke="#38B6FF" stroke-opacity="0.40" stroke-width="1.25" stroke-linecap="round"/>
  ${tipSpark}`;

  if (mirrored) {
    return `<g transform="translate(64, 0) scale(-1, 1)">${inner}</g>`;
  }
  return inner;
}

/** Compact sculpted prism arrow (tip at 10, 6) leaving clean bottom-right room for status badges */
function renderBadgeArrow(id: string): string {
  const arrowPath =
    'M 10 6 L 37.5 29.2 L 24.6 30.8 L 30.2 43.2 C 30.8 44.5 30.2 46.0 28.9 46.6 L 26.1 47.8 C 24.8 48.4 23.3 47.8 22.7 46.5 L 17.4 34.2 L 10 40.8 Z';
  return `
  ${neonContour(arrowPath, id, { width: 2.5 })}
  <circle cx="10.5" cy="6.7" r="1.35" fill="#C4F6FF" fill-opacity="0.82"/>`;
}

/** Circular frosted neon badge anchored at bottom-right (44, 44) */
function renderStatusBadge(
  _id: string,
  glyphSvg: string,
  opts?: { danger?: boolean; cx?: number; cy?: number; r?: number }
): string {
  const cx = opts?.cx ?? 44;
  const cy = opts?.cy ?? 44;
  const r = opts?.r ?? 13.5;
  const grad = opts?.danger ? 'url(#p-danger)' : 'url(#p-neon)';
  const fill = opts?.danger ? 'url(#p-danger-fill)' : 'url(#p-blue-fill)';
  const innerBlur = opts?.danger ? '#E0326D' : '#1E82FF';
  const core = opts?.danger ? '#FFD6E6' : '#C4F6FF';
  const cid = `bclp-${++clipSeq}`;
  return `
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#020814" stroke-opacity="0.78" stroke-width="5.6"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${grad}" stroke-opacity="0.40" stroke-width="5.0" filter="url(#p-glow)"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="none"/>
  <clipPath id="${cid}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${innerBlur}" stroke-opacity="0.72" stroke-width="6.5" filter="url(#p-inner-blur)" clip-path="url(#${cid})"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${grad}" stroke-opacity="0.96" stroke-width="2.9"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${core}" stroke-opacity="0.52" stroke-width="0.9"/>
  ${glyphSvg}`;
}

export const PRISM_CURSORS: CursorSpec[] = [
  // =========================================================================
  // 1. CORE & NAVIGATION
  // =========================================================================
  {
    name: 'default',
    label: 'Default Pointer',
    category: 'core',
    hotX: 10,
    hotY: 6,
    aliases: ['left_ptr', 'arrow', 'top_left_arrow', 'dnd-none'],
    renderFrame: () => renderBaseArrow('def', false),
  },
  {
    name: 'pointer',
    label: 'Link / Hand',
    category: 'core',
    hotX: 22,
    hotY: 6,
    aliases: [
      'hand',
      'hand1',
      'hand2',
      'pointing_hand',
      'openhand',
      'e29285e634086352946a0e7090d73106',
      '9d800788f1b08800ae810202380a0822',
    ],
    renderFrame: () => {
      const id = 'ptr';
      // Crisp ergonomic neon pointing hand — index tip precisely at (22, 6)
      const handPath =
        'M 22 6 C 24.8 6 26.8 8.0 26.8 10.8 L 26.8 24.4 L 30.2 22.8 C 32.8 21.8 35.4 23.4 35.6 26.1 L 39.0 24.8 C 41.5 24.0 44.0 25.7 44.2 28.4 L 46.8 27.8 C 49.4 27.3 51.6 29.4 51.6 32.1 L 51.6 42.4 C 51.6 51.2 44.8 57.6 35.4 57.6 L 28.8 57.6 C 22.0 57.6 17.6 53.8 14.2 48.0 L 8.2 38.2 C 6.8 35.8 7.5 32.8 9.8 31.4 C 12.1 30.0 14.9 30.8 16.5 32.9 L 17.2 33.9 L 17.2 10.8 C 17.2 8.0 19.2 6 22 6 Z';
      return `
  ${neonContour(handPath, id, { width: 2.65 })}
  <path d="M 27.4 26.0 L 27.4 35.6 M 35.6 27.4 L 35.6 36.2 M 44.0 29.4 L 44.0 37.2" fill="none" stroke="url(#p-neon)" stroke-opacity="0.88" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M 21.8 10.6 L 21.8 28.0" fill="none" stroke="#E4FFFF" stroke-opacity="0.48" stroke-width="2.0" stroke-linecap="round"/>
  <circle cx="22" cy="8.2" r="1.8" fill="#F0FFFF"/>`;
    },
  },
  {
    name: 'text',
    label: 'Text I-Beam',
    category: 'core',
    hotX: 32,
    hotY: 32,
    aliases: ['xterm', 'ibeam'],
    renderFrame: () => {
      const id = 'txt';
      const ibeam =
        'M 21 9 C 26 9 29.5 11.4 32 14.4 C 34.5 11.4 38 9 43 9 M 21 55 C 26 55 29.5 52.6 32 49.6 C 34.5 52.6 38 55 43 55 M 32 14 L 32 50 M 26.5 32 L 37.5 32';
      return `
  ${neonContour(ibeam, id, { fill: 'none', grad: 'neon-v', width: 2.9 })}
  <circle cx="32" cy="32" r="2.2" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'vertical-text',
    label: 'Vertical Text',
    category: 'core',
    hotX: 32,
    hotY: 32,
    aliases: [],
    renderFrame: () => {
      const id = 'vtxt';
      const ibeam =
        'M 9 21 C 9 26 11.4 29.5 14.4 32 C 11.4 34.5 9 38 9 43 M 55 21 C 55 26 52.6 29.5 49.6 32 C 52.6 34.5 55 38 55 43 M 14 32 L 50 32 M 32 26.5 L 32 37.5';
      return `
  ${neonContour(ibeam, id, { fill: 'none', grad: 'neon-h', width: 2.9 })}
  <circle cx="32" cy="32" r="2.2" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'wait',
    label: 'Busy Spinner',
    category: 'core',
    hotX: 32,
    hotY: 32,
    animated: true,
    aliases: ['watch', 'clock', '0426c94ea35c87780ff01dc239897213'],
    renderFrame: (frame, total) => {
      const id = 'wait';
      const angle = (frame / total) * 360;
      const revAngle = (360 - angle) % 360;
      const pulse = 0.7 + 0.3 * Math.sin((frame / total) * Math.PI * 2);
      return `
  <circle cx="32" cy="32" r="20.5" fill="url(#p-blue-fill)" stroke="#020814" stroke-opacity="0.78" stroke-width="5.8"/>
  <circle cx="32" cy="32" r="16.0" fill="none" stroke="#1E82FF" stroke-opacity="0.65" stroke-width="5.5" filter="url(#p-inner-blur)"/>
  <circle cx="32" cy="32" r="20.5" fill="none" stroke="#1E82FF" stroke-opacity="0.45" stroke-width="2.8"/>
  ${neonRingArc(32, 32, 20.5, angle, 128, '#00E5FF', 3.0, 1)}
  ${neonRingArc(32, 32, 20.5, (angle + 180) % 360, 108, '#38FFB8', 3.0, 1)}
  ${neonRingArc(32, 32, 12.2, revAngle, 150, '#1E82FF', 2.2, 0.92)}
  <circle cx="32" cy="32" r="${(4.6 + pulse * 1.1).toFixed(2)}" fill="url(#p-orb)"/>
  <circle cx="32" cy="32" r="2.0" fill="#C4F6FF"/>`;
    },
  },
  {
    name: 'progress',
    label: 'Working in Background',
    category: 'core',
    hotX: 10,
    hotY: 6,
    animated: true,
    aliases: [
      'left_ptr_watch',
      'half-busy',
      '08e8e1c95fe2fc01f976f1e063a24ccd',
      '3ecb610c1bf2410f44200f48c40d3599',
      '00000000000000020006000e7e9ffc3f',
    ],
    renderFrame: (frame, total) => {
      const id = 'prog';
      const angle = (frame / total) * 360;
      return `
  ${renderBadgeArrow(id)}
  <circle cx="44" cy="44" r="13.5" fill="url(#p-blue-fill)" stroke="#020814" stroke-opacity="0.78" stroke-width="5.4"/>
  <circle cx="44" cy="44" r="10.2" fill="none" stroke="#1E82FF" stroke-opacity="0.65" stroke-width="4.5" filter="url(#p-inner-blur)"/>
  <circle cx="44" cy="44" r="13.5" fill="none" stroke="#1E82FF" stroke-opacity="0.45" stroke-width="2.2"/>
  ${neonRingArc(44, 44, 13.5, angle, 135, '#00E5FF', 2.5, 1)}
  ${neonRingArc(44, 44, 13.5, (angle + 180) % 360, 110, '#38FFB8', 2.5, 1)}
  <circle cx="44" cy="44" r="1.9" fill="#C4F6FF"/>`;
    },
  },
  {
    name: 'right_ptr',
    label: 'Right Arrow',
    category: 'core',
    hotX: 54,
    hotY: 6,
    aliases: ['draft_large', 'draft_small'],
    renderFrame: () => renderBaseArrow('rptr', true),
  },

  // =========================================================================
  // 2. ACTIONS, DRAG & BADGES
  // =========================================================================
  {
    name: 'help',
    label: 'Help / Info',
    category: 'actions',
    hotX: 10,
    hotY: 6,
    aliases: [
      'question_arrow',
      'whats_this',
      'd9ce0ab605698f320427677b458ad60b',
      '5c6cd98b3f3ebcb1f9c7f1c204630408',
    ],
    renderFrame: () => {
      const id = 'hlp';
      const qGlyph = `
  <path d="M 40.4 40.2 C 40.4 37.8 42.1 36.2 44.4 36.2 C 46.7 36.2 48.2 37.7 48.2 39.7 C 48.2 41.6 46.6 42.5 45.2 43.4 C 44.3 44.0 44.0 44.7 44.0 46.1" fill="none" stroke="#34FBA8" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M 40.4 40.2 C 40.4 37.8 42.1 36.2 44.4 36.2 C 46.7 36.2 48.2 37.7 48.2 39.7 C 48.2 41.6 46.6 42.5 45.2 43.4 C 44.3 44.0 44.0 44.7 44.0 46.1" fill="none" stroke="#EEFFFF" stroke-width="0.9" stroke-linecap="round"/>
  <circle cx="44.0" cy="50.4" r="1.6" fill="#EEFFFF"/>`;
      return `${renderBadgeArrow(id)}${renderStatusBadge(id, qGlyph)}`;
    },
  },
  {
    name: 'context-menu',
    label: 'Context Menu',
    category: 'actions',
    hotX: 10,
    hotY: 6,
    aliases: [],
    renderFrame: () => {
      const id = 'ctx';
      const menuGlyph = `
  <path d="M 37.5 39.5 L 50.5 39.5 M 37.5 44.0 L 50.5 44.0 M 37.5 48.5 L 46.8 48.5" fill="none" stroke="#00DBFF" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 37.5 39.5 L 50.5 39.5 M 37.5 44.0 L 50.5 44.0 M 37.5 48.5 L 46.8 48.5" fill="none" stroke="#EEFFFF" stroke-width="0.85" stroke-linecap="round"/>`;
      return `${renderBadgeArrow(id)}${renderStatusBadge(id, menuGlyph)}`;
    },
  },
  {
    name: 'copy',
    label: 'Copy / Duplicate',
    category: 'actions',
    hotX: 10,
    hotY: 6,
    aliases: [
      'dnd-copy',
      'plus',
      '1081e37283d90000800003c07f3ef6bf',
      '6407b0e94181790501fd1e167b474872',
      'b66166c04f8c3109214a4fbd64a50fc8',
    ],
    renderFrame: () => {
      const id = 'cpy';
      const plusGlyph = `
  <path d="M 44 37.5 L 44 50.5 M 37.5 44 L 50.5 44" fill="none" stroke="#34FBA8" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M 44 37.5 L 44 50.5 M 37.5 44 L 50.5 44" fill="none" stroke="#EEFFFF" stroke-width="1.0" stroke-linecap="round"/>`;
      return `${renderBadgeArrow(id)}${renderStatusBadge(id, plusGlyph)}`;
    },
  },
  {
    name: 'alias',
    label: 'Link / Shortcut',
    category: 'actions',
    hotX: 10,
    hotY: 6,
    aliases: [
      'link',
      'dnd-link',
      '3085a0e285430894940527032f8b26df',
      '640fb0e74195791501fd1ed57b41487f',
      'a2a266d0498c3104214a47bd64ab0fc8',
    ],
    renderFrame: () => {
      const id = 'als';
      const linkGlyph = `
  <path d="M 38.5 49.2 C 39.2 43.2 42.4 40.4 48.8 40.4 M 44.8 36.8 L 49.4 40.4 L 44.8 44.2" fill="none" stroke="#00DBFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M 38.5 49.2 C 39.2 43.2 42.4 40.4 48.8 40.4 M 44.8 36.8 L 49.4 40.4 L 44.8 44.2" fill="none" stroke="#EEFFFF" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round"/>`;
      return `${renderBadgeArrow(id)}${renderStatusBadge(id, linkGlyph)}`;
    },
  },
  {
    name: 'no-drop',
    label: 'No Drop',
    category: 'actions',
    hotX: 10,
    hotY: 6,
    aliases: ['forbidden', 'dnd-no-drop'],
    renderFrame: () => {
      const id = 'ndrp';
      const slashGlyph = `
  <path d="M 37.2 37.2 L 50.8 50.8" fill="none" stroke="#FF5C8A" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M 37.2 37.2 L 50.8 50.8" fill="none" stroke="#FFEBF2" stroke-width="1.0" stroke-linecap="round"/>`;
      return `${renderBadgeArrow(id)}${renderStatusBadge(id, slashGlyph, { danger: true })}`;
    },
  },
  {
    name: 'not-allowed',
    label: 'Not Allowed',
    category: 'actions',
    hotX: 32,
    hotY: 32,
    aliases: [
      'crossed_circle',
      'circle',
      'pirate',
      '03b6e0fcb3499374a867c041f52298f0',
    ],
    renderFrame: () => {
      const id = 'nalw';
      const ring = 'M 32 12 A 20 20 0 1 0 32.01 12 Z';
      const bar = 'M 18.4 18.4 L 45.6 45.6';
      return `
  ${neonContour(ring, id, { grad: 'danger', coreColor: '#FFE8F0', width: 3.0 })}
  ${neonContour(bar, id, { fill: 'none', grad: 'danger', coreColor: '#FFE8F0', width: 3.0 })}`;
    },
  },
  {
    name: 'grab',
    label: 'Open Hand / Grab',
    category: 'actions',
    hotX: 32,
    hotY: 32,
    aliases: ['openhand', 'grab', '91ec91bb97aa200dae82c80e12df9cd7'],
    renderFrame: () => {
      const id = 'grb';
      const openHand =
        'M 25 11 C 27.4 11 29.2 12.8 29.2 15.2 L 29.2 26 L 31.2 12.2 C 31.6 9.8 33.8 8.4 36.1 8.8 C 38.4 9.2 39.8 11.4 39.4 13.8 L 38.0 26.8 L 41.2 15.6 C 41.9 13.4 44.2 12.2 46.4 12.9 C 48.6 13.6 49.7 15.9 49.0 18.1 L 45.8 30.8 L 48.2 25.0 C 49.2 22.8 51.6 21.8 53.6 22.8 C 55.6 23.8 56.4 26.2 55.4 28.4 L 48.6 44.6 C 45.8 51.4 39.8 55.8 32.2 55.8 L 28.0 55.8 C 21.4 55.8 16.6 51.8 13.4 45.8 L 9.0 37.2 C 7.8 34.8 8.6 32.0 10.8 30.8 C 13.0 29.6 15.6 30.5 17.0 32.6 L 20.6 37.6 L 20.6 15.2 C 20.6 12.8 22.6 11 25 11 Z';
      return `${neonContour(openHand, id, { width: 2.3 })}`;
    },
  },
  {
    name: 'grabbing',
    label: 'Closed Hand / Drag',
    category: 'actions',
    hotX: 32,
    hotY: 32,
    aliases: [
      'closedhand',
      'dnd-move',
      '208530c400c041818281048008011002',
      '5aca4d189052212118709018842178c0',
    ],
    renderFrame: () => {
      const id = 'grbg';
      const closedHand =
        'M 21 24 C 21 20.6 23.8 18.2 27.0 18.4 C 28.6 16.4 31.8 16.2 34.2 17.8 C 36.6 16.2 40.0 16.8 41.8 19.2 C 44.6 18.4 48.2 20.4 48.6 24.0 L 49.6 35.8 C 50.2 46.2 43.2 54.4 32.6 54.4 L 27.8 54.4 C 20.4 54.4 15.4 49.4 13.4 42.4 L 11.4 34.8 C 10.6 31.6 12.8 28.6 16.0 28.4 L 21 28.4 Z';
      return `
  ${neonContour(closedHand, id, { width: 2.65 })}
  <path d="M 27.4 20.5 L 27.4 31.5 M 34.4 19.8 L 34.4 31.5 M 41.4 21.0 L 41.4 31.5" fill="none" stroke="url(#p-neon)" stroke-opacity="0.88" stroke-width="2.2" stroke-linecap="round"/>`;
    },
  },
  {
    name: 'move',
    label: 'Move / All-Scroll',
    category: 'actions',
    hotX: 32,
    hotY: 32,
    aliases: ['all-scroll', 'fleur', 'size_all', '4498f0e0c1937ffe01fd06f973665830', '9081237383d90e509aa00f00170e968f'],
    renderFrame: () => {
      const id = 'mov';
      const crossArrows =
        'M 32 7 L 40 16.5 L 35 16.5 L 35 29 L 47.5 29 L 47.5 24 L 57 32 L 47.5 40 L 47.5 35 L 35 35 L 35 47.5 L 40 47.5 L 32 57 L 24 47.5 L 29 47.5 L 29 35 L 16.5 35 L 16.5 40 L 7 32 L 16.5 24 L 16.5 29 L 29 29 L 29 16.5 L 24 16.5 Z';
      return `
  ${neonContour(crossArrows, id, { width: 2.35 })}
  <circle cx="32" cy="32" r="2.6" fill="#E8FFFF"/>`;
    },
  },

  // =========================================================================
  // 3. RESIZE & SPLIT
  // =========================================================================
  {
    name: 'ns-resize',
    label: 'Vertical Resize',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: [
      'v_double_arrow',
      'sb_v_double_arrow',
      'size_ver',
      'n-resize',
      's-resize',
      'top_side',
      'bottom_side',
      'double_arrow',
      '00008160000006810000408080010102',
      '2870a09082c103050810ffdffffe0204',
    ],
    renderFrame: () => {
      const id = 'nsr';
      const shape =
        'M 32 7 L 43 19.5 L 35.8 19.5 L 35.8 44.5 L 43 44.5 L 32 57 L 21 44.5 L 28.2 44.5 L 28.2 19.5 L 21 19.5 Z';
      return `
  ${neonContour(shape, id, { grad: 'neon-v', width: 2.45 })}
  <circle cx="32" cy="32" r="2.1" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'ew-resize',
    label: 'Horizontal Resize',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: [
      'h_double_arrow',
      'sb_h_double_arrow',
      'size_hor',
      'e-resize',
      'w-resize',
      'left_side',
      'right_side',
      '028006030e0e7ebffc7f7070c0600140',
      '14fef782d02440884392942c11205230',
    ],
    renderFrame: () => {
      const id = 'ewr';
      const shape =
        'M 7 32 L 19.5 21 L 19.5 28.2 L 44.5 28.2 L 44.5 21 L 57 32 L 44.5 43 L 44.5 35.8 L 19.5 35.8 L 19.5 43 Z';
      return `
  ${neonContour(shape, id, { grad: 'neon-h', width: 2.45 })}
  <circle cx="32" cy="32" r="2.1" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'nwse-resize',
    label: 'Diagonal Resize ↖↘',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: [
      'bd_double_arrow',
      'size_fdiag',
      'nw-resize',
      'se-resize',
      'top_left_corner',
      'bottom_right_corner',
      'c7088f0f3e6c8088236ef8e1e3e70000',
    ],
    renderFrame: () => {
      const id = 'nwse';
      const shape =
        'M 12 12 L 28.5 13.5 L 23.4 18.6 L 45.4 40.6 L 50.5 35.5 L 52 52 L 35.5 50.5 L 40.6 45.4 L 18.6 23.4 L 13.5 28.5 Z';
      return `
  ${neonContour(shape, id, { width: 2.4 })}
  <circle cx="32" cy="32" r="2.1" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'nesw-resize',
    label: 'Diagonal Resize ↗↙',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: [
      'fd_double_arrow',
      'size_bdiag',
      'ne-resize',
      'sw-resize',
      'top_right_corner',
      'bottom_left_corner',
      'fcf1c3c7cd4491d801f1e1c78f100000',
    ],
    renderFrame: () => {
      const id = 'nesw';
      const shape =
        'M 52 12 L 50.5 28.5 L 45.4 23.4 L 23.4 45.4 L 28.5 50.5 L 12 52 L 13.5 35.5 L 18.6 40.6 L 40.6 18.6 L 35.5 13.5 Z';
      return `
  ${neonContour(shape, id, { width: 2.4 })}
  <circle cx="32" cy="32" r="2.1" fill="#E8FFFF"/>`;
    },
  },
  {
    name: 'col-resize',
    label: 'Column Split',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: ['split_h', 'sb_right_arrow', 'sb_left_arrow'],
    renderFrame: () => {
      const id = 'colr';
      const bar = 'M 32 10 L 32 54';
      const leftA = 'M 8 32 L 21 22 L 21 28.5 L 26.5 28.5 L 26.5 35.5 L 21 35.5 L 21 42 Z';
      const rightA = 'M 56 32 L 43 22 L 43 28.5 L 37.5 28.5 L 37.5 35.5 L 43 35.5 L 43 42 Z';
      return `
  ${neonContour(leftA, id, { grad: 'neon-h', width: 2.2 })}
  ${neonContour(rightA, id, { grad: 'neon-h', width: 2.2 })}
  ${neonContour(bar, id, { fill: 'none', grad: 'neon-v', width: 3.1 })}`;
    },
  },
  {
    name: 'row-resize',
    label: 'Row Split',
    category: 'resize',
    hotX: 32,
    hotY: 32,
    aliases: ['split_v', 'sb_up_arrow', 'sb_down_arrow'],
    renderFrame: () => {
      const id = 'rowr';
      const bar = 'M 10 32 L 54 32';
      const topA = 'M 32 8 L 22 21 L 28.5 21 L 28.5 26.5 L 35.5 26.5 L 35.5 21 L 42 21 Z';
      const botA = 'M 32 56 L 22 43 L 28.5 43 L 28.5 37.5 L 35.5 37.5 L 35.5 43 L 42 43 Z';
      return `
  ${neonContour(topA, id, { grad: 'neon-v', width: 2.2 })}
  ${neonContour(botA, id, { grad: 'neon-v', width: 2.2 })}
  ${neonContour(bar, id, { fill: 'none', grad: 'neon-h', width: 3.1 })}`;
    },
  },

  // =========================================================================
  // 4. PRECISION & CREATIVE TOOLS
  // =========================================================================
  {
    name: 'crosshair',
    label: 'Precision Crosshair',
    category: 'creative',
    hotX: 32,
    hotY: 32,
    aliases: ['cross', 'tcross', 'diamond_cross', 'cross_reverse'],
    renderFrame: () => {
      const id = 'xhair';
      const arms = 'M 32 7 L 32 24.5 M 32 39.5 L 32 57 M 7 32 L 24.5 32 M 39.5 32 L 57 32';
      const ring = 'M 32 22 A 10 10 0 1 0 32.01 22 Z';
      return `
  ${neonContour(ring, id, { fill: 'none', width: 1.9 })}
  ${neonContour(arms, id, { fill: 'none', width: 2.5 })}
  <circle cx="32" cy="32" r="2.2" fill="#34FBA8" stroke="#EEFFFF" stroke-width="0.9"/>`;
    },
  },
  {
    name: 'cell',
    label: 'Spreadsheet Cell',
    category: 'creative',
    hotX: 32,
    hotY: 32,
    aliases: [],
    renderFrame: () => {
      const id = 'cell';
      const plus =
        'M 27.5 11 L 36.5 11 L 36.5 27.5 L 53 27.5 L 53 36.5 L 36.5 36.5 L 36.5 53 L 27.5 53 L 27.5 36.5 L 11 36.5 L 11 27.5 L 27.5 27.5 Z';
      return `${neonContour(plus, id, { width: 2.35 })}`;
    },
  },
  {
    name: 'zoom-in',
    label: 'Zoom In',
    category: 'creative',
    hotX: 26,
    hotY: 26,
    aliases: ['f41c0e382c94c0958e07017e42b00462'],
    renderFrame: () => {
      const id = 'zmi';
      const lens = 'M 26 10 A 16 16 0 1 0 26.01 10 Z';
      const handle = 'M 38.2 38.2 L 54.5 54.5';
      const plus = 'M 26 19.5 L 26 32.5 M 19.5 26 L 32.5 26';
      return `
  ${neonContour(handle, id, { fill: 'none', width: 4.4 })}
  ${neonContour(lens, id, { width: 2.6 })}
  <path d="${plus}" fill="none" stroke="#34FBA8" stroke-width="2.8" stroke-linecap="round"/>
  <path d="${plus}" fill="none" stroke="#EEFFFF" stroke-width="0.95" stroke-linecap="round"/>`;
    },
  },
  {
    name: 'zoom-out',
    label: 'Zoom Out',
    category: 'creative',
    hotX: 26,
    hotY: 26,
    aliases: ['f41c0e382c97c0938e07017e42800402'],
    renderFrame: () => {
      const id = 'zmo';
      const lens = 'M 26 10 A 16 16 0 1 0 26.01 10 Z';
      const handle = 'M 38.2 38.2 L 54.5 54.5';
      const minus = 'M 19.5 26 L 32.5 26';
      return `
  ${neonContour(handle, id, { fill: 'none', width: 4.4 })}
  ${neonContour(lens, id, { width: 2.6 })}
  <path d="${minus}" fill="none" stroke="#00DBFF" stroke-width="2.8" stroke-linecap="round"/>
  <path d="${minus}" fill="none" stroke="#EEFFFF" stroke-width="0.95" stroke-linecap="round"/>`;
    },
  },
  {
    name: 'pencil',
    label: 'Neon Stylus',
    category: 'creative',
    hotX: 10,
    hotY: 54,
    aliases: ['draft', 'wayland-cursor'],
    renderFrame: () => {
      const id = 'pen';
      const body = 'M 10 54 L 15.2 39.2 L 44.8 9.6 C 46.8 7.6 50.0 7.6 52.0 9.6 L 54.4 12.0 C 56.4 14.0 56.4 17.2 54.4 19.2 L 24.8 48.8 Z';
      return `
  ${neonContour(body, id, { width: 2.6 })}
  <path d="M 15.4 39.4 L 24.6 48.6 M 41.2 13.2 L 50.8 22.8" fill="none" stroke="url(#p-neon)" stroke-width="2.3" stroke-linecap="round"/>
  <circle cx="10.8" cy="53.2" r="1.8" fill="#F0FFFF"/>`;
    },
  },
  {
    name: 'color-picker',
    label: 'Color Picker',
    category: 'creative',
    hotX: 10,
    hotY: 54,
    aliases: ['eyedropper'],
    renderFrame: () => {
      const id = 'pkr';
      const tube = 'M 10 54 L 14.4 43.2 L 34.8 22.8 L 41.2 29.2 L 20.8 49.6 Z';
      const bulb = 'M 36.2 21.4 L 44.8 12.8 C 47.4 10.2 51.6 10.2 54.2 12.8 C 56.8 15.4 56.8 19.6 54.2 22.2 L 45.6 30.8 Z';
      const guard = 'M 30.5 18.5 L 45.5 33.5';
      return `
  ${neonContour(tube, id, { width: 2.3 })}
  ${neonContour(bulb, id, { width: 2.3 })}
  ${neonContour(guard, id, { fill: 'none', width: 2.6 })}
  <circle cx="10.8" cy="53.2" r="1.5" fill="#34FBA8"/>`;
    },
  },
];

interface XcursorImageFrame {
  nominalSize: number;
  width: number;
  height: number;
  xhot: number;
  yhot: number;
  delay: number;
  argbPremulLe: Buffer;
}

/**
 * Encodes one or more premultiplied ARGB32 frames into a binary libXcursor ("Xcur") file.
 * Specification: XcursorFileHeader (16B) + TOC (12B * N) + XcursorImage chunks (36B + 4*W*H each).
 */
function encodeXcursorBinary(frames: XcursorImageFrame[]): Buffer {
  const XCURSOR_IMAGE_TYPE = 0xfffd0002;
  const FILE_HEADER_LEN = 16;
  const TOC_ENTRY_LEN = 12;
  const IMAGE_HEADER_LEN = 36;

  const tocTotalLen = frames.length * TOC_ENTRY_LEN;
  let totalBytes = FILE_HEADER_LEN + tocTotalLen;
  const offsets: number[] = [];
  for (const f of frames) {
    offsets.push(totalBytes);
    totalBytes += IMAGE_HEADER_LEN + f.argbPremulLe.length;
  }

  const out = Buffer.allocUnsafe(totalBytes);
  // Header: "Xcur"
  out.write('Xcur', 0, 4, 'ascii');
  out.writeUInt32LE(FILE_HEADER_LEN, 4);
  out.writeUInt32LE(0x00010000, 8); // version 1.0
  out.writeUInt32LE(frames.length, 12);

  // TOC entries
  for (let i = 0; i < frames.length; i++) {
    const pos = FILE_HEADER_LEN + i * TOC_ENTRY_LEN;
    out.writeUInt32LE(XCURSOR_IMAGE_TYPE, pos);
    out.writeUInt32LE(frames[i].nominalSize, pos + 4);
    out.writeUInt32LE(offsets[i], pos + 8);
  }

  // Image chunks
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const base = offsets[i];
    out.writeUInt32LE(IMAGE_HEADER_LEN, base);
    out.writeUInt32LE(XCURSOR_IMAGE_TYPE, base + 4);
    out.writeUInt32LE(f.nominalSize, base + 8);
    out.writeUInt32LE(1, base + 12); // image version
    out.writeUInt32LE(f.width, base + 16);
    out.writeUInt32LE(f.height, base + 20);
    out.writeUInt32LE(f.xhot, base + 24);
    out.writeUInt32LE(f.yhot, base + 28);
    out.writeUInt32LE(f.delay, base + 32);
    f.argbPremulLe.copy(out, base + IMAGE_HEADER_LEN);
  }

  return out;
}

/** Rasterize an SVG cursor string to premultiplied ARGB32 little-endian pixels for libXcursor */
async function rasterizeSvgToXcursorPixels(svgText: string, size: number): Promise<Buffer> {
  const rawRgba = await sharp(Buffer.from(svgText, 'utf8'), { density: 288 })
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer();

  const pxCount = size * size;
  const argbLe = Buffer.allocUnsafe(pxCount * 4);
  for (let i = 0; i < pxCount; i++) {
    const srcOff = i * 4;
    const r = rawRgba[srcOff];
    const g = rawRgba[srcOff + 1];
    const b = rawRgba[srcOff + 2];
    const a = rawRgba[srcOff + 3];
    // Premultiply RGB by alpha (required by Xcursor / Wayland wl_shm) and store as BGRA (0xAARRGGBB LE)
    const rPm = Math.round((r * a) / 255);
    const gPm = Math.round((g * a) / 255);
    const bPm = Math.round((b * a) / 255);
    argbLe[srcOff] = bPm;
    argbLe[srcOff + 1] = gPm;
    argbLe[srcOff + 2] = rPm;
    argbLe[srcOff + 3] = a;
  }
  return argbLe;
}

function buildCursorIndexTheme(): string {
  return `[Icon Theme]
Name=${CURSOR_THEME_DISPLAY_NAME}
Comment=Frosted obsidian glass & electric blue-to-mint neon pointer theme for KDE Plasma 6, Wayland & X11 — multi-size HiDPI Xcursor + scalable SVG
Example=left_ptr
Inherits=breeze_cursors
`;
}

function buildCursorInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Goshawk Prism Neon Pointers — Universal Linux / KDE Plasma 6 / GNOME / Wayland & X11 Cursor Theme Installer
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
THEME_NAME="${CURSOR_THEME_NAME}"
SYSTEM_MODE=0
CURSOR_SIZE=24

while [[ \$# -gt 0 ]]; do
  case "\$1" in
    --system) SYSTEM_MODE=1; shift ;;
    --size) CURSOR_SIZE="\${2:-24}"; shift 2 ;;
    --size=*) CURSOR_SIZE="\${1#*=}"; shift ;;
    *) shift ;;
  esac
done

KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"

apply_for_user() {
  local target_user="\${1:-}"
  local target_home="\${2:-}"
  local user_uid="\${3:-}"
  local run_as=()
  if [[ -n "\${target_user}" ]]; then
    run_as=(sudo -u "\${target_user}" env HOME="\${target_home}" XDG_RUNTIME_DIR="/run/user/\${user_uid}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${user_uid}/bus")
  fi
  local eff_home="\${target_home:-\$HOME}"

  # 1. Clean up any legacy default cursor fallbacks pointing to this theme
  #    (A default/ folder without its own cursors/ dir shows up as "default"
  #    in KDE System Settings -> Cursors and locks the size dropdown.)
  for def_dir in "\${eff_home}/.icons/default" "\${eff_home}/.local/share/icons/default"; do
    if [[ -f "\${def_dir}/index.theme" ]] && grep -q "\${THEME_NAME}" "\${def_dir}/index.theme" 2>/dev/null; then
      rm -rf "\${def_dir}"
    fi
  done

  # 2. KDE Plasma 6 native cursor theme & size application
  #    Briefly toggle away first so KWin/Plasma force-reloads updated cursor files from disk.
  if command -v plasma-apply-cursortheme >/dev/null 2>&1; then
    "\${run_as[@]}" plasma-apply-cursortheme breeze_cursors >/dev/null 2>&1 || true
    "\${run_as[@]}" plasma-apply-cursortheme "\${THEME_NAME}" --size "\${CURSOR_SIZE}" >/dev/null 2>&1 || \
      "\${run_as[@]}" plasma-apply-cursortheme "\${THEME_NAME}" >/dev/null 2>&1 || true
  fi
  if [[ -n "\${KWRITE}" ]]; then
    "\${run_as[@]}" "\${KWRITE}" --file kcminputrc --group Mouse --key cursorTheme "\${THEME_NAME}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kcminputrc --group Mouse --key cursorSize "\${CURSOR_SIZE}" || true
  fi

  # 3. GTK 3 & GTK 4 apps (Firefox, GIMP, VS Code, Flatpaks)
  for gtk_ver in gtk-3.0 gtk-4.0; do
    local gtk_dir="\${eff_home}/.config/\${gtk_ver}"
    local gtk_ini="\${gtk_dir}/settings.ini"
    mkdir -p "\${gtk_dir}"
    if [[ -f "\${gtk_ini}" ]]; then
      if grep -q '^gtk-cursor-theme-name=' "\${gtk_ini}"; then
        sed -i "s|^gtk-cursor-theme-name=.*|gtk-cursor-theme-name=\${THEME_NAME}|" "\${gtk_ini}"
      else
        printf '\\ngtk-cursor-theme-name=%s\\n' "\${THEME_NAME}" >> "\${gtk_ini}"
      fi
      if grep -q '^gtk-cursor-theme-size=' "\${gtk_ini}"; then
        sed -i "s|^gtk-cursor-theme-size=.*|gtk-cursor-theme-size=\${CURSOR_SIZE}|" "\${gtk_ini}"
      else
        printf 'gtk-cursor-theme-size=%s\\n' "\${CURSOR_SIZE}" >> "\${gtk_ini}"
      fi
    else
      printf '[Settings]\\ngtk-cursor-theme-name=%s\\ngtk-cursor-theme-size=%s\\n' "\${THEME_NAME}" "\${CURSOR_SIZE}" > "\${gtk_ini}"
    fi
  done

  # 4. GNOME / Cinnamon / Hyprland support if present
  if command -v gsettings >/dev/null 2>&1; then
    "\${run_as[@]}" gsettings set org.gnome.desktop.interface cursor-theme "\${THEME_NAME}" >/dev/null 2>&1 || true
    "\${run_as[@]}" gsettings set org.gnome.desktop.interface cursor-size "\${CURSOR_SIZE}" >/dev/null 2>&1 || true
  fi

  if [[ -n "\${target_user}" ]]; then
    chown -R "\${target_user}:\${target_user}" "\${eff_home}/.config/gtk-3.0" "\${eff_home}/.config/gtk-4.0" 2>/dev/null || true
  fi

  if command -v qdbus6 >/dev/null 2>&1; then
    "\${run_as[@]}" qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
  fi
}

# Locate cursor theme payload whether script runs inside Goshawk-Prism-Cursors/ or a parent folder
SRC_THEME_DIR="\${SCRIPT_DIR}"
if [[ -d "\${SCRIPT_DIR}/\${THEME_NAME}/cursors" ]]; then
  SRC_THEME_DIR="\${SCRIPT_DIR}/\${THEME_NAME}"
fi

copy_theme_payload() {
  local dest="\$1"
  local use_sudo="\$2"
  \${use_sudo} rm -rf "\${dest}"
  \${use_sudo} mkdir -p "\${dest}"
  \${use_sudo} cp -a "\${SRC_THEME_DIR}/index.theme" "\${SRC_THEME_DIR}/cursors" "\${dest}/"
  if [[ -d "\${SRC_THEME_DIR}/cursors_scalable" ]]; then
    \${use_sudo} cp -a "\${SRC_THEME_DIR}/cursors_scalable" "\${dest}/"
  fi
}

if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  echo "==> Installing \${THEME_NAME} system-wide into /usr/share/icons/\${THEME_NAME}..."
  \${SUDO} mkdir -p /usr/share/icons /etc/sddm.conf.d
  copy_theme_payload "/usr/share/icons/\${THEME_NAME}" "\${SUDO}"
  \${SUDO} chmod -R a+rX "/usr/share/icons/\${THEME_NAME}"

  # Configure SDDM login screen cursor theme
  printf '[Theme]\\nCursorTheme=%s\\nCursorSize=%s\\n' "\${THEME_NAME}" "\${CURSOR_SIZE}" | \${SUDO} tee /etc/sddm.conf.d/20-goshawk-prism-cursor.conf >/dev/null

  TARGET_USER="\${SUDO_USER:-}"
  if [[ -n "\${TARGET_USER}" && "\${TARGET_USER}" != "root" ]]; then
    TARGET_HOME="$(getent passwd "\${TARGET_USER}" | cut -d: -f6)"
    TARGET_UID="$(id -u "\${TARGET_USER}")"
    # Remove any older user-local copies so they never shadow the fresh /usr/share/icons install
    rm -rf "\${TARGET_HOME}/.local/share/icons/\${THEME_NAME}" "\${TARGET_HOME}/.icons/\${THEME_NAME}"
    apply_for_user "\${TARGET_USER}" "\${TARGET_HOME}" "\${TARGET_UID}"
  fi
else
  DATA_HOME="\${XDG_DATA_HOME:-\$HOME/.local/share}"
  echo "==> Installing \${THEME_NAME} into \${DATA_HOME}/icons/\${THEME_NAME}..."
  mkdir -p "\${DATA_HOME}/icons" "\${HOME}/.icons"
  copy_theme_payload "\${DATA_HOME}/icons/\${THEME_NAME}" ""
  # Symlink into ~/.icons so XcursorLibraryPath / KDE System Settings always discovers it
  rm -rf "\${HOME}/.icons/\${THEME_NAME}"
  ln -s "\${DATA_HOME}/icons/\${THEME_NAME}" "\${HOME}/.icons/\${THEME_NAME}"
  apply_for_user "" "" ""
fi

if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo ""
echo "✓ Goshawk Prism Pointers (\${THEME_NAME}, size \${CURSOR_SIZE}px) installed and applied!"
echo "  Select 'Goshawk Prism' and change size (24-64px) anytime in System Settings -> Colors & Themes -> Cursors."
`;
}

function buildCursorReadme(): string {
  return `Goshawk Prism Pointers (${CURSOR_THEME_NAME})
=================================================

A frosted obsidian glass & electric blue-to-mint neon pointer theme crafted for
Goshawk OS, KDE Plasma 6 (Wayland & X11), GNOME, XFCE, Hyprland, and Cinnamon.

Includes:
- 28 handcrafted vector pointer styles (130+ standard X11/Freedesktop/Qt/KDE aliases)
- Multi-size HiDPI binary Xcursor files (24px, 32px, 36px, 48px, 64px)
- Smooth 16-frame animated Wait & Progress neon orbit rings
- Native KDE Plasma 6.2+ scalable SVG cursors (cursors_scalable/)

Install Option 1 (KDE System Settings GUI):
  System Settings -> Colors & Themes -> Cursors -> Install from File...
  Select goshawk-prism-cursors.tar.gz, then choose "Goshawk Prism" and pick your size.

Install Option 2 (User-local via terminal, no sudo):
  bash Goshawk-Prism-Cursors/install-goshawk-prism-cursors.sh

Install Option 3 (System-wide, includes SDDM login screen & all users):
  sudo bash Goshawk-Prism-Cursors/install-goshawk-prism-cursors.sh --system
`;
}

function safeSymlink(target: string, linkPath: string) {
  try {
    if (fs.existsSync(linkPath) || fs.lstatSync(linkPath)) {
      fs.unlinkSync(linkPath);
    }
  } catch {
    // does not exist
  }
  fs.symlinkSync(target, linkPath);
}

export async function generateAndPackPrismCursors(rootDir = process.cwd()): Promise<{
  themeDir: string;
  previewDir: string;
  archivePath: string;
  cursorCount: number;
  aliasCount: number;
}> {
  const themeDir = path.resolve(
    rootDir,
    'apexos',
    'airootfs',
    'usr',
    'share',
    'icons',
    CURSOR_THEME_NAME
  );
  const cursorsBinDir = path.join(themeDir, 'cursors');
  const cursorsSvgDir = path.join(themeDir, 'cursors_scalable');
  const previewDir = path.resolve(rootDir, 'public', 'goshawk-prism-cursors-preview');
  const outTar = path.resolve(rootDir, 'public', 'goshawk-prism-cursors.tar.gz');

  fs.rmSync(themeDir, { recursive: true, force: true });
  fs.mkdirSync(cursorsBinDir, { recursive: true });
  fs.mkdirSync(cursorsSvgDir, { recursive: true });
  fs.rmSync(previewDir, { recursive: true, force: true });
  fs.mkdirSync(previewDir, { recursive: true });

  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildCursorIndexTheme(), 'utf8');

  let aliasCount = 0;

  for (const spec of PRISM_CURSORS) {
    const frameCount = spec.animated ? ANIM_FRAME_COUNT : 1;
    const xcurFrames: XcursorImageFrame[] = [];

    // 1. Write web preview SVGs (64x64 gallery + 32x32 live CSS cursor)
    const previewBody = spec.renderFrame(0, frameCount);
    const previewSvg64 = wrapCursorSvg(`${spec.name}-p`, previewBody, 64);
    const liveSvg32 = wrapCursorSvg(`${spec.name}-l`, previewBody, 32);
    fs.writeFileSync(path.join(previewDir, `${spec.name}.svg`), previewSvg64, 'utf8');
    fs.writeFileSync(path.join(previewDir, `live-${spec.name}.svg`), liveSvg32, 'utf8');

    // 2. Write KDE Plasma 6.2+ scalable SVG cursor directory (cursors_scalable/<name>/)
    const svgSubDir = path.join(cursorsSvgDir, spec.name);
    fs.mkdirSync(svgSubDir, { recursive: true });
    const scalableMeta: Array<{
      filename: string;
      hotspot_x: number;
      hotspot_y: number;
      nominal_size: number;
      delay?: number;
    }> = [];

    for (let f = 0; f < frameCount; f++) {
      const frameSvg = wrapCursorSvg(`${spec.name}-f${f}`, spec.renderFrame(f, frameCount), 64);
      const svgFilename = frameCount === 1 ? `${spec.name}.svg` : `${spec.name}-${String(f).padStart(2, '0')}.svg`;
      fs.writeFileSync(path.join(svgSubDir, svgFilename), frameSvg, 'utf8');
      scalableMeta.push({
        filename: svgFilename,
        hotspot_x: spec.hotX,
        hotspot_y: spec.hotY,
        nominal_size: 64,
        ...(frameCount > 1 ? { delay: ANIM_FRAME_DELAY_MS } : {}),
      });

      // Rasterize all 4 HiDPI sizes for this frame
      for (const size of XCURSOR_SIZES) {
        const pixels = await rasterizeSvgToXcursorPixels(frameSvg, size);
        xcurFrames.push({
          nominalSize: size,
          width: size,
          height: size,
          xhot: Math.min(size - 1, Math.max(0, Math.round((spec.hotX * size) / 64))),
          yhot: Math.min(size - 1, Math.max(0, Math.round((spec.hotY * size) / 64))),
          delay: frameCount > 1 ? ANIM_FRAME_DELAY_MS : 0,
          argbPremulLe: pixels,
        });
      }
    }

    fs.writeFileSync(
      path.join(svgSubDir, 'metadata.json'),
      JSON.stringify(scalableMeta, null, 2) + '\n',
      'utf8'
    );

    // Order Xcursor chunks grouped by nominal size (standard libXcursor convention)
    xcurFrames.sort((a, b) => a.nominalSize - b.nominalSize);
    const binBuf = encodeXcursorBinary(xcurFrames);
    fs.writeFileSync(path.join(cursorsBinDir, spec.name), binBuf);

    // Create symlinks for every X11/Freedesktop/KDE/Wayland alias
    // (Write left_ptr as a real Xcursor file so KDE's Example=left_ptr check never depends on a symlink)
    for (const alias of spec.aliases) {
      if (alias === spec.name) continue;
      if (alias === 'left_ptr') {
        fs.writeFileSync(path.join(cursorsBinDir, alias), binBuf);
      } else {
        safeSymlink(spec.name, path.join(cursorsBinDir, alias));
      }
      safeSymlink(spec.name, path.join(cursorsSvgDir, alias));
      aliasCount++;
    }
  }

  // Pack standalone archive public/goshawk-prism-cursors.tar.gz with Goshawk-Prism-Cursors/ at root
  // so KDE System Settings -> Cursors -> "Install from File..." works directly AND terminal install works too.
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-prism-cursors-pack-'));
  const pkgRoot = path.join(tmpRoot, CURSOR_THEME_NAME);
  try {
    execFileSync('cp', ['-a', themeDir, pkgRoot], { stdio: 'pipe' });
    const instPath = path.join(pkgRoot, 'install-goshawk-prism-cursors.sh');
    fs.writeFileSync(instPath, buildCursorInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);
    fs.writeFileSync(path.join(pkgRoot, 'README.txt'), buildCursorReadme(), 'utf8');

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, CURSOR_THEME_NAME], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(
      `[PrismCursors] Built ${PRISM_CURSORS.length} neon cursors (+${aliasCount} aliases, ${XCURSOR_SIZES.length} HiDPI sizes + Plasma 6 scalable SVG) -> ${outTar} (${kb} KB)`
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  return {
    themeDir,
    previewDir,
    archivePath: outTar,
    cursorCount: PRISM_CURSORS.length,
    aliasCount,
  };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  generateAndPackPrismCursors()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[PrismCursors] Error:', err);
      process.exit(1);
    });
}
