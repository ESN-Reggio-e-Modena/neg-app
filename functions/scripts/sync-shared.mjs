// Copies the canonical pure engine from ../lib/scoring into src/_shared so the
// Firebase deploy bundle is self-contained. Run before tsc. Do not edit _shared.
import { cp, rm, mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HELP = `sync-shared.mjs: copia il motore di punteggio e i tipi nelle Cloud Functions

Scopo
  Copia lib/scoring/ (senza i file *.test.ts) in functions/src/_shared/, così le
  Cloud Functions calcolano le classifiche con lo stesso motore del sito.
  Copia anche types/index.ts come functions/src/_shared/domain.ts, così i tipi
  (Match, Sport, Section, Edition) hanno una sola fonte.
  _shared/ è una copia generata: non si modifica a mano e non è in git.

Uso
  node functions/scripts/sync-shared.mjs [--help]

  Cancella e riscrive functions/src/_shared/, senza chiedere conferma e senza
  scrivere altrove. Si può lanciare da qualunque cartella.

Quando
  Dopo ogni modifica a lib/scoring/. Lo fa anche "npm run build" dentro
  functions/ (prima di tsc).

Esempio
  node functions/scripts/sync-shared.mjs
  cd functions && npm run build
`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (args.length > 0) {
  console.error(`Opzione non riconosciuta: ${args.join(' ')}\nUsa --help per le istruzioni.`);
  process.exit(2);
}

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../lib/scoring');
const dest = resolve(here, '../src/_shared');
const types = resolve(here, '../../types/index.ts');
await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });
await cp(src, dest, { recursive: true, filter: (p) => !p.endsWith('.test.ts') });
await copyFile(types, resolve(dest, 'domain.ts'));
console.log('synced lib/scoring + types -> functions/src/_shared');
