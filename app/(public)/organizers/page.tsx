import type { Metadata } from 'next';
import StaffList from './_components/StaffList';
import OCList from './_components/OCList';
import OrganizerHero from './_components/OrganizerHero';

export const metadata: Metadata = {
  title: 'Organizers — National Erasmus Games',
  description: 'Meet the Organizing Committee and the full team behind the National Erasmus Games.',
};

/* ─── Page ───────────────────────────────────────────────────────────────── */

export default function OrganizersPage() {
  return (
    <div
      className="organizers-shell"
      style={{ maxWidth: 1280, margin: '0 auto', padding: '64px 32px 120px' }}
    >
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <OrganizerHero />

      {/* ── Organizing Committee ─────────────────────────────────────── */}
      <section style={{ marginBottom: 96 }}>
        {/* Section label */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            marginBottom: 40,
          }}
        >
          <div
            style={{
              width: 3,
              height: 32,
              background: 'var(--neg-blue)',
              borderRadius: 2,
              flexShrink: 0,
            }}
          />
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Leadership
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.6rem, 3.5vw, 2.5rem)',
                lineHeight: 1.05,
              }}
            >
              Organizing Committee
            </h2>
          </div>
        </div>

        <OCList />
      </section>

      {/* Divider */}
      <hr className="hairline" style={{ marginBottom: 80 }} />

      {/* ── Staff Teams ──────────────────────────────────────────────── */}
      <section>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            marginBottom: 56,
          }}
        >
          <div
            style={{
              width: 3,
              height: 32,
              background: 'var(--neg-pink)',
              borderRadius: 2,
              flexShrink: 0,
            }}
          />
          <div>
            <div
              className="eyebrow"
              style={{ color: 'var(--t-magenta-ink)', marginBottom: 4 }}
            >
              Volunteers
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.6rem, 3.5vw, 2.5rem)',
                lineHeight: 1.05,
              }}
            >
              Staff Teams
            </h2>
          </div>
        </div>

        <StaffList />
      </section>

      {/* ── Scoped styles ──────────────────────────────────────────────── */}
      <style>{`
        .oc-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 16px;
        }
        .oc-card:hover {
          box-shadow: var(--shadow-lg);
          transform: translateY(-3px);
        }

        /* Responsive */
        @media (max-width: 1100px) {
          .oc-grid { grid-template-columns: repeat(4, 1fr); }
        }
        @media (max-width: 760px) {
          .organizers-shell { padding: 40px 16px 88px !important; }
          .oc-grid { grid-template-columns: repeat(3, 1fr); }
        }
        @media (max-width: 480px) {
          .oc-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>
    </div>
  );
}
