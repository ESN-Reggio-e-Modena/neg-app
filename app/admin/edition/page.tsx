'use client';

import { useEffect, useState } from 'react';
import { Save, Plus, Trash2, Star, StarOff, Check } from 'lucide-react';
import {
  subscribeEditions,
  saveEdition,
  deleteEdition,
  setCurrentEditionId,
  subscribeCurrentEditionId,
} from '@/lib/firestore';
import type { Edition } from '@/types';


type FormState = Omit<Edition, 'id'>;

const BLANK_FORM: FormState = {
  year: new Date().getFullYear(),
  city: '',
  country: '',
  startDate: '',
  endDate: '',
  openingCeremonyDate: '',
  description: '',
  coverImageUrl: '',
};

function toFormState(e: Edition): FormState {
  const { id: _id, ...rest } = e;
  return rest;
}

const EMPTY_ARRAY_JSON = '[]';

function toJsonString(val: unknown[] | undefined): string {
  return val && val.length > 0 ? JSON.stringify(val, null, 2) : EMPTY_ARRAY_JSON;
}

export default function EditionPage() {
  const [editions, setEditions] = useState<Edition[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [tagline, setTagline] = useState('');
  const [rulesUrl, setRulesUrl] = useState('');
  const [rulesLabel, setRulesLabel] = useState('');
  const [venuesJson, setVenuesJson] = useState(EMPTY_ARRAY_JSON);
  const [organizersJson, setOrganizersJson] = useState(EMPTY_ARRAY_JSON);
  const [partnersJson, setPartnersJson] = useState(EMPTY_ARRAY_JSON);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsubEditions = subscribeEditions((list) => {
      setEditions(list.sort((a, b) => b.year - a.year));
      setReady(true);
    });
    const unsubCurrent = subscribeCurrentEditionId((id) => setCurrentId(id));
    return () => { unsubEditions(); unsubCurrent(); };
  }, []);

  function loadJsonFields(e: Edition) {
    setTagline(e.tagline ?? '');
    setRulesUrl(e.rulesUrl ?? '');
    setRulesLabel(e.rulesLabel ?? '');
    setVenuesJson(toJsonString(e.venues));
    setOrganizersJson(toJsonString(e.organizers));
    setPartnersJson(toJsonString(e.partners));
    setJsonError(null);
  }

  // Auto-select an edition on first load: prefer current, otherwise newest.
  useEffect(() => {
    if (selectedId || !ready || editions.length === 0) return;
    const target = editions.find((e) => e.id === currentId) ?? editions[0];
    setSelectedId(target.id);
    setForm(toFormState(target));
    loadJsonFields(target);
    setDirty(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, editions, currentId, selectedId]);

  // Keep the form in sync when the selected edition changes externally
  // (e.g. another tab writes to it) AND the user hasn't started editing.
  useEffect(() => {
    if (!selectedId || dirty) return;
    const match = editions.find((e) => e.id === selectedId);
    if (match) {
      setForm(toFormState(match));
      loadJsonFields(match);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editions, selectedId, dirty]);

  function handleChange<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setJustSaved(false);
    setError(null);
  }

  function handleSelectEdition(id: string) {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    const target = editions.find((e) => e.id === id);
    if (!target) return;
    setSelectedId(id);
    setForm(toFormState(target));
    loadJsonFields(target);
    setDirty(false);
    setJustSaved(false);
  }

  function handleNewEdition() {
    if (dirty && !confirm('Discard unsaved changes?')) return;
    setSelectedId(null);
    setForm({ ...BLANK_FORM, year: new Date().getFullYear() });
    setTagline('');
    setRulesUrl('');
    setRulesLabel('');
    setVenuesJson(EMPTY_ARRAY_JSON);
    setOrganizersJson(EMPTY_ARRAY_JSON);
    setPartnersJson(EMPTY_ARRAY_JSON);
    setJsonError(null);
    setDirty(true);
    setJustSaved(false);
  }

  async function handleSave() {
    setJsonError(null);

    // Parse and validate JSON array fields before touching Firestore.
    let parsedVenues: Edition['venues'];
    let parsedOrganizers: Edition['organizers'];
    let parsedPartners: Edition['partners'];
    try {
      const v = JSON.parse(venuesJson);
      if (!Array.isArray(v)) throw new Error('not an array');
      parsedVenues = v as Edition['venues'];
    } catch {
      setJsonError('Venues: invalid JSON or not an array.');
      return;
    }
    try {
      const o = JSON.parse(organizersJson);
      if (!Array.isArray(o)) throw new Error('not an array');
      parsedOrganizers = o as Edition['organizers'];
    } catch {
      setJsonError('Organizers: invalid JSON or not an array.');
      return;
    }
    try {
      const p = JSON.parse(partnersJson);
      if (!Array.isArray(p)) throw new Error('not an array');
      parsedPartners = p as Edition['partners'];
    } catch {
      setJsonError('Partners: invalid JSON or not an array.');
      return;
    }

    const payload: FormState = {
      ...form,
      ...(tagline.trim() ? { tagline: tagline.trim() } : {}),
      ...(rulesUrl.trim() ? { rulesUrl: rulesUrl.trim() } : {}),
      ...(rulesLabel.trim() ? { rulesLabel: rulesLabel.trim() } : {}),
      venues: parsedVenues,
      organizers: parsedOrganizers,
      partners: parsedPartners,
    };

    setSaving(true);
    setError(null);
    try {
      const id = await saveEdition(payload, selectedId ?? undefined);
      setSelectedId(id);
      setDirty(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selectedId) return;
    if (!confirm('Delete this edition? Sports, sections and matches for it will remain but become orphaned.')) return;
    try {
      await deleteEdition(selectedId);
      if (currentId === selectedId) {
        // Nothing to switch to automatically — admin must pick a new current.
      }
      setSelectedId(null);
      setForm(BLANK_FORM);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.');
    }
  }

  async function handleSetCurrent() {
    if (!selectedId) return;
    try {
      await setCurrentEditionId(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not set current edition.');
    }
  }

  const isNew = selectedId === null;
  const isCurrent = selectedId !== null && selectedId === currentId;

  return (
    <div style={{ maxWidth: 860 }}>
      <div className="admin-page-header" style={{ marginBottom: 24, alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Edition Management</h1>
          <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Configure event details and choose which edition the public site displays.
          </p>
        </div>
        <div className="admin-page-header-actions">
          <button className="btn-ghost" onClick={handleNewEdition}>
            <Plus size={16} /> New Edition
          </button>
          <button className="btn-primary" onClick={handleSave} disabled={saving || (!dirty && !isNew)}>
            <Save size={16} /> {saving ? 'Saving…' : justSaved ? 'Saved!' : isNew ? 'Create Edition' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Edition picker */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        flexWrap: 'wrap',
        padding: '16px 20px',
        background: 'var(--neg-off)',
        border: '1px solid var(--neg-border)',
        borderRadius: 'var(--radius-md)',
        marginBottom: 24,
      }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--neg-grey)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Editing
        </div>
        {editions.length > 0 && (
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 220, flex: '0 1 auto' }}
            value={selectedId ?? '__new__'}
            onChange={(e) => e.target.value === '__new__' ? handleNewEdition() : handleSelectEdition(e.target.value)}
          >
            {isNew && <option value="__new__">+ New edition (unsaved)</option>}
            {editions.map((e) => (
              <option key={e.id} value={e.id}>
                NEG {e.year} — {e.city || 'Untitled'}{e.id === currentId ? ' ★ current' : ''}
              </option>
            ))}
          </select>
        )}
        {editions.length === 0 && (
          <span style={{ fontSize: '0.9rem', color: 'var(--neg-grey)' }}>
            No editions yet — fill the form and save to create one.
          </span>
        )}

        <div style={{ flex: 1 }} />

        {!isNew && (
          isCurrent ? (
            <span style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'rgba(122,193,67,0.12)', color: 'var(--neg-green)',
              border: '1px solid rgba(122,193,67,0.35)',
              padding: '6px 14px', borderRadius: 999,
              fontSize: '0.78rem', fontWeight: 700,
            }}>
              <Check size={14} /> Live on public site
            </span>
          ) : (
            <button className="btn-ghost" onClick={handleSetCurrent} style={{ fontSize: '0.85rem' }}>
              <Star size={14} /> Set as current
            </button>
          )
        )}
        {!isNew && (
          <button
            title="Delete edition"
            onClick={handleDelete}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)', padding: 6 }}
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {error && (
        <div style={{
          padding: '10px 14px',
          background: 'rgba(236,0,140,0.08)',
          border: '1px solid rgba(236,0,140,0.3)',
          borderRadius: 'var(--radius-sm)',
          color: 'var(--neg-magenta)',
          fontSize: '0.85rem',
          marginBottom: 16,
        }}>
          {error}
        </div>
      )}

      {/* Form */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

        <div className="admin-two-col" style={{ gap: 16 }}>
          <div className="form-field">
            <label className="form-label" htmlFor="year">Year</label>
            <input id="year" className="form-input" type="number" value={form.year}
              onChange={(e) => handleChange('year', Number(e.target.value))} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="country">Country</label>
            <input id="country" className="form-input" type="text" value={form.country}
              onChange={(e) => handleChange('country', e.target.value)} />
          </div>
          <div className="form-field" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="city">Host City</label>
            <input id="city" className="form-input" type="text" value={form.city}
              onChange={(e) => handleChange('city', e.target.value)} />
          </div>
        </div>

        <div className="admin-two-col" style={{ gap: 16 }}>
          <div className="form-field">
            <label className="form-label" htmlFor="startDate">Start Date</label>
            <input id="startDate" className="form-input" type="date" value={form.startDate}
              onChange={(e) => handleChange('startDate', e.target.value)} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="endDate">End Date</label>
            <input id="endDate" className="form-input" type="date" value={form.endDate}
              onChange={(e) => handleChange('endDate', e.target.value)} />
          </div>
          <div className="form-field" style={{ gridColumn: '1 / -1' }}>
            <label className="form-label" htmlFor="openingCeremonyDate">Opening Ceremony (for countdown)</label>
            <input id="openingCeremonyDate" className="form-input" type="datetime-local"
              value={form.openingCeremonyDate}
              onChange={(e) => handleChange('openingCeremonyDate', e.target.value)} />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="description">Short Description</label>
          <textarea id="description" className="form-textarea" value={form.description}
            onChange={(e) => handleChange('description', e.target.value)} rows={3} />
        </div>


        <div className="form-field">
          <label className="form-label" htmlFor="coverImageUrl">Cover Image URL</label>
          <input id="coverImageUrl" className="form-input" type="url"
            placeholder="https://firebasestorage..."
            value={form.coverImageUrl}
            onChange={(e) => handleChange('coverImageUrl', e.target.value)} />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Upload to Firebase Storage and paste the URL here.
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="tagline">Tagline</label>
          <input id="tagline" className="form-input" type="text"
            placeholder="Short promotional tagline shown on the landing page"
            value={tagline}
            onChange={(e) => { setTagline(e.target.value); setDirty(true); setJustSaved(false); }} />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="rulesUrl">Rules PDF URL</label>
          <input id="rulesUrl" className="form-input" type="text"
            placeholder="/rules/NEG 2026 Rulebook.pdf"
            value={rulesUrl}
            onChange={(e) => { setRulesUrl(e.target.value); setDirty(true); setJustSaved(false); }} />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Path to the PDF in /public/rules/ (e.g. /rules/NEG 2027 Rulebook.pdf).
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="rulesLabel">Rules PDF Label</label>
          <input id="rulesLabel" className="form-input" type="text"
            placeholder="NEG 2026 Rulebook"
            value={rulesLabel}
            onChange={(e) => { setRulesLabel(e.target.value); setDirty(true); setJustSaved(false); }} />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Display name for the rules PDF link.
          </p>
        </div>

        {jsonError && (
          <div style={{
            padding: '10px 14px',
            background: 'rgba(236,0,140,0.08)',
            border: '1px solid rgba(236,0,140,0.3)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--neg-magenta)',
            fontSize: '0.85rem',
          }}>
            {jsonError}
          </div>
        )}

        <div className="form-field">
          <label className="form-label" htmlFor="venuesJson">Venues (JSON array)</label>
          <textarea id="venuesJson" className="form-textarea"
            style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
            rows={8}
            value={venuesJson}
            onChange={(e) => { setVenuesJson(e.target.value); setDirty(true); setJustSaved(false); setJsonError(null); }}
          />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Shape: {`[{ "name": "...", "address": "...", "mapUrl": "..." }]`}
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="organizersJson">Organizers (JSON array)</label>
          <textarea id="organizersJson" className="form-textarea"
            style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
            rows={8}
            value={organizersJson}
            onChange={(e) => { setOrganizersJson(e.target.value); setDirty(true); setJustSaved(false); setJsonError(null); }}
          />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Shape: {`[{ "name": "...", "role": "...", "photoUrl": "...", "email": "..." }]`}
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="partnersJson">Partners (JSON array)</label>
          <textarea id="partnersJson" className="form-textarea"
            style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
            rows={8}
            value={partnersJson}
            onChange={(e) => { setPartnersJson(e.target.value); setDirty(true); setJustSaved(false); setJsonError(null); }}
          />
          <p style={{ fontSize: '0.78rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Shape: {`[{ "name": "...", "logoUrl": "...", "url": "..." }]`}
          </p>
        </div>
      </div>

      {/* Footnote about current-edition mechanic */}
      <p style={{ marginTop: 20, fontSize: '0.82rem', color: 'var(--neg-grey)', lineHeight: 1.6 }}>
        <StarOff size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
        Only the <strong>current</strong> edition appears on the public site. You can keep past editions as archives and switch which one is current at any time.
      </p>
    </div>
  );
}
