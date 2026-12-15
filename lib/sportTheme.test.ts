import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getSportTheme, inkOf } from './sportTheme';

// Legge i token dai due file CSS e risolve le catene var(--a) → var(--b) → #esadecimale.
const css = ['../app/esn-tokens.css', '../app/globals.css'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
function token(nome: string, giri = 0): string {
  const v = new RegExp(`${nome}:\\s*([^;]+);`).exec(css)?.[1].trim();
  if (!v || giri > 8) throw new Error(`token non risolvibile: ${nome}`);
  const rif = /^var\((--[\w-]+)\)$/.exec(v);
  return rif ? token(rif[1], giri + 1) : v;
}
const risolvi = (v: string) => token(/^var\((--[\w-]+)\)$/.exec(v)![1]);

function luminanza(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a: string, b: string): number {
  const [x, y] = [luminanza(a), luminanza(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe('getSportTheme', () => {
  it('matches by keyword, case-insensitively', () => {
    expect(getSportTheme('Futsal').cssVar).toBe('var(--neg-green)');
    expect(getSportTheme('Basket 3x3').cssVar).toBe('var(--neg-orange)');
    expect(getSportTheme('Beach Volleyball').cssVar).toBe('var(--neg-pink)');
    expect(getSportTheme('Volleyball').cssVar).toBe('var(--neg-blue)');
    expect(getSportTheme('Athletics').cssVar).toBe('var(--neg-pink)');
  });
  it('uses the ESN colour tokens (no hand-written hex): colour and cssVar are the same token', () => {
    expect(getSportTheme('Futsal').color).toBe('var(--neg-green)');
    expect(getSportTheme('Basket 3x3').color).toBe('var(--neg-orange)');
    expect(getSportTheme('Beach Volleyball').color).toBe('var(--neg-pink)');
    expect(getSportTheme('Volleyball').color).toBe('var(--neg-blue)');
  });
  it('falls back to neutral grey for unknown names', () => {
    expect(getSportTheme('Chess')).toMatchObject({ color: 'var(--neg-mute)', cssVar: 'var(--neg-mute)', vector: '' });
  });
});

describe('colori degli sport: leggibili (WCAG, testo normale ≥ 4,5:1)', () => {
  for (const nome of ['Futsal', 'Basket 3x3', 'Beach Volleyball', 'Volleyball', 'Athletics', 'Chess']) {
    it(`${nome}: testo sul riempimento e testo dello sport su fondo bianco`, () => {
      const t = getSportTheme(nome);
      expect(contrasto(risolvi(t.on), risolvi(t.fill)), 'testo sul riempimento').toBeGreaterThanOrEqual(4.5);
      expect(contrasto(risolvi(t.ink), token('--card')), 'testo dello sport su bianco').toBeGreaterThanOrEqual(4.5);
    });
  }
  it('inkOf: dà il colore di testo leggibile di una variabile di marchio, con o senza var()', () => {
    expect(inkOf('--neg-blue')).toBe('var(--accent-ink)');
    expect(inkOf('var(--neg-pink)')).toBe('var(--t-magenta-ink)');
    expect(inkOf('--neg-green')).toBe('var(--t-green-ink)');
    expect(inkOf('--neg-mute')).toBe('var(--neg-mute)');
  });
});
