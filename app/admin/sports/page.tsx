'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, ToggleLeft, ToggleRight, X, AlertCircle } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports, saveSport, deleteSport, saveEdition } from '@/lib/firestore';
import { GROUP_MATCH_POINTS, DEFAULT_POINTS_TABLE } from '@/lib/scoring';
import type { Sport } from '@/types';

// Points table as a string map, so number <input>s edit cleanly.
function toStrMap(table: Record<number, number>): Record<number, string> {
  return Object.fromEntries(Object.entries(table).map(([k, v]) => [k, String(v)]));
}

interface FormState {
  name: string;
  icon: string;
  groups: string;
  statType: 'goals' | 'points' | 'sets';
  win: number;
  drawsAllowed: boolean;
  draw: number;
  advancing: number;
}

const BLANK_FORM: FormState = {
  name: '',
  icon: '🏆',
  groups: 'Group 1',
  statType: 'goals',
  win: 3,
  drawsAllowed: true,
  draw: 1,
  advancing: 4,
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
    if (!editionId) return;
    const unsub = subscribeSports(editionId, setSports);
    return () => { unsub(); setSports([]); };
  }, [editionId]);

  function openAdd() {
    setEditId(null);
    setForm({ ...BLANK_FORM });
    setError(null);
    setShowModal(true);
  }

  function openEdit(s: Sport) {
    setEditId(s.id);
    setForm({
      name: s.name,
      icon: s.icon,
      groups: s.groups.join('\n'),
      statType: s.statType,
      win: s.scoring.win,
      drawsAllowed: s.scoring.draw !== null,
      draw: s.scoring.draw ?? 1,
      advancing: s.advancing,
    });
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

    // Parse groups: split on newlines and commas, trim, drop empties
    const parsedGroups = form.groups
      .split(/[\n,]/)
      .map((g) => g.trim())
      .filter(Boolean);
    // Validate
    if (parsedGroups.length === 0) { setError('At least one group is required.'); return; }
    const groups = parsedGroups;
    const winVal = Number(form.win);
    if (!Number.isInteger(winVal) || winVal <= 0) { setError('Win points must be a positive integer.'); return; }
    const advancingVal = Number(form.advancing);
    if (!Number.isInteger(advancingVal) || advancingVal <= 0) { setError('Advancing must be a positive integer.'); return; }
    if (form.drawsAllowed) {
      const drawVal = Number(form.draw);
      if (!Number.isInteger(drawVal) || drawVal < 0) { setError('Draw points must be a non-negative integer.'); return; }
    }

    setSaving(true);
    setError(null);
    try {
      const existing = editId ? sports.find((s) => s.id === editId) : null;
      await saveSport({
        editionId,
        name: form.name.trim(),
        icon: form.icon || '🏆',
        groups,
        scoring: {
          win: Number(form.win),
          draw: form.drawsAllowed ? Number(form.draw) : null,
        },
        statType: form.statType,
        advancing: Number(form.advancing),
        active: existing?.active ?? true,
      }, editId ?? undefined);
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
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
    return <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition />;
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Sports</h1>
          <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Manage the sports running this edition. All sports follow the NEG group-stage → knockout format.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Sport
        </button>
      </div>

      <RulebookReference edition={edition} editionId={editionId} />

      {sports.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--neg-grey)' }}>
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
                    <div style={{ fontSize: '0.8rem', color: 'var(--neg-grey)' }}>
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
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: s.active ? 'var(--neg-green)' : 'var(--neg-grey)', padding: 4 }}
                  >
                    {s.active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                  </button>
                  <button
                    title="Delete"
                    onClick={() => handleDelete(s)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)', padding: 4 }}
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
              <button onClick={closeModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)' }}>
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

              <div className="form-field">
                <label className="form-label">Groups (one per line)</label>
                <textarea
                  className="form-input"
                  rows={4}
                  value={form.groups}
                  onChange={(e) => setForm((p) => ({ ...p, groups: e.target.value }))}
                  placeholder="Group 1&#10;Group 2&#10;Group 3"
                  style={{ resize: 'vertical', fontFamily: 'inherit' }}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Stat type</label>
                <select
                  className="form-input"
                  value={form.statType}
                  onChange={(e) => setForm((p) => ({ ...p, statType: e.target.value as 'goals' | 'points' | 'sets' }))}
                >
                  <option value="goals">Goals</option>
                  <option value="points">Points</option>
                  <option value="sets">Sets</option>
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Win points</label>
                <input
                  type="number"
                  className="form-input"
                  min={1}
                  value={form.win}
                  onChange={(e) => setForm((p) => ({ ...p, win: Number(e.target.value) }))}
                  style={{ width: 96 }}
                />
              </div>

              <div className="form-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={form.drawsAllowed}
                    onChange={(e) => setForm((p) => ({ ...p, drawsAllowed: e.target.checked }))}
                  />
                  Draws allowed
                </label>
                {form.drawsAllowed && (
                  <div style={{ marginTop: 8 }}>
                    <label className="form-label">Draw points</label>
                    <input
                      type="number"
                      className="form-input"
                      min={0}
                      value={form.draw}
                      onChange={(e) => setForm((p) => ({ ...p, draw: Number(e.target.value) }))}
                      style={{ width: 96 }}
                    />
                  </div>
                )}
              </div>

              <div className="form-field">
                <label className="form-label">Teams advancing (per group)</label>
                <input
                  type="number"
                  className="form-input"
                  min={1}
                  value={form.advancing}
                  onChange={(e) => setForm((p) => ({ ...p, advancing: Number(e.target.value) }))}
                  style={{ width: 96 }}
                />
              </div>

              <p style={{ fontSize: '0.82rem', color: 'var(--neg-grey)', margin: 0, lineHeight: 1.5 }}>
                Scoring follows the NEG 2026 Rulebook — overall points per placement are set in the editable points table below.
                Group-stage match points are set above (win / draw / loss).
              </p>

              {error && (
                <div style={{ color: 'var(--neg-magenta)', fontSize: '0.85rem' }}>{error}</div>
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
  const [localPts, setLocalPts] = useState<Record<number, string>>(() => toStrMap(resolvedTable));
  const [ptsSaving, setPtsSaving] = useState(false);
  const [ptsError, setPtsError] = useState<string | null>(null);

  // Re-sync local state when the edition's pointsTable changes (e.g. after a remote
  // save) — adjust during render rather than a useEffect, so the compiler can optimize.
  const [syncedTable, setSyncedTable] = useState(edition?.pointsTable);
  if (edition?.pointsTable !== syncedTable) {
    setSyncedTable(edition?.pointsTable);
    setLocalPts(toStrMap(resolvedTable));
  }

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
    }
    setPtsSaving(false);
  }

  const placements = Object.keys(localPts).map(Number).sort((a, b) => a - b);

  function ordinal(n: number) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
  }

  return (
    <div className="card" style={{ marginBottom: 20, padding: 18 }}>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>NEG 2026 Rulebook</div>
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
                <span style={{ fontSize: '0.78rem', color: 'var(--neg-grey)' }}>pts</span>
              </div>
            ))}
          </div>
          {ptsError && (
            <div style={{ color: 'var(--neg-magenta)', fontSize: '0.8rem', marginTop: 6 }}>{ptsError}</div>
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
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Win: <span style={{ color: 'var(--neg-cyan)' }}>{GROUP_MATCH_POINTS.win}</span>
            </span>
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Draw: <span style={{ color: 'var(--neg-cyan)' }}>{GROUP_MATCH_POINTS.draw}</span>
            </span>
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.78rem', fontWeight: 600 }}>
              Loss: <span style={{ color: 'var(--neg-cyan)' }}>{GROUP_MATCH_POINTS.loss}</span>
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
      <AlertCircle size={22} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
        <p style={{ color: 'var(--neg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
          Sports belong to an edition of the games. Create an edition and mark it as current before adding sports.
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
