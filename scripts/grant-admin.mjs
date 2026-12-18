#!/usr/bin/env node
// Grants or revokes the `admin` custom claim used by firestore.rules.
// For a real project it uses Application Default Credentials; for --emulator it calls
// the local Auth emulator REST API. Never stores or prints a key.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const HELP = `grant-admin.mjs: grants the admin custom claim that firestore.rules requires for writes

Scopo
  Imposta il custom claim Firebase Auth {"admin": true} su un account organizzatore.
  Senza questo claim un utente collegato può leggere il sito ma non scrivere dati.
  Con --revoke lo toglie. Il claim viaggia nell'ID token: dopo averlo concesso o
  tolto, l'account deve uscire e rientrare. Togliere il claim ferma i prossimi
  accessi; un token già emesso resta valido fino alla scadenza (circa un'ora).
  Per un blocco immediato disattiva l'account in Firebase Auth.

Credenziali
  Progetto vero: usa Application Default Credentials, mai una chiave nel repository:
    gcloud auth application-default login
  oppure la variabile GOOGLE_APPLICATION_CREDENTIALS che punta a un file di
  servizio tenuto fuori dal progetto.
  Emulatore: con --emulator parla con l'emulatore Auth locale (127.0.0.1:9099,
  oppure FIREBASE_AUTH_EMULATOR_HOST) senza credenziali. Crea prima l'utente dal
  pannello degli emulatori (http://127.0.0.1:4000 → Authentication → Add user).

Uso
  npm run admin:grant -- <email> [--project <id>] [--revoke] [--emulator]
  node scripts/grant-admin.mjs <email> [--project <id>] [--revoke] [--emulator] [--help]

  --project   progetto Firebase; se manca usa il default di .firebaserc
              (con --emulator usa sempre demo-neg, il progetto degli emulatori).
              Il progetto finto demo-neg è ammesso solo con --emulator.
  --revoke    toglie il claim invece di concederlo.
  --emulator  usa l'emulatore Auth locale (solo sviluppo, dati finti).

Esempio
  npm run admin:grant -- organiser@example.org --project my-firebase-project
  npm run admin:grant -- demo@example.org --emulator

Esce con codice 0 se il claim è stato aggiornato, 1 altrimenti.
`;

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(HELP);
  process.exit(0);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

let email = '';
let project = '';
let projectGiven = false;
let revoke = false;
let emulator = false;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--revoke') revoke = true;
  else if (arg === '--emulator') emulator = true;
  else if (arg === '--project') {
    const value = args[++i];
    if (!value || value.startsWith('-')) fail('Manca il valore per --project.\nUsa --help per le istruzioni.');
    project = value;
    projectGiven = true;
  } else if (arg === '--email') {
    const value = args[++i];
    if (!value || value.startsWith('-')) fail('Manca il valore per --email.\nUsa --help per le istruzioni.');
    email = value;
  } else if (arg.startsWith('-')) fail(`Opzione non riconosciuta: ${arg}\nUsa --help per le istruzioni.`);
  else if (!email) email = arg;
  else fail(`Argomento inatteso: ${arg}\nUsa --help per le istruzioni.`);
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  fail('Manca un indirizzo email valido.\nUsa --help per le istruzioni.');
}

// The emulator scripts (package.json: emulators / dev:emulators) always use the
// fake project demo-neg. Do not follow .firebaserc here: after the template user
// points it at a real Firebase project, emulator accounts still live under demo-neg.
if (emulator && !projectGiven) {
  project = 'demo-neg';
} else if (!projectGiven) {
  try {
    const rc = JSON.parse(readFileSync(fileURLToPath(new URL('../.firebaserc', import.meta.url)), 'utf8'));
    project = rc?.projects?.default ?? '';
  } catch {
    project = '';
  }
}
if (!project) fail('Manca il progetto Firebase: passa --project <id> o imposta il default in .firebaserc.');
if (project === 'demo-neg' && !emulator) {
  fail('Il progetto di esempio demo-neg non è un progetto Firebase vero: passa --project <id> oppure usa --emulator.');
}

async function grantWithEmulator() {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
  const base = host.startsWith('http') ? host : `http://${host}`;
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer owner' };
  async function call(path, body) {
    let res;
    try {
      res = await fetch(`${base}/identitytoolkit.googleapis.com/v1/projects/${project}/accounts:${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
    } catch {
      throw new Error(`emulatore Auth non raggiungibile su ${base}: avvia \`npm run emulators\``);
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error?.message ?? `HTTP ${res.status}`);
    return json;
  }
  const lookup = await call('lookup', { email: [email] });
  const user = lookup?.users?.[0];
  if (!user?.localId) {
    throw new Error(`utente ${email} non trovato nell'emulatore: crealo prima dal pannello (Authentication → Add user)`);
  }
  await call('update', {
    localId: user.localId,
    customAttributes: JSON.stringify(revoke ? {} : { admin: true }),
  });
  return user.localId;
}

try {
  let uid;
  if (emulator) {
    uid = await grantWithEmulator();
  } else {
    const app = initializeApp({ credential: applicationDefault(), projectId: project });
    const auth = getAuth(app);
    const user = await auth.getUserByEmail(email);
    await auth.setCustomUserClaims(user.uid, revoke ? null : { admin: true });
    if (revoke) await auth.revokeRefreshTokens(user.uid);
    uid = user.uid;
  }
  console.log(
    revoke
      ? `Ruolo admin tolto a ${email} (uid ${uid}) nel progetto ${project}. Fai uscire e rientrare l'account.`
      : `Ruolo admin concesso a ${email} (uid ${uid}) nel progetto ${project}. Fai uscire e rientrare l'account.`,
  );
} catch (e) {
  const code = e && typeof e === 'object' && 'code' in e ? ` [${e.code}]` : '';
  fail(`Impossibile aggiornare il claim per ${email} nel progetto ${project}: ${e instanceof Error ? e.message : String(e)}${code}`);
}
