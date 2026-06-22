import { describe, it, expect } from 'vitest';
import { stageType, isGroupStage, getGroupLabels, computeGroupStandings } from './groups';
import type { Match } from './_match-types';

const m = (stage: string): Match => ({
  id: stage, editionId: 'e', sportId: 's', teamAId: 'a', teamBId: 'b',
  status: 'finished', scoreA: 0, scoreB: 0, venue: '', datetime: '', stage,
});

describe('stageType', () => {
  it('parses all NEG stages', () => {
    expect(stageType('Group A')).toBe('group');
    expect(stageType('Group 4')).toBe('group');
    expect(stageType('PI')).toBe('PI');
    expect(stageType('QF')).toBe('QF');
    expect(stageType('SF')).toBe('SF');
    expect(stageType('F')).toBe('F');
    expect(stageType('3rd')).toBe('3rd');
    expect(stageType('nonsense')).toBe('unknown');
    expect(stageType(undefined)).toBe('unknown');
  });
});

describe('getGroupLabels', () => {
  it('returns sorted distinct group labels', () => {
    expect(getGroupLabels([m('Group 2'), m('Group 1'), m('Group 1'), m('SF')]))
      .toEqual(['Group 1', 'Group 2']);
  });
});

describe('isGroupStage', () => {
  it('true only for group stages', () => {
    expect(isGroupStage('Group 3')).toBe(true);
    expect(isGroupStage('QF')).toBe(false);
  });
});

const goalMatch = (a: string, b: string, sa: number, sb: number, stage = 'Group 1'): Match => ({
  id: `${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
  status: 'finished', scoreA: sa, scoreB: sb, venue: '', datetime: '', stage,
});

describe('computeGroupStandings — futsal Group 1 (real sheet)', () => {
  // Final table: Perugia 10pts(3W1D), GEG Genova 5(1W2D1L), Roma ASE1 1(0W1D3L)
  // Reconstruct a 3-team double round-robin that yields those W/D/L and points.
  const matches: Match[] = [
    // Perugia vs Genova: 1 win + 1 draw for Perugia over the pair set
    goalMatch('Perugia', 'Genova', 3, 1),
    goalMatch('Genova', 'Perugia', 2, 2),
    // Perugia vs RomaASE1: Perugia 2 wins
    goalMatch('Perugia', 'RomaASE1', 4, 1),
    goalMatch('RomaASE1', 'Perugia', 0, 3),
    // Genova vs RomaASE1: Genova 1 draw, RomaASE1 1 draw + Genova... target Genova 1W2D1L, RomaASE1 0W1D3L
    goalMatch('Genova', 'RomaASE1', 1, 0),
    goalMatch('RomaASE1', 'Genova', 1, 1),
  ];
  it('orders by points and computes W/D/L', () => {
    const rows = computeGroupStandings(matches, 'Group 1');
    expect(rows.map((r) => r.sectionId)).toEqual(['Perugia', 'Genova', 'RomaASE1']);
    const perugia = rows[0];
    expect(perugia.points).toBe(10);
    expect(perugia.won).toBe(3);
    expect(perugia.drawn).toBe(1);
    expect(perugia.lost).toBe(0);
  });
});

describe('computeGroupStandings — set-based (no draws)', () => {
  const setMatch = (a: string, b: string, setsA: number, setsB: number): Match => ({
    id: `${a}-${b}`, editionId: 'e', sportId: 's', teamAId: a, teamBId: b,
    status: 'finished', scoreA: 0, scoreB: 0, venue: '', datetime: '', stage: 'Group 1',
    sets: Array.from({ length: setsA }, () => ({ scoreA: 21, scoreB: 10 }))
      .concat(Array.from({ length: setsB }, () => ({ scoreA: 10, scoreB: 21 }))),
  });
  it('counts a set-based win as 3 points, no draws', () => {
    const rows = computeGroupStandings(
      [setMatch('X', 'Y', 2, 0)],
      'Group 1',
      { win: 3, draw: null, statType: 'sets' },
    );
    const x = rows.find((r) => r.sectionId === 'X')!;
    expect(x.points).toBe(3);
    expect(x.won).toBe(1);
    expect(x.setsFor).toBe(2);
    expect(x.setsAgainst).toBe(0);
  });
});
