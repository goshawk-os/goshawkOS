import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import JSZip from 'jszip';

async function packBundle() {
  const rootDir = process.cwd();
  let bundleVersion = '2.5.2';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, 'package.json'), 'utf8'));
    if (pkg.version) bundleVersion = pkg.version;
  } catch {}
  console.log(`[PackBundle] Building mydesktop-update-bundle.zip (v${bundleVersion})...`);
  const zip = new JSZip();

  const alreadyCompressedRe = /\.(gz|tgz|zip|png|jpe?g|webp|woff2?|mp4|webm)$/i;

  function addFileToZip(zipPath: string, filePath: string) {
    zip.file(zipPath, fs.readFileSync(filePath), {
      compression: alreadyCompressedRe.test(zipPath) ? 'STORE' : 'DEFLATE',
      compressionOptions: alreadyCompressedRe.test(zipPath) ? undefined : { level: 9 },
    });
  }

  function addFolderRecursivelyToZip(
    folderPath: string,
    zipFolderPath: string,
    options: { skipTarGz?: boolean } = {}
  ) {
    if (!fs.existsSync(folderPath)) return;
    const items = fs.readdirSync(folderPath);
    for (const item of items) {
      if (
        item.endsWith('.zip') ||
        item.endsWith('.map') ||
        (options.skipTarGz && (item.endsWith('.tar.gz') || item.endsWith('.tgz'))) ||
        item.endsWith('.db') ||
        item.endsWith('.db-wal') ||
        item.endsWith('.db-shm') ||
        item === 'node_modules' ||
        item === 'data' ||
        item === 'uploads' ||
        item === 'aistudio' ||
        item === 'installed.lock' ||
        item.startsWith('Paste_') ||
        item.startsWith('Screenshot_') ||
        item.endsWith('.csv') ||
        (item.startsWith('.') && item !== '.well-known')
      ) {
        continue;
      }
      const fullPath = path.resolve(folderPath, item);
      const stat = fs.statSync(fullPath);
      if (stat.isDirectory()) {
        addFolderRecursivelyToZip(fullPath, `${zipFolderPath}/${item}`, options);
      } else {
        addFileToZip(`${zipFolderPath}/${item}`, fullPath);
      }
    }
  }

  // 1. app.js
  const appJsPath = path.resolve(rootDir, 'app.js');
  if (fs.existsSync(appJsPath)) {
    zip.file('app.js', fs.readFileSync(appJsPath));
    console.log('  + Added app.js');
  } else {
    console.error('  ! app.js missing. Run npm run build first.');
  }

  // 2. .htaccess
  const htaccessPath = path.resolve(rootDir, '.htaccess');
  if (fs.existsSync(htaccessPath)) {
    zip.file('.htaccess', fs.readFileSync(htaccessPath));
    console.log('  + Added .htaccess');
  }

  // 3. package.json
  const packageJsonPath = path.resolve(rootDir, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    zip.file('package.json', fs.readFileSync(packageJsonPath));
    console.log('  + Added package.json');
  }

  // 4. server.ts and server/
  const serverTsPath = path.resolve(rootDir, 'server.ts');
  if (fs.existsSync(serverTsPath)) {
    zip.file('server.ts', fs.readFileSync(serverTsPath));
  }
  const serverDirPath = path.resolve(rootDir, 'server');
  if (fs.existsSync(serverDirPath)) {
    addFolderRecursivelyToZip(serverDirPath, 'server');
    console.log('  + Added server/');
  }
  const sharedDirPath = path.resolve(rootDir, 'shared');
  if (fs.existsSync(sharedDirPath)) {
    addFolderRecursivelyToZip(sharedDirPath, 'shared');
    console.log('  + Added shared/');
  }

  // 5. scripts/
  const scriptsDirPath = path.resolve(rootDir, 'scripts');
  if (fs.existsSync(scriptsDirPath)) {
    addFolderRecursivelyToZip(scriptsDirPath, 'scripts');
    console.log('  + Added scripts/');
  }

  // 5b. Refresh public/apexos-overlay.tar.gz for the over-the-internet Linux Web Installer
  const apexosDir = path.resolve(rootDir, 'apexos');
  const overlayTarPath = path.resolve(rootDir, 'public', 'apexos-overlay.tar.gz');
  if (fs.existsSync(path.resolve(apexosDir, 'install-control-centre.sh'))) {
    try {
      execFileSync(
        'tar',
        [
          '-czf',
          overlayTarPath,
          '--exclude=__pycache__',
          '--exclude=*.pyc',
          '--exclude=*.pyo',
          '-C',
          apexosDir,
          'airootfs',
          'tools',
          'install-control-centre.sh',
          'install-apexos-themes.sh',
        ],
        { stdio: 'ignore' }
      );
      const mb = (fs.statSync(overlayTarPath).size / (1024 * 1024)).toFixed(2);
      console.log(`  + Refreshed public/apexos-overlay.tar.gz (${mb} MB)`);
    } catch (err) {
      console.warn('  ! Could not refresh apexos-overlay.tar.gz:', err);
    }
  }

  // 5b-2. Refresh self-contained public/goshawk-update-pack.tar.gz (works immediately from preview or offline)
  const updatePackPath = path.resolve(rootDir, 'public', 'goshawk-update-pack.tar.gz');
  const updateScriptSrc = path.resolve(apexosDir, 'update-goshawk.sh');
  if (fs.existsSync(updateScriptSrc) && fs.existsSync(overlayTarPath)) {
    const stageRoot = path.resolve(rootDir, '.tmp-goshawk-update-pack');
    const stagePkg = path.resolve(stageRoot, 'goshawk-update-pack');
    try {
      fs.rmSync(stageRoot, { recursive: true, force: true });
      fs.mkdirSync(path.resolve(stagePkg, 'apexos'), { recursive: true });
      fs.copyFileSync(updateScriptSrc, path.resolve(stagePkg, 'update-goshawk.sh'));
      fs.chmodSync(path.resolve(stagePkg, 'update-goshawk.sh'), 0o755);
      execFileSync('tar', ['-xzf', overlayTarPath, '-C', path.resolve(stagePkg, 'apexos')], {
        stdio: 'ignore',
      });
      const prismIconsTar = path.resolve(rootDir, 'public', 'goshawk-prism-icons.tar.gz');
      if (fs.existsSync(prismIconsTar)) {
        const prismTmp = path.resolve(stageRoot, 'prism-tmp');
        fs.mkdirSync(prismTmp, { recursive: true });
        execFileSync('tar', ['-xzf', prismIconsTar, '-C', prismTmp], { stdio: 'ignore' });
        const extractedPrism = path.resolve(prismTmp, 'goshawk-prism-icons', 'Goshawk-Prism');
        if (fs.existsSync(extractedPrism)) {
          fs.renameSync(extractedPrism, path.resolve(stagePkg, 'Goshawk-Prism'));
        }
      }
      const prismCursorsTar = path.resolve(rootDir, 'public', 'goshawk-prism-cursors.tar.gz');
      if (fs.existsSync(prismCursorsTar)) {
        const cursTmp = path.resolve(stageRoot, 'prism-cursors-tmp');
        fs.mkdirSync(cursTmp, { recursive: true });
        execFileSync('tar', ['-xzf', prismCursorsTar, '-C', cursTmp], { stdio: 'ignore' });
        const extractedCursors = path.resolve(cursTmp, 'Goshawk-Prism-Cursors');
        if (fs.existsSync(extractedCursors)) {
          fs.rmSync(path.resolve(extractedCursors, 'install-goshawk-prism-cursors.sh'), { force: true });
          fs.rmSync(path.resolve(extractedCursors, 'README.txt'), { force: true });
          fs.renameSync(extractedCursors, path.resolve(stagePkg, 'Goshawk-Prism-Cursors'));
        }
      }
      execFileSync('tar', ['-czf', updatePackPath, '-C', stageRoot, 'goshawk-update-pack'], {
        stdio: 'ignore',
      });
      const mb = (fs.statSync(updatePackPath).size / (1024 * 1024)).toFixed(2);
      console.log(`  + Refreshed public/goshawk-update-pack.tar.gz (${mb} MB)`);
    } catch (err) {
      console.warn('  ! Could not refresh goshawk-update-pack.tar.gz:', err);
    } finally {
      fs.rmSync(stageRoot, { recursive: true, force: true });
    }
  }

  const coastPackPath = path.resolve(rootDir, 'public', 'goshawk-coast-pack.tar.gz');
  if (fs.existsSync(path.resolve(apexosDir, 'install-coast.sh'))) {
    try {
      const coastItems = [
        'install-coast.sh',
        'airootfs/usr/share/plasma/plasmoids/org.goshawk.coastmenu',
        'airootfs/usr/share/plasma/plasmoids/org.goshawk.launchpad',
        'airootfs/usr/share/plasma/plasmoids/org.goshawk.windowtitle',
        'airootfs/usr/share/plasma/plasmoids/org.goshawk.docktasks',
        'airootfs/usr/share/plasma/look-and-feel/org.apexos.coast-dark',
        'airootfs/usr/share/plasma/look-and-feel/org.apexos.coast-light',
        'airootfs/usr/share/plasma/desktoptheme/GoshawkCoastDark',
        'airootfs/usr/share/plasma/desktoptheme/GoshawkCoastLight',
        'airootfs/usr/share/color-schemes/GoshawkCoastDark.colors',
        'airootfs/usr/share/color-schemes/GoshawkCoastLight.colors',
        'airootfs/usr/share/aurorae/themes/GoshawkCoastDark',
        'airootfs/usr/share/aurorae/themes/GoshawkCoastLight',
        'airootfs/usr/share/Kvantum/GoshawkCoastDark',
        'airootfs/usr/share/Kvantum/GoshawkCoastLight',
        'airootfs/usr/share/wallpapers/GoshawkCoastDark',
        'airootfs/usr/share/wallpapers/GoshawkCoastLight',
        'airootfs/usr/share/icons/Goshawk/launchpad-grid.svg',
        'airootfs/usr/share/icons/Goshawk/start-button-emblem.png',
        'airootfs/usr/share/icons/Goshawk/scalable/apps',
        'airootfs/usr/share/icons/Alpine-Sur',
        'airootfs/usr/local/bin/apexos-theme-switch',
        'airootfs/usr/local/bin/apexos-layout-switcher',
        'airootfs/usr/local/bin/goshawk-build-coast-kvantum',
        'airootfs/usr/local/bin/goshawk-settings',
        'airootfs/usr/local/bin/goshawk-icon-sync',
        'airootfs/usr/local/bin/alpine-sur-sync',
        'airootfs/usr/local/lib/goshawk-settings',
        'airootfs/usr/share/applications/goshawk-settings.desktop',
        'airootfs/usr/share/applications/goshawk-icons-sync.desktop',
        'airootfs/usr/share/applications/alpine-sur-sync.desktop',
      ].filter((rel) => fs.existsSync(path.resolve(apexosDir, rel)));

      execFileSync('tar', ['-czf', coastPackPath, '-C', apexosDir, ...coastItems], {
        stdio: 'ignore',
      });
      const kb = (fs.statSync(coastPackPath).size / 1024).toFixed(1);
      console.log(`  + Refreshed public/goshawk-coast-pack.tar.gz (${kb} KB)`);
    } catch (err) {
      console.warn('  ! Could not refresh goshawk-coast-pack.tar.gz:', err);
    }
  }

  try {
    const { packKdeStore } = await import('./pack-kde-store');
    await packKdeStore(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh goshawk-kde-store-pack.tar.gz:', err);
  }

  try {
    const { packMockingbird } = await import('./pack-mockingbird');
    packMockingbird(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh mockingbird.tar.gz:', err);
  }

  try {
    const { packRaven } = await import('./pack-raven');
    packRaven(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh raven.tar.gz:', err);
  }

  try {
    const { packWinexec } = await import('./pack-winexec');
    packWinexec(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh goshawk-winexec.tar.gz:', err);
  }

  try {
    const { packCondor } = await import('./pack-condor');
    packCondor(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh condor.tar.gz:', err);
  }

  try {
    const { packLyrebird } = await import('./pack-lyrebird');
    packLyrebird(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh lyrebird.tar.gz:', err);
  }

  try {
    const { packMerlin } = await import('./pack-merlin');
    packMerlin(rootDir);
  } catch (err) {
    console.warn('  ! Could not refresh merlin.tar.gz:', err);
  }

  // 6. public/ runtime files only (tarballs, maintenance.html, SEO files — static images/icons live in dist/)
  const publicPath = path.resolve(rootDir, 'public');
  if (fs.existsSync(publicPath)) {
    const keepInPublic = new Set([
      'maintenance.html',
      'robots.txt',
      'sitemap.xml',
      'llms.txt',
      'aegis-browser-windows.zip',
    ]);
    for (const item of fs.readdirSync(publicPath)) {
      if (item === 'goshawk-update-pack.tar.gz') continue;
      const fullPath = path.resolve(publicPath, item);
      const stat = fs.statSync(fullPath);
      if (item === '.well-known' && stat.isDirectory()) {
        addFolderRecursivelyToZip(fullPath, 'public/.well-known');
      } else if (
        stat.isFile() &&
        (item.endsWith('.tar.gz') || item.endsWith('.tgz') || keepInPublic.has(item))
      ) {
        addFileToZip(`public/${item}`, fullPath);
      }
    }
    console.log('  + Added public/ (runtime archives + maintenance/SEO files, deduplicated from dist/)');
  }

  // 7. dist/ (Compiled frontend, PWA assets, and icons — skip *.tar.gz already in public/)
  const distPath = path.resolve(rootDir, 'dist');
  let hasDist = false;
  if (fs.existsSync(distPath)) {
    addFolderRecursivelyToZip(distPath, 'dist', { skipTarGz: true });
    hasDist = true;
    console.log('  + Added dist/');
  }

  // 8. bundle-manifest.json
  const manifest = {
    name: 'mydesktop.club Update Bundle',
    version: bundleVersion,
    createdAt: new Date().toISOString(),
    environment: 'production',
    hasDist,
    hasAppJs: fs.existsSync(appJsPath),
    description:
      'Official mydesktop.club update package. Overwrites pre-compiled dist/ frontend and Node.js server runtime without modifying SQLite database or /uploads/ media directory.',
  };
  const manifestJson = JSON.stringify(manifest, null, 2);
  zip.file('bundle-manifest.json', manifestJson);
  try {
    fs.writeFileSync(path.resolve(rootDir, 'bundle-manifest.json'), manifestJson, 'utf8');
  } catch {}
  console.log(`  + Added bundle-manifest.json (v${bundleVersion})`);

  console.log('[PackBundle] Compressing archive with maximum DEFLATE level 9...');
  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  if (fs.existsSync(distPath)) {
    const distZipPath = path.resolve(distPath, 'mydesktop-update-bundle.zip');
    fs.writeFileSync(distZipPath, zipBuffer);
    console.log(`[PackBundle] Created dist archive: ${distZipPath} (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB)`);
  }

  const rootZipPath = path.resolve(rootDir, 'mydesktop-update-bundle.zip');
  fs.writeFileSync(rootZipPath, zipBuffer);
  console.log(`[PackBundle] Created root archive: ${rootZipPath} (${(zipBuffer.length / (1024 * 1024)).toFixed(2)} MB)`);

  const publicZipPath = path.resolve(rootDir, 'public', 'mydesktop-update-bundle.zip');
  fs.writeFileSync(publicZipPath, zipBuffer);
  console.log(`[PackBundle] Copied to public: ${publicZipPath}`);

  console.log(`[PackBundle] Successfully created v${bundleVersion} update bundle!`);
}

packBundle().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error('[PackBundle] Error:', err);
  process.exit(1);
});
