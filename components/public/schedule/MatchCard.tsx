'use client';

import { getSportTheme } from '@/lib/sportTheme';
import { setsWon } from '@/lib/scoring';
import type { Section } from '@/types';
import type { ScheduleEvent } from './helpers';
import { SectionFlag } from './SectionFlag';

interface MatchCardProps {
  ev: ScheduleEvent;
  index: number;
  teamA: Section | undefined;
  teamB: Section | undefined;
}

export function MatchCard({ ev, index, teamA, teamB }: MatchCardProps) {
  const isBye = ev.teamBId === 'BYE';
  const isLive = ev.status === 'live';
  const hasScore = ev.status === 'finished' || isLive;
  const sportColor = getSportTheme(ev.sportName).color;

  return (
    <div
      key={index}
      style={{
        background: 'var(--neg-paper)',
        border: '1.5px solid var(--neg-line)',
        borderRadius: 'var(--radius-md)',
        padding: '14px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* Sport label + stage + venue */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{
            fontFamily: 'var(--font-heading)',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: sportColor,
          }}>
            {ev.sportName}
          </span>
          {ev.sportIcon && (
            <span style={{ fontSize: 11, opacity: 0.45 }}>{ev.sportIcon}</span>
          )}
          {isLive && (
            <span className="badge-live" style={{ fontSize: 9, padding: '2px 6px' }}>Live</span>
          )}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            {ev.stage || '—'}
          </div>
          {ev.venue && (
            <div style={{ fontSize: 10, color: 'var(--neg-mute)', marginTop: 1 }}>{ev.venue}</div>
          )}
        </div>
      </div>

      {/* Teams + score */}
      {isBye ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SectionFlag section={teamA} />
          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--neg-ink)' }}>
            {teamA?.name ?? 'TBD'}
          </span>
          <span className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.12em' }}>— BYE</span>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: 10,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <SectionFlag section={teamA} />
            <span style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--neg-ink)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {teamA?.name ?? 'TBD'}
            </span>
          </div>
          <div style={{ textAlign: 'center', minWidth: 52 }}>
            {hasScore ? (
              <span className="mono" style={{
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--neg-ink)',
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
              }}>
                {(() => {
                  if (ev.statType === 'sets' && ev.sets?.length) {
                    const sw = setsWon(ev.sets);
                    return <>{sw.a}<span style={{ opacity: 0.3, margin: '0 4px' }}>–</span>{sw.b}</>;
                  }
                  return <>{ev.scoreA}<span style={{ opacity: 0.3, margin: '0 4px' }}>–</span>{ev.scoreB}</>;
                })()}
              </span>
            ) : (
              <span className="mono" style={{ fontSize: 10, color: 'var(--neg-mute)', letterSpacing: '0.16em' }}>vs</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, justifyContent: 'flex-end' }}>
            <span style={{
              fontSize: '0.85rem',
              fontWeight: 600,
              color: 'var(--neg-ink)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              textAlign: 'right',
            }}>
              {teamB?.name ?? 'TBD'}
            </span>
            <SectionFlag section={teamB} />
          </div>
        </div>
      )}
    </div>
  );
}
