import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';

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

// ─── Lettura dell'albero sintattico (TypeScript è già nelle dipendenze) ──────
// I controlli su JSX e catch usano l'AST: niente falsi positivi da commenti o
// stringhe, e gli attributi non vengono troncati da un ">" dentro un'espressione.
function ast(p: string): ts.SourceFile {
  return ts.createSourceFile(p, testo(p), ts.ScriptTarget.Latest, true, p.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}
function astDaTesto(codice: string, tsx = true): ts.SourceFile {
  return ts.createSourceFile(tsx ? 'test.tsx' : 'test.ts', codice, ts.ScriptTarget.Latest, true, tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}
type JsxElement = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function jsxElements(sf: ts.SourceFile): JsxElement[] {
  const out: JsxElement[] = [];
  const visita = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) out.push(node);
    ts.forEachChild(node, visita);
  };
  visita(sf);
  return out;
}

/** Attributi JSX con il loro valore testuale (stringa, template senza parti o espressione normalizzata). */
function jsxAttrs(el: JsxElement): Map<string, string | null> {
  const attrs = new Map<string, string | null>();
  for (const prop of el.attributes.properties) {
    if (!ts.isJsxAttribute(prop)) continue;
    const nome = prop.name.getText();
    let valore: string | null = null;
    const init = prop.initializer;
    if (init) {
      if (ts.isStringLiteral(init)) valore = init.text;
      else if (ts.isJsxExpression(init) && init.expression) {
        const e = init.expression;
        valore = ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)
          ? e.text
          : e.getText().replace(/\s+/g, ' ').trim();
      } else valore = init.getText();
    }
    attrs.set(nome, valore);
  }
  return attrs;
}

function spanSenzaRuolo(sf: ts.SourceFile): string[] {
  const out: string[] = [];
  for (const el of jsxElements(sf)) {
    if (el.tagName.getText() !== 'span') continue;
    const attrs = jsxAttrs(el);
    if (attrs.has('aria-label') && !attrs.has('role')) out.push('<span> con aria-label senza role');
  }
  return out;
}

function labelOrfane(sf: ts.SourceFile): string[] {
  const elements = jsxElements(sf);
  const ids = new Set<string>();
  for (const el of elements) {
    const id = jsxAttrs(el).get('id');
    if (id) ids.add(id);
  }
  const out: string[] = [];
  for (const el of elements) {
    if (el.tagName.getText() !== 'label') continue;
    const target = jsxAttrs(el).get('htmlFor');
    if (target && !ids.has(target)) out.push(`<label htmlFor=${target}> senza id corrispondente`);
  }
  return out;
}

const AVVISO_UTENTE = /^(?:notify|set(?:[A-Z]\w*)?(?:Error|Status|Message|Feedback))$/;

function consoleSenzaAvviso(body: ts.Node): boolean {
  let log = false;
  let avvisa = false;
  const visita = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const nome = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : '';
      if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression)
        && callee.expression.text === 'console' && (nome === 'error' || nome === 'warn')) log = true;
      if (AVVISO_UTENTE.test(nome)) avvisa = true;
    }
    ts.forEachChild(node, visita);
  };
  visita(body);
  return log && !avvisa;
}

function erroriSilenziosi(sf: ts.SourceFile): string[] {
  const out: string[] = [];
  const visita = (node: ts.Node) => {
    if (ts.isCatchClause(node) && consoleSenzaAvviso(node.block)) out.push('catch con console.error/warn senza avviso');
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.name.text === 'catch' && node.arguments.length === 1) {
      const cb = node.arguments[0];
      const body = ts.isArrowFunction(cb) || ts.isFunctionExpression(cb) ? cb.body : null;
      if (body && consoleSenzaAvviso(body)) out.push('.catch() con console.error/warn senza avviso');
    }
    ts.forEachChild(node, visita);
  };
  visita(sf);
  return out;
}

