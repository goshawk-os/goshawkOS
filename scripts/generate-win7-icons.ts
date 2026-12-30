import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

export const WIN7_ICON_THEME_NAME = 'Windows7-Aero';

const SVG_OPEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">`;
const SVG_CLOSE = `</svg>`;

/** Shared glossy Aero glass defs helper */
function wrap(defs: string, body: string): string {
  return `${SVG_OPEN}\n  <defs>\n${defs}\n  </defs>\n${body}\n${SVG_CLOSE}\n`;
}

/** Iconic Windows 7 Glossy Glass Start Orb (idle, hover, pressed states) */
export function buildWin7StartOrbSvg(state: 'idle' | 'hover' | 'pressed' = 'idle'): string {
  const glowOpacity = state === 'hover' ? '0.96' : state === 'pressed' ? '0.55' : '0.68';
  const topTint = state === 'hover' ? '#7CEBFF' : state === 'pressed' ? '#24669E' : '#4EC8F5';
  const midTint = state === 'hover' ? '#1E92DA' : state === 'pressed' ? '#0C3762' : '#116AB5';
  const botTint = state === 'hover' ? '#36E2FF' : state === 'pressed' ? '#0D4E86' : '#18B8E8';
  const rimGlow = state === 'hover' ? '#A4F5FF' : '#65DEFF';
  const shiftY = state === 'pressed' ? '1' : '0';

  return wrap(
    `    <radialGradient id="orbBase" cx="50%" cy="62%" r="54%">
      <stop offset="0%" stop-color="${midTint}"/>
      <stop offset="68%" stop-color="#0A3A6A"/>
      <stop offset="100%" stop-color="#051E3B"/>
    </radialGradient>
    <radialGradient id="orbBottomGlow" cx="50%" cy="94%" r="55%">
      <stop offset="0%" stop-color="${botTint}" stop-opacity="${glowOpacity}"/>
      <stop offset="55%" stop-color="${topTint}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0A3A6A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="orbSpecular" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.92"/>
      <stop offset="45%" stop-color="#DDF6FF" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.04"/>
    </linearGradient>
    <linearGradient id="pRed" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF7B54"/>
      <stop offset="55%" stop-color="#F14E23"/>
      <stop offset="100%" stop-color="#B9240C"/>
    </linearGradient>
    <linearGradient id="pGreen" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#B8F043"/>
      <stop offset="55%" stop-color="#7FBA00"/>
      <stop offset="100%" stop-color="#4A8500"/>
    </linearGradient>
    <linearGradient id="pBlue" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#78DAFF"/>
      <stop offset="55%" stop-color="#00A4EF"/>
      <stop offset="100%" stop-color="#0066B3"/>
    </linearGradient>
    <linearGradient id="pYellow" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF078"/>
      <stop offset="55%" stop-color="#FFB900"/>
      <stop offset="100%" stop-color="#D47E00"/>
    </linearGradient>
    <filter id="orbShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#021124" flood-opacity="0.65"/>
    </filter>`,
    `  <g transform="translate(0,${shiftY})" filter="url(#orbShadow)">
    <circle cx="32" cy="32" r="28" fill="url(#orbBase)" stroke="#062242" stroke-width="1.6"/>
    <circle cx="32" cy="32" r="26.4" fill="url(#orbBottomGlow)"/>
    <circle cx="32" cy="32" r="26.4" fill="none" stroke="${rimGlow}" stroke-opacity="${state === 'hover' ? '0.88' : '0.45'}" stroke-width="1.2"/>
    <!-- Glossy top glass reflection crescent -->
    <path d="M 10.5 27 C 13 13 21.5 7.5 32 7.5 C 42.5 7.5 51 13 53.5 27 C 46.5 31 39.5 32.5 32 32.5 C 24.5 32.5 17.5 31 10.5 27 Z" fill="url(#orbSpecular)"/>
    <!-- Iconic 4-pane waving glossy window flag -->
    <g transform="translate(0,0.5)">
      <path d="M 17.5 22.8 C 21.8 20.6 26.2 20.8 30.2 22.6 L 28.4 31.4 C 24.5 29.8 20.4 29.6 15.8 31.6 Z" fill="url(#pRed)" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="0.6"/>
      <path d="M 33.4 23.6 C 37.6 25.4 41.8 25.2 46.6 23.0 L 44.8 31.8 C 40.3 33.8 36.1 34.0 31.7 32.2 Z" fill="url(#pGreen)" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="0.6"/>
      <path d="M 15.2 34.4 C 19.8 32.4 24.0 32.6 27.9 34.2 L 26.1 43.0 C 22.2 41.4 18.0 41.2 13.4 43.2 Z" fill="url(#pBlue)" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="0.6"/>
      <path d="M 31.1 35.1 C 35.3 36.9 39.5 36.7 44.3 34.5 L 42.5 43.3 C 38.0 45.3 33.8 45.5 29.4 43.7 Z" fill="url(#pYellow)" stroke="#FFFFFF" stroke-opacity="0.38" stroke-width="0.6"/>
    </g>
    <!-- Crisp inner aqua caustic arc -->
    <path d="M 14 48 C 21 56 43 56 50 48" fill="none" stroke="#9AF6FF" stroke-opacity="${state === 'hover' ? '0.92' : '0.62'}" stroke-width="2" stroke-linecap="round"/>
  </g>`
  );
}

/** Iconic Windows 7 3D Golden Manila Folder (with peeking paper & glossy front glass flap) */
function makeAeroFolder(badgeSvg = '', tintTop = '#FFE799', tintMid = '#F5C445', tintBot = '#D6941A'): string {
  return wrap(
    `    <linearGradient id="fBack" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${tintTop}"/>
      <stop offset="100%" stop-color="${tintBot}"/>
    </linearGradient>
    <linearGradient id="fFront" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFF5C8"/>
      <stop offset="18%" stop-color="${tintTop}"/>
      <stop offset="68%" stop-color="${tintMid}"/>
      <stop offset="100%" stop-color="${tintBot}"/>
    </linearGradient>
    <linearGradient id="fPaper" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#E4EEF7"/>
    </linearGradient>
    <linearGradient id="fGloss" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#1E293B" flood-opacity="0.32"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <!-- Back folder tab -->
    <path d="M 8 15 C 8 12.8 9.8 11 12 11 L 25 11 C 27 11 28.4 12.2 29.8 14 L 32 16.5 L 54 16.5 C 56.2 16.5 58 18.3 58 20.5 L 58 49 C 58 51.2 56.2 53 54 53 L 12 53 C 9.8 53 8 51.2 8 49 Z" fill="url(#fBack)" stroke="#A86E08" stroke-width="1.2"/>
    <!-- Peeking crisp white document inside folder -->
    <rect x="13" y="18.5" width="40" height="24" rx="1.8" fill="url(#fPaper)" stroke="#B8C9DC" stroke-width="0.9"/>
    <line x1="18" y1="23.5" x2="47" y2="23.5" stroke="#CBD8E6" stroke-width="1.4" stroke-linecap="round"/>
    <line x1="18" y1="27.5" x2="41" y2="27.5" stroke="#CBD8E6" stroke-width="1.4" stroke-linecap="round"/>
    <!-- Translucent tilted front glass flap -->
    <path d="M 6 24.5 C 6 22.8 7.5 21.5 9.2 21.5 L 54.8 21.5 C 56.5 21.5 58 22.8 58 24.5 L 56.2 50.5 C 56 52.2 54.6 53.5 52.8 53.5 L 11.2 53.5 C 9.4 53.5 8 52.2 7.8 50.5 Z" fill="url(#fFront)" stroke="#B0770D" stroke-width="1.2"/>
    <path d="M 7.5 24.5 C 7.5 23.4 8.4 22.8 9.6 22.8 L 54.4 22.8 C 55.6 22.8 56.5 23.4 56.5 24.5 L 55.7 36 C 42 39 22 39 8.3 36 Z" fill="url(#fGloss)"/>
    ${badgeSvg}
  </g>`
  );
}

