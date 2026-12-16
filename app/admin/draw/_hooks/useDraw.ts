'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeSports, subscribeSections, saveDraw, subscribeDraw,
  applyDrawToMatches,
  logAdminAction,
} from '@/lib/firestore';
import type { DrawMap } from '@/lib/firestore';
import type { Sport, Section } from '@/types';
import { deriveDrawLayout, type DrawLayout } from '../draw.helpers';
import { useConfirm } from '@/app/admin/_components/FeedbackProvider';

export type DrawFeedback = { kind: 'success' | 'error'; message: string };

export interface UseDrawReturn {
  editionId: string | null;
  editionLoading: boolean;
  sports: Sport[];
  sections: Section[];
  draw: DrawMap;
  activeSport: string | null;
  selectedSport: string | null;
  sportSections: Section[];
  sportDraw: Record<string, string>;
  config: DrawLayout | null;
  duplicates: Set<string>;
  filled: number;
  total: number;
  hasChanges: boolean;
  saving: boolean;
  applying: boolean;
  feedback: DrawFeedback | null;
  setSelectedSport: (id: string) => void;
  updateSlot: (slotId: string, sectionId: string) => void;
  randomize: () => void;
  clearAll: () => void;
  handleSave: () => Promise<void>;
  handleApply: () => Promise<void>;
  setFeedback: (f: DrawFeedback | null) => void;
}

export function useDraw(): UseDrawReturn {
  const ask = useConfirm();
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [draw, setDraw] = useState<DrawMap>({});
  const [savedDraw, setSavedDraw] = useState<DrawMap | null>(null);
  const [selectedSport, setSelectedSportState] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState<DrawFeedback | null>(null);

  // Subscribe to data
  useEffect(() => {
    if (!editionId) return;
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    const unsubDraw = subscribeDraw(editionId, (d) => {
      setSavedDraw(d);
      if (d) setDraw(d);
    });
    return () => { unsubSp(); unsubSec(); unsubDraw(); setSports([]); setSections([]); };
  }, [editionId]);

  // Active sport defaults to the first one until the user picks another — derived, no effect.
  const activeSport = selectedSport ?? sports[0]?.id ?? null;

  // Sections filtered by the active sport
  const sportSections = useMemo(() => {
    if (!activeSport) return [];
    return sections.filter((s) => s.sportIds.includes(activeSport));
  }, [activeSport, sections]);

  // Current sport's draw layout, derived from the sport doc + assigned sections
  const config = useMemo(() => {
    const sport = sports.find((s) => s.id === activeSport);
    return sport ? deriveDrawLayout(sport, sections) : null;
  }, [activeSport, sports, sections]);

  // Current sport's draw state
  const sportDraw = useMemo(
    () => (activeSport ? (draw[activeSport] ?? {}) : {}),
    [activeSport, draw],
  );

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

  function setSelectedSport(id: string) {
    setSelectedSportState(id);
    setFeedback(null);
  }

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
    }
    setSaving(false);
  }

  async function handleApply() {
    if (!editionId) return;
    // Check that ALL active sports have all their derived slots filled
    let incomplete = false;
    for (const s of sports.filter((x) => x.active)) {
      const layout = deriveDrawLayout(s, sections);
      const sportDrawData = draw[s.id] ?? {};
      for (const slot of Object.values(layout.groups).flat()) {
        if (!sportDrawData[slot]) {
          incomplete = true;
          break;
        }
      }
      if (incomplete) break;
    }
    if (incomplete) {
      setFeedback({ kind: 'error', message: 'All slots across all sports must be filled before applying.' });
      return;
    }
    if (!(await ask({ title: 'Apply the draw?', message: 'This will replace slot placeholders in ALL match documents with the assigned sections. Continue?', confirmLabel: 'Apply draw', danger: true }))) return;

    setApplying(true);
    setFeedback(null);
    try {
      // Save first to ensure Firestore has the latest
      await saveDraw(editionId, draw);
      const count = await applyDrawToMatches(editionId, draw);
      await logAdminAction('apply-draw', 'draw', editionId, { after: { matchesUpdated: count } });
      setFeedback({ kind: 'success', message: `Draw applied! ${count} match(es) updated.` });
    } catch (e) {
      setFeedback({ kind: 'error', message: e instanceof Error ? e.message : 'Apply failed.' });
    }
    setApplying(false);
  }

  return {
    editionId,
    editionLoading,
    sports,
    sections,
    draw,
    activeSport,
    selectedSport,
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
    setFeedback,
  };
}
