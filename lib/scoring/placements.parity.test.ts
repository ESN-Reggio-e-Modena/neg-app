import { describe, it, expect } from 'vitest';
import { derivePlacements } from './placements';
import type { Match } from './_match-types';

const mt = (stage: string, a: string, b: string, sa: number, sb: number): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('placements parity', () => {
  it('single canonical rule: SF losers share 3 when no 3rd match', () => {
    const p = derivePlacements([mt('SF', 'w1', 'l1', 2, 1), mt('SF', 'w2', 'l2', 3, 0)], ['w1', 'w2', 'l1', 'l2']);
    expect(p.get('l1')).toBe(3);
    expect(p.get('l2')).toBe(3);
  });
});
