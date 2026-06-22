'use client';

import Link from 'next/link';
import Image from 'next/image';

const footerLinks = [
  { href: '/', label: 'Overview' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/overall', label: 'Leaderboard' },
];

export default function Footer() {
  return (
    <footer style={{
      borderTop: '1px solid var(--ieg-line)',
      background: 'var(--ieg-paper)',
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
            <Image src="/logo.png" alt="IEG" width={40} height={28} style={{ height: 'auto' }} />
            <span style={{
              fontWeight: 600,
              fontSize: '1rem',
              letterSpacing: '-0.03em',
              color: 'var(--ieg-ink)',
            }}>
              International Erasmus Games
            </span>
          </div>
          <p style={{
            fontSize: '0.9rem',
            color: 'var(--ieg-mute)',
            margin: 0,
            maxWidth: 340,
            lineHeight: 1.55,
          }}>
            Organised by ESN Porto. Bringing Erasmus students together through sport.
          </p>
        </div>

        <div>
          <div className="eyebrow" style={{ marginBottom: 18 }}>Pages</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
          <div style={{ fontSize: '0.92rem', color: 'var(--ieg-ink)' }}>ESN Porto</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--ieg-mute)', marginTop: 4 }}>
            Erasmus Student Network
          </div>
        </div>
      </div>

      <div style={{
        borderTop: '1px solid var(--ieg-line)',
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
          fontSize: '10px',
          color: 'var(--ieg-mute)',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
        }}>
          © {new Date().getFullYear()} IEG · All rights reserved
        </div>
        <div className="mono" style={{
          fontSize: '10px',
          color: 'var(--ieg-mute)',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
        }}>
          Porto · Portugal
        </div>
      </div>

      <style>{`
        .footer-link {
          font-size: 0.92rem;
          color: var(--ieg-mute);
          text-decoration: none;
          transition: color 0.15s;
          width: fit-content;
        }
        .footer-link:hover { color: var(--ieg-ink); }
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
