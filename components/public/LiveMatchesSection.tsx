'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import { getSportTheme } from '@/lib/sportTheme';
import { emojiToIso } from '@/lib/flags';
import { MONTHS_SHORT } from './_time';
import type { Match, Sport, Section } from '@/types';

function fmtTime(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return '';
  const month = MONTHS_SHORT[Number(m[2]) - 1].toUpperCase();
  const day = String(Number(m[3])).padStart(2, '0');
  const hhmm = m[4] && m[5] ? ` · ${m[4]}:${m[5]}` : '';
  return `${day} ${month}${hhmm}`;
}

function Flag({ section }: { section: Section | undefined }) {
  const iso = emojiToIso(section?.flagEmoji);
  if (!section) return <span className="flag flag--lg flag-empty" aria-hidden="true" />;
  return iso
    ? <span className={`fi fi-${iso} fis flag flag--lg`} aria-label={section.country || section.name} />
    : <span className="flag flag--lg flag-empty" aria-hidden="true" />;
}

export default function LiveMatchesSection() {
  const { editionId } = useCurrentEdition();
  const [matches, setMatches] = useState<Match[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) { setMatches([]); setSports([]); setSections([]); return; }
    const u1 = subscribeMatches(editionId, setMatches);
    const u2 = subscribeSports(editionId, setSports);
    const u3 = subscribeSections(editionId, setSections);
    return () => { u1(); u2(); u3(); };
  }, [editionId]);

  const sportMap = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  // Priority: live first, then most recent finished (reverse chronological)
  const displayMatches = useMemo(() => {
    const live = matches.filter((m) => m.status === 'live');
    const finished = matches
      .filter((m) => m.status === 'finished')
      .reverse(); // most recent first (already sorted by datetime)

    const combined = [...live, ...finished];
    return combined.slice(0, 4);
  }, [matches]);

  const hasLive = displayMatches.some((m) => m.status === 'live');

  if (displayMatches.length === 0) return null;

  return (
    <section className="home-section" style={{ borderBottom: '1px solid var(--neg-line)' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 40, flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {hasLive && (
                <span style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: 'var(--neg-pink)',
                  animation: 'pulse-dot 1.4s ease-in-out infinite',
                  display: 'inline-block',
                }} />
              )}
              {hasLive ? 'Live Games' : 'Latest Results'}
            </div>
            <h2 style={{
              fontSize: 'clamp(1.8rem, 4vw, 3rem)',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
            }}>
              {hasLive ? 'Happening now.' : 'Recent scores.'}
            </h2>
          </div>

          <Link href="/schedule" className="btn-ghost" style={{ fontSize: 12, padding: '10px 18px' }}>
            View Full Schedule →
          </Link>
        </div>

        {/* Match cards grid */}
        <div className="live-matches-grid">
          {displayMatches.map((match) => {
            const sport = sportMap.get(match.sportId);
            const theme = sport ? getSportTheme(sport.name) : { color: '#545454', cssVar: 'var(--neg-mute)', vector: '' };
            const teamA = sectionMap.get(match.teamAId);
            const teamB = match.teamBId === 'BYE' ? undefined : sectionMap.get(match.teamBId);
            const isBye = match.teamBId === 'BYE';
            const isLive = match.status === 'live';
            const hasScore = match.status === 'finished' || isLive;

            return (
              <Link
                key={match.id}
                href={`/sports/${match.sportId}`}
                className="live-match-card"
                style={{
                  background: 'var(--neg-paper)',
                  border: '1.5px solid var(--neg-line)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                  textDecoration: 'none',
                  borderTop: `3px solid ${isLive ? 'var(--neg-pink)' : theme.color}`,
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                }}
              >
                {/* Sport label + status */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: theme.color,
                      display: 'inline-block',
                      flexShrink: 0,
                    }} />
                    <span style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: 'var(--neg-ink)',
                    }}>
                      {sport?.name ?? 'Sport'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {isLive && <span className="badge-live" style={{ fontSize: 9, padding: '2px 7px' }}>Live</span>}
                    <span className="mono" style={{ fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--neg-mute)' }}>
                      {match.stage}
                    </span>
                  </div>
                </div>

                {/* Teams + score */}
                {isBye ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Flag section={teamA} />
                    <span style={{ fontWeight: 600, color: 'var(--neg-ink)' }}>{teamA?.name ?? 'TBD'}</span>
                    <span className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.1em' }}>— BYE</span>
                  </div>
                ) : (
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr auto 1fr',
                    alignItems: 'center',
                    gap: 12,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <Flag section={teamA} />
                      <span style={{
                        fontWeight: 600,
                        fontSize: '0.9rem',
                        color: 'var(--neg-ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}>
                        {teamA?.name ?? 'TBD'}
                      </span>
                    </div>
                    <div style={{ textAlign: 'center', minWidth: 56 }}>
                      {hasScore ? (
                        <span className="mono" style={{
                          fontSize: '1.25rem',
                          fontWeight: 600,
                          color: 'var(--neg-ink)',
                          fontVariantNumeric: 'tabular-nums',
                          letterSpacing: '-0.02em',
                        }}>
                          {match.scoreA}<span style={{ opacity: 0.3, margin: '0 4px' }}>–</span>{match.scoreB}
                        </span>
                      ) : (
                        <span className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.16em' }}>vs</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, justifyContent: 'flex-end' }}>
                      <span style={{
                        fontWeight: 600,
                        fontSize: '0.9rem',
                        color: 'var(--neg-ink)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        textAlign: 'right',
                      }}>
                        {teamB?.name ?? 'TBD'}
                      </span>
                      <Flag section={teamB} />
                    </div>
                  </div>
                )}

                {/* Footer meta */}
                <div className="mono" style={{
                  fontSize: 10,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'var(--neg-mute)',
                  borderTop: '1px solid var(--neg-line)',
                  paddingTop: 12,
                  display: 'flex',
                  gap: 12,
                }}>
                  {match.venue && <span>{match.venue}</span>}
                  {match.datetime && <span>{fmtTime(match.datetime)}</span>}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <style>{`
        .live-matches-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
        }
        .live-match-card:hover {
          border-color: var(--neg-ink) !important;
          box-shadow: var(--shadow-md);
        }
        @media (max-width: 700px) {
          .live-matches-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}