/** Glossy Aero Glass Squircle / Orb Badge Base for App Icons */
function makeAeroGlassApp(top: string, mid: string, bot: string, border: string, innerSvg: string): string {
  return wrap(
    `    <linearGradient id="bg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${top}"/>
      <stop offset="52%" stop-color="${mid}"/>
      <stop offset="100%" stop-color="${bot}"/>
    </linearGradient>
    <linearGradient id="gloss" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.82"/>
      <stop offset="48%" stop-color="#FFFFFF" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.0"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="6" y="6" width="52" height="52" rx="11" fill="url(#bg)" stroke="${border}" stroke-width="1.5"/>
    <rect x="7.5" y="7.5" width="49" height="49" rx="9.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="1"/>
    <path d="M 8.5 16 C 8.5 11.2 12 8.5 16.5 8.5 L 47.5 8.5 C 52 8.5 55.5 11.2 55.5 16 L 55.5 29 C 44 33.5 20 33.5 8.5 29 Z" fill="url(#gloss)"/>
    ${innerSvg}
  </g>`
  );
}

/** Authentic Windows 7 Aero Document / Mimetype Page */
function makeAeroDocument(ribbonColor: string, ribbonDark: string, emblemSvg: string): string {
  return wrap(
    `    <linearGradient id="docBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="72%" stop-color="#F1F6FB"/>
      <stop offset="100%" stop-color="#DCE7F4"/>
    </linearGradient>
    <linearGradient id="fold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#B8CCE0"/>
    </linearGradient>
    <linearGradient id="rib" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${ribbonColor}"/>
      <stop offset="100%" stop-color="${ribbonDark}"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.30"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <path d="M 13 6 L 40 6 L 52 18 L 52 57 C 52 58.6 50.6 60 49 60 L 13 60 C 11.4 60 10 58.6 10 57 L 10 9 C 10 7.4 11.4 6 13 6 Z" fill="url(#docBg)" stroke="#7F9DB9" stroke-width="1.3"/>
    <path d="M 40 6 L 40 16 C 40 17.2 40.8 18 42 18 L 52 18 Z" fill="url(#fold)" stroke="#7F9DB9" stroke-width="1.1"/>
    <rect x="15" y="13" width="21" height="2.4" rx="1.2" fill="#B6C8DA"/>
    <rect x="15" y="19" width="21" height="2.2" rx="1.1" fill="#C7D6E4"/>
    <rect x="11" y="27" width="40" height="23" rx="3" fill="url(#rib)" stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="0.9"/>
    <rect x="11.8" y="27.8" width="38.4" height="10" rx="2.2" fill="#FFFFFF" fill-opacity="0.22"/>
    ${emblemSvg}
  </g>`
  );
}

/** Authentic Windows 7 Glossy Hard Drive / Device */
function makeAeroDrive(usedPct: number, ledColor: string, barColor: string, badgeSvg = ''): string {
  const barW = Math.round(34 * Math.max(0.15, Math.min(0.95, usedPct)));
  return wrap(
    `    <linearGradient id="drvTop" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F7FAFD"/>
      <stop offset="55%" stop-color="#CFDCE8"/>
      <stop offset="100%" stop-color="#9EB2C6"/>
    </linearGradient>
    <linearGradient id="drvFront" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#EAEFF5"/>
      <stop offset="50%" stop-color="#C6D1DC"/>
      <stop offset="100%" stop-color="#8FA1B3"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.34"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <path d="M 13 18 L 51 18 L 57 38 L 7 38 Z" fill="url(#drvTop)" stroke="#637991" stroke-width="1.3" stroke-linejoin="round"/>
    <rect x="7" y="38" width="50" height="15" rx="3" fill="url(#drvFront)" stroke="#53687E" stroke-width="1.3"/>
    <line x1="9" y1="39.5" x2="55" y2="39.5" stroke="#FFFFFF" stroke-opacity="0.8" stroke-width="1"/>
    <!-- Capacity bar (iconic Win7 Explorer blue/red bar) -->
    <rect x="12" y="43" width="34" height="5.5" rx="1.8" fill="#E8EEF4" stroke="#7A8FA6" stroke-width="0.9"/>
    <rect x="12.8" y="43.8" width="${barW}" height="3.9" rx="1.2" fill="${barColor}"/>
    <!-- Glossy activity LED -->
    <circle cx="51" cy="45.8" r="2.4" fill="${ledColor}" stroke="#FFFFFF" stroke-width="0.8"/>
    ${badgeSvg}
  </g>`
  );
}

