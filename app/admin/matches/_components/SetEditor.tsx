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
