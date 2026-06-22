'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeStandings, subscribeSections, subscribeSports, subscribeMatches,
} from '@/lib/firestore';
import { recomputeAndSaveStandings } from '@/lib/standings';
import type { Standings, Section, Sport, Match } from '@/types';

const RANK_MEDALS = ['🥇', '🥈', '🥉'];

function formatPlacement(p: number): string {
  if (p === 1) return '1st';
  if (p === 2) return '2nd';
  if (p === 3) return '3rd';
  return `${p}th`;
}

export default function AdminStandingsPage() {
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [standings, setStandings] = useState<Standings | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [tab, setTab] = useState<'overall' | string>('overall');
  const [recomputing, setRecomputing] = useState(false);
  const [recomputeMsg, setRecomputeMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) {
      setStandings(null); setSections([]); setSports([]); setMatches([]);
      return;
    }
    const unsubSt = subscribeStandings(editionId, setStandings);
    const unsubSec = subscribeSections(editionId, setSections);
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubM = subscribeMatches(editionId, setMatches);
    return () => { unsubSt(); unsubSec(); unsubSp(); unsubM(); };
  }, [editionId]);

  async function handleRecompute() {
    if (!editionId) return;
    setRecomputing(true);
    setRecomputeMsg(null);
    try {
      await recomputeAndSaveStandings(matches, sports, sections, editionId);
      setRecomputeMsg('Standings recomputed from match results.');
      setTimeout(() => setRecomputeMsg(null), 3000);
    } catch (e) {
      setRecomputeMsg(e instanceof Error ? e.message : 'Recompute failed.');
    } finally {
      setRecomputing(false);
    }
  }

  if (editionLoading) {
    return <div style={{ color: 'var(--ieg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition />;
  }

  const activeSports = sports.filter((s) => s.active);
  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const rows = tab === 'overall'
    ? standings?.overall ?? []
    : (standings?.bySport?.[tab] ?? []);
  const finishedCount = matches.filter((m) => m.status === 'finished').length;

  return (
    <div>
      <div className="admin-page-header" style={{ gap: 16 }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Standings</h1>
          <p style={{ color: 'var(--ieg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Live preview of published standings. Recompute from match results if something drifts.
          </p>
        </div>
        <div className="admin-page-header-actions">
          {standings?.updatedAt && (
            <span suppressHydrationWarning style={{ fontSize: '0.82rem', color: 'var(--ieg-grey)' }}>
              Updated {formatDistanceToNow(new Date(standings.updatedAt), { addSuffix: true })}
            </span>
          )}
          <button className="btn-primary" onClick={handleRecompute} disabled={recomputing || sports.length === 0 || sections.length === 0}>
            <RefreshCw size={15} className={recomputing ? 'spin' : ''} />
            {recomputing ? 'Recomputing…' : 'Recompute'}
          </button>
        </div>
      </div>

      <div style={{
        padding: '14px 20px',
        background: 'rgba(0,174,239,0.06)',
        border: '1px solid rgba(0,174,239,0.2)',
        borderRadius: 'var(--radius-md)',
        fontSize: '0.85rem',
        color: 'var(--ieg-grey)',
        marginBottom: 28,
      }}>
        Standings are recomputed automatically every time a match is saved, scored, finished or deleted.
        Only <strong>finished</strong> matches contribute ({finishedCount} so far). Use the Recompute button as a manual safety net.
      </div>

      {recomputeMsg && (
        <div style={{
          padding: '10px 16px', marginBottom: 20,
          background: 'rgba(122,193,67,0.1)', border: '1px solid rgba(122,193,67,0.3)',
          borderRadius: 'var(--radius-sm)', fontSize: '0.88rem', color: 'var(--ieg-dark)',
        }}>
          {recomputeMsg}
        </div>
      )}

      {/* Tabs */}
      {activeSports.length > 0 && (
        <div style={{
          display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24,
          borderBottom: '1px solid var(--ieg-border)',
        }}>
          {[{ id: 'overall', name: '🏆 Overall' }, ...activeSports.map((s) => ({ id: s.id, name: `${s.icon} ${s.name}` }))].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: '10px 18px', border: 'none', background: 'none', cursor: 'pointer',
                fontWeight: tab === t.id ? 700 : 500,
                fontSize: '0.88rem',
                color: tab === t.id ? 'var(--ieg-cyan)' : 'var(--ieg-grey)',
                borderBottom: `3px solid ${tab === t.id ? 'var(--ieg-cyan)' : 'transparent'}`,
                marginBottom: -1,
                whiteSpace: 'nowrap',
              }}
            >
              {t.name}
            </button>
          ))}
        </div>
      )}

      {!standings ? (
        <EmptyBox>
          No standings document yet. Run <strong>Recompute</strong> once you have finished matches to publish the first snapshot.
        </EmptyBox>
      ) : rows.length === 0 ? (
        <EmptyBox>No rows for this view yet.</EmptyBox>
      ) : (
        <>
          <div className="table-wrapper admin-desktop-table">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 48, textAlign: 'center' }}>#</th>
                  <th>Section</th>
                  {tab === 'overall' && activeSports.map((s) => (
                    <th key={s.id} style={{ textAlign: 'center' }}>{s.icon} {s.name}</th>
                  ))}
                  <th style={{ textAlign: 'center' }}>Points</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const section = sectionMap.get(row.sectionId);
                  // Per-sport tabs show the *placement* directly (so tied
                  // teams display the same rank). Overall tab uses row index
                  // because the leaderboard is sorted by points, not placement.
                  const rankCell = tab === 'overall'
                    ? (RANK_MEDALS[i] ?? i + 1)
                    : (row.placement ? formatPlacement(row.placement) : '—');
                  return (
                    <tr key={row.sectionId}>
                      <td style={{ textAlign: 'center', fontWeight: 800 }}>{rankCell}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ fontSize: '1.6rem' }}>{section?.flagEmoji ?? '🏳️'}</span>
                          <div>
                            <div style={{ fontWeight: 600 }}>{section?.name ?? 'Unknown section'}</div>
                            {section?.country && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--ieg-grey)' }}>{section.country}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      {tab === 'overall' && activeSports.map((s) => (
                        <td key={s.id} style={{ textAlign: 'center', color: 'var(--ieg-grey)', fontSize: '0.9rem' }}>
                          {row.breakdown?.[s.id] ?? 0}
                        </td>
                      ))}
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          fontSize: '1.3rem', fontWeight: 900,
                          color: i === 0 ? 'var(--ieg-cyan)' : 'var(--ieg-dark)',
                        }}>
                          {row.points}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="admin-mobile-list">
            {rows.map((row, i) => {
              const section = sectionMap.get(row.sectionId);
              const rankCell = tab === 'overall'
                ? (RANK_MEDALS[i] ?? i + 1)
                : (row.placement ? formatPlacement(row.placement) : '—');
              return (
                <div key={row.sectionId} className="admin-mobile-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <span style={{ fontWeight: 800, color: 'var(--ieg-grey)', minWidth: 24 }}>{rankCell}</span>
                      <span style={{ fontSize: '1.3rem' }}>{section?.flagEmoji ?? '🏳️'}</span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {section?.name ?? 'Unknown section'}
                        </div>
                        {section?.country && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--ieg-grey)' }}>{section.country}</div>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ieg-grey)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Points</div>
                      <div style={{ fontWeight: 900, fontSize: '1.25rem', color: i === 0 ? 'var(--ieg-cyan)' : 'var(--ieg-dark)' }}>
                        {row.points}
                      </div>
                    </div>
                  </div>

                  {tab === 'overall' && (
                    <details style={{ marginTop: 10 }}>
                      <summary style={{ cursor: 'pointer', fontSize: '0.8rem', color: 'var(--ieg-grey)' }}>Sport breakdown</summary>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        {activeSports.map((s) => (
                          <span key={s.id} style={{
                            background: 'var(--ieg-off)',
                            border: '1px solid var(--ieg-border)',
                            borderRadius: 999,
                            padding: '3px 8px',
                            fontSize: '0.75rem',
                            color: 'var(--ieg-grey)',
                          }}>
                            {s.icon} {row.breakdown?.[s.id] ?? 0}
                          </span>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      <style>{`
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

function EmptyBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--ieg-grey)', fontSize: '0.92rem' }}>
      {children}
    </div>
  );
}

function NoCurrentEdition() {
  return (
    <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 640 }}>
      <AlertCircle size={22} color="var(--ieg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
        <p style={{ color: 'var(--ieg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
          Standings belong to an edition. Create one and mark it as current first.
        </p>
        <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
          Go to Edition Management
        </Link>
      </div>
    </div>
  );
}
