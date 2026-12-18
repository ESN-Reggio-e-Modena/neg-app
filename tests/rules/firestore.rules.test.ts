import { afterAll, beforeAll, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// Firestore rules test against the emulator (needs Java and the Firebase CLI):
//   npm run test:rules
// Not part of `npm test`; runs on GitHub too (see .github/workflows/ci.yml).
let env: RulesTestEnvironment;

const COLLEZIONI = ['editions', 'settings', 'sports', 'sections', 'matches', 'standings', 'draws'] as const;
const DOCUMENTO: Record<(typeof COLLEZIONI)[number], string> = {
  editions: 'editions/e1',
  settings: 'settings/current',
  sports: 'sports/s1',
  sections: 'sections/sec1',
  matches: 'matches/m1',
  standings: 'standings/e1',
  draws: 'draws/e1',
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-neg-rules',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    for (const path of Object.values(DOCUMENTO)) {
      await setDoc(doc(ctx.firestore(), path), { seed: true });
    }
    await setDoc(doc(ctx.firestore(), 'auditLog/a1'), { action: 'create' });
  });
});
afterAll(async () => { await env.cleanup(); });

const anonimo = () => env.unauthenticatedContext().firestore();
const utente = () => env.authenticatedContext('utente-di-prova').firestore();
const admin = () => env.authenticatedContext('admin-di-prova', { admin: true }).firestore();

describe('firestore.rules (emulatore)', () => {
  it('anonimo legge tutte le collezioni pubbliche', async () => {
    for (const path of Object.values(DOCUMENTO)) {
      await assertSucceeds(getDoc(doc(anonimo(), path)));
    }
  });

  it('anonimo non scrive in nessuna collezione pubblica', async () => {
    for (const nome of COLLEZIONI) {
      await assertFails(setDoc(doc(anonimo(), `${nome}/anon-write`), { editionId: 'e1' }));
      await assertFails(updateDoc(doc(anonimo(), DOCUMENTO[nome]), { updated: true }));
      await assertFails(deleteDoc(doc(anonimo(), DOCUMENTO[nome])));
    }
  });

  it('utente autenticato senza ruolo admin non scrive in nessuna collezione pubblica', async () => {
    for (const nome of COLLEZIONI) {
      await assertFails(setDoc(doc(utente(), `${nome}/user-write`), { editionId: 'e1' }));
      await assertFails(updateDoc(doc(utente(), DOCUMENTO[nome]), { updated: true }));
      await assertFails(deleteDoc(doc(utente(), DOCUMENTO[nome])));
    }
  });

  it('admin con custom claim scrive in tutte le collezioni pubbliche', async () => {
    for (const nome of COLLEZIONI) {
      const nuovo = `${nome}/admin-write`;
      await assertSucceeds(setDoc(doc(admin(), nuovo), { editionId: 'e1' }));
      await assertSucceeds(updateDoc(doc(admin(), DOCUMENTO[nome]), { updated: true }));
      await assertSucceeds(deleteDoc(doc(admin(), nuovo)));
    }
  });

  it('auditLog: anonimo e utente senza ruolo non leggono né creano', async () => {
    await assertFails(getDoc(doc(anonimo(), 'auditLog/a1')));
    await assertFails(getDoc(doc(utente(), 'auditLog/a1')));
    await assertFails(addDoc(collection(utente(), 'auditLog'), { action: 'update' }));
  });

  it('auditLog: admin legge e crea', async () => {
    await assertSucceeds(getDoc(doc(admin(), 'auditLog/a1')));
    await assertSucceeds(addDoc(collection(admin(), 'auditLog'), { action: 'update' }));
  });

  it('auditLog: nessuno aggiorna o cancella', async () => {
    await assertFails(updateDoc(doc(admin(), 'auditLog/a1'), { action: 'x' }));
    await assertFails(deleteDoc(doc(admin(), 'auditLog/a1')));
  });
});
