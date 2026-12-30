import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { VANGUARD_ICON_THEME_NAME, generateAndPackVanguardIcons } from './generate-vanguard-icons.ts';
import { NATO_COUNTRIES, generateNatoWallpapers } from './generate-nato-wallpapers.ts';

const THEME_ID = 'org.goshawk.natovanguard';
const THEME_NAME = 'NatoVanguard';
const ICON_THEME_NAME = VANGUARD_ICON_THEME_NAME;

/** 1. NATO Vanguard Color Scheme (Woodland Olive Drab, Field Moss, Coyote Tan & Tactical Brass) */
function buildVanguardColors(): string {
  return `[ColorEffects:Disabled]
Color=36,45,31
ColorAmount=0.25
ColorEffect=0
ContrastAmount=0.55
ContrastEffect=1
IntensityAmount=0.1
IntensityEffect=2

[ColorEffects:Inactive]
ChangeSelectionColor=true
Color=31,39,27
ColorAmount=0.06
ColorEffect=2
ContrastAmount=0.14
ContrastEffect=2
Enable=false
IntensityAmount=0
IntensityEffect=0

[Colors:Button]
BackgroundAlternate=62,77,50
BackgroundNormal=52,67,44
DecorationFocus=164,184,118
DecorationHover=212,174,84
ForegroundActive=230,199,112
ForegroundInactive=169,179,150
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=239,234,214
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[Colors:Complementary]
BackgroundAlternate=45,58,39
BackgroundNormal=32,42,28
DecorationFocus=164,184,118
DecorationHover=212,174,84
ForegroundActive=230,199,112
ForegroundInactive=169,179,150
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=241,236,218
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[Colors:Header]
BackgroundAlternate=46,59,39
BackgroundNormal=46,59,39
DecorationFocus=142,163,105
DecorationHover=184,160,96
ForegroundActive=230,199,112
ForegroundInactive=169,179,150
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=239,234,214
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[Colors:Header][Inactive]
BackgroundAlternate=46,59,39
BackgroundNormal=46,59,39
DecorationFocus=122,138,94
DecorationHover=158,154,126
ForegroundActive=196,174,118
ForegroundInactive=138,148,122
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=176,184,160
ForegroundPositive=126,200,109
ForegroundVisited=172,158,116

[Colors:Selection]
BackgroundAlternate=94,77,45
BackgroundNormal=78,100,55
DecorationFocus=212,174,84
DecorationHover=230,199,112
ForegroundActive=252,248,232
ForegroundInactive=224,228,208
ForegroundLink=252,248,232
ForegroundNegative=255,170,162
ForegroundNeutral=252,232,168
ForegroundNormal=252,250,240
ForegroundPositive=186,242,172
ForegroundVisited=236,226,196

[Colors:Tooltip]
BackgroundAlternate=50,63,42
BackgroundNormal=40,51,34
DecorationFocus=164,184,118
DecorationHover=212,174,84
ForegroundActive=230,199,112
ForegroundInactive=174,184,156
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=244,239,222
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[Colors:View]
BackgroundAlternate=38,49,33
BackgroundNormal=32,42,28
DecorationFocus=142,163,105
DecorationHover=184,160,96
ForegroundActive=230,199,112
ForegroundInactive=164,174,146
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=239,234,214
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[Colors:Window]
BackgroundAlternate=41,53,35
BackgroundNormal=46,59,39
DecorationFocus=142,163,105
DecorationHover=184,160,96
ForegroundActive=230,199,112
ForegroundInactive=169,179,150
ForegroundLink=168,201,119
ForegroundNegative=217,89,76
ForegroundNeutral=212,174,84
ForegroundNormal=239,234,214
ForegroundPositive=126,200,109
ForegroundVisited=196,174,118

[General]
ColorScheme=${THEME_NAME}
Name=NATO Vanguard
shadeSortColumn=true

[KDE]
contrast=5

[WM]
activeBackground=46,59,39
activeBlend=46,59,39
activeForeground=239,234,214
frame=79,97,67
inactiveBackground=46,59,39
inactiveBlend=46,59,39
inactiveForeground=162,172,146
inactiveFrame=62,76,53
`;
}

