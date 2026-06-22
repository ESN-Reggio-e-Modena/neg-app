import type { Match, Sport, Section, Standings } from '@/types';
import { saveStandings, getEdition } from './firestore';
import { computeStandings as engineComputeStandings } from './scoring';

export function computeStandings(
  matches: Match[],
  sports: Sport[],
  sections: Section[],
  _editionId: string,
  pointsTable?: Record<number, number>,
): Omit<Standings, 'id'> {
  return engineComputeStandings(matches, sports, sections, { pointsTable });
}

export async function recomputeAndSaveStandings(
  matches: Match[],
  sports: Sport[],
  sections: Section[],
  editionId: string,
): Promise<void> {
  const edition = await getEdition(editionId);
  const standings = computeStandings(matches, sports, sections, editionId, edition?.pointsTable);
  await saveStandings(editionId, standings);
}
