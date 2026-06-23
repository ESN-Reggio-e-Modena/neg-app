'use client';
import { computeGroupStandings, getGroupLabels, sportConfigOf } from '@/lib/scoring';
import type { Match, Sport, Section } from '@/types';
import { Flag } from './Flag';
import { MatchRow } from './MatchRow';
import { getRecentForm } from '../sport.helpers';

export function OverviewTab({ sport, matches, sectionMap, sportMatches }: {
  sport: Sport; matches: Match[]; sectionMap: Map<string, Section>; sportMatches: Match[];
}) {
  const upcoming = sportMatches.filter((m) => m.status === 'upcoming');
  const finished = sportMatches.filter((m) => m.status === 'finished');
  const live     = sportMatches.filter((m) => m.status === 'live');
  const nextMatch = upcoming[0];
  const lastMatch = finished[finished.length - 1];
  const liveMatch = live[0];
  const displayMatch = liveMatch ?? nextMatch;
  const config = sportConfigOf(sport);

  const groupLabels = getGroupLabels(sportMatches);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }} className="overview-grid">
      {/* Next / Live match */}
      <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
        <div className="eyebrow" style={{ color: 'var(--neg-mute)', marginBottom: 16 }}>
          {liveMatch ? 'Live now' : nextMatch ? 'Next match' : 'No upcoming matches'}
        </div>
        {displayMatch ? (
          <MatchRow match={displayMatch} sectionMap={sectionMap} statType={config.statType} />
        ) : (
          <p style={{ color: 'var(--neg-mute)', fontSize: '0.9rem' }}>All matches completed.</p>
        )}
      </div>

      {/* Last result */}
      <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
        <div className="eyebrow" style={{ color: 'var(--neg-mute)', marginBottom: 16 }}>Last result</div>
        {lastMatch ? (
          <MatchRow match={lastMatch} sectionMap={sectionMap} statType={config.statType} />
        ) : (
          <p style={{ color: 'var(--neg-mute)', fontSize: '0.9rem' }}>No results yet.</p>
        )}
      </div>

      {/* Group leaders */}
      {groupLabels.length > 0 && (
        <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', padding: 24, gridColumn: '1 / -1' }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)', marginBottom: 16 }}>Group leaders</div>
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
            {groupLabels.map((label) => {
              const rows = computeGroupStandings(sportMatches, label, config);
              const leader = rows[0];
              const section = leader ? sectionMap.get(leader.sectionId) : undefined;
              return (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 160 }}>
                  <span className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--neg-mute)' }}>{label}</span>
                  {section ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Flag section={section} size="md" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--neg-ink)' }}>{section.name}</div>
                        {leader && (
                          <div className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.1em' }}>
                            {leader.points} pts · {leader.played} played
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span style={{ color: 'var(--neg-mute)', fontSize: '0.9rem' }}>No matches yet</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', padding: 24, gridColumn: groupLabels.length > 0 ? 'auto' : '1 / -1' }}>
        <div className="eyebrow" style={{ color: 'var(--neg-mute)', marginBottom: 16 }}>Stats</div>
        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
          {[
            { label: 'Total matches',  value: sportMatches.length },
            { label: 'Played',         value: finished.length },
            { label: 'Upcoming',       value: upcoming.length },
            { label: 'Live',           value: live.length },
          ].map(({ label, value }) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--neg-mute)' }}>{label}</span>
              <span className="mono" style={{ fontSize: '1.5rem', fontWeight: 500, color: 'var(--neg-ink)', letterSpacing: '-0.02em' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* All matches — inlined */}
      {sportMatches.length > 0 && (
        <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', gridColumn: '1 / -1' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--neg-line)' }}>
            <span className="eyebrow" style={{ color: 'var(--neg-mute)' }}>All Matches</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 48, padding: '24px 20px' }}>
            {[
              { label: 'Live',     list: live },
              { label: 'Upcoming', list: upcoming },
              { label: 'Finished', list: finished },
            ].filter(({ list }) => list.length > 0).map(({ label, list }) => (
              <section key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--neg-line)', paddingBottom: 10, marginBottom: 0 }}>
                  <h2 className="eyebrow" style={{ fontSize: 12 }}>{label}</h2>
                  <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--neg-mute)', fontVariantNumeric: 'tabular-nums' }}>
                    {String(list.length).padStart(2, '0')} {list.length === 1 ? 'match' : 'matches'}
                  </span>
                </div>
                <div style={{ borderTop: '1px solid var(--neg-line)' }}>
                  {list.map((m) => <MatchRow key={m.id} match={m} sectionMap={sectionMap} statType={config.statType} />)}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
