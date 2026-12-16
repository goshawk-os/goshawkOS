/**
 * Goshawk Prism — Complete KDE Plasma 6 System Settings (KCM) Neon Icon Set
 * Zero-background floating frosted translucent glass + electric blue-to-emerald neon SVGs
 * covering every System Settings sidebar category, KCM page, and KInfoCenter module.
 * QtSvg / KDE Plasma 6 safe (no SVG filters, pure layered neon strokes & glass gradients).
 */

function defs(id: string): string {
  return `<defs>
  <linearGradient id="${id}-n" x1="8%" y1="92%" x2="92%" y2="8%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="${id}-nh" x1="0%" y1="50%" x2="100%" y2="50%">
    <stop offset="0%" stop-color="#1E82FF"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#34FBA8"/>
  </linearGradient>
  <linearGradient id="${id}-nv" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0%" stop-color="#34FBA8"/>
    <stop offset="50%" stop-color="#00DBFF"/>
    <stop offset="100%" stop-color="#1E82FF"/>
  </linearGradient>
  <linearGradient id="${id}-g" x1="10%" y1="8%" x2="90%" y2="92%">
    <stop offset="0%" stop-color="#9AC6E6" stop-opacity="0.50"/>
    <stop offset="48%" stop-color="#2D4C6A" stop-opacity="0.62"/>
    <stop offset="100%" stop-color="#0D1D2E" stop-opacity="0.84"/>
  </linearGradient>
  <linearGradient id="${id}-gl" x1="12%" y1="6%" x2="88%" y2="94%">
    <stop offset="0%" stop-color="#D6EEFF" stop-opacity="0.56"/>
    <stop offset="45%" stop-color="#6A95B8" stop-opacity="0.34"/>
    <stop offset="100%" stop-color="#182C42" stop-opacity="0.66"/>
  </linearGradient>
  <linearGradient id="${id}-b" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#EBF8FF" stop-opacity="0.88"/>
    <stop offset="48%" stop-color="#7AC6EE" stop-opacity="0.44"/>
    <stop offset="100%" stop-color="#34FBA8" stop-opacity="0.66"/>
  </linearGradient>
  <linearGradient id="${id}-s" x1="0%" y1="0%" x2="65%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.44"/>
    <stop offset="50%" stop-color="#C2E9FF" stop-opacity="0.12"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
</defs>`;
}

function np(d: string, id: string, w = 2.6, grad: 'n' | 'nh' | 'nv' = 'n'): string {
  const g = `url(#${id}-${grad})`;
  return [
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 3.5).toFixed(1)}" stroke-opacity="0.16" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 2.0).toFixed(1)}" stroke-opacity="0.36" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="#E8FFFF" stroke-width="${Math.max(0.85, w * 0.35).toFixed(2)}" stroke-opacity="0.84" stroke-linecap="round" stroke-linejoin="round"/>`,
  ].join('\n  ');
}

function nc(cx: number, cy: number, r: number, id: string, w = 2.6, fill = 'none'): string {
  const g = `url(#${id}-n)`;
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${g}" stroke-width="${(w * 3.5).toFixed(1)}" stroke-opacity="0.16"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${(w * 2.0).toFixed(1)}" stroke-opacity="0.36"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E8FFFF" stroke-width="${Math.max(0.85, w * 0.35).toFixed(2)}" stroke-opacity="0.84"/>`,
  ].join('\n  ');
}

function nr(x: number, y: number, w: number, h: number, rx: number, id: string, sw = 2.4): string {
  const g = `url(#${id}-n)`;
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="${g}" stroke-width="${(sw * 3.4).toFixed(1)}" stroke-opacity="0.15"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="${g}" stroke-width="${(sw * 1.9).toFixed(1)}" stroke-opacity="0.35"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="${g}" stroke-width="${sw}" stroke-opacity="0.98"/>`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="#E8FFFF" stroke-width="${Math.max(0.8, sw * 0.34).toFixed(2)}" stroke-opacity="0.82"/>`,
  ].join('\n  ');
}

function nt(text: string, id: string, x = 64, y = 78, size = 34): string {
  const g = `url(#${id}-nh)`;
  const a = `x="${x}" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="${size}" font-weight="800"`;
  return [
    `<text ${a} fill="none" stroke="${g}" stroke-width="6.0" stroke-opacity="0.18" stroke-linejoin="round">${text}</text>`,
    `<text ${a} fill="none" stroke="${g}" stroke-width="2.4" stroke-opacity="0.45" stroke-linejoin="round">${text}</text>`,
    `<text ${a} fill="${g}">${text}</text>`,
    `<text ${a} fill="#EEFFFF" fill-opacity="0.5">${text}</text>`,
  ].join('\n  ');
}

