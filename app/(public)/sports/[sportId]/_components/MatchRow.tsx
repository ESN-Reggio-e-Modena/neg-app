'use client';
import { matchOutcome } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import type { Match, Section } from '@/types';
import { Flag } from '@/components/public/Flag';
import { fmtTime } from '@/lib/time';

export function MatchRow({ match, sectionMap, statType = 'goals' }: { match: Match; sectionMap: Map<string, Section>; statType?: StatType }) {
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
