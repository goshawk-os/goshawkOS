import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import { generateAndPackHyperionIcons } from './generate-hyperion-icons.ts';

const THEME_ID = 'org.goshawk.hyperion';
const THEME_NAME = 'GoshawkHyperion';
const ICON_THEME_NAME = 'Goshawk-Hyperion';
const GENERATED_WALLPAPER_REL = 'src/assets/images/hyperion_orbital_wallpaper_1796845726534.jpg';

/** 1. Goshawk Hyperion Color Scheme (Deep Void Carbon + Brushed Cryo-Titanium + Solar Fusion Amber) */
function buildHyperionColors(): string {
  return `[ColorEffects:Disabled]
Color=18,22,32
ColorAmount=0.25
ColorEffect=0
ContrastAmount=0.55
ContrastEffect=1
IntensityAmount=0.1
IntensityEffect=2

[ColorEffects:Inactive]
ChangeSelectionColor=true
Color=12,16,24
ColorAmount=0.06
ColorEffect=2
ContrastAmount=0.14
ContrastEffect=2
Enable=false
IntensityAmount=0
IntensityEffect=0

[Colors:Button]
BackgroundAlternate=22,29,43
BackgroundNormal=16,21,32
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=134,150,176
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=220,232,247
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:Complementary]
BackgroundAlternate=18,24,36
BackgroundNormal=9,12,18
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=134,150,176
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=224,235,248
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:Header]
BackgroundAlternate=16,21,31
BackgroundNormal=10,13,20
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=134,150,176
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=228,238,250
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:Header][Inactive]
BackgroundAlternate=13,17,26
BackgroundNormal=8,11,17
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=104,118,142
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=148,162,186
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:Selection]
BackgroundAlternate=46,32,14
BackgroundNormal=62,42,14
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,216,132
ForegroundInactive=206,218,236
ForegroundLink=124,232,255
ForegroundNegative=255,120,142
ForegroundNeutral=255,220,130
ForegroundNormal=255,244,218
ForegroundPositive=110,245,196
ForegroundVisited=212,188,255

[Colors:Tooltip]
BackgroundAlternate=18,24,36
BackgroundNormal=10,14,22
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=136,154,180
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=230,240,252
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:View]
BackgroundAlternate=13,18,28
BackgroundNormal=8,11,18
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=130,146,172
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=222,234,248
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[Colors:Window]
BackgroundAlternate=16,22,33
BackgroundNormal=10,14,21
DecorationFocus=255,176,32
DecorationHover=124,232,255
ForegroundActive=255,176,32
ForegroundInactive=134,150,176
ForegroundLink=124,232,255
ForegroundNegative=255,71,102
ForegroundNeutral=255,200,87
ForegroundNormal=222,234,248
ForegroundPositive=46,230,166
ForegroundVisited=196,162,255

[General]
ColorScheme=${THEME_NAME}
Name=Goshawk Hyperion
shadeSortColumn=true

[KDE]
contrast=5

[WM]
activeBackground=10,14,21
activeBlend=255,176,32
activeForeground=255,214,132
frame=255,176,32
inactiveBackground=8,11,17
inactiveBlend=44,58,82
inactiveForeground=134,150,176
inactiveFrame=44,58,82
`;
}

