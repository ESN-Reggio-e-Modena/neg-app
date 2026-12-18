// End-to-end smoke test against the Firebase emulators: login, seed demo data through
// the admin UI, recompute standings, then check every public + admin route with data at
// 360/768/1280 px (axe-core serious/critical, clipped content, console errors).
// Needs `npm run emulators` + `npm run dev:emulators` running and, installed on demand,
// `npm install --no-save playwright@1.66.0 axe-core@4.14.1`.
// Refuses to seed unless the browser is really talking to the local emulators
// (127.0.0.1:9099 auth and 127.0.0.1:8080 Firestore): it never writes to real Firebase.
/* global document, axe */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { AXE_TAGS, clippedContent } from './browser-checks.mjs';

const HELP = `smoke-emulators.mjs: prova il sito e la console con gli emulatori Firebase

Scopo
  Si collega al sito locale collegato agli emulatori (npm run dev:emulators), crea un
  utente finto nell'emulatore Auth (smoke@example.com), entra nella console, lancia il
  seed dei dati di prova dall'interfaccia e controlla 16 route (tutte le pagine pubbliche
  e la console; login e seed fanno parte del flusso) a 360, 768 e 1280 px con i dati
  caricati: axe-core (WCAG 2.0/2.1 A e AA), contenuto oltre i bordi, errori in console e
  ricalcolo classifiche. Prima di scrivere verifica che il sito stia davvero usando gli
  emulatori (richieste verso 127.0.0.1:9099 e 127.0.0.1:8080): altrimenti si ferma senza
  toccare nulla. Scrive SOLO nell'emulatore (edizione demo "demo").

Uso
  In un terminale: npm run emulators
  In un altro:     npm run dev:emulators
  Poi:             npm install --no-save playwright@1.66.0 axe-core@4.14.1
                   node scripts/smoke-emulators.mjs [--help]

  SMOKE_BASE_URL=http://localhost:3001 per un'altra porta (solo localhost).
  In locale usa Google Chrome; se c'è la variabile CI usa il Chromium di Playwright.
  Esce con codice 0 se tutti i controlli passano, 1 altrimenti.
`;

if (process.argv.includes('--help')) {
  console.log(HELP);
  process.exit(0);
}

const base = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) {
  console.error('SMOKE_BASE_URL deve puntare a localhost: gli emulatori sono locali.');
  process.exit(1);
}

const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const EMAIL = 'smoke@example.com';
const PASSWORD = 'smoke-pass-123';
const WIDTHS = [360, 768, 1280];
const ROUTES = [
  '/', '/schedule', '/overall', '/organizers',
  '/sports/sp-futsal', '/sports/sp-volleyball', '/sports/sp-basket', '/sports/sp-beach',
  '/admin', '/admin/edition', '/admin/sports', '/admin/sections',
  '/admin/matches', '/admin/draw', '/admin/standings', '/admin/audit',
];
const SPORT_NAMES = {
  '/sports/sp-futsal': 'Futsal 5v5',
  '/sports/sp-volleyball': 'Volleyball 6v6',
  '/sports/sp-basket': 'Street Basket 3v3',
  '/sports/sp-beach': 'Beach Volley 3v3',
};

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.error('Manca playwright: lancia npm install --no-save playwright@1.66.0 axe-core@4.14.1');
  process.exit(1);
}
let axeSource;
try {
  axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  console.error('Manca axe-core: lancia npm install --no-save playwright@1.66.0 axe-core@4.14.1');
  process.exit(1);
}

async function authCall(path, body) {
  let res;
  try {
    res = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:${path}?key=fake-api-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('emulatore Auth non raggiungibile su 127.0.0.1:9099: avvia `npm run emulators`');
  }
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, message: json?.error?.message, json };
}

// The Firestore rules require the `admin` custom claim for writes. The Auth
// emulator accepts admin operations with the `Authorization: Bearer owner` header.
async function grantAdminClaim(uid) {
  let res;
  try {
    res = await fetch(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/demo-neg/accounts:update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify({ admin: true }) }),
    });
  } catch {
    throw new Error('emulatore Auth non raggiungibile su 127.0.0.1:9099: avvia `npm run emulators`');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`emulatore Auth, ruolo admin: ${json?.error?.message ?? res.status}`);
}

