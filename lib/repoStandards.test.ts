import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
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

describe('controlli automatici (GitHub Actions)', () => {
  const FLUSSO = '.github/workflows/ci.yml';
  it('esiste il workflow di CI', () => expect(existsSync(RADICE + FLUSSO)).toBe(true));
  it('usa la versione di Node di .nvmrc e lancia i controlli', () => {
    const f = leggi(FLUSSO);
    expect(f).toContain('node-version-file: .nvmrc');
    for (const comando of ['npm ci', 'npm run lint', 'npm run typecheck', 'npm test', 'npm run build', 'firebase-tools']) {
      expect(f, comando).toContain(comando);
    }
  });
  it('non pubblica nulla e non usa segreti', () => {
    const f = leggi(FLUSSO);
    expect(f).not.toMatch(/firebase deploy|firebase-tools@\S+ deploy|secrets\./);
  });
});

describe('file standard del repository', () => {
  it('esistono SECURITY.md, CONTRIBUTING.md e .editorconfig', () => {
    for (const f of ['SECURITY.md', 'CONTRIBUTING.md', '.editorconfig']) expect(existsSync(RADICE + f), f).toBe(true);
  });
  it('i documenti nuovi non contengono indirizzi email', () => {
    for (const f of ['SECURITY.md', 'CONTRIBUTING.md']) {
      expect(existsSync(RADICE + f), `${f} manca`).toBe(true);
      expect(leggi(f), f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    }
  });
  it('.impeccable/ (strumento personale) è ignorato da git', () => {
    expect(leggi('.gitignore')).toMatch(/^\.impeccable\/$/m);
  });
});

describe('documenti', () => {
  it('i file citati nei documenti esistono (nessun rimando a file spostati o cancellati)', () => {
    const documenti = ['README.md', 'RULES.md', 'CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'docs/ARCHITECTURE.md', 'docs/FEATURES.md'];
    const mancanti: string[] = [];
    for (const doc of documenti) {
      // `_shared` è generato da sync-shared.mjs e non è in git: non si controlla.
      for (const m of leggi(doc).matchAll(/(?<![\w/.-])(?:lib|components|types|functions)\/[\w./-]+\.(?:ts|tsx|mjs|css)\b/g)) {
        if (m[0].includes('_shared')) continue;
        if (!existsSync(RADICE + m[0])) mancanti.push(`${doc} → ${m[0]}`);
      }
    }
    expect(mancanti).toEqual([]);
  });
});
