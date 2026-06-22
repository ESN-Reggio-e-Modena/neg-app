import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

initializeApp();

// ─── Types (mirror /types/index.ts — duplicated so functions builds standalone) ───
type MatchStatus = 'upcoming' | 'live' | 'finished';
type SportFormat = 'group-knockout';
type MatchStage = string;

interface Sport {
  id: string;
  name: string;
  icon: string;
  format: SportFormat;
  active: boolean;
  editionId: string;
}

interface Section {
  id: string;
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

// ─── Rulebook logic (mirror /lib/iegPoints.ts) ───────────────────────────────
const IEG_POINTS_TABLE: Record<number, number> = {
  1: 9, 2: 6, 3: 4, 4: 3, 5: 2, 6: 1,
};

function pointsFor(placement: number | undefined): number {
  if (!placement) return 0;
  return IEG_POINTS_TABLE[placement] ?? 0;
}

type StageType = 'group' | 'SF' | 'F' | '3rd' | 'unknown';

function stageType(stage: MatchStage | undefined): StageType {
  if (!stage) return 'unknown';
  const s = stage.trim();
  if (/^group\b/i.test(s)) return 'group';
  if (s === 'SF') return 'SF';
  if (s === 'F') return 'F';
  if (s === '3rd') return '3rd';
  return 'unknown';
}

function derivePlacements(
  matches: Match[],
  participatingSectionIds: string[],
): Map<string, number> {
  const placements = new Map<string, number>();

  const f = matches.find((m) => stageType(m.stage) === 'F' && m.status === 'finished');
  if (f && f.teamAId !== 'BYE' && f.teamBId !== 'BYE' && f.scoreA !== f.scoreB) {
    const winner = f.scoreA > f.scoreB ? f.teamAId : f.teamBId;
    const loser  = f.scoreA > f.scoreB ? f.teamBId : f.teamAId;
    placements.set(winner, 1);
    placements.set(loser, 2);
  }

  const third = matches.find((m) => stageType(m.stage) === '3rd' && m.status === 'finished');
  if (third && third.teamAId !== 'BYE' && third.teamBId !== 'BYE' && third.scoreA !== third.scoreB) {
    const winner = third.scoreA > third.scoreB ? third.teamAId : third.teamBId;
    const loser  = third.scoreA > third.scoreB ? third.teamBId : third.teamAId;
    if (!placements.has(winner)) placements.set(winner, 3);
    if (!placements.has(loser))  placements.set(loser, 4);
  } else {
    const sfs = matches.filter((m) => stageType(m.stage) === 'SF' && m.status === 'finished');
    for (const sf of sfs) {
      if (sf.teamAId === 'BYE' || sf.teamBId === 'BYE') continue;
      if (sf.scoreA === sf.scoreB) continue;
      const loser = sf.scoreA > sf.scoreB ? sf.teamBId : sf.teamAId;
      if (!placements.has(loser)) placements.set(loser, 3);
    }
  }

  const sfMatches = matches.filter(
    (m) =>
      stageType(m.stage) === 'SF' &&
      m.teamAId && m.teamAId !== 'BYE' && m.teamAId !== 'TBD' &&
      m.teamBId && m.teamBId !== 'BYE' && m.teamBId !== 'TBD',
  );
  if (sfMatches.length > 0) {
    const inKnockouts = new Set<string>();
    for (const m of matches) {
      const t = stageType(m.stage);
      if (t === 'SF' || t === 'F' || t === '3rd') {
        if (m.teamAId && m.teamAId !== 'BYE') inKnockouts.add(m.teamAId);
        if (m.teamBId && m.teamBId !== 'BYE') inKnockouts.add(m.teamBId);
      }
    }

    const labels = getGroupLabels(matches);
    const advancingPerGroup = Math.ceil(4 / labels.length);

    for (const label of labels) {
      const standings = computeGroupStandings(matches, label);
      for (let i = advancingPerGroup; i < standings.length; i++) {
        const sid = standings[i].sectionId;
        if (!placements.has(sid) && !inKnockouts.has(sid)) {
          placements.set(sid, 4 + (i + 1 - advancingPerGroup));
        }
      }
    }

    for (const sid of participatingSectionIds) {
      if (!placements.has(sid) && !inKnockouts.has(sid)) {
        placements.set(sid, 5);
      }
    }
  }

  return placements;
}

function awardPointsForSport(
  placements: Map<string, number>,
  sectionNoId: (sectionId: string) => string = (s) => s,
): Map<string, number> {
  const byNo = new Map<string, { sectionId: string; placement: number }>();
  for (const [sectionId, placement] of placements) {
    const noId = sectionNoId(sectionId);
    const cur = byNo.get(noId);
    if (!cur || placement < cur.placement) byNo.set(noId, { sectionId, placement });
  }
  const survivors = new Set([...byNo.values()].map((v) => v.sectionId));
  const droppedPlacements = [...placements.entries()]
    .filter(([sid]) => !survivors.has(sid))
    .map(([, p]) => p);

  const result = new Map<string, number>();
  for (const { sectionId, placement } of byNo.values()) {
    const droppedAhead = droppedPlacements.filter((p) => p < placement).length;
    const adjusted = placement - droppedAhead;
    result.set(sectionId, pointsFor(adjusted));
  }
  return result;
}

// ─── Knockout seeding (mirror /lib/iegPoints.ts) ─────────────────────────────

function isRealTeam(id: string | undefined): boolean {
  if (!id) return false;
  return id !== 'TBD' && id !== 'BYE' && !id.startsWith('slot-');
}

function getGroupLabels(matches: Match[]): string[] {
  const labels = new Set<string>();
  for (const m of matches) {
    if (stageType(m.stage) === 'group') labels.add(m.stage.trim());
  }
  return [...labels].sort();
}

function computeGroupStandings(matches: Match[], group: string) {
  const rows = new Map<string, { sectionId: string; points: number; gd: number; gf: number }>();
  const ensure = (id: string) => {
    if (!rows.has(id)) rows.set(id, { sectionId: id, points: 0, gd: 0, gf: 0 });
    return rows.get(id)!;
  };
  for (const m of matches) {
    if (stageType(m.stage) !== 'group' || m.stage.trim() !== group) continue;
    if (m.teamAId && m.teamAId !== 'BYE') ensure(m.teamAId);
    if (m.teamBId && m.teamBId !== 'BYE') ensure(m.teamBId);
    if (m.status !== 'finished') continue;
    if (!isRealTeam(m.teamAId) || !isRealTeam(m.teamBId)) continue;
    const a = ensure(m.teamAId);
    const b = ensure(m.teamBId);
    a.gf += m.scoreA; a.gd += m.scoreA - m.scoreB;
    b.gf += m.scoreB; b.gd += m.scoreB - m.scoreA;
    if (m.scoreA > m.scoreB) { a.points += 3; }
    else if (m.scoreB > m.scoreA) { b.points += 3; }
    else { a.points += 1; b.points += 1; }
  }
  return [...rows.values()].sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    if (y.gd !== x.gd) return y.gd - x.gd;
    if (y.gf !== x.gf) return y.gf - x.gf;
    return x.sectionId.localeCompare(y.sectionId);
  });
}

