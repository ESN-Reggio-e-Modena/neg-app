'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, AlertCircle, Search } from 'lucide-react';
import { useCurrentEdition } from '@/lib/edition';
import NoCurrentEdition from '@/app/admin/_components/NoCurrentEdition';
import {
  formatDayShort,
  weekdayIndex,
  WEEKDAYS_LONG,
} from '@/lib/time';

import { useMatchesData } from './_hooks/useMatchesData';
import { useMatchForm } from './_hooks/useMatchForm';
import { useInlineScore } from './_hooks/useInlineScore';
import MatchRow from './_components/MatchRow';
import MatchCard from './_components/MatchCard';
import MatchFormModal from './_components/MatchFormModal';

export default function MatchesPage() {
  const { editionId, loading: editionLoading } = useCurrentEdition();
  const [editingScoreId, setEditingScoreId] = useState<string | null>(null);
  const clearEditScore = () => setEditingScoreId(null);

  const {
    matches, sports, sections,
    filter, selectedDay, selectedSport, searchQuery,
    changeFilter, changeDay, changeSport, changeSearch,
    matchDays, filtered, clearFilters,
  } = useMatchesData({ editionId, clearEditScore });

  const {
    showModal, editId, form, setForm, saving, error, teamOptions,
    openAdd, openEdit, closeModal, handleSave,
    handleStatusChange, handleScoreChange, handleSetScoreChange, handleDelete,
  } = useMatchForm({ editionId, matches, sports, sections });

  const {
    tempScoreA, tempScoreB, tempSets,
    setTempScoreA, setTempScoreB, setTempSets,
    handleStartEditScore, handleCancelEditScore, handleSaveEditScore,
  } = useInlineScore({
    setEditingScoreId,
    matches,
    sports,
    onScoreChange: handleScoreChange,
    onSetScoreChange: handleSetScoreChange,
  });

  if (editionLoading) {
    return <div style={{ color: 'var(--neg-grey)' }}>Loading…</div>;
  }
  if (!editionId) {
    return <NoCurrentEdition entity="matches" />;
  }

  const prerequisitesMissing = sports.length === 0 || sections.length < 2;

  return (
    <div>
      <div className="admin-page-header">
        <div>
          <h1 style={{ fontSize: '1.6rem', marginBottom: 4 }}>Matches</h1>
          <p style={{ color: 'var(--neg-grey)', margin: 0, fontSize: '0.9rem' }}>
            Create matches, enter results and manage live scores.
          </p>
        </div>
        <button className="btn-primary" onClick={openAdd} disabled={prerequisitesMissing}>
          <Plus size={16} /> Add Match
        </button>
      </div>

      {prerequisitesMissing && (
        <div style={{
          display: 'flex', alignItems: 'flex-start', gap: 10,
          padding: '14px 18px', marginBottom: 24,
          background: 'color-mix(in srgb, var(--neg-orange) 6%, transparent)',
          border: '1px solid color-mix(in srgb, var(--neg-orange) 30%, transparent)',
          borderRadius: 'var(--radius-md)',
          fontSize: '0.88rem', color: 'var(--neg-dark)',
        }}>
          <AlertCircle size={18} color="var(--neg-orange)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            You need at least one sport and two sections before creating matches.{' '}
            <Link href="/admin/sports" style={{ color: 'var(--accent-ink)' }}>Add sports</Link> ·{' '}
            <Link href="/admin/sections" style={{ color: 'var(--accent-ink)' }}>Add sections</Link>
          </div>
        </div>
      )}

      {/* Day Selector (Tabs) */}
      {matchDays.length > 0 && (
        <div className="day-tabs-scroll" style={{
          display: 'flex',
          gap: 12,
          overflowX: 'auto',
          paddingBottom: 12,
          marginBottom: 24,
          scrollbarWidth: 'thin',
        }}>
          <button
            onClick={() => changeDay('all')}
            style={{
              padding: '12px 20px',
              borderRadius: 'var(--radius-md)',
              border: `1.5px solid ${selectedDay === 'all' ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
              background: selectedDay === 'all' ? 'var(--neg-ink)' : 'var(--neg-paper)',
              color: selectedDay === 'all' ? 'var(--neg-white)' : 'var(--neg-ink)',
              cursor: 'pointer',
              textAlign: 'center',
              minWidth: 100,
              flexShrink: 0,
              transition: 'all 0.15s',
            }}
          >
            <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: selectedDay === 'all' ? 'color-mix(in srgb, currentColor 80%, transparent)' : 'var(--neg-mute)', marginBottom: 2 }}>
              All
            </div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
              Any Day
            </div>
          </button>
          {matchDays.map((day) => {
            const isActive = selectedDay === day;
            const wdIdx = weekdayIndex(day);
            return (
              <button
                key={day}
                onClick={() => changeDay(day)}
                style={{
                  padding: '12px 20px',
                  borderRadius: 'var(--radius-md)',
                  border: `1.5px solid ${isActive ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                  background: isActive ? 'var(--neg-ink)' : 'var(--neg-paper)',
                  color: isActive ? 'var(--neg-white)' : 'var(--neg-ink)',
                  cursor: 'pointer',
                  textAlign: 'center',
                  minWidth: 120,
                  flexShrink: 0,
                  transition: 'all 0.15s',
                }}
              >
                <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: isActive ? 'color-mix(in srgb, currentColor 80%, transparent)' : 'var(--neg-mute)', marginBottom: 2 }}>
                  {WEEKDAYS_LONG[wdIdx] || ''}
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                  {formatDayShort(day)}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Search and Filters Bar */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        background: 'var(--neg-paper)',
        border: '1.5px solid var(--neg-line)',
        borderRadius: 'var(--radius-lg)',
        padding: 20,
        marginBottom: 24,
      }}>
        {/* Search input & Status pills */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}>
          {/* Search Box */}
          <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
            <Search size={16} color="var(--neg-grey)" style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              pointerEvents: 'none',
            }} />
            <input
              type="text"
              placeholder="Search teams, venues, stage..."
              aria-label="Search matches"
              value={searchQuery}
              onChange={(e) => changeSearch(e.target.value)}
              className="form-input"
              style={{ paddingLeft: 36 }}
            />
          </div>

          {/* Status Filters */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['all', 'live', 'upcoming', 'finished'] as const).map((f) => (
              <button key={f} onClick={() => changeFilter(f)}
                style={{
                  minHeight: 'var(--tap)',
                  padding: '6px 14px',
                  borderRadius: 'var(--radius-xl)',
                  border: `1.5px solid ${filter === f ? 'var(--neg-blue)' : 'var(--neg-line)'}`,
                  cursor: 'pointer',
                  fontSize: '0.8125rem',
                  background: filter === f ? 'var(--neg-blue)' : 'transparent',
                  color: filter === f ? 'var(--on-accent)' : 'var(--neg-grey)',
                  fontWeight: filter === f ? 700 : 500,
                  transition: 'all 0.15s',
                }}>
                {f === 'all' ? 'All Statuses' : f.charAt(0).toUpperCase() + f.slice(1)}
                {f !== 'all' && (
                  <span style={{ marginLeft: 6, fontWeight: 400 }}>
                    {matches.filter((m) => m.status === f).length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Sport Filters */}
        <div style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
          borderTop: '1px solid var(--neg-line)',
          paddingTop: 16,
        }}>
          <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--neg-grey)', marginRight: 4 }}>Sport:</span>
          <button
            onClick={() => changeSport('all')}
            style={{
              minHeight: 'var(--tap)',
              padding: '5px 12px',
              borderRadius: 'var(--radius-xl)',
              border: `1.5px solid ${selectedSport === 'all' ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
              background: selectedSport === 'all' ? 'var(--neg-ink)' : 'transparent',
              color: selectedSport === 'all' ? 'var(--neg-white)' : 'var(--neg-grey)',
              fontSize: '0.8125rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            All Sports
          </button>
          {sports.map((sport) => {
            const isActive = selectedSport === sport.id;
            return (
              <button
                key={sport.id}
                onClick={() => changeSport(sport.id)}
                style={{
                  minHeight: 'var(--tap)',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xl)',
                  border: `1.5px solid ${isActive ? 'var(--neg-ink)' : 'var(--neg-line)'}`,
                  background: isActive ? 'var(--neg-ink)' : 'transparent',
                  color: isActive ? 'var(--neg-white)' : 'var(--neg-grey)',
                  fontSize: '0.8125rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {sport.icon && <span>{sport.icon}</span>}
                {sport.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="table-wrapper admin-desktop-table" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Match</th>
              <th>Team A</th>
              <th style={{ textAlign: 'center', width: '220px' }}>Score</th>
              <th>Team B</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <MatchRow key={m.id} match={m}
                sports={sports} sections={sections}
                isEditingScore={editingScoreId === m.id}
                tempScoreA={tempScoreA}
                tempScoreB={tempScoreB}
                tempSets={tempSets}
                onStartEditScore={handleStartEditScore}
                onCancelEditScore={handleCancelEditScore}
                onSaveEditScore={handleSaveEditScore}
                onTempScoreAChange={setTempScoreA}
                onTempScoreBChange={setTempScoreB}
                onTempSetsChange={setTempSets}
                onStatusChange={handleStatusChange}
                onEdit={openEdit}
                onDelete={handleDelete} />
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '40px 0' }}>
                  <div style={{ marginBottom: 12 }}>No matches found.</div>
                  <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.8125rem' }} onClick={clearFilters}>
                    Clear Filters
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="admin-mobile-list">
        {filtered.map((m) => (
          <MatchCard key={m.id} match={m}
            sports={sports} sections={sections}
            isEditingScore={editingScoreId === m.id}
            tempScoreA={tempScoreA}
            tempScoreB={tempScoreB}
            tempSets={tempSets}
            onStartEditScore={handleStartEditScore}
            onCancelEditScore={handleCancelEditScore}
            onSaveEditScore={handleSaveEditScore}
            onTempScoreAChange={setTempScoreA}
            onTempScoreBChange={setTempScoreB}
            onTempSetsChange={setTempSets}
            onStatusChange={handleStatusChange}
            onEdit={openEdit}
            onDelete={handleDelete} />
        ))}
        {filtered.length === 0 && (
          <div className="card" style={{ textAlign: 'center', color: 'var(--neg-grey)', padding: '30px 16px' }}>
            <div style={{ marginBottom: 12 }}>No matches found.</div>
            <button className="btn-ghost" style={{ padding: '6px 12px', fontSize: '0.8125rem' }} onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        )}
      </div>

      <MatchFormModal
        showModal={showModal}
        editId={editId}
        form={form}
        setForm={setForm}
        sports={sports}
        teamOptions={teamOptions}
        error={error}
        saving={saving}
        onClose={closeModal}
        onSave={handleSave}
      />
    </div>
  );
}
