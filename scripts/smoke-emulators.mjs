// End-to-end smoke test against the Firebase emulators: login, seed demo data through
// the admin UI, recompute standings, then check every public + admin route with data at
// 360/768/1280 px (axe-core serious/critical, horizontal overflow, console errors).
// Needs `npm run emulators` + `npm run dev:emulators` running and, installed on demand,
// `npm install --no-save playwright@1.66.0 axe-core@4.14.1`.
// Writes ONLY to the local emulators (demo edition 2026): never point it at real Firebase.
/* global document, window, getComputedStyle, axe */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const HELP = `smoke-emulators.mjs: prova il sito e la console con gli emulatori Firebase

Scopo
  Si collega al sito locale collegato agli emulatori (npm run dev:emulators), crea un
  utente finto nell'emulatore Auth (smoke@example.com), entra nella console, lancia il
  seed dei dati di prova dall'interfaccia e controlla tutte le pagine pubbliche e della
  console a 360, 768 e 1280 px con i dati caricati: axe-core (WCAG 2.0/2.1 A e AA),
  scorrimento orizzontale, errori in console e flusso di ricalcolo classifiche.
  Scrive SOLO nell'emulatore (edizione demo 2026): non usarlo con un sito collegato a
  Firebase vero.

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
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const WIDTHS = [360, 768, 1280];
const ROUTES = [
  '/', '/schedule', '/overall', '/organizers',
  '/sports/sp-futsal', '/sports/sp-volleyball', '/sports/sp-basket', '/sports/sp-beach',
  '/admin', '/admin/edition', '/admin/sports', '/admin/sections',
  '/admin/matches', '/admin/draw', '/admin/standings', '/admin/audit',
];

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
  return { ok: res.ok, message: json?.error?.message };
}

async function ensureEmulatorUser() {
  const signUp = await authCall('signUp', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  if (signUp.ok) return;
  if (signUp.message !== 'EMAIL_EXISTS') {
    throw new Error(`emulatore Auth, creazione utente: ${signUp.message ?? 'errore sconosciuto'}`);
  }
  const signIn = await authCall('signInWithPassword', { email: EMAIL, password: PASSWORD, returnSecureToken: true });
  if (!signIn.ok) {
    throw new Error('utente di prova già presente nell\'emulatore con un\'altra password: riavvia gli emulatori');
  }
}

// Browser-side helper passed to page.evaluate(): reports visible content clipped outside
// the window (left or right) or outside an ancestor with overflow hidden/clip. Scroll
// containers are fine by design; images with alt="" are decorative, not content.
function clippedContent() {
  const shows = (el) => (el.tagName === 'IMG' && (el.getAttribute('alt') ?? '').trim() !== '')
    || ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)
    || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const limitRight = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return Infinity;
      if (o !== 'visible') return Math.min(window.innerWidth, p.getBoundingClientRect().right);
    }
    return window.innerWidth;
  };
  const limitLeft = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll') return -Infinity;
      if (o !== 'visible') return Math.max(0, p.getBoundingClientRect().left);
    }
    return 0;
  };
  const label = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '');
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const box = el.getBoundingClientRect();
    if (box.width <= 0 || getComputedStyle(el).visibility === 'hidden' || !shows(el)) continue;
    if (box.left < window.innerWidth && box.right > limitRight(el) + 1) { bad.push(label(el)); continue; }
    if (box.right > 0 && box.left < limitLeft(el) - 1) bad.push(label(el));
    if (bad.length >= 3) break;
  }
  return bad;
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
  let tabErrors = [];
  page.on('pageerror', (e) => tabErrors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') tabErrors.push('console: ' + m.text()); });

  // 1. Login through the console form (keeps this authenticated page for every width).
  await page.goto(base + '/admin/login', { waitUntil: 'load' });
  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.click('button[type=submit]');
  await page.waitForURL('**/admin', { timeout: 30000 });
  console.log('login ok ->', page.url());

  // 2. Seed demo data through the console UI (emulator only).
  await page.goto(base + '/admin/seed', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Seed demo data', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor({ timeout: 10000 });
  await dialog.getByRole('button', { name: 'Seed demo data', exact: true }).click();
  await page.waitForFunction(() => /Seeded[\s\S]{0,40}sports/.test(document.body.innerText), null, { timeout: 120000 });
  console.log('seed ok');

  // 3. Manual standings recompute.
  await page.goto(base + '/admin/standings', { waitUntil: 'load' });
  await page.getByRole('button', { name: 'Recompute', exact: true }).click();
  await page.waitForFunction(() => document.body.innerText.includes('Standings recomputed from match results.'), null, { timeout: 30000 });
  console.log('ricalcolo classifiche ok');
  tabErrors = [];

  // 4. Every route at every width with the seeded data.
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
        TAGS,
      );
      const wide = await page.evaluate(clippedContent);
      const text = await page.evaluate(() => document.body.innerText);
      const overflow = wide.length > 0;
      console.log(`${path} @${width}: axe=${violations.length} overflow=${overflow ? wide.join(',') : 'no'} errori=${tabErrors.length} test=${text.length}${violations.length || overflow || tabErrors.length ? '  <-- PROBLEMA' : ''}`);
      for (const v of violations) fail(`${path} @${width} axe ${v.impact} ${v.id}: ${v.targets.join(' | ')}`);
      if (overflow) fail(`${path} @${width} overflow: ${wide.join(', ')}`);
      for (const e of tabErrors.slice(0, 3)) fail(`${path} @${width} ${e}`);
      if (width === 1280 && path === '/' && !text.includes('Cesenatico')) fail('/ non mostra la città del seed');
      if (width === 1280 && path === '/schedule' && !/Futsal|Group|ESN/.test(text)) fail('/schedule senza dati del seed');
      if (width === 1280 && path === '/admin/audit' && !/seed/i.test(text)) fail('/admin/audit senza la voce di seed');
      if (path.startsWith('/admin') && text.length < 200) fail(`${path} sembra vuota (testo=${text.length})`);
    }
  }
} catch (e) {
  fail(`interrotto: ${e instanceof Error ? e.message : String(e)}`);
  console.error('Controlla che `npm run emulators` e `npm run dev:emulators` siano accesi e riprova.');
} finally {
  if (browser) await browser.close();
}

console.log(problems === 0
  ? `\nOK: ${ROUTES.length} pagine × ${WIDTHS.length} larghezze, login, seed e ricalcolo senza problemi`
  : `\nFALLITO: ${problems} problemi`);
process.exit(problems === 0 ? 0 : 1);
