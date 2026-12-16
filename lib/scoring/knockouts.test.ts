import { describe, it, expect } from 'vitest';
import { planKnockoutAssignments, type KnockoutUpdate } from './knockouts';
import type { Match } from './_match-types';

const SPORT = { id: 's1', statType: 'goals' as const };

const match = (id: string, stage: string, a: string, b: string, sa = 0, sb = 0, status: Match['status'] = 'finished', datetime = '2027-05-30T10:00'): Match => ({
  id, editionId: 'e', sportId: 's1', teamAId: a, teamBId: b, status, scoreA: sa, scoreB: sb, venue: '', datetime, stage,
});

// Un girone da 4 squadre concluso: T1 > T2 > T3 > T4, più due semifinali ancora senza squadre.
const girone = (): Match[] => [
  match('g1', 'Group A', 'T1', 'T2', 1, 0),
  match('g2', 'Group A', 'T1', 'T3', 1, 0),
  match('g3', 'Group A', 'T1', 'T4', 1, 0),
  match('g4', 'Group A', 'T2', 'T3', 1, 0),
  match('g5', 'Group A', 'T2', 'T4', 1, 0),
  match('g6', 'Group A', 'T3', 'T4', 1, 0),
  match('sf1', 'SF', 'TBD', 'TBD', 0, 0, 'upcoming', '2027-05-30T12:00'),
  match('sf2', 'SF', 'TBD', 'TBD', 0, 0, 'upcoming', '2027-05-30T13:00'),
];

// Applica gli aggiornamenti come farebbe la Function, per provare che il secondo giro non trova più nulla da fare.
const applica = (matches: Match[], updates: KnockoutUpdate[]): Match[] =>
  matches.map((m) => {
    const u = updates.find((x) => x.id === m.id);
    return u ? { ...m, teamAId: u.teamAId, teamBId: u.teamBId } : m;
  });

describe('planKnockoutAssignments', () => {
  it('senza partite restituisce []', () => {
    expect(planKnockoutAssignments([], [SPORT])).toEqual([]);
  });

  it('uno sport senza partite restituisce []', () => {
    expect(planKnockoutAssignments(girone(), [{ id: 'altro', statType: 'goals' }])).toEqual([]);
  });

  it('girone non concluso: nessun aggiornamento', () => {
    const matches = girone().map((m) => (m.id === 'g6' ? { ...m, status: 'upcoming' as const } : m));
    expect(planKnockoutAssignments(matches, [SPORT])).toEqual([]);
  });

  it('girone concluso: assegna le semifinali (1ª-4ª e 2ª-3ª)', () => {
    expect(planKnockoutAssignments(girone(), [SPORT])).toEqual([
      { id: 'sf1', teamAId: 'T1', teamBId: 'T4' },
      { id: 'sf2', teamAId: 'T2', teamBId: 'T3' },
    ]);
  });

  it('semifinali decise: assegna finale e finale per il 3º posto', () => {
    const matches = [
      match('sf1', 'SF', 'T1', 'T4', 3, 1, 'finished', '2027-05-30T12:00'),
      match('sf2', 'SF', 'T2', 'T3', 2, 0, 'finished', '2027-05-30T13:00'),
      match('fin', 'F', 'TBD', 'TBD', 0, 0, 'upcoming'),
      match('ter', '3rd', 'TBD', 'TBD', 0, 0, 'upcoming'),
    ];
    expect(planKnockoutAssignments(matches, [SPORT])).toEqual([
      { id: 'fin', teamAId: 'T1', teamBId: 'T2' },
      { id: 'ter', teamAId: 'T4', teamBId: 'T3' },
    ]);
  });

  it('è idempotente: dopo aver applicato gli aggiornamenti non resta nulla da fare', () => {
    const primo = planKnockoutAssignments(girone(), [SPORT]);
    expect(primo.length).toBe(2);
    expect(planKnockoutAssignments(applica(girone(), primo), [SPORT])).toEqual([]);
  });

  it('ignora i segnaposto BYE e TBD senza errori', () => {
    const matches = [
      match('sf1', 'SF', 'BYE', 'T4', 3, 1, 'finished', '2027-05-30T12:00'),
      match('sf2', 'SF', 'TBD', 'T3', 2, 0, 'finished', '2027-05-30T13:00'),
      match('fin', 'F', 'TBD', 'TBD', 0, 0, 'upcoming'),
      match('ter', '3rd', 'TBD', 'TBD', 0, 0, 'upcoming'),
    ];
    expect(planKnockoutAssignments(matches, [SPORT])).toEqual([]);
  });
});
