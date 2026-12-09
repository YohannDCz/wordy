/**
 * Lookups of the Lexemes, Phonemes, Acronyms and (medical) Abbreviations
 * dictionaries, on the English database (see docs/DICTIONARY.md). Like
 * dictionary-db.ts, the database handle is injected: expo-sqlite on device,
 * node:sqlite in the Vercel function.
 */
import type { DictionaryDb } from './dictionary-db';
import type {
  AbbreviationMeaning,
  AbbreviationResult,
  LexemeForm,
  LexemeResult,
  PhonemeResult,
  SoundWord,
} from './dictionaries';
import type { FamilyType } from './api';
import { respell } from './respell';

const MAX_SOUND_WORDS = 40;
const MAX_MEANINGS = 60;
const MAX_NEARBY = 30;

const countLetters = (word: string) => word.replace(/[^\p{L}]/gu, '').length;

// Labels Wiktionary puts on forms that say nothing about the form itself.
const NOISE_TAGS = new Set(['form-of', 'alt-of', 'alternative', 'inflection-template', 'table-tags']);

/** "form-of participle past" → ["past", "participle"], in reading order. */
function formTags(raw: string | null): string[] {
  const tags = (raw ?? '').split(/\s+/).filter((t) => t && !NOISE_TAGS.has(t));
  const order = ['comparative', 'superlative', 'third-person', 'singular', 'plural', 'present', 'past', 'participle', 'gerund'];
  return tags.sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? -1 : ia) - (ib < 0 ? -1 : ib);
  });
}

/** Forms merged by spelling, keeping every label ("broke": past; also archaic participle). */
function mergeForms(rows: { form: string; tags: string | null }[]): LexemeForm[] {
  const byForm = new Map<string, LexemeForm>();
  for (const row of rows) {
    const tags = formTags(row.tags);
    const known = byForm.get(row.form);
    if (!known) byForm.set(row.form, { form: row.form, tags });
    else if (known.tags.length === 0 || (tags.length > 0 && tags.length < known.tags.length)) known.tags = tags;
  }
  return [...byForm.values()];
}

/** A word and its forms: "ran" → run, ran, running, runs. */
export async function lookupLexeme(db: DictionaryDb, query: string): Promise<LexemeResult> {
  const word = query.trim();
  const [own, lemmas] = await Promise.all([
    db.getAllAsync<{ word: string }>('SELECT word FROM entries WHERE word = ? COLLATE NOCASE LIMIT 1', [word]),
    db.getAllAsync<{ lemma: string }>(
      `SELECT DISTINCT f.lemma FROM forms f WHERE f.form = ? COLLATE NOCASE AND f.kind = 'inflection'
       AND f.lemma IN (SELECT word FROM entries) LIMIT 8`,
      [word],
    ),
  ]);
  const formOf = lemmas.map((l) => l.lemma).filter((l) => l.toLowerCase() !== word.toLowerCase());
  // A form of another word ("ran") shows that word; a lemma ("run") shows itself.
  const ownHasForms =
    own.length > 0 &&
    (await db.getAllAsync<{ n: number }>('SELECT count(*) AS n FROM forms WHERE lemma = ? LIMIT 1', [own[0].word]))[0]
      ?.n > 0;
  const lemma = own.length > 0 && (ownHasForms || formOf.length === 0) ? own[0].word : formOf[0] ?? word;

  const [entries, forms] = await Promise.all([
    db.getAllAsync<{ pos: string; nature: FamilyType | null; gloss: string | null }>(
      `SELECT e.pos, e.nature, (SELECT gloss FROM senses s WHERE s.entry_id = e.id ORDER BY n LIMIT 1) AS gloss
       FROM entries e WHERE e.word = ? ORDER BY e.id LIMIT 12`,
      [lemma],
    ),
    db.getAllAsync<{ form: string; tags: string | null; kind: string }>(
      'SELECT form, tags, kind FROM forms WHERE lemma = ? ORDER BY rowid LIMIT 400',
      [lemma],
    ),
  ]);
  const seenPos = new Set<string>();
  return {
    kind: 'lexemes',
    query: word,
    lemma,
    found: entries.length > 0 || forms.length > 0,
    entries: entries
      .filter((e) => !seenPos.has(e.pos) && seenPos.add(e.pos))
      .map((e) => ({ pos: e.pos, gloss: e.gloss ?? undefined, nature: e.nature ?? undefined })),
    forms: mergeForms(forms.filter((f) => f.kind === 'inflection')),
    alternatives: mergeForms(forms.filter((f) => f.kind === 'alternative')),
    formOf: formOf.filter((l) => l !== lemma),
  };
}

/** From the last primary-stressed vowel to the end: "S T EY1 SH AH0 N" → "EY1 SH AH0 N". */
export function rhymePart(phonemes: string): string {
  const tokens = phonemes.trim().split(/\s+/);
  let start = -1;
  for (let i = tokens.length - 1; i >= 0 && start < 0; i--) if (tokens[i].endsWith('1')) start = i;
  for (let i = tokens.length - 1; i >= 0 && start < 0; i--) if (/[0-2]$/.test(tokens[i])) start = i;
  return tokens.slice(Math.max(start, 0)).join(' ');
}