/** Plasma Desktop Theme colors — luminous solar-amber HUD clock & panel typography */
function buildPlasmaColors(): string {
  return buildHyperionColors()
    .replace(/\[Colors:Window\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Window]$1ForegroundNormal=255,216,138')
    .replace(/\[Colors:Complementary\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Complementary]$1ForegroundNormal=255,216,138')
    .replace(/\[Colors:Header\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Header]$1ForegroundNormal=234,244,255')
    .replace(/\[Colors:Button\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Button]$1ForegroundNormal=230,242,255')
    .replace(/\[Colors:Tooltip\]([\s\S]*?)ForegroundNormal=\d+,\d+,\d+/m, '[Colors:Tooltip]$1ForegroundNormal=255,222,154');
}

/**
 * Strokeless filled 9-slice chamfered HUD frame for KDE Plasma 6 & Kvantum.
 * Zero `stroke=` on corner elements => zero QtSvg bounding-box seam bugs!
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
  const f = 14; // corner tile size
  const c = Math.max(2, Math.min(opts.chamfer, f - 2));
  const bw = 1.4;
  const cx = 20;
  const cy = 20;
  const cw = 48;
  const ch = 48;

  // Chamfered corner fill polygons (outer edge cut at 45° by c)
  const tlFill = `M ${cx - f + c} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + c} Z`;
  const trFill = `M ${cx + cw} ${cy - f} L ${cx + cw + f - c} ${cy - f} L ${cx + cw + f} ${cy - f + c} L ${cx + cw + f} ${cy} L ${cx + cw} ${cy} Z`;
  const blFill = `M ${cx - f} ${cy + ch} L ${cx} ${cy + ch} L ${cx} ${cy + ch + f} L ${cx - f + c} ${cy + ch + f} L ${cx - f} ${cy + ch + f - c} Z`;
  const brFill = `M ${cx + cw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - c} L ${cx + cw + f - c} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} Z`;

  // Strokeless filled 1.4px inner border bands along chamfered corners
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
    <path d="${trRim}" fill="${opts.borderColor}" fill-opacity="${opts.borderOpacity}"/>
  </g>
  <g id="${p}bottomleft">
    <path d="${blFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${blRim}" fill="${opts.borderColor}" fill-opacity="${(opts.borderOpacity * 0.85).toFixed(2)}"/>
  </g>
  <g id="${p}bottomright">
    <path d="${brFill}" fill="${opts.fill}" fill-opacity="${opts.fillOpacity}"/>
    <path d="${brRim}" fill="${opts.accentColor}" fill-opacity="0.92"/>
  </g>
  ${maskGroup}
  <rect id="${p}hint-top-margin" x="42" y="2" width="2" height="${opts.margin}" fill="#FFB020"/>
  <rect id="${p}hint-bottom-margin" x="42" y="88" width="2" height="${opts.margin}" fill="#FFB020"/>
  <rect id="${p}hint-left-margin" x="2" y="42" width="${opts.margin}" height="2" fill="#FFB020"/>
  <rect id="${p}hint-right-margin" x="88" y="42" width="${opts.margin}" height="2" fill="#FFB020"/>
  <rect id="hint-stretch-borders" x="0" y="0" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Multi-prefix Plasma 6 widget SVG (normal, hover, focus, pressed) — clean single-border 9-slice */
function buildPlasmaWidgetMultiSvg(
  variants: Array<{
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
  let body = '';
  variants.forEach((v, idx) => {
    const oy = idx * 92;
    const p = v.prefix ? `${v.prefix}-` : '';
    const f = 6;
    const c = Math.max(2, Math.min(v.chamfer, f - 1));
    const bw = v.borderOpacity > 0 ? 1.15 : 0;
    const cx = 18;
    const cy = oy + 18;
    const cw = 40;
    const ch = 40;
    const tlFill = `M ${cx - f + c} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + c} Z`;
    const trFill = `M ${cx + cw} ${cy - f} L ${cx + cw + f - c} ${cy - f} L ${cx + cw + f} ${cy - f + c} L ${cx + cw + f} ${cy} L ${cx + cw} ${cy} Z`;
    const blFill = `M ${cx - f} ${cy + ch} L ${cx} ${cy + ch} L ${cx} ${cy + ch + f} L ${cx - f + c} ${cy + ch + f} L ${cx - f} ${cy + ch + f - c} Z`;
    const brFill = `M ${cx + cw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - c} L ${cx + cw + f - c} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} Z`;
    const tlRim = `M ${cx - f + c} ${cy - f} L ${cx} ${cy - f} L ${cx} ${cy - f + bw} L ${cx - f + c + 0.4} ${cy - f + bw} L ${cx - f + bw} ${cy - f + c + 0.4} L ${cx - f + bw} ${cy} L ${cx - f} ${cy} L ${cx - f} ${cy - f + c} Z`;
    const trRim = `M ${cx + cw} ${cy - f} L ${cx + cw + f - c} ${cy - f} L ${cx + cw + f} ${cy - f + c} L ${cx + cw + f} ${cy} L ${cx + cw + f - bw} ${cy} L ${cx + cw + f - bw} ${cy - f + c + 0.4} L ${cx + cw + f - c - 0.4} ${cy - f + bw} L ${cx + cw} ${cy - f + bw} Z`;
    const blRim = `M ${cx - f} ${cy + ch} L ${cx - f + bw} ${cy + ch} L ${cx - f + bw} ${cy + ch + f - c - 0.4} L ${cx - f + c + 0.4} ${cy + ch + f - bw} L ${cx} ${cy + ch + f - bw} L ${cx} ${cy + ch + f} L ${cx - f + c} ${cy + ch + f} L ${cx - f} ${cy + ch + f - c} Z`;
    const brRim = `M ${cx + cw + f - bw} ${cy + ch} L ${cx + cw + f} ${cy + ch} L ${cx + cw + f} ${cy + ch + f - c} L ${cx + cw + f - c} ${cy + ch + f} L ${cx + cw} ${cy + ch + f} L ${cx + cw} ${cy + ch + f - bw} L ${cx + cw + f - c - 0.4} ${cy + ch + f - bw} L ${cx + cw + f - bw} ${cy + ch + f - c - 0.4} Z`;
    body += `
  <rect id="${p}center" x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>
  <g id="${p}top"><rect x="${cx}" y="${cy - f}" width="${cw}" height="${f}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<rect x="${cx}" y="${cy - f}" width="${cw}" height="${bw}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}bottom"><rect x="${cx}" y="${cy + ch}" width="${cw}" height="${f}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<rect x="${cx}" y="${cy + ch + f - bw}" width="${cw}" height="${bw}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}left"><rect x="${cx - f}" y="${cy}" width="${f}" height="${ch}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<rect x="${cx - f}" y="${cy}" width="${bw}" height="${ch}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}right"><rect x="${cx + cw}" y="${cy}" width="${f}" height="${ch}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<rect x="${cx + cw + f - bw}" y="${cy}" width="${bw}" height="${ch}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}topleft"><rect x="${cx - f}" y="${cy - f}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/><path d="${tlFill}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<path d="${tlRim}" fill="${v.accentColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}topright"><rect x="${cx + cw}" y="${cy - f}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/><path d="${trFill}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<path d="${trRim}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}bottomleft"><rect x="${cx - f}" y="${cy + ch}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/><path d="${blFill}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<path d="${blRim}" fill="${v.borderColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <g id="${p}bottomright"><rect x="${cx + cw}" y="${cy + ch}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/><path d="${brFill}" fill="${v.fill}" fill-opacity="${v.fillOpacity}"/>${bw > 0 ? `<path d="${brRim}" fill="${v.accentColor}" fill-opacity="${v.borderOpacity}"/>` : ''}</g>
  <rect id="${p}hint-top-margin" x="90" y="${cy}" width="2" height="${v.margin}" fill="#FFB020"/>
  <rect id="${p}hint-bottom-margin" x="96" y="${cy}" width="2" height="${v.margin}" fill="#FFB020"/>
  <rect id="${p}hint-left-margin" x="102" y="${cy}" width="${v.margin}" height="2" fill="#FFB020"/>
  <rect id="${p}hint-right-margin" x="102" y="${cy + 6}" width="${v.margin}" height="2" fill="#FFB020"/>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 ${variants.length * 92 + 12}" width="130" height="${variants.length * 92 + 12}">
${body}
  <rect id="hint-stretch-borders" x="8" y="${variants.length * 92 + 4}" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma Tasks SVG (active window amber HUD rail + hover cryo highlight) */
function buildPlasmaTasksSvg(): string {
  return buildPlasmaWidgetMultiSvg([
    { prefix: 'normal', fill: '#0C121D', fillOpacity: 0.2, borderColor: '#3A4D6E', borderOpacity: 0.25, accentColor: '#3A4D6E', chamfer: 4, margin: 4 },
    { prefix: 'hover', fill: '#152236', fillOpacity: 0.62, borderColor: '#7CE8FF', borderOpacity: 0.72, accentColor: '#7CE8FF', chamfer: 5, margin: 4 },
    { prefix: 'focus', fill: '#221B10', fillOpacity: 0.78, borderColor: '#FFB020', borderOpacity: 0.92, accentColor: '#FFB020', chamfer: 5, margin: 4 },
    { prefix: 'attention', fill: '#32141E', fillOpacity: 0.84, borderColor: '#FF4766', borderOpacity: 0.95, accentColor: '#FF4766', chamfer: 5, margin: 4 },
  ]);
}

/** Plasma Desktop Theme System Tray SVG icons (22px crisp angular aerospace telemetry) */
function buildPlasmaTrayIconSvg(elements: Array<{ id: string; content: string }>): string {
  let body = '';
  elements.forEach((el, idx) => {
    const ox = idx * 32;
    body += `
  <g id="${el.id}" transform="translate(${ox}, 0)">
    <rect x="0" y="0" width="22" height="22" fill="none"/>
    ${el.content}
  </g>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${elements.length * 32} 24" width="${elements.length * 32}" height="24">
${body}
</svg>
`;
}

/** Kvantum Configuration & Complete 9-Slice Chamfered HUD SVG (zero default.svg grey fallback, zero focus boxes) */
function buildKvantumConfig(): string {
  return `[%General]
author=Goshawk OS
comment=Goshawk Hyperion — 22nd-century aerospace carbon-titanium & solar-amber HUD Kvantum theme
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
scroll_min_extent=38
slider_width=5
slider_handle_width=16
slider_handle_length=16
tickless_slider_handle_size=16
progressbar_thickness=10
menubar_mouse_tracking=true
toolbutton_style=0
double_click=false
translucent_windows=true
blurring=true
popup_blurring=true
reduce_window_opacity=18
reduce_menu_opacity=10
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
opaque=kscreenlocker,kscreenlocker_greet,vlc,aegis,chromium,brave,steam,obs

[GeneralColors]
window.color=#0A0E15
base.color=#080B12
alt.base.color=#0D121D
button.color=#111724
light.color=#253147
mid.light.color=#1B2435
dark.color=#05070B
mid.color=#141B29
highlight.color=#3E2A0E
inactive.highlight.color=#1C2638
text.color=#DCE8F7
window.text.color=#DCE8F7
button.text.color=#E2EEFC
disabled.text.color=#62718A
tooltip.text.color=#FFE2A8
highlight.text.color=#FFF4DA
link.color=#7CE8FF
link.visited.color=#C4A2FF
progress.indicator.text.color=#080A0F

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
frame.top=5
frame.bottom=5
frame.left=5
frame.right=5
frame.expansion=0
interior=true
interior.element=button
text.normal.color=#DCE8F7
text.focus.color=#FFD88A
text.press.color=#FFF4DA
text.toggle.color=#FFD88A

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
text.normal.color=#DCE8F7
text.focus.color=#7CE8FF
text.press.color=#FFD88A
text.toggle.color=#FFB020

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
text.normal.color=#DCE8F7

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
text.normal.color=#E4EFFC
text.focus.color=#FFFFFF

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
text.normal.color=#DCE8F7

[MenuTitle]
frame=false
interior=true
interior.element=toolbar
text.normal.color=#FFB020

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
text.normal.color=#DCE8F7
text.focus.color=#FFF4DA
text.press.color=#FFFFFF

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
text.normal.color=#DCE8F7
text.focus.color=#EEF6FF
text.press.color=#FFF4DA
text.toggle.color=#FFF4DA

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
text.normal.color=#9EB2CC
text.focus.color=#FFB020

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
text.normal.color=#FFE2A8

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
text.normal.color=#94A8C4
text.focus.color=#DCE8F7
text.toggle.color=#FFD88A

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
text.normal.color=#A6B8D2
text.focus.color=#FFB020
`;
}

function buildKvantumSvg(): string {
  // Proper Kvantum 9-slice builder: emits all 8 frame pieces (`NAME-STATE-topleft`, `-top`, `-topright`,
  // `-left`, `-right`, `-bottomleft`, `-bottom`, `-bottomright`) plus borderless center interior (`NAME-STATE`).
  // Zero `default.svg` grey 3D bevel fallback and zero double boxes around Dolphin items or search boxes!
  const kv9 = (
    name: string,
    state: string,
    ox: number,
    oy: number,
    f: number,
    chamfer: number,
    fill: string,
    fillOp: number,
    border: string,
    borderOp: number,
    bw = 1.1,
    iw = 20,
    ih = 20
  ): string => {
    const id = `${name}-${state}`;
    const c = Math.max(0, Math.min(chamfer, f - 1));
    const hasFill = fillOp > 0;
    const hasBorder = borderOp > 0 && bw > 0;

    const tlFill =
      c > 0
        ? `M ${ox + c} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + f} L ${ox} ${oy + f} L ${ox} ${oy + c} Z`
        : `M ${ox} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + f} L ${ox} ${oy + f} Z`;
    const trFill =
      c > 0
        ? `M ${ox + f + iw} ${oy} L ${ox + f + iw + f - c} ${oy} L ${ox + f + iw + f} ${oy + c} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw} ${oy + f} Z`
        : `M ${ox + f + iw} ${oy} L ${ox + f + iw + f} ${oy} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw} ${oy + f} Z`;
    const blFill =
      c > 0
        ? `M ${ox} ${oy + f + ih} L ${ox + f} ${oy + f + ih} L ${ox + f} ${oy + f + ih + f} L ${ox + c} ${oy + f + ih + f} L ${ox} ${oy + f + ih + f - c} Z`
        : `M ${ox} ${oy + f + ih} L ${ox + f} ${oy + f + ih} L ${ox + f} ${oy + f + ih + f} L ${ox} ${oy + f + ih + f} Z`;
    const brFill =
      c > 0
        ? `M ${ox + f + iw} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f - c} L ${ox + f + iw + f - c} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} Z`
        : `M ${ox + f + iw} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} Z`;

    const inset = bw * 0.4142; // exact diagonal offset for 45° chamfer inner band
    const tlRim =
      c > 0
        ? `M ${ox + c} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + bw} L ${ox + c + inset} ${oy + bw} L ${ox + bw} ${oy + c + inset} L ${ox + bw} ${oy + f} L ${ox} ${oy + f} L ${ox} ${oy + c} Z`
        : `M ${ox} ${oy} L ${ox + f} ${oy} L ${ox + f} ${oy + bw} L ${ox + bw} ${oy + bw} L ${ox + bw} ${oy + f} L ${ox} ${oy + f} Z`;
    const trRim =
      c > 0
        ? `M ${ox + f + iw} ${oy} L ${ox + f + iw + f - c} ${oy} L ${ox + f + iw + f} ${oy + c} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw + f - bw} ${oy + f} L ${ox + f + iw + f - bw} ${oy + c + inset} L ${ox + f + iw + f - c - inset} ${oy + bw} L ${ox + f + iw} ${oy + bw} Z`
        : `M ${ox + f + iw} ${oy} L ${ox + f + iw + f} ${oy} L ${ox + f + iw + f} ${oy + f} L ${ox + f + iw + f - bw} ${oy + f} L ${ox + f + iw + f - bw} ${oy + bw} L ${ox + f + iw} ${oy + bw} Z`;
    const blRim =
      c > 0
        ? `M ${ox} ${oy + f + ih} L ${ox + bw} ${oy + f + ih} L ${ox + bw} ${oy + f + ih + f - c - inset} L ${ox + c + inset} ${oy + f + ih + f - bw} L ${ox + f} ${oy + f + ih + f - bw} L ${ox + f} ${oy + f + ih + f} L ${ox + c} ${oy + f + ih + f} L ${ox} ${oy + f + ih + f - c} Z`
        : `M ${ox} ${oy + f + ih} L ${ox + bw} ${oy + f + ih} L ${ox + bw} ${oy + f + ih + f - bw} L ${ox + f} ${oy + f + ih + f - bw} L ${ox + f} ${oy + f + ih + f} L ${ox} ${oy + f + ih + f} Z`;
    const brRim =
      c > 0
        ? `M ${ox + f + iw + f - bw} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f - c} L ${ox + f + iw + f - c} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f - bw} L ${ox + f + iw + f - c - inset} ${oy + f + ih + f - bw} L ${ox + f + iw + f - bw} ${oy + f + ih + f - c - inset} Z`
        : `M ${ox + f + iw + f - bw} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih} L ${ox + f + iw + f} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f} L ${ox + f + iw} ${oy + f + ih + f - bw} L ${ox + f + iw + f - bw} ${oy + f + ih + f - bw} Z`;

    return `
  <g id="${id}-topleft">
    <rect x="${ox}" y="${oy}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${tlFill}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasBorder ? `<path d="${tlRim}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-top">
    <rect x="${ox + f}" y="${oy}" width="${iw}" height="${f}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasBorder ? `<rect x="${ox + f}" y="${oy}" width="${iw}" height="${bw}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-topright">
    <rect x="${ox + f + iw}" y="${oy}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${trFill}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasBorder ? `<path d="${trRim}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-left">
    <rect x="${ox}" y="${oy + f}" width="${f}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasBorder ? `<rect x="${ox}" y="${oy + f}" width="${bw}" height="${ih}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <rect id="${id}" x="${ox + f}" y="${oy + f}" width="${iw}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
  <g id="${id}-right">
    <rect x="${ox + f + iw}" y="${oy + f}" width="${f}" height="${ih}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasBorder ? `<rect x="${ox + f + iw + f - bw}" y="${oy + f}" width="${bw}" height="${ih}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-bottomleft">
    <rect x="${ox}" y="${oy + f + ih}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${blFill}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasBorder ? `<path d="${blRim}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-bottom">
    <rect x="${ox + f}" y="${oy + f + ih}" width="${iw}" height="${f}" fill="${hasFill ? fill : '#000000'}" fill-opacity="${hasFill ? fillOp : 0}"/>
    ${hasBorder ? `<rect x="${ox + f}" y="${oy + f + ih + f - bw}" width="${iw}" height="${bw}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>
  <g id="${id}-bottomright">
    <rect x="${ox + f + iw}" y="${oy + f + ih}" width="${f}" height="${f}" fill="#000000" fill-opacity="0"/>
    ${hasFill ? `<path d="${brFill}" fill="${fill}" fill-opacity="${fillOp}"/>` : ''}
    ${hasBorder ? `<path d="${brRim}" fill="${border}" fill-opacity="${borderOp}"/>` : ''}
  </g>`;
  };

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

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 460" width="420" height="460">
  <!-- Row 0 (y=4): Window canvas, toolbars, table headers & generic frames -->
  <rect id="window-normal" x="4" y="4" width="32" height="32" fill="#0A0E15" fill-opacity="0.92"/>
  <rect id="window-translucent" x="40" y="4" width="32" height="32" fill="#090D14" fill-opacity="0.82"/>
  ${kvBar9('toolbar', 'normal', 80, 4, '#0A0E15', 0.90, '#2C3D5A', 0.55)}
  ${kvBar9('header', 'normal', 120, 4, '#0D131E', 0.92, '#2B3B56', 0.60)}
  ${kvBar9('header', 'focused', 160, 4, '#131C2D', 0.94, '#7CE8FF', 0.78)}
  ${kvBar9('header', 'pressed', 200, 4, '#241B0D', 0.95, '#FFB020', 0.90)}
  ${kv9('frame', 'normal', 248, 4, 4, 2, '#080B12', 0.0, '#2A3A54', 0.55, 1.0)}
  ${kv9('frame', 'focused', 288, 4, 4, 2, '#080B12', 0.0, '#FFB020', 0.72, 1.0)}
  ${kv9('frame', 'disabled', 328, 4, 4, 2, '#080B12', 0.0, '#1D293D', 0.35, 1.0)}

  <!-- Row 1 (y=48): Sleek Search Boxes & LineEdits (single crisp 1px border, zero double box!) -->
  ${kv9('lineedit', 'normal', 4, 48, 5, 3, '#070B12', 0.92, '#2F4262', 0.72, 1.0)}
  ${kv9('lineedit', 'focused', 48, 48, 5, 3, '#090E18', 0.96, '#FFB020', 0.88, 1.15)}
  ${kv9('lineedit', 'disabled', 92, 48, 5, 3, '#080B11', 0.65, '#1F2C42', 0.42, 1.0)}

  <!-- Row 2 (y=96): Dolphin Files & List ItemView Selection (ultra-clean translucent wash, zero chunky box!) -->
  ${kv9('itemview', 'normal', 4, 96, 4, 3, '#080B12', 0.0, '#080B12', 0.0, 0)}
  ${kv9('itemview', 'focused', 44, 96, 4, 3, '#17263D', 0.42, '#7CE8FF', 0.32, 0.9)}
  ${kv9('itemview', 'toggled', 84, 96, 4, 3, '#FFB020', 0.22, '#FFB020', 0.55, 1.0)}
  ${kv9('itemview', 'pressed', 124, 96, 4, 3, '#FFB020', 0.30, '#FFD47A', 0.72, 1.0)}
  ${kv9('itemview', 'disabled', 164, 96, 4, 3, '#080B12', 0.0, '#080B12', 0.0, 0)}

  <!-- Row 3 (y=144): Context Menus, MenuItems & Tooltips -->
  ${kv9('menu', 'normal', 4, 144, 6, 4, '#0A0F18', 0.92, '#354A6E', 0.85, 1.1)}
  ${kv9('menu', 'shadow', 48, 144, 6, 4, '#0A0F18', 0.92, '#354A6E', 0.85, 1.1)}
  ${kv9('tooltip', 'normal', 92, 144, 6, 4, '#0A0F18', 0.94, '#FFB020', 0.75, 1.1)}
  ${kv9('tooltip', 'shadow', 136, 144, 6, 4, '#0A0F18', 0.94, '#FFB020', 0.75, 1.1)}
  ${kv9('menuitem', 'normal', 180, 144, 4, 3, '#0A0F18', 0.0, '#0A0F18', 0.0, 0)}
  ${kv9('menuitem', 'focused', 216, 144, 4, 3, '#FFB020', 0.24, '#FFB020', 0.65, 1.0)}
  ${kv9('menuitem', 'pressed', 252, 144, 4, 3, '#FFB020', 0.36, '#FFD88A', 0.82, 1.0)}
  ${kv9('menuitem', 'toggled', 288, 144, 4, 3, '#17263D', 0.55, '#7CE8FF', 0.50, 1.0)}
  ${kv9('menuitem', 'disabled', 324, 144, 4, 3, '#0A0F18', 0.0, '#0A0F18', 0.0, 0)}

  <!-- Row 4 (y=198): Chamfered Pushbuttons -->
  ${kv9('button', 'normal', 4, 198, 5, 3, '#111827', 0.90, '#314464', 0.78, 1.05)}
  ${kv9('button', 'focused', 48, 198, 5, 3, '#172235', 0.95, '#FFB020', 0.88, 1.15)}
  ${kv9('button', 'pressed', 92, 198, 5, 3, '#38250C', 0.95, '#FFD47A', 0.95, 1.2)}
  ${kv9('button', 'toggled', 136, 198, 5, 3, '#2A1D0C', 0.92, '#FFB020', 0.88, 1.15)}
  ${kv9('button', 'disabled', 180, 198, 5, 3, '#0D121D', 0.58, '#202D44', 0.42, 1.0)}

  <!-- Row 5 (y=248): Toolbar Icon Buttons -->
  ${kv9('tbutton', 'normal', 4, 248, 4, 3, '#0A0E15', 0.0, '#0A0E15', 0.0, 0)}
  ${kv9('tbutton', 'focused', 44, 248, 4, 3, '#16243A', 0.58, '#7CE8FF', 0.58, 1.0)}
  ${kv9('tbutton', 'pressed', 84, 248, 4, 3, '#2D200C', 0.82, '#FFB020', 0.85, 1.05)}
  ${kv9('tbutton', 'toggled', 124, 248, 4, 3, '#241B0D', 0.72, '#FFB020', 0.78, 1.0)}
  ${kv9('tbutton', 'disabled', 164, 248, 4, 3, '#0A0E15', 0.0, '#0A0E15', 0.0, 0)}

  <!-- Row 6 (y=296): Tabs -->
  ${kv9('tab', 'normal', 4, 296, 4, 3, '#0C121D', 0.78, '#26354E', 0.55, 1.0)}
  ${kv9('tab', 'focused', 44, 296, 4, 3, '#131D2E', 0.88, '#7CE8FF', 0.72, 1.05)}
  ${kv9('tab', 'toggled', 84, 296, 4, 3, '#181E2B', 0.95, '#FFB020', 0.90, 1.15)}
  ${kv9('tab', 'disabled', 124, 296, 4, 3, '#090D15', 0.55, '#1D283B', 0.38, 1.0)}

  <!-- Row 7 (y=346): Scrollbars, Sliders & Progress Bars -->
  ${kv9('slider', 'normal', 4, 346, 4, 2, '#546E94', 0.55, '#7CE8FF', 0.45, 0.8, 12, 20)}
  ${kv9('slider', 'focused', 36, 346, 4, 2, '#FFB020', 0.82, '#FFD88A', 0.85, 0.9, 12, 20)}
  ${kv9('slider', 'pressed', 68, 346, 4, 2, '#FF8C1A', 0.92, '#FFF2CC', 0.90, 0.9, 12, 20)}
  ${kv9('groove', 'normal', 104, 346, 2, 1, '#162032', 0.92, '#2B3E5E', 0.55, 0.8, 20, 6)}
  ${kv9('groove', 'focused', 140, 346, 2, 1, '#FFB020', 0.88, '#FFD88A', 0.85, 0.8, 20, 6)}
  ${kv9('pgroove', 'normal', 180, 346, 3, 2, '#0A101B', 0.92, '#2C3F5E', 0.72, 1.0, 24, 10)}
  ${kv9('pfill', 'normal', 220, 346, 3, 2, '#FFB020', 0.92, '#FFE099', 0.88, 0.9, 24, 10)}

  <!-- Row 8 (y=404): Slider Knobs, Checkboxes & Radio Buttons -->
  <g id="knob-normal">
    <path d="M 18 410 L 25 414 L 25 422 L 18 426 L 11 422 L 11 414 Z" fill="#101827" stroke="#7CE8FF" stroke-width="1.4"/>
    <circle cx="18" cy="418" r="2.2" fill="#FFB020"/>
  </g>
  <g id="knob-focused">
    <path d="M 42 410 L 49 414 L 49 422 L 42 426 L 35 422 L 35 414 Z" fill="#1D1912" stroke="#FFB020" stroke-width="1.6"/>
    <circle cx="42" cy="418" r="2.6" fill="#FFF2CC"/>
  </g>
  <g id="checkbox-normal">
    <path d="M 67.5 410.6 L 76.5 410.6 L 79.4 413.5 L 79.4 422.5 L 76.5 425.4 L 67.5 425.4 L 64.6 422.5 L 64.6 413.5 Z" fill="#080C14" stroke="#3E547A" stroke-width="1.2"/>
  </g>
  <g id="checkbox-focused">
    <path d="M 91.5 410.6 L 100.5 410.6 L 103.4 413.5 L 103.4 422.5 L 100.5 425.4 L 91.5 425.4 L 88.6 422.5 L 88.6 413.5 Z" fill="#121B2B" stroke="#FFB020" stroke-width="1.3"/>
  </g>
  <g id="checkbox-toggled">
    <path d="M 115.5 410.6 L 124.5 410.6 L 127.4 413.5 L 127.4 422.5 L 124.5 425.4 L 115.5 425.4 L 112.6 422.5 L 112.6 413.5 Z" fill="#FFB020" stroke="#FFE29E" stroke-width="1.2"/>
    <path d="M 116.2 418.2 L 119.0 421.0 L 124.2 415.2" fill="none" stroke="#080A0F" stroke-width="1.9" stroke-linecap="square" stroke-linejoin="miter"/>
  </g>
  <g id="radio-normal">
    <circle cx="144" cy="418" r="7.2" fill="#080C14" stroke="#3E547A" stroke-width="1.2"/>
  </g>
  <g id="radio-focused">
    <circle cx="166" cy="418" r="7.2" fill="#121B2B" stroke="#FFB020" stroke-width="1.3"/>
  </g>
  <g id="radio-toggled">
    <circle cx="188" cy="418" r="7.2" fill="#2A1D0B" stroke="#FFB020" stroke-width="1.4"/>
    <circle cx="188" cy="418" r="3.2" fill="#FFB020"/>
  </g>
