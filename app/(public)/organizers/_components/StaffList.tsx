'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';

/* ─── Types ──────────────────────────────────────────────────────────────── */

interface StaffMember {
  name: string;
  photo?: string;
}

interface StaffTeam {
  team: string;
  accentVar: string;
  members: StaffMember[];
}

/* ─── Helpers ───────────────────────────────────────────────────────────── */

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/* ─── MemberCard (no role shown in staff section) ───────────────────────── */

function StaffMemberCard({ name, photo }: { name: string; photo?: string }) {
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

      {/* Name */}
      <div style={{ padding: '16px 18px 18px', flex: 1 }}>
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

/* ─── StaffList ──────────────────────────────────────────────────────────── */

export default function StaffList() {
  const { edition } = useCurrentEdition();

  // Staff roster is admin-driven via edition.organizers. When unset, show a
  // neutral "to be announced" state — never a stale roster from a prior edition.
  const staffTeams: StaffTeam[] = edition?.organizers?.length
    ? [{
        team: 'Staff',
        accentVar: '--neg-blue',
        members: edition.organizers.map((o) => ({ name: o.name, photo: o.photoUrl })),
      }]
    : [];

  if (staffTeams.length === 0) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: 'var(--neg-mute)',
          border: '1px dashed var(--neg-line)',
          borderRadius: 'var(--radius-lg)',
        }}
      >
        Volunteer teams will be announced closer to the event.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 56 }}>
      {staffTeams.map(({ team, accentVar, members }) => (
        <div key={team}>
          {/* Team name */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 24,
              paddingBottom: 16,
              borderBottom: '1px solid var(--neg-line)',
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: `var(${accentVar})`,
                flexShrink: 0,
              }}
            />
            <span
              className="eyebrow"
              style={{ color: `var(${accentVar})`, fontSize: 11 }}
            >
              {team}
            </span>
          </div>

          {/* Members row */}
          <div className="oc-grid">
            {members.map((member) => (
              <StaffMemberCard key={member.name} name={member.name} photo={member.photo} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
