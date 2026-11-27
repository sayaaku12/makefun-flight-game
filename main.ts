// SKYRING RUN — hand-in program (Node 22, standard library only).
// The game is plain static files under game/ (index.html plus ES modules,
// with three.js vendored as a local *.min.js) and three screenshots under
// screenshots/. This program copies both folders into the output directory
// (MAKEFUN_OUTPUT_DIR, or /output inside the grader) and writes
// dossier.json there with the vendored make.fun library, exactly the
// summary the judge reads.
//
// Outside the grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The same caps the gate scorer enforces: at most 4 screenshots of at most
// 256 KiB, at most 993 files / 48 MiB under game/, paths under 1000 bytes,
// and the dossier text capped at 160 KiB.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
console.log('wrote ' + join(out, 'dossier.json'));
