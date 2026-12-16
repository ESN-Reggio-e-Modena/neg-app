'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports } from '@/lib/firestore';
import { useEditionData } from '@/lib/hooks';
import { getSportTheme } from '@/lib/sportTheme';
import { SITE, editionYear, yearDigits } from '@/lib/siteConfig';
import { useEscapeKey } from '@/lib/useEscapeKey';
import type { Sport } from '@/types';
import EsnLogo from './EsnLogo';

const staticLinks  = [{ href: '/', label: 'Home' }, { href: '/schedule', label: 'Schedule' }];
const trailingLinks = [{ href: '/overall', label: 'Leaderboard' }, { href: '/organizers', label: 'Organizers' }];

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEscapeKey(open, () => setOpen(false));

  const transparent = false;

  const { editionId, edition } = useCurrentEdition();
  const [yearHi, yearLo] = yearDigits(editionYear(edition));

  const allSports = useEditionData<Sport[]>(editionId, subscribeSports, []);
  const sports = useMemo(() => allSports.filter((s) => s.active), [allSports]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  // Dark text on white background
  const logoInk   = 'var(--neg-ink)';
  const logoAccent = 'var(--accent-ink)';
  const logoYear  = 'var(--neg-ink)';
  const linkColor = 'var(--ink-2)';

  return (
    <>
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
        background: transparent ? 'transparent' : 'var(--neg-white)',
        borderBottom: transparent ? '1px solid transparent' : '1px solid color-mix(in srgb, var(--ink) 8%, transparent)',
        transition: 'background 0.3s ease, border-color 0.3s ease',
      }}>
        <div className="esn-bar" aria-hidden="true" />
        <div className="nav-inner" style={{
          maxWidth: 1280, margin: '0 auto', padding: '0 32px',
          display: 'flex', alignItems: 'center', gap: 24,
          height: 60,
        }}>
          {/* ESN logo + NEG wordmark */}
          <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 0, minHeight: 'var(--tap)', textDecoration: 'none', flexShrink: 0 }}>
            <span className="nav-esn"><EsnLogo height={32} /></span>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em', color: logoInk, lineHeight: 1, transition: 'color 0.3s' }}>{SITE.shortName}</span>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.01em', color: logoAccent, lineHeight: 1 }}>{SITE.wordmarkSuffix}</span>
            <span style={{ display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.8125rem', letterSpacing: '-0.01em', lineHeight: 1.05, marginLeft: 3, paddingTop: 2, alignSelf: 'flex-start' }}>
              <span style={{ color: logoAccent }}>{yearHi}</span>
              <span style={{ color: logoYear, transition: 'color 0.3s' }}>{yearLo}</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }} className="desktop-nav">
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
            style={{ display: 'none', alignItems: 'center', justifyContent: 'center', width: 'var(--tap)', height: 'var(--tap)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: 'var(--neg-ink)', marginLeft: 'auto' }}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {/* Mobile menu */}
        {open && (
          <div style={{ borderTop: '1px solid color-mix(in srgb, var(--ink) 8%, transparent)', background: 'var(--neg-white)', padding: '8px 24px 20px' }}>
            {[...staticLinks, ...sports.map((s) => ({ href: `/sports/${s.id}`, label: s.name, _sport: s })), ...trailingLinks].map((link) => {
              const active = isActive(link.href);
              const sport  = '_sport' in link ? link._sport as Sport : undefined;
              const theme  = sport ? getSportTheme(sport.name) : null;
              return (
                <Link key={link.href} href={link.href} onClick={() => setOpen(false)} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '13px 4px',
                  fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '0.82rem',
                  color: active ? 'var(--neg-ink)' : 'var(--ink-2)',
                  textDecoration: 'none',
                  borderBottom: '1px solid color-mix(in srgb, var(--ink) 7%, transparent)',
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
            min-height: var(--tap);
            padding: 8px 8px;
            font-family: var(--font-heading);
            font-size: 0.8125rem;
            font-weight: 700;
            text-decoration: none;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            white-space: nowrap;
            transition: color 0.15s;
          }
          .nav-esn {
            display: flex;
            align-items: center;
            margin-right: 14px;
            padding-right: 14px;
            border-right: 1px solid var(--neg-line);
          }
          /* underline for active/hovered links */
          .nav-link::after {
            content: '';
            position: absolute;
            left: 8px; right: 8px; bottom: 2px;
            height: 2px;
            background: var(--neg-ink);
            transform: scaleX(0);
            transform-origin: left;
            transition: transform 0.22s cubic-bezier(0.2, 0.6, 0.2, 1);
          }
          .nav-link[data-active="true"]::after,
          .nav-link:hover::after { transform: scaleX(1); }

          /* Logo + 4 sports need ~1200px of header: below 1280px the menu button takes over */
          @media (max-width: 1279px) {
            .desktop-nav { display: none !important; }
            .mobile-menu-btn { display: flex !important; }
          }
          @media (max-width: 820px) {
            .nav-inner { padding: 0 20px !important; }
          }
        `}</style>
      </header>

      <div style={{ height: 68 }} aria-hidden="true" />
    </>
  );
}
