'use client';
import { useMemo } from 'react';
import { stageType, matchOutcome, sportConfigOf } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import type { Match, Sport, Section } from '@/types';
import { Flag } from './Flag';
import { Empty } from './Empty';
import { buildPodium } from '../sport.helpers';

export const BRACKET_STAGES: { key: ReturnType<typeof stageType>; label: string }[] = [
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

export function BracketTab({ sport, sportId, sportMatches, matches, sectionMap, config }: {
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
