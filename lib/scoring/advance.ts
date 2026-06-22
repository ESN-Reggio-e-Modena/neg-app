import type { Match } from './_match-types';
import type { SportScoringConfig } from './types';
import { DEFAULT_CONFIG } from './types';
import { getGroupLabels, computeGroupStandings } from './groups';
import { computeOverallGroupRanking } from './overall';

export function advancingSectionIds(
  matches: Match[],
  advancing: number,
  config: SportScoringConfig = DEFAULT_CONFIG,
): Set<string> {
  const groups = getGroupLabels(matches);
  const out = new Set<string>();
  if (groups.length === 0 || advancing <= 0) return out;

  const perGroup = Math.floor(advancing / groups.length);
  const remainder = advancing - perGroup * groups.length;

  const candidates: string[] = []; // the (perGroup+1)-th team in each group
  for (const label of groups) {
    const rows = computeGroupStandings(matches, label, config);
    for (let i = 0; i < Math.min(perGroup, rows.length); i++) out.add(rows[i].sectionId);
    if (remainder > 0 && rows.length > perGroup) candidates.push(rows[perGroup].sectionId);
  }

  if (remainder > 0 && candidates.length > 0) {
    const overall = computeOverallGroupRanking(matches, config);
    const rank = new Map(overall.map((r, idx) => [r.sectionId, idx]));
    candidates
      .sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
      .slice(0, remainder)
      .forEach((id) => out.add(id));
  }
  return out;
}
