// Emberfall Tactics entry builder.
// Run with Node 22.18+:  MAKEFUN_OUTPUT_DIR=out node main.ts
// Copies the static game and screenshots to the output directory, sanity-checks
// the deliverable, and writes dossier.json with the vendored make.fun library.
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const gameDir = join(root, "game");
const screenshotsDir = join(root, "screenshots");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const indexPath = join(gameDir, "index.html");

if (!existsSync(indexPath)) {
  throw new Error("game/index.html is missing");
}
if (!existsSync(screenshotsDir)) {
  throw new Error("screenshots/ is missing");
}
const html = readFileSync(indexPath, "utf8");
for (const required of ["Emberfall Tactics", "bfsRange", "forecast", "enemyPhase",
                        "keydown", "TURN ORDER", "Warlord Vex"]) {
  if (!html.includes(required)) {
    throw new Error(`game/index.html is missing expected feature marker: ${required}`);
  }
}
if (/https?:\/\//.test(html)) {
  throw new Error("game must play offline: external URL found in game/index.html");
}

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, "game"), { recursive: true });
cpSync(screenshotsDir, join(outDir, "screenshots"), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(outDir, "dossier.json"), buildDossier(outDir, caps));

console.log(
  `Emberfall Tactics ready: ${join(outDir, "game/index.html")} (${statSync(join(outDir, "game/index.html")).size} bytes), dossier.json (${statSync(join(outDir, "dossier.json")).size} bytes), offline, no network requests.`,
);
