'use client';

import { useState } from 'react';
import { AlertTriangle, Database, Trash2, CheckCircle2 } from 'lucide-react';
import { seedDemoData, wipeDemoData, DEMO_EDITION_ID, type SeedSummary } from './seed';
import { logAdminAction } from '@/lib/firestore';
import { useConfirm } from '@/app/admin/_components/FeedbackProvider';

type Status =
  | { kind: 'idle' }
  | { kind: 'running'; action: 'seed' | 'wipe' }
  | { kind: 'done'; action: 'seed' | 'wipe'; summary?: SeedSummary }
  | { kind: 'error'; message: string };

export default function SeedPage() {
  const ask = useConfirm();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function handleSeed() {
    if (!(await ask({ title: 'Seed demo data?', message: `This will replace demo data under edition "${DEMO_EDITION_ID}" with a fresh fictional dataset, and set it as the current edition. Never use it on a production project. Continue?`, confirmLabel: 'Seed demo data', danger: true }))) return;
    setStatus({ kind: 'running', action: 'seed' });
    try {
      const summary = await seedDemoData({ setAsCurrent: true });
      await logAdminAction('seed', 'edition', DEMO_EDITION_ID, {
        after: { sections: summary.sections, matches: summary.matches },
      });
      setStatus({ kind: 'done', action: 'seed', summary });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Seed failed.' });
    }
  }

  async function handleWipe() {
    if (!(await ask({ title: 'Wipe demo data?', message: `This will delete the demo edition "${DEMO_EDITION_ID}" and all of its sports, sections, matches and standings. Continue?`, confirmLabel: 'Wipe demo data', danger: true }))) return;
    setStatus({ kind: 'running', action: 'wipe' });
    try {
      await wipeDemoData();
      await logAdminAction('wipe', 'edition', DEMO_EDITION_ID);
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
        <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
          Populate the database with a sample edition so every page has something to show.
        </p>
      </div>

      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 12,
        padding: '14px 18px', marginBottom: 24,
        background: 'color-mix(in srgb, var(--neg-orange) 6%, transparent)',
        border: '1px solid color-mix(in srgb, var(--neg-orange) 30%, transparent)',
        borderRadius: 'var(--radius-md)',
        fontSize: '0.88rem', color: 'var(--neg-dark)',
      }}>
        <AlertTriangle size={18} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          Demo sections and matches use ids scoped to the edition ID{' '}
          <code style={{ background: 'var(--neg-off)', padding: '1px 6px', borderRadius: 'var(--radius-sm)' }}>{DEMO_EDITION_ID}</code>.
          Seeding also sets <code>settings/current</code> to it and uses the fixed sport ids{' '}
          <code>sp-futsal</code>, <code>sp-volleyball</code>, <code>sp-basket</code>, <code>sp-beach</code> — it refuses
          to run if another edition owns one of those sports. Never run this page on a production project.
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: '1.05rem', marginTop: 0, marginBottom: 6 }}>What this creates</h2>
        <ul style={{ color: 'var(--neg-grey)', fontSize: '0.9rem', margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
          <li>1 edition — <strong>NEG 2027, Exampleville</strong> (28–30 May 2027), marked as current</li>
          <li>4 sports — Futsal 5v5 (13 teams · 4 groups), Volleyball 6v6 (13 teams · 3 groups), Street Basket 3v3 (11 teams · 2 groups), Beach Volley 3v3 (14 teams · 3 groups)</li>
          <li>Sections — fictional ESN sections competing across all 4 sports; multi-sport sections share one doc (noId groups multi-team entries)</li>
          <li>Group-stage round-robin fixtures + QF/SF/3rd/Final playoff skeletons per sport, all upcoming</li>
          <li>Sections are pre-assigned to groups — standings compute immediately after seed</li>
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
          background: 'color-mix(in srgb, var(--neg-green) 10%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-green) 30%, transparent)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--neg-dark)',
        }}>
          <CheckCircle2 size={18} color="var(--neg-green)" />
          Seeded <strong>{status.summary.sports}</strong> sports, <strong>{status.summary.sections}</strong> sections and <strong>{status.summary.matches}</strong> matches. Visit <a href="/" target="_blank" style={{ color: 'var(--accent-ink)' }}>the public site</a> to see the result.
        </div>
      )}

      {status.kind === 'done' && status.action === 'wipe' && (
        <div style={{
          padding: '14px 18px',
          background: 'color-mix(in srgb, var(--neg-blue) 6%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-blue) 20%, transparent)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--neg-dark)',
        }}>
          Demo data wiped.
        </div>
      )}

      {status.kind === 'error' && (
        <div style={{
          padding: '14px 18px',
          background: 'color-mix(in srgb, var(--neg-pink) 6%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-pink) 30%, transparent)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.9rem', color: 'var(--danger)',
        }}>
          {status.message}
        </div>
      )}
    </div>
  );
}
