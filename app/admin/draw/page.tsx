'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle, Save, CheckCircle2, AlertTriangle, Zap, RotateCcw, AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeSports, subscribeSections, saveDraw, subscribeDraw,
  applyDrawToMatches,
} from '@/lib/firestore';
import type { DrawMap } from '@/lib/firestore';
import { DRAW_CONFIG } from '@/lib/seed';
import type { Sport, Section } from '@/types';

export default function DrawPage() {
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [draw, setDraw] = useState<DrawMap>({});
  const [savedDraw, setSavedDraw] = useState<DrawMap | null>(null);
  const [activeSport, setActiveSport] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  // Subscribe to data
  useEffect(() => {
    if (!editionId) { setSports([]); setSections([]); return; }
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    const unsubDraw = subscribeDraw(editionId, (d) => {
      setSavedDraw(d);
      if (d) setDraw(d);
    });
    return () => { unsubSp(); unsubSec(); unsubDraw(); };
  }, [editionId]);

  // Auto-select first sport
  useEffect(() => {
    if (sports.length > 0 && !activeSport) {
      setActiveSport(sports[0].id);
    }
  }, [sports, activeSport]);

  // Sections filtered by the active sport
  const sportSections = useMemo(() => {
    if (!activeSport) return [];
    return sections.filter((s) => s.sportIds.includes(activeSport));
  }, [activeSport, sections]);

  // Current sport's draw config
  const config = activeSport ? DRAW_CONFIG[activeSport] : null;

  // Current sport's draw state
  const sportDraw = activeSport ? (draw[activeSport] ?? {}) : {};

  // Check for duplicate assignments in current sport
  const duplicates = useMemo(() => {
    const assigned = Object.values(sportDraw).filter(Boolean);
    const seen = new Set<string>();
    const dupes = new Set<string>();
    for (const id of assigned) {
      if (seen.has(id)) dupes.add(id);
      seen.add(id);
    }
    return dupes;
  }, [sportDraw]);

  // Count how many slots are filled vs total for the active sport
  const { filled, total } = useMemo(() => {
    if (!config) return { filled: 0, total: 0 };
    let t = 0, f = 0;
    for (const slots of Object.values(config.groups)) {
      t += slots.length;
      for (const slot of slots) {
        if (sportDraw[slot]) f++;
      }
    }
    return { filled: f, total: t };
  }, [config, sportDraw]);

  // Has unsaved changes?
  const hasChanges = JSON.stringify(draw) !== JSON.stringify(savedDraw ?? {});

  function updateSlot(slotId: string, sectionId: string) {
    setDraw((prev) => ({
      ...prev,
      [activeSport!]: {
        ...(prev[activeSport!] ?? {}),
        [slotId]: sectionId,
      },
    }));
    setFeedback(null);
  }

  function randomize() {
    if (!config || !activeSport) return;
    const available = [...sportSections];
    // Shuffle using Fisher-Yates
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    const newDraw: Record<string, string> = {};
    let idx = 0;
    for (const slots of Object.values(config.groups)) {
      for (const slot of slots) {
        newDraw[slot] = available[idx]?.id ?? '';
        idx++;
      }
    }
    setDraw((prev) => ({
      ...prev,
      [activeSport]: newDraw,
    }));
    setFeedback(null);
  }

  function clearAll() {
    if (!config || !activeSport) return;
    const newDraw: Record<string, string> = {};
    for (const slots of Object.values(config.groups)) {
      for (const slot of slots) {
        newDraw[slot] = '';
      }
    }
    setDraw((prev) => ({
      ...prev,
      [activeSport]: newDraw,
    }));
    setFeedback(null);
  }

  async function handleSave() {
    if (!editionId) return;
    setSaving(true);
    setFeedback(null);
    try {
      await saveDraw(editionId, draw);
      setFeedback({ kind: 'success', message: 'Draw saved successfully.' });
    } catch (e) {
      setFeedback({ kind: 'error', message: e instanceof Error ? e.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleApply() {
    if (!editionId) return;
    // Check that ALL sports have all slots filled
    let incomplete = false;
    for (const [sportId, cfg] of Object.entries(DRAW_CONFIG)) {
      const sportDrawData = draw[sportId] ?? {};
      for (const slots of Object.values(cfg.groups)) {
        for (const slot of slots) {
          if (!sportDrawData[slot]) {
            incomplete = true;
            break;
          }
        }
        if (incomplete) break;
      }
      if (incomplete) break;
    }
    if (incomplete) {
      setFeedback({ kind: 'error', message: 'All slots across all sports must be filled before applying.' });
      return;
    }
    if (!confirm('This will replace slot placeholders in ALL match documents with the assigned sections. Continue?')) return;

    setApplying(true);
    setFeedback(null);
    try {
      // Save first to ensure Firestore has the latest
      await saveDraw(editionId, draw);
      const count = await applyDrawToMatches(editionId, draw);
      setFeedback({ kind: 'success', message: `Draw applied! ${count} match(es) updated.` });
    } catch (e) {
      setFeedback({ kind: 'error', message: e instanceof Error ? e.message : 'Apply failed.' });
    } finally {
      setApplying(false);
    }
  }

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
          <button key={s.id} onClick={() => { setActiveSport(s.id); setFeedback(null); }}
            style={{
              padding: '7px 16px', borderRadius: 999, border: 'none', cursor: 'pointer', fontSize: '0.85rem',
              background: activeSport === s.id ? 'var(--neg-cyan)' : 'var(--neg-off)',
              color: activeSport === s.id ? '#fff' : 'var(--neg-grey)',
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
              <span style={{ color: 'var(--neg-magenta)', marginLeft: 8 }}>
                ⚠ Duplicates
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
          background: feedback.kind === 'success' ? 'rgba(122,193,67,0.1)' : 'rgba(236,0,140,0.06)',
          border: `1px solid ${feedback.kind === 'success' ? 'rgba(122,193,67,0.3)' : 'rgba(236,0,140,0.3)'}`,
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
        <div style={{
          display: 'grid',
          gridTemplateColumns: Object.keys(config.groups).length > 1
            ? 'repeat(auto-fit, minmax(340px, 1fr))'
            : '1fr',
          gap: 20,
        }}>
          {Object.entries(config.groups).map(([groupName, slots]) => (
            <div key={groupName} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{
                padding: '14px 20px',
                borderBottom: '1px solid rgba(0,0,0,0.06)',
                fontWeight: 700,
                fontSize: '0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}>
                {currentSport?.icon} {groupName}
              </div>
              <div style={{ padding: '8px 0' }}>
                {slots.map((slotId, idx) => {
                  const slotNum = slotId.split('-').pop();
                  const assignedId = sportDraw[slotId] ?? '';
                  const isDuplicate = assignedId && duplicates.has(assignedId);
                  const section = sections.find((s) => s.id === assignedId);

                  return (
                    <div key={slotId} style={{
                      display: 'grid',
                      gridTemplateColumns: '54px 1fr',
                      alignItems: 'center',
                      padding: '6px 20px',
                      borderBottom: idx < slots.length - 1 ? '1px solid rgba(0,0,0,0.03)' : undefined,
                    }}>
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                      }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          background: assignedId
                            ? (isDuplicate ? 'rgba(236,0,140,0.12)' : 'rgba(122,193,67,0.12)')
                            : 'var(--neg-off)',
                          color: assignedId
                            ? (isDuplicate ? 'var(--neg-magenta)' : 'var(--neg-green)')
                            : 'var(--neg-grey)',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                        }}>
                          {slotNum}
                        </span>
                      </div>
                      <select
                        className="form-select"
                        value={assignedId}
                        onChange={(e) => updateSlot(slotId, e.target.value)}
                        style={{
                          fontSize: '0.88rem',
                          padding: '8px 12px',
                          border: isDuplicate ? '1px solid var(--neg-magenta)' : undefined,
                        }}
                      >
                        <option value="">— Not assigned —</option>
                        {sportSections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.flagEmoji} {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {sports.length === 0 && (
        <div className="card" style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '40px 20px' }}>
          <AlertCircle size={22} color="var(--neg-orange)" style={{ marginBottom: 8 }} />
          <div style={{ fontSize: '0.9rem' }}>
            No sports found. <Link href="/admin/seed" style={{ color: 'var(--neg-cyan)' }}>Seed demo data</Link> or{' '}
            <Link href="/admin/sports" style={{ color: 'var(--neg-cyan)' }}>add sports</Link> first.
          </div>
        </div>
      )}
    </div>
  );
}
