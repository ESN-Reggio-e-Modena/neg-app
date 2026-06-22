'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, ToggleLeft, ToggleRight, X, AlertCircle } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports, saveSport, deleteSport, saveEdition } from '@/lib/firestore';
import { GROUP_MATCH_POINTS } from '@/lib/iegPoints';
import { DEFAULT_POINTS_TABLE } from '@/lib/scoring';
import type { Sport } from '@/types';

interface FormState {
  name: string;
  icon: string;
}

const BLANK_FORM: FormState = {
  name: '',
  icon: '🏆',
};

export default function SportsPage() {
  const { editionId, edition, loading: editionLoading } = useCurrentEdition();
  const [sports, setSports] = useState<Sport[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) { setSports([]); return; }
    const unsub = subscribeSports(editionId, setSports);
    return unsub;
  }, [editionId]);

  function openAdd() {
    setEditId(null);
    setForm({ ...BLANK_FORM });
    setError(null);
    setShowModal(true);
  }

  function openEdit(s: Sport) {
    setEditId(s.id);
    setForm({ name: s.name, icon: s.icon });
    setError(null);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditId(null);
    setError(null);
  }

  async function handleSave() {
    if (!editionId) return;
    if (!form.name.trim()) { setError('Name is required.'); return; }
    setSaving(true);
    setError(null);
    try {
      const existing = editId ? sports.find((s) => s.id === editId) : null;
      await saveSport({
        editionId,
        name: form.name.trim(),
        icon: form.icon || '🏆',
        // Preserve existing config when editing; use defaults only for new sports
        groups: existing?.groups ?? ['Group 1'],
        scoring: existing?.scoring ?? { win: 3, draw: 1 },
        statType: existing?.statType ?? 'goals',
        advancing: existing?.advancing ?? 4,
        active: existing?.active ?? true,
      }, editId ?? undefined);
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: Sport) {
    try {
      await saveSport({ ...s, active: !s.active }, s.id);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not toggle.');
    }
  }

  async function handleDelete(s: Sport) {
    if (!confirm(`Delete "${s.name}"? Matches already created for this sport will remain but be orphaned.`)) return;
    try {
      await deleteSport(s.id);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not delete.');
    }
  }

  if (editionLoading) {
    return <div style={{ color: 'var(--ieg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition />;
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Sports</h1>
          <p style={{ color: 'var(--ieg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Manage the sports running this edition. All sports follow the IEG group-stage → knockout format.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Sport
        </button>
      </div>

      <RulebookReference edition={edition} editionId={editionId} />

      {sports.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--ieg-grey)' }}>
          No sports yet. Click <strong>Add Sport</strong> to create the first one.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {sports.map((s) => (
            <div key={s.id} className="card" style={{ opacity: s.active ? 1 : 0.55 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ fontSize: '2rem' }}>{s.icon}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{s.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ieg-grey)' }}>
                      Group stage → Semi-finals → Final + 3rd-place
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button className="btn-ghost" style={{ padding: '8px 14px', fontSize: '0.82rem' }} onClick={() => openEdit(s)}>
                    Edit
                  </button>
                  <button
                    title={s.active ? 'Deactivate' : 'Activate'}
                    onClick={() => toggleActive(s)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: s.active ? 'var(--ieg-green)' : 'var(--ieg-grey)', padding: 4 }}
                  >
                    {s.active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                  </button>
                  <button
                    title="Delete"
                    onClick={() => handleDelete(s)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ieg-grey)', padding: 4 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 24px 0' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{editId ? 'Edit Sport' : 'Add Sport'}</h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ieg-grey)' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="admin-icon-grid">
                <div className="form-field">
                  <label className="form-label">Icon</label>
                  <input className="form-input" value={form.icon}
                    onChange={(e) => setForm((p) => ({ ...p, icon: e.target.value }))}
                    style={{ fontSize: '1.4rem', textAlign: 'center' }} />
                </div>
                <div className="form-field">
                  <label className="form-label">Sport Name</label>
                  <input className="form-input" value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Futsal" />
                </div>
              </div>

              <p style={{ fontSize: '0.82rem', color: 'var(--ieg-grey)', margin: 0, lineHeight: 1.5 }}>
                Scoring is fixed by the IEG Rulebook 2025 — points awarded per final placement
                (1st = 9, 2nd = 6, 3rd = 4, 4th = 3, 5th = 2, 6th = 1).
                Group-stage match points are 3 / 1 / 0 for win / draw / loss.
              </p>

              {error && (
                <div style={{ color: 'var(--ieg-magenta)', fontSize: '0.85rem' }}>{error}</div>
              )}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 8 }}>
                <button className="btn-ghost" onClick={closeModal}>Cancel</button>
                <button className="btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Sport'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RulebookReference({
  edition,
  editionId,
}: {
  edition: import('@/types').Edition | null;
  editionId: string | null;
}) {
  // Resolved points table: edition override or default
  const resolvedTable: Record<number, number> = edition?.pointsTable ?? DEFAULT_POINTS_TABLE;

  // Local edit state — a string map so number inputs work cleanly
  const [localPts, setLocalPts] = useState<Record<number, string>>(() =>
    Object.fromEntries(Object.entries(resolvedTable).map(([k, v]) => [k, String(v)]))
  );
  const [ptsSaving, setPtsSaving] = useState(false);
  const [ptsError, setPtsError] = useState<string | null>(null);

  // Re-sync local state when the edition's pointsTable changes (e.g. after a remote save)
  useEffect(() => {
    setLocalPts(
      Object.fromEntries(Object.entries(resolvedTable).map(([k, v]) => [k, String(v)]))
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edition?.pointsTable]);

  async function savePointsTable() {
    if (!edition || !editionId) return;
    const parsed: Record<number, number> = {};
    for (const [k, v] of Object.entries(localPts)) {
      const n = parseInt(v, 10);
      if (isNaN(n)) { setPtsError(`Invalid value for placement ${k}.`); return; }
      parsed[Number(k)] = n;
    }
    setPtsSaving(true);
    setPtsError(null);
    try {
      const { id: _id, ...rest } = edition;
      await saveEdition({ ...rest, pointsTable: parsed }, editionId);
    } catch (e) {
      setPtsError(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setPtsSaving(false);
    }
  }

  const placements = Object.keys(localPts).map(Number).sort((a, b) => a - b);

  function ordinal(n: number) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
  }

  return (
    <div className="card" style={{ marginBottom: 20, padding: 18 }}>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>IEG Rulebook 2025</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8 }}>Final placement points</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {placements.map((p) => (
              <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, width: 36, flexShrink: 0 }}>
                  {ordinal(p)}
                </label>
                <input
                  type="number"
                  className="form-input"
                  style={{ width: 72, padding: '4px 8px', fontSize: '0.85rem' }}
                  value={localPts[p] ?? ''}
                  onChange={(e) =>
                    setLocalPts((prev) => ({ ...prev, [p]: e.target.value }))
                  }
                  min={0}
                />
                <span style={{ fontSize: '0.78rem', color: 'var(--ieg-grey)' }}>pts</span>
              </div>
            ))}
          </div>
          {ptsError && (
            <div style={{ color: 'var(--ieg-magenta)', fontSize: '0.8rem', marginTop: 6 }}>{ptsError}</div>
          )}
          <button
            className="btn-primary"
            style={{ marginTop: 12, fontSize: '0.82rem', padding: '6px 14px' }}
            onClick={savePointsTable}
            disabled={ptsSaving || !editionId}
          >
            {ptsSaving ? 'Saving…' : 'Save points table'}
          </button>
        </div>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Group stage</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 4 }}>Match points</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <span style={{ background: 'var(--ieg-off)', border: '1px solid var(--ieg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Win: <span style={{ color: 'var(--ieg-cyan)' }}>{GROUP_MATCH_POINTS.win}</span>
            </span>
            <span style={{ background: 'var(--ieg-off)', border: '1px solid var(--ieg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Draw: <span style={{ color: 'var(--ieg-cyan)' }}>{GROUP_MATCH_POINTS.draw}</span>
            </span>
            <span style={{ background: 'var(--ieg-off)', border: '1px solid var(--ieg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Loss: <span style={{ color: 'var(--ieg-cyan)' }}>{GROUP_MATCH_POINTS.loss}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function NoCurrentEdition() {
  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 640 }}>
      <AlertCircle size={22} color="var(--ieg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
        <p style={{ color: 'var(--ieg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
          Sports belong to an edition of the games. Create an edition and mark it as current before adding sports.
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
