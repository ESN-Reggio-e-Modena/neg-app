'use client';

import { useEffect, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSections } from '@/lib/firestore';
import type { Section } from '@/types';
import { emojiToIso } from '@/lib/flags';

export default function SectionsGrid() {
  const { editionId } = useCurrentEdition();
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) { setSections([]); return; }
    const unsub = subscribeSections(editionId, setSections);
    return () => unsub();
  }, [editionId]);

  const sorted = [...sections].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="home-section" style={{
      borderBottom: '1px solid var(--ieg-line)',
      background: 'var(--ieg-soft)',
    }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 300px) 1fr',
          gap: 80,
          marginBottom: 72,
        }} className="section-header">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="eyebrow">The Sections</div>
            <p style={{ color: 'var(--ieg-mute)', fontSize: '0.95rem', margin: 0, lineHeight: 1.55 }}>
              {sorted.length > 0
                ? `${sorted.length} sections competing across Europe.`
                : 'Sections to be announced.'}
            </p>
          </div>
          <div>
            <h2 style={{
              fontSize: 'clamp(2rem, 4.5vw, 3.75rem)',
              fontWeight: 500,
              letterSpacing: '-0.035em',
              lineHeight: 1.02,
              maxWidth: 720,
            }}>
              From every corner
              <br />
              <span style={{ color: 'var(--ieg-mute)' }}>of the continent.</span>
            </h2>
          </div>
        </div>

        {sorted.length === 0 ? (
          <p className="mono" style={{
            fontSize: 12,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'var(--ieg-mute)',
            paddingTop: 48,
            borderTop: '1px solid var(--ieg-line)',
          }}>
            — Sections to be announced —
          </p>
        ) : (
          <div
            className="sections-grid"
            style={{
              display: 'grid',
              background: 'var(--ieg-line)',
              gap: 1,
              border: '1px solid var(--ieg-line)',
            }}
          >
            {sorted.map((section) => {
              const iso = emojiToIso(section.flagEmoji);
              return (
                <div
                  key={section.id}
                  style={{
                    background: 'var(--ieg-paper)',
                    padding: '22px 22px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    minHeight: 84,
                    transition: 'background 0.2s',
                  }}
                  className="section-cell"
                >
                  {iso ? (
                    <span
                      className={`fi fi-${iso} fis flag flag--xl`}
                      aria-label={section.country || section.name}
                    />
                  ) : (
                    <span className="flag flag--xl flag-empty" aria-hidden="true" />
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{
                      fontSize: '0.95rem',
                      fontWeight: 500,
                      color: 'var(--ieg-ink)',
                      letterSpacing: '-0.015em',
                      lineHeight: 1.2,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {section.name}
                    </div>
                    {section.country && (
                      <div className="mono" style={{
                        fontSize: 10,
                        letterSpacing: '0.14em',
                        textTransform: 'uppercase',
                        color: 'var(--ieg-mute)',
                        marginTop: 4,
                      }}>
                        {section.country}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        .sections-grid {
          grid-template-columns: repeat(4, 1fr);
        }
        @media (max-width: 1024px) {
          .sections-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 768px) {
          .sections-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 480px) {
          .sections-grid {
            grid-template-columns: 1fr;
          }
        }
        .section-cell:hover { background: var(--ieg-soft) !important; }
        @media (max-width: 900px) {
          .section-header {
            grid-template-columns: 1fr !important;
            gap: 24px !important;
            margin-bottom: 48px !important;
          }
        }
      `}</style>
    </section>
  );
}
