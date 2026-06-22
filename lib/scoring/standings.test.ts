import { describe, it, expect } from 'vitest';
import { computeStandings, sportConfigOf } from './standings';
import type { Match } from './_match-types';

const fin = (sport: string, stage: string, a: string, b: string, sa: number, sb: number): Match => ({
  id: `${sport}-${stage}-${a}-${b}`, editionId: 'e', sportId: sport, teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: stage, stage,
});

describe('sportConfigOf', () => {
  it('defaults missing fields', () => {
    expect(sportConfigOf({ id: 's' })).toEqual({ win: 3, draw: 1, statType: 'goals' });
    expect(sportConfigOf({ id: 's', statType: 'sets', scoring: { win: 3, draw: null } }))
      .toEqual({ win: 3, draw: null, statType: 'sets' });
  });
});

describe('computeStandings', () => {
  const sports = [{ id: 'fut', statType: 'goals' as const, scoring: { win: 3, draw: 1 } }];
  // ESN Roma ASE 1 wins final, ESN Roma ASE 2 loses final; both same NO 'roma'.
  // Verona wins 3rd. Cascade: Roma's 2nd is dropped, Verona promoted 4->... but here
  // we just assert the NO cascade collapses Roma to one scoring entry.
  const sections = [
    { id: 'romaASE1', sportIds: ['fut'], noId: 'roma', name: 'ESN Roma ASE 1' },
    { id: 'romaASE2', sportIds: ['fut'], noId: 'roma', name: 'ESN Roma ASE 2' },
    { id: 'verona', sportIds: ['fut'], noId: 'verona', name: 'ESN Verona' },
    { id: 'pisa', sportIds: ['fut'], noId: 'pisa', name: 'ESN Pisa' },
  ];
  const matches: Match[] = [
    fin('fut', 'SF', 'romaASE1', 'x', 1, 0),
    fin('fut', 'SF', 'romaASE2', 'y', 1, 0),
    fin('fut', 'F', 'romaASE1', 'romaASE2', 2, 1), // 1st romaASE1, 2nd romaASE2 (dropped: same NO)
    fin('fut', '3rd', 'verona', 'pisa', 3, 1),      // 3rd verona, 4th pisa
  ];
  it('applies the multi-team-section cascade in overall points', () => {
    const r = computeStandings(matches, sports, sections, { now: '2026-01-01T00:00:00Z' });
    const overall = Object.fromEntries(r.overall.map((row) => [row.sectionId, row.points]));
    expect(overall['romaASE1']).toBe(9);   // 1st
    expect(overall['romaASE2']).toBe(0);   // dropped (same NO as the 1st-place team)
    expect(overall['verona']).toBe(6);     // promoted into the 2nd slot (cascade)
    expect(overall['pisa']).toBe(4);       // 3rd slot
    expect(r.updatedAt).toBe('2026-01-01T00:00:00Z');
  });

  it('honours a custom points table', () => {
    const sports = [{ id: 'fut', statType: 'goals' as const, scoring: { win: 3, draw: 1 } }];
    const sections = [
      { id: 'w', sportIds: ['fut'], noId: 'w', name: 'W' },
      { id: 'l', sportIds: ['fut'], noId: 'l', name: 'L' },
    ];
    const matches = [
      { id: 'f', editionId: 'e', sportId: 'fut', teamAId: 'w', teamBId: 'l',
        status: 'finished' as const, scoreA: 1, scoreB: 0, venue: '', datetime: 'F', stage: 'F' },
    ];
    const r = computeStandings(matches, sports, sections, { pointsTable: { 1: 25, 2: 18 }, now: 'x' });
    const pts = Object.fromEntries(r.overall.map((row) => [row.sectionId, row.points]));
    expect(pts['w']).toBe(25); // 1st under the custom table
    expect(pts['l']).toBe(18); // 2nd
  });
});
