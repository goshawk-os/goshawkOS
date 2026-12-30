import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

// Curated compatibility-safe ad, analytics, session-recorder & telemetry domains.
// Carefully avoids auth providers, CDNs, payment processors, and video streaming hosts so sites never break.
const TRACKER_DOMAINS: string[] = [
  'google-analytics.com',
  'ssl.google-analytics.com',
  'www.google-analytics.com',
  'region1.google-analytics.com',
  'googletagmanager.com',
  'www.googletagmanager.com',
  'doubleclick.net',
  'stats.g.doubleclick.net',
  'ad.doubleclick.net',
  'googleads.g.doubleclick.net',
  'googlesyndication.com',
  'pagead2.googlesyndication.com',
  'tpc.googlesyndication.com',
  'googleadservices.com',
  'www.googleadservices.com',
  'adservice.google.com',
  'fundingchoicesmessages.google.com',
  'app-measurement.com',
  'firebaseinstallations.googleapis.com',
  'firebaselogging-pa.googleapis.com',
  'crashlyticsreports-pa.googleapis.com',
  'connect.facebook.net',
  'pixel.facebook.com',
  'an.facebook.com',
  'scorecardresearch.com',
  'sb.scorecardresearch.com',
  'hotjar.com',
  'static.hotjar.com',
  'vars.hotjar.com',
  'fullstory.com',
  'rs.fullstory.com',
  'edge.fullstory.com',
  'mixpanel.com',
  'api-js.mixpanel.com',
  'cdn.mxpnl.com',
  'segment.io',
  'api.segment.io',
  'cdn.segment.com',
  'amplitude.com',
  'api2.amplitude.com',
  'cdn.amplitude.com',
  'clarity.ms',
  'www.clarity.ms',
  'bat.bing.com',
  'c.bing.com',
  'c.msn.com',
  'browser.events.data.microsoft.com',
  'vortex.data.microsoft.com',
  'events.data.microsoft.com',
  'telemetry.microsoft.com',
  'ads-twitter.com',
  'static.ads-twitter.com',
  'analytics.twitter.com',
  'analytics.tiktok.com',
  'business-api.tiktok.com',
  'ads.linkedin.com',
  'px.ads.linkedin.com',
  'snap.licdn.com',
  'tr.snapchat.com',
  'sc-static.net',
  'ct.pinterest.com',
  'log.pinterest.com',
  'trk.pinterest.com',
  'events.redditmedia.com',
  'alb.reddit.com',
  'criteo.com',
  'static.criteo.net',
  'gum.criteo.com',
  'taboola.com',
  'cdn.taboola.com',
  'trc.taboola.com',
  'outbrain.com',
  'widgets.outbrain.com',
  'log.outbrainimg.com',
  'adnxs.com',
  'ib.adnxs.com',
  'pubmatic.com',
  'ads.pubmatic.com',
  'rubiconproject.com',
  'fastlane.rubiconproject.com',
  'openx.net',
  'rtb.openx.net',
  'quantserve.com',
  'pixel.quantserve.com',
  'secure.quantserve.com',
  'newrelic.com',
  'js-agent.newrelic.com',
  'bam.nr-data.net',
  'bam-cell.nr-data.net',
  'browser-intake-datadoghq.com',
  'rum.browser-intake-datadoghq.com',
  'sentry-cdn.com',
  'browser.sentry-cdn.com',
  'notify.bugsnag.com',
  'sessions.bugsnag.com',
  'branch.io',
  'api2.branch.io',
  'appsflyer.com',
  'websdk.appsflyer.com',
  'adjust.com',
  'app.adjust.com',
  'kochava.com',
  'chartbeat.com',
  'static.chartbeat.com',
  'ping.chartbeat.net',
  'omtrdc.net',
  'demdex.net',
  'dpm.demdex.net',
  'krxd.net',
  'cdn.krxd.net',
  'bluekai.com',
  'tags.bluekai.com',
  'exelator.com',
  'casalemedia.com',
  'as-sec.casalemedia.com',
  'amazon-adsystem.com',
  'aax.amazon-adsystem.com',
  'c.amazon-adsystem.com',
  'fls-na.amazon.com',
  'mc.yandex.ru',
  'mc.yandex.com',
  'an.yandex.ru',
  'telemetry.mozilla.org',
  'incoming.telemetry.mozilla.org',
  'heapanalytics.com',
  'cdn.heapanalytics.com',
  'mouseflow.com',
  'cdn.mouseflow.com',
  'crazyegg.com',
  'script.crazyegg.com',
  'luckyorange.com',
  'd10lpsik1i8c69.cloudfront.net',
  'optimizely.com',
  'logx.optimizely.com',
  'kissmetrics.com',
  'i.kissmetrics.io',
  'matomo.cloud',
  'cdn.pendo.io',
  'data.pendo.io',
  'adsrvr.org',
  'match.adsrvr.org',
  'insight.adsrvr.org',
  'tapad.com',
  'pixel.tapad.com',
  'rlcdn.com',
  'idsync.rlcdn.com',
  'sharethis.com',
  'platform-api.sharethis.com',
  'addthis.com',
  's7.addthis.com',
  'moatads.com',
  'z.moatads.com',
  'doubleverify.com',
  'cdn.doubleverify.com',
  'adsafeprotected.com',
  'pixel.adsafeprotected.com',
  '3lift.com',
  'tlx.3lift.com',
  'sharethrough.com',
  'btlr.sharethrough.com',
  'smartadserver.com',
  'serving-sys.com',
  'mediavine.com',
  'scripts.mediavine.com',
  'adthrive.com',
  'ads.adthrive.com',
];

