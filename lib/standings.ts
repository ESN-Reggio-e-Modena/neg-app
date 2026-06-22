import type { Match, Sport, Section, Standings, StandingRow } from '@/types';
import { saveStandings } from './firestore';
import { awardPointsForSport, derivePlacements } from './iegPoints';

/**
 * Compute standings from raw match data, applying the IEG Rulebook 2025
 * placement-based scoring (see lib/iegPoints.ts).
 */
export function computeStandings(
  matches: Match[],
  sports: Sport[],
  sections: Section[],
  _editionId: string,
): Omit<Standings, 'id'> {
  const sectionById = new Map(sections.map((s) => [s.id, s]));

  const bySport: Record<string, StandingRow[]> = {};
  const overallBreakdown = new Map<string, Record<string, number>>();
  const overallPlacement = new Map<string, Record<string, number | undefined>>();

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
        // Firestore rejects undefined values, so we only attach `placement`
        // when there is one (sections still in contention are omitted).
        const row: StandingRow = {
          sectionId,
          points: points.get(sectionId) ?? 0,
          breakdown: { [sport.id]: points.get(sectionId) ?? 0 },
        };
        if (placement !== undefined) row.placement = placement;
        return row;
      })
      .sort((a, b) => {
        // Placed sections sort before unplaced; within placed, lower placement first.
        if (a.placement === undefined && b.placement === undefined) {
          return a.sectionId.localeCompare(b.sectionId);
        }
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

      const pl = overallPlacement.get(sectionId) ?? {};
      pl[sport.id] = placements.get(sectionId);
      overallPlacement.set(sectionId, pl);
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
      const aName = sectionById.get(a.sectionId)?.name ?? '';
      const bName = sectionById.get(b.sectionId)?.name ?? '';
      return aName.localeCompare(bName);
    });

  return {
    overall,
    bySport,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Compute and persist standings to Firestore.
 */
export async function recomputeAndSaveStandings(
  matches: Match[],
  sports: Sport[],
  sections: Section[],
  editionId: string,
): Promise<void> {
  const standings = computeStandings(matches, sports, sections, editionId);
  await saveStandings(editionId, standings);
}
