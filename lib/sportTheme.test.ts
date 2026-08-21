import { describe, it, expect } from 'vitest';
import { getSportTheme } from './sportTheme';

describe('getSportTheme', () => {
  it('matches by keyword, case-insensitively', () => {
    expect(getSportTheme('Futsal').cssVar).toBe('var(--neg-green)');
    expect(getSportTheme('Basket 3x3').cssVar).toBe('var(--neg-orange)');
    expect(getSportTheme('Beach Volleyball').cssVar).toBe('var(--neg-pink)');
    expect(getSportTheme('Volleyball').cssVar).toBe('var(--neg-blue)');
    expect(getSportTheme('Athletics').cssVar).toBe('var(--neg-pink)');
  });
  it('falls back to neutral grey for unknown names', () => {
    expect(getSportTheme('Chess')).toEqual({ color: '#545454', cssVar: 'var(--neg-mute)', vector: '' });
  });
});
