import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  db,
  snapshot,
} from './_client';
import type { Edition } from '@/types';

// ─── Editions ────────────────────────────────────────────────────────────────
export async function getEditions(): Promise<Edition[]> {
  const snap = await getDocs(collection(db, 'editions'));
  return snapshot<Edition>(snap);
}

export async function getEdition(id: string): Promise<Edition | null> {
  const snap = await getDoc(doc(db, 'editions', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Edition) : null;
}

export async function saveEdition(data: Omit<Edition, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'editions', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'editions'), data);
  return ref.id;
}

export async function deleteEdition(id: string): Promise<void> {
  await deleteDoc(doc(db, 'editions', id));
}

export function subscribeEdition(id: string, cb: (e: Edition | null) => void) {
  return onSnapshot(doc(db, 'editions', id), (snap) => {
    cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Edition) : null);
  });
}

export function subscribeEditions(cb: (e: Edition[]) => void) {
  return onSnapshot(collection(db, 'editions'), (snap) => cb(snapshot<Edition>(snap)));
}
