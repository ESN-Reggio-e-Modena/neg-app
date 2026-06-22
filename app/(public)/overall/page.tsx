'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeStandings, subscribeSections, subscribeSports, subscribeEdition } from '@/lib/firestore';
import { DEFAULT_POINTS_TABLE } from '@/lib/scoring';
import type { Edition, Standings, Section, Sport } from '@/types';
import { emojiToIso } from '@/lib/flags';

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export default function OverallPage() {
  const { editionId, loading } = useCurrentEdition();
  const [edition,   setEdition]  = useState<Edition | null>(null);
  const [standings, setStandings] = useState<Standings | null>(null);
  const [sections,  setSections]  = useState<Section[]>([]);
  const [sports,    setSports]    = useState<Sport[]>([]);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!editionId) { setEdition(null); return; }
    return subscribeEdition(editionId, setEdition);
  }, [editionId]);

  useEffect(() => {
    if (!editionId) { setStandings(null); setSections([]); setSports([]); return; }
    const u1 = subscribeStandings(editionId, setStandings);
    const u2 = subscribeSections(editionId, setSections);
    const u3 = subscribeSports(editionId, setSports);
    return () => { u1(); u2(); u3(); };
  }, [editionId]);

  const pointsTable = edition?.pointsTable ?? DEFAULT_POINTS_TABLE;

  const POINTS_TO_PLACEMENT = useMemo<Record<number, number>>(
    () => Object.fromEntries(Object.entries(pointsTable).map(([k, v]) => [v, Number(k)])),
    [pointsTable],
  );

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  if (loading) return <Centered>Loading…</Centered>;
  if (!editionId) return <Centered><p style={{ color: 'var(--ieg-mute)' }}>No current edition.</p></Centered>;

  const activeSports  = sports.filter((s) => s.active);
  const sectionMap    = new Map(sections.map((s) => [s.id, s]));
  const rows          = standings?.overall ?? [];

  return (
    <div className="page-shell" style={{ maxWidth: 1280, margin: '0 auto', padding: '64px 32px 120px' }}>
      {/* Page header */}
      <div style={{ marginBottom: 56, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="eyebrow" style={{ color: 'var(--ieg-blue)' }}>Overall</div>
        <h1 style={{ fontSize: 'clamp(2.5rem, 6vw, 5rem)', lineHeight: 1 }}>
          Leaderboard
        </h1>
        {standings?.updatedAt && (
          <div suppressHydrationWarning style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            fontSize: 11, color: 'var(--ieg-mute)',
            fontFamily: 'var(--font-mono), monospace',
            letterSpacing: '0.08em', textTransform: 'uppercase',
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--ieg-pink)', animation: 'pulse-dot 1.4s ease-in-out infinite' }} />
            Updated {formatDistanceToNow(new Date(standings.updatedAt), { addSuffix: true })}
          </div>
        )}
      </div>

      {!standings ? (
        <Empty title="Standings not published yet" body="Check back once matches are being played." />
      ) : rows.length === 0 ? (
        <Empty title="No standings yet" body="Rankings will appear once results are recorded." />
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th style={{ width: 64 }}>Rank</th>
                <th>Section</th>
                {activeSports.map((s) => (
                  <th key={s.id} style={{ textAlign: 'center' }}>{s.name}</th>
                ))}
                <th style={{ textAlign: 'right' }}>Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const section  = sectionMap.get(row.sectionId);
                const iso      = emojiToIso(section?.flagEmoji);
                const rank     = i + 1;
                const isTop3   = rank <= 3;
                return (
                  <tr key={row.sectionId}>
                    <td>
                      <span className="mono" style={{
                        fontSize: 15, fontWeight: isTop3 ? 600 : 500,
                        color: isTop3 ? 'var(--ieg-ink)' : 'var(--ieg-mute)',
                        letterSpacing: 0, fontVariantNumeric: 'tabular-nums',
                      }}>
                        {String(rank).padStart(2, '0')}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        {iso
                          ? <span className={`fi fi-${iso} fis flag flag--lg`} aria-label={section?.country ?? ''} />
                          : <span className="flag flag--lg flag-empty" aria-hidden="true" />
                        }
                        <div>
                          <div style={{ fontWeight: 500, fontSize: '0.98rem', letterSpacing: '-0.01em', color: 'var(--ieg-ink)' }}>
                            {section?.name ?? 'Unknown section'}
                          </div>
                          {section?.country && (
                            <div className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ieg-mute)', marginTop: 3 }}>
                              {section.country}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    {activeSports.map((s) => {
                      const pts = row.breakdown?.[s.id];
                      const placement = pts ? POINTS_TO_PLACEMENT[pts] : undefined;
                      return (
                        <td key={s.id} style={{ textAlign: 'center' }}>
                          {pts ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                              <span style={{
                                fontSize: '0.9rem', fontWeight: 600,
                                color: placement === 1 ? '#b8860b' : placement === 2 ? '#757575' : placement === 3 ? '#a0522d' : 'var(--ieg-ink)',
                                letterSpacing: '-0.01em',
                              }}>
                                {placement ? ordinal(placement) : '—'}
                              </span>
                              <span style={{
                                fontSize: '0.68rem', color: 'var(--ieg-mute)',
                                fontFamily: 'var(--font-mono), monospace',
                                letterSpacing: '0.04em',
                              }}>
                                {pts}pts
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--ieg-mute)', fontFamily: 'var(--font-mono), monospace' }}>—</span>
                          )}
                        </td>
                      );
                    })}
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '1.5rem', fontWeight: 500, color: 'var(--ieg-ink)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                        {row.points}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {standings && <PointsLegend pointsTable={pointsTable} />}

      <style>{`
        @media (max-width: 760px) {
          .page-shell { padding: 40px 16px 88px !important; }
        }
      `}</style>
    </div>
  );
}

function PointsLegend({ pointsTable }: { pointsTable: Record<number, number> }) {
  const placements = Object.keys(pointsTable).map(Number).sort((a, b) => a - b);
  return (
    <div style={{ marginTop: 56, paddingTop: 32, borderTop: '1px solid var(--ieg-line)', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="eyebrow" style={{ color: 'var(--ieg-mute)' }}>IEG Rulebook · Points per placement</div>
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
            {placements.map((p) => (
              <div key={p} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ieg-mute)' }}>{ordinal(p)}</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 500, color: 'var(--ieg-ink)', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                  {pointsTable[p]} <span style={{ fontSize: '0.75rem', color: 'var(--ieg-mute)' }}>pts</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Rulebook download */}
        <div style={{
          display: 'flex', flexDirection: 'column', gap: 12,
          border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)',
          padding: '18px 22px', background: 'var(--ieg-soft)',
          minWidth: 260,
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div className="eyebrow" style={{ color: 'var(--ieg-mute)', fontSize: 10 }}>Official document</div>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--ieg-ink)' }}>IEG 2026 Sports Rulebook</div>
          </div>
          <a
            id="rulebook-download"
            href="/rules/IEG 2026 Sports RULEBOOK.pdf"
            download
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              padding: '9px 16px',
              background: 'var(--ieg-ink)', color: '#fff',
              borderRadius: 6, textDecoration: 'none',
              fontFamily: 'var(--font-heading)', fontWeight: 700,
              fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em',
              alignSelf: 'flex-start',
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Download PDF
          </a>
        </div>
      </div>
    </div>
  );
}


function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ padding: '80px 0', borderTop: '1px solid var(--ieg-line)', borderBottom: '1px solid var(--ieg-line)', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 16 }}>No data yet</div>
      <h2 style={{ fontSize: '1.5rem', margin: '0 0 10px' }}>{title}</h2>
      <p style={{ color: 'var(--ieg-mute)', maxWidth: 440, margin: '0 auto', fontSize: '0.95rem' }}>{body}</p>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div style={{ maxWidth: 720, margin: '0 auto', padding: '120px 32px', textAlign: 'center' }}>{children}</div>;
}
