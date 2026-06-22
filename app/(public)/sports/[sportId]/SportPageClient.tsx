'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import { computeGroupStandings, getGroupLabels, stageType, pointsFor, sportConfigOf, matchOutcome, groupColumns, groupDiffAndFor, advancingSectionIds, DEFAULT_CONFIG } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import { getSportTheme } from '@/lib/sportTheme';
import { emojiToIso } from '@/lib/flags';
import { MONTHS_SHORT } from '@/components/public/_time';
import type { Match, Sport, Section } from '@/types';

type Tab = 'overview' | 'standings' | 'bracket' | 'rules';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview',  label: 'Overview' },
  { id: 'standings', label: 'Group Standings' },
  { id: 'bracket',   label: 'Bracket' },
  { id: 'rules',     label: 'Rules' },
];

// All sports use the unified NEG rulebook; falls back to today's baked PDF path
function getSportRulesPdf(editionOverride?: { rulesUrl?: string } | null): string {
  return editionOverride?.rulesUrl || '/rules/NEG 2026 Rulebook.pdf';
}

function getSportRulesLabel(editionOverride?: { rulesLabel?: string } | null): string {
  return editionOverride?.rulesLabel || 'NEG 2026 Rulebook';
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
      borderBottom: '1px solid var(--neg-line)',
      borderLeft: isLive ? '3px solid var(--neg-pink)' : '3px solid transparent',
      background: 'var(--neg-paper)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <Flag section={a} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--neg-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a?.name ?? 'TBD'}</div>
          <div className="mono" style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--neg-mute)', marginTop: 3 }}>
            {[match.stage, match.venue, fmtTime(match.datetime)].filter(Boolean).join(' · ')}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 110 }}>
        {isBye ? (
          <span className="mono" style={{ fontSize: 11, letterSpacing: '0.2em', color: 'var(--neg-mute)' }}>— BYE —</span>
        ) : match.status === 'upcoming' ? (
          <span className="mono" style={{ fontSize: 11, letterSpacing: '0.2em', color: 'var(--neg-mute)' }}>vs</span>
        ) : outcome ? (
          <span className="mono" style={{ fontSize: 'clamp(1.6rem, 2.8vw, 2.1rem)', fontWeight: 500, color: 'var(--neg-ink)', letterSpacing: '-0.04em', lineHeight: 1 }}>
            {outcome.aDisplay}<span style={{ opacity: 0.3, margin: '0 8px' }}>—</span>{outcome.bDisplay}
          </span>
        ) : null}
        {isLive && <span className="badge-live" style={{ fontSize: 9, padding: '2px 7px' }}>Live</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flexDirection: 'row-reverse' }}>
        <Flag section={isBye ? undefined : b} />
        <div style={{ minWidth: 0, textAlign: 'right' }}>
          <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--neg-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isBye ? '—' : b?.name ?? 'TBD'}</div>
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
  if (form.length === 0) return <span style={{ color: 'var(--neg-mute)', fontSize: '0.75rem' }}>—</span>;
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

