// Lantern Vale submission packager — Node 22 standard library + vendored makefun kit
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const SUBMISSION_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function codeUnitCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function copyDirectoryDeterministic(srcDir: string, dstDir: string): { files: number; dirs: number } {
  if (!existsSync(srcDir) || !lstatSync(srcDir).isDirectory()) {
    throw new Error(`Required directory missing: ${srcDir}`);
  }
  rmSync(dstDir, { recursive: true, force: true });
  mkdirSync(dstDir, { recursive: true });

  let files = 0;
  let dirs = 0;
  const walk = (rel: string): void => {
    const currentSrc = rel === '' ? srcDir : join(srcDir, rel);
    const currentDst = rel === '' ? dstDir : join(dstDir, rel);
    const names = readdirSync(currentSrc).sort(codeUnitCompare);
    for (const name of names) {
      const nextRel = rel === '' ? name : join(rel, name);
      const srcPath = join(currentSrc, name);
      const dstPath = join(currentDst, name);
      const st = lstatSync(srcPath);
      if (st.isDirectory()) {
        mkdirSync(dstPath, { recursive: true });
        dirs++;
        walk(nextRel);
      } else if (st.isFile()) {
        copyFileSync(srcPath, dstPath);
        files++;
      } else {
        throw new Error(`Unsupported non-regular entry in submission tree: ${srcPath}`);
      }
    }
  };

  walk('');
  return { files, dirs };
}

function run(): void {
  const srcGame = join(REPO_ROOT, 'game');
  const srcShots = join(REPO_ROOT, 'screenshots');
  const outGame = join(OUTPUT_DIR, 'game');
  const outShots = join(OUTPUT_DIR, 'screenshots');
  const outDossier = join(OUTPUT_DIR, 'dossier.json');

  mkdirSync(OUTPUT_DIR, { recursive: true });

  const gameStats = resolve(srcGame) === resolve(outGame)
    ? { files: 0, dirs: 0 }
    : copyDirectoryDeterministic(srcGame, outGame);
  const shotStats = resolve(srcShots) === resolve(outShots)
    ? { files: 0, dirs: 0 }
    : copyDirectoryDeterministic(srcShots, outShots);

  const dossierBytes = buildDossier(OUTPUT_DIR, SUBMISSION_CAPS);
  writeFileSync(outDossier, dossierBytes);

  const summary = JSON.parse(Buffer.from(dossierBytes).toString('utf8')) as {
    schema: string;
    images: unknown[];
    text: string;
  };
  console.log(`Lantern Vale packaged into ${OUTPUT_DIR}`);
  console.log(`  game/: ${gameStats.files} files, ${gameStats.dirs} directories copied`);
  console.log(`  screenshots/: ${shotStats.files} files copied (${summary.images.length} embedded)`);
  console.log(`  dossier.json: ${dossierBytes.length} bytes (${Buffer.byteLength(summary.text, 'utf8')} bytes text, schema ${summary.schema})`);
}

run();
