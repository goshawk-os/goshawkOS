import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import {
  WIN7_ICON_THEME_NAME,
  buildWin7StartOrbSvg,
  generateAndPackWin7Icons,
  writeWin7IconThemeToDir,
} from './generate-win7-icons.ts';

const THEME_ID = 'org.goshawk.windows7';
const THEME_NAME = 'Windows7-Aero';
const COLOR_SCHEME_NAME = 'Windows7Aero';
const WALLPAPER_ID = 'Windows7Aero';
const PLASMOID_ID = 'org.goshawk.win7start';

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeText(filePath: string, content: string, mode?: number) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, content, 'utf8');
  if (mode !== undefined) {
    fs.chmodSync(filePath, mode);
  }
}

/** Authentic Windows 7 Aero Light Color Scheme */
function buildWin7ColorScheme(): string {
  return `[ColorEffects:Disabled]
Color=160,160,160
ColorAmount=0
ColorEffect=0
ContrastAmount=0.55
ContrastEffect=1
IntensityAmount=0.1
IntensityEffect=2

[ColorEffects:Inactive]
ChangeSelectionColor=true
Color=180,196,214
ColorAmount=0.04
ColorEffect=2
ContrastAmount=0.1
ContrastEffect=2
Enable=false
IntensityAmount=0
IntensityEffect=0

[Colors:Button]
BackgroundAlternate=224,234,244
BackgroundNormal=236,236,236
DecorationFocus=60,127,177
DecorationHover=60,127,177
ForegroundActive=0,102,204
ForegroundInactive=109,109,109
ForegroundLink=0,102,204
ForegroundNegative=196,43,28
ForegroundNeutral=181,106,0
ForegroundNormal=0,0,0
ForegroundPositive=16,124,16
ForegroundVisited=85,26,139

[Colors:Complementary]
BackgroundAlternate=24,48,74
BackgroundNormal=18,38,62
DecorationFocus=84,186,245
DecorationHover=122,208,255
ForegroundActive=140,220,255
ForegroundInactive=196,216,236
ForegroundLink=122,208,255
ForegroundNegative=255,112,102
ForegroundNeutral=255,198,66
ForegroundNormal=255,255,255
ForegroundPositive=102,232,126
ForegroundVisited=196,164,255

[Colors:Header]
BackgroundAlternate=226,236,248
BackgroundNormal=238,243,250
DecorationFocus=51,153,255
DecorationHover=60,127,177
ForegroundActive=0,102,204
ForegroundInactive=92,104,118
ForegroundLink=0,102,204
ForegroundNegative=196,43,28
ForegroundNeutral=181,106,0
ForegroundNormal=18,32,52
ForegroundPositive=16,124,16
ForegroundVisited=85,26,139

[Colors:Header][Inactive]
BackgroundAlternate=234,238,244
BackgroundNormal=242,244,248
DecorationFocus=120,164,204
DecorationHover=120,164,204
ForegroundActive=60,110,164
ForegroundInactive=118,126,136
ForegroundLink=52,110,168
ForegroundNegative=180,68,58
ForegroundNeutral=164,108,24
ForegroundNormal=64,74,88
ForegroundPositive=42,128,42
ForegroundVisited=108,68,144

[Colors:Selection]
BackgroundAlternate=38,136,232
BackgroundNormal=51,153,255
DecorationFocus=51,153,255
DecorationHover=102,178,255
ForegroundActive=255,255,255
ForegroundInactive=232,244,255
ForegroundLink=224,244,255
ForegroundNegative=255,210,206
ForegroundNeutral=255,244,196
ForegroundNormal=255,255,255
ForegroundPositive=212,255,220
ForegroundVisited=238,224,255

[Colors:Tooltip]
BackgroundAlternate=238,244,252
BackgroundNormal=250,252,255
DecorationFocus=51,153,255
DecorationHover=60,127,177
ForegroundActive=0,102,204
ForegroundInactive=96,104,114
ForegroundLink=0,102,204
ForegroundNegative=196,43,28
ForegroundNeutral=181,106,0
ForegroundNormal=28,38,52
ForegroundPositive=16,124,16
ForegroundVisited=85,26,139

[Colors:View]
BackgroundAlternate=245,249,254
BackgroundNormal=255,255,255
DecorationFocus=51,153,255
DecorationHover=60,127,177
ForegroundActive=0,102,204
ForegroundInactive=109,109,109
ForegroundLink=0,102,204
ForegroundNegative=196,43,28
ForegroundNeutral=181,106,0
ForegroundNormal=0,0,0
ForegroundPositive=16,124,16
ForegroundVisited=85,26,139

[Colors:Window]
BackgroundAlternate=232,238,246
BackgroundNormal=240,240,240
DecorationFocus=51,153,255
DecorationHover=60,127,177
ForegroundActive=0,102,204
ForegroundInactive=109,109,109
ForegroundLink=0,102,204
ForegroundNegative=196,43,28
ForegroundNeutral=181,106,0
ForegroundNormal=0,0,0
ForegroundPositive=16,124,16
ForegroundVisited=85,26,139

[General]
ColorScheme=${COLOR_SCHEME_NAME}
Name=Windows 7 Aero
shadeSortColumn=true

[KDE]
contrast=4

[WM]
activeBackground=156,204,242
activeBlend=214,236,252
activeForeground=0,0,0
frame=76,128,176
inactiveBackground=214,228,242
inactiveBlend=232,240,248
inactiveForeground=58,68,82
inactiveFrame=142,164,186
`;
}

