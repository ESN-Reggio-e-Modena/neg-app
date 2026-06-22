'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeStandings, subscribeSections } from '@/lib/firestore';
import type { Standings, Section } from '@/types';
import { emojiToIso } from '@/lib/flags';

export default function LeaderboardPreview() {
  const { editionId } = useCurrentEdition();
  const [standings, setStandings] = useState<Standings | null>(null);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) { setStandings(null); setSections([]); return; }
    const u1 = subscribeStandings(editionId, setStandings);
    const u2 = subscribeSections(editionId, setSections);
    return () => { u1(); u2(); };
  }, [editionId]);

  const sectionMap = new Map(sections.map((s) => [s.id, s]));
  const topRows = (standings?.overall ?? []).slice(0, 5);

  if (topRows.length === 0) return null;

  return (
    <section className="home-section" style={{ borderBottom: '1px solid var(--neg-line)' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          marginBottom: 40,
          flexWrap: 'wrap',
          gap: 16
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="eyebrow">Overall Standings</div>
            <h2 style={{
              fontSize: 'clamp(1.8rem, 4vw, 3rem)',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
            }}>
              Leaderboard
            </h2>
          </div>
          <Link href="/overall" className="btn-ghost" style={{ fontSize: 12, padding: '10px 18px' }}>
            View Full Standings →
          </Link>
        </div>

        {/* Table/List Preview */}
        <div style={{
          background: 'var(--neg-paper)',
          border: '1.5px solid var(--neg-line)',
          borderRadius: 'var(--radius-lg)',
          overflow: 'hidden'
        }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1.5px solid var(--neg-line)' }}>
                  <th style={{ width: 80, padding: '16px 24px' }}>Rank</th>
                  <th style={{ padding: '16px 24px' }}>Section</th>
                  <th style={{ textAlign: 'right', padding: '16px 24px', width: 140 }}>Points</th>
                </tr>
              </thead>
              <tbody>
                {topRows.map((row, i) => {
                  const section = sectionMap.get(row.sectionId);
                  const iso = emojiToIso(section?.flagEmoji);
                  const rank = i + 1;
                  const isTop3 = rank <= 3;
                  const medalColor = rank === 1 ? '#FFD700' : rank === 2 ? '#C0C0C0' : rank === 3 ? '#CD7F32' : null;

                  return (
                    <tr
                      key={row.sectionId}
                      style={{
                        borderBottom: i < topRows.length - 1 ? '1px solid var(--neg-line)' : 'none',
                        background: 'transparent',
                        transition: 'background 0.15s ease'
                      }}
                      className="leaderboard-row"
                    >
                      <td style={{ padding: '20px 24px', verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="mono" style={{
                            fontSize: 15,
                            fontWeight: isTop3 ? 700 : 500,
                            color: isTop3 ? 'var(--neg-ink)' : 'var(--neg-mute)',
                            fontVariantNumeric: 'tabular-nums',
                          }}>
                            {String(rank).padStart(2, '0')}
                          </span>
                          {medalColor && (
                            <span style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: medalColor,
                              display: 'inline-block'
                            }} title={`Medal position: ${rank}`} />
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '20px 24px', verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          {iso ? (
                            <span className={`fi fi-${iso} fis flag flag--lg`} aria-label={section?.country ?? ''} />
                          ) : (
                            <span className="flag flag--lg flag-empty" aria-hidden="true" />
                          )}
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.98rem', color: 'var(--neg-ink)' }}>
                              {section?.name ?? 'Unknown section'}
                            </div>
                            {section?.country && (
                              <div className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--neg-mute)', marginTop: 2 }}>
                                {section.country}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '20px 24px', textAlign: 'right', verticalAlign: 'middle' }}>
                        <span style={{
                          fontSize: '1.4rem',
                          fontWeight: 700,
                          color: 'var(--neg-ink)',
                          letterSpacing: '-0.02em',
                          fontVariantNumeric: 'tabular-nums'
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
        </div>
      </div>

      <style>{`
        .leaderboard-row:hover {
          background: rgba(46, 49, 146, 0.02) !important;
        }
      `}</style>
    </section>
  );
}