function buildTrackerRules() {
  return TRACKER_DOMAINS.map((domain, idx) => ({
    id: idx + 1,
    priority: 1,
    action: { type: 'block' },
    condition: {
      urlFilter: `||${domain}^`,
      domainType: 'thirdParty',
      resourceTypes: [
        'script',
        'image',
        'xmlhttprequest',
        'sub_frame',
        'ping',
        'other',
      ],
    },
  }));
}

async function buildWindowsIco(svgBuf: Buffer): Promise<Buffer> {
  const sizes = [16, 32, 48, 64, 128, 256];
  const pngFrames: Array<{ size: number; data: Buffer }> = [];

  for (const size of sizes) {
    const data = await sharp(svgBuf)
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toBuffer();
    pngFrames.push({ size, data });
  }

  const headerSize = 6;
  const entrySize = 16;
  const directorySize = headerSize + entrySize * pngFrames.length;
  let offset = directorySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(pngFrames.length, 4);

  const entries: Buffer[] = [];
  for (const frame of pngFrames) {
    const entry = Buffer.alloc(entrySize);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 0);
    entry.writeUInt8(frame.size >= 256 ? 0 : frame.size, 1);
    entry.writeUInt8(0, 2); // Color palette count (0 for PNG/32-bit)
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += frame.data.length;
  }

  return Buffer.concat([header, ...entries, ...pngFrames.map((f) => f.data)]);
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Buffer;
}

