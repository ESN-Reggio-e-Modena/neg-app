'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports } from '@/lib/firestore';
import { getSportTheme } from '@/lib/sportTheme';
import type { Sport } from '@/types';

const staticLinks  = [{ href: '/', label: 'Home' }, { href: '/schedule', label: 'Schedule' }];
const trailingLinks = [{ href: '/overall', label: 'Leaderboard' }, { href: '/organizers', label: 'Organizers' }];

function formatNavDate(start?: string, end?: string) {
  if (!start || !end) return '';
  const s = start.match(/(\d{4})-(\d{2})-(\d{2})/);
  const e = end.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!s || !e) return '';
  const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  return `${Number(s[3])}–${Number(e[3])} ${months[Number(e[2]) - 1]} ${e[1]}`;
}

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [sports, setSports] = useState<Sport[]>([]);

  const transparent = false;

  const { editionId, edition } = useCurrentEdition();
  const dateLabel = formatNavDate(edition?.startDate, edition?.endDate);

  useEffect(() => {
    if (!editionId) return;
    const unsub = subscribeSports(editionId, (all) => setSports(all.filter((s) => s.active)));
    return () => { unsub(); setSports([]); };
  }, [editionId]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  // Dark text on white background
  const logoInk   = 'var(--neg-ink)';
  const logoAccent = 'var(--neg-blue)';
  const logoYear  = 'var(--neg-ink)';
  const linkColor = 'rgba(0,0,0,0.55)';
  const dateColor = 'rgba(0,0,0,0.4)';

  return (
    <>
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
        background: transparent ? 'transparent' : '#ffffff',
        borderBottom: transparent ? '1px solid transparent' : '1px solid rgba(0,0,0,0.08)',
        transition: 'background 0.3s ease, border-color 0.3s ease',
      }}>
        <div className="nav-inner" style={{
          maxWidth: 1280, margin: '0 auto', padding: '0 32px',
          display: 'flex', alignItems: 'center', gap: 24,
          height: 60,
        }}>
          {/* Logo + date */}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 0, textDecoration: 'none', flexShrink: 0 }}>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em', textTransform: 'uppercase', color: logoInk, lineHeight: 1, transition: 'color 0.3s' }}>NEG</span>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em', textTransform: 'uppercase', color: logoAccent, lineHeight: 1 }}>ITALY</span>
            <span style={{ display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.55rem', letterSpacing: '-0.01em', lineHeight: 1.05, marginLeft: 3, paddingTop: 2, alignSelf: 'flex-start' }}>
              <span style={{ color: logoAccent }}>20</span>
              <span style={{ color: logoYear, transition: 'color 0.3s' }}>26</span>
            </span>
          </Link>

          {dateLabel && (
            <span className="mono date-label" style={{
              fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase',
              color: dateColor, transition: 'color 0.3s',
              whiteSpace: 'nowrap',
            }}>
              {dateLabel}
            </span>
          )}

          {/* Desktop nav */}
          <nav style={{ display: 'flex', gap: 0, alignItems: 'center', marginLeft: 'auto' }} className="desktop-nav">
            {staticLinks.map(({ href, label }) => {
              const active = isActive(href);
              return (
                <Link key={href} href={href} className="nav-link" data-active={active}
                  style={{ color: active ? 'var(--neg-ink)' : linkColor }}>
                  {label}
                </Link>
              );
            })}

            {sports.map((sport) => {
              const theme  = getSportTheme(sport.name);
              const active = pathname.startsWith(`/sports/${sport.id}`);
              return (
                <Link
                  key={sport.id}
                  href={`/sports/${sport.id}`}
                  className="nav-link"
                  data-active={active}
                  style={{ color: active ? 'var(--neg-ink)' : linkColor }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: theme.color, display: 'inline-block', flexShrink: 0 }} />
                  {sport.name}
                </Link>
              );
            })}

            {trailingLinks.map(({ href, label }) => {
              const active = isActive(href);
              return (
                <Link key={href} href={href} className="nav-link" data-active={active}
                  style={{ color: active ? 'var(--neg-ink)' : linkColor }}>
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile toggle */}
          <button aria-label="Toggle menu" onClick={() => setOpen((o) => !o)} className="mobile-menu-btn"
            style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', padding: 6, color: 'var(--neg-ink)', marginLeft: 'auto' }}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {open && (
          <div style={{ borderTop: '1px solid rgba(0,0,0,0.08)', background: '#ffffff', padding: '8px 24px 20px' }}>
            {[...staticLinks, ...sports.map((s) => ({ href: `/sports/${s.id}`, label: s.name, _sport: s })), ...trailingLinks].map((link) => {
              const active = isActive(link.href);
              const sport  = '_sport' in link ? link._sport as Sport : undefined;
              const theme  = sport ? getSportTheme(sport.name) : null;
              return (
                <Link key={link.href} href={link.href} onClick={() => setOpen(false)} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '13px 4px',
                  fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.82rem',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                  color: active ? 'var(--neg-ink)' : 'rgba(0,0,0,0.5)',
                  textDecoration: 'none',
                  borderBottom: '1px solid rgba(0,0,0,0.07)',
                }}>
                  {theme && <span style={{ width: 8, height: 8, borderRadius: '50%', background: theme.color, flexShrink: 0 }} />}
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}



        <style>{`
          .nav-link {
            position: relative;
            padding: 8px 12px;
            font-family: var(--font-heading);
            font-size: 12px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            white-space: nowrap;
            transition: color 0.15s;
          }
          /* underline for active/hovered links */
          .nav-link::after {
            content: '';
            position: absolute;
            left: 12px; right: 12px; bottom: 2px;
            height: 2px;
            background: var(--neg-ink);
            transform: scaleX(0);
            transform-origin: left;
            transition: transform 0.22s cubic-bezier(0.2, 0.6, 0.2, 1);
          }
          .nav-link[data-active="true"]::after,
          .nav-link:hover::after { transform: scaleX(1); }

          @media (max-width: 900px) {
            .date-label { display: none !important; }
          }
          @media (max-width: 820px) {
            .desktop-nav { display: none !important; }
            .mobile-menu-btn { display: flex !important; }
            .nav-inner { padding: 0 20px !important; }
          }
        `}</style>
      </header>

      <div style={{ height: 64 }} aria-hidden="true" />
    </>
  );
}
