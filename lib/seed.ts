import {
  collection, doc, setDoc, deleteDoc, getDocs, query, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { setCurrentEditionId } from './firestore';
import { recomputeAndSaveStandings } from './standings';
import type { Edition, Sport, Section, Match, MatchStatus } from '@/types';

// Everything seeded by this script is scoped to DEMO_EDITION_ID so it can
// be wiped without touching user-created data.
export const DEMO_EDITION_ID = '2026';

const EDITION: Omit<Edition, 'id'> = {
  year: 2026,
  city: 'Porto',
  country: 'Portugal',
  startDate: '2026-05-28',
  endDate: '2026-05-31',
  description:
    'IEG 2026 brings together ESN sections from across Europe for four days of sport, friendship and culture in Porto.',
  coverImageUrl: '',
  openingCeremonyDate: '2026-05-28T15:00',
};

// ─── Sport IDs (used both in SPORTS and in match generation) ─────────────────
const SPORT_VOLLEY = 'sp-volleyball';
const SPORT_BASKET = 'sp-basketball';
const SPORT_FUTSAL = 'sp-futsal';

const SPORTS: (Omit<Sport, 'editionId'>)[] = [
  { id: SPORT_VOLLEY, name: 'Volleyball',     icon: '🏐', format: 'group-knockout', active: true },
  { id: SPORT_BASKET, name: 'Basketball',     icon: '🏀', format: 'group-knockout', active: true },
  { id: SPORT_FUTSAL, name: 'Futsal',         icon: '⚽', format: 'group-knockout', active: true },
];

// ─── Sections ────────────────────────────────────────────────────────────────
// 12 distinct sections; each opts in to the sports it actually fields a team in.
// Volleyball uses 10; basketball uses 6; futsal uses 7.
const SEC_POLAND      = 'sec-poland';
const SEC_SWITZERLAND = 'sec-switzerland';
const SEC_ITALY       = 'sec-italy';
const SEC_GERMANY     = 'sec-germany';
const SEC_SWEDEN      = 'sec-sweden';
const SEC_PORTUGAL    = 'sec-portugal';
const SEC_ROMANIA     = 'sec-romania';
const SEC_NETHERLANDS = 'sec-netherlands';
const SEC_MONTPELLIER = 'sec-montpellier';
const SEC_BARCELONA   = 'sec-barcelona';
const SEC_ROME        = 'sec-rome';
const SEC_DENMARK     = 'sec-denmark';

const ALL_THREE = [SPORT_VOLLEY, SPORT_BASKET, SPORT_FUTSAL];
const VOLLEY_ONLY = [SPORT_VOLLEY];
const FUTSAL_ONLY = [SPORT_FUTSAL];
const BASKET_AND_FUTSAL = [SPORT_BASKET, SPORT_FUTSAL];

const SECTIONS: (Omit<Section, 'editionId'>)[] = [
  { id: SEC_POLAND,      name: 'ESN Poland',      country: 'Poland',         flagEmoji: '🇵🇱', logoUrl: '', sportIds: ALL_THREE },
  { id: SEC_SWITZERLAND, name: 'ESN Switzerland', country: 'Switzerland',    flagEmoji: '🇨🇭', logoUrl: '', sportIds: ALL_THREE },
  { id: SEC_ITALY,       name: 'ESN Italy',       country: 'Italy',          flagEmoji: '🇮🇹', logoUrl: '', sportIds: ALL_THREE },
  { id: SEC_GERMANY,     name: 'ESN Germany',     country: 'Germany',        flagEmoji: '🇩🇪', logoUrl: '', sportIds: VOLLEY_ONLY },
  { id: SEC_SWEDEN,      name: 'ESN Sweden',      country: 'Sweden',         flagEmoji: '🇸🇪', logoUrl: '', sportIds: VOLLEY_ONLY },
  { id: SEC_PORTUGAL,    name: 'ESN Portugal',    country: 'Portugal',       flagEmoji: '🇵🇹', logoUrl: '', sportIds: ALL_THREE },
  { id: SEC_ROMANIA,     name: 'ESN Romania',     country: 'Romania',        flagEmoji: '🇷🇴', logoUrl: '', sportIds: VOLLEY_ONLY },
  { id: SEC_NETHERLANDS, name: 'ESN Netherlands', country: 'Netherlands',    flagEmoji: '🇳🇱', logoUrl: '', sportIds: VOLLEY_ONLY },
  { id: SEC_MONTPELLIER, name: 'ESN Montpellier', country: 'France',         flagEmoji: '🇫🇷', logoUrl: '', sportIds: VOLLEY_ONLY },
  { id: SEC_BARCELONA,   name: 'ESN Barcelona',   country: 'Spain',          flagEmoji: '🇪🇸', logoUrl: '', sportIds: ALL_THREE },
  { id: SEC_ROME,        name: 'ESN Rome',        country: 'Italy',          flagEmoji: '🇮🇹', logoUrl: '', sportIds: FUTSAL_ONLY },
  { id: SEC_DENMARK,     name: 'ESN Denmark',     country: 'Denmark',        flagEmoji: '🇩🇰', logoUrl: '', sportIds: BASKET_AND_FUTSAL },
];

// ─── Venues ──────────────────────────────────────────────────────────────────
const VENUE_FUTSAL     = 'Sports Centre — P.PORTO';
const VENUE_BASKETBALL = 'Sports Faculty FADEUP';
const VENUE_VOLLEYBALL = 'Sports Faculty FADEUP';

// ─── Draw slot configuration ─────────────────────────────────────────────────
// Defines the numbered slot placeholders for each sport's group(s).
// The Draw admin page uses this to know what positions to display.
// Match team IDs reference these slots until the draw is applied.
export const DRAW_CONFIG: Record<string, { groups: Record<string, string[]> }> = {
  [SPORT_FUTSAL]: {
    groups: {
      'Group A': [
        'slot-futsal-1', 'slot-futsal-2', 'slot-futsal-3', 'slot-futsal-4',
        'slot-futsal-5', 'slot-futsal-6', 'slot-futsal-7',
      ],
    },
  },
  [SPORT_BASKET]: {
    groups: {
      'Group A': [
        'slot-basketball-1', 'slot-basketball-2', 'slot-basketball-3',
        'slot-basketball-4', 'slot-basketball-5', 'slot-basketball-6',
      ],
    },
  },
  [SPORT_VOLLEY]: {
    groups: {
      'Group A': [
        'slot-volleyball-1', 'slot-volleyball-2', 'slot-volleyball-3',
        'slot-volleyball-4', 'slot-volleyball-5',
      ],
      'Group B': [
        'slot-volleyball-6', 'slot-volleyball-7', 'slot-volleyball-8',
        'slot-volleyball-9', 'slot-volleyball-10',
      ],
    },
  },
};

// ─── Match generation ────────────────────────────────────────────────────────
// Datetime format: yyyy-mm-ddThh:mm (same as datetime-local inputs).
function dt(day: number, hour: number, minute: number): string {
  return `2026-05-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

interface MatchDef {
  id: string;
  sportId: string;
  teamAId: string;
  teamBId: string;
  stage: string;
  venue: string;
  datetime: string;
}

function expandMatch(def: MatchDef): Omit<Match, 'editionId'> {
  return {
    id: def.id,
    sportId: def.sportId,
    teamAId: def.teamAId,
    teamBId: def.teamBId,
    stage: def.stage,
    venue: def.venue,
    datetime: def.datetime,
    status: 'upcoming' as MatchStatus,
    scoreA: 0,
    scoreB: 0,
  };
}

// Slot helpers — reference the numbered positions.
const fs = (n: number) => `slot-futsal-${n}`;
const bb = (n: number) => `slot-basketball-${n}`;
const vb = (n: number) => `slot-volleyball-${n}`;

// ─── Futsal schedule (6 teams, 1 group) ──────────────────────────────────────
function futsalMatches(): MatchDef[] {
  let n = 0;
  const m = (day: number, h: number, min: number, a: number, b: number, stage: string): MatchDef => ({
    id: `m-fs-${++n}`,
    sportId: SPORT_FUTSAL,
    teamAId: fs(a),
    teamBId: fs(b),
    stage,
    venue: VENUE_FUTSAL,
    datetime: dt(day, h, min),
  });

  return [
    // ── Friday 29 May ──
    m(29, 10,  0, 1, 2, 'Group A'),
    m(29, 10, 40, 3, 4, 'Group A'),
    m(29, 11, 20, 5, 6, 'Group A'),
    m(29, 12,  0, 1, 7, 'Group A'),
    m(29, 12, 40, 2, 3, 'Group A'),
    m(29, 14, 20, 4, 5, 'Group A'),
    m(29, 15,  0, 6, 7, 'Group A'),
    m(29, 15, 40, 1, 3, 'Group A'),
    m(29, 16, 20, 2, 5, 'Group A'),
    // ── Saturday 30 May ──
    m(30, 10,  0, 2, 6, 'Group A'),
    m(30, 10, 40, 4, 7, 'Group A'),
    m(30, 11, 20, 3, 5, 'Group A'),
    m(30, 12,  0, 1, 4, 'Group A'),
    m(30, 12, 40, 3, 6, 'Group A'),
    // SFs (teams TBD until group stage finishes)
    { id: `m-fs-sf1`, sportId: SPORT_FUTSAL, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_FUTSAL, datetime: dt(30, 15, 20) },
    { id: `m-fs-sf2`, sportId: SPORT_FUTSAL, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_FUTSAL, datetime: dt(30, 16,  0) },
    // ── Sunday 31 May ──
    { id: `m-fs-3rd`, sportId: SPORT_FUTSAL, teamAId: 'TBD', teamBId: 'TBD', stage: '3rd', venue: VENUE_FUTSAL, datetime: dt(31, 10, 0) },
    { id: `m-fs-f`,   sportId: SPORT_FUTSAL, teamAId: 'TBD', teamBId: 'TBD', stage: 'F',   venue: VENUE_FUTSAL, datetime: dt(31, 10, 40) },
  ];
}

// ─── Basketball schedule (6 teams, 1 group) ──────────────────────────────────
function basketballMatches(): MatchDef[] {
  let n = 0;
  const m = (day: number, h: number, min: number, a: number, b: number, stage: string): MatchDef => ({
    id: `m-bb-${++n}`,
    sportId: SPORT_BASKET,
    teamAId: bb(a),
    teamBId: bb(b),
    stage,
    venue: VENUE_BASKETBALL,
    datetime: dt(day, h, min),
  });

  return [
    // ── Friday 29 May ──
    m(29, 10,  0, 1, 6, 'Group A'),
    m(29, 10, 20, 2, 5, 'Group A'),
    m(29, 10, 40, 3, 4, 'Group A'),
    m(29, 11,  0, 1, 5, 'Group A'),
    m(29, 11, 20, 6, 4, 'Group A'),
    m(29, 11, 40, 2, 3, 'Group A'),
    m(29, 12,  0, 1, 4, 'Group A'),
    m(29, 12, 20, 5, 3, 'Group A'),
    m(29, 12, 40, 6, 2, 'Group A'),
    m(29, 15,  0, 1, 3, 'Group A'),
    m(29, 15, 20, 4, 2, 'Group A'),
    m(29, 15, 40, 5, 6, 'Group A'),
    m(29, 16,  0, 1, 2, 'Group A'),
    m(29, 16, 20, 3, 6, 'Group A'),
    m(29, 16, 40, 4, 5, 'Group A'),
    // ── Saturday 30 May ── SFs only
    { id: `m-bb-sf1`, sportId: SPORT_BASKET, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_BASKETBALL, datetime: dt(30, 16,  0) },
    { id: `m-bb-sf2`, sportId: SPORT_BASKET, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_BASKETBALL, datetime: dt(30, 16, 20) },
    // ── Sunday 31 May ──
    { id: `m-bb-3rd`, sportId: SPORT_BASKET, teamAId: 'TBD', teamBId: 'TBD', stage: '3rd', venue: VENUE_BASKETBALL, datetime: dt(31, 10, 0) },
    { id: `m-bb-f`,   sportId: SPORT_BASKET, teamAId: 'TBD', teamBId: 'TBD', stage: 'F',   venue: VENUE_BASKETBALL, datetime: dt(31, 11, 20) },
  ];
}

// ─── Volleyball schedule (10 teams, 2 groups of 5) ───────────────────────────
// Group A: slots 1-5, Group B: slots 6-10.
// Two simultaneous matches per time slot (one from each group).
function volleyballMatches(): MatchDef[] {
  let n = 0;
  const m = (day: number, h: number, min: number, a: number, b: number, stage: string): MatchDef => ({
    id: `m-vb-${++n}`,
    sportId: SPORT_VOLLEY,
    teamAId: vb(a),
    teamBId: vb(b),
    stage,
    venue: VENUE_VOLLEYBALL,
    datetime: dt(day, h, min),
  });

  return [
    // ── Friday 29 May ──
    // 10:00 – Group A: 2v5, Group B: 7v10
    m(29, 10,  0, 2,  5, 'Group A'),
    m(29, 10,  0, 7, 10, 'Group B'),
    // 10:40 – Group A: 3v4, Group B: 8v9
    m(29, 10, 40, 3,  4, 'Group A'),
    m(29, 10, 40, 8,  9, 'Group B'),
    // 11:20 – Group A: 1v5, Group B: 6v10
    m(29, 11, 20, 1,  5, 'Group A'),
    m(29, 11, 20, 6, 10, 'Group B'),
    // 12:00 – Group A: 2v3, Group B: 7v8
    m(29, 12,  0, 2,  3, 'Group A'),
    m(29, 12,  0, 7,  8, 'Group B'),
    // 15:00 – Group A: 1v4, Group B: 6v9
    m(29, 15,  0, 1,  4, 'Group A'),
    m(29, 15,  0, 6,  9, 'Group B'),
    // 15:40 – Group A: 5v3, Group B: 10v8
    m(29, 15, 40, 5,  3, 'Group A'),
    m(29, 15, 40,10,  8, 'Group B'),
    // 16:20 – Group A: 4v2, Group B: 6v7
    m(29, 16, 20, 4,  2, 'Group A'),
    m(29, 16, 20, 6,  7, 'Group B'),

    // ── Saturday 30 May ──
    // 10:00 – Group A: 1v3, Group B: 9v7
    m(30, 10,  0, 1,  3, 'Group A'),
    m(30, 10,  0, 9,  7, 'Group B'),
    // 10:40 – Group A: 4v5, Group B: 6v8
    m(30, 10, 40, 4,  5, 'Group A'),
    m(30, 10, 40, 6,  8, 'Group B'),
    // 11:20 – Group A: 1v2, Group B: 9v10
    m(30, 11, 20, 1,  2, 'Group A'),
    m(30, 11, 20, 9, 10, 'Group B'),

    // SFs
    { id: `m-vb-sf1`, sportId: SPORT_VOLLEY, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_VOLLEYBALL, datetime: dt(30, 15, 0) },
    { id: `m-vb-sf2`, sportId: SPORT_VOLLEY, teamAId: 'TBD', teamBId: 'TBD', stage: 'SF', venue: VENUE_VOLLEYBALL, datetime: dt(30, 15, 40) },

    // ── Sunday 31 May ──
    { id: `m-vb-3rd`, sportId: SPORT_VOLLEY, teamAId: 'TBD', teamBId: 'TBD', stage: '3rd', venue: VENUE_VOLLEYBALL, datetime: dt(31, 10, 0) },
    { id: `m-vb-f`,   sportId: SPORT_VOLLEY, teamAId: 'TBD', teamBId: 'TBD', stage: 'F',   venue: VENUE_VOLLEYBALL, datetime: dt(31, 12, 0) },
  ];
}

function buildMatches(): Omit<Match, 'editionId'>[] {
  return [
    ...volleyballMatches(),
    ...basketballMatches(),
    ...futsalMatches(),
  ].map(expandMatch);
}

async function deleteByEdition(collectionName: string, editionId: string): Promise<void> {
  const snap = await getDocs(query(collection(db, collectionName), where('editionId', '==', editionId)));
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function wipeDemoData(): Promise<void> {
  await Promise.all([
    deleteByEdition('matches', DEMO_EDITION_ID),
    deleteByEdition('sports', DEMO_EDITION_ID),
    deleteByEdition('sections', DEMO_EDITION_ID),
  ]);
  await Promise.all([
    deleteDoc(doc(db, 'editions', DEMO_EDITION_ID)).catch(() => {}),
    deleteDoc(doc(db, 'standings', DEMO_EDITION_ID)).catch(() => {}),
    deleteDoc(doc(db, 'draws', DEMO_EDITION_ID)).catch(() => {}),
  ]);
}

export interface SeedSummary {
  sports: number;
  sections: number;
  matches: number;
}

export async function seedDemoData({ setAsCurrent = true }: { setAsCurrent?: boolean } = {}): Promise<SeedSummary> {
  // Clean first so seed is idempotent.
  await wipeDemoData();

  // Edition
  await setDoc(doc(db, 'editions', DEMO_EDITION_ID), EDITION);

  const MATCHES = buildMatches();

  // Sports + sections + matches in one batch.
  const batch = writeBatch(db);
  for (const s of SPORTS) {
    const { id, ...rest } = s;
    batch.set(doc(db, 'sports', id), { ...rest, editionId: DEMO_EDITION_ID });
  }
  for (const s of SECTIONS) {
    const { id, ...rest } = s;
    batch.set(doc(db, 'sections', id), { ...rest, editionId: DEMO_EDITION_ID });
  }
  for (const m of MATCHES) {
    const { id, ...rest } = m;
    batch.set(doc(db, 'matches', id), { ...rest, editionId: DEMO_EDITION_ID });
  }
  await batch.commit();

  if (setAsCurrent) {
    await setCurrentEditionId(DEMO_EDITION_ID);
  }

  // Initial standings snapshot — matches recompute, so the dashboard shows live
  // totals without waiting for the next manual mutation or Cloud Function run.
  const sportsForCompute: Sport[] = SPORTS.map(({ id, ...rest }) => ({ ...rest, id, editionId: DEMO_EDITION_ID }));
  const sectionsForCompute: Section[] = SECTIONS.map(({ id, ...rest }) => ({ ...rest, id, editionId: DEMO_EDITION_ID }));
  const matchesForCompute: Match[] = MATCHES.map(({ id, ...rest }) => ({ ...rest, id, editionId: DEMO_EDITION_ID }));
  await recomputeAndSaveStandings(matchesForCompute, sportsForCompute, sectionsForCompute, DEMO_EDITION_ID);

  return {
    sports: SPORTS.length,
    sections: SECTIONS.length,
    matches: MATCHES.length,
  };
}
