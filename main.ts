// Sunset GP — make.fun entry program.
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node standard library only. Never writes into the repository, never
// changes the output directory's own permissions, finishes in seconds.
import { buildDossier } from './vendor/makefun-game.ts';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const rootDir = dirname(fileURLToPath(import.meta.url));

function fail(message) {
  console.error('Sunset GP entry failed: ' + message);
  process.exit(1);
}

// Self-checks before copying anything out.
const indexHtml = join(rootDir, 'game', 'index.html');
if (!existsSync(indexHtml)) fail('game/index.html is missing');
const shotsDir = join(rootDir, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing');
const shots = readdirSync(shotsDir).filter((f) => !f.startsWith('.'));
if (shots.length < 3) fail('expected at least 3 screenshots, found ' + shots.length);
for (const shot of shots) {
  const st = statSync(join(shotsDir, shot));
  if (!st.isFile()) fail('screenshot ' + shot + ' is not a regular file');
  if (st.size > 256 * 1024) fail('screenshot ' + shot + ' is ' + st.size + ' bytes, over the 256 KiB cap');
}
console.log('Sunset GP: self-checks passed (' + shots.length + ' screenshots)');

function copyTree(name) {
  const src = join(rootDir, name);
  const dst = join(outDir, name);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
let dossier;
try {
  dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
} catch (err) {
  fail('buildDossier failed: ' + (err && err.message ? err.message : String(err)));
}
try {
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  fail('could not write dossier.json: ' + (err && err.message ? err.message : String(err)));
}
console.log('Sunset GP: wrote dossier.json (' + dossier.length + ' bytes) to ' + outDir);
