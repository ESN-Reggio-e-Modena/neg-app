'use client';

import { useEffect, useMemo, useState } from 'react';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import { parseDateKey } from '@/components/public/_time';
import type { Match, MatchStatus, Section, Sport } from '@/types';

export function useMatchesData({
  editionId,
  clearEditScore,
}: {
  editionId: string | null;
  clearEditScore?: () => void;
}) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [filter, setFilter] = useState<'all' | MatchStatus>('all');

  // Day, Sport, and Search filters
  const [selectedDay, setSelectedDay] = useState<string | 'all'>('all');
  const [selectedSport, setSelectedSport] = useState<string | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (!editionId) return;
    const unsubM = subscribeMatches(editionId, setMatches);
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    return () => { unsubM(); unsubSp(); unsubSec(); setMatches([]); setSports([]); setSections([]); };
  }, [editionId]);

  // Cancel any in-progress score edit when a filter changes — done in the
  // handlers (below) rather than a useEffect, so the compiler can optimize.
  const changeFilter = (v: 'all' | MatchStatus) => { setFilter(v); clearEditScore?.(); };
  const changeDay = (v: string | 'all') => { setSelectedDay(v); clearEditScore?.(); };
  const changeSport = (v: string | 'all') => { setSelectedSport(v); clearEditScore?.(); };
  const changeSearch = (v: string) => { setSearchQuery(v); clearEditScore?.(); };

  // Extracted unique match days
  const matchDays = useMemo(() => {
    const days = new Set<string>();
    for (const m of matches) {
      if (m.datetime) {
        const key = parseDateKey(m.datetime);
        if (key) days.add(key);
      }
    }
    return Array.from(days).sort();
  }, [matches]);

  // Multi-tier filtering logic
  const filtered = useMemo(() => {
    return matches.filter((m) => {
      // 1. Status Filter
      if (filter !== 'all' && m.status !== filter) return false;

      // 2. Day Filter
      if (selectedDay !== 'all') {
        const dateKey = parseDateKey(m.datetime);
        if (dateKey !== selectedDay) return false;
      }

      // 3. Sport Filter
      if (selectedSport !== 'all' && m.sportId !== selectedSport) return false;

      // 4. Text Search Filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const sport = sports.find((s) => s.id === m.sportId);
        const teamA = sections.find((s) => s.id === m.teamAId);
        const teamB = sections.find((s) => s.id === m.teamBId);

        const sportName = sport?.name.toLowerCase() || '';
        const teamAName = teamA?.name.toLowerCase() || '';
        const teamBName = teamB?.name.toLowerCase() || '';
        const stage = m.stage.toLowerCase() || '';
        const venue = m.venue.toLowerCase() || '';

        const matchesQuery =
          sportName.includes(q) ||
          teamAName.includes(q) ||
          teamBName.includes(q) ||
          stage.includes(q) ||
          venue.includes(q);

        if (!matchesQuery) return false;
      }

      return true;
    });
  }, [matches, filter, selectedDay, selectedSport, searchQuery, sports, sections]);

  function clearFilters() {
    setFilter('all');
    setSelectedDay('all');
    setSelectedSport('all');
    setSearchQuery('');
    clearEditScore?.();
  }

  return {
    matches,
    sports,
    sections,
    filter,
    selectedDay,
    selectedSport,
    searchQuery,
    changeFilter,
    changeDay,
    changeSport,
    changeSearch,
    matchDays,
    filtered,
    clearFilters,
  };
}
