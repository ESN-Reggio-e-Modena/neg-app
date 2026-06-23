'use client';
import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import { computeGroupStandings, getGroupLabels, stageType, pointsFor, sportConfigOf, matchOutcome, groupColumns, groupDiffAndFor, advancingSectionIds, DEFAULT_CONFIG } from '@/lib/scoring';
import type { StatType } from '@/lib/scoring';
import { getSportTheme } from '@/lib/sportTheme';
import type { Match, Sport, Section } from '@/types';

export function useSportData(sportId: string) {
  const { editionId, edition, loading } = useCurrentEdition();

  const [matches,  setMatches]  = useState<Match[]>([]);
  const [sports,   setSports]   = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!editionId) return;
    const u1 = subscribeMatches(editionId, setMatches);
    const u2 = subscribeSports(editionId, setSports);
    const u3 = subscribeSections(editionId, setSections);
    return () => { u1(); u2(); u3(); setMatches([]); setSports([]); setSections([]); };
  }, [editionId]);

  const sectionMap   = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);
  const sport        = sports.find((s) => s.id === sportId);
  const sportMatches = useMemo(() => matches.filter((m) => m.sportId === sportId), [matches, sportId]);
  const theme        = sport ? getSportTheme(sport.name) : { color: '#545454', cssVar: 'var(--neg-mute)', vector: '' };

  const groupLabels = useMemo(() => getGroupLabels(sportMatches), [sportMatches]);
  const config = useMemo(() => (sport ? sportConfigOf(sport) : DEFAULT_CONFIG), [sport]);
  const advancing = useMemo(
    () => (sport && sportMatches.length > 0 ? advancingSectionIds(sportMatches, sport.advancing, config) : new Set<string>()),
    [sport, sportMatches, config],
  );
  const teamCount = useMemo(() => {
    const ids = new Set<string>();
    const skip = new Set(['BYE', 'TBD']);
    sportMatches.forEach((m) => { if (!skip.has(m.teamAId)) ids.add(m.teamAId); if (!skip.has(m.teamBId)) ids.add(m.teamBId); });
    return ids.size;
  }, [sportMatches]);
  const topVenue = useMemo(() => {
    const counts: Record<string, number> = {};
    sportMatches.forEach((m) => { if (m.venue) counts[m.venue] = (counts[m.venue] ?? 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  }, [sportMatches]);
  const playedCount   = sportMatches.filter((m) => m.status === 'finished').length;
  const liveCount     = sportMatches.filter((m) => m.status === 'live').length;
  const totalMatches  = sportMatches.length;

  return { editionId, edition, loading, matches, sectionMap, sport, sportMatches, theme, groupLabels, config, advancing, teamCount, topVenue, playedCount, liveCount, totalMatches };
}
