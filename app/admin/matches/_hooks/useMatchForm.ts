'use client';

import { useMemo, useState } from 'react';
import { saveMatch, deleteMatch, autoAssignKnockoutTeams, logAdminAction } from '@/lib/firestore';
import { recomputeAndSaveStandings } from '@/lib/recomputeStandings';
import { setsToTotals } from '@/lib/scoring';
import type { Match, MatchStatus, ScoreSet, Section, Sport } from '@/types';
import { type FormState, BLANK_FORM } from '../matches.helpers';
import { useConfirm, useNotify } from '@/app/admin/_components/FeedbackProvider';

export function useMatchForm({
  editionId,
  matches,
  sports,
  sections,
}: {
  editionId: string | null;
  matches: Match[];
  sports: Sport[];
  sections: Section[];
}) {
  const ask = useConfirm();
  const notify = useNotify();
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sections that are assigned to the currently-selected sport, for the modal's team pickers.
  const teamOptions = useMemo(() => {
    if (!form.sportId) return sections;
    return sections.filter((s) => s.sportIds.includes(form.sportId));
  }, [form.sportId, sections]);

  function openAdd() {
    setEditId(null);
    setForm({
      ...BLANK_FORM,
      sportId: sports[0]?.id ?? '',
    });
    setError(null);
    setShowModal(true);
  }

  function openEdit(m: Match) {
    setEditId(m.id);
    setForm({
      sportId: m.sportId,
      teamAId: m.teamAId,
      teamBId: m.teamBId,
      stage: m.stage,
      venue: m.venue,
      datetime: m.datetime,
    });
    setError(null);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditId(null);
    setError(null);
  }

  async function triggerRecompute(nextMatches: Match[]) {
    if (!editionId) return;
    try {
      for (const sport of sports) {
        await autoAssignKnockoutTeams(editionId, sport.id, nextMatches, sport.statType);
      }
      await recomputeAndSaveStandings(nextMatches, sports, sections, editionId);
    } catch (e) {
      // Non-blocking — the Cloud Function fallback will recompute server-side.
      console.error('Standings recompute failed:', e);
      notify('The change was saved, but the standings could not be updated from here. The server recomputes them shortly; if they look wrong after a minute, reload the page.');
    }
  }

  async function handleSave() {
    if (!editionId) return;
    if (!form.sportId) { setError('Select a sport.'); return; }
    if (!form.teamAId || !form.teamBId) { setError('Select both teams.'); return; }
    if (form.teamAId === form.teamBId) { setError('Teams must be different.'); return; }
    if (!form.datetime) { setError('Date & time required.'); return; }
    if (!form.stage) { setError('Select a stage.'); return; }

    setSaving(true);
    setError(null);
    try {
      const existing = editId ? matches.find((m) => m.id === editId) : null;
      const payload: Omit<Match, 'id'> = {
        editionId,
        sportId: form.sportId,
        teamAId: form.teamAId,
        teamBId: form.teamBId,
        stage: form.stage.trim(),
        venue: form.venue.trim(),
        datetime: form.datetime,
        status: existing?.status ?? 'upcoming',
        scoreA: existing?.scoreA ?? 0,
        scoreB: existing?.scoreB ?? 0,
      };
      const savedId = await saveMatch(payload, editId ?? undefined);
      await logAdminAction(editId ? 'update' : 'create', 'match', savedId, { after: payload });
      const savedMatch: Match = { ...payload, id: savedId };
      const next = editId
        ? matches.map((m) => (m.id === editId ? savedMatch : m))
        : [...matches, savedMatch];
      closeModal();
      await triggerRecompute(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  }

  async function handleStatusChange(id: string, status: MatchStatus) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      await saveMatch({ ...m, status }, id);
      await logAdminAction('update', 'match', id, { before: { status: m.status }, after: { status } });
      const next = matches.map((x) => (x.id === id ? { ...x, status } : x));
      await triggerRecompute(next);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not update status.');
    }
  }

  async function handleScoreChange(id: string, scoreA: number, scoreB: number) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      await saveMatch({ ...m, scoreA, scoreB }, id);
      await logAdminAction('update', 'match', id, {
        before: { scoreA: m.scoreA, scoreB: m.scoreB },
        after: { scoreA, scoreB },
      });
      const next = matches.map((x) => (x.id === id ? { ...x, scoreA, scoreB } : x));
      await triggerRecompute(next);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not save score.');
    }
  }

  async function handleSetScoreChange(id: string, sets: ScoreSet[]) {
    const m = matches.find((x) => x.id === id);
    if (!m) return;
    try {
      const totals = setsToTotals(sets);
      await saveMatch({ ...m, sets, scoreA: totals.scoreA, scoreB: totals.scoreB }, id);
      await logAdminAction('update', 'match', id, {
        before: { sets: m.sets ?? [], scoreA: m.scoreA, scoreB: m.scoreB },
        after: { sets, scoreA: totals.scoreA, scoreB: totals.scoreB },
      });
      const next = matches.map((x) =>
        x.id === id ? { ...x, sets, scoreA: totals.scoreA, scoreB: totals.scoreB } : x
      );
      await triggerRecompute(next);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not save score.');
    }
  }

  async function handleDelete(m: Match) {
    if (!(await ask({ title: 'Delete match?', message: 'Delete this match?', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await deleteMatch(m.id);
      await logAdminAction('delete', 'match', m.id, { before: { ...m } });
      const next = matches.filter((x) => x.id !== m.id);
      await triggerRecompute(next);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not delete.');
    }
  }

  return {
    showModal,
    editId,
    form,
    setForm,
    saving,
    error,
    teamOptions,
    openAdd,
    openEdit,
    closeModal,
    handleSave,
    handleStatusChange,
    handleScoreChange,
    handleSetScoreChange,
    handleDelete,
  };
}
