import type { Match } from './_match-types';
import { DEFAULT_CONFIG, type GroupRow, type SportScoringConfig } from './types';
import { computeGroupStandings, getGroupLabels } from './groups';

export interface OverallRow extends GroupRow { ppg: number }

export function computeOverallGroupRanking(
  matches: Match[],
  config: SportScoringConfig = DEFAULT_CONFIG,
): OverallRow[] {
  const labels = getGroupLabels(matches);
  const all: OverallRow[] = [];
  for (const label of labels) {
    for (const row of computeGroupStandings(matches, label, config)) {
      all.push({ ...row, ppg: row.played > 0 ? row.points / row.played : 0 });
    }
  }
  return all.sort((x, y) => {
    if (y.ppg !== x.ppg) return y.ppg - x.ppg;
    const xd = x.played > 0 ? (x.scoreFor - x.scoreAgainst) / x.played : 0;
    const yd = y.played > 0 ? (y.scoreFor - y.scoreAgainst) / y.played : 0;
    if (yd !== xd) return yd - xd;
    return x.sectionId.localeCompare(y.sectionId);
  });
}
