/**
 * Goshawk Prism — Transparent Frosted-Glass & Neon System Tray / Status Icons
 * Designed specifically on a 24x24 pixel grid for razor-sharp KDE Plasma 6
 * System Tray legibility at 16px, 22px, and 24px with ZERO background tiles.
 */

function trayDefs(id: string): string {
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
  <linearGradient id="${id}-g" x1="12%" y1="8%" x2="88%" y2="92%">
    <stop offset="0%" stop-color="#CBEBFF" stop-opacity="0.50"/>
    <stop offset="50%" stop-color="#3C6384" stop-opacity="0.46"/>
    <stop offset="100%" stop-color="#112233" stop-opacity="0.72"/>
  </linearGradient>
  <linearGradient id="${id}-dim" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="#7EA6C8" stop-opacity="0.42"/>
    <stop offset="100%" stop-color="#385874" stop-opacity="0.34"/>
  </linearGradient>
</defs>`;
}

/** Pure-vector QtSvg-safe glowing neon stroke tuned for 22px–24px tray icons */
function tn(d: string, id: string, w = 1.55, grad: 'n' | 'nh' = 'n'): string {
  const g = `url(#${id}-${grad})`;
  return [
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 2.7).toFixed(2)}" stroke-opacity="0.18" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${(w * 1.65).toFixed(2)}" stroke-opacity="0.40" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="${g}" stroke-width="${w.toFixed(2)}" stroke-opacity="0.98" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="${d}" fill="none" stroke="#E8FFFF" stroke-width="${Math.max(0.45, w * 0.34).toFixed(2)}" stroke-opacity="0.86" stroke-linecap="round" stroke-linejoin="round"/>`,
  ].join('\n  ');
}

function tc(cx: number, cy: number, r: number, id: string, w = 1.45, fill = 'none'): string {
  const g = `url(#${id}-n)`;
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${g}" stroke-width="${(w * 2.6).toFixed(2)}" stroke-opacity="0.18"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${g}" stroke-width="${w.toFixed(2)}" stroke-opacity="0.98"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#E8FFFF" stroke-width="${Math.max(0.45, w * 0.34).toFixed(2)}" stroke-opacity="0.86"/>`,
  ].join('\n  ');
}

