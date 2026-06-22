import type { Match } from './_match-types';
import {
  DEFAULT_CONFIG, DEFAULT_POINTS_TABLE,
  type SportScoringConfig, type PointsTable,
} from './types';
import type { SportInput, SectionInput, StandingRow, StandingsResult } from './standings-types';
import { derivePlacements } from './placements';
import { awardPointsForSport } from './points';

export function sportConfigOf(sport: SportInput): SportScoringConfig {
  return {
    win: sport.scoring?.win ?? DEFAULT_CONFIG.win,
    draw: sport.scoring?.draw !== undefined ? sport.scoring.draw : DEFAULT_CONFIG.draw,
    statType: sport.statType ?? DEFAULT_CONFIG.statType,
  };
}

export function computeStandings(
  matches: Match[],
  sports: SportInput[],
  sections: SectionInput[],
  opts: { pointsTable?: PointsTable; now?: string } = {},
): StandingsResult {
  const pointsTable = opts.pointsTable ?? DEFAULT_POINTS_TABLE;
  const sectionById = new Map(sections.map((s) => [s.id, s]));
  const noIdOf = (id: string) => sectionById.get(id)?.noId ?? id;

  const bySport: Record<string, StandingRow[]> = {};
  const overallBreakdown = new Map<string, Record<string, number>>();

  for (const sport of sports) {
    const config = sportConfigOf(sport);
    const sportMatches = matches.filter((m) => m.sportId === sport.id);
    const participating = sections.filter((s) => s.sportIds.includes(sport.id)).map((s) => s.id);

    const placements = derivePlacements(sportMatches, participating, config);
    const points = awardPointsForSport(placements, noIdOf, pointsTable);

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
      const points = Object.values(breakdown).reduce((sum, n) => sum + n, 0);
      return { sectionId: s.id, points, breakdown };
    })
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      const an = sectionById.get(a.sectionId)?.name ?? '';
      const bn = sectionById.get(b.sectionId)?.name ?? '';
      return an.localeCompare(bn) || a.sectionId.localeCompare(b.sectionId);
    });

  return { overall, bySport, updatedAt: opts.now ?? new Date().toISOString() };
}