function wrap(id: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
${defs(id)}
  ${body}
</svg>
`;
}

export function buildSystemSettingsIcons(): Record<string, string> {
  const s: Record<string, string> = {};

  // 1. Quick Settings / Desktop Sliders
  s['preferences-desktop'] = wrap(
    'sdesk',
    `
    <ellipse cx="64" cy="116" rx="42" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="18" width="100" height="84" rx="14" fill="url(#sdesk-g)" stroke="url(#sdesk-b)" stroke-width="1.8"/>
    <path d="M 18 22 L 110 22 L 110 52 C 80 44 48 46 18 56 Z" fill="url(#sdesk-s)"/>
    ${nr(14, 18, 100, 84, 14, 'sdesk', 2.4)}
    ${np('M 30 42 L 98 42 M 30 62 L 98 62 M 30 82 L 98 82', 'sdesk', 2.4, 'nh')}
    ${nc(48, 42, 7.5, 'sdesk', 2.4, 'url(#sdesk-gl)')}
    ${nc(80, 62, 7.5, 'sdesk', 2.4, 'url(#sdesk-gl)')}
    ${nc(54, 82, 7.5, 'sdesk', 2.4, 'url(#sdesk-gl)')}
    `
  );

  // 2. Global Theme (Prism Diamond & Orbit Ring)
  s['preferences-desktop-theme-global'] = wrap(
    'sglob',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sglob-g)" stroke="url(#sglob-b)" stroke-width="1.8"/>
    <path d="M 28 36 A 42 42 0 0 1 100 36 C 80 48 48 48 28 36 Z" fill="url(#sglob-s)"/>
    ${nc(64, 62, 46, 'sglob', 2.5)}
    <polygon points="64,24 92,62 64,100 36,62" fill="url(#sglob-gl)" stroke="url(#sglob-b)" stroke-width="1.4"/>
    ${np('M 64 24 L 92 62 L 64 100 L 36 62 Z M 36 62 L 92 62 M 64 24 L 64 100', 'sglob', 2.2)}
    `
  );

  // 3. Colors (Frosted Artist Palette with Neon Paint Drops)
  s['preferences-desktop-color'] = wrap(
    'scol',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 64 16 C 34 16 14 38 14 64 C 14 90 36 108 62 108 C 72 108 78 102 78 94 C 78 88 74 84 74 79 C 74 74 78 70 84 70 L 94 70 C 106 70 114 60 114 48 C 114 28 92 16 64 16 Z" fill="url(#scol-g)" stroke="url(#scol-b)" stroke-width="1.8"/>
    <path d="M 24 44 C 44 30 82 26 104 42 C 84 48 52 50 24 54 Z" fill="url(#scol-s)"/>
    ${np('M 64 16 C 34 16 14 38 14 64 C 14 90 36 108 62 108 C 72 108 78 102 78 94 C 78 88 74 84 74 79 C 74 74 78 70 84 70 L 94 70 C 106 70 114 60 114 48 C 114 28 92 16 64 16 Z', 'scol', 2.5)}
    ${nc(42, 46, 7.5, 'scol', 2.2, '#1E82FF')}
    ${nc(66, 36, 7.5, 'scol', 2.2, '#00DBFF')}
    ${nc(90, 46, 7.5, 'scol', 2.2, '#34FBA8')}
    ${nc(38, 72, 7.5, 'scol', 2.2, '#80E8FF')}
    ${nc(58, 90, 6.5, 'scol', 2.0, '#091523')}
    `
  );

  // 4. Application Style (Frosted App Window with Controls)
  s['preferences-desktop-theme-applications'] = wrap(
    'sapp',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#sapp-g)" stroke="url(#sapp-b)" stroke-width="1.8"/>
    <path d="M 18 24 L 110 24 L 110 44 L 18 44 Z" fill="url(#sapp-s)"/>
    ${nr(14, 20, 100, 84, 12, 'sapp', 2.4)}
    ${np('M 14 42 L 114 42', 'sapp', 2.0, 'nh')}
    <rect x="26" y="54" width="38" height="16" rx="5" fill="url(#sapp-gl)"/>
    ${nr(26, 54, 38, 16, 5, 'sapp', 2.0)}
    <rect x="26" y="78" width="76" height="14" rx="5" fill="url(#sapp-gl)"/>
    ${nr(26, 78, 76, 14, 5, 'sapp', 2.0)}
    ${nc(88, 62, 9, 'sapp', 2.2, 'url(#sapp-gl)')}
    <circle cx="88" cy="62" r="3.5" fill="#34FBA8"/>
    `
  );

  // 5. Plasma Style (Floating Panel + Neon K-Wave)
  s['preferences-desktop-plasma-theme'] = wrap(
    'splas',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="18" width="100" height="72" rx="12" fill="url(#splas-g)" stroke="url(#splas-b)" stroke-width="1.8"/>
    <path d="M 18 22 L 110 22 L 110 48 C 80 40 48 42 18 52 Z" fill="url(#splas-s)"/>
    ${nr(14, 18, 100, 72, 12, 'splas', 2.4)}
    <rect x="22" y="96" width="84" height="14" rx="7" fill="url(#splas-gl)"/>
    ${nr(22, 96, 84, 14, 7, 'splas', 2.2)}
    ${np('M 54 34 L 74 54 L 54 74', 'splas', 3.0)}
    ${nc(42, 42, 4.5, 'splas', 2.0, '#00DBFF')}
    ${nc(38, 64, 5.5, 'splas', 2.0, '#34FBA8')}
    `
  );

  // 6. Window Decorations (Window Header + Neon Min/Max/Close)
  s['preferences-desktop-theme-windowdecorations'] = wrap(
    'swdec',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#swdec-g)" stroke="url(#swdec-b)" stroke-width="1.8"/>
    <path d="M 16 22 L 112 22 L 112 46 L 16 46 Z" fill="url(#swdec-s)"/>
    ${nr(14, 20, 100, 84, 12, 'swdec', 2.6)}
    ${np('M 14 48 L 114 48', 'swdec', 2.2, 'nh')}
    ${nc(96, 34, 6.5, 'swdec', 2.2, '#FF2E6E')}
    ${nc(78, 34, 6.5, 'swdec', 2.2, '#34FBA8')}
    ${nc(60, 34, 6.5, 'swdec', 2.2, '#00DBFF')}
    ${np('M 28 66 L 76 66 M 28 80 L 98 80', 'swdec', 2.2, 'nh')}
    `
  );

  // 7. Text & Fonts ("Aa" Glowing Typography)
  s['preferences-desktop-font'] = wrap(
    'sfont',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="16" y="18" width="96" height="90" rx="16" fill="url(#sfont-g)" stroke="url(#sfont-b)" stroke-width="1.8"/>
    <path d="M 20 22 L 108 22 L 108 54 C 78 44 50 46 20 58 Z" fill="url(#sfont-s)"/>
    ${nr(16, 18, 96, 90, 16, 'sfont', 2.4)}
    ${nt('Aa', 'sfont', 64, 80, 46)}
    `
  );

  // 8. Icons (2x2 Frosted Neon App Icons)
  s['preferences-desktop-icons'] = wrap(
    'sicon',
    `
    <ellipse cx="64" cy="116" rx="42" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="18" y="18" width="40" height="40" rx="10" fill="url(#sicon-g)" stroke="url(#sicon-b)" stroke-width="1.6"/>
    <rect x="70" y="18" width="40" height="40" rx="10" fill="url(#sicon-gl)" stroke="url(#sicon-b)" stroke-width="1.6"/>
    <rect x="18" y="70" width="40" height="40" rx="10" fill="url(#sicon-gl)" stroke="url(#sicon-b)" stroke-width="1.6"/>
    <rect x="70" y="70" width="40" height="40" rx="10" fill="url(#sicon-g)" stroke="url(#sicon-b)" stroke-width="1.6"/>
    ${nr(18, 18, 40, 40, 10, 'sicon', 2.2)}
    ${nr(70, 18, 40, 40, 10, 'sicon', 2.2)}
    ${nr(18, 70, 40, 40, 10, 'sicon', 2.2)}
    ${nr(70, 70, 40, 40, 10, 'sicon', 2.2)}
    ${nc(38, 38, 8, 'sicon', 2.0)}
    ${np('M 82 38 L 98 38 M 90 30 L 90 46', 'sicon', 2.2)}
    ${np('M 28 96 L 38 82 L 48 96 Z', 'sicon', 2.0)}
    ${np('M 80 84 L 100 84 L 90 100 Z', 'sicon', 2.0)}
    `
  );

  // 9. Cursors (Frosted Glass Pointer with Neon Edge)
  s['preferences-desktop-cursors'] = wrap(
    'scur',
    `
    <ellipse cx="64" cy="116" rx="34" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 30 16 L 30 98 L 52 78 L 68 110 L 82 103 L 66 72 L 96 72 Z" fill="url(#scur-g)" stroke="url(#scur-b)" stroke-width="1.8"/>
    <path d="M 34 24 L 34 62 L 66 54 Z" fill="url(#scur-s)"/>
    ${np('M 30 16 L 30 98 L 52 78 L 68 110 L 82 103 L 66 72 L 96 72 Z', 'scur', 2.8)}
    `
  );

  // 10. Wallpaper (Frosted Landscape Frame + Neon Mountain & Sun)
  s['preferences-desktop-wallpaper'] = wrap(
    'swall',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#swall-g)" stroke="url(#swall-b)" stroke-width="1.8"/>
    <path d="M 18 24 L 110 24 L 110 52 C 78 44 48 46 18 56 Z" fill="url(#swall-s)"/>
    ${nr(14, 20, 100, 84, 12, 'swall', 2.4)}
    <path d="M 22 96 L 52 58 L 74 82 L 88 66 L 106 96 Z" fill="url(#swall-gl)"/>
    ${np('M 22 96 L 52 58 L 74 82 L 88 66 L 106 96', 'swall', 2.4)}
    ${nc(88, 42, 9, 'swall', 2.2, '#34FBA8')}
    `
  );

  // 11. Splash Screen / Boot Animation (Neon Starburst inside Ring)
  s['preferences-desktop-plasma'] = wrap(
    'sspl',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sspl-g)" stroke="url(#sspl-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'sspl', 2.4)}
    <path d="M 64 26 L 73 53 L 100 62 L 73 71 L 64 98 L 55 71 L 28 62 L 55 53 Z" fill="url(#sspl-gl)"/>
    ${np('M 64 26 L 73 53 L 100 62 L 73 71 L 64 98 L 55 71 L 28 62 L 55 53 Z', 'sspl', 2.4)}
    `
  );

  // 12. Login Screen SDDM (Avatar + Password Pill)
  s['preferences-system-login'] = wrap(
    'slog',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="18" width="100" height="88" rx="14" fill="url(#slog-g)" stroke="url(#slog-b)" stroke-width="1.8"/>
    <path d="M 18 22 L 110 22 L 110 48 C 80 40 48 42 18 52 Z" fill="url(#slog-s)"/>
    ${nr(14, 18, 100, 88, 14, 'slog', 2.4)}
    ${nc(64, 46, 13, 'slog', 2.4, 'url(#slog-gl)')}
    <rect x="30" y="72" width="68" height="20" rx="10" fill="url(#slog-gl)"/>
    ${nr(30, 72, 68, 20, 10, 'slog', 2.2)}
    <circle cx="46" cy="82" r="3.5" fill="#00DBFF"/>
    <circle cx="60" cy="82" r="3.5" fill="#00DBFF"/>
    <circle cx="74" cy="82" r="3.5" fill="#34FBA8"/>
    <circle cx="86" cy="82" r="3.5" fill="#34FBA8"/>
    `
  );

  // 13. Keyboard
  s['preferences-desktop-keyboard'] = wrap(
    'skbd',
    `
    <ellipse cx="64" cy="112" rx="48" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="10" y="30" width="108" height="68" rx="12" fill="url(#skbd-g)" stroke="url(#skbd-b)" stroke-width="1.8"/>
    <path d="M 14 34 L 114 34 L 114 56 C 82 48 46 50 14 58 Z" fill="url(#skbd-s)"/>
    ${nr(10, 30, 108, 68, 12, 'skbd', 2.4)}
    ${nr(22, 44, 14, 12, 3, 'skbd', 1.8)}
    ${nr(42, 44, 14, 12, 3, 'skbd', 1.8)}
    ${nr(62, 44, 14, 12, 3, 'skbd', 1.8)}
    ${nr(82, 44, 24, 12, 3, 'skbd', 1.8)}
    ${nr(22, 62, 18, 12, 3, 'skbd', 1.8)}
    ${nr(46, 62, 14, 12, 3, 'skbd', 1.8)}
    ${nr(66, 62, 14, 12, 3, 'skbd', 1.8)}
    ${nr(86, 62, 20, 12, 3, 'skbd', 1.8)}
    ${nr(36, 80, 56, 10, 3, 'skbd', 2.0)}
    `
  );

  // 14. Mouse
  s['preferences-desktop-mouse'] = wrap(
    'smou',
    `
    <ellipse cx="64" cy="118" rx="28" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="34" y="14" width="60" height="98" rx="30" fill="url(#smou-g)" stroke="url(#smou-b)" stroke-width="1.8"/>
    <path d="M 38 40 C 38 22 50 18 64 18 C 78 18 90 22 90 40 L 90 54 C 72 48 56 48 38 54 Z" fill="url(#smou-s)"/>
    ${nr(34, 14, 60, 98, 30, 'smou', 2.6)}
    ${np('M 64 14 L 64 52 M 34 52 L 94 52', 'smou', 2.0)}
    <rect x="59" y="28" width="10" height="18" rx="5" fill="#00DBFF"/>
    ${nr(59, 28, 10, 18, 5, 'smou', 1.8)}
    `
  );

  // 15. Touchpad
  s['preferences-desktop-touchpad'] = wrap(
    'stpd',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="86" rx="12" fill="url(#stpd-g)" stroke="url(#stpd-b)" stroke-width="1.8"/>
    <path d="M 18 24 L 110 24 L 110 56 C 78 46 48 48 18 60 Z" fill="url(#stpd-s)"/>
    ${nr(14, 20, 100, 86, 12, 'stpd', 2.4)}
    ${np('M 14 82 L 114 82 M 64 82 L 64 106', 'stpd', 2.2)}
    ${nc(64, 52, 12, 'stpd', 2.2)}
    ${np('M 42 52 A 22 22 0 0 1 86 52', 'stpd', 2.0)}
    `
  );

  // 16. Drawing Tablet
  s['preferences-desktop-tablet'] = wrap(
    'stab',
    `
    <ellipse cx="64" cy="114" rx="46" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="12" y="26" width="96" height="74" rx="10" fill="url(#stab-g)" stroke="url(#stab-b)" stroke-width="1.8"/>
    ${nr(12, 26, 96, 74, 10, 'stab', 2.4)}
    ${np('M 30 26 L 30 100', 'stab', 2.0)}
    ${np('M 44 78 C 54 58 68 82 82 54', 'stab', 2.2)}
    ${np('M 74 70 L 114 22', 'stab', 3.2)}
    `
  );

  // 17. Touchscreen
  s['preferences-desktop-touchscreen'] = wrap(
    'stsc',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="16" y="18" width="96" height="82" rx="12" fill="url(#stsc-g)" stroke="url(#stsc-b)" stroke-width="1.8"/>
    ${nr(16, 18, 96, 82, 12, 'stsc', 2.4)}
    ${nc(64, 56, 10, 'stsc', 2.2, '#00DBFF')}
    ${nc(64, 56, 22, 'stsc', 2.0)}
    ${np('M 64 56 L 78 92', 'stsc', 2.6)}
    `
  );

  // 18. Virtual Keyboard
  s['preferences-desktop-keyboard-virtual'] = wrap(
    'svkb',
    `
    <ellipse cx="64" cy="114" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#svkb-g)" stroke="url(#svkb-b)" stroke-width="1.8"/>
    ${nr(14, 20, 100, 84, 12, 'svkb', 2.4)}
    ${np('M 28 38 L 98 38', 'svkb', 2.2, 'nh')}
    <rect x="24" y="54" width="80" height="40" rx="7" fill="url(#svkb-gl)"/>
    ${nr(24, 54, 80, 40, 7, 'svkb', 2.0)}
    ${np('M 34 66 L 44 66 M 52 66 L 62 66 M 70 66 L 80 66 M 88 66 L 94 66 M 42 82 L 86 82', 'svkb', 2.4, 'nh')}
    `
  );

  // 19. Night Light (Crescent Moon + Neon Stars)
  s['preferences-desktop-display-nightcolor'] = wrap(
    'snit',
    `
    <ellipse cx="64" cy="116" rx="36" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 78 18 A 44 44 0 1 0 108 82 A 34 34 0 1 1 78 18 Z" fill="url(#snit-g)" stroke="url(#snit-b)" stroke-width="1.8"/>
    ${np('M 78 18 A 44 44 0 1 0 108 82 A 34 34 0 1 1 78 18 Z', 'snit', 2.6)}
    ${np('M 92 26 L 95 35 L 104 38 L 95 41 L 92 50 L 89 41 L 80 38 L 89 35 Z', 'snit', 2.0)}
    ${nc(104, 60, 3.5, 'snit', 1.8, '#34FBA8')}
    `
  );

  // 20. Color Management / Display Gamma (Tri-Prism Rings)
  s['preferences-desktop-display-color'] = wrap(
    'sgam',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="44" r="28" fill="url(#sgam-g)" fill-opacity="0.72"/>
    <circle cx="44" cy="78" r="28" fill="url(#sgam-g)" fill-opacity="0.72"/>
    <circle cx="84" cy="78" r="28" fill="url(#sgam-g)" fill-opacity="0.72"/>
    ${nc(64, 44, 28, 'sgam', 2.4)}
    ${nc(44, 78, 28, 'sgam', 2.4)}
    ${nc(84, 78, 28, 'sgam', 2.4)}
    `
  );

  // 21. Sound / Audio
  s['preferences-desktop-sound'] = wrap(
    'ssnd',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 18 46 L 40 46 L 68 22 L 68 106 L 40 82 L 18 82 Z" fill="url(#ssnd-g)" stroke="url(#ssnd-b)" stroke-width="1.8"/>
    <path d="M 22 50 L 42 50 L 64 30 L 64 56 L 22 58 Z" fill="url(#ssnd-s)"/>
    ${np('M 18 46 L 40 46 L 68 22 L 68 106 L 40 82 L 18 82 Z', 'ssnd', 2.6)}
    ${np('M 82 46 A 22 22 0 0 1 82 82', 'ssnd', 2.6, 'nv')}
    ${np('M 96 32 A 38 38 0 0 1 96 96', 'ssnd', 2.6, 'nv')}
    `
  );

  // 22. Accessibility
  s['preferences-desktop-accessibility'] = wrap(
    'sacc',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sacc-g)" stroke="url(#sacc-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'sacc', 2.5)}
    ${nc(64, 36, 8, 'sacc', 2.2, '#00DBFF')}
    ${np('M 36 54 L 92 54 M 64 54 L 64 74 M 64 74 L 46 96 M 64 74 L 82 96', 'sacc', 2.8)}
    `
  );

  // 23. Wi-Fi & Networking
  s['preferences-system-network'] = wrap(
    'snet',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 16 46 A 68 68 0 0 1 112 46 L 64 102 Z" fill="url(#snet-g)" fill-opacity="0.65"/>
    ${np('M 16 46 A 68 68 0 0 1 112 46', 'snet', 3.0, 'nh')}
    ${np('M 30 62 A 48 48 0 0 1 98 62', 'snet', 3.0, 'nh')}
    ${np('M 44 78 A 28 28 0 0 1 84 78', 'snet', 3.0, 'nh')}
    ${nc(64, 98, 8, 'snet', 2.6, '#34FBA8')}
    `
  );

  // 24. Network Proxy
  s['preferences-system-network-proxy'] = wrap(
    'sprx',
    `
    <ellipse cx="64" cy="116" rx="42" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="24" width="38" height="34" rx="8" fill="url(#sprx-g)" stroke="url(#sprx-b)" stroke-width="1.6"/>
    <rect x="76" y="70" width="38" height="34" rx="8" fill="url(#sprx-g)" stroke="url(#sprx-b)" stroke-width="1.6"/>
    ${nr(14, 24, 38, 34, 8, 'sprx', 2.4)}
    ${nr(76, 70, 38, 34, 8, 'sprx', 2.4)}
    ${np('M 56 38 L 96 38 L 96 62 M 88 54 L 96 62 L 104 54', 'sprx', 2.4)}
    ${np('M 72 88 L 32 88 L 32 66 M 24 74 L 32 66 L 40 74', 'sprx', 2.4)}
    `
  );

  // 25. Windows Shares / Remote Desktop
  s['preferences-system-network-share'] = wrap(
    'sshr',
    `
    <ellipse cx="64" cy="116" rx="42" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="18" y="18" width="92" height="62" rx="10" fill="url(#sshr-g)" stroke="url(#sshr-b)" stroke-width="1.8"/>
    ${nr(18, 18, 92, 62, 10, 'sshr', 2.4)}
    ${np('M 64 80 L 64 102 M 26 102 L 102 102', 'sshr', 2.6, 'nh')}
    ${nc(64, 102, 7, 'sshr', 2.2, '#34FBA8')}
    ${np('M 44 48 L 84 48 M 74 38 L 84 48 L 74 58 M 54 38 L 44 48 L 54 58', 'sshr', 2.4)}
    `
  );

  // 26. Thunderbolt
  s['preferences-desktop-thunderbolt'] = wrap(
    'sthb',
    `
    <ellipse cx="64" cy="116" rx="36" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sthb-g)" stroke="url(#sthb-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'sthb', 2.4)}
    <path d="M 74 22 L 42 66 L 62 66 L 52 102 L 88 56 L 66 56 Z" fill="url(#sthb-gl)"/>
    ${np('M 74 22 L 42 66 L 62 66 L 52 102 L 88 56 L 66 56 Z', 'sthb', 2.6)}
    `
  );

  // 27. Window Management (Layered Frosted Windows)
  s['preferences-system-windows'] = wrap(
    'swin',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="18" width="74" height="58" rx="10" fill="url(#swin-gl)" stroke="url(#swin-b)" stroke-width="1.6"/>
    ${nr(14, 18, 74, 58, 10, 'swin', 2.0)}
    <rect x="38" y="46" width="76" height="60" rx="10" fill="url(#swin-g)" stroke="url(#swin-b)" stroke-width="1.8"/>
    ${nr(38, 46, 76, 60, 10, 'swin', 2.5)}
    ${np('M 38 64 L 114 64', 'swin', 2.0, 'nh')}
    `
  );

  // 28. Task Switcher (3 Cascading Cards)
  s['preferences-system-windows-switcher'] = wrap(
    'sswt',
    `
    <ellipse cx="64" cy="116" rx="46" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="12" y="34" width="44" height="58" rx="8" fill="url(#sswt-gl)" stroke="url(#sswt-b)" stroke-width="1.4"/>
    <rect x="72" y="34" width="44" height="58" rx="8" fill="url(#sswt-gl)" stroke="url(#sswt-b)" stroke-width="1.4"/>
    ${nr(12, 34, 44, 58, 8, 'sswt', 1.8)}
    ${nr(72, 34, 44, 58, 8, 'sswt', 1.8)}
    <rect x="34" y="22" width="60" height="82" rx="10" fill="url(#sswt-g)" stroke="url(#sswt-b)" stroke-width="1.8"/>
    ${nr(34, 22, 60, 82, 10, 'sswt', 2.6)}
    ${np('M 34 40 L 94 40', 'sswt', 2.0, 'nh')}
    `
  );

  // 29. Window Rules (Window + Precision Target)
  s['preferences-system-windows-move'] = wrap(
    'swrl',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#swrl-g)" stroke="url(#swrl-b)" stroke-width="1.8"/>
    ${nr(14, 20, 100, 84, 12, 'swrl', 2.4)}
    ${np('M 14 40 L 114 40', 'swrl', 2.0, 'nh')}
    ${np('M 34 58 L 94 58 M 34 74 L 78 74 M 34 88 L 62 88', 'swrl', 2.4, 'nh')}
    ${nc(90, 82, 12, 'swrl', 2.2, 'url(#swrl-gl)')}
    ${np('M 85 82 L 89 86 L 96 78', 'swrl', 2.0)}
    `
  );

  // 30. KWin Scripts (Window + </> Code)
  s['preferences-system-windows-script'] = wrap(
    'swsc',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#swsc-g)" stroke="url(#swsc-b)" stroke-width="1.8"/>
    ${nr(14, 20, 100, 84, 12, 'swsc', 2.4)}
    ${np('M 14 40 L 114 40', 'swsc', 2.0, 'nh')}
    ${np('M 44 58 L 30 72 L 44 86 M 84 58 L 98 72 L 84 86 M 70 54 L 58 90', 'swsc', 2.8)}
    `
  );

  // 31. Virtual Desktops (2x2 Grid)
  s['preferences-desktop-virtual'] = wrap(
    'svrt',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#svrt-g)" stroke="url(#svrt-b)" stroke-width="1.8"/>
    ${nr(14, 20, 100, 84, 12, 'svrt', 2.4)}
    ${np('M 64 20 L 64 104 M 14 62 L 114 62', 'svrt', 2.2)}
    <rect x="22" y="28" width="34" height="26" rx="5" fill="#00DBFF" fill-opacity="0.32"/>
    ${nr(22, 28, 34, 26, 5, 'svrt', 2.0)}
    `
  );

  // 32. Activities (Triple Orbit Rings)
  s['preferences-desktop-activities'] = wrap(
    'sact',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="44" fill="url(#sact-g)" stroke="url(#sact-b)" stroke-width="1.6"/>
    ${nc(64, 62, 44, 'sact', 2.2)}
    ${nc(64, 62, 28, 'sact', 2.2)}
    ${nc(64, 62, 11, 'sact', 2.4, '#34FBA8')}
    ${nc(92, 34, 6, 'sact', 2.0, '#00DBFF')}
    `
  );

  // 33. Desktop Effects / Animations (Magic Wand + Sparkles)
  s['preferences-desktop-effects'] = wrap(
    'sefx',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 20 98 L 78 40 L 88 50 L 30 108 Z" fill="url(#sefx-g)" stroke="url(#sefx-b)" stroke-width="1.6"/>
    ${np('M 20 98 L 78 40 L 88 50 L 30 108 Z', 'sefx', 2.4)}
    ${np('M 84 18 L 88 30 L 100 34 L 88 38 L 84 50 L 80 38 L 68 34 L 80 30 Z', 'sefx', 2.2)}
    ${np('M 46 22 L 49 30 L 57 33 L 49 36 L 46 44 L 43 36 L 35 33 L 43 30 Z', 'sefx', 1.8)}
    ${np('M 102 62 L 104 68 L 110 70 L 104 72 L 102 78 L 100 72 L 94 70 L 100 68 Z', 'sefx', 1.8)}
    `
  );

  // 34. Screen Edges (Monitor + Glowing Corner Hotspots)
  s['preferences-desktop-gestures-screenedges'] = wrap(
    'sedg',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="100" height="84" rx="12" fill="url(#sedg-g)" stroke="url(#sedg-b)" stroke-width="1.8"/>
    ${nr(14, 20, 100, 84, 12, 'sedg', 2.4)}
    <path d="M 14 48 L 14 32 A 12 12 0 0 1 26 20 L 42 20 A 28 28 0 0 1 14 48 Z" fill="#34FBA8" fill-opacity="0.65"/>
    <path d="M 114 48 L 114 32 A 12 12 0 0 0 102 20 L 86 20 A 28 28 0 0 0 114 48 Z" fill="#00DBFF" fill-opacity="0.65"/>
    ${np('M 42 20 A 28 28 0 0 1 14 48 M 86 20 A 28 28 0 0 0 114 48', 'sedg', 2.4)}
    `
  );

  // 35. General Workspace Behavior (Frosted Compass)
  s['preferences-desktop-navigation'] = wrap(
    'snav',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#snav-g)" stroke="url(#snav-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'snav', 2.5)}
    <polygon points="88,38 72,70 40,86 56,54" fill="url(#snav-gl)"/>
    ${np('M 88 38 L 72 70 L 40 86 L 56 54 Z', 'snav', 2.4)}
    ${nc(64, 62, 5, 'snav', 2.0, '#34FBA8')}
    `
  );

  // 36. Notifications (Frosted Neon Bell)
  s['preferences-desktop-notification'] = wrap(
    'snot',
    `
    <ellipse cx="64" cy="116" rx="36" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 64 20 C 44 20 32 34 32 54 L 32 76 L 20 90 L 108 90 L 96 76 L 96 54 C 96 34 84 20 64 20 Z" fill="url(#snot-g)" stroke="url(#snot-b)" stroke-width="1.8"/>
    ${np('M 64 20 C 44 20 32 34 32 54 L 32 76 L 20 90 L 108 90 L 96 76 L 96 54 C 96 34 84 20 64 20 Z', 'snot', 2.6)}
    ${np('M 52 96 A 12 12 0 0 0 76 96', 'snot', 2.6)}
    ${nc(96, 30, 10, 'snot', 2.4, '#34FBA8')}
    `
  );

  // 37. Default Applications (Frosted App Card + Neon Check)
  s['preferences-desktop-default-applications'] = wrap(
    'sdef',
    `
    <ellipse cx="64" cy="116" rx="42" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="18" y="18" width="92" height="92" rx="18" fill="url(#sdef-g)" stroke="url(#sdef-b)" stroke-width="1.8"/>
    <path d="M 22 22 L 106 22 L 106 54 C 78 44 50 46 22 58 Z" fill="url(#sdef-s)"/>
    ${nr(18, 18, 92, 92, 18, 'sdef', 2.5)}
    ${np('M 42 64 L 58 80 L 88 46', 'sdef', 3.6)}
    `
  );

  // 38. File Associations (Frosted Page + Neon Link)
  s['preferences-desktop-filetype-association'] = wrap(
    'sfta',
    `
    <ellipse cx="64" cy="118" rx="36" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 24 14 L 76 14 L 104 42 L 104 110 C 104 113 102 115 99 115 L 29 115 C 26 115 24 113 24 110 Z" fill="url(#sfta-g)" stroke="url(#sfta-b)" stroke-width="1.8"/>
    ${np('M 24 14 L 76 14 L 104 42 L 104 110 C 104 113 102 115 99 115 L 29 115 C 26 115 24 113 24 110 Z', 'sfta', 2.4)}
    ${np('M 76 14 L 76 42 L 104 42', 'sfta', 2.0)}
    ${np('M 44 74 A 10 10 0 0 1 54 64 L 64 64 M 84 74 A 10 10 0 0 1 74 84 L 64 84 M 56 74 L 72 74', 'sfta', 2.6)}
    `
  );

  // 39. Shortcuts (Dual Keycaps)
  s['preferences-desktop-shortcuts'] = wrap(
    'sshc',
    `
    <ellipse cx="64" cy="116" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="14" y="20" width="56" height="56" rx="12" fill="url(#sshc-g)" stroke="url(#sshc-b)" stroke-width="1.8"/>
    ${nr(14, 20, 56, 56, 12, 'sshc', 2.4)}
    ${nt('⌘', 'sshc', 42, 60, 30)}
    <rect x="58" y="52" width="56" height="56" rx="12" fill="url(#sshc-gl)" stroke="url(#sshc-b)" stroke-width="1.8"/>
    ${nr(58, 52, 56, 56, 12, 'sshc', 2.4)}
    ${nt('K', 'sshc', 86, 91, 30)}
    `
  );

  // 40. Search / Plasma Search / File Search
  s['preferences-system-search'] = wrap(
    'ssrc',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="54" cy="54" r="34" fill="url(#ssrc-g)" stroke="url(#ssrc-b)" stroke-width="1.8"/>
    <path d="M 30 38 A 28 28 0 0 1 78 38 C 64 46 44 46 30 38 Z" fill="url(#ssrc-s)"/>
    ${nc(54, 54, 34, 'ssrc', 2.8)}
    ${np('M 79 79 L 110 110', 'ssrc', 4.2)}
    `
  );

  // 41. Screen Locking (Frosted Padlock)
  s['preferences-desktop-user-password'] = wrap(
    'slck',
    `
    <ellipse cx="64" cy="118" rx="36" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    ${np('M 42 54 L 42 36 A 22 22 0 0 1 86 36 L 86 54', 'slck', 3.4)}
    <rect x="24" y="54" width="80" height="58" rx="14" fill="url(#slck-g)" stroke="url(#slck-b)" stroke-width="1.8"/>
    <path d="M 28 58 L 100 58 L 100 80 C 76 72 52 74 28 84 Z" fill="url(#slck-s)"/>
    ${nr(24, 54, 80, 58, 14, 'slck', 2.6)}
    ${nc(64, 78, 7, 'slck', 2.2, '#34FBA8')}
    ${np('M 64 85 L 64 98', 'slck', 2.8)}
    `
  );

  // 42. Cryptography / Certificates / Wallet
  s['preferences-desktop-cryptography'] = wrap(
    'scry',
    `
    <ellipse cx="64" cy="118" rx="34" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 64 14 L 106 30 L 106 62 C 106 88 86 106 64 114 C 42 106 22 88 22 62 L 22 30 Z" fill="url(#scry-g)" stroke="url(#scry-b)" stroke-width="1.8"/>
    ${np('M 64 14 L 106 30 L 106 62 C 106 88 86 106 64 114 C 42 106 22 88 22 62 L 22 30 Z', 'scry', 2.6)}
    ${nc(54, 58, 11, 'scry', 2.4)}
    ${np('M 65 58 L 90 58 M 82 58 L 82 68 M 90 58 L 90 66', 'scry', 2.6)}
    `
  );

  // 43. User Feedback / Telemetry
  s['preferences-desktop-feedback'] = wrap(
    'sfdb',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 18 22 L 110 22 C 113 22 116 25 116 28 L 116 84 C 116 87 113 90 110 90 L 50 90 L 28 110 L 28 90 L 18 90 C 15 90 12 87 12 84 L 12 28 C 12 25 15 22 18 22 Z" fill="url(#sfdb-g)" stroke="url(#sfdb-b)" stroke-width="1.8"/>
    ${np('M 18 22 L 110 22 C 113 22 116 25 116 28 L 116 84 C 116 87 113 90 110 90 L 50 90 L 28 110 L 28 90 L 18 90 C 15 90 12 87 12 84 L 12 28 C 12 25 15 22 18 22 Z', 'sfdb', 2.4)}
    ${np('M 28 58 L 44 58 L 54 38 L 66 74 L 78 48 L 88 58 L 100 58', 'sfdb', 2.6, 'nh')}
    `
  );

  // 44. Region & Language (Frosted Globe)
  s['preferences-desktop-locale'] = wrap(
    'sloc',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sloc-g)" stroke="url(#sloc-b)" stroke-width="1.8"/>
    <path d="M 28 36 A 42 42 0 0 1 100 36 C 80 48 48 48 28 36 Z" fill="url(#sloc-s)"/>
    ${nc(64, 62, 46, 'sloc', 2.5)}
    <ellipse cx="64" cy="62" rx="22" ry="46" fill="none" stroke="url(#sloc-n)" stroke-width="2.2"/>
    ${np('M 18 62 L 110 62 M 26 40 L 102 40 M 26 84 L 102 84', 'sloc', 2.0, 'nh')}
    `
  );

  // 45. Date & Time (Frosted Neon Clock)
  s['preferences-system-time'] = wrap(
    'stim',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#stim-g)" stroke="url(#stim-b)" stroke-width="1.8"/>
    <path d="M 28 36 A 42 42 0 0 1 100 36 C 80 48 48 48 28 36 Z" fill="url(#stim-s)"/>
    ${nc(64, 62, 46, 'stim', 2.5)}
    ${np('M 64 26 L 64 32 M 64 92 L 64 98 M 28 62 L 34 62 M 94 62 L 100 62', 'stim', 2.2)}
    ${np('M 64 62 L 64 36 M 64 62 L 86 72', 'stim', 3.0)}
    ${nc(64, 62, 5, 'stim', 2.0, '#34FBA8')}
    `
  );

  // 46. Spell Check
  s['tools-check-spelling'] = wrap(
    'ssplk',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="16" y="18" width="96" height="90" rx="16" fill="url(#ssplk-g)" stroke="url(#ssplk-b)" stroke-width="1.8"/>
    ${nr(16, 18, 96, 90, 16, 'ssplk', 2.4)}
    ${nt('ABC', 'ssplk', 64, 60, 28)}
    ${np('M 42 82 L 56 96 L 88 68', 'ssplk', 3.2)}
    `
  );

  // 47. Power Management (Frosted Battery + Electric Bolt)
  s['preferences-system-power-management'] = wrap(
    'spwr',
    `
    <ellipse cx="64" cy="116" rx="34" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="48" y="12" width="32" height="10" rx="4" fill="url(#spwr-gl)"/>
    ${nr(48, 12, 32, 10, 4, 'spwr', 2.0)}
    <rect x="30" y="22" width="68" height="90" rx="12" fill="url(#spwr-g)" stroke="url(#spwr-b)" stroke-width="1.8"/>
    ${nr(30, 22, 68, 90, 12, 'spwr', 2.5)}
    ${np('M 70 38 L 48 70 L 64 70 L 58 98 L 80 64 L 64 64 Z', 'spwr', 2.6)}
    `
  );

  // 48. Users & Accounts
  s['preferences-desktop-user'] = wrap(
    'susr',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#susr-g)" stroke="url(#susr-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'susr', 2.5)}
    ${nc(64, 46, 15, 'susr', 2.5, 'url(#susr-gl)')}
    ${np('M 34 96 C 38 74 90 74 94 96', 'susr', 2.6)}
    `
  );

  // 49. Online Accounts (Frosted Cloud + User)
  s['preferences-online-accounts'] = wrap(
    'sonl',
    `
    <ellipse cx="64" cy="114" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 32 96 L 94 96 C 107 96 116 86 116 74 C 116 63 108 54 97 52 C 94 34 78 22 60 22 C 42 22 28 35 26 52 C 16 55 10 64 10 74 C 10 86 20 96 32 96 Z" fill="url(#sonl-g)" stroke="url(#sonl-b)" stroke-width="1.8"/>
    ${np('M 32 96 L 94 96 C 107 96 116 86 116 74 C 116 63 108 54 97 52 C 94 34 78 22 60 22 C 42 22 28 35 26 52 C 16 55 10 64 10 74 C 10 86 20 96 32 96 Z', 'sonl', 2.5)}
    ${nc(64, 54, 10, 'sonl', 2.2, 'url(#sonl-gl)')}
    ${np('M 44 86 C 48 72 80 72 84 86', 'sonl', 2.2)}
    `
  );

  // 50. Autostart / Startup (Launch Rocket Arrow)
  s['preferences-system-startup'] = wrap(
    'sstr',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sstr-g)" stroke="url(#sstr-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'sstr', 2.5)}
    <polygon points="50,38 92,62 50,86" fill="url(#sstr-gl)"/>
    ${np('M 50 38 L 92 62 L 50 86 Z', 'sstr', 2.6)}
    `
  );

  // 51. Background Services (Dual Interlocking Gears)
  s['preferences-system-services'] = wrap(
    'ssrv',
    `
    <ellipse cx="64" cy="116" rx="40" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="48" cy="52" r="24" fill="url(#ssrv-g)" stroke="url(#ssrv-b)" stroke-width="1.6"/>
    ${nc(48, 52, 24, 'ssrv', 2.4)}
    ${nc(48, 52, 9, 'ssrv', 2.2, '#0A1624')}
    ${np('M 48 22 L 48 28 M 48 76 L 48 82 M 18 52 L 24 52 M 72 52 L 78 52', 'ssrv', 3.0)}
    <circle cx="84" cy="82" r="18" fill="url(#ssrv-gl)" stroke="url(#ssrv-b)" stroke-width="1.6"/>
    ${nc(84, 82, 18, 'ssrv', 2.4)}
    ${nc(84, 82, 7, 'ssrv', 2.0, '#0A1624')}
    ${np('M 84 58 L 84 64 M 84 100 L 84 106 M 60 82 L 66 82 M 102 82 L 108 82', 'ssrv', 2.8)}
    `
  );

  // 52. Desktop Session (Neon Power Ring)
  s['preferences-system-session'] = wrap(
    'sses',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sses-g)" stroke="url(#sses-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'sses', 2.4)}
    ${np('M 64 30 L 64 62', 'sses', 3.4, 'nv')}
    ${np('M 44 42 A 28 28 0 1 0 84 42', 'sses', 3.2)}
    `
  );

  // 53. Software Update (Circular Neon Refresh + Up Arrow)
  s['system-software-update'] = wrap(
    'supd',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#supd-g)" stroke="url(#supd-b)" stroke-width="1.8"/>
    ${nc(64, 62, 46, 'supd', 2.4)}
    ${np('M 64 84 L 64 40 M 46 56 L 64 38 L 82 56', 'supd', 3.2, 'nv')}
    ${np('M 34 62 A 30 30 0 0 0 94 62', 'supd', 2.2)}
    `
  );

  // 54. About This System / Hardware Info (Glowing "i" Emblem)
  s['preferences-system-info'] = wrap(
    'sinf',
    `
    <ellipse cx="64" cy="116" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="62" r="46" fill="url(#sinf-g)" stroke="url(#sinf-b)" stroke-width="1.8"/>
    <path d="M 28 36 A 42 42 0 0 1 100 36 C 80 48 48 48 28 36 Z" fill="url(#sinf-s)"/>
    ${nc(64, 62, 46, 'sinf', 2.5)}
    ${nc(64, 38, 5.5, 'sinf', 2.4, '#34FBA8')}
    ${np('M 64 54 L 64 90', 'sinf', 3.8, 'nv')}
    `
  );

  // 55. Application Permissions / Flatpak (3D Neon Box)
  s['preferences-security-flatpak'] = wrap(
    'sflp',
    `
    <ellipse cx="64" cy="118" rx="36" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <polygon points="64,16 108,40 108,88 64,112 20,88 20,40" fill="url(#sflp-g)" stroke="url(#sflp-b)" stroke-width="1.8"/>
    <polygon points="64,16 108,40 64,64 20,40" fill="url(#sflp-gl)"/>
    ${np('M 64 16 L 108 40 L 108 88 L 64 112 L 20 88 L 20 40 Z', 'sflp', 2.5)}
    ${np('M 20 40 L 64 64 L 108 40 M 64 64 L 64 112', 'sflp', 2.2)}
    `
  );

  // 56. Cameras & Scanners
  s['preferences-devices-camera'] = wrap(
    'scam',
    `
    <ellipse cx="64" cy="114" rx="44" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 16 38 L 38 38 L 46 24 L 82 24 L 90 38 L 112 38 C 115 38 118 41 118 44 L 118 98 C 118 101 115 104 112 104 L 16 104 C 13 104 10 101 10 98 L 10 44 C 10 41 13 38 16 38 Z" fill="url(#scam-g)" stroke="url(#scam-b)" stroke-width="1.8"/>
    ${np('M 16 38 L 38 38 L 46 24 L 82 24 L 90 38 L 112 38 C 115 38 118 41 118 44 L 118 98 C 118 101 115 104 112 104 L 16 104 C 13 104 10 101 10 98 L 10 44 C 10 41 13 38 16 38 Z', 'scam', 2.4)}
    ${nc(64, 70, 22, 'scam', 2.5, 'url(#scam-gl)')}
    ${nc(64, 70, 10, 'scam', 2.0, '#00DBFF')}
    ${nc(98, 52, 4, 'scam', 1.8, '#34FBA8')}
    `
  );

  return s;
}

/**
 * Exhaustive KDE Plasma 6 System Settings (systemsettings) + KInfoCenter icon alias table.
 * Every KCM sidebar entry, category header, and sub-page resolves to a Goshawk Prism neon icon.
 */
export const SYSTEM_SETTINGS_ALIASES: Record<string, string[]> = {
  'preferences-desktop': [
    'preferences-other',
    'preferences-desktop-peripherals',
    'preferences-desktop-personal',
    'preferences-desktop-workspace',
    'preferences-system-quicksettings',
    'plasma-desktop',
    'settings-configure',
    'kcm-quicksettings',
    'quicksettings',
  ],
  'preferences-desktop-theme-global': [
    'preferences-desktop-theme',
    'preferences-desktop-theme-repo',
    'kcm-lookandfeel',
    'lookandfeel',
    'preferences-desktop-appearance',
  ],
  'preferences-desktop-color': [
    'color-management',
    'colord',
    'color-picker',
    'fill-color',
    'kcm-colors',
    'preferences-color',
  ],
  'preferences-desktop-theme-applications': [
    'preferences-desktop-theme-style',
    'preferences-desktop-style',
    'kcm-style',
    'application-style',
    'gtk-preferences',
  ],
  'preferences-desktop-plasma-theme': [
    'plasma',
    'kcm-desktoptheme',
    'preferences-desktop-theme-plasma',
  ],
  'preferences-desktop-theme-windowdecorations': [
    'kwin',
    'preferences-system-windows-decorations',
    'kcm-kwindecoration',
  ],
  'preferences-desktop-font': [
    'preferences-desktop-font-installer',
    'font-x-generic',
    'applications-fonts',
    'kcm-fonts',
    'kfontview',
  ],
  'preferences-desktop-icons': [
    'kcm-icons',
    'preferences-desktop-icon',
  ],
  'preferences-desktop-cursors': [
    'cursor-arrow',
    'pointer',
    'input-mouse-cursor',
    'kcm-cursortheme',
  ],
  'preferences-desktop-wallpaper': [
    'view-preview',
    'preferences-desktop-display-wallpaper',
    'kcm-wallpaper',
  ],
  'preferences-desktop-plasma': [
    'preferences-desktop-launch-feedback',
    'preferences-system-splash',
    'preferences-desktop-theme-boot',
    'preferences-system-boot',
    'kcm-ksplash',
    'kcm-plymouth',
    'preferences-desktop-splash',
  ],
  'preferences-system-login': [
    'sddm',
    'kcm-sddm',
    'preferences-system-login-sddm',
    'gdm-setup',
    'lightdm-settings',
  ],
  'preferences-desktop-keyboard': [
    'input-keyboard',
    'preferences-desktop-keyboard-layout',
    'kcm-keyboard',
  ],
  'preferences-desktop-mouse': [
    'input-mouse',
    'kcm-mouse',
  ],
  'preferences-desktop-touchpad': [
    'input-touchpad',
    'kcm-touchpad',
  ],
  'preferences-desktop-tablet': [
    'input-tablet',
    'preferences-desktop-wacom',
    'kcm-tablet',
    'wacom-tablet',
  ],
  'preferences-desktop-touchscreen': [
    'input-touchscreen',
    'preferences-desktop-gestures-touch',
    'kcm-touchscreen',
  ],
  'preferences-desktop-keyboard-virtual': [
    'input-keyboard-virtual',
    'input-keyboard-virtual-on',
    'kcm-virtualkeyboard',
  ],
  'preferences-desktop-display-nightcolor': [
    'redshift-status-on',
    'night-light',
    'nightlight',
    'lighttable',
    'preferences-desktop-day-night',
    'day-night',
    'weather-clear-night',
    'kcm-nightcolor',
    'kcm-nightlight',
    'redshift',
  ],
  'preferences-desktop-display-color': [
    'kgamma',
    'kcm-kgamma',
    'preferences-desktop-display-gamma',
    'color-profile',
  ],
  'preferences-desktop-sound': [
    'audio-volume-high',
    'audio-speakers',
    'audio-card',
    'emblem-music-symbolic',
    'preferences-desktop-multimedia',
    'kcm-pulseaudio',
    'kcm-soundtheme',
    'preferences-sound',
    'multimedia-volume-control',
  ],
  'preferences-desktop-accessibility': [
    'accessibility',
    'kcm-access',
    'preferences-desktop-accessibility-symbolic',
  ],
  'preferences-system-network': [
    'preferences-system-network-connection',
    'preferences-system-network-wireless',
    'preferences-system-network-ethernet',
    'networkmanager',
    'plasma-nm',
    'network-wireless',
    'network-wired',
    'kcm-networkmanagement',
  ],
  'preferences-system-network-proxy': [
    'preferences-system-network-server',
    'preferences-system-network-server-proxy',
    'kcm-proxy',
    'network-proxy',
  ],
  'preferences-system-network-share': [
    'preferences-system-network-remote',
    'preferences-system-network-server-share-windows',
    'preferences-desktop-remote-desktop',
    'preferences-web-browser-shortcuts',
    'krfb',
    'krdp',
    'network-workgroup',
    'folder-remote',
    'kcm-smb',
  ],
  'preferences-desktop-thunderbolt': [
    'thunderbolt',
    'bolt',
    'kcm-bolt',
    'preferences-system-thunderbolt',
  ],
  'preferences-system-windows': [
    'preferences-system-windows-behavior',
    'preferences-system-windows-actions',
    'kcm-kwinoptions',
    'window-manager',
  ],
  'preferences-system-windows-switcher': [
    'preferences-system-windows-effect-coverswitch',
    'preferences-system-windows-effect-flipswitch',
    'preferences-system-tabbox',
    'kcm-kwintabbox',
  ],
  'preferences-system-windows-move': [
    'preferences-system-windows-rules',
    'kcm-kwinrules',
  ],
  'preferences-system-windows-script': [
    'preferences-system-windows-kwin-scripts',
    'kcm-kwinscripts',
  ],
  'preferences-desktop-virtual': [
    'preferences-desktop-virtual-desktops',
    'view-grid',
    'kcm-kwin-virtualdesktops',
  ],
  'preferences-desktop-activities': [
    'document-open-recent',
    'kcm-activities',
    'kcm-recentFiles',
    'preferences-desktop-recent-files',
  ],
  'preferences-desktop-effects': [
    'preferences-system-windows-effect-glide',
    'preferences-system-windows-effect-blur',
    'preferences-system-windows-effect-wobbly',
    'preferences-desktop-animations',
    'tools-wizard',
    'animation-stage',
    'kcm-kwineffects',
    'kcm-animations',
  ],
  'preferences-desktop-gestures-screenedges': [
    'preferences-desktop-screenedges',
    'kcm-kwinscreenedges',
    'kcm-kwintouchscreen',
  ],
  'preferences-desktop-navigation': [
    'preferences-desktop-workspace-behavior',
    'kcm-workspace',
    'kcm-workspaceoptions',
  ],
  'preferences-desktop-notification': [
    'preferences-desktop-notification-bell',
    'notifications',
    'kcm-notifications',
  ],
  'preferences-desktop-default-applications': [
    'preferences-desktop-applications',
    'applications-other',
    'kcm-componentchooser',
  ],
  'preferences-desktop-filetype-association': [
    'document-properties',
    'kcm-filetypes',
  ],
  'preferences-desktop-shortcuts': [
    'preferences-desktop-keyboard-shortcuts',
    'preferences-desktop-keyboard-shortcut',
    'configure-shortcuts',
    'kcm-keys',
  ],
  'preferences-system-search': [
    'system-search',
    'edit-find',
    'search',
    'krunner',
    'plasma-search',
    'baloo',
    'preferences-desktop-baloo',
    'folder-saved-search',
    'document-find',
    'kcm-baloofile',
    'kcm-plasmasearch',
    'kcm-webshortcuts',
  ],
  'preferences-desktop-user-password': [
    'system-lock-screen',
    'lock',
    'object-locked',
    'kcm-screenlocker',
    'preferences-desktop-screensaver',
  ],
  'preferences-desktop-cryptography': [
    'wallet-open',
    'kwalletmanager',
    'dialog-password',
    'application-certificate',
    'preferences-security',
    'security-medium',
    'kcm-kwallet5',
    'kcm-ssl',
  ],
  'preferences-desktop-feedback': [
    'kuserfeedback',
    'kcm-feedback',
    'preferences-system-feedback',
  ],
  'preferences-desktop-locale': [
    'preferences-desktop-regional',
    'applications-education-language',
    'flag',
    'kcm-regionandlang',
    'kcm-translations',
    'preferences-desktop-language',
  ],
  'preferences-system-time': [
    'preferences-system-clock',
    'clock',
    'appointment-new',
    'kcm-clock',
    'preferences-clock',
  ],
  'tools-check-spelling': [
    'preferences-desktop-spellcheck',
    'kcm-spellchecking',
  ],
  'preferences-system-power-management': [
    'preferences-system-power',
    'preferences-system-power-management-ac',
    'battery',
    'battery-charging',
    'battery-full',
    'energy',
    'kcm-powerdevilprofilesconfig',
    'kcm-energyinfo',
    'gnome-power-manager',
  ],
  'preferences-desktop-user': [
    'preferences-system-users',
    'system-users',
    'user-identity',
    'user-info',
    'kcm-users',
    'user-home-symbolic',
  ],
  'preferences-online-accounts': [
    'im-user',
    'kaccounts',
    'kcm-kaccounts',
    'goa-panel',
  ],
  'preferences-system-startup': [
    'system-run',
    'kcm-autostart',
    'preferences-system-autostart',
  ],
  'preferences-system-services': [
    'system-services',
    'preferences-system-session-services',
    'kcm-kded',
    'preferences-system-background-services',
  ],
  'preferences-system-session': [
    'system-log-out',
    'system-reboot',
    'kcm-smserver',
    'preferences-system-sessions',
  ],
  'system-software-update': [
    'update-none',
    'update-low',
    'update-high',
    'kcm-updates',
    'preferences-system-updates',
  ],
  'preferences-system-info': [
    'dialog-information',
    'help-about',
    'ktip',
    'welcome-center',
    'org.kde.plasma-welcome',
    'hwinfo',
    'cpu',
    'memory',
    'kcm-about-distro',
    'system-help',
    'preferences-system-hardware',
    'computer',
    'video-card',
    'drive-harddisk-ieee1394',
    'pci',
    'usb-creator',
    'wayland',
    'xorg',
    'firmware',
  ],
  'preferences-security-flatpak': [
    'flatpak',
    'flatpak-discover',
    'application-x-flatpak',
    'kcm-flatpak',
    'preferences-desktop-permissions',
    'preferences-system-flatpak',
  ],
  'preferences-devices-camera': [
    'camera-photo',
    'camera-web',
    'preferences-devices-scanner',
    'preferences-desktop-removable-devices',
    'kcm-kamera',
    'kcm-solid-actions',
  ],
};
