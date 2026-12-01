// Emberfall — the make.fun hand-in program (Node 22, standard library only).
//
// What it does: copies this repository's game/ and screenshots/ into /output and
// writes /output/dossier.json with the kit's buildDossier library. That is all it
// writes, and it writes nothing that changes between runs: no timestamps, no random
// values, no process ids, no absolute paths. Run it twice and the two outputs are
// byte for byte the same — the grader runs it twice and compares, so it must be.
//
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the rest
// refuse an entry the scorer would refuse, so a local run reports them first.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(problemReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal reporting: my own check of the same caps buildDossier enforces ----

// Walk a directory tree and return every entry as { rel, bytes, isDir }.
// A directory that cannot be read is reported in `problems` instead of silently
// dropping its contents — a missing file should fail loudly, not vanish.
function walkTree(root: string, problems: string[]): { rel: string; bytes: number; isDir: boolean }[] {
  const found: { rel: string; bytes: number; isDir: boolean }[] = [];
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const dir = rel === '' ? root : join(root, rel);
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${root === join(out, 'game') ? 'game' : 'screenshots'}/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const full = join(root, path);
      if (e.isDirectory()) {
        found.push({ rel: path, bytes: 0, isDir: true });
        stack.push(path);
      } else if (e.isFile()) {
        found.push({ rel: path, bytes: lstatSync(full).size, isDir: false });
      } else {
        found.push({ rel: path, bytes: -1, isDir: false });
      }
    }
  }
  return found;
}

function count(n: number): string {
  return n.toLocaleString('en-US');
}

// Every problem buildDossier would refuse, one line each: game/ limits, the index
// page, and the screenshots folder. buildDossier stops at the first problem it meets;
// this lists them all so one local run shows everything to fix.
function findProblems(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const gameRoot = join(dir, 'game');
  if (!existsSync(gameRoot) || !lstatSync(gameRoot).isDirectory()) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static game, index.html at its root)');
  } else {
    const entries = walkTree(gameRoot, problems);
    const files = entries.filter((e) => !e.isDir);
    for (const e of entries) {
      if (e.bytes === -1) problems.push(`dossier: game/${e.rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
      if (Buffer.byteLength(e.rel) > caps.game_path_max_bytes) {
        problems.push(`dossier cap: game/${e.rel} is a path of ${count(Buffer.byteLength(e.rel))} bytes (max ${count(caps.game_path_max_bytes)})`);
      }
    }
    if (entries.length > caps.game_max_files) {
      problems.push(`dossier cap: game/ has ${count(entries.length)} files and directories (max ${count(caps.game_max_files)})`);
    }
    const total = files.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);
    if (total > caps.game_max_bytes) {
      problems.push(`dossier cap: game/'s files come to ${count(total)} bytes (max ${count(caps.game_max_bytes)})`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (!index) {
      problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`dossier cap: game/index.html is ${count(index.bytes)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsRoot = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsRoot) || !lstatSync(shotsRoot).isDirectory()) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max ${count(maxShots)}): ${shots.join(', ')}`);
    }
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsRoot, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${count(bytes)} bytes (max ${count(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(png);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

function problemReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = findProblems(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name it.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
