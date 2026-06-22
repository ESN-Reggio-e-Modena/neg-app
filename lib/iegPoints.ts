// Rulebook logic — IEG Rulebook 2025-12-14.
//
// All scoring decisions live in this module. The standings recompute (both
// client-side and the Cloud Function) only reads from here.
//
// Per the rulebook, points are awarded by **final placement in a sport**:
//
//   1st = 9, 2nd = 6, 3rd = 4, 4th = 3, 5th = 2, 6th = 1
//
// Each sport runs a group stage followed by SFs → Final + 3rd-place playoff.

import type { Match, MatchStage } from '@/types';

// ─── Constants ──────────────────────────────────────────────────────────────

export const IEG_POINTS_TABLE: Record<number, number> = {
  1: 9,
  2: 6,
  3: 4,
  4: 3,
  5: 2,
  6: 1,
};

// Group-stage scoring. Hard-coded for v1; the rulebook only fixes the
// placement table — match-points within a group are left to the OC.
export const GROUP_MATCH_POINTS = { win: 3, draw: 1, loss: 0 } as const;

// ─── Points helpers ─────────────────────────────────────────────────────────

export function pointsFor(placement: number | undefined): number {
  if (!placement) return 0;
  return IEG_POINTS_TABLE[placement] ?? 0;
}

// ─── Stage parsing ──────────────────────────────────────────────────────────

export type StageType = 'group' | 'SF' | 'F' | '3rd' | 'unknown';

export function stageType(stage: MatchStage | undefined): StageType {
  if (!stage) return 'unknown';
  const s = stage.trim();
  if (/^group\b/i.test(s)) return 'group';
  if (s === 'SF') return 'SF';
  if (s === 'F') return 'F';
  if (s === '3rd') return '3rd';
  return 'unknown';
}

export function isGroupStage(stage: MatchStage | undefined): boolean {
  return stageType(stage) === 'group';
}

// Canonical group label (case-preserved as written by admin, e.g. "Group A").
export function groupLabel(stage: MatchStage): string {
  return stage.trim();
}

// All distinct group labels present in the matches of one sport, sorted.
export function getGroupLabels(matches: Match[]): string[] {
  const labels = new Set<string>();
  for (const m of matches) {
    if (isGroupStage(m.stage)) labels.add(groupLabel(m.stage));
  }
  return [...labels].sort();
}

// ─── Group standings ────────────────────────────────────────────────────────

export interface GroupRow {
  sectionId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scoreFor: number;
  scoreAgainst: number;
  points: number;
}

// Compute the standings for a single group of one sport. Only finished
// matches count toward the table — live/upcoming are ignored. Sections that
// appear in the group's match list but haven't played a finished match yet
// still show up with zeros so the public table is complete.
export function computeGroupStandings(
  matches: Match[],
  group: string,
): GroupRow[] {
  const rows = new Map<string, GroupRow>();

  const ensure = (sectionId: string): GroupRow => {
    let row = rows.get(sectionId);
    if (!row) {
      row = {
        sectionId,
        played: 0, won: 0, drawn: 0, lost: 0,
        scoreFor: 0, scoreAgainst: 0, points: 0,
      };
      rows.set(sectionId, row);
    }
    return row;
  };

  for (const m of matches) {
    if (!isGroupStage(m.stage) || groupLabel(m.stage) !== group) continue;
    // Register both teams so they appear even before any match is finished.
    if (m.teamAId && m.teamAId !== 'BYE') ensure(m.teamAId);
    if (m.teamBId && m.teamBId !== 'BYE') ensure(m.teamBId);
    if (m.status !== 'finished') continue;
    if (!m.teamAId || !m.teamBId || m.teamAId === 'BYE' || m.teamBId === 'BYE') continue;

    const a = ensure(m.teamAId);
    const b = ensure(m.teamBId);
    a.played++; b.played++;
    a.scoreFor += m.scoreA; a.scoreAgainst += m.scoreB;
    b.scoreFor += m.scoreB; b.scoreAgainst += m.scoreA;

    if (m.scoreA > m.scoreB) {
      a.won++; a.points += GROUP_MATCH_POINTS.win;
      b.lost++; b.points += GROUP_MATCH_POINTS.loss;
    } else if (m.scoreB > m.scoreA) {
      b.won++; b.points += GROUP_MATCH_POINTS.win;
      a.lost++; a.points += GROUP_MATCH_POINTS.loss;
    } else {
      a.drawn++; a.points += GROUP_MATCH_POINTS.draw;
      b.drawn++; b.points += GROUP_MATCH_POINTS.draw;
    }
  }

  return [...rows.values()].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const diffA = a.scoreFor - a.scoreAgainst;
    const diffB = b.scoreFor - b.scoreAgainst;
    if (diffB !== diffA) return diffB - diffA;
    if (b.scoreFor !== a.scoreFor) return b.scoreFor - a.scoreFor;
    return a.sectionId.localeCompare(b.sectionId);
  });
}

