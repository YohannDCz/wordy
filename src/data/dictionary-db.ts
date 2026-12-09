/**
 * Word lookups against the offline SQLite dictionary (see docs/DICTIONARY.md).
 *
 * Produces the same `WordFamilyResult` as the online API in ./api, plus the
 * `details` the word page design needs, so screens don't care where the data
 * comes from. The database handle is injected, which keeps this module free of
 * React Native imports: on device it is an expo-sqlite database, in tests any
 * object with `getAllAsync` works.
 */
import type {
  BrowsedWord,
  FamilyMember,
  FamilyType,
  RankedDefinition,
  RelatedWord,
  UrbanDefinition,
  WordCategory,
  WordDetails,
  WordFamilyResult,
  WordLevel,
  WordTags,
} from './api';
import { respell } from './respell';

/** The subset of expo-sqlite's SQLiteDatabase this module needs. */
export interface DictionaryDb {
  getAllAsync<T>(source: string, params: (string | number | null)[]): Promise<T[]>;
}

export interface LookupOptions {
  /** The database's language: French skips the English affix guesses used to find a root. */
  language?: 'en' | 'fr';
  /** Slang from Urban Dictionary; errors and timeouts are ignored. */
  fetchSlang?: (word: string) => Promise<UrbanDefinition[]>;
  /** Builds usage hints such as "to give smth"; see deriveUsagePattern in ./api. */
  deriveUsage?: (word: string, pos: string, definition: string, example?: string) => string | undefined;
  /** How long to wait for slang before showing the dictionary results without it. */
  slangTimeoutMs?: number;
}

interface EntryRow {
  id: number;
  word: string;
  pos: string;
  etym_n: number;
  etymology: string | null;
  ipa_us: string | null;
  ipa_uk: string | null;
  audio_url: string | null;
  enpr: string | null;
  phonemes: string | null;
  hyphenation: string | null;
  letters: number;
  syllables: number | null;
  nature: FamilyType | null;
  root: string | null;
  morphology: string | null;
  is_slang: number;
  is_informal: number;
  is_elevated: number;
}

interface SenseRow {
  entry_id: number;
  gloss: string;
  tags: string | null;
  examples: string | null;
}

interface MemberRow {
  word: string;
  pos: string;
  ipa_us: string | null;
  ipa_uk: string | null;
  nature: FamilyType | null;
  morphology: string | null;
  gloss: string | null;
  letters: number;
  syllables: number | null;
  is_slang: number;
  is_informal: number;
  is_elevated: number;
}

const ENTRY_COLUMNS = `id, word, pos, etym_n, etymology, ipa_us, ipa_uk, audio_url, enpr, phonemes, hyphenation, letters,
  syllables, nature, root, morphology, is_slang, is_informal, is_elevated`;

// Fallback when Wiktionary gives no word-formation for a family member: a word
// built from the root plus one of these is "derived", plus a full word "compound".
const PREFIXES = [
  'anti', 'co', 'counter', 'de', 'demi', 'dis', 'en', 'ex', 'extra', 'fore', 'im', 'in', 'inter',
  'mis', 'multi', 'non', 'out', 'over', 'post', 'pre', 're', 'semi', 'sub', 'super', 'trans',
  'un', 'under',
];
const SUFFIXES = [
  'able', 'acious', 'al', 'ance', 'ation', 'dom', 'ed', 'ee', 'en', 'ence', 'er', 'es', 'est',
  'ful', 'hood', 'ible', 'ic', 'ie', 'ing', 'ise', 'ish', 'ism', 'ist', 'ity', 'ive', 'ize',
  'less', 'ly', 'ment', 'ness', 'ous', 's', 'ship', 'sion', 'tion', 'ward', 'wards', 'y',
];
const AFFIXES = new Set([...PREFIXES, ...SUFFIXES]);
const PARTICLES = new Set([
  'up', 'down', 'out', 'off', 'on', 'in', 'away', 'back', 'over', 'through', 'around', 'along',
  'about', 'aside', 'ahead', 'apart', 'across', 'by', 'forth', 'forward', 'together', 'into',
  'onto', 'after', 'for', 'with',
]);
const LOW_PRIORITY_TAGS = new Set(['obsolete', 'archaic', 'dated', 'rare', 'nonstandard']);

