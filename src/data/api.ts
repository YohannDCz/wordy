// ─── Types ─────────────────────────────────────────

export interface DictionaryDefinition {
  definition: string;
  example?: string;
  synonyms: string[];
  antonyms: string[];
}

export interface DictionaryMeaning {
  partOfSpeech: string;
  definitions: DictionaryDefinition[];
}

export interface DictionaryResult {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: DictionaryMeaning[];
}

export interface UrbanDefinition {
  word: string;
  definition: string;
  example: string;
  author: string;
  thumbsUp: number;
  thumbsDown: number;
  permalink: string;
}

export interface SearchResults {
  query: string;
  dictionary: DictionaryResult | null;
  urban: UrbanDefinition[];
}

// ─── Free Dictionary API ───────────────────────────

const DICT_BASE = 'https://api.dictionaryapi.dev/api/v2/entries/en';

export async function fetchDictionary(word: string): Promise<DictionaryResult | null> {
  try {
    const res = await fetch(`${DICT_BASE}/${encodeURIComponent(word)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const entry = data[0];
    const phonetic =
      entry.phonetic ??
      entry.phonetics?.find((p: any) => p.text)?.text ??
      undefined;
    const audioUrl =
      entry.phonetics?.find((p: any) => p.audio && p.audio.length > 0)?.audio ??
      undefined;

    return {
      word: entry.word,
      phonetic,
      audioUrl,
      meanings: (entry.meanings ?? []).map((m: any) => ({
        partOfSpeech: m.partOfSpeech,
        definitions: (m.definitions ?? []).map((d: any) => ({
          definition: d.definition,
          example: d.example,
          synonyms: d.synonyms ?? [],
          antonyms: d.antonyms ?? [],
        })),
      })),
    };
  } catch {
    return null;
  }
}

// ─── Urban Dictionary API ──────────────────────────

const URBAN_BASE = 'https://api.urbandictionary.com/v0/define';

export async function fetchUrban(word: string): Promise<UrbanDefinition[]> {
  try {
    const res = await fetch(`${URBAN_BASE}?term=${encodeURIComponent(word)}`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data.list)) return [];

    return data.list
      .sort((a: any, b: any) => b.thumbs_up - a.thumbs_up)
      .slice(0, 5)
      .map((item: any) => ({
        word: item.word,
        definition: item.definition.replace(/\[|\]/g, ''),
        example: item.example.replace(/\[|\]/g, ''),
        author: item.author,
        thumbsUp: item.thumbs_up,
        thumbsDown: item.thumbs_down,
        permalink: item.permalink,
      }));
  } catch {
    return [];
  }
}

// ─── Word Family Discovery ─────────────────────────

const PREFIXES = ['re', 'un', 'over', 'out', 'under', 'mis', 'pre', 'dis', 'in', 'im'];
const SUFFIXES = ['ness', 'ly', 'ity', 'ment', 'tion', 'able', 'ful', 'less', 'er', 'est', 'ing', 'ed', 'ize', 'ise'];

// Common words used to form compound words (root + word or word + root)
// Excludes words already in PREFIXES/SUFFIXES to avoid duplicates
const _COMPOUND_ALL = [
  'back', 'book', 'boy', 'break', 'cake', 'child', 'craft', 'day', 'down',
  'drop', 'fall', 'fire', 'fish', 'fly', 'ground', 'head', 'hold', 'home',
  'house', 'keep', 'land', 'lift', 'light', 'like', 'line', 'load', 'look',
  'made', 'make', 'maker', 'man', 'mark', 'mate', 'off', 'out', 'place',
  'play', 'proof', 'right', 'room', 'run', 'set', 'ship', 'shore', 'side',
  'sight', 'smith', 'song', 'stand', 'step', 'stone', 'stop', 'stream',
  'take', 'time', 'top', 'turn', 'up', 'ward', 'wards', 'way', 'wise',
  'wood', 'work', 'wright', 'yard',
];
const _affixSet = new Set([...PREFIXES, ...SUFFIXES]);
const COMPOUND_PARTS = _COMPOUND_ALL.filter((p) => !_affixSet.has(p));

// Particles used to form phrasal verbs (e.g., "play out", "write off")
const PHRASAL_PARTICLES = [
  'up', 'down', 'out', 'off', 'on', 'in', 'away', 'back', 'over',
  'through', 'around', 'along', 'about', 'aside', 'ahead', 'apart',
  'across', 'by', 'forth', 'forward', 'together',
];

export type WordCategory = 'standard' | 'slang';
export type DefinitionSource = 'dictionary' | 'urban';

export interface RankedDefinition {
  source: DefinitionSource;
  definition: string;
  example?: string;
  partOfSpeech: string;
  popularity: number; // higher = more popular (used for sorting)
  usage?: string; // e.g. "to play smth", "to play with smn"
}

export type FamilyType = 'derived' | 'compound' | 'phrasal';

export interface FamilyMember {
  word: string;
  prefix: string;
  suffix: string;
  breakdown: string;
  definition: string;
  phonetic?: string;
  partOfSpeech: string;
  category: WordCategory;
  familyType: FamilyType;
}

export interface WordFamilyResult {
  query: string;
  root: string;
  category: WordCategory;
  phonetic?: string;
  audioUrl?: string;
  definitions: RankedDefinition[];
  family: FamilyMember[];
}

/** Attempt to extract the root from a word by stripping known prefixes/suffixes. */
function extractRoot(word: string): string[] {
  const roots: string[] = [word];
  for (const p of PREFIXES) {
    if (word.startsWith(p) && word.length > p.length + 2) {
      roots.push(word.slice(p.length));
    }
  }
  for (const s of SUFFIXES) {
    if (word.endsWith(s) && word.length > s.length + 2) {
      roots.push(word.slice(0, -s.length));
      // handle doubling: e.g. "happiness" → "happi" → "happy" (try adding y, e)
      const stem = word.slice(0, -s.length);
      if (stem.endsWith('i')) roots.push(stem.slice(0, -1) + 'y');
      if (stem.endsWith('ation')) roots.push(stem.slice(0, -5) + 'e');
      roots.push(stem + 'e');
    }
  }
  return [...new Set(roots)];
}

type Candidate = { word: string; prefix: string; suffix: string };

/** Generate affix-based candidates (prefix, suffix, prefix+suffix). */
function generateAffixCandidates(root: string): Candidate[] {
  const candidates: Candidate[] = [];

  for (const p of PREFIXES) {
    candidates.push({ word: p + root, prefix: p, suffix: '' });
  }

  for (const s of SUFFIXES) {
    candidates.push({ word: root + s, prefix: '', suffix: s });
    if (root.endsWith('e') && /^[aeiou]/.test(s)) {
      candidates.push({ word: root.slice(0, -1) + s, prefix: '', suffix: s });
    }
    if (root.endsWith('y')) {
      candidates.push({ word: root.slice(0, -1) + 'i' + s, prefix: '', suffix: s });
    }
  }

  for (const p of PREFIXES.slice(0, 5)) {
    for (const s of SUFFIXES.slice(0, 5)) {
      candidates.push({ word: p + root + s, prefix: p, suffix: s });
      if (root.endsWith('y')) {
        candidates.push({ word: p + root.slice(0, -1) + 'i' + s, prefix: p, suffix: s });
      }
    }
  }

  return dedupeFilter(candidates, root);
}

/** Generate compound word candidates (root + word, word + root). */
function generateCompoundCandidates(root: string): Candidate[] {
  const candidates: Candidate[] = [];

  for (const part of COMPOUND_PARTS) {
    if (part === root) continue;
    candidates.push({ word: root + part, prefix: '', suffix: part });
    candidates.push({ word: part + root, prefix: part, suffix: '' });
  }

  return dedupeFilter(candidates, root);
}

/** Generate phrasal verb candidates (root + particle as space-separated). */
function generatePhrasalCandidates(root: string): Candidate[] {
  const candidates: Candidate[] = [];

  for (const particle of PHRASAL_PARTICLES) {
    if (particle === root) continue;
    candidates.push({ word: `${root} ${particle}`, prefix: '', suffix: particle });
  }

  return dedupeFilter(candidates, root);
}

function dedupeFilter(candidates: Candidate[], root: string): Candidate[] {
  const seen = new Set<string>();
  return candidates.filter((c) => {
    if (c.word === root || seen.has(c.word)) return false;
    seen.add(c.word);
    return true;
  });
}

/** Check which candidate words actually exist in the dictionary (batch with concurrency limit). */
async function validateCandidates(
  candidates: Candidate[],
  root: string,
  limit: number,
  familyType: FamilyType,
): Promise<FamilyMember[]> {
  const isCompound = familyType !== 'derived';
  const BATCH = 8;
  const results: FamilyMember[] = [];

  for (let i = 0; i < candidates.length; i += BATCH) {
    const batch = candidates.slice(i, i + BATCH);
    const settled = await Promise.all(
      batch.map(async (c) => {
        const dict = await fetchDictionary(c.word);
        if (!dict) return null;
        const meaning = dict.meanings[0];
        const def = meaning?.definitions[0]?.definition ?? '';
        const parts: string[] = [];
        if (c.prefix) parts.push(c.prefix);
        parts.push(root);
        if (c.suffix) parts.push(c.suffix);
        return {
          word: c.word,
          prefix: isCompound ? '' : c.prefix,
          suffix: isCompound ? '' : c.suffix,
          breakdown: parts.join(' + '),
          definition: def,
          phonetic: dict.phonetic,
          partOfSpeech: meaning?.partOfSpeech ?? '',
          category: 'standard' as WordCategory,
          familyType,
        };
      }),
    );
    for (const r of settled) {
      if (r) results.push(r);
    }
    if (results.length >= limit) break;
  }

  return results.slice(0, limit);
}

/** Derive a usage pattern like "to play smth" from definition/example context. */
function deriveUsagePattern(
  word: string,
  pos: string,
  definition: string,
  example?: string,
): string | undefined {
  if (pos !== 'verb') return undefined;

  const defLower = definition.toLowerCase();
  const exLower = (example ?? '').toLowerCase();
  const w = word.toLowerCase();

  // Check for preposition patterns in definition: "to [word] [prep]"
  const prepMatch = defLower.match(
    new RegExp(`(?:to\\s+)?${w}\\s+(with|to|for|from|about|into|on|at|of|over|up|out|off|in|away|through)\\b`),
  ) ?? exLower.match(
    new RegExp(`${w}(?:s|ed|ing|d)?\\s+(with|to|for|from|about|into|on|at|of|over|up|out|off|in|away|through)\\b`),
  );

  // Detect transitive (something/someone) vs intransitive
  const hasObject =
    /\(something\)|\(someone\)|transitive/.test(defLower) ||
    /\bsomething\b|\bsomeone\b|\bsomebody\b/.test(defLower);
  const hasSomeone = /\(someone\)|\bsomeone\b|\bsomebody\b/.test(defLower);
  const hasSomething = /\(something\)|\bsomething\b/.test(defLower);

  const parts: string[] = [`to ${w}`];

  if (prepMatch) {
    parts.push(prepMatch[1]);
    if (hasSomeone) parts.push('smn');
    else if (hasSomething || hasObject) parts.push('smth');
  } else if (hasSomeone && hasSomething) {
    parts.push('smn/smth');
  } else if (hasSomeone) {
    parts.push('smn');
  } else if (hasSomething || hasObject) {
    parts.push('smth');
  } else {
    return undefined; // intransitive, no special pattern
  }

  return parts.join(' ');
}

export async function discoverWordFamily(word: string): Promise<WordFamilyResult> {
  // 1. Fetch the word itself from both APIs
  const [dict, urban] = await Promise.all([
    fetchDictionary(word),
    fetchUrban(word),
  ]);

  const isSlang = !dict && urban.length > 0;
  const category: WordCategory = isSlang ? 'slang' : 'standard';
  const phonetic = dict?.phonetic;

  // Build ranked definitions from both sources
  const definitions: RankedDefinition[] = [];

  // Dictionary definitions — rank by order (first meaning = most common)
  if (dict) {
    let rank = 1000; // start high so dictionary defs rank above urban by default
    for (const meaning of dict.meanings) {
      for (const def of meaning.definitions) {
        definitions.push({
          source: 'dictionary',
          definition: def.definition,
          example: def.example,
          partOfSpeech: meaning.partOfSpeech,
          popularity: rank,
          usage: deriveUsagePattern(word, meaning.partOfSpeech, def.definition, def.example),
        });
        rank -= 10;
      }
    }
  }

  // Urban Dictionary definitions — rank by thumbs up ratio
  for (const u of urban) {
    const total = u.thumbsUp + u.thumbsDown;
    const ratio = total > 0 ? u.thumbsUp / total : 0.5;
    definitions.push({
      source: 'urban',
      definition: u.definition,
      example: u.example,
      partOfSpeech: 'slang',
      popularity: ratio * 100 + Math.min(u.thumbsUp / 100, 50), // weighted score
    });
  }

  // Sort by popularity descending
  definitions.sort((a, b) => b.popularity - a.popularity);

  // 2. Find the root
  const possibleRoots = extractRoot(word);
  // The best root is the shortest one that the dictionary knows (or the word itself)
  let root = word;
  for (const candidate of possibleRoots) {
    if (candidate !== word && candidate.length >= 3) {
      const check = await fetchDictionary(candidate);
      if (check) {
        root = candidate;
        break;
      }
    }
  }

  // 3. Generate and validate affix + compound + phrasal candidates in parallel
  const affixCandidates = generateAffixCandidates(root).filter((c) => c.word !== word);
  const compoundCandidates = generateCompoundCandidates(root).filter((c) => c.word !== word);
  const phrasalCandidates = generatePhrasalCandidates(root).filter((c) => c.word !== word);

  const [affixFamily, compoundFamily, phrasalFamily] = await Promise.all([
    validateCandidates(affixCandidates, root, Infinity, 'derived'),
    validateCandidates(compoundCandidates, root, Infinity, 'compound'),
    validateCandidates(phrasalCandidates, root, Infinity, 'phrasal'),
  ]);

  // Deduplicate across all groups
  const seenWords = new Set(affixFamily.map((m) => m.word));
  const deduped = (arr: FamilyMember[]) =>
    arr.filter((m) => { if (seenWords.has(m.word)) return false; seenWords.add(m.word); return true; });
  const family = [...affixFamily, ...deduped(compoundFamily), ...deduped(phrasalFamily)];

  return {
    query: word,
    root,
    category,
    phonetic,
    audioUrl: dict?.audioUrl,
    definitions,
    family,
  };
}

// ─── Combined Search (kept for backward compat) ────

export async function searchWord(word: string): Promise<SearchResults> {
  const [dictionary, urban] = await Promise.all([
    fetchDictionary(word),
    fetchUrban(word),
  ]);
  return { query: word, dictionary, urban };
}

// ─── Random Word Pool ─────────────────────────────

const WORD_POOL = [
  'serendipity', 'ephemeral', 'luminous', 'cascade', 'resilient',
  'whisper', 'harmony', 'wander', 'sublime', 'ethereal',
  'eloquent', 'vivid', 'tranquil', 'radiant', 'enigma',
  'bloom', 'drift', 'spark', 'echo', 'zenith',
  'aurora', 'nebula', 'mosaic', 'prism', 'reverie',
  'voyage', 'ember', 'solace', 'fable', 'quest',
  'nimble', 'beacon', 'velvet', 'crisp', 'glow',
  'swift', 'dusk', 'charm', 'flame', 'breeze',
  'thrive', 'gentle', 'serene', 'bold', 'grace',
  'cosmic', 'lush', 'frost', 'melody', 'ripple',
];

/** Return n random words from the pool (no repeats). */
export function getRandomWords(n: number): string[] {
  const shuffled = [...WORD_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

/** Deterministic "word of the day" based on the date. */
export function getWordOfTheDay(): string {
  const now = new Date();
  const dayIndex =
    (now.getFullYear() * 366 + now.getMonth() * 31 + now.getDate()) % WORD_POOL.length;
  return WORD_POOL[dayIndex];
}
