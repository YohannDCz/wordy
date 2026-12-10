/**
 * The dictionaries listed in the sidebar (and the Search tab on phones), and
 * the answers of the ones that are not word pages.
 *
 *   English, French   word pages (definitions, related words, family…)
 *   Lexemes           a lemma and its inflected / alternative forms
 *   Phonemes          a word's sounds (CMU), homophones and rhymes
 *   Acronyms          acronyms, initialisms and abbreviations
 *   Abbreviations     the medical ones only
 *
 * Lexemes, Phonemes, Acronyms and Abbreviations read the English database.
 */
import type { FamilyType } from './api';

export type DictionaryId = 'lexemes' | 'phonemes' | 'acronyms' | 'medical' | 'french' | 'english';

export interface DictionaryInfo {
  id: DictionaryId;
  label: string;
  hint: string;
  /** What the search box asks for. */
  placeholder: string;
  /** Words to try, shown before anything is searched. */
  examples: string[];
}

export const DICTIONARIES: DictionaryInfo[] = [
  { id: 'lexemes', label: 'Lexemes', hint: '', placeholder: 'A word or one of its forms…', examples: ['ran', 'mice', 'better', 'children', 'went', 'bought'] },
  { id: 'phonemes', label: 'Phonemes', hint: '', placeholder: 'A word to hear…', examples: ['night', 'write', 'pair', 'though', 'station', 'flower'] },
  { id: 'acronyms', label: 'Acronyms', hint: '', placeholder: 'An acronym or what it stands for…', examples: ['ASAP', 'GPS', 'ATM', 'DIY', 'RSVP', 'NATO'] },
  { id: 'medical', label: 'Abbreviations', hint: 'medical', placeholder: 'A medical abbreviation…', examples: ['BP', 'MRI', 'ECG', 'COPD', 'ICU', 'IV'] },
  { id: 'french', label: 'French', hint: 'FR', placeholder: 'Un mot français…', examples: ['maison', 'incassable', 'casser', 'beau', 'heureux', 'éphémère'] },
  { id: 'english', label: 'English', hint: 'EN', placeholder: 'Look up a word...', examples: ['harmony', 'ephemeral', 'cosmic', 'vivid', 'prism', 'nebula'] },
];

export const DEFAULT_DICTIONARY: DictionaryId = 'english';

export function dictionaryInfo(id: DictionaryId): DictionaryInfo {
  return DICTIONARIES.find((d) => d.id === id) ?? DICTIONARIES[DICTIONARIES.length - 1];
}

export const isDictionaryId = (value: unknown): value is DictionaryId =>
  DICTIONARIES.some((d) => d.id === value);

/** English and French open word pages; the others have their own pages. */
export const isWordDictionary = (id: DictionaryId) => id === 'english' || id === 'french';

// ─── Lexemes ──────────────────────────────────────

export interface LexemeForm {
  form: string;
  /** Grammatical labels, e.g. ["past", "participle"]. */
  tags: string[];
}

export interface LexemeEntry {
  pos: string;
  gloss?: string;
  nature?: FamilyType;
}

export interface LexemeResult {
  kind: 'lexemes';
  query: string;
  /** The lemma the query belongs to ("run" for "ran"); the query itself when it is one. */
  lemma: string;
  found: boolean;
  entries: LexemeEntry[];
  forms: LexemeForm[];
  alternatives: LexemeForm[];
  /** Other lemmas the query is a form of ("left": "leave", "left"). */
  formOf: string[];
}

// ─── Phonemes ─────────────────────────────────────

export interface SoundWord {
  word: string;
  letters: number;
  syllables?: number;
}

export interface PhonemeResult {
  kind: 'phonemes';
  query: string;
  word: string;
  found: boolean;
  /** CMU ARPAbet, e.g. "N AY1 T". */
  phonemes?: string;
  ipa?: string;
  respelling?: string;
  syllables?: number;
  letters: number;
  /** The rhyming part: from the last stressed vowel, e.g. "AY1 T". */
  rhyme?: string;
  homophones: SoundWord[];
  rhymes: SoundWord[];
}

// ─── Acronyms and abbreviations ───────────────────

export interface AbbreviationMeaning {
  abbr: string;
  expansion: string;
  /** The full form when Wiktionary links it ("magnetic resonance imaging"). */
  target?: string;
  type: string; // acronym, initialism, abbreviation, clipping
  medical: boolean;
  topics: string[];
}

export interface AbbreviationResult {
  kind: 'abbreviations';
  query: string;
  medicalOnly: boolean;
  /** True when the query was a full form ("blood pressure") and these are its abbreviations. */
  reverse: boolean;
  meanings: AbbreviationMeaning[];
  /** Other abbreviations starting like the query ("BP" → "BPD", "BPH"). */
  nearby: string[];
}

export type DictionaryEntryResult = LexemeResult | PhonemeResult | AbbreviationResult;
