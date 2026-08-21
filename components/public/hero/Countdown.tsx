'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { getTimeLeft, pad2 } from '@/lib/time';

interface CountdownProps {
  targetIso: string;
  startMs: number | null;
  endMs: number | null;
}

export default function Countdown({ targetIso, startMs, endMs }: CountdownProps) {
  const [now, setNow] = useState(0);

  // The clock: tick `now` once a second. `now === 0` is the pre-mount/SSR signal,
  // which keeps the time-dependent UI inert until hydration (no Date.now() in render).
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  // Derived from the ticking clock — no separate countdown effect.
  const mounted = now > 0;
  const time = useMemo(() => getTimeLeft(targetIso, now), [targetIso, now]);

  // Use openingCeremonyDate as the "go live" threshold; fall back to startDate if not set
  const ceremonyMs = targetIso ? new Date(targetIso).getTime() : startMs;
  const isFinished = mounted && !!endMs && now > endMs + 86_400_000;
  const isLive = mounted && !isFinished && !!ceremonyMs && now >= ceremonyMs;
  const showCountdown = mounted && !isLive && !isFinished && !!targetIso && time.total > 0;

  const units = [
    { value: time.days, label: 'Days' },
    { value: time.hours, label: 'Hours' },
    { value: time.minutes, label: 'Mins' },
    { value: time.seconds, label: 'Secs' },
  ];

  return (
    <div className="hero-widget-card">
      {!mounted && (
        <div style={{ height: 120, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--neg-mute)', fontSize: 13 }}>Loading status...</span>
        </div>
      )}

      {showCountdown && (
        <div className="hero-countdown-area">
          <div className="eyebrow" style={{ color: 'var(--neg-blue)', marginBottom: 16, letterSpacing: '0.15em', fontSize: 11 }}>
            Opening Ceremony countdown
          </div>
          <div className="hero-countdown-units">
            {units.map((u, i) => (
              <div key={u.label} className="hero-countdown-unit">
                <span
                  className="mono"
                  suppressHydrationWarning
                  style={{
                    fontSize: 'clamp(2rem, 5vw, 3.25rem)',
                    fontWeight: 700,
                    color: 'var(--neg-ink)',
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.03em',
                    lineHeight: 1,
                  }}
                >
                  {pad2(u.value)}
                </span>
                <span className="eyebrow" style={{ color: 'var(--neg-mute)', fontSize: 9, marginTop: 6, fontWeight: 500, letterSpacing: '0.05em' }}>
                  {u.label}
                </span>
                {i < units.length - 1 && (
                  <span className="hero-countdown-sep" aria-hidden="true">:</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {mounted && isLive && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14 }}>
          <span className="badge-live" style={{
            fontSize: 11,
            padding: '6px 14px',
            background: 'var(--neg-paper)',
            borderColor: 'var(--neg-pink)',
          }}>
            Live Now
          </span>
          <p style={{ color: 'var(--neg-mute)', fontSize: '0.98rem', margin: 0 }}>
            The games are under way! Follow live brackets and match schedule.
          </p>
          <Link href="/overall" className="btn-primary" style={{
            fontSize: 12,
            padding: '10px 18px',
          }}>
            View Leaderboard →
          </Link>
        </div>
      )}

      {mounted && isFinished && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14 }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)', letterSpacing: '0.15em' }}>
            Edition Concluded
          </div>
          <p style={{ color: 'var(--neg-mute)', fontSize: '0.98rem', margin: 0 }}>
            The matches have completed. View the final overall leaderboard.
          </p>
          <Link href="/overall" className="btn-primary" style={{
            fontSize: 12,
            padding: '10px 18px',
          }}>
            Final Standings →
          </Link>
        </div>
      )}

      {mounted && !isLive && !isFinished && !showCountdown && (
        <div style={{ padding: '8px 0' }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)', letterSpacing: '0.15em' }}>
            Dates to be announced
          </div>
          <p style={{ color: 'var(--neg-mute)', fontSize: '0.95rem', marginTop: 8, marginBottom: 0 }}>
            Stay tuned for the official dates of this edition.
          </p>
        </div>
      )}
    </div>
  );
}
