import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The site must stay reusable every year: city, sponsors and PDFs of one edition
// live in the edition document (Firestore), not in components. The demo seed is
// fictional too, so it is checked like the rest. Tests may name old values when
// guarding against regressions.
const RADICE = fileURLToPath(new URL('..', import.meta.url));
const CARTELLE = ['app', 'components', 'lib', 'types', 'functions/src'];
const VIETATI = [/Cesenatico/i, /NEG 2026/, /esncesenatico/i, /neg-app-test/i];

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
    .filter((p) => !/\.test\.tsx?$/.test(p));

  it('trova i file da controllare', () => expect(sorgenti.length).toBeGreaterThan(50));

  it.each(VIETATI.map((r) => [String(r), r] as const))('niente %s', (_nome, regola) => {
    const trovati = sorgenti.filter((p) => regola.test(readFileSync(p, 'utf8'))).map((p) => p.replace(RADICE, ''));
    expect(trovati).toEqual([]);
  });
});
