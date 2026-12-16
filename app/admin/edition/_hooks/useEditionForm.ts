'use client';

import { useEffect, useState } from 'react';
import {
  subscribeEditions,
  saveEdition,
  deleteEdition,
  setCurrentEditionId,
  subscribeCurrentEditionId,
  logAdminAction,
} from '@/lib/firestore';
import type { Edition } from '@/types';
import { useConfirm } from '@/app/admin/_components/FeedbackProvider';
import {
  type FormState,
  BLANK_FORM,
  EMPTY_ARRAY_JSON,
  toFormState,
  toJsonString,
  parseJsonArray,
} from '../edition.helpers';

export type { FormState };

export function useEditionForm() {
  const ask = useConfirm();
  const [editions, setEditions] = useState<Edition[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(BLANK_FORM);
  const [tagline, setTagline] = useState('');
  const [rulesUrl, setRulesUrl] = useState('');
  const [rulesLabel, setRulesLabel] = useState('');
  const [venuesJson, setVenuesJson] = useState(EMPTY_ARRAY_JSON);
  const [organizersJson, setOrganizersJson] = useState(EMPTY_ARRAY_JSON);
  const [partnersJson, setPartnersJson] = useState(EMPTY_ARRAY_JSON);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsubEditions = subscribeEditions((list) => {
      setEditions(list.sort((a, b) => b.year - a.year));
      setReady(true);
    });
    const unsubCurrent = subscribeCurrentEditionId((id) => setCurrentId(id));
    return () => { unsubEditions(); unsubCurrent(); };
  }, []);

  function loadJsonFields(e: Edition) {
    setTagline(e.tagline ?? '');
    setRulesUrl(e.rulesUrl ?? '');
    setRulesLabel(e.rulesLabel ?? '');
    setVenuesJson(toJsonString(e.venues));
    setOrganizersJson(toJsonString(e.organizers));
    setPartnersJson(toJsonString(e.partners));
    setJsonError(null);
  }

  // The edition the form should reflect: the explicit selection, or — on first
  // load, before anything is selected — the current edition, else the newest.
  const targetEdition =
    (selectedId ? editions.find((e) => e.id === selectedId) : undefined) ??
    (!selectedId && ready ? (editions.find((e) => e.id === currentId) ?? editions[0]) : undefined);

  // Load the form from that edition whenever it changes externally (another tab
  // writes, or first load) AND the user isn't mid-edit. Adjust during render
  // rather than a useEffect, so the compiler can optimize.
  const [loadedFrom, setLoadedFrom] = useState<Edition | null>(null);
  if (targetEdition && !dirty && targetEdition !== loadedFrom) {
    setLoadedFrom(targetEdition);
    if (selectedId !== targetEdition.id) setSelectedId(targetEdition.id);
    setForm(toFormState(targetEdition));
    loadJsonFields(targetEdition);
  }

  function handleChange<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setJustSaved(false);
    setError(null);
  }

  async function handleSelectEdition(id: string) {
    if (dirty && !(await ask({ title: 'Discard changes?', message: 'Discard unsaved changes?', confirmLabel: 'Discard', danger: true }))) return;
    const target = editions.find((e) => e.id === id);
    if (!target) return;
    setSelectedId(id);
    setForm(toFormState(target));
    loadJsonFields(target);
    setDirty(false);
    setJustSaved(false);
  }

  async function handleNewEdition() {
    if (dirty && !(await ask({ title: 'Discard changes?', message: 'Discard unsaved changes?', confirmLabel: 'Discard', danger: true }))) return;
    setSelectedId(null);
    setForm({ ...BLANK_FORM, year: new Date().getFullYear() });
    setTagline('');
    setRulesUrl('');
    setRulesLabel('');
    setVenuesJson(EMPTY_ARRAY_JSON);
    setOrganizersJson(EMPTY_ARRAY_JSON);
    setPartnersJson(EMPTY_ARRAY_JSON);
    setJsonError(null);
    setDirty(true);
    setJustSaved(false);
  }

  async function handleSave() {
    setJsonError(null);

    // Parse and validate JSON array fields before touching Firestore.
    // ponytail: no `throw` inside try/catch — React Compiler can't lower it. Parse, then array-check after.
    const parsedVenues = parseJsonArray(venuesJson);
    if (!parsedVenues) { setJsonError('Venues: invalid JSON or not an array.'); return; }
    const parsedOrganizers = parseJsonArray(organizersJson);
    if (!parsedOrganizers) { setJsonError('Organizers: invalid JSON or not an array.'); return; }
    const parsedPartners = parseJsonArray(partnersJson);
    if (!parsedPartners) { setJsonError('Partners: invalid JSON or not an array.'); return; }

    const payload: FormState = {
      ...form,
      ...(tagline.trim() ? { tagline: tagline.trim() } : {}),
      ...(rulesUrl.trim() ? { rulesUrl: rulesUrl.trim() } : {}),
      ...(rulesLabel.trim() ? { rulesLabel: rulesLabel.trim() } : {}),
      venues: parsedVenues as Edition['venues'],
      organizers: parsedOrganizers as Edition['organizers'],
      partners: parsedPartners as Edition['partners'],
    };

    setSaving(true);
    setError(null);
    try {
      const id = await saveEdition(payload, selectedId ?? undefined);
      await logAdminAction(selectedId ? 'update' : 'create', 'edition', id, { after: payload });
      setSelectedId(id);
      setDirty(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.');
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!selectedId) return;
    if (!(await ask({ title: 'Delete edition?', message: 'Delete this edition? Sports, sections and matches for it will remain but become orphaned.', confirmLabel: 'Delete', danger: true }))) return;
    try {
      await deleteEdition(selectedId);
      await logAdminAction('delete', 'edition', selectedId);
      if (currentId === selectedId) {
        // Nothing to switch to automatically — admin must pick a new current.
      }
      setSelectedId(null);
      setForm(BLANK_FORM);
      setDirty(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.');
    }
  }

  async function handleSetCurrent() {
    if (!selectedId) return;
    try {
      await setCurrentEditionId(selectedId);
      await logAdminAction('set-current', 'settings', selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not set current edition.');
    }
  }

  function handleTaglineChange(value: string) {
    setTagline(value);
    setDirty(true);
    setJustSaved(false);
  }

  function handleRulesUrlChange(value: string) {
    setRulesUrl(value);
    setDirty(true);
    setJustSaved(false);
  }

  function handleRulesLabelChange(value: string) {
    setRulesLabel(value);
    setDirty(true);
    setJustSaved(false);
  }

  function handleVenuesJsonChange(value: string) {
    setVenuesJson(value);
    setDirty(true);
    setJustSaved(false);
    setJsonError(null);
  }

  function handleOrganizersJsonChange(value: string) {
    setOrganizersJson(value);
    setDirty(true);
    setJustSaved(false);
    setJsonError(null);
  }

  function handlePartnersJsonChange(value: string) {
    setPartnersJson(value);
    setDirty(true);
    setJustSaved(false);
    setJsonError(null);
  }

  const isNew = selectedId === null;
  const isCurrent = selectedId !== null && selectedId === currentId;

  return {
    editions,
    currentId,
    selectedId,
    form,
    tagline,
    rulesUrl,
    rulesLabel,
    venuesJson,
    organizersJson,
    partnersJson,
    jsonError,
    dirty,
    saving,
    justSaved,
    error,
    isNew,
    isCurrent,
    handleChange,
    handleSelectEdition,
    handleNewEdition,
    handleSave,
    handleDelete,
    handleSetCurrent,
    handleTaglineChange,
    handleRulesUrlChange,
    handleRulesLabelChange,
    handleVenuesJsonChange,
    handleOrganizersJsonChange,
    handlePartnersJsonChange,
  };
}
