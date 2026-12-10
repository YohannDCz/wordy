/**
 * The dictionary picked in the sidebar (desktop) or the Search tab (phones).
 * Remembered between visits. Search pages also take it from the URL (`d=`),
 * so a link opens the word in the dictionary it was looked up in.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_DICTIONARY, isDictionaryId, type DictionaryId } from './dictionaries';

const STORAGE_KEY = 'wordy_dictionary';

interface SelectedDictionary {
  dictionary: DictionaryId;
  setDictionary: (id: DictionaryId) => void;
}

const SelectedDictionaryContext = createContext<SelectedDictionary>({
  dictionary: DEFAULT_DICTIONARY,
  setDictionary: () => {},
});

export function SelectedDictionaryProvider({ children }: { children: ReactNode }) {
  const [dictionary, setState] = useState<DictionaryId>(DEFAULT_DICTIONARY);
  const chosen = useRef(false); // a pick (or a link's dictionary) wins over the remembered one
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (isDictionaryId(saved) && !chosen.current) setState(saved);
      })
      .catch(() => {});
  }, []);
  const setDictionary = useCallback((id: DictionaryId) => {
    chosen.current = true;
    setState(id);
    AsyncStorage.setItem(STORAGE_KEY, id).catch(() => {});
  }, []);
  const value = useMemo(() => ({ dictionary, setDictionary }), [dictionary, setDictionary]);
  return <SelectedDictionaryContext.Provider value={value}>{children}</SelectedDictionaryContext.Provider>;
}

export function useSelectedDictionary(): SelectedDictionary {
  return useContext(SelectedDictionaryContext);
}

/**
 * The dictionary of a search page: the URL's `d` when it names one (a shared
 * link, the back button); English for a word without one (English stays out
 * of the URL); else the selected one. The page's dictionary becomes the
 * selected one, so the sidebar shows it.
 */
export function useDictionaryParam(param: string | string[] | undefined, hasWord: boolean): DictionaryId {
  const { dictionary, setDictionary } = useSelectedDictionary();
  const fromUrl = isDictionaryId(param) ? param : hasWord ? DEFAULT_DICTIONARY : undefined;
  useEffect(() => {
    if (fromUrl && fromUrl !== dictionary) setDictionary(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the URL only
  }, [fromUrl]);
  return fromUrl ?? dictionary;
}

/** Search-page URL params for a word in a dictionary (English, the default, stays out of the URL). */
export function wordParams(q: string, dictionary: DictionaryId): { q: string; d?: DictionaryId } {
  return dictionary === DEFAULT_DICTIONARY ? { q } : { q, d: dictionary };
}