// Strict PKWARE APPNOTE.TXT 2.0 ZIP builder for maximum Windows Explorer (zipfldr.dll) compatibility:
// - versionMadeBy = 20 (MS-DOS, PKZIP 2.0), versionNeeded = 20 (PKZIP 2.0)
// - externalFileAttributes = 0x20 (standard Windows Archive file attribute)
// - no redundant 0-byte directory entries, pure ASCII forward-slash paths, valid DOS timestamp
function buildWindowsCompatibleZip(files: ZipEntryInput[]): Buffer {
  const dosTime = (12 << 11) | (0 << 5) | 0; // 12:00:00
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 15; // 2026-01-15

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const cleanName = file.name.replace(/\\/g, '/').replace(/^\/+/, '');
    const nameBuf = Buffer.from(cleanName, 'utf8');
    const raw = file.data;
    const crc = crc32(raw);

    const deflated = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = deflated.length < raw.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : raw;

    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4); // version needed to extract: 2.0
    lfh.writeUInt16LE(0, 6); // general purpose bit flag
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(crc, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(raw.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28); // extra field length

    localParts.push(lfh, nameBuf, payload);

    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4); // version made by: MS-DOS (0), PKZIP 2.0
    cdh.writeUInt16LE(20, 6); // version needed: 2.0
    cdh.writeUInt16LE(0, 8); // flags
    cdh.writeUInt16LE(method, 10);
    cdh.writeUInt16LE(dosTime, 12);
    cdh.writeUInt16LE(dosDate, 14);
    cdh.writeUInt32LE(crc, 16);
    cdh.writeUInt32LE(payload.length, 20);
    cdh.writeUInt32LE(raw.length, 24);
    cdh.writeUInt16LE(nameBuf.length, 28);
    cdh.writeUInt16LE(0, 30); // extra length
    cdh.writeUInt16LE(0, 32); // comment length
    cdh.writeUInt16LE(0, 34); // disk number start
    cdh.writeUInt16LE(0, 36); // internal file attributes
    cdh.writeUInt32LE(0x00000020, 38); // external file attributes: Windows Archive normal file
    cdh.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(cdh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // central dir start disk
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function collectDirEntries(
  out: ZipEntryInput[],
  localDir: string,
  zipPrefix: string
): void {
  const entries = fs.readdirSync(localDir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  for (const entry of entries) {
    if (entry.name === '_metadata' || entry.name === '.DS_Store') continue;
    const fullPath = path.join(localDir, entry.name);
    const relName = `${zipPrefix}/${entry.name}`;
    if (entry.isDirectory()) {
      collectDirEntries(out, fullPath, relName);
    } else if (entry.isFile()) {
      out.push({ name: relName, data: fs.readFileSync(fullPath) });
    }
  }
}

function readWindowsText(filePath: string): Buffer {
  const normalized = fs.readFileSync(filePath, 'utf8').replace(/\r?\n/g, '\r\n');
  return Buffer.from(normalized, 'utf8');
}

export async function packAegisBrowser(rootDir = process.cwd()): Promise<string> {
  const aegisDir = path.resolve(rootDir, 'aegis');
  const shieldDir = path.join(aegisDir, 'extensions', 'aegis-shield');
  const iconsDir = path.join(shieldDir, 'icons');
  const svgPath = path.join(aegisDir, 'assets', 'aegis.svg');

  fs.mkdirSync(iconsDir, { recursive: true });

  // 1. Write curated native DeclarativeNetRequest tracker ruleset
  const rules = buildTrackerRules();
  fs.writeFileSync(
    path.join(shieldDir, 'rules-trackers.json'),
    JSON.stringify(rules, null, 2) + '\n',
    'utf8'
  );

  // 2. Render crisp PNG icons from aegis.svg for Chromium extension toolbar & Linux desktop
  const svgBuf = fs.readFileSync(svgPath);
  for (const size of [16, 32, 48, 128]) {
    await sharp(svgBuf)
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(path.join(iconsDir, `aegis-${size}.png`));
  }
  await sharp(svgBuf)
    .resize(256, 256)
    .png({ compressionLevel: 9 })
    .toFile(path.join(aegisDir, 'assets', 'aegis.png'));

  // Copy public/aegis.svg + live preview theme-matched Aegis icons
  fs.copyFileSync(svgPath, path.resolve(rootDir, 'public', 'aegis.svg'));
  const previewIconsDir = path.resolve(rootDir, 'public', 'goshawk-preview', 'icons');
  if (fs.existsSync(previewIconsDir)) {
    const goshawkPreviewSrc = path.join(aegisDir, 'assets', 'aegis-goshawk.svg');
    const coastPreviewSrc = path.join(aegisDir, 'assets', 'aegis-coast.svg');
    if (fs.existsSync(goshawkPreviewSrc)) {
      fs.copyFileSync(goshawkPreviewSrc, path.join(previewIconsDir, 'aegis.svg'));
    }
    if (fs.existsSync(coastPreviewSrc)) {
      fs.copyFileSync(coastPreviewSrc, path.join(previewIconsDir, 'aegis-coast.svg'));
    }
  }

  // Ensure scripts are executable
  for (const rel of ['bin/aegis', 'bin/aegis-rebrand-locales', 'install.sh', 'uninstall.sh']) {
    const p = path.join(aegisDir, rel);
    if (fs.existsSync(p)) fs.chmodSync(p, 0o755);
  }

  // 3. Sync preinstalled Aegis Browser + theme-matched icons into apexos/airootfs/
  const airootfsDir = path.resolve(rootDir, 'apexos', 'airootfs');
  if (fs.existsSync(airootfsDir)) {
    const goshawkSvgPath = path.join(aegisDir, 'assets', 'aegis-goshawk.svg');
    const coastSvgPath = path.join(aegisDir, 'assets', 'aegis-coast.svg');

    // Launcher binary + locale UI rebrander + pacman hook
    const destBin = path.join(airootfsDir, 'usr', 'local', 'bin', 'aegis');
    fs.mkdirSync(path.dirname(destBin), { recursive: true });
    fs.copyFileSync(path.join(aegisDir, 'bin', 'aegis'), destBin);
    fs.chmodSync(destBin, 0o755);

    const rebrandSrc = path.join(aegisDir, 'bin', 'aegis-rebrand-locales');
    if (fs.existsSync(rebrandSrc)) {
      const destRebrand = path.join(airootfsDir, 'usr', 'local', 'bin', 'aegis-rebrand-locales');
      fs.copyFileSync(rebrandSrc, destRebrand);
      fs.chmodSync(destRebrand, 0o755);

      const hookDest = path.join(
        airootfsDir,
        'etc',
        'pacman.d',
        'hooks',
        '99-aegis-rebrand-locales.hook'
      );
      fs.mkdirSync(path.dirname(hookDest), { recursive: true });
      fs.writeFileSync(
        hookDest,
        `[Trigger]\nOperation = Install\nOperation = Upgrade\nType = Package\nTarget = chromium\nTarget = ungoogled-chromium\n\n[Action]\nDescription = Applying Aegis Browser UI branding to web engine locales...\nWhen = PostTransaction\nExec = /usr/local/bin/aegis-rebrand-locales\n`,
        'utf8'
      );
    }

    // Runtime share directory (extensions, policies, assets)
    const destShare = path.join(airootfsDir, 'usr', 'local', 'share', 'aegis');
    fs.rmSync(destShare, { recursive: true, force: true });
    fs.mkdirSync(destShare, { recursive: true });
    for (const sub of ['extensions', 'policies', 'assets']) {
      execFileSync('cp', ['-a', path.join(aegisDir, sub), path.join(destShare, sub)], {
        stdio: 'pipe',
      });
    }

    // Managed zero-telemetry Chromium policy
    const destPolicy = path.join(
      airootfsDir,
      'etc',
      'chromium',
      'policies',
      'managed',
      'aegis-zero-telemetry.json'
    );
    fs.mkdirSync(path.dirname(destPolicy), { recursive: true });
    fs.copyFileSync(
      path.join(aegisDir, 'policies', 'aegis-zero-telemetry.json'),
      destPolicy
    );

    // System desktop entry (uses themeable Icon=aegis)
    const destDesktop = path.join(
      airootfsDir,
      'usr',
      'share',
      'applications',
      'aegis-browser.desktop'
    );
    fs.mkdirSync(path.dirname(destDesktop), { recursive: true });
    fs.copyFileSync(
      path.join(aegisDir, 'desktop', 'aegis-browser.desktop'),
      destDesktop
    );

    // Theme-matched SVG icons so default Goshawk install never shows the Neon icon:
    // - Goshawk (default theme) -> circular cobalt-sky Goshawk medallion (aegis-goshawk.svg)
    // - hicolor / pixmaps       -> Neon Obsidian fallback (aegis.svg + PNGs)
    // (Alpine-Sur ships its own symbol-only squircle aegis.svg / aegis-browser.svg)
    const themeIconMappings: Array<{ dir: string; src: string }> = [
      {
        dir: path.join(airootfsDir, 'usr', 'share', 'icons', 'Goshawk', 'scalable', 'apps'),
        src: goshawkSvgPath,
      },
      {
        dir: path.join(airootfsDir, 'usr', 'share', 'icons', 'hicolor', 'scalable', 'apps'),
        src: svgPath,
      },
    ];

    for (const { dir, src } of themeIconMappings) {
      if (!fs.existsSync(src)) continue;
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(src, path.join(dir, 'aegis.svg'));
      fs.copyFileSync(src, path.join(dir, 'aegis-browser.svg'));
    }

    for (const size of [16, 32, 48, 128]) {
      const pngDest = path.join(
        airootfsDir,
        'usr',
        'share',
        'icons',
        'hicolor',
        `${size}x${size}`,
        'apps',
        'aegis.png'
      );
      fs.mkdirSync(path.dirname(pngDest), { recursive: true });
      fs.copyFileSync(path.join(iconsDir, `aegis-${size}.png`), pngDest);
    }

    const hicolor256 = path.join(
      airootfsDir,
      'usr',
      'share',
      'icons',
      'hicolor',
      '256x256',
      'apps',
      'aegis.png'
    );
    fs.mkdirSync(path.dirname(hicolor256), { recursive: true });
    fs.copyFileSync(path.join(aegisDir, 'assets', 'aegis.png'), hicolor256);

    const pixmapsDir = path.join(airootfsDir, 'usr', 'share', 'pixmaps');
    fs.mkdirSync(pixmapsDir, { recursive: true });
    fs.copyFileSync(svgPath, path.join(pixmapsDir, 'aegis.svg'));
    fs.copyFileSync(path.join(aegisDir, 'assets', 'aegis.png'), path.join(pixmapsDir, 'aegis.png'));

    console.log('[AegisBrowser] Synced preinstalled Aegis runtime & Goshawk/Coast/hicolor icons -> apexos/airootfs/');
  }

  // 4. Pack standalone Linux tarball into public/aegis-browser.tar.gz
  const outTar = path.resolve(rootDir, 'public', 'aegis-browser.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-browser-pack-'));
  const pkgRoot = path.join(tmpRoot, 'aegis-browser');
  try {
    execFileSync('cp', ['-a', aegisDir, pkgRoot], { stdio: 'pipe' });
    fs.rmSync(path.join(pkgRoot, 'windows'), { recursive: true, force: true });
    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'aegis-browser'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[AegisBrowser] Packed ${rules.length} DNR tracker rules + Neon Shield MV3 + Chromium Zero-Telemetry stack -> ${outTar} (${kb} KB)`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // 5. Generate multi-resolution Windows .ico & pack public/aegis-browser-windows.zip
  const windowsSrcDir = path.join(aegisDir, 'windows');
  if (fs.existsSync(windowsSrcDir)) {
    const icoBuf = await buildWindowsIco(svgBuf);
    const icoPath = path.join(windowsSrcDir, 'aegis.ico');
    fs.writeFileSync(icoPath, icoBuf);

    const winFiles: ZipEntryInput[] = [];
    const prefix = 'aegis-browser-windows';

    // Root Windows scripts & guides (CRLF normalized for native Windows CMD/WSH/PowerShell)
    for (const textFile of [
      'Install-Aegis.bat',
      'Uninstall-Aegis.bat',
      'install.ps1',
      'uninstall.ps1',
      'aegis-launcher.ps1',
      'aegis-taskbar.ps1',
      'aegis-rebrand-locales.ps1',
      'Aegis.vbs',
      'README-Windows.txt',
    ]) {
      const p = path.join(windowsSrcDir, textFile);
      if (fs.existsSync(p)) {
        winFiles.push({ name: `${prefix}/${textFile}`, data: readWindowsText(p) });
      }
    }

    const cmdPath = path.join(windowsSrcDir, 'aegis.cmd');
    if (fs.existsSync(cmdPath)) {
      winFiles.push({ name: `${prefix}/bin/aegis.cmd`, data: readWindowsText(cmdPath) });
    }

    // Native Windows icon + SVG/PNG assets
    winFiles.push({ name: `${prefix}/assets/aegis.ico`, data: icoBuf });
    winFiles.push({
      name: `${prefix}/assets/aegis.png`,
      data: fs.readFileSync(path.join(aegisDir, 'assets', 'aegis.png')),
    });
    winFiles.push({ name: `${prefix}/assets/aegis.svg`, data: fs.readFileSync(svgPath) });

    // Zero-telemetry Chromium policy JSON
    winFiles.push({
      name: `${prefix}/policies/aegis-zero-telemetry.json`,
      data: fs.readFileSync(path.join(aegisDir, 'policies', 'aegis-zero-telemetry.json')),
    });

    // MV3 Shield + Neon Obsidian Theme extensions
    collectDirEntries(winFiles, path.join(aegisDir, 'extensions'), `${prefix}/extensions`);

    const outWinZip = path.resolve(rootDir, 'public', 'aegis-browser-windows.zip');
    const zipBuf = buildWindowsCompatibleZip(winFiles);
    fs.writeFileSync(outWinZip, zipBuf);
    const winKb = (zipBuf.length / 1024).toFixed(1);
    console.log(`[AegisBrowser] Packed Windows 10/11 installer (${winFiles.length} files, PKZIP 2.0) -> ${outWinZip} (${winKb} KB)`);
  }

  return outTar;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packAegisBrowser()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[AegisBrowser] Pack error:', err);
      process.exit(1);
    });
}
