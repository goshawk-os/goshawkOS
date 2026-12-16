/**
 * Goshawk Prism — Complete Plasma 6 System Tray Icon Sprites, Taskbar & Header SVGs,
 * Konsole Frosted Glass Color Scheme/Profile, and GTK3/GTK4 Frosted Neon CSS.
 */

const TRAY_DEFS = `<defs>
    <linearGradient id="pt-n" x1="8%" y1="92%" x2="92%" y2="8%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
    <linearGradient id="pt-g" x1="12%" y1="8%" x2="88%" y2="92%">
      <stop offset="0%" stop-color="#A8E4FF" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#0E2236" stop-opacity="0.72"/>
    </linearGradient>
  </defs>`;

function spriteSheet(items: Array<{ id: string; body: (ox: number) => string }>): string {
  const width = items.length * 22;
  const groups = items
    .map((item, idx) => {
      const ox = idx * 22;
      return `  <g id="${item.id}">\n    <rect x="${ox}" y="0" width="22" height="22" fill="none"/>\n${item.body(ox)}\n  </g>`;
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 22" width="${width}" height="22">\n  ${TRAY_DEFS}\n${groups}\n</svg>\n`;
}

/** Plasma Desktop Theme icons/audio.svg — Volume & Microphone in frosted neon */
export function buildPlasmaAudioSvg(): string {
  const spk = (ox: number, waves: number, muted = false) => `    <path d="M ${ox + 3} 8.8 L ${ox + 6.5} 8.8 L ${ox + 10.6} 5.2 L ${ox + 10.6} 16.8 L ${ox + 6.5} 13.2 L ${ox + 3} 13.2 Z" fill="url(#pt-g)" stroke="${muted ? '#628AA8' : 'url(#pt-n)'}" stroke-width="1.45" stroke-linejoin="round"/>
    ${waves >= 1 ? `<path d="M ${ox + 13.4} 8.4 A 3.4 3.4 0 0 1 ${ox + 13.4} 13.6" fill="none" stroke="url(#pt-n)" stroke-width="1.5" stroke-linecap="round"/>` : ''}
    ${waves >= 2 ? `<path d="M ${ox + 15.6} 6.4 A 6.2 6.2 0 0 1 ${ox + 15.6} 15.6" fill="none" stroke="url(#pt-n)" stroke-width="1.5" stroke-linecap="round"/>` : ''}
    ${waves >= 3 ? `<path d="M ${ox + 17.8} 4.5 A 9.0 9.0 0 0 1 ${ox + 17.8} 17.5" fill="none" stroke="#34FBA8" stroke-width="1.45" stroke-linecap="round"/>` : ''}
    ${muted ? `<path d="M ${ox + 13.5} 8.5 L ${ox + 18.5} 13.5 M ${ox + 18.5} 8.5 L ${ox + 13.5} 13.5" fill="none" stroke="#FF648C" stroke-width="1.6" stroke-linecap="round"/>` : ''}`;

  const mic = (ox: number, active: boolean) => `    <rect x="${ox + 8.2}" y="3.5" width="5.6" height="9" rx="2.8" fill="url(#pt-g)" stroke="${active ? 'url(#pt-n)' : '#628AA8'}" stroke-width="1.45"/>
    <path d="M ${ox + 5.8} 10.2 A 5.2 5.2 0 0 0 ${ox + 16.2} 10.2 M ${ox + 11} 15.4 L ${ox + 11} 18.5 M ${ox + 8} 18.5 L ${ox + 14} 18.5" fill="none" stroke="${active ? 'url(#pt-n)' : '#628AA8'}" stroke-width="1.45" stroke-linecap="round"/>
    ${!active ? `<line x1="${ox + 4.5}" y1="4.5" x2="${ox + 17.5}" y2="17.5" stroke="#FF648C" stroke-width="1.5" stroke-linecap="round"/>` : ''}`;

  return spriteSheet([
    { id: 'audio-volume-high', body: (ox) => spk(ox, 3) },
    { id: 'audio-volume-medium', body: (ox) => spk(ox, 2) },
    { id: 'audio-volume-low', body: (ox) => spk(ox, 1) },
    { id: 'audio-volume-muted', body: (ox) => spk(ox, 0, true) },
    { id: 'audio-volume-high-danger', body: (ox) => spk(ox, 3) },
    { id: '22-22-audio-volume-high', body: (ox) => spk(ox, 3) },
    { id: '22-22-audio-volume-medium', body: (ox) => spk(ox, 2) },
    { id: '22-22-audio-volume-low', body: (ox) => spk(ox, 1) },
    { id: '22-22-audio-volume-muted', body: (ox) => spk(ox, 0, true) },
    { id: 'microphone-sensitivity-high', body: (ox) => mic(ox, true) },
    { id: 'microphone-sensitivity-medium', body: (ox) => mic(ox, true) },
    { id: 'microphone-sensitivity-low', body: (ox) => mic(ox, true) },
    { id: 'microphone-sensitivity-muted', body: (ox) => mic(ox, false) },
  ]);
}

/** Plasma Desktop Theme icons/battery.svg — Battery shell, fill levels & AC charging bolt in frosted neon */
export function buildPlasmaBatterySvg(): string {
  const bat = (ox: number, pct: number, charging = false) => {
    const fillW = Math.max(0, Math.round((pct / 100) * 11));
    const col = pct <= 20 ? '#FF648C' : 'url(#pt-n)';
    return `    <rect x="${ox + 2.5}" y="6.2" width="14.5" height="9.6" rx="2.2" fill="url(#pt-g)" stroke="${col}" stroke-width="1.45"/>
    <rect x="${ox + 17.5}" y="8.8" width="2" height="4.4" rx="0.8" fill="${col}"/>
    ${fillW > 0 ? `<rect x="${ox + 4.2}" y="8.0" width="${fillW}" height="6.0" rx="1" fill="${col}" fill-opacity="0.88"/>` : ''}
    ${charging ? `<path d="M ${ox + 10.8} 6.6 L ${ox + 8.2} 11.2 L ${ox + 10.6} 11.2 L ${ox + 9.2} 15.4 L ${ox + 12.6} 10.4 L ${ox + 10.2} 10.4 Z" fill="#FFFFFF"/>` : ''}`;
  };

  return spriteSheet([
    { id: 'Battery', body: (ox) => bat(ox, 0, false) },
    { id: 'Fill100', body: (ox) => `    <rect x="${ox + 4.2}" y="8.0" width="11" height="6.0" rx="1" fill="url(#pt-n)"/>` },
    { id: 'Fill80', body: (ox) => `    <rect x="${ox + 4.2}" y="8.0" width="9" height="6.0" rx="1" fill="url(#pt-n)"/>` },
    { id: 'Fill60', body: (ox) => `    <rect x="${ox + 4.2}" y="8.0" width="7" height="6.0" rx="1" fill="url(#pt-n)"/>` },
    { id: 'Fill40', body: (ox) => `    <rect x="${ox + 4.2}" y="8.0" width="5" height="6.0" rx="1" fill="#00DBFF"/>` },
    { id: 'Fill20', body: (ox) => `    <rect x="${ox + 4.2}" y="8.0" width="3" height="6.0" rx="1" fill="#FF648C"/>` },
    { id: 'AcAdapter', body: (ox) => `    <path d="M ${ox + 11.2} 4.2 L ${ox + 7.2} 11.5 L ${ox + 10.8} 11.5 L ${ox + 9.2} 17.8 L ${ox + 14.8} 10.2 L ${ox + 11.0} 10.2 Z" fill="#34FBA8" stroke="#081422" stroke-width="0.6"/>` },
    { id: 'Unavailable', body: (ox) => `    <path d="M ${ox + 6} 6 L ${ox + 16} 16 M ${ox + 16} 6 L ${ox + 6} 16" stroke="#FF648C" stroke-width="1.6" stroke-linecap="round"/>` },
    { id: 'battery-100', body: (ox) => bat(ox, 100) },
    { id: 'battery-080', body: (ox) => bat(ox, 80) },
    { id: 'battery-060', body: (ox) => bat(ox, 60) },
    { id: 'battery-040', body: (ox) => bat(ox, 40) },
    { id: 'battery-020', body: (ox) => bat(ox, 20) },
    { id: 'battery-000', body: (ox) => bat(ox, 0) },
    { id: 'battery-100-charging', body: (ox) => bat(ox, 100, true) },
    { id: 'battery-080-charging', body: (ox) => bat(ox, 80, true) },
    { id: 'battery-060-charging', body: (ox) => bat(ox, 60, true) },
    { id: 'battery-040-charging', body: (ox) => bat(ox, 40, true) },
    { id: 'battery-020-charging', body: (ox) => bat(ox, 20, true) },
    { id: 'battery-full', body: (ox) => bat(ox, 100) },
    { id: 'battery-charging', body: (ox) => bat(ox, 85, true) },
  ]);
}

/** Plasma Desktop Theme icons/notification.svg */
export function buildPlasmaNotificationSvg(): string {
  const bell = (ox: number, active: boolean, disabled = false) => `    <path d="M ${ox + 11} 3.6 C ${ox + 7.6} 3.6 ${ox + 5.8} 6.2 ${ox + 5.8} 9.6 L ${ox + 5.8} 13.5 L ${ox + 4.0} 15.8 L ${ox + 18.0} 15.8 L ${ox + 16.2} 13.5 L ${ox + 16.2} 9.6 C ${ox + 16.2} 6.2 ${ox + 14.4} 3.6 ${ox + 11} 3.6 Z" fill="url(#pt-g)" stroke="${disabled ? '#628AA8' : 'url(#pt-n)'}" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M ${ox + 9.2} 17.2 A 2 2 0 0 0 ${ox + 12.8} 17.2" fill="none" stroke="${disabled ? '#628AA8' : '#34FBA8'}" stroke-width="1.5" stroke-linecap="round"/>
    ${active ? `<circle cx="${ox + 16.5}" cy="5.5" r="2.2" fill="#34FBA8"/>` : ''}
    ${disabled ? `<line x1="${ox + 4.5}" y1="4.5" x2="${ox + 17.5}" y2="17.5" stroke="#FF648C" stroke-width="1.5" stroke-linecap="round"/>` : ''}`;

  return spriteSheet([
    { id: 'notification-active', body: (ox) => bell(ox, true) },
    { id: 'notification-inactive', body: (ox) => bell(ox, false) },
    { id: 'notification-empty', body: (ox) => bell(ox, false) },
    { id: 'notification-disabled', body: (ox) => bell(ox, false, true) },
    { id: 'notification-progress-active', body: (ox) => bell(ox, true) },
    { id: 'notification-progress-inactive', body: (ox) => bell(ox, false) },
    { id: 'notifications', body: (ox) => bell(ox, false) },
  ]);
}

/** Plasma Desktop Theme icons/klipper.svg */
export function buildPlasmaKlipperSvg(): string {
  const clip = (ox: number) => `    <rect x="${ox + 4.5}" y="4.8" width="13" height="14.2" rx="2.2" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <rect x="${ox + 7.8}" y="3.0" width="6.4" height="3.2" rx="1.2" fill="#0B1A2B" stroke="#34FBA8" stroke-width="1.3"/>
    <path d="M ${ox + 7.5} 10.2 L ${ox + 14.5} 10.2 M ${ox + 7.5} 13.4 L ${ox + 13.2} 13.4 M ${ox + 7.5} 16.2 L ${ox + 11.8} 16.2" stroke="url(#pt-n)" stroke-width="1.35" stroke-linecap="round"/>`;

  return spriteSheet([
    { id: 'klipper', body: clip },
    { id: '22-22-klipper', body: clip },
  ]);
}

/** Plasma Desktop Theme icons/device.svg */
export function buildPlasmaDeviceSvg(): string {
  const usb = (ox: number) => `    <rect x="${ox + 5.8}" y="8.2" width="10.4" height="10.6" rx="2.4" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <rect x="${ox + 7.6}" y="3.4" width="6.8" height="4.8" rx="1" fill="#0D2034" stroke="url(#pt-n)" stroke-width="1.35"/>
    <path d="M ${ox + 11} 11.0 L ${ox + 11} 16.2 M ${ox + 8.8} 13.2 L ${ox + 11} 11.0 L ${ox + 13.2} 13.2" fill="none" stroke="#34FBA8" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;

  return spriteSheet([
    { id: 'device-notifier', body: usb },
    { id: '22-22-device-notifier', body: usb },
  ]);
}

/** Plasma Desktop Theme icons/update.svg */
export function buildPlasmaUpdateSvg(): string {
  const upd = (ox: number, badge: boolean) => `    <path d="M ${ox + 11} 3.6 L ${ox + 17.4} 7.2 L ${ox + 17.4} 14.8 L ${ox + 11} 18.4 L ${ox + 4.6} 14.8 L ${ox + 4.6} 7.2 Z" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45" stroke-linejoin="round"/>
    <path d="M ${ox + 11} 14.2 L ${ox + 11} 7.8 M ${ox + 8.2} 10.4 L ${ox + 11} 7.6 L ${ox + 13.8} 10.4" fill="none" stroke="#34FBA8" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${badge ? `<circle cx="${ox + 17.2}" cy="5.2" r="2.2" fill="#34FBA8"/>` : ''}`;

  return spriteSheet([
    { id: 'update-none', body: (ox) => upd(ox, false) },
    { id: 'update-low', body: (ox) => upd(ox, true) },
    { id: 'update-medium', body: (ox) => upd(ox, true) },
    { id: 'update-high', body: (ox) => upd(ox, true) },
  ]);
}

/** Plasma Desktop Theme icons/input.svg */
export function buildPlasmaInputSvg(): string {
  const kb = (ox: number) => `    <rect x="${ox + 2.6}" y="5.6" width="16.8" height="10.8" rx="2.4" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <path d="M ${ox + 5.6} 9.0 L ${ox + 7.6} 9.0 M ${ox + 9.8} 9.0 L ${ox + 12.2} 9.0 M ${ox + 14.4} 9.0 L ${ox + 16.4} 9.0 M ${ox + 6.8} 13.0 L ${ox + 15.2} 13.0" stroke="url(#pt-n)" stroke-width="1.45" stroke-linecap="round"/>`;

  return spriteSheet([
    { id: 'input-keyboard', body: kb },
    { id: 'input-keyboard-virtual-on', body: kb },
    { id: 'input-keyboard-virtual-off', body: kb },
    { id: '22-22-input-keyboard', body: kb },
  ]);
}

/** Plasma Desktop Theme icons/media.svg */
export function buildPlasmaMediaSvg(): string {
  const play = (ox: number) => `    <circle cx="${ox + 11}" cy="11" r="7.8" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <path d="M ${ox + 9.2} 7.6 L ${ox + 15.0} 11 L ${ox + 9.2} 14.4 Z" fill="#34FBA8"/>`;
  const pause = (ox: number) => `    <circle cx="${ox + 11}" cy="11" r="7.8" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <path d="M ${ox + 9.0} 7.8 L ${ox + 9.0} 14.2 M ${ox + 13.0} 7.8 L ${ox + 13.0} 14.2" stroke="#00DBFF" stroke-width="1.9" stroke-linecap="round"/>`;

  return spriteSheet([
    { id: 'media-playback-start', body: play },
    { id: 'media-playback-playing', body: play },
    { id: 'media-playback-pause', body: pause },
    { id: 'media-playback-paused', body: pause },
    { id: 'media-playback-stop', body: pause },
    { id: 'media-playback-stopped', body: pause },
  ]);
}

/** Plasma Desktop Theme icons/system.svg */
export function buildPlasmaSystemSvg(): string {
  const pwr = (ox: number) => `    <path d="M ${ox + 7.2} 6.4 A 6.6 6.6 0 1 0 ${ox + 14.8} 6.4 M ${ox + 11} 3.6 L ${ox + 11} 10.6" fill="none" stroke="url(#pt-n)" stroke-width="1.65" stroke-linecap="round"/>`;
  const lock = (ox: number) => `    <rect x="${ox + 5.2}" y="9.8" width="11.6" height="8.6" rx="2" fill="url(#pt-g)" stroke="url(#pt-n)" stroke-width="1.45"/>
    <path d="M ${ox + 7.6} 9.8 L ${ox + 7.6} 7.2 A 3.4 3.4 0 0 1 ${ox + 14.4} 7.2 L ${ox + 14.4} 9.8" fill="none" stroke="#34FBA8" stroke-width="1.5"/>`;

  return spriteSheet([
    { id: 'system-shutdown', body: pwr },
    { id: 'system-reboot', body: pwr },
    { id: 'system-suspend', body: pwr },
    { id: 'system-lock-screen', body: lock },
    { id: 'system-log-out', body: pwr },
  ]);
}

/** Plasma Desktop Theme widgets/plasmoidheading.svg — Clean frosted popup headers/footers (no oval!) */
export function buildPlasmoidHeadingSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70" width="140" height="70">
  <defs>
    <linearGradient id="ph-n" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>
  <!-- Header -->
  <rect id="header-topleft" x="8" y="8" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="header-top" x="14" y="8" width="32" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="header-topright" x="46" y="8" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="header-left" x="8" y="14" width="6" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="header-center" x="14" y="14" width="32" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="header-right" x="46" y="14" width="6" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <g id="header-bottomleft">
    <rect x="8" y="34" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="8" y="39" width="6" height="1" fill="#1E82FF" fill-opacity="0.45"/>
  </g>
  <g id="header-bottom">
    <rect x="14" y="34" width="32" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="14" y="39" width="32" height="1" fill="url(#ph-n)" fill-opacity="0.48"/>
  </g>
  <g id="header-bottomright">
    <rect x="46" y="34" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="46" y="39" width="6" height="1" fill="#34FBA8" fill-opacity="0.45"/>
  </g>
  <rect id="header-hint-top-margin" x="14" y="48" width="4" height="6" fill="#ff00ff"/>
  <rect id="header-hint-bottom-margin" x="20" y="48" width="4" height="6" fill="#ff00ff"/>
  <rect id="header-hint-left-margin" x="26" y="48" width="8" height="4" fill="#ff00ff"/>
  <rect id="header-hint-right-margin" x="36" y="48" width="8" height="4" fill="#ff00ff"/>

  <!-- Footer -->
  <g id="footer-topleft">
    <rect x="72" y="8" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="72" y="8" width="6" height="1" fill="#1E82FF" fill-opacity="0.40"/>
  </g>
  <g id="footer-top">
    <rect x="78" y="8" width="32" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="78" y="8" width="32" height="1" fill="url(#ph-n)" fill-opacity="0.42"/>
  </g>
  <g id="footer-topright">
    <rect x="110" y="8" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
    <rect x="110" y="8" width="6" height="1" fill="#34FBA8" fill-opacity="0.40"/>
  </g>
  <rect id="footer-left" x="72" y="14" width="6" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-center" x="78" y="14" width="32" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-right" x="110" y="14" width="6" height="20" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-bottomleft" x="72" y="34" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-bottom" x="78" y="34" width="32" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-bottomright" x="110" y="34" width="6" height="6" fill="#0E1C2E" fill-opacity="0.72"/>
  <rect id="footer-hint-top-margin" x="78" y="48" width="4" height="6" fill="#ff00ff"/>
  <rect id="footer-hint-bottom-margin" x="84" y="48" width="4" height="6" fill="#ff00ff"/>
  <rect id="footer-hint-left-margin" x="90" y="48" width="8" height="4" fill="#ff00ff"/>
  <rect id="footer-hint-right-margin" x="100" y="48" width="8" height="4" fill="#ff00ff"/>
  <rect id="hint-stretch-borders" x="8" y="58" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Plasma Desktop Theme widgets/tasks.svg — Sleek frosted taskbar indicators with glowing neon bottom line */
export function buildPlasmaTasksSvg(): string {
  const tile = (prefix: string, ox: number, fill: string, fillOp: number, barColor: string, barOp: number, barH: number) => `
  <rect id="${prefix}-topleft" x="${ox}" y="8" width="4" height="4" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-top" x="${ox + 4}" y="8" width="24" height="4" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-topright" x="${ox + 28}" y="8" width="4" height="4" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-left" x="${ox}" y="12" width="4" height="20" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-center" x="${ox + 4}" y="12" width="24" height="20" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-right" x="${ox + 28}" y="12" width="4" height="20" fill="${fill}" fill-opacity="${fillOp}"/>
  <rect id="${prefix}-bottomleft" x="${ox}" y="32" width="4" height="4" fill="${fill}" fill-opacity="${fillOp}"/>
  <g id="${prefix}-bottom">
    <rect x="${ox + 4}" y="32" width="24" height="4" fill="${fill}" fill-opacity="${fillOp}"/>
    ${barOp > 0 ? `<rect x="${ox + 6}" y="${36 - barH}" width="20" height="${barH}" rx="1" fill="${barColor}" fill-opacity="${barOp}"/>` : ''}
  </g>
  <rect id="${prefix}-bottomright" x="${ox + 28}" y="32" width="4" height="4" fill="${fill}" fill-opacity="${fillOp}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 50" width="220" height="50">
  <defs>
    <linearGradient id="tk-n" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#1E82FF"/>
      <stop offset="50%" stop-color="#00DBFF"/>
      <stop offset="100%" stop-color="#34FBA8"/>
    </linearGradient>
  </defs>
  ${tile('normal', 8, '#00DBFF', 0.04, '#00DBFF', 0.45, 2)}
  ${tile('hover', 48, '#00DBFF', 0.14, 'url(#tk-n)', 0.85, 2.2)}
  ${tile('focus', 88, '#1E82FF', 0.22, 'url(#tk-n)', 0.98, 2.5)}
  ${tile('minimized', 128, '#00DBFF', 0.0, '#4E8EB0', 0.40, 1.8)}
  ${tile('attention', 168, '#34FBA8', 0.22, '#34FBA8', 0.98, 2.5)}
  <rect id="hint-stretch-borders" x="8" y="42" width="4" height="4" fill="#00ff00"/>
</svg>
`;
}

/** Konsole Frosted Neon Glass Color Scheme */
export function buildKonsoleColorScheme(): string {
  return `[Background]
Color=10,19,30

[BackgroundFaint]
Color=7,14,23

[BackgroundIntense]
Color=15,28,44

[Color0]
Color=24,42,60

[Color0Faint]
Color=18,32,46

[Color0Intense]
Color=84,132,164

[Color1]
Color=255,104,140

[Color1Faint]
Color=214,76,112

[Color1Intense]
Color=255,146,174

[Color2]
Color=52,251,168

[Color2Faint]
Color=36,204,138

[Color2Intense]
Color=116,255,198

[Color3]
Color=255,214,102

[Color3Faint]
Color=214,174,72

[Color3Intense]
Color=255,232,150

[Color4]
Color=30,130,255

[Color4Faint]
Color=24,102,210

[Color4Intense]
Color=96,178,255

[Color5]
Color=168,140,255

[Color5Faint]
Color=134,106,214

[Color5Intense]
Color=202,182,255

[Color6]
Color=0,219,255

[Color6Faint]
Color=0,174,210

[Color6Intense]
Color=116,240,255

[Color7]
Color=176,238,255

[Color7Faint]
Color=124,186,216

[Color7Intense]
Color=236,252,255

[Foreground]
Color=176,238,255

[ForegroundFaint]
Color=118,184,216

[ForegroundIntense]
Color=236,252,255

[General]
Anchor=0.5,0.5
Blur=true
ColorRandomization=false
Description=Goshawk Prism (Frosted Neon Glass)
FillStyle=Tile
Opacity=0.66
Wallpaper=
WallpaperFlipType=NoFlip
WallpaperOpacity=1
`;
}

export function buildKonsoleProfile(): string {
  return `[Appearance]
ColorScheme=GoshawkPrism

[General]
Name=Goshawk Prism
Parent=FALLBACK/
`;
}

/** GTK3 / GTK4 Frosted Neon Glass CSS (matches Goshawk Prism for Firefox/Flatpak/GTK file pickers & dialogs) */
export function buildGtkPrismCss(): string {
  return `/* Goshawk Prism — Frosted Neon Glass GTK3/GTK4 Accent & Surface Match */
@define-color theme_bg_color #0b1522;
@define-color theme_fg_color #b0eeff;
@define-color theme_base_color #091019;
@define-color theme_text_color #b0eeff;
@define-color theme_selected_bg_color #0e7ee0;
@define-color theme_selected_fg_color #eefcff;
@define-color insensitive_bg_color #0a131e;
@define-color insensitive_fg_color #5e8aa8;
@define-color borders #23587c;
@define-color accent_bg_color #0e7ee0;
@define-color accent_fg_color #eefcff;
@define-color accent_color #00dbff;
@define-color window_bg_color #0b1522;
@define-color window_fg_color #b0eeff;
@define-color view_bg_color #091019;
@define-color view_fg_color #b0eeff;
@define-color headerbar_bg_color #0d1928;
@define-color headerbar_fg_color #a8ecff;
@define-color popover_bg_color #0b1522;
@define-color popover_fg_color #b0eeff;

entry, spinbutton, searchbar entry {
  background-color: rgba(7, 17, 30, 0.90);
  color: #b0eeff;
  border: 1px solid rgba(30, 150, 255, 0.85);
  border-radius: 5px;
  outline: none;
  box-shadow: inset 0 0 4px rgba(30, 130, 255, 0.22);
}

entry:focus, spinbutton:focus, searchbar entry:focus {
  border-color: #00dbff;
  outline: none;
  box-shadow: inset 0 0 6px rgba(0, 219, 255, 0.34);
}

menu, popover, popover.background {
  background-color: rgba(9, 19, 32, 0.94);
  border: 1px solid rgba(0, 200, 255, 0.90);
  border-radius: 7px;
  box-shadow: inset 0 0 6px rgba(30, 130, 255, 0.26);
}

row:selected, treeview.view:selected, menuitem:hover, modelbutton:hover {
  background-color: rgba(11, 62, 120, 0.58);
  border: 1px solid rgba(0, 219, 255, 0.94);
  border-radius: 4px;
  outline: none;
  box-shadow: none;
}

scrollbar slider {
  background-image: linear-gradient(to bottom, #34fba8, #00dbff, #1e82ff);
  opacity: 0.65;
  border-radius: 99px;
}

scrollbar slider:hover {
  opacity: 0.95;
}
`;
}
