/**
 * Goshawk Prism — Additional Devices & Complete File Type (MIME) Icons
 * Pure transparent floating frosted translucent crystal + electric blue-to-emerald
 * neon rim glow (zero background boxes/tiles). QtSvg / KDE Plasma 6 safe.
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
    <stop offset="0%" stop-color="#9AC6E6" stop-opacity="0.48"/>
    <stop offset="48%" stop-color="#32506E" stop-opacity="0.60"/>
    <stop offset="100%" stop-color="#0F1F30" stop-opacity="0.82"/>
  </linearGradient>
  <linearGradient id="${id}-gl" x1="12%" y1="6%" x2="88%" y2="94%">
    <stop offset="0%" stop-color="#D6EEFF" stop-opacity="0.54"/>
    <stop offset="45%" stop-color="#6A95B8" stop-opacity="0.34"/>
    <stop offset="100%" stop-color="#1A2E44" stop-opacity="0.66"/>
  </linearGradient>
  <linearGradient id="${id}-b" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#EBF8FF" stop-opacity="0.88"/>
    <stop offset="48%" stop-color="#7AC6EE" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#34FBA8" stop-opacity="0.62"/>
  </linearGradient>
  <linearGradient id="${id}-s" x1="0%" y1="0%" x2="65%" y2="100%">
    <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.44"/>
    <stop offset="50%" stop-color="#C2E9FF" stop-opacity="0.12"/>
    <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
  </linearGradient>
</defs>`;
}

function np(d: string, id: string, w = 2.4, grad: 'n' | 'nh' | 'nv' = 'n'): string {
  const g = `url(#${id}-${grad})`;
  return [
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 3.6).toFixed(1)}" stroke-opacity="0.15" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 2.0).toFixed(1)}" stroke-opacity="0.34" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="#E4FFFF" stroke-width="${Math.max(0.8, w * 0.35).toFixed(2)}" stroke-opacity="0.84" stroke-linecap="round" stroke-linejoin="round"/>`,
  ].join('\n  ');
}

function nc(cx: number, cy: number, r: number, id: string, w = 2.4, fill = 'none'): string {
  const g = `url(#${id}-n)`;
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${g}" stroke-width="${(w * 3.6).toFixed(1)}" stroke-opacity="0.15"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${(w * 2.0).toFixed(1)}" stroke-opacity="0.34"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${w}" stroke-opacity="0.98"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E4FFFF" stroke-width="${Math.max(0.8, w * 0.35).toFixed(2)}" stroke-opacity="0.84"/>`,
  ].join('\n  ');
}

function nt(text: string, id: string, y = 96, size = 18): string {
  const g = `url(#${id}-nh)`;
  const a = `x="64" y="${y}" text-anchor="middle" font-family="DejaVu Sans, Noto Sans, sans-serif" font-size="${size}" font-weight="800" letter-spacing="1.2"`;
  return [
    `<text ${a} fill="none" stroke="${g}" stroke-width="5.2" stroke-opacity="0.18" stroke-linejoin="round">${text}</text>`,
    `<text ${a} fill="none" stroke="${g}" stroke-width="2.2" stroke-opacity="0.45" stroke-linejoin="round">${text}</text>`,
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

/** Shared translucent frosted-crystal folded document sheet (ZERO background tile) */
function makeMimePage(id: string, glyph: string, badge = ''): string {
  const page = 'M 24 12 L 78 12 L 104 38 L 104 114 C 104 116 102 118 100 118 L 28 118 C 26 118 24 116 24 114 Z';
  const sheen = 'M 28 16 L 76 16 L 76 40 L 100 40 L 100 58 C 76 50 50 52 28 60 Z';
  const fold = 'M 78 12 L 78 38 L 104 38 Z';
  return wrap(
    id,
    `
    <ellipse cx="64" cy="121" rx="34" ry="4" fill="#040B14" fill-opacity="0.34"/>
    <path d="${page}" fill="url(#${id}-g)" stroke="url(#${id}-b)" stroke-width="1.8"/>
    <path d="${sheen}" fill="url(#${id}-s)"/>
    <path d="${fold}" fill="#CBEFFF" fill-opacity="0.36"/>
    ${np(page, id, 2.2)}
    ${np('M 78 12 L 78 38 L 104 38', id, 2.0, 'nh')}
    ${glyph}
    ${badge ? nt(badge, id, 106, 15) : ''}
    `
  );
}

