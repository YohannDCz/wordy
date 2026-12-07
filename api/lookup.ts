/**
 * Vercel function: offline-dictionary lookups for the web app.
 *
 * GET /api/lookup?q=unbreakable → the same WordFamilyResult the native app
 * builds from its bundled database (definitions, family and `details`).
 * The database is unpacked by `npm install` (scripts/prepare-dictionary.js)
 * and shipped with the function through `includeFiles` in vercel.json.
 * Answers are cached on the CDN for a day.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { deriveUsagePattern, fetchUrban } from '../src/data/api';
import { lookupWordFamily, type DictionaryDb } from '../src/data/dictionary-db';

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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const query = new URL(req.url ?? '/', 'http://localhost').searchParams.get('q')?.trim() ?? '';
  if (!query || query.length > MAX_QUERY_LENGTH) {
    send(res, 400, { error: 'Pass a word as ?q=' }, 'no-store');
    return;
  }
  try {
    const result = await lookupWordFamily(openDatabase(), query, {
      fetchSlang: fetchUrban,
      deriveUsage: deriveUsagePattern,
    });
    send(res, 200, result, 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
  } catch (error) {
    console.error('[lookup]', error);
    send(res, 500, { error: 'Dictionary unavailable' }, 'no-store');
  }
}
