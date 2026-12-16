'use client';

import { useCurrentEdition } from '@/lib/edition';
import { subscribeSports } from '@/lib/firestore';
import { useEditionData } from '@/lib/hooks';
import type { Sport } from '@/types';
import { formatDateRangeMono } from '@/lib/time';
import Countdown from './hero/Countdown';
import HeroCityImage from './hero/HeroCityImage';
import './HeroSection.css';

export default function HeroSection() {
  const { edition, editionId } = useCurrentEdition();
  const sports = useEditionData<Sport[]>(editionId, subscribeSports, []);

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
            <span className="eyebrow" style={{ color: 'var(--neg-ink)', fontWeight: 700 }}>
              National Erasmus Games
            </span>
            {dateRange && (
              <>
                <span className="hero-dot" style={{ color: 'var(--ink-3)' }}>·</span>
                <span className="mono" style={{ fontSize: 13, color: 'var(--neg-mute)' }}>
                  {dateRange}
                </span>
              </>
            )}
            {activeSports.length > 0 && (
              <>
                <span className="hero-dot" style={{ color: 'var(--ink-3)' }}>·</span>
                <span className="mono" style={{ fontSize: 13, color: 'var(--neg-mute)' }}>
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
              margin: '16px 0 28px',
              textAlign: 'left'
            }}>
              Where passion
              <br />
              meets <span style={{ color: 'var(--accent-ink)' }}>unity</span>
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

    </section>
  );
}