// Same caps as the online family discovery in ./api.
const MAX_FAMILY: Record<FamilyType, number> = { derived: 20, compound: 20, phrasal: 12 };
const MAX_RELATED = 30;
const MAX_SQL_PARAMS = 500;

const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(',');

async function selectIn<T>(
  db: DictionaryDb,
  sql: (marks: string) => string,
  values: (string | number)[],
  extra: (string | number)[] = [],
): Promise<T[]> {
  const rows: T[] = [];
  for (let i = 0; i < values.length; i += MAX_SQL_PARAMS) {
    const chunk = values.slice(i, i + MAX_SQL_PARAMS);
    rows.push(...(await db.getAllAsync<T>(sql(placeholders(chunk.length)), [...chunk, ...extra])));
  }
  return rows;
}

function parseJsonList(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const stripHyphens = (part: string) => part.replace(/^-+|-+$/g, '');
/** "-able", "un-" and circumfixes such as "em- -en" are affixes, not words. */
const isAffix = (part: string) => /^-|-$|-\s|\s-/.test(part);

function findEntries(db: DictionaryDb, word: string): Promise<EntryRow[]> {
  return db.getAllAsync<EntryRow>(
    `SELECT ${ENTRY_COLUMNS} FROM entries WHERE word = ? COLLATE NOCASE ORDER BY (word = ?) DESC, id`,
    [word, word],
  );
}

async function findLemma(db: DictionaryDb, word: string): Promise<string | null> {
  const rows = await db.getAllAsync<{ lemma: string }>(
    `SELECT lemma FROM forms WHERE form = ? COLLATE NOCASE AND kind IN ('inflection', 'alternative')
     AND lemma IN (SELECT word FROM entries) LIMIT 1`,
    [word],
  );
  return rows[0]?.lemma ?? null;
}

async function senseCount(db: DictionaryDb, entries: EntryRow[]): Promise<number> {
  if (entries.length === 0) return 0;
  const rows = await selectIn<{ n: number }>(
    db,
    (m) => `SELECT count(*) AS n FROM senses WHERE entry_id IN (${m})`,
    entries.map((e) => e.id),
  );
  return rows.reduce((sum, r) => sum + r.n, 0);
}

/**
 * Which entries to show for `word`. An inflected form with only a stray entry
 * of its own ("ran", a yarn term) leads with its lemma ("run") instead.
 */
async function resolveEntries(db: DictionaryDb, word: string): Promise<{ headword: string; entries: EntryRow[] }> {
  const own = await findEntries(db, word);
  const lemma = await findLemma(db, word);
  if (lemma && lemma.toLowerCase() !== word.toLowerCase()) {
    const lemmaEntries = await findEntries(db, lemma);
    const [ownSenses, lemmaSenses] = await Promise.all([senseCount(db, own), senseCount(db, lemmaEntries)]);
    if (own.length === 0 || (ownSenses <= 2 && lemmaSenses >= 5)) {
      return { headword: lemmaEntries[0]?.word ?? lemma, entries: [...lemmaEntries, ...own] };
    }
  }
  return { headword: own[0]?.word ?? word, entries: own };
}

/** Candidate roots: the word with a known prefix or suffix removed (mirrors ./api). */
function rootCandidates(word: string): string[] {
  const out: string[] = [];
  for (const p of PREFIXES) {
    if (word.startsWith(p) && word.length > p.length + 2) out.push(word.slice(p.length));
  }
  for (const s of SUFFIXES) {
    if (word.endsWith(s) && word.length > s.length + 2) {
      const stem = word.slice(0, -s.length);
      out.push(stem);
      if (stem.endsWith('i')) out.push(stem.slice(0, -1) + 'y');
      out.push(stem + 'e');
    }
  }
  return [...new Set(out)].filter((r) => r !== word && r.length >= 3);
}

/** The root Wiktionary records ("break" for "unbreakable"), else a guess by stripping affixes. */
async function findRoot(
  db: DictionaryDb,
  headword: string,
  entries: EntryRow[],
  language: 'en' | 'fr' = 'en',
): Promise<string> {
  // Only a real word-formation root: a clipping's source ("break" < "breakdown") is not one.
  const recorded = entries.find(
    (e) => e.nature && e.root && e.root.toLowerCase() !== headword.toLowerCase(),
  )?.root;
  if (recorded) {
    const exists = await db.getAllAsync<{ word: string }>(
      'SELECT word FROM entries WHERE word = ? COLLATE NOCASE LIMIT 1',
      [recorded],
    );
    if (exists.length > 0) return exists[0].word;
  }
  const candidates = language === 'en' ? rootCandidates(headword.toLowerCase()) : [];
  if (candidates.length === 0) return headword;
  const known = new Set(
    (await selectIn<{ w: string }>(db, (m) => `SELECT lower(word) AS w FROM entries WHERE word COLLATE NOCASE IN (${m})`, candidates))
      .map((r) => r.w),
  );
  return candidates.find((c) => known.has(c)) ?? headword;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      () => { clearTimeout(timer); resolve(fallback); },
    );
  });
}