/** Plasma Desktop Theme colors — warm desert khaki & tactical brass panel text */
function buildPlasmaColors(): string {
  return buildVanguardColors()
    .replace(/\[Colors:Window\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Window]$1ForegroundNormal=242,237,218')
    .replace(/\[Colors:Complementary\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Complementary]$1ForegroundNormal=242,237,218')
    .replace(/\[Colors:Header\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Header]$1ForegroundNormal=248,244,228')
    .replace(/\[Colors:Button\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Button]$1ForegroundNormal=239,234,214')
    .replace(/\[Colors:Tooltip\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Tooltip]$1ForegroundNormal=246,242,226');
}

/**
 * Strokeless filled 9-slice chamfered tactical armor plate for KDE Plasma 6 & Kvantum.
 * Zero `stroke=` on corner elements => zero QtSvg bounding-box seam artifacts!
 */
function buildChamfer9SliceSvg(opts: {
  prefix?: string;
  fill: string;
  fillOpacity: number;
  borderColor: string;
  borderOpacity: number;
  accentColor: string;
  chamfer: number;
  margin: number;
  includeMask?: boolean;
}): string {
  const p = opts.prefix ? `${opts.prefix}-` : '';
  const f = 14;
  const c = Math.max(2, Math.min(opts.chamfer, f - 2));
  const bw = 1.4;
  const cx = 20;
  const cy = 20;
  const cw = 48;
  const ch = 48;

  const tlFill = `M ${cx - f + c} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + c} Z`;
  const trFill = `M ${cx + cw} ${cy - f} L ${cx + cw + f - c} ${cy - f} L ${cx + cw + f} ${cy - f + c} L ${cx + cw + f} ${cy} L ${cx + cw} ${cy} Z`;
  const blFill = `M ${cx - f} ${cy + ch} L ${cx} ${cy + ch} L ${cx} ${cy + ch + f} L ${cx - f + c} ${cy + ch + f} L ${cx - f} ${cy + ch + f - c} Z`;
  const brFill = `M ${cx + cw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - c} L ${cx + cw + f - c} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} Z`;

  const tlRim = `M ${cx - f + c} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy - f + bw} L ${cx - f + c + 0.6} ${cy - f + bw} L ${cx - f + bw} ${cy - f + c + 0.6} L ${cx - f + bw} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + c} Z`;
  const trRim = `M ${cx + cw} ${cy - f} L ${cx + cw + f - c} ${cy - f} L ${cx + cw + f} ${cy - f + c} L ${cx + cw + f} ${cy} L ${cx + cw + f - bw} ${cy} L ${cx + cw + f - bw} ${cy - f + c + 0.6} L ${cx + cw + f - c - 0.6} ${cy - f + bw} L ${cx + cw} ${cy - f + bw} Z`;
  const blRim = `M ${cx - f} ${cy + ch} L ${cx - f + bw} ${cy + ch} L ${cx - f + bw} ${cy + ch + f - c - 0.6} L ${cx - f + c + 0.6} ${cy + ch + f - bw} L ${cx} ${cy + ch + f - bw} L ${cx} ${cy + ch + f} L ${cx - f + c} ${cy + ch + f} L ${cx - f} ${cy + ch + f - c} Z`;
  const brRim = `M ${cx + cw + f - bw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - c} L ${cx + cw + f - c} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} L ${cx + cw} ${cy + ch + f - bw} L ${cx + cw + f - c - 0.6} ${cy + ch + f - bw} L ${cx + cw + f - bw} ${cy + ch + f - c - 0.6} Z`;

  const maskGroup = opts.includeMask
    ? `
  <rect id="mask-center" x="${cx + 96}" y="${cy}" width="${cw}" height="${ch}" fill="#000000"/>
  <rect id="mask-top" x="${cx + 96}" y="${cy - f}" width="${cw}" height="${f}" fill="#000000"/>
  <rect id="mask-bottom" x="${cx + 96}" y="${cy + ch}" width="${cw}" height="${f}" fill="#000000"/>
  <rect id="mask-left" x="${cx + 96 - f}" y="${cy}" width="${f}" height="${ch}" fill="#000000"/>
  <rect id="mask-right" x="${cx + 96 + cw}" y="${cy}" width="${f}" height="${ch}" fill="#000000"/>
  <g id="mask-topleft" transform="translate(96,0)"><path d="${tlFill}" fill="#000000"/></g>
  <g id="mask-topright" transform="translate(96,0)"><path d="${trFill}" fill="#000000"/></g>
  <g id="mask-bottomleft" transform="translate(96,0)"><path d="${blFill}" fill="#000000"/></g>
  <g id="mask-bottomright" transform="translate(96,0)"><path d="${brFill}" fill="#000000"/></g>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" width="200" height="100">
  <rect id="${p}center" x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
  <g id="${p}top">
    <rect x="${cx}" y="${cy - f}" width="${cw}" height="${f}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <rect x="${cx}" y="${cy - f}" width="${cw}" height="${bw}" fill="${opts.borderColor}" fill-opacity="${opts.borderOpacity}"/>
  </g>
  <g id="${p}bottom">
    <rect x="${cx}" y="${cy + ch}" width="${cw}" height="${f}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <rect x="${cx}" y="${cy + ch + f - bw}" width="${cw}" height="${bw}" fill="${opts.borderColor}" fill-opacity="${(opts.borderOpacity * 0.72).toFixed(2)}"/>
  </g>
  <g id="${p}left">
    <rect x="${cx - f}" y="${cy}" width="${f}" height="${ch}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <rect x="${cx - f}" y="${cy}" width="${bw}" height="${ch}" fill="${opts.borderColor}" fill-opacity="${(opts.borderOpacity * 0.85).toFixed(2)}"/>
  </g>
  <g id="${p}right">
    <rect x="${cx + cw}" y="${cy}" width="${f}" height="${ch}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <rect x="${cx + cw + f - bw}" y="${cy}" width="${bw}" height="${ch}" fill="${opts.borderColor}" fill-opacity="${(opts.borderOpacity * 0.85).toFixed(2)}"/>
  </g>
  <g id="${p}topleft">
    <path d="${tlFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${tlRim}" fill="${opts.accentColor}" fill-opacity="0.92"/>
  </g>
  <g id="${p}topright">
    <path d="${trFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${trRim}" fill="${opts.accentColor}" fill-opacity="0.92"/>
  </g>
  <g id="${p}bottomleft">
    <path d="${blFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${blRim}" fill="${opts.accentColor}" fill-opacity="0.72"/>
  </g>
  <g id="${p}bottomright">
    <path d="${brFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${brRim}" fill="${opts.accentColor}" fill-opacity="0.72"/>
  </g>
  ${maskGroup}
  <rect id="${p}hint-top-margin" x="40" y="90" width="4" height="${opts.margin}" fill="#ff00ff"/>
  <rect id="${p}hint-bottom-margin" x="48" y="90" width="4" height="${opts.margin}" fill="#ff00ff"/>
  <rect id="${p}hint-left-margin" x="56" y="90" width="${opts.margin}" height="4" fill="#ff00ff"/>
  <rect id="${p}hint-right-margin" x="72" y="90" width="${opts.margin}" height="4" fill="#ff00ff"/>
  <rect id="hint-stretch-borders" x="88" y="90" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

function buildPlasmaWidgetMultiSvg(
  states: Array<{
    prefix: string;
    fill: string;
    fillOpacity: number;
    borderColor: string;
    borderOpacity: number;
    accentColor: string;
    chamfer: number;
    margin: number;
  }>
): string {
  const f = 8;
  const bw = 1.25;
  const cw = 32;
  const ch = 22;
  const stride = 64;
  const totalW = Math.max(120, states.length * stride + 20);

  const chunks = states.map((s, idx) => {
    const ox = 14 + idx * stride;
    const oy = 14;
    const c = Math.max(2, Math.min(s.chamfer, f - 2));
    const tlF = `M ${ox + c} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + f} L ${ox} ${oy + f} L ${ox} ${oy + c} Z`;
    const trF = `M ${ox + f + cw} ${oy} L ${ox + f + cw + f - c} ${oy} L ${ox + f + cw + f} ${oy + c} L ${ox + f + cw + f} ${oy + f} L ${ox + f + cw} ${oy + f} Z`;
    const blF = `M ${ox} ${oy + f + ch} L ${ox + f} ${oy + f + ch} L ${ox + f} ${oy + f + ch + f} L ${ox + c} ${oy + f + ch + f} L ${ox} ${oy + f + ch + f - c} Z`;
    const brF = `M ${ox + f + cw} ${oy + f + ch} L ${ox + f + cw + f} ${oy + f + ch} L ${ox + f + cw + f} ${oy + f + ch + f - c} L ${ox + f + cw + f - c} ${oy + f + ch + f} L ${ox + f + cw} ${oy + f + ch + f} Z`;

    const tlR = `M ${ox + c} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + bw} L ${ox + c + 0.5} ${oy + bw} L ${ox + bw} ${oy + c + 0.5} L ${ox + bw} ${oy + f} L ${ox} ${oy + f} L ${ox} ${oy + c} Z`;
    const trR = `M ${ox + f + cw} ${oy} L ${ox + f + cw + f - c} ${oy} L ${ox + f + cw + f} ${oy + c} L ${ox + f + cw + f} ${oy + f} L ${ox + f + cw + f - bw} ${oy + f} L ${ox + f + cw + f - bw} ${oy + c + 0.5} L ${ox + f + cw + f - c - 0.5} ${oy + bw} L ${ox + f + cw} ${oy + bw} Z`;
    const blR = `M ${ox} ${oy + f + ch} L ${ox + bw} ${oy + f + ch} L ${ox + bw} ${oy + f + ch + f - c - 0.5} L ${ox + c + 0.5} ${oy + f + ch + f - bw} L ${ox + f} ${oy + f + ch + f - bw} L ${ox + f} ${oy + f + ch + f} L ${ox + c} ${oy + f + ch + f} L ${ox} ${oy + f + ch + f - c} Z`;
    const brR = `M ${ox + f + cw + f - bw} ${oy + f + ch} L ${ox + f + cw + f} ${oy + f + ch} L ${ox + f + cw + f} ${oy + f + ch + f - c} L ${ox + f + cw + f - c} ${oy + f + ch + f} L ${ox + f + cw} ${oy + f + ch + f} L ${ox + f + cw} ${oy + f + ch + f - bw} L ${ox + f + cw + f - c - 0.5} ${oy + f + ch + f - bw} L ${ox + f + cw + f - bw} ${oy + f + ch + f - c - 0.5} Z`;

    return `
  <rect id="${s.prefix}-center" x="${ox + f}" y="${oy + f}" width="${cw}" height="${ch}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/>
  <g id="${s.prefix}-top">
    <rect x="${ox + f}" y="${oy}" width="${cw}" height="${f}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/>
    <rect x="${ox + f}" y="${oy}" width="${cw}" height="${bw}" fill="${s.borderColor}" fill-opacity="${s.borderOpacity}"/>
  </g>
  <g id="${s.prefix}-bottom">
    <rect x="${ox + f}" y="${oy + f + ch}" width="${cw}" height="${f}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/>
    <rect x="${ox + f}" y="${oy + f + ch + f - bw}" width="${cw}" height="${bw}" fill="${s.borderColor}" fill-opacity="${s.borderOpacity}"/>
  </g>
  <g id="${s.prefix}-left">
    <rect x="${ox}" y="${oy + f}" width="${f}" height="${ch}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/>
    <rect x="${ox}" y="${oy + f}" width="${bw}" height="${ch}" fill="${s.borderColor}" fill-opacity="${s.borderOpacity}"/>
  </g>
  <g id="${s.prefix}-right">
    <rect x="${ox + f + cw}" y="${oy + f}" width="${f}" height="${ch}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/>
    <rect x="${ox + f + cw + f - bw}" y="${oy + f}" width="${bw}" height="${ch}" fill="${s.borderColor}" fill-opacity="${s.borderOpacity}"/>
  </g>
  <g id="${s.prefix}-topleft"><path d="${tlF}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/><path d="${tlR}" fill="${s.accentColor}" fill-opacity="${s.borderOpacity}"/></g>
  <g id="${s.prefix}-topright"><path d="${trF}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/><path d="${trR}" fill="${s.accentColor}" fill-opacity="${s.borderOpacity}"/></g>
  <g id="${s.prefix}-bottomleft"><path d="${blF}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/><path d="${blR}" fill="${s.accentColor}" fill-opacity="${s.borderOpacity}"/></g>
  <g id="${s.prefix}-bottomright"><path d="${brF}" fill="${s.fill}" fill-opacity="${s.fillOpacity}"/><path d="${brR}" fill="${s.accentColor}" fill-opacity="${s.borderOpacity}"/></g>
  <rect id="${s.prefix}-hint-top-margin" x="${ox + 8}" y="60" width="4" height="${s.margin}" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-bottom-margin" x="${ox + 14}" y="60" width="4" height="${s.margin}" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-left-margin" x="${ox + 20}" y="60" width="${s.margin}" height="4" fill="#ff00ff"/>
  <rect id="${s.prefix}-hint-right-margin" x="${ox + 30}" y="60" width="${s.margin}" height="4" fill="#ff00ff"/>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} 76" width="${totalW}" height="76">
${chunks.join('\n')}
  <rect id="hint-stretch-borders" x="8" y="68" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

function buildPlasmaTasksSvg(): string {
  return buildPlasmaWidgetMultiSvg([
    { prefix: 'normal', fill: '#263221', fillOpacity: 0.56, borderColor: '#546646', borderOpacity: 0.54, accentColor: '#6B5836', chamfer: 3, margin: 4 },
    { prefix: 'hover', fill: '#35452D', fillOpacity: 0.8, borderColor: '#A4B876', borderOpacity: 0.8, accentColor: '#D4AE54', chamfer: 3, margin: 4 },
    { prefix: 'focus', fill: '#4A5E37', fillOpacity: 0.9, borderColor: '#D4AE54', borderOpacity: 0.96, accentColor: '#E6C770', chamfer: 3, margin: 4 },
    { prefix: 'attention', fill: '#572822', fillOpacity: 0.9, borderColor: '#D9594C', borderOpacity: 0.96, accentColor: '#E87366', chamfer: 3, margin: 4 },
    { prefix: 'minimized', fill: '#1E271A', fillOpacity: 0.42, borderColor: '#435138', borderOpacity: 0.4, accentColor: '#435138', chamfer: 3, margin: 4 },
  ]);
}

/** NATO Vanguard Tactical Field Chronometer Analog Clock SVG (Olive Drab & Brass) */
function buildVanguardClockSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 140" width="260" height="140">
  <defs>
    <radialGradient id="nato-dial" cx="45%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#313F29"/>
      <stop offset="70%" stop-color="#222C1D"/>
      <stop offset="100%" stop-color="#182014"/>
    </radialGradient>
    <linearGradient id="nato-brass" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F6E098"/>
      <stop offset="50%" stop-color="#D4AE54"/>
      <stop offset="100%" stop-color="#87661D"/>
    </linearGradient>
  </defs>
  <g id="ClockFace">
    <circle cx="70" cy="70" r="60" fill="url(#nato-dial)"/>
    <circle cx="70" cy="70" r="58.5" fill="none" stroke="url(#nato-brass)" stroke-width="3"/>
    <circle cx="70" cy="70" r="52" fill="none" stroke="#9BB072" stroke-opacity="0.45" stroke-width="1"/>
    <!-- Cardinal luminous pips -->
    <polygon points="70,15 74,23 66,23" fill="#EFEAD6"/>
    <rect x="68.5" y="114" width="3" height="8" fill="#D4AE54"/>
    <rect x="18" y="68.5" width="8" height="3" fill="#D4AE54"/>
    <rect x="114" y="68.5" width="8" height="3" fill="#D4AE54"/>
    <!-- NATO 4-point compass star at 12 o'clock -->
    <circle cx="70" cy="37" r="5.5" fill="none" stroke="#B6C68C" stroke-width="1.1"/>
    <polygon points="70,28 72.2,34.8 79,37 72.2,39.2 70,46 67.8,39.2 61,37 67.8,34.8" fill="#EFEAD6"/>
  </g>
  <g id="HourHand">
    <path d="M 148 36 L 152 30 L 156 36 L 155 70 L 149 70 Z" fill="#EFEAD6" stroke="#182014" stroke-width="0.8"/>
  </g>
  <g id="MinuteHand">
    <path d="M 171 22 L 174 16 L 177 22 L 176 70 L 172 70 Z" fill="#E6C770" stroke="#182014" stroke-width="0.8"/>
  </g>
  <g id="SecondHand">
    <rect x="193" y="16" width="1.8" height="56" fill="#A8C977"/>
  </g>
  <g id="HandCenterScrew">
    <circle cx="218" cy="70" r="4.5" fill="#D4AE54" stroke="#182014" stroke-width="1.4"/>
  </g>
  <g id="Glass">
    <path d="M 24 46 C 38 18 102 18 116 46 C 88 36 52 38 24 50 Z" fill="#EFEAD6" fill-opacity="0.09"/>
  </g>
</svg>
`;
}

function buildPlasmaTrayIconSvg(items: Array<{ id: string; content: string }>): string {
  const width = items.length * 24;
  const groups = items
    .map(
      (it, i) => `  <g id="${it.id}" transform="translate(${i * 24},0)">
    <rect x="0" y="0" width="22" height="22" fill="none"/>
    ${it.content}
  </g>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 22" width="${width}" height="22">
${groups}
</svg>
`;
}

/** 3. Kvantum Woodland Camo Olive Drab, Coyote Tan & Brass Style */
function buildKvantumConfig(): string {
  return `[%General]
author=NATO Vanguard Theme
comment=NATO Vanguard woodland olive drab, field moss, coyote tan & tactical brass Qt6/KDE widget style
x11drag=menubar_and_primary_toolbar
alt_mnemonic=true
left_tabs=false
attach_active_tab=true
mirror_doc_tabs=true
group_toolbar_buttons=false
toolbar_item_spacing=3
toolbar_interior_spacing=2
spread_progressbar=true
composite=true
menu_shadow_depth=0
menu_blur_radius=8
spread_menuitems=true
tooltip_shadow_depth=0
tooltip_blur_radius=8
splitter_width=1
scroll_width=10
scroll_arrows=false
scroll_min_extent=36
slider_width=5
slider_handle_width=16
slider_handle_length=16
tickless_slider_handle_size=16
progressbar_thickness=12
menubar_mouse_tracking=true
toolbutton_style=0
double_click=false
translucent_windows=false
blurring=true
popup_blurring=true
reduce_window_opacity=0
reduce_menu_opacity=0
vertical_spin_indicators=false
spin_button_width=18
fill_rubberband=false
merge_menubar_with_toolbar=true
small_icon_size=16
large_icon_size=32
button_icon_size=16
toolbar_icon_size=18
combo_as_lineedit=true
animate_states=true
button_contents_shift=false
combo_menu=true
hide_combo_checkboxes=true
combo_focus_rect=false
groupbox_top_label=true
inline_spin_indicators=true
joined_inactive_tabs=false
layout_spacing=4
layout_margin=2
scrollbar_in_view=true
transient_scrollbar=true
transient_groove=false
treelike_header=true
no_window_pattern=true
respect_DE=true
opaque=kscreenlocker,vlc,aegis,chromium,brave,steam,obs

[GeneralColors]
window.color=#2e3b27
base.color=#202a1c
alt.base.color=#263121
button.color=#38472f
light.color=#5d6e4b
mid.light.color=#47573a
dark.color=#182014
mid.color=#34432c
highlight.color=#4e6437
inactive.highlight.color=#3c4b30
text.color=#efead6
window.text.color=#efead6
button.text.color=#efead6
disabled.text.color=#8c967a
tooltip.text.color=#f4efde
highlight.text.color=#fcfaf0
link.color=#a8c977
link.visited.color=#d4ae54
progress.indicator.text.color=#182014

[Hacks]
transparent_dolphin_view=false
transparent_pcmanfm_sidepane=true
transparent_pcmanfm_view=false
blur_translucent=true
transparent_ktitle_label=true
transparent_menutitle=true
kcapacitybar_as_progressbar=false
respect_darkness=true
force_size_grip=false
tint_on_mouseover=0
no_selection_tint=true
transparent_arrow_button=true
opaque_colors=false
normal_default_pushbutton=true
single_top_toolbar=true
blur_only_active_window=false
centered_forms=false
kinetic_scrolling=true

[Focus]
frame=false
interior=false

[PanelButtonCommand]
inherits=PanelButtonTool
frame=true
frame.element=button
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=button
text.normal.color=#e8e3d2
text.focus.color=#f6e098
text.press.color=#ffffff
text.toggle.color=#e6c365

[PanelButtonTool]
frame=true
frame.element=tbutton
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=true
interior.element=tbutton
text.normal.color=#efead6
text.focus.color=#f5f0de
text.press.color=#fcfaf0
text.toggle.color=#f5f0de

[ToolbarButton]
inherits=PanelButtonTool

[DropDownButton]
inherits=PanelButtonCommand

[Toolbar]
frame=false
interior=true
interior.element=toolbar
text.normal.color=#efead6

[MenuBar]
inherits=Toolbar

[MenuBarItem]
inherits=MenuItem

[LineEdit]
frame=true
frame.element=lineedit
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=lineedit
text.margin.top=3
text.margin.bottom=3
text.margin.left=6
text.margin.right=6
text.normal.color=#e8e3d2
text.focus.color=#fcf8e8

[ToolbarLineEdit]
inherits=LineEdit

[ComboBox]
inherits=LineEdit

[ToolbarComboBox]
inherits=LineEdit

[SpinBox]
inherits=LineEdit

[Menu]
frame=true
frame.element=menu
frame.top=6
frame.bottom=6
frame.left=6
frame.right=6
frame.expansion=0
interior=true
interior.element=menu
text.margin.top=4
text.margin.bottom=4
text.margin.left=4
text.margin.right=4
text.normal.color=#e8e3d2

[MenuTitle]
frame=false
interior=true
interior.element=toolbar
text.normal.color=#d4a843

[MenuItem]
frame=true
frame.element=menuitem
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=true
interior.element=menuitem
text.margin.top=3
text.margin.bottom=3
text.margin.left=8
text.margin.right=8
text.normal.color=#e8e3d2
text.focus.color=#fcf8e8
text.press.color=#ffffff

[ItemView]
frame=true
frame.element=itemview
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=true
interior.element=itemview
text.margin.top=2
text.margin.bottom=2
text.margin.left=5
text.margin.right=5
text.normal.color=#e8e3d2
text.focus.color=#fcf8e8
text.press.color=#ffffff
text.toggle.color=#ffffff

[GenericFrame]
frame=true
frame.element=frame
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=false

[GroupBox]
inherits=GenericFrame

[TabFrame]
inherits=GenericFrame

[TabBarFrame]
frame=false
interior=false

[Dock]
frame=false
interior=true
interior.element=window

[DockTitle]
frame=false
interior=true
interior.element=toolbar
text.normal.color=#cfc092
text.focus.color=#e6c365

[ToolTip]
frame=true
frame.element=tooltip
frame.top=6
frame.bottom=6
frame.left=6
frame.right=6
frame.expansion=0
interior=true
interior.element=tooltip
text.normal.color=#f0ead6

[Window]
frame=false
interior=true
interior.element=window

[Dialog]
frame=false
interior=true
interior.element=window

[ScrollbarSlider]
frame=true
frame.element=slider
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=true
interior.element=slider

[Slider]
frame=true
frame.element=groove
frame.top=2
frame.bottom=2
frame.left=2
frame.right=2
frame.expansion=0
interior=true
interior.element=groove

[SliderCursor]
frame=false
interior=true
interior.element=knob

[Progressbar]
frame=true
frame.element=pgroove
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
frame.expansion=0
interior=true
interior.element=pgroove

[ProgressbarContents]
frame=true
frame.element=pfill
frame.top=3
frame.bottom=3
frame.left=3
frame.right=3
frame.expansion=0
interior=true
interior.element=pfill

[CheckBox]
frame=false
interior=true
interior.element=checkbox
indicator.size=16

[RadioButton]
frame=false
interior=true
interior.element=radio
indicator.size=16

[Tab]
frame=true
frame.element=tab
frame.top=4
frame.bottom=4
frame.left=4
frame.right=4
frame.expansion=0
interior=true
interior.element=tab
text.normal.color=#b6b39d
text.focus.color=#e8e3d2
text.toggle.color=#e6c365

[HeaderSection]
frame=true
frame.element=header
frame.top=2
frame.bottom=2
frame.left=2
frame.right=2
frame.expansion=0
interior=true
interior.element=header
text.normal.color=#cfc092
text.focus.color=#e6c365
`;
}

function buildKvantumSvg(): string {
  const kv9 = (
    name: string,
    state: string,
    ox: number,
    oy: number,
    f: number,
    fill: string,
    fillOp: number,
    stroke: string,
    strokeOp: number,
    sw = 1.2,
    iw = 20,
    ih = 20
  ): string => {
    const id = `${name}-${state}`;
    return `
  <g id="${id}-topleft">
    <rect x="${ox}" y="${oy}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox}" y="${oy}" width="${f}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/><rect x="${ox}" y="${oy}" width="${sw}" height="${f}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-top">
    <rect x="${ox + f}" y="${oy}" width="${iw}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox + f}" y="${oy}" width="${iw}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-topright">
    <rect x="${ox + f + iw}" y="${oy}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox + f + iw}" y="${oy}" width="${f}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/><rect x="${ox + f + iw + f - sw}" y="${oy}" width="${sw}" height="${f}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-left">
    <rect x="${ox}" y="${oy + f}" width="${f}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox}" y="${oy + f}" width="${sw}" height="${ih}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <rect id="${id}" x="${ox + f}" y="${oy + f}" width="${iw}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
  <g id="${id}-right">
    <rect x="${ox + f + iw}" y="${oy + f}" width="${f}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox + f + iw + f - sw}" y="${oy + f}" width="${sw}" height="${ih}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottomleft">
    <rect x="${ox}" y="${oy + f + ih}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox}" y="${oy + f + ih + f - sw}" width="${f}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/><rect x="${ox}" y="${oy + f + ih}" width="${sw}" height="${f}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottom">
    <rect x="${ox + f}" y="${oy + f + ih}" width="${iw}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox + f}" y="${oy + f + ih + f - sw}" width="${iw}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottomright">
    <rect x="${ox + f + iw}" y="${oy + f + ih}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${strokeOp > 0 ? `<rect x="${ox + f + iw}" y="${oy + f + ih + f - sw}" width="${f}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/><rect x="${ox + f + iw + f - sw}" y="${oy + f + ih}" width="${sw}" height="${f}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>`;
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 720" width="640" height="720">
  <rect id="window-normal" x="10" y="10" width="40" height="40" fill="#2E3B27" fill-opacity="1.0"/>
  <rect id="toolbar-normal" x="70" y="10" width="40" height="40" fill="#2E3B27" fill-opacity="1.0"/>
  ${kv9('header', 'normal', 130, 10, 2, '#2B3725', 1.0, '#4A5B3E', 0.85, 1)}
  ${kv9('header', 'focused', 190, 10, 2, '#36462D', 1.0, '#6F8259', 0.9, 1)}

  ${kv9('button', 'normal', 10, 70, 5, '#38472F', 1.0, '#5A6D4A', 0.85, 1)}
  ${kv9('button', 'focused', 70, 70, 5, '#425437', 1.0, '#8EA369', 0.9, 1.1)}
  ${kv9('button', 'pressed', 130, 70, 5, '#554726', 1.0, '#B59449', 0.95, 1.1)}
  ${kv9('button', 'toggled', 190, 70, 5, '#465B35', 1.0, '#7D8E5D', 0.9, 1.1)}
  ${kv9('button', 'disabled', 250, 70, 5, '#263021', 0.78, '#46543B', 0.48, 1.0)}

  ${kv9('tbutton', 'normal', 10, 130, 4, '#2E3B27', 0.0, '#5D6E4B', 0.0, 1)}
  ${kv9('tbutton', 'focused', 70, 130, 4, '#3B4B32', 0.95, '#6B7D56', 0.85, 1)}
  ${kv9('tbutton', 'pressed', 130, 130, 4, '#475A3A', 1.0, '#8A9E6B', 0.92, 1)}
  ${kv9('tbutton', 'toggled', 190, 130, 4, '#3F5034', 0.98, '#7A8C5F', 0.9, 1)}

  ${kv9('lineedit', 'normal', 10, 190, 5, '#202A1C', 1.0, '#4B5C3F', 0.9, 1)}
  ${kv9('lineedit', 'focused', 70, 190, 5, '#232E1E', 1.0, '#8A9E6B', 0.95, 1.2)}
  ${kv9('lineedit', 'disabled', 130, 190, 5, '#242E20', 0.75, '#435139', 0.5, 1.0)}

  ${kv9('menu', 'normal', 10, 250, 6, '#283422', 0.98, '#586A48', 0.9, 1.1)}
  ${kv9('tooltip', 'normal', 80, 250, 6, '#2A3624', 0.98, '#667853', 0.9, 1.1)}
  ${kv9('frame', 'normal', 150, 250, 4, '#2E3B27', 0.0, '#47573C', 0.72, 1.0)}

  ${kv9('menuitem', 'normal', 10, 320, 4, '#242F1F', 0.0, '#242F1F', 0.0, 1)}
  ${kv9('menuitem', 'focused', 70, 320, 4, '#465B35', 0.92, '#7D8E5D', 0.88, 1.1)}
  ${kv9('menuitem', 'pressed', 130, 320, 4, '#554726', 0.96, '#B59449', 0.92, 1.1)}

  ${kv9('itemview', 'normal', 10, 380, 4, '#1C2418', 0.0, '#1C2418', 0.0, 1)}
  ${kv9('itemview', 'focused', 70, 380, 4, '#36462D', 0.78, '#9FB27D', 0.7, 1.1)}
  ${kv9('itemview', 'pressed', 130, 380, 4, '#6B5836', 0.9, '#D4AE54', 0.95, 1.2)}
  ${kv9('itemview', 'toggled', 190, 380, 4, '#4E6437', 0.86, '#D4AE54', 0.92, 1.2)}

  ${kv9('tab', 'normal', 10, 440, 4, '#263121', 0.88, '#556646', 0.68, 1.1)}
  ${kv9('tab', 'focused', 70, 440, 4, '#34432B', 0.95, '#CFC092', 0.82, 1.2)}
  ${kv9('tab', 'toggled', 130, 440, 4, '#3E5032', 0.98, '#D4AE54', 0.95, 1.3)}

  ${kv9('slider', 'normal', 10, 500, 4, '#5E704D', 0.82, '#829468', 0.7, 1)}
  ${kv9('slider', 'focused', 70, 500, 4, '#D4AE54', 0.94, '#F0D584', 0.96, 1)}
  ${kv9('groove', 'normal', 130, 500, 2, '#2D3A26', 0.94, '#586B49', 0.74, 1)}
  ${kv9('pgroove', 'normal', 190, 500, 3, '#253020', 0.95, '#586B49', 0.82, 1)}
  ${kv9('pfill', 'normal', 250, 500, 3, '#6F884B', 0.96, '#D4AE54', 0.92, 1)}

  <g id="knob-normal"><rect x="10" y="560" width="16" height="16" rx="2" fill="#3B4C31" stroke="#D4AE54" stroke-width="1.6"/></g>
  <g id="knob-focused"><rect x="34" y="560" width="16" height="16" rx="2" fill="#D4AE54" stroke="#F6E098" stroke-width="1.6"/></g>

  <g id="checkbox-normal"><rect x="10" y="590" width="16" height="16" rx="2" fill="#1E271A" stroke="#72855C" stroke-width="1.5"/></g>
  <g id="checkbox-focused"><rect x="34" y="590" width="16" height="16" rx="2" fill="#2A3623" stroke="#D4AE54" stroke-width="1.6"/></g>
  <g id="checkbox-toggled"><rect x="58" y="590" width="16" height="16" rx="2" fill="#4E6437" stroke="#E6C770" stroke-width="1.6"/><path d="M 61.5 598 L 65 601.5 L 70.5 594.5" fill="none" stroke="#FCF8E8" stroke-width="2"/></g>

  <g id="radio-normal"><circle cx="18" cy="626" r="7" fill="#1E271A" stroke="#72855C" stroke-width="1.5"/></g>
  <g id="radio-focused"><circle cx="42" cy="626" r="7" fill="#2A3623" stroke="#D4AE54" stroke-width="1.6"/></g>
  <g id="radio-toggled"><circle cx="66" cy="626" r="7" fill="#4E6437" stroke="#E6C770" stroke-width="1.6"/><circle cx="66" cy="626" r="3" fill="#FCF8E8"/></g>
</svg>
`;
}

/** 4. Aurorae Woodland Camo Olive, Coyote Tan & Brass Window Decoration */
function buildAuroraeMetadata(): string {
  return JSON.stringify(
    {
      KPlugin: {
        Authors: [{ Email: 'hello@goshawk-os.com', Name: 'NATO Vanguard' }],
        Description: 'NATO Vanguard — Woodland olive drab, coyote tan & tactical brass chamfered camo window borders for KDE Plasma 6',
        Id: THEME_NAME,
        License: 'GPL-3.0-or-later',
        Name: 'NATO Vanguard',
        Version: '2.0',
      },
      'X-Plasma-API': '5.0',
    },
    null,
    2
  );
}

function buildAuroraeMetadataDesktop(): string {
  return `[Desktop Entry]
Name=NATO Vanguard
Comment=NATO Vanguard woodland olive drab, coyote tan & tactical brass camo window borders
X-KDE-PluginInfo-Author=NATO Vanguard
X-KDE-PluginInfo-Email=hello@goshawk-os.com
X-KDE-PluginInfo-Name=${THEME_NAME}
X-KDE-PluginInfo-Version=2.0
X-KDE-PluginInfo-License=GPL-3.0-or-later
`;
}

function buildAuroraeRc(): string {
  return `[General]
TitleAlignment=Left
TitleVerticalAlignment=Center
Animation=120
ActiveTextColor=239,234,214
InactiveTextColor=162,172,146
UseTextShadow=false
ActiveTextShadowColor=10,14,9
InactiveTextShadowColor=10,14,9
TextShadowOffsetX=0
TextShadowOffsetY=0
HaloActive=false
HaloInactive=false

[Layout]
BorderLeft=2
BorderRight=2
BorderBottom=2
BorderTop=0
TitleEdgeTop=5
TitleEdgeBottom=4
TitleEdgeLeft=10
TitleEdgeRight=10
TitleEdgeTopMaximized=4
TitleEdgeBottomMaximized=3
TitleEdgeLeftMaximized=8
TitleEdgeRightMaximized=8
TitleBorderLeft=6
TitleBorderRight=6
TitleHeight=24
ButtonWidth=24
ButtonWidthMinimize=24
ButtonWidthMaximizeRestore=24
ButtonWidthClose=24
ButtonHeight=22
ButtonSpacing=6
ButtonMarginTop=6
ExplicitButtonSpacer=8
PaddingTop=0
PaddingBottom=0
PaddingLeft=0
PaddingRight=0
`;
}

function buildAuroraeDecorationSvg(): string {
  // Smooth 6px rounded corners on all four corners with exact #2E3B27 fill everywhere
  // so titlebar, toolbar, and side borders fuse into one seamless piece with a subtle 1.2px olive hairline.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 120" width="260" height="120">
  <!-- Active Matte Woodland Camo Olive Window Frame (6px rounded corners) -->
  <rect id="decoration-center" x="20" y="40" width="60" height="44" fill="#2E3B27"/>
  <g id="decoration-top">
    <rect x="20" y="6" width="60" height="34" fill="#2E3B27"/>
    <rect x="20" y="6" width="60" height="1.2" fill="#4F6143"/>
  </g>
  <g id="decoration-topleft">
    <path d="M 12 6 L 20 6 L 20 40 L 6 40 L 6 12 A 6 6 0 0 1 12 6 Z" fill="#2E3B27"/>
    <path d="M 12 6 L 20 6 L 20 7.2 L 12 7.2 A 4.8 4.8 0 0 0 7.2 12 L 7.2 40 L 6 40 L 6 12 A 6 6 0 0 1 12 6 Z" fill="#4F6143"/>
  </g>
  <g id="decoration-topright">
    <path d="M 80 6 L 88 6 A 6 6 0 0 1 94 12 L 94 40 L 80 40 Z" fill="#2E3B27"/>
    <path d="M 80 6 L 88 6 A 6 6 0 0 1 94 12 L 94 40 L 92.8 40 L 92.8 12 A 4.8 4.8 0 0 0 88 7.2 L 80 7.2 Z" fill="#4F6143"/>
  </g>
  <g id="decoration-left">
    <rect x="6" y="40" width="14" height="44" fill="#2E3B27"/>
    <rect x="6" y="40" width="1.2" height="44" fill="#4F6143"/>
  </g>
  <g id="decoration-right">
    <rect x="80" y="40" width="14" height="44" fill="#2E3B27"/>
    <rect x="92.8" y="40" width="1.2" height="44" fill="#4F6143"/>
  </g>
  <g id="decoration-bottom">
    <rect x="20" y="84" width="60" height="14" fill="#2E3B27"/>
    <rect x="20" y="96.8" width="60" height="1.2" fill="#4F6143"/>
  </g>
  <g id="decoration-bottomleft">
    <path d="M 6 84 L 20 84 L 20 98 L 12 98 A 6 6 0 0 1 6 92 Z" fill="#2E3B27"/>
    <path d="M 6 84 L 7.2 84 L 7.2 92 A 4.8 4.8 0 0 0 12 96.8 L 20 96.8 L 20 98 L 12 98 A 6 6 0 0 1 6 92 Z" fill="#4F6143"/>
  </g>
  <g id="decoration-bottomright">
    <path d="M 80 84 L 94 84 L 94 92 A 6 6 0 0 1 88 98 L 80 98 Z" fill="#2E3B27"/>
    <path d="M 92.8 84 L 94 84 L 94 92 A 6 6 0 0 1 88 98 L 80 98 L 80 96.8 L 88 96.8 A 4.8 4.8 0 0 0 92.8 92 Z" fill="#4F6143"/>
  </g>

  <!-- Inactive Subdued Field Olive Frame (exact same #2E3B27 fill + 6px rounded corners) -->
  <rect id="decoration-inactive-center" x="140" y="40" width="60" height="44" fill="#2E3B27"/>
  <g id="decoration-inactive-top">
    <rect x="140" y="6" width="60" height="34" fill="#2E3B27"/>
    <rect x="140" y="6" width="60" height="1.2" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-topleft">
    <path d="M 132 6 L 140 6 L 140 40 L 126 40 L 126 12 A 6 6 0 0 1 132 6 Z" fill="#2E3B27"/>
    <path d="M 132 6 L 140 6 L 140 7.2 L 132 7.2 A 4.8 4.8 0 0 0 127.2 12 L 127.2 40 L 126 40 L 126 12 A 6 6 0 0 1 132 6 Z" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-topright">
    <path d="M 200 6 L 208 6 A 6 6 0 0 1 214 12 L 214 40 L 200 40 Z" fill="#2E3B27"/>
    <path d="M 200 6 L 208 6 A 6 6 0 0 1 214 12 L 214 40 L 212.8 40 L 212.8 12 A 4.8 4.8 0 0 0 208 7.2 L 200 7.2 Z" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-left">
    <rect x="126" y="40" width="14" height="44" fill="#2E3B27"/>
    <rect x="126" y="40" width="1.2" height="44" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-right">
    <rect x="200" y="40" width="14" height="44" fill="#2E3B27"/>
    <rect x="212.8" y="40" width="1.2" height="44" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-bottom">
    <rect x="140" y="84" width="60" height="14" fill="#2E3B27"/>
    <rect x="140" y="96.8" width="60" height="1.2" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-bottomleft">
    <path d="M 126 84 L 140 84 L 140 98 L 132 98 A 6 6 0 0 1 126 92 Z" fill="#2E3B27"/>
    <path d="M 126 84 L 127.2 84 L 127.2 92 A 4.8 4.8 0 0 0 132 96.8 L 140 96.8 L 140 98 L 132 98 A 6 6 0 0 1 126 92 Z" fill="#3C4A33"/>
  </g>
  <g id="decoration-inactive-bottomright">
    <path d="M 200 84 L 214 84 L 214 92 A 6 6 0 0 1 208 98 L 200 98 Z" fill="#2E3B27"/>
    <path d="M 212.8 84 L 214 84 L 214 92 A 6 6 0 0 1 208 98 L 200 98 L 200 96.8 L 208 96.8 A 4.8 4.8 0 0 0 212.8 92 Z" fill="#3C4A33"/>
  </g>
</svg>
`;
}

function buildAuroraeButtonSvg(
  glyphFn: (ox: number, stroke: string) => string,
  hoverFill: string,
  hoverBorder: string,
  activeOpts?: { bg: string; border: string; glyph: string }
): string {
  const act = activeOpts ?? { bg: '#34432C', border: '#6F805A', glyph: '#EFEAD6' };
  const states: Array<{ id: string; ox: number; bg: string; bgOp: number; border: string; glyph: string }> = [
    { id: 'active-center', ox: 0, bg: act.bg, bgOp: 0.96, border: act.border, glyph: act.glyph },
    { id: 'hover-center', ox: 32, bg: hoverFill, bgOp: 1.0, border: hoverBorder, glyph: '#FCF8E8' },
    { id: 'pressed-center', ox: 64, bg: hoverBorder, bgOp: 1.0, border: '#EFEAD6', glyph: '#182014' },
    { id: 'inactive-center', ox: 96, bg: '#2C3825', bgOp: 0.72, border: '#4C5B40', glyph: '#9CA68A' },
    { id: 'hover-inactive-center', ox: 128, bg: hoverFill, bgOp: 0.85, border: hoverBorder, glyph: '#FCF8E8' },
    { id: 'pressed-inactive-center', ox: 160, bg: hoverBorder, bgOp: 0.95, border: '#EFEAD6', glyph: '#182014' },
    { id: 'deactivated-center', ox: 192, bg: '#253020', bgOp: 0.45, border: '#3E4B35', glyph: '#6A745D' },
  ];

  const groups = states
    .map(
      (st) => `  <g id="${st.id}">
    <rect x="${st.ox}" y="0" width="28" height="28" fill="none"/>
    <rect x="${st.ox + 4}" y="4" width="20" height="20" rx="2.5" fill="${st.bg}" fill-opacity="${st.bgOp}" stroke="${st.border}" stroke-width="1.15"/>
    ${glyphFn(st.ox, st.glyph)}
  </g>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 224 28" width="224" height="28">
${groups}
</svg>
`;
}

/** 5. Look-and-Feel Defaults, Layout & Animated Tactical Radar Splash */
function buildLookAndFeelDefaults(): string {
  return `[kdeglobals][KDE]
widgetStyle=kvantum

[kdeglobals][General]
ColorScheme=${THEME_NAME}

[kdeglobals][Icons]
Theme=${ICON_THEME_NAME}

[plasmarc][Theme]
name=${THEME_NAME}

[kwinrc][org.kde.kdecoration2]
library=org.kde.kwin.aurorae
theme=__aurorae__svg__${THEME_NAME}
NoPlugin=false
BorderSize=Normal
BorderSizeAuto=false

[KSplash]
Theme=${THEME_ID}
Engine=KSplashQML

[Wallpaper]
defaultWallpaperTheme=${THEME_NAME}
defaultFileSuffix=.jpg
defaultWidth=3840
defaultHeight=2160
`;
}

function buildLookAndFeelLayoutJs(): string {
  return `var plasma = getApiVersion(1);
var allDesktops = desktops();
for (var i = 0; i < allDesktops.length; i++) {
  var d = allDesktops[i];
  d.wallpaperPlugin = "org.kde.image";
  d.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
  d.writeConfig("Image", "file:///usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg");
}
`;
}

function buildSplashQml(): string {
  return `import QtQuick 2.15
import QtQuick.Layouts 1.15

Rectangle {
    id: root
    color: "#1B2317"
    property int stage

    Image {
        anchors.fill: parent
        source: "images/background.jpg"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.82
    }

    Rectangle {
        anchors.fill: parent
        color: "#192116"
        opacity: 0.42
    }

    Item {
        anchors.centerIn: parent
        width: 240
        height: 240

        Rectangle {
            anchors.centerIn: parent
            width: 196
            height: 196
            radius: 98
            color: "transparent"
            border.color: "#8EA369"
            border.width: 2
            opacity: 0.78

            RotationAnimation on rotation {
                from: 0; to: 360; duration: 6000; loops: Animation.Infinite
            }

            Rectangle {
                width: 10; height: 10; radius: 5
                color: "#D4AE54"
                anchors.horizontalCenter: parent.horizontalCenter
                anchors.top: parent.top
                anchors.topMargin: -5
            }
        }

        Image {
            anchors.centerIn: parent
            width: 112
            height: 112
            source: "images/nato-vanguard-logo.svg"
            fillMode: Image.PreserveAspectFit
        }

        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            anchors.top: parent.bottom
            anchors.topMargin: 18
            text: "NATO VANGUARD"
            color: "#EFEAD6"
            font.pixelSize: 16
            font.bold: true
            font.letterSpacing: 5
        }
    }
}
`;
}

/** 6. Native Qt6 SDDM Theme */
function buildSddmMainQml(): string {
  return `import QtQuick 2.15
import QtQuick.Controls 2.15
import QtQuick.Layouts 1.15

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "#1B2317"

    Image {
        anchors.fill: parent
        source: "background.jpg"
        fillMode: Image.PreserveAspectCrop
    }

    Rectangle {
        anchors.fill: parent
        color: "#171F14"
        opacity: 0.34
    }

    ColumnLayout {
        anchors.top: parent.top
        anchors.topMargin: 56
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 6

        Text {
            id: clockText
            Layout.alignment: Qt.AlignHCenter
            text: Qt.formatTime(new Date(), "HH:mm")
            color: "#F2EBD5"
            font.pixelSize: 64
            font.bold: true
            font.letterSpacing: 4
        }
        Text {
            id: dateText
            Layout.alignment: Qt.AlignHCenter
            text: Qt.formatDate(new Date(), "dddd, dd MMMM yyyy").toUpperCase()
            color: "#D4AE54"
            font.pixelSize: 13
            font.letterSpacing: 3
        }
    }

    Timer {
        interval: 1000
        running: true
        repeat: true
        onTriggered: {
            var now = new Date()
            clockText.text = Qt.formatTime(now, "HH:mm")
            dateText.text = Qt.formatDate(now, "dddd, dd MMMM yyyy").toUpperCase()
        }
    }

    Rectangle {
        anchors.centerIn: parent
        width: 390
        height: 310
        color: "#EB232D1F"
        border.color: "#8EA369"
        border.width: 2

        ColumnLayout {
            anchors.fill: parent
            anchors.margins: 28
            spacing: 14

            Image {
                Layout.alignment: Qt.AlignHCenter
                Layout.preferredWidth: 68
                Layout.preferredHeight: 68
                source: "logo.svg"
                fillMode: Image.PreserveAspectFit
            }

            Text {
                Layout.alignment: Qt.AlignHCenter
                text: "NATO VANGUARD COMMAND"
                color: "#E6C365"
                font.pixelSize: 12
                font.bold: true
                font.letterSpacing: 3
            }

            ComboBox {
                id: userSelect
                Layout.fillWidth: true
                model: userModel
                textRole: "name"
                currentIndex: userModel.lastIndex >= 0 ? userModel.lastIndex : 0
            }

            TextField {
                id: passwordField
                Layout.fillWidth: true
                placeholderText: "Enter Passphrase"
                echoMode: TextInput.Password
                color: "#F2EBD5"
                focus: true
                background: Rectangle {
                    color: "#0E140D"
                    border.color: passwordField.activeFocus ? "#D4A843" : "#4E5E44"
                    border.width: 1.5
                }
                Keys.onReturnPressed: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
                Keys.onEnterPressed: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
            }

            Button {
                Layout.fillWidth: true
                text: "SIGN IN"
                onClicked: sddm.login(userSelect.currentText, passwordField.text, sessionSelect.currentIndex)
                contentItem: Text {
                    text: parent.text
                    color: "#121710"
                    font.bold: true
                    font.letterSpacing: 2
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                }
                background: Rectangle {
                    color: parent.down ? "#E6C365" : "#D4A843"
                }
            }

            Text {
                id: errorLabel
                Layout.alignment: Qt.AlignHCenter
                color: "#E34B5E"
                font.pixelSize: 12
                text: ""
            }
        }
    }

    RowLayout {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 14

        ComboBox {
            id: sessionSelect
            model: sessionModel
            textRole: "name"
            currentIndex: sessionModel.lastIndex >= 0 ? sessionModel.lastIndex : 0
        }
        Button {
            text: "REBOOT"
            onClicked: sddm.reboot()
            contentItem: Text { text: parent.text; color: "#E6C365"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "#151D13"; border.color: "#526148"; border.width: 1 }
        }
        Button {
            text: "POWER OFF"
            onClicked: sddm.powerOff()
            contentItem: Text { text: parent.text; color: "#E34B5E"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "#151D13"; border.color: "#526148"; border.width: 1 }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            errorLabel.text = "Authentication failed — check passphrase"
            passwordField.text = ""
            passwordField.forceActiveFocus()
        }
    }
}
`;
}

/** 7. Konsole Color Scheme + Profile (Woodland Camo Olive & Khaki) */
function buildKonsoleColorScheme(): string {
  return `[Background]
Color=28,36,24

[BackgroundFaint]
Color=21,28,18

[BackgroundIntense]
Color=42,54,36

[Color0]
Color=34,44,29
[Color0Intense]
Color=96,112,80
[Color1]
Color=210,84,74
[Color1Intense]
Color=238,118,108
[Color2]
Color=122,178,94
[Color2Intense]
Color=166,214,126
[Color3]
Color=212,174,84
[Color3Intense]
Color=240,213,132
[Color4]
Color=136,156,112
[Color4Intense]
Color=172,196,138
[Color5]
Color=166,136,104
[Color5Intense]
Color=208,178,142
[Color6]
Color=116,168,142
[Color6Intense]
Color=154,206,180
[Color7]
Color=224,220,200
[Color7Intense]
Color=248,244,228

[Foreground]
Color=239,234,214

[ForegroundFaint]
Color=169,179,150

[ForegroundIntense]
Color=240,213,132

[General]
Blur=true
ColorRandomization=false
Description=NATO Vanguard
Opacity=0.92
Wallpaper=
`;
}

function buildKonsoleProfile(): string {
  return `[Appearance]
ColorScheme=${THEME_NAME}
Font=JetBrains Mono,10,-1,5,400,0,0,0,0,0,0,0,0,0,0,1

[General]
Name=NATO Vanguard
Parent=FALLBACK/
`;
}

/** 8. GTK 3 & GTK 4 matching CSS (Woodland Camo Olive, Coyote Tan & Brass) */
function buildGtkVanguardCss(): string {
  return `/* NATO Vanguard — Woodland Olive Drab, Coyote Tan & Tactical Brass CSS for GTK 3 & GTK 4 */
@define-color theme_bg_color #2E3B27;
@define-color theme_fg_color #EFEAD6;
@define-color theme_base_color #202A1C;
@define-color theme_text_color #EFEAD6;
@define-color theme_selected_bg_color #4E6437;
@define-color theme_selected_fg_color #FCFAF0;
@define-color borders #4B5C3F;

window, dialog, popover, menu, headerbar, toolbar {
  background-color: #2E3B27;
  color: #EFEAD6;
  box-shadow: none;
  border: none;
}
.view, treeview, textview, textview text {
  background-color: #202A1C;
  color: #EFEAD6;
}
entry, spinbutton, combobox button {
  background-color: #202A1C;
  color: #EFEAD6;
  border: 1px solid #4B5C3F;
  border-radius: 2px;
}
entry:focus, spinbutton:focus {
  border-color: #8A9E6B;
  box-shadow: none;
}
button {
  background-color: #34432C;
  color: #EFEAD6;
  border: 1px solid #5D6E4B;
  border-radius: 2px;
}
button:hover {
  border-color: #D4AE54;
  background-color: #425437;
}
button.suggested-action, selection {
  background-color: #4E6437;
  color: #FCFAF0;
}
`;
}

/** 9. KDE Plasma 6 Global Theme Installer Script (zero-sudo user mode or --system) */
function buildThemeInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# NATO Vanguard v2.0 — Allied Forces Military Global Theme Installer for KDE Plasma 6
# Includes Flagship 4K Alliance Wallpaper + All 32 NATO Member Country Wallpapers + Recognizable Icons + NATO App Launcher Logo
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
RESET_LAYOUT=0
SYSTEM_MODE=0
SKIP_SCAN=0

for arg in "\$@"; do
  case "\${arg}" in
    --system) SYSTEM_MODE=1 ;;
    --reset-layout) RESET_LAYOUT=1 ;;
    --no-scan) SKIP_SCAN=1 ;;
  esac
