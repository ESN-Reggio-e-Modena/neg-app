'use client';

import { useCurrentEdition } from '@/lib/edition';

export default function OrganizerHero() {
  const { edition } = useCurrentEdition();
  const city = edition?.city || 'Cesenatico';
  const year = edition?.year || 2026;

  return (
    <div style={{ marginBottom: 80 }}>
      <div className="eyebrow" style={{ marginBottom: 12 }}>
        NEG {city} {year}
      </div>
      <h1
        style={{
          fontSize: 'clamp(2.8rem, 7vw, 6rem)',
          lineHeight: 0.95,
          marginBottom: 20,
        }}
      >
        The Team
      </h1>
      <p
        style={{
          color: 'var(--neg-mute)',
          fontSize: '1.05rem',
          maxWidth: 600,
          lineHeight: 1.6,
          margin: 0,
        }}
      >
        Meet the dedicated people making NEG {city} {year} a reality.
      </p>
    </div>
  );
}
