/**
 * The "Filter related words" settings (letter difference or syllable count)
 * for the Synonyms / Antonyms tabs. Shared so the desktop sidebar and the
 * word page use the same values, and kept while the user moves between words.
 */
import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { RelatedWord } from './api';

export type FilterMode = 'any' | 'letters' | 'syllables';

export const SYLLABLE_CHOICES = ['1', '2', '3', '4', '5+'] as const;
export type SyllableChoice = (typeof SYLLABLE_CHOICES)[number];
export const MAX_LETTER_DIFF = 8;

export interface RelatedFilters {
  mode: FilterMode;
  letterDiff: number;
  syllables: SyllableChoice;
  setMode: (mode: FilterMode) => void;
  setLetterDiff: (diff: number) => void;
  setSyllables: (choice: SyllableChoice) => void;
}

const RelatedFiltersContext = createContext<RelatedFilters | null>(null);

export function RelatedFiltersProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<FilterMode>('any');
  const [letterDiff, setLetterDiff] = useState(2);
  const [syllables, setSyllables] = useState<SyllableChoice>('2');
  const value = useMemo(
    () => ({
      mode,
      letterDiff,
      syllables,
      setMode,
      setLetterDiff: (diff: number) => setLetterDiff(Math.max(0, Math.min(MAX_LETTER_DIFF, diff))),
      setSyllables,
    }),
    [mode, letterDiff, syllables],
  );
  return <RelatedFiltersContext.Provider value={value}>{children}</RelatedFiltersContext.Provider>;
}

export function useRelatedFilters(): RelatedFilters {
  const value = useContext(RelatedFiltersContext);
  if (!value) throw new Error('useRelatedFilters needs a RelatedFiltersProvider');
  return value;
}

/** Whether a related word passes the filters, compared with the looked-up word's length. */
export function matchesRelatedFilters(
  word: RelatedWord,
  baseLetters: number,
  { mode, letterDiff, syllables }: Pick<RelatedFilters, 'mode' | 'letterDiff' | 'syllables'>,
): boolean {
  if (mode === 'letters') return Math.abs(word.letters - baseLetters) <= letterDiff;
  if (mode === 'syllables') {
    if (!word.syllables) return false;
    return syllables === '5+' ? word.syllables >= 5 : word.syllables === Number(syllables);
  }
  return true;
}
