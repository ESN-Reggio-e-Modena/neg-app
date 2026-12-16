'use client';

import { Check, X } from 'lucide-react';
import type { ScoreSet } from '@/types';

export default function SetEditor({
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

  const btnSize = 44; // area minima del design system, anche nella versione compatta
  const iconSize = compact ? 11 : 13;
  const inputW = 56; // almeno 44 px di larghezza, anche nella versione compatta

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
      {sets.map((s, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)', width: 14, textAlign: 'right' }}>{i + 1}.</span>
          <input
            type="number"
            min={0}
            value={s.scoreA}
            aria-label={`Set ${i + 1}, team A score`}
            onChange={(e) => updateSet(i, 'scoreA', Number(e.target.value))}
            className="score-input"
            autoFocus={i === 0}
            style={{ width: inputW, padding: '2px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
            onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
          />
          <span style={{ fontWeight: 700, color: 'var(--neg-ink)', fontSize: '0.8125rem' }}>–</span>
          <input
            type="number"
            min={0}
            value={s.scoreB}
            aria-label={`Set ${i + 1}, team B score`}
            onChange={(e) => updateSet(i, 'scoreB', Number(e.target.value))}
            className="score-input"
            style={{ width: inputW, padding: '2px 4px', textAlign: 'center', borderColor: 'var(--neg-blue)' }}
            onKeyDown={(e) => { if (e.key === 'Escape') onCancel(); }}
          />
          <button className="icon-btn" onClick={() => removeSet(i)} title="Remove set" aria-label="Remove set">
            <X size={iconSize} />
          </button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
        <button
          onClick={addSet}
          title="Add set"
          style={{
            background: 'var(--neg-soft)',
            border: '1px dashed var(--neg-line)',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            color: 'var(--neg-grey)',
            fontSize: '0.8125rem',
            minHeight: 'var(--tap)',
            padding: compact ? '2px 6px' : '2px 8px',
          }}
        >
          + set
        </button>
        <button
          onClick={onSave}
          title="Save score"
          style={{
            background: 'var(--ok)',
            color: 'var(--neg-white)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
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
            background: 'var(--danger)',
            color: 'var(--neg-white)',
            border: 'none',
            borderRadius: 'var(--radius-sm)',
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
