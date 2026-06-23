'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, X, Radio, CheckCircle, Clock, AlertCircle, Edit2, Check, Search } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeMatches, saveMatch, deleteMatch,
  subscribeSports, subscribeSections,
  autoAssignKnockoutTeams,
} from '@/lib/firestore';
import { recomputeAndSaveStandings } from '@/lib/standings';
import { setsToTotals, setsWon } from '@/lib/scoring';
import type { Match, MatchStatus, ScoreSet, Section, Sport } from '@/types';
import {
  formatDayShort,
  parseDateKey,
  weekdayIndex,
  WEEKDAYS_LONG,
} from '@/components/public/_time';

const STATUS_ICON: Record<MatchStatus, React.ReactNode> = {
  live:     <Radio size={14} color="var(--neg-magenta)" />,
  finished: <CheckCircle size={14} color="var(--neg-green)" />,
  upcoming: <Clock size={14} color="var(--neg-cyan)" />,
};

// Knockout stages are a fixed vocabulary. Group-stage labels are NOT hard-coded
// here — they come from the selected sport's `groups` array (data-driven, so any
// count or labelling works per edition). Stages outside both are preserved as a
// "legacy" option but new matches must pick from the list.
const KNOCKOUT_STAGES = ['PI', 'QF', 'SF', 'F', '3rd'];

interface FormState {
  sportId: string;
  teamAId: string;
  teamBId: string;
  stage: string;
  venue: string;
  datetime: string; // local datetime-input value
}

const BLANK_FORM: FormState = {
  sportId: '',
  teamAId: '',
  teamBId: '',
  stage: '',
  venue: '',
  datetime: '',
};

// datetime-local inputs are naïve strings; we store them as-is so round-tripping works.
// Firestore stores them verbatim and the public site interprets them as local time.

