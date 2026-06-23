import {
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  db,
  snapshot,
} from './_client';
import type { Standings } from '@/types';

// ─── Standings ────────────────────────────────────────────────────────────────
export async function getStandings(editionId: string): Promise<Standings | null> {
  const snap = await getDoc(doc(db, 'standings', editionId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Standings) : null;
}

export async function saveStandings(editionId: string, data: Omit<Standings, 'id'>): Promise<void> {
  await setDoc(doc(db, 'standings', editionId), data, { merge: true });
}

export function subscribeStandings(editionId: string, cb: (s: Standings | null) => void) {
  return onSnapshot(doc(db, 'standings', editionId), (snap) => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Standings) : null);
  });
}