done

echo "==> NATO Vanguard Global Theme Installer v2.0 (32 NATO Country Wallpapers + Recognizable Icons)"
KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"

detect_aurorae_lib() {
  for candidate in \
    /usr/lib/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.v2.so \
    /usr/lib64/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.v2.so \
    /usr/lib/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.so \
    /usr/lib64/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.so \
    /usr/lib/qt6/plugins/org.kde.kdecoration2/org.kde.kwin.aurorae.so \
    /usr/lib64/qt6/plugins/org.kde.kdecoration2/org.kde.kwin.aurorae.so; do
    if [[ -f "\${candidate}" ]]; then
      basename "\${candidate}" .so
      return 0
    fi
  done
  local found_so
  found_so="$(ls /usr/lib*/qt6/plugins/org.kde.kdecoration*/*aurorae*.so /usr/lib/x86_64-linux-gnu/qt6/plugins/org.kde.kdecoration*/*aurorae*.so 2>/dev/null | head -n1 || true)"
  if [[ -n "\${found_so}" ]]; then
    basename "\${found_so}" .so
    return 0
  fi
  echo "org.kde.kwin.aurorae"
}

AURORAE_LIB="$(detect_aurorae_lib)"
echo "    Detected KWin Aurorae plugin: \${AURORAE_LIB}"