// ─── Placement derivation ───────────────────────────────────────────────────

// Given the matches of one sport plus the full participating section list,
// figure out each section's final placement (1 = 1st …). Sections still in
// contention with no determined placement yet are omitted from the result.
//
// Rules (per the rulebook + agreed simplifications):
//   • 1st/2nd come from the finished Final ('F').
//   • 3rd/4th come from the finished 3rd-place match ('3rd').
//     If the 3rd-place match isn't finished but both SFs are, the two SF
//     losers share placement 3 transiently.
//   • Every section that participates in the sport but is not in any SF
//     match is "group-eliminated" and shares placement 5. We deliberately
//     don't try to disambiguate group positions across groups — the
//     rulebook allows shortening, and futsal's partial schedule makes any
//     fine-grained 5th/6th split unreliable.
export function derivePlacements(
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
  }

  // Group-eliminated teams ranked by group standings. Only apply once SF
  // matches have real teams assigned (not TBD/BYE), so we know who advanced.
  //
  // Formula: placement = 4 + (groupPosition - advancingPerGroup)
  //   1 group  (basketball/futsal):  pos 5 → 5th, pos 6 → 6th, …
  //   2 groups (volleyball):         pos 3 → 5th, pos 4 → 6th, pos 5 → 7th (0 pts)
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

    // Fallback for any participating section absent from group standings data.
    for (const sid of participatingSectionIds) {
      if (!placements.has(sid) && !inKnockouts.has(sid)) {
        placements.set(sid, 5);
      }
    }
  }

  return placements;
}

// ─── Knockout seeding derivation ────────────────────────────────────────────

// Returns true if a team ID is a real section (not a placeholder).
function isRealTeam(id: string | undefined): boolean {
  if (!id) return false;
  return id !== 'TBD' && id !== 'BYE' && !id.startsWith('slot-');
}

// Derive which teams should be assigned to each SF match once all group
// matches for a sport are finished. Returns null if conditions aren't met yet.
//
// Seeding rules:
//   1 group  → SF1 = 1st vs 4th,  SF2 = 2nd vs 3rd
//   2 groups → SF1 = A-1st vs B-2nd, SF2 = B-1st vs A-2nd
//   SF1/SF2 determined by ascending datetime order.
export function computeSFSeedings(
  sportMatches: Match[],
): { sfMatchId: string; teamAId: string; teamBId: string }[] | null {
  // All group matches must be finished with real team IDs.
  const groupMatches = sportMatches.filter((m) => isGroupStage(m.stage));
  if (groupMatches.length === 0) return null;
  const allDone = groupMatches.every(
    (m) =>
      m.status === 'finished' &&
      isRealTeam(m.teamAId) &&
      isRealTeam(m.teamBId),
  );
  if (!allDone) return null;

  const sfMatches = sportMatches
    .filter((m) => stageType(m.stage) === 'SF')
    .sort((a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id));
  if (sfMatches.length !== 2) return null;

  const groupLabels = getGroupLabels(sportMatches);
  if (groupLabels.length === 0) return null;

  const standings = groupLabels.map((label) => computeGroupStandings(sportMatches, label));

  let sf1A: string, sf1B: string, sf2A: string, sf2B: string;

  if (groupLabels.length === 1) {
    const g = standings[0];
    if (g.length < 4) return null;
    sf1A = g[0].sectionId; sf1B = g[3].sectionId; // 1st vs 4th
    sf2A = g[1].sectionId; sf2B = g[2].sectionId; // 2nd vs 3rd
  } else if (groupLabels.length === 2) {
    const gA = standings[0];
    const gB = standings[1];
    if (gA.length < 2 || gB.length < 2) return null;
    sf1A = gA[0].sectionId; sf1B = gB[1].sectionId; // A-1st vs B-2nd
    sf2A = gB[0].sectionId; sf2B = gA[1].sectionId; // B-1st vs A-2nd
  } else {
    return null;
  }

  return [
    { sfMatchId: sfMatches[0].id, teamAId: sf1A, teamBId: sf1B },
    { sfMatchId: sfMatches[1].id, teamAId: sf2A, teamBId: sf2B },
  ];
}

