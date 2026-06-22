import type { Match } from './_match-types';
import { DEFAULT_CONFIG, type SportScoringConfig } from './types';
import { stageType } from './groups';

export function derivePlacements(
  matches: Match[],
  participatingSectionIds: string[],
  _config: SportScoringConfig = DEFAULT_CONFIG,
): Map<string, number> {
  const placements = new Map<string, number>();
  const decisive = (mm: Match) =>
    mm.status === 'finished' && mm.teamAId !== 'BYE' && mm.teamBId !== 'BYE' && mm.scoreA !== mm.scoreB;

  const f = matches.find((mm) => stageType(mm.stage) === 'F' && decisive(mm));
  if (f) {
    const win = f.scoreA > f.scoreB ? f.teamAId : f.teamBId;
    const los = f.scoreA > f.scoreB ? f.teamBId : f.teamAId;
    placements.set(win, 1); placements.set(los, 2);
  }

  const third = matches.find((mm) => stageType(mm.stage) === '3rd' && decisive(mm));
  if (third) {
    const win = third.scoreA > third.scoreB ? third.teamAId : third.teamBId;
    const los = third.scoreA > third.scoreB ? third.teamBId : third.teamAId;
    if (!placements.has(win)) placements.set(win, 3);
    if (!placements.has(los)) placements.set(los, 4);
  } else {
    // Canonical rule (resolves IEG drift): SF losers share 3 transiently.
    for (const sf of matches.filter((mm) => stageType(mm.stage) === 'SF' && decisive(mm))) {
      const los = sf.scoreA > sf.scoreB ? sf.teamBId : sf.teamAId;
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
      if (t === 'QF' || t === 'SF' || t === 'F' || t === '3rd') {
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
