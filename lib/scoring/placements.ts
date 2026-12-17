import type { Match } from './_match-types';
import { DEFAULT_CONFIG, type SportScoringConfig } from './types';
import { stageType } from './groups';
import { matchOutcome } from './display';

export function derivePlacements(
  matches: Match[],
  participatingSectionIds: string[],
  config: SportScoringConfig = DEFAULT_CONFIG,
): Map<string, number> {
  const placements = new Map<string, number>();
  // Sets-based sports decide a match by sets won (same rule as the public podium and the
  // group tables); a match with no set data falls back to its scores.
  const outcome = (mm: Match) =>
    matchOutcome(mm, config.statType === 'sets' && (mm.sets?.length ?? 0) > 0 ? 'sets' : 'goals');
  const decisive = (mm: Match) =>
    mm.teamAId !== 'BYE' && mm.teamBId !== 'BYE' && outcome(mm).decided;

  const f = matches.find((mm) => stageType(mm.stage) === 'F' && decisive(mm));
  if (f) {
    const aWon = outcome(f).aWon;
    const win = aWon ? f.teamAId : f.teamBId;
    const los = aWon ? f.teamBId : f.teamAId;
    placements.set(win, 1); placements.set(los, 2);
  }

  const third = matches.find((mm) => stageType(mm.stage) === '3rd' && decisive(mm));
  if (third) {
    const aWon = outcome(third).aWon;
    const win = aWon ? third.teamAId : third.teamBId;
    const los = aWon ? third.teamBId : third.teamAId;
    if (!placements.has(win)) placements.set(win, 3);
    if (!placements.has(los)) placements.set(los, 4);
  } else {
    // Canonical rule (resolves historical drift): SF losers share 3 transiently.
    for (const sf of matches.filter((mm) => stageType(mm.stage) === 'SF' && decisive(mm))) {
      const los = outcome(sf).aWon ? sf.teamBId : sf.teamAId;
      if (!placements.has(los)) placements.set(los, 3);
    }
  }

  // Everyone in a knockout match is accounted for above (or still alive). The rest
  // (group-eliminated, or out before SF) get 5 once any SF has real teams.
  const knockoutStarted = matches.some(
    (mm) => stageType(mm.stage) === 'SF' &&
      mm.teamAId && mm.teamAId !== 'BYE' && mm.teamAId !== 'TBD' &&
      mm.teamBId && mm.teamBId !== 'BYE' && mm.teamBId !== 'TBD',
  );
  if (knockoutStarted) {
    const inKnockouts = new Set<string>();
    for (const mm of matches) {
      const t = stageType(mm.stage);
      if (t === 'SF' || t === 'F' || t === '3rd') {
        if (mm.teamAId && mm.teamAId !== 'BYE') inKnockouts.add(mm.teamAId);
        if (mm.teamBId && mm.teamBId !== 'BYE') inKnockouts.add(mm.teamBId);
      }
    }
    for (const sid of participatingSectionIds) {
      if (!placements.has(sid) && !inKnockouts.has(sid)) placements.set(sid, 5);
    }
  }

  return placements;
}
