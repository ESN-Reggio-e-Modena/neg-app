// Accessibility and layout check of the static export (out/). Needs `playwright` and `axe-core`
// (installed on demand with `npm install --no-save`, they are not in package.json).
// The functions passed to tab.evaluate() run in the browser, where these globals exist.
/* global document, window, getComputedStyle, requestAnimationFrame, axe */
import { access, readdir, readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = `a11y-check.mjs: controlla accessibilità e layout delle pagine pubbliche del sito

Scopo
  Apre in un browser le pagine pubbliche del sito statico (cartella out/) a 360, 768 e
  1280 px di larghezza. Per ogni pagina e larghezza lancia axe-core (regole WCAG 2.0 e 2.1
  A e AA) e controlla che la pagina non scorra in orizzontale. Le richieste a siti
  esterni (Firestore, Google Maps) sono bloccate: si vedono le pagine senza dati.
  Esce con codice 1 se c'è una violazione serious o critical, uno scorrimento
  orizzontale, oppure se manca la build; con codice 0 altrimenti.

Uso
  node scripts/a11y-check.mjs [--out out] [--help]

  Prima: npm run build con i valori Firebase finti del README, poi
  npm install --no-save playwright@1.66.0 axe-core@4.14.1. In locale usa Google Chrome; nel CI
  (variabile CI) usa il Chromium di Playwright (npx playwright install chromium).
  Non scrive file e non apre connessioni verso l'esterno.

Quando
  Dopo ogni modifica a componenti o CSS delle pagine pubbliche.

Esempio
  node scripts/a11y-check.mjs
`;

const WIDTHS = [360, 768, 1280];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain' };

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log(HELP);
  process.exit(0);
}
const outFlag = args.indexOf('--out');
const outDir = resolve(outFlag >= 0 ? args[outFlag + 1] ?? '' : 'out');

async function exists(path) {
  return access(path).then(() => true, () => false);
}

// Newest source file that ends up in the site (tests do not): a build older than it is out of date.
async function newestSource() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  let newest = { time: 0, file: '' };
  // Source folders that end up in the site, plus public/ (copied as-is: images, PDFs, fonts).
  const dirs = [
    ['app', /\.(tsx?|css)$/],
    ['components', /\.(tsx?|css)$/],
    ['lib', /\.(tsx?|css)$/],
    ['types', /\.ts$/],
    ['public', /./],
  ];
  for (const [dir, pattern] of dirs) {
    for (const rel of await readdir(join(root, dir), { recursive: true }).catch(() => [])) {
      if (!pattern.test(rel) || /\.test\.tsx?$/.test(rel)) continue;
      const info = await stat(join(root, dir, rel)).catch(() => null);
      if (!info?.isFile()) continue;
      if (info.mtimeMs > newest.time) newest = { time: info.mtimeMs, file: join(dir, rel) };
    }
  }
  return newest;
}

async function pagesFromOut() {
  if (!(await exists(join(outDir, 'index.html')))) {
    fail(`Non trovo ${outDir}/index.html: fai prima la build (npm run build, con i valori Firebase finti del README).`);
  }
  const source = await newestSource();
  if ((await stat(join(outDir, 'index.html'))).mtimeMs < source.time) {
    fail(`La build in ${outDir} è più vecchia di ${source.file}: rifai la build (npm run build) prima del controllo.`);
  }
  const pages = ['/', '/schedule', '/overall', '/organizers', '/admin/login'];
  for (const page of pages.slice(1)) {
    if (!(await exists(join(outDir, `${page}.html`)))) fail(`Manca la pagina ${page} in ${outDir}: la build è vecchia o incompleta.`);
  }
  const sports = (await readdir(join(outDir, 'sports')).catch(() => [])).filter((f) => f.endsWith('.html'));
  if (sports.length === 0) fail(`Nessuna pagina in ${outDir}/sports: i controlli sulle pagine degli sport sarebbero vuoti.`);
  return [...pages, ...sports.map((f) => `/sports/${f.replace(/\.html$/, '')}`)];
}

function startServer() {
  const root = normalize(outDir);
  const server = createServer(async (req, res) => {
    let path;
    try {
      path = decodeURIComponent((req.url ?? '/').split('?')[0]);
    } catch {
      res.writeHead(400).end('bad request');
      return;
    }
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    const candidates = extname(file) ? [file] : [`${file}.html`, join(file, 'index.html')];
    for (const candidate of candidates) {
      // the trailing separator keeps a sibling folder like "out-secret" outside
      if (candidate !== root && !candidate.startsWith(root + sep)) break;
      try {
        const data = await readFile(candidate);
        res.writeHead(200, { 'content-type': TYPES[extname(candidate)] ?? 'application/octet-stream' });
        res.end(data);
        return;
      } catch {
        // not a file: try the next candidate, then answer 404
      }
    }
    res.writeHead(404).end('not found');
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

const pages = await pagesFromOut();
let playwright;
try {
  playwright = await import('playwright');
} catch {
  fail('Manca playwright: lancia npm install --no-save playwright@1.66.0 axe-core@4.14.1');
}
let axeSource;
try {
  axeSource = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
} catch {
  fail('Manca axe-core: lancia npm install --no-save playwright@1.66.0 axe-core@4.14.1');
}
const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
let problems = 0;

for (const page of pages) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    await context.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
    const tab = await context.newPage();
    await tab.goto(base + page, { waitUntil: 'load' });
    // Let hydration settle (Firestore requests are aborted, so networkidle fires quickly).
    await tab.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    await tab.evaluate(() => document.fonts.ready);
    await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(null)))));
    await tab.evaluate(axeSource);
    const violations = await tab.evaluate(
      (tags) => axe.run(document, { runOnly: { type: 'tag', values: tags } }).then((r) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))),
      TAGS,
    );
    // html and body have overflow-x: hidden (app/globals.css), so scrollWidth never shows a broken layout.
    // Flag visible content that sticks out of the window on either side, or out of an ancestor that cuts
    // it (overflow hidden/clip). Scroll containers (overflow auto/scroll) are fine by design; empty
    // decorative boxes are not content.
    const wide = await tab.evaluate(() => {
      const shows = (el) => (el.tagName === 'IMG' && (el.getAttribute('alt') ?? '').trim() !== '') || ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName) || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const limitRight = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const overflowX = getComputedStyle(p).overflowX;
          if (overflowX === 'auto' || overflowX === 'scroll') return Infinity;
          if (overflowX !== 'visible') return Math.min(window.innerWidth, p.getBoundingClientRect().right);
        }
        return window.innerWidth;
      };
      const limitLeft = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const overflowX = getComputedStyle(p).overflowX;
          if (overflowX === 'auto' || overflowX === 'scroll') return -Infinity;
          if (overflowX !== 'visible') return Math.max(0, p.getBoundingClientRect().left);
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
    });
    const overflow = wide.length > 0;
    console.log(`${page} @${width}: ${violations.length} violazioni serious/critical, overflow ${overflow ? 'sì' : 'no'}`);
    for (const v of violations) console.log(`  - ${v.impact} ${v.id}: ${v.targets.join(' | ')}`);
    if (overflow) console.log(`  - elementi oltre il bordo della finestra: ${wide.join(', ')}`);
    problems += violations.length + (overflow ? 1 : 0);
    await context.close();
  }
}

await browser.close();
server.close();
console.log(problems === 0 ? `OK: ${pages.length} pagine × ${WIDTHS.length} larghezze senza problemi` : `FALLITO: ${problems} problemi`);
process.exit(problems === 0 ? 0 : 1);
