'use client';

import {
  Shuffle, Save, CheckCircle2, AlertTriangle, Zap, RotateCcw, AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useDraw } from './_hooks/useDraw';
import { DrawSlotGrid } from './_components/DrawSlotGrid';

export default function DrawPage() {
  const {
    editionId,
    editionLoading,
    sports,
    activeSport,
    sportSections,
    sportDraw,
    config,
    duplicates,
    filled,
    total,
    hasChanges,
    saving,
    applying,
    feedback,
    setSelectedSport,
    updateSlot,
    randomize,
    clearAll,
    handleSave,
    handleApply,
  } = useDraw();

  if (editionLoading) {
    return <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return (
      <div className="card" style={{ display: 'flex', gap: 16, alignItems: 'flex-start', maxWidth: 640 }}>
        <AlertCircle size={22} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <h2 style={{ fontSize: '1.05rem', margin: '0 0 6px' }}>No current edition set</h2>
          <p style={{ color: 'var(--neg-grey)', fontSize: '0.9rem', margin: '0 0 16px' }}>
            The draw belongs to an edition. Create one and mark it as current first.
          </p>
          <Link href="/admin/edition" className="btn-primary" style={{ fontSize: '0.85rem', padding: '8px 16px' }}>
            Go to Edition Management
          </Link>
        </div>
      </div>
    );
  }

  const currentSport = sports.find((s) => s.id === activeSport);

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Draw</h1>
          <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Assign sections to group positions for each sport. The draw determines the match schedule.
          </p>
        </div>
      </div>

      {/* Sport tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {sports.map((s) => (
          <button key={s.id} onClick={() => setSelectedSport(s.id)}
            style={{
              minHeight: 'var(--tap)', padding: '7px 16px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: '0.85rem',
              background: activeSport === s.id ? 'var(--neg-cyan)' : 'var(--neg-off)',
              color: activeSport === s.id ? 'var(--on-accent)' : 'var(--neg-grey)',
              fontWeight: activeSport === s.id ? 700 : 500,
              transition: 'all 0.15s',
            }}>
            {s.icon} {s.name}
          </button>
        ))}
      </div>

      {/* Action bar */}
      {config && (
        <div style={{
          display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center',
        }}>
          <button className="btn-ghost" onClick={randomize} style={{ fontSize: '0.82rem', padding: '7px 14px' }}>
            <Shuffle size={14} /> Randomize
          </button>
          <button className="btn-ghost" onClick={clearAll} style={{ fontSize: '0.82rem', padding: '7px 14px' }}>
            <RotateCcw size={14} /> Clear
          </button>
          <div style={{ flex: 1 }} />
          <span style={{ fontSize: '0.82rem', color: 'var(--neg-grey)' }}>
            {filled}/{total} assigned
            {duplicates.size > 0 && (
              <span style={{ color: 'var(--danger)', marginLeft: 8 }}>
                Duplicates
              </span>
            )}
          </span>
          <button className="btn-primary" onClick={handleSave} disabled={saving || !hasChanges}
            style={{ fontSize: '0.82rem', padding: '7px 14px' }}>
            <Save size={14} /> {saving ? 'Saving…' : 'Save Draw'}
          </button>
          <button className="btn-primary" onClick={handleApply} disabled={applying}
            style={{ fontSize: '0.82rem', padding: '7px 14px', background: 'var(--neg-green)' }}>
            <Zap size={14} /> {applying ? 'Applying…' : 'Apply to Matches'}
          </button>
        </div>
      )}

      {/* Feedback */}
      {feedback && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '12px 18px', marginBottom: 20,
          background: feedback.kind === 'success' ? 'color-mix(in srgb, var(--neg-green) 10%, transparent)' : 'color-mix(in srgb, var(--neg-pink) 6%, transparent)',
          border: `1px solid ${feedback.kind === 'success' ? 'color-mix(in srgb, var(--neg-green) 30%, transparent)' : 'color-mix(in srgb, var(--neg-pink) 30%, transparent)'}`,
          borderRadius: 'var(--radius-md)',
          fontSize: '0.88rem', color: 'var(--neg-dark)',
        }}>
          {feedback.kind === 'success'
            ? <CheckCircle2 size={16} color="var(--neg-green)" />
            : <AlertTriangle size={16} color="var(--neg-magenta)" />}
          {feedback.message}
        </div>
      )}

      {/* Groups */}
      {config && (
        <DrawSlotGrid
          config={config}
          currentSport={currentSport}
          sportDraw={sportDraw}
          sportSections={sportSections}
          duplicates={duplicates}
          updateSlot={updateSlot}
        />
      )}

      {sports.length === 0 && (
        <div className="card" style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '40px 20px' }}>
          <AlertCircle size={22} color="var(--neg-orange)" style={{ marginBottom: 8 }} />
          <div style={{ fontSize: '0.9rem' }}>
            No sports found. <Link href="/admin/seed" style={{ color: 'var(--accent-ink)' }}>Seed demo data</Link> or{' '}
            <Link href="/admin/sports" style={{ color: 'var(--accent-ink)' }}>add sports</Link> first.
          </div>
        </div>
      )}
    </div>
  );
}