</svg>
`;
}

/** Aurorae Window Decorations (Machined Carbon + Solar Amber Top Telemetry Rail + Angular Tactical Buttons) */
function buildAuroraeMetadata(): string {
  return JSON.stringify(
    {
      KPlugin: {
        Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
        Category: 'Window Decorations',
        Description: 'Futuristic chamfered carbon-titanium & solar-amber HUD window decoration',
        EnabledByDefault: true,
        Id: THEME_NAME,
        License: 'GPL-3.0-or-later',
        Name: 'Goshawk Hyperion',
        Version: '1.2',
        Website: 'https://goshawk-os.com',
      },
    },
    null,
    2
  );
}

function buildAuroraeMetadataDesktop(): string {
  return `[Desktop Entry]
Name=Goshawk Hyperion
Comment=Futuristic chamfered carbon-titanium & solar-amber HUD window decoration
Encoding=UTF-8
X-KDE-PluginInfo-Author=Goshawk OS
X-KDE-PluginInfo-Email=hello@goshawk-os.com
X-KDE-PluginInfo-Name=${THEME_NAME}
X-KDE-PluginInfo-Version=1.2
X-KDE-PluginInfo-License=GPL-3.0-or-later
`;
}

function buildAuroraeRc(): string {
  // CRITICAL: Aurorae reads ALL titlebar dimensions, border widths, button sizes, and padding from [Layout]!
  // BorderTop MUST be 0 (TitleEdgeTop + TitleHeight + TitleEdgeBottom = 38px titlebar).
  return `[General]
