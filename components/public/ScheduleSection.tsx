'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import type { Match, Sport, Section, StatType, ScoreSet } from '@/types';
import { emojiToIso } from '@/lib/flags';
import { getSportTheme } from '@/lib/sportTheme';
import { setsWon } from '@/lib/scoring';
import {
  formatDayShort,
  parseDateKey,
  parseTime,
  weekdayIndex,
  WEEKDAYS_LONG,
} from './_time';

interface ScheduleEvent {
  time: string;
  sportId: string;
  sportName: string;
  sportIcon: string;
  stage: string;
  venue: string;
  teamAId: string;
  teamBId: string;
  scoreA: number;
  scoreB: number;
  status: string;
  statType?: StatType;
  sets?: ScoreSet[];
}

function computeDayLabel(events: ScheduleEvent[]): string {
  const stages = events.map((e) => e.stage);
  const hasGroup = stages.some((s) => s.toLowerCase().startsWith('group'));
  const hasSF = stages.includes('SF');
  const hasFinal = stages.some((s) => s === 'F' || s.toLowerCase() === 'final');
  const has3rd = stages.includes('3rd');
  const parts: string[] = [];
  if (hasGroup) parts.push('Group Stage');
  if (hasSF) parts.push('Semi-finals');
  if (hasFinal) parts.push('Finals');
  if (has3rd) parts.push('3rd Place');
  return parts.join(' · ') || 'Matches';
}

function SectionFlag({ section }: { section: Section | undefined }) {
  const iso = emojiToIso(section?.flagEmoji);
  if (!iso) return <span style={{ width: 20, display: 'inline-block' }} />;
  return (
    <span
      className={`fi fi-${iso} fis`}
      style={{ width: 20, height: 14, display: 'inline-block', borderRadius: 2, flexShrink: 0 }}
      aria-label={section?.country || section?.name}
    />
  );
}

export default function ScheduleSection() {
  const { editionId, edition } = useCurrentEdition();
  const [matches, setMatches] = useState<Match[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [activeSport, setActiveSport] = useState<string>('all');

  useEffect(() => {
    if (!editionId) return;
    const unsubM = subscribeMatches(editionId, setMatches);
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    return () => { unsubM(); unsubSp(); unsubSec(); setMatches([]); setSports([]); setSections([]); };
  }, [editionId]);

  const sportMap = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const scheduleByDay = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const m of matches) {
      const key = parseDateKey(m.datetime);
      const sport = sportMap.get(m.sportId);
      const evt: ScheduleEvent = {
        time: parseTime(m.datetime),
        sportId: m.sportId,
        sportName: sport?.name ?? 'Unknown sport',
        sportIcon: sport?.icon ?? '',
        stage: m.stage,
        venue: m.venue,
        teamAId: m.teamAId,
        teamBId: m.teamBId,
        scoreA: m.scoreA,
        scoreB: m.scoreB,
        status: m.status,
        statType: sport?.statType,
        sets: m.sets,
      };
      const arr = groups.get(key);
      if (arr) arr.push(evt); else groups.set(key, [evt]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, events]) => ({
        date,
        events: events.sort((a, b) => a.time.localeCompare(b.time)),
        label: computeDayLabel(events),
      }));
  }, [matches, sportMap]);

  // First day is active by default until the user picks another — derived, no effect.
  const activeDay = selectedDay ?? scheduleByDay[0]?.date ?? null;

  const activeDaySports = useMemo(() => {
    const day = scheduleByDay.find((d) => d.date === activeDay);
    if (!day) return [];
    const seen = new Set<string>();
    return day.events
      .filter((e) => { if (seen.has(e.sportId)) return false; seen.add(e.sportId); return true; })
      .map((e) => sportMap.get(e.sportId))
      .filter(Boolean) as Sport[];
  }, [scheduleByDay, activeDay, sportMap]);

  const visibleEvents = useMemo(() => {
    const day = scheduleByDay.find((d) => d.date === activeDay);
    if (!day) return [];
    return activeSport === 'all'
      ? day.events
      : day.events.filter((e) => e.sportId === activeSport);
  }, [scheduleByDay, activeDay, activeSport]);

  const eventsByTime = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const ev of visibleEvents) {
      const arr = groups.get(ev.time);
      if (arr) arr.push(ev); else groups.set(ev.time, [ev]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [visibleEvents]);

  const handleDayChange = (date: string) => {
    setSelectedDay(date);
    setActiveSport('all');
  };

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
                    {/* Time divider */}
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

                    {/* Cards grid */}
                    <div className="match-grid" style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                      gap: 10,
                    }}>
                      {events.map((ev, i) => {
                        const teamA = sectionMap.get(ev.teamAId);
                        const teamB = ev.teamBId === 'BYE' ? undefined : sectionMap.get(ev.teamBId);
                        const isBye = ev.teamBId === 'BYE';
                        const isLive = ev.status === 'live';
                        const hasScore = ev.status === 'finished' || isLive;
                        const sportColor = getSportTheme(ev.sportName).color;

                        return (
                          <div
                            key={i}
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
                      })}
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
