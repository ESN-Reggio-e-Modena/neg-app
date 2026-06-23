'use client';

import { useState } from 'react';
import type { Match, ScoreSet, Sport } from '@/types';

export function useInlineScore({
  editingScoreId,
  setEditingScoreId,
  matches,
  sports,
  onScoreChange,
  onSetScoreChange,
}: {
  editingScoreId: string | null;
  setEditingScoreId: React.Dispatch<React.SetStateAction<string | null>>;
  matches: Match[];
  sports: Sport[];
  onScoreChange: (id: string, scoreA: number, scoreB: number) => Promise<void>;
  onSetScoreChange: (id: string, sets: ScoreSet[]) => Promise<void>;
}) {
  const [tempScoreA, setTempScoreA] = useState<number>(0);
  const [tempScoreB, setTempScoreB] = useState<number>(0);
  const [tempSets, setTempSets] = useState<ScoreSet[]>([]);

  function handleStartEditScore(id: string, scoreA: number, scoreB: number) {
    setEditingScoreId(id);
    setTempScoreA(scoreA);
    setTempScoreB(scoreB);
    // Seed set editor for set-sport matches
    const match = matches.find((x) => x.id === id);
    const sport = sports.find((s) => s.id === match?.sportId);
    if (sport?.statType === 'sets') {
      if (match?.sets && match.sets.length > 0) {
        setTempSets(match.sets);
      } else if (match && (match.scoreA || match.scoreB)) {
        // finished match with no sets array — seed one set from totals
        setTempSets([{ scoreA: match.scoreA, scoreB: match.scoreB }]);
      } else {
        setTempSets([{ scoreA: 0, scoreB: 0 }]);
      }
    } else {
      setTempSets([]);
    }
  }

  function handleCancelEditScore() {
    setEditingScoreId(null);
  }

  async function handleSaveEditScore(id: string) {
    const match = matches.find((x) => x.id === id);
    const sport = sports.find((s) => s.id === match?.sportId);
    if (sport?.statType === 'sets') {
      // drop fully-empty trailing rows
      const cleanSets = [...tempSets];
      while (cleanSets.length > 0) {
        const last = cleanSets[cleanSets.length - 1];
        if (last.scoreA === 0 && last.scoreB === 0) cleanSets.pop();
        else break;
      }
      setEditingScoreId(null);
      await onSetScoreChange(id, cleanSets.length > 0 ? cleanSets : tempSets);
    } else {
      if (tempScoreA < 0 || tempScoreB < 0) return;
      setEditingScoreId(null);
      await onScoreChange(id, tempScoreA, tempScoreB);
    }
  }

  return {
    tempScoreA,
    tempScoreB,
    tempSets,
    setTempScoreA,
    setTempScoreB,
    setTempSets,
    handleStartEditScore,
    handleCancelEditScore,
    handleSaveEditScore,
  };
}