export function buildExtraDeviceIcons(): Record<string, string> {
  const d: Record<string, string> = {};

  // 1. SD / MicroSD Memory Card
  d['media-flash-sd-mmc'] = wrap(
    'sdcard',
    `
    <ellipse cx="64" cy="118" rx="32" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 38 14 L 94 14 C 98 14 102 18 102 22 L 102 106 C 102 110 98 114 94 114 L 34 114 C 30 114 26 110 26 106 L 26 36 Z" fill="url(#sdcard-g)" stroke="url(#sdcard-b)" stroke-width="1.9"/>
    <path d="M 40 18 L 98 18 L 98 52 C 74 44 50 46 30 56 L 30 38 Z" fill="url(#sdcard-s)"/>
    ${np('M 38 14 L 94 14 C 98 14 102 18 102 22 L 102 106 C 102 110 98 114 94 114 L 34 114 C 30 114 26 110 26 106 L 26 36 Z', 'sdcard', 2.2)}
    ${np('M 44 26 L 44 44 M 56 26 L 56 44 M 68 26 L 68 44 M 80 26 L 80 44 M 90 26 L 90 44', 'sdcard', 2.4, 'nv')}
    ${nt('SD', 'sdcard', 92, 24)}
    `
  );

  // 2. CPU / Processor Module (frosted die with glowing blue→mint pin array)
  d['cpu'] = wrap(
    'cpu',
    `
    <rect x="28" y="28" width="72" height="72" rx="12" fill="url(#cpu-g)" stroke="url(#cpu-b)" stroke-width="1.9"/>
    <rect x="44" y="44" width="40" height="40" rx="6" fill="url(#cpu-gl)" stroke="url(#cpu-b)" stroke-width="1.4"/>
    ${np('M 40 28 L 88 28 C 95 28 100 33 100 40 L 100 88 C 100 95 95 100 88 100 L 40 100 C 33 100 28 95 28 88 L 28 40 C 28 33 33 28 40 28 Z', 'cpu', 2.2)}
    ${np('M 44 44 L 84 44 L 84 84 L 44 84 Z', 'cpu', 2.2, 'nh')}
    ${np('M 44 12 L 44 26 M 57 12 L 57 26 M 71 12 L 71 26 M 84 12 L 84 26 M 44 102 L 44 116 M 57 102 L 57 116 M 71 102 L 71 116 M 84 102 L 84 116 M 12 44 L 26 44 M 12 57 L 26 57 M 12 71 L 26 71 M 12 84 L 26 84 M 102 44 L 116 44 M 102 57 L 116 57 M 102 71 L 116 71 M 102 84 L 116 84', 'cpu', 2.3, 'nh')}
    `
  );

  // 3. Keyboard
  d['input-keyboard'] = wrap(
    'dkbd',
    `
    <ellipse cx="64" cy="108" rx="48" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <rect x="10" y="30" width="108" height="68" rx="12" fill="url(#dkbd-g)" stroke="url(#dkbd-b)" stroke-width="1.9"/>
    <path d="M 14 34 L 114 34 L 114 56 C 84 50 48 52 14 60 Z" fill="url(#dkbd-s)"/>
    ${np('M 22 30 L 106 30 C 113 30 118 35 118 42 L 118 86 C 118 93 113 98 106 98 L 22 98 C 15 98 10 93 10 86 L 10 42 C 10 35 15 30 22 30 Z', 'dkbd', 2.2)}
    ${np('M 24 48 L 34 48 M 42 48 L 52 48 M 60 48 L 70 48 M 78 48 L 88 48 M 96 48 L 104 48 M 24 64 L 38 64 M 46 64 L 58 64 M 66 64 L 78 64 M 86 64 L 104 64 M 36 82 L 92 82', 'dkbd', 2.6, 'nh')}
    `
  );

  // 4. Mouse
  d['input-mouse'] = wrap(
    'dmse',
    `
    <ellipse cx="64" cy="118" rx="28" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 64 14 C 86 14 96 30 96 54 L 96 76 C 96 100 84 114 64 114 C 44 114 32 100 32 76 L 32 54 C 32 30 42 14 64 14 Z" fill="url(#dmse-g)" stroke="url(#dmse-b)" stroke-width="1.9"/>
    <path d="M 38 40 C 44 20 84 20 90 40 C 74 34 54 34 38 40 Z" fill="url(#dmse-s)"/>
    ${np('M 64 14 C 86 14 96 30 96 54 L 96 76 C 96 100 84 114 64 114 C 44 114 32 100 32 76 L 32 54 C 32 30 42 14 64 14 Z', 'dmse', 2.3)}
    ${np('M 64 16 L 64 52 M 34 52 L 94 52', 'dmse', 2.0, 'nh')}
    ${np('M 64 28 L 64 42', 'dmse', 3.4, 'nv')}
    `
  );

  // 5. Webcam
  d['camera-web'] = wrap(
    'wcam',
    `
    <ellipse cx="64" cy="116" rx="34" ry="4.5" fill="#040B14" fill-opacity="0.34"/>
    <circle cx="64" cy="54" r="38" fill="url(#wcam-g)" stroke="url(#wcam-b)" stroke-width="1.9"/>
    ${nc(64, 54, 38, 'wcam', 2.2)}
    ${nc(64, 54, 18, 'wcam', 2.3)}
    ${nc(64, 54, 6.5, 'wcam', 2.0, 'url(#wcam-n)')}
    ${np('M 48 92 L 36 110 L 92 110 L 80 92', 'wcam', 2.4, 'nh')}
    `
  );

  // 6. Speakers / Audio System
  d['audio-speakers'] = wrap(
    'dspk',
    `
    <rect x="28" y="14" width="72" height="100" rx="14" fill="url(#dspk-g)" stroke="url(#dspk-b)" stroke-width="1.9"/>
    ${np('M 42 14 L 86 14 C 94 14 100 20 100 28 L 100 100 C 100 108 94 114 86 114 L 42 114 C 34 114 28 108 28 100 L 28 28 C 28 20 34 14 42 14 Z', 'dspk', 2.2)}
    ${nc(64, 38, 10, 'dspk', 2.2)}
    ${nc(64, 80, 20, 'dspk', 2.4)}
    ${nc(64, 80, 7, 'dspk', 2.0, 'url(#dspk-n)')}
    `
  );

  // 7. Microphone
  d['audio-input-microphone'] = wrap(
    'dmic',
    `
    <rect x="44" y="14" width="40" height="58" rx="20" fill="url(#dmic-g)" stroke="url(#dmic-b)" stroke-width="1.9"/>
    ${np('M 64 14 C 75 14 84 23 84 34 L 84 52 C 84 63 75 72 64 72 C 53 72 44 63 44 52 L 44 34 C 44 23 53 14 64 14 Z', 'dmic', 2.3)}
    ${np('M 30 56 C 30 76 45 90 64 90 C 83 90 98 76 98 56 M 64 90 L 64 112 M 44 112 L 84 112', 'dmic', 2.5, 'nh')}
    ${np('M 52 34 L 76 34 M 52 48 L 76 48', 'dmic', 2.0, 'nh')}
    `
  );

  // 8. Battery
  d['battery'] = wrap(
    'dbat',
    `
    <rect x="12" y="34" width="92" height="60" rx="12" fill="url(#dbat-g)" stroke="url(#dbat-b)" stroke-width="1.9"/>
    <path d="M 16 38 L 100 38 L 100 58 C 74 52 46 54 16 62 Z" fill="url(#dbat-s)"/>
    ${np('M 24 34 L 92 34 C 99 34 104 39 104 46 L 104 82 C 104 89 99 94 92 94 L 24 94 C 17 94 12 89 12 82 L 12 46 C 12 39 17 34 24 34 Z M 114 52 L 114 76', 'dbat', 2.3)}
    ${np('M 30 48 L 30 80 M 48 48 L 48 80 M 66 48 L 66 80 M 84 48 L 84 80', 'dbat', 3.0, 'nh')}
    `
  );

  // 9. Network / Ethernet Adapter
  d['network-wired'] = wrap(
    'dneth',
    `
    <rect x="18" y="20" width="92" height="72" rx="12" fill="url(#dneth-g)" stroke="url(#dneth-b)" stroke-width="1.9"/>
    ${np('M 30 20 L 98 20 C 105 20 110 25 110 32 L 110 80 C 110 87 105 92 98 92 L 80 92 L 80 108 L 48 108 L 48 92 L 30 92 C 23 92 18 87 18 80 L 18 32 C 18 25 23 20 30 20 Z', 'dneth', 2.3)}
    ${np('M 40 38 L 40 64 M 56 38 L 56 64 M 72 38 L 72 64 M 88 38 L 88 64', 'dneth', 2.6, 'nh')}
    `
  );

  // 10. Wireless / Router
  d['network-wireless'] = wrap(
    'dnwif',
    `
    ${np('M 14 48 C 42 18 86 18 114 48 M 30 68 C 50 48 78 48 98 68 M 46 86 C 56 76 72 76 82 86', 'dnwif', 3.0, 'nh')}
    ${nc(64, 102, 8.5, 'dnwif', 2.4, 'url(#dnwif-n)')}
    `
  );

  // 11. Smartphone / Mobile Device
  d['phone'] = wrap(
    'dphn',
    `
    <rect x="32" y="12" width="64" height="104" rx="14" fill="url(#dphn-g)" stroke="url(#dphn-b)" stroke-width="1.9"/>
    <path d="M 36 16 L 92 16 L 92 50 C 74 44 54 46 36 54 Z" fill="url(#dphn-s)"/>
    ${np('M 46 12 L 82 12 C 90 12 96 18 96 26 L 96 102 C 96 110 90 116 82 116 L 46 116 C 38 116 32 110 32 102 L 32 26 C 32 18 38 12 46 12 Z', 'dphn', 2.2)}
    ${np('M 54 24 L 74 24 M 50 102 L 78 102', 'dphn', 2.4, 'nh')}
    `
  );

  // 12. Tablet / Drawing Pad
  d['tablet'] = wrap(
    'dtab',
    `
    <rect x="14" y="22" width="100" height="84" rx="12" fill="url(#dtab-g)" stroke="url(#dtab-b)" stroke-width="1.9"/>
    <path d="M 18 26 L 110 26 L 110 52 C 80 46 48 48 18 56 Z" fill="url(#dtab-s)"/>
    ${np('M 26 22 L 102 22 C 109 22 114 27 114 34 L 114 94 C 114 101 109 106 102 106 L 26 106 C 19 106 14 101 14 94 L 14 34 C 14 27 19 22 26 22 Z', 'dtab', 2.2)}
    ${np('M 48 82 L 88 42 M 44 86 L 54 84 L 46 76 Z', 'dtab', 2.4, 'nh')}
    `
  );

  // 13. Touchpad
  d['input-touchpad'] = wrap(
    'dtpd',
    `
    <rect x="14" y="20" width="100" height="88" rx="12" fill="url(#dtpd-g)" stroke="url(#dtpd-b)" stroke-width="1.9"/>
    ${np('M 26 20 L 102 20 C 109 20 114 25 114 32 L 114 96 C 114 103 109 108 102 108 L 26 108 C 19 108 14 103 14 96 L 14 32 C 14 25 19 20 26 20 Z', 'dtpd', 2.2)}
    ${np('M 16 82 L 112 82 M 64 82 L 64 108', 'dtpd', 2.1, 'nh')}
    `
  );

  // 14. Drive Partition / Volume Slice
  d['drive-partition'] = wrap(
    'dprt',
    `
    <circle cx="64" cy="64" r="46" fill="url(#dprt-g)" stroke="url(#dprt-b)" stroke-width="1.9"/>
    ${nc(64, 64, 46, 'dprt', 2.3)}
    ${np('M 64 18 L 64 64 L 104 86 M 64 64 L 24 86', 'dprt', 2.4, 'nh')}
    ${nc(64, 64, 10, 'dprt', 2.2, '#0D1C2B')}
    `
  );

  return d;
}

