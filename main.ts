// main.ts — Starfall Salvage hand-in program (Node 22, standard library
// only). Copies game/ and screenshots/ from this repository into the output
// directory, then builds dossier.json there with buildDossier from
// vendor/makefun-game.ts. Deterministic: two runs write identical bytes.
// Any buildDossier failure (DossierError) is left to surface and exit
// non-zero; no partial dossier is written.

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTree(srcDir: string, destDir: string): void {
  const names = fs.readdirSync(srcDir).sort();
  for (const name of names) {
    const src = path.join(srcDir, name);
    const dest = path.join(destDir, name);
    const stat = fs.statSync(src);
    if (stat.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyTree(src, dest);
    } else if (stat.isFile()) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
    }
  }
}

function main(): void {
  const gameDir = path.join(repoRoot, "game");
  const shotsDir = path.join(repoRoot, "screenshots");

  if (!fs.existsSync(gameDir)) throw new Error("game/ directory not found in repository");
  if (!fs.existsSync(shotsDir)) throw new Error("screenshots/ directory not found in repository");

  fs.mkdirSync(outputDir, { recursive: true });
  copyTree(gameDir, path.join(outputDir, "game"));
  copyTree(shotsDir, path.join(outputDir, "screenshots"));

  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  fs.writeFileSync(path.join(outputDir, "dossier.json"), dossier);
}

main();
