/**
 * iOS / Android: word lookups come from the bundled offline dictionary
 * (assets/dictionary/wordy-en.db, unpacked by scripts/prepare-dictionary.js).
 * Slang from Urban Dictionary is still added when the network allows it.
 * If the database can't be opened, the app falls back to the online API.
 */
import React, { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';

import {
  deriveUsagePattern,
  discoverWordFamily,
  fetchUrban,
  type BrowsedWord,
  type WordFamilyResult,
  type WordTags,
} from './api';
import { browseWords, lookupWordFamily } from './dictionary-db';

// Bump whenever data/dictionary/wordy-en-compact.sqlite.br changes: devices
// copy the bundled database once per name, so a new name makes them re-import it.
const DICTIONARY_VERSION = '2026-12-07';
const DATABASE_NAME = `wordy-en-${DICTIONARY_VERSION}.db`;

type Lookup = (word: string) => Promise<WordFamilyResult>;
type Browse = (tags: WordTags, affixes: string[]) => Promise<BrowsedWord[] | null>;

const LookupContext = createContext<Lookup>(discoverWordFamily);
// Without the offline dictionary there is nothing to browse.
const BrowseContext = createContext<Browse>(async () => null);

function OfflineLookup({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const lookup = useCallback<Lookup>(
    (word) => lookupWordFamily(db, word, { fetchSlang: fetchUrban, deriveUsage: deriveUsagePattern }),
    [db],
  );
  const browse = useCallback<Browse>((tags, affixes) => browseWords(db, tags, affixes), [db]);
  return (
    <LookupContext.Provider value={lookup}>
      <BrowseContext.Provider value={browse}>{children}</BrowseContext.Provider>
    </LookupContext.Provider>
  );
}

export function DictionaryProvider({ children }: { children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{children}</>; // default context: online API
  return (
    <SQLiteProvider
      databaseName={DATABASE_NAME}
      assetSource={{ assetId: require('../../assets/dictionary/wordy-en.db') }}
      options={{ enableChangeListener: false }}
      onError={(error) => {
        console.warn('[dictionary] Offline dictionary unavailable, using the online API.', error);
        setFailed(true);
      }}>
      <OfflineLookup>{children}</OfflineLookup>
    </SQLiteProvider>
  );
}

/** The word lookup to use in screens: offline dictionary when available. */
export function useDiscoverWordFamily(): Lookup {
  return useContext(LookupContext);
}

/** Browsing the dictionary by tags (desktop results list); null without the offline dictionary. */
export function useBrowseWords(): Browse {
  return useContext(BrowseContext);
}
