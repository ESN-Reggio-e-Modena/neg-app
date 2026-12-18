import {
  collection, doc, getDoc, setDoc, deleteDoc, getDocs, query, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { setCurrentEditionId } from '@/lib/firestore';
import { recomputeAndSaveStandings } from '@/lib/recomputeStandings';
import { makeNoId } from '@/lib/scoring';
import type { Edition, Sport, Section, Match, MatchStatus } from '@/types';

// Everything seeded by this script is scoped to DEMO_EDITION_ID so it can
// be wiped without touching user-created data. All names and places are fictional.
export const DEMO_EDITION_ID = 'demo';

const EDITION: Omit<Edition, 'id'> = {
  year: 2027,
  city: 'Exampleville',
  country: 'Italy',
  startDate: '2027-05-28',
  endDate: '2027-05-30',
  description:
    'NEG 2027 — demo edition of the National Erasmus Games. Fictional city, teams, venues and schedule for trying the app locally.',
  coverImageUrl: '',
  openingCeremonyDate: '2027-05-28T15:00',
  pointsTable: { 1: 9, 2: 6, 3: 4, 4: 3, 5: 2, 6: 1 },
  tagline: 'National Erasmus Games 2027 — Exampleville, Italy',
  venues: [
    {
      name: 'Example Sports Hall',
      address: '1 Example Road, Exampleville, Italy',
    },
    {
      name: 'Example Indoor Arena',
      address: '2 Example Road, Exampleville, Italy',
    },
    {
      name: 'Example Beach Arena',
      address: '3 Seafront Walk, Exampleville, Italy',
    },
  ],
  organizers: [
    { name: 'NEG Demo Organisers', role: 'Main Organiser' },
    { name: 'Exampleville Local Team', role: 'Local Organiser' },
    { name: 'NEG Demo Sports Committee', role: 'Sports Coordination' },
  ],
  partners: [],
};

// ─── Sport IDs ───────────────────────────────────────────────────────────────
const SPORT_FUTSAL   = 'sp-futsal';
const SPORT_VOLLEY   = 'sp-volleyball';
const SPORT_BASKET   = 'sp-basket';
const SPORT_BEACH    = 'sp-beach';

const SPORTS: (Omit<Sport, 'editionId'>)[] = [
  {
    id: SPORT_FUTSAL,
    name: 'Futsal 5v5',
    icon: '⚽',
    active: true,
    groups: ['Group 1', 'Group 2', 'Group 3', 'Group 4'],
    scoring: { win: 3, draw: 1 },
    statType: 'goals',
    advancing: 8,
  },
  {
    id: SPORT_VOLLEY,
    name: 'Volleyball 6v6',
    icon: '🏐',
    active: true,
    groups: ['Group 1', 'Group 2', 'Group 3'],
    scoring: { win: 3, draw: null },
    statType: 'sets',
    advancing: 8,
  },
  {
    id: SPORT_BASKET,
    name: 'Street Basket 3v3',
    icon: '🏀',
    active: true,
    groups: ['Group 1', 'Group 2'],
    scoring: { win: 3, draw: 1 },
    statType: 'points',
    advancing: 4,
  },
  {
    id: SPORT_BEACH,
    name: 'Beach Volley 3v3',
    icon: '🏖️',
    active: true,
    groups: ['Group 1', 'Group 2', 'Group 3'],
    scoring: { win: 3, draw: null },
    statType: 'sets',
    advancing: 8,
  },
];

// ─── Section helpers ─────────────────────────────────────────────────────────
// slugify: lowercase, non-alphanumeric → '-', trim leading/trailing '-'
function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function makeId(name: string): string {
  return 'demo-sec-' + slugify(name);
}

// ─── Raw section roster per sport+group ──────────────────────────────────────
// Key: sportId → groupLabel → fictional section names
const SPORT_GROUP_NAMES: Record<string, Record<string, string[]>> = {
  [SPORT_FUTSAL]: {
    'Group 1': ['ESN Aurora', 'ESN Beacon', 'ESN Cedar 1'],
    'Group 2': ['ESN Cedar 2', 'ESN Delta', 'ESN Ember'],
    'Group 3': ['ESN Fjord', 'ESN Grove', 'ESN Cedar 3'],
    'Group 4': ['ESN Harbor', 'ESN Ivory', 'ESN Juniper', 'ESN Kestrel'],
  },
  [SPORT_VOLLEY]: {
    'Group 1': ['ESN Cedar 1', 'ESN Fjord 1', 'ESN Lumen', 'ESN Aurora'],
    'Group 2': ['ESN Cedar 2', 'ESN Beacon', 'ESN Fjord 2', 'ESN Ivory'],
    'Group 3': ['ESN Grove', 'ESN Meadow', 'ESN Delta', 'ESN Cedar 3', 'ESN Nova'],
  },
  [SPORT_BASKET]: {
    'Group 1': ['ESN Cedar 1', 'ESN Delta', 'ESN Opal', 'ESN Lumen', 'ESN Grove'],
    'Group 2': ['ESN Nova', 'ESN Ember', 'ESN Juniper', 'ESN Cedar 2', 'ESN Fjord', 'ESN Aurora'],
  },
  [SPORT_BEACH]: {
    'Group 1': ['ESN Pine 1', 'ESN Grove 2', 'ESN Lumen', 'ESN Harbor'],
    'Group 2': ['ESN Pine 2', 'ESN Ember 1', 'ESN Kestrel', 'ESN Cedar', 'ESN Quartz'],
    'Group 3': ['ESN Grove 1', 'ESN Juniper', 'ESN Ridge', 'ESN Ember 2', 'ESN Solstice'],
  },
};

// Build the deduplicated section registry.
// One doc per distinct name; sportIds is the union of all sports the name appears in.
function buildSections(): (Omit<Section, 'editionId'>)[] {
  // Map: name → Set<sportId>
  const nameToSports = new Map<string, Set<string>>();
  for (const [sportId, groups] of Object.entries(SPORT_GROUP_NAMES)) {
    for (const names of Object.values(groups)) {
      for (const name of names) {
        if (!nameToSports.has(name)) nameToSports.set(name, new Set());
        nameToSports.get(name)!.add(sportId);
      }
    }
  }
  // Stable sort by id so the output is deterministic
  const entries = [...nameToSports.entries()].sort((a, b) => makeId(a[0]).localeCompare(makeId(b[0])));
  return entries.map(([name, sports]) => ({
    id: makeId(name),
    noId: makeNoId(name),
    name,
    country: 'Italy',
    flagEmoji: '🇮🇹',
    logoUrl: '',
    sportIds: [...sports].sort(),
  }));
}

const SECTIONS: (Omit<Section, 'editionId'>)[] = buildSections();

// Look up a section's id by name (used when building match fixtures).
const nameToId = new Map<string, string>(SECTIONS.map(s => [s.name, s.id]));
function sid(name: string): string {
  const id = nameToId.get(name);
  if (!id) throw new Error(`Unknown section name: "${name}"`);
  return id;
}

// ─── Venues ──────────────────────────────────────────────────────────────────
const VENUE_FUTSAL  = 'Example Sports Hall';
const VENUE_VOLLEY  = 'Example Indoor Arena';
const VENUE_BASKET  = 'Example Indoor Arena';
const VENUE_BEACH   = 'Example Beach Arena';

// ─── Match generation ────────────────────────────────────────────────────────
function dt(day: number, hour: number, minute: number): string {
  return `2027-05-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function makeMatch(
  id: string,
  sportId: string,
  teamAId: string,
  teamBId: string,
  stage: string,
  venue: string,
  datetime: string,
): Omit<Match, 'editionId'> {
  return {
    id,
    sportId,
    teamAId,
    teamBId,
    stage,
    venue,
    datetime,
    status: 'upcoming' as MatchStatus,
    scoreA: 0,
    scoreB: 0,
  };
}

// Round-robin helper: generate all n*(n-1)/2 pairings for a group.
// Match ids: m-demo-{sport}-{groupSlug}-{i} (prefixed so other editions cannot collide)
function roundRobin(
  sportId: string,
  groupLabel: string,
  sectionIds: string[],
  venue: string,
  startDt: string,
): Omit<Match, 'editionId'>[] {
  const slug = slugify('demo-' + sportId.replace(/^sp-/, '') + '-' + groupLabel);
  const matches: Omit<Match, 'editionId'>[] = [];
  let i = 0;
  for (let a = 0; a < sectionIds.length; a++) {
    for (let b = a + 1; b < sectionIds.length; b++) {
      matches.push(makeMatch(
        `m-${slug}-${++i}`,
        sportId,
        sectionIds[a],
        sectionIds[b],
        groupLabel,
        venue,
        startDt,
      ));
    }
  }
  return matches;
}

// Playoff skeleton: QF × (advancing/2), SF × 2, 3rd × 1, F × 1.
// advancing must be even. All teamAId/teamBId = 'TBD'.
function playoffSkeleton(sportId: string, advancing: number, venue: string, startDt: string): Omit<Match, 'editionId'>[] {
  if (advancing % 2 !== 0) throw new Error(`playoffSkeleton: advancing must be even, got ${advancing}`);
  const prefix = 'demo-' + sportId.replace(/^sp-/, '');
  const matches: Omit<Match, 'editionId'>[] = [];
  const qf = Math.floor(advancing / 2); // e.g. 8 advancing → 4 QFs
  for (let i = 1; i <= qf; i++) {
    matches.push(makeMatch(`m-${prefix}-qf${i}`, sportId, 'TBD', 'TBD', 'QF', venue, startDt));
  }
  matches.push(makeMatch(`m-${prefix}-sf1`, sportId, 'TBD', 'TBD', 'SF', venue, startDt));
  matches.push(makeMatch(`m-${prefix}-sf2`, sportId, 'TBD', 'TBD', 'SF', venue, startDt));
  matches.push(makeMatch(`m-${prefix}-3rd`, sportId, 'TBD', 'TBD', '3rd', venue, startDt));
  matches.push(makeMatch(`m-${prefix}-f`,   sportId, 'TBD', 'TBD', 'F',   venue, startDt));
  return matches;
}

function buildMatches(): Omit<Match, 'editionId'>[] {
  const all: Omit<Match, 'editionId'>[] = [];

  // ── Futsal ──────────────────────────────────────────────────────────────────
  // Group stage: round-robin per group, plausible start times
  all.push(...roundRobin(SPORT_FUTSAL, 'Group 1', SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 1'].map(sid), VENUE_FUTSAL, dt(29, 9, 0)));
  all.push(...roundRobin(SPORT_FUTSAL, 'Group 2', SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 2'].map(sid), VENUE_FUTSAL, dt(29, 10, 30)));
  all.push(...roundRobin(SPORT_FUTSAL, 'Group 3', SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 3'].map(sid), VENUE_FUTSAL, dt(29, 12, 0)));
  all.push(...roundRobin(SPORT_FUTSAL, 'Group 4', SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 4'].map(sid), VENUE_FUTSAL, dt(30, 9, 0)));
  // Playoffs (advancing=8 → 4 QFs)
  all.push(...playoffSkeleton(SPORT_FUTSAL, 8, VENUE_FUTSAL, dt(30, 14, 0)));

  // ── Volleyball ──────────────────────────────────────────────────────────────
  all.push(...roundRobin(SPORT_VOLLEY, 'Group 1', SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 1'].map(sid), VENUE_VOLLEY, dt(29, 9, 0)));
  all.push(...roundRobin(SPORT_VOLLEY, 'Group 2', SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 2'].map(sid), VENUE_VOLLEY, dt(29, 11, 0)));
  all.push(...roundRobin(SPORT_VOLLEY, 'Group 3', SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 3'].map(sid), VENUE_VOLLEY, dt(30, 9, 0)));
  // Playoffs (advancing=8 → 4 QFs)
  all.push(...playoffSkeleton(SPORT_VOLLEY, 8, VENUE_VOLLEY, dt(30, 15, 0)));

  // ── Street Basket ────────────────────────────────────────────────────────────
  all.push(...roundRobin(SPORT_BASKET, 'Group 1', SPORT_GROUP_NAMES[SPORT_BASKET]['Group 1'].map(sid), VENUE_BASKET, dt(29, 9, 0)));
  all.push(...roundRobin(SPORT_BASKET, 'Group 2', SPORT_GROUP_NAMES[SPORT_BASKET]['Group 2'].map(sid), VENUE_BASKET, dt(29, 12, 0)));
  // Playoffs (advancing=4 → 2 QFs)
  all.push(...playoffSkeleton(SPORT_BASKET, 4, VENUE_BASKET, dt(30, 15, 0)));

  // ── Beach Volley ─────────────────────────────────────────────────────────────
  all.push(...roundRobin(SPORT_BEACH, 'Group 1', SPORT_GROUP_NAMES[SPORT_BEACH]['Group 1'].map(sid), VENUE_BEACH, dt(29, 9, 0)));
  all.push(...roundRobin(SPORT_BEACH, 'Group 2', SPORT_GROUP_NAMES[SPORT_BEACH]['Group 2'].map(sid), VENUE_BEACH, dt(29, 11, 0)));
  all.push(...roundRobin(SPORT_BEACH, 'Group 3', SPORT_GROUP_NAMES[SPORT_BEACH]['Group 3'].map(sid), VENUE_BEACH, dt(30, 9, 0)));
  // Playoffs (advancing=8 → 4 QFs)
  all.push(...playoffSkeleton(SPORT_BEACH, 8, VENUE_BEACH, dt(30, 15, 0)));

  return all;
}

// ─── Firebase helpers ────────────────────────────────────────────────────────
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

// Sports use the fixed ids expected by the public sport pages (SITE.sportPageIds).
// Firestore document ids are global, so refuse to take over a sport owned by another edition.
async function assertDemoSportIdsAvailable(): Promise<void> {
  for (const sport of SPORTS) {
    const snap = await getDoc(doc(db, 'sports', sport.id));
    if (!snap.exists()) continue;
    const owner = snap.data().editionId;
    if (owner !== DEMO_EDITION_ID) {
      throw new Error(
        `Seed refused: sports/${sport.id} belongs to edition "${String(owner)}". ` +
        `Remove that sport or reset your local emulator data before seeding the demo.`,
      );
    }
  }
}

export async function seedDemoData({ setAsCurrent = true }: { setAsCurrent?: boolean } = {}): Promise<SeedSummary> {
  await assertDemoSportIdsAvailable();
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

  // Initial standings snapshot.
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
