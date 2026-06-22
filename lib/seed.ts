import {
  collection, doc, setDoc, deleteDoc, getDocs, query, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { setCurrentEditionId } from './firestore';
import { recomputeAndSaveStandings } from './standings';
import { makeNoId } from '@/lib/scoring';
import type { Edition, Sport, Section, Match, MatchStatus } from '@/types';

// Everything seeded by this script is scoped to DEMO_EDITION_ID so it can
// be wiped without touching user-created data.
export const DEMO_EDITION_ID = '2026';

const EDITION: Omit<Edition, 'id'> = {
  year: 2026,
  city: 'Cesenatico',
  country: 'Italy',
  startDate: '2026-05-29',
  endDate: '2026-05-31',
  description:
    'NEG 2026 — the National Erasmus Games — brings together ESN Italy sections for three days of sport, friendship and Erasmus spirit in Cesenatico. Organised by ESN Italy, this is the flagship national multi-sport tournament for Erasmus students across Italy.',
  coverImageUrl: '',
  openingCeremonyDate: '2026-05-29T15:00',
  pointsTable: { 1: 9, 2: 6, 3: 4, 4: 3, 5: 2, 6: 1 },
  tagline: 'National Erasmus Games 2026 — Cesenatico, Italy',
  venues: [
    {
      name: 'Centro Sportivo Ponente Ghezzi',
      address: 'Via Andrea Costa, Cesenatico FC, Italy',
    },
    {
      name: 'Pala Cesenatico',
      address: 'Via Dei Mille 1, Cesenatico FC, Italy',
    },
    {
      name: 'EuroCamp Cesenatico',
      address: 'Viale Carducci, Cesenatico FC, Italy',
    },
  ],
  organizers: [
    { name: 'ESN Italy', role: 'Main Organiser' },
    { name: 'ESN Cesena', role: 'Local Organiser' },
    { name: 'NEG 2026 Sports Committee', role: 'Sports Coordination' },
  ],
  partners: [
    { name: 'ESN Italy', url: 'https://www.esnitaly.eu' },
    { name: 'Comune di Cesenatico', url: 'https://www.comune.cesenatico.fc.it' },
    { name: 'Regione Emilia-Romagna', url: 'https://www.regione.emilia-romagna.it' },
  ],
  rulesUrl: '/rules/NEG 2026 Rulebook.pdf',
  rulesLabel: 'NEG 2026 Rulebook',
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
  return 'sec-' + slugify(name);
}

// ─── Raw section roster per sport+group ──────────────────────────────────────
// Key: sportId → groupLabel → section names
const SPORT_GROUP_NAMES: Record<string, Record<string, string[]>> = {
  [SPORT_FUTSAL]: {
    'Group 1': ['ESN Perugia', 'ESN GEG Genova', 'ESN Roma ASE 1'],
    'Group 2': ['ESN Roma ASE 2', 'ESN Salerno', 'ESN Trento'],
    'Group 3': ['ESN Napoli', 'ESN Padova', 'ESN Roma ASE 3'],
    'Group 4': ['ESN Roma LUISS', 'ESN ASE Verona', 'ESN Pisa', 'ESN MoRe'],
  },
  [SPORT_VOLLEY]: {
    'Group 1': ['ESN Roma ASE 1', 'ESN Napoli 1', 'ESN Bergamo', 'ESN Perugia'],
    'Group 2': ['ESN Roma ASE 2', 'ESN GEG Genova', 'ESN Napoli 2', 'ESN ASE Verona'],
    'Group 3': ['ESN Padova', 'ESN Torino', 'ESN Salerno', 'ESN Roma ASE 3', 'ESN Brescia'],
  },
  [SPORT_BASKET]: {
    'Group 1': ['ESN Roma ASE 1', 'ESN Salerno', 'ESN Firenze', 'ESN Bergamo', 'ESN Padova'],
    'Group 2': ['ESN Brescia', 'ESN Trento', 'ESN Pisa', 'ESN Roma ASE 2', 'ESN Napoli', 'ESN Perugia'],
  },
  [SPORT_BEACH]: {
    'Group 1': ['ESN Bologna 1', 'ESN Padova 2', 'ESN Bergamo', 'ESN Roma LUISS'],
    'Group 2': ['ESN Bologna 2', 'ESN Trento 1', 'ESN MoRe', 'ESN Roma ASE', 'ESN PoliMi'],
    'Group 3': ['ESN Padova 1', 'ESN Pisa', 'ESN Udine', 'ESN Trento 2', 'ESN Florentia'],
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

// ─── Draw slot configuration ─────────────────────────────────────────────────
// Populated with the real section ids so the draw admin page renders coherently.
export const DRAW_CONFIG: Record<string, { groups: Record<string, string[]> }> = {
  [SPORT_FUTSAL]: {
    groups: {
      'Group 1': SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 1'].map(sid),
      'Group 2': SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 2'].map(sid),
      'Group 3': SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 3'].map(sid),
      'Group 4': SPORT_GROUP_NAMES[SPORT_FUTSAL]['Group 4'].map(sid),
    },
  },
  [SPORT_VOLLEY]: {
    groups: {
      'Group 1': SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 1'].map(sid),
      'Group 2': SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 2'].map(sid),
      'Group 3': SPORT_GROUP_NAMES[SPORT_VOLLEY]['Group 3'].map(sid),
    },
  },
  [SPORT_BASKET]: {
    groups: {
      'Group 1': SPORT_GROUP_NAMES[SPORT_BASKET]['Group 1'].map(sid),
      'Group 2': SPORT_GROUP_NAMES[SPORT_BASKET]['Group 2'].map(sid),
    },
  },
  [SPORT_BEACH]: {
    groups: {
      'Group 1': SPORT_GROUP_NAMES[SPORT_BEACH]['Group 1'].map(sid),
      'Group 2': SPORT_GROUP_NAMES[SPORT_BEACH]['Group 2'].map(sid),
      'Group 3': SPORT_GROUP_NAMES[SPORT_BEACH]['Group 3'].map(sid),
    },
  },
};

// ─── Venues ──────────────────────────────────────────────────────────────────
const VENUE_FUTSAL  = 'Centro Sportivo Ponente Ghezzi';
const VENUE_VOLLEY  = 'Pala Cesenatico';
const VENUE_BASKET  = 'Pala Cesenatico';
const VENUE_BEACH   = 'EuroCamp Cesenatico';

// ─── Match generation ────────────────────────────────────────────────────────
function dt(day: number, hour: number, minute: number): string {
  return `2026-05-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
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
// Match ids: m-{sport}-{groupSlug}-{i}
function roundRobin(
  sportId: string,
  groupLabel: string,
  sectionIds: string[],
  venue: string,
  startDt: string,
): Omit<Match, 'editionId'>[] {
  const slug = slugify(sportId.replace(/^sp-/, '') + '-' + groupLabel);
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
  const prefix = sportId.replace(/^sp-/, '');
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
