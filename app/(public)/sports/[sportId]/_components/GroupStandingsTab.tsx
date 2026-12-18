'use client';
import { Fragment, useState } from 'react';
import { computeGroupStandings, getGroupLabels, groupColumns, groupDiffAndFor, sportConfigOf } from '@/lib/scoring';
import type { Match, Sport, Section } from '@/types';
import { Flag } from '@/components/public/Flag';
import { FormSquares } from './FormSquares';
import { Empty } from '@/components/public/Empty';
import { getRecentForm } from '../sport.helpers';

export function GroupStandingsTab({ sport, sportMatches, sectionMap, advancing }: { sport: Sport; sportMatches: Match[]; sectionMap: Map<string, Section>; advancing: Set<string> }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setExpanded((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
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
        <span className="mono" style={{ fontSize: 13, color: 'var(--neg-mute)' }}>
          Top {sport.advancing} advance to the playoffs
        </span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: groupLabels.length > 1 ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 20 }}>
        {groupLabels.map((label) => {
          const rows = computeGroupStandings(sportMatches, label, config);
          return (
            <div key={label} style={{ border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--neg-line)', fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: 13, color: 'var(--neg-ink)' }}>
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
                          style={{ borderTop: '1px solid var(--neg-line)', background: isAdvancing ? 'color-mix(in srgb, var(--neg-blue) 5%, transparent)' : undefined }}
                        >
                          <td className="mono" style={{ padding: '10px 12px', color: isAdvancing ? 'var(--neg-indigo)' : 'var(--neg-mute)', fontWeight: isAdvancing ? 600 : 500, fontVariantNumeric: 'tabular-nums' }}>{i + 1}</td>
                          <td style={{ padding: '0 12px' }}>
                            <button
                              type="button"
                              className="standings-toggle"
                              aria-expanded={isOpen}
                              onClick={(e) => { e.stopPropagation(); toggle(row.sectionId); }}
                            >
                              <Flag section={section} />
                              <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{section?.name ?? '—'}</span>
                              {isOpen && <FormSquares form={form} />}
                            </button>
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
        fontSize: 13, color: 'var(--neg-mute)', lineHeight: 1.8,
      }}>
        {cols.footer}
      </div>
    </div>
  );
}
