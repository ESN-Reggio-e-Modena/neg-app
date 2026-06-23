'use client';

import { useState } from 'react';
import { TABS, type Tab } from './sport.helpers';
import { useSportData } from './_hooks/useSportData';
import { OverviewTab } from './_components/OverviewTab';
import { GroupStandingsTab } from './_components/GroupStandingsTab';
import { BracketTab } from './_components/BracketTab';
import { RulesTab } from './_components/RulesTab';

export default function SportPageClient({ sportId }: { sportId: string }) {
  const [tab, setTab] = useState<Tab>('overview');
  const {
    edition, loading,
    matches, sectionMap, sport, sportMatches, theme,
    groupLabels, config, advancing,
    teamCount, topVenue, playedCount, liveCount, totalMatches,
  } = useSportData(sportId);

  if (loading) return <div style={{ padding: '120px 32px', textAlign: 'center', color: 'var(--neg-mute)' }}>Loading…</div>;
  if (!sport) return (
    <div style={{ padding: '120px 32px', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 16 }}>Not found</div>
      <h1 style={{ fontSize: '2rem', color: 'var(--neg-ink)' }}>Sport not found</h1>
    </div>
  );

  return (
    <>
      {/* Sport hero — sport-coloured background */}
      <section style={{ background: 'var(--neg-ink)', overflow: 'hidden' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 48px 0' }} className="sport-hero-inner">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 32, alignItems: 'flex-end' }} className="sport-hero-grid">
            <div style={{ paddingBottom: 40 }}>
              {/* Eyebrow stats */}
              {(groupLabels.length > 0 || teamCount > 0) && (
                <div className="mono" style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)', marginBottom: 16, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {groupLabels.length > 0 && <span>{groupLabels.length} {groupLabels.length === 1 ? 'Group' : 'Groups'}</span>}
                  {groupLabels.length > 0 && sport.advancing > 0 && <span>·</span>}
                  {sport.advancing > 0 && <span>Top {sport.advancing} advance</span>}
                  {teamCount > 0 && <><span>·</span><span>{teamCount} teams</span></>}
                </div>
              )}

              <h1 style={{ fontSize: 'clamp(4rem, 10vw, 8rem)', color: '#ffffff', lineHeight: 0.9, marginBottom: 40 }}>
                {sport.name}
              </h1>

              {/* Stats row */}
              <div style={{ display: 'flex', gap: 40, flexWrap: 'wrap' }}>
                {topVenue && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>Venue</span>
                    <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.95rem', color: '#ffffff', letterSpacing: '0.02em', textTransform: 'uppercase' }}>{topVenue}</span>
                  </div>
                )}
                {totalMatches > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>Played</span>
                    <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 500, color: '#ffffff', letterSpacing: '-0.02em' }}>{playedCount} / {totalMatches}</span>
                  </div>
                )}
                {liveCount > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>Live now</span>
                    <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 500, color: '#ffffff', letterSpacing: '-0.02em' }}>{liveCount}</span>
                  </div>
                )}
              </div>
            </div>

            {theme.vector && (
              <div className="sport-vector-wrap" style={{ width: 'clamp(180px, 28vw, 340px)', height: 'clamp(180px, 28vw, 340px)', flexShrink: 0, alignSelf: 'flex-end' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={theme.vector} alt="" aria-hidden="true"
                  style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'bottom' }}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Tab navigation — on white background, below the coloured hero */}
      <div style={{ borderBottom: '1px solid var(--neg-line)', background: '#ffffff' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 48px', display: 'flex', gap: 0 }} className="sport-tabs-inner">
          {TABS.map(({ id, label }) => (
            <button key={id} onClick={() => setTab(id)} style={{
              padding: '16px 20px',
              background: 'transparent', border: 'none',
              borderBottom: tab === id ? `2px solid var(--neg-ink)` : '2px solid transparent',
              marginBottom: -1,
              fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 12,
              textTransform: 'uppercase', letterSpacing: '0.08em',
              color: tab === id ? 'var(--neg-ink)' : 'var(--neg-mute)',
              cursor: 'pointer',
              transition: 'color 0.15s, border-color 0.15s',
              whiteSpace: 'nowrap',
            }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 48px 120px' }} className="sport-content">
        {tab === 'overview'  && <OverviewTab sport={sport} matches={matches} sectionMap={sectionMap} sportMatches={sportMatches} />}
        {tab === 'standings' && <GroupStandingsTab sport={sport} sportMatches={sportMatches} sectionMap={sectionMap} advancing={advancing} />}
        {tab === 'bracket'   && <BracketTab sport={sport} sportId={sportId} sportMatches={sportMatches} matches={matches} sectionMap={sectionMap} config={config} />}
        {tab === 'rules'     && <RulesTab sport={sport} edition={edition} />}
      </div>

      <style>{`
        .match-row:hover { background: var(--neg-soft) !important; }
        .form-col { display: table-cell; }
        @media (max-width: 860px) {
          .form-col { display: none !important; }
          .standings-row { cursor: pointer; }
          .standings-row:active { background: var(--neg-soft) !important; }
        }
          .sport-hero-inner { padding: 32px 24px 0 !important; }
          .sport-tabs-inner {
            padding: 0 20px !important;
            overflow-x: auto;
            scrollbar-width: none;
            -ms-overflow-style: none;
          }
          .sport-tabs-inner::-webkit-scrollbar {
            display: none;
          }
          .sport-content { padding: 32px 24px 80px !important; }
          .sport-hero-grid { grid-template-columns: 1fr !important; }
          .sport-vector-wrap { display: none !important; }
          .overview-grid { grid-template-columns: 1fr !important; }
          .bracket-grid { grid-template-columns: 1fr !important; }
          .match-row {
            grid-template-columns: 1fr !important;
            grid-template-rows: auto auto auto !important;
            gap: 12px !important;
          }
          .match-row > div:last-child { flex-direction: row !important; justify-content: flex-start !important; }
          .match-row > div:last-child > div { text-align: left !important; }
        }
        @media (max-width: 640px) {
          .rules-pdf-viewer { display: none !important; }
        }
      `}</style>
    </>
  );
}