async function buildDefinitions(
  db: DictionaryDb,
  word: string,
  entries: EntryRow[],
  options: LookupOptions,
): Promise<RankedDefinition[]> {
  if (entries.length === 0) return [];
  const posById = new Map(entries.map((e) => [e.id, e.pos]));
  const senses = await selectIn<SenseRow>(
    db,
    (m) => `SELECT entry_id, gloss, tags, examples FROM senses WHERE entry_id IN (${m}) ORDER BY entry_id, n`,
    entries.map((e) => e.id),
  );
  // Keep the entries' order (Wiktionary's own order: main meaning first).
  const order = new Map(entries.map((e, i) => [e.id, i]));
  senses.sort((a, b) => order.get(a.entry_id)! - order.get(b.entry_id)!);

  return senses.map((s, i) => {
    const tags = s.tags ? s.tags.split(' ') : [];
    const pos = posById.get(s.entry_id) ?? '';
    const example = parseJsonList(s.examples)[0];
    const lowPriority = tags.some((t) => LOW_PRIORITY_TAGS.has(t));
    return {
      source: 'dictionary' as const,
      definition: s.gloss,
      example,
      partOfSpeech: pos,
      // Above Urban Dictionary's 0-150 range; old-fashioned senses sink below the rest.
      popularity: 1000 + (lowPriority ? 0 : 5000) - i,
      usage: options.deriveUsage?.(word, pos, s.gloss, example),
      tags: tags.length > 0 ? tags : undefined,
    };
  });
}

function slangDefinitions(urban: UrbanDefinition[]): RankedDefinition[] {
  return urban.map((u) => {
    const total = u.thumbsUp + u.thumbsDown;
    const ratio = total > 0 ? u.thumbsUp / total : 0.5;
    return {
      source: 'urban' as const,
      definition: u.definition,
      example: u.example,
      partOfSpeech: 'slang',
      popularity: ratio * 100 + Math.min(u.thumbsUp / 100, 50),
    };
  });
}

/** Split a family member around the root and classify it, preferring Wiktionary's own analysis. */
function classify(
  member: MemberRow,
  root: string,
  knownWords: Set<string>,
): { familyType: FamilyType; prefix: string; suffix: string; parts: string[] } {
  const r = root.toLowerCase();
  const recorded = parseJsonList(member.morphology);
  const rootAt = recorded.findIndex((p) => stripHyphens(p).toLowerCase() === r);
  if (member.nature && recorded.length > 1 && rootAt >= 0) {
    const parts = recorded.map(stripHyphens);
    const others = recorded.filter((_, i) => i !== rootAt);
    const familyType: FamilyType =
      member.nature === 'phrasal' ? 'phrasal' : others.every(isAffix) ? 'derived' : 'compound';
    if (familyType !== 'derived') {
      return { familyType, prefix: '', suffix: '', parts };
    }
    return {
      familyType: 'derived',
      prefix: parts.slice(0, rootAt).join(''),
      suffix: parts.slice(rootAt + 1).join(''),
      parts,
    };
  }

  const t = member.word.toLowerCase();
  const words = t.split(/\s+/);
  if (words.length > 1) {
    if (words[0] === r && words.length <= 3 && PARTICLES.has(words[words.length - 1])) {
      return { familyType: 'phrasal', prefix: '', suffix: '', parts: [root, ...words.slice(1)] };
    }
    return { familyType: 'compound', prefix: '', suffix: '', parts: words };
  }
  if (t.includes('-')) {
    return { familyType: 'compound', prefix: '', suffix: '', parts: t.split('-') };
  }
  const idx = t.indexOf(r);
  if (idx < 0) return { familyType: 'derived', prefix: '', suffix: '', parts: [member.word] };
  const prefix = t.slice(0, idx);
  const suffix = t.slice(idx + r.length);
  const isWordPart = (p: string) => p.length >= 3 && !AFFIXES.has(p) && knownWords.has(p);
  const parts = [prefix, root, suffix].filter(Boolean);
  if (isWordPart(prefix) || isWordPart(suffix)) {
    return { familyType: 'compound', prefix: '', suffix: '', parts };
  }
  return { familyType: 'derived', prefix, suffix, parts };
}

