'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import type { Model } from 'react-tournament-bracket';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import { computeGroupStandings, getGroupLabels, stageType, pointsFor, sportConfigOf, matchOutcome, groupColumns, groupDiffAndFor } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import { getSportTheme } from '@/lib/sportTheme';
import { emojiToIso } from '@/lib/flags';
import { MONTHS_SHORT } from '@/components/public/_time';
import type { Match, Sport, Section } from '@/types';

type Game = Model.Game;
const Bracket = dynamic(() => import('react-tournament-bracket').then((m) => m.Bracket), { ssr: false });

type Tab = 'overview' | 'standings' | 'bracket' | 'rules';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview',  label: 'Overview' },
  { id: 'standings', label: 'Group Standings' },
  { id: 'bracket',   label: 'Bracket' },
  { id: 'rules',     label: 'Rules' },
];

// Maps sport name keywords → PDF filename in /public/rules/
function getSportRulesPdf(sportName: string): string {
  const n = sportName.toLowerCase();
  if (n.includes('futsal') || n.includes('football') || n.includes('soccer')) {
    return '/rules/IEG 2026 Futsal Tournament Rules.pdf';
  }
  if (n.includes('basket')) {
    return '/rules/IEG 2026 3x3 Basketball Tournament Rules.pdf';
  }
  if (n.includes('volley')) {
    return '/rules/IEG 2026 Volleyball Tournament Rules.pdf';
  }
  // Fallback to general rulebook
  return '/rules/IEG 2026 Sports RULEBOOK.pdf';
}

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmtTime(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return '';
  const month = MONTHS_SHORT[Number(m[2]) - 1].toUpperCase();
  const day   = String(Number(m[3])).padStart(2, '0');
  const hhmm  = m[4] && m[5] ? ` · ${m[4]}:${m[5]}` : '';
  return `${day} ${month}${hhmm}`;
}

function Flag({ section, size = 'md' }: { section: Section | undefined; size?: 'md' | 'lg' }) {
  const iso = emojiToIso(section?.flagEmoji);
  const cls = size === 'lg' ? 'flag flag--xl' : 'flag flag--lg';
  if (!section) return <span className={`${cls} flag-empty`} aria-hidden="true" />;
  return iso
    ? <span className={`fi fi-${iso} fis ${cls}`} aria-label={section.country || section.name} />
    : <span className={`${cls} flag-empty`} aria-hidden="true" />;
}

function buildBracket(sportId: string, matches: Match[], sectionMap: Map<string, Section>, statType: StatType): Game | null {
  const sm = matches.filter((m) => m.sportId === sportId);
  const final = sm.find((m) => stageType(m.stage) === 'F');
  const semis = sm.filter((m) => stageType(m.stage) === 'SF');
  if (!final && semis.length === 0) return null;

  function toGame(m: Match | undefined, id: string, name: string, src: Game[]): Game {
    const a = m ? sectionMap.get(m.teamAId) : null;
    const b = m ? sectionMap.get(m.teamBId) : null;
    const outcome = m && m.status !== 'upcoming' ? matchOutcome(m, statType) : null;
    return {
      id, name,
      scheduled: m?.datetime ? new Date(m.datetime).getTime() : Date.now(),
      court: { name: m?.venue ?? '', venue: { name: '' } },
      sides: {
        home: {
          team: a ? { id: m!.teamAId, name: a.name } : undefined,
          score: outcome ? { score: outcome.aDisplay } : undefined,
          seed: src[0] ? { displayName: name, rank: 1, sourceGame: src[0], sourcePool: {} } : undefined,
        },
        visitor: {
          team: b ? { id: m!.teamBId, name: b.name } : undefined,
          score: outcome ? { score: outcome.bDisplay } : undefined,
          seed: src[1] ? { displayName: name, rank: 1, sourceGame: src[1], sourcePool: {} } : undefined,
        },
      },
    } as Game;
  }

  const sf1 = toGame(semis[0], `${sportId}-sf1`, 'Semi-final 1', []);
  const sf2 = toGame(semis[1], `${sportId}-sf2`, 'Semi-final 2', []);
  return toGame(final, `${sportId}-final`, 'Final', [sf1, sf2]);
}

