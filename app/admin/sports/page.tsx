'use client';

import { Plus, Trash2, ToggleLeft, ToggleRight, X } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import NoCurrentEdition from '@/app/admin/_components/NoCurrentEdition';
import RulebookReference from './_components/RulebookReference';
import { useSportsForm } from './_hooks/useSportsForm';

export default function SportsPage() {
  const { editionId, edition, loading: editionLoading } = useCurrentEdition();
  const {
    sports,
    showModal,
    editId,
    form,
    setForm,
    saving,
    error,
    openAdd,
    openEdit,
    closeModal,
    handleSave,
    toggleActive,
    handleDelete,
  } = useSportsForm(editionId);

  if (editionLoading) {
    return <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition body="Sports belong to an edition of the games. Create an edition and mark it as current before adding sports." />;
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
            <div key={s.id} className="card">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span style={{ fontSize: '2rem' }}>{s.icon}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                      {s.name}
                      {!s.active && (
                        <span style={{ marginLeft: 10, padding: '2px 8px', borderRadius: 'var(--radius-sm)', fontSize: '0.8125rem', color: 'var(--warn)', background: 'var(--warn-bg)', border: '1px solid color-mix(in srgb, var(--warn) 35%, transparent)' }}>
                          Inactive
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)' }}>
                      Group stage → Semi-finals → Final + 3rd-place
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button className="btn-ghost" style={{ padding: '8px 14px', fontSize: '0.82rem' }} onClick={() => openEdit(s)}>
                    Edit
                  </button>
                  <button
                    className="icon-btn"
                    title={s.active ? 'Deactivate' : 'Activate'}
                    aria-label={s.active ? 'Deactivate sport' : 'Activate sport'}
                    onClick={() => toggleActive(s)}
                    style={{ color: s.active ? 'var(--ok)' : 'var(--neg-grey)' }}
                  >
                    {s.active ? <ToggleRight size={22} /> : <ToggleLeft size={22} />}
                  </button>
                  <button className="icon-btn" title="Delete" aria-label="Delete sport" onClick={() => handleDelete(s)}>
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
              <button className="icon-btn" aria-label="Close" onClick={closeModal}>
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
                <label className="check-row" style={{ fontWeight: 600 }}>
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
                <div style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</div>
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
