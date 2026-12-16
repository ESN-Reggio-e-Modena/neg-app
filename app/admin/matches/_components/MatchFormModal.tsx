'use client';

import Modal from '@/app/admin/_components/Modal';
import type { Section, Sport } from '@/types';
import { type FormState, KNOCKOUT_STAGES } from '../matches.helpers';

interface MatchFormModalProps {
  showModal: boolean;
  editId: string | null;
  form: FormState;
  setForm: React.Dispatch<React.SetStateAction<FormState>>;
  sports: Sport[];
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
  teamOptions,
  error,
  saving,
  onClose,
  onSave,
}: MatchFormModalProps) {
  if (!showModal) return null;

  return (
    <Modal open title={editId ? 'Edit Match' : 'Add Match'} onClose={onClose}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="form-field">
          <label className="form-label" htmlFor="matches-sport">Sport</label>
          <select id="matches-sport" className="form-select" value={form.sportId}
            onChange={(e) => setForm((p) => ({ ...p, sportId: e.target.value, teamAId: '', teamBId: '' }))}>
            <option value="">— Select a sport —</option>
            {sports.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
          </select>
        </div>

        <div className="admin-two-col">
          <div className="form-field">
            <label className="form-label" htmlFor="matches-team-a">Team A</label>
            <select id="matches-team-a" className="form-select" value={form.teamAId}
              onChange={(e) => setForm((p) => ({ ...p, teamAId: e.target.value }))}>
              <option value="">— Select —</option>
              {teamOptions.map((s) => (
                <option key={s.id} value={s.id}>{s.flagEmoji} {s.name}</option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="matches-team-b">Team B</label>
            <select id="matches-team-b" className="form-select" value={form.teamBId}
              onChange={(e) => setForm((p) => ({ ...p, teamBId: e.target.value }))}>
              <option value="">— Select —</option>
              {teamOptions.filter((s) => s.id !== form.teamAId).map((s) => (
                <option key={s.id} value={s.id}>{s.flagEmoji} {s.name}</option>
              ))}
            </select>
          </div>
        </div>
        {form.sportId && teamOptions.length < 2 && (
          <div style={{ fontSize: '0.82rem', color: 'var(--warn)' }}>
            Only {teamOptions.length} section(s) are assigned to this sport. Assign more on the Sections page.
          </div>
        )}

        <div className="admin-two-col">
          <div className="form-field">
            <label className="form-label" htmlFor="matches-date-time">Date & Time</label>
            <input id="matches-date-time" className="form-input" type="datetime-local" value={form.datetime}
              onChange={(e) => setForm((p) => ({ ...p, datetime: e.target.value }))} />
          </div>
          <div className="form-field">
            <label className="form-label" htmlFor="matches-stage">Stage</label>
            <select id="matches-stage" className="form-select" value={form.stage}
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
          <label className="form-label" htmlFor="matches-venue">Venue</label>
          <input id="matches-venue" className="form-input" type="text" value={form.venue} placeholder="Sports Hall 1"
            onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))} />
        </div>

        {error && <div style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</div>}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 8 }}>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={onSave} disabled={saving}>
            {saving ? 'Saving…' : editId ? 'Save Changes' : 'Create Match'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
