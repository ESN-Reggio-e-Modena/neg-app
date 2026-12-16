'use client';

import { useEffect, useState } from 'react';
import { subscribeSports, saveSport, deleteSport, logAdminAction } from '@/lib/firestore';
import type { Sport } from '@/types';
import { type FormState, BLANK_FORM } from '../sports.helpers';
import { useConfirm, useNotify } from '@/app/admin/_components/FeedbackProvider';

export function useSportsForm(editionId: string | null) {
  const ask = useConfirm();
  const notify = useNotify();
  const [sports, setSports] = useState<Sport[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) return;
    const unsub = subscribeSports(editionId, setSports);
    return () => { unsub(); setSports([]); };
  }, [editionId]);

  function openAdd() {
    setEditId(null);
    setForm({ ...BLANK_FORM });
    setError(null);
    setShowModal(true);
  }

  function openEdit(s: Sport) {
    setEditId(s.id);
    setForm({
      name: s.name,
      icon: s.icon,
      groups: s.groups.join('\n'),
      statType: s.statType,
      win: s.scoring.win,
      drawsAllowed: s.scoring.draw !== null,
      draw: s.scoring.draw ?? 1,
      advancing: s.advancing,
    });
    setError(null);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setEditId(null);
    setError(null);
  }

  async function handleSave() {
    if (!editionId) return;
    if (!form.name.trim()) { setError('Name is required.'); return; }

    // Parse groups: split on newlines and commas, trim, drop empties
    const parsedGroups = form.groups
      .split(/[\n,]/)
      .map((g) => g.trim())
      .filter(Boolean);
    // Validate
    if (parsedGroups.length === 0) { setError('At least one group is required.'); return; }
    const groups = parsedGroups;
    const winVal = Number(form.win);
    if (!Number.isInteger(winVal) || winVal <= 0) { setError('Win points must be a positive integer.'); return; }
    const advancingVal = Number(form.advancing);
    if (!Number.isInteger(advancingVal) || advancingVal <= 0) { setError('Advancing must be a positive integer.'); return; }
    if (form.drawsAllowed) {
      const drawVal = Number(form.draw);
      if (!Number.isInteger(drawVal) || drawVal < 0) { setError('Draw points must be a non-negative integer.'); return; }
    }

    setSaving(true);
    setError(null);
    try {
      const existing = editId ? sports.find((s) => s.id === editId) : null;
      const payload = {
        editionId,
        name: form.name.trim(),
        icon: form.icon || '🏆',
        groups,
        scoring: {
          win: Number(form.win),
          draw: form.drawsAllowed ? Number(form.draw) : null,
        },
        statType: form.statType,
        advancing: Number(form.advancing),
        active: existing?.active ?? true,
      };
      const id = await saveSport(payload, editId ?? undefined);
      await logAdminAction(editId ? 'update' : 'create', 'sport', id, { after: payload });
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  }

  async function toggleActive(s: Sport) {
    try {
      await saveSport({ ...s, active: !s.active }, s.id);
      await logAdminAction('update', 'sport', s.id, { before: { active: s.active }, after: { active: !s.active } });
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not toggle.');
    }
  }

  async function handleDelete(s: Sport) {
    if (!(await ask({ title: 'Delete sport?', message: `Delete "${s.name}"? Matches already created for this sport will remain but be orphaned.`, confirmLabel: 'Delete', danger: true }))) return;
    try {
      await deleteSport(s.id);
      await logAdminAction('delete', 'sport', s.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not delete.');
    }
  }

  return {
    sports,
    showModal,
    editId,
    form,
    setForm,
    saving,
    error,
    openAdd,
    openEdit,
    closeModal,
    handleSave,
    toggleActive,
    handleDelete,
  };
}
