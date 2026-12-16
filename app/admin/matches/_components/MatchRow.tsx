'use client';

import { Radio, CheckCircle, Clock, Edit2, Check, X } from 'lucide-react';
import type { Match, MatchStatus, ScoreSet, Section, Sport } from '@/types';
import { formatDatetime } from '@/lib/time';
import { setsWon } from '@/lib/scoring';
import SetEditor from './SetEditor';

const STATUS_ICON: Record<MatchStatus, React.ReactNode> = {
  live:     <Radio size={14} color="var(--neg-magenta)" />,
  finished: <CheckCircle size={14} color="var(--neg-green)" />,
  upcoming: <Clock size={14} color="var(--neg-cyan)" />,
};

export default function MatchRow({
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
    <tr style={{ background: match.status === 'live' ? 'color-mix(in srgb, var(--neg-pink) 3%, transparent)' : undefined }}>
      <td>
        <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
          {sport ? `${sport.icon} ${sport.name}` : <span style={{ color: 'var(--danger)' }}>(sport removed)</span>}
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)' }}>{match.stage} · {match.venue}</div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)' }}>{formatDatetime(match.datetime)}</div>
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
                aria-label="Score of team A"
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
                aria-label="Score of team B"
                onChange={(e) => onTempScoreBChange(Number(e.target.value))}
                className="score-input"
                style={{ width: 44, padding: '3px 6px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveEditScore(match.id);
                  if (e.key === 'Escape') onCancelEditScore();
                }}
              />
              <div style={{ display: 'flex', gap: 8, marginLeft: 6 }}>
                <button
                  onClick={() => onSaveEditScore(match.id)}
                  title="Save score"
                  style={{
                    background: 'var(--ok)',
                    color: 'var(--neg-white)',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    width: 'var(--tap)',
                    height: 'var(--tap)',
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
                    background: 'var(--danger)',
                    color: 'var(--neg-white)',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    width: 'var(--tap)',
                    height: 'var(--tap)',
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
                      <span style={{ color: 'var(--ink-3)' }}>:</span>
                      <span>{setsWon(match.sets).b}</span>
                    </div>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)' }}>
                      {match.sets.map((s) => `${s.scoreA}–${s.scoreB}`).join(' ')}
                    </div>
                  </>
                ) : (
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span>{match.scoreA}</span>
                    <span style={{ color: 'var(--ink-3)' }}>:</span>
                    <span>{match.scoreB}</span>
                  </div>
                )}
              </div>
              <button
                className="icon-btn"
                onClick={() => onStartEditScore(match.id, match.scoreA, match.scoreB)}
                title="Edit score"
                aria-label="Edit score"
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
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {match.status === 'upcoming' && (
            <button className="btn-primary" style={{ padding: '7px 10px', fontSize: '0.8125rem' }}
              onClick={() => onStatusChange(match.id, 'live')}>
              <Radio size={12} /> Go Live
            </button>
          )}
          {match.status === 'live' && (
            <button className="btn-ok" style={{ padding: '7px 10px', fontSize: '0.8125rem' }}
              onClick={() => onStatusChange(match.id, 'finished')}>
              <CheckCircle size={12} /> Finish
            </button>
          )}
          {match.status === 'finished' && (
            <button className="btn-ghost" style={{ padding: '7px 10px', fontSize: '0.8125rem' }}
              onClick={() => onStatusChange(match.id, 'live')}>
              Reopen
            </button>
          )}
          <button className="icon-btn" title="Edit match" aria-label="Edit match" onClick={() => onEdit(match)}>
            <Edit2 size={14} />
          </button>
          <button className="icon-btn" title="Delete match" aria-label="Delete match" onClick={() => onDelete(match)}>
            <X size={15} />
          </button>
        </div>
      </td>
    </tr>
  );
}