/** Nomi delle funzioni (dichiarazioni e const/let con arrow o function) definite al primo livello del file. */
function funzioniTopLevel(sf: ts.SourceFile): string[] {
  const nomi: string[] = [];
  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt) && stmt.name) nomi.push(stmt.name.text);
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer
          && (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer))) {
          nomi.push(decl.name.text);
        }
      }
    }
  }
  return nomi;
}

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

  it('uno <span> con aria-label ha un ruolo (le bandiere sono role="img")', () => {
    const senzaRuolo = sorgenti(['app', 'components']).filter((f) => f.endsWith('.tsx'))
      .flatMap((p) => spanSenzaRuolo(ast(p)).map((msg) => `${p}: ${msg}`));
    expect(senzaRuolo).toEqual([]);
  });

  it('il controllo sui ruoli non si inganna con ">" negli attributi, data-role o commenti JSX', () => {
    const codice = [
      'const a = <span aria-label="x" onClick={() => go()} role="img" />;',
      'const b = <span aria-label="x" />;',
      'const c = <span data-role="img" aria-label="x" />;',
      '// <span aria-label="commento" />',
      '{/* <span aria-label="commento JSX" /> */}',
    ].join('\n');
    expect(spanSenzaRuolo(astDaTesto(codice))).toHaveLength(2);
  });

  it('ogni <label htmlFor> punta a un id presente nello stesso file', () => {
    const orfane = sorgenti(['app', 'components']).filter((f) => f.endsWith('.tsx'))
      .flatMap((p) => labelOrfane(ast(p)).map((msg) => `${p}: ${msg}`));
    expect(orfane).toEqual([]);
  });

  it('il controllo htmlFor/id legge tutto l\'attributo (anche con ">" o template literal)', () => {
    const ok = [
      'const a = <label onClick={() => go()} htmlFor="email">Email</label>;',
      'const b = <input id="email" />;',
      'const c = <label htmlFor={`points-${p}`}>P</label>;',
      'const d = <input id={`points-${p}`} />;',
    ].join('\n');
    expect(labelOrfane(astDaTesto(ok))).toEqual([]);
    const rotta = [
      'const a = <label htmlFor={`a-${x}`}>P</label>;',
      'const b = <input id={`a-${x}-b`} />;',
      'const c = <label htmlFor="email">Email</label>;',
      'const d = <input data-id="email" id="other" />;',
    ].join('\n');
    expect(labelOrfane(astDaTesto(rotta))).toHaveLength(2);
  });
});

describe('errori', () => {
  it('il sito ha una pagina per gli errori imprevisti e una per gli indirizzi che non esistono', () => {
    expect(['app/error.tsx', 'app/not-found.tsx'].filter((p) => !existsSync(join(RADICE, p)))).toEqual([]);
  });

  it('nella console un errore catturato non finisce solo nella console del browser: chi lavora deve saperlo', () => {
    const silenziosi = sorgenti(['app/admin']).filter((p) => p.endsWith('.ts') || p.endsWith('.tsx'))
      .flatMap((p) => erroriSilenziosi(ast(p)).map((msg) => `${p}: ${msg}`));
    expect(silenziosi).toEqual([]);
  });

  it('il controllo sui catch vede i blocchi annidati e i .catch(), e non segnala chi avvisa l\'utente', () => {
    const codice = [
      'try { a(); } catch (e) { if (x) { y(); } console.error(e); }',
      'promise.catch((e) => console.error(e));',
      "try { a(); } catch (e) { notify({ kind: 'error', message: String(e) }); console.error(e); }",
    ].join('\n');
    expect(erroriSilenziosi(astDaTesto(codice, false))).toHaveLength(2);
  });
});

describe('motore di punteggio', () => {
  it('ogni funzione di calcolo è scritta una volta sola in lib/scoring (nessuna copia da tenere allineata)', () => {
    const definizioni = new Map<string, string[]>();
    for (const p of sorgenti(['lib/scoring']).filter((f) => f.endsWith('.ts'))) {
      for (const nome of new Set(funzioniTopLevel(ast(p)))) {
        definizioni.set(nome, [...(definizioni.get(nome) ?? []), p]);
      }
    }
    const doppie = [...definizioni].filter(([, file]) => file.length > 1).map(([nome, file]) => `${nome}: ${file.join(', ')}`);
    expect(doppie).toEqual([]);
  });

  it('il controllo delle funzioni duplicate vede arrow tipizzate, generiche e function expression, ma non gli helper locali', () => {
    const nomi = funzioniTopLevel(astDaTesto([
      'export function una() {}',
      'export const due: Handler = (x) => x;',
      'export const tre = <T,>(x: T) => x;',
      'export const quattro = function () {};',
      'export default function cinque() { const locale = () => 1; }',
      'function conLocale() { function interna() {} }',
    ].join('\n'), false));
    expect(nomi).toEqual(['una', 'due', 'tre', 'quattro', 'cinque', 'conLocale']);
  });
});