/** Plasma Desktop Theme colors — crisp white clock & taskbar text over translucent Aero Glass */
function buildPlasmaColors(): string {
  return buildWin7ColorScheme()
    .replace(/\[Colors:Window\]([\s\S]*?)BackgroundNormal=\d+,\d+,\d+/m, '[Colors:Window]$1BackgroundNormal=24,52,82')
    .replace(/\[Colors:Window\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Window]$1ForegroundNormal=255,255,255')
    .replace(/\[Colors:Window\]([\s\S]*?)ForegroundInactive=\d+,\d+,\d+/m, '[Colors:Window]$1ForegroundInactive=214,230,246')
    .replace(/\[Colors:Button\]([\s\S]*?)BackgroundNormal=\d+,\d+,\d+/m, '[Colors:Button]$1BackgroundNormal=34,74,116')
    .replace(/\[Colors:Button\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Button]$1ForegroundNormal=255,255,255')
    .replace(/\[Colors:Header\]([\s\S]*?)BackgroundNormal=\d+,\d+,\d+/m, '[Colors:Header]$1BackgroundNormal=26,56,88')
    .replace(/\[Colors:Header\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Header]$1ForegroundNormal=255,255,255');
}

/** Strokeless Aero Glass 9-slice SVG for Plasma 6 Superbar panel & glass dialogs */
function buildAeroGlassPanelSvg(opts: {
  fill: string;
  fillOpacity: number;
  glossOpacity: number;
  borderOuter: string;
  borderInner: string;
  radius: number;
  margin: number;
  includeMask?: boolean;
}): string {
  const f = 12;
  const cx = 20;
  const cy = 20;
  const cw = 56;
  const ch = 40;
  const r = Math.min(opts.radius, f - 1);

  const maskBlock = opts.includeMask
    ? `
  <rect id="mask-center" x="${cx + 104}" y="${cy}" width="${cw}" height="${ch}" fill="#000000"/>
  <rect id="mask-top" x="${cx + 104}" y="${cy - f}" width="${cw}" height="${f}" fill="#000000"/>
  <rect id="mask-bottom" x="${cx + 104}" y="${cy + ch}" width="${cw}" height="${f}" fill="#000000"/>
  <rect id="mask-left" x="${cx + 104 - f}" y="${cy}" width="${f}" height="${ch}" fill="#000000"/>
  <rect id="mask-right" x="${cx + 104 + cw}" y="${cy}" width="${f}" height="${ch}" fill="#000000"/>
  <path id="mask-topleft" d="M ${cx + 104 - f + r} ${cy - f} L ${cx + 104} ${cy - f} L ${cx + 104} ${cy} L ${cx + 104 - f} ${cy} L ${cx + 104 - f} ${cy - f + r} Q ${cx + 104 - f} ${cy - f} ${cx + 104 - f + r} ${cy - f} Z" fill="#000000"/>
  <path id="mask-topright" d="M ${cx + 104 + cw} ${cy - f} L ${cx + 104 + cw + f - r} ${cy - f} Q ${cx + 104 + cw + f} ${cy - f} ${cx + 104 + cw + f} ${cy - f + r} L ${cx + 104 + cw + f} ${cy} L ${cx + 104 + cw} ${cy} Z" fill="#000000"/>
  <path id="mask-bottomleft" d="M ${cx + 104 - f} ${cy + ch} L ${cx + 104} ${cy + ch} L ${cx + 104} ${cy + ch + f} L ${cx + 104 - f + r} ${cy + ch + f} Q ${cx + 104 - f} ${cy + ch + f} ${cx + 104 - f} ${cy + ch + f - r} Z" fill="#000000"/>
  <path id="mask-bottomright" d="M ${cx + 104 + cw} ${cy + ch} L ${cx + 104 + cw + f} ${cy + ch} L ${cx + 104 + cw + f} ${cy + ch + f - r} Q ${cx + 104 + cw + f} ${cy + ch + f} ${cx + 104 + cw + f - r} ${cy + ch + f} L ${cx + 104 + cw} ${cy + ch + f} Z" fill="#000000"/>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 212 96" width="212" height="96">
  <defs>
    <linearGradient id="aeroCenter" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#6EB8E8" stop-opacity="${(opts.glossOpacity * 0.72).toFixed(2)}"/>
      <stop offset="35%" stop-color="${opts.fill}" stop-opacity="${opts.fillOpacity}"/>
      <stop offset="100%" stop-color="#0C2038" stop-opacity="${Math.min(0.92, opts.fillOpacity + 0.14).toFixed(2)}"/>
    </linearGradient>
    <linearGradient id="aeroTopGloss" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${opts.glossOpacity}"/>
      <stop offset="100%" stop-color="#8FD4FF" stop-opacity="${(opts.glossOpacity * 0.28).toFixed(2)}"/>
    </linearGradient>
  </defs>
  <rect id="center" x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="url(#aeroCenter)"/>
  <g id="top">
    <rect x="${cx}" y="${cy - f}" width="${cw}" height="${f}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <rect x="${cx}" y="${cy - f}" width="${cw}" height="${f}" fill="url(#aeroTopGloss)"/>
    <rect x="${cx}" y="${cy - f}" width="${cw}" height="1" fill="${opts.borderOuter}" fill-opacity="0.72"/>
    <rect x="${cx}" y="${cy - f + 1}" width="${cw}" height="1.2" fill="${opts.borderInner}" fill-opacity="0.76"/>
  </g>
  <g id="bottom">
    <rect x="${cx}" y="${cy + ch}" width="${cw}" height="${f}" fill="#0C2038" fill-opacity="${Math.min(0.92, opts.fillOpacity + 0.12).toFixed(2)}"/>
    <rect x="${cx}" y="${cy + ch + f - 1}" width="${cw}" height="1" fill="${opts.borderOuter}" fill-opacity="0.65"/>
  </g>
  <g id="left">
    <rect x="${cx - f}" y="${cy}" width="${f}" height="${ch}" fill="url(#aeroCenter)"/>
    <rect x="${cx - f}" y="${cy}" width="1" height="${ch}" fill="${opts.borderOuter}" fill-opacity="0.72"/>
    <rect x="${cx - f + 1}" y="${cy}" width="1" height="${ch}" fill="${opts.borderInner}" fill-opacity="0.52"/>
  </g>
  <g id="right">
    <rect x="${cx + cw}" y="${cy}" width="${f}" height="${ch}" fill="url(#aeroCenter)"/>
    <rect x="${cx + cw + f - 1}" y="${cy}" width="1" height="${ch}" fill="${opts.borderOuter}" fill-opacity="0.72"/>
    <rect x="${cx + cw + f - 2}" y="${cy}" width="1" height="${ch}" fill="${opts.borderInner}" fill-opacity="0.52"/>
  </g>
  <g id="topleft">
    <path d="M ${cx - f + r} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + r} Q ${cx - f} ${cy - f} ${cx - f + r} ${cy - f} Z" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="M ${cx - f + r} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + r} Q ${cx - f} ${cy - f} ${cx - f + r} ${cy - f} Z" fill="url(#aeroTopGloss)"/>
  </g>
  <g id="topright">
    <path d="M ${cx + cw} ${cy - f} L ${cx + cw + f - r} ${cy - f} Q ${cx + cw + f} ${cy - f} ${cx + cw + f} ${cy - f + r} L ${cx + cw + f} ${cy} L ${cx + cw} ${cy} Z" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="M ${cx + cw} ${cy - f} L ${cx + cw + f - r} ${cy - f} Q ${cx + cw + f} ${cy - f} ${cx + cw + f} ${cy - f + r} L ${cx + cw + f} ${cy} L ${cx + cw} ${cy} Z" fill="url(#aeroTopGloss)"/>
  </g>
  <g id="bottomleft">
    <path d="M ${cx - f} ${cy + ch} L ${cx} ${cy + ch} L ${cx} ${cy + ch + f} L ${cx - f + r} ${cy + ch + f} Q ${cx - f} ${cy + ch + f} ${cx - f} ${cy + ch + f - r} Z" fill="#0C2038" fill-opacity="${Math.min(0.92, opts.fillOpacity + 0.12).toFixed(2)}"/>
  </g>
  <g id="bottomright">
    <path d="M ${cx + cw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - r} Q ${cx + cw + f} ${cy + ch + f} ${cx + cw + f - r} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} Z" fill="#0C2038" fill-opacity="${Math.min(0.92, opts.fillOpacity + 0.12).toFixed(2)}"/>
  </g>
  ${maskBlock}
  <rect id="hint-top-margin" x="40" y="84" width="4" height="${opts.margin}" fill="#ff00ff"/>
  <rect id="hint-bottom-margin" x="48" y="84" width="4" height="${opts.margin}" fill="#ff00ff"/>
  <rect id="hint-left-margin" x="56" y="84" width="${opts.margin}" height="4" fill="#ff00ff"/>
  <rect id="hint-right-margin" x="72" y="84" width="${opts.margin}" height="4" fill="#ff00ff"/>
  <rect id="hint-stretch-borders" x="88" y="84" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Windows 7 Superbar Taskbar Tile SVG (normal, hover sky-glow, focus frosted glass, attention amber) */
function buildWin7TasksSvg(): string {
  const states = [
    { prefix: 'normal', top: '#78BEE8', topOp: 0.22, bot: '#1A3E64', botOp: 0.34, rim: '#D4EEFF', rimOp: 0.42 },
    { prefix: 'hover', top: '#C4ECFF', topOp: 0.56, bot: '#2D84C8', botOp: 0.58, rim: '#FFFFFF', rimOp: 0.85 },
    { prefix: 'focus', top: '#E8F7FF', topOp: 0.68, bot: '#399CE4', botOp: 0.62, rim: '#FFFFFF', rimOp: 0.94 },
    { prefix: 'attention', top: '#FFD88A', topOp: 0.88, bot: '#E06810', botOp: 0.88, rim: '#FFF2CC', rimOp: 0.96 },
    { prefix: 'minimized', top: '#5EA2CF', topOp: 0.14, bot: '#122D4C', botOp: 0.24, rim: '#A8D4F4', rimOp: 0.26 },
  ];

  const f = 6;
  const cw = 34;
  const ch = 22;
  const stride = 60;
  const totalW = states.length * stride + 20;

  const defs = states
    .map(
      (s) => `    <linearGradient id="g-${s.prefix}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${s.top}" stop-opacity="${s.topOp}"/>
      <stop offset="48%" stop-color="${s.top}" stop-opacity="${(s.topOp * 0.6).toFixed(2)}"/>
      <stop offset="52%" stop-color="${s.bot}" stop-opacity="${s.botOp}"/>
      <stop offset="100%" stop-color="${s.bot}" stop-opacity="${Math.min(0.95, s.botOp + 0.15).toFixed(2)}"/>
    </linearGradient>`
    )
    .join('\n');

  const chunks = states
    .map((s, idx) => {
      const ox = 12 + idx * stride;
      const oy = 12;
      return `
  <rect id="${s.prefix}-center" x="${ox + f}" y="${oy + f}" width="${cw}" height="${ch}" fill="url(#g-${s.prefix})"/>
  <g id="${s.prefix}-top">
    <rect x="${ox + f}" y="${oy}" width="${cw}" height="${f}" fill="${s.top}" fill-opacity="${s.topOp}"/>
    <rect x="${ox + f}" y="${oy}" width="${cw}" height="1" fill="#0A1E36" fill-opacity="0.58"/>
    <rect x="${ox + f}" y="${oy + 1}" width="${cw}" height="1.2" fill="${s.rim}" fill-opacity="${s.rimOp}"/>
  </g>
  <g id="${s.prefix}-bottom">
    <rect x="${ox + f}" y="${oy + f + ch}" width="${cw}" height="${f}" fill="${s.bot}" fill-opacity="${s.botOp}"/>
    <rect x="${ox + f}" y="${oy + f + ch + f - 1}" width="${cw}" height="1" fill="#0A1E36" fill-opacity="0.62"/>
  </g>
  <g id="${s.prefix}-left">
    <rect x="${ox}" y="${oy + f}" width="${f}" height="${ch}" fill="url(#g-${s.prefix})"/>
    <rect x="${ox}" y="${oy + f}" width="1" height="${ch}" fill="#0A1E36" fill-opacity="0.52"/>
    <rect x="${ox + 1}" y="${oy + f}" width="1" height="${ch}" fill="${s.rim}" fill-opacity="${(s.rimOp * 0.72).toFixed(2)}"/>
  </g>
  <g id="${s.prefix}-right">
    <rect x="${ox + f + cw}" y="${oy + f}" width="${f}" height="${ch}" fill="url(#g-${s.prefix})"/>
    <rect x="${ox + f + cw + f - 1}" y="${oy + f}" width="1" height="${ch}" fill="#0A1E36" fill-opacity="0.52"/>
    <rect x="${ox + f + cw + f - 2}" y="${oy + f}" width="1" height="${ch}" fill="${s.rim}" fill-opacity="${(s.rimOp * 0.72).toFixed(2)}"/>
  </g>
  <rect id="${s.prefix}-topleft" x="${ox}" y="${oy}" width="${f}" height="${f}" rx="2" fill="${s.top}" fill-opacity="${s.topOp}"/>
  <rect id="${s.prefix}-topright" x="${ox + f + cw}" y="${oy}" width="${f}" height="${f}" rx="2" fill="${s.top}" fill-opacity="${s.topOp}"/>
  <rect id="${s.prefix}-bottomleft" x="${ox}" y="${oy + f + ch}" width="${f}" height="${f}" rx="2" fill="${s.bot}" fill-opacity="${s.botOp}"/>
  <rect id="${s.prefix}-bottomright" x="${ox + f + cw}" y="${oy + f + ch}" width="${f}" height="${f}" rx="2" fill="${s.bot}" fill-opacity="${s.botOp}"/>
  <rect id="${s.prefix}-hint-top-margin" x="${ox + 8}" y="54" width="4" height="3" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-bottom-margin" x="${ox + 14}" y="54" width="4" height="3" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-left-margin" x="${ox + 20}" y="54" width="4" height="4" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-right-margin" x="${ox + 28}" y="54" width="4" height="4" fill="#ff00ff"/>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} 70" width="${totalW}" height="70">
  <defs>
${defs}
  </defs>
${chunks}
  <rect id="hint-stretch-borders" x="6" y="62" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Authentic Windows 7 Aero Glass Aurorae Window Decoration SVG */
function buildAeroAuroraeDecorationSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 200" width="420" height="200">
  <defs>
    <linearGradient id="aeroGlassActive" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D4ECFC" stop-opacity="0.88"/>
      <stop offset="46%" stop-color="#9ACBF0" stop-opacity="0.78"/>
      <stop offset="52%" stop-color="#76B2E2" stop-opacity="0.74"/>
      <stop offset="100%" stop-color="#8BC4ED" stop-opacity="0.80"/>
    </linearGradient>
    <linearGradient id="aeroGlassInactive" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#EAF2F8" stop-opacity="0.78"/>
      <stop offset="50%" stop-color="#CEDCE8" stop-opacity="0.68"/>
      <stop offset="100%" stop-color="#D6E2EC" stop-opacity="0.72"/>
    </linearGradient>
    <linearGradient id="aeroStreak" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.45"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <!-- ACTIVE WINDOW FRAME -->
  <rect id="decoration-center" x="40" y="50" width="100" height="80" fill="#F0F0F0"/>
  <g id="decoration-top">
    <rect x="40" y="20" width="100" height="30" fill="url(#aeroGlassActive)"/>
    <polygon points="48,21 96,21 82,49 34,49" fill="url(#aeroStreak)"/>
    <rect x="40" y="20" width="100" height="1" fill="#1E4B78" fill-opacity="0.78"/>
    <rect x="40" y="21" width="100" height="1.2" fill="#FFFFFF" fill-opacity="0.82"/>
    <rect x="40" y="49" width="100" height="1" fill="#46729C" fill-opacity="0.65"/>
  </g>
  <g id="decoration-topleft">
    <path d="M 32 27 Q 32 20 39 20 L 40 20 L 40 50 L 32 50 Z" fill="url(#aeroGlassActive)"/>
    <path d="M 32 27 Q 32 20 39 20 L 40 20 L 40 21 L 39 21 Q 33 21 33 27 L 33 50 L 32 50 Z" fill="#1E4B78" fill-opacity="0.78"/>
    <path d="M 33 27 Q 33 21 39 21 L 40 21 L 40 22.2 L 39 22.2 Q 34.2 22.2 34.2 27 L 34.2 50 L 33 50 Z" fill="#FFFFFF" fill-opacity="0.82"/>
  </g>
  <g id="decoration-topright">
    <path d="M 140 20 L 141 20 Q 148 20 148 27 L 148 50 L 140 50 Z" fill="url(#aeroGlassActive)"/>
    <path d="M 140 20 L 141 20 Q 148 20 148 27 L 148 50 L 147 50 L 147 27 Q 147 21 141 21 L 140 21 Z" fill="#1E4B78" fill-opacity="0.78"/>
    <path d="M 140 21 L 141 21 Q 147 21 147 27 L 147 50 L 145.8 50 L 145.8 27 Q 145.8 22.2 141 22.2 L 140 22.2 Z" fill="#FFFFFF" fill-opacity="0.82"/>
  </g>
  <g id="decoration-left">
    <rect x="32" y="50" width="8" height="80" fill="url(#aeroGlassActive)"/>
    <rect x="32" y="50" width="1" height="80" fill="#1E4B78" fill-opacity="0.78"/>
    <rect x="33" y="50" width="1.2" height="80" fill="#FFFFFF" fill-opacity="0.72"/>
    <rect x="39" y="50" width="1" height="80" fill="#46729C" fill-opacity="0.58"/>
  </g>
  <g id="decoration-right">
    <rect x="140" y="50" width="8" height="80" fill="url(#aeroGlassActive)"/>
    <rect x="147" y="50" width="1" height="80" fill="#1E4B78" fill-opacity="0.78"/>
    <rect x="145.8" y="50" width="1.2" height="80" fill="#FFFFFF" fill-opacity="0.72"/>
    <rect x="140" y="50" width="1" height="80" fill="#46729C" fill-opacity="0.58"/>
  </g>
  <g id="decoration-bottom">
    <rect x="40" y="130" width="100" height="8" fill="url(#aeroGlassActive)"/>
    <rect x="40" y="130" width="100" height="1" fill="#46729C" fill-opacity="0.58"/>
    <rect x="40" y="136" width="100" height="1" fill="#FFFFFF" fill-opacity="0.68"/>
    <rect x="40" y="137" width="100" height="1" fill="#1E4B78" fill-opacity="0.78"/>
  </g>
  <g id="decoration-bottomleft">
    <path d="M 32 130 L 40 130 L 40 138 L 36 138 Q 32 138 32 134 Z" fill="url(#aeroGlassActive)"/>
    <path d="M 32 130 L 33 130 L 33 134 Q 33 137 36 137 L 40 137 L 40 138 L 36 138 Q 32 138 32 134 Z" fill="#1E4B78" fill-opacity="0.78"/>
  </g>
  <g id="decoration-bottomright">
    <path d="M 140 130 L 148 130 L 148 134 Q 148 138 144 138 L 140 138 Z" fill="url(#aeroGlassActive)"/>
    <path d="M 147 130 L 148 130 L 148 134 Q 148 138 144 138 L 140 138 L 140 137 L 144 137 Q 147 137 147 134 Z" fill="#1E4B78" fill-opacity="0.78"/>
  </g>

  <!-- INACTIVE WINDOW FRAME -->
  <rect id="decoration-inactive-center" x="230" y="50" width="100" height="80" fill="#F0F0F0"/>
  <g id="decoration-inactive-top">
    <rect x="230" y="20" width="100" height="30" fill="url(#aeroGlassInactive)"/>
    <rect x="230" y="20" width="100" height="1" fill="#6E8296" fill-opacity="0.65"/>
    <rect x="230" y="21" width="100" height="1" fill="#FFFFFF" fill-opacity="0.65"/>
    <rect x="230" y="49" width="100" height="1" fill="#98A8B8" fill-opacity="0.55"/>
  </g>
  <g id="decoration-inactive-topleft">
    <path d="M 222 27 Q 222 20 229 20 L 230 20 L 230 50 L 222 50 Z" fill="url(#aeroGlassInactive)"/>
  </g>
  <g id="decoration-inactive-topright">
    <path d="M 330 20 L 331 20 Q 338 20 338 27 L 338 50 L 330 50 Z" fill="url(#aeroGlassInactive)"/>
  </g>
  <g id="decoration-inactive-left">
    <rect x="222" y="50" width="8" height="80" fill="url(#aeroGlassInactive)"/>
    <rect x="222" y="50" width="1" height="80" fill="#6E8296" fill-opacity="0.65"/>
  </g>
  <g id="decoration-inactive-right">
    <rect x="330" y="50" width="8" height="80" fill="url(#aeroGlassInactive)"/>
    <rect x="337" y="50" width="1" height="80" fill="#6E8296" fill-opacity="0.65"/>
  </g>
  <g id="decoration-inactive-bottom">
    <rect x="230" y="130" width="100" height="8" fill="url(#aeroGlassInactive)"/>
    <rect x="230" y="137" width="100" height="1" fill="#6E8296" fill-opacity="0.65"/>
  </g>
  <g id="decoration-inactive-bottomleft">
    <path d="M 222 130 L 230 130 L 230 138 L 226 138 Q 222 138 222 134 Z" fill="url(#aeroGlassInactive)"/>
  </g>
  <g id="decoration-inactive-bottomright">
    <path d="M 330 130 L 338 130 L 338 134 Q 338 138 334 138 L 330 138 Z" fill="url(#aeroGlassInactive)"/>
  </g>
</svg>
`;
}

/** Authentic Windows 7 Aero Caption Buttons (wide glowing crimson Close, sky-glow Minimize/Maximize/Restore) */
function buildAeroCaptionButtonSvg(kind: 'close' | 'maximize' | 'restore' | 'minimize'): string {
  const isClose = kind === 'close';
  const w = isClose ? 47 : 29;
  const h = 20;

  const glyph = (cx: number, cy: number, color: string) => {
    if (kind === 'close') {
      return `<path d="M ${cx - 4.5} ${cy - 3.5} L ${cx - 2.2} ${cy - 3.5} L ${cx} ${cy - 1.2} L ${cx + 2.2} ${cy - 3.5} L ${cx + 4.5} ${cy - 3.5} L ${cx + 1.4} ${cy} L ${cx + 4.5} ${cy + 3.5} L ${cx + 2.2} ${cy + 3.5} L ${cx} ${cy + 1.2} L ${cx - 2.2} ${cy + 3.5} L ${cx - 4.5} ${cy + 3.5} L ${cx - 1.4} ${cy} Z" fill="${color}" stroke="#240808" stroke-opacity="0.45" stroke-width="0.6"/>`;
    }
    if (kind === 'maximize') {
      return `<rect x="${cx - 4.5}" y="${cy - 3.5}" width="9" height="7" fill="none" stroke="${color}" stroke-width="1.6"/><line x1="${cx - 4.5}" y1="${cy - 2.5}" x2="${cx + 4.5}" y2="${cy - 2.5}" stroke="${color}" stroke-width="1.8"/>`;
    }
    if (kind === 'restore') {
      return `<rect x="${cx - 2.5}" y="${cy - 4}" width="6.5" height="5.2" fill="none" stroke="${color}" stroke-width="1.3"/><rect x="${cx - 4.5}" y="${cy - 1.5}" width="6.5" height="5.2" fill="#FFFFFF" fill-opacity="0.16" stroke="${color}" stroke-width="1.4"/>`;
    }
    return `<rect x="${cx - 4.5}" y="${cy + 1.5}" width="9" height="2.2" rx="0.5" fill="${color}" stroke="#0E2844" stroke-opacity="0.45" stroke-width="0.5"/>`;
  };

  const states = [
    {
      id: 'active-center',
      x: 0,
      top: isClose ? '#E88B82' : '#D4ECFC',
      bot: isClose ? '#C4382A' : '#7CB8E4',
      op: isClose ? 0.94 : 0.62,
      border: isClose ? '#6A1612' : '#3A6A94',
      fg: '#FFFFFF',
    },
    {
      id: 'hover-center',
      x: w + 4,
      top: isClose ? '#FF8A7A' : '#EAF7FF',
      bot: isClose ? '#E62212' : '#40A8F0',
      op: 0.98,
      border: isClose ? '#7A100A' : '#1E64A2',
      fg: '#FFFFFF',
    },
    {
      id: 'pressed-center',
      x: (w + 4) * 2,
      top: isClose ? '#B82E22' : '#6EAEE0',
      bot: isClose ? '#7C160E' : '#286EA8',
      op: 0.98,
      border: isClose ? '#520C08' : '#164A7A',
      fg: '#EAF6FF',
    },
    {
      id: 'inactive-center',
      x: (w + 4) * 3,
      top: '#EAF2F8',
      bot: '#C8D8E6',
      op: 0.52,
      border: '#7C90A4',
      fg: '#485A6E',
    },
    {
      id: 'hover-inactive-center',
      x: (w + 4) * 4,
      top: isClose ? '#F47668' : '#E2F2FC',
      bot: isClose ? '#D8281A' : '#5EAEE8',
      op: 0.94,
      border: isClose ? '#7A1610' : '#2E72AC',
      fg: '#FFFFFF',
    },
    {
      id: 'pressed-inactive-center',
      x: (w + 4) * 5,
      top: isClose ? '#B82E22' : '#6EAEE0',
      bot: isClose ? '#7C160E' : '#286EA8',
      op: 0.96,
      border: isClose ? '#520C08' : '#164A7A',
      fg: '#EAF6FF',
    },
  ];

  const totalW = (w + 4) * states.length;
  const defs = states
    .map(
      (s, i) => `    <linearGradient id="bg${i}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${s.top}" stop-opacity="${s.op}"/>
      <stop offset="48%" stop-color="${s.top}" stop-opacity="${(s.op * 0.85).toFixed(2)}"/>
      <stop offset="52%" stop-color="${s.bot}" stop-opacity="${s.op}"/>
      <stop offset="100%" stop-color="${s.bot}" stop-opacity="${Math.min(1, s.op + 0.06).toFixed(2)}"/>
    </linearGradient>`
    )
    .join('\n');

  const items = states
    .map(
      (s, i) => `  <g id="${s.id}" transform="translate(${s.x},0)">
    <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="2.5" fill="url(#bg${i})" stroke="${s.border}" stroke-opacity="0.72" stroke-width="0.9"/>
    <rect x="1.5" y="1.4" width="${w - 3}" height="${Math.round(h * 0.44)}" rx="1.6" fill="#FFFFFF" fill-opacity="0.34"/>
    ${glyph(w / 2, h / 2, s.fg)}
  </g>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${h}" width="${totalW}" height="${h}">
  <defs>
${defs}
  </defs>
${items}
</svg>
`;
}

/** Authentic Windows 7 Aero Light Kvantum Widget Style */
function buildWin7KvantumConfig(): string {
  return `[%General]
author=Goshawk Side Project
comment=Authentic Windows 7 Aero Glass light widget style
x11drag=menubar_and_primary_toolbar
alt_mnemonic=true
left_tabs=false
attach_active_tab=true
mirror_doc_tabs=true
group_toolbar_buttons=false
toolbar_item_spacing=2
toolbar_interior_spacing=2
spread_progressbar=false
composite=true
menu_shadow_depth=7
tooltip_shadow_depth=5
splitter_width=5
scroll_width=15
scroll_arrows=true
scroll_min_extent=32
slider_width=4
slider_handle_width=14
slider_handle_length=20
tickless_slider_handle_size=16
center_toolbar_handle=true
check_size=14
textless_progressbar=false
progressbar_thickness=14
menubar_mouse_tracking=true
toolbutton_style=1
double_click=false
translucent_windows=false
blurring=true
popup_blurring=true
opaque=kaffeine,kmplayer,subtitlecomposer,kdenlive,vlc,smplayer,smplayer2,avidemux,avidemux2_qt4,avidemux3_qt4,avidemux3_qt5,kamoso,QtCreator,VirtualBox,trojita,dragon,digikam
groupbox_top_label=true
button_contents_shift=true
scrollbar_in_view=false
transient_scrollbar=false
transient_groove=false
layout_spacing=4
layout_margin=6
small_icon_size=16
large_icon_size=32
button_icon_size=16
toolbar_icon_size=22
combo_as_lineedit=false
animate_states=true
button_animate=true
no_window_pattern=true
respect_DE=true
click_behavior=0
contrast=1.0
intensity=1.0
saturation=1.0

[GeneralColors]
window.color=#F0F0F0
base.color=#FFFFFF
alt.base.color=#F5F9FE
button.color=#ECECEC
light.color=#FFFFFF
mid.light.color=#E3E3E3
dark.color=#A0A0A0
mid.color=#C8C8C8
highlight.color=#3399FF
inactive.highlight.color=#D4E4F4
tooltip.base.color=#FAFCFF
text.color=#000000
window.text.color=#000000
button.text.color=#000000
disabled.text.color=#808080
tooltip.text.color=#1C2634
highlight.text.color=#FFFFFF
link.color=#0066CC
link.visited.color=#551A8B
progress.indicator.text.color=#000000

[PanelButtonCommand]
inherits=PanelButtonTool
frame=true
frame.element=button
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
interior=true
interior.element=button
indicator.size=8
text.normal.color=#000000
text.focus.color=#000000
text.press.color=#000000
text.toggle.color=#000000
text.margin.top=3
text.margin.bottom=3
text.margin.left=8
text.margin.right=8

[PanelButtonTool]
frame=true
frame.element=tbutton
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
interior=true
interior.element=tbutton
text.normal.color=#000000
text.focus.color=#003366
text.press.color=#003366
text.toggle.color=#003366

[LineEdit]
frame=true
frame.element=lineedit
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
interior=true
interior.element=lineedit
text.margin.top=2
text.margin.bottom=2
text.margin.left=4
text.margin.right=4

[Progressbar]
frame=true
frame.element=progress
frame.top=2
frame.bottom=2
frame.left=2
frame.right=2
interior=true
interior.element=progress
text.normal.color=#000000

[ProgressbarContents]
frame=false
interior=true
interior.element=progress-pattern

[Menu]
frame=true
frame.element=menu
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
interior=true
interior.element=menu
text.normal.color=#000000

[MenuItem]
frame=true
frame.element=menuitem
frame.top=2
frame.bottom=2
frame.left=2
frame.right=2
interior=true
interior.element=menuitem
text.normal.color=#000000
text.focus.color=#000000
text.margin.top=3
text.margin.bottom=3
text.margin.left=6
text.margin.right=6
`;
}

function buildWin7KvantumSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220" width="360" height="220">
  <defs>
    <linearGradient id="win7BtnNormal" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F2F2F2"/>
      <stop offset="48%" stop-color="#EBEBEB"/>
      <stop offset="52%" stop-color="#DDDDDD"/>
      <stop offset="100%" stop-color="#CFCFCF"/>
    </linearGradient>
    <linearGradient id="win7BtnFocus" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#EAF6FD"/>
      <stop offset="48%" stop-color="#D9F0FC"/>
      <stop offset="52%" stop-color="#BEE6FD"/>
      <stop offset="100%" stop-color="#A7D9F5"/>
    </linearGradient>
    <linearGradient id="win7BtnPress" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E5F4FC"/>
      <stop offset="48%" stop-color="#C4E5F6"/>
      <stop offset="52%" stop-color="#98D1EF"/>
      <stop offset="100%" stop-color="#68B3DB"/>
    </linearGradient>
    <linearGradient id="win7ProgGreen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#A8F4B4"/>
      <stop offset="45%" stop-color="#48D85E"/>
      <stop offset="52%" stop-color="#06B025"/>
      <stop offset="100%" stop-color="#1EC83C"/>
    </linearGradient>
    <linearGradient id="win7MenuHover" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F1F8FE"/>
      <stop offset="100%" stop-color="#D2E8FC"/>
    </linearGradient>
  </defs>

  <!-- Pushbuttons -->
  <rect id="button-normal" x="10" y="10" width="44" height="24" rx="3" fill="url(#win7BtnNormal)" stroke="#707070" stroke-width="1"/>
  <rect id="button-focused" x="62" y="10" width="44" height="24" rx="3" fill="url(#win7BtnFocus)" stroke="#3C7FB1" stroke-width="1"/>
  <rect id="button-pressed" x="114" y="10" width="44" height="24" rx="3" fill="url(#win7BtnPress)" stroke="#2C628B" stroke-width="1"/>
  <rect id="button-toggled" x="166" y="10" width="44" height="24" rx="3" fill="url(#win7BtnPress)" stroke="#2C628B" stroke-width="1"/>

  <!-- Toolbuttons -->
  <rect id="tbutton-normal" x="10" y="44" width="44" height="24" rx="3" fill="#F0F0F0" fill-opacity="0.01"/>
  <rect id="tbutton-focused" x="62" y="44" width="44" height="24" rx="3" fill="url(#win7BtnFocus)" stroke="#3C7FB1" stroke-width="1"/>
  <rect id="tbutton-pressed" x="114" y="44" width="44" height="24" rx="3" fill="url(#win7BtnPress)" stroke="#2C628B" stroke-width="1"/>
  <rect id="tbutton-toggled" x="166" y="44" width="44" height="24" rx="3" fill="url(#win7BtnFocus)" stroke="#3C7FB1" stroke-width="1"/>

  <!-- LineEdit -->
  <rect id="lineedit-normal" x="10" y="80" width="60" height="24" rx="2" fill="#FFFFFF" stroke="#ABADB3" stroke-width="1"/>
  <rect id="lineedit-focused" x="78" y="80" width="60" height="24" rx="2" fill="#FFFFFF" stroke="#3D7BAD" stroke-width="1.2"/>

  <!-- Progress Bar (Classic Windows 7 Emerald Green) -->
  <rect id="progress-normal" x="10" y="116" width="84" height="16" rx="2" fill="#E6E6E6" stroke="#BCBCBC" stroke-width="1"/>
  <rect id="progress-pattern-normal" x="104" y="116" width="60" height="14" rx="1" fill="url(#win7ProgGreen)"/>

  <!-- Menus -->
  <rect id="menu-normal" x="10" y="144" width="60" height="44" rx="1" fill="#F5F5F5" stroke="#979797" stroke-width="1"/>
  <rect id="menuitem-normal" x="80" y="144" width="56" height="22" rx="2" fill="#F5F5F5" fill-opacity="0"/>
  <rect id="menuitem-focused" x="144" y="144" width="56" height="22" rx="2" fill="url(#win7MenuHover)" stroke="#7DA2CE" stroke-width="1"/>
</svg>
`;
}

/**
 * Authentic Windows 7 Start Menu KDE Plasma 6 Plasmoid (org.goshawk.win7start)
 * Features:
 *  - Glossy 42px Windows 7 Start Orb (idle / hover aqua glow / pressed)
 *  - Translucent Aero Glass outer DWM frame with diagonal specular reflection
 *  - Protruding square glass-framed User Avatar at top-right
 *  - Authentic 2-column layout:
 *      Left (crisp white): Pinned/Frequent apps + "▸ All Programs" / "◂ Back" toggle + live "Search programs and files" filter
 *      Right (smoked Aero glass): User, Documents, Pictures, Music, Games | Computer, Control Panel, Devices and Printers, Default Programs, Help and Support
 *  - Split Aero glass "Shut down | ▸" power button with authentic power flyout menu
 */
function buildWin7StartMenuQml(): string {
  return `import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.kirigami as Kirigami
import org.kde.plasma.private.kicker as Kicker
import org.kde.plasma.plasma5support as Plasma5Support

PlasmoidItem {
    id: root

    preferredRepresentation: compactRepresentation
    Plasmoid.status: root.expanded ? PlasmaCore.Types.RequiresAttentionStatus : PlasmaCore.Types.PassiveStatus

    property bool showAllPrograms: false
    property bool powerMenuOpen: false
    property string searchQuery: ""
    property string currentUser: "User"
    property string homePath: ""

    // Kicker RootModel gives live access to all installed desktop apps
    Kicker.RootModel {
        id: rootModel
        autoPopulate: true
        appNameFormat: 0
        flat: true
        sorted: true
        showSeparators: false
        appletInterface: root
        showAllApps: true
        showRecentApps: false
        showRecentDocs: false
        showPowerSession: false
    }

    // Runner-style live filter over flat all-apps model
    property var allAppsList: []

    function rebuildAppCache() {
        var list = [];
        try {
            var allGroup = null;
            for (var i = 0; i < rootModel.count; i++) {
                var idx = rootModel.index(i, 0);
                var label = String(rootModel.data(idx, Qt.DisplayRole) || "");
                var sub = rootModel.modelForRow(i);
                if (sub && sub.count > 0) {
                    if (label.toLowerCase().indexOf("all") !== -1) {
                        allGroup = sub;
                        break;
                    }
                    if (!allGroup) allGroup = sub;
                }
            }
            var src = allGroup ? allGroup : rootModel;
            var seen = {};
            for (var j = 0; j < src.count; j++) {
                var aIdx = src.index(j, 0);
                var name = String(src.data(aIdx, Qt.DisplayRole) || "");
                var desc = String(src.data(aIdx, Qt.UserRole + 1) || "");
                var iconVal = src.data(aIdx, Qt.DecorationRole);
                var iconName = typeof iconVal === "string" ? iconVal : "application-x-executable";
                if (!name || seen[name]) continue;
                seen[name] = true;
                list.push({
                    name: name,
                    desc: desc,
                    icon: iconName,
                    rowIndex: j,
                    isSubModel: !!allGroup,
                    srcModel: src
                });
            }
        } catch (e) {
            // Fallback handled below
        }
        list.sort(function(a, b) { return a.name.localeCompare(b.name); });
        root.allAppsList = list;
    }

    Timer {
        id: cacheRefreshTimer
        interval: 450
        repeat: false
        onTriggered: root.rebuildAppCache()
    }

    Component.onCompleted: {
        cacheRefreshTimer.start();
        userInfoSource.connectSource("printf '%s|%s' \\"$USER\\" \\"$HOME\\"");
    }

    onExpandedChanged: {
        if (expanded) {
            root.powerMenuOpen = false;
            root.showAllPrograms = false;
            root.searchQuery = "";
            if (root.allAppsList.length === 0) {
                root.rebuildAppCache();
            }
            searchFocusTimer.start();
        }
    }

    Timer {
        id: searchFocusTimer
        interval: 60
        repeat: false
        onTriggered: {
            if (root.fullRepresentationItem && root.fullRepresentationItem.searchInput) {
                root.fullRepresentationItem.searchInput.forceActiveFocus();
            }
        }
    }

    Plasma5Support.DataSource {
        id: execSource
        engine: "executable"
        connectedSources: []
        onNewData: function(sourceName, data) {
            disconnectSource(sourceName);
        }
    }

    Plasma5Support.DataSource {
        id: userInfoSource
        engine: "executable"
        connectedSources: []
        onNewData: function(sourceName, data) {
            var out = String(data["stdout"] || "").trim();
            if (out.indexOf("|") !== -1) {
                var parts = out.split("|");
                if (parts[0]) root.currentUser = parts[0];
                if (parts[1]) root.homePath = parts[1];
            }
            disconnectSource(sourceName);
        }
    }

    function runCommand(cmd) {
        root.expanded = false;
        execSource.connectSource(cmd);
    }

    function launchKickerApp(itemObj) {
        root.expanded = false;
        try {
            if (itemObj && itemObj.srcModel) {
                itemObj.srcModel.trigger(itemObj.rowIndex, "", null);
                return;
            }
        } catch (e) {}
    }

    readonly property var pinnedDefaults: [
        { name: "Internet Browser", subtitle: "Web Browser", icon: "internet-web-browser", cmd: "xdg-open https:// &>/dev/null &" },
        { name: "File Explorer", subtitle: "Dolphin", icon: "system-file-manager", cmd: "dolphin &>/dev/null &" },
        { name: "Control Panel", subtitle: "System Settings", icon: "preferences-system", cmd: "systemsettings &>/dev/null &" },
        { name: "Command Prompt", subtitle: "Konsole Terminal", icon: "utilities-terminal", cmd: "konsole &>/dev/null &" },
        { name: "Media Player", subtitle: "Audio & Video", icon: "multimedia-player", cmd: "vlc &>/dev/null || haruna &>/dev/null || dragon &>/dev/null &" },
        { name: "Software Center", subtitle: "Discover", icon: "system-software-install", cmd: "plasma-discover &>/dev/null &" },
        { name: "Calculator", subtitle: "KCalc", icon: "accessories-calculator", cmd: "kcalc &>/dev/null &" },
        { name: "Notepad", subtitle: "Text Editor", icon: "accessories-text-editor", cmd: "kate &>/dev/null || kwrite &>/dev/null &" },
        { name: "System Monitor", subtitle: "Task Manager", icon: "utilities-system-monitor", cmd: "plasma-systemmonitor &>/dev/null &" }
    ]

    readonly property var rightColumnTop: [
        { label: root.currentUser, cmd: "dolphin \\"$HOME\\" &>/dev/null &" },
        { label: "Documents", cmd: "dolphin \\"$HOME/Documents\\" &>/dev/null &" },
        { label: "Pictures", cmd: "dolphin \\"$HOME/Pictures\\" &>/dev/null &" },
        { label: "Music", cmd: "dolphin \\"$HOME/Music\\" &>/dev/null &" },
        { label: "Games", cmd: "dolphin \\"$HOME\\" &>/dev/null &" }
    ]

    readonly property var rightColumnBottom: [
        { label: "Computer", cmd: "dolphin / &>/dev/null &" },
        { label: "Control Panel", cmd: "systemsettings &>/dev/null &" },
        { label: "Devices and Printers", cmd: "systemsettings kcm_printer_manager &>/dev/null || systemsettings &>/dev/null &" },
        { label: "Default Programs", cmd: "systemsettings kcm_componentchooser &>/dev/null || systemsettings &>/dev/null &" },
        { label: "Help and Support", cmd: "khelpcenter &>/dev/null || xdg-open https://docs.kde.org &>/dev/null &" }
    ]

    function filteredApps() {
        var q = root.searchQuery.trim().toLowerCase();
        if (!q) return root.allAppsList;
        var out = [];
        for (var i = 0; i < root.allAppsList.length; i++) {
            var it = root.allAppsList[i];
            if (it.name.toLowerCase().indexOf(q) !== -1 || it.desc.toLowerCase().indexOf(q) !== -1) {
                out.push(it);
            }
        }
        return out;
    }

    // =========================================================================
    // COMPACT REPRESENTATION — Iconic Windows 7 Glossy Glass Start Orb
    // =========================================================================
    compactRepresentation: Item {
        id: orbButton
        Layout.minimumWidth: 44
        Layout.preferredWidth: 46
        Layout.maximumWidth: 50
        Layout.fillHeight: true

        property bool hovered: orbMouse.containsMouse
        property bool pressed: orbMouse.pressed || root.expanded

        Image {
            id: orbImg
            anchors.centerIn: parent
            width: Math.min(parent.width, Math.max(38, parent.height + 2))
            height: width
            sourceSize.width: 96
            sourceSize.height: 96
            smooth: true
            source: orbButton.pressed
                ? Qt.resolvedUrl("../images/orb-pressed.svg")
                : (orbButton.hovered
                    ? Qt.resolvedUrl("../images/orb-hover.svg")
                    : Qt.resolvedUrl("../images/orb-idle.svg"))
        }

        MouseArea {
            id: orbMouse
            anchors.fill: parent
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: root.expanded = !root.expanded
        }
    }

    // =========================================================================
    // FULL REPRESENTATION — Authentic Windows 7 Aero Glass 2-Column Start Menu
    // =========================================================================
    fullRepresentation: Item {
        id: menuRoot
        Layout.minimumWidth: 424
        Layout.preferredWidth: 424
        Layout.maximumWidth: 424
        Layout.minimumHeight: 530
        Layout.preferredHeight: 530
        Layout.maximumHeight: 530

        property alias searchInput: searchField

        // Outer translucent Aero Glass DWM Frame
        Rectangle {
            id: aeroFrame
            anchors.fill: parent
            anchors.topMargin: 16
            radius: 7
            clip: true
            border.width: 1
            border.color: "#BF0E2640"
            gradient: Gradient {
                GradientStop { position: 0.0; color: "#D9234B72" }
                GradientStop { position: 0.45; color: "#DE19395A" }
                GradientStop { position: 1.0; color: "#EB0E243C" }
            }

            // Crisp inner white Aero glass bevel
            Rectangle {
                anchors.fill: parent
                anchors.margins: 1
                radius: 6
                color: "transparent"
                border.width: 1
                border.color: "#80FFFFFF"
            }

            // Iconic diagonal Aero glass light reflection band
            Rectangle {
                x: 205
                y: 2
                width: 118
                height: parent.height - 4
                rotation: 12
                opacity: 0.14
                gradient: Gradient {
                    GradientStop { position: 0.0; color: "#FFFFFF" }
                    GradientStop { position: 0.55; color: "#9CE0FF" }
                    GradientStop { position: 1.0; color: "transparent" }
                }
            }

            // MAIN 2-COLUMN CONTENT
            Row {
                anchors.fill: parent
                anchors.margins: 9
                spacing: 8

                // -------------------------------------------------------------
                // LEFT WHITE COLUMN — Programs + All Programs + Search Box
                // -------------------------------------------------------------
                Rectangle {
                    id: leftCol
                    width: 254
                    height: parent.height
                    radius: 4
                    color: "#FFFFFF"
                    border.width: 1
                    border.color: "#A6254463"
                    clip: true

                    ColumnLayout {
                        anchors.fill: parent
                        anchors.margins: 5
                        spacing: 3

                        // Program List Area
                        ListView {
                            id: appListView
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: 1
                            model: (root.searchQuery.trim().length > 0 || root.showAllPrograms)
                                ? root.filteredApps()
                                : root.pinnedDefaults

                            QQC2.ScrollBar.vertical: QQC2.ScrollBar {
                                policy: QQC2.ScrollBar.AsNeeded
                            }

                            delegate: Rectangle {
                                id: appRow
                                width: appListView.width - 4
                                height: 38
                                radius: 3
                                color: "transparent"
                                border.width: rowMouse.containsMouse ? 1 : 0
                                border.color: "#7DB5E8"

                                Rectangle {
                                    anchors.fill: parent
                                    anchors.margins: 1
                                    radius: 2
                                    visible: rowMouse.containsMouse
                                    gradient: Gradient {
                                        GradientStop { position: 0.0; color: "#F2F9FF" }
                                        GradientStop { position: 0.5; color: "#D9EEFD" }
                                        GradientStop { position: 1.0; color: "#C4E4FC" }
                                    }
                                }

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 6
                                    anchors.rightMargin: 6
                                    spacing: 9

                                    Kirigami.Icon {
                                        source: modelData.icon || "application-x-executable"
                                        Layout.preferredWidth: 28
                                        Layout.preferredHeight: 28
                                    }

                                    ColumnLayout {
                                        Layout.fillWidth: true
                                        spacing: 0
                                        Text {
                                            text: modelData.name || ""
                                            color: "#111111"
                                            font.pixelSize: 12
                                            font.family: "Segoe UI, Noto Sans, sans-serif"
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                        Text {
                                            visible: !!(modelData.subtitle || modelData.desc)
                                            text: modelData.subtitle || modelData.desc || ""
                                            color: "#606B78"
                                            font.pixelSize: 10
                                            font.family: "Segoe UI, Noto Sans, sans-serif"
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }
                                }

                                MouseArea {
                                    id: rowMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        if (modelData.cmd) {
                                            root.runCommand(modelData.cmd);
                                        } else {
                                            root.launchKickerApp(modelData);
                                        }
                                    }
                                }
                            }
                        }

                        // Subtle horizontal hairline above All Programs
                        Rectangle {
                            Layout.fillWidth: true
                            Layout.leftMargin: 6
                            Layout.rightMargin: 6
                            Layout.preferredHeight: 1
                            height: 1
                            color: "#D8E2EC"
                        }

                        // Classic "▸ All Programs" / "◂ Back" Toggle Row
                        Rectangle {
                            Layout.fillWidth: true
                            Layout.preferredHeight: 28
                            height: 28
                            radius: 3
                            color: allProgMouse.containsMouse ? "#DCEFFD" : "transparent"
                            border.width: allProgMouse.containsMouse ? 1 : 0
                            border.color: "#7DB5E8"

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 10
                                anchors.rightMargin: 8
                                spacing: 8

                                Text {
                                    text: root.showAllPrograms ? "◂" : "▸"
                                    color: "#1B5EA0"
                                    font.pixelSize: 13
                                    font.bold: true
                                }

                                Text {
                                    text: root.showAllPrograms ? "Back" : "All Programs"
                                    color: "#111111"
                                    font.pixelSize: 12
                                    font.weight: Font.Medium
                                    font.family: "Segoe UI, Noto Sans, sans-serif"
                                    Layout.fillWidth: true
                                }
                            }

                            MouseArea {
                                id: allProgMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: {
                                    root.searchQuery = "";
                                    root.showAllPrograms = !root.showAllPrograms;
                                }
                            }
                        }

                        // Recessed Classic "Search programs and files" Box
                        Rectangle {
                            Layout.fillWidth: true
                            Layout.topMargin: 2
                            Layout.preferredHeight: 30
                            height: 30
                            radius: 2
                            color: "#EEF4FA"
                            border.width: 1
                            border.color: "#B4C6D8"

                            Rectangle {
                                anchors.fill: parent
                                anchors.margins: 3
                                radius: 2
                                color: "#FFFFFF"
                                border.width: 1
                                border.color: searchField.activeFocus ? "#3C7FB1" : "#9BAAB8"

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 6
                                    anchors.rightMargin: 6
                                    spacing: 4

                                    TextInput {
                                        id: searchField
                                        Layout.fillWidth: true
                                        color: "#111111"
                                        font.pixelSize: 12
                                        font.italic: text.length === 0
                                        font.family: "Segoe UI, Noto Sans, sans-serif"
                                        verticalAlignment: TextInput.AlignVCenter
                                        text: root.searchQuery
                                        onTextChanged: root.searchQuery = text

                                        Text {
                                            anchors.fill: parent
                                            verticalAlignment: Text.AlignVCenter
                                            text: "Search programs and files"
                                            color: "#6C7886"
                                            font.pixelSize: 12
                                            font.italic: true
                                            font.family: "Segoe UI, Noto Sans, sans-serif"
                                            visible: searchField.text.length === 0
                                        }

                                        Keys.onReturnPressed: {
                                            var hits = root.filteredApps();
                                            if (hits.length > 0) {
                                                root.launchKickerApp(hits[0]);
                                            }
                                        }
                                        Keys.onEscapePressed: {
                                            if (root.searchQuery.length > 0) {
                                                root.searchQuery = "";
                                            } else {
                                                root.expanded = false;
                                            }
                                        }
                                    }

                                    Text {
                                        text: root.searchQuery.length > 0 ? "✕" : "⌕"
                                        color: "#366799"
                                        font.pixelSize: 13
                                        MouseArea {
                                            anchors.fill: parent
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: {
                                                if (root.searchQuery.length > 0) {
                                                    root.searchQuery = "";
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // -------------------------------------------------------------
                // RIGHT TRANSLUCENT GLASS COLUMN — Places + Shut Down Split Button
                // -------------------------------------------------------------
                Item {
                    id: rightCol
                    width: 144
                    height: parent.height

                    ColumnLayout {
                        anchors.fill: parent
                        anchors.topMargin: 44
                        spacing: 2

                        Repeater {
                            model: root.rightColumnTop
                            delegate: Rectangle {
                                Layout.fillWidth: true
                                Layout.preferredHeight: 29
                                height: 29
                                radius: 3
                                color: rtMouse.containsMouse ? "#4D7EC8FF" : "transparent"
                                border.width: rtMouse.containsMouse ? 1 : 0
                                border.color: "#80FFFFFF"

                                Text {
                                    anchors.verticalCenter: parent.verticalCenter
                                    anchors.left: parent.left
                                    anchors.leftMargin: 9
                                    anchors.right: parent.right
                                    anchors.rightMargin: 6
                                    text: modelData.label
                                    color: "#FFFFFF"
                                    font.pixelSize: 12
                                    font.family: "Segoe UI, Noto Sans, sans-serif"
                                    elide: Text.ElideRight
                                    style: Text.Raised
                                    styleColor: "#99000000"
                                }

                                MouseArea {
                                    id: rtMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: root.runCommand(modelData.cmd)
                                }
                            }
                        }

                        // Authentic Aero Glass Divider
                        Rectangle {
                            Layout.fillWidth: true
                            Layout.leftMargin: 8
                            Layout.rightMargin: 8
                            Layout.topMargin: 4
                            Layout.bottomMargin: 4
                            Layout.preferredHeight: 1
                            height: 1
                            color: "#45FFFFFF"
                        }

                        Repeater {
                            model: root.rightColumnBottom
                            delegate: Rectangle {
                                Layout.fillWidth: true
                                Layout.preferredHeight: 29
                                height: 29
                                radius: 3
                                color: rbMouse.containsMouse ? "#4D7EC8FF" : "transparent"
                                border.width: rbMouse.containsMouse ? 1 : 0
                                border.color: "#80FFFFFF"

                                Text {
                                    anchors.verticalCenter: parent.verticalCenter
                                    anchors.left: parent.left
                                    anchors.leftMargin: 9
                                    anchors.right: parent.right
                                    anchors.rightMargin: 6
                                    text: modelData.label
                                    color: "#FFFFFF"
                                    font.pixelSize: 12
                                    font.family: "Segoe UI, Noto Sans, sans-serif"
                                    elide: Text.ElideRight
                                    style: Text.Raised
                                    styleColor: "#99000000"
                                }

                                MouseArea {
                                    id: rbMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: root.runCommand(modelData.cmd)
                                }
                            }
                        }

                        Item { Layout.fillHeight: true }

                        // Classic Windows 7 Split "Shut down | ▸" Glass Button
                        Rectangle {
                            id: shutdownContainer
                            Layout.fillWidth: true
                            Layout.leftMargin: 4
                            Layout.rightMargin: 4
                            Layout.bottomMargin: 2
                            Layout.preferredHeight: 27
                            height: 27
                            radius: 3
                            border.width: 1
                            border.color: "#B30A1E36"
                            gradient: Gradient {
                                GradientStop { position: 0.0; color: "#78B8E6FF" }
                                GradientStop { position: 0.48; color: "#4D4F8AC0" }
                                GradientStop { position: 0.52; color: "#731A4470" }
                                GradientStop { position: 1.0; color: "#992A649A" }
                            }

                            Row {
                                anchors.fill: parent

                                // Primary Shut down button
                                Rectangle {
                                    width: parent.width - 24
                                    height: parent.height
                                    radius: 3
                                    color: sdMouse.containsMouse ? "#4D9CE0FF" : "transparent"

                                    Text {
                                        anchors.centerIn: parent
                                        text: "Shut down"
                                        color: "#FFFFFF"
                                        font.pixelSize: 12
                                        font.weight: Font.Medium
                                        font.family: "Segoe UI, Noto Sans, sans-serif"
                                        style: Text.Raised
                                        styleColor: "#99000000"
                                    }

                                    MouseArea {
                                        id: sdMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.runCommand("qdbus6 org.kde.Shutdown /Shutdown logoutAndShutdown 2>/dev/null || systemctl poweroff")
                                    }
                                }

                                // Vertical glass bevel divider
                                Rectangle {
                                    width: 1
                                    height: parent.height - 4
                                    anchors.verticalCenter: parent.verticalCenter
                                    color: "#70FFFFFF"
                                }

                                // Split arrow button
                                Rectangle {
                                    width: 23
                                    height: parent.height
                                    radius: 3
                                    color: arrowMouse.containsMouse ? "#599CE0FF" : "transparent"

                                    Text {
                                        anchors.centerIn: parent
                                        text: "▸"
                                        color: "#FFFFFF"
                                        font.pixelSize: 12
                                    }

                                    MouseArea {
                                        id: arrowMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.powerMenuOpen = !root.powerMenuOpen
                                    }
                                }
                            }
                        }
                    }

                    // Power Flyout Popup (Switch user / Log off / Lock / Restart / Sleep)
                    Rectangle {
                        visible: root.powerMenuOpen
                        width: 132
                        height: 146
                        anchors.right: parent.right
                        anchors.rightMargin: 4
                        anchors.bottom: parent.bottom
                        anchors.bottomMargin: 33
                        radius: 3
                        color: "#F5F7FA"
                        border.width: 1
                        border.color: "#7C8E9E"
                        z: 20

                        Column {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 1

                            Repeater {
                                model: [
                                    { label: "Log off", cmd: "qdbus6 org.kde.Shutdown /Shutdown logout 2>/dev/null || loginctl terminate-user \\"$USER\\"" },
                                    { label: "Lock", cmd: "loginctl lock-session" },
                                    { label: "Restart", cmd: "qdbus6 org.kde.Shutdown /Shutdown logoutAndReboot 2>/dev/null || systemctl reboot" },
                                    { label: "Sleep", cmd: "systemctl suspend" },
                                    { label: "Shut down", cmd: "qdbus6 org.kde.Shutdown /Shutdown logoutAndShutdown 2>/dev/null || systemctl poweroff" }
                                ]
                                delegate: Rectangle {
                                    width: parent.width
                                    height: 27
                                    radius: 2
                                    color: pmMouse.containsMouse ? "#D2E8FC" : "transparent"
                                    border.width: pmMouse.containsMouse ? 1 : 0
                                    border.color: "#7DA2CE"

                                    Text {
                                        anchors.verticalCenter: parent.verticalCenter
                                        anchors.left: parent.left
                                        anchors.leftMargin: 10
                                        text: modelData.label
                                        color: "#111111"
                                        font.pixelSize: 12
                                        font.family: "Segoe UI, Noto Sans, sans-serif"
                                    }

                                    MouseArea {
                                        id: pmMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: {
                                            root.powerMenuOpen = false;
                                            root.runCommand(modelData.cmd);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Protruding Iconic Windows 7 Framed Glass User Avatar (straddles top-right Aero border)
        Rectangle {
            id: userTileFrame
            width: 58
            height: 58
            x: parent.width - 108
            y: 0
            radius: 6
            border.width: 1
            border.color: "#B3122C4A"
            gradient: Gradient {
                GradientStop { position: 0.0; color: "#F2FFFFFF" }
                GradientStop { position: 0.45; color: "#B8BCE0FA" }
                GradientStop { position: 1.0; color: "#D9669CC8" }
            }

            Rectangle {
                anchors.fill: parent
                anchors.margins: 4
                radius: 3
                border.width: 1
                border.color: "#557C9E"
                gradient: Gradient {
                    GradientStop { position: 0.0; color: "#E8F6FF" }
                    GradientStop { position: 1.0; color: "#7EC2EE" }
                }
                clip: true

                // Crisp classic Windows 7 glass user portrait icon
                Kirigami.Icon {
                    anchors.centerIn: parent
                    width: 40
                    height: 40
                    source: "user-home"
                }
            }

            MouseArea {
                anchors.fill: parent
                cursorShape: Qt.PointingHandCursor
                onClicked: root.runCommand("systemsettings kcm_users &>/dev/null || systemsettings &>/dev/null &")
            }
        }
    }
}
`;
}

/** Authentic Windows 7 "Starting Windows" Glowing 4-Color Orb Splash Screen */
function buildWin7SplashQml(): string {
  return `import QtQuick

Rectangle {
    id: root
    color: "#000000"

    property int stage

    Item {
        id: orbCluster
        width: 120
        height: 120
        anchors.centerIn: parent
        anchors.verticalCenterOffset: -26

        property real t: 0
        NumberAnimation on t {
            from: 0
            to: 1
            duration: 2400
            loops: Animation.Infinite
            running: true
        }

        // Red top-left glowing pane
        Rectangle {
            width: 34
            height: 34
            radius: 8
            x: 22 + Math.sin(orbCluster.t * Math.PI * 2) * 3
            y: 22 + Math.cos(orbCluster.t * Math.PI * 2) * 2
            color: "#F14E23"
            opacity: 0.92
            Rectangle {
                anchors.centerIn: parent
                width: 46
                height: 46
                radius: 23
                color: "#FF6B3D"
                opacity: 0.28 + 0.16 * Math.sin(orbCluster.t * Math.PI * 2)
            }
        }

        // Green top-right glowing pane
        Rectangle {
            width: 34
            height: 34
            radius: 8
            x: 64 - Math.sin(orbCluster.t * Math.PI * 2) * 3
            y: 24 + Math.sin(orbCluster.t * Math.PI * 2) * 2
            color: "#7FBA00"
            opacity: 0.92
            Rectangle {
                anchors.centerIn: parent
                width: 46
                height: 46
                radius: 23
                color: "#9CE620"
                opacity: 0.28 + 0.16 * Math.cos(orbCluster.t * Math.PI * 2)
            }
        }

        // Blue bottom-left glowing pane
        Rectangle {
            width: 34
            height: 34
            radius: 8
            x: 20 + Math.cos(orbCluster.t * Math.PI * 2) * 3
            y: 64 - Math.sin(orbCluster.t * Math.PI * 2) * 2
            color: "#00A4EF"
            opacity: 0.92
            Rectangle {
                anchors.centerIn: parent
                width: 46
                height: 46
                radius: 23
                color: "#38C8FF"
                opacity: 0.28 + 0.16 * Math.sin(orbCluster.t * Math.PI * 2 + 1.5)
            }
        }

        // Yellow bottom-right glowing pane
        Rectangle {
            width: 34
            height: 34
            radius: 8
            x: 62 - Math.cos(orbCluster.t * Math.PI * 2) * 3
            y: 66 - Math.cos(orbCluster.t * Math.PI * 2) * 2
            color: "#FFB900"
            opacity: 0.92
            Rectangle {
                anchors.centerIn: parent
                width: 46
                height: 46
                radius: 23
                color: "#FFD84D"
                opacity: 0.28 + 0.16 * Math.cos(orbCluster.t * Math.PI * 2 + 1.5)
            }
        }
    }

    Text {
        anchors.top: orbCluster.bottom
        anchors.topMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        text: "Starting Windows 7 Aero"
        color: "#E8F2FC"
        font.pixelSize: 22
        font.weight: Font.Light
        font.family: "Segoe UI, Noto Sans, sans-serif"
    }

    Text {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 26
        anchors.horizontalCenter: parent.horizontalCenter
        text: "Windows 7 Aero Theme for KDE Plasma 6"
        color: "#7C8C9E"
        font.pixelSize: 11
        font.family: "Segoe UI, Noto Sans, sans-serif"
    }
}
`;
}

/** Authentic Windows 7 40px Flush-Bottom Aero Superbar Desktop Layout JS */
function buildWin7DesktopLayoutJs(): string {
  return `// Authentic Windows 7 Aero Superbar Layout for KDE Plasma 6
var existingPanels = panels();
for (var i = 0; i < existingPanels.length; i++) {
    existingPanels[i].remove();
}

var taskbar = new Panel("org.kde.panel");
taskbar.location = "bottom";
taskbar.height = 40;
taskbar.floating = false;
taskbar.alignment = "left";
taskbar.hiding = "none";

// 1. Authentic Windows 7 Glossy Start Orb & 2-Column Aero Start Menu
var startMenu = taskbar.addWidget("${PLASMOID_ID}");

// 2. Superbar Pinned Applications (Icons-Only Task Manager)
var tasks = taskbar.addWidget("org.kde.plasma.icontasks");
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("launchers", [
    "preferred://browser",
    "preferred://filemanager",
    "applications:org.kde.konsole.desktop",
    "applications:systemsettings.desktop"
]);
tasks.writeConfig("indicateAudioStreams", true);
tasks.writeConfig("showOnlyCurrentDesktop", false);
tasks.writeConfig("groupingStrategy", 1);

// 3. System Tray (white Aero notification icons)
var tray = taskbar.addWidget("org.kde.plasma.systemtray");

// 4. Authentic 2-Line Windows 7 Digital Clock (Time over Date)
var clock = taskbar.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", true);
clock.writeConfig("dateDisplayFormat", "BelowTime");
clock.writeConfig("dateFormat", "shortDate");
clock.writeConfig("showSeconds", "Never");

// 5. Iconic Far-Right Translucent Aero Peek "Show Desktop" Sliver
var peek = taskbar.addWidget("org.kde.plasma.showdesktop");
`;
}

/** Authentic Windows 7 Aero SDDM Logon Screen QML */
function buildWin7SddmMainQml(): string {
  return `import QtQuick 2.15
import QtQuick.Controls 2.15
import QtQuick.Layouts 1.15

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "#0B4C8A"

    property int sessionIndex: sessionModel.lastIndex >= 0 ? sessionModel.lastIndex : 0
    property string selectedUser: userModel.lastUser || ""

    Image {
        anchors.fill: parent
        source: "background.jpg"
        fillMode: Image.PreserveAspectCrop
        smooth: true
    }

    // Center Windows 7 Glass Framed Avatar & Password Prompt
    Column {
        anchors.centerIn: parent
        anchors.verticalCenterOffset: -24
        spacing: 14

        // Glossy Windows 7 Aero Glass User Portrait Frame
        Rectangle {
            width: 134
            height: 134
            radius: 10
            anchors.horizontalCenter: parent.horizontalCenter
            border.width: 2
            border.color: "#B3FFFFFF"
            gradient: Gradient {
                GradientStop { position: 0.0; color: "#D9FFFFFF" }
                GradientStop { position: 0.5; color: "#80C8EBFF" }
                GradientStop { position: 1.0; color: "#B36EAED8" }
            }

            Rectangle {
                anchors.fill: parent
                anchors.margins: 9
                radius: 5
                border.width: 1
                border.color: "#4B7CA4"
                gradient: Gradient {
                    GradientStop { position: 0.0; color: "#EEF8FF" }
                    GradientStop { position: 1.0; color: "#7CC0EC" }
                }

                // Stylized glass user silhouette
                Canvas {
                    anchors.fill: parent
                    onPaint: {
                        var ctx = getContext("2d");
                        ctx.clearRect(0, 0, width, height);
                        ctx.fillStyle = "#1E5E96";
                        ctx.beginPath();
                        ctx.arc(width / 2, height * 0.38, 19, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.beginPath();
                        ctx.arc(width / 2, height * 0.96, 36, Math.PI, 0);
                        ctx.fill();
                    }
                }
            }
        }

        // User name
        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            text: root.selectedUser || "User"
            color: "#FFFFFF"
            font.pixelSize: 22
            font.weight: Font.Normal
            font.family: "Segoe UI, Noto Sans, sans-serif"
            style: Text.Raised
            styleColor: "#80002244"
        }

        // Classic Password Box + Glowing Blue Submit Arrow
        Row {
            anchors.horizontalCenter: parent.horizontalCenter
            spacing: 6

            Rectangle {
                width: 228
                height: 30
                radius: 3
                color: "#FFFFFF"
                border.width: 1
                border.color: "#5282AC"

                TextInput {
                    id: passwordInput
                    anchors.fill: parent
                    anchors.leftMargin: 8
                    anchors.rightMargin: 8
                    verticalAlignment: TextInput.AlignVCenter
                    echoMode: TextInput.Password
                    color: "#111111"
                    font.pixelSize: 13
                    focus: true

                    Text {
                        anchors.fill: parent
                        verticalAlignment: Text.AlignVCenter
                        text: "Password"
                        color: "#7C8C9A"
                        font.pixelSize: 13
                        visible: passwordInput.text.length === 0
                    }

                    Keys.onReturnPressed: sddm.login(root.selectedUser, passwordInput.text, root.sessionIndex)
                }
            }

            // Iconic Windows 7 glossy cyan-blue login arrow button
            Rectangle {
                width: 30
                height: 30
                radius: 4
                border.width: 1
                border.color: "#225B8E"
                gradient: Gradient {
                    GradientStop { position: 0.0; color: loginBtnMouse.containsMouse ? "#9AE4FF" : "#6CCAF5" }
                    GradientStop { position: 0.5; color: loginBtnMouse.containsMouse ? "#38A8EA" : "#228AD4" }
                    GradientStop { position: 1.0; color: loginBtnMouse.containsMouse ? "#1D78C2" : "#115C9C" }
                }

                Text {
                    anchors.centerIn: parent
                    text: "→"
                    color: "#FFFFFF"
                    font.pixelSize: 16
                    font.bold: true
                }

                MouseArea {
                    id: loginBtnMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    cursorShape: Qt.PointingHandCursor
                    onClicked: sddm.login(root.selectedUser, passwordInput.text, root.sessionIndex)
                }
            }
        }

        Text {
            id: errorMsg
            anchors.horizontalCenter: parent.horizontalCenter
            text: ""
            color: "#FFE2DC"
            font.pixelSize: 12
            font.family: "Segoe UI, Noto Sans, sans-serif"
        }
    }

    // Bottom Center Authentic Windows 7 Aero Emblem
    Row {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 10

        Grid {
            columns: 2
            spacing: 2
            anchors.verticalCenter: parent.verticalCenter
            Rectangle { width: 10; height: 10; radius: 2; color: "#F14E23" }
            Rectangle { width: 10; height: 10; radius: 2; color: "#7FBA00" }
            Rectangle { width: 10; height: 10; radius: 2; color: "#00A4EF" }
            Rectangle { width: 10; height: 10; radius: 2; color: "#FFB900" }
        }

        Text {
            text: "Windows 7 Aero"
            color: "#F0F8FF"
            font.pixelSize: 22
            font.weight: Font.Light
            font.family: "Segoe UI, Noto Sans, sans-serif"
            style: Text.Raised
            styleColor: "#70002040"
        }
    }

    // Bottom-Right Iconic Crimson Shut Down + Restart Glass Controls
    Row {
        anchors.right: parent.right
        anchors.rightMargin: 28
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 26
        spacing: 8

        Rectangle {
            width: 82
            height: 28
            radius: 4
            border.width: 1
            border.color: "#80FFFFFF"
            color: rebootMouse.containsMouse ? "#55FFFFFF" : "#330B2E52"
            Text {
                anchors.centerIn: parent
                text: "Restart"
                color: "#FFFFFF"
                font.pixelSize: 12
            }
            MouseArea {
                id: rebootMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: sddm.reboot()
            }
        }

        Rectangle {
            width: 38
            height: 28
            radius: 4
            border.width: 1
            border.color: "#7A1610"
            gradient: Gradient {
                GradientStop { position: 0.0; color: powerMouse.containsMouse ? "#FF8474" : "#E86C5E" }
                GradientStop { position: 0.5; color: powerMouse.containsMouse ? "#E42616" : "#C8281C" }
                GradientStop { position: 1.0; color: "#8E120A" }
            }
            Text {
                anchors.centerIn: parent
                text: "⏻"
                color: "#FFFFFF"
                font.pixelSize: 14
            }
            MouseArea {
                id: powerMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: sddm.powerOff()
            }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            errorMsg.text = "The user name or password is incorrect.";
            passwordInput.text = "";
            passwordInput.forceActiveFocus();
        }
    }
}
`;
}

/** Standalone Installer Script (user or --system) */
function buildInstallScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_INSTALL=false
NO_APPLY=false

for arg in "$@"; do
  case "$arg" in
    --system) SYSTEM_INSTALL=true ;;
    --no-apply) NO_APPLY=true ;;
    *) ;;
  esac
