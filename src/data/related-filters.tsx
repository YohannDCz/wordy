/**
 * The "Filter related words" settings (letter difference or syllable count;
 * by default, at most 6 letters of difference)
 * for the Synonyms / Antonyms tabs. Shared so the desktop sidebar and the
 * word page use the same values, and kept while the user moves between words.
 */
import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { RelatedWord } from './api';

export type FilterMode = 'letters' | 'syllables';

export const SYLLABLE_CHOICES = ['1', '2', '3', '4', '5+'] as const;
export type SyllableChoice = (typeof SYLLABLE_CHOICES)[number];
/** The slider's last value, which lets every word through ("any"). */
export const MAX_LETTER_DIFF = 12;
// Half the synonyms in the dictionaries are 6 or fewer letters away from their word.
const DEFAULT_LETTER_DIFF = 6;

/** Letters only, lowercase, accents dropped: "Porte-clés" → "porteclés" → "portecles". */
function lettersOf(word: string): string {
  return word
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}]/gu, '');
}

const distances = new Map<string, number>();

/**
 * How many letters differ between two words: the letters to change, add or
 * remove to turn one into the other (Levenshtein distance), on the letters
 * only and ignoring accents. night → light = 1, beau → joli = 4.
 */
export function letterDifference(a: string, b: string): number {
  const x = lettersOf(a);
  const y = lettersOf(b);
  const key = x < y ? `${x}|${y}` : `${y}|${x}`;
  const known = distances.get(key);
  if (known !== undefined) return known;
  let previous = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const current = [i];
    for (let j = 1; j <= y.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  const distance = previous[y.length];
  if (distances.size > 5000) distances.clear();
  distances.set(key, distance);
  return distance;
}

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
  const [mode, setMode] = useState<FilterMode>('letters');
  const [letterDiff, setLetterDiff] = useState(DEFAULT_LETTER_DIFF);
  const [syllables, setSyllables] = useState<SyllableChoice>('3');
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

/** Whether a related word passes the filters, compared with the looked-up word. */
export function matchesRelatedFilters(
  word: RelatedWord,
  baseWord: string,
  { mode, letterDiff, syllables }: Pick<RelatedFilters, 'mode' | 'letterDiff' | 'syllables'>,
): boolean {
  if (mode === 'letters') return letterDiff >= MAX_LETTER_DIFF || letterDifference(word.word, baseWord) <= letterDiff;
  if (!word.syllables) return false;
  return syllables === '5+' ? word.syllables >= 5 : word.syllables === Number(syllables);
}

/** Related words, closest to the looked-up word first (fewest letters of difference); ties keep their order. */
export function byLetterDifference<T extends { word: string }>(words: T[], baseWord: string): T[] {
  return words
    .map((w, i) => ({ w, i, d: letterDifference(w.word, baseWord) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
    .map(({ w }) => w);
}
