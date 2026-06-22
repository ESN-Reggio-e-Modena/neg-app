'use client';

import { useState } from 'react';
import { AlertTriangle, Database, Trash2, CheckCircle2 } from 'lucide-react';
import { seedDemoData, wipeDemoData, DEMO_EDITION_ID, type SeedSummary } from '@/lib/seed';

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; action: 'seed' | 'wipe' }
  | { kind: 'done'; action: 'seed' | 'wipe'; summary?: SeedSummary }
  | { kind: 'error'; message: string };

export default function SeedPage() {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function handleSeed() {
    if (!confirm(`This will replace any data under edition "${DEMO_EDITION_ID}" with fresh demo data, and set it as the current edition. Continue?`)) return;
    setStatus({ kind: 'running', action: 'seed' });
    try {
      const summary = await seedDemoData({ setAsCurrent: true });
      setStatus({ kind: 'done', action: 'seed', summary });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Seed failed.' });
    }
  }

  async function handleWipe() {
    if (!confirm(`This will delete the demo edition "${DEMO_EDITION_ID}" and all of its sports, sections, matches and standings. Continue?`)) return;
    setStatus({ kind: 'running', action: 'wipe' });
    try {
      await wipeDemoData();
      setStatus({ kind: 'done', action: 'wipe' });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Wipe failed.' });
    }
  }

  const running = status.kind === 'running';

  return (
    <div style={{ maxWidth: 720 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Seed demo data</h1>
        <p style={{ color: 'var(--ieg-grey)', margin: 0, fontSize: '0.9rem' }}>
          Populate the database with a sample edition so every page has something to show.
        </p>
      </div>

      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 12,
        padding: '14px 18px', marginBottom: 24,
        background: 'rgba(244,121,32,0.06)',
        border: '1px solid rgba(244,121,32,0.3)',
        borderRadius: 'var(--radius-md)',
        fontSize: '0.88rem', color: 'var(--ieg-dark)',
      }}>
        <AlertTriangle size={18} color="var(--ieg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          All demo data is scoped to the edition ID{' '}
          <code style={{ background: 'var(--ieg-off)', padding: '1px 6px', borderRadius: 4 }}>{DEMO_EDITION_ID}</code>{' '}
          — seeding and wiping do not touch any other edition you may have created.
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.05rem', marginTop: 0, marginBottom: 6 }}>What this creates</h2>
        <ul style={{ color: 'var(--ieg-grey)', fontSize: '0.9rem', margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
          <li>1 edition — <strong>IEG 2026, Porto</strong> (28–31 May 2026), marked as current</li>
          <li>3 sports — Volleyball (10 teams · 2 groups), Basketball (6 · 1 group), Futsal (7 · 1 group)</li>
          <li>12 sections — Poland, Switzerland, Italy, Germany, Sweden, Portugal, Romania, Netherlands, Montpellier, Barcelona, Rome, Denmark</li>
          <li>61 matches — group stage + SF + 3rd + Final per sport, all upcoming with slot-placeholder teams</li>
          <li>Use the <a href="/admin/draw" style={{ color: 'var(--ieg-cyan)' }}>Draw page</a> to assign sections to group positions, then <strong>Apply to Matches</strong></li>
        </ul>
      </div>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <button className="btn-primary" onClick={handleSeed} disabled={running}>
          <Database size={16} /> {running && status.action === 'seed' ? 'Seeding…' : 'Seed demo data'}
        </button>
        <button className="btn-ghost" onClick={handleWipe} disabled={running}>
          <Trash2 size={16} /> {running && status.action === 'wipe' ? 'Wiping…' : 'Wipe demo data'}
        </button>
      </div>

      {status.kind === 'done' && status.action === 'seed' && status.summary && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '14px 18px',
          background: 'rgba(122,193,67,0.1)',
          border: '1px solid rgba(122,193,67,0.3)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--ieg-dark)',
        }}>
          <CheckCircle2 size={18} color="var(--ieg-green)" />
          Seeded <strong>{status.summary.sports}</strong> sports, <strong>{status.summary.sections}</strong> sections and <strong>{status.summary.matches}</strong> matches. Visit <a href="/" target="_blank" style={{ color: 'var(--ieg-cyan)' }}>the public site</a> to see the result.
        </div>
      )}

      {status.kind === 'done' && status.action === 'wipe' && (
        <div style={{
          padding: '14px 18px',
          background: 'rgba(0,174,239,0.06)',
          border: '1px solid rgba(0,174,239,0.2)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--ieg-dark)',
        }}>
          Demo data wiped.
        </div>
      )}

      {status.kind === 'error' && (
        <div style={{
          padding: '14px 18px',
          background: 'rgba(236,0,140,0.06)',
          border: '1px solid rgba(236,0,140,0.3)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--ieg-magenta)',
        }}>
          {status.message}
        </div>
      )}
    </div>
  );
}