export const EXTRA_DEVICE_ALIASES: Record<string, string[]> = {
  'media-flash-sd-mmc': ['media-flash-memory-stick', 'media-flash-smart-media', 'media-flash-cf'],
  cpu: ['computer-chip', 'hardware-cpu', 'drive-harddisk-ieee1394'],
  'input-keyboard': ['preferences-desktop-keyboard', 'keyboard'],
  'input-mouse': ['preferences-desktop-peripherals', 'mouse'],
  'camera-web': ['camera-photo', 'camera-video', 'webcam'],
  'audio-speakers': ['audio-card', 'audio-subwoofer', 'multimedia-player'],
  'audio-input-microphone': ['microphone', 'audio-headset'],
  battery: ['ac-adapter', 'uninterruptible-power-supply'],
  'network-wired': ['network-modem', 'network-vpn'],
  'network-wireless': ['network-wireless-hotspot', 'network-cellular'],
  phone: ['smartphone', 'pda', 'multimedia-player-apple-ipod-touch'],
  tablet: ['input-tablet', 'graphics-tablet'],
  'input-touchpad': ['preferences-desktop-touchpad'],
  'drive-partition': ['drive-multidisk', 'drive-harddisk-raid'],
};

export function buildMimeTypeIcons(): Record<string, string> {
  const m: Record<string, string> = {};

  // 1. Generic File
  m['application-octet-stream'] = makeMimePage(
    'mgen',
    np('M 42 58 L 86 58 M 42 74 L 74 74', 'mgen', 2.4, 'nh')
  );

  // 2. Plain Text
  m['text-plain'] = makeMimePage(
    'mtxt',
    np('M 38 50 L 90 50 M 38 64 L 90 64 M 38 78 L 76 78', 'mtxt', 2.4, 'nh'),
    'TXT'
  );

  // 3. Markdown
  m['text-markdown'] = makeMimePage(
    'mmd',
    np('M 38 76 L 38 50 L 50 64 L 62 50 L 62 76 M 80 50 L 80 76 M 72 68 L 80 76 L 88 68', 'mmd', 2.5, 'nh'),
    'MD'
  );

  // 4. PDF Document
  m['application-pdf'] = makeMimePage(
    'mpdf',
    np('M 42 78 C 52 52 72 44 82 54 C 90 62 66 76 42 76 C 58 72 76 74 88 80', 'mpdf', 2.4, 'nh'),
    'PDF'
  );

  // 5. Word / Rich Document (.docx / .odt)
  m['application-msword'] = makeMimePage(
    'mdoc',
    np('M 38 50 L 46 78 L 56 56 L 66 78 L 74 50 M 82 56 L 92 56 M 82 70 L 92 70', 'mdoc', 2.4, 'nh'),
    'DOC'
  );

  // 6. Spreadsheet (.xlsx / .ods / .csv)
  m['application-vnd.ms-excel'] = makeMimePage(
    'mxls',
    np('M 38 48 L 90 48 L 90 84 L 38 84 Z M 38 60 L 90 60 M 38 72 L 90 72 M 56 48 L 56 84 M 74 48 L 74 84', 'mxls', 2.1, 'nh'),
    'XLS'
  );

  // 7. Presentation (.pptx / .odp)
  m['application-vnd.ms-powerpoint'] = makeMimePage(
    'mppt',
    np('M 36 48 L 92 48 L 92 80 L 36 80 Z M 64 80 L 64 88 M 50 88 L 78 88 M 48 70 L 58 60 L 68 68 L 80 56', 'mppt', 2.1, 'nh'),
    'PPT'
  );

  // 8. Image File (.png / .jpg / .webp / .svg)
  m['image-x-generic'] = makeMimePage(
    'mimg',
    `${np('M 34 82 L 54 58 L 68 72 L 80 56 L 94 82', 'mimg', 2.4, 'nh')}\n  ${nc(48, 48, 5.5, 'mimg', 2.0)}`,
    'IMG'
  );

  // 9. Video File (.mp4 / .mkv / .webm)
  m['video-x-generic'] = makeMimePage(
    'mvid',
    np('M 52 46 L 84 64 L 52 82 Z', 'mvid', 2.6, 'nh'),
    'VID'
  );

  // 10. Audio File (.mp3 / .flac / .wav / .ogg)
  m['audio-x-generic'] = makeMimePage(
    'maud',
    `${np('M 56 76 L 56 48 L 82 44 L 82 72', 'maud', 2.4, 'nh')}\n  ${nc(50, 76, 6, 'maud', 2.1)}\n  ${nc(76, 72, 6, 'maud', 2.1)}`,
    'AUD'
  );

  // 11. Archive (.zip / .tar.gz / .7z / .rar)
  m['application-x-archive'] = wrap(
    'marc',
    `
    <ellipse cx="64" cy="118" rx="38" ry="5" fill="#040B14" fill-opacity="0.34"/>
    <path d="M 64 12 L 110 36 L 110 90 L 64 114 L 18 90 L 18 36 Z" fill="url(#marc-g)" stroke="url(#marc-b)" stroke-width="1.9"/>
    <path d="M 64 14 L 106 36 L 64 58 L 22 36 Z" fill="url(#marc-s)"/>
    ${np('M 64 12 L 110 36 L 110 90 L 64 114 L 18 90 L 18 36 Z M 18 36 L 64 60 L 110 36 M 64 60 L 64 114', 'marc', 2.2)}
    ${nt('ZIP', 'marc', 92, 18)}
    `
  );

  // 12. Disk Image / ISO (.iso / .img)
  m['application-x-cd-image'] = wrap(
    'miso',
    `
    <circle cx="64" cy="64" r="48" fill="url(#miso-g)" stroke="url(#miso-b)" stroke-width="1.9"/>
    <path d="M 64 18 A 46 46 0 0 1 110 64 L 64 64 Z" fill="url(#miso-s)"/>
    ${nc(64, 64, 48, 'miso', 2.3)}
    ${nc(64, 64, 15, 'miso', 2.2, '#0D1C2C')}
    ${nt('ISO', 'miso', 100, 15)}
    `
  );

  // 13. Shell Script (.sh / .bash)
  m['text-x-script'] = makeMimePage(
    'msh',
    np('M 40 54 L 58 66 L 40 78 M 64 78 L 88 78', 'msh', 2.8, 'nh'),
    'SH'
  );

  // 14. Python (.py)
  m['text-x-python'] = makeMimePage(
    'mpy',
    np('M 48 56 C 48 48 56 44 66 44 C 76 44 80 48 80 56 L 80 64 L 54 64 M 80 72 C 80 80 72 84 62 84 C 52 84 48 80 48 72 L 48 64 L 74 64', 'mpy', 2.4, 'nh'),
    'PY'
  );

  // 15. JavaScript / TypeScript
  m['application-javascript'] = makeMimePage(
    'mjs',
    np('M 50 48 C 44 48 42 52 42 56 L 42 60 C 42 64 38 66 36 66 C 38 66 42 68 42 72 L 42 76 C 42 80 44 84 50 84 M 78 48 C 84 48 86 52 86 56 L 86 60 C 86 64 90 66 92 66 C 90 66 86 68 86 72 L 86 76 C 86 80 84 84 78 84', 'mjs', 2.4, 'nh'),
    'JS'
  );

  // 16. HTML / Web / Code
  m['text-html'] = makeMimePage(
    'mhtm',
    np('M 48 52 L 34 66 L 48 80 M 80 52 L 94 66 L 80 80 M 69 48 L 59 84', 'mhtm', 2.4, 'nh'),
    'CODE'
  );

  // 17. JSON / YAML / Config
  m['application-json'] = makeMimePage(
    'mjsn',
    np('M 48 50 L 40 66 L 48 82 M 80 50 L 88 66 L 80 82 M 64 56 L 64 58 M 64 72 L 64 74', 'mjsn', 2.6, 'nh'),
    'CFG'
  );

  // 18. Linux Executable / AppImage / Package
  m['application-x-executable'] = wrap(
    'mexe',
    `
    <path d="M 64 12 L 110 38 L 110 90 L 64 116 L 18 90 L 18 38 Z" fill="url(#mexe-g)" stroke="url(#mexe-b)" stroke-width="1.9"/>
    <path d="M 64 16 L 106 40 L 106 58 C 78 50 50 52 22 60 L 22 40 Z" fill="url(#mexe-s)"/>
    ${np('M 64 12 L 110 38 L 110 90 L 64 116 L 18 90 L 18 38 Z', 'mexe', 2.3)}
    ${np('M 48 48 L 84 64 L 48 80 Z', 'mexe', 2.6, 'nh')}
    `
  );

  // 19. Windows Executable (.exe / .msi)
  m['application-x-ms-dos-executable'] = makeMimePage(
    'mwin',
    np('M 40 52 L 62 48 L 62 64 L 40 64 Z M 66 47 L 88 44 L 88 64 L 66 64 Z M 40 68 L 62 68 L 62 84 L 40 80 Z M 66 68 L 88 68 L 88 88 L 66 85 Z', 'mwin', 2.0, 'nh'),
    'EXE'
  );

  // 20. Desktop Launcher (.desktop)
  m['application-x-desktop'] = makeMimePage(
    'mdsk',
    np('M 44 80 L 84 44 M 62 44 L 84 44 L 84 66', 'mdsk', 2.7, 'nh'),
    'APP'
  );

  // 21. Font File (.ttf / .otf / .woff)
  m['font-x-generic'] = makeMimePage(
    'mfnt',
    nt('Aa', 'mfnt', 76, 30),
    'FONT'
  );

  // 22. Key / Certificate / GPG
  m['application-x-pem-key'] = makeMimePage(
    'mkey',
    `${nc(50, 62, 11, 'mkey', 2.3)}\n  ${np('M 61 62 L 90 62 M 78 62 L 78 74 M 88 62 L 88 72', 'mkey', 2.5, 'nh')}`,
    'KEY'
  );

  // 23. Torrent (.torrent)
  m['application-x-bittorrent'] = makeMimePage(
    'mtor',
    np('M 64 44 L 64 82 M 48 68 L 64 84 L 80 68', 'mtor', 2.8, 'nv'),
    'TOR'
  );

  // 24. Database (.db / .sqlite / .sql)
  m['application-vnd.sqlite3'] = makeMimePage(
    'mdb',
    np('M 42 50 C 42 44 86 44 86 50 C 86 56 42 56 42 50 Z M 42 50 L 42 78 C 42 84 86 84 86 78 L 86 50 M 42 64 C 42 70 86 70 86 64', 'mdb', 2.1, 'nh'),
    'SQL'
  );

  // 25. 3D Model (.blend / .obj / .stl)
  m['application-x-blender'] = makeMimePage(
    'm3d',
    np('M 64 42 L 88 54 L 88 78 L 64 90 L 40 78 L 40 54 Z M 40 54 L 64 66 L 88 54 M 64 66 L 64 90', 'm3d', 2.1, 'nh'),
    '3D'
  );

  return m;
}