done

echo "================================================================"
echo "  Windows 7 Aero — Complete KDE Plasma 6 Theme & Start Menu"
echo "================================================================"

if $SYSTEM_INSTALL; then
  if [ "\${EUID}" -ne 0 ]; then
    echo "Please run with sudo when using --system (e.g., sudo bash install-windows7-aero.sh --system)"
    exit 1
  fi
  DATA_DIR="/usr/share"
else
  DATA_DIR="\${HOME}/.local/share"
fi

echo "[1/7] Installing Windows 7 Aero glossy icon pack (${WIN7_ICON_THEME_NAME})..."
mkdir -p "\${DATA_DIR}/icons"
rm -rf "\${DATA_DIR}/icons/${WIN7_ICON_THEME_NAME}"
cp -a "\${SCRIPT_DIR}/icons/${WIN7_ICON_THEME_NAME}" "\${DATA_DIR}/icons/${WIN7_ICON_THEME_NAME}"
gtk-update-icon-cache -f -t "\${DATA_DIR}/icons/${WIN7_ICON_THEME_NAME}" 2>/dev/null || true

echo "[2/7] Installing Windows 7 Start Menu plasmoid (${PLASMOID_ID})..."
mkdir -p "\${DATA_DIR}/plasma/plasmoids"
rm -rf "\${DATA_DIR}/plasma/plasmoids/${PLASMOID_ID}"
cp -a "\${SCRIPT_DIR}/plasmoids/${PLASMOID_ID}" "\${DATA_DIR}/plasma/plasmoids/${PLASMOID_ID}"

