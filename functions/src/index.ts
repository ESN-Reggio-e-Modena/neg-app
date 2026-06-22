import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import {
  derivePlacements,
  awardPointsForSport,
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

interface StandingRow {
  sectionId: string;
  points: number;
  breakdown: Record<string, number>;
  placement?: number;
}

// ─── Compute standings (mirror /lib/standings.ts) ────────────────────────────
function computeStandings(matches: Match[], sports: Sport[], sections: Section[]) {
  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const bySport: Record<string, StandingRow[]> = {};
  const overallBreakdown = new Map<string, Record<string, number>>();

  for (const sport of sports) {
    const sportMatches = matches.filter((m) => m.sportId === sport.id);
    const participating = sections
      .filter((s) => s.sportIds.includes(sport.id))
      .map((s) => s.id);

    const placements = derivePlacements(sportMatches, participating);
    const points = awardPointsForSport(placements);

    const rows: StandingRow[] = participating
      .map((sectionId) => {
        const placement = placements.get(sectionId);
        const row: StandingRow = {
          sectionId,
          points: points.get(sectionId) ?? 0,
          breakdown: { [sport.id]: points.get(sectionId) ?? 0 },
        };
        if (placement !== undefined) row.placement = placement;
        return row;
      })
      .sort((a, b) => {
        if (a.placement === undefined && b.placement === undefined) return a.sectionId.localeCompare(b.sectionId);
        if (a.placement === undefined) return 1;
        if (b.placement === undefined) return -1;
        return a.placement - b.placement;
      });
    bySport[sport.id] = rows;

    for (const sectionId of participating) {
      const pts = points.get(sectionId) ?? 0;
      const bd = overallBreakdown.get(sectionId) ?? {};
      bd[sport.id] = pts;
      overallBreakdown.set(sectionId, bd);
    }
  }

  const overall: StandingRow[] = sections
    .map((s) => {
      const breakdown = overallBreakdown.get(s.id) ?? {};
      const pointsTotal = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
      return { sectionId: s.id, points: pointsTotal, breakdown };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      const aName = sectionById.get(a.sectionId)?.name ?? '';
      const bName = sectionById.get(b.sectionId)?.name ?? '';
      return aName.localeCompare(bName);
    });

  return { overall, bySport, updatedAt: new Date().toISOString() };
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

    const finalSeedings = computeFinalSeedings(sportMatches);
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
  const [matchSnap, sportSnap, sectionSnap] = await Promise.all([
    db.collection('matches').where('editionId', '==', editionId).get(),
    db.collection('sports').where('editionId', '==', editionId).get(),
    db.collection('sections').where('editionId', '==', editionId).get(),
  ]);

  const matches = matchSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Match);
  const sports = sportSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Sport);
  const sections = sectionSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Section);

  await autoAssignEditionKnockouts(db, matches, sports);

  const standings = computeStandings(matches, sports, sections);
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
