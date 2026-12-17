import { describe, it, expect } from 'vitest';
import { derivePlacements } from './placements';
import { DEFAULT_CONFIG, type SportScoringConfig } from './types';
import type { Match } from './_match-types';

const mt = (stage: string, a: string, b: string, sa: number, sb: number, status: Match['status'] = 'finished'): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status, scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('derivePlacements', () => {
  it('assigns 1-4 from final and 3rd-place match', () => {
    const matches = [
      mt('SF', 'w1', 'l1', 2, 1), mt('SF', 'w2', 'l2', 3, 0),
      mt('F', 'w1', 'w2', 1, 0), mt('3rd', 'l1', 'l2', 2, 2 + 1),
    ];
    const p = derivePlacements(matches, ['w1', 'w2', 'l1', 'l2']);
    expect(p.get('w1')).toBe(1);
    expect(p.get('w2')).toBe(2);
    expect(p.get('l2')).toBe(3);
    expect(p.get('l1')).toBe(4);
  });

  it('shares 3rd between SF losers when 3rd-place match unfinished', () => {
    const matches = [
      mt('SF', 'w1', 'l1', 2, 1), mt('SF', 'w2', 'l2', 3, 0),
      mt('F', 'w1', 'w2', 0, 0, 'upcoming'),
    ];
    const p = derivePlacements(matches, ['w1', 'w2', 'l1', 'l2']);
    expect(p.get('l1')).toBe(3);
    expect(p.get('l2')).toBe(3);
  });

  it('group-eliminated teams get 5 across N groups', () => {
    const matches = [
      mt('Group 1', 'a', 'b', 3, 0), mt('Group 2', 'c', 'd', 3, 0),
      mt('SF', 'a', 'c', 1, 0), mt('SF', 'x', 'y', 1, 0),
    ];
    const p = derivePlacements(matches, ['a','b','c','d','x','y']);
    expect(p.get('b')).toBe(5);
    expect(p.get('d')).toBe(5);
  });

  it('QF loser gets placement 5, QF winner who advances to SF does not', () => {
    // qfWinner beats qfLoser in QF, then advances to SF
    const matches = [
      mt('QF', 'qfWinner', 'qfLoser', 2, 1),
      mt('SF', 'qfWinner', 'x', 1, 0),
      mt('SF', 'y', 'z', 1, 0),
    ];
    const p = derivePlacements(matches, ['qfWinner', 'qfLoser', 'x', 'y', 'z']);
    // qfLoser lost in QF — never reaches SF/F/3rd — must get placement 5
    expect(p.get('qfLoser')).toBe(5);
    // qfWinner is in SF so it has a real placement (SF loser gets 3, not 5)
    expect(p.get('qfWinner')).not.toBe(5);
  });

  describe('sets-based sports', () => {
    const SETS: SportScoringConfig = { ...DEFAULT_CONFIG, statType: 'sets' };
    // Team A wins 2-1 in sets but loses 50-58 on total points.
    const setsMatch = (stage: string, a: string, b: string): Match => ({
      ...mt(stage, a, b, 50, 58),
      sets: [{ scoreA: 25, scoreB: 20 }, { scoreA: 10, scoreB: 25 }, { scoreA: 15, scoreB: 13 }],
    });

    it('decides the final by sets won, not by total points', () => {
      const p = derivePlacements([setsMatch('F', 'a', 'b')], ['a', 'b'], SETS);
      expect(p.get('a')).toBe(1);
      expect(p.get('b')).toBe(2);
    });

    it('decides the 3rd-place match and the semi-final losers by sets won', () => {
      const third = derivePlacements([setsMatch('3rd', 'c', 'd')], ['c', 'd'], SETS);
      expect(third.get('c')).toBe(3);
      expect(third.get('d')).toBe(4);
      const sf = derivePlacements([setsMatch('SF', 'e', 'f')], ['e', 'f'], SETS);
      expect(sf.get('f')).toBe(3);
      expect(sf.has('e')).toBe(false);
    });

    it('falls back to the scores when a sets-based match has no set data', () => {
      const p = derivePlacements([mt('F', 'a', 'b', 3, 1)], ['a', 'b'], SETS);
      expect(p.get('a')).toBe(1);
    });

    it('keeps using total points when the sport is not sets-based', () => {
      const p = derivePlacements([setsMatch('F', 'a', 'b')], ['a', 'b']);
      expect(p.get('b')).toBe(1);
    });
  });
});
