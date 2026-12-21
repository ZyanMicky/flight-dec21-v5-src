// WYVERNFORGE hand-in program, authored for best-flight-game-20261220-1200.
//
// The game: a wooden mail-plane sprouts two living dragon wings and forges
// them, stage by stage (stub -> sprout -> membrane -> wyvern ->
// stormforged), by catching lightning inside 12 storm cells. Folding the
// wings threads canyon gaps a full span cannot enter; spreading them rides
// 14 thermals; 18 chained missions demand each wing state on purpose,
// across 56 rings, 20 isles, 9 rescues and 6 runways.
//
// This program copies game/ and screenshots/ from beside itself into the
// output directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside
// it) and writes dossier.json with the kit's buildDossier, byte for byte
// reproducible across the grader's two runs. Nothing is written beside
// this script, and no network, clock or randomness is consulted.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const TITLE =
  'WYVERNFORGE — grow 2 living dragon wings through 5 stages by catching 12 storm bolts: ' +
  '18 missions, 56 rings, 20 isles, 14 thermals, 9 rescues, 6 runways, fold-to-thread canyons';

// Authored exhibition ladder: the five wing stages with the bolt price of
// each, printed so the hand-in log itself documents the hook's arc.
const WING_LADDER: ReadonlyArray<readonly [string, number, string]> = [
  ['STUB', 0, 'bare spars, barely a wing at all'],
  ['SPROUT', 2, 'green shoots unfurl, first weak beats'],
  ['MEMBRANE', 5, 'translucent membrane catches thermals'],
  ['WYVERN', 8, 'clawed wyvern wings, full living span'],
  ['STORMFORGED', 12, 'petrified lightning veins, storm-immune'],
];

function printLadder(): void {
  console.log(TITLE);
  for (const [stage, bolts, blurb] of WING_LADDER) {
    console.log(`  ${stage.padEnd(12)} ${String(bolts).padStart(2)} bolts  ${blurb}`);
  }
}

function handIn(): void {
  const root = dirname(fileURLToPath(import.meta.url));
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const gameDir = join(root, 'game');
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing beside main.ts');
  }
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shots.length}`);
  }
  mkdirSync(out, { recursive: true });
  cpSync(gameDir, join(out, 'game'), { recursive: true });
  cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });
  const dossier = buildDossier(out, {
    text_max_bytes: Math.floor(1.5 * 1024 * 1024),
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`handed in: game/ + ${shots.length} screenshots + dossier.json (${dossier.length} bytes)`);
}

printLadder();
handIn();