echo "[3/7] Installing Aero Glass Aurorae window decoration..."
mkdir -p "\${DATA_DIR}/aurorae/themes"
rm -rf "\${DATA_DIR}/aurorae/themes/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/aurorae/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}"

echo "[4/7] Installing Aero Glass Plasma desktop theme & colors..."
mkdir -p "\${DATA_DIR}/plasma/desktoptheme" "\${DATA_DIR}/color-schemes"
rm -rf "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/color-schemes/${COLOR_SCHEME_NAME}.colors" "\${DATA_DIR}/color-schemes/${COLOR_SCHEME_NAME}.colors"

echo "[5/7] Installing Windows 7 Aero Kvantum widget style..."
if $SYSTEM_INSTALL; then
  KV_DIR="/usr/share/Kvantum"
else
  KV_DIR="\${HOME}/.config/Kvantum"
fi
mkdir -p "\${KV_DIR}"
rm -rf "\${KV_DIR}/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${KV_DIR}/${THEME_NAME}"

echo "[6/7] Installing Windows 7 Harmony wallpaper & Global Theme..."
mkdir -p "\${DATA_DIR}/wallpapers" "\${DATA_DIR}/plasma/look-and-feel"
rm -rf "\${DATA_DIR}/wallpapers/${WALLPAPER_ID}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}"
cp -a "\${SCRIPT_DIR}/wallpapers/${WALLPAPER_ID}" "\${DATA_DIR}/wallpapers/${WALLPAPER_ID}"
cp -a "\${SCRIPT_DIR}/look-and-feel/${THEME_ID}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}"

