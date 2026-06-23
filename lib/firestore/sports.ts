import {
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  db,
  snapshot,
} from './_client';
import type { Sport } from '@/types';

// ─── Sports ──────────────────────────────────────────────────────────────────
export async function getSports(editionId: string): Promise<Sport[]> {
  const q = query(collection(db, 'sports'), where('editionId', '==', editionId));
  const snap = await getDocs(q);
  return snapshot<Sport>(snap);
}

export async function saveSport(data: Omit<Sport, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'sports', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'sports'), data);
  return ref.id;
}

export async function deleteSport(id: string): Promise<void> {
  await deleteDoc(doc(db, 'sports', id));
}

export function subscribeSports(editionId: string, cb: (s: Sport[]) => void) {
  const q = query(collection(db, 'sports'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(snapshot<Sport>(snap)));
}
