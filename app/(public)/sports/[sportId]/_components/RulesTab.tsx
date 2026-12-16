'use client';
import type { Sport } from '@/types';
import { rulesLink } from '@/lib/siteConfig';

export function RulesTab({ sport, edition }: { sport: Sport; edition?: { rulesUrl?: string; rulesLabel?: string } | null }) {
  const rules = rulesLink(edition);

  if (!rules) {
    return (
      <div style={{
        border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)',
        padding: '28px 24px', background: 'var(--neg-paper)', color: 'var(--neg-mute)',
      }}>
        The rulebook has not been published yet.
      </div>
    );
  }
  const pdfUrl = rules.url;
  const fileName = rules.label;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header card */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 16,
        border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)',
        padding: '20px 24px',
        background: 'var(--neg-paper)',
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div className="eyebrow" style={{ color: 'var(--neg-mute)' }}>Official document</div>
          <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--neg-ink)' }}>{fileName}</div>
        </div>
        <a
          href={pdfUrl}
          download
          id={`rules-download-${sport.id}`}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            minHeight: 'var(--tap)', padding: '10px 20px',
            background: 'var(--neg-ink)', color: 'var(--neg-white)',
            borderRadius: 6, textDecoration: 'none',
            fontFamily: 'var(--font-heading)', fontWeight: 700,
            fontSize: 13, transition: 'opacity 0.15s',
            flexShrink: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.8')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download PDF
        </a>
      </div>

      {/* PDF viewer — hidden on mobile */}
      <div className="rules-pdf-viewer" style={{
        border: '1px solid var(--neg-line)', borderRadius: 'var(--radius-lg)',
        overflow: 'hidden', background: 'var(--neg-soft)',
      }}>
        <iframe
          src={`${pdfUrl}#toolbar=1&navpanes=0&scrollbar=1`}
          title={`${sport.name} Rules`}
          width="100%"
          style={{ display: 'block', height: 'clamp(500px, 75vh, 900px)', border: 'none' }}
        />
      </div>

    </div>
  );
}
