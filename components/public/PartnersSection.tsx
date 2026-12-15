'use client';

import Image from 'next/image';
import { useCurrentEdition } from '@/lib/edition';

/* ─── Fallback partner data (NEG-neutral) ────────────────────────────────── */

interface PartnerItem {
  name: string;
  src: string;
  href: string;
}

const FALLBACK_TIER_1: PartnerItem[] = [
  { name: 'ESN Italy',       src: '',                        href: 'https://www.esnitaly.org/'            },
  { name: 'Innocent Drinks', src: '/partners/innocent.png',  href: 'https://www.innocentdrinks.co.uk/'   },
  { name: 'Red Bull',        src: '/partners/redbull.png',   href: 'https://www.redbull.com/'             },
];

const FALLBACK_TIER_2: PartnerItem[] = [
  { name: 'Erasmus Student Network', src: '',                                   href: 'https://esn.org/'                          },
  { name: 'Comune di Cesenatico',    src: '',                                   href: 'https://www.cesenatico.it/'               },
  { name: 'Pilates Studio 22',       src: '/partners/Pilates__Studio_22.png',   href: 'https://www.instagram.com/pilatesstudio22/' },
  { name: 'PANS & Company',          src: '/partners/pans.png',                 href: 'https://www.pans.pt/'                     },
];

/* ─── Component ──────────────────────────────────────────────────────────── */

export default function PartnersSection() {
  const { edition } = useCurrentEdition();

  // When edition.partners is set and non-empty, split into two tiers by index;
  // else fall back to the hardcoded NEG-neutral constants above.
  const hasEditionPartners = !!(edition?.partners?.length);

  const tier1: PartnerItem[] = hasEditionPartners
    ? (edition!.partners!.slice(0, Math.ceil(edition!.partners!.length / 2)).map((p) => ({
        name: p.name,
        src: p.logoUrl ?? '',
        href: p.url ?? '#',
      })))
    : FALLBACK_TIER_1;

  const tier2: PartnerItem[] = hasEditionPartners
    ? (edition!.partners!.slice(Math.ceil(edition!.partners!.length / 2)).map((p) => ({
        name: p.name,
        src: p.logoUrl ?? '',
        href: p.url ?? '#',
      })))
    : FALLBACK_TIER_2;

  return (
    <section
      className="home-section partners-section"
      style={{ background: 'var(--neg-soft)', borderBottom: '1px solid var(--neg-line)' }}
    >
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 56, textAlign: 'center' }}>
          <div className="eyebrow">Partners &amp; Sponsors</div>
          <h2 style={{
            fontSize: 'clamp(1.8rem, 4vw, 3rem)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.05,
          }}>
            Those Who Make It Possible
          </h2>
          <p style={{
            fontFamily: 'var(--font-body)',
            fontSize: '1rem',
            color: 'var(--neg-mute)',
            maxWidth: 560,
            margin: '0 auto',
            lineHeight: 1.65,
          }}>
            The National Erasmus Games are proudly supported by
            these organisations and brands.
          </p>
        </div>

        {/* ── Tier 1 ── Large, full-colour, elevated cards */}
        <div className="partners-tier1">
          {tier1.map((p) => (
            <a
              key={p.name}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={p.name}
              className="partner-card partner-card--t1"
            >
              <div className="partner-logo-wrap">
                {p.src ? (
                  <Image
                    src={p.src}
                    alt={p.name}
                    fill
                    sizes="(max-width: 600px) 140px, 190px"
                    style={{ objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--neg-mute)', textAlign: 'center', padding: '0 8px' }}>
                    {p.name}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>

        {/* Divider */}
        <div className="partners-divider" />

        {/* ── Tier 2 ── Medium, slightly muted until hover */}
        <div className="partners-tier2">
          {tier2.map((p) => (
            <a
              key={p.name}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={p.name}
              className="partner-card partner-card--t2"
            >
              <div className="partner-logo-wrap">
                {p.src ? (
                  <Image
                    src={p.src}
                    alt={p.name}
                    fill
                    sizes="(max-width: 600px) 110px, 150px"
                    style={{ objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--neg-mute)', textAlign: 'center', padding: '0 6px' }}>
                    {p.name}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>

      </div>

      <style>{`
        /* ── Grid rows ──────────────────────────────────────────────────── */
        .partners-tier1 {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 20px;
        }
        .partners-tier2 {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 16px;
        }

        /* ── Shared card ────────────────────────────────────────────────── */
        .partner-card {
          background: var(--neg-paper);
          border: 1.5px solid var(--neg-line);
          border-radius: var(--radius-lg);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: box-shadow 0.22s ease, border-color 0.22s ease, transform 0.22s ease;
          cursor: pointer;
          flex-shrink: 0;
          text-decoration: none;
        }
        .partner-card:hover {
          box-shadow: var(--shadow-md);
          border-color: color-mix(in srgb, var(--neg-ink) 30%, transparent);
          transform: translateY(-3px);
        }

        /* ── Tier 1 — prominent ─────────────────────────────────────────── */
        .partner-card--t1 {
          width: 190px;
          height: 110px;
          padding: 20px 24px;
          box-shadow: var(--shadow-sm);
        }
        .partner-card--t1:hover {
          box-shadow: var(--shadow-lg);
        }

        /* ── Tier 2 — medium, slightly muted ───────────────────────────── */
        .partner-card--t2 {
          width: 150px;
          height: 88px;
          padding: 16px 20px;
          opacity: 0.82;
          transition: box-shadow 0.22s ease, border-color 0.22s ease,
                      transform 0.22s ease, opacity 0.22s ease;
        }
        .partner-card--t2:hover {
          opacity: 1;
        }

        /* ── Logo image wrapper ─────────────────────────────────────────── */
        .partner-logo-wrap {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* ── Divider ────────────────────────────────────────────────────── */
        .partners-divider {
          width: 60px;
          height: 2px;
          background: var(--neg-line);
          border-radius: 1px;
          margin: 36px auto;
        }

        /* ── Responsive ─────────────────────────────────────────────────── */
        @media (max-width: 600px) {
          .partner-card--t1 { width: 140px; height: 84px; padding: 14px 18px; }
          .partner-card--t2 { width: 114px; height: 68px; padding: 12px 16px; }
          .partners-tier1 { gap: 12px; }
          .partners-tier2 { gap: 10px; }
        }
      `}</style>
    </section>
  );
}
