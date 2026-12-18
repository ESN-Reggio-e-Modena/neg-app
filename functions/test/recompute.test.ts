import { describe, it, expect } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import { autoAssignEditionKnockouts, recomputeEdition } from '../src/recompute';
import type { Match, Sport } from '../src/_shared/domain';

type Doc = Record<string, unknown>;

interface Write {
  type: 'update' | 'set';
  path: string;
  value: unknown;
  opts?: unknown;
}

// Minimal in-memory stand-in for the Firestore API used by recompute.ts.
function fakeDb(data: Record<string, Record<string, Doc>>, writes: Write[] = []) {
  let commits = 0;
  const db = {
    collection(name: string) {
      return {
        where(field: string, _op: string, value: unknown) {
          return {
            async get() {
              const entries = Object.entries(data[name] ?? {}).filter(([, doc]) => doc[field] === value);
              return { docs: entries.map(([id, doc]) => ({ id, data: () => doc })) };
            },
          };
        },
        doc(id: string) {
          return {
            id,
            path: `${name}/${id}`,
            async get() {
              const doc = data[name]?.[id];
              return { exists: doc !== undefined, id, data: () => doc };
            },
            async set(value: unknown, opts?: unknown) {
              writes.push({ type: 'set', path: `${name}/${id}`, value, opts });
            },
          };
        },
      };
    },
    batch() {
      const pending: Write[] = [];
      return {
        update(ref: { path: string }, value: unknown) {
          pending.push({ type: 'update', path: ref.path, value });
        },
        async commit() {
          commits++;
          writes.push(...pending);
        },
      };
    },
  };
  return { db: db as unknown as Firestore, writes, commits: () => commits };
}

const match = (
  id: string,
  stage: string,
  a: string,
  b: string,
  scoreA = 0,
  scoreB = 0,
  status: Match['status'] = 'finished',
  datetime = '2027-05-30T10:00',
): Match => ({
  id, editionId: 'e', sportId: 's1', teamAId: a, teamBId: b, status, scoreA, scoreB, venue: '', datetime, stage,
});

const SPORT = { id: 's1', statType: 'goals' as const };

// Finished 4-team group: T1 > T2 > T3 > T4, with two semi-finals still empty.
const group = (): Match[] => [
  match('g1', 'Group A', 'T1', 'T2', 1, 0),
  match('g2', 'Group A', 'T1', 'T3', 1, 0),
  match('g3', 'Group A', 'T1', 'T4', 1, 0),
  match('g4', 'Group A', 'T2', 'T3', 1, 0),
  match('g5', 'Group A', 'T2', 'T4', 1, 0),
  match('g6', 'Group A', 'T3', 'T4', 1, 0),
  match('sf1', 'SF', 'TBD', 'TBD', 0, 0, 'upcoming', '2027-05-30T12:00'),
  match('sf2', 'SF', 'TBD', 'TBD', 0, 0, 'upcoming', '2027-05-30T13:00'),
];

describe('autoAssignEditionKnockouts', () => {
  it('writes the engine knockout plan in one batch', async () => {
    const { db, writes, commits } = fakeDb({});
    await autoAssignEditionKnockouts(db, group(), [SPORT] as unknown as Sport[]);
    expect(commits()).toBe(1);
    expect(writes).toEqual([
      { type: 'update', path: 'matches/sf1', value: { teamAId: 'T1', teamBId: 'T4' } },
      { type: 'update', path: 'matches/sf2', value: { teamAId: 'T2', teamBId: 'T3' } },
    ]);
  });

  it('writes nothing when there is nothing to assign', async () => {
    const { db, writes, commits } = fakeDb({});
    await autoAssignEditionKnockouts(db, [], [SPORT] as unknown as Sport[]);
    expect(commits()).toBe(0);
    expect(writes).toEqual([]);
  });
});

describe('recomputeEdition', () => {
  it('computes standings from the edition documents and merges them into standings/{editionId}', async () => {
    const data = {
      editions: { e: { year: 2027, pointsTable: { 1: 9 } } },
      matches: { m1: { editionId: 'e', sportId: 's1', status: 'finished' } },
      sports: { s1: { editionId: 'e', id: 's1' } },
      sections: { sec1: { editionId: 'e', id: 'sec1', noId: 'sec1', name: 'Section A', sportIds: [] } },
    };
    const { db, writes } = fakeDb(data);
    await recomputeEdition(db, 'e');
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      type: 'set',
      path: 'standings/e',
      opts: { merge: true },
      value: {
        overall: [{ sectionId: 'sec1', points: 0, breakdown: {} }],
        updatedAt: expect.any(String),
      },
    });
  });

  it('reads only documents of the requested edition', async () => {
    const data = {
      editions: {},
      matches: {
        m1: { editionId: 'e', sportId: 's1', status: 'finished' },
        m2: { editionId: 'other', sportId: 's1', status: 'finished' },
      },
      sports: {},
      sections: {},
    };
    const { db, writes } = fakeDb(data);
    await recomputeEdition(db, 'e');
    expect(writes).toHaveLength(1);
    expect(writes[0].path).toBe('standings/e');
  });
});
