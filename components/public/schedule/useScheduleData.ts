'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCurrentEdition } from '@/lib/edition';
import { subscribeMatches, subscribeSports, subscribeSections } from '@/lib/firestore';
import type { Match, Sport, Section } from '@/types';
import {
  parseDateKey,
  parseTime,
} from '../_time';
import { computeDayLabel, type ScheduleEvent } from './helpers';

export type { ScheduleEvent };

export interface ScheduleDay {
  date: string;
  events: ScheduleEvent[];
  label: string;
}

export interface UseScheduleDataResult {
  scheduleByDay: ScheduleDay[];
  sportMap: Map<string, Sport>;
  sectionMap: Map<string, Section>;
  activeDaySports: Sport[];
  visibleEvents: ScheduleEvent[];
  eventsByTime: [string, ScheduleEvent[]][];
  activeDay: string | null;
  activeSport: string;
  setActiveSport: (id: string) => void;
  handleDayChange: (date: string) => void;
}

export function useScheduleData(): UseScheduleDataResult {
  const { editionId } = useCurrentEdition();
  const [matches, setMatches] = useState<Match[]>([]);
  const [sports, setSports] = useState<Sport[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [activeSport, setActiveSport] = useState<string>('all');

  useEffect(() => {
    if (!editionId) return;
    const unsubM = subscribeMatches(editionId, setMatches);
    const unsubSp = subscribeSports(editionId, setSports);
    const unsubSec = subscribeSections(editionId, setSections);
    return () => { unsubM(); unsubSp(); unsubSec(); setMatches([]); setSports([]); setSections([]); };
  }, [editionId]);

  const sportMap = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, s])), [sections]);

  const scheduleByDay = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const m of matches) {
      const key = parseDateKey(m.datetime);
      const sport = sportMap.get(m.sportId);
      const evt: ScheduleEvent = {
        time: parseTime(m.datetime),
        sportId: m.sportId,
        sportName: sport?.name ?? 'Unknown sport',
        sportIcon: sport?.icon ?? '',
        stage: m.stage,
        venue: m.venue,
        teamAId: m.teamAId,
        teamBId: m.teamBId,
        scoreA: m.scoreA,
        scoreB: m.scoreB,
        status: m.status,
        statType: sport?.statType,
        sets: m.sets,
      };
      const arr = groups.get(key);
      if (arr) arr.push(evt); else groups.set(key, [evt]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, events]) => ({
        date,
        events: events.sort((a, b) => a.time.localeCompare(b.time)),
        label: computeDayLabel(events),
      }));
  }, [matches, sportMap]);

  // First day is active by default until the user picks another — derived, no effect.
  const activeDay = selectedDay ?? scheduleByDay[0]?.date ?? null;

  const activeDaySports = useMemo(() => {
    const day = scheduleByDay.find((d) => d.date === activeDay);
    if (!day) return [];
    const seen = new Set<string>();
    return day.events
      .filter((e) => { if (seen.has(e.sportId)) return false; seen.add(e.sportId); return true; })
      .map((e) => sportMap.get(e.sportId))
      .filter(Boolean) as Sport[];
  }, [scheduleByDay, activeDay, sportMap]);

  const visibleEvents = useMemo(() => {
    const day = scheduleByDay.find((d) => d.date === activeDay);
    if (!day) return [];
    return activeSport === 'all'
      ? day.events
      : day.events.filter((e) => e.sportId === activeSport);
  }, [scheduleByDay, activeDay, activeSport]);

  const eventsByTime = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const ev of visibleEvents) {
      const arr = groups.get(ev.time);
      if (arr) arr.push(ev); else groups.set(ev.time, [ev]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [visibleEvents]);

  const handleDayChange = (date: string) => {
    setSelectedDay(date);
    setActiveSport('all');
  };

  return {
    scheduleByDay,
    sportMap,
    sectionMap,
    activeDaySports,
    visibleEvents,
    eventsByTime,
    activeDay,
    activeSport,
    setActiveSport,
    handleDayChange,
  };
}
