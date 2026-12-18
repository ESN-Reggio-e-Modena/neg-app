import { afterAll, beforeAll, describe, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { addDoc, collection, deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

// Firestore rules test against the emulator (needs Java and the Firebase CLI):
//   npm run test:rules
// Not part of `npm test`; runs on GitHub too (see .github/workflows/ci.yml).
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
const utente = () => env.authenticatedContext('utente-di-prova').firestore();
const admin = () => env.authenticatedContext('admin-di-prova', { admin: true }).firestore();

describe('firestore.rules (emulatore)', () => {
  it('anonimo legge editions e matches', async () => {
    await assertSucceeds(getDoc(doc(anonimo(), 'editions/e1')));
    await assertSucceeds(getDoc(doc(anonimo(), 'matches/m1')));
  });

  it('anonimo non scrive in matches', async () => {
    await assertFails(setDoc(doc(anonimo(), 'matches/m2'), { editionId: 'e1' }));
    await assertFails(deleteDoc(doc(anonimo(), 'matches/m1')));
  });

  it('utente autenticato senza ruolo admin non scrive in matches', async () => {
    await assertFails(setDoc(doc(utente(), 'matches/m3'), { editionId: 'e1' }));
    await assertFails(deleteDoc(doc(utente(), 'matches/m1')));
  });

  it('admin con custom claim scrive in matches', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'matches/m3'), { editionId: 'e1' }));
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
