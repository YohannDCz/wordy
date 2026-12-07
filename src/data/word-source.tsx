/**
 * Web: word lookups come from the offline dictionary through the /api/lookup
 * Vercel function (api/lookup.ts), so the web word page gets the same data as
 * the native app. Shipping the ~95 MB database to every browser would be too
 * heavy. When the function can't be reached (local `expo start`, an outage),
 * lookups fall back to the online dictionary APIs.
 *
 * EXPO_PUBLIC_DICTIONARY_API overrides the endpoint, e.g. to point a local dev
 * server at a lookup server running elsewhere.
 */
import React, { type ReactNode } from 'react';

import { discoverWordFamily, type WordFamilyResult } from './api';

const LOOKUP_URL = process.env.EXPO_PUBLIC_DICTIONARY_API ?? '/api/lookup';

// Set once the endpoint answers with something other than JSON (no function
// deployed, e.g. the Expo dev server's HTML), to stop asking it.
let lookupUnavailable = false;

// Recent lookups, so the results list and the article share one request per word.
const cache = new Map<string, Promise<WordFamilyResult>>();
const CACHE_SIZE = 100;

function lookupWordFamily(word: string): Promise<WordFamilyResult> {
  const key = word.trim().toLowerCase();
  const cached = cache.get(key);
  if (cached) return cached;
  const promise = fetchWordFamily(word);
  cache.set(key, promise);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
  promise.catch(() => cache.delete(key));
  return promise;
}

async function fetchWordFamily(word: string): Promise<WordFamilyResult> {
  if (!lookupUnavailable) {
    try {
      const response = await fetch(`${LOOKUP_URL}?q=${encodeURIComponent(word.trim())}`);
      const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
      if (!isJson) lookupUnavailable = true;
      if (response.ok && isJson) return (await response.json()) as WordFamilyResult;
    } catch {
      // Network error: use the online API for this word.
    }
  }
  return discoverWordFamily(word);
}

export function DictionaryProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The word lookup to use in screens. */
export function useDiscoverWordFamily(): (word: string) => Promise<WordFamilyResult> {
  return lookupWordFamily;
}
