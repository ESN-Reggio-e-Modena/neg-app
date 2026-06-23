'use client';

import { X } from 'lucide-react';
import type { Section, Sport } from '@/types';
import { type FormState, KNOCKOUT_STAGES } from '../matches.helpers';

interface MatchFormModalProps {
  showModal: boolean;
  editId: string | null;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  sports: Sport[];
  sections: Section[];
  teamOptions: Section[];
  error: string | null;
  saving: boolean;
  onClose: () => void;
  onSave: () => void;
}

export default function MatchFormModal({
  showModal,
  editId,
  form,
  setForm,
  sports,
  sections,
  teamOptions,
  error,
  saving,
  onClose,
  onSave,
}: MatchFormModalProps) {
  if (!showModal) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 24px 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{editId ? 'Edit Match' : 'Add Match'}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)' }}>
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="form-field">
            <label className="form-label">Sport</label>
            <select className="form-select" value={form.sportId}
              onChange={(e) => setForm((p) => ({ ...p, sportId: e.target.value, teamAId: '', teamBId: '' }))}>
              <option value="">— Select a sport —</option>
              {sports.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
            </select>
          </div>

          <div className="admin-two-col">
            <div className="form-field">
              <label className="form-label">Team A</label>
              <select className="form-select" value={form.teamAId}
                onChange={(e) => setForm((p) => ({ ...p, teamAId: e.target.value }))}>
                <option value="">— Select —</option>
                {teamOptions.map((s) => (
                  <option key={s.id} value={s.id}>{s.flagEmoji} {s.name}</option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Team B</label>
              <select className="form-select" value={form.teamBId}
                onChange={(e) => setForm((p) => ({ ...p, teamBId: e.target.value }))}>
                <option value="">— Select —</option>
                {teamOptions.filter((s) => s.id !== form.teamAId).map((s) => (
                  <option key={s.id} value={s.id}>{s.flagEmoji} {s.name}</option>
                ))}
              </select>
            </div>
          </div>
          {form.sportId && teamOptions.length < 2 && (
            <div style={{ fontSize: '0.82rem', color: 'var(--neg-orange)' }}>
              Only {teamOptions.length} section(s) are assigned to this sport. Assign more on the Sections page.
            </div>
          )}

          <div className="admin-two-col">
            <div className="form-field">
              <label className="form-label">Date & Time</label>
              <input className="form-input" type="datetime-local" value={form.datetime}
                onChange={(e) => setForm((p) => ({ ...p, datetime: e.target.value }))} />
            </div>
            <div className="form-field">
              <label className="form-label">Stage</label>
              <select className="form-select" value={form.stage}
                onChange={(e) => setForm((p) => ({ ...p, stage: e.target.value }))}>
                <option value="">— Select —</option>
                <optgroup label="Group stage">
                  {(sports.find((s) => s.id === form.sportId)?.groups ?? []).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </optgroup>
                <optgroup label="Knockout">
                  <option value="PI">Play-in (PI)</option>
                  <option value="QF">Quarter-final (QF)</option>
                  <option value="SF">Semi-final (SF)</option>
                  <option value="F">Final (F)</option>
                  <option value="3rd">3rd-place playoff (3rd)</option>
                </optgroup>
                {form.stage &&
                  !(sports.find((s) => s.id === form.sportId)?.groups ?? []).includes(form.stage) &&
                  !KNOCKOUT_STAGES.includes(form.stage) && (
                  <option value={form.stage}>{form.stage} (legacy)</option>
                )}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Venue</label>
            <input className="form-input" type="text" value={form.venue} placeholder="Sports Hall 1"
              onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))} />
          </div>

          {error && <div style={{ color: 'var(--neg-magenta)', fontSize: '0.85rem' }}>{error}</div>}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 8 }}>
            <button className="btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn-primary" onClick={onSave} disabled={saving}>
              {saving ? 'Saving…' : editId ? 'Save Changes' : 'Create Match'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
