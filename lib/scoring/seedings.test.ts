import { describe, it, expect } from 'vitest';
import { computeSFSeedings, computeFinalSeedings } from './seedings';
import type { Match } from './_match-types';
import type { ScoreSet } from './_match-types';

const m = (stage: string, a: string, b: string, sa = 0, sb = 0, status: Match['status'] = 'finished'): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

// Helper: match with sets
const ms = (
  id: string, stage: string, a: string, b: string,
  sa: number, sb: number, sets: ScoreSet[],
  status: Match['status'] = 'finished',
): Match => ({
  id, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, sets, venue: '', datetime: stage, stage,
});

describe('computeFinalSeedings set-sport winner by sets won', () => {
  it('picks set-count winner (not total-point winner) for set-based sports', () => {
    // SF1: teamA wins set1 25-5 (20 pts), loses set2 23-25 (-2), loses set3 23-25 (-2)
    // Total: A=71  B=55  → total-points says A wins
    // Sets:  A=1   B=2  → sets-won says B wins
    // The correct Final/3rd seeding for statType='sets' must use B as SF1 winner.
    const sf1Sets: ScoreSet[] = [
      { scoreA: 25, scoreB: 5 },   // A wins set1
      { scoreA: 23, scoreB: 25 },  // B wins set2
      { scoreA: 23, scoreB: 25 },  // B wins set3
    ];
    // SF2: straightforward, A wins 2-0 on sets
    const sf2Sets: ScoreSet[] = [
      { scoreA: 25, scoreB: 20 },
      { scoreA: 25, scoreB: 22 },
    ];
    const matches: Match[] = [
      ms('sf1', 'SF', 'teamA', 'teamB', 71, 55, sf1Sets),
      ms('sf2', 'SF', 'teamC', 'teamD', 50, 42, sf2Sets),
      { id: 'f1', editionId: 'e', sportId: 's', teamAId: 'TBD', teamBId: 'TBD', status: 'upcoming', scoreA: 0, scoreB: 0, venue: '', datetime: 'F', stage: 'F' },
      { id: 't1', editionId: 'e', sportId: 's', teamAId: 'TBD', teamBId: 'TBD', status: 'upcoming', scoreA: 0, scoreB: 0, venue: '', datetime: '3rd', stage: '3rd' },
    ];

    const result = computeFinalSeedings(matches, 'sets');
    // B won SF1 by sets (2-1); C won SF2 by sets (2-0)
    expect(result).not.toBeNull();
    expect(result!.teamAF).toBe('teamB');  // SF1 set-winner goes to Final
    expect(result!.teamBF).toBe('teamC');  // SF2 set-winner goes to Final
    expect(result!.teamA3).toBe('teamA');  // SF1 set-loser goes to 3rd
    expect(result!.teamB3).toBe('teamD');  // SF2 set-loser goes to 3rd
  });

  it('still uses total-point winner for non-set sports (regression)', () => {
    const matches: Match[] = [
      m('SF', 'teamA', 'teamB', 3, 1),
      m('SF', 'teamC', 'teamD', 2, 0),
      { id: 'f1', editionId: 'e', sportId: 's', teamAId: 'TBD', teamBId: 'TBD', status: 'upcoming', scoreA: 0, scoreB: 0, venue: '', datetime: 'F', stage: 'F' },
      { id: 't1', editionId: 'e', sportId: 's', teamAId: 'TBD', teamBId: 'TBD', status: 'upcoming', scoreA: 0, scoreB: 0, venue: '', datetime: '3rd', stage: '3rd' },
    ];
    const result = computeFinalSeedings(matches, 'goals');
    expect(result).not.toBeNull();
    expect(result!.teamAF).toBe('teamA');
    expect(result!.teamBF).toBe('teamC');
  });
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
