import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  db,
  snapshot,
} from './_client';
import type { AuditEntry } from '@/types';

// ─── Audit Log ────────────────────────────────────────────────────────────────
export async function addAuditEntry(entry: Omit<AuditEntry, 'id'>): Promise<void> {
  await addDoc(collection(db, 'auditLog'), entry);
}

export async function getAuditLog(limit = 20): Promise<AuditEntry[]> {
  const q = query(collection(db, 'auditLog'), orderBy('timestamp', 'desc'));
  const snap = await getDocs(q);
  return snapshot<AuditEntry>(snap).slice(0, limit);
}