function buildPodium(sportId: string, matches: Match[], statType: StatType) {
  const sm = matches.filter((m) => m.sportId === sportId);
  const f  = sm.find((m) => stageType(m.stage) === 'F' && m.status === 'finished');
  if (!f || f.teamAId === 'BYE' || f.teamBId === 'BYE') return [];
  const fOutcome = matchOutcome(f, statType);
  if (!fOutcome.decided) return [];
  const winner   = fOutcome.aWon ? f.teamAId : f.teamBId;
  const runnerUp = fOutcome.aWon ? f.teamBId : f.teamAId;
  const podium = [
    { sectionId: winner,   placement: 1, points: pointsFor(1) },
    { sectionId: runnerUp, placement: 2, points: pointsFor(2) },
  ];
  const third = sm.find((m) => stageType(m.stage) === '3rd' && m.status === 'finished');
  if (third && third.teamAId !== 'BYE' && third.teamBId !== 'BYE') {
    const tOutcome = matchOutcome(third, statType);
    if (tOutcome.decided) {
      podium.push({ sectionId: tOutcome.aWon ? third.teamAId : third.teamBId, placement: 3, points: pointsFor(3) });
    }
  }
  return podium;
}

// ─── Tab panels ───────────────────────────────────────────────────────────────

function MatchRow({ match, sectionMap, statType = 'goals' }: { match: Match; sectionMap: Map<string, Section>; statType?: StatType }) {
  const a = sectionMap.get(match.teamAId);
  const b = sectionMap.get(match.teamBId);
  const isBye  = match.teamBId === 'BYE';
  const isLive = match.status === 'live';
  const outcome = match.status !== 'upcoming' && !isBye ? matchOutcome(match, statType) : null;

  return (
    <div className="match-row" style={{
      display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 24,
      alignItems: 'center', padding: '22px 20px',
      borderBottom: '1px solid var(--ieg-line)',
      borderLeft: isLive ? '3px solid var(--ieg-pink)' : '3px solid transparent',
      background: 'var(--ieg-paper)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <Flag section={a} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--ieg-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a?.name ?? 'TBD'}</div>
          <div className="mono" style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ieg-mute)', marginTop: 3 }}>
            {[match.stage, match.venue, fmtTime(match.datetime)].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 110 }}>
        {isBye ? (
          <span className="mono" style={{ fontSize: 11, letterSpacing: '0.2em', color: 'var(--ieg-mute)' }}>— BYE —</span>
        ) : match.status === 'upcoming' ? (
          <span className="mono" style={{ fontSize: 11, letterSpacing: '0.2em', color: 'var(--ieg-mute)' }}>vs</span>
        ) : outcome ? (
          <span className="mono" style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.1rem)', fontWeight: 500, color: 'var(--ieg-ink)', letterSpacing: '-0.04em', lineHeight: 1 }}>
            {outcome.aDisplay}<span style={{ opacity: 0.3, margin: '0 8px' }}>—</span>{outcome.bDisplay}
          </span>
        ) : null}
        {isLive && <span className="badge-live" style={{ fontSize: 9, padding: '2px 7px' }}>Live</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flexDirection: 'row-reverse' }}>
        <Flag section={isBye ? undefined : b} />
        <div style={{ minWidth: 0, textAlign: 'right' }}>
          <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--ieg-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isBye ? '—' : b?.name ?? 'TBD'}</div>
        </div>
      </div>
    </div>
  );
}

