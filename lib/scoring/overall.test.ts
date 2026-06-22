import { describe, it, expect } from 'vitest';
import { computeOverallGroupRanking } from './overall';
import type { Match } from './_match-types';

// Two uneven groups: G1 teams play 4, G2 (here 'Group 4') plays 6.
// We assert PPG is the primary sort and is computed per-game.
const fin = (a: string, b: string, sa: number, sb: number, stage: string): Match => ({
  id: `${stage}-${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: '', stage,
});

describe('computeOverallGroupRanking', () => {
  it('ranks by points-per-game across uneven groups', () => {
    const matches: Match[] = [
      // LUISS: 2 finished games, 6 pts => PPG 3.0
      fin('LUISS', 'X', 5, 1, 'Group 4'),
      fin('LUISS', 'Y', 4, 2, 'Group 4'),
      // Perugia: 4 finished games, 10 pts => PPG 2.5
      fin('Perugia', 'X', 4, 0, 'Group 1'),
      fin('Perugia', 'Y', 3, 1, 'Group 1'),
      fin('Perugia', 'Z', 2, 2, 'Group 1'),
      fin('Perugia', 'W', 5, 0, 'Group 1'),
    ];
    const rows = computeOverallGroupRanking(matches);
    const luiss = rows.find((r) => r.sectionId === 'LUISS')!;
    const perugia = rows.find((r) => r.sectionId === 'Perugia')!;
    expect(luiss.ppg).toBeCloseTo(3.0, 5);
    expect(perugia.ppg).toBeCloseTo(2.5, 5);
    expect(rows.indexOf(luiss)).toBeLessThan(rows.indexOf(perugia));
  });
});
