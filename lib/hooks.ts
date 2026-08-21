'use client';

import { useEffect, useState } from 'react';

// Subscribe to an edition-scoped Firestore collection for the lifetime of the
// current edition. Handles the guard (no edition yet), unsubscribe on change/
// unmount, and resetting to `initial` afterwards so stale data never flashes.
//
//   const matches = useEditionData<Match[]>(editionId, subscribeMatches, []);
//   const standings = useEditionData<Standings | null>(editionId, subscribeStandings, null);
export function useEditionData<T>(
  editionId: string | null,
  subscribe: (editionId: string, cb: (data: T) => void) => () => void,
  initial: T,
): T {
  const [data, setData] = useState<T>(initial);

  useEffect(() => {
    if (!editionId) return;
    const unsub = subscribe(editionId, setData);
    return () => { unsub(); setData(initial); };
    // Call sites pass module-level subscribe fns and literal initials, so this
    // behaves as editionId-only in practice while staying rule-correct.
  }, [editionId, subscribe, initial]);

  return data;
}