function GroupStandingsTab({ sport, sportMatches, sectionMap, advancing }: { sport: Sport; sportMatches: Match[]; sectionMap: Map<string, Section>; advancing: Set<string> }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setExpanded((prev) => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const config = sportConfigOf(sport);
  const cols = groupColumns(config.statType);
  const groupLabels = getGroupLabels(sportMatches);

  if (groupLabels.length === 0) {
    return <Empty title="No group stage" body="Group standings will appear once groups are defined." />;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <span className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--neg-mute)' }}>
          Top {sport.advancing} advance to the playoffs
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: groupLabels.length > 1 ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 20 }}>
        {groupLabels.map((label) => {
          const rows = computeGroupStandings(sportMatches, label, config);
          return (
            <div key={label} style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--neg-line)', fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--neg-ink)' }}>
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
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--neg-mute)', fontSize: '0.82rem' }}>No matches played yet.</td></tr>
                  ) : rows.map((row, i) => {
                    const section   = sectionMap.get(row.sectionId);
                    const isAdvancing = advancing.has(row.sectionId);
                    const { diff, forValue } = groupDiffAndFor(row, config.statType);
                    const isOpen    = expanded.has(row.sectionId);
                    const form      = getRecentForm(sportMatches, row.sectionId, label, config.statType);
                    return (
                      <Fragment key={row.sectionId}>
                        <tr
                          className="standings-row"
                          onClick={() => toggle(row.sectionId)}
                          style={{ borderTop: '1px solid var(--neg-line)', background: isAdvancing ? 'rgba(0,174,239,0.05)' : undefined }}
                        >
                          <td className="mono" style={{ padding: '10px 12px', color: isAdvancing ? 'var(--neg-indigo)' : 'var(--neg-mute)', fontWeight: isAdvancing ? 600 : 500, fontVariantNumeric: 'tabular-nums' }}>{i + 1}</td>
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
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--neg-mute)', fontVariantNumeric: 'tabular-nums' }}>{row.played}</td>
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--neg-mute)', fontVariantNumeric: 'tabular-nums' }}>{diff > 0 ? `+${diff}` : diff}</td>
                          <td className="mono" style={{ padding: '10px 8px', textAlign: 'right', color: 'var(--neg-mute)', fontVariantNumeric: 'tabular-nums' }}>{forValue}</td>
                          <td className="mono" style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, color: isAdvancing ? 'var(--neg-ink)' : 'var(--neg-mute)', fontVariantNumeric: 'tabular-nums' }}>{row.points}</td>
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
        color: 'var(--neg-mute)', lineHeight: 1.8,
      }}>
        {cols.footer}
      </div>
    </div>
  );
}

// ─── Bracket column layout ────────────────────────────────────────────────────

const BRACKET_STAGES: { key: ReturnType<typeof stageType>; label: string }[] = [
  { key: 'PI',  label: 'Play-in' },
  { key: 'QF',  label: 'Quarter-finals' },
  { key: 'SF',  label: 'Semi-finals' },
  { key: 'F',   label: 'Final' },
  { key: '3rd', label: '3rd place' },
];

function BracketMatchCard({
  match,
  sectionMap,
  statType,
}: {
  match: Match;
  sectionMap: Map<string, Section>;
  statType: StatType;
}) {
  const isUpcoming = match.status === 'upcoming';
  const isBye = match.teamBId === 'BYE' || match.teamAId === 'BYE';
  const outcome = !isUpcoming && !isBye ? matchOutcome(match, statType) : null;
  const isLive = match.status === 'live';

  const sA = match.teamAId === 'TBD' || match.teamAId === 'BYE' ? null : sectionMap.get(match.teamAId);
  const sB = match.teamBId === 'TBD' || match.teamBId === 'BYE' ? null : sectionMap.get(match.teamBId);
  const nameA = match.teamAId === 'TBD' ? 'TBD' : match.teamAId === 'BYE' ? 'BYE' : (sA?.name ?? 'TBD');
  const nameB = match.teamBId === 'TBD' ? 'TBD' : match.teamBId === 'BYE' ? 'BYE' : (sB?.name ?? 'TBD');

  const rowStyle = (won: boolean | undefined): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '7px 10px',
    fontWeight: outcome?.decided && won ? 700 : 400,
    color: outcome?.decided && won ? 'var(--neg-ink)' : outcome?.decided ? 'var(--neg-mute)' : 'var(--neg-ink)',
    borderBottom: '1px solid var(--neg-line)',
  });

  return (
    <div style={{
      border: '1px solid var(--neg-line)',
      borderRadius: 6,
      overflow: 'hidden',
      background: 'var(--neg-paper)',
      borderLeft: isLive ? '3px solid var(--neg-pink)' : undefined,
      minWidth: 200,
    }}>
      {/* Team A */}
      <div style={rowStyle(outcome?.aWon)}>
        <Flag section={sA ?? undefined} size="md" />
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.88rem' }}>{nameA}</span>
        {outcome ? (
          <span className="mono" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.88rem', flexShrink: 0 }}>{outcome.aDisplay}</span>
        ) : (
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--neg-mute)', flexShrink: 0 }}>—</span>
        )}
      </div>
      {/* Team B */}
      <div style={{ ...rowStyle(outcome?.bWon), borderBottom: 'none' }}>
        <Flag section={sB ?? undefined} size="md" />
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '0.88rem' }}>{nameB}</span>
        {outcome ? (
          <span className="mono" style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.88rem', flexShrink: 0 }}>{outcome.bDisplay}</span>
        ) : (
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--neg-mute)', flexShrink: 0 }}>—</span>
        )}
      </div>
      {/* vs indicator for upcoming */}
      {isUpcoming && !isBye && (
        <div style={{ textAlign: 'center', padding: '2px 0', background: 'var(--neg-soft)' }}>
          <span className="mono" style={{ fontSize: 9, letterSpacing: '0.2em', color: 'var(--neg-mute)', textTransform: 'uppercase' }}>vs</span>
        </div>
      )}
      {isLive && (
        <div style={{ textAlign: 'center', padding: '2px 0', background: 'var(--neg-soft)' }}>
          <span className="badge-live" style={{ fontSize: 9, padding: '1px 6px' }}>Live</span>
        </div>
      )}
    </div>
  );
}