TitleAlignment=Left
TitleVerticalAlignment=Center
ActiveTextColor=255,218,140
InactiveTextColor=134,150,176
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
  // Proven Plasma 6 Aurorae 9-slice geometry: 16px outer Solar-Amber halo (Padding*=16) + 39px chamfered
  // carbon-titanium titlebar + crisp 2px Solar Amber -> Cryo-Ion perimeter frame + maximized + KWin blur mask.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 320" width="360" height="320">
  <defs>
    <linearGradient id="hy-h" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#FFB020"/>
      <stop offset="55%" stop-color="#FF8C1A"/>
      <stop offset="100%" stop-color="#7CE8FF"/>
    </linearGradient>

    <!-- Active 16px outer ambient Solar-Amber / Cryo-Ion glow -->
    <linearGradient id="hy-glow-t" x1="0" y1="10" x2="0" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFB020" stop-opacity="0"/>
      <stop offset="45%" stop-color="#FFB020" stop-opacity="0.09"/>
      <stop offset="80%" stop-color="#FFB020" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#FFB020" stop-opacity="0.44"/>
    </linearGradient>
    <linearGradient id="hy-glow-b" x1="0" y1="106" x2="0" y2="122" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFB020" stop-opacity="0.34"/>
      <stop offset="35%" stop-color="#FFB020" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#FFB020" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="hy-glow-l" x1="10" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFB020" stop-opacity="0"/>
      <stop offset="55%" stop-color="#FFB020" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#FFB020" stop-opacity="0.38"/>
    </linearGradient>
    <linearGradient id="hy-glow-r" x1="86" y1="0" x2="102" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7CE8FF" stop-opacity="0.36"/>
      <stop offset="45%" stop-color="#7CE8FF" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#7CE8FF" stop-opacity="0"/>
    </linearGradient>

    <!-- Inactive subtle dark shadow -->
    <linearGradient id="hy-sh-t" x1="0" y1="10" x2="0" y2="26" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.34"/>
    </linearGradient>
    <linearGradient id="hy-sh-b" x1="0" y1="106" x2="0" y2="122" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="hy-sh-l" x1="130" y1="0" x2="146" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.32"/>
    </linearGradient>
    <linearGradient id="hy-sh-r" x1="206" y1="0" x2="222" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <!-- Active Window Frame: 16px outer padding + 39px chamfered carbon-titanium titlebar + 2px Solar Amber/Cryo rim -->
  <!-- Grid: x = 10..36 (26 left), 36..76 (40 center), 76..102 (26 right); y = 10..65 (55 top), 65..96 (31 mid), 96..122 (26 bot) -->
  <g id="decoration-topleft">
    <rect x="10" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="10" y="34" width="16" height="31" fill="url(#hy-glow-l)"/>
    <path d="M 34 26 L 36 26 L 36 65 L 26 65 L 26 34 Z" fill="#0B0F18" fill-opacity="0.93"/>
    <path d="M 34 26 L 36 26 L 36 28 L 34.8 28 L 28 34.8 L 28 65 L 26 65 L 26 34 Z" fill="#FFB020"/>
  </g>
  <g id="decoration-top">
    <rect x="36" y="10" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="36" y="10" width="40" height="16" fill="url(#hy-glow-t)"/>
    <rect x="36" y="26" width="40" height="39" fill="#0B0F18" fill-opacity="0.93"/>
    <rect x="36" y="26" width="40" height="2" fill="url(#hy-h)"/>
    <rect x="36" y="64" width="40" height="1" fill="#2A3A54" fill-opacity="0.7"/>
  </g>
  <g id="decoration-topright">
    <rect x="76" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="86" y="34" width="16" height="31" fill="url(#hy-glow-r)"/>
    <path d="M 76 26 L 78 26 L 86 34 L 86 65 L 76 65 Z" fill="#0B0F18" fill-opacity="0.93"/>
    <path d="M 76 26 L 78 26 L 86 34 L 86 65 L 84 65 L 84 34.8 L 77.2 28 L 76 28 Z" fill="#7CE8FF"/>
  </g>
  <g id="decoration-left">
    <rect x="10" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="10" y="65" width="16" height="31" fill="url(#hy-glow-l)"/>
    <rect x="26" y="65" width="2" height="31" fill="#FFB020" fill-opacity="0.88"/>
  </g>
  <rect id="decoration-center" x="36" y="65" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <g id="decoration-right">
    <rect x="76" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="86" y="65" width="16" height="31" fill="url(#hy-glow-r)"/>
    <rect x="84" y="65" width="2" height="31" fill="#7CE8FF" fill-opacity="0.86"/>
  </g>
  <g id="decoration-bottomleft">
    <rect x="10" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="10" y="96" width="16" height="10" fill="url(#hy-glow-l)"/>
    <rect x="26" y="106" width="10" height="16" fill="url(#hy-glow-b)"/>
    <path d="M 26 96 L 28 96 L 28 104 L 36 104 L 36 106 L 26 106 Z" fill="#FFB020" fill-opacity="0.92"/>
  </g>
  <g id="decoration-bottom">
    <rect x="36" y="96" width="40" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="36" y="106" width="40" height="16" fill="url(#hy-glow-b)"/>
    <rect x="36" y="104" width="40" height="2" fill="url(#hy-h)" fill-opacity="0.92"/>
  </g>
  <g id="decoration-bottomright">
    <rect x="76" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="86" y="96" width="16" height="10" fill="url(#hy-glow-r)"/>
    <rect x="76" y="106" width="10" height="16" fill="url(#hy-glow-b)"/>
    <path d="M 84 96 L 86 96 L 86 106 L 76 106 L 76 104 L 84 104 Z" fill="#7CE8FF" fill-opacity="0.90"/>
  </g>

  <!-- Inactive Window Frame (same 16px padding so windows never shift on focus) -->
  <g id="decoration-inactive-topleft">
    <rect x="130" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="130" y="34" width="16" height="31" fill="url(#hy-sh-l)"/>
    <path d="M 154 26 L 156 26 L 156 65 L 146 65 L 146 34 Z" fill="#080B12" fill-opacity="0.86"/>
    <path d="M 154 26 L 156 26 L 156 28 L 154.8 28 L 148 34.8 L 148 65 L 146 65 L 146 34 Z" fill="#2F405D"/>
  </g>
  <g id="decoration-inactive-top">
    <rect x="156" y="10" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="156" y="10" width="40" height="16" fill="url(#hy-sh-t)"/>
    <rect x="156" y="26" width="40" height="39" fill="#080B12" fill-opacity="0.86"/>
    <rect x="156" y="26" width="40" height="2" fill="#2F405D"/>
  </g>
  <g id="decoration-inactive-topright">
    <rect x="196" y="10" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="206" y="34" width="16" height="31" fill="url(#hy-sh-r)"/>
    <path d="M 196 26 L 198 26 L 206 34 L 206 65 L 196 65 Z" fill="#080B12" fill-opacity="0.86"/>
    <path d="M 196 26 L 198 26 L 206 34 L 206 65 L 204 65 L 204 34.8 L 197.2 28 L 196 28 Z" fill="#2F405D"/>
  </g>
  <g id="decoration-inactive-left">
    <rect x="130" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="130" y="65" width="16" height="31" fill="url(#hy-sh-l)"/>
    <rect x="146" y="65" width="2" height="31" fill="#283750"/>
  </g>
  <rect id="decoration-inactive-center" x="156" y="65" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <g id="decoration-inactive-right">
    <rect x="196" y="65" width="26" height="31" fill="#000000" fill-opacity="0"/>
    <rect x="206" y="65" width="16" height="31" fill="url(#hy-sh-r)"/>
    <rect x="204" y="65" width="2" height="31" fill="#283750"/>
  </g>
  <g id="decoration-inactive-bottomleft">
    <rect x="130" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="130" y="96" width="16" height="10" fill="url(#hy-sh-l)"/>
    <rect x="146" y="106" width="10" height="16" fill="url(#hy-sh-b)"/>
    <path d="M 146 96 L 148 96 L 148 104 L 156 104 L 156 106 L 146 106 Z" fill="#283750"/>
  </g>
  <g id="decoration-inactive-bottom">
    <rect x="156" y="96" width="40" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="156" y="106" width="40" height="16" fill="url(#hy-sh-b)"/>
    <rect x="156" y="104" width="40" height="2" fill="#283750"/>
  </g>
  <g id="decoration-inactive-bottomright">
    <rect x="196" y="96" width="26" height="26" fill="#000000" fill-opacity="0"/>
    <rect x="206" y="96" width="16" height="10" fill="url(#hy-sh-r)"/>
    <rect x="196" y="106" width="10" height="16" fill="url(#hy-sh-b)"/>
    <path d="M 204 96 L 206 96 L 206 106 L 196 106 L 196 104 L 204 104 Z" fill="#283750"/>
  </g>

  <!-- Maximized Frame (Flush 39px square titlebar + 2px top telemetry rail) -->
  <g id="decoration-maximized-center">
    <rect x="256" y="10" width="40" height="39" fill="#0B0F18" fill-opacity="0.95"/>
    <rect x="256" y="10" width="40" height="2" fill="url(#hy-h)"/>
  </g>
  <g id="decoration-maximized-inactive-center">
    <rect x="256" y="58" width="40" height="39" fill="#080B12" fill-opacity="0.88"/>
    <rect x="256" y="58" width="40" height="2" fill="#2F405D"/>
  </g>

  <!-- Exact KWin Blur Mask (blurs only the chamfered titlebar, never the outer glow) -->
  <g id="mask-topleft">
    <rect x="10" y="150" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 34 166 L 36 166 L 36 205 L 26 205 L 26 174 Z" fill="#000000"/>
  </g>
  <g id="mask-top">
    <rect x="36" y="150" width="40" height="55" fill="#000000" fill-opacity="0"/>
    <rect x="36" y="166" width="40" height="39" fill="#000000"/>
  </g>
  <g id="mask-topright">
    <rect x="76" y="150" width="26" height="55" fill="#000000" fill-opacity="0"/>
    <path d="M 76 166 L 78 166 L 86 174 L 86 205 L 76 205 Z" fill="#000000"/>
  </g>
  <rect id="mask-left" x="10" y="205" width="26" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-center" x="36" y="205" width="40" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-right" x="76" y="205" width="26" height="31" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottomleft" x="10" y="236" width="26" height="26" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottom" x="36" y="236" width="40" height="26" fill="#000000" fill-opacity="0"/>
  <rect id="mask-bottomright" x="76" y="236" width="26" height="26" fill="#000000" fill-opacity="0"/>

  <rect id="hint-stretch-borders" x="256" y="150" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

