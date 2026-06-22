'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches } from '@/lib/firestore';
import type { Match } from '@/types';

export default function VenuesSection() {
  const { edition, editionId } = useCurrentEdition();
  const [matches, setMatches] = useState<Match[]>([]);
  const [activeVenue, setActiveVenue] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) { setMatches([]); return; }
    const unsub = subscribeMatches(editionId, setMatches);
    return () => unsub();
  }, [editionId]);

  const venues = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) {
      if (m.venue) set.add(m.venue);
    }
    return [...set].sort();
  }, [matches]);

  // Set the first venue as active by default once loaded
  useEffect(() => {
    if (venues.length > 0 && !activeVenue) {
      setActiveVenue(venues[0]);
    }
  }, [venues, activeVenue]);

  const mapQuery = useMemo(() => {
    const venueName = activeVenue || (venues.length > 0 ? venues[0] : null);
    if (!venueName) {
      return edition?.city
        ? encodeURIComponent(`${edition.city}${edition.country ? `, ${edition.country}` : ''}`)
        : '';
    }

    // Exact queries to pin the correct locations
    const VENUE_QUERIES: Record<string, string> = {
      'Centro Sportivo Ponente Ghezzi': 'Centro Sportivo Comunale Ponente Giorgio Ghezzi, Cesenatico, Italy',
      'Pala Cesenatico': 'Pala Cesenatico, Cesenatico, Italy',
      'EuroCamp Cesenatico': 'EuroCamp, Cesenatico, Italy',
    };

    const query = VENUE_QUERIES[venueName] || `${venueName}, ${edition?.city ?? 'Cesenatico'}`;
    return encodeURIComponent(query);
  }, [activeVenue, venues, edition]);

  return (
    <section className="home-section" style={{ borderBottom: '1px solid var(--neg-line)' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        {/* Simplified Header */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 40 }}>
          <div className="eyebrow">Venues</div>
          <h2 style={{
            fontSize: 'clamp(1.8rem, 4vw, 3rem)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.05,
          }}>
            Match Locations
          </h2>
        </div>

        {/* Compact body grid */}
        <div className="venues-grid-layout">
          {/* Venues List */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            borderTop: '1px solid var(--neg-line)'
          }}>
            {venues.length === 0 ? (
              <p className="mono" style={{
                fontSize: 12,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--neg-mute)',
                padding: '32px 0',
              }}>
                — Venues to be confirmed —
              </p>
            ) : (
              venues.map((v, i) => (
                <button
                  key={v}
                  onClick={() => setActiveVenue(v)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '36px 1fr auto',
                    gap: 16,
                    alignItems: 'center',
                    padding: '18px 0',
                    borderBottom: '1px solid var(--neg-line)',
                    background: 'none',
                    borderLeft: 'none',
                    borderRight: 'none',
                    borderTop: 'none',
                    width: '100%',
                    textAlign: 'left',
                    cursor: 'pointer',
                    outline: 'none',
                    transition: 'all 0.15s ease',
                  }}
                  className="venue-row-btn"
                  data-active={activeVenue === v}
                >
                  <span className="mono" style={{
                    fontSize: 11,
                    color: 'var(--neg-mute)',
                    letterSpacing: '0.08em',
                    fontVariantNumeric: 'tabular-nums',
                  }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="venue-name" style={{
                    fontSize: '0.98rem',
                    fontWeight: 600,
                    color: 'var(--neg-ink)',
                    letterSpacing: '-0.01em',
                  }}>
                    {v}
                  </span>
                  <span className="venue-indicator" style={{
                    fontSize: '0.9rem',
                    color: 'var(--neg-blue)',
                    opacity: activeVenue === v ? 1 : 0,
                    transition: 'opacity 0.15s ease',
                  }}>
                    📍
                  </span>
                </button>
              ))
            )}
          </div>

          {/* Map Frame */}
          {mapQuery && (
            <div style={{
              border: '1.5px solid var(--neg-line)',
              borderRadius: 'var(--radius-lg)',
              overflow: 'hidden',
              aspectRatio: '16 / 10',
              minHeight: 320,
              boxShadow: 'var(--shadow-sm)',
            } as React.CSSProperties}>
              <iframe
                title={`${edition?.city ?? 'Host city'} map`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                width="100%"
                height="100%"
                style={{
                  border: 0,
                  display: 'block',
                }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          )}
        </div>
      </div>

      <style>{`
        .venues-grid-layout {
          display: grid;
          grid-template-columns: 1fr 1.2fr;
          gap: 48px;
          align-items: stretch;
        }
        .venue-row-btn {
          opacity: 0.75;
        }
        .venue-row-btn:hover {
          opacity: 1;
          background: rgba(46, 49, 146, 0.02) !important;
        }
        .venue-row-btn[data-active="true"] {
          opacity: 1;
          background: rgba(46, 49, 146, 0.04) !important;
          padding-left: 8px !important;
          padding-right: 8px !important;
        }
        .venue-row-btn[data-active="true"] .venue-name {
          color: var(--neg-blue) !important;
        }
        @media (max-width: 820px) {
          .venues-grid-layout {
            grid-template-columns: 1fr;
            gap: 32px;
          }
        }
      `}</style>
    </section>
  );
}
