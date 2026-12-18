import { describe, it, expect } from 'vitest';
import { buildPodium, getRecentForm } from './sport.helpers';
import type { Match } from '@/types';

describe('sport.helpers', () => {
  it('buildPodium returns an array (empty when no finished knockout matches)', () => {
    expect(Array.isArray(buildPodium('sp-futsal', [], 'goals'))).toBe(true);
  });
  it('getRecentForm returns at most n results', () => {
    expect(getRecentForm([], 'sec-x', 'Group 1', 'goals', 5).length).toBeLessThanOrEqual(5);
  });

  // Made-up matches: teams 'sec-a'… and invented results.
  const match = (over: Partial<Match>): Match => ({
    id: 'm', editionId: 'e', sportId: 'sp-futsal', teamAId: 'sec-a', teamBId: 'sec-b', status: 'finished',
    scoreA: 0, scoreB: 0, venue: '', datetime: '2027-07-01T10:00', stage: 'Group 1', ...over,
  });

  it('buildPodium: winner, runner-up and third place from finished matches', () => {
    const ms = [
      match({ stage: 'F', teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 1, scoreB: 3 }),
      match({ stage: '3rd', teamAId: 'sec-c', teamBId: 'sec-d', scoreA: 2, scoreB: 0 }),
    ];
    expect(buildPodium('sp-futsal', ms, 'goals').map((p) => [p.sectionId, p.placement])).toEqual([['sec-b', 1], ['sec-a', 2], ['sec-c', 3]]);
  });

  it('buildPodium: no podium when the final is tied, unfinished or has a BYE', () => {
    expect(buildPodium('sp-futsal', [match({ stage: 'F', scoreA: 2, scoreB: 2 })], 'goals')).toEqual([]);
    expect(buildPodium('sp-futsal', [match({ stage: 'F', status: 'upcoming', scoreA: 2 })], 'goals')).toEqual([]);
    expect(buildPodium('sp-futsal', [match({ stage: 'F', teamBId: 'BYE', scoreA: 2 })], 'goals')).toEqual([]);
  });

  it('getRecentForm: latest group matches, oldest first, W/D/L from the team perspective', () => {
    const ms = [
      match({ id: '1', datetime: '2027-07-01T10:00', scoreA: 3, scoreB: 1 }),
      match({ id: '2', datetime: '2027-07-02T10:00', teamAId: 'sec-c', teamBId: 'sec-a', scoreA: 2, scoreB: 2 }),
      match({ id: '3', datetime: '2027-07-03T10:00', teamAId: 'sec-d', teamBId: 'sec-a', scoreA: 4, scoreB: 0 }),
      match({ id: '4', datetime: '2027-07-04T10:00', stage: 'QF', scoreA: 1, scoreB: 0 }),
      match({ id: '5', datetime: '2027-07-05T10:00', status: 'upcoming' }),
    ];
    expect(getRecentForm(ms, 'sec-a', 'Group 1', 'goals')).toEqual(['W', 'D', 'L']);
    expect(getRecentForm(ms, 'sec-a', 'Group 1', 'goals', 2)).toEqual(['D', 'L']);
  });

  it('getRecentForm: sorts by date even when the matches arrive out of order', () => {
    const ms = [
      match({ id: '3', datetime: '2027-07-03T10:00', teamAId: 'sec-d', teamBId: 'sec-a', scoreA: 4, scoreB: 0 }),
      match({ id: '1', datetime: '2027-07-01T10:00', scoreA: 3, scoreB: 1 }),
      match({ id: '2', datetime: '2027-07-02T10:00', teamAId: 'sec-c', teamBId: 'sec-a', scoreA: 2, scoreB: 2 }),
    ];
    expect(getRecentForm(ms, 'sec-a', 'Group 1', 'goals')).toEqual(['W', 'D', 'L']);
  });

  it('buildPodium and getRecentForm: sets-based matches are decided by sets won, not total points', () => {
    // Team A wins 2-1 in sets but loses 50-58 on total points.
    const sets = { sets: [{ scoreA: 25, scoreB: 20 }, { scoreA: 10, scoreB: 25 }, { scoreA: 15, scoreB: 13 }] };
    const ms = [
      match({ id: 'f', stage: 'F', teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 50, scoreB: 58, ...sets }),
      match({ id: 't', stage: '3rd', teamAId: 'sec-c', teamBId: 'sec-d', scoreA: 50, scoreB: 58, ...sets }),
      match({ id: 'g', stage: 'Group 1', teamAId: 'sec-a', teamBId: 'sec-e', scoreA: 50, scoreB: 58, ...sets }),
    ];
    expect(buildPodium('sp-futsal', ms, 'sets').map((p) => [p.sectionId, p.placement])).toEqual([
      ['sec-a', 1], ['sec-b', 2], ['sec-c', 3],
    ]);
    expect(getRecentForm(ms, 'sec-a', 'Group 1', 'sets')).toEqual(['W']);
  });

  it('sets-based matches without set data fall back to the scores (same rule as derivePlacements)', () => {
    const ms = [
      match({ id: 'f', stage: 'F', teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 3, scoreB: 1 }),
      match({ id: 'g', stage: 'Group 1', teamAId: 'sec-a', teamBId: 'sec-c', scoreA: 2, scoreB: 0 }),
    ];
    expect(buildPodium('sp-futsal', ms, 'sets').map((p) => [p.sectionId, p.placement])).toEqual([
      ['sec-a', 1], ['sec-b', 2],
    ]);
    expect(getRecentForm(ms, 'sec-a', 'Group 1', 'sets')).toEqual(['W']);
  });
});