apply_nato_launcher_icon() {
  local target_home="\${1:-\$HOME}"
  local nato_icon_path="\${2:-/usr/share/icons/Goshawk/start-button-nato.svg}"
  local appletsrc="\${target_home}/.config/plasma-org.kde.plasma.desktop-appletsrc"
  if [[ -f "\${appletsrc}" && -f "\${nato_icon_path}" ]] && command -v python3 >/dev/null 2>&1; then
    python3 - "\${appletsrc}" "\${nato_icon_path}" <<'PYEOF' || true
import re, sys
from pathlib import Path

cfg_path = Path(sys.argv[1])
icon_path = sys.argv[2]
text = cfg_path.read_text(encoding="utf-8", errors="ignore")
# Find all [Containments][C][Applets][A] headers with plugin=org.apexos.startmenu
sections = re.split(r'(?m)^(?=\[)', text)
startmenu_prefixes = []
for sec in sections:
    m = re.match(r'^(\[Containments\]\[\d+\]\[Applets\]\[\d+\])\s*$', sec.splitlines()[0] if sec.splitlines() else '')
    if m and re.search(r'(?m)^plugin=org\.apexos\.startmenu\s*$', sec):
        startmenu_prefixes.append(m.group(1))

if not startmenu_prefixes:
    sys.exit(0)

out = []
updated = set()
for sec in sections:
    first = sec.splitlines()[0] if sec.splitlines() else ''
    matched = None
    for pref in startmenu_prefixes:
        if first == f"{pref}[Configuration][General]":
            matched = pref
            break
    if matched:
        updated.add(matched)
        if re.search(r'(?m)^icon=', sec):
            sec = re.sub(r'(?m)^icon=.*$', f'icon={icon_path}', sec)
        else:
            sec = sec.rstrip('\n') + f'\nicon={icon_path}\n\n'
    out.append(sec)

for pref in startmenu_prefixes:
    if pref not in updated:
        out.append(f"\n{pref}[Configuration][General]\nicon={icon_path}\n")

cfg_path.write_text("".join(out), encoding="utf-8")
PYEOF
  fi
}

