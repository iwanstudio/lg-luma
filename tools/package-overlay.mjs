// Optional web overlay probe, packaged separately so Home remains unchanged.
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const manifest = JSON.parse(
  await fs.readFile(path.join(root, 'tv/overlay-test/appinfo.json'), 'utf8'),
);
const stage = path.join(root, '.build/overlay-test');
const dist = path.join(root, 'dist');
await fs.mkdir(dist, { recursive: true });
await fs.cp(path.join(root, 'tv/overlay-test'), stage, { recursive: true });
await fs.copyFile(path.join(root, '.build/assets/app-icon.png'), path.join(stage, 'icon.png'));
const state = path.join(root, '.build/cli-state');
await fs.mkdir(state, { recursive: true });
const packaged = spawnSync(
  process.execPath,
  [
    path.join(root, 'node_modules/@webos-tools/cli/bin/ares-package.js'),
    '--no-minify',
    '--outdir',
    dist,
    stage,
  ],
  { cwd: root, env: { ...process.env, APPDATA: state }, stdio: 'inherit', timeout: 120000 },
);
if (packaged.error) throw packaged.error;
if (packaged.status !== 0) throw new Error('Overlay test packaging failed.');
const filename = `${manifest.id}_${manifest.version}_all.ipk`;
const bytes = await fs.readFile(path.join(dist, filename));
const hash = createHash('sha256').update(bytes).digest('hex');
await fs.appendFile(path.join(dist, 'sha256sums'), `${hash}  ${filename}\n`);
console.log(`Overlay test: ${filename}, ${bytes.length} bytes, SHA-256 ${hash}`);
