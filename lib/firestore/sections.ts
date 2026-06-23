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
import type { Section } from '@/types';

// ─── Sections ────────────────────────────────────────────────────────────────
export async function getSections(editionId: string): Promise<Section[]> {
  const q = query(collection(db, 'sections'), where('editionId', '==', editionId));
  const snap = await getDocs(q);
  return snapshot<Section>(snap);
}

export async function saveSection(data: Omit<Section, 'id'>, id?: string): Promise<string> {
  if (id) {
    await setDoc(doc(db, 'sections', id), data, { merge: true });
    return id;
  }
  const ref = await addDoc(collection(db, 'sections'), data);
  return ref.id;
}

export async function deleteSection(id: string): Promise<void> {
  await deleteDoc(doc(db, 'sections', id));
}

export function subscribeSections(editionId: string, cb: (s: Section[]) => void) {
  const q = query(collection(db, 'sections'), where('editionId', '==', editionId));
  return onSnapshot(q, (snap) => cb(snapshot<Section>(snap)));
}
