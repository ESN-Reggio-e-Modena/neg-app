'use client';

import { useState } from 'react';
import { saveEdition, logAdminAction } from '@/lib/firestore';
import { GROUP_MATCH_POINTS, DEFAULT_POINTS_TABLE } from '@/lib/scoring';
import { rulesLink } from '@/lib/siteConfig';
import type { Edition } from '@/types';
import { toStrMap } from '../sports.helpers';

export default function RulebookReference({
  edition,
  editionId,
}: {
  edition: Edition | null;
  editionId: string | null;
}) {
  // Resolved points table: edition override or default
  const resolvedTable: Record<number, number> = edition?.pointsTable ?? DEFAULT_POINTS_TABLE;

  // Local edit state — a string map so number inputs work cleanly
  const [localPts, setLocalPts] = useState<Record<number, string>>(() => toStrMap(resolvedTable));
  const [ptsSaving, setPtsSaving] = useState(false);
  const [ptsError, setPtsError] = useState<string | null>(null);

  // Re-sync local state when the edition's pointsTable changes (e.g. after a remote
  // save) — adjust during render rather than a useEffect, so the compiler can optimize.
  const [syncedTable, setSyncedTable] = useState(edition?.pointsTable);
  if (edition?.pointsTable !== syncedTable) {
    setSyncedTable(edition?.pointsTable);
    setLocalPts(toStrMap(resolvedTable));
  }

  async function savePointsTable() {
    if (!edition || !editionId) return;
    const parsed: Record<number, number> = {};
    for (const [k, v] of Object.entries(localPts)) {
      const n = parseInt(v, 10);
      if (isNaN(n)) { setPtsError(`Invalid value for placement ${k}.`); return; }
      parsed[Number(k)] = n;
    }
    setPtsSaving(true);
    setPtsError(null);
    try {
      const { id: _id, ...rest } = edition;
      await saveEdition({ ...rest, pointsTable: parsed }, editionId);
      await logAdminAction('update', 'edition', editionId, {
        ...(edition.pointsTable !== undefined ? { before: { pointsTable: edition.pointsTable } } : {}),
        after: { pointsTable: parsed },
      });
    } catch (e) {
      setPtsError(e instanceof Error ? e.message : 'Save failed.');
    }
    setPtsSaving(false);
  }

  const placements = Object.keys(localPts).map(Number).sort((a, b) => a - b);

  function ordinal(n: number) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
  }

  return (
    <div className="card" style={{ marginBottom: 20, padding: 18 }}>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 300px', minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>{rulesLink(edition)?.label ?? 'Rulebook'}</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 8 }}>Final placement points</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {placements.map((p) => (
              <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label htmlFor={`points-${p}`} style={{ fontSize: '0.82rem', fontWeight: 600, width: 36, flexShrink: 0 }}>
                  {ordinal(p)}
                </label>
                <input
                  id={`points-${p}`}
                  type="number"
                  aria-label={`Points for ${ordinal(p)} place`}
                  className="form-input"
                  style={{ width: 72, padding: '4px 8px' }}
                  value={localPts[p] ?? ''}
                  onChange={(e) =>
                    setLocalPts((prev) => ({ ...prev, [p]: e.target.value }))
                  }
                  min={0}
                />
                <span style={{ fontSize: '0.8125rem', color: 'var(--neg-grey)' }}>pts</span>
              </div>
            ))}
          </div>
          {ptsError && (
            <div style={{ color: 'var(--danger)', fontSize: '0.8125rem', marginTop: 6 }}>{ptsError}</div>
          )}
          <button
            className="btn-primary"
            style={{ marginTop: 12, fontSize: '0.82rem', padding: '6px 14px' }}
            onClick={savePointsTable}
            disabled={ptsSaving || !editionId}
          >
            {ptsSaving ? 'Saving…' : 'Save points table'}
          </button>
        </div>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div className="eyebrow" style={{ marginBottom: 8 }}>Group stage</div>
          <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 4 }}>Match points</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.8125rem', fontWeight: 600 }}>
              Win: <span style={{ color: 'var(--accent-ink)' }}>{GROUP_MATCH_POINTS.win}</span>
            </span>
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.8125rem', fontWeight: 600 }}>
              Draw: <span style={{ color: 'var(--accent-ink)' }}>{GROUP_MATCH_POINTS.draw}</span>
            </span>
            <span style={{ background: 'var(--neg-off)', border: '1px solid var(--neg-border)', borderRadius: 999, padding: '4px 12px', fontSize: '0.8125rem', fontWeight: 600 }}>
              Loss: <span style={{ color: 'var(--accent-ink)' }}>{GROUP_MATCH_POINTS.loss}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
