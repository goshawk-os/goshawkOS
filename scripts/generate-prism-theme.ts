import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { generateAndPackPrismIcons } from './generate-prism-icons.ts';
import { CURSOR_THEME_NAME, generateAndPackPrismCursors } from './generate-prism-cursors.ts';
import {
  buildGtkPrismCss,
  buildKonsoleColorScheme,
  buildKonsoleProfile,
  buildPlasmaAudioSvg,
  buildPlasmaBatterySvg,
  buildPlasmaDeviceSvg,
  buildPlasmaInputSvg,
  buildPlasmaKlipperSvg,
  buildPlasmaMediaSvg,
  buildPlasmaNotificationSvg,
  buildPlasmaSystemSvg,
  buildPlasmaTasksSvg,
  buildPlasmaUpdateSvg,
  buildPlasmoidHeadingSvg,
} from './prism-theme-extras.ts';

const THEME_ID = 'org.goshawk.prism';
const THEME_NAME = 'GoshawkPrism';
const ICON_THEME_NAME = 'Goshawk-Prism';

/** 1. Goshawk Prism Color Scheme (Frosted obsidian glass + unmistakable frosted neon ice-blue text + electric blue→mint accents) */
function buildPrismColors(): string {
  return `[ColorEffects:Disabled]
Color=18,30,44
ColorAmount=0.2
ColorEffect=0
ContrastAmount=0.55
ContrastEffect=1
IntensityAmount=0.1
IntensityEffect=2

[ColorEffects:Inactive]
ChangeSelectionColor=true
Color=14,24,36
ColorAmount=0.05
ColorEffect=2
ContrastAmount=0.12
ContrastEffect=2
Enable=false
IntensityAmount=0
IntensityEffect=0

[Colors:Button]
BackgroundAlternate=20,36,54
BackgroundNormal=15,28,44
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=108,182,216
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=176,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:Complementary]
BackgroundAlternate=18,32,48
BackgroundNormal=11,20,31
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=108,182,216
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=176,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:Header]
BackgroundAlternate=15,27,42
BackgroundNormal=11,20,31
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=108,182,216
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=168,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:Header][Inactive]
BackgroundAlternate=13,23,35
BackgroundNormal=10,18,28
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=92,146,178
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=128,186,216
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:Selection]
BackgroundAlternate=16,112,214
BackgroundNormal=14,126,224
DecorationFocus=52,251,168
DecorationHover=0,219,255
ForegroundActive=255,255,255
ForegroundInactive=214,246,255
ForegroundLink=255,255,255
ForegroundNegative=255,205,218
ForegroundNeutral=255,245,168
ForegroundNormal=238,252,255
ForegroundPositive=188,255,224
ForegroundVisited=236,228,255

[Colors:Tooltip]
BackgroundAlternate=16,30,46
BackgroundNormal=11,20,32
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=114,186,218
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=164,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:View]
BackgroundAlternate=13,23,36
BackgroundNormal=9,16,25
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=106,178,212
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=176,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[Colors:Window]
BackgroundAlternate=16,28,43
BackgroundNormal=11,20,31
DecorationFocus=0,219,255
DecorationHover=52,251,168
ForegroundActive=0,219,255
ForegroundInactive=108,182,216
ForegroundLink=56,226,255
ForegroundNegative=255,114,148
ForegroundNeutral=255,216,102
ForegroundNormal=176,238,255
ForegroundPositive=52,251,168
ForegroundVisited=166,148,255

[General]
ColorScheme=GoshawkPrism
Name=Goshawk Prism
shadeSortColumn=true

[KDE]
contrast=5

[WM]
activeBackground=11,20,32
activeBlend=0,219,255
activeForeground=126,238,255
frame=0,219,255
inactiveBackground=9,16,26
inactiveBlend=36,78,108
inactiveForeground=116,168,196
inactiveFrame=36,78,108
`;
}

/** Plasma Desktop Theme colors — vivid frosted neon cyan so Digital Clock & panel text glow cyan instead of plain white */
function buildPlasmaColors(): string {
  return buildPrismColors()
    .replace(/\[Colors:Window\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Window]$1ForegroundNormal=96,234,255')
    .replace(/\[Colors:Complementary\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Complementary]$1ForegroundNormal=96,234,255')
    .replace(/\[Colors:Header\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Header]$1ForegroundNormal=118,240,255')
    .replace(/\[Colors:Button\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Button]$1ForegroundNormal=128,242,255')
    .replace(/\[Colors:Tooltip\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Tooltip]$1ForegroundNormal=132,242,255');
}

function fmtSvgNum(n: number): string {
  return Number(n.toFixed(3)).toString();
}

/**
 * Emits a pure FILLED (strokeless!) annular band path inside a corner tile [ox, ox+f] x [oy, oy+f].
 * CRITICAL: Never use `stroke="..."` on Plasma 6 or Kvantum 9-slice corner elements — Qt's
 * QSvgRenderer::boundsOnElement() expands the bounding box by stroke-width/2 at the open arc
 * endpoints, creating a 1–2px transparent cut-line seam ("corner triangle") around every rounded corner!
 */
function cornerBandPath(
  corner: 'topleft' | 'topright' | 'bottomleft' | 'bottomright',
  ox: number,
  oy: number,
  f: number,
  r: number,
  d0: number,
  d1: number
): string {
  const rr = Math.max(0, Math.min(r, f));
  const a0 = Math.max(0, Math.min(d0, f));
  const a1 = Math.max(a0, Math.min(d1, f));
  if (a1 <= a0) return '';
  const ro = Math.max(0, rr - a0);
  const ri = Math.max(0, rr - a1);

  if (corner === 'topleft') {
    const outer =
      ro > 0
        ? `M ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + rr)} ${fmtSvgNum(oy + a0)} A ${fmtSvgNum(ro)} ${fmtSvgNum(ro)} 0 0 0 ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + rr)} L ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + f)}`
        : `M ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + f)}`;
    const inner =
      ri > 0
        ? `L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + f)} L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + rr)} A ${fmtSvgNum(ri)} ${fmtSvgNum(ri)} 0 0 1 ${fmtSvgNum(ox + rr)} ${fmtSvgNum(oy + a1)} L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + a1)} Z`
        : `L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + f)} L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + a1)} L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + a1)} Z`;
    return `${outer} ${inner}`;
  }
  if (corner === 'topright') {
    const outer =
      ro > 0
        ? `M ${fmtSvgNum(ox)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + f - rr)} ${fmtSvgNum(oy + a0)} A ${fmtSvgNum(ro)} ${fmtSvgNum(ro)} 0 0 1 ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + rr)} L ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + f)}`
        : `M ${fmtSvgNum(ox)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + a0)} L ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + f)}`;
    const inner =
      ri > 0
        ? `L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + f)} L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + rr)} A ${fmtSvgNum(ri)} ${fmtSvgNum(ri)} 0 0 0 ${fmtSvgNum(ox + f - rr)} ${fmtSvgNum(oy + a1)} L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + a1)} Z`
        : `L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + f)} L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + a1)} L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + a1)} Z`;
    return `${outer} ${inner}`;
  }
  if (corner === 'bottomleft') {
    const outer =
      ro > 0
        ? `M ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy)} L ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + f - rr)} A ${fmtSvgNum(ro)} ${fmtSvgNum(ro)} 0 0 0 ${fmtSvgNum(ox + rr)} ${fmtSvgNum(oy + f - a0)} L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + f - a0)}`
        : `M ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy)} L ${fmtSvgNum(ox + a0)} ${fmtSvgNum(oy + f - a0)} L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + f - a0)}`;
    const inner =
      ri > 0
        ? `L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + rr)} ${fmtSvgNum(oy + f - a1)} A ${fmtSvgNum(ri)} ${fmtSvgNum(ri)} 0 0 1 ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + f - rr)} L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy)} Z`
        : `L ${fmtSvgNum(ox + f)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + a1)} ${fmtSvgNum(oy)} Z`;
    return `${outer} ${inner}`;
  }
  const outer =
    ro > 0
      ? `M ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy)} L ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + f - rr)} A ${fmtSvgNum(ro)} ${fmtSvgNum(ro)} 0 0 1 ${fmtSvgNum(ox + f - rr)} ${fmtSvgNum(oy + f - a0)} L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + f - a0)}`
      : `M ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy)} L ${fmtSvgNum(ox + f - a0)} ${fmtSvgNum(oy + f - a0)} L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + f - a0)}`;
  const inner =
    ri > 0
      ? `L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + f - rr)} ${fmtSvgNum(oy + f - a1)} A ${fmtSvgNum(ri)} ${fmtSvgNum(ri)} 0 0 0 ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + f - rr)} L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy)} Z`
      : `L ${fmtSvgNum(ox)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy + f - a1)} L ${fmtSvgNum(ox + f - a1)} ${fmtSvgNum(oy)} Z`;
  return `${outer} ${inner}`;
}

/** 2. Plasma Desktop Theme SVGs (Taskbar, Dialogs, Search Boxes, Buttons, Tooltips, Task Indicators, Clock, Meters) */
function buildPanelBackgroundSvg(opacity: number): string {
  // Pure strokeless 14px rounded corners so QSvgRenderer never bloats corner tile bboxes into seam lines
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 100" width="170" height="100">
  <defs>
    <linearGradient id="pn-h" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
    <linearGradient id="pn-v" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#34FBA8"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#1E82FF"/>
    </linearGradient>
  </defs>
  <g id="topleft">
    <path d="M 10,24 A 14,14 0 0 1 24,10 L 24,24 Z" fill="#0B1522" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('topleft', 10, 10, 14, 14, 0, 3)}" fill="#1E82FF" fill-opacity="0.18"/>
    <path d="${cornerBandPath('topleft', 10, 10, 14, 14, 0, 1.35)}" fill="#1E82FF" fill-opacity="0.88"/>
  </g>
  <g id="top">
    <rect x="24" y="10" width="32" height="14" fill="#0B1522" fill-opacity="${opacity}"/>
    <rect x="24" y="10" width="32" height="3" fill="url(#pn-h)" fill-opacity="0.22"/>
    <rect x="24" y="10" width="32" height="1.35" fill="url(#pn-h)" fill-opacity="0.92"/>
  </g>
  <g id="topright">
    <path d="M 56,10 A 14,14 0 0 1 70,24 L 56,24 Z" fill="#0B1522" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('topright', 56, 10, 14, 14, 0, 3)}" fill="#34FBA8" fill-opacity="0.18"/>
    <path d="${cornerBandPath('topright', 56, 10, 14, 14, 0, 1.35)}" fill="#34FBA8" fill-opacity="0.88"/>
  </g>
  <g id="left">
    <rect x="10" y="24" width="14" height="32" fill="#0B1522" fill-opacity="${opacity}"/>
    <rect x="10" y="24" width="1.35" height="32" fill="#1E82FF" fill-opacity="0.72"/>
  </g>
  <rect id="center" x="24" y="24" width="32" height="32" fill="#0B1522" fill-opacity="${opacity}"/>
  <g id="right">
    <rect x="56" y="24" width="14" height="32" fill="#0B1522" fill-opacity="${opacity}"/>
    <rect x="68.65" y="24" width="1.35" height="32" fill="#34FBA8" fill-opacity="0.72"/>
  </g>
  <g id="bottomleft">
    <path d="M 10,56 L 24,56 L 24,70 A 14,14 0 0 1 10,56 Z" fill="#0B1522" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('bottomleft', 10, 56, 14, 14, 0, 1.2)}" fill="#1E82FF" fill-opacity="0.55"/>
  </g>
  <g id="bottom">
    <rect x="24" y="56" width="32" height="14" fill="#0B1522" fill-opacity="${opacity}"/>
    <rect x="24" y="68.8" width="32" height="1.2" fill="url(#pn-h)" fill-opacity="0.55"/>
  </g>
  <g id="bottomright">
    <path d="M 56,56 L 70,56 A 14,14 0 0 1 56,70 Z" fill="#0B1522" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('bottomright', 56, 56, 14, 14, 0, 1.2)}" fill="#34FBA8" fill-opacity="0.55"/>
  </g>

  <path id="mask-topleft" d="M 90,24 A 14,14 0 0 1 104,10 L 104,24 Z" fill="#000000"/>
  <rect id="mask-top" x="104" y="10" width="32" height="14" fill="#000000"/>
  <path id="mask-topright" d="M 136,10 A 14,14 0 0 1 150,24 L 136,24 Z" fill="#000000"/>
  <rect id="mask-left" x="90" y="24" width="14" height="32" fill="#000000"/>
  <rect id="mask-center" x="104" y="24" width="32" height="32" fill="#000000"/>
  <rect id="mask-right" x="136" y="24" width="14" height="32" fill="#000000"/>
  <path id="mask-bottomleft" d="M 90,56 L 104,56 L 104,70 A 14,14 0 0 1 90,56 Z" fill="#000000"/>
  <rect id="mask-bottom" x="104" y="56" width="32" height="14" fill="#000000"/>
  <path id="mask-bottomright" d="M 136,56 L 150,56 A 14,14 0 0 1 136,70 Z" fill="#000000"/>

  <rect id="hint-top-margin" x="38" y="80" width="4" height="3" fill="#ff00ff"/>
  <rect id="hint-bottom-margin" x="46" y="80" width="4" height="3" fill="#ff00ff"/>
  <rect id="hint-left-margin" x="54" y="80" width="8" height="4" fill="#ff00ff"/>
  <rect id="hint-right-margin" x="66" y="80" width="8" height="4" fill="#ff00ff"/>
  <rect id="hint-stretch-borders" x="78" y="80" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

function buildDialogBackgroundSvg(opacity: number): string {
  // Sleek 8px strokeless rounded frosted dark glass popup/dialog frame with crisp electric-blue neon border & subtle inner glow
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 100" width="170" height="100">
  <g id="topleft">
    <path d="M 18 10 A 8 8 0 0 0 10 18 L 18 18 Z" fill="#091320" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('topleft', 10, 10, 8, 8, 1.0, 3.2)}" fill="#1E82FF" fill-opacity="0.26"/>
    <path d="${cornerBandPath('topleft', 10, 10, 8, 8, 0, 1.2)}" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="top">
    <rect x="18" y="10" width="44" height="8" fill="#091320" fill-opacity="${opacity}"/>
    <rect x="18" y="11" width="44" height="2.2" fill="#1E82FF" fill-opacity="0.26"/>
    <rect x="18" y="10" width="44" height="1.2" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="topright">
    <path d="M 62 10 A 8 8 0 0 1 70 18 L 62 18 Z" fill="#091320" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('topright', 62, 10, 8, 8, 1.0, 3.2)}" fill="#1E82FF" fill-opacity="0.26"/>
    <path d="${cornerBandPath('topright', 62, 10, 8, 8, 0, 1.2)}" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="left">
    <rect x="10" y="18" width="8" height="44" fill="#091320" fill-opacity="${opacity}"/>
    <rect x="11" y="18" width="2.2" height="44" fill="#1E82FF" fill-opacity="0.26"/>
    <rect x="10" y="18" width="1.2" height="44" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <rect id="center" x="18" y="18" width="44" height="44" fill="#091320" fill-opacity="${opacity}"/>
  <g id="right">
    <rect x="62" y="18" width="8" height="44" fill="#091320" fill-opacity="${opacity}"/>
    <rect x="66.8" y="18" width="2.2" height="44" fill="#1E82FF" fill-opacity="0.26"/>
    <rect x="68.8" y="18" width="1.2" height="44" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="bottomleft">
    <path d="M 10 62 A 8 8 0 0 0 18 70 L 18 62 Z" fill="#091320" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('bottomleft', 10, 62, 8, 8, 1.0, 3.2)}" fill="#1E82FF" fill-opacity="0.26"/>
    <path d="${cornerBandPath('bottomleft', 10, 62, 8, 8, 0, 1.2)}" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="bottom">
    <rect x="18" y="62" width="44" height="8" fill="#091320" fill-opacity="${opacity}"/>
    <rect x="18" y="66.8" width="44" height="2.2" fill="#1E82FF" fill-opacity="0.26"/>
    <rect x="18" y="68.8" width="44" height="1.2" fill="#00C8FF" fill-opacity="0.92"/>
  </g>
  <g id="bottomright">
    <path d="M 70 62 A 8 8 0 0 1 62 70 L 62 62 Z" fill="#091320" fill-opacity="${opacity}"/>
    <path d="${cornerBandPath('bottomright', 62, 62, 8, 8, 1.0, 3.2)}" fill="#1E82FF" fill-opacity="0.26"/>
    <path d="${cornerBandPath('bottomright', 62, 62, 8, 8, 0, 1.2)}" fill="#00C8FF" fill-opacity="0.92"/>
  </g>

  <path id="mask-topleft" d="M 98 10 A 8 8 0 0 0 90 18 L 98 18 Z" fill="#000000"/>
  <rect id="mask-top" x="98" y="10" width="44" height="8" fill="#000000"/>
  <path id="mask-topright" d="M 142 10 A 8 8 0 0 1 150 18 L 142 18 Z" fill="#000000"/>
  <rect id="mask-left" x="90" y="18" width="8" height="44" fill="#000000"/>
  <rect id="mask-center" x="98" y="18" width="44" height="44" fill="#000000"/>
  <rect id="mask-right" x="142" y="18" width="8" height="44" fill="#000000"/>
  <path id="mask-bottomleft" d="M 90 62 A 8 8 0 0 0 98 70 L 98 62 Z" fill="#000000"/>
  <rect id="mask-bottom" x="98" y="62" width="44" height="8" fill="#000000"/>
  <path id="mask-bottomright" d="M 150 62 A 8 8 0 0 1 142 70 L 142 62 Z" fill="#000000"/>

  <rect id="hint-top-margin" x="38" y="80" width="4" height="2" fill="#ff00ff"/>
  <rect id="hint-bottom-margin" x="46" y="80" width="4" height="2" fill="#ff00ff"/>
  <rect id="hint-left-margin" x="54" y="80" width="2" height="4" fill="#ff00ff"/>
  <rect id="hint-right-margin" x="60" y="80" width="2" height="4" fill="#ff00ff"/>
  <rect id="hint-stretch-borders" x="72" y="80" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Shared Plasma 6 9-slice strokeless neon box builder (single crisp electric-blue neon border, zero seams/inner box) */