/** Crisp White 22x22 Windows 7 System Tray Monochrome Icons */
function makeAeroTray(body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="22" height="22">
  <defs>
    <filter id="ts" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="0.8" stdDeviation="0.6" flood-color="#001630" flood-opacity="0.72"/>
    </filter>
  </defs>
  <g filter="url(#ts)" fill="#FFFFFF" stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round">
${body}
  </g>
</svg>\n`;
}

export interface Win7IconSet {
  apps: Record<string, string>;
  places: Record<string, string>;
  devices: Record<string, string>;
  mimetypes: Record<string, string>;
  status: Record<string, string>;
}

export function buildAllWin7Icons(): Win7IconSet {
  const apps: Record<string, string> = {};
  const places: Record<string, string> = {};
  const devices: Record<string, string> = {};
  const mimetypes: Record<string, string> = {};
  const status: Record<string, string> = {};

  // === START ORBS ===
  apps['windows7-start-orb'] = buildWin7StartOrbSvg('idle');
  apps['windows7-start-orb-hover'] = buildWin7StartOrbSvg('hover');
  apps['windows7-start-orb-pressed'] = buildWin7StartOrbSvg('pressed');
  apps['start-here-kde'] = apps['windows7-start-orb'];

  // === CLASSIC WINDOWS 7 APPS ===
  // File Explorer (iconic golden folder inside blue Aero tray clasp)
  apps['system-file-manager'] = wrap(
    `    <linearGradient id="fY" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="55%" stop-color="#F5C33B"/>
      <stop offset="100%" stop-color="#CF8B0E"/>
    </linearGradient>
    <linearGradient id="clasp" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#9BE3FF"/>
      <stop offset="50%" stop-color="#2FA3E8"/>
      <stop offset="100%" stop-color="#0E5DA8"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <path d="M 10 13 C 10 11 11.6 9.5 13.5 9.5 L 26 9.5 L 30 14 L 52 14 C 54 14 55.5 15.5 55.5 17.5 L 55.5 47 C 55.5 49 54 50.5 52 50.5 L 13.5 50.5 C 11.6 50.5 10 49 10 47 Z" fill="url(#fY)" stroke="#9F6508" stroke-width="1.3"/>
    <rect x="14" y="16" width="37" height="22" rx="1.5" fill="#FFFFFF" stroke="#B6CBE0" stroke-width="0.9"/>
    <path d="M 8 22.5 L 56 22.5 L 54.5 49 C 54.3 50.5 53 51.5 51.5 51.5 L 12.5 51.5 C 11 51.5 9.7 50.5 9.5 49 Z" fill="url(#fY)" stroke="#A86E0A" stroke-width="1.2"/>
    <!-- Signature Windows 7 Explorer blue bottom tray clip -->
    <path d="M 7 43 L 19 43 L 22 48 L 42 48 L 45 43 L 57 43 L 57 52 C 57 54.5 55 56 52.5 56 L 11.5 56 C 9 56 7 54.5 7 52 Z" fill="url(#clasp)" stroke="#0A4582" stroke-width="1.3"/>
    <line x1="9" y1="44.5" x2="18.2" y2="44.5" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1"/>
    <line x1="45.8" y1="44.5" x2="55" y2="44.5" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1"/>
  </g>`
  );

  // Aero Internet Browser (glossy sapphire glass 'e'/orbit globe with golden ring)
  apps['internet-web-browser'] = wrap(
    `    <radialGradient id="ieGlobe" cx="38%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#A6F0FF"/>
      <stop offset="45%" stop-color="#1E9CE6"/>
      <stop offset="100%" stop-color="#0B4794"/>
    </radialGradient>
    <linearGradient id="goldRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF49E"/>
      <stop offset="50%" stop-color="#F7B718"/>
      <stop offset="100%" stop-color="#B86B00"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#08244A" flood-opacity="0.45"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <circle cx="32" cy="32" r="24" fill="url(#ieGlobe)" stroke="#083A7A" stroke-width="1.5"/>
    <ellipse cx="32" cy="21" rx="17" ry="9" fill="#FFFFFF" fill-opacity="0.34"/>
    <!-- Latitude/longitude glass grid -->
    <ellipse cx="32" cy="32" rx="12" ry="23" fill="none" stroke="#BDF3FF" stroke-opacity="0.48" stroke-width="1.2"/>
    <line x1="9" y1="32" x2="55" y2="32" stroke="#BDF3FF" stroke-opacity="0.52" stroke-width="1.3"/>
    <path d="M 13 21 Q 32 25 51 21" fill="none" stroke="#BDF3FF" stroke-opacity="0.42" stroke-width="1.1"/>
    <path d="M 13 43 Q 32 39 51 43" fill="none" stroke="#BDF3FF" stroke-opacity="0.42" stroke-width="1.1"/>
    <!-- Signature golden Aero orbital swoosh -->
    <path d="M 10 44 C 8 36 18 22 35 16 C 48 11.5 57 14 55 21 C 53.5 26 44 36 29 44 C 19 49 11.5 49 10 44 Z" fill="none" stroke="url(#goldRing)" stroke-width="4.2" stroke-linecap="round"/>
  </g>`
  );

  // Control Panel / System Settings (Windows 7 glossy glass screen + floating sliders & green checkmark)
  apps['preferences-system'] = wrap(
    `    <linearGradient id="cpFrame" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E5F3FF"/>
      <stop offset="50%" stop-color="#9ACDF4"/>
      <stop offset="100%" stop-color="#3C8CD2"/>
    </linearGradient>
    <linearGradient id="cpGear" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="60%" stop-color="#C8D7E5"/>
      <stop offset="100%" stop-color="#6F869E"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="6" y="10" width="46" height="36" rx="5" fill="url(#cpFrame)" stroke="#1D5C96" stroke-width="1.5"/>
    <rect x="10" y="18" width="38" height="24" rx="2" fill="#FFFFFF" stroke="#6FA5D6" stroke-width="1"/>
    <!-- Mini slider bars inside Control Panel window -->
    <rect x="14" y="23" width="20" height="3.5" rx="1.7" fill="#D5E7F7"/>
    <circle cx="24" cy="24.8" r="3" fill="#2185D5" stroke="#FFFFFF" stroke-width="1"/>
    <rect x="14" y="32" width="20" height="3.5" rx="1.7" fill="#D5E7F7"/>
    <circle cx="19" cy="33.8" r="3" fill="#32B24A" stroke="#FFFFFF" stroke-width="1"/>
    <!-- Glossy steel gear overlapping bottom-right -->
    <g transform="translate(44,44)">
      <circle cx="0" cy="0" r="11" fill="url(#cpGear)" stroke="#486078" stroke-width="1.4"/>
      <circle cx="0" cy="0" r="4.5" fill="#2282D2" stroke="#FFFFFF" stroke-width="1.2"/>
      <path d="M -2 -14 L 2 -14 L 3 -10 L -3 -10 Z M -2 14 L 2 14 L 3 10 L -3 10 Z M -14 -2 L -14 2 L -10 3 L -10 -3 Z M 14 -2 L 14 2 L 10 3 L 10 -3 Z" fill="url(#cpGear)" stroke="#486078" stroke-width="0.9"/>
    </g>
  </g>`
  );

  // Command Prompt / Konsole (Aero glass window framing classic jet-black terminal with crisp >_ prompt)
  apps['utilities-terminal'] = wrap(
    `    <linearGradient id="cmdFrame" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D9EEFF"/>
      <stop offset="48%" stop-color="#76B7EA"/>
      <stop offset="100%" stop-color="#296BB0"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.40"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="6" y="10" width="52" height="44" rx="5" fill="url(#cmdFrame)" stroke="#1B528C" stroke-width="1.5"/>
    <rect x="10" y="19" width="44" height="31" rx="2" fill="#0C1118" stroke="#4D7FB0" stroke-width="1"/>
    <rect x="44" y="12.5" width="9" height="4" rx="1" fill="#E04638" stroke="#FFFFFF" stroke-opacity="0.5" stroke-width="0.6"/>
    <polyline points="16,28 24,33 16,38" fill="none" stroke="#E5F6FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="27" y1="38" x2="38" y2="38" stroke="#7AE0FF" stroke-width="3" stroke-linecap="round"/>
  </g>`
  );

  // Windows Media Player / Raven / Audio-Video Player (iconic Aero orange-rim blue play orb)
  apps['multimedia-player'] = wrap(
    `    <radialGradient id="wmpBlue" cx="38%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#B0F4FF"/>
      <stop offset="48%" stop-color="#1E95E6"/>
      <stop offset="100%" stop-color="#0A4590"/>
    </radialGradient>
    <linearGradient id="wmpOrange" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFE072"/>
      <stop offset="50%" stop-color="#FF8C1A"/>
      <stop offset="100%" stop-color="#CC4400"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.42"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <circle cx="32" cy="32" r="24" fill="url(#wmpOrange)" stroke="#9E3700" stroke-width="1.4"/>
    <circle cx="32" cy="32" r="19.5" fill="url(#wmpBlue)" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.2"/>
    <ellipse cx="32" cy="21" rx="13" ry="7" fill="#FFFFFF" fill-opacity="0.38"/>
    <polygon points="27,22 44,32 27,42" fill="#FFFFFF" stroke="#0C4A8C" stroke-width="1.2" stroke-linejoin="round"/>
  </g>`
  );

  // Music / Lyrebird (glossy Aero cobalt note orb)
  apps['audio-player'] = makeAeroGlassApp(
    '#9AE5FF', '#2898E8', '#0D52A0', '#0A3E7D',
    `<path d="M 27 42 L 27 21 L 45 17 L 45 37" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
     <ellipse cx="22.5" cy="43" rx="5.5" ry="4" fill="#FFFFFF"/>
     <ellipse cx="40.5" cy="38.5" rx="5.5" ry="4" fill="#FFFFFF"/>`
  );

  // Software Center / Discover / Condor (glossy Aero shopping bag with glowing globe)
  apps['system-software-install'] = makeAeroGlassApp(
    '#8BF2B4', '#26B55E', '#117538', '#0C5729',
    `<path d="M 21 25 L 43 25 L 45 48 C 45 50 43.5 51 41.5 51 L 22.5 51 C 20.5 51 19 50 19 48 Z" fill="#FFFFFF" fill-opacity="0.92" stroke="#0D5C2B" stroke-width="1.2"/>
     <path d="M 26 25 L 26 20 C 26 16.5 28.5 14 32 14 C 35.5 14 38 16.5 38 20 L 38 25" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
     <path d="M 32 30 L 32 44 M 26 38 L 32 44 L 38 38" fill="none" stroke="#18994A" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
  );

  // Notepad / Text Editor (iconic Windows 7 spiral teal-top notepad)
  apps['accessories-text-editor'] = wrap(
    `    <linearGradient id="npTop" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#76DCEB"/>
      <stop offset="100%" stop-color="#1E8BA8"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.34"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="12" y="10" width="40" height="47" rx="3.5" fill="#FFFFFF" stroke="#6E8CA8" stroke-width="1.4"/>
    <rect x="12" y="10" width="40" height="10" rx="3" fill="url(#npTop)" stroke="#166D85" stroke-width="1.2"/>
    <g fill="#E2EDF7" stroke="#536B82" stroke-width="1">
      <rect x="17" y="6" width="3.5" height="8" rx="1.5"/>
      <rect x="25" y="6" width="3.5" height="8" rx="1.5"/>
      <rect x="34" y="6" width="3.5" height="8" rx="1.5"/>
      <rect x="42" y="6" width="3.5" height="8" rx="1.5"/>
    </g>
    <g stroke="#B8CEE2" stroke-width="1.5" stroke-linecap="round">
      <line x1="18" y1="27" x2="46" y2="27"/>
      <line x1="18" y1="34" x2="46" y2="34"/>
      <line x1="18" y1="41" x2="42" y2="41"/>
      <line x1="18" y1="48" x2="36" y2="48"/>
    </g>
  </g>`
  );

  // Calculator (Windows 7 sleek ice-blue metallic calculator)
  apps['accessories-calculator'] = wrap(
    `    <linearGradient id="calcBody" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#EDF5FC"/>
      <stop offset="100%" stop-color="#B6CBE0"/>
    </linearGradient>
    <linearGradient id="calcScrn" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D9F4FF"/>
      <stop offset="100%" stop-color="#B0E0F7"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.34"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="12" y="7" width="40" height="50" rx="5" fill="url(#calcBody)" stroke="#5C7998" stroke-width="1.4"/>
    <rect x="17" y="13" width="30" height="11" rx="2" fill="url(#calcScrn)" stroke="#6B98BE" stroke-width="1.1"/>
    <g fill="#FFFFFF" stroke="#7A97B5" stroke-width="0.9">
      <rect x="17" y="28" width="8" height="6" rx="1.2"/><rect x="28" y="28" width="8" height="6" rx="1.2"/><rect x="39" y="28" width="8" height="6" rx="1.2"/>
      <rect x="17" y="37" width="8" height="6" rx="1.2"/><rect x="28" y="37" width="8" height="6" rx="1.2"/><rect x="39" y="37" width="8" height="6" rx="1.2"/>
      <rect x="17" y="46" width="8" height="6" rx="1.2"/><rect x="28" y="46" width="8" height="6" rx="1.2"/>
    </g>
    <rect x="39" y="46" width="8" height="6" rx="1.2" fill="#2A95E5" stroke="#1860A0" stroke-width="0.9"/>
  </g>`
  );

  // Paint / Image Editor (glossy artist palette + brush)
  apps['applications-graphics'] = makeAeroGlassApp(
    '#FFE8A3', '#F5AD27', '#C96A0A', '#8F4604',
    `<path d="M 32 16 C 21 16 14 23 14 33 C 14 42 21 48 30 48 C 33 48 35 46.5 35 44 C 35 42 33.8 40.8 35.5 39.2 C 37 37.8 40 38.5 43.5 38.5 C 48.2 38.5 51 35 51 30.5 C 51 22 42.5 16 32 16 Z" fill="#FFFDF5" stroke="#9C5708" stroke-width="1.3"/>
     <circle cx="24" cy="27" r="3" fill="#E63946"/>
     <circle cx="32" cy="22.5" r="3" fill="#FFB703"/>
     <circle cx="41" cy="25" r="3" fill="#2A9D8F"/>
     <circle cx="23" cy="36" r="3" fill="#1D70D6"/>`
  );

  // Games / Steam (Windows 7 glowing crystal gaming orb)
  apps['applications-games'] = makeAeroGlassApp(
    '#7FD4FF', '#1F6ED4', '#0C2D6B', '#081F4A',
    `<path d="M 20 38 C 18 30 22 23 28 23 L 36 23 C 42 23 46 30 44 38 C 43 42 39 42 36.5 38.5 L 27.5 38.5 C 25 42 21 42 20 38 Z" fill="#FFFFFF" fill-opacity="0.94" stroke="#0E3878" stroke-width="1.2"/>
     <path d="M 24 31 L 30 31 M 27 28 L 27 34" stroke="#1E6ED4" stroke-width="2.2" stroke-linecap="round"/>
     <circle cx="38" cy="29.5" r="1.7" fill="#E63946"/>
     <circle cx="41" cy="32.5" r="1.7" fill="#2BB656"/>`
  );

  // Task Manager / System Monitor (Win7 green EKG monitor screen)
  apps['utilities-system-monitor'] = wrap(
    `    <linearGradient id="tmBezel" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E8F2FA"/>
      <stop offset="100%" stop-color="#96AFC7"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="6" y="10" width="52" height="42" rx="4.5" fill="url(#tmBezel)" stroke="#4E6B8A" stroke-width="1.5"/>
    <rect x="11" y="15" width="42" height="32" rx="2" fill="#071D10" stroke="#2D573B" stroke-width="1"/>
    <g stroke="#144D28" stroke-width="0.8">
      <line x1="11" y1="23" x2="53" y2="23"/><line x1="11" y1="31" x2="53" y2="31"/><line x1="11" y1="39" x2="53" y2="39"/>
      <line x1="21" y1="15" x2="21" y2="47"/><line x1="32" y1="15" x2="32" y2="47"/><line x1="43" y1="15" x2="43" y2="47"/>
    </g>
    <polyline points="12,37 20,37 25,24 30,40 35,20 40,34 46,31 52,31" fill="none" stroke="#39FF6A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`
  );

  // Mail / Thunderbird
  apps['internet-mail'] = makeAeroGlassApp(
    '#9AE5FF', '#2899EA', '#1158A8', '#0C4182',
    `<rect x="14" y="20" width="36" height="24" rx="2.5" fill="#FFFFFF" stroke="#1860A8" stroke-width="1.2"/>
     <polyline points="15,21 32,34 49,21" fill="none" stroke="#1E82D6" stroke-width="2.2" stroke-linejoin="round"/>`
  );

  // Photos / Image Viewer
  apps['image-viewer'] = makeAeroGlassApp(
    '#A8F2FF', '#35AEEB', '#1466B5', '#0E4C8C',
    `<rect x="13" y="16" width="38" height="32" rx="2.5" fill="#FFFFFF" stroke="#14589B" stroke-width="1.2"/>
     <rect x="16" y="19" width="32" height="22" fill="#6FD2FF"/>
     <circle cx="24" cy="25" r="3.5" fill="#FFE66D"/>
     <polygon points="16,41 26,30 34,37 40,31 48,41" fill="#32A852"/>`
  );

  // Help & Support (classic Windows 7 glossy blue '?' crystal sphere)
  apps['help-browser'] = makeAeroGlassApp(
    '#9CE8FF', '#1F91E5', '#0D4D99', '#093975',
    `<path d="M 25.5 24 C 25.5 20 28.5 17.5 32.5 17.5 C 36.5 17.5 39.5 19.8 39.5 23.2 C 39.5 26 37.5 27.6 35 29.2 C 33 30.5 32.2 31.8 32.2 34.5" fill="none" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round"/>
     <circle cx="32.2" cy="42.5" r="2.7" fill="#FFFFFF"/>`
  );

  // Security / Action Center / Firewall (Windows 7 glossy 4-quadrant Defender/Action shield)
  apps['security-high'] = wrap(
    `    <linearGradient id="shRim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#9EB2C5"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <path d="M 32 6 L 53 14 L 53 33 C 53 46 43 55 32 59 C 21 55 11 46 11 33 L 11 14 Z" fill="url(#shRim)" stroke="#526B85" stroke-width="1.5"/>
    <path d="M 32 10 L 49 16.5 L 49 32 L 32 32 Z" fill="#F2B91B"/>
    <path d="M 32 10 L 15 16.5 L 15 32 L 32 32 Z" fill="#2494E5"/>
    <path d="M 15 32 L 32 32 L 32 54.5 C 22 50.8 15 42.5 15 32 Z" fill="#2EB84B"/>
    <path d="M 32 32 L 49 32 C 49 42.5 42 50.8 32 54.5 Z" fill="#E34436"/>
    <path d="M 15 16.5 L 32 10 L 49 16.5 L 49 27 C 38 31 26 31 15 27 Z" fill="#FFFFFF" fill-opacity="0.30"/>
  </g>`
  );

  // AI / Merlin Assistant (Aero crystal orb with sparkles)
  apps['merlin-assistant'] = makeAeroGlassApp(
    '#B8F0FF', '#2C90E8', '#143C8A', '#0D2964',
    `<path d="M 32 15 L 35.5 26.5 L 47 30 L 35.5 33.5 L 32 45 L 28.5 33.5 L 17 30 L 28.5 26.5 Z" fill="#FFFFFF"/>
     <circle cx="44" cy="19" r="2.6" fill="#A5F3FC"/>`
  );

  // Cleaner / Vulture (Aero Disk Cleanup brush + drive sparkle)
  apps['vulture'] = makeAeroGlassApp(
    '#9DF2C8', '#22B573', '#0D7044', '#084F2F',
    `<path d="M 22 44 L 42 24" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
     <path d="M 17 41 L 25 49 L 15 51 Z" fill="#FFE66D"/>
     <circle cx="44" cy="21" r="4" fill="#FFFFFF"/>`
  );

  // Virtual Machine / Mockingbird
  apps['mockingbird'] = makeAeroGlassApp(
    '#A8DBFF', '#287DE0', '#114394', '#0B2E6B',
    `<rect x="14" y="17" width="26" height="19" rx="2.5" fill="#FFFFFF" fill-opacity="0.92" stroke="#114394" stroke-width="1.2"/>
     <rect x="24" y="27" width="26" height="19" rx="2.5" fill="#D4F1FF" stroke="#0D3B7A" stroke-width="1.3"/>
     <rect x="24" y="27" width="26" height="5" rx="2" fill="#1D7FE0"/>`
  );

  // Office / Writer
  apps['libreoffice-writer'] = makeAeroGlassApp(
    '#9BD4FF', '#217AD6', '#0E4894', '#09326B',
    `<rect x="17" y="15" width="30" height="34" rx="2.5" fill="#FFFFFF"/>
     <g stroke="#217AD6" stroke-width="2.4" stroke-linecap="round">
       <line x1="22" y1="23" x2="42" y2="23"/><line x1="22" y1="30" x2="42" y2="30"/><line x1="22" y1="37" x2="36" y2="37"/>
     </g>`
  );

  // Code / IDE
  apps['code'] = makeAeroGlassApp(
    '#8FD7FF', '#1F85DE', '#0D4A94', '#09346B',
    `<polyline points="24,23 15,32 24,41" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
     <polyline points="40,23 49,32 40,41" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
     <line x1="35" y1="19" x2="29" y2="45" stroke="#A6ECFF" stroke-width="3" stroke-linecap="round"/>`
  );

  // === WINDOWS 7 FOLDERS / PLACES ===
  places['folder'] = makeAeroFolder();
  places['folder-documents'] = makeAeroFolder(
    `<rect x="33" y="31" width="17" height="19" rx="2" fill="#FFFFFF" stroke="#5379A3" stroke-width="1.1"/>
     <line x1="36.5" y1="36" x2="46.5" y2="36" stroke="#2D84D6" stroke-width="1.8" stroke-linecap="round"/>
     <line x1="36.5" y1="40.5" x2="46.5" y2="40.5" stroke="#85A7C7" stroke-width="1.5" stroke-linecap="round"/>
     <line x1="36.5" y1="44.5" x2="43.5" y2="44.5" stroke="#85A7C7" stroke-width="1.5" stroke-linecap="round"/>`
  );
  places['folder-downloads'] = makeAeroFolder(
    `<circle cx="42" cy="40" r="10.5" fill="#2497EB" stroke="#FFFFFF" stroke-width="1.5"/>
     <path d="M 42 34.5 L 42 44 M 37.5 40 L 42 44.5 L 46.5 40" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
  );
  places['folder-pictures'] = makeAeroFolder(
    `<rect x="31" y="31" width="21" height="17" rx="2" fill="#FFFFFF" stroke="#4D7AA8" stroke-width="1.2"/>
     <rect x="33" y="33" width="17" height="12" fill="#70D6FF"/>
     <circle cx="37.5" cy="36.5" r="2" fill="#FFE66D"/>
     <polygon points="33,45 39,38 44,43 47,40 50,45" fill="#2EA854"/>`
  );
  places['folder-music'] = makeAeroFolder(
    `<circle cx="42" cy="40" r="10.5" fill="#1E8BE0" stroke="#FFFFFF" stroke-width="1.5"/>
     <path d="M 39.5 43 L 39.5 35 L 46 33.5 L 46 41" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
     <circle cx="38" cy="43.5" r="2.1" fill="#FFFFFF"/><circle cx="44.5" cy="41.5" r="2.1" fill="#FFFFFF"/>`
  );
  places['folder-videos'] = makeAeroFolder(
    `<rect x="31" y="31" width="21" height="17" rx="2.5" fill="#1E7AD6" stroke="#FFFFFF" stroke-width="1.3"/>
     <polygon points="39,35.5 46,39.5 39,43.5" fill="#FFFFFF"/>`
  );
  places['folder-games'] = makeAeroFolder(
    `<circle cx="42" cy="40" r="10.5" fill="#32AE4A" stroke="#FFFFFF" stroke-width="1.5"/>
     <rect x="36.5" y="37" width="11" height="6" rx="2.5" fill="#FFFFFF"/>`
  );
  places['user-home'] = makeAeroFolder(
    `<circle cx="42" cy="40" r="10.5" fill="#1F8BE0" stroke="#FFFFFF" stroke-width="1.5"/>
     <polygon points="42,33.5 35.5,39.5 37.5,39.5 37.5,45 46.5,45 46.5,39.5 48.5,39.5" fill="#FFFFFF"/>`
  );
  places['user-desktop'] = wrap(
    `    <linearGradient id="dBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#60D4FF"/>
      <stop offset="55%" stop-color="#1E8EE6"/>
      <stop offset="100%" stop-color="#0B4796"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="6" y="10" width="52" height="42" rx="4" fill="url(#dBg)" stroke="#164E8E" stroke-width="1.5"/>
    <path d="M 8 36 Q 28 24 56 32" fill="none" stroke="#9BF2FF" stroke-opacity="0.65" stroke-width="3"/>
    <rect x="7" y="43" width="50" height="8" rx="1.5" fill="#0B2E59" fill-opacity="0.72"/>
    <circle cx="12.5" cy="47" r="3" fill="#32C5FF" stroke="#FFFFFF" stroke-width="0.9"/>
  </g>`
  );

  // Recycle Bin (Empty & Full — iconic transparent Aero crystal glass bin)
  places['user-trash'] = wrap(
    `    <linearGradient id="binGlass" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#DDF2FF" stop-opacity="0.92"/>
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#9BC5E6" stop-opacity="0.90"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.32"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <path d="M 15 16 L 49 16 L 44 54 C 43.8 56 41 58 32 58 C 23 58 20.2 56 20 54 Z" fill="url(#binGlass)" stroke="#6285A6" stroke-width="1.4"/>
    <ellipse cx="32" cy="16" rx="17" ry="4.5" fill="#EEF8FF" stroke="#6285A6" stroke-width="1.3"/>
    <path d="M 22 25 L 24 50 M 32 25 L 32 52 M 42 25 L 40 50" stroke="#7FA7CA" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round"/>
  </g>`
  );
  places['user-trash-full'] = wrap(
    `    <linearGradient id="binGlass" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#DDF2FF" stop-opacity="0.92"/>
      <stop offset="45%" stop-color="#FFFFFF" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#9BC5E6" stop-opacity="0.90"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.34"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <polygon points="18,22 28,11 40,14 47,23 36,30 22,29" fill="#FFFFFF" stroke="#9EB4C8" stroke-width="1.1"/>
    <polygon points="24,18 35,10 46,18 38,26" fill="#F2F7FC" stroke="#9EB4C8" stroke-width="1"/>
    <path d="M 15 17 L 49 17 L 44 54 C 43.8 56 41 58 32 58 C 23 58 20.2 56 20 54 Z" fill="url(#binGlass)" stroke="#6285A6" stroke-width="1.4"/>
    <ellipse cx="32" cy="17" rx="17" ry="4.2" fill="none" stroke="#6285A6" stroke-width="1.3"/>
  </g>`
  );

  // === DEVICES & DRIVES ===
  // Computer (iconic Windows 7 widescreen glossy blue LCD monitor)
  devices['computer'] = wrap(
    `    <linearGradient id="scrn" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#84ECFF"/>
      <stop offset="52%" stop-color="#1D94E8"/>
      <stop offset="100%" stop-color="#0C4594"/>
    </linearGradient>
    <linearGradient id="stand" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E8EFF5"/>
      <stop offset="100%" stop-color="#8A9DB0"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="7" y="10" width="50" height="34" rx="3.5" fill="#1F2937" stroke="#5D748C" stroke-width="1.5"/>
    <rect x="10.5" y="13.5" width="43" height="27" rx="1.5" fill="url(#scrn)"/>
    <path d="M 10.5 13.5 L 53.5 13.5 L 53.5 23 C 40 27 24 27 10.5 23 Z" fill="#FFFFFF" fill-opacity="0.28"/>
    <rect x="27" y="44" width="10" height="6" fill="url(#stand)" stroke="#657A8F" stroke-width="1"/>
    <path d="M 20 50 L 44 50 L 47 54 L 17 54 Z" fill="url(#stand)" stroke="#5A7085" stroke-width="1.2"/>
  </g>`
  );
  devices['drive-harddisk'] = makeAeroDrive(0.45, '#34D399', '#2096E6');
  devices['drive-harddisk-system'] = makeAeroDrive(
    0.58, '#38BDF8', '#2096E6',
    `<g transform="translate(26,20) scale(0.35)">
       <rect x="0" y="0" width="14" height="14" rx="2" fill="#F14E23"/><rect x="18" y="0" width="14" height="14" rx="2" fill="#7FBA00"/>
       <rect x="0" y="18" width="14" height="14" rx="2" fill="#00A4EF"/><rect x="18" y="18" width="14" height="14" rx="2" fill="#FFB900"/>
     </g>`
  );
  devices['drive-removable-media'] = makeAeroDrive(0.28, '#60A5FA', '#26B55E');
  devices['network-workgroup'] = wrap(
    `    <radialGradient id="netG" cx="38%" cy="30%" r="65%">
      <stop offset="0%" stop-color="#A5F3FC"/>
      <stop offset="50%" stop-color="#2297E6"/>
      <stop offset="100%" stop-color="#0B4791"/>
    </radialGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <circle cx="32" cy="27" r="18" fill="url(#netG)" stroke="#0A3A75" stroke-width="1.4"/>
    <ellipse cx="32" cy="27" rx="9" ry="17" fill="none" stroke="#C4F4FF" stroke-opacity="0.6" stroke-width="1.2"/>
    <line x1="15" y1="27" x2="49" y2="27" stroke="#C4F4FF" stroke-opacity="0.6" stroke-width="1.2"/>
    <rect x="12" y="49" width="40" height="4" rx="2" fill="#9BB5CC" stroke="#536C85" stroke-width="1"/>
    <rect x="27" y="45" width="10" height="9" rx="1.8" fill="#32B24A" stroke="#FFFFFF" stroke-width="1"/>
  </g>`
  );
  devices['printer'] = wrap(
    `    <linearGradient id="prBody" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F2F6FA"/>
      <stop offset="100%" stop-color="#9EB1C4"/>
    </linearGradient>
    <filter id="sh" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.35"/>
    </filter>`,
    `  <g filter="url(#sh)">
    <rect x="18" y="9" width="28" height="16" rx="1.5" fill="#FFFFFF" stroke="#6B8299" stroke-width="1.2"/>
    <rect x="8" y="23" width="48" height="22" rx="4" fill="url(#prBody)" stroke="#53687D" stroke-width="1.4"/>
    <rect x="17" y="38" width="30" height="16" rx="1.5" fill="#FFFFFF" stroke="#6B8299" stroke-width="1.2"/>
    <circle cx="48" cy="30" r="2.6" fill="#22C55E" stroke="#FFFFFF" stroke-width="0.8"/>
  </g>`
  );
  devices['audio-speakers'] = makeAeroGlassApp(
    '#E8F2FA', '#A7BCD0', '#698096', '#465B70',
    `<circle cx="32" cy="35" r="14" fill="#1E293B" stroke="#FFFFFF" stroke-width="1.6"/>
     <circle cx="32" cy="35" r="6" fill="#38BDF8"/>
     <circle cx="32" cy="16" r="4" fill="#334155"/>`
  );

  // === MIMETYPES ===
  mimetypes['text-x-generic'] = makeAeroDocument('#42A5F5', '#1976D2',
    `<line x1="17" y1="35" x2="45" y2="35" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
     <line x1="17" y1="42" x2="38" y2="42" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>`);
  mimetypes['application-pdf'] = makeAeroDocument('#EF5350', '#B71C1C',
    `<path d="M 22 45 C 27 34 33 32 41 44 M 24 38 C 31 37 37 37 42 36" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`);
  mimetypes['image-x-generic'] = makeAeroDocument('#29B6F6', '#0277BD',
    `<circle cx="24" cy="34" r="3" fill="#FFE66D"/>
     <polygon points="18,46 28,36 35,43 40,38 46,46" fill="#FFFFFF"/>`);
  mimetypes['audio-x-generic'] = makeAeroDocument('#26C6DA', '#00838F',
    `<path d="M 28 44 L 28 33 L 39 31 L 39 42" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/>
     <circle cx="26" cy="44.5" r="2.5" fill="#FFFFFF"/><circle cx="37" cy="42.5" r="2.5" fill="#FFFFFF"/>`);
  mimetypes['video-x-generic'] = makeAeroDocument('#AB47BC', '#6A1B9A',
    `<polygon points="27,32 40,38.5 27,45" fill="#FFFFFF"/>`);
  mimetypes['application-x-archive'] = makeAeroDocument('#FFA726', '#E65100',
    `<rect x="28" y="30" width="6" height="17" rx="1.5" fill="#FFFFFF"/>
     <line x1="29" y1="34" x2="33" y2="34" stroke="#E65100" stroke-width="1.6"/>
     <line x1="29" y1="38" x2="33" y2="38" stroke="#E65100" stroke-width="1.6"/>
     <line x1="29" y1="42" x2="33" y2="42" stroke="#E65100" stroke-width="1.6"/>`);

  // === WINDOWS 7 AERO SYSTEM TRAY ICONS (22x22 pure white with subtle Aero glass shadow) ===
  status['network-wireless-connected-100'] = makeAeroTray(
    `    <rect x="3" y="14" width="2.6" height="5" rx="0.6" stroke="none"/>
    <rect x="7.2" y="11" width="2.6" height="8" rx="0.6" stroke="none"/>
    <rect x="11.4" y="7.5" width="2.6" height="11.5" rx="0.6" stroke="none"/>
    <rect x="15.6" y="4" width="2.6" height="15" rx="0.6" stroke="none"/>`
  );
  status['network-wired'] = makeAeroTray(
    `    <rect x="3" y="4" width="16" height="11" rx="1.5" fill="none" stroke-width="1.8"/>
    <line x1="11" y1="15" x2="11" y2="18.5" stroke-width="1.8"/>
    <line x1="6.5" y1="18.5" x2="15.5" y2="18.5" stroke-width="1.8"/>`
  );
  status['audio-volume-high'] = makeAeroTray(
    `    <polygon points="3,8.5 7.5,8.5 12,4.5 12,17.5 7.5,13.5 3,13.5" stroke-width="1.2"/>
    <path d="M 14.5 8 C 16 9.5 16 12.5 14.5 14" fill="none" stroke-width="1.7"/>
    <path d="M 17 5.5 C 19.6 8.3 19.6 13.7 17 16.5" fill="none" stroke-width="1.7"/>`
  );
  status['audio-volume-muted'] = makeAeroTray(
    `    <polygon points="3,8.5 7.5,8.5 12,4.5 12,17.5 7.5,13.5 3,13.5" stroke-width="1.2"/>
    <line x1="15" y1="8.5" x2="19.5" y2="13.5" stroke-width="1.9"/>
    <line x1="19.5" y1="8.5" x2="15" y2="13.5" stroke-width="1.9"/>`
  );
  status['battery-full'] = makeAeroTray(
    `    <rect x="2.5" y="6.5" width="15" height="9" rx="1.4" fill="none" stroke-width="1.7"/>
    <rect x="18" y="9" width="2" height="4" rx="0.5" stroke="none"/>
    <rect x="4.8" y="8.6" width="10.4" height="4.8" rx="0.6" stroke="none"/>`
  );
  status['bluetooth-active'] = makeAeroTray(
    `    <polyline points="7,7 15,14.5 11,18.5 11,3.5 15,7.5 7,15" fill="none" stroke-width="1.8"/>`
  );
  status['action-center-flag'] = makeAeroTray(
    `    <line x1="5" y1="3.5" x2="5" y2="18.5" stroke-width="1.8"/>
    <path d="M 5 4.5 C 8.5 3.2 12 6.2 17 4.8 L 17 12.5 C 12 13.8 8.5 10.8 5 12 Z" stroke-width="1.3"/>`
  );

  return { apps, places, devices, mimetypes, status };
}

const APP_ALIASES: Record<string, string[]> = {
  'system-file-manager': ['dolphin', 'org.kde.dolphin', 'thunar', 'nautilus', 'pcmanfm', 'nemo'],
  'internet-web-browser': ['aegis', 'aegis-browser', 'firefox', 'chromium', 'google-chrome', 'brave-browser', 'vivaldi', 'org.mozilla.firefox'],
  'preferences-system': ['systemsettings', 'goshawk-settings', 'preferences-desktop', 'org.kde.systemsettings'],
  'utilities-terminal': ['konsole', 'org.kde.konsole', 'gnome-terminal', 'alacritty', 'kitty', 'xterm'],
  'multimedia-player': ['raven', 'vlc', 'mpv', 'totem', 'celluloid', 'haruna', 'org.kde.haruna'],
  'audio-player': ['lyrebird', 'elisa', 'rhythmbox', 'spotify', 'audacious', 'clementine'],
  'system-software-install': ['condor', 'discover', 'plasmadiscover', 'org.kde.discover', 'pamac-manager'],
  'accessories-text-editor': ['kate', 'kwrite', 'org.kde.kate', 'org.kde.kwrite', 'gedit', 'mousepad'],
  'accessories-calculator': ['kcalc', 'org.kde.kcalc', 'gnome-calculator', 'galculator'],
  'applications-graphics': ['gimp', 'krita', 'kolourpaint', 'inkscape', 'blender'],
  'applications-games': ['steam', 'lutris', 'heroic', 'bottles', 'retroarch'],
  'utilities-system-monitor': ['plasma-systemmonitor', 'org.kde.plasma-systemmonitor', 'ksysguard', 'htop', 'btop'],
  'internet-mail': ['thunderbird', 'kmail', 'geary', 'evolution'],
  'image-viewer': ['gwenview', 'org.kde.gwenview', 'eog', 'loupe', 'feh'],
  'help-browser': ['khelpcenter', 'org.kde.khelpcenter'],
  'security-high': ['gufw', 'firewall-config', 'timeshift', 'keepassxc'],
  'libreoffice-writer': ['libreoffice-startcenter', 'libreoffice-calc', 'libreoffice-impress', 'okular', 'org.kde.okular'],
  'code': ['visual-studio-code', 'vscodium', 'sublime-text', 'neovim'],
};

const STATUS_ALIASES: Record<string, string[]> = {
  'network-wireless-connected-100': [
    'network-wireless-connected-75', 'network-wireless-connected-50', 'network-wireless-connected-25',
    'network-wireless-signal-excellent', 'network-wireless-signal-good', 'network-wireless-signal-ok',
    'network-wireless-acquiring', 'network-wireless-symbolic',
  ],
  'network-wired': ['network-wired-activated', 'network-wired-symbolic'],
  'audio-volume-high': ['audio-volume-medium', 'audio-volume-low', 'audio-volume-high-symbolic', 'audio-volume-medium-symbolic'],
  'audio-volume-muted': ['audio-volume-muted-symbolic'],
  'battery-full': ['battery-good', 'battery-low', 'battery-full-charging', 'battery-good-charging', 'battery-full-symbolic'],
  'bluetooth-active': ['preferences-system-bluetooth', 'preferences-system-bluetooth-activated', 'network-bluetooth', 'network-bluetooth-activated', 'bluetooth', 'bluetooth-symbolic'],
  'action-center-flag': ['notifications', 'notification-inactive', 'preferences-desktop-notification'],
};

function buildIndexTheme(): string {
  return `[Icon Theme]
Name=Windows 7 Aero
Comment=Authentic Windows 7 Aero glossy glass icon theme for KDE Plasma 6
Inherits=breeze,hicolor
Example=system-file-manager
DisplayDepth=32

Directories=status/22,panel/22,status/symbolic,scalable/apps,scalable/places,scalable/devices,scalable/mimetypes,preferences/32

[status/22]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[panel/22]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[status/symbolic]
Context=Status
Size=22
MinSize=16
MaxSize=26
Type=Scalable

[scalable/apps]
Context=Applications
Size=64
MinSize=16
MaxSize=256
Type=Scalable

[scalable/places]
Context=Places
Size=64
MinSize=16
MaxSize=256
Type=Scalable

[scalable/devices]
Context=Devices
Size=64
MinSize=16
MaxSize=256
Type=Scalable

[scalable/mimetypes]
Context=MimeTypes
Size=64
MinSize=16
MaxSize=256
Type=Scalable

[preferences/32]
Context=Applications
Size=32
MinSize=28
MaxSize=256
Type=Scalable
`;
}

export function writeWin7IconThemeToDir(themeDir: string, previewDir?: string): { baseCount: number; aliasCount: number } {
  const icons = buildAllWin7Icons();
  const dirs = [
    'scalable/apps',
    'scalable/places',
    'scalable/devices',
    'scalable/mimetypes',
    'preferences/32',
    'status/22',
    'panel/22',
    'status/symbolic',
  ];
  for (const d of dirs) {
    fs.mkdirSync(path.join(themeDir, d), { recursive: true });
  }
  fs.writeFileSync(path.join(themeDir, 'index.theme'), buildIndexTheme(), 'utf8');

  let baseCount = 0;
  let aliasCount = 0;

  const writeCategory = (cat: keyof Win7IconSet, subdir: string) => {
    for (const [name, svg] of Object.entries(icons[cat])) {
      fs.writeFileSync(path.join(themeDir, subdir, `${name}.svg`), svg, 'utf8');
      baseCount++;
      if (previewDir) {
        const pDir = path.join(previewDir, cat);
        fs.mkdirSync(pDir, { recursive: true });
        fs.writeFileSync(path.join(pDir, `${name}.svg`), svg, 'utf8');
      }
    }
  };

  writeCategory('apps', 'scalable/apps');
  writeCategory('places', 'scalable/places');
  writeCategory('devices', 'scalable/devices');
  writeCategory('mimetypes', 'scalable/mimetypes');
  writeCategory('status', 'status/22');

  // Mirror status icons to panel/22 and status/symbolic for Plasma 6 tray reliability
  for (const [name, svg] of Object.entries(icons.status)) {
    fs.writeFileSync(path.join(themeDir, 'panel/22', `${name}.svg`), svg, 'utf8');
    fs.writeFileSync(path.join(themeDir, 'status/symbolic', `${name}.svg`), svg, 'utf8');
  }

  // Symlink app aliases
  for (const [target, aliases] of Object.entries(APP_ALIASES)) {
    for (const al of aliases) {
      const dst = path.join(themeDir, 'scalable/apps', `${al}.svg`);
      if (!fs.existsSync(dst)) {
        fs.symlinkSync(`${target}.svg`, dst);
        aliasCount++;
      }
    }
  }

  // Symlink status aliases across all 3 tray dirs
  for (const [target, aliases] of Object.entries(STATUS_ALIASES)) {
    for (const sdir of ['status/22', 'panel/22', 'status/symbolic']) {
      for (const al of aliases) {
        const dst = path.join(themeDir, sdir, `${al}.svg`);
        if (!fs.existsSync(dst)) {
          fs.symlinkSync(`${target}.svg`, dst);
          aliasCount++;
        }
      }
    }
  }

  // Copy core preferences icons for KDE System Settings modules
  const prefMap: Record<string, string> = {
    'preferences-system': icons.apps['preferences-system'],
    'preferences-desktop-theme': icons.apps['applications-graphics'],
    'preferences-desktop-wallpaper': icons.places['user-desktop'],
    'preferences-desktop-display': icons.devices['computer'],
    'preferences-system-network': icons.devices['network-workgroup'],
    'preferences-desktop-sound': icons.devices['audio-speakers'],
    'preferences-desktop-printer': icons.devices['printer'],
    'preferences-system-firewall': icons.apps['security-high'],
    'preferences-desktop-user': icons.places['user-home'],
  };
  for (const [name, svg] of Object.entries(prefMap)) {
    fs.writeFileSync(path.join(themeDir, 'preferences/32', `${name}.svg`), svg, 'utf8');
  }

  return { baseCount, aliasCount };
}

export function generateAndPackWin7Icons(rootDir: string): string {
  const stageRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'win7-icons-'));
  const pkgDir = path.join(stageRoot, 'windows7-aero-icons');
  const themeDir = path.join(pkgDir, WIN7_ICON_THEME_NAME);
  const previewDir = path.join(rootDir, 'public', 'windows7-aero-preview');

  try {
    fs.rmSync(previewDir, { recursive: true, force: true });
    fs.mkdirSync(previewDir, { recursive: true });
    const { baseCount, aliasCount } = writeWin7IconThemeToDir(themeDir, previewDir);

    const installer = `#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
TARGET_BASE="\${HOME}/.local/share/icons"
if [[ "\${1:-}" == "--system" ]]; then
  TARGET_BASE="/usr/share/icons"
  sudo rm -rf "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}"
  sudo cp -a "\${SCRIPT_DIR}/${WIN7_ICON_THEME_NAME}" "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}"
  sudo chmod -R a+rX "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}"
  command -v gtk-update-icon-cache >/dev/null 2>&1 && sudo gtk-update-icon-cache -f -t "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}" >/dev/null 2>&1 || true
else
  mkdir -p "\${TARGET_BASE}"
  rm -rf "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}"
  cp -a "\${SCRIPT_DIR}/${WIN7_ICON_THEME_NAME}" "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}"
  command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "\${TARGET_BASE}/${WIN7_ICON_THEME_NAME}" >/dev/null 2>&1 || true
fi
if command -v kwriteconfig6 >/dev/null 2>&1; then
  kwriteconfig6 --file kdeglobals --group Icons --key Theme "${WIN7_ICON_THEME_NAME}"
fi
rm -f "\${HOME}/.cache/icon-cache.kcache" "\${HOME}/.cache/plasma_theme_"*.kcache 2>/dev/null || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
echo "✓ Installed Windows 7 Aero icons (${WIN7_ICON_THEME_NAME})!"
`;
    const instPath = path.join(pkgDir, 'install-windows7-aero-icons.sh');
    fs.writeFileSync(instPath, installer, 'utf8');
    fs.chmodSync(instPath, 0o755);

    const outTar = path.join(rootDir, 'public', 'windows7-aero-icons.tar.gz');
    execFileSync('tar', ['-czf', outTar, '-C', stageRoot, 'windows7-aero-icons']);
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[Win7Icons] Built ${outTar} (${kb} KB · ${baseCount} SVGs + ${aliasCount} aliases)`);
    return outTar;
  } finally {
    fs.rmSync(stageRoot, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  generateAndPackWin7Icons(rootDir);
}