function computeSFSeedings(
  sportMatches: Match[],
): { sfMatchId: string; teamAId: string; teamBId: string }[] | null {
  const groupMatches = sportMatches.filter((m) => stageType(m.stage) === 'group');
  if (groupMatches.length === 0) return null;
  const allDone = groupMatches.every(
    (m) => m.status === 'finished' && isRealTeam(m.teamAId) && isRealTeam(m.teamBId),
  );
  if (!allDone) return null;

  const sfMatches = sportMatches
    .filter((m) => stageType(m.stage) === 'SF')
    .sort((a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id));
  if (sfMatches.length !== 2) return null;

  const labels = getGroupLabels(sportMatches);
  if (labels.length === 0) return null;

  const standings = labels.map((l) => computeGroupStandings(sportMatches, l));
  let sf1A: string, sf1B: string, sf2A: string, sf2B: string;

  if (labels.length === 1) {
    const g = standings[0];
    if (g.length < 4) return null;
    sf1A = g[0].sectionId; sf1B = g[3].sectionId;
    sf2A = g[1].sectionId; sf2B = g[2].sectionId;
  } else if (labels.length === 2) {
    const gA = standings[0]; const gB = standings[1];
    if (gA.length < 2 || gB.length < 2) return null;
    sf1A = gA[0].sectionId; sf1B = gB[1].sectionId;
    sf2A = gB[0].sectionId; sf2B = gA[1].sectionId;
  } else {
    return null;
  }

  return [
    { sfMatchId: sfMatches[0].id, teamAId: sf1A, teamBId: sf1B },
    { sfMatchId: sfMatches[1].id, teamAId: sf2A, teamBId: sf2B },
  ];
}

function computeFinalSeedings(sportMatches: Match[]): {
  finalMatchId: string; thirdMatchId: string;
  teamAF: string; teamBF: string; teamA3: string; teamB3: string;
} | null {
  const sfs = sportMatches
    .filter(
      (m) =>
        stageType(m.stage) === 'SF' &&
        m.status === 'finished' &&
        isRealTeam(m.teamAId) && isRealTeam(m.teamBId) &&
        m.scoreA !== m.scoreB,
    )
    .sort((a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id));
  if (sfs.length < 2) return null;

  const sf1 = sfs[0]; const sf2 = sfs[1];
  const sf1Winner = sf1.scoreA > sf1.scoreB ? sf1.teamAId : sf1.teamBId;
  const sf1Loser  = sf1.scoreA > sf1.scoreB ? sf1.teamBId : sf1.teamAId;
  const sf2Winner = sf2.scoreA > sf2.scoreB ? sf2.teamAId : sf2.teamBId;
  const sf2Loser  = sf2.scoreA > sf2.scoreB ? sf2.teamBId : sf2.teamAId;

  const finalMatch = sportMatches.find((m) => stageType(m.stage) === 'F');
  const thirdMatch = sportMatches.find((m) => stageType(m.stage) === '3rd');
  if (!finalMatch || !thirdMatch) return null;

  return {
    finalMatchId: finalMatch.id, thirdMatchId: thirdMatch.id,
    teamAF: sf1Winner, teamBF: sf2Winner,
    teamA3: sf1Loser,  teamB3: sf2Loser,
  };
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
