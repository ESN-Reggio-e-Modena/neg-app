import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  writeBatch,
  Timestamp,
  serverTimestamp,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db } from './firebase';
import type {
  Edition,
  Sport,
  Section,
  Match,
  Standings,
  AuditEntry,
} from '@/types';
import { computeSFSeedings, computeFinalSeedings } from '@/lib/scoring';
import type { StatType } from '@/types';

// ─── Helper ──────────────────────────────────────────────────────────────────
function snapshot<T>(snap: QuerySnapshot<DocumentData>): T[] {
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
}

// ─── Editions ────────────────────────────────────────────────────────────────
export async function getEditions(): Promise<Edition[]> {
  const snap = await getDocs(collection(db, 'editions'));
  return snapshot<Edition>(snap);
}

export async function getEdition(id: string): Promise<Edition | null> {
  const snap = await getDoc(doc(db, 'editions', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Edition) : null;
}

export async function saveEdition(data: Omit<Edition, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'editions', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'editions'), data);
  return ref.id;
}

export async function deleteEdition(id: string): Promise<void> {
  await deleteDoc(doc(db, 'editions', id));
}

export function subscribeEdition(id: string, cb: (e: Edition | null) => void) {
  return onSnapshot(doc(db, 'editions', id), (snap) => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Edition) : null);
  });
}

export function subscribeEditions(cb: (e: Edition[]) => void) {
  return onSnapshot(collection(db, 'editions'), (snap) => cb(snapshot<Edition>(snap)));
}

// ─── Current Edition Selector ────────────────────────────────────────────────
// A single doc at `settings/current` holds { editionId } — the edition the
// public site reads from. Admin picks which edition is "current".
const currentEditionDoc = () => doc(db, 'settings', 'current');

export async function getCurrentEditionId(): Promise<string | null> {
  const snap = await getDoc(currentEditionDoc());
  return snap.exists() ? ((snap.data() as { editionId?: string }).editionId ?? null) : null;
}

export async function setCurrentEditionId(editionId: string): Promise<void> {
  await setDoc(currentEditionDoc(), { editionId }, { merge: true });
}

export async function clearCurrentEditionId(): Promise<void> {
  await setDoc(currentEditionDoc(), { editionId: null }, { merge: true });
}

export function subscribeCurrentEditionId(cb: (id: string | null) => void) {
  return onSnapshot(currentEditionDoc(), (snap) => {
    cb(snap.exists() ? ((snap.data() as { editionId?: string }).editionId ?? null) : null);
  });
}

// ─── Sports ──────────────────────────────────────────────────────────────────
export async function getSports(editionId: string): Promise<Sport[]> {
  const q = query(collection(db, 'sports'), where('editionId', '==', editionId));
  const snap = await getDocs(q);
  return snapshot<Sport>(snap);
}

export async function saveSport(data: Omit<Sport, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'sports', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'sports'), data);
  return ref.id;
}

export async function deleteSport(id: string): Promise<void> {
  await deleteDoc(doc(db, 'sports', id));
}

export function subscribeSports(editionId: string, cb: (s: Sport[]) => void) {
  const q = query(collection(db, 'sports'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(snapshot<Sport>(snap)));
}

// ─── Sections ────────────────────────────────────────────────────────────────
export async function getSections(editionId: string): Promise<Section[]> {
  const q = query(collection(db, 'sections'), where('editionId', '==', editionId));
  const snap = await getDocs(q);
  return snapshot<Section>(snap);
}

export async function saveSection(data: Omit<Section, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'sections', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'sections'), data);
  return ref.id;
}

export async function deleteSection(id: string): Promise<void> {
  await deleteDoc(doc(db, 'sections', id));
}

export function subscribeSections(editionId: string, cb: (s: Section[]) => void) {
  const q = query(collection(db, 'sections'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(snapshot<Section>(snap)));
}

// ─── Matches ─────────────────────────────────────────────────────────────────
// Queries filter by editionId/sportId only; we sort client-side to avoid the
// composite-index dance (datasets are small — at most a few hundred matches
// per edition).
function sortByDatetime(matches: Match[]): Match[] {
  return matches.sort((a, b) => (a.datetime ?? '').localeCompare(b.datetime ?? ''));
}

export async function getMatches(editionId: string): Promise<Match[]> {
  const q = query(collection(db, 'matches'), where('editionId', '==', editionId));
  const snap = await getDocs(q);
  return sortByDatetime(snapshot<Match>(snap));
}

export async function getMatch(id: string): Promise<Match | null> {
  const snap = await getDoc(doc(db, 'matches', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Match) : null;
}

export async function saveMatch(data: Omit<Match, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'matches', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'matches'), data);
  return ref.id;
}

export async function deleteMatch(id: string): Promise<void> {
  await deleteDoc(doc(db, 'matches', id));
}