if $SYSTEM_INSTALL && [ -d "\${SCRIPT_DIR}/sddm/${THEME_NAME}" ]; then
  echo "[7/7] Installing Windows 7 Aero SDDM Logon Screen..."
  mkdir -p /usr/share/sddm/themes
  rm -rf "/usr/share/sddm/themes/${THEME_NAME}"
  cp -a "\${SCRIPT_DIR}/sddm/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"
  mkdir -p /etc/sddm.conf.d
  printf '[Theme]\\nCurrent=${THEME_NAME}\\n' > /etc/sddm.conf.d/windows7-aero.conf
else
  echo "[7/7] Skipping SDDM logon screen (run with 'sudo bash install-windows7-aero.sh --system' to also theme the login screen)."
fi

if ! $NO_APPLY && [ "\${EUID}" -ne 0 ]; then
  echo ""
  echo "Applying Windows 7 Aero Global Theme & Start Menu..."
  mkdir -p "\${HOME}/.config/Kvantum"
  printf '[General]\\ntheme=${THEME_NAME}\\n' > "\${HOME}/.config/Kvantum/kvantum.kvconfig"

  if command -v kwriteconfig6 >/dev/null 2>&1; then
    kwriteconfig6 --file kdeglobals --group Icons --key Theme "${WIN7_ICON_THEME_NAME}"
    kwriteconfig6 --file kdeglobals --group General --key ColorScheme "${COLOR_SCHEME_NAME}"
    if command -v kvantummanager >/dev/null 2>&1; then
      kwriteconfig6 --file kdeglobals --group KDE --key widgetStyle "kvantum"
    fi
    kwriteconfig6 --file kwinrc --group org.kde.kdecoration2 --key library "org.kde.kwin.aurorae"
    kwriteconfig6 --file kwinrc --group org.kde.kdecoration2 --key theme "__aurorae__svg__${THEME_NAME}"
    kwriteconfig6 --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnLeft "M"
    kwriteconfig6 --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnRight "IAX"
    kwriteconfig6 --file kwinrc --group Plugins --key blurEnabled true
    kwriteconfig6 --file ksplashrc --group KSplash --key Theme "${THEME_ID}"
  fi

  if command -v plasma-apply-lookandfeel >/dev/null 2>&1; then
    plasma-apply-lookandfeel --apply "${THEME_ID}" --resetLayout 2>/dev/null || \\
    plasma-apply-lookandfeel -a "${THEME_ID}" 2>/dev/null || true
  fi
  if command -v plasma-apply-colorscheme >/dev/null 2>&1; then
    plasma-apply-colorscheme "${COLOR_SCHEME_NAME}" 2>/dev/null || true
  fi
  if command -v plasma-apply-desktoptheme >/dev/null 2>&1; then
    plasma-apply-desktoptheme "${THEME_NAME}" 2>/dev/null || true
  fi

  rm -f "\${HOME}/.cache/icon-cache.kcache" "\${HOME}/.cache"/plasma_theme_*.kcache 2>/dev/null || true
  kbuildsycoca6 --noincremental 2>/dev/null || true
  qdbus6 org.kde.KWin /KWin reconfigure 2>/dev/null || true