function OverviewTab({ sport, matches, sectionMap, sportMatches }: {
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
      <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
        <div className="eyebrow" style={{ color: 'var(--ieg-mute)', marginBottom: 16 }}>
          {liveMatch ? 'Live now' : nextMatch ? 'Next match' : 'No upcoming matches'}
        </div>
        {displayMatch ? (
          <MatchRow match={displayMatch} sectionMap={sectionMap} statType={config.statType} />
        ) : (
          <p style={{ color: 'var(--ieg-mute)', fontSize: '0.9rem' }}>All matches completed.</p>
        )}
      </div>

      {/* Last result */}
      <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: 24 }}>
        <div className="eyebrow" style={{ color: 'var(--ieg-mute)', marginBottom: 16 }}>Last result</div>
        {lastMatch ? (
          <MatchRow match={lastMatch} sectionMap={sectionMap} statType={config.statType} />
        ) : (
          <p style={{ color: 'var(--ieg-mute)', fontSize: '0.9rem' }}>No results yet.</p>
        )}
      </div>

      {/* Group leaders */}
      {groupLabels.length > 0 && (
        <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: 24, gridColumn: '1 / -1' }}>
          <div className="eyebrow" style={{ color: 'var(--ieg-mute)', marginBottom: 16 }}>Group leaders</div>
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
            {groupLabels.map((label) => {
              const rows = computeGroupStandings(sportMatches, label, config);
              const leader = rows[0];
              const section = leader ? sectionMap.get(leader.sectionId) : undefined;
              return (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 160 }}>
                  <span className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ieg-mute)' }}>{label}</span>
                  {section ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Flag section={section} size="md" />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--ieg-ink)' }}>{section.name}</div>
                        {leader && (
                          <div className="mono" style={{ fontSize: 10, color: 'var(--ieg-mute)', letterSpacing: '0.1em' }}>
                            {leader.points} pts · {leader.played} played
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span style={{ color: 'var(--ieg-mute)', fontSize: '0.9rem' }}>No matches yet</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Stats */}
      <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: 24, gridColumn: groupLabels.length > 0 ? 'auto' : '1 / -1' }}>
        <div className="eyebrow" style={{ color: 'var(--ieg-mute)', marginBottom: 16 }}>Stats</div>
        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
          {[
            { label: 'Total matches',  value: sportMatches.length },
            { label: 'Played',         value: finished.length },
            { label: 'Upcoming',       value: upcoming.length },
            { label: 'Live',           value: live.length },
          ].map(({ label, value }) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="mono" style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ieg-mute)' }}>{label}</span>
              <span className="mono" style={{ fontSize: '1.5rem', fontWeight: 500, color: 'var(--ieg-ink)', letterSpacing: '-0.02em' }}>{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* All matches — inlined */}
      {sportMatches.length > 0 && (
        <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', gridColumn: '1 / -1' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--ieg-line)' }}>
            <span className="eyebrow" style={{ color: 'var(--ieg-mute)' }}>All Matches</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 48, padding: '24px 20px' }}>
            {[
              { label: 'Live',     list: live },
              { label: 'Upcoming', list: upcoming },
              { label: 'Finished', list: finished },
            ].filter(({ list }) => list.length > 0).map(({ label, list }) => (
              <section key={label}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--ieg-line)', paddingBottom: 10, marginBottom: 0 }}>
                  <h2 className="eyebrow" style={{ fontSize: 12 }}>{label}</h2>
                  <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>
                    {String(list.length).padStart(2, '0')} {list.length === 1 ? 'match' : 'matches'}
                  </span>
                </div>
                <div style={{ borderTop: '1px solid var(--ieg-line)' }}>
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

function getRecentForm(matches: Match[], sectionId: string, group: string, statType: StatType, n = 5): ('W' | 'D' | 'L')[] {
  return matches
    .filter((m) =>
      stageType(m.stage) === 'group' &&
      m.stage.trim() === group &&
      m.status === 'finished' &&
      (m.teamAId === sectionId || m.teamBId === sectionId) &&
      m.teamAId !== 'BYE' && m.teamBId !== 'BYE'
    )
    .sort((a, b) => a.datetime.localeCompare(b.datetime))
    .slice(-n)
    .map((m) => {
      const isA = m.teamAId === sectionId;
      const outcome = matchOutcome(m, statType);
      const won  = isA ? outcome.aWon : outcome.bWon;
      const lost = isA ? outcome.bWon : outcome.aWon;
      return won ? 'W' : lost ? 'L' : 'D';
    });
}

function FormSquares({ form }: { form: ('W' | 'D' | 'L')[] }) {
  if (form.length === 0) return <span style={{ color: 'var(--ieg-mute)', fontSize: '0.75rem' }}>—</span>;
  const colors = { W: '#22c55e', D: '#9ca3af', L: '#ef4444' };
  const labels = { W: 'Win', D: 'Draw', L: 'Loss' };
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'center', justifyContent: 'center' }}>
      {form.map((r, i) => (
        <span key={i} title={labels[r]} style={{
          display: 'inline-block', width: 9, height: 9,
          borderRadius: 2, background: colors[r],
          flexShrink: 0,
        }} />
      ))}
    </div>
  );
}

