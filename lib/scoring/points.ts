import { DEFAULT_POINTS_TABLE, type PointsTable } from './types';

export function pointsFor(placement: number | undefined, table: PointsTable = DEFAULT_POINTS_TABLE): number {
  if (!placement) return 0;
  return table[placement] ?? 0;
}

export function awardPointsForSport(
  placements: Map<string, number>,
  sectionNoId: (sectionId: string) => string = (s) => s,
  table: PointsTable = DEFAULT_POINTS_TABLE,
): Map<string, number> {
  const byNo = new Map<string, { sectionId: string; placement: number }>();
  for (const [sectionId, placement] of placements) {
    const noId = sectionNoId(sectionId);
    const cur = byNo.get(noId);
    if (!cur || placement < cur.placement) byNo.set(noId, { sectionId, placement });
  }
  const survivors = new Set([...byNo.values()].map((v) => v.sectionId));
  const droppedPlacements = [...placements.entries()]
    .filter(([sid]) => !survivors.has(sid))
    .map(([, p]) => p);

  const result = new Map<string, number>();
  for (const { sectionId, placement } of byNo.values()) {
    const droppedAhead = droppedPlacements.filter((p) => p < placement).length;
    result.set(sectionId, pointsFor(placement - droppedAhead, table));
  }
  return result;
}