fi

echo ""
echo "Done! Windows 7 Aero is installed."
echo "If the taskbar or Start Orb hasn't refreshed yet, log out and back in or run: plasmashell --replace &"
`;
}

function buildUninstallScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

echo "Removing Windows 7 Aero theme, Start Menu, and icon pack..."
for base in "\${HOME}/.local/share" "/usr/share"; do
  if [ -w "\${base}" ] || [ "\${EUID}" -eq 0 ]; then
    rm -rf "\${base}/icons/${WIN7_ICON_THEME_NAME}"
    rm -rf "\${base}/plasma/plasmoids/${PLASMOID_ID}"
    rm -rf "\${base}/aurorae/themes/${THEME_NAME}"
    rm -rf "\${base}/plasma/desktoptheme/${THEME_NAME}"
    rm -f  "\${base}/color-schemes/${COLOR_SCHEME_NAME}.colors"
    rm -rf "\${base}/wallpapers/${WALLPAPER_ID}"
    rm -rf "\${base}/plasma/look-and-feel/${THEME_ID}"
    rm -rf "\${base}/Kvantum/${THEME_NAME}"
  fi
done
rm -rf "\${HOME}/.config/Kvantum/${THEME_NAME}"
if [ "\${EUID}" -eq 0 ]; then
  rm -rf "/usr/share/sddm/themes/${THEME_NAME}"
  rm -f /etc/sddm.conf.d/windows7-aero.conf
fi
rm -f "\${HOME}/.cache/icon-cache.kcache" "\${HOME}/.cache"/plasma_theme_*.kcache 2>/dev/null || true
kbuildsycoca6 --noincremental 2>/dev/null || true
echo "Windows 7 Aero has been completely removed."
`;
}

