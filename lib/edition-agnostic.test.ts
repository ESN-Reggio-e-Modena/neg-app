import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Il sito deve restare riutilizzabile ogni anno: città, sponsor e PDF di un'edizione
// stanno nell'edizione (Firestore), non nei componenti. Fanno eccezione i dati di prova
// (app/admin/seed) e i test, che parlano apertamente del 2026.
const RADICE = fileURLToPath(new URL('..', import.meta.url));
const CARTELLE = ['app', 'components', 'lib', 'types', 'functions/src'];
const VIETATI = [/Cesenatico/i, /NEG 2026/, /esncesenatico/i];

function* file(dir: string): Generator<string> {
  for (const nome of readdirSync(dir)) {
    if (nome === 'node_modules' || nome === '_shared') continue;
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) yield* file(p);
    else if (/\.(ts|tsx|css)$/.test(nome)) yield p;
  }
}

describe('nessun dato di una singola edizione nel codice', () => {
  const sorgenti = CARTELLE.flatMap((c) => [...file(join(RADICE, c))])
    .filter((p) => !p.includes(join('app', 'admin', 'seed')) && !/\.test\.tsx?$/.test(p));

  it('trova i file da controllare', () => expect(sorgenti.length).toBeGreaterThan(50));

  it.each(VIETATI.map((r) => [String(r), r] as const))('niente %s', (_nome, regola) => {
    const trovati = sorgenti.filter((p) => regola.test(readFileSync(p, 'utf8'))).map((p) => p.replace(RADICE, ''));
    expect(trovati).toEqual([]);
  });
});
