import { afterAll, beforeAll, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// Prova delle regole contro l'emulatore di Firestore (serve Java e la Firebase CLI):
//   npm run test:rules
// Non fa parte di `npm test`; gira su GitHub (vedi .github/workflows/ci.yml).
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-neg-rules',
    firestore: { rules: readFileSync(fileURLToPath(new URL('../../firestore.rules', import.meta.url)), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'editions/e1'), { year: 2027 });
    await setDoc(doc(ctx.firestore(), 'matches/m1'), { editionId: 'e1' });
    await setDoc(doc(ctx.firestore(), 'auditLog/a1'), { action: 'create' });
  });
});
afterAll(async () => { await env.cleanup(); });

const anonimo = () => env.unauthenticatedContext().firestore();
const organizzatore = () => env.authenticatedContext('organizzatore-di-prova').firestore();

describe('firestore.rules (emulatore)', () => {
  it('anonimo legge editions e matches', async () => {
    await assertSucceeds(getDoc(doc(anonimo(), 'editions/e1')));
    await assertSucceeds(getDoc(doc(anonimo(), 'matches/m1')));
  });

  it('anonimo non scrive in matches', async () => {
    await assertFails(setDoc(doc(anonimo(), 'matches/m2'), { editionId: 'e1' }));
    await assertFails(deleteDoc(doc(anonimo(), 'matches/m1')));
  });

  it('utente autenticato scrive in matches', async () => {
    await assertSucceeds(setDoc(doc(organizzatore(), 'matches/m3'), { editionId: 'e1' }));
  });

  it('auditLog: anonimo non legge', async () => {
    await assertFails(getDoc(doc(anonimo(), 'auditLog/a1')));
  });

  it('auditLog: autenticato legge e crea', async () => {
    await assertSucceeds(getDoc(doc(organizzatore(), 'auditLog/a1')));
    await assertSucceeds(addDoc(collection(organizzatore(), 'auditLog'), { action: 'update' }));
  });

  it('auditLog: nessuno aggiorna o cancella', async () => {
    await assertFails(updateDoc(doc(organizzatore(), 'auditLog/a1'), { action: 'x' }));
    await assertFails(deleteDoc(doc(organizzatore(), 'auditLog/a1')));
  });
});