export const MIMETYPE_ALIASES: Record<string, string[]> = {
  'application-octet-stream': ['unknown', 'none', 'application-x-zerosize', 'application-x-sharedlib', 'application-x-object'],
  'text-plain': ['text-x-generic', 'text-x-readme', 'text-x-log', 'text-x-copying', 'text-x-install', 'text-x-authors', 'text-x-changelog', 'text-richtext', 'text-rtf'],
  'text-markdown': ['text-x-markdown', 'text-x-rst'],
  'application-pdf': ['x-office-document', 'application-epub+zip', 'application-x-mobipocket-ebook'],
  'application-msword': [
    'application-vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application-vnd.oasis.opendocument.text',
    'application-rtf',
    'wordprocessing',
  ],
  'application-vnd.ms-excel': [
    'application-vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application-vnd.oasis.opendocument.spreadsheet',
    'text-csv',
    'x-office-spreadsheet',
  ],
  'application-vnd.ms-powerpoint': [
    'application-vnd.openxmlformats-officedocument.presentationml.presentation',
    'application-vnd.oasis.opendocument.presentation',
    'x-office-presentation',
  ],
  'image-x-generic': [
    'image-png',
    'image-jpeg',
    'image-webp',
    'image-gif',
    'image-bmp',
    'image-tiff',
    'image-svg+xml',
    'image-svg+xml-compressed',
    'image-x-ico',
    'image-avif',
    'image-heif',
    'image-vnd.adobe.photoshop',
    'image-x-xcf',
  ],
  'video-x-generic': [
    'video-mp4',
    'video-x-matroska',
    'video-webm',
    'video-x-msvideo',
    'video-quicktime',
    'video-mpeg',
    'video-ogg',
    'video-x-flv',
  ],
  'audio-x-generic': [
    'audio-mpeg',
    'audio-flac',
    'audio-x-flac',
    'audio-ogg',
    'audio-x-wav',
    'audio-mp4',
    'audio-aac',
    'audio-x-vorbis+ogg',
    'audio-x-opus+ogg',
    'audio-x-mpegurl',
  ],
  'application-x-archive': [
    'application-zip',
    'application-x-compressed-tar',
    'application-x-tar',
    'application-gzip',
    'application-x-gzip',
    'application-x-7z-compressed',
    'application-vnd.rar',
    'application-x-rar',
    'application-x-bzip',
    'application-x-bzip2',
    'application-x-xz',
    'application-x-zstd',
    'application-zstd',
    'package-x-generic',
  ],
  'application-x-cd-image': [
    'application-x-iso',
    'application-x-raw-disk-image',
    'application-vnd.efi.iso',
    'application-x-cue',
  ],
  'text-x-script': [
    'application-x-shellscript',
    'text-x-shellscript',
    'application-x-perl',
    'application-x-ruby',
    'application-x-awk',
    'text-x-patch',
  ],
  'text-x-python': ['text-x-python3', 'application-x-python-bytecode'],
  'application-javascript': ['text-javascript', 'text-x-javascript', 'text-x-typescript', 'application-typescript'],
  'text-html': [
    'text-css',
    'application-xml',
    'text-xml',
    'text-x-csrc',
    'text-x-c++src',
    'text-x-chdr',
    'text-x-c++hdr',
    'text-x-rust',
    'text-x-go',
    'text-x-java',
    'text-x-csharp',
    'application-x-php',
    'text-x-lua',
    'text-x-makefile',
    'text-x-cmake',
  ],
  'application-json': ['application-x-yaml', 'text-x-yaml', 'application-toml', 'text-x-toml', 'text-x-ini', 'application-x-config'],
  'application-x-executable': [
    'application-x-appimage',
    'application-vnd.appimage',
    'application-vnd.debian.binary-package',
    'application-x-deb',
    'application-x-rpm',
    'application-vnd.flatpak',
    'application-vnd.flatpak.ref',
    'application-x-alpm-package',
    'application-x-pkg',
    'application-x-elf',
  ],
  'application-x-ms-dos-executable': ['application-x-msi', 'application-x-msdownload', 'application-vnd.microsoft.portable-executable'],
  'application-x-desktop': ['application-x-gnome-app-info', 'text-x-desktop'],
  'font-x-generic': ['font-ttf', 'font-otf', 'font-woff', 'font-woff2', 'application-x-font-ttf', 'application-x-font-otf'],
  'application-x-pem-key': ['application-pgp-keys', 'application-pgp-encrypted', 'application-pgp-signature', 'application-x-x509-ca-cert', 'application-pkcs12'],
  'application-x-bittorrent': ['application-x-torrent'],
  'application-vnd.sqlite3': ['application-x-sqlite3', 'application-sql', 'text-x-sql'],
  'application-x-blender': ['model-obj', 'model-stl', 'model-gltf-binary', 'model-gltf+json'],
};