function wrapTray(id: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22">
${trayDefs(id)}
  ${body}
</svg>
`;
}

export function buildTrayStatusIcons(): Record<string, string> {
  const s: Record<string, string> = {};

  // --- Audio / Volume ---
  const speakerBody = (id: string) =>
    `<path d="M 3 9.2 L 7.2 9.2 L 12 4.8 L 12 19.2 L 7.2 14.8 L 3 14.8 Z" fill="url(#${id}-g)"/>\n  ${tn('M 3 9.2 L 7.2 9.2 L 12 4.8 L 12 19.2 L 7.2 14.8 L 3 14.8 Z', id, 1.4)}`;

  s['audio-volume-high'] = wrapTray(
    'volh',
    `
    ${speakerBody('volh')}
    ${tn('M 15.0 9.0 C 16.5 10.6 16.5 13.4 15.0 15.0 M 17.5 6.8 C 20.1 9.6 20.1 14.4 17.5 17.2 M 19.8 4.8 C 23.0 8.8 23.0 15.2 19.8 19.2', 'volh', 1.4)}
    `
  );
  s['audio-volume-medium'] = wrapTray(
    'volm',
    `
    ${speakerBody('volm')}
    ${tn('M 15.0 9.0 C 16.5 10.6 16.5 13.4 15.0 15.0 M 17.6 6.8 C 20.2 9.6 20.2 14.4 17.6 17.2', 'volm', 1.4)}
    <path d="M 20.0 5.0 C 22.8 8.8 22.8 15.2 20.0 19.0" fill="none" stroke="url(#volm-dim)" stroke-width="1.3" stroke-linecap="round"/>
    `
  );
  s['audio-volume-low'] = wrapTray(
    'voll',
    `
    ${speakerBody('voll')}
    ${tn('M 15.0 9.0 C 16.5 10.6 16.5 13.4 15.0 15.0', 'voll', 1.45)}
    <path d="M 17.6 6.8 C 20.2 9.6 20.2 14.4 17.6 17.2" fill="none" stroke="url(#voll-dim)" stroke-width="1.3" stroke-linecap="round"/>
    `
  );
  s['audio-volume-muted'] = wrapTray(
    'volx',
    `
    ${speakerBody('volx')}
    ${tn('M 15.5 9.0 L 21.0 15.0 M 21.0 9.0 L 15.5 15.0', 'volx', 1.5, 'nh')}
    `
  );
  s['microphone-sensitivity-high'] = wrapTray(
    'mic',
    `
    <rect x="8.5" y="3" width="7" height="10.5" rx="3.5" fill="url(#mic-g)"/>
    ${tn('M 12 3 C 14 3 15.5 4.5 15.5 6.5 L 15.5 10 C 15.5 12 14 13.5 12 13.5 C 10 13.5 8.5 12 8.5 10 L 8.5 6.5 C 8.5 4.5 10 3 12 3 Z', 'mic', 1.4)}
    ${tn('M 6 10.5 C 6 14 8.7 16.8 12 16.8 C 15.3 16.8 18 14 18 10.5 M 12 16.8 L 12 20.5 M 8.8 20.5 L 15.2 20.5', 'mic', 1.45, 'nh')}
    `
  );
  s['microphone-sensitivity-muted'] = wrapTray(
    'micx',
    `
    <rect x="8.5" y="3" width="7" height="10.5" rx="3.5" fill="url(#micx-g)"/>
    <path d="M 12 3 C 14 3 15.5 4.5 15.5 6.5 L 15.5 10 C 15.5 12 14 13.5 12 13.5 C 10 13.5 8.5 12 8.5 10 L 8.5 6.5 C 8.5 4.5 10 3 12 3 Z M 6 10.5 C 6 14 8.7 16.8 12 16.8 C 15.3 16.8 18 14 18 10.5 M 12 16.8 L 12 20.5" fill="none" stroke="url(#micx-dim)" stroke-width="1.4" stroke-linecap="round"/>
    ${tn('M 4 4 L 20 20', 'micx', 1.6, 'nh')}
    `
  );

  // --- Network: Wi-Fi, Ethernet, VPN, Airplane ---
  s['network-wireless-connected-100'] = wrapTray(
    'wifi4',
    `
    ${tn('M 2.5 8.8 C 7.8 3.8 16.2 3.8 21.5 8.8 M 5.5 12.2 C 9.2 8.8 14.8 8.8 18.5 12.2 M 8.6 15.6 C 10.6 13.8 13.4 13.8 15.4 15.6', 'wifi4', 1.55, 'nh')}
    ${tc(12, 19.0, 1.5, 'wifi4', 1.3, 'url(#wifi4-n)')}
    `
  );
  s['network-wireless-connected-75'] = wrapTray(
    'wifi3',
    `
    <path d="M 2.5 8.8 C 7.8 3.8 16.2 3.8 21.5 8.8" fill="none" stroke="url(#wifi3-dim)" stroke-width="1.4" stroke-linecap="round"/>
    ${tn('M 5.5 12.2 C 9.2 8.8 14.8 8.8 18.5 12.2 M 8.6 15.6 C 10.6 13.8 13.4 13.8 15.4 15.6', 'wifi3', 1.55, 'nh')}
    ${tc(12, 19.0, 1.5, 'wifi3', 1.3, 'url(#wifi3-n)')}
    `
  );
  s['network-wireless-connected-50'] = wrapTray(
    'wifi2',
    `
    <path d="M 2.5 8.8 C 7.8 3.8 16.2 3.8 21.5 8.8 M 5.5 12.2 C 9.2 8.8 14.8 8.8 18.5 12.2" fill="none" stroke="url(#wifi2-dim)" stroke-width="1.4" stroke-linecap="round"/>
    ${tn('M 8.6 15.6 C 10.6 13.8 13.4 13.8 15.4 15.6', 'wifi2', 1.55, 'nh')}
    ${tc(12, 19.0, 1.5, 'wifi2', 1.3, 'url(#wifi2-n)')}
    `
  );
  s['network-wireless-connected-25'] = wrapTray(
    'wifi1',
    `
    <path d="M 2.5 8.8 C 7.8 3.8 16.2 3.8 21.5 8.8 M 5.5 12.2 C 9.2 8.8 14.8 8.8 18.5 12.2 M 8.6 15.6 C 10.6 13.8 13.4 13.8 15.4 15.6" fill="none" stroke="url(#wifi1-dim)" stroke-width="1.4" stroke-linecap="round"/>
    ${tc(12, 19.0, 1.7, 'wifi1', 1.3, 'url(#wifi1-n)')}
    `
  );
  s['network-wireless-disconnected'] = wrapTray(
    'wifix',
    `
    <path d="M 2.5 8.8 C 7.8 3.8 16.2 3.8 21.5 8.8 M 5.5 12.2 C 9.2 8.8 14.8 8.8 18.5 12.2 M 8.6 15.6 C 10.6 13.8 13.4 13.8 15.4 15.6" fill="none" stroke="url(#wifix-dim)" stroke-width="1.4" stroke-linecap="round"/>
    ${tn('M 4 4 L 20 20', 'wifix', 1.6, 'nh')}
    `
  );
  s['network-wired-activated'] = wrapTray(
    'wired',
    `
    <rect x="4" y="4" width="16" height="12.5" rx="2.5" fill="url(#wired-g)"/>
    ${tn('M 6.5 4 L 17.5 4 C 19 4 20 5 20 6.5 L 20 14 C 20 15.5 19 16.5 17.5 16.5 L 14.5 16.5 L 14.5 19.5 L 9.5 19.5 L 9.5 16.5 L 6.5 16.5 C 5 16.5 4 15.5 4 14 L 4 6.5 C 4 5 5 4 6.5 4 Z', 'wired', 1.4)}
    ${tn('M 8 7.5 L 8 11.5 M 12 7.5 L 12 11.5 M 16 7.5 L 16 11.5', 'wired', 1.4, 'nh')}
    `
  );
  s['network-wired-unavailable'] = wrapTray(
    'wiredx',
    `
    <rect x="4" y="4" width="16" height="12.5" rx="2.5" fill="url(#wiredx-g)"/>
    <path d="M 6.5 4 L 17.5 4 C 19 4 20 5 20 6.5 L 20 14 C 20 15.5 19 16.5 17.5 16.5 L 14.5 16.5 L 14.5 19.5 L 9.5 19.5 L 9.5 16.5 L 6.5 16.5 C 5 16.5 4 15.5 4 14 L 4 6.5 C 4 5 5 4 6.5 4 Z" fill="none" stroke="url(#wiredx-dim)" stroke-width="1.4"/>
    ${tn('M 4 4 L 20 20', 'wiredx', 1.6, 'nh')}
    `
  );
  s['network-vpn'] = wrapTray(
    'vpn',
    `
    <path d="M 12 2.5 L 20 5.8 L 19 13.5 C 18.4 17.5 15.6 20.2 12 21.5 C 8.4 20.2 5.6 17.5 5 13.5 L 4 5.8 Z" fill="url(#vpn-g)"/>
    ${tn('M 12 2.5 L 20 5.8 L 19 13.5 C 18.4 17.5 15.6 20.2 12 21.5 C 8.4 20.2 5.6 17.5 5 13.5 L 4 5.8 Z', 'vpn', 1.45)}
    ${tn('M 9.2 12.2 L 11.2 14.2 L 15.2 9.6', 'vpn', 1.55, 'nh')}
    `
  );
  s['network-flightmode-on'] = wrapTray(
    'air',
    `
    <path d="M 12 2.5 L 14.2 9.2 L 21 12 L 21 14.2 L 14.2 13 L 14.2 18 L 16.8 19.8 L 16.8 21.5 L 12 20.2 L 7.2 21.5 L 7.2 19.8 L 9.8 18 L 9.8 13 L 3 14.2 L 3 12 L 9.8 9.2 Z" fill="url(#air-g)"/>
    ${tn('M 12 2.5 L 14.2 9.2 L 21 12 L 21 14.2 L 14.2 13 L 14.2 18 L 16.8 19.8 L 16.8 21.5 L 12 20.2 L 7.2 21.5 L 7.2 19.8 L 9.8 18 L 9.8 13 L 3 14.2 L 3 12 L 9.8 9.2 Z', 'air', 1.35)}
    `
  );

  // --- Battery & Brightness ---
  const batShell = (id: string) =>
    `<rect x="2.5" y="6.5" width="16.5" height="11" rx="2.4" fill="url(#${id}-g)"/>\n  ${tn('M 4.9 6.5 L 16.6 6.5 C 18 6.5 19 7.5 19 8.9 L 19 15.1 C 19 16.5 18 17.5 16.6 17.5 L 4.9 17.5 C 3.5 17.5 2.5 16.5 2.5 15.1 L 2.5 8.9 C 2.5 7.5 3.5 6.5 4.9 6.5 Z M 21.2 9.8 L 21.2 14.2', id, 1.35)}`;

  s['battery-full'] = wrapTray(
    'batf',
    `
    ${batShell('batf')}
    ${tn('M 5.6 9.5 L 5.6 14.5 M 9.0 9.5 L 9.0 14.5 M 12.4 9.5 L 12.4 14.5 M 15.8 9.5 L 15.8 14.5', 'batf', 1.5, 'nh')}
    `
  );
  s['battery-medium'] = wrapTray(
    'batm',
    `
    ${batShell('batm')}
    ${tn('M 5.6 9.5 L 5.6 14.5 M 9.2 9.5 L 9.2 14.5', 'batm', 1.55, 'nh')}
    `
  );
  s['battery-low'] = wrapTray(
    'batl',
    `
    ${batShell('batl')}
    ${tn('M 5.6 9.5 L 5.6 14.5', 'batl', 1.75, 'nh')}
    `
  );
  s['battery-charging'] = wrapTray(
    'batc',
    `
    ${batShell('batc')}
    ${tn('M 11.8 8.4 L 8.8 12.2 L 11.4 12.2 L 9.8 15.8 L 13.8 11.4 L 11.2 11.4 Z', 'batc', 1.35, 'nh')}
    `
  );
  s['brightness-high'] = wrapTray(
    'brt',
    `
    <circle cx="12" cy="12" r="4.2" fill="url(#brt-g)"/>
    ${tc(12, 12, 4.2, 'brt', 1.4)}
    ${tn('M 12 2.5 L 12 5.0 M 12 19.0 L 12 21.5 M 2.5 12 L 5.0 12 M 19.0 12 L 21.5 12 M 5.3 5.3 L 7.1 7.1 M 16.9 16.9 L 18.7 18.7 M 18.7 5.3 L 16.9 7.1 M 7.1 16.9 L 5.3 18.7', 'brt', 1.4, 'nh')}
    `
  );

  // --- Bluetooth ---
  s['preferences-system-bluetooth'] = wrapTray(
    'bt',
    `
    ${tn('M 7.2 7.5 L 16.8 16.2 L 12 20.5 L 12 3.5 L 16.8 7.8 L 7.2 16.5', 'bt', 1.65)}
    `
  );
  s['preferences-system-bluetooth-inactive'] = wrapTray(
    'btx',
    `
    <path d="M 7.2 7.5 L 16.8 16.2 L 12 20.5 L 12 3.5 L 16.8 7.8 L 7.2 16.5" fill="none" stroke="url(#btx-dim)" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
    ${tn('M 4 4 L 20 20', 'btx', 1.6, 'nh')}
    `
  );

  // --- Notifications ---
  s['notifications'] = wrapTray(
    'notif',
    `
    <path d="M 12 3.2 C 8.4 3.2 6 6.0 6 9.8 L 6 14.5 L 3.8 17.5 L 20.2 17.5 L 18 14.5 L 18 9.8 C 18 6.0 15.6 3.2 12 3.2 Z" fill="url(#notif-g)"/>
    ${tn('M 12 3.2 C 8.4 3.2 6 6.0 6 9.8 L 6 14.5 L 3.8 17.5 L 20.2 17.5 L 18 14.5 L 18 9.8 C 18 6.0 15.6 3.2 12 3.2 Z M 9.8 19.6 C 10.6 20.8 13.4 20.8 14.2 19.6', 'notif', 1.45)}
    `
  );
  s['notifications-disabled'] = wrapTray(
    'notifx',
    `
    <path d="M 12 3.2 C 8.4 3.2 6 6.0 6 9.8 L 6 14.5 L 3.8 17.5 L 20.2 17.5 L 18 14.5 L 18 9.8 C 18 6.0 15.6 3.2 12 3.2 Z" fill="url(#notifx-g)" stroke="url(#notifx-dim)" stroke-width="1.35"/>
    ${tn('M 4 4 L 20 20', 'notifx', 1.6, 'nh')}
    `
  );

  // --- Clipboard (Klipper) ---
  s['klipper'] = wrapTray(
    'klip',
    `
    <rect x="4.8" y="4.8" width="14.4" height="16.2" rx="2.6" fill="url(#klip-g)"/>
    ${tn('M 8.5 4.8 L 7.2 4.8 C 5.8 4.8 4.8 5.8 4.8 7.2 L 4.8 18.6 C 4.8 20.0 5.8 21.0 7.2 21.0 L 16.8 21.0 C 18.2 21.0 19.2 20.0 19.2 18.6 L 19.2 7.2 C 19.2 5.8 18.2 4.8 16.8 4.8 L 15.5 4.8', 'klip', 1.4)}
    ${tn('M 9.0 3.0 L 15.0 3.0 L 15.0 6.2 L 9.0 6.2 Z M 8.2 11.0 L 15.8 11.0 M 8.2 15.0 L 13.8 15.0', 'klip', 1.35, 'nh')}
    `
  );

  // --- Device Notifier / USB ---
  s['device-notifier'] = wrapTray(
    'devn',
    `
    <rect x="6.5" y="9.2" width="11" height="11.6" rx="2.6" fill="url(#devn-g)"/>
    ${tn('M 8.5 3.2 L 15.5 3.2 L 15.5 9.2 L 8.5 9.2 Z M 8.8 9.2 L 15.2 9.2 C 16.6 9.2 17.5 10.2 17.5 11.6 L 17.5 18.4 C 17.5 19.8 16.6 20.8 15.2 20.8 L 8.8 20.8 C 7.4 20.8 6.5 19.8 6.5 18.4 L 6.5 11.6 C 6.5 10.2 7.4 9.2 8.8 9.2 Z', 'devn', 1.4)}
    ${tn('M 12 12.2 L 12 17.6 M 9.8 14.6 L 12 12.2 L 14.2 14.6', 'devn', 1.35, 'nh')}
    `
  );

  // --- Updates / Discover Notifier ---
  s['update-high'] = wrapTray(
    'upd',
    `
    <circle cx="12" cy="12" r="8.8" fill="url(#upd-g)"/>
    ${tc(12, 12, 8.8, 'upd', 1.45)}
    ${tn('M 12 16.4 L 12 7.8 M 8.4 11.2 L 12 7.6 L 15.6 11.2', 'upd', 1.6, 'nh')}
    `
  );

  // --- Media Player ---
  s['media-playback-playing'] = wrapTray(
    'medp',
    `
    <circle cx="12" cy="12" r="8.8" fill="url(#medp-g)"/>
    ${tc(12, 12, 8.8, 'medp', 1.4)}
    ${tn('M 10.0 8.2 L 16.4 12.0 L 10.0 15.8 Z', 'medp', 1.5, 'nh')}
    `
  );

  // --- Vault / Padlock ---
  s['plasmavault'] = wrapTray(
    'vlt',
    `
    <rect x="4.8" y="10.2" width="14.4" height="10.4" rx="2.6" fill="url(#vlt-g)"/>
    ${tn('M 7.2 10.2 L 16.8 10.2 C 18.2 10.2 19.2 11.2 19.2 12.6 L 19.2 18.2 C 19.2 19.6 18.2 20.6 16.8 20.6 L 7.2 20.6 C 5.8 20.6 4.8 19.6 4.8 18.2 L 4.8 12.6 C 4.8 11.2 5.8 10.2 7.2 10.2 Z M 8.2 10.2 L 8.2 7.2 C 8.2 4.8 9.9 3.2 12 3.2 C 14.1 3.2 15.8 4.8 15.8 7.2 L 15.8 10.2', 'vlt', 1.4)}
    ${tc(12, 15.2, 1.3, 'vlt', 1.2, 'url(#vlt-n)')}
    `
  );

  // --- KDE Connect ---
  s['kdeconnect-tray'] = wrapTray(
    'kct',
    `
    <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.4" fill="url(#kct-g)"/>
    ${tn('M 8.9 2.8 L 15.1 2.8 C 16.5 2.8 17.5 3.8 17.5 5.2 L 17.5 18.8 C 17.5 20.2 16.5 21.2 15.1 21.2 L 8.9 21.2 C 7.5 21.2 6.5 20.2 6.5 18.8 L 6.5 5.2 C 6.5 3.8 7.5 2.8 8.9 2.8 Z M 10.4 18.2 L 13.6 18.2', 'kct', 1.4)}
    ${tn('M 9.6 9.6 C 11.0 8.2 13.0 8.2 14.4 9.6 M 10.8 11.6 C 11.5 11.0 12.5 11.0 13.2 11.6', 'kct', 1.3, 'nh')}
    `
  );

  // --- Keyboard / Input ---
  s['input-keyboard'] = wrapTray(
    'kbd',
    `
    <rect x="2.5" y="6" width="19" height="12" rx="2.6" fill="url(#kbd-g)"/>
    ${tn('M 5.1 6 L 18.9 6 C 20.4 6 21.5 7.1 21.5 8.6 L 21.5 15.4 C 21.5 16.9 20.4 18 18.9 18 L 5.1 18 C 3.6 18 2.5 16.9 2.5 15.4 L 2.5 8.6 C 2.5 7.1 3.6 6 5.1 6 Z', 'kbd', 1.4)}
    ${tn('M 6.0 10.0 L 7.8 10.0 M 10.6 10.0 L 13.4 10.0 M 16.2 10.0 L 18.0 10.0 M 7.6 14.2 L 16.4 14.2', 'kbd', 1.45, 'nh')}
    `
  );

  // --- System Tray Expand Arrow & Configure ---
  s['arrow-up'] = wrapTray('aru', tn('M 5.5 15.0 L 12.0 8.5 L 18.5 15.0', 'aru', 1.85, 'nh'));
  s['arrow-down'] = wrapTray('ard', tn('M 5.5 9.0 L 12.0 15.5 L 18.5 9.0', 'ard', 1.85, 'nh'));
  s['configure'] = wrapTray(
    'cfg',
    `
    <circle cx="12" cy="12" r="5.2" fill="url(#cfg-g)"/>
    ${tc(12, 12, 4.6, 'cfg', 1.45)}
    ${tn('M 12 3.0 L 12 5.4 M 12 18.6 L 12 21.0 M 3.0 12 L 5.4 12 M 18.6 12 L 21.0 12 M 5.6 5.6 L 7.4 7.4 M 16.6 16.6 L 18.4 18.4 M 18.4 5.6 L 16.6 7.4 M 7.4 16.6 L 5.6 18.4', 'cfg', 1.5, 'nh')}
    `
  );

  // --- Popular Third-Party StatusNotifier Tray Icons ---
  s['mockingbird-tray'] = wrapTray(
    'mbtr',
    `
    <path d="M 3 6.2 L 11 4.6 L 11 11.2 L 3 11.2 Z M 13 4.2 L 21 2.8 L 21 11.2 L 13 11.2 Z M 3 12.8 L 11 12.8 L 11 19.4 L 3 17.8 Z M 13 12.8 L 21 12.8 L 21 21.2 L 13 19.8 Z" fill="url(#mbtr-g)"/>
    ${tn('M 3 6.2 L 11 4.6 L 11 11.2 L 3 11.2 Z M 13 4.2 L 21 2.8 L 21 11.2 L 13 11.2 Z M 3 12.8 L 11 12.8 L 11 19.4 L 3 17.8 Z M 13 12.8 L 21 12.8 L 21 21.2 L 13 19.8 Z', 'mbtr', 1.25)}
    `
  );
  s['steam_tray_mono'] = wrapTray(
    'stmtr',
    `
    <circle cx="12" cy="12" r="8.8" fill="url(#stmtr-g)"/>
    ${tc(12, 12, 8.8, 'stmtr', 1.4)}
    ${tc(15.0, 9.2, 2.3, 'stmtr', 1.3)}
    ${tc(9.4, 15.2, 1.8, 'stmtr', 1.3)}
    ${tn('M 13.4 10.8 L 10.6 13.8 M 3.8 13.0 L 8.0 14.8', 'stmtr', 1.45, 'nh')}
    `
  );
  s['discord-tray'] = wrapTray(
    'dsctr',
    `
    <path d="M 7.2 6.0 C 9.4 5.2 14.6 5.2 16.8 6.0 L 18.8 7.5 C 20.6 10.6 21.0 14.0 20.2 17.2 C 18.4 18.6 16.4 19.2 14.6 19.4 L 13.6 17.8 C 12.6 18.0 11.4 18.0 10.4 17.8 L 9.4 19.4 C 7.6 19.2 5.6 18.6 3.8 17.2 C 3.0 14.0 3.4 10.6 5.2 7.5 Z" fill="url(#dsctr-g)"/>
    ${tn('M 7.2 6.0 C 9.4 5.2 14.6 5.2 16.8 6.0 L 18.8 7.5 C 20.6 10.6 21.0 14.0 20.2 17.2 C 18.4 18.6 16.4 19.2 14.6 19.4 L 13.6 17.8 C 12.6 18.0 11.4 18.0 10.4 17.8 L 9.4 19.4 C 7.6 19.2 5.6 18.6 3.8 17.2 C 3.0 14.0 3.4 10.6 5.2 7.5 Z', 'dsctr', 1.35)}
    ${tc(9.2, 12.8, 1.2, 'dsctr', 1.2)}
    ${tc(14.8, 12.8, 1.2, 'dsctr', 1.2)}
    `
  );
  s['obs-tray'] = wrapTray(
    'obstr',
    `
    <circle cx="12" cy="12" r="8.8" fill="url(#obstr-g)"/>
    ${tc(12, 12, 8.8, 'obstr', 1.4)}
    ${tc(12, 8.2, 2.2, 'obstr', 1.2)}
    ${tc(8.6, 14.2, 2.2, 'obstr', 1.2)}
    ${tc(15.4, 14.2, 2.2, 'obstr', 1.2)}
    `
  );
  s['telegram-panel'] = wrapTray(
    'tgtr',
    `
    <path d="M 20.8 4.2 L 3.0 11.2 L 9.4 13.8 L 17.2 8.2 L 11.4 15.2 L 15.8 19.8 Z" fill="url(#tgtr-g)"/>
    ${tn('M 20.8 4.2 L 3.0 11.2 L 9.4 13.8 L 15.8 19.8 Z M 9.4 13.8 L 17.0 8.2', 'tgtr', 1.4)}
    `
  );
  s['nextcloud-ok'] = wrapTray(
    'cldtr',
    `
    <path d="M 6.8 17.8 L 17.8 17.8 C 20.0 17.8 21.5 16.2 21.5 14.2 C 21.5 12.4 20.2 11.0 18.4 10.8 C 18.0 7.4 15.2 5.2 12.0 5.2 C 9.2 5.2 6.8 7.0 6.0 9.6 C 4.0 10.0 2.5 11.6 2.5 13.8 C 2.5 16.0 4.4 17.8 6.8 17.8 Z" fill="url(#cldtr-g)"/>
    ${tn('M 6.8 17.8 L 17.8 17.8 C 20.0 17.8 21.5 16.2 21.5 14.2 C 21.5 12.4 20.2 11.0 18.4 10.8 C 18.0 7.4 15.2 5.2 12.0 5.2 C 9.2 5.2 6.8 7.0 6.0 9.6 C 4.0 10.0 2.5 11.6 2.5 13.8 C 2.5 16.0 4.4 17.8 6.8 17.8 Z', 'cldtr', 1.4)}
    `
  );
  s['qbittorrent-tray'] = wrapTray(
    'qbtr',
    `
    <circle cx="12" cy="12" r="8.8" fill="url(#qbtr-g)"/>
    ${tc(12, 12, 8.8, 'qbtr', 1.4)}
    ${tn('M 12 7.2 L 12 16.4 M 8.6 13.0 L 12 16.6 L 15.4 13.0', 'qbtr', 1.55, 'nh')}
    `
  );
  s['printer-printing'] = wrapTray(
    'prntr',
    `
    <rect x="4" y="9" width="16" height="8" rx="2" fill="url(#prntr-g)"/>
    ${tn('M 7 4.2 L 17 4.2 L 17 9 L 7 9 Z M 5.8 9 L 18.2 9 C 19.4 9 20 9.8 20 11 L 20 15.2 C 20 16.4 19.4 17 18.2 17 L 17 17 M 7 17 L 5.8 17 C 4.6 17 4 16.4 4 15.2 L 4 11 C 4 9.8 4.6 9 5.8 9 Z M 7 14 L 17 14 L 17 20 L 7 20 Z', 'prntr', 1.35)}
    `
  );
  s['weather-clear'] = wrapTray(
    'wth',
    `
    <circle cx="10.2" cy="9.4" r="3.6" fill="url(#wth-g)"/>
    ${tc(10.2, 9.4, 3.6, 'wth', 1.3)}
    <path d="M 8.5 18.8 L 18.2 18.8 C 20.0 18.8 21.2 17.5 21.2 15.8 C 21.2 14.3 20.1 13.1 18.6 13.0 C 18.2 10.6 16.2 9.2 14.0 9.2 C 11.8 9.2 10.0 10.6 9.6 12.6 C 7.8 12.8 6.4 14.2 6.4 16.0 C 6.4 17.6 7.3 18.8 8.5 18.8 Z" fill="url(#wth-g)"/>
    ${tn('M 8.5 18.8 L 18.2 18.8 C 20.0 18.8 21.2 17.5 21.2 15.8 C 21.2 14.3 20.1 13.1 18.6 13.0 C 18.2 10.6 16.2 9.2 14.0 9.2 C 11.8 9.2 10.0 10.6 9.6 12.6 C 7.8 12.8 6.4 14.2 6.4 16.0 C 6.4 17.6 7.3 18.8 8.5 18.8 Z', 'wth', 1.35)}
    `
  );
  s['system-shutdown'] = wrapTray(
    'pwr',
    `
    ${tn('M 12 3.2 L 12 11.4 M 7.2 6.4 C 4.8 8.2 3.8 11.4 4.8 14.6 C 5.8 18.0 8.8 20.2 12 20.2 C 15.2 20.2 18.2 18.0 19.2 14.6 C 20.2 11.4 19.2 8.2 16.8 6.4', 'pwr', 1.65)}
    `
  );

  return s;
}

export const TRAY_STATUS_ALIASES: Record<string, string[]> = {
  'audio-volume-high': [
    'audio-volume-high-symbolic',
    'audio-volume-high-panel',
    'volume-level-high',
    'audio-ready',
  ],
  'audio-volume-medium': ['audio-volume-medium-symbolic', 'audio-volume-medium-panel', 'volume-level-medium'],
  'audio-volume-low': ['audio-volume-low-symbolic', 'audio-volume-low-panel', 'volume-level-low'],
  'audio-volume-muted': [
    'audio-volume-muted-symbolic',
    'audio-volume-muted-panel',
    'audio-volume-muted-blocking',
    'audio-volume-muted-blocking-panel',
    'audio-volume-muted-blocking-symbolic',
    'volume-level-muted',
  ],
  'microphone-sensitivity-high': [
    'microphone-sensitivity-high-symbolic',
    'microphone-sensitivity-medium',
    'microphone-sensitivity-medium-symbolic',
    'microphone-sensitivity-low',
    'microphone-sensitivity-low-symbolic',
    'audio-input-microphone',
    'audio-input-microphone-symbolic',
    'mic-on',
  ],
  'microphone-sensitivity-muted': [
    'microphone-sensitivity-muted-symbolic',
    'audio-input-microphone-muted',
    'audio-input-microphone-muted-symbolic',
    'mic-off',
  ],
  'network-wireless-connected-100': [
    'network-wireless-connected-100-symbolic',
    'network-wireless-signal-excellent',
    'network-wireless-signal-excellent-symbolic',
    'network-wireless-100',
    'network-wireless-100-locked',
    'network-wireless-100-symbolic',
    'network-wireless-full',
    'network-wireless',
    'network-wireless-symbolic',
    'nm-signal-100',
    'nm-signal-100-secure',
  ],
  'network-wireless-connected-75': [
    'network-wireless-connected-75-symbolic',
    'network-wireless-signal-good',
    'network-wireless-signal-good-symbolic',
    'network-wireless-80',
    'network-wireless-80-locked',
    'network-wireless-60',
    'network-wireless-60-locked',
    'nm-signal-75',
    'nm-signal-75-secure',
  ],
  'network-wireless-connected-50': [
    'network-wireless-connected-50-symbolic',
    'network-wireless-signal-ok',
    'network-wireless-signal-ok-symbolic',
    'network-wireless-40',
    'network-wireless-40-locked',
    'nm-signal-50',
    'nm-signal-50-secure',
  ],
  'network-wireless-connected-25': [
    'network-wireless-connected-25-symbolic',
    'network-wireless-signal-low',
    'network-wireless-signal-low-symbolic',
    'network-wireless-20',
    'network-wireless-20-locked',
    'nm-signal-25',
    'nm-signal-25-secure',
  ],
  'network-wireless-disconnected': [
    'network-wireless-disconnected-symbolic',
    'network-wireless-connected-00',
    'network-wireless-0',
    'network-wireless-00',
    'network-wireless-signal-none',
    'network-wireless-signal-none-symbolic',
    'network-wireless-offline',
    'network-wireless-offline-symbolic',
    'network-wireless-off',
    'network-wireless-disabled',
    'nm-no-connection',
  ],
  'network-wired-activated': [
    'network-wired-activated-symbolic',
    'network-wired',
    'network-wired-symbolic',
    'network-wired-online',
    'network-wired-activated-limited',
    'network-wired-activated-locked',
    'nm-device-wired',
  ],
  'network-wired-unavailable': [
    'network-wired-unavailable-symbolic',
    'network-wired-disconnected',
    'network-wired-disconnected-symbolic',
    'network-wired-offline',
    'network-offline',
    'network-offline-symbolic',
    'network-unavailable',
  ],
  'network-vpn': [
    'network-vpn-symbolic',
    'network-vpn-acquiring',
    'network-vpn-acquiring-symbolic',
    'nm-vpn-active-lock',
    'security-high',
    'security-high-symbolic',
    'security-medium',
  ],
  'network-flightmode-on': ['network-flightmode-on-symbolic', 'airplane-mode', 'airplane-mode-symbolic'],
  'battery-full': [
    'battery-full-symbolic',
    'battery-100',
    'battery-100-symbolic',
    'battery-090',
    'battery-080',
    'battery-good',
    'battery-good-symbolic',
    'battery-level-100-symbolic',
    'battery-level-90-symbolic',
    'battery-level-80-symbolic',
    'battery-ups',
  ],
  'battery-medium': [
    'battery-medium-symbolic',
    'battery-060',
    'battery-050',
    'battery-040',
    'battery-level-60-symbolic',
    'battery-level-50-symbolic',
    'battery-level-40-symbolic',
  ],
  'battery-low': [
    'battery-low-symbolic',
    'battery-030',
    'battery-020',
    'battery-010',
    'battery-000',
    'battery-caution',
    'battery-caution-symbolic',
    'battery-empty',
    'battery-empty-symbolic',
    'battery-missing',
    'battery-missing-symbolic',
    'battery-level-20-symbolic',
    'battery-level-10-symbolic',
    'battery-level-0-symbolic',
  ],
  'battery-charging': [
    'battery-charging-symbolic',
    'battery-full-charging',
    'battery-full-charging-symbolic',
    'battery-full-charged',
    'battery-full-charged-symbolic',
    'battery-good-charging',
    'battery-low-charging',
    'battery-100-charging',
    'battery-080-charging',
    'battery-060-charging',
    'battery-040-charging',
    'battery-020-charging',
    'battery-level-100-charged-symbolic',
    'battery-level-80-charging-symbolic',
    'battery-level-50-charging-symbolic',
    'battery-level-20-charging-symbolic',
    'battery-plugged',
    'battery-ac-adapter',
  ],
  'brightness-high': [
    'brightness-high-symbolic',
    'brightness-low',
    'brightness-low-symbolic',
    'display-brightness',
    'display-brightness-symbolic',
    'redshift-status-on',
    'redshift-status-off',
    'night-color',
    'gammastep',
  ],
  'preferences-system-bluetooth': [
    'preferences-system-bluetooth-symbolic',
    'preferences-system-bluetooth-activated',
    'preferences-system-bluetooth-activated-symbolic',
    'preferences-system-bluetooth-battery',
    'preferences-system-bluetooth-battery-symbolic',
    'network-bluetooth',
    'network-bluetooth-symbolic',
    'network-bluetooth-activated',
    'network-bluetooth-activated-symbolic',
    'bluetooth',
    'bluetooth-active',
    'bluetooth-active-symbolic',
    'bluetooth-paired',
    'bluetooth-paired-symbolic',
    'bluetooth-symbolic',
    'blueman-tray',
  ],
  'preferences-system-bluetooth-inactive': [
    'preferences-system-bluetooth-inactive-symbolic',
    'network-bluetooth-inactive',
    'network-bluetooth-inactive-symbolic',
    'bluetooth-disabled',
    'bluetooth-disabled-symbolic',
    'bluetooth-disconnected',
    'bluetooth-disconnected-symbolic',
  ],
  notifications: [
    'notifications-symbolic',
    'notification-active',
    'notification-inactive',
    'notification-new-symbolic',
    'preferences-desktop-notification-bell',
    'preferences-desktop-notification-bell-symbolic',
  ],
  'notifications-disabled': [
    'notifications-disabled-symbolic',
    'notification-disabled',
    'notification-disabled-symbolic',
  ],
  klipper: ['klipper-symbolic', 'clipboard', 'clipboard-symbolic', 'edit-paste', 'edit-paste-symbolic'],
  'device-notifier': [
    'device-notifier-symbolic',
    'drive-removable-media-symbolic',
    'drive-removable-media-usb-pendrive-symbolic',
    'media-eject',
    'media-eject-symbolic',
  ],
  'update-high': [
    'update-high-symbolic',
    'update-none',
    'update-none-symbolic',
    'update-low',
    'update-low-symbolic',
    'update-medium',
    'update-medium-symbolic',
    'software-update-available',
    'software-update-available-symbolic',
    'software-update-urgent',
    'pamac-tray-no-update',
    'pamac-tray-update',
    'octopi-green',
    'octopi-red',
    'discover-update',
  ],
  'media-playback-playing': [
    'media-playback-playing-symbolic',
    'media-playback-start',
    'media-playback-start-symbolic',
    'media-playback-paused',
    'media-playback-paused-symbolic',
    'media-playback-pause',
    'media-playback-pause-symbolic',
    'media-playback-stopped',
    'media-playback-stopped-symbolic',
    'media-playback-stop',
    'multimedia-player',
    'multimedia-player-symbolic',
  ],
  plasmavault: [
    'plasmavault-symbolic',
    'plasmavault_error',
    'object-locked',
    'object-locked-symbolic',
    'object-unlocked',
    'object-unlocked-symbolic',
    'changes-prevent',
    'changes-prevent-symbolic',
    'lock',
  ],
  'kdeconnect-tray': [
    'kdeconnect-symbolic',
    'kdeconnect-tray-symbolic',
    'smartphoneconnected',
    'smartphonedisconnected',
    'phone',
    'phone-symbolic',
  ],
  'input-keyboard': [
    'input-keyboard-symbolic',
    'input-keyboard-virtual',
    'input-keyboard-virtual-on',
    'input-keyboard-virtual-off',
    'input-keyboard-virtual-symbolic',
    'fcitx',
    'ibus',
  ],
  'arrow-up': ['go-up', 'go-up-symbolic', 'pan-up-symbolic', 'arrow-up-symbolic', 'view-more-symbolic'],
  'arrow-down': ['go-down', 'go-down-symbolic', 'pan-down-symbolic', 'arrow-down-symbolic'],
  configure: [
    'configure-symbolic',
    'settings-configure',
    'preferences-other',
    'preferences-other-symbolic',
    'emblem-system-symbolic',
    'application-menu',
    'open-menu-symbolic',
  ],
  'mockingbird-tray': ['mockingbird-symbolic', 'mockingbird-windows-start-symbolic'],
  'steam_tray_mono': ['steam-tray', 'steam_tray', 'steam_tray_mono-symbolic'],
  'discord-tray': ['discord-tray-unread', 'discord-tray-deafened', 'discord-tray-muted', 'vesktop-tray'],
  'obs-tray': ['obs-tray-active', 'com.obsproject.Studio-tray'],
  'telegram-panel': ['telegram-mute-panel', 'telegram-attention-panel', 'telegram-symbolic'],
  'nextcloud-ok': [
    'Nextcloud_ok',
    'Nextcloud_sync',
    'Nextcloud_warn',
    'nextcloud-tray',
    'dropboxstatus-idle',
    'dropboxstatus-busy',
    'syncthing-tray',
    'insync-normal',
  ],
  'qbittorrent-tray': ['qbittorrent-tray-dark', 'qbittorrent-tray-light', 'qbittorrent-tray-symbolic'],
  'printer-printing': ['printer-symbolic', 'printer-error', 'printer-warning', 'printer-info'],
  'weather-clear': ['weather-clear-symbolic', 'weather-clouds', 'weather-clear-night', 'weather-few-clouds'],
  'system-shutdown': [
    'system-shutdown-symbolic',
    'system-reboot',
    'system-reboot-symbolic',
    'system-lock-screen',
    'system-lock-screen-symbolic',
    'system-log-out',
    'system-log-out-symbolic',
    'system-suspend',
    'system-suspend-symbolic',
  ],
};