function plasmaNeonBox9(
  prefix: string,
  ox: number,
  fill: string,
  fillOp: number,
  stroke: string,
  strokeOp: number,
  sw: number,
  glowOp = 0.24,
  r = 5
): string {
  const c = r;
  const w = 28;
  const h = 22;
  const glowTag = (corner: 'topleft' | 'topright' | 'bottomleft' | 'bottomright', cx: number, cy: number) =>
    glowOp > 0
      ? `<path d="${cornerBandPath(corner, cx, cy, c, r, 1.0, Math.min(c, 3.0))}" fill="#1E82FF" fill-opacity="${glowOp}"/>`
      : '';
  const borderTag = (corner: 'topleft' | 'topright' | 'bottomleft' | 'bottomright', cx: number, cy: number) =>
    strokeOp > 0 && sw > 0
      ? `<path d="${cornerBandPath(corner, cx, cy, c, r, 0, Math.min(c, sw))}" fill="${stroke}" fill-opacity="${strokeOp}"/>`
      : '';
  const glowRect = (x: number, y: number, rw: number, rh: number) =>
    glowOp > 0 ? `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="#1E82FF" fill-opacity="${glowOp}"/>` : '';

  return `
  <g id="${prefix}-topleft">
    <path d="M ${ox + c} 8 A ${r} ${r} 0 0 0 ${ox} ${8 + c} L ${ox + c} ${8 + c} Z" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowTag('topleft', ox, 8)}
    ${borderTag('topleft', ox, 8)}
  </g>
  <g id="${prefix}-top">
    <rect x="${ox + c}" y="8" width="${w}" height="${c}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowRect(ox + c, 9, w, 2)}
    <rect x="${ox + c}" y="8" width="${w}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>
  </g>
  <g id="${prefix}-topright">
    <path d="M ${ox + c + w} 8 A ${r} ${r} 0 0 1 ${ox + c + w + c} ${8 + c} L ${ox + c + w} ${8 + c} Z" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowTag('topright', ox + c + w, 8)}
    ${borderTag('topright', ox + c + w, 8)}
  </g>
  <g id="${prefix}-left">
    <rect x="${ox}" y="${8 + c}" width="${c}" height="${h}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowRect(ox + 1, 8 + c, 2, h)}
    <rect x="${ox}" y="${8 + c}" width="${sw}" height="${h}" fill="${stroke}" fill-opacity="${strokeOp}"/>
  </g>
  <rect id="${prefix}-center" x="${ox + c}" y="${8 + c}" width="${w}" height="${h}" fill="${fill}" fill-opacity="${fillOp}"/>
  <g id="${prefix}-right">
    <rect x="${ox + c + w}" y="${8 + c}" width="${c}" height="${h}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowRect(ox + c + w + c - 3, 8 + c, 2, h)}
    <rect x="${ox + c + w + c - sw}" y="${8 + c}" width="${sw}" height="${h}" fill="${stroke}" fill-opacity="${strokeOp}"/>
  </g>
  <g id="${prefix}-bottomleft">
    <path d="M ${ox} ${8 + c + h} A ${r} ${r} 0 0 0 ${ox + c} ${8 + c + h + c} L ${ox + c} ${8 + c + h} Z" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowTag('bottomleft', ox, 8 + c + h)}
    ${borderTag('bottomleft', ox, 8 + c + h)}
  </g>
  <g id="${prefix}-bottom">
    <rect x="${ox + c}" y="${8 + c + h}" width="${w}" height="${c}" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowRect(ox + c, 8 + c + h + c - 3, w, 2)}
    <rect x="${ox + c}" y="${8 + c + h + c - sw}" width="${w}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>
  </g>
  <g id="${prefix}-bottomright">
    <path d="M ${ox + c + w + c} ${8 + c + h} A ${r} ${r} 0 0 1 ${ox + c + w} ${8 + c + h + c} L ${ox + c + w} ${8 + c + h} Z" fill="${fill}" fill-opacity="${fillOp}"/>
    ${glowTag('bottomright', ox + c + w, 8 + c + h)}
    ${borderTag('bottomright', ox + c + w, 8 + c + h)}
  </g>
  <rect id="${prefix}-hint-top-margin" x="${ox + 10}" y="46" width="4" height="5" fill="#ff00ff"/>
  <rect id="${prefix}-hint-bottom-margin" x="${ox + 16}" y="46" width="4" height="5" fill="#ff00ff"/>
  <rect id="${prefix}-hint-left-margin" x="${ox + 22}" y="46" width="8" height="4" fill="#ff00ff"/>
  <rect id="${prefix}-hint-right-margin" x="${ox + 32}" y="46" width="8" height="4" fill="#ff00ff"/>`;
}

/** Plasma 6 Search Box / LineEdit SVG — single crisp electric-blue neon border, zero grey frame or inner box */
function buildPlasmaLineEditSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 60" width="164" height="60">
  ${plasmaNeonBox9('base', 8, '#07111E', 0.88, '#1E96FF', 0.85, 1.1, 0.22)}
  ${plasmaNeonBox9('hover', 60, '#091626', 0.92, '#00C8FF', 0.94, 1.2, 0.28)}
  ${plasmaNeonBox9('focus', 112, '#0A1829', 0.95, '#00DBFF', 1.0, 1.3, 0.36)}
  <rect id="hint-stretch-borders" x="8" y="54" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma 6 ViewItem SVG (Kickoff/Kestrel sidebar, widget popup lists, Kirigami selections) — single crisp blue neon border */
function buildPlasmaViewItemSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 216 60" width="216" height="60">
  ${plasmaNeonBox9('normal', 8, '#091320', 0.0, '#00C8FF', 0.0, 1.0, 0.0, 4)}
  ${plasmaNeonBox9('hover', 58, '#0C2F54', 0.42, '#00C8FF', 0.78, 1.1, 0.20, 4)}
  ${plasmaNeonBox9('selected', 108, '#0B3E78', 0.56, '#00DBFF', 0.96, 1.25, 0.32, 4)}
  ${plasmaNeonBox9('selected+hover', 158, '#0E4E96', 0.68, '#00ECFF', 1.0, 1.35, 0.38, 4)}
  <rect id="hint-stretch-borders" x="8" y="54" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma 6 ListItem SVG (widget context menus & plasmoid list rows) — clean glass + crisp blue neon border */
function buildPlasmaListItemSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 60" width="164" height="60">
  ${plasmaNeonBox9('normal', 8, '#091320', 0.0, '#1E82FF', 0.0, 1.0, 0.0, 4)}
  ${plasmaNeonBox9('pressed', 60, '#0B3E78', 0.60, '#00DBFF', 0.96, 1.25, 0.32, 4)}
  ${plasmaNeonBox9('section', 112, '#0D1E32', 0.52, '#1E96FF', 0.42, 1.0, 0.10, 4)}
  <rect id="separator" x="8" y="52" width="40" height="1" fill="#1E96FF" fill-opacity="0.32"/>
  <rect id="hint-stretch-borders" x="8" y="55" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma 6 Generic Frame SVG — overrides breeze-dark thick grey sunken frame with sleek blue neon border */
function buildPlasmaFrameSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 60" width="164" height="60">
  ${plasmaNeonBox9('plain', 8, '#08121E', 0.45, '#1E96FF', 0.62, 1.1, 0.16, 4)}
  ${plasmaNeonBox9('raised', 60, '#0C1A2B', 0.62, '#00C8FF', 0.72, 1.1, 0.20, 4)}
  ${plasmaNeonBox9('sunken', 112, '#07101B', 0.72, '#1E96FF', 0.72, 1.1, 0.20, 4)}
  <rect id="hint-stretch-borders" x="8" y="54" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma 6 Frosted Neon Button + Global Menu ToolButton SVG — crisp 5px corners, electric-blue neon border, hint-stretch-borders */
function buildPlasmaButtonSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 368 60" width="368" height="60">
  ${plasmaNeonBox9('normal', 8, '#102236', 0.78, '#1E96FF', 0.68, 1.1, 0.16)}
  ${plasmaNeonBox9('hover', 58, '#15304D', 0.88, '#00DBFF', 0.92, 1.2, 0.28)}
  ${plasmaNeonBox9('pressed', 108, '#0E5AC0', 0.90, '#34FBA8', 0.95, 1.25, 0.32)}
  ${plasmaNeonBox9('focus', 158, '#132A45', 0.88, '#00DBFF', 0.96, 1.25, 0.32)}
  ${plasmaNeonBox9('toolbutton-hover', 208, '#0C2D50', 0.62, '#00DBFF', 0.92, 1.2, 0.28, 4)}
  ${plasmaNeonBox9('toolbutton-pressed', 258, '#0E4E96', 0.76, '#34FBA8', 0.98, 1.25, 0.34, 4)}
  ${plasmaNeonBox9('toolbutton-focus', 308, '#0B2846', 0.54, '#00C8FF', 0.86, 1.15, 0.24, 4)}
  <rect id="hint-stretch-borders" x="8" y="54" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma 6 Global Menu (org.kde.plasma.appmenu) Menubar Item SVG — strokeless neon hover/active glow */
function buildPlasmaMenubarItemSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 60" width="164" height="60">
  ${plasmaNeonBox9('normal', 8, '#091320', 0.0, '#00C8FF', 0.0, 1.0, 0.0, 4)}
  ${plasmaNeonBox9('hover', 60, '#0C2F54', 0.62, '#00DBFF', 0.92, 1.2, 0.28, 4)}
  ${plasmaNeonBox9('pressed', 112, '#0E4E96', 0.78, '#34FBA8', 0.98, 1.25, 0.34, 4)}
  <rect id="hint-stretch-borders" x="8" y="54" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma Desktop Theme Tray Icons: Bluetooth (preferences.svg & bluetooth.svg) and Network+Bluetooth (network.svg)
 *  Overrides breeze-dark monochrome white sprites so Bluetooth & Wi-Fi render in electric blue→mint neon! */
