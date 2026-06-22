'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Trash2, X, Edit2, AlertCircle } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeSections, saveSection, deleteSection,
  subscribeSports,
} from '@/lib/firestore';
import type { Section, Sport } from '@/types';

interface FormState {
  name: string;
  country: string;
  flagEmoji: string;
  logoUrl: string;
  sportIds: string[];
}

const BLANK: FormState = { name: '', country: '', flagEmoji: '🏳️', logoUrl: '', sportIds: [] };

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default function SectionsPage() {
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [sections, setSections] = useState<Section[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) { setSections([]); setSports([]); return; }
    const unsubSec = subscribeSections(editionId, setSections);
    const unsubSp = subscribeSports(editionId, setSports);
    return () => { unsubSec(); unsubSp(); };
  }, [editionId]);

  function openAdd() {
    setEditId(null);
    setForm(BLANK);
    setError(null);
    setShowModal(true);
  }

  function openEdit(s: Section) {
    setEditId(s.id);
    setForm({
      name: s.name,
      country: s.country,
      flagEmoji: s.flagEmoji,
      logoUrl: s.logoUrl,
      sportIds: [...s.sportIds],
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
    setSaving(true);
    setError(null);
    try {
      await saveSection({
        editionId,
        name: form.name.trim(),
        country: form.country.trim(),
        flagEmoji: form.flagEmoji || '🏳️',
        logoUrl: form.logoUrl.trim(),
        sportIds: form.sportIds,
        noId: slugify(form.name),
      }, editId ?? undefined);
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(s: Section) {
    if (!confirm(`Remove "${s.name}"? Matches involving this section will remain but show unknown team.`)) return;
    try {
      await deleteSection(s.id);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not delete.');
    }
  }

  function toggleSport(sportId: string) {
    setForm((prev) => ({
      ...prev,
      sportIds: prev.sportIds.includes(sportId)
        ? prev.sportIds.filter((x) => x !== sportId)
        : [...prev.sportIds, sportId],
    }));
  }

  if (editionLoading) {
    return <div style={{ color: 'var(--ieg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition entity="sections" />;
  }

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Sections</h1>
          <p style={{ color: 'var(--ieg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Manage participating ESN sections and sport assignments.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Section
        </button>
      </div>

      <div style={{
        display: 'inline-flex', alignItems: 'center', gap: 8,
        background: 'var(--ieg-off)', border: '1px solid var(--ieg-border)',
        padding: '8px 16px', borderRadius: 999,
        fontSize: '0.85rem', color: 'var(--ieg-grey)',
        marginBottom: 24,
      }}>
        {sections.length} section{sections.length === 1 ? '' : 's'} registered
      </div>

      {sections.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--ieg-grey)' }}>
          No sections yet. Click <strong>Add Section</strong> to register the first one.
        </div>
      ) : (
        <>
          <div className="table-wrapper admin-desktop-table">
          <table>
            <thead>
              <tr>
                <th>Section</th>
                <th>Country</th>
                <th>Sports</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '1.8rem' }}>{s.flagEmoji}</span>
                      <span style={{ fontWeight: 600 }}>{s.name}</span>
                    </div>
                  </td>
                  <td style={{ color: 'var(--ieg-grey)' }}>{s.country}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {sports.filter((sp) => s.sportIds.includes(sp.id)).map((sp) => (
                        <span key={sp.id} style={{
                          background: 'rgba(0,174,239,0.08)',
                          color: 'var(--ieg-cyan)',
                          padding: '2px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}>{sp.icon} {sp.name}</span>
                      ))}
                      {s.sportIds.length === 0 && <span style={{ color: 'var(--ieg-grey)', fontSize: '0.82rem' }}>None assigned</span>}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.82rem' }} onClick={() => openEdit(s)}>
                        <Edit2 size={13} /> Edit
                      </button>
                      <button
                        onClick={() => handleDelete(s)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ieg-grey)', padding: 6 }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>

          <div className="admin-mobile-list">
            {sections.map((s) => (
              <div key={s.id} className="admin-mobile-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={{ fontSize: '1.5rem' }}>{s.flagEmoji}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}</div>
                      <div style={{ color: 'var(--ieg-grey)', fontSize: '0.8rem' }}>{s.country || '—'}</div>
                    </div>
                  </div>
                  <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.72rem' }} onClick={() => openEdit(s)}>
                    <Edit2 size={12} /> Edit
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {sports.filter((sp) => s.sportIds.includes(sp.id)).map((sp) => (
                    <span key={sp.id} style={{
                      background: 'rgba(0,174,239,0.08)',
                      color: 'var(--ieg-cyan)',
                      padding: '2px 10px',
                      borderRadius: 999,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}>{sp.icon} {sp.name}</span>
                  ))}
                  {s.sportIds.length === 0 && <span style={{ color: 'var(--ieg-grey)', fontSize: '0.8rem' }}>None assigned</span>}
                </div>

                <div style={{ marginTop: 10 }}>
                  <button
                    className="btn-ghost"
                    style={{ padding: '8px 12px', fontSize: '0.72rem' }}
                    onClick={() => handleDelete(s)}
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 24px 0' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{editId ? 'Edit Section' : 'Add Section'}</h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ieg-grey)' }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="admin-icon-grid">
                <div className="form-field">
                  <label className="form-label">Flag</label>
                  <input className="form-input" value={form.flagEmoji}
                    onChange={(e) => setForm((p) => ({ ...p, flagEmoji: e.target.value }))}
                    style={{ fontSize: '1.4rem', textAlign: 'center' }} />
                </div>
                <div className="form-field">
                  <label className="form-label">Section Name</label>
                  <input className="form-input" value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="ESN Porto" />
                </div>
              </div>
              <div className="form-field">
                <label className="form-label">Country</label>
                <input className="form-input" value={form.country}
                  onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                  placeholder="Portugal" />
              </div>
              <div className="form-field">
                <label className="form-label">Logo URL <span style={{ fontWeight: 400, color: 'var(--ieg-grey)' }}>(optional)</span></label>
                <input className="form-input" value={form.logoUrl}
                  onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
                  placeholder="https://firebasestorage..." />
              </div>
              <div>
                <div className="form-label" style={{ marginBottom: 10 }}>Sports Participation</div>
                {sports.length === 0 ? (
                  <div style={{ fontSize: '0.85rem', color: 'var(--ieg-grey)' }}>
                    No sports defined yet. <Link href="/admin/sports" style={{ color: 'var(--ieg-cyan)' }}>Add sports first</Link>.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sports.map((sp) => (
                      <label key={sp.id} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.sportIds.includes(sp.id)}
                          onChange={() => toggleSport(sp.id)}
                          style={{ width: 16, height: 16, accentColor: 'var(--ieg-cyan)', cursor: 'pointer' }} />
                        <span style={{ fontSize: '0.9rem' }}>{sp.icon} {sp.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {error && <div style={{ color: 'var(--ieg-magenta)', fontSize: '0.85rem' }}>{error}</div>}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 8 }}>
                <button className="btn-ghost" onClick={closeModal}>Cancel</button>
                <button className="btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : 'Save Section'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NoCurrentEdition({ entity }: { entity: string }) {
  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 640 }}>
      <AlertCircle size={22} color="var(--ieg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
        <p style={{ color: 'var(--ieg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
          {entity.charAt(0).toUpperCase() + entity.slice(1)} belong to an edition. Create one and mark it as current first.
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