async function ensureEmulatorUser() {
  const signUp = await authCall('signUp', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  if (signUp.ok) {
    await grantAdminClaim(signUp.json?.localId);
    return;
  }
  if (signUp.message !== 'EMAIL_EXISTS') {
    throw new Error(`emulatore Auth, creazione utente: ${signUp.message ?? 'errore sconosciuto'}`);
  }
  const signIn = await authCall('signInWithPassword', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  if (!signIn.ok) {
    throw new Error('utente di prova già presente nell\'emulatore con un\'altra password: riavvia gli emulatori');
  }
  await grantAdminClaim(signIn.json?.localId);
}

let problems = 0;
const fail = (msg) => { problems++; console.log('  ! ' + msg); };
let browser;

try {
  const site = await fetch(base + '/admin/login', { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!site?.ok) throw new Error(`sito non raggiungibile su ${base}: avvia \`npm run dev:emulators\``);
  await ensureEmulatorUser();
  console.log('utente di prova pronto:', EMAIL);

  browser = await playwright.chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const hosts = new Set();
  page.on('request', (req) => {
    try { hosts.add(new URL(req.url()).host); } catch { /* data: or malformed URL */ }
  });
  let tabErrors = [];
  page.on('pageerror', (e) => tabErrors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') tabErrors.push('console: ' + m.text()); });
  const reportErrors = (step) => {
    for (const e of tabErrors.splice(0).slice(0, 3)) fail(`${step}: ${e}`);
  };

  // 1. Login through the console form (keeps this authenticated page for every width).
  await page.goto(base + '/admin/login', { waitUntil: 'load' });
  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.click('button[type=submit]');
  await page.waitForURL('**/admin', { timeout: 30000 });
  console.log('login ok ->', page.url());

  // 2. Go to the seed page, but refuse to write unless the browser is really talking to the
  // local Firebase emulators (protects a dev server mistakenly connected to real Firebase).
  await page.goto(base + '/admin/seed', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Seed demo data', exact: true }).waitFor({ timeout: 10000 });
  await page.waitForTimeout(500);
  if (!hosts.has('127.0.0.1:9099') || !hosts.has('127.0.0.1:8080')) {
    throw new Error('il sito non risulta collegato agli emulatori Firebase (attese richieste verso 127.0.0.1:9099 e 127.0.0.1:8080): usa `npm run dev:emulators`. Nessun dato è stato scritto.');
  }
  reportErrors('login');
  console.log('collegamento agli emulatori verificato');

  // 3. Seed demo data through the console UI (emulator only).
  await page.getByRole('button', { name: 'Seed demo data', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ timeout: 10000 });
  await dialog.getByRole('button', { name: 'Seed demo data', exact: true }).click();
  await page.waitForFunction(() => /Seeded[\s\S]{0,40}sports/.test(document.body.innerText), null, { timeout: 120000 });
  reportErrors('seed');
  console.log('seed ok');

  // 4. Manual standings recompute.
  await page.goto(base + '/admin/standings', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Recompute', exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Standings recomputed from match results.'), null, { timeout: 30000 });
  reportErrors('ricalcolo');
  console.log('ricalcolo classifiche ok');

  // 5. Every route at every width with the seeded data.
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    console.log(`\n== larghezza ${width} px ==`);
    for (const path of ROUTES) {
      tabErrors = [];
      const response = await page.goto(base + path, { waitUntil: 'load' });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
      if (path.startsWith('/admin') && page.url().includes('/admin/login')) fail(`${path}: rimandato al login`);
      if (!response || response.status() !== 200) fail(`${path}: HTTP ${response && response.status()}`);
      await page.evaluate(axeSource);
      const violations = await page.evaluate(
        (tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } }).then((r) => r.violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))),
        AXE_TAGS,
      );
      const wide = await page.evaluate(clippedContent);
      const text = await page.evaluate(() => document.body.innerText);
      const overflow = wide.length > 0;
      console.log(`${path} @${width}: axe=${violations.length} overflow=${overflow ? wide.join(',') : 'no'} errori=${tabErrors.length} test=${text.length}${violations.length || overflow || tabErrors.length ? '  <-- PROBLEMA' : ''}`);
      for (const v of violations) fail(`${path} @${width} axe ${v.impact} ${v.id}: ${v.targets.join(' | ')}`);
      if (overflow) fail(`${path} @${width} overflow: ${wide.join(', ')}`);
      for (const e of tabErrors.slice(0, 3)) fail(`${path} @${width} ${e}`);
      if (width === 1280) {
        if (path === '/' && !text.includes('Exampleville')) fail('/ non mostra la città del seed');
        if (path === '/schedule' && !text.includes('Futsal 5v5')) fail('/schedule senza dati del seed');
        if (path === '/overall' && (text.includes('No standings yet') || !text.includes('Points'))) fail('/overall senza classifiche del seed');
        if (path === '/organizers' && !text.includes('NEG Demo Organisers')) fail('/organizers senza organizzatori del seed');
        if (SPORT_NAMES[path] && !text.includes(SPORT_NAMES[path])) fail(`${path} non mostra ${SPORT_NAMES[path]}`);
        if (path === '/admin/audit' && !/seed/i.test(text)) fail('/admin/audit senza la voce di seed');
      }
      if (path.startsWith('/admin') && text.length < 200) fail(`${path} sembra vuota (testo=${text.length})`);
    }
  }

  // 6. Sport page Bracket tab at 360 px: its horizontally scrollable bracket must be
  // keyboard reachable (scrollable-region-focusable) and not clip content.
  await page.setViewportSize({ width: 360, height: 900 });
  tabErrors = [];
  await page.goto(base + '/sports/sp-futsal', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Bracket', exact: true }).click();
  await page.waitForTimeout(400);
  await page.evaluate(axeSource);
  const bracketViolations = await page.evaluate(
    (tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } }).then((r) => r.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))),
    AXE_TAGS,
  );
  const bracketWide = await page.evaluate(clippedContent);
  console.log(`/sports/sp-futsal [Bracket] @360: axe=${bracketViolations.length} overflow=${bracketWide.length ? bracketWide.join(',') : 'no'} errori=${tabErrors.length}`);
  for (const v of bracketViolations) fail(`/sports/sp-futsal [Bracket] @360 axe ${v.impact} ${v.id}: ${v.targets.join(' | ')}`);
  if (bracketWide.length) fail(`/sports/sp-futsal [Bracket] @360 overflow: ${bracketWide.join(', ')}`);
  for (const e of tabErrors.slice(0, 3)) fail(`/sports/sp-futsal [Bracket] @360 ${e}`);
} catch (e) {
  fail(`interrotto: ${e instanceof Error ? e.message : String(e)}`);
  if (!(e instanceof Error) || !/emulatori Firebase|sito non raggiungibile/.test(e.message)) {
    console.error('Controlla che `npm run emulators` e `npm run dev:emulators` siano accesi e riprova.');
  }
} finally {
  if (browser) await browser.close().catch(() => {});
}

console.log(problems === 0
  ? `\nOK: ${ROUTES.length} route × ${WIDTHS.length} larghezze, login, seed e ricalcolo senza problemi`
  : `\nFALLITO: ${problems} problemi`);
process.exit(problems === 0 ? 0 : 1);
