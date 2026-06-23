import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  query,
  where,
  onSnapshot,
  writeBatch,
  db,
} from './_client';
import type { Match } from '@/types';
import type { StatType } from '@/types';
import { computeSFSeedings, computeFinalSeedings } from '@/lib/scoring';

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
