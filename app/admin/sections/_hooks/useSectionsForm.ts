'use client';

import { useEffect, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import {
  subscribeSections, saveSection, deleteSection,
  subscribeSports,
  logAdminAction,
} from '@/lib/firestore';
import { makeNoId } from '@/lib/scoring';
import type { Section, Sport } from '@/types';
import { type FormState, BLANK_FORM } from '../sections.helpers';
import { useConfirm, useNotify } from '@/app/admin/_components/FeedbackProvider';

export type { FormState };

export function useSectionsForm() {
  const ask = useConfirm();
  const notify = useNotify();
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [sections, setSections] = useState<Section[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!editionId) return;
    const unsubSec = subscribeSections(editionId, setSections);
    const unsubSp = subscribeSports(editionId, setSports);
    return () => { unsubSec(); unsubSp(); setSections([]); setSports([]); };
  }, [editionId]);

  function openAdd() {
    setEditId(null);
    setForm(BLANK_FORM);
    setError(null);
    setShowModal(true);
  }

  function openEdit(s: Section) {
    setEditId(s.id);
    setForm({
      name: s.name,
      country: s.country,
      flagEmoji: s.flagEmoji,
      logoUrl: s.logoUrl,
      sportIds: [...s.sportIds],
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
    setSaving(true);
    setError(null);
    try {
      const payload = {
        editionId,
        name: form.name.trim(),
        country: form.country.trim(),
        flagEmoji: form.flagEmoji || '🏳️',
        logoUrl: form.logoUrl.trim(),
        sportIds: form.sportIds,
        noId: makeNoId(form.name),
      };
      const id = await saveSection(payload, editId ?? undefined);
      await logAdminAction(editId ? 'update' : 'create', 'section', id, { after: payload });
      closeModal();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  }

  async function handleDelete(s: Section) {
    if (!(await ask({ title: 'Remove section?', message: `Remove "${s.name}"? Matches involving this section will remain but show unknown team.`, confirmLabel: 'Remove', danger: true }))) return;
    try {
      await deleteSection(s.id);
      await logAdminAction('delete', 'section', s.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not delete.');
    }
  }

  function toggleSport(sportId: string) {
    setForm((prev) => ({
      ...prev,
      sportIds: prev.sportIds.includes(sportId)
        ? prev.sportIds.filter((x) => x !== sportId)
        : [...prev.sportIds, sportId],
    }));
  }

  return {
    editionId,
    editionLoading,
    sections,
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
    handleDelete,
    toggleSport,
  };
}