apply_user_settings() {
  local target_user="\${1:-}"
  local target_home="\${2:-}"
  local user_uid="\${3:-}"
  local wp_path="\${4:-}"
  local nato_icon_path="\${5:-/usr/share/icons/Goshawk/start-button-nato.svg}"
  local run_as=()
  if [[ -n "\${target_user}" ]]; then
    run_as=(sudo -u "\${target_user}" env HOME="\${target_home}" XDG_RUNTIME_DIR="/run/user/\${user_uid}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${user_uid}/bus")
  fi

  if command -v plasma-apply-lookandfeel >/dev/null 2>&1 || command -v lookandfeeltool >/dev/null 2>&1; then
    local laf_cmd="plasma-apply-lookandfeel"
    command -v plasma-apply-lookandfeel >/dev/null 2>&1 || laf_cmd="lookandfeeltool"
    if [[ "\${RESET_LAYOUT}" -eq 1 ]]; then
      "\${run_as[@]}" "\${laf_cmd}" -a "${THEME_ID}" --resetLayout >/dev/null 2>&1 || "\${run_as[@]}" "\${laf_cmd}" -a "${THEME_ID}" >/dev/null 2>&1 || true
    else
      "\${run_as[@]}" "\${laf_cmd}" -a "${THEME_ID}" >/dev/null 2>&1 || true
    fi
  fi

  command -v plasma-apply-colorscheme >/dev/null 2>&1 && "\${run_as[@]}" plasma-apply-colorscheme "${THEME_NAME}" >/dev/null 2>&1 || true
  command -v plasma-apply-desktoptheme >/dev/null 2>&1 && "\${run_as[@]}" plasma-apply-desktoptheme "${THEME_NAME}" >/dev/null 2>&1 || true
  for pci in /usr/lib/plasma-changeicons /usr/lib64/libexec/plasma-changeicons /usr/libexec/plasma-changeicons; do
    if [[ -x "\${pci}" ]]; then
      "\${run_as[@]}" "\${pci}" "${ICON_THEME_NAME}" >/dev/null 2>&1 && break || true
    fi
  done
  [[ -n "\${KWRITE}" ]] && "\${run_as[@]}" "\${KWRITE}" --file kdeglobals --group Icons --key Theme "${ICON_THEME_NAME}" || true
  if [[ -n "\${wp_path}" ]] && command -v plasma-apply-wallpaperimage >/dev/null 2>&1; then
    "\${run_as[@]}" plasma-apply-wallpaperimage "\${wp_path}" >/dev/null 2>&1 || true
  fi

  if command -v kvantummanager >/dev/null 2>&1 || [[ -f /usr/lib/qt6/plugins/styles/libkvantum.so ]]; then
    local kv_cfg_dir="\${target_home:-\$HOME}/.config/Kvantum"
    mkdir -p "\${kv_cfg_dir}"
    rm -rf "\${kv_cfg_dir}/${THEME_NAME}"
    cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${kv_cfg_dir}/${THEME_NAME}"
    printf '[General]\ntheme=${THEME_NAME}\n' > "\${kv_cfg_dir}/kvantum.kvconfig"
    [[ -n "\${target_user}" ]] && chown -R "\${target_user}:\${target_user}" "\${kv_cfg_dir}" 2>/dev/null || true
    command -v kvantummanager >/dev/null 2>&1 && "\${run_as[@]}" kvantummanager --set "${THEME_NAME}" >/dev/null 2>&1 || true
    [[ -n "\${KWRITE}" ]] && "\${run_as[@]}" "\${KWRITE}" --file kdeglobals --group KDE --key widgetStyle kvantum || true
  fi

  for gtkv in gtk-3.0 gtk-4.0; do
    local gdir="\${target_home:-\$HOME}/.config/\${gtkv}"
    mkdir -p "\${gdir}"
    cp -f "\${SCRIPT_DIR}/gtk/nato-vanguard.css" "\${gdir}/nato-vanguard.css"
    if [[ ! -f "\${gdir}/gtk.css" ]] || ! grep -q "nato-vanguard.css" "\${gdir}/gtk.css"; then
      printf '@import url("nato-vanguard.css");\n' > "\${gdir}/gtk.css"
    fi
    [[ -n "\${target_user}" ]] && chown -R "\${target_user}:\${target_user}" "\${gdir}" 2>/dev/null || true
  done

  apply_nato_launcher_icon "\${target_home:-\$HOME}" "\${nato_icon_path}"
  [[ -n "\${target_user}" ]] && chown "\${target_user}:\${target_user}" "\${target_home}/.config/plasma-org.kde.plasma.desktop-appletsrc" 2>/dev/null || true

  if [[ -n "\${KWRITE}" ]]; then
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key NoPlugin false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key library org.kde.breeze || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key theme Breeze || true
    if command -v qdbus6 >/dev/null 2>&1; then
      "\${run_as[@]}" qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
      sleep 0.25
    fi
  fi

  rm -rf "\${target_home:-\$HOME}/.cache"/kwin* "\${target_home:-\$HOME}/.cache"/aurorae* \
    "\${target_home:-\$HOME}/.cache/icon-cache.kcache" \
    "\${target_home:-\$HOME}/.cache"/plasma_theme_*.kcache \
    "\${target_home:-\$HOME}/.cache"/plasma-svgelements-* 2>/dev/null || true

  if [[ -n "\${KWRITE}" ]]; then
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key NoPlugin false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key library "\${AURORAE_LIB}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key theme "__aurorae__svg__${THEME_NAME}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnLeft "M" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnRight "IAX" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSize Normal || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSizeAuto false || true
    "\${run_as[@]}" "\${KWRITE}" --file ksplashrc --group KSplash --key Theme "${THEME_ID}" || true
    "\${run_as[@]}" "\${KWRITE}" --file ksplashrc --group KSplash --key Engine "KSplashQML" || true
    if [[ -n "\${wp_path}" ]]; then
      "\${run_as[@]}" "\${KWRITE}" --file kscreenlockerrc --group Greeter --group Wallpaper --group org.kde.image --group General --key Image "file://\${wp_path}" || true
    fi
  fi

  command -v kbuildsycoca6 >/dev/null 2>&1 && "\${run_as[@]}" kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  command -v qdbus6 >/dev/null 2>&1 && "\${run_as[@]}" qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
}