function GroupStandingsTab({ sport, sportMatches, sectionMap }: { sport: Sport; sportMatches: Match[]; sectionMap: Map<string, Section> }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setExpanded((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const config = sportConfigOf(sport);
  const cols = groupColumns(config.statType);
  const groupLabels = getGroupLabels(sportMatches);
  const advance = groupLabels.length > 0 ? Math.max(1, Math.round(sport.advancing / groupLabels.length)) : 0;

  if (groupLabels.length === 0) {
    return <Empty title="No group stage" body="Group standings will appear once groups are defined." />;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ieg-mute)' }}>
          Top {advance} per group advance
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: groupLabels.length > 1 ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 20 }}>
        {groupLabels.map((label) => {
          const rows = computeGroupStandings(sportMatches, label, config);
          return (
            <div key={label} style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--ieg-line)', fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ieg-ink)' }}>
                {label}
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.87rem' }}>
                <thead>
                  <tr>
                    <th style={{ width: 28 }}>#</th>
                    <th style={{ textAlign: 'left' }}>Section</th>
                    <th className="form-col" style={{ textAlign: 'center', width: 72 }}>Form</th>
                    <th style={{ textAlign: 'right', width: 36 }}>P</th>
                    <th style={{ textAlign: 'right', width: 50 }}>{cols.diffLabel}</th>
                    <th style={{ textAlign: 'right', width: 36 }}>{cols.forLabel}</th>
                    <th style={{ textAlign: 'right', width: 40 }}>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--ieg-mute)', fontSize: '0.82rem' }}>No matches played yet.</td></tr>
                  ) : rows.map((row, i) => {
                    const section   = sectionMap.get(row.sectionId);
                    const advancing = i < advance;
                    const { diff, forValue } = groupDiffAndFor(row, config.statType);
                    const isOpen    = expanded.has(row.sectionId);
                    const form      = getRecentForm(sportMatches, row.sectionId, label, config.statType);
                    return (
                      <Fragment key={row.sectionId}>
                        <tr
                          className="standings-row"
                          onClick={() => toggle(row.sectionId)}
                          style={{ borderTop: '1px solid var(--ieg-line)', background: advancing ? 'rgba(0,174,239,0.05)' : undefined }}
                        >
                          <td className="mono" style={{ padding: '10px 12px', color: advancing ? 'var(--ieg-indigo)' : 'var(--ieg-mute)', fontWeight: advancing ? 600 : 500, fontVariantNumeric: 'tabular-nums' }}>{i + 1}</td>
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <Flag section={section} size="md" />
                              <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{section?.name ?? '—'}</span>
                              {isOpen && <FormSquares form={form} />}
                            </div>
                          </td>
                          <td className="form-col" style={{ padding: '10px 8px', textAlign: 'center' }}>
                            <FormSquares form={form} />
                          </td>
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>{row.played}</td>
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>{diff > 0 ? `+${diff}` : diff}</td>
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>{forValue}</td>
                          <td className="mono" style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: advancing ? 'var(--ieg-ink)' : 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>{row.points}</td>
                        </tr>
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      <div className="mono" style={{
        marginTop: 16,
        fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase',
        color: 'var(--ieg-mute)', lineHeight: 1.8,
      }}>
        {cols.footer}
      </div>
    </div>
  );
}

function BracketTab({ sport, sportId, sportMatches, matches, sectionMap }: {
  sport: Sport; sportId: string; sportMatches: Match[]; matches: Match[]; sectionMap: Map<string, Section>;
}) {
  const config = sportConfigOf(sport);
  const podium = buildPodium(sportId, matches, config.statType);
  const bracketGame = buildBracket(sportId, matches, sectionMap, config.statType);
  const thirdMatch = sportMatches.find((m) => stageType(m.stage) === '3rd');
  const medal = (p: number) => p === 1 ? '🥇' : p === 2 ? '🥈' : '🥉';
  const medalLabel = (p: number) => p === 1 ? 'Gold' : p === 2 ? 'Silver' : 'Bronze';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      {podium.length > 0 && (
        <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: 28 }}>
          <div className="eyebrow" style={{ color: 'var(--ieg-mute)', marginBottom: 20 }}>Podium</div>
          <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
            {podium.map((row) => {
              const section = sectionMap.get(row.sectionId);
              return (
                <div key={row.sectionId} style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 200px' }}>
                  <span style={{ fontSize: '2.2rem', lineHeight: 1 }}>{medal(row.placement)}</span>
                  <div>
                    <div className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ieg-mute)', marginBottom: 4 }}>
                      {medalLabel(row.placement)} · {row.points} pts
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--ieg-ink)' }}>{section?.name ?? '—'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {bracketGame ? (
        <div style={{ display: 'grid', gridTemplateColumns: thirdMatch ? 'minmax(0, 1fr) minmax(220px, 280px)' : '1fr', gap: 20 }} className="bracket-grid">
          <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: '28px 16px', overflowX: 'auto' }}>
            <Bracket game={bracketGame} gameDimensions={{ height: 80, width: 220 }} svgPadding={20} roundSeparatorWidth={48} />
          </div>
          {thirdMatch && (
            <div style={{ border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)', padding: '20px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="eyebrow" style={{ color: 'var(--ieg-mute)' }}>3rd-place playoff</div>
              {(() => {
                const thirdOutcome = thirdMatch.status !== 'upcoming' ? matchOutcome(thirdMatch, config.statType) : null;
                return [
                  { section: sectionMap.get(thirdMatch.teamAId), display: thirdOutcome?.aDisplay },
                  { section: sectionMap.get(thirdMatch.teamBId), display: thirdOutcome?.bDisplay },
                ].map(({ section, display }, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Flag section={section} />
                    <span style={{ flex: 1, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{section?.name ?? 'TBD'}</span>
                    {display !== undefined && <span className="mono" style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{display}</span>}
                  </div>
                ));
              })()}
              {thirdMatch.status === 'live' && <span className="badge-live" style={{ fontSize: 9, padding: '2px 7px', alignSelf: 'flex-start' }}>Live</span>}
            </div>
          )}
        </div>
      ) : (
        <Empty title="Bracket not ready" body="The bracket will appear once semi-finals and final are scheduled." />
      )}
    </div>
  );
}

function AllMatchesTab({ sport, sportMatches, sectionMap }: { sport: Sport; sportMatches: Match[]; sectionMap: Map<string, Section> }) {
  const statType = sportConfigOf(sport).statType;
  const live     = sportMatches.filter((m) => m.status === 'live');
  const upcoming = sportMatches.filter((m) => m.status === 'upcoming');
  const finished = sportMatches.filter((m) => m.status === 'finished');

  if (sportMatches.length === 0) {
    return <Empty title="No matches scheduled yet" body="Check back once the organisers publish the schedule." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
      {[
        { label: 'Live',     list: live },
        { label: 'Upcoming', list: upcoming },
        { label: 'Finished', list: finished },
      ].filter(({ list }) => list.length > 0).map(({ label, list }) => (
        <section key={label}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--ieg-line)', paddingBottom: 10, marginBottom: 0 }}>
            <h2 className="eyebrow" style={{ fontSize: 12 }}>{label}</h2>
            <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ieg-mute)', fontVariantNumeric: 'tabular-nums' }}>
              {String(list.length).padStart(2, '0')} {list.length === 1 ? 'match' : 'matches'}
            </span>
          </div>
          <div style={{ borderTop: '1px solid var(--ieg-line)' }}>
            {list.map((m) => <MatchRow key={m.id} match={m} sectionMap={sectionMap} statType={statType} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ padding: '72px 0', borderTop: '1px solid var(--ieg-line)', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 14 }}>No data</div>
      <h2 style={{ fontSize: '1.4rem', margin: '0 0 10px' }}>{title}</h2>
      <p style={{ color: 'var(--ieg-mute)', maxWidth: 420, margin: '0 auto', fontSize: '0.92rem' }}>{body}</p>
    </div>
  );
}

function RulesTab({ sport }: { sport: Sport }) {
  const pdfUrl = getSportRulesPdf(sport.name);
  const fileName = pdfUrl.split('/').pop()!;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header card */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 16,
        border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)',
        padding: '20px 24px',
        background: 'var(--ieg-paper)',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div className="eyebrow" style={{ color: 'var(--ieg-mute)' }}>Official document</div>
          <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--ieg-ink)' }}>{fileName}</div>
        </div>
        <a
          href={pdfUrl}
          download
          id={`rules-download-${sport.id}`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 20px',
            background: 'var(--ieg-ink)', color: '#fff',
            borderRadius: 6, textDecoration: 'none',
            fontFamily: 'var(--font-heading)', fontWeight: 700,
            fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em',
            transition: 'opacity 0.15s',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download PDF
        </a>
      </div>

      {/* PDF viewer — hidden on mobile */}
      <div className="rules-pdf-viewer" style={{
        border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)',
        overflow: 'hidden', background: '#f5f5f5',
      }}>
        <iframe
          src={`${pdfUrl}#toolbar=1&navpanes=0&scrollbar=1`}
          title={`${sport.name} Rules`}
          width="100%"
          style={{ display: 'block', height: 'clamp(500px, 75vh, 900px)', border: 'none' }}
        />
      </div>

      {/* Also link general rulebook if this isn't already the general one */}
      {!pdfUrl.includes('RULEBOOK') && (
        <div style={{
          border: '1px solid var(--ieg-line)', borderRadius: 'var(--radius-lg)',
          padding: '16px 24px', background: 'var(--ieg-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 12,
        }}>
          <div style={{ fontSize: '0.88rem', color: 'var(--ieg-mute)' }}>
            Also available: <strong style={{ color: 'var(--ieg-ink)' }}>IEG 2026 Sports Rulebook</strong> — general rules for all sports.
          </div>
          <a
            href="/rules/IEG 2026 Sports RULEBOOK.pdf"
            download
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '7px 14px',
              border: '1px solid var(--ieg-line)', borderRadius: 5,
              color: 'var(--ieg-ink)', textDecoration: 'none',
              fontFamily: 'var(--font-heading)', fontWeight: 700,
              fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em',
              background: '#fff',
              transition: 'background 0.15s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--ieg-soft)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Download Rulebook
          </a>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SportPage() {
  const params   = useParams<{ sportId: string }>();
  const sportId  = params.sportId;
  const { editionId, loading } = useCurrentEdition();

  const [matches,  setMatches]  = useState<Match[]>([]);
  const [sports,   setSports]   = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [tab, setTab] = useState<Tab>('overview');

  useEffect(() => {
    if (!editionId) { setMatches([]); setSports([]); setSections([]); return; }
    const u1 = subscribeMatches(editionId, setMatches);
    const u2 = subscribeSports(editionId, setSports);
    const u3 = subscribeSections(editionId, setSections);
    return () => { u1(); u2(); u3(); };
  }, [editionId]);

  const sectionMap   = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);
  const sport        = sports.find((s) => s.id === sportId);
  const sportMatches = useMemo(() => matches.filter((m) => m.sportId === sportId), [matches, sportId]);
  const theme        = sport ? getSportTheme(sport.name) : { color: '#545454', cssVar: 'var(--ieg-mute)', vector: '' };

  // Computed hero stats
  const groupLabels = useMemo(() => getGroupLabels(sportMatches), [sportMatches]);
  const advanceCount = sport && groupLabels.length > 0 ? Math.max(1, Math.round(sport.advancing / groupLabels.length)) : 0;
  const teamCount = useMemo(() => {
    const ids = new Set<string>();
    const skip = new Set(['BYE', 'TBD']);
    sportMatches.forEach((m) => { if (!skip.has(m.teamAId)) ids.add(m.teamAId); if (!skip.has(m.teamBId)) ids.add(m.teamBId); });
    return ids.size;
  }, [sportMatches]);
  const topVenue = useMemo(() => {
    const counts: Record<string, number> = {};
    sportMatches.forEach((m) => { if (m.venue) counts[m.venue] = (counts[m.venue] ?? 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  }, [sportMatches]);
  const playedCount   = sportMatches.filter((m) => m.status === 'finished').length;
  const liveCount     = sportMatches.filter((m) => m.status === 'live').length;
  const totalMatches  = sportMatches.length;

  if (loading) return <div style={{ padding: '120px 32px', textAlign: 'center', color: 'var(--ieg-mute)' }}>Loading…</div>;
  if (!sport) return (
    <div style={{ padding: '120px 32px', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 16 }}>Not found</div>
      <h1 style={{ fontSize: '2rem', color: 'var(--ieg-ink)' }}>Sport not found</h1>
    </div>
  );

  return (
    <>
      {/* Sport hero — sport-coloured background */}
      <section style={{ background: 'var(--ieg-ink)', overflow: 'hidden' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 48px 0' }} className="sport-hero-inner">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 32, alignItems: 'flex-end' }} className="sport-hero-grid">
            <div style={{ paddingBottom: 40 }}>
              {/* Eyebrow stats */}
              {(groupLabels.length > 0 || teamCount > 0) && (
                <div className="mono" style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)', marginBottom: 16, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {groupLabels.length > 0 && <span>{groupLabels.length} {groupLabels.length === 1 ? 'Group' : 'Groups'}</span>}
                  {groupLabels.length > 0 && advanceCount > 0 && <span>·</span>}
                  {advanceCount > 0 && <span>Top {advanceCount} advance</span>}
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
      <div style={{ borderBottom: '1px solid var(--ieg-line)', background: '#ffffff' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 48px', display: 'flex', gap: 0 }} className="sport-tabs-inner">
          {TABS.map(({ id, label }) => (
            <button key={id} onClick={() => setTab(id)} style={{
              padding: '16px 20px',
              background: 'transparent', border: 'none',
              borderBottom: tab === id ? `2px solid var(--ieg-ink)` : '2px solid transparent',
              marginBottom: -1,
              fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 12,
              textTransform: 'uppercase', letterSpacing: '0.08em',
              color: tab === id ? 'var(--ieg-ink)' : 'var(--ieg-mute)',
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
        {tab === 'standings' && <GroupStandingsTab sport={sport} sportMatches={sportMatches} sectionMap={sectionMap} />}
        {tab === 'bracket'   && <BracketTab sport={sport} sportId={sportId} sportMatches={sportMatches} matches={matches} sectionMap={sectionMap} />}
        {tab === 'rules'     && <RulesTab sport={sport} />}
      </div>

      <style>{`
        .match-row:hover { background: var(--ieg-soft) !important; }
        .form-col { display: table-cell; }
        @media (max-width: 860px) {
          .form-col { display: none !important; }
          .standings-row { cursor: pointer; }
          .standings-row:active { background: var(--ieg-soft) !important; }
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
