'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCurrentEdition } from '@/lib/edition';
import { SITE, editionPlace } from '@/lib/siteConfig';
import EsnLogo from './EsnLogo';

const footerLinks = [
  { href: '/', label: 'Overview' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/overall', label: 'Leaderboard' },
];

export default function Footer() {
  const { edition } = useCurrentEdition();
  return (
    <footer style={{
      borderTop: '1px solid var(--neg-line)',
      background: 'var(--neg-paper)',
      marginTop: 'auto',
    }}>
      <div style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '64px 32px 32px',
        display: 'grid',
        gridTemplateColumns: 'minmax(260px, 1.6fr) 1fr 1fr',
        gap: 48,
      }} className="footer-grid">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <Image src="/logo.png" alt="NEG" width={40} height={40} />
            <span style={{
              fontWeight: 600,
              fontSize: '1rem',
              letterSpacing: '-0.03em',
              color: 'var(--neg-ink)',
            }}>
              {SITE.name}
            </span>
          </div>
          <p style={{
            fontSize: '0.9rem',
            color: 'var(--neg-mute)',
            margin: 0,
            maxWidth: 340,
            lineHeight: 1.55,
          }}>
            Organised by {SITE.organiser.name}. Bringing Erasmus students together through sport.
          </p>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: 18 }}>Pages</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {footerLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="footer-link"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: 18 }}>Organised by</div>
          <div style={{ marginBottom: 12 }}><EsnLogo height={40} /></div>
          <div style={{ fontSize: '0.92rem', color: 'var(--neg-ink)' }}>{SITE.organiser.name}</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--neg-mute)', marginTop: 4 }}>
            {SITE.organiser.fullName}
          </div>
        </div>
      </div>

      <div style={{
        borderTop: '1px solid var(--neg-line)',
        padding: '20px 32px',
        maxWidth: 1280,
        margin: '0 auto',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
      }}>
        <div className="mono" style={{
          fontSize: '0.8125rem',
          color: 'var(--neg-mute)',
          }}>
          © {new Date().getFullYear()} {SITE.shortName} · All rights reserved
        </div>
        <div className="mono" style={{
          fontSize: '0.8125rem',
          color: 'var(--neg-mute)',
          }}>
          {editionPlace(edition)}
        </div>
      </div>

      <style>{`
        .footer-link {
          display: inline-flex;
          align-items: center;
          min-height: var(--tap);
          font-size: 0.92rem;
          color: var(--neg-mute);
          text-decoration: none;
          transition: color 0.15s;
          width: fit-content;
        }
        .footer-link:hover { color: var(--neg-ink); }
        @media (max-width: 720px) {
          .footer-grid {
            grid-template-columns: 1fr !important;
            gap: 40px !important;
          }
        }
      `}</style>
    </footer>
  );
}
