'use client';

import Image from 'next/image';
import { useCurrentEdition } from '@/lib/edition';
import { getSportTheme } from '@/lib/sportTheme';
import {
  formatDayShort,
  weekdayIndex,
  WEEKDAYS_LONG,
} from '@/lib/time';
import { useScheduleData } from './schedule/useScheduleData';
import { MatchCard } from './schedule/MatchCard';

export default function ScheduleSection() {
  const { edition } = useCurrentEdition();
  const {
    scheduleByDay,
    sectionMap,
    activeDaySports,
    eventsByTime,
    activeDay,
    activeSport,
    setActiveSport,
    handleDayChange,
  } = useScheduleData();

  return (
    <>
      {/* Full-bleed page header */}
      <section style={{ background: 'var(--neg-ink)', overflow: 'hidden' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '56px 48px 0' }} className="schedule-hero-inner">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 40 }} className="schedule-hero-grid">
            <div style={{ flex: 1, paddingBottom: 40 }}>
              <div className="mono" style={{
                fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.55)', marginBottom: 12,
              }}>
                NEG {edition?.city || 'Cesenatico'} {edition?.year || 2026}
              </div>
              <h1 style={{
                fontSize: 'clamp(3rem, 7vw, 6rem)',
                fontWeight: 700,
                lineHeight: 0.92,
                letterSpacing: '-0.02em',
                textTransform: 'uppercase',
                color: '#ffffff',
                margin: '0 0 20px',
              }}>
                Schedule
              </h1>
              <p style={{
                color: 'rgba(255,255,255,0.55)',
                fontSize: '0.9rem',
                lineHeight: 1.65,
                maxWidth: 480,
                margin: 0,
              }}>
                Every match, every slot, across all venues. Live and finished matches update on this page; tomorrow&apos;s slots will fill in as group stages resolve.
              </p>
            </div>
            {edition?.coverImageUrl && (
              <div className="schedule-hero-vector" style={{
                width: 'clamp(220px, 28vw, 400px)',
                height: 'clamp(160px, 20vw, 280px)',
                flexShrink: 0,
                position: 'relative',
              }}>
                <Image
                  src={edition.coverImageUrl}
                  alt={`${edition?.city || 'Host city'} illustration`}
                  fill
                  priority
                  style={{ objectFit: 'contain', objectPosition: 'center' }}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="home-section" style={{ borderBottom: '1px solid var(--neg-line)', paddingTop: 72 }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>

        {scheduleByDay.length === 0 ? (
          <p className="mono" style={{
            fontSize: 12,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--neg-mute)',
            paddingTop: 48,
            borderTop: '1px solid var(--neg-line)',
          }}>
            — Schedule to be announced —
          </p>
        ) : (
          <>
            {/* Day tabs */}
            <div className="day-tabs-scroll" style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${scheduleByDay.length}, 1fr)`,
              gap: 10,
              marginBottom: 28,
            }}>
              {scheduleByDay.map((day) => {
                const isActive = day.date === activeDay;
                const wdIdx = weekdayIndex(day.date);
                return (
                  <button
                    key={day.date}
                    onClick={() => handleDayChange(day.date)}
                    className="day-tab"
                    style={{
                      padding: '20px 24px',
                      borderRadius: 'var(--radius-md)',
                      border: `1.5px solid ${isActive ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                      background: isActive ? 'var(--neg-ink)' : 'var(--neg-paper)',
                      color: isActive ? 'var(--neg-paper)' : 'var(--neg-ink)',
                      cursor: 'pointer',
                      textAlign: 'center',
                      transition: 'background 0.15s, border-color 0.15s, color 0.15s',
                      width: '100%',
                    }}
                  >
                    <div style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.2em',
                      textTransform: 'uppercase',
                      opacity: isActive ? 0.65 : 0.45,
                      marginBottom: 5,
                    }}>
                      {formatDayShort(day.date)}
                    </div>
                    <div style={{
                      fontFamily: 'var(--font-heading)',
                      fontSize: 20,
                      fontWeight: 700,
                      letterSpacing: '-0.01em',
                      lineHeight: 1,
                      textTransform: 'uppercase',
                      marginBottom: 7,
                    }}>
                      {WEEKDAYS_LONG[wdIdx]}
                    </div>
                    <div style={{
                      fontSize: 11,
                      fontFamily: 'var(--font-body)',
                      opacity: isActive ? 0.65 : 0.45,
                      lineHeight: 1.3,
                    }}>
                      {day.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Sport filter pills */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 40 }}>
              <button
                onClick={() => setActiveSport('all')}
                className="sport-pill"
                style={{
                  padding: '7px 18px',
                  borderRadius: 'var(--radius-xl)',
                  border: `1.5px solid ${activeSport === 'all' ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                  background: activeSport === 'all' ? 'var(--neg-ink)' : 'transparent',
                  color: activeSport === 'all' ? 'var(--neg-paper)' : 'var(--neg-mute)',
                  fontFamily: 'var(--font-heading)',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                All Sports
              </button>
              {activeDaySports.map((sport) => {
                const color = getSportTheme(sport.name).color;
                const isActive = activeSport === sport.id;
                return (
                  <button
                    key={sport.id}
                    onClick={() => setActiveSport(sport.id)}
                    className="sport-pill"
                    style={{
                      padding: '7px 18px',
                      borderRadius: 'var(--radius-xl)',
                      border: `1.5px solid ${isActive ? color : 'var(--neg-line)'}`,
                      background: isActive ? color : 'transparent',
                      color: isActive ? '#fff' : 'var(--neg-mute)',
                      fontFamily: 'var(--font-heading)',
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {sport.icon && <span style={{ fontSize: 13 }}>{sport.icon}</span>}
                    {sport.name}
                  </button>
                );
              })}
            </div>

            {/* Match list grouped by time */}
            {eventsByTime.length === 0 ? (
              <p className="mono" style={{
                fontSize: 12,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--neg-mute)',
                paddingTop: 32,
                borderTop: '1px solid var(--neg-line)',
              }}>
                — No matches for this selection —
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {eventsByTime.map(([time, events]) => (
                  <div key={time} style={{ marginBottom: 36 }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 16,
                      borderTop: '1px solid var(--neg-line)',
                      paddingTop: 20,
                      marginBottom: 14,
                    }}>
                      <span style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: 26,
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        color: 'var(--neg-ink)',
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                      }}>
                        {time || '—:—'}
                      </span>
                    </div>
                    <div className="match-grid" style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                      gap: 10,
                    }}>
                      {events.map((ev, i) => (
                        <MatchCard
                          key={i}
                          ev={ev}
                          index={i}
                          teamA={sectionMap.get(ev.teamAId)}
                          teamB={ev.teamBId === 'BYE' ? undefined : sectionMap.get(ev.teamBId)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <style>{`
        @media (max-width: 860px) {
          .schedule-hero-inner { padding: 32px 24px 0 !important; }
          .schedule-hero-grid { flex-direction: column !important; }
          .schedule-hero-vector { display: none !important; }
        }
        @media (max-width: 600px) {
          .match-grid {
            grid-template-columns: 1fr !important;
          }
          .day-tabs-scroll {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .day-tab {
            padding: 14px 12px !important;
          }
        }
        .day-tabs-scroll { scrollbar-width: none; }
        .day-tabs-scroll::-webkit-scrollbar { display: none; }
        .day-tab:hover { border-color: var(--neg-ink) !important; }
        .sport-pill:hover { opacity: 0.85; }
      `}</style>
    </section>
    </>
  );
}