if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  echo "==> Installing NATO Vanguard Global Theme, Recognizable Icons, 32 NATO Country Wallpapers, NATO Launcher Logo & SDDM system-wide..."
  \${SUDO} mkdir -p /usr/local/bin /usr/share/icons/Goshawk /usr/share/color-schemes /usr/share/Kvantum /usr/share/aurorae/themes \
    /usr/share/plasma/desktoptheme /usr/share/plasma/look-and-feel /usr/share/wallpapers /usr/share/sddm/themes /usr/share/konsole /etc/sddm.conf.d

  \${SUDO} rm -rf "/usr/share/icons/${ICON_THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}" \
    "/usr/share/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/look-and-feel/${THEME_ID}" "/usr/share/wallpapers/${THEME_NAME}" /usr/share/wallpapers/NatoVanguard-* "/usr/share/sddm/themes/${THEME_NAME}"

  \${SUDO} cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "/usr/share/icons/${ICON_THEME_NAME}"
  [[ -f "\${SCRIPT_DIR}/launcher/start-button-nato.svg" ]] && \${SUDO} install -m 0644 "\${SCRIPT_DIR}/launcher/start-button-nato.svg" "/usr/share/icons/Goshawk/start-button-nato.svg"
  \${SUDO} cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "/usr/share/color-schemes/${THEME_NAME}.colors"
  \${SUDO} cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/desktoptheme/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "/usr/share/plasma/look-and-feel/${THEME_ID}"
  for wp in "\${SCRIPT_DIR}/wallpapers"/*; do
    [[ -d "\${wp}" ]] && \${SUDO} cp -a "\${wp}" "/usr/share/wallpapers/"
  done
  \${SUDO} cp -a "\${SCRIPT_DIR}/sddm/themes/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.colorscheme" "/usr/share/konsole/${THEME_NAME}.colorscheme"
  \${SUDO} cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.profile" "/usr/share/konsole/${THEME_NAME}.profile"
  \${SUDO} sed -i "s/^library=.*/library=\${AURORAE_LIB}/" "/usr/share/plasma/look-and-feel/${THEME_ID}/contents/defaults" || true
  \${SUDO} chmod -R a+rX "/usr/share/icons/${ICON_THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}" /usr/share/wallpapers/NatoVanguard* 2>/dev/null || true

  SDDM_SELECTED="${THEME_NAME}"
  SDDM_GREETER="$(command -v sddm-greeter-qt6 || command -v sddm-greeter || true)"
  if [[ -n "\${SDDM_GREETER}" ]]; then
    SDDM_TEST_LOG="$(QT_QPA_PLATFORM=offscreen timeout 4 "\${SDDM_GREETER}" --test-mode --theme "/usr/share/sddm/themes/${THEME_NAME}" 2>&1 || true)"
    if printf '%s\n' "\${SDDM_TEST_LOG}" | grep -qE "Main\\.qml:[0-9]+|Error loading QML|cannot be loaded"; then
      SDDM_SELECTED="breeze"
    fi
  fi
  printf '[Theme]\nCurrent=%s\n' "\${SDDM_SELECTED}" | \${SUDO} tee /etc/sddm.conf.d/zz-nato-vanguard.conf >/dev/null

  if [[ -f "\${SCRIPT_DIR}/vanguard-icon-sync.py" ]]; then
    \${SUDO} install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" /usr/local/bin/nato-vanguard-sync
    \${SUDO} ln -sf /usr/local/bin/nato-vanguard-sync /usr/local/bin/british-vanguard-sync
    \${SUDO} mkdir -p /usr/share/applications
    \${SUDO} tee /usr/share/applications/nato-vanguard-sync.desktop >/dev/null <<'NVSYNC'
[Desktop Entry]
Type=Application
Version=1.0
Name=Sync NATO Vanguard Icons
GenericName=NATO Vanguard Icon Generator
Comment=Scan installed apps and create missing recognizable NATO Vanguard icons
Exec=sh -c 'BIN="$HOME/.local/bin/nato-vanguard-sync"; [ -x "$BIN" ] || BIN="/usr/local/bin/nato-vanguard-sync"; OUT="$("$BIN" --quiet 2>&1)"; RC=$?; SUMMARY="$(echo "$OUT" | tail -n 3)"; if command -v notify-send >/dev/null 2>&1; then if [ "$RC" -eq 0 ]; then notify-send -i nato-vanguard-logo "NATO Vanguard Icons Synced" "$SUMMARY"; else notify-send -u critical -i dialog-error "NATO Vanguard Sync Failed" "$SUMMARY"; fi; fi'
Icon=nato-vanguard-logo
Terminal=false
Categories=Utility;Settings;
Keywords=nato;vanguard;military;icons;sync;theme;goshawk;missing;
StartupNotify=false
NVSYNC
    \${SUDO} chmod 644 /usr/share/applications/nato-vanguard-sync.desktop
    command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
    if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
      \${SUDO} /usr/local/bin/nato-vanguard-sync --force --theme-dir "/usr/share/icons/${ICON_THEME_NAME}" || true
    fi
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "/usr/share/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true

  WP_PATH="/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg"
  NATO_ICON="/usr/share/icons/Goshawk/start-button-nato.svg"
  if [[ -n "\${SUDO_USER:-}" ]]; then
    USER_UID="$(id -u "\${SUDO_USER}" 2>/dev/null || true)"
    USER_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || true)"
    if [[ -n "\${USER_UID}" && -n "\${USER_HOME}" && -S "/run/user/\${USER_UID}/bus" ]]; then
      apply_user_settings "\${SUDO_USER}" "\${USER_HOME}" "\${USER_UID}" "\${WP_PATH}" "\${NATO_ICON}"
    fi
  else
    apply_user_settings "" "\${HOME}" "$(id -u)" "\${WP_PATH}" "\${NATO_ICON}"
  fi
  echo "Done! NATO Vanguard Global Theme, 32 NATO Country Wallpapers & NATO App Launcher Logo are active."
  exit 0
fi

# Zero-sudo user install
DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
CFG_DIR="\${XDG_CONFIG_HOME:-\$HOME/.config}"
echo "==> Installing NATO Vanguard Global Theme & 32 NATO Country Wallpapers into \${DATA_DIR}..."
mkdir -p "\${HOME}/.local/bin" "\${DATA_DIR}/applications" "\${DATA_DIR}/icons/Goshawk" "\${DATA_DIR}/color-schemes" "\${CFG_DIR}/Kvantum" "\${DATA_DIR}/aurorae/themes" \
  "\${DATA_DIR}/plasma/desktoptheme" "\${DATA_DIR}/plasma/look-and-feel" "\${DATA_DIR}/wallpapers" "\${DATA_DIR}/konsole"

rm -rf "\${DATA_DIR}/icons/${ICON_THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}" \
  "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/wallpapers/${THEME_NAME}" "\${DATA_DIR}/wallpapers"/NatoVanguard-*

cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "\${DATA_DIR}/icons/${ICON_THEME_NAME}"
[[ -f "\${SCRIPT_DIR}/launcher/start-button-nato.svg" ]] && install -m 0644 "\${SCRIPT_DIR}/launcher/start-button-nato.svg" "\${DATA_DIR}/icons/Goshawk/start-button-nato.svg"
cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "\${DATA_DIR}/color-schemes/${THEME_NAME}.colors"
cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}"
for wp in "\${SCRIPT_DIR}/wallpapers"/*; do
  [[ -d "\${wp}" ]] && cp -a "\${wp}" "\${DATA_DIR}/wallpapers/"
done
cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.colorscheme" "\${DATA_DIR}/konsole/${THEME_NAME}.colorscheme"
cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.profile" "\${DATA_DIR}/konsole/${THEME_NAME}.profile"
sed -i "s/^library=.*/library=\${AURORAE_LIB}/" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}/contents/defaults" || true

