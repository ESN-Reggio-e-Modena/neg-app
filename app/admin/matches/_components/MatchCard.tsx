'use client';

import { Radio, CheckCircle, Clock, Edit2, Check, X } from 'lucide-react';
import type { Match, MatchStatus, ScoreSet, Section, Sport } from '@/types';
import { formatDatetime } from '../matches.helpers';
import { setsWon } from '@/lib/scoring';
import SetEditor from './SetEditor';

const STATUS_ICON: Record<MatchStatus, React.ReactNode> = {
  live:     <Radio size={14} color="var(--neg-magenta)" />,
  finished: <CheckCircle size={14} color="var(--neg-green)" />,
  upcoming: <Clock size={14} color="var(--neg-cyan)" />,
};

export default function MatchCard({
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
