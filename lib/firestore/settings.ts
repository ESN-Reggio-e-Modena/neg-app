import {
  getDoc,
  setDoc,
  onSnapshot,
  currentEditionDoc,
} from './_client';

// ─── Current Edition Selector ────────────────────────────────────────────────
// A single doc at `settings/current` holds { editionId } — the edition the
// public site reads from. Admin picks which edition is "current".
export async function getCurrentEditionId(): Promise<string | null> {
  const snap = await getDoc(currentEditionDoc());
  return snap.exists() ? ((snap.data() as { editionId?: string }).editionId ?? null) : null;
}

export async function setCurrentEditionId(editionId: string): Promise<void> {
  await setDoc(currentEditionDoc(), { editionId }, { merge: true });
}

export async function clearCurrentEditionId(): Promise<void> {
  await setDoc(currentEditionDoc(), { editionId: null }, { merge: true });
}

export function subscribeCurrentEditionId(cb: (id: string | null) => void) {
  return onSnapshot(currentEditionDoc(), (snap) => {
    cb(snap.exists() ? ((snap.data() as { editionId?: string }).editionId ?? null) : null);
  });
}
