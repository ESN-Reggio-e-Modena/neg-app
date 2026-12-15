import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getSportTheme } from './sportTheme';

// Official ESN palette (design system ESN, DESIGN.md §5)
const ESN = { cyan: '#00AEEF', magenta: '#EC008C', green: '#7AC143', orange: '#F47B20', darkBlue: '#2E3192' };

const css = readFileSync(fileURLToPath(new URL('../app/globals.css', import.meta.url)), 'utf8');
const token = (name: string) => new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(css)?.[1].toUpperCase();

describe('ESN brand colours', () => {
  it('globals.css brand tokens are the official ESN colours', () => {
    expect(token('--neg-ink')).toBe(ESN.darkBlue);
    expect(token('--neg-blue')).toBe(ESN.cyan);
    expect(token('--neg-pink')).toBe(ESN.magenta);
    expect(token('--neg-green')).toBe(ESN.green);
    expect(token('--neg-orange')).toBe(ESN.orange);
  });

  it('sport colours are ESN colours and match the CSS tokens they point to', () => {
    const palette = Object.values(ESN);
    for (const sport of ['Futsal', 'Basket 3x3', 'Beach Volleyball', 'Volleyball', 'Athletics']) {
      const { color, cssVar } = getSportTheme(sport);
      expect(palette).toContain(color.toUpperCase());
      expect(token(cssVar.replace(/^var\((.*)\)$/, '$1'))).toBe(color.toUpperCase());
    }
  });
});
