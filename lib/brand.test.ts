import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getSportTheme } from './sportTheme';

// Palette ESN ufficiale (design system ESN, DESIGN.md §5). I valori stanno solo in app/esn-tokens.css.
const ESN = { '--cyan': '#00AEEF', '--magenta': '#EC008C', '--green': '#7AC143', '--orange': '#F47B20', '--blue': '#2E3192' };

const leggi = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
const tokens = leggi('../app/esn-tokens.css');
const globals = leggi('../app/globals.css');
const valore = (nome: string) => new RegExp(`${nome}:\\s*(#[0-9A-Fa-f]{6})`).exec(tokens)?.[1].toUpperCase();

describe('colori di marchio ESN', () => {
  it('i token di esn-tokens.css sono i colori ufficiali', () => {
    for (const [nome, hex] of Object.entries(ESN)) expect(valore(nome), nome).toBe(hex);
  });

  it('gli alias --neg-* di globals.css puntano ai token ESN (nessun colore scritto qui)', () => {
    const alias = { '--neg-ink': 'var(--blue)', '--neg-blue': 'var(--cyan)', '--neg-pink': 'var(--magenta)', '--neg-green': 'var(--green)', '--neg-orange': 'var(--orange)' };
    for (const [nome, rif] of Object.entries(alias)) expect(new RegExp(`${nome}:\\s*${rif.replace(/[()]/g, '\\$&')}`).test(globals), nome).toBe(true);
  });

  it('i colori degli sport sono riferimenti ai token ESN', () => {
    const ammessi = ['var(--neg-green)', 'var(--neg-orange)', 'var(--neg-pink)', 'var(--neg-blue)', 'var(--neg-mute)'];
    for (const sport of ['Futsal', 'Basket 3x3', 'Beach Volleyball', 'Volleyball', 'Athletics', 'Altro']) {
      const { color, cssVar } = getSportTheme(sport);
      expect(ammessi).toContain(color);
      expect(color).toBe(cssVar);
    }
  });
});
