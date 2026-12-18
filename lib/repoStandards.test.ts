import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Standards every review expects: one Node version, base repo files, a safe template configuration.
// No network, no writes.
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
    for (const comando of ['npm ci', 'npm run lint', 'npm run typecheck', 'npm test', 'npm run build', 'npm test --prefix functions', 'firebase-tools']) {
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
  it('.env.local e le chiavi di servizio restano ignorati da git', () => {
    const g = leggi('.gitignore');
    expect(g).toMatch(/^\.env\*$/m);
    expect(g).toMatch(/^\*-firebase-adminsdk-\*\.json$/m);
  });
});

describe('configurazione da template', () => {
  it('.firebaserc usa il progetto finto demo-neg, non un progetto reale', () => {
    const rc = JSON.parse(leggi('.firebaserc')) as { projects?: { default?: string } };
    expect(rc.projects?.default).toBe('demo-neg');
  });
  it('il README principale è in inglese e spiega come usare il template', () => {
    const r = leggi('README.md');
    expect(r).toContain('Use this template');
    expect(existsSync(RADICE + 'README.it.md')).toBe(true);
  });
  it('i documenti non rimandano al vecchio progetto o a dati interni', () => {
    for (const f of ['README.md', 'README.it.md', 'CLAUDE.md', 'AGENTS.md', 'CONTRIBUTING.md', 'SECURITY.md', 'RULES.md', 'docs/ARCHITECTURE.md', 'docs/FEATURES.md', 'docs/QUALITY.md']) {
      expect(leggi(f), f).not.toMatch(/neg-app-test|Cesenatico|audit\.md|docs\/superpowers|scripts\/neg2026/);
    }
  });
});

describe('documenti', () => {
  it('i file citati nei documenti esistono (nessun rimando a file spostati o cancellati)', () => {
    const documenti = [
      'README.md', 'README.it.md', 'RULES.md', 'CLAUDE.md', 'AGENTS.md',
      'CONTRIBUTING.md', 'SECURITY.md', 'docs/ARCHITECTURE.md', 'docs/FEATURES.md', 'docs/QUALITY.md',
    ];
    const mancanti: string[] = [];
    for (const doc of documenti) {
      // `_shared` è generato da sync-shared.mjs e non è in git: non si controlla.
      for (const m of leggi(doc).matchAll(/(?<![\w/.-])(?:app|scripts|public|lib|components|types|functions)\/[\w./-]+\.(?:ts|tsx|mjs|css|md|txt|json)\b/g)) {
        if (m[0].includes('_shared')) continue;
        if (!existsSync(RADICE + m[0])) mancanti.push(`${doc} → ${m[0]}`);
      }
    }
    expect(mancanti).toEqual([]);
  });
});
