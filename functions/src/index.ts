import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { recomputeEdition } from './recompute';
import type { Match } from './_shared/domain';

initializeApp();

// ─── Trigger: any match write ─────────────────────────────────────────────────
// This is the server-side safety net. The admin UI also recomputes client-side
// for instant feedback; this function guarantees standings stay consistent even
// if the admin closes the tab mid-write or a rogue write comes in via the CLI.
export const onMatchWrite = onDocumentWritten('matches/{matchId}', async (event) => {
  const before = event.data?.before.data() as Match | undefined;
  const after = event.data?.after.data() as Match | undefined;
  const editionId = after?.editionId ?? before?.editionId;
  if (!editionId) {
    logger.warn('Match write with no editionId — skipping recompute', { matchId: event.params.matchId });
    return;
  }
  try {
    await recomputeEdition(getFirestore(), editionId);
  } catch (e) {
    logger.error('Recompute failed', { editionId, error: e instanceof Error ? e.message : String(e) });
    throw e;
  }
});
