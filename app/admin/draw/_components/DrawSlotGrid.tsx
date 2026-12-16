'use client';

import type { Sport, Section } from '@/types';
import type { DrawLayout } from '../draw.helpers';

interface DrawSlotGridProps {
  config: DrawLayout;
  currentSport: Sport | undefined;
  sportDraw: Record<string, string>;
  sportSections: Section[];
  duplicates: Set<string>;
  updateSlot: (slotId: string, sectionId: string) => void;
}

export function DrawSlotGrid({
  config,
  currentSport,
  sportDraw,
  sportSections,
  duplicates,
  updateSlot,
}: DrawSlotGridProps) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: Object.keys(config.groups).length > 1
        ? 'repeat(auto-fit, minmax(340px, 1fr))'
        : '1fr',
      gap: 20,
    }}>
      {Object.entries(config.groups).map(([groupName, slots]) => (
        <div key={groupName} className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '14px 20px',
            borderBottom: '1px solid color-mix(in srgb, var(--ink) 6%, transparent)',
            fontWeight: 700,
            fontSize: '0.95rem',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}>
            {currentSport?.icon} {groupName}
          </div>
          <div style={{ padding: '8px 0' }}>
            {slots.map((slotId, idx) => {
              const slotNum = slotId.split('-').pop();
              const assignedId = sportDraw[slotId] ?? '';
              const isDuplicate = assignedId && duplicates.has(assignedId);

              return (
                <div key={slotId} style={{
                  display: 'grid',
                  gridTemplateColumns: '54px 1fr',
                  alignItems: 'center',
                  padding: '6px 20px',
                  borderBottom: idx < slots.length - 1 ? '1px solid color-mix(in srgb, var(--ink) 3%, transparent)' : undefined,
                }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: assignedId
                        ? (isDuplicate ? 'color-mix(in srgb, var(--neg-pink) 12%, transparent)' : 'color-mix(in srgb, var(--neg-green) 12%, transparent)')
                        : 'var(--neg-off)',
                      color: assignedId
                        ? (isDuplicate ? 'var(--t-magenta-ink)' : 'var(--t-green-ink)')
                        : 'var(--neg-grey)',
                      fontWeight: 700,
                      fontSize: '0.8125rem',
                    }}>
                      {slotNum}
                    </span>
                  </div>
                  <select
                    className="form-select"
                    aria-label={`Team for slot ${slotNum}`}
                    value={assignedId}
                    onChange={(e) => updateSlot(slotId, e.target.value)}
                    style={{
                      padding: '8px 12px',
                      border: isDuplicate ? '1px solid var(--neg-magenta)' : undefined,
                    }}
                  >
                    <option value="">— Not assigned —</option>
                    {sportSections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.flagEmoji} {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
