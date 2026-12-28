import { useCallback, useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

import type { DictionaryId } from '@/data/dictionaries';
import { useSelectedDictionary, wordParams } from '@/data/selected-dictionary';

/** From this width, the web app uses the desktop design: sidebar, results list beside the word. */
export const WIDE_BREAKPOINT = 1024;

const subscribeToNothing = () => () => {};

/**
 * False while the browser takes over the HTML made at build time, true right
 * after. That HTML does not know the window's width, so the first render must
 * not use it either, or React reports a mismatch and draws the page again.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(subscribeToNothing, () => true, () => false);
}

/** True on web windows at least WIDE_BREAKPOINT wide. Phones and tablets keep the bottom tabs. */
export function useWideLayout(): boolean {
  const { width } = useWindowDimensions();
  const hydrated = useHydrated();
  return Platform.OS === 'web' && hydrated && width >= WIDE_BREAKPOINT;
}

/**
 * Opens a word page, in the selected dictionary unless another is given: in
 * the desktop layout it is the Search tab's results + article view, elsewhere
 * the stacked details screen.
 */
export function useOpenWord(): (word: string, dictionary?: DictionaryId) => void {
  const router = useRouter();
  const wide = useWideLayout();
  const { dictionary: selected } = useSelectedDictionary();
  return useCallback(
    (word: string, dictionary: DictionaryId = selected) => {
      const q = word.trim();
      if (!q) return;
      router.push({ pathname: wide ? '/search' : '/details', params: wordParams(q, dictionary) });
    },
    [router, wide, selected],
  );
}
