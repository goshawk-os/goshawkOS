import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

/**
 * Packages Condor Software Center (web bundle, Python backend, launcher, helper,
 * and install.sh) into `public/condor.tar.gz` so Condor can self-update cleanly
 * through the Goshawk OS updates feed.
 */
export function packCondor(rootDir = process.cwd()): string {
  const condorDir = path.resolve(rootDir, 'condor');
  const outTar = path.resolve(rootDir, 'public', 'condor.tar.gz');

  const requiredFiles = [
    path.join(condorDir, 'install.sh'),
    path.join(condorDir, 'bin', 'condor'),
    path.join(condorDir, 'bin', 'condor-helper'),
    path.join(condorDir, 'backend', 'manager.py'),
    path.join(condorDir, 'web', 'index.html'),
  ];
  for (const f of requiredFiles) {
    if (!fs.existsSync(f)) {
      throw new Error(`Condor pack missing required file: ${f}`);
    }
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'condor-pack-'));
  const pkgRoot = path.join(tmpRoot, 'condor');

  try {
    fs.cpSync(condorDir, pkgRoot, {
      recursive: true,
      filter: (src) => !src.includes('__pycache__') && !src.endsWith('.pyc'),
    });

    for (const rel of ['install.sh', 'bin/condor', 'bin/condor-helper', 'bin/condor-askpass']) {
      const full = path.join(pkgRoot, rel);
      if (fs.existsSync(full)) {
        fs.chmodSync(full, 0o755);
      }
    }

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'condor'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`  + Refreshed public/condor.tar.gz (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packCondor();
  process.exit(0);
}
