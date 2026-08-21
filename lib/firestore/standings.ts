import {
  doc,
  setDoc,
  onSnapshot,
  db,
} from './_client';
import type { Standings } from '@/types';

// ─── Standings ────────────────────────────────────────────────────────────────
export async function saveStandings(editionId: string, data: Omit<Standings, 'id'>): Promise<void> {
  await setDoc(doc(db, 'standings', editionId), data, { merge: true });
}

export function subscribeStandings(editionId: string, cb: (s: Standings | null) => void) {
  return onSnapshot(doc(db, 'standings', editionId), (snap) => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Standings) : null);
  });
}