function BracketTab({ sport, sportId, sportMatches, matches, sectionMap, config }: {
  sport: Sport; sportId: string; sportMatches: Match[]; matches: Match[]; sectionMap: Map<string, Section>; config: ReturnType<typeof sportConfigOf>;
}) {
  const podium = buildPodium(sportId, matches, config.statType);
  const medal = (p: number) => p === 1 ? '🥇' : p === 2 ? '🥈' : '🥉';
  const medalLabel = (p: number) => p === 1 ? 'Gold' : p === 2 ? 'Silver' : 'Bronze';

  // Group matches by stage key; F and 3rd share a column
  const byStage = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of sportMatches) {
      const sk = stageType(m.stage);
      if (sk === 'PI' || sk === 'QF' || sk === 'SF' || sk === 'F' || sk === '3rd') {
        const key = sk === '3rd' ? 'F' : sk; // F + 3rd share column
        const arr = map.get(key) ?? [];
        arr.push(m);
        map.set(key, arr);
      }
    }
    return map;
  }, [sportMatches]);

  // Columns present in bracket order (deduplicated: F covers F+3rd)
  const columns = useMemo(() => {
    const stageOrder: Array<ReturnType<typeof stageType>> = ['PI', 'QF', 'SF', 'F'];
    return stageOrder.filter((k) => byStage.has(k));
  }, [byStage]);

  const hasKnockout = columns.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
      {podium.length > 0 && (
        <div style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', padding: 28 }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)', marginBottom: 20 }}>Podium</div>
          <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
            {podium.map((row) => {
              const section = sectionMap.get(row.sectionId);
              return (
                <div key={row.sectionId} style={{ display: 'flex', alignItems: 'center', gap: 14, flex: '1 1 200px' }}>
                  <span style={{ fontSize: '2.2rem', lineHeight: 1 }}>{medal(row.placement)}</span>
                  <div>
                    <div className="mono" style={{ fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--neg-mute)', marginBottom: 4 }}>
                      {medalLabel(row.placement)} · {row.points} pts
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--neg-ink)' }}>{section?.name ?? '—'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {hasKnockout ? (
        <div style={{
          overflowX: 'auto',
          border: '1px solid var(--neg-line)',
          borderRadius: 'var(--radius-lg)',
          padding: '28px 20px',
          background: 'var(--neg-paper)',
        }}>
          <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', minWidth: 'max-content' }}>
            {columns.map((stageKey) => {
              const colMatches = byStage.get(stageKey) ?? [];
              const finalMatches = stageKey === 'F' ? colMatches.filter((m) => stageType(m.stage) === 'F') : colMatches;
              const thirdMatches = stageKey === 'F' ? colMatches.filter((m) => stageType(m.stage) === '3rd') : [];
              const stageInfo = BRACKET_STAGES.find((s) => s.key === stageKey);
              const colLabel = stageInfo?.label ?? stageKey;

              return (
                <div key={stageKey} style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 220 }}>
                  {/* Column heading */}
                  <div style={{
                    fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 11,
                    textTransform: 'uppercase', letterSpacing: '0.1em',
                    color: 'var(--neg-mute)', paddingBottom: 8,
                    borderBottom: '1px solid var(--neg-line)',
                  }}>
                    {colLabel}
                  </div>
                  {/* Final matches */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {finalMatches.map((m) => (
                      <BracketMatchCard key={m.id} match={m} sectionMap={sectionMap} statType={config.statType} />
                    ))}
                  </div>
                  {/* 3rd-place match(es) in same column, separated */}
                  {thirdMatches.length > 0 && (
                    <>
                      <div style={{
                        fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 11,
                        textTransform: 'uppercase', letterSpacing: '0.1em',
                        color: 'var(--neg-mute)', paddingBottom: 8, paddingTop: 4,
                        borderBottom: '1px solid var(--neg-line)',
                      }}>
                        3rd place
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {thirdMatches.map((m) => (
                          <BracketMatchCard key={m.id} match={m} sectionMap={sectionMap} statType={config.statType} />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <Empty title="Bracket not ready" body="The bracket will appear once semi-finals and final are scheduled." />
      )}
    </div>
  );
}


function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div style={{ padding: '72px 0', borderTop: '1px solid var(--neg-line)', textAlign: 'center' }}>
      <div className="eyebrow eyebrow--mute" style={{ marginBottom: 14 }}>No data</div>
      <h2 style={{ fontSize: '1.4rem', margin: '0 0 10px' }}>{title}</h2>
      <p style={{ color: 'var(--neg-mute)', maxWidth: 420, margin: '0 auto', fontSize: '0.92rem' }}>{body}</p>
    </div>
  );
}

function RulesTab({ sport, edition }: { sport: Sport; edition?: { rulesUrl?: string; rulesLabel?: string } | null }) {
  const pdfUrl = getSportRulesPdf(edition);
  const fileName = getSportRulesLabel(edition);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header card */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 16,
        border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)',
        padding: '20px 24px',
        background: 'var(--neg-paper)',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)' }}>Official document</div>
          <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--neg-ink)' }}>{fileName}</div>
        </div>
        <a
          href={pdfUrl}
          download
          id={`rules-download-${sport.id}`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '10px 20px',
            background: 'var(--neg-ink)', color: '#fff',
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
        border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)',
        overflow: 'hidden', background: '#f5f5f5',
      }}>
        <iframe
          src={`${pdfUrl}#toolbar=1&navpanes=0&scrollbar=1`}
          title={`${sport.name} Rules`}
          width="100%"
          style={{ display: 'block', height: 'clamp(500px, 75vh, 900px)', border: 'none' }}
        />
      </div>

    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SportPageClient({ sportId }: { sportId: string }) {
  const { editionId, edition, loading } = useCurrentEdition();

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
  const theme        = sport ? getSportTheme(sport.name) : { color: '#545454', cssVar: 'var(--neg-mute)', vector: '' };

  // Computed hero stats
  const groupLabels = useMemo(() => getGroupLabels(sportMatches), [sportMatches]);
  const config = useMemo(() => (sport ? sportConfigOf(sport) : DEFAULT_CONFIG), [sport]);
  const advancing = useMemo(
    () => (sport && sportMatches.length > 0 ? advancingSectionIds(sportMatches, sport.advancing, config) : new Set<string>()),
    [sport, sportMatches, config],
  );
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
