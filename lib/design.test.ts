import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Regole di design ESN misurabili nel codice (ESN/design-system/DESIGN.md): colori solo dai token, niente gradienti,
// sfocature o ombre colorate, niente maiuscolo spaziato, testo da almeno 13 px, niente emoji decorative.
// Nessuna rete e nessuna scrittura. Se un test fallisce, il messaggio dice file e riga da correggere.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TOKENS = 'app/esn-tokens.css';                                  // l'unico file con colori scritti a mano
const CARTELLE = ['app', 'components', 'lib'];

function file(dir: string, out: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) file(p, out);
    else if (/\.(tsx?|css)$/.test(nome) && !/\.test\.ts$/.test(nome)) out.push(p);
  }
  return out;
}
const SORGENTI = CARTELLE.flatMap((c) => file(join(ROOT, c))).map((p) => relative(ROOT, p).split(sep).join('/')).filter((p) => p !== TOKENS);
const righe = (p: string) => readFileSync(join(ROOT, p), 'utf8').split('\n');

/** Righe (file:riga) che soddisfano `cond`. Le righe di commento puro sono ignorate. */
function trova(cond: (riga: string, p: string) => boolean): string[] {
  const out: string[] = [];
  for (const p of SORGENTI) righe(p).forEach((r, i) => {
    if (/^\s*(\/\/|\/\*|\*)/.test(r)) return;
    if (cond(r, p)) out.push(`${p}:${i + 1}: ${r.trim().slice(0, 90)}`);
  });
  return out;
}

/** Valori della proprietà `color` (il TESTO) in una riga: si ferma alla virgola o al punto e virgola fuori dalle parentesi. */
function coloreTesto(r: string): string[] {
  const out: string[] = [];
  for (const m of r.matchAll(/(?<![-\w])(?:color|fg)\s*:\s*/g)) {
    let v = '', d = 0;
    for (let i = m.index! + m[0].length; i < r.length; i++) {
      const c = r[i];
      if (c === '(') d++;
      if (c === ')') d--;
      if (d < 0 || (d === 0 && (c === ',' || c === ';' || c === '}'))) break;
      v += c;
    }
    out.push(v);
  }
  return out;
}

