// main.ts — the entry program. It hands the soccer game in: copies game/ and
// screenshots/ from this repository into the output directory and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only; nothing is installed before it runs.
// It runs twice and both runs must write the same bytes, so it copies files
// byte for byte and the dossier is deterministic.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function countEntries(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    total += 1;
    if (statSync(path).isDirectory()) total += countEntries(path);
  }
  return total;
}

function copyTree(src: string, dest: string): number {
  if (!existsSync(src)) throw new Error(`missing directory: ${src}`);
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  return countEntries(dest);
}

function main(): void {
  const gameDir = join(REPO_ROOT, 'game');
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing');
  }
  if (!existsSync(shotsDir) || readdirSync(shotsDir).length === 0) {
    throw new Error('screenshots/ is empty');
  }

  // NOTE: do NOT rmSync OUT_DIR. On the grader /output is a mount point and
  // rmSync on a mount point throws EBUSY ("Device or resource busy") → the
  // program exits 1 before doing anything (this killed the first submission:
  // "execution 1: the program exited with code 1"). The kit starter just
  // mkdirs and copies over, and that is what we do here.
  mkdirSync(OUT_DIR, { recursive: true });

  const gameCount = copyTree(gameDir, join(OUT_DIR, 'game'));
  const shotCount = copyTree(shotsDir, join(OUT_DIR, 'screenshots'));

  const dossier = buildDossier(OUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);

  console.log(JSON.stringify({
    out: OUT_DIR,
    game_entries: gameCount,
    screenshot_entries: shotCount,
    dossier_bytes: Buffer.byteLength(dossier, 'utf8'),
  }));
}

main();