/** A word's sounds: phonemes, IPA, respelling, homophones and rhymes. */
export async function lookupPhonemes(db: DictionaryDb, query: string): Promise<PhonemeResult> {
  const word = query.trim();
  let rows = await db.getAllAsync<{ word: string; phonemes: string; ipa: string | null; syllables: number | null; letters: number }>(
    `SELECT word, phonemes, coalesce(ipa_us, ipa_uk) AS ipa, syllables, letters FROM entries
     WHERE word = ? COLLATE NOCASE AND phonemes IS NOT NULL ORDER BY (word = ?) DESC, id LIMIT 1`,
    [word, word],
  );
  if (rows.length === 0) {
    // An inflected form CMU doesn't list on its own: use its lemma's sounds.
    rows = await db.getAllAsync(
      `SELECT e.word, e.phonemes, coalesce(e.ipa_us, e.ipa_uk) AS ipa, e.syllables, e.letters
       FROM forms f JOIN entries e ON e.word = f.lemma
       WHERE f.form = ? COLLATE NOCASE AND e.phonemes IS NOT NULL LIMIT 1`,
      [word],
    );
  }
  const main = rows[0];
  if (!main) {
    return { kind: 'phonemes', query: word, word, found: false, letters: countLetters(word), homophones: [], rhymes: [] };
  }
  const rhyme = rhymePart(main.phonemes);
  const soundRows = (sql: string, params: string[]) =>
    db.getAllAsync<{ word: string; letters: number; syllables: number | null }>(sql, params);
  const [homophones, rhymes] = await Promise.all([
    soundRows(
      `SELECT word, min(letters) AS letters, max(syllables) AS syllables FROM entries
       WHERE phonemes = ? AND lower(word) <> lower(?) AND word NOT GLOB '*[^A-Za-z]*'
       GROUP BY lower(word) LIMIT ${MAX_SOUND_WORDS}`,
      [main.phonemes, main.word],
    ),
    soundRows(
      `SELECT e.word, e.letters, e.syllables FROM entries e
       WHERE (e.phonemes LIKE ? OR e.phonemes = ?) AND e.phonemes <> ?
         AND e.word NOT GLOB '*[^a-z]*' AND e.is_slang = 0
       GROUP BY e.word
       ORDER BY max((SELECT count(*) FROM relations r WHERE r.entry_id = e.id)) DESC
       LIMIT ${MAX_SOUND_WORDS}`,
      [`% ${rhyme}`, rhyme, main.phonemes],
    ),
  ]);
  const toSound = (r: { word: string; letters: number; syllables: number | null }): SoundWord => ({
    word: r.word,
    letters: r.letters,
    syllables: r.syllables ?? undefined,
  });
  return {
    kind: 'phonemes',
    query: word,
    word: main.word,
    found: true,
    phonemes: main.phonemes,
    ipa: main.ipa ?? undefined,
    respelling: respell(main.phonemes),
    syllables: main.syllables ?? undefined,
    letters: main.letters,
    rhyme,
    homophones: homophones.map(toSound),
    rhymes: rhymes.map(toSound),
  };
}

/** What an abbreviation stands for ("BP"), or the abbreviations of a full form ("blood pressure"). */
export async function lookupAbbreviation(
  db: DictionaryDb,
  query: string,
  medicalOnly: boolean,
): Promise<AbbreviationResult> {
  const text = query.trim();
  const medical = medicalOnly ? 'AND is_medical = 1' : '';
  type Row = { abbr: string; expansion: string; target: string | null; type: string; topics: string | null; is_medical: number };
  let reverse = false;
  let rows = await db.getAllAsync<Row>(
    `SELECT abbr, expansion, target, type, topics, is_medical FROM abbreviations
     WHERE abbr = ? COLLATE NOCASE ${medical} ORDER BY (abbr = ?) DESC, is_medical DESC, rowid LIMIT ${MAX_MEANINGS}`,
    [text, text],
  );
  if (rows.length === 0) {
    rows = await db.getAllAsync<Row>(
      `SELECT abbr, expansion, target, type, topics, is_medical FROM abbreviations
       WHERE target = ? COLLATE NOCASE ${medical} ORDER BY length(abbr), rowid LIMIT ${MAX_MEANINGS}`,
      [text],
    );
    reverse = rows.length > 0;
  }
  const prefix = (reverse ? rows[0].abbr : text).replace(/[%_]/g, '');
  const nearby = prefix
    ? await db.getAllAsync<{ abbr: string }>(
        `SELECT DISTINCT abbr FROM abbreviations WHERE abbr LIKE ? AND abbr <> ? COLLATE NOCASE ${medical}
         ORDER BY length(abbr), abbr LIMIT ${MAX_NEARBY}`,
        [`${prefix}%`, prefix],
      )
    : [];
  const seen = new Set<string>();
  const meanings: AbbreviationMeaning[] = [];
  for (const r of rows) {
    const key = r.expansion.toLowerCase(); // "BP" and "bp" both stand for base pair
    if (seen.has(key)) continue;
    seen.add(key);
    meanings.push({
      abbr: r.abbr,
      expansion: r.expansion,
      target: r.target ?? undefined,
      type: r.type,
      medical: r.is_medical === 1,
      topics: r.topics ? r.topics.split(/\s+/) : [],
    });
  }
  return { kind: 'abbreviations', query: text, medicalOnly, reverse, meanings, nearby: nearby.map((n) => n.abbr) };
}
