import type { Metadata } from 'next';
import Image from 'next/image';

export const metadata: Metadata = {
  title: 'Organizers — NEG Cesenatico 2026',
  description: 'Meet the Organizing Committee and the full team behind the National Erasmus Games Cesenatico 2026.',
};

/* ─── Data ──────────────────────────────────────────────────────────────── */

const OC = [
  {
    name: 'Gonçalo Sousa',
    role: 'Head of the OC',
    photo: '/volunteers/goncalo_sousa.jpeg',
    highlight: true,
  },
  {
    name: 'Maria João Silva',
    role: 'Vice Head of the OC',
    photo: '/volunteers/maria_joao_silva.jpeg',
  },
  {
    name: 'Filipe Cerqueira',
    role: 'Treasury',
    photo: '/volunteers/filipe_cerqueira.jpeg',
  },
  {
    name: 'Margarida Delduque',
    role: 'Logistics',
    photo: '/volunteers/margarida_delduque.jpg',
  },
  {
    name: 'Pedro Machado',
    role: 'Partnerships',
    photo: '/volunteers/pedro_machado.jpg',
  },
  {
    name: 'Tiago Moreira',
    role: 'Sports',
    photo: '/volunteers/tiago_moreira.jpeg',
  },
  {
    name: 'Heloísa Santos',
    role: 'Communication',
    photo: '/volunteers/heloisa_santos.jpg',
  },
  {
    name: 'Maria Miguel Santos',
    role: 'Social & Cultural Programme',
    photo: '/volunteers/maria_miguel_santos.png',
  },
];

interface StaffMember {
  name: string;
  photo?: string;
}

interface StaffTeam {
  team: string;
  accentVar: string;
  members: StaffMember[];
}

const STAFF: StaffTeam[] = [
  {
    team: 'Partnerships Team',
    accentVar: '--ieg-blue',
    members: [
      { name: 'José Cotrim', photo: '/volunteers/jose-cotrim.jpeg' },
      { name: 'Pedro Loureiro', photo: '/volunteers/pedro_loureiro.jpeg' },
    ],
  },
  {
    team: 'Communication Team',
    accentVar: '--ieg-pink',
    members: [
      { name: 'José Porto', photo: '/volunteers/jose_porto.jpeg' },
      { name: 'Lívia Bernardes', photo: '/volunteers/livia_bernardes.png' },
      { name: 'Marlon Gomes',    photo: '/volunteers/marlon_gomez.png' },
    ],
  },
  {
    team: 'Social & Cultural Team',
    accentVar: '--ieg-green',
    members: [
      { name: 'João Fernandes', photo: '/volunteers/joão_fernandes.png' },
      { name: 'Marta Mouta',    photo: '/volunteers/marta.png' },
    ],
  },
  {
    team: 'Logistics Team',
    accentVar: '--ieg-orange',
    members: [
      { name: 'Amanda Japiassu', photo: '/volunteers/amanda_japiassu.jpg' },
      { name: 'Bárbara Ferreira', photo: '/volunteers/barbara_ferreira.png' },
    ],
  },
  {
    team: 'IT',
    accentVar: '--ieg-ink',
    members: [
      { name: 'Adriano Machado', photo: '/volunteers/adriano_machado.jpg' },
    ],
  },
];

/* ─── Helpers ───────────────────────────────────────────────────────────── */

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */

function MemberCard({
  name,
  role,
  photo,
  priority,
}: {
  name: string;
  role?: string;
  photo?: string;
  priority?: boolean;
}) {
  return (
    <div
      className="oc-card"
      style={{
        position: 'relative',
        background: 'var(--ieg-paper)',
        border: '1.5px solid var(--ieg-line)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        transition: 'box-shadow 0.25s ease, transform 0.25s ease',
      }}
    >
      {/* Photo */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          paddingBottom: '100%',
          background: 'var(--ieg-soft)',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {photo ? (
          <Image
            src={photo}
            alt={name}
            fill
            sizes="(max-width: 640px) 90vw, (max-width: 1024px) 33vw, 280px"
            style={{ objectFit: 'cover', objectPosition: 'top center' }}
            priority={priority}
          />
        ) : (
          <div
            style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--ieg-soft)',
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: '2rem',
              color: 'var(--ieg-mute)',
              letterSpacing: '-0.02em',
            }}
          >
            {initials(name)}
          </div>
        )}
      </div>

      {/* Info */}
      <div style={{ padding: '16px 18px 18px', flex: 1 }}>
        {role && (
          <div
            className="eyebrow"
            style={{ color: 'var(--ieg-mute)', marginBottom: 5, fontSize: 10 }}
          >
            {role}
          </div>
        )}
        <div
          style={{
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
            fontSize: '1rem',
            color: 'var(--ieg-ink)',
            textTransform: 'uppercase',
            letterSpacing: '-0.01em',
            lineHeight: 1.1,
          }}
        >
          {name}
        </div>
      </div>
    </div>
  );
}



/* ─── Page ───────────────────────────────────────────────────────────────── */

export default function OrganizersPage() {
  return (
    <div
      className="organizers-shell"
      style={{ maxWidth: 1280, margin: '0 auto', padding: '64px 32px 120px' }}
    >
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div style={{ marginBottom: 80 }}>
        <div className="eyebrow" style={{ marginBottom: 12 }}>
          NEG Cesenatico 2026
        </div>
        <h1
          style={{
            fontSize: 'clamp(2.8rem, 7vw, 6rem)',
            lineHeight: 0.95,
            marginBottom: 20,
          }}
        >
          The Team
        </h1>
        <p
          style={{
            color: 'var(--ieg-mute)',
            fontSize: '1.05rem',
            maxWidth: 600,
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Meet the dedicated people making NEG Cesenatico 2026 a reality.
        </p>
      </div>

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
              background: 'var(--ieg-blue)',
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

        <div className="oc-grid">
          {OC.map((member, i) => (
            <MemberCard key={member.name} name={member.name} role={member.role} photo={member.photo} priority={i === 0} />
          ))}
        </div>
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
              background: 'var(--ieg-pink)',
              borderRadius: 2,
              flexShrink: 0,
            }}
          />
          <div>
            <div
              className="eyebrow"
              style={{ color: 'var(--ieg-pink)', marginBottom: 4 }}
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 56 }}>
          {STAFF.map(({ team, accentVar, members }) => (
            <div key={team}>
              {/* Team name */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 24,
                  paddingBottom: 16,
                  borderBottom: '1px solid var(--ieg-line)',
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: `var(${accentVar})`,
                    flexShrink: 0,
                  }}
                />
                <span
                  className="eyebrow"
                  style={{ color: `var(${accentVar})`, fontSize: 11 }}
                >
                  {team}
                </span>
              </div>

              {/* Members row */}
              <div className="oc-grid">
                {members.map((member) => (
                  <MemberCard key={member.name} name={member.name} photo={member.photo} />
                ))}
              </div>
            </div>
          ))}
        </div>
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
