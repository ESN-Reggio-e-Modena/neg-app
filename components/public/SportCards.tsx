'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports, subscribeMatches, subscribeSections } from '@/lib/firestore';
import { getSportTheme } from '@/lib/sportTheme';
import { getGroupLabels } from '@/lib/iegPoints';
import type { Sport, Match, Section } from '@/types';

export default function SportCards() {
  const { editionId } = useCurrentEdition();
  const [sports, setSports] = useState<Sport[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) { setSports([]); setMatches([]); setSections([]); return; }
    const u1 = subscribeSports(editionId, setSports);
    const u2 = subscribeMatches(editionId, setMatches);
    const u3 = subscribeSections(editionId, setSections);
    return () => { u1(); u2(); u3(); };
  }, [editionId]);

  const activeSports = sports.filter((s) => s.active);

  if (activeSports.length === 0) return null;

  return (
    <section className="home-section" style={{ borderBottom: '1px solid var(--neg-line)' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 48 }}>
          <div className="eyebrow">The Sports</div>
          <h2 style={{
            fontSize: 'clamp(1.8rem, 4vw, 3rem)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.05,
            maxWidth: 600,
          }}>
            Choose your sport.
            <br />
            <span style={{ color: 'var(--neg-mute)' }}>Follow every match.</span>
          </h2>
        </div>

        <div className="sport-cards-grid">
          {activeSports.map((sport) => (
            <SportCard
              key={sport.id}
              sport={sport}
              matches={matches}
              sections={sections}
            />
          ))}
        </div>
      </div>

      <style>{`
        .sport-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 16px;
        }
        @media (max-width: 600px) {
          .sport-cards-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}

function SportCard({ sport, matches, sections }: {
  sport: Sport;
  matches: Match[];
  sections: Section[];
}) {
  const theme = getSportTheme(sport.name);
  const sportMatches = useMemo(() => matches.filter((m) => m.sportId === sport.id), [matches, sport.id]);

  const groupLabels = useMemo(() => getGroupLabels(sportMatches), [sportMatches]);
  const teamCount = useMemo(() => {
    const ids = new Set<string>();
    const skip = new Set(['BYE', 'TBD']);
    sportMatches.forEach((m) => {
      if (!skip.has(m.teamAId)) ids.add(m.teamAId);
      if (!skip.has(m.teamBId)) ids.add(m.teamBId);
    });
    return ids.size;
  }, [sportMatches]);

  const playedCount = sportMatches.filter((m) => m.status === 'finished').length;
  const liveCount = sportMatches.filter((m) => m.status === 'live').length;
  const totalMatches = sportMatches.length;
  const toGo = totalMatches - playedCount;

  // Pick the _vector_1 variant for the silhouette
  const silhouetteVector = theme.vector;

  return (
    <Link
      href={`/sports/${sport.id}`}
      className="sport-card"
      style={{
        '--card-color': theme.color,
        background: theme.color,
        borderRadius: 'var(--radius-lg)',
        padding: 'clamp(24px, 3vw, 32px)',
        color: '#ffffff',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: 220,
        textDecoration: 'none',
        transition: 'transform 0.25s cubic-bezier(0.2,0.6,0.2,1), box-shadow 0.25s cubic-bezier(0.2,0.6,0.2,1)',
      } as React.CSSProperties}
    >
      {/* Athlete silhouette */}
      {silhouetteVector && (
        <div style={{
          position: 'absolute',
          right: -10,
          bottom: -10,
          width: '55%',
          height: '85%',
          opacity: 0.2,
          pointerEvents: 'none',
        }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={silhouetteVector}
            alt=""
            aria-hidden="true"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'bottom right',
              filter: 'brightness(0) invert(1)',
            }}
          />
        </div>
      )}

      {/* Top row: stats + LIVE badge */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
        <div className="mono" style={{
          fontSize: 10,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.8)',
          lineHeight: 1.5,
        }}>
          {teamCount > 0 && <span>{teamCount} Teams</span>}
          {teamCount > 0 && groupLabels.length > 0 && <span> · </span>}
          {groupLabels.length > 0 && (
            <span>{groupLabels.length} {groupLabels.length === 1 ? 'Group' : 'Groups'}</span>
          )}
        </div>

        {liveCount > 0 && (
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 10,
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.14em',
            background: 'rgba(255,255,255,0.2)',
            backdropFilter: 'blur(4px)',
            padding: '4px 10px',
            borderRadius: 'var(--radius-xl)',
            color: '#ffffff',
          }}>
            <span style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#ffffff',
              animation: 'pulse-dot 1.4s ease-in-out infinite',
            }} />
            Live
          </span>
        )}
      </div>

      {/* Sport name */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <h3 style={{
          fontSize: 'clamp(2.2rem, 5vw, 3.2rem)',
          fontWeight: 700,
          lineHeight: 0.95,
          letterSpacing: '-0.01em',
          textTransform: 'uppercase',
          color: '#ffffff',
          margin: '20px 0 16px',
        }}>
          {sport.name}
        </h3>
      </div>

      {/* Bottom stats + links */}
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {totalMatches > 0 && (
          <div className="mono" style={{
            fontSize: 10,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.75)',
            display: 'flex',
            gap: 16,
          }}>
            <span>{playedCount} Played</span>
            <span>{toGo} To Go</span>
          </div>
        )}
        <div style={{
          fontSize: 11,
          fontFamily: 'var(--font-heading)',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          color: 'rgba(255,255,255,0.85)',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
        }}>
          <span>Standings</span>
          <span style={{ opacity: 0.4 }}>·</span>
          <span>Bracket</span>
          <span style={{ opacity: 0.4, marginLeft: 2 }}>→</span>
        </div>
      </div>

      <style>{`
        .sport-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 32px rgba(0,0,0,0.18);
        }
      `}</style>
    </Link>
  );
}
