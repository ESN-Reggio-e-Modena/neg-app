'use client';

import Link from 'next/link';
import { Globe, Dumbbell, Users, CalendarDays, Trophy, Activity, AlertCircle } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports, subscribeSections, subscribeMatches } from '@/lib/firestore';
import { useEditionData } from '@/lib/hooks';
import { formatDateRange } from '@/lib/time';
import { inkOf } from '@/lib/sportTheme';
import type { Sport, Section, Match } from '@/types';

function deriveStatus(edition: { startDate?: string; endDate?: string }) {
  const now = Date.now();
  const start = edition.startDate ? new Date(edition.startDate).getTime() : null;
  const end   = edition.endDate   ? new Date(edition.endDate).getTime()   : null;
  if (end && now > end + 86_400_000) return 'finished';
  if (start && now >= start)         return 'live';
  return 'upcoming';
}

const STATUS_STYLES: Record<string, { className: string; label: string }> = {
  upcoming: { className: 'badge-upcoming', label: 'Upcoming' },
  live:     { className: 'badge-live',     label: 'Live' },
  finished: { className: 'badge-finished', label: 'Finished' },
};

export default function AdminDashboard() {
  const { edition, editionId, loading } = useCurrentEdition();
  const sports = useEditionData<Sport[]>(editionId, subscribeSports, []);
  const sections = useEditionData<Section[]>(editionId, subscribeSections, []);
  const matches = useEditionData<Match[]>(editionId, subscribeMatches, []);

  const activeSports = sports.filter((s) => s.active).length;
  const upcomingMatches = matches.filter((m) => m.status === 'upcoming').length;
  const liveMatches = matches.filter((m) => m.status === 'live').length;

  const cards = [
    {
      href: '/admin/edition',
      icon: <Globe size={24} color="var(--neg-cyan)" />,
      title: 'Edition',
      desc: 'Manage event details, status and description.',
      accent: 'var(--neg-cyan)',
      stat: edition ? `NEG ${edition.year}` : 'No edition',
    },
    {
      href: '/admin/sports',
      icon: <Dumbbell size={24} color="var(--neg-green)" />,
      title: 'Sports',
      desc: 'Add and configure sports, formats and scoring rules.',
      accent: 'var(--neg-green)',
      stat: `${activeSports} active`,
    },
    {
      href: '/admin/sections',
      icon: <Users size={24} color="var(--neg-orange)" />,
      title: 'Sections',
      desc: 'Register participating ESN sections and assign them to sports.',
      accent: 'var(--neg-orange)',
      stat: `${sections.length} section${sections.length === 1 ? '' : 's'}`,
    },
    {
      href: '/admin/matches',
      icon: <CalendarDays size={24} color="var(--neg-magenta)" />,
      title: 'Matches',
      desc: 'Create matches, enter results, and manage live scores.',
      accent: 'var(--neg-magenta)',
      stat: liveMatches > 0 ? `${liveMatches} live` : `${upcomingMatches} upcoming`,
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 40 }}>
        <h1 style={{ fontSize: '1.8rem', marginBottom: 6 }}>Dashboard</h1>
        <p style={{ color: 'var(--neg-grey)', margin: 0 }}>
          Welcome back. Manage the National Erasmus Games from here.
        </p>
      </div>

      {/* Status banner */}
      {loading ? (
        <div style={{ padding: '20px 24px', marginBottom: 40, color: 'var(--neg-grey)' }}>Loading…</div>
      ) : edition ? (
        <div className="admin-dashboard-banner" style={{
          background: 'var(--info-bg)',
          border: '1px solid color-mix(in srgb, var(--neg-blue) 20%, transparent)',
          borderRadius: 'var(--radius-md)',
          padding: '20px 24px',
          marginBottom: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Activity size={20} color="var(--neg-cyan)" />
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                NEG {edition.year}{edition.city ? ` — ${edition.city}${edition.country ? `, ${edition.country}` : ''}` : ''}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--neg-grey)' }}>
                {edition.startDate && edition.endDate
                  ? `${formatDateRange(edition.startDate, edition.endDate)} · `
                  : ''}
                Status: {STATUS_STYLES[deriveStatus(edition)]?.label}
              </div>
            </div>
          </div>
          <span className={STATUS_STYLES[deriveStatus(edition)]?.className ?? 'badge-upcoming'}>
            {STATUS_STYLES[deriveStatus(edition)]?.label}
          </span>
        </div>
      ) : (
        <div className="admin-dashboard-banner" style={{
          background: 'color-mix(in srgb, var(--neg-orange) 6%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-orange) 30%, transparent)',
          borderRadius: 'var(--radius-md)',
          padding: '20px 24px',
          marginBottom: 40,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
        }}>
          <AlertCircle size={20} color="var(--neg-orange)" />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 2 }}>No current edition set</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--neg-grey)' }}>
              Create an edition and mark it as current to start managing sports, sections and matches.
            </div>
          </div>
          <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
            Set up edition
          </Link>
        </div>
      )}

      {/* Management cards */}
      <div className="admin-card-grid">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} style={{ textDecoration: 'none' }}>
            <div
              className="card card-hover"
              style={{ borderTop: `3px solid ${card.accent}`, height: '100%', cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  background: `color-mix(in srgb, ${card.accent} 12%, transparent)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  {card.icon}
                </div>
                <span style={{
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  color: inkOf(card.accent),
                  background: `color-mix(in srgb, ${card.accent} 12%, transparent)`,
                  padding: '4px 10px',
                  borderRadius: 999,
                }}>
                  {card.stat}
                </span>
              </div>
              <h2 style={{ fontSize: '1.05rem', marginBottom: 8, color: 'var(--neg-dark)' }}>{card.title}</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--neg-grey)', margin: 0, lineHeight: 1.6 }}>{card.desc}</p>
            </div>
          </Link>
        ))}
      </div>

      <div>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 16 }}>Quick Actions</h2>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link href="/admin/matches" className="btn-primary">
            <CalendarDays size={16} /> Add Match
          </Link>
          <Link href="/admin/standings" className="btn-ghost">
            <Trophy size={16} /> Standings
          </Link>
          <Link href="/" target="_blank" className="btn-ghost">
            <Globe size={16} /> View Public Site
          </Link>
        </div>
      </div>
    </div>
  );
}