if [[ -f "\${SCRIPT_DIR}/vanguard-icon-sync.py" ]]; then
  install -m 0755 "\${SCRIPT_DIR}/vanguard-icon-sync.py" "\${HOME}/.local/bin/nato-vanguard-sync"
  ln -sf "\${HOME}/.local/bin/nato-vanguard-sync" "\${HOME}/.local/bin/british-vanguard-sync"
  cat <<'NVSYNC' > "\${DATA_DIR}/applications/nato-vanguard-sync.desktop"
[Desktop Entry]
Type=Application
Version=1.0
Name=Sync NATO Vanguard Icons
GenericName=NATO Vanguard Icon Generator
Comment=Scan installed apps and create missing recognizable NATO Vanguard icons
Exec=sh -c 'BIN="$HOME/.local/bin/nato-vanguard-sync"; [ -x "$BIN" ] || BIN="/usr/local/bin/nato-vanguard-sync"; OUT="$("$BIN" --quiet 2>&1)"; RC=$?; SUMMARY="$(echo "$OUT" | tail -n 3)"; if command -v notify-send >/dev/null 2>&1; then if [ "$RC" -eq 0 ]; then notify-send -i nato-vanguard-logo "NATO Vanguard Icons Synced" "$SUMMARY"; else notify-send -u critical -i dialog-error "NATO Vanguard Sync Failed" "$SUMMARY"; fi; fi'
Icon=nato-vanguard-logo
Terminal=false
Categories=Utility;Settings;
Keywords=nato;vanguard;military;icons;sync;theme;goshawk;missing;
StartupNotify=false
NVSYNC
  chmod 644 "\${DATA_DIR}/applications/nato-vanguard-sync.desktop"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${DATA_DIR}/applications" >/dev/null 2>&1 || true
  if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
    "\${HOME}/.local/bin/nato-vanguard-sync" --force --theme-dir "\${DATA_DIR}/icons/${ICON_THEME_NAME}" || true
  fi
fi
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${DATA_DIR}/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true

apply_user_settings "" "\${HOME}" "$(id -u)" "\${DATA_DIR}/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg" "\${DATA_DIR}/icons/Goshawk/start-button-nato.svg"
echo "Done! NATO Vanguard Global Theme, 32 NATO Country Wallpapers & NATO App Launcher Logo are active."
`;
}

export async function generateAndPackVanguardTheme(rootDir = process.cwd()): Promise<void> {
  const iconRes = generateAndPackVanguardIcons(rootDir);
  const usrShare = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share');
  const previewDir = path.resolve(rootDir, 'public', 'nato-vanguard-preview');
  fs.mkdirSync(previewDir, { recursive: true });

  // Clean up legacy BritishVanguard artifacts in airootfs so the ISO stays spotless
  for (const legacyPath of [
    path.join(usrShare, 'color-schemes', 'BritishVanguard.colors'),
    path.join(usrShare, 'plasma', 'desktoptheme', 'BritishVanguard'),
    path.join(usrShare, 'Kvantum', 'BritishVanguard'),
    path.join(usrShare, 'aurorae', 'themes', 'BritishVanguard'),
    path.join(usrShare, 'wallpapers', 'BritishVanguard'),
    path.join(usrShare, 'plasma', 'look-and-feel', 'org.goshawk.vanguard'),
    path.join(usrShare, 'sddm', 'themes', 'BritishVanguard'),
    path.join(usrShare, 'konsole', 'BritishVanguard.colorscheme'),
    path.join(usrShare, 'konsole', 'BritishVanguard.profile'),
  ]) {
    fs.rmSync(legacyPath, { recursive: true, force: true });
  }

  // 1. Color Scheme
  const colorDir = path.join(usrShare, 'color-schemes');
  fs.mkdirSync(colorDir, { recursive: true });
  fs.writeFileSync(path.join(colorDir, `${THEME_NAME}.colors`), buildVanguardColors(), 'utf8');

  // 2. Plasma Desktop Theme
  const dtDir = path.join(usrShare, 'plasma', 'desktoptheme', THEME_NAME);
  fs.rmSync(dtDir, { recursive: true, force: true });
  for (const sub of ['widgets', 'dialogs', 'translucent/widgets', 'translucent/dialogs', 'icons']) {
    fs.mkdirSync(path.join(dtDir, sub), { recursive: true });
  }
  fs.writeFileSync(
    path.join(dtDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'NATO Vanguard' }],
          Category: 'Plasma Theme',
          Description: 'NATO Vanguard — Woodland camo olive drab, field moss, coyote tan & tactical brass KDE Plasma 6 desktop theme',
          Id: THEME_NAME,
          License: 'GPL-3.0-or-later',
          Name: 'NATO Vanguard',
          Version: '2.0',
        },
        'X-Plasma-API': '5.0',
      },
      null,
      2
    ),
    'utf8'
  );
  fs.writeFileSync(path.join(dtDir, 'colors'), buildPlasmaColors(), 'utf8');
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'panel-background.svg'),
    buildChamfer9SliceSvg({
      fill: '#232D1F',
      fillOpacity: 0.94,
      borderColor: '#566848',
      borderOpacity: 0.85,
      accentColor: '#566848',
      chamfer: 3,
      margin: 6,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'translucent', 'widgets', 'panel-background.svg'),
    buildChamfer9SliceSvg({
      fill: '#232D1F',
      fillOpacity: 0.88,
      borderColor: '#5D704E',
      borderOpacity: 0.85,
      accentColor: '#5D704E',
      chamfer: 3,
      margin: 6,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'dialogs', 'background.svg'),
    buildChamfer9SliceSvg({
      fill: '#253020',
      fillOpacity: 0.97,
      borderColor: '#586A4A',
      borderOpacity: 0.88,
      accentColor: '#586A4A',
      chamfer: 4,
      margin: 10,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'translucent', 'dialogs', 'background.svg'),
    buildChamfer9SliceSvg({
      fill: '#253020',
      fillOpacity: 0.9,
      borderColor: '#5E704F',
      borderOpacity: 0.88,
      accentColor: '#5E704F',
      chamfer: 4,
      margin: 10,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'lineedit.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'base', fill: '#1C2418', fillOpacity: 0.94, borderColor: '#5D6E4B', borderOpacity: 0.82, accentColor: '#5D6E4B', chamfer: 3, margin: 5 },
      { prefix: 'hover', fill: '#263221', fillOpacity: 0.96, borderColor: '#A4B876', borderOpacity: 0.86, accentColor: '#A4B876', chamfer: 3, margin: 5 },
      { prefix: 'focus', fill: '#2B3824', fillOpacity: 0.98, borderColor: '#D4AE54', borderOpacity: 0.96, accentColor: '#E6C770', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'frame.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'plain', fill: '#232D1F', fillOpacity: 0.5, borderColor: '#526342', borderOpacity: 0.68, accentColor: '#526342', chamfer: 3, margin: 4 },
      { prefix: 'raised', fill: '#2E3B27', fillOpacity: 0.72, borderColor: '#6D8056', borderOpacity: 0.78, accentColor: '#8C7448', chamfer: 3, margin: 4 },
      { prefix: 'sunken', fill: '#1B2317', fillOpacity: 0.78, borderColor: '#4D5C3F', borderOpacity: 0.7, accentColor: '#4D5C3F', chamfer: 3, margin: 4 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'button.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#34432C', fillOpacity: 0.94, borderColor: '#667952', borderOpacity: 0.86, accentColor: '#667952', chamfer: 3, margin: 5 },
      { prefix: 'hover', fill: '#425437', fillOpacity: 0.96, borderColor: '#A4B876', borderOpacity: 0.9, accentColor: '#D4AE54', chamfer: 3, margin: 5 },
      { prefix: 'pressed', fill: '#6B5836', fillOpacity: 0.96, borderColor: '#D4AE54', borderOpacity: 0.98, accentColor: '#F0D584', chamfer: 3, margin: 5 },
      { prefix: 'focus', fill: '#3E5032', fillOpacity: 0.96, borderColor: '#D4AE54', borderOpacity: 0.94, accentColor: '#E6C770', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'viewitem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#232D1F', fillOpacity: 0.0, borderColor: '#232D1F', borderOpacity: 0.0, accentColor: '#232D1F', chamfer: 3, margin: 4 },
      { prefix: 'hover', fill: '#3B4C31', fillOpacity: 0.62, borderColor: '#A4B876', borderOpacity: 0.56, accentColor: '#A4B876', chamfer: 3, margin: 4 },
      { prefix: 'selected', fill: '#4E6437', fillOpacity: 0.44, borderColor: '#D4AE54', borderOpacity: 0.8, accentColor: '#E6C770', chamfer: 3, margin: 4 },
      { prefix: 'selected+hover', fill: '#6B5836', fillOpacity: 0.54, borderColor: '#E6C770', borderOpacity: 0.9, accentColor: '#F0D584', chamfer: 3, margin: 4 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'listitem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#253020', fillOpacity: 0.0, borderColor: '#5D6E4B', borderOpacity: 0.0, accentColor: '#5D6E4B', chamfer: 3, margin: 5 },
      { prefix: 'pressed', fill: '#4E6437', fillOpacity: 0.44, borderColor: '#D4AE54', borderOpacity: 0.82, accentColor: '#E6C770', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'menubaritem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#232D1F', fillOpacity: 0.0, borderColor: '#232D1F', borderOpacity: 0.0, accentColor: '#232D1F', chamfer: 3, margin: 3 },
      { prefix: 'hover', fill: '#3B4C31', fillOpacity: 0.82, borderColor: '#A4B876', borderOpacity: 0.84, accentColor: '#D4AE54', chamfer: 3, margin: 3 },
      { prefix: 'pressed', fill: '#6B5836', fillOpacity: 0.9, borderColor: '#D4AE54', borderOpacity: 0.94, accentColor: '#F0D584', chamfer: 3, margin: 3 },
    ]),
    'utf8'
  );
  fs.writeFileSync(path.join(dtDir, 'widgets', 'tasks.svg'), buildPlasmaTasksSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'clock.svg'), buildVanguardClockSvg(), 'utf8');
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'bar_meter_horizontal.svg'),
    `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 20" width="60" height="20">
  <rect id="bar-inactive-center" x="2" y="2" width="24" height="6" fill="#35452D"/>
  <rect id="bar-active-center" x="2" y="12" width="24" height="6" fill="#D4AE54"/>
