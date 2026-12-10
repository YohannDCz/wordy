/**
 * Web: word lookups come from the offline dictionaries through the /api/lookup
 * Vercel function (api/lookup.ts), so the web app gets the same data as the
 * native app. Shipping the databases (~95 MB English, ~121 MB French) to every
 * browser would be too heavy. When the function can't be reached (local
 * `expo start`, an outage), English lookups fall back to the online dictionary
 * APIs; the other dictionaries have no online fallback.
 *
 * EXPO_PUBLIC_DICTIONARY_API overrides the endpoint, e.g. to point a local dev
 * server at a lookup server running elsewhere.
 */
import React, { type ReactNode } from 'react';

import { discoverWordFamily, type BrowsedWord, type WordFamilyResult, type WordTags } from './api';
import type { DictionaryEntryResult, DictionaryId } from './dictionaries';

const LOOKUP_URL = process.env.EXPO_PUBLIC_DICTIONARY_API ?? '/api/lookup';

// Set once the endpoint answers with something other than JSON (no function
// deployed, e.g. the Expo dev server's HTML), to stop asking it.
let lookupUnavailable = false;

/** A lookup's answer, or null when the endpoint isn't there or failed. */
async function askEndpoint<T>(params: URLSearchParams): Promise<T | null> {
  if (lookupUnavailable) return null;
  try {
    const response = await fetch(`${LOOKUP_URL}?${params}`);
    const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
    if (!isJson) lookupUnavailable = true;
    return response.ok && isJson ? ((await response.json()) as T) : null;
  } catch {
    return null; // network error
  }
}

// Recent lookups, so the results list and the article share one request per word.
const cache = new Map<string, Promise<unknown>>();
const CACHE_SIZE = 100;

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const promise = load();
  cache.set(key, promise);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  promise.then(
    (value) => value === null && cache.delete(key), // try again next time
    () => cache.delete(key),
  );
  return promise;
}

function lookupWordFamily(word: string): Promise<WordFamilyResult> {
  return cached(`english:${word.trim().toLowerCase()}`, async () => {
    const answer = await askEndpoint<WordFamilyResult>(new URLSearchParams({ q: word.trim() }));
    return answer ?? discoverWordFamily(word); // online API for this word
  });
}

/** Any dictionary: English word pages fall back to the online APIs, the others to null. */
function lookupIn(dictionary: DictionaryId, word: string): Promise<WordFamilyResult | DictionaryEntryResult | null> {
  if (dictionary === 'english') return lookupWordFamily(word);
  return cached(`${dictionary}:${word.trim().toLowerCase()}`, () =>
    askEndpoint<WordFamilyResult | DictionaryEntryResult>(new URLSearchParams({ d: dictionary, q: word.trim() })),
  );
}

/** Words carrying `tags`, or null when only the online APIs are reachable (they can't browse). */
async function browseByTags(
  tags: WordTags,
  affixes: string[],
  dictionary: DictionaryId = 'english',
): Promise<BrowsedWord[] | null> {
  const params = new URLSearchParams({ browse: '1' });
  if (dictionary === 'french') params.set('d', 'french');
  for (const key of ['nature', 'category', 'level'] as const) {
    const value = tags[key];
    if (value) params.set(key, value);
  }
  if (affixes.length > 0) params.set('affixes', affixes.join(','));
  return askEndpoint<BrowsedWord[]>(params);
}

export function DictionaryProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The English word lookup to use in screens. */
export function useDiscoverWordFamily(): (word: string) => Promise<WordFamilyResult> {
  return lookupWordFamily;
}

/** A lookup in any dictionary; null when that dictionary can't be reached. */
export function useDictionaryLookup(): typeof lookupIn {
  return lookupIn;
}

/** Browsing a dictionary by tags (Search tab); null when it can't be browsed. */
export function useBrowseWords(): typeof browseByTags {
  return browseByTags;
}