async function buildFamily(db: DictionaryDb, root: string, word: string): Promise<FamilyMember[]> {
  const rootEntries = await findEntries(db, root);
  const [derived, sameRoot, phrasal] = await Promise.all([
    selectIn<{ target: string }>(
      db,
      (m) => `SELECT DISTINCT target FROM relations WHERE kind = 'derived' AND entry_id IN (${m})`,
      rootEntries.map((e) => e.id),
    ),
    // Words Wiktionary analyses as built on this root ("unbreakable" -> "break").
    db.getAllAsync<{ target: string }>(
      'SELECT DISTINCT word AS target FROM entries WHERE root = ? COLLATE NOCASE LIMIT 200',
      [root],
    ),
    db.getAllAsync<{ target: string }>(
      `SELECT DISTINCT word AS target FROM entries WHERE word LIKE ? AND word_count > 1 AND pos = 'verb'`,
      [`${root} %`],
    ),
  ]);
  const skip = new Set([word.toLowerCase(), root.toLowerCase()]);
  const wordCount = (t: string) => t.trim().split(/\s+/).length;
  // Closed forms ("breakthrough") before open ones ("burnt run"), so the caps keep the former.
  const targets = [...new Set([...derived, ...sameRoot, ...phrasal].map((r) => r.target))]
    .filter((t) => !skip.has(t.toLowerCase()))
    .sort((a, b) => wordCount(a) - wordCount(b));
  if (targets.length === 0) return [];

  // Details for every target that has its own entry (others are skipped, as in ./api).
  const rows = await selectIn<MemberRow>(
    db,
    (m) => `SELECT e.word, e.pos, e.ipa_us, e.ipa_uk, e.nature, e.morphology, e.letters, e.syllables,
              e.is_slang, e.is_informal, e.is_elevated,
              (SELECT gloss FROM senses s WHERE s.entry_id = e.id ORDER BY n LIMIT 1) AS gloss
            FROM entries e WHERE e.word IN (${m}) ORDER BY e.id`,
    targets,
  );
  const byWord = new Map<string, MemberRow>();
  for (const row of rows) if (!byWord.has(row.word)) byWord.set(row.word, row);

  // Which leftover parts ("face" in "boldface") are words in their own right.
  const r = root.toLowerCase();
  const leftovers = new Set<string>();
  for (const t of byWord.keys()) {
    const lt = t.toLowerCase();
    const idx = lt.indexOf(r);
    if (idx >= 0 && !/[\s-]/.test(lt)) {
      for (const part of [lt.slice(0, idx), lt.slice(idx + r.length)]) {
        if (part.length >= 3 && !AFFIXES.has(part)) leftovers.add(part);
      }
    }
  }
  const knownWords = new Set(
    leftovers.size === 0
      ? []
      : (await selectIn<{ w: string }>(
          db,
          (m) => `SELECT lower(word) AS w FROM entries WHERE word COLLATE NOCASE IN (${m})`,
          [...leftovers],
        )).map((x) => x.w),
  );

  const counts: Record<FamilyType, number> = { derived: 0, compound: 0, phrasal: 0 };
  const family: FamilyMember[] = [];
  for (const t of targets) {
    const row = byWord.get(t);
    if (!row) continue;
    const { familyType, prefix, suffix, parts } = classify(row, root, knownWords);
    // Set phrases ("give a hang", "give lip") are idioms, not compound words.
    if (familyType === 'compound' && wordCount(row.word) > 1 && (wordCount(row.word) > 2 || row.pos === 'verb')) continue;
    if (counts[familyType] >= MAX_FAMILY[familyType]) continue;
    counts[familyType]++;
    family.push({
      word: row.word,
      prefix,
      suffix,
      breakdown: parts.join(' + '),
      definition: row.gloss ?? '',
      phonetic: row.ipa_us ?? row.ipa_uk ?? undefined,
      partOfSpeech: row.pos,
      category: 'standard' as WordCategory,
      familyType,
      letters: row.letters,
      syllables: row.syllables ?? undefined,
      levels: levelsOf(row),
    });
  }
  const typeOrder: FamilyType[] = ['derived', 'compound', 'phrasal'];
  return family.sort((a, b) => typeOrder.indexOf(a.familyType) - typeOrder.indexOf(b.familyType));
}

