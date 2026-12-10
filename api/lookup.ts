/**
 * Vercel function: offline-dictionary lookups for the web app.
 *
 * GET /api/lookup?q=unbreakable → the same WordFamilyResult the native app
 * builds from its bundled database (definitions, family and `details`).
 * GET /api/lookup?d=french&q=maison → the same, from the French database.
 * GET /api/lookup?d=lexemes|phonemes|acronyms|medical&q=… → that dictionary's
 * answer (LexemeResult, PhonemeResult or AbbreviationResult), from the English database.
 * GET /api/lookup?browse=1&nature=derived&category=adjective (&d=french)
 * → the words carrying those tags (BrowsedWord[]), for the Search tab's tag rows.
 *
 * The databases are unpacked by `npm install` (scripts/prepare-dictionary.js)
 * and shipped with the function through `includeFiles` in vercel.json.
 * Answers are cached on the CDN for a day.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { deriveUsagePattern, fetchUrban } from '../src/data/api';
import type { FamilyType, WordLevel, WordTags } from '../src/data/api';
import { isDictionaryId, type DictionaryId } from '../src/data/dictionaries';
import { lookupAbbreviation, lookupLexeme, lookupPhonemes } from '../src/data/dictionaries-db';
import { browseWords, lookupWordFamily, type DictionaryDb } from '../src/data/dictionary-db';

const DATABASES = {
  en: path.join(process.cwd(), 'assets/dictionary/wordy-en.db'),
  fr: path.join(process.cwd(), 'assets/dictionary/wordy-fr.db'),
};
const MAX_QUERY_LENGTH = 80;

const opened: Partial<Record<keyof typeof DATABASES, DictionaryDb>> = {};

function openDatabase(language: keyof typeof DATABASES): DictionaryDb {
  let db = opened[language];
  if (!db) {
    const sqlite = new DatabaseSync(DATABASES[language], { readOnly: true });
    db = {
      async getAllAsync<T>(source: string, params: (string | number | null)[]) {
        return sqlite.prepare(source).all(...params) as T[];
      },
    };
    opened[language] = db;
  }
  return db;
}

function send(res: ServerResponse, status: number, body: unknown, cache: string) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(JSON.stringify(body));
}

const NATURES: FamilyType[] = ['derived', 'compound', 'phrasal'];
const CATEGORIES = ['noun', 'adjective', 'verb', 'adverb'];
const LEVELS: WordLevel[] = ['elevated', 'informal', 'slang'];
const CACHE_DAY = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

function oneOf<T extends string>(value: string | null, allowed: T[]): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

async function browse(params: URLSearchParams, dictionary: DictionaryId) {
  const tags: WordTags = {
    nature: oneOf(params.get('nature'), NATURES),
    category: oneOf(params.get('category'), CATEGORIES),
    level: oneOf(params.get('level'), LEVELS),
  };
  const affixes = (params.get('affixes') ?? '')
    .split(',')
    .filter((a) => /^-?[a-z]{1,12}-?$/.test(a))
    .slice(0, 4);
  const french = dictionary === 'french';
  return browseWords(openDatabase(french ? 'fr' : 'en'), tags, affixes, french ? 'fr' : 'en');
}

function lookup(dictionary: DictionaryId, query: string) {
  switch (dictionary) {
    case 'french':
      return lookupWordFamily(openDatabase('fr'), query, { language: 'fr' });
    case 'lexemes':
      return lookupLexeme(openDatabase('en'), query);
    case 'phonemes':
      return lookupPhonemes(openDatabase('en'), query);
    case 'acronyms':
      return lookupAbbreviation(openDatabase('en'), query, false);
    case 'medical':
      return lookupAbbreviation(openDatabase('en'), query, true);
    default:
      return lookupWordFamily(openDatabase('en'), query, {
        fetchSlang: fetchUrban,
        deriveUsage: deriveUsagePattern,
      });
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
  const requested = params.get('d') ?? 'english';
  if (!isDictionaryId(requested)) {
    send(res, 400, { error: 'Unknown dictionary' }, 'no-store');
    return;
  }
  const query = params.get('q')?.trim() ?? '';
  const browsing = params.has('browse');
  if (!browsing && (!query || query.length > MAX_QUERY_LENGTH)) {
    send(res, 400, { error: 'Pass a word as ?q=' }, 'no-store');
    return;
  }
  try {
    const result = browsing ? await browse(params, requested) : await lookup(requested, query);
    send(res, 200, result, CACHE_DAY);
  } catch (error) {
    console.error('[lookup]', requested, error);
    send(res, 500, { error: 'Dictionary unavailable' }, 'no-store');
  }
}
