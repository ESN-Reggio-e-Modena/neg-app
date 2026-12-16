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

  // Partite finte: squadre «sec-a»… e risultati inventati.
  const match = (over: Partial<Match>): Match => ({
    id: 'm', editionId: 'e', sportId: 'sp-futsal', teamAId: 'sec-a', teamBId: 'sec-b', status: 'finished',
    scoreA: 0, scoreB: 0, venue: '', datetime: '2027-07-01T10:00', stage: 'Group 1', ...over,
  });

  it('buildPodium: vincitore, secondo e terzo posto dalle partite finite', () => {
    const ms = [
      match({ stage: 'F', teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 1, scoreB: 3 }),
      match({ stage: '3rd', teamAId: 'sec-c', teamBId: 'sec-d', scoreA: 2, scoreB: 0 }),
    ];
    expect(buildPodium('sp-futsal', ms, 'goals').map((p) => [p.sectionId, p.placement])).toEqual([['sec-b', 1], ['sec-a', 2], ['sec-c', 3]]);
  });

  it('buildPodium: nessun podio se la finale è pari, non finita o con BYE', () => {
    expect(buildPodium('sp-futsal', [match({ stage: 'F', scoreA: 2, scoreB: 2 })], 'goals')).toEqual([]);
    expect(buildPodium('sp-futsal', [match({ stage: 'F', status: 'upcoming', scoreA: 2 })], 'goals')).toEqual([]);
    expect(buildPodium('sp-futsal', [match({ stage: 'F', teamBId: 'BYE', scoreA: 2 })], 'goals')).toEqual([]);
  });

  it('getRecentForm: ultime partite del girone, dalla più vecchia, con V/P/S dal punto di vista della squadra', () => {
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
});
