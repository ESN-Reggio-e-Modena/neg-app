// Compatibility shim. Canonical engine lives in lib/scoring/. ponytail: delete once callers migrate.
export {
  pointsFor, awardPointsForSport,
  stageType, isGroupStage, groupLabel, getGroupLabels,
  computeGroupStandings, derivePlacements,
  computeOverallGroupRanking,
  computeSFSeedings, computeFinalSeedings, isRealTeam,
} from '@/lib/scoring';
export type { GroupRow, StageType, SportScoringConfig, PointsTable } from '@/lib/scoring';
import { DEFAULT_POINTS_TABLE } from '@/lib/scoring';

export const IEG_POINTS_TABLE = DEFAULT_POINTS_TABLE;
export const GROUP_MATCH_POINTS = { win: 3, draw: 1, loss: 0 } as const;
