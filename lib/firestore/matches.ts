import {
  collection,
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  db,
  snapshot,
  sortByDatetime,
} from './_client';
import type { Match } from '@/types';

// ─── Matches ─────────────────────────────────────────────────────────────────
// Queries filter by editionId/sportId only; we sort client-side to avoid the
// composite-index dance (datasets are small — at most a few hundred matches
// per edition).
export async function saveMatch(data: Omit<Match, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'matches', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'matches'), data);
  return ref.id;
}

export async function deleteMatch(id: string): Promise<void> {
  await deleteDoc(doc(db, 'matches', id));
}

export function subscribeMatches(editionId: string, cb: (m: Match[]) => void) {
  const q = query(collection(db, 'matches'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(sortByDatetime(snapshot<Match>(snap))));
}