export function subscribeMatches(editionId: string, cb: (m: Match[]) => void) {
  const q = query(collection(db, 'matches'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(sortByDatetime(snapshot<Match>(snap))));
}

export function subscribeMatchesBySport(sportId: string, cb: (m: Match[]) => void) {
  const q = query(collection(db, 'matches'), where('sportId', '==', sportId));
  return onSnapshot(q, (snap) => cb(sortByDatetime(snapshot<Match>(snap))));
}

// ─── Standings ────────────────────────────────────────────────────────────────
export async function getStandings(editionId: string): Promise<Standings | null> {
  const snap = await getDoc(doc(db, 'standings', editionId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Standings) : null;
}

export async function saveStandings(editionId: string, data: Omit<Standings, 'id'>): Promise<void> {
  await setDoc(doc(db, 'standings', editionId), data, { merge: true });
}

export function subscribeStandings(editionId: string, cb: (s: Standings | null) => void) {
  return onSnapshot(doc(db, 'standings', editionId), (snap) => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Standings) : null);
  });
}

// ─── Audit Log ────────────────────────────────────────────────────────────────
export async function addAuditEntry(entry: Omit<AuditEntry, 'id'>): Promise<void> {
  await addDoc(collection(db, 'auditLog'), entry);
}

export async function getAuditLog(limit = 20): Promise<AuditEntry[]> {
  const q = query(collection(db, 'auditLog'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snapshot<AuditEntry>(snap).slice(0, limit);
}

// ─── Draw ─────────────────────────────────────────────────────────────────────
// A draw document maps slot placeholder IDs to real section IDs per sport.
// Structure: draws/{editionId} → { [sportId]: { [slotId]: sectionId } }
export type DrawMap = Record<string, Record<string, string>>;

export async function getDraw(editionId: string): Promise<DrawMap | null> {
  const snap = await getDoc(doc(db, 'draws', editionId));
  return snap.exists() ? (snap.data() as DrawMap) : null;
}

export async function saveDraw(editionId: string, draw: DrawMap): Promise<void> {
  await setDoc(doc(db, 'draws', editionId), draw, { merge: true });
}

export function subscribeDraw(editionId: string, cb: (draw: DrawMap | null) => void) {
  return onSnapshot(doc(db, 'draws', editionId), (snap) => {
    cb(snap.exists() ? (snap.data() as DrawMap) : null);
  });
}

/**
 * Apply the draw to all matches of the edition: replace slot-* placeholder
 * team IDs with the real section IDs from the draw map. Returns the number
 * of matches updated.
 */
export async function applyDrawToMatches(
  editionId: string,
  draw: DrawMap,
): Promise<number> {
  // Build a flat lookup: slotId → sectionId
  const slotToSection: Record<string, string> = {};
  for (const sportDraw of Object.values(draw)) {
    for (const [slotId, sectionId] of Object.entries(sportDraw)) {
      if (sectionId) slotToSection[slotId] = sectionId;
    }
  }

  const matchSnap = await getDocs(
    query(collection(db, 'matches'), where('editionId', '==', editionId)),
  );
  if (matchSnap.empty) return 0;

  const batch = writeBatch(db);
  let count = 0;

  for (const d of matchSnap.docs) {
    const data = d.data();
    const newA = slotToSection[data.teamAId] ?? data.teamAId;
    const newB = slotToSection[data.teamBId] ?? data.teamBId;
    if (newA !== data.teamAId || newB !== data.teamBId) {
      batch.update(d.ref, { teamAId: newA, teamBId: newB });
      count++;
    }
  }

  if (count > 0) await batch.commit();
  return count;
}

/**
 * Inspect the current match state for one sport and auto-assign team IDs to
 * SF / Final / 3rd-place matches when the data is ready.
 *
 * - SF teams are derived from group standings once all group matches finish.
 * - Final / 3rd teams are derived from SF results once both SFs finish.
 *
 * Only writes to Firestore when the computed teams differ from what's stored.
 * Returns true if any match was updated.
 */
export async function autoAssignKnockoutTeams(
  editionId: string,
  sportId: string,
  matches: Match[],
  statType: StatType = 'goals',
): Promise<boolean> {
  const sportMatches = matches.filter((m) => m.sportId === sportId);

  const updates: { id: string; teamAId: string; teamBId: string }[] = [];

  const sfSeedings = computeSFSeedings(sportMatches);
  if (sfSeedings) {
    for (const { sfMatchId, teamAId, teamBId } of sfSeedings) {
      const cur = sportMatches.find((m) => m.id === sfMatchId);
      if (cur && (cur.teamAId !== teamAId || cur.teamBId !== teamBId)) {
        updates.push({ id: sfMatchId, teamAId, teamBId });
      }
    }
  }

  const finalSeedings = computeFinalSeedings(sportMatches, statType);
  if (finalSeedings) {
    const { finalMatchId, thirdMatchId, teamAF, teamBF, teamA3, teamB3 } = finalSeedings;
    const fMatch = sportMatches.find((m) => m.id === finalMatchId);
    const tMatch = sportMatches.find((m) => m.id === thirdMatchId);
    if (fMatch && (fMatch.teamAId !== teamAF || fMatch.teamBId !== teamBF)) {
      updates.push({ id: finalMatchId, teamAId: teamAF, teamBId: teamBF });
    }
    if (tMatch && (tMatch.teamAId !== teamA3 || tMatch.teamBId !== teamB3)) {
      updates.push({ id: thirdMatchId, teamAId: teamA3, teamBId: teamB3 });
    }
  }

  if (updates.length === 0) return false;

  const batch = writeBatch(db);
  for (const { id, teamAId, teamBId } of updates) {
    batch.update(doc(db, 'matches', id), { teamAId, teamBId });
  }
  await batch.commit();
  return true;
}
