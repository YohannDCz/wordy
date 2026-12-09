/**
 * Vercel function: offline-dictionary lookups for the web app.
 *
 * GET /api/lookup?q=unbreakable → the same WordFamilyResult the native app
 * builds from its bundled database (definitions, family and `details`).
 * GET /api/lookup?browse=1&nature=derived&category=adjective&affixes=un-,-able
 * → the words carrying those tags (BrowsedWord[]), for the desktop results list.
 * The database is unpacked by `npm install` (scripts/prepare-dictionary.js)
 * and shipped with the function through `includeFiles` in vercel.json.
 * Answers are cached on the CDN for a day.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { deriveUsagePattern, fetchUrban } from '../src/data/api';
import type { FamilyType, WordLevel, WordTags } from '../src/data/api';
import { browseWords, lookupWordFamily, type DictionaryDb } from '../src/data/dictionary-db';

const DATABASE = path.join(process.cwd(), 'assets/dictionary/wordy-en.db');
const MAX_QUERY_LENGTH = 80;

let db: DictionaryDb | undefined;

function openDatabase(): DictionaryDb {
  if (!db) {
    const sqlite = new DatabaseSync(DATABASE, { readOnly: true });
    db = {
      async getAllAsync<T>(source: string, params: (string | number | null)[]) {
        return sqlite.prepare(source).all(...params) as T[];
      },
    };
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

async function browse(params: URLSearchParams, res: ServerResponse) {
  const tags: WordTags = {
    nature: oneOf(params.get('nature'), NATURES),
    category: oneOf(params.get('category'), CATEGORIES),
    level: oneOf(params.get('level'), LEVELS),
  };
  const affixes = (params.get('affixes') ?? '')
    .split(',')
    .filter((a) => /^-?[a-z]{1,12}-?$/.test(a))
    .slice(0, 4);
  try {
    send(res, 200, await browseWords(openDatabase(), tags, affixes), CACHE_DAY);
  } catch (error) {
    console.error('[lookup] browse', error);
    send(res, 500, { error: 'Dictionary unavailable' }, 'no-store');
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const params = new URL(req.url ?? '/', 'http://localhost').searchParams;
  if (params.has('browse')) {
    await browse(params, res);
    return;
  }
  const query = params.get('q')?.trim() ?? '';
  if (!query || query.length > MAX_QUERY_LENGTH) {
    send(res, 400, { error: 'Pass a word as ?q=' }, 'no-store');
    return;
  }
  try {
    const result = await lookupWordFamily(openDatabase(), query, {
      fetchSlang: fetchUrban,
      deriveUsage: deriveUsagePattern,
    });
    send(res, 200, result, CACHE_DAY);
  } catch (error) {
    console.error('[lookup]', error);
    send(res, 500, { error: 'Dictionary unavailable' }, 'no-store');
  }
}