// Derive which teams should be assigned to the Final and 3rd-place match once
// both SFs are finished with decisive scores. Returns null if not ready yet.
export function computeFinalSeedings(
  sportMatches: Match[],
): {
  finalMatchId: string;
  thirdMatchId: string;
  teamAF: string; teamBF: string;
  teamA3: string; teamB3: string;
} | null {
  const sfs = sportMatches
    .filter(
      (m) =>
        stageType(m.stage) === 'SF' &&
        m.status === 'finished' &&
        isRealTeam(m.teamAId) &&
        isRealTeam(m.teamBId) &&
        m.scoreA !== m.scoreB,
    )
    .sort((a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id));
  if (sfs.length < 2) return null;

  const sf1 = sfs[0];
  const sf2 = sfs[1];
  const sf1Winner = sf1.scoreA > sf1.scoreB ? sf1.teamAId : sf1.teamBId;
  const sf1Loser  = sf1.scoreA > sf1.scoreB ? sf1.teamBId : sf1.teamAId;
  const sf2Winner = sf2.scoreA > sf2.scoreB ? sf2.teamAId : sf2.teamBId;
  const sf2Loser  = sf2.scoreA > sf2.scoreB ? sf2.teamBId : sf2.teamAId;

  const finalMatch = sportMatches.find((m) => stageType(m.stage) === 'F');
  const thirdMatch = sportMatches.find((m) => stageType(m.stage) === '3rd');
  if (!finalMatch || !thirdMatch) return null;

  return {
    finalMatchId: finalMatch.id,
    thirdMatchId: thirdMatch.id,
    teamAF: sf1Winner, teamBF: sf2Winner,
    teamA3: sf1Loser,  teamB3: sf2Loser,
  };
}

// ─── Point award (with NO cascade) ──────────────────────────────────────────

// Award IEG points to each section based on its placement, honouring the
// rulebook cascade rule: if an NO has multiple teams in the sport, only its
// best team scores, and the next NO is promoted by one slot for each
// filtered duplicate ahead of them.
//
// In this edition each section is its own NO (sectionNoId defaults to the
// identity function), so the cascade is a no-op. The argument exists so the
// logic stays correct if the data model ever gains an explicit NO field.
export function awardPointsForSport(
  placements: Map<string, number>,
  sectionNoId: (sectionId: string) => string = (s) => s,
): Map<string, number> {
  // Best-per-NO filter.
  const byNo = new Map<string, { sectionId: string; placement: number }>();
  for (const [sectionId, placement] of placements) {
    const noId = sectionNoId(sectionId);
    const cur = byNo.get(noId);
    if (!cur || placement < cur.placement) byNo.set(noId, { sectionId, placement });
  }
  const survivors = new Set([...byNo.values()].map((v) => v.sectionId));

  // Placements of teams that were dropped because a same-NO teammate placed
  // higher. Used to "promote" survivors who sit behind these gaps.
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