function buildPlasmaBluetoothSvg(): string {
  const btGlyph = (id: string, ox: number, active: boolean) => {
    const stroke = active ? 'url(#pbt-n)' : '#5E98BA';
    const op = active ? '0.98' : '0.68';
    const glow = active
      ? `<path d="M ${ox + 10.5} 3.5 L ${ox + 10.5} 18.5 M ${ox + 10.5} 3.5 L ${ox + 15.8} 7.6 L ${ox + 6.2} 14.4 M ${ox + 6.2} 7.6 L ${ox + 15.8} 14.4 L ${ox + 10.5} 18.5" fill="none" stroke="url(#pbt-n)" stroke-width="3.2" stroke-opacity="0.22" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
    return `
  <g id="${id}">
    <rect x="${ox}" y="0" width="22" height="22" fill="none"/>
    ${glow}
    <path d="M ${ox + 10.5} 3.5 L ${ox + 10.5} 18.5 M ${ox + 10.5} 3.5 L ${ox + 15.8} 7.6 L ${ox + 6.2} 14.4 M ${ox + 6.2} 7.6 L ${ox + 15.8} 14.4 L ${ox + 10.5} 18.5" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    ${active ? `<circle cx="${ox + 17.5}" cy="11" r="1.4" fill="#34FBA8"/>` : `<line x1="${ox + 4}" y1="4" x2="${ox + 18}" y2="18" stroke="#5E98BA" stroke-opacity="0.72" stroke-width="1.3" stroke-linecap="round"/>`}
  </g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 264 22" width="264" height="22">
  <defs>
    <linearGradient id="pbt-n" x1="8%" y1="92%" x2="92%" y2="8%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>
  ${btGlyph('preferences-system-bluetooth', 0, true)}
  ${btGlyph('preferences-system-bluetooth-activated', 22, true)}
  ${btGlyph('preferences-system-bluetooth-inactive', 44, false)}
  ${btGlyph('preferences-system-bluetooth-battery', 66, true)}
  ${btGlyph('22-22-preferences-system-bluetooth', 88, true)}
  ${btGlyph('22-22-preferences-system-bluetooth-activated', 110, true)}
  ${btGlyph('22-22-preferences-system-bluetooth-inactive', 132, false)}
  ${btGlyph('network-bluetooth', 154, true)}
  ${btGlyph('network-bluetooth-activated', 176, true)}
  ${btGlyph('network-bluetooth-inactive', 198, false)}
  ${btGlyph('bluetooth-active', 220, true)}
  ${btGlyph('bluetooth-disabled', 242, false)}
</svg>
`;
}

function buildPlasmaNetworkSvg(): string {
  const wifi = (id: string, ox: number, bars: number) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="22" height="22" fill="none"/>
    <path d="M ${ox + 3.2} 8.4 A 11.2 11.2 0 0 1 ${ox + 18.8} 8.4" fill="none" stroke="${bars >= 3 ? 'url(#pnw-n)' : '#426B8A'}" stroke-opacity="${bars >= 3 ? '0.96' : '0.45'}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M ${ox + 6.0} 11.5 A 7.2 7.2 0 0 1 ${ox + 16.0} 11.5" fill="none" stroke="${bars >= 2 ? 'url(#pnw-n)' : '#426B8A'}" stroke-opacity="${bars >= 2 ? '0.96' : '0.45'}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M ${ox + 8.8} 14.5 A 3.4 3.4 0 0 1 ${ox + 13.2} 14.5" fill="none" stroke="${bars >= 1 ? 'url(#pnw-n)' : '#426B8A'}" stroke-opacity="${bars >= 1 ? '0.96' : '0.45'}" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="${ox + 11}" cy="17.8" r="1.6" fill="${bars >= 1 ? '#34FBA8' : '#527894'}"/>
  </g>`;

  const wired = (id: string, ox: number, active: boolean) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="22" height="22" fill="none"/>
    <rect x="${ox + 3.5}" y="4.5" width="15" height="11" rx="2.2" fill="#0E2236" fill-opacity="0.72" stroke="${active ? 'url(#pnw-n)' : '#527894'}" stroke-width="1.5"/>
    <path d="M ${ox + 7.5} 7.5 L ${ox + 7.5} 11.5 M ${ox + 11} 7.5 L ${ox + 11} 11.5 M ${ox + 14.5} 7.5 L ${ox + 14.5} 11.5 M ${ox + 8.5} 15.5 L ${ox + 8.5} 18.2 L ${ox + 13.5} 18.2 L ${ox + 13.5} 15.5" fill="none" stroke="${active ? 'url(#pnw-n)' : '#527894'}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;

  const bt = (id: string, ox: number, active: boolean) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="22" height="22" fill="none"/>
    ${active ? `<path d="M ${ox + 10.5} 3.5 L ${ox + 10.5} 18.5 M ${ox + 10.5} 3.5 L ${ox + 15.8} 7.6 L ${ox + 6.2} 14.4 M ${ox + 6.2} 7.6 L ${ox + 15.8} 14.4 L ${ox + 10.5} 18.5" fill="none" stroke="url(#pnw-n)" stroke-width="3.2" stroke-opacity="0.22" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
    <path d="M ${ox + 10.5} 3.5 L ${ox + 10.5} 18.5 M ${ox + 10.5} 3.5 L ${ox + 15.8} 7.6 L ${ox + 6.2} 14.4 M ${ox + 6.2} 7.6 L ${ox + 15.8} 14.4 L ${ox + 10.5} 18.5" fill="none" stroke="${active ? 'url(#pnw-n)' : '#5E98BA'}" stroke-opacity="${active ? '0.98' : '0.68'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    ${active ? `<circle cx="${ox + 17.5}" cy="11" r="1.4" fill="#34FBA8"/>` : `<line x1="${ox + 4}" y1="4" x2="${ox + 18}" y2="18" stroke="#5E98BA" stroke-opacity="0.72" stroke-width="1.3" stroke-linecap="round"/>`}
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 374 22" width="374" height="22">
  <defs>
    <linearGradient id="pnw-n" x1="8%" y1="92%" x2="92%" y2="8%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>
  ${wifi('network-wireless-connected-100', 0, 3)}
  ${wifi('network-wireless-connected-75', 22, 3)}
  ${wifi('network-wireless-connected-50', 44, 2)}
  ${wifi('network-wireless-connected-25', 66, 1)}
  ${wifi('network-wireless-connected-00', 88, 1)}
  ${wifi('network-wireless-available', 110, 3)}
  ${wifi('network-wireless-acquiring', 132, 2)}
  ${wifi('network-wireless-disconnected', 154, 0)}
  ${wifi('network-wireless-off', 176, 0)}
  ${wired('network-wired-activated', 198, true)}
  ${wired('network-wired', 220, true)}
  ${wired('network-wired-unavailable', 242, false)}
  ${bt('network-bluetooth', 264, true)}
  ${bt('network-bluetooth-activated', 286, true)}
  ${bt('network-bluetooth-inactive', 308, false)}
  ${bt('22-22-network-bluetooth-activated', 330, true)}
  ${bt('22-22-network-bluetooth-inactive', 352, false)}
</svg>
`;
}

/** Plasma 6 Analog Clock SVG (frosted translucent crystal dial with glowing electric blue→mint hands) */
function buildPlasmaClockSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 140" width="260" height="140">
  <defs>
    <linearGradient id="clk-n" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
    <radialGradient id="clk-g" cx="35%" cy="25%" r="70%">
      <stop offset="0%" stop-color="#9CD4FF" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#1B324A" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#0A1420" stop-opacity="0.82"/>
    </radialGradient>
  </defs>
  <g id="ClockFace">
    <circle cx="70" cy="70" r="60" fill="url(#clk-g)"/>
    <circle cx="70" cy="70" r="59" fill="none" stroke="url(#clk-n)" stroke-width="5" stroke-opacity="0.20"/>
    <circle cx="70" cy="70" r="59" fill="none" stroke="url(#clk-n)" stroke-width="2" stroke-opacity="0.95"/>
    <path d="M 70 18 L 70 26 M 70 114 L 70 122 M 18 70 L 26 70 M 114 70 L 122 70" stroke="url(#clk-n)" stroke-width="2.6" stroke-linecap="round"/>
  </g>
  <g id="HourHand">
    <rect x="150" y="34" width="4" height="36" rx="2" fill="url(#clk-n)"/>
  </g>
  <g id="MinuteHand">
    <rect x="172" y="20" width="3" height="50" rx="1.5" fill="#00DBFF"/>
  </g>
  <g id="SecondHand">
    <rect x="192" y="16" width="1.8" height="56" rx="0.9" fill="#34FBA8"/>
  </g>
  <g id="HandCenterScrew">
    <circle cx="218" cy="70" r="4.5" fill="#E6FCFF" stroke="url(#clk-n)" stroke-width="2"/>
  </g>
  <g id="Glass">
    <path d="M 24 48 C 38 20 102 20 116 48 C 88 38 52 40 24 52 Z" fill="#FFFFFF" fill-opacity="0.16"/>
  </g>
</svg>
`;
}

/** Plasma 6 Progress / Volume Bar Meter SVG */
function buildBarMeterSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40" width="120" height="40">
  <defs>
    <linearGradient id="bm-n" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>
  <rect id="bar-inactive-left" x="4" y="6" width="4" height="6" rx="3" fill="#2A4460" fill-opacity="0.55"/>
  <rect id="bar-inactive-center" x="8" y="6" width="24" height="6" fill="#2A4460" fill-opacity="0.55"/>
  <rect id="bar-inactive-right" x="32" y="6" width="4" height="6" rx="3" fill="#2A4460" fill-opacity="0.55"/>
  <rect id="bar-active-left" x="4" y="20" width="4" height="6" rx="3" fill="#1E82FF"/>
  <rect id="bar-active-center" x="8" y="20" width="24" height="6" fill="url(#bm-n)"/>
  <rect id="bar-active-right" x="32" y="20" width="4" height="6" rx="3" fill="#34FBA8"/>
</svg>
`;
}

/** 3. Kvantum Frosted Neon Style (.kvconfig + .svg) — Glowing Search Boxes, Controls, Menus, Scrollbars */
function buildKvantumConfig(): string {
  return `[%General]
author=Goshawk OS
comment=Goshawk Prism frosted translucent glass & electric blue-to-emerald neon Qt6/KDE widget style
x11drag=menubar_and_primary_toolbar
alt_mnemonic=true
left_tabs=false
attach_active_tab=true
mirror_doc_tabs=true
group_toolbar_buttons=false
toolbar_item_spacing=4
toolbar_interior_spacing=4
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
translucent_windows=true
blurring=true
popup_blurring=true
reduce_window_opacity=26
reduce_menu_opacity=14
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
layout_margin=3
scrollbar_in_view=true
transient_scrollbar=true
transient_groove=false
treelike_header=true
no_window_pattern=true
respect_DE=true
opaque=kscreenlocker,vlc,aegis,chromium,brave,steam,obs

[GeneralColors]
window.color=#0c1520
base.color=#091019
alt.base.color=#0e1926
button.color=#122133
light.color=#264766
mid.light.color=#1b334b
dark.color=#070d14
mid.color=#14263a
highlight.color=#0e7ee0
inactive.highlight.color=#1b3854
text.color=#b0eeff
window.text.color=#b0eeff
button.text.color=#b0eeff
disabled.text.color=#5e8aa8
tooltip.text.color=#a8ecff
highlight.text.color=#eefcff
link.color=#00dbff
link.visited.color=#34fba8
progress.indicator.text.color=#ffffff

[Hacks]
transparent_dolphin_view=false
transparent_pcmanfm_sidepane=true
transparent_pcmanfm_view=false
lxqtmainmenu_iconsize=22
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
middle_click_scroll=false

[Focus]
frame=false
interior=false

[PanelButtonCommand]
inherits=PanelButtonTool
frame=true
frame.element=button
frame.top=6
frame.bottom=6
frame.left=6
frame.right=6
frame.expansion=0
interior=true
interior.element=button
text.normal.color=#b0eeff
text.focus.color=#ffffff
text.press.color=#ffffff
text.toggle.color=#34fba8

[PanelButtonTool]
frame=true
frame.element=tbutton
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=tbutton
text.normal.color=#b0eeff
text.focus.color=#00dbff
text.press.color=#34fba8
text.toggle.color=#34fba8

[ToolbarButton]
inherits=PanelButtonTool

[DropDownButton]
inherits=PanelButtonCommand

[Toolbar]
frame=true
frame.element=toolbar
frame.top=2
frame.bottom=2
frame.left=2
frame.right=2
frame.expansion=0
interior=true
interior.element=toolbar
text.normal.color=#b0eeff

[MenuBar]
inherits=Toolbar

[MenuBarItem]
inherits=MenuItem

[LineEdit]
frame=true
frame.element=lineedit
frame.top=6
frame.bottom=6
frame.left=6
frame.right=6
frame.expansion=0
interior=true
interior.element=lineedit
text.margin.top=3
text.margin.bottom=3
text.margin.left=6
text.margin.right=6
text.normal.color=#b0eeff
text.focus.color=#ffffff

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
frame.top=8
frame.bottom=8
frame.left=8
frame.right=8
frame.expansion=0
interior=true
interior.element=menu
text.margin.top=4
text.margin.bottom=4
text.margin.left=4
text.margin.right=4
text.normal.color=#b0eeff

[MenuTitle]
frame=false
interior=true
interior.element=toolbar
text.normal.color=#00dbff

[MenuItem]
frame=true
frame.element=menuitem
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=menuitem
text.margin.top=3
text.margin.bottom=3
text.margin.left=8
text.margin.right=8
text.normal.color=#b0eeff
text.focus.color=#ffffff
text.press.color=#ffffff

[ItemView]
frame=true
frame.element=itemview
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=itemview
text.margin.top=2
text.margin.bottom=2
text.margin.left=5
text.margin.right=5
text.normal.color=#b0eeff
text.focus.color=#e8fbff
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
text.normal.color=#8fd4f0
text.focus.color=#00dbff

[ToolTip]
frame=true
frame.element=tooltip
frame.top=8
frame.bottom=8
frame.left=8
frame.right=8
frame.expansion=0
interior=true
interior.element=tooltip
text.normal.color=#a8ecff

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
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=tab
text.normal.color=#8fd4f0
text.focus.color=#b0eeff
text.toggle.color=#34fba8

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
text.normal.color=#92daf4
text.focus.color=#00dbff
`;
}

function buildKvantumSvg(): string {
  // CRITICAL KVANTUM ARCHITECTURE:
  // Kvantum ALWAYS looks up 8 frame pieces (`NAME-STATE-topleft`, `-top`, `-topright`, `-left`, `-right`,
  // `-bottomleft`, `-bottom`, `-bottomright`) plus a borderless center interior (`NAME-STATE`).
  // If any frame piece is missing, Kvantum falls back to built-in `default.svg` (thick grey 3D bevel)
  // and jams the monolithic interior inside it!
  // This helper emits all 9 exact mathematically-aligned pieces with ZERO grey fallback and ZERO inner box.
  const kv9 = (
    name: string,
    state: string,
    ox: number,
    oy: number,
    f: number,
    r: number,
    fill: string,
    fillOp: number,
    stroke: string,
    strokeOp: number,
    sw = 1.2,
    glowColor = '#1E82FF',
    glowOp = 0.0,
    iw = 20,
    ih = 20
  ): string => {
    const id = `${name}-${state}`;
    const rr = Math.min(r, f);
    const hasFill = fillOp > 0;
    const hasStroke = strokeOp > 0 && sw > 0;
    const hasGlow = glowOp > 0 && f >= 4;
    const glowD1 = Math.min(f, 3.2);
    const borderD1 = Math.min(f, sw);

    const tlPath =
      rr > 0
        ? `M ${ox + f} ${oy} L ${ox + rr} ${oy} A ${rr} ${rr} 0 0 0 ${ox} ${oy + rr} L ${ox} ${oy + f} L ${ox + f} ${oy + f} Z`
        : `M ${ox} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + f} L ${ox} ${oy + f} Z`;
    const trPath =
      rr > 0
        ? `M ${ox + f + iw} ${oy} L ${ox + f + iw + f - rr} ${oy} A ${rr} ${rr} 0 0 1 ${ox + f + iw + f} ${oy + rr} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw} ${oy + f} Z`
        : `M ${ox + f + iw} ${oy} L ${ox + f + iw + f} ${oy} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw} ${oy + f} Z`;
    const blPath =
      rr > 0
        ? `M ${ox} ${oy + f + ih} L ${ox} ${oy + f + ih + f - rr} A ${rr} ${rr} 0 0 0 ${ox + rr} ${oy + f + ih + f} L ${ox + f} ${oy + f + ih + f} L ${ox + f} ${oy + f + ih} Z`
        : `M ${ox} ${oy + f + ih} L ${ox + f} ${oy + f + ih} L ${ox + f} ${oy + f + ih + f} L ${ox} ${oy + f + ih + f} Z`;
    const brPath =
      rr > 0
        ? `M ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f - rr} A ${rr} ${rr} 0 0 1 ${ox + f + iw + f - rr} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih} Z`
        : `M ${ox + f + iw} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} Z`;

    const tlStroke = cornerBandPath('topleft', ox, oy, f, rr, 0, borderD1);
    const trStroke = cornerBandPath('topright', ox + f + iw, oy, f, rr, 0, borderD1);
    const blStroke = cornerBandPath('bottomleft', ox, oy + f + ih, f, rr, 0, borderD1);
    const brStroke = cornerBandPath('bottomright', ox + f + iw, oy + f + ih, f, rr, 0, borderD1);

    const tlGlow = cornerBandPath('topleft', ox, oy, f, rr, 1.0, glowD1);
    const trGlow = cornerBandPath('topright', ox + f + iw, oy, f, rr, 1.0, glowD1);
    const blGlow = cornerBandPath('bottomleft', ox, oy + f + ih, f, rr, 1.0, glowD1);
    const brGlow = cornerBandPath('bottomright', ox + f + iw, oy + f + ih, f, rr, 1.0, glowD1);

    return `
  <g id="${id}-topleft">
    <rect x="${ox}" y="${oy}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${tlPath}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasGlow ? `<path d="${tlGlow}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<path d="${tlStroke}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-top">
    <rect x="${ox + f}" y="${oy}" width="${iw}" height="${f}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasGlow ? `<rect x="${ox + f}" y="${oy + 1}" width="${iw}" height="2.2" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<rect x="${ox + f}" y="${oy}" width="${iw}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-topright">
    <rect x="${ox + f + iw}" y="${oy}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${trPath}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasGlow ? `<path d="${trGlow}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<path d="${trStroke}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-left">
    <rect x="${ox}" y="${oy + f}" width="${f}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasGlow ? `<rect x="${ox + 1}" y="${oy + f}" width="2.2" height="${ih}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<rect x="${ox}" y="${oy + f}" width="${sw}" height="${ih}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <rect id="${id}" x="${ox + f}" y="${oy + f}" width="${iw}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
  <g id="${id}-right">
    <rect x="${ox + f + iw}" y="${oy + f}" width="${f}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasGlow ? `<rect x="${ox + f + iw + f - 3.2}" y="${oy + f}" width="2.2" height="${ih}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<rect x="${ox + f + iw + f - sw}" y="${oy + f}" width="${sw}" height="${ih}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottomleft">
    <rect x="${ox}" y="${oy + f + ih}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${blPath}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasGlow ? `<path d="${blGlow}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<path d="${blStroke}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottom">
    <rect x="${ox + f}" y="${oy + f + ih}" width="${iw}" height="${f}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasGlow ? `<rect x="${ox + f}" y="${oy + f + ih + f - 3.2}" width="${iw}" height="2.2" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<rect x="${ox + f}" y="${oy + f + ih + f - sw}" width="${iw}" height="${sw}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>
  <g id="${id}-bottomright">
    <rect x="${ox + f + iw}" y="${oy + f + ih}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${brPath}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasGlow ? `<path d="${brGlow}" fill="${glowColor}" fill-opacity="${glowOp}"/>` : ''}
    ${hasStroke ? `<path d="${brStroke}" fill="${stroke}" fill-opacity="${strokeOp}"/>` : ''}
  </g>`;
  };

  /** Bottom-edge-only 9-slice for seamless toolbars & table column headers */
  const kvBar9 = (
    name: string,
    state: string,
    ox: number,
    oy: number,
    fill: string,
    fillOp: number,
    bottomStroke: string,
    bottomOp: number
  ): string => {
    const id = `${name}-${state}`;
    const f = 2;
    const iw = 24;
    const ih = 20;
    return `
  <rect id="${id}-topleft" x="${ox}" y="${oy}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${id}-top" x="${ox + f}" y="${oy}" width="${iw}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${id}-topright" x="${ox + f + iw}" y="${oy}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${id}-left" x="${ox}" y="${oy + f}" width="${f}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${id}" x="${ox + f}" y="${oy + f}" width="${iw}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${id}-right" x="${ox + f + iw}" y="${oy + f}" width="${f}" height="${ih}" fill="${fill}" fill-opacity="${fillOp}"/>
  <g id="${id}-bottomleft">
    <rect x="${ox}" y="${oy + f + ih}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    <rect x="${ox}" y="${oy + f + ih + 1}" width="${f}" height="1" fill="${bottomStroke}" fill-opacity="${bottomOp}"/>
  </g>
  <g id="${id}-bottom">
    <rect x="${ox + f}" y="${oy + f + ih}" width="${iw}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    <rect x="${ox + f}" y="${oy + f + ih + 1}" width="${iw}" height="1" fill="${bottomStroke}" fill-opacity="${bottomOp}"/>
  </g>
  <g id="${id}-bottomright">
    <rect x="${ox + f + iw}" y="${oy + f + ih}" width="${f}" height="${f}" fill="${fill}" fill-opacity="${fillOp}"/>
    <rect x="${ox + f + iw}" y="${oy + f + ih + 1}" width="${f}" height="1" fill="${bottomStroke}" fill-opacity="${bottomOp}"/>
  </g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="580" viewBox="0 0 420 580">
  <defs>
    <linearGradient id="kv-neon-v" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#34FBA8"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#1E82FF"/>
    </linearGradient>
    <linearGradient id="kv-neon-h" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>

  <!-- Row 0 (y=4): Frosted window canvas, seamless toolbar & table headers -->
  <rect id="window-normal" x="4" y="4" width="32" height="32" fill="#0B1522" fill-opacity="0.88"/>
  <rect id="window-translucent" x="40" y="4" width="32" height="32" fill="#0A1420" fill-opacity="0.76"/>
  ${kvBar9('toolbar', 'normal', 80, 4, '#0B1522', 0.86, '#2CA8DF', 0.24)}
  ${kvBar9('header', 'normal', 120, 4, '#0D1A29', 0.90, '#24587A', 0.50)}
  ${kvBar9('header', 'focused', 160, 4, '#12243A', 0.92, '#00DBFF', 0.85)}
  ${kvBar9('header', 'pressed', 200, 4, '#10345B', 0.94, '#34FBA8', 0.90)}
  ${kv9('frame', 'normal', 248, 4, 4, 3, '#08121E', 0.0, '#1E82FF', 0.58, 1.1, '#1E82FF', 0.14)}
  ${kv9('frame', 'focused', 288, 4, 4, 3, '#08121E', 0.0, '#00C8FF', 0.85, 1.1, '#1E82FF', 0.22)}
  ${kv9('frame', 'disabled', 328, 4, 4, 3, '#08121E', 0.0, '#1C4D72', 0.38, 1.0)}

  <!-- Row 1 (y=48): Search Boxes & LineEdits (SINGLE crisp electric-blue neon border, ZERO grey frame, ZERO inner box) -->
  ${kv9('lineedit', 'normal', 4, 48, 6, 5, '#07111E', 0.90, '#1E96FF', 0.88, 1.2, '#1E82FF', 0.24)}
  ${kv9('lineedit', 'focused', 48, 48, 6, 5, '#091626', 0.95, '#00DBFF', 1.0, 1.35, '#00B4FF', 0.38)}
  ${kv9('lineedit', 'disabled', 92, 48, 6, 5, '#08111B', 0.65, '#1D527A', 0.48, 1.0)}

  <!-- Row 2 (y=96): Dolphin Sidebar & List ItemView Selection (SINGLE electric-blue neon border, ZERO inner box) -->
  ${kv9('itemview', 'normal', 4, 96, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}
  ${kv9('itemview', 'focused', 44, 96, 5, 4, '#0D335B', 0.42, '#00C8FF', 0.78, 1.15, '#1E82FF', 0.20)}
  ${kv9('itemview', 'toggled', 84, 96, 5, 4, '#0B3E78', 0.56, '#00DBFF', 0.96, 1.3, '#1E82FF', 0.34)}
  ${kv9('itemview', 'pressed', 124, 96, 5, 4, '#0E5098', 0.68, '#00ECFF', 1.0, 1.35, '#00C8FF', 0.38)}
  ${kv9('itemview', 'disabled', 164, 96, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}

  <!-- Row 3 (y=144): Right-Click Popup Menus, MenuItems & Tooltips — exact match to hover tooltip box (frosted dark glass + crisp electric-blue neon border, ZERO grey border!) -->
  ${kv9('menu', 'normal', 4, 144, 8, 8, '#091320', 0.88, '#00C8FF', 0.92, 1.2, '#1E82FF', 0.28)}
  ${kv9('menu', 'shadow', 48, 144, 8, 8, '#091320', 0.88, '#00C8FF', 0.92, 1.2, '#1E82FF', 0.28)}
  ${kv9('tooltip', 'normal', 92, 144, 8, 8, '#091320', 0.88, '#00C8FF', 0.92, 1.2, '#1E82FF', 0.28)}
  ${kv9('tooltip', 'shadow', 136, 144, 8, 8, '#091320', 0.88, '#00C8FF', 0.92, 1.2, '#1E82FF', 0.28)}
  ${kv9('menuitem', 'normal', 180, 144, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}
  ${kv9('menuitem', 'focused', 216, 144, 5, 4, '#0B4280', 0.62, '#00DBFF', 0.95, 1.25, '#1E82FF', 0.30)}
  ${kv9('menuitem', 'pressed', 252, 144, 5, 4, '#0E56A4', 0.76, '#34FBA8', 0.95, 1.3, '#00DBFF', 0.34)}
  ${kv9('menuitem', 'toggled', 288, 144, 5, 4, '#0B3E78', 0.52, '#00C8FF', 0.85, 1.2, '#1E82FF', 0.24)}
  ${kv9('menuitem', 'disabled', 324, 144, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}

  <!-- Row 4 (y=198): Frosted Neon Pushbuttons -->
  ${kv9('button', 'normal', 4, 198, 6, 5, '#102236', 0.84, '#1E96FF', 0.72, 1.15, '#1E82FF', 0.18)}
  ${kv9('button', 'focused', 48, 198, 6, 5, '#15304D', 0.92, '#00DBFF', 0.96, 1.25, '#00B4FF', 0.30)}
  ${kv9('button', 'pressed', 92, 198, 6, 5, '#0E5AC0', 0.92, '#34FBA8', 0.96, 1.3, '#00DBFF', 0.34)}
  ${kv9('button', 'toggled', 136, 198, 6, 5, '#0D447C', 0.78, '#00DBFF', 0.92, 1.25, '#1E82FF', 0.28)}
  ${kv9('button', 'disabled', 180, 198, 6, 5, '#0D1A28', 0.56, '#1D4D70', 0.40, 1.0)}

  <!-- Row 5 (y=248): Toolbar Icon Buttons -->
  ${kv9('tbutton', 'normal', 4, 248, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}
  ${kv9('tbutton', 'focused', 44, 248, 5, 4, '#0D335B', 0.48, '#00C8FF', 0.82, 1.15, '#1E82FF', 0.20)}
  ${kv9('tbutton', 'pressed', 84, 248, 5, 4, '#0E4F96', 0.68, '#34FBA8', 0.90, 1.2, '#00DBFF', 0.28)}
  ${kv9('tbutton', 'toggled', 124, 248, 5, 4, '#0B3E78', 0.54, '#00DBFF', 0.90, 1.2, '#1E82FF', 0.24)}
  ${kv9('tbutton', 'disabled', 164, 248, 5, 4, '#091320', 0.0, '#00C8FF', 0.0, 1.0)}

  <!-- Row 6 (y=296): Tabs -->
  ${kv9('tab', 'normal', 4, 296, 5, 4, '#0C1826', 0.76, '#1F567C', 0.52, 1.0)}
  ${kv9('tab', 'focused', 44, 296, 5, 4, '#11253C', 0.86, '#00C8FF', 0.82, 1.15, '#1E82FF', 0.20)}
  ${kv9('tab', 'toggled', 84, 296, 5, 4, '#112B48', 0.94, '#00DBFF', 0.96, 1.25, '#1E82FF', 0.30)}
  ${kv9('tab', 'disabled', 124, 296, 5, 4, '#0A1420', 0.52, '#1A4260', 0.36, 1.0)}

  <!-- Row 7 (y=346): Scrollbar Pill Slider, Track Grooves & Progress Bars (all 9-sliced) -->
  ${kv9('slider', 'normal', 4, 346, 4, 4, '#00C8FF', 0.52, '#00DBFF', 0.60, 0.8, '#1E82FF', 0.0, 12, 20)}
  ${kv9('slider', 'focused', 36, 346, 4, 4, '#00DBFF', 0.86, '#34FBA8', 0.88, 0.9, '#00DBFF', 0.0, 12, 20)}
  ${kv9('slider', 'pressed', 68, 346, 4, 4, '#34FBA8', 0.92, '#E4FFFF', 0.90, 0.9, '#00DBFF', 0.0, 12, 20)}
  ${kv9('groove', 'normal', 104, 346, 2, 2, '#172A3E', 0.92, '#1E6496', 0.55, 0.8, '#1E82FF', 0.0, 20, 6)}
  ${kv9('groove', 'focused', 140, 346, 2, 2, '#00C8FF', 0.88, '#34FBA8', 0.85, 0.8, '#1E82FF', 0.0, 20, 6)}
  ${kv9('pgroove', 'normal', 180, 346, 3, 2, '#091523', 0.92, '#1E82FF', 0.72, 1.0, '#1E82FF', 0.0, 24, 10)}
  ${kv9('pfill', 'normal', 220, 346, 3, 2, '#00C8FF', 0.92, '#34FBA8', 0.90, 0.9, '#1E82FF', 0.0, 24, 10)}

  <!-- Row 8 (y=404): Slider Knobs, Checkboxes & Radio Buttons -->
  <g id="knob-normal">
    <circle cx="18" cy="418" r="7" fill="#0D2034" stroke="#00DBFF" stroke-width="1.6"/>
    <circle cx="18" cy="418" r="2.6" fill="#34FBA8"/>
  </g>
  <g id="knob-focused">
    <circle cx="42" cy="418" r="7.2" fill="#11314F" stroke="#34FBA8" stroke-width="1.8"/>
    <circle cx="42" cy="418" r="3.0" fill="#E8FFFF"/>
  </g>
  <g id="checkbox-normal">
    <rect x="64.6" y="410.6" width="14.8" height="14.8" rx="3" fill="#08121E" stroke="#1E96FF" stroke-opacity="0.88" stroke-width="1.2"/>
  </g>
  <g id="checkbox-focused">
    <rect x="88.6" y="410.6" width="14.8" height="14.8" rx="3" fill="#0C2136" stroke="#00DBFF" stroke-width="1.3"/>
  </g>
  <g id="checkbox-toggled">
    <rect x="112.6" y="410.6" width="14.8" height="14.8" rx="3" fill="#0E6AD4" stroke="#00DBFF" stroke-width="1.3"/>
    <path d="M 116.2 418.2 L 119.0 421.0 L 124.2 415.2" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g id="radio-normal">
    <circle cx="144" cy="418" r="7.2" fill="#08121E" stroke="#1E96FF" stroke-opacity="0.88" stroke-width="1.2"/>
  </g>
  <g id="radio-focused">
    <circle cx="166" cy="418" r="7.2" fill="#0C2136" stroke="#00DBFF" stroke-width="1.3"/>
  </g>
  <g id="radio-toggled">
    <circle cx="188" cy="418" r="7.2" fill="#0E6AD4" stroke="#00DBFF" stroke-width="1.3"/>
    <circle cx="188" cy="418" r="3.0" fill="#FFFFFF"/>
  </g>
</svg>
`;
}

/** 4. Custom Aurorae Window Decoration (Proven ApexOSDark [Layout] + full 4-side electric blue→mint neon border!) */
function buildAuroraeMetadata(): string {
  return JSON.stringify(
    {
      KPlugin: {
        Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
        Category: 'Window Decorations',
        Description: 'Frosted translucent glass titlebar and full-perimeter electric blue-to-emerald neon window borders.',
        EnabledByDefault: true,
        Id: THEME_NAME,
        License: 'GPL-3.0-or-later',
        Name: 'Goshawk Prism',
        Version: '1.1',
        Website: 'https://goshawk-os.com',
      },
    },
    null,
    2
  );
}

function buildAuroraeMetadataDesktop(): string {
  return `[Desktop Entry]
Name=Goshawk Prism
Comment=Frosted translucent dark glass titlebar with continuous electric blue-to-emerald neon window border
Encoding=UTF-8
X-KDE-PluginInfo-Author=Goshawk OS
X-KDE-PluginInfo-Email=hello@goshawk-os.com
X-KDE-PluginInfo-Name=${THEME_NAME}
X-KDE-PluginInfo-Version=1.1
X-KDE-PluginInfo-License=GPL-3.0-or-later
`;
}

function buildAuroraeRc(): string {
  // CRITICAL: Aurorae requires [General] for colors/alignment and [Layout] for all borders/buttons/padding!
  // Shadow=true + Padding*=16 gives active windows a genuine 16px translucent background neon glow around all 4 sides
  // without affecting window snapping or button placement (TitleEdgeTop=5 + TitleHeight=28 + TitleEdgeBottom=5 = 38px,
  // ButtonMarginTop=0 keeps 28x28 neon buttons centered cleanly inside the corner).
  return `[General]
TitleAlignment=Left
TitleVerticalAlignment=Center
ActiveTextColor=126,238,255
InactiveTextColor=116,168,196
UseTextShadow=false
Animation=0
Shadow=true

[Layout]
BorderLeft=2
BorderRight=2
BorderBottom=2
BorderTop=0
BorderLeftMaximized=0
BorderRightMaximized=0
BorderBottomMaximized=0
BorderTopMaximized=0
TitleEdgeTop=5
TitleEdgeBottom=5
TitleEdgeLeft=12
TitleEdgeRight=8
TitleEdgeTopMaximized=5
TitleEdgeBottomMaximized=5
TitleEdgeLeftMaximized=10
TitleEdgeRightMaximized=8
TitleBorderLeft=0
TitleBorderRight=0
TitleHeight=28
ButtonWidth=28
ButtonHeight=28
ButtonSpacing=4
ButtonMarginTop=0
ExplicitButtonSpacer=4
PaddingTop=16
PaddingBottom=16
PaddingLeft=16
PaddingRight=16
`;
}

function buildAuroraeDecorationSvg(): string {
  // Exact 9-slice Aurorae geometry with 16px outer background neon glow (Padding*=16) + 39px seamless titlebar +
  // 2px crisp continuous electric blue→cyan→emerald neon tube on ALL 4 SIDES.
  // Outer glow gradients match to the exact hex color at every corner join so zero seam or banding ever appears.
  // KWin blur mask covers ONLY the rounded glass titlebar (never blurs a rectangle behind the outer glow!).
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 320" width="360" height="320">
  <defs>
    <!-- Crisp 2px neon perimeter tube gradients -->
    <linearGradient id="au-h" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>

    <!-- Active window 16px outer background neon glow gradients (mathematically matched at all 4 corner joins) -->
    <linearGradient id="glow-t" x1="0" y1="10" x2="0" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#00D8FF" stop-opacity="0"/>
      <stop offset="35%" stop-color="#00D8FF" stop-opacity="0.06"/>
      <stop offset="68%" stop-color="#00D8FF" stop-opacity="0.20"/>
      <stop offset="88%" stop-color="#00E2FF" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#00ECFF" stop-opacity="0.62"/>
    </linearGradient>
    <linearGradient id="glow-b" x1="0" y1="106" x2="0" y2="122" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#00ECFF" stop-opacity="0.62"/>
      <stop offset="12%" stop-color="#00E2FF" stop-opacity="0.42"/>
      <stop offset="32%" stop-color="#00D8FF" stop-opacity="0.20"/>
      <stop offset="65%" stop-color="#00D8FF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#00D8FF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="glow-l" x1="10" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E82FF" stop-opacity="0"/>
      <stop offset="35%" stop-color="#1E82FF" stop-opacity="0.08"/>
      <stop offset="68%" stop-color="#1E82FF" stop-opacity="0.24"/>
      <stop offset="88%" stop-color="#1E96FF" stop-opacity="0.46"/>
      <stop offset="100%" stop-color="#1EAEFF" stop-opacity="0.66"/>
    </linearGradient>
    <linearGradient id="glow-r" x1="86" y1="0" x2="102" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#34FBA8" stop-opacity="0.66"/>
      <stop offset="12%" stop-color="#2AF4B4" stop-opacity="0.46"/>
      <stop offset="32%" stop-color="#20E8BE" stop-opacity="0.24"/>
      <stop offset="65%" stop-color="#1AE0C4" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#1AE0C4" stop-opacity="0"/>
    </linearGradient>

    <!-- Corner radial glows matching exact 10px rounded top corners (r=10..26) & crisp bottom corners (r=0..16) -->
    <radialGradient id="glow-tl" cx="36" cy="36" r="26" gradientUnits="userSpaceOnUse">
      <stop offset="38.5%" stop-color="#1EAEFF" stop-opacity="0.64"/>
      <stop offset="48%" stop-color="#1E96FF" stop-opacity="0.44"/>
      <stop offset="64%" stop-color="#1E88FF" stop-opacity="0.20"/>
      <stop offset="82%" stop-color="#1E82FF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-tr" cx="76" cy="36" r="26" gradientUnits="userSpaceOnUse">
      <stop offset="38.5%" stop-color="#34FBA8" stop-opacity="0.64"/>
      <stop offset="48%" stop-color="#2AF4B4" stop-opacity="0.44"/>
      <stop offset="64%" stop-color="#20E8BE" stop-opacity="0.20"/>
      <stop offset="82%" stop-color="#1AE0C4" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#1AE0C4" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-bl" cx="26" cy="106" r="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1EAEFF" stop-opacity="0.64"/>
      <stop offset="18%" stop-color="#1E96FF" stop-opacity="0.42"/>
      <stop offset="42%" stop-color="#1E88FF" stop-opacity="0.20"/>
      <stop offset="70%" stop-color="#1E82FF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-br" cx="86" cy="106" r="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#34FBA8" stop-opacity="0.64"/>
      <stop offset="18%" stop-color="#2AF4B4" stop-opacity="0.42"/>
      <stop offset="42%" stop-color="#20E8BE" stop-opacity="0.20"/>
      <stop offset="70%" stop-color="#1AE0C4" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#1AE0C4" stop-opacity="0"/>
    </radialGradient>

    <!-- Subtle dark ambient shadow for inactive windows (exact same 16px padding so windows never shift on focus) -->
    <linearGradient id="sh-t" x1="0" y1="10" x2="0" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="65%" stop-color="#000000" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
    </linearGradient>
    <linearGradient id="sh-b" x1="0" y1="106" x2="0" y2="122" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.38"/>
      <stop offset="40%" stop-color="#000000" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="sh-l" x1="130" y1="0" x2="146" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="65%" stop-color="#000000" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
    </linearGradient>
    <linearGradient id="sh-r" x1="206" y1="0" x2="222" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.34"/>
      <stop offset="35%" stop-color="#000000" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="sh-tl" cx="156" cy="36" r="26" gradientUnits="userSpaceOnUse">
      <stop offset="38.5%" stop-color="#000000" stop-opacity="0.34"/>
      <stop offset="68%" stop-color="#000000" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sh-tr" cx="196" cy="36" r="26" gradientUnits="userSpaceOnUse">
      <stop offset="38.5%" stop-color="#000000" stop-opacity="0.34"/>
      <stop offset="68%" stop-color="#000000" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sh-bl" cx="146" cy="106" r="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.36"/>
      <stop offset="45%" stop-color="#000000" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sh-br" cx="206" cy="106" r="16" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.36"/>
      <stop offset="45%" stop-color="#000000" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Active Window Frame: 16px Translucent Background Neon Glow + 39px Seamless Glass Titlebar + 2px Crisp Neon Border -->
  <!-- Grid: x = 10..36 (26px left), 36..76 (40px center), 76..102 (26px right); y = 10..65 (55px top), 65..96 (31px mid), 96..122 (26px bot) -->
  <g id="decoration-topleft">
    <rect x="10" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <!-- Outer corner radial neon bloom + left vertical continuation -->
    <path d="M 10 10 L 36 10 L 36 26 A 10 10 0 0 0 26 36 L 10 36 Z" fill="url(#glow-tl)"/>
    <rect x="10" y="36" width="16" height="29" fill="url(#glow-l)"/>
    <!-- Rounded frosted dark glass corner + crisp 2px electric-blue border -->
    <path d="M 36 26 A 10 10 0 0 0 26 36 L 26 65 L 36 65 Z" fill="#0B1522" fill-opacity="0.86"/>
    <path d="M 36 26 A 10 10 0 0 0 26 36 L 26 65 L 28 65 L 28 36 A 8 8 0 0 1 36 28 Z" fill="#1E82FF" fill-opacity="0.98"/>
  </g>
  <g id="decoration-top">
    <rect x="36" y="10" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <!-- Outer upward background neon bloom + color-matched inner aura -->
    <rect x="36" y="10" width="40" height="16" fill="url(#glow-t)"/>
    <rect x="36" y="21" width="40" height="5" fill="url(#au-h)" fill-opacity="0.22"/>
    <rect x="36" y="24" width="40" height="2" fill="url(#au-h)" fill-opacity="0.42"/>
    <!-- Seamless 39px glass titlebar + crisp 2px neon top tube -->
    <rect x="36" y="26" width="40" height="39" fill="#0B1522" fill-opacity="0.86"/>
    <rect x="36" y="26" width="40" height="2" fill="url(#au-h)" fill-opacity="0.98"/>
  </g>
  <g id="decoration-topright">
    <rect x="76" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <!-- Outer corner radial neon bloom + right vertical continuation -->
    <path d="M 76 10 L 102 10 L 102 36 L 86 36 A 10 10 0 0 0 76 26 Z" fill="url(#glow-tr)"/>
    <rect x="86" y="36" width="16" height="29" fill="url(#glow-r)"/>
    <!-- Rounded frosted dark glass corner + crisp 2px emerald-mint border -->
    <path d="M 76 26 A 10 10 0 0 1 86 36 L 86 65 L 76 65 Z" fill="#0B1522" fill-opacity="0.86"/>
    <path d="M 76 26 A 10 10 0 0 1 86 36 L 86 65 L 84 65 L 84 36 A 8 8 0 0 0 76 28 Z" fill="#34FBA8" fill-opacity="0.98"/>
  </g>
  <g id="decoration-left">
    <rect x="10" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="10" y="65" width="16" height="31" fill="url(#glow-l)"/>
    <rect x="26" y="65" width="2" height="31" fill="#1E82FF" fill-opacity="0.96"/>
  </g>
  <rect id="decoration-center" x="36" y="65" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <g id="decoration-right">
    <rect x="76" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="86" y="65" width="16" height="31" fill="url(#glow-r)"/>
    <rect x="84" y="65" width="2" height="31" fill="#34FBA8" fill-opacity="0.96"/>
  </g>
  <g id="decoration-bottomleft">
    <rect x="10" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="10" y="96" width="16" height="10" fill="url(#glow-l)"/>
    <rect x="10" y="106" width="16" height="16" fill="url(#glow-bl)"/>
    <rect x="26" y="106" width="10" height="16" fill="url(#glow-b)"/>
    <rect x="26" y="106" width="10" height="5" fill="#1E82FF" fill-opacity="0.22"/>
    <rect x="26" y="106" width="10" height="2" fill="#1E82FF" fill-opacity="0.42"/>
    <path d="M 26 96 L 28 96 L 28 104 L 36 104 L 36 106 L 26 106 Z" fill="#1E82FF" fill-opacity="0.96"/>
  </g>
  <g id="decoration-bottom">
    <rect x="36" y="96" width="40" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="36" y="106" width="40" height="16" fill="url(#glow-b)"/>
    <rect x="36" y="106" width="40" height="5" fill="url(#au-h)" fill-opacity="0.22"/>
    <rect x="36" y="106" width="40" height="2" fill="url(#au-h)" fill-opacity="0.42"/>
    <rect x="36" y="104" width="40" height="2" fill="url(#au-h)" fill-opacity="0.96"/>
  </g>
  <g id="decoration-bottomright">
    <rect x="76" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="86" y="96" width="16" height="10" fill="url(#glow-r)"/>
    <rect x="86" y="106" width="16" height="16" fill="url(#glow-br)"/>
    <rect x="76" y="106" width="10" height="16" fill="url(#glow-b)"/>
    <rect x="76" y="106" width="10" height="5" fill="#34FBA8" fill-opacity="0.22"/>
    <rect x="76" y="106" width="10" height="2" fill="#34FBA8" fill-opacity="0.42"/>
    <path d="M 84 96 L 86 96 L 86 106 L 76 106 L 76 104 L 84 104 Z" fill="#34FBA8" fill-opacity="0.96"/>
  </g>

  <!-- Inactive Window Frame: Calm Dark Shadow (same 16px padding) + Subtle Frosted Steel-Cyan 2px Border -->
  <!-- Grid: x = 130..156 (26), 156..196 (40), 196..222 (26); y = 10..65 (55), 65..96 (31), 96..122 (26) -->
  <g id="decoration-inactive-topleft">
    <rect x="130" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 130 10 L 156 10 L 156 26 A 10 10 0 0 0 146 36 L 130 36 Z" fill="url(#sh-tl)"/>
    <rect x="130" y="36" width="16" height="29" fill="url(#sh-l)"/>
    <path d="M 156 26 A 10 10 0 0 0 146 36 L 146 65 L 156 65 Z" fill="#0A131E" fill-opacity="0.78"/>
    <path d="M 156 26 A 10 10 0 0 0 146 36 L 146 65 L 148 65 L 148 36 A 8 8 0 0 1 156 28 Z" fill="#2A6C96" fill-opacity="0.58"/>
  </g>
  <g id="decoration-inactive-top">
    <rect x="156" y="10" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="156" y="10" width="40" height="16" fill="url(#sh-t)"/>
    <rect x="156" y="26" width="40" height="39" fill="#0A131E" fill-opacity="0.78"/>
    <rect x="156" y="26" width="40" height="2" fill="#2A6C96" fill-opacity="0.58"/>
  </g>
  <g id="decoration-inactive-topright">
    <rect x="196" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 196 10 L 222 10 L 222 36 L 206 36 A 10 10 0 0 0 196 26 Z" fill="url(#sh-tr)"/>
    <rect x="206" y="36" width="16" height="29" fill="url(#sh-r)"/>
    <path d="M 196 26 A 10 10 0 0 1 206 36 L 206 65 L 196 65 Z" fill="#0A131E" fill-opacity="0.78"/>
    <path d="M 196 26 A 10 10 0 0 1 206 36 L 206 65 L 204 65 L 204 36 A 8 8 0 0 0 196 28 Z" fill="#2A6C96" fill-opacity="0.58"/>
  </g>
  <g id="decoration-inactive-left">
    <rect x="130" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="130" y="65" width="16" height="31" fill="url(#sh-l)"/>
    <rect x="146" y="65" width="2" height="31" fill="#2A6C96" fill-opacity="0.52"/>
  </g>
  <rect id="decoration-inactive-center" x="156" y="65" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <g id="decoration-inactive-right">
    <rect x="196" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="206" y="65" width="16" height="31" fill="url(#sh-r)"/>
    <rect x="204" y="65" width="2" height="31" fill="#2A6C96" fill-opacity="0.52"/>
  </g>
  <g id="decoration-inactive-bottomleft">
    <rect x="130" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="130" y="96" width="16" height="10" fill="url(#sh-l)"/>
    <rect x="130" y="106" width="16" height="16" fill="url(#sh-bl)"/>
    <rect x="146" y="106" width="10" height="16" fill="url(#sh-b)"/>
    <path d="M 146 96 L 148 96 L 148 104 L 156 104 L 156 106 L 146 106 Z" fill="#2A6C96" fill-opacity="0.52"/>
  </g>
  <g id="decoration-inactive-bottom">
    <rect x="156" y="96" width="40" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="156" y="106" width="40" height="16" fill="url(#sh-b)"/>
    <rect x="156" y="104" width="40" height="2" fill="#2A6C96" fill-opacity="0.52"/>
  </g>
  <g id="decoration-inactive-bottomright">
    <rect x="196" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="206" y="96" width="16" height="10" fill="url(#sh-r)"/>
    <rect x="206" y="106" width="16" height="16" fill="url(#sh-br)"/>
    <rect x="196" y="106" width="10" height="16" fill="url(#sh-b)"/>
    <path d="M 204 96 L 206 96 L 206 106 L 196 106 L 196 104 L 204 104 Z" fill="#2A6C96" fill-opacity="0.52"/>
  </g>

  <!-- Maximized Frame (Flush 39px square titlebar, zero padding + clean 2px neon accent along top edge) -->
  <g id="decoration-maximized-center">
    <rect x="256" y="10" width="40" height="39" fill="#0B1522" fill-opacity="0.90"/>
    <rect x="256" y="10" width="40" height="2" fill="url(#au-h)" fill-opacity="0.98"/>
  </g>
  <g id="decoration-maximized-inactive-center">
    <rect x="256" y="58" width="40" height="39" fill="#0A131E" fill-opacity="0.82"/>
    <rect x="256" y="58" width="40" height="2" fill="#2A6C96" fill-opacity="0.55"/>
  </g>

  <!-- Exact Matching 10px Rounded KWin Blur Mask (blurs ONLY the glass titlebar — NEVER blurs the 16px outer neon glow!) -->
  <g id="mask-topleft">
    <rect x="10" y="150" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 36 166 A 10 10 0 0 0 26 176 L 26 205 L 36 205 Z" fill="#000000"/>
  </g>
  <g id="mask-top">
    <rect x="36" y="150" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="36" y="166" width="40" height="39" fill="#000000"/>
  </g>
  <g id="mask-topright">
    <rect x="76" y="150" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 76 166 A 10 10 0 0 1 86 176 L 86 205 L 76 205 Z" fill="#000000"/>
  </g>
  <rect id="mask-left" x="10" y="205" width="26" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-center" x="36" y="205" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-right" x="76" y="205" width="26" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottomleft" x="10" y="236" width="26" height="26" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottom" x="36" y="236" width="40" height="26" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottomright" x="76" y="236" width="26" height="26" fill="#000000" fill-opacity="0"/>

  <!-- CRITICAL: Stretch borders smoothly without tiling seams or stripes -->
  <rect id="hint-stretch-borders" x="256" y="150" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

interface AuroraeButtonStyle {
  neonStart: string;
  neonEnd: string;
  activeFill: string;
  activeGlyph: string;
  hoverFill: string;
  hoverFillOp: number;
  hoverRing: string;
}

function buildAuroraeButtonSvg(
  drawGlyph: (ox: number, stroke: string, strokeOp: number, strokeW?: number) => string,
  style: AuroraeButtonStyle
): string {
  // Explicit 28x28 button coordinates (NO transform="translate") matching ButtonWidth=28, ButtonHeight=28 in [Layout].
  // Vivid multi-layer frosted-glass + glowing neon perimeter at rest, intensifying on hover & press.
  const activeSlot = (id: string, ox: number) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="28" height="28" fill="none"/>
    <rect x="${ox + 2.5}" y="2.5" width="23" height="23" rx="6.5" fill="none" stroke="url(#ab-neon)" stroke-opacity="0.30" stroke-width="3.2"/>
    <rect x="${ox + 2.5}" y="2.5" width="23" height="23" rx="6.5" fill="${style.activeFill}" fill-opacity="0.62" stroke="url(#ab-neon)" stroke-opacity="0.98" stroke-width="1.45"/>
    <line x1="${ox + 7}" y1="3.9" x2="${ox + 21}" y2="3.9" stroke="#FFFFFF" stroke-opacity="0.30" stroke-width="0.9" stroke-linecap="round"/>
    ${drawGlyph(ox, style.neonEnd, 0.34, 3.0)}
    ${drawGlyph(ox, style.activeGlyph, 1.0, 1.65)}
  </g>`;

  const hoverSlot = (id: string, ox: number, fillOp: number, ring: string) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="28" height="28" fill="none"/>
    <rect x="${ox + 2.5}" y="2.5" width="23" height="23" rx="6.5" fill="none" stroke="${ring}" stroke-opacity="0.44" stroke-width="3.6"/>
    <rect x="${ox + 2.5}" y="2.5" width="23" height="23" rx="6.5" fill="${style.hoverFill}" fill-opacity="${fillOp}" stroke="${ring}" stroke-opacity="1" stroke-width="1.6"/>
    <line x1="${ox + 7}" y1="3.9" x2="${ox + 21}" y2="3.9" stroke="#FFFFFF" stroke-opacity="0.48" stroke-width="0.9" stroke-linecap="round"/>
    ${drawGlyph(ox, ring, 0.45, 3.2)}
    ${drawGlyph(ox, '#FFFFFF', 1.0, 1.75)}
  </g>`;

  const mutedSlot = (id: string, ox: number, bgOp: number, ringOp: number, glyphColor: string, glyphOp: number) => `
  <g id="${id}">
    <rect x="${ox}" y="0" width="28" height="28" fill="none"/>
    <rect x="${ox + 2.5}" y="2.5" width="23" height="23" rx="6.5" fill="#0D1A28" fill-opacity="${bgOp}" stroke="url(#ab-neon)" stroke-opacity="${ringOp}" stroke-width="1.15"/>
    ${drawGlyph(ox, glyphColor, glyphOp, 1.5)}
  </g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 28" width="180" height="28">
  <defs>
    <linearGradient id="ab-neon" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${style.neonStart}"/>
      <stop offset="100%" stop-color="${style.neonEnd}"/>
    </linearGradient>
  </defs>
  ${activeSlot('active-center', 0)}
  ${hoverSlot('hover-center', 36, style.hoverFillOp, style.hoverRing)}
  ${hoverSlot('pressed-center', 72, Math.min(0.95, style.hoverFillOp + 0.24), '#FFFFFF')}
  ${mutedSlot('inactive-center', 108, 0.34, 0.40, '#88C4E0', 0.78)}
  ${mutedSlot('deactivated-center', 144, 0.20, 0.24, '#608BA8', 0.50)}
</svg>
`;
}

/** 5. 4K Frosted Crystal Prism Wallpaper SVG (rasterized to 3840x2160 PNG via sharp) */
function buildWallpaperSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3840 2160" width="3840" height="2160">
  <defs>
    <radialGradient id="bg" cx="52%" cy="46%" r="74%">
      <stop offset="0%" stop-color="#102235"/>
      <stop offset="48%" stop-color="#0A1421"/>
      <stop offset="100%" stop-color="#050910"/>
    </radialGradient>
    <radialGradient id="glow-blue" cx="30%" cy="62%" r="42%">
      <stop offset="0%" stop-color="#1E82FF" stop-opacity="0.34"/>
      <stop offset="52%" stop-color="#0094FF" stop-opacity="0.11"/>
      <stop offset="100%" stop-color="#1E82FF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-mint" cx="72%" cy="34%" r="40%">
      <stop offset="0%" stop-color="#34FBA8" stop-opacity="0.26"/>
      <stop offset="52%" stop-color="#00DBFF" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="#34FBA8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="neon-diag" x1="12%" y1="88%" x2="88%" y2="12%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="48%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
    <linearGradient id="slab-1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#B8E4FF" stop-opacity="0.16"/>
      <stop offset="45%" stop-color="#284C6E" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#0A1624" stop-opacity="0.28"/>
    </linearGradient>
    <linearGradient id="slab-2" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#6BFBD0" stop-opacity="0.14"/>
      <stop offset="50%" stop-color="#193B58" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#07101C" stop-opacity="0.32"/>
    </linearGradient>
  </defs>

  <rect width="3840" height="2160" fill="url(#bg)"/>
  <rect width="3840" height="2160" fill="url(#glow-blue)"/>
  <rect width="3840" height="2160" fill="url(#glow-mint)"/>

  <!-- Sculpted floating frosted-crystal prism planes -->
  <g opacity="0.92">
    <path d="M -120 1560 L 1460 120 L 2280 560 L 720 2020 Z" fill="url(#slab-1)"/>
    <path d="M -120 1560 L 1460 120 L 2280 560 L 720 2020 Z" fill="none" stroke="url(#neon-diag)" stroke-width="14" stroke-opacity="0.10"/>
    <path d="M -120 1560 L 1460 120 L 2280 560 L 720 2020 Z" fill="none" stroke="url(#neon-diag)" stroke-width="3" stroke-opacity="0.42"/>
  </g>

  <g opacity="0.95">
    <path d="M 1560 2240 L 2980 280 L 3980 820 L 2540 2320 Z" fill="url(#slab-2)"/>
    <path d="M 1560 2240 L 2980 280 L 3980 820 L 2540 2320 Z" fill="none" stroke="url(#neon-diag)" stroke-width="16" stroke-opacity="0.10"/>
    <path d="M 1560 2240 L 2980 280 L 3980 820 L 2540 2320 Z" fill="none" stroke="url(#neon-diag)" stroke-width="3.2" stroke-opacity="0.48"/>
  </g>

  <!-- Central frosted-glass crystal prism ribbon with glowing blue→mint heatsink-inspired light ridges -->
  <g>
    <path d="M 1140 1440 L 2380 340 C 2460 270 2580 274 2650 348 L 2880 590 C 2948 662 2942 778 2866 846 L 1626 1946 C 1546 2016 1426 2012 1356 1938 L 1126 1696 C 1058 1624 1064 1508 1140 1440 Z" fill="url(#slab-1)"/>
    <path d="M 1140 1440 L 2380 340 C 2460 270 2580 274 2650 348 L 2880 590 C 2948 662 2942 778 2866 846 L 1626 1946 C 1546 2016 1426 2012 1356 1938 L 1126 1696 C 1058 1624 1064 1508 1140 1440 Z" fill="none" stroke="url(#neon-diag)" stroke-width="26" stroke-opacity="0.10"/>
    <path d="M 1140 1440 L 2380 340 C 2460 270 2580 274 2650 348 L 2880 590 C 2948 662 2942 778 2866 846 L 1626 1946 C 1546 2016 1426 2012 1356 1938 L 1126 1696 C 1058 1624 1064 1508 1140 1440 Z" fill="none" stroke="url(#neon-diag)" stroke-width="6" stroke-opacity="0.62"/>
    <path d="M 1140 1440 L 2380 340 C 2460 270 2580 274 2650 348 L 2880 590 C 2948 662 2942 778 2866 846 L 1626 1946 C 1546 2016 1426 2012 1356 1938 L 1126 1696 C 1058 1624 1064 1508 1140 1440 Z" fill="none" stroke="#E4FFFF" stroke-width="1.6" stroke-opacity="0.60"/>

    <!-- Subtle luminous fin lines inside the prism -->
    <g stroke="url(#neon-diag)" stroke-linecap="round">
      <line x1="1580" y1="1280" x2="1880" y2="1580" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="1580" y1="1280" x2="1880" y2="1580" stroke-width="4" stroke-opacity="0.65"/>
      <line x1="1700" y1="1174" x2="2000" y2="1474" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="1700" y1="1174" x2="2000" y2="1474" stroke-width="4" stroke-opacity="0.65"/>
      <line x1="1820" y1="1068" x2="2120" y2="1368" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="1820" y1="1068" x2="2120" y2="1368" stroke-width="4" stroke-opacity="0.65"/>
      <line x1="1940" y1="962" x2="2240" y2="1262" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="1940" y1="962" x2="2240" y2="1262" stroke-width="4" stroke-opacity="0.65"/>
      <line x1="2060" y1="856" x2="2360" y2="1156" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="2060" y1="856" x2="2360" y2="1156" stroke-width="4" stroke-opacity="0.65"/>
      <line x1="2180" y1="750" x2="2480" y2="1050" stroke-width="18" stroke-opacity="0.14"/>
      <line x1="2180" y1="750" x2="2480" y2="1050" stroke-width="4" stroke-opacity="0.65"/>
    </g>
  </g>
</svg>
`;
}

/** 6. Look-and-Feel Global Theme files (preserving exact Goshawk Dark layout!) */
function buildLookAndFeelDefaults(): string {
  return `[kdeglobals][KDE]
widgetStyle=kvantum
SingleClick=false

[kdeglobals][General]
ColorScheme=${THEME_NAME}

[kdeglobals][Icons]
Theme=${ICON_THEME_NAME}

[plasmarc][Theme]
name=${THEME_NAME}

[Wallpaper]
defaultWallpaperTheme=${THEME_NAME}
defaultFileSuffix=.png
defaultWidth=3840
defaultHeight=2160

[kwinrc][org.kde.kdecoration2]
library=org.kde.kwin.aurorae
theme=__aurorae__svg__${THEME_NAME}
ButtonsOnLeft=
ButtonsOnRight=IAX
BorderSize=Normal
BorderSizeAuto=false

[kwinrc][Plugins]
blurEnabled=true
contrastEnabled=true

[kcminputrc][Mouse]
cursorTheme=${CURSOR_THEME_NAME}
cursorSize=24

[ksplashrc][KSplash]
Theme=${THEME_ID}
Engine=KSplashQML
`;
}

function buildLookAndFeelLayoutJs(): string {
  // Keeps the EXACT Goshawk Dark 48px centered/bottom translucent layout!
  return `// Goshawk Prism — Frosted Neon Global Theme keeping the exact Goshawk Dark layout
var plasma = getApiVersion(1);

var layout = {
    "desktops": [
        {
            "applets": [],
            "config": {
                "/": {
                    "ItemGeometriesHorizontal": "",
                    "formfactor": "0",
                    "immutability": "1",
                    "lastScreen": "0",
                    "wallpaperplugin": "org.kde.image"
                },
                "/Wallpaper/org.kde.image/General": {
                    "Image": "/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.png"
                }
            },
            "wallpaperPlugin": "org.kde.image"
        }
    ],
    "panels": [
        {
            "alignment": "center",
            "applets": [
                {
                    "config": {
                        "/General": {
                            "expanding": true,
                            "length": 0
                        }
                    },
                    "plugin": "org.kde.plasma.panelspacer"
                },
                {
                    "config": {
                        "/": {
                            "globalShortcut": "Alt+F1"
                        },
                        "/General": {
                            "alignLeft": false,
                            "allAppsMode": "alphabetical",
                            "icon": "kestrel"
                        }
                    },
                    "plugin": "org.apexos.startmenu"
                },
                {
                    "config": {
                        "/General": {
                            "hoverZoom": true,
                            "hoverZoomScale": 114,
                            "iconSize": 36,
                            "iconSpacing": 6,
                            "launchers": [
                                "applications:org.kde.dolphin.desktop",
                                "applications:aegis-browser.desktop",
                                "applications:condor.desktop",
                                "applications:merlin-assistant.desktop",
                                "applications:systemsettings.desktop",
                                "applications:steam.desktop",
                                "applications:vlc.desktop",
                                "applications:org.kde.konsole.desktop"
                            ],
                            "middleClickNewInstance": true,
                            "showOnlyCurrentDesktop": false,
                            "showOnlyCurrentScreen": false
                        }
                    },
                    "plugin": "org.goshawk.docktasks"
                },
                {
                    "config": {
                        "/General": {
                            "expanding": true
                        }
                    },
                    "plugin": "org.kde.plasma.panelspacer"
                },
                {
                    "plugin": "org.kde.plasma.systemtray"
                },
                {
                    "config": {
                        "/Appearance": {
                            "dateDisplayFormat": "BelowTime",
                            "dateFormat": "shortDate",
                            "showDate": true,
                            "showSeconds": "Never"
                        }
                    },
                    "plugin": "org.kde.plasma.digitalclock"
                },
                {
                    "plugin": "org.kde.plasma.showdesktop"
                }
            ],
            "floating": false,
            "height": 2.66,
            "hiding": "normal",
            "location": "bottom",
            "opacity": "translucent",
            "screen": 0
        }
    ],
    "serializationFormatVersion": "1"
};

plasma.loadSerializedLayout(layout);
`;
}

/** 7. Animated Frosted Neon Splash Screen (KSplashQML for KDE Plasma 6) */
function buildSplashQml(): string {
  return `import QtQuick

Rectangle {
    id: root
    color: "#060B12"

    property int stage

    onStageChanged: {
        if (stage == 1) {
            introAnimation.running = true;
        }
    }

    // Subtle frosted crystal wallpaper backdrop
    Image {
        anchors.fill: parent
        source: "images/background.png"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.42
    }

    // Electric blue -> emerald ambient prism aura
    Rectangle {
        anchors.centerIn: parent
        width: Math.min(parent.width, parent.height) * 0.54
        height: width
        radius: width / 2
        gradient: Gradient {
            orientation: Gradient.Horizontal
            GradientStop { position: 0.0; color: "#1E82FF" }
            GradientStop { position: 0.5; color: "#00DBFF" }
            GradientStop { position: 1.0; color: "#34FBA8" }
        }
        opacity: 0.11
    }

    // Frosted translucent center crystal card
    Rectangle {
        id: content
        anchors.centerIn: parent
        width: 390
        height: 270
        radius: 22
        color: "#CC0B1522"
        border.width: 1.5
        border.color: "#00DBFF"
        opacity: 0

        // Top neon rim highlight
        Rectangle {
            anchors.top: parent.top
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: 22
            anchors.rightMargin: 22
            height: 2
            radius: 1
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: "#1E82FF" }
                GradientStop { position: 0.5; color: "#00DBFF" }
                GradientStop { position: 1.0; color: "#34FBA8" }
            }
        }

        Column {
            anchors.centerIn: parent
            spacing: 18

            Image {
                anchors.horizontalCenter: parent.horizontalCenter
                source: "images/goshawk-prism-logo.svg"
                sourceSize.width: 112
                sourceSize.height: 112
                fillMode: Image.PreserveAspectFit
                smooth: true
            }

            Column {
                anchors.horizontalCenter: parent.horizontalCenter
                spacing: 4

                Text {
                    anchors.horizontalCenter: parent.horizontalCenter
                    text: "GOSHAWK OS"
                    color: "#E8FBFF"
                    font.pixelSize: 22
                    font.weight: Font.Bold
                    font.letterSpacing: 3.4
                }

                Text {
                    anchors.horizontalCenter: parent.horizontalCenter
                    text: "PRISM EDITION"
                    color: "#34FBA8"
                    font.pixelSize: 11
                    font.weight: Font.DemiBold
                    font.letterSpacing: 4.0
                }
            }

            Rectangle {
                anchors.horizontalCenter: parent.horizontalCenter
                width: 240
                height: 5
                radius: 2.5
                color: "#152538"
                border.width: 1
                border.color: "#224666"
                clip: true

                Rectangle {
                    height: parent.height
                    radius: 2.5
                    width: Math.min(parent.width, (parent.width / 6) * Math.max(1, root.stage))
                    gradient: Gradient {
                        orientation: Gradient.Horizontal
                        GradientStop { position: 0.0; color: "#1E82FF" }
                        GradientStop { position: 0.5; color: "#00DBFF" }
                        GradientStop { position: 1.0; color: "#34FBA8" }
                    }

                    Behavior on width {
                        NumberAnimation {
                            duration: 300
                            easing.type: Easing.OutCubic
                        }
                    }
                }
            }
        }
    }

    OpacityAnimator {
        id: introAnimation
        target: content
        from: 0
        to: 1
        duration: 480
        easing.type: Easing.OutCubic
    }
}
`;
}

/** 8. Native SDDM Login Screen Theme (Universal QtQuick 2.15 — works on BOTH Qt6 sddm-greeter-qt6 and Qt5 sddm-greeter, zero external QML modules) */
function buildSddmMainQml(): string {
  return `import QtQuick 2.15

Rectangle {
    id: root
    width: 1920
    height: 1080
    color: "#060B12"

    property int sessionIndex: (typeof sessionModel !== "undefined" && sessionModel.lastIndex >= 0) ? sessionModel.lastIndex : 0
    property string errorMessage: ""
    property string currentSessionName: {
        if (sessionRepeater.count > 0) {
            var idx = Math.max(0, Math.min(sessionIndex, sessionRepeater.count - 1));
            var item = sessionRepeater.itemAt(idx);
            if (item && item.sessionLabel.length > 0) return item.sessionLabel;
        }
        return "Plasma (Wayland)";
    }

    function submitLogin() {
        var u = userField.text.trim();
        if (u.length === 0 && userRepeater.count > 0) {
            var firstUser = userRepeater.itemAt(0);
            if (firstUser && firstUser.userName.length > 0) {
                u = firstUser.userName;
                userField.text = u;
            }
        }
        errorMessage = "";
        sddm.login(u, passwordField.text, sessionIndex);
    }

    // Safe QML model readers (avoids QAbstractItemModel.index() TypeErrors in Qt6 SDDM)
    Item {
        visible: false
        Repeater {
            id: sessionRepeater
            model: sessionModel
            delegate: Item {
                property string sessionLabel: (typeof model !== "undefined" && model.name) ? model.name : ""
            }
        }
        Repeater {
            id: userRepeater
            model: userModel
            delegate: Item {
                property string userName: (typeof model !== "undefined" && model.name) ? model.name : ""
            }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            passwordField.text = "";
            errorMessage = "Incorrect password — please try again";
            passwordField.forceActiveFocus();
        }
        function onLoginSucceeded() {
            errorMessage = "";
        }
    }

    Component.onCompleted: {
        if (userField.text.length === 0 && userRepeater.count > 0) {
            var first = userRepeater.itemAt(0);
            if (first && first.userName.length > 0) {
                userField.text = first.userName;
            }
        }
        if (userField.text.length > 0) {
            passwordField.forceActiveFocus();
        } else {
            userField.forceActiveFocus();
        }
    }

    Image {
        anchors.fill: parent
        source: (typeof config !== "undefined" && config.background) ? config.background : "background.png"
        fillMode: Image.PreserveAspectCrop
        smooth: true
    }

    // Subtle dark readability vignette
    Rectangle {
        anchors.fill: parent
        color: "#060C15"
        opacity: 0.34
    }

    // Top-center glowing frosted-ice Digital Clock & Date
    Column {
        anchors.top: parent.top
        anchors.topMargin: Math.max(48, parent.height * 0.08)
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 6

        Text {
            id: clockText
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatTime(new Date(), "HH:mm")
            color: "#96ECFF"
            font.pixelSize: 78
            font.weight: Font.Light
            font.letterSpacing: 3
        }

        Text {
            id: dateText
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatDate(new Date(), "dddd, d MMMM yyyy")
            color: "#52E6FF"
            font.pixelSize: 18
            font.weight: Font.Medium
            font.letterSpacing: 1.2
        }

        Timer {
            interval: 1000
            running: true
            repeat: true
            onTriggered: {
                var now = new Date();
                clockText.text = Qt.formatTime(now, "HH:mm");
                dateText.text = Qt.formatDate(now, "dddd, d MMMM yyyy");
            }
        }
    }

    // Centered Frosted Translucent Crystal Login Card with Electric Blue -> Mint Neon Rim & Halo
    Rectangle {
        id: loginGlowOuter
        anchors.centerIn: loginCard
        width: loginCard.width + 20
        height: loginCard.height + 20
        radius: 30
        color: "transparent"
        border.width: 8
        border.color: "#2200DBFF"
    }

    Rectangle {
        id: loginCard
        anchors.centerIn: parent
        anchors.verticalCenterOffset: 36
        width: 396
        height: 420
        radius: 22
        color: "#CC0B1522"
        border.width: 2
        border.color: "#00DBFF"

        // Top neon gradient highlight bar
        Rectangle {
            anchors.top: parent.top
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: 24
            anchors.rightMargin: 24
            height: 2
            radius: 1
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: "#1E82FF" }
                GradientStop { position: 0.5; color: "#00DBFF" }
                GradientStop { position: 1.0; color: "#34FBA8" }
            }
        }

        Column {
            anchors.fill: parent
            anchors.margins: 30
            spacing: 16

            Image {
                anchors.horizontalCenter: parent.horizontalCenter
                source: "logo.png"
                width: 88
                height: 88
                fillMode: Image.PreserveAspectFit
                smooth: true
            }

            Text {
                anchors.horizontalCenter: parent.horizontalCenter
                text: "Goshawk Prism"
                color: "#B4F0FF"
                font.pixelSize: 20
                font.weight: Font.DemiBold
                font.letterSpacing: 1.4
            }

            // Frosted Neon Username Input
            Rectangle {
                width: parent.width
                height: 44
                radius: 10
                color: "#CC07101B"
                border.width: userField.activeFocus ? 2 : 1
                border.color: userField.activeFocus ? "#34FBA8" : "#3E9EDB"

                TextInput {
                    id: userField
                    anchors.fill: parent
                    anchors.leftMargin: 14
                    anchors.rightMargin: 14
                    verticalAlignment: TextInput.AlignVCenter
                    text: (typeof userModel !== "undefined" && userModel.lastUser) ? userModel.lastUser : ""
                    color: "#D8F8FF"
                    selectionColor: "#1E82FF"
                    font.pixelSize: 15
                    clip: true
                    KeyNavigation.tab: passwordField
                    onAccepted: passwordField.forceActiveFocus()
                }

                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.left: parent.left
                    anchors.leftMargin: 14
                    text: "Username"
                    color: "#6C9BB8"
                    font.pixelSize: 14
                    visible: userField.text.length === 0
                }
            }

            // Frosted Neon Password Input
            Rectangle {
                width: parent.width
                height: 44
                radius: 10
                color: "#CC07101B"
                border.width: passwordField.activeFocus ? 2 : 1
                border.color: passwordField.activeFocus ? "#00DBFF" : "#3E9EDB"

                TextInput {
                    id: passwordField
                    anchors.fill: parent
                    anchors.leftMargin: 14
                    anchors.rightMargin: 14
                    verticalAlignment: TextInput.AlignVCenter
                    echoMode: TextInput.Password
                    color: "#D8F8FF"
                    selectionColor: "#1E82FF"
                    font.pixelSize: 15
                    clip: true
                    focus: true
                    KeyNavigation.backtab: userField
                    onAccepted: root.submitLogin()
                }

                Text {
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.left: parent.left
                    anchors.leftMargin: 14
                    text: "Password"
                    color: "#6C9BB8"
                    font.pixelSize: 14
                    visible: passwordField.text.length === 0
                }
            }

            // Electric Blue -> Mint Neon Sign In Button
            Rectangle {
                id: loginBtn
                width: parent.width
                height: 44
                radius: 10
                gradient: Gradient {
                    orientation: Gradient.Horizontal
                    GradientStop { position: 0.0; color: loginMouse.containsMouse ? "#3896FF" : "#1E82FF" }
                    GradientStop { position: 0.5; color: loginMouse.containsMouse ? "#33E4FF" : "#00C8FF" }
                    GradientStop { position: 1.0; color: loginMouse.containsMouse ? "#56FFBA" : "#34FBA8" }
                }

                Text {
                    anchors.centerIn: parent
                    text: "Sign In"
                    color: "#05101A"
                    font.pixelSize: 15
                    font.weight: Font.Bold
                    font.letterSpacing: 0.8
                }

                MouseArea {
                    id: loginMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    cursorShape: Qt.PointingHandCursor
                    onClicked: root.submitLogin()
                }
            }

            Text {
                anchors.horizontalCenter: parent.horizontalCenter
                text: root.errorMessage
                color: "#FF7896"
                font.pixelSize: 13
                visible: root.errorMessage.length > 0
            }
        }
    }

    // Frosted bottom bar: Desktop Session selector + Sleep / Restart / Shut Down
    Rectangle {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        width: bottomRow.implicitWidth + 36
        height: 44
        radius: 14
        color: "#BF0B1522"
        border.width: 1
        border.color: "#36B8E6"

        Row {
            id: bottomRow
            anchors.centerIn: parent
            spacing: 18

            // Session cycler
            Text {
                text: "Session: " + root.currentSessionName
                color: "#B4ECFF"
                font.pixelSize: 13
                font.weight: Font.Medium
                MouseArea {
                    anchors.fill: parent
                    cursorShape: Qt.PointingHandCursor
                    onClicked: {
                        if (sessionRepeater.count > 0) {
                            sessionIndex = (sessionIndex + 1) % sessionRepeater.count;
                        }
                    }
                }
            }

            Rectangle { width: 1; height: 18; color: "#2D6A8E"; anchors.verticalCenter: parent.verticalCenter }

            Text {
                text: "Sleep"
                color: "#7CE6FF"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canSuspend
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.suspend() }
            }

            Text {
                text: "Restart"
                color: "#7CE6FF"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canReboot
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.reboot() }
            }

            Text {
                text: "Shut Down"
                color: "#34FBA8"
                font.pixelSize: 13
                font.weight: Font.DemiBold
                visible: sddm.canPowerOff
                MouseArea { anchors.fill: parent; cursorShape: Qt.PointingHandCursor; onClicked: sddm.powerOff() }
            }
        }
    }
}
`;
}

function buildThemeInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Goshawk Prism — Full Frosted Neon Global Theme Installer (Icons + Window Borders + Search Boxes + Clock + Splash + SDDM Login)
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

KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"

apply_user_settings() {
  local target_user="\${1:-}"
  local target_home="\${2:-}"
  local user_uid="\${3:-}"
  local wp_path="\${4:-}"
  local run_as=()
  if [[ -n "\${target_user}" ]]; then
    run_as=(sudo -u "\${target_user}" env HOME="\${target_home}" XDG_RUNTIME_DIR="/run/user/\${user_uid}" DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/\${user_uid}/bus")
  fi

  # Apply Plasma Global Theme (keeping existing layout unless --reset-layout was requested)
  if command -v lookandfeeltool >/dev/null 2>&1 || command -v plasma-apply-lookandfeel >/dev/null 2>&1; then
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
  local eff_cursor_home="\${target_home:-\$HOME}"
  for def_dir in "\${eff_cursor_home}/.icons/default" "\${eff_cursor_home}/.local/share/icons/default"; do
    if [[ -f "\${def_dir}/index.theme" ]] && grep -q "${CURSOR_THEME_NAME}" "\${def_dir}/index.theme" 2>/dev/null; then
      rm -rf "\${def_dir}"
    fi
  done
  if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
    rm -rf "\${eff_cursor_home}/.icons/${CURSOR_THEME_NAME}" "\${eff_cursor_home}/.local/share/icons/${CURSOR_THEME_NAME}"
  fi
  if command -v plasma-apply-cursortheme >/dev/null 2>&1; then
    "\${run_as[@]}" plasma-apply-cursortheme breeze_cursors >/dev/null 2>&1 || true
    "\${run_as[@]}" plasma-apply-cursortheme "${CURSOR_THEME_NAME}" --size 24 >/dev/null 2>&1 || \
      "\${run_as[@]}" plasma-apply-cursortheme "${CURSOR_THEME_NAME}" >/dev/null 2>&1 || true
  fi
  if [[ -n "\${KWRITE}" ]]; then
    "\${run_as[@]}" "\${KWRITE}" --file kcminputrc --group Mouse --key cursorTheme "${CURSOR_THEME_NAME}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kcminputrc --group Mouse --key cursorSize 24 || true
  fi
  if [[ -n "\${wp_path}" ]] && command -v plasma-apply-wallpaperimage >/dev/null 2>&1; then
    "\${run_as[@]}" plasma-apply-wallpaperimage "\${wp_path}" >/dev/null 2>&1 || true
  fi

  # Configure Kvantum frosted neon widget style if kvantum plugin is installed
  if command -v kvantummanager >/dev/null 2>&1 || [[ -f /usr/lib/qt6/plugins/styles/libkvantum.so ]]; then
    local kv_cfg_dir="\${target_home:-\$HOME}/.config/Kvantum"
    mkdir -p "\${kv_cfg_dir}"
    # Always sync user-local Kvantum theme copy so an older user copy never shadows updated /usr/share/Kvantum/${THEME_NAME}
    rm -rf "\${kv_cfg_dir}/${THEME_NAME}"
    cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${kv_cfg_dir}/${THEME_NAME}"
    printf '[General]\ntheme=${THEME_NAME}\n' > "\${kv_cfg_dir}/kvantum.kvconfig"
    [[ -n "\${target_user}" ]] && chown -R "\${target_user}:\${target_user}" "\${kv_cfg_dir}" 2>/dev/null || true
    command -v kvantummanager >/dev/null 2>&1 && "\${run_as[@]}" kvantummanager --set "${THEME_NAME}" >/dev/null 2>&1 || true
    [[ -n "\${KWRITE}" ]] && "\${run_as[@]}" "\${KWRITE}" --file kdeglobals --group KDE --key widgetStyle kvantum || true
  fi

  # Apply Aurorae frosted neon window borders + KWin blur/contrast + Splash + Lockscreen wallpaper
  if [[ -n "\${KWRITE}" ]]; then
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key library org.kde.kwin.aurorae || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key theme "__aurorae__svg__${THEME_NAME}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnLeft "" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnRight "IAX" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSize Normal || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSizeAuto false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group Plugins --key blurEnabled true || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group Plugins --key contrastEnabled true || true
    "\${run_as[@]}" "\${KWRITE}" --file ksplashrc --group KSplash --key Theme "${THEME_ID}" || true
    "\${run_as[@]}" "\${KWRITE}" --file ksplashrc --group KSplash --key Engine "KSplashQML" || true
    if [[ -n "\${wp_path}" ]]; then
      "\${run_as[@]}" "\${KWRITE}" --file kscreenlockerrc --group Greeter --group Wallpaper --group org.kde.image --group General --key Image "file://\${wp_path}" || true
    fi
  fi

  # Update Kestrel App Launcher & Goshawk App Grid widget icons to glowing neon Prism logos in existing panel config (keeps exact layout!)
  local applets_rc="\${target_home:-\$HOME}/.config/plasma-org.kde.plasma.desktop-appletsrc"
  if [[ -f "\${applets_rc}" ]]; then
    if command -v python3 >/dev/null 2>&1; then
      "\${run_as[@]}" python3 - "\${applets_rc}" <<'PYEOF' || true
import re, sys
p = sys.argv[1]
txt = open(p, 'r', encoding='utf-8', errors='ignore').read()
# Replace explicit legacy Goshawk start-button / app-grid paths with themed neon Prism icon names
txt = re.sub(r'(?m)^(icon=)(?:/usr/share/icons/Goshawk/start-button(?:-emblem)?\\.(?:png|svg)|goshawk-logo)$', r'\\1kestrel', txt)
txt = re.sub(r'(?m)^(icon=)/usr/share/icons/Goshawk/launchpad-grid\\.svg$', r'\\1goshawk-app-grid', txt)
# Ensure any org.apexos.startmenu or org.goshawk.launchpad applet gets its glowing neon Prism icon
sections = re.split(r'(?m)(?=^\\[)', txt)
widget_icons = {
    'org.apexos.startmenu': 'kestrel',
    'org.goshawk.launchpad': 'goshawk-app-grid',
}
targets = []
for s in sections:
    m = re.match(r'^(\\[Containments\\]\\[\\d+\\]\\[Applets\\]\\[\\d+\\])\\s*$', s.splitlines()[0] if s else '')
    if not m:
        continue
    for plugin_id, icon_name in widget_icons.items():
        if re.search(r'(?m)^plugin=' + re.escape(plugin_id) + r'\\s*$', s):
            targets.append((m.group(1), icon_name))
for pref, icon_name in targets:
    cfg_hdr = pref + '[Configuration][General]'
    found = False
    for i, s in enumerate(sections):
        if s.startswith(cfg_hdr):
            found = True
            if re.search(r'(?m)^icon=', s):
                sections[i] = re.sub(r'(?m)^icon=.*$', f'icon={icon_name}', s)
            else:
                sections[i] = s.rstrip('\\n') + f'\\nicon={icon_name}\\n\\n'
            break
    if not found:
        sections.append(f'{cfg_hdr}\\nicon={icon_name}\\n\\n')
open(p, 'w', encoding='utf-8').write(''.join(sections))
PYEOF
    else
      "\${run_as[@]}" sed -i 's|/usr/share/icons/Goshawk/start-button\\.png|kestrel|g; s|/usr/share/icons/Goshawk/start-button-emblem\\.png|kestrel|g; s|^icon=goshawk-logo$|icon=kestrel|g; s|/usr/share/icons/Goshawk/launchpad-grid\\.svg|goshawk-app-grid|g' "\${applets_rc}" 2>/dev/null || true
    fi
  fi

  # Clear icon, KWin & Plasma theme caches so new borders, outer glow, Kestrel logo, Bluetooth tray icons & cyan clock load immediately
  rm -rf "\${target_home:-\$HOME}/.cache/kwin" "\${target_home:-\$HOME}/.cache/icon-cache.kcache" "\${target_home:-\$HOME}/.cache"/plasma_theme_*.kcache "\${target_home:-\$HOME}/.cache"/plasma-svgelements-* 2>/dev/null || true
  command -v kbuildsycoca6 >/dev/null 2>&1 && "\${run_as[@]}" kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  if command -v qdbus6 >/dev/null 2>&1; then
    "\${run_as[@]}" qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
  fi
}

if [[ "\${SYSTEM_MODE}" -eq 1 || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  [[ "\${EUID}" -ne 0 ]] && SUDO="sudo"
  echo "==> Installing Goshawk Prism Global Theme, Icons, Window Borders, Kvantum, Wallpaper, Splash & SDDM Login Screen system-wide..."
  \${SUDO} mkdir -p /usr/share/icons /usr/share/color-schemes /usr/share/Kvantum /usr/share/aurorae/themes \
    /usr/share/plasma/desktoptheme /usr/share/plasma/look-and-feel /usr/share/plasma/plasmoids /usr/share/wallpapers /usr/share/sddm/themes /usr/local/bin /etc/sddm.conf.d

  \${SUDO} rm -rf "/usr/share/icons/${ICON_THEME_NAME}" "/usr/share/icons/${CURSOR_THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}" \
    "/usr/share/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/look-and-feel/${THEME_ID}" "/usr/share/wallpapers/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"

  \${SUDO} cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "/usr/share/icons/${ICON_THEME_NAME}"
  if [[ -d "\${SCRIPT_DIR}/icons/${CURSOR_THEME_NAME}" ]]; then
    \${SUDO} cp -a "\${SCRIPT_DIR}/icons/${CURSOR_THEME_NAME}" "/usr/share/icons/${CURSOR_THEME_NAME}"
    printf '[Theme]\nCursorTheme=${CURSOR_THEME_NAME}\nCursorSize=24\n' | \${SUDO} tee /etc/sddm.conf.d/20-goshawk-prism-cursor.conf >/dev/null
  fi
  \${SUDO} cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "/usr/share/color-schemes/${THEME_NAME}.colors"
  \${SUDO} cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/desktoptheme/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "/usr/share/plasma/look-and-feel/${THEME_ID}"
  if [[ -d "\${SCRIPT_DIR}/plasma/plasmoids/org.goshawk.windowtitle" ]]; then
    \${SUDO} rm -rf /usr/share/plasma/plasmoids/org.goshawk.windowtitle
    \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/plasmoids/org.goshawk.windowtitle" /usr/share/plasma/plasmoids/org.goshawk.windowtitle
  fi
  \${SUDO} cp -a "\${SCRIPT_DIR}/wallpapers/${THEME_NAME}" "/usr/share/wallpapers/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/sddm/themes/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"
  # CRITICAL: Ensure sddm user can always read every file in the SDDM theme directory
  \${SUDO} chown -R root:root "/usr/share/sddm/themes/${THEME_NAME}" 2>/dev/null || true
  \${SUDO} chmod -R a+rX "/usr/share/sddm/themes/${THEME_NAME}" 2>/dev/null || true

  # Always sync Breeze SDDM theme background to Prism 4K wallpaper as a safe fallback
  if [[ -d /usr/share/sddm/themes/breeze ]]; then
    printf '[General]\ntype=image\nbackground=/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.png\n' | \${SUDO} tee /usr/share/sddm/themes/breeze/theme.conf.user >/dev/null
    \${SUDO} chmod 644 /usr/share/sddm/themes/breeze/theme.conf.user 2>/dev/null || true
  fi

  # Verify GoshawkPrism SDDM theme with the actual installed greeter before activating it
  SDDM_SELECTED="${THEME_NAME}"
  SDDM_GREETER="$(command -v sddm-greeter-qt6 || command -v sddm-greeter || true)"
  if [[ -n "\${SDDM_GREETER}" ]]; then
    SDDM_TEST_LOG="$(QT_QPA_PLATFORM=offscreen timeout 4 "\${SDDM_GREETER}" --test-mode --theme "/usr/share/sddm/themes/${THEME_NAME}" 2>&1 || true)"
    if printf '%s\n' "\${SDDM_TEST_LOG}" | grep -qE "Main\\.qml:[0-9]+|Error loading QML|cannot be loaded|is not installed|Library import requires a version"; then
      echo "!! SDDM greeter reported an error testing ${THEME_NAME}:"
      printf '%s\n' "\${SDDM_TEST_LOG}" | grep -E "Main\\.qml|Error|cannot|installed|version" | head -n 10
      echo "==> Falling back to Breeze SDDM theme with Goshawk Prism 4K wallpaper so login never errors."
      SDDM_SELECTED="breeze"
    else
      echo "==> Verified SDDM theme ${THEME_NAME} with \$(basename "\${SDDM_GREETER}") (OK)"
    fi
  fi

  # Activate chosen SDDM theme cleanly (sorted after 10-apexos-wayland.conf & kde_settings.conf, and sync /etc/sddm.conf if present)
  \${SUDO} rm -f /etc/sddm.conf.d/goshawk-prism.conf 2>/dev/null || true
  printf '[Theme]\nCurrent=%s\n' "\${SDDM_SELECTED}" | \${SUDO} tee /etc/sddm.conf.d/zz-goshawk-prism.conf >/dev/null
  \${SUDO} chmod 644 /etc/sddm.conf.d/zz-goshawk-prism.conf 2>/dev/null || true
  if [[ -f /etc/sddm.conf ]] && grep -q '^Current=' /etc/sddm.conf; then
    \${SUDO} sed -i "s|^Current=.*|Current=\${SDDM_SELECTED}|g" /etc/sddm.conf 2>/dev/null || true
  fi
  if [[ -f /etc/sddm.conf.d/kde_settings.conf ]] && grep -q '^Current=' /etc/sddm.conf.d/kde_settings.conf; then
    \${SUDO} sed -i "s|^Current=.*|Current=\${SDDM_SELECTED}|g" /etc/sddm.conf.d/kde_settings.conf 2>/dev/null || true
  fi

  if [[ -f "\${SCRIPT_DIR}/prism-icon-sync.py" ]]; then
    \${SUDO} install -m 755 "\${SCRIPT_DIR}/prism-icon-sync.py" /usr/local/bin/goshawk-prism-sync
    if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
      echo "==> Scanning this system for any remaining missing app & tray icons..."
      SCAN_HOME="\${HOME}"
      [[ -n "\${SUDO_USER:-}" ]] && SCAN_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || echo "\${HOME}")"
      \${SUDO} env HOME="\${SCAN_HOME}" python3 /usr/local/bin/goshawk-prism-sync --theme-dir "/usr/share/icons/${ICON_THEME_NAME}" || true
    fi
  fi

  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "/usr/share/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true

  WP_PATH="/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.png"
  if [[ -n "\${SUDO_USER:-}" ]]; then
    USER_UID="$(id -u "\${SUDO_USER}" 2>/dev/null || true)"
    USER_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || true)"
    if [[ -n "\${USER_UID}" && -n "\${USER_HOME}" && -S "/run/user/\${USER_UID}/bus" ]]; then
      apply_user_settings "\${SUDO_USER}" "\${USER_HOME}" "\${USER_UID}" "\${WP_PATH}"
    fi
  else
    apply_user_settings "" "\${HOME}" "$(id -u)" "\${WP_PATH}"
  fi

  echo ""
  echo "Done! Goshawk Prism Global Theme (incl. SDDM login screen, splash, window borders, search boxes, clock & icons) is installed and active!"
  echo "Tip: Run 'kquitapp6 plasmashell && kstart plasmashell' (or log out & back in) for full frosted taskbar & tray reload."
  exit 0
fi

# Zero-sudo user install (everything except system-level /usr/share/sddm)
DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
CFG_DIR="\${XDG_CONFIG_HOME:-\$HOME/.config}"
BIN_DIR="\${HOME}/.local/bin"
echo "==> Installing Goshawk Prism Global Theme into \${DATA_DIR}..."
mkdir -p "\${DATA_DIR}/icons" "\${DATA_DIR}/color-schemes" "\${CFG_DIR}/Kvantum" "\${DATA_DIR}/aurorae/themes" \
  "\${DATA_DIR}/plasma/desktoptheme" "\${DATA_DIR}/plasma/look-and-feel" "\${DATA_DIR}/plasma/plasmoids" "\${DATA_DIR}/wallpapers" "\${BIN_DIR}"

rm -rf "\${DATA_DIR}/icons/${ICON_THEME_NAME}" "\${DATA_DIR}/icons/${CURSOR_THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}" \
  "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/wallpapers/${THEME_NAME}"

cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "\${DATA_DIR}/icons/${ICON_THEME_NAME}"
if [[ -d "\${SCRIPT_DIR}/icons/${CURSOR_THEME_NAME}" ]]; then
  cp -a "\${SCRIPT_DIR}/icons/${CURSOR_THEME_NAME}" "\${DATA_DIR}/icons/${CURSOR_THEME_NAME}"
  mkdir -p "\${HOME}/.icons"
  rm -rf "\${HOME}/.icons/${CURSOR_THEME_NAME}"
  ln -s "\${DATA_DIR}/icons/${CURSOR_THEME_NAME}" "\${HOME}/.icons/${CURSOR_THEME_NAME}"
fi
cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "\${DATA_DIR}/color-schemes/${THEME_NAME}.colors"
cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}"
if [[ -d "\${SCRIPT_DIR}/plasma/plasmoids/org.goshawk.windowtitle" ]]; then
  rm -rf "\${DATA_DIR}/plasma/plasmoids/org.goshawk.windowtitle"
  cp -a "\${SCRIPT_DIR}/plasma/plasmoids/org.goshawk.windowtitle" "\${DATA_DIR}/plasma/plasmoids/org.goshawk.windowtitle"
fi
cp -a "\${SCRIPT_DIR}/wallpapers/${THEME_NAME}" "\${DATA_DIR}/wallpapers/${THEME_NAME}"

if [[ -f "\${SCRIPT_DIR}/prism-icon-sync.py" ]]; then
  install -m 755 "\${SCRIPT_DIR}/prism-icon-sync.py" "\${BIN_DIR}/goshawk-prism-sync"
  if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
    echo "==> Scanning this system for any remaining missing app & tray icons..."
    python3 "\${BIN_DIR}/goshawk-prism-sync" --theme-dir "\${DATA_DIR}/icons/${ICON_THEME_NAME}" || true
  fi
fi

command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${DATA_DIR}/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true
apply_user_settings "" "\${HOME}" "$(id -u)" "\${DATA_DIR}/wallpapers/${THEME_NAME}/contents/images/3840x2160.png"

echo ""
echo "Done! Goshawk Prism Global Theme installed and activated!"
echo "Note: To also install & activate the frosted neon SDDM Login Screen, re-run with: sudo bash install-goshawk-prism-theme.sh --system"
echo "Tip: Run 'kquitapp6 plasmashell && kstart plasmashell' (or log out & back in) for full frosted taskbar & tray reload."
`;
}

export async function generateAndPackPrismTheme(rootDir = process.cwd()): Promise<void> {
  // First generate/update the full Goshawk-Prism icon theme & neon pointers cursor theme
  const iconRes = generateAndPackPrismIcons(rootDir);
  const cursorRes = await generateAndPackPrismCursors(rootDir);
  const usrShare = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share');

  // 1. Color Scheme
  const colorDir = path.join(usrShare, 'color-schemes');
  fs.mkdirSync(colorDir, { recursive: true });
  const colorsText = buildPrismColors();
  fs.writeFileSync(path.join(colorDir, `${THEME_NAME}.colors`), colorsText, 'utf8');

  // 2. Plasma Desktop Theme
  const dtDir = path.join(usrShare, 'plasma', 'desktoptheme', THEME_NAME);
  fs.rmSync(dtDir, { recursive: true, force: true });
  for (const sub of ['widgets', 'dialogs', 'icons', 'translucent/widgets', 'translucent/dialogs']) {
    fs.mkdirSync(path.join(dtDir, sub), { recursive: true });
  }
  fs.writeFileSync(
    path.join(dtDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
          Category: 'Plasma Style',
          Description: 'Frosted translucent crystal & electric blue-to-emerald neon Plasma 6 style.',
          EnabledByDefault: true,
          Id: THEME_NAME,
          License: 'GPL-3.0-or-later',
          Name: 'Goshawk Prism',
          Version: '1.1',
          Website: 'https://goshawk-os.com',
        },
        'X-Plasma-API': '5.0',
        ContrastEffect: { enabled: true, contrast: 0.18, intensity: 0.28, saturation: 1.65 },
        BlurBehindEffect: { enabled: true },
        FallbackTheme: 'breeze-dark',
      },
      null,
      2
    ),
    'utf8'
  );
  fs.writeFileSync(path.join(dtDir, 'colors'), buildPlasmaColors(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'panel-background.svg'), buildPanelBackgroundSvg(0.84), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'translucent', 'widgets', 'panel-background.svg'), buildPanelBackgroundSvg(0.56), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'dialogs', 'background.svg'), buildDialogBackgroundSvg(0.88), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'translucent', 'dialogs', 'background.svg'), buildDialogBackgroundSvg(0.62), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'lineedit.svg'), buildPlasmaLineEditSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'button.svg'), buildPlasmaButtonSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'menubaritem.svg'), buildPlasmaMenubarItemSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'viewitem.svg'), buildPlasmaViewItemSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'listitem.svg'), buildPlasmaListItemSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'frame.svg'), buildPlasmaFrameSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'tooltip.svg'), buildDialogBackgroundSvg(0.88), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'clock.svg'), buildPlasmaClockSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'bar_meter_horizontal.svg'), buildBarMeterSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'plasmoidheading.svg'), buildPlasmoidHeadingSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'widgets', 'tasks.svg'), buildPlasmaTasksSvg(), 'utf8');
  // Complete Plasma Desktop Theme tray sprites: ensures NO system tray applet ever falls back to white breeze-dark!
  const btSprite = buildPlasmaBluetoothSvg();
  fs.writeFileSync(path.join(dtDir, 'icons', 'preferences.svg'), btSprite, 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'bluetooth.svg'), btSprite, 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'network.svg'), buildPlasmaNetworkSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'audio.svg'), buildPlasmaAudioSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'battery.svg'), buildPlasmaBatterySvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'notification.svg'), buildPlasmaNotificationSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'klipper.svg'), buildPlasmaKlipperSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'device.svg'), buildPlasmaDeviceSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'update.svg'), buildPlasmaUpdateSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'input.svg'), buildPlasmaInputSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'media.svg'), buildPlasmaMediaSvg(), 'utf8');
  fs.writeFileSync(path.join(dtDir, 'icons', 'system.svg'), buildPlasmaSystemSvg(), 'utf8');

  // 3. Kvantum Frosted Neon Style
  const kvDir = path.join(usrShare, 'Kvantum', THEME_NAME);
  fs.rmSync(kvDir, { recursive: true, force: true });
  fs.mkdirSync(kvDir, { recursive: true });
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.kvconfig`), buildKvantumConfig(), 'utf8');
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.svg`), buildKvantumSvg(), 'utf8');

  // 4. Aurorae Frosted Neon Window Decoration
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
      (ox, c, op, w = 1.65) =>
        `<path d="M ${ox + 9.5} 9.5 L ${ox + 18.5} 18.5 M ${ox + 18.5} 9.5 L ${ox + 9.5} 18.5" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`,
      {
        neonStart: '#FF2E6E',
        neonEnd: '#FF709D',
        activeFill: '#240E1C',
        activeGlyph: '#FFD8E4',
        hoverFill: '#FF2E6E',
        hoverFillOp: 0.78,
        hoverRing: '#FF90B4',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'maximize.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.55) =>
        `<rect x="${ox + 9.5}" y="9.5" width="9" height="9" rx="1.3" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}"/>`,
      {
        neonStart: '#00DBFF',
        neonEnd: '#34FBA8',
        activeFill: '#0C2434',
        activeGlyph: '#B2FFE2',
        hoverFill: '#34FBA8',
        hoverFillOp: 0.34,
        hoverRing: '#34FBA8',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'restore.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.5) =>
        `<path d="M ${ox + 9.2} 11.2 L ${ox + 16.5} 11.2 L ${ox + 16.5} 18.5 L ${ox + 9.2} 18.5 Z M ${ox + 11.5} 9.0 L ${ox + 18.8} 9.0 L ${ox + 18.8} 16.2" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
      {
        neonStart: '#00DBFF',
        neonEnd: '#34FBA8',
        activeFill: '#0C2434',
        activeGlyph: '#B2FFE2',
        hoverFill: '#34FBA8',
        hoverFillOp: 0.34,
        hoverRing: '#34FBA8',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'minimize.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.65) =>
        `<line x1="${ox + 9.2}" y1="15.5" x2="${ox + 18.8}" y2="15.5" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round"/>`,
      {
        neonStart: '#1E82FF',
        neonEnd: '#00DBFF',
        activeFill: '#0C2038',
        activeGlyph: '#B2F2FF',
        hoverFill: '#00DBFF',
        hoverFillOp: 0.34,
        hoverRing: '#00DBFF',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'alldesktops.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.55) =>
        `<circle cx="${ox + 14}" cy="14" r="3.6" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}"/>`,
      {
        neonStart: '#1E82FF',
        neonEnd: '#34FBA8',
        activeFill: '#0C2236',
        activeGlyph: '#B2F6FF',
        hoverFill: '#00DBFF',
        hoverFillOp: 0.34,
        hoverRing: '#00DBFF',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepabove.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.65) =>
        `<path d="M ${ox + 9.8} 16.2 L ${ox + 14} 11.2 L ${ox + 18.2} 16.2" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
      {
        neonStart: '#00DBFF',
        neonEnd: '#34FBA8',
        activeFill: '#0C2434',
        activeGlyph: '#B2FFE2',
        hoverFill: '#34FBA8',
        hoverFillOp: 0.34,
        hoverRing: '#34FBA8',
      }
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepbelow.svg'),
    buildAuroraeButtonSvg(
      (ox, c, op, w = 1.65) =>
        `<path d="M ${ox + 9.8} 11.8 L ${ox + 14} 16.8 L ${ox + 18.2} 11.8" fill="none" stroke="${c}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
      {
        neonStart: '#1E82FF',
        neonEnd: '#00DBFF',
        activeFill: '#0C2038',
        activeGlyph: '#B2F2FF',
        hoverFill: '#00DBFF',
        hoverFillOp: 0.34,
        hoverRing: '#00DBFF',
      }
    ),
    'utf8'
  );

  // 5. 4K Wallpaper (SVG rasterized to 3840x2160 PNG via sharp + web preview JPG)
  const wpDir = path.join(usrShare, 'wallpapers', THEME_NAME);
  fs.rmSync(wpDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(wpDir, 'contents', 'images'), { recursive: true });
  fs.writeFileSync(
    path.join(wpDir, 'metadata.json'),
    JSON.stringify(
      {
        KPlugin: {
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
          Id: THEME_NAME,
          License: 'GPL-3.0-or-later',
          Name: 'Goshawk Prism',
        },
      },
      null,
      2
    ),
    'utf8'
  );
  const wpSvgBuf = Buffer.from(buildWallpaperSvg(), 'utf8');
  const wpPngPath = path.join(wpDir, 'contents', 'images', '3840x2160.png');
  await sharp(wpSvgBuf).resize(3840, 2160).png({ compressionLevel: 9 }).toFile(wpPngPath);

  const previewImgBuf = await sharp(wpSvgBuf).resize(1280, 720).png({ compressionLevel: 9 }).toBuffer();
  const webPreviewPath = path.resolve(rootDir, 'public', 'goshawk-prism-preview', 'prism-wallpaper.jpg');
  await sharp(wpSvgBuf).resize(1280, 720).jpeg({ quality: 88 }).toFile(webPreviewPath);

  // 6. Global Theme (Look-and-Feel + Splash Screen + Exact Goshawk Dark Layout)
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
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
          Category: 'Global Themes (Plasma)',
          Description:
            'Frosted translucent crystal & electric blue-to-emerald neon Global Theme keeping the Goshawk Dark layout — includes matching icons, window borders, search boxes, clock, splash, and SDDM login screen.',
          EnabledByDefault: true,
          Id: THEME_ID,
          License: 'GPL-3.0-or-later',
          Name: 'Goshawk Prism',
          Version: '1.0',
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
  fs.writeFileSync(
    path.join(lafDir, 'contents', 'layouts', 'org.kde.plasma.desktop-layout.js'),
    buildLookAndFeelLayoutJs(),
    'utf8'
  );
  fs.writeFileSync(path.join(lafDir, 'contents', 'splash', 'Splash.qml'), buildSplashQml(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'preview.png'), previewImgBuf);
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'fullscreenpreview.png'), previewImgBuf);
  fs.writeFileSync(path.join(lafDir, 'contents', 'splash', 'images', 'background.png'), previewImgBuf);
  const logoSvgPath = path.join(iconRes.themeDir, 'start-button.svg');
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(lafDir, 'contents', 'splash', 'images', 'goshawk-prism-logo.svg'));
  }

  // 7. Native SDDM Login Screen Theme (GoshawkPrism)
  const sddmDir = path.join(usrShare, 'sddm', 'themes', THEME_NAME);
  fs.rmSync(sddmDir, { recursive: true, force: true });
  fs.mkdirSync(sddmDir, { recursive: true });
  fs.writeFileSync(
    path.join(sddmDir, 'metadata.desktop'),
    `[SddmGreeterTheme]
Name=Goshawk Prism
Description=Frosted translucent glass & electric blue-to-emerald neon SDDM login screen for Goshawk OS
Author=Goshawk OS
Copyright=(c) Goshawk OS
License=GPL-3.0-or-later
Type=sddm-theme
Version=1.0
Website=https://goshawk-os.com
Screenshot=background.png
MainScript=Main.qml
ConfigFile=theme.conf
TranslationsDirectory=translations
Theme-Id=goshawk-prism
Theme-API=2.0
QtVersion=6
`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(sddmDir, 'theme.conf'),
    `[General]
background=background.png
type=image
`,
    'utf8'
  );
  fs.writeFileSync(path.join(sddmDir, 'Main.qml'), buildSddmMainQml(), 'utf8');
  await sharp(wpSvgBuf).resize(1920, 1080).png({ compressionLevel: 9 }).toFile(path.join(sddmDir, 'background.png'));
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(sddmDir, 'logo.svg'));
    await sharp(fs.readFileSync(logoSvgPath)).resize(256, 256).png({ compressionLevel: 9 }).toFile(path.join(sddmDir, 'logo.png'));
  }

  // 7b. Konsole Frosted Neon Glass Color Scheme & Profile
  const konsoleDir = path.join(usrShare, 'konsole');
  fs.mkdirSync(konsoleDir, { recursive: true });
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), buildKonsoleColorScheme(), 'utf8');
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), buildKonsoleProfile(), 'utf8');

  // 8. Pack complete standalone Global Theme + Icons archive into public/goshawk-prism-theme.tar.gz
  const outTar = path.resolve(rootDir, 'public', 'goshawk-prism-theme.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-prism-theme-pack-'));
  const pkgRoot = path.join(tmpRoot, 'goshawk-prism-theme');
  try {
    for (const sub of [
      'icons',
      'color-schemes',
      'Kvantum',
      'aurorae/themes',
      'plasma/desktoptheme',
      'plasma/look-and-feel',
      'plasma/plasmoids',
      'wallpapers',
      'sddm/themes',
      'konsole',
      'gtk',
    ]) {
      fs.mkdirSync(path.join(pkgRoot, sub), { recursive: true });
    }
    execFileSync('cp', ['-a', iconRes.themeDir, path.join(pkgRoot, 'icons', ICON_THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', cursorRes.themeDir, path.join(pkgRoot, 'icons', CURSOR_THEME_NAME)], { stdio: 'pipe' });
    fs.copyFileSync(path.join(colorDir, `${THEME_NAME}.colors`), path.join(pkgRoot, 'color-schemes', `${THEME_NAME}.colors`));
    execFileSync('cp', ['-a', kvDir, path.join(pkgRoot, 'Kvantum', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', auDir, path.join(pkgRoot, 'aurorae', 'themes', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', dtDir, path.join(pkgRoot, 'plasma', 'desktoptheme', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', lafDir, path.join(pkgRoot, 'plasma', 'look-and-feel', THEME_ID)], { stdio: 'pipe' });
    const winTitlePlasmoid = path.join(usrShare, 'plasma', 'plasmoids', 'org.goshawk.windowtitle');
    if (fs.existsSync(winTitlePlasmoid)) {
      execFileSync('cp', ['-a', winTitlePlasmoid, path.join(pkgRoot, 'plasma', 'plasmoids', 'org.goshawk.windowtitle')], { stdio: 'pipe' });
    }
    execFileSync('cp', ['-a', wpDir, path.join(pkgRoot, 'wallpapers', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', sddmDir, path.join(pkgRoot, 'sddm', 'themes', THEME_NAME)], { stdio: 'pipe' });
    fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), path.join(pkgRoot, 'konsole', `${THEME_NAME}.colorscheme`));
    fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), path.join(pkgRoot, 'konsole', `${THEME_NAME}.profile`));
    fs.writeFileSync(path.join(pkgRoot, 'gtk', 'goshawk-prism.css'), buildGtkPrismCss(), 'utf8');

    const syncSrc = path.resolve(rootDir, 'scripts', 'prism-icon-sync.py');
    if (fs.existsSync(syncSrc)) {
      fs.copyFileSync(syncSrc, path.join(pkgRoot, 'prism-icon-sync.py'));
      fs.chmodSync(path.join(pkgRoot, 'prism-icon-sync.py'), 0o755);
    }

    const instPath = path.join(pkgRoot, 'install-goshawk-prism-theme.sh');
    fs.writeFileSync(instPath, buildThemeInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'goshawk-prism-theme'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[PrismTheme] Packed complete Global Theme suite -> ${outTar} (${kb} KB)`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  generateAndPackPrismTheme()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[PrismTheme] Error:', err);
      process.exit(1);
    });
}
