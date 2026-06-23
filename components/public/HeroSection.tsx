'use client';

import { useEffect, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports, subscribeSections } from '@/lib/firestore';
import type { Sport, Section } from '@/types';
import { formatDateRangeMono } from './_time';
import Countdown from './hero/Countdown';
import HeroCityImage from './hero/HeroCityImage';

export default function HeroSection() {
  const { edition, editionId } = useCurrentEdition();
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) return;
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    return () => { unsubSp(); unsubSec(); setSports([]); setSections([]); };
  }, [editionId]);

  const targetIso = edition?.openingCeremonyDate ?? '';
  const startMs = edition?.startDate ? new Date(edition.startDate).getTime() : null;
  const endMs = edition?.endDate ? new Date(edition.endDate).getTime() : null;

  const activeSports = sports.filter((s) => s.active);
  const dateRange = edition?.startDate && edition?.endDate
    ? formatDateRangeMono(edition.startDate, edition.endDate)
    : '';

  return (
    <section className="hero-banner">
      <div className="hero-banner-content">
        {/* Left Column: Info & Countdown */}
        <div className="hero-left">
          {/* Eyebrow & Meta info row */}
          <div className="hero-eyebrow-row">
            <span className="eyebrow" style={{ color: 'var(--neg-ink)', letterSpacing: '0.14em', fontWeight: 700 }}>
              National Erasmus Games
            </span>
            {dateRange && (
              <>
                <span className="hero-dot" style={{ color: 'rgba(0,0,0,0.2)' }}>·</span>
                <span className="mono" style={{ fontSize: 11, letterSpacing: '0.1em', color: 'var(--neg-mute)' }}>
                  {dateRange}
                </span>
              </>
            )}
            {activeSports.length > 0 && (
              <>
                <span className="hero-dot" style={{ color: 'rgba(0,0,0,0.2)' }}>·</span>
                <span className="mono" style={{ fontSize: 11, letterSpacing: '0.1em', color: 'var(--neg-mute)' }}>
                  {String(activeSports.length).padStart(2, '0')} Sports
                </span>
              </>
            )}
          </div>

          {/* Title / Tagline */}
          {edition?.tagline ? (
            <h1 style={{
              fontSize: 'clamp(2.5rem, 5vw, 4.25rem)',
              fontWeight: 700,
              lineHeight: 1.05,
              color: 'var(--neg-ink)',
              textTransform: 'uppercase',
              margin: '16px 0 28px',
              textAlign: 'left'
            }}>
              {edition.tagline}
            </h1>
          ) : (
            <h1 style={{
              fontSize: 'clamp(2.5rem, 5vw, 4.25rem)',
              fontWeight: 700,
              lineHeight: 1.05,
              color: 'var(--neg-ink)',
              textTransform: 'uppercase',
              margin: '16px 0 28px',
              textAlign: 'left'
            }}>
              Where passion
              <br />
              meets <span style={{ color: 'var(--neg-blue)' }}>unity</span>
            </h1>
          )}

          {/* Countdown / status widget */}
          <Countdown targetIso={targetIso} startMs={startMs} endMs={endMs} />
        </div>

        {/* Right Column: host-city illustration (edition.coverImageUrl) with branded fallback */}
        <HeroCityImage
          coverImageUrl={edition?.coverImageUrl}
          city={edition?.city}
          year={edition?.year}
        />
      </div>

      <style>{`
        .hero-banner {
          position: relative;
          background: linear-gradient(135deg, #ffffff 0%, rgba(46, 49, 146, 0.04) 100%);
          display: flex;
          align-items: center;
          overflow: hidden;
          padding: 80px 0 100px;
          border-bottom: 1px solid var(--neg-line);
        }
        .hero-banner-content {
          display: grid;
          grid-template-columns: 1.1fr 0.9fr;
          gap: 64px;
          align-items: center;
          max-width: 1280px;
          width: 100%;
          margin: 0 auto;
          padding: 0 32px;
        }
        .hero-left {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          z-index: 2;
        }
        .hero-eyebrow-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .hero-dot {
          display: inline-block;
        }
        .hero-widget-card {
          width: 100%;
          max-width: 480px;
          background: #ffffff;
          border: 1.5px solid var(--neg-line);
          box-shadow: var(--shadow-md);
          border-radius: var(--radius-lg);
          padding: clamp(20px, 3vw, 28px);
        }
        .hero-countdown-area {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
        }
        .hero-countdown-units {
          display: flex;
          gap: 0;
          position: relative;
          width: 100%;
        }
        .hero-countdown-unit {
          display: flex;
          flex-direction: column;
          align-items: center;
          flex: 1;
          position: relative;
        }
        .hero-countdown-sep {
          position: absolute;
          right: -4px;
          top: 0px;
          font-size: clamp(1.5rem, 4vw, 2.5rem);
          color: var(--neg-line);
          font-weight: 300;
          line-height: 1;
          pointer-events: none;
        }
        .hero-right {
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 1;
        }
        .hero-image-container {
          position: relative;
          width: 100%;
          max-width: 500px;
          aspect-ratio: 4 / 3;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .hero-vector-image {
          width: 100%;
          height: 100%;
          object-fit: contain;
          filter: drop-shadow(0 12px 24px rgba(46, 49, 146, 0.1));
          transition: transform 0.3s ease;
        }
        .hero-vector-image:hover {
          transform: scale(1.02);
        }
        /* ponytail: CSS wordmark stands in when no edition.coverImageUrl is set — no broken image, no host-specific art */
        .hero-wordmark {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 2px;
          width: 100%;
          height: 100%;
          border-radius: 16px;
          background: linear-gradient(135deg, rgba(46, 49, 146, 0.06) 0%, rgba(46, 49, 146, 0.02) 100%);
          border: 1px solid var(--neg-line);
        }
        .hero-wordmark span {
          font-family: var(--font-heading);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: -0.01em;
          line-height: 1;
          font-size: clamp(2.5rem, 6vw, 4rem);
        }
        .hero-wordmark-neg { color: var(--neg-ink); }
        .hero-wordmark-italy { color: var(--neg-blue); }
        .hero-wordmark-year {
          color: var(--neg-mute);
          font-size: clamp(1rem, 2.5vw, 1.5rem) !important;
          letter-spacing: 0.15em !important;
          margin-top: 8px;
        }

        @media (max-width: 960px) {
          .hero-banner {
            padding: 60px 0 80px;
          }
          .hero-banner-content {
            grid-template-columns: 1fr;
            gap: 48px;
            text-align: left;
          }
          .hero-left {
            align-items: flex-start;
          }
          .hero-left h1 {
            text-align: left !important;
          }
          .hero-widget-card {
            max-width: 100%;
          }
          .hero-right {
            order: -1; /* show image first on mobile */
          }
          .hero-image-container {
            max-width: 360px;
            margin: 0 auto;
          }
        }
        @media (max-width: 480px) {
          .hero-banner {
            padding: 40px 0 60px;
          }
          .hero-banner-content {
            padding: 0 20px;
          }
          .hero-countdown-sep {
            display: none;
          }
        }
      `}</style>
    </section>
  );
}
