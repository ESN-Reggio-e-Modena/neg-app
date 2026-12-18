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

interface SavedStandings {
  overall: { sectionId: string; points: number; breakdown: Record<string, number> }[];
  bySport: Record<string, unknown>;
  updatedAt: string;
}

// Minimal in-memory stand-in for the Firestore API used by recompute.ts.
// It applies writes, enforces update-on-existing-document and only supports `==` filters.
function fakeDb(initial: Record<string, Record<string, Doc>> = {}) {
  const data: Record<string, Record<string, Doc>> = {};
  for (const [name, docs] of Object.entries(initial)) {
    data[name] = Object.fromEntries(Object.entries(docs).map(([id, doc]) => [id, { ...doc }]));
  }
  const writes: Write[] = [];
  let commits = 0;

  const collectionDocs = (name: string): Record<string, Doc> => {
    if (!data[name]) data[name] = {};
    return data[name];
  };
  const patchOrThrow = (path: string, value: unknown) => {
    const [name, id] = path.split('/');
    const docs = collectionDocs(name);
    if (!docs[id]) throw new Error(`NOT_FOUND: ${path}`);
    docs[id] = { ...docs[id], ...(value as Doc) };
  };

  const db = {
    collection(name: string) {
      return {
        where(field: string, op: string, value: unknown) {
          if (op !== '==') throw new Error(`fakeDb only supports == filters, got ${op}`);
          return {
            async get() {
              const entries = Object.entries(data[name] ?? {}).filter(([, doc]) => doc[field] === value);
              return { docs: entries.map(([id, doc]) => ({ id, data: () => ({ ...doc }) })) };
            },
          };
        },
        doc(id: string) {
          return {
            id,
            path: `${name}/${id}`,
            async get() {
              const doc = data[name]?.[id];
              return { exists: doc !== undefined, id, data: () => (doc ? { ...doc } : undefined) };
            },
            async set(value: unknown, opts?: unknown) {
              writes.push({ type: 'set', path: `${name}/${id}`, value, opts });
              const docs = collectionDocs(name);
              const current = docs[id];
              const merge = Boolean((opts as { merge?: boolean } | undefined)?.merge);
              docs[id] = merge && current ? { ...current, ...(value as Doc) } : { ...(value as Doc) };
            },
          };
        },
      };
    },
    batch() {
      const pending: Write[] = [];
      return {
        update(ref: { path: string }, value: unknown) {
          const [name, id] = ref.path.split('/');
          if (!collectionDocs(name)[id]) throw new Error(`NOT_FOUND: ${ref.path}`);
          pending.push({ type: 'update', path: ref.path, value });
        },
        async commit() {
          commits++;
          for (const w of pending) patchOrThrow(w.path, w.value);
          writes.push(...pending);
        },
      };
    },
  };
  return { db: db as unknown as Firestore, writes, data, commits: () => commits };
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
  it('writes the engine knockout plan in one batch and updates those documents', async () => {
    const initial = {
      matches: {
        sf1: { editionId: 'e', teamAId: 'TBD', teamBId: 'TBD' },
        sf2: { editionId: 'e', teamAId: 'TBD', teamBId: 'TBD' },
      },
    };
    const { db, writes, data, commits } = fakeDb(initial);
    await autoAssignEditionKnockouts(db, group(), [SPORT] as unknown as Sport[]);
    expect(commits()).toBe(1);
    expect(writes).toEqual([
      { type: 'update', path: 'matches/sf1', value: { teamAId: 'T1', teamBId: 'T4' } },
      { type: 'update', path: 'matches/sf2', value: { teamAId: 'T2', teamBId: 'T3' } },
    ]);
    expect(data.matches.sf1).toMatchObject({ teamAId: 'T1', teamBId: 'T4' });
    expect(data.matches.sf2).toMatchObject({ teamAId: 'T2', teamBId: 'T3' });
  });

  it('writes nothing when there is nothing to assign', async () => {
    const { db, writes, commits } = fakeDb();
    await autoAssignEditionKnockouts(db, [], [SPORT] as unknown as Sport[]);
    expect(commits()).toBe(0);
    expect(writes).toEqual([]);
  });
});

describe('recomputeEdition', () => {
  it('filters by edition, applies the edition points table and merges standings/{editionId}', async () => {
    const initial = {
      editions: {
        e: { year: 2027, pointsTable: { 1: 11, 2: 5 } },
        other: { year: 2027 },
      },
      sections: {
        'sec-a': { editionId: 'e', id: 'sec-a', noId: 'sec-a', name: 'Section A', sportIds: ['s-e'] },
        'sec-b': { editionId: 'e', id: 'sec-b', noId: 'sec-b', name: 'Section B', sportIds: ['s-e'] },
        'sec-x': { editionId: 'other', id: 'sec-x', noId: 'sec-x', name: 'Section X', sportIds: ['s-o'] },
        'sec-y': { editionId: 'other', id: 'sec-y', noId: 'sec-y', name: 'Section Y', sportIds: ['s-o'] },
      },
      sports: {
        's-e': { editionId: 'e', id: 's-e', groups: ['Group 1'], scoring: { win: 3, draw: 1 }, statType: 'goals' },
        's-o': { editionId: 'other', id: 's-o', groups: ['Group 1'], scoring: { win: 3, draw: 1 }, statType: 'goals' },
      },
      matches: {
        'm-e': {
          editionId: 'e', sportId: 's-e', stage: 'Group 1', status: 'finished',
          teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 1, scoreB: 0,
        },
        'f-e': {
          editionId: 'e', sportId: 's-e', stage: 'F', status: 'finished',
          teamAId: 'sec-a', teamBId: 'sec-b', scoreA: 2, scoreB: 0,
        },
        'm-o': {
          editionId: 'other', sportId: 's-o', stage: 'Group 1', status: 'finished',
          teamAId: 'sec-x', teamBId: 'sec-y', scoreA: 1, scoreB: 0,
        },
      },
    };
    const { db, writes, data } = fakeDb(initial);
    await recomputeEdition(db, 'e');

    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      type: 'set',
      path: 'standings/e',
      opts: { merge: true },
    });
    const saved = writes[0].value as SavedStandings;
    expect(saved.updatedAt).toEqual(expect.any(String));
    expect(Object.keys(saved.bySport)).toEqual(['s-e']);
    expect(saved.overall).toEqual([
      { sectionId: 'sec-a', points: 11, breakdown: { 's-e': 11 } },
      { sectionId: 'sec-b', points: 5, breakdown: { 's-e': 5 } },
    ]);
    expect(saved.bySport['s-e']).toMatchObject([
      { sectionId: 'sec-a', placement: 1 },
      { sectionId: 'sec-b', placement: 2 },
    ]);
    expect(data.standings.e).toMatchObject({ overall: saved.overall, bySport: saved.bySport });
    expect(data.standings.other).toBeUndefined();
  });
});
