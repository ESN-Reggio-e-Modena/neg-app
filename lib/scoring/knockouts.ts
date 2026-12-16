import type { Match } from './_match-types';
import type { StatType } from './types';
import { computeSFSeedings, computeFinalSeedings } from './seedings';

export interface KnockoutUpdate {
  id: string;
  teamAId: string;
  teamBId: string;
}

// Which knockout matches (semi-finals, final, 3rd place) need their teams set or corrected,
// given the current results. Pure: the Cloud Function applies the returned list.
// Only matches whose teams differ from the computed ones are returned, so a second
// call after applying the updates returns [] (no write loop).
export function planKnockoutAssignments(
  matches: Match[],
  sports: { id: string; statType: StatType }[],
): KnockoutUpdate[] {
  const updates: KnockoutUpdate[] = [];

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

  return updates;
}
