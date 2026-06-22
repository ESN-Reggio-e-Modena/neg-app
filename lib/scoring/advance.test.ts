import { describe, it, expect } from 'vitest';
import { advancingSectionIds } from './advance';
import type { Match } from './_match-types';

// 3 groups; advancing=8 => perGroup=2 (6), remainder=2 best 3rd-placed.
// Build finished group matches so standings order is deterministic.
const g = (grp: string, a: string, b: string, sa: number, sb: number): Match => ({
  id: `${grp}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: grp, stage: grp,
});

describe('advancingSectionIds', () => {
  it('top-2 per group + 2 best third-placed (3 groups, advancing 8)', () => {
    // Each group: A>B>C by points; C is the 3rd-placed candidate.
    // Make G1.C and G2.C strong (more goals → higher PPG diff) so they beat G3.C.
    const matches: Match[] = [
      // Group 1: a1>b1>c1 ; c1 loses but scores a lot (high PPG diff candidate)
      g('Group 1','a1','b1',5,0), g('Group 1','a1','c1',5,4), g('Group 1','b1','c1',5,4),
      // Group 2: a2>b2>c2 ; c2 also scores a lot
      g('Group 2','a2','b2',5,0), g('Group 2','a2','c2',5,4), g('Group 2','b2','c2',5,4),
      // Group 3: a3>b3>c3 ; c3 scores nothing -> worst 3rd
      g('Group 3','a3','b3',5,0), g('Group 3','a3','c3',5,0), g('Group 3','b3','c3',5,0),
    ];
    const adv = advancingSectionIds(matches, 8);
    // top 2 of each group:
    for (const t of ['a1','b1','a2','b2','a3','b3']) expect(adv.has(t)).toBe(true);
    // 2 best third-placed: c1 and c2 (more goals), not c3:
    expect(adv.has('c1')).toBe(true);
    expect(adv.has('c2')).toBe(true);
    expect(adv.has('c3')).toBe(false);
    expect(adv.size).toBe(8);
  });
  it('clean split: advancing 4, 2 groups => top 2 each, no remainder', () => {
    const matches: Match[] = [
      g('Group 1','a1','b1',5,0), g('Group 1','a1','c1',5,0), g('Group 1','b1','c1',5,0),
      g('Group 2','a2','b2',5,0), g('Group 2','a2','c2',5,0), g('Group 2','b2','c2',5,0),
    ];
    const adv = advancingSectionIds(matches, 4);
    expect([...adv].sort()).toEqual(['a1','a2','b1','b2']);
  });
});