function levelsOf(row: { is_elevated: number; is_informal: number; is_slang: number }): WordLevel[] {
  const levels: WordLevel[] = [];
  if (row.is_elevated) levels.push('elevated');
  if (row.is_informal) levels.push('informal');
  if (row.is_slang) levels.push('slang');
  return levels;
}

const countLetters = (word: string) => word.replace(/[^\p{L}]/gu, '').length;

/** Letters and syllables for each related word, so the tabs can be filtered. */
async function describeWords(db: DictionaryDb, words: string[]): Promise<Map<string, RelatedWord>> {
  const rows = await selectIn<{
    word: string;
    letters: number;
    syllables: number | null;
    nature: FamilyType | null;
    poses: string | null;
    is_slang: number;
    is_informal: number;
    is_elevated: number;
  }>(
    db,
    (m) => `SELECT word, letters, max(syllables) AS syllables, max(nature) AS nature,
                   group_concat(DISTINCT pos) AS poses,
                   max(is_slang) AS is_slang, max(is_informal) AS is_informal, max(is_elevated) AS is_elevated
            FROM entries WHERE word COLLATE NOCASE IN (${m}) GROUP BY word`,
    words,
  );
  const known = new Map(rows.map((r) => [r.word.toLowerCase(), r]));
  return new Map(words.map((w) => {
    const row = known.get(w.toLowerCase());
    const described: RelatedWord = {
      word: w,
      letters: row?.letters ?? countLetters(w),
      syllables: row?.syllables ?? undefined,
    };
    if (row) {
      described.nature = row.nature ?? undefined;
      described.poses = row.poses ? row.poses.split(',') : undefined;
      described.levels = levelsOf(row);
    }
    return [w, described];
  }));
}

/** Homophones from the relations, plus same-spelling entries from other etymologies. */
async function findHomonyms(
  db: DictionaryDb,
  word: string,
  entries: EntryRow[],
  homophones: string[],
): Promise<RelatedWord[]> {
  const homographs: RelatedWord[] = [];
  const etymologies = new Set(entries.map((e) => e.etym_n));
  if (etymologies.size > 1) {
    const glosses = await selectIn<{ entry_id: number; gloss: string }>(
      db,
      (m) => `SELECT entry_id, gloss FROM senses WHERE entry_id IN (${m}) AND n = 1`,
      entries.map((e) => e.id),
    );
    const glossOf = new Map(glosses.map((g) => [g.entry_id, g.gloss]));
    const seen = new Set<number>(); // one per etymology: "bear" the animal, "bear" to carry
    for (const e of entries) {
      if (seen.has(e.etym_n)) continue;
      seen.add(e.etym_n);
      homographs.push({
        word: e.word,
        letters: e.letters,
        syllables: e.syllables ?? undefined,
        pos: e.pos,
        gloss: glossOf.get(e.id),
        nature: e.nature ?? undefined,
        poses: [e.pos],
        levels: levelsOf(e),
      });
    }
  }
  if (homophones.length === 0) return homographs;
  const [described, glosses] = await Promise.all([
    describeWords(db, homophones),
    selectIn<{ word: string; pos: string; gloss: string }>(
      db,
      (m) => `SELECT e.word, e.pos, s.gloss FROM entries e JOIN senses s ON s.entry_id = e.id AND s.n = 1
              WHERE e.word COLLATE NOCASE IN (${m}) ORDER BY e.id`,
      homophones,
    ),
  ]);
  const first = new Map<string, { pos: string; gloss: string }>();
  for (const g of glosses) if (!first.has(g.word.toLowerCase())) first.set(g.word.toLowerCase(), g);
  const sounds = homophones
    .filter((h) => h.toLowerCase() !== word.toLowerCase())
    .map((h) => ({ ...described.get(h)!, ...first.get(h.toLowerCase()) }));
  return [...sounds, ...homographs];
}

