import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Standard del repository che una revisione si aspetta: una sola versione di Node e i file di base presenti.
// Nessuna rete e nessuna scrittura.
const RADICE = fileURLToPath(new URL('..', import.meta.url));
const leggi = (p: string) => readFileSync(RADICE + p, 'utf8');
type Pacchetto = { engines?: { node?: string }; devDependencies?: Record<string, string> };
const json = (p: string) => JSON.parse(leggi(p)) as Pacchetto;

describe('versione di Node', () => {
  it('.nvmrc dice 22', () => expect(leggi('.nvmrc').trim()).toBe('22'));
  it('package.json: engines.node è >=22', () => expect(json('package.json').engines?.node).toBe('>=22'));
  it('le Functions richiedono node 22', () => expect(json('functions/package.json').engines?.node).toBe('22'));
  it('@types/node è della serie 22', () => expect(json('package.json').devDependencies?.['@types/node']).toMatch(/^\^22\./));
});