function buildAuroraeButtonSvg(
  glyph: (ox: number, stroke: string) => string,
  hoverColor: string,
  activeAccent: string
): string {
  // CRITICAL: KDE Plasma 6 Aurorae (both aurorae & aurorae.v2) loads FrameSvgItem prefixes
  // (`active-center`, `hover-center`, `pressed-center`, `inactive-center`, `deactivated-center`)
  // and requires `fill="transparent"` on the 28x28 hitbox rect so QtSvg computes full 28x28 bounds.
  const states: Array<{ id: string; ox: number; fill: string; fillOp: number; border: string; borderOp: number; stroke: string }> = [
    { id: 'active-center', ox: 0, fill: '#151F32', fillOp: 0.94, border: activeAccent, borderOp: 0.98, stroke: '#FFFFFF' },
    { id: 'hover-center', ox: 36, fill: hoverColor, fillOp: 0.96, border: '#FFF6DC', borderOp: 1.0, stroke: '#080A0F' },
    { id: 'pressed-center', ox: 72, fill: '#FFB020', fillOp: 1.0, border: '#FFFFFF', borderOp: 1.0, stroke: '#080A0F' },
    { id: 'inactive-center', ox: 108, fill: '#101726', fillOp: 0.80, border: '#4C6286', borderOp: 0.85, stroke: '#A8BCD8' },
    { id: 'deactivated-center', ox: 144, fill: '#0C121E', fillOp: 0.60, border: '#354663', borderOp: 0.65, stroke: '#7B8FA8' },
  ];
  const items = states
    .map(
      (s) => `
  <g id="${s.id}">
    <rect x="${s.ox}" y="0" width="28" height="28" fill="transparent"/>
    <path d="M ${s.ox + 7} 3 L ${s.ox + 21} 3 L ${s.ox + 25} 7 L ${s.ox + 25} 21 L ${s.ox + 21} 25 L ${s.ox + 7} 25 L ${s.ox + 3} 21 L ${s.ox + 3} 7 Z" fill="${s.fill}" fill-opacity="${s.fillOp}" stroke="${s.border}" stroke-opacity="${s.borderOp}" stroke-width="1.5"/>
    ${glyph(s.ox, s.stroke)}
  </g>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 28" width="180" height="28">
${items}
</svg>
`;
}

/** Fallback SVG wallpaper if generated image is missing */
function buildFallbackWallpaperSvg(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="1920" height="1080">
  <defs>
    <radialGradient id="eclipse" cx="50%" cy="108%" r="72%">
      <stop offset="0%" stop-color="#05070B"/>
      <stop offset="68%" stop-color="#090D16"/>
      <stop offset="72%" stop-color="#FF7A00"/>
      <stop offset="75%" stop-color="#FFD478"/>
      <stop offset="80%" stop-color="#7CE8FF" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#05070B"/>
    </radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="#05070B"/>
  <rect width="1920" height="1080" fill="url(#eclipse)"/>
  <ellipse cx="960" cy="400" rx="180" ry="62" transform="rotate(-18 960 400)" fill="none" stroke="#7CE8FF" stroke-opacity="0.45" stroke-width="6"/>
  <ellipse cx="960" cy="400" rx="170" ry="56" transform="rotate(-18 960 400)" fill="none" stroke="#FFB020" stroke-opacity="0.7" stroke-width="2"/>
</svg>
`;
}

/** Look-and-Feel Defaults */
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
defaultFileSuffix=.jpg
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
cursorTheme=breeze_cursors

[ksplashrc][KSplash]
Theme=${THEME_ID}
Engine=KSplashQML
`;
}

/** Look-and-Feel Layout JS (Futuristic Top Telemetry Bar + Floating Orbital Dock) */
function buildLookAndFeelLayoutJs(): string {
  return `// Goshawk Hyperion — Futuristic Aerospace HUD Global Theme Layout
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
                    "Image": "/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg"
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
                            "icon": "kestrel"
                        }
                    },
                    "plugin": "org.apexos.startmenu"
                },
                {
                    "plugin": "org.goshawk.windowtitle"
                },
                {
                    "plugin": "org.kde.plasma.appmenu"
                },
                {
                    "config": { "/General": { "expanding": true } },
                    "plugin": "org.kde.plasma.panelspacer"
                },
                {
                    "plugin": "org.kde.plasma.systemtray"
                },
                {
                    "config": {
                        "/Appearance": {
                            "dateDisplayFormat": "BesideTime",
                            "dateFormat": "shortDate",
                            "showDate": true,
                            "showSeconds": "Never"
                        }
                    },
                    "plugin": "org.kde.plasma.digitalclock"
                }
            ],
            "floating": false,
            "height": 1.75,
            "hiding": "normal",
            "location": "top",
            "opacity": "translucent",
            "screen": 0
        },
        {
            "alignment": "center",
            "applets": [
                {
                    "config": {
                        "/General": {
                            "icon": "goshawk-app-grid"
                        }
                    },
                    "plugin": "org.goshawk.launchpad"
                },
                {
                    "config": {
                        "/General": {
                            "hoverZoom": true,
                            "hoverZoomScale": 116,
                            "iconSize": 38,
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
                            ]
                        }
                    },
                    "plugin": "org.goshawk.docktasks"
                },
                {
                    "plugin": "org.kde.plasma.trash"
                }
            ],
            "floating": true,
            "height": 3.0,
            "hiding": "dodgewindows",
            "lengthMode": "fit",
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

/** Animated Orbital Targeting Reticle Boot Splash (KSplashQML for KDE Plasma 6) */
function buildSplashQml(): string {
  return `import QtQuick

Rectangle {
    id: root
    color: "#05070B"
    property int stage

    Image {
        anchors.fill: parent
        source: "images/background.jpg"
        fillMode: Image.PreserveAspectCrop
        opacity: 0.72
    }

    Rectangle {
        anchors.fill: parent
        color: "#06080E"
        opacity: 0.36
    }

    Item {
        id: hudCore
        width: 240
        height: 240
        anchors.centerIn: parent

        Rectangle {
            id: outerRing
            anchors.centerIn: parent
            width: 214
            height: 214
            radius: 107
            color: "transparent"
            border.color: "#7CE8FF"
            border.width: 1.5
            opacity: 0.45

            Rectangle {
                width: 14
                height: 3
                color: "#FFB020"
                anchors.top: parent.top
                anchors.horizontalCenter: parent.horizontalCenter
                anchors.topMargin: -1
            }

            RotationAnimator on rotation {
                from: 0
                to: 360
                duration: 14000
                loops: Animation.Infinite
                running: true
            }
        }

        Rectangle {
            id: innerRing
            anchors.centerIn: parent
            width: 162
            height: 162
            radius: 81
            color: "#0A0E16"
            opacity: 0.82
            border.color: "#FFB020"
            border.width: 2

            RotationAnimator on rotation {
                from: 360
                to: 0
                duration: 9000
                loops: Animation.Infinite
                running: true
            }
        }

        Image {
            anchors.centerIn: parent
            width: 108
            height: 108
            source: "images/goshawk-hyperion-logo.svg"
            fillMode: Image.PreserveAspectFit
        }
    }

    Column {
        anchors.top: hudCore.bottom
        anchors.topMargin: 28
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 12

        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            text: "GOSHAWK HYPERION"
            color: "#FFD88A"
            font.pixelSize: 18
            font.letterSpacing: 6
            font.bold: true
        }

        Rectangle {
            width: 220
            height: 3
            color: "#1B2436"
            anchors.horizontalCenter: parent.horizontalCenter

            Rectangle {
                width: Math.max(24, parent.width * Math.min(1, root.stage / 6))
                height: parent.height
                color: "#FFB020"
                Behavior on width { NumberAnimation { duration: 280; easing.type: Easing.OutCubic } }
            }
        }
    }
}
`;
}

/** Native Qt6 SDDM Login Screen (Goshawk Hyperion Orbital Auth Deck) */
function buildSddmMainQml(): string {
  return `import QtQuick
import QtQuick.Controls
import SddmComponents 2.0

Rectangle {
    id: container
    width: 1920
    height: 1080
    color: "#05070B"

    property int sessionIndex: sessionModel.lastIndex >= 0 ? sessionModel.lastIndex : 0
    property string selectedUser: userModel.lastUser

    Image {
        anchors.fill: parent
        source: "background.jpg"
        fillMode: Image.PreserveAspectCrop
    }

    Rectangle {
        anchors.fill: parent
        color: "#05070B"
        opacity: 0.34
    }

    // Top Orbital Telemetry Clock
    Column {
        anchors.top: parent.top
        anchors.topMargin: 64
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 6

        Text {
            id: clockTime
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatTime(new Date(), "HH:mm")
            color: "#FFE6B3"
            font.pixelSize: 74
            font.weight: Font.Light
            font.letterSpacing: 4
        }

        Text {
            id: clockDate
            anchors.horizontalCenter: parent.horizontalCenter
            text: Qt.formatDate(new Date(), "dddd · dd MMMM yyyy").toUpperCase()
            color: "#7CE8FF"
            font.pixelSize: 13
            font.letterSpacing: 4
        }

        Timer {
            interval: 1000
            running: true
            repeat: true
            onTriggered: {
                clockTime.text = Qt.formatTime(new Date(), "HH:mm")
                clockDate.text = Qt.formatDate(new Date(), "dddd · dd MMMM yyyy").toUpperCase()
            }
        }
    }

    // Central Chamfered Carbon-Titanium Login Pod
    Rectangle {
        id: authPod
        width: 390
        height: 310
        anchors.centerIn: parent
        anchors.verticalCenterOffset: 38
        color: "#0A0E16"
        opacity: 0.92
        border.color: "#2C3D5A"
        border.width: 1.5

        // Solar Amber Corner Reticle Brackets
        Rectangle { width: 22; height: 2; color: "#FFB020"; anchors.top: parent.top; anchors.left: parent.left }
        Rectangle { width: 2; height: 22; color: "#FFB020"; anchors.top: parent.top; anchors.left: parent.left }
        Rectangle { width: 22; height: 2; color: "#FFB020"; anchors.bottom: parent.bottom; anchors.right: parent.right }
        Rectangle { width: 2; height: 22; color: "#FFB020"; anchors.bottom: parent.bottom; anchors.right: parent.right }

        Column {
            anchors.fill: parent
            anchors.margins: 28
            spacing: 16

            Image {
                width: 68
                height: 68
                source: "logo.png"
                fillMode: Image.PreserveAspectFit
                anchors.horizontalCenter: parent.horizontalCenter
            }

            Text {
                text: container.selectedUser || "USER"
                color: "#DCE8F7"
                font.pixelSize: 18
                font.bold: true
                font.letterSpacing: 2
                anchors.horizontalCenter: parent.horizontalCenter
            }

            TextField {
                id: passwordField
                width: parent.width
                height: 42
                echoMode: TextInput.Password
                placeholderText: "Enter Access Passkey"
                placeholderTextColor: "#6B7C99"
                color: "#FFFFFF"
                font.pixelSize: 14
                focus: true
                background: Rectangle {
                    color: "#06090F"
                    border.color: passwordField.activeFocus ? "#FFB020" : "#293852"
                    border.width: 1.5
                }
                Keys.onReturnPressed: sddm.login(container.selectedUser, passwordField.text, container.sessionIndex)
                Keys.onEnterPressed: sddm.login(container.selectedUser, passwordField.text, container.sessionIndex)
            }

            Button {
                width: parent.width
                height: 40
                text: "UNLOCK SESSION"
                onClicked: sddm.login(container.selectedUser, passwordField.text, container.sessionIndex)
                contentItem: Text {
                    text: parent.text
                    color: "#07090E"
                    font.pixelSize: 13
                    font.bold: true
                    font.letterSpacing: 2
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                }
                background: Rectangle {
                    color: parent.hovered ? "#FFC44D" : "#FFB020"
                }
            }

            Text {
                id: errorLabel
                width: parent.width
                text: ""
                color: "#FF5C7A"
                font.pixelSize: 12
                horizontalAlignment: Text.AlignHCenter
            }
        }
    }

    // Bottom Power Controls
    Row {
        anchors.bottom: parent.bottom
        anchors.bottomMargin: 32
        anchors.horizontalCenter: parent.horizontalCenter
        spacing: 24

        Button {
            text: "SLEEP"
            onClicked: sddm.suspend()
            contentItem: Text { text: parent.text; color: "#7CE8FF"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "transparent"; border.color: "#293852"; border.width: 1 }
        }
        Button {
            text: "REBOOT"
            onClicked: sddm.reboot()
            contentItem: Text { text: parent.text; color: "#FFD88A"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "transparent"; border.color: "#293852"; border.width: 1 }
        }
        Button {
            text: "POWER OFF"
            onClicked: sddm.powerOff()
            contentItem: Text { text: parent.text; color: "#FF6B84"; font.pixelSize: 12; font.letterSpacing: 2 }
            background: Rectangle { color: "transparent"; border.color: "#293852"; border.width: 1 }
        }
    }

    Connections {
        target: sddm
        function onLoginFailed() {
            errorLabel.text = "Authentication failed — check passkey"
            passwordField.text = ""
            passwordField.forceActiveFocus()
        }
    }
}
`;
}

/** Konsole Color Scheme + Profile */
function buildKonsoleColorScheme(): string {
  return `[Background]
Color=7,10,16

[BackgroundFaint]
Color=5,7,11

[BackgroundIntense]
Color=13,18,28

[Color0]
Color=12,16,25
[Color0Intense]
Color=68,82,108
[Color1]
Color=255,71,102
[Color1Intense]
Color=255,114,138
[Color2]
Color=46,230,166
[Color2Intense]
Color=106,247,196
[Color3]
Color=255,176,32
[Color3Intense]
Color=255,214,122
[Color4]
Color=66,158,255
[Color4Intense]
Color=124,232,255
[Color5]
Color=186,138,255
[Color5Intense]
Color=214,184,255
[Color6]
Color=72,216,255
[Color6Intense]
Color=166,244,255
[Color7]
Color=212,226,244
[Color7Intense]
Color=246,250,255

[Foreground]
Color=224,236,250

[ForegroundFaint]
Color=136,154,180

[ForegroundIntense]
Color=255,216,138

[General]
Blur=true
ColorRandomization=false
Description=Goshawk Hyperion
Opacity=0.88
Wallpaper=
`;
}

function buildKonsoleProfile(): string {
  return `[Appearance]
ColorScheme=${THEME_NAME}
Font=JetBrains Mono,10,-1,5,400,0,0,0,0,0,0,0,0,0,0,1

[General]
Name=Goshawk Hyperion
Parent=FALLBACK/
`;
}

/** GTK 3 & GTK 4 matching futuristic chamfered carbon & amber HUD CSS */
function buildGtkHyperionCss(): string {
  return `/* Goshawk Hyperion — Futuristic Aerospace Carbon & Solar-Amber HUD CSS for GTK 3 & GTK 4 */
@define-color theme_bg_color #0A0E15;
@define-color theme_fg_color #DCE8F7;
@define-color theme_base_color #080B12;
@define-color theme_text_color #DCE8F7;
@define-color theme_selected_bg_color #EE9410;
@define-color theme_selected_fg_color #080A0F;
@define-color borders #2A3852;

window, dialog, headerbar, popover, menu {
  background-color: rgba(10, 14, 21, 0.94);
  color: #DCE8F7;
}
headerbar {
  border-bottom: 1px solid rgba(255, 176, 32, 0.45);
}
entry, spinbutton, combobox button {
  background-color: #070A10;
  color: #E6F0FC;
  border: 1px solid #2D3E5E;
  border-radius: 2px;
}
entry:focus, spinbutton:focus {
  border-color: #FFB020;
  box-shadow: 0 0 0 1px rgba(255, 176, 32, 0.55);
}
button {
  background-color: #111827;
  color: #DCE8F7;
  border: 1px solid #304264;
  border-radius: 2px;
}
button:hover {
  border-color: #7CE8FF;
  background-color: #172236;
}
button.suggested-action, selection {
  background-color: #EE9410;
  color: #080A0F;
}
`;
}

/** Rock-solid KDE Plasma 6 Global Theme Installer Script (user-local or --system) */
function buildThemeInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Goshawk Hyperion v1.3 — Futuristic Aerospace Quantum-HUD Global Theme Installer for KDE Plasma 6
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

echo "==> Goshawk Hyperion Global Theme Installer v1.3"
KWRITE="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"

detect_aurorae_lib() {
  # Plasma 6.4+ ships Aurorae as org.kde.kwin.aurorae.v2; Plasma 6.0-6.3 ships org.kde.kwin.aurorae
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

apply_user_settings() {
  local target_user="\${1:-}"
  local target_home="\${2:-}"
  local user_uid="\${3:-}"
  local wp_path="\${4:-}"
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

  # Install GTK 3 & GTK 4 matching CSS
  for gtkv in gtk-3.0 gtk-4.0; do
    local gdir="\${target_home:-\$HOME}/.config/\${gtkv}"
    mkdir -p "\${gdir}"
    cp -f "\${SCRIPT_DIR}/gtk/goshawk-hyperion.css" "\${gdir}/goshawk-hyperion.css"
    if [[ ! -f "\${gdir}/gtk.css" ]] || ! grep -q "goshawk-hyperion.css" "\${gdir}/gtk.css"; then
      printf '@import url("goshawk-hyperion.css");\n' > "\${gdir}/gtk.css"
    fi
    [[ -n "\${target_user}" ]] && chown -R "\${target_user}:\${target_user}" "\${gdir}" 2>/dev/null || true
  done

  if [[ -n "\${KWRITE}" ]]; then
    # Step 1: Briefly cycle away to Breeze so KWin drops any cached Aurorae button SVGs from memory
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key NoPlugin false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key library org.kde.breeze || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key theme Breeze || true
    if command -v qdbus6 >/dev/null 2>&1; then
      "\${run_as[@]}" qdbus6 org.kde.KWin /KWin reconfigure >/dev/null 2>&1 || true
      sleep 0.25
    fi
  fi

  # Step 2: Evict KWin, Aurorae, Plasma SVG & icon caches
  rm -rf "\${target_home:-\$HOME}/.cache"/kwin* "\${target_home:-\$HOME}/.cache"/aurorae* \
    "\${target_home:-\$HOME}/.cache/icon-cache.kcache" \
    "\${target_home:-\$HOME}/.cache"/plasma_theme_*.kcache \
    "\${target_home:-\$HOME}/.cache"/plasma-svgelements-* 2>/dev/null || true

  if [[ -n "\${KWRITE}" ]]; then
    # Step 3: Activate GoshawkHyperion with the detected Plasma 6 Aurorae library & explicit Close/Min/Max buttons
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key NoPlugin false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key library "\${AURORAE_LIB}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key theme "__aurorae__svg__${THEME_NAME}" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnLeft "" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ButtonsOnRight "IAX" || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSize Normal || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key BorderSizeAuto false || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group org.kde.kdecoration2 --key ShowToolTips true || true
    "\${run_as[@]}" "\${KWRITE}" --file kwinrc --group Plugins --key blurEnabled true || true
    "\${run_as[@]}" "\${KWRITE}" --group Plugins --file kwinrc --key contrastEnabled true || true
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
  echo "==> Installing Goshawk Hyperion Global Theme, Icons, Window Borders, Kvantum, Wallpaper, Splash & SDDM Login Screen system-wide..."
  \${SUDO} mkdir -p /usr/local/bin /usr/share/icons /usr/share/color-schemes /usr/share/Kvantum /usr/share/aurorae/themes \
    /usr/share/plasma/desktoptheme /usr/share/plasma/look-and-feel /usr/share/wallpapers /usr/share/sddm/themes /usr/share/konsole /etc/sddm.conf.d

  \${SUDO} rm -rf "/usr/share/icons/${ICON_THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}" \
    "/usr/share/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/look-and-feel/${THEME_ID}" "/usr/share/wallpapers/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"

  \${SUDO} cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "/usr/share/icons/${ICON_THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "/usr/share/color-schemes/${THEME_NAME}.colors"
  \${SUDO} cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "/usr/share/Kvantum/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "/usr/share/aurorae/themes/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "/usr/share/plasma/desktoptheme/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "/usr/share/plasma/look-and-feel/${THEME_ID}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/wallpapers/${THEME_NAME}" "/usr/share/wallpapers/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/sddm/themes/${THEME_NAME}" "/usr/share/sddm/themes/${THEME_NAME}"
  \${SUDO} cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.colorscheme" "/usr/share/konsole/${THEME_NAME}.colorscheme"
  \${SUDO} cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.profile" "/usr/share/konsole/${THEME_NAME}.profile"
  \${SUDO} sed -i "s/^library=.*/library=\${AURORAE_LIB}/" "/usr/share/plasma/look-and-feel/${THEME_ID}/contents/defaults" || true
  \${SUDO} chown -R root:root "/usr/share/sddm/themes/${THEME_NAME}" 2>/dev/null || true
  \${SUDO} chmod -R a+rX "/usr/share/sddm/themes/${THEME_NAME}" 2>/dev/null || true

  # Remove any stale user-local copies so older user installs cannot shadow /usr/share
  SHADOW_HOME="\${HOME}"
  if [[ -n "\${SUDO_USER:-}" ]]; then
    SHADOW_HOME="$(getent passwd "\${SUDO_USER}" | cut -d: -f6 || echo "\${HOME}")"
  fi
  if [[ -n "\${SHADOW_HOME}" ]]; then
    rm -rf "\${SHADOW_HOME}/.local/share/aurorae/themes/${THEME_NAME}" \
      "\${SHADOW_HOME}/.local/share/plasma/desktoptheme/${THEME_NAME}" \
      "\${SHADOW_HOME}/.local/share/plasma/look-and-feel/${THEME_ID}" \
      "\${SHADOW_HOME}/.local/share/icons/${ICON_THEME_NAME}" 2>/dev/null || true
  fi

  # Verify SDDM theme before activating
  SDDM_SELECTED="${THEME_NAME}"
  SDDM_GREETER="$(command -v sddm-greeter-qt6 || command -v sddm-greeter || true)"
  if [[ -n "\${SDDM_GREETER}" ]]; then
    SDDM_TEST_LOG="$(QT_QPA_PLATFORM=offscreen timeout 4 "\${SDDM_GREETER}" --test-mode --theme "/usr/share/sddm/themes/${THEME_NAME}" 2>&1 || true)"
    if printf '%s\n' "\${SDDM_TEST_LOG}" | grep -qE "Main\\.qml:[0-9]+|Error loading QML|cannot be loaded"; then
      SDDM_SELECTED="breeze"
    fi
  fi
  printf '[Theme]\nCurrent=%s\n' "\${SDDM_SELECTED}" | \${SUDO} tee /etc/sddm.conf.d/zz-goshawk-hyperion.conf >/dev/null

  # Install goshawk-hyperion-sync CLI tool and generate any missing app & System Settings icons
  if [[ -f "\${SCRIPT_DIR}/hyperion-icon-sync.py" ]]; then
    \${SUDO} install -m 0755 "\${SCRIPT_DIR}/hyperion-icon-sync.py" /usr/local/bin/goshawk-hyperion-sync
    if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
      \${SUDO} /usr/local/bin/goshawk-hyperion-sync --force --theme-dir "/usr/share/icons/${ICON_THEME_NAME}" || true
    fi
  fi
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t "/usr/share/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true

  WP_PATH="/usr/share/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg"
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
  echo "Done! Goshawk Hyperion v1.3 is active (Aurorae plugin: \${AURORAE_LIB})."
  echo "Tip: Run 'sudo goshawk-hyperion-sync' anytime to generate Hyperion icons for new apps or System Settings modules."
  exit 0
fi

# Zero-sudo user install
DATA_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}"
CFG_DIR="\${XDG_CONFIG_HOME:-\$HOME/.config}"
echo "==> Installing Goshawk Hyperion Global Theme v1.3 into \${DATA_DIR}..."
mkdir -p "\${HOME}/.local/bin" "\${DATA_DIR}/icons" "\${DATA_DIR}/color-schemes" "\${CFG_DIR}/Kvantum" "\${DATA_DIR}/aurorae/themes" \
  "\${DATA_DIR}/plasma/desktoptheme" "\${DATA_DIR}/plasma/look-and-feel" "\${DATA_DIR}/wallpapers" "\${DATA_DIR}/konsole"

rm -rf "\${DATA_DIR}/icons/${ICON_THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}" \
  "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/wallpapers/${THEME_NAME}"

cp -a "\${SCRIPT_DIR}/icons/${ICON_THEME_NAME}" "\${DATA_DIR}/icons/${ICON_THEME_NAME}"
cp -a "\${SCRIPT_DIR}/color-schemes/${THEME_NAME}.colors" "\${DATA_DIR}/color-schemes/${THEME_NAME}.colors"
cp -a "\${SCRIPT_DIR}/Kvantum/${THEME_NAME}" "\${CFG_DIR}/Kvantum/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/aurorae/themes/${THEME_NAME}" "\${DATA_DIR}/aurorae/themes/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/desktoptheme/${THEME_NAME}" "\${DATA_DIR}/plasma/desktoptheme/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/plasma/look-and-feel/${THEME_ID}" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}"
cp -a "\${SCRIPT_DIR}/wallpapers/${THEME_NAME}" "\${DATA_DIR}/wallpapers/${THEME_NAME}"
cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.colorscheme" "\${DATA_DIR}/konsole/${THEME_NAME}.colorscheme"
cp -a "\${SCRIPT_DIR}/konsole/${THEME_NAME}.profile" "\${DATA_DIR}/konsole/${THEME_NAME}.profile"
sed -i "s/^library=.*/library=\${AURORAE_LIB}/" "\${DATA_DIR}/plasma/look-and-feel/${THEME_ID}/contents/defaults" || true

if [[ -f "\${SCRIPT_DIR}/hyperion-icon-sync.py" ]]; then
  install -m 0755 "\${SCRIPT_DIR}/hyperion-icon-sync.py" "\${HOME}/.local/bin/goshawk-hyperion-sync"
  if [[ "\${SKIP_SCAN}" -eq 0 ]] && command -v python3 >/dev/null 2>&1; then
    "\${HOME}/.local/bin/goshawk-hyperion-sync" --force --theme-dir "\${DATA_DIR}/icons/${ICON_THEME_NAME}" || true
  fi
fi
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${DATA_DIR}/icons/${ICON_THEME_NAME}" >/dev/null 2>&1 || true

apply_user_settings "" "\${HOME}" "$(id -u)" "\${DATA_DIR}/wallpapers/${THEME_NAME}/contents/images/3840x2160.jpg"
echo ""
echo "Done! Goshawk Hyperion v1.3 is active (Aurorae plugin: \${AURORAE_LIB})."
echo "Tip: Run '~/.local/bin/goshawk-hyperion-sync' anytime to generate Hyperion icons for new apps or System Settings modules."
`;
}