export function generateWin7AeroTheme(rootDir: string) {
  const publicDir = path.join(rootDir, 'public');
  const previewDir = path.join(publicDir, 'windows7-aero-preview');
  ensureDir(publicDir);
  ensureDir(previewDir);

  // 1. Generate & pack standalone Windows 7 Aero icons first (also populates preview SVGs)
  generateAndPackWin7Icons(rootDir);

  // 2. Copy generated Aero wallpapers into preview folder
  const srcDesktopWp = path.join(rootDir, 'src', 'assets', 'images', 'win7_aero_wallpaper_1797606320962.jpg');
  const srcLogonWp = path.join(rootDir, 'src', 'assets', 'images', 'win7_aero_logon_1797606324040.jpg');
  if (!fs.existsSync(srcDesktopWp) || !fs.existsSync(srcLogonWp)) {
    throw new Error('Missing generated Windows 7 Aero wallpaper assets in src/assets/images/');
  }
  fs.copyFileSync(srcDesktopWp, path.join(previewDir, 'win7-wallpaper.jpg'));
  fs.copyFileSync(srcLogonWp, path.join(previewDir, 'win7-logon.jpg'));

  // 3. Stage full standalone theme bundle
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'win7-aero-theme-'));
  const bundleDir = path.join(tmpRoot, 'windows7-aero-theme');
  ensureDir(bundleDir);

  // 3a. Icon pack embedded inside full bundle
  writeWin7IconThemeToDir(path.join(bundleDir, 'icons', WIN7_ICON_THEME_NAME));

  // 3b. Color scheme
  writeText(path.join(bundleDir, 'color-schemes', `${COLOR_SCHEME_NAME}.colors`), buildWin7ColorScheme());

  // 3c. Aurorae Aero Glass window decoration
  const auroraeDir = path.join(bundleDir, 'aurorae', THEME_NAME);
  writeText(path.join(auroraeDir, 'decoration.svg'), buildAeroAuroraeDecorationSvg());
  writeText(path.join(auroraeDir, 'close.svg'), buildAeroCaptionButtonSvg('close'));
  writeText(path.join(auroraeDir, 'maximize.svg'), buildAeroCaptionButtonSvg('maximize'));
  writeText(path.join(auroraeDir, 'restore.svg'), buildAeroCaptionButtonSvg('restore'));
  writeText(path.join(auroraeDir, 'minimize.svg'), buildAeroCaptionButtonSvg('minimize'));
  writeText(
    path.join(auroraeDir, `${THEME_NAME}rc`),
    `[General]
TitleAlignment=Left
TitleVerticalAlignment=Center
TitleEdgeTop=6
TitleEdgeBottom=4
TitleEdgeLeft=8
TitleEdgeRight=8
TitleHeight=24
ButtonWidth=29
ButtonWidthClose=47
ButtonHeight=20
ButtonSpacing=0
ButtonMarginTop=0
ExplicitButtonSpacer=4
PaddingTop=0
PaddingBottom=0
PaddingLeft=0
PaddingRight=0

[Layout]
BorderLeft=8
BorderRight=8
BorderBottom=8
BorderTop=30
BorderLeftMaximized=0
BorderRightMaximized=0
BorderBottomMaximized=0
BorderTopMaximized=28
TitleEdgeTopMaximized=4
TitleEdgeBottomMaximized=3
TitleEdgeLeftMaximized=6
TitleEdgeRightMaximized=6
ButtonMarginTopMaximized=0
UseTitleShadow=true
ActiveTextColor=0,0,0
InactiveTextColor=64,74,88
ActiveTextShadowColor=255,255,255
InactiveTextShadowColor=255,255,255
ShadowOffsetX=0
ShadowOffsetY=1
`
  );
  writeText(
    path.join(auroraeDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Id: THEME_NAME,
          Name: 'Windows 7 Aero',
          Description: 'Authentic translucent Windows 7 Aero Glass window decoration with glowing crimson Close button',
          Version: '1.0',
          License: 'GPL-3.0-or-later',
          Authors: [{ Name: 'Goshawk Side Project' }],
        },
      },
      null,
      2
    )
  );
  writeText(
    path.join(auroraeDir, 'metadata.desktop'),
    `[Desktop Entry]
Name=Windows 7 Aero
Comment=Authentic translucent Windows 7 Aero Glass window decoration
X-KDE-PluginInfo-Author=Goshawk Side Project
X-KDE-PluginInfo-Name=${THEME_NAME}
X-KDE-PluginInfo-Version=1.0
X-KDE-PluginInfo-License=GPL
`
  );

  // 3d. Plasma Desktop Theme (Aero Glass Superbar, dialogs, task tiles)
  const dtDir = path.join(bundleDir, 'desktoptheme', THEME_NAME);
  writeText(
    path.join(dtDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Id: THEME_NAME,
          Name: 'Windows 7 Aero',
          Description: 'Authentic Windows 7 Aero Glass Superbar taskbar & translucent DWM frames',
          Version: '1.0',
          License: 'GPL-3.0-or-later',
          Authors: [{ Name: 'Goshawk Side Project' }],
        },
        'X-Plasma-API': '6.0',
      },
      null,
      2
    )
  );
  writeText(path.join(dtDir, 'colors'), buildPlasmaColors());
  writeText(
    path.join(dtDir, 'widgets', 'panel-background.svg'),
    buildAeroGlassPanelSvg({
      fill: '#1A446E',
      fillOpacity: 0.64,
      glossOpacity: 0.42,
      borderOuter: '#0A1E34',
      borderInner: '#EAF7FF',
      radius: 0,
      margin: 2,
      includeMask: true,
    })
  );
  writeText(
    path.join(dtDir, 'dialogs', 'background.svg'),
    buildAeroGlassPanelSvg({
      fill: '#183C62',
      fillOpacity: 0.78,
      glossOpacity: 0.34,
      borderOuter: '#0B1E34',
      borderInner: '#DDF2FF',
      radius: 6,
      margin: 8,
      includeMask: true,
    })
  );
  writeText(path.join(dtDir, 'widgets', 'tasks.svg'), buildWin7TasksSvg());
  writeText(
    path.join(dtDir, 'widgets', 'tooltip.svg'),
    buildAeroGlassPanelSvg({
      fill: '#1E466E',
      fillOpacity: 0.84,
      glossOpacity: 0.3,
      borderOuter: '#0E243C',
      borderInner: '#E4F4FF',
      radius: 4,
      margin: 6,
      includeMask: true,
    })
  );

  // 3e. Kvantum light Aero widget style
  const kvDir = path.join(bundleDir, 'Kvantum', THEME_NAME);
  writeText(path.join(kvDir, `${THEME_NAME}.kvconfig`), buildWin7KvantumConfig());
  writeText(path.join(kvDir, `${THEME_NAME}.svg`), buildWin7KvantumSvg());

  // 3f. Windows 7 Start Menu Plasmoid (org.goshawk.win7start)
  const plasmoidDir = path.join(bundleDir, 'plasmoids', PLASMOID_ID);
  writeText(
    path.join(plasmoidDir, 'metadata.json'),
    JSON.stringify(
      {
        KPackageStructure: 'Plasma/Applet',
        KPlugin: {
          Authors: [{ Name: 'Goshawk Side Project' }],
          Category: 'Application Launchers',
          Description: 'Authentic Windows 7 Aero Glass Start Orb and 2-Column Start Menu for KDE Plasma 6',
          Icon: 'windows7-start-orb',
          Id: PLASMOID_ID,
          License: 'GPL-3.0-or-later',
          Name: 'Windows 7 Start Menu',
          Version: '1.0.0',
        },
        'X-Plasma-API-Minimum-Version': '6.0',
      },
      null,
      2
    )
  );
  writeText(
    path.join(plasmoidDir, 'contents', 'config', 'main.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<kcfg xmlns="http://www.kde.org/standards/kcfg/1.0"
      xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
      xsi:schemaLocation="http://www.kde.org/standards/kcfg/1.0 http://www.kde.org/standards/kcfg/1.0/kcfg.xsd">
  <kcfgfile name=""/>
  <group name="General">
    <entry name="showUserAvatar" type="Bool">
      <default>true</default>
    </entry>
  </group>
</kcfg>
`
  );
  writeText(path.join(plasmoidDir, 'contents', 'ui', 'main.qml'), buildWin7StartMenuQml());
  writeText(path.join(plasmoidDir, 'contents', 'images', 'orb-idle.svg'), buildWin7StartOrbSvg('idle'));
  writeText(path.join(plasmoidDir, 'contents', 'images', 'orb-hover.svg'), buildWin7StartOrbSvg('hover'));
  writeText(path.join(plasmoidDir, 'contents', 'images', 'orb-pressed.svg'), buildWin7StartOrbSvg('pressed'));

  // 3g. Wallpaper package
  const wpDir = path.join(bundleDir, 'wallpapers', WALLPAPER_ID);
  ensureDir(path.join(wpDir, 'contents', 'images'));
  fs.copyFileSync(srcDesktopWp, path.join(wpDir, 'contents', 'images', '3840x2160.jpg'));
  writeText(
    path.join(wpDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Id: WALLPAPER_ID,
          Name: 'Windows 7 Aero Harmony',
          Authors: [{ Name: 'Goshawk Side Project' }],
          License: 'CC-BY-SA-4.0',
        },
      },
      null,
      2
    )
  );

  // 3h. Look-and-Feel Global Theme (org.goshawk.windows7)
  const lnfDir = path.join(bundleDir, 'look-and-feel', THEME_ID);
  writeText(
    path.join(lnfDir, 'metadata.json'),
    JSON.stringify(
      {
        KPackageStructure: 'Plasma/LookAndFeel',
        KPlugin: {
          Authors: [{ Name: 'Goshawk Side Project' }],
          Category: 'Global Themes (Plasma 6)',
          Description: 'Authentic Windows 7 Aero Glass Global Theme with 2-Column Start Menu, Superbar, glossy icons, and Starting Windows splash',
          Id: THEME_ID,
          License: 'GPL-3.0-or-later',
          Name: 'Windows 7 Aero',
          Version: '1.0.0',
        },
        'X-Plasma-API-Minimum-Version': '6.0',
      },
      null,
      2
    )
  );
  writeText(
    path.join(lnfDir, 'contents', 'defaults'),
    `[kdeglobals][KDE]
widgetStyle=kvantum

[kdeglobals][General]
ColorScheme=${COLOR_SCHEME_NAME}

[kdeglobals][Icons]
Theme=${WIN7_ICON_THEME_NAME}

[plasmarc][Theme]
name=${THEME_NAME}

[kwinrc][org.kde.kdecoration2]
library=org.kde.kwin.aurorae
theme=__aurorae__svg__${THEME_NAME}
ButtonsOnLeft=M
ButtonsOnRight=IAX

[ksplashrc][KSplash]
Theme=${THEME_ID}
Engine=KSplashQML

[Wallpaper]
defaultWallpaperTheme=${WALLPAPER_ID}
defaultFileSuffix=.jpg
defaultWidth=3840
defaultHeight=2160
`
  );
  writeText(path.join(lnfDir, 'contents', 'splash', 'Splash.qml'), buildWin7SplashQml());
  writeText(path.join(lnfDir, 'contents', 'layouts', 'org.kde.plasma.desktop-layout.js'), buildWin7DesktopLayoutJs());
  ensureDir(path.join(lnfDir, 'contents', 'previews'));
  fs.copyFileSync(srcDesktopWp, path.join(lnfDir, 'contents', 'previews', 'fullscreenpreview.jpg'));

  // 3i. SDDM Logon Theme
  const sddmDir = path.join(bundleDir, 'sddm', THEME_NAME);
  ensureDir(sddmDir);
  fs.copyFileSync(srcLogonWp, path.join(sddmDir, 'background.jpg'));
  writeText(
    path.join(sddmDir, 'metadata.desktop'),
    `[SddmGreeterTheme]
Name=Windows 7 Aero
Description=Authentic Windows 7 Aero Logon Screen for SDDM
Author=Goshawk Side Project
Version=1.0
Type=sddm-theme
MainScript=Main.qml
ConfigFile=theme.conf
Theme-Id=${THEME_NAME}
Theme-API=2.0
`
  );
  writeText(
    path.join(sddmDir, 'theme.conf'),
    `[General]
background=background.jpg
type=image
`
  );
  writeText(path.join(sddmDir, 'Main.qml'), buildWin7SddmMainQml());

  // 3j. Standalone Installer, Uninstaller & README
  writeText(path.join(bundleDir, 'install-windows7-aero.sh'), buildInstallScript(), 0o755);
  writeText(path.join(bundleDir, 'uninstall-windows7-aero.sh'), buildUninstallScript(), 0o755);
  writeText(
    path.join(bundleDir, 'README.txt'),
    `Windows 7 Aero — Complete KDE Plasma 6 Theme, Start Menu & Icon Pack
====================================================================

What's inside:
  - icons/Windows7-Aero          Glossy 3D Windows 7 Aero icon theme (apps, golden folders, drives, files, white tray icons)
  - plasmoids/org.goshawk.win7start   Authentic Windows 7 Glossy Start Orb + 2-column Aero Glass Start Menu
  - aurorae/Windows7-Aero        Translucent Aero Glass titlebars with connected _ [] and glowing crimson X buttons
  - desktoptheme/Windows7-Aero   Translucent Aero Glass Superbar panel & glass task tiles
  - Kvantum/Windows7-Aero        Windows 7 light Aero widget style with emerald progress bars
  - color-schemes/Windows7Aero.colors  Authentic Windows 7 light Aero palette
  - look-and-feel/org.goshawk.windows7 Full Global Theme + 40px bottom Superbar layout + Starting Windows splash
  - sddm/Windows7-Aero           Authentic Windows 7 Aero Logon Screen

Install (current user — no sudo needed):
  bash install-windows7-aero.sh

Install system-wide (also themes the SDDM login screen):
  sudo bash install-windows7-aero.sh --system

Uninstall cleanly:
  bash uninstall-windows7-aero.sh
`
  );

  // 4. Pack into public/windows7-aero-theme.tar.gz
  const outTar = path.join(publicDir, 'windows7-aero-theme.tar.gz');
  execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'windows7-aero-theme']);
  fs.rmSync(tmpRoot, { recursive: true, force: true });

  const stat = fs.statSync(outTar);
  console.log(`[win7-theme] Packed ${outTar} (${(stat.size / 1024).toFixed(1)} KB)`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  generateWin7AeroTheme(rootDir);
}