async function buildDetails(
  db: DictionaryDb,
  headword: string,
  entries: EntryRow[],
  root: string,
): Promise<WordDetails | undefined> {
  const own = entries.filter((e) => e.word.toLowerCase() === headword.toLowerCase());
  const main = own[0] ?? entries[0];
  if (!main) return undefined;
  const relationsOf = (ids: number[]) =>
    selectIn<{ kind: string; target: string }>(
      db,
      (m) => `SELECT DISTINCT kind, target FROM relations
              WHERE entry_id IN (${m}) AND kind IN ('synonym', 'antonym', 'homophone')`,
      ids,
    );
  const [relations, abbreviations] = await Promise.all([
    relationsOf(own.map((e) => e.id)),
    db.getAllAsync<{ abbr: string }>(
      'SELECT DISTINCT abbr FROM abbreviations WHERE target = ? COLLATE NOCASE LIMIT 10',
      [headword],
    ),
  ]);
  const related = (rows: { kind: string; target: string }[], kind: string) =>
    [...new Set(rows.filter((r) => r.kind === kind).map((r) => r.target))].slice(0, MAX_RELATED);
  const synonyms = related(relations, 'synonym');
  const antonyms = related(relations, 'antonym');
  const [described, ownHomonyms] = await Promise.all([
    describeWords(db, [...synonyms, ...antonyms]),
    findHomonyms(db, headword, own, related(relations, 'homophone')),
  ]);

  // Like the design: "unbreakable" has no homonyms, so show those of "break".
  let homonyms = ownHomonyms;
  let homonymsOf: string | undefined;
  if (homonyms.length === 0 && root.toLowerCase() !== headword.toLowerCase()) {
    const rootEntries = await findEntries(db, root);
    const rootOwn = rootEntries.filter((e) => e.word.toLowerCase() === root.toLowerCase());
    if (rootOwn.length > 0) {
      const rootRelations = await relationsOf(rootOwn.map((e) => e.id));
      homonyms = await findHomonyms(db, root, rootOwn, related(rootRelations, 'homophone'));
      if (homonyms.length > 0) homonymsOf = root;
    }
  }

  const levels = levelsOf({
    is_elevated: Number(own.some((e) => e.is_elevated)),
    is_informal: Number(own.some((e) => e.is_informal)),
    is_slang: Number(own.some((e) => e.is_slang)),
  });
  const pick = <K extends keyof EntryRow>(key: K) => own.find((e) => e[key] != null)?.[key] ?? undefined;
  const formed = own.find((e) => e.nature && e.morphology);
  return {
    nature: formed?.nature ?? undefined,
    morphology: formed ? parseJsonList(formed.morphology) : undefined,
    etymology: (pick('etymology') as string | undefined) ?? undefined,
    ipaUk: (pick('ipa_uk') as string | undefined) ?? undefined,
    respelling: respell(pick('phonemes') as string | undefined),
    enpr: (pick('enpr') as string | undefined) ?? undefined,
    hyphenation: (pick('hyphenation') as string | undefined) ?? undefined,
    letters: main.letters,
    syllables: (pick('syllables') as number | undefined) ?? undefined,
    levels,
    synonyms: synonyms.map((w) => described.get(w)!),
    antonyms: antonyms.map((w) => described.get(w)!),
    homonyms,
    homonymsOf,
    abbreviations: abbreviations.map((a) => a.abbr),
  };
}

// The compact French file stores Wikimedia Commons audio paths without this prefix.
const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
const audioUrlOf = (url: string | null | undefined) =>
  url ? (/^https?:/.test(url) ? url : COMMONS + url) : undefined;

