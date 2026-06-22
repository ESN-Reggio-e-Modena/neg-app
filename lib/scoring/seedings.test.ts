import { describe, it, expect } from 'vitest';
import { computeSFSeedings } from './seedings';
import type { Match } from './_match-types';

const m = (stage: string, a: string, b: string, sa = 0, sb = 0, status: Match['status'] = 'finished'): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('computeSFSeedings bespoke-bracket guard', () => {
  it('returns null when QF matches exist (manual bracket)', () => {
    // One finished group with 4 teams + 2 SF + a QF present => must NOT group-seed.
    const matches: Match[] = [
      m('Group 1', 'a', 'b', 2, 1), m('Group 1', 'a', 'c', 2, 0), m('Group 1', 'a', 'd', 2, 0),
      m('Group 1', 'b', 'c', 1, 1), m('Group 1', 'b', 'd', 1, 1), m('Group 1', 'c', 'd', 1, 1),
      m('QF', 'TBD', 'TBD'),
      m('SF', 'TBD', 'TBD'), m('SF', 'TBD', 'TBD'),
    ];
    expect(computeSFSeedings(matches)).toBeNull();
  });
});
