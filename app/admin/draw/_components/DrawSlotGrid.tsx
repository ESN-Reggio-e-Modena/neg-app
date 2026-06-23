'use client';

import type { DrawMap } from '@/lib/firestore';
import { DRAW_CONFIG } from '@/lib/seed';
import type { Sport, Section } from '@/types';

interface DrawSlotGridProps {
  config: (typeof DRAW_CONFIG)[string];
  currentSport: Sport | undefined;
  sportDraw: Record<string, string>;
  sportSections: Section[];
  sections: Section[];
  duplicates: Set<string>;
  updateSlot: (slotId: string, sectionId: string) => void;
}

export function DrawSlotGrid({
  config,
  currentSport,
  sportDraw,
  sportSections,
  sections,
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
            borderBottom: '1px solid rgba(0,0,0,0.06)',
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
              const section = sections.find((s) => s.id === assignedId);

              return (
                <div key={slotId} style={{
                  display: 'grid',
                  gridTemplateColumns: '54px 1fr',
                  alignItems: 'center',
                  padding: '6px 20px',
                  borderBottom: idx < slots.length - 1 ? '1px solid rgba(0,0,0,0.03)' : undefined,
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
                        ? (isDuplicate ? 'rgba(236,0,140,0.12)' : 'rgba(122,193,67,0.12)')
                        : 'var(--neg-off)',
                      color: assignedId
                        ? (isDuplicate ? 'var(--neg-magenta)' : 'var(--neg-green)')
                        : 'var(--neg-grey)',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                    }}>
                      {slotNum}
                    </span>
                  </div>
                  <select
                    className="form-select"
                    value={assignedId}
                    onChange={(e) => updateSlot(slotId, e.target.value)}
                    style={{
                      fontSize: '0.88rem',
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
