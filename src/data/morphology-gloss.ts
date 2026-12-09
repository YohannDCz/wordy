/**
 * One-sentence explanation of how a word is built, under its Root &
 * morphology parts, as in the design:
 *
 *   ["un-", "break", "-able"] → "The prefix un- reverses the meaning; the
 *   suffix -able turns the verb into an adjective."
 *
 * Only common English affixes are described; a word whose affixes are all
 * unknown gets no sentence.
 */
import type { FamilyType } from './api';

/** A run of the sentence; `strong` runs are the affixes, shown in bold. */
export interface GlossPart {
  text: string;
  strong?: boolean;
}

const PREFIXES: Record<string, string> = {
  un: 'reverses the meaning',
  dis: 'reverses the meaning',
  de: 'removes or reverses',
  in: 'means “not”',
  im: 'means “not”',
  il: 'means “not”',
  ir: 'means “not”',
  non: 'means “not”',
  a: 'means “not” or “without”',
  re: 'means “again”',
  pre: 'means “before”',
  post: 'means “after”',
  fore: 'means “before”',
  mis: 'means “wrongly”',
  over: 'means “too much”',
  under: 'means “too little” or “below”',
  anti: 'means “against”',
  counter: 'means “against”',
  co: 'means “together”',
  en: 'means “to put into” or “to make”',
  em: 'means “to put into” or “to make”',
  sub: 'means “under”',
  super: 'means “above” or “beyond”',
  inter: 'means “between”',
  trans: 'means “across”',
  out: 'means “more than” or “beyond”',
  semi: 'means “half”',
  multi: 'means “many”',
  bi: 'means “two”',
  tri: 'means “three”',
  self: 'means “of oneself”',
  ex: 'means “former”',
};

// Suffix → [part of speech it is usually added to, part of speech it makes].
const SUFFIXES: Record<string, [from: string | null, to: string]> = {
  able: ['verb', 'adjective'],
  ible: ['verb', 'adjective'],
  ness: ['adjective', 'noun'],
  ly: ['adjective', 'adverb'],
  less: ['noun', 'adjective'],
  ful: ['noun', 'adjective'],
  er: ['verb', 'noun'],
  or: ['verb', 'noun'],
  ment: ['verb', 'noun'],
  tion: ['verb', 'noun'],
  ation: ['verb', 'noun'],
  ion: ['verb', 'noun'],
  ity: ['adjective', 'noun'],
  ize: [null, 'verb'],
  ise: [null, 'verb'],
  ify: [null, 'verb'],
  en: ['adjective', 'verb'],
  ish: [null, 'adjective'],
  ous: ['noun', 'adjective'],
  al: ['noun', 'adjective'],
  ic: ['noun', 'adjective'],
  ive: ['verb', 'adjective'],
  y: ['noun', 'adjective'],
  ship: [null, 'noun'],
  hood: [null, 'noun'],
  dom: [null, 'noun'],
  ist: [null, 'noun'],
  ism: [null, 'noun'],
  ward: [null, 'adverb'],
  wards: [null, 'adverb'],
  wise: [null, 'adverb'],
};

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/** The sentence for a word's morphology, or nothing when it can't be described. */
export function describeMorphology(parts: string[], nature?: FamilyType): GlossPart[] {
  if (parts.length < 2) return [];
  const words = parts.filter((p) => !/^-|-$/.test(p.trim()));

  if (nature === 'phrasal' && words.length >= 2) {
    return [
      { text: 'A phrasal verb: ' },
      { text: words[0], strong: true },
      { text: ' with ' },
      { text: words.slice(1).join(' '), strong: true },
      { text: '.' },
    ];
  }
  if (nature === 'compound' && words.length >= 2 && words.length === parts.length) {
    const runs: GlossPart[] = [{ text: 'A compound of ' }];
    words.forEach((w, i) => {
      if (i > 0) runs.push({ text: i === words.length - 1 ? ' and ' : ', ' });
      runs.push({ text: w, strong: true });
    });
    runs.push({ text: '.' });
    return runs;
  }

  const clauses: GlossPart[][] = [];
  for (const part of parts) {
    const p = part.trim().toLowerCase();
    if (p.endsWith('-') && !p.startsWith('-')) {
      const meaning = PREFIXES[p.slice(0, -1)];
      if (meaning) clauses.push([{ text: 'the prefix ' }, { text: part.trim(), strong: true }, { text: ` ${meaning}` }]);
    } else if (p.startsWith('-') && !p.endsWith('-')) {
      const known = SUFFIXES[p.slice(1)];
      if (known) {
        const [from, to] = known;
        const change = from ? `turns the ${from} into ${article(to)} ${to}` : `makes ${article(to)} ${to}`;
        clauses.push([{ text: 'the suffix ' }, { text: part.trim(), strong: true }, { text: ` ${change}` }]);
      }
    }
  }
  if (clauses.length === 0) return [];

  const runs = clauses.flatMap((clause, i) => (i === 0 ? clause : [{ text: '; ' }, ...clause]));
  runs[0] = { ...runs[0], text: runs[0].text.charAt(0).toUpperCase() + runs[0].text.slice(1) };
  runs.push({ text: '.' });
  return runs;
}
