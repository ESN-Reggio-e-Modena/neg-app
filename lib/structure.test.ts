import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Test «di struttura»: difetti che una revisione contesterebbe e che non devono tornare.
// Leggono i sorgenti; nessuna rete e nessuna scrittura. Il messaggio dice quale file correggere.
const RADICE = fileURLToPath(new URL('..', import.meta.url));

function file(dir: string, out: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    if (nome === 'node_modules' || nome === '_shared') continue;
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) file(p, out);
    else out.push(p);
  }
  return out;
}

/** File sorgente (ts, tsx, css) sotto le cartelle indicate, con percorso relativo alla radice. */
function sorgenti(cartelle: string[], conTest = false): string[] {
  return cartelle
    .flatMap((c) => file(join(RADICE, c)))
    .map((p) => relative(RADICE, p).split(sep).join('/'))
    .filter((p) => /\.(tsx?|css)$/.test(p) && (conTest || !/\.test\.tsx?$/.test(p)));
}
const testo = (p: string) => readFileSync(join(RADICE, p), 'utf8');
// Le righe di solo commento non contano (possono nominare le cose che si vietano).
const senzaCommenti = (p: string) => testo(p).split('\n').filter((r) => !/^\s*(\/\/|\/\*|\*)/.test(r)).join('\n');
const conRegola = (cartelle: string[], regola: RegExp) => sorgenti(cartelle).filter((p) => regola.test(senzaCommenti(p)));

describe('privacy', () => {
  it('nessun componente pubblico mostra l\'email degli organizzatori', () => {
    expect(conRegola(['app/(public)', 'components'], /\.email\b/)).toEqual([]);
  });

  it('chi incorpora Google Maps lo dichiara a chi guarda la pagina', () => {
    const senzaNota = conRegola(['app', 'components'], /google\.com\/maps/)
      .filter((p) => !/shares your IP address with Google/.test(testo(p)));
    expect(senzaNota).toEqual([]);
  });
});

describe('console accessibile', () => {
  // Si usano useConfirm() e useNotify() (app/admin/_components/FeedbackProvider.tsx).
  const DIALOGO_DEL_BROWSER = /(?<![\w.])(?:(?:window|globalThis|self)\.)?(?:confirm|alert)\(/;

  it('nessun confirm() o alert() del browser in app/', () => {
    expect(conRegola(['app'], DIALOGO_DEL_BROWSER)).toEqual([]);
  });

  it('il controllo riconosce anche window.confirm( e globalThis.alert(, ma non un metodo con lo stesso nome', () => {
    expect(DIALOGO_DEL_BROWSER.test('if (window.confirm("x")) go();')).toBe(true);
    expect(DIALOGO_DEL_BROWSER.test('globalThis.alert("x");')).toBe(true);
    expect(DIALOGO_DEL_BROWSER.test('const ok = await ask.confirm(opts);')).toBe(false);
    expect(DIALOGO_DEL_BROWSER.test('const ok = await confirmQueue.confirm(opts);')).toBe(false);
  });

  it('i due menu mobili si chiudono con Esc', () => {
    for (const f of ['app/admin/layout.tsx', 'components/Navbar.tsx']) expect(testo(f), f).toContain('useEscapeKey(');
  });

  it('le conferme ancora aperte si annullano quando si cambia pagina nella console', () => {
    // Il layout della console resta montato tra una pagina e l'altra: serve annullare al cambio di percorso.
    const f = testo('app/admin/_components/FeedbackProvider.tsx');
    expect(f).toMatch(/usePathname\(\)/);
    expect(f).toMatch(/useEffect\(\(\) => \(\) => queue\.cancelAll\(\), \[[^\]]*pathname[^\]]*\]\)/);
  });

  it('le finestre usano il componente Modal (modal-overlay compare solo lì)', () => {
    const fuori = conRegola(['app', 'components'], /modal-overlay/)
      .filter((p) => p !== 'app/admin/_components/Modal.tsx' && !p.endsWith('.css'));
    expect(fuori).toEqual([]);
  });
});

describe('stili', () => {
  it('nessun blocco <style> dentro i componenti: gli stili stanno in file .css accanto al componente', () => {
    expect(conRegola(['app', 'components'], /<style[\s>]/)).toEqual([]);
  });
});

describe('accessibilità', () => {
  it('ogni campo di un modulo ha un nome per chi usa uno screen reader', () => {
    // Un <input>, <select> o <textarea> ha un nome se: ha aria-label o aria-labelledby, ha un id (e il file ha un
    // <label htmlFor>), è nascosto, oppure sta dentro un <label>. Il solo placeholder non basta.
    const senzaNome: string[] = [];
    for (const p of sorgenti(['app', 'components']).filter((f) => f.endsWith('.tsx'))) {
      const src = senzaCommenti(p);
      for (const m of src.matchAll(/<(input|select|textarea)\b[^>]*?(?:=>[^>]*?)*>/g)) {
        const tag = m[0];
        const dentroLabel = (src.slice(0, m.index).match(/<label\b/g) ?? []).length > (src.slice(0, m.index).match(/<\/label>/g) ?? []).length;
        const nome = /aria-label|aria-labelledby|type="hidden"/.test(tag) || (/\bid=/.test(tag) && /htmlFor/.test(src)) || dentroLabel;
        if (!nome) senzaNome.push(`${p}: <${m[1]}> senza aria-label né <label>`);
      }
    }
    expect(senzaNome).toEqual([]);
  });
});

describe('errori', () => {
  it('il sito ha una pagina per gli errori imprevisti e una per gli indirizzi che non esistono', () => {
    expect(['app/error.tsx', 'app/not-found.tsx'].filter((p) => !existsSync(join(RADICE, p)))).toEqual([]);
  });

  it('nella console un errore catturato non finisce solo nella console del browser: chi lavora deve saperlo', () => {
    const silenziosi = sorgenti(['app/admin']).filter((p) => p.includes('/_hooks/')).filter((p) =>
      [...senzaCommenti(p).matchAll(/catch\s*(?:\([^)]*\))?\s*\{([^}]*)\}/g)]
        .some(([, corpo]) => /console\.(error|warn)/.test(corpo) && !/notify\(|setError\(/.test(corpo)));
    expect(silenziosi).toEqual([]);
  });
});

describe('motore di punteggio', () => {
  it('ogni funzione di calcolo è scritta una volta sola in lib/scoring (nessuna copia da tenere allineata)', () => {
    const definizioni = new Map<string, string[]>();
    for (const p of sorgenti(['lib/scoring']).filter((f) => f.endsWith('.ts'))) {
      for (const [, nome] of senzaCommenti(p).matchAll(/^(?:export )?function (\w+)/gm)) {
        definizioni.set(nome, [...(definizioni.get(nome) ?? []), p]);
      }
    }
    const doppie = [...definizioni].filter(([, file]) => file.length > 1).map(([nome, file]) => `${nome}: ${file.join(', ')}`);
    expect(doppie).toEqual([]);
  });
});
