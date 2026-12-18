import { logger } from 'firebase-functions';
import type { Firestore } from 'firebase-admin/firestore';
import {
  computeStandings,
  planKnockoutAssignments,
} from './_shared';
// Domain types: generated copy of /types/index.ts (see scripts/sync-shared.mjs).
import type { Match, Sport, Section, Edition } from './_shared/domain';

// ─── Auto-assign knockout team IDs for one edition ───────────────────────────
// What to change is decided by the pure engine (planKnockoutAssignments); this only writes it.
export async function autoAssignEditionKnockouts(
  db: Firestore,
  matches: Match[],
  sports: Sport[],
): Promise<void> {
  const updates = planKnockoutAssignments(matches, sports);
  if (updates.length === 0) return;
  const batch = db.batch();
  for (const { id, teamAId, teamBId } of updates) {
    batch.update(db.collection('matches').doc(id), { teamAId, teamBId });
  }
  await batch.commit();
  logger.info(`Auto-assigned ${updates.length} knockout team(s)`);
}

// ─── Recompute standings for one edition ──────────────────────────────────────
export async function recomputeEdition(db: Firestore, editionId: string): Promise<void> {
  const [matchSnap, sportSnap, sectionSnap, editionSnap] = await Promise.all([
    db.collection('matches').where('editionId', '==', editionId).get(),
    db.collection('sports').where('editionId', '==', editionId).get(),
    db.collection('sections').where('editionId', '==', editionId).get(),
    db.collection('editions').doc(editionId).get(),
  ]);

  const matches = matchSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Match);
  const sports = sportSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Sport);
  const sections = sectionSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Section);
  const edition = editionSnap.exists
    ? ({ id: editionSnap.id, ...editionSnap.data() } as Edition)
    : undefined;

  await autoAssignEditionKnockouts(db, matches, sports);

  const standings = computeStandings(matches, sports, sections, { pointsTable: edition?.pointsTable });
  await db.collection('standings').doc(editionId).set(standings, { merge: true });
  logger.info(`Recomputed standings for edition ${editionId}`, {
    editionId,
    matchCount: matches.length,
    finishedCount: matches.filter((m) => m.status === 'finished').length,
  });
}