describe('design ESN: regole misurabili', () => {
  it('nessun colore scritto a mano (esadecimale, rgb, hsl): si usano i token di app/esn-tokens.css', () => {
    expect(trova((r) => /(?<![\w&])#[0-9a-fA-F]{6}\b|(?<![\w&])#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\(|\bhsla?\(/.test(r) && !/href=|id=|key=|\.slice\(/.test(r))).toEqual([]);
  });

  it('il TESTO non usa i colori pieni del marchio (su bianco Cyan, Magenta, Green e Orange non arrivano a 4,5:1): si usano --accent-ink, --t-*-ink, --danger, --ok, --warn', () => {
    const pieno = /var\(--(neg-(cyan|blue|pink|magenta|green|orange)|cyan|magenta|green|orange|t-(cyan|magenta|green|orange))\)/;
    const fuori: string[] = [];
    for (const p of SORGENTI) {
      if (p === 'lib/sportTheme.ts') continue;
      const ls = righe(p);
      ls.forEach((r, i) => {
        if (/^\s*(\/\/|\/\*|\*)/.test(r)) return;
        if (!/(?<![-\w])(?:color|fg)\s*:/.test(r)) return;
        const finestra = ls.slice(i, i + 4).join(' ');
        if (coloreTesto(finestra).some((v) => pieno.test(v))) fuori.push(`${p}:${i + 1}: ${r.trim().slice(0, 90)}`);
      });
    }
    expect(fuori).toEqual([]);
  });

  it('nessun suffisso esadecimale attaccato a un colore (`${x}12`): con i token var() il CSS non è valido, il fondo sparisce in silenzio; si usa color-mix()', () => {
    expect(trova((r) => /\$\{[^}]+\}[0-9a-fA-F]{2}['"`;,) ]/.test(r))).toEqual([]);
  });

  it('niente gradienti (solo la striscia .esn-bar), sfocature o filtri', () => {
    expect(trova((r, p) => /gradient\(/.test(r) && !(p === 'app/globals.css'))).toEqual([]);
    // unica eccezione: brightness(0) invert(1) rende bianca la silhouette di un atleta su un fondo colorato (ricolorazione, non effetto)
    expect(trova((r) => /backdrop-?[Ff]ilter|\bblur\(|drop-shadow|(?<![\w-])filter\s*:/.test(r) && !/brightness\(0\)\s*invert\(1\)/.test(r))).toEqual([]);
  });

  it('ombre solo tramite token (--shadow-*): nessun box-shadow o text-shadow con valori scritti a mano', () => {
    expect(trova((r) => /(box|text)-?[Ss]hadow\s*:/.test(r) && !/:\s*['"]?(none|var\(--shadow-[a-z]+\))['"]?\s*[;,}]?\s*$/.test(r.replace(/\s+/g, ' ')) && !/transition/.test(r))).toEqual([]);
  });

  it('raggi dalla scala del design system (6, 10, 14, 20, pillola 999): solo i filetti da 1-2 px e i cerchi al 50% fanno eccezione', () => {
    const fuori = trova((r) => {
      for (const m of r.matchAll(/border-?[Rr]adius\s*:\s*['"]?(\d+(?:\.\d+)?)(px)?(?![\d.%])/g)) if (![0, 1, 2, 6, 10, 14, 20, 999].includes(Number(m[1]))) return true;
      return false;
    });
    expect(fuori).toEqual([]);
  });

  it('niente maiuscolo forzato né lettere spaziate (si scrive il testo come va letto)', () => {
    expect(trova((r) => /textTransform\s*:\s*['"]uppercase|text-transform\s*:\s*uppercase/.test(r))).toEqual([]);
    expect(trova((r) => /letter-?[Ss]pacing\s*:\s*['"]?\s*(?!-|0(?![\d.])|normal)[\d.]/.test(r))).toEqual([]);
  });

  it('il testo non scende sotto i 13 px', () => {
    const sotto = trova((r) => {
      for (const m of r.matchAll(/font-?[Ss]ize\s*:\s*['"]?(\d+(?:\.\d+)?)(px|rem|em)?['"]?/g)) {
        const px = m[2] === 'rem' || m[2] === 'em' ? Number(m[1]) * 16 : Number(m[1]);
        if (px < 12.99) return true;
      }
      return false;
    });
    expect(sotto).toEqual([]);
  });

  it('nessuna emoji decorativa (le bandiere e le icone degli sport scelte dagli organizzatori sono dati e vanno bene)', () => {
    // prima si tolgono le interpolazioni `${...}` (dati, es. `${s.icon}` o `${s.flagEmoji}`), poi si cercano emoji scritte nel sorgente
    const senzaInterpolazioni = (r: string) => r.replace(/\$\{[^}]*\}/g, '').replace(/['"]🏳️['"]/g, '');
    const dati = /flagEmoji|icon\b|icon:|flag emoji/;
    expect(trova((r, p) => /\p{Extended_Pictographic}/u.test(senzaInterpolazioni(r).replace(/[©®™]/g, '')) && !dati.test(r) && p !== 'lib/flags.ts' && p !== 'app/admin/seed/seed.ts')).toEqual([]);
  });

  it('globals.css: pulsanti, pulsanti con sola icona e campi hanno area toccabile da 44 px (campi 48)', () => {
    const css = readFileSync(join(ROOT, 'app/globals.css'), 'utf8');
    for (const sel of ['.btn-primary', '.btn-ok', '.btn-danger', '.btn-ghost']) {
      const blocco = new RegExp(`${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
      expect(blocco, sel).toMatch(/min-height:\s*var\(--tap\)/);
    }
    expect(/\.form-input,\s*\.form-select,\s*\.form-textarea\s*\{([^}]*)\}/.exec(css)?.[1] ?? '').toMatch(/min-height:\s*48px/);
    expect(/(^|\n)summary\s*\{([^}]*)\}/.exec(css)?.[2] ?? '', 'summary').toMatch(/min-height:\s*var\(--tap\)/);
    const icona = /\.icon-btn\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(icona, '.icon-btn').toMatch(/min-width:\s*var\(--tap\)/);
    expect(icona, '.icon-btn').toMatch(/min-height:\s*var\(--tap\)/);
  });
});

describe('token ESN', () => {
  const css = readFileSync(join(ROOT, TOKENS), 'utf8');
  const valore = (nome: string) => new RegExp(`${nome}:\\s*([^;]+);`).exec(css)?.[1].trim();

  it('i colori di marchio sono quelli ufficiali', () => {
    expect(valore('--cyan')).toBe('#00aeef');
    expect(valore('--magenta')).toBe('#ec008c');
    expect(valore('--green')).toBe('#7ac143');
    expect(valore('--orange')).toBe('#f47b20');
    expect(valore('--blue')).toBe('#2e3192');
  });

  const dsCss = join(ROOT, '..', 'design-system', 'esn.css');
  it.skipIf(!existsSync(dsCss))('i token del tema chiaro coincidono con ESN/design-system/esn.css (se la cartella è accanto)', () => {
    const ds = readFileSync(dsCss, 'utf8');
    const blocco = (re: RegExp) => { const i = ds.search(re); const a = ds.indexOf('{', i) + 1; return ds.slice(a, ds.indexOf('}', a)); };
    const lett = (b: string) => Object.fromEntries([...b.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
    const risolti = { ...lett(blocco(/:root\s*\{/)), ...lett(blocco(/:root\[data-theme="light"\]\s*\{/)) };
    // alcuni token non stanno in :root ma derivano da [data-c=…] (testo sopra il colore pieno) e da .on-magenta (magenta con testo bianco)
    const colorDi = (re: RegExp) => re.exec(ds)?.[1];
    const derivati: Record<string, string | undefined> = {
      '--on-green': colorDi(/\[data-c=green\][^{]*\{[^}]*--on-c:\s*(#[0-9a-fA-F]{6})/),
      '--on-orange': colorDi(/\[data-c=orange\][^{]*\{[^}]*--on-c:\s*(#[0-9a-fA-F]{6})/),
      '--magenta-solid': colorDi(/\.on-magenta\s*\{[^}]*background:\s*(#[0-9a-fA-F]{6})/),
    };
    const nostri = lett(css);
    for (const [k, v] of Object.entries(nostri)) expect(`${k}: ${v}`).toBe(`${k}: ${k in derivati ? derivati[k] : risolti[k]}`);
  });
});