function SetEditor({
  sets,
  onChange,
  onSave,
  onCancel,
  compact,
}: {
  sets: ScoreSet[];
  onChange: (sets: ScoreSet[]) => void;
  onSave: () => void;
  onCancel: () => void;
  compact?: boolean;
}) {
  function updateSet(i: number, field: 'scoreA' | 'scoreB', val: number) {
    const next = sets.map((s, idx) => idx === i ? { ...s, [field]: val } : s);
    onChange(next);
  }
  function addSet() {
    onChange([...sets, { scoreA: 0, scoreB: 0 }]);
  }
  function removeSet(i: number) {
    onChange(sets.filter((_, idx) => idx !== i));
  }

  const btnSize = compact ? 20 : 24;
  const iconSize = compact ? 11 : 13;
  const inputW = compact ? 38 : 44;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center' }}>
      {sets.map((s, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: compact ? 3 : 4 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--neg-grey)', width: 14, textAlign: 'right' }}>{i + 1}.</span>
          <input
            type="number"
            min={0}
            value={s.scoreA}
            onChange={(e) => updateSet(i, 'scoreA', Number(e.target.value))}
            className="score-input"
            autoFocus={i === 0}
            style={{ width: inputW, padding: '2px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)', fontSize: '0.85rem' }}
            onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
          />
          <span style={{ fontWeight: 700, color: 'var(--neg-ink)', fontSize: '0.8rem' }}>–</span>
          <input
            type="number"
            min={0}
            value={s.scoreB}
            onChange={(e) => updateSet(i, 'scoreB', Number(e.target.value))}
            className="score-input"
            style={{ width: inputW, padding: '2px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)', fontSize: '0.85rem' }}
            onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
          />
          <button
            onClick={() => removeSet(i)}
            title="Remove set"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--neg-grey)',
              padding: 2,
              display: 'flex',
              alignItems: 'center',
              lineHeight: 1,
            }}
          >
            <X size={iconSize} />
          </button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: compact ? 3 : 4, marginTop: 2 }}>
        <button
          onClick={addSet}
          title="Add set"
          style={{
            background: 'var(--neg-soft)',
            border: '1px dashed var(--neg-line)',
            borderRadius: 4,
            cursor: 'pointer',
            color: 'var(--neg-grey)',
            fontSize: '0.7rem',
            padding: compact ? '2px 6px' : '2px 8px',
          }}
        >
          + set
        </button>
        <button
          onClick={onSave}
          title="Save score"
          style={{
            background: 'var(--neg-green)',
            color: '#fff',
            border: 'none',
            borderRadius: 4,
            width: btnSize,
            height: btnSize,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <Check size={iconSize} />
        </button>
        <button
          onClick={onCancel}
          title="Cancel editing"
          style={{
            background: 'var(--neg-pink)',
            color: '#fff',
            border: 'none',
            borderRadius: 4,
            width: btnSize,
            height: btnSize,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={iconSize} />
        </button>
      </div>
    </div>
  );
}

function MatchRow({
  match, sports, sections,
  isEditingScore, tempScoreA, tempScoreB, tempSets,
  onStartEditScore, onCancelEditScore, onSaveEditScore,
  onTempScoreAChange, onTempScoreBChange, onTempSetsChange,
  onStatusChange, onEdit, onDelete,
}: {
  match: Match;
  sports: Sport[];
  sections: Section[];
  isEditingScore: boolean;
  tempScoreA: number;
  tempScoreB: number;
  tempSets: ScoreSet[];
  onStartEditScore: (id: string, scoreA: number, scoreB: number) => void;
  onCancelEditScore: () => void;
  onSaveEditScore: (id: string) => void;
  onTempScoreAChange: (val: number) => void;
  onTempScoreBChange: (val: number) => void;
  onTempSetsChange: (sets: ScoreSet[]) => void;
  onStatusChange: (id: string, status: MatchStatus) => void;
  onEdit: (m: Match) => void;
  onDelete: (m: Match) => void;
}) {
  const a = sections.find((s) => s.id === match.teamAId);
  const b = sections.find((s) => s.id === match.teamBId);
  const sport = sports.find((s) => s.id === match.sportId);
  const isSets = (sport?.statType ?? 'goals') === 'sets';

  return (
    <tr style={{ background: match.status === 'live' ? 'rgba(236,0,140,0.03)' : undefined }}>
      <td>
        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
          {sport ? `${sport.icon} ${sport.name}` : <span style={{ color: 'var(--neg-magenta)' }}>(sport removed)</span>}
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--neg-grey)' }}>{match.stage} · {match.venue}</div>
        <div style={{ fontSize: '0.75rem', color: 'var(--neg-grey)' }}>{formatDatetime(match.datetime)}</div>
      </td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>{a?.flagEmoji ?? '🏳️'}</span>
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{a?.name ?? '—'}</span>
        </div>
      </td>
      <td style={{ textAlign: 'center' }}>
        {match.status !== 'upcoming' ? (
          isEditingScore ? (
            isSets ? (
              <SetEditor
                sets={tempSets}
                onChange={onTempSetsChange}
                onSave={() => onSaveEditScore(match.id)}
                onCancel={onCancelEditScore}
              />
            ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center' }}>
              <input
                type="number"
                min={0}
                value={tempScoreA}
                onChange={(e) => onTempScoreAChange(Number(e.target.value))}
                className="score-input"
                autoFocus
                style={{ width: 44, padding: '3px 6px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveEditScore(match.id);
                  if (e.key === 'Escape') onCancelEditScore();
                }}
              />
              <span style={{ fontWeight: 700, color: 'var(--neg-ink)' }}>:</span>
              <input
                type="number"
                min={0}
                value={tempScoreB}
                onChange={(e) => onTempScoreBChange(Number(e.target.value))}
                className="score-input"
                style={{ width: 44, padding: '3px 6px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveEditScore(match.id);
                  if (e.key === 'Escape') onCancelEditScore();
                }}
              />
              <div style={{ display: 'flex', gap: 4, marginLeft: 6 }}>
                <button
                  onClick={() => onSaveEditScore(match.id)}
                  title="Save score"
                  style={{
                    background: 'var(--neg-green)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    width: 24,
                    height: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Check size={14} />
                </button>
                <button
                  onClick={onCancelEditScore}
                  title="Cancel editing"
                  style={{
                    background: 'var(--neg-pink)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    width: 24,
                    height: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
            )
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                background: 'var(--neg-soft)',
                padding: '4px 10px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--neg-line)',
                fontVariantNumeric: 'tabular-nums',
                color: 'var(--neg-ink)',
              }}>
                {isSets && match.sets && match.sets.length > 0 ? (
                  <>
                    <div style={{ fontWeight: 700, fontSize: '0.95rem', display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span>{setsWon(match.sets).a}</span>
                      <span style={{ opacity: 0.4 }}>:</span>
                      <span>{setsWon(match.sets).b}</span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--neg-grey)', letterSpacing: '0.04em' }}>
                      {match.sets.map((s, i) => `${s.scoreA}–${s.scoreB}`).join(' ')}
                    </div>
                  </>
                ) : (
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span>{match.scoreA}</span>
                    <span style={{ opacity: 0.4 }}>:</span>
                    <span>{match.scoreB}</span>
                  </div>
                )}
              </div>
              <button
                onClick={() => onStartEditScore(match.id, match.scoreA, match.scoreB)}
                title="Edit score"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--neg-grey)',
                  padding: 4,
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: 4,
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(46,49,146,0.06)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; }}
              >
                <Edit2 size={13} />
              </button>
            </div>
          )
        ) : (
          <span style={{ color: 'var(--neg-grey)', fontWeight: 700 }}>vs</span>
        )}
      </td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span>{b?.flagEmoji ?? '🏳️'}</span>
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{b?.name ?? '—'}</span>
        </div>
      </td>
      <td>
        <span className={`badge-${match.status}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          {STATUS_ICON[match.status]}
          {match.status}
        </span>
      </td>
      <td>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {match.status === 'upcoming' && (
            <button className="btn-primary" style={{ padding: '7px 10px', fontSize: '0.7rem' }}
              onClick={() => onStatusChange(match.id, 'live')}>
              <Radio size={12} /> Go Live
            </button>
          )}
          {match.status === 'live' && (
            <button className="btn-primary" style={{ padding: '7px 10px', fontSize: '0.7rem', background: 'var(--neg-green)' }}
              onClick={() => onStatusChange(match.id, 'finished')}>
              <CheckCircle size={12} /> Finish
            </button>
          )}
          {match.status === 'finished' && (
            <button className="btn-ghost" style={{ padding: '7px 10px', fontSize: '0.7rem' }}
              onClick={() => onStatusChange(match.id, 'live')}>
              Reopen
            </button>
          )}
          <button
            title="Edit match"
            onClick={() => onEdit(match)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)', padding: 4 }}>
            <Edit2 size={14} />
          </button>
          <button
            title="Delete match"
            onClick={() => onDelete(match)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)', padding: 4 }}>
            <X size={15} />
          </button>
        </div>
      </td>
    </tr>
  );
}

function MatchCard({
  match, sports, sections,
  isEditingScore, tempScoreA, tempScoreB, tempSets,
  onStartEditScore, onCancelEditScore, onSaveEditScore,
  onTempScoreAChange, onTempScoreBChange, onTempSetsChange,
  onStatusChange, onEdit, onDelete,
}: {
  match: Match;
  sports: Sport[];
  sections: Section[];
  isEditingScore: boolean;
  tempScoreA: number;
  tempScoreB: number;
  tempSets: ScoreSet[];
  onStartEditScore: (id: string, scoreA: number, scoreB: number) => void;
  onCancelEditScore: () => void;
  onSaveEditScore: (id: string) => void;
  onTempScoreAChange: (val: number) => void;
  onTempScoreBChange: (val: number) => void;
  onTempSetsChange: (sets: ScoreSet[]) => void;
  onStatusChange: (id: string, status: MatchStatus) => void;
  onEdit: (m: Match) => void;
  onDelete: (m: Match) => void;
}) {
  const a = sections.find((s) => s.id === match.teamAId);
  const b = sections.find((s) => s.id === match.teamBId);
  const sport = sports.find((s) => s.id === match.sportId);
  const isSets = (sport?.statType ?? 'goals') === 'sets';

  return (
    <div className="admin-mobile-card" style={{ background: match.status === 'live' ? 'rgba(236,0,140,0.03)' : undefined }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
            {sport ? `${sport.icon} ${sport.name}` : <span style={{ color: 'var(--neg-magenta)' }}>(sport removed)</span>}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--neg-grey)' }}>{match.stage || '—'} · {match.venue || '—'}</div>
          <div style={{ fontSize: '0.78rem', color: 'var(--neg-grey)' }}>{formatDatetime(match.datetime)}</div>
        </div>
        <span className={`badge-${match.status}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, height: 'fit-content' }}>
          {STATUS_ICON[match.status]}
          {match.status}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span>{a?.flagEmoji ?? '🏳️'}</span>
          <span style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a?.name ?? '—'}</span>
        </div>

        {match.status !== 'upcoming' ? (
          isEditingScore ? (
            isSets ? (
              <SetEditor
                sets={tempSets}
                onChange={onTempSetsChange}
                onSave={() => onSaveEditScore(match.id)}
                onCancel={onCancelEditScore}
                compact
              />
            ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                type="number"
                min={0}
                value={tempScoreA}
                onChange={(e) => onTempScoreAChange(Number(e.target.value))}
                className="score-input"
                autoFocus
                style={{ width: 40, padding: '3px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveEditScore(match.id);
                  if (e.key === 'Escape') onCancelEditScore();
                }}
              />
              <span style={{ fontWeight: 700, color: 'var(--neg-ink)' }}>:</span>
              <input
                type="number"
                min={0}
                value={tempScoreB}
                onChange={(e) => onTempScoreBChange(Number(e.target.value))}
                className="score-input"
                style={{ width: 40, padding: '3px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveEditScore(match.id);
                  if (e.key === 'Escape') onCancelEditScore();
                }}
              />
              <div style={{ display: 'flex', gap: 2 }}>
                <button
                  onClick={() => onSaveEditScore(match.id)}
                  style={{
                    background: 'var(--neg-green)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    width: 22,
                    height: 22,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Check size={12} />
                </button>
                <button
                  onClick={onCancelEditScore}
                  style={{
                    background: 'var(--neg-pink)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 4,
                    width: 22,
                    height: 22,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            </div>
            )
          ) : (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              background: 'var(--neg-soft)',
              padding: '4px 8px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--neg-line)',
              color: 'var(--neg-ink)',
              cursor: 'pointer',
            }} onClick={() => onStartEditScore(match.id, match.scoreA, match.scoreB)}>
              {isSets && match.sets && match.sets.length > 0 ? (
                <>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', gap: 4, alignItems: 'center' }}>
                    <span>{setsWon(match.sets).a}</span>
                    <span style={{ opacity: 0.4 }}>:</span>
                    <span>{setsWon(match.sets).b}</span>
                    <Edit2 size={10} style={{ opacity: 0.6, marginLeft: 2 }} />
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--neg-grey)' }}>
                    {match.sets.map((s, i) => `${s.scoreA}–${s.scoreB}`).join(' ')}
                  </div>
                </>
              ) : (
                <div style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span>{match.scoreA}</span>
                  <span style={{ opacity: 0.4 }}>:</span>
                  <span>{match.scoreB}</span>
                  <Edit2 size={10} style={{ opacity: 0.6, marginLeft: 2 }} />
                </div>
              )}
            </div>
          )
        ) : (
          <span style={{ color: 'var(--neg-grey)', fontWeight: 700 }}>vs</span>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', minWidth: 0 }}>
          <span style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b?.name ?? '—'}</span>
          <span>{b?.flagEmoji ?? '🏳️'}</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {match.status === 'upcoming' && (
          <button className="btn-primary" style={{ padding: '8px 12px', fontSize: '0.7rem' }} onClick={() => onStatusChange(match.id, 'live')}>
            <Radio size={12} /> Go Live
          </button>
        )}
        {match.status === 'live' && (
          <button className="btn-primary" style={{ padding: '8px 12px', fontSize: '0.7rem', background: 'var(--neg-green)' }} onClick={() => onStatusChange(match.id, 'finished')}>
            <CheckCircle size={12} /> Finish
          </button>
        )}
        {match.status === 'finished' && (
          <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.7rem' }} onClick={() => onStatusChange(match.id, 'live')}>
            Reopen
          </button>
        )}
        <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.7rem' }} onClick={() => onEdit(match)}>
          <Edit2 size={12} /> Edit
        </button>
        <button className="btn-ghost" style={{ padding: '8px 12px', fontSize: '0.7rem' }} onClick={() => onDelete(match)}>
          <X size={12} /> Delete
        </button>
      </div>
    </div>
  );
}

function formatDatetime(iso: string): string {
  if (!iso) return '—';
  // Store format may be 'YYYY-MM-DDTHH:mm' (datetime-local) or full ISO.
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function MatchesPage() {
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [matches, setMatches] = useState<Match[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [filter, setFilter] = useState<'all' | MatchStatus>('all');

  // Day, Sport, and Search filters
  const [selectedDay, setSelectedDay] = useState<string | 'all'>('all');
  const [selectedSport, setSelectedSport] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Inline score editing state
  const [editingScoreId, setEditingScoreId] = useState<string | null>(null);
  const [tempScoreA, setTempScoreA] = useState<number>(0);
  const [tempScoreB, setTempScoreB] = useState<number>(0);
  const [tempSets, setTempSets] = useState<ScoreSet[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) return;
    const unsubM = subscribeMatches(editionId, setMatches);
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    return () => { unsubM(); unsubSp(); unsubSec(); setMatches([]); setSports([]); setSections([]); };
  }, [editionId]);

  // Cancel any in-progress score edit when a filter changes — done in the
  // handlers (below) rather than a useEffect, so the compiler can optimize.
  const changeFilter = (v: 'all' | MatchStatus) => { setFilter(v); setEditingScoreId(null); };
  const changeDay = (v: string | 'all') => { setSelectedDay(v); setEditingScoreId(null); };
  const changeSport = (v: string | 'all') => { setSelectedSport(v); setEditingScoreId(null); };
  const changeSearch = (v: string) => { setSearchQuery(v); setEditingScoreId(null); };

  // Extracted unique match days
  const matchDays = useMemo(() => {
    const days = new Set<string>();
    for (const m of matches) {
      if (m.datetime) {
        const key = parseDateKey(m.datetime);
        if (key) days.add(key);
      }
    }
    return Array.from(days).sort();
  }, [matches]);

  // Multi-tier filtering logic
  const filtered = useMemo(() => {
    return matches.filter((m) => {
      // 1. Status Filter
      if (filter !== 'all' && m.status !== filter) return false;

      // 2. Day Filter
      if (selectedDay !== 'all') {
        const dateKey = parseDateKey(m.datetime);
        if (dateKey !== selectedDay) return false;
      }

      // 3. Sport Filter
      if (selectedSport !== 'all' && m.sportId !== selectedSport) return false;

      // 4. Text Search Filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const sport = sports.find((s) => s.id === m.sportId);
        const teamA = sections.find((s) => s.id === m.teamAId);
        const teamB = sections.find((s) => s.id === m.teamBId);

        const sportName = sport?.name.toLowerCase() || '';
        const teamAName = teamA?.name.toLowerCase() || '';
        const teamBName = teamB?.name.toLowerCase() || '';
        const stage = m.stage.toLowerCase() || '';
        const venue = m.venue.toLowerCase() || '';

        const matchesQuery =
          sportName.includes(q) ||
          teamAName.includes(q) ||
          teamBName.includes(q) ||
          stage.includes(q) ||
          venue.includes(q);

        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [matches, filter, selectedDay, selectedSport, searchQuery, sports, sections]);

  // Score editing actions
  function handleStartEditScore(id: string, scoreA: number, scoreB: number) {
    setEditingScoreId(id);
    setTempScoreA(scoreA);
    setTempScoreB(scoreB);
    // Seed set editor for set-sport matches
    const match = matches.find((x) => x.id === id);
    const sport = sports.find((s) => s.id === match?.sportId);
    if (sport?.statType === 'sets') {
      if (match?.sets && match.sets.length > 0) {
        setTempSets(match.sets);
      } else if (match && (match.scoreA || match.scoreB)) {
        // finished match with no sets array — seed one set from totals
        setTempSets([{ scoreA: match.scoreA, scoreB: match.scoreB }]);
      } else {
        setTempSets([{ scoreA: 0, scoreB: 0 }]);
      }
    } else {
      setTempSets([]);
    }
  }

  function handleCancelEditScore() {
    setEditingScoreId(null);
  }

  async function handleSaveEditScore(id: string) {
    const match = matches.find((x) => x.id === id);
    const sport = sports.find((s) => s.id === match?.sportId);
    if (sport?.statType === 'sets') {
      // drop fully-empty trailing rows
      const cleanSets = [...tempSets];
      while (cleanSets.length > 0) {
        const last = cleanSets[cleanSets.length - 1];
        if (last.scoreA === 0 && last.scoreB === 0) cleanSets.pop();
        else break;
      }
      setEditingScoreId(null);
      await handleSetScoreChange(id, cleanSets.length > 0 ? cleanSets : tempSets);
    } else {
      if (tempScoreA < 0 || tempScoreB < 0) return;
      setEditingScoreId(null);
      await handleScoreChange(id, tempScoreA, tempScoreB);
    }
  }

  // Sections that are assigned to the currently-selected sport, for the modal's team pickers.
  const teamOptions = useMemo(() => {
    if (!form.sportId) return sections;
    return sections.filter((s) => s.sportIds.includes(form.sportId));
  }, [form.sportId, sections]);

  function openAdd() {
    setEditId(null);
    setForm({
      ...BLANK_FORM,
      sportId: sports[0]?.id ?? '',
    });
    setError(null);
    setShowModal(true);
  }

  function openEdit(m: Match) {
    setEditId(m.id);
    setForm({
      sportId: m.sportId,
      teamAId: m.teamAId,
      teamBId: m.teamBId,
      stage: m.stage,
      venue: m.venue,
      datetime: m.datetime,
    });
    setError(null);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditId(null);
    setError(null);
  }

  function clearFilters() {
    setFilter('all');
    setSelectedDay('all');
    setSelectedSport('all');
    setSearchQuery('');
    setEditingScoreId(null);
  }

  async function triggerRecompute(nextMatches: Match[]) {
    if (!editionId) return;
    try {
      for (const sport of sports) {
        await autoAssignKnockoutTeams(editionId, sport.id, nextMatches, sport.statType);
      }
      await recomputeAndSaveStandings(nextMatches, sports, sections, editionId);
    } catch (e) {
      // Non-blocking — the Cloud Function fallback will recompute server-side.
      console.error('Standings recompute failed:', e);
    }
  }

  async function handleSave() {
    if (!editionId) return;
    if (!form.sportId) { setError('Select a sport.'); return; }
    if (!form.teamAId || !form.teamBId) { setError('Select both teams.'); return; }
    if (form.teamAId === form.teamBId) { setError('Teams must be different.'); return; }
    if (!form.datetime) { setError('Date & time required.'); return; }
    if (!form.stage) { setError('Select a stage.'); return; }

    setSaving(true);
    setError(null);
    try {
      const existing = editId ? matches.find((m) => m.id === editId) : null;
      const payload: Omit<Match, 'id'> = {
        editionId,
        sportId: form.sportId,
        teamAId: form.teamAId,
        teamBId: form.teamBId,
        stage: form.stage.trim(),
        venue: form.venue.trim(),
        datetime: form.datetime,
        status: existing?.status ?? 'upcoming',
        scoreA: existing?.scoreA ?? 0,
        scoreB: existing?.scoreB ?? 0,
      };
      const savedId = await saveMatch(payload, editId ?? undefined);
      const savedMatch: Match = { ...payload, id: savedId };
      const next = editId
        ? matches.map((m) => (m.id === editId ? savedMatch : m))
        : [...matches, savedMatch];
      closeModal();
      await triggerRecompute(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  }

  async function handleStatusChange(id: string, status: MatchStatus) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      await saveMatch({ ...m, status }, id);
      const next = matches.map((x) => (x.id === id ? { ...x, status } : x));
      await triggerRecompute(next);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not update status.');
    }
  }

  async function handleScoreChange(id: string, scoreA: number, scoreB: number) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      await saveMatch({ ...m, scoreA, scoreB }, id);
      const next = matches.map((x) => (x.id === id ? { ...x, scoreA, scoreB } : x));
      await triggerRecompute(next);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not save score.');
    }
  }

  async function handleSetScoreChange(id: string, sets: ScoreSet[]) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      const totals = setsToTotals(sets);
      await saveMatch({ ...m, sets, scoreA: totals.scoreA, scoreB: totals.scoreB }, id);
      const next = matches.map((x) =>
        x.id === id ? { ...x, sets, scoreA: totals.scoreA, scoreB: totals.scoreB } : x
      );
      await triggerRecompute(next);
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not save score.');
    }
  }

  async function handleDelete(m: Match) {
    if (!confirm('Delete this match?')) return;
    try {
      await deleteMatch(m.id);
      const next = matches.filter((x) => x.id !== m.id);
      await triggerRecompute(next);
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

  const prerequisitesMissing = sports.length === 0 || sections.length < 2;

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Matches</h1>
          <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Create matches, enter results and manage live scores.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd} disabled={prerequisitesMissing}>
          <Plus size={16} /> Add Match
        </button>
      </div>

      {prerequisitesMissing && (
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 10,
          padding: '14px 18px', marginBottom: 24,
          background: 'rgba(244,121,32,0.06)',
          border: '1px solid rgba(244,121,32,0.3)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.88rem', color: 'var(--neg-dark)',
        }}>
          <AlertCircle size={18} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            You need at least one sport and two sections before creating matches.{' '}
            <Link href="/admin/sports" style={{ color: 'var(--neg-cyan)' }}>Add sports</Link> ·{' '}
            <Link href="/admin/sections" style={{ color: 'var(--neg-cyan)' }}>Add sections</Link>
          </div>
        </div>
      )}

      {/* Day Selector (Tabs) */}
      {matchDays.length > 0 && (
        <div className="day-tabs-scroll" style={{
          display: 'flex',
          gap: 12,
          overflowX: 'auto',
          paddingBottom: 12,
          marginBottom: 24,
          scrollbarWidth: 'thin',
        }}>
          <button
            onClick={() => changeDay('all')}
            style={{
              padding: '12px 20px',
              borderRadius: 'var(--radius-md)',
              border: `1.5px solid ${selectedDay === 'all' ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
              background: selectedDay === 'all' ? 'var(--neg-ink)' : 'var(--neg-paper)',
              color: selectedDay === 'all' ? '#fff' : 'var(--neg-ink)',
              cursor: 'pointer',
              textAlign: 'center',
              minWidth: 100,
              flexShrink: 0,
              transition: 'all 0.15s',
            }}
          >
            <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.12em', opacity: selectedDay === 'all' ? 0.75 : 0.5, textTransform: 'uppercase', marginBottom: 2 }}>
              All
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
              Any Day
            </div>
          </button>
          {matchDays.map((day) => {
            const isActive = selectedDay === day;
            const wdIdx = weekdayIndex(day);
            return (
              <button
                key={day}
                onClick={() => changeDay(day)}
                style={{
                  padding: '12px 20px',
                  borderRadius: 'var(--radius-md)',
                  border: `1.5px solid ${isActive ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                  background: isActive ? 'var(--neg-ink)' : 'var(--neg-paper)',
                  color: isActive ? '#fff' : 'var(--neg-ink)',
                  cursor: 'pointer',
                  textAlign: 'center',
                  minWidth: 120,
                  flexShrink: 0,
                  transition: 'all 0.15s',
                }}
              >
                <div style={{ fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.12em', opacity: isActive ? 0.75 : 0.5, textTransform: 'uppercase', marginBottom: 2 }}>
                  {WEEKDAYS_LONG[wdIdx] || ''}
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                  {formatDayShort(day)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Search and Filters Bar */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        background: 'var(--neg-paper)',
        border: '1.5px solid var(--neg-line)',
        borderRadius: 'var(--radius-lg)',
        padding: 20,
        marginBottom: 24,
      }}>
        {/* Search input & Status pills */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}>
          {/* Search Box */}
          <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
            <Search size={16} color="var(--neg-grey)" style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }} />
            <input
              type="text"
              placeholder="Search teams, venues, stage..."
              value={searchQuery}
              onChange={(e) => changeSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 36 }}
            />
          </div>

          {/* Status Filters */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['all', 'live', 'upcoming', 'finished'] as const).map((f) => (
              <button key={f} onClick={() => changeFilter(f)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-xl)',
                  border: `1.5px solid ${filter === f ? 'var(--neg-blue)' : 'var(--neg-line)'}`,
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  background: filter === f ? 'var(--neg-blue)' : 'transparent',
                  color: filter === f ? '#fff' : 'var(--neg-grey)',
                  fontWeight: filter === f ? 700 : 500,
                  transition: 'all 0.15s',
                }}>
                {f === 'all' ? 'All Statuses' : f.charAt(0).toUpperCase() + f.slice(1)}
                {f !== 'all' && (
                  <span style={{ marginLeft: 6, opacity: 0.7 }}>
                    {matches.filter((m) => m.status === f).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Sport Filters */}
        <div style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
          borderTop: '1px solid var(--neg-line)',
          paddingTop: 16,
        }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--neg-grey)', marginRight: 4 }}>Sport:</span>
          <button
            onClick={() => changeSport('all')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xl)',
              border: `1.5px solid ${selectedSport === 'all' ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
              background: selectedSport === 'all' ? 'var(--neg-ink)' : 'transparent',
              color: selectedSport === 'all' ? '#fff' : 'var(--neg-grey)',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            All Sports
          </button>
          {sports.map((sport) => {
            const isActive = selectedSport === sport.id;
            return (
              <button
                key={sport.id}
                onClick={() => changeSport(sport.id)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xl)',
                  border: `1.5px solid ${isActive ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                  background: isActive ? 'var(--neg-ink)' : 'transparent',
                  color: isActive ? '#fff' : 'var(--neg-grey)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {sport.icon && <span>{sport.icon}</span>}
                {sport.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="table-wrapper admin-desktop-table">
        <table>
          <thead>
            <tr>
              <th>Match</th>
              <th>Team A</th>
              <th style={{ textAlign: 'center', width: '220px' }}>Score</th>
              <th>Team B</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <MatchRow key={m.id} match={m}
                sports={sports} sections={sections}
                isEditingScore={editingScoreId === m.id}
                tempScoreA={tempScoreA}
                tempScoreB={tempScoreB}
                tempSets={tempSets}
                onStartEditScore={handleStartEditScore}
                onCancelEditScore={handleCancelEditScore}
                onSaveEditScore={handleSaveEditScore}
                onTempScoreAChange={setTempScoreA}
                onTempScoreBChange={setTempScoreB}
                onTempSetsChange={setTempSets}
                onStatusChange={handleStatusChange}
                onEdit={openEdit}
                onDelete={handleDelete} />
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '40px 0' }}>
                  <div style={{ marginBottom: 12 }}>No matches found.</div>
                  <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.75rem' }} onClick={clearFilters}>
                    Clear Filters
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="admin-mobile-list">
        {filtered.map((m) => (
          <MatchCard key={m.id} match={m}
            sports={sports} sections={sections}
            isEditingScore={editingScoreId === m.id}
            tempScoreA={tempScoreA}
            tempScoreB={tempScoreB}
            tempSets={tempSets}
            onStartEditScore={handleStartEditScore}
            onCancelEditScore={handleCancelEditScore}
            onSaveEditScore={handleSaveEditScore}
            onTempScoreAChange={setTempScoreA}
            onTempScoreBChange={setTempScoreB}
            onTempSetsChange={setTempSets}
            onStatusChange={handleStatusChange}
            onEdit={openEdit}
            onDelete={handleDelete} />
        ))}
        {filtered.length === 0 && (
          <div className="card" style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '30px 16px' }}>
            <div style={{ marginBottom: 12 }}>No matches found.</div>
            <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.75rem' }} onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 24px 0' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{editId ? 'Edit Match' : 'Add Match'}</h2>
              <button onClick={closeModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neg-grey)' }}>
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
                <button className="btn-ghost" onClick={closeModal}>Cancel</button>
                <button className="btn-primary" onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving…' : editId ? 'Save Changes' : 'Create Match'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
          Matches belong to an edition. Create one and mark it as current first.
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
