/**
 * iOS / Android: lookups come from the bundled offline dictionaries
 * (assets/dictionary/wordy-en.db and wordy-fr.db, unpacked by
 * scripts/prepare-dictionary.js). Slang from Urban Dictionary is still added
 * to English words when the network allows it. If the English database can't
 * be opened, English falls back to the online API; the French one is opened
 * the first time a French word is looked up.
 */
import React, { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { SQLiteProvider, importDatabaseFromAssetAsync, openDatabaseAsync, useSQLiteContext } from 'expo-sqlite';

import {
  deriveUsagePattern,
  discoverWordFamily,
  fetchUrban,
  type BrowsedWord,
  type WordFamilyResult,
  type WordTags,
} from './api';
import type { DictionaryEntryResult, DictionaryId } from './dictionaries';
import { lookupAbbreviation, lookupLexeme, lookupPhonemes } from './dictionaries-db';
import { browseWords, lookupWordFamily, type DictionaryDb } from './dictionary-db';

// Bump whenever the matching data/dictionary/*.sqlite.br changes: devices copy
// a bundled database once per name, so a new name makes them re-import it.
const ENGLISH_DATABASE = 'wordy-en-2026-12-07.db';
const FRENCH_DATABASE = 'wordy-fr-2026-12-09.db';

type Lookup = (word: string) => Promise<WordFamilyResult>;
type AnyLookup = (dictionary: DictionaryId, word: string) => Promise<WordFamilyResult | DictionaryEntryResult | null>;
type Browse = (tags: WordTags, affixes: string[], dictionary?: DictionaryId) => Promise<BrowsedWord[] | null>;

let french: Promise<DictionaryDb> | null = null;

/** The French database, copied from the app bundle on first use. */
function openFrench(): Promise<DictionaryDb> {
  french ??= (async () => {
    await importDatabaseFromAssetAsync(FRENCH_DATABASE, { assetId: require('../../assets/dictionary/wordy-fr.db') });
    return openDatabaseAsync(FRENCH_DATABASE, { enableChangeListener: false });
  })();
  french.catch(() => {
    french = null; // try again on the next lookup
  });
  return french;
}

async function lookupFrench(word: string): Promise<WordFamilyResult | null> {
  try {
    return await lookupWordFamily(await openFrench(), word, { language: 'fr' });
  } catch (error) {
    console.warn('[dictionary] French dictionary unavailable.', error);
    return null;
  }
}

const LookupContext = createContext<Lookup>(discoverWordFamily);
const AnyLookupContext = createContext<AnyLookup>(async (dictionary, word) => {
  if (dictionary === 'english') return discoverWordFamily(word);
  if (dictionary === 'french') return lookupFrench(word);
  return null; // the other dictionaries read the English database
});
// Without the offline dictionary there is nothing to browse.
const BrowseContext = createContext<Browse>(async () => null);

function OfflineLookup({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const lookup = useCallback<Lookup>(
    (word) => lookupWordFamily(db, word, { fetchSlang: fetchUrban, deriveUsage: deriveUsagePattern }),
    [db],
  );
  const lookupIn = useCallback<AnyLookup>(
    async (dictionary, word) => {
      switch (dictionary) {
        case 'french':
          return lookupFrench(word);
        case 'lexemes':
          return lookupLexeme(db, word);
        case 'phonemes':
          return lookupPhonemes(db, word);
        case 'acronyms':
          return lookupAbbreviation(db, word, false);
        case 'medical':
          return lookupAbbreviation(db, word, true);
        default:
          return lookup(word);
      }
    },
    [db, lookup],
  );
  const browse = useCallback<Browse>(
    async (tags, affixes, dictionary) =>
      dictionary === 'french'
        ? browseWords(await openFrench(), tags, affixes, 'fr').catch(() => null)
        : browseWords(db, tags, affixes),
    [db],
  );
  return (
    <LookupContext.Provider value={lookup}>
      <AnyLookupContext.Provider value={lookupIn}>
        <BrowseContext.Provider value={browse}>{children}</BrowseContext.Provider>
      </AnyLookupContext.Provider>
    </LookupContext.Provider>
  );
}

export function DictionaryProvider({ children }: { children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{children}</>; // default context: online API
  return (
    <SQLiteProvider
      databaseName={ENGLISH_DATABASE}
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

/** The English word lookup to use in screens: offline dictionary when available. */
export function useDiscoverWordFamily(): Lookup {
  return useContext(LookupContext);
}

/** A lookup in any dictionary; null when that dictionary can't be opened. */
export function useDictionaryLookup(): AnyLookup {
  return useContext(AnyLookupContext);
}

/** Browsing a dictionary by tags (Search tab); null without the offline dictionary. */
export function useBrowseWords(): Browse {
  return useContext(BrowseContext);
}
