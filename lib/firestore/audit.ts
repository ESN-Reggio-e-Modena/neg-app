import { collection, addDoc, db } from './_client';
import { auth } from '../firebase';
import type { AuditEntry } from '@/types';

// ─── Audit Log ────────────────────────────────────────────────────────────────
// Append-only trail of admin mutations. Reads are restricted to signed-in
// users by firestore.rules; nothing may update or delete entries.
// Call after a mutation succeeds.

export type AuditAction = 'create' | 'update' | 'delete' | 'set-current' | 'apply-draw' | 'seed' | 'wipe';

// Best-effort audit write. Never throws — a failed log entry must not break
// an admin action that already succeeded. `before`/`after` must be plain
// objects; undefined values are omitted (Firestore rejects nested undefined).
export async function logAdminAction(
  action: AuditAction,
  entity: string,
  entityId: string,
  data: { before?: Record<string, unknown>; after?: Record<string, unknown> } = {},
): Promise<void> {
  const entry: Omit<AuditEntry, 'id'> = {
    action,
    entity,
    entityId,
    adminEmail: auth.currentUser?.email ?? 'unknown',
    timestamp: new Date().toISOString(),
    ...(data.before !== undefined ? { before: data.before } : {}),
    ...(data.after !== undefined ? { after: data.after } : {}),
  };
  try {
    await addDoc(collection(db, 'auditLog'), entry);
  } catch (e) {
    console.warn('Audit log write failed:', e);
  }
}
