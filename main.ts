// Tideglass Cartographer — make.fun entrypoint.
// Copies the static game and its screenshots beside this program into the
// output directory, then writes dossier.json with the kit's buildDossier.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

function fail(message: string): never {
  console.error(`tideglass-cartographer: ${message}`);
  process.exit(1);
}

function requireDirectory(path: string, label: string): void {
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    fail(`missing ${label} directory at ${path}; the repository layout is broken`);
  }
}

function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

function copyTree(source: string, destination: string, label: string): void {
  requireDirectory(source, label);
  cpSync(source, destination, { recursive: true, dereference: false });
  console.log(`copied ${label}/ (${countFiles(source)} files)`);
}

// Refuse early, with a named reason, rather than letting the dossier builder
// fail opaquely: the gate wants 3-4 screenshots of at most 256 KiB each and
// a game tree that actually contains the page the screenshots show.
function validateEntry(repoRoot: string): void {
  const shotsDir = join(repoRoot, 'screenshots');
  requireDirectory(shotsDir, 'screenshots');
  const shots = readdirSync(shotsDir).filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
    fail(`screenshots/ holds ${shots.length} images; the gate wants 3 or ${CAPS.screenshots.max}`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      fail(`screenshots/${shot} is ${bytes} bytes, over the ${CAPS.screenshots.max_bytes}-byte cap`);
    }
  }
  const gameDir = join(repoRoot, 'game');
  requireDirectory(gameDir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail('game/index.html is missing; there is no game to hand in');
  }
  if (countFiles(gameDir) < 2) {
    fail('game/ holds only index.html; the game scripts are missing');
  }
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  validateEntry(repoRoot);
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  mkdirSync(outputDir, { recursive: true });

  copyTree(join(repoRoot, 'game'), join(outputDir, 'game'), 'game');
  copyTree(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), 'screenshots');

  if (!existsSync(join(outputDir, 'game', 'index.html'))) {
    fail('game/index.html was not copied; refusing to write a dossier for a game with no page');
  }

  const dossier = buildDossier(outputDir, { ...CAPS, screenshots: { ...CAPS.screenshots } });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`wrote dossier.json (${dossier.byteLength} bytes) to ${outputDir}`);
}

main();
