import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Controllo statico di firestore.rules: gli invarianti che non devono mai cambiare per sbaglio.
// Legge il file, non lo modifica e non usa né rete né emulatore (la prova con l'emulatore è in tests/rules/).
const REGOLE = readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8');

const PUBBLICHE = ['editions', 'settings', 'sports', 'sections', 'matches', 'standings', 'draws'];

/** Il testo del blocco `match /<nome>/{…} { … }`, parentesi graffe bilanciate. */
function blocco(regole: string, nome: string): string {
  const inizio = regole.search(new RegExp(`match\\s+/${nome}/\\{`));
  if (inizio < 0) return '';
  const apri = regole.indexOf('{', regole.indexOf('}', inizio));
  let livello = 0;
  for (let i = apri; i < regole.length; i++) {
    if (regole[i] === '{') livello++;
    if (regole[i] === '}' && --livello === 0) return regole.slice(apri, i + 1);
  }
  return '';
}

/** Elenco dei problemi trovati in un testo di regole (vuoto = tutto a posto). */
function problemi(regole: string): string[] {
  const out: string[] = [];
  if (/allow\s+[a-z,\s]*\b(write|create|update|delete)\b[^;]*:\s*if\s+true\s*;/.test(regole)) {
    out.push('una scrittura è aperta a tutti (if true)');
  }
  for (const nome of PUBBLICHE) {
    const b = blocco(regole, nome);
    if (!/allow\s+read\s*:\s*if\s+true\s*;/.test(b)) out.push(`${nome}: la lettura pubblica è sparita`);
    if (!/allow\s+write\s*:\s*if\s+isAdmin\(\)\s*;/.test(b)) out.push(`${nome}: la scrittura non è riservata a isAdmin()`);
    // Le regole si sommano (OR): un'altra `allow` di scrittura nella stessa collezione
    // deve comunque richiedere isAdmin(), altrimenti apre una scorciatoia.
    for (const m of b.matchAll(/allow\s+([^:;]+):\s*if\s+([^;]+);/g)) {
      const metodi = m[1].split(',').map((x) => x.trim());
      if (metodi.some((x) => ['write', 'create', 'update', 'delete'].includes(x)) && m[2].trim() !== 'isAdmin()') {
        out.push(`${nome}: una scrittura è concessa con una condizione diversa da isAdmin()`);
      }
    }
  }
  const audit = blocco(regole, 'auditLog');
  if (!/allow\s+update\s*:\s*if\s+false\s*;/.test(audit)) out.push('auditLog: gli aggiornamenti non sono vietati');
  if (!/allow\s+delete\s*:\s*if\s+false\s*;/.test(audit)) out.push('auditLog: le cancellazioni non sono vietate');
  // Le regole si sommano (OR): una sola `allow` in più che conceda write/update/delete rende il log modificabile,
  // e una `allow` di lettura/creazione in più deve comunque richiedere isAdmin().
  for (const m of audit.matchAll(/allow\s+([^:;]+):\s*if\s+([^;]+);/g)) {
    const metodi = m[1].split(',').map((x) => x.trim());
    const cond = m[2].trim();
    if (metodi.some((x) => ['write', 'update', 'delete'].includes(x)) && cond !== 'false') {
      out.push(`auditLog: ${metodi.join(', ')} concesso con una condizione diversa da false`);
    }
    if (metodi.some((x) => ['read', 'create', 'get', 'list'].includes(x)) && cond !== 'isAdmin()') {
      out.push(`auditLog: ${metodi.join(', ')} concesso con una condizione diversa da isAdmin()`);
    }
  }
  if (!/allow\s+read\s*:\s*if\s+isAdmin\(\)\s*;/.test(audit)) out.push('auditLog: la lettura non è riservata a isAdmin()');
  if (!/function\s+isAdmin\(\)\s*\{\s*return\s+request\.auth\s*!=\s*null\s*&&\s*request\.auth\.token\.admin\s*==\s*true\s*;/.test(regole)) {
    out.push('isAdmin() non richiede più il custom claim admin');
  }
  return out;
}

/** Copia delle regole con una sostituzione; si assicura che la modifica sia davvero avvenuta. */
function manomessa(da: string | RegExp, a: string): string {
  const testo = REGOLE.replace(da, a);
  expect(testo, 'la manomissione di prova non ha cambiato nulla').not.toBe(REGOLE);
  return testo;
}

describe('firestore.rules', () => {
  it('le regole vere rispettano tutti gli invarianti', () => {
    expect(problemi(REGOLE)).toEqual([]);
  });

  it('nessuna scrittura è aperta a tutti', () => {
    const p = problemi(manomessa('allow write: if isAdmin();', 'allow write: if true;'));
    expect(p).toContain('una scrittura è aperta a tutti (if true)');
  });

  it('il log di audit è immutabile', () => {
    expect(problemi(manomessa('allow update: if false;', 'allow update: if isAdmin();'))).toContain('auditLog: gli aggiornamenti non sono vietati');
    expect(problemi(manomessa('allow delete: if false;', 'allow delete: if isAdmin();'))).toContain('auditLog: le cancellazioni non sono vietate');
  });

  it('il log di audit non diventa modificabile con una regola in più', () => {
    for (const extra of ['allow write: if isAdmin();', 'allow update: if isAdmin();', 'allow delete, update: if true;']) {
      const p = problemi(manomessa('allow update: if false;', `allow update: if false;\n      ${extra}`));
      expect(p.some((x) => x.startsWith('auditLog:')), extra).toBe(true);
    }
  });

  it('il log di audit lo legge e lo crea solo l\'admin', () => {
    expect(problemi(manomessa(/allow read:\s+if isAdmin\(\);/, 'allow read: if true;'))).toContain('auditLog: la lettura non è riservata a isAdmin()');
    const conCreate = REGOLE.replace('allow create: if isAdmin();', 'allow create: if isAdmin();\n      allow create: if request.auth != null;');
    expect(conCreate).not.toBe(REGOLE);
    expect(problemi(conCreate)).toContain('auditLog: create concesso con una condizione diversa da isAdmin()');
  });

  it('le collezioni pubbliche: lettura libera e scrittura solo con isAdmin()', () => {
    const senzaLettura = manomessa(/(match \/editions\/\{editionId\} \{\s*allow read:) if true;/, '$1 if isAdmin();');
    expect(problemi(senzaLettura)).toContain('editions: la lettura pubblica è sparita');
  });

  it('una regola di scrittura in più in una collezione pubblica non aggira isAdmin()', () => {
    for (const nome of PUBBLICHE) {
      const conExtra = REGOLE.replace(
        new RegExp(`(match\\s+/${nome}/\\{[\\s\\S]*?allow write: if isAdmin\\(\\);)`),
        '$1\n      allow update: if request.auth != null;',
      );
      expect(conExtra, nome).not.toBe(REGOLE);
      expect(problemi(conExtra), nome).toContain(`${nome}: una scrittura è concessa con una condizione diversa da isAdmin()`);
    }
  });

  it('isAdmin() richiede l\'accesso e il custom claim admin', () => {
    expect(problemi(manomessa('return request.auth != null && request.auth.token.admin == true;', 'return request.auth != null;')))
      .toContain('isAdmin() non richiede più il custom claim admin');
    expect(problemi(manomessa('return request.auth != null && request.auth.token.admin == true;', 'return true;')))
      .toContain('isAdmin() non richiede più il custom claim admin');
  });
});
