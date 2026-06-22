import type { Match } from './_match-types';
import type { StatType } from './types';
import { isGroupStage, stageType, getGroupLabels, computeGroupStandings } from './groups';
import { setsWon } from './sets';

// Returns true if a team ID is a real section (not a placeholder).
export function isRealTeam(id: string | undefined): boolean {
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
  // Bespoke bracket present (quarter-finals) => the OC seeds the knockout manually.
  if (sportMatches.some((mm) => stageType(mm.stage) === 'QF')) return null;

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
//
// For set-based sports (statType === 'sets') decisive means the sets-won count
// differs (w.a !== w.b), and the winner is the team that won more sets.
// For all other sports the existing total-score logic applies.
export function computeFinalSeedings(
  sportMatches: Match[],
  statType: StatType = 'goals',
): {
  finalMatchId: string;
  thirdMatchId: string;
  teamAF: string; teamBF: string;
  teamA3: string; teamB3: string;
} | null {
  const isDecisive = (m: Match): boolean => {
    if (statType === 'sets') {
      const w = setsWon(m.sets ?? []);
      return w.a !== w.b;
    }
    return m.scoreA !== m.scoreB;
  };

  const sfs = sportMatches
    .filter(
      (m) =>
        stageType(m.stage) === 'SF' &&
        m.status === 'finished' &&
        isRealTeam(m.teamAId) &&
        isRealTeam(m.teamBId) &&
        isDecisive(m),
    )
    .sort((a, b) => a.datetime.localeCompare(b.datetime) || a.id.localeCompare(b.id));
  if (sfs.length < 2) return null;

  const winnerOf = (m: Match): string => {
    if (statType === 'sets') {
      const w = setsWon(m.sets ?? []);
      return w.a > w.b ? m.teamAId : m.teamBId;
    }
    return m.scoreA > m.scoreB ? m.teamAId : m.teamBId;
  };
  const loserOf = (m: Match): string => {
    if (statType === 'sets') {
      const w = setsWon(m.sets ?? []);
      return w.a > w.b ? m.teamBId : m.teamAId;
    }
    return m.scoreA > m.scoreB ? m.teamBId : m.teamAId;
  };

  const sf1 = sfs[0];
  const sf2 = sfs[1];
  const sf1Winner = winnerOf(sf1);
  const sf1Loser  = loserOf(sf1);
  const sf2Winner = winnerOf(sf2);
  const sf2Loser  = loserOf(sf2);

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
