import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import {
  computeStandings,
  computeSFSeedings,
  computeFinalSeedings,
} from './_shared';

initializeApp();

// ─── Types (mirror /types/index.ts — duplicated so functions builds standalone) ───
type MatchStatus = 'upcoming' | 'live' | 'finished';
type StatType = 'goals' | 'points' | 'sets';
type MatchStage = string;

interface Sport {
  id: string;
  name: string;
  icon: string;
  active: boolean;
  editionId: string;
  groups: string[];
  scoring: { win: number; draw: number | null };
  statType: StatType;
  advancing: number;
}

interface Section {
  id: string;
  noId: string;
  name: string;
  country: string;
  flagEmoji: string;
  sportIds: string[];
  editionId: string;
}

interface Match {
  id: string;
  editionId: string;
  sportId: string;
  teamAId: string;
  teamBId: string;
  status: MatchStatus;
  scoreA: number;
  scoreB: number;
  venue: string;
  datetime: string;
  stage: MatchStage;
}

interface Edition {
  id: string;
  pointsTable?: Record<number, number>;
}

// ─── Auto-assign knockout team IDs for one edition ───────────────────────────
async function autoAssignEditionKnockouts(
  db: Firestore,
  matches: Match[],
  sports: Sport[],
): Promise<void> {
  const updates: { id: string; teamAId: string; teamBId: string }[] = [];

  for (const sport of sports) {
    const sportMatches = matches.filter((m) => m.sportId === sport.id);

    const sfSeedings = computeSFSeedings(sportMatches);
    if (sfSeedings) {
      for (const { sfMatchId, teamAId, teamBId } of sfSeedings) {
        const cur = sportMatches.find((m) => m.id === sfMatchId);
        if (cur && (cur.teamAId !== teamAId || cur.teamBId !== teamBId)) {
          updates.push({ id: sfMatchId, teamAId, teamBId });
        }
      }
    }

    const finalSeedings = computeFinalSeedings(sportMatches, sport.statType);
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
  }

  if (updates.length === 0) return;
  const batch = db.batch();
  for (const { id, teamAId, teamBId } of updates) {
    batch.update(db.collection('matches').doc(id), { teamAId, teamBId });
  }
  await batch.commit();
  logger.info(`Auto-assigned ${updates.length} knockout team(s)`);
}

// ─── Recompute standings for one edition ──────────────────────────────────────
async function recomputeEdition(editionId: string): Promise<void> {
  const db = getFirestore();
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

// ─── Trigger: any match write ─────────────────────────────────────────────────
// This is the server-side safety net. The admin UI also recomputes client-side
// for instant feedback; this function guarantees standings stay consistent even
// if the admin closes the tab mid-write or a rogue write comes in via the CLI.
export const onMatchWrite = onDocumentWritten('matches/{matchId}', async (event) => {
  const before = event.data?.before.data() as Match | undefined;
  const after = event.data?.after.data() as Match | undefined;
  const editionId = after?.editionId ?? before?.editionId;
  if (!editionId) {
    logger.warn('Match write with no editionId — skipping recompute', { matchId: event.params.matchId });
    return;
  }
  try {
    await recomputeEdition(editionId);
  } catch (e) {
    logger.error('Recompute failed', { editionId, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
});
