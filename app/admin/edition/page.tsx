'use client';

import { Save, Plus, Trash2, Star, StarOff, Check } from 'lucide-react';
import { useEditionForm } from './_hooks/useEditionForm';

export default function EditionPage() {
  const {
    editions,
    currentId,
    selectedId,
    form,
    tagline,
    rulesUrl,
    rulesLabel,
    venuesJson,
    organizersJson,
    partnersJson,
    jsonError,
    dirty,
    saving,
    justSaved,
    error,
    isNew,
    isCurrent,
    handleChange,
    handleSelectEdition,
    handleNewEdition,
    handleSave,
    handleDelete,
    handleSetCurrent,
    handleTaglineChange,
    handleRulesUrlChange,
    handleRulesLabelChange,
    handleVenuesJsonChange,
    handleOrganizersJsonChange,
    handlePartnersJsonChange,
  } = useEditionForm();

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
        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--neg-grey)' }}>
          Editing
        </div>
        {editions.length > 0 && (
          <select
            className="form-select"
            aria-label="Edition being edited"
            style={{ width: 'auto', minWidth: 220, flex: '0 1 auto' }}
            value={selectedId ?? '__new__'}
            onChange={(e) => e.target.value === '__new__' ? handleNewEdition() : handleSelectEdition(e.target.value)}
          >
            {isNew && <option value="__new__">+ New edition (unsaved)</option>}
            {editions.map((e) => (
              <option key={e.id} value={e.id}>
                NEG {e.year} — {e.city || 'Untitled'}{e.id === currentId ? ' (current)' : ''}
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
              background: 'var(--ok-bg)', color: 'var(--ok)',
              border: '1px solid color-mix(in srgb, var(--ok) 35%, transparent)',
              padding: '6px 14px', borderRadius: 999,
              fontSize: '0.8125rem', fontWeight: 700,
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
          <button className="icon-btn" title="Delete edition" aria-label="Delete edition" onClick={handleDelete}>
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {error && (
        <div style={{
          padding: '10px 14px',
          background: 'color-mix(in srgb, var(--neg-pink) 8%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-pink) 30%, transparent)',
          borderRadius: 'var(--radius-sm)',
          color: 'var(--danger)',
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
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Upload to Firebase Storage and paste the URL here.
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="tagline">Tagline</label>
          <input id="tagline" className="form-input" type="text"
            placeholder="Short promotional tagline shown on the landing page"
            value={tagline}
            onChange={(e) => handleTaglineChange(e.target.value)} />
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="rulesUrl">Rules PDF URL</label>
          <input id="rulesUrl" className="form-input" type="text"
            placeholder="/rules/NEG Rulebook.pdf"
            value={rulesUrl}
            onChange={(e) => handleRulesUrlChange(e.target.value)} />
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Path to the PDF in /public/rules/ (e.g. /rules/NEG 2027 Rulebook.pdf). Leave empty and the public site shows no rulebook link.
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="rulesLabel">Rules PDF Label</label>
          <input id="rulesLabel" className="form-input" type="text"
            placeholder="NEG Rulebook"
            value={rulesLabel}
            onChange={(e) => handleRulesLabelChange(e.target.value)} />
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Display name for the rules PDF link.
          </p>
        </div>

        {jsonError && (
          <div style={{
            padding: '10px 14px',
            background: 'color-mix(in srgb, var(--neg-pink) 8%, transparent)',
            border: '1px solid color-mix(in srgb, var(--neg-pink) 30%, transparent)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--danger)',
            fontSize: '0.85rem',
          }}>
            {jsonError}
          </div>
        )}

        <div className="form-field">
          <label className="form-label" htmlFor="venuesJson">Venues (JSON array)</label>
          <textarea id="venuesJson" className="form-textarea"
            style={{ fontFamily: 'monospace' }}
            rows={8}
            value={venuesJson}
            onChange={(e) => handleVenuesJsonChange(e.target.value)}
          />
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Shape: {`[{ "name": "...", "address": "...", "mapUrl": "..." }]`}
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="organizersJson">Organizers (JSON array)</label>
          <textarea id="organizersJson" className="form-textarea"
            style={{ fontFamily: 'monospace' }}
            rows={8}
            value={organizersJson}
            onChange={(e) => handleOrganizersJsonChange(e.target.value)}
          />
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
            Shape: {`[{ "name": "...", "role": "...", "photoUrl": "...", "email": "..." }]`}
          </p>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="partnersJson">Partners (JSON array)</label>
          <textarea id="partnersJson" className="form-textarea"
            style={{ fontFamily: 'monospace' }}
            rows={8}
            value={partnersJson}
            onChange={(e) => handlePartnersJsonChange(e.target.value)}
          />
          <p style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', margin: '4px 0 0' }}>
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
