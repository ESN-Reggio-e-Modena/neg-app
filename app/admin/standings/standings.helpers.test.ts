import { describe, it, expect } from 'vitest';
import { formatPlacement } from './standings.helpers';

describe('formatPlacement', () => {
  it('returns ordinal suffixes for 1st, 2nd, 3rd', () => {
    expect(formatPlacement(1)).toBe('1st');
    expect(formatPlacement(2)).toBe('2nd');
    expect(formatPlacement(3)).toBe('3rd');
  });

  it('returns th-suffix for values above 3', () => {
    expect(formatPlacement(5)).toBe('5th');
    expect(formatPlacement(11)).toBe('11th');
  });
});
