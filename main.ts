// Emberfall Tactics — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json there with the kit's buildDossier, so the dossier
// always describes exactly the files handed in. Running it twice over
// the same repository writes the same bytes: the output directory's
// contents are cleared first, never the directory itself.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from the competition kit: dossier text, screenshots, game size.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function clearContents(dir: string): void {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    try {
      chmodSync(path, 0o755);
    } catch {
      // A read-only copy from an earlier run; rmSync force handles it.
    }
    rmSync(path, { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): void {
  cpSync(from, to, { recursive: true, dereference: false });
  // Make the copies writable so a later run can clear them again.
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      try {
        chmodSync(path, entry.isDirectory() ? 0o755 : 0o644);
      } catch {
        // Permissions are a courtesy for the next run, not a requirement.
      }
      if (entry.isDirectory()) walk(path);
    }
  };
  walk(to);
}

mkdirSync(outDir, { recursive: true });
clearContents(outDir);
copyTree(join(repoDir, 'game'), join(outDir, 'game'));
if (existsSync(join(repoDir, 'screenshots'))) {
  copyTree(join(repoDir, 'screenshots'), join(outDir, 'screenshots'));
} else {
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
}
writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
console.log('Emberfall Tactics handed in: game/, screenshots/ and dossier.json written.');
