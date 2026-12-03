// Thunder Basin 8 — make.fun entry program.
// Copies game/ and screenshots/ into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Gate checks first (screenshots, index.html, game tree), then copy,
// then dossier. Node standard library only. Never writes into the
// repository, never changes the output directory's own permissions,
// finishes in seconds. Compatible with Node 22.
import { buildDossier } from './vendor/makefun-game.ts';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const rootDir = dirname(fileURLToPath(import.meta.url));

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error('Thunder Basin 8 entry failed: ' + message);
  process.exit(1);
}

/* Walk a directory tree: [file count, total bytes]. */
function treeStats(dir) {
  let files = 0, bytes = 0;
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (st.isFile()) { files++; bytes += st.size; }
    }
  };
  walk(dir);
  return { files, bytes };
}

function gateChecks() {
  const gameDir = join(rootDir, 'game');
  const indexHtml = join(gameDir, 'index.html');
  if (!existsSync(indexHtml)) fail('game/index.html is missing');
  const indexSize = statSync(indexHtml).size;
  if (indexSize > 1024 * 1024) fail('game/index.html is ' + indexSize + ' bytes, over the 1 MiB cap');
  const gameStats = treeStats(gameDir);
  if (gameStats.files > CAPS.game_max_files) fail('game/ has ' + gameStats.files + ' files, over the 993 cap');
  if (gameStats.bytes > CAPS.game_max_bytes) fail('game/ is ' + gameStats.bytes + ' bytes, over the 48 MiB cap');
  const shotsDir = join(rootDir, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing');
  const shots = readdirSync(shotsDir).filter((f) => !f.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) fail('expected 3-4 screenshots, found ' + shots.length);
  for (const shot of shots) {
    const st = statSync(join(shotsDir, shot));
    if (!st.isFile()) fail('screenshot ' + shot + ' is not a regular file');
    if (st.size > 256 * 1024) fail('screenshot ' + shot + ' is ' + st.size + ' bytes, over the 256 KiB cap');
  }
  console.log('Thunder Basin 8: gate checks passed — game/ ' + gameStats.files + ' files / ' + gameStats.bytes + ' bytes, index.html ' + indexSize + ' bytes, ' + shots.length + ' screenshots (' + shots.join(', ') + ')');
  return { gameStats, shots };
}

function copyTree(name) {
  const src = join(rootDir, name);
  const dst = join(outDir, name);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

/* The scorer runs as an unprivileged user, possibly under umask 077:
   copied files would land 0600 and be unreadable. Set explicit modes
   on everything we wrote (files 0644, dirs 0755). This never touches
   the output directory's own permissions. */
function fixModes(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { chmodSync(p, 0o755); fixModes(p); }
    else if (st.isFile()) chmodSync(p, 0o644);
  }
}

const checkOnly = process.argv.includes('--check');

const { gameStats, shots } = gateChecks();
if (checkOnly) {
  console.log('Thunder Basin 8: --check only, nothing copied, no dossier written');
  process.exit(0);
}
mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');
let dossier;
try {
  dossier = buildDossier(outDir, CAPS);
} catch (err) {
  fail('buildDossier failed: ' + (err && err.message ? err.message : String(err)));
}
try {
  writeFileSync(join(outDir, 'dossier.json'), dossier);
} catch (err) {
  fail('could not write dossier.json: ' + (err && err.message ? err.message : String(err)));
}
fixModes(outDir);
const outStats = treeStats(outDir);
console.log('Thunder Basin 8: wrote dossier.json (' + dossier.length + ' bytes) to ' + outDir);
console.log('Thunder Basin 8: /output now ' + outStats.files + ' files / ' + outStats.bytes + ' bytes; game/ ' + gameStats.files + ' files, screenshots: ' + shots.join(', '));
