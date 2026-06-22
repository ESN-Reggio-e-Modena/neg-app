import { describe, it, expect } from 'vitest';
import { setsToTotals, setsWon } from './sets';

describe('setsToTotals', () => {
  it('sums points across sets', () => {
    expect(setsToTotals([{ scoreA: 21, scoreB: 15 }, { scoreA: 18, scoreB: 21 }, { scoreA: 15, scoreB: 10 }]))
      .toEqual({ scoreA: 54, scoreB: 46 });
  });
  it('handles empty', () => {
    expect(setsToTotals([])).toEqual({ scoreA: 0, scoreB: 0 });
  });
});

describe('setsWon', () => {
  it('counts set winners, ignores equal sets', () => {
    expect(setsWon([{ scoreA: 21, scoreB: 15 }, { scoreA: 18, scoreB: 21 }, { scoreA: 15, scoreB: 10 }]))
      .toEqual({ a: 2, b: 1 });
    expect(setsWon([{ scoreA: 10, scoreB: 10 }])).toEqual({ a: 0, b: 0 });
  });
});