</svg>`,
    'utf8'
  );

  // Plasma System Tray SVGs (Khaki, Sage Olive & Tactical Brass)
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'audio.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'audio-volume-high', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#EFEAD6"/><path d="M15 7c2 2 2 6 0 8M18 4c3 4 3 10 0 14" fill="none" stroke="#A8C977" stroke-width="1.6"/>' },
      { id: 'audio-volume-medium', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#EFEAD6"/><path d="M15 7c2 2 2 6 0 8" fill="none" stroke="#A8C977" stroke-width="1.6"/>' },
      { id: 'audio-volume-low', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#EFEAD6"/><path d="M15 9c1 1 1 3 0 4" fill="none" stroke="#D4AE54" stroke-width="1.6"/>' },
      { id: 'audio-volume-muted', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#929C80"/><path d="M15 8l5 6M20 8l-5 6" fill="none" stroke="#D9594C" stroke-width="1.8"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'network.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'network-wireless-connected-100', content: '<path d="M3 8c4-4 12-4 16 0" fill="none" stroke="#EFEAD6" stroke-width="1.6"/><path d="M6 12c3-3 7-3 10 0" fill="none" stroke="#A8C977" stroke-width="1.6"/><circle cx="11" cy="17" r="2" fill="#D4AE54"/>' },
      { id: 'network-wired-activated', content: '<path d="M4 5h14v10h-4v3H8v-3H4z" fill="none" stroke="#EFEAD6" stroke-width="1.6"/><path d="M8 8v4M11 8v4M14 8v4" stroke="#A8C977" stroke-width="1.5"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'battery.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'Battery', content: '<rect x="2" y="6" width="16" height="10" fill="none" stroke="#D4AE54" stroke-width="1.5"/><rect x="18" y="9" width="2" height="4" fill="#D4AE54"/><rect x="5" y="9" width="10" height="4" fill="#8CC96B"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'bluetooth.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'preferences-system-bluetooth', content: '<path d="M7 7l8 8-4 4V3l4 4-8 8" fill="none" stroke="#A8C977" stroke-width="1.6"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'notifications.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'notifications', content: '<path d="M11 4l5 4 1 8H5l1-8z" fill="none" stroke="#D4AE54" stroke-width="1.5"/><path d="M9 19h4" stroke="#EFEAD6" stroke-width="1.6"/>' },
    ]),
    'utf8'
  );

  // 3. Kvantum Theme
  const kvDir = path.join(usrShare, 'Kvantum', THEME_NAME);
  fs.rmSync(kvDir, { recursive: true, force: true });
  fs.mkdirSync(kvDir, { recursive: true });
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.kvconfig`), buildKvantumConfig(), 'utf8');
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.svg`), buildKvantumSvg(), 'utf8');

  // 4. Aurorae Window Decorations
  const auDir = path.join(usrShare, 'aurorae', 'themes', THEME_NAME);
  fs.rmSync(auDir, { recursive: true, force: true });
  fs.mkdirSync(auDir, { recursive: true });
  fs.writeFileSync(path.join(auDir, 'metadata.json'), buildAuroraeMetadata(), 'utf8');
  fs.writeFileSync(path.join(auDir, 'metadata.desktop'), buildAuroraeMetadataDesktop(), 'utf8');
  fs.writeFileSync(path.join(auDir, `${THEME_NAME}rc`), buildAuroraeRc(), 'utf8');
  fs.writeFileSync(path.join(auDir, 'decoration.svg'), buildAuroraeDecorationSvg(), 'utf8');
  fs.writeFileSync(
    path.join(auDir, 'close.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 10} 10 L ${ox + 18} 18 M ${ox + 18} 10 L ${ox + 10} 18" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="square"/>`,
      '#A8332C',
      '#E05C54',
      { bg: '#852B26', border: '#BE4942', glyph: '#FCF8E8' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'maximize.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<rect x="${ox + 10}" y="10" width="8" height="8" fill="none" stroke="${c}" stroke-width="1.6"/>`,
      '#6E5B2D',
      '#D4AE54',
      { bg: '#554726', border: '#B59449', glyph: '#F2D98D' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'restore.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9.5} 12 L ${ox + 15.5} 12 L ${ox + 15.5} 18 L ${ox + 9.5} 18 Z M ${ox + 12} 9.5 L ${ox + 18} 9.5 L ${ox + 18} 15.5" fill="none" stroke="${c}" stroke-width="1.5"/>`,
      '#6E5B2D',
      '#D4AE54',
      { bg: '#554726', border: '#B59449', glyph: '#F2D98D' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'minimize.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9.5} 14.5 L ${ox + 18.5} 14.5" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="square"/>`,
      '#445738',
      '#8EA369',
      { bg: '#34432C', border: '#6F805A', glyph: '#EFEAD6' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepabove.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 10} 16 L ${ox + 14} 11.5 L ${ox + 18} 16" fill="none" stroke="${c}" stroke-width="1.7"/>`,
      '#445738',
      '#8EA369',
      { bg: '#34432C', border: '#6F805A', glyph: '#EFEAD6' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepbelow.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 10} 12 L ${ox + 14} 16.5 L ${ox + 18} 12" fill="none" stroke="${c}" stroke-width="1.7"/>`,
      '#445738',
      '#8EA369',
      { bg: '#34432C', border: '#6F805A', glyph: '#EFEAD6' }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'alldesktops.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<polygon points="${ox + 14},10 ${ox + 18},14 ${ox + 14},18 ${ox + 10},14" fill="none" stroke="${c}" stroke-width="1.5"/>`,
      '#445738',
      '#8EA369',
      { bg: '#34432C', border: '#6F805A', glyph: '#EFEAD6' }
    ),
    'utf8'
  );

  // 5. Flagship 4K NATO Alliance Wallpaper + All 32 NATO Member Country Wallpapers + SDDM Backdrop
  const sddmDir = path.join(usrShare, 'sddm', 'themes', THEME_NAME);
  fs.rmSync(sddmDir, { recursive: true, force: true });
  fs.mkdirSync(sddmDir, { recursive: true });

  const wpDir = path.join(usrShare, 'wallpapers', THEME_NAME);
  const wpJpgPath = path.join(wpDir, 'contents', 'images', '3840x2160.jpg');
  const sddmBgPath = path.join(sddmDir, 'background.jpg');
  const cachedSddmPreview = path.join(previewDir, 'vanguard-sddm.jpg');
  const reuseWallpapers =
    process.argv.includes('--reuse-wallpapers') &&
    fs.existsSync(wpJpgPath) &&
    fs.existsSync(cachedSddmPreview);

  if (reuseWallpapers) {
    fs.copyFileSync(cachedSddmPreview, sddmBgPath);
  } else {
    await generateNatoWallpapers(usrShare, previewDir, sddmDir);
  }

  const previewPngBuf = await sharp(wpJpgPath).resize(1024, 576, { fit: 'cover' }).png({ compressionLevel: 9, palette: true }).toBuffer();

  // 6. Global Theme (Look-and-Feel + NATO Radar Splash)
  const lafDir = path.join(usrShare, 'plasma', 'look-and-feel', THEME_ID);
  fs.rmSync(lafDir, { recursive: true, force: true });
  for (const sub of ['contents/layouts', 'contents/previews', 'contents/splash/images']) {
    fs.mkdirSync(path.join(lafDir, sub), { recursive: true });
  }
  fs.writeFileSync(
    path.join(lafDir, 'metadata.json'),
    JSON.stringify(
      {
        KPackageStructure: 'Plasma/LookAndFeel',
        KPlugin: {
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'NATO Vanguard' }],
          Category: 'Global Themes (Plasma)',
          Description:
            'NATO Vanguard tactical KDE Plasma 6 Global Theme — Flagship 4K camo wallpaper, 32 NATO member camouflage wallpapers, woodland olive drab, coyote tan & tactical brass borders, Kvantum style, SDDM login, Konsole profile, NATO App Launcher emblem & recognizable Nato-Vanguard icon pack.',
          EnabledByDefault: true,
          Id: THEME_ID,
          License: 'GPL-3.0-or-later',
          Name: 'NATO Vanguard',
          Version: '2.0',
          Website: 'https://goshawk-os.com',
        },
        'X-Plasma-MainScript': 'defaults',
      },
      null,
      2
    ),
    'utf8'
  );
  fs.writeFileSync(path.join(lafDir, 'contents', 'defaults'), buildLookAndFeelDefaults(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'layouts', 'org.kde.plasma.desktop-layout.js'), buildLookAndFeelLayoutJs(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'splash', 'Splash.qml'), buildSplashQml(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'preview.png'), previewPngBuf);
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'fullscreenpreview.png'), previewPngBuf);
  fs.copyFileSync(sddmBgPath, path.join(lafDir, 'contents', 'splash', 'images', 'background.jpg'));

  const natoLauncherSvg = path.join(usrShare, 'icons', 'Goshawk', 'start-button-nato.svg');
  const logoSvgPath = fs.existsSync(natoLauncherSvg)
    ? natoLauncherSvg
    : path.join(iconRes.themeDir, 'start-button.svg');
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(lafDir, 'contents', 'splash', 'images', 'nato-vanguard-logo.svg'));
  }

  // 7. Native Qt6 SDDM Theme
  fs.writeFileSync(
    path.join(sddmDir, 'metadata.desktop'),
    `[SddmGreeterTheme]
Name=NATO Vanguard
Description=NATO Vanguard Woodland Camo Olive, Coyote Tan & Brass SDDM Login Screen
Author=NATO Vanguard
License=GPL-3.0-or-later
Type=sddm-theme
Version=2.0
MainScript=Main.qml
ConfigFile=theme.conf
Theme-Id=${THEME_NAME}
Theme-API=2.0
QtVersion=6
`,
    'utf8'
  );
  fs.writeFileSync(path.join(sddmDir, 'theme.conf'), `[General]\nbackground=background.jpg\n`, 'utf8');
  fs.writeFileSync(path.join(sddmDir, 'Main.qml'), buildSddmMainQml(), 'utf8');
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(sddmDir, 'logo.svg'));
  }

  // 8. Konsole
  const konsoleDir = path.join(usrShare, 'konsole');
  fs.mkdirSync(konsoleDir, { recursive: true });
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), buildKonsoleColorScheme(), 'utf8');
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), buildKonsoleProfile(), 'utf8');

  // 9. Stage & Pack standalone nato-vanguard-theme.tar.gz
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nato-vanguard-theme-'));
  const stagePkg = path.join(stageRoot, 'nato-vanguard-theme');
  for (const sub of [
    'icons',
    'launcher',
    'color-schemes',
    'Kvantum',
    'aurorae/themes',
    'plasma/desktoptheme',
    'plasma/look-and-feel',
    'wallpapers',
    'sddm/themes',
    'konsole',
    'gtk',
  ]) {
    fs.mkdirSync(path.join(stagePkg, sub), { recursive: true });
  }

  execFileSync('cp', ['-a', iconRes.themeDir, path.join(stagePkg, 'icons', ICON_THEME_NAME)]);
  if (fs.existsSync(natoLauncherSvg)) {
    fs.copyFileSync(natoLauncherSvg, path.join(stagePkg, 'launcher', 'start-button-nato.svg'));
  }
  fs.copyFileSync(path.join(colorDir, `${THEME_NAME}.colors`), path.join(stagePkg, 'color-schemes', `${THEME_NAME}.colors`));
  execFileSync('cp', ['-a', kvDir, path.join(stagePkg, 'Kvantum', THEME_NAME)]);
  execFileSync('cp', ['-a', auDir, path.join(stagePkg, 'aurorae', 'themes', THEME_NAME)]);
  execFileSync('cp', ['-a', dtDir, path.join(stagePkg, 'plasma', 'desktoptheme', THEME_NAME)]);
  execFileSync('cp', ['-a', lafDir, path.join(stagePkg, 'plasma', 'look-and-feel', THEME_ID)]);

  // Stage flagship NATO wallpaper + all 32 NATO member country wallpaper packages
  execFileSync('cp', ['-a', wpDir, path.join(stagePkg, 'wallpapers', THEME_NAME)]);
  for (const country of NATO_COUNTRIES) {
    const pascalSlug = country.slug
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
    const kdeId = `NatoVanguard-${pascalSlug}`;
    const cDir = path.join(usrShare, 'wallpapers', kdeId);
    if (fs.existsSync(cDir)) {
      execFileSync('cp', ['-a', cDir, path.join(stagePkg, 'wallpapers', kdeId)]);
    }
  }

  execFileSync('cp', ['-a', sddmDir, path.join(stagePkg, 'sddm', 'themes', THEME_NAME)]);
  fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), path.join(stagePkg, 'konsole', `${THEME_NAME}.colorscheme`));
  fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), path.join(stagePkg, 'konsole', `${THEME_NAME}.profile`));
  fs.writeFileSync(path.join(stagePkg, 'gtk', 'nato-vanguard.css'), buildGtkVanguardCss(), 'utf8');

  const syncSrc = path.resolve(rootDir, 'scripts', 'vanguard-icon-sync.py');
  if (fs.existsSync(syncSrc)) {
    fs.copyFileSync(syncSrc, path.join(stagePkg, 'vanguard-icon-sync.py'));
    fs.chmodSync(path.join(stagePkg, 'vanguard-icon-sync.py'), 0o755);
  }
  const installerPath = path.join(stagePkg, 'install-nato-vanguard.sh');
  fs.writeFileSync(installerPath, buildThemeInstallerScript(), { mode: 0o755 });
  execFileSync('bash', ['-n', installerPath]);

  const archivePath = path.resolve(rootDir, 'public', 'nato-vanguard-theme.tar.gz');
  execFileSync('tar', ['-czf', archivePath, '-C', stageRoot, 'nato-vanguard-theme']);
  fs.rmSync(stageRoot, { recursive: true, force: true });

  const kb = (fs.statSync(archivePath).size / 1024).toFixed(1);
  console.log(
    `[NatoVanguardTheme] Built full KDE Plasma 6 Global Theme (1 flagship + ${NATO_COUNTRIES.length} country wallpapers) -> ${archivePath} (${kb} KB)`
  );
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateAndPackVanguardTheme(process.cwd()).catch((err) => {
    console.error('[NatoVanguardTheme] Failed:', err);
    process.exit(1);
  });
}
