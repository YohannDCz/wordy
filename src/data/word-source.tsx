/**
 * Web: word lookups use the online dictionary APIs. Shipping the ~95 MB
 * offline database to every browser would be too heavy; iOS and Android use
 * it instead (see word-source.native.tsx).
 */
import React, { type ReactNode } from 'react';

import { discoverWordFamily, type WordFamilyResult } from './api';

export function DictionaryProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** The word lookup to use in screens. */
export function useDiscoverWordFamily(): (word: string) => Promise<WordFamilyResult> {
  return discoverWordFamily;
}