/** Everything the detail page needs about `word`, from the offline dictionary. */
export async function lookupWordFamily(
  db: DictionaryDb,
  query: string,
  options: LookupOptions = {},
): Promise<WordFamilyResult> {
  const word = query.trim();
  const slangPromise = options.fetchSlang
    ? withTimeout(options.fetchSlang(word), options.slangTimeoutMs ?? 3000, [] as UrbanDefinition[])
    : Promise.resolve([] as UrbanDefinition[]);

  const { headword, entries } = await resolveEntries(db, word);
  const found = entries.length > 0;
  const [definitions, root] = await Promise.all([
    buildDefinitions(db, headword, entries, options),
    found ? findRoot(db, headword, entries, options.language) : Promise.resolve(headword),
  ]);
  const details = await buildDetails(db, headword, entries, root);
  const [family, urban] = await Promise.all([
    found ? buildFamily(db, root, headword) : Promise.resolve([] as FamilyMember[]),
    slangPromise,
  ]);

  definitions.push(...slangDefinitions(urban));
  definitions.sort((a, b) => b.popularity - a.popularity);

  const withIpa = entries.find((e) => e.ipa_us || e.ipa_uk);
  return {
    query: headword,
    root,
    category: !found && urban.length > 0 ? 'slang' : 'standard',
    phonetic: withIpa ? (withIpa.ipa_us ?? withIpa.ipa_uk ?? undefined) : undefined,
    audioUrl: audioUrlOf(entries.find((e) => e.audio_url)?.audio_url),
    definitions,
    family,
    details,
  };
}

const MAX_BROWSED = 40;

/**
 * Words carrying the given tags, for the desktop results list: the most
 * common first (number of synonyms, antonyms and homophones recorded is a
 * good stand-in for how common a word is), and words sharing one of
 * `affixes` (e.g. the "-able" of "unbreakable") before the others.
 * Slang and informal words only show up when that level is asked for.
 */
export async function browseWords(
  db: DictionaryDb,
  tags: WordTags,
  affixes: string[] = [],
  language: 'en' | 'fr' = 'en',
): Promise<BrowsedWord[]> {
  // Lowercase words only: no acronyms or proper nouns (French keeps its accented letters).
  const where: string[] = [language === 'fr' ? "e.word NOT GLOB '*[A-Z0-9.]*'" : "e.word NOT GLOB '*[^a-z -]*'"];
  const params: (string | number)[] = [];
  // Phrasal verbs are several words with no recorded pronunciation; otherwise keep
  // single words with one (CMU in English, IPA in French), which leaves out rare entries.
  if (tags.nature !== 'phrasal') {
    where.push('e.word_count = 1', language === 'fr' ? 'e.ipa_us IS NOT NULL' : 'e.phonemes IS NOT NULL');
  }
  if (tags.nature) {
    where.push('e.nature = ?');
    params.push(tags.nature);
  }
  if (tags.category) {
    where.push('e.pos = ?');
    params.push(tags.category);
  }
  if (tags.level === 'elevated') where.push('e.is_elevated = 1');
  if (tags.level === 'informal') where.push('e.is_informal = 1');
  if (tags.level === 'slang') where.push('e.is_slang = 1');
  if (tags.level !== 'slang') where.push('e.is_slang = 0');
  if (!tags.level) where.push('e.is_informal = 0');

  const shared = affixes.slice(0, 4);
  const affixMatches = shared.map(() => 'e.morphology LIKE ?');
  const affixRank = affixMatches.length > 0 ? `(${affixMatches.join(' OR ')})` : '0';

  const rows = await db.getAllAsync<{
    word: string;
    pos: string;
    letters: number;
    syllables: number | null;
    nature: FamilyType | null;
    is_slang: number;
    is_informal: number;
    is_elevated: number;
  }>(
    `SELECT e.word, e.pos, e.letters, e.syllables, e.nature, e.is_slang, e.is_informal, e.is_elevated,
            ${affixRank} AS shared,
            (SELECT count(*) FROM relations r WHERE r.entry_id = e.id) AS common
     FROM entries e WHERE ${where.join(' AND ')}
     ORDER BY shared DESC, common DESC LIMIT ${MAX_BROWSED * 2}`,
    [...shared.map((a) => `%${JSON.stringify(a)}%`), ...params],
  );
  const seen = new Set<string>();
  const words: BrowsedWord[] = [];
  for (const row of rows) {
    if (seen.has(row.word)) continue; // one row per word, whatever its etymologies
    seen.add(row.word);
    words.push({
      word: row.word,
      letters: row.letters,
      syllables: row.syllables ?? undefined,
      nature: row.nature ?? undefined,
      pos: row.pos,
      levels: levelsOf(row),
    });
    if (words.length === MAX_BROWSED) break;
  }
  return words;
}
