import type { Match, Sport, Section, Standings } from '@/types';
import { saveStandings, getEdition } from './firestore';
import { computeStandings as engineComputeStandings } from './scoring';

// Recompute standings via the pure engine (lib/scoring) and persist them.
// The admin UI calls this after match writes for instant feedback; the
// Cloud Function (functions/src) is the server-side safety net.
export async function recomputeAndSaveStandings(
  matches: Match[],
  sports: Sport[],
  sections: Section[],
  editionId: string,
): Promise<void> {
  const edition = await getEdition(editionId);
  const standings = engineComputeStandings(matches, sports, sections, { pointsTable: edition?.pointsTable });
  await saveStandings(editionId, standings);
}
