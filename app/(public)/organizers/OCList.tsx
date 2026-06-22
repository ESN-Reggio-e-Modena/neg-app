'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';

/* ─── Fallback OC data (used when edition.organizers is absent/empty) ──── */

const FALLBACK_OC = [
  {
    name: 'Vittoria Olivero',
    role: 'First Contact Centre',
    photo: '/volunteers/vittoria_olivero.jpg',
  },
  {
    name: 'Nicola Zatti',
    role: 'First Contact Centre',
    photo: '/volunteers/nicola_zatti.jpg',
  },
  {
    name: 'Andrea Damone',
    role: 'First Contact Centre',
    photo: '/volunteers/andrea_damone.jpg',
  },
  {
    name: 'Gaia Dalfino',
    role: 'First Contact Centre',
    photo: '/volunteers/gaia_dalfino.jpg',
  },
];

/* ─── Helpers ───────────────────────────────────────────────────────────── */

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/* ─── MemberCard ─────────────────────────────────────────────────────────── */

function MemberCard({
  name,
  role,
  photo,
  priority,
}: {
  name: string;
  role?: string;
  photo?: string;
  priority?: boolean;
}) {
  // ponytail: a set-but-missing photo URL would render a broken-image icon; fall back to initials on load error
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <div
      className="oc-card"
      style={{
        position: 'relative',
        background: 'var(--neg-paper)',
        border: '1.5px solid var(--neg-line)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        transition: 'box-shadow 0.25s ease, transform 0.25s ease',
      }}
    >
      {/* Photo */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          paddingBottom: '100%',
          background: 'var(--neg-soft)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {photo && !imgFailed ? (
          <Image
            src={photo}
            alt={name}
            fill
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 33vw, 280px"
            style={{ objectFit: 'cover', objectPosition: 'top center' }}
            priority={priority}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div
            style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--neg-soft)',
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: '2rem',
              color: 'var(--neg-mute)',
              letterSpacing: '-0.02em',
            }}
          >
            {initials(name)}
          </div>
        )}
      </div>

      {/* Info */}
      <div style={{ padding: '16px 18px 18px', flex: 1 }}>
        {role && (
          <div
            className="eyebrow"
            style={{ color: 'var(--neg-mute)', marginBottom: 5, fontSize: 10 }}
          >
            {role}
          </div>
        )}
        <div
          style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            fontSize: '1rem',
            color: 'var(--neg-ink)',
            textTransform: 'uppercase',
            letterSpacing: '-0.01em',
            lineHeight: 1.1,
          }}
        >
          {name}
        </div>
      </div>
    </div>
  );
}

/* ─── OCList ─────────────────────────────────────────────────────────────── */

export default function OCList() {
  const { edition } = useCurrentEdition();

  // If edition.organizers is present and non-empty, use it; else fall back to hardcoded OC.
  const members: { name: string; role?: string; photo?: string }[] =
    edition?.organizers?.length
      ? edition.organizers.map((o) => ({ name: o.name, role: o.role, photo: o.photoUrl }))
      : FALLBACK_OC;

  return (
    <div className="oc-grid">
      {members.map((member, i) => (
        <MemberCard
          key={member.name}
          name={member.name}
          role={member.role}
          photo={member.photo}
          priority={i === 0}
        />
      ))}
    </div>
  );
}
