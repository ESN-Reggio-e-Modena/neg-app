'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getAuditLog } from '@/lib/firestore';
import { formatDatetime } from '@/lib/time';
import type { AuditEntry } from '@/types';

const ACTION_STYLES: Record<string, { bg: string; fg: string }> = {
  create:      { bg: 'rgba(122,193,67,0.14)', fg: 'var(--neg-green)' },
  update:      { bg: 'rgba(0,174,239,0.12)',  fg: 'var(--neg-blue)' },
  delete:      { bg: 'rgba(236,0,140,0.10)',  fg: 'var(--neg-magenta)' },
  'set-current': { bg: 'rgba(244,121,32,0.12)', fg: 'var(--neg-orange)' },
  'apply-draw': { bg: 'rgba(122,193,67,0.14)', fg: 'var(--neg-green)' },
  seed:        { bg: 'rgba(122,193,67,0.14)', fg: 'var(--neg-green)' },
  wipe:        { bg: 'rgba(236,0,140,0.10)',  fg: 'var(--neg-magenta)' },
};

export default function AdminAuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEntries(await getAuditLog(100));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load audit log.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className="page-shell" style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 32px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <div className="eyebrow" style={{ color: 'var(--neg-blue)' }}>Admin</div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>Audit Log</h1>
          <p style={{ color: 'var(--neg-grey)', fontSize: '0.9rem', marginTop: 4 }}>
            Append-only trail of admin mutations (latest {Math.min(entries.length, 100)}).
          </p>
        </div>
        <button className="btn-ghost" onClick={() => void refresh()} disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && (
        <div className="card" style={{ padding: 16, marginBottom: 16, color: 'var(--neg-magenta)' }}>{error}</div>
      )}
      {loading && entries.length === 0 && <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>}
      {!loading && !error && entries.length === 0 && (
        <div className="card" style={{ padding: 24, textAlign: 'center', color: 'var(--neg-grey)' }}>
          No audit entries yet. Actions appear here as organisers edit data.
        </div>
      )}

      <div className="card" style={{ overflow: 'hidden' }}>
        {entries.map((e) => {
          const style = ACTION_STYLES[e.action] ?? ACTION_STYLES.update;
          const expanded = expandedId === e.id;
          const hasDiff = e.before !== undefined || e.after !== undefined;
          return (
            <div key={e.id} style={{ borderBottom: '1px solid var(--neg-line)' }}>
              <button
                onClick={() => setExpandedId(expanded ? null : e.id)}
                disabled={!hasDiff}
                style={{
                  width: '100%', display: 'grid', textAlign: 'left',
                  gridTemplateColumns: '150px 220px auto 1fr auto',
                  gap: 12, alignItems: 'center',
                  padding: '12px 20px', background: 'transparent', border: 'none',
                  cursor: hasDiff ? 'pointer' : 'default',
                }}
              >
                <span style={{ fontSize: '0.82rem', color: 'var(--neg-grey)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatDatetime(e.timestamp)}
                </span>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {e.adminEmail}
                </span>
                <span style={{
                  fontSize: '0.75rem', fontWeight: 700, padding: '3px 10px', borderRadius: 999,
                  background: style.bg, color: style.fg,
                }}>
                  {e.action}
                </span>
                <span style={{ fontSize: '0.85rem', color: 'var(--neg-ink)' }}>
                  {e.entity}<span style={{ color: 'var(--neg-mute)' }}> · {e.entityId}</span>
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--neg-mute)' }}>{hasDiff ? (expanded ? '▾' : '▸') : ''}</span>
              </button>
              {expanded && (
                <div style={{ padding: '0 20px 16px', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {e.before !== undefined && <JsonBlock label="Before" value={e.before} />}
                  {e.after !== undefined && <JsonBlock label="After" value={e.after} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function JsonBlock({ label, value }: { label: string; value: Record<string, unknown> }) {
  return (
    <div style={{ flex: '1 1 320px' }}>
      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--neg-grey)', marginBottom: 4 }}>{label}</div>
      <pre style={{
        margin: 0, padding: 12, background: 'var(--neg-off)', borderRadius: 8,
        fontSize: '0.78rem', overflowX: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      }}>
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}