export async function generateAndPackHyperionTheme(rootDir = process.cwd()): Promise<void> {
  const iconRes = generateAndPackHyperionIcons(rootDir);
  const usrShare = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share');

  // 1. Color Scheme
  const colorDir = path.join(usrShare, 'color-schemes');
  fs.mkdirSync(colorDir, { recursive: true });
  fs.writeFileSync(path.join(colorDir, `${THEME_NAME}.colors`), buildHyperionColors(), 'utf8');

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
          Authors: [{ Email: 'hello@goshawk-os.com', Name: 'Goshawk OS' }],
          Category: 'Plasma Theme',
          Description: 'Goshawk Hyperion — Chamfered carbon-titanium & solar-amber aerospace HUD Plasma 6 theme',
          Id: THEME_NAME,
          License: 'GPL-3.0-or-later',
          Name: 'Goshawk Hyperion',
          Version: '1.0',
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
      fill: '#080C14',
      fillOpacity: 0.84,
      borderColor: '#364A6C',
      borderOpacity: 0.85,
      accentColor: '#FFB020',
      chamfer: 6,
      margin: 6,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'translucent', 'widgets', 'panel-background.svg'),
    buildChamfer9SliceSvg({
      fill: '#080C14',
      fillOpacity: 0.72,
      borderColor: '#48628A',
      borderOpacity: 0.88,
      accentColor: '#FFB020',
      chamfer: 6,
      margin: 6,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'dialogs', 'background.svg'),
    buildChamfer9SliceSvg({
      fill: '#0A0F19',
      fillOpacity: 0.92,
      borderColor: '#3A4F74',
      borderOpacity: 0.9,
      accentColor: '#FFB020',
      chamfer: 7,
      margin: 10,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'translucent', 'dialogs', 'background.svg'),
    buildChamfer9SliceSvg({
      fill: '#0A0F19',
      fillOpacity: 0.82,
      borderColor: '#4C6894',
      borderOpacity: 0.92,
      accentColor: '#FFB020',
      chamfer: 7,
      margin: 10,
      includeMask: true,
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'lineedit.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'base', fill: '#070B12', fillOpacity: 0.90, borderColor: '#2F4262', borderOpacity: 0.72, accentColor: '#2F4262', chamfer: 3, margin: 5 },
      { prefix: 'hover', fill: '#0A101C', fillOpacity: 0.94, borderColor: '#7CE8FF', borderOpacity: 0.78, accentColor: '#7CE8FF', chamfer: 3, margin: 5 },
      { prefix: 'focus', fill: '#0B111E', fillOpacity: 0.96, borderColor: '#FFB020', borderOpacity: 0.92, accentColor: '#FFB020', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'frame.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'plain', fill: '#080C14', fillOpacity: 0.40, borderColor: '#2A3A54', borderOpacity: 0.55, accentColor: '#2A3A54', chamfer: 3, margin: 4 },
      { prefix: 'raised', fill: '#0C121E', fillOpacity: 0.58, borderColor: '#364A6C', borderOpacity: 0.65, accentColor: '#364A6C', chamfer: 3, margin: 4 },
      { prefix: 'sunken', fill: '#070B12', fillOpacity: 0.68, borderColor: '#2A3A54', borderOpacity: 0.62, accentColor: '#2A3A54', chamfer: 3, margin: 4 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'button.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#111827', fillOpacity: 0.90, borderColor: '#324566', borderOpacity: 0.78, accentColor: '#324566', chamfer: 3, margin: 5 },
      { prefix: 'hover', fill: '#182438', fillOpacity: 0.94, borderColor: '#7CE8FF', borderOpacity: 0.85, accentColor: '#7CE8FF', chamfer: 3, margin: 5 },
      { prefix: 'pressed', fill: '#38250C', fillOpacity: 0.95, borderColor: '#FFB020', borderOpacity: 0.95, accentColor: '#FFB020', chamfer: 3, margin: 5 },
      { prefix: 'focus', fill: '#1A202D', fillOpacity: 0.94, borderColor: '#FFB020', borderOpacity: 0.88, accentColor: '#FFB020', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'viewitem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#080B12', fillOpacity: 0.0, borderColor: '#080B12', borderOpacity: 0.0, accentColor: '#080B12', chamfer: 3, margin: 4 },
      { prefix: 'hover', fill: '#17263D', fillOpacity: 0.42, borderColor: '#7CE8FF', borderOpacity: 0.35, accentColor: '#7CE8FF', chamfer: 3, margin: 4 },
      { prefix: 'selected', fill: '#FFB020', fillOpacity: 0.22, borderColor: '#FFB020', borderOpacity: 0.58, accentColor: '#FFB020', chamfer: 3, margin: 4 },
      { prefix: 'selected+hover', fill: '#FFB020', fillOpacity: 0.30, borderColor: '#FFD47A', borderOpacity: 0.75, accentColor: '#FFD47A', chamfer: 3, margin: 4 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'listitem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#0C121D', fillOpacity: 0.0, borderColor: '#24324A', borderOpacity: 0.0, accentColor: '#24324A', chamfer: 3, margin: 5 },
      { prefix: 'pressed', fill: '#FFB020', fillOpacity: 0.26, borderColor: '#FFB020', borderOpacity: 0.65, accentColor: '#FFB020', chamfer: 3, margin: 5 },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'menubaritem.svg'),
    buildPlasmaWidgetMultiSvg([
      { prefix: 'normal', fill: '#0A0E16', fillOpacity: 0.0, borderColor: '#0A0E16', borderOpacity: 0.0, accentColor: '#0A0E16', chamfer: 3, margin: 3 },
      { prefix: 'hover', fill: '#17243A', fillOpacity: 0.68, borderColor: '#FFB020', borderOpacity: 0.72, accentColor: '#FFB020', chamfer: 3, margin: 3 },
      { prefix: 'pressed', fill: '#FFB020', fillOpacity: 0.28, borderColor: '#FFD88A', borderOpacity: 0.85, accentColor: '#FFD88A', chamfer: 3, margin: 3 },
    ]),
    'utf8'
  );
  fs.writeFileSync(path.join(dtDir, 'widgets', 'tasks.svg'), buildPlasmaTasksSvg(), 'utf8');
  fs.writeFileSync(
    path.join(dtDir, 'widgets', 'bar_meter_horizontal.svg'),
    `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 20" width="60" height="20">
  <rect id="bar-inactive-center" x="2" y="2" width="24" height="6" fill="#1A2438"/>
  <rect id="bar-active-center" x="2" y="12" width="24" height="6" fill="#FFB020"/>
</svg>`,
    'utf8'
  );

  // Plasma System Tray themed SVGs
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'audio.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'audio-volume-high', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#DCE8F7"/><path d="M15 7c2 2 2 6 0 8M18 4c3 4 3 10 0 14" fill="none" stroke="#FFB020" stroke-width="1.6"/>' },
      { id: 'audio-volume-medium', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#DCE8F7"/><path d="M15 7c2 2 2 6 0 8" fill="none" stroke="#FFB020" stroke-width="1.6"/>' },
      { id: 'audio-volume-low', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#DCE8F7"/><path d="M15 9c1 1 1 3 0 4" fill="none" stroke="#7CE8FF" stroke-width="1.6"/>' },
      { id: 'audio-volume-muted', content: '<path d="M3 8h4l5-4v14l-5-4H3z" fill="#8696B0"/><path d="M15 8l5 6M20 8l-5 6" fill="none" stroke="#FF4766" stroke-width="1.8"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'network.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'network-wireless-connected-100', content: '<path d="M3 8c4-4 12-4 16 0" fill="none" stroke="#7CE8FF" stroke-width="1.6"/><path d="M6 12c3-3 7-3 10 0" fill="none" stroke="#FFB020" stroke-width="1.6"/><circle cx="11" cy="17" r="2" fill="#FFB020"/>' },
      { id: 'network-wired-activated', content: '<path d="M4 5h14v10h-4v3H8v-3H4z" fill="none" stroke="#7CE8FF" stroke-width="1.6"/><path d="M8 8v4M11 8v4M14 8v4" stroke="#FFB020" stroke-width="1.5"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'battery.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'Battery', content: '<rect x="2" y="6" width="16" height="10" fill="none" stroke="#7CE8FF" stroke-width="1.5"/><rect x="18" y="9" width="2" height="4" fill="#7CE8FF"/><rect x="5" y="9" width="10" height="4" fill="#FFB020"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'bluetooth.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'preferences-system-bluetooth', content: '<path d="M7 7l8 8-4 4V3l4 4-8 8" fill="none" stroke="#7CE8FF" stroke-width="1.6"/>' },
    ]),
    'utf8'
  );
  fs.writeFileSync(
    path.join(dtDir, 'icons', 'notifications.svg'),
    buildPlasmaTrayIconSvg([
      { id: 'notifications', content: '<path d="M11 4l5 4 1 8H5l1-8z" fill="none" stroke="#FFB020" stroke-width="1.5"/><path d="M9 19h4" stroke="#7CE8FF" stroke-width="1.6"/>' },
    ]),
    'utf8'
  );

  // 3. Kvantum Theme
  const kvDir = path.join(usrShare, 'Kvantum', THEME_NAME);
  fs.rmSync(kvDir, { recursive: true, force: true });
  fs.mkdirSync(kvDir, { recursive: true });
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.kvconfig`), buildKvantumConfig(), 'utf8');
  fs.writeFileSync(path.join(kvDir, `${THEME_NAME}.svg`), buildKvantumSvg(), 'utf8');

  // 4. Aurorae Window Decorations (28x28 crisp chamfered aerospace buttons with `-center` IDs)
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
      (ox, c) => `<path d="M ${ox + 9.5} 9.5 L ${ox + 18.5} 18.5 M ${ox + 18.5} 9.5 L ${ox + 9.5} 18.5" fill="none" stroke="${c}" stroke-width="2.0" stroke-linecap="square"/>`,
      '#FF4766',
      '#FF4D6D'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'maximize.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<rect x="${ox + 9.5}" y="9.5" width="9" height="9" fill="none" stroke="${c}" stroke-width="1.9"/>`,
      '#FFB020',
      '#FFB020'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'restore.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9} 12 L ${ox + 16} 12 L ${ox + 16} 19 L ${ox + 9} 19 Z M ${ox + 12} 9 L ${ox + 19} 9 L ${ox + 19} 16" fill="none" stroke="${c}" stroke-width="1.75"/>`,
      '#FFB020',
      '#FFB020'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'minimize.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9} 16.5 L ${ox + 19} 16.5" fill="none" stroke="${c}" stroke-width="2.1" stroke-linecap="square"/>`,
      '#7CE8FF',
      '#7CE8FF'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepabove.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9.5} 16.5 L ${ox + 14} 11 L ${ox + 18.5} 16.5" fill="none" stroke="${c}" stroke-width="1.85"/>`,
      '#7CE8FF',
      '#7CE8FF'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'keepbelow.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<path d="M ${ox + 9.5} 11.5 L ${ox + 14} 17 L ${ox + 18.5} 11.5" fill="none" stroke="${c}" stroke-width="1.85"/>`,
      '#7CE8FF',
      '#7CE8FF'
    ),
    'utf8'
  );
  fs.writeFileSync(
    path.join(auDir, 'alldesktops.svg'),
    buildAuroraeButtonSvg(
      (ox, c) => `<circle cx="${ox + 14}" cy="14" r="3.4" fill="none" stroke="${c}" stroke-width="1.8"/>`,
      '#7CE8FF',
      '#7CE8FF'
    ),
    'utf8'
  );

  // 5. 4K Orbital Wallpaper (3840x2160 PNG + web preview JPG)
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
          Name: 'Goshawk Hyperion',
        },
      },
      null,
      2
    ),
    'utf8'
  );
  const srcWallpaper = path.resolve(rootDir, GENERATED_WALLPAPER_REL);
  const wpInput: string | Buffer = fs.existsSync(srcWallpaper)
    ? srcWallpaper
    : Buffer.from(buildFallbackWallpaperSvg(), 'utf8');
  const wpJpgPath = path.join(wpDir, 'contents', 'images', '3840x2160.jpg');
  await sharp(wpInput).resize(3840, 2160, { fit: 'cover' }).jpeg({ quality: 92, mozjpeg: true }).toFile(wpJpgPath);
  const previewImgBuf = await sharp(wpInput).resize(1280, 720, { fit: 'cover' }).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
  const previewPngBuf = await sharp(wpInput).resize(1024, 576, { fit: 'cover' }).png({ compressionLevel: 9, palette: true }).toBuffer();
  const webPreviewPath = path.resolve(rootDir, 'public', 'goshawk-hyperion-preview', 'hyperion-wallpaper.jpg');
  await sharp(wpInput).resize(1600, 900, { fit: 'cover' }).jpeg({ quality: 90, mozjpeg: true }).toFile(webPreviewPath);

  // 6. Global Theme (Look-and-Feel + Orbital Reticle Splash)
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
            'Extremely futuristic 22nd-century aerospace quantum-HUD Global Theme for KDE Plasma 6 — chamfered carbon-titanium chrome, solar-amber & cryo-ion accents, 155 handcrafted icons, orbital splash, SDDM login & 4K wallpaper.',
          EnabledByDefault: true,
          Id: THEME_ID,
          License: 'GPL-3.0-or-later',
          Name: 'Goshawk Hyperion',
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
  fs.writeFileSync(path.join(lafDir, 'contents', 'layouts', 'org.kde.plasma.desktop-layout.js'), buildLookAndFeelLayoutJs(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'splash', 'Splash.qml'), buildSplashQml(), 'utf8');
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'preview.png'), previewPngBuf);
  fs.writeFileSync(path.join(lafDir, 'contents', 'previews', 'fullscreenpreview.png'), previewPngBuf);
  fs.writeFileSync(path.join(lafDir, 'contents', 'splash', 'images', 'background.jpg'), previewImgBuf);
  const logoSvgPath = path.join(iconRes.themeDir, 'start-button.svg');
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(lafDir, 'contents', 'splash', 'images', 'goshawk-hyperion-logo.svg'));
  }

  // 7. Native Qt6 SDDM Theme
  const sddmDir = path.join(usrShare, 'sddm', 'themes', THEME_NAME);
  fs.rmSync(sddmDir, { recursive: true, force: true });
  fs.mkdirSync(sddmDir, { recursive: true });
  fs.writeFileSync(
    path.join(sddmDir, 'metadata.desktop'),
    `[SddmGreeterTheme]
Name=Goshawk Hyperion
Description=Futuristic 22nd-century aerospace carbon-titanium & solar-amber SDDM login deck
Author=Goshawk OS
Copyright=(c) Goshawk OS
License=GPL-3.0-or-later
Type=sddm-theme
Version=1.0
Website=https://goshawk-os.com
Screenshot=background.jpg
MainScript=Main.qml
ConfigFile=theme.conf
Theme-Id=goshawk-hyperion
Theme-API=2.0
QtVersion=6
`,
    'utf8'
  );
  fs.writeFileSync(path.join(sddmDir, 'theme.conf'), '[General]\nbackground=background.jpg\ntype=image\n', 'utf8');
  fs.writeFileSync(path.join(sddmDir, 'Main.qml'), buildSddmMainQml(), 'utf8');
  await sharp(wpInput).resize(1920, 1080, { fit: 'cover' }).jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(sddmDir, 'background.jpg'));
  if (fs.existsSync(logoSvgPath)) {
    fs.copyFileSync(logoSvgPath, path.join(sddmDir, 'logo.svg'));
    await sharp(fs.readFileSync(logoSvgPath)).resize(256, 256).png({ compressionLevel: 9 }).toFile(path.join(sddmDir, 'logo.png'));
  }

  // 8. Konsole Color Scheme & Profile
  const konsoleDir = path.join(usrShare, 'konsole');
  fs.mkdirSync(konsoleDir, { recursive: true });
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), buildKonsoleColorScheme(), 'utf8');
  fs.writeFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), buildKonsoleProfile(), 'utf8');

  // 9. Pack complete standalone Global Theme + Icons archive into public/goshawk-hyperion-theme.tar.gz
  const outTar = path.resolve(rootDir, 'public', 'goshawk-hyperion-theme.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-hyperion-theme-pack-'));
  const pkgRoot = path.join(tmpRoot, 'goshawk-hyperion-theme');
  try {
    for (const sub of [
      'icons',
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
      fs.mkdirSync(path.join(pkgRoot, sub), { recursive: true });
    }
    execFileSync('cp', ['-a', iconRes.themeDir, path.join(pkgRoot, 'icons', ICON_THEME_NAME)], { stdio: 'pipe' });
    fs.copyFileSync(path.join(colorDir, `${THEME_NAME}.colors`), path.join(pkgRoot, 'color-schemes', `${THEME_NAME}.colors`));
    execFileSync('cp', ['-a', kvDir, path.join(pkgRoot, 'Kvantum', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', auDir, path.join(pkgRoot, 'aurorae', 'themes', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', dtDir, path.join(pkgRoot, 'plasma', 'desktoptheme', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', lafDir, path.join(pkgRoot, 'plasma', 'look-and-feel', THEME_ID)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', wpDir, path.join(pkgRoot, 'wallpapers', THEME_NAME)], { stdio: 'pipe' });
    execFileSync('cp', ['-a', sddmDir, path.join(pkgRoot, 'sddm', 'themes', THEME_NAME)], { stdio: 'pipe' });
    fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.colorscheme`), path.join(pkgRoot, 'konsole', `${THEME_NAME}.colorscheme`));
    fs.copyFileSync(path.join(konsoleDir, `${THEME_NAME}.profile`), path.join(pkgRoot, 'konsole', `${THEME_NAME}.profile`));
    fs.writeFileSync(path.join(pkgRoot, 'gtk', 'goshawk-hyperion.css'), buildGtkHyperionCss(), 'utf8');

    const syncSrc = path.resolve(rootDir, 'scripts', 'hyperion-icon-sync.py');
    if (fs.existsSync(syncSrc)) {
      fs.copyFileSync(syncSrc, path.join(pkgRoot, 'hyperion-icon-sync.py'));
      fs.chmodSync(path.join(pkgRoot, 'hyperion-icon-sync.py'), 0o755);
      const isoBinDir = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'local', 'bin');
      fs.mkdirSync(isoBinDir, { recursive: true });
      const isoSyncDst = path.join(isoBinDir, 'goshawk-hyperion-sync');
      fs.copyFileSync(syncSrc, isoSyncDst);
      fs.chmodSync(isoSyncDst, 0o755);
    }

    const instPath = path.join(pkgRoot, 'install-goshawk-hyperion-theme.sh');
    fs.writeFileSync(instPath, buildThemeInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'goshawk-hyperion-theme'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[HyperionTheme] Packed complete Global Theme suite -> ${outTar} (${kb} KB)`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    fs.rmSync(iconRes.themeDir, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  generateAndPackHyperionTheme()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[HyperionTheme] Error:', err);
      process.exit(1);
    });
}
