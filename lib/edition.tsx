'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { subscribeCurrentEditionId, subscribeEdition } from './firestore';
import type { Edition } from '@/types';

interface EditionContextType {
  editionId: string | null;
  edition: Edition | null;
  loading: boolean;
}

const EditionContext = createContext<EditionContextType>({
  editionId: null,
  edition: null,
  loading: true,
});

export function EditionProvider({ children }: { children: React.ReactNode }) {
  const [editionId, setEditionId] = useState<string | null>(null);
  const [edition, setEdition] = useState<Edition | null>(null);
  const [resolvedId, setResolvedId] = useState(false);
  const [resolvedEdition, setResolvedEdition] = useState(false);

  useEffect(() => {
    const unsub = subscribeCurrentEditionId((id) => {
      setEditionId(id);
      setResolvedId(true);
      if (!id) {
        setEdition(null);
        setResolvedEdition(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!editionId) return;
    const unsub = subscribeEdition(editionId, (e) => {
      setEdition(e);
      setResolvedEdition(true);
    });
    // Reset on cleanup (i.e. before the next editionId resubscribes), not synchronously
    // in the body — keeps `loading` true between editions without a setState-in-effect.
    return () => { unsub(); setResolvedEdition(false); };
  }, [editionId]);

  const loading = !resolvedId || (!!editionId && !resolvedEdition);

  return (
    <EditionContext.Provider value={{ editionId, edition, loading }}>
      {children}
    </EditionContext.Provider>
  );
}

export function useCurrentEdition() {
  return useContext(EditionContext);
}
